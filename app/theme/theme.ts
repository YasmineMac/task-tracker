export const themeOptions = ["Light", "Dark", "Auto"] as const;
export type ThemePreference = typeof themeOptions[number];

// Retain the existing device setting when promoting it to the whole app.
export const themeStorageKey = "pineapple:signals-theme";

export function parseTheme(value: string | null): ThemePreference {
  return value === "Dark" || value === "Auto" ? value : "Light";
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean) {
  return preference === "Dark" || (preference === "Auto" && systemDark) ? "dark" : "light";
}

// Run synchronously in the document head, before any page content is painted.
export const themeBootstrap = `try {
  const preference = localStorage.getItem(${JSON.stringify(themeStorageKey)});
  const dark = preference === "Dark" || (preference === "Auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
} catch {}`;
