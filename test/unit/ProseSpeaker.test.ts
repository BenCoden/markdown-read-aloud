import * as assert from "node:assert/strict";
import { speakInlineCode, speakProse } from "../../src/speech/ProseSpeaker";
import { planBlock } from "../../src/speech/SpeechPlanner";
import { parseMarkdown } from "../../src/markdown/MarkdownPipeline";

const DICT = { Id: "I D", Dto: "D T O" };

describe("speakProse", function () {
  it("reads headings and paragraphs as sentences", function () {
    assert.equal(speakProse("## Core Design", DICT), "Core Design.");
    assert.equal(speakProse("This is **bold** and *italic*", DICT), "This is bold and italic.");
  });

  it("reads link text only", function () {
    assert.equal(speakProse("See [the docs](https://example.com/x) now.", DICT), "See the docs now.");
  });

  it("reads bare URLs as 'link'", function () {
    assert.equal(speakProse("Go to https://example.com/very/long/path today.", DICT), "Go to link today.");
  });

  it("reads image alt text", function () {
    assert.equal(speakProse("![Order flow diagram](a.png)", DICT), "Order flow diagram.");
  });

  it("speaks inline code identifiers as words", function () {
    assert.equal(speakProse("Call `GetOrderById` on `OrderService`.", DICT), "Call Get Order By I D on Order Service.");
  });

  it("reads list items without markers, including task checkboxes", function () {
    assert.equal(speakProse("- [x] Ship the scaffold", DICT), "Ship the scaffold.");
    assert.equal(speakProse("Ship it", DICT), "Ship it.");
  });

  it("reads block quotes", function () {
    assert.equal(speakProse("> Spoken text here", DICT), "Spoken text here.");
  });

  it("announces tables", function () {
    assert.equal(speakProse("| a | b |\n|--|--|\n| 1 | 2 |\n| 3 | 4 |", DICT), "Table, 3 rows, 2 columns.");
  });

  it("replaces arrows and ranges", function () {
    assert.equal(speakProse("Input -> output, pages 3-5", DICT), "Input to output, pages 3 to 5.");
  });

  it("drops raw HTML", function () {
    assert.equal(speakProse("Hello <br> world", DICT), "Hello world.");
  });
});

describe("speakInlineCode", function () {
  it("speaks dotted names and calls", function () {
    assert.equal(speakInlineCode("OrderService.GetById()", DICT), "Order Service Get By I D");
  });

  it("drops symbols from expressions", function () {
    assert.equal(speakInlineCode("x => x.Id", DICT), "x x I D");
  });
});

describe("planBlock", function () {
  const options = { pronunciation: DICT, codeDefaultLevel: "summary" as const, codeOtherLanguages: "announce" as const };

  it("announces C# and other-language code blocks", function () {
    const { blocks } = parseMarkdown("```csharp\nvar a = 1;\nvar b = 2;\n```\n\n```python\nprint(1)\n```");
    assert.equal(planBlock(blocks[0], options)?.spokenText, "C# code block, 2 lines.");
    assert.equal(planBlock(blocks[1], options)?.spokenText, "Python code block, 1 line, skipped.");
  });

  it("skips other languages silently when configured", function () {
    const { blocks } = parseMarkdown("```python\nprint(1)\n```");
    assert.equal(planBlock(blocks[0], { ...options, codeOtherLanguages: "silent" }), undefined);
  });

  it("skips C# and XML when the default level is skip", function () {
    const { blocks } = parseMarkdown("```xml\n<a/>\n```");
    assert.equal(planBlock(blocks[0], { ...options, codeDefaultLevel: "skip" }), undefined);
  });
});
