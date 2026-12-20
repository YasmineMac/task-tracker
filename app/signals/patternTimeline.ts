import { relativeDay } from "./stateMap";

export type SignalMark = { id: string; time: number; label: string; group: string; kind: "intake" | "observation"; colour: string; v?: number; a?: number; indicators?: string[] };
export type WorkMark = { id: string; start: number; end: number; kind: "work" | "envelope" };
export type RhythmDay = { marks: SignalMark[]; work: WorkMark[]; fullWork: WorkMark[]; untimedCount: number; recordedHours: number };

export function rhythmDayBounds(date: string) {
  return { start: Date.parse(date + "T00:00:00"), end: Date.parse(relativeDay(date, 1) + "T00:00:00") };
}

export function railPosition(time: number, from: number, to: number) {
  return (time - from) / (to - from);
}

export function timeRelativeToAnchor(anchor: SignalMark, day: RhythmDay) {
  return [
    ...day.marks.filter(({ id }) => id !== anchor.id).map((mark) => ({ id: mark.id, time: mark.time, label: mark.label })),
    ...[...new Map(day.fullWork.map((part) => [part.id, part])).values()].flatMap(({ id, start, end }) => [
      { id: id + ":start", time: start, label: "Recorded work starts" },
      { id: id + ":end", time: end, label: "Recorded work ends" },
    ]),
  ].sort((a, b) => a.time - b.time).map((event) => ({ ...event, offsetMs: event.time - anchor.time }));
}

export function focusContext(day: RhythmDay, prior: RhythmDay, dayStart: number) {
  const intake = (marks: SignalMark[]) => marks.filter(({ kind }) => kind === "intake");
  const carryover = new Map<string, SignalMark>();
  for (const mark of intake(prior.marks).sort((a, b) => a.time - b.time)) carryover.set(mark.group, mark);
  return {
    intakes: [...carryover.values(), ...intake(day.marks)].sort((a, b) => a.time - b.time),
    observations: day.marks.filter(({ kind }) => kind === "observation").map((mark) => ({
      ...mark, duringWork: day.work.some(({ kind, start, end }) => kind === "work" && start <= mark.time && mark.time < end),
    })),
    overnightWork: day.fullWork.some(({ start, end }) => start < dayStart && end > dayStart),
  };
}

export function repeatedPattern(marks: readonly SignalMark[], anchorGroup: string, observationGroup: string) {
  const chronological = [...new Map(marks.map((mark) => [mark.id, mark])).values()].sort((a, b) => a.time - b.time);
  const anchors = chronological.filter(({ kind, group }) => kind === "intake" && group === anchorGroup)
    .filter((anchor, index, all) => index === 0 || anchor.time !== all[index-1].time);
  const observations = chronological.filter(({ kind, group }) => kind === "observation" && group === observationGroup);
  let cursor = 0;
  const episodes = anchors.slice(0, -1).map((anchor, index) => {
    const next = anchors[index + 1];
    while (cursor < observations.length && observations[cursor].time < anchor.time) cursor++;
    const matches: { id: string; time: number; offsetMs: number }[] = [];
    while (cursor < observations.length && observations[cursor].time < next.time) {
      const observation = observations[cursor++];
      matches.push({ id: observation.id, time: observation.time, offsetMs: observation.time - anchor.time });
    }
    return { anchor, next, matches };
  });
  return { episodes, open: anchors.at(-1), observed: episodes.filter(({ matches }) => matches.length).length };
}
