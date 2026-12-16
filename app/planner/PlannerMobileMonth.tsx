"use client";

import { Plus } from "lucide-react";
import { plannerAgenda } from "./plannerAgenda";
import { monthPlannedMinutes, monthTravelLanes } from "./plannerMonth";
import { eventLocalDate, plannerItemTitle, type PlannerDateItem, type PlannerMonthDay } from "./plannerDomain";
import { normalizePlannerTitle, plannerIsContext, plannerIdentity, PLANNER_CATEGORIES, type SemanticType } from "./plannerSemantics";
import type { ReactNode } from "react";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dateFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const iconTypes = new Set<SemanticType>(["flight", "deadline", "exam", "presentation"]);
const travelColour = PLANNER_CATEGORIES.travel[1];

function formatDate(date: string) {
  return dateFormat.format(new Date(`${date}T00:00:00`));
}

function formatPlanned(minutes: number) {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return [hours && `${hours}h`, remainder && `${remainder}m`].filter(Boolean).join(" ") || "0h";
}

type Props = {
  weeks: PlannerMonthDay[][];
  today: string;
  selected: string | null;
  itemsByDate: Record<string, PlannerDateItem[]>;
  appearance: (item: PlannerDateItem) => { key: string; colour: string; label: string; type: SemanticType; icon: ReactNode; multiDayTrip: boolean };
  select: (date: string) => void;
  openItem: (item: PlannerDateItem) => void;
  addEvent: (date: string) => void;
};

export function PlannerMobileMonth({ weeks, today, selected, itemsByDate, appearance, select, openItem, addEvent }: Props) {
  const model = (date: string) => {
    const agenda = plannerAgenda(date, itemsByDate[date] ?? []);
    const rows = [...agenda.untimed, ...agenda.timed].map((row) => ({ ...row, visual: appearance(row.item) }));
    const minutes = monthPlannedMinutes(agenda.timed, (item) => plannerIsContext(item) || appearance(item).multiDayTrip);
    return { rows, minutes };
  };
  const selectedModel = selected && Object.hasOwn(itemsByDate, selected) ? model(selected) : null;
  return <section aria-label="Planner Month" className="grid min-w-0 gap-2.5 md:hidden">
    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
      {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
    </div>
    <div className="grid gap-1.5" aria-label="Month calendar">
      {weeks.map((week) => {
        const days = week.map(({ date, isCurrentMonth }) => ({ date, isCurrentMonth, ...model(date) }));
        const inMonth = days.filter(({ isCurrentMonth }) => isCurrentMonth);
        const trips = new Map<string, PlannerDateItem>();
        for (const day of inMonth) for (const { item, visual } of day.rows) {
          if (visual.multiDayTrip) trips.set(plannerIdentity(item).event, item);
        }
        const ranges = monthTravelLanes(inMonth.map(({ date }) => date), [...trips.values()], days.findIndex(({ isCurrentMonth }) => isCurrentMonth));
        const rangeRows = Math.max(0, ...ranges.map(({ lane }) => lane + 1));
        // The range rows share the same column tracks as the date tiles.
        return <div key={week[0]?.date} data-planner-month-week className="relative isolate grid grid-cols-7 gap-x-1"
          style={{ gridTemplateRows: `clamp(48px, 14.25vw, 56px)${rangeRows ? ` repeat(${rangeRows}, 18px)` : ""}` }}>
          {ranges.map((range) => <div key={plannerIdentity(range.item).event} aria-hidden
            className={`pointer-events-none z-0 row-start-1 border-y border-white/60 ${range.startsBefore ? "rounded-l-md" : "rounded-l-xl"} ${range.endsAfter ? "rounded-r-md" : "rounded-r-xl"}`}
            style={{ gridColumn: `${range.column + 1} / span ${range.span}`, gridRow: "1 / -1",
              backgroundColor: `color-mix(in srgb, ${travelColour} ${37 + Math.min(range.lane, 3) * 9}%, #f8fafc)` }} />)}
          {days.map(({ date, isCurrentMonth, rows, minutes }, index) => {
            const travelling = ranges.some(({ column, span }) => index >= column && index < column + span);
            const indicators = rows.filter(({ item, visual }) => !visual.multiDayTrip &&
              (visual.type !== "flight" || item.sourceType !== "task_deadline" && !item.event.allDay && eventLocalDate(item.event.startAt) === date));
            const ranked = indicators.slice().sort((a, b) => Number(iconTypes.has(b.visual.type)) - Number(iconTypes.has(a.visual.type)));
            const shown = ranked.slice(0, ranked.length > 3 ? 2 : 3);
            const extra = ranked.length - shown.length;
            const intensity = Math.min(minutes / 480, 1);
            const isToday = date === today;
            const isSelected = date === selected;
            return <button key={date} type="button" aria-label={`${formatDate(date)}, ${rows.length} ${rows.length === 1 ? "event" : "events"}, ${formatPlanned(minutes)} planned`}
              aria-current={isToday ? "date" : undefined} aria-pressed={isSelected} onClick={() => select(date)}
              className={`relative z-10 col-span-1 row-start-1 flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-slate-800 ${travelling ? "" : "border border-white/90 shadow-[0_1px_2px_rgba(15,23,42,0.05)]"} ${isSelected ? "ring-2 ring-inset ring-slate-800" : ""} ${isCurrentMonth ? "" : "opacity-50"}`}
              style={{ gridColumnStart: index + 1, backgroundColor: travelling ? undefined : `color-mix(in srgb, #91a4bb ${Math.round(intensity * 58)}%, #fafbfc)` }}
              data-planner-month-date={date}>
              <span className={`grid size-[22px] place-items-center rounded-full text-xs font-semibold tabular-nums ${isToday ? "bg-slate-900 text-white" : ""}`}>{Number(date.slice(8, 10))}</span>
              <span aria-hidden className="flex h-3.5 items-center justify-center gap-px">
                {shown.map(({ visual }) => iconTypes.has(visual.type)
                  ? <span key={visual.key} className="grid size-[13px] shrink-0 place-items-center rounded-[3px] text-slate-900 [&>svg]:size-[11px]"
                    style={{ backgroundColor: visual.colour }} data-month-icon={visual.type}>{visual.icon}</span>
                  : <span key={visual.key} className="size-[7px] shrink-0 rounded-full ring-1 ring-black/10" style={{ backgroundColor: visual.colour }} />)}
                {extra ? <span className="text-[8px] font-medium leading-none text-slate-600">+{extra}</span> : null}
              </span>
              {travelling && minutes > 0 ? <span aria-hidden data-planner-travel-workload className="absolute bottom-0.5 h-[2px] w-4 rounded-full bg-slate-800"
                style={{ opacity: 0.18 + intensity * 0.78 }} /> : null}
            </button>;
          })}
          {ranges.map((range) => <button type="button" key={plannerIdentity(range.item).event}
            aria-label={`Open ${plannerItemTitle(range.item)}`} title={plannerItemTitle(range.item)}
            onClick={() => openItem(range.item)}
            className="relative z-10 min-w-0 truncate rounded-md px-1.5 text-left text-[10px] font-semibold leading-4 text-slate-800"
            style={{ gridColumn: `${range.column + 1} / span ${range.span}`, gridRow: range.lane + 2 }} data-planner-trip>
            {range.startsBefore ? "‹ " : ""}{plannerItemTitle(range.item)}{range.endsAfter ? " ›" : ""}
          </button>)}
        </div>;
      })}
    </div>
    {selected && selectedModel ? <section aria-label="Selected date agenda" className="mt-2 grid gap-2 pb-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-950">{formatDate(selected)}</h2>
          <p className="mt-0.5 text-xs text-slate-600">{selectedModel.rows.length} {selectedModel.rows.length === 1 ? "event" : "events"} · {formatPlanned(selectedModel.minutes)} planned</p>
        </div>
        <button type="button" aria-label={`Add event on ${formatDate(selected)}`} onClick={() => addEvent(selected)}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-900 text-white"><Plus size={16} aria-hidden /></button>
      </div>
      {selectedModel.rows.map(({ item, visual, time }) => {
        const location = item.sourceType === "task_deadline" ? null : item.event.location?.trim();
        const showLocation = location && normalizePlannerTitle(location) !== normalizePlannerTitle(visual.label);
        return <button key={visual.key} type="button" onClick={() => openItem(item)}
          className="flex min-w-0 items-start gap-2 rounded-xl px-3 py-2 text-left text-slate-950"
          style={{ backgroundColor: `color-mix(in srgb, ${visual.colour} 61%, #f8f8fb)` }}>
          <span className="mt-0.5 shrink-0" aria-hidden>{visual.icon}</span>
          <span className="min-w-0">
            <span className="block break-words text-sm font-semibold leading-tight">{plannerItemTitle(item)}</span>
            {time || showLocation ? <span className="mt-0.5 block break-words text-[11px] tabular-nums text-slate-700">
              {[time, showLocation ? location : null].filter(Boolean).join(" · ")}
            </span> : null}
          </span>
        </button>;
      })}
      {!selectedModel.rows.length ? <p className="text-xs text-slate-500">No events</p> : null}
    </section> : null}
  </section>;
}
