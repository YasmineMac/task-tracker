"use client";
import { useMemo, useState } from "react";
import type { MedicationEntry } from "../medicationStore/medicationTypes";
import { localSignalDate, relativeDay } from "./stateMap";
import { feelingReport, averageMatrixColour, matrixColour, moodPhrase } from "./feelingsModel";
const colour = (entry: MedicationEntry) => entry.entryType === "observation" ? "#5B6678" : entry.medication === "Vyvanse" ? "#5FA9FF" : entry.medication === "Prozac" ? "#C29EFF" : entry.medication === "Creatine" ? "#2ACEC6" : "#FCB100";
export function SignalsRecordCalendar({ entries, signal, today, onOpen, extras = [], availability = "ready" }: { entries: MedicationEntry[]; signal: string; today: string; onOpen: (entry: MedicationEntry) => void; availability?: "ready" | "loading" | "unavailable"; extras?: { id: string; date: string; timestamp: string | null; label: string; onOpen?: () => void }[] }) {
  const [selected, setSelected] = useState(today);
  const dates = useMemo(() => { const date = new Date(today + "T12:00:00"), offset = (date.getDay() + 6) % 7; const start = relativeDay(today, -28 - offset); return Array.from({ length: 35 }, (_, index) => relativeDay(start, index)); }, [today]);
  if (availability !== "ready") return <section role="status" className="rounded-[22px] bg-white p-4 text-sm text-slate-600">{availability === "loading" ? "Loading records…" : "Signal records unavailable. Unlogged days cannot be counted."}</section>;
  const filtered = entries.filter(entry => {
    if (Date.parse(entry.timestamp) > Date.now()) return false;
    if (signal === "feelings") return entry.entryType === "observation";
    if (signal === "all") return true;
    return entry.entryType === "input" && (signal === "vyvanse" ? entry.medication === "Vyvanse" : signal === "prozac" ? entry.medication === "Prozac" : signal === "creatine" ? entry.medication === "Creatine" : /coffee|caffeine/i.test(entry.medication ?? ""));
  });
  const byDay = new Map<string, MedicationEntry[]>();
  filtered.forEach(entry => { const date = localSignalDate(Date.parse(entry.timestamp)); byDay.set(date, [...(byDay.get(date) ?? []), entry]); });
  const records = (byDay.get(selected) ?? []).slice().sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const loggedDays = dates.filter(date => byDay.has(date) || extras.some(item=>item.date===date)).length, count = dates.reduce((sum, date) => sum + (byDay.get(date)?.length ?? 0) + extras.filter(item=>item.date===date).length, 0);
  return <section className="grid min-w-0 gap-4">
    <div className="grid grid-cols-2 gap-3"><div className="rounded-[22px] bg-white p-4"><strong className="block text-2xl">{count}</strong><span className="text-sm text-slate-600">{signal === "feelings" ? "Feelings logged" : "Records"}</span></div><div className="rounded-[22px] bg-white p-4"><strong className="block text-2xl">{signal === "feelings" ? dates.filter(date => date <= today).length - loggedDays : loggedDays}</strong><span className="text-sm text-slate-600">{signal === "feelings" ? "Unlogged days" : "Logged days"}</span></div></div>
    <div className="rounded-[22px] bg-white p-2.5 sm:p-4">
      <div className="mb-3 text-[17px] font-bold">{new Date(today + "T12:00:00").toLocaleDateString([], { month: "long", year: "numeric" })}</div>
      <div className="grid grid-cols-7 gap-2 text-center text-xs text-slate-600">{["M", "T", "W", "T", "F", "S", "S"].map((name, index) => <span key={index}>{name}</span>)}</div>
      <div className="mt-2 grid grid-cols-7 gap-0.5">{dates.map(date => {
        const all = byDay.get(date) ?? [], extra = extras.filter(item=>item.date===date), reports = all.map(entry => feelingReport(entry.metadata?.stateMap)).filter(report => report !== null);
        const fill = signal === "feelings" && reports.length ? averageMatrixColour(reports) : all.length + extra.length ? `color-mix(in srgb, ${all[0] ? colour(all[0]) : "#FB6A87"} ${Math.min(100, 25 + (all.length + extra.length) * 20)}%, white)` : "#EDF1F7";
        return <button key={date} type="button" disabled={date > today} aria-pressed={date === selected} aria-label={`${date} · ${all.length + extra.length} records`} onClick={() => setSelected(date)} className={`aspect-square min-h-11 rounded-lg text-xs font-medium text-[#0F1B2D] ${date === today ? "outline outline-1 outline-offset-2 outline-slate-900" : ""} ${date === selected ? "ring-2 ring-slate-600" : ""}`} style={{ backgroundColor: fill }}>{Number(date.slice(8))}</button>;
      })}</div>
    </div>
    <div className="rounded-[22px] bg-white p-4"><h3 className="mb-2 font-semibold">{new Date(selected + "T12:00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}</h3>{records.map(entry => { const report = feelingReport(entry.metadata?.stateMap); return <button key={entry.id} type="button" onClick={() => onOpen(entry)} className="flex min-h-11 w-full items-center gap-3 border-b border-slate-100 py-2 text-left text-sm"><time className="shrink-0 text-xs tabular-nums text-slate-600">{new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: report ? matrixColour(report.v, report.a) : colour(entry) }} /><span>{report ? moodPhrase(report.v, report.a) : entry.medication === "Prozac" ? "Fluoxetine" : entry.medication ?? entry.feeling}</span></button>; })}{extras.filter(item=>item.date===selected).map(item=><button key={item.id} type="button" disabled={!item.onOpen} onClick={item.onOpen} className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm"><time className="text-xs tabular-nums text-slate-600">{item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"}) : "Session date only"}</time><span className="size-2 shrink-0 rounded-full bg-[#FB6A87]" /><span>{item.label}</span></button>)}{!records.length && !extras.some(item=>item.date===selected) ? <p className="py-3 text-sm text-slate-600">No records logged.</p> : null}</div>
  </section>;
}
