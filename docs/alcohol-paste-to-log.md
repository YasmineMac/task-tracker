# Alcohol Tracker · Paste to log

The Alcohol Tracker uses its existing paired-device session. Set server-only
`AI_GATEWAY_API_KEY` in Vercel. `AI_GATEWAY_MODEL` optionally overrides
`openai/gpt-4.1-mini`. The model must support structured output and AI Gateway's
zero-data-retention routing. The route also uses the existing
`ALCOHOL_HISTORY_APP_ORIGIN` and `ALCOHOL_HISTORY_SYNC_CODE` settings.

The extraction request sends the pasted excerpt to AI Gateway with zero-data-
retention routing requested and AI SDK input/output telemetry disabled. It
does not save the excerpt. Only the selected, reviewed drinks are submitted
for insertion. Feelings do not go into the save request.

Review nights in Dubai time. A drink before 06:00 belongs to the previous
night. A session range does not supply an individual drink timestamp.
Unknown quantities remain unknown and do not produce invented units.
Possible duplicates are flagged from available Tracker records and are
unselected by default. Recheck the receipt before repeating a save if a
network error makes the outcome ambiguous.
