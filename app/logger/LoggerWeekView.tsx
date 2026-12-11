"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { TimeLog } from "../taskStore/taskTypes";
import { dayPosition } from "../timeLogStore/loggerDay";
import { monthTimelineHours, monthWorkingSummary } from "../timeLogStore/loggerMonth";
import { loggerDay, type DaySession } from "../timeLogStore/loggerTimeline";
import { LoggerCapsule } from "./LoggerCapsule";
import { LoggerComposition } from "./LoggerDayView";
import { LoggerElapsedSummary } from "./LoggerMonthView";
import { LoggerAllLogs, segmentLabel, sessionRange, type LoggerIdentity } from "./LoggerVisuals";

const dayName = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" });
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function LoggerWeekView({ dates, today, index, history, identity, openDay, onEdit, formatHours }: {
  dates: string[]; today: string;
  index: Map<string, DaySession[]>; history: Map<string, DaySession[]>;
  identity: (log: TimeLog) => LoggerIdentity; openDay: (date: string) => void; onEdit: (log: TimeLog) => void;
  formatHours: (hours: number) => string;
}) {
  const days = useMemo(() => dates.map((date) => loggerDay(date, index.get(date))), [dates, index]);
  const elapsedDays = days.filter(({ date }) => date <= today);
  const summary = monthWorkingSummary(elapsedDays, today);
  const { first, last } = monthTimelineHours(days);
  const marks = Array.from({ length: last - first + 1 }, (_, step) => first + step)
    .filter((hour) => hour === first || hour === last || hour % 2 === 0);
  const [selected, setSelected] = useState<{ log: TimeLog; unknown: boolean; left: number; top: number } | null>(null);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!selected) return;
    const dismiss = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest("[data-week-session], [data-week-popover]")) setSelected(null);
    };
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSelected(null); };
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", close);
    };
  }, [selected]);

  return <>
    <LoggerElapsedSummary summary={summary} formatHours={formatHours} label="Weekly summary" />
    <section ref={card} className="relative min-w-0 rounded-[26px] bg-white px-2.5 py-3 sm:px-5 sm:py-4" aria-label="Weekly calendar">
      <div className="grid grid-cols-[1.4rem_repeat(7,minmax(0,1fr))] gap-x-0.5 sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))] sm:gap-x-1">
        <span aria-hidden />
        {days.map((day, index) => {
          const date = new Date(day.start);
          const isToday = day.date === today;
          return <button key={day.date} type="button" aria-label={`Open ${dayName.format(date)}`} aria-current={isToday ? "date" : undefined} onClick={() => openDay(day.date)}
            className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-medium tabular-nums text-slate-600 sm:text-xs ${day.date > today ? "opacity-55" : ""}`}>
            <span>{weekdays[index]}</span>
            <span className={`grid h-5 min-w-5 place-items-center rounded-full ${isToday ? "bg-[#14263f] text-white" : ""}`}>{date.getDate()}</span>
          </button>;
        })}
      </div>
      <div className="relative mt-1 grid grid-cols-[1.4rem_repeat(7,minmax(0,1fr))] gap-x-0.5 sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))] sm:gap-x-1"
        style={{ height: Math.max(220, (last - first) * 17) }}>
        {marks.map((hour) => {
          const top = `${(hour - first) / (last - first) * 100}%`;
          return <div key={hour} className="pointer-events-none absolute inset-x-0 flex items-center gap-1" style={{ top }}>
            <span className="w-5 -translate-y-1/2 text-[9px] leading-none tabular-nums text-slate-600 sm:w-7 sm:text-[11px]">{hour}</span>
            <span className="h-px flex-1 -translate-y-1 bg-slate-100" />
          </div>;
        })}
        <span aria-hidden />
        {days.map((day) => {
          const start = Date.parse(`${day.date}T${String(first).padStart(2, "0")}:00:00`);
          const end = last === 24 ? day.end : Date.parse(`${day.date}T${String(last).padStart(2, "0")}:00:00`);
          const position = (time: number) => Math.min(100, Math.max(0, dayPosition(time, start, end)));
          return <div key={day.date} data-week-date={day.date} className={`relative min-w-0 border-l border-slate-100/70 ${day.date > today ? "opacity-45" : ""}`}>
            {day.sessions.map((session) => {
              const info = identity(session.log);
              const label = segmentLabel(session, info, formatHours);
              return session.parts.map((part) => {
                const top = position(part.start);
                const height = position(part.end) - top;
                const left = session.lane / day.lanes * 100;
                const width = 100 / day.lanes;
                return <div key={part.start} className="absolute" data-week-part={part.kind} style={{
                  top: `${top}%`, height: `${height}%`, left: `calc(${left}% + 1px)`, width: `calc(${width}% - 2px)`,
                }}>
                  <LoggerCapsule kind={part.kind} colour={info.colour} />
                  {part.kind !== "pause" ? <button type="button" data-week-session aria-label={label}
                    aria-expanded={selected?.log.id === session.log.id}
                    className="absolute top-1/2 left-0 h-full min-h-5 w-full -translate-y-1/2 rounded-full focus-visible:outline focus-visible:outline-2"
                    onClick={(event) => {
                      if (selected?.log.id === session.log.id) { setSelected(null); return; }
                      const rect = card.current!.getBoundingClientRect();
                      const block = event.currentTarget.getBoundingClientRect();
                      const navTop = document.querySelector<HTMLElement>('[aria-label="Mobile navigation"]')?.getBoundingClientRect().top || Infinity;
                      const viewportBottom = Math.min(navTop, window.visualViewport?.height ?? innerHeight);
                      const roomBelow = viewportBottom - block.bottom;
                      const popoverTop = roomBelow >= 112 ? block.bottom + 5 : Math.max(8, block.top - 108);
                      setSelected({ log: session.log, unknown: part.kind === "envelope", left: block.left + block.width / 2 - rect.left, top: popoverTop - rect.top });
                    }} /> : null}
                </div>;
              });
            })}
          </div>;
        })}
      </div>
      <div className="mt-1 grid grid-cols-[1.4rem_repeat(7,minmax(0,1fr))] gap-x-0.5 border-t border-slate-100 pt-2 sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))] sm:gap-x-1">
        <span aria-hidden />
        {days.map((day) => <span key={day.date} data-week-total={day.date} className={`min-w-0 text-center text-[9px] leading-tight tabular-nums text-slate-600 sm:text-xs ${day.date > today ? "opacity-55" : ""}`}>
          {day.hours ? formatHours(day.hours) : "—"}
        </span>)}
      </div>
      {selected ? <div role="dialog" aria-label="Session details" data-week-popover
        className="absolute z-30 w-52 -translate-x-1/2 rounded-2xl bg-slate-900 p-3 pr-9 text-white shadow-md"
        style={{ left: `clamp(7rem, ${selected.left}px, calc(100% - 7rem))`, top: selected.top }}>
        <div className="line-clamp-2 break-words text-xs font-semibold">{identity(selected.log).task}</div>
        <div className="mt-1 text-[11px] tabular-nums">{sessionRange(selected.log)} · {formatHours(selected.log.hours ?? 0)} worked</div>
        {selected.unknown ? <div className="mt-1 text-[10px] text-slate-200">Historical pause positions unavailable</div> : null}
        <button type="button" onClick={() => setSelected(null)} aria-label="Close session details" className="absolute top-0 right-0 grid size-8 place-items-center rounded-full"><X size={14} /></button>
      </div> : null}
    </section>
    <LoggerComposition period="week" sessions={elapsedDays.flatMap(({ sessions }) => sessions)} identity={identity} formatHours={formatHours} />
    <LoggerAllLogs compact index={history} identity={identity} onEdit={onEdit} formatHours={formatHours} />
  </>;
}
