import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const PAIRED_DEVICE_COOKIE = "__Host-pineapple-alcohol-history";
export const PAIRED_DEVICE_TOKEN = /^[0-9a-f]{64}$/;

export function hashDeviceToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function validatePairedDevice(database: SupabaseClient, token: string, workspace: string) {
  if (!PAIRED_DEVICE_TOKEN.test(token)) return null;
  const { data, error } = await database.from("alcohol_history_devices")
    .select("id,sync_code")
    .eq("sync_code", workspace)
    .eq("session_hash", hashDeviceToken(token))
    .is("revoked_at", null)
    .gt("session_expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error("Could not verify paired device");
  return data?.sync_code === workspace ? { workspace: data.sync_code as string } : null;
}
