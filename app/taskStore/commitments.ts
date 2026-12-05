import { isClosedTimeLog, isTimeLogISODate, type TimeLog } from "./taskTypes";

export const editorFields = {
  deadline: "Deadline", priority: "Priority", duration: "Estimated duration",
  difficulty: "Difficulty", activity: "Activity type", notes: "Notes",
  checklist: "Checklist", logged: "Logged time", target: "Weekly time target",
};
export type EditorField = keyof typeof editorFields;
export type CommitmentType = "task" | "ongoing";
export type Commitment = { type: CommitmentType; weeklyTarget?: number | null };
export type CategoryTemplate = { type: CommitmentType; fields: EditorField[]; weeklyTarget: number | null };

const taskFields: EditorField[] = ["deadline", "priority", "duration", "difficulty", "activity", "notes", "checklist", "logged"];
const ongoingFields: EditorField[] = ["target", "logged", "notes", "checklist"];

export function validWeeklyTarget(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 168;
}

export function readCommitment(value: unknown): Commitment | undefined {
  if (!value || typeof value !== "object" || !("type" in value) ||
      (value.type !== "task" && value.type !== "ongoing")) return;
  const target = "weeklyTarget" in value ? value.weeklyTarget : undefined;
  if (target === null) return { type: value.type, weeklyTarget: null };
  return validWeeklyTarget(target) ? { type: value.type, weeklyTarget: target } : { type: value.type };
}

export function readCategoryTemplate(value: unknown): CategoryTemplate | undefined {
  const commitment = readCommitment(value);
  if (!commitment || !value || typeof value !== "object" || !("fields" in value) || !Array.isArray(value.fields)) return;
  return {
    type: commitment.type,
    weeklyTarget: commitment.weeklyTarget ?? null,
    fields: [...new Set(value.fields.filter((field): field is EditorField =>
      typeof field === "string" && Object.prototype.hasOwnProperty.call(editorFields, field)))],
  };
}

export function defaultCategoryTemplate(label = ""): CategoryTemplate {
  const name = label.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").trim().replace(/\s+/g, " ");
  if (name === "skillset" || name === "job hunt") return {
    type: "ongoing", fields: name === "job hunt" ? [...ongoingFields, "priority"] : ongoingFields, weeklyTarget: null,
  };
  if (name === "correspondance" || name === "correspondence") return {
    type: "task", fields: ["deadline", "priority", "notes"], weeklyTarget: null,
  };
  return { type: "task", fields: taskFields, weeklyTarget: null };
}

export function fieldsForCommitment(template: CategoryTemplate, type: CommitmentType): EditorField[] {
  return template.type === type ? template.fields : type === "ongoing" ? ongoingFields : taskFields;
}

export function weeklyTargetFor(commitment: Commitment | undefined, template?: CategoryTemplate) {
  return commitment?.weeklyTarget === undefined ? template?.weeklyTarget ?? null : commitment.weeklyTarget;
}

export function attentionSection(task: { commitment?: Commitment; due?: string | null; deadlineMode?: string }) {
  if (task.commitment?.type === "ongoing") return "ongoing";
  return task.deadlineMode !== "vision" && isTimeLogISODate(task.due) ? "deadlines" : "actions";
}

export function deadlineCountdown(due: string, today: string) {
  if (!isTimeLogISODate(due) || !isTimeLogISODate(today)) return "";
  const days = (Date.parse(due) - Date.parse(today)) / 86400000;
  return days < 0 ? "Overdue" : days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due in ${days} days`;
}

export function commitmentLogTotals(logs: TimeLog[], week: string[]) {
  const dates = new Set(week);
  const seen = new Set<string>();
  const totals = new Map<string, { hours: number; weekHours: number; lastDate: string }>();
  for (const log of logs) {
    if (seen.has(log.id) || !log.taskId || !isClosedTimeLog(log)) continue;
    seen.add(log.id);
    const total = totals.get(log.taskId) ?? { hours: 0, weekHours: 0, lastDate: "" };
    total.hours += log.hours!;
    if (dates.has(log.date)) total.weekHours += log.hours!;
    if (isTimeLogISODate(log.date)) total.lastDate = log.date > total.lastDate ? log.date : total.lastDate;
    totals.set(log.taskId, total);
  }
  return totals;
}
