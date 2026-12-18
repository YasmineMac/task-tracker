export function MorphBar({ fraction, colour, vertical = false }: { fraction: number; colour: string; vertical?: boolean }) {
  const scale = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
  return <span aria-hidden className="block size-full rounded-[inherit] motion-safe:transition-[transform,background-color] motion-safe:duration-300"
    style={{ backgroundColor: colour, transform: vertical ? `scaleY(${scale})` : `scaleX(${scale})`, transformOrigin: vertical ? "bottom" : "left" }} />;
}
