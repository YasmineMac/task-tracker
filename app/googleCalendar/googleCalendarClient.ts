import type { GoogleSyncResult } from "./googleSyncResult";
import type {
  GoogleCalendarConnectionSummary,
  GoogleCalendarEvent,
  GoogleCalendarSummary,
} from "./googleCalendarTypes";

export async function loadGoogleCalendarSettings() {
  const response = await fetch("/api/google/calendars", { cache: "no-store" });
  if (!response.ok) return { ok: false, connections: [], calendars: [] };
  const data = (await response.json()) as {
    ok: boolean;
    connections?: GoogleCalendarConnectionSummary[];
    calendars?: GoogleCalendarSummary[];
  };
  return {
    ok: data.ok === true,
    connections: data.connections ?? [],
    calendars: data.calendars ?? [],
  };
}

export async function updateGoogleCalendarSettings(
  calendarId: string,
  changes: { selected?: boolean; visibleInPlanner?: boolean; defaultCategory?: string }
) {
  const response = await fetch("/api/google/calendars", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ calendarId, ...changes }),
  });
  return response.ok;
}

export async function syncGoogleCalendarEvents() {
  const response = await fetch("/api/google/sync", { method: "POST" });
  const data = (await response.json()) as Partial<GoogleSyncResult>;
  if (typeof data.completed !== "number" || typeof data.synced !== "number" ||
      typeof data.errors !== "number" || !Array.isArray(data.failures)) return null;
  return { completed: data.completed, synced: data.synced, errors: data.errors, failures: data.failures };
}

export async function loadGoogleCalendarEvents() {
  const response = await fetch("/api/google/events", { cache: "no-store" });
  if (!response.ok) return { ok: false, events: [] };
  const data = (await response.json()) as { ok: boolean; events?: GoogleCalendarEvent[] };
  return { ok: data.ok === true, events: data.events ?? [] };
}

export async function updateGoogleEventCategoryOverride(eventId: string, categoryOverride: string | null) {
  const response = await fetch("/api/google/events", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ eventId, categoryOverride }),
  });
  if (!response.ok) return { ok: false, event: null as GoogleCalendarEvent | null };
  const data = (await response.json()) as { ok: boolean; event?: GoogleCalendarEvent };
  return { ok: data.ok === true, event: data.event ?? null };
}
