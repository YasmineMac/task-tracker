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

function harness(detailsError = false, extended = false, quicklog = false) {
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
        unknown_count: 1, uncertainty_flags: ["quantity_unknown"], source: "reconstructed_csv_2026_08_25_to_2026_11_29" },
        ...(quicklog ? [{ session_start_date: "2035-02-17", known_uk_units: 0, unknown_count: 0,
          uncertainty_flags: [], source: "gpt_quicklog_v1" }] : []),
        ...(extended ? [{ session_start_date: "2035-02-16", known_uk_units: null, unknown_count: 0,
          uncertainty_flags: [], source: "chat_alcohol_202612_v1" }] : [])] }; } };
    }
    if (table === "alcohol_history_reconciled_sessions") {
      return { select(fields) {
        assert.doesNotMatch(fields, /private_session/); return this;
      }, eq(key, value) {
        assert.equal(key, "sync_code"); assert.equal(value, "scope");
        return extended ? { data: [{ session_start_date: "2035-02-16", min_units: 2, max_units: 5, flags: ["quantity_uncertain"] }] }
          : { error: { code: "PGRST205" } };
      } };
    }
    let update;
    if (table === "alcohol_history_drinks") {
      reads++;
      return {
        select(fields) { assert.match(fields, /estimated_uk_units/); return this; },
        eq(key, value) {
          assert.equal(key, "sync_code"); assert.equal(value, "scope");
          return this;
        },
        in(key, values) {
          assert.equal(key, "source_id");
          assert.deepEqual(Array.from(values), ["reconstructed_20260825_20261129_v1", "chat_alcohol_202612_v1", "gpt_quicklog_v1"]);
          return this;
        },
        order(column) {
          if (column === "session_start_date" || column === "source_id") return this;
          assert.equal(column, "source_row");
          return this;
        },
        range(start, end) {
          assert.equal(start, 0);
          assert.equal(end, 499);
          if (detailsError) return { error: { code: "fixture error" } };
          return { data: [...Array.from({ length: 93 }, (_, index) => ({
            source_id: "reconstructed_20260825_20261129_v1",
            source_row: index + 1, session_start_date: "2035-02-15",
            drink_name: "Fixture wine", drink_category: "wine",
            quantity: index === 0 ? null : "3.000", estimated_uk_units: index === 0 ? null : "5.400",
            uncertainty_flags: index === 0 ? ["quantity_unknown", "date_uncertain", "drink_recall_uncertain"] : [],
          })), ...(extended ? [
            { source_id: "chat_alcohol_202612_v1", source_row: 1, session_start_date: "2035-02-16", drink_name: "Fixture cocktail",
              drink_category: "cocktail", quantity: null, estimated_uk_units: null, uncertainty_flags: ["quantity_unknown"] },
            { source_id: "chat_alcohol_202612_v1", source_row: 1, session_start_date: "2035-02-15", quantity: 4 },
          ] : []), ...(quicklog ? ["2035-02-15", "2035-02-17"].map(date => ({
            source_id: "gpt_quicklog_v1", source_row: 1, session_start_date: date, drink_name: "Quick Log fixture",
            drink_category: "wine", quantity: 1, estimated_uk_units: "2.10", uncertainty_flags: ["serving_abv_estimated"],
            started_at: date + "T18:00:00Z",
          })) : [])] };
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
      if (id === "@/lib/alcoholQuicklog") return { quicklogSource: "gpt_quicklog_v1" };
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

test("multiple archive sources are returned only for their authoritative dates, with separate ranges", async () => {
  const app = harness(false, true);
  const cookie = (await app.post()).headers.get("set-cookie").split(";")[0];
  const response = await app.get(cookie);
  assert.equal(response.status, 200);
  const history = await response.json();
  assert.equal(history.drinks.length, 94);
  assert.equal(new Set(history.drinks.map(drink => drink.id)).size, 94);
  assert.deepEqual(history.totals[1].unitRange, { min: 2, max: 5 });
  assert.equal(history.totals[1].knownUnits, null);
  assert.equal(history.drinks.at(-1).quantity, null);
  assert.equal(JSON.stringify(history).includes("private_session"), false);
});

test("paired history includes timed Quick Log drinks and merges their units into archive and standalone days", async () => {
  const app = harness(false, false, true);
  const cookie = (await app.post()).headers.get("set-cookie").split(";")[0];
  const response = await app.get(cookie);
  assert.equal(response.status, 200);
  const history = await response.json();
  const drinks = history.drinks.filter(drink => drink.name === "Quick Log fixture");
  assert.deepEqual(drinks.map(drink => [drink.knownUnits, drink.startedAt]), [
    [2.1, "2035-02-15T18:00:00Z"], [2.1, "2035-02-17T18:00:00Z"],
  ]);
  assert.equal(history.totals[0].knownUnits, 8.6);
  assert.equal(history.totals[0].unknownCount, 1);
  assert.deepEqual(history.totals[0].uncertaintyFlags, ["quantity_unknown", "serving_abv_estimated"]);
  assert.equal(history.totals[1].knownUnits, 2.1);
  assert.equal(history.totals[1].quicklogOnly, true);
});
