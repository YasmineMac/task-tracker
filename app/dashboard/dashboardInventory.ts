import { attentionSection } from "../taskStore/commitments";
import { isTimeLogISODate, type Task } from "../taskStore/taskTypes";

export const inventoryFocusOptions = ["All", "Today", "Upcoming", "Ongoing"] as const;
export type InventoryFocus = typeof inventoryFocusOptions[number];

export const inventoryDefaults = { search: "", group: "commitment", sort: "attention", status: "all", category: "all", attentionOnly: false } as const;
export type InventoryFilters = {
  search: string; group: "commitment" | "category"; sort: "attention" | "title" | "deadline";
  status: string; category: string; attentionOnly: boolean;
};

export function matchesInventoryFocus(task: Task, focus: InventoryFocus, today: string) {
  if (focus === "All") return true;
  const section = attentionSection(task);
  if (focus === "Ongoing") return section === "ongoing";
  if (task.status === "completed" || section !== "deadlines" || !task.due || !isTimeLogISODate(today)) return false;
  return focus === "Today" ? task.due <= today : task.due > today;
}

export function dashboardInventory<T extends { task: Task; total: number }>(
  rows: T[], filters: InventoryFilters, inFocus: (task: Task) => boolean, deferred: (task: Task) => boolean
) {
  const term = filters.search.trim().toLocaleLowerCase();
  const visible = rows.filter(({ task }) => !task.deletedAt && !task.loggerOnly && inFocus(task) &&
    (filters.category === "all" || task.courseId === filters.category) &&
    (filters.status === "all" || task.status === filters.status) &&
    (!term || `${task.title} ${task.notes ?? ""}`.toLocaleLowerCase().includes(term)));
  if (filters.sort === "title") visible.sort((a,b) => a.task.title.localeCompare(b.task.title));
  if (filters.sort === "deadline") visible.sort((a,b) => (a.task.due || "9999-12-31").localeCompare(b.task.due || "9999-12-31"));
  const active: T[] = [], completed: T[] = [], postponed: T[] = [];
  for (const row of visible) {
    if (row.task.status === "completed") completed.push(row);
    else if (deferred(row.task) || (row.task.status === "frozen" && row.task.commitment?.type !== "ongoing")) postponed.push(row);
    else active.push(row);
  }
  return { active, completed, deferred: postponed };
}
