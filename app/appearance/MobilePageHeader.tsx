"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Brand } from "./Brand";
import type { LogoConfig } from "./logo";

function subscribeToScroll(change: () => void) {
  window.addEventListener("scroll", change, { passive: true });
  return () => window.removeEventListener("scroll", change);
}

const isScrolled = () => window.scrollY >= 48;
const serverSnapshot = () => false;

export function MobilePageHeader({ title, config, openSettings, children }: {
  title: string;
  config: LogoConfig;
  openSettings: () => void;
  children?: ReactNode;
}) {
  const scrolled = useSyncExternalStore(subscribeToScroll, isScrolled, serverSnapshot);
  return (
    <header className="mobile-page-header md:hidden" data-collapsed={scrolled}>
      <div className="mobile-page-header-bar">
        <button type="button" aria-label="App settings" aria-haspopup="dialog" onClick={openSettings} className="mobile-page-header-logo">
          <Brand config={config} compact />
        </button>
        <h1 className="mobile-page-header-title text-slate-950">{title}</h1>
        <div className="mobile-page-header-actions">{children}</div>
      </div>
    </header>
  );
}
