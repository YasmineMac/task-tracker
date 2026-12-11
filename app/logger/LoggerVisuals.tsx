"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TimeLog } from "../taskStore/taskTypes";
import { clockHours, donutShares, loggerDateList, loggerDay, type DaySession, type LoggerDay } from "../timeLogStore/loggerTimeline";

export type LoggerIdentity = { task: string; category: string; colour: string; categoryId?: string };
type Row = { id: string; title: string; hours: number; colour: string; categoryId?: string | null };
type Common = {
  identity: (log: TimeLog) => LoggerIdentity;
  onEdit: (log: TimeLog) => void;
  formatHours: (hours: number) => string;
};
export const loggerCard = "min-w-0 rounded-[26px] bg-white p-3.5 sm:p-5";
const HOUR_MS = 3_600_000;
const dayFormatter = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "short" });
const monthFormatter = new Intl.DateTimeFormat("en", { month: "short" });
const clockFormatter = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function labelDate(date: string) { return dayFormatter.format(new Date(`${date}T00:00:00`)); }
function sessionRange(log: TimeLog) {
  if (log.timing?.end) {
    const start = new Date(log.timing.start);
    const end = new Date(log.timing.end);
    return `${clockFormatter.format(start)}–${start.toDateString() === end.toDateString() ? "" : `${monthFormatter.format(end)} ${end.getDate()} `}${clockFormatter.format(end)}`;
  }
  if (!log.startTime || !log.endTime) return "Time not recorded";
  return `${log.startTime}–${log.endDate && log.endDate !== log.date ? `${monthFormatter.format(new Date(`${log.endDate}T00:00:00`))} ${Number(log.endDate.slice(-2))} ` : ""}${log.endTime}`;
}
function segmentLabel(session: DaySession, identity: LoggerIdentity, formatHours: Common["formatHours"]) {
  const unknown = session.parts[0]?.kind === "envelope";
  return `${identity.task}, ${sessionRange(session.log)}, ${formatHours(session.log.hours ?? 0)} worked${unknown ? ", elapsed session with unknown work intervals" : ""}`;
}

export function LoggerPeriodSummary({ hours, activeDays, formatHours }: { hours: number; activeDays: number; formatHours: Common["formatHours"] }) {
  return <section className={`${loggerCard} grid grid-cols-3 gap-2`} aria-label="Period summary">
    {[
      [formatHours(hours), "Total worked"],
      [formatHours(activeDays ? hours / activeDays : 0), "Per active day"],
      [String(activeDays), "Active days"],
    ].map(([value, name]) => (
      <div key={name}>
        <div className="text-sm font-semibold tabular-nums text-slate-950 sm:text-lg">{value}</div>
        <div className="mt-1 text-[10px] text-slate-500 sm:text-xs">{name}</div>
      </div>
    ))}
  </section>;
}

export function LoggerDayView({ day, categoryRows, identity, onEdit, formatHours }: Common & {
  day: LoggerDay; categoryRows: Row[];
}) {
  const layout = donutShares(categoryRows.map((row) => row.hours));
  const parts = day.sessions.flatMap((session) => session.parts);
  const first = parts.length ? Math.min(...parts.map((part) => part.start)) : day.start;
  const scroll = useRef<HTMLDivElement>(null);
  const hourHeight = 62;
  const pixels = (time: number) => (time - day.start) / HOUR_MS * hourHeight;
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = Math.max(0, Math.floor((first - day.start) / HOUR_MS) * hourHeight - 22);
  }, [day.start, first]);
  let segmentStart = 0;
  return <>
    <section className={`${loggerCard} grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6`} aria-label="Daily working time">
      <div className="relative grid aspect-square place-items-center">
        <svg aria-hidden className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" stroke="#edf0f3" strokeWidth="8" fill="none" />
          {categoryRows.map((row, i) => {
            const start = segmentStart;
            const size = layout.fractions[i] * 100;
            segmentStart += size;
            return <circle key={row.id} data-donut-share={size} cx="50" cy="50" r="44" pathLength="100" stroke={row.colour}
              strokeWidth="8" fill="none" strokeDasharray={`${size} 100`} strokeDashoffset={-start} />;
          })}
        </svg>
        <span className="relative text-base font-semibold tabular-nums sm:text-xl">{formatHours(day.hours)}</span>
      </div>
      <ul className="max-h-36 min-w-0 space-y-2 overflow-y-auto">
        {categoryRows.map((row) => (
          <li key={row.id}>
            <div className="flex items-start justify-between gap-2 text-[11px] leading-tight">
              <span className="min-w-0 break-words">{row.title}</span><span className="shrink-0 tabular-nums text-slate-600">{formatHours(row.hours)}</span>
            </div>
            <div className="mt-1 h-[3px] rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ backgroundColor: row.colour, width: `${row.hours / layout.total * 100}%` }} /></div>
          </li>
        ))}
        {!categoryRows.length ? <li className="text-xs text-slate-500">No time logged</li> : null}
      </ul>
    </section>
    <section className={loggerCard} aria-label="Daily timeline">
      {parts.length ? (
        <div ref={scroll} className="relative max-h-[440px] overflow-y-auto overscroll-contain sm:max-h-[520px]" tabIndex={0} aria-label="Hours of the day">
          <div className="relative" style={{ height: pixels(day.end) }}>
            {clockHours(day).map(({ timestamp, hour }) => (
              <div key={timestamp} className="absolute inset-x-0 flex items-start gap-2 text-[10px] text-slate-500" style={{ top: pixels(timestamp) }}>
                <span className="w-6 shrink-0 tabular-nums">{hour.padStart(2, "0")}</span><span className="mt-2 flex-1 border-t border-slate-100" />
              </div>
            ))}
            <div className="absolute inset-y-0 left-8 right-1">
              {day.sessions.map((session) => {
                const info = identity(session.log);
                const titlePart = session.parts.find((part) => part.kind !== "pause" && pixels(part.end) - pixels(part.start) >= 26);
                return session.parts.map((part) => {
                  const left = session.lane / day.lanes * 100;
                  const width = 100 / day.lanes;
                  const height = pixels(part.end) - pixels(part.start);
                  if (part.kind === "pause") return <span key={part.start} aria-hidden data-pause-connector
                    className="pointer-events-none absolute w-px" style={{ top: pixels(part.start), height, left: `calc(${left}% + 8px)`, backgroundColor: info.colour }} />;
                  return <button key={part.start} type="button" onClick={() => onEdit(session.log)} aria-label={segmentLabel(session, info, formatHours)}
                    title={segmentLabel(session, info, formatHours)}
                    className={`absolute overflow-hidden rounded-xl border-l-[3px] text-left focus-visible:z-10 focus-visible:outline focus-visible:outline-2 ${part.kind === "envelope" ? "border border-dashed" : ""}`}
                    data-timeline-kind={part.kind} style={{
                      top: pixels(part.start), height, left: `calc(${left}% + 1px)`, width: `calc(${width}% - 3px)`,
                      borderColor: info.colour,
                      backgroundColor: `color-mix(in srgb, ${info.colour} ${part.kind === "work" ? 16 : 5}%, white)`,
                    }}>
                    {titlePart === part ? <span className="block min-w-0 px-2">
                      <span className="block truncate text-xs font-medium">{info.task}</span>
                      {height >= 46 ? <span className="block truncate text-[10px] text-slate-600">{sessionRange(session.log)} · {formatHours(session.log.hours ?? 0)}</span> : null}
                    </span> : null}
                  </button>;
                });
              })}
            </div>
          </div>
        </div>
      ) : <p className="text-xs text-slate-500">No timed sessions</p>}
    </section>
  </>;
}

export function LoggerHorizontalView({ dates, index, mode, today, identity, onEdit, openDay, formatHours }: Common & {
  dates: string[]; index: Map<string, DaySession[]>; mode: "week" | "month" | "custom"; today: string;
  openDay: (date: string) => void;
}) {
  const [page, setPage] = useState(0);
  const pageSize = 31;
  const pages = Math.ceil(dates.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, pages - 1));
  const days = useMemo(() => dates.slice(currentPage * pageSize, (currentPage + 1) * pageSize)
    .map((date) => loggerDay(date, index.get(date))), [dates, index, currentPage]);
  const scroller = useRef<HTMLDivElement>(null);
  const first = days.reduce((min, day) => Math.min(min, ...day.sessions.flatMap(({ parts }) => parts.map(({ start }) => (start - day.start) / HOUR_MS))), 24);
  const maxHours = Math.max(24, ...days.map((day) => (day.end - day.start) / HOUR_MS));
  const hourWidth = mode === "week" ? 38 : 32;
  const showTotals = mode !== "week";
  const legend = new Map<string, LoggerIdentity>();
  if (mode === "week") for (const day of days) for (const { log } of day.sessions) {
    const item = identity(log); legend.set(item.categoryId ?? item.category, item);
  }
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = Math.max(0, (first < 24 ? Math.floor(first) - 1 : 7) * hourWidth);
  }, [dates, first, hourWidth]);

  return <section className={loggerCard} aria-label={`${mode} timeline`}>
    {pages > 1 ? <div className="mb-1 flex items-center justify-between gap-1 text-xs">
      <button type="button" aria-label="Earlier timeline days" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="grid h-11 w-11 place-items-center rounded-full bg-slate-100 disabled:opacity-30"><ChevronLeft size={16} /></button>
      <span>{labelDate(days[0].date)} – {labelDate(days[days.length - 1].date)}</span>
      <button type="button" aria-label="Later timeline days" disabled={currentPage >= pages - 1} onClick={() => setPage(currentPage + 1)} className="grid h-11 w-11 place-items-center rounded-full bg-slate-100 disabled:opacity-30"><ChevronRight size={16} /></button>
    </div> : null}
    <div ref={scroller} tabIndex={0} aria-label="Scrollable time axis" className={`relative overflow-auto overscroll-contain ${showTotals ? "max-h-[425px] sm:max-h-[540px]" : "max-h-[425px]"}`}>
      <div className="w-max min-w-full" style={{ ["--lane-hours" as string]: `${maxHours * hourWidth}px` }}>
        <div className="sticky top-0 z-30 flex bg-white text-[10px] tabular-nums text-slate-500">
          <div aria-hidden className="sticky left-0 z-10 w-11 shrink-0 bg-white" />
          <div className="relative h-6 min-w-[var(--lane-hours)] flex-1">
            {Array.from({ length: Math.ceil(maxHours / 2) }, (_, index) => (
              <span key={index} className="absolute top-0.5" style={{ left: `calc(${index * 2 / maxHours * 100}% + 3px)` }}>{index * 2}</span>
            ))}
          </div>
          {showTotals ? <div className="sticky right-0 w-14 shrink-0 bg-white text-right">Worked</div> : null}
        </div>
        {days.map((day) => {
          const date = new Date(day.start);
          const isToday = day.date === today;
          const weekStart = date.getDay() === 1;
          const localHours = (day.end - day.start) / HOUR_MS;
          const offsetDay = localHours !== 24;
          const axisHeight = offsetDay ? 14 : 0;
          const height = Math.max(mode === "week" ? 40 : 32, day.lanes * 14 + 8) + axisHeight;
          return <div key={day.date} className={`flex border-t ${weekStart && showTotals ? "border-slate-200" : "border-slate-100"}`}
            style={{ height }} data-logger-date={day.date}>
            <button type="button" aria-label={`Open ${labelDate(day.date)}`} aria-current={isToday ? "date" : undefined} onClick={() => openDay(day.date)}
              className={`sticky left-0 z-20 flex w-11 shrink-0 items-center gap-1 bg-white text-[10px] tabular-nums ${day.date > today ? "text-slate-400" : "text-slate-700"}`}>
              <span>{"SMTWTFS"[date.getDay()]}</span><span className={`grid h-5 min-w-5 place-items-center rounded-full ${isToday ? "bg-slate-900 text-white" : ""}`}>{date.getDate()}</span>
            </button>
            <div className="relative min-w-[var(--lane-hours)] flex-1" style={{ backgroundImage: offsetDay ? undefined : "linear-gradient(to right,#edf0f3 1px, transparent 1px)", backgroundSize: `${2 / maxHours * 100}% 100%` }}
              aria-label={offsetDay ? `${localHours} elapsed hours, local clock changes today` : undefined}>
              {offsetDay ? clockHours(day).filter(({ hour }) => Number(hour) % 2 === 0).map(({ timestamp, hour }) => (
                <span key={timestamp} className="pointer-events-none absolute inset-y-0 border-l border-slate-100 pl-0.5 text-[8px] tabular-nums text-slate-500"
                  style={{ left: `${(timestamp - day.start) / HOUR_MS / maxHours * 100}%` }}>{hour}</span>
              )) : null}
              {day.sessions.map((session) => {
                const info = identity(session.log);
                return session.parts.map((part) => {
                  const left = `${(part.start - day.start) / HOUR_MS / maxHours * 100}%`;
                  const width = `${(part.end - part.start) / HOUR_MS / maxHours * 100}%`;
                  const top = 4 + axisHeight + session.lane * 14;
                  if (part.kind === "pause") return <span key={part.start} data-pause-connector aria-hidden className="absolute h-px"
                    style={{ left, width, top: top + 6, backgroundColor: info.colour }} />;
                  return <button type="button" key={part.start} data-timeline-kind={part.kind} aria-label={segmentLabel(session, info, formatHours)}
                    title={segmentLabel(session, info, formatHours)} onClick={() => onEdit(session.log)}
                    className={`absolute h-3 rounded-full focus-visible:z-10 focus-visible:outline focus-visible:outline-2 ${part.kind === "envelope" ? "border border-dashed" : ""}`}
                    style={{ left, width, top, borderColor: info.colour, backgroundColor: part.kind === "envelope" ? `color-mix(in srgb, ${info.colour} 10%, white)` : info.colour }} />;
                });
              })}
            </div>
            {showTotals ? <span className="sticky right-0 z-20 grid w-14 shrink-0 items-center bg-white text-right text-[10px] tabular-nums text-slate-600">
              {day.hours ? formatHours(day.hours) : "—"}
            </span> : null}
          </div>;
        })}
      </div>
    </div>
    {legend.size > 0 ? <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600">
      {[...legend.entries()].map(([key, item]) => <li key={key} className="flex min-w-0 items-center gap-1.5">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: item.colour }} />{item.category}
      </li>)}
    </ul> : null}
  </section>;
}

export function LoggerYearView({ year, totals, today, formatHours, openDay, openMonth, cellTone, customTone }: {
  year: number; today: string; totals: Map<string, { hours: number; colour: string | null }>;
  formatHours: Common["formatHours"]; openDay: (date: string) => void; openMonth: (date: string) => void;
  cellTone: (colour: string | null, hours: number) => string;
  customTone: (colour: string | null, hours: number) => string | undefined;
}) {
  return <section className={loggerCard} aria-label="Annual activity heatmap">
    <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 12 }, (_, month) => {
        const first = `${year}-${String(month + 1).padStart(2, "0")}-01`;
        const last = `${first.slice(0, 7)}-${new Date(year, month + 1, 0).getDate()}`;
        const dayList = loggerDateList(first, last);
        const offset = (new Date(year, month, 1).getDay() + 6) % 7;
        const total = dayList.reduce((sum, date) => sum + (totals.get(date)?.hours ?? 0), 0);
        return <div key={first} className="min-w-0">
          <button type="button" className="mb-1 flex min-h-9 w-full flex-col items-start justify-center rounded-lg text-left hover:bg-slate-50"
            aria-label={`Open ${monthFormatter.format(new Date(year, month, 1))}, ${formatHours(total)} worked`} onClick={() => openMonth(first)}>
            <span className="text-[10px] text-slate-500">{monthFormatter.format(new Date(year, month, 1))}</span>
            <span className="text-xs font-semibold tabular-nums">{formatHours(total)}</span>
          </button>
          <div className="grid max-w-36 grid-cols-7 gap-0.5">
            {Array.from({ length: offset }, (_, i) => <span key={i} aria-hidden />)}
            {dayList.map((date) => {
              const data = totals.get(date);
              const future = date > today;
              const tint = !future && data?.hours ? customTone(data.colour, data.hours) : undefined;
              return <button key={date} type="button" aria-label={`${date}, ${formatHours(data?.hours ?? 0)} worked`}
                data-heatmap-date={date} aria-current={date === today ? "date" : undefined}
                onClick={() => openDay(date)}
                className={`aspect-square min-w-0 rounded-[2px] border ${future ? "border-slate-100 bg-transparent" : cellTone(data?.colour ?? null, data?.hours ?? 0)} ${date === today ? "ring-1 ring-slate-500" : ""}`}
                style={tint ? { backgroundColor: tint } : undefined} />;
            })}
          </div>
        </div>;
      })}
    </div>
    <div className="mt-4 flex items-center gap-1 text-[10px] text-slate-500">
      Less {["bg-slate-50", "bg-slate-100", "bg-slate-200", "bg-slate-300", "bg-slate-500"].map((tone) => <span key={tone} className={`h-2.5 w-2.5 rounded-[2px] ${tone}`} aria-hidden />)} More
    </div>
  </section>;
}

export function LoggerAllLogs({ index, identity, onEdit, formatHours }: Common & { index: Map<string, DaySession[]> }) {
  const [limit, setLimit] = useState(14);
  const dates = useMemo(() => [...index.keys()].sort().reverse(), [index]);
  return <details className={loggerCard}>
    <summary className="min-h-8 cursor-pointer text-sm font-semibold">All logs</summary>
    {dates.slice(0, limit).map((date) => {
      const entries = (index.get(date) ?? []).slice().sort((a, b) => (b.parts[0]?.start ?? 0) - (a.parts[0]?.start ?? 0));
      const hours = entries.reduce((sum, entry) => sum + entry.hours, 0);
      return <section key={date} className="border-t border-slate-100 py-2">
        <h3 className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600">
          {labelDate(date)} <span className="tabular-nums">{formatHours(hours)}</span>
        </h3>
        {entries.map(({ log, hours }) => {
          const info = identity(log);
          return <button type="button" key={log.id} onClick={() => onEdit(log)}
            className="flex min-h-11 w-full items-center gap-2 rounded-lg py-1 text-left hover:bg-slate-50">
            <span className="h-6 w-0.5 shrink-0 rounded-full" style={{ backgroundColor: info.colour }} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-medium">{info.task}</span>
              <span className="block truncate text-[10px] text-slate-500">{sessionRange(log)}</span>
            </span>
            <span className="shrink-0 text-xs tabular-nums">{formatHours(hours)}</span><ChevronRight size={13} className="shrink-0 text-slate-400" aria-hidden />
          </button>;
        })}
      </section>;
    })}
    {dates.length > limit ? <button type="button" onClick={() => setLimit(limit + 14)} className="min-h-11 rounded-full bg-slate-100 px-3 text-xs">Show older logs</button> : null}
    {!dates.length ? <p className="text-xs text-slate-500">No logs yet</p> : null}
  </details>;
}
