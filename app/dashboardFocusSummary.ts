import { attentionSection, type Commitment } from "./taskStore/commitments";

type RankedTask = {
  task: { status: string; due?: string | null; deadlineMode?: string; commitment?: Commitment };
  total: number;
};

export function summarizeDashboardFocus<Row extends RankedTask>(
  ranked: Row[],
  isDeferred: (task: Row["task"]) => boolean,
  week: string[],
) {
  const dates = new Set(week);
  const due = ranked.filter(({ task }) => attentionSection(task) === "deadlines" && task.due && dates.has(task.due)).length;
  return {
    top: ranked.find(({ task }) => !isDeferred(task) && attentionSection(task) !== "ongoing"),
    due,
    actions: ranked.filter(({ task }) => attentionSection(task) === "actions").length,
    ongoing: ranked.filter(({ task }) => attentionSection(task) === "ongoing").length,
    inProgress: ranked.filter(({ task }) => task.status === "in_progress").length,
    deferred: ranked.filter(({ task }) => isDeferred(task)).length,
  };
}
