# Project Pineapple — Logger V2
## Approved Codex implementation specification (29 December 2026)
Status: design approved; implementation outstanding. This file is a queued development brief, not an instruction to execute automatically. When explicitly asked to implement, audit the current repository first and follow this specification. Do not deploy to production without separate authorization and verification.

## 1. Objective and scope
Replace the existing clunky iPhone Log time modal (large recent-task tiles, four-column category grid with counts, conventional time fields and duplicate confirmation/actions) with one fluid, bottom-oriented quick-action interface. Priorities: minimum taps, accurate timestamps, specific-task selection, beautiful interaction. Design influences: native iOS floating panels and familiar controls, Apple Health color and intuitive visualization, Linear precision/minimal text, Pineapple playful morphing. Use compact colorful circular icons, progressive disclosure, direct manipulation, subtle haptics where supported. Preserve three modes: immediate recording, backdate ongoing session, retrospective completed session. Preserve current app navigation (Dashboard, Planner, Tasks, Logger, Signals), historical records, existing task relationships, Supabase/auth/access controls, PWA, working integrations and Logger analytics. No unrelated redesign of main Dashboard, Planner, Tasks, Signals, existing desktop layouts or analytics. Signals redesign is separate.

Before coding, inspect actual components, existing task/project/category hierarchy and eligibility rules, category icon/color tokens, session creation/editing and active-timer logic, database migrations/schema, timestamp/timezone handling, chart aggregation, shared app shell, responsive/PWA and motion utilities. Do not assume table names. Reuse existing architecture; additive, nondestructive, backwards-compatible migrations only. No synthetic production records.

## 2. Locked visual hierarchy
Reference colors from approved mockups: cool background #EAEDF3 / #EDF0F5; white floating panel; navy #172238 for primary action and live capsule; secondary surfaces #F4F6F9; muted text/icons #8491A5 / #94A3B8; sample accents #E5B934, #50BBD8, #B39AD4, #E68164, #EF994A; recording indicator #82D3AC. Use real existing project/category colors and icons instead of hardcoding example task data. Soft rounded surfaces, subtle shadows, limited borders, tabular numerals, large time values, compact labels, prominent selected task. Keep safe areas and bottom navigation usable.

Approved floating panel top-to-bottom:
```
             ━━━━━
Log time                 Search  ×
         Recent | Frequent
       ○   ○   ◉   ○   ○
             Project
           Specific task ⌄
     Now     Backdate     Completed
Date / Today                   Zoom
              1h 30m
━━ ▪▪ ━━━━┃████████┃━━━━━━━━
07:00    08:00    09:00    10:00
     Start 08:45  →  End 10:15
   [contextual keypad if requested]
   [overlap warning if applicable]
           [Save session]
```
Example times are illustrative. Small drag-handle visual, compact heading, search and close controls; Recent/Frequent segmented selector; magnetic dock; project caption, specific task title with dropdown; mode row; date/zoom; duration; horizontal timeline; start/end readouts; contextual keypad; conditional warning; single primary action. Panel adapts by mode: Now hides unnecessary time controls. Search/sibling list/keypad may expand panel; allow internal scroll when necessary. Do not force page scroll to primary action. Keep controls thumb-friendly, accessible touch targets, safe-area insets, keyboard handling, no horizontal overflow, preserve ordinary scrolling and desktop usability. No oversized grid, counts, duplicate confirmation, permanent date/time typing fields or Continue step.

## 3. Morphing Icon Dock (A+C, Magnetic Centre B)
- Approximately five visible circles, selected icon centered and enlarged (~68–76px), neighbors ~36–43px with accessible hit areas. Active saturated category fill with white/contrasting glyph; inactive softly tinted fill and colored glyph. Only selected project and task labels permanent, small colored underline. Use stable identities and shared layout motion.
- On selecting another icon, selected moves to center, enlarges, saturates; previous shrinks, neighbors rearrange, task name and timeline accent change. Do not expand in place or abruptly replace icons. Horizontally explore additional project shortcuts.
- One shortcut per eligible project/category grouping, not repeated identical icons for different tasks. Shortcut resolves to most recently logged eligible specific task. Persist actual task ID and existing relations, not generic category alone.
- On opening, automatically preselect overall most recently logged eligible task and center its project; do not auto-start recording. Transparent real-data fallback if no history. Follow existing eligibility rules; completed tasks may be valid for retrospective logs, inspect before excluding.
- Tap selected task name to expand compact sibling list immediately below; highlight selected item, collapse on selection, no extra confirmation or full-screen workflow. Hide unnecessary disclosure control for a single task.
- Recent sorts by latest eligible logged activity; Frequent by number of recorded sessions within meaningful recent period, NOT total accumulated hours. Exact window not locked: reuse existing convention or document configurable initial choice. Preserve selection when switching sort.
- Search icon reveals search across available tasks/projects/categories. Results show icon, specific task name, project caption and selected indication. Selecting result resolves task ID, centers project, updates task and timeline color, returns to compact dock. Search never starts session.

## 4. Logging modes
Three compact icon+short-label controls: Now (play), Backdate (history), Completed (check circle). Mode transition morphs controls without clearing selected task.
- Now: actual current timestamp, no manual time fields, Start timer action, contract into live capsule after persistence. Target one tap after opening if preselected task and Now mode.
- Backdate: earlier start, end is live current instant; only start handle editable; elapsed duration continuously calculated from historical start, never reset to zero. Primary action Start from HH:MM.
- Completed: select date, edit both start/end; calculate duration; Save session creates completed record, not live timer. Update analytics after successful persistence. Preserve existing overnight support.
- Keep one contextual action; no additional Continue button. Changing mode preserves selected task.

## 5. Intelligent Time Sculpting V3 (horizontal, Option B)
Approved horizontal 24-hour timeline, not circular dial. Neutral rounded rail ~30–38px high, compact axis labels, category-colored existing-session blocks slightly inset/subordinate, selected block in selected task color, dark navy boundary handles with small white grip lines, current-time marker and muted future region where relevant. Enlarged invisible hit targets. Large duration above rail, smaller muted units; below rail compact Start HH:MM → End HH:MM or Now readouts. Values update together during direct pointer/touch drag; no network wait.
- Drag left/right boundary to edit start/end; Completed mode drag entire block to translate both boundaries while preserving duration. Backdate/edit only start editable. No separate slider beneath chart.
- Explicit 24h / ~4h zoom control; animate scale change, preserve timestamps, keep boundaries discoverable. Optional pinch supplement only if reliable and not conflicting with scrolling.
- Show actual existing records for chosen date in their real colors/time positions; exclude edited session itself from overlap checks. Reveal gaps and session boundaries.
- Intelligent snapping while dragging near preceding end, following start or meaningful nearby time increments. Small threshold, visual feedback, easy to move away. Do not alter other records or override manually typed times. Threshold is technical parameter not fixed.
- Conditional concise overlap warning only when relevant. No automatic delete/truncate/overwrite. Existing overlap policy must be inspected; warning vs confirmation/blocking not yet locked. Preserve legitimate concurrency if supported; do not double-count metrics defined as unique work duration.
- Global chart/geometry morphing, direct responsive movement, subtle haptic feedback at meaningful intervals if available.

## 6. Tap-edge keypad (latest correction overrides earlier prototypes)
Remove all permanent fine adjustment buttons (−5m, −1m, +1m, +5m) and conventional always-visible time fields. Drag an editable handle to adjust; tap same handle to open compact numeric keypad visually anchored to that edge. Distinguish tap vs drag by gesture threshold; no accidental keypad on drag. Tapping corresponding timestamp readout may also open keypad.
```
Start time                   ×
             08:45
        1     2     3
        4     5     6
        7     8     9
      Clear   0     ⌫
             Done
```
Prefill current HH:MM; first digit permits easy replacement; clear, backspace, Done, cancel/close. Validate hour/minute, date and mode, end after start, no future completed times. Exact minute entry; do not enforce five-minute minimum if app permits shorter. Done updates timestamp/duration, morphs block, closes keypad; manual entry overrides snapping. Cancel preserves previous value. Accessible equivalent non-gesture input.

## 7. Floating Live Dock (Option B)
One globally mounted shared active-session component above existing bottom navigation; accessible on all five tabs. Not OS Dynamic Island, upper capsule, corner orb or separate stopwatch. Four connected visual states; paused variation.
- Idle: small dark navy rounded + Log time control opens panel, no recording on open.
- Recording: panel physically contracts into dark navy capsule, small category circle, specific task label, white HH:MM:SS elapsed time, green recording or amber paused dot, expand chevron. Compact, no wrapping timer or overflowing names.
- Expanded: tap capsule; larger icon and timer, specific task, Started HH:MM with edit pencil; three compact controls Pause/Resume, Switch, Finish. Collapse on demand.
- Finished: successful save transforms capsule to compact confirmation, task and duration, Undo. Only show success after actual persistence; return to idle after dismissal/expiry. Timeout not locked.
```
[ + Log time ]
       ↓
[ floating selector + time sculpting ]
       ↓ start / contract
[ ◉  Specific task    •  ⌃ ]
[    00:42:18             ]
       ↓ expand
[ 00:42:18                ]
[ Started         08:45 ✎ ]
[ Pause    Switch   Finish]
       ↓ finish
[ ✓ Session saved    Undo ]
```

## 8. All six additional timer features explicitly approved
1. Quick Switch: expand, tap Switch, reuse Morphing Icon Dock/sibling search, select, confirm Switch task. At same effective transition instant finish old and start new; preserve elapsed work excluding pauses; update analytics and task/color; cancel leaves old active state intact. Transactional or equivalently reliable persistence, no accidental overlapping active sessions or duplicates.
2. Edit start time: tap Started in expanded Dock; reuse Time Sculpting with editable start only, current end, drag or keypad; Update start time persists correction, recalculates elapsed work and preserves pause intervals appropriately; no new session; validate ambiguous edits affecting pauses; return to active Dock.
3. Pause/resume: persist start/end of breaks; support multiple pauses; exclude them from actual duration, not only visual stopwatch. Freeze working-time display while paused, continue accumulated time when resumed; recover paused state correctly.
4. Session recovery: restore active/paused session, task, timestamps and pause intervals after refresh, navigation, closure/reopen and PWA suspension. Persist timestamps; calculate elapsed from actual instants, not JS background interval. UI may refresh once per second while visible. Handle network/conflicting updates without creating duplicates. No claim of native background execution, lock-screen Live Activities or system Dynamic Island.
5. Undo finish: brief chance to reverse accidental completion, restore previous task and appropriate active/paused state, reverse/reconcile completed record and analytics without duplication. Exact timeout and whether intervening time counts are unresolved; document consistent choice, do not silently assume all intervening time worked.
6. Live analytics: existing today/current-task/category totals and compatible graphs update as active session progresses, exclude pauses, avoid per-second database writes, no duplicate completed counts. On finish reconcile transient and persisted contributions without double-counting. Preserve existing metric definitions and chart layouts.

## 9. Motion and accessibility
Mandatory global Pineapple chart morphing standard applies here: stable identities, shared layout transitions, geometry moves/resizes rather than abrupt replacement. Animate icon center/size/color and surrounding positions; labels, sibling expansion, mode panel, drag range, move block, zoom rescale, keypad confirmation, start contraction, timer expansion, switch identity, pause/resume, finish/undo and related charts. Smooth, interruptible, purposeful, mobile performant; direct manipulation must not lag; respect prefers-reduced-motion. Subtle haptics for meaningful selections/snapping/start/save where platform supports them; reliable visual fallback. Do not assume native iOS haptic API in a web PWA. Accessible labels/keyboard equivalents; no clipping or unintended horizontal overflow.

## 10. Data integrity and edge cases
Inspect real schema, store actual instants and task IDs, active/completed state, pause intervals and effective duration, edits/recovery state as appropriate. Working duration = elapsed minus excluded pauses. Render correct user/application timezone, handle prior dates, midnight, timezone changes, DST, reopen on new date, preserve existing overnight behavior; avoid inventing complex multi-day UI. Prevent repeated button presses, duplicate recovery, inconsistent Quick Switch, double-counted Undo and conflicting tab updates. Use existing auth and row access controls. Keep history and old calculations intact. No false success; preserve recoverable local input on errors. Handle empty/no eligible projects, deleted tasks, invalid/future timestamps, overlaps, network failures, already-active session, paused recovery and midnight edits.

Minimum-tap targets after panel open: start preselected task one tap in Now mode, other project's recent task two taps, sibling selection about four; one tap to expand active timer, one to pause/resume once expanded, one tap on handle to keypad. Do not remove essential validation to hit targets.

## 11. Excluded / superseded
Old large category grid and counts, desktop-style permanent form, circular Time Dial, main Color Tiles selector, Expand in Place, duplicate project icons, all permanent minute-adjustment buttons, permanent start/end typing fields, separate Continue step, top Dynamic Island, corner orb, separate stopwatch, native lock-screen/Live Activities, unrelated Dashboard/Signals/Planner/Tasks/analytics redesign. Latest corrections supersede older mockups.

## 12. Technical parameters still open
Frequency window and fallback eligibility, snap threshold, exact motion durations/easing, Undo timeout and treatment of intervening time, overlap warning vs block/confirm policy, start edits involving pauses, required migrations, overnight compatibility, actual haptic support and chart-specific active-session rendering. Inspect current behavior and choose conservative documented defaults. Isolate materially different UX or data semantics for review. Do not silently invent new requirements.

## 13. Implementation sequence
0 audit repo/data; 1 shared active state/duration/motion infrastructure; 2 compact floating input panel and three modes; 3 magnetic dock/hierarchy/search; 4 Time Sculpting V3/overlays/zoom/snapping/overlap/keypad; 5 global four-state Floating Live Dock; 6 six intelligence features; 7 regression, physical iPhone, persistence and accessibility testing. Work in reviewable batches, no unrelated redesign.

## 14. Acceptance checklist
- [ ] Historical records, tasks, auth, PWA, existing analytics and desktop preserved; no synthetic production data.
- [ ] Compact bottom panel, one primary action, no oversized grid/counts/Continue; all modes correct and preserve task.
- [ ] Magnetic center moves and enlarges, neighbors rearrange, real icons/colors, correct recent/frequent ordering, preselection, one shortcut per project resolving specific task, expandable siblings and global search.
- [ ] Horizontal full-day rail with real overlays, both completed handles, move block, live duration, zoom preserves times, snapping works without overriding keypad, conditional overlap warning, exact minute entry via tap edge, no permanent adjustment controls.
- [ ] Now actual timestamp, Backdate correct ongoing elapsed, Completed historical record without timer.
- [ ] Idle/recording/expanded/finished states and pause variation, global above-nav Dock, panel-to-capsule motion, correct active and paused recovery.
- [ ] Quick Switch atomic/equivalent; edit start preserves state; multiple breaks excluded; Undo reconciles record and elapsed; live analytics accurate without double-counting; failed persistence transparent.
- [ ] Smooth geometry and chart morphing, reduced motion, accessible controls, graceful haptic fallback, no clipping/overflow; verify real iPhone workflow.
- [ ] No excluded feature or unauthorized production deployment.

## 15. Required implementation report
Report current architecture discovered, files/components reused/changed/created, migrations, persistence strategy, each approved feature, visual comparison and deviations, all unapproved technical choices, tests performed, limitations, and actual deployment state. Do not describe prototypes as completed integration. Verify snapping, recovery and analytics rather than claiming them. Verify deployment if separately authorized.

Design principle: Select → Sculpt → Record → Morph → Analyse.
