import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { quicklogSource } from "@/lib/alcoholQuicklog";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

import { hashDeviceToken, PAIRED_DEVICE_COOKIE, PAIRED_DEVICE_TOKEN, validatePairedDevice } from "@/lib/pairedDeviceServer";
const ARCHIVE_SOURCES = {
  reconstructed_20260825_20261129_v1: "reconstructed_csv_2026_08_25_to_2026_11_29",
  chat_alcohol_202612_v1: "chat_alcohol_202612_v1",
} as const;

const DEVICE_SECONDS = 180 * 24 * 60 * 60;

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(PAIRED_DEVICE_COOKIE)?.value ?? "";
  if (!PAIRED_DEVICE_TOKEN.test(token)) return reply({ error: "Device not paired" }, 401);

  const syncCode = process.env.ALCOHOL_HISTORY_SYNC_CODE;
  if (!syncCode) return reply({ error: "History unavailable" }, 503);

  try {
    const database = createSupabaseServerClient();
    const device = await validatePairedDevice(database, token, syncCode);
    if (!device) return reply({ error: "Device not paired" }, 401);

    const { data, error } = await database.from("alcohol_history_daily")
      .select("session_start_date,known_uk_units,unknown_count,uncertainty_flags,source")
      .eq("sync_code", syncCode)
      .order("session_start_date", { ascending: false });

    if (error) return reply({ error: "History unavailable" }, 503);
    const detailsQuery = database.from("alcohol_history_drinks")
      .select("source_id,source_row,session_start_date,drink_name,drink_category,quantity,estimated_uk_units,uncertainty_flags,started_at,timestamp_quality")
      .eq("sync_code", syncCode)
      .in("source_id", [...Object.keys(ARCHIVE_SOURCES), quicklogSource])
      .order("session_start_date", { ascending: false })
      .order("source_id", { ascending: true })
      .order("source_row", { ascending: true });
    const pageSize = 500;
    const detailRows: NonNullable<Awaited<typeof detailsQuery>["data"]> = [];
    let detailsAvailable = true;
    for (let offset = 0; ; offset += pageSize) {
      const page = await detailsQuery.range(offset, offset + pageSize - 1);
      if (page.error) {
        detailsAvailable = false;
        break;
      }
      detailRows.push(...page.data);
      if (page.data.length < pageSize) break;
    }

    const sessions = await database.from("alcohol_history_reconciled_sessions")
      .select("session_start_date,min_units,max_units,flags")
      .eq("sync_code", syncCode);
    // The additive migration can be installed independently of this read path.
    if (sessions.error && !["42P01", "PGRST205"].includes(sessions.error.code)) {
      return reply({ error: "History unavailable" }, 503);
    }
    const sessionByDate = new Map((sessions.data ?? []).map((row) => [row.session_start_date, row]));
    const archiveDates = new Map(data.map((row) => [row.session_start_date, row.source]));
    const quicklogByDate = new Map<string, { units: number; knownCount: number; unknown: number; flags: Set<string> }>();
    const drinks = [];
    for (const row of detailsAvailable ? detailRows : []) {
      const source = archiveDates.get(row.session_start_date);
      const quicklog = row.source_id === quicklogSource;
      if (!source || (!quicklog && source !== ARCHIVE_SOURCES[row.source_id as keyof typeof ARCHIVE_SOURCES])) continue;
      const knownUnits = row.estimated_uk_units === null ? null : Number(row.estimated_uk_units);
      if (quicklog) {
        const total = quicklogByDate.get(row.session_start_date) ?? { units: 0, knownCount: 0, unknown: 0, flags: new Set<string>() };
        if (knownUnits === null) total.unknown++;
        else { total.units += knownUnits; total.knownCount++; }
        for (const flag of row.uncertainty_flags ?? []) total.flags.add(flag);
        quicklogByDate.set(row.session_start_date, total);
      }
      drinks.push({
        id: `${row.source_id}:${row.session_start_date}:${row.source_row}`,
        date: row.session_start_date,
        name: row.drink_name,
        category: row.drink_category,
        quantity: row.quantity === null ? null : Number(row.quantity),
        knownUnits,
        uncertaintyFlags: row.uncertainty_flags,
        ...(quicklog && row.started_at ? { startedAt: row.started_at } : {}),
        ...(row.started_at && ["estimated", "verified"].includes(row.timestamp_quality)
          ? { orbitTime: row.started_at, timestampQuality: row.timestamp_quality } : {}),
      });
    }

    return reply({
      totals: data.filter(row => row.source !== quicklogSource || quicklogByDate.has(row.session_start_date)).map((row) => {
        const added = quicklogByDate.get(row.session_start_date);
        const known = row.source === quicklogSource ? null : row.known_uk_units;
        const session = row.source === ARCHIVE_SOURCES.chat_alcohol_202612_v1 ? sessionByDate.get(row.session_start_date) : undefined;
        return {
          date: row.session_start_date,
          knownUnits: known === null && !added?.knownCount
            ? null : Number((Number(known ?? 0) + (added?.units ?? 0)).toFixed(6)),
          unknownCount: row.unknown_count + (added?.unknown ?? 0),
          ...(row.source === quicklogSource ? { quicklogOnly: true } : {}),
          uncertaintyFlags: [...new Set([...(row.uncertainty_flags ?? []), ...(session?.flags ?? []), ...(added?.flags ?? [])])],
          ...(session?.min_units != null && session.max_units != null
            ? { unitRange: { min: Number(session.min_units), max: Number(session.max_units) } } : {}),
        };
      }),
      drinks,
      coverage: {
        detailsAvailable,
        detailedDates: [...new Set(drinks.map(({ date }) => date))],
        exactLinksAvailable: false,
      },
    });
  } catch {
    return reply({ error: "History unavailable" }, 503);
  }
}

export async function POST(request: NextRequest) {
  const origin = process.env.ALCOHOL_HISTORY_APP_ORIGIN;
  const syncCode = process.env.ALCOHOL_HISTORY_SYNC_CODE;
  if (!origin || !syncCode) return reply({ error: "Pairing unavailable" }, 503);
  if (request.headers.get("origin") !== origin) return reply({ error: "Origin rejected" }, 403);
  if (request.headers.get("content-type") !== "text/plain") return reply({ error: "Invalid pairing link" }, 400);

  // Read at most the size of one hex token. Reject larger requests before parsing.
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Invalid pairing link" }, 400);
  const bytes = new Uint8Array(64);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > bytes.length) {
        void reader.cancel();
        return reply({ error: "Invalid pairing link" }, 400);
      }
      bytes.set(value, length);
      length += value.length;
    }
  } catch {
    return reply({ error: "Invalid pairing link" }, 400);
  }
  const pairingToken = new TextDecoder().decode(bytes.subarray(0, length));
  if (!PAIRED_DEVICE_TOKEN.test(pairingToken)) return reply({ error: "Invalid pairing link" }, 400);

  const sessionToken = randomBytes(32).toString("hex");
  const now = new Date();
  try {
    const database = createSupabaseServerClient();
    // The guarded update consumes the token and creates its session atomically.
    const { data, error } = await database.from("alcohol_history_devices")
      .update({
        paired_at: now.toISOString(),
        session_hash: hashDeviceToken(sessionToken),
        session_expires_at: new Date(now.getTime() + DEVICE_SECONDS * 1000).toISOString(),
      })
      .eq("sync_code", syncCode)
      .eq("pairing_hash", hashDeviceToken(pairingToken))
      .is("paired_at", null)
      .is("revoked_at", null)
      .gt("pairing_expires_at", now.toISOString())
      .select("id")
      .maybeSingle();

    if (error) return reply({ error: "Pairing unavailable" }, 503);
    if (!data) return reply({ error: "Pairing link expired, revoked or already used" }, 401);

    const response = reply({ paired: true });
    response.cookies.set(PAIRED_DEVICE_COOKIE, sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: DEVICE_SECONDS,
    });
    return response;
  } catch {
    return reply({ error: "Pairing unavailable" }, 503);
  }
}
