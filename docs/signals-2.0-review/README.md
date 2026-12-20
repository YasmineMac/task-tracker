# Signals 2.0 Review

Branch: `codex/signals-2.0`. Base: `6a8efe8a644f7fccb7981c1b39a7932ccf597f60`.

Updates the existing State Map, Focus Lens, Daily Rhythm and Pattern Lab. Weekly Signature is the only new Lab destination. No production deployment, schema migration, production data operation or main-branch merge is part of this change.

## Acceptance Checklist

- [x] Dashboard cleanup; exactly four multi-select input tiles; Log now and Log time retain their retry journal and stable UUIDs; confirmed saves offer five-second Undo.
- [x] Alcohol logging entry points removed only from Signals. Existing alcohol form/store functions and Logger code remain unchanged. Alcohol records remain readable in History, Tracker and timelines.
- [x] Shared keypad fills from the right, supports AM/PM and seven local-day chips, and rejects invalid/future times. Now confirms the current time. Stored timestamps use the existing conversion/save path.
- [x] Production quick-log tiles/buttons, phase cards (Onset / Active / Fading / Residual and now-dot), original substance graph tabs/axes/Now/sleep-threshold lines and Today's log restored from `6a8efe8`. Phase time pills, mg estimate, Live effects/Model estimates headings, Day/Night, Sleep outlook and date arrows remain removed. Range selection stays above the graph; switching graphs retains the selected window.
- [x] Header sun/moon control cycles Light / Dark / Auto, remembers the device choice and defaults to Light even on a dark phone. Auto follows system changes; scoped dark styles do not affect other pages.
- [x] State Map surface supports continuous pointer input and keyboard arrows (0.05; Shift 0.2). Shared Gaussian colour field and mood-anchor hysteresis are reused by readers and visualisations.
- [x] Eight independent indicators with dark labels on selected swatches; reversible two-blob transitions; no severity or confirmation prompts. Reduced motion disables transitions.
- [x] New Feelings saves use a fresh record identity with additive `metadata.stateMap` fields `schema: 2`, `v`, `a`, `indicators`. Retry preserves the draft identity. Legacy shapes and original metadata are not migrated or overwritten.
- [x] History has All / Feelings / Inputs filters, a fourteen-day display window and Show earlier records. Feelings detail includes the stored position and legacy fields. Permanent deletion requires confirmation and is scoped to one UUID, sync scope and observation type.
- [x] Isolation regression proves another Feelings entry and same-day medication, coffee and alcohol records survive deletion. Failed, wrong-scope, invalid-ID and input-ID deletion attempts leave records unchanged.
- [x] Production icon selector, GitHub-style heatmaps and analytics for all five filters restored exactly. Full Alcohol analytics, calculations, imported authoritative totals and pairing endpoint are unchanged. The replacement record calendar/chips/stat tiles are no longer rendered.
- [x] Lab provides Focus / Rhythm / Weekly / Patterns. Observations are discrete; model paths are dashed; missing reports are hatched/hollow and excluded from comparison denominators. Event alignment includes adjacent calendar dates.
- [x] Regression tests, standalone TypeScript and production build pass. Browser tests cover 390x844 and 1280x844, light/dark Signals, reduced motion, save/reload, multi-signal timestamps, Undo and record-scoped deletion, with no horizontal page overflow or runtime errors.
- [ ] Physical iPhone Safari / installed-PWA touch and permission-context QA. Automated browser validation uses Chromium, not a physical iPhone; no Safari/PWA result is claimed.

## Screenshots

All screenshot data is synthetic and all API traffic was intercepted. Each mobile PNG is 390x844; desktop captures are 1280x844. These fixtures are test-only and are not used by the application.

| Screen | Mobile capture |
| --- | --- |
| Dashboard | [Dashboard](screenshots/390-dashboard.png) |
| Today's log | [Today's log](screenshots/390-todays-log.png) |
| Selected quick log | [Selection](screenshots/390-quick-log-selected.png) |
| Coffee choices | [Coffee](screenshots/390-coffee-selector.png) |
| Time keypad | [Keypad](screenshots/390-time-keypad.png) |
| State Map | [State Map](screenshots/390-state-map.png) |
| History | [History](screenshots/390-history.png) |
| Feelings detail | [Detail](screenshots/390-feelings-detail.png) |
| Earlier-format detail | [Legacy](screenshots/390-legacy-detail.png) |
| Delete confirmation | [Confirmation](screenshots/390-delete-confirmation.png) |
| Vyvanse Tracker | [Vyvanse](screenshots/390-tracker-vyvanse.png) |
| Fluoxetine Tracker | [Fluoxetine](screenshots/390-tracker-prozac.png) |
| Creatine Tracker | [Creatine](screenshots/390-tracker-creatine.png) |
| Coffee Tracker | [Coffee](screenshots/390-tracker-caffeine.png) |
| Alcohol Tracker | [Alcohol](screenshots/390-tracker-alcohol.png) |
| Caffeine graph / threshold | [Caffeine](screenshots/390-caffeine-graph.png) |
| Focus Lens | [Focus](screenshots/390-lab-focus.png) |
| Daily Rhythm | [Rhythm](screenshots/390-lab-rhythm.png) |
| Weekly Signature | [Weekly](screenshots/390-lab-weekly.png) |
| Pattern Lab | [Patterns](screenshots/390-lab-patterns.png) |
| Dark Dashboard | [Dark](screenshots/390-dashboard-dark.png) |
| Dark/reduced-motion State Map | [State Map](screenshots/390-state-map-dark-reduced-motion.png) |
| Dark/reduced-motion Lab | [Lab](screenshots/390-lab-dark-reduced-motion.png) |

## Defaults And Compatibility

- Permanent, confirmed Feelings deletion; no Recently Deleted system.
- Mood vocabulary and Gaussian anchors use the approved spec defaults. Phrases are derived; the existing `position`/`body` properties are compatibility projections for shared readers, not replacements for the new coordinates.
- Dashboard windows retain the existing app ranges: Now 12h, 24h, 2 Days 48h, Week 168h, all with the existing six-hour future estimate. No Fluoxetine/Creatine phase bars or new pharmacokinetic constants.
- Existing phase boundaries, medication/caffeine models, alcohol units, BAC calculations and authenticated Alcohol History loading are retained.
- Weekly glyphs use local clock hour and activation radius over two or four weeks. Comparisons use 35 days, exclude days without reports, and mark either group below eight days as a small sample. These are associations, not causal claims.
- Old observations without coordinates remain readable and are not assigned fabricated positions in the weekly glyphs.
- `StateMap.tsx` was renamed to `StateMapPanel.tsx` while retaining the `StateMap` export to avoid colliding with `stateMap.ts` on case-insensitive filesystems. There is one active State Map implementation.
- The existing Planner `PlannerAgenda.tsx` / `plannerAgenda.ts` naming collision was not changed. Local full-build/type validation used a case-sensitive APFS QA snapshot matching the review source, as production Linux does.
- The original checkout's Logger donut edits, untracked documents, credentials and other private files are excluded from this branch.

## Reproduction

Recorded results: 219 regression tests passed; standalone TypeScript passed; production build passed. The production TypeScript/CSS source was byte-compared with the case-sensitive build snapshot with no differences. The browser report is [browser-results.json](browser-results.json). Browser coverage also checks graph switching/range retention, all five production Tracker filters, theme persistence and live Auto switching.

```sh
node --test app/**/*.test.cjs app/**/*.test.mjs app/*.test.mjs
npx tsc --noEmit --incremental false
npm run build
```

The optional `scripts/signals2-qa.cjs` browser harness uses `PLAYWRIGHT_MODULE`, `CHROME_PATH` and `SIGNALS_QA_URL` to select a local browser/runtime. Build the local QA server with a placeholder Supabase URL `https://signals-qa.invalid` and placeholder anon key; do not point the test server at production. The harness intercepts all API requests and writes only test screenshots and its local JSON report.
