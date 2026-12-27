const dayMs = 86_400_000;
export const desktopStart = 6 * 60;
export const desktopEnd = 26 * 60;
const utcDate = (date: string) => new Date(date + "T00:00:00Z");

export function desktopISOWeek(date: string) {
  const thursday = utcDate(date);
  thursday.setUTCDate(thursday.getUTCDate() + 3 - (thursday.getUTCDay() + 6) % 7);
  return 1 + Math.floor((+thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / (7 * dayMs));
}

export function toggleDesktopCategory<T>(selected: ReadonlySet<T>, category: T | null) {
  if (category === null) return new Set<T>();
  const next = new Set(selected);
  if (next.has(category)) next.delete(category);
  else next.add(category);
  return next;
}

export function desktopCategoryVisible<T>(selected: ReadonlySet<T>, category: T) {
  return !selected.size || selected.has(category);
}

export function desktopWallMinute(date: string, time: Date) {
  const day = Date.UTC(time.getFullYear(), time.getMonth(), time.getDate());
  return (day - +utcDate(date)) / dayMs * 1440 + time.getHours() * 60 + time.getMinutes()
    + time.getSeconds() / 60;
}

export function desktopHourSlot(date: string, startedAt: string, endedAt?: string | null) {
  const rawStart = desktopWallMinute(date, new Date(startedAt));
  const rawEnd = endedAt && Date.parse(endedAt) > Date.parse(startedAt)
    ? desktopWallMinute(date, new Date(endedAt)) : rawStart;
  if (!Number.isFinite(rawStart) || rawStart >= desktopEnd || (rawEnd > rawStart ? rawEnd <= desktopStart : rawStart < desktopStart)) return null;
  const start = Math.max(desktopStart, rawStart);
  const end = Math.min(desktopEnd, Math.max(start, rawEnd));
  return { start, end, point: start === end };
}

export function packDesktopHours<T extends { start: number; end: number }>(events: T[]) {
  const ordered = events.slice().sort((a, b) => a.start - b.start || b.end - a.end);
  const result: { event: T; lane: number; columns: number }[] = [];
  let cluster: typeof result = [];
  let clusterEnd = -Infinity;
  let laneEnds: number[] = [];
  function finish() {
    for (const row of cluster) result.push({ ...row, columns: laneEnds.length });
    cluster = [];
    laneEnds = [];
  }
  for (const event of ordered) {
    const end = Math.max(event.end, event.start + 20);
    if (event.start >= clusterEnd) { finish(); clusterEnd = end; }
    else clusterEnd = Math.max(clusterEnd, end);
    let lane = laneEnds.findIndex(previousEnd => previousEnd <= event.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = end;
    cluster.push({ event, lane, columns: 0 });
  }
  finish();
  return result;
}

export function packDesktopRibbons<T extends { start: string; end: string }>(days: string[], ranges: T[]) {
  const lanes: { item: T; first: number; last: number; before: boolean; after: boolean }[][] = [];
  for (const item of ranges.slice().sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))) {
    if (!days.length || item.start > days[days.length - 1] || item.end < days[0]) continue;
    const first = days.findIndex(day => day >= item.start);
    let last = first;
    while (last + 1 < days.length && days[last + 1] <= item.end) last++;
    let lane = lanes.findIndex(row => row.every(other => other.last < first || other.first > last));
    if (lane < 0) { lane = lanes.length; lanes.push([]); }
    lanes[lane].push({ item, first, last, before: item.start < days[0], after: item.end > days[days.length - 1] });
  }
  return lanes;
}
