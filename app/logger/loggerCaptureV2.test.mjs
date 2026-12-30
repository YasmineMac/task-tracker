import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const __dirname = import.meta.dirname;

function load(file) {
  const output = {};
  const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("exports", "require", code)(output, id => load(path.resolve(path.dirname(file), id + ".ts")));
  return output;
}
const model = load(path.join(__dirname, "loggerCaptureV2.ts"));
const minute = 60000;
const now = Date.parse("2042-04-12T10:00:00Z");
const tasks = [
  { id:"a",courseId:"one",title:"Fixture A" }, { id:"b",courseId:"one",title:"Fixture B" }, { id:"c",courseId:"two",title:"Fixture C" },
];
const log = (id, task, from, to) => model.capturedLog(id, task, from, to);

test("Recent and Frequent keep one real task per group; frequency counts records rather than hours", () => {
  const logs = [log("1","a",now - 400 * minute,now - 3 * minute), log("2","b",now - 150 * minute,now - 149 * minute),
    log("3","b",now - 140 * minute,now - 139 * minute), log("4","c",now - 3 * minute,now - 2 * minute)];
  assert.deepEqual(model.destinationGroups(tasks,logs,now,"Recent").map(group=>group.shortcut.id),["c","b"]);
  assert.deepEqual(model.destinationGroups(tasks,logs,now,"Frequent").map(group=>group.shortcut.id),["b","c"]);
});

test("precise minute, snapping, overlap and overnight timestamps", () => {
  assert.equal(model.parseSculptClock("2042-02-30","10:00"),null);
  assert.equal(model.parseSculptClock("2042-04-12","25:30"),null);
  assert.equal(model.parseSculptClock("2042-04-12","10:01"),+new Date("2042-04-12T10:01:00"));
  assert.equal(model.nearestSculptSnap(62*minute,[61*minute],4*minute),61*minute);
  const first = +new Date("2042-04-12T23:58:00"), second = first + 4*minute;
  const overnight = log("night","a",first,second);
  assert.equal(overnight.endDate,"2042-04-13");
  assert.equal(overnight.hours,4/60);
  assert.equal(model.overlapsSculpt(first+minute,second+minute,[overnight],now),true);
  assert.equal(model.overlapsSculpt(first+minute,second+minute,[overnight],now,"night"),false);
});

test("Undo restores the same record and excludes elapsed time after finish", () => {
  const original = log("one","a",now-20*minute);
  const finished = log("one","a",now-20*minute,now);
  const restored = model.restoredAfterFinish(original,finished,now+minute);
  assert.equal(restored.id,original.id);
  assert.equal(restored.hours,null);
  assert.equal(restored.pausedSeconds,60);
  assert.equal(restored.timing.pauses[0].start,finished.timing.end);
  const paused = {...original,pausedAt:new Date(now-minute).toISOString()};
  assert.equal(model.restoredAfterFinish(paused,finished,now+minute).pausedAt,paused.pausedAt);
});
