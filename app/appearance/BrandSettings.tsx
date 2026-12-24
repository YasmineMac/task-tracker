"use client";

import { useId, useRef, useState, type PointerEvent } from "react";
import { CalendarDays, Check, Clock3, Moon, Palette, Pin, Shuffle, Sun, SunMoon } from "lucide-react";
import { LogoTile } from "./Brand";
import { defaultLogo, GR, ICO, LOGOS, resolveLogo, sharedLogoDay, type Gradient, type LogoConfig } from "./logo";

const periods = [
  { name: "Morning", start: 5, end: 11 },
  { name: "Midday", start: 11, end: 16 },
  { name: "Evening", start: 16, end: 20 },
  { name: "Night", start: 20, end: 29 },
];
const iconModes = [["week", CalendarDays, "Daily"], ["random", Shuffle, "Shuffle"], ["fixed", Pin, "Keep one"]] as const;
const colourModes = [["time", Clock3, "Time"], ["theme", SunMoon, "Theme"], ["fav", Palette, "Own"]] as const;
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const icons = Object.keys(ICO) as (keyof typeof ICO)[];

function point(hour: number) {
  const angle = hour / 24 * Math.PI * 2 - Math.PI / 2;
  return [118 + 104 * Math.cos(angle), 118 + 104 * Math.sin(angle)];
}

function arc(start: number, end: number) {
  const [x1, y1] = point(start + .25);
  const [x2, y2] = point(end - .25);
  return `M${x1} ${y1} A104 104 0 0 1 ${x2} ${y2}`;
}

function timeLabel(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function BrandSettings({ saved, ready, save }: { saved?: LogoConfig; ready: boolean; save: (config: LogoConfig) => Promise<boolean> }) {
  const [draft, setDraft] = useState(saved ?? defaultLogo);
  const [now] = useState(Date.now);
  const [minutes, setMinutes] = useState(() => new Date(now).getHours() * 60 + new Date(now).getMinutes());
  const [dark, setDark] = useState(() => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark");
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [ownIcon, setOwnIcon] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const ringRef = useRef<SVGSVGElement>(null);
  const ringId = useId();
  const hour = minutes / 60;
  const weeklyToday = (sharedLogoDay(now) + 3) % 7;
  const paletteField = dark ? "nightGradients" : "gradients";
  const palette = draft[paletteField];
  const timeMode = draft.colourMode === "time";
  const editOwn = draft.colourMode === "fav" ? ownIcon : null;
  const editingIndex = timeMode ? selectedSlot : editOwn;
  const swatchField = timeMode ? paletteField : "favouriteGradients";
  const preview = resolveLogo(draft, now, dark, hour);
  const hero = editOwn === null ? preview : { icon: LOGOS[editOwn][0], gradient: draft.favouriteGradients[editOwn] };
  const [dotX, dotY] = point(hour);

  function seekFromPointer(event: PointerEvent<SVGCircleElement>) {
    const bounds = ringRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    const turn = Math.atan2(dx, -dy) / (2 * Math.PI);
    setMinutes((Math.round(turn * 96) * 15 + 1440) % 1440);
    setSelectedSlot(null);
  }

  function selectIcon(icon: keyof typeof ICO) {
    const selected = draft.iconMode === "fixed" ? (LOGOS[draft.fixed][0] === icon ? draft.fixed : undefined)
      : draft.favourites.find(index => LOGOS[index][0] === icon);
    const index = selected ?? LOGOS.findIndex(([name]) => name === icon);
    if (draft.colourMode === "fav" && selected !== undefined && ownIcon !== index) {
      setOwnIcon(index);
      return;
    }
    if (draft.iconMode === "fixed") {
      setDraft({ ...draft, fixed: index });
    } else if (selected === undefined) {
      setDraft({ ...draft, favourites: [...draft.favourites, index] });
    } else if (draft.favourites.some(value => LOGOS[value][0] !== icon)) {
      setDraft({ ...draft, favourites: draft.favourites.filter(value => LOGOS[value][0] !== icon) });
      setOwnIcon(null);
      return;
    }
    if (draft.colourMode === "fav") setOwnIcon(index);
  }

  function saveGradient(gradient: Gradient) {
    if (editingIndex === null) return;
    setDraft({ ...draft, [swatchField]: draft[swatchField].map((item, index) => index === editingIndex ? gradient : item) });
  }

  const caption = timeMode && selectedSlot !== null
    ? `${periods[selectedSlot].name} · ${timeLabel(periods[selectedSlot].start * 60)}–${timeLabel(periods[selectedSlot].end * 60 % 1440)}`
    : editOwn !== null ? "Choose an icon colour" : `${days[weeklyToday]} · ${timeLabel(minutes)}`;
  const sectionLabel = "mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600";
  const segmented = "grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1";
  const option = "grid min-h-12 place-items-center gap-1 rounded-xl py-1 text-xs font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-950 aria-pressed:shadow-sm";

  return <fieldset disabled={busy} className="grid min-w-0 gap-3">
    <legend className="sr-only">Logo</legend>
    <div className={`relative grid place-items-center ${timeMode ? "h-[252px]" : "h-36"}`}>
      <button type="button" aria-label="Preview dark palette" aria-pressed={dark} onClick={() => setDark(!dark)}
        className="absolute right-0 top-0 z-10 grid size-10 place-items-center rounded-full bg-slate-100">
        {dark ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      {timeMode ? <>
        <svg ref={ringRef} viewBox="0 0 236 236" aria-label="24-hour colour ring"
          className="absolute size-[208px] touch-none min-[375px]:size-[224px]">
          <defs>{periods.map(({ name }, index) => <linearGradient key={name} id={ringId + index}>
            <stop stopColor={GR[palette[index]][2]} /><stop offset="1" stopColor={GR[palette[index]][2]} stopOpacity=".75" />
          </linearGradient>)}</defs>
          {periods.map(({ name, start, end }, index) => <path key={name} d={arc(start, end)} fill="none"
            stroke={`url(#${ringId + index})`} strokeWidth={selectedSlot === index ? 16 : 12} strokeLinecap="round"
            role="button" tabIndex={0} aria-label={`Edit ${name.toLowerCase()} gradient`} aria-pressed={selectedSlot === index}
            opacity={selectedSlot !== null && selectedSlot !== index ? .4 : 1} className="cursor-pointer motion-safe:transition-opacity"
            onClick={() => { setSelectedSlot(selectedSlot === index ? null : index); setMinutes(60 * (start + end) / 2 % 1440); }}
            onKeyDown={event => { if (event.key === "Enter" || event.key === " ") {
              event.preventDefault(); setSelectedSlot(selectedSlot === index ? null : index); setMinutes(60 * (start + end) / 2 % 1440);
            } }} />)}
          <circle cx={dotX} cy={dotY} r="10" fill="white" stroke="#16203a" strokeWidth="2.5"
            className="touch-none cursor-grab active:cursor-grabbing" role="slider" tabIndex={0} aria-label="Preview time"
            aria-valuemin={0} aria-valuemax={1439} aria-valuenow={minutes} aria-valuetext={timeLabel(minutes)}
            onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); seekFromPointer(event); }}
            onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) seekFromPointer(event); }}
            onKeyDown={event => {
              const offset = ["ArrowLeft", "ArrowDown"].includes(event.key) ? -15 : ["ArrowRight", "ArrowUp"].includes(event.key) ? 15 : 0;
              if (!offset) return;
              event.preventDefault(); setSelectedSlot(null); setMinutes((minutes + offset + 1440) % 1440);
            }} />
        </svg>
        <span className="pointer-events-none absolute top-0 text-[10px] font-semibold text-slate-600">12am</span>
        <span className="pointer-events-none absolute bottom-0 text-[10px] font-semibold text-slate-600">Noon</span>
        <span className="pointer-events-none absolute left-[calc(50%-118px)] top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-600">6pm</span>
        <span className="pointer-events-none absolute left-[calc(50%+118px)] top-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-600">6am</span>
      </> : null}
      <div className="pointer-events-none relative"><LogoTile key={hero.icon + hero.gradient} {...hero} className="size-[110px] rounded-[32px] shadow-lg" iconSize={65} /></div>
    </div>
    <p className="text-center text-xs font-medium tabular-nums text-slate-600">{caption}</p>
    {editingIndex !== null ? <div role="group" aria-label="Gradient swatches" className="grid grid-cols-9 gap-1">
      {(Object.keys(GR) as Gradient[]).map(gradient => <button key={gradient} type="button" title={GR[gradient][0]} aria-label={GR[gradient][0]}
        aria-pressed={draft[swatchField][editingIndex] === gradient} onClick={() => saveGradient(gradient)}
        className="aspect-square w-full max-w-8 rounded-full border border-white aria-pressed:ring-2 aria-pressed:ring-slate-500"
        style={{ background: GR[gradient][1] }} />)}
    </div> : null}

    <section aria-label="Icons">
      <h3 className={sectionLabel}>Icons</h3>
      <div className="grid grid-cols-7 gap-1.5">
        {icons.map(icon => {
          const selected = draft.iconMode === "fixed" ? (LOGOS[draft.fixed][0] === icon ? draft.fixed : undefined)
            : draft.favourites.find(index => LOGOS[index][0] === icon);
          const pressed = selected !== undefined;
          const gradient = pressed && draft.colourMode === "fav" ? draft.favouriteGradients[selected] : preview.gradient;
          return <button type="button" key={icon} aria-label={icon} aria-pressed={pressed} onClick={() => selectIcon(icon)}
            className={`relative grid aspect-square min-w-0 place-items-center rounded-xl bg-slate-100 text-slate-500 ${pressed ? "text-white" : ""} ${pressed && editOwn === selected ? "ring-2 ring-slate-500 ring-offset-1" : ""}`}
            style={pressed ? { background: GR[gradient][1] } : undefined}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden
              dangerouslySetInnerHTML={{ __html: ICO[icon] }} />
            {pressed ? <span className="absolute -right-0.5 -top-0.5 grid size-3.5 place-items-center rounded-full bg-slate-900 text-white"><Check size={9} strokeWidth={3} /></span> : null}
          </button>;
        })}
      </div>
    </section>
    <section aria-label="Icon changes">
      <h3 className={sectionLabel}>Icon changes</h3>
      <div className={segmented}>{iconModes.map(([mode, Icon, label]) => <button key={mode} type="button"
        className={option} aria-pressed={draft.iconMode === mode} onClick={() => { setDraft({ ...draft, iconMode: mode }); setOwnIcon(null); }}>
        <Icon size={17} aria-hidden />{label}
      </button>)}</div>
    </section>
    <section aria-label="Colour follows">
      <h3 className={sectionLabel}>Colour follows</h3>
      <div className={segmented}>{colourModes.map(([mode, Icon, label]) => <button key={mode} type="button"
        className={option} aria-pressed={draft.colourMode === mode} onClick={() => { setDraft({ ...draft, colourMode: mode }); setOwnIcon(null); setSelectedSlot(null); }}>
        <Icon size={17} aria-hidden />{label}
      </button>)}</div>
    </section>
    <section aria-label="This week">
      <h3 className={sectionLabel}>This week</h3>
      <div className="grid grid-cols-7 gap-1.5">{days.map((day, index) => {
        const weekLogo = resolveLogo(draft, (sharedLogoDay(now) + index - weeklyToday) * 86400000 + 43200000, dark, hour);
        return <div key={day} aria-current={index === weeklyToday ? "date" : undefined} className="grid min-w-0 justify-items-center gap-1 text-[10px] font-semibold text-slate-600">
          <LogoTile {...weekLogo} className={`aspect-square w-full rounded-[10px] ${index === weeklyToday ? "ring-2 ring-slate-500 ring-offset-1" : ""}`} iconSize={18} />{day}
        </div>;
      })}</div>
    </section>
    {!ready || failed ? <p role="status" className="text-xs text-slate-600">Can’t save yet. Default rotation is available.</p> : null}
    <button type="button" disabled={!ready} className="min-h-12 rounded-full bg-slate-900 text-sm font-semibold text-white disabled:opacity-40"
      onClick={async () => { setBusy(true); try { setFailed(!(await save(draft))); } finally { setBusy(false); } }}>
      {busy ? "Saving…" : "Save"}
    </button>
  </fieldset>;
}
