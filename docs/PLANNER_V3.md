
# Pineapple — Planner V3 implementation specification

**Status:** approved product/design requirements, pending implementation.  
**Baseline:** Planner V2.4, production commit `3c12440f0cb9b42a9fdc45abc64fa126bb282a30` (verify current `origin/main` before changes).  
**Scope:** Planner only, including shared Planner classification and its existing event editor. No Dashboard V3, Projects V1, Logger redesign, Signals redesign or app-icon work.  
**Authority:** this expanded contract and `docs/DESIGN_SYSTEM.md`, subject to the already approved visual direction. If a technical conflict arises, report it; do not silently substitute an alternate design.  
**Data:** all examples below are illustrative, not fixtures to seed into the user's calendar.

## 0. Implementation approach (minimise Codex usage without compromising accuracy)

1. Read this spec, `docs/DESIGN_SYSTEM.md`, `docs/CODEX_IMPLEMENTATION.md` and the actual current code/schema once. Check what is already present in V2.4; implement only missing behaviours. Avoid repeated broad repository exploration.
2. On a new working branch from current remote `main`, make cohesive changes. Do not use the user's older local branch or change its uncommitted files.
3. Preserve Google Calendar data, selected calendars, semantic classifications, editing/recurrence, manually hidden occurrences and restore controls, original event IDs, paired-device preferences, settings/utilities and desktop functionality.
4. No unsolicited refactoring/dependencies. Keep event *type* distinct from semantic *category* and passive *context* distinct from a timed event.
5. Validate locally with focused tests while implementing, then one complete regression pass with screenshots for all five views. Present screenshots and actual SHA before merging or deploying.
6. Do not run database migrations or push production without explicit approval. If persistence requires a migration, supply schema/compatibility rationale and draft SQL for review; do not invent that existing fields are absent.
7. If ambiguity does not prevent a safe implementation, use the narrowest conservative default and disclose it in the PR. If it affects classification, data integrity, security or significant UI behaviour, stop that subfeature and report the blocker, rather than guessing.

## 1. Global experience

- Retain existing app header, settings and global `+` creation action; five-view selector **Day / Week / Month / 3 Months / Year**; existing bottom navigation and responsive safe-area clearance. Do not modify the app icon.
- **Persist last selected Planner view** across reload and normal navigation. Fix current behaviour resetting to Week. Store through existing preference mechanism if suitable; validate multi-device behaviour rather than inventing new synchronisation.
- One semantic palette for Planner only; **do not overwrite Dashboard task-category colours** or Logger's independent category assignments.
- Saturated category colours, Lucide category icons, neutral glass cards and compact editorial hierarchy. Today's navy is `#172033`; selected-date cobalt outline is `#5271FF`. Light foreground on Raven and Cobalt; dark on other saturated fills, subject to verified accessible contrast.
- Do not treat calendar source as category. Classification priority: (1) explicit per-event user override; (2) user-defined matching-series rule; (3) exact title/context evidence; (4) broad content evidence; (5) source calendar supporting evidence only; (6) Uncategorised.
- Preserve event **type** (Deadline, Exam, Presentation, Class, Meeting, Call, Flight, Trip, Appointment, Work session, Entertainment, General) independently from semantic category. Preserve all-day, recurring and timezone semantics. A university presentation remains University category with Presentation type.

### 1.1 Exact Planner category taxonomy

| Category | Hex | Lucide icon | Classifier intent |
|---|---|---|---|
| University | `#5FA9FF` | `graduation-cap` | IAAC coursework, studio, reviews, teaching, academic submissions |
| Business & Career | `#394151` | `briefcase-business` | External professional/career engagements |
| Skillset | `#FD925E` | `code` | Independent professional/technical learning |
| Languages | `#FCB100` | `languages` | Spanish and other language practice/classes |
| Girlies | `#FB6A87` | `martini` | Explicit girls' outings, brunch, social dates with friends |
| Date night | `#FB88FF` | `heart` | Explicit romantic dates only |
| Meetup | `#99E1FF` | `coffee` | Platonic one-to-one meetings/social coffee |
| Gathering | `#5271FF` | `users` | Group dinners, parties and multi-person social outings |
| Activity | `#6AD922` | `activity` | Gym, running, gymnastics, other sport |
| Culture & Leisure | `#C29EFF` | `ticket` | Concerts, culture, entertainment, leisure visits |
| Travel | `#04E6F7` | `plane` | Actual travel, flights, trips and destination context |
| Life Admin | `#B79470` | `clipboard-list` | Medical/dentist appointments, errands, cleaning, general administration |
| Uncategorised | `#DBE0EB` | `calendar` | Ambiguous/unsupported classification |

Remove legacy Planner categories **Social, Health and Fitness** as selectable taxonomy entries, *without dropping or indiscriminately rewriting persisted data*. Map unambiguous Health appointments to Life Admin and Fitness activities to Activity. Map Social to Girlies/Date night/Meetup/Gathering only when supported by event content or an explicit manual preference. Preserve ambiguous legacy values for review/neutral fallback; never infer romance from a person's name or gender.

### 1.2 Concrete classification preservation cases

- `R & M Experimenting // Nikol K. (ONLINE)` must be University (existing classification gap). Preserve other Robotics for Ecological Buildings/R&M academic sessions as University.
- Explicit IAAC thesis/studio/reviews/coursework, Recorded Craft, Algorithmic Design thesis, Assembled Architecture, After Gaudí, Robotic Induction/Support, Software III, Business Innovation coursework, and IAAC submissions/presentations belong to University when contextual evidence confirms.
- Spanish class/homework -> Languages. Explicit gym/running/gymnastics -> Activity. Room cleaning -> Life Admin. Actual flights and extended Abu Dhabi destination -> Travel; a destination range **does not create an invented arrival flight**.
- Explicit external professional calls such as Aleksandra, Andrea, Ben Harrison, Ecosystem actions, Geoff Kim, Yasmine and Alex – SV Clotho -> Business & Career where previously confirmed by the user's exact-title decisions. Do **not** create a generic `person + call` or `meeting` rule.
- Examples previously confirmed as University despite their names: `Business presentation` and `Hasan business`, when tied to coursework. `Lighting for workspaces` -> Culture & Leisure as previously directed. Barcelona Boat Show professional sessions/MB92/Tech Spirit -> Business & Career when applicable; cultural trips/concerts/comedy -> Culture & Leisure.
- Preserve explicit assessment types (Deadline, Exam, Presentation); `TERM I FINALS` University/Exam; thesis submission University/Deadline where source specifies deadline. Do not convert a presentation to deadline solely because it is important.
- Holidays/closures/term boundaries and continuous trips are passive context and do not contribute timed workload; genuinely timed recurring classes remain active.
- Never deduplicate similar-looking items from different source calendars without confirmation; do not silently hide, merge or remove events. Existing manual Hide from Planner remains user-controlled with restore access.

## 2. Day view — approved complete design

### 2.1 Header and context

- Preserve the **exact existing editorial left-side date composition**: weekday above large date numeral, month below, including proportions, alignment and typography.
- Replace the old `event count / planned hours` right-side header with (a) compact **Up next** relative countdown and category icon/title, (b) prominently displayed start time, (c) divider, (d) **Week N** and a row of seven small **M T W T F S S** pills, grey past/dark current/pale future; pills navigate to that day. Use actual locale/calendar week correctly, avoiding misleading labels across week boundaries.
- Up next means the next future timed commitment **on the displayed day**. For a past day or no upcoming event, display an honest empty/finished state; do not falsely countdown from current time to a historical event. User did not approve precise fallback wording: use compact neutral text and note the default in PR.
- Multi-day passive context appears as a **compact tinted strip below the header** with category icon, title and exact range (e.g. destination 15–31 Dec), not a full event card repeated daily. Flights or first-day arrivals are active only when an actual underlying record supports them. Show multiple simultaneous passive contexts without suppressing one.

### 2.2 Timeline and events

- Display a narrow independent **vertical timeline to the left of event cards**, approximately 40px reference width, not a horizontal free-time card and not a time-positioned calendar that stretches the event cards.
- Six labelled three-hour segments at **06:00, 09:00, 12:00, 15:00, 18:00, 21:00**, default extent 06:00–24:00. Grey for unallocated portions, saturated category segments reflecting the **actual event start/end and duration**, consistent subtle visual separation between block sections. Gaps must be visual only, not subtract scheduled minutes or alter proportions/data. If a real event lies outside default extent, extend or reveal range rather than clip data. Simultaneous events require an explicit non-lossy overlap strategy.
- Event cards retain the original **compact uniform natural-height** style, in chronological order, saturated category background, title on left and time on right, icon and category label below. Do not create vertical blank spaces or change card heights to represent duration.
- A dynamic small legend **below the event list** lists only categories present on the day, including passive context, with coloured circles, Lucide icon and text; no category counts or full static palette.
- No horizontal daily availability card, longest-free-window statistics, unscheduled hours, suggestion engine or additional workload dashboard.

## 3. Week view — approved complete design

- Preserve existing **uniform-height**, rounded neutral glass day cards, even for days without events. Editorial fixed date column at left, horizontal schedule area to right; all seven rows use the same time scale and scroll together. Preserve readable titles and access to the full day.
- Soft alternating **three-hour background bands** (option C), no harsh vertical gridlines, legible time labels every three hours.
- Passive multi-day context **tints the left date column only** in a subtle category shade. A small category icon inside the date column is a separate hit target and opens a compact popover showing exact name/date range; clicking the date itself switches to Day. No separate week-long ribbon/banner. Multiple passive contexts must remain accessible.
- **Today**: invert the entire card in dark navy `#172033`, light date/time labels, alternating bands `#222D41`, compatible dark passive tint (Travel example `#243E4B`), and a **thin white live-now vertical line without a circular handle**. Keep today dimensions equal to all other days. Update the line while mounted without forcing user's horizontal scroll position.
- Timed events: **solid saturated rounded pills**, containing **title only**. Under each pill draw a separate **thin proportional duration bar** representing exact scheduled start/duration. Long text may visually extend beyond the proportional bar when needed for readability; the bar must not falsely extend. Overlapping events must not obscure each other. Keep all-day/deadline semantics accurate; never fabricate times for date-only events.
- Tapping a pill opens a **small detail popover**, not the full editor: title; category icon/name; actual date/time/duration; location if present; action `Edit event` opening existing editor. Omit missing values, dismiss on outside tap. Tapping a date switches to that Day view.
- On the current week initial horizontal scroll should be near current **local** time. Scroll for all rows synchronously; never repeatedly snap while manually scrolling. For other weeks a 09:00 initial position is a documented implementation default, not separately approved.
- **Remove every per-day `+` button**, including empty days. Retain only the existing global Planner header `+`.

## 4. Month view — approved complete design

- Retain V2.4 rounded date-tile layout and responsive 4/5/6-week calendars (approx. 56px tiles at 393px reference viewport). Neutral unshaded tiles; **remove workload-based tile background shading**.
- Each date has a **mini neutral workload bar** with existing **8-hour scale** and pale track. Workload is actual union of timed commitments, so overlapping events count **once**; all-day/passive context excluded. Use existing proven calculation if correct. Today bar is white against dark tile.
- Display **saturated category dots** (not icons/dashes), preserving visibility of different category occurrences. If date is crowded, preserve access to additional events via agenda rather than silently dropping data; overflow UI is a conservative implementation detail.
- **Today** navy `#172033`, white date and white workload fill; dots retain saturated colours. **Selected date** gets distinct cobalt `#5271FF` outline independently of today and passive context.
- Connected, tinted **multi-day passive ranges with titles directly on ranges**, with existing correct overlap, continuation and week/month-boundary handling. A dark today tile may interrupt visible fill but the range remains understandable. No extra detached ribbon.
- Tapping date selects it and renders the **inline agenda immediately beneath the calendar**, not a sheet or automatic scroll jump. Heading weekday/date and chevron navigation to Day; separate tinted passive strip, then chronological compact full-colour Day-style active cards, title left/time right/category icon/label. No Day vertical timeline in inline agenda. Preserve existing create/edit routes, month navigation and bottom nav clearance.

## 5. 3 Months view — approved complete design

- **Three vertically stacked, slightly smaller Month calendars**, not a carousel, not horizontally peeking months. Default **current month plus next two**, with sequential forward/back navigation by one month at a time (approved consolidated behaviour). Vertical scrolling.
- **Strategic-only** view. Include exactly: **Deadlines; Exams; Presentations; Trips and flights; Term dates and holidays; manually marked important events**. Exclude ordinary classes, social events, meetings and medical appointments unless manually marked important. No timed-workload bars or everyday clutter.
- Add optional **Mark as important** to existing event editor, with durable persistence where supported. Inspect current schema/preferences before proposing any migration. This filter applies **only** to 3 Months and Year; events remain visible normally in Day/Week/Month.
- Use **event-type icons coloured by semantic category**: icon represents Deadline/Exam/Presentation/Flight/etc., colour represents University/Travel/etc. Preserve passive connected range tint/title; correct week/month boundaries. Do not invent a specific important flag on existing events.
- Retain navy today and cobalt selected outline. **One selected inline agenda** below the relevant month, compact full-colour cards for strategic events only, navigation chevron to the full Day view. Exact type-icon mapping can be documented as a conservative implementation choice.

## 6. Year view — approved complete design

- A **12-row annual timeline**, each month a horizontal strip, not 12 miniature month grids. Group under **Q1–Q4** with neutral month names.
- Consistent numeric date axis **1, 5, 10, 15, 20, 25, 30**, calculate positions against actual month lengths. Subtle alternating **weekly bands**; no busy grid. Continuous tinted passive date ranges with title inside; current day as a dark vertical/current-day marker.
- Show only same strategic milestones as 3 Months. Mark each with a **saturated category dot** (not event-type icon, line or text-label overload). No workload heatmap, additional term lane, percentages or artificial productivity metrics.
- Tapping a month expands a **chronological milestone list inline directly beneath that month** (one month expanded at a time), with date, category icon, title and detail/navigation chevron; collapse on repeat tap. Cobalt outline can mark expanded month. Include previous/next-year navigation.
- Explicitly test leap years, different month lengths, overlapping ranges, and multiple milestones on the same date without losing entries.

## 7. Technical acceptance checklist — evidence required

### Data integrity

- Real selected Google calendars render without synthetic events or invented flights; event IDs and source associations unchanged.
- Manually classified events, one-off overrides, series rules and hidden/restore settings survive reload and device pairing where previously supported.
- Legacy category migration is reversible/compatible and does not turn ambiguous social appointments into romance.
- 3 Months/Year filters do not alter Day/Week/Month source lists. Passive context never increments timed workload.
- Event creation, editing, recurring rules and location remain accessible; no unrelated page/navigation regressions.

### Visual and interaction tests

- Screenshots of each **Day/Week/Month/3 Months/Year** on **320, 375, 393 and 430px** mobile and a representative desktop viewport.
- Today, selected other day, empty day/week, busy/overlapping events, multi-day ranges crossing week/month/year boundaries, single/multiple passive contexts, and dates with many dots.
- Current-time line accurate and no circular dot, synchronized manual Week scrolling, initial positioning, title vs proportional bar, no per-day `+` buttons.
- Day header retains original editorial typography; Day vertical segments exact and event cards not time-stretched; Month retains inline agenda; 3 Months is vertical; Year is 12 horizontal strips.
- Correct relative countdown, current locality/timezone, DST where applicable, leap-year/month length/recurrence behaviour, reload view persistence and keyboard/touch accessibility.
- Preserve safe area above bottom navigation, ensure final card can scroll fully into view, no clipped labels/hit targets.

### Verification report to user before merge/deployment

1. List changed files and features (implemented, pre-existing/reused, deferred/blocked) in one concise table.
2. Give actual build, typecheck, lint, relevant unit and browser-test outcomes; no invented test counts. Name tests skipped or unavailable.
3. Supply representative screenshots/previews, especially 393px across five views, grounded in the actual running app.
4. State whether DB migration is necessary, exactly why, and whether applied (default **not applied**).
5. Identify any proposed conservative defaults or unresolved requirements explicitly. List residual risks and exact commit SHA.
6. Stop before merge/deployment. Production change needs separate user approval.

## 8. Explicitly unapproved or deferred

- Dashboard V3 available-working-time maths and dashboard cards.
- Projects V1, automatic ChatGPT synchronisation or project analytics.
- Redesign of Logger, Signals, alcohol tracking, task attention formula or app icon.
- New category taxonomy for tasks/Logger; Planner palette is independent.
- New AI classifications via external API; prefer existing deterministic classification.
- Daily availability statistics, free-time recommendations, auto-generated events, historical inferred attendance.
- Any unsanctioned migrations, forced Git pushes, modification of local uncommitted work, seeding example data or production deployment.
