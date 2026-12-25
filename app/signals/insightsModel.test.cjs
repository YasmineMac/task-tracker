const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const ts = require("typescript");
const exportsObject = {};
new Function("exports", ts.transpileModule(readFileSync(__dirname + "/insightsModel.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(exportsObject);
const { compareInsightGroups, insightMatrix, insightHours } = exportsObject;

test("a comparison requires at least five observed days in both groups", () => {
  assert.equal(compareInsightGroups([1,2,3,4], [1,2,3,4,5]), null);
  assert.equal(compareInsightGroups([1,2,3,4,5], [1,2,3,4]), null);
  assert.deepEqual(compareInsightGroups([1,2,3,4,5], [2,3,4,5,6]), {first:3,second:4,n:5,m:5});
  const days = Array.from({length: 11}, (_, i) => ({date: String(i), marks: []}));
  const outcome = {label:"Work",layer:"work",value:day=>Number(day.date) === 10 ? null : Number(day.date)};
  const exposure = {label:"Logged coffee",layer:"caf",value:day=>Number(Number(day.date)<5)};
  const [link] = insightMatrix(days,[outcome,exposure]);
  assert.equal(link.result.n,5);
  assert.equal(link.result.m,5);
  assert(link.strength<0);
  assert.equal(insightMatrix(days.slice(0,9),[outcome,exposure])[0].result,null);
});

test("hour counts exclude untimed records and prorate work across hour boundaries", () => {
  const base = {date:"2026-12-25",label:"Fixture"};
  const marks = [
    {...base,id:"a",layer:"work",minute:570,end:630,amount:60},
    {...base,id:"b",layer:"work",amount:120},
    {...base,id:"c",layer:"alc"},
    {...base,id:"d",layer:"caf",minute:600},
  ];
  assert.deepEqual(insightHours(marks,"work").filter(Boolean),[30,30]);
  assert.equal(insightHours(marks,"caf")[10],1);
  assert.equal(insightHours(marks,"alc").some(Boolean),false);
});
