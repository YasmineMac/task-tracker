"use client";

import { useId, useState } from "react";
import { Activity, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Timer } from "lucide-react";
import { deriveFocusWindow, FOCUS_PHASES } from "../medicationStore/focusWindow";
import { dashboardSchedule } from "./dashboardSchedule";
import { MobilePeriodSwipe } from "../appearance/MobilePeriodSwipe";
import { DashboardSchedule } from "./DashboardSchedule";
import { plannerItemTitle, type PlannerDateItem } from "../planner/plannerDomain";

const dayTitle = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
const mini = "grid min-w-0 content-start gap-1 rounded-[22px] p-3 text-left text-[#102038] sm:p-4";

export function DashboardToday({ date, now, today, shift, resetDate, items, plannerReady, appearance, openEvent, go, hours, completions, completionDatesIncomplete, intakes,
  signalsReady, formatHours }: {
  date: string; now: number; today: string; shift: (delta: -1 | 1) => void; resetDate: () => void; items: PlannerDateItem[]; plannerReady: boolean;
  appearance: (item: PlannerDateItem) => { colour: string; foreground: string }; openEvent: (item: PlannerDateItem) => void;
  go: (view: "planner" | "logger" | "meds") => void; hours: number | null; completions: number | null;
  completionDatesIncomplete: boolean; intakes: number[]; signalsReady: "loading" | "ready" | "unavailable"; formatHours: (hours: number) => string;
}) {
  const [expanded, setExpanded] = useState(false);
  const scheduleId = useId();
  const schedule = date ? dashboardSchedule(date, items, now) : null;
  const agenda = schedule?.agenda;
  const next = agenda?.timed.find(event => event.actualStart > now);
  const current = new Date(now);
  const minute = current.getHours() * 60 + current.getMinutes();
  const viewingToday = date === today;
  const start = Date.parse(date + "T00:00:00");
  const followingDay = new Date(start);
  followingDay.setDate(followingDay.getDate() + 1);
  const historicalIntakes = intakes.filter(time => time >= start && time < followingDay.valueOf());
  const focus = signalsReady === "ready" && now
    ? viewingToday ? deriveFocusWindow(intakes, now)
      : date < today ? deriveFocusWindow(historicalIntakes, followingDay.valueOf() - 1) : null
    : null;
  const phase = focus && focus.phaseIndex >= 0 ? FOCUS_PHASES[focus.phaseIndex] : null;
  return <section className="grid gap-2.5" aria-label="Today">
    <header className="hidden min-w-0 md:flex items-center justify-between gap-1">
      <h2 className="text-sm font-semibold text-slate-700">{viewingToday ? "Today" : "Daily overview"}</h2>
      <div className="flex items-center gap-0.5" aria-label="Dashboard date">
        <button type="button" aria-label="Previous Dashboard day" disabled={!date} onClick={() => shift(-1)} className="grid size-9 place-items-center rounded-full hover:bg-slate-100"><ChevronLeft size={15} /></button>
        <span className="whitespace-nowrap text-xs text-slate-600">{date ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(date + "T12:00:00")) : "—"}</span>
        <button type="button" aria-label="Next Dashboard day" disabled={!date} onClick={() => shift(1)} className="grid size-9 place-items-center rounded-full hover:bg-slate-100"><ChevronRight size={15} /></button>
        {!viewingToday ? <button type="button" onClick={resetDate} className="min-h-8 rounded-full bg-slate-100 px-2 text-xs">Today</button> : null}
      </div>
    </header>
    <MobilePeriodSwipe period={date} shift={shift} label="Dashboard day" className="relative min-w-0 rounded-[24px] bg-[#14263F] p-4 text-white sm:p-5">
      <div>
        <div className="hidden flex-wrap items-center justify-between gap-1 text-xs text-slate-200 md:flex">
          <button type="button" aria-label="Open Planner" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg hover:underline" onClick={() => go("planner")}>
            <CalendarDays size={15} aria-hidden />Planner<ChevronRight size={14} aria-hidden />
          </button>
          <button type="button" aria-expanded={expanded} aria-controls={scheduleId}
            className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white/10 px-2.5 font-medium text-white"
            onClick={() => setExpanded(value => !value)}>
            {expanded ? "Hide schedule" : "Show schedule"}
            <ChevronDown size={14} aria-hidden className={expanded ? "rotate-180" : ""} />
          </button>
        </div>
        <div className="mt-1 hidden text-xl font-semibold md:block">{date ? dayTitle.format(new Date(`${date}T12:00:00`)) : "Today"}</div>
        <div role="group" aria-label="Dashboard date" className="flex min-w-0 flex-wrap items-center gap-x-1 md:hidden">
          <button type="button" aria-label="Previous Dashboard day" disabled={!date} onClick={() => shift(-1)}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><ChevronLeft size={17} aria-hidden /></button>
          <span aria-live="polite" className="min-w-0 text-base font-semibold">{date ? dayTitle.format(new Date(`${date}T12:00:00`)) : "Today"}</span>
          <button type="button" aria-label="Next Dashboard day" disabled={!date} onClick={() => shift(1)}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><ChevronRight size={17} aria-hidden /></button>
          {!viewingToday ? <button type="button" onClick={resetDate} className="min-h-9 rounded-full bg-white/15 px-2.5 text-xs font-medium">Today</button> : null}
        </div>
        <div className="relative mt-3 h-4 rounded-full bg-white/15" role="img" aria-label={`Today's timeline, ${agenda?.timed.length ?? 0} scheduled events`}>
          {agenda?.timed.map(({ item, start, end }, index) => <span key={index} className="absolute inset-y-0 rounded-sm" style={{ left: `${Math.min(start, 1438) / 14.4}%`, width: `${Math.max(2, end - start) / 14.4}%`, backgroundColor: appearance(item).colour }} />)}
          {now && viewingToday ? <span data-dashboard-time-marker className="absolute -inset-y-1 w-0.5 rounded bg-white" style={{ left: `${minute / 14.4}%` }} /> : null}
        </div>
        <div className="mt-1 hidden justify-between md:flex text-[10px] text-slate-300"><span>00:00</span><span>12:00</span><span>24:00</span></div>
        {next ? <button type="button" className="mt-2 hidden min-h-9 w-full flex-wrap md:flex items-center justify-between gap-x-2 rounded-lg text-left text-sm font-medium hover:underline" onClick={() => openEvent(next.item)}>
          <span className="min-w-0 [overflow-wrap:anywhere]">{plannerItemTitle(next.item)}</span><span className="shrink-0 text-xs text-slate-200">{next.time}</span>
        </button> : plannerReady ? <p className="mt-2 hidden text-xs text-slate-300 md:block">{viewingToday ? "No upcoming timed event today" : "No upcoming timed event on this date"}</p> : null}
      </div>
      <button type="button" aria-label={expanded ? "Collapse events" : "Expand events"} aria-expanded={expanded} aria-controls={scheduleId}
        className="mx-auto mt-1 grid size-10 place-items-center rounded-full text-slate-200 md:hidden" onClick={() => setExpanded(value => !value)}>
        <ChevronDown size={16} aria-hidden className={expanded ? "rotate-180" : ""} />
      </button>
      <div id={scheduleId} inert={!expanded} aria-hidden={!expanded}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 overflow-hidden">
          <div className="hidden pt-3 md:block"><DashboardSchedule schedule={schedule} now={now} ready={plannerReady} appearance={appearance} open={openEvent} /></div>
          <div className="grid gap-1.5 md:hidden">
            {[...(agenda?.untimed ?? []), ...(agenda?.timed ?? [])].map(({ item, time }, index) =>
              <button key={index} type="button" className="flex min-h-10 items-center justify-between gap-2 rounded-xl bg-white/10 px-2.5 text-left text-xs"
                onClick={() => openEvent(item)}>
                <span className="min-w-0 break-words">{plannerItemTitle(item)}</span><span className="shrink-0 text-slate-200">{time}</span>
              </button>)}
            {agenda && !agenda.untimed.length && !agenda.timed.length ? <p className="text-xs text-slate-300">{plannerReady ? "No events" : "Schedule unavailable"}</p> : null}
          </div>
        </div>
      </div>
    </MobilePeriodSwipe>
    <div className="grid grid-cols-2 gap-2.5">
      <button type="button" className={`${mini} bg-[#99E1FF]`} onClick={() => go("logger")}>
        <span className="flex items-center gap-1.5 text-xs font-semibold"><Timer size={15} aria-hidden />Logger</span>
        {hours !== null ? <><span className="text-lg font-bold tabular-nums">{formatHours(hours)}</span>
          <span className="text-xs">{viewingToday ? "Logged today" : "Logged time"}</span></> : null}
        {completions !== null ? <span className="text-xs">{completions} {completionDatesIncomplete ? "known completed" : "completed"}{viewingToday ? " today" : ""}</span> : null}
      </button>
      <button type="button" className={`${mini} border border-slate-100 bg-white dashboard-signals-card`} onClick={() => go("meds")}>
        <span className="flex items-center gap-1.5 text-xs font-semibold"><Activity size={15} aria-hidden />Signals</span>
        <span className="text-sm font-semibold">Focus Window</span>
        {signalsReady === "ready" ? <span className="text-xs">{phase?.status ?? (focus ? "Window complete" : "No dose logged")}</span> : null}
        {phase && focus ? <span className="text-xs tabular-nums">{formatHours(focus.remainingMinutes / 60)} remaining</span> : null}
        <span className="relative mt-1 flex gap-0.5" aria-hidden>
          {FOCUS_PHASES.map(phase => <span key={phase.status} className="h-1.5 rounded-full" style={{ flex: phase.minutes, backgroundColor: phase.colour }} />)}
          {focus ? <span className="absolute top-0 size-1.5 -translate-x-1/2 rounded-full bg-[#14263F]" style={{ left: `${focus.markerFraction * 100}%` }} /> : null}
        </span>
      </button>
    </div>
  </section>;
}
