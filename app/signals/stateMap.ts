export type StatePosition = { x: number; y: number };
export type StateSnapshot = {
  position: StatePosition;
  body: string[];
  bodyAbsent?: string[];
  words?: string;
  food: string;
  previousNight: string;
};
export const BODY_CONTEXT = ["Appetite", "Headache", "Jitteriness", "Elevated pulse / heart symptoms", "Low energy"] as const;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function shortText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit;
}

export function positionWithinMap(x: number, y: number): StatePosition {
  const bound = (value: number) => Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5;
  return { x: bound(x), y: bound(y) };
}

export function readStateSnapshot(value: unknown): StateSnapshot | null {
  const input = record(value);
  const position = record(input?.position);
  const validBody = (items: unknown): items is string[] => Array.isArray(items) &&
    items.length <= BODY_CONTEXT.length && items.every((item) => BODY_CONTEXT.some((name) => name === item));
  if (!input || !position || typeof position.x !== "number" || typeof position.y !== "number" ||
    !Number.isFinite(position.x) || !Number.isFinite(position.y) || position.x < 0 || position.x > 1 || position.y < 0 || position.y > 1 ||
    !validBody(input.body) || (input.bodyAbsent !== undefined &&
      (!validBody(input.bodyAbsent) || input.bodyAbsent.some((name) => (input.body as string[]).includes(name)))) ||
    (input.words !== undefined && !shortText(input.words, 240)) || !shortText(input.food, 240) || !shortText(input.previousNight, 1200)) return null;
  return { position: { x: position.x, y: position.y }, body: [...new Set(input.body)], ...(Array.isArray(input.bodyAbsent) ? { bodyAbsent: [...new Set(input.bodyAbsent as string[])] } : {}), words: typeof input.words === "string" ? input.words.trim() : "", food: input.food.trim(), previousNight: input.previousNight.trim() };
}

export function readInterpretationInput(value: unknown) {
  const input = record(value);
  const snapshot = readStateSnapshot(input?.snapshot);
  if (!snapshot || !Array.isArray(input?.vocabulary) || input.vocabulary.length > 512 ||
    !input.vocabulary.every((item) => shortText(item, 240))) return null;
  return { snapshot, vocabulary: [...new Set((input.vocabulary as string[]).map((item) => item.trim()).filter(Boolean))] };
}

export function localSignalDate(timestamp: number) {
  const date = new Date(timestamp);
  if (!Number.isFinite(+date)) return "";
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

export function relativeDay(date: string, offset: number) {
  const local = new Date(date + "T12:00:00");
  local.setDate(local.getDate() + offset);
  return localSignalDate(+local);
}

export type ContextObservation = { time: number; text: string; words?: string[]; daypart?: string | null };
export type NightBounds = { start: number; end: number };

export function stateVocabulary(entries: ContextObservation[]) {
  return [...new Set(entries.flatMap(({ text, words }) => words?.length ? words : [text])
    .map((word) => word.trim()).filter(Boolean))];
}

export function previousNightContext(entries: ContextObservation[], date: string, period?: NightBounds, observedAt = Infinity) {
  const prior = relativeDay(date, -1);
  const after = relativeDay(date, 1);
  const validPeriod = period && Number.isFinite(period.start) && period.end > period.start &&
    [prior, date].includes(localSignalDate(period.start)) && period.end <= Math.min(observedAt, Date.parse(after + "T00:00:00"));
  const candidates = entries.filter(({ time, text, words }) => Number.isFinite(time) && time <= observedAt &&
    /\b(?:insomnia|could(?:n't| not) sleep|difficulty (?:falling|staying) asleep)\b/i.test([text, ...(words ?? [])].join(" ")));
  const notes = candidates.filter(({ time, daypart }) => validPeriod ? time >= period.start && time <= period.end :
    daypart === "night" && (localSignalDate(time) === prior && new Date(time).getHours() >= 12 ||
      localSignalDate(time) === date && new Date(time).getHours() < 12))
    .sort((a, b) => a.time - b.time)
    .map(({ time, text }) => `${new Date(time).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}: ${text}`);
  return {
    coverage: validPeriod ? "explicit" : notes.length ? "night-tagged" : "unavailable",
    text: notes.join(" · ").slice(0, 1080),
  } as const;
}
