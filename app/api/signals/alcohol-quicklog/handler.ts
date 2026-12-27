import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { authorisedQuicklog, createQuicklogLimiter } from "@/lib/alcoholQuicklog";

const limit = createQuicklogLimiter();

export function quicklogReply(body: object, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, {
    status, headers: { "Cache-Control": "private, no-store", Vary: "Authorization", ...headers },
  });
}

export async function withQuicklog(request: Request, action: (
  db: ReturnType<typeof createSupabaseServerClient>, syncCode: string, now: Date,
) => Promise<Response>) {
  if (!authorisedQuicklog(request.headers.get("authorization"), process.env.QUICKLOG_KEY)) {
    return quicklogReply({ error: "Unauthorized" }, 401, { "WWW-Authenticate": "Bearer" });
  }
  const now = new Date();
  const retry = limit(+now);
  if (retry) return quicklogReply({ error: "Too many requests" }, 429, { "Retry-After": String(retry) });
  const syncCode = process.env.ALCOHOL_HISTORY_SYNC_CODE;
  if (!syncCode) return quicklogReply({ error: "Quick log unavailable" }, 503);
  try {
    return await action(createSupabaseServerClient(), syncCode, now);
  } catch {
    return quicklogReply({ error: "Quick log unavailable" }, 503);
  }
}
