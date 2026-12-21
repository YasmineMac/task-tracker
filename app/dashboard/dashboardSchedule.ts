import { plannerAgenda } from "../planner/plannerAgenda";
import { getCalendarEventTimeMode, type PlannerDateItem } from "../planner/plannerDomain";

const HOUR = 3_600_000;
const ukDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const ukShortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function formatDashboardDate(date: string, showYear = true) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date) ? (showYear ? ukDate : ukShortDate).format(parsed) : date;
}

export function formatDashboardTaskDate(date: string, today: string, tomorrow: string) {
  if (date === today) return "Today";
  if (date === tomorrow) return "Tomorrow";
  return formatDashboardDate(date, date.slice(0, 4) !== today.slice(0, 4));
}

function isDaypart(item: PlannerDateItem) {
  return item.sourceType === "calendar_event" && getCalendarEventTimeMode(item.event) === "daypart";
}

export function dashboardSchedule(date: string, items: PlannerDateItem[], now: number) {
  const agenda = plannerAgenda(date, items);
  const allDay = agenda.untimed.filter(({ item }) => item.sourceType !== "task_deadline" && !isDaypart(item));
  const untimed = agenda.untimed.filter(({ item }) => item.sourceType === "task_deadline" || isDaypart(item));
  const points = agenda.timed.filter(event => event.actualEnd === event.actualStart);
  const dayStart = new Date(`${date}T00:00:00`);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const origin = dayStart.getTime(), limit = dayEnd.getTime();
  const nowInDay = now >= origin && now < limit;
  // Place blocks by elapsed time so repeated or skipped clock hours stay correctly ordered.
  const ordered = agenda.timed.filter(event => event.actualEnd > event.actualStart)
    .sort((a, b) => a.actualStart - b.actualStart || b.actualEnd - a.actualEnd);
  const groups: typeof ordered[] = [];
  let groupEnd = -Infinity;
  for (const event of ordered) {
    if (event.actualStart >= groupEnd) groups.push([]);
    groups.at(-1)!.push(event);
    groupEnd = Math.max(groupEnd, event.actualEnd);
  }
  const events = groups.flatMap(group => {
    const laneEnds: number[] = [];
    const positioned = group.map(event => {
      const free = laneEnds.findIndex(end => end <= event.actualStart);
      const lane = free < 0 ? laneEnds.length : free;
      laneEnds[lane] = event.actualEnd;
      return { ...event, lane };
    });
    return positioned.map(event => ({ ...event, lanes: laneEnds.length }));
  });
  if (!events.length) return { agenda, allDay, untimed, points, events, axis: null };
  const earliest = Math.min(events[0].actualStart, nowInDay ? now : Infinity);
  const latest = Math.max(...events.map(event => event.actualEnd), nowInDay ? now : -Infinity);
  const start = Math.max(origin, origin + (Math.floor((earliest - origin) / HOUR) - 1) * HOUR);
  const end = Math.min(limit, origin + (Math.ceil((latest - origin) / HOUR) + 1) * HOUR);
  const ticks = Array.from({ length: Math.floor((end - start) / HOUR) + 1 }, (_, index) => start + index * HOUR);
  return { agenda, allDay, untimed, points, events, axis: { start, end, ticks, dayEnd: limit, dst: limit - origin !== 24 * HOUR, nowInDay } };
}
