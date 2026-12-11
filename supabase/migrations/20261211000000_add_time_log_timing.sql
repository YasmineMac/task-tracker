begin;

create or replace function public.valid_time_log_timing(value jsonb)
returns boolean
language plpgsql
immutable
set search_path = pg_catalog
as $$
declare
  instant_pattern constant text := '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}([.][0-9]{1,6})?Z$';
  session_start timestamptz;
  session_end timestamptz;
  previous_end timestamptz;
  pause jsonb;
  pause_start timestamptz;
  pause_end timestamptz;
begin
  if value is null then return true; end if;
  if jsonb_typeof(value) <> 'object'
    or not (value ?& array['start', 'end', 'pauses'])
    or coalesce(value->>'start', '') !~ instant_pattern
    or jsonb_typeof(value->'pauses') <> 'array' then
    return false;
  end if;
  session_start := (value->>'start')::timestamptz;
  if value->'end' <> 'null'::jsonb then
    if coalesce(value->>'end', '') !~ instant_pattern then return false; end if;
    session_end := (value->>'end')::timestamptz;
    if session_end <= session_start then return false; end if;
  end if;
  previous_end := session_start;
  for pause in select jsonb_array_elements(value->'pauses') loop
    if coalesce(pause->>'start', '') !~ instant_pattern
      or coalesce(pause->>'end', '') !~ instant_pattern then
      return false;
    end if;
    pause_start := (pause->>'start')::timestamptz;
    pause_end := (pause->>'end')::timestamptz;
    if pause_start < previous_end or pause_end <= pause_start
      or (session_end is not null and pause_end > session_end) then
      return false;
    end if;
    previous_end := pause_end;
  end loop;
  return true;
exception when data_exception then
  return false;
end;
$$;

alter table public.time_logs
  add column if not exists timing jsonb
  check (public.valid_time_log_timing(timing));

commit;
