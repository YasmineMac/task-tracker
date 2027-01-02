import { trackerDrinkCategory, type TrackerDay, type TrackerDrinkCategory, type TrackerRecord } from "./trackerAnalytics";

export const drinkCategories = ["wine", "vermouth", "cocktail", "spirit", "cider", "beer", "other"] as const;
const standard = { wine: 1.8, vermouth: 1.35, cocktail: 2, spirit: 1, cider: 1.6, beer: 1.7, other: 1.2 };
const dayMs = 86400000;
export const dateValue = (date: string) => new Date(date + "T12:00:00Z");
export const shiftDay = (date: string, delta: number) => new Date(+dateValue(date) + delta * dayMs).toISOString().slice(0, 10);
export const weekday = (date: string) => (dateValue(date).getUTCDay() + 6) % 7;
export const monday = (date: string) => shiftDay(date, -weekday(date));
export const dateLabel = (date: string, options: Intl.DateTimeFormatOptions) => dateValue(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
export const unitNumber = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });

export type Units = { min: number; max: number };
export const unitLabel = (units: Units | null) => !units ? "—" : units.min === units.max
  ? unitNumber.format(units.min) : `${unitNumber.format(units.min)}–${unitNumber.format(units.max)}`;
const scalar = (value: number): Units => ({ min: value, max: value });
function aggregate(values: (Units | null)[]): Units | null {
  if (!values.length) return scalar(0);
  if (!values.some(value => value !== null)) return null;
  return values.reduce<Units>((sum, value) => ({ min: sum.min + (value?.min ?? 0), max: sum.max + (value?.max ?? 0) }), scalar(0));
}
export type OverviewDrink = {
  name: string; category: TrackerDrinkCategory; units: number | null; allocated: boolean; quantity?: number;
};
export type OverviewNight = { date: string; units: Units | null; drinks: OverviewDrink[] };

export function overviewNights(days: ReadonlyMap<string, TrackerDay>, records: TrackerRecord[]) {
  const byDate = new Map<string, TrackerRecord[]>();
  for (const record of records) {
    const group = byDate.get(record.date) ?? [];
    group.push(record);
    byDate.set(record.date, group);
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, day]): OverviewNight => {
    const group = byDate.get(date) ?? [];
    const known = group.reduce((sum, drink) => sum + (drink.amount ?? 0), 0);
    const weight = group.map(drink => drink.amount === null && drink.quantity && drink.quantity > 0
      ? drink.quantity * standard[drink.category ?? trackerDrinkCategory(drink.label ?? "")] : 0);
    const totalWeight = weight.reduce((a, b) => a + b, 0);
    // Allocate only the known balance of a recorded nightly scalar. A range or an
    // unquantified drink is insufficient evidence to apportion the balance.
    const residual = !day.unitRange && day.amount !== null && group.every(drink => drink.amount !== null || (drink.quantity ?? 0) > 0)
      ? Math.max(0, day.amount - known) : 0;
    return {
      date, units: day.unitRange ? {
        min: (day.amount ?? 0) + day.unitRange.min, max: (day.amount ?? 0) + day.unitRange.max,
      } : day.amount === null ? null : scalar(day.amount),
      drinks: group.map((drink, index) => {
        const allocated = residual > 0 && weight[index] > 0 && totalWeight > 0;
        return { name: drink.label ?? "Drink", category: drink.category ?? trackerDrinkCategory(drink.label ?? ""),
          units: allocated ? residual * weight[index] / totalWeight : drink.amount, allocated, quantity: drink.quantity };
      }),
    };
  });
}

export function overviewTopDrinks(nights: OverviewNight[]) {
  const drinks = new Map<string, { name: string; category: TrackerDrinkCategory; nights: number; units: number }>();
  for (const night of nights) {
    const seen = new Set<string>();
    for (const drink of night.drinks) {
      const name = drink.name.replace(/\s+small glass$/i, "").replace(/^sweet vermouth$/i, "Vermouth").replace(/^vodka shots$/i, "Vodka shot");
      const key = name.trim().toLowerCase();
      const entry = drinks.get(key) ?? { name, category: drink.category, nights: 0, units: 0 };
      entry.nights += Number(!seen.has(key));
      entry.units += drink.units ?? 0;
      seen.add(key);
      drinks.set(key, entry);
    }
  }
  return [...drinks.values()].sort((a, b) => b.nights - a.nights || b.units - a.units || a.name.localeCompare(b.name));
}

export function overviewSummary(nights: OverviewNight[], today: string) {
  const totals = aggregate(nights.map(night => night.units));
  const weekdays = Array<number>(7).fill(0);
  nights.forEach(night => { weekdays[weekday(night.date)]++; });
  const weekCount = nights.length ? Math.floor((+dateValue(monday(today)) - +dateValue(monday(nights[0].date))) / (dayMs * 7)) + 1 : 0;
  const numericNights = nights.filter(night => night.units !== null).length;
  const divide = (count: number) => totals && count > 0 ? { min: totals.min / count, max: totals.max / count } : null;
  return { perNight: divide(numericNights), perWeek: divide(weekCount), weekdays, popular: weekdays.indexOf(Math.max(...weekdays)) };
}

export const overviewScales = ["Hours", "Days", "Weeks", "Months"] as const;
export type OverviewScale = typeof overviewScales[number];
export type OrbitReceiptDetail = { label: string; rows: { name: string; hint?: string; value?: string; category?: TrackerDrinkCategory }[]; footer?: { label: string; value: string } };
export type OverviewReceipt = { calendarDate?: string; detail?: OrbitReceiptDetail; title: string; units: Units | null; nights: OverviewNight[]; grouped: boolean };
export type OverviewBar = OverviewReceipt & { key: string; date: string; night?: OverviewNight };

export function nightReceipt(title: string, nights: OverviewNight[], grouped = true): OverviewReceipt {
  return { title, nights, units: aggregate(nights.map(night => night.units)), grouped };
}

export function timedReceipt(title: string, records: TrackerRecord[], grouped = false): OverviewReceipt {
  const byNight = new Map<string, OverviewNight>();
  for (const record of records) {
    const night = byNight.get(record.date) ?? { date: record.date, units: null, drinks: [] };
    night.drinks.push({
      name: record.label ?? "Drink",
      category: record.category ?? trackerDrinkCategory(record.label ?? ""),
      quantity: record.quantity, units: record.amount, allocated: false,
    });
    night.units = aggregate(night.drinks.map(drink => drink.units === null ? null : scalar(drink.units)));
    byNight.set(record.date, night);
  }
  return nightReceipt(title, [...byNight.values()], grouped);
}

export function receiptDrinks(receipt: OverviewReceipt) {
  const lines = new Map<string, { drink: OverviewDrink; dates: Set<string>; incompleteUnits: boolean }>();
  for (const night of receipt.nights) {
    for (const drink of night.drinks) {
      const name = drink.name.trim().replace(/\s+/g, " ");
      const key = drink.category + ":" + name.toLowerCase();
      const line = lines.get(key);
      if (!line) {
        lines.set(key, { drink: { ...drink, name }, dates: new Set([night.date]), incompleteUnits: drink.units === null });
        continue;
      }
      line.dates.add(night.date);
      line.incompleteUnits ||= drink.units === null;
      line.drink.allocated ||= drink.allocated;
      line.drink.units = line.incompleteUnits ? null : (line.drink.units ?? 0) + (drink.units ?? 0);
      line.drink.quantity = line.drink.quantity === undefined || drink.quantity === undefined
        ? undefined : line.drink.quantity + drink.quantity;
    }
  }
  return [...lines.values()].map(({ drink, dates }) => ({ ...drink, nights: dates.size }));
}

export const hourRangeLabel = (hour: number) =>
  `${String(hour).padStart(2, "0")}:00–${String((hour + 1) % 24).padStart(2, "0")}:00`;

function weekLabel(start: string) {
  const end = shiftDay(start, 6);
  const startOptions: Intl.DateTimeFormatOptions = start.slice(0, 7) === end.slice(0, 7)
    ? { day: "numeric" } : { day: "numeric", month: "short" };
  return `${dateLabel(start, startOptions)}–${dateLabel(end, { day: "numeric", month: "short" })}`;
}

export function overviewSeries(nights: OverviewNight[], timed: TrackerRecord[], scale: OverviewScale, today: string): OverviewBar[] {
  const byDate = new Map(nights.map(night => [night.date, night]));
  if (scale === "Hours") {
    const hours = new Map<number, TrackerRecord[]>();
    for (const drink of timed) {
      if (!drink.timestamp || drink.date > today) continue;
      const time = new Date(drink.timestamp);
      if (!Number.isFinite(+time)) continue;
      const key = +time - time.getMinutes() * 60000 - time.getSeconds() * 1000 - time.getMilliseconds();
      const group = hours.get(key) ?? [];
      group.push(drink);
      hours.set(key, group);
    }
    return [...hours].sort(([a], [b]) => a - b).map(([key, records]) => {
      const time = new Date(key);
      const title = `${hourRangeLabel(time.getHours())}, ${time.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
      return { ...timedReceipt(title, records), key: String(key), date: records[0].date };
    });
  }
  if (!nights.length) return [];
  const bars = new Map<string, { date: string; nights: OverviewNight[] }>();
  for (let date = nights[0].date; date <= today; date = shiftDay(date, 1)) {
    const key = scale === "Months" ? date.slice(0, 7) + "-01" : scale === "Weeks" ? monday(date) : date;
    const group = bars.get(key) ?? { date: key, nights: [] };
    const night = byDate.get(date);
    if (night) group.nights.push(night);
    bars.set(key, group);
  }
  return [...bars].map(([key, group]) => ({
    key, date: key, night: scale === "Days" ? byDate.get(key) : undefined,
    nights: group.nights, grouped: scale !== "Days", units: aggregate(group.nights.map(night => night.units)),
    title: scale === "Months" ? dateLabel(key, { month: "long", year: "numeric" })
      : scale === "Weeks" ? weekLabel(key)
      : dateLabel(key, { weekday: "short", day: "numeric", month: "short" }),
  }));
}

export function overviewWeekdays(nights: OverviewNight[]) {
  return Array.from({ length: 7 }, (_, index) => {
    const matching = nights.filter(night => weekday(night.date) === index);
    const numeric = matching.flatMap(night => night.units ? [night.units] : []);
    const total = aggregate(numeric);
    return {
      count: matching.length,
      average: total && numeric.length ? { min: total.min / numeric.length, max: total.max / numeric.length } : null,
    };
  });
}

export function overviewNightProfile(timed: TrackerRecord[]) {
  const hours = Array.from({ length: 24 }, () => ({ total: 0, logged: 0, measured: 0 }));
  const byNight = new Map<string, { first: number; last: number; measured: boolean }>();
  for (const record of timed) {
    if (!record.timestamp) continue;
    const time = new Date(record.timestamp);
    if (!Number.isFinite(+time)) continue;
    const hour = time.getHours();
    const relative = (hour < 12 ? hour + 24 : hour) + time.getMinutes() / 60 + time.getSeconds() / 3600;
    const night = byNight.get(record.date) ?? { first: relative, last: relative, measured: false };
    night.first = Math.min(night.first, relative);
    night.last = Math.max(night.last, relative);
    hours[hour].logged++;
    if (record.amount !== null) {
      night.measured = true;
      hours[hour].measured++;
      hours[hour].total += record.amount;
    }
    byNight.set(record.date, night);
  }
  const nights = [...byNight.values()];
  const numericNights = nights.filter(night => night.measured).length;
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    return (values[Math.floor((values.length - 1) / 2)] + values[Math.floor(values.length / 2)]) / 2;
  };
  return {
    timedNights: nights.length,
    hours: hours.map(hour => ({
      logged: hour.logged,
      average: numericNights && (hour.measured || !hour.logged) ? hour.total / numericNights : null,
    })),
    typical: nights.length ? { first: median(nights.map(night => night.first)), last: median(nights.map(night => night.last)) } : null,
  };
}
