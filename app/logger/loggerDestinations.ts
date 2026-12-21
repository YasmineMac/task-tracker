import type { Task, TimeLog } from "../taskStore/taskTypes";

export function recentLoggerDestinations(logs: readonly TimeLog[], tasks: readonly Task[]) {
  const available = new Map(tasks.map(task => [task.id, task]));
  const latest = new Map<string, number>();
  for (const log of logs) {
    if (!available.has(log.taskId)) continue;
    const time = Date.parse(log.timing?.end ?? log.timing?.start ?? `${log.endDate ?? log.date}T${log.endTime || log.startTime || "00:00"}`);
    if (Number.isFinite(time) && time > (latest.get(log.taskId) ?? -Infinity)) latest.set(log.taskId, time);
  }
  return [...latest].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => available.get(id)!);
}

export function matchesLoggerDestination(query: string, ...labels: string[]) {
  const fold = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const searchable = fold(labels.join(" "));
  return fold(query.trim()).split(/\s+/).every(term => searchable.includes(term));
}
