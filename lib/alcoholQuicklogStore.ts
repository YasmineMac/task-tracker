import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { quicklogSource } from "./alcoholQuicklog";

type QuicklogRow = {
  sync_code: string;
  session_start_date: string;
  source_id: string;
  source_row: number;
  drink_category: string;
  drink_name: string;
  quantity: number | null;
  estimated_serving_ml: number;
  estimated_abv_percent: number;
  estimated_uk_units: number | null;
  session_timezone: string;
  started_at: string | null;
  timestamp_quality: string;
  uncertainty_flags: string[];
};

export async function insertQuicklogDrinks(db: SupabaseClient, rows: QuicklogRow[]) {
  const parents = [...new Map(rows.map(row => [row.session_start_date, {
    sync_code: row.sync_code, session_start_date: row.session_start_date,
    known_uk_units: 0, unknown_count: 0, uncertainty_flags: [], source: quicklogSource,
  }])).values()];
  // Keep existing daily parents intact. The history endpoint rolls up drinks on read.
  const created = await db.from("alcohol_history_daily").upsert(parents, {
    onConflict: "sync_code,session_start_date", ignoreDuplicates: true,
  });
  if (created.error) return "Could not prepare dates";
  const saved = await db.from("alcohol_history_drinks").insert(rows);
  return saved.error ? "Could not add drinks" : null;
}
