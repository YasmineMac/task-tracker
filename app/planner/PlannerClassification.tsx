"use client";

import { useState, type ReactNode } from "react";
import { BookOpen, BriefcaseBusiness, CalendarDays, ClipboardCheck, Clapperboard, EyeOff, Code, Languages, Martini, Heart, Coffee, Activity, Ticket, ClipboardList, Calendar, Flag, GraduationCap, Mic, Phone, Plane, Stethoscope, Luggage, Users } from "lucide-react";
import { plannerItemTitle, type PlannerDateItem } from "./plannerDomain";
import { classifyPlannerItem, displayPlannerClassification, plannerForeground, normalizePlannerTitle, plannerIdentity, PLANNER_CATEGORIES, PLANNER_TYPES,
  type Classification, type PlannerPreference, type PlannerPreferences, type SemanticType } from "./plannerSemantics";

const icons = { deadline: Flag, exam: ClipboardCheck, presentation: Mic, class: GraduationCap, meeting: Users,
  call: Phone, flight: Plane, trip: Luggage, appointment: Stethoscope, work: BriefcaseBusiness,
  entertainment: Clapperboard, general: CalendarDays };

const categoryIcons = { university: GraduationCap, career: BriefcaseBusiness, skillset: Code, languages: Languages,
  girlies: Martini, date_night: Heart, meetup: Coffee, gathering: Users, activity: Activity,
  culture: Ticket, travel: Plane, admin: ClipboardList, uncategorised: Calendar };

export function PlannerCategoryIcon({ category }: { category: Classification["category"] }) {
  const Icon = categoryIcons[category];
  return <Icon className="size-4 shrink-0" aria-hidden />;
}

export function PlannerSemanticIcon({ classification, standalone = false }: { classification: Classification; standalone?: boolean }) {
  const Icon = icons[classification.type] ?? BookOpen;
  if (standalone) return <Icon className="size-4 shrink-0" aria-hidden />;
  return <span className="inline-grid size-4 shrink-0 place-items-center rounded-full text-slate-950"
    style={{ backgroundColor: PLANNER_CATEGORIES[classification.category][1], color: plannerForeground(classification.category) }}>
    <Icon className="size-2.5" aria-hidden />
  </span>;
}

const selectClass = "h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm text-slate-800";
const buttonClass = "min-h-9 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 disabled:opacity-45";
type SavePreference = (key: string, value: PlannerPreference | null) => Promise<boolean>;

function ClassificationFields({ value, onChange }: { value: Classification; onChange: (value: Classification) => void }) {
  return <div className="grid min-w-0 grid-cols-2 gap-2">
    <label className="grid gap-1 text-xs font-medium text-slate-600">Semantic category
      <select className={selectClass} value={value.category} onChange={(event) => onChange({ ...value, category: event.target.value as Classification["category"] })}>
        {Object.entries(PLANNER_CATEGORIES).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-xs font-medium text-slate-600">Event type
      <select className={selectClass} value={value.type} onChange={(event) => onChange({ ...value, type: event.target.value as SemanticType })}>
        {Object.entries(PLANNER_TYPES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
  </div>;
}

export function PlannerClassificationEditor({ item, preferences, save, ready, onHide, pairing }: {
  item: PlannerDateItem; preferences: PlannerPreferences; save: SavePreference; ready: boolean; onHide: () => void; pairing?: ReactNode;
}) {
  const title = plannerItemTitle(item);
  const identity = plannerIdentity(item);
  const eventKey = "event:" + identity.event;
  const [draft, setDraft] = useState<Classification | null>(null);
  const [scope, setScope] = useState<"event" | "title" | "series">("event");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const displayed = draft ?? classifyPlannerItem(item, preferences);
  const normalizedTitle = normalizePlannerTitle(title);

  async function perform(action: () => Promise<boolean>, success: () => void) {
    setBusy(true);
    setMessage("");
    const ok = await action();
    setBusy(false);
    if (ok) success();
    else setMessage("Could not save this Planner preference. Try again.");
  }

  return <section aria-label="Planner classification" className="grid gap-2 rounded-2xl bg-slate-50 p-3">
    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
      <PlannerSemanticIcon classification={displayed} /> Classification
    </div>
    <fieldset disabled={busy || !ready} className="grid min-w-0 gap-2 disabled:opacity-60">
      <ClassificationFields value={displayed} onChange={setDraft} />
      {draft ? <label className="grid gap-1 text-xs font-medium text-slate-600">Apply classification to
        <select className={selectClass} value={scope} onChange={(event) => setScope(event.target.value as typeof scope)}>
          <option value="event">This event only</option>
          {identity.series ? <option value="series">Recurring series</option> : null}
          {normalizedTitle ? <option value="title">Future matching events</option> : null}
        </select>
      </label> : null}
      <div className="flex flex-wrap gap-2">
        {draft ? <button type="button" className={buttonClass} onClick={() => void perform(async () => {
          const value = { kind: scope, label: title, classification: { category: draft.category, type: draft.type }, ...(scope === "title" ? { effectiveAfter: Date.now() } : {}) };
          if (scope === "event") return save(eventKey, value);
          // Keep this occurrence explicit so it also reflects the correction immediately.
          const ruleKey = scope === "series" ? "series:" + identity.series : "title:" + normalizedTitle;
          if (!await save(ruleKey, value)) return false;
          return save(eventKey, { kind: "event", label: title, classification: { category: draft.category, type: draft.type } });
        }, () => { setDraft(null); setMessage("Classification saved."); })}>Save classification</button> : null}
        {!draft && preferences[eventKey] ? <button type="button" className={buttonClass} onClick={() => void perform(
          () => save(eventKey, null), () => setMessage("Event override cleared."),
        )}>Clear event override</button> : null}
        {item.sourceType === "google_event" ? <label className="inline-flex items-center gap-1.5 px-2 text-xs text-slate-700">
          <input type="checkbox" checked={preferences["important:" + identity.event]?.kind === "important"}
            onChange={(event) => { const checked = event.target.checked; void perform(
              () => save("important:" + identity.event, checked ? { kind: "important", label: title } : null), () => setMessage("Importance saved."),
            ); }} /> Mark as important
        </label> : null}
        <button type="button" className={buttonClass + " inline-flex items-center gap-1.5"} onClick={() => void perform(
          () => save("hidden:" + identity.event, { kind: "hidden", label: title, date: item.sourceType === "task_deadline" ? item.date
            : item.event.startDate ?? item.event.startAt?.slice(0, 10) }),
          onHide,
        )}><EyeOff size={13} aria-hidden />Hide from Planner</button>
      </div>
    </fieldset>
    {!ready ? pairing ?? <p className="text-xs text-slate-500">Planner preferences are unavailable.</p> : null}
    {message ? <p role="status" className="text-xs text-slate-600">{message}</p> : null}
  </section>;
}

export function PlannerPreferenceSettings({ preferences, save, ready, pairing }: {
  preferences: PlannerPreferences; save: SavePreference; ready: boolean; pairing?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState<{ key: string; classification: Classification } | null>(null);
  const hidden = Object.entries(preferences).filter((entry) => entry[1].kind === "hidden");
  const rules = Object.entries(preferences).filter((entry) => entry[1].kind === "series" || entry[1].kind === "title");
  const change = async (key: string, value: PlannerPreference | null) => {
    setBusy(true); setError(false);
    const ok = await save(key, value);
    setError(!ok); setBusy(false);
    if (ok) setEditing(null);
  };
  return <div className="grid gap-4">
    {!ready ? pairing ?? <p className="text-sm text-slate-500">Planner preferences are unavailable.</p> : null}
    <section aria-label="Hidden events" className="grid gap-2">
      <h3 className="font-semibold text-slate-900">Hidden events</h3>
      {!hidden.length ? <p className="text-sm text-slate-500">No hidden events</p> : null}
      {hidden.map(([key, value]) => value.kind === "hidden" ? <div key={key} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
        <span className="min-w-0 break-words text-sm text-slate-900">{value.label}{value.date ? <small className="block text-slate-500">{value.date}</small> : null}</span>
        <button type="button" disabled={busy || !ready} className={buttonClass} onClick={() => void change(key, null)}>Restore</button>
      </div> : null)}
    </section>
    <section aria-label="Classification rules" className="grid gap-2">
      <h3 className="font-semibold text-slate-900">Classification rules</h3>
      {!rules.length ? <p className="text-sm text-slate-500">No saved rules</p> : null}
      {rules.map(([key, value]) => "classification" in value ? <div key={key} className="grid gap-2 rounded-xl bg-slate-50 p-2.5">
        <div className="text-sm font-medium text-slate-900">{value.label}</div>
        <div className="text-xs text-slate-600">{value.kind === "series" ? "Recurring series" : "Matching title"} · {PLANNER_CATEGORIES[displayPlannerClassification(value.classification, value.label).category][0]} · {PLANNER_TYPES[value.classification.type]}</div>
        {editing?.key === key ? <ClassificationFields value={editing.classification} onChange={(classification) => setEditing({ key, classification })} /> : null}
        <div className="flex gap-2">
          {editing?.key === key
            ? <button type="button" disabled={busy || !ready} className={buttonClass} onClick={() => void change(key, { ...value, classification: editing.classification })}>Save rule</button>
            : <button type="button" disabled={busy || !ready} className={buttonClass} onClick={() => setEditing({ key, classification: displayPlannerClassification(value.classification, value.label) })}>Edit rule</button>}
          <button type="button" disabled={busy || !ready} className={buttonClass} onClick={() => void change(key, null)}>Remove rule</button>
        </div>
      </div> : null)}
    </section>
    {error ? <p role="status" className="text-sm text-rose-700">Could not save this preference.</p> : null}
  </div>;
}
