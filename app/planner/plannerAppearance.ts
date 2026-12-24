// Blend against the theme's paper colour while retaining each category's hue.
export function plannerTripBackground(colour: string, strength: number) {
  return `color-mix(in srgb, ${colour} calc(${strength}% * var(--planner-trip-tint, 1)), var(--planner-trip-paper, #fafbfc))`;
}

export const plannerTripInk = "var(--planner-trip-ink, #172033)";
