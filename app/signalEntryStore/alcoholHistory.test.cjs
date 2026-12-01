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

test("Tracker gives imported days precedence and preserves date-only and unknown entries", () => {
  const [first, second, third, fourth, outside] = ["2035-02-15", "2035-02-16", "2035-02-17", "2035-02-18", "2034-01-01"];
  const imported = [
    { date: first, knownUnits: 6.5, unknownCount: 1, uncertaintyFlags: ["quantity_unknown"] },
    { date: second, knownUnits: 10, unknownCount: 0, uncertaintyFlags: ["date_uncertain"] },
    { date: outside, knownUnits: 50, unknownCount: 0 },
  ];
  const timed = new Map([
    [first, [{ alcoholUnits: 3 }]],
    [third, [{ alcoholUnits: 2 }, { alcoholUnits: 1 }]],
    [fourth, [{ alcoholUnits: null }]],
  ]);
  const days = exportsForTest.buildAlcoholTrackerDays(imported, timed, new Set([first, second, third, fourth]));
  assert.equal(days.size, 4);
  assert.equal(days.get(first).knownUnits, 6.5);
  assert.equal(days.get(first).detail, "6.5 UK units + unknown · Drink quantity unknown");
  assert.equal(days.get(second).detail, "10.0 UK units · Session date uncertain");
  assert.equal(days.get(third).knownUnits, 3);
  assert.equal(days.get(fourth).detail, "Units unknown");
  assert.equal(days.get(fourth).intensity, 1);
  assert.equal(days.get(second).intensity, 4);
  assert(days.get(third).intensity <= days.get(first).intensity);
});
