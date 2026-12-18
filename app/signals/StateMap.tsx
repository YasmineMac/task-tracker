"use client";

import { useRef, useState } from "react";
import { BODY_CONTEXT, positionWithinMap, previousNightContext, type ContextObservation, type StateSnapshot } from "./stateMap";

const action = "min-h-10 rounded-full bg-slate-100 px-3 text-sm font-medium disabled:opacity-50";

export function StateMap({ snapshot, date, observedAt, observations, vocabulary, onSave }: {
  snapshot?: StateSnapshot; date: string; observedAt: number; observations: ContextObservation[]; vocabulary: string[];
  onSave: (snapshot: StateSnapshot) => Promise<boolean>;
}) {
  const [position, setPosition] = useState(snapshot?.position ?? null);
  const [body, setBody] = useState(snapshot?.body ?? []);
  const [absent, setAbsent] = useState(snapshot?.bodyAbsent ?? []);
  const [nightStart, setNightStart] = useState("");
  const [nightEnd, setNightEnd] = useState("");
  const [words, setWords] = useState(snapshot?.words ?? "");
  const [food, setFood] = useState(snapshot?.food ?? "");
  const [interpretation, setInterpretation] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<"save" | "interpret" | null>(null);
  const lock = useRef(false);
  const pointer = useRef<number | null>(null);
  const night = previousNightContext(observations, date,
    nightStart && nightEnd ? { start: Date.parse(nightStart), end: Date.parse(nightEnd) } : undefined, observedAt);
  const invalidNight = Boolean((nightStart || nightEnd) && night.coverage !== "explicit");
  const nightText = !nightStart && !nightEnd && snapshot ? snapshot.previousNight : night.text
    ? (night.coverage === "night-tagged" ? "Night-tagged observations, period unconfirmed: " : "") + night.text
    : night.coverage === "explicit" ? "No matching insomnia observation in the selected period." : "";
  const requestWords = vocabulary.filter((word) => word.length <= 240).slice(0, 512);
  function change(x: number, y: number) {
    setPosition(positionWithinMap(x, y));
    setInterpretation("");
    setError("");
    setSaved(false);
  }

  async function act(intent: "save" | "interpret") {
    if (lock.current || !position || invalidNight) return;
    lock.current = true;
    setBusy(intent);
    setError("");
    const value = { position, body, bodyAbsent: absent, words: words.trim(), food: food.trim(), previousNight: nightText };
    try {
      if (intent === "save") {
        if (!await onSave(value)) throw new Error("Could not save the observation.");
        setSaved(true);
      } else {
        setInterpretation("");
        const response = await fetch("/api/signals/state-interpretation", {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ snapshot: value, vocabulary: requestWords }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Interpretation unavailable.");
        setInterpretation(result.interpretation);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }

  return <section aria-label="State Map 2.0" className="grid gap-3 rounded-[22px] bg-white p-3 sm:p-4">
    <h2 className="font-semibold">State Map</h2>
    <div aria-hidden className="text-center text-xs text-slate-600">More stimulated</div>
    <button type="button" aria-label="State map position. Use arrow keys to move the marker." disabled={!!busy}
      className="relative h-44 w-full touch-none rounded-2xl border border-slate-200 bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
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
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-slate-300" />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 border-l border-slate-300" />
      {position ? <span data-state-marker className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#172033] ring-2 ring-white" style={{ left: `${100*position.x}%`, top: `${100*position.y}%` }} /> : <span className="relative rounded bg-white px-2 py-1 text-sm text-slate-600">Place the marker</span>}
    </button>
    <div aria-hidden className="grid grid-cols-3 gap-1 text-xs text-slate-600"><span>Less clear</span><span className="text-center">Less stimulated</span><span className="text-right">More clear</span></div>
    <p className="sr-only" role="status">{position ? `Clarity ${Math.round(position.x*100)} of 100, stimulation ${Math.round((1-position.y)*100)} of 100` : "No position recorded"}</p>
    <label className="grid gap-1 text-sm">How you feel
      <textarea maxLength={240} rows={2} disabled={!!busy} className="w-full min-w-0 rounded-xl bg-slate-100 px-3 py-2" value={words} onChange={(event) => { setWords(event.target.value); setInterpretation(""); setSaved(false); }} />
    </label>
    <fieldset disabled={!!busy} className="grid gap-2">
      <legend className="text-sm font-medium">Body</legend>
      <div className="grid gap-1.5">{BODY_CONTEXT.map((name) => <label key={name} className="flex min-w-0 items-center justify-between gap-2 text-xs">
        <span>{name}</span>
        <select aria-label={name} className="min-h-9 rounded-lg bg-slate-100 px-1" value={body.includes(name) ? "present" : absent.includes(name) ? "absent" : ""}
          onChange={(event) => {
            const value = event.target.value;
            setBody((previous) => [...previous.filter((item) => item !== name), ...(value === "present" ? [name] : [])]);
            setAbsent((previous) => [...previous.filter((item) => item !== name), ...(value === "absent" ? [name] : [])]);
            setInterpretation(""); setSaved(false);
          }}>
          <option value="">Not recorded</option><option value="present">Present</option><option value="absent">Absent</option>
        </select>
      </label>)}</div>
      <label className="grid gap-1 text-sm">Food context
        <input maxLength={240} className="min-h-10 w-full min-w-0 rounded-xl bg-slate-100 px-3" value={food} onChange={(event) => { setFood(event.target.value); setInterpretation(""); setSaved(false); }} />
      </label>
    </fieldset>
    <details className="rounded-xl bg-slate-50 p-2">
      <summary className="cursor-pointer text-xs font-medium">Previous-night context</summary>
      <p className="my-2 text-xs text-slate-600">{nightText || "Actual period and insomnia context unavailable."}</p>
      <div className="grid gap-2">
        <label className="grid min-w-0 gap-1 text-xs">Period start<input aria-label="Previous-night period start" type="datetime-local" value={nightStart} disabled={!!busy} className="min-w-0 w-full" onChange={(event) => { setNightStart(event.target.value); setInterpretation(""); setSaved(false); }} /></label>
        <label className="grid min-w-0 gap-1 text-xs">Period end<input aria-label="Previous-night period end" type="datetime-local" value={nightEnd} disabled={!!busy} className="min-w-0 w-full" onChange={(event) => { setNightEnd(event.target.value); setInterpretation(""); setSaved(false); }} /></label>
      </div>
      {invalidNight ? <p className="text-xs text-rose-800">Enter both boundaries for the previous night.</p> : null}
    </details>
    <div className="flex flex-wrap gap-2">
      <button className={action} type="button" disabled={!position || invalidNight || !!busy || saved} onClick={() => void act("save")}>{busy === "save" ? "Saving…" : saved ? "Saved" : "Save observation"}</button>
      <button className={action} type="button" disabled={!position || invalidNight || !!busy} onClick={() => void act("interpret")}>{busy === "interpret" ? "Interpreting…" : "Generate interpretation"}</button>
    </div>
    <p className="text-xs text-slate-600">Generating sends the marker, selected context and up to 512 recorded terms to the configured AI provider.</p>
    {error ? <p role="alert" className="text-sm text-rose-800">{error}</p> : null}
    {interpretation ? <section aria-label="AI interpretation" className="rounded-xl bg-slate-50 p-3"><h3 className="text-xs font-semibold">AI interpretation</h3><p className="whitespace-pre-wrap break-words text-sm">{interpretation}</p></section> : null}
  </section>;
}
