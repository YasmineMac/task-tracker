import type { ReactNode } from "react";

const phases = ["Onset", "Active", "Fading", "Residual"];

export function PhaseBars({ name, colour, icon, bounds, now, level }: {
  name: string; colour: string; icon: ReactNode; bounds: readonly number[] | null; now: number; level: string;
}) {
  const span = bounds ? bounds[4] - bounds[0] : 0;
  const position = bounds && span > 0 ? Math.min(100, Math.max(0, 100 * (now - bounds[0]) / span)) : null;
  return <section aria-label={`${name} live effects`} className="min-w-0 rounded-[20px] bg-white p-3">
    <div className="flex items-center justify-between gap-2 text-sm">
      <h3 className="flex items-center gap-2 font-semibold"><span aria-hidden className="grid size-7 place-items-center rounded-full" style={{ backgroundColor: colour }}>{icon}</span>{name}</h3>
      <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] tabular-nums text-slate-600">
        {level ? <span>{level} est.</span> : null}
        <span className="rounded-full bg-slate-100 px-2 py-0.5">{bounds ? new Date(bounds[0]).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "No valid log"}</span>
      </div>
    </div>
    <div className="relative mt-6">
      <div data-live-phase-track className="flex min-h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {phases.map((phase, index) => <span key={phase} className="min-h-2 min-w-0 motion-safe:transition-[flex-grow] motion-safe:duration-300" style={{
          flexGrow: bounds ? (bounds[index + 1] - bounds[index]) / span : 0.25, flexBasis: 0,
          backgroundColor: bounds ? `color-mix(in srgb, ${colour} ${[43, 100, 65, 22][index]}%, white)` : "#edf0f3",
        }} />)}
      </div>
      {position !== null && now <= bounds![4] ? <span className="pointer-events-none absolute bottom-full mb-1 -translate-x-1/2 text-[9px] leading-3 text-slate-600" style={{ left: `clamp(12px, ${position}%, calc(100% - 12px))` }} aria-hidden>Now</span> : null}
      {position !== null ? <span data-phase-marker className="absolute top-1 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#172033] ring-1 ring-white motion-safe:transition-[left] motion-safe:duration-300" style={{ left: `${position}%` }} aria-hidden /> : null}
    </div>
    <div className="mt-2 grid grid-cols-4 text-center text-[10px] leading-3 text-slate-600">{phases.map((phase) => <span key={phase}>{phase}</span>)}</div>
  </section>;
}
