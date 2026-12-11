import { loggerDateList } from "./loggerTimeline";

export function loggerYearSummary(year: number, today: string, days: { date: string; hours: number }[]) {
  const currentYear = Number(today.slice(0, 4));
  const months = year < currentYear ? 12 : year === currentYear ? Number(today.slice(5, 7)) : 0;
  let total = 0, active = 0;
  for (const { date, hours } of days) {
    if (date.slice(0, 4) !== String(year) || date > today) continue;
    total += hours;
    if (hours > 0) active++;
  }
  return { total, active, average: months ? total / months : 0 };
}

export function yearHeatmapDates(firstRecordedDate: string | undefined, today: string, year: number) {
  const firstYear = Math.min(Number(today.slice(0, 4)), year, firstRecordedDate ? Number(firstRecordedDate.slice(0, 4)) : year);
  const start = new Date(firstYear, 0, 1);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const startDate = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
  return { dates: loggerDateList(startDate, `${Math.max(year, Number(today.slice(0, 4)))}-12-31`), firstYear };
}
