import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
function load(file, dependencies = {}) {
  const code = readFileSync(new URL(file, import.meta.url), "utf8");
  const exports = {};
  new Function("exports", "require", ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText)(exports, (name) => dependencies[name]);
  return exports;
}
const focus = load("focusGroups.ts");
const categories = ["Thesis 🦋", "Business Course", "Scaled Robotics", "Job hunt", "Skillset", "Project Bloomberg", "The Yas Project", "Life Admin", "Social", "Spanish", "Literature", "Correspondance", "Other"]
  .map((label, index) => ({ id: String(index), label }));
test("initial assignments follow category names and All includes unassigned categories", () => {
  const config = focus.initialFocusConfig(categories);
  assert.deepEqual(Object.values(config.assignments), [
    "university", "university", "university", "career", "career", "career", "career",
    "personal", "personal", "personal", "personal", "correspondence",
  ]);
  assert.equal(focus.matchesFocus(config, "all", "12"), true);
  assert.equal(focus.matchesFocus(config, "university", "12"), false);
  assert.equal(focus.matchesFocus(config, "university", "0"), true);
});
test("deleting a group removes assignments while leaving categories available under All", () => {
  const config = focus.removeFocusGroup(focus.initialFocusConfig(categories), "university");
  assert.equal(config.assignments["0"], undefined);
  assert.equal(focus.matchesFocus(config, "all", categories[0].id), true);
  assert.equal(focus.isFocusConfig(config), true);
  assert.equal(focus.isFocusConfig({ ...config, assignments: { 0: "university" } }), false);
  assert.equal(focus.isFocusConfig({ groups: [], assignments: {} }), true);
});
test("remote config supports first save, load and rejection of competing saves", async () => {
  let row = null;
  const store = load("focusGroupStore.ts", {
    "@/lib/supabase": { supabase: { rpc(name, payload) {
      assert.equal(payload.workspace_code, "fixture");
      if (name === "read_attention_focus") return { data: row };
      if (payload.expected_revision !== (row?.revision ?? 0)) return { data: null };
      assert.equal(name, "write_attention_focus");
      row = { config: payload.new_config, revision: payload.expected_revision + 1 };
      return { data: row.revision };
    } } },
    "./taskStore": { isDemoMode: false },
    "./focusGroups": focus,
  });
  assert.deepEqual(await store.loadFocusGroups("fixture"), { config: null, revision: 0 });
  assert.equal(await store.saveFocusGroups("fixture", { groups: [], assignments: {} }, 0), 1);
  assert.equal(await store.saveFocusGroups("fixture", focus.initialFocusConfig(categories), 0), null);
  assert.deepEqual(await store.loadFocusGroups("fixture"), { config: { groups: [], assignments: {} }, revision: 1 });
});

test("desktop summary uses calendar dates and keeps deferred tasks out of the focus indicator", () => {
  const { summarizeDashboardFocus } = load("dashboardFocusSummary.ts");
  const ranked = [
    { task: { status:"in_progress", due:"2026-12-06", deferred:true }, total:90 },
    { task: { status:"to_do", due:"2026-12-07" }, total:80 },
    { task: { status:"in_progress", due:"2026-11-30" }, total:60 },
  ];
  const week = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
  assert.deepEqual(summarizeDashboardFocus(ranked, (task) => task.deferred, week), {
    top:ranked[1], due:2, inProgress:2, deferred:1,
  });
  assert.deepEqual(summarizeDashboardFocus([], () => false, week), {
    top:undefined, due:0, inProgress:0, deferred:0,
  });
});
