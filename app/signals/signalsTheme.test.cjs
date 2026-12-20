const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function harness({ stored, dark = false, blocked = false } = {}) {
  let state = 'Light', previous = [], scheduled = [], cleanups = [], index = 0;
  const storage = new Map(stored ? [['pineapple:signals-theme', stored]] : []);
  const listeners = new Set(), root = { dataset: {} };
  const media = { matches: dark, addEventListener(_, fn) { listeners.add(fn); }, removeEventListener(_, fn) { listeners.delete(fn); } };
  const hooks = {
    useState() { return [state, value => { state = value; }]; },
    useEffect(fn, deps) {
      const i = index++;
      if (!previous[i] || deps.some((value, j) => value !== previous[i][j])) {
        scheduled.push(() => { cleanups[i]?.(); cleanups[i] = fn(); }); previous[i] = deps;
      }
    },
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(__dirname + '/SignalsThemeControl.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText, {
    exports, React: require('react'), require: id => id === 'react' ? hooks : { Sun: 'sun', Moon: 'moon', SunMoon: 'auto' },
    document: { documentElement: root }, window: { matchMedia: () => media },
    localStorage: { getItem(key) { if (blocked) throw Error('blocked'); return storage.get(key) ?? null; }, setItem(key, value) { if (blocked) throw Error('blocked'); storage.set(key, value); } },
  });
  function render() { index = 0; const element = exports.SignalsThemeControl(); const effects = scheduled; scheduled = []; effects.forEach(fn => fn()); return element; }
  render();
  return { root, storage, render, click() { render().props.onClick(); render(); }, system(dark) { media.matches = dark; listeners.forEach(fn => fn()); }, close() { cleanups.forEach(fn => fn?.()); }, listeners };
}

test('Signals defaults to Light even on a dark phone and cycles Light / Dark / Auto', () => {
  const h = harness({ dark: true }); assert.equal(h.root.dataset.signalsTheme, 'light');
  h.click(); assert.equal(h.root.dataset.signalsTheme, 'dark'); assert.equal(h.storage.get('pineapple:signals-theme'), 'Dark');
  h.click(); assert.match(h.render().props['aria-label'], /Auto/); assert.equal(h.root.dataset.signalsTheme, 'dark');
  h.system(false); assert.equal(h.root.dataset.signalsTheme, 'light');
  h.click(); assert.equal(h.root.dataset.signalsTheme, 'light'); h.system(true); assert.equal(h.root.dataset.signalsTheme, 'light');
  h.close(); assert.equal(h.listeners.size, 0); assert.equal(h.root.dataset.signalsTheme, undefined);
});
test('Signals restores only valid device preferences and handles blocked storage safely', () => {
  for (const [stored, expected] of [['Dark', 'dark'], ['Light', 'light'], ['Auto', 'dark'], ['invalid', 'light']]) {
    const h = harness({ stored, dark: true }); h.render(); assert.equal(h.root.dataset.signalsTheme, expected); h.close();
  }
  const h = harness({ blocked: true, dark: true }); assert.equal(h.root.dataset.signalsTheme, 'light'); h.click(); assert.equal(h.root.dataset.signalsTheme, 'dark');
});
test('production Tracker and graph renderers are reused; phase labels survive without time or mg pills', () => {
  const ui = fs.readFileSync(__dirname + '/../MinimalTaskTracker.tsx', 'utf8');
  const phases = fs.readFileSync(__dirname + '/PhaseBars.tsx', 'utf8');
  assert(ui.includes('<TrackerSignalSelector selected={trackerSignal}'));
  assert(ui.includes('<SignalsTrackerAnalytics signal={trackerSignal}'));
  assert(!ui.includes('<SignalsRecordCalendar')); assert(!ui.includes('<SignalsGraph'));
  assert(ui.includes('Today’s log')); assert(!ui.includes('Sleep outlook')); assert(!ui.includes('Signals display mode'));
  assert(phases.includes('["Onset", "Active", "Fading", "Residual"]'));
  assert(phases.includes('data-phase-marker')); assert(phases.includes('>Now</span>'));
  assert(!phases.includes('toLocaleTimeString')); assert(!phases.includes(' est.'));
});
