const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const ts = require("typescript");

const model = {};
new Function("exports", ts.transpileModule(readFileSync(__dirname + "/plannerDesktopModel.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(model);

test("desktop category filters toggle independently and All clears", () => {
  const one = model.toggleDesktopCategory(new Set(), "first");
  const two = model.toggleDesktopCategory(one, "second");
  assert.deepEqual([...one], ["first"]);
  assert.equal(model.desktopCategoryVisible(two, "first"), true);
  assert.equal(model.desktopCategoryVisible(two, "second"), true);
  assert.equal(model.desktopCategoryVisible(two, "third"), false);
  assert.deepEqual([...model.toggleDesktopCategory(two, "first")], ["second"]);
  assert.equal(model.desktopCategoryVisible(model.toggleDesktopCategory(two, null), "third"), true);
});

test("desktop hour grid clips at 06:00 and 02:00 and places overnight events in the same column", () => {
  const date = "2043-04-05";
  const following = "2043-04-06";
  const at = (day, time) => new Date(day + "T" + time + ":00").toISOString();
  assert.deepEqual(model.desktopHourSlot(date, at(date, "04:00"), at(date, "07:45")), {start:360,end:465,point:false});
  assert.deepEqual(model.desktopHourSlot(date, at(date, "23:30"), at(following, "01:00")), {start:1410,end:1500,point:false});
  assert.deepEqual(model.desktopHourSlot(date, at(following, "01:45"), at(following, "04:00")), {start:1545,end:1560,point:false});
  assert.equal(model.desktopHourSlot(date, at(following, "02:00"), at(following, "04:00")), null);
  assert.equal(model.desktopHourSlot(following, at(following, "01:45"), at(following, "04:00")), null);
  assert.deepEqual(model.desktopHourSlot(date, at(date, "08:00")), {start:480,end:480,point:true});
});

test("lane packing separates intersecting intervals and reuses free lanes", () => {
  const days = Array.from({ length: 7 }, (_, i) => `2043-04-${String(i + 5).padStart(2, "0")}`);
  const lanes = model.packDesktopRibbons(days, [
    { id:"a", start:"2043-04-01",end:"2043-04-06" },
    { id:"b", start:"2043-04-06",end:"2043-04-15" },
    { id:"c", start:"2043-04-08",end:"2043-04-09" },
    { id:"outside", start:"2043-04-12",end:"2043-04-15" },
  ]);
  assert.deepEqual(lanes.map(row => row.map(({ item, first, last, before, after }) => [item.id, first, last, before, after])), [
    [["a",0,1,true,false],["c",3,4,false,false]],[["b",1,6,false,true]],
  ]);
  assert.deepEqual(model.packDesktopHours([{start:480,end:530},{start:500,end:550},{start:530,end:560},{start:600,end:620}])
    .map(({ lane, columns }) => [lane, columns]), [[0,2],[1,2],[0,2],[0,1]]);
});

test("ISO week numbers cross the year boundary on Monday", () => {
  assert.equal(model.desktopISOWeek("2043-01-01"), 1);
  assert.equal(model.desktopISOWeek("2043-12-31"), 53);
  assert.equal(model.desktopISOWeek("2044-01-01"), 53);
  assert.equal(model.desktopISOWeek("2044-01-04"), 1);
});
