"use client";

import { Archive, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown, Coffee, Layers, Pill, Search, Smile, SmilePlus, Tablets, Wine } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { filterHistory, historyBoundary, historyClockPosition, historySummary, type HistoryDay, type HistoryFilters, type HistorySignal } from "./historyModel";
import "./history.css";

const signals = {
  vyvanse: { label: "Vyvanse", icon: Pill },
  prozac: { label: "Fluoxetine", icon: Tablets },
  caffeine: { label: "Caffeine", icon: Coffee },
  alcohol: { label: "Alcohol", icon: Wine },
  feelings: { label: "Feelings", icon: Smile },
  creatine: { label: "Creatine archive", icon: Archive },
  other: { label: "Other", icon: Layers },
};
const signalKeys = Object.keys(signals) as HistorySignal[];
const periods = ["Week", "Month", "Year", "All"] as const;
const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const shortDayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

export function SignalsHistory({ days, today, filters, setFilters, colours, loading, incomplete, pairing, onFeelings, fadingId }: {
  days: HistoryDay[];
  today: string;
  filters: HistoryFilters;
  setFilters: (filters: HistoryFilters) => void;
  colours: Record<HistorySignal, string>;
  loading: boolean;
  incomplete: boolean;
  pairing?: ReactNode;
  onFeelings: () => void;
  fadingId: string | null;
}) {
  const [searchOpen, setSearchOpen] = useState(Boolean(filters.query));
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const [expandDefault, setExpandDefault] = useState<boolean | null>(null);
  const visible = filterHistory(days, filters, today);
  const expanded = (date: string) => expandedDays[date] ?? expandDefault ?? date === today;
  const allExpanded = visible.length > 0 && visible.every(day => expanded(day.date));
  const anchor = filters.date || today;
  const start = historyBoundary(anchor, filters.period);
  const end = historyBoundary(historyBoundary(anchor, filters.period, 1), "Day", -1);
  const periodLabel = filters.period === "Year" ? anchor.slice(0, 4)
    : filters.period === "Month" ? new Date(anchor + "T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : filters.period === "Week" ? start.slice(8) + "/" + start.slice(5, 7) + " – " + end.slice(8) + "/" + end.slice(5, 7) + "/" + end.slice(0, 4)
    : dayFormat.format(new Date(anchor + "T12:00:00"));
  const selectSignal = (signal: HistorySignal) => {
    setFilters({ ...filters, signals: filters.signals.includes(signal) ? filters.signals.filter(key => key !== signal) : [...filters.signals, signal] });
  };

  return <section className="signal-history" aria-label="Signals History">
    <div className="signal-history-controls">
      <div className="signal-history-dock" role="group" aria-label="Filter signals">
        <button type="button" aria-pressed={!filters.signals.length} onClick={() => setFilters({ ...filters, signals: [] })}>
          <Layers aria-hidden /><span>All</span>
        </button>
        {signalKeys.filter(key => key !== "other").map(key => {
          const { label, icon: Icon } = signals[key];
          return <button key={key} type="button" aria-label={label} title={label} aria-pressed={filters.signals.includes(key)}
            style={{ "--tone": colours[key] } as CSSProperties} onClick={() => selectSignal(key)}>
            <Icon aria-hidden />
          </button>;
        })}
      </div>
      <div className="signal-history-navigation">
        <div className="signal-history-periods" role="group" aria-label="Date range">
          {periods.map(period => <button key={period} type="button" aria-pressed={filters.period === period}
            onClick={() => setFilters({ ...filters, period })}>{period}</button>)}
        </div>
        <div className="signal-history-tools">
          <button type="button" aria-label={filters.query && !searchOpen ? "Show active history search" : "Search history"}
            aria-expanded={searchOpen} data-active={Boolean(filters.query)} onClick={() => setSearchOpen(open => !open)}><Search aria-hidden /></button>
          <label className="signal-history-calendar" data-active={filters.period === "Day"}>
            <CalendarDays aria-hidden />
            <input type="date" aria-label="Jump to date" value={filters.period === "Day" ? anchor : ""} onChange={event => {
              if (event.target.value) setFilters({ ...filters, date: event.target.value, period: "Day" });
            }} />
          </label>
          <button type="button" aria-label={allExpanded ? "Collapse all" : "Expand all"} disabled={!visible.length} onClick={() => {
            setExpandedDays({});
            setExpandDefault(!allExpanded);
          }}>{allExpanded ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />}</button>
          <button type="button" aria-label="Custom feelings" onClick={onFeelings}><SmilePlus aria-hidden /></button>
        </div>
      </div>
      {searchOpen ? <label className="signal-history-search"><Search size={15} aria-hidden />
        <input type="search" aria-label="Search history" placeholder="Search" value={filters.query} onChange={event => setFilters({ ...filters, query: event.target.value })} />
      </label> : null}
      {filters.period !== "All" ? <div className="signal-history-step">
        <button type="button" aria-label="Previous period" onClick={() => setFilters({ ...filters, date: historyBoundary(anchor, filters.period, -1) })}><ChevronLeft size={16} aria-hidden /></button>
        <span aria-live="polite">{periodLabel}</span>
        <button type="button" aria-label="Next period" onClick={() => setFilters({ ...filters, date: historyBoundary(anchor, filters.period, 1) })}><ChevronRight size={16} aria-hidden /></button>
      </div> : null}
    </div>
    {pairing}
    {loading ? <p className="signal-history-status" role="status">Loading history…</p> : null}
    {incomplete ? <p className="signal-history-status" role="status">Some history is unavailable.</p> : null}
    {!visible.length && !loading ? <p className="signal-history-status">{incomplete || pairing ? "No available records match these filters." : "No records match these filters."}</p> : null}
    <div className="signal-history-days">
      {visible.map(day => {
        const open = expanded(day.date);
        const dateLabel = dayFormat.format(new Date(day.date + "T12:00:00"));
        const shortDate = day.date.slice(0, 4) === today.slice(0, 4) ? shortDayFormat.format(new Date(day.date + "T12:00:00")) : dateLabel;
        const timeline = day.records.flatMap(record => {
          if (!record.timestamp) return [];
          const position = historyClockPosition(record.timestamp);
          return position === null ? [] : [{ record, position }];
        });
        return <article key={day.date} className="signal-history-day">
          <button className="signal-history-day-toggle" type="button" aria-expanded={open} aria-controls={"signal-history-" + day.date}
            aria-describedby={"signal-summary-" + day.date}
            aria-label={(day.date === today ? "Today, " : "") + dateLabel}
            onClick={() => setExpandedDays(previous => ({ ...previous, [day.date]: !open }))}>
            <span className="signal-history-date"><span>{day.date === today ? "Today" : shortDate}</span>{day.date === today ? <small>{shortDate}</small> : null}<ChevronDown size={16} aria-hidden /></span>
            <span className="signal-history-summary" id={"signal-summary-" + day.date}>
              {signalKeys.map(key => {
                const summary = historySummary(day, key);
                if (summary === null) return null;
                const { label, icon: Icon } = signals[key];
                return <span key={key} style={{ "--tone": colours[key] } as CSSProperties}>
                  <Icon aria-hidden /><span className="sr-only">{label}: </span>{summary}
                </span>;
              })}
            </span>
            {timeline.length ? <span aria-hidden className="signal-history-clock">
              {signalKeys.filter(key => timeline.some(mark => mark.record.signal === key)).map(key => <span key={key} className="signal-history-lane" style={{ "--tone": colours[key] } as CSSProperties}>
                {timeline.filter(mark => mark.record.signal === key).map(({ record, position }) => <i key={record.id} style={{ left: position + "%" }} />)}
              </span>)}
              <span className="signal-history-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></span>
            </span> : null}
          </button>
          <div className="signal-history-entries" id={"signal-history-" + day.date} hidden={!open}>
            {day.records.map(record => {
              const Icon = signals[record.signal].icon;
              const detail = <>
                {record.timestamp && historyClockPosition(record.timestamp) !== null ?
                  <time className="signal-history-time" dateTime={record.timestamp} title={record.timestamp}>
                    {record.timeEstimated ? "~" : ""}{timeFormat.format(new Date(record.timestamp))}
                  </time> : <span className="signal-history-time" aria-label="Time unavailable">—</span>}
                <Icon aria-hidden style={{ color: colours[record.signal] }} /><span>{record.title}</span>
              </>;
              return record.open ? <button type="button" key={record.id} onClick={record.open} data-fading={record.id === fadingId || undefined}>{detail}<ChevronRight aria-hidden /></button>
                : <div key={record.id}>{detail}</div>;
            })}
            {day.alcohol && !day.records.some(record => record.signal === "alcohol" && record.includedInAlcoholTotal !== false) ?
              <p className="signal-history-status">Individual alcohol records unavailable for this day.</p> : null}
          </div>
        </article>;
      })}
    </div>
  </section>;
}
