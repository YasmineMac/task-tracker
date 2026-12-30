import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const requireModule = createRequire(import.meta.url);
const engine = process.env.PGLITE_MODULE;
const migration = new URL("../supabase/migrations/20261230000000_add_logger_session_transition.sql", import.meta.url);
const timing = new URL("../supabase/migrations/20261211000000_add_time_log_timing.sql", import.meta.url);
test("atomic start, switch and undo preserve scope and roll back failed inserts", { skip: !engine }, async () => {
  const { PGlite } = requireModule(engine);
  const db = new PGlite();
  const start = "2042-11-04T08:00:00.000Z";
  const end = "2042-11-04T09:00:00.000Z";
  const first = {
    id: "f0000000-0000-4000-8000-000000000001", sync_code: "fixture", task_id:"e0000000-0000-4000-8000-000000000001",
    date:"2042-11-04", start_time:"08:00", note:"", paused_seconds:0, timing:{start,end:null,pauses:[]},
  };
  const next = { ...first,id:"f0000000-0000-4000-8000-000000000002", task_id:"e0000000-0000-4000-8000-000000000002",
    start_time:"09:00",timing:{start:end,end:null,pauses:[]} };
  const finished = {...first,end_date:"2042-11-04",end_time:"09:00",hours:1,timing:{start,end,pauses:[]}};
  const run = async (op, expected, closed, opened, space = "fixture") =>
    (await db.query("select public.transition_logger_session($1,$2,$3::jsonb,$4::jsonb,$5::jsonb) as saved",
      [space,op,expected,closed,opened])).rows[0].saved;
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create table public.tasks (id uuid primary key, sync_code text not null);
      insert into public.tasks values
        ('e0000000-0000-4000-8000-000000000001','fixture'),
        ('e0000000-0000-4000-8000-000000000002','fixture'),
        ('e0000000-0000-4000-8000-000000000003','another');
      grant select on public.tasks to anon;
      create table public.time_logs (
        id uuid primary key, sync_code text not null, task_id uuid not null, date date not null,
        start_time time not null, end_date date, end_time time, hours numeric, note text,
        paused_at timestamptz, paused_seconds numeric
      );
      alter table public.time_logs enable row level security;
      create policy scoped on time_logs for all to anon
        using (sync_code = current_setting('pineapple.test_workspace'))
        with check (sync_code = current_setting('pineapple.test_workspace'));
      grant select, insert, update on time_logs to anon;
    `);
    await db.exec(readFileSync(timing,"utf8"));
    await db.exec(readFileSync(migration,"utf8"));
    await db.exec("set role anon; set pineapple.test_workspace = 'fixture'");
    assert.equal(await run("start",null,null,{...first,task_id:"e0000000-0000-4000-8000-000000000003"}),false);
    assert.equal(await run("start",null,null,first),true);
    assert.equal(await run("start",null,null,next),false);
    assert.equal(await run("switch",{...first,note:"stale"},finished,next),false);
    await assert.rejects(run("switch",first,finished,{...next,sync_code:"fixture",date:null}));
    assert.equal((await db.query("select hours from time_logs")).rows[0].hours,null);
    assert.equal(await run("switch",first,finished,next),true);
    assert.equal(await run("undo",finished,null,first),false);
    const closedNext={...next,end_date:"2042-11-04",end_time:"10:00",hours:1,
      timing:{start:end,end:"2042-11-04T10:00:00.000Z",pauses:[]}};
    await db.query("update public.time_logs set hours = 1, end_date = $1, end_time=$2, timing=$3 where id=$4",
      [closedNext.end_date,closedNext.end_time,closedNext.timing,next.id]);
    assert.equal(await run("undo",closedNext,null,next),true);
    assert.equal((await db.query("select count(*)::int as count from time_logs where hours is null")).rows[0].count,1);
    await assert.rejects(run("start",null,null,{...first,task_id:"e0000000-0000-4000-8000-000000000003",sync_code:"another",id:"f0000000-0000-4000-8000-000000000003"},"another"));
  } finally { await db.close(); }
});
