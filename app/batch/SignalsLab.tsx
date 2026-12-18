"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { relativeDay } from "../signals/stateMap";
import { focusContext, railPosition, repeatedPattern, rhythmDayBounds, timeRelativeToAnchor, type RhythmDay } from "../signals/patternTimeline";

const card = "grid min-w-0 gap-2 rounded-[22px] bg-white p-3 sm:p-4";
const clock = (date: number) => new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "shortOffset" });
const fullTime = (date: number) => new Date(date).toLocaleDateString([], { day: "numeric", month: "short" }) + " · " + clock(date);
const axisClock = (date: number) => new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function distance(offsetMs: number) {
  const minutes = Math.round(Math.abs(offsetMs) / 60_000);
  const value = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
  return !offsetMs ? "Same time" : minutes === 0 ? `<1m ${offsetMs < 0 ? "before" : "after"}` : `${value} ${offsetMs < 0 ? "before" : "after"}`;
}

export function SignalsLab({ today, signalsState, workState, dayFor, recordedDays }: {
  today: string; signalsState: "ready" | "loading" | "unavailable"; workState: "loading" | "ready" | "cached" | "unavailable"; recordedDays: string[];
  dayFor: (date: string) => RhythmDay;
}) {
  const [selected, setSelected] = useState("");
  const [anchorId, setAnchorId] = useState("");
  const date = selected || today;
  const next = relativeDay(date, 1);
  const { start, end } = rhythmDayBounds(date);
  const day = dayFor(date);
  const intakes = day.marks.filter(({ kind }) => kind === "intake");
  const observations = day.marks.filter(({ kind }) => kind === "observation");
  const anchor = day.marks.find(({ id }) => id === anchorId);
  const [anchorGroup, setAnchorGroup] = useState("");
  const [observationGroup, setObservationGroup] = useState("");
  const adjacent = [relativeDay(date, -1), date, next].map(dayFor);
  const focus = focusContext(day, adjacent[0], start);
  const allMarks = useMemo(() => recordedDays.flatMap((day) => dayFor(day).marks), [recordedDays, dayFor]);
  const intakeOptions = new Map(allMarks.filter(({ kind }) => kind === "intake").map(({ group, label }) => [group, label]));
  const observationOptions = new Map(allMarks.filter(({ kind }) => kind === "observation").map(({ group, label }) => [group, label]));
  const repetitions = anchorGroup && observationGroup && signalsState === "ready" ? repeatedPattern(allMarks, anchorGroup, observationGroup) : null;
  const workAvailable = workState === "ready" || workState === "cached";

  const neighbours = anchor ? timeRelativeToAnchor(anchor, {
    ...day, marks: adjacent.flatMap(({ marks }) => marks), fullWork: adjacent.flatMap(({ fullWork }) => fullWork),
  }).filter(({ time }) => time >= Date.parse(relativeDay(date, -1) + "T00:00:00") && time < Date.parse(relativeDay(date, 2) + "T00:00:00")) : [];

  function markerRail(label: string, marks: RhythmDay["marks"]) {
    return <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2">
      <span className="text-xs">{label}</span><div aria-label={label} className="relative h-4 rounded bg-slate-100">
        {marks.map((mark) => <span aria-hidden key={mark.id} title={`${clock(mark.time)} · ${mark.label}`} className="absolute inset-y-0 w-0.5 rounded" style={{ left: `${100 * railPosition(mark.time, start, end)}%`, backgroundColor: mark.colour }} />)}
      </div>
    </div>;
  }

  return <section aria-label="Signals Lab" className="mt-3 grid gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-full bg-white px-2">
      <button type="button" aria-label="Previous Lab day" className="grid size-10 place-items-center" disabled={!date} onClick={() => { setSelected(relativeDay(date, -1)); setAnchorId(""); }}><ArrowLeft size={17} /></button>
      <input aria-label="Lab date" type="date" value={date} max={today} className="min-h-10 min-w-0 max-w-full text-sm"
        onChange={(event) => { if (event.target.value && event.target.value <= today) { setSelected(event.target.value); setAnchorId(""); } }} />
      <button type="button" aria-label="Next Lab day" className="grid size-10 place-items-center disabled:opacity-40" disabled={!date || date >= today} onClick={() => { setSelected(next); setAnchorId(""); }}><ArrowRight size={17} /></button>
    </div>
    <section aria-label="Daily Rhythm" className={card}>
      <h2 className="font-semibold">Daily Rhythm</h2>
      <div className="ml-[6.5rem] flex justify-between text-[10px] tabular-nums text-slate-600"><span>00:00</span><span>{date ? axisClock(start + (end-start)/2) : ""}</span><span>24:00</span></div>
      {markerRail("Intakes", intakes)}
      {markerRail("Observations", observations)}
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2"><span className="text-xs">Logged work</span>
        <div className="relative h-4 rounded bg-slate-100">
          {day.work.map((part) => <span key={part.id} title={`${clock(part.start)}–${clock(part.end)}${part.kind === "envelope" ? " · work timing unknown" : ""}`}
            className={`absolute inset-y-0 rounded ${part.kind === "work" ? "bg-teal-600" : "bg-teal-100"}`} style={{ left: `${100 * railPosition(part.start, start, end)}%`, width: `${100 * (part.end-part.start)/(end-start)}%` }} />)}
        </div>
      </div>
      {signalsState !== "ready" ? <p role="status" className="text-xs text-slate-600">{signalsState === "loading" ? "Loading Signals…" : "Signals history unavailable."}</p> : null}
      {workState !== "ready" ? <p role="status" className="text-xs text-slate-600">{{ loading: "Loading Logger records…", cached: "Showing cached Logger records. Remote history could not be loaded.", unavailable: "Logger history unavailable." }[workState]}</p> : null}
      {date && end - start !== 86400000 ? <p className="text-xs text-slate-600">{(end-start)/3600000} elapsed hours on this local date.</p> : null}
      {day.marks.length || day.work.length ? <details className="rounded-xl bg-slate-50 px-2">
        <summary className="min-h-10 cursor-pointer py-2 text-sm">Recorded timestamps</summary>
        <ul className="divide-y divide-slate-200 text-xs">
          {[...day.marks.map(({ id, time, label }) => ({ id, time, label, detail: clock(time) })),
            ...day.work.map(({ id, start, end, kind }) => ({ id, time: start, label: kind === "work" ? "Logged work" : "Session timing uncertain", detail: `${clock(start)}–${clock(end)}` }))]
            .sort((a, b) => a.time - b.time).map(({ id, label, detail }) => <li key={id} className="flex flex-wrap justify-between gap-1 py-2 [overflow-wrap:anywhere]">
              <span>{label}</span><span className="tabular-nums">{detail}</span></li>)}
        </ul>
      </details> : null}
      {day.untimedCount ? <p className="text-xs text-slate-600">{day.untimedCount} Logger {day.untimedCount === 1 ? "record has" : "records have"} no exact work position.</p> : null}
      {!day.marks.length && !day.work.length && !day.untimedCount && workState === "ready" && signalsState === "ready" ? <p className="text-sm text-slate-600">No records on this date.</p> : null}
    </section>
    <section aria-label="Focus Lens" className={card}>
      <h2 className="font-semibold">Focus Lens</h2>
      <p className="text-xs text-slate-600">Recorded timing of intakes, observations and work. Timing alone does not establish cause.</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-50 p-2 text-xs"><span className="block text-slate-600">Logged work</span>
          <strong>{workAvailable ? day.recordedHours ? `${Math.round(day.recordedHours*60)} min` : workState === "cached" ? "No cached work" : "No work recorded" : "Unavailable"}</strong>
          {focus.overnightWork ? <span className="block text-slate-600">Includes work across midnight</span> : null}</div>
        <div className="rounded-xl bg-slate-50 p-2 text-xs"><span className="block text-slate-600">Observations during recorded work</span>
          <strong>{workAvailable && signalsState === "ready" ? `${focus.observations.filter(({ duringWork }) => duringWork).length} of ${focus.observations.length}` : "Unavailable"}</strong></div>
      </div>
      {signalsState === "ready" && (focus.intakes.length || focus.observations.length) ? <ol className="max-h-56 divide-y overflow-y-auto text-sm">
        {[...focus.intakes.map((mark) => ({ ...mark, detail: mark.time < start ? "Last intake of its type on the prior date" : "Recorded intake" })),
          ...focus.observations.map((mark) => ({ ...mark, detail: mark.duringWork ? "During recorded work" : "Recorded observation" }))]
          .sort((a, b) => a.time - b.time).map(({ id, time, label, detail, colour }) => <li key={id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 py-2">
            <span aria-hidden className="mt-1.5 size-2 rounded-full" style={{ background: colour }} />
            <span className="[overflow-wrap:anywhere]">{label}<span className="block text-xs text-slate-600">{fullTime(time)} · {detail}</span></span>
          </li>)}
      </ol> : <p className="text-sm text-slate-600">{signalsState === "ready" ? "No timed observations or intake context recorded." : "Signals records unavailable."}</p>}
    </section>
    <section aria-label="Time-aware Pattern Lab" className={card}>
      <h2 className="font-semibold">Time-aware Pattern Lab</h2>
      <label className="grid gap-1 text-sm">Compare around a record
        <select value={anchor?.id ?? ""} disabled={!day.marks.length} onChange={(event) => setAnchorId(event.target.value)}
          className="min-h-10 w-full min-w-0 rounded-xl bg-slate-100 px-2">
          <option value="">{day.marks.length ? "Select an intake or observation" : "No anchor records"}</option>
          {day.marks.map((mark) => <option key={mark.id} value={mark.id}>{clock(mark.time)} · {mark.label}</option>)}
        </select>
      </label>
      <fieldset className="grid min-w-0 gap-2 rounded-xl bg-slate-50 p-2 text-xs">
        <legend className="text-sm font-medium">Repeated timing</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1">Intake type<select value={anchorGroup} onChange={(event) => setAnchorGroup(event.target.value)} className="min-h-9 w-full rounded bg-white px-1"><option value="">Choose intake</option>{[...intakeOptions].map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="grid min-w-0 gap-1">Observation<select value={observationGroup} onChange={(event) => setObservationGroup(event.target.value)} className="min-h-9 w-full rounded bg-white px-1"><option value="">Choose observation</option>{[...observationOptions].map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        </div>
        {repetitions ? <>
          <p className="text-slate-700">{repetitions.observed} of {repetitions.episodes.length} intervals between recorded intakes contain the selected observation. The latest open interval is excluded.</p>
          <p className="text-slate-600">{repetitions.observed < 2 ? "There are not enough recorded occurrences to describe repeated timing. " : ""}An interval without a matching entry does not establish absence.</p>
          <details>
            <summary className="min-h-9 cursor-pointer py-2">Inspect recorded intervals</summary>
            <ol className="max-h-60 divide-y overflow-y-auto">{repetitions.episodes.map(({ anchor, next, matches }) => <li key={anchor.id} className="py-2">
              <span>{fullTime(anchor.time)} → {fullTime(next.time)}</span>
              {matches.length ? <ul className="mt-1 pl-2">{matches.map(({ id, time, offsetMs }) => <li key={id}>{fullTime(time)} · {distance(offsetMs)}</li>)}</ul> : <p className="mt-1 text-slate-600">No matching observation recorded</p>}
            </li>)}</ol>
          </details>
        </> : null}
      </fieldset>
      {anchor ? <>
        <p className="text-xs text-slate-600">Records from the preceding, selected and following calendar dates.</p>
        {neighbours.length ? <ol className="max-h-72 divide-y overflow-y-auto">{neighbours.map((event) => <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-1 py-2 text-sm">
          <span className="min-w-0 break-words">{event.label}</span><span className="text-xs tabular-nums text-slate-600">{fullTime(event.time)} · {distance(event.offsetMs)}</span>
        </li>)}</ol> : <p className="text-sm text-slate-600">No other timed records in this range.</p>}
      </> : null}
    </section>
  </section>;
}
