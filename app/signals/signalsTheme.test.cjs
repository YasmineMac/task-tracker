const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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
