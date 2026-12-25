export const layers = ["work", "caf", "med", "alc", "feel"] as const;
export type InsightLayer = typeof layers[number];
export type InsightMark = {
  id: string; date: string; layer: InsightLayer; label: string;
  minute?: number; end?: number; amount?: number; detail?: string; indicators?: string[];
};
export type InsightDay = { date: string; marks: InsightMark[] };
export const enoughDays = "Not enough days yet";

export function insightValue(day: InsightDay, layer: InsightLayer) {
  const marks = day.marks.filter(mark => mark.layer === layer);
  return layer === "work" ? marks.reduce((sum, mark) => sum + (mark.amount ?? 0), 0) / 60 : marks.length;
}

export function compareInsightGroups(first: number[], second: number[]) {
  if (first.length < 5 || second.length < 5) return null;
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return { first: average(first), second: average(second), n: first.length, m: second.length };
}

export type InsightMeasure = { label: string; layer: InsightLayer; condition?: string; value: (day: InsightDay, prior?: InsightDay) => number | null };

export function insightMatrix(days: InsightDay[], measures: InsightMeasure[]) {
  return measures.flatMap((row, i) => measures.slice(0, i).map((column, j) => {
    const sample = days.flatMap((day, index) => {
      const prior = days[index - 1];
      const trigger = row.value(day, prior);
      const result = column.value(day, prior);
      return trigger === null || result === null ? [] : [{ trigger, result }];
    });
    const distinct = [...new Set(sample.map(pair => pair.trigger))].sort((a,b) => a-b);
    const split = distinct[Math.floor((distinct.length - 1) / 2)];
    const result = compareInsightGroups(sample.filter(pair => pair.trigger > split).map(pair => pair.result),
      sample.filter(pair => pair.trigger <= split).map(pair => pair.result));
    const obvious = row.label === "Coffee after 2pm" && column.label === "Coffees";
    const max = Math.max(0, ...sample.map(pair => Math.abs(pair.result)));
    const strength = result && max ? (result.first - result.second) / max : 0;
    return { key: i + ":" + j, i, j, row, column, result, obvious, strength };
  }));
}

export function insightHours(marks: InsightMark[], layer: InsightLayer) {
  const totals = Array<number>(24).fill(0);
  for (const mark of marks) {
    if (mark.layer !== layer || mark.minute === undefined) continue;
    if (layer !== "work") { totals[Math.min(23, Math.floor(mark.minute / 60))]++; continue; }
    if (mark.end === undefined || mark.end <= mark.minute) continue;
    const density = (mark.amount ?? 0) / (mark.end - mark.minute);
    for (let hour = 0; hour < 24; hour++) {
      totals[hour] += density * Math.max(0, Math.min((hour + 1) * 60, mark.end) - Math.max(hour * 60, mark.minute));
    }
  }
  return totals;
}
