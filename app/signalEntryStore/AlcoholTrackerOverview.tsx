"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Apple, Beer, ChevronDown, ChevronLeft, ChevronRight, Circle, GlassWater, Martini, Wine, X } from "lucide-react";
import AlcoholHistoryPairing from "./AlcoholHistoryPairing";
import {
  dateLabel, drinkCategories, monday, overviewNights, overviewScales, overviewSeries, overviewSummary, overviewTopDrinks,
  shiftDay, unitLabel, unitNumber, type OverviewNight, type OverviewScale, type Units,
} from "./alcoholOverviewModel";
import type { TrackerDay, TrackerDrinkCategory, TrackerRecord } from "./trackerAnalytics";
import "./alcoholOverview.css";

const drinks = {
  wine: ["Wine", "#FB6A87", Wine], vermouth: ["Vermouth", "#B79470", GlassWater],
  cocktail: ["Cocktail", "#FD925E", Martini], spirit: ["Spirit", "#5FA9FF", GlassWater],
  cider: ["Cider", "#6AD922", Apple], beer: ["Beer", "#FCB100", Beer], other: ["Other", "#8293B9", Circle],
} as const;
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ramp = ["#FCC9D4", "#FC9CB0", "#FB6A87", "#D9476A", "#A82E4F"];
const colourFor = (units: number) => ramp[units < 2 ? 0 : units < 4 ? 1 : units < 7 ? 2 : units < 10 ? 3 : 4];
const shortDate = (date: string) => dateLabel(date, { weekday: "short", day: "numeric", month: "short" });
const spanUnits = (units: Units | null) => units ? units.max : 0;

function DrinkIcon({ category }: { category: TrackerDrinkCategory }) {
  const [, colour, Icon] = drinks[category];
  return <span className="alc-drink-icon" style={{ background: colour }}><Icon size={16} aria-hidden /></span>;
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return <details className="alc-panel alc-fold"><summary>{title}<ChevronDown size={17} aria-hidden /></summary>{children}</details>;
}

function NightSheet({ night, close }: { night: OverviewNight | null; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (night && dialog.current && !dialog.current.open) dialog.current.showModal();
    else if (!night && dialog.current?.open) dialog.current.close();
  }, [night]);

  return <dialog ref={dialog} aria-label="Drinking night" className="alc-night-sheet" onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    {night ? <div className="alc-sheet-content">
      <span className="alc-handle" aria-hidden />
      <div className="alc-sheet-title">
        <div><h3>{dateLabel(night.date, { weekday: "long", day: "numeric", month: "long" })}</h3>
          <p>{night.drinks.length ? `${night.drinks.length} logged drink ${night.drinks.length === 1 ? "entry" : "entries"}` : "Drink details unavailable"}</p></div>
        <strong>{unitLabel(night.units)}<small>UK units</small></strong>
        <button type="button" className="alc-round" onClick={close} aria-label="Close drinking night"><X size={17} /></button>
      </div>
      {night.drinks.length ? <ul className="alc-drink-list">
        {night.drinks.map((drink, index) => <li key={index}>
          <DrinkIcon category={drink.category} /><span>{drink.name}</span>
          <strong>{drink.units === null ? "—" : `${drink.allocated ? "~" : ""}${unitNumber.format(drink.units)}`}</strong>
        </li>)}
      </ul> : null}
    </div> : null}
  </dialog>;
}

function HistoryStrip({ nights, timed, today, open }: { nights: OverviewNight[]; timed: TrackerRecord[]; today: string; open: (night: OverviewNight) => void }) {
  const [scale, setScale] = useState<OverviewScale>("Days");
  const [index, setIndex] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const bars = useMemo(() => overviewSeries(nights, timed, scale, today), [nights, timed, scale, today]);
  const initial = scale === "Hours" ? 0 : Math.max(0, bars.findIndex(bar => bar.night || spanUnits(bar.units) > 0));
  const current = Math.min(index ?? initial, Math.max(0, bars.length - 1));
  const selected = bars[current];
  const width = scale === "Hours" ? 16 : scale === "Days" ? 19 : scale === "Weeks" ? 32 : 47;
  const step = width + 4;
  const tallest = Math.max(scale === "Weeks" ? 17 : 1, ...bars.map(bar => spanUnits(bar.units)));
  useLayoutEffect(() => {
    if (strip.current && index === null) strip.current.scrollLeft = initial * step;
  }, [initial, step, index, bars.length]);
  function go(next: number) {
    const target = Math.max(0, Math.min(bars.length - 1, next));
    setIndex(target);
    strip.current?.scrollTo({ left: target * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <section className="alc-panel" aria-label="Alcohol history scrubber">
    <div className="alc-segment" role="group" aria-label="Alcohol history scale">
      {overviewScales.map(mode => <button type="button" key={mode} aria-pressed={scale === mode}
        onClick={() => { setIndex(null); setScale(mode); }}>{mode}</button>)}
    </div>
    <div className="alc-readout" aria-live="polite">
      <div><small>{scale === "Hours" ? "Hour" : scale.slice(0, -1)}</small><strong>{selected?.title ?? "No records"}</strong></div>
      <div className="alc-readout-total"><b>{selected ? unitLabel(selected.units) : "—"}</b><small>UK units</small></div>
    </div>
    {bars.length ? <div className="alc-chart">
      <div className="alc-strip" ref={strip} style={{ paddingInline: `calc(50% - ${width / 2}px)` }}
        onScroll={event => {
          const at = Math.round(event.currentTarget.scrollLeft / step);
          if (at !== current) setIndex(at);
        }}>
        {bars.map((bar, i) => <button key={bar.key} type="button" className="alc-chart-bar"
          aria-label={`${bar.title}, ${bar.units ? unitLabel(bar.units) + " UK units" : "units unavailable"}`}
          aria-pressed={i === current} style={{ width }}
          onClick={() => { go(i); if (scale === "Days" && bar.night) open(bar.night); }}>
          <span style={{ height: Math.max(3, 130 * spanUnits(bar.units) / tallest),
            background: spanUnits(bar.units) ? colourFor(spanUnits(bar.units) / (scale === "Weeks" ? 2 : scale === "Months" ? 8 : 1)) : undefined }} />
        </button>)}
      </div>
      <span className="alc-centre" aria-hidden />
      {scale === "Weeks" ? <span className="alc-week-line" aria-label="14 UK units" style={{ bottom: 130 * 14 / tallest }} /> : null}
    </div> : null}
    <div className="alc-scrub-nav">
      <button type="button" className="alc-round" aria-label="Earlier" disabled={current >= bars.length - 1} onClick={() => go(current + 1)}><ChevronLeft size={17} /></button>
      {scale === "Hours" ? <p>Nights with times logged</p> : selected?.night && scale === "Days"
        ? <button type="button" className="alc-night-open" onClick={() => selected.night && open(selected.night)}>View night</button> : <p>Swipe to scrub</p>}
      <button type="button" className="alc-round" aria-label="Later" disabled={current === 0} onClick={() => go(current - 1)}><ChevronRight size={17} /></button>
    </div>
  </section>;
}

export function AlcoholTrackerOverview({ days, records, timed, today, paired, covered, loading, onPaired }: {
  days: ReadonlyMap<string, TrackerDay>; records: TrackerRecord[]; timed: TrackerRecord[]; today: string;
  paired: boolean; covered: boolean; loading: boolean; onPaired: () => void;
}) {
  const [category, setCategory] = useState<TrackerDrinkCategory | null>(null);
  const [yearSelection, setYearSelection] = useState<string | null>(null);
  const [night, setNight] = useState<OverviewNight | null>(null);
  const yearStrip = useRef<HTMLDivElement>(null);
  const nights = useMemo(() => overviewNights(days, records), [days, records]);
  const years = [...new Set(nights.map(item => item.date.slice(0, 4)))];
  const year = yearSelection && years.includes(yearSelection) ? yearSelection : years.at(-1) ?? today.slice(0, 4);
  const inYear = nights.filter(item => item.date.startsWith(year));
  const yearEnd = today.startsWith(year) ? today : year + "-12-31";
  const summary = overviewSummary(inYear, yearEnd);
  const top = overviewTopDrinks(inYear);
  const months = [...new Set(inYear.map(item => item.date.slice(0, 7)))];
  const byDay = new Map(inYear.map(item => [item.date, item]));
  const weeks: string[] = [];
  if (inYear.length) for (let date = monday(inYear[0].date); date <= yearEnd; date = shiftDay(date, 7)) weeks.push(date);
  const max = Math.max(1, ...inYear.map(item => spanUnits(item.units)));
  const mix = drinkCategories.map(key => ({ key, units: inYear.flatMap(item => item.drinks)
    .reduce((sum, drink) => sum + (drink.category === key ? drink.units ?? 0 : 0), 0) })).filter(item => item.units > 0)
    .sort((a, b) => b.units - a.units);
  const mixTotal = mix.reduce((sum, item) => sum + item.units, 0);
  const biggest = inYear.filter(item => item.units !== null).sort((a, b) => (b.units?.min ?? 0) - (a.units?.min ?? 0) || b.date.localeCompare(a.date)).slice(0, 5);
  useEffect(() => { if (yearStrip.current) yearStrip.current.scrollLeft = yearStrip.current.scrollWidth; }, [year, weeks.length]);
  const selectedNight = nights.find(item => item.date === night?.date) ?? null;

  return <div className="alcohol-overview" aria-label="Alcohol overview">
    <div className="alc-heading"><h2>Alcohol</h2>
      {years.length > 1 ? <select aria-label="Alcohol overview year" value={year} onChange={event => setYearSelection(event.target.value)}>
        {years.map(value => <option key={value}>{value}</option>)}</select> : null}
    </div>
    {!paired ? <AlcoholHistoryPairing onPaired={onPaired} /> : !covered && !loading ? <p className="alc-muted">Some history is unavailable.</p> : null}
    {!nights.length ? <p className="alc-muted">{loading ? "Loading alcohol activity…" : paired && covered ? "No drinking nights logged." : null}</p> : <>
      <div className="alc-summary">
        <div className="alc-stat"><span>Avg per drinking night</span><b>{unitLabel(summary.perNight)}<small>units</small></b></div>
        <div className="alc-stat"><span>Avg per week</span><b>{unitLabel(summary.perWeek)}<small>units</small></b></div>
        <div className="alc-stat alc-wide"><span>Most popular drinking day</span>
          <b>{weekdays[summary.popular]}<small>{summary.weekdays[summary.popular]} {summary.weekdays[summary.popular] === 1 ? "night" : "nights"}</small></b></div>
        {top.length ? <div className="alc-stat alc-wide"><span>Top drink by month · and this year</span>
          <div className="alc-top-drinks">
            {[{ key: year, label: year, drink: top[0] }, ...months.flatMap(month => {
              const drink = overviewTopDrinks(inYear.filter(item => item.date.startsWith(month)))[0];
              return drink ? [{ key: month, label: dateLabel(month + "-01", { month: "short" }), drink }] : [];
            })].map(({ key, label, drink }) => <div key={key} className={`alc-top ${key === year ? "alc-top-year" : ""}`}>
              <DrinkIcon category={drink.category} /><span>{label}</span><small>{drink.name}</small>
            </div>)}
          </div>
        </div> : null}
      </div>
      <section className="alc-panel" aria-label="Drinking nights calendar">
        <div className="alc-dock" role="group" aria-label="Filter calendar by drink">
          <button type="button" aria-pressed={!category} onClick={() => setCategory(null)}><span>All</span><small>All</small></button>
          {drinkCategories.map(key => {
            const [label, colour, Icon] = drinks[key];
            return <button type="button" key={key} aria-pressed={category === key} onClick={() => setCategory(category === key ? null : key)}>
              <span style={{ color: category === key ? "#172033" : colour, background: category === key ? colour : undefined }}><Icon size={17} aria-hidden /></span><small>{label}</small>
            </button>;
          })}
        </div>
        <div className="alc-calendar">
          <div className="alc-calendar-labels" aria-hidden>{["", "M", "", "W", "", "F", "", "S"].map((day, index) => <span key={index}>{day}</span>)}</div>
          <div className="alc-calendar-weeks" ref={yearStrip}>
            {weeks.map(week => {
              const dates = Array.from({ length: 7 }, (_, i) => shiftDay(week, i));
              const month = dates.find(date => date.endsWith("-01")) ?? (week === weeks[0] ? inYear[0].date : null);
              return <div key={week} className="alc-calendar-week">
                <span className="alc-month-label">{month ? dateLabel(month, { month: "short" }) : ""}</span>
                {dates.map(date => {
                  const item = byDay.get(date);
                  const value = spanUnits(item?.units ?? null);
                  const matches = !category || item?.drinks.some(drink => drink.category === category);
                  return item ? <button key={date} type="button" className="alc-bubble" aria-label={`${shortDate(date)}, ${unitLabel(item.units)} UK units`}
                    onClick={() => setNight(item)} style={{ opacity: matches ? 1 : .18 }}>
                    <span style={{ width: `${Math.min(100, 38 + 62 * Math.sqrt(value / max))}%`, background: value > 0 ? colourFor(value) : ramp[0] }} />
                  </button> : <span key={date} className="alc-bubble" aria-hidden style={{ visibility: date < inYear[0].date || date > yearEnd ? "hidden" : undefined }}><span /></span>;
                })}
              </div>;
            })}
          </div>
        </div>
        <div className="alc-legend">Fewer units {ramp.map(colour => <i key={colour} style={{ background: colour }} />)} More</div>
      </section>
      <HistoryStrip nights={nights} timed={timed} today={today} open={setNight} />
      <Fold title="Drink mix">
        {mixTotal ? <><div className="alc-mix-bar" aria-hidden>{mix.map(({ key, units }) => <span key={key} style={{ flex: units, background: drinks[key][1], opacity: !category || category === key ? 1 : .25 }} />)}</div>
          <ul className="alc-mix-legend">{mix.map(({ key, units }) => <li key={key}><DrinkIcon category={key} />{drinks[key][0]} {Math.round(units / mixTotal * 100)}%</li>)}</ul></>
          : <p className="alc-muted">No drink units logged.</p>}
        <ul className="alc-drink-list">{top.slice(0, 5).map(drink => <li key={drink.name}><DrinkIcon category={drink.category} /><span>{drink.name}</span><small>{drink.nights} {drink.nights === 1 ? "night" : "nights"}</small></li>)}</ul>
      </Fold>
      <Fold title="Biggest nights">
        {biggest.length ? <ul className="alc-drink-list">{biggest.map(item => <li key={item.date}><button type="button" onClick={() => setNight(item)}>
          <span>{shortDate(item.date)}</span><strong>{unitLabel(item.units)} units</strong></button></li>)}</ul> : <p className="alc-muted">No nightly totals logged.</p>}
      </Fold>
    </>}
    <NightSheet night={selectedNight} close={() => setNight(null)} />
  </div>;
}
