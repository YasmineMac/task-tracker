const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const ts = require("typescript");

process.env.TZ = "Europe/Madrid";
const clone = (value) => JSON.parse(JSON.stringify(value));
function loadModule(filename, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, filename), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, Date, Number, console: { warn() {} }, require(id) {
    assert(id in dependencies, `Unexpected dependency ${id}`);
    return dependencies[id];
  } });
  return exports;
}
const types = loadModule("../taskStore/taskTypes.ts");
const pause = loadModule("timeLogPause.ts", { "../taskStore/taskTypes": types });
const openLog = () => ({ id: crypto.randomUUID(), taskId: crypto.randomUUID(), date: "2026-11-21", startTime: "09:00", endDate: null, hours: null, note: "Original note" });
const at = (time) => new Date(`2026-11-21T${time}:00+01:00`);
function closed(log, endDate, endTime) {
  const working = pause.calculateTimeLogWorkingDuration(log, endDate, endTime);
  assert(working);
  return { ...log, ...working, pausedAt: null, endDate, endTime };
}

function database(log = openLog(), { migrated = true, timingMigrated = true } = {}) {
  const scope = "TEST-LOGGER";
  const rowFromLog = (value) => ({
    id: value.id, sync_code: scope, task_id: value.taskId || null, date: value.date,
    start_time: value.startTime ? value.startTime + ":00" : null, end_date: value.endDate ?? null,
    end_time: value.endTime ? value.endTime + ":00" : null, hours: value.hours, note: value.note,
    ...(timingMigrated ? { timing: value.timing ?? null } : {}),
    ...(migrated ? { paused_at: value.pausedAt ?? null, paused_seconds: value.pausedSeconds ?? 0 } : {}),
  });
  const rows = new Map([[log.id, rowFromLog(log)]]);
  const state = { writes: [], beforeMutation: null, fail: false, loseResponse: false };
  const supabase = { from(table) {
    assert.equal(table, "time_logs");
    let action = "read", payload, columns = "", filters = [], page = null;
    const query = {
      select(value) { columns = value; return query; },
      returns() { return query; }, order() { return query; }, range(from, to) { page = [from, to]; return query; },
      eq(column, value) { filters.push([column, value]); return query; },
      is(column, value) { filters.push([column, value]); return query; },
      update(value) { action = "update"; payload = value; return query; },
      delete() { action = "delete"; return query; },
      upsert(value) { action = "upsert"; payload = value; return query; },
      async maybeSingle() { return execute(true); },
      then(resolve, reject) { return Promise.resolve().then(() => execute(false)).then(resolve, reject); },
    };
    function execute(single) {
      if (!migrated && (columns.includes("paused_") || (payload && Object.keys(payload).some((key) => key.startsWith("paused_"))))) {
        return { data: null, error: { code: "42703", message: "column time_logs.paused_at does not exist" } };
      }
      if (!timingMigrated && (columns.split(",").includes("timing") || payload?.timing)) {
        return { data: null, error: { code: "42703", message: "column time_logs.timing does not exist" } };
      }
      if (action !== "read" && state.beforeMutation) { const hook = state.beforeMutation; state.beforeMutation = null; hook(rows); }
      if (action !== "read" && state.fail) return { data: null, error: { message: "Mock failure" } };
      const matching = [...rows.values()].filter((row) => filters.every(([column, value]) => (column === "timing" && row[column] != null ? JSON.stringify(row[column]) : row[column]) === value));
      if (action === "upsert") { rows.set(payload.id, { ...rows.get(payload.id), ...clone(payload) }); state.writes.push(clone(payload)); }
      if (action === "update") for (const row of matching) { Object.assign(row, clone(payload)); state.writes.push(clone(row)); }
      if (action === "delete") for (const row of matching) { rows.delete(row.id); state.writes.push({ deleted: row.id }); }
      if (action !== "read" && state.loseResponse) { state.loseResponse = false; throw new Error("Connection lost after commit"); }
      const data = (page ? matching.slice(page[0], page[1] + 1) : matching).map((row) => Object.fromEntries(columns.split(",").filter(Boolean).map((column) => [column, row[column]])));
      return { data: single ? data[0] ?? null : data, error: null };
    }
    return query;
  } };
  const store = loadModule("supabaseTimeLogStore.ts", {
    "@/lib/supabase": { supabase }, "../taskStore/taskTypes": types, "./timeLogPause": pause,
    "../signalEntryStore/readSignalsPages": loadModule("../signalEntryStore/readSignalsPages.ts"),
  });
  return { store, rows, state, scope, id: log.id };
}

test("Pause retains UUID, null hours, and minute-precision pause state", () => {
  const log = openLog();
  const paused = pause.toggleTimeLogPause(log, new Date("2026-11-21T10:00:49+01:00"));
  assert.equal(paused.id, log.id);
  assert.equal(paused.pausedAt, at("10:00").toISOString());
  assert.equal(paused.pausedSeconds, 0);
  assert.equal(paused.hours, null);
  assert(types.isOpenTimeLog(paused));
  assert(!types.isClosedTimeLog(paused));
  assert(pause.isPausedTimeLog(paused));
});

test("Resume accumulates pauses and continues the same open session", () => {
  const log = openLog();
  const resumed = pause.toggleTimeLogPause(pause.toggleTimeLogPause(log, at("10:00")), at("10:30"));
  assert.equal(resumed.id, log.id);
  assert.equal(resumed.pausedAt, null);
  assert.equal(resumed.pausedSeconds, 1800);
  assert.equal(pause.calculateTimeLogWorkingDuration(resumed, log.date, "12:00").hours, 2.5);
});

test("End while paused freezes work even when the end is much later", () => {
  const paused = pause.toggleTimeLogPause(openLog(), at("10:00"));
  assert.equal(closed(paused, paused.date, "10:00").hours, 1);
  const end = closed(paused, paused.date, "16:00");
  assert.equal(end.hours, 1);
  assert.equal(end.pausedSeconds, 21600);
  assert.equal(end.pausedAt, null);
  assert(types.isClosedTimeLog(end));
});

test("multiple pauses exclude exactly their combined duration", () => {
  let log = openLog();
  for (const time of ["10:00", "10:15", "11:00", "11:45"]) log = pause.toggleTimeLogPause(log, at(time));
  assert.equal(log.pausedSeconds, 3600);
  assert.equal(closed(log, log.date, "12:00").hours, 2);
});

test("overnight and multi-day pauses use full timestamps", () => {
  const log = { ...openLog(), startTime: "23:00" };
  const paused = pause.toggleTimeLogPause(log, new Date("2026-11-21T23:30:00+01:00"));
  const resumed = pause.toggleTimeLogPause(paused, new Date("2026-11-22T00:30:00+01:00"));
  assert.equal(closed(resumed, "2026-11-22", "01:00").hours, 1);
  assert.equal(closed(paused, "2026-11-23", "01:00").hours, 0.5);
});

test("zero or negative work is rejected rather than inventing positive logged hours", () => {
  const log = openLog();
  assert.equal(pause.toggleTimeLogPause(log, at("08:59")), null);
  const paused = pause.toggleTimeLogPause(log, at("09:00"));
  assert.equal(pause.calculateTimeLogWorkingDuration(paused, log.date, "10:00"), null);
  assert.equal(pause.toggleTimeLogPause(pause.toggleTimeLogPause(log, at("10:00")), at("09:59")), null);
  assert.equal(pause.calculateTimeLogWorkingDuration({ ...log, pausedSeconds: 999999 }, log.date, "10:00"), null);
});

test("legacy logs retain the exact original duration calculation", () => {
  const log = { ...openLog(), startTime: "14:00" };
  assert.equal(pause.calculateTimeLogWorkingDuration(log, log.date, "16:30").hours, 2.5);
  assert.equal(pause.calculateTimeLogWorkingDuration({ ...log, pausedAt: null, pausedSeconds: 0 }, log.date, "16:30").hours, 2.5);
  const durationOnly = { ...openLog(), startTime: undefined, hours: 25.0001 };
  assert(types.isClosedTimeLog(durationOnly));
  assert.equal(durationOnly.hours, 25.0001);
});

test("pause-aware duration remains correct across a Madrid DST transition", () => {
  const log = { ...openLog(), date: "2026-10-25", startTime: "01:00" };
  const paused = pause.toggleTimeLogPause(log, new Date("2026-10-25T01:30:00+02:00"));
  const resumed = pause.toggleTimeLogPause(paused, new Date("2026-10-25T03:30:00+01:00"));
  assert.equal(resumed.pausedSeconds, 10800);
  assert.equal(closed(resumed, log.date, "04:00").hours, 1);
});

test("confirmed Pause and refresh load the same persisted session state", async () => {
  const db = database();
  const first = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const result = await db.store.updateTimeLogIfUnchanged(db.scope, first, pause.toggleTimeLogPause(first, at("10:00")));
  assert.equal(result.ok, true);
  const loaded = await db.store.loadTimeLogs(db.scope);
  assert(loaded.pauseSupported);
  assert.equal(loaded.logs[0].id, first.id);
  assert(pause.isPausedTimeLog(loaded.logs[0]));
  assert.equal(loaded.logs[0].pausedAt, at("10:00").toISOString());
});

test("stale device cannot overwrite a confirmed Pause", async () => {
  const db = database();
  const original = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const first = await db.store.updateTimeLogIfUnchanged(db.scope, original, pause.toggleTimeLogPause(original, at("10:00")));
  assert(first.ok);
  const stale = await db.store.updateTimeLogIfUnchanged(db.scope, original, { ...original, note: "Stale Adjust" });
  assert.equal(stale.reason, "conflict");
  assert.equal(db.state.writes.length, 1);
  assert.equal(db.rows.get(original.id).note, "Original note");
});

test("stale Resume cannot overwrite a newer resume or a later pause", async () => {
  const db = database(pause.toggleTimeLogPause(openLog(), at("10:00")));
  const paused = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const first = await db.store.updateTimeLogIfUnchanged(db.scope, paused, pause.toggleTimeLogPause(paused, at("10:30")));
  assert(first.ok);
  const again = await db.store.updateTimeLogIfUnchanged(db.scope, first.log, pause.toggleTimeLogPause(first.log, at("11:00")));
  assert(again.ok);
  const stale = await db.store.updateTimeLogIfUnchanged(db.scope, paused, pause.toggleTimeLogPause(paused, at("11:30")));
  assert.equal(stale.reason, "conflict");
  assert.equal(db.rows.get(paused.id).paused_seconds, 1800);
});

test("change between snapshot read and update is rejected atomically", async () => {
  const db = database();
  const log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  db.state.beforeMutation = (rows) => { rows.get(log.id).note = "Other device updated while request was in flight"; };
  const result = await db.store.updateTimeLogIfUnchanged(db.scope, log, pause.toggleTimeLogPause(log, at("10:00")));
  assert.equal(result.reason, "conflict");
  assert.equal(db.state.writes.length, 0);
  assert.equal(db.rows.get(log.id).paused_at, null);
});

test("stale End now and Delete do not close or remove a changed session", async () => {
  const db = database();
  const log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const paused = await db.store.updateTimeLogIfUnchanged(db.scope, log, pause.toggleTimeLogPause(log, at("10:00")));
  assert(paused.ok);
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, log, closed(log, log.date, "12:00"))).reason, "conflict");
  assert.equal((await db.store.deleteTimeLogIfUnchanged(db.scope, log)).reason, "conflict");
  assert.equal(db.rows.size, 1);
  assert.equal(db.rows.get(log.id).hours, null);
});

test("lost response cannot add the same pause twice on retry", async () => {
  const db = database(pause.toggleTimeLogPause(openLog(), at("10:00")));
  const paused = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const next = pause.toggleTimeLogPause(paused, at("10:30"));
  db.state.loseResponse = true;
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, paused, next)).reason, "error");
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, paused, next)).reason, "conflict");
  assert.equal((await db.store.loadTimeLogs(db.scope)).logs[0].pausedSeconds, 1800);
  assert.equal(db.state.writes.length, 1);
});

test("failed Pause leaves the row unchanged", async () => {
  const db = database();
  const original = clone(db.rows.get(db.id));
  const log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  db.state.fail = true;
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, log, pause.toggleTimeLogPause(log, at("10:00")))).reason, "error");
  assert.deepEqual(db.rows.get(db.id), original);
});

test("ending while paused saves the net duration on the same UUID and reloads correctly", async () => {
  const db = database(pause.toggleTimeLogPause(openLog(), at("10:00")));
  const log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const result = await db.store.updateTimeLogIfUnchanged(db.scope, log, closed(log, log.date, "12:00"));
  assert(result.ok);
  const loaded = (await db.store.loadTimeLogs(db.scope)).logs[0];
  assert.equal(loaded.id, log.id);
  assert.equal(loaded.hours, 1);
  assert.equal(loaded.pausedSeconds, 7200);
  assert.equal(loaded.pausedAt, null);
  assert(types.isClosedTimeLog(loaded));
});

test("missing migration retains legacy loads and edits but cannot silently save a pause", async () => {
  const db = database(openLog(), { migrated: false });
  const loaded = await db.store.loadTimeLogs(db.scope);
  assert(loaded.ok);
  assert.equal(loaded.pauseSupported, false);
  const log = loaded.logs[0];
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, log, pause.toggleTimeLogPause(log, at("10:00")))).reason, "unavailable");
  assert((await db.store.updateTimeLogIfUnchanged(db.scope, log, { ...log, note: "Updated note" })).ok);
  assert.equal(db.rows.get(log.id).note, "Updated note");
});

test("wrong sync scope and deleted rows cannot be updated or resurrected", async () => {
  const db = database();
  const log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  assert.equal((await db.store.updateTimeLogIfUnchanged("WRONG", log, pause.toggleTimeLogPause(log, at("10:00")))).reason, "conflict");
  db.rows.delete(log.id);
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, log, pause.toggleTimeLogPause(log, at("10:00")))).reason, "conflict");
  assert.equal(db.rows.size, 0);
});

const main = fs.readFileSync(path.join(__dirname, "../MinimalTaskTracker.tsx"), "utf8");
const ast = ts.createSourceFile("main.tsx", main, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function sourceFunction(name) {
  let result;
  function visit(node) { if (ts.isFunctionDeclaration(node) && node.name?.text === name) result = node.getText(ast); ts.forEachChild(node, visit); }
  visit(ast); assert(result, `Missing ${name}`); return result;
}

test("normalization and backup JSON preserve paused and legacy sessions without changing hours", () => {
  const context = { ...types, ...pause, uid: crypto.randomUUID };
  vm.createContext(context);
  vm.runInContext(ts.transpileModule(sourceFunction("normalizeTimeLogs"), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, context);
  const paused = pause.toggleTimeLogPause(openLog(), at("10:00"));
  const historical = { ...openLog(), startTime: undefined, hours: 25.0001 };
  const snapshot = clone({ createdAt: at("11:00").toISOString(), tasks: [], timeLogs: [paused, historical] });
  const logs = context.normalizeTimeLogs(snapshot.timeLogs);
  assert.equal(logs.length, 2);
  assert.equal(logs[0].pausedAt, paused.pausedAt);
  assert.equal(logs[1].pausedSeconds, 0);
  assert.equal(logs[1].hours, 25.0001);
  assert.equal(context.normalizeTimeLogs([{ ...paused, pausedSeconds: -1 }]).length, 0);
  assert.equal(context.normalizeTimeLogs([{ ...historical, pausedAt: paused.pausedAt }]).length, 0);
});

test("new logs and legacy duration-only records retain the existing upsert representation", async () => {
  const db = database();
  const durationOnly = { ...openLog(), startTime: undefined, hours: 1.25 };
  assert(await db.store.saveTimeLog(db.scope, durationOnly));
  const loaded = (await db.store.loadTimeLogs(db.scope)).logs.find((log) => log.id === durationOnly.id);
  assert.equal(loaded.hours, 1.25);
  assert.equal(loaded.pausedSeconds, 0);
});

test("migration is additive and contains no UPDATE, DELETE or DROP statements", () => {
  const sql = fs.readFileSync(path.join(__dirname, "../../supabase/migrations/20261121000000_add_time_log_pause_state.sql"), "utf8");
  assert(sql.includes("add column if not exists paused_at timestamptz null"));
  assert(sql.includes("paused_seconds numeric not null default 0"));
  assert(!/\b(update|delete|drop|truncate)\b/i.test(sql));
});

function handlerHarness(log, update) {
  const state = { logs: [log], errors: [], closed: false, updates: 0 };
  class Clock extends Date {
    constructor(...args) { if (!args.length) super(at("12:00").getTime()); else super(...args); }
  }
  const context = {
    ...types, ...pause, Date: Clock, console: { warn() {} },
    SYNC_CODE: "TEST-LOGGER", timeLogPauseSupported: true,
    openSessionActionLock: { current: false }, logSubmitLock: { current: false }, pendingLogId: { current: log.id },
    updateTimeLogIfUnchanged: update, saveSupabaseTimeLog: async () => false,
    setTimeLogs: (callback) => { state.logs = callback(state.logs); state.updates++; },
    setLoggerActionError: (error) => state.errors.push(error), setLogOpen: (value) => { state.closed = !value; },
    setPausingOpenLogId() {}, setEndingOpenLogId() {}, setEditingLogId() {}, setEditingLogSnapshot() {}, setPlannerLogSourceEventId() {},
    localDateISO: (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
    localTimeInput: (date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`,
  };
  vm.createContext(context);
  const functions = ["pauseOrResumeTimeLog", "endOpenTimeLogNow", "persistTimeLogDraft"].map(sourceFunction).join("\n");
  vm.runInContext(ts.transpileModule(functions, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, context);
  return { context, state };
}

test("UI Pause waits for persistence and prevents duplicate or competing End requests", async () => {
  let release, calls = 0, submitted;
  const log = openLog();
  const ui = handlerHarness(log, async (_scope, _expected, next) => {
    calls++; submitted = next;
    return new Promise((resolve) => { release = resolve; });
  });
  const pending = ui.context.pauseOrResumeTimeLog(log);
  await ui.context.pauseOrResumeTimeLog(log);
  await ui.context.endOpenTimeLogNow(log);
  assert.equal(calls, 1);
  assert.equal(ui.state.updates, 0);
  assert.equal(ui.state.logs[0].pausedAt, undefined);
  release({ ok: true, log: submitted });
  await pending;
  assert.equal(ui.state.updates, 1);
  assert(pause.isPausedTimeLog(ui.state.logs[0]));
  assert.equal(ui.context.openSessionActionLock.current, false);
});

test("UI conflict preserves the session and asks for reload", async () => {
  const log = openLog();
  const ui = handlerHarness(log, async () => ({ ok: false, reason: "conflict" }));
  await ui.context.pauseOrResumeTimeLog(log);
  assert.equal(ui.state.updates, 0);
  assert.equal(ui.state.logs[0], log);
  assert(ui.state.errors.at(-1).includes("another device"));
  assert.equal(ui.context.openSessionActionLock.current, false);
});

test("UI End now while paused uses the same UUID and net working hours", async () => {
  const log = pause.toggleTimeLogPause(openLog(), at("10:00"));
  const ui = handlerHarness(log, async (_scope, expected, next) => {
    assert.equal(expected.id, next.id);
    assert.equal(next.hours, 1);
    assert.equal(next.pausedSeconds, 7200);
    assert.equal(next.pausedAt, null);
    return { ok: true, log: next };
  });
  await ui.context.endOpenTimeLogNow(log);
  assert(types.isClosedTimeLog(ui.state.logs[0]));
  assert.equal(ui.state.logs[0].hours, 1);
});

test("conflicted Adjust and failed new saves retain the editor, UUID and authoritative data", async () => {
  const log = openLog();
  const ui = handlerHarness(log, async () => ({ ok: false, reason: "conflict" }));
  assert.equal(await ui.context.persistTimeLogDraft({ ...log, note: "User draft" }, log, null), false);
  assert.equal(ui.state.updates, 0);
  assert.equal(ui.state.closed, false);
  assert.equal(ui.context.pendingLogId.current, log.id);
  assert.equal(await ui.context.persistTimeLogDraft({ ...log, note: "User draft" }, null, null), false);
  assert.equal(ui.state.updates, 0);
  assert.equal(ui.state.closed, false);
  assert.equal(ui.context.pendingLogId.current, log.id);
});

test("old backup pause defaults are compatible and malformed pause metadata is rejected", () => {
  assert.deepEqual(clone(pause.normalizeTimeLogPause({})), { pausedAt: null, pausedSeconds: 0 });
  for (const value of [-1, Infinity, NaN, "", true, {}, []]) {
    assert.equal(pause.normalizeTimeLogPause({ pausedSeconds: value }), null);
  }
  assert.equal(pause.normalizeTimeLogPause({ pausedAt: "not a date" }), null);
});

const timeline = loadModule("loggerTimeline.ts", { "../taskStore/taskTypes": types, "./timeLogPause": pause });

test("exact pauses survive refresh and old retry cannot duplicate a closed pause", async () => {
  const started = pause.establishLogTiming(openLog(), at("09:00").getTime());
  const db = database(started);
  let log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const firstPause = pause.toggleTimeLogPause(log, new Date("2026-11-21T09:30:25+01:00"));
  assert((await db.store.updateTimeLogIfUnchanged(db.scope, log, firstPause)).ok);
  log = (await db.store.loadTimeLogs(db.scope)).logs[0];
  assert.equal(log.pausedAt, "2026-11-21T08:30:25.000Z");
  const next = pause.toggleTimeLogPause(log, at("09:45"));
  assert((await db.store.updateTimeLogIfUnchanged(db.scope, log, next)).ok);
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, log, next)).reason, "conflict");
  const again = pause.toggleTimeLogPause(next, at("10:30"));
  assert((await db.store.updateTimeLogIfUnchanged(db.scope, next, again)).ok);
  const loaded = (await db.store.loadTimeLogs(db.scope)).logs[0];
  const stopped = closed(loaded, loaded.date, "11:00");
  assert((await db.store.updateTimeLogIfUnchanged(db.scope, loaded, stopped)).ok);
  const result = (await db.store.loadTimeLogs(db.scope)).logs[0];
  assert.equal(result.timing.pauses.length, 2);
  assert.equal(result.pausedSeconds, 2675);
  assert.equal(result.hours * 3600, 4525);
  assert.deepEqual(clone(timeline.loggerSessionParts(result).map(({kind}) => kind)), ["work","pause","work","pause"]);
  assert.equal(pause.adjustLogStart(result, result.date, "10:00"), null);
});

test("old pause schema keeps legacy logs readable and rejects unpersistable timing data", async () => {
  const db = database(openLog(), { timingMigrated: false });
  const result = await db.store.loadTimeLogs(db.scope);
  assert(result.ok && result.pauseSupported);
  const log = result.logs[0];
  assert.equal((await db.store.updateTimeLogIfUnchanged(db.scope, log, pause.establishLogTiming(log))).reason, "unavailable");
});

test("history stays honest, and overlapping work is shown in separate lanes", () => {
  const base = { ...openLog(), startTime:"09:00", endTime:"11:00", hours:2 };
  const unknown = {...base, id:"u", hours:1.75, pausedSeconds:900};
  const durationOnly = {...base, id:"d", startTime:undefined, endTime:undefined, hours:1};
  assert.equal(timeline.loggerSessionParts(unknown)[0].kind, "envelope");
  assert.equal(timeline.loggerSessionParts(durationOnly).length, 0);
  const day = timeline.loggerDay(base.date, timeline.indexLoggerDays([base, unknown, durationOnly]).get(base.date));
  assert.equal(day.hours, 4.75);
  assert.equal(day.lanes, 2);
  const ring = timeline.donutShares([6, 3]);
  assert.deepEqual(clone(ring.fractions), [0.25, 0.125]);
  assert.equal(ring.unlogged, 0.625);
});

test("cross-midnight and DST use local boundaries and reconcile saved totals", () => {
  const log = { ...openLog(), date:"2024-12-31", startTime:"23:00", endDate:"2025-01-01", endTime:"02:00", hours:3 };
  const index = timeline.indexLoggerDays([log]);
  assert.equal(timeline.loggerDay("2024-12-31", index.get("2024-12-31")).hours, 1);
  assert.equal(timeline.loggerDay("2025-01-01", index.get("2025-01-01")).hours, 2);
  assert.equal(timeline.clockHours(timeline.loggerDay("2026-03-29")).length, 23);
  assert.equal(timeline.clockHours(timeline.loggerDay("2026-10-25")).length, 25);
  assert.equal(timeline.loggerDateList("2024-02-01","2024-02-29").length, 29);
  assert.equal(timeline.loggerDateList("2025-02-01","2025-02-28").length, 28);
  const timed = pause.establishLogTiming({...log, date:"2026-10-25", startTime:"01:45", hours:null});
  const stop = pause.calculateTimeLogWorkingDuration(timed, "2026-10-25", "02:15", new Date("2026-10-25T02:15:00+01:00"));
  assert.equal(stop.hours, 1.5);
});

const dayV3 = loadModule("loggerDay.ts", { "../taskStore/taskTypes": types, "./timeLogPause": pause, "./loggerTimeline": timeline });
const closeAt = (log, wall, instant) => {
  const working = pause.calculateTimeLogWorkingDuration(log, log.date, wall, instant);
  return { ...log, ...working, endTime: wall, endDate: log.date, pausedAt: null };
};

test("Day V3 projects live work, freezes during pauses, and reconciles the completed session", () => {
  const started = pause.establishLogTiming(openLog(), at("09:00").getTime());
  const frame = (log, time) => dayV3.liveLoggerDay(started.date, [], [log], at(time).getTime());
  assert.equal(frame(started, "09:00").sessions.length, 1);
  assert.equal(frame(started, "09:30").hours, 0.5);
  assert.equal(frame(started, "10:00").hours, 1);
  const paused = pause.toggleTimeLogPause(started, at("10:00"));
  const at1020 = frame(paused, "10:20"), at1040 = frame(clone(paused), "10:40");
  assert.equal(at1020.hours, at1040.hours);
  assert.equal(at1020.sessions[0].parts[0].end, at1040.sessions[0].parts[0].end);
  assert.equal(at1040.sessions[0].parts.at(-1).kind, "pause");
  assert.equal(at1040.sessions[0].parts.at(-1).end, at("10:40").getTime());
  const resumed = pause.toggleTimeLogPause(paused, at("10:45"));
  const beforeStop = frame(clone(resumed), "11:00");
  assert.deepEqual(clone(beforeStop.sessions[0].parts.map(({ kind }) => kind)), ["work", "pause", "work"]);
  assert.equal(beforeStop.hours, 1.25);
  const closed = closeAt(resumed, "11:00", at("11:00"));
  const stopped = dayV3.liveLoggerDay(started.date, timeline.indexLoggerDays([closed]).get(started.date), [resumed], at("11:00").getTime());
  assert.equal(stopped.hours, beforeStop.hours);
  assert.equal(stopped.sessions.length, 1);
});

test("Day V3 reconstructs time from persisted instants after reload or a jump in wall clock", () => {
  const log = pause.establishLogTiming({ ...openLog(), startTime: "23:00" });
  const now = new Date("2026-11-22T01:30:00+01:00").getTime();
  assert.equal(dayV3.projectOpenSession(clone(log), now).hours, 2.5);
  assert.equal(dayV3.liveLoggerDay("2026-11-21", [], [log], now).hours, 1);
  assert.equal(dayV3.liveLoggerDay("2026-11-22", [], [log], now).hours, 1.5);
  const unknown = { ...log, pausedSeconds: 1800 };
  assert.equal(dayV3.projectOpenSession(unknown, now).parts[0].kind, "envelope");
  assert.equal(dayV3.liveLoggerDay("2026-11-21", [], [unknown], now).hours, 2);
  assert.equal(dayV3.liveLoggerDay("2026-11-22", [], [unknown], now).hours, 0);
});

test("Day V3 timeline defaults to 08–22 and scales early and late work by timestamp", () => {
  const empty = timeline.loggerDay("2026-11-21");
  const baseline = dayV3.dailyTimelineRange(empty);
  assert.deepEqual(clone(baseline.ticks.map(({hour}) => hour)), ["8","10","12","14","16","18","20","22"]);
  const early = { ...openLog(), startTime:"06:30", hours:1, endTime:"07:30" };
  const late = { ...early, id:"late", startTime:"22:00", endTime:"23:00" };
  const day = timeline.loggerDay(early.date, timeline.indexLoggerDays([early, late]).get(early.date));
  const range = dayV3.dailyTimelineRange(day);
  assert.equal(range.start, at("06:00").getTime());
  assert.equal(range.end, at("23:00").getTime());
  assert(Math.abs(dayV3.dayPosition(at("06:30").getTime(),range.start,range.end)-100/34) < 1e-10);
});

test("Day V3 doughnut uses 12 hours and does not wrap totals above its reference", () => {
  assert.deepEqual(clone(dayV3.dayDoughnut([])), { total:0, fractions:[], unlogged:1, percent:0 });
  const sample = dayV3.dayDoughnut([3.5,2,1]);
  assert.equal(sample.percent,54);
  assert.equal(sample.total,6.5);
  assert.equal(sample.fractions[0],3.5/12);
  assert.equal(dayV3.dayDoughnut([7,5]).percent,100);
  assert.deepEqual(clone(dayV3.dayDoughnut([12,4])), { total:16, fractions:[0.75,0.25], unlogged:0, percent:133 });
});

const monthV3 = loadModule("loggerMonth.ts", { "./loggerDay": dayV3 });
test("Month average includes zero-work elapsed dates and does not divide by future dates", () => {
  const days = [
    { date:"2024-02-01", hours:3 }, { date:"2024-02-02", hours:0 },
    { date:"2024-02-03", hours:1.5 }, { date:"2024-02-04", hours:0 },
  ];
  assert.deepEqual(clone(monthV3.monthWorkingSummary(days,"2024-02-03")), { total:4.5, active:2, average:1.5 });
  assert.equal(monthV3.monthWorkingSummary(days,"2024-03-01").average,1.125);
  assert.equal(monthV3.monthWorkingSummary(days,"2024-01-31").average,0);
});
test("Month uses one extended axis and a fixed continuous 12-hour heat scale", () => {
  assert.deepEqual(clone(monthV3.monthTimelineHours([timeline.loggerDay("2024-02-01")])), { first:8, last:22 });
  const date="2024-02-02";
  const logs=[{...openLog(),date,startTime:"06:30",endTime:"07:30",hours:1},{...openLog(),date,startTime:"22:10",endTime:"23:10",hours:1}];
  const day=timeline.loggerDay(date,timeline.indexLoggerDays(logs).get(date));
  assert.deepEqual(clone(monthV3.monthTimelineHours([day])), { first:6, last:24 });
  assert.deepEqual([0,1.5,3,6,9,12,17].map(monthV3.monthHeatIntensity), [0,0.125,0.25,0.5,0.75,1,1]);
});

const yearV3 = loadModule("loggerYear.ts", { "./loggerTimeline": timeline });
test("Shared live index projects net time into date ranges without mutating or double-counting saved logs", () => {
  const started = pause.establishLogTiming({ ...openLog(), startTime:"23:00" });
  const now = new Date("2026-11-22T00:45:00+01:00");
  const frozen = pause.toggleTimeLogPause(started, new Date("2026-11-22T00:15:00+01:00"));
  const blank = new Map();
  const live = dayV3.indexLiveLoggerDays(blank, [frozen], now.getTime());
  assert.equal(blank.size,0);
  assert.equal(live.get("2026-11-21")[0].hours,1);
  assert.equal(live.get("2026-11-22")[0].hours,0.25);
  assert.equal(live.get("2026-11-22")[0].parts.at(-1).kind,"pause");
  const result = pause.calculateTimeLogWorkingDuration(frozen,"2026-11-22","00:45",now);
  const closed = { ...frozen, ...result, pausedAt:null, endDate:"2026-11-22", endTime:"00:45" };
  const saved = dayV3.indexLiveLoggerDays(timeline.indexLoggerDays([closed]),[frozen],now.getTime());
  for(const date of ["2026-11-21","2026-11-22"]){
    assert.equal(saved.get(date).length,1);
    assert.equal(saved.get(date)[0].hours,live.get(date)[0].hours);
  }
});
test("Year summaries use elapsed months or twelve and continuous history starts on Monday", () => {
  const rows = [
    {date:"2024-01-21",hours:4},{date:"2024-02-01",hours:2},
    {date:"2024-03-31",hours:5},{date:"2023-12-29",hours:12},
  ];
  assert.deepEqual(clone(yearV3.loggerYearSummary(2024,"2024-02-17",rows)),{total:6,active:2,average:3});
  assert.deepEqual(clone(yearV3.loggerYearSummary(2023,"2024-02-17",rows)),{total:12,active:1,average:1});
  const heat = yearV3.yearHeatmapDates("2023-12-29","2024-02-17",2024);
  assert.equal(new Date(heat.dates[0]+"T00:00:00").getDay(),1);
  assert(heat.dates.includes("2023-12-29") && heat.dates.includes("2024-02-29"));
});

test("Logger loads older history beyond the first API page", async () => {
  const db = database();
  const seed = clone(db.rows.get(db.id));
  for (let i=0; i<502; i++) {
    const id = crypto.randomUUID();
    db.rows.set(id, { ...seed, id, date:"2023-12-01" });
  }
  const loaded = await db.store.loadTimeLogs(db.scope);
  assert(loaded.ok);
  assert.equal(loaded.logs.length,503);
  assert.equal(loaded.logs.at(-1).date,"2023-12-01");
});

test("weekly calendar commitments extend the axis, split overlapping events and remain separate from logged time", () => {
  const week = loadModule("loggerWeek.ts", { "./loggerMonth": monthV3 });
  const day = timeline.loggerDay("2026-11-21");
  const early = { id: "early", startAt: "2026-11-21T06:30:00+01:00", endAt: "2026-11-21T09:00:00+01:00" };
  const overlap = { id: "overlap", startAt: "2026-11-21T08:30:00+01:00", endAt: "2026-11-21T09:00:00+01:00" };
  const midnight = { id: "midnight", startAt: "2026-11-21T23:30:00+01:00", endAt: "2026-11-22T00:30:00+01:00" };
  const allDay = { id: "all-day", allDay: true, startDate: "2026-11-20", endDate: "2026-11-21", exclusiveEndDate: true };
  const commitmentLayout = week.weekCommitments(day, [overlap, early, midnight, allDay]);
  assert.equal(commitmentLayout.allDay.length, 0);
  assert.deepEqual(clone(commitmentLayout.timed.map(({ lane }) => lane)), [0, 1, 0]);
  assert.equal(commitmentLayout.timed[2].end, day.end);
  assert.deepEqual(clone(week.weekCalendarHours([day], [commitmentLayout])), { first: 5, last: 24 });
  assert.equal(day.hours, 0);
  assert.deepEqual([0, 9, 12, 15, 21, 24].map(week.weekHourLabel), ["12am", "9am", "12pm", "3pm", "9pm", "12am"]);
});

test("Logger recent destinations are distinct, limited to four and ordered by latest recorded use", () => {
  const { recentLoggerDestinations } = loadModule("../logger/loggerDestinations.ts");
  const tasks = Array.from({ length: 7 }, (_, i) => ({ id: String(i) }));
  const logs = tasks.map((task, i) => ({ taskId: task.id, date: `2026-12-0${i + 1}` }));
  logs.push({ taskId: "0", date: "2026-12-01", timing: { start: "2026-12-08T23:30:00+01:00", end: "2026-12-09T00:30:00+01:00" } });
  logs.push({ taskId: "missing", date: "2026-12-10" });
  assert.deepEqual(clone(recentLoggerDestinations(logs.reverse(), tasks).map(task => task.id)), ["0", "6", "5", "4"]);
});

test("Logger search matches combined category and destination names, including accents", () => {
  const { matchesLoggerDestination } = loadModule("../logger/loggerDestinations.ts");
  assert.equal(matchesLoggerDestination("  DESiGN estudio ", "Design review", "Estúdio"), true);
  assert.equal(matchesLoggerDestination("design studio", "Design review", "Research"), false);
});

test("Week adaptive range pads recorded time, ignores duration-only logs and offers Full Day", () => {
  const timeline = loadModule("loggerTimeline.ts", { "../taskStore/taskTypes": types, "./timeLogPause": pause });
  const week = loadModule("loggerWeek.ts");
  const logs = [
    { ...openLog(), id: "morning", date: "2026-11-21", startTime: "10:15", endTime: "11:45", hours: 1.5 },
    { ...openLog(), id: "untimed", date: "2026-11-22", startTime: undefined, hours: 2 },
  ];
  const index = timeline.indexLoggerDays(logs);
  const days = timeline.loggerDateList("2026-11-16", "2026-11-22").map(date => timeline.loggerDay(date, index.get(date)));
  assert.deepEqual(clone(days.map(day => day.hours)), [0, 0, 0, 0, 0, 1.5, 2]);
  assert.equal(days.reduce((total, day) => total + day.hours, 0), 3.5);
  assert.equal(days[6].sessions[0].parts.length, 0);
  assert.deepEqual(clone(week.weekTimelineHours("adaptive", days, [])), { first: 9, last: 13 });
  assert.deepEqual(clone(week.weekTimelineHours("full-day", days, [])), { first: 0, last: 24 });
  assert.equal(week.weekTimelineHours("adaptive", [days[6]], []), null);
});

test("Week adaptive range includes both calendar days of a midnight-spanning session", () => {
  const timeline = loadModule("loggerTimeline.ts", { "../taskStore/taskTypes": types, "./timeLogPause": pause });
  const week = loadModule("loggerWeek.ts");
  const log = { ...openLog(), date: "2026-11-21", startTime: "23:45", endDate: "2026-11-22", endTime: "00:30", hours: 0.75 };
  const index = timeline.indexLoggerDays([log]);
  const days = ["2026-11-21", "2026-11-22"].map(date => timeline.loggerDay(date, index.get(date)));
  assert.deepEqual(clone(days.map(day => day.hours)), [0.25, 0.5]);
  assert.equal(days[0].sessions[0].parts[0].end, days[1].sessions[0].parts[0].start);
  assert.deepEqual(clone(week.weekTimelineHours("adaptive", days, [])), { first: 0, last: 24 });
});

test("mobile Month receipts apportion timed work by actual hour and retain untimed totals in History", () => {
  const mobile = loadModule("../logger/loggerMobileMonth.ts", { "../timeLogStore/loggerTimeline": timeline });
  const log = {
    id: "overnight", taskId: "task", date: "2026-12-20", endDate: "2026-12-21",
    startTime: "23:20", endTime: "00:30", hours: 1, pausedSeconds: 600,
    timing: { start: "2026-12-20T22:20:00.000Z", end: "2026-12-20T23:30:00.000Z",
      pauses: [{ start: "2026-12-20T22:40:00.000Z", end: "2026-12-20T22:50:00.000Z" }] },
  };
  const untimed = { id: "untimed", taskId: "task", date: "2026-12-21", hours: 2 };
  const index = timeline.indexLoggerDays([log, untimed]);
  const rows = mobile.monthRows(index, ["2026-12-20", "2026-12-21"]);
  const hours = mobile.loggerMonthHourRows(rows);
  assert.equal(mobile.totalMonthHours(rows), 3);
  assert.equal(mobile.totalMonthHours(hours[23]), 0.5);
  assert.equal(mobile.totalMonthHours(hours[0]), 0.5);
  assert.equal(hours[0][0].date, "2026-12-21");
  const days = mobile.loggerMonthHistory(index, "2026-12-22", "Days");
  assert.deepEqual(clone(days.map(({ date, hours }) => [date, hours])), [
    ["2026-12-20", 0.5], ["2026-12-21", 2.5], ["2026-12-22", 0],
  ]);
  assert.deepEqual(clone(mobile.loggerMonthHistory(index, "2026-12-22", "Weeks").map(({ hours }) => hours)), [0.5, 2.5]);
});
