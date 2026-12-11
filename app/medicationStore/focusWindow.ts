const MINUTE_MS = 60_000;

export const FOCUS_PHASES = [
  { minutes: 60, status: "Warming up", timeLabel: "Starts at", colour: "#e5e9ec" },
  { minutes: 45, status: "Start work now", timeLabel: "Until", colour: "#99E1FF" },
  { minutes: 75, status: "Stay on task", timeLabel: "Until", colour: "#eddbb6" },
] as const;

export const FOCUS_MINUTES = FOCUS_PHASES.reduce((total, phase) => total + phase.minutes, 0);
export const FOCUS_BOUNDARY_MINUTES = FOCUS_PHASES.reduce<number[]>(
  (boundaries, phase) => [...boundaries, boundaries[boundaries.length - 1] + phase.minutes], [0],
);

export function deriveFocusWindow(intakeTimes: readonly number[], nowMs: number) {
  let intakeMs = -Infinity;
  for (const time of intakeTimes) {
    if (Number.isFinite(time) && time <= nowMs && time > intakeMs) intakeMs = time;
  }
  if (!Number.isFinite(intakeMs)) return null;

  const boundaries = FOCUS_BOUNDARY_MINUTES.map((minutes) => intakeMs + minutes * MINUTE_MS);
  const phaseIndex = FOCUS_PHASES.findIndex((_, index) => nowMs < boundaries[index + 1]);
  const endMs = boundaries[phaseIndex < 0 ? boundaries.length - 1 : phaseIndex + 1];
  return {
    boundaries,
    phaseIndex,
    endMs,
    remainingMinutes: Math.max(0, Math.ceil((endMs - nowMs) / MINUTE_MS)),
    remainingFraction: phaseIndex < 0 ? 0 : (endMs - nowMs) / (FOCUS_PHASES[phaseIndex].minutes * MINUTE_MS),
    markerFraction: Math.min(1, (nowMs - intakeMs) / (FOCUS_MINUTES * MINUTE_MS)),
  };
}

export function formatFocusClock(timestamp: number) {
  const local = new Date(timestamp);
  return [local.getHours(), local.getMinutes()].map((part) => String(part).padStart(2, "0")).join(":");
}
