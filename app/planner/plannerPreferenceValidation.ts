import { logoKey } from "../appearance/logo";
import { isPlannerPreference, normalizePlannerTitle, type PlannerPreference } from "./plannerSemantics";

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const lengthBetween = (value: string, max: number) => {
  const size = [...value].length;
  return size >= 1 && size <= max;
};

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validIdentifier(value: unknown): value is string {
  return typeof value === "string" && lengthBetween(value.trim(), 512) && !/[\u0000-\u001f\u007f-\u009f]/.test(value);
}

function preferenceKeyKind(key: string) {
  if (!key || new TextEncoder().encode(key).length > 1024) return null;
  const colon = key.indexOf(":");
  if (colon < 0) return null;
  const kind = key.slice(0, colon);
  if (key === logoKey) return "brand";
  const suffix = key.slice(colon + 1);
  if (kind === "title") return suffix && normalizePlannerTitle(suffix) === suffix ? kind : null;
  if (kind !== "event" && kind !== "series" && kind !== "hidden" && kind !== "important" && kind !== "alias") return null;
  let parts: unknown;
  try { parts = JSON.parse(suffix); } catch { return null; }
  if (!Array.isArray(parts) || JSON.stringify(parts) !== suffix || !validIdentifier(parts[1])) return null;
  if (parts[0] === "google") return parts.length === 3 && validIdentifier(parts[2]) ? kind : null;
  if (kind === "alias") return null;
  if (!uuid.test(parts[1])) return null;
  if (parts[0] === "deadline") return kind !== "series" && parts.length === 2 ? kind : null;
  if (parts[0] !== "local") return null;
  if (kind === "series") return parts.length === 2 ? kind : null;
  return parts.length === 3 && (parts[2] === null || validDate(parts[2])) ? kind : null;
}

function onlyKeys(object: object, keys: string[]) {
  return Object.keys(object).every((key) => keys.includes(key));
}

export function parsePlannerPreferenceWrite(input: unknown): { key: string; value: PlannerPreference | null } | null {
  if (!input || typeof input !== "object" || !onlyKeys(input, ["key", "value"])) return null;
  const { key, value } = input as { key?: unknown; value?: unknown };
  if (typeof key !== "string") return null;
  const kind = preferenceKeyKind(key);
  if (!kind) return null;
  if (value === null) return { key, value: null };
  if (!isPlannerPreference(value) || value.kind !== kind || !lengthBetween(value.label.trim(), 512)) return null;
  if (value.kind === "brand") return onlyKeys(value, ["kind", "label", "config"]) ? { key, value } : null;
  if (value.kind === "important" || value.kind === "alias") return onlyKeys(value, ["kind", "label"]) ? { key, value } : null;
  if (value.kind === "hidden") {
    return onlyKeys(value, ["kind", "label", "date"]) && (!("date" in value) || validDate(value.date)) ? { key, value } : null;
  }
  if (!("classification" in value) || !onlyKeys(value.classification, ["category", "type"])) return null;
  if (value.kind !== "title") return onlyKeys(value, ["kind", "label", "classification"]) ? { key, value } : null;
  return onlyKeys(value, ["kind", "label", "classification", "effectiveAfter"]) &&
    key === "title:" + normalizePlannerTitle(value.label) && typeof value.effectiveAfter === "number" &&
    Number.isInteger(value.effectiveAfter) && value.effectiveAfter >= 0 && value.effectiveAfter <= 8640000000000000
    ? { key, value } : null;
}
