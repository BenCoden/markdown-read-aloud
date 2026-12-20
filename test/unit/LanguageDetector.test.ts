import * as assert from "node:assert/strict";
import { detectLanguage } from "../../src/markdown/LanguageDetector";

describe("detectLanguage", function () {
  it("maps C# fence tags", function () {
    assert.equal(detectLanguage("csharp", ""), "csharp");
    assert.equal(detectLanguage("cs", ""), "csharp");
    assert.equal(detectLanguage("C#", ""), "csharp");
  });

  it("maps XML-family fence tags", function () {
    for (const tag of ["xml", "xaml", "csproj", "config", "props", "targets", "resx"]) {
      assert.equal(detectLanguage(tag, ""), "xml", tag);
    }
  });

  it("treats other tagged languages as other, even if the code looks like C#", function () {
    assert.equal(detectLanguage("python", "class Foo: pass"), "other");
  });

  it("detects untagged XML by a leading angle bracket", function () {
    assert.equal(detectLanguage(undefined, "  <Project Sdk=\"Microsoft.NET.Sdk\">"), "xml");
  });

  it("detects untagged C# by keywords", function () {
    assert.equal(detectLanguage(undefined, "public class OrderService { }"), "csharp");
    assert.equal(detectLanguage("", "var total = a + b;"), "csharp");
  });

  it("returns other for untagged unknown code", function () {
    assert.equal(detectLanguage(undefined, "echo hello"), "other");
  });
});
