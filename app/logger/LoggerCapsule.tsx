import type { CSSProperties } from "react";
import type { LogPart } from "../timeLogStore/loggerTimeline";

export function LoggerCapsule({ kind, colour, style }: {
  kind: LogPart["kind"]; colour: string; style?: CSSProperties;
}) {
  return <span aria-hidden data-timeline-kind={kind} className="pointer-events-none absolute inset-0 rounded-full"
    style={{ ...style, backgroundColor: colour, opacity: kind === "pause" ? 0.2 : 1 }} />;
}
