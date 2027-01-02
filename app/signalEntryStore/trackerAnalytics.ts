import type { AlcoholUnitRange } from "./alcoholHistory";

function trackerUnitRange(days: readonly TrackerDay[]): AlcoholUnitRange | undefined {
  if (!days.some((day) => day.unitRange)) return undefined;
  const sum = (bound: keyof AlcoholUnitRange) => Math.round(days.reduce(
    (total, day) => total + (day.amount ?? 0) + (day.unitRange?.[bound] ?? 0), 0,
  ) * 1e6) / 1e6;
  return { min: sum("min"), max: sum("max") };
}

export const trackerSignals = ["caffeine", "vyvanse", "prozac", "creatine", "alcohol"] as const;
export type TrackerSignal = typeof trackerSignals[number];
export type TrackerPeriod = "week" | "month" | "year";
export type TrackerRecord = { date: string; amount: number | null; timestamp: string | null; orbitTime?: string; timestampQuality?: "estimated" | "verified" | "unknown"; category?: TrackerDrinkCategory; label?: string; quantity?: number };
export type TrackerDay = { amount: number | null; count: number; unknown: boolean; unitRange?: AlcoholUnitRange; detail?: string };
export type TrackerDrinkCategory = "wine" | "beer" | "cider" | "cocktail" | "spirit" | "vermouth" | "other";
export type TrackerBar = { key: string; category?: TrackerDrinkCategory; label: string; value: number | null; unitRange?: AlcoholUnitRange; partial?: boolean; future?: boolean; incomplete?: boolean };
export type TrackerRange = { start: string; end: string };

export function readTrackerSignal(value: string | null): TrackerSignal {
  return trackerSignals.find((id) => id === value) ?? "caffeine";
}

const dateAtMidnight = (date: string) => new Date(date + "T00:00:00Z");
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

function shiftDate(date: string, days: number) {
  const value = dateAtMidnight(date);
  value.setUTCDate(value.getUTCDate() + days);
  return isoDay(value);
}

function weekday(date: string) {
  return (dateAtMidnight(date).getUTCDay() + 6) % 7;
}

export function trackerRange(today: string, period: TrackerPeriod, offset: number): TrackerRange {
  if (period === "week") {
    const start = shiftDate(today, -weekday(today) + offset * 7);
    return { start, end: shiftDate(start, 6) };
  }
  const date = dateAtMidnight(today);
  const year = date.getUTCFullYear();
  if (period === "year") {
    return { start: `${year + offset}-01-01`, end: `${year + offset}-12-31` };
  }
  const month = date.getUTCMonth() + offset;
  return { start: isoDay(new Date(Date.UTC(year, month, 1))), end: isoDay(new Date(Date.UTC(year, month + 1, 0))) };
}

export function trackerScale(days: ReadonlyMap<string, TrackerDay>) {
  let maximum = 0;
  for (const day of days.values()) maximum = Math.max(maximum, day.amount ?? 0);
  return maximum > 0 ? Array.from({ length: 6 }, (_, index) => maximum * index / 5) : [0];
}

export function trackerIntensity(amount: number | null, maximum: number) {
  if (amount === null || amount <= 0 || maximum <= 0) return 0;
  // Exact interval boundaries are included in the lower intensity band.
  return Math.min(5, Math.max(1, Math.ceil(amount * 5 / maximum - 1e-10)));
}

export function trackerAmount(amount: number | null | undefined, unit: string | null | undefined, target: "mg" | "g") {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) return null;
  const normalized = unit?.trim().toLowerCase();
  if (normalized === target) return amount;
  if (target === "g" && normalized === "mg") return amount / 1000;
  return null;
}

export function trackerDailyRecords(records: TrackerRecord[]) {
  const days = new Map<string, TrackerDay>();
  for (const record of records) {
    const day = days.get(record.date) ?? { amount: null, count: 0, unknown: false };
    day.count++;
    if (record.amount === null) day.unknown = true;
    else day.amount = (day.amount ?? 0) + record.amount;
    days.set(record.date, day);
  }
  return days;
}

function sumAmounts(days: TrackerDay[]) {
  let value: number | null = days.length ? null : 0;
  for (const day of days) if (day.amount !== null) value = (value ?? 0) + day.amount;
  return value;
}

export function trackerChartTicks(bars: TrackerBar[], threshold?: number) {
  const max = Math.max(0, threshold ?? 0, ...bars.map(({ value }) => value ?? 0));
  const roughStep = (max || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = ([1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= roughStep) ?? 10) * magnitude;
  return Array.from({ length: 5 }, (_, index) => step * index);
}

export function trackerAnalytics(days: ReadonlyMap<string, TrackerDay>, range: TrackerRange, today: string, signal: TrackerSignal, covered: boolean) {
  const first = [...days.keys()].sort()[0];
  const end = range.end < today ? range.end : today;
  const start = first && first > range.start ? first : range.start;
  const isConsumption = signal === "caffeine" || signal === "alcohol";
  const active = (day?: TrackerDay) => !!day && (!isConsumption || (day.amount ?? 0) > 0 || day.unknown || day.unitRange !== undefined);
  const knownDates: string[] = [];
  if (first) for (let date = start; date <= end; date = shiftDate(date, 1)) knownDates.push(date);
  const logged = knownDates.flatMap((date) => {
    const day = days.get(date);
    return day ? [day] : [];
  });
  const activeDays = knownDates.filter((date) => active(days.get(date))).length;
  const total = knownDates.length && (covered || logged.length) ? sumAmounts(logged) : null;
  const partial = logged.some((day) => day.unknown || day.unitRange) || !covered;
  const inactiveDays = covered && knownDates.length ? knownDates.length - activeDays : null;
  let streak = 0;
  let longest = 0;
  for (const date of knownDates) {
    streak = (signal === "alcohol" ? !active(days.get(date)) : active(days.get(date))) ? streak + 1 : 0;
    longest = Math.max(longest, streak);
  }

  const bars = (granularity: "day" | "week" | "month" | "weekday", metric: "amount" | "days"): TrackerBar[] => {
    const groups = new Map<string, string[]>();
    const tracked = new Set(knownDates);
    for (let date = range.start; date <= range.end; date = shiftDate(date, 1)) {
      const key = granularity === "week" ? shiftDate(date, -weekday(date))
        : granularity === "month" ? date.slice(0, 7) + "-01"
        : granularity === "weekday" ? String(weekday(date)) : date;
      const group = groups.get(key) ?? [];
      group.push(date);
      groups.set(key, group);
    }
    const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const keys = granularity === "weekday" ? weekdayLabels.map((_, index) => String(index)) : [...groups.keys()];
    return keys.map((key) => {
      const calendarDates = groups.get(key) ?? [];
      const dates = calendarDates.filter((date) => tracked.has(date));
      const future = calendarDates.length > 0 && calendarDates.every((date) => date > today);
      const samples = dates.flatMap((date) => {
        const day = days.get(date);
        return day ? [day] : [];
      });
      const value = !dates.length || (!covered && !samples.length) ? null
        : metric === "days" ? samples.filter(active).length : sumAmounts(samples);
      const label = granularity === "weekday" ? weekdayLabels[Number(key)]
        : new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", ...(granularity === "month" ? {} : { day: "numeric" }) }).format(dateAtMidnight(key));
      const incomplete = metric === "amount" && samples.some((day) => day.unknown || day.unitRange);
      return { key, label, value, future, incomplete, ...(metric === "amount" && samples.some((day) => day.unitRange) ? { unitRange: trackerUnitRange(samples) } : {}),
        partial: value !== null && (!covered || incomplete || (granularity !== "weekday" && dates.length < calendarDates.length)) };
    });
  };

  const guideline = signal === "alcohol" ? bars("week", "amount").filter((bar) => !bar.future).flatMap((bar) => {
    const week = trackerRange(bar.key, "week", 0);
    if (!first || week.end < first) return [];
    const allDays: TrackerDay[] = [];
    for (let date = week.start; date <= week.end && date <= today; date = shiftDate(date, 1)) {
      const day = days.get(date);
      if (day) allDays.push(day);
    }
    const incomplete = allDays.some((day) => day.unknown || day.unitRange);
    return [{
      ...bar,
      value: allDays.length ? sumAmounts(allDays) : null,
      incomplete,
      ...(allDays.some((day) => day.unitRange) ? { unitRange: trackerUnitRange(allDays) } : {}),
      partial: !covered || week.end > today || week.start < first || incomplete,
    }];
  }) : [];
  const amounts = logged.flatMap((day) => day.amount === null ? [] : [day.amount]);
  return {
    activeDays: knownDates.length && (covered || logged.length) ? activeDays : null, inactiveDays, total, partial, unitRange: trackerUnitRange(logged),
    elapsedDays: knownDates.length,
    highest: amounts.length ? Math.max(...amounts) : total === 0 ? 0 : null,
    average: total !== null && covered && !partial && (signal === "caffeine" ? knownDates.length : activeDays) > 0
      ? total / (signal === "caffeine" ? knownDates.length : activeDays) : null,
    longest: covered && knownDates.length ? longest : null,
    bars, guideline,
  };
}

export function typicalTrackerTime(timestamps: (string | null)[]) {
  const minutes = timestamps.flatMap((timestamp) => {
    if (!timestamp) return [];
    const date = new Date(timestamp);
    return Number.isFinite(date.getTime()) ? [date.getHours() * 60 + date.getMinutes()] : [];
  });
  if (!minutes.length) return null;
  const angle = 2 * Math.PI / 1440;
  const sine = minutes.reduce((sum, minute) => sum + Math.sin(minute * angle), 0);
  const cosine = minutes.reduce((sum, minute) => sum + Math.cos(minute * angle), 0);
  if (Math.hypot(sine, cosine) < 1e-8) return null;
  const minute = (Math.round(Math.atan2(sine, cosine) / angle) + 1440) % 1440;
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function trackerDrinkCategory(label: string) {
  const name = label.toLowerCase();
  if (/cocktail|martini|spritz|mojito|margarita|negroni|sangria|paloma|mule/.test(name)) return "cocktail";
  if (/vermouth/.test(name)) return "vermouth";
  if (/cider/.test(name)) return "cider";
  if (/beer|lager|stout|heineken|\bipa\b/.test(name)) return "beer";
  if (/wine|prosecco|champagne|sauvignon|pinot|verdejo/.test(name)) return "wine";
  if (/vodka|\bgin\b|\brum\b|tequila|whisk(?:e)?y|brandy|pisco|raki|fireball|j[aä]germeister|liqueur|spirit/.test(name)) return "spirit";
  return "other";
}

export function trackerCoffeeLabel(
  label: string, type: string, medication: string | null | undefined,
  presets: readonly { id: string; label: string }[],
) {
  const match = (value: string) => {
    const key = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
    return presets.find((preset) => preset.id === key || preset.label.toLowerCase().replace(/[\s-]+/g, "_") === key)?.label;
  };
  return match(label) ?? (label.trim() || match(type) || type.trim() || match(medication ?? ""));
}

export function trackerDrinkRange(range: TrackerRange, date: string | null | undefined): TrackerRange {
  return date ? { start: date, end: date } : range;
}

export function rankTrackerDrinks(
  records: TrackerRecord[], range: TrackerRange, today: string, metric: "quantity" | "units" | "logs",
  unspecifiedLabel = "Drink type unspecified",
) {
  const totals = new Map<string, TrackerBar>();
  for (const record of records) {
    if (record.date < range.start || record.date > range.end || record.date > today) continue;
    const label = record.label?.trim() || unspecifiedLabel;
    const key = label.toLocaleLowerCase();
    const bar = totals.get(key) ?? { key, label, value: null, category: record.category };
    const value = metric === "logs" ? 1 : metric === "quantity" ? record.quantity : record.amount;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) bar.partial = true;
    else bar.value = (bar.value ?? 0) + value;
    totals.set(key, bar);
  }
  return [...totals.values()].sort((a, b) => ((b.value ?? -1) - (a.value ?? -1)) || a.label.localeCompare(b.label));
}

export function trackerDrinkShares(bars: TrackerBar[]) {
  const total = bars.reduce((sum, { value }) => sum + (value ?? 0), 0);
  const shares = bars.map((bar) => ({
    ...bar,
    percentage: bar.value !== null && total > 0 ? 100 * bar.value / total : null,
    displayPercentage: null as number | null,
  }));
  // Round the legend to tenths while retaining exact proportions for the slices.
  const rounding = shares.flatMap((share) => {
    if (share.percentage === null) return [];
    const tenths = share.percentage * 10;
    const floor = Math.floor(tenths);
    share.displayPercentage = floor / 10;
    return [{ share, floor, fraction: tenths - floor }];
  }).sort((a, b) => b.fraction - a.fraction);
  const remaining = 1000 - rounding.reduce((sum, item) => sum + item.floor, 0);
  for (const { share, floor } of rounding.slice(0, remaining)) share.displayPercentage = (floor + 1) / 10;
  return { total, shares };
}

export function trackerShotEquivalents(mg: number) {
  return mg / 65;
}

export const ALCOHOL_SESSION_GAP_HOURS = 6;
const DAY_MS = 86_400_000;

export type TimedTrackerDrink = { drinkType?: string; startedAt: string | null; endedAt?: string | null; alcoholUnits?: number | null };

export function identifyAlcoholSessions<T extends TimedTrackerDrink>(records: readonly T[], localDate: (date: Date) => string) {
  const unassigned: T[] = [];
  const timed = records.flatMap((record) => {
    const start = record.startedAt ? Date.parse(record.startedAt) : NaN;
    if (!Number.isFinite(start)) {
      unassigned.push(record);
      return [];
    }
    const end = record.endedAt ? Date.parse(record.endedAt) : NaN;
    return [{ record, start, end: end >= start ? end : start }];
  }).sort((a, b) => a.start - b.start);
  const sessions: { date: string; start: number; end: number; units: number | null; partial: boolean; drinks: T[] }[] = [];
  for (const drink of timed) {
    let session = sessions.at(-1);
    if (!session || drink.start - session.end > ALCOHOL_SESSION_GAP_HOURS * 3_600_000) {
      session = { date: localDate(new Date(drink.start)), start: drink.start, end: drink.end, units: null, partial: false, drinks: [] };
      sessions.push(session);
    }
    session.drinks.push(drink.record);
    session.end = Math.max(session.end, drink.end);
    const units = drink.record.alcoholUnits;
    if (typeof units === "number" && Number.isFinite(units) && units >= 0) session.units = (session.units ?? 0) + units;
    else session.partial = true;
  }
  return { sessions, unassigned };
}

export function observedSessionFinish(session: ReturnType<typeof identifyAlcoholSessions>["sessions"][number]) {
  return session.drinks.some(({ endedAt }) => endedAt && Date.parse(endedAt) === session.end) ? session.end : null;
}

export function alcoholSessionSummary(sessions: readonly ReturnType<typeof identifyAlcoholSessions>["sessions"][number][]) {
  // Evening and early-morning times occupy the same night on a noon-to-noon clock.
  const typical = (instants: number[]) => {
    const minutes = instants.map((instant) => {
      const time = new Date(instant);
      return (time.getHours() * 60 + time.getMinutes() + 720) % 1440;
    }).sort((a, b) => a - b);
    if (!minutes.length) return null;
    const minute = (Math.round((minutes[Math.floor((minutes.length - 1) / 2)] + minutes[Math.floor(minutes.length / 2)]) / 2) + 720) % 1440;
    return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  };
  return {
    start: typical(sessions.map(({ start }) => start)),
    finish: typical(sessions.flatMap((session) => observedSessionFinish(session) ?? [])),
    heaviest: sessions.reduce<(typeof sessions)[number] | null>((best, session) =>
      session.units !== null && (best?.units == null || session.units > best.units) ? session : best, null),
  };
}

export function alcoholWeeklyAverage(days: ReadonlyMap<string, TrackerDay>, today: string, covered: boolean) {
  const recorded = [...days].filter(([date, day]) => date <= today && ((day.amount ?? 0) > 0 || day.unknown || day.unitRange !== undefined)).sort(([a], [b]) => a.localeCompare(b));
  if (!recorded.length) return { value: null, weeks: 0, partial: !covered };
  const first = trackerRange(recorded[0][0], "week", 0).start;
  const last = trackerRange(recorded.at(-1)![0], "week", 0).start;
  const weeks = (Date.parse(last) - Date.parse(first)) / (7 * DAY_MS) + 1;
  const known = sumAmounts(recorded.map(([, day]) => day));
  return { value: known === null ? null : known / weeks, weeks, partial: !covered || recorded.some(([, day]) => day.unknown || day.unitRange !== undefined) };
}

const ALCOHOL_ANALYTICS_NAMES: Readonly<Record<string, string>> = {
  "cider pint": "Cider",
  "gin and tonic": "Gin and tonic",
  "hanami cocktail": "Hanami vodka lychee cocktail",
  "heineken": "Heineken",
  "heineken beer": "Heineken",
  "passion fruit martini": "Passion fruit martini",
  "gin lime basil cocktail": "Gin lime basil cocktail",
  "rubabu": "Zuma Rubabu cocktail",
  "sangria half shared jug": "Sangria",
  "sweet vermouth small glass": "Sweet vermouth",
  "verdejo small glass": "Verdejo",
  "vodka fruit juice double": "Double vodka fruit juice",
  "vodka shots": "Vodka shot",
  "white wine small glass": "White wine",
};

export function rankAlcoholDrinks(records: TrackerRecord[], range: TrackerRange, today: string, metric: "quantity" | "units" | "logs") {
  return rankTrackerDrinks(records.map((record) => {
    const name = record.label?.trim().replace(/[-/]/g, " ").replace(/&/g, " and ").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
    return { ...record, label: name ? ALCOHOL_ANALYTICS_NAMES[name.toLowerCase()] ?? name : record.label };
  }), range, today, metric);
}

export function alcoholPreferenceCategory(record: TrackerRecord) {
  const category = record.category ?? trackerDrinkCategory(record.label ?? "");
  if (category === "wine" || category === "vermouth") return "Wine";
  if (category === "spirit" || category === "cocktail") return "Spirits and spirit-based drinks";
  if (category === "beer") return "Beer";
  if (category === "cider") return "Cider";
  return "Other / unknown";
}

export function alcoholPreferences(records: TrackerRecord[], today: string) {
  const range = { start: "0000-01-01", end: today };
  const categories = records.map((record) => ({ ...record, label: alcoholPreferenceCategory(record) }));
  const quantities = trackerDrinkShares(rankTrackerDrinks(categories, range, today, "quantity")).shares;
  const units = trackerDrinkShares(rankTrackerDrinks(categories, range, today, "units")).shares;
  const leader = (shares: typeof quantities) => shares.find(({ value }) => value !== null && value > 0)?.label;
  return { quantities, units, quantityCategory: leader(quantities), unitCategory: leader(units),
    quantityDrink: leader(trackerDrinkShares(rankAlcoholDrinks(records, range, today, "quantity")).shares),
    frequentDrink: leader(trackerDrinkShares(rankAlcoholDrinks(records, range, today, "logs")).shares),
    unitDrink: leader(trackerDrinkShares(rankAlcoholDrinks(records, range, today, "units")).shares) };
}

export function alcoholSeason(date: string) {
  const month = Number(date.slice(5, 7));
  const year = Number(date.slice(0, 4));
  return {
    name: month >= 3 && month <= 5 ? "Spring" : month >= 6 && month <= 8 ? "Summer" : month >= 9 && month <= 11 ? "Autumn" : "Winter",
    year: month === 1 || month === 2 ? year - 1 : year,
  };
}

export function alcoholSeasonalPreferences(records: TrackerRecord[], today: string, days?: ReadonlyMap<string, TrackerDay>) {
  const groups = new Map<string, TrackerRecord[]>();
  for (const record of records) {
    if (record.date > today) continue;
    const { name, year } = alcoholSeason(record.date);
    const key = name === "Winter" ? `Winter ${year}–${year + 1}` : `${name} ${year}`;
    const group = groups.get(key) ?? [];
    group.push(record);
    groups.set(key, group);
  }
  return [...groups].filter(([, group]) => new Set(group.filter(({ quantity }) => typeof quantity === "number" && quantity > 0).map(({ date }) => date)).size >= 2)
    .sort(([, a], [, b]) => a.map(({ date }) => date).sort()[0].localeCompare(b.map(({ date }) => date).sort()[0]))
    .map(([label, group]) => {
      const { name, year } = alcoholSeason(group[0].date);
      const month = { Spring: "03", Summer: "06", Autumn: "09", Winter: "12" }[name];
      const start = `${year}-${month}-01`;
      const end = trackerRange(start, "month", 2).end;
      let complete = end <= today;
      for (let date = start; complete && date <= end; date = shiftDate(date, 1)) {
        const day = days?.get(date);
        complete = !!day && day.amount !== null && !day.unknown && !day.unitRange;
      }
      return { label, complete, ...alcoholPreferences(group, today) };
    });
}

export function alcoholConsumptionInsights(days: ReadonlyMap<string, TrackerDay>, today: string) {
  const logged = [...days].filter(([date]) => date <= today).sort(([a], [b]) => a.localeCompare(b));
  const first = logged[0]?.[0];
  const last = logged.at(-1)?.[0];
  const currentWeek = trackerRange(today, "week", 0).start;
  const window = (start: string, end: string) => {
    const sample: TrackerDay[] = [];
    let count = 0;
    for (let date = start; date <= end; date = shiftDate(date, 1)) {
      count++;
      const day = days.get(date);
      if (day) sample.push(day);
    }
    const drinking = sample.filter(({ amount, unknown, unitRange }) => (amount ?? 0) > 0 || unknown || unitRange !== undefined).length;
    return { units: sample.length ? sumAmounts(sample) : null, drinking,
      complete: sample.length === count && sample.every(({ amount, unknown, unitRange }) => amount !== null && !unknown && !unitRange) };
  };
  const change = (a: number, b: number) => b > 0 ? 100 * (a - b) / b : null;
  const compare = (recent: TrackerRange, previous: TrackerRange) => {
    if (!first || !last || previous.start < first || recent.start > last) return null;
    const a = window(recent.start, recent.end);
    const b = window(previous.start, previous.end);
    if (a.units === null || b.units === null) return null;
    return { recent: a, previous: b, percent: change(a.units, b.units), partial: !(a.complete && b.complete),
      intensity: a.complete && b.complete && a.drinking && b.drinking
        ? change(a.units / a.drinking, b.units / b.drinking) : null };
  };

  let eligibleWeeks = 0;
  let withinGuideline = 0;
  if (first) for (let start = trackerRange(first, "week", 0).start; start < currentWeek; start = shiftDate(start, 7)) {
    const week = window(start, shiftDate(start, 6));
    if (week.complete && week.units !== null) {
      eligibleWeeks++;
      if (week.units <= 14) withinGuideline++;
    }
  }
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  let total = 0;
  let weekend = 0;
  for (const [date, day] of logged) {
    const index = weekday(date);
    if ((day.amount ?? 0) > 0 || day.unknown || day.unitRange) weekdays[index]++;
    total += day.amount ?? 0;
    if (index >= 5) weekend += day.amount ?? 0;
  }
  const largest = Math.max(...weekdays);
  const weekdayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return {
    monthly: compare(trackerRange(today, "month", -1), trackerRange(today, "month", -2)),
    rolling: compare({ start: shiftDate(currentWeek, -28), end: shiftDate(currentWeek, -1) },
      { start: shiftDate(currentWeek, -56), end: shiftDate(currentWeek, -29) }),
    eligibleWeeks, withinGuideline,
    commonDays: largest ? weekdayNames.filter((_, index) => weekdays[index] === largest) : [],
    commonCount: largest,
    weekendShare: total > 0 ? 100 * weekend / total : null,
  };
}

export const HEAVY_ALCOHOL_SESSION_UNITS = 8;

export function alcoholOccasionInsights(sessions: Parameters<typeof alcoholSessionSummary>[0]) {
  const complete = sessions.filter(({ partial, units }) => !partial && units !== null);
  const durations = sessions.flatMap((session) => {
    const finish = observedSessionFinish(session);
    return finish === null ? [] : [(finish - session.start) / 60_000];
  }).sort((a, b) => a - b);
  const average = (values: typeof complete) => values.length ? values.reduce((sum, { units }) => sum + units!, 0) / values.length : null;
  const distinctDrinks = ({ drinks }: (typeof complete)[number]) => {
    const labels = drinks.map((drink) => drink.drinkType?.trim()).filter(Boolean);
    if (labels.length !== drinks.length) return null;
    const ranked = rankAlcoholDrinks(labels.map((label) => ({ label, date: "2000-01-01", amount: 0, timestamp: null })),
      { start: "2000-01-01", end: "2000-01-01" }, "2000-01-01", "units");
    return ranked.length;
  };
  const single = complete.filter((session) => distinctDrinks(session) === 1);
  const mixed = complete.filter((session) => (distinctDrinks(session) ?? 0) > 1);
  return {
    average: average(complete), count: complete.length,
    duration: durations.length ? (durations[Math.floor((durations.length - 1) / 2)] + durations[Math.floor(durations.length / 2)]) / 2 : null,
    durationCount: durations.length,
    heavy: complete.filter(({ units }) => units! >= HEAVY_ALCOHOL_SESSION_UNITS).length,
    mix: single.length >= 2 && mixed.length >= 2 ? { single: average(single)!, mixed: average(mixed)! } : null,
  };
}
