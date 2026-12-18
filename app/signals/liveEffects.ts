const HOUR = 3_600_000;

export function liveEffectTimeline(start: number, peakHours: number, halfLifeHours: number, effectHours?: number, combinedLevel?: (time: number) => number) {
  if (!Number.isFinite(start) || !(peakHours > 0) || !(halfLifeHours > 0)) return null;
  let low = start, high = start + peakHours * HOUR;
  if (combinedLevel) {
    // After the latest intake, the sum of the existing Bateman curves has at most one peak.
    for (let step = 0; step < 32; step++) {
      const left = low + (high - low) / 3;
      const right = high - (high - low) / 3;
      if (combinedLevel(left) < combinedLevel(right)) low = left;
      else high = right;
    }
  } else low = high;
  const peak = Math.max(start + 1, (low + high) / 2);
  const halfLife = halfLifeHours * HOUR;
  // These boundaries are visual references. The existing Vyvanse timer is independent of concentration.
  const activeEnd = start + (effectHours ?? (peak - start) / HOUR + halfLifeHours) * HOUR;
  const onsetEnd = Math.min(peak, activeEnd - 1);
  return [start, onsetEnd, activeEnd, activeEnd + halfLife, activeEnd + 2 * halfLife] as const;
}
