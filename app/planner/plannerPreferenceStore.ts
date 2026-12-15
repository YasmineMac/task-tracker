import { isPlannerPreference, type PlannerPreference, type PlannerPreferences } from "./plannerSemantics";

const endpoint = "/api/planner/preferences";

export type PlannerPreferenceAccess = "ready" | "unpaired" | "unavailable";

export async function loadPlannerPreferences(): Promise<{ access: PlannerPreferenceAccess; preferences?: PlannerPreferences }> {
  try {
    const response = await fetch(endpoint, { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(8000) });
    if (response.status === 401) return { access: "unpaired" };
    if (!response.ok) return { access: "unavailable" };
    const { preferences } = await response.json() as { preferences?: unknown };
    if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) return { access: "unavailable" };
    return { access: "ready", preferences: Object.fromEntries(
      Object.entries(preferences).filter((entry): entry is [string, PlannerPreference] => isPlannerPreference(entry[1])),
    ) };
  } catch {
    return { access: "unavailable" };
  }
}

export async function savePlannerPreference(key: string, value: PlannerPreference | null): Promise<"saved" | "unpaired" | "failed"> {
  try {
    const response = await fetch(endpoint, {
      method: "PUT", cache: "no-store", credentials: "same-origin",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401) return "unpaired";
    return response.ok && (await response.json()).saved === true ? "saved" : "failed";
  } catch {
    return "failed";
  }
}
