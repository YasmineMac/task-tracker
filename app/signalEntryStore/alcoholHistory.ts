export type AlcoholUnitRange = { min: number; max: number };

export function formatAlcoholUnitRange(range: AlcoholUnitRange) {
  return `Estimated ${range.min}–${range.max} UK units`;
}

export const ALCOHOL_HISTORY_COLOUR = "#A63D60";

export type AlcoholHistoryTotal = {
  date: string;
  knownUnits: number | null;
  unknownCount: number;
  unitRange?: AlcoholUnitRange;
  quicklogOnly?: true;
  uncertaintyFlags?: string[];
};

export function summarizeAlcoholHistory(date: string, entries: { alcoholUnits?: number | null }[]): AlcoholHistoryTotal {
  let knownUnits: number | null = null;
  let unknownCount = 0;

  for (const { alcoholUnits } of entries) {
    if (typeof alcoholUnits === "number" && Number.isFinite(alcoholUnits) && alcoholUnits >= 0) {
      knownUnits = (knownUnits ?? 0) + alcoholUnits;
    } else {
      unknownCount++;
    }
  }

  return { date, knownUnits, unknownCount };
}

export function resolveAlcoholHistoryTotal(
  date: string,
  reconstructed: AlcoholHistoryTotal | undefined,
  entries: { alcoholUnits?: number | null }[],
) {
  if (reconstructed && !reconstructed.quicklogOnly || !entries.length) return reconstructed;
  const timed = summarizeAlcoholHistory(date, entries);
  if (!reconstructed) return timed;
  return {
    ...reconstructed,
    knownUnits: timed.knownUnits === null && reconstructed.knownUnits === null
      ? null : (timed.knownUnits ?? 0) + (reconstructed.knownUnits ?? 0),
    unknownCount: timed.unknownCount + reconstructed.unknownCount,
  };
}

export const ALCOHOL_HISTORY_UNCERTAINTIES: Record<string, string> = {
  high_risk: "High-risk episode",
  first_blackout: "First reported blackout",
  aspiration_concern: "Aspiration concern",
  quantity_uncertain: "Drink quantity uncertain",
  date_uncertain: "Session date uncertain",
  drink_recall_uncertain: "One drink recalled with uncertainty",
  serving_abv_estimated: "Serving and ABV estimated",
  quantity_unknown: "Drink quantity unknown",
};

export function buildAlcoholTrackerDays(
  reconstructed: AlcoholHistoryTotal[],
  timedByDate: ReadonlyMap<string, { alcoholUnits?: number | null }[]>,
  visibleDates: ReadonlySet<string>,
) {
  const totals = new Map(reconstructed.map((day) => [day.date, day]));
  for (const [date, entries] of timedByDate) {
    const total = resolveAlcoholHistoryTotal(date, totals.get(date), entries);
    if (total) totals.set(date, total);
  }

  const visible = [...totals.values()].filter((day) => visibleDates.has(day.date));
  return new Map(visible.map((day) => {
    const units = day.unitRange ? formatAlcoholUnitRange(day.unitRange) : day.knownUnits === null ? "Units unknown"
      : `${(Math.round(day.knownUnits * 10) / 10).toFixed(1)} UK units${day.unknownCount ? " + unknown" : ""}`;
    const flags = (day.uncertaintyFlags ?? []).map((flag) => ALCOHOL_HISTORY_UNCERTAINTIES[flag] ?? flag);
    return [day.date, { ...day, detail: [units, ...flags].join(" · ") }];
  }));
}

export type AlcoholHistoryDrink = {
  id: string;
  startedAt?: string;
  orbitTime?: string;
  timestampQuality?: "estimated" | "verified";
  date: string;
  name: string;
  category: "wine" | "beer" | "cider" | "cocktail" | "spirit" | "vermouth" | "other";
  quantity: number | null;
  knownUnits: number | null;
  uncertaintyFlags: string[];
};

export type AlcoholHistoryResponse = {
  totals: AlcoholHistoryTotal[];
  drinks: AlcoholHistoryDrink[];
  coverage: { detailsAvailable: boolean; detailedDates: string[]; exactLinksAvailable: false };
};

export function archiveAlcoholDetail<T>(date: string, archive: ReadonlySet<string>, canonical: T[], timed: T[]) {
  // Archive totals and detail have an approved source. Legacy records can still be
  // inspected separately, because day-level reconciliation proves no row-level links.
  return archive.has(date) ? { records: canonical, originals: timed } : { records: canonical.length ? [...canonical, ...timed] : timed, originals: [] };
}
