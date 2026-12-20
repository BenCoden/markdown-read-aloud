import * as vscode from "vscode";
import { SettingsStore } from "./config/SettingsStore";
import { ReaderPanel } from "./ui/ReaderPanel";
import type { ReaderEvents } from "./ui/ReaderPanel";
import { SettingsViewProvider } from "./ui/SettingsViewProvider";
import { StatusBar } from "./ui/StatusBar";
import type { BlockModel } from "./markdown/types";

/**
 * Composition root. Every service is constructed and wired by hand here and passed through
 * constructors; there is no dependency-injection container.
 */
export function activate(context: vscode.ExtensionContext): void {
  const settings = new SettingsStore(context.secrets);
  const statusBar = new StatusBar();
  const settingsView = new SettingsViewProvider(context.extensionUri, settings);
  const cacheUri = vscode.Uri.joinPath(context.globalStorageUri, "cache");
  const session = new SessionState();
  const events = new ReaderEventHandler(session, statusBar);

  context.subscriptions.push(statusBar);
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(SettingsViewProvider.viewId, settingsView));

  registerCommand(context, "readAloud.openReader", function openReader(): void {
    const editor = vscode.window.activeTextEditor;
    if (editor === undefined || editor.document.languageId !== "markdown") {
      void vscode.window.showWarningMessage("Open a Markdown file first.");
      return;
    }
    const reader = ReaderPanel.show(context.extensionUri, cacheUri, events);
    reader.load(fileName(editor.document.uri), editor.document.getText(), editor.document.uri);
  });

  registerCommand(context, "readAloud.readClipboard", async function readClipboard(): Promise<void> {
    const text = await vscode.env.clipboard.readText();
    if (text.trim().length === 0) {
      void vscode.window.showWarningMessage("The clipboard is empty.");
      return;
    }
    const reader = ReaderPanel.show(context.extensionUri, cacheUri, events);
    reader.load("Clipboard", text);
  });

  registerCommand(context, "readAloud.readSelection", function readSelection(): void {
    const editor = vscode.window.activeTextEditor;
    if (editor === undefined || editor.selection.isEmpty) {
      void vscode.window.showWarningMessage("Select some Markdown first.");
      return;
    }
    const reader = ReaderPanel.show(context.extensionUri, cacheUri, events);
    reader.load("Selection", editor.document.getText(editor.selection));
  });

  registerCommand(context, "readAloud.toggle", function toggle(): void {
    events.onControl(session.status === "playing" ? "pause" : "resume");
  });
  registerCommand(context, "readAloud.stop", function stop(): void {
    events.onControl("stop");
  });
  registerCommand(context, "readAloud.next", function next(): void {
    events.onControl("next");
  });
  registerCommand(context, "readAloud.previous", function previous(): void {
    events.onControl("previous");
  });

  registerCommand(context, "readAloud.useElevenLabsForSession", async function useElevenLabs(): Promise<void> {
    if (!(await settings.hasElevenLabsKey())) {
      void vscode.window.showWarningMessage("Add an ElevenLabs API key first (Read Aloud: Set ElevenLabs API Key).");
      return;
    }
    session.elevenLabsEnabled = !session.elevenLabsEnabled;
    statusBar.update(session.status, session.elevenLabsEnabled ? "ElevenLabs" : "Edge");
    void vscode.window.showInformationMessage(
      session.elevenLabsEnabled ? "ElevenLabs is on for this session." : "ElevenLabs is off. Using the free voice."
    );
  });

  registerCommand(context, "readAloud.setElevenLabsKey", async function setKey(): Promise<void> {
    const value = await vscode.window.showInputBox({
      title: "ElevenLabs API Key",
      prompt: "Stored encrypted in VS Code SecretStorage. Leave empty to remove the key.",
      password: true,
      ignoreFocusOut: true
    });
    if (value === undefined) {
      return;
    }
    await settings.setElevenLabsKey(value);
    await settingsView.refresh();
    void vscode.window.showInformationMessage(value.trim().length === 0 ? "ElevenLabs key removed." : "ElevenLabs key saved.");
  });

  registerCommand(context, "readAloud.clearCache", async function clearCache(): Promise<void> {
    const choice = await vscode.window.showWarningMessage(
      "Clear the free-voice audio cache? ElevenLabs audio is kept.",
      { modal: true },
      "Clear"
    );
    if (choice === "Clear") {
      void vscode.window.showInformationMessage("Audio cache arrives in Sprint 2.");
    }
  });

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(function onConfig(event: vscode.ConfigurationChangeEvent): void {
      if (event.affectsConfiguration("readAloud")) {
        void settingsView.refresh();
      }
    })
  );

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(function onEditor(editor: vscode.TextEditor | undefined): void {
      if (editor === undefined || editor.document.languageId !== "markdown") {
        return;
      }
      if (!settings.read().autoOpenReader) {
        return;
      }
      const reader = ReaderPanel.show(context.extensionUri, cacheUri, events);
      reader.load(fileName(editor.document.uri), editor.document.getText(), editor.document.uri);
    })
  );
}

export function deactivate(): void {
  // Nothing to clean up beyond context.subscriptions.
}

/** Per-session state. ElevenLabs is always off at startup. */
class SessionState {
  status: "idle" | "loading" | "playing" | "paused" = "idle";
  elevenLabsEnabled = false;
  currentBlockId: string | undefined;
}

/** Routes Reader events. Playback is wired in Sprint 1; for now it tracks state only. */
class ReaderEventHandler implements ReaderEvents {
  constructor(
    private readonly session: SessionState,
    private readonly statusBar: StatusBar
  ) {}

  onClickBlock(block: BlockModel, forceElevenLabs: boolean): void {
    this.session.currentBlockId = block.id;
    this.session.status = "playing";
    const provider = forceElevenLabs || this.session.elevenLabsEnabled ? "ElevenLabs" : "Edge";
    this.statusBar.update("playing", provider);
    ReaderPanel.active?.post({ type: "state", status: "playing", blockId: block.id, provider });
  }

  onControl(action: "pause" | "resume" | "stop" | "next" | "previous"): void {
    if (action === "pause") {
      this.session.status = "paused";
    } else if (action === "resume") {
      this.session.status = this.session.currentBlockId === undefined ? "idle" : "playing";
    } else if (action === "stop") {
      this.session.status = "idle";
    }
    const provider = this.session.elevenLabsEnabled ? "ElevenLabs" : "Edge";
    this.statusBar.update(this.session.status, provider);
    ReaderPanel.active?.post({
      type: "state",
      status: this.session.status,
      blockId: this.session.currentBlockId,
      provider
    });
  }

  onSetRate(_rate: number): void {
    // Applied in the webview via audio.playbackRate (Sprint 1).
  }
}

function registerCommand(
  context: vscode.ExtensionContext,
  id: string,
  handler: (...args: unknown[]) => unknown
): void {
  context.subscriptions.push(vscode.commands.registerCommand(id, handler));
}

function fileName(uri: vscode.Uri): string {
  const parts = uri.path.split("/");
  return parts[parts.length - 1] ?? "Document";
}
