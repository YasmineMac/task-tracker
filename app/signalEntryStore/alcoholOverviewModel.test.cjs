const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const ts = require("typescript");
const { runInNewContext } = require("node:vm");

function load(file, imports = {}) {
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(__dirname + "/" + file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require: name => imports[name], Date, Intl });
  return exports;
}
const model = load("alcoholOverviewModel.ts", { "./trackerAnalytics": load("trackerAnalytics.ts") });
const literal = value => JSON.parse(JSON.stringify(value));

test("nightly scalar stays canonical and only its positive unassigned balance is marked with a tilde", () => {
  const days = new Map([
    ["2031-02-02", { amount: 6, count: 0, unknown: false }],
    ["2031-02-17", { amount: null, count: 0, unknown: true, unitRange: { min: 4, max: 9 } }],
  ]);
  const records = [
    { date: "2031-02-02", label: "Wine", amount: 2, quantity: 1 },
    { date: "2031-02-02", label: "Cider", amount: null, quantity: 2 },
    { date: "2031-02-17", label: "Cocktail", amount: null, quantity: undefined },
  ];
  const nights = model.overviewNights(days, records);
  assert.deepEqual(literal(nights[0].drinks.map(({ units, allocated }) => [units, allocated])), [[2, false], [4, true]]);
  assert.deepEqual(literal(nights[1].drinks.map(({ units, allocated }) => [units, allocated])), [[null, false]]);
  assert.equal(model.unitLabel(nights[1].units), "4–9");
  const summary = model.overviewSummary(nights, "2031-02-23");
  assert.deepEqual(literal(summary.perWeek), { min: 2.5, max: 3.75 });
  assert.deepEqual(literal(summary.perNight), { min: 5, max: 7.5 });
  const bars = model.overviewSeries(nights, [], "Days", "2031-02-23");
  assert.equal(bars.filter(bar => bar.night).at(-1).key, "2031-02-17");
  assert.equal(model.unitLabel(model.overviewSeries(nights, [], "Months", "2031-02-23")[0].units), "10–15");
});

test("Hours uses timed drink evidence only, keeps overnight attribution and never redistributes a nightly total", () => {
  const nights = [{ date: "2031-02-02", units: { min: 10, max: 10 }, drinks: [] }];
  const rows = [
    { date: "2031-02-02", timestamp: "2031-02-02T21:15:00Z", amount: 2 },
    { date: "2031-02-02", timestamp: "2031-02-02T21:45:00Z", amount: 1 },
    { date: "2031-02-02", timestamp: "2031-02-03T00:10:00Z", amount: null },
    { date: "2031-02-02", timestamp: null, amount: 8 },
  ];
  const hours = model.overviewSeries(nights, rows, "Hours", "2031-02-05");
  assert.equal(hours.length, 2);
  assert.equal(hours[0].date, "2031-02-02");
  assert.equal(model.unitLabel(hours[0].units), "3");
  assert.equal(hours[1].units, null);
  assert(hours[0].key < hours[1].key);
});

test("night dial ignores untimed drinks and keeps post-midnight starts on the same night", () => {
  const rows = [
    { date: "2031-02-02", timestamp: "2031-02-02T21:00:00", amount: 2 },
    { date: "2031-02-02", timestamp: "2031-02-03T00:30:00", amount: 1 },
    { date: "2031-02-03", timestamp: "2031-02-03T21:30:00", amount: 4 },
    { date: "2031-02-03", timestamp: "2031-02-03T22:00:00", amount: null },
    { date: "2031-02-08", timestamp: null, amount: 10 },
  ];
  const profile = model.overviewNightProfile(rows);
  assert.equal(profile.timedNights, 2);
  assert.deepEqual(literal(profile.typical), { first: 21.25, last: 23.25 });
  assert.equal(profile.hours[21].average, 3);
  assert.equal(profile.hours[0].average, 0.5);
  assert.equal(profile.hours[22].average, null);
});

test("weekday petals count all logged nights and retain the known unit bounds", () => {
  const days = model.overviewWeekdays([
    { date: "2031-02-02", units: { min: 2, max: 4 } },
    { date: "2031-02-09", units: null },
    { date: "2031-02-16", units: { min: 4, max: 8 } },
  ]);
  assert.deepEqual(literal(days[6]), { count: 3, average: { min: 3, max: 6 } });
  assert.deepEqual(literal(days[0]), { count: 0, average: null });
});

test("day, week and month receipts use chronological bars and preserve their authoritative totals", () => {
  const nights = [
    { date: "2031-02-03", units: { min: 4, max: 4 }, drinks: [
      { name: "White wine", category: "wine", units: 4, quantity: 2, allocated: true },
    ] },
    { date: "2031-02-05", units: { min: 2, max: 4 }, drinks: [
      { name: "white  wine", category: "wine", units: 2, quantity: 1, allocated: false },
      { name: "Martini", category: "cocktail", units: null, allocated: false },
    ] },
  ];
  const days = model.overviewSeries(nights, [], "Days", "2031-02-11");
  assert.deepEqual(literal(days.slice(0, 3).map(bar => bar.date)), ["2031-02-03", "2031-02-04", "2031-02-05"]);
  assert.equal(days[1].nights.length, 0);
  const weeks = model.overviewSeries(nights, [], "Weeks", "2031-02-11");
  assert.equal(weeks[0].title, "3–9 Feb");
  assert.equal(weeks[1].nights.length, 0);
  const month = model.overviewSeries(nights, [], "Months", "2031-02-11")[0];
  assert.equal(month.title, "February 2031");
  assert.equal(model.unitLabel(month.units), "6–8");
  assert.deepEqual(literal(model.receiptDrinks(month)), [
    { name: "White wine", category: "wine", units: 6, quantity: 3, allocated: true, nights: 2 },
    { name: "Martini", category: "cocktail", units: null, allocated: false, nights: 1 },
  ]);
});

test("timed receipts use just the selected records and keep incomplete grouped quantities unknown", () => {
  const receipt = model.timedReceipt("21:00–22:00", [
    { date: "2031-02-03", label: "Wine", quantity: 1, amount: 2 },
    { date: "2031-02-04", label: "Wine", amount: null },
  ], true);
  assert.equal(model.unitLabel(receipt.units), "2");
  const line = model.receiptDrinks(receipt)[0];
  assert.equal(line.nights, 2);
  assert.equal(line.quantity, undefined);
  assert.equal(line.units, null);
});
