import * as assert from "node:assert/strict";
import { canonicalJson, computeCacheKey, normalizeSpokenText } from "../../src/cache/CacheKey";
import type { CacheKeyInput } from "../../src/cache/CacheKey";

function baseInput(): CacheKeyInput {
  return {
    providerId: "elevenlabs",
    voiceId: "voice-1",
    modelId: "model-1",
    voiceSettings: { stability: 0.5, similarity: 0.75 },
    outputFormat: "mp3_44100_128",
    spokenText: "Return order."
  };
}

describe("computeCacheKey", function () {
  it("is stable for identical input", function () {
    assert.equal(computeCacheKey(baseInput()), computeCacheKey(baseInput()));
  });

  it("ignores whitespace differences in spoken text", function () {
    const spaced = baseInput();
    spaced.spokenText = "  Return\n\n   order.  ";
    assert.equal(computeCacheKey(spaced), computeCacheKey(baseInput()));
  });

  it("ignores voice-setting key order", function () {
    const reordered = baseInput();
    reordered.voiceSettings = { similarity: 0.75, stability: 0.5 };
    assert.equal(computeCacheKey(reordered), computeCacheKey(baseInput()));
  });

  it("changes when the voice, model, provider, format or text changes", function () {
    const base = computeCacheKey(baseInput());
    const variants: Array<Partial<CacheKeyInput>> = [
      { voiceId: "voice-2" },
      { modelId: "model-2" },
      { providerId: "edge" },
      { outputFormat: "opus" },
      { spokenText: "Return orders." }
    ];
    for (const change of variants) {
      const changed = { ...baseInput(), ...change };
      assert.notEqual(computeCacheKey(changed), base, JSON.stringify(change));
    }
  });
});

describe("normalizeSpokenText", function () {
  it("collapses whitespace and trims", function () {
    assert.equal(normalizeSpokenText(" a \t b\n c "), "a b c");
  });
});

describe("canonicalJson", function () {
  it("sorts nested keys", function () {
    assert.equal(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 4, e: 5 }] } }), '{"a":{"c":[3,{"e":5,"f":4}],"d":2},"b":1}');
  });
});
