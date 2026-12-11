"use client";

import { useMemo, useState } from "react";
import { dayPosition } from "../timeLogStore/loggerDay";
import { monthHeatIntensity, monthTimelineHours, monthWorkingSummary } from "../timeLogStore/loggerMonth";
import { loggerDay, type DaySession, type LoggerDay } from "../timeLogStore/loggerTimeline";
import type { TimeLog } from "../taskStore/taskTypes";
import { LoggerHeatmapDetails, heatmapBackground } from "./LoggerHeatmapDetails";
import { LoggerCapsule } from "./LoggerCapsule";
import { LoggerComposition } from "./LoggerDayView";
import { segmentLabel, type LoggerIdentity } from "./LoggerVisuals";

const monthCard = "min-w-0 rounded-[26px] bg-white px-3 py-3 sm:px-5 sm:py-4";
const prettyDate = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "short" });

type MonthProps = {
  dates: string[];
  today: string;
  index: Map<string, DaySession[]>;
  totals: Map<string, { hours: number; colour: string | null }>;
  assignedColour: (colour?: string | null) => string | undefined;
  identity: (log: TimeLog) => LoggerIdentity;
  onEdit: (log: TimeLog) => void;
  openDay: (date: string) => void;
  formatHours: (hours: number) => string;
};

function MonthTimeline({ days, today, identity, onEdit, openDay, formatHours }: Pick<MonthProps,
  "today" | "identity" | "onEdit" | "openDay" | "formatHours"> & { days: LoggerDay[] }) {
  const { first, last } = monthTimelineHours(days);
  const ticks = Array.from({ length: last - first + 1 }, (_, index) => first + index)
    .filter((hour) => hour === first || hour === last || (hour % 2 === 0 && hour > first + 1 && hour < last - 1));
  const grid = "grid grid-cols-[2.4rem_minmax(0,1fr)_2.75rem] items-center gap-x-1 sm:grid-cols-[3.5rem_minmax(0,1fr)_3.5rem]";
  return <section className={monthCard} aria-label="Monthly timeline">
    <div className={grid}>
      <div />
      <div className="relative h-5 min-w-0 text-[10px] tabular-nums text-slate-500">
        {ticks.map((hour) => <span key={hour} className={`absolute ${hour === first ? "" : hour === last ? "-translate-x-full" : "-translate-x-1/2"}`}
          style={{ left: `${(hour-first)/(last-first)*100}%` }}>{hour}</span>)}
      </div>
      <span className="text-right text-[9px] text-slate-500">Worked</span>
    </div>
    {days.map((day) => {
      const date = new Date(day.start);
      const isToday = day.date === today;
      const start = Date.parse(`${day.date}T${String(first).padStart(2, "0")}:00:00`);
      const end = last === 24 ? day.end : Date.parse(`${day.date}T${String(last).padStart(2, "0")}:00:00`);
      const position = (time: number) => Math.min(100, Math.max(0, dayPosition(time, start, end)));
      return <div key={day.date} data-month-date={day.date}
        className={`${grid} min-h-6 ${date.getDay() === 1 ? "border-t border-slate-100" : ""} ${isToday ? "rounded-lg bg-slate-100/70" : ""} ${day.date > today ? "opacity-55" : ""}`}>
        <button type="button" aria-label={`Open ${prettyDate.format(date)}`} aria-current={isToday ? "date" : undefined} onClick={() => openDay(day.date)}
          className="flex h-full min-h-6 items-center gap-1 rounded-md px-0.5 text-[10px] tabular-nums text-slate-600 sm:px-1 sm:text-xs">
          <span>{"SMTWTFS"[date.getDay()]}</span><span className={`grid h-5 min-w-5 place-items-center rounded-full ${isToday ? "bg-slate-900 text-white" : ""}`}>{date.getDate()}</span>
        </button>
        <div className="relative min-w-0" style={{ height: Math.max(23, day.lanes * 11 + 6) }}>
          {ticks.map((hour) => <span key={hour} aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-slate-100" style={{ left: `${(hour-first)/(last-first)*100}%` }} />)}
          {day.sessions.map((session) => {
            const info = identity(session.log);
            return session.parts.map((part) => {
              const left = position(part.start);
              const style = { left: `${left}%`, width: `${position(part.end) - left}%`, top: 5 + session.lane * 11 };
              if (part.kind === "pause") return <div key={part.start} className="absolute h-2.5" style={style}><LoggerCapsule kind={part.kind} colour={info.colour} /></div>;
              const label = segmentLabel(session, info, formatHours);
              return <button key={part.start} type="button" aria-label={label} title={label} onClick={() => onEdit(session.log)}
                className="absolute h-2.5 rounded-full focus-visible:outline focus-visible:outline-2" style={style}>
                <LoggerCapsule kind={part.kind} colour={info.colour} />
              </button>;
            });
          })}
        </div>
        <span className="pr-0.5 text-right text-[10px] leading-3 tabular-nums text-slate-600 sm:pr-1 sm:text-xs">{day.hours ? formatHours(day.hours) : "—"}</span>
      </div>;
    })}
  </section>;
}

function MonthHeatmap({ days, today, totals, assignedColour, openDay, formatHours, identity }: Pick<MonthProps,
  "today" | "totals" | "assignedColour" | "openDay" | "formatHours" | "identity"> & { days: LoggerDay[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected = days.find(({ date }) => date === picked);
  return <section className={monthCard} aria-label="Monthly heatmap">
    <div className="mx-auto grid max-w-64 grid-cols-7 gap-1">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day} className="pb-0.5 text-center text-[10px] text-slate-500">{day}</span>)}
      {days.length ? Array.from({ length: (new Date(days[0].start).getDay() + 6) % 7 }, (_, index) => <span key={index} aria-hidden />) : null}
      {days.map((day) => {
        const date = new Date(day.start);
        const hours = day.date > today ? 0 : day.hours;
        return <button type="button" key={day.date} data-month-date={day.date} data-heat-intensity={monthHeatIntensity(hours)}
          aria-label={`${prettyDate.format(date)}, ${formatHours(day.hours)} worked`} aria-current={day.date === today ? "date" : undefined}
          aria-pressed={picked === day.date} onClick={() => setPicked(picked === day.date ? null : day.date)}
          className={`aspect-square min-w-0 rounded-md ring-inset focus-visible:outline focus-visible:outline-2 aria-pressed:ring-2 aria-pressed:ring-slate-800 ${day.date === today ? "ring-1 ring-slate-800" : ""} ${day.date > today ? "opacity-50" : ""}`}
          style={{ backgroundColor: heatmapBackground(hours, assignedColour(totals.get(day.date)?.colour)) }} />;
      })}
    </div>
    {selected ? <LoggerHeatmapDetails date={selected.date} sessions={selected.sessions} identity={identity} formatHours={formatHours}
      openDay={openDay} onClose={() => setPicked(null)} /> : null}
  </section>;
}

export function LoggerElapsedSummary({ summary, formatHours, label, averageLabel = "Per calendar day" }: {
  summary: ReturnType<typeof monthWorkingSummary>; formatHours: MonthProps["formatHours"]; label: string; averageLabel?: string;
}) {
  return (
    <section className={`${monthCard} grid grid-cols-3 gap-1.5`} aria-label={label}>
      {[[formatHours(summary.total), "Total worked"], [String(summary.active), "Active days"], [formatHours(summary.average), averageLabel]].map(([value, name]) => (
        <div key={name}>
          <div className="text-sm font-semibold tabular-nums sm:text-base">{value}</div>
          <div className="mt-0.5 text-[10px] text-slate-600">{name}</div>
        </div>
      ))}
    </section>
  );
}

export function LoggerMonthView(props: MonthProps) {
  const { dates, index, today, identity, formatHours } = props;
  const [view, setView] = useState<"Timeline" | "Heatmap">("Timeline");
  const days = useMemo(() => dates.map((date) => loggerDay(date, index.get(date))), [dates, index]);
  const summary = monthWorkingSummary(days, today);
  return <>
    <LoggerElapsedSummary summary={summary} formatHours={formatHours} label="Monthly summary" />
    <div className="grid max-w-xs grid-cols-2 rounded-full bg-[#e8e8ed] p-1" role="group" aria-label="Month visualization">
      {(["Timeline", "Heatmap"] as const).map((option) => (
        <button key={option} type="button" aria-pressed={view === option}
          className={`min-h-9 rounded-full px-3 text-xs ${view === option ? "bg-white font-semibold shadow-sm" : "text-slate-600"}`}
          onClick={() => setView(option)}>{option}</button>
      ))}
    </div>
    {view === "Timeline" ? <MonthTimeline {...props} days={days} /> : <MonthHeatmap {...props} days={days} />}
    <LoggerComposition period="month" sessions={days.flatMap(({ sessions }) => sessions)} identity={identity} formatHours={formatHours} />
  </>;
}
