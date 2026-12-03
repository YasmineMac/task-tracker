import { demoTasks } from "./demoData";
import { normalizeTask } from "./taskNormalization";
import type { Task, TaskStore } from "./taskTypes";

const DEMO_TASKS_STORAGE_KEY = "task_tracker_demo_tasks_v1";

function cloneTasks(tasks: Task[]) {
  return tasks.map((task) => ({ ...task }));
}

function loadLocalDemoTasks() {
  if (typeof window === "undefined") return cloneTasks(demoTasks);

  const saved = localStorage.getItem(DEMO_TASKS_STORAGE_KEY);
  if (!saved) return cloneTasks(demoTasks);

  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return cloneTasks(demoTasks);
    return parsed.map((task) => normalizeTask(task));
  } catch (error) {
    console.warn("Failed to load demo tasks from localStorage:", error);
    return cloneTasks(demoTasks);
  }
}

export const demoTaskStore: TaskStore = {
  async loadTasks() {
    return { ok: true, tasks: loadLocalDemoTasks().filter((task) => !task.loggerOnly) };
  },

  async setAttentionDeferred(_syncCode, taskId, deferred) {
    if (typeof window === "undefined") return false;
    const tasks = loadLocalDemoTasks();
    if (!tasks.some((task) => task.id === taskId && !task.loggerOnly)) return false;
    localStorage.setItem(DEMO_TASKS_STORAGE_KEY, JSON.stringify(
      tasks.map((task) => task.id === taskId ? { ...task, attentionDeferred: deferred } : task),
    ));
    return true;
  },

  async saveTasks(tasks) {
    if (tasks.some((task) => task.loggerOnly)) return false;
    if (typeof window === "undefined") return true;
    const previous = new Map(loadLocalDemoTasks().map((task) => [task.id, task.attentionDeferred]));
    localStorage.setItem(DEMO_TASKS_STORAGE_KEY, JSON.stringify(
      tasks.map((task) => ({ ...task, attentionDeferred: previous.get(task.id) ?? task.attentionDeferred })),
    ));
    return true;
  },
};
