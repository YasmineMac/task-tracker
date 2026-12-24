begin;

-- Stage 3 keeps one authoritative daily row per workspace and date.
-- Session metadata is isolated from existing browser-accessible signal entries.
create table public.alcohol_history_reconciled_sessions (
  sync_code text not null,
  session_start_date date not null,
  min_units numeric(14,6),
  max_units numeric(14,6),
  flags text[] not null,
  private_session jsonb not null check (jsonb_typeof(private_session) = 'object'),
  primary key (sync_code, session_start_date),
  foreign key (sync_code, session_start_date)
    references public.alcohol_history_daily (sync_code, session_start_date),
  check ((min_units is null and max_units is null) or
         (min_units is not null and max_units is not null and min_units >= 0
          and max_units >= min_units and max_units < 'Infinity'::numeric)),
  check (array_position(flags, null) is null and flags <@ array[
    'high_risk', 'first_blackout', 'aspiration_concern', 'quantity_uncertain', 'serving_abv_estimated'
  ]::text[])
);

alter table public.alcohol_history_reconciled_sessions enable row level security;
revoke all on public.alcohol_history_reconciled_sessions from public, anon, authenticated, service_role;
grant select (sync_code, session_start_date, min_units, max_units, flags)
  on public.alcohol_history_reconciled_sessions to service_role;

-- Executable by the database operator only. The private payload lives outside Git.
create function public.reconcile_alcohol_history(
  workspace text, payload jsonb, apply_changes boolean default false
) returns table (
  session_date date, disposition text, existing_timed bigint,
  drink_count integer, known_units numeric, minimum_units numeric, maximum_units numeric
)
language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare
  source_key constant text := 'chat_alcohol_202612_v1';
  session jsonb;
  day date;
  local_start timestamp;
  local_end timestamp;
  known numeric;
  low numeric;
  high numeric;
  count_unknown integer;
  session_flags text[];
  daily_flags text[];
  found_timed bigint;
  prior_blackout boolean;
  stored public.alcohol_history_daily%rowtype;
  pending jsonb := '[]';
  actual_drinks jsonb;
  expected_drinks jsonb;
  matches_session boolean;
  has_conflict boolean := false;
begin
  if nullif(btrim(workspace), '') is null or apply_changes is null
     or jsonb_typeof(payload) is distinct from 'array'
     or jsonb_array_length(payload) not between 1 and 31 then
    raise exception 'Invalid reconciliation input';
  end if;
  if (select count(distinct value->>'date') from jsonb_array_elements(payload))
     <> jsonb_array_length(payload) then
    raise exception 'Invalid or repeated session date';
  end if;

  -- Keep review and insertion consistent with concurrent operator and browser writes.
  -- A dry run takes only an ordinary snapshot and performs no writes.
  if apply_changes then
    lock table public.alcohol_history_daily, public.alcohol_history_drinks,
      public.alcohol_history_reconciled_sessions, public.signal_entries in share row exclusive mode;
  end if;

  for session in select value from jsonb_array_elements(payload) loop
    day := (session->>'date')::date;
    known := (session->>'known_units')::numeric(14,6);
    low := (session->>'min_units')::numeric(14,6);
    high := (session->>'max_units')::numeric(14,6);
    count_unknown := (session->>'unknown_count')::integer;
    daily_flags := case when count_unknown > 0
      then array['quantity_unknown', 'drink_recall_uncertain']::text[]
      else '{}'::text[] end;
    session_flags := array(select jsonb_array_elements_text(session->'flags'));
    local_start := (session->'private'->>'local_start')::timestamp;
    local_end := (session->'private'->>'local_end')::timestamp;

    if day is null or to_char(day,'YYYY-MM-DD') <> session->>'date'
       or known is not null and not (known >= 0 and known < 'Infinity'::numeric)
       or (low is null) <> (high is null)
       or low is not null and (known is not null or not (low >= 0 and high >= low and high < 'Infinity'::numeric))
       or count_unknown is null or count_unknown < 0 or (known is null and count_unknown = 0)
       or session_flags is null or not (session_flags <@ array[
         'high_risk', 'first_blackout', 'aspiration_concern', 'quantity_uncertain', 'serving_abv_estimated'
       ]::text[])
       or jsonb_typeof(session->'drinks') is distinct from 'array'
       or jsonb_array_length(session->'drinks') not between 1 and 50
       or jsonb_typeof(session->'private') is distinct from 'object'
       or local_start is null or local_start::date <> day
       or (local_end is not null and (local_end < local_start or local_end::date > day + 1)) then
      raise exception 'Invalid session fields';
    end if;

    -- Compare the canonical columns, including timestamp and flag fields, to
    -- detect manual edits rather than treating any matching ID as a replay.
    select jsonb_agg(jsonb_build_array(ord, d->>'category', d->>'name',
        (d->>'quantity')::numeric, (d->>'units')::numeric, d->>'zone',
        (d->>'serving_ml')::numeric, (d->>'abv')::numeric,
        (d->>'started_at')::timestamptz, (d->>'ended_at')::timestamptz,
        coalesce(d->>'timestamp_quality', 'unknown'), d->'flags') order by ord)
      into expected_drinks
      from jsonb_array_elements(session->'drinks') with ordinality as x(d, ord);
    select jsonb_agg(jsonb_build_array(source_row, drink_category, drink_name, quantity,
        estimated_uk_units, session_timezone, estimated_serving_ml, estimated_abv_percent,
        started_at, ended_at, timestamp_quality, to_jsonb(uncertainty_flags)) order by source_row)
      into actual_drinks
      from public.alcohol_history_drinks
      where sync_code = workspace and session_start_date = day and source_id = source_key;

    select * into stored from public.alcohol_history_daily where sync_code = workspace and session_start_date = day;
    select exists (
      select 1 from public.alcohol_history_reconciled_sessions as m
       where m.sync_code = workspace and m.session_start_date = day and m.flags = session_flags
        and m.min_units is not distinct from low and m.max_units is not distinct from high
        and m.private_session = session->'private'
    ) into matches_session;
    -- Boundary is deliberately conservative when exact legacy session linkage
    -- is unavailable. Nearby records, including after midnight, require review.
    select count(*) into found_timed from public.signal_entries as t
      where t.sync_code = workspace and t.signal_type = 'alcohol' and (
        (t.started_at < ((day + 2)::timestamp at time zone 'UTC')
         and coalesce(t.ended_at,t.started_at) >= (day::timestamp at time zone 'UTC') - interval '14 hours')
        or ('first_blackout' = any(session_flags) and t.feelings_symptoms::text ilike '%blackout%')
      );
    prior_blackout := 'first_blackout' = any(session_flags) and exists (
      select 1 from public.alcohol_history_daily as prior
      where prior.sync_code = workspace and prior.session_start_date <> day
        and 'first_blackout' = any(prior.uncertainty_flags)
    );
    session_date := day;
    existing_timed := found_timed;
    drink_count := jsonb_array_length(session->'drinks');
    known_units := known;
    minimum_units := low;
    maximum_units := high;

    if stored.source = source_key and stored.known_uk_units is not distinct from known
       and stored.unknown_count = count_unknown and stored.uncertainty_flags = daily_flags
       and expected_drinks = actual_drinks and matches_session and found_timed = 0 and not prior_blackout
       and not exists (select 1 from public.alcohol_history_drinks as d where d.sync_code = workspace
         and d.session_start_date = day and d.source_id <> source_key) then
      disposition := 'unchanged';
    elsif stored.sync_code is not null or found_timed > 0 or prior_blackout then
      disposition := 'conflict';
      has_conflict := true;
    else
      disposition := 'insert';
      pending := pending || jsonb_build_array(session || jsonb_build_object('daily_flags', daily_flags));
    end if;
    return next;
  end loop;

  if apply_changes and has_conflict then
    raise exception 'Reconciliation blocked by existing records; rerun dry run';
  end if;
  if not apply_changes then return; end if;

  for session in select value from jsonb_array_elements(pending) loop
    day := (session->>'date')::date;
    insert into public.alcohol_history_daily
      (sync_code, session_start_date, known_uk_units, unknown_count, uncertainty_flags, source)
      values (workspace, day, (session->>'known_units')::numeric, (session->>'unknown_count')::integer,
        array(select jsonb_array_elements_text(session->'daily_flags')), source_key);
    insert into public.alcohol_history_reconciled_sessions
      (sync_code, session_start_date, min_units, max_units, flags, private_session)
      values (workspace, day, (session->>'min_units')::numeric, (session->>'max_units')::numeric,
        array(select jsonb_array_elements_text(session->'flags')), session->'private');
    insert into public.alcohol_history_drinks
      (sync_code, session_start_date, source_id, source_row, drink_category, drink_name, quantity,
       estimated_serving_ml, estimated_abv_percent, estimated_uk_units, session_timezone,
       started_at, ended_at, timestamp_quality, uncertainty_flags)
      select workspace, day, source_key, ord::integer, d->>'category', d->>'name',
        (d->>'quantity')::numeric, (d->>'serving_ml')::numeric, (d->>'abv')::numeric, (d->>'units')::numeric, d->>'zone',
        (d->>'started_at')::timestamptz, (d->>'ended_at')::timestamptz, coalesce(d->>'timestamp_quality', 'unknown'),
        array(select jsonb_array_elements_text(d->'flags'))
      from jsonb_array_elements(session->'drinks') with ordinality as x(d, ord);
  end loop;
end;
$$;

revoke all on function public.reconcile_alcohol_history(text,jsonb,boolean) from public, anon, authenticated, service_role;

commit;
