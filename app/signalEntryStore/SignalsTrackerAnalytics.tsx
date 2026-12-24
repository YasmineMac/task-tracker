"use client";

import { formatAlcoholUnitRange } from "./alcoholHistory";

import { useState } from "react";
import { useChartTransition } from "../batch/useChartTransition";
import { ChevronLeft, ChevronRight, CircleHelp, Coffee, Info, CupSoda, Droplet, Leaf, Martini } from "lucide-react";
import { alcoholDrinkIcons } from "./alcoholDrinkIcons";
import { ALCOHOL_HISTORY_COLOUR } from "./alcoholHistory";
import {
  alcoholConsumptionInsights, alcoholOccasionInsights, HEAVY_ALCOHOL_SESSION_UNITS, observedSessionFinish, alcoholPreferences, alcoholSeasonalPreferences, alcoholSessionSummary, alcoholWeeklyAverage, rankAlcoholDrinks,
  rankTrackerDrinks, trackerAnalytics, trackerChartTicks, trackerDrinkCategory, trackerDrinkRange, trackerDrinkShares, trackerRange, trackerShotEquivalents, typicalTrackerTime, type TrackerBar, type TrackerDay,
  type TrackerPeriod, type TrackerRecord, type TrackerSignal,
} from "./trackerAnalytics";

type Session = Parameters<typeof alcoholSessionSummary>[0][number];
type Props = {
  signal: TrackerSignal;
  colour: string;
  today: string;
  days: Map<string, TrackerDay>;
  records: TrackerRecord[];
  alcoholSessions?: Session[];
  missingDetailDates?: ReadonlySet<string>;
  covered: boolean;
  alcoholBreakdownDate?: string | null;
  clearAlcoholBreakdownDate?: () => void;
};

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const fmt = (value: number | null, unit = "") => value === null ? "—" : `${number.format(value)}${unit ? ` ${unit}` : ""}`;
const periodLabel = (date: string, period: TrackerPeriod) => new Intl.DateTimeFormat("en", {
  timeZone: "UTC", year: "numeric", ...(period === "year" ? {} : { month: period === "week" ? "short" : "long" }),
  ...(period === "week" ? { day: "numeric" } : {}),
}).format(new Date(date + "T00:00:00Z"));

const chartNumber = new Intl.NumberFormat("en", { maximumFractionDigits: 12 });
const shotNumber = new Intl.NumberFormat("en", { maximumSignificantDigits: 3 });
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const sessionTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
type ChartAxis = "week" | "month" | "year" | "buckets";

function chartPointDescription(bar: TrackerBar, unit: string, shots: boolean) {
  if (bar.future) return `${bar.label}: Future`;
  if (bar.unitRange) return `${bar.label}: ${formatAlcoholUnitRange(bar.unitRange)} across recorded estimates`;
  if (bar.value === null) return `${bar.label}: ${bar.incomplete ? "Quantity unknown" : "Data unavailable"}`;
  const value = shots ? `${shotNumber.format(trackerShotEquivalents(bar.value))} shot equivalents (${chartNumber.format(bar.value)} mg)`
    : `${chartNumber.format(bar.value)} ${unit}`;
  if (bar.incomplete) return `${bar.label}: ${value} known, quantity incomplete`;
  return `${bar.label}: ${value}${bar.partial ? " (partial data)" : ""}`;
}

function BarChart({ title, bars, colour, unit, threshold, axis = "buckets", shots = false, weeklyAlcohol = false, compact = false }: {
  title: string; bars: TrackerBar[]; colour: string; unit: string; threshold?: number; axis?: ChartAxis; shots?: boolean; weeklyAlcohol?: boolean; compact?: boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const plotAmount = shots ? trackerShotEquivalents : (amount: number) => amount;
  const ticks = trackerChartTicks(shots ? bars.map((bar) => ({ ...bar, value: bar.value === null ? null : plotAmount(bar.value) })) : bars, threshold);
  const max = ticks.at(-1)!;
  const plotTransition = useChartTransition<HTMLDivElement>(bars.map(({ key, value }) => `${key}:${value}`).join("|"), `${axis}:${unit}:${shots}:${max}`);
  if (!bars.length && !weeklyAlcohol) return null;

  const active = bars.find((bar) => bar.key === (hovered ?? picked));
  const dense = axis === "month";
  const sparseLabels = axis === "buckets" && bars.length > 8;
  const columns = `repeat(${bars.length}, minmax(${sparseLabels && !weeklyAlcohol ? 16 : 0}px, 1fr))`;
  const hasUnknown = bars.some((bar) => !bar.future && bar.value === null);
  const hasPartial = bars.some((bar) => bar.value !== null && bar.partial);
  return (
    <section aria-label={title} className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {weeklyAlcohol ? <p className="mt-1 flex items-center gap-2 text-xs text-slate-600"><span className="w-5 border-t border-dashed border-slate-600" aria-hidden />UK low-risk guideline: 14 units/week</p> : null}
      {!bars.length ? <p className="mt-2 text-xs text-slate-600">No weekly records in this period.</p> : null}
      {bars.length ? <div className="mt-3 flex items-start gap-1">
        <div className="relative h-24 min-w-7 shrink-0 text-right text-[9px] tabular-nums text-slate-600">
          {ticks.map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - 100 * tick / max}%` }}>{(shots ? shotNumber : chartNumber).format(tick)}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pt-px">
          <div ref={plotTransition} className="relative grid h-24 min-w-full" style={{ gridTemplateColumns: columns }}>
            {ticks.map((tick) => <div key={tick} aria-hidden className={`pointer-events-none absolute inset-x-0 border-t ${tick ? "border-slate-100" : "border-slate-300"}`} style={{ bottom: `${100 * tick / max}%` }} />)}
            {threshold !== undefined ? <div data-chart-reference={threshold} aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-slate-600" style={{ bottom: `${100 * threshold / max}%` }} /> : null}
            {bars.map((bar) => {
              const description = chartPointDescription(bar, unit, shots);
              const selected = picked === bar.key;
              return (
                <button key={bar.key} type="button" aria-label={description} title={compact ? description : undefined} aria-pressed={selected}
                  data-chart-slot={bar.key} data-chart-state={bar.future ? "future" : bar.unitRange ? "estimated-range" : bar.value === null ? bar.incomplete ? "unknown" : "unavailable" : bar.partial ? "partial" : bar.value === 0 ? "zero" : "recorded"}
                  onClick={() => setPicked(selected ? null : bar.key)}
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(bar.key); }}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(bar.key)} onBlur={() => setHovered(null)}
                  className={`relative flex h-full min-w-0 items-end justify-center rounded-t-sm focus-visible:outline focus-visible:outline-1 focus-visible:outline-slate-600 ${selected || hovered === bar.key ? "bg-slate-100/70" : ""}`}>
                  {bar.future || (weeklyAlcohol && bar.value === null && !bar.unitRange) ? null : bar.value === null ? (
                    <span aria-hidden className={`mb-1 h-1.5 w-1.5 shrink-0 rounded-full border ${bar.incomplete ? "border-dashed border-slate-500" : "border-slate-300"}`} />
                  ) : (
                    <span data-chart-bar data-chart-motion-key={bar.key} aria-hidden className="w-3/5 max-w-[22px] rounded-t-sm"
                      style={{ height: bar.value ? `${100 * plotAmount(bar.value) / max}%` : "2px", backgroundColor: bar.value ? colour : "#94a3b8", opacity: bar.partial ? 0.55 : 1 }} />
                  )}
                </button>
              );
            })}
          </div>
          <div className={`grid ${dense ? "h-7" : "h-5"}`} style={{ gridTemplateColumns: columns }}>
            {bars.map((bar, index) => {
              const label = axis === "week" ? WEEKDAYS[index] : dense ? Number(bar.key.slice(-2)) : bar.label;
              return <span key={bar.key} className="relative min-w-0 text-[9px] tabular-nums text-slate-600">
                {!sparseLabels || index % Math.ceil(bars.length / (weeklyAlcohol ? 4 : 7)) === 0
                  ? <span className={`absolute whitespace-nowrap ${sparseLabels ? "left-0" : "left-1/2 -translate-x-1/2"} ${dense && index % 2 ? "top-3" : "top-0.5"}`}>{label}</span>
                  : null}
              </span>;
            })}
          </div>
        </div>
      </div> : null}
      <p aria-live="polite" className="min-h-4 text-[11px] text-slate-600">
        {active ? chartPointDescription(active, unit, shots) : !compact && !weeklyAlcohol ? "Select a date or period for details." : null}
      </p>
      {!compact && !weeklyAlcohol && (hasUnknown || hasPartial) ? <p className="mt-0.5 text-[10px] text-slate-500">
        {hasUnknown ? "Dots mark unavailable values." : ""}{hasUnknown && hasPartial ? " " : ""}{hasPartial ? "Muted bars show partial totals." : ""}
      </p> : null}
    </section>
  );
}

const ALCOHOL_DOUGHNUT_COLOURS = [ALCOHOL_HISTORY_COLOUR, "#642340", "#d1819c", "#913052", "#edb5c5", "#b65f80", "#763e60", "#ca4972", "#ac6985", "#4c1a32"];

function coffeeLegendIcon(label: string) {
  if (/martini/i.test(label)) return Martini;
  if (/matcha/i.test(label)) return Leaf;
  if (/iced/i.test(label)) return CupSoda;
  if (/latte/i.test(label)) return Droplet;
  return Coffee;
}

function DrinkDoughnut({ title, bars, basis, alcohol = false, onMetric }: {
  title: string; bars: TrackerBar[]; basis: "quantity" | "units"; alcohol?: boolean;
  onMetric?: (value: "quantity" | "units") => void;
}) {
  const { shares, total } = trackerDrinkShares(bars);
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const ringTransition = useChartTransition<HTMLDivElement>(basis + ":" + bars.map(({ key, value }) => `${key}:${value}`).join("|"), "drink-legend");

  const active = shares.find(({ key }) => key === (hovered ?? picked));
  const keys = shares.map(({ key }) => key).sort();
  const paletteFor = (key: string) => {
    const index = keys.indexOf(key);
    return alcohol ? ALCOHOL_DOUGHNUT_COLOURS[index] ?? `hsl(338 47% ${28 + 43 * ((index * 0.61803398875) % 1)}%)`
      : `hsl(32 74% ${keys.length === 1 ? 44 : 26 + 51 * index / (keys.length - 1)}%)`;
  };
  let start = 0;
  const stops = shares.flatMap(({ key, percentage }) => {
    if (!percentage) return [];
    const stop = `${paletteFor(key)} ${start}% ${start + percentage}%`;
    start += percentage;
    return [stop];
  });
  let rotation = 0;
  const segments = shares.flatMap((share) => {
    if (!share.percentage) return [];
    const angle = share.percentage * 3.6;
    const segment = { ...share, angle, rotation };
    rotation += angle;
    return [segment];
  });
  const hasPartial = shares.some(({ partial, value }) => partial && value !== null);
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-3" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {onMetric ? <div className="flex rounded-full bg-slate-100 p-0.5 text-xs" role="group" aria-label="Drink breakdown measure">
          {([["quantity", "Quantity"], ["units", "UK units"]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={basis === id} onClick={() => onMetric(id)}
              className={`min-h-8 rounded-full px-3 ${basis === id ? "bg-slate-900 text-white" : "text-slate-600"}`}>{label}</button>
          ))}
        </div> : null}
      </div>
      {bars.length ? (
        <>
          <div ref={ringTransition} className={`mx-auto mt-4 grid max-w-lg items-center gap-4 sm:gap-6 ${total > 0 ? alcohol ? "grid-cols-[minmax(84px,1fr)_minmax(0,2fr)]" : "grid-cols-[minmax(112px,2fr)_minmax(0,3fr)] sm:grid-cols-[minmax(144px,2fr)_minmax(0,3fr)]" : ""}`}>
            {total > 0 ? alcohol ? (
              <svg viewBox="0 0 100 100" className="w-full max-w-[190px] overflow-visible justify-self-center" role="group" aria-label="Alcohol breakdown segments">
                {segments.map((segment) => {
                  const description = `${segment.label}: ${fmt(segment.value, basis === "units" ? "UK units" : "drinks")}, ${segment.displayPercentage}%`;
                  return (
                    <circle key={segment.key} cx="50" cy="50" r="37" pathLength="360" fill="none"
                      stroke={paletteFor(segment.key)} strokeWidth={active?.key === segment.key ? 26 : 20}
                      strokeDasharray={`${segment.angle} ${360 - segment.angle}`} transform={`rotate(${segment.rotation - 90} 50 50)`}
                      opacity={active && active.key !== segment.key ? 0.6 : 1}
                      data-alcohol-segment={segment.key} role="button" tabIndex={0} aria-label={description}
                      aria-pressed={picked === segment.key} className="cursor-pointer"
                      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(segment.key); }}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(segment.key)} onBlur={() => setHovered(null)}
                      onClick={() => setPicked(picked === segment.key ? null : segment.key)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setPicked(picked === segment.key ? null : segment.key);
                        }
                      }} />
                  );
                })}
              </svg>
            ) : <div className="relative grid aspect-square w-full max-w-[190px] place-items-center justify-self-center rounded-full" data-drink-doughnut aria-hidden
              style={{ background: stops.length === 1 ? paletteFor(shares.find(({ percentage }) => percentage)!.key) : `conic-gradient(${stops.join(", ")})` }}>
              <div className="aspect-square w-[58%] rounded-full bg-white" data-drink-doughnut-hole />
            </div> : null}
            <ul className="grid min-w-0 gap-1.5">
              {(alcohol ? shares.slice(0, 10) : shares).map((share) => {
                const Icon = alcohol ? alcoholDrinkIcons[share.category ?? trackerDrinkCategory(share.label)] : coffeeLegendIcon(share.label);
                const value = share.displayPercentage === null ? share.value === null ? "Unknown" : "—" : `${number.format(share.displayPercentage)}%`;
                return (
                  <li key={share.key} data-chart-motion-key={share.key} className="flex min-w-0 items-center gap-1.5 text-xs">
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: paletteFor(share.key) }} aria-hidden />
                    <span className="min-w-0 flex-1 break-words text-slate-800">{share.label}</span>
                    <span className="shrink-0 text-right tabular-nums text-slate-600">{value}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          {hasPartial || (alcohol && shares.slice(10).some(({ value }) => value === null)) ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
              <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden /> Unknown amounts
            </p>
          ) : null}
          {alcohol && active ? <p role="status" className="mt-2 text-xs text-slate-700">
            {active.label} · {active.value === 1 && basis === "quantity" ? "1 drink" : fmt(active.value, basis === "units" ? "UK units" : "drinks")} · {active.displayPercentage}%
            {active.partial ? " · incomplete" : ""}
          </p> : null}
          {!total ? <p className="mt-2 text-[11px] text-slate-500">No positive known values to chart.</p> : null}
        </>
      ) : <p className="mt-1 text-xs text-slate-500">No detailed entries in this period.</p>}
    </section>
  );
}

export default function SignalsTrackerAnalytics({ signal, colour, today, days, records, alcoholSessions = [], missingDetailDates, covered, alcoholBreakdownDate, clearAlcoholBreakdownDate }: Props) {
  const [period, setPeriod] = useState<TrackerPeriod>("week");
  const [offset, setOffset] = useState(0);
  const [drinkMetric, setDrinkMetric] = useState<"quantity" | "units">("units");
  const range = trackerRange(today, period, offset);
  const model = trackerAnalytics(days, range, today, signal, covered);
  const inRange = (date: string) => date >= range.start && date <= range.end && date <= today;
  const selectedRecords = records.filter((record) => inRange(record.date)).sort((a, b) => Date.parse(a.timestamp ?? "") - Date.parse(b.timestamp ?? ""));
  const unit = signal === "alcohol" ? "UK units" : signal === "creatine" ? "g" : "mg";
  const consumption = signal === "alcohol" || signal === "caffeine";
  const entriesByDay = new Map<string, TrackerRecord[]>();
  for (const record of selectedRecords) {
    const group = entriesByDay.get(record.date) ?? [];
    group.push(record);
    entriesByDay.set(record.date, group);
  }

  const breakdownRange = trackerDrinkRange(range, signal === "alcohol" ? alcoholBreakdownDate : null);
  const inBreakdownRange = (date: string) => date >= breakdownRange.start && date <= breakdownRange.end && date <= today;
  const detailsUnavailable = signal === "alcohol" && (!covered || [...(missingDetailDates ?? [])].some(inBreakdownRange));
  const sessions = alcoholSessions.filter((session) => inRange(session.date));
  const metrics: [string, string, string?][] = [];
  if (signal === "alcohol") {
    const weekly = alcoholWeeklyAverage(days, today, covered);
    const summary = alcoholSessionSummary(sessions);
    const heaviest = summary.heaviest;
    const finishDate = heaviest ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(heaviest.end) : "";
    const crossesDate = heaviest && new Date(heaviest.start).toDateString() !== new Date(heaviest.end).toDateString();
    metrics.push(
      ...(model.unitRange ? [["Recorded units including estimates", formatAlcoholUnitRange(model.unitRange), "Uses the recorded numeric estimates and both endpoints of each range. Excludes any additional amounts with unknown units."] as [string, string, string]] : []),
      ...(weekly.value === null ? [] : [["Average UK units per week", fmt(weekly.value, "units/week"),
        `Known units across ${weekly.weeks} calendar weeks, including weeks without a recorded drink.${weekly.partial ? " Some records or units are missing, so the actual average may be higher." : ""}`] as [string, string, string]]),
      ...(summary.start ? [["Typical session start", summary.start] as [string, string]] : []),
      ...(summary.finish ? [["Typical session finish", summary.finish] as [string, string]] : []),
      ...(heaviest ? [["Heaviest observed session",
        `${periodLabel(heaviest.date, "week")} · ${sessionTime.format(heaviest.start)}–${sessionTime.format(heaviest.end)}${crossesDate ? ` (${finishDate})` : ""}${observedSessionFinish(heaviest) === null ? " last log" : ""} · ${fmt(heaviest.units, "UK units")}${heaviest.partial ? " known" : ""}`] as [string, string]] : []),
    );
  } else if (signal === "caffeine") {
    metrics.push(["Average daily consumption", fmt(model.average, unit)], ["Highest daily consumption", fmt(model.highest, unit) + (model.highest !== null && model.partial ? " known" : "")],
      ["Days consumed", fmt(model.activeDays)], ["Caffeine-free days", fmt(model.inactiveDays)],
      ["Typical first coffee", typicalTrackerTime([...entriesByDay.values()].map((entries) => entries[0].timestamp)) ?? "—"],
      ["Typical last coffee", typicalTrackerTime([...entriesByDay.values()].map((entries) => entries.at(-1)!.timestamp)) ?? "—"]);
  } else if (signal === "creatine") {
    const doses = selectedRecords.flatMap((record) => record.amount === null ? [] : [record.amount]);
    metrics.push(["Average dose", fmt(doses.length && !model.partial ? doses.reduce((a, b) => a + b, 0) / doses.length : null, unit)],
      ["Days taken", fmt(model.activeDays)], ["Average weekly frequency", fmt(covered && model.activeDays !== null && model.elapsedDays ? model.activeDays * 7 / model.elapsedDays : null, "days/week")],
      ["Typical intake time", typicalTrackerTime(selectedRecords.map((record) => record.timestamp)) ?? "—"]);
  } else {
    metrics.push(["Days taken", fmt(model.activeDays)], ["Days not logged", fmt(model.inactiveDays)], ["Average dose per logged day", fmt(model.average, unit)],
      ["Typical intake time", typicalTrackerTime(selectedRecords.map((record) => record.timestamp)) ?? "—"], ["Longest logging streak", fmt(model.longest, "days")]);
  }

  const coffee = signal === "caffeine" ? rankTrackerDrinks(selectedRecords, range, today, "logs", "Coffee type unspecified") : null;
  const dayOrMonth = period === "year" ? "month" : "day";
  const frequency = !consumption && signal !== "creatine";
  return (
    <section aria-label="Tracker analytics" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-950">Analytics</h2>
        <div className="flex rounded-full bg-slate-100 p-0.5" role="group" aria-label="Analytics period">
          {(["week", "month", "year"] as const).map((id) => <button key={id} type="button" aria-pressed={period === id}
            onClick={() => { clearAlcoholBreakdownDate?.(); setPeriod(id); setOffset(0); }}
            className={`min-h-8 rounded-full px-3 text-xs capitalize ${period === id ? "bg-slate-900 text-white" : "text-slate-600"}`}>{id}</button>)}
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-1 text-xs">
        <button type="button" aria-label="Previous period" onClick={() => { clearAlcoholBreakdownDate?.(); setOffset(offset - 1); }} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200"><ChevronLeft className="h-4 w-4" /></button>
        <span className="min-w-0 text-center font-medium">{periodLabel(range.start, period)}{period === "week" ? ` – ${periodLabel(range.end, period)}` : ""}</span>
        <button type="button" aria-label="Current period" onClick={() => { clearAlcoholBreakdownDate?.(); setOffset(0); }} className="shrink-0 rounded-full bg-slate-100 px-2 py-2">Current</button>
        <button type="button" aria-label="Next period" disabled={offset >= 0} onClick={() => { clearAlcoholBreakdownDate?.(); setOffset(offset + 1); }} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
      </div>
      {!covered ? <p className="text-xs text-slate-500">Some history is unavailable. Showing recorded data only.</p> : null}
      {!model.elapsedDays ? <p className="text-xs text-slate-500">No tracking data for this period.</p> : null}
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {metrics.map(([label, value, note]) => <div key={label} className="min-w-0 rounded-2xl border border-slate-200/70 bg-white px-3 py-2.5">
          <dt className="flex items-center gap-1 text-[11px] text-slate-600">{label}{note ? <AlcoholInfo text={note} /> : null}</dt>
          <dd className="mt-1 break-words text-base font-semibold tabular-nums text-slate-950" style={{ borderLeft: `2px solid ${colour}`, paddingLeft: 7 }}>{value}</dd>
        </div>)}
      </dl>
      <div className={`grid min-w-0 gap-2 ${consumption ? "md:grid-cols-2" : ""}`}>
        <div className={`min-w-0 ${consumption ? "md:col-span-2" : ""}`}>
          <BarChart key={`main-${period}-${range.start}`} title={frequency ? "Logging frequency" : "Consumption over time"}
            bars={model.bars(dayOrMonth, frequency ? "days" : "amount")} colour={colour}
            unit={frequency ? "days" : unit} axis={period} shots={signal === "caffeine"} compact={signal === "alcohol"} />
        </div>
        {period === "month" && signal !== "alcohol" ? (
          <BarChart key={`weekly-${range.start}`} title={frequency ? "Weekly logging frequency" : "Weekly consumption"}
            bars={model.bars("week", frequency ? "days" : "amount")} colour={colour} unit={frequency ? "days" : unit} shots={signal === "caffeine"} />
        ) : null}
        {consumption ? <BarChart key={`weekday-${range.start}`} title={signal === "alcohol" ? "Weekday drinking patterns" : "Weekday consumption"}
          bars={model.bars("weekday", signal === "alcohol" ? "days" : "amount")} colour={colour}
          unit={signal === "alcohol" ? "drinking days" : unit} shots={signal === "caffeine"} compact={signal === "alcohol"} /> : null}
        {signal === "alcohol" ? (
          <BarChart key={`guideline-${period}-${range.start}`} title="Weekly alcohol consumption"
            bars={model.guideline} colour={colour} unit={unit} threshold={14} weeklyAlcohol />
        ) : null}
      </div>
      {coffee ? <DrinkDoughnut title="Coffee type breakdown" bars={coffee} basis="quantity" /> : null}
      {signal === "alcohol" && (records.some(({ date }) => inBreakdownRange(date)) || !detailsUnavailable) ? (
        <DrinkDoughnut title="Alcohol breakdown" bars={rankAlcoholDrinks(records, breakdownRange, today, drinkMetric)}
          basis={drinkMetric} alcohol onMetric={setDrinkMetric} />
      ) : null}
      {signal === "alcohol" ? <AlcoholPreferenceInsights records={records} rangeRecords={records.filter(({ date }) => inBreakdownRange(date))} today={today} days={days} covered={covered} sessions={sessions} /> : null}
      {signal === "alcohol" && selectedRecords.some(({ timestamp }) => !timestamp) ? <p className="text-xs text-slate-500">Drinks without reliable timing are unassigned to sessions.</p> : null}
      {detailsUnavailable ? <p className="text-xs text-slate-500">Drink details are unavailable for part or all of this period.</p> : null}
    </section>
  );
}

const alcoholCategories = [
  ["Wine", "#742446"],
  ["Spirits and spirit-based drinks", "#A63D60"],
  ["Beer", "#BB6687"],
  ["Cider", "#D38EAA"],
  ["Other / unknown", "#EBD0DB"],
] as const;

const categoryLabel = (label: string) => label === "Spirits and spirit-based drinks" ? "Spirits & cocktails" : label;

function AlcoholInfo({ text }: { text: string }) {
  return (
    <details className="relative">
      <summary className="cursor-pointer list-none rounded-full focus-visible:outline focus-visible:outline-slate-500" aria-label="About this number">
        <Info size={13} aria-hidden />
      </summary>
      <span className="absolute left-0 top-full z-20 mt-1 w-44 rounded-lg border border-slate-200 bg-white p-2 text-xs font-normal shadow-sm">{text}</span>
    </details>
  );
}

function AlcoholPreferenceInsights({ records, rangeRecords, today, days, covered, sessions }: {
  records: TrackerRecord[]; rangeRecords: TrackerRecord[]; today: string;
  days: ReadonlyMap<string, TrackerDay>; covered: boolean; sessions: Session[];
}) {
  const [basis, setBasis] = useState<"quantity" | "units">("quantity");
  const preferences = alcoholPreferences(rangeRecords, today);
  const overall = alcoholPreferences(records, today);
  const seasons = alcoholSeasonalPreferences(records, today, days);
  const recorded = basis === "units" ? preferences.units : preferences.quantities;
  const summary = alcoholConsumptionInsights(days, today);
  const weekly = alcoholWeeklyAverage(days, today, covered);
  const occasions = alcoholOccasionInsights(sessions);
  const leadingCategory = overall.units.find(({ value }) => (value ?? 0) > 0);
  const firstSeason = seasons[0];
  const lastSeason = seasons.at(-1);
  const comparison = firstSeason && lastSeason && firstSeason !== lastSeason && firstSeason.quantityCategory && lastSeason.quantityCategory
    ? firstSeason.quantityCategory === lastSeason.quantityCategory
      ? `${categoryLabel(firstSeason.quantityCategory)} led the recorded quantities in both ${firstSeason.label} and ${lastSeason.label}.`
      : `${categoryLabel(firstSeason.quantityCategory)} led in ${firstSeason.label}; ${categoryLabel(lastSeason.quantityCategory)} led in ${lastSeason.label}.`
    : null;
  const periodChange = (data: typeof summary.monthly) => data?.percent === null || !data
    ? "Percentage change unavailable" : `${data.percent > 0 ? "+" : ""}${number.format(data.percent)}%`;
  const monthLabel = (offset: number) => periodLabel(trackerRange(today, "month", offset).start, "month");
  return (
    <>
      <section aria-label="Drink category breakdown" className="rounded-2xl border border-slate-200/70 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Drink category breakdown</h3>
          <div className="flex rounded-full bg-slate-100 p-0.5 text-xs" role="group" aria-label="Category measure">
            {([["quantity", "Quantity"], ["units", "UK units"]] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={basis === id} onClick={() => setBasis(id)}
                className={`rounded-full px-3 py-1.5 ${basis === id ? "bg-slate-900 text-white" : "text-slate-600"}`}>{label}</button>
            ))}
          </div>
        </div>
        <ul className="mt-3 space-y-2.5">
          {alcoholCategories.map(([category, colour]) => {
            const row = recorded.find(({ label }) => label === category);
            const share = row?.displayPercentage;
            const label = share == null ? row?.partial ? "Unknown" : "—" : `${number.format(share)}%`;
            return <li key={category} className="text-xs">
              <div className="flex justify-between gap-2">
                <span>{categoryLabel(category)}</span>
                <span className="tabular-nums" title={row?.partial ? "Known values only; some amounts are missing." : undefined}>{label}{row?.partial && share != null ? "*" : ""}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div className="h-full rounded-full" style={{ width: `${row?.percentage ?? 0}%`, backgroundColor: colour }} />
              </div>
            </li>;
          })}
        </ul>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          {recorded.some(({ partial }) => partial) ? <>* Known values only. <AlcoholInfo text="Missing amounts are excluded from the percentages." /></> : null}
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
          {([["Most frequently recorded drink", preferences.frequentDrink], ["Drink contributing the most UK units", preferences.unitDrink]] as const)
            .filter(([, value]) => value).map(([label, value]) => <div key={label}>
              <dt className="text-slate-600">{label}</dt><dd className="font-semibold">{value}</dd>
            </div>)}
        </dl>
      </section>
      <section aria-label="Seasonal preferences" className="rounded-2xl border border-slate-200/70 bg-white p-3">
        <h3 className="text-sm font-semibold">Seasonal preferences</h3>
        {seasons.length ? <>
          <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Category colours">
            {alcoholCategories.map(([category, colour]) => <li key={category} className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colour }} aria-hidden />{categoryLabel(category)}
            </li>)}
          </ul>
          <div className="mt-3 space-y-3">
            {seasons.map((season) => <div key={season.label} className="text-xs">
              <div className="mb-1 flex justify-between gap-2">
                <h4 className="font-semibold">{season.label}</h4>
                <span className="text-slate-600">{season.complete && covered ? "Complete recorded coverage" : "Partial coverage"}</span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" aria-label={`Recorded quantity share, ${season.label}`}>
                {alcoholCategories.map(([category, colour]) => {
                  const row = season.quantities.find(({ label }) => label === category);
                  return row?.percentage ? <span key={category} className="h-full" role="img"
                    title={`${categoryLabel(category)} · ${row.displayPercentage}%`}
                    aria-label={`${categoryLabel(category)}, ${row.displayPercentage}%`}
                    style={{ width: `${row.percentage}%`, backgroundColor: colour }} /> : null;
                })}
              </div>
              <p className="mt-1 text-slate-600">Most frequently recorded: <strong>{season.frequentDrink}</strong></p>
            </div>)}
          </div>
          {comparison ? <p className="mt-3 text-xs text-slate-600">{comparison} This compares the recorded seasons only.</p> : null}
        </> : <p className="mt-2 text-xs text-slate-600">A season needs recorded quantities on at least two dates.</p>}
      </section>
      <section aria-label="Alcohol insights" className="rounded-2xl border border-slate-200/70 bg-white p-3">
        <h3 className="text-sm font-semibold">Insights</h3>
        <ul className="mt-2 space-y-2 text-xs text-slate-700">
          {summary.monthly ? <li><strong>{periodChange(summary.monthly)}</strong> in known units from {monthLabel(-2)} to {monthLabel(-1)}
            {summary.monthly.partial || !covered ? " · partial records" : ""}. Recorded drinking days: {summary.monthly.previous.drinking} → {summary.monthly.recent.drinking}.
            {covered && summary.monthly.intensity !== null ? ` Units per drinking day changed ${number.format(summary.monthly.intensity)}%.` : ""}</li> : null}
          {weekly.value !== null ? <li>The weekly average is <strong>{weekly.value > 14 ? "above" : weekly.value === 14 ? "at" : "below"}</strong> the 14-unit guideline
            {weekly.partial ? " based on known units" : ""}.</li> : null}
          {summary.eligibleWeeks && covered ? <li><strong>{number.format(100 * summary.withinGuideline / summary.eligibleWeeks)}%</strong> within the guideline
            ({summary.withinGuideline} of {summary.eligibleWeeks} completed weeks with seven known days).</li> : <li>Guideline share unavailable · no adequately recorded completed weeks.</li>}
          {summary.rolling ? <li><strong>{periodChange(summary.rolling)}</strong> in the latest four completed weeks versus the previous four
            {summary.rolling.partial || !covered ? " · known units only" : ""}.</li> : null}
          {summary.commonDays.length ? <li>Most recorded drinking {summary.commonDays.length === 1 ? "day" : "days"}: <strong>{summary.commonDays.join(", ")}</strong> ({summary.commonCount}{summary.commonDays.length > 1 ? " each" : " dates"}).</li> : null}
          {summary.weekendShare !== null ? <li><strong>{number.format(summary.weekendShare)}%</strong> of known units were attributed to Saturday or Sunday.</li> : null}
          {leadingCategory ? <li><strong>{categoryLabel(leadingCategory.label)}</strong> contributed the most known units ({leadingCategory.displayPercentage}%).</li> : null}
          {occasions.average !== null ? <li><strong>{fmt(occasions.average, "UK units")}</strong> per timed occasion with known total. {occasions.heavy} of {occasions.count} reached {HEAVY_ALCOHOL_SESSION_UNITS} units or more
            <AlcoholInfo text={`For this comparison, a heavy occasion means at least ${HEAVY_ALCOHOL_SESSION_UNITS} recorded UK units. Date-only drinks are not counted as sessions.`} /></li> : null}
          {occasions.duration !== null ? <li><strong>{fmt(occasions.duration, "min")}</strong> median duration across {occasions.durationCount} occasions with a recorded finish.</li> : null}
          {occasions.mix ? <li>Timed occasions averaged <strong>{fmt(occasions.mix.mixed, "units")}</strong> with multiple drink types and <strong>{fmt(occasions.mix.single, "units")}</strong> with one type.</li> : null}
        </ul>
      </section>
    </>
  );
}
