"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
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

export function AlcoholPasteDialog({ close, saved, logged, covered }: {
  close: () => void; saved: (drinks: PasteDrink[]) => void; logged: LoggedDrink[]; covered: boolean;
}) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Review[] | null>(null);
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
    if (requestActive.current) return;
    requestActive.current = true;
    setBusy(true);
    setError("");
    try {
      if (!rows) {
        const result = await submit({ action: "extract", text });
        if (!mounted.current) return;
        setRows(result.drinks.map((row, id) => ({
          ...row, id, selected: Boolean(row.session_start_date) && covered && !possiblePasteDuplicate(row, logged),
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

  return <ReceiptDialog open label="Paste to log" className="alc-night-sheet alc-paste-sheet" close={close}>
    <section className="alc-paste-content">
      <div className="alc-receipt-title">
        <h3>{rows ? "Review drinks" : "Paste to log"}</h3>
        <button type="button" className="alc-round" onClick={close} disabled={busy && Boolean(rows)} aria-label="Close"><X size={17} /></button>
      </div>
      {!rows ? <>
        <label htmlFor="alcohol-paste-text">Paste a chat excerpt</label>
        <textarea id="alcohol-paste-text" value={text} onChange={event => setText(event.target.value)} maxLength={pasteLimit}
          rows={7} placeholder="Paste the part about drinks, times and feelings…" disabled={busy} />
        <p className="alc-muted">The excerpt is sent to Vercel AI Gateway for review. Dubai time applies.</p>
      </> : <>
        <p className="alc-muted">Check the Dubai night, quantities and times. Feelings are for review only.</p>
        {!covered && <p role="status">Some logged drinks are unavailable for duplicate checking. Review carefully before selecting entries.</p>}
        {!rows.length && <p>No drinks found.</p>}
        {groups.map(date => <section key={date ?? "unknown"} className="alc-paste-night">
          <h4>{date ? dateLabel(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "Night unknown"}</h4>
          {feelings.filter(item => item.session_start_date === date).map((item, index) =>
            <p className="alc-muted" key={index}>Feelings: {item.text}</p>)}
          {rows.filter(row => row.session_start_date === date).map(row => {
            const estimate = estimateDrink(row);
            const duplicate = possiblePasteDuplicate(row, logged);
            const clock = row.started_at ? dubaiLocalTime(new Date(row.started_at)).slice(11) : "";
            return <fieldset className="alc-paste-drink" key={row.id} disabled={busy}>
              <legend className="sr-only">{row.name}</legend>
              <label className="alc-paste-check">
                <input type="checkbox" checked={row.selected} onChange={event => {
                  const checked = event.target.checked;
                  setRows(current => current?.map(item => item.id === row.id ? { ...item, selected: checked } : item) ?? null);
                }} />
                Include drink
                <span>{estimate.units === null ? "Quantity unknown" : `${estimate.estimated ? "~" : ""}${unitNumber.format(estimate.units)} u`}</span>
              </label>
              {duplicate && <p className="alc-paste-duplicate">Possible duplicate</p>}
              <div className="alc-paste-fields">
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
              </div>
            </fieldset>;
          })}
        </section>)}
      </>}
      {error && <p role="alert" className="alc-paste-duplicate">{error}</p>}
      <div className="alc-paste-actions">
        {rows && <button type="button" disabled={busy} onClick={() => { setRows(null); setFeelings([]); setError(""); }}>Back to text</button>}
        <button type="button" className="alc-paste-primary" disabled={busy || (rows
          ? !selected.length || selected.some(row => !row.session_start_date || !row.name.trim() ||
            ([[row.quantity, 100], [row.serving_ml, 2000], [row.abv, 100]] as const)
              .some(([value, max]) => value !== null && (!Number.isFinite(value) || value <= 0 || value > max)))
          : !text.trim())} onClick={() => void run()}>
          {busy ? rows ? "Saving…" : "Reading…" : rows ? `Save ${selected.length} selected` : "Review drinks"}
        </button>
      </div>
    </section>
  </ReceiptDialog>;
}
