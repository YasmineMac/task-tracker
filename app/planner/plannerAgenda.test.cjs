const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

process.env.TZ = "Europe/Madrid";
function load(file, dependencies = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(join(__dirname, file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, Date, Intl, require: (path) => dependencies[path] });
  return exports;
}
const domain = load("plannerDomain.ts");
const { plannerAgenda, layoutPlannerWeekLabels } = load("plannerAgenda.ts", { "./plannerDomain": domain });

const item = (event, sourceType = "calendar_event") => ({ sourceType, event });

test("agenda orders timed commitments, stacks overlap and does not invent planned time for point events", () => {
  const agenda = plannerAgenda("2026-12-13", [
    item({ title: "Later", startAt: "2026-12-13T10:00:00+01:00", endAt: "2026-12-13T12:00:00+01:00" }, "google_event"),
    item({ title: "Early", startAt: "2026-12-13T09:00:00+01:00", endAt: "2026-12-13T11:00:00+01:00" }),
    item({ title: "Reminder", startAt: "2026-12-13T12:00:00+01:00" }),
  ]);
  assert.equal(agenda.timed.map(({ item, lane }) => `${item.event.title}:${lane}`).join(","), "Early:0,Later:1,Reminder:0");
  assert.equal(agenda.timed[0].start, 9 * 60);
  assert.equal(agenda.timed[0].end, 11 * 60);
  assert.equal(agenda.minutes, 240);
});

test("agenda clips overnight events to each local day and respects the Google cache’s inclusive end date", () => {
  const input = [
    item({ title: "Flight", startAt: "2026-12-31T23:30:00+01:00", endAt: "2027-01-01T01:00:00+01:00" }),
    item({ title: "Ends at midnight", startAt: "2026-12-31T22:00:00+01:00", endAt: "2027-01-01T00:00:00+01:00" }),
    item({ title: "Trip", allDay: true, startDate: "2026-12-30", endDate: "2027-01-01" }),
    item({ title: "Holiday", allDay: true, startDate: "2026-12-30", endDate: "2026-12-31" }, "google_event"),
  ];
  const first = plannerAgenda("2026-12-31", input);
  const second = plannerAgenda("2027-01-01", input);
  assert.equal(first.timed.at(-1).time, "23:30 – 24:00");
  assert.equal(first.minutes, 150);
  assert.equal(second.timed.length, 1);
  assert.equal(second.timed[0].time, "00:00 – 01:00");
  assert.equal(second.minutes, 60);
  assert.equal(first.untimed.length, 2);
  assert.equal(second.untimed.length, 1);
  assert.equal(second.untimed[0].time, first.untimed[0].time);
});

test("agenda totals use elapsed time when the local clock changes", () => {
  const spring = plannerAgenda("2026-03-29", [
    item({ startAt: "2026-03-29T01:30:00+01:00", endAt: "2026-03-29T03:30:00+02:00" }),
  ]);
  assert.equal(spring.timed[0].time, "01:30 – 03:30");
  assert.equal(spring.minutes, 60);
  assert.equal(plannerAgenda("2026-03-29", []).lanes, 0);
});

const semantics = load("plannerSemantics.ts", { "./importedCategoryRules": load("importedCategoryRules.ts"), "../appearance/logo": load("../appearance/logo.ts") });
const classify = (title, overrides = {}) => semantics.classifyPlannerItem(item({ title, ...overrides }, "google_event"), {});

test("approved title rules are punctuation tolerant and scoped to the entire title", () => {
  const cases = {
    career: ["Aleksandra call", "Aleksandra minutes", "Andrea call", "Ben Harrison call", "Ecosystem + actions", "Geoff Kim meeting", "Yasmine and Alex - SV Clotho"],
    university: ["Business presentation", "Hasan business", "Business Innovation coursework", "Algorithmic Design thesis clusters"],
    culture: ["lighting for workspaces"],
  };
  for (const [category, titles] of Object.entries(cases)) {
    for (const title of titles) assert.equal(classify(`  ${title.toUpperCase()}!  `).category, category, title);
  }
  for (const title of ["William Smith", "Call", "Andrea", "A William novel"]) {
    assert.equal(classify(title, { calendarSummary: "University" }).category, "uncategorised", title);
  }
  assert.equal(classify("Brooklyn appointment planning").category, "admin");
  assert.equal(classify("Business").category, "career");
  assert.equal(classify("Meeting").category, "career");
  assert.equal(classify("Flight school").type, "general");
  assert.equal(classify("Spanish hw").category, "languages");
  assert.equal(classify("Blood test").category, "admin");
  assert.equal(classify("Run").category, "activity");
  assert.equal(classify("Room cleaning").category, "admin");
  assert.equal(classify("Independent learning").category, "skillset");
  assert.equal(classify("IAAC drinks").category, "gathering");
  assert.equal(classify("Barcelona International Boat Show").category, "career");
  assert.equal(classify("Business presentation", { calendarColor: "#000000", calendarSummary: "Personal" }).type, "presentation");
});

test("explicit corrections beat recurring and future title rules, and hiding scopes to one original occurrence", () => {
  const original = item({ id: "cache-row-1", googleCalendarId: "school", googleInstanceId: "series:2024-01-01", googleEventId: "instance1",
    recurringEventId: "series", title: "Spanish class", startAt: "2024-01-01T10:00:00Z" }, "google_event");
  const refreshed = item({ ...original.event, id: "cache-row-2", title: "Updated title", startAt: "2024-01-01T14:00:00Z" }, "google_event");
  const following = item({ ...original.event, googleInstanceId: "series:2024-01-08", startAt: "2024-01-08T10:00:00Z" }, "google_event");
  const differentCalendar = item({ ...original.event, googleCalendarId: "another" }, "google_event");
  const key = semantics.plannerIdentity(original);
  const preferences = {
    ["event:" + key.event]: { kind: "event", classification: { category: "health", type: "appointment" } },
    ["hidden:" + key.event]: { kind: "hidden", label: "Spanish class" },
    ["series:" + key.series]: { kind: "series", classification: { category: "university", type: "exam" } },
    "title:spanish class": { kind: "title", classification: { category: "culture", type: "general" }, effectiveAfter: Date.parse("2024-01-02") },
  };
  assert.equal(semantics.classifyPlannerItem(refreshed, preferences).category, "admin");
  assert.equal(semantics.classifyPlannerItem(following, preferences).type, "exam");
  assert.equal(semantics.classifyPlannerItem(differentCalendar, preferences).category, "languages");
  assert.equal(semantics.classifyPlannerItem(item({ ...differentCalendar.event, startAt: following.event.startAt }, "google_event"), preferences).category, "culture");
  assert.equal(semantics.plannerHidden(refreshed, preferences), true);
  assert.equal(semantics.plannerHidden(following, preferences), false);
  assert.equal(semantics.plannerHidden(differentCalendar, preferences), false);
  delete preferences["hidden:" + key.event];
  assert.equal(semantics.plannerHidden(refreshed, preferences), false);
});

test("flight badges need an explicitly timed flight; trips and closures stay distinct", () => {
  const trip = item({ eventType: "travel", title: "Valencia trip", allDay: true, startDate: "2024-01-01", endDate: "2024-01-03" });
  assert.equal(semantics.plannerIsMultiDayTrip(trip, semantics.classifyPlannerItem(trip, {})), true);
  assert.equal(semantics.classifyPlannerItem(trip, {}).type, "trip");
  assert.equal(classify("Flight to London", { startAt: "2024-01-01T12:00:00Z" }).type, "flight");
  assert.notEqual(classify("Flight to London", { allDay: true, startDate: "2024-01-01" }).type, "flight");
  assert.equal(semantics.plannerIsContext(item({ title: "University closure" })), true);
  assert.equal(semantics.plannerIsContext(item({ title: "Winter breaks" })), true);
});

test("specific academic assessments retain deadline semantics across Planner sources", () => {
  const title = "Final thesis presentation";
  const task = { sourceType: "task_deadline", task: { id: "thesis-task", title, courseId: "thesis", deadlineMode: "date", due: "2026-12-18" }, date: "2026-12-18" };
  const native = item({ id: "local", eventType: "deadline", title, allDay: true, startDate: task.date, endDate: task.date, timezone: "Europe/Madrid", metadata: { timeMode: "date_only" } });
  const google = item({
    id: "cache-deadline", googleCalendarId: "deadlines@example.org", googleEventId: "assessment", googleInstanceId: "assessment",
    calendarSummary: "Assessment dates", calendarDefaultCategory: "deadline", resolvedCategory: "deadline",
    title, allDay: true, startDate: task.date, endDate: task.date, timezone: "Europe/Madrid",
  }, "google_event");
  for (const candidate of [task, native, google]) {
    const semantic = semantics.classifyPlannerItem(candidate, {});
    assert.equal(semantic.category, "university");
    assert.equal(semantic.type, "deadline");
  }
  assert.equal(classify("TERM I FINALS", { calendarSummary: "General calendar" }).type, "exam");
  assert.equal(classify("TERM I FINALS").category, "university");
  assert.equal(classify("Cup finals", { calendarSummary: "General calendar" }).category, "university");
  assert.equal(classify("Spanish class", { calendarSummary: "University" }).category, "languages");
  assert.equal(classify("Spanish class", { calendarSummary: "University" }).type, "class");
});

test("extended non-recurring destination stays become trips, without inferring flights from boundaries", () => {
  const travel = {
    id: "cache-trip", googleEventId: "destination", googleInstanceId: "destination", googleCalendarId: "personal@example.org",
    calendarSummary: "Personal", calendarColor: "#e11d48", title: "Abu Dhabi", allDay: true,
    startDate: "2026-12-15", endDate: "2027-01-10", timezone: "Europe/Madrid", status: "confirmed",
  };
  const trip = item(travel, "google_event");
  const semantic = semantics.classifyPlannerItem(trip, {});
  assert.equal(semantic.category, "travel");
  assert.equal(semantic.type, "trip");
  assert.equal(semantics.plannerIsMultiDayTrip(trip, semantic), true);
  assert.equal(classify("Lisbon", { ...travel, title: "Lisbon" }).type, "trip");
  assert.equal(semantics.classifyPlannerItem(item({ ...travel, endDate: travel.startDate }, "google_event"), {}).type, "general");
  assert.equal(semantics.classifyPlannerItem(item({ ...travel, recurringEventId: "recurring" }, "google_event"), {}).type, "general");
  assert.equal(semantics.classifyPlannerItem(item({ ...travel, title: "Alex" }, "google_event"), {}).category, "uncategorised");
  const key = "event:" + semantics.plannerIdentity(trip).event;
  const override = semantics.classifyPlannerItem(trip, { [key]: { kind: "event", classification: { category: "career", type: "meeting" } } });
  assert.equal(override.type, "meeting");
});

test("Week label footprints stay separate and preserve exact timing", () => {
  const event = (title, startAt, endAt) => item({ title, startAt: "2026-12-13T" + startAt + ":00+01:00", endAt: "2026-12-13T" + endAt + ":00+01:00" });
  const { timed } = plannerAgenda("2026-12-13", [
    event("Spanish class", "09:00", "09:40"), event("Next appointment", "10:00", "10:30"), event("Late flight", "23:00", "23:45"),
  ]);
  const { labels, lanes } = load("plannerAgenda.ts", { "./plannerDomain": domain }).layoutPlannerWeekLabels(timed);
  assert.equal(lanes, 2);
  assert.equal(labels[0].end - labels[0].start, 40);
  assert.equal(labels[0].labelWidth, 254);
  assert.notEqual(labels[0].lane, labels[1].lane);
  assert.equal(labels[2].right, 1440);
  assert.equal(labels[2].end - labels[2].start, 45);
});

const month = load("plannerMonth.ts", { "./plannerDomain": domain });

test("Month workload merges overlapping actual commitments and excludes travel and context", () => {
  const date = "2026-03-29";
  const timedEvent = (title, startAt, endAt) => item({ title, startAt: date + "T" + startAt, endAt: date + "T" + endAt });
  const { timed } = plannerAgenda(date, [
    timedEvent("Workshop", "01:30:00+01:00", "03:30:00+02:00"),
    timedEvent("Exam", "03:00:00+02:00", "04:00:00+02:00"),
    timedEvent("Travel", "04:00:00+02:00", "07:00:00+02:00"),
    timedEvent("University closure", "07:00:00+02:00", "09:00:00+02:00"),
    timedEvent("Reminder", "10:00:00+02:00", "10:00:00+02:00"),
    item({ title: "Bank holiday", allDay: true, startDate: date, endDate: date }),
  ]);
  assert.equal(month.monthPlannedMinutes(timed, (entry) => entry.event.title === "Travel" || semantics.plannerIsContext(entry)), 90);
  assert.equal(month.monthPlannedMinutes([], () => false), 0);
});

test("Month keeps compact four, five and six-week grids and resolves overlapping trip lanes across year boundaries", () => {
  for (const [date, count] of [["2021-02-01", 4], ["2026-12-01", 5], ["2027-01-01", 5], ["2026-08-01", 6]]) {
    assert.equal(domain.plannerMonthWeeksForDays(domain.plannerMonthDaysForAnchor(date)).length, count);
  }
  const long = item({ id: "first", title: "Abu Dhabi", allDay: true, startDate: "2026-12-15", endDate: "2027-01-10" }, "google_event");
  const overlap = item({ id: "second", title: "Lisbon trip", allDay: true, startDate: "2026-12-29", endDate: "2027-01-02" });
  const december = month.monthTravelLanes(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"], [long, overlap], 0);
  assert.equal(december.map(({ column, span, lane }) => `${column}:${span}:${lane}`).join(","), "0:4:0,1:3:1");
  assert.equal(december[0].startsBefore && december[0].endsAfter, true);
  const onwards = month.monthTravelLanes(["2027-01-01", "2027-01-02", "2027-01-03"], [long, overlap], 4);
  assert.equal(onwards.map(({ column, span, lane }) => `${column}:${span}:${lane}`).join(","), "4:3:0,4:2:1");
  const midnight = item({ title: "Night trip", startAt: "2026-12-30T18:00:00+01:00", endAt: "2027-01-01T00:00:00+01:00" });
  assert.equal(month.monthTravelLanes(["2027-01-01"], [midnight], 4).length, 0);
});

test("V3 preserves explicit academic types and maps legacy colours without rewriting stored preferences", () => {
  assert.equal(classify("R & M Experimenting // Nikol K. (ONLINE)").category, "university");
  assert.equal(classify("TERM I FINALS").type, "exam");
  assert.equal(classify("Spanish class").category, "languages");
  assert.equal(classify("Girls' brunch").category, "girlies");
  assert.equal(classify("Romantic dinner").category, "date_night");
  assert.equal(classify("Coffee with Sam").category, "meetup");
  assert.equal(classify("Group dinner").category, "gathering");
  assert.equal(classify("Sam").category, "uncategorised");
  const candidate = item({ id:"old", title:"Sam", allDay:true, startDate:"2027-01-12" });
  const stored = { kind:"event",label:"Sam",classification:{ category:"social",type:"appointment" } };
  const classified = semantics.classifyPlannerItem(candidate, { ["event:"+semantics.plannerIdentity(candidate).event]:stored });
  assert.equal(classified.category, "uncategorised");
  assert.equal(classified.type, "appointment");
  assert.equal(stored.classification.category, "social");
});

test("V3 strategic filtering retains importance independently from classification", () => {
  const event = item({ id:"first", title:"Spanish class", metadata: {} });
  const ordinary = semantics.classifyPlannerItem(event, {});
  assert.equal(semantics.plannerStrategic(event,ordinary), false);
  const key = "important:" + semantics.plannerIdentity(event).event;
  assert.equal(semantics.plannerStrategic(event,ordinary,{ [key]:{kind:"important",label:"Spanish class"} }), true);
  assert.equal(semantics.classifyPlannerItem(event,{ [key]:{kind:"important",label:"Spanish class"} }).type, "class");
  assert.equal(semantics.plannerStrategic(item({title:"University closure"}),{category:"uncategorised",type:"general"}),true);
});

test("V3 annual strips receive their real month lengths and distinct simultaneous milestones", () => {
  const days = (date) => domain.plannerYearMonthsForAnchor(date).map((month) => month.days.filter((day) => day.isCurrentMonth).length);
  assert.deepEqual(JSON.parse(JSON.stringify(days("2024-02-29"))), [31,29,31,30,31,30,31,31,30,31,30,31]);
  assert.equal(days("2025-02-01")[1], 28);
  const first = item({ id:"first", title:"Thesis presentation", allDay:true, startDate:"2024-02-29" });
  const second = item({ id:"cache",googleCalendarId:"school",googleInstanceId:"assessment",title:"Thesis presentation",
    allDay:true,startDate:"2024-02-29" }, "google_event");
  assert.notEqual(semantics.plannerIdentity(first).event, semantics.plannerIdentity(second).event);
  assert.equal([first,second].filter((event) => semantics.plannerStrategic(event,semantics.classifyPlannerItem(event,{}))).length, 2);
});

test("Week leaves room for a long late-day title without shifting its duration bar or covering another label", () => {
  const date = "2027-01-12";
  const agenda = plannerAgenda(date, [
    item({ title: "Presentation for the thesis and a discussion of the final research findings", startAt: date + "T23:40:00+01:00", endAt: date + "T23:50:00+01:00" }),
    item({ title: "Evening call", startAt: date + "T22:00:00+01:00", endAt: date + "T22:30:00+01:00" }),
  ]);
  const { labels } = layoutPlannerWeekLabels(agenda.timed);
  const [long, short] = labels;
  assert(long.labelWidth > 330);
  assert.equal(long.labelStart + long.labelWidth, 1440);
  assert.equal(long.start, 1420);
  assert.equal(long.end - long.start, 10);
  assert.notEqual(long.lane, short.lane);
});

test("Three Months and Year only select the five strategic classifications plus context or explicit importance", () => {
  const ordinary = item({ id: "ordinary", title: "Ordinary event" });
  for (const type of ["deadline", "exam", "presentation", "flight", "trip", "class", "meeting", "call", "appointment", "work", "entertainment", "general"]) {
    assert.equal(semantics.plannerStrategic(ordinary, { type, category: "uncategorised" }),
      ["deadline", "exam", "presentation", "flight", "trip"].includes(type), type);
  }
  assert.equal(semantics.plannerStrategic(
    item({ ...ordinary.event, metadata: { plannerImportant: true } }), { type: "general", category: "uncategorised" }), true);
});

const { dashboardSchedule, formatDashboardDate, formatDashboardTaskDate } = load("../dashboard/dashboardSchedule.ts", {
  "../planner/plannerAgenda": { plannerAgenda },
  "../planner/plannerDomain": domain,
});

test("Dashboard timeline separates untimed items and groups only concurrently timed events", () => {
  const date = "2026-12-21";
  const span = (title, from, to) => item({ title, startAt: date + "T" + from + ":00+01:00", endAt: to ? date + "T" + to + ":00+01:00" : null });
  const schedule = dashboardSchedule(date, [
    span("Studio", "10:00", "12:00"), span("Review", "11:00", "11:20"),
    span("Work", "13:00", "14:00"), span("Reminder", "08:00"),
    item({ title: "Closure", allDay: true, startDate: date }),
    item({ title: "Errands", allDay: true, startDate: date, metadata: { timeMode: "daypart", daypart: "morning" } }),
    { sourceType: "task_deadline", task: { title: "Deliver" }, date },
  ], Date.parse(date + "T09:15:00+01:00"));
  assert.equal(schedule.events.map(({ lane, lanes }) => `${lane}:${lanes}`).join(","), "0:2,1:2,0:1");
  assert.equal(schedule.events[1].actualEnd - schedule.events[1].actualStart, 20 * 60000);
  assert.equal(schedule.allDay.length, 1);
  assert.equal(schedule.untimed.length, 2);
  assert.equal(schedule.points.length, 1);
  assert.equal(new Date(schedule.axis.start).getHours(), 8);
  assert.equal(new Date(schedule.axis.end).getHours(), 15);
  assert.equal(dashboardSchedule(date, [], 0).axis, null);
});

test("Dashboard timeline preserves overnight bounds and orders repeated DST hours by instant", () => {
  const input = [
    item({ startAt: "2026-10-24T23:30:00+02:00", endAt: "2026-10-25T00:20:00+02:00" }),
    item({ startAt: "2026-10-25T02:10:00+02:00", endAt: "2026-10-25T02:40:00+02:00" }),
    item({ startAt: "2026-10-25T02:10:00+01:00", endAt: "2026-10-25T02:40:00+01:00" }),
  ];
  const schedule = dashboardSchedule("2026-10-25", input, Date.parse("2026-10-25T02:25:00+01:00"));
  assert.equal(schedule.events[0].minutes, 20);
  assert.equal(schedule.events[2].actualStart - schedule.events[1].actualStart, 3600000);
  assert(schedule.events.every(event => event.lanes === 1));
  assert.equal(schedule.axis.dst, true);
  assert.equal(schedule.axis.nowInDay, true);
});

test("Dashboard formats date-only values in UK order without interpreting timestamps", () => {
  assert.equal(formatDashboardDate("2026-12-05"), "5 Dec 2026");
  assert.equal(formatDashboardDate("2026-12-21"), "21 Dec 2026");
  assert.equal(formatDashboardDate("2026-12-21T23:00:00-05:00"), "2026-12-21T23:00:00-05:00");
});


test("Dashboard task dates use relative days, short dates and years without a timezone conversion", () => {
  assert.equal(formatDashboardTaskDate("2026-12-31", "2026-12-31", "2027-01-01"), "Today");
  assert.equal(formatDashboardTaskDate("2027-01-01", "2026-12-31", "2027-01-01"), "Tomorrow");
  assert.equal(formatDashboardTaskDate("2026-12-23", "2026-12-21", "2026-12-22"), "23 Dec");
  assert.equal(formatDashboardTaskDate("2026-12-21", "2027-01-01", "2027-01-02"), "21 Dec 2026");
});

test("imported title keywords outrank the IAAC default and manual overrides remove Auto", () => {
  const candidate = item({ googleCalendarId: "fixture", googleEventId: "appointment", title: "PICK-OFF delivery", calendarSummary: "IAAC", startDate: "2035-02-03" }, "google_event");
  assert.equal(semantics.classifyPlannerItem(candidate, {}).category, "admin");
  assert.equal(semantics.classifyPlannerItem(candidate, {}).automatic, true);
  const fallback = semantics.classifyPlannerItem({ ...candidate, event: { ...candidate.event, title: "Unspecified" } }, {});
  assert.equal(fallback.category, "university");
  const key = "event:" + semantics.plannerIdentity(candidate).event;
  const corrected = semantics.classifyPlannerItem(candidate, { [key]: { kind: "event", classification: { category: "career", type: "general" } } });
  assert.equal(corrected.category, "career");
  assert.equal(corrected.automatic, undefined);
});
