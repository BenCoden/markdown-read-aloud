import * as vscode from "vscode";
import type { SettingsStore } from "../config/SettingsStore";
import type { VoiceCatalog } from "../tts/VoiceCatalog";
import { buildWebviewHtml } from "./webviewHtml";
import type { HostToSettings, SettingsToHost } from "./messages";

/** Activity Bar sidebar for voice, ElevenLabs, reading and cache settings. */
export class SettingsViewProvider implements vscode.WebviewViewProvider {
  static readonly viewId = "readAloud.settings";

  private view: vscode.WebviewView | undefined;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly settings: SettingsStore,
    private readonly edgeVoices: VoiceCatalog,
    private readonly log: vscode.LogOutputChannel
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "dist", "webview")]
    };
    view.webview.html = buildWebviewHtml(view.webview, this.extensionUri, {
      title: "Read Aloud Settings",
      scriptPath: ["dist", "webview", "settings", "main.js"],
      stylePath: ["dist", "webview", "settings", "main.css"],
      body: '<div id="settings-root"></div>',
      allowMedia: false
    });
    view.webview.onDidReceiveMessage(this.handleMessage, this);
  }

  /** Pushes current values to the sidebar, e.g. after a configuration change. */
  async refresh(): Promise<void> {
    if (this.view === undefined) {
      return;
    }
    const values = this.settings.read() as unknown as Record<string, unknown>;
    const message: HostToSettings = {
      type: "settings",
      values,
      hasElevenLabsKey: await this.settings.hasElevenLabsKey()
    };
    void this.view.webview.postMessage(message);
  }

  /** Sends the Edge voice list for the dropdown. On failure the sidebar keeps a plain text field. */
  private async sendVoices(): Promise<void> {
    if (this.view === undefined) {
      return;
    }
    let message: HostToSettings;
    try {
      message = { type: "voices", edge: await this.edgeVoices.get() };
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      this.log.error("Could not load the Edge voice list: " + text);
      message = { type: "voices", edge: [], error: text };
    }
    void this.view.webview.postMessage(message);
  }

  private async handleMessage(message: SettingsToHost): Promise<void> {
    switch (message.type) {
      case "ready":
        await this.refresh();
        await this.sendVoices();
        return;
      case "update":
        await this.settings.update(message.key, message.value);
        return;
      case "setElevenLabsKey":
        await this.settings.setElevenLabsKey(message.value);
        await this.refresh();
        return;
    }
  }
}
