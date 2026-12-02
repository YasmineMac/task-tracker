"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, Coffee, CupSoda, Droplet, Leaf, Martini } from "lucide-react";
import { alcoholDrinkIcons } from "./alcoholDrinkIcons";
import { ALCOHOL_HISTORY_COLOUR } from "./alcoholHistory";
import {
  rankTrackerDrinks, trackerAnalytics, trackerChartTicks, trackerDrinkCategory, trackerDrinkRange, trackerDrinkShares, trackerRange, trackerShotEquivalents, typicalTrackerTime, type TrackerBar, type TrackerDay,
  type TrackerPeriod, type TrackerRecord, type TrackerSignal,
} from "./trackerAnalytics";

type Session = { date: string; start: string; end: string | null };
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
type ChartAxis = "week" | "month" | "year" | "buckets";

function chartPointDescription(bar: TrackerBar, unit: string, shots: boolean) {
  if (bar.future) return `${bar.label}: Future`;
  if (bar.value === null) return `${bar.label}: ${bar.incomplete ? "Quantity unknown" : "Data unavailable"}`;
  const value = shots ? `${shotNumber.format(trackerShotEquivalents(bar.value))} shot equivalents (${chartNumber.format(bar.value)} mg)`
    : `${chartNumber.format(bar.value)} ${unit}`;
  if (bar.incomplete) return `${bar.label}: ${value} known, quantity incomplete`;
  return `${bar.label}: ${value}${bar.partial ? " (partial data)" : ""}`;
}

function BarChart({ title, bars, colour, unit, threshold, axis = "buckets", shots = false }: {
  title: string; bars: TrackerBar[]; colour: string; unit: string; threshold?: number; axis?: ChartAxis; shots?: boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  if (!bars.length) return null;
  const plotAmount = shots ? trackerShotEquivalents : (amount: number) => amount;
  const ticks = trackerChartTicks(shots ? bars.map((bar) => ({ ...bar, value: bar.value === null ? null : plotAmount(bar.value) })) : bars, threshold);
  const max = ticks.at(-1)!;
  const active = bars.find((bar) => bar.key === (hovered ?? picked));
  const dense = axis === "month";
  const sparseLabels = axis === "buckets" && bars.length > 8;
  const columns = `repeat(${bars.length}, minmax(${sparseLabels ? 16 : 0}px, 1fr))`;
  const hasUnknown = bars.some((bar) => !bar.future && bar.value === null);
  const hasPartial = bars.some((bar) => bar.value !== null && bar.partial);
  return (
    <section aria-label={title} className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <div className="mt-3 flex items-start gap-1">
        <div className="relative h-24 min-w-7 shrink-0 text-right text-[9px] tabular-nums text-slate-600">
          {ticks.map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - 100 * tick / max}%` }}>{(shots ? shotNumber : chartNumber).format(tick)}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pt-px">
          <div className="relative grid h-24 min-w-full" style={{ gridTemplateColumns: columns }}>
            {ticks.map((tick) => <div key={tick} aria-hidden className={`pointer-events-none absolute inset-x-0 border-t ${tick ? "border-slate-100" : "border-slate-300"}`} style={{ bottom: `${100 * tick / max}%` }} />)}
            {threshold !== undefined ? <div data-chart-reference={threshold} aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-slate-600" style={{ bottom: `${100 * threshold / max}%` }} /> : null}
            {bars.map((bar) => {
              const description = chartPointDescription(bar, unit, shots);
              const selected = picked === bar.key;
              return (
                <button key={bar.key} type="button" aria-label={description} aria-pressed={selected}
                  data-chart-slot={bar.key} data-chart-state={bar.future ? "future" : bar.value === null ? bar.incomplete ? "unknown" : "unavailable" : bar.partial ? "partial" : bar.value === 0 ? "zero" : "recorded"}
                  onClick={() => setPicked(selected ? null : bar.key)}
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(bar.key); }}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(bar.key)} onBlur={() => setHovered(null)}
                  className={`relative flex h-full min-w-0 items-end justify-center rounded-t-sm focus-visible:outline focus-visible:outline-1 focus-visible:outline-slate-600 ${selected || hovered === bar.key ? "bg-slate-100/70" : ""}`}>
                  {bar.future ? null : bar.value === null ? (
                    <span aria-hidden className={`mb-1 h-1.5 w-1.5 shrink-0 rounded-full border ${bar.incomplete ? "border-dashed border-slate-500" : "border-slate-300"}`} />
                  ) : (
                    <span data-chart-bar aria-hidden className="w-3/5 max-w-[22px] rounded-t-sm"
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
                {!sparseLabels || index % Math.ceil(bars.length / 7) === 0
                  ? <span className={`absolute whitespace-nowrap ${sparseLabels ? "left-0" : "left-1/2 -translate-x-1/2"} ${dense && index % 2 ? "top-3" : "top-0.5"}`}>{label}</span>
                  : null}
              </span>;
            })}
          </div>
        </div>
      </div>
      <p aria-live="polite" className="min-h-4 text-[11px] text-slate-600">
        {active ? chartPointDescription(active, unit, shots) : "Select a date or period for details."}
      </p>
      {hasUnknown || hasPartial ? <p className="mt-0.5 text-[10px] text-slate-500">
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
          <div className={`mx-auto mt-4 grid max-w-lg items-center gap-4 sm:gap-6 ${total > 0 ? alcohol ? "grid-cols-[minmax(84px,1fr)_minmax(0,2fr)]" : "grid-cols-[minmax(112px,2fr)_minmax(0,3fr)] sm:grid-cols-[minmax(144px,2fr)_minmax(0,3fr)]" : ""}`}>
            {total > 0 ? <div className="relative grid aspect-square w-full max-w-[190px] place-items-center justify-self-center rounded-full" data-drink-doughnut aria-hidden
              style={{ background: stops.length === 1 ? paletteFor(shares.find(({ percentage }) => percentage)!.key) : `conic-gradient(${stops.join(", ")})` }}>
              <div className="aspect-square w-[58%] rounded-full bg-white" data-drink-doughnut-hole />
            </div> : null}
            <ul className="grid min-w-0 gap-1.5">
              {shares.map((share) => {
                const Icon = alcohol ? alcoholDrinkIcons[share.category ?? trackerDrinkCategory(share.label)] : coffeeLegendIcon(share.label);
                const value = share.displayPercentage === null ? share.value === null ? "Unknown" : "—" : `${number.format(share.displayPercentage)}%`;
                return (
                  <li key={share.key} className="flex min-w-0 items-center gap-1.5 text-xs">
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: paletteFor(share.key) }} aria-hidden />
                    <span className="min-w-0 flex-1 break-words text-slate-800">{share.label}</span>
                    <span className="shrink-0 text-right tabular-nums text-slate-600">{value}</span>
                  </li>
                );
              })}
              {hasPartial ? (
                <li className="flex items-center gap-1.5 text-xs text-slate-600">
                  <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>Unknown amounts</span>
                </li>
              ) : null}
            </ul>
          </div>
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
  const metrics: [string, string][] = [];
  if (signal === "alcohol") {
    metrics.push(["Total UK units consumed", fmt(model.total, unit) + (model.total !== null && model.partial ? " known" : "")],
      ["Average per drinking day", fmt(model.average, unit)], ["Drinking days", fmt(model.activeDays)],
      ["Alcohol-free days", fmt(model.inactiveDays)], ["Longest alcohol-free streak", fmt(model.longest, "days")]);
    metrics.push(
      ["Typical session start", typicalTrackerTime(sessions.map((session) => session.start)) ?? "Unavailable"],
      ["Typical session finish", typicalTrackerTime(sessions.flatMap((session) => session.end ? [session.end] : [])) ?? "Unavailable"],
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
        {metrics.map(([label, value]) => <div key={label} className="min-w-0 rounded-2xl border border-slate-200/70 bg-white px-3 py-2.5">
          <dt className="text-[11px] text-slate-600">{label}</dt>
          <dd className="mt-1 break-words text-base font-semibold tabular-nums text-slate-950" style={{ borderLeft: `2px solid ${colour}`, paddingLeft: 7 }}>{value}</dd>
        </div>)}
      </dl>
      <div className={`grid min-w-0 gap-2 ${consumption ? "md:grid-cols-2" : ""}`}>
        <div className={`min-w-0 ${consumption ? "md:col-span-2" : ""}`}>
          <BarChart key={`main-${period}-${range.start}`} title={frequency ? "Logging frequency" : "Consumption over time"}
            bars={model.bars(dayOrMonth, frequency ? "days" : "amount")} colour={colour}
            unit={frequency ? "days" : unit} axis={period} shots={signal === "caffeine"} />
        </div>
        {period === "month" && signal !== "alcohol" ? (
          <BarChart key={`weekly-${range.start}`} title={frequency ? "Weekly logging frequency" : "Weekly consumption"}
            bars={model.bars("week", frequency ? "days" : "amount")} colour={colour} unit={frequency ? "days" : unit} />
        ) : null}
        {consumption ? <BarChart key={`weekday-${range.start}`} title={signal === "alcohol" ? "Weekday drinking patterns" : "Weekday consumption"}
          bars={model.bars("weekday", signal === "alcohol" ? "days" : "amount")} colour={colour}
          unit={signal === "alcohol" ? "drinking days" : unit} shots={signal === "caffeine"} /> : null}
        {signal === "alcohol" ? (
          <BarChart key={`guideline-${period}-${range.start}`} title="Weekly consumption vs UK 14-unit guideline"
            bars={model.guideline} colour={colour} unit={unit} threshold={14} />
        ) : null}
      </div>
      {coffee ? <DrinkDoughnut title="Coffee type breakdown" bars={coffee} basis="quantity" /> : null}
      {signal === "alcohol" && (records.some(({ date }) => inBreakdownRange(date)) || !detailsUnavailable) ? (
        <DrinkDoughnut title="Alcohol breakdown" bars={rankTrackerDrinks(records, breakdownRange, today, drinkMetric)}
          basis={drinkMetric} alcohol onMetric={setDrinkMetric} />
      ) : null}
      {detailsUnavailable ? <p className="text-xs text-slate-500">Drink details are unavailable for part or all of this period.</p> : null}
    </section>
  );
}
