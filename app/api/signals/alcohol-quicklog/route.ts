import { insertQuicklogDrinks } from "@/lib/alcoholQuicklogStore";
import { prepareQuicklog } from "@/lib/alcoholQuicklog";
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
    const error = await insertQuicklogDrinks(db, rows);
    if (error) return quicklogReply({ error }, 503);
    return quicklogReply({ ignored_fields: ignoredFields, drinks: rows.map(row => ({
      name: row.drink_name, category: row.drink_category, quantity: row.quantity,
      started_at: row.started_at, date: row.session_start_date, uk_units: row.estimated_uk_units,
      estimated: row.uncertainty_flags.length > 0,
    })) }, 201);
  });
}
