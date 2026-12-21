"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import type { TimeLog } from "../taskStore/taskTypes";
import { dayPosition } from "../timeLogStore/loggerDay";
import { monthWorkingSummary } from "../timeLogStore/loggerMonth";
import { loggerDay, type DaySession } from "../timeLogStore/loggerTimeline";
import { weekTimelineHours, weekCommitments, weekHourLabel, type WeekCommitment } from "../timeLogStore/loggerWeek";
import { LoggerCapsule } from "./LoggerCapsule";
import { LoggerComposition } from "./LoggerDayView";
import { loggerCard, segmentLabel, sessionRange, type LoggerIdentity } from "./LoggerVisuals";

const dayName = new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" });
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const calendarPreference = "pineapple.logger.weekCalendar";
const axisColumns = "grid-cols-[1.9rem_repeat(7,minmax(0,1fr))] sm:grid-cols-[2.4rem_repeat(7,minmax(0,1fr))]";
const eventClock = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

type Details = ({ log: TimeLog; unknown: boolean } | { commitment: WeekCommitment }) & { left: number; top: number };

function commitmentTime(event: WeekCommitment, formatHours: (hours: number) => string) {
  if (event.allDay) {
    if (event.daypartLabel) return `${event.daypartLabel} · ${event.startDate}`;
    const start = Date.parse(event.startDate ?? "");
    const day = 86_400_000;
    const finish = event.endDate ? Date.parse(event.endDate) - (event.exclusiveEndDate ? day : 0) : start;
    const count = Math.max(1, (finish - start) / day + 1);
    const date = new Date(finish).toISOString().slice(0, 10);
    return count === 1 ? `All day · ${event.startDate}` : `${event.startDate} – ${date} · ${count} days`;
  }
  const start = Date.parse(event.startAt ?? "");
  if (!event.endAt) return `${eventClock.format(start)} · No end time`;
  const end = Date.parse(event.endAt);
  return `${eventClock.format(start)} – ${eventClock.format(end)} · ${formatHours((end - start) / 3_600_000)}`;
}

type WeekProps = {
  dates: string[]; today: string;
  index: Map<string, DaySession[]>; commitments: WeekCommitment[];
  identity: (log: TimeLog) => LoggerIdentity; openDay: (date: string) => void;
  onEdit: (log: TimeLog) => void; formatHours: (hours: number) => string;
};

export function LoggerWeekView({ dates, today, index, ...props }: WeekProps) {
  const days = useMemo(() => dates.map((date) => loggerDay(date, index.get(date))), [dates, index]);
  const elapsedDays = days.filter(({ date }) => date <= today);
  const summary = monthWorkingSummary(elapsedDays, today);
  const maxHours = Math.max(0, ...elapsedDays.map(({ hours }) => hours));
  const [expanded, setExpanded] = useState(false);
  const timelineId = useId();
  const { formatHours, identity, openDay } = props;

  return <>
    <section aria-label="Weekly summary" className={loggerCard}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold tabular-nums text-slate-950">{formatHours(summary.total)} <span className="text-xs font-medium text-slate-500">logged</span></h2>
        <span className="text-xs text-slate-500">{summary.active} active {summary.active === 1 ? "day" : "days"}</span>
      </div>
      <ol className="mt-2 grid gap-0.5">
        {days.map((day, index) => {
          const hours = day.date <= today ? day.hours : 0;
          const total = hours ? formatHours(hours) : "0m";
          return <li key={day.date}>
            <button type="button" aria-label={`Open ${dayName.format(day.start)}, ${total} logged`}
              aria-current={day.date === today ? "date" : undefined} data-week-total={day.date}
              className="grid min-h-7 w-full grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-1 text-left text-xs text-slate-600 hover:bg-slate-50 aria-[current=date]:bg-slate-50 aria-[current=date]:font-semibold"
              onClick={() => openDay(day.date)}>
              <span className="tabular-nums">{weekdays[index]} {new Date(day.start).getDate()}</span>
              <span aria-hidden className="h-2 overflow-hidden rounded-full bg-slate-100">
                <span className="flex h-full overflow-hidden rounded-full" style={{ width: maxHours ? `${hours / maxHours * 100}%` : 0 }}>
                  {hours > 0 ? day.sessions.filter(session => session.hours > 0).map((session) =>
                    <span key={session.log.id} className="h-full" style={{ width: `${session.hours / hours * 100}%`, backgroundColor: identity(session.log).colour }} />) : null}
                </span>
              </span>
              <span className="min-w-12 text-right tabular-nums">{total}</span>
            </button>
          </li>;
        })}
      </ol>
      <button type="button" aria-expanded={expanded} aria-controls={timelineId}
        className="mt-1 flex min-h-10 items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        onClick={() => setExpanded(value => !value)}>
        <ChevronDown size={15} aria-hidden className={expanded ? "rotate-180" : ""} />
        {expanded ? "Hide timeline" : "Show timeline"}
      </button>
    </section>
    <div id={timelineId} hidden={!expanded}>
      {expanded ? <LoggerWeekCalendar key={dates[0]} days={days} today={today} {...props} /> : null}
    </div>
    <LoggerComposition period="week" sessions={elapsedDays.flatMap(({ sessions }) => sessions)} identity={identity} formatHours={formatHours} />
  </>;
}

function LoggerWeekCalendar({ days, today, commitments, identity, openDay, onEdit, formatHours }: Omit<WeekProps, "dates" | "index"> & { days: ReturnType<typeof loggerDay>[] }) {
  const [mode, setMode] = useState<"adaptive" | "full-day">("adaptive");
  const [showCalendar, setShowCalendar] = useState(false);
  useEffect(() => { setShowCalendar(localStorage.getItem(calendarPreference) === "true"); }, []);
  const calendar = days.map((day) => weekCommitments(day, showCalendar ? commitments : []));
  const range = weekTimelineHours(mode, days, calendar);
  const { first, last } = range ?? { first: 0, last: 24 };
  const marks = Array.from({ length: last - first + 1 }, (_, step) => first + step);
  const axisHeight = Math.max(104, (last - first) * 22);
  const untimed = days.flatMap(day => day.sessions.filter(({ parts }) => !parts.length).map(session => ({ ...session, date: day.date })));
  const [selected, setSelected] = useState<Details | null>(null);
  const selectedLog = selected && "log" in selected ? selected.log : null;
  const live = selectedLog ? days.flatMap(({ sessions }) => sessions).find(({ log }) => log.id === selectedLog.id)?.live : undefined;
  const card = useRef<HTMLElement>(null);

  function openDetails(button: HTMLButtonElement, detail: { log: TimeLog; unknown: boolean } | { commitment: WeekCommitment }) {
    const rect = card.current!.getBoundingClientRect();
    const block = button.getBoundingClientRect();
    const navTop = document.querySelector<HTMLElement>('[aria-label="Mobile navigation"]')?.getBoundingClientRect().top || Infinity;
    const viewportBottom = Math.min(navTop, window.visualViewport?.height ?? innerHeight);
    const top = viewportBottom - block.bottom >= 150 ? block.bottom + 5 : Math.max(8, block.top - 145);
    setSelected({ ...detail, left: block.left + block.width / 2 - rect.left, top: top - rect.top });
  }

  function commitmentButton(event: WeekCommitment, style?: React.CSSProperties, showTitle = true) {
    const active = selected && "commitment" in selected && selected.commitment.id === event.id;
    return <button key={event.id} type="button" data-week-session data-week-commitment aria-label={event.title} aria-expanded={Boolean(active)}
      className={`${style ? "absolute" : "relative block w-full min-h-4"} isolate min-w-0 overflow-hidden rounded-[6px] text-left text-[9px] leading-3 text-slate-800 focus-visible:outline focus-visible:outline-2`}
      style={style} onClick={(click) => active ? setSelected(null) : openDetails(click.currentTarget, { commitment: event })}>
      <span aria-hidden className="absolute inset-0 -z-10" style={{ backgroundColor: event.colour, opacity: 0.28 }} />
      {showTitle ? <span className="block truncate px-0.5">{event.title}</span> : null}
    </button>;
  }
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

  return <section ref={card} className="relative min-w-0 rounded-[26px] bg-white px-2.5 py-3 sm:px-5 sm:py-4" aria-label="Weekly calendar">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div role="group" aria-label="Timeline time range" className="flex rounded-full bg-slate-100 p-0.5">
          {(["adaptive", "full-day"] as const).map(option => <button key={option} type="button" aria-pressed={mode === option}
            className="min-h-9 rounded-full px-2.5 text-xs text-slate-700 aria-pressed:bg-white aria-pressed:font-semibold"
            onClick={() => { setMode(option); setSelected(null); }}>{option === "adaptive" ? "Adaptive" : "Full Day"}</button>)}
        </div>
        <button type="button" aria-pressed={showCalendar} className={`min-h-9 rounded-full px-3 text-xs font-medium ${showCalendar ? "bg-[#14263f] text-white" : "bg-slate-100 text-slate-700"}`}
          onClick={() => {
            localStorage.setItem(calendarPreference, String(!showCalendar));
            setShowCalendar(!showCalendar);
            setSelected(null);
          }}>Calendar</button>
      </div>
      <div className={`grid ${axisColumns} gap-x-0.5 sm:gap-x-1`}>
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
      {calendar.some(({ allDay }) => allDay.length) ? <div className={`mb-2 grid ${axisColumns} gap-x-0.5 sm:gap-x-1`}>
        <span className="text-[9px] text-slate-500">Untimed</span>
        {calendar.map(({ allDay }, index) => <div key={days[index].date} className="min-w-0 space-y-0.5">{allDay.map((event) => commitmentButton(event))}</div>)}
      </div> : null}
      {range ? <div data-week-start-hour={first} data-week-end-hour={last} className={`relative mt-1 grid ${axisColumns} gap-x-0.5 sm:gap-x-1`}
        style={{ height: axisHeight }}>
        {marks.map((hour) => {
          const top = `${(hour - first) / (last - first) * 100}%`;
          const major = hour >= 9 && hour <= 21 && hour % 3 === 0;
          const showLabel = major || hour === first || hour === last;
          return <div key={hour} className="pointer-events-none absolute inset-x-0 h-px" style={{ top }}>
            {showLabel ? <span className={`absolute left-0 -translate-y-1/2 text-[9px] leading-none tabular-nums sm:text-[11px] ${major ? "font-semibold text-slate-800" : "text-slate-500"}`}>{weekHourLabel(hour)}</span> : null}
            <span className={`absolute inset-y-0 right-0 left-[1.9rem] sm:left-[2.4rem] ${major ? "bg-slate-200" : "bg-slate-100"}`} />
          </div>;
        })}
        <span aria-hidden />
        {days.map((day, index) => {
          const start = Date.parse(`${day.date}T${String(first).padStart(2, "0")}:00:00`);
          const end = last === 24 ? day.end : Date.parse(`${day.date}T${String(last).padStart(2, "0")}:00:00`);
          const position = (time: number) => Math.min(100, Math.max(0, dayPosition(time, start, end)));
          const { timed, lanes } = calendar[index];
          const workShare = timed.length && day.sessions.some(({ parts }) => parts.length) ? 58 : 100;
          const eventShare = workShare === 58 ? 42 : 100;
          return <div key={day.date} data-week-date={day.date} className="relative min-w-0 border-l border-slate-100/70">
            {timed.map(({ event, start, end, lane }) => {
              const top = position(start);
              const height = position(end) - top;
              const width = eventShare / lanes;
              return commitmentButton(event, {
                top: `${top}%`, height: `${height}%`, minHeight: 8,
                left: `calc(${100 - eventShare + lane * width}% + 1px)`, width: `calc(${width}% - 2px)`,
              }, height / 100 * axisHeight >= 14);
            })}
            {day.sessions.map((session) => {
              const info = identity(session.log);
              const label = segmentLabel(session, info, formatHours);
              return session.parts.map((part) => {
                const top = position(part.start);
                const height = position(part.end) - top;
                const left = session.lane / day.lanes * workShare;
                const width = workShare / day.lanes;
                return <div key={part.start} className={`absolute ${day.date > today ? "opacity-45" : ""}`} data-week-part={part.kind} style={{
                  top: `${top}%`, height: `${height}%`, left: `calc(${left}% + 1px)`, width: `calc(${width}% - 2px)`,
                }}>
                  <LoggerCapsule kind={part.kind} colour={info.colour} style={{ borderRadius: 6 }} />
                  {part.kind !== "pause" ? <button type="button" data-week-session aria-label={label}
                    aria-expanded={selectedLog?.id === session.log.id}
                    className="absolute top-1/2 left-0 h-full min-h-5 w-full -translate-y-1/2 rounded-[6px] focus-visible:outline focus-visible:outline-2"
                    onClick={(event) => selectedLog?.id === session.log.id ? setSelected(null) :
                      openDetails(event.currentTarget, { log: session.log, unknown: part.kind === "envelope" })}>
                    {part.start === session.parts.find(piece => piece.kind !== "pause")?.start && height / 100 * axisHeight >= 23
                      ? <span aria-hidden className={`truncate rounded bg-white/90 px-1 text-left text-[10px] font-medium text-slate-900 ${width >= 99 && info.task.length <= 4 ? "block" : "hidden lg:block"}`}>{info.task}</span> : null}
                  </button> : null}
                </div>;
              });
            })}
          </div>;
        })}
      </div> : <p className="py-3 text-center text-xs text-slate-500">No timed sessions this week.</p>}
      {untimed.length ? <details className="mt-3 border-t border-slate-100 pt-1 text-xs">
        <summary className="min-h-9 cursor-pointer py-2 font-medium text-slate-700">Untimed logs ({untimed.length})</summary>
        <ul>
          {untimed.map(({ log, date, hours }) => <li key={`${log.id}:${date}`}>
            <button type="button" className="flex min-h-10 w-full items-center gap-2 text-left" onClick={() => onEdit(log)}>
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: identity(log).colour }} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{identity(log).task}</span>
              <span className="shrink-0 text-slate-500">{dayName.format(new Date(`${date}T12:00:00`))} · {formatHours(hours)}</span>
            </button>
          </li>)}
        </ul>
      </details> : null}
      {selected ? <div role="dialog" aria-label={"commitment" in selected ? "Calendar commitment details" : "Session details"} data-week-popover
        className="absolute z-30 w-52 -translate-x-1/2 rounded-2xl bg-slate-900 p-3 pr-9 text-white shadow-md"
        style={{ left: `clamp(7rem, ${selected.left}px, calc(100% - 7rem))`, top: selected.top }}>
        {"commitment" in selected ? <>
          <div className="break-words text-xs font-semibold">{selected.commitment.title}</div>
          <div className="mt-1 text-[11px] tabular-nums">{commitmentTime(selected.commitment, formatHours)}</div>
        </> : <>
          <div className="[overflow-wrap:anywhere] text-xs font-semibold">{identity(selected.log).task}</div>
          <div className="mt-1 text-[11px] tabular-nums">{sessionRange(selected.log, live)} · {formatHours(live?.hours ?? selected.log.hours ?? 0)} worked</div>
          {!live ? <button type="button" className="mt-1 min-h-8 text-xs font-semibold underline" onClick={() => { onEdit(selected.log); setSelected(null); }}>Edit log</button> : null}
          {selected.unknown ? <div className="mt-1 text-[10px] text-slate-200">Historical pause positions unavailable</div> : null}
        </>}
        <button type="button" onClick={() => setSelected(null)} aria-label="Close session details" className="absolute top-0 right-0 grid size-8 place-items-center rounded-full"><X size={14} /></button>
      </div> : null}
    </section>;
}
