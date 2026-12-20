// Local-only browser QA: all API traffic is intercepted; fixtures are synthetic.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.SIGNALS_QA_URL || 'http://127.0.0.1:3014';
const output = path.resolve('docs/signals-2.0-review/screenshots');
const fixed = Date.parse('2026-12-20T14:23:00+01:00');
const stamp = (days, hour, minute = 0) => {
  const date = new Date(fixed); date.setDate(date.getDate() - days); date.setHours(hour, minute, 0, 123); return date.toISOString();
};
const dateOf = value => new Date(value).toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });
function fixtures() {
  const rows = [], alcohol = [];
  for (let day = 0; day < 35; day++) {
    rows.push({ id: randomUUID(), sync_code: 'YAS-TEST-001', entry_type: 'input', medication: 'Vyvanse', amount: 30, unit: 'mg', occurred_at: stamp(day, 9, 15), metadata: {} });
    for (const hour of day % 3 ? [10] : [10, 15]) if (Date.parse(stamp(day, hour, 30)) <= fixed) rows.push({ id: randomUUID(), sync_code: 'YAS-TEST-001', entry_type: 'input', medication: 'Coffee', amount: 65, unit: 'mg', occurred_at: stamp(day, hour, 30), metadata: { drinkType: 'cortado', drinkLabel: 'Cortado' } });
    if (day % 4 !== 3) rows.push({ id: randomUUID(), sync_code: 'YAS-TEST-001', entry_type: 'observation', feeling: 'State Map', occurred_at: stamp(day, 12, 10), metadata: { stateMap: { schema: 2, v: day % 2 ? -.3 : .5, a: day % 3 ? -.4 : .3, indicators: day % 2 ? ['headache'] : ['anxious', 'stressed'] } } });
    if (day % 7 === 2) alcohol.push({ id: randomUUID(), sync_code: 'YAS-TEST-001', signal_type: 'alcohol', drink_type: 'Wine', quantity: 1, alcohol_units: 1.5, started_at: stamp(day, 20), ended_at: null, feelings_symptoms: null });
  }
  rows.push({ id: randomUUID(), sync_code: 'YAS-TEST-001', entry_type: 'observation', feeling: 'Body', occurred_at: stamp(0, 11), metadata: { stateMap: { version: 2, position: null, body: ['Insomnia', 'Appetite', 'Elevated pulse / heart symptoms'], insomniaNight: '2026-12-19', appetite: 'low', pulseBpm: 104, food: 'Original note', previousNight: 'Original night' } } });
  return { rows, alcohol };
}
(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
  const results = [];
  try {
    if (process.env.SIGNALS_PROTOTYPE) {
      const reference = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await reference.goto('file://' + process.env.SIGNALS_PROTOTYPE);
      assert((await reference.locator('body').innerText()).includes('Signals'));
      await reference.screenshot({ path: path.join(output, 'reference-prototype.png') });
      await reference.close();
    }
    for (const width of [390, 1280]) {
      const { rows, alcohol } = fixtures(), errors = [], writes = [];
      const context = await browser.newContext({ viewport: { width, height: 844 }, timezoneId: 'Europe/Madrid', colorScheme: 'light' });
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(fixed));
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (url.hostname === 'signals-qa.invalid') {
          const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,HEAD,POST,PATCH,DELETE,OPTIONS', 'content-type': 'application/json' };
          if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
          const table = url.pathname.split('/').at(-1);
          let data = table === 'medication_entries' ? rows : table === 'signal_entries' ? alcohol : [];
          const matches = item => [...url.searchParams].every(([key, value]) => !value.startsWith('eq.') || String(item[key]) === value.slice(3));
          if (request.method() === 'POST' && table === 'medication_entries') {
            for (const row of [].concat(request.postDataJSON())) { writes.push(row); const index = rows.findIndex(item => item.id === row.id); if (index < 0) rows.push(row); else rows[index] = row; }
            data = rows.filter(item => [].concat(request.postDataJSON()).some(row => row.id === item.id));
          } else if (request.method() === 'DELETE' && table === 'medication_entries') {
            data = rows.filter(matches); for (const item of data) rows.splice(rows.indexOf(item), 1);
          } else data = data.filter(matches);
          data = data.slice().sort((a,b) => String(b.occurred_at ?? b.started_at ?? '').localeCompare(String(a.occurred_at ?? a.started_at ?? '')));
          const body = request.headers().accept?.includes('object+json') ? data[0] ?? null : data;
          return route.fulfill({ status: 200, headers: { ...headers, 'content-range': `0-${Math.max(0,data.length-1)}/${data.length}` }, body: JSON.stringify(body) });
        }
        if (url.origin === base && url.pathname.startsWith('/api/')) {
          if (url.pathname === '/api/signals/alcohol-history') return route.fulfill({ json: { totals: [], drinks: [], coverage: { detailsAvailable: true, detailedDates: [], exactLinksAvailable: false } } });
          return route.fulfill({ json: {} });
        }
        if (url.origin === base) return route.continue();
        return route.abort();
      });
      await page.goto(base + '/?tab=meds');
      await page.getByRole('heading', { name: 'Signals', exact: true }).waitFor();
      await page.waitForTimeout(700);
      const shot = async name => { await page.waitForTimeout(550); await page.screenshot({ path: path.join(output, `${width}-${name}.png`) }); assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width} ${name} overflow`); };
      await shot('dashboard');
      assert.equal(await page.locator('html').getAttribute('data-signals-theme'), 'light');
      const graph = page.getByRole('tablist', { name: 'Estimated level graph' });
      await graph.getByRole('tab', { name: 'Caffeine', exact: true }).click();
      await page.getByRole('group', { name: 'Graph span' }).getByRole('button', { name: '2 Days', exact: true }).click();
      await page.waitForTimeout(600);
      assert.equal(await graph.getByRole('tab', { name: 'Caffeine', exact: true }).getAttribute('aria-selected'),'true');
      assert(await page.getByRole('tabpanel', { name: 'Caffeine', exact: true }).getByText('Sleep threshold', { exact: true }).isVisible());
      await shot('caffeine-graph');
      await graph.getByRole('tab', { name: 'Vyvanse', exact: true }).click();
      await page.getByRole('group', { name: 'Graph span' }).getByRole('button', { name: '24h', exact: true }).click();
      await page.getByText('Today’s log', { exact: true }).click();
      await shot('todays-log');
      await page.getByText('Today’s log', { exact: true }).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.getByRole('button', { name: 'Vyvanse, logged today', exact: true }).click();
      await page.getByRole('button', { name: /Fluoxetine, / }).click();
      await shot('quick-log-selected');
      await page.getByRole('button', { name: 'Log time', exact: true }).click();
      const keypad = page.getByRole('dialog', { name: 'Log signals at time' });
      await keypad.getByRole('button', { name: 'Clear time' }).click();
      for (const digit of '1130') await keypad.getByRole('button', { name: `Digit ${digit}` }).click();
      await keypad.getByRole('button', { name: 'AM', exact: true }).click();
      await keypad.getByRole('button', { name: 'PM', exact: true }).click();
      assert(await keypad.getByRole('button', { name: 'Confirm', exact: true }).isDisabled());
      await keypad.getByRole('button', { name: 'AM', exact: true }).click();
      await shot('time-keypad');
      await keypad.getByRole('button', { name: 'Confirm', exact: true }).click();
      await page.waitForTimeout(400);
      const batch = writes.slice(-2); assert.equal(batch.length,2); assert.equal(batch[0].occurred_at,batch[1].occurred_at); assert.equal(new Set(batch.map(item => item.id)).size, 2);
      await page.getByRole('button', { name: 'Undo', exact: true }).click();
      await page.getByRole('status').filter({ hasText: 'Logging undone' }).waitFor();
      assert(batch.every(entry=>!rows.some(row=>row.id===entry.id)));
      await page.getByRole('button', { name: /Coffee, / }).click();
      const chooser = page.getByRole('dialog', { name: 'Choose coffee', exact: true });
      await chooser.getByRole('button', { name: 'Cortado', exact: true }).click();
      await shot('coffee-selector');
      await chooser.getByRole('button', { name: 'Confirm coffee', exact: true }).click();
      await page.getByRole('button', { name: /Coffee, / }).click();
      await page.getByRole('button', { name: 'Log state or body', exact: true }).click();
      const map = page.getByRole('dialog', { name: 'State Map', exact: true });
      const surface = map.getByRole('button', { name: /State map position/ });
      const box = await surface.boundingBox(); await page.mouse.click(box.x + box.width * .77, box.y + box.height * .3);
      const markerBefore = await map.locator('[data-state-marker]').getAttribute('style');
      await surface.focus(); await page.keyboard.press('ArrowRight');
      assert.notEqual(await map.locator('[data-state-marker]').getAttribute('style'), markerBefore);
      for (const name of ['Anxious','Stressed']) await map.getByRole('button', { name, exact: true }).click();
      assert.equal(await map.getByRole('button', { pressed: true }).count(),2);
      await shot('state-map');
      assert(await map.locator('canvas').evaluate(canvas => { const values = canvas.getContext('2d').getImageData(0,0,96,96).data; const colours = new Set(); for(let i=0;i<values.length;i+=64)colours.add(`${values[i]},${values[i+1]},${values[i+2]}`); return colours.size > 20; }));
      await map.getByRole('button', { name: 'Now', exact: true }).click();
      await page.getByRole('dialog', { name: 'State Map time' }).waitFor();
      await page.keyboard.press('Escape'); assert(await map.isVisible());
      await map.getByRole('button', { name: 'Save', exact: true }).click();
      await page.waitForTimeout(400);
      const saved = rows.find(item => item.id === writes.at(-1)?.id); assert(saved?.metadata?.stateMap?.schema === 2);
      await page.reload();
      await page.getByRole('heading', { name: 'Signals', exact: true }).waitFor();
      await page.getByRole('group', { name: 'Signals views' }).getByRole('button', { name: 'History', exact: true }).click();
      await shot('history');
      await page.getByRole('button').filter({ hasText: 'Insomnia' }).first().click();
      await page.getByRole('dialog', { name: 'Feelings detail' }).waitFor();
      await shot('legacy-detail');
      await page.keyboard.press('Escape');
      const recent = page.getByRole('button').filter({ hasText: /Positive|Motivated|Bright|engaged|Excited/ }).first();
      await recent.click();
      const detail = page.getByRole('dialog', { name: 'Feelings detail' });
      await shot('feelings-detail');
      await detail.getByRole('button', { name: 'Delete', exact: true }).click();
      await shot('delete-confirmation');
      const count = rows.length, inputIds = rows.filter(item => item.entry_type === 'input').map(item => item.id), alcoholBefore = JSON.stringify(alcohol);
      await detail.getByRole('button', { name: 'Delete entry', exact: true }).click();
      await detail.waitFor({ state: 'hidden' });
      assert.equal(rows.length,count-1); assert.deepEqual(rows.filter(item=>item.entry_type==='input').map(item=>item.id),inputIds); assert.equal(JSON.stringify(alcohol),alcoholBefore);
      await page.getByRole('status').getByRole('button', { name: 'Close', exact: true }).click();
      await page.getByRole('group', { name: 'Signals views' }).getByRole('button', { name: 'Tracker', exact: true }).click();
      const tracker = page.getByRole('group', { name: 'Tracker signal' });
      for (const [name, key] of [['Vyvanse','vyvanse'],['Fluoxetine','prozac'],['Creatine','creatine'],['Caffeine','caffeine'],['Alcohol','alcohol']]) {
        await tracker.getByRole('button', { name, exact: true }).click(); await shot(`tracker-${key}`);
        assert.equal(await tracker.getByRole('button', { name, exact: true }).getAttribute('aria-pressed'),'true');
        assert(await page.locator('[data-signals-page] button[data-date]').count());
      }
      await page.getByRole('group', { name: 'Signals views' }).getByRole('button', { name: 'Lab', exact: true }).click();
      for (const view of ['Focus','Rhythm','Weekly','Patterns']) { await page.getByRole('button', { name: view, exact: true }).click(); await shot(`lab-${view.toLowerCase()}`); }
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
      assert.equal(await page.locator('html').getAttribute('data-signals-theme'),'light');
      await page.getByRole('button', { name: 'Signals theme: Light. Switch to Dark', exact: true }).click();
      assert.equal(await page.locator('html').getAttribute('data-signals-theme'),'dark');
      await shot('lab-dark-reduced-motion');
      await page.getByRole('group', { name: 'Signals views' }).getByRole('button', { name: 'Dashboard', exact: true }).click();
      await shot('dashboard-dark');
      await page.reload();
      await page.getByRole('button', { name: 'Signals theme: Dark. Switch to Auto', exact: true }).waitFor();
      assert.equal(await page.locator('html').getAttribute('data-signals-theme'),'dark');
      await page.getByRole('button', { name: 'Signals theme: Dark. Switch to Auto', exact: true }).click();
      await page.emulateMedia({ colorScheme: 'light' });
      await page.waitForTimeout(50);
      assert.equal(await page.locator('html').getAttribute('data-signals-theme'),'light');
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForTimeout(50);
      assert.equal(await page.locator('html').getAttribute('data-signals-theme'),'dark');
      await page.getByRole('button', { name: 'Log state or body', exact: true }).click();
      const darkMap = page.getByRole('dialog', { name: 'State Map', exact: true });
      await darkMap.getByRole('button', { name: 'Anxious', exact: true }).click();
      assert.equal(await darkMap.locator('.bloom-one').first().evaluate(element=>getComputedStyle(element).transitionDuration),'0s');
      await shot('state-map-dark-reduced-motion');
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      results.push({ width, productionGraphTabs: true, productionTrackerFilters: 5, themePersistenceAndAuto: true, sharedTimestamp: true, stateMapSave: true, isolatedDeletion: true, overflow: false, runtimeErrors: errors });
      await context.close();
    }
    fs.writeFileSync(path.join(output, '..', 'browser-results.json'), JSON.stringify(results,null,2));
    console.log(JSON.stringify(results));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
