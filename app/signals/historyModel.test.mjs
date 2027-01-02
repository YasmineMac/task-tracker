import assert from "node:assert/strict";
import test from "node:test";
import { filterHistory, historyBoundary, historyClockPosition, historySummary } from "./historyModel.ts";

const today = "2026-03-09";
const filters = { signals: [], query: "", date: "", period: "All" };
const days = [
  { date: "2026-03-08", alcohol: { knownUnits: 3, unknownCount: 1 }, records: [
    { id: "legacy", signal: "alcohol", title: "Synthetic cider original", timestamp: "2026-03-09T00:15:00-04:00", amount: 2, unit: "u", includedInAlcoholTotal: false },
    { id: "archive", signal: "alcohol", title: "Synthetic cider", amount: 3, unit: "u", estimated: true },
    { id: "b", signal: "caffeine", title: "Iced coffee", timestamp: "2026-03-08T09:30:00-04:00", amount: 80, unit: "mg", estimated: true },
    { id: "a", signal: "caffeine", title: "Filter coffee", timestamp: "2026-03-08T08:45:00-04:00", amount: 100, unit: "mg" },
  ] },
  { date: today, records: [
    { id: "c", signal: "creatine", title: "Creatine", amount: 3, unit: "g" },
    { id: "d", signal: "feelings", title: "Focused", searchText: "Alert Jittery" },
  ] },
];

test("multi-select updates summary inputs and chronological timeline records together", () => {
  const [day] = filterHistory(days, { ...filters, signals: ["caffeine", "alcohol"] }, today);
  assert.deepEqual(day.records.map(record => record.id), ["a", "b", "legacy", "archive"]);
  assert.equal(historySummary(day, "caffeine"), "~180 mg");
  assert.equal(historySummary(day, "alcohol"), "~3 u + unknown");
  assert.equal(historySummary(day, "creatine"), null);
});

test("search applies within the selected date range and excludes unmatched amounts", () => {
  const [day] = filterHistory(days, { ...filters, period: "Day", date: "2026-03-08", query: "ICED" }, today);
  assert.deepEqual(day.records.map(record => record.id), ["b"]);
  assert.equal(historySummary(day, "caffeine"), "~80 mg");
  assert.equal(historySummary(day, "alcohol"), null);
  assert.equal(filterHistory(days, { ...filters, period: "Week", query: "Iced" }, today).length, 0);
  assert.equal(filterHistory(days, { ...filters, query: "jittery" }, today)[0].records[0].id, "d");
});

test("archive and timed originals can both be inspected without double counting search subtotals", () => {
  const [day] = filterHistory(days, { ...filters, query: "cider" }, today);
  assert.equal(day.records.length, 2);
  assert.equal(historySummary(day, "alcohol"), "~3 u");
});

test("All restores history in newest-first order, including archived Creatine", () => {
  assert.deepEqual(filterHistory(days, filters, today).map(day => day.date), [today, "2026-03-08"]);
  const [day] = filterHistory(days, { ...filters, signals: ["creatine"] }, today);
  assert.equal(historySummary(day, "creatine"), "3 g");
});

test("the calendar uses Monday weeks and crosses DST, year and month boundaries", () => {
  assert.equal(historyBoundary("2026-03-08", "Week", 1), today);
  assert.equal(historyBoundary("2026-03-08", "Day", 1), today);
  assert.equal(historyBoundary("2026-12-31", "Month", 1), "2027-01-01");
  assert.equal(historyBoundary("2026-01-02", "Year", -1), "2025-01-01");
  const [day] = filterHistory(days, { ...filters, date: "2026-03-08", period: "Day" }, today);
  assert.equal(day.records.find(record => record.id === "legacy").timestamp, "2026-03-09T00:15:00-04:00");
  const boundary = "2026-03-08T00:15:00";
  assert.ok(Math.abs(historyClockPosition(boundary) - 100 / 96) < 0.001);
  assert.equal(historyClockPosition("unavailable"), null);
});

test("incomplete or range-only data stays explicit", () => {
  const day = { date: today, records: [], alcohol: { knownUnits: null, unknownCount: 1, unitRange: { min: 2, max: 5 } } };
  assert.equal(historySummary(day, "alcohol"), "~2–5 u");
  assert.equal(historySummary({ ...day, alcohol: { knownUnits: null, unknownCount: 1 } }, "alcohol"), "Units unavailable");
});
