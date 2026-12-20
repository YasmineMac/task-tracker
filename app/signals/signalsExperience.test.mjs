import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { NextRequest } from "next/server.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const loadDependency = createRequire(import.meta.url);

function load(path, imports = {}, globals = {}) {
  const exports = {};
  const parsed = ts.transpileModule(readFileSync(resolve(__dirname, path), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(parsed, { exports, Date, TextDecoder, AbortSignal, require: (id) => imports[id] ?? loadDependency(id), ...globals });
  return exports;
}
const feelingsModel = load("./feelingsModel.ts");
const map = load("./stateMap.ts", { "./feelingsModel": feelingsModel });
const patterns = load("./patternTimeline.ts", { "./stateMap": map });
const coffee = load("./coffeeHistory.ts");
const motion = load("../batch/useChartTransition.ts", { react: {} });
const phases = load("./phaseTimeline.ts");
const snapshot = { position: { x: 0.12345, y: 0.9 }, words: "foggy", body: ["Headache"], food: "Lunch", previousNight: "" };
const plain = (value) => JSON.parse(JSON.stringify(value));

test("State Map supports the full continuous plane without an intensity or generated insight", () => {
  assert.deepEqual(plain(map.positionWithinMap(-0.4, 1.2)), { x: 0, y: 1 });
  assert.deepEqual(plain(map.readStateSnapshot({ ...snapshot, intensity: 4, interpretation: "generated" })), snapshot);
  assert.equal(map.readStateSnapshot({ ...snapshot, position: { x: Infinity, y: 0 } }), null);
  assert.equal(map.readStateSnapshot({ ...snapshot, body: ["Unknown"] }), null);
  assert.deepEqual(plain(map.readInterpretationInput({ snapshot, vocabulary: [" foggy ", "foggy", "jittery"], workspace: "other" })).vocabulary, ["foggy", "jittery"]);
});

test("previous-night boundaries include observations after midnight and distinguish missing context", () => {
  process.env.TZ = "Europe/Madrid";
  const local = (stamp) => Date.parse(stamp + "+01:00");
  const entries = [
    { time: local("2026-12-18T00:20:00"), text: "Insomnia after midnight", daypart: "night" },
    { time: local("2026-12-17T23:30:00"), text: "Could not sleep" },
    { time: local("2026-12-18T23:00:00"), text: "New night insomnia", daypart: "night" },
  ];
  const coverage = map.previousNightContext(entries, "2026-12-18", { start: local("2026-12-17T22:00:00"), end: local("2026-12-18T07:00:00") });
  assert.equal(coverage.coverage, "explicit");
  assert.match(coverage.text, /Could not sleep.*Insomnia after midnight/);
  assert.doesNotMatch(coverage.text, /New night/);
  assert.equal(map.previousNightContext(entries, "2026-12-18").coverage, "night-tagged");
  assert.equal(map.previousNightContext(entries, "2026-12-16").coverage, "unavailable");
  assert.match(map.previousNightContext(entries, "2026-12-18", { start: local("2026-12-18T00:00:00"), end: local("2026-12-18T06:00:00") }, local("2026-12-18T11:00:00")).text, /after midnight/);
});

test("vocabulary keeps historical State Map words and explicit absence is separate from missing", () => {
  assert.deepEqual(plain(map.stateVocabulary([{ text: "Old observation" }, { text: "State Map", words: ["Crisp", "Headache"] }])),
    ["Old observation", "Crisp", "Headache"]);
  const updated = map.readStateSnapshot({ ...snapshot, bodyAbsent: ["Low energy"] });
  assert.deepEqual(plain(updated.bodyAbsent), ["Low energy"]);
  assert.equal(map.readStateSnapshot({ ...snapshot, bodyAbsent: ["Headache"] }), null);
});

test("concentration reference and timer are independent and each has exactly one current state", () => {
  assert.equal(phases.signalPhaseView(null, 100, 500), null);
  assert.equal(phases.signalPhaseView(-1, 100, 500), null);
  assert.deepEqual(plain(phases.signalPhaseView(100, 100, 500)), { model: "at-or-after-peak", timer: "running" });
  assert.deepEqual(plain(phases.signalPhaseView(90, 100, 80)), { model: "before-peak", timer: "ended" });
});

test("pattern sequence uses exact relative timestamps and does not treat a midnight split or duplicate as an event", () => {
  const anchor = { id: "c", time: 1000 };
  const work = { id: "w", start: 500, end: 1500, kind: "work" };
  const entries = patterns.timeRelativeToAnchor(anchor, {
    marks: [anchor, { id: "o", time: 1400, label: "Headache" }],
    work: [{ ...work, end: 900 }], fullWork: [work, work],
  });
  assert.deepEqual(plain(entries.map(({ offsetMs }) => offsetMs)), [-500, 400, 500]);
});

test("repeated patterns retain ordering, include cross-midnight matches and exclude the open interval", () => {
  const mark = (id, time, group, kind = "intake") => ({ id, time: Date.parse(time), group, kind });
  const marks = [
    mark("3", "2026-10-26T17:00Z", "coffee"), mark("1", "2026-10-24T22:45Z", "coffee"),
    mark("2", "2026-10-25T18:45Z", "coffee"), mark("4", "2026-10-25T00:15Z", "clear", "observation"),
    mark("5", "2026-10-27T00:15Z", "clear", "observation"),
  ];
  const result = patterns.repeatedPattern(marks, "coffee", "clear");
  assert.deepEqual(plain(result.episodes.map(({ matches }) => matches.map(({ offsetMs }) => offsetMs))), [[5400000], []]);
  assert.equal(result.open.id, "3");
  assert.equal(result.observed, 1);
});

test("rhythm respects 23- and 25-hour local days and repeated local times map to distinct points", () => {
  process.env.TZ = "Europe/Madrid";
  const spring = patterns.rhythmDayBounds("2026-03-29");
  const fall = patterns.rhythmDayBounds("2026-10-25");
  assert.equal((spring.end - spring.start)/3600000, 23);
  assert.equal((fall.end - fall.start)/3600000, 25);
  const first = Date.parse("2026-10-25T02:30:00+02:00");
  const second = Date.parse("2026-10-25T02:30:00+01:00");
  assert(patterns.railPosition(first, fall.start, fall.end) < patterns.railPosition(second, fall.start, fall.end));
  const mark = { id: "recent", group: "coffee", kind: "intake", time: fall.start - 60000 };
  assert.equal(patterns.focusContext({ marks: [], work: [], fullWork: [] }, { marks: [mark] }, fall.start).intakes[0].id, mark.id);
});

test("coffee edits preserve exact ISO seconds, DST fold and untouched metadata", () => {
  const original = "2026-10-25T01:30:47.312Z";
  assert.equal(coffee.coffeeEditTimestamp(original, true, "2026-10-25T00:30:00Z"), original);
  assert.equal(coffee.coffeeEditTimestamp(original, false, "2026-10-25T03:00:00Z"), "2026-10-25T03:00:00Z");
  const metadata = { source: "historical", size: "small", extra: { attribution: "original" }, shots: 2 };
  assert.deepEqual(plain(coffee.coffeeEditMetadata(metadata, {})), metadata);
  assert.deepEqual(plain(coffee.coffeeEditDose({ amount: 1, unit: "cup" }, "1", false)), { amount: 1, unit: "cup" });
  assert.deepEqual(plain(coffee.coffeeEditDose({ amount: null, unit: null }, "", false)), { amount: null, unit: null });
  assert.deepEqual(plain(coffee.coffeeEditMetadata(metadata, { drink: { id: "matcha", label: "Matcha", quantity: 2 } })),
    { ...metadata, shots: null, drinkType: "matcha", drinkLabel: "Matcha", servings: 2 });
});

test("chart morph translates and scales matching geometry and skips unchanged marks", () => {
  const base = { x: 0, y: 0, width: 4, height: 8 };
  assert.equal(motion.chartMotion(base, { x: 12, y: 0, width: 4, height: 4 }), "translate(-12px, 0px) scale(1, 2)");
  assert.equal(motion.chartMotion(base, base), null);
});

test("interpretation endpoint rejects unpaired and cross-origin requests, excludes private fields and does not write records", async () => {
  const origin = "https://pineapple.test";
  const token = "a".repeat(64);
  const requests = [];
  let paired = true;
  const endpoint = load("../api/signals/state-interpretation/route.ts", {
    "@/lib/supabaseServer": { createSupabaseServerClient: () => ({}) },
    "@/lib/pairedDeviceServer": {
      PAIRED_DEVICE_COOKIE: "device", PAIRED_DEVICE_TOKEN: /^[a-f0-9]{64}$/,
      validatePairedDevice: async (_, candidate, workspace) => paired && candidate === token && workspace === "scope",
    },
    "@/app/signals/stateMap": map,
  }, { process: { env: {
    OPENAI_API_KEY: "fixture-token", SIGNALS_STATE_MODEL: "fixture-model",
    ALCOHOL_HISTORY_SYNC_CODE: "scope", ALCOHOL_HISTORY_APP_ORIGIN: origin,
  } }, fetch: async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return { ok: true, json: async () => ({ choices: [{ message: { content: "You wrote foggy." } }] }) };
  } });
  const send = (cookie, body, requestOrigin = origin) => endpoint.POST(new NextRequest(origin + "/api/signals/state-interpretation", {
    method: "POST", headers: { origin: requestOrigin, "Content-Type": "application/json", ...(cookie ? { cookie: "device=" + cookie } : {}) }, body: JSON.stringify(body),
  }));
  assert.equal((await send("", {})).status, 401);
  assert.equal((await send(token, {}, "https://foreign.test")).status, 403);
  paired = false;
  assert.equal((await send(token, {})).status, 401);
  paired = true;
  assert.equal((await send(token, { snapshot, vocabulary: ["x".repeat(790000)] })).status, 400);
  assert.equal(requests.length, 0);
  const valid = await send(token, { snapshot, vocabulary: ["foggy"], workspace: "other", archive: [1] });
  assert.equal(valid.status, 200);
  assert.equal(valid.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await valid.json(), { interpretation: "You wrote foggy." });
  assert.deepEqual(JSON.parse(requests[0].body.messages[1].content), { snapshot, vocabulary: ["foggy"] });
  assert.equal(requests[0].body.store, false);
});

test("the approved map uses continuous coordinates and supports a confirmed correction and Body-only entries", () => {
  const choices = load("./stateSuggestion.ts");
  const suggested = choices.suggestState({ x: .82, y: .2 }, ["Focused"]);
  assert.equal(suggested.words[0], "Focused");
  assert.equal(choices.suggestState({ x: .15, y: .85 }, []).title, "Low & tired");
  assert.equal(map.readStateSnapshot({ ...snapshot, version: 2 }), null);
  const bodyOnly = { version: 2, position: null, body: ["Insomnia"], insomniaNight: "2026-12-17", food: "", words: "", previousNight: "" };
  assert.deepEqual(plain(map.readStateSnapshot(bodyOnly)), bodyOnly);
  assert.equal(map.readStateSnapshot({ ...bodyOnly, insomniaNight: undefined }), null);
  assert.equal(map.readStateSnapshot({ ...bodyOnly, insomniaNight: "2026-02-30" }), null);
  const confirmed = { title: "My own wording", feelings: [], description: "", corrected: true };
  assert.deepEqual(plain(map.readStateSnapshot({ ...snapshot, version: 2, confirmed }).confirmed), confirmed);
  assert.equal(choices.lastNightDate("2027-01-01"), "2026-12-31");
});

test("live effect references differ by substance and caffeine uses the combined estimate", () => {
  const { liveEffectTimeline } = load("./liveEffects.ts");
  const hour = 3_600_000;
  assert.equal(liveEffectTimeline(-Infinity, 4, 10.5, 14), null);
  assert.deepEqual(plain(liveEffectTimeline(0, 4, 10.5, 14)), [0, 4, 14, 24.5, 35].map((value) => value * hour));
  const caffeine = liveEffectTimeline(0, 1, 5, undefined, (time) => 100 - (time / hour - 0.4) ** 2);
  assert(Math.abs(caffeine[1] / hour - 0.4) < 0.00001);
  assert(Math.abs((caffeine[3] - caffeine[2]) / hour - 5) < 0.00001);
});

test("binary Body observations round-trip alongside historical symptom details", () => {
  const body = ["Low appetite", "Headache", "Jitteriness", "Elevated pulse / heart symptoms", "Nauseous", "Low energy"];
  const current = { ...snapshot, version: 2, position: null, body };
  assert.deepEqual(plain(map.readStateSnapshot(current)).body, body);
  const historical = { ...current, body: [...body.slice(1), "Appetite", "Insomnia"], appetite: "low", pulseBpm: 105, insomniaNight: "2026-12-17" };
  const restored = plain(map.readStateSnapshot(historical));
  assert.deepEqual(restored.body, historical.body);
  assert.equal(restored.appetite, "low");
  assert.equal(restored.pulseBpm, 105);
  assert.equal(restored.insomniaNight, "2026-12-17");
});
