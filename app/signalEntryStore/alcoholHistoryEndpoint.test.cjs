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

function harness() {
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
        return { data: { id: device.id } };
      },
    };
  } };
  const route = {};
  runInNewContext(source, {
    exports: route, Date, TextDecoder, Uint8Array,
    process: { env: { ALCOHOL_HISTORY_SYNC_CODE: "scope", ALCOHOL_HISTORY_APP_ORIGIN: appOrigin } },
    require(id) {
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
  assert.equal(app.reads(), 1);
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
