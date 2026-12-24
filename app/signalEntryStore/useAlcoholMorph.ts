"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

function visibleMarks(root: HTMLElement) {
  const bounds = root.getBoundingClientRect();
  return Array.from(root.querySelectorAll<HTMLElement | SVGElement>("[data-alc-mark]"))
    .flatMap(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.right > bounds.left && rect.left < bounds.right
        ? [{ element, rect }] : [];
    });
}

// Use the previous rendered geometry, including any transition in progress.
export function useAlcoholMorph(root: RefObject<HTMLDivElement | null>, change: string) {
  const previous = useRef<DOMRect[] | null>(null);
  const capture = () => {
    if (!root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    previous.current = visibleMarks(root.current).map(({ rect }) => rect);
  };

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = null;
    if (!from || !root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const marks = visibleMarks(root.current);
    marks.forEach(({ element }, index) => {
      element.getAnimations().forEach(animation => animation.cancel());
      const target = element.getBoundingClientRect();
      const source = from[from.length - marks.length + index];
      const dx = source ? source.left + source.width / 2 - target.left - target.width / 2 : 0;
      const dy = source ? source.bottom - target.bottom : 0;
      element.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${source ? source.width / target.width : .85}, ${source ? source.height / target.height : .08})` },
        { transform: "none" },
      ], { duration: 500, easing: "cubic-bezier(.22,.61,.36,1)" });
    });
  }, [change, root]);

  return capture;
}
