"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { MedicationEntry } from "../medicationStore/medicationTypes";
import { feelingReport, INDICATORS, moodPhrase } from "./feelingsModel";
import { MatrixField } from "./StateMapPanel";

export function FeelingsDetail({ entry, onDelete }: { entry: MedicationEntry; onDelete: () => Promise<boolean> }) {
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const raw = entry.metadata?.stateMap as Record<string, unknown> | undefined;
  const report = feelingReport(raw), when = new Date(entry.timestamp).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const legacy = raw?.schema !== 2;
  return <section className="grid gap-3">
    {report ? <><MatrixField {...report} mini /><h2 className="text-center text-lg font-semibold">{moodPhrase(report.v, report.a)}</h2></> : <h2 className="text-lg font-semibold">{entry.feeling ?? "Feelings"}</h2>}
    <p className="text-center text-xs text-slate-500">{when}</p>
    {report ? <div className="flex flex-wrap justify-center gap-1.5">{report.indicators.map(id => { const item = INDICATORS.find(value => value.id === id)!; return <span key={id} className="rounded-full px-2.5 py-1.5 text-xs text-slate-700" style={{ backgroundColor: `color-mix(in srgb, ${item.colour} 18%, transparent)` }}>{item.label}</span>; })}</div> : null}
    {legacy ? <section className="grid gap-2 border-t border-slate-100 pt-3 text-sm"><h3 className="font-semibold">Recorded format: Earlier version</h3>
      {raw ? Object.entries(raw).filter(([key]) => !["position", "version"].includes(key)).map(([key, value]) => <div key={key} className="break-words"><span className="font-medium">{key === "pulseBpm" ? "Pulse" : key === "insomniaNight" ? "Insomnia" : key === "body" ? "Symptoms" : key}: </span>{key === "pulseBpm" ? `${String(value)} bpm` : typeof value === "object" ? JSON.stringify(value) : String(value)}</div>) : <>
        <div>{entry.feeling}</div>{Object.entries(entry.metadata ?? {}).map(([key,value])=><div key={key} className="break-words"><span className="font-medium">{key}: </span><span className="whitespace-pre-wrap">{typeof value === "object" ? JSON.stringify(value,null,2) : String(value)}</span></div>)}
      </>}
      {raw && raw.pulseBpm === undefined ? <p>Pulse: Not measured</p> : null}
      {raw && Boolean(entry.metadata?.stateMapLegacy) ? <div className="whitespace-pre-wrap break-words text-xs">{JSON.stringify(entry.metadata?.stateMapLegacy,null,2)}</div> : null}
    </section> : null}
    {confirm ? <div role="alertdialog" aria-modal="true" aria-labelledby="delete-feeling-title" aria-describedby="delete-feeling-description" className="grid gap-3 rounded-2xl bg-rose-50 p-4" onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); setConfirm(false); } }}>
      <h3 id="delete-feeling-title" className="font-semibold">Delete this entry?</h3><p id="delete-feeling-description" className="text-sm">{when} only. Other logs stay. This can’t be undone.</p>
      <div className="flex justify-end gap-2"><button type="button" autoFocus disabled={busy} onClick={() => setConfirm(false)} className="min-h-11 rounded-full px-4">Cancel</button><button type="button" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { if (!await onDelete()) setError("Could not delete. Try again."); } catch { setError("Could not delete. Try again."); } finally { setBusy(false); } }} className="min-h-11 rounded-full bg-[#D93A3A] px-4 text-white">{busy ? "Deleting…" : "Delete entry"}</button></div>
    </div> : <button type="button" onClick={() => setConfirm(true)} className="flex min-h-11 w-fit items-center gap-2 rounded-full px-2 text-sm text-[#D93A3A]"><Trash2 size={16} aria-hidden />Delete</button>}
    {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null}
  </section>;
}
