"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Flag, Plus, X } from "lucide-react";
import { PlannerCategoryIcon } from "./PlannerClassification";
import { addDaysISO, formatPlannerMonthLabel, plannerItemDateSpan, plannerItemTitle, plannerMonthDaysForAnchor, plannerMonthWeeksForDays, plannerMonthsVisibleRange, plannerThreeMonthsForAnchor, plannerWeekDaysForAnchor, plannerYearMonthsForAnchor, type PlannerDateItem } from "./plannerDomain";
import { classifyPlannerItem, PLANNER_CATEGORIES, plannerIdentity, type PlannerPreferences, type SemanticCategory } from "./plannerSemantics";
import { plannerPassive, type PlannerAppearance } from "./PlannerAgenda";
import { desktopCategoryVisible, desktopEnd, desktopHourSlot, desktopISOWeek, desktopStart, desktopWallMinute, packDesktopHours, packDesktopRibbons, toggleDesktopCategory } from "./plannerDesktopModel";
import "./plannerDesktop.css";

type View = "day" | "week" | "month" | "three_month" | "year";
type Entry = {
  item: PlannerDateItem; key: string; category: SemanticCategory; title: string;
  start: string; end: string; startAt: string | null; endAt: string | null;
  location?: string | null; icon: ReactNode; passive: boolean; trip: boolean; task: boolean; important: boolean;
};
type Props = {
  view: View; anchor: string; today: string; now: number; preferences: PlannerPreferences; appearance: PlannerAppearance;
  getItems: (start: string, end: string) => PlannerDateItem[];
  setView: (view: View) => void; setDate: (date: string) => void; move: (step: -1 | 1) => void;
  add: () => void; onOpenEvent: (item: PlannerDateItem) => void; openTask: (task: Extract<PlannerDateItem, { sourceType: "task_deadline" }>["task"]) => void;
  eventActions: (item: Exclude<PlannerDateItem, { sourceType: "task_deadline" }>, close: () => void) => ReactNode;
};
const views: [View, string][] = [["day", "Day"], ["week", "Week"], ["month", "Month"], ["three_month", "3 Months"], ["year", "Year"]];
const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dateFmt = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(day + "T12:00:00Z"));
const short = (day: string) => dateFmt(day, { day: "numeric", month: "short" });
const full = (day: string) => dateFmt(day, { weekday: "long", day: "numeric", month: "long" });
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const time = (value: string | number) => clock.format(new Date(value));
const labelTime = (entry: Entry) => entry.startAt ? time(entry.startAt) + (entry.endAt ? "–" + time(entry.endAt) : "") : "All day";
const colour = (category: SemanticCategory) => PLANNER_CATEGORIES[category][1];
const tint = (category: SemanticCategory) => ({ "--c": colour(category), "--tc": colour(category) }) as CSSProperties;
const onDate = (items: Entry[], date: string) => items.filter(item => item.start <= date && item.end >= date);
const sorted = (items: Entry[]) => items.slice().sort((a, b) => a.start.localeCompare(b.start) ||
  (a.startAt ? Date.parse(a.startAt) : 0) - (b.startAt ? Date.parse(b.startAt) : 0));
const past = (entry: Entry, today: string, now: number) => entry.startAt
  ? Date.parse(entry.endAt ?? entry.startAt) < now : entry.end < today;
const formatRange = (entry: Entry) => entry.start === entry.end ? short(entry.start) : `${short(entry.start)} – ${short(entry.end)}`;

function Ribbon({ entry, open, before, after, style, dates }: {
  entry: Entry; open: (entry: Entry) => void; before?: boolean; after?: boolean; style?: CSSProperties; dates?: boolean;
}) {
  return <button type="button" className={`rib ${before ? "cl" : ""} ${after ? "cr" : ""}`}
    onClick={() => open(entry)} style={{ ...tint(entry.category), ...style }} title={entry.title}>
    {entry.icon}<span>{entry.title}</span>{dates && <span className="ml-auto">{formatRange(entry)}</span>}
  </button>;
}
function Deadline({ entry, open }: { entry: Entry; open: (entry: Entry) => void }) {
  return <button type="button" className="tk" style={tint(entry.category)} title={entry.title} onClick={() => open(entry)}>
    <Flag aria-hidden /><span>{entry.title}</span>
  </button>;
}
function TimeGrid({ days, items, today, now, wide, open }: {
  days: string[]; items: Entry[]; today: string; now: number; wide?: boolean; open: (entry: Entry) => void;
}) {
  const hourHeight = wide ? 52 : 46;
  const y = (minutes: number) => (minutes - desktopStart) / 60 * hourHeight;
  const hours = Array.from({ length: 21 }, (_, i) => (i + 6) * 60);
  return <div className="tg" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(0,1fr))`, height: y(desktopEnd) + 20 }}>
    <div className="relative">{hours.map(minute => <span key={minute} className="hr absolute right-0" style={{ top: y(minute) }}>
      {String((minute / 60) % 24).padStart(2, "0")}:00
    </span>)}</div>
    {days.map(date => {
      const slots = items.flatMap(entry => {
        const slot = entry.startAt && desktopHourSlot(date, entry.startAt, entry.endAt);
        return slot ? [{ ...slot, entry }] : [];
      });
      const marker = desktopWallMinute(date, new Date(now || NaN));
      return <div key={date} className={`col ${date === today ? "today" : ""}`}>
        {hours.map(minute => <div key={minute} className="hl" style={{ top: y(minute) }} />)}
        {packDesktopHours(slots).map(({ event: { entry, start, end }, lane, columns }) => {
          const height = Math.max(20, Math.min(y(desktopEnd) - y(start) + 8, y(end) - y(start) - 3));
          return <button key={entry.key} type="button" className={`ev ${past(entry, today, now) ? "past" : ""}`}
            title={`${entry.title} · ${labelTime(entry)}${entry.location ? " · " + entry.location : ""}`} onClick={() => open(entry)}
            style={{ ...tint(entry.category), top: y(start), height, left: `calc(${lane / columns * 100}% + 3px)`,
              width: `calc(${100 / columns}% - 6px)`, right: "auto" }}>
            <b>{entry.title}</b>{height > 33 && <small>{labelTime(entry)}{wide && entry.location ? " · " + entry.location : ""}</small>}
          </button>;
        })}
        {marker >= desktopStart && marker < desktopEnd && <div className="now" style={{ top: y(marker) }} />}
      </div>;
    })}
  </div>;
}

function Day({ anchor, today, now, items, upcoming, setDate, open, openDay }: {
  anchor: string; today: string; now: number; items: Entry[]; upcoming: Entry[]; setDate: (date: string) => void;
  open: (entry: Entry) => void; openDay: (date: string) => void;
}) {
  const rows = onDate(items, anchor);
  const timed = items.filter(entry => entry.startAt && desktopHourSlot(anchor, entry.startAt, entry.endAt));
  const starts = timed.map(entry => entry.startAt!);
  const ends = timed.map(entry => entry.endAt ?? entry.startAt!);
  const dayEvents = new Set([...rows.filter(entry => !entry.task && !entry.passive), ...timed]);
  const week = plannerWeekDaysForAnchor(anchor);
  const counts = new Map<SemanticCategory, number>();
  for (const entry of items) {
    if (!entry.startAt || !entry.endAt) continue;
    const left = Math.max(+new Date(week[0] + "T00:00:00"), Date.parse(entry.startAt));
    const right = Math.min(+new Date(addDaysISO(week[6], 1) + "T00:00:00"), Date.parse(entry.endAt));
    if (right > left) counts.set(entry.category, (counts.get(entry.category) ?? 0) + (right - left) / 3_600_000);
  }
  const max = Math.max(1, ...counts.values());
  return <div className="dayw">
    <div className="panel">
      <div className="dhead"><button type="button" onClick={() => openDay(anchor)}><b>{dayEvents.size ? `${dayEvents.size} ${dayEvents.size === 1 ? "event" : "events"}` : "A quiet day"}</b></button>
        {starts.length > 0 && <small>{time(Math.min(...starts.map(Date.parse)))} – {time(Math.max(...ends.map(Date.parse)))}</small>}</div>
      {rows.some(entry => !entry.startAt && !entry.task) && <div className="dribs">{rows.filter(entry => !entry.startAt && !entry.task)
        .map(entry => <Ribbon key={entry.key} entry={entry} open={open} dates={entry.trip} />)}</div>}
      {rows.some(entry => entry.task) && <div className="dribs">{rows.filter(entry => entry.task).map(entry => <Deadline key={entry.key} entry={entry} open={open} />)}</div>}
      <TimeGrid days={[anchor]} items={timed} today={today} now={now} wide open={open} />
    </div>
    <aside className="rail" aria-label="Day overview">
      <section className="panel"><h4>{dateFmt(anchor, { month: "long" })}</h4><div className="mini">
        {dayNames.map(day => <div key={day} className="wd">{day[0]}</div>)}
        {plannerMonthDaysForAnchor(anchor).map(({ date, isCurrentMonth }) => {
          const entries = onDate(items, date);
          const trip = entries.find(entry => entry.trip);
          return <button key={date} type="button" aria-label={full(date)} aria-pressed={date === anchor}
            className={`${isCurrentMonth ? "" : "out"} ${date === anchor ? "sel" : trip ? "trip" : ""} ${entries.some(entry => !entry.task && !entry.passive) ? "has" : ""}`}
            style={trip && tint(trip.category)} onClick={() => setDate(date)}>{Number(date.slice(8))}</button>;
        })}
      </div></section>
      <section className="panel"><h4>Up next</h4><div className="up">{upcoming.length ? upcoming.map(entry =>
        <button key={entry.key} type="button" style={tint(entry.category)} onClick={() => open(entry)}>
          <i /><span><b>{entry.title}</b><small>{entry.start === today ? "Today" : short(entry.start)}{entry.location ? " · " + entry.location : ""}</small></span>
          <em>{time(entry.startAt!)}</em>
        </button>) : <p className="empty">Nothing coming up</p>}</div></section>
      <section className="panel"><h4>This week</h4><div className="bal">{counts.size ? [...counts].sort((a,b) => b[1] - a[1]).map(([category, hours]) =>
        <div key={category} style={tint(category)}><small className="truncate" title={PLANNER_CATEGORIES[category][0]}>{PLANNER_CATEGORIES[category][0]}</small>
          <span><i style={{ width: `${hours / max * 100}%` }} /></span><em>{Math.round(hours * 10) / 10}h</em></div>) : <p className="empty">Free week</p>}</div></section>
    </aside>
  </div>;
}

function Week({ days, items, today, now, open, openDay }: {
  days: string[]; items: Entry[]; today: string; now: number; open: (entry: Entry) => void; openDay: (date: string) => void;
}) {
  const lanes = packDesktopRibbons(days, items.filter(entry => !entry.task && !entry.startAt));
  const tasks = days.map(date => onDate(items, date).filter(entry => entry.task));
  const columns = { gridTemplateColumns: "52px repeat(7,minmax(0,1fr))" };
  return <div className="panel">
    <div className="wkh" style={columns}><div />{days.map((date, i) => <button key={date} type="button" aria-label={full(date)}
      className={date === today ? "today" : ""} onClick={() => openDay(date)}><small>{dayNames[i]}</small><b>{Number(date.slice(8))}</b></button>)}</div>
    {(lanes.length > 0 || tasks.some(day => day.length)) && <div className="ad" style={columns}>
      {lanes.map((lane, i) => <div key={i} className="contents">
        <div className="lb" style={{ gridColumn: 1, gridRow: i + 1 }}>{i ? "" : "All day"}</div>
        {lane.map(({ item, first, last, before, after }) => <Ribbon key={item.key} entry={item} open={open} before={before} after={after}
          style={{ gridColumn: `${first + 2} / ${last + 3}`, gridRow: i + 1, marginInline: 3 }} />)}
      </div>)}
      {tasks.some(day => day.length) && <>
        <div className="lb" style={{ gridColumn: 1, gridRow: lanes.length + 1 }}>Due</div>
        {tasks.map((day, i) => <div key={days[i]} className="duecell" style={{ gridColumn: i + 2, gridRow: lanes.length + 1 }}>
          {day.map(entry => <Deadline key={entry.key} entry={entry} open={open} />)}
        </div>)}
      </>}
    </div>}
    <div className="time-scroll"><TimeGrid days={days} items={items} today={today} now={now} open={open} /></div>
  </div>;
}

function Month({ anchor, items, today, now, open, openDay }: {
  anchor: string; items: Entry[]; today: string; now: number; open: (entry: Entry) => void; openDay: (date: string) => void;
}) {
  return <div className="panel">
    <div className="mh"><div />{dayNames.map(day => <div key={day}>{day.toUpperCase()}</div>)}</div>
    {plannerMonthWeeksForDays(plannerMonthDaysForAnchor(anchor)).map(week => {
      const days = week.map(({ date }) => date);
      const lanes = packDesktopRibbons(days, items.filter(entry => entry.passive));
      return <div key={days[0]} className="mw">
        <div className="wn">W{desktopISOWeek(days[0])}</div>
        {week.map(({ date, isCurrentMonth }) => {
          const rows = onDate(items, date);
          const events = sorted(rows.filter(entry => !entry.task && !entry.passive));
          const trip = rows.find(entry => entry.trip);
          return <div key={date} className={`md ${isCurrentMonth ? "" : "out"} ${date === today ? "today" : ""} ${trip ? "trip" : ""}`}
            style={trip && tint(trip.category)}>
            <button type="button" className="n" aria-label={full(date)} onClick={() => openDay(date)}>{Number(date.slice(8))}</button>
            <div style={{ marginTop: lanes.length * 25 + 4 }}>
              {rows.filter(entry => entry.task).map(entry => <Deadline key={entry.key} entry={entry} open={open} />)}
              {events.slice(0, 3).map(entry => <button key={entry.key} type="button" className={`chip ${past(entry, today, now) ? "past" : ""}`}
                style={tint(entry.category)} onClick={() => open(entry)} title={entry.title}>
                <i />{entry.startAt && entry.start === date && <em>{time(entry.startAt)}</em>}<span>{entry.title}</span>
              </button>)}
              {events.length > 3 && <button type="button" className="more" onClick={() => openDay(date)}>+{events.length - 3} more</button>}
            </div>
          </div>;
        })}
        {lanes.length > 0 && <div className="ribs">{lanes.flatMap((lane, i) => lane.map(({ item, first, last, before, after }) =>
          <Ribbon key={item.key} entry={item} open={open} before={before} after={after} style={{ gridColumn: `${first + 1} / ${last + 2}`, gridRow: i + 1 }} />))}</div>}
      </div>;
    })}
  </div>;
}

function ThreeMonths({ anchor, today, items, open, openDay }: {
  anchor: string; today: string; items: Entry[]; open: (entry: Entry) => void; openDay: (date: string) => void;
}) {
  const months = plannerThreeMonthsForAnchor(anchor);
  const first = months[0].anchorDate;
  const last = months[2].days.filter(day => day.isCurrentMonth).at(-1)!.date;
  const trips = items.filter(entry => entry.trip && entry.start <= last && entry.end >= first);
  return <>
    <div className="q3">{months.map(month => <div className="panel" key={month.id}>
      <h3>{formatPlannerMonthLabel(month.anchorDate)}</h3>
      <div className="qg">
        {dayNames.map(day => <div key={day} className="wd">{day[0]}</div>)}
        {month.days.map(({ date, isCurrentMonth }, index) => {
          if (!isCurrentMonth) return <div key={date} />;
          const rows = onDate(items, date);
          const trip = rows.find(entry => entry.trip);
          const task = rows.find(entry => entry.task);
          const dots = [...new Set(rows.filter(entry => !entry.task && !entry.passive).map(entry => entry.category))].slice(0, 3);
          const start = trip && (trip.start === date || index % 7 === 0 || date.endsWith("-01"));
          const end = trip && (trip.end === date || index % 7 === 6 || addDaysISO(date, 1).slice(0, 7) !== month.id);
          return <button key={date} type="button" aria-label={full(date)} onClick={() => openDay(date)} style={trip && tint(trip.category)}
            className={`qd ${date === today ? "today" : date < today ? "past" : ""} ${trip ? "trip" : ""} ${start ? "ts" : ""} ${end ? "te" : ""}`}>
            <span>{Number(date.slice(8))}</span><div className="dots">{dots.map(category => <i key={category} style={tint(category)} />)}</div>
            {task && <b className="qf" style={tint(task.category)}><Flag aria-hidden /></b>}
          </button>;
        })}
      </div>
    </div>)}</div>
    {trips.length > 0 && <div className="qleg">{trips.map(entry => <button key={entry.key} type="button" style={tint(entry.category)} onClick={() => open(entry)}>
      <i />{entry.title} · {formatRange(entry)}
    </button>)}</div>}
  </>;
}

function Year({ anchor, items, today, open, openDay }: {
  anchor: string; items: Entry[]; today: string; open: (entry: Entry) => void; openDay: (date: string) => void;
}) {
  const dates = Array.from({ length: 31 }, (_, i) => i + 1);
  return <div className="panel yr">
    <div className="yax">{dates.map(date => <span key={date}>{[1, 5, 10, 15, 20, 25, 30].includes(date) ? date : ""}</span>)}</div>
    {plannerYearMonthsForAnchor(anchor).map((month, index) => {
      const days = month.days.filter(day => day.isCurrentMonth).map(({ date }) => date);
      const lanes = packDesktopRibbons(days, items.filter(entry => entry.trip));
      const labelSpace = lanes.some(lane => lane.some(({ item }) => item.start.slice(0, 7) === month.id && addDaysISO(item.start, 3) <= item.end));
      return <div key={month.id}>
        {index % 3 === 0 && <div className="yq">Q{index / 3 + 1}</div>}
        <div className="yrow" style={{ paddingBottom: labelSpace ? 17 : undefined }}>
          <b>{month.label}</b>
          <div className="ycells" style={{ paddingBottom: lanes.length * 7 + 3 }}>
            {days.map((date, dayIndex) => {
              const rows = onDate(items, date);
              const important = rows.find(entry => !entry.trip && !entry.task && entry.important);
              const due = rows.find(entry => entry.task);
              const weekend = [0, 6].includes(new Date(date + "T12:00:00Z").getUTCDay());
              return <button key={date} type="button" aria-label={full(date)} title={[full(date), important?.title, due?.title].filter(Boolean).join(" · ")}
                onClick={() => openDay(date)} style={{ gridColumn: dayIndex + 1 }} data-both={important && due ? true : undefined}
                className={`yc ${weekend ? "we" : ""} ${date === today ? "today" : date < today ? "past" : ""}`}>
                {important && <i style={{ background: colour(important.category) }} />}
                {due && <i style={{ background: "transparent", boxShadow: `inset 0 0 0 1.5px ${colour(due.category)}` }} />}
              </button>;
            })}
            {lanes.flatMap((lane, i) => lane.map(({ item, first, last }) => {
              const width = (last - first + 1) / 31 * 100;
              const left = first / 31 * 100;
              return <div key={item.key} className="contents">
                <button type="button" className="ytr" aria-label={item.title} title={item.title} onClick={() => open(item)}
                  style={{ ...tint(item.category), left: `calc(${left}% + 1px)`, width: `calc(${width}% - 3px)`, bottom: i * 7 + 2 }} />
                {item.start.slice(0, 7) === month.id && addDaysISO(item.start, 3) <= item.end &&
                  <button type="button" className="ytl" onClick={() => open(item)} style={{ ...tint(item.category), left: `${left}%`, maxWidth: `${100 - left}%` }}>{item.title}</button>}
              </div>;
            }))}
          </div>
        </div>
      </div>;
    })}
  </div>;
}

type Detail = { entry: Entry } | { date: string };
function DesktopDrawer({ detail, close, list, open, openDay, openTask, actions }: {
  detail: Detail | null; close: () => void; list: Entry[]; open: (entry: Entry) => void; openDay: (date: string) => void;
  openTask: Props["openTask"]; actions: Props["eventActions"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = detail !== null;
  useEffect(() => {
    const element = dialog.current;
    if (shown && element && !element.open) element.showModal();
    if (!shown && element?.open) element.close();
  }, [shown]);
  const entry = detail && "entry" in detail ? detail.entry : null;
  const date = detail && "date" in detail ? detail.date : null;
  const title = entry?.title ?? (date ? full(date) : "");
  return <dialog ref={dialog} className="planner-desktop-drawer" aria-label="Planner details" onCancel={close}
    onClick={event => { if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) close(); }}>
    {shown && <>
      <div className="drawer-head"><div><small>{entry ? entry.task ? "Task deadline" : entry.trip ? "Trip" : PLANNER_CATEGORIES[entry.category][0] : `${list.length} scheduled`}</small><h2>{title}</h2></div>
        <button type="button" onClick={close} aria-label="Close details"><X size={17} /></button></div>
      {entry?.task && entry.item.sourceType === "task_deadline" && <>
        <p className="drawer-meta">Due {full(entry.start)}</p>
        <button type="button" className="drawer-action" onClick={() => { if (entry.item.sourceType === "task_deadline") openTask(entry.item.task); close(); }}>Open in Tasks</button>
      </>}
      {entry && entry.item.sourceType !== "task_deadline" && <>
        <p className="drawer-meta">{entry.trip ? formatRange(entry) : `${short(entry.start)} · ${labelTime(entry)}`}{entry.location ? " · " + entry.location : ""}</p>
        {actions(entry.item, close)}
      </>}
      {(date || entry?.trip) && <div className="drawer-list">
        {list.length ? list.map(row => <button key={row.key} type="button" style={tint(row.category)} onClick={() => open(row)}>
          {row.task ? <Flag size={16} /> : row.icon}<span>{row.title}<small>{date ? "" : short(row.start) + " · "}{row.task ? "Deadline" : row.trip ? formatRange(row) : labelTime(row)}</small></span>
        </button>) : <p className="drawer-meta">Nothing scheduled</p>}
      </div>}
      {date && <button type="button" className="drawer-action" onClick={() => { openDay(date); close(); }}>Open day view</button>}
    </>}
  </dialog>;
}

export function PlannerDesktop(props: Props) {
  const { view, anchor, today, now, preferences, appearance, getItems, setView, setDate, move, add, onOpenEvent, openTask, eventActions } = props;
  const [selected, setSelected] = useState<Set<SemanticCategory>>(new Set());
  const [detail, setDetail] = useState<Detail | null>(null);
  const days = plannerWeekDaysForAnchor(anchor);
  const month = plannerMonthDaysForAnchor(anchor);
  const quarter = plannerMonthsVisibleRange(plannerThreeMonthsForAnchor(anchor));
  const [first, last] = view === "day" || view === "month" ? [month[0].date, month.at(-1)!.date]
    : view === "week" ? [days[0], days[6]] : view === "three_month" ? [quarter.start, quarter.end]
    : [anchor.slice(0, 4) + "-01-01", anchor.slice(0, 4) + "-12-31"];
  const liveMove = useRef(move);
  useEffect(() => { liveMove.current = move; }, [move]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          !(event.key === "ArrowLeft" || event.key === "ArrowRight") ||
          (event.target instanceof HTMLElement && event.target.closest("input, select, textarea, [contenteditable], [aria-modal=true], dialog")) ||
          document.querySelector("dialog[open],[aria-modal=true]")) return;
      event.preventDefault();
      liveMove.current(event.key === "ArrowLeft" ? -1 : 1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  function entries(raw: PlannerDateItem[]) {
    return raw.flatMap(item => {
      const span = plannerItemDateSpan(item);
      const category = classifyPlannerItem(item, preferences).category;
      if (!span || !desktopCategoryVisible(selected, category)) return [];
      const visual = appearance(item);
      const passive = plannerPassive(item, appearance);
      const task = item.sourceType === "task_deadline";
      const event = task ? null : item.event;
      const timed = event && !passive && !event.allDay;
      const identity = plannerIdentity(item).event;
      return [{
        item, ...span, title: plannerItemTitle(item), key: identity, category, icon: visual.typeIcon,
        startAt: timed ? event.startAt ?? null : null, endAt: timed ? event.endAt ?? null : null,
        location: event?.location, passive, trip: visual.multiDayTrip, task,
        important: preferences["important:" + identity]?.kind === "important" ||
          (item.sourceType === "calendar_event" && item.event.metadata?.plannerImportant === true),
      }] satisfies Entry[];
    });
  }
  const raw = useMemo(() => getItems(addDaysISO(first, -1), addDaysISO(last, 1)), [getItems, first, last]);
  const items = entries(raw);
  const nextRaw = useMemo(() => view === "day" && today ? getItems(today, addDaysISO(today, 365)) : [], [getItems, today, view]);
  const upcoming = entries(nextRaw).filter(entry => entry.startAt && Date.parse(entry.startAt) >= now)
    .sort((a,b) => Date.parse(a.startAt!) - Date.parse(b.startAt!)).slice(0, 4);
  const open = (entry: Entry) => { setDetail({ entry }); onOpenEvent(entry.item); };
  const openDay = (date: string) => setDetail({ date });
  const currentDetail = detail && "entry" in detail
    ? { entry: items.find(entry => entry.key === detail.entry.key) ?? detail.entry } : detail;
  const trip = detail && "entry" in detail && detail.entry.trip ? detail.entry : null;
  const tripRaw = useMemo(() => trip ? getItems(trip.start, trip.end) : [], [getItems, trip]);
  const list = trip ? sorted(entries(tripRaw).filter(entry => entry.key !== trip.key && !entry.task && !entry.passive))
    : detail && "date" in detail ? sorted(onDate(items, detail.date)) : [];
  const monthCount = items.filter(entry => !entry.task && !entry.passive && entry.start.slice(0,7) === anchor.slice(0,7)).length;
  const yearItems = items.filter(entry => entry.start <= last && entry.end >= first);
  const quarterStart = plannerThreeMonthsForAnchor(anchor);
  const [label, subtitle] = view === "day" ? [full(anchor), ""]
    : view === "week" ? [`${short(days[0])} – ${short(days[6])} ${days[6].slice(0,4)}`, `Week ${desktopISOWeek(days[0])}`]
    : view === "month" ? [formatPlannerMonthLabel(anchor), `${monthCount} events`]
    : view === "three_month" ? [`${quarterStart[0].label} – ${quarterStart[2].label} ${quarterStart[2].id.slice(0,4)}`, "Three months"]
    : [anchor.slice(0, 4), `${yearItems.filter(entry => entry.trip).length} trips · ${yearItems.filter(entry => entry.important && !entry.trip && !entry.task).length} important · ${yearItems.filter(entry => entry.task).length} deadlines`];
  return <div className="planner-desktop" aria-label="Desktop Planner">
    <header>
      <div className="top"><h1>Planner</h1><div className="tabs" role="group" aria-label="Planner range">
        {views.map(([id, name]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{name}</button>)}
      </div><div className="navr">
        <button type="button" aria-label="Previous period" onClick={() => move(-1)}><ChevronLeft size={17} /></button>
        <button type="button" className="td" onClick={() => setDate(today)}>Today</button>
        <button type="button" aria-label="Next period" onClick={() => move(1)}><ChevronRight size={17} /></button>
        <button type="button" className="add" aria-label="New event" onClick={add}><Plus size={18} /></button>
      </div></div>
      <div className="sub">
        <div className="period" aria-live="polite"><b>{label}</b>{subtitle && <small>{subtitle}</small>}</div>
        <div className={`filt ${selected.size ? "solo" : ""}`} role="group" aria-label="Calendar categories">
          <button type="button" className="all" aria-pressed={!selected.size} onClick={() => setSelected(toggleDesktopCategory(selected, null))}>All</button>
          {(Object.keys(PLANNER_CATEGORIES) as SemanticCategory[]).map(category => <button key={category} type="button"
            title={PLANNER_CATEGORIES[category][0]} aria-label={PLANNER_CATEGORIES[category][0]} aria-pressed={selected.has(category)}
            onClick={() => setSelected(current => toggleDesktopCategory(current, category))} style={tint(category)}><PlannerCategoryIcon category={category} /></button>)}
        </div>
      </div>
    </header>
    <div key={view}>
      {view === "day" && <Day anchor={anchor} today={today} now={now} items={items} upcoming={upcoming} setDate={setDate} open={open} openDay={openDay} />}
      {view === "week" && <Week days={days} items={items} today={today} now={now} open={open} openDay={openDay} />}
      {view === "month" && <Month anchor={anchor} today={today} now={now} items={items} open={open} openDay={openDay} />}
      {view === "three_month" && <ThreeMonths anchor={anchor} today={today} items={items} open={open} openDay={openDay} />}
      {view === "year" && <Year anchor={anchor} today={today} items={items} open={open} openDay={openDay} />}
    </div>
    <DesktopDrawer detail={currentDetail} close={() => setDetail(null)} list={list} open={open}
      openDay={date => { setView("day"); setDate(date); }} openTask={openTask} actions={eventActions} />
  </div>;
}
