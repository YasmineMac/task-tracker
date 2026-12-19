"use client";

import { useRef, useState } from "react";
import { Activity, BatteryLow, Brain, HeartPulse, Utensils, Waves } from "lucide-react";
import { positionWithinMap, previousNightContext, readStateSnapshot, type ContextObservation, type StateSnapshot } from "./stateMap";
import { suggestState } from "./stateSuggestion";

const actions = "min-h-10 rounded-full px-3 text-sm font-medium disabled:opacity-50";
const controls = [
  ["Low appetite", "Low appetite", Utensils, "#FFB52E"],
  ["Headache", "Headache", Brain, "#BD9AFF"],
  ["Jitteriness", "Jittery", Activity, "#FF956D"],
  ["Elevated pulse / heart symptoms", "High pulse", HeartPulse, "#FF7897"],
  ["Nauseous", "Nauseous", Waves, "#93DA58"],
  ["Low energy", "Low energy", BatteryLow, "#66B7FF"],
] as const;

export function StateMap({ snapshot, date, observedAt, observations, vocabulary, onSave }: {
  snapshot?: StateSnapshot; date: string; observedAt: number; observations: ContextObservation[]; vocabulary: string[];
  onSave: (snapshot: StateSnapshot) => Promise<boolean>;
}) {
  const [position, setPosition] = useState(snapshot?.version === 2 ? snapshot.position : null);
  const [body, setBody] = useState(snapshot?.body ?? []);
  const [correcting, setCorrecting] = useState(false);
  const [correction, setCorrection] = useState(snapshot?.confirmed?.corrected ? snapshot.confirmed.title : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pointer = useRef<number | null>(null);
  const samePosition = position && snapshot?.version === 2 && position.x === snapshot.position?.x && position.y === snapshot.position.y;
  const original = samePosition ? snapshot.confirmed : undefined;
  const suggestion = position ? original ? { title: original.title, description: original.description, words: original.feelings } :
    suggestState(position, vocabulary) : null;
  function change(x: number, y: number) {
    setPosition(positionWithinMap(x, y));
    setCorrection("");
    setCorrecting(false);
    setError("");
  }

  async function save() {
    if (lock.current || (!position && !body.length)) return;
    const corrected = Boolean(correction.trim());
    const confirmed = original && correction.trim() === (original.corrected ? original.title : "") ? original : suggestion ? {
      title: correction.trim() || suggestion.title,
      description: corrected ? "" : suggestion.description,
      feelings: corrected ? [] : suggestion.words,
      corrected,
    } : undefined;
    const next = readStateSnapshot({
      version: 2, position, confirmed, body, bodyAbsent: snapshot?.bodyAbsent?.filter((item) => !body.includes(item)),
      words: snapshot?.words ?? "", food: snapshot?.food ?? "", previousNight: snapshot?.previousNight ?? previousNightContext(observations, date, undefined, observedAt).text,
      appetite: body.includes("Appetite") ? snapshot?.appetite : undefined,
      pulseBpm: body.includes("Elevated pulse / heart symptoms") ? snapshot?.pulseBpm : undefined,
      insomniaNight: body.includes("Insomnia") ? snapshot?.insomniaNight : undefined,
    });
    if (!next) { setError("Check the observation details."); return; }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (!await onSave(next)) setError("Could not save the observation. Try again.");
    } catch {
      setError("Could not save the observation. Try again.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <section aria-label="State Map 2.0" className="grid gap-2 px-1 sm:gap-2.5">
    <header className="flex items-center justify-between gap-2">
      <h2 className="font-semibold text-slate-950">How are you feeling?</h2>
      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{snapshot ? new Date(observedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Now"}</span>
    </header>
    {snapshot && !snapshot.version ? <p className="text-xs text-slate-600">Earlier map coordinates remain in the original record.</p> : null}
    <div className="mx-auto grid w-full max-w-[232px] gap-0.5 sm:max-w-[254px] sm:gap-1">
      <span className="text-center text-[11px] text-slate-600">High activation</span>
      <button type="button" aria-label="State map position. Use arrow keys to move the marker." disabled={busy}
        className="relative aspect-square w-full touch-none rounded-[22px] focus-visible:outline-2 focus-visible:outline-blue-700"
        style={{ backgroundImage: "linear-gradient(to right, #D88BAE, #75CAA5)" }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          const bounds = event.currentTarget.getBoundingClientRect();
          change((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
        }}
        onPointerMove={(event) => {
          if (pointer.current !== event.pointerId) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          change((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
        }}
        onLostPointerCapture={() => { pointer.current = null; }}
        onClick={(event) => { if (event.detail === 0 && !position) change(0.5, 0.5); }}
        onKeyDown={(event) => {
          const delta = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[event.key];
          if (!delta) return;
          event.preventDefault();
          change((position?.x ?? 0.5) + delta[0], (position?.y ?? 0.5) + delta[1]);
        }}>
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: "linear-gradient(to right, #7C96BE, #8FC7CA)", maskImage: "linear-gradient(transparent, black)" }} />
        <span aria-hidden className="pointer-events-none absolute inset-x-2 top-1/2 border-t border-dashed border-white/65" />
        <span aria-hidden className="pointer-events-none absolute inset-y-2 left-1/2 border-l border-dashed border-white/65" />
        {position ? <span data-state-marker className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-white/20 shadow-md" style={{ left: `${100*position.x}%`, top: `${100*position.y}%` }} /> : null}
      </button>
      <div aria-hidden className="flex justify-between gap-1 text-[10px] text-slate-600"><span>Unpleasant</span><span>Low activation</span><span>Pleasant</span></div>
    </div>
    {suggestion && position ? <div aria-live="polite" className="grid gap-1 text-center">
      <span className="text-xs text-slate-600">Does this feel right?</span>
      <strong className="text-sm">{correction.trim() || suggestion.title}</strong>
      {!correction.trim() ? <><span className="text-xs text-slate-700">{suggestion.words.join(" · ")}</span><span className="text-xs text-slate-600">{suggestion.description}</span></> : null}
      <div className="mt-1 grid grid-cols-2 gap-2 text-left text-[10px] text-slate-600">
        {[["Pleasantness", position.x, "#75CAA5"], ["Activation", 1-position.y, "#7C96BE"]].map(([name, value, colour]) => <div key={name}>
          {name}<div className="mt-1 h-1 rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${Number(value)*100}%`, backgroundColor: String(colour) }} /></div>
        </div>)}
      </div>
    </div> : null}
    <fieldset disabled={busy} className="grid min-w-0 gap-2">
      <legend className="mb-1 text-sm font-semibold">Body</legend>
      <div className="grid grid-cols-2 gap-1.5">
        {controls.map(([id, label, Icon, colour]) => {
          const key = id === "Low appetite" && snapshot?.appetite === "low" &&
            snapshot.body.includes("Appetite") && !snapshot.body.includes(id) ? "Appetite" : id;
          return <button key={id} type="button" aria-pressed={body.includes(key)}
            className="group relative isolate flex min-h-12 min-w-0 items-center justify-center gap-1.5 overflow-hidden rounded-xl bg-slate-100 px-2 text-xs font-medium text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-700"
            onClick={() => setBody((previous) => previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key])}>
            <span aria-hidden className="pointer-events-none absolute -inset-[45%] scale-0 group-aria-pressed:scale-100 motion-safe:transition-transform motion-safe:duration-[400ms] motion-safe:ease-[cubic-bezier(.22,.72,.28,1)]"
              style={{ backgroundColor: colour, borderRadius: "44% 56% 58% 42% / 52% 43% 57% 48%" }} />
            <Icon size={16} aria-hidden className="relative shrink-0" />
            <span className="relative">{label}</span>
          </button>;
        })}
      </div>
    </fieldset>
    {correcting ? <label className="grid gap-1 text-xs">How would you describe it?
      <input maxLength={240} className="min-h-10 min-w-0 rounded-xl bg-slate-100 px-3" value={correction} onChange={(event) => setCorrection(event.target.value)} />
    </label> : null}
    <div className="flex flex-wrap gap-2">
      <button className={`${actions} bg-slate-900 text-white`} type="button" disabled={busy || (!position && !body.length)} onClick={() => void save()}>
        {busy ? "Saving…" : position ? "Feels right" : "Save Body"}</button>
      {position && !correcting ? <button className={`${actions} bg-slate-100`} type="button" disabled={busy} onClick={() => setCorrecting(true)}>Not quite</button> : null}
    </div>
    {error ? <p role="alert" className="text-xs text-rose-800">{error}</p> : null}
  </section>;
}
