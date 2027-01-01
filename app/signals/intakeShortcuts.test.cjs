// eslint-disable-next-line @typescript-eslint/no-require-imports -- Keep the Node assertion import in this CommonJS test.
const assert = require("node:assert/strict");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Keep the Node test runner import in CommonJS.
const test = require("node:test");
const {
  caffeineIntakeShortcuts, medicationIntakeShortcuts, intakeShortcutTimestamp,
} = require("./intakeShortcuts.ts"); // eslint-disable-line @typescript-eslint/no-require-imports -- Node loads the TypeScript module directly for this CommonJS test.

test("retrospective presets retain their approved order", () => {
  assert.deepEqual(medicationIntakeShortcuts.map(([, minutes]) => minutes), [0, 10, 30, 60]);
  assert.deepEqual(caffeineIntakeShortcuts.map(([, minutes]) => minutes), [0, 30, 120, 180]);
});

test("every offset preserves elapsed time across midnight and offset changes", () => {
  for (const anchor of ["2026-12-31T00:05:52+04:00", "2026-03-29T03:15:48+02:00", "2026-10-25T02:15:03+01:00"]) {
    const now = Date.parse(anchor);
    for (const [, minutes] of [...medicationIntakeShortcuts, ...caffeineIntakeShortcuts]) {
      assert.equal(now - Date.parse(intakeShortcutTimestamp(minutes, now)), minutes * 60_000);
    }
  }
  assert.equal(intakeShortcutTimestamp(30, Date.parse("2026-12-31T00:05:52Z")), "2026-12-30T23:35:52.000Z");
});
