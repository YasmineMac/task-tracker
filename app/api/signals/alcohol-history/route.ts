import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

const COOKIE_NAME = "__Host-pineapple-alcohol-history";
const DEVICE_SECONDS = 180 * 24 * 60 * 60;
const TOKEN_PATTERN = /^[0-9a-f]{64}$/;

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(COOKIE_NAME)?.value ?? "";
  if (!TOKEN_PATTERN.test(token)) return reply({ error: "Device not paired" }, 401);

  const syncCode = process.env.ALCOHOL_HISTORY_SYNC_CODE;
  if (!syncCode) return reply({ error: "History unavailable" }, 503);

  try {
    const database = createSupabaseServerClient();
    const { data: device, error: deviceError } = await database.from("alcohol_history_devices")
      .select("id")
      .eq("sync_code", syncCode)
      .eq("session_hash", digest(token))
      .is("revoked_at", null)
      .gt("session_expires_at", new Date().toISOString())
      .maybeSingle();

    if (deviceError) return reply({ error: "History unavailable" }, 503);
    if (!device) return reply({ error: "Device not paired" }, 401);

    const { data, error } = await database.from("alcohol_history_daily")
      .select("session_start_date,known_uk_units,unknown_count,uncertainty_flags")
      .eq("sync_code", syncCode)
      .order("session_start_date", { ascending: false });

    if (error) return reply({ error: "History unavailable" }, 503);
    const details = await database.from("alcohol_history_drinks")
      .select("source_id,source_row,session_start_date,drink_name,drink_category,quantity,estimated_uk_units,uncertainty_flags")
      .eq("sync_code", syncCode)
      .eq("source_id", "reconstructed_20260825_20261129_v1")
      .order("session_start_date", { ascending: false })
      .order("source_row", { ascending: true })
      .limit(94);

    const archiveDates = new Set(data.map((row) => row.session_start_date));
    const detailsAvailable = !details.error && (details.data?.length ?? 0) <= 93;
    const drinks = detailsAvailable ? (details.data ?? []).filter((row) => archiveDates.has(row.session_start_date)).map((row) => ({
      id: `${row.session_start_date}:${row.source_row}`,
      date: row.session_start_date,
      name: row.drink_name,
      category: row.drink_category,
      quantity: row.quantity === null ? null : Number(row.quantity),
      knownUnits: row.estimated_uk_units === null ? null : Number(row.estimated_uk_units),
      uncertaintyFlags: row.uncertainty_flags,
    })) : [];

    return reply({
      totals: data.map((row) => ({
        date: row.session_start_date,
        knownUnits: row.known_uk_units === null ? null : Number(row.known_uk_units),
        unknownCount: row.unknown_count,
        uncertaintyFlags: row.uncertainty_flags,
      })),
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
  if (!TOKEN_PATTERN.test(pairingToken)) return reply({ error: "Invalid pairing link" }, 400);

  const sessionToken = randomBytes(32).toString("hex");
  const now = new Date();
  try {
    const database = createSupabaseServerClient();
    // The guarded update consumes the token and creates its session atomically.
    const { data, error } = await database.from("alcohol_history_devices")
      .update({
        paired_at: now.toISOString(),
        session_hash: digest(sessionToken),
        session_expires_at: new Date(now.getTime() + DEVICE_SECONDS * 1000).toISOString(),
      })
      .eq("sync_code", syncCode)
      .eq("pairing_hash", digest(pairingToken))
      .is("paired_at", null)
      .is("revoked_at", null)
      .gt("pairing_expires_at", now.toISOString())
      .select("id")
      .maybeSingle();

    if (error) return reply({ error: "Pairing unavailable" }, 503);
    if (!data) return reply({ error: "Pairing link expired, revoked or already used" }, 401);

    const response = reply({ paired: true });
    response.cookies.set(COOKIE_NAME, sessionToken, {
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
