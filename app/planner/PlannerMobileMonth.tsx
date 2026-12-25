"use client";

import { plannerTripInk } from "./plannerAppearance";

import { ChevronRight, Plus } from "lucide-react";
import { plannerAgenda } from "./plannerAgenda";
import { monthPlannedMinutes, monthTravelLanes } from "./plannerMonth";
import { eventLocalDate, plannerItemTitle, type PlannerDateItem, type PlannerMonthDay } from "./plannerDomain";
import { plannerIdentity } from "./plannerSemantics";
import { plannerPassive, PlannerEventCard, PlannerPassiveStrip, type PlannerAppearance } from "./PlannerAgenda";

const compactDate = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dateFormat = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });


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
  appearance: PlannerAppearance;
  strategic?: boolean;
  openDay: (date: string) => void;
  select: (date: string) => void;
  openItem: (item: PlannerDateItem) => void;
  addEvent: (date: string) => void;
};

export function PlannerMobileMonth({ weeks, today, selected, itemsByDate, appearance, select, openItem, addEvent, openDay, strategic = false }: Props) {
  const model = (date: string) => {
    const agenda = plannerAgenda(date, (itemsByDate[date] ?? []).filter((item) => !strategic || appearance(item).strategic));
    const rows = [...agenda.untimed, ...agenda.timed].map((row) => ({ ...row, visual: appearance(row.item) }));
    const minutes = strategic ? 0 : monthPlannedMinutes(agenda.timed, (item) => plannerPassive(item, appearance));
    return { rows, minutes };
  };
  const selectedModel = selected && Object.hasOwn(itemsByDate, selected) ? model(selected) : null;
  return <section aria-label="Planner Month" className={`grid min-w-0 gap-2.5 ${strategic ? "" : "md:hidden"}`}>
    <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
      {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
    </div>
    <div className="grid gap-1.5" aria-label="Month calendar">
      {weeks.map((week) => {
        const days = week.map(({ date, isCurrentMonth }) => ({ date, isCurrentMonth, ...model(date) }));
        const inMonth = days.filter(({ isCurrentMonth }) => isCurrentMonth);
        const trips = new Map<string, PlannerDateItem>();
        for (const day of inMonth) for (const { item } of day.rows) {
          if (plannerPassive(item, appearance)) trips.set(plannerIdentity(item).event, item);
        }
        const ranges = monthTravelLanes(inMonth.map(({ date }) => date), [...trips.values()], days.findIndex(({ isCurrentMonth }) => isCurrentMonth));
        const rangeRows = Math.max(0, ...ranges.map(({ lane }) => lane + 1));
        // The range rows share the same column tracks as the date tiles.
        return <div key={week[0]?.date} data-planner-month-week className="relative isolate grid grid-cols-7 gap-x-1"
          style={{ gridTemplateRows: `${strategic ? "44px" : "clamp(48px, 14.25vw, 56px)"}${rangeRows ? ` repeat(${rangeRows}, 19px)` : ""}` }}>
          {ranges.map((range) => <div key={plannerIdentity(range.item).event} aria-hidden
            className={`pointer-events-none z-0 row-start-1 ${range.startsBefore ? "rounded-l-md" : "rounded-l-xl"} ${range.endsAfter ? "rounded-r-md" : "rounded-r-xl"}`}
            style={{ gridColumn: `${range.column + 1} / span ${range.span}`, gridRow: "1 / 2",
              backgroundColor: `color-mix(in srgb, ${appearance(range.item).colour} var(--planner-span-wash, 12%), transparent)` }} />)}
          {days.map(({ date, isCurrentMonth, rows, minutes }, index) => {
            const dayRanges = ranges.filter(({ column, span }) => index >= column && index < column + span);
            const travelling = dayRanges.length > 0;
            const indicators = rows.filter(({ item, visual }) => !plannerPassive(item, appearance) &&
              (visual.type !== "flight" || item.sourceType !== "task_deadline" && !item.event.allDay && eventLocalDate(item.event.startAt) === date));
            const outstanding = rows.length - dayRanges.length;
            const shown = indicators.slice(0, outstanding > 3 || outstanding > indicators.length ? 2 : 3);
            const extra = outstanding - shown.length;
            const intensity = Math.min(minutes / 480, 1);
            const isToday = date === today;
            const isSelected = date === selected;
            return <button key={date} type="button" aria-label={`${formatDate(date)}, ${rows.length} ${rows.length === 1 ? "event" : "events"}${strategic ? "" : `, ${formatPlanned(minutes)} planned`}`}
              disabled={strategic && !isCurrentMonth} aria-current={isToday ? "date" : undefined} aria-pressed={isSelected} onClick={() => select(date)}
              className={`relative z-10 col-span-1 row-start-1 flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl planner-day-tile border border-white/90 shadow-[0_1px_2px_rgba(15,23,42,0.05)] ${isSelected ? "ring-2 ring-inset ring-[#5271FF]" : ""} ${isCurrentMonth ? "" : "opacity-40"}`}
              style={{ gridColumnStart: index + 1 }}
              data-today={isToday || undefined} data-travel-day={travelling || undefined}
              data-planner-month-date={date}>
              <span className={`grid size-[22px] place-items-center rounded-full text-xs font-semibold tabular-nums`}>{Number(date.slice(8, 10))}</span>
              <span aria-hidden className="flex h-3.5 items-center justify-center gap-px">
                {shown.map(({ visual }) => strategic
                  ? <span key={visual.key} className="grid size-[13px] shrink-0 place-items-center rounded-[3px] [&>svg]:size-[11px]"
                    style={{ backgroundColor: visual.colour, color: visual.foreground }}>{visual.typeIcon}</span>
                  : <span key={visual.key} className="size-[7px] shrink-0 rounded-full ring-1 ring-black/10" style={{ backgroundColor: visual.colour }} />)}
                {extra ? <span className={`text-[8px] font-medium leading-none ${isToday ? "text-white" : "text-slate-600"}`}>+{extra}</span> : null}
              </span>
              {!strategic ? <span aria-hidden data-planner-month-workload className={`relative block h-[3px] w-6 overflow-hidden rounded-full ${isToday ? "bg-white/25" : "bg-slate-200/90"}`}>
                <span className={`absolute inset-y-0 left-0 rounded-full ${isToday ? "bg-white" : "bg-slate-500"}`} style={{ width: `${intensity * 100}%` }} />
              </span> : null}
            </button>;
          })}
          {ranges.map((range) => <button type="button" key={plannerIdentity(range.item).event}
            aria-label={`Open ${plannerItemTitle(range.item)}`} title={plannerItemTitle(range.item)}
            onClick={() => openItem(range.item)}
            className="relative z-10 flex min-w-0 items-start gap-0.5 px-1 text-left text-[10px] font-semibold leading-[13px]"
            style={{ gridColumn: `${range.column + 1} / span ${range.span}`, gridRow: range.lane + 2, color: plannerTripInk }} data-planner-trip>
            {range.startsBefore ? <span aria-hidden>‹</span> : null}
            <span className="min-w-0 truncate">{plannerItemTitle(range.item)}</span>
            {range.endsAfter ? <span aria-hidden>›</span> : null}
            <span aria-hidden data-planner-trip-line className="absolute inset-x-0 bottom-px h-1 rounded-full"
              style={{ backgroundColor: appearance(range.item).colour }} />
          </button>)}
        </div>;
      })}
    </div>
    {selected && selectedModel ? <section aria-label="Selected date agenda" className="mt-2 grid gap-2 pb-3">
      <h2 className="text-sm font-semibold text-slate-950 md:hidden"><button type="button" onClick={() => openDay(selected)} className="min-h-8 text-left">
        {compactDate.format(new Date(selected + "T00:00:00"))} · {selectedModel.rows.length} {selectedModel.rows.length === 1 ? "event" : "events"}
      </button></h2>
      <div className="hidden items-center justify-between gap-2 md:flex">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-950"><button type="button" onClick={() => openDay(selected)} className="flex items-center gap-1 text-left">{formatDate(selected)} <ChevronRight size={14} aria-hidden /></button></h2>
          <p className="mt-0.5 text-xs text-slate-600">{selectedModel.rows.length} {selectedModel.rows.length === 1 ? "event" : "events"}{!strategic ? ` · ${formatPlanned(selectedModel.minutes)} planned` : ""}</p>
        </div>
        {!strategic ? <button type="button" aria-label={`Add event on ${formatDate(selected)}`} onClick={() => addEvent(selected)}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-900 text-white"><Plus size={16} aria-hidden /></button> : null}
      </div>
      {selectedModel.rows.filter(({ item }) => plannerPassive(item, appearance)).map(({ item, visual, time }) =>
        <PlannerPassiveStrip key={visual.key} item={item} time={time} appearance={appearance} openItem={openItem} />)}
      {selectedModel.rows.filter(({ item }) => !plannerPassive(item, appearance)).map(({ item, visual, time }) =>
        <PlannerEventCard key={visual.key} item={item} time={time} appearance={appearance} openItem={openItem} />)}
      {!selectedModel.rows.length ? <p className="text-xs text-slate-500">No events</p> : null}
    </section> : null}
  </section>;
}
