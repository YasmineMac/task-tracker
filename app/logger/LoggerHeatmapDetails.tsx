import { monthHeatIntensity } from "../timeLogStore/loggerMonth";
import type { DaySession } from "../timeLogStore/loggerTimeline";
import type { TimeLog } from "../taskStore/taskTypes";
import type { LoggerIdentity } from "./LoggerVisuals";

export function heatmapBackground(hours: number, colour?: string, base = "#edf0f3") {
  return `color-mix(in srgb, ${colour ?? "#65768a"} ${monthHeatIntensity(hours) * 100}%, ${base})`;
}

const dateLabel = new Intl.DateTimeFormat("en", { weekday: "long", day: "numeric", month: "short", year: "numeric" });

export function LoggerHeatmapDetails({ date, sessions, identity, formatHours, openDay, onClose }: {
  date: string; sessions: DaySession[]; identity: (log: TimeLog) => LoggerIdentity; formatHours: (hours: number) => string;
  openDay: (date: string) => void; onClose: () => void;
}) {
  const groups = new Map<string, { info: LoggerIdentity; hours: number }>();
  for (const { log, hours } of sessions) {
    if (hours <= 0) continue;
    const info = identity(log);
    const key = info.categoryId ?? info.category;
    groups.set(key, { info, hours: (groups.get(key)?.hours ?? 0) + hours });
  }
  const categories = [...groups.entries()].sort(([, a], [, b]) => b.hours - a.hours);
  return <section className="mt-3 rounded-xl bg-slate-50 p-2.5" aria-label="Heatmap day details">
    <div className="flex items-start justify-between gap-2 text-xs">
      <h3 className="font-semibold">{dateLabel.format(new Date(`${date}T00:00:00`))}</h3>
      <span className="shrink-0 tabular-nums text-slate-700">{formatHours(sessions.reduce((sum, { hours }) => sum + hours, 0))}</span>
    </div>
    <ul className="mt-2 space-y-1">
      {categories.map(([id, { info, hours }]) => <li key={id} className="flex items-center gap-1.5 text-xs text-slate-600">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: info.colour }} />
        <span className="min-w-0 flex-1 break-words">{info.category}</span><span className="shrink-0 tabular-nums">{formatHours(hours)}</span>
      </li>)}
    </ul>
    <div className="mt-1 flex justify-end gap-2">
      <button type="button" className="min-h-9 rounded-full px-2 text-xs text-slate-600" onClick={onClose}>Close</button>
      <button type="button" className="min-h-9 rounded-full bg-white px-3 text-xs font-medium text-slate-950" onClick={() => openDay(date)}>Open Day</button>
    </div>
  </section>;
}
