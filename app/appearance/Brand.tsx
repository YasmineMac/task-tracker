"use client";

import { useEffect, useState } from "react";
import { defaultLogo, GR, ICO, resolveLogo, type Gradient, type LogoConfig } from "./logo";

export function LogoTile({ icon, gradient, className = "size-10 rounded-xl", iconSize = 23 }: { icon: keyof typeof ICO; gradient: Gradient; className?: string; iconSize?: number }) {
  return <span className={`pineapple-logo grid shrink-0 place-items-center ${className}`} style={{ background: GR[gradient][1] }}>
    <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden
      dangerouslySetInnerHTML={{ __html: ICO[icon] }} />
  </span>;
}

export function Brand({ config = defaultLogo, compact = false }: { config?: LogoConfig; compact?: boolean }) {
  const [clock, setClock] = useState({ now: 0, dark: false });
  useEffect(() => {
    const root = document.documentElement;
    const refresh = () => setClock({ now: Date.now(), dark: root.dataset.theme === "dark" });
    const observer = new MutationObserver(refresh);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { observer.disconnect(); clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, []);
  const logo = clock.now ? resolveLogo(config, clock.now, clock.dark) : { icon: "pineapple", gradient: "sunset" } as const;
  return <div aria-label="Project Pineapple" className="flex min-w-0 items-center gap-2.5">
    <LogoTile key={logo.icon + logo.gradient} {...logo} />
    {!compact ? <span className="min-w-0 leading-tight text-slate-950"><strong className="block truncate text-sm">Project Pineapple</strong><span className="block text-[11px] font-medium">Personal</span></span> : null}
  </div>;
}
