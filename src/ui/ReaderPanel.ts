import * as vscode from "vscode";
import { readFile } from "node:fs/promises";
import { parseMarkdown } from "../markdown/MarkdownPipeline";
import { renderHtml } from "../markdown/HtmlRenderer";
import type { BlockModel } from "../markdown/types";
import type { ReadLevel } from "../speech/types";
import type { WordTiming } from "../tts/TtsProvider";
import type { PlaybackSink, PlaybackStatus } from "../playback/PlaybackController";
import { buildWebviewHtml } from "./webviewHtml";
import type { BlockSummary, HostToReader, ReaderToHost } from "./messages";

export interface ReaderEvents {
  onBlocksChanged(blocks: BlockModel[]): void;
  onClickBlock(block: BlockModel, level: ReadLevel | undefined, forceElevenLabs: boolean, singleBlock: boolean): void;
  onControl(action: "pause" | "resume" | "stop" | "next" | "previous"): void;
  onSetRate(rate: number): void;
  onEnded(blockId: string): void;
  onPlaybackError(blockId: string, message: string): void;
  onClosed(): void;
  providerLabel(): string;
}

/**
 * The Reader webview: rendered Markdown, floating toolbar, click-to-read and audio playback.
 * One panel, reused. It is also the PlaybackSink the controller sends audio to.
 */
export class ReaderPanel implements PlaybackSink {
  private static current: ReaderPanel | undefined;

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private blocks: BlockModel[] = [];
  private readonly pending: HostToReader[] = [];
  private ready = false;
  private sourceUri: vscode.Uri | undefined;
  private reloadTimer: ReturnType<typeof setTimeout> | undefined;

  static show(extensionUri: vscode.Uri, cacheUri: vscode.Uri, events: ReaderEvents): ReaderPanel {
    if (ReaderPanel.current !== undefined) {
      ReaderPanel.current.panel.reveal(vscode.ViewColumn.Beside, true);
      return ReaderPanel.current;
    }
    ReaderPanel.current = new ReaderPanel(extensionUri, cacheUri, events);
    return ReaderPanel.current;
  }

  static get active(): ReaderPanel | undefined {
    return ReaderPanel.current;
  }

  private constructor(
    extensionUri: vscode.Uri,
    cacheUri: vscode.Uri,
    private readonly events: ReaderEvents
  ) {
    this.panel = vscode.window.createWebviewPanel(
      "readAloud.reader",
      "Read Aloud",
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(extensionUri, "dist", "webview"), cacheUri]
      }
    );
    this.panel.iconPath = vscode.Uri.joinPath(extensionUri, "media", "icon.png");
    this.panel.webview.html = buildWebviewHtml(this.panel.webview, extensionUri, {
      title: "Read Aloud",
      scriptPath: ["dist", "webview", "reader", "main.js"],
      stylePath: ["dist", "webview", "reader", "main.css"],
      body: '<div id="toolbar-root"></div><main id="doc" aria-live="off"></main>',
      allowMedia: true
    });

    this.panel.webview.onDidReceiveMessage(this.handleMessage, this, this.disposables);
    this.panel.onDidDispose(this.dispose, this, this.disposables);
    vscode.workspace.onDidChangeTextDocument(this.handleDocumentChange, this, this.disposables);
  }

  /** Loads Markdown text into the Reader. `source` is set when the text came from a file. */
  load(title: string, markdown: string, source?: vscode.Uri): void {
    this.sourceUri = source;
    const parsed = parseMarkdown(markdown);
    this.blocks = parsed.blocks;
    this.panel.title = "Read Aloud: " + title;
    this.post({ type: "render", title, html: renderHtml(parsed.tree), blocks: this.summarize(parsed.blocks) });
    this.events.onBlocksChanged(parsed.blocks);
  }

  // PlaybackSink

  /**
   * Audio bytes are sent to the webview and played from a Blob URL. Loading the cached file through
   * asWebviewUri failed in VS Code 1.134 ("no supported source"), because media requests go through
   * the webview resource loader.
   */
  play(blockId: string, audioPath: string, mimeType: string, timings: WordTiming[], rate: number): void {
    void this.sendAudio(audioPath, function build(audio: Uint8Array): HostToReader {
      return { type: "play", blockId, audio, mimeType, timings, rate };
    });
  }

  preload(blockId: string, audioPath: string, mimeType: string): void {
    void this.sendAudio(audioPath, function build(audio: Uint8Array): HostToReader {
      return { type: "preload", blockId, audio, mimeType };
    });
  }

  private async sendAudio(audioPath: string, build: (audio: Uint8Array) => HostToReader): Promise<void> {
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await readFile(audioPath));
    } catch (error) {
      this.error("Could not read cached audio: " + (error instanceof Error ? error.message : String(error)));
      return;
    }
    this.post(build(bytes));
  }

  pause(): void {
    this.post({ type: "player", action: "pause" });
  }

  resume(): void {
    this.post({ type: "player", action: "resume" });
  }

  stop(): void {
    this.post({ type: "player", action: "stop" });
  }

  setRate(rate: number): void {
    this.post({ type: "rate", rate });
  }

  state(status: PlaybackStatus, blockId: string | undefined): void {
    this.post({ type: "state", status, blockId, provider: this.events.providerLabel() });
  }

  error(message: string): void {
    this.post({ type: "error", message });
  }

  post(message: HostToReader): void {
    if (!this.ready) {
      // Only the latest render matters before the page is ready; playback messages are dropped.
      if (message.type === "render") {
        this.pending.length = 0;
        this.pending.push(message);
      }
      return;
    }
    void this.panel.webview.postMessage(message);
  }

  private summarize(blocks: BlockModel[]): BlockSummary[] {
    const result: BlockSummary[] = [];
    for (const block of blocks) {
      result.push({
        id: block.id,
        kind: block.kind,
        language: block.language,
        fenceInfo: block.fenceInfo,
        lineCount: block.lineCount
      });
    }
    return result;
  }

  private findBlock(id: string): BlockModel | undefined {
    for (const block of this.blocks) {
      if (block.id === id) {
        return block;
      }
    }
    return undefined;
  }

  private handleMessage(message: ReaderToHost): void {
    switch (message.type) {
      case "ready":
        this.ready = true;
        for (const queued of this.pending) {
          void this.panel.webview.postMessage(queued);
        }
        this.pending.length = 0;
        return;
      case "clickBlock": {
        const block = this.findBlock(message.blockId);
        if (block !== undefined) {
          this.events.onClickBlock(block, message.level, message.forceElevenLabs, message.singleBlock === true);
        }
        return;
      }
      case "control":
        this.events.onControl(message.action);
        return;
      case "copyBlock": {
        const block = this.findBlock(message.blockId);
        if (block !== undefined) {
          void vscode.env.clipboard.writeText(block.sourceText.trim());
        }
        return;
      }
      case "setRate":
        this.events.onSetRate(message.rate);
        return;
      case "ended":
        this.events.onEnded(message.blockId);
        return;
      case "playbackError":
        this.events.onPlaybackError(message.blockId, message.message);
        return;
    }
  }

  /**
   * Re-renders when the source file changes (debounced 500 ms); the controller keeps its position
   * if the current block still exists.
   */
  private handleDocumentChange(event: vscode.TextDocumentChangeEvent): void {
    if (this.sourceUri === undefined || event.document.uri.toString() !== this.sourceUri.toString()) {
      return;
    }
    const document = event.document;
    const self = this;
    function reload(): void {
      self.reloadTimer = undefined;
      const name = document.uri.path.split("/").pop() ?? "Document";
      self.load(name, document.getText(), document.uri);
    }
    if (this.reloadTimer !== undefined) {
      clearTimeout(this.reloadTimer);
    }
    this.reloadTimer = setTimeout(reload, 500);
  }

  private dispose(): void {
    if (this.reloadTimer !== undefined) {
      clearTimeout(this.reloadTimer);
    }
    ReaderPanel.current = undefined;
    this.events.onClosed();
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables.length = 0;
  }
}
