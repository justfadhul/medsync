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
import { ChevronDownIcon, TriangleAlertIcon } from "lucide-react";

import { CHART_TIME_ZONE } from "@/lib/emr/charts/fluids";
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
import { FOCUS, FORCED_EDGE, ICON, ONE_LINE } from "./core";
import { Tag } from "./tag";

/**
 * Set 9 · Tier 4: the monitoring charts the plan opens (ADR 0189, docs/emr/clerking-v2/plan/MONITORING-CHARTS.md),
 * drawn over the engine's payload (`lib/emr/charts/payload.ts`, built by `buildMonitoringPayload`). The kit draws
 * and judges nothing: every band, reference line and word comes from the payload or the caller.
 *
 *   one chart the plan opened, folded ................ MonitorCard
 *   a graph's card: the latest value large, the graph,
 *   its legend, graph or table ....................... ChartFigure (with ChartLegend; ChartEmpty when blank)
 *   a value over clock time .......................... TimeChart (NEWS2 over its bands; temperature, core
 *                                                       squares; glucose)
 *   each vital sign, small, on one clock ............. VitalSparks
 *   fluid in and out by hour, the running balance .... FluidChart
 *   urine per hour against the reference line ........ UrineChart
 *   the hourly fluid table, the source of truth ...... FluidTable
 *   the medicine administration record ............... MarGrid
 *
 * The look follows the health dashboards of the references (docs/tether-kit/research/chart.md): a card per graph
 * that leads with the latest value, a smooth line with a soft wash of its own hue and a ringed last point, thin
 * bars with rounded data ends, a small dark pill at the point under the pointer, reference lines with their value
 * in a pill. The rules are the plan's (§4): SVG from tokens; the value line in the accent, "out" in greys,
 * reference lines amber and labelled, the only red the NEWS2 emergency-response band with its label; clock time
 * on the x axis; three or four y ticks and no gridlines; a clerking value an ink dot, a nursing entry an accent dot;
 * the empty state in words; blank is not zero (a gap breaks the line and shows a ring). Each graph is `role="img"`
 * named by a sentence; the table is the source of truth. No motion: values appear.
 */

// ─── Tokens and shared drawing ──────────────────────────────────────────────────────────────────────

const INK = {
  value: "stroke-pw-accent-text",
  /** The wash under a line: its own hue, fading out (currentColor, so it stays one token). */
  wash: "text-pw-accent-text",
  nursing: "fill-pw-accent-text",
  clerking: "fill-pw-ink",
  inBar: "fill-pw-accent-soft",
  outBar: "fill-pw-line-strong",
  zero: "stroke-pw-line-strong",
  tick: "fill-pw-ink-3 text-[0.6875rem] tabular-nums",
  clock: "fill-pw-ink-3 font-mono text-[0.6875rem] tabular-nums",
  guide: "stroke-pw-line-strong",
  hover: "fill-pw-surface-3",
  gap: "fill-pw-surface stroke-pw-ink-3",
  halo: "stroke-pw-surface [paint-order:stroke]",
  ring: "stroke-pw-surface",
  band: "fill-pw-surface-2",
  bandText: "fill-pw-ink-3 text-[0.6875rem]",
  // Amber marks a value for the reader; it never flags one.
  reference: "stroke-pw-caution-text",
  referencePill: "fill-pw-caution-tint",
  referenceText: "fill-pw-caution-text text-[0.6875rem] font-semibold",
  // The one red: the NEWS2 emergency-response band, always with its label.
  emergencyBand: "fill-pw-critical-tint",
  emergencyText: "fill-pw-critical-text text-[0.6875rem] font-semibold",
  // A flag the caller asks for (owner request, a draft for the CSO): amber, always with a mark and words.
  flagBar: "fill-pw-caution-text",
} as const;

/** A flagged cell: the caution pair, with the mark and the words beside it. Never red; never colour alone. */
const FLAG_CELL = "bg-pw-caution-tint text-pw-caution-text";

/** The flag's mark in a graph: a small amber triangle with its "!" (the icon a flagged cell carries). */
function FlagMark({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g aria-hidden data-flag="">
      <path
        d={`M${cx},${cy - 6}L${cx + 6},${cy + 5}L${cx - 6},${cy + 5}Z`}
        className={INK.flagBar}
        strokeLinejoin="round"
      />
      <text
        x={cx}
        y={cy + 3.5}
        textAnchor="middle"
        className="fill-pw-surface text-[0.5625rem] font-bold"
      >
        !
      </text>
    </g>
  );
}

const HOUR = 3600000;
const MINUS = "−";

/** 1250 → "1,250"; −300 → "−300", a true minus. */
export const mlText = (n: number) =>
  `${n < 0 ? MINUS : ""}${Math.abs(n).toLocaleString("en-GB", { maximumFractionDigits: 1 })}`;
/** A balance with its sign: "+1,250", "−300", "0". */
export const signedMlText = (n: number) => (n > 0 ? `+${mlText(n)}` : mlText(n));

/**
 * The clock span several graphs share, so a set of vital signs reads on one clock: whole hours from the first
 * reading (or `from`) to now, at least four hours wide. ISO strings.
 */
export function chartSpan(times: readonly string[], now: string): [string, string] {
  const ds = times.map((t) => new Date(t));
  const first = new Date(Math.min(...ds.map((d) => d.getTime()), Date.parse(now)));
  const [a, b] = timeDomain(ds, { from: first, now: new Date(now) });
  return [a.toISOString(), b.toISOString()];
}

/** The width the graph is given, so it draws at its own size (text never shrinks with a viewBox). */
function useBoxWidth(fallback = 640) {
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

const pt = ([x, y]: readonly [number, number]) => `${x.toFixed(1)},${y.toFixed(1)}`;

/**
 * A smooth line through the points that never overshoots them (monotone cubic, Fritsch–Carlson): between two
 * readings it stays between their values, so the curve never shows a value nobody recorded.
 */
function smoothPath(points: readonly [number, number][]): string {
  const p = points.filter((q, i) => i === 0 || q[0] > points[i - 1]![0]);
  const n = p.length;
  if (n === 0) return "";
  if (n < 3) return p.map((q, i) => `${i ? "L" : "M"}${pt(q)}`).join("");
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(p[i + 1]![0] - p[i]![0]);
    m.push((p[i + 1]![1] - p[i]![1]) / dx[i]!);
  }
  const t: number[] = [m[0]!];
  for (let i = 1; i < n - 1; i++) {
    const a = m[i - 1]!;
    const b = m[i]!;
    t.push(
      a * b <= 0
        ? 0
        : (3 * (dx[i - 1]! + dx[i]!)) /
            ((2 * dx[i]! + dx[i - 1]!) / a + (dx[i]! + 2 * dx[i - 1]!) / b),
    );
  }
  t.push(m[n - 2]!);
  let d = `M${pt(p[0]!)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i]! / 3;
    const [x0, y0] = p[i]!;
    const [x1, y1] = p[i + 1]!;
    d += `C${pt([x0 + h, y0 + t[i]! * h])} ${pt([x1 - h, y1 - t[i + 1]! * h])} ${pt([x1, y1])}`;
  }
  return d;
}

/** The same line closed down to `base`, for the wash under it. */
function washPath(points: readonly [number, number][], base: number): string {
  if (points.length < 2) return "";
  const first = points[0]!;
  const last = points.at(-1)!;
  return `${smoothPath(points)}L${pt([last[0], base])}L${pt([first[0], base])}Z`;
}

/** A bar with its data end rounded and its baseline square (up: grows upwards from `base`). */
function barPath(x: number, w: number, base: number, end: number, up: boolean): string {
  const h = Math.abs(base - end);
  if (h < 0.5) return "";
  const r = Math.min(4, w / 2, h);
  if (up)
    return `M${x},${base}V${end + r}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end + r}V${base}Z`;
  return `M${x},${base}V${end - r}Q${x},${end} ${x + r},${end}H${x + w - r}Q${x + w},${end} ${x + w},${end - r}V${base}Z`;
}

/** The wash's fade: the line's own hue from a light tint to nothing. One hue, never a gradient between hues. */
function Wash({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" x2="0" y1="0" y2="1" className={INK.wash}>
        <stop offset="0%" stopColor="currentColor" stopOpacity={0.16} />
        <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

/** Clock-time labels under the plot: no axis line, no gridlines. */
function ClockLabels({
  ticks,
  x,
  y,
  first,
  last,
}: {
  ticks: readonly Date[];
  x: (t: number) => number;
  y: number;
  first: number;
  last: number;
}) {
  return (
    <g>
      {ticks.map((t) => {
        const cx = x(t.getTime());
        return (
          <text
            key={t.getTime()}
            x={cx}
            y={y}
            textAnchor={cx - first < 16 ? "start" : last - cx < 16 ? "end" : "middle"}
            className={INK.clock}
          >
            {formatClock(t)}
          </text>
        );
      })}
    </g>
  );
}

function Dot({
  cx,
  cy,
  origin,
  shape = "circle",
  big = false,
}: {
  cx: number;
  cy: number;
  origin: Origin;
  shape?: "circle" | "square";
  big?: boolean;
}) {
  const fill = origin === "clerking" ? INK.clerking : INK.nursing;
  const s = big ? 5 : 3.5;
  return shape === "square" ? (
    <rect
      x={cx - s}
      y={cy - s}
      width={s * 2}
      height={s * 2}
      rx={1.5}
      className={cn(fill, INK.ring)}
      strokeWidth={2}
    />
  ) : (
    <circle cx={cx} cy={cy} r={s} className={cn(fill, INK.ring)} strokeWidth={2} />
  );
}

/** A dashed amber reference line across the plot, its words in a pill at its right end. */
function RefLine({
  y,
  left,
  right,
  label,
}: {
  y: number;
  left: number;
  right: number;
  label: string;
}) {
  const w = Math.min(right - left, label.length * 6.1 + 14);
  return (
    <g data-reference="">
      <line
        x1={left}
        x2={right}
        y1={y}
        y2={y}
        className={INK.reference}
        strokeWidth={1.5}
        strokeDasharray="4 4"
      />
      <rect x={right - w} y={y - 18} width={w} height={16} rx={8} className={INK.referencePill} />
      <text x={right - w / 2} y={y - 6.5} textAnchor="middle" className={INK.referenceText}>
        {label}
      </text>
    </g>
  );
}

/**
 * The scrubbing shared by every graph: the pointer or the arrow keys pick one of `count` stops, a pill shows its
 * words, and a polite live region says them.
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

/** The frame a graph is drawn in: focusable for the arrow keys, the pill at the point, the live words. */
function Scrubbed({
  boxRef,
  name,
  handlers,
  pill,
  spoken,
  children,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  name: string;
  handlers: ReturnType<typeof useScrub>["handlers"];
  /** Where the pill points (the value under the pointer) and what it says. */
  pill: { x: number; y: number; width: number; body: ReactNode } | null;
  spoken: string;
  children: ReactNode;
}) {
  const below = pill ? pill.y < 64 : false;
  const left = pill ? Math.min(Math.max(pill.x, 64), pill.width - 64) : 0;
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
      {pill ? (
        <div
          aria-hidden
          className={cn(
            "bg-pw-band text-pw-on-band shadow-pw-float pointer-events-none absolute z-10 flex w-max max-w-[14rem] -translate-x-1/2 flex-col gap-0.5 rounded-[10px] px-2.5 py-1.5 text-[0.8125rem] leading-[1.3]",
            below ? "translate-y-3" : "-translate-y-[calc(100%+0.75rem)]",
          )}
          style={{ left, top: pill.y }}
        >
          {pill.body}
        </div>
      ) : null}
      <span aria-live="polite" className="sr-only">
        {spoken}
      </span>
    </div>
  );
}

function PillRow({ name, value }: { name?: string; value: ReactNode }) {
  return (
    <span className="flex items-baseline justify-between gap-3">
      {name ? <span className="text-pw-on-band-2 opacity-80">{name}</span> : null}
      <span className="font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function PillTime({ children }: { children: ReactNode }) {
  return <span className="text-[0.75rem] opacity-75">{children}</span>;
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
  | "emergency"
  | "flag";

function Mark({ kind }: { kind: LegendMark }) {
  return (
    <svg aria-hidden width={16} height={12} viewBox="0 0 16 12" className="shrink-0">
      {kind === "clerking" ? <circle cx={8} cy={6} r={3.5} className={INK.clerking} /> : null}
      {kind === "nursing" ? <circle cx={8} cy={6} r={3.5} className={INK.nursing} /> : null}
      {kind === "peripheral" ? (
        <circle cx={8} cy={6} r={3.5} className="fill-none stroke-current" strokeWidth={1.5} />
      ) : null}
      {kind === "core" ? (
        <rect
          x={4.5}
          y={2.5}
          width={7}
          height={7}
          rx={1.5}
          className="fill-none stroke-current"
          strokeWidth={1.5}
        />
      ) : null}
      {kind === "line" ? (
        <line
          x1={1}
          x2={15}
          y1={6}
          y2={6}
          className={INK.value}
          strokeWidth={2}
          strokeLinecap="round"
        />
      ) : null}
      {kind === "reference" ? (
        <line
          x1={1}
          x2={15}
          y1={6}
          y2={6}
          className={INK.reference}
          strokeWidth={1.5}
          strokeDasharray="3 3"
        />
      ) : null}
      {kind === "in" ? (
        <rect x={4} y={1} width={8} height={10} rx={2} className={INK.inBar} />
      ) : null}
      {kind === "out" ? (
        <rect x={4} y={1} width={8} height={10} rx={2} className={INK.outBar} />
      ) : null}
      {kind === "gap" ? (
        <circle cx={8} cy={6} r={3.5} className={INK.gap} strokeWidth={1.5} />
      ) : null}
      {kind === "band" ? (
        <rect
          x={1}
          y={1}
          width={14}
          height={10}
          rx={2}
          className={cn(INK.band, "stroke-pw-line")}
        />
      ) : null}
      {kind === "emergency" ? (
        <rect x={1} y={1} width={14} height={10} rx={2} className={INK.emergencyBand} />
      ) : null}
      {kind === "flag" ? <FlagMark cx={8} cy={6} /> : null}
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
    <ul className="text-pw-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[0.8125rem] leading-[1.35] in-data-[density=desk]:text-xs">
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
 * A graph's card (after the health-dashboard cards of the references): its icon and title, the latest value large
 * with its unit and when, then the graph, the legend in words and a note. With `table` and `views`, a switch at
 * the top right shows the same readings as a table, the source of truth.
 */
export function ChartFigure({
  title,
  icon,
  value,
  unit,
  caption,
  children,
  legend,
  note,
  table,
  views,
  plain = false,
  className,
}: {
  title: string;
  icon?: ReactNode;
  /** The latest value, large: "1", "37.6", "+538". */
  value?: ReactNode;
  unit?: ReactNode;
  /** When, and what else to know: "at 06:00 · Nursing entry". */
  caption?: ReactNode;
  children: ReactNode;
  legend?: readonly LegendItem[];
  note?: ReactNode;
  table?: ReactNode;
  /** The switch's words: { graph: "Graph", table: "Table", label: "Show as" }. */
  views?: { label: string; graph: string; table: string };
  /** No card of its own (inside another surface). */
  plain?: boolean;
  className?: string;
}) {
  const [view, setView] = useState<"graph" | "table">("graph");
  return (
    <figure
      className={cn(
        "m-0 flex min-w-0 flex-col gap-3",
        !plain && "bg-pw-surface rounded-[16px] p-4 sm:p-5",
        !plain && FORCED_EDGE,
        !plain && "border-pw-line",
        className,
      )}
    >
      <figcaption className="flex min-w-0 flex-col gap-2">
        <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="text-pw-ink-2 flex items-center gap-2 text-[0.875rem] font-semibold">
            {icon ? (
              <span
                aria-hidden
                className="bg-pw-accent-tint text-pw-accent-text inline-flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-4"
              >
                {icon}
              </span>
            ) : null}
            {title}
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
        </span>
        {value !== undefined && value !== null ? (
          <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span className="text-pw-ink text-[2rem] leading-none font-semibold tracking-[-0.02em]">
              {value}
            </span>
            {unit ? (
              <span className="text-pw-ink-2 text-[0.9375rem] font-medium">{unit}</span>
            ) : null}
            {caption ? (
              <span className="text-pw-ink-3 ml-1.5 text-[0.8125rem]">{caption}</span>
            ) : null}
          </span>
        ) : null}
      </figcaption>
      {view === "table" && table ? table : children}
      {view === "graph" && legend?.length ? <ChartLegend items={legend} /> : null}
      {note ? <p className="text-pw-ink-3 m-0 text-[0.8125rem] leading-[1.45]">{note}</p> : null}
    </figure>
  );
}

/** A graph with nothing to draw: its words, never a flat line at zero. */
export function ChartEmpty({
  title,
  text,
  icon,
}: {
  title: string;
  text: string;
  icon?: ReactNode;
}) {
  return (
    <ChartFigure title={title} icon={icon}>
      <p className="bg-pw-surface-2 text-pw-ink-2 m-0 rounded-[12px] px-4 py-8 text-center text-[0.875rem]">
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
  /** The band's words in full, for the legend. */
  label: string;
  /** What the band says inside the plot: "1–4", "≥ 7 · emergency response". */
  short?: string;
  emergency?: boolean;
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

/**
 * A value over clock time: a smooth line in the accent through the readings, a soft wash of its hue under it, a
 * clerking value an ink dot, nursing entries accent dots, the latest ringed and larger, a core temperature a
 * square. Behind it, labelled bands (NEWS2's, the emergency band the one red); across it, amber reference lines
 * with their words in a pill. Pointing at it (or the arrow keys) shows a time's value in a pill at the point.
 */
export function TimeChart({
  name,
  label,
  unit,
  points,
  now,
  span,
  references = [],
  bands = [],
  origins,
  format = (n) => String(n),
  height,
  className,
}: {
  /** The series' name, for the group: "NEWS2". */
  name: string;
  /** The graph's accessible name: the latest value and the trend in a sentence. */
  label: string;
  unit: string;
  points: readonly ChartPoint[];
  /** Now, so the clock runs to it. */
  now: string;
  /** A clock span shared with other graphs (chartSpan); else from the points to now. */
  span?: readonly [string, string];
  references?: readonly ReferenceLine[];
  bands?: readonly ChartBand[];
  /** The words for where a value came from: { clerking: "At clerking", nursing: "Nursing entry" }. */
  origins: Record<Origin, string>;
  format?: (n: number) => string;
  height?: number;
  className?: string;
}) {
  const [ref, W] = useBoxWidth();
  const washId = useId().replace(/:/g, "");
  const H = height ?? (bands.length ? 240 : 190);
  const [s0, s1] =
    span ??
    chartSpan(
      points.map((p) => p.at),
      now,
    );
  const left = 36;
  const right = W - 6;
  const T = 10;
  const B = 26;
  const x = linearScale([Date.parse(s0), Date.parse(s1)], [left + 6, right - 6]);
  const xTicks = clockTicks(new Date(s0), new Date(s1), {
    maxTicks: Math.max(3, Math.floor(W / 96)),
  });

  const values = points.map((p) => p.value);
  const refs = references.map((r) => r.value);
  const hasBands = bands.length > 0;
  const loData = Math.min(...values, ...refs, ...(hasBands ? [0] : []));
  const hiData = Math.max(...values, ...refs, ...bands.map((b) => b.hi ?? b.lo + 2));
  const pad = hasBands ? 0 : Math.max((hiData - loData) * 0.12, 0.5);
  const ticks = niceTicks(loData - pad, hiData + pad);
  const top = ticks.at(-1)!;
  const bottomV = ticks[0]!;
  const y = linearScale([bottomV, top], [H - B, T]);
  const coords = points.map((p) => [x(Date.parse(p.at)), y(p.value)] as [number, number]);

  const scrub = useScrub(points.length, (i) => coords[i]![0]);
  const hit = scrub.at === null ? null : points[scrub.at]!;
  const hitXY = scrub.at === null ? null : coords[scrub.at]!;
  const spoken = hit
    ? `${formatClock(hit.at)}: ${name} ${format(hit.value)}${unit ? ` ${unit}` : ""}. ${origins[hit.origin]}`
    : "";

  return (
    <Scrubbed
      boxRef={ref}
      name={name}
      handlers={scrub.handlers}
      spoken={spoken}
      pill={
        hit && hitXY
          ? {
              x: hitXY[0],
              y: hitXY[1],
              width: W,
              body: (
                <>
                  <PillTime>
                    {formatClock(hit.at)} · {origins[hit.origin]}
                  </PillTime>
                  <PillRow value={`${format(hit.value)}${unit ? ` ${unit}` : ""}`} />
                </>
              ),
            }
          : null
      }
    >
      <svg
        role="img"
        aria-label={label}
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className={cn("block max-w-full overflow-visible", className)}
      >
        <Wash id={washId} />
        {bands.map((b, i) => {
          const hi = Math.min(b.hi ?? top, top);
          const y0 = y(hi);
          const h = y(Math.max(b.lo, bottomV)) - y0;
          const fill = b.emergency ? INK.emergencyBand : i % 2 === 1 ? INK.band : "";
          const text = b.emergency ? INK.emergencyText : INK.bandText;
          // The emergency band always says what it is; the others say their short words where they fit.
          const words = b.emergency ? (b.short ?? b.label) : b.short;
          return (
            <g key={b.key} data-band={b.emergency ? "emergency" : "band"}>
              {fill ? (
                <rect
                  x={left}
                  y={y0}
                  width={right - left}
                  height={h}
                  rx={b.emergency ? 6 : 0}
                  className={fill}
                />
              ) : null}
              {words && (b.emergency || h >= 16) ? (
                <text
                  x={right - 8}
                  y={y0 + 13}
                  textAnchor="end"
                  className={cn(text, INK.halo)}
                  strokeWidth={b.emergency ? 0 : 3}
                >
                  {words}
                </text>
              ) : null}
            </g>
          );
        })}
        {ticks.map((t) => (
          <text key={t} x={left - 6} y={y(t) + 4} textAnchor="end" className={INK.tick}>
            {format(t)}
          </text>
        ))}
        {references.map((r) => (
          <RefLine
            key={`${r.value}${r.label}`}
            y={y(r.value)}
            left={left}
            right={right}
            label={r.label}
          />
        ))}
        {hitXY ? (
          <line
            x1={hitXY[0]}
            x2={hitXY[0]}
            y1={T}
            y2={H - B}
            className={INK.guide}
            strokeWidth={1}
          />
        ) : null}
        {!hasBands && coords.length > 1 ? (
          <path d={washPath(coords, H - B)} fill={`url(#${washId})`} />
        ) : null}
        {coords.length > 1 ? (
          <path
            d={smoothPath(coords)}
            fill="none"
            className={INK.value}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {points.map((p, i) => (
          <Dot
            key={p.at}
            cx={coords[i]![0]}
            cy={coords[i]![1]}
            origin={p.origin}
            shape={p.shape}
            big={i === points.length - 1 || i === scrub.at}
          />
        ))}
        <ClockLabels ticks={xTicks} x={x} y={H - 6} first={left} last={right} />
      </svg>
    </Scrubbed>
  );
}

// ─── VitalSparks ────────────────────────────────────────────────────────────────────────────────────

export interface SparkItem {
  key: string;
  label: string;
  unit: string;
  points: readonly ChartPoint[];
}

function SparkTile({
  item,
  span,
  origins,
  describe,
}: {
  item: SparkItem;
  span: readonly [string, string];
  origins: Record<Origin, string>;
  describe?: (item: SparkItem) => string;
}) {
  const [ref, W] = useBoxWidth(180);
  const washId = useId().replace(/:/g, "");
  const H = 44;
  const last = item.points.at(-1)!;
  const vs = item.points.map((p) => p.value);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const pad = hi === lo ? 1 : (hi - lo) * 0.2;
  const x = linearScale([Date.parse(span[0]), Date.parse(span[1])], [4, W - 4]);
  const y = linearScale([lo - pad, hi + pad], [H - 4, 6]);
  const coords = item.points.map((p) => [x(Date.parse(p.at)), y(p.value)] as [number, number]);
  const scrub = useScrub(item.points.length, (i) => coords[i]![0]);
  const hit = scrub.at === null ? null : item.points[scrub.at]!;
  const hitXY = scrub.at === null ? null : coords[scrub.at]!;
  return (
    <li
      className="bg-pw-surface-2 flex min-w-0 flex-col gap-1 rounded-[12px] px-3 pt-2.5 pb-2"
      data-strip={item.key}
    >
      <span className="text-pw-ink-2 text-[0.8125rem] font-medium">{item.label}</span>
      <span className="flex items-baseline gap-1">
        <span className="text-pw-ink text-[1.375rem] leading-none font-semibold">{last.value}</span>
        <span className="text-pw-ink-2 text-[0.8125rem]">{item.unit}</span>
        <span className="text-pw-ink-3 ml-auto font-mono text-[0.75rem] tabular-nums">
          {formatClock(last.at)}
        </span>
      </span>
      <Scrubbed
        boxRef={ref}
        name={item.label}
        handlers={scrub.handlers}
        spoken={
          hit
            ? `${formatClock(hit.at)}: ${item.label} ${hit.value} ${item.unit}. ${origins[hit.origin]}`
            : ""
        }
        pill={
          hit && hitXY
            ? {
                x: hitXY[0],
                y: hitXY[1],
                width: W,
                body: (
                  <>
                    <PillTime>{formatClock(hit.at)}</PillTime>
                    <PillRow value={`${hit.value} ${item.unit}`} />
                  </>
                ),
              }
            : null
        }
      >
        <svg
          role="img"
          aria-label={describe ? describe(item) : `${item.label}: ${last.value} ${item.unit}`}
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          className="block max-w-full overflow-visible"
        >
          <Wash id={washId} />
          {coords.length > 1 ? <path d={washPath(coords, H)} fill={`url(#${washId})`} /> : null}
          {coords.length > 1 ? (
            <path
              d={smoothPath(coords)}
              fill="none"
              className={INK.value}
              strokeWidth={1.75}
              strokeLinecap="round"
            />
          ) : null}
          {item.points.map((p, i) => {
            const big = i === item.points.length - 1 || i === scrub.at;
            return (
              <circle
                key={p.at}
                cx={coords[i]![0]}
                cy={coords[i]![1]}
                r={big ? 3.5 : 2}
                strokeWidth={big ? 2 : 0}
                className={cn(p.origin === "clerking" ? INK.clerking : INK.nursing, INK.ring)}
              />
            );
          })}
        </svg>
      </Scrubbed>
    </li>
  );
}

/**
 * Each vital sign small, on one clock (after the vitals tiles of the references): a tile each with its name, the
 * latest value large and when, and a spark line over the same span as the graph above, so the set reads together.
 * `letters` adds a tile for a value that is a letter (consciousness, ACVPU).
 */
export function VitalSparks({
  label,
  items,
  span,
  origins,
  letters,
  describe,
}: {
  /** The list's name: "Each vital sign". */
  label: string;
  items: readonly SparkItem[];
  span: readonly [string, string];
  origins: Record<Origin, string>;
  letters?: { label: string; items: readonly { at: string; text: string; origin: Origin }[] };
  /** Each spark line's accessible sentence. */
  describe?: (item: SparkItem) => string;
}) {
  const live = items.filter((i) => i.points.length > 0);
  const lastLetter = letters?.items.at(-1);
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2 p-0"
    >
      {live.map((i) => (
        <SparkTile key={i.key} item={i} span={span} origins={origins} describe={describe} />
      ))}
      {letters && lastLetter ? (
        <li
          className="bg-pw-surface-2 flex min-w-0 flex-col gap-1 rounded-[12px] px-3 pt-2.5 pb-2"
          data-letters=""
        >
          <span className="text-pw-ink-2 text-[0.8125rem] font-medium">{letters.label}</span>
          <span className="flex items-baseline gap-1">
            <span className="text-pw-ink text-[1.375rem] leading-none font-semibold">
              {lastLetter.text}
            </span>
            <span className="text-pw-ink-3 ml-auto font-mono text-[0.75rem] tabular-nums">
              {formatClock(lastLetter.at)}
            </span>
          </span>
          <span className="flex min-h-[2.75rem] flex-wrap content-end items-end gap-1">
            {letters.items.map((l) => (
              <span
                key={l.at}
                title={`${formatClock(l.at)} · ${origins[l.origin]}`}
                className={cn(
                  "inline-flex size-6 items-center justify-center rounded-full font-mono text-[0.6875rem] font-semibold",
                  l.origin === "clerking"
                    ? "bg-pw-ink text-pw-surface"
                    : "bg-pw-accent-tint text-pw-accent-text",
                )}
              >
                {l.text}
              </span>
            ))}
          </span>
        </li>
      ) : null}
    </ul>
  );
}

// ─── Hourly graphs: fluid in and out, urine ─────────────────────────────────────────────────────────

function useHours(body: FluidBalanceBody, W: number, left: number) {
  const rows = body.hours;
  const step = body.stepHours * HOUR;
  const start = Date.parse(rows[0]?.start ?? new Date(0).toISOString());
  const end = Date.parse(rows.at(-1)?.start ?? new Date(0).toISOString()) + step;
  const right = W - 6;
  const slot = (right - left) / Math.max(1, rows.length);
  return {
    rows,
    step,
    right,
    slot,
    center: (i: number) => left + (i + 0.5) * slot,
    xTime: (t: number) => left + ((t - start) / (end - start || 1)) * (right - left),
    barW: Math.max(4, Math.min(16, slot * 0.42)),
    ticks: clockTicks(new Date(start), new Date(end), {
      maxTicks: Math.max(3, Math.floor(W / 96)),
    }),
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
 * below it, each with its data end rounded, and the running balance as a smooth line across both. An hour with no
 * entry breaks the line and shows a hollow ring: blank is not zero. The hour under way is blank, without a ring.
 */
export function FluidChart({
  body,
  label,
  words,
  height = 230,
}: {
  body: FluidBalanceBody;
  label: string;
  words: FluidWords;
  height?: number;
}) {
  const [ref, W] = useBoxWidth();
  const left = 48;
  const T = 12;
  const B = 26;
  const g = useHours(body, W, left);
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
  const lastPoint = segments.at(-1)?.at(-1);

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
  const pillY = row
    ? Math.min(
        row.totalIn ? y(row.totalIn) : zero,
        row.running !== null ? y(row.running) : zero,
        zero,
      )
    : 0;
  return (
    <Scrubbed
      boxRef={ref}
      name={words.name}
      handlers={scrub.handlers}
      spoken={row ? `${span}: ${readout.map((l) => `${l.name} ${l.value}`).join(", ")}` : ""}
      pill={
        row && scrub.at !== null
          ? {
              x: g.center(scrub.at),
              y: pillY,
              width: W,
              body: (
                <>
                  <PillTime>{span}</PillTime>
                  {readout.map((l) => (
                    <PillRow key={l.name} name={l.name} value={l.value} />
                  ))}
                </>
              ),
            }
          : null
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
            x={g.center(scrub.at) - g.slot / 2 + 2}
            y={T}
            width={g.slot - 4}
            height={height - B - T}
            rx={8}
            className={INK.hover}
          />
        ) : null}
        {ticks.map((t) => (
          <text key={t} x={left - 8} y={y(t) + 4} textAnchor="end" className={INK.tick}>
            {signedMlText(t)}
          </text>
        ))}
        {g.rows.map((r, i) => {
          const bx = g.center(i) - g.barW / 2;
          return (
            <g key={r.start}>
              {r.totalIn ? (
                <path d={barPath(bx, g.barW, zero - 1, y(r.totalIn), true)} className={INK.inBar} />
              ) : null}
              {r.totalOut ? (
                <path
                  d={barPath(bx, g.barW, zero + 1, y(-r.totalOut), false)}
                  className={INK.outBar}
                />
              ) : null}
            </g>
          );
        })}
        <line x1={left} x2={g.right} y1={zero} y2={zero} className={INK.zero} strokeWidth={1} />
        {segments.map((s) => (
          <g key={s[0]!.join()}>
            {s.length > 1 ? (
              <path
                d={smoothPath(s)}
                fill="none"
                className={INK.value}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {s.map((p) => (
              <circle
                key={p[0]}
                cx={p[0]}
                cy={p[1]}
                r={p === lastPoint ? 5 : 3}
                strokeWidth={2}
                className={cn(INK.nursing, INK.ring)}
              />
            ))}
          </g>
        ))}
        {rings.map((r) => (
          <circle
            key={r.cx}
            cx={r.cx}
            cy={r.cy}
            r={4.5}
            className={INK.gap}
            strokeWidth={1.75}
            data-gap=""
          />
        ))}
        <ClockLabels ticks={g.ticks} x={g.xTime} y={height - 6} first={left} last={g.right} />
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
  /** The same in full, for the pill: "Not measured". */
  notMeasured: string;
  /** For an hour with no urine entry: "Not recorded". */
  notRecorded: string;
  /** The reference line's pill: "29 mL/h · to verify". Its source goes in the legend. */
  reference?: string;
  /** Said in the pill of a flagged hour: "Below the reference". With UrineChart's `flag`. */
  flagged?: string;
}

/**
 * Urine output per hour (§3, graph 2): thin grey bars with rounded tops against the dashed amber line at
 * 0.5 mL/kg/h × the vitals weight, its value in a pill. Hours below the line are drawn like any other: nothing is
 * flagged. Without a weight there is no line. An hour not measured says NM, never an empty bar.
 */
export function UrineChart({
  body,
  label,
  words,
  flag,
  height = 190,
}: {
  body: FluidBalanceBody;
  label: string;
  words: UrineWords;
  /**
   * Which hours the caller flags (a signed rule's, or the owner's draft): an amber bar with a mark above it and
   * the words in its pill. Without it nothing is flagged, as the plan's rule asks.
   */
  flag?: (row: FluidHourRow) => boolean;
  height?: number;
}) {
  const [ref, W] = useBoxWidth();
  const left = 40;
  const T = 14;
  const B = 26;
  const g = useHours(body, W, left);
  const perHour = (ml: number) => ml / body.stepHours;
  const refLine = body.urineReference;
  const vals = g.rows.flatMap((r) => (r.urineOut === null ? [] : [perHour(r.urineOut)]));
  const ticks = niceTicks(0, Math.max(1, ...vals, refLine?.mlPerHour ?? 0));
  const y = linearScale([ticks[0]!, ticks.at(-1)!], [height - B, T]);
  const base = y(0);
  const scrub = useScrub(g.rows.length, g.center);
  const row = scrub.at === null ? null : g.rows[scrub.at]!;
  const flagged = (h: FluidHourRow) => Boolean(flag && h.urineOut !== null && flag(h));
  const value = row
    ? row.urineOut !== null
      ? `${mlText(perHour(row.urineOut))} ${words.unit}${flagged(row) && words.flagged ? ` · ${words.flagged}` : ""}`
      : row.urineNotMeasured
        ? words.notMeasured
        : words.notRecorded
    : "";
  const span = row ? formatHourSpan(row.start, body.stepHours) : "";
  return (
    <Scrubbed
      boxRef={ref}
      name={words.name}
      handlers={scrub.handlers}
      spoken={row ? `${span}: ${value}` : ""}
      pill={
        row && scrub.at !== null
          ? {
              x: g.center(scrub.at),
              y: row.urineOut !== null ? y(perHour(row.urineOut)) : base - 16,
              width: W,
              body: (
                <>
                  <PillTime>{span}</PillTime>
                  <PillRow value={value} />
                </>
              ),
            }
          : null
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
            x={g.center(scrub.at) - g.slot / 2 + 2}
            y={T}
            width={g.slot - 4}
            height={base - T}
            rx={8}
            className={INK.hover}
          />
        ) : null}
        {ticks.map((t) => (
          <text key={t} x={left - 8} y={y(t) + 4} textAnchor="end" className={INK.tick}>
            {mlText(t)}
          </text>
        ))}
        {g.rows.map((r, i) =>
          r.urineOut !== null ? (
            <g key={r.start} data-flagged={flagged(r) ? "" : undefined}>
              <path
                d={barPath(g.center(i) - g.barW / 2, g.barW, base, y(perHour(r.urineOut)), true)}
                className={flagged(r) ? INK.flagBar : INK.outBar}
              />
              {flagged(r) ? <FlagMark cx={g.center(i)} cy={y(perHour(r.urineOut)) - 10} /> : null}
            </g>
          ) : r.urineNotMeasured ? (
            <text
              key={r.start}
              x={g.center(i)}
              y={base - 6}
              textAnchor="middle"
              className={cn(INK.tick, "fill-pw-ink-2 font-semibold")}
              data-not-measured=""
            >
              {words.notMeasuredShort}
            </text>
          ) : null,
        )}
        <line x1={left} x2={g.right} y1={base} y2={base} className={INK.zero} strokeWidth={1} />
        {refLine ? (
          <RefLine
            y={y(refLine.mlPerHour)}
            left={left}
            right={g.right}
            label={words.reference ?? refLine.label}
          />
        ) : null}
        <ClockLabels ticks={g.ticks} x={g.xTime} y={height - 6} first={left} last={g.right} />
      </svg>
    </Scrubbed>
  );
}

// ─── InfusionCard ───────────────────────────────────────────────────────────────────────────────────

/**
 * What is running, at the head of the fluid chart (after the infusion and IV-bag cards of the references): the
 * fluid and its purpose, the rate large with the drip under it, how much of the bag the chart has recorded as a
 * thin bar, then the facts the chart reads by (the weight, how urine is measured). Every word and number comes
 * from the caller; the bar shows recorded entries only and judges nothing.
 */
export function InfusionCard({
  icon,
  name,
  detail,
  rate,
  progress,
  facts = [],
}: {
  icon?: ReactNode;
  /** "Ringer's lactate 1000 mL over 8 h" */
  name: string;
  /** "Maintenance" */
  detail?: ReactNode;
  /** { value: "125", unit: "mL/h", sub: "42 drops/min on a 20-drop set" } */
  rate?: { value: string; unit: string; sub?: ReactNode } | null;
  /** { done: 750, total: 1000, label: "750 of 1,000 mL recorded" } */
  progress?: { done: number; total: number; label: string } | null;
  /** The facts under it: [{ label: "Weight", value: "58 kg · 23:10 · clerking" }, …]. */
  facts?: readonly { label: string; value: ReactNode }[];
}) {
  const share =
    progress && progress.total > 0 ? Math.min(1, Math.max(0, progress.done / progress.total)) : 0;
  return (
    <section
      className={cn(
        "bg-pw-surface @container/inf flex min-w-0 flex-col gap-3 rounded-[16px] p-4",
        FORCED_EDGE,
        "border-pw-line",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-[16rem] items-start gap-3">
          {icon ? (
            <span
              aria-hidden
              className="bg-pw-accent-tint text-pw-accent-text inline-flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5"
            >
              {icon}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-pw-ink text-[1rem] leading-[1.3] font-semibold">{name}</span>
            {detail ? <span className="text-pw-ink-2 text-[0.875rem]">{detail}</span> : null}
          </span>
        </div>
        {rate ? (
          <span className="flex flex-col items-start gap-0.5 @[28rem]/inf:items-end">
            <span className="flex items-baseline gap-1">
              <span className="text-pw-ink text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">
                {rate.value}
              </span>
              <span className="text-pw-ink-2 text-[0.875rem] font-medium">{rate.unit}</span>
            </span>
            {rate.sub ? <span className="text-pw-ink-3 text-[0.8125rem]">{rate.sub}</span> : null}
          </span>
        ) : null}
      </div>
      {progress ? (
        <div className="flex flex-col gap-1.5">
          <span
            role="img"
            aria-label={progress.label}
            className="bg-pw-surface-3 block h-2 overflow-hidden rounded-full"
          >
            <span
              className="bg-pw-accent block h-full rounded-full"
              style={{ width: `${share * 100}%` }}
            />
          </span>
          <span aria-hidden className="text-pw-ink-2 text-[0.8125rem] tabular-nums">
            {progress.label}
          </span>
        </div>
      ) : null}
      {facts.length ? (
        <dl className="border-pw-line m-0 flex flex-wrap gap-x-6 gap-y-2 border-t pt-3">
          {facts.map((f) => (
            <div key={f.label} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-pw-ink-3 text-[0.75rem] font-semibold">{f.label}</dt>
              <dd className="text-pw-ink m-0 text-[0.875rem]">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

// ─── FluidTable ─────────────────────────────────────────────────────────────────────────────────────

export interface FluidTableWords {
  /** For a screen reader: "Fluid balance, hourly, in mL. A dash means not recorded." */
  caption: string;
  hour: string;
  /** The two groups, as on the paper chart: "Intake", "Output". */
  intake: string;
  output: string;
  /** The head of an IV line's column, with its plan: "IV: Ringer's lactate", "Plan 125 mL/h · 42 drops/min". */
  ivHead: (line: FluidIvLine) => { label: string; plan?: string | null };
  oral: string;
  urine: string;
  other: string;
  /** The hour's totals and the balance: "Total in", "Total out", "Running balance". */
  totalIn: string;
  totalOut: string;
  running: string;
  /** The day's balance in the strip above: "Net balance". */
  net: string;
  /** "mL" */
  unit: string;
  notMeasured: string;
  notRecorded: string;
  noEntry: string;
  underway: string;
  /** After the hour under way: "now". */
  now: string;
  /** The foot row: "24-hour total". */
  total: string;
  /** The head of the initials column: "Sign". With FluidTable's `initials`. */
  sign?: string;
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
 * The fills of the fluid chart, after the paper intake-and-output chart: intake in a tint of the accent, output in
 * grey, the day's balance on the navy band. They mark which side a column is on, never whether a value is good:
 * nothing is flagged, every number is written, and a blank hour is hatched and says so.
 */
const FLUID_FILL = {
  inHead: "bg-pw-accent-tint text-pw-accent-text",
  inCell: "bg-pw-accent-tint/45",
  inTotal: "bg-pw-accent-tint",
  outHead: "bg-pw-surface-3 text-pw-ink",
  outCell: "bg-pw-surface-2",
  outTotal: "bg-pw-surface-3",
  balance: "bg-pw-band text-pw-on-band",
  gap: "bg-pw-surface-2 bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--color-pw-line)_6px_7px)]",
} as const;

/**
 * The fluid balance chart (§3), the source of truth the graphs draw from, laid out like the ward's paper
 * intake-and-output chart: the day's totals in a strip above (in, out, the net balance), then an hour a row with
 * Intake (IV per fluid with its plan, oral, the hour's total in) and Output (urine or "Not measured", other, the
 * hour's total out) under their group heads, the running balance, and optionally the initials of whoever recorded
 * the hour. A blank cell is a dash read as "not recorded", never 0; an hour with no entry is one hatched band with
 * the graph's hollow ring and its words; the hour under way says so. The foot sums each column's recorded entries.
 */
export function FluidTable({
  body,
  words,
  initials,
  urineFlag,
}: {
  body: FluidBalanceBody;
  words: FluidTableWords;
  /** The initials of whoever recorded the hour, from the caller (the record's recorded_by, via the roster). */
  initials?: (row: FluidHourRow) => string | null | undefined;
  /**
   * The words for an hour whose urine the caller flags ("Below 29 mL/h"), or null: the cell fills amber with a
   * mark and says them. Without it nothing is flagged, as the plan's rule asks.
   */
  urineFlag?: (row: FluidHourRow) => string | null | undefined;
}) {
  const { ivLines, hours, summary } = body;
  const flagOf = (h: FluidHourRow) =>
    urineFlag && h.urineOut !== null ? urineFlag(h) || null : null;
  const anyFlag = hours.some((h) => flagOf(h));
  const sign = Boolean(initials && words.sign);
  const ml = (v: number | null) => (v === null ? <Blank words={words.notRecorded} /> : mlText(v));
  const urine = (h: FluidHourRow) =>
    h.urineOut !== null ? (
      flagOf(h) ? (
        <span className="inline-flex items-center gap-1 font-semibold" data-flagged="">
          <TriangleAlertIcon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.2} />
          {mlText(h.urineOut)}
          <span className="sr-only">{flagOf(h)}</span>
        </span>
      ) : (
        mlText(h.urineOut)
      )
    ) : h.urineNotMeasured ? (
      <span
        className={cn(
          "border-pw-line-strong text-pw-ink inline-block rounded-full border border-dashed px-2 font-sans text-[0.75rem] font-semibold",
          ONE_LINE,
        )}
      >
        {words.notMeasured}
      </span>
    ) : (
      <Blank words={words.notRecorded} />
    );
  const sum = (pick: (h: FluidHourRow) => number | null) => {
    const vs = hours.map(pick).filter((v): v is number => v !== null);
    return vs.length ? mlText(vs.reduce((a, b) => a + b, 0)) : <Blank words={words.notRecorded} />;
  };
  const inCols = ivLines.length + 2;
  const TDN = TD.replace("px-3", "px-2.5");
  const outCols = 3;
  const SUB = "px-2.5 py-1.5 text-right align-bottom text-[0.75rem] font-semibold";
  const scale = Math.max(summary.totalIn, summary.totalOut, 1);
  const sides = [
    { label: words.totalIn, value: summary.totalIn, fill: "bg-pw-accent" },
    { label: words.totalOut, value: summary.totalOut, fill: "bg-pw-line-strong" },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {/* The day's balance: the net large, and in against out as two bars on one scale, the graph's colours. */}
      <div
        className={cn(
          "bg-pw-surface-2 grid min-w-0 items-center gap-x-6 gap-y-3 rounded-[12px] px-4 py-3 sm:grid-cols-[auto_1fr]",
          FORCED_EDGE,
        )}
      >
        <div className="flex flex-col gap-0.5">
          <span className="text-pw-ink-2 text-[0.8125rem] font-medium">{words.net}</span>
          <span className="flex items-baseline gap-1">
            <span className="text-pw-ink text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">
              {signedMlText(summary.net)}
            </span>
            <span className="text-pw-ink-2 text-[0.875rem]">{words.unit}</span>
          </span>
        </div>
        <dl className="m-0 grid min-w-0 grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2">
          {sides.map((x) => (
            <div key={x.label} className="contents">
              <dt className="text-pw-ink-2 text-[0.8125rem]">{x.label}</dt>
              <span
                aria-hidden
                className="bg-pw-surface-3 block h-2.5 min-w-12 overflow-hidden rounded-full"
              >
                <span
                  className={cn("block h-full rounded-full", x.fill)}
                  style={{ width: `${(x.value / scale) * 100}%` }}
                />
              </span>
              <dd className="text-pw-ink m-0 text-right font-mono text-[0.875rem] font-semibold tabular-nums">
                {mlText(x.value)} {words.unit}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="border-pw-line bg-pw-surface relative max-w-full overflow-x-auto rounded-[12px] border">
        <table className="w-full border-collapse text-[0.875rem] in-data-[density=desk]:text-[0.8125rem]">
          <caption className="sr-only">{words.caption}</caption>
          <thead>
            <tr>
              <th
                scope="col"
                rowSpan={2}
                className={cn(
                  TH,
                  "bg-pw-surface-2 border-pw-line sticky left-0 z-[1] min-w-[6.5rem] border-r",
                )}
              >
                {words.hour}
              </th>
              <th
                scope="colgroup"
                colSpan={inCols}
                className={cn(
                  TH,
                  FLUID_FILL.inHead,
                  "border-pw-surface border-b-2 py-1.5 text-center",
                )}
              >
                {words.intake}
              </th>
              <th
                scope="colgroup"
                colSpan={outCols}
                className={cn(
                  TH,
                  FLUID_FILL.outHead,
                  "border-pw-surface border-b-2 border-l-2 py-1.5 text-center",
                )}
              >
                {words.output}
              </th>
              <th
                scope="col"
                rowSpan={2}
                className={cn(
                  TH,
                  FLUID_FILL.balance,
                  "border-pw-surface min-w-[5.5rem] border-l-2 text-right",
                )}
              >
                {words.running}
              </th>
              {sign ? (
                <th scope="col" rowSpan={2} className={cn(TH, "bg-pw-surface-2 text-center")}>
                  {words.sign}
                </th>
              ) : null}
            </tr>
            <tr>
              {ivLines.map((l) => {
                const head = words.ivHead(l);
                return (
                  <th
                    key={l.key}
                    scope="col"
                    className={cn(SUB, FLUID_FILL.inHead, "min-w-[7.5rem]")}
                  >
                    <span className="block">{head.label}</span>
                    {head.plan ? (
                      <span className="block font-mono font-normal opacity-80">{head.plan}</span>
                    ) : null}
                  </th>
                );
              })}
              <th scope="col" className={cn(SUB, FLUID_FILL.inHead, "min-w-[4rem]")}>
                {words.oral}
              </th>
              <th scope="col" className={cn(SUB, FLUID_FILL.inHead, "min-w-[4.5rem]")}>
                {words.totalIn}
              </th>
              <th
                scope="col"
                className={cn(SUB, FLUID_FILL.outHead, "border-pw-surface min-w-[5rem] border-l-2")}
              >
                {words.urine}
              </th>
              <th scope="col" className={cn(SUB, FLUID_FILL.outHead, "min-w-[4rem]")}>
                {words.other}
              </th>
              <th scope="col" className={cn(SUB, FLUID_FILL.outHead, "min-w-[4.5rem]")}>
                {words.totalOut}
              </th>
            </tr>
          </thead>
          <tbody>
            {hours.map((h) => {
              const blank = h.gap;
              const by = sign ? initials?.(h) : null;
              return (
                <tr key={h.start} data-gap={h.gap && !h.inProgress ? "" : undefined}>
                  <th
                    scope="row"
                    className="border-pw-line text-pw-ink-2 bg-pw-surface sticky left-0 z-[1] border-t border-r px-3 py-2 text-left font-mono font-normal tabular-nums"
                  >
                    {formatHourSpan(h.start, body.stepHours)}
                    {h.inProgress ? (
                      <span className="text-pw-ink-3 font-sans"> ({words.now})</span>
                    ) : null}
                  </th>
                  {blank ? (
                    <td
                      colSpan={inCols + outCols}
                      className={cn(
                        "border-pw-line text-pw-ink-2 border-t px-3 py-2 text-center text-[0.8125rem]",
                        h.inProgress
                          ? "border-pw-line-strong border border-dashed"
                          : FLUID_FILL.gap,
                      )}
                    >
                      <span
                        className={cn(
                          "bg-pw-surface inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5",
                          ONE_LINE,
                        )}
                      >
                        {h.inProgress ? null : (
                          <svg aria-hidden width={10} height={10} viewBox="0 0 10 10">
                            <circle cx={5} cy={5} r={3.5} className={INK.gap} strokeWidth={1.5} />
                          </svg>
                        )}
                        {h.inProgress ? words.underway : words.noEntry}
                      </span>
                    </td>
                  ) : (
                    <>
                      {ivLines.map((l) => (
                        <td key={l.key} className={cn(TDN, FLUID_FILL.inCell)}>
                          {ml(h.ivIn[l.key] ?? null)}
                        </td>
                      ))}
                      <td className={cn(TDN, FLUID_FILL.inCell)}>{ml(h.oralIn)}</td>
                      <td className={cn(TDN, FLUID_FILL.inTotal, "text-pw-ink font-semibold")}>
                        {ml(h.totalIn)}
                      </td>
                      <td
                        className={cn(
                          TDN,
                          flagOf(h) ? FLAG_CELL : FLUID_FILL.outCell,
                          "border-l-pw-surface border-l-2",
                        )}
                      >
                        {urine(h)}
                      </td>
                      <td className={cn(TDN, FLUID_FILL.outCell)}>{ml(h.otherOut)}</td>
                      <td className={cn(TDN, FLUID_FILL.outTotal, "text-pw-ink font-semibold")}>
                        {ml(h.totalOut)}
                      </td>
                    </>
                  )}
                  <td
                    className={cn(TDN, "text-pw-ink border-l-pw-surface border-l-2 font-semibold")}
                  >
                    {h.running !== null ? (
                      signedMlText(h.running)
                    ) : (
                      <Blank words={h.inProgress ? words.underway : words.noEntry} />
                    )}
                  </td>
                  {sign ? (
                    <td className="border-pw-line border-t px-2 py-2 text-center">
                      {by ? (
                        <span
                          data-initials=""
                          className={cn(
                            "bg-pw-surface-3 text-pw-ink inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 font-mono text-[0.6875rem] font-semibold",
                            ONE_LINE,
                          )}
                        >
                          {by}
                        </span>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th
                scope="row"
                className={cn(
                  TH,
                  "bg-pw-surface-2 border-pw-line sticky left-0 z-[1] border-t-2 border-r align-middle",
                )}
              >
                {words.total}
              </th>
              {ivLines.map((l) => (
                <td key={l.key} className={cn(TDN, FLUID_FILL.inTotal, "border-t-2")}>
                  {sum((h) => h.ivIn[l.key] ?? null)}
                </td>
              ))}
              <td className={cn(TDN, FLUID_FILL.inTotal, "border-t-2")}>{sum((h) => h.oralIn)}</td>
              <td className={cn(TDN, FLUID_FILL.inTotal, "text-pw-ink border-t-2")}>
                {mlText(summary.totalIn)}
              </td>
              <td
                className={cn(
                  TDN,
                  FLUID_FILL.outTotal,
                  "border-l-pw-surface border-t-2 border-l-2",
                )}
              >
                {sum((h) => h.urineOut)}
              </td>
              <td className={cn(TDN, FLUID_FILL.outTotal, "border-t-2")}>
                {sum((h) => h.otherOut)}
              </td>
              <td className={cn(TDN, FLUID_FILL.outTotal, "text-pw-ink border-t-2")}>
                {mlText(summary.totalOut)}
              </td>
              <td
                className={cn(TDN, FLUID_FILL.balance, "border-l-pw-surface border-t-2 border-l-2")}
              >
                {signedMlText(summary.net)}
              </td>
              {sign ? <td className="border-pw-line border-t-2" /> : null}
            </tr>
            {words.below ? (
              <tr>
                <th
                  scope="row"
                  className={cn(
                    TH,
                    "bg-pw-surface-2 border-pw-line sticky left-0 z-[1] border-t border-r",
                  )}
                >
                  {words.below.label}
                </th>
                <td
                  colSpan={inCols + outCols + 1 + (sign ? 1 : 0)}
                  className={cn(
                    TDN,
                    anyFlag ? FLAG_CELL : "bg-pw-surface-2",
                    "text-left font-sans",
                  )}
                >
                  {anyFlag ? (
                    <TriangleAlertIcon
                      aria-hidden
                      className="mr-1.5 inline size-3.5 align-[-0.125em]"
                      strokeWidth={2.2}
                    />
                  ) : null}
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
/**
 * The fills of the treatment chart. A MAR state is workflow, so it wears cool fills and never red, amber or green,
 * and every cell says its words: the fill only helps the eye find what was given and what is still due.
 */
const MAR_FILL: Record<MarCellState, string> = {
  given: "bg-pw-accent text-pw-on-accent",
  running: "bg-pw-accent-soft text-pw-on-accent",
  due: "bg-pw-surface text-pw-ink-2 border border-dashed border-pw-line-strong",
  delayed: "bg-pw-info-tint text-pw-info-text",
  omitted:
    "bg-pw-surface-3 text-pw-ink-2 bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--color-pw-line)_6px_7px)]",
  awaiting_cosign: "bg-pw-band text-pw-on-band",
};
const MAR_ORDER: MarCellState[] = [
  "given",
  "running",
  "due",
  "delayed",
  "omitted",
  "awaiting_cosign",
];

export interface MarWords {
  caption: string;
  /** The head of the medicines column: "Medicine". */
  prescription: string;
  /** The heading over the list a phone shows: "Due times". */
  times: string;
  /** A row with nothing due today: "Nothing due in this chart day". */
  nothingDue: string;
  /** The key under the chart, a word per fill: { given: "Given", due: "Due", … }. */
  key?: { label: string; states: Record<MarCellState, string> };
  /** Spoken before the initials, for a screen reader: "Given by". */
  by?: string;
}

/**
 * Who gave a dose and who co-signed it, as initials, for the box's signature corner: the caller fills them from
 * the record (administered_by_user_id, cosigned_by_user_id) through the staff roster. None for a dose not given.
 */
export type MarInitials = (
  row: MarBody["rows"][number],
  cell: MarCell,
) => { by: string; cosign?: string | null } | null | undefined;

type MarCell = MarBody["rows"][number]["cells"][number];

/** One dose on the chart: a filled box with its time, its words and a second line. */
function MarBox({
  c,
  day,
  who,
  byWord,
  className,
}: {
  c: MarCell;
  day?: string;
  who?: { by: string; cosign?: string | null } | null;
  byWord?: string;
  className?: string;
}) {
  return (
    <span
      data-state={c.state}
      className={cn(
        "flex min-h-11 flex-col justify-center gap-0.5 rounded-[8px] px-2 py-1.5 text-left leading-[1.25]",
        FORCED_EDGE,
        MAR_FILL[c.state],
        className,
      )}
    >
      <span
        className={cn(
          "flex items-start gap-1.5",
          // A running fluid is one long bar: its initials stay beside its time, not at the far end.
          c.state === "running" ? "justify-start" : "justify-between",
        )}
      >
        <span className="font-mono text-[0.75rem] tabular-nums opacity-80">
          {day ? <span className="font-sans">{day} </span> : null}
          {formatClock(c.at)}
        </span>
        {who?.by ? (
          // The signature corner: initials as the nurse writes them in the box on the paper chart.
          <span className="flex shrink-0 gap-0.5" data-initials="">
            {[who.by, who.cosign].filter(Boolean).map((x, i) => (
              <span
                key={i}
                className={cn(
                  "bg-pw-surface text-pw-ink inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[0.6875rem] font-semibold",
                  ONE_LINE,
                  i === 1 && "ring-pw-ink-3 ring-1",
                )}
              >
                {x}
              </span>
            ))}
            {byWord ? (
              <span className="sr-only">
                {byWord} {[who.by, who.cosign].filter(Boolean).join(", ")}
              </span>
            ) : null}
          </span>
        ) : null}
      </span>
      <span className="text-[0.8125rem] font-semibold">{c.word}</span>
      {c.detail ? <span className="text-[0.75rem] opacity-80">{c.detail}</span> : null}
    </span>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: CHART_TIME_ZONE,
});

/** The start of the clock hour a time falls in (the chart's time zone keeps whole-hour offsets). */
function hourOf(at: string) {
  const t = Date.parse(at);
  const mm = Number(formatClock(at).split(":")[1]);
  return Math.floor(t / 60000) * 60000 - mm * 60000;
}

/**
 * The treatment chart, the medicine administration record (§2), drawn like the ward's paper chart: a row per
 * prescription with its name, route and frequency at the left, the clock hours that have a dose across the top
 * under their day, and each dose a filled box with its time and words (Given 23:55, Due, Delayed, Omitted
 * (reason), Awaiting co-sign). A fluid that is running is one bar from where it started to the right edge. The
 * fills are cool and every box says its words; the key names each fill. Under 40rem of room each row lists its
 * doses instead. No dose is drawn that the payload lacks.
 */
export function MarGrid({
  body,
  words,
  initials,
}: {
  body: MarBody;
  words: MarWords;
  /** The initials of whoever gave each dose (and co-signed it), from the caller. */
  initials?: MarInitials;
}) {
  const cells = body.rows.flatMap((r) => r.cells);
  const cols = [...new Set(cells.map((c) => hourOf(c.at)))].sort((a, b) => a - b);
  const days: { label: string; span: number }[] = [];
  for (const h of cols) {
    const label = DAY.format(new Date(h));
    if (days.at(-1)?.label === label) days.at(-1)!.span++;
    else days.push({ label, span: 1 });
  }
  const firstOfDay = new Set(
    cols.filter((h, i) => i > 0 && DAY.format(new Date(h)) !== DAY.format(new Date(cols[i - 1]!))),
  );
  // On a phone the boxes lose their day heading, so a dose on another day than the chart's first says its day.
  const firstDay = cols.length ? DAY.format(new Date(cols[0]!)) : "";
  const edge = (h: number) => (firstOfDay.has(h) ? "border-l-2 border-l-pw-line-strong" : "");
  const STICKY = "bg-pw-surface sticky left-0 z-[1]";
  return (
    <div className="@container/mar flex min-w-0 flex-col gap-3">
      <div className="border-pw-line bg-pw-surface relative max-w-full overflow-x-auto rounded-[12px] border @max-[40rem]/mar:hidden">
        <table className="w-full border-collapse text-[0.875rem]">
          <caption className="sr-only">{words.caption}</caption>
          <thead>
            <tr className="bg-pw-surface-2">
              <th
                scope="col"
                rowSpan={2}
                className={cn(TH, STICKY, "bg-pw-surface-2 border-pw-line min-w-[11rem] border-r")}
              >
                {words.prescription}
              </th>
              {days.map((d, i) => (
                <th
                  key={d.label}
                  scope="colgroup"
                  colSpan={d.span}
                  className={cn(
                    TH,
                    "border-pw-line border-b text-center",
                    i > 0 && "border-l-pw-line-strong border-l-2",
                  )}
                >
                  {d.label}
                </th>
              ))}
            </tr>
            <tr className="bg-pw-surface-2">
              {cols.map((h) => (
                <th
                  key={h}
                  scope="col"
                  className={cn(
                    TH,
                    "min-w-[6.5rem] pt-1 font-mono font-normal tabular-nums",
                    edge(h),
                  )}
                >
                  {formatClock(new Date(h))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.rows.map((r) => {
              const run = r.cells.find((c) => c.state === "running");
              const from = run ? cols.indexOf(hourOf(run.at)) : -1;
              return (
                <tr key={r.prescriptionId} className="align-top">
                  <th
                    scope="row"
                    className={cn(
                      STICKY,
                      "border-pw-line border-t border-r px-3 py-2.5 text-left font-normal",
                    )}
                  >
                    <span className="text-pw-ink block font-semibold">{r.label}</span>
                    <span className="text-pw-ink-3 block text-[0.8125rem]">{r.detail}</span>
                    {r.note ? (
                      <span className="text-pw-ink-2 block text-[0.8125rem]">{r.note}</span>
                    ) : null}
                    {r.cells.length === 0 && !r.note ? (
                      <span className="text-pw-ink-2 block text-[0.8125rem]">
                        {words.nothingDue}
                      </span>
                    ) : null}
                  </th>
                  {run && from >= 0 ? (
                    <>
                      {cols.slice(0, from).map((h) => (
                        <td key={h} className={cn("border-pw-line border-t", edge(h))} />
                      ))}
                      <td
                        colSpan={cols.length - from}
                        className={cn("border-pw-line border-t py-2 pl-1.5", edge(cols[from]!))}
                      >
                        <MarBox
                          c={run}
                          who={initials?.(r, run)}
                          byWord={words.by}
                          className="rounded-r-none"
                        />
                      </td>
                    </>
                  ) : (
                    cols.map((h) => {
                      const here = r.cells.filter((c) => hourOf(c.at) === h);
                      return (
                        <td key={h} className={cn("border-pw-line border-t px-1.5 py-2", edge(h))}>
                          {here.length ? (
                            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                              {here.map((c) => (
                                <li key={`${c.at}${c.state}`}>
                                  <MarBox c={c} who={initials?.(r, c)} byWord={words.by} />
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </td>
                      );
                    })
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 @[40rem]/mar:hidden">
        {body.rows.map((r) => (
          <li
            key={r.prescriptionId}
            className={cn(
              "bg-pw-surface rounded-[12px] px-3.5 py-3",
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
                className="m-0 mt-2 grid list-none grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-1.5 p-0"
              >
                {r.cells.map((c) => (
                  <li key={`${c.at}${c.state}`}>
                    <MarBox
                      c={c}
                      who={initials?.(r, c)}
                      byWord={words.by}
                      className="h-full"
                      day={
                        DAY.format(new Date(c.at)) !== firstDay
                          ? DAY.format(new Date(c.at))
                          : undefined
                      }
                    />
                  </li>
                ))}
                {r.note ? (
                  <li className="text-pw-ink-2 self-center text-[0.8125rem]">{r.note}</li>
                ) : null}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {words.key ? (
        <ul
          aria-label={words.key.label}
          className="text-pw-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[0.8125rem]"
        >
          {MAR_ORDER.map((st) => (
            <li key={st} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={cn("size-3.5 shrink-0 rounded-[4px]", MAR_FILL[st])} />
              {words.key!.states[st]}
            </li>
          ))}
        </ul>
      ) : null}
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
