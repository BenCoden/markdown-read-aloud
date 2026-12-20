import * as assert from "node:assert/strict";
import { parseMarkdown } from "../../src/markdown/MarkdownPipeline";
import { renderHtml } from "../../src/markdown/HtmlRenderer";

const SAMPLE = [
  "# Title",
  "",
  "First paragraph.",
  "",
  "- item one",
  "- item two",
  "",
  "```csharp",
  "public class A { }",
  "```",
  "",
  "```python",
  "print('x')",
  "```",
  "",
  "First paragraph."
].join("\n");

describe("parseMarkdown", function () {
  it("produces one block per heading, paragraph, list item and code block", function () {
    const { blocks } = parseMarkdown(SAMPLE);
    const kinds: string[] = [];
    for (const block of blocks) {
      kinds.push(block.kind);
    }
    assert.deepEqual(kinds, ["heading", "paragraph", "listItem", "listItem", "code", "code", "paragraph"]);
  });

  it("detects code block languages and line counts", function () {
    const { blocks } = parseMarkdown(SAMPLE);
    assert.equal(blocks[4].language, "csharp");
    assert.equal(blocks[4].lineCount, 1);
    assert.equal(blocks[5].language, "other");
    assert.equal(blocks[5].fenceInfo, "python");
  });

  it("gives duplicate blocks distinct, stable IDs", function () {
    const first = parseMarkdown(SAMPLE).blocks;
    const second = parseMarkdown(SAMPLE).blocks;
    assert.notEqual(first[1].id, first[6].id);
    assert.equal(first[1].id, second[1].id);
    assert.equal(first[6].id, first[1].id + "-1");
  });

  it("keeps the source text of each block", function () {
    const { blocks } = parseMarkdown(SAMPLE);
    assert.equal(blocks[0].sourceText, "# Title");
    assert.equal(SAMPLE.slice(blocks[2].sourceStart, blocks[2].sourceStart + 8), "item one");
  });

  it("renders every block ID into the HTML, including tight list items", function () {
    const parsed = parseMarkdown(SAMPLE);
    const html = renderHtml(parsed.tree);
    for (const block of parsed.blocks) {
      assert.ok(html.includes('data-block-id="' + block.id + '"'), "missing " + block.kind + " " + block.id);
    }
  });

  it("sanitizes raw HTML", function () {
    const parsed = parseMarkdown("Hello <script>alert(1)</script> world");
    const html = renderHtml(parsed.tree);
    assert.ok(!html.includes("<script"));
  });
});
