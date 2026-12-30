begin;

-- Uses the existing caller's time_logs privileges and RLS. Never elevates access.
create function public.transition_logger_session(
  workspace text, operation text, expected jsonb, closed_log jsonb, opened_log jsonb
) returns boolean
language plpgsql security invoker set search_path = public, pg_temp
as $$
declare
  prior public.time_logs%rowtype;
  actual public.time_logs%rowtype;
  closed_row public.time_logs%rowtype;
  opened public.time_logs%rowtype;
begin
  if workspace is null or btrim(workspace) = '' or operation is null
     or operation not in ('start', 'switch', 'undo') or opened_log is null then
    return false;
  end if;
  opened := jsonb_populate_record(null::public.time_logs, opened_log);
  if opened.sync_code is distinct from workspace or opened.id is null or opened.task_id is null
     or opened.hours is not null or opened.end_date is not null or opened.end_time is not null
     or opened.timing->>'start' is null or opened.timing->>'end' is not null
     or not exists (select 1 from public.tasks where id = opened.task_id and sync_code = workspace) then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('pineapple_logger:' || workspace, 0));
  if operation <> 'start' then
    prior := jsonb_populate_record(null::public.time_logs, expected);
    select * into actual from public.time_logs where sync_code = workspace and id = prior.id for update;
    if not found or prior.sync_code is distinct from workspace
       or actual.task_id is distinct from prior.task_id or actual.date is distinct from prior.date
       or actual.start_time is distinct from prior.start_time or actual.end_date is distinct from prior.end_date
       or actual.end_time is distinct from prior.end_time or actual.hours is distinct from prior.hours
       or coalesce(actual.note,'') is distinct from coalesce(prior.note,'')
       or actual.timing is distinct from prior.timing
       or actual.paused_at is distinct from prior.paused_at
       or coalesce(actual.paused_seconds,0) is distinct from coalesce(prior.paused_seconds,0) then
      return false;
    end if;
  end if;
  if exists (select 1 from public.time_logs where sync_code = workspace and hours is null
             and end_time is null and (operation <> 'switch' or id <> prior.id)) then
    return false;
  end if;

  if operation = 'undo' then
    if prior.hours is null or opened.id <> prior.id or opened.task_id <> prior.task_id
       or opened.timing->>'start' is distinct from prior.timing->>'start' then return false; end if;
    update public.time_logs set hours=null, end_date=null, end_time=null,
      timing=opened.timing, paused_at=opened.paused_at, paused_seconds=opened.paused_seconds
      where id=prior.id and sync_code=workspace;
    return found;
  end if;

  if operation = 'switch' then
    closed_row := jsonb_populate_record(null::public.time_logs, closed_log);
    if prior.hours is not null or prior.end_time is not null or opened.id = prior.id or opened.task_id = prior.task_id
       or closed_row.id is distinct from prior.id or closed_row.sync_code is distinct from workspace
       or closed_row.hours is null or closed_row.hours <= 0 or closed_row.end_time is null or closed_row.end_date is null
       or closed_row.timing->>'start' is distinct from prior.timing->>'start'
       or (closed_row.timing->>'end')::timestamptz is distinct from (opened.timing->>'start')::timestamptz then
      return false;
    end if;
    update public.time_logs set hours=closed_row.hours, end_date=closed_row.end_date, end_time=closed_row.end_time,
      timing=closed_row.timing, paused_at=null, paused_seconds=closed_row.paused_seconds
      where id=prior.id and sync_code=workspace;
    if not found then return false; end if;
  end if;

  insert into public.time_logs (id, sync_code, task_id, date, start_time, end_date, end_time, hours, note, timing, paused_at, paused_seconds)
    values (opened.id, opened.sync_code, opened.task_id, opened.date, opened.start_time,
            null, null, null, opened.note, opened.timing, opened.paused_at, opened.paused_seconds);
  return true;
end;
$$;
revoke all on function public.transition_logger_session(text,text,jsonb,jsonb,jsonb) from public;
grant execute on function public.transition_logger_session(text,text,jsonb,jsonb,jsonb) to anon, authenticated;

commit;
