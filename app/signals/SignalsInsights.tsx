"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Brain, BriefcaseBusiness, ChartPie, ChevronLeft, ChevronRight, Clock, Coffee, Frown, Grid2X2, History, Pill, Sparkles, TrendingUp, Wine, X, Zap } from "lucide-react";
import { MobilePeriodSwipe } from "../appearance/MobilePeriodSwipe";
import { ReceiptDialog } from "../appearance/ReceiptDialog";
import { dateLabel, shiftDay } from "../signalEntryStore/alcoholOverviewModel";
import { caffeineType, clockText, intakeDates } from "../signalEntryStore/intakeTrackerModel";
import { compareInsightGroups, enoughDays, insightHours, insightMatrix, insightValue, layers, type InsightDay, type InsightLayer, type InsightMark, type InsightMeasure } from "./insightsModel";
import "./insights.css";

const palette = {
  work: ["Work", "#5FA9FF", BriefcaseBusiness], caf: ["Caffeine", "#B79470", Coffee], med: ["Meds", "#6AD922", Pill],
  alc: ["Alcohol", "#FB6A87", Wine], feel: ["Feelings", "#8293B9", Frown],
} as const;
const views = [["Day", Clock], ["Week", ChartPie], ["Stars", Sparkles], ["Matrix", Grid2X2], ["Wave", TrendingUp],
  ["Signature", Brain], ["Mosaic", Grid2X2], ["Hours", History], ["Streaks", Zap], ["Dots", TrendingUp]] as const;
const scales = { work: 8, caf: 3, med: 2, alc: 2, feel: 2 };
const short = (date: string) => dateLabel(date, { day: "numeric", month: "short" });
const full = (date: string) => dateLabel(date, { weekday: "long", day: "numeric", month: "long" });
const point = (cx: number, cy: number, radius: number, minutes: number) => {
  const angle = (minutes / 1440 - .25) * 2 * Math.PI;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)] as const;
};
const arc = (cx: number, cy: number, radius: number, start: number, end: number) =>
  `M${point(cx, cy, radius, start).join(" ")} A${radius} ${radius} 0 ${end - start > 720 ? 1 : 0} 1 ${point(cx, cy, radius, Math.min(start + 1439.99, end)).join(" ")}`;
const at = (mark: InsightMark) => mark.minute === undefined ? undefined : (mark.minute + (mark.end ?? mark.minute)) / 2;
const total = (days: InsightDay[], layer: InsightLayer) => days.reduce((sum, day) => sum + insightValue(day, layer), 0);
const duration = (hours: number) => {
  const minutes = Math.round(hours * 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}` : `${minutes}m`;
};
const isCoffee = (mark: InsightMark) => mark.layer === "caf" && caffeineType(mark.label) === "coffee";
const markerColour = (mark: InsightMark) => mark.layer === "med" && /vyvanse|lisdexamfetamine/i.test(mark.label) ? "#FCB100"
  : mark.layer === "feel" && /headache/i.test([mark.label,...(mark.indicators ?? [])].join(" ")) ? "#FD925E" : palette[mark.layer][1];
const text = (mark: InsightMark) => mark.layer === "work" ? duration((mark.amount ?? 0) / 60) : mark.detail;
const hasWord = (day: InsightDay, pattern: RegExp) => day.marks.some(mark => mark.layer === "feel" && pattern.test([mark.label, ...(mark.indicators ?? [])].join(" ")));

function keyboard(event: KeyboardEvent<SVGElement>, open: () => void) {
  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); }
}

function LayerChips({ keys, hidden, toggle }: { keys: InsightLayer[]; hidden: InsightLayer[]; toggle: (key: InsightLayer) => void }) {
  return <div className="lay" role="group" aria-label="Chart layers">{keys.map(key => {
    const [label, colour, Icon] = palette[key];
    return <button key={key} type="button" style={{ "--c": colour } as CSSProperties} aria-pressed={!hidden.includes(key)} onClick={() => toggle(key)}><Icon aria-hidden />{label}</button>;
  })}</div>;
}

function DayOrb({ day, keys, hidden, toggle, open, estimate, signalsReady }: {
  day: InsightDay; keys: InsightLayer[]; hidden: InsightLayer[]; toggle: (key: InsightLayer) => void;
  open: () => void; estimate: (time: number) => number; signalsReady: boolean;
}) {
  const [minute, setMinute] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useLayoutEffect(() => () => window.clearTimeout(timer.current), []);
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.x - bounds.width / 2, y = event.clientY - bounds.y - bounds.height / 2;
    const angle = (Math.atan2(y, x) + 2.5 * Math.PI) % (2 * Math.PI);
    setMinute(Math.round(angle / (2 * Math.PI) * 288) * 5 % 1440);
  };
  const endDrag = () => { timer.current = window.setTimeout(() => setMinute(null), 1600); };
  const radii = { work: 124, caf: 104, med: 88, alc: 72, feel: 146 };
  const nearby = minute === null ? [] : day.marks.filter(mark => !hidden.includes(mark.layer) && mark.minute !== undefined &&
    (mark.end !== undefined ? mark.minute <= minute && minute < mark.end : Math.abs(mark.minute - minute) < 25));
  const hourTime = new Date(day.date + "T00:00:00");
  if (minute !== null) hourTime.setHours(Math.floor(minute / 60), minute % 60);
  return <>
    <div className="dialw">
      <svg className="dial orb-ring" viewBox="-10 -10 340 340" role="slider" aria-label="Scrub time" aria-valuemin={0} aria-valuemax={1439}
        aria-valuenow={minute ?? 0} aria-valuetext={clockText(minute ?? undefined)} tabIndex={0} data-period-swipe-ignore
        onPointerDown={event => { window.clearTimeout(timer.current); event.currentTarget.setPointerCapture(event.pointerId); pick(event); }}
        onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event); }}
        onPointerUp={endDrag} onPointerCancel={endDrag}
        onKeyDown={event => {
          if (!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(event.key)) return;
          event.preventDefault();event.stopPropagation();
          setMinute(((minute ?? 0) + (["ArrowLeft","ArrowDown"].includes(event.key) ? 1435 : 5)) % 1440);
        }}>
        {[0,6,12,18].map(hour => {
          const [x,y] = point(160,160,151,hour*60);
          return <text key={hour} className="lbl" x={x} y={y+3} textAnchor="middle">{String(hour).padStart(2,"0")}</text>;
        })}
        {Array.from({length:24},(_,hour) => {
          const [x1,y1]=point(160,160,116,hour*60),[x2,y2]=point(160,160,120,hour*60);
          return <line key={hour} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--line)" />;
        })}
        {keys.filter(key => key !== "feel" && !hidden.includes(key)).map(key =>
          <circle key={key} cx="160" cy="160" r={radii[key]} fill="none" stroke="var(--soft)" strokeWidth={key === "work" ? 12 : key === "alc" ? 10 : 2} />)}
        {day.marks.map(mark => {
          if (mark.minute === undefined || hidden.includes(mark.layer)) return null;
          const r = radii[mark.layer], colour = markerColour(mark);
          if (mark.end !== undefined && mark.end > mark.minute) return <path key={mark.id} className="grow" d={arc(160,160,r,mark.minute,mark.end)}
            stroke={colour} strokeWidth={mark.layer === "work" ? 12 : 10} strokeLinecap="round" fill="none" pathLength="1" strokeDasharray="1" />;
          const [x,y] = point(160,160,r,mark.minute);
          return <circle key={mark.id} className="dotp" cx={x} cy={y} r={mark.layer === "feel" ? 4 : mark.layer === "caf" ? Math.min(13,4+(mark.amount ?? 0)/60) : 5.5}
            fill={mark.layer === "feel" ? "none" : colour} stroke={mark.layer === "feel" ? colour : "var(--card)"} strokeWidth="1.5" />;
        })}
        {minute !== null ? (() => {
          const [x,y] = point(160,160,124,minute), [ix,iy] = point(160,160,63,minute);
          return <g><line x1={ix} y1={iy} x2={x} y2={y} stroke="var(--ink)" opacity=".5" /><circle cx={x} cy={y} r="7" fill="var(--card)" stroke="var(--ink)" /></g>;
        })() : null}
      </svg>
      <button type="button" className="orb-centre" onClick={open} aria-label="Open day receipt">
        <span><b>{minute === null ? duration(insightValue(day,"work")) : clockText(minute)}</b>
          <small>{minute === null ? <>worked · {insightValue(day,"caf")} caffeine
              {keys.includes("alc") && !hidden.includes("alc") && insightValue(day,"alc") > 0 ? " · alcohol logged" : ""}
              {!hidden.includes("feel") && insightValue(day,"feel") > 0 ? <><br />{day.marks.filter(mark => mark.layer === "feel").map(mark => mark.label).join(", ")}</> : null}</> :
            <>{nearby.length ? nearby.map(mark => mark.label).join(", ") : "No entry at this time"}
              {signalsReady && !hidden.includes("caf") ? <><br />~{Math.round(estimate(+hourTime))} mg caffeine in system</> : null}</>}</small></span>
      </button>
    </div>
    <LayerChips keys={keys} hidden={hidden} toggle={toggle} />
  </>;
}

function InsightsMatrix({ days, measures }: { days: InsightDay[]; measures: InsightMeasure[] }) {
  const cells = insightMatrix(days,measures);
  const top = cells.filter(cell => cell.result && !cell.obvious && cell.strength !== 0)
    .sort((a,b) => Math.abs(b.strength) - Math.abs(a.strength)).slice(0,2);
  const [selected,setSelected] = useState<string | null>(null);
  const active = cells.find(cell => cell.key === selected);
  const sentence = !active?.result ? selected || !cells.some(cell => cell.result) ? enoughDays : "No difference in the eligible comparisons." : active.obvious ? "Link: coffee after 2pm is included in the daily coffee count."
    : active.strength === 0 ? `No difference in logged ${active.column.label.toLowerCase()} between these groups.`
    : `Link: ${active.row.condition ?? `On days with more ${active.row.label.toLowerCase()}`}, you tend to ${active.column.layer === "work"
      ? `work ${active.strength > 0 ? "more" : "less"}` : `record ${active.strength > 0 ? "more" : "less"} ${active.column.label.toLowerCase()}`}.`;
  return <>
    <h2>What moves together <small>tap a bubble</small></h2>
    <div className="mxw"><div className="mx2" style={{ gridTemplateColumns: `minmax(0,2fr) repeat(${measures.length-1},minmax(0,1fr))` }}>
      <span />
      {measures.slice(0,-1).map(measure => { const [,colour,Icon] = palette[measure.layer]; return <span key={measure.label} title={measure.label}
        className="mh" style={{ background:colour }}><Icon aria-label={measure.label} /></span>; })}
      {measures.slice(1).flatMap((measure,index) => {
        const [,colour,Icon] = palette[measure.layer], i = index + 1;
        return [<span key={measure.label} className="mrl"><i style={{color:colour}}><Icon aria-hidden /></i>{measure.label}</span>,
          ...measures.slice(0,-1).map((column,j) => {
            const key = i+":"+j;
            const cell = cells.find(value => value.key === key);
            if (!cell) return <span key={key} />;
            return <button key={key} type="button" className={`mc${cell.obvious ? " ob" : ""}${top.includes(cell) ? " hot" : ""}${active?.key === key ? " on" : ""}`}
              aria-label={`${measure.label} and ${column.label}${cell.result ? "" : ": " + enoughDays}`}
              aria-pressed={active?.key === key} onClick={() => setSelected(current => current === key ? null : key)}>
              {cell.result ? <i style={{"--z":`${Math.min(100,34+Math.abs(cell.strength)*100)}%`,background:cell.strength > 0 ? palette.alc[1] : palette.work[1]} as CSSProperties} /> : null}
            </button>;
          })];
      })}
    </div></div>
    {active ? <div className="tip" onKeyDown={event => { if (event.key === "Escape") setSelected(null); }}>
      <div aria-live="polite">{sentence}{active.result ? <small className="block">{active.result.n} and {active.result.m} recorded days</small> : null}</div>
      <button type="button" onClick={() => setSelected(null)}>Dismiss</button>
    </div> : null}
    <div className="mleg"><span><i style={{background:palette.alc[1]}} />rise together</span><span><i style={{background:palette.work[1]}} />opposite</span><span>bigger = stronger</span></div>
  </>;
}

function Signature({ week, usual, keys, observed }: {
  week: InsightDay[]; usual: InsightDay[]; keys: InsightLayer[]; observed: (day: InsightDay, layer: InsightLayer) => boolean;
}) {
  const [corner,setCorner] = useState<InsightLayer | null>(null);
  const vertices = keys.map((key,index) => {
    const link = compareInsightGroups(week.filter(day => observed(day,key)).map(day => insightValue(day,key)),
      usual.filter(day => observed(day,key)).map(day => insightValue(day,key)));
    const angle = index / keys.length * 1440;
    const ratio = link && link.second > 0 ? link.first / link.second : null;
    return { key, angle, link, ratio };
  });
  const picked = vertices.find(vertex => vertex.key === corner);
  const complete = vertices.every(vertex => vertex.ratio !== null);
  const poly = (ratio: number) => vertices.map(({angle}) => point(160,150,104*ratio,angle).join(",")).join(" ");
  return <>
    <svg className="dial" viewBox="0 0 320 300" aria-label="Week compared with usual">
      {[.5,1].map(ratio => <polygon key={ratio} points={poly(ratio)} fill="none" stroke="var(--line)" strokeDasharray={ratio === 1 ? "4 4" : undefined} />)}
      {complete ? <polygon className="poly" points={vertices.map(v => point(160,150,104*Math.min(1.25,v.ratio!),v.angle).join(",")).join(" ")}
        fill={palette.work[1]} fillOpacity=".18" stroke={palette.work[1]} strokeWidth="2.5" /> : null}
      {vertices.map(({key,angle,ratio}) => {
        const [x,y] = point(160,150,104*Math.min(1.25,ratio ?? 1),angle), [lx,ly] = point(160,150,130,angle);
        return <g key={key} role="button" tabIndex={0} aria-label={palette[key][0]} onClick={() => setCorner(key)}
          onKeyDown={event => keyboard(event, () => setCorner(key))}>
          <circle className="dotp" cx={x} cy={y} r="7" fill={ratio === null ? "var(--card)" : palette[key][1]} stroke={palette[key][1]} strokeWidth="2" />
          <text className="lbl" x={Math.max(26,Math.min(294,lx))} y={ly+3} textAnchor="middle">{palette[key][0]}</text>
        </g>;
      })}
    </svg>
    <p className="cap" aria-live="polite">{picked ? picked.ratio === null
      ? picked.link ? "The usual-week average is zero." : enoughDays
      : `Link: ${palette[picked.key][0]} averaged ${Math.round(picked.ratio*100)}% of the usual week (${picked.link!.n} and ${picked.link!.m} recorded days).`
      : complete ? "Dashed = your usual week. Tap a corner." : enoughDays}</p>
  </>;
}

export function SignalsInsights({ today, marks, alcohol, workReady, signalsReady, estimate }: {
  today: string; marks: InsightMark[]; alcohol: boolean; workReady: boolean; signalsReady: boolean; estimate: (time: number) => number;
}) {
  const [view,setView] = useState<typeof views[number][0]>("Day");
  const [dayOffset,setDayOffset] = useState(0);
  const [weekOffset,setWeekOffset] = useState(0);
  const [hidden,setHidden] = useState<InsightLayer[]>([]);
  const [joined,setJoined] = useState<string | null>(null);
  const [hourLayer,setHourLayer] = useState<InsightLayer>("work");
  const [receipt,setReceipt] = useState<{ title: string; marks: InsightMark[] } | null>(null);
  const keys = layers.filter(key => key !== "alc" || alcohol);
  const data = useMemo(() => {
    const byDay = new Map<string, InsightMark[]>();
    for (const mark of marks) {
      if (mark.layer === "alc" && !alcohol || mark.date > today) continue;
      const list = byDay.get(mark.date) ?? [];
      list.push(mark);byDay.set(mark.date,list);
    }
    const earliest = [...byDay.keys()].sort()[0] ?? today;
    const start = earliest < shiftDay(today,-29) ? shiftDay(today,-29) : earliest;
    return intakeDates(start,today).map(date => ({date,marks:byDay.get(date) ?? []}));
  },[marks,today,alcohol]);
  const day = data[Math.max(0,data.length-1+dayOffset)] ?? {date:today,marks:[]};
  const weekMode = view === "Week" || view === "Signature" || view === "Mosaic";
  const windowEnd = Math.max(1,data.length + weekOffset * 7);
  const week = data.slice(Math.max(0,windowEnd-7),windowEnd);
  const recent = data.slice(-14);
  const toggle = (key: InsightLayer) => setHidden(current => current.includes(key) ? current.filter(item => item !== key) : [...current,key]);
  const open = (value: InsightDay) => setReceipt({title:full(value.date),marks:value.marks});
  const move = (delta: -1 | 1) => {
    if (view === "Day") setDayOffset(current => Math.max(1-data.length,Math.min(0,current+delta)));
    if (weekMode) setWeekOffset(current => Math.max(-Math.floor((data.length-1)/7),Math.min(0,current+delta)));
  };
  const observed = (value: InsightDay, layer: InsightLayer) => (layer === "work" ? workReady : layer === "alc" ? alcohol : signalsReady)
    && value.marks.some(mark => mark.layer === layer);
  const counts = (layer: InsightLayer) => (value: InsightDay) => observed(value,layer) ? insightValue(value,layer) : null;
  const symptom = (pattern: RegExp) => (value: InsightDay) => observed(value,"feel") ? Number(hasWord(value,pattern)) : null;
  const measures: InsightMeasure[] = [
    {label:"Work",layer:"work",value:counts("work")},
    {label:"Coffees",layer:"caf",value:value => observed(value,"caf") ? value.marks.filter(isCoffee).length : null},
    {label:"Coffee after 2pm",layer:"caf",condition:"On days with coffee after 2pm",value:value => observed(value,"caf") ? Number(value.marks.some(mark => isCoffee(mark) && (mark.minute ?? 0) >= 840)) : null},
    ...(alcohol ? [{ label:"Drank night before", layer:"alc" as const, condition:"The day after drinking",value:(value:InsightDay,prior?:InsightDay) =>
      prior && prior.date === shiftDay(value.date,-1) && value.marks.length && (prior.marks.length || observed(prior,"alc"))
        ? Number(prior.marks.some(mark => mark.layer === "alc")) : null }] : []),
    {label:"Headache",layer:"feel",condition:"On headache days",value:symptom(/headache/i)},
    {label:"Anxiety",layer:"feel",condition:"On days with anxiety",value:symptom(/anxi/i)},
    {label:"Low energy",layer:"feel",condition:"On low-energy days",value:symptom(/low energy/i)},
  ];
  const stage = useRef<HTMLDivElement>(null), pane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = stage.current, inner = pane.current;
    if (!outer || !inner) return;
    const size = () => { outer.style.height = inner.offsetHeight + "px"; };
    size();const observer = new ResizeObserver(size);observer.observe(inner);
    return () => observer.disconnect();
  },[]);
  function navigate() {
    const offset = view === "Day" ? dayOffset : weekOffset;
    const earliest = view === "Day" ? 1-data.length : -Math.floor((data.length-1)/7);
    return <h2><span className="dnav">
      <button type="button" aria-label={view === "Day" ? "Previous day" : "Previous week"} disabled={offset <= earliest} onClick={() => move(-1)}><ChevronLeft size={17} /></button>
      <b>{view === "Day" ? day.date === today ? "Today" : short(day.date) : week.length ? `${short(week[0].date)} – ${short(week.at(-1)!.date)}` : "Week"}</b>
      <button type="button" aria-label={view === "Day" ? "Next day" : "Next week"} disabled={!offset} onClick={() => move(1)}><ChevronRight size={17} /></button>
    </span></h2>;
  }
  const selectSvg = (value: InsightDay) => (event: KeyboardEvent<SVGElement>) => keyboard(event, () => open(value));
  const activeHourLayer = keys.includes(hourLayer) ? hourLayer : "work";
  const hourMarks = data.flatMap(value => value.marks);
  const hours = view === "Hours" ? insightHours(hourMarks,activeHourLayer) : [];
  const peak = Math.max(0,...hours);
  const dotMaxCaf = Math.max(3,...data.map(value => value.marks.filter(isCoffee).length));
  const dotMaxWork = Math.max(8,...data.map(value => insightValue(value,"work")));
  const receiptMarks = (receipt?.marks ?? []).filter(mark => mark.layer !== "alc" || alcohol);
  return <div data-insights>
    <div className="pills" role="group" aria-label="Insights views">{views.map(([name,Icon]) => <button key={name} type="button"
      aria-pressed={view === name} onClick={() => setView(name)}><Icon aria-hidden />{name}</button>)}</div>
    <div className="stage" ref={stage}><div ref={pane}>
      <MobilePeriodSwipe period={`${view}:${view === "Day" ? day.date : weekOffset}`} shift={move} className="card">
        <section className="enter" key={view} aria-label={`${view} insights`}>
          {view === "Day" || weekMode ? navigate() : null}
          {view === "Day" ? <DayOrb key={day.date} day={day} keys={keys} hidden={hidden} toggle={toggle} open={() => open(day)} estimate={estimate} signalsReady={signalsReady} /> : null}
          {view === "Week" ? <>
            <div className="dialw">
              <svg className="dial" viewBox="0 0 380 380" aria-label="Week orb">
                {keys.map((key,index) => <circle key={key} cx="190" cy="190" r={74+index*18} fill="none" stroke={palette[key][1]} strokeOpacity=".12" strokeWidth="14" />)}
                {week.map((value,index) => {
                  const begin=index*1440/week.length,end=(index+1)*1440/week.length;
                  const [x,y]=point(190,190,176,(begin+end)/2), [sx,sy]=point(190,190,58,begin),[ex,ey]=point(190,190,166,begin);
                  return <g key={value.date}>
                    <text className="lbl" x={x} y={y+3} textAnchor="middle">{dateLabel(value.date,{weekday:"short"}).slice(0,2)}</text>
                    <line x1={sx} y1={sy} x2={ex} y2={ey} stroke="var(--line)" />
                    {value.marks.map(mark => {
                      const time=at(mark);
                      if(time===undefined)return null;
                      const [px,py]=point(190,190,74+keys.indexOf(mark.layer)*18,begin+time*(end-begin)/1440);
                      return <circle key={mark.id} className="dotp" cx={px} cy={py} r={mark.layer==="work"?Math.min(10,3+(mark.amount??0)/45):4.5} fill={markerColour(mark)} />;
                    })}
                    <path className="sector" d={`M190 190 ${arc(190,190,166,begin,end).replace("M","L")} Z`} fill="var(--ink)" fillOpacity="0"
                      role="button" tabIndex={0} aria-label={full(value.date)} onClick={() => open(value)} onKeyDown={selectSvg(value)} />
                  </g>;
                })}
              </svg>
              <div className="dc"><div><b>{duration(total(week,"work"))}</b><small>worked this week</small></div></div>
            </div>
            <div className="lay">{keys.map(key => <span key={key} className="lg"><i style={{background:palette[key][1]}} />{palette[key][0]}</span>)}</div>
          </> : null}
          {view === "Mosaic" ? <div className="wg">
            <span />{Array.from({length:7},(_,i) => <span className="wd" key={i}>{week[i] ? dateLabel(week[i].date,{weekday:"short"})[0] : ""}</span>)}
            {keys.flatMap(key => {
              const [name,colour,Icon] = palette[key];
              return [<span className="li" key={key} style={{color:colour}}><Icon aria-label={name} /></span>,
                ...Array.from({length:7},(_,i) => {
                  const value = week[i];
                  const intensity = value ? Math.min(1,insightValue(value,key)/scales[key]) : 0;
                  return value ? <button key={key+value.date} className="wc" type="button" aria-label={`${name} · ${full(value.date)}`}
                    style={{background:intensity ? colour : "var(--empty)",opacity:intensity ? .25+.75*intensity : 1}} onClick={() => open(value)} /> : <span key={key+i} />;
                })];
            })}
          </div> : null}
          {view === "Stars" ? <>
            <h2>Your stars <small>14 days · time of day →</small></h2>
            <svg className="dial" viewBox="0 0 320 292" aria-label="Signals by day and time">
              {[9,12,15,18,21].map(hour => { const x = 25 + hour / 24 * 287; return <g key={hour}><line x1={x} x2={x} y1="6" y2="272" stroke="var(--line)" strokeDasharray="2 5" />
                <text className="lbl" x={x} y="288" textAnchor="middle">{hour}</text></g>; })}
              {recent.map((value,index) => {
                const y=18+index*244/Math.max(1,recent.length-1);
                const points=value.marks.flatMap(mark => {
                  const time=at(mark);
                  return time===undefined || hidden.includes(mark.layer) ? [] : [{x:25+time/1440*287,mark}];
                }).sort((a,b)=>a.x-b.x);
                const select=()=>joined===value.date?open(value):setJoined(value.date);
                return <g key={value.date} className={`cst${joined===value.date?" on":""}`} role="button" tabIndex={0}
                  aria-label={full(value.date)} onClick={select} onKeyDown={event=>keyboard(event,select)}>
                  <text className="lbl" x="13" y={y+3} textAnchor="middle">{Number(value.date.slice(-2))}</text>
                  <polyline className="lnk" points={points.map(p=>`${p.x},${y}`).join(" ")} fill="none" stroke="var(--ink)" strokeOpacity="0" />
                  {points.map(({x,mark})=><circle key={mark.id} className="dotp" cx={x} cy={y} r={mark.layer==="work"?5:3.7} fill={markerColour(mark)} />)}
                  <rect y={y-9} width="320" height="18" fill="transparent" />
                </g>;
              })}
            </svg>
            <LayerChips keys={keys} hidden={hidden} toggle={toggle} />
            <p className="cap">{joined ? `${short(joined)} · tap again for the receipt` : "Tap a row to join its stars · tap again for the receipt"}</p>
          </> : null}
          {view === "Matrix" ? <InsightsMatrix days={data} measures={measures} /> : null}
          {view === "Signature" ? <Signature week={week} usual={data.filter(value=>value.date<week[0]?.date)} keys={keys} observed={observed} /> : null}
          {view === "Wave" ? <>
            <h2>Last 14 days</h2>
            <svg className="dial" viewBox="0 0 320 196" aria-label="Signal waves">
              {keys.filter(key=>!hidden.includes(key)).map((key,index) => {
                const points=recent.map((value,i)=>[10+i*300/Math.max(1,recent.length-1),166-index*4-Math.min(1,insightValue(value,key)/scales[key])*140]);
                const path=points.reduce((line, [x,y], i) => {
                  if (!i) return `M${x} ${y}`;
                  const [prevX,prevY]=points[i-1], midpoint=(prevX+x)/2;
                  return line+` C${midpoint} ${prevY} ${midpoint} ${y} ${x} ${y}`;
                },"");
                return <path key={key} className="grow" d={path} stroke={palette[key][1]} strokeWidth="3.5" fill="none" pathLength="1" strokeDasharray="1" strokeLinecap="round" />;
              })}
              {recent.map((value,index) => {
                const x=10+index*300/Math.max(1,recent.length-1);
                return <g key={value.date} role="button" tabIndex={0} aria-label={full(value.date)} onClick={() => open(value)} onKeyDown={selectSvg(value)}>
                  <rect x={x-10} width="20" height="180" fill="transparent" />
                  {index%2===0?<text className="lbl" x={x} y="192" textAnchor="middle">{Number(value.date.slice(-2))}</text>:null}
                </g>;
              })}
            </svg>
            <LayerChips keys={keys} hidden={hidden} toggle={toggle} />
          </> : null}
          {view === "Hours" ? <>
            <div className="chips" role="group" aria-label="Hour metric">{keys.filter(key=>key==="work"||key==="caf"||key==="alc").map(key =>
              <button key={key} type="button" aria-pressed={activeHourLayer===key} onClick={()=>setHourLayer(key)}>{palette[key][0]}</button>)}</div>
            <div className="big"><b>{peak ? clockText(hours.indexOf(peak)*60) : "–"}</b><small>peak</small></div>
            <div className="hrs">{hours.map((amount,hour) => <button key={hour} type="button" aria-label={clockText(hour*60)} disabled={!amount}
              style={{"--h":`${Math.max(3,peak ? amount/peak*100 : 0)}%`,background:amount ? palette[activeHourLayer][1] : "var(--empty)"} as CSSProperties}
              onClick={() => setReceipt({title:`${clockText(hour*60)}–${clockText((hour+1)*60)}`,marks:hourMarks.filter(mark=>mark.layer===activeHourLayer && insightHours([mark],activeHourLayer)[hour]>0)})} />)}</div>
            <div className="ax2">{["00","06","12","18","24"].map(label=><span key={label}>{label}</span>)}</div>
          </> : null}
          {view === "Streaks" ? <div className="stk">
            {keys.filter(key=>key!=="feel").map(key => {
              const [name,colour,Icon]=palette[key];
              let count=0;
              for (const value of [...data].reverse()) {
                if (key === "alc" ? !value.marks.length || observed(value,key)
                  : key === "caf" ? !observed(value,key) || value.marks.some(mark => mark.layer === "caf" && (mark.minute ?? 0) >= 840)
                  : !observed(value,key)) break;
                count++;
              }
              return <div key={key}><span className="ico" style={{background:colour}}><Icon aria-hidden /></span><b>{count}</b>
                <small>{key==="alc"?"No alcohol logged":key==="work"?"Worked":key==="caf"?"No late caffeine":name}<br />days in a row</small></div>;
            })}
          </div> : null}
          {view === "Dots" ? <>
            <h2>Coffees <small>vs hours worked</small></h2>
            <svg className="dial" viewBox="0 0 320 200" aria-label="Logged caffeine and work days">
              <path d="M25 9 V180 H310" stroke="var(--line)" fill="none" />
              {[0,1,2,3].map(i=><text className="lbl" key={i} x={25+i*273/3} y="195" textAnchor="middle">{Math.round(i*dotMaxCaf/3)}</text>)}
              {[0,1,2].map(i=><text className="lbl" key={i} x="21" y={180-i*164/2+3} textAnchor="end">{Math.round(i*dotMaxWork/2)}h</text>)}
              {data.filter(value=>value.marks.length).map(value=><circle key={value.date} className="dotp" cx={25+value.marks.filter(isCoffee).length/dotMaxCaf*273}
                cy={180-insightValue(value,"work")/dotMaxWork*164} r="6" fill={palette.work[1]} fillOpacity=".7" stroke="var(--card)"
                role="button" tabIndex={0} aria-label={full(value.date)} onClick={()=>open(value)} onKeyDown={selectSvg(value)} />)}
            </svg>
            <p className="cap">Logged values · links, not causes</p>
          </> : null}
        </section>
      </MobilePeriodSwipe>
    </div></div>
    <p className="hint">Tap for detail · swipe to change day or week</p>
    <ReceiptDialog open={Boolean(receipt)} label="Day receipt" close={()=>setReceipt(null)} className="sheet">
      {receipt ? <>
        <div className="grab" aria-hidden /><button className="receipt-close" type="button" aria-label="Close receipt" onClick={()=>setReceipt(null)}><X size={17} /></button>
        <div className="rc-h"><small>Day receipt</small><b>{receipt.title}</b></div>
        {[...receiptMarks].sort((a,b)=>(a.minute??1440)-(b.minute??1440)).map(mark=>{
          const [,colour,Icon]=palette[mark.layer];
          return <div key={mark.id} className="rc-l"><span className="ico" style={{background:colour}}><Icon aria-hidden /></span>
            <div><b>{mark.label}</b><small>{mark.minute===undefined?"Time unavailable":clockText(mark.minute)}{mark.end!==undefined?`–${clockText(mark.end)}`:""}
              {mark.indicators?.length?` · ${mark.indicators.join(", ")}`:""}</small></div><em>{text(mark)}</em></div>;
        })}
        {!receiptMarks.length?<p className="rc-n">Nothing logged</p>:null}
        <div className="rc-t"><span>Worked</span><b>{duration(receiptMarks.filter(mark=>mark.layer==="work").reduce((sum,mark)=>sum+(mark.amount??0),0)/60)}</b></div>
      </>:null}
    </ReceiptDialog>
  </div>;
}
