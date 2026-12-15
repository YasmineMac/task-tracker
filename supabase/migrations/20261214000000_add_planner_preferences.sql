begin;

create or replace function public.valid_planner_preference_key(key text)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare
  kind text;
  suffix text;
  parts jsonb;
  source text;
  part_count integer;
  canonical text;
begin
  if key is null or octet_length(key) not between 1 and 1024 then return false; end if;
  kind := split_part(key, ':', 1);
  suffix := substr(key, length(kind) + 2);
  if kind = 'title' then
    return suffix = normalize(suffix, NFKD) and suffix <> '' and suffix = lower(btrim(suffix))
      and suffix !~ '[[:punct:][:cntrl:]]|  '
      and replace(suffix, ' ', '') !~ '[[:space:]]';
  end if;
  if kind not in ('event', 'series', 'hidden') then return false; end if;
  parts := suffix::jsonb;
  if jsonb_typeof(parts) is distinct from 'array' then return false; end if;
  part_count := jsonb_array_length(parts);
  if jsonb_typeof(parts->0) is distinct from 'string'
     or jsonb_typeof(parts->1) is distinct from 'string'
     or length(btrim(parts->>1)) not between 1 and 512
     or (parts->>1) ~ '[[:cntrl:]]' then return false; end if;
  select '[' || string_agg(value::text, ',' order by ordinal) || ']'
    into canonical from jsonb_array_elements(parts) with ordinality as item(value, ordinal);
  if suffix <> canonical then return false; end if;
  source := parts->>0;
  if source = 'google' then
    return part_count = 3 and coalesce(jsonb_typeof(parts->2) = 'string', false)
      and length(btrim(parts->>2)) between 1 and 512 and (parts->>2) !~ '[[:cntrl:]]';
  end if;
  if (parts->>1) !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return false; end if;
  if source = 'deadline' then return kind <> 'series' and part_count = 2; end if;
  if source <> 'local' then return false; end if;
  if kind = 'series' then return part_count = 2; end if;
  if part_count <> 3 then return false; end if;
  if jsonb_typeof(parts->2) = 'null' then return true; end if;
  return coalesce(jsonb_typeof(parts->2) = 'string'
    and (parts->>2) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    and to_char((parts->>2)::date, 'YYYY-MM-DD') = parts->>2, false);
exception when data_exception then
  return false;
end;
$$;

create or replace function public.valid_planner_preference(key text, payload jsonb)
returns boolean language plpgsql immutable set search_path = ''
as $$
declare
  kind text := split_part(key, ':', 1);
  classification jsonb;
  effective_after numeric;
begin
  if not public.valid_planner_preference_key(key)
    or jsonb_typeof(payload) is distinct from 'object'
    or octet_length(payload::text) > 8192
    or jsonb_typeof(payload->'kind') is distinct from 'string'
    or payload->>'kind' is distinct from kind
    or jsonb_typeof(payload->'label') is distinct from 'string'
    or length(btrim(payload->>'label')) not between 1 and 512
    then return false;
  end if;
  if kind = 'hidden' then
    if payload - array['kind', 'label', 'date'] <> '{}'::jsonb then return false; end if;
    if not (payload ? 'date') then return true; end if;
    return coalesce(jsonb_typeof(payload->'date') = 'string'
      and (payload->>'date') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and to_char((payload->>'date')::date, 'YYYY-MM-DD') = payload->>'date', false);
  end if;
  classification := payload->'classification';
  if jsonb_typeof(classification) is distinct from 'object'
    or classification - array['category', 'type'] <> '{}'::jsonb
    or jsonb_typeof(classification->'category') is distinct from 'string'
    or jsonb_typeof(classification->'type') is distinct from 'string'
    or classification->>'category' not in ('university', 'career', 'skillset', 'languages',
      'social', 'health', 'fitness', 'culture', 'travel', 'admin', 'uncategorised')
    or classification->>'type' not in ('deadline', 'exam', 'presentation', 'class', 'meeting',
      'call', 'flight', 'trip', 'appointment', 'work', 'entertainment', 'general')
    then return false;
  end if;
  if kind <> 'title' then
    return payload - array['kind', 'label', 'classification'] = '{}'::jsonb;
  end if;
  if payload - array['kind', 'label', 'classification', 'effectiveAfter'] <> '{}'::jsonb
    or jsonb_typeof(payload->'effectiveAfter') is distinct from 'number'
    then return false;
  end if;
  effective_after := (payload->>'effectiveAfter')::numeric;
  return effective_after between 0 and 8640000000000000 and trunc(effective_after) = effective_after;
exception when data_exception then
  return false;
end;
$$;

create table if not exists public.planner_preferences (
  sync_code text not null check (sync_code ~ '^[A-Za-z0-9_-]{1,128}$'),
  preference_key text not null,
  preference_value jsonb not null,
  primary key (sync_code, preference_key)
);

alter table public.planner_preferences
  drop constraint if exists planner_preference_payload_valid;
alter table public.planner_preferences
  add constraint planner_preference_payload_valid
  check (public.valid_planner_preference(preference_key, preference_value));
alter table public.planner_preferences enable row level security;
revoke all on public.planner_preferences from public, anon, authenticated;

create or replace function public.read_planner_preferences(workspace_code text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(preference_key, preference_value), '{}'::jsonb)
  from public.planner_preferences
  where workspace_code ~ '^[A-Za-z0-9_-]{1,128}$'
    and sync_code = workspace_code;
$$;

create or replace function public.write_planner_preference(workspace_code text, preference_key text, preference_value jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if workspace_code is null or workspace_code !~ '^[A-Za-z0-9_-]{1,128}$'
    or not public.valid_planner_preference_key(preference_key)
    or not exists (select 1 from public.categories where sync_code = workspace_code)
    then return false;
  end if;
  if preference_value is null then
    delete from public.planner_preferences as pref
    where pref.sync_code = workspace_code and pref.preference_key = $2;
  else
    if not public.valid_planner_preference(preference_key, preference_value) then return false; end if;
    insert into public.planner_preferences (sync_code, preference_key, preference_value)
    values ($1, $2, $3)
    on conflict on constraint planner_preferences_pkey do update
      set preference_value = excluded.preference_value;
  end if;
  return true;
end;
$$;

revoke all on function public.valid_planner_preference_key(text) from public, anon, authenticated;
revoke all on function public.valid_planner_preference(text, jsonb) from public, anon, authenticated;
revoke all on function public.read_planner_preferences(text) from public, anon, authenticated;
revoke all on function public.write_planner_preference(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.read_planner_preferences(text) to service_role;
grant execute on function public.write_planner_preference(text, text, jsonb) to service_role;

commit;
