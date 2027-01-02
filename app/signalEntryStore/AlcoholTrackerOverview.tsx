"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Apple, Award, Beer, CalendarDays, ChartPie, Clock, Flower, History, TrendingUp, ChevronLeft, ChevronRight, Circle, GlassWater, Martini, Wine, X } from "lucide-react";
import { alcoholRamp as ramp, alcoholColour as colourFor, AlcoholWeekPetals, AlcoholWeeklyTrend } from "./AlcoholOverviewCharts";
import {
  dateLabel, dateValue, drinkCategories, monday, nightReceipt, receiptDrinks, overviewNights, overviewScales, overviewSeries, overviewSummary, overviewTopDrinks,
  shiftDay, timedReceipt, unitLabel, unitNumber, type OverviewNight, type OverviewReceipt, type OverviewScale, type Units,
} from "./alcoholOverviewModel";
import type { TrackerDay, TrackerDrinkCategory, TrackerRecord } from "./trackerAnalytics";
import { ReceiptDialog } from "../appearance/ReceiptDialog";
import { useAlcoholMorph } from "./useAlcoholMorph";
import { AlcoholDayHours, AlcoholDayHoursPanel, AlcoholSessionReport } from "./AlcoholReportingChart";
import { reportingSessions, timedReportingDrinks, type ReportingDrink } from "./alcoholReporting";
import { AlcoholNightOrbit } from "./AlcoholNightOrbit";
import { alcoholDrinkPalette as palette } from "./alcoholDrinkIcons";
import { AlcoholPasteDialog, type PasteHistoryStatus } from "./AlcoholPasteDialog";
import { estimateDrink } from "../../lib/alcoholPaste";
import "./alcoholOverview.css";

const drinks = {
  wine: [...palette.wine, Wine], vermouth: [...palette.vermouth, GlassWater],
  cocktail: [...palette.cocktail, Martini], spirit: [...palette.spirit, GlassWater],
  cider: [...palette.cider, Apple], beer: [...palette.beer, Beer], other: [...palette.other, Circle],
} as const;
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const shortDate = (date: string) => dateLabel(date, { weekday: "short", day: "numeric", month: "short" });
const spanUnits = (units: Units | null) => units ? units.max : 0;

function DrinkIcon({ category, size }: { category: TrackerDrinkCategory; size?: number }) {
  const [, colour, Icon] = drinks[category];
  return <span className="alc-drink-icon" style={{ background: colour, width: size, height: size }}><Icon size={size ? size * .46 : 16} aria-hidden /></span>;
}

function ReceiptSheet({ receipt, close, timed }: { receipt: OverviewReceipt | null; close: () => void; timed?: ReportingDrink[] }) {
  const hasTimedDay = receipt?.calendarDate && timed?.some(drink => drink.localDay === receipt.calendarDate);
  const receiptUnits = hasTimedDay && receipt && !receipt.nights.length ? null : receipt?.units ?? null;
  return <ReceiptDialog open={Boolean(receipt)} label="Alcohol receipt" className="alc-night-sheet" close={close}>
    {receipt ? <article className="alc-receipt">
      <div className="alc-receipt-title">
        <div><span>{receipt.detail?.label ?? "Alcohol receipt"}</span><h3>{receipt.title}</h3></div>
        <button type="button" className="alc-round" onClick={close} aria-label="Close receipt"><X size={17} /></button>
      </div>
      {receipt.detail ? <>
        <ul className="alc-receipt-lines">
          {receipt.detail.rows.map((row, index) => <li key={index}>
            {row.category ? <DrinkIcon category={row.category} /> : <span aria-hidden />}
            <span>{row.name}{row.hint && <small>{row.hint}</small>}</span>
            <i aria-hidden />
            <strong>{row.value}</strong>
          </li>)}
        </ul>
        {receipt.detail.footer && <footer><b>{receipt.detail.footer.label}</b><strong>{receipt.detail.footer.value}</strong></footer>}
      </> : <>
      {receipt.calendarDate && timed ? <AlcoholDayHours date={receipt.calendarDate} drinks={timed} /> : null}
      {receipt.calendarDate && receipt.nights.length > 0 && !hasTimedDay ? <p className="alc-muted">Times unavailable</p> : null}
      {!receipt.nights.length ? <p className="alc-muted">{hasTimedDay ? "No daily total" : "Nothing logged"}</p> : receiptDrinks(receipt).length ? <ul className="alc-receipt-lines">
        {receiptDrinks(receipt).map(drink => <li key={drink.category + drink.name}>
          <DrinkIcon category={drink.category} />
          <span>{drink.quantity !== undefined ? `${unitNumber.format(drink.quantity)} × ` : ""}{drink.name}
            {receipt.grouped ? <small>{drink.nights} {drink.nights === 1 ? "night" : "nights"}</small> : null}</span>
          <i aria-hidden />
          <strong>{drink.units === null ? "—" : `${drink.allocated ? "~" : ""}${unitNumber.format(drink.units)} u`}</strong>
        </li>)}
      </ul> : <p className="alc-muted">Drink details unavailable</p>}
      <footer><div><b>Total</b>{receipt.grouped ? <small>{receipt.nights.length} {receipt.nights.length === 1 ? "night" : "nights"}</small> : null}</div>
        <strong>{unitLabel(receiptUnits)}{receiptUnits ? " u" : ""}</strong></footer>
      </>}
    </article> : null}
  </ReceiptDialog>;
}

export function AlcoholPasteFlow({ close, historyStatus, retryHistory, records, timed, onSaved }: {
  close: () => void; historyStatus: PasteHistoryStatus; retryHistory: () => void;
  records: TrackerRecord[]; timed: TrackerRecord[]; onSaved: () => void;
}) {
  const [receipt, setReceipt] = useState<OverviewReceipt | null>(null);
  return receipt ? <ReceiptSheet receipt={receipt} close={close} /> :
    <AlcoholPasteDialog close={close} historyStatus={historyStatus} retryHistory={retryHistory}
      logged={[...records, ...timed].map(record => ({ date: record.date, name: record.label ?? "", time: record.timestamp }))}
      saved={savedDrinks => {
        setReceipt(timedReceipt("Drinks saved", savedDrinks.flatMap(drink => drink.session_start_date ? [{
          date: drink.session_start_date, timestamp: drink.started_at, label: drink.name, category: drink.category,
          amount: estimateDrink(drink).units, quantity: drink.quantity ?? undefined,
        }] : []), new Set(savedDrinks.map(drink => drink.session_start_date)).size > 1));
        onSaved();
      }} />;
}

function HistoryStrip({ nights, timed, today, open }: { nights: OverviewNight[]; timed: ReportingDrink[]; today: string; open: (receipt: OverviewReceipt) => void }) {
  const [scale, setScale] = useState<OverviewScale>("Days");
  const [index, setIndex] = useState<number | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const bars = useMemo(() => scale === "Hours" ? [] : overviewSeries(nights, [], scale, scale === "Days" ? nights.at(-1)?.date ?? today : today), [nights, scale, today]);
  const initial = Math.max(0, bars.length - 1);
  const current = Math.max(0, Math.min(index ?? initial, initial));
  const selected = bars[current];
  const width = scale === "Days" ? 19 : scale === "Weeks" ? 32 : 47;
  const step = width + 4;
  const tallest = Math.max(scale === "Weeks" ? 17 : 1, ...bars.map(bar => spanUnits(bar.units)));
  useLayoutEffect(() => {
    if (strip.current && index === null) strip.current.scrollLeft = initial * step;
  }, [initial, step, index, bars.length]);
  const chart = useRef<HTMLDivElement>(null);
  const captureMorph = useAlcoholMorph(chart, scale);
  function go(next: number) {
    const target = Math.max(0, Math.min(bars.length - 1, next));
    setIndex(target);
    strip.current?.scrollTo({ left: target * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  return <section className="alc-panel" aria-label="Alcohol history scrubber">
    <div className="alc-segment" role="group" aria-label="Alcohol history scale">
      {overviewScales.map(mode => <button type="button" key={mode} aria-pressed={scale === mode}
        onClick={() => { if (mode !== scale) { captureMorph(); setIndex(null); setScale(mode); } }}>{mode}</button>)}
    </div>
    {scale === "Hours" ? <AlcoholDayHoursPanel days={nights} drinks={timed} today={today} /> : <>
    <div className="alc-readout" aria-live="polite">
      <div><small>{scale.slice(0, -1)}</small><strong>{selected?.title ?? "No records"}</strong></div>
      <div className="alc-readout-total"><b>{selected ? unitLabel(selected.units) : "—"}</b><small>UK units</small></div>
    </div>
    {bars.length ? <div className="alc-chart" ref={chart}>
      <div className="alc-strip" ref={strip} style={{ paddingInline: `calc(50% - ${width / 2}px)` }}
        onScroll={event => {
          const at = Math.round(event.currentTarget.scrollLeft / step);
          if (at !== current) setIndex(at);
        }}>
        {bars.map((bar, i) => <button key={bar.key} type="button" className="alc-chart-bar"
          aria-label={`${bar.title}, ${bar.units ? unitLabel(bar.units) + " UK units" : "units unavailable"}`}
          aria-pressed={i === current} style={{ width }}
          onClick={() => { go(i); open(scale === "Days" ? { ...bar, calendarDate: bar.date } : bar); }}>
          <span data-alc-mark style={{ height: Math.max(3, 130 * spanUnits(bar.units) / tallest),
            background: spanUnits(bar.units) ? colourFor(spanUnits(bar.units) / (scale === "Weeks" ? 2 : scale === "Months" ? 8 : 1)) : undefined }} />
        </button>)}
      </div>
      <span className="alc-centre" aria-hidden />
      {scale === "Weeks" ? <span className="alc-week-line" aria-label="14 UK units" style={{ bottom: 130 * 14 / tallest }} /> : null}
    </div> : null}
    <div className="alc-scrub-nav">
      <button type="button" className="alc-round" aria-label="Earlier" disabled={current === 0} onClick={() => go(current - 1)}><ChevronLeft size={17} /></button>
      {selected && scale === "Days"
        ? <button type="button" className="alc-night-open" onClick={() => open({ ...selected, calendarDate: selected.date })}>View day</button> : <p>Swipe to scrub</p>}
      <button type="button" className="alc-round" aria-label="Later" disabled={current >= bars.length - 1} onClick={() => go(current + 1)}><ChevronRight size={17} /></button>
    </div>
    </>}
  </section>;
}

const views = [
  ["Calendar", CalendarDays], ["History", History], ["Night", Clock], ["Trend", TrendingUp],
  ["Week", Flower], ["Months", Wine], ["Mix", ChartPie], ["Top nights", Award],
] as const;

export function AlcoholTrackerOverview({ days, records, orbitTimed, today, paired, covered, loading, onOpenPairing }: {
  days: ReadonlyMap<string, TrackerDay>; records: TrackerRecord[]; orbitTimed: TrackerRecord[]; today: string;
  paired: boolean; covered: boolean; loading: boolean; onOpenPairing: () => void;
}) {
  const [report, setReport] = useState<"Day" | "Session">("Day");
  const [view, setView] = useState<typeof views[number][0]>("Calendar");
  const [category, setCategory] = useState<TrackerDrinkCategory | null>(null);
  const [yearSelection, setYearSelection] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OverviewReceipt | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const yearStrip = useRef<HTMLDivElement>(null);
  const nights = useMemo(() => overviewNights(days, records), [days, records]);
  const timed = useMemo(() => timedReportingDrinks(records).filter(drink => drink.localDay <= today), [records, today]);
  const sessions = useMemo(() => reportingSessions(timed), [timed]);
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
  const elapsedDays = inYear.length ? (+dateValue(yearEnd) - +dateValue(inYear[0].date)) / 86400000 + 1 : 0;
  const max = Math.max(1, ...inYear.map(item => spanUnits(item.units)));
  const mix = drinkCategories.map(key => ({ key, units: inYear.flatMap(item => item.drinks)
    .reduce((sum, drink) => sum + (drink.category === key ? drink.units ?? 0 : 0), 0) })).filter(item => item.units > 0)
    .sort((a, b) => b.units - a.units);
  const mixTotal = mix.reduce((sum, item) => sum + item.units, 0);
  const biggest = inYear.filter(item => item.units !== null).sort((a, b) => (b.units?.min ?? 0) - (a.units?.min ?? 0) || b.date.localeCompare(a.date)).slice(0, 5);
  useLayoutEffect(() => { if (yearStrip.current) yearStrip.current.scrollLeft = yearStrip.current.scrollWidth; }, [year, weeks.length, view]);
  const captureMorph = useAlcoholMorph(stage, view);
  const openDay = (date: string, night?: OverviewNight) =>
    setReceipt({ ...nightReceipt(shortDate(date), night ? [night] : [], false), calendarDate: date });

  return <div className="alcohol-overview" aria-label="Alcohol overview">
    <div className="alc-heading"><h2>Alcohol</h2>
      <div className="alc-segment alc-report-toggle" role="group" aria-label="Alcohol reporting">
        {(["Day", "Session"] as const).map(mode => <button key={mode} type="button" aria-pressed={report === mode}
          onClick={() => setReport(mode)}>{mode}</button>)}
      </div>
      {years.length > 1 ? <select aria-label="Alcohol overview year" value={year} onChange={event => setYearSelection(event.target.value)}>
        {years.map(value => <option key={value}>{value}</option>)}</select> : null}
    </div>
    {!paired ? <button className="alc-pair-link" type="button" onClick={onOpenPairing}>Pair this device in Settings to see full history</button> : !covered && !loading ? <p className="alc-muted">Some history is unavailable.</p> : null}
    {report === "Session" ? loading && !sessions.length ? <p className="alc-muted">Loading alcohol activity…</p>
      : <AlcoholSessionReport key={year} sessions={sessions.filter(session =>
        session.drinks.some(drink => drink.localDay.startsWith(year) || drink.date.startsWith(year)))} />
      : !nights.length ? <p className="alc-muted">{loading ? "Loading alcohol activity…" : paired && covered ? "No drinking nights logged." : null}</p> : <>
      <div className="alc-summary">
        <div><b>{unitLabel(summary.perWeek)}</b><span>units a week</span></div>
        <div><b>{unitLabel(summary.perNight)}</b><span>units a night</span></div>
        <div><b>{weekdays[summary.popular].slice(0, 3)}</b><span>busiest day</span></div>
        <div><b>{elapsedDays > 0 ? Math.round(inYear.length / elapsedDays * 100) + "%" : "—"}</b><span>of days</span></div>
      </div>
      <div className="alc-view-nav" role="group" aria-label="Alcohol views">
        {views.map(([name, Icon]) => <button key={name} type="button" aria-pressed={view === name} onClick={() => { if (name !== view) { captureMorph(); setView(name); } }}>
          <Icon size={14} aria-hidden />{name}</button>)}
      </div>
      <div className="alc-view" ref={stage}>
      {view === "Calendar" ? <section className="alc-panel" aria-label="Drinking nights calendar">
        <h3 className="alc-title">Drinking nights</h3>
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
              // The first column only gets a label if no month starts in the next two weeks (avoids "AugSept").
              const soonStarts = week === weeks[0] && Array.from({ length: 21 }, (_, i) => shiftDay(week, i)).some(date => date.endsWith("-01"));
              const month = dates.find(date => date.endsWith("-01")) ?? (week === weeks[0] && !soonStarts ? inYear[0].date : null);
              return <div key={week} className="alc-calendar-week">
                <span className="alc-month-label">{month ? dateLabel(month, { month: "short" }) : ""}</span>
                {dates.map(date => {
                  const item = byDay.get(date);
                  const value = spanUnits(item?.units ?? null);
                  const matches = !category || item?.drinks.some(drink => drink.category === category);
                  return item ? <button key={date} type="button" className="alc-bubble" aria-label={`${shortDate(date)}, ${unitLabel(item.units)} UK units`}
                    onClick={() => openDay(item.date, item)} style={{ opacity: matches ? 1 : .18 }}>
                    <span data-alc-mark style={{ width: `${Math.min(100, 38 + 62 * Math.sqrt(value / max))}%`, background: value > 0 ? colourFor(value) : ramp[0] }} />
                  </button> : date < inYear[0].date || date > yearEnd ? <span key={date} /> : <button key={date} type="button" className="alc-bubble"
                    aria-label={`${shortDate(date)}, nothing logged`} onClick={() => openDay(date)}><span data-alc-mark /></button>;
                })}
              </div>;
            })}
          </div>
        </div>
        <div className="alc-legend">Fewer units {ramp.map(colour => <i key={colour} style={{ background: colour }} />)} More</div>
      </section> : null}
      {view === "History" ? <HistoryStrip nights={nights} timed={timed} today={today} open={setReceipt} /> : null}
      {view === "Night" ? <AlcoholNightOrbit timed={orbitTimed} year={year} open={setReceipt} /> : null}
      {view === "Trend" ? <AlcoholWeeklyTrend nights={inYear} end={yearEnd} open={setReceipt} /> : null}
      {view === "Week" ? <AlcoholWeekPetals nights={inYear} open={setReceipt} /> : null}
      {view === "Months" ? <section className="alc-panel" aria-label="Top drinks by month">
        {top[0] ? <>
          <button type="button" className="alc-year-drink" onClick={() => setReceipt(nightReceipt(year, inYear))}><DrinkIcon category={top[0].category} size={46} />
            <div><small>Drink of the year</small><h3>{top[0].name}</h3><small>{top[0].nights} {top[0].nights === 1 ? "night" : "nights"}</small></div>
          </button>
          <div className="alc-month-drinks">{months.map(month => {
            const monthNights = inYear.filter(item => item.date.startsWith(month));
            const drink = overviewTopDrinks(monthNights)[0];
            const size = drink ? 30 + 26 * drink.nights / monthNights.length : 24;
            return <button type="button" key={month} onClick={() => setReceipt(nightReceipt(dateLabel(month + "-01", { month: "long", year: "numeric" }), monthNights))}>
              <span className="alc-month-bubble" data-alc-mark>{drink ? <DrinkIcon category={drink.category} size={size} /> : <Circle aria-hidden size={size} />}</span>
              <small>{dateLabel(month + "-01", { month: "short" })}</small>
              <b>{drink?.name ?? "—"}</b>
              {drink ? <small>{drink.nights} of {monthNights.length} nights</small> : null}
            </button>;
          })}</div>
        </> : <p className="alc-muted">No drink details logged.</p>}
      </section> : null}
      {view === "Mix" ? <section className="alc-panel" aria-label="Drink mix">
        <h3 className="alc-title">Drink mix</h3>
        {mixTotal > 0 ? <div className="alc-mix">
          <div className="alc-ring">
            <svg viewBox="0 0 100 100" aria-label="Drink mix by category">
              <circle cx="50" cy="50" r="44" fill="none" stroke="var(--alc-soft)" strokeWidth="8" />
              {mix.map(({ key, units }, i) => {
                const offset = mix.slice(0, i).reduce((sum, item) => sum + item.units, 0) / mixTotal * 100;
                const share = units / mixTotal * 100;
                const openCategory = () => {
                  const matches = inYear.flatMap(night => {
                    const drinks = night.drinks.filter(drink => drink.category === key);
                    const amounts = drinks.flatMap(drink => drink.units === null ? [] : [drink.units]);
                    const total = amounts.reduce((sum, value) => sum + value, 0);
                    return drinks.length ? [{ ...night, drinks, units: amounts.length ? { min: total, max: total } : null }] : [];
                  });
                  setReceipt(nightReceipt(drinks[key][0], matches));
                };
                // No data-alc-mark here: the morph animation sets a CSS transform, which
                // overrides SVG geometry and made the segments fly off. Start at 12 o'clock
                // with the dash offset instead of a rotate() transform.
                return <circle className="alc-chart-target" key={key} role="button" tabIndex={0} aria-label={`${drinks[key][0]} receipt`}
                  onClick={openCategory} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openCategory(); } }}
                  cx="50" cy="50" r="44" fill="none" stroke={drinks[key][1]} strokeWidth="8" pathLength="100"
                  strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={25 - offset} opacity={!category || category === key ? 1 : .2} />;
              })}
            </svg>
            <div><b>{category ? `${Math.round((mix.find(item => item.key === category)?.units ?? 0) / mixTotal * 100)}%` : unitNumber.format(mixTotal)}</b>
              <small>{category ? drinks[category][0] : "drink units"}</small></div>
          </div>
          <ul className="alc-mix-legend">{mix.map(({ key, units }) => <li key={key}>
            <button type="button" aria-pressed={category === key} onClick={() => setCategory(category === key ? null : key)}>
              <DrinkIcon category={key} />{drinks[key][0]} <b>{Math.round(units / mixTotal * 100)}%</b>
            </button>
          </li>)}</ul>
        </div> : <p className="alc-muted">No drink units logged.</p>}
        <h3 className="alc-title alc-list-heading">Top drinks</h3>
        <ul className="alc-drink-list">{top.filter(drink => !category || drink.category === category).slice(0, 5).map(drink => <li key={drink.name}><DrinkIcon category={drink.category} /><span>{drink.name}</span><small>{drink.nights} {drink.nights === 1 ? "night" : "nights"}</small></li>)}</ul>
      </section> : null}
      {view === "Top nights" ? <section className="alc-panel" aria-label="Top nights">
        <h3 className="alc-title">Top nights</h3>
        {biggest.length ? <ul className="alc-drink-list">{biggest.map(item => {
          const drink = overviewTopDrinks([item])[0];
          return <li key={item.date}><button type="button" onClick={() => openDay(item.date, item)}>
            {drink ? <DrinkIcon category={drink.category} /> : null}<span>{shortDate(item.date)}</span><strong>{unitLabel(item.units)} units</strong>
          </button></li>;
        })}</ul> : <p className="alc-muted">No nightly totals logged.</p>}
      </section> : null}
      </div>
    </>}
    <ReceiptSheet receipt={receipt} close={() => setReceipt(null)} timed={timed} />
  </div>;
}
