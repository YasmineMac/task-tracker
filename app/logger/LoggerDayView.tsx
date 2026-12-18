"use client";

import { useChartTransition } from "../batch/useChartTransition";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, Pause, Play, Square } from "lucide-react";
import { categoryHexForeground } from "../categoryAppearance";
import type { TimeLog } from "../taskStore/taskTypes";
import { dayDoughnut, dayPosition, projectOpenSession } from "../timeLogStore/loggerDay";
import { clockHours, localLogDate, loggerDay, type DaySession, type LoggerDay } from "../timeLogStore/loggerTimeline";
import { LoggerCapsule } from "./LoggerCapsule";
import type { LoggerIdentity } from "./LoggerVisuals";

const dayCard = "min-w-0 rounded-[26px] bg-white px-3 py-2.5 sm:px-5 sm:py-3";
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function formatSegmentDuration(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return [hours && `${hours}h`, minutes && `${minutes}m`, remainder && `${remainder}s`].filter(Boolean).join(" ") || "<1s";
}

export function useSessionClock(enabled: boolean, active: boolean) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => setNow(Date.now());
    const visible = () => { if (!document.hidden) refresh(); };
    refresh();
    const timer = window.setInterval(visible, active ? 1000 : 60000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [enabled, active]);
  return enabled ? now : null;
}

type Controls = {
  identity: (log: TimeLog) => LoggerIdentity;
  formatHours: (hours: number) => string;
  busy: boolean;
  canPause: boolean;
  onPause: (log: TimeLog) => void;
  onStop: (log: TimeLog) => void;
};

export function LiveSessionCard({ log, now, identity, formatHours, busy, canPause, onPause, onStop }: Controls & { log: TimeLog; now: number | null }) {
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
  const { start, end } = day;
  const ticks = [...clockHours(day).filter(({ hour }) => Number(hour) % 2 === 0), { timestamp: end, hour: "24" }];
  const x = (time: number) => dayPosition(time, start, end);
  const today = now !== null && localLogDate(new Date(now)) === day.date;
  const marker = today ? x(now) : null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState({ position: 50, above: false });
  const card = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const positioned = useRef(false);
  const initialScroll = useRef<number | null>(null);
  const pointer = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const latest = day.sessions.reduce<number | null>((value, { parts }) => {
    const end = parts.at(-1)?.end;
    return end === undefined ? value : Math.max(value ?? end, end);
  }, null);
  const focusTime = today ? now : latest;

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || positioned.current || (focusTime === null && initialScroll.current !== null)) return;
    const plot = element.querySelector<HTMLElement>("[data-day-timeline-plot]");
    if (!plot) return;
    const target = focusTime ?? Date.parse(`${day.date}T12:00:00`);
    element.scrollLeft = plot.offsetLeft + (target - start) / (end - start) * plot.offsetWidth - element.clientWidth / 2;
    initialScroll.current = element.scrollLeft;
    positioned.current = focusTime !== null;
  }, [day.date, end, focusTime, start]);

  useEffect(() => {
    if (!selectedId) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest("[data-day-session-trigger]")) setSelectedId(null);
    };
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setSelectedId(null); };
    const timeout = window.setTimeout(() => setSelectedId(null), 5000);
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", close);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", close);
    };
  }, [selectedId]);

  const laneHeight = 24;
  const plotHeight = Math.max(29, day.lanes * laneHeight + 4);
  const segments = day.sessions.flatMap((session) => session.parts.filter((part) => part.end > part.start).map((part) =>
    ({ session, part, id: `${session.log.id}:${part.start}:${part.kind}` })));
  const selected = segments.find(({ id }) => id === selectedId);
  const choose = (event: React.MouseEvent<HTMLButtonElement>, id: string) => {
    if (event.detail && pointer.current?.moved) return;
    const rect = card.current!.getBoundingClientRect();
    const block = event.currentTarget.getBoundingClientRect();
    const navTop = document.querySelector<HTMLElement>('[aria-label="Mobile navigation"]')?.getBoundingClientRect().top || Infinity;
    const viewport = window.visualViewport?.height ?? window.innerHeight;
    const centre = event.detail ? event.clientX : block.left + block.width / 2;
    setAnchor({
      position: (centre - rect.left) / rect.width * 100,
      above: Math.min(navTop, viewport) - rect.bottom < 80 && block.top > 80,
    });
    setSelectedId(selectedId === id ? null : id);
  };
  return <section ref={card} className={`${dayCard} relative`} aria-label="Daily timeline">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-xs font-semibold">Timeline</h2>
      {today ? <time className="text-[11px] font-medium tabular-nums text-slate-600">{clock.format(now)}</time> : null}
    </div>
    <div ref={scroller} data-day-timeline-scroll className="mt-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onScroll={(event) => {
        if (event.currentTarget.scrollLeft !== initialScroll.current) positioned.current = true;
        setSelectedId(null);
      }}
      onPointerDown={(event) => { pointer.current = { x: event.clientX, y: event.clientY, moved: false }; }}
      onPointerMove={(event) => {
        const gesture = pointer.current;
        if (gesture && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 8) gesture.moved = true;
      }}
      onPointerCancel={() => { if (pointer.current) pointer.current.moved = true; }}>
      <div className="relative px-1" style={{ width: `${(end - start) / (7 * 3_600_000) * 100}%` }}
        data-timeline-start={start} data-timeline-end={end}>
      <div className="relative h-4 text-[10px] tabular-nums text-slate-500">
        {ticks.map(({ timestamp, hour }) => (
          <span key={timestamp} className={`absolute ${timestamp === start ? "" : timestamp === end ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${x(timestamp)}%` }}>{hour}</span>
        ))}
      </div>
      <div className="relative" data-day-timeline-plot style={{ height: plotHeight }}>
        {ticks.map(({ timestamp }) => <span key={timestamp} aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-slate-200/60" style={{ left: `${x(timestamp)}%` }} />)}
        {Array.from({ length: day.lanes }, (_, lane) => <span key={lane} aria-hidden className="absolute inset-x-0 h-3 rounded-full bg-slate-100/80" style={{ top: lane * laneHeight + 8 }} />)}
        {segments.map(({ session, part, id }) => {
          const left = x(part.start);
          const width = x(part.end) - left;
          const info = identity(session.log);
          const label = part.kind === "pause" ? "Break" : "Worked";
          return <div key={id} className="absolute h-3" style={{ left: `${left}%`, width: `${width}%`, top: session.lane * laneHeight + 8 }}>
            <LoggerCapsule kind={part.kind} colour={info.colour} />
            <button type="button" data-day-session-trigger={part.kind} aria-label={`${label}: ${info.task}`} aria-expanded={selectedId === id}
              onClick={(event) => choose(event, id)}
              className="absolute -top-1.5 left-0 h-6 w-full rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-950" />
          </div>;
        })}
        {marker !== null ? <span data-now-marker aria-hidden className="pointer-events-none absolute inset-y-0 z-[1] w-px bg-[#14263f]" style={{ left: `${marker}%` }}>
          <span className="absolute -top-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#14263f]" />
        </span> : null}
      </div>
    </div>
    </div>
    {selected ? <div role="status" data-day-session-popover
      className={`pointer-events-none absolute z-30 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-2xl bg-slate-900 px-3 py-2 text-xs text-white shadow-md ${anchor.above ? "bottom-full mb-1" : "top-full mt-1"}`}
      style={{ left: `clamp(7rem, ${anchor.position}%, calc(100% - 7rem))` }}>
      <span className="font-semibold">{selected.part.kind === "pause" ? "Break" : "Worked"}</span>{" "}
      <span className="tabular-nums">{selected.part.kind === "envelope"
        ? formatHours(selected.session.live?.hours ?? selected.session.log.hours ?? 0)
        : formatSegmentDuration(selected.part.end - selected.part.start)}</span>
      {selected.part.kind === "envelope" ? <p className="mt-1 text-[10px] text-slate-200">Historical pause positions unavailable</p> : null}
    </div> : null}
  </section>;
}

export function LoggerComposition({ sessions, identity, formatHours, period = "day" }: { sessions: DaySession[]; period?: "day" | "week" | "month" | "year" } & Pick<Controls, "identity" | "formatHours">) {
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
  const compositionMotion = useChartTransition<HTMLElement>(categories.map(([id, { hours }]) => `${id}:${hours}`).join("|") + percent, "logger-composition");

  let offset = 0;
  const toggleLabel = rangeTotal ? (percent ? "Show category durations" : "Show category percentages") : (percent ? "Show worked duration" : "Show percentage of 12 hours");
  return <section ref={compositionMotion} className={`${dayCard} grid grid-cols-[7.25rem_minmax(0,1fr)] items-start gap-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4`} aria-label={period === "week" ? "Weekly working time" : period === "month" ? "Monthly working time" : period === "year" ? "Yearly working time" : "Daily working time"}>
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
        <details key={id} data-chart-motion-key={id} className="group border-b border-slate-100 last:border-0">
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

export function LoggerDayView({ date, sessions, now, identity, formatHours }: Pick<Controls, "identity" | "formatHours"> & {
  date: string; sessions: DaySession[]; now: number | null;
}) {
  const day = loggerDay(date, sessions);
  return <>
    <DayTimeline key={`timeline-${date}`} day={day} now={now} identity={identity} formatHours={formatHours} />
    <LoggerComposition key={`breakdown-${date}`} sessions={day.sessions} identity={identity} formatHours={formatHours} />
  </>;
}
