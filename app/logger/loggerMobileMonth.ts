import { clockHours, loggerDateList, loggerDay, localLogDate, type DaySession } from "../timeLogStore/loggerTimeline";

export type MonthSession = { date: string; session: DaySession; hours: number };
export const historyScales = ["Days", "Weeks", "Months"] as const;
export type HistoryScale = typeof historyScales[number];
export const loggerMonthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
export const loggerShortDay = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const loggerLocalDay = (date: string) => new Date(date + "T00:00:00");
export const totalMonthHours = (rows: MonthSession[]) => rows.reduce((total, row) => total + row.hours, 0);

export function monthRows(index: Map<string, DaySession[]>, dates: string[]) {
  return dates.flatMap(date => loggerDay(date, index.get(date)).sessions
    .filter(session => session.hours > 0 || session.parts.length)
    .map(session => ({ date, session, hours: session.hours })));
}

export function loggerMonthHourRows(rows: MonthSession[]) {
  const buckets: MonthSession[][] = Array.from({ length: 24 }, () => []);
  const ticksByDay = new Map<string, ReturnType<typeof clockHours>>();
  for (const row of rows) {
    const work = row.session.parts.filter(part => part.kind === "work");
    if (!work.length) continue;
    const ticks = ticksByDay.get(row.date) ?? clockHours(loggerDay(row.date));
    ticksByDay.set(row.date, ticks);
    const hours = Array<number>(24).fill(0);
    for (const { timestamp, hour } of ticks) {
      for (const part of work) {
        hours[Number(hour)] += Math.max(0, Math.min(timestamp + 3_600_000, part.end) - Math.max(timestamp, part.start)) / 3_600_000;
      }
    }
    hours.forEach((amount, hour) => {
      if (amount > 0) buckets[hour].push({ ...row, hours: amount });
    });
  }
  return buckets;
}

export function loggerMonthHistory(index: Map<string, DaySession[]>, today: string, scale: HistoryScale) {
  const first = [...index.keys()].filter(date => date <= today).sort()[0];
  if (!first) return [];
  const periods = new Map<string, MonthSession[]>();
  for (const date of loggerDateList(first, today)) {
    const day = loggerLocalDay(date);
    if (scale === "Weeks") day.setDate(day.getDate() - (day.getDay() + 6) % 7);
    const key = scale === "Months" ? date.slice(0, 7) + "-01" : localLogDate(day);
    const rows = periods.get(key) ?? [];
    // Empty dates still occupy a chronological slot.
    rows.push(...monthRows(index, [date]));
    periods.set(key, rows);
  }
  return [...periods].map(([date, rows]) => ({ date, rows, hours: totalMonthHours(rows) }));
}
