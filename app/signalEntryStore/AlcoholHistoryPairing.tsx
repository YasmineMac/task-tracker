"use client";

import { useEffect, useId, useState } from "react";

const LINK_PREFIX = "#alcohol-history-device=";

export default function AlcoholHistoryPairing({ onPaired, summary = "Enable imported Alcohol History on this device", settings = false }: { onPaired: () => void; summary?: string; settings?: boolean }) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  const [link, setLink] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!location.hash.startsWith(LINK_PREFIX)) return;
    const token = location.hash.slice(LINK_PREFIX.length);
    history.replaceState(history.state, "", location.pathname + location.search);
    setLink(new URL(LINK_PREFIX + token, location.href).href);
  }, []);

  async function pair() {
    const url = URL.canParse(link.trim()) ? new URL(link.trim()) : null;
    if (!url || url.origin !== location.origin || !url.hash.startsWith(LINK_PREFIX)) {
      setMessage("Use a private device link for this Pineapple address.");
      return;
    }

    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/signals/alcohol-history", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: url.hash.slice(LINK_PREFIX.length),
      });
      if (response.ok) {
        setLink("");
        if (settings) setOpen(true);
        setMessage("Device paired. Alcohol History is available in Tracker.");
        onPaired();
      } else {
        setMessage(response.status === 401 ? "This device link has expired or already been used." : "Could not pair this device.");
      }
    } catch {
      setMessage("Could not pair this device.");
    } finally {
      setPending(false);
    }
  }

  const form = (
      <form id={formId} className="mt-2 flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void pair(); }}>
        <input aria-label="Private device link" type="password" autoComplete="off" value={link}
          onChange={(event) => setLink(event.target.value)} placeholder="Paste private device link"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1 text-base" />
        <button type="submit" disabled={pending || !link.trim()} className="rounded-lg bg-slate-900 px-3 py-2 text-white disabled:opacity-50">
          {pending ? "Pairing…" : "Pair device"}
        </button>
        {message ? <p className="w-full" role="status">{message}</p> : null}
      </form>
  );

  if (settings) {
    const expanded = open || Boolean(link);
    return <div className="text-xs text-slate-600">
      <button type="button" aria-expanded={expanded} aria-controls={formId}
        className="min-h-11 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white"
        onClick={() => { if (expanded) setLink(""); setOpen(!expanded); }}>
        Pair this device
      </button>
      {expanded ? form : null}
    </div>;
  }

  return <details className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600" open={link ? true : undefined}>
    <summary className="cursor-pointer">{summary}</summary>
    {form}
  </details>;
}
