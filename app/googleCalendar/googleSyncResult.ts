export type GoogleSyncFailure = "authentication" | "permission" | "configuration" | "temporary" | "storage";

export type GoogleSyncResult = {
  synced: number;
  completed: number;
  errors: number;
  failures: { calendar: number; reason: GoogleSyncFailure }[];
};

export function googleSyncMessage(result: GoogleSyncResult | null) {
  if (!result) return "Google Calendar sync is temporarily unavailable. Try again.";
  const { completed, errors, synced, failures } = result;
  if (!completed && !errors) return "No Google calendars are selected.";
  const reasons = new Set(failures.map(failure => failure.reason));
  const next = [
    reasons.has("authentication") && "Reconnect your Google account in Planner settings.",
    reasons.has("permission") && "Check Google Calendar access for the selected calendars.",
    reasons.has("configuration") && "Google Calendar configuration needs attention.",
    (reasons.has("temporary") || reasons.has("storage")) && "Try again later.",
  ].filter(Boolean).join(" ");
  if (!completed) return `Google Calendar sync failed for all ${errors} selected calendar${errors === 1 ? "" : "s"}. ${next}`.trim();
  const summary = synced
    ? `Google Calendar synced ${synced} event${synced === 1 ? "" : "s"}.`
    : "Google Calendar checked successfully with no events in the sync window.";
  if (!errors) return summary;
  return `Google Calendar checked ${completed} calendar${completed === 1 ? "" : "s"} and synced ${synced} event${synced === 1 ? "" : "s"}. ${errors} calendar${errors === 1 ? "" : "s"} failed. ${next}`.trim();
}
