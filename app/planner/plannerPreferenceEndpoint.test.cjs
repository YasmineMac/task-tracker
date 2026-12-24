const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");
const { NextRequest } = require("next/server");

function load(path, imports = {}, env = {}) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(resolve(__dirname, path), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  runInNewContext(code, {
    exports, Date, TextDecoder, TextEncoder, AbortSignal,
    process: { env },
    require: (id) => Object.hasOwn(imports, id) ? imports[id] : require(id),
  });
  return exports;
}

const semantics = load("./plannerSemantics.ts", { "./importedCategoryRules": load("importedCategoryRules.ts"), "../appearance/logo": load("../appearance/logo.ts") });
const validation = load("./plannerPreferenceValidation.ts", { "./plannerSemantics": semantics, "../appearance/logo": load("../appearance/logo.ts") });
const devices = load("../../lib/pairedDeviceServer.ts", { "server-only": {} });
const origin = "https://pineapple.test";
const first = "a".repeat(64), second = "b".repeat(64), foreign = "c".repeat(64);
const uuid = "e0000000-0000-4000-8000-000000000001";
const hidden = 'hidden:["google","school@example.org","series:2024-01-26"]';
const example = { kind: "hidden", label: "Café", date: "2024-02-29" };

function fixture({ legacy = false } = {}) {
  const devicesByWorkspace = [first, second, foreign].map((token) => ({
    id: token[0], sync_code: token === foreign ? "other" : "fixture-one",
    session_hash: devices.hashDeviceToken(token), revoked_at: null,
    session_expires_at: new Date(Date.now() + 60_000).toISOString(),
  }));
  const records = {};
  const calls = [];
  let rpcError = false;
  const database = {
    from(table) {
      assert.equal(table, "alcohol_history_devices");
      const filters = [];
      return {
        select() { return this; },
        eq(key, value) { filters.push((row) => row[key] === value); return this; },
        is(key, value) { return this.eq(key, value); },
        gt(key, value) { filters.push((row) => row[key] > value); return this; },
        maybeSingle() { return { data: devicesByWorkspace.find((row) => filters.every((filter) => filter(row))) }; },
      };
    },
    rpc(name, args) {
      calls.push(name);
      assert.equal(args.workspace_code, "fixture-one");
      if (rpcError) return { error: { message: "unexpected private error" } };
      if (name === "read_planner_preferences") return { data: records };
      assert.equal(name, "write_planner_preference");
      if (legacy && /^(brand|alias):/.test(args.preference_key)) return { data: false };
      if (args.preference_value === null) delete records[args.preference_key];
      else records[args.preference_key] = args.preference_value;
      return { data: true };
    },
  };
  const planner = load("../api/planner/preferences/route.ts", {
    "@/lib/supabaseServer": { createSupabaseServerClient: () => database },
    "@/lib/pairedDeviceServer": devices,
    "@/app/planner/plannerPreferenceValidation": validation,
  }, { ALCOHOL_HISTORY_SYNC_CODE: "fixture-one", ALCOHOL_HISTORY_APP_ORIGIN: origin });
  function request(method, token, body, requestOrigin = origin) {
    const headers = { origin: requestOrigin, "Content-Type": "application/json" };
    if (token) headers.cookie = devices.PAIRED_DEVICE_COOKIE + "=" + token;
    const url = origin + "/api/planner/preferences?workspace_code=other";
    return planner[method](new NextRequest(url, { method, headers, body: JSON.stringify(body) }));
  }
  return { request, devicesByWorkspace, calls, fail: () => { rpcError = true; } };
}

test("unpaired, forged, expired, revoked and foreign-workspace devices never reach Planner RPC", async () => {
  const app = fixture();
  for (const token of [null, "invalid", "d".repeat(64), foreign]) {
    const result = await app.request("GET", token);
    assert.equal(result.status, 401);
    assert.equal(result.headers.get("cache-control"), "private, no-store");
    assert.equal(result.headers.get("vary"), "Cookie");
  }
  app.devicesByWorkspace[0].revoked_at = new Date().toISOString();
  assert.equal((await app.request("GET", first)).status, 401);
  app.devicesByWorkspace[1].session_expires_at = new Date(0).toISOString();
  assert.equal((await app.request("PUT", second, { key: hidden, value: example })).status, 401);
  assert.deepEqual(app.calls, []);
});

test("paired devices share preferences and restoration; writes reject foreign origins and untrusted fields", async () => {
  const app = fixture();
  const valid = { key: hidden, value: example };
  assert.equal((await app.request("PUT", first, valid, "https://foreign.test")).status, 403);
  assert.equal((await app.request("PUT", first, { ...valid, workspace_code: "other" })).status, 400);
  assert.equal((await app.request("PUT", first, { ...valid, value: { ...example, date: "2023-02-29" } })).status, 400);
  assert.equal((await app.request("PUT", first, { ...valid, value: { ...example, label: "x".repeat(14000) } })).status, 400);
  assert.deepEqual(app.calls, []);
  assert.deepEqual(await (await app.request("PUT", first, valid)).json(), { saved: true });
  assert.deepEqual(await (await app.request("GET", second)).json(), { preferences: { [hidden]: example } });
  assert.equal((await app.request("PUT", second, { key: hidden, value: null })).status, 200);
  assert.deepEqual(await (await app.request("GET", first)).json(), { preferences: {} });
  app.fail();
  const failed = await app.request("PUT", first, valid);
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { error: "Planner preferences unavailable" });
});

test("normalised titles and occurrence keys retain accents, punctuation and date semantics", () => {
  const rule = { kind: "title", label: "Café & Résumé — 2!", classification: { category: "career", type: "work" }, effectiveAfter: 1 };
  const key = "title:" + semantics.normalizePlannerTitle(rule.label);
  assert.equal(key, "title:cafe and resume 2");
  assert.ok(validation.parsePlannerPreferenceWrite({ key, value: rule }));
  assert.equal(validation.parsePlannerPreferenceWrite({ key: "title:Café & Résumé — 2!", value: rule }), null);
  const event = { kind: "event", label: "Lecture", classification: { category: "university", type: "class" } };
  for (const [date, accepted] of [["2024-02-29", true], ["2023-02-29", false], ["2024-2-29", false]]) {
    assert.equal(Boolean(validation.parsePlannerPreferenceWrite({ key: "event:" + JSON.stringify(["local", uuid, date]), value: event })), accepted);
  }
  assert.ok(validation.parsePlannerPreferenceWrite({ key: hidden, value: example }));
});

test("new preference forms accept bounded logo settings and scoped Google aliases", () => {
  const logos = load("../appearance/logo.ts");
  const { parsePlannerPreferenceWrite } = validation;
  assert.ok(parsePlannerPreferenceWrite({ key: logos.logoKey, value: { kind: "brand", label: "Fixture", config: logos.defaultLogo } }));
  assert.equal(parsePlannerPreferenceWrite({ key: logos.logoKey, value: { kind: "brand", label: "Fixture", config: { ...logos.defaultLogo, fixed: 99 } } }), null);
  assert.ok(parsePlannerPreferenceWrite({ key: 'alias:["google","fixture-calendar","fixture-event"]', value: { kind: "alias", label: "Fixture title" } }));
  assert.equal(parsePlannerPreferenceWrite({ key: 'alias:["google","fixture-calendar","fixture-event"]', value: { kind: "alias", label: "Fixture title", workspace: "foreign" } }), null);
});

test("the pre-migration schema gracefully declines extended preferences", async () => {
  const app = fixture({ legacy: true });
  const { defaultLogo, logoKey } = load("../appearance/logo.ts");
  const reply = await app.request("PUT", first, { key: logoKey, value: { kind: "brand", label: "Fixture", config: defaultLogo } });
  assert.equal(reply.status, 200);
  assert.deepEqual(await reply.json(), { saved: false });
  assert.deepEqual(await (await app.request("GET", first)).json(), { preferences: {} });
});
