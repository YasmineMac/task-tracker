export const trackerSignals = ["caffeine", "vyvanse", "prozac", "creatine", "alcohol"] as const;
export type TrackerSignal = typeof trackerSignals[number];
export type TrackerPeriod = "week" | "month" | "year";
export type TrackerRecord = { date: string; amount: number | null; timestamp: string | null; category?: TrackerDrinkCategory; label?: string; quantity?: number };
export type TrackerDay = { amount: number | null; count: number; unknown: boolean; detail?: string };
export type TrackerDrinkCategory = "wine" | "beer" | "cider" | "cocktail" | "spirit" | "vermouth" | "other";
export type TrackerBar = { key: string; category?: TrackerDrinkCategory; label: string; value: number | null; partial?: boolean; future?: boolean; incomplete?: boolean };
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
  const active = (day?: TrackerDay) => !!day && (!isConsumption || (day.amount ?? 0) > 0 || day.unknown);
  const knownDates: string[] = [];
  if (first) for (let date = start; date <= end; date = shiftDate(date, 1)) knownDates.push(date);
  const logged = knownDates.flatMap((date) => {
    const day = days.get(date);
    return day ? [day] : [];
  });
  const activeDays = knownDates.filter((date) => active(days.get(date))).length;
  const total = knownDates.length && (covered || logged.length) ? sumAmounts(logged) : null;
  const partial = logged.some((day) => day.unknown) || !covered;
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
      const incomplete = metric === "amount" && samples.some((day) => day.unknown);
      return { key, label, value, future, incomplete,
        partial: value !== null && (!covered || incomplete || (granularity !== "weekday" && dates.length < calendarDates.length)) };
    });
  };

  const guideline = signal === "alcohol" ? bars("week", "amount").map((bar) => {
    const week = trackerRange(bar.key, "week", 0);
    // Compare the entire Monday–Sunday week, even when the period cuts through it.
    if (!first || !covered || week.end < first || bar.future) return { ...bar, value: null, partial: false };
    const allDays: TrackerDay[] = [];
    for (let date = week.start; date <= week.end && date <= today; date = shiftDate(date, 1)) {
      const day = days.get(date);
      if (day) allDays.push(day);
    }
    const incomplete = allDays.some((day) => day.unknown);
    return {
      ...bar,
      value: sumAmounts(allDays),
      incomplete,
      partial: week.end > today || week.start < first || incomplete,
    };
  }) : [];
  const amounts = logged.flatMap((day) => day.amount === null ? [] : [day.amount]);
  return {
    activeDays: knownDates.length && (covered || logged.length) ? activeDays : null, inactiveDays, total, partial,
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
