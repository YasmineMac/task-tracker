"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { parseTheme, resolveTheme, themeOptions, themeStorageKey, type ThemePreference } from "./theme";

const changeEvent = "pineapple-theme-change";
let sessionPreference: ThemePreference | undefined;

function readPreference() {
  if (sessionPreference) return sessionPreference;
  try { return parseTheme(localStorage.getItem(themeStorageKey)); } catch { return "Light"; }
}

function subscribe(update: () => void) {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    document.documentElement.dataset.theme = resolveTheme(readPreference(), system.matches);
    update();
  };
  function onStorage(event: StorageEvent) {
    if (event.key === themeStorageKey || event.key === null) {
      sessionPreference = undefined;
      apply();
    }
  }
  window.addEventListener(changeEvent, apply);
  window.addEventListener("storage", onStorage);
  system.addEventListener("change", apply);
  return () => {
    window.removeEventListener(changeEvent, apply);
    window.removeEventListener("storage", onStorage);
    system.removeEventListener("change", apply);
  };
}

function select(value: ThemePreference) {
  sessionPreference = value;
  try { localStorage.setItem(themeStorageKey, value); } catch { /* The choice still applies for this visit. */ }
  window.dispatchEvent(new Event(changeEvent));
}

const themeIcons = { Light: Sun, Dark: Moon, Auto: Monitor };

export function AppThemeControl({ compact = false }: { compact?: boolean }) {
  const preference = useSyncExternalStore(subscribe, readPreference, () => "Light");
  return <div role="group" aria-label="Appearance" className={`grid gap-0.5 rounded-xl bg-slate-100 p-1 ${compact ? "grid-cols-1" : "grid-cols-3"}`}>
    {themeOptions.map(value => {
      const Icon = themeIcons[value];
      return <button key={value} type="button" aria-label={value} title={value} aria-pressed={preference === value}
        className="flex min-h-9 min-w-0 items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-900"
        onClick={() => select(value)}>
        <Icon size={14} aria-hidden />{compact ? null : value}
      </button>;
    })}
  </div>;
}
