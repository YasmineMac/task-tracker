const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');
function load(file, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React } }).outputText,
    { exports, console, React: require('react'), crypto: { randomUUID }, require(id) { if (!(id in dependencies)) throw Error(id); return dependencies[id]; } });
  return exports;
}
const model = load('feelingsModel.ts');
const snapshots = load('stateMap.ts', { './feelingsModel': model });
test('new Feelings coordinates and eight indicators are additive, validated and retain exact values', () => {
  const snapshot = snapshots.readStateSnapshot({ schema: 2, v: .35, a: -.48, indicators: ['anxious', 'stressed'] });
  assert.equal(snapshot.v, .35); assert.equal(snapshot.a, -.48); assert.equal(snapshot.indicators.length, 2);
  assert.equal(model.PICKER_INDICATORS.map(item => item.label).join("|"),
    "Low appetite|Headache|Jittery|High pulse|Nauseous|Low energy|Wired|Anxiety");
  assert.equal(model.PICKER_INDICATORS.at(-1).id, "anxious");
  assert.equal(model.PICKER_INDICATORS.find(item => item.id === "wired").colour, "#F7D021");
  assert.equal(model.INDICATORS.find(item => item.id === "stressed").label, "Stressed");
  assert.equal(snapshot.body.join("|"), "Anxiety|Stressed");
  assert.equal(model.reportedIndicators({ metadata: { stateMap: snapshot } }).join("|"), "anxious|stressed");
  assert.equal(model.reportedIndicators({ feeling: "Wired" }).join("|"), "wired");
  for (const invalid of [{ v: 2 }, { a: NaN }, { indicators: ['unknown'] }]) assert.equal(snapshots.readStateSnapshot({ schema: 2, v: 0, a: 0, indicators: [], ...invalid }), null);
});
test('legacy fields remain stored unchanged and mappings are read-only', () => {
  const legacy = { version: 2, position: { x: .2, y: .6 }, confirmed: { title: 'Original words', description: '', feelings: [], corrected: true }, body: ['Appetite', 'Insomnia', 'Elevated pulse / heart symptoms'], appetite: 'low', pulseBpm: 104, insomniaNight: '2026-10-03', food: 'Original meal', previousNight: 'Original night' };
  const before = JSON.stringify(legacy), read = snapshots.readStateSnapshot(legacy), mapped = model.feelingReport(legacy);
  assert(read); assert.equal(read.pulseBpm, 104); assert.equal(read.insomniaNight, '2026-10-03'); assert.equal(read.confirmed.title, 'Original words');
  assert(mapped.indicators.includes('low_appetite')); assert(mapped.indicators.includes('high_pulse')); assert.equal(JSON.stringify(legacy), before);
});
test('matrix colours are deterministic and mood hysteresis prevents boundary flicker', () => {
  assert.equal(model.matrixColour(.4, -.2), model.matrixColour(.4, -.2));
  assert.notEqual(model.matrixColour(-1, 1), model.matrixColour(1, -1));
  const current = model.moodIndex(0, 0); assert.equal(model.moodIndex(.001, .001, current), current);
  assert.equal(model.moodPhrase(.9, .9), 'Elated & buzzing');
});

test('Feelings Tracker averages actual matrix colours, while empty days remain grey', () => {
  const reports = [{v:-1,a:1},{v:1,a:-1}];
  const rgb = reports.map(report=>model.matrixColour(report.v,report.a).match(/\d+/g).map(Number));
  const expected = `rgb(${[0,1,2].map(i=>Math.round((rgb[0][i]+rgb[1][i])/2)).join(', ')})`;
  assert.equal(model.averageMatrixColour(reports),expected);
  assert.notEqual(model.averageMatrixColour(reports),model.matrixColour(0,0));
  assert.equal(model.averageMatrixColour([]),'#EDF1F7');
});
function deletionFixture() {
  const stamp = '2035-02-15T10:00:00.123Z', scope = 'TEST';
  const rows = [
    { id: randomUUID(), entry_type: 'observation', feeling: 'One', occurred_at: stamp, sync_code: scope },
    { id: randomUUID(), entry_type: 'observation', feeling: 'Two', occurred_at: stamp, sync_code: scope },
    { id: randomUUID(), entry_type: 'input', medication: 'Vyvanse', occurred_at: stamp, sync_code: scope },
    { id: randomUUID(), entry_type: 'input', medication: 'Coffee', occurred_at: stamp, sync_code: scope },
  ];
  const alcohol = [{ id: randomUUID(), signal_type: 'alcohol', started_at: stamp, sync_code: scope }];
  const filters = [], calls = []; let fail = false;
  const supabase = { from(table) { calls.push(table); assert.equal(table, 'medication_entries'); const query = { delete() { return query; }, eq(key, value) { filters.push([key, value]); return query; }, select() { return query; }, async maybeSingle() { if (fail) return { error: { code: 'MOCK_FAILURE' }, data: null }; const i = rows.findIndex(row => filters.every(([key, value]) => row[key] === value)); return { data: i < 0 ? null : rows.splice(i, 1)[0], error: null }; } }; return query; } };
  const types = load('../medicationStore/medicationTypes.ts');
  const store = load('../medicationStore/supabaseMedicationStore.ts', { '@/lib/supabase': { supabase }, '../signalEntryStore/readSignalsPages': {}, './medicationTypes': types });
  return { rows, alcohol, filters, calls, store, scope, fail() { fail = true; } };
}
test('deleting ONE Feeling by UUID preserves other Feelings and same-day medication, coffee and alcohol', async () => {
  const f = deletionFixture(), id = f.rows[0].id, survivors = JSON.stringify(f.rows.slice(1)), alcohol = JSON.stringify(f.alcohol);
  assert.equal(await f.store.deleteFeelingsEntry(id, f.scope), true);
  assert.equal(JSON.stringify(f.rows), survivors); assert.equal(JSON.stringify(f.alcohol), alcohol);
  assert.deepEqual(f.filters, [['sync_code', f.scope], ['id', id], ['entry_type', 'observation']]); assert.deepEqual(f.calls, ['medication_entries']);
});
test('Feelings delete cannot delete an input UUID, another sync scope or records after failure', async () => {
  for (const kind of ['input', 'scope', 'failure', 'invalid']) {
    const f = deletionFixture(), before = JSON.stringify(f.rows); if (kind === 'failure') f.fail();
    const id = kind === 'input' ? f.rows[2].id : kind === 'invalid' ? 'not-an-id' : f.rows[0].id;
    assert.equal(await f.store.deleteFeelingsEntry(id, kind === 'scope' ? 'OTHER' : f.scope), false); assert.equal(JSON.stringify(f.rows), before);
  }
});

test('production Tracker retains loading guards and data-gated analytics instead of a replacement calendar', () => {
  const source = fs.readFileSync(path.join(__dirname, '../MinimalTaskTracker.tsx'), 'utf8');
  assert(source.includes('{trackerPending ? <p role="status"'));
  assert(source.includes('{trackerShowingData ? ('));
  assert(source.includes('aria-busy={trackerPending}'));
  assert(source.includes('<SignalsTrackerAnalytics signal={trackerSignal}'));
  assert(!source.includes('<SignalsRecordCalendar'));
});

test('a failed State Map save retries its original UUID and exact timestamp without overwriting other entries', async () => {
  const source = fs.readFileSync(path.join(__dirname,'../MinimalTaskTracker.tsx'),'utf8');
  const ast = ts.createSourceFile('main.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX); let save;
  function visit(node){if(ts.isFunctionDeclaration(node)&&node.name?.text==='saveStateMap')save=node;ts.forEachChild(node,visit);} visit(ast);
  const id=randomUUID(), other={id:randomUUID(),entryType:'observation',timestamp:'2035-02-15T09:00:00.321Z',feeling:'Original'};
  let now='2035-02-15T10:00:00.123Z', count=0; const persisted=new Map([[other.id,other]]), attempts=[];
  const context={stateMapDraft:{id},Date:class extends Date{constructor(...args){super(...(args.length?args:[now]));}},
    setStateMapDraft(update){context.stateMapDraft=update(context.stateMapDraft);},
    setMedicationEntries(update){context.entries=update(context.entries);},entries:[other],setFeelingsToast(){},setUndoFeelingId(){},formatMedicationTime: value=>value,SYNC_CODE:'TEST',
    async saveMedicationEntry(entry){attempts.push(entry);persisted.set(entry.id,entry);return ++count>1;}};
  vm.createContext(context);vm.runInContext(ts.transpileModule(save.getText(ast),{}).outputText,context);
  const snapshot={schema:2,v:.2,a:.3,indicators:[],position:{x:.6,y:.35},body:[],food:'',previousNight:''};
  assert.equal(await context.saveStateMap(snapshot),false); assert.equal(context.entries.length,1);assert(context.stateMapDraft);
  now='2035-02-15T10:10:00.987Z';assert.equal(await context.saveStateMap(snapshot),true);
  assert.equal(attempts[0].id,attempts[1].id);assert.equal(attempts[0].timestamp,attempts[1].timestamp);
  assert.equal(attempts[0].timestamp,'2035-02-15T10:00:00.123Z');assert.equal(persisted.size,2);assert.equal(persisted.get(other.id),other);assert.equal(context.stateMapDraft,null);
});
