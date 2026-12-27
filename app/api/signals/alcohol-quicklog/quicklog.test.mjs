import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const nodeRequire = createRequire(import.meta.url);
const __dirname = import.meta.dirname;

function harness() {
  const writes = [];
  const extractions = [];
  const db = {
    from(table) {
      return {
        upsert(rows, options) { writes.push({ table, rows, options }); return {}; },
        insert(rows) { writes.push({ table, rows }); return {}; },
      };
    },
  };
  const modules = new Map();
  function load(file) {
    if (modules.has(file)) return modules.get(file);
    const output = {};
    modules.set(file, output);
    const source = ts.transpileModule(readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const resolve = id => {
      if (id === "@/lib/supabaseServer") return { createSupabaseServerClient: () => db };
      if (id === "server-only") return {};
      if (id === "@/lib/pairedDeviceServer") return {
        PAIRED_DEVICE_COOKIE: "pair", PAIRED_DEVICE_TOKEN: /^valid-pair$/,
        validatePairedDevice: async () => ({ workspace: "test-workspace" }),
      };
      if (id === "ai") return {
        createGateway: () => () => "fixture-model", jsonSchema: schema => schema, Output: { object: schema => schema },
        generateText: async options => {
          extractions.push(options);
          return { output: {
            drinks: [
              { name: "Wine", category: "wine", quantity: null, serving_ml: null, abv: null,
                started_at: null, session_start_date: "2026-12-23" },
              { name: "Beer", category: "beer", quantity: 1, serving_ml: null, abv: null,
                started_at: "2026-12-24T00:40:00+04:00", session_start_date: "2026-12-24" },
            ],
            feelings: [{ session_start_date: "2026-12-23", text: "Tired" }],
          } };
        },
      };
      if (id.startsWith("@/lib/")) return load(path.resolve(__dirname, "../../../../", id.slice(2) + ".ts"));
      if (id.startsWith(".")) return load(path.resolve(path.dirname(file), id + ".ts"));
      return nodeRequire(id);
    };
    new Function("exports", "require", "process", source)(output, resolve, {
      env: { QUICKLOG_KEY: "test-action-key", ALCOHOL_HISTORY_SYNC_CODE: "test-workspace",
        ALCOHOL_HISTORY_APP_ORIGIN: "https://pineapple.test", AI_GATEWAY_API_KEY: "fixture-ai-key" },
    });
    return output;
  }
  return { ...load(path.join(__dirname, "route.ts")), ...load(path.join(__dirname, "today/route.ts")), writes, extractions,
    paste: load(path.resolve(__dirname, "../alcohol-paste/route.ts")).POST,
    model: load(path.resolve(__dirname, "../../../../lib/alcoholPaste.ts")),
  };
}

const request = (body, token) => new Request("https://pineapple.test", {
  method: "POST", body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
});
const drink = { name: "Wine", category: "wine", quantity: 2, started_at: "2026-07-02T22:00:00Z" };

test("Both endpoints reject missing or wrong credentials", async () => {
  const { POST, GET, writes } = harness();
  assert.equal((await POST(request([drink]))).status, 401);
  assert.equal((await POST(request([drink], "wrong"))).status, 401);
  assert.equal((await GET(new Request("https://pineapple.test"))).status, 401);
  assert.equal(writes.length, 0);
});

test("Dubai midnight, UK unit maths, and constraint-compatible insert-only writes", async () => {
  const { POST, writes } = harness();
  const response = await POST(request([drink, {
    ...drink, category: "beer", quantity: 0.5, serving_ml: 330, abv: 5,
  }], "test-action-key"));
  assert.equal(response.status, 201);
  assert.deepEqual((await response.json()).drinks.map(({ date, uk_units, estimated }) =>
    [date, uk_units, estimated]), [["2026-07-03", 4.2, true], ["2026-07-03", 0.83, false]]);
  assert.deepEqual(writes[0].options, { onConflict: "sync_code,session_start_date", ignoreDuplicates: true });
  assert.equal(writes[0].rows.length, 1);
  assert.deepEqual(writes[0].rows[0].uncertainty_flags, []);
  assert.equal(writes[1].table, "alcohol_history_drinks");
  assert.deepEqual(writes[1].rows.map(row => row.uncertainty_flags), [["serving_abv_estimated"], []]);
  assert.ok(writes[1].rows.every(row => row.sync_code === "test-workspace"));
});

test("An invalid entry rejects the whole batch before any write", async () => {
  const { POST, writes } = harness();
  for (const change of [{ category: "unknown" }, { quantity: 0 }, { abv: 101 },
    { started_at: "2026-02-30T10:00:00Z" }, { started_at: "2026-02-01T10:00:00" }]) {
    assert.equal((await POST(request([drink, { ...drink, ...change }], "test-action-key"))).status, 400);
  }
  assert.equal(writes.length, 0);
});

test("Authenticated requests are limited to thirty per rolling window", async () => {
  const { POST, writes } = harness();
  for (let count = 0; count < 30; count++) {
    assert.equal((await POST(request([], "test-action-key"))).status, 400);
  }
  assert.equal((await POST(request([drink], "test-action-key"))).status, 429);
  assert.equal(writes.length, 0);
});

test("feeling and note are acknowledged without being stored", async () => {
  const { POST, writes } = harness();
  const response = await POST(request([{ ...drink, note: "example", feeling: "example" }], "test-action-key"));
  assert.equal(response.status, 201);
  assert.deepEqual((await response.json()).ignored_fields, ["feeling", "note"]);
  for (const { rows } of writes) {
    assert.ok(rows.every(row => !Object.hasOwn(row, "feeling") && !Object.hasOwn(row, "note")));
  }
});

const { NextRequest } = nodeRequire("next/server");
function pasteRequest(body, { cookie = "pair=valid-pair", origin = "https://pineapple.test" } = {}) {
  return new NextRequest("https://pineapple.test/api/signals/alcohol-paste", {
    method: "POST", headers: { "Content-Type": "application/json", cookie, origin }, body: JSON.stringify(body),
  });
}

test("paste extraction requires pairing and app origin, and never writes", async () => {
  const { paste, writes, extractions } = harness();
  const body = { action: "extract", text: "Night of the 23rd to 24th, from 9pm until now. Some wine and a beer at 00:40. Tired." };
  assert.equal((await paste(pasteRequest(body, { cookie: "" }))).status, 401);
  assert.equal((await paste(pasteRequest(body, { origin: "https://other.test" }))).status, 403);
  assert.equal((await paste(pasteRequest({ ...body, text: "x".repeat(10_001) }))).status, 400);
  assert.equal(extractions.length, 0);
  const response = await paste(pasteRequest(body));
  assert.equal(response.status, 200);
  const preview = await response.json();
  assert.equal(preview.drinks[0].started_at, null);
  assert.equal(preview.drinks[0].quantity, null);
  assert.equal(preview.drinks[1].session_start_date, "2026-12-23");
  assert.equal(preview.feelings[0].text, "Tired");
  assert.equal(extractions[0].providerOptions.gateway.zeroDataRetention, true);
  assert.equal(writes.length, 0);
});

test("save uses the shared insert-only path and preserves unknown quantities without storing feelings", async () => {
  const { paste, writes, extractions } = harness();
  const response = await paste(pasteRequest({ action: "save", feelings: ["Fixture"], drinks: [{
    name: "Wine", category: "wine", quantity: null, started_at: "2026-12-24T05:59:00+04:00",
    session_start_date: "2026-12-24", feeling: "Fixture",
  }] }));
  assert.equal(response.status, 201);
  assert.equal(writes[0].options.ignoreDuplicates, true);
  const row = writes[1].rows[0];
  assert.equal(row.session_start_date, "2026-12-23");
  assert.equal(row.quantity, null);
  assert.equal(row.estimated_uk_units, null);
  assert.deepEqual(row.uncertainty_flags, ["quantity_unknown", "serving_abv_estimated"]);
  assert.equal(Object.hasOwn(row, "feeling"), false);
  assert.equal(extractions.length, 0);
});

test("Dubai cutoff and evening range follow the reference date, including year rollover", () => {
  const { model } = harness();
  assert.equal(model.dubaiSessionDate(new Date("2027-01-01T05:59:00+04:00")), "2026-12-31");
  assert.equal(model.dubaiSessionDate(new Date("2027-01-01T06:00:00+04:00")), "2027-01-01");
  assert.match(model.pasteClockContext(new Date("2027-01-01T01:20:00+04:00")), /2026-12-31T21:00\+04:00/);
  assert.match(model.pasteClockContext(new Date("2027-01-01T21:20:00+04:00")), /2027-01-01T21:00\+04:00/);
});

test("duplicate review compares names, Dubai nights and the inclusive 30-minute window", () => {
  const { model } = harness();
  const drink = model.normalizePasteDrink({ name: "Glass of white wine", category: "wine", quantity: 1,
    started_at: "2026-12-24T00:10:00+04:00" });
  assert.equal(model.possiblePasteDuplicate(drink, [{ name: "White wine", date: "2026-12-24", time: "2026-12-23T23:40:00+04:00" }]), true);
  assert.equal(model.possiblePasteDuplicate(drink, [{ name: "White wine", date: "2026-12-23", time: "2026-12-23T23:39:00+04:00" }]), false);
  assert.equal(model.possiblePasteDuplicate(drink, [{ name: "Red wine", date: "2026-12-23", time: null }]), false);
  assert.equal(model.possiblePasteDuplicate(drink, [{ name: "White wine", date: "2026-12-22", time: null }]), false);
});
