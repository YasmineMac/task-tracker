import { supabase } from "@/lib/supabase";
import { taskFromSupabaseRow } from "./supabaseTaskStore";
import type { Task } from "./taskTypes";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loadLoggerOnlyTasks(syncCode: string) {
  if (!supabase) return { ok: false, supported: false, tasks: [] as Task[] };
  try {
    const { data, error } = await supabase.from("tasks").select("*").eq("sync_code", syncCode)
      .eq("logger_only", true).order("created_at", { ascending: false });
    if (error) return { ok: false, supported: false, tasks: [] as Task[] };
    return { ok: true, supported: true, tasks: (data ?? []).map(taskFromSupabaseRow).filter((task) => task.loggerOnly) };
  } catch { return { ok: false, supported: false, tasks: [] as Task[] }; }
}

export async function createLoggerOnlyTask(syncCode: string, draft: Task): Promise<{ ok: true; task: Task } | { ok: false }> {
  if (!supabase || !draft.loggerOnly || !UUID.test(draft.id) || !draft.title.trim() || !draft.courseId) return { ok: false };
  const client = supabase;
  const read = () => client.from("tasks").select("*").eq("sync_code", syncCode).eq("id", draft.id).maybeSingle();
  const match = (row: Record<string, unknown> | null) => row?.logger_only === true && row.title === draft.title.trim() && row.course_id === draft.courseId;
  try {
    const existing = await read();
    if (existing.error) return { ok: false };
    if (existing.data) return match(existing.data) ? { ok: true, task: taskFromSupabaseRow(existing.data) } : { ok: false };
    // Insert-only: a retry can reuse its UUID but can never overwrite a normal task.
    const result = await client.from("tasks").insert({ id: draft.id, sync_code: syncCode, title: draft.title.trim(),
      course_id: draft.courseId, status: "to_do", priority: "normal", logger_only: true }).select("*").single();
    if (!result.error && result.data && match(result.data)) return { ok: true, task: taskFromSupabaseRow(result.data) };
    const confirmed = await read();
    return !confirmed.error && match(confirmed.data) ? { ok: true, task: taskFromSupabaseRow(confirmed.data!) } : { ok: false };
  } catch { return { ok: false }; }
}
