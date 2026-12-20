import * as assert from "node:assert/strict";
import { splitIdentifier, speakIdentifier } from "../../src/speech/Names";

const DICTIONARY = { Id: "I D", Dto: "D T O", Db: "database", Wisej: "Wiz J" };

describe("splitIdentifier", function () {
  it("splits PascalCase and camelCase", function () {
    assert.deepEqual(splitIdentifier("GetOrderById"), ["Get", "Order", "By", "Id"]);
    assert.deepEqual(splitIdentifier("orderCount"), ["order", "Count"]);
  });

  it("keeps acronym runs together", function () {
    assert.deepEqual(splitIdentifier("XMLParser"), ["XML", "Parser"]);
    assert.deepEqual(splitIdentifier("HttpClient"), ["Http", "Client"]);
  });

  it("drops leading underscores and this.", function () {
    assert.deepEqual(splitIdentifier("_repository"), ["repository"]);
    assert.deepEqual(splitIdentifier("this.total"), ["total"]);
  });

  it("splits digits", function () {
    assert.deepEqual(splitIdentifier("Grid1"), ["Grid", "1"]);
  });

  it("splits the interface I prefix", function () {
    assert.deepEqual(splitIdentifier("IOrderService"), ["I", "Order", "Service"]);
  });
});

describe("speakIdentifier", function () {
  it("applies the pronunciation dictionary to whole words", function () {
    assert.equal(speakIdentifier("OrderDto", DICTIONARY), "Order D T O");
    assert.equal(speakIdentifier("GetOrderById", DICTIONARY), "Get Order By I D");
    assert.equal(speakIdentifier("WisejForm", DICTIONARY), "Wiz J Form");
  });

  it("does not apply the dictionary inside larger words", function () {
    assert.equal(speakIdentifier("Idle", DICTIONARY), "Idle");
  });

  it("spells short all-caps acronyms", function () {
    assert.equal(speakIdentifier("XMLParser", DICTIONARY), "X M L Parser");
    assert.equal(speakIdentifier("IOException", DICTIONARY), "I O Exception");
  });
});
