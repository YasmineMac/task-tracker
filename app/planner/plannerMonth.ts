import type { plannerAgenda } from "./plannerAgenda";
import { eventLocalDate, plannerItemDateSpan, type PlannerDateItem } from "./plannerDomain";

export function monthPlannedMinutes(timed: ReturnType<typeof plannerAgenda>["timed"], exclude: (item: PlannerDateItem) => boolean) {
  const intervals = timed.filter(({ item, actualStart, actualEnd }) => actualEnd > actualStart && !exclude(item))
    .sort((a, b) => a.actualStart - b.actualStart);
  let end = -Infinity;
  let milliseconds = 0;
  for (const interval of intervals) {
    milliseconds += Math.max(0, interval.actualEnd - Math.max(end, interval.actualStart));
    end = Math.max(end, interval.actualEnd);
  }
  return milliseconds / 60_000;
}

export function monthTravelLanes(dates: string[], trips: PlannerDateItem[], firstColumn: number) {
  const first = dates[0];
  const last = dates.at(-1);
  if (!first || !last) return [];

  const ranges = trips.flatMap((item) => {
    const datesOfTrip = plannerItemDateSpan(item);
    if (!datesOfTrip) return [];
    const { start } = datesOfTrip;
    let { end } = datesOfTrip;
    if (item.sourceType !== "task_deadline" && !item.event.allDay && item.event.endAt) {
      // Timed commitments ending at midnight do not occupy the following date.
      end = eventLocalDate(new Date(Date.parse(item.event.endAt) - 1).toISOString()) ?? end;
    }
    const from = dates.findIndex((date) => date >= start);
    const after = dates.findIndex((date) => date > end);
    const through = after < 0 ? dates.length - 1 : after - 1;
    if (from < 0 || through < from) return [];
    return [{ item, column: firstColumn + from, span: through - from + 1, startsBefore: start < first, endsAfter: end > last }];
  }).sort((a, b) => a.column - b.column || b.span - a.span);

  const laneEnds: number[] = [];
  return ranges.map((range) => {
    const available = laneEnds.findIndex((end) => end <= range.column);
    const lane = available < 0 ? laneEnds.length : available;
    laneEnds[lane] = range.column + range.span;
    return { ...range, lane };
  });
}
