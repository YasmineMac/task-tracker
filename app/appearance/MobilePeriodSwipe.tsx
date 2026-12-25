"use client";

import { useLayoutEffect, useRef, type ReactNode, type TouchEvent } from "react";

type Direction = -1 | 1;
const isMobile = () => matchMedia("(width < 768px)").matches;

function ownsHorizontalGesture(target: EventTarget, boundary: HTMLElement) {
  if (!(target instanceof Element)) return true;
  if (target.closest("input, select, textarea, [role=dialog], [role=group], [data-period-swipe-ignore]")) return true;
  for (let node: Element | null = target; node && node !== boundary; node = node.parentElement) {
    const { overflowX } = getComputedStyle(node);
    if (overflowX === "scroll" || overflowX === "auto") return true;
  }
  return false;
}

export function MobilePeriodSwipe({ period, shift, className, children, label }: {
  period: string; shift: (direction: Direction) => void; className?: string; children: ReactNode; label?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; id: number; vertical: boolean } | null>(null);
  const direction = useRef<Direction | null>(null);
  const disallowClickUntil = useRef(0);

  useLayoutEffect(() => {
    const delta = direction.current;
    direction.current = null;
    if (!delta || !root.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    root.current.getAnimations().forEach(animation => animation.cancel());
    root.current.animate([{ transform: `translateX(${delta * 12}px)`, opacity: .64 },
      { transform: "none", opacity: 1 }], { duration: 220, easing: "ease-out" });
  }, [period]);

  function move(delta: Direction) {
    direction.current = delta;
    shift(delta);
  }

  function touchStart(event: TouchEvent<HTMLDivElement>) {
    gesture.current = null;
    disallowClickUntil.current = 0;
    if (!isMobile() || event.touches.length !== 1 || ownsHorizontalGesture(event.target, event.currentTarget)) return;
    const touch = event.touches[0];
    gesture.current = { x: touch.clientX, y: touch.clientY, id: touch.identifier, vertical: false };
  }

  return <div ref={root} className={className} data-mobile-period={period}
    aria-label={label} tabIndex={label ? 0 : undefined}
    onTouchStart={touchStart} onTouchCancel={() => { gesture.current = null; }}
    onTouchMove={event => {
      const start = gesture.current;
      if (!start) return;
      if (event.touches.length !== 1) { gesture.current = null; return; }
      const touch = event.touches[0];
      if (Math.abs(touch.clientY - start.y) > 12 && Math.abs(touch.clientY - start.y) >= Math.abs(touch.clientX - start.x)) start.vertical = true;
    }}
    onTouchEnd={event => {
      const start = gesture.current;
      gesture.current = null;
      if (!start || start.vertical) return;
      const touch = Array.from(event.changedTouches).find(item => item.identifier === start.id);
      if (!touch) return;
      const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      disallowClickUntil.current = performance.now() + 450;
      move(dx < 0 ? 1 : -1);
    }}
    onClickCapture={event => {
      if (event.detail && performance.now() < disallowClickUntil.current) {
        event.stopPropagation();
        event.preventDefault();
      }
    }}
    onKeyDown={event => {
      if (!isMobile() || (event.target !== event.currentTarget && !(event.target instanceof Element && event.target.hasAttribute("data-period-title")))) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
      }
    }}>
    {children}
  </div>;
}
