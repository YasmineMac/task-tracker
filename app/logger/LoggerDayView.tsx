"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, Pause, Play, Square, X } from "lucide-react";
import { categoryHexForeground } from "../categoryAppearance";
import type { TimeLog } from "../taskStore/taskTypes";
import { dailyTimelineRange, dayDoughnut, dayPosition, liveLoggerDay, projectOpenSession } from "../timeLogStore/loggerDay";
import { localLogDate, type DaySession, type LoggerDay } from "../timeLogStore/loggerTimeline";
import { LoggerCapsule } from "./LoggerCapsule";
import { LoggerAllLogs, sessionRange, type LoggerIdentity } from "./LoggerVisuals";

const dayCard = "min-w-0 rounded-[26px] bg-white px-3 py-2.5 sm:px-5 sm:py-3";
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function describeLiveRange(start: number, now: number) {
  const started = new Date(start);
  const end = new Date(now);
  return `${localLogDate(started) === localLogDate(end) ? "" : `${started.getDate()}/${started.getMonth()+1} `}${clock.format(started)}–${clock.format(end)}`;
}

function useSessionClock() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const visible = () => { if (!document.hidden) refresh(); };
    refresh();
    const timer = window.setInterval(visible, 1000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return now;
}

type Controls = {
  identity: (log: TimeLog) => LoggerIdentity;
  formatHours: (hours: number) => string;
  busy: boolean;
  canPause: boolean;
  onPause: (log: TimeLog) => void;
  onStop: (log: TimeLog) => void;
};

function LiveSessionCard({ log, now, identity, formatHours, busy, canPause, onPause, onStop }: Controls & { log: TimeLog; now: number | null }) {
  const info = identity(log);
  const ref = useRef<HTMLElement>(null);
  const [foreground, setForeground] = useState("#000000");
  const paused = Boolean(log.pausedAt);
  useLayoutEffect(() => {
    const card = ref.current;
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!card || !context) return;
    context.fillStyle = getComputedStyle(card).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const pixels = context.getImageData(0, 0, 1, 1).data;
    setForeground(categoryHexForeground("#" + Array.from(pixels.slice(0, 3), (channel) => channel.toString(16).padStart(2, "0")).join("")));
  }, [info.colour, paused]);
  const projection = now === null ? null : projectOpenSession(log, now);
  const button = "grid h-11 w-11 shrink-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";
  return <section ref={ref} aria-label="Active session" className="min-w-0 rounded-[26px] px-4 py-3"
    style={{ backgroundColor: paused ? `color-mix(in srgb, ${info.colour} 42%, white)` : info.colour, color: foreground }}>
    <div className="flex items-start justify-between gap-2 text-xs font-medium">
      <span className="min-w-0 break-words">{info.category}</span><span className="shrink-0">{paused ? "Paused" : "In session"}</span>
    </div>
    <h2 className="mt-1 break-words text-base font-semibold leading-tight">{info.task}</h2>
    <div className="mt-1 flex items-center justify-between gap-2">
      <span className="text-[27px] leading-9 font-semibold tabular-nums" aria-label="Net working duration">{projection ? formatHours(projection.hours) : "—"}</span>
      <div className="flex shrink-0 gap-2">
        <button type="button" className={`${button} bg-white text-slate-950`} aria-label={paused ? "Resume" : "Pause"} disabled={busy || !canPause} onClick={() => onPause(log)}>
          {paused ? <Play size={17} fill="currentColor" aria-hidden /> : <Pause size={17} fill="currentColor" aria-hidden />}
        </button>
        <button type="button" className={`${button} border border-white/60 bg-slate-950 text-white`} aria-label="Stop" disabled={busy} onClick={() => onStop(log)}>
          <Square size={15} fill="currentColor" aria-hidden />
        </button>
      </div>
    </div>
  </section>;
}

function DayTimeline({ day, now, identity, formatHours }: { day: LoggerDay; now: number | null } & Pick<Controls, "identity" | "formatHours">) {
  const { start, end, ticks } = dailyTimelineRange(day);
  const x = (time: number) => dayPosition(time, start, end);
  const today = now !== null && localLogDate(new Date(now)) === day.date;
  const marker = today && now >= start && now <= end ? x(now) : null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState({ position: 50, above: false });
  const selected = day.sessions.find(({ log }) => log.id === selectedId);
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest("[data-day-session-trigger], [data-day-session-popover]")) setSelectedId(null);
    };
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSelectedId(null); };
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", close);
    };
  }, [selectedId]);
  const laneHeight = 24;
  const plotHeight = Math.max(29, day.lanes * laneHeight + 4);
  const live = selected && now !== null ? projectOpenSession(selected.log, now) : null;
  const choose = (event: React.MouseEvent<HTMLButtonElement>, session: DaySession, position: number) => {
    const bottom = card.current?.getBoundingClientRect().bottom ?? 0;
    const navTop = document.querySelector<HTMLElement>('[aria-label="Mobile navigation"]')?.getBoundingClientRect().top || Infinity;
    const viewport = window.visualViewport?.height ?? window.innerHeight;
    setAnchor({ position, above: Math.min(navTop, viewport) - bottom < 106 && event.currentTarget.getBoundingClientRect().top > 120 });
    setSelectedId(selectedId === session.log.id ? null : session.log.id);
  };
  return <section ref={card} className={`${dayCard} relative`} aria-label="Daily timeline">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-xs font-semibold">Timeline</h2>
      {today ? <time className="text-[11px] font-medium tabular-nums text-slate-600">{clock.format(now)}</time> : null}
    </div>
    <div className="relative mt-2 px-1" data-timeline-start={start} data-timeline-end={end}>
      <div className="relative h-4 text-[10px] tabular-nums text-slate-500">
        {ticks.filter(({ timestamp }, i) => i === 0 || timestamp === end || (x(timestamp) >= 5 && x(timestamp) <= 95)).map(({ timestamp, hour }) => (
          <span key={timestamp} className={`absolute ${timestamp === start ? "" : timestamp === end ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${x(timestamp)}%` }}>{hour}</span>
        ))}
      </div>
      <div className="relative" style={{ height: plotHeight }}>
        {ticks.map(({ timestamp }) => <span key={timestamp} aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-slate-200/60" style={{ left: `${x(timestamp)}%` }} />)}
        {Array.from({ length: day.lanes }, (_, lane) => <span key={lane} aria-hidden className="absolute inset-x-0 h-3 rounded-full bg-slate-100/80" style={{ top: lane * laneHeight + 8 }} />)}
        {day.sessions.map((session) => {
          const info = identity(session.log);
          const projection = now === null ? null : projectOpenSession(session.log, now);
          const range = projection ? describeLiveRange(projection.start, now!) : sessionRange(session.log);
          const title = `${info.task}, ${range}, ${formatHours(projection?.hours ?? session.log.hours ?? 0)} worked${session.parts.some(({ kind }) => kind === "envelope") ? ", historical pause positions unavailable" : ""}`;
          return session.parts.map((part) => {
            const left = x(part.start);
            const width = x(part.end) - left;
            const y = session.lane * laneHeight;
            return <div key={part.start} className="absolute h-3" style={{ left: `${left}%`, width: `${width}%`, top: y + 8 }}>
              <LoggerCapsule kind={part.kind} colour={info.colour} />
              {part.kind !== "pause" ? <button type="button" data-day-session-trigger aria-label={title} aria-expanded={selectedId === session.log.id} onClick={(event) => choose(event, session, left + width / 2)}
                className="absolute -top-1.5 left-1/2 h-6 w-full min-w-5 -translate-x-1/2 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-950" /> : null}
            </div>;
          });
        })}
        {marker !== null ? <span data-now-marker aria-hidden className="pointer-events-none absolute inset-y-0 z-[1] w-px bg-[#14263f]" style={{ left: `${marker}%` }}>
          <span className="absolute -top-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#14263f]" />
        </span> : null}
      </div>
    </div>
    {selected ? <div role="dialog" data-day-session-popover aria-label="Session details"
      className={`absolute z-30 w-56 max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-2xl bg-slate-900 p-3 pr-9 text-white shadow-md ${anchor.above ? "bottom-full mb-1" : "top-full mt-1"}`}
      style={{ left: `clamp(7.5rem, ${anchor.position}%, calc(100% - 7.5rem))` }}>
      <div title={identity(selected.log).task} className="line-clamp-3 break-words text-xs font-semibold">{identity(selected.log).task}</div>
      <div className="mt-1 text-[11px] tabular-nums">{live && now !== null ? describeLiveRange(live.start, now) : sessionRange(selected.log)}</div>
      <div className="text-[11px] tabular-nums">{formatHours(live?.hours ?? selected.log.hours ?? 0)} worked</div>
      {selected.parts.some(({ kind }) => kind === "envelope") ? <p className="mt-1 text-[10px] text-slate-200">Historical pause positions unavailable</p> : null}
      <button type="button" aria-label="Close session details" onClick={() => setSelectedId(null)} className="absolute right-0 top-0 grid size-8 place-items-center rounded-full"><X size={14} /></button>
    </div> : null}
  </section>;
}

export function LoggerComposition({ sessions, identity, formatHours, period = "day" }: { sessions: DaySession[]; period?: "day" | "week" | "month" } & Pick<Controls, "identity" | "formatHours">) {
  const rangeTotal = period !== "day";
  const [percent, setPercent] = useState(false);
  const groups = new Map<string, { info: LoggerIdentity; hours: number; tasks: Map<string, { title: string; hours: number }> }>();
  for (const { log, hours } of sessions) {
    if (hours <= 0) continue;
    const info = identity(log);
    const key = info.categoryId ?? "unassigned";
    const group = groups.get(key) ?? { info, hours: 0, tasks: new Map() };
    group.hours += hours;
    const task = group.tasks.get(log.taskId) ?? { title: info.task, hours: 0 };
    task.hours += hours;
    group.tasks.set(log.taskId, task);
    groups.set(key, group);
  }
  const categories = [...groups.entries()].sort(([,a], [,b]) => b.hours - a.hours || a.info.category.localeCompare(b.info.category));
  const ring = dayDoughnut(categories.map(([, { hours }]) => hours));
  let offset = 0;
  const toggleLabel = rangeTotal ? (percent ? "Show category durations" : "Show category percentages") : (percent ? "Show worked duration" : "Show percentage of 12 hours");
  return <section className={`${dayCard} grid grid-cols-[7.25rem_minmax(0,1fr)] items-start gap-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4`} aria-label={period === "week" ? "Weekly working time" : period === "month" ? "Monthly working time" : "Daily working time"}>
    <button type="button" aria-label={toggleLabel} aria-pressed={percent} onClick={() => setPercent(!percent)}
      className="relative grid aspect-square w-full place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500">
      <svg aria-hidden className="absolute inset-0 size-full -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="43" stroke="#edf0f3" strokeWidth="12" fill="none" />
        {categories.map(([id, { info }], i) => {
          const size = (rangeTotal ? categories[i][1].hours / ring.total : ring.fractions[i]) * 100;
          const gap = categories.length > 1 ? Math.min(1, size / 4) : 0;
          const start = offset + gap / 2;
          offset += size;
          return <circle key={id} data-donut-share={size} cx="50" cy="50" r="43" pathLength="100" stroke={info.colour} strokeWidth="12"
            fill="none" strokeDasharray={`${size-gap} 100`} strokeDashoffset={-start} />;
        })}
      </svg>
      <span key={String(percent)} className="relative grid justify-items-center text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-150">
        <span className="text-[17px] font-semibold leading-5 tabular-nums sm:text-xl">{percent && !rangeTotal ? `${ring.percent}%` : formatHours(ring.total)}</span>
        <span className="text-[10px] leading-4 text-slate-600">{percent && !rangeTotal ? "of 12 hr" : "Worked"}</span>
        {!percent && !rangeTotal ? <span className="text-[9px] leading-3 text-slate-500">12 hr</span> : null}
      </span>
    </button>
    <div className="min-w-0 self-center">
      {categories.map(([id, { info, hours, tasks }]) => (
        <details key={id} className="group border-b border-slate-100 last:border-0">
          <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs [&::-webkit-details-marker]:hidden">
            <span className="size-1.5 shrink-0 rounded-full" aria-hidden style={{ background: info.colour }} />
            <span className="min-w-0 flex-1 break-words font-medium">{info.category}</span>
            <span className="shrink-0 tabular-nums text-slate-600">{rangeTotal && percent ? `${Math.round(hours / ring.total * 100)}%` : formatHours(hours)}</span>
            <ChevronDown size={12} aria-hidden className="shrink-0 text-slate-500 group-open:rotate-180" />
          </summary>
          <ul className="mb-1 space-y-1 border-l border-slate-200 pl-2">
            {[...tasks.entries()].sort(([,a], [,b]) => b.hours - a.hours || a.title.localeCompare(b.title)).map(([taskId, task]) => (
              <li key={taskId} className="flex justify-between gap-2 text-[11px] text-slate-600">
                <span className="min-w-0 break-words">{task.title}</span><span className="shrink-0 tabular-nums">{formatHours(task.hours)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
      {!categories.length ? <p className="text-xs text-slate-600">No time logged</p> : null}
    </div>
  </section>;
}

export function LoggerDayView({ date, closedDay, history, openLogs, taskFilter, onEdit, onDelete, ...controls }: Controls & {
  date: string;
  closedDay: DaySession[];
  history: Map<string, DaySession[]>;
  openLogs: TimeLog[];
  taskFilter: string;
  onEdit: (log: TimeLog) => void;
  onDelete: (log: TimeLog) => void;
}) {
  const now = useSessionClock();
  const day = liveLoggerDay(date, closedDay, openLogs.filter((log) => taskFilter === "all" || log.taskId === taskFilter), now ?? -Infinity);
  return <>
    {openLogs.map((log) => <LiveSessionCard key={log.id} log={log} now={now} {...controls} />)}
    <DayTimeline key={`timeline-${date}`} day={day} now={now} identity={controls.identity} formatHours={controls.formatHours} />
    <LoggerComposition key={`breakdown-${date}`} sessions={day.sessions} identity={controls.identity} formatHours={controls.formatHours} />
    <LoggerAllLogs compact index={history} identity={controls.identity} formatHours={controls.formatHours} onEdit={onEdit}>
      {openLogs.length ? <div className="divide-y divide-slate-100">
        {openLogs.map((log) => <div key={log.id} className="flex items-center gap-2 py-1 text-xs">
          <span className="min-w-0 flex-1 break-words">{controls.identity(log).task}</span>
          <button type="button" disabled={controls.busy} className="min-h-10 rounded-full px-2" onClick={() => onEdit(log)}>Adjust</button>
          <button type="button" disabled={controls.busy} className="min-h-10 rounded-full px-2 text-rose-700" onClick={() => onDelete(log)}>Delete</button>
        </div>)}
      </div> : null}
    </LoggerAllLogs>
  </>;
}
