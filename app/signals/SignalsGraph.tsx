"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { MedicationEntry } from "../medicationStore/medicationTypes";
import { feelingReport, matrixColour, moodPhrase } from "./feelingsModel";

export function SignalsGraph({ start, end, now, entries, alcohol = [], level }: { start: number; end: number; now: number; entries: MedicationEntry[]; alcohol?: { id: string; startedAt: string; drinkType: string }[]; level: (kind: "vyvanse" | "caffeine", time: number) => number }) {
  const [domain, setDomain] = useState({ start, end }), current = useRef(domain);
  const [scrub, setScrub] = useState<number | null>(null), [visible, setVisible] = useState(["Vyvanse", "Caffeine", "Feelings", "Logged"]);
  const id = useId().replace(/:/g, "");
  useEffect(() => {
    const from = current.current, motion = matchMedia("(prefers-reduced-motion: reduce)"), began = performance.now(); let frame = 0;
    const update = (p: number) => { const eased = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; const next = { start: from.start + (start - from.start) * eased, end: from.end + (end - from.end) * eased }; current.current = next; setDomain(next); };
    const tick = (time: number) => { const p = motion.matches ? 1 : Math.min(1, (time - began) / 480); update(p); if (p < 1) frame = requestAnimationFrame(tick); };
    const reduce = () => { if (motion.matches) { cancelAnimationFrame(frame); update(1); } }; motion.addEventListener("change", reduce);
    frame = requestAnimationFrame(tick); return () => { cancelAnimationFrame(frame); motion.removeEventListener("change", reduce); };
  }, [start, end]);
  const span = domain.end - domain.start, x = (time: number) => 16 + (time - domain.start) / span * 328;
  const samples = useMemo(() => Array.from({ length: 241 }, (_, index) => { const time = domain.start + span * index / 240; return { time, vyvanse: level("vyvanse", time), caffeine: level("caffeine", time) }; }), [domain, span, level]);
  const maxima = { vyvanse: Math.max(1, ...samples.map(item => item.vyvanse)), caffeine: Math.max(1, ...samples.map(item => item.caffeine)) };
  const at = scrub ?? now, clock = (time: number) => new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const qualitative = (kind: "vyvanse" | "caffeine") => { const fraction = level(kind, at) / maxima[kind]; return fraction < .01 ? "none" : fraction < .25 ? "low" : fraction < .65 ? "moderate" : "high"; };
  const logs = entries.filter(entry => Date.parse(entry.timestamp) >= domain.start && Date.parse(entry.timestamp) <= domain.end);
  const nearest = logs.slice().sort((a, b) => Math.abs(Date.parse(a.timestamp) - at) - Math.abs(Date.parse(b.timestamp) - at))[0];
  const night: [number, number][] = []; const day = new Date(domain.start); day.setHours(0, 0, 0, 0);
  while (+day < domain.end) { const morning = new Date(day); morning.setHours(7); const evening = new Date(day); evening.setHours(23); const next = new Date(day); next.setDate(next.getDate() + 1); night.push([Math.max(+day, domain.start), Math.min(+morning, domain.end)], [Math.max(+evening, domain.start), Math.min(+next, domain.end)]); day.setDate(day.getDate() + 1); }
  const dotLabel = (entry: MedicationEntry) => { const report = feelingReport(entry.metadata?.stateMap); return report ? moodPhrase(report.v, report.a) : entry.medication === "Prozac" ? "Fluoxetine" : entry.medication ?? entry.feeling ?? "Feeling"; };
  return <section className="signals-surface min-w-0 rounded-[22px] bg-white p-3" aria-label="Signals timeline">
    <div className="min-h-16 text-xs leading-5 text-slate-600" aria-live="polite"><span className="tabular-nums">{scrub === null ? "Now " : ""}{clock(at)}</span> · Vyvanse ≈ {qualitative("vyvanse")} · Caffeine ≈ {qualitative("caffeine")}<div className="truncate">{nearest ? `${clock(Date.parse(nearest.timestamp))} · ${dotLabel(nearest)}` : "No logged events in this window"}</div></div>
    <svg viewBox="0 0 360 240" className="w-full touch-pan-y" role="img" aria-label="Estimated levels and exact logged events; drag to inspect" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); const box = event.currentTarget.getBoundingClientRect(); setScrub(domain.start + Math.max(0, Math.min(1, ((event.clientX - box.left) / box.width * 360 - 16) / 328)) * span); }} onPointerMove={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const box = event.currentTarget.getBoundingClientRect(); setScrub(domain.start + Math.max(0, Math.min(1, ((event.clientX - box.left) / box.width * 360 - 16) / 328)) * span); }} onLostPointerCapture={() => setScrub(null)}>
      <defs><clipPath id={`${id}-past`}><rect x="16" y="0" width={Math.max(0, Math.min(328, x(now) - 16))} height="240" /></clipPath><clipPath id={`${id}-future`}><rect x={Math.max(16, x(now))} y="0" width={Math.max(0, 344 - Math.max(16, x(now)))} height="240" /></clipPath></defs>
      {night.filter(([a, b]) => b > a).map(([a, b], index) => <rect key={index} x={x(a)} width={Math.max(0, x(b) - x(a))} y="8" height="196" fill="#EDF1F7" opacity=".65" />)}
      {[70, 140].map(y => <line key={y} x1="16" x2="344" y1={y} y2={y} stroke="#E3E7EE" strokeWidth=".5" />)}
      {(["vyvanse", "caffeine"] as const).map(kind => { if (!visible.includes(kind === "vyvanse" ? "Vyvanse" : "Caffeine")) return null; const colour = kind === "vyvanse" ? "#5FA9FF" : "#FCB100", path = samples.map((item, index) => `${index ? "L" : "M"}${x(item.time).toFixed(2)},${(140 - item[kind] / maxima[kind] * 115).toFixed(2)}`).join(" "); return <g key={kind}><path d={`${path} L344,140 L16,140Z`} fill={colour} opacity=".10" /><path d={path} fill="none" stroke={colour} strokeWidth="2" clipPath={`url(#${id}-past)`} /><path d={path} fill="none" stroke={colour} strokeWidth="2" strokeDasharray="4 4" opacity=".45" clipPath={`url(#${id}-future)`} /></g>; })}
      {logs.map(entry => { const report = feelingReport(entry.metadata?.stateMap), input = entry.entryType === "input"; if (!visible.includes(input ? "Logged" : "Feelings")) return null; const colour = input ? entry.medication === "Vyvanse" ? "#5FA9FF" : entry.medication === "Prozac" ? "#C29EFF" : entry.medication === "Creatine" ? "#2ACEC6" : "#FCB100" : report ? matrixColour(report.v, report.a) : "#5B6678"; return <circle key={entry.id} cx={x(Date.parse(entry.timestamp))} cy={input ? 195 : 166 - (report?.a ?? 0) * 10} r="3.5" fill={colour}><title>{clock(Date.parse(entry.timestamp))} · {dotLabel(entry)}</title></circle>; })}
      {visible.includes("Logged") ? alcohol.filter(entry => Date.parse(entry.startedAt) >= domain.start && Date.parse(entry.startedAt) <= domain.end).map(entry => <circle key={entry.id} cx={x(Date.parse(entry.startedAt))} cy="195" r="3.5" fill="#FB6A87"><title>{clock(Date.parse(entry.startedAt))} · {entry.drinkType}</title></circle>) : null}
      {now >= domain.start && now <= domain.end ? <g><line x1={x(now)} x2={x(now)} y1="8" y2="204" stroke="#5B6678" strokeDasharray="4 4" /><text x={Math.min(325, x(now) + 4)} y="18" fontSize="10" fill="#0F1B2D">Now</text></g> : null}
      {scrub !== null ? <line x1={x(scrub)} x2={x(scrub)} y1="8" y2="204" stroke="#0F1B2D" /> : null}
      {Array.from({ length: 5 }, (_, index) => { const t = domain.start + span * index / 4; return <text key={index} x={x(t)} y="229" textAnchor={index === 0 ? "start" : index === 4 ? "end" : "middle"} fontSize="10" fill="#5B6678">{clock(t)}</text>; })}
    </svg>
    <div className="flex flex-wrap justify-center gap-1">{["Vyvanse", "Caffeine", "Feelings", "Logged"].map(name => <button key={name} type="button" aria-pressed={visible.includes(name)} onClick={() => setVisible(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name])} className={`min-h-11 rounded-full px-3 text-xs ${visible.includes(name) ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"}`}>{name}</button>)}</div>
  </section>;
}
