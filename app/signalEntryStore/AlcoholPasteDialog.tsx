"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { ReceiptDialog } from "../appearance/ReceiptDialog";
import {
  drinkServings, dubaiLocalTime, estimateDrink, normalizePasteDrink, pasteLimit, possiblePasteDuplicate, shiftDubaiDate, validDate, type LoggedDrink, type PasteDrink,
} from "../../lib/alcoholPaste";
import { dateLabel, unitNumber } from "./alcoholOverviewModel";

type Review = PasteDrink & { id: number; selected: boolean };
type Feeling = { session_start_date: string | null; text: string };
const endpoint = "/api/signals/alcohol-paste";

async function submit(body: object) {
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "The request failed.");
  return data as { drinks: PasteDrink[]; feelings: Feeling[] };
}

export type PasteHistoryStatus = "loading" | "ready" | "failed";

export function AlcoholPasteDialog({ close, saved, logged, historyStatus, retryHistory }: {
  close: () => void; saved: (drinks: PasteDrink[]) => void; logged: LoggedDrink[];
  historyStatus: PasteHistoryStatus; retryHistory: () => void;
}) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Review[] | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [feelings, setFeelings] = useState<Feeling[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestActive = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const groups = [...new Set([
    ...(rows ?? []).map(row => row.session_start_date), ...feelings.map(item => item.session_start_date),
  ])].sort((a, b) => (a ?? "").localeCompare(b ?? ""));
  const selected = (rows ?? []).filter(row => row.selected);

  function edit(id: number, change: Partial<PasteDrink>) {
    setRows(current => current?.map(row => {
      if (row.id !== id) return row;
      const next = { ...row, ...change };
      if (next.started_at) next.session_start_date = normalizePasteDrink({
        ...next, name: "Preview", quantity: null, serving_ml: null, abv: null,
      }).session_start_date;
      const matching = possiblePasteDuplicate(next, logged);
      return { ...next, selected: next.selected && (!matching || possiblePasteDuplicate(row, logged)) };
    }) ?? null);
  }

  function changeTime(row: Review, date: string | null, time: string) {
    const clock = validDate(date) && time ? `${Number(time.slice(0, 2)) < 6 ? shiftDubaiDate(date, 1) : date}T${time}:00+04:00` : null;
    edit(row.id, { session_start_date: date, started_at: clock });
  }

  async function run() {
    if (requestActive.current || historyStatus !== "ready") return;
    requestActive.current = true;
    setBusy(true);
    setError("");
    try {
      if (!rows) {
        const result = await submit({ action: "extract", text });
        if (!mounted.current) return;
        setRows(result.drinks.map((row, id) => ({
          ...row, id, selected: Boolean(row.session_start_date) && !possiblePasteDuplicate(row, logged),
        })));
        setFeelings(result.feelings);
      } else {
        const drinks = selected.map(({ name, category, quantity, serving_ml, abv, started_at, session_start_date }) =>
          ({ name, category, quantity, serving_ml, abv, started_at, session_start_date }));
        const result = await submit({ action: "save", drinks });
        saved(result.drinks);
      }
    } catch (failure) {
      if (mounted.current) setError(failure instanceof Error ? failure.message : "The request failed.");
    } finally {
      requestActive.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <ReceiptDialog open label="Paste to log" className={`alc-night-sheet alc-paste-sheet${rows ? " alc-paste-sheet-review" : ""}`} close={close}>
    <section className={rows ? "alc-paste-content alc-paste-review" : "alc-paste-content"}>
      <div className="alc-receipt-title">
        <div>{rows && <span>Alcohol receipt</span>}<h3>{rows ? "Review drinks" : "Paste to log"}</h3></div>
        <button type="button" className="alc-round" onClick={close} disabled={busy && Boolean(rows)} aria-label="Close"><X size={17} /></button>
      </div>
      {!rows ? <>
        <label htmlFor="alcohol-paste-text">Paste a chat excerpt</label>
        <textarea id="alcohol-paste-text" value={text} onChange={event => setText(event.target.value)} maxLength={pasteLimit}
          rows={7} placeholder="Paste the part about drinks, times and feelings…" disabled={busy} />
        <p className="alc-muted">The excerpt is sent to Vercel AI Gateway for review. Dubai time applies.</p>
      </> : <>
        {!rows.length && <p>No drinks found.</p>}
        {groups.map(date => {
          const drinks = rows.filter(row => row.session_start_date === date);
          const amounts = drinks.map(row => estimateDrink(row).units);
          const total = amounts.some(amount => amount !== null)
            ? unitNumber.format(amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0)) + " u"
            : "—";
          const feeling = feelings.filter(item => item.session_start_date === date).map(item => item.text.trim()).filter(Boolean).join(" · ");
          return <section key={date ?? "unknown"} className="alc-paste-night">
            <div className="alc-paste-night-heading">
              <h4>{date ? dateLabel(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "Night unknown"}</h4>
              <strong aria-label={`Total units: ${total}`}>{total}{total !== "—" && amounts.includes(null) ? " + ?" : ""}</strong>
            </div>
            {feeling && <p className="alc-muted alc-paste-feeling">{feeling}</p>}
            <ul className="alc-paste-drinks">
              {drinks.map(row => {
                const estimate = estimateDrink(row);
                const duplicate = possiblePasteDuplicate(row, logged);
                const clock = row.started_at ? dubaiLocalTime(new Date(row.started_at)).slice(11) : "";
                const expanded = editing === row.id;
                const buttonId = `alc-paste-row-${row.id}`;
                return <li key={row.id}>
                  <div className="alc-paste-line">
                    <label className="alc-paste-tick">
                      <input type="checkbox" aria-label={`Include ${row.name || "drink"}`} checked={row.selected} disabled={busy} onChange={event => {
                        const checked = event.target.checked;
                        setRows(current => current?.map(item => item.id === row.id ? { ...item, selected: checked } : item) ?? null);
                      }} />
                    </label>
                    <button type="button" className="alc-paste-row" id={buttonId} aria-expanded={expanded}
                      aria-controls={expanded ? `${buttonId}-fields` : undefined} disabled={busy}
                      onClick={() => setEditing(expanded ? null : row.id)}>
                      <span className="alc-paste-clock">{clock || "—"}</span>
                      <span className="alc-paste-name">{row.name || "Unnamed drink"}{duplicate && <small>already logged?</small>}</span>
                      <span className="alc-paste-quantity">{row.quantity === null ? "—" : `${unitNumber.format(row.quantity)} ×`}</span>
                      <strong>{estimate.units === null ? "—" : `${estimate.estimated ? "~" : ""}${unitNumber.format(estimate.units)} u`}</strong>
                      <ChevronDown size={13} aria-hidden className={expanded ? "alc-paste-expanded" : undefined} />
                    </button>
                  </div>
                  {expanded && <fieldset className="alc-paste-fields" id={`${buttonId}-fields`} disabled={busy}>
                    <legend className="sr-only">{`Edit ${row.name || "drink"}`}</legend>
                    <label>Name<input value={row.name} maxLength={120} onChange={event => edit(row.id, { name: event.target.value })} /></label>
                    <label>Category<select value={row.category} onChange={event => edit(row.id, { category: event.target.value as PasteDrink["category"] })}>
                      {Object.keys(drinkServings).map(category => <option key={category}>{category}</option>)}
                    </select></label>
                    <label>Night<input type="date" value={date ?? ""} onChange={event => changeTime(row, event.target.value || null, clock)} /></label>
                    <label>Dubai time<input type="time" value={clock} disabled={!date} onChange={event => changeTime(row, date, event.target.value)} /></label>
                    {([
                      ["quantity", "Quantity", 100], ["serving_ml", "Serving (ml)", 2000], ["abv", "ABV (%)", 100],
                    ] as const).map(([field, label, max]) => <label key={field}>{label}
                      <input type="number" inputMode="decimal" min="0.01" max={max} step="any" value={row[field] ?? ""}
                        placeholder={field === "quantity" ? "Unknown" : "Estimate"} onChange={event =>
                          edit(row.id, { [field]: event.target.value === "" ? null : event.target.valueAsNumber })} />
                    </label>)}
                    <button type="button" className="alc-paste-done" onClick={() => {
                      document.getElementById(buttonId)?.focus();
                      setEditing(null);
                    }}>Done</button>
                  </fieldset>}
                </li>;
              })}
            </ul>
          </section>;
        })}
      </>}
      {historyStatus === "loading" && <p role="status" className="alc-muted">Loading drink history…</p>}
      {historyStatus === "failed" && <div className="alc-paste-actions">
        <p role="status" className="alc-muted">Could not load drink history.</p>
        <button type="button" className="alc-paste-primary" onClick={retryHistory}>Retry history</button>
      </div>}
      <div className={rows ? "alc-paste-footer" : undefined}>
        {error && <p role="alert" className="alc-paste-error">{error}</p>}
        <div className="alc-paste-actions">
          {rows && <button type="button" disabled={busy} onClick={() => {
            setRows(null); setFeelings([]); setEditing(null); setError("");
          }}>Back to text</button>}
          <button type="button" className="alc-paste-primary" disabled={busy || historyStatus !== "ready" || (rows
            ? !selected.length || selected.some(row => !row.session_start_date || !row.name.trim() ||
              ([[row.quantity, 100], [row.serving_ml, 2000], [row.abv, 100]] as const)
                .some(([value, max]) => value !== null && (!Number.isFinite(value) || value <= 0 || value > max)))
            : !text.trim())} onClick={() => void run()}>
            {busy ? rows ? "Saving…" : "Reading…" : rows ? `Save ${selected.length} ${selected.length === 1 ? "drink" : "drinks"}` : "Review drinks"}
          </button>
        </div>
      </div>
    </section>
  </ReceiptDialog>;
}
