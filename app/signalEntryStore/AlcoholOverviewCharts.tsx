"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { dateLabel, hourRangeLabel, nightReceipt, timedReceipt, weekday, overviewNightProfile, overviewSeries, overviewWeekdays, unitLabel, unitNumber, type OverviewNight, type OverviewReceipt } from "./alcoholOverviewModel";
import type { TrackerRecord } from "./trackerAnalytics";

const tau = 2 * Math.PI;
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const polar = (radius: number, angle: number) => [radius * Math.cos(angle), radius * Math.sin(angle)] as const;
const point = (radius: number, angle: number) => polar(radius, angle).join(" ");
const arc = (radius: number, start: number, end: number) =>
  `M ${point(radius, start)} A ${radius} ${radius} 0 ${end - start > Math.PI ? 1 : 0} 1 ${point(radius, end)}`;
const sector = (inner: number, outer: number, start: number, end: number) =>
  `${arc(outer, start, end)} L ${point(inner, end)} A ${inner} ${inner} 0 0 0 ${point(inner, start)} Z`;
export const alcoholRamp = ["#FCC9D4", "#FC9CB0", "#FB6A87", "#D9476A", "#A82E4F"];
export const alcoholColour = (units: number) => alcoholRamp[units < 2 ? 0 : units < 4 ? 1 : units < 7 ? 2 : units < 10 ? 3 : 4];
const hourAngle = (hour: number) => (hour - 21) * tau / 24 - Math.PI / 2;
const clock = (hour: number) => {
  const minutes = Math.round(hour * 60) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};
function activate(event: KeyboardEvent<SVGElement>, action: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

export function AlcoholNightDial({ timed, open }: { timed: TrackerRecord[]; open: (receipt: OverviewReceipt) => void }) {
  const tap = useRef<{ x: number; y: number; hour: number } | null>(null);
  const openHour = (hour: number) => open(timedReceipt(hourRangeLabel(hour), timed.filter(record => record.timestamp && new Date(record.timestamp).getHours() === hour), true));
  const [selected, select] = useState<number | null>(null);
  const profile = overviewNightProfile(timed);
  const peak = Math.max(0, ...profile.hours.map(hour => hour.average ?? 0));
  const hour = selected ?? Math.max(0, profile.hours.findIndex(entry => entry.average === peak));
  const entry = profile.hours[hour];
  const [dotX, dotY] = polar(138, hourAngle(hour + .5));
  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const phase = Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) + Math.PI / 2;
    select((Math.floor((phase + tau) / tau * 24) + 21) % 24);
  };
  return <section className="alc-panel" aria-label="Night dial">
    <h3 className="alc-title">Night dial <small>{profile.timedNights} {profile.timedNights === 1 ? "night" : "nights"} with times logged</small></h3>
    {!profile.typical ? <p className="alc-muted">No drink times logged.</p> : <>
      <div className="alc-dial">
        <svg viewBox="-157 -157 314 314" role="slider" tabIndex={0} aria-label="Hour of night"
          aria-valuemin={0} aria-valuemax={23} aria-valuenow={hour} aria-valuetext={clock(hour)}
          onPointerDown={event => {
            const wedge = (event.target as Element).getAttribute("data-hour");
            tap.current = wedge === null ? null : { x: event.clientX, y: event.clientY, hour: Number(wedge) };
            event.currentTarget.setPointerCapture(event.pointerId);
            pick(event);
          }}
          onPointerMove={event => {
            if (tap.current && Math.hypot(event.clientX - tap.current.x, event.clientY - tap.current.y) > 6) tap.current = null;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event);
          }}
          onPointerUp={() => {
            if (tap.current) openHour(tap.current.hour);
            tap.current = null;
          }}
          onPointerCancel={() => { tap.current = null; }}
          onKeyDown={event => {
            activate(event, () => openHour(hour));
            if (["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp", "Home", "End"].includes(event.key)) {
              event.preventDefault();
              select(event.key === "Home" ? 0 : event.key === "End" ? 23 : (hour + (["ArrowRight", "ArrowUp"].includes(event.key) ? 1 : 23)) % 24);
            }
          }}>
          {profile.hours.map(({ average }, index) => {
            const angle = hourAngle(index);
            const [x1, y1] = polar(66, angle);
            const [x2, y2] = polar(71, angle);
            return <g key={index}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--alc-line)" />
              {average && peak > 0 ? <path data-alc-mark data-hour={index} d={sector(74, 74 + 51 * average / peak, angle + .026, hourAngle(index + 1) - .026)}
                fill={alcoholColour(average * 3)} opacity={hour === index ? 1 : .68} /> : null}
            </g>;
          })}
          <path d={arc(138, hourAngle(profile.typical.first), hourAngle(profile.typical.last))} stroke={alcoholRamp[0]} strokeWidth="9" strokeLinecap="round" fill="none" />
          {profile.typical.first === profile.typical.last ? <circle cx={polar(138, hourAngle(profile.typical.first))[0]} cy={polar(138, hourAngle(profile.typical.first))[1]} r="4.5" fill={alcoholRamp[0]} /> : null}
          {[0, 3, 6, 12, 18, 21].map(index => {
            const [x, y] = polar(150, hourAngle(index));
            return <text key={index} x={x} y={y} textAnchor="middle" dominantBaseline="central">{String(index).padStart(2, "0")}</text>;
          })}
          <circle cx={dotX} cy={dotY} r="7" fill="var(--alc-card)" stroke="var(--alc-ink)" strokeWidth="2" />
        </svg>
        <div className="alc-dial-value" aria-live="polite">
          <span>{clock(hour)} – {clock(hour + 1)}</span>
          <b>{entry.average === null ? "—" : unitNumber.format(entry.average)}</b>
          <small>units on average<br />{entry.logged} {entry.logged === 1 ? "drink" : "drinks"} logged</small>
        </div>
      </div>
      <p className="alc-chart-caption"><i style={{ background: alcoholRamp[2] }} />Units per hour <i style={{ background: alcoholRamp[0] }} />Typical night {clock(profile.typical.first)}–{clock(profile.typical.last)}</p>
    </>}
  </section>;
}

export function AlcoholWeekPetals({ nights, open }: { nights: OverviewNight[]; open: (receipt: OverviewReceipt) => void }) {
  const days = overviewWeekdays(nights);
  const max = Math.max(1, ...days.map(day => day.count));
  const [selection, select] = useState<number | null>(null);
  const selected = selection ?? Math.max(0, days.findIndex(day => day.count === max));
  return <section className="alc-panel" aria-label="Weekday petals">
    <h3 className="alc-title">By weekday</h3>
    <svg viewBox="-137 -137 274 274" className="alc-petals" aria-label="Drinking nights by weekday">
      {days.map((day, index) => {
        const start = index * tau / 7 - Math.PI / 2;
        const end = start + tau / 7;
        const outer = 28 + 84 * day.count / max;
        const [x, y] = polar(Math.max(58, outer + 13), (start + end) / 2);
        const choose = () => { select(index); open(nightReceipt(weekdays[index], nights.filter(night => weekday(night.date) === index))); };
        return <g key={index} className="alc-chart-target" role="button" tabIndex={0} aria-pressed={selected === index}
          aria-label={`${weekdays[index]}, ${day.count} nights`} onClick={choose} onKeyDown={event => activate(event, choose)}>
          <path d={sector(25, Math.max(55, outer), start + .04, end - .04)} fill="transparent" />
          <path data-alc-mark d={sector(25, outer, start + .05, end - .05)} fill={day.average ? alcoholColour(day.average.max) : "var(--alc-empty)"} opacity={selected === index ? 1 : .62} />
          <text x={x} y={y} dominantBaseline="central" textAnchor="middle">{weekdays[index].slice(0, 3)}</text>
        </g>;
      })}
      <text textAnchor="middle" dominantBaseline="central" className="alc-svg-selected">{weekdays[selected].slice(0, 3)}</text>
    </svg>
    <p className="alc-chart-caption" aria-live="polite"><b>{weekdays[selected]}</b> · {days[selected].count} {days[selected].count === 1 ? "night" : "nights"} · {unitLabel(days[selected].average)} units on average</p>
  </section>;
}

export function AlcoholWeeklyTrend({ nights, end, open }: { nights: OverviewNight[]; end: string; open: (receipt: OverviewReceipt) => void }) {
  const gradient = useId();
  const [selection, select] = useState<string | null>(null);
  const bars = overviewSeries(nights, [], "Weeks", end);
  if (!bars.length) return <section className="alc-panel" aria-label="Weekly units trend"><h3 className="alc-title">Weekly trend</h3><p className="alc-muted">No drinking nights logged.</p></section>;
  const picked = bars.find(bar => bar.key === selection) ?? bars.at(-1)!;
  const max = Math.max(20, ...bars.map(bar => bar.units?.max ?? 0));
  const x = (index: number) => bars.length === 1 ? 177 : 24 + index * 306 / (bars.length - 1);
  const y = (units: number) => 140 - units * 124 / max;
  const runs: Array<Array<[number, number]>> = [];
  let run: Array<[number, number]> = [];
  bars.forEach((bar, index) => {
    if (bar.units === null) { run = []; return; }
    if (!run.length) runs.push(run);
    run.push([x(index), y(bar.units.max)]);
  });
  return <section className="alc-panel" aria-label="Weekly units trend">
    <h3 className="alc-title">Weekly trend</h3>
    <svg viewBox="0 0 342 163" className="alc-trend" aria-label="UK units by week">
      <defs><linearGradient id={gradient} x2="0" y2="1">
        <stop stopColor={alcoholRamp[2]} stopOpacity=".26" /><stop offset="1" stopColor={alcoholRamp[2]} stopOpacity="0" />
      </linearGradient></defs>
      {[0, 7, 14, 21].filter(value => value <= max).map(value => <text key={value} x="3" y={y(value) + 3}>{value}</text>)}
      <line x1="24" x2="330" y1={y(14)} y2={y(14)} stroke={alcoholRamp[3]} opacity=".44" strokeDasharray="3 4" />
      {runs.map(points => {
        const line = "M" + points.map(point => point.join(",")).join(" L");
        return <g key={points[0][0]} pointerEvents="none">
          <path d={`${line} L${points.at(-1)?.[0]},140 L${points[0][0]},140 Z`} fill={`url(#${gradient})`} />
          <path d={line} fill="none" stroke={alcoholRamp[3]} strokeWidth="1.8" strokeLinejoin="round" />
        </g>;
      })}
      {bars.map((bar, index) => {
        const choose = () => { select(bar.key); open(bar); };
        const position = x(index);
        const width = bars.length === 1 ? 26 : 306 / (bars.length - 1);
        return <g key={bar.key} className="alc-chart-target" role="button" tabIndex={0} aria-pressed={bar === picked}
          aria-label={`${bar.title}, ${unitLabel(bar.units)} UK units`} onClick={choose} onKeyDown={event => activate(event, choose)}>
          <rect x={position - width / 2} y="0" width={width} height="146" fill="transparent" />
          {bar.units !== null ? <circle data-alc-mark cx={position} cy={y(bar.units.max)} r={bar === picked ? 4 : 2.2}
            fill={bar === picked ? "var(--alc-card)" : alcoholColour(bar.units.max / 2)} stroke={bar === picked ? alcoholRamp[4] : "none"} strokeWidth="1.8" /> : null}
          {(index === 0 || Number(bar.date.slice(-2)) <= 7) && (bars.length < 27 || Number(bar.date.slice(5, 7)) % 2 === 1) ? <text x={position} y="157" textAnchor="middle">{dateLabel(bar.date, { month: "short" })}</text> : null}
        </g>;
      })}
    </svg>
    <p className="alc-chart-caption" aria-live="polite"><b>{picked.title}</b> · {unitLabel(picked.units)} units</p>
  </section>;
}
