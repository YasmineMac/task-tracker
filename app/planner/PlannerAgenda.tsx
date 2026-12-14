"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { MapPin, Plus } from "lucide-react";
import { plannerItemTitle, plannerYearItemEventType, type PlannerDateItem } from "./plannerDomain";
import { plannerAgenda } from "./plannerAgenda";

const weekday = new Intl.DateTimeFormat("en", { weekday: "long" });
const weekdayShort = new Intl.DateTimeFormat("en", { weekday: "short" });
const month = new Intl.DateTimeFormat("en", { month: "long" });
const monthShort = new Intl.DateTimeFormat("en", { month: "short" });
const fullDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });
const weekColours = ["#FD925E", "#C29EFF", "#FC889F", "#88E18E", "#5FA9FF", "#04E6F7", "#8293B9"];
const hourMarks = Array.from({ length: 24 }, (_, hour) => hour);

type AgendaProps = {
  itemsForDate: (date: string) => PlannerDateItem[];
  appearance: (item: PlannerDateItem) => { key: string; colour: string; label: string; icon: ReactNode };
  openItem: (item: PlannerDateItem) => void;
};

export function PlannerDayAgenda({ date, itemsForDate, appearance, openItem }: AgendaProps & { date: string }) {
  const day = new Date(`${date}T00:00:00`);
  const { timed, untimed, minutes } = plannerAgenda(date, itemsForDate(date));
  const events = [...untimed, ...timed];
  const roundedMinutes = Math.round(minutes);
  const planned = `${String(Math.floor(roundedMinutes / 60)).padStart(2, "0")}h ${String(roundedMinutes % 60).padStart(2, "0")}m`;
  return <section aria-label="Planner Day" className="grid gap-5">
    <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-center gap-3 px-3 py-1 text-slate-950 sm:gap-6 sm:px-5">
      <div>
        <div className="text-xl font-semibold leading-tight">{weekday.format(day)}</div>
        <div className="text-[clamp(4.5rem,21vw,6.25rem)] font-semibold leading-[0.98] tracking-[-0.075em] tabular-nums">{day.getDate()}</div>
        <div className="break-words text-[clamp(1.45rem,6.2vw,2rem)] font-semibold leading-tight tracking-tight">{month.format(day)}</div>
      </div>
      <div className="grid min-h-26 content-center gap-3 border-l border-slate-300/70 pl-4 sm:pl-8">
        <p className="text-sm text-slate-600">{events.length} {events.length === 1 ? "event" : "events"}</p>
        <div><p className="text-xl font-semibold tabular-nums">{planned}</p><p className="text-sm text-slate-600">planned</p></div>
      </div>
    </div>
    <div className="grid gap-3">
      {events.map(({ item, time }) => {
        const visual = appearance(item);
        const location = item.sourceType === "task_deadline" ? null : item.event.location;
        return <button key={visual.key} type="button" onClick={() => openItem(item)}
          className="min-w-0 rounded-[24px] px-4 py-4 text-left text-slate-950 sm:px-5"
          style={{ backgroundColor: `color-mix(in srgb, ${visual.colour} 61%, #f8f8fb)`, backgroundImage: "linear-gradient(115deg,#ffffff30,transparent 58%)" }}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2">
            <span className="break-words text-xl font-semibold leading-tight tracking-tight">{plannerItemTitle(item)}</span>
            <span className="text-right text-xs font-medium tabular-nums sm:text-sm">{time}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-800">
            <span className="inline-flex items-center gap-2">{visual.icon}{visual.label}</span>
            {location ? <span className="inline-flex min-w-0 items-center gap-1 break-all"><MapPin size={13} className="shrink-0" aria-hidden />{location}</span> : null}
          </div>
        </button>;
      })}
      {!events.length ? <p className="rounded-[24px] bg-white/80 px-4 py-4 text-sm text-slate-600">No events</p> : null}
    </div>
  </section>;
}

export function PlannerWeekAgenda({ dates, today, itemsForDate, appearance, openItem, addEvent, openDay }: AgendaProps & {
  dates: string[]; today: string; addEvent: (date: string) => void; openDay: (date: string) => void;
}) {
  const scrollers = useRef<(HTMLDivElement | null)[]>([]);
  const gesture = useRef<{ x: number; y: number; scroll: number; moved: boolean } | null>(null);
  const firstDate = dates[0];
  useLayoutEffect(() => {
    const first = scrollers.current[0];
    const axis = first?.firstElementChild;
    if (!axis) return;
    const initial = axis.getBoundingClientRect().width / 24 * 8.75;
    for (const scroller of scrollers.current) if (scroller) scroller.scrollLeft = initial;
  }, [firstDate]);

  return <section aria-label="Planner Week" className="grid min-w-0 gap-2.5">
    {dates.map((iso, index) => {
      const date = new Date(`${iso}T00:00:00`);
      const { timed, untimed, lanes } = plannerAgenda(iso, itemsForDate(iso));
      const weekdayIndex = date.getDay();
      const saturday = weekdayIndex === 6;
      return <article key={iso} data-planner-week-day={iso}
        className={`grid min-w-0 grid-cols-[3.55rem_minmax(0,1fr)_2.35rem] gap-x-1 rounded-[19px] px-1.5 py-2.5 ${saturday ? "text-white" : "text-slate-950"}`}
        style={{ backgroundColor: saturday ? "#414e65" : `color-mix(in srgb, ${weekColours[weekdayIndex]} 33%, #f7f6fa)`,
          backgroundImage: "linear-gradient(120deg,#ffffff22,transparent 65%)" }}>
        <button type="button" onClick={() => openDay(iso)} aria-label={`Open ${fullDate.format(date)}`} aria-current={iso === today ? "date" : undefined}
          className={`self-stretch rounded-l-xl border-r text-center ${saturday ? "border-white/45" : "border-slate-900/15"}`}>
          <span className="block text-[11px] font-medium uppercase tracking-wide">{weekdayShort.format(date)}</span>
          <span className="block text-[30px] font-semibold leading-[1.05] tabular-nums">{date.getDate()}</span>
          <span className="block text-[11px] font-medium uppercase tracking-wide">{monthShort.format(date)}</span>
        </button>
        <div className="min-w-0">
          <div ref={(element) => { scrollers.current[index] = element; }} data-planner-week-scroll
            className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            onScroll={(event) => {
              const offset = event.currentTarget.scrollLeft;
              for (const scroller of scrollers.current) {
                if (scroller && scroller !== event.currentTarget && Math.abs(scroller.scrollLeft - offset) > 0.5) scroller.scrollLeft = offset;
              }
            }}
            onPointerDown={(event) => { gesture.current = { x: event.clientX, y: event.clientY, scroll: event.currentTarget.scrollLeft, moved: false }; }}
            onPointerMove={(event) => {
              const start = gesture.current;
              if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) start.moved = true;
            }}
            onPointerCancel={() => { if (gesture.current) gesture.current.moved = true; }}>
            <div className="relative w-[calc(24*clamp(22px,6.1vw,32px))]" style={{ height: Math.max(61, 23 + lanes * 25) }}>
              {hourMarks.map((hour) => {
                const major = hour >= 9 && hour <= 18 && hour % 3 === 0;
                const show = major || hour % 3 === 0;
                return <div key={hour} className={`pointer-events-none absolute inset-y-0 border-l ${saturday ? major ? "border-white/45" : "border-white/8" : major ? "border-slate-900/22" : "border-slate-900/4"}`}
                  style={{ left: `${hour / 24 * 100}%` }}>
                  {show ? <span className={`absolute left-1 whitespace-nowrap text-[10px] tabular-nums ${major ? "font-semibold" : ""}`}>{hour % 12 || 12}{hour < 12 ? "am" : "pm"}</span> : null}
                </div>;
              })}
              {timed.map(({ item, time, start, end, lane }) => {
                const visual = appearance(item);
                const type = plannerYearItemEventType(item);
                const showIcon = (type === "travel" || type === "class" || type === "deadline") && end - start >= 55;
                return <button key={visual.key} type="button" aria-label={`${plannerItemTitle(item)}, ${time}`}
                  title={`${plannerItemTitle(item)} · ${time}`}
                  onClick={(event) => {
                    const initial = gesture.current;
                    const viewport = scrollers.current[index];
                    if (event.detail && initial && (initial.moved || Math.abs((viewport?.scrollLeft ?? 0) - initial.scroll) > 8)) return;
                    openItem(item);
                  }}
                  className="absolute h-[22px] min-w-[4px] truncate rounded-full text-center text-[11px] font-semibold text-slate-950 focus-visible:z-10 focus-visible:outline focus-visible:outline-2"
                  style={{ left: `${start / 1440 * 100}%`, width: start === end ? 15 : `${(end - start) / 1440 * 100}%`, top: 21 + lane * 25,
                    backgroundColor: `color-mix(in srgb, ${visual.colour} 88%, #fff)`, boxShadow: "inset 0 0 0 1px #19263818" }}>
                  {showIcon ? <span className="flex items-center justify-center gap-0.5 px-0.5 [&_svg]:size-3">{visual.icon}<span className="min-w-0 truncate">{plannerItemTitle(item)}</span></span> : plannerItemTitle(item)}
                </button>;
              })}
            </div>
          </div>
          {untimed.length ? <div className="flex flex-wrap gap-1 pt-1.5">
            {untimed.map(({ item, time }) => {
              const visual = appearance(item);
              return <button key={visual.key} type="button" onClick={() => openItem(item)} title={time || visual.label} aria-label={[plannerItemTitle(item), time].filter(Boolean).join(", ")}
                className="flex min-h-6 max-w-full items-center gap-1 rounded-full px-1.5 text-[11px] font-semibold text-slate-950"
                style={{ backgroundColor: `color-mix(in srgb, ${visual.colour} 78%, #fff)` }}>
                {visual.icon}<span className="truncate">{plannerItemTitle(item)}</span>
              </button>;
            })}
          </div> : null}
        </div>
        <button type="button" onClick={() => addEvent(iso)} aria-label={`Add event on ${fullDate.format(date)}`}
          className={`grid size-9 place-items-center self-end rounded-full ${saturday ? "bg-white/18" : "bg-white/45"}`}>
          <Plus size={18} aria-hidden />
        </button>
      </article>;
    })}
  </section>;
}
