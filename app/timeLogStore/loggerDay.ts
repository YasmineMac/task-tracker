import { isOpenTimeLog, type TimeLog } from "../taskStore/taskTypes";
import { clockHours, donutShares, localLogDate, loggerDateList, loggerDay, type DaySession, type LoggerDay, type LogPart } from "./loggerTimeline";
import { normalizeLogTiming } from "./timeLogPause";

const HOUR = 3_600_000;
export const DAY_REFERENCE_HOURS = 12;

export function projectOpenSession(log: TimeLog, now: number) {
  if (!isOpenTimeLog(log)) return null;
  const timing = normalizeLogTiming(log.timing);
  const start = Date.parse(timing?.start ?? `${log.date}T${log.startTime}:00`);
  if (!Number.isFinite(start) || now < start) return null;
  const pausedAt = log.pausedAt ? Date.parse(log.pausedAt) : now;
  const workEnd = Number.isFinite(pausedAt) ? Math.min(Math.max(pausedAt, start), now) : now;
  const recordedPauses = timing?.pauses.map(({ start, end }) => ({ start: Date.parse(start), end: Date.parse(end) })) ?? [];
  const knownSeconds = recordedPauses.reduce((sum, part) => sum + (part.end - part.start) / 1000, 0);
  const accumulatedSeconds = log.pausedSeconds ?? 0;
  const hours = Math.max(0, (workEnd - start) / HOUR - accumulatedSeconds / 3600);
  const exact = Math.abs(knownSeconds - accumulatedSeconds) <= 0.01 && recordedPauses.every(({ end }) => end <= workEnd);
  const parts: LogPart[] = [];
  if (!exact) {
    if (workEnd > start) parts.push({ start, end: workEnd, kind: "envelope" });
  } else {
    let cursor = start;
    for (const pause of recordedPauses) {
      if (pause.start > cursor) parts.push({ start: cursor, end: pause.start, kind: "work" });
      parts.push({ ...pause, kind: "pause" });
      cursor = pause.end;
    }
    if (workEnd >= cursor) parts.push({ start: cursor, end: workEnd, kind: "work" });
  }
  if (workEnd < now) parts.push({ start: workEnd, end: now, kind: "pause" });
  return { start, hours, parts, exact };
}

export function liveLoggerDay(date: string, closed: DaySession[], open: TimeLog[], now: number) {
  const bounds = loggerDay(date);
  const seen = new Set(closed.map(({ log }) => log.id));
  const live: DaySession[] = [];
  for (const log of open) {
    if (seen.has(log.id)) continue;
    seen.add(log.id);
    const projection = projectOpenSession(log, now);
    if (!projection || projection.start >= bounds.end || now < bounds.start) continue;
    const parts = projection.parts
      .map((part) => ({ ...part, start: Math.max(part.start, bounds.start), end: Math.min(part.end, bounds.end) }))
      .filter((part) => part.end >= part.start && part.start < bounds.end);
    const hours = projection.exact
      ? parts.reduce((sum, part) => sum + (part.kind === "work" ? (part.end - part.start) / HOUR : 0), 0)
      : date === log.date ? projection.hours : 0;
    if (parts.length || hours > 0) live.push({ log, hours, parts, lane: 0, live: { start: projection.start, end: now, hours: projection.hours } });
  }
  return loggerDay(date, [...closed, ...live]);
}

export function dailyTimelineRange(day: LoggerDay) {
  const morning = Date.parse(`${day.date}T08:00:00`);
  const evening = Date.parse(`${day.date}T22:00:00`);
  const parts = day.sessions.flatMap(({ parts }) => parts);
  const first = parts.reduce((min, part) => Math.min(min, part.start), morning);
  const last = parts.reduce((max, part) => Math.max(max, part.end), evening);
  const start = day.start + Math.floor((first - day.start) / HOUR) * HOUR;
  const end = day.start + Math.ceil((last - day.start) / HOUR) * HOUR;
  const ticks = clockHours(day).filter(({ timestamp, hour }) => timestamp > start && timestamp < end && Number(hour) % 2 === 0);
  const tick = (timestamp: number) => ({ timestamp, hour: String(timestamp === day.end ? 24 : new Date(timestamp).getHours()) });
  return { start, end, ticks: [tick(start), ...ticks, tick(end)] };
}

export function dayPosition(timestamp: number, start: number, end: number) {
  return (timestamp - start) / (end - start) * 100;
}

export function dayDoughnut(hours: number[]) {
  const layout = donutShares(hours, DAY_REFERENCE_HOURS);
  return { ...layout, percent: Math.round(layout.total / DAY_REFERENCE_HOURS * 100) };
}

export function indexLiveLoggerDays(closed: Map<string, DaySession[]>, open: TimeLog[], now: number | null) {
  if (now === null || !open.length) return closed;
  const today = localLogDate(new Date(now));
  const affected = new Set<string>();
  for (const log of open) {
    const session = projectOpenSession(log, now);
    if (!session) continue;
    for (const date of loggerDateList(localLogDate(new Date(session.start)), today)) affected.add(date);
  }
  if (!affected.size) return closed;
  const index = new Map(closed);
  for (const date of affected) {
    const day = liveLoggerDay(date, closed.get(date) ?? [], open, now);
    if (day.sessions.length) index.set(date, day.sessions);
  }
  return index;
}
