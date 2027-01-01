import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  caption?: string;
  icon: ReactNode;
  colour: string;
  pressed: boolean;
  loggedToday?: boolean;
  bloom?: boolean;
};

export function QuickLogTile({ label, caption, icon, colour, pressed, loggedToday, bloom = false, ...props }: Props) {
  return <button {...props} type="button" aria-pressed={pressed}
    className={`relative grid h-[100px] min-w-0 content-center justify-items-center gap-2 rounded-[18px] px-1 py-2 text-center text-[11px] font-medium disabled:opacity-60 sm:text-xs ${bloom ? "signals-bloom isolate overflow-hidden" : "transition-colors duration-150"}`}
    style={{ "--bloom": colour, backgroundColor: pressed && !bloom ? colour : "white", color: pressed && !bloom ? "white" : "#0c2037" } as CSSProperties}>
    {bloom ? <><span className="bloom-one" aria-hidden /><span className="bloom-two" aria-hidden /></> : null}
    <span data-logged-today={loggedToday} className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition-colors duration-150"
      style={{ backgroundColor: pressed ? bloom ? "rgb(255 255 255 / 35%)" : "transparent" : colour }}>{icon}</span>
    <span className={`max-w-full leading-tight ${bloom ? "min-h-[2.5em] text-balance" : "whitespace-nowrap"}`}>{label}{caption ? <small className="block text-[9px]">{caption}</small> : null}</span>
  </button>;
}
