import { dailyTimelineRange } from "./loggerDay";
import type { LoggerDay } from "./loggerTimeline";

export function monthTimelineHours(days: LoggerDay[]) {
  let first = 8, last = 22;
  for (const day of days) {
    const { start, end } = dailyTimelineRange(day);
    first = Math.min(first, new Date(start).getHours());
    last = Math.max(last, end === day.end ? 24 : new Date(end).getHours());
  }
  return { first, last };
}

export function monthWorkingSummary(days: Pick<LoggerDay, "date" | "hours">[], today: string) {
  let total = 0, active = 0, elapsed = 0, elapsedHours = 0;
  for (const { date, hours } of days) {
    total += hours;
    if (hours > 0) active++;
    if (date <= today) {
      elapsed++;
      elapsedHours += hours;
    }
  }
  return { total, active, average: elapsed ? elapsedHours / elapsed : 0 };
}

export function monthHeatIntensity(hours: number) {
  return Math.min(1, Math.max(0, hours / 12));
}
