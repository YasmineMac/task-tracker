import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function read(path, globals = {}) {
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, TextDecoder, ...globals });
  return exports;
}
const taskTypes = read("../taskStore/taskTypes.ts");
const commitments = read("../taskStore/commitments.ts", { require: () => taskTypes });
const { dashboardInventory, inventoryDefaults, matchesInventoryFocus } = read("./dashboardInventory.ts", {
  require: id => id.endsWith("/commitments") ? commitments : taskTypes,
});
test("inventory applies search and focus before placing tasks in disjoint sections", () => {
  const rows = [
    {id:"one", title:"Write report", status:"to_do", courseId:"A"},
    {id:"two", title:"Read report", status:"completed", courseId:"A"},
    {id:"three", title:"Discuss report", status:"frozen", courseId:"A"},
    {id:"four", title:"Other report", status:"to_do", courseId:"B"},
    {id:"five", title:"Research", status:"frozen", commitment:{type:"ongoing"}, courseId:"A"},
  ].map((task, index) => ({task,total:100-index}));
  const result = dashboardInventory(rows, {...inventoryDefaults, search:"report"}, task=>task.courseId==="A", ()=>false);
  assert.deepEqual(Array.from(result.active, row=>row.task.id), ["one"]);
  assert.deepEqual(Array.from(result.completed, row=>row.task.id), ["two"]);
  assert.deepEqual(Array.from(result.deferred, row=>row.task.id), ["three"]);
  assert.equal(dashboardInventory(rows, {...inventoryDefaults, search:"Research"}, ()=>true, ()=>false).active.length, 1);
});

test("Dashboard focus shortcuts compose with search, category, status and default attention order", () => {
  const today = "2026-12-21";
  const rows = [
    { id: "late", title: "Review past due", due: "2026-12-20", courseId: "A" },
    { id: "today", title: "Review today", due: today, courseId: "A" },
    { id: "notSearch", title: "Read today", due: today, courseId: "A" },
    { id: "otherCategory", title: "Review today", due: today, courseId: "B" },
    { id: "future", title: "Review tomorrow", due: "2026-12-22", courseId: "A" },
    { id: "deferred", title: "Review deferred", due: today, courseId: "A" },
    { id: "ongoing", title: "Review notes", due: today, courseId: "A", commitment: { type: "ongoing" } },
    { id: "vision", title: "Review long horizon", due: today, courseId: "A", deadlineMode: "vision" },
    { id: "invalid", title: "Review malformed", due: "2026-12-32", courseId: "A" },
    { id: "completed", title: "Review completed", due: today, courseId: "A", status: "completed" },
  ].map((task, index) => ({ task: { status: "to_do", ...task }, total: 100 - index }));
  const filter = focus => dashboardInventory(rows, { ...inventoryDefaults, search: "review", category: "A" },
    task => matchesInventoryFocus(task, focus, today), task => task.id === "deferred");
  const ids = rows => Array.from(rows, row => row.task.id);
  assert.deepEqual(ids(filter("Today").active), ["late", "today"]);
  assert.deepEqual(ids(filter("Today").deferred), ["deferred"]);
  assert.equal(filter("Today").completed.length, 0);
  assert.deepEqual(ids(filter("Upcoming").active), ["future"]);
  assert.deepEqual(ids(filter("Ongoing").active), ["ongoing"]);
  assert.deepEqual(ids(filter("All").completed), ["completed"]);
});
