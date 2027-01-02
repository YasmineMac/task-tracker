export type HistorySignal = "vyvanse" | "prozac" | "caffeine" | "alcohol" | "feelings" | "creatine" | "other";
export type HistoryPeriod = "Day" | "Week" | "Month" | "Year" | "All";

export type HistoryFilters = { signals: HistorySignal[]; query: string; date: string; period: HistoryPeriod };

export type HistoryRecord = {
  id: string;
  signal: HistorySignal;
  title: string;
  searchText?: string;
  timestamp?: string;
  timeEstimated?: boolean;
  amount?: number | null;
  unit?: string;
  estimated?: boolean;
  includedInAlcoholTotal?: boolean;
  open?: () => void;
};

export type HistoryDay = {
  date: string;
  records: HistoryRecord[];
  alcohol?: { knownUnits: number | null; unknownCount: number; unitRange?: { min: number; max: number } };
};

const numberFormat = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3 });

function dateAtNoon(value: string) {
  return new Date(value + "T12:00:00");
}

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, "0")).join("-");
}

export function historyBoundary(date: string, period: HistoryPeriod, offset = 0) {
  const cursor = dateAtNoon(date);
  if (period === "Week") cursor.setDate(cursor.getDate() - (cursor.getDay() + 6) % 7 + offset * 7);
  if (period === "Month") cursor.setMonth(cursor.getMonth() + offset, 1);
  if (period === "Year") cursor.setMonth(offset * 12, 1);
  if (period === "Day") cursor.setDate(cursor.getDate() + offset);
  return dateKey(cursor);
}

export function filterHistory(days: HistoryDay[], filters: HistoryFilters, today: string) {
  const anchor = filters.date || today;
  const start = historyBoundary(anchor, filters.period);
  const end = historyBoundary(anchor, filters.period, 1);
  const query = filters.query.trim().toLocaleLowerCase();
  const selected = (signal: HistorySignal) => !filters.signals.length || filters.signals.includes(signal);

  return days.flatMap(day => {
    if (filters.period !== "All" && (day.date < start || day.date >= end)) return [];
    const records = day.records.filter(record => selected(record.signal) &&
      (!query || [record.title, record.searchText].filter(Boolean).join(" ").toLocaleLowerCase().includes(query)))
      .sort((a, b) => (a.timestamp ? Date.parse(a.timestamp) : Infinity) - (b.timestamp ? Date.parse(b.timestamp) : Infinity));
    const alcohol = selected("alcohol") && !query ? day.alcohol : undefined;
    return records.length || alcohol ? [{ ...day, records, alcohol }] : [];
  }).sort((a, b) => b.date.localeCompare(a.date));
}

export function historyClockPosition(timestamp: string) {
  const date = new Date(timestamp);
  const minutes = (date.getHours() * 60) + date.getMinutes() + date.getSeconds() / 60;
  return Number.isFinite(minutes) ? minutes / 14.4 : null;
}

export function historyQuantity(amount: number, unit: string, estimated?: boolean) {
  return (estimated ? "~" : "") + numberFormat.format(amount) + (unit ? " " + unit : "");
}

export function historySummary(day: HistoryDay, signal: HistorySignal) {
  const records = day.records.filter(record => record.signal === signal);
  if (signal === "alcohol" && day.alcohol) {
    const { knownUnits, unknownCount, unitRange } = day.alcohol;
    const estimated = records.some(record => record.estimated && record.includedInAlcoholTotal !== false);
    if (unitRange) return "~" + numberFormat.format(unitRange.min) + "–" + numberFormat.format(unitRange.max) + " u";
    return knownUnits === null ? "Units unavailable" : historyQuantity(knownUnits, "u", estimated) + (unknownCount ? " + unknown" : "");
  }
  if (!records.length) return null;

  const amounts = new Map<string, { amount: number; estimated: boolean }>();
  let unknown = false;
  for (const record of records) {
    if (record.includedInAlcoholTotal === false) continue;
    if (record.amount == null || !Number.isFinite(record.amount) || !record.unit) {
      unknown = true;
      continue;
    }
    const previous = amounts.get(record.unit);
    amounts.set(record.unit, { amount: (previous?.amount ?? 0) + record.amount, estimated: Boolean(previous?.estimated || record.estimated) });
  }
  if (!amounts.size) return signal === "alcohol" ? "Units unavailable" : records.length + (signal === "feelings" ? (records.length === 1 ? " check-in" : " check-ins") : (records.length === 1 ? " record" : " records"));
  const totals = [...amounts].map(([unit, value]) => historyQuantity(value.amount, unit, value.estimated));
  return totals.join(" · ") + (unknown ? " + unknown" : "");
}
