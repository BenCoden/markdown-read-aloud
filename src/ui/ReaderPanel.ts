import * as vscode from "vscode";
import { parseMarkdown } from "../markdown/MarkdownPipeline";
import { renderHtml } from "../markdown/HtmlRenderer";
import type { BlockModel } from "../markdown/types";
import { buildWebviewHtml } from "./webviewHtml";
import type { BlockSummary, HostToReader, ReaderToHost } from "./messages";

export interface ReaderEvents {
  onClickBlock(block: BlockModel, forceElevenLabs: boolean): void;
  onControl(action: "pause" | "resume" | "stop" | "next" | "previous"): void;
  onSetRate(rate: number): void;
}

/** The Reader webview: rendered Markdown, floating toolbar, click-to-read. One panel, reused. */
export class ReaderPanel {
  private static current: ReaderPanel | undefined;

  private readonly panel: vscode.WebviewPanel;
  private readonly disposables: vscode.Disposable[] = [];
  private blocks: BlockModel[] = [];
  private pending: HostToReader | undefined;
  private ready = false;
  private sourceUri: vscode.Uri | undefined;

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
  }

  post(message: HostToReader): void {
    if (!this.ready) {
      this.pending = message;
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
        if (this.pending !== undefined) {
          void this.panel.webview.postMessage(this.pending);
          this.pending = undefined;
        }
        return;
      case "clickBlock": {
        const block = this.findBlock(message.blockId);
        if (block !== undefined) {
          this.events.onClickBlock(block, message.forceElevenLabs);
        }
        return;
      }
      case "control":
        this.events.onControl(message.action);
        return;
      case "setRate":
        this.events.onSetRate(message.rate);
        return;
    }
  }

  /** Re-renders when the source file changes (E1-7 adds position keeping). */
  private handleDocumentChange(event: vscode.TextDocumentChangeEvent): void {
    if (this.sourceUri === undefined || event.document.uri.toString() !== this.sourceUri.toString()) {
      return;
    }
    const name = event.document.uri.path.split("/").pop() ?? "Document";
    this.load(name, event.document.getText(), this.sourceUri);
  }

  private dispose(): void {
    ReaderPanel.current = undefined;
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
    this.disposables.length = 0;
  }
}
