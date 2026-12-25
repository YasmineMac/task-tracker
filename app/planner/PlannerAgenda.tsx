"use client";

import { plannerTripBackground, plannerTripInk } from "./plannerAppearance";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { plannerAgenda, layoutPlannerWeekLabels } from "./plannerAgenda";
import { eventLocalDate, plannerItemTitle, plannerWeekDaysForAnchor, type PlannerDateItem } from "./plannerDomain";
import { normalizePlannerTitle, plannerIsContext, type SemanticType } from "./plannerSemantics";

const weekday = new Intl.DateTimeFormat("en", { weekday: "long" });
const weekdayShort = new Intl.DateTimeFormat("en", { weekday: "short" });
const month = new Intl.DateTimeFormat("en", { month: "long" });
const monthShort = new Intl.DateTimeFormat("en", { month: "short" });
const fullDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const weekdayInitials = ["M","T","W","T","F","S","S"];
const dateOf = (date: string) => new Date(`${date}T00:00:00`);

export type PlannerAppearance = (item: PlannerDateItem) => {
  key: string; colour: string; foreground: string; label: string; type: SemanticType; icon: ReactNode; typeIcon: ReactNode; multiDayTrip: boolean; strategic: boolean;
};

type AgendaProps = {
  itemsForDate: (date: string) => PlannerDateItem[];
  appearance: PlannerAppearance;
  openItem: (item: PlannerDateItem) => void;
};

export function plannerPassive(item: PlannerDateItem, appearance: PlannerAppearance) {
  return plannerIsContext(item) || appearance(item).multiDayTrip;
}

function usePlannerNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = window.setInterval(update, 15_000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", update); };
  }, []);
  return now;
}

function isoWeek(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 3 - ((day.getUTCDay() + 6) % 7));
  return Math.ceil(((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7);
}

export function PlannerEventCard({ item, time, appearance, openItem }: Pick<AgendaProps, "appearance" | "openItem"> & { item: PlannerDateItem; time: string }) {
  const visual = appearance(item);
  const location = item.sourceType === "task_deadline" ? null : item.event.location?.trim();
  const showLocation = location && normalizePlannerTitle(location) !== normalizePlannerTitle(visual.label);
  return <button type="button" onClick={() => openItem(item)}
    className="grid min-w-0 gap-1 rounded-2xl px-3 py-2.5 text-left"
    style={{ backgroundColor: visual.colour, color: visual.foreground }}>
    <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
      <span className="min-w-0 flex-[1_1_7rem] break-words text-sm font-semibold leading-tight">{plannerItemTitle(item)}</span>
      {time ? <span className="text-[11px] font-medium tabular-nums">{time}</span> : null}
    </span>
    <span className="flex flex-wrap items-center gap-1.5 text-[11px]">{visual.icon}{visual.label}
      {showLocation ? <span className="min-w-0 break-words">· {location}</span> : null}
    </span>
  </button>;
}

export function PlannerPassiveStrip({ item, time, appearance, openItem }: Pick<AgendaProps, "appearance" | "openItem"> & { item: PlannerDateItem; time: string }) {
  const visual = appearance(item);
  return <button type="button" onClick={() => openItem(item)} className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-xs"
    style={{ backgroundColor: plannerTripBackground(visual.colour, 22), color: plannerTripInk }} data-planner-context-band>
    {visual.icon}<span className="min-w-0 break-words font-semibold">{plannerItemTitle(item)}</span>
    {time ? <span className="ml-auto tabular-nums">{time}</span> : null}
  </button>;
}

export function PlannerDayAgenda({ date, itemsForDate, appearance, openItem, openDay }: AgendaProps & { date: string; openDay: (date: string) => void }) {
  const day = dateOf(date);
  const now = usePlannerNow();
  const today = now ? eventLocalDate(new Date(now).toISOString()) : null;
  const { timed, untimed } = plannerAgenda(date, itemsForDate(date));
  const events = [...untimed, ...timed];
  const passive = events.filter(({ item }) => plannerPassive(item, appearance));
  const allDay = untimed.filter(({ item }) => !plannerPassive(item, appearance));
  const scheduled = timed.filter(({ item }) => !plannerPassive(item, appearance));
  const upcoming = now && today && date >= today ? scheduled.filter(({ actualStart }) => actualStart > now)
    .sort((a, b) => a.actualStart - b.actualStart)[0] : undefined;
  const minutes = upcoming ? Math.ceil((upcoming.actualStart - now) / 60_000) : 0;
  const baseHour = Math.min(6, ...scheduled.map(({ start }) => Math.floor(start / 180) * 3));
  const timelineStart = new Date(day); timelineStart.setHours(baseHour);
  const timelineEnd = new Date(day); timelineEnd.setDate(timelineEnd.getDate() + 1);
  const start = +timelineStart, end = +timelineEnd;
  const height = Math.max(248, (allDay.length + scheduled.length) * 48);
  const trackEnds: number[] = [];
  const segments = scheduled.filter((event) => event.actualEnd > event.actualStart).sort((a,b) => a.actualStart-b.actualStart).map((event) => {
    const slot = trackEnds.findIndex((finish) => finish <= event.actualStart);
    const column = slot < 0 ? trackEnds.length : slot;
    trackEnds[column] = event.actualEnd;
    return { ...event, column };
  });
  const legends = [...new Map(events.map(({ item }) => { const visual = appearance(item); return [visual.label, visual] as const; })).values()];
  return <section aria-label="Planner Day" className="grid gap-4">
    <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-3 px-3 py-1 text-slate-950 sm:gap-6 sm:px-5">
      <div>
        <div className="text-xl font-semibold leading-tight">{weekday.format(day)}</div>
        <div className="text-[clamp(4.5rem,21vw,6.25rem)] font-semibold leading-[0.98] tracking-[-0.075em] tabular-nums">{day.getDate()}</div>
        <div className="break-words text-[clamp(1.45rem,6.2vw,2rem)] font-semibold leading-tight tracking-tight">{month.format(day)}</div>
      </div>
      <div className="grid min-h-26 content-center gap-1.5 border-l border-slate-300/70 pl-2.5 sm:pl-8">
        <p className="text-xs font-medium text-slate-600">Up next{upcoming ? ` · ${minutes < 60 ? `${minutes}m` : `${Math.floor(minutes/60)}h ${minutes%60}m`}` : ""}</p>
        {upcoming ? <>
          <p className="flex min-w-0 items-start gap-1.5 text-xs font-semibold">{appearance(upcoming.item).icon}<span className="min-w-0 break-words">{plannerItemTitle(upcoming.item)}</span></p>
          <p className="text-lg font-semibold leading-none tabular-nums">{clock.format(upcoming.actualStart)}</p>
        </> : <p className="text-xs text-slate-600">No upcoming events</p>}
        <div className="mt-0.5 border-t border-slate-200 pt-1.5 text-xs font-semibold">Week {isoWeek(date)}</div>
        <div className="grid grid-cols-7 gap-0.5">
          {plannerWeekDaysForAnchor(date).map((iso, index) => <button key={iso} type="button" onClick={() => openDay(iso)}
            aria-label={fullDate.format(dateOf(iso))} aria-current={iso === date ? "date" : undefined}
            className={`grid min-h-7 place-items-center rounded-full text-[10px] ${iso === date ? "bg-[#172033] text-white" : "bg-white text-slate-950"}`}>{weekdayInitials[index]}</button>)}
        </div>
      </div>
    </div>
    {passive.length ? <div className="grid gap-1">{passive.map(({ item, time }) => <PlannerPassiveStrip key={appearance(item).key} item={item} time={time} appearance={appearance} openItem={openItem} />)}</div> : null}
    <div className="grid grid-cols-[40px_minmax(0,1fr)] gap-2">
      <div className="relative text-[9px] tabular-nums text-slate-600" aria-label="Day timeline" style={{ height }}>
        <div className="absolute inset-y-0 right-0 w-3 rounded bg-slate-200/80" />
        {Array.from({ length: (24-baseHour)/3 }, (_, index) => baseHour+index*3).map((hour) => {
          const tick = new Date(day); tick.setHours(hour);
          return <span key={hour} className="absolute left-0" style={{ top: `${(+tick-start)/(end-start)*100}%` }}>{String(hour).padStart(2,"0")}:00</span>;
        })}
        {segments.map((event) => <span key={appearance(event.item).key} title={`${plannerItemTitle(event.item)} · ${event.time}`}
          className="absolute rounded-[2px]" data-day-timeline-event
          style={{ top: `${(event.actualStart-start)/(end-start)*100}%`, height: `${(event.actualEnd-event.actualStart)/(end-start)*100}%`,
            right: `${event.column*12/trackEnds.length}px`, width: `${12/trackEnds.length}px`, background: appearance(event.item).colour }} />)}
      </div>
      <div className="grid content-start gap-2">
        {allDay.length ? <div role="group" aria-label="All-day and untimed events" className="grid gap-2">
          {allDay.map(({ item, time }) => <PlannerEventCard key={appearance(item).key} item={item} time={time} appearance={appearance} openItem={openItem} />)}
        </div> : null}
        {scheduled.length ? <div role="group" aria-label="Timed events" className="grid gap-2">
          {scheduled.map(({ item, time }) => <PlannerEventCard key={appearance(item).key} item={item} time={time} appearance={appearance} openItem={openItem} />)}
        </div> : null}
        {!allDay.length && !scheduled.length ? <p className="text-xs text-slate-500">No scheduled events</p> : null}
      </div>
    </div>
    {legends.length ? <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-700">
      {legends.map((entry) => <span key={entry.label} className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: entry.colour }} />{entry.icon}{entry.label}</span>)}
    </div> : null}
  </section>;
}

function keepWeekLabelsWhole(row: HTMLElement) {
  const { left, right } = row.getBoundingClientRect();
  const visibility = Array.from(row.querySelectorAll<HTMLElement>("[data-planner-hour-label]"), label => {
    const bounds = label.getBoundingClientRect();
    return { label, fits: bounds.left >= left && bounds.right <= right };
  });
  for (const { label, fits } of visibility) label.style.visibility = fits ? "visible" : "hidden";
}

export function PlannerWeekAgenda({ dates, itemsForDate, appearance, openItem, openDay }: AgendaProps & {
  dates: string[]; openDay: (date: string) => void;
}) {
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const pointer = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const now = usePlannerNow();
  const today = now ? eventLocalDate(new Date(now).toISOString()) : null;
  const current = new Date(now);
  const minuteNow = current.getHours()*60 + current.getMinutes() + current.getSeconds()/60;
  const initialized = useRef("");
  const [details, setDetails] = useState<{ day: string; rows: { item: PlannerDateItem; time: string; minutes?: number }[] } | null>(null);
  useLayoutEffect(() => {
    if (!today || !dates[0] || initialized.current === dates[0]) return;
    const first = rows.current[0];
    if (!first?.firstElementChild) return;
    const width = first.querySelector("[data-planner-week-track]")?.getBoundingClientRect().width ?? 0;
    for (const row of rows.current) if (row) row.scrollLeft = width * (dates.includes(today) ? minuteNow / 1440 : 9 / 24) - (dates.includes(today) ? row.clientWidth / 2 : 0);
    for (const row of rows.current) if (row) keepWeekLabelsWhole(row);
    initialized.current = dates[0];
  }, [dates, today, minuteNow]);
  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      for (const { target } of entries) if (target instanceof HTMLElement) keepWeekLabelsWhole(target);
    });
    for (const row of rows.current) if (row) observer.observe(row);
    return () => observer.disconnect();
  }, [dates]);
  useEffect(() => {
    if (!details) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setDetails(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [details]);
  return <section aria-label="Planner Week" className="grid gap-2">
    {dates.map((iso,index) => {
      const date = dateOf(iso);
      const { timed, untimed } = plannerAgenda(iso, itemsForDate(iso));
      const passive = [...untimed, ...timed].filter(({ item }) => plannerPassive(item, appearance));
      const notes = untimed.filter(({ item }) => !plannerPassive(item, appearance));
      const { labels } = layoutPlannerWeekLabels(timed.filter(({ item }) => !plannerPassive(item, appearance)));
      const visibleLabels = labels.filter(({ lane }) => lane < 3);
      const overflow = labels.filter(({ lane }) => lane >= 3);
      const additional = [...notes, ...overflow];
      const isToday = iso === today;
      const tint = passive[0] ? appearance(passive[0].item).colour : null;
      return <article key={iso} data-planner-week-day={iso} className={`grid h-[114px] min-w-0 grid-cols-[56px_minmax(0,1fr)] overflow-hidden rounded-[19px] ${isToday ? "bg-[#172033] text-white" : "bg-white/90 text-slate-900"}`}>
        <div className="flex min-w-0 flex-col items-center justify-center gap-1" style={tint ? { backgroundColor: isToday ? `color-mix(in srgb, ${tint} 16%, #172033)` : plannerTripBackground(tint, 23), color: isToday ? "white" : plannerTripInk } : undefined}>
          <button type="button" onClick={() => openDay(iso)} aria-label={`Open ${fullDate.format(date)}`} className="grid w-full justify-items-center" data-planner-week-date>
            <span className="text-[10px] font-medium uppercase">{weekdayShort.format(date)}</span>
            <span className="text-[28px] font-semibold leading-none tabular-nums">{date.getDate()}</span>
            <span className="text-[10px] uppercase">{monthShort.format(date)}</span>
          </button>
          {passive.length ? <button type="button" aria-label={`Context for ${fullDate.format(date)}`} onClick={() => setDetails({ day: iso, rows: passive })}
            className="flex min-h-6 items-center gap-0.5 rounded-full bg-slate-400/15 px-1 text-[9px]">{appearance(passive[0].item).icon}{passive.length > 1 ? `+${passive.length-1}` : ""}</button> : null}
        </div>
        <div ref={(el) => { rows.current[index] = el; }} data-planner-week-scroll className="min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onPointerDown={(event) => { pointer.current = { x: event.clientX, y: event.clientY, moved: false }; }}
          onPointerMove={(event) => {
            const start = pointer.current;
            if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) start.moved = true;
          }}
          onPointerCancel={() => { if (pointer.current) pointer.current.moved = true; }}
          onScroll={(event) => {
            const offset = event.currentTarget.scrollLeft;
            for (const row of rows.current) if (row && Math.abs(row.scrollLeft - offset) > .5) row.scrollLeft = offset;
            keepWeekLabelsWhole(event.currentTarget);
          }}>
          <div className="w-max pr-4"><div data-planner-week-track className="relative w-[calc(24*clamp(25px,7.1vw,52px))]" style={{ height: 114 }}>
            <div className="pointer-events-none absolute inset-0 grid grid-cols-8">
              {Array.from({ length: 8 }, (_, band) => <div key={band} className={`min-w-0 pt-1 text-[10px] font-medium ${band % 2 ? isToday ? "bg-[#222D41]" : "bg-slate-100/70" : ""}`}>
                <span data-planner-hour-label className="sticky left-1 ml-1 inline-block whitespace-nowrap">
                  {String(band * 3).padStart(2, "0")}:00
                </span>
              </div>)}
            </div>
            {isToday ? <span data-planner-now aria-label="Current time" className="pointer-events-none absolute inset-y-0 z-10 w-px bg-white" style={{ left: `${minuteNow/14.4}%` }} /> : null}
            {visibleLabels.map((event) => {
              const visual = appearance(event.item);
              const width = event.right-event.left;
              return <button type="button" key={visual.key} onClick={(click) => { if (!click.detail || !pointer.current?.moved) setDetails({ day: iso, rows: [event] }); }} title={`${plannerItemTitle(event.item)} · ${event.time}`}
                className="absolute h-[22px] text-left text-[11px] font-semibold" style={{ top: 20+event.lane*24, left: `${event.left/14.4}%`, width: `${width/14.4}%` }}>
                <span className="absolute top-0 block truncate rounded-full px-1.5 leading-[17px]" style={{ left: `${(event.labelStart-event.left)/width*100}%`, width: `${event.labelWidth/width*100}%`, background: visual.colour, color: visual.foreground }}>{plannerItemTitle(event.item)}</span>
                <span aria-hidden className="absolute bottom-0 h-[3px] rounded-full" style={{ left: `${(event.start-event.left)/width*100}%`, width: `${(event.end-event.start)/width*100}%`, background: visual.colour }} />
              </button>;
            })}
            {additional.length ? <button type="button" onClick={(click) => { if (!click.detail || !pointer.current?.moved) setDetails({ day: iso, rows: additional }); }}
              className="sticky left-1 max-w-48 truncate rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-900"
              style={{ top: 21 + Math.min(3, Math.max(0, ...visibleLabels.map(({ lane }) => lane + 1))) * 24 }}>
              {overflow.length ? `${additional.length} more ${additional.length === 1 ? "event" : "events"}` : notes.length === 1 ? plannerItemTitle(notes[0].item) : `${notes.length} all-day or untimed`}
            </button> : null}
          </div></div>
        </div>
      </article>;
    })}
    {details ? <div className="fixed inset-0 z-50 grid place-items-center px-6" onClick={() => setDetails(null)}>
      <div className="absolute inset-0 bg-slate-950/15" aria-hidden />
      <div role="dialog" aria-label="Planner event details" className="relative grid max-h-[60vh] w-full max-w-sm gap-2 overflow-auto rounded-2xl bg-white p-4 text-slate-900 shadow-lg" onClick={(event) => event.stopPropagation()}>
        <p className="text-xs text-slate-600">{fullDate.format(dateOf(details.day))}</p>
        {details.rows.map(({ item, time, minutes }) => {
          const visual = appearance(item);
          return <div key={visual.key} className="grid gap-1 border-t border-slate-100 pt-2">
            <p className="break-words text-sm font-semibold">{plannerItemTitle(item)}</p>
            <p className="flex items-center gap-1.5 text-xs">{visual.icon}{visual.label}</p>
            {time ? <p className="text-xs text-slate-600">{time}{minutes ? ` · ${Math.round(minutes)}m` : ""}</p> : null}
            {item.sourceType !== "task_deadline" && item.event.location ? <p className="break-words text-xs text-slate-600">{item.event.location}</p> : null}
            <button type="button" className="flex w-fit items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold"
              onClick={() => { setDetails(null); openItem(item); }}>Edit event <ChevronRight size={12} aria-hidden /></button>
          </div>;
        })}
      </div>
    </div> : null}
  </section>;
}
