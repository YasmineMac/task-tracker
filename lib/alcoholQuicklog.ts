import { createHash, randomInt, timingSafeEqual } from "node:crypto";

export const quicklogSource = "gpt_quicklog_v1";
export const quicklogZone = "Asia/Dubai";
const servings = {
  wine: [175, 12], beer: [330, 5], cider: [330, 5], cocktail: [150, 12],
  spirit: [25, 40], vermouth: [75, 18], other: [150, 10],
} as const;

export function authorisedQuicklog(header: string | null, secret: string | undefined) {
  const token = header?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!secret || !token) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(token), digest(secret));
}

const dateFormat = new Intl.DateTimeFormat("en-CA", { timeZone: quicklogZone, year: "numeric", month: "2-digit", day: "2-digit" });
export function quicklogDate(time: Date) {
  const fields = Object.fromEntries(dateFormat.formatToParts(time).map(part => [part.type, part.value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}
export const roundUnits = (amount: number) => Math.round(amount * 100) / 100;

function parseTimestamp(value: unknown, now: Date) {
  if (value === undefined) return now;
  if (typeof value !== "string") return null;
  const components = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!components) return null;
  const date = new Date(components[1] + "T00:00:00Z");
  const timestamp = new Date(value);
  return Number.isFinite(+date) && date.toISOString().startsWith(components[1]) && Number.isFinite(+timestamp) ? timestamp : null;
}

export function prepareQuicklog(value: unknown, now: Date, syncCode: string) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 30) throw new Error("Send between 1 and 30 drinks.");
  const ignoredFields = new Set<string>();
  const rows = value.map((drink, index) => {
    const invalid = (message: string): never => { throw new Error(`Drink ${index + 1}: ${message}`); };
    if (!drink || typeof drink !== "object" || Array.isArray(drink)) return invalid("expected an object.");
    const allowed = ["name", "category", "quantity", "serving_ml", "abv", "started_at", "note", "feeling"];
    if (Object.keys(drink).some(key => !allowed.includes(key))) return invalid("unexpected field.");
    for (const field of ["feeling", "note"]) {
      if (Object.hasOwn(drink, field)) ignoredFields.add(field);
    }
    const name = typeof drink.name === "string" ? drink.name.trim() : "";
    if (!name || name.length > 120 || [...name].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return invalid("invalid name.");
    const category = drink.category as keyof typeof servings;
    if (typeof category !== "string" || !Object.hasOwn(servings, category)) return invalid("invalid category.");
    const bounded = (n: unknown, max: number): n is number => typeof n === "number" && Number.isFinite(n) && n > 0 && n <= max;
    const [defaultServing, defaultAbv] = servings[category];
    const serving = drink.serving_ml === undefined ? defaultServing : drink.serving_ml;
    const abv = drink.abv === undefined ? defaultAbv : drink.abv;
    const quantity = drink.quantity;
    if (!bounded(quantity, 100) || !bounded(serving, 2000) || !bounded(abv, 100)) return invalid("invalid quantity, serving or ABV.");
    const time = parseTimestamp(drink.started_at, now);
    if (!time) return invalid("started_at must be a valid ISO timestamp with a timezone.");
    return {
      sync_code: syncCode, session_start_date: quicklogDate(time), source_id: quicklogSource,
      source_row: randomInt(1, 2_147_483_647), drink_category: category, drink_name: name, quantity,
      estimated_serving_ml: serving, estimated_abv_percent: abv, estimated_uk_units: roundUnits(quantity * serving * abv / 1000),
      session_timezone: quicklogZone, started_at: time.toISOString(), timestamp_quality: "unknown",
      uncertainty_flags: drink.serving_ml === undefined || drink.abv === undefined ? ["serving_abv_estimated"] : [],
    };
  });
  return { rows, ignoredFields: ["feeling", "note"].filter(field => ignoredFields.has(field)) };
}

export function createQuicklogLimiter(limit = 30) {
  const windowMs = 3_600_000;
  let timestamps: number[] = [];
  return (now: number) => {
    timestamps = timestamps.filter(timestamp => timestamp > now - windowMs);
    if (timestamps.length >= limit) return Math.ceil((timestamps[0] + windowMs - now) / 1000);
    timestamps.push(now);
    return 0;
  };
}
