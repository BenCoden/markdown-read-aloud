import * as assert from "node:assert/strict";
import { applyPronunciation, BUILT_IN_PRONUNCIATION, mergePronunciation, pronunciationUpdate, withUserEntry } from "../../src/speech/Pronunciation";
import { speakInlineCode, speakProse } from "../../src/speech/ProseSpeaker";

describe("Pronunciation", function () {
  const dict = mergePronunciation({});

  it("replaces whole words in prose", function () {
    assert.equal(speakProse("Parse the JSON with SQL.", dict), "Parse the jay-son with sequel.");
  });

  it("matches keys with symbols and prefers the longest key", function () {
    assert.equal(applyPronunciation("Use ASP.NET and .NET with C# or F#.", dict), "Use A S P dot net and dot net with C sharp or F sharp.");
    assert.equal(applyPronunciation("Pick one, e.g. Vite, i.e. fast.", dict), "Pick one, for example veet, that is fast.");
  });

  it("leaves words that are part of longer words", function () {
    assert.equal(applyPronunciation("JSONL files and MySQL and characters", dict), "JSONL files and MySQL and characters");
  });

  it("is case-sensitive", function () {
    assert.equal(applyPronunciation("Claude and claude", dict), "clawed and claude");
  });

  it("applies to link text and image alt text", function () {
    assert.equal(speakProse("See [the JSON spec](https://json.org) and ![YAML diagram](a.png)", dict), "See the jay-son spec and yammel diagram.");
  });

  it("applies to inline code, including symbol keys", function () {
    assert.equal(speakInlineCode("C#", dict), "C sharp");
    assert.equal(speakInlineCode("GetJSON", dict), "Get jay-son");
    assert.equal(speakInlineCode("UserDto", dict), "User D T O");
  });

  it("lets user entries add, override and turn off built-in entries", function () {
    const merged = mergePronunciation({ Contoso: "con-toe-so", SQL: "S Q L", Claude: "" });
    assert.equal(applyPronunciation("Contoso runs SQL with Claude", merged), "con-toe-so runs S Q L with Claude");
  });

  it("builds the setting value for one fixed word", function () {
    assert.deepEqual(pronunciationUpdate({}, "Contoso", "con-toe-so"), { Contoso: "con-toe-so" });
    assert.deepEqual(pronunciationUpdate({ SQL: "S Q L" }, "SQL", BUILT_IN_PRONUNCIATION.SQL), {});
    assert.deepEqual(pronunciationUpdate({}, "JSON", ""), { JSON: "" });
    assert.deepEqual(pronunciationUpdate({ Contoso: "con-toe-so" }, "Contoso", ""), {});
  });
});

describe("withUserEntry", function () {
  it("sets, replaces and removes one entry", function () {
    assert.deepEqual(withUserEntry({ A: "a" }, "B", "b"), { A: "a", B: "b" });
    assert.deepEqual(withUserEntry({ A: "a" }, "A", "eh"), { A: "eh" });
    assert.deepEqual(withUserEntry({ A: "a", JSON: "" }, "JSON", undefined), { A: "a" });
  });
});
