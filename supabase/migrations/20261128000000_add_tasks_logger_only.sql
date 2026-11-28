-- Apply before enabling Logger-only task creation. Existing records stay normal tasks.
alter table public.tasks
  add column if not exists logger_only boolean not null default false;

create index if not exists tasks_sync_code_logger_only_idx
  on public.tasks (sync_code, logger_only);

comment on column public.tasks.logger_only is
  'Logger-only activity identity; excluded from normal task views and prioritisation.';
