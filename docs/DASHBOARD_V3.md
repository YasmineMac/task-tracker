# Dashboard V3 — all 11 decisions approved
1. Personal executive dashboard, not just priority engine.
2. Today first.
3. Full daily intelligence from Planner, Logger, Signals.
4. Modular grid: full-width dark navy Planner card; half-width Mizu Logger and neutral white Signals beneath (preview colours approved as overall design, exact styling follows existing theme).
5. Unified task inventory; remove separate Attention/Categories tabs only when their functionality is preserved in unified controls.
6. Default commitment grouping: Deadlines, Actions, Ongoing activities. Existing ranking within relevant sections.
7. Contextual compact rows: category icon, title, deadline date/countdown OR action horizon and estimate if provided OR ongoing invested time/last worked. No clutter of priority/difficulty/status chips.
8. Category-coloured attention bars, no visible numeric score in list. Preserve underlying algorithm and weights, do not confuse attention with completion progress.
9. Tap opens bottom sheet with task details, time invested/estimate when available, attention breakdown (existing time urgency/priority/duration/difficulty weights, previously discussed 50/20/15/15; verify actual implementation rather than change it), Edit, Log time, Defer, Complete. Adapt to commitment type; preserve existing capture/editor actions.
10. Existing focus pills (All, University, Career, Personal, Correspondence and user-defined groups), search and advanced filter sheet: group by, sort by, status, category, reset/apply. Preserve management of groups/categories and task CRUD. Default active, commitment grouping, attention order. No separate saved perspectives.
11. Deferred and completed collapsed at bottom, accessible and restorable; preserve existing deferral semantics.

## Daily intelligence
Planner card: editorial date, available working time, compact daily timeline with current-time marker, next event/time. Logger: actual hours worked today, tasks completed today. Signals: existing focus-window countdown and compact grey/green/amber phase strip; reuse existing model, not new physiological prediction. Cards may navigate to corresponding page (approved preview implication). Use real data only; loading/empty/unavailable states must be honest.

## Blockers / explicit boundaries
Available working time definition NOT agreed: do not assume all empty hours productive or invent workday/target. Implement other card fields and label metric unavailable until definition approved, or present a clearly labelled proposed calculation for review without activating it. Completion timestamps: inspect schema; never infer historical completion dates. If missing, show unavailable and propose prospective tracking separately. No daily work target approved. Keep Tasks route/nav until Projects is ready and all task management functions are verified in Dashboard. Preserve categories, focus groups, attention scores, commitment templates, archived records, logger-only tasks and time logs. Do not change Signals model, Logger or Planner data. No database migration without separate review.

## Acceptance
Mobile/desktop screenshots of full hierarchy, search/filter/group/sort, collapsed sections, task sheet actions, no numeric list score, actual source data and missing data states. Verify existing CRUD, restore, category/focus management, task editor, time capture and deferral remain reachable. No duplicate task records. Test time boundaries and empty states.
