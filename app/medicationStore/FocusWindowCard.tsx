import { useEffect, useState } from "react";
import { Target } from "lucide-react";
import { deriveFocusWindow, FOCUS_BOUNDARY_MINUTES, FOCUS_MINUTES, FOCUS_PHASES, formatFocusClock } from "./focusWindow";

function formatRemaining(minutes: number) {
  return [minutes >= 60 ? `${Math.floor(minutes / 60)}h` : "", minutes % 60 || minutes < 60 ? `${minutes % 60}m` : ""].filter(Boolean).join(" ");
}

export function FocusWindowCard({ intakeTimes }: { intakeTimes: readonly number[] }) {
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const refresh = () => setNowMs(Date.now());
    const refreshWhenVisible = () => { if (!document.hidden) refresh(); };
    refresh();
    const timer = window.setInterval(refreshWhenVisible, 1000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  const windowState = nowMs === null ? null : deriveFocusWindow(intakeTimes, nowMs);
  const phase = windowState && windowState.phaseIndex >= 0 ? FOCUS_PHASES[windowState.phaseIndex] : null;
  const title = phase?.status ?? (windowState ? "Window complete" : "No dose logged");
  const subtitle = windowState ? `${phase?.timeLabel ?? "Ended at"} ${formatFocusClock(windowState.endMs)}` : "No focus window";

  return (
    <section aria-label="Focus window" className="w-full min-w-0 rounded-[18px] bg-white px-3 py-2.5 shadow-[0_5px_20px_rgba(25,40,65,0.045)]">
      <h2 className="flex items-center gap-2 text-xs font-semibold text-[#102038]">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#e1f3e8] text-[#318455]"><Target className="h-4 w-4" aria-hidden /></span>
        Focus window
      </h2>
      <div className="mt-1 flex min-w-0 items-center gap-4">
        <div className="relative grid h-20 w-20 shrink-0 place-items-center">
          <svg viewBox="0 0 80 80" className="absolute inset-0 h-full w-full" aria-hidden>
            <circle cx="40" cy="40" r="35" fill="none" stroke="#edf1ef" strokeWidth="4" />
            {phase ? <circle cx="40" cy="40" r="35" fill="none" stroke="#49976a" strokeWidth="4" strokeLinecap="round"
              pathLength="100" strokeDasharray={`${windowState!.remainingFraction * 100} 100`} transform="rotate(-90 40 40)" /> : null}
          </svg>
          <div className="text-center">
            <div className="whitespace-nowrap text-lg font-semibold leading-5 tabular-nums text-[#102038]">{windowState ? formatRemaining(windowState.remainingMinutes) : "—"}</div>
            <div className="text-[9px] text-[#63768f]">Remaining</div>
          </div>
        </div>
        <div className="min-w-0 text-[#102038]">
          <div className="text-sm font-semibold leading-5">{title}</div>
          <div className="text-xs leading-5 tabular-nums text-[#63768f]">{subtitle}</div>
        </div>
      </div>
      <div className="relative mt-3">
        <div className="grid gap-0.5" style={{ gridTemplateColumns: FOCUS_PHASES.map(({ minutes }) => `minmax(0, ${minutes}fr)`).join(" ") }}>
          {FOCUS_PHASES.map(({ minutes, colour }) => (
            <div key={minutes} className="rounded-full text-center text-[10px] font-medium leading-5 tabular-nums text-[#27394d]" style={{ backgroundColor: colour }}>{minutes}m</div>
          ))}
        </div>
        {windowState ? <span data-focus-marker aria-hidden className="pointer-events-none absolute -top-1.5 h-[26px] w-px -translate-x-1/2 bg-[#37584a]"
          style={{ left: `${windowState.markerFraction * 100}%` }}><span className="absolute left-1/2 top-0 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#37584a]" /></span> : null}
        {windowState ? <div className="relative mt-1 h-4 text-[10px] leading-4 tabular-nums text-[#63768f]">
          {windowState.boundaries.map((timestamp, index) => (
            <span key={timestamp} className={`absolute whitespace-nowrap ${index === 0 ? "" : index === windowState.boundaries.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}
              style={{ left: `${FOCUS_BOUNDARY_MINUTES[index] / FOCUS_MINUTES * 100}%` }}>{formatFocusClock(timestamp)}</span>
          ))}
        </div> : null}
      </div>
    </section>
  );
}
