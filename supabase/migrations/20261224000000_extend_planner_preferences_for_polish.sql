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
  if key = 'brand:["pineapple"]' then return true; end if;
  if kind not in ('event', 'series', 'hidden', 'important', 'alias') then return false; end if;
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
  if kind = 'alias' then return false; end if;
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
  config jsonb;
  palette text[] := array['sunset','mango','peach','dusk','berry','lime','rose','aqua','night'];
  slot text;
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
  if kind = 'brand' then
    config := payload->'config';
    if payload - array['kind','label','config'] <> '{}'::jsonb
      or jsonb_typeof(config) is distinct from 'object'
      or config - array['favourites','fixed','iconMode','colourMode','gradients','nightGradients','favouriteGradients'] <> '{}'::jsonb
      or not (config ?& array['favourites','fixed','iconMode','colourMode','gradients','nightGradients','favouriteGradients'])
      or jsonb_typeof(config->'fixed') is distinct from 'number'
      or (config->>'fixed')::numeric not between 0 and 11
      or trunc((config->>'fixed')::numeric) <> (config->>'fixed')::numeric
      or coalesce(config->>'iconMode','') not in ('week','random','fixed')
      or coalesce(config->>'colourMode','') not in ('time','theme','fav')
      or jsonb_typeof(config->'favourites') is distinct from 'array' then return false; end if;
    if jsonb_array_length(config->'favourites') > 12 or exists (
      select 1 from jsonb_array_elements(config->'favourites') as fav(value)
      where case when jsonb_typeof(value) <> 'number' then true
        else (value::text)::numeric not between 0 and 11 or trunc((value::text)::numeric) <> (value::text)::numeric end
    ) or (select count(distinct value) from jsonb_array_elements(config->'favourites')) <> jsonb_array_length(config->'favourites')
      then return false; end if;
    foreach slot in array array['gradients','nightGradients','favouriteGradients'] loop
      if jsonb_typeof(config->slot) is distinct from 'array' then return false; end if;
      if jsonb_array_length(config->slot) <> (case when slot = 'favouriteGradients' then 12 else 4 end)
        or exists (select 1 from jsonb_array_elements(config->slot) as colour(value)
          where jsonb_typeof(value) <> 'string' or not (value #>> '{}' = any(palette))) then return false; end if;
    end loop;
    return true;
  end if;
  if kind in ('important','alias') then
    return payload - array['kind', 'label'] = '{}'::jsonb;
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
      'social', 'health', 'fitness', 'girlies', 'date_night', 'meetup', 'gathering', 'activity', 'culture', 'travel', 'admin', 'uncategorised')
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

commit;
