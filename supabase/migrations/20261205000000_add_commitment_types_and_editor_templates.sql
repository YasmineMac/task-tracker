BEGIN;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS commitment jsonb
  CHECK (
    commitment IS NULL OR (
      jsonb_typeof(commitment) = 'object'
      AND commitment ? 'type'
      AND jsonb_typeof(commitment->'type') = 'string'
      AND (commitment->>'type') IN ('task', 'ongoing')
      AND CASE jsonb_typeof(commitment->'weeklyTarget')
        WHEN 'number' THEN (commitment->>'weeklyTarget')::numeric > 0
          AND (commitment->>'weeklyTarget')::numeric <= 168
        WHEN 'null' THEN true
        ELSE NOT (commitment ? 'weeklyTarget')
      END
    )
  );

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS editor_template jsonb
  CHECK (
    editor_template IS NULL OR (
      jsonb_typeof(editor_template) = 'object'
      AND editor_template ?& ARRAY['type', 'fields', 'weeklyTarget']
      AND jsonb_typeof(editor_template->'type') = 'string'
      AND (editor_template->>'type') IN ('task', 'ongoing')
      AND jsonb_typeof(editor_template->'fields') = 'array'
      AND editor_template->'fields' <@ '["deadline","priority","duration","difficulty","activity","notes","checklist","logged","target"]'::jsonb
      AND CASE jsonb_typeof(editor_template->'weeklyTarget')
        WHEN 'number' THEN (editor_template->>'weeklyTarget')::numeric > 0
          AND (editor_template->>'weeklyTarget')::numeric <= 168
        WHEN 'null' THEN true
        ELSE false
      END
    )
  );

COMMIT;
