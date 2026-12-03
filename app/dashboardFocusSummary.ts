type RankedTask = {
  task: { status: string; due?: string | null };
  total: number;
};

export function summarizeDashboardFocus<Row extends RankedTask>(
  ranked: Row[],
  isDeferred: (task: Row["task"]) => boolean,
  week: string[],
) {
  const dates = new Set(week);
  const due = ranked.filter(({ task }) => task.due && dates.has(task.due)).length;
  return {
    top: ranked.find(({ task }) => !isDeferred(task)),
    due,
    inProgress: ranked.filter(({ task }) => task.status === "in_progress").length,
    deferred: ranked.filter(({ task }) => isDeferred(task)).length,
  };
}
