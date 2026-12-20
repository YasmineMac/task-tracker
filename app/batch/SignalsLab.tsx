"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useChartTransition } from "./useChartTransition";
import { localSignalDate, relativeDay } from "../signals/stateMap";
import { INDICATORS, matrixColour, moodPhrase } from "../signals/feelingsModel";
import type { RhythmDay, SignalMark } from "../signals/patternTimeline";
import "../signals/signals2.css";

const hour = (time: number) => { const date = new Date(time); return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600; };
const clock = (time: number) => new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset" });
const label = (date: string) => new Date(date + "T12:00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
const card = "signals-surface grid min-w-0 gap-3 rounded-[20px] bg-white p-3";
function observed(mark: SignalMark) { return mark.kind === "observation"; }
function hasPosition(mark: SignalMark) { return typeof mark.v === "number" && typeof mark.a === "number"; }
function title(mark: SignalMark) { return `${clock(mark.time)} · ${mark.label}`; }

export function SignalsLab({ today, signalsState, workState, dayFor, recordedDays, estimate, eventModel }: {
  today: string; signalsState: "ready" | "loading" | "unavailable"; workState: "loading" | "ready" | "cached" | "unavailable"; recordedDays: string[];
  dayFor: (date: string) => RhythmDay; estimate?: (kind: "vyvanse" | "caffeine", time: number) => number;
  eventModel?: (id: string, time: number) => number | null;
}) {
  const [view, setView] = useState("Focus"), [date, setDate] = useState(today), [hours, setHours] = useState(4), [lens, setLens] = useState(9);
  const [range, setRange] = useState(14), [layers, setLayers] = useState(["Inputs", "Feelings", "Body indicators"]);
  const [weeks, setWeeks] = useState(2), [weekday, setWeekday] = useState<number | null>(null), [outcome, setOutcome] = useState("headache"), [condition, setCondition] = useState("late_coffee"), [anchor, setAnchor] = useState("vyvanse");
  const [displayHours, setDisplayHours] = useState(hours);
  const previousHours = useRef(hours);
  useEffect(() => {
    const from = previousHours.current, began = performance.now(); let frame = 0;
    const tick = (now: number) => { const p = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : Math.min(1, (now - began) / 420), eased = p * p * (3 - 2 * p); const value = from + (hours - from) * eased; previousHours.current = value; setDisplayHours(value); if (p < 1) frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [hours]);
  const patternRef = useChartTransition<HTMLDivElement>(`${view}:${outcome}:${condition}`, "pattern-days", 550);
  const dates = useMemo(() => Array.from({ length: 35 }, (_, i) => relativeDay(today, -i)), [today]);
  const selected = date || today, marks = dayFor(selected).marks, feelings = marks.filter(observed), intakes = marks.filter(mark => !observed(mark));
  const localHour = (value: number) => { const time = new Date(selected + "T00:00:00"); time.setMinutes(Math.round(value * 60)); return +time; };
  const from = localHour(lens), to = localHour(lens + displayHours);
  const inWindow = marks.filter(mark => mark.time >= from && mark.time <= to);
  const labelLanes: number[] = [], labelLayout = new Map<string, { left: number; lane: number }>();
  for (const mark of inWindow.filter(observed).sort((a,b) => a.time-b.time)) {
    const width = Math.min(150, mark.label.length * 6 + 4), left = Math.max(2, Math.min(318-width, (mark.time-from)/(to-from)*304-2));
    let lane = labelLanes.findIndex(right => right + 6 < left); if (lane < 0) lane = labelLanes.length;
    labelLanes[lane] = left + width; labelLayout.set(mark.id, { left, lane });
  }
  const detailHeight = Math.max(210, 165 + labelLanes.length * 16);
  const hits = (mark: SignalMark) => outcome === "pleasant" ? hasPosition(mark) && mark.v! > .35 : outcome === "activation" ? hasPosition(mark) && mark.a! > .45 : mark.indicators?.includes(outcome) ?? false;
  const coffee = (mark: SignalMark) => mark.group === "caffeine", vyvanse = (mark: SignalMark) => mark.group === "vyvanse";
  const comparisons = dates.map(date => {
    const all = dayFor(date).marks, reports = all.filter(observed), inputs = all.filter(mark => !observed(mark));
    const yes = condition === "late_coffee" ? inputs.some(mark => coffee(mark) && hour(mark.time) >= 14) : condition === "vyvanse" ? inputs.some(vyvanse) : condition === "late_vyvanse" ? inputs.some(mark => vyvanse(mark) && hour(mark.time) > 9.5) : condition === "many_coffees" ? inputs.filter(coffee).length >= 3 : dayFor(relativeDay(date, -1)).marks.some(mark => mark.group === "alcohol");
    return { date, yes, known: reports.length > 0, outcome: reports.some(hits) };
  });
  const compare = (yes: boolean) => { const group = comparisons.filter(day => day.known && day.yes === yes); return { n: group.length, percentage: group.length ? Math.round(group.filter(day => day.outcome).length / group.length * 100) : null }; };
  const yes = compare(true), no = compare(false);
  const anchorOf = (all: SignalMark[]) => { const matches = all.filter(mark => !observed(mark) && (anchor === "vyvanse" ? vyvanse(mark) : anchor === "drink" ? mark.group === "alcohol" : coffee(mark))).sort((a, b) => a.time - b.time); return anchor === "last_coffee" ? matches.at(-1) : matches[0]; };
  const chooseDay = (value: string) => { setDate(value); setView("Focus"); };
  return <section aria-label="Signals Lab" className="signals-two mt-4 grid min-w-0 gap-4">
    <div className="grid grid-cols-4 border-b border-slate-200/70" aria-label="Lab views">{["Focus", "Rhythm", "Weekly", "Patterns"].map(name => <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)} className={`min-h-11 border-b-2 text-xs font-medium motion-safe:transition-colors ${view === name ? "border-[#10464b] text-[#10464b]" : "border-transparent text-slate-500"}`}>{name}</button>)}</div>
    {signalsState !== "ready" ? <p role="status" className="text-sm text-slate-600">{signalsState === "loading" ? "Loading Signals…" : "Signals unavailable. No missing records are inferred."}</p> : null}
    <div key={view} className="signals-enter min-w-0">
    {view === "Focus" ? <section aria-label="Focus Lens" className={card}>
      <div className="flex gap-1 overflow-x-auto">{dates.slice(0, 10).map(day => <button key={day} type="button" aria-pressed={selected === day} onClick={() => setDate(day)} className={`min-h-11 shrink-0 rounded-full px-3 text-xs ${selected === day ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{label(day)}</button>)}</div>
      <div className="flex gap-1" aria-label="Lens window">{[2, 4, 6, 10].map(value => <button key={value} type="button" aria-pressed={hours === value} onClick={() => { setHours(value); setLens(current => Math.min(current, 24 - value)); }} className={`min-h-11 rounded-full px-4 text-sm ${hours === value ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{value}h</button>)}</div>
      <div className="flex justify-between text-xs text-slate-600"><span>05:00</span><span>24:00</span></div>
      <div className="relative h-14 touch-pan-y rounded-2xl bg-slate-50" aria-label="Drag Focus Lens" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); const box = event.currentTarget.getBoundingClientRect(); setLens(Math.max(5, Math.min(24 - hours, 5 + (event.clientX - box.left) / box.width * 19 - hours / 2))); }} onPointerMove={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const box = event.currentTarget.getBoundingClientRect(); setLens(Math.max(5, Math.min(24 - hours, 5 + (event.clientX - box.left) / box.width * 19 - hours / 2))); }}>
        {marks.filter(mark => hour(mark.time) >= 5).map(mark => <span key={mark.id} title={title(mark)} className="absolute top-6 size-2 rounded-full" style={{ left: `${(hour(mark.time) - 5) / 19 * 100}%`, backgroundColor: mark.colour }} />)}
        <span className="pointer-events-none absolute inset-y-0 left-0 rounded-l-2xl bg-slate-900/5" style={{ width: `${(lens - 5) / 19 * 100}%` }} /><span className="pointer-events-none absolute inset-y-0 right-0 rounded-r-2xl bg-slate-900/5" style={{ width: `${(24 - lens - hours) / 19 * 100}%` }} />
        <span className="pointer-events-none absolute inset-y-0 rounded-xl border border-slate-500" style={{ left: `${(lens - 5) / 19 * 100}%`, width: `${hours / 19 * 100}%` }} />
      </div>
      <input type="range" min={5} max={24 - hours} step={.05} value={lens} onChange={event => setLens(Number(event.target.value))} aria-label="Focus Lens start hour" className="sr-only focus:not-sr-only focus:w-full" />
      <div className="relative min-h-60 overflow-hidden rounded-xl border-y border-slate-100">
        {(() => { const reports = inWindow.filter(observed).sort((a, b) => a.time - b.time); const edges = [from, ...reports.map(mark => mark.time), to]; return edges.slice(1).flatMap((time, i) => time - edges[i] > 1.5 * 3600000 ? [<div key={i} className="signals-hatch absolute bottom-0 top-12" title="No Feelings logged in this interval" style={{ left: `${(edges[i] - from) / (to - from) * 100}%`, width: `${(time - edges[i]) / (to - from) * 100}%` }} />] : []); })()}
        <svg viewBox={`0 0 320 ${detailHeight}`} className="relative w-full" aria-label="Focus Lens detail">
          {["vyvanse", "caffeine"].map(kind => { if (!estimate) return null; const points = Array.from({ length: 121 }, (_, i) => ({ time: from + (to - from) * i / 120, value: estimate(kind as "vyvanse" | "caffeine", from + (to - from) * i / 120) })); const max = Math.max(1, ...points.map(point => point.value)); return <path key={kind} d={points.map((point, i) => `${i ? "L" : "M"}${i / 120 * 320},${85 - point.value / max * 40}`).join(" ")} fill="none" stroke={kind === "vyvanse" ? "#5FA9FF" : "#FCB100"} strokeDasharray="4 3" opacity=".6" />; })}
          <text x="4" y="47" fontSize="10" fill="#5B6678">≈ Estimated</text>
          {inWindow.map(mark => { const x = (mark.time - from) / (to - from) * 304 + 8, layout = labelLayout.get(mark.id); return <g key={mark.id}><circle cx={x} cy={observed(mark) ? 124 : 22} r="4" fill={mark.colour}><title>{title(mark)}</title></circle>{layout ? <text x={layout.left} y={142 + layout.lane * 16} fontSize="9" fill="#0F1B2D">{mark.label.slice(0, 25)}</text> : null}{mark.indicators?.map((id, j) => <circle key={id} cx={Math.max(5, Math.min(310, x + j * 7))} cy={detailHeight-8} r="2.5" fill={INDICATORS.find(item => item.id === id)?.colour} />)}</g>; })}
        </svg>
      </div>
      <div className="flex justify-between text-xs tabular-nums text-slate-600"><span>{clock(from)}</span><span>{clock(to)}</span></div>
      <ol className="divide-y divide-slate-100 text-sm">{inWindow.map(mark => <li key={mark.id} className="flex items-baseline justify-between gap-2 py-3"><span>{mark.label}</span><time className="shrink-0 text-xs tabular-nums text-slate-600">{clock(mark.time)}</time></li>)}</ol>
      {!inWindow.length ? <p className="text-sm text-slate-600">No records in this window.</p> : null}
    </section> : view === "Rhythm" ? <section aria-label="Daily Rhythm" className={card}>
      <div className="flex gap-1">{[7, 14, 28].map(value => <button key={value} type="button" aria-pressed={range === value} onClick={() => setRange(value)} className={`min-h-11 rounded-full px-4 text-sm ${range === value ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{value} days</button>)}</div>
      <div className="flex flex-wrap gap-1">{["Inputs", "Feelings", "Body indicators"].map(name => <button key={name} type="button" aria-pressed={layers.includes(name)} onClick={() => setLayers(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name])} className={`min-h-11 rounded-full px-3 text-xs ${layers.includes(name) ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{name}</button>)}</div>
      <div className="ml-16 flex justify-between text-xs text-slate-600"><span>00:00</span><span>12:00</span><span>24:00</span></div>
      <div>{dates.slice(0, range).map(date => { const all = dayFor(date).marks; return <button key={date} type="button" onClick={() => chooseDay(date)} className="grid min-h-11 w-full grid-cols-[60px_minmax(0,1fr)] items-center gap-1 text-left"><span className="text-[11px] text-slate-600">{label(date)}</span><span className={`relative h-9 rounded ${all.some(observed) ? "bg-slate-50" : "signals-hatch"}`}>
        {all.filter(mark => layers.includes(observed(mark) ? "Feelings" : "Inputs")).map(mark => <span key={mark.id} title={title(mark)} className={`absolute top-3 ${observed(mark) ? "size-2.5 rounded-full" : "h-3 w-0.5"} ${mark.indicators?.length && layers.includes("Body indicators") ? "outline outline-1 outline-dashed outline-slate-700 outline-offset-2" : ""}`} style={{ left: `clamp(2px,${hour(mark.time) / 24 * 100}%,calc(100% - 10px))`, backgroundColor: mark.colour }} />)}
      </span></button>; })}</div>
      <div className="flex h-16 items-end gap-1" aria-label="Hourly reported state">{Array.from({ length: 24 }, (_, h) => { const reports = dates.slice(0, range).flatMap(day => dayFor(day).marks.filter(mark => observed(mark) && hasPosition(mark) && Math.floor(hour(mark.time)) === h)); const colour = reports.length ? matrixColour(reports.reduce((sum, mark) => sum + mark.v!, 0) / reports.length, reports.reduce((sum, mark) => sum + mark.a!, 0) / reports.length) : "transparent"; return <span key={h} title={`${h}:00 · ${reports.length} reports`} className={`min-w-0 flex-1 rounded-sm ${reports.length ? "" : "border border-dashed border-slate-400"}`} style={{ height: reports.length ? `${Math.min(100, 15 + reports.length * 12)}%` : "20%", backgroundColor: colour }} />; })}</div>
    </section> : view === "Weekly" ? <section aria-label="Weekly Signature" className={card}>
      <div className="flex gap-1">{[2, 4].map(value => <button key={value} type="button" aria-pressed={weeks === value} onClick={() => setWeeks(value)} className={`min-h-11 rounded-full px-4 text-sm ${weeks === value ? "bg-slate-900 text-white" : "bg-slate-100"}`}>{value} weeks</button>)}</div>
      <div className="grid grid-cols-4 gap-2">{Array.from({ length: 7 }, (_, index) => <button key={index} type="button" aria-pressed={weekday === index} onClick={() => setWeekday(index)} className="min-h-24 rounded-2xl bg-slate-50 p-1"><span className="text-xs">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}</span><ClockGlyph index={index} dates={dates.slice(0, weeks * 7)} dayFor={dayFor} /></button>)}</div>
      {weekday !== null ? <div><ClockGlyph index={weekday} dates={dates.slice(0, weeks * 7)} dayFor={dayFor} large /><p className="text-sm text-slate-600">{dates.slice(0, weeks * 7).filter(date => (new Date(date + "T12:00:00").getDay() + 6) % 7 === weekday).length} days included</p><div className="mt-3 flex flex-wrap gap-2">{INDICATORS.map(item => ({ ...item, count: dates.slice(0, weeks * 7).filter(date => (new Date(date + "T12:00:00").getDay() + 6) % 7 === weekday).flatMap(date => dayFor(date).marks).filter(mark => mark.indicators?.includes(item.id)).length })).filter(item => item.count > 0).sort((a, b) => b.count - a.count).slice(0, 3).map(item => <span key={item.id} className="rounded-full px-3 py-2 text-xs text-[#0F1B2D]" style={{ backgroundColor: item.colour }}>{item.label} · {item.count}</span>)}</div></div> : null}
    </section> : <section aria-label="Pattern Lab" className={card}>
      <div className="grid grid-cols-2 gap-2"><label className="grid min-w-0 gap-1 text-xs">Outcome<select value={outcome} onChange={event => setOutcome(event.target.value)} className="min-h-11 min-w-0 rounded-xl bg-slate-100 px-2 text-base">{INDICATORS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}<option value="pleasant">Pleasant mood</option><option value="activation">High activation</option></select></label>
      <label className="grid min-w-0 gap-1 text-xs">Condition<select value={condition} onChange={event => setCondition(event.target.value)} className="min-h-11 min-w-0 rounded-xl bg-slate-100 px-2 text-base">{[["late_coffee", "Coffee after 14:00"], ["vyvanse", "Took Vyvanse"], ["late_vyvanse", "Vyvanse after 09:30"], ["many_coffees", "3+ coffees"], ["prior_drink", "Drank the night before"]].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label></div>
      <div ref={patternRef}>{[true, false, null].map(group => <div key={String(group)} className="grid grid-cols-[55px_minmax(0,1fr)] items-center gap-2 text-xs"><span>{group === null ? "No logs" : group ? "Yes" : "No"}</span><div className="flex min-h-11 flex-wrap items-center gap-2">{comparisons.filter(day => group === null ? !day.known : day.known && day.yes === group).map(day => <button key={day.date} data-chart-motion-key={day.date} type="button" onClick={() => chooseDay(day.date)} title={`${label(day.date)} · ${day.known ? day.outcome ? "Outcome reported" : "Outcome not reported" : "No Feelings; excluded"}`} className="grid min-h-11 w-9 place-items-center"><span className={`size-3 rounded-full border ${!day.known ? "border-dashed border-slate-400" : day.outcome ? "border-slate-900 bg-slate-900" : "border-slate-700 bg-white"}`} /></button>)}</div></div>)}</div>
      <p className="text-lg font-semibold">{yes.percentage === null ? "—" : `${yes.percentage}%`} vs {no.percentage === null ? "—" : `${no.percentage}%`} of days</p><p className="text-xs text-slate-600">{yes.n < 8 || no.n < 8 ? "Small sample · " : ""}Association, not cause</p>
      <label className="grid gap-1 text-xs">Event-aligned view<select value={anchor} onChange={event => setAnchor(event.target.value)} className="min-h-11 rounded-xl bg-slate-100 px-2 text-base"><option value="vyvanse">After Vyvanse</option><option value="first_coffee">After first coffee</option><option value="last_coffee">After last coffee</option><option value="drink">After first drink</option></select></label>
      {anchor !== "drink" ? <p className="text-xs text-slate-600">≈ Model: dashed, one logged intake</p> : null}
      <div className="ml-16 flex justify-between text-xs text-slate-600"><span>−2h</span><span>0</span><span>+10h</span></div>
      {dates.slice(0, 21).map(date => { const all = dayFor(date).marks, at = anchorOf(all); const adjacent = [...dayFor(relativeDay(date, -1)).marks, ...all, ...dayFor(relativeDay(date, 1)).marks]; return <div key={date} className="grid min-h-8 grid-cols-[60px_minmax(0,1fr)] gap-1 text-[11px]"><span className="text-slate-600">{label(date)}</span><div className={`relative ${at ? "bg-slate-50" : "signals-hatch"}`}><span className="absolute inset-y-0 left-[16.666%] border-l border-slate-600" />{at && anchor !== "drink" && eventModel ? <EventModel id={at.id} time={at.time} evaluate={eventModel} /> : null}{at ? adjacent.filter(mark => observed(mark) && mark.time >= at.time - 2 * 3600000 && mark.time <= at.time + 10 * 3600000).map(mark => <span key={mark.id} title={title(mark)} className={`absolute top-2 size-2 rounded-full ${hits(mark) ? "outline outline-2 outline-slate-900 outline-offset-1" : ""}`} style={{ left: `${((mark.time - at.time) / 3600000 + 2) / 12 * 100}%`, backgroundColor: mark.colour }} />) : null}</div></div>; })}
    </section>}
    </div>
  </section>;
}

function ClockGlyph({ index, dates, dayFor, large = false }: { index: number; dates: string[]; dayFor: (date: string) => RhythmDay; large?: boolean }) {
  const marks = dates.filter(date => (new Date(date + "T12:00:00").getDay() + 6) % 7 === index).flatMap(date => dayFor(date).marks).filter(mark => !observed(mark) || hasPosition(mark));
  return <svg viewBox="0 0 120 120" className={large ? "mx-auto w-full max-w-[280px]" : "w-full"} aria-label="24-hour weekday signature">
    {[20, 35, 48].map(radius => <circle key={radius} cx="60" cy="60" r={radius} fill="none" stroke="#E3E7EE" />)}
    {large ? [[60, 8, "00"], [112, 63, "06"], [60, 117, "12"], [8, 63, "18"]].map(([x, y, text]) => <text key={text} x={x} y={y} fontSize="7" textAnchor="middle" fill="#5B6678">{text}</text>) : null}
    {marks.map(mark => { const angle = hour(mark.time) / 24 * Math.PI * 2 - Math.PI / 2, radius = observed(mark) ? 18 + ((mark.a ?? 0) + 1) / 2 * 26 : 48, x = 60 + Math.cos(angle) * radius, y = 60 + Math.sin(angle) * radius; return observed(mark) ? <circle key={mark.id} cx={x} cy={y} r="2.5" fill={mark.colour}><title>{title(mark)}</title></circle> : <line key={mark.id} x1={x} y1={y} x2={60 + Math.cos(angle) * 53} y2={60 + Math.sin(angle) * 53} stroke={mark.colour} strokeWidth="2"><title>{title(mark)}</title></line>; })}
  </svg>;
}

function EventModel({ id, time, evaluate }: { id: string; time: number; evaluate: (id: string, time: number) => number | null }) {
  const values = Array.from({ length: 61 }, (_, i) => evaluate(id, time + (i / 60 * 12 - 2) * 3600000));
  if (values.every(value => value === null)) return null;
  const maximum = Math.max(1, ...values.map(value => value ?? 0));
  return <svg viewBox="0 0 240 30" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden><path d={values.map((value, i) => `${i ? "L" : "M"}${i * 4},${27 - (value ?? 0) / maximum * 23}`).join(" ")} fill="none" stroke="#5B6678" opacity=".5" strokeDasharray="3 3" /></svg>;
}
