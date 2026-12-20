import type { ReactNode } from "react";

const phases = ["Onset", "Active", "Fading", "Residual"];

export function PhaseBars({ name, colour, icon, bounds, now, level }: {
  name: string; colour: string; icon: ReactNode; bounds: readonly number[] | null; now: number; level: string;
}) {
  const span = bounds ? bounds[4] - bounds[0] : 0;
  const position = bounds && span > 0 ? Math.min(100, Math.max(0, 100 * (now - bounds[0]) / span)) : null;
  const active = bounds && now >= bounds[0] && now < bounds[4] ? Math.max(0, phases.findIndex((_, index) => now < bounds[index + 1])) : -1;
  return <section aria-label={`${name} live effects`} className="min-w-0 py-1">
    <div className="flex items-center justify-between gap-2 text-sm">
      <h3 className="flex items-center gap-2 font-semibold"><span aria-hidden className="grid size-7 place-items-center rounded-full" style={{ backgroundColor: colour }}>{icon}</span>{name}</h3>
      <div className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] tabular-nums text-slate-600">
        <span>{active >= 0 ? `≈ ${phases[active]}` : "—"}</span>
      </div>
    </div>
    <div className="relative mt-3">
      <div data-live-phase-track className="flex min-h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {phases.map((phase, index) => <span key={phase} className="min-h-2 min-w-0 motion-safe:transition-[flex-grow] motion-safe:duration-300" style={{
          flexGrow: bounds ? (bounds[index + 1] - bounds[index]) / span : 0.25, flexBasis: 0,
          backgroundColor: "#EDF1F7",
        }}><span className="block h-2" style={{ width: bounds ? `${Math.max(0, Math.min(1, (now - bounds[index]) / (bounds[index + 1] - bounds[index]))) * 100}%` : "0%", backgroundColor: `color-mix(in srgb, ${colour} ${[55, 100, 75, 40][index]}%, white)` }} /></span>)}
      </div>
      {position !== null ? <span data-phase-marker className="absolute top-1 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#172033] ring-1 ring-white motion-safe:transition-[left] motion-safe:duration-300" style={{ left: `${position}%` }} aria-hidden /> : null}
    </div>
  </section>;
}
