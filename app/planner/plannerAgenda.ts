import { getCalendarEventDaypart, getCalendarEventTimeMode, plannerItemTitle, type PlannerDateItem } from "./plannerDomain";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const monthDay = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function plannerAgenda(date: string, items: PlannerDateItem[]) {
  const start = new Date(`${date}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const dayStart = start.getTime();
  const dayEnd = end.getTime();
  const wallMinutes = (time: number) => {
    if (time === dayEnd) return 1440;
    const local = new Date(time);
    return local.getHours() * 60 + local.getMinutes() + local.getSeconds() / 60;
  };
  const untimed: { item: PlannerDateItem; time: string }[] = [];
  const timed: { item: PlannerDateItem; time: string; start: number; end: number; minutes: number; actualStart: number; actualEnd: number }[] = [];

  for (const item of items) {
    if (item.sourceType === "task_deadline") {
      untimed.push({ item, time: "" });
      continue;
    }
    const { event } = item;
    if (event.allDay) {
      const label = item.sourceType === "calendar_event" && getCalendarEventTimeMode(item.event) === "daypart"
        ? getCalendarEventDaypart(item.event) : null;
      const firstDate = event.startDate;
      // The Google cache already converts all-day ends to inclusive dates.
      const lastDate = event.endDate;
      if (!firstDate || firstDate > date || date > (lastDate ?? firstDate)) continue;
      const time = firstDate && lastDate && firstDate < lastDate
        ? `${monthDay.format(new Date(`${firstDate}T00:00:00`))} – ${monthDay.format(new Date(`${lastDate}T00:00:00`))}`
        : label ? label[0].toUpperCase() + label.slice(1) : "All day";
      untimed.push({ item, time });
      continue;
    }
    const from = Date.parse(event.startAt ?? "");
    const to = Date.parse(event.endAt ?? "");
    if (!Number.isFinite(from) || from >= dayEnd || (to > from ? to <= dayStart : from < dayStart)) continue;
    const actualStart = Math.max(from, dayStart);
    const actualEnd = to > from ? Math.min(to, dayEnd) : actualStart;
    const begin = wallMinutes(actualStart);
    const wallEnd = wallMinutes(actualEnd);
    const finish = wallEnd < begin ? Math.min(1440, begin + (actualEnd - actualStart) / 60_000) : wallEnd;
    const time = actualEnd > actualStart
      ? `${clock.format(actualStart)} – ${actualEnd === dayEnd ? "24:00" : clock.format(actualEnd)}`
      : clock.format(actualStart);
    timed.push({ item, time, start: begin, end: finish, actualStart, actualEnd, minutes: (actualEnd - actualStart) / 60_000 });
  }

  const laneEnds: number[] = [];
  const events = timed.sort((a, b) => a.start - b.start || b.end - a.end).map((event) => {
    const free = laneEnds.findIndex((end) => end <= event.start);
    const lane = free === -1 ? laneEnds.length : free;
    // Include the minimum visible pill width when assigning lanes to short and point events.
    laneEnds[lane] = Math.max(event.end, event.start + (event.minutes === 0 ? 40 : 11));
    return { ...event, lane };
  });
  return { untimed, timed: events, lanes: laneEnds.length, minutes: timed.reduce((sum, item) => sum + item.minutes, 0) };
}

export function layoutPlannerWeekLabels(events: ReturnType<typeof plannerAgenda>["timed"]) {
  const placements = events.map((event) => {
    // Estimate readable title space at the narrowest timeline scale while keeping brief labels compact.
    const titleWidth = 46 + [...plannerItemTitle(event.item)].length * 16;
    const labelWidth = Math.min(1440, Math.max(75, titleWidth, event.end - event.start));
    const labelStart = Math.min(event.start, 1440 - labelWidth);
    return { ...event, labelStart, labelWidth, left: labelStart, right: Math.max(event.end, labelStart + labelWidth) };
  }).sort((a, b) => a.left - b.left || a.start - b.start);
  const laneEnds: number[] = [];
  const labels = placements.map((event) => {
    // Reserve the entire painted footprint, including both the label and the duration bar.
    const available = laneEnds.findIndex((end) => end + 8 <= event.left);
    const lane = available === -1 ? laneEnds.length : available;
    laneEnds[lane] = event.right;
    return { ...event, lane };
  });
  return { labels, lanes: laneEnds.length };
}
