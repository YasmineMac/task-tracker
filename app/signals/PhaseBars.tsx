import { MorphBar } from "../batch/Bar";
import { signalPhaseView } from "./phaseTimeline";

export function PhaseBars({ elapsedMs, peakMs, effectMs }: { elapsedMs: number | null; peakMs: number; effectMs: number }) {
  const view = signalPhaseView(elapsedMs, peakMs, effectMs);
  const rows = [
    { title: "Concentration model", phases: [["Onset reference", view?.model === "before-peak"], ["Fading reference", view?.model === "at-or-after-peak"]] },
    { title: "Effect timer", phases: [["Active timer", view?.timer === "running"], ["Residual reference", view?.timer === "ended"]] },
  ] as const;
  return <section aria-label="Vyvanse phases" className="grid gap-2 rounded-[20px] bg-white p-3">
    <div className="flex flex-wrap justify-between gap-1 text-xs"><h2 className="font-semibold">Vyvanse phases</h2><span className="text-slate-600">{view ? "Estimates · no clinical phase boundaries" : "No valid dose logged"}</span></div>
    {rows.map(({ title, phases }) => <div key={title} className="grid grid-cols-[6.8rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1">
      <span className="text-[10px] text-slate-600">{title}</span>
      {phases.map(([label, selected]) => <div key={label} className="grid min-w-0 gap-0.5 text-center text-[10px]">
        <span className="h-1.5 overflow-hidden rounded-full bg-slate-100"><MorphBar fraction={selected ? 1 : 0} colour="#99E1FF" /></span>
        <span>{label}<span className="sr-only">{selected ? ", current reference" : ""}</span></span>
      </div>)}
    </div>)}
  </section>;
}
