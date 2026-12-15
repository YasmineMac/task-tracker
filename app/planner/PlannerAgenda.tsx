"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { MapPin, Plane, Plus } from "lucide-react";
import { eventLocalDate, plannerItemTitle, type PlannerDateItem } from "./plannerDomain";
import { layoutPlannerWeekLabels, plannerAgenda } from "./plannerAgenda";
import { normalizePlannerTitle, plannerIsContext, type SemanticType } from "./plannerSemantics";

const weekday = new Intl.DateTimeFormat("en", { weekday: "long" });
const weekdayShort = new Intl.DateTimeFormat("en", { weekday: "short" });
const month = new Intl.DateTimeFormat("en", { month: "long" });
const monthShort = new Intl.DateTimeFormat("en", { month: "short" });
const fullDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long" });
const hourMarks = [0, 3, 6, 9, 12, 15, 18, 21];

type AgendaProps = {
  itemsForDate: (date: string) => PlannerDateItem[];
  appearance: (item: PlannerDateItem) => { key: string; colour: string; label: string; icon: ReactNode; type: SemanticType; multiDayTrip: boolean };
  openItem: (item: PlannerDateItem) => void;
};

export function PlannerDayAgenda({ date, itemsForDate, appearance, openItem }: AgendaProps & { date: string }) {
  const day = new Date(`${date}T00:00:00`);
  const { timed, untimed } = plannerAgenda(date, itemsForDate(date));
  const events = [...untimed, ...timed];
  const minutes = timed.reduce((total, { item, minutes }) =>
    total + (plannerIsContext(item) || appearance(item).multiDayTrip ? 0 : minutes), 0);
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
        const location = item.sourceType === "task_deadline" ? null : item.event.location?.trim();
        const showLocation = location && normalizePlannerTitle(location) !== normalizePlannerTitle(visual.label);
        return <button key={visual.key} type="button" onClick={() => openItem(item)}
          className="min-w-0 rounded-[24px] px-4 py-4 text-left text-slate-950 sm:px-5"
          style={{ backgroundColor: `color-mix(in srgb, ${visual.colour} 61%, #f8f8fb)`, backgroundImage: "linear-gradient(115deg,#ffffff30,transparent 58%)" }}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2">
            <span className="break-words text-xl font-semibold leading-tight tracking-tight">{plannerItemTitle(item)}</span>
            <span className="text-right text-xs font-medium tabular-nums sm:text-sm">{time}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-800">
            <span className="inline-flex items-center gap-2">{visual.icon}{visual.label}</span>
            {showLocation ? <span className="inline-flex min-w-0 items-center gap-1 break-all"><MapPin size={13} className="shrink-0" aria-hidden />{location}</span> : null}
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
      const events = itemsForDate(iso);
      const scheduled = events.filter((item) => !appearance(item).multiDayTrip && !plannerIsContext(item));
      const { timed, untimed } = plannerAgenda(iso, scheduled);
      const { labels, lanes } = layoutPlannerWeekLabels(timed);
      const context = plannerAgenda(iso, events.filter(plannerIsContext));
      const dayNotes = [...untimed, ...context.untimed, ...context.timed].filter(({ item }) => !appearance(item).multiDayTrip);
      const flights = events.filter((item) => item.sourceType !== "task_deadline" && !item.event.allDay &&
        eventLocalDate(item.event.startAt) === iso && appearance(item).type === "flight");
      return <article key={iso} data-planner-week-day={iso}
        className="grid min-w-0 grid-cols-[3.55rem_minmax(0,1fr)_2.35rem] gap-x-1 rounded-[19px] border border-white/95 bg-gradient-to-br from-white/95 to-slate-100/85 px-1.5 py-2 text-slate-950 shadow-[0_1px_4px_rgba(15,23,42,0.06)]">
        <div className="grid content-center border-r border-slate-200/85">
          <button type="button" onClick={() => openDay(iso)} aria-label={`Open ${fullDate.format(date)}`} aria-current={iso === today ? "date" : undefined}
            className="rounded-l-xl text-center">
          <span className="block text-[11px] font-medium uppercase tracking-wide">{weekdayShort.format(date)}</span>
          <span className="block text-[30px] font-semibold leading-[1.05] tabular-nums">{date.getDate()}</span>
          <span className="block text-[11px] font-medium uppercase tracking-wide">{monthShort.format(date)}</span>
          </button>
          {flights.length ? <div className="flex flex-wrap justify-center gap-0.5 pt-1">
            {flights.map((item) => <button key={appearance(item).key} type="button" className="grid size-5 place-items-center rounded-full bg-[#91AEDB]/45"
              aria-label={`Flight: ${plannerItemTitle(item)}`} onClick={() => openItem(item)}><Plane size={12} aria-hidden /></button>)}
          </div> : null}
        </div>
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
            <div className="relative w-[calc(24*clamp(22px,6.1vw,32px))]" style={{ height: Math.max(52, 18 + lanes * 25) }}>
              {hourMarks.map((hour) => {
                const major = hour >= 9 && hour <= 18;
                return <div key={hour} className={`pointer-events-none absolute inset-y-0 ${major ? "border-l border-slate-900/12" : ""}`}
                  style={{ left: `${hour / 24 * 100}%` }}>
                  <span className="absolute left-1 whitespace-nowrap text-[10px] font-medium tabular-nums text-slate-500">{hour % 12 || 12}{hour < 12 ? "am" : "pm"}</span>
                </div>;
              })}
              {labels.map(({ item, time, start, end, left, right, labelStart, labelWidth, lane }) => {
                const visual = appearance(item);
                const footprint = right - left;
                const showIcon = ["flight", "class", "exam", "deadline"].includes(visual.type) && end - start >= 240;
                return <button key={visual.key} type="button" aria-label={`${plannerItemTitle(item)}, ${time}`}
                  title={`${plannerItemTitle(item)} · ${time}`}
                  onClick={(event) => {
                    const initial = gesture.current;
                    const viewport = scrollers.current[index];
                    if (event.detail && initial && (initial.moved || Math.abs((viewport?.scrollLeft ?? 0) - initial.scroll) > 8)) return;
                    openItem(item);
                  }}
                  className="absolute h-[23px] text-left text-[11px] font-semibold text-slate-950 focus-visible:z-10 focus-visible:outline focus-visible:outline-2"
                  style={{ left: `${left / 1440 * 100}%`, width: `${footprint / 1440 * 100}%`, top: 17 + lane * 25 }}>
                  <span className="absolute top-0 flex h-[18px] min-w-0 items-center gap-0.5 rounded-[5px] px-1 [&_svg]:size-3"
                    style={{ left: `${(labelStart - left) / footprint * 100}%`, width: `${labelWidth / footprint * 100}%`,
                      backgroundColor: `color-mix(in srgb, ${visual.colour} 74%, white)` }}>
                    {showIcon ? visual.icon : null}<span className="min-w-0 truncate">{plannerItemTitle(item)}</span>
                  </span>
                  <span aria-hidden data-planner-event-duration className="absolute bottom-0 h-[3px] min-w-[2px] rounded-sm"
                    style={{ left: `${(start - left) / footprint * 100}%`, width: `${(end - start) / footprint * 100}%`, backgroundColor: visual.colour }} />
                </button>;
              })}
            </div>
          </div>
          {dayNotes.length ? <div className="flex flex-wrap gap-1 pt-1.5">
            {dayNotes.map(({ item, time }) => {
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
          className="grid size-9 place-items-center self-end rounded-full bg-white/90 text-slate-800 ring-1 ring-slate-200/80">
          <Plus size={18} aria-hidden />
        </button>
      </article>;
    })}
  </section>;
}
