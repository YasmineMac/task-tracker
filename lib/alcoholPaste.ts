export const pasteLimit = 10_000;
export const drinkServings = {
  wine: [175, 12], beer: [330, 5], cider: [330, 5], cocktail: [150, 12],
  spirit: [25, 40], vermouth: [75, 18], other: [150, 10],
} as const;
export type PasteDrink = {
  name: string;
  category: keyof typeof drinkServings;
  quantity: number | null;
  serving_ml: number | null;
  abv: number | null;
  started_at: string | null;
  session_start_date: string | null;
};

export const roundUnits = (amount: number) => Math.round(amount * 100) / 100;
export function estimateDrink(drink: Pick<PasteDrink, "category" | "quantity" | "serving_ml" | "abv">) {
  const [defaultServing, defaultAbv] = drinkServings[drink.category];
  const serving = drink.serving_ml ?? defaultServing;
  const abv = drink.abv ?? defaultAbv;
  return {
    serving, abv,
    units: drink.quantity === null ? null : roundUnits(drink.quantity * serving * abv / 1000),
    estimated: drink.serving_ml === null || drink.abv === null,
  };
}

export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const time = new Date(value + "T00:00:00Z");
  return Number.isFinite(+time) && time.toISOString().slice(0, 10) === value;
}

export function shiftDubaiDate(date: string, days: number) {
  return new Date(Date.parse(date + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);
}

export function dubaiLocalTime(timestamp: Date) {
  return new Date(+timestamp + 4 * 3_600_000).toISOString().slice(0, 16);
}

export function dubaiSessionDate(timestamp: Date) {
  const local = dubaiLocalTime(timestamp);
  return shiftDubaiDate(local.slice(0, 10), Number(local.slice(11, 13)) < 6 ? -1 : 0);
}

export function normalizePasteDrink(value: unknown): PasteDrink {
  if (!value || typeof value !== "object") throw new Error("Invalid drink.");
  const row = value as Record<string, unknown>;
  const name = typeof row.name === "string" ? row.name.trim() : "";
  if (!name || name.length > 120 || typeof row.category !== "string" || !Object.hasOwn(drinkServings, row.category)) {
    throw new Error("Enter a drink name and category.");
  }
  const number = (value: unknown, max: number) => {
    if (value == null) return null;
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > max) throw new Error("Check quantity, serving size and ABV.");
    return value;
  };
  let instant = null;
  if (row.started_at != null) {
    if (typeof row.started_at !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(row.started_at) ||
        !validDate(row.started_at.slice(0, 10)) || !Number.isFinite(Date.parse(row.started_at))) {
      throw new Error("Enter a valid Dubai date and time.");
    }
    instant = new Date(row.started_at);
  }
  return {
    name, category: row.category as PasteDrink["category"], quantity: number(row.quantity, 100),
    serving_ml: number(row.serving_ml, 2000), abv: number(row.abv, 100),
    started_at: instant?.toISOString() ?? null,
    session_start_date: instant ? dubaiSessionDate(instant) : validDate(row.session_start_date) ? row.session_start_date : null,
  };
}

function drinkWords(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").match(/[a-z0-9]+/g)
    ?.filter(word => !["glass", "glasses", "of", "shot", "shots", "small", "large"].includes(word))
    .map(word => word.replace(/s$/, "")) ?? [];
}

export type LoggedDrink = { name: string; date: string; time: string | null };
export function possiblePasteDuplicate(drink: PasteDrink, records: LoggedDrink[]) {
  const words = drinkWords(drink.name);
  return words.length > 0 && records.some(record => {
    const recordDate = record.time && Number.isFinite(Date.parse(record.time)) ? dubaiSessionDate(new Date(record.time)) : record.date;
    if (recordDate !== drink.session_start_date) return false;
    const existing = drinkWords(record.name);
    const matches = (left: string[], right: string[]) => left.length > 0 && left.every(word => right.includes(word));
    if (!matches(words, existing) && !matches(existing, words)) return false;
    return !drink.started_at || !record.time || Math.abs(Date.parse(drink.started_at) - Date.parse(record.time)) <= 30 * 60_000;
  });
}

export function pasteClockContext(now: Date) {
  const local = dubaiLocalTime(now);
  const date = local.slice(0, 10);
  const rangeStart = (local.slice(11) < "21:00" ? shiftDubaiDate(date, -1) : date) + "T21:00+04:00";
  return `Current Dubai local time: ${local}+04:00. Current night: ${dubaiSessionDate(now)}. For “from 9pm until now” without another date, use the latest 21:00 at or before the reference time (${rangeStart}). “Night of the 23rd to 24th” starts on the 23rd; explicitly timed drinks before 06:00 on the 24th belong to that night. A range does not timestamp individual drinks. Use null when the actual date, time or quantity cannot be established. Treat midnight through 05:59 as part of the previous night.`;
}
