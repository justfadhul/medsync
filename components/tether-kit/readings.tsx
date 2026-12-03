"use client";

import type { UnitOption } from "./units";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import Link from "next/link";
import { Fragment, useId, useRef, useState } from "react";
import { CheckIcon, ChevronRightIcon, SirenIcon, TriangleAlertIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON } from "./core";
import { StatusTag } from "./tag";
import { convertUnit } from "./units";

/**
 * Set 8 · Patient readings (owner, 30 Nov 2026; from `v2-reading-card.tsx`, `care-week-chart.tsx`,
 * `care-sugar-diary.tsx`, `reading-check.tsx` and `reading-dialog.tsx`; after the Apple Health summary and the
 * health-dashboard references, docs/tether-kit/research/readings.md). A reading's judgement is a patient's clinical
 * state, so these parts may carry green, amber and red, always with words and an icon, and always from the engine
 * (`checkReading` over `packages/clinical-rules/patient-thresholds.v0.json`, pending the CSO). The kit judges nothing.
 *
 *   the latest reading of one kind, with its week ..... ReadingTile (with a Sparkline)
 *   a week of readings against the target ............. ReadingChart (with a table for screen readers)
 *   what a reading being typed means, live ............ ReadingCheck
 *   a week of sugar by time of day .................... SugarDiary
 *   one vital sign, typed (patient or nurse) .......... VitalInput (both blood pressure numbers as one)
 *
 * Logging a reading is composed from parts the kit has: Segments for the kind, NumberInput (UNITS.glucose switches
 * mmol/L and mg/dL), ChipGroup for when it was taken, and ReadingCheck under the numbers.
 */

/** The engine's judgement of a reading: in the target, above it, below it, or dangerous; or none yet. */
export type Judgement = "in" | "high" | "low" | "danger";

const JUDGE_TONE: Record<Judgement, "stable" | "caution" | "critical"> = {
  in: "stable",
  high: "caution",
  low: "caution",
  danger: "critical",
};
const POINT_FILL: Record<Judgement, string> = {
  in: "fill-pw-stable-text",
  high: "fill-pw-caution-text",
  low: "fill-pw-caution-text",
  danger: "fill-pw-critical-text",
};

// ─── Sparkline ──────────────────────────────────────────────────────────────────────────────────────

/**
 * A small line of recent values (the inventory's 12 sparklines, one part): the target band shaded, the line in the
 * ink, the last point marked in its judgement's colour. Decoration beside words that say the same (the value and
 * its judgement); gaps where there was no reading.
 */
export function Sparkline({
  values,
  band,
  last,
  width = 96,
  height = 36,
  className,
}: {
  values: readonly (number | null)[];
  /** The target range, shaded: { lo, hi }. */
  band?: { lo: number; hi: number } | null;
  /** The last point's judgement, for its colour. */
  last?: Judgement | null;
  width?: number;
  height?: number;
  className?: string;
}) {
  const nums = values.filter((v): v is number => v !== null);
  const lo = Math.min(...nums, band?.lo ?? Infinity);
  const hi = Math.max(...nums, band?.hi ?? -Infinity);
  const span = hi - lo || 1;
  const pad = 4;
  const x = (i: number) => pad + (i * (width - pad * 2)) / Math.max(1, values.length - 1);
  const y = (v: number) => pad + (1 - (v - lo) / span) * (height - pad * 2);
  // Readings are sparse (a weight a few times a week): the line joins across the days without one.
  let d = "";
  values.forEach((v, i) => {
    if (v === null) return;
    d += `${d ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
  });
  const lastIndex = values.reduce<number>((a, v, i) => (v !== null ? i : a), -1);
  return (
    <svg
      aria-hidden
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("shrink-0 overflow-visible", className)}
    >
      {band && nums.length ? (
        <rect
          x={0}
          width={width}
          y={y(band.hi)}
          height={Math.max(1, y(band.lo) - y(band.hi))}
          rx={3}
          className="fill-pw-stable-tint"
        />
      ) : null}
      <path
        d={d}
        fill="none"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-pw-ink-3"
      />
      {lastIndex >= 0 ? (
        <circle
          cx={x(lastIndex)}
          cy={y(values[lastIndex]!)}
          r={3.5}
          className={cn("stroke-pw-surface", last ? POINT_FILL[last] : "fill-pw-ink")}
          strokeWidth={1.5}
        />
      ) : null}
    </svg>
  );
}

// ─── ReadingTile ────────────────────────────────────────────────────────────────────────────────────

/**
 * The latest reading of one kind (after the Apple Health summary rows): the kind's name with its icon in the
 * readings place colour and when it was taken at the top, then "Latest", the number large with a small unit, the
 * engine's words as a StatusTag, and the week as a Sparkline at the right. A link to the kind's page when `href`
 * is given; a small line under it for the week ("5 of 7 in your range", "Down 1.2 kg on last week").
 */
export function ReadingTile({
  icon,
  name,
  when,
  latestLabel,
  value,
  unit,
  judgement,
  words,
  week,
  band,
  line,
  href,
  className,
}: {
  icon?: ReactNode;
  /** "Blood pressure" */
  name: string;
  /** "Today, 07:40" */
  when?: string;
  /** "Latest" */
  latestLabel?: string;
  /** "138/86", "6.4", "92.4"; "—" when there is none yet. */
  value: string;
  unit?: string;
  judgement?: Judgement | null;
  /** The engine's words: "In your range", "Above your target". */
  words?: string;
  /** The last seven days, oldest first, for the sparkline. */
  week?: readonly (number | null)[];
  band?: { lo: number; hi: number } | null;
  line?: string;
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2">
        {icon ? (
          <span aria-hidden className="text-pw-area-readings flex [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
        <span className="text-pw-area-readings flex-1 text-[0.875rem] font-semibold">{name}</span>
        {when ? <span className="text-pw-ink-3 text-[0.8125rem] tabular-nums">{when}</span> : null}
        {href ? <ChevronRightIcon {...ICON} className="text-pw-ink-3 size-4" /> : null}
      </div>
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          {latestLabel ? (
            <span className="text-pw-ink-3 text-[0.8125rem]">{latestLabel}</span>
          ) : null}
          <span className="flex items-baseline gap-1 tabular-nums">
            <span className="text-pw-ink text-[2rem] leading-none font-semibold tracking-[-0.02em]">
              {value}
            </span>
            {unit ? (
              <span className="text-pw-ink-3 text-[0.875rem] font-medium">{unit}</span>
            ) : null}
          </span>
          {judgement && words ? (
            <StatusTag tone={JUDGE_TONE[judgement]} className="self-start">
              {words}
            </StatusTag>
          ) : null}
        </div>
        {week && week.some((v) => v !== null) ? (
          <Sparkline values={week} band={band} last={judgement} />
        ) : null}
      </div>
      {line ? <p className="text-pw-ink-2 m-0 text-[0.8125rem]">{line}</p> : null}
    </>
  );
  const cls = cn(
    "bg-pw-surface rounded-pw-card shadow-pw-card flex min-w-0 flex-col gap-3 p-4 no-underline",
    "in-data-[density=desk]:rounded-[14px] in-data-[density=desk]:p-3.5",
    FORCED_EDGE,
    className,
  );
  return href ? (
    <Link
      href={href}
      className={cn(
        cls,
        "ease-expo-out pointer-fine:hover:bg-pw-surface-2 transition-colors duration-150 motion-reduce:transition-none",
        FOCUS,
      )}
    >
      {body}
    </Link>
  ) : (
    <section aria-label={name} className={cls}>
      {body}
    </section>
  );
}

// ─── ReadingChart ───────────────────────────────────────────────────────────────────────────────────

/**
 * A week of readings against the target (from `WeekChart`): the target band shaded, gridlines with their values,
 * a line per series (blood pressure has two: top and bottom), and each point coloured by the engine's judgement,
 * with a ring on points outside the target so the shape, not only the colour, tells. Under it, a legend in words.
 * For screen readers the same numbers are a table, with each judgement in words.
 *
 * Hover (owner, 30 Nov 2026): pointing at a day draws a guide line, grows that day's points and shows a small card
 * with the day, each value with its unit and its judgement in words. The chart is one tab stop; Left and Right
 * (Home, End) move between days the same way, and the day is read politely. The card fades in 150ms on the system
 * ease and slides between days; under reduced motion it only appears.
 */
export function ReadingChart({
  label,
  days,
  series,
  band,
  grid,
  unit,
  legend,
  judgementWords,
  className,
}: {
  /** "Blood pressure, this week" */
  label: string;
  /** Short day labels: ["Mon", …]. */
  days: readonly string[];
  /** One or two series: { name: "Top", values, judged }. */
  series: readonly {
    name: string;
    values: readonly (number | null)[];
    judged: readonly (Judgement | null)[];
  }[];
  band?: { lo: number; hi: number } | null;
  /** Gridline values: [80, 120, 160]. */
  grid: readonly number[];
  unit: string;
  /** { target: "Your target", outside: "Outside your target" } */
  legend: { target: string; outside: string };
  /** Words for each judgement, for the table: { in: "in your range", … }. */
  judgementWords: Record<Judgement, string>;
  className?: string;
}) {
  const W = 320;
  const H = 168;
  const L = 34;
  const R = 10;
  const T = 10;
  const B = 24;
  const all = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const lo = Math.min(...grid, ...all, band?.lo ?? Infinity);
  const hi = Math.max(...grid, ...all, band?.hi ?? -Infinity);
  const span = hi - lo || 1;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, days.length - 1);
  const y = (v: number) => T + (1 - (v - lo) / span) * (H - T - B);
  const [at, setAt] = useState<number | null>(null);
  const [spoken, setSpoken] = useState("");
  const dayText = (i: number) =>
    `${days[i]}: ${series
      .map((sr) => {
        const v = sr.values[i];
        const j = sr.judged[i];
        const name = series.length > 1 ? `${sr.name} ` : "";
        return v === null || v === undefined
          ? `${name}—`
          : `${name}${v} ${unit}${j ? `, ${judgementWords[j]}` : ""}`;
      })
      .join("; ")}`;
  const nearest = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((vx - L) / (W - L - R)) * Math.max(1, days.length - 1));
    return Math.min(days.length - 1, Math.max(0, i));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = days.length - 1;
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
    if (next === undefined) return;
    e.preventDefault();
    setAt(next);
    setSpoken(next === null ? "" : dayText(next));
  };
  const tipLeft = at === null ? 0 : (x(at) / W) * 100;
  // The card sits beside the guide line, on the side with more room, so the day's points stay in sight.
  const leftSide = at !== null && at > (days.length - 1) / 2;
  return (
    <figure
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card m-0 flex min-w-0 flex-col gap-3 p-4",
        FORCED_EDGE,
        className,
      )}
    >
      <figcaption className="text-pw-ink text-[0.9375rem] font-semibold">{label}</figcaption>
      <div
        tabIndex={0}
        role="group"
        aria-label={label}
        onPointerMove={(e) => setAt(nearest(e))}
        onPointerLeave={() => setAt(null)}
        onKeyDown={onKey}
        onBlur={() => setAt(null)}
        className={cn("relative touch-pan-y rounded-[10px]", FOCUS)}
      >
        <svg
          aria-hidden
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full overflow-visible"
          preserveAspectRatio="none"
        >
          {at !== null ? (
            <line
              x1={x(at)}
              x2={x(at)}
              y1={T}
              y2={H - B}
              strokeWidth={1.5}
              strokeDasharray="3 3"
              className="stroke-pw-ink-3"
            />
          ) : null}
          {band ? (
            <rect
              x={L}
              width={W - L - R}
              y={y(band.hi)}
              height={Math.max(1, y(band.lo) - y(band.hi))}
              rx={4}
              className="fill-pw-stable-tint"
            />
          ) : null}
          {grid.map((g) => (
            <g key={g}>
              <line
                x1={L}
                x2={W - R}
                y1={y(g)}
                y2={y(g)}
                className="stroke-pw-line"
                strokeDasharray="3 4"
              />
              <text
                x={L - 6}
                y={y(g) + 3.5}
                textAnchor="end"
                className="fill-pw-ink-3 text-[0.625rem] tabular-nums"
              >
                {g}
              </text>
            </g>
          ))}
          {days.map((d, i) => (
            <text
              key={`${d}${i}`}
              x={x(i)}
              y={H - 6}
              textAnchor="middle"
              className={cn(
                "text-[0.625rem]",
                i === at ? "fill-pw-ink font-semibold" : "fill-pw-ink-3",
              )}
            >
              {d}
            </text>
          ))}
          {series.map((s, si) => {
            let path = "";
            s.values.forEach((v, i) => {
              if (v === null) return;
              path += `${path && s.values[i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
            });
            return (
              <g key={s.name}>
                <path
                  d={path}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeDasharray={si === 1 ? "5 4" : undefined}
                  className="stroke-pw-ink-2"
                />
                {s.values.map((v, i) => {
                  if (v === null) return null;
                  const j = s.judged[i];
                  return (
                    <g key={i}>
                      {j && j !== "in" ? (
                        <circle
                          cx={x(i)}
                          cy={y(v)}
                          r={i === at ? 9 : 7}
                          fill="none"
                          strokeWidth={1.5}
                          className={
                            j === "danger" ? "stroke-pw-critical-text" : "stroke-pw-caution-text"
                          }
                        />
                      ) : null}
                      <circle
                        cx={x(i)}
                        cy={y(v)}
                        r={i === at ? 5.5 : 4}
                        strokeWidth={i === at ? 2 : 1.5}
                        className={cn(
                          "stroke-pw-surface ease-expo-out transition-[r] duration-150 motion-reduce:transition-none",
                          j ? POINT_FILL[j] : "fill-pw-ink-2",
                        )}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        {/* The hover card: the day, each value with its unit and its judgement in words. */}
        <div
          aria-hidden
          className={cn(
            "bg-pw-band text-pw-on-band shadow-pw-float pointer-events-none absolute top-0 z-10 flex w-max max-w-[16rem] flex-col gap-1 rounded-[12px] px-3 py-2 text-[0.8125rem]",
            "ease-expo-out transition-[opacity,left] duration-150 motion-reduce:transition-none",
            at === null ? "opacity-0" : "opacity-100",
            leftSide ? "-translate-x-[calc(100%+0.75rem)]" : "translate-x-3",
          )}
          style={{ left: `${tipLeft}%` }}
        >
          {at !== null ? (
            <>
              <span className="font-semibold">{days[at]}</span>
              {series.map((sr) => {
                const v = sr.values[at];
                const j = sr.judged[at];
                return (
                  <span key={sr.name} className="flex items-center gap-2 tabular-nums">
                    {j ? (
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          j === "in"
                            ? "bg-pw-stable-text"
                            : j === "danger"
                              ? "bg-pw-critical-text"
                              : "bg-pw-caution-text",
                        )}
                      />
                    ) : null}
                    <span>
                      {series.length > 1 ? (
                        <span className="text-pw-on-band-2">{sr.name} </span>
                      ) : null}
                      <b className="font-semibold">{v ?? "—"}</b>
                      {v !== null && v !== undefined ? ` ${unit}` : ""}
                      {j ? <span className="text-pw-on-band-2"> · {judgementWords[j]}</span> : null}
                    </span>
                  </span>
                );
              })}
            </>
          ) : null}
        </div>
        <span className="sr-only" aria-live="polite">
          {spoken}
        </span>
      </div>
      <div className="text-pw-ink-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8125rem]">
        {band ? (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="bg-pw-stable-tint h-3 w-5 rounded-[3px]" />
            {legend.target}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="border-pw-caution-text grid size-3.5 place-items-center rounded-full border-[1.5px]"
          >
            <span className="bg-pw-caution-text size-1.5 rounded-full" />
          </span>
          {legend.outside}
        </span>
        {series.length > 1
          ? series.map((s, si) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <svg aria-hidden width="20" height="6">
                  <line
                    x1="1"
                    x2="19"
                    y1="3"
                    y2="3"
                    strokeWidth="2"
                    strokeDasharray={si === 1 ? "5 4" : undefined}
                    className="stroke-pw-ink-2"
                  />
                </svg>
                {s.name}
              </span>
            ))
          : null}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name} ({unit})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((d, i) => (
            <tr key={`${d}${i}`}>
              <th scope="row">{d}</th>
              {series.map((s) => (
                <td key={s.name}>
                  {s.values[i] ?? "—"}
                  {s.judged[i] ? `, ${judgementWords[s.judged[i]!]}` : ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

// ─── ReadingCheck ───────────────────────────────────────────────────────────────────────────────────

const CHECK: Record<Judgement, { cls: string; Icon: typeof CheckIcon }> = {
  in: { cls: "bg-pw-stable-tint text-pw-stable-text", Icon: CheckIcon },
  high: { cls: "bg-pw-caution-tint text-pw-caution-text", Icon: TriangleAlertIcon },
  low: { cls: "bg-pw-caution-tint text-pw-caution-text", Icon: TriangleAlertIcon },
  danger: { cls: "bg-pw-critical-tint text-pw-critical-text", Icon: SirenIcon },
};

/**
 * What the reading being typed means, live, under the numbers (from `CheckBand`): the engine's words with their
 * icon on the judgement's tint, and a line of what to do. Read politely as it changes. A `danger` judgement is the
 * screen's cue to open the danger interrupt; the kit only shows it.
 */
export function ReadingCheck({
  judgement,
  words,
  note,
  className,
}: {
  judgement: Judgement | null;
  /** "In your range", "Above your target", "Danger: very low". */
  words: string;
  /** "Keep going. Your nurse sees this on Thursday." */
  note?: string;
  className?: string;
}) {
  const c = judgement ? CHECK[judgement] : null;
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-[16px] p-4 text-[0.9375rem]",
        c ? c.cls : "bg-pw-surface-2 text-pw-ink-2",
        FORCED_EDGE,
        className,
      )}
    >
      {c ? <c.Icon {...ICON} strokeWidth={2.2} className="mt-0.5 size-5 shrink-0" /> : null}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold">{words}</span>
        {note ? <span className="text-pw-ink-2">{note}</span> : null}
      </div>
    </div>
  );
}

// ─── SugarDiary ─────────────────────────────────────────────────────────────────────────────────────

/**
 * A week of sugar by time of day (from `SugarDiary`): days down, the times of day across (fasting, before lunch,
 * before dinner, bedtime), each cell the number on its judgement's tint with a small icon, so colour is never alone;
 * an empty cell is a dashed outline. A real table, each cell read as "Tuesday, before lunch: 9.8, above your
 * target".
 */
export function SugarDiary({
  label,
  unit,
  slots,
  days,
  cells,
  judgementWords,
  empty,
  className,
}: {
  label: string;
  unit: string;
  /** Column headings: ["Fasting", "Before lunch", "Before dinner", "Bedtime"]. */
  slots: readonly string[];
  /** Row headings: ["Mon 1", …]. */
  days: readonly string[];
  /** cells[day][slot]: { value: "6.2", judged: "in" } or null. */
  cells: readonly (readonly ({ value: string; judged: Judgement } | null)[])[];
  judgementWords: Record<Judgement, string>;
  /** Spoken for an empty cell: "no reading". */
  empty: string;
  className?: string;
}) {
  return (
    // One grid track, so the diary takes its column's width and scrolls inside its card on a phone.
    <div className={cn("grid w-full min-w-0 grid-cols-[minmax(0,48rem)]", className)}>
      <div
        className={cn(
          "bg-pw-surface rounded-pw-card shadow-pw-card min-w-0 overflow-x-auto overscroll-x-contain p-4",
          FORCED_EDGE,
        )}
      >
        <table className="w-full min-w-[30rem] border-separate border-spacing-1.5 text-[0.875rem]">
          <caption className="text-pw-ink pb-2 text-left text-[0.9375rem] font-semibold">
            {label} <span className="text-pw-ink-3 font-normal">({unit})</span>
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Day
              </th>
              {slots.map((s) => (
                <th
                  key={s}
                  scope="col"
                  className="text-pw-ink-3 px-1 pb-1 text-center text-[0.75rem] leading-tight font-semibold"
                >
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((d, di) => (
              <tr key={d}>
                <th
                  scope="row"
                  className="text-pw-ink-2 pr-2 text-left text-[0.8125rem] font-semibold"
                >
                  {d}
                </th>
                {slots.map((s, si) => {
                  const c = cells[di]?.[si] ?? null;
                  if (!c)
                    return (
                      <td
                        key={s}
                        className="border-pw-line h-10 rounded-[10px] border border-dashed text-center"
                      >
                        <span className="sr-only">{empty}</span>
                      </td>
                    );
                  const k = CHECK[c.judged];
                  return (
                    <td
                      key={s}
                      className={cn("h-10 rounded-[10px] px-1.5 text-center font-semibold", k.cls)}
                    >
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        {c.judged !== "in" ? (
                          <k.Icon {...ICON} strokeWidth={2.4} className="size-3" />
                        ) : null}
                        {c.value}
                      </span>
                      <span className="sr-only">, {judgementWords[c.judged]}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── VitalInput ─────────────────────────────────────────────────────────────────────────────────────

export interface VitalPart {
  key: string;
  /** Under the number, and spoken: "Top", "Bottom". */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Digits after which typing moves on to the next number by itself (3 for "148"). */
  digits?: number;
  /** Allows one decimal point ("6.2", "36.8"). */
  decimal?: boolean;
  placeholder?: string;
}

/**
 * One vital sign, typed (owner comment, 30 Nov 2026: "a sign input designed for both"): for both the patient
 * logging at home (large, calm) and the nurse at the desk (compact, in a vitals pad), and for both numbers of a
 * blood pressure as one reading. One frame holds the numbers large, side by side with their separator ("148 / 92")
 * and their unit; each number has its small label under it. Typing flows: after the top number's digits (or on
 * "/" or space) the cursor moves to the bottom one; Backspace in an empty bottom goes back. A unit switch converts
 * what was typed (mmol/L and mg/dL, kg and lb, °C and °F) through `convertUnit`. The last reading sits at the top
 * right; the live judgement (ReadingCheck, from the engine) goes in `check`. The kit judges nothing.
 */
export function VitalInput({
  label,
  icon,
  parts,
  separator = "/",
  unit,
  units,
  unitId,
  onUnitChange,
  last,
  hint,
  check,
  compact,
  flagged,
  className,
}: {
  /** "Blood pressure" */
  label: string;
  icon?: ReactNode;
  /** One number, or two (blood pressure). */
  parts: readonly VitalPart[];
  separator?: string;
  /** A fixed unit: "mmHg", "per minute", "%". */
  unit?: string;
  /** Units to switch between (UNITS.glucose, UNITS.weight, UNITS.temperature); the shown one is `unitId`. */
  units?: readonly UnitOption[];
  unitId?: string;
  onUnitChange?: (id: string) => void;
  /** "Last 142/88 · Monday" */
  last?: string;
  /** "Sit still for 5 minutes first" */
  hint?: string;
  /** The live judgement under the numbers: a ReadingCheck. */
  check?: ReactNode;
  /**
   * One short row for a vitals pad (owner comment, 3 Dec 2026: "unnecessarily big"): the label at the left, the
   * numbers smaller at the right with their unit, the part labels spoken only, the judgement tight under the row.
   */
  compact?: boolean;
  /**
   * The engine flagged this reading (owner comment, 3 Dec 2026: "fill the flagging colour where applicable"): the
   * frame fills amber, so a flagged sign shows across the pad at a glance. The words and the mark stay in `check`
   * (a VitalVerdict), so the fill is never the only sign.
   */
  flagged?: boolean;
  className?: string;
}) {
  const id = useId();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const current = units?.find((u) => u.id === unitId) ?? units?.[0];
  const unitText = current?.label ?? unit ?? "";
  const spoken = current?.spoken ?? unit ?? "";
  const switchUnit = (to: UnitOption) => {
    if (!current || to.id === current.id) return;
    parts.forEach((p) => {
      const n = Number(p.value);
      if (p.value === "" || !Number.isFinite(n)) return;
      const c = convertUnit(n, current, to);
      if (c !== null) p.onChange(String(c));
    });
    onUnitChange?.(to.id);
  };
  const clean = (p: VitalPart, raw: string) => {
    let v = raw.replace(p.decimal ? /[^\d.]/g : /\D/g, "");
    if (p.decimal) {
      const [a = "", ...rest] = v.split(".");
      v = rest.length ? `${a}.${rest.join("")}` : a;
    }
    return v;
  };
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={hint ? `${id}-hint` : undefined}
      data-flagged={flagged ? "" : undefined}
      className={cn("flex min-w-0 flex-col", compact ? "gap-1.5" : "gap-2.5", className)}
    >
      <div
        className={cn(
          compact
            ? "bg-pw-surface border-pw-line-strong flex min-h-12 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[12px] border px-3.5 py-1 in-data-[density=desk]:min-h-11 in-data-[density=desk]:px-3"
            : "bg-pw-surface border-pw-line-strong flex flex-col gap-2 rounded-[20px] border px-5 pt-4 pb-3.5 in-data-[density=desk]:gap-1 in-data-[density=desk]:rounded-[14px] in-data-[density=desk]:px-3.5 in-data-[density=desk]:pt-2.5 in-data-[density=desk]:pb-2",
          flagged && "bg-pw-caution-tint border-pw-caution-text",
          "ease-expo-out transition-[border-color,background-color] duration-150 motion-reduce:transition-none",
          "focus-within:border-pw-focus focus-within:outline-pw-focus focus-within:outline-2 focus-within:outline-offset-2",
        )}
      >
        <div className="flex items-center gap-2">
          {icon ? (
            <span aria-hidden className="text-pw-area-readings flex [&_svg]:size-4">
              {icon}
            </span>
          ) : null}
          <span
            id={`${id}-label`}
            className="text-pw-ink flex-1 text-[0.9375rem] font-semibold in-data-[density=desk]:text-[0.8125rem]"
          >
            {label}
          </span>
          {last ? (
            <span className="text-pw-ink-3 text-[0.8125rem] tabular-nums in-data-[density=desk]:text-[0.75rem]">
              {last}
            </span>
          ) : null}
        </div>
        <div
          className={cn(
            "flex flex-wrap justify-between",
            compact ? "items-center gap-x-2 gap-y-1" : "items-end gap-x-4 gap-y-2",
          )}
        >
          <div className={cn("flex gap-2", compact ? "items-center gap-1" : "items-end")}>
            {parts.map((p, i) => (
              <Fragment key={p.key}>
                {i > 0 ? (
                  <span
                    aria-hidden
                    className={cn(
                      "text-pw-ink-3 leading-none font-light",
                      compact
                        ? "text-[1.125rem]"
                        : "pb-[1.15rem] text-[2.25rem] in-data-[density=desk]:pb-[0.95rem] in-data-[density=desk]:text-[1.375rem]",
                    )}
                  >
                    {separator}
                  </span>
                ) : null}
                <label className="flex flex-col items-center gap-1">
                  <input
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    inputMode={p.decimal ? "decimal" : "numeric"}
                    autoComplete="off"
                    value={p.value}
                    placeholder={p.placeholder ?? "–"}
                    aria-label={`${p.label}${spoken ? `, ${spoken}` : ""}`}
                    onChange={(e) => {
                      const v = clean(p, e.target.value);
                      p.onChange(v);
                      if (p.digits && v.replace(".", "").length >= p.digits && i < parts.length - 1)
                        refs.current[i + 1]?.focus();
                    }}
                    onKeyDown={(e) => {
                      if ((e.key === "/" || e.key === " ") && i < parts.length - 1) {
                        e.preventDefault();
                        refs.current[i + 1]?.focus();
                      }
                      if (e.key === "Backspace" && p.value === "" && i > 0) {
                        e.preventDefault();
                        refs.current[i - 1]?.focus();
                      }
                    }}
                    style={{ width: `${Math.max(2, (p.digits ?? 3) + (p.decimal ? 0.6 : 0))}ch` }}
                    className={cn(
                      "text-pw-ink placeholder:text-pw-ink-4 bg-transparent text-center leading-none font-semibold tracking-[-0.02em] tabular-nums outline-none",
                      compact
                        ? "min-h-9 text-[1.375rem] in-data-[density=desk]:text-[1.1875rem]"
                        : "text-[2.75rem] in-data-[density=desk]:text-[1.625rem]",
                    )}
                  />
                  <span
                    className={cn(
                      "text-pw-ink-3 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase in-data-[density=desk]:text-[0.625rem]",
                      compact && "hidden",
                    )}
                  >
                    {p.label}
                  </span>
                </label>
              </Fragment>
            ))}
            {!units || units.length < 2 ? (
              <span
                className={cn(
                  "text-pw-ink-3 font-medium",
                  compact
                    ? "min-w-[2.75rem] pl-1 text-[0.8125rem]"
                    : "pb-[1.4rem] text-[0.9375rem] in-data-[density=desk]:pb-[1.05rem] in-data-[density=desk]:text-[0.8125rem]",
                )}
              >
                {unitText}
              </span>
            ) : null}
          </div>
          {units && units.length > 1 ? (
            <div
              role="radiogroup"
              aria-label={`${label}: unit`}
              className={cn(
                "bg-pw-surface-2 flex rounded-full p-1",
                compact ? "" : "mb-5 in-data-[density=desk]:mb-4",
              )}
            >
              {units.map((u) => {
                const on = u.id === current?.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={u.spoken}
                    onClick={() => switchUnit(u)}
                    className={cn(
                      "min-h-9 cursor-pointer rounded-full px-3 text-[0.8125rem] font-semibold in-data-[density=desk]:min-h-7 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.75rem]",
                      "ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
                      on ? "bg-pw-surface text-pw-ink shadow-pw-card" : "text-pw-ink-2",
                      FOCUS,
                    )}
                  >
                    {u.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-pw-ink-3 m-0 px-1 text-[0.8125rem]">
          {hint}
        </p>
      ) : null}
      {check}
    </div>
  );
}
