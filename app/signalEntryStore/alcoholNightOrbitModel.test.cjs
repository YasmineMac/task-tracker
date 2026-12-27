const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function load(file) {
  const output = {};
  const code = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("exports", "require", code)(output, id =>
    id.startsWith(".") ? load(path.resolve(path.dirname(file), id + ".ts")) : require(id));
  return output;
}
const { groupOrbitNights, hourlyPace, filterOrbitNights, usualOrbitNight } = load(path.join(__dirname, "alcoholNightOrbitModel.ts"));
const record = (label, timestamp, amount, timestampQuality = "verified") => ({
  date: timestamp?.slice(0, 10) ?? "2042-01-01", label, timestamp, amount, timestampQuality, category: "other",
});
const drink = (name, minute, units) => ({ name, minute, units, category: "other", timestamp: 0, clock: "" });

test("groups after midnight under the night start across years, with real-time and edge rules", () => {
  const nights = groupOrbitNights([
    record("Fixture A", "2041-12-31T17:00:00+04:00", 1),
    record("Fixture B", "2041-12-31T22:00:00+04:00", 2),
    record("Fixture C", "2042-01-01T02:00:00+04:00", 3, "estimated"),
    record("Fixture D", "2042-01-01T07:00:00+04:00", 4),
    record("Fixture E", "2041-12-31T23:00:00+04:00", 5, "unknown"),
    record("Untimed", null, 6),
  ], "2041");
  assert.equal(nights.length, 1);
  assert.equal(nights[0].date, "2041-12-31");
  assert.deepEqual(nights[0].drinks.map(item => [item.minute, item.clock]), [
    [0, "17:00"], [240, "22:00"], [480, "02:00"], [720, "07:00"],
  ]);
});

test("pace uses all eligible nights as denominator and counts a night once per hour", () => {
  const nights = [
    { date: "2042-01-03", drinks: [drink("A", 30, 1), drink("B", 45, 2)] },
    { date: "2042-01-04", drinks: [drink("A", 30, 3), drink("C", 720, 3)] },
    { date: "2042-01-05", drinks: [drink("C", 120, 3)] },
  ];
  const pace = hourlyPace(nights);
  assert.equal(pace.hours[0].average, 2);
  assert.equal(pace.hours[0].nights, 2);
  assert.equal(pace.hours[11].average, 1);
  assert.equal(pace.average, 4 / 3);
  assert.equal(pace.busiest, 0);
  assert.equal(filterOrbitNights(nights, "Fri").length, 1);
  assert.equal(filterOrbitNights(nights, "Sat").length, 1);
  assert.equal(filterOrbitNights(nights, "Other").length, 1);
});

test("usual night uses median count, eligible nights, rounded minutes and conditional next drink", () => {
  const nights = [
    { drinks: [drink("Fixture A", 61, 1), drink("Fixture B", 105, 2), drink("Fixture C", 240, 1)] },
    { drinks: [drink("Fixture A", 67, 3), drink("Fixture B", 108, 4)] },
    { drinks: [drink("Fixture D", 70, 3), drink("Fixture C", 121, 4)] },
    { drinks: [drink("Fixture A", 72, null)] },
  ];
  const usual = usualOrbitNight(nights);
  assert.equal(usual.count, 2);
  assert.equal(usual.steps[0].minute, 70);
  assert.equal(usual.steps[0].drink.name, "Fixture A");
  assert.equal(usual.steps[0].share, .75);
  assert.equal(usual.steps[0].units, 2);
  assert.equal(usual.steps[0].next[0].name, "Fixture B");
  assert.equal(usual.steps[0].nextShare, 1);
  assert.equal(usual.steps[1].eligible, 3);
  assert.equal(usual.steps[1].share, 2 / 3);
  assert.equal(usual.steps[1].cumulative, 5);
});
