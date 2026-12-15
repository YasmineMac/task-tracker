import type { PlannerDateItem } from "./plannerDomain";

export const PLANNER_CATEGORIES = {
  university: ["University", "#99E1FF"],
  career: ["Business & Career", "#F4CD59"],
  skillset: ["Skillset", "#F4AC71"],
  languages: ["Languages", "#F2C2A6"],
  social: ["Social", "#EBA9CC"],
  health: ["Health", "#C5ABED"],
  fitness: ["Fitness", "#A5D7AD"],
  culture: ["Culture & Leisure", "#B0BCEB"],
  travel: ["Travel", "#91AEDB"],
  admin: ["Life Admin", "#69CFC3"],
  uncategorised: ["Uncategorised", "#E2E8F0"],
} as const;

export const PLANNER_TYPES = {
  deadline: "Deadline", exam: "Exam", presentation: "Presentation", class: "Class", meeting: "Meeting",
  call: "Call", flight: "Flight", trip: "Trip", appointment: "Appointment", work: "Work session",
  entertainment: "Entertainment", general: "General event",
} as const;

export type SemanticCategory = keyof typeof PLANNER_CATEGORIES;
export type SemanticType = keyof typeof PLANNER_TYPES;
export type Classification = { category: SemanticCategory; type: SemanticType };
export type PlannerPreference =
  | { kind: "event" | "series" | "title"; label: string; classification: Classification; effectiveAfter?: number }
  | { kind: "hidden"; label: string; date?: string };
export type PlannerPreferences = Record<string, PlannerPreference>;

export function normalizePlannerTitle(text: string) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

export function plannerIdentity(item: PlannerDateItem) {
  if (item.sourceType === "task_deadline") {
    return { event: JSON.stringify(["deadline", item.task.id]), series: null };
  }
  if (item.sourceType === "google_event") {
    const event = item.event;
    const source = ["google", event.googleCalendarId || event.googleCalendarRowId];
    return {
      event: JSON.stringify([...source, event.googleInstanceId || event.googleEventId || event.id]),
      series: event.recurringEventId ? JSON.stringify([...source, event.recurringEventId]) : null,
    };
  }
  const event = item.event;
  const parent = event.recurrenceParentId ?? (event.recurrenceRule ? event.id : null);
  return {
    event: JSON.stringify(["local", parent ?? event.id, event.recurrenceExceptionDate ?? null]),
    series: parent ? JSON.stringify(["local", parent]) : null,
  };
}

const exact = new Map<string, SemanticCategory>([
  ...["Aleksandra call", "Aleksandra minutes", "Andrea call", "Ben Harrison call", "Ecosystem + actions", "Geoff Kim meeting", "Yasmine and Alex - SV Clotho"].map((title) => [normalizePlannerTitle(title), "career"] as const),
  ["business presentation", "university"], ["hasan business", "university"],
  ["brooklyn", "social"], ["william", "social"], ["lighting for workspaces", "culture"],
]);

const specific: [SemanticCategory, RegExp][] = [
  ["university", /\b(algorithmic design thesis|recorded craft to scaled robotics|robotics for ecological buildings|assembled architecture seminar|after gaudi|robotic induction|robotic support|software iii|research and methods|business innovation|thesis work|academic submissions?|academic presentations?|studio group meetings?)\b/],
  ["career", /\b(barcelona (international )?boat show|mb92|tech spirit barcelona|professional networking|career fair)\b/],
  ["languages", /\bspanish (class|homework|hw)\b/],
  ["health", /\b(doctors?|clinic centre|blood tests?|medical appointments?|dentist|metge|metgessa)\b/],
  ["social", /\b(iaac drinks|social lunch|confirmed dinner)\b/],
  ["culture", /\b(concerts?|comedy shows?|porsche carrera world cup|museum visit|theatre performance)\b/],
  ["admin", /\b(room cleaning|passport renewal|administrative appointment|tax return)\b/],
];

const broad: [SemanticCategory, RegExp][] = [
  ["skillset", /\b(self study|independent learning|online (python|sql|power bi) course|coding practice)\b/],
  ["fitness", /^(run|running|gym)$|\b(exercise session|strength training|running session|yoga class|gym session|marathon training)\b/],
];

const academicAssessment = /\bthesis (?:proposal |final )?(?:presentations?|defen[cs]es?|vivas?|submissions?|drafts?|review|deadline)\b|\b(?:presentations?|defen[cs]es?|vivas?|submissions?) (?:of |for )?(?:the )?thesis\b/;
const termFinals = /\bterm (?:[ivx]+|[1-9][0-9]*|one|two|three) (?:finals|exams|examinations)\b/;

// A bare place name carries travel meaning only when the calendar shape supports it.
const destinations = new Set([
  "abu dhabi", "dubai", "ras al khaimah", "united arab emirates", "uae", "doha", "qatar",
  "barcelona", "madrid", "valencia", "alicante", "malaga", "lisbon", "porto", "london",
  "paris", "rome", "milan", "amsterdam", "berlin", "new york", "istanbul", "tokyo",
]);

function hasDestinationStay(item: PlannerDateItem, title: string) {
  if (item.sourceType === "task_deadline") return false;
  const event = item.event;
  const recurring = item.sourceType === "google_event" ? item.event.recurringEventId
    : item.event.recurrenceRule || item.event.recurrenceParentId;
  if (recurring) return false;
  const from = Date.parse(event.allDay ? event.startDate ?? "" : event.startAt ?? "");
  const to = Date.parse(event.allDay ? event.endDate ?? "" : event.endAt ?? "");
  // Google and local all-day records both use inclusive end dates in Planner.
  const length = (to - from) / 86_400_000 + (event.allDay ? 1 : 0);
  if (!(length >= 3)) return false;
  const location = normalizePlannerTitle(event.location ?? "");
  const source = item.sourceType === "google_event" ? normalizePlannerTitle(item.event.calendarSummary ?? "") : "";
  return destinations.has(title) || (destinations.has(location) && /^(vacation|holiday|away|out of town)$/.test(title)) ||
    (/\b(travel|trips|vacations)\b/.test(source) && /\b(vacation|holiday|stay in)\b/.test(title));
}

export function classifyPlannerItem(item: PlannerDateItem, preferences: PlannerPreferences): Classification {
  const identity = plannerIdentity(item);
  const title = normalizePlannerTitle(item.sourceType === "task_deadline" ? item.task.title : item.event.title);
  const override = preferences["event:" + identity.event];
  if (override?.kind === "event") return override.classification;
  // The old Google override was an explicit choice, unlike the calendar's default.
  if (item.sourceType === "google_event" && item.event.categoryOverride) {
    const prior: Partial<Record<typeof item.event.categoryOverride, Classification>> = {
      work: { category: "uncategorised", type: "work" },
      class: { category: "university", type: "class" },
      meeting: { category: "uncategorised", type: "meeting" },
      deadline: { category: "uncategorised", type: "deadline" },
      travel: { category: "travel", type: "general" },
      active: { category: "fitness", type: "general" },
      social: { category: "social", type: "general" },
      admin: { category: "admin", type: "general" },
    };
    const previous = prior[item.event.categoryOverride];
    if (previous) return previous;
  }
  const series = identity.series && preferences["series:" + identity.series];
  if (series && series.kind === "series") return series.classification;
  const matching = preferences["title:" + title];
  const startsAt = item.sourceType === "task_deadline" ? `${item.date}T00:00:00`
    : item.event.startAt ?? (item.event.startDate ? `${item.event.startDate}T00:00:00` : "");
  if (matching?.kind === "title" && Date.parse(startsAt) >= (matching.effectiveAfter ?? -Infinity)) return matching.classification;

  const event = item.sourceType === "task_deadline" ? null : item.event;
  const metadata = item.sourceType === "calendar_event" ? item.event.metadata : undefined;
  const source = item.sourceType === "google_event" ? normalizePlannerTitle(item.event.calendarSummary ?? "") : "";
  const academicSource = /\b(academic|university|iaac)\b/.test(source);
  const description = normalizePlannerTitle([event?.description, metadata?.origin, metadata?.destination]
    .filter((value): value is string => typeof value === "string").join(" "));
  const content = title + " " + description;
  const legacy = item.sourceType === "calendar_event" ? item.event.eventType : null;
  const isContext = plannerIsContext(item);
  const explicitFlight = /^(flight($| (to|from|[a-z]{2} ?[0-9])\b)|boarding( a)? flight\b)/.test(title)
    || (legacy === "travel" && /^flight\b/.test(title) && !/\b(school|training|planning|simulation)\b/.test(title));
  const flight = !event?.allDay && !!event?.startAt && explicitFlight;
  const trip = hasDestinationStay(item, title) ||
    (legacy === "travel" && !!metadata?.origin && !!metadata?.destination && !flight) || (/\btrip\b/.test(title) && !/\b(planning|insurance|review)\b/.test(title)) || (legacy === "travel" && event?.allDay && !!event.endDate && event.endDate > (event.startDate ?? ""));
  const academicFinals = termFinals.test(title) || academicSource && /^(?:finals|final exams|final examinations)$/.test(title);
  const academic = academicFinals || academicAssessment.test(title) || academicAssessment.test(description);
  const category = isContext ? "uncategorised" : exact.get(title)
    ?? (academic ? "university" : undefined)
    ?? specific.find(([, match]) => match.test(content))?.[0]
    ?? broad.find(([, match]) => match.test(title))?.[0]
    ?? (flight || trip || legacy === "travel" ? "travel"
      : legacy === "active" ? "fitness"
        : legacy === "social" ? "social"
          : academicSource &&
            /\b(class|lecture|seminar|submission|coursework)\b/.test(title) ? "university" : "uncategorised");
  const importedAcademicDeadline = item.sourceType === "google_event" && academic &&
    item.event.calendarDefaultCategory === "deadline" && (item.event.allDay || !item.event.endAt);
  const type: SemanticType = isContext ? "general"
    : item.sourceType === "task_deadline" || legacy === "deadline" || importedAcademicDeadline || /\b(deadline|submission due)\b/.test(title) ? "deadline"
    : flight ? "flight" : trip ? "trip"
    : academicFinals || /\b(exams?|examinations?)\b/.test(title) ? "exam"
    : /\bpresentation\b/.test(title) ? "presentation"
    : /\bcall\b/.test(title) ? "call"
    : legacy === "class" || /\b(class|lecture|seminar)\b/.test(title) ? "class"
    : legacy === "meeting" || /\bmeeting\b/.test(title) ? "meeting"
    : category === "health" || /\bappointment\b/.test(title) ? "appointment"
    : legacy === "work" || /\bwork session\b/.test(title) ? "work"
    : category === "culture" ? "entertainment" : "general";
  return { category, type };
}

export function plannerIsContext(item: PlannerDateItem) {
  return item.sourceType !== "task_deadline" && /\b(bank holidays?|university clos(ure|ed)s?|term (boundary|starts?|ends?)|start of term|end of term|winter breaks?)\b/
    .test(normalizePlannerTitle(item.event.title));
}

export function plannerIsMultiDayTrip(item: PlannerDateItem, classification: Classification) {
  if (item.sourceType === "task_deadline" || classification.type !== "trip") return false;
  const { event } = item;
  if (event.allDay) return !!event.startDate && !!event.endDate && event.startDate < event.endDate;
  return !!event.startAt && !!event.endAt &&
    new Date(event.startAt).toDateString() !== new Date(Date.parse(event.endAt) - 1).toDateString();
}

export function plannerHidden(item: PlannerDateItem, preferences: PlannerPreferences) {
  return preferences["hidden:" + plannerIdentity(item).event]?.kind === "hidden";
}

export function isPlannerPreference(value: unknown): value is PlannerPreference {
  if (!value || typeof value !== "object") return false;
  const row = value as PlannerPreference;
  if (typeof row.label !== "string") return false;
  if (row.kind === "hidden") return row.date === undefined || typeof row.date === "string";
  return (row.kind === "event" || row.kind === "series" || row.kind === "title") &&
    Boolean(row.classification && typeof row.classification.category === "string" && typeof row.classification.type === "string" &&
      Object.hasOwn(PLANNER_CATEGORIES, row.classification.category) && Object.hasOwn(PLANNER_TYPES, row.classification.type));
}
