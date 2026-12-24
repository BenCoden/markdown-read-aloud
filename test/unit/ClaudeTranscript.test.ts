import * as assert from "node:assert/strict";
import { isClaudeChatViewType, latestReply, pickTranscript, projectFolderName, transcriptTitle } from "../../src/claude/ClaudeTranscript";

function line(value: unknown): string {
  return JSON.stringify(value);
}

function user(content: unknown, extra: object = {}): string {
  return line({ type: "user", message: { role: "user", content: content }, ...extra });
}

function assistant(id: string, blocks: unknown[], extra: object = {}): string {
  return line({ type: "assistant", message: { id: id, role: "assistant", content: blocks }, ...extra });
}

describe("latestReply", function () {
  it("returns Claude's text after the last prompt", function () {
    const jsonl = [
      user("First question"),
      assistant("m1", [{ type: "text", text: "First answer" }]),
      user("Add the id thing as a todo"),
      assistant("m2", [{ type: "thinking", thinking: "hmm" }]),
      assistant("m2", [{ type: "tool_use", id: "t1", name: "Bash", input: {} }]),
      user([{ type: "tool_result", tool_use_id: "t1", content: "OUT" }]),
      assistant("m3", [{ type: "text", text: "The modal is built.\n\n**What's new**\n\n- Overview section" }])
    ].join("\n");
    assert.deepEqual(latestReply(jsonl), {
      prompt: "Add the id thing as a todo",
      markdown: "The modal is built.\n\n**What's new**\n\n- Overview section"
    });
  });

  it("joins text from several assistant messages in the same turn", function () {
    const jsonl = [
      user("Go"),
      assistant("m1", [{ type: "text", text: "Starting." }]),
      assistant("m1", [{ type: "tool_use", id: "t1", name: "Read", input: {} }]),
      user([{ type: "tool_result", tool_use_id: "t1", content: "file" }]),
      assistant("m2", [{ type: "text", text: "Done." }])
    ].join("\n");
    assert.equal(latestReply(jsonl)?.markdown, "Starting.\n\nDone.");
  });

  it("ignores duplicate records of the same block", function () {
    const jsonl = [user("Go"), assistant("m1", [{ type: "text", text: "Once" }]), assistant("m1", [{ type: "text", text: "Once" }])].join("\n");
    assert.equal(latestReply(jsonl)?.markdown, "Once");
  });

  it("skips sub-agent, meta and command-echo records", function () {
    const jsonl = [
      user("Real prompt"),
      assistant("m1", [{ type: "text", text: "Visible" }]),
      assistant("s1", [{ type: "text", text: "Sub-agent chatter" }], { isSidechain: true }),
      user("<command-name>/compact</command-name>"),
      user("Injected context", { isMeta: true })
    ].join("\n");
    assert.deepEqual(latestReply(jsonl), { prompt: "Real prompt", markdown: "Visible" });
  });

  it("treats a prompt given as text blocks like a string prompt", function () {
    const jsonl = [user([{ type: "text", text: "Block prompt" }]), assistant("m1", [{ type: "text", text: "Answer" }])].join("\n");
    assert.equal(latestReply(jsonl)?.prompt, "Block prompt");
  });

  it("keeps the previous reply while Claude works on a new prompt with tool calls only", function () {
    const jsonl = [
      user("First"),
      assistant("m1", [{ type: "text", text: "First answer" }]),
      user("Second"),
      assistant("m2", [{ type: "tool_use", id: "t1", name: "Grep", input: {} }]),
      user([{ type: "tool_result", tool_use_id: "t1", content: "hits" }])
    ].join("\n");
    assert.deepEqual(latestReply(jsonl), { prompt: "First", markdown: "First answer" });
  });

  it("returns undefined before Claude replies", function () {
    assert.equal(latestReply([user("Hello")].join("\n")), undefined);
    assert.equal(latestReply(""), undefined);
  });

  it("survives a half-written last line", function () {
    const jsonl = [user("Go"), assistant("m1", [{ type: "text", text: "Answer" }]), '{"type":"assistant","mess'].join("\n");
    assert.equal(latestReply(jsonl)?.markdown, "Answer");
  });
});

describe("transcriptTitle", function () {
  it("prefers the user's title over Claude's", function () {
    const jsonl = [line({ type: "ai-title", aiTitle: "Generated" }), line({ type: "custom-title", customTitle: "Development Chat" })].join("\n");
    assert.equal(transcriptTitle(jsonl), "Development Chat");
  });

  it("falls back to Claude's title", function () {
    assert.equal(transcriptTitle(line({ type: "ai-title", aiTitle: "Fix the grid" })), "Fix the grid");
    assert.equal(transcriptTitle(user("x")), undefined);
  });
});

describe("Claude chat helpers", function () {
  it("names the project folder the way Claude Code does", function () {
    assert.equal(projectFolderName("d:\\Git\\Contoso"), "d--Git-Contoso");
  });

  it("recognises the chat panel", function () {
    assert.equal(isClaudeChatViewType("mainThreadWebview-claudeVSCodePanel"), true);
    assert.equal(isClaudeChatViewType("mainThreadWebview-claudePlanPreview"), false);
  });

  it("picks the newest transcript with a matching title, else the newest", function () {
    const a = { title: "Development Chat", modified: 1, id: "a" };
    const b = { title: "Development Chat", modified: 4, id: "b" };
    const c = { title: "Other", modified: 9, id: "c" };
    assert.equal(pickTranscript("Development Chat", [a, b, c])?.id, "b");
    assert.equal(pickTranscript("Something long that was cut…", [a, b, c])?.id, "c");
    assert.equal(pickTranscript("Claude Code", []), undefined);
  });

  it("skips newer transcripts with no reply when no title matches", function () {
    const chat = { title: "Development Chat", modified: 2, hasReply: true, id: "chat" };
    const empty = { title: undefined, modified: 8, hasReply: false, id: "empty" };
    assert.equal(pickTranscript("Claude Code", [chat, empty])?.id, "chat");
    assert.equal(pickTranscript("Claude Code", [empty])?.id, "empty");
  });
});
