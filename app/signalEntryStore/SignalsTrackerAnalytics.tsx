"use client";

import { useState } from "react";
import { Amphora, Apple, Beer, ChevronLeft, ChevronRight, CupSoda, GlassWater, Martini, Wine } from "lucide-react";
import { ALCOHOL_HISTORY_COLOUR } from "./alcoholHistory";
import {
  rankTrackerDrinks, trackerAnalytics, trackerChartTicks, trackerDrinkCategory, trackerRange, typicalTrackerTime, type TrackerBar, type TrackerDay,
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
  reconstructedDates?: ReadonlySet<string>;
  covered: boolean;
};

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const fmt = (value: number | null, unit = "") => value === null ? "—" : `${number.format(value)}${unit ? ` ${unit}` : ""}`;
const periodLabel = (date: string, period: TrackerPeriod) => new Intl.DateTimeFormat("en", {
  timeZone: "UTC", year: "numeric", ...(period === "year" ? {} : { month: period === "week" ? "short" : "long" }),
  ...(period === "week" ? { day: "numeric" } : {}),
}).format(new Date(date + "T00:00:00Z"));

const chartNumber = new Intl.NumberFormat("en", { maximumFractionDigits: 12 });
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type ChartAxis = "week" | "month" | "year" | "buckets";

function chartPointDescription(bar: TrackerBar, unit: string) {
  if (bar.future) return `${bar.label}: Future`;
  if (bar.value === null) return `${bar.label}: ${bar.incomplete ? "Quantity unknown" : "Data unavailable"}`;
  const value = `${chartNumber.format(bar.value)} ${unit}`;
  if (bar.incomplete) return `${bar.label}: ${value} known, quantity incomplete`;
  return `${bar.label}: ${value}${bar.partial ? " (partial data)" : ""}`;
}

function BarChart({ title, bars, colour, unit, threshold, axis = "buckets" }: {
  title: string; bars: TrackerBar[]; colour: string; unit: string; threshold?: number; axis?: ChartAxis;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  if (!bars.length) return null;
  const ticks = trackerChartTicks(bars, threshold);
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
      <p className="text-xs text-slate-500">{threshold === undefined ? unit : `${unit} · dashed line at ${threshold}`}</p>
      <div className="mt-3 flex items-start gap-1">
        <div className="relative h-24 min-w-7 shrink-0 text-right text-[9px] tabular-nums text-slate-600">
          {ticks.map((tick) => <span key={tick} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${100 - 100 * tick / max}%` }}>{chartNumber.format(tick)}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pt-px">
          <div className="relative grid h-24 min-w-full" style={{ gridTemplateColumns: columns }}>
            {ticks.map((tick) => <div key={tick} aria-hidden className={`pointer-events-none absolute inset-x-0 border-t ${tick ? "border-slate-100" : "border-slate-300"}`} style={{ bottom: `${100 * tick / max}%` }} />)}
            {threshold !== undefined ? <div data-chart-reference={threshold} aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-slate-600" style={{ bottom: `${100 * threshold / max}%` }} /> : null}
            {bars.map((bar) => {
              const description = chartPointDescription(bar, unit);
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
                      style={{ height: bar.value ? `${100 * bar.value / max}%` : "2px", backgroundColor: bar.value ? colour : "#94a3b8", opacity: bar.partial ? 0.55 : 1 }} />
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
        {active ? chartPointDescription(active, unit) : "Select a date or period for details."}
      </p>
      {hasUnknown || hasPartial ? <p className="mt-0.5 text-[10px] text-slate-500">
        {hasUnknown ? "Dots mark unavailable values." : ""}{hasUnknown && hasPartial ? " " : ""}{hasPartial ? "Muted bars show partial totals." : ""}
      </p> : null}
    </section>
  );
}

function Breakdown({ title, bars, colour, unit }: { title: string; bars: TrackerBar[]; colour: string; unit: string }) {
  const max = Math.max(1, ...bars.map((bar) => bar.value ?? 0));
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {bars.length ? (
        <ul className="mt-2 grid gap-2">
          {bars.map((bar) => <li key={bar.key} className="grid gap-1 text-xs text-slate-600">
            <div className="flex items-start justify-between gap-2"><span className="min-w-0 break-words">{bar.label}</span><span className="shrink-0 tabular-nums">{fmt(bar.value, unit === "drinks" && bar.value === 1 ? "drink" : unit)}{bar.partial ? " + unknown" : ""}</span></div>
            <div className="h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ backgroundColor: colour, width: `${100 * (bar.value ?? 0) / max}%` }} /></div>
          </li>)}
        </ul>
      ) : <p className="mt-1 text-xs text-slate-500">No detailed entries in this period.</p>}
    </section>
  );
}

function DrinkLeaderboard({ bars, metric, onMetric }: {
  bars: TrackerBar[]; metric: "quantity" | "units"; onMetric: (value: "quantity" | "units") => void;
}) {
  const icons = { wine: Wine, beer: Beer, cider: Apple, cocktail: Martini, spirit: GlassWater, vermouth: Amphora, other: CupSoda };
  const max = bars[0]?.value || 1;
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200/70 bg-white p-3" aria-label="Most popular drinks">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Most popular drinks</h3>
        <div className="flex rounded-full bg-slate-100 p-0.5 text-xs" role="group" aria-label="Drink breakdown measure">
          {([["quantity", "Quantity"], ["units", "UK units"]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={metric === id} onClick={() => onMetric(id)}
              className={`min-h-8 rounded-full px-3 ${metric === id ? "bg-slate-900 text-white" : "text-slate-600"}`}>{label}</button>
          ))}
        </div>
      </div>
      {bars.length ? (
        <ol className="mt-2 divide-y divide-slate-100">
          {bars.map((bar, index) => {
            const Icon = icons[trackerDrinkCategory(bar.label)];
            const unit = metric === "units" ? "UK units" : bar.value === 1 ? "drink" : "drinks";
            return (
              <li key={bar.key} className="grid grid-cols-[1.25rem_2rem_minmax(0,1fr)] items-center gap-2 py-2.5 text-xs">
                <span aria-label={`Rank ${index + 1}`} className="text-center font-medium tabular-nums text-slate-500">{index + 1}</span>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#a63d6014]" style={{ color: ALCOHOL_HISTORY_COLOUR }}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 break-words font-medium text-slate-900">{bar.label}</span>
                    <span className="shrink-0 text-right tabular-nums text-slate-600">
                      {bar.value === null ? "Unknown" : fmt(bar.value, unit) + (bar.partial ? " + unknown" : "")}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100" aria-hidden>
                    <div className="h-full rounded-full" style={{ backgroundColor: ALCOHOL_HISTORY_COLOUR, width: `${100 * (bar.value ?? 0) / max}%` }} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="mt-1 text-xs text-slate-500">No detailed entries in this period.</p>}
    </section>
  );
}

export default function SignalsTrackerAnalytics({ signal, colour, today, days, records, alcoholSessions = [], reconstructedDates, covered }: Props) {
  const [period, setPeriod] = useState<TrackerPeriod>("week");
  const [offset, setOffset] = useState(0);
  const [drinkMetric, setDrinkMetric] = useState<"quantity" | "units">("units");
  const range = trackerRange(today, period, offset);
  const model = trackerAnalytics(days, range, today, signal, covered);
  const inRange = (date: string) => date >= range.start && date <= range.end && date <= today;
  const selectedRecords = records.filter((record) => inRange(record.date)).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const unit = signal === "alcohol" ? "UK units" : signal === "creatine" ? "g" : "mg";
  const consumption = signal === "alcohol" || signal === "caffeine";
  const entriesByDay = new Map<string, TrackerRecord[]>();
  for (const record of selectedRecords) {
    const group = entriesByDay.get(record.date) ?? [];
    group.push(record);
    entriesByDay.set(record.date, group);
  }

  const detailsUnavailable = signal === "alcohol" && (!covered || [...(reconstructedDates ?? [])].some(inRange));
  const sessions = alcoholSessions.filter((session) => inRange(session.date));
  const metrics: [string, string][] = [];
  if (signal === "alcohol") {
    metrics.push(["Total UK units consumed", fmt(model.total, unit) + (model.total !== null && model.partial ? " known" : "")],
      ["Average per drinking day", fmt(model.average, unit)], ["Drinking days", fmt(model.activeDays)],
      ["Alcohol-free days", fmt(model.inactiveDays)], ["Longest alcohol-free streak", fmt(model.longest, "days")]);
    if (!detailsUnavailable) metrics.push(
      ["Typical session start", typicalTrackerTime(sessions.map((session) => session.start)) ?? "—"],
      ["Typical session finish", typicalTrackerTime(sessions.flatMap((session) => session.end ? [session.end] : [])) ?? "—"],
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

  const breakdown = new Map<string, TrackerBar>();
  if (signal === "caffeine") for (const record of selectedRecords) {
    const label = record.label ?? "Coffee type unspecified";
    const bar = breakdown.get(label) ?? { key: label, label, value: null };
    const value = record.amount;
    if (value === null) bar.partial = true;
    else bar.value = (bar.value ?? 0) + value;
    breakdown.set(label, bar);
  }

  const dayOrMonth = period === "year" ? "month" : "day";
  const frequency = !consumption && signal !== "creatine";
  return (
    <section aria-label="Tracker analytics" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-950">Analytics</h2>
        <div className="flex rounded-full bg-slate-100 p-0.5" role="group" aria-label="Analytics period">
          {(["week", "month", "year"] as const).map((id) => <button key={id} type="button" aria-pressed={period === id}
            onClick={() => { setPeriod(id); setOffset(0); }}
            className={`min-h-8 rounded-full px-3 text-xs capitalize ${period === id ? "bg-slate-900 text-white" : "text-slate-600"}`}>{id}</button>)}
        </div>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-1 text-xs">
        <button type="button" aria-label="Previous period" onClick={() => setOffset(offset - 1)} className="grid h-9 w-9 place-items-center rounded-full border border-slate-200"><ChevronLeft className="h-4 w-4" /></button>
        <span className="min-w-0 text-center font-medium">{periodLabel(range.start, period)}{period === "week" ? ` – ${periodLabel(range.end, period)}` : ""}</span>
        <button type="button" aria-label="Current period" onClick={() => setOffset(0)} className="shrink-0 rounded-full bg-slate-100 px-2 py-2">Current</button>
        <button type="button" aria-label="Next period" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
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
            unit={frequency ? "days" : unit} axis={period} />
        </div>
        {period === "month" && signal !== "alcohol" ? (
          <BarChart key={`weekly-${range.start}`} title={frequency ? "Weekly logging frequency" : "Weekly consumption"}
            bars={model.bars("week", frequency ? "days" : "amount")} colour={colour} unit={frequency ? "days" : unit} />
        ) : null}
        {consumption ? <BarChart key={`weekday-${range.start}`} title={signal === "alcohol" ? "Weekday drinking patterns" : "Weekday consumption"}
          bars={model.bars("weekday", signal === "alcohol" ? "days" : "amount")} colour={colour}
          unit={signal === "alcohol" ? "drinking days" : unit} /> : null}
        {signal === "alcohol" ? (
          <BarChart key={`guideline-${period}-${range.start}`} title="Weekly consumption vs UK 14-unit guideline"
            bars={model.guideline} colour={colour} unit={unit} threshold={14} />
        ) : null}
      </div>
      {signal === "caffeine" ? (
        <Breakdown title="Coffee type breakdown" bars={[...breakdown.values()].sort((a, b) => (b.value ?? -1) - (a.value ?? -1))} colour={colour} unit={unit} />
      ) : null}
      {signal === "alcohol" && !detailsUnavailable ? (
        <DrinkLeaderboard bars={rankTrackerDrinks(records, range, today, drinkMetric)} metric={drinkMetric} onMetric={setDrinkMetric} />
      ) : null}
      {detailsUnavailable ? <p className="text-xs text-slate-500">Drink types, quantities and typical session times need detailed records for this period.</p> : null}
    </section>
  );
}
