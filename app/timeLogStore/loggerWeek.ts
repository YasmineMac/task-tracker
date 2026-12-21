import type { CalendarEvent } from "../calendarEventStore/calendarEventTypes";
import type { LoggerDay } from "./loggerTimeline";

export type WeekCommitment = Pick<CalendarEvent, "id" | "title" | "allDay" | "startAt" | "endAt" | "startDate" | "endDate"> & {
  colour: string;
  exclusiveEndDate?: boolean;
  daypartLabel?: string;
};

export function weekCommitments(day: LoggerDay, events: WeekCommitment[]) {
  const allDay = events.filter((event) => event.allDay && event.startDate && event.startDate <= day.date &&
    (!event.endDate ? day.date === event.startDate : event.exclusiveEndDate ? day.date < event.endDate : day.date <= event.endDate));
  const laneEnds: number[] = [];
  const timed = events.flatMap((event) => {
    const start = Date.parse(event.startAt ?? "");
    const end = event.endAt ? Date.parse(event.endAt) : start;
    if (event.allDay || !Number.isFinite(start) || !Number.isFinite(end) || end < start || start >= day.end ||
      (end === start ? start < day.start : end <= day.start)) return [];
    return [{ event, start: Math.max(day.start, start), end: Math.min(day.end, end) }];
  }).sort((a, b) => a.start - b.start || b.end - a.end).map((part) => {
    const available = laneEnds.findIndex((end) => end <= part.start);
    const lane = available < 0 ? laneEnds.length : available;
    laneEnds[lane] = part.end;
    return { ...part, lane };
  });
  return { allDay, timed, lanes: laneEnds.length };
}

export function weekCalendarHours(days: LoggerDay[], commitments: ReturnType<typeof weekCommitments>[]) {
  let earliest = 24;
  let latest = 0;
  days.forEach((day, index) => {
    const spans = [...day.sessions.flatMap(({ parts }) => parts), ...(commitments[index]?.timed ?? [])];
    for (const { start, end } of spans) {
      earliest = Math.min(earliest, new Date(start).getHours());
      const clock = new Date(end);
      const partialHour = clock.getMinutes() || clock.getSeconds() || clock.getMilliseconds();
      latest = Math.max(latest, end === day.end ? 24 : clock.getHours() + Number(Boolean(partialHour)));
    }
  });
  if (earliest === 24) return null;
  const first = Math.max(0, earliest - 1);
  const last = Math.min(24, Math.max(3, latest + 1));
  return { first: Math.min(first, last - 3), last };
}

export function weekTimelineHours(mode: "adaptive" | "full-day", days: LoggerDay[], commitments: ReturnType<typeof weekCommitments>[]) {
  return mode === "full-day" ? { first: 0, last: 24 } : weekCalendarHours(days, commitments);
}

export function weekHourLabel(hour: number) {
  return `${hour % 12 || 12}${hour % 24 < 12 ? "am" : "pm"}`;
}
