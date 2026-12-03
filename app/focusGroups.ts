export type FocusGroup = { id: string; name: string };
export type FocusConfig = { groups: FocusGroup[]; assignments: Record<string, string> };

const defaults = [
  ["university", "University", ["thesis", "business course", "scaled robotics"]],
  ["career", "Career", ["job hunt", "skillset", "project bloomberg", "the yas project"]],
  ["personal", "Personal", ["life admin", "social", "spanish", "literature"]],
  ["correspondence", "Correspondence", ["correspondance"]],
] as const;

export function initialFocusConfig(categories: { id: string; label: string }[]): FocusConfig {
  const assignments: Record<string, string> = {};
  for (const { id, label } of categories) {
    const name = label.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").trim().replace(/\s+/g, " ");
    const group = defaults.find(([, , labels]) => labels.some((label) => label === name));
    if (group) assignments[id] = group[0];
  }
  return { groups: defaults.map(([id, name]) => ({ id, name })), assignments };
}

export function matchesFocus(config: FocusConfig, groupId: string, categoryId: string) {
  return groupId === "all" || config.assignments[categoryId] === groupId;
}

export function removeFocusGroup(config: FocusConfig, groupId: string): FocusConfig {
  return {
    groups: config.groups.filter(({ id }) => id !== groupId),
    assignments: Object.fromEntries(Object.entries(config.assignments).filter(([, id]) => id !== groupId)),
  };
}

export function isFocusConfig(value: unknown): value is FocusConfig {
  if (!value || typeof value !== "object" || !("groups" in value) || !Array.isArray(value.groups) ||
      !("assignments" in value) || !value.assignments || typeof value.assignments !== "object" || Array.isArray(value.assignments)) return false;
  const ids = new Set<string>();
  for (const group of value.groups) {
    if (!group || typeof group.id !== "string" || group.id === "all" || ids.has(group.id) ||
        typeof group.name !== "string" || !group.name.trim()) return false;
    ids.add(group.id);
  }
  return Object.values(value.assignments).every((id) => typeof id === "string" && ids.has(id));
}
