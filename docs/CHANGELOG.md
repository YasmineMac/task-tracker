# Known baseline and pending work
As of 18 Dec 2026, conversation-reported baseline, NOT independently verified against live repository/production. Inspect actual HEAD and deployment before editing.
- Planner V2.4: 3c12440f0cb9b42a9fdc45abc64fa126bb282a30; rounded Month, connected travel ranges, inline agenda, 8h workload scale, settings utilities; reload resets Week. Earlier V2.3.1 classification and Week label/duration bars; V2.1 Neutral Glass and manual hide.
- Dashboard: 3ce61d73934d71fe7bb12a568b23d36694bd4f40; deadlines/actions/ongoing, commitment templates. Focus groups, deferral, category cards and editor fixes already deployed per discussion.
- Signals: d7f373af47fb4cc497d0dfc1e5ff9a38651de22b continuous swipe graphs; focus window abf7db4a3f36970d3efdc72b9778db20dced44a8. Preserve models and existing privacy.
- Logger: capture 33713b4473b05ccd994aee0c78743aac9123949c, exact timing migration and logger_only migration reported applied; Day horizontal swipe timeline deployed, exact SHA unknown. Preserve pause/resume, actual time, historical unknown breaks, logger-only semantics.
- Reported applied migrations: tasks.commitment/categories.editor_template, attention_focus_groups, attention_deferred, tasks.logger_only, time_logs.timing. Do not rerun blindly. Planner preferences migration status uncertain.

Pending approved: Planner V3, Dashboard V3; Projects V1 core design. Sync feasibility pending. App icon unchanged. Earlier wishlist not part of approved package: Planner drag/drop/resizing and allocated-hours sidebar, Logger checklist, Frozen status, older Logger layout/zero-data issues. Do not silently implement these; verify separately if requested. Signals state-map discussion exists outside this package; no implementation status verified, exclude from current scope.

## Planner V3 review branch

- Implemented Day, Week, Month, 3 Months and Year updates with the shared semantic category palette, strategic event treatment and remembered view selection.
- Verified 36 targeted regressions and checked all five views in WebKit at 320, 375, 393, 430 and 1440px. Production build passed using cached fonts in the review environment.
- The proposed preference validation migration remains unapplied in production. Existing authorization and stored preferences are preserved.
