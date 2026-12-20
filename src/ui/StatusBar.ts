import * as vscode from "vscode";
import type { PlaybackStatus } from "./messages";

/** Status bar item: voice, play state and (later) ElevenLabs characters remaining. */
export class StatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.item.command = "readAloud.toggle";
    this.update("idle", "Edge");
    this.item.show();
  }

  update(status: PlaybackStatus, voiceLabel: string, elevenLabsRemaining?: number): void {
    const icon = status === "playing" ? "$(debug-pause)" : status === "loading" ? "$(loading~spin)" : "$(unmute)";
    let text = icon + " " + voiceLabel;
    if (elevenLabsRemaining !== undefined) {
      text = text + " · " + elevenLabsRemaining.toLocaleString() + " chars";
    }
    this.item.text = text;
    this.item.tooltip = "Read Aloud: " + status + " (Ctrl+Alt+R to play/pause)";
  }

  dispose(): void {
    this.item.dispose();
  }
}
