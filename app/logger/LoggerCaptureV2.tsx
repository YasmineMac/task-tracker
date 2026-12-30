"use client";

import { Check, ChevronDown, ChevronUp, History, Pause, Pencil, Play, Plus, Repeat2, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { Task, TimeLog } from "../taskStore/taskTypes";
import { projectOpenSession } from "../timeLogStore/loggerDay";
import { destinationGroups, logEnd, logStart, loggerFrequencyWindow, minuteMs, nearestSculptSnap, overlapsSculpt, parseSculptClock, wallDate, wallTime, type CaptureMode } from "./loggerCaptureV2";
import "./loggerCaptureV2.css";

export type CaptureIdentity = { label: string; category: string; colour: string; icon: ReactNode };
export type CaptureSubmission = { mode: CaptureMode; taskId: string; start: number; end: number };
const modeOptions = [["now", "Now", Play], ["backdate", "Backdate", History], ["completed", "Completed", Check]] as const;
const compactTime = (ms: number) => {
  const minutes = Math.max(0, Math.floor(ms / minuteMs));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
};
export function haptic() { if (typeof navigator.vibrate === "function") navigator.vibrate(8); }
export async function contractLoggerCapture() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const panel = document.querySelector<HTMLDialogElement>(".lc-panel[open]");
  const dock = document.querySelector<HTMLElement>(".lc-dock");
  if (!panel?.animate || !dock) return;
  const from = panel.getBoundingClientRect(), to = dock.getBoundingClientRect();
  if (!from.width || !from.height || !to.width || !to.height) return;
  const x = to.x + to.width / 2 - from.x - from.width / 2;
  const y = to.y + to.height / 2 - from.y - from.height / 2;
  await panel.animate([{ transform: "none" }, {
    transform: `translate(${x}px,${y}px) scale(${to.width / from.width},${to.height / from.height})`,
    borderRadius: "32px", opacity: 0,
  }], { duration: 210, easing: "cubic-bezier(.2,.7,.25,1)", fill: "forwards" }).finished.catch(() => {});
}
const accent = (colour: string) => ({ "--capture-accent": colour }) as CSSProperties;
const dateAt = (instant: number) => wallDate(new Date(instant));
const timeAt = (instant: number) => wallTime(new Date(instant));

function Keypad({ edge, value, close, apply }: { edge: "start" | "end"; value: number; close: () => void; apply: (input: string) => boolean }) {
  const [digits, setDigits] = useState(timeAt(value).replace(":", ""));
  const [replace, setReplace] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const append = (digit: string) => { setDigits(current => replace ? digit : (current + digit).slice(0, 4)); setReplace(false); setInvalid(false); };
  const remove = () => { setDigits(current => current.slice(0, -1)); setReplace(false); setInvalid(false); };
  const finish = () => { if (digits.length !== 4 || !apply(digits.slice(0, 2) + ":" + digits.slice(2))) setInvalid(true); };
  return <section className="lc-keypad" aria-label={edge === "start" ? "Start time keypad" : "End time keypad"}
    onKeyDown={event => {
      if (/^\d$/.test(event.key)) { event.preventDefault(); append(event.key); }
      if (event.key === "Backspace") { event.preventDefault(); remove(); }
    }}>
    <header><b>{edge === "start" ? "Start time" : "End time"}</b><button type="button" onClick={close} aria-label="Cancel keypad"><X size={16} /></button></header>
    <output>{digits.slice(0, 2).padEnd(2, "–")}:{digits.slice(2).padEnd(2, "–")}</output>
    {invalid && <p role="alert">Choose a valid time within the session dates.</p>}
    <div>{["1","2","3","4","5","6","7","8","9","Clear","0","⌫"].map(digit => <button type="button" key={digit}
      aria-label={digit === "⌫" ? "Backspace" : digit} onClick={() => {
        if (digit === "Clear") { setDigits(""); setReplace(false); setInvalid(false); }
        else if (digit === "⌫") remove();
        else append(digit);
      }}>{digit}</button>)}</div>
    <button type="button" className="lc-primary" onClick={finish}>Done</button>
  </section>;
}

function Sculptor({ mode, now, start, end, logs, identity, change, excluded }: {
  mode: CaptureMode; now: number; start: number; end: number; logs: TimeLog[]; identity: (id: string) => CaptureIdentity;
  change: (start: number, end: number) => void; excluded?: string;
}) {
  const [zoom, setZoom] = useState(false);
  const [viewport, setViewport] = useState<number | null>(null);
  const [edge, setEdge] = useState<"start" | "end" | null>(null);
  const [snap, setSnap] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; start: number; end: number; edge: "start" | "end" | "move"; width: number; window: number; changed: boolean; snap: number | null } | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const completed = mode === "completed";
  const shownEnd = completed ? end : now;
  const day = dateAt(start);
  const first = +new Date(day + "T00:00:00");
  const next = new Date(first); next.setDate(next.getDate() + 1);
  const endOfDay = +next;
  const full = endOfDay - first;
  const windowSize = zoom ? Math.min(full, 240 * minuteMs) : full;
  const rangeStart = zoom ? (viewport ?? Math.max(first, Math.min(endOfDay - windowSize, start - 60 * minuteMs)))
    : Math.max(first, completed && shownEnd > endOfDay ? shownEnd - full : first);
  const rangeEnd = rangeStart + windowSize;
  const position = (ms: number) => Math.max(0, Math.min(100, (ms - rangeStart) / windowSize * 100));
  const overlays = useMemo(() => logs.filter(log => log.id !== excluded).flatMap(log => {
    const from = logStart(log), to = logEnd(log, now);
    return Number.isFinite(from) && Number.isFinite(to) && from < rangeEnd && to > rangeStart ? [{ log, from, to }] : [];
  }), [logs, now, excluded, rangeStart, rangeEnd]);

  function begin(event: PointerEvent<HTMLElement>, side: "start" | "end" | "move") {
    if (!rail.current || (side === "move" && !completed)) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, start, end: shownEnd, edge: side, width: rail.current.clientWidth, window: windowSize, changed: false, snap: null };
  }

  function move(event: PointerEvent<HTMLElement>) {
    const gesture = drag.current;
    if (!gesture || Math.abs(event.clientX - gesture.x) < 5 && !gesture.changed) return;
    gesture.changed = true;
    setDragging(true);
    const delta = Math.round((event.clientX - gesture.x) / gesture.width * gesture.window / minuteMs) * minuteMs;
    const base = gesture.edge === "end" ? gesture.end : gesture.start;
    const desired = Math.floor((base + delta) / minuteMs) * minuteMs;
    const snapped = nearestSculptSnap(desired, overlays.flatMap(item => [item.from, item.to]), 4 * minuteMs);
    const nextSnap = snapped !== desired ? snapped : null;
    if (nextSnap && nextSnap !== gesture.snap) haptic();
    gesture.snap = nextSnap; setSnap(Boolean(nextSnap));
    if (gesture.edge === "move") {
      const length = gesture.end - gesture.start;
      const startAt = Math.min(snapped, now - length);
      change(startAt, startAt + length);
    } else if (gesture.edge === "end") change(gesture.start, Math.max(gesture.start + minuteMs, Math.min(now, snapped)));
    else change(Math.min(snapped, gesture.end - minuteMs), gesture.end);
  }

  function finish() {
    const gesture = drag.current;
    if (gesture && !gesture.changed && gesture.edge !== "move") setEdge(gesture.edge);
    drag.current = null; setSnap(false); setDragging(false);
  }

  function input(clock: string) {
    const base = edge === "end" ? shownEnd : start;
    if (clock === timeAt(base)) { setEdge(null); return true; }
    let value = parseSculptClock(dateAt(base), clock);
    if (edge === "end" && value !== null && value <= start && dateAt(base) === day) {
      const following = new Date(first);
      following.setDate(following.getDate() + 1);
      value = parseSculptClock(wallDate(following), clock);
    }
    if (value === null || value > now || (edge === "start" ? value >= shownEnd : value <= start)) return false;
    change(edge === "start" ? value : start, edge === "end" ? value : shownEnd);
    setEdge(null); setViewport(null); return true;
  }

  return <section className="lc-sculpt" aria-label="Time sculpting">
    <div className="lc-sculpt-head">
      <label><span className="sr-only">Session date</span><input type="date" aria-label="Session date" value={day} max={dateAt(now)} onChange={event => {
        const value = parseSculptClock(event.target.value, timeAt(start));
        if (value === null || value >= now) return;
        const ending = completed ? Math.min(now, value + (shownEnd - start)) : shownEnd;
        if (ending > value) { change(value, ending); setViewport(null); }
      }} /></label>
      <button type="button" aria-label="Zoom timeline" aria-pressed={zoom} onClick={() => {
        setViewport(null); setZoom(value => !value);
      }}>{zoom ? "4h" : "24h"}</button>
    </div>
    <strong className="lc-duration">{compactTime(shownEnd - start)}</strong>
    <div className="lc-rail" ref={rail} data-snapping={snap || undefined} data-dragging={dragging || undefined}>
      {now < rangeEnd && <div className="lc-future" style={{ left: position(now) + "%" }} />}
      {overlays.map(({ log, from, to }) => <i key={log.id} className="lc-overlay" style={{ left: position(from) + "%", width: position(to) - position(from) + "%", background: identity(log.taskId).colour }} />)}
      <div className="lc-selection" style={{ left: position(start) + "%", width: position(shownEnd) - position(start) + "%" }}
        onPointerDown={event => begin(event, "move")} onPointerMove={move} onPointerUp={finish} onPointerCancel={() => { drag.current = null; setSnap(false); setDragging(false); }} />
      {now >= rangeStart && now <= rangeEnd && <i className="lc-now-marker" style={{ left: position(now) + "%" }} />}
      {(["start", ...(completed ? ["end"] : [])] as ("start" | "end")[]).map(side => {
        const value = side === "start" ? start : shownEnd;
        return <button type="button" key={side} className="lc-handle" aria-label={`Edit ${side} time`} style={{ left: position(value) + "%" }}
          onPointerDown={event => begin(event, side)} onPointerMove={move} onPointerUp={finish}
          onPointerCancel={() => { drag.current = null; setSnap(false); setDragging(false); }}
          onClick={event => { if (!event.detail) setEdge(side); }}><i /></button>;
      })}
    </div>
    <div className="lc-axis">{Array.from({ length: 5 }, (_, i) => {
      const value = rangeStart + i * windowSize / 4;
      return <span key={i}>{timeAt(value)}</span>;
    })}</div>
    <div className="lc-edges">
      <button type="button" onClick={() => setEdge("start")}>Start <b>{timeAt(start)}</b></button><span aria-hidden>→</span>
      {completed ? <button type="button" onClick={() => setEdge("end")}>End <b>{timeAt(shownEnd)}</b>{dateAt(shownEnd) !== day && <small> next day</small>}</button> : <span>Now</span>}
    </div>
    {edge && <Keypad key={edge} edge={edge} value={edge === "start" ? start : shownEnd} close={() => setEdge(null)} apply={input} />}
    {overlapsSculpt(start, shownEnd, logs, now, excluded) && <p className="lc-warning" role="status">Overlaps another logged session.</p>}
  </section>;
}

export function LoggerCaptureV2({ tasks, logs, identity, now, initialTask, initialDate, initialMode, active, busy, error, close, submit, createTask, createCategories }: {
  tasks: Task[]; logs: TimeLog[]; identity: (id: string) => CaptureIdentity; now: number; initialTask: string; initialDate: string;
  initialMode: CaptureMode; active?: TimeLog; busy: boolean; error: string | null;
  close: () => void; submit: (value: CaptureSubmission) => void; createCategories: {id: string; label: string}[]; createTask?: (title: string, category: string) => Promise<string | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    const viewport = window.visualViewport;
    const align = () => {
      if (!viewport || !node) return;
      node.style.setProperty("--lc-visible-height", `${viewport.height}px`);
      node.style.setProperty("--lc-keyboard-inset", `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
    };
    align();
    viewport?.addEventListener("resize", align);
    viewport?.addEventListener("scroll", align);
    return () => {
      viewport?.removeEventListener("resize", align); viewport?.removeEventListener("scroll", align);
      node?.close();
    };
  }, []);
  const [order, setOrder] = useState<"Recent" | "Frequent">("Recent");
  const [mode, setMode] = useState<CaptureMode>(initialMode);
  const groups = useMemo(() => destinationGroups(tasks, logs, now, order), [tasks, logs, now, order]);
  const [taskId, setTask] = useState(() => initialMode === "adjust" && active ? active.taskId
    : tasks.some(task => task.id === initialTask) ? initialTask : groups[0]?.shortcut.id || "");
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [siblingOpen, setSiblingOpen] = useState(false);
  const [creationCategory, setCreationCategory] = useState("");
  const [creating, setCreating] = useState(false);
  const [creationError, setCreationError] = useState(false);
  const [start, setStart] = useState(() => {
    if (initialMode === "adjust" && active) return logStart(active);
    const date = dateAt(now);
    const initial = initialDate < date ? parseSculptClock(initialDate, timeAt(now)) : null;
    return (initial ?? now) - 60 * minuteMs;
  });
  const [end, setEnd] = useState(() => start + 60 * minuteMs);
  const selectedGroup = groups.find(group => group.members.some(task => task.id === taskId));
  const selectedIndex = Math.max(0, groups.indexOf(selectedGroup!));
  const info = taskId ? identity(taskId) : null;
  const dock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = dock.current?.children[selectedIndex] as HTMLElement | undefined;
    const panel = dock.current;
    if (target && panel) panel.scrollTo({ left: target.offsetLeft + target.offsetWidth / 2 - panel.clientWidth / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [selectedIndex, search, order]);
  const results = query.trim() ? tasks.filter(task => {
    const destination = identity(task.id);
    return `${destination.label} ${destination.category}`.toLowerCase().includes(query.trim().toLowerCase());
  }) : tasks;
  const canSubmit = Boolean(taskId) && !busy && !creating &&
    (mode !== "switch" || taskId !== active?.taskId) &&
    (mode === "now" || mode === "switch" || Number.isFinite(start) && start < now && (mode !== "completed" || end > start && end <= now));
  const choose = (value: string) => { setTask(value); setSearch(false); setSiblingOpen(false); haptic(); };
  return <dialog className="lc-panel" ref={dialog} aria-label="Log time" onCancel={event => { event.preventDefault(); if (!busy) close(); }}
    onClick={event => { if (event.target === event.currentTarget && !busy) close(); }} style={accent(info?.colour ?? "#8491a5")}>
    <div className="lc-content">
      <div className="lc-grip" aria-hidden />
      <header className="lc-title"><h2>{mode === "switch" ? "Switch task" : mode === "adjust" ? "Edit start time" : "Log time"}</h2>
        {mode !== "adjust" && <button type="button" aria-label="Search tasks" aria-pressed={search} onClick={() => { setSearch(value => !value); setQuery(""); }}><Search size={19} /></button>}
        <button type="button" aria-label="Close log time" disabled={busy} onClick={close}><X size={19} /></button>
      </header>
      {mode !== "adjust" && (search ? <div className="lc-results">
        <input type="search" aria-label="Find a task" placeholder="Find a task" value={query} onChange={event => setQuery(event.target.value)} />
        <div>{results.length ? results.map(task => {
          const item = identity(task.id);
          return <button type="button" key={task.id} onClick={() => choose(task.id)} aria-pressed={task.id === taskId}>
            <i style={accent(item.colour)}>{item.icon}</i><span>{item.label}<small>{item.category}</small></span>{task.id === taskId && <Check size={15} />}
          </button>;
        }) : <p>No matching tasks.</p>}</div>
        {!results.length && query.trim() && createTask && createCategories.length > 0 && mode !== "switch" && <div className="lc-create">
          <label>Category<select value={creationCategory || createCategories[0].id} onChange={event => setCreationCategory(event.target.value)}>
            {createCategories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
          </select></label>
          <button type="button" disabled={creating} onClick={async () => {
            setCreationError(false); setCreating(true);
            try {
              const task = await createTask(query.trim(), creationCategory || createCategories[0].id);
              if (task) choose(task);
              else setCreationError(true);
            } finally { setCreating(false); }
          }}>Create task</button>{creationError && <p role="alert">Could not create this task.</p>}
        </div>}
      </div> : <>
        <div className="lc-switch" role="group" aria-label="Task ordering" title={order === "Frequent" ? `Sessions in the last ${loggerFrequencyWindow / (1440 * minuteMs)} days` : undefined}>
          {(["Recent", "Frequent"] as const).map(choice => <button type="button" key={choice} aria-pressed={choice === order}
            onClick={() => setOrder(choice)}>{choice}</button>)}
        </div>
        <div className="lc-destinations" ref={dock} aria-label="Logging destinations">
          {groups.map(group => {
            const item = identity(group.shortcut.id);
            return <button type="button" key={group.category} aria-pressed={selectedGroup?.category === group.category}
              aria-label={item.category} onClick={() => choose(group.shortcut.id)} style={accent(item.colour)}><span>{item.icon}</span></button>;
          })}
        </div>
        {info ? <div className="lc-selection-title"><small>{info.category}</small>
          {selectedGroup && selectedGroup.members.length > 1 ? <button type="button" aria-expanded={siblingOpen} onClick={() => setSiblingOpen(value => !value)}>
            {info.label}<ChevronDown size={16} aria-hidden /></button> : <b>{info.label}</b>}
        </div> : <p className="lc-warning">No tasks are available to log.</p>}
        {selectedGroup && siblingOpen && <div className="lc-siblings">
          {selectedGroup.members.map(task => <button type="button" key={task.id} aria-pressed={task.id === taskId} onClick={() => choose(task.id)}>
            {task.title}{task.id === taskId && <Check size={15} />}
          </button>)}
        </div>}
      </>)}
      {mode !== "adjust" && mode !== "switch" && <div className="lc-switch lc-modes" aria-label="Logging mode" role="group">
        {modeOptions.map(([key, label, Icon]) => <button type="button" key={key} aria-pressed={mode === key} onClick={() => { setMode(key); haptic(); }}>
          <Icon size={15} aria-hidden />{label}</button>)}
      </div>}
      {mode === "backdate" || mode === "completed" || mode === "adjust" ? <Sculptor key={mode} mode={mode} now={now} start={start} end={end}
        logs={logs} identity={identity} excluded={mode === "adjust" ? active?.id : undefined} change={(from, to) => { setStart(from); setEnd(to); }} /> : null}
      {error && <p className="lc-warning" role="alert">{error}</p>}
      <footer><button type="button" className="lc-primary" disabled={!canSubmit}
        onClick={() => { if (canSubmit) { haptic(); submit({ mode, taskId, start, end }); } }}>
        {busy ? "Saving…" : mode === "now" ? "Start timer" : mode === "switch" ? "Switch task" : mode === "adjust" ? "Update start time"
          : mode === "backdate" ? `Start from ${timeAt(start)}` : "Save session"}</button></footer>
    </div>
  </dialog>;
}

export function LoggerLiveDock({ session, finished, now, identity, busy, pauseSupported, open, pause, change, adjust, finish, undo, dismiss, error }: {
  session?: TimeLog; finished?: TimeLog; now: number; identity: (id: string) => CaptureIdentity;
  busy: boolean; pauseSupported: boolean; open: () => void; pause: () => void; change: () => void; adjust: () => void;
  finish: () => void; undo: () => void; dismiss: () => void; error: string | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const item = session && identity(session.taskId);
  const active = session && projectOpenSession(session, now);
  const seconds = Math.max(0, Math.floor((active?.hours ?? 0) * 3600 + 1e-6));
  const timer = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
  return <aside className="lc-dock" aria-label="Live Logger">
    {finished && !session ? <div className="lc-finished">
      <Check size={17} /><span><b>Session saved</b><small>{identity(finished.taskId).label} · {compactTime((finished.hours ?? 0) * 3_600_000)}</small></span>
      <button type="button" disabled={busy} onClick={undo}>Undo</button><button type="button" onClick={dismiss} aria-label="Dismiss confirmation"><X size={16} /></button>
    </div> : item && session ? <div className="lc-recording" style={accent(item.colour)}>
      <button type="button" className="lc-record-toggle" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
        <span className="lc-record-icon">{item.icon}</span><span className="lc-record-task">{item.label}</span><b>{timer}</b>
        <i data-paused={Boolean(session.pausedAt)} title={session.pausedAt ? "Paused" : "Recording"} />
        {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
      </button>
      {expanded && <div className="lc-live-details">
        <button type="button" onClick={adjust} disabled={busy}>Started {timeAt(logStart(session))}<Pencil size={13} /></button>
        <div>
          <button type="button" disabled={busy || !pauseSupported} onClick={() => { haptic(); pause(); }}>{session.pausedAt ? <Play size={16} /> : <Pause size={16} />}{session.pausedAt ? "Resume" : "Pause"}</button>
          <button type="button" disabled={busy} onClick={change}><Repeat2 size={16} />Switch</button>
          <button type="button" disabled={busy} onClick={() => { haptic(); finish(); }}><Check size={16} />Finish</button>
        </div>
      </div>}
    </div> : <button type="button" className="lc-idle" onClick={open}><Plus size={17} />Log time</button>}
    {error && <p className="lc-dock-error" role="alert">{error}</p>}
  </aside>;
}
