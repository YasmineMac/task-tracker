import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabaseServer";
import { PAIRED_DEVICE_COOKIE, PAIRED_DEVICE_TOKEN, validatePairedDevice } from "@/lib/pairedDeviceServer";
import { parsePlannerPreferenceWrite } from "@/app/planner/plannerPreferenceValidation";

const MAX_BODY_BYTES = 12_288;

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}

async function authorisedRequest(request: NextRequest, action: (
  database: ReturnType<typeof createSupabaseServerClient>, workspace: string
) => Promise<NextResponse>) {
  const token = request.cookies.get(PAIRED_DEVICE_COOKIE)?.value ?? "";
  if (!PAIRED_DEVICE_TOKEN.test(token)) return reply({ error: "Device not paired" }, 401);
  const expectedWorkspace = process.env.ALCOHOL_HISTORY_SYNC_CODE;
  if (!expectedWorkspace) return reply({ error: "Planner preferences unavailable" }, 503);
  try {
    const database = createSupabaseServerClient();
    const device = await validatePairedDevice(database, token, expectedWorkspace);
    if (!device) return reply({ error: "Device not paired" }, 401);
    return await action(database, device.workspace);
  } catch {
    return reply({ error: "Planner preferences unavailable" }, 503);
  }
}

export async function GET(request: NextRequest) {
  return authorisedRequest(request, async (database, workspace) => {
    const { data, error } = await database.rpc("read_planner_preferences", { workspace_code: workspace });
    if (error || !data || typeof data !== "object" || Array.isArray(data)) return reply({ error: "Planner preferences unavailable" }, 503);
    return reply({ preferences: data });
  });
}

async function readWrite(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (length + value.length > bytes.length) {
        void reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.length;
    }
    return parsePlannerPreferenceWrite(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, length))));
  } catch {
    return null;
  }
}

export async function PUT(request: NextRequest) {
  const origin = process.env.ALCOHOL_HISTORY_APP_ORIGIN;
  if (!origin) return reply({ error: "Planner preferences unavailable" }, 503);
  if (request.headers.get("origin") !== origin) return reply({ error: "Origin rejected" }, 403);
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return reply({ error: "Invalid preference" }, 400);
  }
  return authorisedRequest(request, async (database, workspace) => {
    const input = await readWrite(request);
    if (!input) return reply({ error: "Invalid preference" }, 400);
    const { data, error } = await database.rpc("write_planner_preference", {
      workspace_code: workspace, preference_key: input.key, preference_value: input.value,
    });
    if (error) return reply({ error: "Planner preferences unavailable" }, 503);
    if (data === true) return reply({ saved: true });
    if (input.key.startsWith("brand:") || input.key.startsWith("alias:")) return reply({ saved: false });
    return reply({ error: "Preference rejected" }, 400);
  });
}
