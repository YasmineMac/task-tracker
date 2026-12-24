// Run with an isolated PGlite install: PGLITE_MODULE=/path/to/@electric-sql/pglite node --test scripts/alcohol-reconciliation.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const modulePath = process.env.PGLITE_MODULE;

test("operator dry run, private batch, replay and conflict rollback", { skip: !modulePath }, async () => {
  const { PGlite } = require(modulePath);
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create table public.alcohol_history_daily (
        sync_code text, session_start_date date, known_uk_units numeric,
        unknown_count integer not null check (unknown_count >= 0 and (known_uk_units is not null or unknown_count > 0)),
        uncertainty_flags text[] not null check (uncertainty_flags <@ array['quantity_unknown','date_uncertain','drink_recall_uncertain']::text[]),
        source text,
        primary key (sync_code, session_start_date)
      );
      create table public.alcohol_history_drinks (
        sync_code text, session_start_date date, source_id text, source_row integer,
        drink_category text check (drink_category in ('wine','cocktail')),
        drink_name text, quantity numeric, estimated_uk_units numeric,
        session_timezone text, started_at timestamptz, ended_at timestamptz,
        estimated_serving_ml numeric, estimated_abv_percent numeric,
        timestamp_quality text, uncertainty_flags text[],
        primary key (sync_code, session_start_date, source_id, source_row),
        foreign key (sync_code, session_start_date) references public.alcohol_history_daily
      );
      create table public.signal_entries (
        sync_code text, signal_type text, started_at timestamptz, ended_at timestamptz, feelings_symptoms jsonb
      );
      insert into public.alcohol_history_daily values ('fixture', '2035-01-31', 3, 0, '{}', 'reconstructed');
    `);
    await db.exec(readFileSync(new URL("../supabase/migrations/20261223000000_prepare_alcohol_history_reconciliation.sql", import.meta.url), "utf8"));
    const numeric = { date: "2035-02-06", known_units: 2.25, unknown_count: 0, flags: [],
      private: { local_start: "2035-02-06T23:00", local_end: "2035-02-07T01:00" },
      drinks: [{ name: "Fixture wine", category: "wine", quantity: 1, units: 2.25, flags: ["serving_abv_estimated"] }] };
    const ranged = { date: "2035-02-07", known_units: null, min_units: 1, max_units: 4, unknown_count: 1, flags: ["quantity_uncertain"],
      private: { local_start: "2035-02-07T23:00", marker: "private fixture" },
      drinks: [{ name: "Fixture cocktail", category: "cocktail", quantity: null, units: null, flags: ["quantity_unknown"] }] };
    const batch = [numeric, ranged];
    const reconcile = async (payload, apply) => (await db.query(
      "select * from public.reconcile_alcohol_history('fixture', $1::jsonb, $2)", [JSON.stringify(payload), apply],
    )).rows;

    const counts = async () => (await db.query(`select
      (select count(*)::int from alcohol_history_daily) as days,
      (select count(*)::int from alcohol_history_drinks) as drinks,
      (select count(*)::int from alcohol_history_reconciled_sessions) as sessions`)).rows[0];
    assert.deepEqual((await reconcile(batch, false)).map(row => row.disposition), ["insert", "insert"]);
    assert.deepEqual(await counts(), { days: 1, drinks: 0, sessions: 0 });
    await db.exec("insert into public.signal_entries values ('fixture','alcohol','2035-02-07T00:30Z',null,null)");
    assert.deepEqual((await reconcile(batch, false)).map(row => row.disposition), ["conflict", "conflict"]);
    await assert.rejects(reconcile(batch, true), /Reconciliation blocked/);
    assert.deepEqual(await counts(), { days: 1, drinks: 0, sessions: 0 });
    await db.exec("delete from public.signal_entries");

    await assert.rejects(reconcile([numeric, { ...ranged, drinks: [{ ...ranged.drinks[0], category: "invalid" }] }], true));
    assert.deepEqual(await counts(), { days: 1, drinks: 0, sessions: 0 });
    await assert.rejects(reconcile([{ ...numeric, date: "2035-02-08" }], true), /Invalid session fields/);
    await assert.rejects(reconcile([{ ...ranged, unknown_count: 0 }], false), /Invalid session fields/);
    await reconcile(batch, true);
    assert.deepEqual((await db.query(`select known_uk_units, unknown_count, uncertainty_flags
      from alcohol_history_daily where source = 'chat_alcohol_202612_v1' order by session_start_date`)).rows, [
      { known_uk_units: "2.25", unknown_count: 0, uncertainty_flags: [] },
      { known_uk_units: null, unknown_count: 1, uncertainty_flags: ["quantity_unknown", "drink_recall_uncertain"] },
    ]);
    assert.deepEqual((await db.query("select uncertainty_flags from alcohol_history_drinks where quantity = 1")).rows[0].uncertainty_flags,
      ["serving_abv_estimated"]);
    assert.deepEqual(await counts(), { days: 3, drinks: 2, sessions: 2 });
    assert.deepEqual((await reconcile(batch, true)).map(row => row.disposition), ["unchanged", "unchanged"]);
    assert.equal((await db.query("select known_uk_units from alcohol_history_daily where source = 'reconstructed'")).rows[0].known_uk_units, "3");
    assert.equal((await db.query("select known_uk_units from alcohol_history_daily where session_start_date = '2035-02-07'")).rows[0].known_uk_units, null);

    const permissions = (await db.query(`select
      has_function_privilege('anon','public.reconcile_alcohol_history(text,jsonb,boolean)','EXECUTE') as anon_import,
      has_function_privilege('service_role','public.reconcile_alcohol_history(text,jsonb,boolean)','EXECUTE') as server_import,
      has_table_privilege('authenticated','public.alcohol_history_reconciled_sessions','SELECT') as browser_read,
      has_column_privilege('service_role','public.alcohol_history_reconciled_sessions','min_units','SELECT') as server_ranges,
      has_column_privilege('service_role','public.alcohol_history_reconciled_sessions','private_session','SELECT') as server_private`)).rows[0];
    assert.deepEqual(permissions, { anon_import: false, server_import: false, browser_read: false, server_ranges: true, server_private: false });
    await db.exec("update public.alcohol_history_drinks set drink_name = 'Fixture manual edit' where session_start_date = '2035-02-06'");
    assert.deepEqual((await reconcile(batch, false)).map(row => row.disposition), ["conflict", "unchanged"]);
    await assert.rejects(reconcile(batch, true), /Reconciliation blocked/);
  } finally { await db.close(); }
});
