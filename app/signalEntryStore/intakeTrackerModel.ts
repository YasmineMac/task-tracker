import { dateLabel, monday, shiftDay } from "./alcoholOverviewModel";

export const intakeGuide = 400;
export type IntakePoint = {
  id: string;
  date: string;
  timestamp: string;
  name: string;
  mg: number | null;
  missed?: boolean;
};
export type IntakeDay = { date: string; entries: IntakePoint[]; total: number; unknown: boolean; missed: boolean; taken: boolean };
export const firstOfMonth = (date: string) => date.slice(0, 7) + "-01";

export function shiftMonth(date: string, delta: number) {
  const month = new Date(firstOfMonth(date) + "T00:00:00Z");
  month.setUTCMonth(month.getUTCMonth() + delta);
  return month.toISOString().slice(0, 10);
}

export function intakeDates(start: string, end: string) {
  const dates: string[] = [];
  for (let date = start; date <= end; date = shiftDay(date, 1)) dates.push(date);
  return dates;
}

export function intakeDays(entries: IntakePoint[]) {
  const groups = new Map<string, IntakeDay>();
  for (const entry of entries) {
    const day = groups.get(entry.date) ?? { date: entry.date, entries: [], total: 0, unknown: false, missed: false, taken: false };
    day.entries.push(entry);
    if (!entry.missed) {
      day.taken = true;
      day.total += entry.mg ?? 0;
      day.unknown ||= entry.mg === null;
    }
    day.missed ||= Boolean(entry.missed);
    groups.set(entry.date, day);
  }
  for (const day of groups.values()) {
    day.entries.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    day.missed &&= !day.taken;
  }
  return groups;
}

export const dateText = (date: string) => dateLabel(date, { weekday: "short", day: "numeric", month: "short" });
export const monthText = (date: string) => dateLabel(date, { month: "long", year: "numeric" });
export const minuteOf = (timestamp: string) => {
  const time = new Date(timestamp);
  return time.getHours() * 60 + time.getMinutes();
};
export function clockText(minutes: number | undefined) {
  if (minutes === undefined || !Number.isFinite(minutes)) return "–";
  const minute = (Math.round(minutes) + 1440) % 1440;
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}
export const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;

export type IntakeScale = "Days" | "Weeks" | "Months";
export function intakePeriods(dates: string[], scale: IntakeScale) {
  const groups = new Map<string, string[]>();
  for (const date of dates) {
    const key = scale === "Days" ? date : scale === "Weeks" ? monday(date) : firstOfMonth(date);
    const group = groups.get(key) ?? [];
    group.push(date);
    groups.set(key, group);
  }
  return [...groups].map(([date, dates]) => ({
    date, dates, title: scale === "Days" ? dateText(date) : scale === "Weeks" ? `Week of ${dateText(date)}` : monthText(date),
  }));
}

export function caffeineType(name: string) {
  if (/\b(?:tea|matcha|chai|mate)\b/i.test(name)) return "tea";
  if (/\b(?:red bull|monster|energy drink|rockstar|celsius)\b/i.test(name)) return "energy";
  if (/\b(?:cola|coke|pepsi)\b/i.test(name)) return "cola";
  if (/\b(?:coffee|espresso|latte|cappuccino|flat white|americano|cold brew|mocha|cortado|ristretto|macchiato|lungo)\b/i.test(name)) return "coffee";
  return "other";
}
