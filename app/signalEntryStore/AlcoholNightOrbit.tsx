"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { alcoholDrinkIcons, alcoholDrinkPalette as categories } from "./alcoholDrinkIcons";
import { dateLabel, unitNumber, type OrbitReceiptDetail, type OverviewReceipt } from "./alcoholOverviewModel";
import { groupOrbitNights, filterOrbitNights, hourlyPace, median, percentile, rankedDrinks, usualOrbitNight, type NightFilter, type OrbitDrink, type OrbitNight } from "./alcoholNightOrbitModel";
import type { TrackerRecord } from "./trackerAnalytics";

const views = ["Night", "Pace", "When what", "Usual night"] as const;
const filters = ["All", "Fri", "Sat", "Other"] as const;
const ramp = ["#FCD3DD", "#F9A9BC", "#F07895", "#E0476E", "#B8264F"];
const centre = 170;
const radius = 118;
const clock = (minute: number) => {
  const total = (Math.round(minute) + 1080) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
const shortDate = (date: string) => dateLabel(date, { weekday: "long", day: "numeric", month: "long" });
const units = (value: number | null) => value === null ? "—" : `${unitNumber.format(value)} u`;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
const duration = (value: number) => {
  const minutes = Math.round(value);
  return [minutes >= 60 && `${Math.floor(minutes / 60)}h`, `${minutes % 60}m`].filter(Boolean).join(" ");
};
const total = (drinks: OrbitDrink[]) => drinks.some(drink => drink.units !== null)
  ? drinks.reduce((sum, drink) => sum + (drink.units ?? 0), 0) : null;
const elapsed = (a: OrbitDrink, b: OrbitDrink) => (b.timestamp - a.timestamp) / 60_000;
const empty = "Add drink times to see your nights";

type Detail = (title: string, detail: OrbitReceiptDetail) => void;

function point(r: number, minute: number) {
  const angle = minute / 720 * 2 * Math.PI - Math.PI / 2;
  return [centre + r * Math.cos(angle), centre + r * Math.sin(angle)] as const;
}

function arc(r: number, start: number, end: number) {
  const stop = Math.min(720, end);
  if (stop <= start) return "";
  const segment = (from: number, to: number) => `A${r} ${r} 0 ${to - from > 360 ? 1 : 0} 1 ${point(r, to).join(" ")}`;
  return `M${point(r, start).join(" ")}${stop - start === 720 ? segment(0, 360) + segment(360, 720) : segment(start, stop)}`;
}

function sector(inner: number, outer: number, start: number, end: number) {
  return `${arc(outer, start, end)}L${point(inner, end).join(" ")}A${inner} ${inner} 0 0 0 ${point(inner, start).join(" ")}Z`;
}

function ClockFrame({ variant = "orbit" }: { variant?: "orbit" | "pace" | "rings" }) {
  return <g aria-hidden="true">
    <circle className="alc-orbit-track" cx={centre} cy={centre} r={variant === "orbit" ? radius : variant === "pace" ? 140 : 146} strokeWidth={variant === "orbit" ? 26 : 1} />
    {variant === "pace" && <circle className="alc-orbit-track" cx={centre} cy={centre} r={60} />}
    {[0, 180, 360, 540].map((minute, index) => {
      const [x, y] = point(variant === "orbit" ? 144 : 154, minute);
      return <text key={minute} className="alc-orbit-clock" x={x} y={y + 4} textAnchor="middle">{["18", "21", "00", "03"][index]}</text>;
    })}
    {variant === "orbit" && Array.from({ length: 12 }, (_, i) => {
      const a = point(99, i * 60), b = point(103, i * 60);
      return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="var(--alc-line)" />;
    })}
  </g>;
}

function Mark({ label, onOpen, children, className }: {
  label: string; onOpen: () => void; children: ReactNode; className?: string;
}) {
  return <g role="button" tabIndex={0} aria-label={label} className={`alc-orbit-mark ${className ?? ""}`} onClick={onOpen}
    onKeyDown={event => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); }
    }}>{children}</g>;
}

function Dial({ children, caption, onCentre }: { children: ReactNode; caption?: ReactNode; onCentre?: () => void }) {
  return <div className="alc-orbit-dial">
    <svg viewBox="0 0 340 340" aria-label="Night clock from 18:00 to 06:00">{children}</svg>
    {caption && (onCentre
      ? <button type="button" className="alc-orbit-centre" aria-label="Open night receipt" onClick={onCentre}>{caption}</button>
      : <div className="alc-orbit-centre">{caption}</div>)}
  </div>;
}

function Segments<T extends string>({ label, choices, value, change }: {
  label: string; choices: readonly T[]; value: T; change: (value: T) => void;
}) {
  return <div className="alc-orbit-segments" role="group" aria-label={label}>
    {choices.map(choice => <button type="button" key={choice} aria-pressed={value === choice} onClick={() => change(choice)}>{choice}</button>)}
  </div>;
}

function Bubble({ drink, r, dot, opacity = 1 }: { drink: OrbitDrink; r: number; dot: number; opacity?: number }) {
  const [x, y] = point(r, drink.minute);
  const Icon = alcoholDrinkIcons[drink.category];
  const iconSize = Math.min(15, dot * 1.05);
  return <>
    <circle cx={x} cy={y} r={Math.max(dot, 13)} fill="transparent" />
    <circle cx={x} cy={y} r={dot} fill={categories[drink.category][1]} fillOpacity={opacity} stroke="var(--alc-card)" strokeWidth={2.5} />
    <Icon x={x - iconSize / 2} y={y - iconSize / 2} size={iconSize} color="white" aria-hidden="true" />
  </>;
}

function SingleNight({ nights, open, position, setPosition }: {
  nights: OrbitNight[]; open: Detail; position: number; setPosition: (position: number) => void;
}) {
  const touch = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);
  const index = Math.min(position, nights.length - 1);
  const night = nights[index];
  const { drinks } = night;
  const first = drinks[0], last = drinks.at(-1)!;
  const span = elapsed(first, last) + 30;
  const amount = total(drinks);
  const move = (delta: number) => setPosition(Math.max(0, Math.min(nights.length - 1, index + delta)));
  const stretches = drinks.map((drink, i) => {
    const next = drinks[i + 1];
    return {
      drink, end: next?.minute ?? drink.minute + 45, endClock: next?.clock ?? clock(drink.minute + 45),
      rate: (drink.units ?? 0) * 60 / Math.max(1, next ? elapsed(drink, next) : 45),
    };
  });
  const fastest = stretches.reduce((best, stretch) => stretch.rate > best.rate ? stretch : best);
  const radii = drinks.reduce<number[]>((positions, drink, i) => {
    const previous = positions.at(-1) ?? radius;
    positions.push(i > 0 && elapsed(drinks[i - 1], drink) < 40 ? radius + (previous > radius ? -17 : 17) : radius);
    return positions;
  }, []);
  const date = shortDate(night.date);
  return <div className="alc-panel">
    <div className="alc-orbit-nav">
      <button type="button" className="alc-round" aria-label="Previous night" disabled={index === nights.length - 1} onClick={() => move(1)}><ChevronLeft size={18} /></button>
      <b aria-live="polite">{date}</b>
      <button type="button" className="alc-round" aria-label="Next night" disabled={!index} onClick={() => move(-1)}><ChevronRight size={18} /></button>
    </div>
    <div className="alc-orbit-swipe" onTouchStart={event => {
      const { clientX: x, clientY: y } = event.touches[0];
      touch.current = { x, y };
    }} onTouchCancel={() => { touch.current = null; }} onTouchEnd={event => {
      const initial = touch.current;
      touch.current = null;
      if (!initial) return;
      const { clientX, clientY } = event.changedTouches[0];
      const dx = clientX - initial.x;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(clientY - initial.y)) {
        suppressClick.current = Date.now() + 320;
        move(dx > 0 ? 1 : -1);
      }
    }} onClickCapture={event => { if (Date.now() < suppressClick.current) event.stopPropagation(); }}>
      <Dial key={night.date} caption={<><b>{units(amount)}</b><small>{duration(span)}{amount !== null && ` · ${(amount / Math.max(1, span / 60)).toFixed(1)} u an hour`}</small></>}
        onCentre={() => open(date, {
          label: "Night receipt",
          rows: drinks.map(drink => ({ name: drink.name, category: drink.category, hint: drink.clock, value: units(drink.units) })),
          footer: { label: `${drinks.length} drinks · ${duration(span)}`, value: units(amount) },
        })}>
        <ClockFrame />
        <path className="alc-orbit-grow" pathLength={1} d={arc(radius, first.minute, last.minute + 30)} stroke="#F07895" strokeOpacity=".22" strokeWidth={26} />
        {stretches.map(({ drink, end, rate }, i) => <path className="alc-orbit-grow" pathLength={1} key={i} d={arc(78, drink.minute + 1, end - 1)}
          stroke={categories[drink.category][1]} strokeOpacity=".75" strokeWidth={Math.min(16, 3 + rate * 3.2)} />)}
        {drinks.map((drink, i) => <Mark key={i} className="alc-orbit-pop" label={`${drink.name} at ${drink.clock}`} onOpen={() => open(date, {
          label: "Drink receipt",
          rows: [
            { name: drink.name, category: drink.category, hint: `${drink.clock} · ${ordinal(i + 1)} drink`, value: units(drink.units) },
            i ? { name: `${duration(elapsed(drinks[i - 1], drink))} after the last one`, hint: `${drinks[i - 1].name} before` } : { name: "First drink of the night" },
          ],
          footer: { label: "Running total", value: units(total(drinks.slice(0, i + 1))) },
        })}><Bubble drink={drink} r={radii[i]} dot={Math.min(25, 8 + (drink.units ?? 0) * 4.2)} /></Mark>)}
      </Dial>
    </div>
    <p className="alc-orbit-caption">Started <b>{first.clock}</b> with {first.name}{fastest.rate > 0 && <> · fastest <b>{fastest.drink.clock}–{fastest.endClock}</b></>} · last drink <b>{last.clock}</b></p>
  </div>;
}

function Pace({ all, open, filter, setFilter }: {
  all: OrbitNight[]; open: Detail; filter: NightFilter; setFilter: (filter: NightFilter) => void;
}) {
  const nights = filterOrbitNights(all, filter);
  const { hours, average, busiest } = hourlyPace(nights);
  const maximum = Math.max(.01, ...hours.map(hour => hour.average));
  return <div className="alc-panel">
    <Segments<NightFilter> label="Pace nights" choices={filters} value={filter} change={setFilter} />
    {nights.length < 3 ? <p className="alc-orbit-caption">{empty}</p> : <>
      <Dial key={filter} caption={<><b>{average.toFixed(1)}</b><small>u an hour<br />while drinking</small></>}>
        <ClockFrame variant="pace" />
        {hours.map((hour, i) => {
          const scale = hour.average / maximum;
          const range = `${clock(i * 60)}–${clock((i + 1) * 60)}`;
          return <Mark key={i} className={`alc-orbit-petal${i === busiest ? " alc-orbit-hot" : ""}`}
            label={`${range}, ${hour.average.toFixed(1)} units on average`}
            onOpen={() => open(range, {
              label: "Hour receipt",
              rows: [
                { name: "Average", hint: `Across ${nights.length} drinking nights`, value: units(hour.average) },
                { name: "Drinking in this hour", hint: `${hour.nights} nights`, value: percent(hour.nights / nights.length) },
                ...rankedDrinks(hour.drinks).slice(0, 3).map(group => ({
                  name: group[0].name, category: group[0].category, hint: `${group.length} logged`, value: percent(group.length / hour.drinks.length),
                })),
              ],
            })}>
            <path d={sector(66, 138, i * 60 + 4, i * 60 + 56)} fill="transparent" />
            <path d={sector(66, 66 + 72 * scale + (scale === 0 ? 2 : 0), i * 60 + 4, i * 60 + 56)}
              fill={scale ? ramp[Math.min(4, Math.floor(scale * 5))] : "var(--alc-soft)"} />
          </Mark>;
        })}
      </Dial>
      {busiest >= 0 && <p className="alc-orbit-caption">Busiest hour <b>{clock(busiest * 60)}–{clock((busiest + 1) * 60)}</b>, about {hours[busiest].average.toFixed(1)} u a night · {nights.length} nights</p>}
    </>}
  </div>;
}

function WhenWhat({ nights, open, solo, setSolo }: {
  nights: OrbitNight[]; open: Detail; solo: OrbitDrink["category"] | null; setSolo: (category: OrbitDrink["category"] | null) => void;
}) {
  const all = nights.flatMap(night => night.drinks);
  const rings = (Object.keys(categories) as OrbitDrink["category"][]).flatMap(category => {
    const drinks = all.filter(drink => drink.category === category);
    if (drinks.length < 4) return [];
    const times = drinks.map(drink => drink.minute);
    return [{ category, drinks, middle: median(times), low: percentile(times, .25), high: percentile(times, .75) }];
  }).sort((a, b) => a.middle - b.middle);
  const early = rings[0], late = rings.at(-1);
  const focused = rings.find(ring => ring.category === solo);
  if (!early || !late) return <p className="alc-orbit-caption">Add more timed drinks in a category to see its usual window</p>;
  return <div className="alc-panel">
    <Dial>
      <ClockFrame variant="rings" />
      {rings.map(({ category, drinks, middle, low, high }, index) => {
        const [name, colour] = categories[category];
        const r = 56 + index * Math.min(17, 80 / Math.max(1, rings.length - 1));
        const bandStart = Math.min(low, 712);
        return <Mark key={category} className={focused && focused.category !== category ? "alc-orbit-dim" : "alc-orbit-ring"}
          label={`${name}, usually ${clock(low)} to ${clock(high)}`}
          onOpen={() => open(`Usually ${clock(low)}–${clock(high)}`, {
            label: `${name} receipt`,
            rows: [
              { name: "Median time", value: clock(middle) },
              ...rankedDrinks(drinks).map(group => ({
                name: group[0].name, category, hint: `Median ${clock(median(group.map(drink => drink.minute)))}`, value: `${group.length}×`,
              })),
            ],
            footer: { label: `${drinks.length} drinks`, value: units(total(drinks)) },
          })}>
          <circle cx={centre} cy={centre} r={r} className="alc-orbit-track" />
          <circle cx={centre} cy={centre} r={r} stroke="transparent" strokeWidth={12} fill="none" />
          <path d={arc(r, bandStart, Math.max(bandStart + 8, high))} stroke={colour} strokeOpacity=".28" strokeWidth={11} className="alc-orbit-arc" />
          {drinks.map((drink, i) => {
            const [x, y] = point(r + (i % 5 - 2) * 1.1, drink.minute);
            return <circle key={i} cx={x} cy={y} r={2.1} fill={colour} opacity=".7" className="alc-orbit-dot" />;
          })}
          <Bubble drink={{ ...drinks[0], minute: middle }} r={r} dot={9} />
        </Mark>;
      })}
    </Dial>
    <p className="alc-orbit-caption">{focused
      ? <><b>{categories[focused.category][0]}</b> usually between <b>{clock(focused.low)}</b> and <b>{clock(focused.high)}</b></>
      : <><b>{categories[early.category][0]}</b> earliest ({clock(early.middle)}) · <b>{categories[late.category][0]}</b> latest ({clock(late.middle)})</>}</p>
    <div className="alc-orbit-legend" role="group" aria-label="Isolate a drink category">
      {rings.map(({ category }) => {
        const Icon = alcoholDrinkIcons[category];
        return <button key={category} type="button" aria-pressed={focused?.category === category}
          data-dim={!!focused && focused.category !== category} onClick={() => setSolo(solo === category ? null : category)}>
          <Icon size={13} color={categories[category][1]} />{categories[category][0]}
        </button>;
      })}
    </div>
  </div>;
}

function Usual({ all, open, filter, setFilter }: {
  all: OrbitNight[]; open: Detail; filter: NightFilter; setFilter: (filter: NightFilter) => void;
}) {
  const nights = filterOrbitNights(all, filter);
  const { count, steps, end } = usualOrbitNight(nights);
  const show = (index: number) => {
    const step = steps[index];
    open(`${step.drink.name} around ${clock(step.minute)}`, {
      label: `Step ${index + 1} of your usual night`,
      rows: [
        ...step.ranked.slice(0, 4).map(group => ({
          name: group[0].name, category: group[0].category, hint: `${group.length} nights · ${ordinal(index + 1)} drink`,
          value: percent(group.length / step.eligible),
        })),
        ...(step.next ? [{ name: `After ${step.drink.name} you usually have ${step.next[0].name}`, value: percent(step.nextShare) }] : []),
      ],
      footer: { label: `Nights that reached a ${ordinal(index + 1)} drink`, value: String(step.eligible) },
    });
  };
  return <div className="alc-panel">
    <Segments<NightFilter> label="Usual night filter" choices={filters} value={filter} change={setFilter} />
    {nights.length < 3 || !steps.length ? <p className="alc-orbit-caption">{empty}</p> : <>
      <Dial key={filter} caption={<><b>{steps.at(-1)!.cumulative === null ? "—" : `~${units(steps.at(-1)!.cumulative)}`}</b><small>your usual night</small></>}>
        <ClockFrame />
        <path className="alc-orbit-grow" pathLength={1} d={arc(radius, steps[0].minute, steps.at(-1)!.minute + 30)} stroke="#F07895" strokeOpacity=".18" strokeWidth={26} />
        {steps.slice(1).map((step, i) => <path key={i} d={arc(radius - 30, Math.min(steps[i].minute, step.minute), Math.max(steps[i].minute, step.minute))} className="alc-orbit-path" />)}
        {steps.map((step, i) => {
          const r = i > 0 && Math.abs(step.minute - steps[i - 1].minute) < 20 ? radius + (i % 2 ? 15 : -15) : radius;
          const [x, y] = point(r - 30, step.minute);
          return <Mark key={i} label={`Step ${i + 1}: ${step.drink.name} around ${clock(step.minute)}`} className="alc-orbit-pop" onOpen={() => show(i)}>
            <Bubble drink={{ ...step.drink, minute: step.minute }} r={r} dot={Math.min(25, 10 + (step.units ?? 0) * 3.6)} opacity={.45 + .55 * step.share} />
            <circle cx={x} cy={y} r={8} fill="var(--alc-ink)" />
            <text x={x} y={y + 3.5} textAnchor="middle" className="alc-orbit-step-number">{i + 1}</text>
          </Mark>;
        })}
      </Dial>
      <div className="alc-orbit-mini">
        {[[clock(steps[0].minute), "starts"], [count, "drinks"], [clock(end), "last drink"]].map(([value, label]) =>
          <div key={label}><b>{value}</b><small>{label}</small></div>)}
      </div>
      <div className="alc-orbit-steps">{steps.map((step, i) => {
        const Icon = alcoholDrinkIcons[step.drink.category];
        return <button key={i} type="button" onClick={() => show(i)}>
          <span className="alc-drink-icon" style={{ background: categories[step.drink.category][1] }}><Icon size={15} /></span>
          <span><b>{ordinal(i + 1)} · {step.drink.name}</b><small>around {clock(step.minute)} · {percent(step.share)} of nights</small></span>
          <span>{step.units === null ? "—" : `+${units(step.units)}`}<small>{units(step.cumulative)} total</small></span>
        </button>;
      })}</div>
      <p className="alc-orbit-caption">Worked out from {nights.length} nights: the most common drink at each step, at its usual time.</p>
    </>}
  </div>;
}

export function AlcoholNightOrbit({ timed, year, open }: { timed: TrackerRecord[]; year: string; open: (receipt: OverviewReceipt) => void }) {
  const [view, setView] = useState<typeof views[number]>("Night");
  const [nightPosition, setNightPosition] = useState({ year, index: 0 });
  const [paceFilter, setPaceFilter] = useState<NightFilter>("All");
  const [usualFilter, setUsualFilter] = useState<NightFilter>("All");
  const [solo, setSolo] = useState<OrbitDrink["category"] | null>(null);
  const nights = useMemo(() => groupOrbitNights(timed, year), [timed, year]);
  const detail: Detail = (title, detail) => open({ title, detail, units: null, nights: [], grouped: false });
  if (nights.length < 3) return <p className="alc-orbit-caption">{empty}</p>;
  return <div className="alc-night-orbit">
    <Segments<typeof views[number]> label="Night views" choices={views} value={view} change={setView} />
    <div className="alc-orbit-stage" key={view}>
      {view === "Night" && <SingleNight key={year} nights={nights} open={detail}
        position={nightPosition.year === year ? nightPosition.index : 0} setPosition={index => setNightPosition({ year, index })} />}
      {view === "Pace" && <Pace all={nights} open={detail} filter={paceFilter} setFilter={setPaceFilter} />}
      {view === "When what" && <WhenWhat nights={nights} open={detail} solo={solo} setSolo={setSolo} />}
      {view === "Usual night" && <Usual all={nights} open={detail} filter={usualFilter} setFilter={setUsualFilter} />}
    </div>
  </div>;
}
