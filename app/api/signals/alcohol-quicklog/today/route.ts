import { quicklogDate, quicklogSource, roundUnits } from "@/lib/alcoholQuicklog";
import { quicklogReply, withQuicklog } from "../handler";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withQuicklog(request, async (db, syncCode, now) => {
    const date = quicklogDate(now);
    const [daily, details] = await Promise.all([
      db.from("alcohol_history_daily").select("known_uk_units,unknown_count,source")
        .eq("sync_code", syncCode).eq("session_start_date", date).maybeSingle(),
      db.from("alcohol_history_drinks")
        .select("drink_name,drink_category,quantity,started_at,estimated_uk_units,source_id,uncertainty_flags")
        .eq("sync_code", syncCode).eq("session_start_date", date)
        .order("started_at", { ascending: true }).order("source_id").order("source_row").limit(1001),
    ]);
    if (daily.error || details.error || details.data.length > 1000) return quicklogReply({ error: "Could not read today's drinks" }, 503);
    const sources: Record<string, string> = {
      reconstructed_csv_2026_08_25_to_2026_11_29: "reconstructed_20260825_20261129_v1",
      chat_alcohol_202612_v1: "chat_alcohol_202612_v1",
    };
    const rows = details.data.filter(row => row.source_id === quicklogSource ||
      row.source_id === sources[daily.data?.source ?? ""]);
    const added = rows.filter(row => row.source_id === quicklogSource)
      .reduce((sum, row) => sum + Number(row.estimated_uk_units ?? 0), 0);
    const known = roundUnits(Number(daily.data?.known_uk_units ?? 0) + added);
    const unknown = Boolean(daily.data && (daily.data.known_uk_units === null || daily.data.unknown_count > 0)) ||
      rows.some(row => row.source_id === quicklogSource && row.estimated_uk_units === null);
    return quicklogReply({ date, timezone: "Asia/Dubai", total_units: unknown ? null : known, known_units: known,
      drinks: rows.map(row => ({
        name: row.drink_name, category: row.drink_category, quantity: row.quantity, started_at: row.started_at,
        uk_units: row.estimated_uk_units, estimated: row.uncertainty_flags?.includes("serving_abv_estimated") ?? false,
      })) });
  });
}
