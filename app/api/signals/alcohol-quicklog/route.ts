import { prepareQuicklog, quicklogSource } from "@/lib/alcoholQuicklog";
import { quicklogReply, withQuicklog } from "./handler";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withQuicklog(request, async (db, syncCode, now) => {
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      return quicklogReply({ error: "Expected application/json" }, 415);
    }
    const reader = request.body?.getReader();
    if (!reader) return quicklogReply({ error: "Invalid body" }, 400);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let payload = "", size = 0;
    let prepared: ReturnType<typeof prepareQuicklog>;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 16_384) {
          void reader.cancel();
          return quicklogReply({ error: "Body too large" }, 413);
        }
        payload += decoder.decode(value, { stream: true });
      }
      prepared = prepareQuicklog(JSON.parse(payload + decoder.decode()), now, syncCode);
    } catch (error) {
      return quicklogReply({ error: error instanceof SyntaxError || !(error instanceof Error) ? "Invalid JSON" : error.message }, 400);
    }

    const { rows, ignoredFields } = prepared;
    const dates = [...new Set(rows.map(row => row.session_start_date))];
    // PostgREST's ignoreDuplicates uses INSERT ... ON CONFLICT DO NOTHING.
    // A zero parent satisfies the foreign key without baking in a duplicate rollup.
    const parents = await db.from("alcohol_history_daily").upsert(dates.map(date => ({
      sync_code: syncCode, session_start_date: date, known_uk_units: 0, unknown_count: 0, uncertainty_flags: [], source: quicklogSource,
    })), { onConflict: "sync_code,session_start_date", ignoreDuplicates: true });
    if (parents.error) return quicklogReply({ error: "Could not prepare dates" }, 503);
    const saved = await db.from("alcohol_history_drinks").insert(rows);
    if (saved.error) return quicklogReply({ error: "Could not add drinks" }, 503);
    return quicklogReply({ ignored_fields: ignoredFields, drinks: rows.map(row => ({
      name: row.drink_name, category: row.drink_category, quantity: row.quantity,
      started_at: row.started_at, date: row.session_start_date, uk_units: row.estimated_uk_units,
      estimated: row.uncertainty_flags.length > 0,
    })) }, 201);
  });
}
