"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { alcoholColour } from "./AlcoholOverviewCharts";
import { dateLabel, shiftDay, unitNumber, type OverviewNight } from "./alcoholOverviewModel";
import { reportDate, reportTime, reportingAmounts, reportingBreakdown, reportingDayHours, reportingSessionHours,
  type ReportingDrink, type ReportingHour, type ReportingSession,
} from "./alcoholReporting";
import { alcoholDrinkIcons, alcoholDrinkPalette } from "./alcoholDrinkIcons";

const shortDate = (date: string) => dateLabel(date, { day: "numeric", month: "short" });
const unitsText = ({ units, unknownUnits }: ReturnType<typeof reportingAmounts>) =>
  units === null ? "— u" : unitNumber.format(units) + " u" + (unknownUnits ? " + ?" : "");
const quantityText = ({ quantity, unknownQuantity }: ReturnType<typeof reportingAmounts>) =>
  quantity === null ? "— drinks" : unitNumber.format(quantity) + (quantity === 1 && !unknownQuantity ? " drink" : " drinks") + (unknownQuantity ? " + ?" : "");

function elapsed(start: number, end: number) {
  const minutes = Math.floor((end - start) / 60_000);
  if (!minutes && end > start) return "<1m";
  return [minutes >= 60 ? Math.floor(minutes / 60) + "h" : "", minutes % 60 || minutes === 0 ? minutes % 60 + "m" : ""].filter(Boolean).join(" ");
}

function HourChart({ hours, session }: { hours: ReportingHour[]; session?: ReportingSession }) {
  const [selection, setSelection] = useState<number | null>(null);
  const lastDrink = hours.findLastIndex(hour => hour.drinks.length > 0);
  const active = Math.min(selection ?? Math.max(0, lastDrink), hours.length - 1);
  const hourly = hours.map(hour => reportingAmounts(hour.drinks));
  const maximum = Math.max(1, ...hourly.map(hour => hour.units ?? 0));
  const cumulative = reportingAmounts(hours.slice(0, active + 1).flatMap(hour => hour.drinks));
  const selected = hours[active];
  const estimatedTime = selected.drinks.some(drink => drink.timestampQuality === "estimated");
  const label = session
    ? shortDate(reportDate(selected.start)) + " · " + reportTime(selected.start)
      + (selected.end > selected.start ? "–" + reportTime(selected.end) : "")
    : selected.label;
  return <div className="alc-report-hours">
    <div className="alc-report-readout" aria-live="polite">
      <strong>{estimatedTime ? "~" : ""}{label}</strong>
      <span>{unitsText(hourly[active])} <small>hour</small></span>
      <span>{unitsText(cumulative)} <small>cumulative</small></span>
    </div>
    <div className="alc-report-scroll">
      <div className="alc-report-grid" role="group" aria-label={session ? "Session hours" : "24 calendar hours"}
        style={{ gridTemplateColumns: "repeat(" + hours.length + ", minmax(0, 1fr))", minWidth: session ? hours.length * 16 : undefined }}>
        {hours.map((hour, index) => {
          const amount = hourly[index].units ?? 0;
          const midnight = !!session && index > 0 && reportDate(hour.start) !== reportDate(hours[index - 1].start);
          return <button type="button" key={hour.start} className="alc-report-hour" data-midnight={midnight || undefined}
            aria-pressed={index === active}
            aria-label={(session ? shortDate(reportDate(hour.start)) + ", " : "") + hour.label + ", " + unitsText(hourly[index])}
            onClick={() => setSelection(index)}>
            {midnight ? <small className="alc-report-midnight" aria-hidden>00</small> : null}
            <span style={{ height: Math.max(3, amount / maximum * 54), background: amount > 0 ? alcoholColour(amount) : undefined }} />
          </button>;
        })}
      </div>
      <div className="alc-report-axis" aria-hidden style={{ minWidth: session ? hours.length * 16 : undefined }}>
        {session ? <><span>{reportTime(session.start)}</span><span>{reportTime(session.end)}</span></> : <><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></>}
      </div>
    </div>
  </div>;
}

export function AlcoholDayHours({ date, drinks }: { date: string; drinks: readonly ReportingDrink[] }) {
  return <HourChart key={date} hours={reportingDayHours(drinks, date)} />;
}

export function AlcoholDayHoursPanel({ days, drinks, today }: { days: readonly OverviewNight[]; drinks: readonly ReportingDrink[]; today: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const first = [drinks[0]?.localDay, days[0]?.date, today].filter((date): date is string => !!date).sort()[0];
  const lastRecorded = drinks.at(-1)?.localDay ?? days.at(-1)?.date ?? today;
  const date = selected ?? (lastRecorded < today ? lastRecorded : today);
  return <div className="alc-report-panel">
    <div className="alc-scrub-nav">
      <button type="button" className="alc-round" aria-label="Previous day" disabled={date <= first} onClick={() => setSelected(shiftDay(date, -1))}><ChevronLeft size={17} /></button>
      <strong aria-live="polite">{shortDate(date)}</strong>
      <button type="button" className="alc-round" aria-label="Next day" disabled={date >= today} onClick={() => setSelected(shiftDay(date, 1))}><ChevronRight size={17} /></button>
    </div>
    <AlcoholDayHours date={date} drinks={drinks} />
    {days.some(day => day.date === date) && !drinks.some(drink => drink.localDay === date)
      ? <p className="alc-muted">Times unavailable</p> : null}
  </div>;
}

export function AlcoholSessionReport({ sessions }: { sessions: readonly ReportingSession[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const index = Math.max(0, Math.min(selected ?? sessions.length - 1, sessions.length - 1));
  const session = sessions[index];
  if (!session) return <section className="alc-panel" aria-label="Alcohol sessions"><p className="alc-muted">No timed drinks</p></section>;
  const totals = reportingAmounts(session.drinks);
  const span = reportDate(session.start) !== reportDate(session.end);
  const startTime = (session.drinks[0].timestampQuality === "estimated" ? "~" : "") + reportTime(session.start);
  const endTime = (session.drinks.at(-1)?.timestampQuality === "estimated" ? "~" : "") + reportTime(session.end);
  return <section className="alc-panel alc-report-panel" aria-label="Alcohol sessions">
    <div className="alc-scrub-nav">
      <button type="button" className="alc-round" aria-label="Previous session" disabled={index === 0} onClick={() => setSelected(index - 1)}><ChevronLeft size={17} /></button>
      <strong aria-live="polite">{shortDate(reportDate(session.start))}{span ? "–" + shortDate(reportDate(session.end)) : ""}</strong>
      <button type="button" className="alc-round" aria-label="Next session" disabled={index >= sessions.length - 1} onClick={() => setSelected(index + 1)}><ChevronRight size={17} /></button>
    </div>
    <div className="alc-session-totals">
      <strong>{unitsText(totals)}</strong><span>{quantityText(totals)}</span><span>{elapsed(session.start, session.end)}</span>
      <small aria-label={"First drink " + startTime + ", last drink " + endTime}>{startTime}–{endTime}</small>
    </div>
    <HourChart key={session.start + ":" + session.end} hours={reportingSessionHours(session)} session={session} />
    <ul className="alc-session-breakdown" aria-label="Drink-type breakdown">
      {reportingBreakdown(session.drinks).map(group => {
        const Icon = alcoholDrinkIcons[group.category];
        const [label, colour] = alcoholDrinkPalette[group.category];
        return <li key={group.category}><Icon size={14} color={colour} aria-hidden /><span>{label}</span><strong>{unitsText(group)}</strong></li>;
      })}
    </ul>
  </section>;
}
