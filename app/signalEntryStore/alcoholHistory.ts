export const ALCOHOL_HISTORY_COLOUR = "#A63D60";

export type AlcoholHistoryTotal = {
  date: string;
  knownUnits: number | null;
  unknownCount: number;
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
  return reconstructed ?? (entries.length ? summarizeAlcoholHistory(date, entries) : undefined);
}

export const ALCOHOL_HISTORY_UNCERTAINTIES: Record<string, string> = {
  date_uncertain: "Session date uncertain",
  drink_recall_uncertain: "One drink recalled with uncertainty",
  quantity_unknown: "Drink quantity unknown",
};
