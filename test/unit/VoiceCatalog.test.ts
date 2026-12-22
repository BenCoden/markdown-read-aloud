import * as assert from "node:assert/strict";
import { sortVoices } from "../../src/tts/VoiceCatalog";
import type { VoiceInfo } from "../../src/tts/TtsProvider";

function voice(id: string, locale: string, localeName: string, name: string): VoiceInfo {
  return { id, locale, localeName, name, gender: "Male" };
}

describe("sortVoices", function () {
  it("puts en-US first, other English next, then the rest, by locale then name", function () {
    const sorted = sortVoices([
      voice("fr-FR-Henri", "fr-FR", "French (France)", "Henri"),
      voice("en-GB-Ryan", "en-GB", "English (United Kingdom)", "Ryan"),
      voice("en-US-Guy", "en-US", "English (United States)", "Guy"),
      voice("en-AU-William", "en-AU", "English (Australia)", "William"),
      voice("en-US-Andrew", "en-US", "English (United States)", "Andrew")
    ]);
    const ids: string[] = [];
    for (const item of sorted) {
      ids.push(item.id);
    }
    assert.deepEqual(ids, ["en-US-Andrew", "en-US-Guy", "en-AU-William", "en-GB-Ryan", "fr-FR-Henri"]);
  });
});
