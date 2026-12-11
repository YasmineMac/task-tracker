import { calculateTimeLogDurationHours, isOpenTimeLog, type TimeLog } from "../taskStore/taskTypes";

export function normalizeTimeLogPause(value: { pausedAt?: unknown; pausedSeconds?: unknown }) {
  const pausedAt = value.pausedAt == null ? null : value.pausedAt;
  if (value.pausedSeconds != null && typeof value.pausedSeconds !== "number" &&
    (typeof value.pausedSeconds !== "string" || !value.pausedSeconds.trim())) return null;
  const pausedSeconds = value.pausedSeconds == null ? 0 : Number(value.pausedSeconds);
  if (!Number.isFinite(pausedSeconds) || pausedSeconds < 0 ||
    (pausedAt !== null && (typeof pausedAt !== "string" || !Number.isFinite(Date.parse(pausedAt))))) return null;
  return { pausedAt: pausedAt === null ? null : new Date(String(pausedAt)).toISOString(), pausedSeconds };
}

export function isPausedTimeLog(log: TimeLog) {
  return isOpenTimeLog(log) && Boolean(log.pausedAt);
}

function localDateTime(date: string, time: string) {
  const value = new Date(`${date}T${time}:00`);
  return Number.isFinite(value.getTime()) ? value.getTime() : NaN;
}

export function calculateTimeLogWorkingDuration(log: TimeLog, endDate: string, endTime: string, endInstant?: Date) {
  if (log.timing) {
    const start = Date.parse(log.timing.start);
    const sameWallEnd = (log.endDate || log.date) === endDate && log.endTime === endTime;
    const end = endInstant?.getTime() ?? (sameWallEnd && log.timing.end ? Date.parse(log.timing.end) : localDateTime(endDate, endTime));
    const pauseAt = log.pausedAt ? Date.parse(log.pausedAt) : null;
    const lastPause = log.timing.pauses.at(-1)?.end;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
      (lastPause && end < Date.parse(lastPause)) || (pauseAt !== null && (pauseAt < start || pauseAt > end))) return null;
    const pausedSeconds = (log.pausedSeconds ?? 0) + (pauseAt === null ? 0 : (end - pauseAt) / 1000);
    const hours = ((end - start) / 1000 - pausedSeconds) / 3600;
    if (!Number.isFinite(hours) || hours <= 0) return null;
    const pauses = pauseAt !== null && pauseAt < end
      ? [...log.timing.pauses, { start: log.pausedAt!, end: new Date(end).toISOString() }]
      : log.timing.pauses;
    const timing = normalizeLogTiming({ ...log.timing, end: new Date(end).toISOString(), pauses });
    return timing ? { hours, pausedSeconds, timing } : null;
  }
  const gross = calculateTimeLogDurationHours(log.date, log.startTime ?? "", endDate, endTime);
  const pause = normalizeTimeLogPause(log);
  if (gross === null || !pause) return null;
  if (!pause.pausedAt && !pause.pausedSeconds) return { hours: gross, pausedSeconds: 0 };
  const start = localDateTime(log.date, log.startTime ?? "");
  const end = localDateTime(endDate, endTime);
  const pausedAt = pause.pausedAt ? Date.parse(pause.pausedAt) : null;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
    (pausedAt !== null && (pausedAt < start || pausedAt > end))) return null;
  const pausedSeconds = pause.pausedSeconds + (pausedAt === null ? 0 : (end - pausedAt) / 1000);
  const hours = ((end - start) / 1000 - pausedSeconds) / 3600;
  return Number.isFinite(hours) && hours > 0 ? { hours, pausedSeconds } : null;
}

export function toggleTimeLogPause(log: TimeLog, now: Date): TimeLog | null {
  const pause = normalizeTimeLogPause(log);
  if (!isOpenTimeLog(log) || !pause || !Number.isFinite(now.getTime())) return null;
  // Logger's start/end inputs have minute precision; pause actions use the same resolution.
  const timestamp = new Date(now);
  if (!log.timing) timestamp.setSeconds(0, 0);
  const last = log.timing?.pauses.at(-1)?.end ?? log.timing?.start;
  const start = last ? Date.parse(last) : localDateTime(log.date, log.startTime ?? "");
  if (!Number.isFinite(start) || timestamp.getTime() < start) return null;
  if (!pause.pausedAt) return { ...log, ...pause, pausedAt: timestamp.toISOString() };
  const elapsed = (timestamp.getTime() - Date.parse(pause.pausedAt)) / 1000;
  if (elapsed < 0) return null;
  const timing = log.timing && elapsed > 0
    ? normalizeLogTiming({ ...log.timing, pauses: [...log.timing.pauses, { start: pause.pausedAt, end: timestamp.toISOString() }] })
    : log.timing;
  if (log.timing && !timing) return null;
  return { ...log, pausedAt: null, pausedSeconds: pause.pausedSeconds + elapsed, timing };
}

export function normalizeLogTiming(value: unknown): TimeLog["timing"] {
  if (!value || typeof value !== "object") return;
  const raw = value as NonNullable<TimeLog["timing"]>;
  const instant = (input: unknown) => typeof input === "string" && /(?:Z|[+-]\d\d:\d\d)$/i.test(input) ? Date.parse(input) : NaN;
  const start = instant(raw.start);
  const end = raw.end === null ? null : instant(raw.end);
  if (!Number.isFinite(start) || (end !== null && (!Number.isFinite(end) || end <= start)) || !Array.isArray(raw.pauses)) return;
  let previous = start;
  const pauses: typeof raw.pauses = [];
  for (const pause of raw.pauses) {
    const from = instant(pause?.start), to = instant(pause?.end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < previous || to <= from || (end !== null && to > end)) return;
    pauses.push({ start: new Date(from).toISOString(), end: new Date(to).toISOString() });
    previous = to;
  }
  return { start: new Date(start).toISOString(), end: end === null ? null : new Date(end).toISOString(), pauses };
}

export function establishLogTiming(log: TimeLog, startMs = localDateTime(log.date, log.startTime ?? "")): TimeLog {
  if (log.timing || !Number.isFinite(startMs)) return log;
  return { ...log, timing: { start: new Date(startMs).toISOString(), end: null, pauses: [] } };
}

export function adjustLogStart(log: TimeLog, date: string, startTime: string): TimeLog | null {
  const next = { ...log, date, startTime };
  if (!log.timing || (date === log.date && startTime === log.startTime)) return next;
  const start = localDateTime(date, startTime);
  const firstPause = log.timing.pauses[0]?.start ?? log.pausedAt;
  if (!Number.isFinite(start) || (firstPause && start > Date.parse(firstPause))) return null;
  return { ...next, timing: { ...log.timing, start: new Date(start).toISOString() } };
}
