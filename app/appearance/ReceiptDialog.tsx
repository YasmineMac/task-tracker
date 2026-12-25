"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function ReceiptDialog({ open, label, className, close, children }: {
  open: boolean; label: string; className: string; close: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    const node = dialog.current;
    if (open && node && !node.open) { node.showModal(); node.scrollTop = 0; }
    else if (!open && node?.open) node.close();
  }, [open]);
  return <dialog ref={dialog} aria-label={label} className={className} onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}
    onTouchStart={event => { touch.current = event.currentTarget.scrollTop === 0 ? event.touches[0].clientY : null; }}
    onTouchCancel={() => { touch.current = null; }}
    onTouchEnd={event => {
      if (touch.current !== null && event.changedTouches[0].clientY - touch.current > 60) close();
      touch.current = null;
    }}>
    {children}
  </dialog>;
}
