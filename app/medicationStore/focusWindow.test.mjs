import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const code = readFileSync(new URL("./focusWindow.ts", import.meta.url), "utf8");
const { deriveFocusWindow, formatFocusClock, FOCUS_PHASES } = await import(
  "data:text/javascript;base64," + Buffer.from(ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText).toString("base64")
);
process.env.TZ = "Europe/Madrid";
const dose = new Date(2026, 11, 10, 11, 30).getTime();
const minute = 60_000;

test("planning intervals, labels and countdown align with the 11:30 example", () => {
  const window = deriveFocusWindow([dose], dose + 50 * minute);
  assert.deepEqual(FOCUS_PHASES.map(({ minutes }) => minutes), [60, 45, 75]);
  assert.deepEqual(window.boundaries.map(formatFocusClock), ["11:30", "12:30", "13:15", "14:30"]);
  assert.equal(window.remainingMinutes, 10);
  assert.equal(window.markerFraction, 50 / 180);
  assert.equal(window.remainingFraction, 10 / 60);
  for (const [elapsed, phase, remaining] of [[0, 0, 60], [60, 1, 45], [105, 2, 75], [180, -1, 0]]) {
    const current = deriveFocusWindow([dose], dose + elapsed * minute);
    assert.equal(current.phaseIndex, phase);
    assert.equal(current.remainingMinutes, remaining);
    assert.equal(current.markerFraction, elapsed / 180);
  }
  assert.equal(deriveFocusWindow([dose], dose + 300 * minute).markerFraction, 1);
});

test("latest occurred dose wins and the window crosses local midnight", () => {
  const late = new Date(2026, 11, 10, 23, 30).getTime();
  assert.equal(deriveFocusWindow([], late), null);
  assert.equal(deriveFocusWindow([NaN, late + minute], late), null);
  const window = deriveFocusWindow([late + 9 * minute, NaN, late, dose], late + 5 * minute);
  assert.deepEqual(window.boundaries.map(formatFocusClock), ["23:30", "00:30", "01:15", "02:30"]);
  assert.equal(window.remainingMinutes, 55);
  assert.equal(deriveFocusWindow([dose, late], late + 90 * minute).phaseIndex, 1);
});
