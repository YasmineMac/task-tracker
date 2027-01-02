import { ALCOHOL_SESSION_GAP_HOURS, trackerDrinkCategory, type TrackerRecord } from "./trackerAnalytics";

const hourMs = 3_600_000;

export type ReportingDrink = TrackerRecord & { instant: number; localDay: string };
export type ReportingHour = { start: number; end: number; label: string; drinks: ReportingDrink[] };
export type ReportingSession = { start: number; end: number; drinks: ReportingDrink[] };

export function reportDate(instant: number) {
  const date = new Date(instant);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, "0")).join("-");
}

export function reportTime(instant: number) {
  return new Date(instant).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function timedReportingDrinks(records: readonly TrackerRecord[]): ReportingDrink[] {
  return records.flatMap(record => {
    const timestamp = record.orbitTime ?? record.timestamp;
    const instant = timestamp ? Date.parse(timestamp) : NaN;
    return record.timestampQuality !== "unknown" && Number.isFinite(instant)
      ? [{ ...record, instant, localDay: reportDate(instant) }] : [];
  }).sort((a, b) => a.instant - b.instant);
}

export function reportingSessions(drinks: readonly ReportingDrink[]) {
  const sessions: ReportingSession[] = [];
  for (const drink of drinks) {
    const current = sessions.at(-1);
    if (!current || drink.instant - current.end >= ALCOHOL_SESSION_GAP_HOURS * hourMs) {
      sessions.push({ start: drink.instant, end: drink.instant, drinks: [drink] });
    } else {
      current.drinks.push(drink);
      current.end = drink.instant;
    }
  }
  return sessions;
}

export function reportingDayHours(drinks: readonly ReportingDrink[], date: string): ReportingHour[] {
  const hours = Array.from({ length: 24 }, (_, index): ReportingHour => ({
    start: index, end: index + 1, label: String(index).padStart(2, "0") + ":00", drinks: [],
  }));
  for (const drink of drinks) {
    if (drink.localDay === date) hours[new Date(drink.instant).getHours()].drinks.push(drink);
  }
  return hours;
}

export function reportingSessionHours(session: ReportingSession): ReportingHour[] {
  const first = new Date(session.start);
  const floor = session.start - first.getMinutes() * 60_000 - first.getSeconds() * 1000 - first.getMilliseconds();
  const hours: ReportingHour[] = [];
  for (let tick = floor; tick <= session.end; tick += hourMs) {
    // Keep the observed interval, including partial hours and empty hours.
    const start = Math.max(tick, session.start);
    hours.push({ start, end: Math.min(tick + hourMs, session.end), label: reportTime(start), drinks: [] });
  }
  for (const drink of session.drinks) hours[Math.floor((drink.instant - floor) / hourMs)].drinks.push(drink);
  return hours;
}

export function reportingAmounts(drinks: readonly ReportingDrink[]) {
  let units: number | null = drinks.length ? null : 0;
  let quantity: number | null = drinks.length ? null : 0;
  let unknownUnits = false;
  let unknownQuantity = false;
  for (const drink of drinks) {
    if (drink.amount !== null && Number.isFinite(drink.amount) && drink.amount >= 0) units = (units ?? 0) + drink.amount;
    else unknownUnits = true;
    if (typeof drink.quantity === "number" && Number.isFinite(drink.quantity) && drink.quantity > 0) quantity = (quantity ?? 0) + drink.quantity;
    else unknownQuantity = true;
  }
  return { units, quantity, unknownUnits, unknownQuantity };
}

export function reportingBreakdown(drinks: readonly ReportingDrink[]) {
  const categories = new Map<ReturnType<typeof trackerDrinkCategory>, ReportingDrink[]>();
  for (const drink of drinks) {
    const category = drink.category ?? trackerDrinkCategory(drink.label ?? "");
    const group = categories.get(category) ?? [];
    group.push(drink);
    categories.set(category, group);
  }
  return [...categories].map(([category, group]) => ({ category, ...reportingAmounts(group) }));
}
