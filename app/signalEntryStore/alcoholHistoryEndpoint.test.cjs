const assert = require("node:assert/strict");
const test = require("node:test");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { NextRequest } = require("next/server");
const ts = require("typescript");

const appOrigin = "https://pineapple.test";
const endpoint = appOrigin + "/api/signals/alcohol-history";
const cookieName = "__Host-pineapple-alcohol-history";
const hash = (token) => createHash("sha256").update(token).digest("hex");
const token = "a".repeat(64);
const source = ts.transpileModule(readFileSync(require("node:path").join(__dirname, "../api/signals/alcohol-history/route.ts"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

const pairedSource = ts.transpileModule(readFileSync(require("node:path").join(__dirname, "../../lib/pairedDeviceServer.ts"), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const pairedDevice = {};
runInNewContext(pairedSource, { exports: pairedDevice, Date, require: (id) => id === "server-only" ? {} : require(id) });

function harness(detailsError = false) {
  const device = {
    id: "device", sync_code: "scope", pairing_hash: hash(token), paired_at: null,
    revoked_at: null, pairing_expires_at: new Date(Date.now() + 60000).toISOString(),
  };
  let reads = 0;
  const database = { from(table) {
    if (table === "alcohol_history_daily") {
      reads++;
      return { select() { return this; }, eq(key, value) {
        assert.equal(key, "sync_code"); assert.equal(value, "scope"); return this;
      }, order() { return { data: [{ session_start_date: "2035-02-15", known_uk_units: "6.500",
        unknown_count: 1, uncertainty_flags: ["quantity_unknown"] }] }; } };
    }
    let update;
    if (table === "alcohol_history_drinks") {
      reads++;
      return {
        select(fields) { assert.match(fields, /estimated_uk_units/); return this; },
        eq(key, value) {
          assert.equal(value, key === "sync_code" ? "scope" : "reconstructed_20260825_20261129_v1");
          return this;
        },
        order(column) {
          if (column === "session_start_date") return this;
          assert.equal(column, "source_row");
          if (detailsError) return { error: { code: "fixture error" } };
          return { data: Array.from({ length: 93 }, (_, index) => ({
            source_row: index + 1, session_start_date: "2035-02-15",
            drink_name: "Fixture wine", drink_category: "wine",
            quantity: index === 0 ? null : "3.000", estimated_uk_units: index === 0 ? null : "5.400",
            uncertainty_flags: index === 0 ? ["quantity_unknown", "date_uncertain", "drink_recall_uncertain"] : [],
          })) };
        },
      };
    }
    const filters = [];
    return {
      select() { return this; },
      update(value) { update = value; return this; },
      eq(key, value) { filters.push((row) => row[key] === value); return this; },
      is(key, value) { return this.eq(key, value); },
      gt(key, value) { filters.push((row) => row[key] > value); return this; },
      maybeSingle() {
        if (!filters.every((matches) => matches(device))) return { data: null };
        if (update) Object.assign(device, update);
        return { data: { id: device.id, sync_code: device.sync_code } };
      },
    };
  } };
  const route = {};
  runInNewContext(source, {
    exports: route, Date, TextDecoder, Uint8Array,
    process: { env: { ALCOHOL_HISTORY_SYNC_CODE: "scope", ALCOHOL_HISTORY_APP_ORIGIN: appOrigin } },
    require(id) {
      if (id === "@/lib/pairedDeviceServer") return pairedDevice;
      return id === "@/lib/supabaseServer" ? { createSupabaseServerClient: () => database } : require(id);
    },
  });
  const post = (origin = appOrigin, body = token) => route.POST(new NextRequest(endpoint, {
    method: "POST", body, headers: { origin, "Content-Type": "text/plain" },
  }));
  const get = (cookie) => route.GET(new NextRequest(endpoint, { headers: cookie ? { cookie } : {} }));
  return { post, get, device, reads: () => reads };
}

test("unpaired, forged and revoked devices cannot query alcohol history", async () => {
  const app = harness();
  for (const cookie of [undefined, cookieName + "=bad", cookieName + "=" + "b".repeat(64)]) {
    const response = await app.get(cookie);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal((await response.json()).totals, undefined);
  }
  assert.equal(app.reads(), 0);
  const paired = await app.post();
  const cookie = paired.headers.get("set-cookie").split(";")[0];
  assert.equal((await app.get(cookie)).status, 200);
  app.device.revoked_at = new Date().toISOString();
  assert.equal((await app.get(cookie)).status, 401);
  app.device.revoked_at = null;
  app.device.session_expires_at = new Date(0).toISOString();
  assert.equal((await app.get(cookie)).status, 401);
  assert.equal(app.reads(), 2);
});

test("pairing is same-origin, one-use, expiring and sets a persistent host-only cookie", async () => {
  const app = harness();
  assert.equal((await app.post("https://foreign.test")).status, 403);
  assert.equal((await app.post(appOrigin, "a".repeat(65))).status, 400);
  const results = await Promise.all([app.post(), app.post()]);
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 401]);
  const cookie = results.find((response) => response.ok).headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Secure/i);
  assert.match(cookie, /SameSite=strict/i);
  assert.match(cookie, /Path=\//i);
  assert.match(cookie, /Max-Age=15552000/i);
  assert.doesNotMatch(cookie, /Domain=/i);
  const data = await (await app.get(cookie.split(";")[0])).json();
  assert.deepEqual(data.totals, [{ date: "2035-02-15", knownUnits: 6.5, unknownCount: 1, uncertaintyFlags: ["quantity_unknown"] }]);
  const expired = harness();
  expired.device.pairing_expires_at = new Date(0).toISOString();
  assert.equal((await expired.post()).status, 401);
});


test("authorized device receives 93 date-only drinks alongside authoritative totals", async () => {
  const app = harness();
  const cookie = (await app.post()).headers.get("set-cookie").split(";")[0];
  const response = await app.get(cookie);
  const history = await response.json();
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(history.drinks.length, 93);
  assert.equal(history.totals[0].knownUnits, 6.5);
  assert.deepEqual(history.coverage, { detailsAvailable: true, detailedDates: ["2035-02-15"], exactLinksAvailable: false });
  assert.equal(history.drinks[1].quantity, 3);
  assert.equal(history.drinks[1].knownUnits, 5.4);
  assert.equal(history.drinks[0].quantity, null);
  assert.equal(history.drinks[0].knownUnits, null);
  assert.deepEqual(history.drinks[0].uncertaintyFlags, ["quantity_unknown", "date_uncertain", "drink_recall_uncertain"]);
  assert.equal(Object.keys(history.drinks[0]).some(key => /time|scope|source/i.test(key)), false);
});

test("drink lookup errors preserve authenticated daily totals with limited coverage", async () => {
  const app = harness(true);
  const cookie = (await app.post()).headers.get("set-cookie").split(";")[0];
  const response = await app.get(cookie);
  assert.equal(response.status, 200);
  const history = await response.json();
  assert.equal(history.totals[0].knownUnits, 6.5);
  assert.deepEqual(history.drinks, []);
  assert.equal(history.coverage.detailsAvailable, false);
});
