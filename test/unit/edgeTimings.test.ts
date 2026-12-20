import * as assert from "node:assert/strict";
import { escapeXml, mapEdgeBoundaries, parseEdgeMetadataChunk } from "../../src/tts/edgeTimings";

function boundary(text: string, offsetMs: number, durationMs: number) {
  return { Offset: offsetMs * 10000, Duration: durationMs * 10000, text: { Text: text, Length: text.length } };
}

describe("mapEdgeBoundaries", function () {
  it("locates words in order and converts ticks to ms", function () {
    const timings = mapEdgeBoundaries("Hello there. Hello again.", [
      boundary("Hello", 100, 300),
      boundary("there", 412, 275),
      boundary("Hello", 1000, 300),
      boundary("again", 1350, 300)
    ]);
    assert.deepEqual(timings[0], { spokenStart: 0, spokenEnd: 5, startMs: 100, endMs: 400 });
    assert.equal(timings[2].spokenStart, 13);
    assert.equal(timings[3].spokenStart, 19);
  });

  it("skips words the voice expanded and keeps going", function () {
    const timings = mapEdgeBoundaries("Returns 5 orders.", [boundary("Returns", 0, 300), boundary("five", 300, 200), boundary("orders", 500, 300)]);
    assert.equal(timings.length, 2);
    assert.equal(timings[1].spokenStart, 10);
  });
});

describe("parseEdgeMetadataChunk", function () {
  it("reads WordBoundary items and ignores others", function () {
    const chunk = JSON.stringify({
      Metadata: [
        { Type: "WordBoundary", Data: boundary("Hi", 100, 200) },
        { Type: "SessionEnd", Data: {} }
      ]
    });
    const result = parseEdgeMetadataChunk(chunk);
    assert.equal(result.length, 1);
    assert.equal(result[0].text.Text, "Hi");
  });

  it("returns nothing for invalid JSON", function () {
    assert.deepEqual(parseEdgeMetadataChunk("not json"), []);
  });
});

describe("escapeXml", function () {
  it("escapes SSML-special characters", function () {
    assert.equal(escapeXml(`a < b & "c" > 'd'`), "a &lt; b &amp; &quot;c&quot; &gt; &apos;d&apos;");
  });
});
