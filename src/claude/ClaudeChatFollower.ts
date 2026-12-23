import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { latestReply, pickTranscript, projectFolderName, transcriptTitle } from "./ClaudeTranscript";

/** Receives Claude's latest reply each time it changes. */
export interface ReplySink {
  showReply(title: string, markdown: string): void;
}

interface TranscriptFile {
  readonly uri: vscode.Uri;
  readonly title: string | undefined;
  readonly modified: number;
  readonly hasReply: boolean;
}

const WAITING_MARKDOWN = "Waiting for Claude's reply…";

/**
 * Follows one Claude Code chat transcript and shows Claude's latest reply.
 * The transcript is re-read when it changes (debounced), so the Reader updates as Claude replies.
 */
export class ClaudeChatFollower implements vscode.Disposable {
  private watcher: vscode.FileSystemWatcher | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private lastMarkdown = "";

  private constructor(
    private readonly transcript: vscode.Uri,
    private readonly title: string,
    private readonly sink: ReplySink,
    private readonly log: vscode.LogOutputChannel
  ) {}

  /** Finds the transcript for a chat tab and starts following it. Returns undefined when there's no transcript. */
  static async start(tabLabel: string, sink: ReplySink, log: vscode.LogOutputChannel): Promise<ClaudeChatFollower | undefined> {
    const transcript = await findTranscript(tabLabel);
    if (transcript === undefined) {
      return undefined;
    }
    log.info("Claude chat \"" + tabLabel + "\": transcript " + transcript.uri.fsPath + " (title " + JSON.stringify(transcript.title ?? null) + ")");
    const follower = new ClaudeChatFollower(transcript.uri, "Claude: " + (transcript.title ?? tabLabel), sink, log);
    const shown = await follower.refresh();
    if (!shown) {
      // No text from Claude yet: open the Reader anyway and fill it in when the reply arrives.
      follower.lastMarkdown = WAITING_MARKDOWN;
      sink.showReply(follower.title, WAITING_MARKDOWN);
    }
    follower.watch();
    return follower;
  }

  dispose(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
    this.watcher?.dispose();
    this.watcher = undefined;
  }

  private watch(): void {
    const folder = vscode.Uri.file(path.dirname(this.transcript.fsPath));
    const pattern = new vscode.RelativePattern(folder, path.basename(this.transcript.fsPath));
    this.watcher = vscode.workspace.createFileSystemWatcher(pattern, true, false, true);
    this.watcher.onDidChange(this.scheduleRefresh, this);
  }

  private scheduleRefresh(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(this.refreshFromTimer.bind(this), 400);
  }

  private refreshFromTimer(): void {
    this.timer = undefined;
    void this.refresh();
  }

  /** Re-reads the transcript and shows the reply if it changed. Returns false when there's no reply yet. */
  private async refresh(): Promise<boolean> {
    let text: string;
    try {
      text = new TextDecoder().decode(await vscode.workspace.fs.readFile(this.transcript));
    } catch (error) {
      this.log.warn("Could not read Claude transcript: " + String(error));
      return false;
    }
    const reply = latestReply(text);
    if (reply === undefined) {
      return false;
    }
    if (reply.markdown !== this.lastMarkdown) {
      this.lastMarkdown = reply.markdown;
      this.sink.showReply(this.title, reply.markdown);
    }
    return true;
  }
}

/** Claude Code's projects folder: CLAUDE_CONFIG_DIR/projects, or %USERPROFILE%/.claude/projects. */
function projectsRoot(): vscode.Uri {
  const configDir = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude");
  return vscode.Uri.file(path.join(configDir, "projects"));
}

/**
 * Looks in the project folders for the open workspace first, then in every project.
 * Within those, picks the newest transcript whose title matches the tab, or else the newest transcript.
 */
async function findTranscript(tabLabel: string): Promise<TranscriptFile | undefined> {
  const root = projectsRoot();
  const folders = await listFolders(root);
  const preferred = new Set<string>();
  for (const workspaceFolder of vscode.workspace.workspaceFolders ?? []) {
    preferred.add(projectFolderName(workspaceFolder.uri.fsPath).toLowerCase());
  }
  const workspaceFolders: string[] = [];
  for (const folder of folders) {
    if (preferred.has(folder.toLowerCase())) {
      workspaceFolders.push(folder);
    }
  }
  const searchOrder = workspaceFolders.length > 0 ? workspaceFolders : folders;
  const files = await listTranscripts(root, searchOrder);
  return pickTranscript(tabLabel, files);
}

async function listFolders(root: vscode.Uri): Promise<string[]> {
  const names: string[] = [];
  try {
    for (const entry of await vscode.workspace.fs.readDirectory(root)) {
      if (entry[1] === vscode.FileType.Directory) {
        names.push(entry[0]);
      }
    }
  } catch {
    // No projects folder: Claude Code isn't installed or hasn't saved a chat yet.
  }
  return names;
}

async function listTranscripts(root: vscode.Uri, folders: readonly string[]): Promise<TranscriptFile[]> {
  const stats: { uri: vscode.Uri; modified: number }[] = [];
  for (const folder of folders) {
    const folderUri = vscode.Uri.joinPath(root, folder);
    let entries: [string, vscode.FileType][];
    try {
      entries = await vscode.workspace.fs.readDirectory(folderUri);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry[1] !== vscode.FileType.File || !entry[0].endsWith(".jsonl")) {
        continue;
      }
      const uri = vscode.Uri.joinPath(folderUri, entry[0]);
      try {
        const stat = await vscode.workspace.fs.stat(uri);
        stats.push({ uri: uri, modified: stat.mtime });
      } catch {
        // Skip files that disappear.
      }
    }
  }

  // Transcripts can be large: only the newest few are opened to read their titles.
  stats.sort(byNewest);
  const files: TranscriptFile[] = [];
  for (const item of stats.slice(0, MAX_TRANSCRIPTS_READ)) {
    try {
      const text = new TextDecoder().decode(await vscode.workspace.fs.readFile(item.uri));
      files.push({ uri: item.uri, title: transcriptTitle(text), modified: item.modified, hasReply: latestReply(text) !== undefined });
    } catch {
      // Skip files that can't be read.
    }
  }
  return files;
}

const MAX_TRANSCRIPTS_READ = 20;

function byNewest(left: { modified: number }, right: { modified: number }): number {
  return right.modified - left.modified;
}
