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
      if (id === "@/lib/alcoholQuicklog") return load(path.resolve(__dirname, "../../../../lib/alcoholQuicklog.ts"));
      if (id.startsWith(".")) return load(path.resolve(path.dirname(file), id + ".ts"));
      return nodeRequire(id);
    };
    new Function("exports", "require", "process", source)(output, resolve, {
      env: { QUICKLOG_KEY: "test-action-key", ALCOHOL_HISTORY_SYNC_CODE: "test-workspace" },
    });
    return output;
  }
  return { ...load(path.join(__dirname, "route.ts")), ...load(path.join(__dirname, "today/route.ts")), writes };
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
