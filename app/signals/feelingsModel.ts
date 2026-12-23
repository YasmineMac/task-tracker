export const PICKER_INDICATORS = [
  { id: "low_appetite", label: "Low appetite", colour: "#FCB100", icon: "utensils" },
  { id: "headache", label: "Headache", colour: "#FE7877", icon: "brain" },
  { id: "jittery", label: "Jittery", colour: "#F7D021", icon: "activity" },
  { id: "high_pulse", label: "High pulse", colour: "#FB6A87", icon: "heart" },
  { id: "nauseous", label: "Nauseous", colour: "#9FF23A", icon: "waves" },
  { id: "low_energy", label: "Low energy", colour: "#99E1FF", icon: "battery" },
  { id: "wired", label: "Wired", colour: "#F7D021", icon: "zap" },
  { id: "anxious", label: "Anxiety", colour: "#C29EFF", icon: "wind" },
] as const;

export const INDICATORS = [
  ...PICKER_INDICATORS,
  { id: "stressed", label: "Stressed", colour: "#FD925E", icon: "gauge" },
] as const;
export type Indicator = typeof INDICATORS[number]["id"];
export type FeelingCoordinates = { v: number; a: number };
export type FeelingReport = FeelingCoordinates & { indicators: Indicator[] };
const colours = ["#FB6A87", "#FD925E", "#F7D021", "#E58CF0", "#FFF4DC", "#9FF23A", "#9B7BFF", "#5FA9FF", "#2ACEC6"];
export function matrixColour(v: number, a: number) {
  const x = (Math.max(-1, Math.min(1, v)) + 1) / 2, y = (1 - Math.max(-1, Math.min(1, a))) / 2;
  const rgb = [0, 0, 0]; let total = 0;
  colours.forEach((hex, i) => {
    const weight = Math.exp(-((x - i % 3 / 2) ** 2 + (y - Math.floor(i / 3) / 2) ** 2) / 0.085);
    total += weight;
    rgb.forEach((_, channel) => { rgb[channel] += parseInt(hex.slice(1 + channel * 2, 3 + channel * 2), 16) * weight; });
  });
  return `rgb(${rgb.map(value => Math.round(value / total)).join(", ")})`;
}

export function averageMatrixColour(reports: FeelingCoordinates[]) {
  if (!reports.length) return "#EDF1F7";
  const colours = reports.map(report => matrixColour(report.v, report.a).match(/\d+/g)!.map(Number));
  return `rgb(${[0, 1, 2].map(channel => Math.round(colours.reduce((sum, rgb) => sum + rgb[channel], 0) / colours.length)).join(", ")})`;
}
export const MOODS: readonly (readonly [number, number, string])[] = [
  [.90,.90,"Elated & buzzing"],[-.90,.90,"Panicky & overloaded"],[.55,.92,"Driven & energised"],[-.55,.92,"Wired & restless"],
  [.88,.58,"Excited & upbeat"],[-.88,.58,"Stressed & overwhelmed"],[.52,.60,"Motivated & energised"],[-.52,.60,"Tense & on edge"],
  [.22,.80,"Locked in"],[-.22,.80,"Overstimulated"],[.20,.42,"Alert & engaged"],[-.20,.42,"Alert & uneasy"],
  [.55,.28,"Positive & engaged"],[-.55,.28,"Irritable & scattered"],[.88,.22,"Bright & sociable"],[-.88,.22,"Frustrated"],
  [.30,.15,"Clear-headed"],[-.30,.15,"Restless mind"],[0,.92,"Racing thoughts"],[0,.60,"Keyed up"],[0,.28,"Switched on"],
  [.90,-.90,"Deeply relaxed"],[-.90,-.90,"Low & withdrawn"],[.55,-.92,"Sleepy & peaceful"],[-.55,-.92,"Mentally drained"],
  [.88,-.58,"Relaxed & content"],[-.88,-.58,"Flat & heavy"],[.52,-.60,"Calm & settled"],[-.52,-.60,"Tired & unfocused"],
  [.22,-.80,"Unhurried"],[-.22,-.80,"Sluggish"],[.20,-.40,"Calm & focused"],[-.20,-.40,"Foggy & distracted"],
  [.55,-.25,"Content & steady"],[-.55,-.25,"Low & unmotivated"],[.88,-.22,"Warm & at ease"],[-.88,-.22,"Down & discouraged"],
  [.30,-.12,"Even & settled"],[-.30,-.12,"A bit flat"],[0,-.92,"Running on empty"],[0,-.60,"Winding down"],
  [0,-.28,"Low-key"],[0,0,"Neutral & steady"],[.12,.06,"Quietly okay"],[-.12,.06,"Slightly unsettled"],
];
export function moodIndex(v: number, a: number, previous?: number) {
  const distance = (index: number) => (v - MOODS[index][0]) ** 2 + (a - MOODS[index][1]) ** 2;
  const nearest = MOODS.reduce((best, _, i) => distance(i) < distance(best) ? i : best, 0);
  return previous !== undefined && MOODS[previous] && distance(previous) - distance(nearest) <= 0.004 ? previous : nearest;
}
export function moodPhrase(v: number, a: number) { return MOODS[moodIndex(v, a)][2]; }

export function reportedIndicators(entry: { metadata?: Record<string, unknown>; feeling?: string | null }): Indicator[] {
  const report = feelingReport(entry.metadata?.stateMap);
  if (report) return report.indicators;
  const logs = Array.isArray(entry.metadata?.feelingLogs) ? entry.metadata.feelingLogs : [];
  const names = logs.flatMap(item => item && typeof item === "object" && typeof item.name === "string" ? [item.name.toLowerCase()] : []);
  if (entry.feeling) names.push(entry.feeling.toLowerCase());
  const aliases: Record<Indicator, string[]> = { low_appetite: ["low appetite"], headache: ["headache"], jittery: ["jittery", "jitteriness"], high_pulse: ["high pulse", "elevated pulse / heart symptoms"], nauseous: ["nauseous", "nausea"], low_energy: ["low energy"], wired: ["wired"], anxious: ["anxious", "anxiety"], stressed: ["stressed", "stress"] };
  return INDICATORS.filter(item => aliases[item.id].some(name => names.includes(name))).map(item => item.id);
}

// Compatibility is read-only: never rewrite legacy observations during analysis.
export function feelingReport(value: unknown): FeelingReport | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw.schema === 2) {
    if (typeof raw.v !== "number" || !Number.isFinite(raw.v) || Math.abs(raw.v) > 1 || typeof raw.a !== "number" || !Number.isFinite(raw.a) || Math.abs(raw.a) > 1 || !Array.isArray(raw.indicators) || raw.indicators.some(id => !INDICATORS.some(item => item.id === id))) return null;
    return { v: raw.v, a: raw.a, indicators: [...new Set(raw.indicators as Indicator[])] };
  }
  const position = raw.position as { x?: number; y?: number } | undefined;
  if (!position || typeof position.x !== "number" || !Number.isFinite(position.x) || position.x < 0 || position.x > 1 || typeof position.y !== "number" || !Number.isFinite(position.y) || position.y < 0 || position.y > 1) return null;
  const body = Array.isArray(raw.body) ? raw.body : [];
  const legacy: Record<string, Indicator> = { "Low appetite": "low_appetite", Headache: "headache", Jitteriness: "jittery", "Elevated pulse / heart symptoms": "high_pulse", Nauseous: "nauseous", "Low energy": "low_energy", Wired: "wired", Anxiety: "anxious", Anxious: "anxious", Stressed: "stressed" };
  const indicators = body.flatMap(name => typeof name === "string" && legacy[name] ? [legacy[name]] : []);
  if (raw.appetite === "low") indicators.push("low_appetite");
  if (typeof raw.pulseBpm === "number" && raw.pulseBpm >= 100) indicators.push("high_pulse");
  return { v: position.x * 2 - 1, a: 1 - position.y * 2, indicators: [...new Set(indicators)] };
}
