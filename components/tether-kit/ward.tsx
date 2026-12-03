"use client";

import type {
  BedState,
  LayoutDivider,
  LayoutDoor,
  LayoutRoom,
  WardLayout,
} from "@/supabase/functions/_shared/ward-layout";
import type { KeyboardEvent, ReactNode } from "react";
import { useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
  bedRect,
  DOOR_CELLS,
  fixtureRect,
  headSideOf,
} from "@/supabase/functions/_shared/ward-layout";
import { FOCUS, FORCED_EDGE, PRESS, STATE } from "./core";

/**
 * The ward plan and the live bed board (Set 9 · Tier 4; after the seat-map, table-booking and floor-plan references
 * in docs/tether-kit/research/wards.md). The layout, its geometry and every bed's state come from the ward engine
 * (`supabase/functions/_shared/ward-layout.ts`, ADRs 0191 to 0196); the kit draws them and judges nothing.
 *
 *   the ward drawn to scale, beds to choose ...... WardPlan
 *   the same beds as large tiles, room by room ... BedGrid (a phone, or a list beside the plan)
 *   the states, their counts, a filter ........... BedLegend
 *   how full the ward is ......................... OccupancyBar
 *   free beds by what the patient needs .......... NeedFinder
 *   one bed: its state, place and services ....... BedPanel
 *
 * A bed's state is a workflow state, never the patient's health: no red, amber or green. Each state has its own
 * fill and edge (solid, dashed, striped, hatched) and always its word, so it never rests on colour.
 */

// ─── The look of a bed state ────────────────────────────────────────────────────────────────────────

/** The words for each state, from the engine's BED_STATES: `{ free: { label: "Free", short: "Free" } }`. */
export type BedWords = Record<BedState, { label: string; short?: string }>;

const LOOK: Record<
  BedState,
  { box: string; fill: string; stroke: string; ink: string; dash?: string; head: string }
> = {
  // In use: the solid navy, the strongest mark.
  occupied: {
    box: "bg-pw-act text-pw-on-act border-pw-act",
    fill: "fill-pw-act",
    stroke: "stroke-pw-act",
    ink: "fill-pw-on-act",
    head: "fill-pw-on-act/45 bg-pw-on-act/45",
  },
  // Allocated, the patient on the way: a navy dashed edge on white.
  arriving: {
    box: "bg-pw-surface text-pw-ink border-pw-act border-dashed",
    fill: "fill-pw-surface",
    stroke: "stroke-pw-act",
    ink: "fill-pw-ink",
    dash: "5 4",
    head: "fill-pw-act/60 bg-pw-act/60",
  },
  // The one staff look for: the accent.
  free: {
    box: "bg-pw-accent-tint text-pw-accent-text border-pw-accent",
    fill: "fill-pw-accent-tint",
    stroke: "stroke-pw-accent",
    ink: "fill-pw-accent-text",
    head: "fill-pw-accent bg-pw-accent",
  },
  cleaning: {
    box: "bg-pw-info-tint text-pw-info-text border-pw-info-text/50 bg-[repeating-linear-gradient(135deg,transparent_0_6px,color-mix(in_oklab,currentColor_14%,transparent)_6px_8px)]",
    fill: "fill-pw-info-tint",
    stroke: "stroke-pw-info-text/50",
    ink: "fill-pw-info-text",
    head: "fill-pw-info-text/50 bg-pw-info-text/50",
  },
  reserved: {
    box: "bg-pw-surface-2 text-pw-ink-2 border-pw-ink-3 border-dashed",
    fill: "fill-pw-surface-2",
    stroke: "stroke-pw-ink-3",
    ink: "fill-pw-ink-2",
    dash: "3 3",
    head: "fill-pw-ink-3/60 bg-pw-ink-3/60",
  },
  out: {
    box: "bg-pw-surface-3 text-pw-ink-3 border-pw-line-strong bg-[repeating-linear-gradient(45deg,transparent_0_5px,color-mix(in_oklab,currentColor_22%,transparent)_5px_6px)]",
    fill: "fill-pw-surface-3",
    stroke: "stroke-pw-line-strong",
    ink: "fill-pw-ink-3",
    head: "fill-pw-ink-4 bg-pw-ink-4",
  },
};

/** A small bed drawn in its state's look: the legend's key, the panel's mark. Decoration. */
export function BedSwatch({ state, className }: { state: BedState; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block h-5 w-3.5 shrink-0 overflow-hidden rounded-[4px] border-[1.5px]",
        LOOK[state].box,
        className,
      )}
    >
      <span className={cn("absolute inset-x-0 top-0 h-[3px]", LOOK[state].head.split(" ")[1])} />
    </span>
  );
}

// ─── WardPlan ───────────────────────────────────────────────────────────────────────────────────────

const CELL = 24;

/**
 * The ward drawn to scale from its layout (after floor plans and seat maps): the floor, rooms with their names, walls,
 * curtains, glass and windows, doors with their swing, the fixtures named in place, and every bed with its head bar,
 * its label and its state's short word. A bay is curtained (a dashed edge); a single room has walls and a door.
 *
 * Beds are one tab stop: arrow keys move to the nearest bed that way, Enter or Space chooses it; each is read as
 * "B4, Free". `dim` fades the beds a legend filter leaves out. Below 40rem the plan is small to tap: pair it with a
 * BedGrid there.
 */
export function WardPlan({
  label,
  layout,
  beds,
  words,
  selected,
  onSelect,
  dim,
  className,
}: {
  /** "Medical Ward 1, plan" */
  label: string;
  layout: WardLayout;
  /** Each bed's state, by bed key. A bed missing here is drawn as Free. */
  beds: Readonly<Record<string, BedState>>;
  words: BedWords;
  selected?: string | null;
  onSelect?: (key: string) => void;
  /** True for a bed to fade (a legend filter). */
  dim?: (key: string, state: BedState) => boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const W = layout.floor.w * CELL;
  const H = layout.floor.h * CELL;
  const order = useMemo(
    () =>
      [...layout.beds].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
    [layout.beds],
  );
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const refs = useRef(new Map<string, SVGGElement>());
  const stop = focusKey ?? selected ?? order[0]?.key ?? null;

  const centre = (key: string) => {
    const b = layout.beds.find((x) => x.key === key);
    if (!b) return { x: 0, y: 0 };
    const r = bedRect(b);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  };
  const move = (from: string, dir: "up" | "down" | "left" | "right") => {
    const c = centre(from);
    let best: string | null = null;
    let score = Infinity;
    for (const b of layout.beds) {
      if (b.key === from) continue;
      const o = centre(b.key);
      const dx = o.x - c.x;
      const dy = o.y - c.y;
      const ahead =
        dir === "right"
          ? dx > 0.5
          : dir === "left"
            ? dx < -0.5
            : dir === "down"
              ? dy > 0.5
              : dy < -0.5;
      if (!ahead) continue;
      // Along the axis counts once, across it three times: the bed straight ahead wins.
      const s =
        dir === "left" || dir === "right"
          ? Math.abs(dx) + 3 * Math.abs(dy)
          : Math.abs(dy) + 3 * Math.abs(dx);
      if (s < score) {
        score = s;
        best = b.key;
      }
    }
    return best;
  };
  const onKey = (key: string) => (e: KeyboardEvent<SVGGElement>) => {
    const dir =
      e.key === "ArrowRight"
        ? "right"
        : e.key === "ArrowLeft"
          ? "left"
          : e.key === "ArrowDown"
            ? "down"
            : e.key === "ArrowUp"
              ? "up"
              : null;
    if (dir) {
      e.preventDefault();
      const next = move(key, dir);
      if (next) {
        setFocusKey(next);
        refs.current.get(next)?.focus();
      }
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const next = (e.key === "Home" ? order[0] : order[order.length - 1])?.key;
      if (next) {
        setFocusKey(next);
        refs.current.get(next)?.focus();
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(key);
    }
  };

  return (
    <div className={cn("w-full min-w-0", className)}>
      <svg
        role="group"
        aria-label={label}
        viewBox={`-10 -10 ${W + 20} ${H + 20}`}
        className="block h-auto w-full select-none"
      >
        <defs>
          <pattern id={`${uid}-dots`} width={CELL} height={CELL} patternUnits="userSpaceOnUse">
            <circle cx={CELL / 2} cy={CELL / 2} r={1.1} className="fill-pw-line" />
          </pattern>
          <pattern
            id={`${uid}-hatch`}
            width={7}
            height={7}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1={0} y1={0} x2={0} y2={7} strokeWidth={1.6} className="stroke-pw-ink-4/70" />
          </pattern>
          <pattern
            id={`${uid}-stripe`}
            width={8}
            height={8}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(135)"
          >
            <line x1={0} y1={0} x2={0} y2={8} strokeWidth={2} className="stroke-pw-info-text/15" />
          </pattern>
        </defs>

        {/* The floor */}
        <rect x={0} y={0} width={W} height={H} rx={18} className="fill-pw-surface" />
        <rect x={0} y={0} width={W} height={H} rx={18} fill={`url(#${uid}-dots)`} />

        {/* Rooms: a bay is curtained, a single room walled with a door gap */}
        {layout.rooms.map((r) => (
          <Room key={r.key} r={r} />
        ))}

        {/* Fixtures, named in place */}
        {layout.fixtures.map((f) => {
          const r = fixtureRect(f);
          const x = r.x * CELL;
          const y = r.y * CELL;
          const w = r.w * CELL;
          const h = r.h * CELL;
          const fits = w >= 56 && h >= 30;
          return (
            <g key={f.key} aria-hidden>
              <rect
                x={x + 2}
                y={y + 2}
                width={w - 4}
                height={h - 4}
                rx={10}
                className="fill-pw-surface-2 stroke-pw-line"
                strokeWidth={1.5}
              />
              {fits ? (
                <text
                  x={x + w / 2}
                  y={y + h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-pw-ink-3 text-[0.75rem] font-semibold"
                >
                  {f.label}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Walls, curtains, glass and windows */}
        {layout.dividers.map((l) => (
          <Divider key={l.key} l={l} />
        ))}

        {/* Doors: an opening with its swing */}
        {layout.doors.map((o) => (
          <Door key={o.key} o={o} floor={layout.floor} />
        ))}

        {/* Beds */}
        {layout.beds.map((b) => {
          const state: BedState = beds[b.key] ?? "free";
          const look = LOOK[state];
          const r = bedRect(b);
          const x = r.x * CELL + 3;
          const y = r.y * CELL + 3;
          const w = r.w * CELL - 6;
          const h = r.h * CELL - 6;
          const side = headSideOf(b.rot);
          const head =
            side === "top"
              ? { x: x, y: y, width: w, height: 6 }
              : side === "bottom"
                ? { x: x, y: y + h - 6, width: w, height: 6 }
                : side === "left"
                  ? { x: x, y: y, width: 6, height: h }
                  : { x: x + w - 6, y: y, width: 6, height: h };
          const on = selected === b.key;
          const faded = dim?.(b.key, state) ?? false;
          const word = words[state].short ?? words[state].label;
          const tall = h >= w;
          return (
            <g
              key={b.key}
              ref={(el) => {
                if (el) refs.current.set(b.key, el);
                else refs.current.delete(b.key);
              }}
              role={onSelect ? "button" : "img"}
              tabIndex={onSelect ? (b.key === stop ? 0 : -1) : undefined}
              aria-pressed={onSelect ? on : undefined}
              aria-label={`${b.label}, ${words[state].label}`}
              onClick={onSelect ? () => onSelect(b.key) : undefined}
              onKeyDown={onSelect ? onKey(b.key) : undefined}
              onFocus={() => setFocusKey(b.key)}
              className={cn(
                "group/bed outline-none",
                onSelect && "cursor-pointer",
                "ease-expo-out transition-opacity duration-250 motion-reduce:transition-none",
                faded && "opacity-25",
              )}
            >
              {/* The focus and selection ring */}
              <rect
                x={x - 5}
                y={y - 5}
                width={w + 10}
                height={h + 10}
                rx={12}
                fill="none"
                strokeWidth={3}
                className={cn(
                  "stroke-pw-focus ease-expo-out transition-opacity duration-150 motion-reduce:transition-none",
                  on ? "opacity-100" : "opacity-0 group-focus-visible/bed:opacity-100",
                  onSelect && !on && "pointer-fine:group-hover/bed:opacity-40",
                )}
              />
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={8}
                strokeWidth={2}
                strokeDasharray={look.dash}
                className={cn(look.fill, look.stroke)}
              />
              {state === "out" ? (
                <rect x={x} y={y} width={w} height={h} rx={8} fill={`url(#${uid}-hatch)`} />
              ) : state === "cleaning" ? (
                <rect x={x} y={y} width={w} height={h} rx={8} fill={`url(#${uid}-stripe)`} />
              ) : null}
              <rect {...head} rx={3} className={look.head.split(" ")[0]} />
              <text
                x={x + w / 2}
                y={y + h / 2 + (tall ? -9 : -7)}
                textAnchor="middle"
                dominantBaseline="central"
                className={cn("text-[1.25rem] font-bold", look.ink)}
              >
                {b.label}
              </text>
              <text
                x={x + w / 2}
                y={y + h / 2 + (tall ? 13 : 10)}
                textAnchor="middle"
                dominantBaseline="central"
                className={cn("text-[0.75rem] font-semibold", look.ink)}
              >
                {word}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Room({ r }: { r: LayoutRoom }) {
  const x = r.x * CELL;
  const y = r.y * CELL;
  const w = r.w * CELL;
  const h = r.h * CELL;
  const bay = r.kind === "bay";
  const gap = DOOR_CELLS * CELL;
  const door =
    r.door === "top"
      ? { x: x + CELL, y: y - 4, width: gap, height: 8 }
      : r.door === "bottom"
        ? { x: x + CELL, y: y + h - 4, width: gap, height: 8 }
        : r.door === "left"
          ? { x: x - 4, y: y + CELL, width: 8, height: gap }
          : { x: x + w - 4, y: y + CELL, width: 8, height: gap };
  const nameAtBottom = r.door === "top";
  return (
    <g aria-hidden>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={bay ? 10 : 2}
        strokeWidth={bay ? 1.5 : 5}
        strokeDasharray={bay ? "6 5" : undefined}
        className={bay ? "fill-pw-surface-2/60 stroke-pw-ink-3" : "fill-pw-surface-2 stroke-pw-ink"}
      />
      {!bay ? <rect {...door} className="fill-pw-surface" /> : null}
      <text
        x={x + 10}
        y={nameAtBottom ? y + h - 10 : y + 18}
        className="fill-pw-ink-2 text-[0.75rem] font-semibold tracking-[0.04em] uppercase"
      >
        {r.name}
      </text>
    </g>
  );
}

function Divider({ l }: { l: LayoutDivider }) {
  const p = { x1: l.x1 * CELL, y1: l.y1 * CELL, x2: l.x2 * CELL, y2: l.y2 * CELL };
  if (l.kind === "wall")
    return <line {...p} strokeWidth={6} strokeLinecap="square" className="stroke-pw-ink" />;
  if (l.kind === "curtain")
    return <line {...p} strokeWidth={2} strokeDasharray="6 5" className="stroke-pw-ink-3" />;
  if (l.kind === "glass")
    return (
      <g>
        <line {...p} strokeWidth={6} className="stroke-pw-info-text/40" />
        <line {...p} strokeWidth={1.5} className="stroke-pw-info-text" />
      </g>
    );
  return (
    <g>
      <line {...p} strokeWidth={6} strokeLinecap="square" className="stroke-pw-ink" />
      <line {...p} strokeWidth={2} className="stroke-pw-surface" />
    </g>
  );
}

function Door({ o, floor }: { o: LayoutDoor; floor: { w: number; h: number } }) {
  const L = DOOR_CELLS * CELL;
  const x = o.x * CELL;
  const y = o.y * CELL;
  // The leaf opens into the floor, away from the nearer edge (as the product's plan draws it).
  const s = o.orient === "h" ? (o.y < floor.h / 2 ? 1 : -1) : o.x < floor.w / 2 ? 1 : -1;
  const across = o.orient === "h";
  const leafEnd = across ? { x, y: y + s * L } : { x: x + s * L, y };
  const openEnd = across ? { x: x + L, y } : { x, y: y + L };
  const sweep = across ? (s === 1 ? 0 : 1) : s === 1 ? 1 : 0;
  return (
    <g aria-hidden>
      {across ? (
        <rect x={x} y={y - 5} width={L} height={10} className="fill-pw-surface" />
      ) : (
        <rect x={x - 5} y={y} width={10} height={L} className="fill-pw-surface" />
      )}
      <line
        x1={x}
        y1={y}
        x2={leafEnd.x}
        y2={leafEnd.y}
        strokeWidth={2}
        className="stroke-pw-ink-2"
      />
      <path
        d={`M ${leafEnd.x} ${leafEnd.y} A ${L} ${L} 0 0 ${sweep} ${openEnd.x} ${openEnd.y}`}
        fill="none"
        strokeWidth={1.5}
        strokeDasharray="4 3"
        className="stroke-pw-ink-3"
      />
    </g>
  );
}

// ─── BedGrid ────────────────────────────────────────────────────────────────────────────────────────

export interface BedTile {
  key: string;
  label: string;
  state: BedState;
  /** One short line under the state: "Since 10:40", "Wall oxygen". */
  note?: string;
}

/**
 * The beds as large tiles, room by room (after seat maps): the label large, the state's word under it, the head bar
 * along the top, in the state's look. For a phone, where the plan is too small to tap, and as a list beside it.
 * Each tile is a toggle that chooses the bed.
 */
export function BedGrid({
  groups,
  words,
  selected,
  onSelect,
  dim,
  className,
}: {
  groups: readonly { key: string; label: string; beds: readonly BedTile[] }[];
  words: BedWords;
  selected?: string | null;
  onSelect?: (key: string) => void;
  dim?: (key: string, state: BedState) => boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-5", className)}>
      {groups.map((g) => (
        <section key={g.key} aria-label={g.label} className="flex flex-col gap-2">
          <h3 className="text-pw-ink-2 m-0 text-[0.75rem] font-semibold tracking-[0.12em] uppercase">
            {g.label}
          </h3>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2 p-0 in-data-[density=desk]:grid-cols-[repeat(auto-fill,minmax(4rem,1fr))]">
            {g.beds.map((b) => {
              const on = selected === b.key;
              const faded = dim?.(b.key, b.state) ?? false;
              const look = LOOK[b.state];
              return (
                <li key={b.key} className="min-w-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onSelect?.(b.key)}
                    className={cn(
                      "relative flex h-full min-h-[5.25rem] w-full flex-col items-start justify-end gap-0.5 overflow-hidden rounded-[14px] border-2 px-2.5 pt-4 pb-2 text-left",
                      "in-data-[density=desk]:min-h-[4rem] in-data-[density=desk]:rounded-[10px] in-data-[density=desk]:px-2 in-data-[density=desk]:pt-3 in-data-[density=desk]:pb-1.5",
                      look.box,
                      on && "outline-pw-focus outline-[3px] outline-offset-2",
                      faded && "opacity-25",
                      "ease-expo-out transition-[opacity,scale] duration-250 motion-reduce:transition-none",
                      FOCUS,
                      PRESS,
                      STATE,
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn("absolute inset-x-0 top-0 h-[5px]", look.head.split(" ")[1])}
                    />
                    <span className="text-[1.1875rem] leading-none font-bold tabular-nums in-data-[density=desk]:text-[1rem]">
                      {b.label}
                    </span>
                    <span className="text-[0.75rem] leading-tight font-semibold">
                      {words[b.state].label}
                    </span>
                    {b.note ? (
                      <span className="text-[0.6875rem] leading-tight opacity-80">{b.note}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

// ─── BedLegend ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The states, each with its small bed, its word and its count (after the seat maps' key). With `onValueChange` each
 * entry is a toggle that filters the plan and the grid to those states; none on shows every bed.
 */
export function BedLegend({
  label,
  items,
  value,
  onValueChange,
  className,
}: {
  /** "Bed state" */
  label: string;
  items: readonly { state: BedState; label: string; count: number }[];
  value?: readonly BedState[];
  onValueChange?: (value: BedState[]) => void;
  className?: string;
}) {
  const id = useId();
  const on = (s: BedState) => value?.includes(s) ?? false;
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-2", className)}>
      <h3
        id={id}
        className="text-pw-ink-2 m-0 text-[0.75rem] font-semibold tracking-[0.12em] uppercase"
      >
        {label}
      </h3>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {items.map((it) => {
          const inner = (
            <>
              <BedSwatch state={it.state} />
              <span>{it.label}</span>
              <span className="text-pw-ink-3 tabular-nums">{it.count}</span>
            </>
          );
          return (
            <li key={it.state}>
              {onValueChange ? (
                <button
                  type="button"
                  aria-pressed={on(it.state)}
                  onClick={() =>
                    onValueChange(
                      on(it.state)
                        ? (value ?? []).filter((s) => s !== it.state)
                        : [...(value ?? []), it.state],
                    )
                  }
                  className={cn(
                    "text-pw-ink relative inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-[0.875rem] font-semibold in-data-[density=desk]:min-h-8 in-data-[density=desk]:px-3 in-data-[density=desk]:text-[0.8125rem]",
                    on(it.state)
                      ? "border-pw-act bg-pw-surface ring-pw-act ring-1"
                      : "border-pw-line-strong bg-pw-surface",
                    FOCUS,
                    PRESS,
                    STATE,
                  )}
                >
                  {inner}
                </button>
              ) : (
                <span className="text-pw-ink inline-flex min-h-8 items-center gap-2 text-[0.875rem] font-semibold">
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ─── OccupancyBar ───────────────────────────────────────────────────────────────────────────────────

/**
 * How full the ward is (after the seat maps' summary bar): the headline figure large ("9 of 17"), its words
 * ("beds occupied"), one bar split by state in the states' looks, and the counts under it in words. The bar is
 * decoration; the counts carry it.
 */
export function OccupancyBar({
  figure,
  words,
  items,
  className,
}: {
  /** "9 of 17" */
  figure: string;
  /** "beds occupied" */
  words: string;
  items: readonly { state: BedState; label: string; count: number }[];
  className?: string;
}) {
  const total = items.reduce((n, it) => n + it.count, 0) || 1;
  return (
    <section
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex flex-col gap-3 p-4 in-data-[density=desk]:p-3",
        FORCED_EDGE,
        className,
      )}
    >
      <p className="text-pw-ink m-0 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums in-data-[density=desk]:text-[1.375rem]">
          {figure}
        </span>
        <span className="text-pw-ink-2 text-[0.9375rem]">{words}</span>
      </p>
      <div aria-hidden className="flex h-3 gap-[3px] overflow-hidden rounded-full">
        {items
          .filter((it) => it.count > 0)
          .map((it) => (
            <span
              key={it.state}
              style={{ flexGrow: it.count / total }}
              className={cn(
                "basis-0 border first:rounded-l-full last:rounded-r-full",
                LOOK[it.state].box,
              )}
            />
          ))}
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0">
        {items.map((it) => (
          <li key={it.state} className="text-pw-ink-2 flex items-center gap-1.5 text-[0.8125rem]">
            <BedSwatch state={it.state} className="h-4 w-3" />
            <b className="text-pw-ink font-semibold tabular-nums">{it.count}</b> {it.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── NeedFinder ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Free beds, by what the patient needs (the engine's `freeByNeed`): a row per need with its count, and the free beds
 * that meet it as chips in the free look; a chip chooses the bed. A need with none says so in words.
 */
export function NeedFinder({
  label,
  needs,
  noneText,
  selected,
  onPick,
  className,
}: {
  /** "Free beds, by what the patient needs" */
  label: string;
  needs: readonly { key: string; label: string; beds: readonly { id: string; label: string }[] }[];
  /** "None free" */
  noneText: string;
  selected?: string | null;
  onPick?: (id: string) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col", className)}>
      <h3
        id={id}
        className="text-pw-ink-2 m-0 pb-2 text-[0.75rem] font-semibold tracking-[0.12em] uppercase"
      >
        {label}
      </h3>
      <ul className="m-0 flex list-none flex-col p-0">
        {needs.map((n) => (
          <li key={n.key} className="border-pw-line flex flex-col gap-2 border-t py-3">
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-pw-ink text-[0.9375rem] font-semibold">{n.label}</span>
              <span className="text-pw-ink-3 text-[0.875rem] font-semibold tabular-nums">
                {n.beds.length}
              </span>
            </span>
            {n.beds.length ? (
              <span className="flex flex-wrap gap-1.5">
                {n.beds.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={selected === b.id}
                    onClick={() => onPick?.(b.id)}
                    className={cn(
                      "relative inline-flex min-h-9 min-w-11 items-center justify-center rounded-[10px] border px-2.5 text-[0.875rem] font-bold tabular-nums in-data-[density=desk]:min-h-7 in-data-[density=desk]:text-[0.8125rem]",
                      LOOK.free.box,
                      selected === b.id && "outline-pw-focus outline-[3px] outline-offset-1",
                      FOCUS,
                      PRESS,
                      STATE,
                    )}
                  >
                    {b.label}
                  </button>
                ))}
              </span>
            ) : (
              <span className="text-pw-ink-3 text-[0.875rem]">{noneText}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── BedPanel ───────────────────────────────────────────────────────────────────────────────────────

/**
 * One bed: its label large beside its small bed, the state as a word in the state's look, where it is and since when,
 * the services at the bed as quiet chips, then what staff can do (children: a state switch, the patient to put in).
 * Sits beside the plan at the desk; in a centred dialog on a phone.
 */
export function BedPanel({
  label,
  state,
  stateWord,
  place,
  since,
  servicesLabel,
  services,
  noServices,
  hideLabel,
  children,
  className,
}: {
  label: string;
  /** In a dialog titled with the bed, the large label is not repeated (the small bed still carries it). */
  hideLabel?: boolean;
  /** "None recorded", said in plain words when the bed lists no services. */
  noServices?: string;
  state: BedState;
  stateWord: string;
  /** "Bay A" */
  place?: string;
  /** "Since 10:40" */
  since?: string;
  /** "Services at this bed" */
  servicesLabel?: string;
  services?: readonly string[];
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={label} className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "relative grid h-16 w-12 shrink-0 place-items-center overflow-hidden rounded-[10px] border-2 text-[1rem] font-bold",
            LOOK[state].box,
          )}
        >
          <span
            className={cn("absolute inset-x-0 top-0 h-[5px]", LOOK[state].head.split(" ")[1])}
          />
          {label}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          {hideLabel ? null : (
            <span className="text-pw-ink text-[1.5rem] leading-none font-semibold tracking-[-0.01em]">
              {label}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.8125rem] font-semibold",
                LOOK[state].box,
              )}
            >
              {stateWord}
            </span>
            {place || since ? (
              <span className="text-pw-ink-2 text-[0.875rem]">
                {[place, since].filter(Boolean).join(" · ")}
              </span>
            ) : null}
          </span>
        </div>
      </div>
      {(services && services.length) || noServices ? (
        <div className="flex flex-col gap-2">
          {servicesLabel ? (
            <span className="text-pw-ink-2 text-[0.75rem] font-semibold tracking-[0.12em] uppercase">
              {servicesLabel}
            </span>
          ) : null}
          {services && services.length ? (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {services.map((s) => (
                <li
                  key={s}
                  className="bg-pw-surface-2 text-pw-ink rounded-full px-3 py-1 text-[0.8125rem] font-semibold"
                >
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-pw-ink-3 text-[0.875rem]">{noServices}</span>
          )}
        </div>
      ) : null}
      {children}
    </section>
  );
}
