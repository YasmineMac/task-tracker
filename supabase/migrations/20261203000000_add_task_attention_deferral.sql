alter table public.tasks
  add column if not exists attention_deferred boolean not null default false;

comment on column public.tasks.attention_deferred is
  'Withholds a task from Dashboard Attention until manually restored. Independent of task status.';
