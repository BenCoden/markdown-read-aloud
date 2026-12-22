import * as assert from "node:assert/strict";
import { isMarkdownPreviewViewType, pickSource, previewFileName } from "../../src/ui/PreviewSource";

describe("previewFileName", function () {
  it("reads a normal preview label", function () {
    assert.equal(previewFileName("Preview test.md"), "test.md");
  });

  it("reads a locked preview label", function () {
    assert.equal(previewFileName("[Preview] notes.md"), "notes.md");
  });

  it("keeps spaces in file names", function () {
    assert.equal(previewFileName("Preview my notes.md"), "my notes.md");
  });

  it("ignores other labels", function () {
    assert.equal(previewFileName("test.md"), undefined);
    assert.equal(previewFileName("Preview "), undefined);
  });
});

describe("isMarkdownPreviewViewType", function () {
  it("matches the built-in preview", function () {
    assert.equal(isMarkdownPreviewViewType("mainThreadWebview-markdown.preview"), true);
    assert.equal(isMarkdownPreviewViewType("markdown.preview"), true);
  });

  it("rejects other webviews", function () {
    assert.equal(isMarkdownPreviewViewType("mainThreadWebview-readAloud.reader"), false);
  });
});

describe("pickSource", function () {
  it("prefers a visible editor with the same name", function () {
    const hidden = { fileName: "a.md", visible: false, id: 1 };
    const shown = { fileName: "a.md", visible: true, id: 2 };
    assert.equal(pickSource("a.md", [hidden, shown])?.id, 2);
  });

  it("falls back to an open document with the same name", function () {
    const hidden = { fileName: "a.md", visible: false, id: 1 };
    const other = { fileName: "b.md", visible: true, id: 2 };
    assert.equal(pickSource("a.md", [other, hidden])?.id, 1);
  });

  it("returns undefined when nothing matches", function () {
    assert.equal(pickSource("a.md", [{ fileName: "b.md", visible: true }]), undefined);
  });
});
