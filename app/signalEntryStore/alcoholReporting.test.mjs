import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";

function load(file, imports = {}) {
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { Date, Intl, exports, require: name => imports[name] });
  return exports;
}

const analytics = load("./trackerAnalytics.ts");
const imports = { "./trackerAnalytics": analytics };
const model = load("./alcoholReporting.ts", imports);
const overview = load("./alcoholOverviewModel.ts", imports);
const plain = value => JSON.parse(JSON.stringify(value));
const drink = (timestamp, amount = 1, extra = {}) => ({ date: "2031-02-02", timestamp, amount, quantity: 1, ...extra });
process.env.TZ = "UTC";

test("sessions sort original records and split at exactly six elapsed hours", () => {
  const records = [
    drink("2031-02-03T00:30:00Z"),
    drink("2031-02-02T18:30:00.001Z"),
    drink("2031-02-03T06:30:00Z"),
  ];
  const timed = model.timedReportingDrinks(records);
  assert.deepEqual(plain(model.reportingSessions(timed).map(session => session.drinks.length)), [2, 1]);
  assert.deepEqual(records.map(record => record.timestamp), [
    "2031-02-03T00:30:00Z", "2031-02-02T18:30:00.001Z", "2031-02-03T06:30:00Z",
  ]);
  assert.equal(model.reportingSessions(model.timedReportingDrinks(records.slice(1))).length, 2);
});

test("calendar packs all 24 hours while a session spans midnight and preserves empty hours", () => {
  const timed = model.timedReportingDrinks([
    drink("2031-02-02T23:20:00Z", 2.4, { quantity: 2, category: "wine" }),
    drink("2031-02-02T23:48:00Z", 1, { category: "cider" }),
    drink("2031-02-03T02:05:00Z", 5, { quantity: 2, category: "wine" }),
  ]);
  const [session] = model.reportingSessions(timed);
  const first = model.reportingDayHours(timed, "2031-02-02");
  const second = model.reportingDayHours(timed, "2031-02-03");
  assert.equal(first.length, 24);
  assert.equal(second.length, 24);
  assert.equal(first[23].drinks.length, 2);
  assert.equal(second[2].drinks.length, 1);
  assert.equal(first[0].drinks.length, 0);
  const hours = model.reportingSessionHours(session);
  assert.deepEqual(plain(hours.map(hour => hour.label)), ["23:20", "00:00", "01:00", "02:00"]);
  assert.equal(hours[0].start, session.start);
  assert.equal(hours.at(-1).end, session.end);
  assert.deepEqual(plain(hours.map(hour => hour.drinks.length)), [2, 0, 0, 1]);
  const total = model.reportingAmounts(timed);
  assert.equal(total.units, 8.4);
  assert.equal(total.quantity, 5);
  assert.equal(model.reportingAmounts([...first, ...second].flatMap(hour => hour.drinks)).units, total.units);
  assert.equal(model.reportingBreakdown(timed).find(group => group.category === "wine").units, 7.4);
});

test("keeps incomplete archive records out of timeline without moving or distributing daily totals", () => {
  const records = [
    drink(null, 3), drink("unknown", 1), drink("2031-02-02T19:00:00Z", 2, { timestampQuality: "unknown" }),
    drink(null, 4, { orbitTime: "2031-02-02T22:00:00Z", timestampQuality: "estimated" }),
    drink("2031-02-02T23:00:00Z", null, { quantity: undefined }),
  ];
  const timed = model.timedReportingDrinks(records);
  assert.equal(timed.length, 2);
  assert.equal(timed[0].timestamp, null);
  assert.deepEqual(plain(model.reportingAmounts(timed)), { units: 4, quantity: 1, unknownUnits: true, unknownQuantity: true });
  const days = new Map([["2031-02-02", { amount: 10, count: 5, unknown: true }]]);
  assert.equal(overview.overviewNights(days, records)[0].units.max, 10);
  const hours = model.reportingSessionHours(model.reportingSessions(timed)[0]);
  assert.equal(hours.at(-1).drinks[0].amount, null);
});

test("uses real elapsed gaps and local calendar hours across offsets and DST", () => {
  process.env.TZ = "America/New_York";
  try {
    const timed = model.timedReportingDrinks([
      drink("2026-11-01T01:30:00-04:00"), drink("2026-11-01T01:30:00-05:00"),
      drink("2026-11-01T07:30:00-05:00"),
    ]);
    const sessions = model.reportingSessions(timed);
    assert.equal(sessions.length, 2);
    assert.equal(sessions[0].end - sessions[0].start, 3_600_000);
    assert.equal(model.reportingSessionHours(sessions[0]).length, 2);
    const hours = model.reportingDayHours(timed, "2026-11-01");
    assert.equal(hours.length, 24);
    assert.equal(hours[1].drinks.length, 2);
    process.env.TZ = "Asia/Kolkata";
    const zoned = model.timedReportingDrinks([drink("2031-02-02T18:30:00Z")]);
    assert.equal(zoned[0].localDay, "2031-02-03");
    assert.equal(model.reportingDayHours(zoned, "2031-02-03")[0].drinks.length, 1);
  } finally {
    process.env.TZ = "UTC";
  }
});
