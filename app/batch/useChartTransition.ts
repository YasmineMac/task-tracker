import { useLayoutEffect, useRef } from "react";

type Rect = { x: number; y: number; width: number; height: number };

export function chartMotion(from: Rect, to: Rect) {
  if (!from.width || !from.height || !to.width || !to.height) return null;
  const x = from.x - to.x, y = from.y - to.y, sx = from.width / to.width, sy = from.height / to.height;
  if (Math.abs(x) + Math.abs(y) < 0.5 && Math.abs(sx - 1) + Math.abs(sy - 1) < 0.01) return null;
  return `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;
}

// Only match keyed marks that share an axis. New or incompatible geometries enter at their exact values.
export function useChartTransition<T extends Element>(domain: string, space = "", duration = 250) {
  const element = useRef<T>(null);
  const previous = useRef<{ space: string; marks: Map<string, Rect> } | null>(null);
  useLayoutEffect(() => {
    const root = element.current;
    if (!root) return;
    const origin = root.getBoundingClientRect();
    const nodes = Array.from(root.querySelectorAll<HTMLElement | SVGElement>("[data-chart-motion-key]"));
    const marks = new Map(nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [node.getAttribute("data-chart-motion-key")!, { x: x - origin.x, y: y - origin.y, width, height }] as const;
    }));
    const before = previous.current;
    previous.current = { space, marks };
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!before || preference.matches) return;

    const animations: Animation[] = [];
    const options = { duration, easing: "cubic-bezier(.2,.65,.25,1)" };
    for (const node of nodes) {
      const key = node.getAttribute("data-chart-motion-key")!;
      const compatible = before.space === space && before.marks.get(key);
      const transform = compatible ? chartMotion(compatible, marks.get(key)!) : null;
      if (transform) {
        if (node.animate) animations.push(node.animate([{ transform, transformOrigin: "top left" }, { transform: "none", transformOrigin: "top left" }], options));
      } else if (!compatible && node.animate) animations.push(node.animate([{ opacity: 0.6 }, { opacity: 1 }], options));
    }
    if (!nodes.length && root.animate) animations.push(root.animate([{ opacity: 0.75 }, { opacity: 1 }], { duration: 150, easing: "ease-out" }));
    const cancel = () => animations.forEach((animation) => animation.cancel());
    const respectPreference = () => { if (preference.matches) cancel(); };
    preference.addEventListener("change", respectPreference);
    return () => { preference.removeEventListener("change", respectPreference); cancel(); };
  }, [domain, space, duration]);
  return element;
}
