"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { TimeLog } from "../taskStore/taskTypes";
import type { DaySession } from "../timeLogStore/loggerTimeline";
import { loggerYearSummary, yearHeatmapDates } from "../timeLogStore/loggerYear";
import { LoggerComposition } from "./LoggerDayView";
import { LoggerHeatmapDetails, heatmapBackground } from "./LoggerHeatmapDetails";
import { LoggerElapsedSummary } from "./LoggerMonthView";
import type { LoggerIdentity } from "./LoggerVisuals";

const card = "min-w-0 rounded-[26px] bg-white px-3 py-3 sm:px-5 sm:py-4";
const monthFormatter = new Intl.DateTimeFormat("en", { month: "short" });
const fullDate = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

type YearProps = {
  year: number; today: string; earliestDate?: string;
  index: Map<string, DaySession[]>;
  totals: Map<string, { hours: number; colour: string | null }>;
  assignedColour: (colour?: string | null) => string | undefined;
  identity: (log: TimeLog) => LoggerIdentity;
  formatHours: (hours: number) => string;
  openDay: (date: string) => void;
  openMonth: (date: string) => void;
};

export function LoggerYearView({ year, today, earliestDate, index, totals, assignedColour, identity, formatHours, openDay, openMonth }: YearProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const { dates, firstYear } = useMemo(() => yearHeatmapDates(earliestDate, today, year), [earliestDate, today, year]);
  const focusDate = today.startsWith(`${year}-`) ? today : `${year}-01-01`;
  useLayoutEffect(() => {
    const container = scroller.current;
    const cell = container?.querySelector<HTMLElement>(`[data-heat-date="${focusDate}"]`);
    if (container && cell) container.scrollLeft += cell.getBoundingClientRect().left - container.getBoundingClientRect().left - container.clientWidth * 0.65;
  }, [focusDate, firstYear]);

  const selected = picked && dates.includes(picked) ? picked : null;
  const rows = [...index.entries()].filter(([date]) => date.startsWith(`${year}-`) && date <= today);
  const summary = loggerYearSummary(year, today, [...totals].map(([date, { hours }]) => ({ date, hours })));
  const months = Array.from({ length: 12 }, () => new Map<string, { info: LoggerIdentity; hours: number }>());
  const categories = new Map<string, LoggerIdentity>();
  for (const [date, sessions] of rows) {
    const month = months[Number(date.slice(5, 7)) - 1];
    for (const { log, hours } of sessions) {
      if (hours <= 0) continue;
      const info = identity(log);
      const key = info.categoryId ?? info.category;
      categories.set(key, info);
      month.set(key, { info, hours: (month.get(key)?.hours ?? 0) + hours });
    }
  }
  const maxHours = Math.max(1, ...months.map((month) => [...month.values()].reduce((sum, { hours }) => sum + hours, 0)));
  return <>
    <LoggerElapsedSummary summary={summary} formatHours={formatHours} label="Yearly summary" averageLabel="Per month" />
    <section className={card} aria-label="Year activity heatmap">
      <div className="flex min-w-0 items-start gap-1.5">
        <div className="mt-6 grid shrink-0 grid-rows-7 gap-[3px] text-[9px] text-slate-500" aria-hidden>
          {["M", "T", "W", "T", "F", "S", "S"].map((name, i) => <span className="h-3.5 leading-[14px]" key={i}>{name}</span>)}
        </div>
        <div ref={scroller} tabIndex={0} aria-label="Scrollable activity history"
          className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain pb-2">
          <div className="grid w-max auto-cols-[14px] grid-rows-[21px_repeat(7,14px)] gap-[3px]">
            {dates.map((date, index) => {
              const yearMonth = date.slice(0, 7);
              const hours = totals.get(date)?.hours ?? 0;
              const future = date > today;
              const day = new Date(`${date}T00:00:00`);
              const column = Math.floor(index / 7) + 1;
              const outside = Number(date.slice(0, 4)) < firstYear;
              if (outside) return null;
              return <HeatmapEntry key={date} date={date} monthStart={date.endsWith("-01")} yearMonth={yearMonth}
                day={day} hours={hours} future={future} today={date === today} picked={selected === date}
                colour={assignedColour(totals.get(date)?.colour)} column={column} row={index % 7 + 2}
                formatHours={formatHours} openMonth={openMonth} onPick={() => setPicked(selected === date ? null : date)} />;
            })}
          </div>
        </div>
      </div>
      {selected ? <LoggerHeatmapDetails date={selected} sessions={index.get(selected) ?? []} identity={identity} formatHours={formatHours}
        openDay={openDay} onClose={() => setPicked(null)} /> : null}
    </section>
    <LoggerComposition period="year" sessions={rows.flatMap(([, sessions]) => sessions)} identity={identity} formatHours={formatHours} />
    <section className={card} aria-label="Monthly category durations">
      <h2 className="text-sm font-semibold">Monthly working time</h2>
      <div className="mt-2 grid grid-cols-12 items-end gap-1 sm:gap-2">
        {months.map((month, i) => {
          const label = monthFormatter.format(new Date(year, i, 1));
          const parts = [...month.entries()];
          const total = parts.reduce((sum, [, { hours }]) => sum + hours, 0);
          const title = `${label}: ${formatHours(total)}${parts.map(([, { info, hours }]) => `, ${info.category} ${formatHours(hours)}`).join("")}`;
          return <div key={i} className="grid min-w-0 grid-rows-[4.5rem_auto] gap-1 text-center" role="img" aria-label={title} title={title}>
            <div className="flex flex-col-reverse overflow-hidden rounded-sm bg-slate-50">
              {[...categories.keys()].flatMap((key) => {
                const entry = month.get(key);
                return entry ? [<span key={key} style={{ backgroundColor: entry.info.colour, height: `${entry.hours / maxHours * 100}%` }} />] : [];
              })}
            </div>
            <span className="text-[8px] text-slate-600 sm:text-[10px]">{label}</span>
          </div>;
        })}
      </div>
    </section>
  </>;
}

function HeatmapEntry({ date, monthStart, yearMonth, day, hours, future, today, picked, colour, column, row, formatHours, openMonth, onPick }: {
  date: string; monthStart: boolean; yearMonth: string; day: Date; hours: number; future: boolean; today: boolean; picked: boolean;
  colour?: string; column: number; row: number; formatHours: YearProps["formatHours"]; openMonth: YearProps["openMonth"]; onPick: () => void;
}) {
  const label = `${fullDate.format(day)}, ${formatHours(hours)} worked`;
  return <>
    {monthStart ? <button type="button" onClick={() => openMonth(date)} aria-label={`Open ${monthFormatter.format(day)} ${yearMonth.slice(0, 4)}`}
      style={{ gridColumn: `${column} / span 3`, gridRow: 1 }} className="whitespace-nowrap text-left text-[9px] font-medium text-slate-600">
      {monthFormatter.format(day)} {yearMonth.slice(0, 4)}
    </button> : null}
    <button type="button" data-heat-date={date} aria-label={future ? `${fullDate.format(day)}, future date` : label} title={label} aria-current={today ? "date" : undefined}
      aria-pressed={picked} disabled={future} onClick={onPick}
      className={`size-3.5 rounded-[3px] ring-inset focus-visible:outline focus-visible:outline-2 aria-pressed:ring-2 aria-pressed:ring-slate-800 ${today ? "ring-1 ring-slate-800" : ""} ${future ? "opacity-45" : ""}`}
      style={{ gridColumn: column, gridRow: row, backgroundColor: future ? "transparent" : heatmapBackground(hours, colour, "var(--logger-year-heat-base, #edf0f3)") }} />
  </>;
}
