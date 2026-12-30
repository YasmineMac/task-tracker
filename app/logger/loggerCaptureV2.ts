import type { Task, TimeLog } from "../taskStore/taskTypes";
import { isOpenTimeLog } from "../taskStore/taskTypes";
import { establishLogTiming, normalizeLogTiming } from "../timeLogStore/timeLogPause";

export const minuteMs = 60_000;
export const loggerFrequencyWindow = 30 * 24 * 60 * minuteMs;
export type CaptureMode = "now" | "backdate" | "completed" | "switch" | "adjust";
export const wallDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export const wallTime = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
export const logStart = (log: TimeLog) => Date.parse(log.timing?.start ?? `${log.date}T${log.startTime ?? ""}:00`);
export const logEnd = (log: TimeLog, now: number) => isOpenTimeLog(log) ? now
  : Date.parse(log.timing?.end ?? `${log.endDate || log.date}T${log.endTime ?? ""}:00`);

export function destinationGroups(tasks: Task[], logs: TimeLog[], now: number, order: "Recent" | "Frequent") {
  const activity = new Map<string, { latest: number; frequency: number }>();
  for (const log of logs) {
    const start = logStart(log);
    // Date-only historic logs are eligible evidence of activity, without placing them on the rail.
    const recorded = Number.isFinite(start) ? start : Date.parse(log.date + "T00:00:00");
    if (!Number.isFinite(recorded) || recorded > now) continue;
    const previous = activity.get(log.taskId) ?? { latest: 0, frequency: 0 };
    previous.latest = Math.max(previous.latest, recorded);
    if (recorded >= now - loggerFrequencyWindow) previous.frequency++;
    activity.set(log.taskId, previous);
  }
  const compare = (a: Task, b: Task) => {
    const left = activity.get(a.id), right = activity.get(b.id);
    return (order === "Frequent" ? (right?.frequency ?? 0) - (left?.frequency ?? 0) : 0) ||
      (right?.latest ?? 0) - (left?.latest ?? 0) || a.title.localeCompare(b.title);
  };
  const groups = new Map<string, Task[]>();
  for (const task of tasks.slice().sort(compare)) {
    const members = groups.get(task.courseId) ?? [];
    members.push(task);
    groups.set(task.courseId, members);
  }
  return [...groups].map(([category, members]) => ({ category, members, shortcut: members[0] }));
}

export function parseSculptClock(date: string, hhmm: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) return null;
  const result = new Date(date + "T" + hhmm + ":00");
  return Number.isFinite(+result) && wallDate(result) === date && wallTime(result) === hhmm ? +result : null;
}

export function nearestSculptSnap(value: number, boundaries: number[], threshold: number) {
  const rounded = Math.round(value / (5 * minuteMs)) * 5 * minuteMs;
  return [...boundaries, rounded].reduce((best, boundary) =>
    Math.abs(value - boundary) <= threshold && (best === value || Math.abs(value - boundary) < Math.abs(value - best)) ? boundary : best, value);
}

export function overlapsSculpt(start: number, end: number, logs: TimeLog[], now: number, excluded?: string) {
  return logs.some(log => log.id !== excluded && logStart(log) < end && logEnd(log, now) > start);
}

export function restoredAfterFinish(original: TimeLog, finished: TimeLog, now: number): TimeLog | null {
  const withTiming = establishLogTiming(original);
  const end = Date.parse(finished.timing?.end ?? "");
  if (!withTiming.timing || !Number.isFinite(end) || now < end) return null;
  if (original.pausedAt) return withTiming;
  const pauses = now > end ? [...withTiming.timing.pauses, { start: new Date(end).toISOString(), end: new Date(now).toISOString() }]
    : withTiming.timing.pauses;
  const timing = normalizeLogTiming({ ...withTiming.timing, pauses });
  return timing ? { ...withTiming, timing, pausedSeconds: (original.pausedSeconds ?? 0) + (now - end) / 1000 } : null;
}

export function capturedLog(id: string, taskId: string, start: number, end?: number): TimeLog {
  const from = new Date(start);
  const to = end === undefined ? null : new Date(end);
  return {
    id, taskId, date: wallDate(from), startTime: wallTime(from), endDate: to ? wallDate(to) : null,
    endTime: to ? wallTime(to) : undefined, hours: end === undefined ? null : (end - start) / 3_600_000,
    note: "", pausedAt: null, pausedSeconds: 0, timing: { start: from.toISOString(), end: to?.toISOString() ?? null, pauses: [] },
  };
}
