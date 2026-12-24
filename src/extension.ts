import * as vscode from "vscode";
import { SettingsStore } from "./config/SettingsStore";
import { ReaderPanel } from "./ui/ReaderPanel";
import type { ReaderEvents } from "./ui/ReaderPanel";
import { SettingsViewProvider } from "./ui/SettingsViewProvider";
import { StatusBar } from "./ui/StatusBar";
import type { BlockModel } from "./markdown/types";
import type { ReadLevel } from "./speech/types";
import type { PlannerOptions } from "./speech/SpeechPlanner";
import type { WordTiming } from "./tts/TtsProvider";
import { EdgeProvider, EDGE_OUTPUT_FORMAT } from "./tts/EdgeProvider";
import { SynthesisService } from "./tts/SynthesisService";
import type { VoiceChoice } from "./tts/SynthesisService";
import { AudioCache } from "./cache/AudioCache";
import { PlaybackController } from "./playback/PlaybackController";
import type { PlaybackSink, PlaybackStatus } from "./playback/PlaybackController";
import { ReaderSynthesizer } from "./playback/ReaderSynthesizer";
import { VoiceCatalog } from "./tts/VoiceCatalog";
import { pronunciationUpdate } from "./speech/Pronunciation";
import { ClaudeChatFollower } from "./claude/ClaudeChatFollower";
import type { ReplySink } from "./claude/ClaudeChatFollower";
import { isClaudeChatViewType } from "./claude/ClaudeTranscript";
import { firstHeading, isClaudePlanViewType, isMarkdownPreviewViewType, pickPlan, pickSource, previewFileName } from "./ui/PreviewSource";
import * as os from "node:os";
import * as path from "node:path";

/**
 * Composition root. Every service is constructed and wired by hand here and passed through
 * constructors; there is no dependency-injection container.
 */
export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel("Read Aloud", { log: true });
  context.subscriptions.push(log);
  log.info("Read Aloud " + String(context.extension.packageJSON.version) + " activated.");

  const settings = new SettingsStore(context.secrets);
  const statusBar = new StatusBar();
  const edge = new EdgeProvider();
  const settingsView = new SettingsViewProvider(
    context.extensionUri,
    settings,
    new VoiceCatalog(context.globalState, edge),
    log,
    testPronunciation
  );
  const cacheUri = vscode.Uri.joinPath(context.globalStorageUri, "cache");

  const cache = new AudioCache(cacheUri.fsPath);
  const synthesis = new SynthesisService(cache);
  const session = new SessionState();

  function plannerOptions(): PlannerOptions {
    const current = settings.read();
    return {
      pronunciation: current.pronunciation,
      codeDefaultLevel: current.codeDefaultLevel,
      codeOtherLanguages: current.codeOtherLanguages
    };
  }

  function voiceChoice(): VoiceChoice {
    return {
      provider: edge,
      voiceId: settings.read().edgeVoice,
      modelId: "",
      voiceSettings: {},
      outputFormat: EDGE_OUTPUT_FORMAT
    };
  }

  const synthesizer = new ReaderSynthesizer(synthesis, plannerOptions, voiceChoice);
  const sink = new ReaderSink(statusBar, session, log);
  const controller = new PlaybackController(synthesizer, sink, 2);
  controller.setRate(settings.read().speed);
  const events = new ReaderEventHandler(controller, session, settings, log);

  /** Reads one word in the Reader with the current dictionary, so a fix can be heard right away. */
  function testPronunciation(word: string): void {
    stopFollowingChat();
    openReader().load("Pronunciation test", word);
    session.autoStartFirst = true;
  }

  function openReader(): ReaderPanel {
    const reader = ReaderPanel.show(context.extensionUri, cacheUri, events);
    void edge.warmUp(settings.read().edgeVoice);
    return reader;
  }

  context.subscriptions.push(statusBar);
  for (const viewId of SettingsViewProvider.viewIds) {
    context.subscriptions.push(vscode.window.registerWebviewViewProvider(viewId, settingsView));
  }
  context.subscriptions.push({ dispose: disposeEdge });

  function disposeEdge(): void {
    edge.dispose();
  }

  let chatFollower: ClaudeChatFollower | undefined;
  let chatShown = false;
  context.subscriptions.push({ dispose: stopFollowingChat });

  function stopFollowingChat(): void {
    chatFollower?.dispose();
    chatFollower = undefined;
    chatShown = false;
    controller.setFollowLive(false);
  }

  const replySink: ReplySink = {
    showReply: function showReply(title: string, markdown: string): void {
      // After the first reply, only update an open Reader; closing the Reader stops following the chat.
      if (chatShown) {
        const reader = ReaderPanel.active;
        if (reader === undefined) {
          stopFollowingChat();
          return;
        }
        reader.load(title, markdown);
        return;
      }
      chatShown = true;
      controller.setFollowLive(true);
      openReader().load(title, markdown);
    }
  };

  registerCommand(context, "readAloud.openReader", async function openReaderCommand(arg?: unknown): Promise<void> {
    stopFollowingChat();
    const chatLabel = activeClaudeChatLabel();
    log.info("Open Reader: " + describeTab(targetTab()));
    if (chatLabel !== undefined) {
      chatFollower = await ClaudeChatFollower.start(chatLabel, replySink, log);
      if (chatFollower === undefined) {
        void vscode.window.showWarningMessage("No Claude chat transcript found. Check View > Output > Read Aloud.");
      }
      return;
    }
    const document = await findMarkdownDocument(arg);
    if (document === undefined) {
      void vscode.window.showWarningMessage("Open a Markdown file first.");
      return;
    }
    log.info("Open Reader: " + document.uri.toString());
    openReader().load(fileName(document.uri), document.getText(), document.uri);
  });

  registerCommand(context, "readAloud.readClipboard", async function readClipboard(): Promise<void> {
    stopFollowingChat();
    const text = await vscode.env.clipboard.readText();
    if (text.trim().length === 0) {
      void vscode.window.showWarningMessage("The clipboard is empty.");
      return;
    }
    const reader = openReader();
    reader.load("Clipboard", text);
    session.autoStartFirst = true;
  });

  registerCommand(context, "readAloud.readSelection", function readSelection(): void {
    stopFollowingChat();
    const editor = vscode.window.activeTextEditor;
    if (editor === undefined || editor.selection.isEmpty) {
      void vscode.window.showWarningMessage("Select some Markdown first.");
      return;
    }
    openReader().load("Selection", editor.document.getText(editor.selection));
    session.autoStartFirst = true;
  });

  registerCommand(context, "readAloud.fixPronunciation", async function fixPronunciation(): Promise<void> {
    const word = await pickWordToFix();
    if (word === undefined) {
      return;
    }
    await fixWord(word);
  });

  async function fixWord(word: string): Promise<void> {
    const current = settings.read().pronunciation[word];
    const spoken = await vscode.window.showInputBox({
      title: "Fix Pronunciation: " + word,
      prompt: "How should it sound? Spell letters with spaces (\"S Q L\"), split syllables with hyphens (\"jay-son\"). Leave empty to use the voice's own reading.",
      value: current ?? word,
      ignoreFocusOut: true
    });
    if (spoken === undefined) {
      return;
    }
    const before = settings.readUserPronunciation();
    const after = pronunciationUpdate(before, word, spoken.trim());
    await settings.update("pronunciation", after);
    log.info("Pronunciation: " + word + " -> " + (spoken.trim().length === 0 ? "(voice default)" : spoken.trim()));

    testPronunciation(word);

    const saved = spoken.trim().length === 0 ? word + " now uses the voice's own reading." : "Saved: " + word + " → " + spoken.trim();
    const choice = await vscode.window.showInformationMessage(saved, "Play Again", "Change", "Undo");
    if (choice === "Play Again") {
      testPronunciation(word);
    } else if (choice === "Change") {
      await fixWord(word);
    } else if (choice === "Undo") {
      await settings.update("pronunciation", Object.keys(before).length === 0 ? undefined : before);
      void vscode.window.showInformationMessage("Pronunciation for " + word + " restored.");
    }
  }

  registerCommand(context, "readAloud.toggle", function toggle(): void {
    void controller.toggle();
  });
  registerCommand(context, "readAloud.stop", function stop(): void {
    controller.stop();
  });
  registerCommand(context, "readAloud.next", function next(): void {
    void controller.next();
  });
  registerCommand(context, "readAloud.previous", function previous(): void {
    void controller.previous();
  });

  registerCommand(context, "readAloud.useElevenLabsForSession", async function useElevenLabs(): Promise<void> {
    if (!(await settings.hasElevenLabsKey())) {
      void vscode.window.showWarningMessage("Add an ElevenLabs API key first (Read Aloud: Set ElevenLabs API Key).");
      return;
    }
    void vscode.window.showInformationMessage("ElevenLabs playback arrives in Sprint 3. The Edge voice is used for now.");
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
    if (choice !== "Clear") {
      return;
    }
    controller.stop();
    await cache.clear("edge");
    await cache.clear("windows");
    void vscode.window.showInformationMessage("Free-voice audio cache cleared.");
  });

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(function onConfig(event: vscode.ConfigurationChangeEvent): void {
      if (!event.affectsConfiguration("readAloud")) {
        return;
      }
      synthesizer.invalidate();
      if (event.affectsConfiguration("readAloud.speed")) {
        controller.setRate(settings.read().speed);
      }
      void settingsView.refresh();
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
      stopFollowingChat();
      openReader().load(fileName(editor.document.uri), editor.document.getText(), editor.document.uri);
    })
  );
}

export function deactivate(): void {
  // Disposables in context.subscriptions handle cleanup.
}

/** Per-session state. ElevenLabs is always off at startup. */
class SessionState {
  elevenLabsEnabled = false;
  /** Set by Read Clipboard / Read Selection: start reading the first block as soon as it renders. */
  autoStartFirst = false;
}

/** Forwards controller output to whichever Reader panel is open, and mirrors state in the status bar. */
class ReaderSink implements PlaybackSink {
  constructor(
    private readonly statusBar: StatusBar,
    private readonly session: SessionState,
    private readonly log: vscode.LogOutputChannel
  ) {}

  play(blockId: string, audioPath: string, mimeType: string, timings: WordTiming[], rate: number): void {
    this.log.info("Play " + blockId + " (" + mimeType + ", " + timings.length + " word timings) " + audioPath);
    ReaderPanel.active?.play(blockId, audioPath, mimeType, timings, rate);
  }

  preload(blockId: string, audioPath: string, mimeType: string): void {
    ReaderPanel.active?.preload(blockId, audioPath, mimeType);
  }

  pause(): void {
    ReaderPanel.active?.pause();
  }

  resume(): void {
    ReaderPanel.active?.resume();
  }

  stop(): void {
    ReaderPanel.active?.stop();
  }

  setRate(rate: number): void {
    ReaderPanel.active?.setRate(rate);
  }

  state(status: PlaybackStatus, blockId: string | undefined): void {
    this.log.info("State " + status + (blockId !== undefined ? " at " + blockId : ""));
    this.statusBar.update(status, this.session.elevenLabsEnabled ? "ElevenLabs" : "Edge");
    ReaderPanel.active?.state(status, blockId);
  }

  error(message: string): void {
    this.log.error(message);
    ReaderPanel.active?.error(message);
    void vscode.window.showErrorMessage("Read Aloud: " + message);
  }
}

/** Routes Reader events to the playback controller. */
class ReaderEventHandler implements ReaderEvents {
  private noticeShown = false;

  constructor(
    private readonly controller: PlaybackController,
    private readonly session: SessionState,
    private readonly settings: SettingsStore,
    private readonly log: vscode.LogOutputChannel
  ) {}

  onBlocksChanged(blocks: BlockModel[]): void {
    this.controller.setBlocks(blocks);
    ReaderPanel.active?.setRate(this.controller.currentRate);
    if (this.session.autoStartFirst && blocks.length > 0) {
      this.session.autoStartFirst = false;
      void this.controller.playFrom(blocks[0].id);
    }
  }

  onClickBlock(block: BlockModel, level: ReadLevel | undefined, forceElevenLabs: boolean, singleBlock: boolean): void {
    this.log.info("Click " + block.id + " (" + block.kind + (singleBlock ? ", single block" : "") + ")");
    if (forceElevenLabs && !this.noticeShown) {
      this.noticeShown = true;
      void vscode.window.showInformationMessage("ElevenLabs playback arrives in Sprint 3. The Edge voice is used for now.");
    }
    void this.controller.playFrom(block.id, level, singleBlock);
  }

  onControl(action: "pause" | "resume" | "stop" | "next" | "previous"): void {
    this.log.info("Control " + action + " (status " + this.controller.currentStatus + ")");
    switch (action) {
      case "pause":
        this.controller.pause();
        return;
      case "resume":
        void this.controller.resume();
        return;
      case "stop":
        this.controller.stop();
        return;
      case "next":
        void this.controller.next();
        return;
      case "previous":
        void this.controller.previous();
        return;
    }
  }

  onSetRate(rate: number): void {
    this.controller.setRate(rate);
  }

  onEnded(blockId: string): void {
    this.log.info("Ended " + blockId);
    void this.controller.onEnded(blockId);
  }

  onPlaybackError(blockId: string, message: string): void {
    this.controller.onPlaybackError(blockId, message);
  }

  onClosed(): void {
    this.controller.stop();
    this.controller.setBlocks([]);
  }

  providerLabel(): string {
    return this.session.elevenLabsEnabled ? "ElevenLabs" : "Edge · " + shortVoice(this.settings.read().edgeVoice);
  }
}

/** "en-US-AndrewNeural" -> "Andrew". */
function shortVoice(voice: string): string {
  const parts = voice.split("-");
  return (parts[parts.length - 1] ?? voice).replace(/(Multilingual)?Neural$/, "");
}

/** The selected word in the editor, or one typed in. Selections longer than a short phrase are ignored. */
async function pickWordToFix(): Promise<string | undefined> {
  const editor = vscode.window.activeTextEditor;
  if (editor !== undefined && !editor.selection.isEmpty) {
    const selected = editor.document.getText(editor.selection).trim();
    if (selected.length > 0 && selected.length <= 40 && !selected.includes("\n")) {
      return selected;
    }
  }
  const typed = await vscode.window.showInputBox({
    title: "Fix Pronunciation",
    prompt: "Word the voice reads wrong (case-sensitive, for example JSON or nginx).",
    ignoreFocusOut: true,
    validateInput: validateWord
  });
  if (typed === undefined || typed.trim().length === 0) {
    return undefined;
  }
  return typed.trim();
}

function validateWord(value: string): string | undefined {
  return value.trim().length > 40 ? "Use a single word or short phrase." : undefined;
}

function registerCommand(
  context: vscode.ExtensionContext,
  id: string,
  handler: (...args: unknown[]) => unknown
): void {
  context.subscriptions.push(vscode.commands.registerCommand(id, handler));
}

/**
 * The tab the command acts on: the active tab of the focused group. When that group is empty
 * (for example after closing the Reader beside it), the first visible tab the Reader can read.
 * Clicking a title-bar button doesn't move focus to that tab's group.
 */
function targetTab(): vscode.Tab | undefined {
  const active = vscode.window.tabGroups.activeTabGroup.activeTab;
  if (active !== undefined) {
    return active;
  }
  for (const group of vscode.window.tabGroups.all) {
    const tab = group.activeTab;
    if (tab !== undefined && isReadableTab(tab)) {
      return tab;
    }
  }
  return undefined;
}

function describeTab(tab: vscode.Tab | undefined): string {
  if (tab === undefined) {
    return "no active tab";
  }
  const input = tab.input;
  const kind = input instanceof vscode.TabInputWebview ? "webview " + input.viewType : input instanceof vscode.TabInputText ? "text " + input.uri.fsPath : "other";
  return "\"" + tab.label + "\" (" + kind + ")";
}

function isReadableTab(tab: vscode.Tab): boolean {
  if (tab.input instanceof vscode.TabInputText) {
    return tab.input.uri.path.toLowerCase().endsWith(".md");
  }
  if (tab.input instanceof vscode.TabInputWebview) {
    const viewType = tab.input.viewType;
    return isClaudeChatViewType(viewType) || isClaudePlanViewType(viewType) || isMarkdownPreviewViewType(viewType);
  }
  return false;
}

/** The label of the active Claude Code chat tab, or undefined when another tab is active. */
function activeClaudeChatLabel(): string | undefined {
  const tab = targetTab();
  if (tab !== undefined && tab.input instanceof vscode.TabInputWebview && isClaudeChatViewType(tab.input.viewType)) {
    return tab.label;
  }
  return undefined;
}

/**
 * Finds the Markdown document to read: the URI VS Code passed to the command,
 * the active Markdown editor, or the file behind the focused Markdown preview.
 */
async function findMarkdownDocument(arg: unknown): Promise<vscode.TextDocument | undefined> {
  if (arg instanceof vscode.Uri) {
    const fromArg = await openMarkdown(arg);
    if (fromArg !== undefined) {
      return fromArg;
    }
  }

  const editor = vscode.window.activeTextEditor;
  if (editor !== undefined && editor.document.languageId === "markdown") {
    return editor.document;
  }

  const tab = targetTab();
  if (tab === undefined) {
    return undefined;
  }
  if (tab.input instanceof vscode.TabInputText) {
    return openMarkdown(tab.input.uri);
  }
  if (tab.input instanceof vscode.TabInputWebview && isMarkdownPreviewViewType(tab.input.viewType)) {
    return findPreviewSource(tab.label);
  }
  if (tab.input instanceof vscode.TabInputWebview && isClaudePlanViewType(tab.input.viewType)) {
    return findClaudePlan(tab.label);
  }
  return undefined;
}

interface PlanFile {
  readonly uri: vscode.Uri;
  readonly heading: string | undefined;
  readonly modified: number;
}

/**
 * Claude Code's plan panel shows a plan saved in its plans folder
 * (%USERPROFILE%/.claude/plans, or CLAUDE_CONFIG_DIR/plans). The tab title is the plan's heading.
 */
async function findClaudePlan(label: string): Promise<vscode.TextDocument | undefined> {
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude");
  const plansDir = vscode.Uri.file(path.join(configDir, "plans"));
  let entries: [string, vscode.FileType][];
  try {
    entries = await vscode.workspace.fs.readDirectory(plansDir);
  } catch {
    return undefined;
  }
  const plans: PlanFile[] = [];
  for (const entry of entries) {
    const name = entry[0];
    if (entry[1] !== vscode.FileType.File || !name.toLowerCase().endsWith(".md")) {
      continue;
    }
    const uri = vscode.Uri.joinPath(plansDir, name);
    try {
      const stat = await vscode.workspace.fs.stat(uri);
      const bytes = await vscode.workspace.fs.readFile(uri);
      plans.push({ uri: uri, heading: firstHeading(new TextDecoder().decode(bytes)), modified: stat.mtime });
    } catch {
      // Skip files that disappear or can't be read.
    }
  }
  const picked = pickPlan(label, plans);
  return picked === undefined ? undefined : openMarkdown(picked.uri);
}

async function openMarkdown(uri: vscode.Uri): Promise<vscode.TextDocument | undefined> {
  try {
    const document = await vscode.workspace.openTextDocument(uri);
    return document.languageId === "markdown" ? document : undefined;
  } catch {
    return undefined;
  }
}

interface DocumentCandidate {
  readonly fileName: string;
  readonly visible: boolean;
  readonly document: vscode.TextDocument;
}

function findPreviewSource(label: string): vscode.TextDocument | undefined {
  const name = previewFileName(label);
  if (name === undefined) {
    return undefined;
  }
  const visibleUris = new Set<string>();
  for (const visibleEditor of vscode.window.visibleTextEditors) {
    visibleUris.add(visibleEditor.document.uri.toString());
  }
  const candidates: DocumentCandidate[] = [];
  for (const document of vscode.workspace.textDocuments) {
    if (document.languageId !== "markdown") {
      continue;
    }
    candidates.push({
      fileName: fileName(document.uri),
      visible: visibleUris.has(document.uri.toString()),
      document: document
    });
  }
  const picked = pickSource(name, candidates);
  return picked === undefined ? undefined : picked.document;
}

function fileName(uri: vscode.Uri): string {
  const parts = uri.path.split("/");
  return parts[parts.length - 1] ?? "Document";
}
