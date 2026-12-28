"use client";

import { useState } from "react";
import { Bell, EyeOff, Star } from "lucide-react";
import type { GoogleCalendarEvent } from "../googleCalendar/googleCalendarTypes";
import { PlannerCategoryIcon } from "./PlannerClassification";
import { classifyPlannerItem, normalizePlannerTitle, PLANNER_CATEGORIES, plannerForeground, plannerIdentity, type PlannerPreference, type PlannerPreferences, type SemanticCategory } from "./plannerSemantics";

const dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const timedLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function ImportedEventPopup({ event, preferences, ready, pairing, save, onHide, reminded, reminderBusy, reminderError, onReminder }: {
  event: GoogleCalendarEvent;
  preferences: PlannerPreferences;
  ready: boolean;
  pairing: React.ReactNode;
  save: (key: string, value: PlannerPreference | null) => Promise<boolean>;
  onHide: () => void;
  reminded: boolean;
  reminderBusy: boolean;
  reminderError: string | null;
  onReminder: () => void;
}) {
  const item = { sourceType: "google_event" as const, event };
  const { event: identity } = plannerIdentity(item);
  const alias = preferences["alias:" + identity];
  const title = event.plannerOriginalTitle ?? event.title;
  const savedTitle = alias?.kind === "alias" ? alias.label : title;
  const [draft, setDraft] = useState(savedTitle);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const classification = classifyPlannerItem(item, preferences);
  const important = preferences["important:" + identity]?.kind === "important";
  const allDay = (date: string) => dateLabel.format(new Date(date + "T12:00:00"));
  const timed = (date: string) => timedLabel.format(new Date(date));

  async function commitTitle() {
    const value = draft.trim();
    if (!value || value === savedTitle) { setDraft(savedTitle); return; }
    setNote("");
    if (!await save("alias:" + identity, value === title ? null : { kind: "alias", label: value })) {
      setDraft(savedTitle);
      setNote("Can’t save the display title yet.");
    }
  }

  async function chooseCategory(category: SemanticCategory) {
    setNote(""); setBusy(true);
    try {
      // Choosing Travel makes it a trip (unless it's a flight), so it gets the passive trip styling and icon.
      const value = { category, type: category === "travel" && classification.type !== "flight" ? "trip" as const : classification.type };
      if (!await save("event:" + identity, { kind: "event", label: title, classification: value })) {
        setNote("Can’t save this category yet."); return;
      }
      const keyword = normalizePlannerTitle(title);
      if (keyword && !await save("title:" + keyword, { kind: "title", label: title, classification: value, effectiveAfter: Date.now() })) {
        setNote("Category saved. Couldn’t remember the title rule.");
      }
    } finally { setBusy(false); }
  }

  return <div className="grid gap-3">
    <label className="sr-only" htmlFor="imported-event-title">Event title</label>
    <input id="imported-event-title" value={draft} onChange={e => setDraft(e.target.value)} onBlur={() => void commitTitle()}
      onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} disabled={!ready} maxLength={512}
      className="min-h-11 w-full min-w-0 rounded-xl bg-slate-50 px-3 text-base font-semibold" />
    <p className="text-sm text-slate-600">{event.allDay && event.startDate
      ? `${allDay(event.startDate)}${event.endDate && event.endDate !== event.startDate ? ` – ${allDay(event.endDate)}` : ""} · All day`
      : event.startAt ? `${timed(event.startAt)}${event.endAt ? ` – ${timed(event.endAt)}` : ""}` : "Time unavailable"}</p>
    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">Category
      {classification.automatic ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px]">Auto</span> : null}</div>
    <div role="group" aria-label="Event category" className="flex flex-wrap gap-1.5">
      {(Object.keys(PLANNER_CATEGORIES) as SemanticCategory[]).map(category => {
        const [label, colour] = PLANNER_CATEGORIES[category];
        return <button key={category} type="button" aria-pressed={classification.category === category}
          onClick={() => void chooseCategory(category)} disabled={!ready || busy}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-200 px-2 text-xs disabled:opacity-60"
          style={classification.category === category ? { background: colour, color: plannerForeground(category) } : undefined}>
          <span className="grid size-6 place-items-center rounded-full" style={{ background: colour, color: plannerForeground(category) }}><PlannerCategoryIcon category={category} /></span>{label}
        </button>;
      })}
    </div>
    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
      <button type="button" aria-pressed={important} disabled={!ready || busy} onClick={async () => {
        if (!await save("important:" + identity, important ? null : { kind: "important", label: title })) setNote("Can’t save this preference yet.");
      }} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-slate-50 px-3 text-xs aria-pressed:bg-slate-900 aria-pressed:text-white"><Star size={14} />Important</button>
      <button type="button" aria-pressed={reminded} disabled={reminderBusy || event.allDay} onClick={onReminder}
        className="inline-flex min-h-10 items-center gap-1 rounded-full bg-slate-50 px-3 text-xs aria-pressed:bg-slate-900 aria-pressed:text-white"><Bell size={14} />Remind 1h</button>
      <button type="button" disabled={!ready || busy} onClick={async () => {
        if (await save("hidden:" + identity, { kind: "hidden", label: title })) onHide();
        else setNote("Can’t hide this event yet.");
      }} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-slate-50 px-3 text-xs"><EyeOff size={14} />Hide</button>
    </div>
    {pairing}
    {note || reminderError ? <p role="status" className="text-xs text-slate-500">{note || reminderError}</p> : null}
    <footer className="flex flex-wrap justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
      <span>From Google Calendar{event.calendarSummary ? ` · ${event.calendarSummary}` : ""}</span>
      {event.htmlLink ? <a href={event.htmlLink} target="_blank" rel="noreferrer" className="underline">Open in Google</a> : null}
    </footer>
  </div>;
}
