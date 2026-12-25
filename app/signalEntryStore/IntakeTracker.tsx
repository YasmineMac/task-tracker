"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { CalendarDays, ChartPie, ChevronLeft, ChevronRight, Clock, Coffee, CupSoda, Leaf, Pill, Plus, TrendingUp, X, Zap } from "lucide-react";
import { dateLabel, shiftDay, weekday } from "./alcoholOverviewModel";
import {
  average, caffeineType, clockText, dateText, firstOfMonth, intakeDates, intakeDays, intakeGuide, intakePeriods,
  minuteOf, monthText, shiftMonth, type IntakeDay, type IntakePoint, type IntakeScale,
} from "./intakeTrackerModel";
import "./intakeTracker.css";

const brown = ["#F3EBE2", "#E5D3BF", "#D1B796", "#B79470", "#8E6C4C", "#634A33"];
const drinkTypes = {
  coffee: ["Coffee", "#B79470", Coffee], tea: ["Tea", "#6AD922", Leaf], energy: ["Energy drink", "#FCB100", Zap],
  cola: ["Cola", "#FD925E", CupSoda], other: ["Other", "#8293B9", Coffee],
} as const;
const medColours = [["#5FA9FF", "#2563B8"], ["#FCB100", "#C98A00"], ["#A88DE8", "#664BB1"], ["#69CFC3", "#257E75"]] as const;
const views = [["Calendar", CalendarDays], ["Day dial", Clock], ["Trend", TrendingUp], ["Breakdown", ChartPie]] as const;
const scales: IntakeScale[] = ["Days", "Weeks", "Months"];
const mg = (amount: number) => `${Math.round(amount * 10) / 10} mg`;
const polar = (radius: number, minutes: number) => {
  const angle = (minutes / 1440 - .25) * 2 * Math.PI;
  return [160 + radius * Math.cos(angle), 160 + radius * Math.sin(angle)] as const;
};
type Receipt = { title: string; entries: IntakePoint[]; divisor: number; label?: string };
type OpenReceipt = (receipt: Receipt) => void;
type Palette = readonly [string, string];

function activate(event: KeyboardEvent<SVGElement>, action: () => void) {
  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); action(); }
}

function IntakeReceipt({ receipt, caffeine, close, edit }: {
  receipt: Receipt | null; caffeine: boolean; close: () => void; edit: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    if (receipt && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      dialog.current.scrollTop = 0;
    } else if (!receipt && dialog.current?.open) dialog.current.close();
  }, [receipt]);
  if (!receipt) return <dialog ref={dialog} className="sheet" />;
  const entries = receipt.entries;
  const taken = entries.filter(entry => !entry.missed);
  const total = taken.reduce((sum, entry) => sum + (entry.mg ?? 0), 0);
  const unknown = taken.some(entry => entry.mg === null);
  const daily = total / receipt.divisor;
  return <dialog ref={dialog} className="sheet" aria-label={caffeine ? "Caffeine receipt" : "Meds receipt"} onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}
    onTouchStart={event => { touch.current = event.currentTarget.scrollTop === 0 ? event.touches[0].clientY : null; }}
    onTouchCancel={() => { touch.current = null; }}
    onTouchEnd={event => {
      if (touch.current !== null && event.changedTouches[0].clientY - touch.current > 60) close();
      touch.current = null;
    }}>
    <div className="grab" aria-hidden />
    <button className="receipt-close" type="button" aria-label="Close receipt" onClick={close}><X size={17} /></button>
    <div className="rc-h"><small>{receipt.label ?? (caffeine ? "Caffeine receipt" : "Meds receipt")}</small><b>{receipt.title}</b></div>
    {entries.map(entry => {
      const [, colour, Icon] = caffeine ? drinkTypes[caffeineType(entry.name)] : ["Meds", medColours[0][0], Pill] as const;
      return <button key={entry.id} type="button" className={`rc-l${entry.missed ? " miss" : ""}`} onClick={() => { close(); edit(entry.id); }}>
        <span className="ico" style={{ background: entry.missed ? "var(--mute)" : colour }}><Icon aria-hidden /></span>
        <span><b>{entry.name}</b><small>{dateText(entry.date)} · {entry.missed ? "Not taken" : clockText(minuteOf(entry.timestamp))}</small></span>
        <em>{entry.mg === null || entry.missed ? "–" : mg(entry.mg)}</em>
      </button>;
    })}
    {!entries.length ? <p className="rc-n">{caffeine ? "No caffeine logged." : "No doses logged."}</p> : null}
    <div className="rc-t"><span>{caffeine ? `${entries.length} ${entries.length === 1 ? "drink" : "drinks"}` : "Taken"}</span>
      <b>{caffeine ? `${mg(total)}${unknown ? " recorded" : ""}` : `${taken.length} of ${entries.length}`}</b></div>
    {caffeine ? <div className="rc-g">
      <div className="bar"><i style={{ width: `${Math.min(100, daily / 4)}%`, background: daily > intakeGuide ? "#D9476A" : brown[3] }} /></div>
      <p className="rc-n">{unknown ? "Some amounts are unavailable · " : ""}
        {mg(daily)}{receipt.divisor > 1 ? "/day" : ""} vs the 400 mg daily guide
        {!unknown && daily !== intakeGuide ? ` · ${mg(Math.abs(daily - intakeGuide))} ${daily > intakeGuide ? "over" : "under"}` : ""}</p>
    </div> : null}
  </dialog>;
}

function IntakeHistory({ dates, days, caffeine, palette, baseline, open }: {
  dates: string[]; days: Map<string, IntakeDay>; caffeine: boolean; palette: Palette; baseline: number; open: OpenReceipt;
}) {
  const [scale, setScale] = useState<IntakeScale>("Days");
  const [pending, setPending] = useState<IntakeScale | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const buckets = useMemo(() => intakePeriods(dates, scale).map(period => {
    const observed = period.dates.flatMap(date => days.get(date) ?? []);
    const entries = observed.flatMap(day => day.entries);
    const divisor = scale === "Days" ? 1 : caffeine ? period.dates.length : Math.max(1, observed.length);
    const amount = observed.reduce((total, day) => total + day.total, 0) / divisor;
    const colours = new Map<string, number>();
    for (const entry of entries) {
      if (entry.missed || entry.mg === null) continue;
      const colour = caffeine ? drinkTypes[caffeineType(entry.name)][1] : amount > baseline ? palette[1] : palette[0];
      colours.set(colour, (colours.get(colour) ?? 0) + entry.mg / divisor);
    }
    return { ...period, entries, divisor, amount, colours, missed: scale === "Days" && Boolean(observed[0]?.missed),
      taken: observed.filter(day => day.taken).length, observed: observed.length, unknown: observed.some(day => day.unknown) };
  }), [dates, days, scale, caffeine, palette, baseline]);
  const selected = buckets[Math.min(index ?? buckets.length - 1, buckets.length - 1)];
  const width = scale === "Days" ? 16 : scale === "Weeks" ? 30 : 58;
  const max = Math.max(caffeine ? 450 : 1, ...buckets.map(bucket => bucket.amount));
  useLayoutEffect(() => { if (strip.current) strip.current.scrollLeft = strip.current.scrollWidth; }, [scale, buckets.length, days]);
  return <section className="card" aria-label="Intake history">
    <h2>History <span className="seg" role="group" aria-label="History scale" style={{ width: 190 }}>
      {scales.map(value => <button key={value} type="button" aria-pressed={(pending ?? scale) === value} onClick={() => {
        window.clearTimeout(timer.current);
        if (value === scale) { setPending(null); return; }
        const advance = () => { setScale(value); setPending(null); setIndex(null); };
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) advance();
        else { setPending(value); timer.current = window.setTimeout(advance, 220); }
      }}>{value}</button>)}
    </span></h2>
    {selected ? <>
      <div className="scap"><div><b>{selected.missed ? "Missed" : !caffeine && !selected.observed ? "–" :
        `${mg(selected.amount)}${scale === "Days" ? "" : "/day"}`}</b><small>{selected.title}</small></div>
        <span className="r">{selected.unknown ? "Partial amounts" : caffeine ? `${selected.entries.length} drinks` : selected.observed ? `${selected.taken} of ${selected.observed} taken` : ""}</span></div>
      <div className={`sbox${pending ? " changing" : ""}`}>
        <div className="strack" ref={strip} onScroll={event => setIndex(Math.max(0, Math.round(event.currentTarget.scrollLeft / width)))}>
          <div className="sbars" style={{ "--bucket": `${width}px` } as CSSProperties}>
            {buckets.map(bucket => <button key={scale + bucket.date} type="button"
              className={`col${bucket === selected ? " on" : ""}${bucket.missed ? " mis" : !bucket.amount ? " empty" : ""}`}
              aria-pressed={bucket === selected} aria-label={`${bucket.title}, ${bucket.missed ? "missed" : mg(bucket.amount)}`}
              onClick={() => open({ title: bucket.title, entries: bucket.entries, divisor: bucket.divisor })}>
              <span className="stack">{[...bucket.colours].map(([colour, amount]) => <i key={colour} style={{ height: 150 * amount / max, background: colour }} />)}</span>
              <span className="sl">{scale === "Months" ? dateLabel(bucket.date, { month: "short" }) :
                scale === "Weeks" ? dateLabel(bucket.date, { month: "short", day: "numeric" }) :
                bucket.date.endsWith("-01") ? dateLabel(bucket.date, { month: "short" }) : Number(bucket.date.slice(-2)) % 7 === 0 ? Number(bucket.date.slice(-2)) : ""}</span>
            </button>)}
          </div>
        </div>
        {caffeine ? <div className="guide" style={{ bottom: 22 + 150 * intakeGuide / max }}><span>400 mg</span></div> : null}
      </div>
      <p className="hint">Scroll to scrub · oldest on the left · tap a bar for its receipt</p>
    </> : <p className="hint">Nothing logged.</p>}
  </section>;
}

function IntakeDial({ entries, caffeine, palette, baseline, first, last, openDay }: {
  entries: IntakePoint[]; caffeine: boolean; palette: Palette; baseline: number;
  first: number | undefined; last: number | undefined; openDay: (date: string) => void;
}) {
  const times = entries.map(entry => minuteOf(entry.timestamp)).sort((a, b) => a - b);
  const start = caffeine ? first : times[Math.floor(.1 * (times.length - 1))];
  const end = caffeine ? last : times[Math.floor(.9 * (times.length - 1))];
  return <>
    <h2>Day dial <small>tap a dot</small></h2>
    <div className="dialw">
      <svg className="dial" viewBox="0 0 320 320" aria-label="Intake timing by local time">
        <circle className="trk" cx="160" cy="160" r="112" strokeWidth="22" />
        {[0, 6, 12, 18].map(hour => {
          const [x, y] = polar(136, hour * 60);
          return <text className="lbl" key={hour} x={x} y={y + 3.5} textAnchor="middle">{String(hour).padStart(2, "0")}</text>;
        })}
        {Array.from({ length: 24 }, (_, hour) => {
          const [x1, y1] = polar(96, hour * 60), [x2, y2] = polar(100, hour * 60);
          return <line key={hour} x1={x1} x2={x2} y1={y1} y2={y2} stroke="var(--line)" strokeWidth="1.2" />;
        })}
        {start !== undefined && end !== undefined && end > start ? <path className="grow" pathLength="1" strokeDasharray="1"
          d={`M${polar(112, start).join(" ")} A112 112 0 ${end - start > 720 ? 1 : 0} 1 ${polar(112, end).join(" ")}`}
          stroke={caffeine ? brown[3] : palette[0]} strokeWidth="22" strokeLinecap="round" fill="none" opacity=".35" /> : null}
        {entries.map((entry, index) => {
          const [x, y] = polar(112 + ((index * 29) % 15 - 7), minuteOf(entry.timestamp));
          const high = (entry.mg ?? 0) > baseline;
          return <circle className="dotp" key={entry.id} cx={x} cy={y} r={caffeine ? Math.min(14, 3 + (entry.mg ?? 0) / 60) : high ? 7 : 5}
            fill={caffeine ? drinkTypes[caffeineType(entry.name)][1] : palette[high ? 1 : 0]} stroke="var(--card)" strokeWidth="1.5"
            style={{ animationDelay: `${index % 40 * 10}ms` }} role="button" tabIndex={0}
            aria-label={`${entry.name}, ${dateText(entry.date)} at ${clockText(minuteOf(entry.timestamp))}`}
            onClick={() => openDay(entry.date)} onKeyDown={event => activate(event, () => openDay(entry.date))} />;
        })}
      </svg>
      <div className="dc"><div><b>{clockText(caffeine ? first : average(times))}</b><small>{!times.length ? "No logged times" :
        caffeine ? <>first, usually<br />last around {clockText(last)}</> : <>usual time<br />most days within the band</>}</small></div></div>
    </div>
  </>;
}

function IntakeTrend({ dates, selectedMonth, days, caffeine, palette, baseline, openDay }: {
  dates: string[]; selectedMonth: string; days: Map<string, IntakeDay>; caffeine: boolean; palette: Palette;
  baseline: number; openDay: (date: string) => void;
}) {
  const values = dates.map(date => days.get(date));
  const running = values.map((_, index) => {
    const window = values.slice(Math.max(0, index - (caffeine ? 6 : 13)), index + 1);
    return caffeine ? average(window.map(day => day?.total ?? 0)) :
      average(window.flatMap(day => day ? [Number(day.taken)] : []));
  });
  const max = caffeine ? Math.max(450, ...values.map(day => day?.total ?? 0)) : 1;
  const x = (index: number) => 8 + 304 * index / Math.max(1, dates.length - 1);
  const y = (value: number) => caffeine ? 142 - value / max * 134 : 126 - value * 110;
  const guide = y(caffeine ? intakeGuide : 1);
  const points = running.flatMap((value, index) => value === undefined ? [] : [`${x(index)} ${y(value)}`]);
  const indexes = dates.flatMap((date, index) => date.startsWith(selectedMonth.slice(0, 7)) ? [index] : []);
  const last = running.at(-1);
  return <>
    <h2>Trend <small>{dateLabel(selectedMonth, { month: "short" })} shaded</small></h2>
    <svg viewBox="0 0 320 150" className="block w-full" aria-label={caffeine ? "7-day caffeine trend" : "2-week dose trend"}>
      {indexes.length ? <rect x={x(indexes[0])} width={Math.max(2, x(indexes.at(-1)!) - x(indexes[0]))} height="150" rx="8" fill="var(--soft)" /> : null}
      <line x1="0" x2="320" y1={guide} y2={guide} stroke="var(--mute)" strokeDasharray="4 4" opacity=".4" />
      {caffeine ? <text x="316" y={guide - 5} textAnchor="end" fontSize="10" fill="var(--mute)">400 mg</text> : null}
      {points.length ? <path className="grow" pathLength="1" strokeDasharray="1" d={"M" + points.join(" L")} fill="none"
        stroke={caffeine ? brown[4] : palette[0]} strokeWidth="2.5" strokeLinejoin="round" /> : null}
      {values.map((day, index) => {
        if (!day) return null;
        const pos = x(index), high = day.total > baseline;
        return <g key={day.date} role="button" tabIndex={0} aria-label={dateText(day.date)}
          onClick={() => openDay(day.date)} onKeyDown={event => activate(event, () => openDay(day.date))}>
          {caffeine ? <circle cx={pos} cy={y(day.total)} r="2.1" fill={brown[2]} /> :
            <rect x={pos - 1} y={138} width="2.2" height={day.missed ? 3 : high ? 10 : 6} rx="1" fill={day.missed ? "var(--mute)" : palette[high ? 1 : 0]} />}
        </g>;
      })}
    </svg>
    <p className="hint">{last === undefined ? "No records yet." : caffeine ? <>7-day average now <b>{Math.round(last)} mg</b> a day</> :
      <>Taken <b>{Math.round(last * 100)}%</b> of recorded days over the last 2 weeks · ticks show logged doses</>}</p>
  </>;
}

export function IntakeTracker({ caffeine, entries, today, log, edit }: {
  caffeine: boolean; entries: IntakePoint[]; today: string; log: (medicine?: string) => void; edit: (id: string) => void;
}) {
  const [view, setView] = useState<typeof views[number][0]>("Calendar");
  const [month, setMonth] = useState(() => firstOfMonth(today));
  const [selected, setSelected] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const medicines = useMemo(() => [...new Set(entries.map(entry => entry.name))].sort(), [entries]);
  const medicine = selected && medicines.includes(selected) ? selected : medicines[0];
  const palette = medColours[Math.max(0, medicines.indexOf(medicine)) % medColours.length];
  const days = useMemo(() => intakeDays(caffeine ? entries : entries.filter(entry => entry.name === medicine)), [caffeine, entries, medicine]);
  const calendar = intakeDates(month, shiftDay(shiftMonth(month, 1), -1));
  const monthDays = calendar.flatMap(date => days.get(date) ?? []);
  const elapsed = calendar.filter(date => date <= today);
  const monthEntries = monthDays.flatMap(day => day.entries.filter(entry => !entry.missed));
  const firstEntry = average(monthDays.flatMap(day => day.taken ? [minuteOf(day.entries.find(entry => !entry.missed)!.timestamp)] : []));
  const lastEntry = average(monthDays.flatMap(day => day.taken ? [minuteOf(day.entries.filter(entry => !entry.missed).at(-1)!.timestamp)] : []));
  const actualDoses = [...new Set(monthDays.filter(day => day.taken && !day.unknown).map(day => day.total))].sort((a, b) => a - b);
  const baseline = actualDoses[0] ?? 0;
  const taken = monthDays.filter(day => day.taken);
  const total = monthDays.reduce((sum, day) => sum + day.total, 0);
  const start = [...days.keys()].sort()[0];
  const chartDates = useMemo(() => start ? intakeDates(start, today) : [], [start, today]);
  const openDay = (date: string) => setReceipt({
    title: dateLabel(date, { weekday: "long", day: "numeric", month: "long" }),
    entries: days.get(date)?.entries ?? [], divisor: 1,
  });
  const stage = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = stage.current, inner = pane.current;
    if (!outer || !inner) return;
    const size = () => { outer.style.height = `${inner.offsetHeight}px`; };
    size();
    const observer = new ResizeObserver(size);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);
  const doseGroups = [...actualDoses.map(dose => ({ title: mg(dose), colour: palette[dose > baseline ? 1 : 0], days: taken.filter(day => !day.unknown && day.total === dose) })),
    { title: "Missed", colour: "var(--mute)", days: monthDays.filter(day => day.missed) }];
  const drinkGroups = Object.entries(drinkTypes).map(([key, [title, colour, Icon]]) => {
    const matches = monthEntries.filter(entry => caffeineType(entry.name) === key);
    return { title, colour, Icon, entries: matches, amount: matches.reduce((sum, entry) => sum + (entry.mg ?? 0), 0) };
  }).filter(group => group.entries.length).sort((a, b) => b.amount - a.amount);
  const popular = [...new Set(monthEntries.map(entry => entry.name))].map(name => ({ name, count: monthEntries.filter(entry => entry.name === name).length }))
    .sort((a, b) => b.count - a.count)[0];
  const knownDose = taken.filter(day => !day.unknown);
  const stats = caffeine ? [
    [Number.isFinite(total) && elapsed.length ? mg(total / elapsed.length) : "–", "avg a day"],
    [mg(Math.max(0, ...monthDays.map(day => day.total))), "highest day"],
    [monthDays.filter(day => day.total > intakeGuide).length, "days over 400"],
    [clockText(firstEntry), "usual first"],
  ] : [
    [monthDays.length ? `${Math.round(taken.length / monthDays.length * 100)}%` : "–", "taken"],
    [`${taken.length}/${monthDays.length}`, "days recorded"],
    [clockText(average(monthEntries.map(entry => minuteOf(entry.timestamp)))), "usual time"],
    [knownDose.length ? mg(average(knownDose.map(day => day.total))!) : "–", "avg dose"],
  ];

  return <div data-intake-tracker aria-label={caffeine ? "Caffeine overview" : "Meds overview"}>
    <div className="mnav">
      <button type="button" aria-label="Previous month" disabled={!start || month <= firstOfMonth(start)} onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={18} /></button>
      <b>{monthText(month)}</b>
      <button type="button" aria-label="Next month" disabled={month >= firstOfMonth(today)} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={18} /></button>
    </div>
    {!caffeine ? <div className="medicine-chips" role="group" aria-label="Medicines">
      {medicines.map((name, index) => <button key={name} type="button" className="chip" aria-pressed={medicine === name} onClick={() => setSelected(name)}>
        <i style={{ background: medColours[index % medColours.length][0] }} />{name}</button>)}
      <button type="button" className="chip" onClick={() => log(medicine)}><Plus size={14} aria-hidden />Log dose</button>
    </div> : null}
    <section className="qs" aria-label="Intake summary">{stats.map(([value, label]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}</section>
    <div className="pills" role="group" aria-label="Intake views">{views.map(([name, Icon]) => <button key={name} type="button"
      aria-pressed={view === name} onClick={() => setView(name)}><Icon aria-hidden />{name === "Breakdown" ? caffeine ? "Types" : "Doses" : name}</button>)}</div>
    <div className="stage" ref={stage}><div ref={pane}>
      <section className="card enter" key={`${view}:${month}:${medicine}`} aria-label={view}>
        {view === "Calendar" ? <>
          <h2>{caffeine ? "Caffeine per day" : medicine ?? "Meds"} <small>tap a day</small></h2>
          <div className="cal">
            {["M","T","W","T","F","S","S"].map((label, index) => <span className="wd" key={index}>{label}</span>)}
            {Array.from({ length: weekday(month) }, (_, index) => <span key={index} aria-hidden />)}
            {calendar.map((date, index) => {
              const day = days.get(date);
              const dose = day?.total ?? 0;
              const level = Math.min(5, Math.floor(dose / 420 * 6));
              const future = date > today;
              const shade = dose > 0 ? caffeine ? brown[level] : palette[dose > baseline ? 1 : 0] : undefined;
              return <button key={date} type="button" disabled={future} className={`cell ${future ? "fut" : day?.missed ? "miss" : shade ? "" : "none"}`}
                aria-label={`${dateText(date)}${day?.missed ? ", missed" : dose > 0 ? `, ${mg(dose)}` : ""}`}
                onClick={() => openDay(date)} style={{ animationDelay: `${index * 12}ms`, backgroundColor: future ? undefined : shade,
                  color: !future && shade ? caffeine && level < 3 ? "#394151" : "#fff" : undefined }}>
                {Number(date.slice(-2))}
                {!future && caffeine && dose > intakeGuide ? <span className="dot" aria-label="Over 400 mg" /> : null}
              </button>;
            })}
          </div>
          <div className="legend">{caffeine ? <><span>0</span>{brown.map(colour => <i key={colour} style={{ background: colour }} />)}<span>400+ mg</span></> :
            <>{actualDoses.length ? <><i style={{ background: palette[0] }} /><span>{mg(baseline)}</span>
              {actualDoses.length > 1 ? <><i style={{ background: palette[1] }} /><span>{actualDoses.length === 2 ? mg(actualDoses[1]) : "Higher dose"}</span></> : null}</> : null}
              <i className="cell miss" /><span>missed</span></>}</div>
        </> : null}
        {view === "Day dial" ? <IntakeDial entries={monthEntries} caffeine={caffeine} palette={palette} baseline={baseline}
          first={firstEntry} last={lastEntry} openDay={openDay} /> : null}
        {view === "Trend" ? <IntakeTrend dates={chartDates} selectedMonth={month} days={days} caffeine={caffeine} palette={palette} baseline={baseline} openDay={openDay} /> : null}
        {view === "Breakdown" ? <>
          <h2>{caffeine ? "What you drink" : "Doses"} <small>{caffeine ? "tap for list" : "tap for days"}</small></h2>
          {caffeine ? <>{drinkGroups.map(group => <button className="row" type="button" key={group.title}
            onClick={() => setReceipt({ title: group.title, entries: group.entries, divisor: Math.max(1, new Set(group.entries.map(entry => entry.date)).size), label: monthText(month) })}>
            <span className="ico" style={{ background: group.colour }}><group.Icon aria-hidden /></span>
            <span><b>{group.title}</b><span className="bar block"><i style={{ width: `${100 * group.amount / Math.max(1, drinkGroups[0].amount)}%`, background: group.colour }} /></span></span>
            <em><strong>{total ? Math.round(group.amount / total * 100) : 0}%</strong>{group.entries.length} × · {mg(group.amount / group.entries.length)}</em>
          </button>)}{popular ? <p className="hint">Most often: <b>{popular.name}</b>, {popular.count} times</p> : <p className="hint">No caffeine logged.</p>}</> :
            doseGroups.map(group => <button type="button" className="row" key={group.title} onClick={() => setReceipt({
              title: group.title, entries: group.days.flatMap(day => day.entries), divisor: 1, label: `${medicine ?? "Meds"} · ${monthText(month)}`,
            })}>
              <span className="ico" style={{ background: group.colour }}><Pill aria-hidden /></span>
              <span><b>{group.title}</b><span className="bar block"><i style={{ width: `${100 * group.days.length / Math.max(1, ...doseGroups.map(item => item.days.length))}%`, background: group.colour }} /></span></span>
              <em><strong>{group.days.length}</strong>days</em>
            </button>)}
        </> : null}
      </section>
    </div></div>
    <IntakeHistory key={medicine ?? "caffeine"} dates={chartDates} days={days} caffeine={caffeine} palette={palette} baseline={baseline} open={setReceipt} />
    <IntakeReceipt receipt={receipt} caffeine={caffeine} close={() => setReceipt(null)} edit={edit} />
  </div>;
}
