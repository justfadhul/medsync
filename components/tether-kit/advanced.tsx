"use client";

import type { MenuItem } from "./inputs";
import type { CalendarProps } from "./library";
import type { Hue } from "./tag";
import type { KeyboardEvent, ReactNode, PointerEvent as ReactPointerEvent } from "react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CalendarRangeIcon,
  CheckIcon,
  EraserIcon,
  LocateFixedIcon,
  MicIcon,
  SquareIcon,
} from "lucide-react";

import { Button } from "./button";
import { cx, EASE, FOCUS, ICON, LABEL, NUM, OFF, roveKeys, TOUCH } from "./core";
import { Popover } from "./feedback";
import { Input, Segments } from "./form";
import { Calendar } from "./library";
import { HUE_FILL } from "./tag";

/**
 * The library edition's second set: the parts first listed as proposed (docs/tether-kit/CATALOGUE.md). Each takes
 * its words as props and holds no clinical wording (rule K6). None of them judges a value (rule C3).
 */

type Ids = { id?: string; "aria-describedby"?: string; "aria-invalid"?: true };
const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const isIso = (s: string | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s));

/* ───────────────────────────── SpanChart ───────────────────────────── */

export interface Span {
  id: string;
  row: string;
  /** First and last day, both included, YYYY-MM-DD. */
  start: string;
  end: string;
  title: string;
  /** The kind of thing this is; its hue and name come from `kinds`. */
  kind?: string;
}

/** Spans that share a row are put in lanes so none covers another. Returns each span's lane, from 0. */
export function spanLanes(spans: readonly Span[]): Record<string, number> {
  const ends: Record<string, string[]> = {};
  const out: Record<string, number> = {};
  [...spans]
    .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id))
    .forEach((s) => {
      const lanes = (ends[s.row] ??= []);
      let lane = lanes.findIndex((e) => e < s.start);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = s.end;
      out[s.id] = lane;
    });
  return out;
}

/**
 * Things that last for days, one row each: leave on a roster, stays on a ward, a rota month. Days run across; a
 * span is a bar from its first day to its last, with its words on it. A kind is told apart by a cool hue and a
 * legend that names it (rule C6); a hue is never a health colour and never a state. A span that starts before or
 * ends after the days shown says so in its name. Every bar is a button that reads its title, its days and its kind.
 */
export function SpanChart({
  label,
  from,
  days,
  rows,
  spans,
  kinds = {},
  today,
  onSpan,
  words = {
    who: "Row",
    to: "to",
    today: "today",
    empty: "Nothing in these days",
    continues: "continues beyond the days shown",
  },
  locale = "en-GB",
}: {
  label: string;
  /** The first day shown, YYYY-MM-DD. */
  from: string;
  /** How many days are shown. Keep it to what fits: 7 to 31. */
  days: number;
  rows: readonly { id: string; name: string; note?: string }[];
  spans: readonly Span[];
  kinds?: Readonly<Record<string, { label: string; hue: Hue }>>;
  today?: string;
  onSpan?: (id: string) => void;
  words?: { who: string; to: string; today: string; empty: string; continues: string };
  locale?: string;
}) {
  const t0 = utc(from);
  const cols = Array.from({ length: days }, (_, i) => isoOf(t0 + i * DAY));
  const last = cols[cols.length - 1]!;
  const lanes = useMemo(() => spanLanes(spans), [spans]);
  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
    new Date(utc(iso)).toLocaleDateString(locale, { ...o, timeZone: "UTC" });
  const dayWords = (iso: string) =>
    `${Number(iso.slice(8))} ${fmt(iso, { month: "short" })} ${iso.slice(0, 4)}`;
  const grid = { gridTemplateColumns: `minmax(5rem,9rem) repeat(${days}, minmax(0, 1fr))` };
  const used = Object.entries(kinds).filter(([k]) => spans.some((s) => s.kind === k));
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-2">
      <div className="rounded-card border-tk-line bg-tk-surface overflow-hidden border">
        <div className="border-tk-line bg-tk-sunk grid border-b" style={grid}>
          <span className={cx(LABEL, "px-2 py-1")}>{words.who}</span>
          {cols.map((iso) => (
            <span
              key={iso}
              className={cx(
                "text-micro flex flex-col items-center py-1",
                NUM,
                iso === today ? "bg-tk-accent-tint text-tk-accent font-semibold" : "text-tk-ink-3",
              )}
            >
              <span aria-hidden>{fmt(iso, { weekday: "narrow" })}</span>
              <span aria-hidden>{Number(iso.slice(8))}</span>
              <span className="sr-only">
                {fmt(iso, { weekday: "long" })} {dayWords(iso)}
                {iso === today ? ` (${words.today})` : ""}
              </span>
            </span>
          ))}
        </div>
        {rows.map((r) => {
          const mine = spans.filter((s) => s.row === r.id && s.end >= from && s.start <= last);
          const depth = Math.max(1, ...mine.map((s) => (lanes[s.id] ?? 0) + 1));
          return (
            <div
              key={r.id}
              role="group"
              aria-label={r.name}
              className="border-tk-line relative grid border-b last:border-b-0"
              style={{ ...grid, gridTemplateRows: `repeat(${depth}, minmax(1.75rem, auto))` }}
            >
              <span
                className="text-ui text-tk-ink flex flex-col justify-center px-2 py-1 font-medium"
                style={{ gridRow: `1 / span ${depth}` }}
              >
                {r.name}
                {r.note ? (
                  <span className="text-cap text-tk-ink-3 font-normal">{r.note}</span>
                ) : null}
              </span>
              {today && today >= from && today <= last ? (
                <span
                  aria-hidden
                  className="bg-tk-accent-tint"
                  style={{ gridColumn: cols.indexOf(today) + 2, gridRow: `1 / span ${depth}` }}
                />
              ) : null}
              {mine.length ? null : (
                <span
                  className="text-cap text-tk-ink-3 self-center px-2"
                  style={{ gridColumn: `2 / -1`, gridRow: 1 }}
                >
                  {words.empty}
                </span>
              )}
              {mine.map((s) => {
                const a = Math.max(0, Math.round((utc(s.start) - t0) / DAY));
                const b = Math.min(days - 1, Math.round((utc(s.end) - t0) / DAY));
                const cut = s.start < from || s.end > last;
                const kind = s.kind ? kinds[s.kind] : undefined;
                const name = cx(
                  `${s.title} · ${dayWords(s.start)} ${words.to} ${dayWords(s.end)}`,
                  kind && `· ${kind.label}`,
                  cut && `· ${words.continues}`,
                );
                const look = cx(
                  "rounded-mark text-cap m-0.5 flex min-h-6 min-w-0 items-center overflow-hidden border px-1.5 text-left font-medium",
                  kind
                    ? cx(HUE_FILL[kind.hue], "border-transparent")
                    : "border-tk-line-strong bg-tk-sunk text-tk-ink",
                );
                const place = {
                  gridColumn: `${a + 2} / ${b + 3}`,
                  gridRow: (lanes[s.id] ?? 0) + 1,
                };
                return onSpan ? (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={name}
                    title={name}
                    onClick={() => onSpan(s.id)}
                    style={place}
                    className={cx(look, "relative hover:opacity-80", FOCUS, EASE)}
                  >
                    <span aria-hidden>{s.title}</span>
                  </button>
                ) : (
                  <span key={s.id} title={name} style={place} className={cx(look, "relative")}>
                    <span aria-hidden>{s.title}</span>
                    <span className="sr-only">{name}</span>
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      {used.length ? (
        <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
          {used.map(([k, v]) => (
            <li key={k} className="inline-flex items-center gap-1">
              <span aria-hidden className={cx("rounded-mark size-2.5", HUE_FILL[v.hue])} />
              {v.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ───────────────────────────── Date range ───────────────────────────── */

export interface DateRange {
  from: string;
  to: string;
}

/** The next range after a day is pressed: the first press starts a range, the second ends it, earliest first. */
export function nextRange(now: DateRange, iso: string): DateRange {
  if (!now.from || now.to) return { from: iso, to: "" };
  return iso < now.from ? { from: iso, to: now.from } : { from: now.from, to: iso };
}

/**
 * Two days chosen on one calendar: a report's period, a stretch of leave. The first press is the first day, the
 * second the last; pressing an earlier day second swaps them. It closes when both are chosen. The line above the
 * calendar always says which day is being asked for.
 */
export function DateRangePicker({
  value,
  onChange,
  placeholder,
  words = { first: "Choose the first day", last: "Choose the last day", to: "to" },
  calendarWords,
  className,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...cal
}: Omit<CalendarProps, "value" | "onChange" | "range" | "words"> &
  Ids & {
    value: DateRange;
    onChange: (next: DateRange) => void;
    placeholder: string;
    words?: { first: string; last: string; to: string };
    className?: string;
    /** The calendar's own words (previous, next, today, outside the dates allowed). */
    calendarWords?: CalendarProps["words"];
  }) {
  const locale = cal.locale ?? "en-GB";
  const show = (iso: string) =>
    new Date(utc(iso)).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  const shown =
    isIso(value.from) && isIso(value.to)
      ? `${show(value.from)} ${words.to} ${show(value.to)}`
      : isIso(value.from)
        ? `${show(value.from)} ${words.to} …`
        : null;
  return (
    <Popover
      label={cal.label}
      trigger={(p) => (
        <button
          type="button"
          id={id}
          aria-describedby={describedBy}
          {...p}
          className={cx(
            "rounded-ctl bg-tk-surface text-ui hover:bg-tk-hover inline-flex h-7 min-w-56 items-center gap-2 border px-2 text-left",
            invalid ? "border-tk-ink border-2" : "border-tk-line-strong",
            shown ? "text-tk-ink" : "text-tk-ink-3",
            TOUCH,
            FOCUS,
            EASE,
            className,
          )}
        >
          <CalendarRangeIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
          <span className={cx("flex-1", NUM)}>{shown ?? placeholder}</span>
          {shown ? null : <span className="sr-only">. {cal.label}</span>}
        </button>
      )}
    >
      {(close) => (
        <div className="flex flex-col">
          <p role="status" className="text-cap text-tk-ink-2 m-0 px-2 pt-1 font-medium">
            {!value.from || value.to ? words.first : words.last}
          </p>
          <Calendar
            {...cal}
            words={calendarWords}
            value={value.to || value.from}
            range={value}
            onChange={(iso) => {
              const next = nextRange(value, iso);
              onChange(next);
              if (next.to) close();
            }}
          />
        </div>
      )}
    </Popover>
  );
}

/* ───────────────────────────── ChoiceCards ───────────────────────────── */

export interface Choice<V extends string = string> {
  value: V;
  title: string;
  note?: string;
  icon?: ReactNode;
  /** A short value on the right: a count, a time. */
  meta?: ReactNode;
  disabledReason?: string;
}

/**
 * A choice where each option needs room to explain itself: a visit type, a way to pay, a report to run. One is
 * chosen unless `multiple`. Chosen is the accent tint, the accent edge and a tick (rule S1). For short words use
 * `Chip`s or `Segments`; for a plain list of options with a line each, `RadioGroup`.
 */
export function ChoiceCards<V extends string>({
  label,
  options,
  value,
  onChange,
  multiple,
}: {
  label: string;
  options: readonly Choice<V>[];
  /** The chosen values. With one choice it holds one value or none. */
  value: readonly V[];
  onChange: (next: V[]) => void;
  multiple?: boolean;
}) {
  const first = options.find((o) => value.includes(o.value))?.value ?? options[0]?.value;
  return (
    <div
      role={multiple ? "group" : "radiogroup"}
      aria-label={label}
      onKeyDown={multiple ? undefined : (e) => roveKeys(e, '[role="radio"]')?.click()}
      className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-2"
    >
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            role={multiple ? "checkbox" : "radio"}
            aria-checked={on}
            aria-disabled={o.disabledReason ? true : undefined}
            tabIndex={multiple || o.value === first ? 0 : -1}
            onClick={() => {
              if (o.disabledReason) return;
              if (multiple) onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value]);
              else onChange([o.value]);
            }}
            className={cx(
              "rounded-card flex min-h-12 items-start gap-2 border p-2.5 text-left",
              TOUCH,
              FOCUS,
              EASE,
              OFF,
              on
                ? "border-tk-accent-line bg-tk-accent-tint"
                : cx("border-tk-line bg-tk-surface", !o.disabledReason && "hover:bg-tk-hover"),
            )}
          >
            {o.icon ? (
              <span
                aria-hidden
                className="text-tk-ink-3 mt-0.5 inline-flex shrink-0 [&>svg]:size-3.5"
              >
                {o.icon}
              </span>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui text-tk-ink font-medium">{o.title}</span>
              {o.disabledReason || o.note ? (
                <span className="text-cap text-tk-ink-3">{o.disabledReason ?? o.note}</span>
              ) : null}
            </span>
            {o.meta ? <span className={cx("text-cap text-tk-ink-2", NUM)}>{o.meta}</span> : null}
            <span
              aria-hidden
              className={cx(
                "mt-0.5 inline-flex size-3.5 shrink-0 items-center justify-center border",
                multiple ? "rounded-mark" : "rounded-full",
                on ? "border-tk-accent bg-tk-accent text-tk-surface" : "border-tk-line-strong",
              )}
            >
              {on ? <CheckIcon {...ICON} strokeWidth={3} className="size-2.5" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── ContextMenu ───────────────────────────── */

/**
 * The same actions as a row's "more" button, opened where the pointer is: a right-click, a long press where the
 * device sends one, or Shift with F10 (or the menu key) from the keyboard. It is a shortcut, never the only way:
 * every action here must also be on a visible button or `Menu` (rule X1). Arrow keys move; Esc closes and gives
 * focus back.
 */
export function ContextMenu({
  label,
  items,
  onSelect,
  children,
}: {
  label: string;
  items: readonly MenuItem[];
  onSelect: (id: string) => void;
  children: ReactNode;
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const menu = useRef<HTMLUListElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const close = (refocus = true) => {
    setAt(null);
    if (refocus) back.current?.focus();
  };
  useLayoutEffect(() => {
    const el = menu.current;
    if (!at || !el) return;
    const r = el.getBoundingClientRect();
    const dx = Math.min(0, window.innerWidth - 8 - r.right);
    const dy = Math.min(0, window.innerHeight - 8 - r.bottom);
    if (dx || dy) el.style.translate = `${dx}px ${dy}px`;
    el.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [at]);
  useEffect(() => {
    if (!at) return;
    const down = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setAt(null);
    };
    const gone = () => setAt(null);
    document.addEventListener("mousedown", down);
    window.addEventListener("scroll", gone, true);
    window.addEventListener("resize", gone);
    return () => {
      document.removeEventListener("mousedown", down);
      window.removeEventListener("scroll", gone, true);
      window.removeEventListener("resize", gone);
    };
  }, [at]);
  return (
    <div
      className="contents"
      onContextMenu={(e) => {
        e.preventDefault();
        back.current = document.activeElement as HTMLElement | null;
        setAt({ x: e.clientX, y: e.clientY });
      }}
      onKeyDown={(e) => {
        if (at || !(e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))) return;
        e.preventDefault();
        const el = e.target as HTMLElement;
        const r = el.getBoundingClientRect();
        back.current = el;
        setAt({ x: r.left + 8, y: r.bottom });
      }}
    >
      {children}
      {at ? (
        <ul
          ref={menu}
          role="menu"
          aria-label={label}
          style={{ left: at.x, top: at.y }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape" || e.key === "Tab") {
              e.preventDefault();
              close();
            } else roveKeys(e, '[role="menuitem"]', "y");
          }}
          className="rounded-card border-tk-line bg-tk-surface shadow-tk-float fixed z-40 m-0 flex min-w-48 list-none flex-col border p-1"
        >
          {items.map((it) => (
            <li key={it.id} role="none">
              <button
                type="button"
                role="menuitem"
                aria-disabled={it.disabledReason ? true : undefined}
                onClick={() => {
                  if (it.disabledReason) return;
                  onSelect(it.id);
                  close();
                }}
                className={cx(
                  "rounded-ctl text-ui flex min-h-7 w-full items-center gap-2 px-2 text-left",
                  TOUCH,
                  FOCUS,
                  it.disabledReason
                    ? "text-tk-ink-3 cursor-not-allowed"
                    : "text-tk-ink hover:bg-tk-hover",
                )}
              >
                {it.icon}
                <span className="flex flex-col">
                  {it.label}
                  {it.disabledReason ? (
                    <span className="text-cap text-tk-ink-3">{it.disabledReason}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ───────────────────────────── Slider ───────────────────────────── */

/** A typed number held to a slider's range and step. Null when the text is not a number. */
export function snapToStep(text: string, min: number, max: number, step: number): number | null {
  const n = Number(text);
  if (text.trim() === "" || !Number.isFinite(n)) return null;
  const snapped = min + Math.round((Math.min(max, Math.max(min, n)) - min) / step) * step;
  return Number(snapped.toFixed(6));
}

/**
 * A setting on a range, where the feel of "more" and "less" helps and the exact figure can also be typed: a
 * zoom, a number of days, a share of a list. The track and the box hold the same value. Arrow keys step it; Home
 * and End go to the ends. It is not for a dose or any clinical value: those are typed and checked (`NumberInput`).
 */
export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  disabledReason,
  words = { typed: "Type the value" },
  ...ids
}: Ids & {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabledReason?: string;
  words?: { typed: string };
}) {
  const [text, setText] = useState<string | null>(null);
  const off = !!disabledReason;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden className={cx("text-cap text-tk-ink-3", NUM)}>
          {min}
        </span>
        <input
          type="range"
          aria-label={label}
          aria-disabled={off || undefined}
          aria-valuetext={`${value}${unit ? ` ${unit}` : ""}`}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => (off ? undefined : onChange(Number(e.target.value)))}
          className={cx("accent-tk-accent h-4 min-w-0 flex-1 rounded-full", TOUCH, FOCUS, OFF)}
        />
        <span aria-hidden className={cx("text-cap text-tk-ink-3", NUM)}>
          {max}
        </span>
        <Input
          {...ids}
          aria-label={`${label}. ${words.typed}`}
          inputMode="decimal"
          className="w-24"
          unit={unit}
          readOnly={off}
          value={text ?? String(value)}
          onChange={(e) => {
            setText(e.target.value);
            const n = snapToStep(e.target.value, min, max, step);
            if (n != null && String(n) === e.target.value.trim()) onChange(n);
          }}
          onBlur={() => {
            const n = text == null ? null : snapToStep(text, min, max, step);
            if (n != null && !off) onChange(n);
            setText(null);
          }}
        />
      </div>
      {disabledReason ? <p className="text-cap text-tk-ink-3 m-0">{disabledReason}</p> : null}
    </div>
  );
}

/* ───────────────────────────── NodeCanvas ───────────────────────────── */

export interface CanvasNode {
  id: string;
  label: string;
  note?: string;
  /** Where its top-left corner sits on the canvas, in px. */
  x: number;
  y: number;
}
export interface CanvasEdge {
  from: string;
  to: string;
}
const NODE_W = 144;
const NODE_H = 44;

/** The nearest node in the direction of an arrow key, or null: the one most in line and closest. */
export function nodeToward(
  nodes: readonly CanvasNode[],
  fromId: string,
  key: string,
): string | null {
  const a = nodes.find((n) => n.id === fromId);
  const dirs: Record<string, [number, number] | undefined> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  };
  const dir = dirs[key];
  if (!a || !dir) return null;
  let best: string | null = null;
  let score = Infinity;
  for (const n of nodes) {
    if (n.id === a.id) continue;
    const along = (n.x - a.x) * dir[0] + (n.y - a.y) * dir[1];
    const across = Math.abs((n.x - a.x) * dir[1]) + Math.abs((n.y - a.y) * dir[0]);
    if (along <= 0) continue;
    const s = along + across * 2;
    if (s < score) [best, score] = [n.id, s];
  }
  return best;
}

/**
 * A small map of linked things: how a referral moves between units, which desks hand to which. A first edition:
 * it shows, pans and selects; it does not edit. Drag the ground to pan. The arrow keys move between nodes by
 * where they sit, Enter or Space selects, and the view follows the focused node. The same map is given as a list
 * for a screen reader ("A leads to B"), because a picture of links is not read out (rule X4).
 */
export function NodeCanvas({
  label,
  nodes,
  edges,
  selected,
  onSelect,
  height = 280,
  words = {
    leadsTo: "leads to",
    noLinks: "no links out",
    reset: "Centre the map",
    list: "The map as a list",
  },
}: {
  label: string;
  nodes: readonly CanvasNode[];
  edges: readonly CanvasEdge[];
  selected?: string;
  onSelect: (id: string) => void;
  height?: number;
  words?: { leadsTo: string; noLinks: string; reset: string; list: string };
}) {
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [focus, setFocus] = useState(selected ?? nodes[0]?.id);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const outOf = (id: string) =>
    edges.flatMap((e) => (e.from === id && byId.has(e.to) ? [byId.get(e.to)!.label] : []));
  const said = (n: CanvasNode) => {
    const to = outOf(n.id);
    return `${n.label}, ${to.length ? `${words.leadsTo} ${to.join(", ")}` : words.noLinks}`;
  };
  const reveal = (id: string) => {
    const n = byId.get(id);
    const el = box.current;
    if (!n || !el) return;
    const w = el.clientWidth;
    const seen =
      n.x + pan.x >= 8 &&
      n.x + NODE_W + pan.x <= w - 8 &&
      n.y + pan.y >= 8 &&
      n.y + NODE_H + pan.y <= height - 8;
    if (!seen) setPan({ x: w / 2 - n.x - NODE_W / 2, y: height / 2 - n.y - NODE_H / 2 });
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const id = (document.activeElement as HTMLElement | null)?.dataset.tkNode;
    const to = id ? nodeToward(nodes, id, e.key) : null;
    if (!to) return;
    e.preventDefault();
    setFocus(to);
    reveal(to);
    box.current?.querySelector<HTMLElement>(`[data-tk-node="${CSS.escape(to)}"]`)?.focus();
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-tk-node]")) return;
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) setPan({ x: d.px + e.clientX - d.x, y: d.py + e.clientY - d.y });
  };
  const up = () => {
    drag.current = null;
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div
        ref={box}
        role="group"
        aria-label={label}
        onKeyDown={onKey}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{ height }}
        className="rounded-card border-tk-line bg-tk-sunk relative cursor-grab touch-none overflow-hidden border select-none"
      >
        <div className="absolute top-0 left-0" style={{ translate: `${pan.x}px ${pan.y}px` }}>
          <svg
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 size-px overflow-visible"
          >
            {edges.map((e) => {
              const a = byId.get(e.from);
              const b = byId.get(e.to);
              if (!a || !b) return null;
              const [x1, y1] = [a.x + NODE_W / 2, a.y + NODE_H / 2];
              const [x2, y2] = [b.x + NODE_W / 2, b.y + NODE_H / 2];
              const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
              const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
              return (
                <g key={`${e.from}>${e.to}`} className="stroke-tk-ink-3">
                  <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="1.25" />
                  <path
                    d="M-5,-4 L3,0 L-5,4"
                    fill="none"
                    strokeWidth="1.25"
                    transform={`translate(${mx} ${my}) rotate(${ang})`}
                  />
                </g>
              );
            })}
          </svg>
          {nodes.map((n) => {
            const on = n.id === selected;
            return (
              <button
                key={n.id}
                type="button"
                data-tk-node={n.id}
                aria-pressed={on}
                aria-label={said(n)}
                tabIndex={n.id === focus ? 0 : -1}
                onFocus={() => setFocus(n.id)}
                onClick={() => onSelect(n.id)}
                style={{ left: n.x, top: n.y, width: NODE_W, minHeight: NODE_H }}
                className={cx(
                  "rounded-card absolute flex cursor-pointer flex-col justify-center border px-2 py-1 text-left",
                  FOCUS,
                  EASE,
                  "bg-tk-surface",
                  on ? "border-tk-accent-line" : "border-tk-line-strong hover:bg-tk-hover",
                )}
              >
                {/* The tint is see-through in dark mode, so it sits over the surface and the links stay behind. */}
                {on ? (
                  <span aria-hidden className="bg-tk-accent-tint rounded-card absolute inset-0" />
                ) : null}
                <span className="text-ui text-tk-ink relative font-medium">{n.label}</span>
                {n.note ? <span className="text-cap text-tk-ink-3 relative">{n.note}</span> : null}
              </button>
            );
          })}
        </div>
        <span className="absolute right-1 bottom-1">
          <Button
            size="s"
            icon={<LocateFixedIcon {...ICON} className="size-3.5" />}
            onClick={() => setPan({ x: 0, y: 0 })}
          >
            {words.reset}
          </Button>
        </span>
      </div>
      <ul aria-label={words.list} className="sr-only">
        {nodes.map((n) => (
          <li key={n.id}>{said(n)}</li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────────── VoiceInput ───────────────────────────── */

interface Recogniser {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: {
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
export type VoiceState = "idle" | "listening" | "unsupported" | "denied" | "error";
const NEVER = () => () => {};

/**
 * Speak instead of type, where the browser can: a button and one line that says what is happening. What is heard
 * is handed to the caller as words (`onText`) to put in a field the person can read and correct. It never sends,
 * saves or signs anything. Where the browser has no speech recognition, or the microphone is refused, it says so
 * plainly and stays off. Speech is turned into words by the browser's own service, which may send the sound off
 * the device: a screen that offers this must have decided that is acceptable for what will be said.
 */
export function VoiceInput({
  onText,
  lang = "en-GB",
  disabledReason,
  state: forced,
  words = {
    start: "Speak",
    stop: "Stop listening",
    listening: "Listening. Speak now.",
    unsupported: "This browser cannot turn speech into words. Type instead.",
    denied: "The microphone is blocked for this page. Allow it in the browser, or type instead.",
    error: "Could not hear that. Try again, or type instead.",
  },
}: {
  /** Receives each finished phrase. Add it to the field; do not act on it. */
  onText: (text: string) => void;
  lang?: string;
  disabledReason?: string;
  /** Draws a state without a microphone: for documentation and tests. */
  state?: VoiceState;
  words?: {
    start: string;
    stop: string;
    listening: string;
    unsupported: string;
    denied: string;
    error: string;
  };
}) {
  const [own, setOwn] = useState<VoiceState>("idle");
  const [heard, setHeard] = useState("");
  const rec = useRef<Recogniser | null>(null);
  const make = () => {
    const w = window as unknown as Record<string, (new () => Recogniser) | undefined>;
    return w.SpeechRecognition ?? w.webkitSpeechRecognition;
  };
  /* Whether this browser can do it is read from the browser, not kept in state; a server render assumes it can. */
  const can = useSyncExternalStore(
    NEVER,
    () => !!make(),
    () => true,
  );
  useEffect(() => () => rec.current?.stop(), []);
  const state = forced ?? (can ? own : "unsupported");
  const start = () => {
    const Rec = make();
    if (!Rec) return setOwn("unsupported");
    const r = new Rec();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      const said = last?.[0]?.transcript ?? "";
      if (last?.isFinal) {
        setHeard("");
        if (said.trim()) onText(said.trim());
      } else setHeard(said);
    };
    r.onerror = (e) =>
      setOwn(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : "error");
    r.onend = () => setOwn((s) => (s === "listening" ? "idle" : s));
    rec.current = r;
    try {
      r.start();
      setOwn("listening");
    } catch {
      setOwn("error");
    }
  };
  const on = state === "listening";
  const why = disabledReason ?? (state === "unsupported" ? words.unsupported : undefined);
  const line =
    state === "listening"
      ? heard || words.listening
      : state === "denied"
        ? words.denied
        : state === "error"
          ? words.error
          : state === "unsupported"
            ? words.unsupported
            : (disabledReason ?? "");
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-2">
      <Button
        aria-pressed={on}
        icon={
          on ? (
            <SquareIcon {...ICON} className="size-3" />
          ) : (
            <MicIcon {...ICON} className="size-3.5" />
          )
        }
        disabledReason={why}
        onClick={() => (on ? rec.current?.stop() : start())}
      >
        {on ? words.stop : words.start}
      </Button>
      <span role="status" data-tk-voice={state} className="text-cap text-tk-ink-2 min-w-0">
        {line}
      </span>
    </span>
  );
}

/* ───────────────────────────── SignaturePad ───────────────────────────── */

export type Signature = { kind: "drawn"; image: string } | { kind: "typed"; name: string } | null;

/**
 * A signature drawn with a finger, pen or mouse, or typed as a name by someone who cannot draw one. It says when
 * it is unsigned, and Clear starts again. It records a mark and nothing more: it does not prove who made it, and
 * it is not a substitute for signing a clinical record, which is done by PIN (`PinConfirm`). Whether a drawn or
 * typed mark is enough for a given form is a decision for the hospital, not for this part.
 */
export function SignaturePad({
  label,
  value,
  onChange,
  disabledReason,
  words = {
    draw: "Draw",
    type: "Type",
    mode: "How to sign",
    unsigned: "Not signed",
    drawn: "Signed by drawing",
    typed: "Signed by typing a name",
    clear: "Clear",
    nothing: "Nothing to clear",
    here: "Sign here",
    name: "Type your full name",
  },
}: {
  label: string;
  value: Signature;
  onChange: (next: Signature) => void;
  disabledReason?: string;
  words?: {
    draw: string;
    type: string;
    mode: string;
    unsigned: string;
    drawn: string;
    typed: string;
    clear: string;
    nothing: string;
    here: string;
    name: string;
  };
}) {
  const [mode, setMode] = useState<"draw" | "type">(value?.kind === "typed" ? "type" : "draw");
  const canvas = useRef<HTMLCanvasElement>(null);
  const pen = useRef(false);
  const nameId = useId();
  const off = !!disabledReason;
  useEffect(() => {
    const c = canvas.current;
    if (!c || mode !== "draw") return;
    const dpr = window.devicePixelRatio || 1;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    c.getContext("2d")?.scale(dpr, dpr);
  }, [mode]);
  useEffect(() => {
    const c = canvas.current;
    if (c && !value) c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  }, [value]);
  const point = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  const begin = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d");
    if (off || !ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pen.current = true;
    ctx.strokeStyle = getComputedStyle(e.currentTarget).color;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(...point(e));
  };
  const draw = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d");
    if (!pen.current || !ctx) return;
    ctx.lineTo(...point(e));
    ctx.stroke();
  };
  const end = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!pen.current) return;
    pen.current = false;
    onChange({ kind: "drawn", image: e.currentTarget.toDataURL("image/png") });
  };
  const state = !value ? words.unsigned : value.kind === "drawn" ? words.drawn : words.typed;
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Segments
          label={words.mode}
          value={mode}
          onChange={(m) => {
            if (off) return;
            setMode(m);
            onChange(null);
          }}
          options={[
            { value: "draw", label: words.draw },
            { value: "type", label: words.type },
          ]}
        />
        <span
          role="status"
          data-tk-signed={value ? value.kind : "no"}
          className={cx("text-cap", value ? "text-tk-ink font-medium" : "text-tk-ink-3")}
        >
          {state}
        </span>
        <span className="ml-auto">
          <Button
            size="s"
            icon={<EraserIcon {...ICON} className="size-3.5" />}
            disabledReason={disabledReason ?? (value ? undefined : words.nothing)}
            onClick={() => onChange(null)}
          >
            {words.clear}
          </Button>
        </span>
      </div>
      {mode === "draw" ? (
        <div className="relative">
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${label}. ${state}`}
            onPointerDown={begin}
            onPointerMove={draw}
            onPointerUp={end}
            onPointerCancel={end}
            className={cx(
              "rounded-card border-tk-line-strong bg-tk-surface text-tk-ink block h-28 w-full touch-none border border-dashed",
              off ? "cursor-not-allowed opacity-50" : "cursor-crosshair",
            )}
          />
          {value ? null : (
            <span
              aria-hidden
              className="text-cap text-tk-ink-3 pointer-events-none absolute inset-x-3 bottom-3 border-t border-current pt-1"
            >
              {words.here}
            </span>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor={nameId} className="text-cap text-tk-ink-2 font-medium">
            {words.name}
          </label>
          <Input
            id={nameId}
            autoComplete="name"
            readOnly={off}
            value={value?.kind === "typed" ? value.name : ""}
            onChange={(e) =>
              onChange(e.target.value.trim() ? { kind: "typed", name: e.target.value } : null)
            }
          />
        </div>
      )}
      {disabledReason ? <p className="text-cap text-tk-ink-3 m-0">{disabledReason}</p> : null}
    </div>
  );
}
