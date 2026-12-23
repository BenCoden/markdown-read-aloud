import * as assert from "node:assert/strict";
import { firstHeading, isClaudePlanViewType, isMarkdownPreviewViewType, pickPlan, pickSource, planLabelMatches, previewFileName } from "../../src/ui/PreviewSource";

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

describe("Claude plan panel", function () {
  it("recognises the plan panel view type", function () {
    assert.equal(isClaudePlanViewType("mainThreadWebview-claudePlanPreview"), true);
    assert.equal(isClaudePlanViewType("mainThreadWebview-markdown.preview"), false);
  });

  it("reads the first heading", function () {
    assert.equal(firstHeading("\n# US-6779 Phase One, PR 1: My Work Streams screen\n\n## Context"), "US-6779 Phase One, PR 1: My Work Streams screen");
    assert.equal(firstHeading("no heading here"), undefined);
  });

  it("matches a cut-off tab label to the full heading", function () {
    assert.equal(planLabelMatches("US-6779 Phase One, PR 1: My…", "US-6779 Phase One, PR 1: My Work Streams screen with the data grid"), true);
    assert.equal(planLabelMatches("US-6779 Phase One, PR 1: My…", "US-6780 Something else"), false);
    assert.equal(planLabelMatches("Short plan", "Short plan"), true);
  });

  it("picks the newest matching plan, else the newest plan", function () {
    const old = { heading: "US-6779 Phase One, PR 1: My Work Streams", modified: 1, id: "old" };
    const match = { heading: "US-6779 Phase One, PR 1: My Work Streams", modified: 5, id: "match" };
    const other = { heading: "Another plan", modified: 9, id: "other" };
    assert.equal(pickPlan("US-6779 Phase One, PR 1: My…", [old, match, other])?.id, "match");
    assert.equal(pickPlan("Unknown title…", [old, match, other])?.id, "other");
    assert.equal(pickPlan("Anything", []), undefined);
  });
});
