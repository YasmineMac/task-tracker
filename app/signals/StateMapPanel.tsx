"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Activity, BatteryLow, Brain, Gauge, HeartPulse, Utensils, Waves, Wind, X } from "lucide-react";
import { readStateSnapshot, type ContextObservation, type StateSnapshot } from "./stateMap";
import { feelingReport, INDICATORS, matrixColour, MOODS, moodIndex, type Indicator } from "./feelingsModel";
import "./signals2.css";

export function MatrixField({ v, a, onChange, mini = false }: { v: number; a: number; onChange?: (v: number, a: number) => void; mini?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), pointer = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const context = canvas.current?.getContext("2d"); if (!context) return;
    for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
      context.fillStyle = matrixColour(x / 95 * 2 - 1, 1 - y / 95 * 2); context.fillRect(x, y, 1, 1);
    }
  }, []);
  const move = (element: HTMLElement, x: number, y: number) => {
    const box = element.getBoundingClientRect(), round = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 100) / 100;
    onChange?.(round((x - box.left) / box.width * 2 - 1), round(1 - (y - box.top) / box.height * 2));
  };
  return <div role={onChange ? "group" : "img"} aria-label={onChange ? "Valence and activation" : "Recorded valence and activation"} className={`relative mx-auto aspect-square w-full overflow-hidden ${mini ? "max-w-[150px] rounded-[22px]" : "max-w-[clamp(190px,34dvh,285px)] rounded-[30px] sm:max-w-[320px]"}`}>
    <canvas ref={canvas} width={96} height={96} className="absolute inset-0 h-full w-full" style={{ filter: "saturate(1.08)" }} aria-hidden />
    <span className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at 15% 10%, #ffffff44, transparent 65%)" }} />
    <span className="pointer-events-none absolute inset-x-3 top-1/2 border-t border-dashed border-white/70" /><span className="pointer-events-none absolute inset-y-3 left-1/2 border-l border-dashed border-white/70" />
    {!mini ? <div className="pointer-events-none absolute inset-0 text-xs text-[#0F1B2D]/70"><span className="absolute inset-x-0 top-3 text-center">High activation</span><span className="absolute inset-x-0 bottom-3 text-center">Low activation</span><span className="absolute left-0 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl] rotate-180">Unpleasant</span><span className="absolute right-0 top-1/2 -translate-y-1/2 [writing-mode:vertical-rl]">Pleasant</span></div> : null}
    <button type="button" aria-label="State map position. Arrow keys move; Shift moves faster." disabled={!onChange} className="absolute inset-0 touch-none rounded-[inherit] focus-visible:outline-2 focus-visible:outline-slate-900 disabled:opacity-100"
      onPointerDown={event => { if (!event.isPrimary || event.button !== 0) return; pointer.current = event.pointerId; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); move(event.currentTarget, event.clientX, event.clientY); }}
      onPointerMove={event => { if (pointer.current === event.pointerId) move(event.currentTarget, event.clientX, event.clientY); }} onLostPointerCapture={() => { pointer.current = null; setDragging(false); }}
      onKeyDown={event => { const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key]; if (!delta) return; event.preventDefault(); const step = event.shiftKey ? .2 : .05; onChange?.(Math.round(Math.max(-1, Math.min(1, v + delta[0] * step)) * 100) / 100, Math.round(Math.max(-1, Math.min(1, a + delta[1] * step)) * 100) / 100); }}>
      <span data-state-marker aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-md outline-2 outline-slate-900" style={{ left: `clamp(20px, ${(v + 1) * 50}%, calc(100% - 20px))`, top: `clamp(20px, ${(1 - a) * 50}%, calc(100% - 20px))`, backgroundColor: matrixColour(v, a), width: mini ? 22 : dragging ? 44 : 34, height: mini ? 22 : dragging ? 44 : 34 }} />
    </button>
  </div>;
}
const icons = { utensils: Utensils, brain: Brain, activity: Activity, heart: HeartPulse, waves: Waves, battery: BatteryLow, wind: Wind, gauge: Gauge };
export function StateMap({ snapshot, onSave, timeLabel = "Now", onTime, onClose }: {
  snapshot?: StateSnapshot; date: string; observedAt: number; observations: ContextObservation[]; vocabulary: string[];
  onSave: (snapshot: StateSnapshot) => Promise<boolean>; timeLabel?: string; onTime?: () => void; onClose?: () => void;
}) {
  const previous = feelingReport(snapshot);
  const [position, setPosition] = useState({ v: previous?.v ?? 0, a: previous?.a ?? 0 });
  const [phrase, setPhrase] = useState(() => moodIndex(position.v, position.a));
  const [indicators, setIndicators] = useState<Indicator[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => { if (previous) return; try { const raw = JSON.parse(sessionStorage.getItem("pineapple_state_position_v2") ?? "null"); if (typeof raw?.v === "number" && Math.abs(raw.v) <= 1 && typeof raw.a === "number" && Math.abs(raw.a) <= 1) { setPosition(raw); setPhrase(moodIndex(raw.v, raw.a)); } } catch { /* Optional position memory. */ } }, []);
  async function save() {
    if (lock.current) return; const next = readStateSnapshot({ schema: 2, ...position, indicators }); if (!next) { setError("Check the observation."); return; }
    lock.current = true; setBusy(true); setError("");
    try { if (!await onSave(next)) setError("Could not save. Your selection is kept; try again."); } catch { setError("Could not save. Your selection is kept; try again."); } finally { lock.current = false; setBusy(false); }
  }
  return <section aria-label="State Map" className="signals-two grid gap-2 sm:gap-3">
    <header className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold sm:text-2xl">How do you feel?</h2><button type="button" aria-label="Close State Map" disabled={busy} onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full bg-slate-100"><X size={21} aria-hidden /></button></header>
    <MatrixField {...position} onChange={busy ? undefined : (v, a) => { setPosition({ v, a }); setPhrase(current => moodIndex(v, a, current)); try { sessionStorage.setItem("pineapple_state_position_v2", JSON.stringify({ v, a })); } catch { /* Optional position memory. */ } }} />
    <div className="min-h-7 text-center text-[22px] sm:text-[26px] font-bold leading-tight" aria-live="polite"><span key={phrase} className="signals-phrase inline-block">{MOODS[phrase][2]}</span></div>
    <fieldset disabled={busy} className="grid grid-cols-2 gap-1.5" aria-label="Body indicators">{INDICATORS.map(item => { const Icon = icons[item.icon], active = indicators.includes(item.id); return <button key={item.id} type="button" aria-pressed={active} onClick={() => setIndicators(current => active ? current.filter(id => id !== item.id) : [...current, item.id])} className="signals-bloom relative isolate flex min-h-11 items-center justify-center gap-1.5 sm:min-h-12 overflow-hidden rounded-2xl bg-[#EDF1F7] px-2 text-sm font-medium text-[#0F1B2D]" style={{ "--bloom": item.colour } as CSSProperties}><span className="bloom-one" aria-hidden /><span className="bloom-two" aria-hidden /><Icon size={18} aria-hidden /><span>{item.label}</span></button>; })}</fieldset>
    <div className="flex items-center justify-between gap-3"><button type="button" disabled={busy} onClick={onTime} className="min-h-11 rounded-full bg-[#EDF1F7] px-4 text-sm font-medium">{timeLabel}</button><button type="button" disabled={busy} onClick={() => void save()} className="min-h-11 rounded-full bg-[#0F1B2D] px-7 text-base font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save"}</button></div>
    {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null}
  </section>;
}
