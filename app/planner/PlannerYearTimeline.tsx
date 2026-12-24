"use client";

import { plannerTripBackground, plannerTripInk } from "./plannerAppearance";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { monthTravelLanes } from "./plannerMonth";
import { plannerPassive, type PlannerAppearance } from "./PlannerAgenda";
import { plannerItemTitle, type PlannerDateItem, type PlannerYearMonth } from "./plannerDomain";
import { plannerIdentity } from "./plannerSemantics";

export function PlannerYearTimeline({ months, itemsByDate, today, appearance, openItem }: {
  months: PlannerYearMonth[]; itemsByDate: Record<string, PlannerDateItem[]>; today: string;
  appearance: PlannerAppearance; openItem: (item: PlannerDateItem) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return <section aria-label="Planner Year" className="grid gap-3">
    {[0,1,2,3].map((quarter) => <div key={quarter} className="grid gap-1.5">
      <h2 className="px-1 text-xs font-semibold text-slate-500">Q{quarter+1}</h2>
      {months.slice(quarter*3,quarter*3+3).map((month) => {
        const dates = month.days.filter((day) => day.isCurrentMonth).map(({ date }) => date);
        const items = new Map<string, { item: PlannerDateItem; index: number }>();
        dates.forEach((date,index) => {
          for (const item of itemsByDate[date] ?? []) {
            if (!appearance(item).strategic) continue;
            const key = plannerIdentity(item).event;
            if (!items.has(key)) items.set(key, { item,index });
          }
        });
        const chronological = (item: PlannerDateItem) => item.sourceType === "task_deadline" || item.event.allDay
          ? -Infinity : Date.parse(item.event.startAt ?? "") || -Infinity;
        const entries = [...items.values()].sort((a, b) =>
          a.index - b.index || chronological(a.item) - chronological(b.item) || plannerItemTitle(a.item).localeCompare(plannerItemTitle(b.item)));
        const ranges = monthTravelLanes(dates, entries.filter(({ item }) => plannerPassive(item, appearance)).map(({ item }) => item), 0);
        const lanes = Math.max(0, ...ranges.map(({ lane }) => lane + 1));
        const active = entries.filter(({ item }) => !plannerPassive(item, appearance));
        const counts = new Map<number,number>();
        const dots = active.map((entry) => { const lane = counts.get(entry.index) ?? 0; counts.set(entry.index,lane+1); return { ...entry,lane }; });
        const dotHeight = Math.max(10,Math.max(0,...counts.values())*8);
        const size = dates.length;
        const isExpanded = expanded === month.id;
        return <div key={month.id}>
          <button type="button" onClick={() => setExpanded(isExpanded ? null : month.id)} aria-expanded={isExpanded}
            aria-label={`${month.label} ${month.id.slice(0,4)}`} data-planner-year-month={month.id}
            className={`grid w-full grid-cols-[32px_minmax(0,1fr)] items-center gap-1 rounded-xl bg-white px-2 py-1.5 text-left ${isExpanded ? "ring-2 ring-inset ring-[#5271FF]" : ""}`}>
            <span className="text-xs font-semibold text-slate-700">{month.label}</span>
            <span className="relative isolate block" style={{ height: 17+lanes*14+dotHeight }}>
              {Array.from({ length: Math.ceil(size/7) }, (_, week) => <span key={week} aria-hidden className={`absolute inset-y-0 rounded-sm ${week%2 ? "bg-slate-100" : ""}`}
                style={{ left: `${week*700/size}%`, width: `${Math.min(7,size-week*7)*100/size}%` }} />)}
              {[1,5,10,15,20,25,30].filter((day) => day<=size).map((day) => <span key={day} className="absolute top-0 -translate-x-1/2 text-[9px] tabular-nums text-slate-950" style={{ left: `${(day-.5)*100/size}%` }}>{day}</span>)}
              {ranges.map((range) => <span key={plannerIdentity(range.item).event} className="absolute truncate rounded-sm px-0.5 text-[9px] font-medium" data-planner-trip
                style={{ top: 14+range.lane*14, left: `${range.column*100/size}%`, width: `${range.span*100/size}%`, backgroundColor: plannerTripBackground(appearance(range.item).colour, 30), color: plannerTripInk }}>{plannerItemTitle(range.item)}</span>)}
              {dots.map(({ item,index,lane }) => <span key={plannerIdentity(item).event} aria-hidden className="absolute z-10 h-1.5 -translate-x-1/2 rounded-full" title={plannerItemTitle(item)}
                style={{ top: 16+lanes*14+lane*8, left: `${(index+.5)*100/size}%`, width: `min(6px, ${80/size}%)`, background: appearance(item).colour }} />)}
              {dates.includes(today) ? <span aria-hidden className="absolute inset-y-0 w-px bg-[#172033]" style={{ left: `${(dates.indexOf(today)+.5)*100/size}%` }} /> : null}
            </span>
          </button>
          {isExpanded ? <div className="grid gap-1 px-1 py-2">
            {entries.map(({ item, index }) => <button type="button" key={plannerIdentity(item).event} onClick={() => openItem(item)}
              className="flex min-w-0 items-center gap-2 rounded-lg bg-white px-2 py-1.5 text-left text-xs text-slate-800">
              <span className="shrink-0 tabular-nums">{dates[index].slice(8)} {month.label}</span>
              <span style={{ color: appearance(item).colour }} className="shrink-0">{appearance(item).icon}</span>
              <span className="min-w-0 flex-1 break-words font-medium">{plannerItemTitle(item)}</span><ChevronRight size={14} aria-hidden />
            </button>)}
            {!entries.length ? <p className="px-2 text-xs text-slate-500">No milestones</p> : null}
          </div> : null}
        </div>;
      })}
    </div>)}
  </section>;
}
