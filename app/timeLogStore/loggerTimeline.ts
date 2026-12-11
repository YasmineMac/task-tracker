import { isClosedTimeLog, type TimeLog } from "../taskStore/taskTypes";
import { normalizeLogTiming } from "./timeLogPause";

const HOUR_MS = 3_600_000;
type Span = { start: number; end: number };
export type LogPart = Span & { kind: "work" | "pause" | "envelope" };
export type DaySession = { log: TimeLog; parts: LogPart[]; hours: number; lane: number; live?: { start: number; end: number; hours: number } };
export type LoggerDay = {
  date: string; start: number; end: number; sessions: DaySession[]; hours: number; lanes: number;
};

export function localLogDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function nextLogDate(date: string) {
  const local = new Date(`${date}T00:00:00`);
  local.setDate(local.getDate() + 1);
  return localLogDate(local);
}

function dayBounds(date: string) {
  return { start: Date.parse(`${date}T00:00:00`), end: Date.parse(`${nextLogDate(date)}T00:00:00`) };
}

export function loggerDateList(start: string, end: string) {
  const dates: string[] = [];
  if (!Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end))) return dates;
  for (let date = start; date <= end; date = nextLogDate(date)) dates.push(date);
  return dates;
}

export function loggerSessionParts(log: TimeLog): LogPart[] {
  if (!isClosedTimeLog(log) || !log.startTime || !log.endTime) return [];
  const timing = normalizeLogTiming(log.timing);
  const start = timing ? Date.parse(timing.start) : Date.parse(`${log.date}T${log.startTime}:00`);
  const end = timing?.end ? Date.parse(timing.end) : Date.parse(`${log.endDate || log.date}T${log.endTime}:00`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];
  const pauses = timing?.pauses.map((pause) => ({ start: Date.parse(pause.start), end: Date.parse(pause.end) })) ?? [];
  const pausedSeconds = pauses.reduce((sum, pause) => sum + (pause.end - pause.start) / 1000, 0);
  // A mismatch means that at least some pause positions are unknown. Keep the saved net time.
  if (Math.abs(pausedSeconds - (log.pausedSeconds ?? 0)) > 0.01 ||
      Math.abs((end - start) / HOUR_MS - pausedSeconds / 3600 - log.hours!) > 0.01 ||
      (timing && !timing.end)) return [{ start, end, kind: "envelope" }];

  const parts: LogPart[] = [];
  let cursor = start;
  for (const pause of pauses) {
    if (pause.start > cursor) parts.push({ start: cursor, end: pause.start, kind: "work" });
    parts.push({ ...pause, kind: "pause" });
    cursor = pause.end;
  }
  if (end > cursor) parts.push({ start: cursor, end, kind: "work" });
  return parts;
}

export function indexLoggerDays(logs: TimeLog[]) {
  const index = new Map<string, DaySession[]>();
  const seen = new Set<string>();
  const add = (date: string, session: DaySession) => {
    const current = index.get(date);
    if (current) current.push(session);
    else index.set(date, [session]);
  };
  for (const log of logs) {
    if (!isClosedTimeLog(log) || seen.has(log.id)) continue;
    seen.add(log.id);
    const parts = loggerSessionParts(log);
    if (!parts.length) {
      add(log.date, { log, parts, hours: log.hours!, lane: 0 });
      continue;
    }
    const envelope = parts[0].kind === "envelope";
    const startDate = localLogDate(new Date(parts[0].start));
    const lastDate = localLogDate(new Date(parts[parts.length - 1].end - 1));
    const days = loggerDateList(startDate, lastDate);
    const dayEntries = days.map((date) => {
      const bounds = dayBounds(date);
      const clipped = parts
        .map((part) => ({ ...part, start: Math.max(part.start, bounds.start), end: Math.min(part.end, bounds.end) }))
        .filter((part) => part.end > part.start);
      const hours = clipped.reduce((sum, part) => sum + (part.kind === "work" ? (part.end - part.start) / HOUR_MS : 0), 0);
      return { date, parts: clipped, hours };
    });
    const derivedTotal = dayEntries.reduce((sum, day) => sum + day.hours, 0);
    for (const day of dayEntries) {
      const hours = envelope ? (day.date === log.date ? log.hours! : 0) : derivedTotal ? day.hours / derivedTotal * log.hours! : 0;
      add(day.date, { log, parts: day.parts, hours, lane: 0 });
    }
    if ((envelope && !days.includes(log.date)) || (!envelope && !derivedTotal)) {
      add(log.date, { log, parts: [], hours: log.hours!, lane: 0 });
    }
  }
  return index;
}

export function loggerDay(date: string, source: DaySession[] = []): LoggerDay {
  const sessions = [...source].sort((a, b) => (a.parts[0]?.start ?? Infinity) - (b.parts[0]?.start ?? Infinity) || a.log.id.localeCompare(b.log.id));
  const laneEnds: number[] = [];
  const placed = sessions.map((session) => {
    if (!session.parts.length) return session;
    const start = session.parts[0].start;
    const available = laneEnds.findIndex((end) => end <= start);
    const lane = available < 0 ? laneEnds.length : available;
    laneEnds[lane] = session.parts[session.parts.length - 1].end;
    return { ...session, lane };
  });
  return { date, ...dayBounds(date), sessions: placed, hours: sessions.reduce((sum, session) => sum + session.hours, 0), lanes: Math.max(laneEnds.length, 1) };
}

export function clockHours(day: LoggerDay) {
  const ticks: { timestamp: number; hour: string }[] = [];
  for (let timestamp = day.start; timestamp < day.end; timestamp += HOUR_MS) {
    ticks.push({ timestamp, hour: String(new Date(timestamp).getHours()) });
  }
  return ticks;
}

export function donutShares(hours: number[], capacity = 24) {
  const total = hours.reduce((sum, value) => sum + value, 0);
  // Overlapping or duration-only entries can record more than 24h. Cap the ring while preserving the logged total.
  const scale = Math.max(total, capacity);
  return { total, fractions: hours.map((value) => value / scale), unlogged: Math.max(0, capacity - total) / capacity };
}
