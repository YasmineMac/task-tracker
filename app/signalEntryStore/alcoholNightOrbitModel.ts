import { dubaiLocalTime, dubaiSessionDate } from "../../lib/alcoholPaste";
import { identifyAlcoholSessions, trackerDrinkCategory, type TrackerRecord } from "./trackerAnalytics";

export type OrbitDrink = {
  name: string; category: NonNullable<TrackerRecord["category"]>;
  units: number | null; minute: number; clock: string; timestamp: number;
};
export type OrbitNight = { date: string; drinks: OrbitDrink[] };
export type NightFilter = "All" | "Fri" | "Sat" | "Other";

export function groupOrbitNights(records: TrackerRecord[], year: string) {
  const timed = records.filter(record => record.timestampQuality === "estimated" || record.timestampQuality === "verified");
  const { sessions } = identifyAlcoholSessions(timed.map(record => ({
    ...record, startedAt: record.timestamp, alcoholUnits: record.amount,
  })), dubaiSessionDate);
  const byDate = new Map<string, OrbitDrink[]>();
  for (const session of sessions) {
    if (session.date.slice(0, 4) !== year) continue;
    const drinks = byDate.get(session.date) ?? [];
    const anchor = Date.parse(session.date + "T18:00:00+04:00");
    for (const record of session.drinks) {
      const timestamp = Date.parse(record.startedAt!);
      const name = record.label?.trim() || "Drink";
      drinks.push({
        name, category: record.category ?? trackerDrinkCategory(name), timestamp,
        units: record.amount !== null && Number.isFinite(record.amount) && record.amount >= 0 ? record.amount : null,
        minute: Math.max(0, Math.min(720, (timestamp - anchor) / 60_000)),
        clock: dubaiLocalTime(new Date(timestamp)).slice(11),
      });
    }
    byDate.set(session.date, drinks);
  }
  return [...byDate].sort(([a], [b]) => b.localeCompare(a)).map(([date, drinks]) => ({ date, drinks }));
}

export function filterOrbitNights(nights: OrbitNight[], filter: NightFilter) {
  return nights.filter(({ date }) => {
    const day = new Date(date + "T12:00:00Z").getUTCDay();
    return filter === "All" || (filter === "Fri" ? day === 5 : filter === "Sat" ? day === 6 : day !== 5 && day !== 6);
  });
}

export function median(values: number[]) {
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return !sorted.length ? 0 : sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function percentile(values: number[], fraction: number) {
  return values.slice().sort((a, b) => a - b)[Math.round(fraction * (values.length - 1))];
}

export function rankedDrinks(drinks: OrbitDrink[]) {
  const groups = new Map<string, OrbitDrink[]>();
  for (const drink of drinks) {
    const key = drink.name.toLowerCase();
    const group = groups.get(key) ?? [];
    group.push(drink);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length || a[0].name.localeCompare(b[0].name));
}

export function hourlyPace(nights: OrbitNight[]) {
  const bins = Array.from({ length: 12 }, () => ({ units: 0, nights: 0, drinks: [] as OrbitDrink[] }));
  for (const night of nights) {
    const seen = new Set<number>();
    for (const drink of night.drinks) {
      const hour = Math.min(11, Math.floor(drink.minute / 60));
      bins[hour].units += drink.units ?? 0;
      bins[hour].drinks.push(drink);
      seen.add(hour);
    }
    for (const hour of seen) bins[hour].nights++;
  }
  const hours = bins.map(bin => ({ ...bin, average: nights.length ? bin.units / nights.length : 0 }));
  const active = hours.filter(hour => hour.drinks.length);
  const average = active.length ? active.reduce((total, hour) => total + hour.average, 0) / active.length : 0;
  const busiest = active.length ? hours.indexOf(active.reduce((best, hour) => hour.average > best.average ? hour : best)) : -1;
  return { hours, average, busiest };
}

const roundFive = (minute: number) => Math.round(minute / 5) * 5;

export function usualOrbitNight(nights: OrbitNight[]) {
  const count = Math.round(median(nights.map(night => night.drinks.length)));
  let cumulative: number | null = null;
  const steps = Array.from({ length: count }, (_, index) => {
    const eligible = nights.filter(night => night.drinks.length > index);
    const at = eligible.map(night => night.drinks[index]);
    const ranked = rankedDrinks(at);
    const winner = ranked[0];
    const known = winner.flatMap(drink => drink.units === null ? [] : [drink.units]);
    const units = known.length ? median(known) : null;
    if (units !== null) cumulative = (cumulative ?? 0) + units;
    const following = eligible.flatMap(night => {
      const after = night.drinks[index + 1];
      return after && night.drinks[index].name.toLowerCase() === winner[0].name.toLowerCase() ? [after] : [];
    });
    const next = rankedDrinks(following)[0];
    return {
      drink: winner[0], units, cumulative, minute: roundFive(median(at.map(drink => drink.minute))),
      share: winner.length / at.length, eligible: at.length, ranked, next,
      nextShare: next ? next.length / following.length : 0,
    };
  });
  return { count, steps, end: roundFive(median(nights.map(night => night.drinks.at(-1)!.minute))) };
}
