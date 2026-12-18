export function signalPhaseView(elapsedMs: number | null, peakMs: number, effectMs: number) {
  if (elapsedMs === null || !Number.isFinite(elapsedMs) || elapsedMs < 0 || !(peakMs > 0) || !(effectMs > 0)) return null;
  return {
    model: elapsedMs < peakMs ? "before-peak" : "at-or-after-peak",
    timer: elapsedMs < effectMs ? "running" : "ended",
  } as const;
}
