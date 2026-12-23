import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL("./theme.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText, { exports: exportsObject });
const { parseTheme, resolveTheme, themeBootstrap, themeStorageKey } = exportsObject;

test("the pre-paint theme matches the runtime for every preference and system scheme", () => {
  for (const stored of [null, "invalid", "Light", "Dark", "Auto"]) {
    for (const systemDark of [false, true]) {
      const dataset = {};
      vm.runInNewContext(themeBootstrap, {
        document: { documentElement: { dataset } },
        localStorage: { getItem(key) { assert.equal(key, themeStorageKey); return stored; } },
        matchMedia: () => ({ matches: systemDark }),
      });
      assert.equal(dataset.theme, resolveTheme(parseTheme(stored), systemDark));
    }
  }
});

test("Light is the device default and unavailable storage does not prevent startup", () => {
  assert.equal(resolveTheme(parseTheme(null), true), "light");
  const dataset = {};
  assert.doesNotThrow(() => vm.runInNewContext(themeBootstrap, {
    document: { documentElement: { dataset } },
    localStorage: { getItem() { throw new Error("Storage unavailable"); } },
  }));
  assert.equal(dataset.theme, undefined);
});
