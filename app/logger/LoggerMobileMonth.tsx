"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { BriefcaseBusiness, ChartPie, ChevronLeft, ChevronRight, Clock, Grid2X2, List, X } from "lucide-react";
import type { DaySession } from "../timeLogStore/loggerTimeline";
import type { TimeLog } from "../taskStore/taskTypes";
import type { LoggerIdentity } from "./LoggerVisuals";
import {
  historyScales, loggerLocalDay, loggerMonthHourRows, loggerMonthHistory, loggerMonthLabel, loggerShortDay,
  monthRows, totalMonthHours, type HistoryScale, type MonthSession,
} from "./loggerMobileMonth";
import "./loggerMobileMonth.css";

const heat = ["#E4F0FF", "#C2DEFF", "#93C4FF", "#5FA9FF", "#3B86E0", "#2563B8"];
const views = [["Timeline", List], ["Heatmap", Grid2X2], ["Projects", ChartPie], ["Hours", Clock]] as const;
const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short" });
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const fullDay = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const hourLabel = (hour: number) => `${String(hour % 24).padStart(2, "0")}:00`;
const projectKey = (info: LoggerIdentity) => info.categoryId ?? "";
const polar = (r: number, hour: number) => {
  const angle = (hour / 24 - .25) * 2 * Math.PI;
  return [160 + r * Math.cos(angle), 160 + r * Math.sin(angle)] as const;
};

type Receipt = { title: string; label: string; rows: MonthSession[]; daily?: boolean };
type ReceiptOpener = (receipt: Receipt) => void;
type Identity = (log: TimeLog) => LoggerIdentity;
type ProjectIcon = (categoryId?: string) => ReactNode;
type FormatHours = (hours: number) => string;

function projectTotals(rows: MonthSession[], identity: Identity) {
  const totals = new Map<string, { key: string; name: string; colour: string; hours: number }>();
  for (const { session, hours } of rows) {
    if (hours <= 0) continue;
    const info = identity(session.log);
    const key = projectKey(info);
    const prior = totals.get(key);
    totals.set(key, { key, name: info.category, colour: info.colour, hours: (prior?.hours ?? 0) + hours });
  }
  return [...totals.values()].sort((a, b) => b.hours - a.hours);
}

function svgActivate(event: KeyboardEvent<SVGElement>, action: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

function ReceiptSheet({ receipt, close, identity, formatHours, onEdit, projectIcon }: {
  receipt: Receipt | null; close: () => void; identity: Identity; formatHours: FormatHours; onEdit: (log: TimeLog) => void; projectIcon: ProjectIcon;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touchStart = useRef<number | null>(null);
  useEffect(() => {
    const element = dialog.current;
    if (receipt && element && !element.open) {
      element.showModal();
      element.scrollTop = 0;
    } else if (!receipt && element?.open) element.close();
  }, [receipt]);
  const rows = receipt?.rows ?? [];
  const sessionCount = new Set(rows.map(({ session }) => session.log.id)).size;
  return <dialog ref={dialog} className="sheet" aria-label="Work receipt" onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}
    onTouchStart={event => { touchStart.current = event.currentTarget.scrollTop <= 0 ? event.touches[0].clientY : null; }}
    onTouchCancel={() => { touchStart.current = null; }}
    onTouchEnd={event => {
      if (touchStart.current !== null && event.changedTouches[0].clientY - touchStart.current > 60) close();
      touchStart.current = null;
    }}>
    {receipt ? <>
      <div className="grab" aria-hidden />
      <button type="button" className="rc-close" aria-label="Close receipt" onClick={close}><X size={17} /></button>
      <div className="rc-h"><small>{receipt.label}</small><b>{receipt.title}</b></div>
      {rows.map(({ date, session, hours }) => {
        const info = identity(session.log);
        const first = session.parts[0], last = session.parts.at(-1);
        const range = first && last ? `${clock.format(first.start)}–${clock.format(last.end)}` : "";
        return <button type="button" className="rc-l" key={`${date}:${session.log.id}`}
          onClick={() => { close(); onEdit(session.log); }}>
          <span className="ico" style={{ background: info.colour }}>{projectIcon(info.categoryId) ?? <BriefcaseBusiness size={14} aria-hidden />}</span>
          <span><b>{receipt.daily ? info.category : loggerShortDay.format(loggerLocalDay(date))}</b>
            <small>{receipt.daily ? info.task : `${info.category} · ${info.task}`}{range ? ` · ${range}` : ""}</small></span>
          <em>{formatHours(hours)}</em>
        </button>;
      })}
      {!rows.length ? <p className="rc-n">Nothing logged.</p> : null}
      <div className="rc-t"><span>{sessionCount} {sessionCount === 1 ? "session" : "sessions"}</span><b>{formatHours(totalMonthHours(rows))}</b></div>
    </> : null}
  </dialog>;
}

function MonthHistory({ index, today, identity, formatHours, open }: {
  index: Map<string, DaySession[]>; today: string; identity: Identity; formatHours: FormatHours; open: ReceiptOpener;
}) {
  const [scale, setScale] = useState<HistoryScale>("Days");
  const [pendingScale, setPendingScale] = useState<HistoryScale | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const [center, setCenter] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const periods = useMemo(() => loggerMonthHistory(index, today, scale), [index, today, scale]);
  const buckets = periods.map(period => ({ ...period, projects: projectTotals(period.rows, identity) }));
  const selected = buckets[Math.min(center ?? buckets.length - 1, buckets.length - 1)];
  const width = scale === "Days" ? 16 : scale === "Weeks" ? 30 : 58;
  const active = buckets.filter(period => period.hours > 0);
  const average = active.reduce((sum, period) => sum + period.hours, 0) / Math.max(1, active.length);
  const max = Math.max(1, average * 1.2, ...buckets.map(period => period.hours));
  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth;
  }, [scale, buckets.length]);
  const title = (date: string) => scale === "Months" ? loggerMonthLabel.format(loggerLocalDay(date))
    : scale === "Weeks" ? `Week of ${loggerShortDay.format(loggerLocalDay(date))}` : loggerShortDay.format(loggerLocalDay(date));
  return <section className="card" aria-label="Logger month history">
    <h2>History <span className="seg" style={{ width: 190 }} role="group" aria-label="History scale">
      {historyScales.map(option => <button key={option} type="button" aria-pressed={(pendingScale ?? scale) === option} onClick={() => {
        window.clearTimeout(timer.current);
        if (option === scale) { setPendingScale(null); return; }
        const settle = () => { setScale(option); setCenter(null); setPendingScale(null); };
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) settle();
        else { setPendingScale(option); timer.current = window.setTimeout(settle, 220); }
      }}>{option}</button>)}
    </span></h2>
    {!selected ? <p className="hint">Nothing logged.</p> : <>
      <div className="scap">
        <div><b>{formatHours(selected.hours)}</b><small>{title(selected.date)}</small></div>
        <span className="r">{scale === "Days" ? `${selected.rows.length} sessions` : `${new Set(selected.rows.filter(row => row.hours > 0).map(row => row.date)).size} active days`}</span>
      </div>
      <div className={`sbox${pendingScale ? " scale-changing" : ""}`}>
        <div className="strack" ref={strip} onScroll={event => setCenter(Math.max(0, Math.round(event.currentTarget.scrollLeft / width)))}>
          <div className="sbars" style={{ "--bucket-width": `${width}px` } as CSSProperties}>
            {buckets.map((bucket) => {
              const day = loggerLocalDay(bucket.date);
              const label = scale === "Months" ? monthShort.format(day) : scale === "Weeks" ? `${day.getDate()} ${monthShort.format(day)}`
                : day.getDate() === 1 ? monthShort.format(day) : day.getDate() % 7 === 0 ? String(day.getDate()) : "";
              return <button key={`${scale}:${bucket.date}`} type="button"
                className={`col${bucket === selected ? " on" : ""}${bucket.hours ? "" : " empty"}`}
                aria-label={`${title(bucket.date)}, ${formatHours(bucket.hours)}`} aria-pressed={bucket === selected}
                onClick={() => open({ title: scale === "Days" ? fullDay.format(day) : title(bucket.date),
                  label: scale === "Days" ? "Work receipt" : scale === "Weeks" ? "Weekly receipt" : "Monthly receipt",
                  rows: bucket.rows, daily: scale === "Days" })}>
                <span className="stack">{bucket.projects.map(project => <i key={project.key}
                  style={{ background: project.colour, height: 150 * project.hours / max }} />)}</span>
                <span className="sl">{label}</span>
              </button>;
            })}
          </div>
        </div>
        {average > 0 ? <div className="guide" style={{ bottom: 22 + 150 * average / max }}><span>avg {formatHours(average)}</span></div> : null}
      </div>
      <p className="hint">Scroll to scrub · oldest on the left · tap a bar for its receipt</p>
    </>}
  </section>;
}

export function LoggerMobileMonth({ dates, today, index, identity, formatHours, onEdit, shift, projectIcon }: {
  dates: string[]; today: string; index: Map<string, DaySession[]>; identity: Identity; formatHours: FormatHours;
  onEdit: (log: TimeLog) => void; shift: (direction: -1 | 1) => void; projectIcon: ProjectIcon;
}) {
  const [view, setView] = useState<typeof views[number][0]>("Heatmap");
  const [filter, setFilter] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = stage.current, inner = pane.current;
    if (!outer || !inner) return;
    const update = () => { outer.style.height = `${inner.getBoundingClientRect().height}px`; };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);
  const month = dates[0] ?? today;
  const allRows = monthRows(index, dates.filter(date => date <= today));
  const allProjects = projectTotals(allRows, identity);
  const picked = allProjects.find(project => project.key === filter);
  const filteredIndex = filter === null ? index : new Map([...index].map(([date, sessions]) =>
    [date, sessions.filter(({ log }) => projectKey(identity(log)) === filter)]));
  const rows = allRows.filter(({ session }) => filter === null || projectKey(identity(session.log)) === filter);
  const byDay = new Map<string, MonthSession[]>();
  for (const row of rows) {
    const group = byDay.get(row.date) ?? [];
    group.push(row);
    byDay.set(row.date, group);
  }
  const days = [...byDay].filter(([, sessions]) => totalMonthHours(sessions) > 0);
  const total = totalMonthHours(rows);
  const top = projectTotals(rows, identity)[0];
  const maxHeat = Math.max(4, ...days.map(([, sessions]) => totalMonthHours(sessions)));
  const hourRows = view === "Hours" ? loggerMonthHourRows(rows) : [];
  const hours = hourRows.map(totalMonthHours);
  const peak = Math.max(0, ...hours);
  const peakHour = hours.indexOf(peak);
  const projectHours = allProjects.reduce((sum, project) => sum + project.hours, 0);
  const startOffset = (loggerLocalDay(month).getDay() + 6) % 7;
  const openDay = (date: string) => setReceipt({ title: fullDay.format(loggerLocalDay(date)), label: "Work receipt", rows: byDay.get(date) ?? [], daily: true });
  const selectProject = (key: string) => setFilter(filter === key ? null : key);

  return <div className="md:hidden"><div data-logger-mobile-month>
    <div className="mnav">
      <button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={18} /></button>
      <b>{loggerMonthLabel.format(loggerLocalDay(month))}</b>
      <button type="button" aria-label="Next month" disabled={month.slice(0, 7) >= today.slice(0, 7)} onClick={() => shift(1)}><ChevronRight size={18} /></button>
    </div>
    <section className="qs" aria-label="Monthly summary">
      <div><b>{formatHours(total)}</b><span>logged</span></div>
      <div><b>{days.length}</b><span>active days</span></div>
      <div><b>{days.length ? formatHours(total / days.length) : "–"}</b><span>per active day</span></div>
      <div><b title={top?.name} style={{ color: top?.colour }}>{top?.name.split(" ").at(-1) ?? "–"}</b><span>top project</span></div>
    </section>
    <div className="pills" role="group" aria-label="Month visualization">{views.map(([name, Icon]) =>
      <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)}><Icon aria-hidden />{name}</button>)}</div>
    <div className="stage" ref={stage}>
      <div ref={pane}><section key={`${view}:${month}`} className="card enter" aria-label={`Monthly ${view.toLowerCase()}`}>
        {view === "Heatmap" ? <>
          <h2>Hours per day <small>tap a day</small></h2>
          <div className="cal">
            {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => <span className="wd" key={index}>{label}</span>)}
            {Array.from({ length: startOffset }, (_, i) => <span key={i} aria-hidden />)}
            {dates.map((date, i) => {
              if (date > today) return <span key={date} className="cell fut" data-future-date={date} aria-hidden />;
              const worked = totalMonthHours(byDay.get(date) ?? []);
              const colourIndex = Math.min(heat.length - 1, Math.floor(worked / maxHeat * heat.length));
              return <button key={date} type="button" className={`cell${worked ? "" : " none"}`}
                aria-label={`${loggerShortDay.format(loggerLocalDay(date))}, ${formatHours(worked)}`} onClick={() => openDay(date)}
                style={{ background: worked ? heat[colourIndex] : undefined, color: worked ? colourIndex >= 3 ? "#fff" : "#394151" : undefined, animationDelay: `${i * 12}ms` }}>{Number(date.slice(-2))}</button>;
            })}
          </div>
          <div className="legend"><span>less</span>{heat.map(colour => <i key={colour} style={{ background: colour }} />)}<span>more</span></div>
        </> : null}
        {view === "Timeline" ? <>
          <h2>Timeline <small>07:00 → midnight</small></h2>
          <div className="tl-ax">{[7, 12, 18, 24].map(hour => <span key={hour} style={{ left: `${(hour - 7) / 17 * 100}%` }}>{String(hour).padStart(2, "0")}</span>)}</div>
          {[...byDay].reverse().map(([date, sessions], index) => {
            const day = loggerLocalDay(date);
            const first = new Date(day); first.setHours(7);
            const end = new Date(day); end.setDate(end.getDate() + 1);
            const position = (at: number) => Math.max(0, Math.min(100, (at - +first) / (+end - +first) * 100));
            const lanes = 1 + Math.max(0, ...sessions.map(row => row.session.lane));
            return <button type="button" className="tl" key={date} onClick={() => openDay(date)} aria-label={`Open ${fullDay.format(day)} receipt`}>
              <span className="tl-d"><b>{day.getDate()}</b>{weekday.format(day)}</span>
              <span className="tl-t">{sessions.flatMap(({ session }) => session.parts.map(part => {
                const width = position(part.end) - position(part.start);
                return width > 0 ? <i className="tl-part" key={`${session.log.id}:${part.start}`}
                  style={{ left: `${position(part.start)}%`, width: `${width}%`, top: `${3 + 16 * session.lane / lanes}px`,
                    height: `${16 / lanes}px`, bottom: "auto", opacity: part.kind === "pause" ? .2 : 1,
                    background: identity(session.log).colour, animationDelay: `${index * 30}ms` }} /> : null;
              }))}</span>
              <em>{formatHours(totalMonthHours(sessions))}</em>
            </button>;
          })}
          {!byDay.size ? <p className="hint">Nothing logged.</p> : null}
        </> : null}
        {view === "Projects" ? <>
          <h2>Projects <small>{filter === null ? "tap to focus" : "tap again to clear"}</small></h2>
          <div className="dialw">
            <svg className="proj-ring" viewBox="0 0 220 220" aria-label="Project share of logged time">
              <circle cx="110" cy="110" r="72" fill="none" stroke="var(--soft)" strokeWidth="16" />
              {allProjects.map((project, i) => {
                const share = project.hours / projectHours, offset = allProjects.slice(0, i).reduce((sum, item) => sum + item.hours, 0) / projectHours;
                return <circle key={project.key} className="grow-r" cx="110" cy="110" r="72" fill="none" stroke={project.colour}
                  strokeWidth="16" strokeLinecap="round" pathLength="1" strokeDasharray={`${Math.max(.001, share - (allProjects.length > 1 ? .027 : 0))} 1`}
                  strokeDashoffset={-offset} opacity={filter === null || filter === project.key ? 1 : .25}
                  transform="rotate(-90 110 110)" role="button" tabIndex={0} aria-label={`Focus ${project.name}`}
                  aria-pressed={filter === project.key} onClick={() => selectProject(project.key)}
                  onKeyDown={event => svgActivate(event, () => selectProject(project.key))} />;
              })}
            </svg>
            <div className="dc"><div><b>{formatHours(filter === null ? projectHours : picked?.hours ?? 0)}</b>
              <small>{filter === null ? "all projects" : picked?.name ?? "selected project"}</small></div></div>
          </div>
          {allProjects.map((project, i) => <button type="button" key={project.key} className={`row${filter !== null && filter !== project.key ? " dim" : ""}`}
            aria-pressed={filter === project.key} onClick={() => selectProject(project.key)}>
            <span className="ico" style={{ background: project.colour }}>{projectIcon(project.key) ?? <BriefcaseBusiness size={16} aria-hidden />}</span>
            <span><b>{project.name}</b><span className="bar block"><i style={{ width: `${project.hours / allProjects[0].hours * 100}%`,
              background: project.colour, animationDelay: `${i * 80}ms` }} /></span></span>
            <em><strong>{formatHours(project.hours)}</strong>{Math.round(project.hours / projectHours * 100)}%</em>
          </button>)}
          {filter !== null && !picked ? <button type="button" className="chip" onClick={() => setFilter(null)}>Clear project filter</button> : null}
        </> : null}
        {view === "Hours" ? <>
          <h2>When you work <small>tap an hour</small></h2>
          <div className="dialw">
            <svg className="dial" viewBox="0 0 320 320" aria-label="Working time by hour">
              {[0, 6, 12, 18].map(hour => {
                const [x, y] = polar(144, hour);
                return <text key={hour} className="lbl" x={x} y={y + 3.5} textAnchor="middle">{hourLabel(hour).slice(0, 2)}</text>;
              })}
              {hours.map((amount, hour) => {
                const [x1, y1] = polar(104, hour), [x2, y2] = polar(108, hour);
                const outer = 56 + 60 * (peak ? amount / peak : 0);
                const start = polar(56, hour + .5), end = polar(outer, hour + .5);
                const open = () => setReceipt({ title: `${hourLabel(hour)}–${hourLabel(hour + 1)}`, label: "Sessions in this hour", rows: hourRows[hour] });
                return <g key={hour}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--line)" strokeWidth="1.2" />
                  {amount > 0 ? <path className="grow" d={`M${start.join(" ")} L${end.join(" ")}`} stroke={hour === peakHour ? heat[5] : heat[3]}
                    strokeWidth="11" strokeLinecap="round" pathLength="1" strokeDasharray="1" role="button" tabIndex={0} cursor="pointer"
                    aria-label={`${hourLabel(hour)}, ${formatHours(amount)}`} onClick={open} onKeyDown={event => svgActivate(event, open)} /> : null}
                </g>;
              })}
            </svg>
            <div className="dc"><div><b>{peak > 0 ? hourLabel(peakHour) : "–"}</b>
              <small>{peak > 0 ? <>your busiest hour<br />{formatHours(peak)} this month</> : "No timed sessions"}</small></div></div>
          </div>
        </> : null}
      </section></div>
    </div>
    <MonthHistory index={filteredIndex} today={today} identity={identity} formatHours={formatHours} open={setReceipt} />
    <ReceiptSheet receipt={receipt} close={() => setReceipt(null)} identity={identity} formatHours={formatHours} onEdit={onEdit} projectIcon={projectIcon} />
  </div></div>;
}
