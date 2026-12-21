const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

function load(file, globals = {}) {
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(join(__dirname, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, URLSearchParams, Response, ...globals });
  return exports;
}

function fixture({ refreshFailure, eventFailure, empty = false } = {}) {
  const calls = { refresh: 0, eventRequests: 0, writes: [], diagnostics: [] };
  let token = "initial-fixture-token";
  const db = {
    from(table) {
      const chain = {
        select: () => chain, eq: () => chain, order: () => chain, neq: () => chain,
        or: () => chain, not: () => chain, single() { this.singleRow = true; return chain; },
        upsert(payload, options) { calls.writes.push({ table, payload, options }); return chain; },
        update(payload) { calls.writes.push({ table, payload }); return chain; },
        then(resolve) {
          if (table === "google_calendar_connections" && !chain.singleRow) return resolve({ data: [] });
          if (table === "google_calendar_connections") return resolve({
            data: {
              id: "shared", encrypted_access_token: token,
              encrypted_refresh_token: "refresh-fixture", expires_at: "2099-01-01",
            },
          });
          if (table === "google_calendars") return resolve({
            data: [1, 2, 3, 4].map(id => ({ id, connection_id: "shared", google_calendar_id: `private-fixture-${id}`, selected: true })),
          });
          return resolve({});
        },
      };
      return chain;
    },
  };
  const server = load("googleCalendarServer.ts", {
    require(id) {
      if (id === "@/lib/supabaseServer") return { createSupabaseServerClient: () => db };
      if (id === "./googleTokenCrypto") return { decryptGoogleToken: value => value, encryptGoogleToken: value => value };
      if (id === "../calendarEventStore/calendarEventTypes") return { isCalendarEventType: () => false };
      return {};
    },
    process: { env: { GOOGLE_CLIENT_ID: "fixture", GOOGLE_CLIENT_SECRET: "fixture", GOOGLE_REDIRECT_URI: "https://example.test" } },
    console: { error: (...args) => calls.diagnostics.push(args) },
    async fetch(url, options) {
      if (url.includes("oauth2")) {
        calls.refresh += 1;
        if (refreshFailure) return Response.json({ error: refreshFailure, error_description: "private fixture" }, { status: 400 });
        token = "new-fixture-token";
        return Response.json({ access_token: token, expires_in: 3600 });
      }
      calls.eventRequests += 1;
      if (options.headers.authorization.includes("initial-fixture-token")) return Response.json({}, { status: 401 });
      if (eventFailure) return Response.json({ error: { message: "private fixture", errors: [{ reason: eventFailure }] } }, { status: 403 });
      return Response.json({ items: empty ? [] : [{ id: "stable", start: { date: "2026-12-21" }, end: { date: "2026-12-22" } }] });
    },
  });
  return { run: () => server.syncSelectedGoogleCalendarEvents("fixture"), calls };
}

test("a rejected cached token refreshes once and all four calendars retain stable upsert identities", async () => {
  const { run, calls } = fixture();
  const result = await run();
  assert.deepEqual({ ...result, failures: [...result.failures] }, { synced: 4, completed: 4, errors: 0, failures: [] });
  assert.equal(calls.refresh, 1);
  assert.equal(calls.eventRequests, 5);
  const upserts = calls.writes.filter(write => write.options);
  assert.equal(upserts.length, 4);
  assert(upserts.every(write => write.table === "google_calendar_events" &&
    write.options.onConflict === "connection_id,google_calendar_id,google_instance_id" &&
    write.payload[0].google_instance_id === "stable" && write.payload[0].end_date === "2026-12-21"));
  assert(calls.writes.every(write => write.table !== "calendar_events"));
});

test("revoked refresh stops all calendar writes and reports authentication without leaking provider text", async () => {
  const { run, calls } = fixture({ refreshFailure: "invalid_grant" });
  const result = await run();
  assert.equal(result.completed, 0);
  assert.equal(result.errors, 4);
  assert(result.failures.every(failure => failure.reason === "authentication"));
  assert.equal(calls.refresh, 1);
  assert.equal(calls.writes.length, 0);
  assert.doesNotMatch(JSON.stringify(calls.diagnostics), /private|fixture-token/i);
  assert.match(load("googleSyncResult.ts").googleSyncMessage(result), /failed for all 4.*Reconnect/);
});

test("permission errors and rate limits are distinguished from a successful zero-event sync", async () => {
  const { googleSyncMessage } = load("googleSyncResult.ts");
  for (const [eventFailure, expected] of [["forbidden", "permission"], ["rateLimitExceeded", "temporary"]]) {
    const { run, calls } = fixture({ eventFailure });
    const result = await run();
    assert.equal(result.completed, 0);
    assert(result.failures.every(failure => failure.reason === expected));
    assert(calls.writes.every(write => write.table !== "google_calendar_events"));
  }
  const result = await fixture({ empty: true }).run();
  assert.equal(result.completed, 4);
  assert.equal(result.synced, 0);
  assert.match(googleSyncMessage(result), /successfully with no events/);
});
