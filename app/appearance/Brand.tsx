"use client";

import { useEffect, useState } from "react";
import { defaultLogo, GR, ICO, LOGOS, resolveLogo, slots, type Gradient, type LogoConfig } from "./logo";

function LogoTile({ icon, gradient }: { icon: keyof typeof ICO; gradient: Gradient }) {
  return <span className="pineapple-logo grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: GR[gradient][1] }}>
    <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden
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
    {!compact ? <span className="min-w-0 leading-tight"><strong className="block truncate text-sm text-slate-900">Project Pineapple</strong><span className="block text-[11px] text-slate-500">Personal</span></span> : null}
  </div>;
}

export function BrandSettings({ saved, ready, save }: { saved?: LogoConfig; ready: boolean; save: (config: LogoConfig) => Promise<boolean> }) {
  const [draft, setDraft] = useState(saved ?? defaultLogo);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const patch = (change: Partial<LogoConfig>) => setDraft(previous => ({ ...previous, ...change }));
  function palette(label: string, value: Gradient, change: (value: Gradient) => void) {
    return <label className="grid min-w-0 gap-1 text-xs">{label}<select aria-label={label} value={value} onChange={e => change(e.target.value as Gradient)} className="min-h-10 min-w-0 rounded-lg bg-slate-50 px-1">
      {Object.entries(GR).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
    </select></label>;
  }
  return <fieldset disabled={busy} className="grid min-w-0 gap-3">
    <legend className="mb-2 text-sm font-semibold">Logo rotation</legend>
    <div className="grid grid-cols-4 gap-1.5 min-[420px]:grid-cols-6">
      {LOGOS.map(([icon, gradient], index) => <div key={index} className="grid min-w-0 justify-items-center gap-0.5 rounded-lg bg-slate-50 p-1">
        <button type="button" aria-label={`Keep ${icon} ${GR[gradient][0]}`} aria-pressed={draft.fixed === index} onClick={() => patch({ fixed: index })}
          className="rounded-xl aria-pressed:ring-2 aria-pressed:ring-sky-600"><LogoTile icon={icon} gradient={draft.favouriteGradients[index]} /></button>
        <button type="button" aria-label={`Favourite ${icon} ${GR[gradient][0]}`} aria-pressed={draft.favourites.includes(index)}
          onClick={() => patch({ favourites: draft.favourites.includes(index) ? draft.favourites.filter(i => i !== index) : [...draft.favourites, index].sort((a, b) => a - b) })}
          className="min-h-9 w-full rounded-md text-lg text-slate-500 aria-pressed:text-rose-600">{draft.favourites.includes(index) ? "♥" : "♡"}</button>
      </div>)}
    </div>
    <label className="grid gap-1 text-xs">Icon changes<select value={draft.iconMode} onChange={e => patch({ iconMode: e.target.value as LogoConfig["iconMode"] })} className="min-h-10 rounded-lg bg-slate-50 px-2">
      <option value="week">By day of week</option><option value="random">Random each day</option><option value="fixed">Keep one</option>
    </select></label>
    <label className="grid gap-1 text-xs">Colour follows<select value={draft.colourMode} onChange={e => patch({ colourMode: e.target.value as LogoConfig["colourMode"] })} className="min-h-10 rounded-lg bg-slate-50 px-2">
      <option value="time">Time of day</option><option value="theme">Light / Dark mode</option><option value="fav">Each favourite’s own colour</option>
    </select></label>
    {draft.colourMode === "time" ? <div className="grid grid-cols-2 gap-2">
      {(["gradients", "nightGradients"] as const).flatMap(key => slots.map((slot, i) => <div key={key + slot}>
        {palette(`${slot[0].toUpperCase()}${slot.slice(1)} · ${key === "gradients" ? "Light" : "Dark"}`, draft[key][i],
          value => patch({ [key]: draft[key].map((item, index) => index === i ? value : item) }))}
      </div>))}
    </div> : draft.colourMode === "fav" ? <div className="grid grid-cols-2 gap-2">
      {[...new Set([...draft.favourites, draft.fixed])].map(i => <div key={i}>{palette(`${LOGOS[i][0]} · ${GR[LOGOS[i][1]][0]}`, draft.favouriteGradients[i],
        value => patch({ favouriteGradients: draft.favouriteGradients.map((item, index) => index === i ? value : item) }))}</div>)}
    </div> : null}
    {!ready || failed || !saved ? <p role="status" className="text-xs text-slate-500">{failed || !ready ? "Can’t save yet. Default rotation is available." : "Defaults are active. If the workspace update is pending, changes can’t save yet."}</p> : null}
    <button type="button" disabled={!ready} className="min-h-10 justify-self-start rounded-full bg-slate-900 px-4 text-sm text-white disabled:opacity-40" onClick={async () => {
      setBusy(true);
      setFailed(!(await save(draft)));
      setBusy(false);
    }}>{busy ? "Saving…" : "Save logo settings"}</button>
  </fieldset>;
}
