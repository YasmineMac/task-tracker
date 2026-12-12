import type { CalendarEvent } from "../calendarEventStore/calendarEventTypes";
import { monthTimelineHours } from "./loggerMonth";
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
  let { first, last } = monthTimelineHours(days);
  commitments.forEach(({ timed }, index) => {
    for (const { start, end } of timed) {
      first = Math.min(first, new Date(start).getHours());
      const clock = new Date(end);
      const hour = clock.getHours();
      last = Math.max(last, end === days[index].end ? 24 : hour + Number(Boolean(clock.getMinutes() || clock.getSeconds() || clock.getMilliseconds())));
    }
  });
  return { first, last };
}

export function weekHourLabel(hour: number) {
  return `${hour % 12 || 12}${hour % 24 < 12 ? "am" : "pm"}`;
}
