begin;

create table if not exists public.attention_focus_groups (
  sync_code text primary key check (length(sync_code) between 1 and 128),
  config jsonb not null check (
    jsonb_typeof(config) = 'object'
    and config ? 'groups' and jsonb_typeof(config->'groups') = 'array'
    and config ? 'assignments' and jsonb_typeof(config->'assignments') = 'object'
    and octet_length(config::text) <= 32768
  ),
  revision integer not null check (revision > 0)
);

alter table public.attention_focus_groups enable row level security;
revoke all on public.attention_focus_groups from public, anon, authenticated;

create or replace function public.read_attention_focus(workspace_code text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('config', config, 'revision', revision)
  from public.attention_focus_groups where sync_code = workspace_code;
$$;

create or replace function public.write_attention_focus(workspace_code text, new_config jsonb, expected_revision integer)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare saved_revision integer;
begin
  if expected_revision = 0 then
    -- Only establish configuration for a workspace that already has categories.
    insert into public.attention_focus_groups (sync_code, config, revision)
    select workspace_code, new_config, 1
    where exists (select 1 from public.categories where sync_code = workspace_code)
    on conflict (sync_code) do nothing
    returning revision into saved_revision;
  else
    update public.attention_focus_groups
    set config = new_config, revision = revision + 1
    where sync_code = workspace_code and revision = expected_revision
    returning revision into saved_revision;
  end if;
  return saved_revision;
end;
$$;

revoke all on function public.read_attention_focus(text) from public;
revoke all on function public.write_attention_focus(text, jsonb, integer) from public;
grant execute on function public.read_attention_focus(text) to anon, authenticated;
grant execute on function public.write_attention_focus(text, jsonb, integer) to anon, authenticated;

commit;
