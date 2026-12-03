"use client";

import type {
  FluidBalanceBody,
  FluidHourRow,
  FluidIvLine,
  MarBody,
  MarCellState,
  News2Band,
  Origin,
  ReferenceLine,
} from "@/lib/emr/charts/payload";
import type { KeyboardEvent, PointerEvent, ReactNode, RefObject } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDownIcon } from "lucide-react";

import {
  clockTicks,
  formatClock,
  formatHourSpan,
  linearScale,
  niceTicks,
  timeDomain,
} from "@/lib/emr/charts/scale";
import { cn } from "@/lib/utils";
import { buttonClass } from "./button";
import { FOCUS, FORCED_EDGE, ICON } from "./core";
import { Tag } from "./tag";

/**
 * Set 9 · Tier 4: the monitoring charts the plan opens (ADR 0189, docs/emr/clerking-v2/plan/MONITORING-CHARTS.md),
 * drawn over the engine's payload (`lib/emr/charts/payload.ts`, built by `buildMonitoringPayload`). The kit draws
 * and judges nothing: every band, reference line and word comes from the payload or the caller.
 *
 *   one chart the plan opened, folded ................ MonitorCard
 *   a graph's title, legend, note, graph or table .... ChartFigure (with ChartLegend; ChartEmpty when blank)
 *   a value over clock time .......................... TimeChart (NEWS2 over its bands with a strip per vital
 *                                                       sign; temperature, core squares; glucose)
 *   fluid in and out by hour, the running balance .... FluidChart
 *   urine per hour against the reference line ........ UrineChart
 *   the hourly fluid table, the source of truth ...... FluidTable
 *   the medicine administration record ............... MarGrid
 *
 * The graph rules (§4): SVG from tokens; the value line in the accent, "out" in greys, reference lines amber and
 * labelled, and the only red the NEWS2 emergency-response band, always with its label. The x axis is clock time in
 * mono; three or four y ticks; no gridlines. A clerking value is an ink dot, a nursing entry an accent dot. The
 * empty state is words, never a flat line. Blank is not zero: a gap breaks the line and shows a hollow ring.
 * Each graph is `role="img"` named by a sentence; the table is the source of truth. No motion: values appear.
 *
 * The graphs draw at the width they are given (measured), so text stays its size on a phone. Pointing at a graph,
 * or the arrow keys once it has focus, shows that time's values in a card and says them to a screen reader.
 */

// ─── Tokens and shared drawing ──────────────────────────────────────────────────────────────────────

const INK = {
  value: "stroke-pw-accent-text",
  nursing: "fill-pw-accent-text",
  clerking: "fill-pw-ink",
  inBar: "fill-pw-accent-soft",
  outBar: "fill-pw-line-strong",
  axis: "stroke-pw-line",
  zero: "stroke-pw-ink-3",
  tick: "fill-pw-ink-3 font-mono text-[0.6875rem] tabular-nums",
  label: "fill-pw-ink-2 text-[0.6875rem]",
  strip: "fill-pw-ink-2 text-[0.75rem]",
  stripValue: "fill-pw-ink font-mono text-[0.75rem] font-semibold tabular-nums",
  guide: "stroke-pw-ink-3",
  gap: "fill-pw-surface stroke-pw-ink-3",
  halo: "stroke-pw-surface [paint-order:stroke]",
  // Amber marks a value for the reader; it never flags one.
  reference: "stroke-pw-caution-text",
  referenceText: "fill-pw-caution-text text-[0.6875rem]",
  // The one red: the NEWS2 emergency-response band, always with its label.
  emergencyBand: "fill-pw-critical-tint",
  emergencyText: "fill-pw-critical-text text-[0.6875rem] font-semibold",
  band: "fill-pw-surface-2",
} as const;

const HOUR = 3600000;
/** Below this width the gutter folds away and labels sit inside the plot. */
const WIDE = 560;
const GUTTER = 168;
const LINE = 13;
const MINUS = "−";

/** 1250 → "1,250"; −300 → "−300", a true minus. */
export const mlText = (n: number) =>
  `${n < 0 ? MINUS : ""}${Math.abs(n).toLocaleString("en-GB", { maximumFractionDigits: 1 })}`;
/** A balance with its sign: "+1,250", "−300", "0". */
export const signedMlText = (n: number) => (n > 0 ? `+${mlText(n)}` : mlText(n));

/** The width the graph is given, so it draws at its own size (text never shrinks with a viewBox). */
function useBoxWidth(fallback = 720) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A label broken into lines of at most `max` characters, after a comma or before a "·" where it can. */
function lines(label: string, max: number): string[] {
  const out: string[] = [];
  const add = (part: string) => {
    const last = out.at(-1);
    if (last !== undefined && `${last} ${part}`.length <= max)
      out[out.length - 1] = `${last} ${part}`;
    else out.push(part);
  };
  for (const chunk of label.split(/(?<=[,:]) | (?=· )/)) {
    if (chunk.length <= max) add(chunk);
    else for (const word of chunk.split(" ")) add(word);
  }
  return out;
}

function Lines({
  x,
  y,
  text,
  max,
  className,
  anchor = "start",
  from = "middle",
}: {
  x: number;
  y: number;
  text: string;
  max: number;
  className: string;
  anchor?: "start" | "end";
  /** Where `y` sits: the middle of the block, or the bottom line's baseline. */
  from?: "middle" | "bottom";
}) {
  const ls = lines(text, max);
  const first =
    from === "middle" ? y + 4 - ((ls.length - 1) * LINE) / 2 : y - (ls.length - 1) * LINE;
  return (
    <text
      x={x}
      y={first}
      textAnchor={anchor}
      className={className}
      strokeWidth={from === "bottom" ? 3 : 0}
    >
      {ls.map((l, i) => (
        <tspan key={i} x={x} dy={i ? LINE : 0}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

function TimeAxis({
  ticks,
  x,
  y,
  left,
  right,
}: {
  ticks: readonly Date[];
  x: (t: number) => number;
  y: number;
  left: number;
  right: number;
}) {
  return (
    <g>
      <line x1={left} x2={right} y1={y} y2={y} className={INK.axis} strokeWidth={1} />
      {ticks.map((t) => (
        <g key={t.getTime()}>
          <line x1={x(t.getTime())} x2={x(t.getTime())} y1={y} y2={y + 4} className={INK.axis} />
          <text x={x(t.getTime())} y={y + 16} textAnchor="middle" className={INK.tick}>
            {formatClock(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

function Dot({
  cx,
  cy,
  origin,
  shape = "circle",
}: {
  cx: number;
  cy: number;
  origin: Origin;
  shape?: "circle" | "square";
}) {
  const fill = origin === "clerking" ? INK.clerking : INK.nursing;
  return shape === "square" ? (
    <rect
      x={cx - 4}
      y={cy - 4}
      width={8}
      height={8}
      className={cn(fill, "stroke-pw-surface")}
      strokeWidth={1.5}
    />
  ) : (
    <circle cx={cx} cy={cy} r={4} className={cn(fill, "stroke-pw-surface")} strokeWidth={1.5} />
  );
}

function path(points: readonly [number, number][]) {
  return points.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
}

/**
 * The scrubbing shared by every graph: the pointer or the arrow keys pick one of `count` stops, a guide is drawn
 * there, a card shows its words, and a polite live region says them.
 */
function useScrub(count: number, stopX: (i: number) => number) {
  const [at, setAt] = useState<number | null>(null);
  const near = (e: PointerEvent<HTMLDivElement>) => {
    const vx = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < count; i++)
      if (Math.abs(stopX(i) - vx) < Math.abs(stopX(best) - vx)) best = i;
    return best;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = count - 1;
    const cur = at ?? -1;
    const next =
      e.key === "ArrowRight"
        ? Math.min(last, cur + 1)
        : e.key === "ArrowLeft"
          ? Math.max(0, cur < 0 ? last : cur - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : e.key === "Escape"
                ? null
                : undefined;
    if (next === undefined || count === 0) return;
    e.preventDefault();
    setAt(next);
  };
  return {
    at,
    handlers: {
      onPointerMove: (e: PointerEvent<HTMLDivElement>) => count && setAt(near(e)),
      onPointerLeave: () => setAt(null),
      onBlur: () => setAt(null),
      onKeyDown,
    },
  };
}

/** The frame a graph is drawn in: focusable for the arrow keys, the card beside the guide, the live words. */
function Scrubbed({
  boxRef,
  name,
  handlers,
  at,
  x,
  width,
  card,
  spoken,
  children,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  name: string;
  handlers: ReturnType<typeof useScrub>["handlers"];
  at: number | null;
  x: number;
  width: number;
  card: ReactNode;
  spoken: string;
  children: ReactNode;
}) {
  const leftSide = x > width / 2;
  return (
    <div
      ref={boxRef}
      tabIndex={0}
      role="group"
      aria-label={name}
      {...handlers}
      className={cn("relative min-w-0 touch-pan-y rounded-[8px]", FOCUS)}
    >
      {children}
      {at !== null ? (
        <div
          aria-hidden
          className={cn(
            "bg-pw-band text-pw-on-band shadow-pw-float pointer-events-none absolute top-1 z-10 flex w-max max-w-[15rem] flex-col gap-0.5 rounded-[10px] px-3 py-2 text-[0.8125rem] leading-[1.35]",
            leftSide ? "-translate-x-[calc(100%+0.75rem)]" : "translate-x-3",
          )}
          style={{ left: x }}
        >
          {card}
        </div>
      ) : null}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
    </div>
  );
}

function CardRow({ name, value, sub }: { name: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <span className="flex items-baseline justify-between gap-3">
      <span className="text-pw-on-band-2">{name}</span>
      <span className="font-mono font-semibold tabular-nums">
        {value}
        {sub ? <span className="text-pw-on-band-2 font-sans font-normal"> {sub}</span> : null}
      </span>
    </span>
  );
}

// ─── Legend, figure, empty ──────────────────────────────────────────────────────────────────────────

export type LegendMark =
  | "clerking"
  | "nursing"
  | "line"
  | "reference"
  | "in"
  | "out"
  | "gap"
  | "core"
  | "peripheral"
  | "band"
  | "emergency";

function Mark({ kind }: { kind: LegendMark }) {
  return (
    <svg aria-hidden width={18} height={12} viewBox="0 0 18 12" className="shrink-0">
      {kind === "clerking" ? <circle cx={9} cy={6} r={4} className={INK.clerking} /> : null}
      {kind === "nursing" ? <circle cx={9} cy={6} r={4} className={INK.nursing} /> : null}
      {kind === "peripheral" ? (
        <circle cx={9} cy={6} r={4} className="fill-none stroke-current" strokeWidth={1.5} />
      ) : null}
      {kind === "core" ? (
        <rect
          x={5}
          y={2}
          width={8}
          height={8}
          className="fill-none stroke-current"
          strokeWidth={1.5}
        />
      ) : null}
      {kind === "line" ? (
        <line x1={1} x2={17} y1={6} y2={6} className={INK.value} strokeWidth={2} />
      ) : null}
      {kind === "reference" ? (
        <line
          x1={1}
          x2={17}
          y1={6}
          y2={6}
          className={INK.reference}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
      ) : null}
      {kind === "in" ? <rect x={4} y={1} width={10} height={10} className={INK.inBar} /> : null}
      {kind === "out" ? <rect x={4} y={1} width={10} height={10} className={INK.outBar} /> : null}
      {kind === "gap" ? (
        <circle cx={9} cy={6} r={3.5} className={INK.gap} strokeWidth={1.5} />
      ) : null}
      {kind === "band" ? (
        <rect x={1} y={1} width={16} height={10} className={cn(INK.band, "stroke-pw-line")} />
      ) : null}
      {kind === "emergency" ? (
        <rect x={1} y={1} width={16} height={10} className={INK.emergencyBand} />
      ) : null}
    </svg>
  );
}

export interface LegendItem {
  mark?: LegendMark;
  text: string;
}

/** The legend in words, each with the mark the graph draws. */
export function ChartLegend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="text-pw-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[0.8125rem] in-data-[density=desk]:text-xs">
      {items.map((i) => (
        <li key={i.text} className="inline-flex items-center gap-1.5">
          {i.mark ? <Mark kind={i.mark} /> : null}
          {i.text}
        </li>
      ))}
    </ul>
  );
}

/**
 * A graph's frame: the title (and the latest value beside it, when given), the graph, its legend and a note. With
 * `table` and `views`, a switch shows the same readings as a table, the source of truth.
 */
export function ChartFigure({
  title,
  latest,
  children,
  legend,
  note,
  table,
  views,
  className,
}: {
  title: string;
  /** The latest value, in words: "3 at 06:00". */
  latest?: ReactNode;
  children: ReactNode;
  legend?: readonly LegendItem[];
  note?: ReactNode;
  table?: ReactNode;
  /** The switch's words: { graph: "Graph", table: "Table", label: "Show as" }. */
  views?: { label: string; graph: string; table: string };
  className?: string;
}) {
  const [view, setView] = useState<"graph" | "table">("graph");
  return (
    <figure className={cn("m-0 flex min-w-0 flex-col gap-2.5", className)}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span className="text-pw-ink text-[0.9375rem] font-semibold">{title}</span>
          {latest ? <span className="text-pw-ink-2 text-[0.8125rem]">{latest}</span> : null}
        </span>
        {table && views ? (
          <span
            role="group"
            aria-label={views.label}
            className="bg-pw-surface-3 inline-flex rounded-full p-0.5"
          >
            {(["graph", "table"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={cn(
                  "min-h-7 rounded-full px-3 text-[0.8125rem] font-semibold",
                  FORCED_EDGE,
                  FOCUS,
                  view === v
                    ? "bg-pw-surface text-pw-ink shadow-pw-card"
                    : "text-pw-ink-2 hover:text-pw-ink",
                )}
              >
                {views[v]}
              </button>
            ))}
          </span>
        ) : null}
      </figcaption>
      {view === "table" && table ? table : children}
      {view === "graph" && legend?.length ? <ChartLegend items={legend} /> : null}
      {note ? <p className="text-pw-ink-3 m-0 text-[0.8125rem] leading-[1.4]">{note}</p> : null}
    </figure>
  );
}

/** A graph with nothing to draw: its words, never a flat line at zero. */
export function ChartEmpty({ title, text }: { title: string; text: string }) {
  return (
    <ChartFigure title={title}>
      <p className="border-pw-line-strong text-pw-ink-2 m-0 rounded-[10px] border border-dashed px-4 py-6 text-[0.875rem]">
        {text}
      </p>
    </ChartFigure>
  );
}

// ─── TimeChart ──────────────────────────────────────────────────────────────────────────────────────

export interface ChartPoint {
  at: string;
  value: number;
  origin: Origin;
  /** A core temperature draws as a square. */
  shape?: "circle" | "square";
}

/** A labelled band behind the values; `hi` null is open to the top. Only an emergency band is red. */
export interface ChartBand {
  key: string;
  lo: number;
  hi: number | null;
  label: string;
  emergency?: boolean;
}

export interface ChartStrip {
  key: string;
  label: string;
  unit: string;
  points: readonly ChartPoint[];
}

/** NEWS2's response bands (whole scores) as drawn bands: 1–4 covers 0.5 to 4.5. */
export function news2Bands(bands: readonly News2Band[]): ChartBand[] {
  return bands.map((b) => ({
    key: b.refId,
    lo: b.from === 0 ? 0 : b.from - 0.5,
    hi: b.to === null ? null : b.to + 0.5,
    label: b.label,
    emergency: b.emergency,
  }));
}

const STRIP_H = 50;
const LETTERS_H = 40;

/**
 * A value over clock time: the points joined in the accent, a clerking value an ink dot, over labelled bands and
 * against amber reference lines; below it, optionally, a small strip per vital sign and a row of letters
 * (consciousness) on the same clock, so one guide reads a whole set. Bands and lines are labelled in a gutter on
 * the right when there is room, inside the plot when there is not.
 */
export function TimeChart({
  name,
  label,
  unit,
  points,
  now,
  references = [],
  bands = [],
  strips = [],
  letters,
  origins,
  format = (n) => String(n),
  height = bands.length ? 260 : 200,
  className,
}: {
  /** The series' name, for the card and the group: "NEWS2". */
  name: string;
  /** The graph's accessible name: the latest value and the trend in a sentence. */
  label: string;
  unit: string;
  points: readonly ChartPoint[];
  /** Now, so the clock runs to it. */
  now: string;
  references?: readonly ReferenceLine[];
  bands?: readonly ChartBand[];
  strips?: readonly ChartStrip[];
  /** A row of letters on the same clock: { label: "Consciousness (ACVPU)", items: [{ at, text: "A", origin }] }. */
  letters?: { label: string; items: readonly { at: string; text: string; origin: Origin }[] };
  /** The words for where a value came from: { clerking: "At clerking", nursing: "Nursing entry" }. */
  origins: Record<Origin, string>;
  format?: (n: number) => string;
  height?: number;
  className?: string;
}) {
  const [ref, W] = useBoxWidth();
  const liveStrips = strips.filter((s) => s.points.length > 0);
  const allTimes = [
    ...points.map((p) => p.at),
    ...liveStrips.flatMap((s) => s.points.map((p) => p.at)),
    ...(letters?.items.map((l) => l.at) ?? []),
  ];
  const stops = [...new Set(allTimes)].sort((a, b) => Date.parse(a) - Date.parse(b));
  const wide = W >= WIDE;
  const left = 44;
  const plotRight = W - (wide ? GUTTER + 8 : 22);
  const gutterChars = Math.floor((GUTTER - 14) / 6.2);
  const insideChars = Math.max(16, Math.floor((plotRight - left - 8) / 6.4));

  const times = stops.map((t) => new Date(t));
  const earliest = new Date(Math.min(...times.map((t) => t.getTime()), Date.parse(now)));
  const [start, end] = timeDomain(times, { from: earliest, now: new Date(now) });
  const x = linearScale([start.getTime(), end.getTime()], [left, plotRight]);
  const xTicks = clockTicks(start, end, { maxTicks: wide ? 8 : 4 });

  const values = points.map((p) => p.value);
  const refs = references.map((r) => r.value);
  const hasBands = bands.length > 0;
  const loData = Math.min(...values, ...refs, ...(hasBands ? [0] : []));
  const hiData = Math.max(...values, ...refs, ...bands.map((b) => b.hi ?? b.lo + 2));
  const pad = hasBands ? 0 : Math.max((hiData - loData) * 0.1, 0.5);
  const ticks = niceTicks(loData - pad, hiData + pad);
  const top = ticks.at(-1)!;
  const bottomV = ticks[0]!;
  const T = unit ? 24 : 14;
  const B = 30;
  const y = linearScale([bottomV, top], [height - B, T]);
  const coords = points.map((p) => [x(Date.parse(p.at)), y(p.value)] as [number, number]);

  const stripTop = height + 6;
  const lettersTop = stripTop + liveStrips.length * STRIP_H;
  const below = liveStrips.length > 0 || !!letters?.items.length;
  const total = below ? lettersTop + (letters?.items.length ? LETTERS_H : 0) + 30 : height;

  const scrub = useScrub(stops.length, (i) => x(Date.parse(stops[i]!)));
  const atIso = scrub.at === null ? null : stops[scrub.at]!;
  const main = atIso ? points.find((p) => p.at === atIso) : undefined;
  const rows = atIso
    ? [
        ...(main ? [{ name, value: format(main.value), sub: unit }] : []),
        ...liveStrips.flatMap((s) => {
          const p = s.points.find((q) => q.at === atIso);
          return p ? [{ name: s.label, value: String(p.value), sub: s.unit }] : [];
        }),
        ...(letters?.items
          .filter((l) => l.at === atIso)
          .map((l) => ({ name: letters.label, value: l.text, sub: "" })) ?? []),
      ]
    : [];
  const origin =
    main?.origin ??
    (atIso
      ? (liveStrips.flatMap((s) => s.points).find((p) => p.at === atIso)?.origin ?? null)
      : null);
  const spoken = atIso
    ? `${formatClock(atIso)}: ${rows.map((r) => `${r.name} ${r.value}${r.sub ? ` ${r.sub}` : ""}`).join(", ")}${origin ? `. ${origins[origin]}` : ""}`
    : "";

  return (
    <Scrubbed
      boxRef={ref}
      name={name}
      handlers={scrub.handlers}
      at={scrub.at}
      x={atIso ? x(Date.parse(atIso)) : 0}
      width={W}
      spoken={spoken}
      card={
        atIso ? (
          <>
            <span className="font-mono text-[0.75rem] tabular-nums opacity-80">
              {formatClock(atIso)}
              {origin ? <span className="font-sans"> · {origins[origin]}</span> : null}
            </span>
            {rows.map((r) => (
              <CardRow key={r.name} name={r.name} value={r.value} sub={r.sub} />
            ))}
          </>
        ) : null
      }
    >
      <svg
        role="img"
        aria-label={label}
        width={W}
        height={total}
        viewBox={`0 0 ${W} ${total}`}
        className={cn("block max-w-full overflow-visible", className)}
      >
        {bands.map((b, i) => {
          const hi = Math.min(b.hi ?? top, top);
          const y0 = y(hi);
          const h = y(Math.max(b.lo, bottomV)) - y0;
          const fill = b.emergency ? INK.emergencyBand : i % 2 === 1 ? INK.band : "";
          const text = b.emergency ? INK.emergencyText : INK.label;
          return (
            <g key={b.key} data-band={b.emergency ? "emergency" : "band"}>
              {fill ? (
                <rect
                  x={left}
                  y={y0}
                  width={(wide ? W - 8 : plotRight) - left}
                  height={h}
                  className={fill}
                />
              ) : null}
              {wide ? (
                h >= lines(b.label, gutterChars).length * LINE + 2 ? (
                  <Lines
                    x={plotRight + 10}
                    y={y0 + h / 2}
                    text={b.label}
                    max={gutterChars}
                    className={text}
                  />
                ) : null
              ) : b.emergency ? (
                // Under the gutter's width only the emergency band keeps its label in the plot; the legend names all.
                <Lines
                  x={left + 6}
                  y={y0 + 14}
                  text={b.label}
                  max={insideChars}
                  from="bottom"
                  className={cn(text, INK.halo)}
                />
              ) : null}
            </g>
          );
        })}
        {ticks.map((t) => (
          <text key={t} x={left - 8} y={y(t) + 4} textAnchor="end" className={INK.tick}>
            {format(t)}
          </text>
        ))}
        <text x={left - 8} y={T - 12} textAnchor="end" className={INK.tick}>
          {unit}
        </text>
        {references.map((r) => (
          <g key={`${r.value}${r.label}`} data-reference="">
            <line
              x1={left}
              x2={plotRight}
              y1={y(r.value)}
              y2={y(r.value)}
              className={INK.reference}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            {wide ? (
              <Lines
                x={plotRight + 10}
                y={y(r.value)}
                text={r.label}
                max={gutterChars}
                className={INK.referenceText}
              />
            ) : (
              <Lines
                x={plotRight - 2}
                y={y(r.value) - 5}
                text={r.label}
                max={insideChars}
                anchor="end"
                from="bottom"
                className={cn(INK.referenceText, INK.halo)}
              />
            )}
          </g>
        ))}
        {scrub.at !== null && atIso ? (
          <line
            x1={x(Date.parse(atIso))}
            x2={x(Date.parse(atIso))}
            y1={T}
            y2={total - 30}
            className={INK.guide}
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        ) : null}
        {coords.length > 1 ? (
          <path
            d={path(coords)}
            fill="none"
            className={INK.value}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {points.map((p, i) => (
          <Dot key={p.at} cx={coords[i]![0]} cy={coords[i]![1]} origin={p.origin} shape={p.shape} />
        ))}
        <TimeAxis ticks={xTicks} x={x} y={height - B} left={left} right={plotRight} />

        {liveStrips.map((s, si) => {
          const top0 = stripTop + si * STRIP_H;
          const vs = s.points.map((p) => p.value);
          const lo = Math.min(...vs);
          const hi = Math.max(...vs);
          const sp = hi === lo ? 1 : (hi - lo) * 0.15;
          const sy = linearScale([lo - sp, hi + sp], [top0 + STRIP_H - 6, top0 + 20]);
          const sc = s.points.map((p) => [x(Date.parse(p.at)), sy(p.value)] as [number, number]);
          const last = s.points.at(-1)!;
          return (
            <g key={s.key} data-strip={s.key}>
              <text x={left} y={top0 + 12} className={INK.strip}>
                {s.label}
                <tspan className={INK.stripValue} dx={8}>
                  {last.value}
                </tspan>
                <tspan className={INK.strip} dx={4}>
                  {s.unit}
                </tspan>
              </text>
              <text x={left - 8} y={sy(hi) + 4} textAnchor="end" className={INK.tick}>
                {hi}
              </text>
              {hi !== lo ? (
                <text x={left - 8} y={sy(lo) + 4} textAnchor="end" className={INK.tick}>
                  {lo}
                </text>
              ) : null}
              {sc.length > 1 ? (
                <path
                  d={path(sc)}
                  fill="none"
                  className={INK.value}
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                />
              ) : null}
              {s.points.map((p, i) => (
                <circle
                  key={p.at}
                  cx={sc[i]![0]}
                  cy={sc[i]![1]}
                  r={3}
                  className={p.origin === "clerking" ? INK.clerking : INK.nursing}
                />
              ))}
            </g>
          );
        })}
        {letters?.items.length ? (
          <g data-letters="">
            <text x={left} y={lettersTop + 12} className={INK.strip}>
              {letters.label}
            </text>
            {letters.items.map((l) => (
              <text
                key={l.at}
                x={x(Date.parse(l.at))}
                y={lettersTop + 32}
                textAnchor="middle"
                className={cn(
                  "font-mono text-[0.75rem] font-semibold",
                  l.origin === "clerking" ? "fill-pw-ink" : "fill-pw-accent-text",
                )}
              >
                {l.text}
              </text>
            ))}
          </g>
        ) : null}
        {below ? (
          <TimeAxis ticks={xTicks} x={x} y={total - 30} left={left} right={plotRight} />
        ) : null}
      </svg>
    </Scrubbed>
  );
}

// ─── Hourly graphs: fluid in and out, urine ─────────────────────────────────────────────────────────

function useHours(body: FluidBalanceBody, W: number, left: number, gutter: number) {
  const rows = body.hours;
  const step = body.stepHours * HOUR;
  const start = Date.parse(rows[0]?.start ?? new Date(0).toISOString());
  const end = Date.parse(rows.at(-1)?.start ?? new Date(0).toISOString()) + step;
  const right = W - (gutter ? gutter + 8 : 22);
  const slot = (right - left) / Math.max(1, rows.length);
  return {
    rows,
    step,
    start,
    end,
    right,
    center: (i: number) => left + (i + 0.5) * slot,
    xTime: (t: number) => left + ((t - start) / (end - start || 1)) * (right - left),
    barW: Math.max(3, Math.min(26, slot * 0.6)),
    ticks: clockTicks(new Date(start), new Date(end), { maxTicks: W >= WIDE ? 8 : 4 }),
  };
}

export interface FluidWords {
  /** The group's name: "In and out by hour". */
  name: string;
  in: string;
  out: string;
  running: string;
  /** "No entry this hour". */
  noEntry: string;
  /** "Hour under way". */
  underway: string;
  /** "mL" */
  unit: string;
}

/**
 * In and out by hour (§3, graph 1): in (IV and oral) as accent bars above zero, out (urine and other) as grey bars
 * below it, the running balance as a line across both. An hour with no entry breaks the line and shows a hollow
 * ring: blank is not zero. The hour now under way is left blank, without a ring.
 */
export function FluidChart({
  body,
  label,
  words,
  height = 240,
}: {
  body: FluidBalanceBody;
  label: string;
  words: FluidWords;
  height?: number;
}) {
  const [ref, W] = useBoxWidth();
  const left = 56;
  const T = 26;
  const B = 30;
  const g = useHours(body, W, left, 0);
  const recorded = g.rows.filter((r) => !r.gap);
  const running = recorded.map((r) => r.running ?? 0);
  const ticks = niceTicks(
    Math.min(0, ...recorded.map((r) => -(r.totalOut ?? 0)), ...running),
    Math.max(0, ...recorded.map((r) => r.totalIn ?? 0), ...running),
  );
  const y = linearScale([ticks[0]!, ticks.at(-1)!], [height - B, T]);
  const zero = y(0);

  const segments: [number, number][][] = [];
  let cur: [number, number][] = [];
  let level: number | null = null;
  const rings: { cx: number; cy: number }[] = [];
  g.rows.forEach((r, i) => {
    if (r.gap) {
      if (cur.length) segments.push(cur);
      cur = [];
      if (level !== null && !r.inProgress) rings.push({ cx: g.center(i), cy: y(level) });
      return;
    }
    level = r.running ?? 0;
    cur.push([g.center(i), y(level)]);
  });
  if (cur.length) segments.push(cur);

  const scrub = useScrub(g.rows.length, g.center);
  const row = scrub.at === null ? null : g.rows[scrub.at]!;
  const readout: { name: string; value: string }[] = row
    ? row.gap
      ? [{ name: words.running, value: row.inProgress ? words.underway : words.noEntry }]
      : [
          {
            name: words.in,
            value: row.totalIn === null ? "–" : `${mlText(row.totalIn)} ${words.unit}`,
          },
          {
            name: words.out,
            value: row.totalOut === null ? "–" : `${mlText(row.totalOut)} ${words.unit}`,
          },
          { name: words.running, value: `${signedMlText(row.running ?? 0)} ${words.unit}` },
        ]
    : [];
  const span = row ? formatHourSpan(row.start, body.stepHours) : "";
  return (
    <Scrubbed
      boxRef={ref}
      name={words.name}
      handlers={scrub.handlers}
      at={scrub.at}
      x={scrub.at === null ? 0 : g.center(scrub.at)}
      width={W}
      spoken={row ? `${span}: ${readout.map((l) => `${l.name} ${l.value}`).join(", ")}` : ""}
      card={
        row ? (
          <>
            <span className="font-mono text-[0.75rem] tabular-nums opacity-80">{span}</span>
            {readout.map((l) => (
              <CardRow key={l.name} name={l.name} value={l.value} />
            ))}
          </>
        ) : null
      }
    >
      <svg
        role="img"
        aria-label={label}
        width={W}
        height={height}
        viewBox={`0 0 ${W} ${height}`}
        className="block max-w-full"
      >
        {scrub.at !== null ? (
          <rect
            x={g.center(scrub.at) - g.barW / 2 - 4}
            y={T}
            width={g.barW + 8}
            height={height - B - T}
            rx={4}
            className="fill-pw-surface-3"
          />
        ) : null}
        {ticks.map((t) => (
          <text key={t} x={left - 8} y={y(t) + 4} textAnchor="end" className={INK.tick}>
            {signedMlText(t)}
          </text>
        ))}
        <text x={left - 8} y={T - 12} textAnchor="end" className={INK.tick}>
          {words.unit}
        </text>
        {g.rows.map((r, i) => (
          <g key={r.start}>
            {r.totalIn ? (
              <rect
                x={g.center(i) - g.barW / 2}
                y={y(r.totalIn)}
                width={g.barW}
                height={zero - y(r.totalIn)}
                className={INK.inBar}
              />
            ) : null}
            {r.totalOut ? (
              <rect
                x={g.center(i) - g.barW / 2}
                y={zero}
                width={g.barW}
                height={y(-r.totalOut) - zero}
                className={INK.outBar}
              />
            ) : null}
          </g>
        ))}
        <line x1={left} x2={g.right} y1={zero} y2={zero} className={INK.zero} strokeWidth={1} />
        {segments.map((s) =>
          s.length === 1 ? (
            <circle key={s[0]!.join()} cx={s[0]![0]} cy={s[0]![1]} r={3} className={INK.nursing} />
          ) : (
            <path
              key={s[0]!.join()}
              d={path(s)}
              fill="none"
              className={INK.value}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ),
        )}
        {rings.map((r) => (
          <circle
            key={r.cx}
            cx={r.cx}
            cy={r.cy}
            r={4}
            className={INK.gap}
            strokeWidth={1.5}
            data-gap=""
          />
        ))}
        <TimeAxis ticks={g.ticks} x={g.xTime} y={height - B} left={left} right={g.right} />
      </svg>
    </Scrubbed>
  );
}

export interface UrineWords {
  name: string;
  /** "mL/h" */
  unit: string;
  /** Written in an hour whose urine was not measured: "NM". */
  notMeasuredShort: string;
  /** The same in full, for the card: "Not measured". */
  notMeasured: string;
  /** For an hour with no urine entry: "Not recorded". */
  notRecorded: string;
  /** The reference line's label with its value: "KDIGO oliguria threshold, to verify · 29 mL/h". */
  reference?: string;
}

/**
 * Urine output per hour (§3, graph 2) against the dashed amber line at 0.5 mL/kg/h × the vitals weight. Hours
 * below the line are drawn like any other: nothing is flagged. Without a weight there is no line. "Not measured"
 * is written in its hour, never an empty bar.
 */
export function UrineChart({
  body,
  label,
  words,
  height = 200,
}: {
  body: FluidBalanceBody;
  label: string;
  words: UrineWords;
  height?: number;
}) {
  const [ref, W] = useBoxWidth();
  const wide = W >= WIDE;
  const left = 56;
  const T = 22;
  const B = 30;
  const g = useHours(body, W, left, wide ? GUTTER : 0);
  const perHour = (ml: number) => ml / body.stepHours;
  const refLine = body.urineReference;
  const vals = g.rows.flatMap((r) => (r.urineOut === null ? [] : [perHour(r.urineOut)]));
  const ticks = niceTicks(0, Math.max(1, ...vals, refLine?.mlPerHour ?? 0));
  const y = linearScale([ticks[0]!, ticks.at(-1)!], [height - B, T]);
  const base = y(0);
  const scrub = useScrub(g.rows.length, g.center);
  const row = scrub.at === null ? null : g.rows[scrub.at]!;
  const value = row
    ? row.urineOut !== null
      ? `${mlText(perHour(row.urineOut))} ${words.unit}`
      : row.urineNotMeasured
        ? words.notMeasured
        : words.notRecorded
    : "";
  const span = row ? formatHourSpan(row.start, body.stepHours) : "";
  const refText = words.reference ?? refLine?.label ?? "";
  return (
    <Scrubbed
      boxRef={ref}
      name={words.name}
      handlers={scrub.handlers}
      at={scrub.at}
      x={scrub.at === null ? 0 : g.center(scrub.at)}
      width={W}
      spoken={row ? `${span}: ${value}` : ""}
      card={
        row ? (
          <>
            <span className="font-mono text-[0.75rem] tabular-nums opacity-80">{span}</span>
            <CardRow name={words.name} value={value} />
          </>
        ) : null
      }
    >
      <svg
        role="img"
        aria-label={label}
        width={W}
        height={height}
        viewBox={`0 0 ${W} ${height}`}
        className="block max-w-full overflow-visible"
      >
        {scrub.at !== null ? (
          <rect
            x={g.center(scrub.at) - g.barW / 2 - 4}
            y={T}
            width={g.barW + 8}
            height={base - T}
            rx={4}
            className="fill-pw-surface-3"
          />
        ) : null}
        {ticks.map((t) => (
          <text key={t} x={left - 8} y={y(t) + 4} textAnchor="end" className={INK.tick}>
            {mlText(t)}
          </text>
        ))}
        <text x={left - 8} y={T - 8} textAnchor="end" className={INK.tick}>
          {words.unit}
        </text>
        {g.rows.map((r, i) =>
          r.urineOut !== null ? (
            <rect
              key={r.start}
              x={g.center(i) - g.barW / 2}
              y={y(perHour(r.urineOut))}
              width={g.barW}
              height={base - y(perHour(r.urineOut))}
              className={INK.outBar}
            />
          ) : r.urineNotMeasured ? (
            <text
              key={r.start}
              x={g.center(i)}
              y={base - 6}
              textAnchor="middle"
              className={cn(INK.tick, "fill-pw-ink-2")}
              data-not-measured=""
            >
              {words.notMeasuredShort}
            </text>
          ) : null,
        )}
        {refLine ? (
          <g data-reference="">
            <line
              x1={left}
              x2={g.right}
              y1={y(refLine.mlPerHour)}
              y2={y(refLine.mlPerHour)}
              className={INK.reference}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
            {wide ? (
              <Lines
                x={g.right + 10}
                y={y(refLine.mlPerHour)}
                text={refText}
                max={Math.floor((GUTTER - 14) / 6.2)}
                className={INK.referenceText}
              />
            ) : (
              <Lines
                x={g.right - 2}
                y={y(refLine.mlPerHour) - 5}
                text={refText}
                max={Math.max(16, Math.floor((g.right - left - 8) / 6.4))}
                anchor="end"
                from="bottom"
                className={cn(INK.referenceText, INK.halo)}
              />
            )}
          </g>
        ) : null}
        <TimeAxis ticks={g.ticks} x={g.xTime} y={base} left={left} right={g.right} />
      </svg>
    </Scrubbed>
  );
}

// ─── FluidTable ─────────────────────────────────────────────────────────────────────────────────────

export interface FluidTableWords {
  /** For a screen reader: "Fluid balance, hourly, in mL. A dash means not recorded." */
  caption: string;
  hour: string;
  /** The head of an IV line's column, with its plan: "IV in: Ringer's lactate", "Plan 125 mL/h · 42 drops/min". */
  ivHead: (line: FluidIvLine) => { label: string; plan?: string | null };
  oral: string;
  urine: string;
  other: string;
  running: string;
  notMeasured: string;
  notRecorded: string;
  noEntry: string;
  underway: string;
  /** After the hour under way: "now". */
  now: string;
  /** The summary rows, their words already filled: { label: "24-hour summary", totalIn: "Total in 850 mL", … }. */
  summary: { label: string; totalIn: string; totalOut: string; net: string };
  below?: { label: string; text: string };
  footnote?: string;
}

function Blank({ words }: { words: string }) {
  return (
    <>
      <span aria-hidden className="text-pw-ink-3">
        –
      </span>
      <span className="sr-only">{words}</span>
    </>
  );
}

const TH = "text-pw-ink-2 px-3 py-2 text-left align-bottom text-[0.8125rem] font-semibold";
const TD = "border-pw-line border-t px-3 py-2 text-right font-mono tabular-nums";

/**
 * The hourly fluid table (§3), the source of truth the graphs draw from: IV in per fluid with its plan, oral in,
 * urine out or "Not measured", other out, the running balance; a blank cell is a dash read as "not recorded",
 * never 0. An hour with no entry carries the graph's hollow ring. The summary sums recorded entries only.
 */
export function FluidTable({ body, words }: { body: FluidBalanceBody; words: FluidTableWords }) {
  const { ivLines, hours } = body;
  const ml = (v: number | null) => (v === null ? <Blank words={words.notRecorded} /> : mlText(v));
  const urine = (h: FluidHourRow) =>
    h.urineOut !== null ? (
      mlText(h.urineOut)
    ) : h.urineNotMeasured ? (
      <span className="text-pw-ink font-sans">{words.notMeasured}</span>
    ) : (
      <Blank words={words.notRecorded} />
    );
  const inCols = ivLines.length + 1;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div
        className={cn(
          "border-pw-line relative max-w-full overflow-x-auto rounded-[10px] border",
          "bg-pw-surface",
        )}
      >
        <table className="w-full border-collapse text-[0.875rem] in-data-[density=desk]:text-[0.8125rem]">
          <caption className="sr-only">{words.caption}</caption>
          <thead className="bg-pw-surface-2">
            <tr>
              <th scope="col" className={cn(TH, "min-w-[7.5rem]")}>
                {words.hour}
              </th>
              {ivLines.map((l) => {
                const head = words.ivHead(l);
                return (
                  <th key={l.key} scope="col" className={cn(TH, "min-w-[9rem] text-right")}>
                    <span className="block">{head.label}</span>
                    {head.plan ? (
                      <span className="text-pw-ink-3 block font-mono font-normal">{head.plan}</span>
                    ) : null}
                  </th>
                );
              })}
              {[words.oral, words.urine, words.other, words.running].map((w) => (
                <th key={w} scope="col" className={cn(TH, "min-w-[6rem] text-right")}>
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {hours.map((h) => (
              <tr
                key={h.start}
                data-gap={h.gap && !h.inProgress ? "" : undefined}
                className="hover:bg-pw-surface-2"
              >
                <th
                  scope="row"
                  className="border-pw-line text-pw-ink-2 border-t px-3 py-2 text-left font-mono font-normal tabular-nums"
                >
                  {formatHourSpan(h.start, body.stepHours)}
                  {h.inProgress ? (
                    <span className="text-pw-ink-3 font-sans"> ({words.now})</span>
                  ) : null}
                </th>
                {ivLines.map((l) => (
                  <td key={l.key} className={TD}>
                    {ml(h.ivIn[l.key] ?? null)}
                  </td>
                ))}
                <td className={TD}>{ml(h.oralIn)}</td>
                <td className={TD}>{urine(h)}</td>
                <td className={TD}>{ml(h.otherOut)}</td>
                <td className={cn(TD, "text-pw-ink font-semibold")}>
                  {h.running !== null ? (
                    signedMlText(h.running)
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      {h.inProgress ? null : (
                        <svg aria-hidden width={10} height={10} viewBox="0 0 10 10">
                          <circle cx={5} cy={5} r={3.5} className={INK.gap} strokeWidth={1.5} />
                        </svg>
                      )}
                      <Blank words={h.inProgress ? words.underway : words.noEntry} />
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-pw-surface-2">
            <tr>
              <th scope="row" className={TH}>
                {words.summary.label}
              </th>
              <td colSpan={inCols} className={cn(TD, "font-sans")}>
                {words.summary.totalIn}
              </td>
              <td colSpan={2} className={cn(TD, "font-sans")}>
                {words.summary.totalOut}
              </td>
              <td className={cn(TD, "text-pw-ink font-sans font-semibold")}>{words.summary.net}</td>
            </tr>
            {words.below ? (
              <tr>
                <th scope="row" className={TH}>
                  {words.below.label}
                </th>
                <td colSpan={inCols + 3} className={cn(TD, "text-left font-sans")}>
                  {words.below.text}
                </td>
              </tr>
            ) : null}
          </tfoot>
        </table>
      </div>
      {words.footnote ? (
        <p className="text-pw-ink-3 m-0 text-[0.8125rem]">{words.footnote}</p>
      ) : null}
    </div>
  );
}

// ─── MarGrid ────────────────────────────────────────────────────────────────────────────────────────

/** A dose's state is workflow, never health: cool tags with their words, never red, amber or green. */
const MAR_TONE: Record<MarCellState, "plain" | "accent" | "navy" | "outline"> = {
  due: "outline",
  given: "accent",
  running: "accent",
  delayed: "plain",
  omitted: "plain",
  awaiting_cosign: "navy",
};

export interface MarWords {
  caption: string;
  prescription: string;
  /** The heading over the list a phone shows: "Due times". */
  times: string;
  /** A row with nothing due today: "Nothing due in this chart day". */
  nothingDue: string;
}

function MarCellView({ c }: { c: MarBody["rows"][number]["cells"][number] }) {
  return (
    <span className="flex flex-col items-start gap-0.5" data-state={c.state}>
      <Tag tone={MAR_TONE[c.state]}>{c.word}</Tag>
      {c.detail ? <span className="text-pw-ink-3 text-[0.75rem]">{c.detail}</span> : null}
    </span>
  );
}

/**
 * The medicine administration record (§2): a row per prescription and a column per six hours of the clock, each
 * cell its time and a tag with its words (Due, Given hh:mm, Delayed, Omitted (reason), Awaiting co-sign; a fluid
 * reads Running). Under 40rem of room each row lists its times instead. No dose is drawn that the payload lacks.
 */
export function MarGrid({ body, words }: { body: MarBody; words: MarWords }) {
  // A column per six hours of the clock (00:00, 06:00, 12:00, 18:00, in the chart's time zone), so a day's
  // rounds fit side by side; each cell keeps its own time above its tag.
  const cells = body.rows.flatMap((r) => r.cells);
  const blockOf = (at: string) => {
    const t = Date.parse(at);
    const [hh, mm] = formatClock(at).split(":").map(Number);
    const d = new Date(t);
    const offset =
      ((((hh! * 60 + mm! - (d.getUTCHours() * 60 + d.getUTCMinutes())) % 1440) + 1440) % 1440) *
      60000;
    const start = Math.floor((t + offset) / (6 * HOUR)) * 6 * HOUR - offset;
    return start;
  };
  const cols = [...new Set(cells.map((c) => blockOf(c.at)))].sort((a, b) => a - b);
  return (
    <div className="@container/mar min-w-0">
      <div className="border-pw-line bg-pw-surface relative max-w-full overflow-x-auto rounded-[10px] border @max-[40rem]/mar:hidden">
        <table className="w-full border-collapse text-[0.875rem]">
          <caption className="sr-only">{words.caption}</caption>
          <thead className="bg-pw-surface-2">
            <tr>
              <th scope="col" className={cn(TH, "min-w-[11rem]")}>
                {words.prescription}
              </th>
              {cols.map((b) => (
                <th
                  key={b}
                  scope="col"
                  className={cn(TH, "min-w-[7rem] font-mono font-normal tabular-nums")}
                >
                  {formatClock(new Date(b))}–{formatClock(new Date(b + 6 * HOUR))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.rows.map((r) => (
              <tr key={r.prescriptionId} className="align-top">
                <th
                  scope="row"
                  className="border-pw-line border-t px-3 py-2.5 text-left font-normal"
                >
                  <span className="text-pw-ink block font-semibold">{r.label}</span>
                  <span className="text-pw-ink-3 block text-[0.8125rem]">{r.detail}</span>
                  {r.note ? (
                    <span className="text-pw-ink-2 block text-[0.8125rem]">{r.note}</span>
                  ) : null}
                </th>
                {cols.map((b) => {
                  const here = r.cells.filter((c) => blockOf(c.at) === b);
                  return (
                    <td key={b} className="border-pw-line border-t px-3 py-2.5">
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {here.map((c) => (
                          <li key={`${c.at}${c.state}`} className="flex flex-col gap-0.5">
                            <span className="text-pw-ink-3 font-mono text-[0.75rem] tabular-nums">
                              {formatClock(c.at)}
                            </span>
                            <MarCellView c={c} />
                          </li>
                        ))}
                      </ul>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 @[40rem]/mar:hidden">
        {body.rows.map((r) => (
          <li
            key={r.prescriptionId}
            className={cn(
              "bg-pw-surface rounded-[10px] px-3.5 py-3",
              FORCED_EDGE,
              "border-pw-line",
            )}
          >
            <span className="text-pw-ink block text-[0.9375rem] font-semibold">{r.label}</span>
            <span className="text-pw-ink-3 block text-[0.8125rem]">{r.detail}</span>
            {r.cells.length === 0 && !r.note ? (
              <span className="text-pw-ink-2 mt-2 block text-[0.8125rem]">{words.nothingDue}</span>
            ) : (
              <ul
                aria-label={words.times}
                className="m-0 mt-2 flex list-none flex-wrap gap-x-3 gap-y-2 p-0"
              >
                {r.cells.map((c) => (
                  <li key={`${c.at}${c.state}`} className="flex flex-col gap-0.5">
                    <span className="text-pw-ink-3 font-mono text-[0.75rem] tabular-nums">
                      {formatClock(c.at)}
                    </span>
                    <MarCellView c={c} />
                  </li>
                ))}
                {r.note ? (
                  <li className="text-pw-ink-2 self-end text-[0.8125rem]">{r.note}</li>
                ) : null}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── MonitorCard ────────────────────────────────────────────────────────────────────────────────────

/**
 * One chart the plan opened (§1: a chart is opened by something in the plan, and says what): its name, its
 * frequency or state as a plain tag, what opened it and the rule, and a button that shows the chart. A view only:
 * the nurse records entries elsewhere.
 */
export function MonitorCard({
  name,
  state,
  openedBy,
  rule,
  latest,
  showLabel,
  hideLabel,
  defaultOpen = false,
  children,
}: {
  name: string;
  /** "Hourly", "4-hourly", "Closed". */
  state?: string | null;
  /** "Opened by: Ringer's lactate 1000 mL over 8 h" */
  openedBy: ReactNode;
  /** "An IV fluid prescription placed · opened 23:40" */
  rule?: ReactNode;
  /** The latest reading, in words, so a folded card still tells. */
  latest?: ReactNode;
  showLabel: string;
  hideLabel: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section
      aria-labelledby={`${id}-h`}
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex min-w-0 flex-col",
        FORCED_EDGE,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={`${id}-h`} className="text-pw-ink m-0 text-[1rem] font-semibold">
              {name}
            </h3>
            {state ? <Tag>{state}</Tag> : null}
          </div>
          <p className="text-pw-ink-2 m-0 text-[0.875rem]">{openedBy}</p>
          {rule ? <p className="text-pw-ink-3 m-0 text-[0.8125rem]">{rule}</p> : null}
          {latest ? <p className="text-pw-ink m-0 text-[0.875rem]">{latest}</p> : null}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-b`}
          onClick={() => setOpen((o) => !o)}
          className={buttonClass("quiet", "s")}
        >
          {open ? hideLabel : showLabel}
          <ChevronDownIcon
            {...ICON}
            className={cn(
              "ease-expo-out size-4 transition-transform duration-150 motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      </div>
      <div
        id={`${id}-b`}
        hidden={!open}
        className="border-pw-line flex flex-col gap-6 border-t px-4 py-4"
      >
        {children}
      </div>
    </section>
  );
}
