"use client";

import { useRef, useState } from "react";
import { Activity, BatteryLow, Brain, HeartPulse, Moon, Utensils } from "lucide-react";
import { positionWithinMap, previousNightContext, readStateSnapshot, type ContextObservation, type StateSnapshot } from "./stateMap";
import { lastNightDate, suggestState } from "./stateSuggestion";

const actions = "min-h-10 rounded-full px-3 text-sm font-medium disabled:opacity-50";
const controls = [
  ["Appetite", "Appetite", Utensils, "#FFF0DB", "#9B541C"],
  ["Headache", "Headache", Brain, "#F1EAFB", "#714C98"],
  ["Jitteriness", "Jittery", Activity, "#FFF1D5", "#9A5C15"],
  ["Elevated pulse / heart symptoms", "High pulse", HeartPulse, "#FCE7EB", "#A84459"],
  ["Insomnia", "Insomnia", Moon, "#ECECF9", "#525989"],
  ["Low energy", "Low energy", BatteryLow, "#E3F4F1", "#346D65"],
] as const;
const appetiteLevels = ["none", "low", "normal", "high"] as const;

export function StateMap({ snapshot, date, observedAt, observations, vocabulary, onSave }: {
  snapshot?: StateSnapshot; date: string; observedAt: number; observations: ContextObservation[]; vocabulary: string[];
  onSave: (snapshot: StateSnapshot) => Promise<boolean>;
}) {
  const [position, setPosition] = useState(snapshot?.version === 2 ? snapshot.position : null);
  const [body, setBody] = useState(snapshot?.body ?? []);
  const [appetite, setAppetite] = useState(snapshot?.appetite);
  const [pulse, setPulse] = useState(snapshot?.pulseBpm?.toString() ?? "");
  const lastNight = lastNightDate(date || new Date(observedAt).toISOString().slice(0,10));
  const [otherNight, setOtherNight] = useState(Boolean(snapshot?.insomniaNight && snapshot.insomniaNight !== lastNight));
  const [nightDate, setNightDate] = useState(snapshot?.insomniaNight ?? lastNight);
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
  const invalidBpm = Boolean(body.includes("Elevated pulse / heart symptoms") && pulse !== "" && (!Number.isSafeInteger(Number(pulse)) || Number(pulse) <= 0));
  const insomniaNight = body.includes("Insomnia") ? (otherNight ? nightDate : lastNight) : undefined;
  const invalidNight = insomniaNight !== undefined && (!insomniaNight || insomniaNight > lastNight);

  function change(x: number, y: number) {
    setPosition(positionWithinMap(x, y));
    setCorrection("");
    setCorrecting(false);
    setError("");
  }

  async function save() {
    if (lock.current || invalidBpm || invalidNight || (!position && !body.length)) return;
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
      appetite: body.includes("Appetite") ? appetite : undefined,
      pulseBpm: body.includes("Elevated pulse / heart symptoms") && pulse ? Number(pulse) : undefined,
      insomniaNight,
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
      <div className="grid grid-cols-3 gap-1.5">{controls.map(([id, label, Icon, background, colour]) => <button key={id} type="button"
        aria-pressed={body.includes(id)} className="grid min-h-12 min-w-0 place-content-center justify-items-center gap-1 rounded-xl px-1 text-[11px] font-medium aria-pressed:ring-2 aria-pressed:ring-inset"
        style={{ backgroundColor: background, color: colour }} onClick={() => setBody((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id])}>
          <Icon size={15} aria-hidden />{label}</button>)}</div>
      {body.includes("Appetite") ? <div role="group" aria-label="Appetite level" className="grid grid-cols-4 gap-1">
        {appetiteLevels.map((level, index) => <button key={level} type="button" aria-pressed={appetite === level}
          onClick={() => setAppetite(level)} className="grid min-h-10 place-content-center justify-items-center gap-1 rounded-lg text-[11px] capitalize aria-pressed:bg-amber-100">
          <span aria-hidden className="grid size-4 place-items-center rounded-full border border-amber-700">{index ? <span className="rounded-full bg-amber-600" style={{ width: 3 + index * 3, height: 3 + index * 3 }} /> : null}</span>{level}</button>)}
      </div> : null}
      {body.includes("Elevated pulse / heart symptoms") ? <label className="flex min-w-0 items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
        <span>Measured heart rate <span className="text-slate-500">(BPM)</span></span>
        <input placeholder="Optional" className="h-10 w-24 shrink-0 appearance-none rounded-full bg-white px-3 text-center text-sm tabular-nums text-slate-950 ring-1 ring-inset ring-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-500 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" type="number" inputMode="numeric" min="1" step="1" value={pulse} onChange={(event) => setPulse(event.target.value)} />
      </label> : null}
      {body.includes("Insomnia") ? <div className="flex flex-wrap gap-2 text-xs" role="group" aria-label="Insomnia night">
        <button className="rounded-full bg-slate-100 px-2 py-2 aria-pressed:bg-indigo-100" type="button" aria-pressed={!otherNight} onClick={() => setOtherNight(false)}>Last night</button>
        <button className="rounded-full bg-slate-100 px-2 py-2 aria-pressed:bg-indigo-100" type="button" aria-pressed={otherNight} onClick={() => setOtherNight(true)}>Another night</button>
        {otherNight ? <input aria-label="Insomnia night date" className="min-w-0 max-w-full rounded-lg bg-slate-100 px-2" type="date" max={lastNight} value={nightDate} onChange={(event) => setNightDate(event.target.value)} /> : null}
      </div> : null}
    </fieldset>
    {correcting ? <label className="grid gap-1 text-xs">How would you describe it?
      <input maxLength={240} className="min-h-10 min-w-0 rounded-xl bg-slate-100 px-3" value={correction} onChange={(event) => setCorrection(event.target.value)} />
    </label> : null}
    <div className="flex flex-wrap gap-2">
      <button className={`${actions} bg-slate-900 text-white`} type="button" disabled={busy || invalidBpm || invalidNight || (!position && !body.length)} onClick={() => void save()}>
        {busy ? "Saving…" : position ? "Feels right" : "Save Body"}</button>
      {position && !correcting ? <button className={`${actions} bg-slate-100`} type="button" disabled={busy} onClick={() => setCorrecting(true)}>Not quite</button> : null}
    </div>
    {error ? <p role="alert" className="text-xs text-rose-800">{error}</p> : null}
  </section>;
}
