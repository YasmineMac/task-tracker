import { plannerItemTitle, type PlannerDateItem } from "../planner/plannerDomain";
import type { dashboardSchedule } from "./dashboardSchedule";

type Entry = { item: PlannerDateItem; time: string };
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const offsetClock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset" });
const pixelsPerMs = 48 / 3_600_000;

function itemKey(item: PlannerDateItem) {
  return item.sourceType === "task_deadline" ? `task:${item.task.id}` : `${item.sourceType}:${item.event.id}`;
}

export function DashboardSchedule({ schedule, now, ready, appearance, open }: {
  schedule: ReturnType<typeof dashboardSchedule> | null; now: number; ready: boolean;
  appearance: (item: PlannerDateItem) => { colour: string; foreground: string };
  open: (item: PlannerDateItem) => void;
}) {
  const { allDay = [], untimed = [], points = [], events = [], axis } = schedule ?? {};
  const label = (time: number) => axis?.dayEnd === time ? "24:00" : (axis?.dst ? offsetClock : clock).format(time);
  const offset = (time: number) => axis ? (time - axis.start) * pixelsPerMs : 0;
  const compactEvents = events.filter(event => (event.actualEnd - event.actualStart) * pixelsPerMs < 42 || event.lanes > 2);

  function list(title: string, entries: Entry[]) {
    return entries.length ? <section className="grid gap-1.5" aria-label={title}>
      <h3 className="text-xs font-semibold text-slate-200">{title}</h3>
      {entries.map(({ item, time }) => <button key={itemKey(item)} type="button" onClick={() => open(item)}
        className="flex min-h-10 min-w-0 items-center justify-between gap-2 rounded-xl bg-white/10 px-2.5 text-left text-xs focus-visible:outline focus-visible:outline-white">
        <span className="flex min-w-0 items-center gap-2 [overflow-wrap:anywhere]"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: appearance(item).colour }} aria-hidden />{plannerItemTitle(item)}</span>
        {time ? <span className="shrink-0 tabular-nums text-slate-200">{time}</span> : null}
      </button>)}
    </section> : null;
  }

  return <div className="grid min-w-0 gap-3 border-t border-white/15 pt-3">
    {list("All-day commitments", allDay)}
    {axis ? <section aria-label="Timed schedule" className="min-w-0">
      <h3 className="mb-1.5 text-xs font-semibold text-slate-200">Timed schedule</h3>
      <div className="max-h-[min(62dvh,28rem)] overflow-y-auto overscroll-contain rounded-xl bg-black/15 px-2 py-3" tabIndex={0} role="region" aria-label="Scrollable time axis">
        <div className={`relative ${axis.dst ? "pl-[4.75rem]" : "pl-10"}`} style={{ height: offset(axis.end) }}>
          {axis.ticks.map(tick => <div key={tick} className="pointer-events-none absolute inset-x-0 flex h-0 items-center gap-1" style={{ top: offset(tick) }}>
            <span className={`text-[10px] tabular-nums text-slate-200 ${axis.dst ? "w-[4.5rem]" : "w-9"}`}>{label(tick)}</span><span className="h-px flex-1 bg-white/15" />
          </div>)}
          <div className="relative h-full">
            {events.map(event => {
              const { item, actualStart, actualEnd, lane, lanes } = event;
              const { colour, foreground } = appearance(item);
              const height = (actualEnd - actualStart) * pixelsPerMs;
              const time = `${label(actualStart)}–${label(actualEnd)}`;
              const title = plannerItemTitle(item);
              return <button key={itemKey(item)} type="button" onClick={() => open(item)} aria-label={`${title}, ${time}`}
                className="absolute overflow-hidden rounded-md text-left focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-white"
                style={{ top: offset(actualStart), height, left: `${lane / lanes * 100}%`, width: `calc(${100 / lanes}% - 2px)`, backgroundColor: colour, color: foreground }}>
                {height >= 42 && lanes <= 2 ? <span className="block px-1.5 text-[11px] leading-tight">
                  <strong className="block truncate">{title}</strong><span className="block truncate tabular-nums">{time}</span>
                </span> : null}
              </button>;
            })}
            {axis.nowInDay ? <span aria-label={`Now ${clock.format(now)}`} role="img" className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-white"
              style={{ top: offset(now) }}><span className="absolute -left-1 -top-[3px] size-2 rounded-full bg-white" /></span> : null}
          </div>
        </div>
      </div>
    </section> : <p className="text-xs text-slate-300">{ready ? "No timed events today" : "Schedule unavailable"}</p>}
    {list("Short or overlapping events", compactEvents.map(event => ({ item: event.item, time: `${clock.format(event.actualStart)}–${axis?.dayEnd === event.actualEnd ? "24:00" : clock.format(event.actualEnd)}` })))}
    {list("Scheduled start only", points)}
    {list("Untimed commitments", untimed.map(entry => ({ ...entry, time: entry.item.sourceType === "task_deadline" ? "Task deadline" : entry.time })))}
  </div>;
}
