import test from "node:test";
import assert from "node:assert/strict";
import { defaultLogo, resolveLogo, validLogo } from "./logo.ts";

test("default logo uses local time slots with distinct dark gradients", () => {
  assert.equal(validLogo(defaultLogo), true);
  const at = hour => Date.parse(`2030-01-07T${hour}:00:00`);
  for (const [hour, gradient] of [["04", "dusk"], ["05", "peach"], ["11", "aqua"], ["16", "sunset"], ["20", "dusk"]]) {
    assert.equal(resolveLogo(defaultLogo, at(hour), false).gradient, gradient);
  }
  assert.equal(resolveLogo(defaultLogo, at("19"), true).gradient, "berry");
  assert.equal(resolveLogo(defaultLogo, at("22"), true).gradient, "night");
  assert.notEqual(resolveLogo(defaultLogo, at("15"), false).icon, resolveLogo(defaultLogo, at("15") + 86400000, false).icon);
  assert.equal(validLogo({ ...defaultLogo, gradients: ["url(test)", "aqua", "sunset", "dusk"] }), false);
  assert.equal(validLogo({ ...defaultLogo, favourites: [0, 0] }), false);
});

test("devices share the Madrid icon date while using different local palettes", () => {
  const previousTimeZone = process.env.TZ;
  const config = { ...defaultLogo, favourites: [0, 4, 6] };
  const now = Date.parse("2030-01-06T23:30:00Z");
  try {
    process.env.TZ = "America/Los_Angeles";
    const west = resolveLogo(config, now, false);
    assert.equal(west.gradient, "aqua");
    assert.notEqual(resolveLogo(config, now - 3600000, false).icon, west.icon);
    process.env.TZ = "Asia/Tokyo";
    const east = resolveLogo(config, now, false);
    assert.equal(east.gradient, "peach");
    assert.equal(east.icon, west.icon);
    assert.equal(resolveLogo(config, now, true).gradient, "dusk");
  } finally {
    if (previousTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimeZone;
  }
});
