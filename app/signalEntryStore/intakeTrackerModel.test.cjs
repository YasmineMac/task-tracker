const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const ts = require("typescript");

function load(file, dependencies = {}) {
  const exports = {};
  const compiled = ts.transpileModule(readFileSync(__dirname + "/" + file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("exports", "require", compiled)(exports, name => dependencies[name]);
  return exports;
}
const dates = load("alcoholOverviewModel.ts", { "./trackerAnalytics": load("trackerAnalytics.ts") });
const model = load("intakeTrackerModel.ts", { "./alcoholOverviewModel": dates });

test("daily medication totals distinguish variable doses, recorded misses and gaps", () => {
  const entry = (id, date, mg, missed = false) => ({ id, name: "Fixture", date, mg, missed, timestamp: date + "T08:00:00Z" });
  const days = model.intakeDays([
    entry("a", "2026-12-01", 20), entry("b", "2026-12-02", 40),
    entry("c", "2026-12-04", null, true), entry("d", "2026-12-05", null),
  ]);
  assert.equal(days.get("2026-12-01").total, 20);
  assert.equal(days.get("2026-12-02").total, 40);
  assert.equal(days.has("2026-12-03"), false);
  assert.equal(days.get("2026-12-04").missed, true);
  assert.equal(days.get("2026-12-05").taken, true);
  assert.equal(days.get("2026-12-05").unknown, true);
});

test("chronological history groups by local calendar dates and includes empty days", () => {
  const dates = model.intakeDates("2026-11-29", "2026-12-02");
  assert.deepEqual(model.intakePeriods(dates, "Weeks").map(period => period.date), ["2026-11-23", "2026-11-30"]);
  assert.deepEqual(model.intakePeriods(dates, "Months").map(period => period.dates.length), [2, 2]);
  assert.equal(model.caffeineType("Cold brew"), "coffee");
  assert.equal(model.caffeineType("Matcha latte"), "tea");
  assert.equal(model.caffeineType("Coke Zero"), "cola");
  assert.equal(model.intakeGuide, 400);
});
