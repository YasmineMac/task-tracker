export const medicationIntakeShortcuts = [
  ["Now", 0], ["10m ago", 10], ["30m ago", 30], ["1h ago", 60],
] as const;
export const caffeineIntakeShortcuts = [
  ["Now", 0], ["30m ago", 30], ["2h ago", 120], ["3h ago", 180],
] as const;

export function intakeShortcutTimestamp(minutesAgo: number, now = Date.now()) {
  return new Date(now - minutesAgo * 60_000).toISOString();
}
