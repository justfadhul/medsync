"use client";

/**
 * Glance parts: things a busy reader takes in at a look and opens for more. Each was first built inside a desk and
 * is kept general here, so the same part serves a bed, a person, an order or a result. Health colour comes only from
 * `health.ts` and always beside a word (rule C1); place hues only on people and kinds (rule C6); the one movement is
 * a card unfolding in place (rule M4).
 */
import type { Health } from "./health";
import type { Hue } from "./tag";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRightIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronRightIcon,
} from "lucide-react";

import { Button } from "./button";
import { ARRIVE, arrive, cx, EASE, FOCUS, ICON, NUM, ONE_LINE, UNFOLD } from "./core";
import { HEALTH_FILL, HEALTH_TEXT } from "./health";
import { Sparkline } from "./spark";
import { Avatar } from "./surface";
import { HUE_FILL, StatusTag, Tag } from "./tag";

/** The tones that fill a surface: a flag the reader must not miss. "ok" and "info" stay plain. */
const loud = (t?: Health | null): t is "caution" | "critical" =>
  t === "caution" || t === "critical";

/* ─── FloatCard ─────────────────────────────────────────────────────────────────────────────────────── */

export interface FloatCardProps {
  /** What the closed card says at a glance. It stays in place when the card opens. */
  glance: ReactNode;
  /** Read out for the press target: "B4, Joseph Kato, NEWS2 7". */
  label: string;
  /** Lines of detail that arrive one by one when the card opens. */
  facts?: readonly { label: string; value: ReactNode }[];
  /** Anything else in the open card, after the facts. */
  detail?: ReactNode;
  /** Buttons at the foot of the open card. */
  actions?: ReactNode;
  /** A patient's flag: caution or critical fills the card with no edge; the glance must also say it in words. */
  tone?: Health | null;
  /** Also opens while a pointer rests on it. On by default; touch opens on press. */
  hover?: boolean;
  /** What the button says after the label: "Bed 4: show the detail". */
  words?: { show: string; hide: string };
}
const FLOAT_WORDS = { show: "show the detail", hide: "hide the detail" };

/**
 * A card that tells the most at a glance and unfolds in place, over its neighbours, when pressed or rested on. Its
 * closed height is held by an invisible twin, so the grid never jumps. Use it for a bed, a person, an order, a slot.
 */
export function FloatCard({
  glance,
  label,
  facts,
  detail,
  actions,
  tone,
  hover = true,
  words = FLOAT_WORDS,
}: FloatCardProps) {
  const [pinned, setPinned] = useState(false);
  const [resting, setResting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const rest = (on: boolean) => {
    if (!hover) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setResting(on), on ? 140 : 220);
  };
  const open = pinned || resting;
  const flag = loud(tone) ? tone : null;
  const n = facts?.length ?? 0;
  return (
    <div className="relative">
      <div aria-hidden inert className="invisible p-2.5">
        {glance}
      </div>
      <article
        onMouseEnter={() => rest(true)}
        onMouseLeave={() => rest(false)}
        className={cx(
          "rounded-card absolute inset-x-0 top-0 p-2.5",
          UNFOLD,
          flag ? HEALTH_FILL[flag] : "bg-tk-surface text-tk-ink border",
          !flag && (open ? "border-tk-line-strong" : "border-tk-line"),
          open && "shadow-tk-float z-20",
        )}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${label}: ${open ? words.hide : words.show}`}
          onClick={() => setPinned(!open)}
          className={cx("rounded-ctl block w-full cursor-pointer text-left", FOCUS, EASE)}
        >
          {glance}
        </button>
        <div className={cx("grid", UNFOLD, open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="min-h-0 overflow-hidden" inert={!open}>
            {open ? (
              <div className="mt-2 flex flex-col gap-1.5 border-t border-current/15 pt-2">
                {n ? (
                  <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    {facts!.map((f, i) => (
                      <div key={f.label} className="contents">
                        <dt className={cx("text-cap opacity-75", ARRIVE)} style={arrive(i)}>
                          {f.label}
                        </dt>
                        <dd className={cx("text-cap m-0 font-medium", ARRIVE)} style={arrive(i)}>
                          {f.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {detail ? (
                  <div className={ARRIVE} style={arrive(n)}>
                    {detail}
                  </div>
                ) : null}
                {actions ? (
                  <div className={cx("flex flex-wrap gap-1.5 pt-1", ARRIVE)} style={arrive(n + 1)}>
                    {actions}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </article>
    </div>
  );
}

/* ─── PeopleStack ───────────────────────────────────────────────────────────────────────────────────── */

export interface StackPerson {
  id: string;
  name: string;
  /** Role and extension: "Consultant · Ext 214". */
  role?: string;
  /** The role's hue: nurses sky, doctors violet (rule C6). */
  hue?: Hue;
  /** Where they are, as a work tag: "Ward round", "On call tonight". */
  status?: { words: string; live?: boolean };
}

/**
 * A few faces and a count that unfolds into everyone, each arriving in turn. Press, press outside or Escape to
 * fold. Use it for who is on duty, who is in a room, who has seen a note, who signed.
 */
const STACK_VERBS = { show: "Show everyone", hide: "Hide everyone" };
export function PeopleStack({
  people,
  words,
  max = 5,
  align = "end",
  verbs = STACK_VERBS,
}: {
  /** What the button will do, said after `words`: "12 on duty. Show everyone". */
  verbs?: { show: string; hide: string };
  people: readonly StackPerson[];
  /** The button's words and the list's name: "12 on duty". */
  words: string;
  max?: number;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  if (!people.length)
    return <span className={cx("text-cap text-tk-ink-3 font-medium", NUM)}>{words}</span>;
  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${words}. ${open ? verbs.hide : verbs.show}`}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "rounded-ctl border-tk-line bg-tk-surface hover:border-tk-line-strong inline-flex h-8 items-center gap-2 border pr-2 pl-1.5 pointer-coarse:min-h-10",
          FOCUS,
          EASE,
        )}
      >
        <span className="flex gap-0.5">
          {people.slice(0, max).map((p) => (
            <span key={p.id} className="ring-tk-surface inline-flex rounded-full ring-2">
              <Avatar name={p.name} size="s" hue={p.hue} />
            </span>
          ))}
        </span>
        <span className={cx("text-cap text-tk-ink-2 font-medium", NUM, ONE_LINE)}>{words}</span>
        <ChevronRightIcon
          {...ICON}
          className={cx(
            "ease-tk text-tk-ink-3 size-3.5 transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
      <div
        className={cx(
          "absolute top-full z-30 mt-1 grid w-80 max-w-[calc(100vw-2rem)]",
          align === "end" ? "right-0" : "left-0",
          UNFOLD,
          open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <ul
            aria-label={words}
            className="rounded-card border-tk-line bg-tk-surface shadow-tk-float divide-tk-line m-0 max-h-[70dvh] list-none divide-y overflow-y-auto border p-0"
          >
            {people.map((p, i) => (
              <li
                key={`${p.id}-${open}`}
                style={open ? arrive(i) : undefined}
                className={cx("flex items-center gap-2 px-3 py-2", open && ARRIVE)}
              >
                <Avatar name={p.name} size="s" hue={p.hue} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-medium">{p.name}</span>
                  {p.role ? (
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>{p.role}</span>
                  ) : null}
                </span>
                {p.status ? (
                  <Tag state={p.status.live ? "live" : "doing"}>{p.status.words}</Tag>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </span>
  );
}

/* ─── FlagTiles ─────────────────────────────────────────────────────────────────────────────────────── */

export interface FlagTile {
  label: string;
  value: ReactNode;
  /** The reading's flag from its engine. Caution and critical fill the tile, with no edge. */
  flag?: Health | null;
  /** The flag in words, shown in a tag with its icon: "high", "low", "scores 2". */
  word?: string;
  /** The value before: "was 23 at 06:00". */
  was?: string;
}

/**
 * Readings as small tiles; a flagged one takes its flag's fill and says why in a tag. Use it for a set of vitals,
 * a lab panel, today's fluid totals, a screening's answers.
 */
export function FlagTiles({
  items,
  cols = 4,
  label,
  empty,
}: {
  items: readonly FlagTile[];
  cols?: 2 | 3 | 4;
  label: string;
  /** What to say when there is nothing to show: "No measurements yet". Without it an empty list draws nothing. */
  empty?: string;
}) {
  if (!items.length) return empty ? <p className="text-cap text-tk-ink-3 m-0">{empty}</p> : null;
  return (
    <ul
      aria-label={label}
      className={cx(
        "m-0 grid list-none grid-cols-2 gap-1.5 p-0",
        cols === 3 && "@2xl:grid-cols-3",
        cols === 4 && "@2xl:grid-cols-4",
      )}
    >
      {items.map((t) => {
        const flag = loud(t.flag) ? t.flag : null;
        return (
          <li
            key={t.label}
            className={cx(
              "rounded-ctl flex flex-col gap-0.5 px-2 py-1.5",
              flag ? HEALTH_FILL[flag] : "border-tk-line text-tk-ink border",
            )}
          >
            <span className={cx("text-micro", !flag && "text-tk-ink-3")}>{t.label}</span>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className={cx("text-ui font-semibold", NUM)}>{t.value}</span>
              {t.flag && t.word ? <StatusTag tone={t.flag}>{t.word}</StatusTag> : null}
            </span>
            {t.was ? (
              <span className={cx("text-micro", !flag && "text-tk-ink-3", NUM)}>{t.was}</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/* ─── SideLayout ────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A main column and a side panel. Wide, the panel sits on a grey ground, stays in view and scrolls on its own; the
 * main column stretches to its height. Narrow, the panel stacks under the main column with no second scroll.
 */
export function SideLayout({
  main,
  side,
  sideLabel,
  width = "21rem",
}: {
  main: ReactNode;
  side: ReactNode;
  sideLabel: string;
  width?: string;
}) {
  return (
    <div
      className="grid gap-3 @5xl:grid-cols-[minmax(0,1fr)_var(--side)]"
      style={{ "--side": width } as React.CSSProperties}
    >
      <div className="flex min-w-0 flex-col gap-3">{main}</div>
      <aside
        aria-label={sideLabel}
        className="@5xl:rounded-panel @5xl:border-tk-line @5xl:bg-tk-sunk flex min-w-0 [scrollbar-gutter:stable] flex-col gap-3 @5xl:sticky @5xl:top-3 @5xl:max-h-[calc(100dvh-1.5rem)] @5xl:overflow-y-auto @5xl:overscroll-contain @5xl:border @5xl:p-2"
      >
        {side}
      </aside>
    </div>
  );
}

/* ─── ActionQueue ───────────────────────────────────────────────────────────────────────────────────── */

export interface QueueItem {
  key: string;
  /** What kind of thing it is, small above the title: "Nurse calling", "Result to see". */
  group: string;
  title: ReactNode;
  sub?: ReactNode;
  /** The one thing to do about it: a single button. */
  action: ReactNode;
}

/**
 * Things waiting for one person, in the order they should be done, each with one button. A new item arrives in
 * place; the list says so when it is empty. Use it for "Needs you", a co-sign queue, a porter's jobs.
 */
export function ActionQueue({
  items,
  label,
  empty,
}: {
  items: readonly QueueItem[];
  label: string;
  empty: string;
}) {
  if (!items.length) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">{empty}</p>;
  return (
    <ul aria-label={label} className="divide-tk-line m-0 list-none divide-y p-0">
      {items.map((n) => (
        <li key={n.key} className={cx("flex items-start gap-2 px-3 py-2", ARRIVE)}>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-micro text-tk-ink-3 font-medium">{n.group}</span>
            <span className="text-ui text-tk-ink font-medium">{n.title}</span>
            {n.sub ? <span className="text-cap text-tk-ink-2">{n.sub}</span> : null}
          </span>
          <span className="shrink-0 pt-0.5">{n.action}</span>
        </li>
      ))}
    </ul>
  );
}

/* ─── TrendChip ─────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A value with where it is heading: an arrow, the change in words, the value before and, given a series, a small
 * line. The flag comes from the caller's engine; the arrow alone never means better or worse. Use it for a vital,
 * a lab value, a weight, a queue length.
 */
export function TrendChip({
  label,
  value,
  unit,
  prev,
  prevAt,
  series,
  flag,
  word,
}: {
  label: string;
  value: number;
  unit?: string;
  prev?: number;
  prevAt?: string;
  series?: readonly number[];
  flag?: Health | null;
  /** The flag in words: "high". */
  word?: string;
}) {
  const d = prev == null ? null : Math.round((value - prev) * 10) / 10;
  const Arrow =
    d == null || d === 0 ? ArrowRightIcon : d > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  const change =
    d == null
      ? "no earlier value"
      : d === 0
        ? `same as ${prevAt ?? "before"}`
        : `${d > 0 ? "up" : "down"} ${Math.abs(d)} from ${prev}${prevAt ? ` at ${prevAt}` : ""}`;
  return (
    <span
      className={cx(
        "rounded-ctl inline-flex items-center gap-2 px-2 py-1",
        loud(flag) ? HEALTH_FILL[flag] : "border-tk-line text-tk-ink border",
      )}
    >
      <span className="flex flex-col">
        <span className={cx("text-micro", !loud(flag) && "text-tk-ink-3")}>{label}</span>
        <span className="inline-flex items-center gap-1">
          <span className={cx("text-ui font-semibold", NUM)}>
            {value}
            {unit ? <span className="text-cap font-normal"> {unit}</span> : null}
          </span>
          <Arrow {...ICON} className="size-3.5" />
          {flag && word ? <StatusTag tone={flag}>{word}</StatusTag> : null}
        </span>
        <span className={cx("text-micro", !loud(flag) && "text-tk-ink-3", NUM)}>{change}</span>
      </span>
      {series && series.length > 1 ? (
        <Sparkline points={series} label={`${label} trend`} width={48} height={18} />
      ) : null}
    </span>
  );
}

/* ─── DueClock ──────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Time to the next thing due, as a ring that fills through its interval and the time in words. Late is said in
 * words and weight, never in red: it is the work that is late (rule C1). Use it for vitals, a dose, a turn, a call.
 */
export function DueClock({
  label,
  nowMin,
  dueMin,
  everyMin,
  clock,
}: {
  label: string;
  nowMin: number;
  dueMin: number;
  /** The interval it repeats on, for the ring: 240 for four-hourly. */
  everyMin: number;
  /** Minutes to "11:30". */
  clock: (min: number) => string;
}) {
  const left = dueMin - nowMin;
  const late = left < 0;
  const frac = late ? 1 : Math.min(1, Math.max(0, 1 - left / everyMin));
  const r = 7;
  const c = 2 * Math.PI * r;
  const words = late
    ? `late ${Math.abs(left)} min`
    : left === 0
      ? "due now"
      : left < 60
        ? `in ${left} min`
        : `at ${clock(dueMin)}`;
  return (
    <span className="inline-flex items-center gap-1.5" title={`${label} due ${clock(dueMin)}`}>
      <svg viewBox="0 0 18 18" aria-hidden className="size-4.5 -rotate-90">
        <circle cx="9" cy="9" r={r} fill="none" strokeWidth="2.5" className="stroke-tk-line" />
        <circle
          cx="9"
          cy="9"
          r={r}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${frac * c} ${c}`}
          className={cx(
            late ? "stroke-tk-ink" : "stroke-tk-accent",
            "ease-tk transition-[stroke-dasharray] duration-400 motion-reduce:transition-none",
          )}
        />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className="text-micro text-tk-ink-3">{label}</span>
        <span className={cx("text-cap", NUM, late ? "text-tk-ink font-semibold" : "text-tk-ink-2")}>
          {words}
        </span>
      </span>
    </span>
  );
}

/* ─── RoundStrip ────────────────────────────────────────────────────────────────────────────────────── */

export interface RoundStop {
  id: string;
  /** The short code under the mark: a bed, a room, a queue number. */
  code: string;
  name: string;
  state: "done" | "now" | "todo";
  flag?: Health | null;
}

/**
 * A round as a line of stops: done ticked in lilac, the current one ringed, the rest open. The count says it in
 * words. Press a stop to go to it. Use it for a ward round, a drug round, a clinic list, a checklist of rooms.
 */
const ROUND_WORDS = {
  done: "done",
  now: "now",
  todo: "to do",
  count: (done: number, all: number) => `${done} of ${all} done`,
};
export function RoundStrip({
  stops,
  label,
  onPick,
  current,
  words = ROUND_WORDS,
  empty,
}: {
  /** What to say when the round has no stops: "No patients on this round". */
  empty?: string;
  /** Each state in words, and the count line: "3 of 8 done". */
  words?: { done: string; now: string; todo: string; count: (done: number, all: number) => string };
  stops: readonly RoundStop[];
  label: string;
  onPick?: (id: string) => void;
  /** The stop being looked at, which may not be the round's own "now". */
  current?: string;
}) {
  const done = stops.filter((s) => s.state === "done").length;
  if (!stops.length && empty)
    return (
      <p className="text-cap text-tk-ink-3 m-0">
        {label} · {empty}
      </p>
    );
  return (
    <div className="flex flex-col gap-1.5">
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {label} · {words.count(done, stops.length)}
      </span>
      <ol className="m-0 flex list-none flex-wrap items-start gap-x-1 gap-y-2 p-0">
        {stops.map((s, i) => (
          <li key={s.id} className="flex items-center gap-1">
            {i ? (
              <span
                aria-hidden
                className={cx("h-0.5 w-3", s.state === "todo" ? "bg-tk-line" : "bg-tk-brand", EASE)}
              />
            ) : null}
            <button
              type="button"
              onClick={onPick ? () => onPick(s.id) : undefined}
              aria-current={current === s.id ? "step" : undefined}
              aria-label={`${s.code} ${s.name}: ${words[s.state]}`}
              className={cx(
                "rounded-ctl flex flex-col items-center gap-0.5 px-0.5 pointer-coarse:min-h-10",
                onPick ? "hover:bg-tk-hover cursor-pointer" : "cursor-default",
                FOCUS,
                EASE,
              )}
            >
              <span
                className={cx(
                  "inline-flex size-6 items-center justify-center rounded-full border-2",
                  EASE,
                  s.state === "done"
                    ? "border-tk-brand bg-tk-brand text-tk-on-brand"
                    : s.state === "now"
                      ? "border-tk-brand bg-tk-surface text-tk-ink"
                      : "border-tk-line-strong bg-tk-surface text-tk-ink-3",
                  current === s.id && "ring-tk-accent ring-2 ring-offset-1",
                )}
              >
                {s.state === "done" ? (
                  <CheckIcon {...ICON} className="size-3" strokeWidth={3} />
                ) : (
                  <span
                    className={cx(
                      "size-1.5 rounded-full bg-current",
                      s.state === "todo" && "opacity-0",
                    )}
                  />
                )}
              </span>
              <span
                className={cx(
                  "font-tk-mono text-micro rounded-mark px-0.5",
                  NUM,
                  loud(s.flag) ? HEALTH_FILL[s.flag] : "text-tk-ink-2",
                )}
              >
                {s.code}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ─── ShiftRibbon ───────────────────────────────────────────────────────────────────────────────────── */

export interface RibbonItem {
  id: string;
  /** Minutes since midnight. */
  start: number;
  end: number;
  title: string;
  /** The kind of work, named in the caller's legend (rule C6). */
  hue?: Hue;
}

/**
 * One person's day on a thin line: blocks for what they are doing, the now line, the hours under it, and the
 * blocks again as a list so nothing is only a colour. Use it for a doctor's shift, a theatre, a room, a bed.
 */
export function ShiftRibbon({
  items,
  from,
  to,
  now,
  label,
  clock,
}: {
  items: readonly RibbonItem[];
  from: number;
  to: number;
  now?: number;
  label: string;
  clock: (min: number) => string;
}) {
  const S = from * 60;
  const span = (to - from) * 60;
  const pct = (m: number) => `${((Math.min(Math.max(m, S), S + span) - S) / span) * 100}%`;
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter(
    (h, i, a) => i % Math.ceil(a.length / 7) === 0,
  );
  const live = items.find((x) => now != null && x.start <= now && x.end > now);
  return (
    <figure className="m-0 flex flex-col gap-1.5" aria-label={label}>
      <div className="bg-tk-sunk rounded-ctl relative h-6 overflow-hidden">
        {items.map((x) => (
          <span
            key={x.id}
            title={`${x.title} · ${clock(x.start)} to ${clock(x.end)}`}
            className={cx(
              "rounded-mark absolute inset-y-1 border",
              x.hue ? HUE_FILL[x.hue] : "bg-tk-surface border-tk-line-strong",
              x.hue && "border-current/30",
              live?.id === x.id && "border-tk-brand border-2",
            )}
            style={{ left: pct(x.start), width: `calc(${pct(x.end)} - ${pct(x.start)})` }}
          />
        ))}
        {now != null && now >= S && now <= S + span ? (
          <span
            aria-hidden
            className="bg-tk-brand absolute inset-y-0 w-0.5"
            style={{ left: pct(now) }}
          />
        ) : null}
      </div>
      <div className="relative h-3">
        {ticks.map((h) => (
          <span
            key={h}
            className={cx(
              "font-tk-mono text-micro text-tk-ink-3 absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full",
              NUM,
            )}
            style={{ left: pct(h * 60) }}
          >
            {h % 24}
          </span>
        ))}
      </div>
      <figcaption className={cx("text-cap text-tk-ink-2", NUM)}>
        <span className="text-tk-ink-3">{label} · </span>
        {live ? (
          <>
            <span className="text-tk-ink font-medium">Now: {live.title}</span> until{" "}
            {clock(live.end)} ·{" "}
          </>
        ) : null}
        {items
          .filter((x) => x !== live)
          .map((x) => `${x.title} ${clock(x.start)}–${clock(x.end)}`)
          .join(" · ")}
      </figcaption>
    </figure>
  );
}

/* ─── ResultCompare ─────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A result beside the one before it: the two values, the change and when each was taken, with the range. The flag
 * is the lab's or the engine's, said in a tag. Use it for a lab value, a weight, a score, a fluid total.
 */
export function ResultCompare({
  test,
  unit,
  now,
  before,
  range,
  flag,
  word,
}: {
  test: string;
  unit?: string;
  now: { value: number; at: string };
  before?: { value: number; at: string };
  range?: string;
  flag?: Health | null;
  word?: string;
}) {
  const d = before ? Math.round((now.value - before.value) * 100) / 100 : null;
  const Arrow =
    d == null || d === 0 ? ArrowRightIcon : d > 0 ? ArrowUpRightIcon : ArrowDownRightIcon;
  return (
    <div className="rounded-ctl border-tk-line flex flex-wrap items-center gap-x-4 gap-y-1 border px-3 py-2">
      <span className="flex min-w-32 flex-col">
        <span className="text-ui text-tk-ink font-medium">{test}</span>
        {range ? <span className={cx("text-micro text-tk-ink-3", NUM)}>Range {range}</span> : null}
      </span>
      {before ? (
        <span className="flex flex-col">
          <span className={cx("text-micro text-tk-ink-3", NUM)}>{before.at}</span>
          <span className={cx("text-ui text-tk-ink-2", NUM)}>
            {before.value}
            {unit ? ` ${unit}` : ""}
          </span>
        </span>
      ) : null}
      {before ? <Arrow {...ICON} className="text-tk-ink-3 size-4" /> : null}
      <span className="flex flex-col">
        <span className={cx("text-micro text-tk-ink-3", NUM)}>{now.at}</span>
        <span
          className={cx(
            "text-ui font-semibold",
            NUM,
            loud(flag) ? HEALTH_TEXT[flag] : "text-tk-ink",
          )}
        >
          {now.value}
          {unit ? ` ${unit}` : ""}
        </span>
      </span>
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {d == null
          ? "First result"
          : d === 0
            ? "No change"
            : `${d > 0 ? "Up" : "Down"} ${Math.abs(d)}${unit ? ` ${unit}` : ""}`}
      </span>
      {flag && word ? (
        <span className="ml-auto">
          <StatusTag tone={flag}>{word}</StatusTag>
        </span>
      ) : null}
    </div>
  );
}

/* ─── PatientActions ────────────────────────────────────────────────────────────────────────────────── */

export interface QuickAction {
  id: string;
  label: string;
  icon?: ReactNode;
  /** One letter; pressed anywhere outside a text box it does the action. */
  key?: string;
  primary?: boolean;
  disabledReason?: string;
  onAct: () => void;
}

/**
 * One row of the main things to do for whoever is on screen, each with its key. The keys work while focus is not
 * in a text box and no dialog is open. Use it for a patient, a bed, a booking, a request.
 */
export function PatientActions({
  actions,
  label,
}: {
  actions: readonly QuickAction[];
  label: string;
}) {
  const live = useRef(actions);
  useEffect(() => {
    live.current = actions;
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("dialog[open], [role=dialog]")) return;
      const a = live.current.find((x) => x.key && x.key.toLowerCase() === e.key.toLowerCase());
      if (a && !a.disabledReason) {
        e.preventDefault();
        a.onAct();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  if (!actions.length) return null;
  return (
    <div role="toolbar" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {actions.map((a) => (
        <Button
          key={a.id}
          size="s"
          tone={a.primary ? "primary" : "secondary"}
          icon={a.icon}
          disabledReason={a.disabledReason}
          aria-keyshortcuts={a.key}
          kbd={a.key?.toUpperCase()}
          onClick={a.onAct}
        >
          {a.label}
        </Button>
      ))}
    </div>
  );
}
