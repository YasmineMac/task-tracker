# Pineapple polish preferences

The additive migration replaces only the existing key and payload validators. It allows two fully validated preference forms inside the current paired-device storage. Existing category, series, title, important and hidden preferences retain their rules. The new alias is local to Pineapple, scoped to a Google calendar and event occurrence. The logo selector uses the same saved workspace preference on paired devices. Daily icon rotation uses the shared Europe/Madrid date. Time-of-day colours use each device’s local hour.

## Manual application

1. Verify the Supabase project and save the current definitions of `public.valid_planner_preference_key(text)` and `public.valid_planner_preference(text,jsonb)`. Confirm they match the validators in the semantic-category migration.
2. Run only `supabase/migrations/20261224000000_extend_planner_preferences_for_polish.sql` in Supabase SQL Editor. It changes validators and leaves tables, columns, policies, privileges and stored rows intact.
3. On a paired Preview device, save a logo setting and a local title alias. Confirm each survives refresh and appears on a second paired device. Confirm Google Calendar still shows its original event title.

## Rollback

Run [the rollback SQL](../scripts/rollback_pineapple_polish_validation.sql) in the same project. It restores the two previous validator definitions inside one transaction. Before using the rollback after new settings have already been saved, export the affected preference rows. Restoring the old definitions leaves those rows in place, but they no longer pass the old validator for future writes or validator-constrained restores. Use the preceding application version to ignore the two extended preference kinds. Reapplying the new validator makes those retained settings writable again. The rollback performs no record deletion.
