const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const exportsForTest = {};
runInNewContext(ts.transpileModule(readFileSync(__dirname + "/alcoholHistory.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { exports: exportsForTest });

test("daily alcohol totals sum known units and preserve unknown amounts", () => {
  const { knownUnits, unknownCount, date } = exportsForTest.summarizeAlcoholHistory("2035-02-15", [
    { alcoholUnits: 1.25 }, { alcoholUnits: null }, { alcoholUnits: 1.25 },
    { alcoholUnits: 3 }, { alcoholUnits: 1 },
  ]);
  assert.equal(date, "2035-02-15");
  assert.equal(knownUnits, 6.5);
  assert.equal(unknownCount, 1);
  assert.equal(exportsForTest.summarizeAlcoholHistory(date, [{}]).knownUnits, null);
});

test("reconstructed totals and uncertainty take precedence without counting timed rows twice", () => {
  const date = "2035-02-15";
  const reconstructed = { date, knownUnits: 6.5, unknownCount: 1, uncertaintyFlags: ["quantity_unknown"] };
  const timed = [{ alcoholUnits: 1.25 }, { alcoholUnits: null }];
  assert.strictEqual(exportsForTest.resolveAlcoholHistoryTotal(date, reconstructed, timed), reconstructed);
  assert.equal(exportsForTest.resolveAlcoholHistoryTotal(date, undefined, timed).knownUnits, 1.25);
  assert.equal(exportsForTest.resolveAlcoholHistoryTotal(date, undefined, []), undefined);
});
