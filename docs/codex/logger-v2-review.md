# Logger V2 review notes

The mobile capture panel uses the existing Logger task and category relationships.
This branch uses categories for the approved project shortcuts because main
stores the task's category and canonical task ID. It adds no new project data.
The existing desktop capture, historical editor and Planner-linked capture
continue through their existing paths.

Recent sorts by latest logged activity. Frequent counts individual records
during the last 30 days. Without history, eligible task titles provide a
deterministic order. The shortcut opens the best-ranked task for each category.
The dock never starts a timer from selection alone.

The rail uses actual instants for positioned sessions and local wall time for
labels. Date-only sessions still count towards Recent and Frequent. Existing
interval boundaries and five-minute increments are snap candidates within
four minutes during drag. The keypad uses exact local minutes and rejects
nonexistent wall times. An unchanged keypad time preserves the original
instant. For an edited ambiguous autumn clock time the browser selects the
earlier occurrence. Overlap is a warning. Existing concurrent history remains
editable through its normal path.

The live timer projects working time from stored timestamps and pauses. A
workspace may already contain several legacy open sessions. The dock shows
the most recent, and older open sessions remain accessible in Logger. The
mobile transition guard serializes starts, switches and Undo operations
issued through the new RPC. Older desktop clients still use their existing
write path. The dock refreshes the remote session state on foreground return
when no local mutation is in flight.

Undo is available for 12 seconds. It reopens the same record. The gap after
Finish is recorded as a pause if the prior state was recording, and an
existing pause stays open if the prior state was paused. Start corrections
that would cross a recorded pause or remove all previously worked time are
rejected. Haptics use browser vibration where available.

## Migration and review

The additive migration `20261230000000_add_logger_session_transition.sql` adds
one security-invoker RPC. It adds no columns or policies and inherits the
caller's time-log permissions. Start, Quick Switch and Undo require it.
The app reports unavailability if the function is absent. Completed captures,
pause and ordinary edits continue to use existing persistence.

The local PostgreSQL fixture verifies rollback, workspace scoping and conflicts.
For interactive acceptance of the hosted Preview, apply the migration only
to an isolated test Supabase project configured for that Preview. Verify with
synthetic data before requesting separate production migration approval. No
production migration is part of this branch review.

To roll back the additive function, first remove dependent app code, then drop
`public.transition_logger_session(text,text,jsonb,jsonb,jsonb)`. Existing
session records and pause intervals do not require rollback.
