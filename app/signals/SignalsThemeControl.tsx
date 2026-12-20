"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, SunMoon } from "lucide-react";

type Theme = "Light" | "Dark" | "Auto";
const themes: Theme[] = ["Light", "Dark", "Auto"];
const key = "pineapple:signals-theme";

export function SignalsThemeControl() {
  const [theme, setTheme] = useState<Theme>("Light");
  useEffect(() => {
    try {
      const stored = localStorage.getItem(key);
      if (themes.includes(stored as Theme)) setTheme(stored as Theme);
    } catch { /* A blocked device store leaves the default Light theme. */ }
  }, []);
  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.dataset.signalsTheme = theme === "Auto" ? (system.matches ? "dark" : "light") : theme.toLowerCase();
    };
    update();
    system.addEventListener("change", update);
    return () => {
      system.removeEventListener("change", update);
      delete document.documentElement.dataset.signalsTheme;
    };
  }, [theme]);
  const next = themes[(themes.indexOf(theme) + 1) % themes.length];
  const Icon = theme === "Light" ? Sun : theme === "Dark" ? Moon : SunMoon;
  return <button type="button" aria-label={`Signals theme: ${theme}. Switch to ${next}`} title={`Theme: ${theme} · Switch to ${next}`} onClick={() => {
    setTheme(next);
    try { localStorage.setItem(key, next); } catch { /* The choice still applies for this visit. */ }
  }} className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500">
    <Icon size={18} strokeWidth={1.5} aria-hidden />
  </button>;
}
