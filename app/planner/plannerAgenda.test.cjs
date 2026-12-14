const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

process.env.TZ = "Europe/Madrid";
function load(file, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(join(__dirname, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, Date, Intl, require: (path) => dependencies[path] });
  return exports;
}
const domain = load("plannerDomain.ts");
const { plannerAgenda } = load("plannerAgenda.ts", { "./plannerDomain": domain });

const item = (event, sourceType = "calendar_event") => ({ sourceType, event });

test("agenda orders timed commitments, stacks overlap and does not invent planned time for point events", () => {
  const agenda = plannerAgenda("2026-12-13", [
    item({ title: "Later", startAt: "2026-12-13T10:00:00+01:00", endAt: "2026-12-13T12:00:00+01:00" }, "google_event"),
    item({ title: "Early", startAt: "2026-12-13T09:00:00+01:00", endAt: "2026-12-13T11:00:00+01:00" }),
    item({ title: "Reminder", startAt: "2026-12-13T12:00:00+01:00" }),
  ]);
  assert.equal(agenda.timed.map(({ item, lane }) => `${item.event.title}:${lane}`).join(","), "Early:0,Later:1,Reminder:0");
  assert.equal(agenda.timed[0].start, 9 * 60);
  assert.equal(agenda.timed[0].end, 11 * 60);
  assert.equal(agenda.minutes, 240);
});

test("agenda clips overnight events to each local day and respects Google’s exclusive end date", () => {
  const input = [
    item({ title: "Flight", startAt: "2026-12-31T23:30:00+01:00", endAt: "2027-01-01T01:00:00+01:00" }),
    item({ title: "Ends at midnight", startAt: "2026-12-31T22:00:00+01:00", endAt: "2027-01-01T00:00:00+01:00" }),
    item({ title: "Trip", allDay: true, startDate: "2026-12-30", endDate: "2027-01-01" }),
    item({ title: "Holiday", allDay: true, startDate: "2026-12-30", endDate: "2027-01-01" }, "google_event"),
  ];
  const first = plannerAgenda("2026-12-31", input);
  const second = plannerAgenda("2027-01-01", input);
  assert.equal(first.timed.at(-1).time, "23:30 – 24:00");
  assert.equal(first.minutes, 150);
  assert.equal(second.timed.length, 1);
  assert.equal(second.timed[0].time, "00:00 – 01:00");
  assert.equal(second.minutes, 60);
  assert.equal(first.untimed.length, 2);
  assert.equal(second.untimed.length, 1);
  assert.equal(second.untimed[0].time, first.untimed[0].time);
});

test("agenda totals use elapsed time when the local clock changes", () => {
  const spring = plannerAgenda("2026-03-29", [
    item({ startAt: "2026-03-29T01:30:00+01:00", endAt: "2026-03-29T03:30:00+02:00" }),
  ]);
  assert.equal(spring.timed[0].time, "01:30 – 03:30");
  assert.equal(spring.minutes, 60);
  assert.equal(plannerAgenda("2026-03-29", []).lanes, 0);
});
