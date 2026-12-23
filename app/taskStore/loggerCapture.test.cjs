const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const crypto = require('node:crypto');
const clone = value => JSON.parse(JSON.stringify(value));
function moduleAt(file, deps = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, crypto, process: { env: {} }, console: { warn() {}, info() {} }, require(id) { if (!(id in deps)) throw Error(id); return deps[id]; } });
  return exports;
}
const types = moduleAt('taskTypes.ts');
const commitments = moduleAt('commitments.ts', { './taskTypes': types });
const normalization = moduleAt('taskNormalization.ts', { './commitments': commitments });
const pause = moduleAt('../timeLogStore/timeLogPause.ts', { '../taskStore/taskTypes': types });
const scope = 'TEST-SCOPE';
function database(initial = [], migrated = true) {
  const rows = new Map(initial.map(row => [row.id, clone(row)]));
  const state = { writes: [], fail: false, throwAfterInsert: false };
  const supabase = { from(table) {
    let operation = 'read', payload, fields = '*', filters = [], limit;
    const query = {
      select(value = '*') { fields = value; return query; }, eq(key, value) { filters.push([key, value]); return query; },
      order() { return query; }, limit(value) { limit = value; return query; },
      insert(value) { operation = 'insert'; payload = value; return query; }, update(value) { operation = 'update'; payload = value; return query; }, upsert(value) { operation = 'upsert'; payload = value; return query; },
      maybeSingle() { return execute(true); }, single() { return execute(true); }, then(ok, fail) { return execute(false).then(ok, fail); },
    };
    async function execute(single) {
      if (state.fail) return { data: null, error: { code: 'NETWORK' } };
      if (!migrated && (filters.some(([key]) => key === 'logger_only') || payload?.logger_only)) return { data: null, error: { code: '42703' } };
      if (table === 'task_backups') return { data: null, error: null };
      assert.equal(table, 'tasks');
      if (operation === 'update') {
        if (!migrated && 'attention_deferred' in payload) return { data: null, error: { code: '42703' } };
        state.writes.push(clone(payload));
        const matched = [...rows.values()].filter(row => filters.every(([key, value]) => row[key] === value));
        for (const row of matched) Object.assign(row, clone(payload));
        return { data: single ? matched[0] ?? null : matched, error: null };
      }
      if (operation !== 'read') {
        for (const item of [].concat(payload)) {
          if (operation === 'insert' && rows.has(item.id)) return { data: null, error: { code: '23505' } };
          state.writes.push(clone(item)); rows.set(item.id, { ...rows.get(item.id), ...clone(item), created_at: '2026-11-28T12:00:00Z' });
        }
        if (state.throwAfterInsert) { state.throwAfterInsert = false; throw Error('Lost response after commit'); }
      }
      let result = [...rows.values()].filter(row => filters.every(([key, value]) => row[key] === value));
      if (operation !== 'read') result = result.filter(row => [].concat(payload).some(item => item.id === row.id));
      if (limit !== undefined) result = result.slice(0, limit);
      return { data: single ? result[0] ?? null : result, error: null };
    }
    return query;
  } };
  const normal = moduleAt('supabaseTaskStore.ts', { '@/lib/supabase': { supabase }, './taskNormalization': normalization });
  const logger = moduleAt('loggerOnlyTaskStore.ts', { '@/lib/supabase': { supabase }, './supabaseTaskStore': normal });
  return { rows, state, normal, logger };
}
const normalRow = () => ({ id: crypto.randomUUID(), title: 'Normal task', course_id: 'a', sync_code: scope, logger_only: false, status: 'to_do', priority: 'normal' });
const draft = () => ({ id: crypto.randomUUID(), title: 'Custom task', courseId: 'a', loggerOnly: true, status: 'to_do', priority: 'normal', createdAt: Date.now() });

test('normal and Logger-only tasks load through separate boundaries with the same original IDs', async () => {
  const a = normalRow(), b = { ...normalRow(), logger_only: true, title: 'Logger only' }, other = { ...normalRow(), sync_code: 'OTHER' };
  const db = database([a, b, other]);
  const normal = await db.normal.supabaseTaskStore.loadTasks(scope), logger = await db.logger.loadLoggerOnlyTasks(scope);
  assert.deepEqual(Array.from(normal.tasks, task => task.id), [a.id]);
  assert.deepEqual(Array.from(logger.tasks, task => task.id), [b.id]);
  assert(logger.supported); assert.equal(logger.tasks[0].courseId, 'a');
});

test('missing migration preserves normal task loading and prevents custom creation', async () => {
  const row = normalRow(); delete row.logger_only;
  const db = database([row], false);
  assert.equal((await db.normal.supabaseTaskStore.loadTasks(scope)).tasks.length, 1);
  assert.equal((await db.logger.loadLoggerOnlyTasks(scope)).supported, false);
  assert.equal((await db.logger.createLoggerOnlyTask(scope, draft())).ok, false);
  assert.equal(db.state.writes.length, 0);
});

test('targeted Logger-only creation and retry never overwrite a normal task or duplicate a saved custom task', async () => {
  const row = normalRow(), task = draft(), db = database([row]);
  assert((await db.logger.createLoggerOnlyTask(scope, task)).ok);
  assert((await db.logger.createLoggerOnlyTask(scope, task)).ok);
  assert.equal(db.state.writes.length, 1);
  assert.equal((await db.logger.createLoggerOnlyTask(scope, { ...task, id: row.id })).ok, false);
  assert.deepEqual(db.rows.get(row.id), row);
  assert.equal(db.rows.get(task.id).logger_only, true);
  assert.equal((await db.logger.loadLoggerOnlyTasks(scope)).tasks[0].id, task.id);
});

test('lost custom-task response retries its original UUID and failed writes preserve existing rows', async () => {
  const db = database(), task = draft(); db.state.throwAfterInsert = true;
  assert.equal((await db.logger.createLoggerOnlyTask(scope, task)).ok, false);
  assert((await db.logger.createLoggerOnlyTask(scope, task)).ok);
  assert.equal(db.rows.size, 1); assert.equal(db.state.writes.length, 1);
  db.state.fail = true;
  assert.equal((await db.logger.createLoggerOnlyTask(scope, draft())).ok, false);
  assert.equal(db.rows.size, 1);
});

test('normal task saves reject Logger-only payloads and collisions instead of converting their scope', async () => {
  const row = { ...normalRow(), logger_only: true }, db = database([row]);
  const options = { syncCode: scope, timeLogs: [] };
  assert.equal(await db.normal.supabaseTaskStore.saveTasks([draft()], options), false);
  assert.equal(await db.normal.supabaseTaskStore.saveTasks([{ ...draft(), id: row.id, loggerOnly: false }], options), false);
  assert.equal(db.state.writes.length, 0); assert.deepEqual(db.rows.get(row.id), row);
});

test('normalization and backup JSON preserve the Logger-only distinction without changing old tasks', () => {
  const task = normalization.normalizeTask(clone(draft()));
  assert(task.loggerOnly); assert(normalization.normalizeTask({ logger_only: true }).loggerOnly);
  assert.equal(normalization.normalizeTask({ title: 'Old task' }).loggerOnly, false);
  assert(normalization.normalizeTask(JSON.parse(JSON.stringify(task))).loggerOnly);
  const migration = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20261128000000_add_tasks_logger_only.sql'), 'utf8');
  assert(/add column if not exists logger_only boolean not null default false/i.test(migration));
  assert(!/^\s*(delete|update|drop|truncate)\b/im.test(migration));
});

const main = fs.readFileSync(path.join(__dirname, '../MinimalTaskTracker.tsx'), 'utf8');
const ast = ts.createSourceFile('main.tsx', main, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function sourceFunction(name) {
  let result; function visit(node) { if (ts.isFunctionDeclaration(node) && node.name?.text === name) result = node.getText(ast); ts.forEachChild(node, visit); } visit(ast); assert(result, name); return result;
}
function capture(overrides = {}) {
  const writes = [], rows = new Map();
  const context = { ...types, ...pause, Date, Math, console: { warn() {} }, SYNC_CODE: scope,
    logSubmitLock: { current: false }, openSessionActionLock: { current: false }, loggerTaskSaveLock: { current: false },
    pendingLogId: { current: null }, pendingLogNow: { current: null }, editingTimeLog: null,
    logTaskId: crypto.randomUUID(), logDate: '2026-11-20', logStartTime: '23:30', logEndDate: '2026-11-21', logEndTime: '01:00',
    logNote: '', logHoursInput: '999', calculatedLogHours: 1.5, clientToday: '2026-11-28', calendarEvents: [], plannerLogSourceEventId: null,
    createTimeLogId: crypto.randomUUID, todayISO: () => '2026-11-28',
    localDateISO: date => new Intl.DateTimeFormat('en-CA').format(date), localTimeInput: date => [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':'),
    fail: false, opened: true, logs: [],
    saveSupabaseTimeLog: async (scope, log) => { writes.push(clone(log)); if (context.fail) return false; rows.set(log.id, clone(log)); return true; },
    updateTimeLogIfUnchanged: async (scope, old, log) => { writes.push(clone(log)); return context.fail ? { ok: false, reason: 'conflict' } : { ok: true, log }; },
    setLoggerActionError: value => { context.error = value; }, setLogSaving() {}, setEditingLogId() {}, setEditingLogSnapshot() {}, setPlannerLogSourceEventId() {},
    setLogOpen: value => { context.opened = value; }, setTimeLogs: fn => { context.logs = fn(context.logs); },
    ...overrides,
  };
  vm.createContext(context);
  vm.runInContext(ts.transpileModule(['exactTimeLogDuration', 'isUnchangedLegacyLog', 'persistTimeLogDraft', 'submitTimeLog', 'startOpenTimeLog'].map(sourceFunction).join('\n'), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, context);
  return { context, writes, rows };
}

test('Log now captures current date/time once, starts an open session and closes only after persistence', async () => {
  const h = capture(); await h.context.startOpenTimeLog(true);
  const log = h.writes[0]; assert(types.isOpenTimeLog(log)); assert.equal(log.date, h.context.localDateISO(new Date()));
  assert.equal(h.context.opened, false); assert.equal(h.context.pendingLogId.current, null);
  assert.equal(h.context.pendingLogNow.current, null); assert.equal(h.context.logs.length, 1);
});

test('failed Log now retains its UUID and captured time across retry, without premature local success', async () => {
  const h = capture({ fail: true }); await h.context.startOpenTimeLog(true);
  assert(h.context.opened); assert.equal(h.context.logs.length, 0); assert(h.context.error);
  h.context.fail = false; await h.context.startOpenTimeLog(true);
  assert.equal(h.writes[0].id, h.writes[1].id); assert.equal(h.writes[0].startTime, h.writes[1].startTime);
  assert.equal(h.rows.size, 1); assert.equal(h.context.logs.length, 1);
});

test('backdated open creation and completed overnight capture use selected timestamps and calculated duration', async () => {
  const open = capture(); await open.context.startOpenTimeLog();
  assert(types.isOpenTimeLog(open.writes[0])); assert.equal(open.writes[0].date, '2026-11-20'); assert.equal(open.writes[0].startTime, '23:30');
  const completed = capture(); await completed.context.submitTimeLog();
  assert.equal(completed.writes[0].hours, 1.5); assert.equal(completed.writes[0].endDate, '2026-11-21');
  assert.equal(completed.writes[0].note, ''); assert.notEqual(completed.writes[0].hours, 999);
});

test('legacy duration-only edits preserve exact hours, notes, original UUID and timestamps', async () => {
  const existing = { id: crypto.randomUUID(), taskId: crypto.randomUUID(), date: '2026-11-20', hours: 25.0001, note: '  Historical note  ' };
  const h = capture({ editingTimeLog: existing, logTaskId: existing.taskId, logDate: existing.date, logStartTime: '', logEndTime: '', logEndDate: existing.date, calculatedLogHours: null });
  await h.context.submitTimeLog(); assert.deepEqual(h.writes[0], existing);
});

test('closing an edited paused session preserves identity and notes while storing net working time', async () => {
  const existing = { id: crypto.randomUUID(), taskId: crypto.randomUUID(), date: '2026-11-20', startTime: '09:00', hours: null, note: 'Keep me', pausedSeconds: 1800 };
  const h = capture({ editingTimeLog: existing, logTaskId: existing.taskId, logDate: existing.date, logStartTime: '09:00', logEndDate: existing.date, logEndTime: '11:00', calculatedLogHours: 1.5 });
  await h.context.submitTimeLog(); assert.equal(h.writes[0].id, existing.id); assert.equal(h.writes[0].hours, 1.5);
  assert.equal(h.writes[0].note, 'Keep me'); assert.equal(h.writes[0].pausedSeconds, 1800);
});

test('ordinary views, Logger lookup boundaries and new form fields remain isolated in the source', () => {
  assert(main.includes('tasks.filter((task) => !task.deletedAt && !task.loggerOnly)'));
  assert(main.includes('tasks: [...tasks, ...loggerOnlyTasks]'));
  assert(main.includes('loggerAllTasks.map(task => [task.id, task])'));
  const form = main.slice(main.indexOf('{/* Log Time modal */}'), main.indexOf('{/* Edit modal */}'));
  assert(!form.includes('<Field label="Duration">')); assert(!form.includes('<Field label="Note">'));
  assert(form.includes('Start now')); assert(form.includes('void startOpenTimeLog(true)')); assert(form.includes('Log completed')); assert(form.includes('pendingLogNow.current = null'));
});

test('Attention deferral writes only the scoped flag and is restored on a new load', async () => {
  const row = { ...normalRow(), due: '2026-12-10', notes: 'Keep', attention_deferred: false };
  const db = database([row]);
  const store = db.normal.supabaseTaskStore;
  assert.equal(await store.setAttentionDeferred('wrong-scope', row.id, true), false);
  assert.deepEqual(db.rows.get(row.id), row);
  assert.equal(await store.setAttentionDeferred(scope, row.id, true), true);
  assert.deepEqual(db.rows.get(row.id), { ...row, attention_deferred: true });
  assert.equal((await store.loadTasks(scope)).tasks[0].attentionDeferred, true);
  assert.equal(await store.setAttentionDeferred(scope, row.id, false), true);
  assert.deepEqual(db.rows.get(row.id), row);
  assert.equal((await store.loadTasks(scope)).tasks[0].attentionDeferred, false);
});

test('Attention deferral fails safely before the column migration', async () => {
  const row = normalRow();
  const db = database([row], false);
  const store = db.normal.supabaseTaskStore;
  assert.equal((await store.loadTasks(scope)).tasks[0].attentionDeferred, false);
  assert.equal(await store.setAttentionDeferred(scope, row.id, true), false);
  assert.deepEqual(db.rows.get(row.id), row);
});

test('explicit commitment saves round trip without changing status or task fields', async () => {
  const row = { ...normalRow(), due:'2026-12-10', notes:'Existing note' };
  const db = database([row]);
  const store = db.normal.supabaseTaskStore;
  const [legacy] = (await store.loadTasks(scope)).tasks;
  assert.equal(legacy.commitment, undefined);
  const commitment = { type:'ongoing', weeklyTarget:2.5 };
  assert.equal(await store.saveTasks([{ ...legacy, commitment }], { syncCode:scope, timeLogs:[], saveCommitment:true }), true);
  assert.deepEqual(clone((await store.loadTasks(scope)).tasks[0].commitment), commitment);
  assert.equal(await store.saveTasks([{ ...legacy, title:'Renamed' }], { syncCode:scope, timeLogs:[] }), true);
  assert.deepEqual(clone(db.rows.get(row.id).commitment), commitment);
  assert.equal(db.rows.get(row.id).status, row.status);
  assert.equal(db.rows.get(row.id).due, row.due);
});
