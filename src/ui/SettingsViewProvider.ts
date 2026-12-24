import * as vscode from "vscode";
import type { SettingsStore } from "../config/SettingsStore";
import type { VoiceCatalog } from "../tts/VoiceCatalog";
import { buildWebviewHtml } from "./webviewHtml";
import type { HostToSettings, SettingsToHost } from "./messages";
import { BUILT_IN_PRONUNCIATION, withUserEntry } from "../speech/Pronunciation";

/** One sidebar section per view, shown as native collapsible sections like the Explorer's. */
export const SETTINGS_SECTIONS: Record<string, string> = {
  "readAloud.voice": "Voice",
  "readAloud.reading": "Reading",
  "readAloud.pronunciation": "Pronunciation",
  "readAloud.elevenLabs": "ElevenLabs",
  "readAloud.cache": "Cache"
};

/** Activity Bar sidebar: Voice, Reading, Pronunciation, ElevenLabs and Cache sections, each its own view. */
export class SettingsViewProvider implements vscode.WebviewViewProvider {
  static readonly viewIds = Object.keys(SETTINGS_SECTIONS);

  private readonly views = new Map<string, vscode.WebviewView>();

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly settings: SettingsStore,
    private readonly edgeVoices: VoiceCatalog,
    private readonly log: vscode.LogOutputChannel,
    private readonly testPronunciation: (word: string) => void
  ) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    const viewId = view.viewType;
    const section = SETTINGS_SECTIONS[viewId] ?? "Voice";
    this.views.set(viewId, view);
    view.onDidDispose(function forget(this: SettingsViewProvider): void {
      this.views.delete(viewId);
    }, this);
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "dist", "webview")]
    };
    view.webview.html = buildWebviewHtml(view.webview, this.extensionUri, {
      title: "Read Aloud Settings",
      scriptPath: ["dist", "webview", "settings", "main.js"],
      stylePath: ["dist", "webview", "settings", "main.css"],
      body: '<div id="settings-root" data-section="' + section + '"></div>',
      allowMedia: false
    });
    view.webview.onDidReceiveMessage(function onMessage(this: SettingsViewProvider, message: SettingsToHost): Promise<void> {
      return this.handleMessage(view, message);
    }, this);
  }

  /** Pushes current values to the sidebar, e.g. after a configuration change. */
  async refresh(): Promise<void> {
    if (this.views.size === 0) {
      return;
    }
    const message = await this.settingsMessage();
    for (const view of this.views.values()) {
      void view.webview.postMessage(message);
    }
  }

  private async refreshOne(view: vscode.WebviewView): Promise<void> {
    void view.webview.postMessage(await this.settingsMessage());
  }

  private async settingsMessage(): Promise<HostToSettings> {
    return {
      type: "settings",
      values: this.settings.read() as unknown as Record<string, unknown>,
      hasElevenLabsKey: await this.settings.hasElevenLabsKey(),
      userPronunciation: this.settings.readUserPronunciation(),
      builtInPronunciation: { ...BUILT_IN_PRONUNCIATION }
    };
  }

  /** Sends the Edge voice list for the dropdown. On failure the sidebar keeps a plain text field. */
  private async sendVoices(view: vscode.WebviewView): Promise<void> {
    let message: HostToSettings;
    try {
      message = { type: "voices", edge: await this.edgeVoices.get() };
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      this.log.error("Could not load the Edge voice list: " + text);
      message = { type: "voices", edge: [], error: text };
    }
    void view.webview.postMessage(message);
  }

  private async handleMessage(view: vscode.WebviewView, message: SettingsToHost): Promise<void> {
    switch (message.type) {
      case "ready":
        await this.refreshOne(view);
        if (view.viewType === "readAloud.voice") {
          await this.sendVoices(view);
        }
        return;
      case "update":
        await this.settings.update(message.key, message.value);
        return;
      case "setElevenLabsKey":
        await this.settings.setElevenLabsKey(message.value);
        await this.refresh();
        return;
      case "setPronunciation": {
        const word = message.word.trim();
        if (word.length === 0) {
          return;
        }
        const next = withUserEntry(this.settings.readUserPronunciation(), word, message.spoken?.trim());
        await this.settings.update("pronunciation", Object.keys(next).length === 0 ? undefined : next);
        return;
      }
      case "testPronunciation":
        this.testPronunciation(message.word);
        return;
    }
  }
}
