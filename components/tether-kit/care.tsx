"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useRef } from "react";
import {
  ActivityIcon,
  CheckIcon,
  FootprintsIcon,
  PillIcon,
  SyringeIcon,
  UtensilsIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON } from "./core";
import { IconMark } from "./own";
import { Band, CARD_SURFACE } from "./surface";

/**
 * Set 8 · Care mode (owner, 29 Nov 2026; from `components/tide/care-*.tsx`, `mood-face.tsx` and `v2-care.tsx`,
 * redesigned after medicine-reminder, habit-tracker and activity references; docs/tether-kit/research/care.md).
 * Care mode is behind `careModeOn` and its gate (CG) is not signed: these are kit parts only.
 *
 *   what matters today, first thing ................. TodayCard (with a ProgressRing)
 *   which day you are looking at .................... DayStrip
 *   today's doses, checks and walks, to tick ........ CarePlan
 *   how the week went, item by item ................. WeekTrack
 *   how far through something ........................ ProgressRing
 *   how are you today ................................. MoodPicker (MoodFace)
 *   what a plate should look like .................... PlateGuide
 *
 * No dose amounts anywhere: a medicine reads "As on your pharmacy label" (MR3). A missed dose is grey and says
 * "Missed", never red or amber: these are habits, not alarms; danger lives in DangerDialog. Every word comes from
 * the screen's copy.
 */

// ─── ProgressRing ───────────────────────────────────────────────────────────────────────────────────

const RING = { s: [44, 5], m: [72, 7], l: [112, 10] } as const;

/**
 * How far through something: a track and an arc from twelve o'clock in the accent, filling over 400ms on the
 * system's ease (still under reduced motion). The middle holds the number ("4/6", "75%"). With a `label` it is an
 * image with that name; without one it is decoration beside words that say the same.
 */
export function ProgressRing({
  value,
  size = "m",
  label,
  tone = "accent",
  children,
  className,
}: {
  /** 0 to 1. */
  value: number;
  size?: keyof typeof RING;
  label?: string;
  /** `band` on a navy band: the band's own ink. */
  tone?: "accent" | "band";
  children?: ReactNode;
  className?: string;
}) {
  const [px, stroke] = RING[size];
  const r = (px - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("relative grid shrink-0 place-items-center", className)}
      style={{ width: px, height: px }}
    >
      <svg
        width={px}
        height={px}
        viewBox={`0 0 ${px} ${px}`}
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={px / 2}
          cy={px / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className={tone === "band" ? "stroke-pw-band-glass" : "stroke-pw-surface-3"}
        />
        <circle
          cx={px / 2}
          cy={px / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          opacity={v ? 1 : 0}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className={cn(
            tone === "band" ? "stroke-pw-on-band" : "stroke-pw-accent",
            "ease-expo-out transition-[stroke-dashoffset] duration-400 motion-reduce:transition-none",
          )}
        />
      </svg>
      <span
        className={cn(
          "relative flex flex-col items-center leading-none font-semibold tabular-nums",
          size === "s" ? "text-[0.75rem]" : size === "m" ? "text-[1rem]" : "text-[1.5rem]",
        )}
      >
        {children}
      </span>
    </span>
  );
}

// ─── TodayCard ──────────────────────────────────────────────────────────────────────────────────────

/**
 * What matters today, first thing (from `HeroCard`, the ladder in `@patient-core/today-hero`). A small line in
 * spaced capitals, the title large, a note, one action, and a ProgressRing at the right when the day has a plan.
 * `band` (navy) for most days; `plain` for a quiet day. `danger` is the only red one (MR5), announced at once; its
 * action opens the danger dialog, which carries Help.
 */
export function TodayCard({
  kicker,
  title,
  note,
  action,
  progress,
  tone = "band",
  className,
}: {
  kicker: string;
  title: string;
  note?: string;
  action?: ReactNode;
  /** { value: 4 / 6, text: "4/6", label: "4 of 6 done today" } */
  progress?: { value: number; text: string; label: string };
  tone?: "band" | "plain" | "danger";
  className?: string;
}) {
  const body = (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="m-0 text-[0.75rem] font-semibold tracking-[0.12em] uppercase opacity-80">
          {kicker}
        </p>
        <p className="m-0 text-[1.5rem] leading-tight font-semibold tracking-[-0.01em]">{title}</p>
        {note ? <p className="m-0 text-[0.9375rem] opacity-85">{note}</p> : null}
        {action ? <div className="mt-2 flex flex-wrap gap-2">{action}</div> : null}
      </div>
      {progress ? (
        <ProgressRing
          value={progress.value}
          size="l"
          label={progress.label}
          tone={tone === "band" ? "band" : "accent"}
        >
          {progress.text}
        </ProgressRing>
      ) : null}
    </>
  );
  const layout = "flex flex-wrap items-center gap-5";
  if (tone === "band") return <Band className={cn(layout, className)}>{body}</Band>;
  return (
    <section
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        CARD_SURFACE,
        layout,
        FORCED_EDGE,
        tone === "danger"
          ? "bg-pw-emergency text-pw-on-emergency shadow-pw-emergency"
          : "shadow-pw-card",
        className,
      )}
    >
      {body}
    </section>
  );
}

// ─── DayStrip ───────────────────────────────────────────────────────────────────────────────────────

export interface StripDay {
  /** "2026-12-02" */
  iso: string;
  /** "TUE" */
  weekday: string;
  /** "2" */
  day: string;
  /** Spoken in full: "Tuesday 2 December". */
  label: string;
  /** Everything on the plan was done that day: a small tick under the number. */
  done?: boolean;
  today?: boolean;
}

/**
 * Which day you are looking at: a row of days that scrolls sideways, today ringed, the chosen one navy, a small
 * tick under the days whose plan was all done. A radio group: arrow keys move between days, Home and End jump.
 */
export function DayStrip({
  label,
  days,
  value,
  onValueChange,
  className,
}: {
  label: string;
  days: readonly StripDay[];
  value: string;
  onValueChange: (iso: string) => void;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(
    0,
    days.findIndex((d) => d.iso === value),
  );
  const move = (e: KeyboardEvent, i: number) => {
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? i + 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? days.length - 1
              : null;
    if (next === null) return;
    e.preventDefault();
    const j = Math.min(days.length - 1, Math.max(0, next));
    onValueChange(days[j]!.iso);
    refs.current[j]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "-mx-1 flex [scrollbar-width:none] gap-2 overflow-x-auto px-1 py-1 [&>*]:shrink-0",
        className,
      )}
    >
      {days.map((d, i) => {
        const on = d.iso === value;
        return (
          <button
            key={d.iso}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={d.label}
            tabIndex={i === at ? 0 : -1}
            onClick={() => onValueChange(d.iso)}
            onKeyDown={(e) => move(e, i)}
            className={cn(
              "flex w-14 cursor-pointer flex-col items-center gap-1 rounded-[16px] border py-2.5",
              "ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
              on
                ? "bg-pw-band text-pw-on-band border-transparent"
                : "bg-pw-surface text-pw-ink pointer-fine:hover:bg-pw-surface-2 border-pw-line",
              !on && d.today && "border-pw-ink border-2",
              FOCUS,
            )}
          >
            <span className="text-[0.6875rem] font-semibold tracking-[0.08em] opacity-70">
              {d.weekday}
            </span>
            <span className="text-[1.125rem] leading-none font-semibold tabular-nums">{d.day}</span>
            <span
              aria-hidden
              className={cn(
                "grid size-3.5 place-items-center rounded-full",
                d.done
                  ? on
                    ? "bg-pw-on-band text-pw-band"
                    : "bg-pw-accent text-pw-on-accent"
                  : "",
              )}
            >
              {d.done ? <CheckIcon {...ICON} strokeWidth={3.5} className="size-2.5" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─── CarePlan ───────────────────────────────────────────────────────────────────────────────────────

export type CareKind = "dose" | "injection" | "check" | "walk" | "meal";

const KIND_ICON: Record<CareKind, typeof PillIcon> = {
  dose: PillIcon,
  injection: SyringeIcon,
  check: ActivityIcon,
  walk: FootprintsIcon,
  meal: UtensilsIcon,
};

export interface CareItem {
  key: string;
  kind: CareKind;
  /** "Metformin", "Blood sugar check", "Evening walk". */
  label: string;
  /** "08:00" */
  at: string;
  /** "As on your pharmacy label" for a medicine (MR3: never a dose amount here). */
  note?: string;
  done: boolean;
  /** The state in words: "Taken 08:05", "Due", "Later", "Missed". Missed is grey, never red. */
  word: string;
}

/**
 * Today's plan, to tick (from `DayTimeline` and `DoseRow`; after the habit and medicine-reminder references). A
 * header with how far through the day ("4 of 6 done") and a thin bar, then one card per item: its kind as an
 * IconMark, the name, the time and note, the state in words, and a big round tick at the right (44px). Each tick
 * is a real toggle button named for the item. Ticks queue offline in the app (MR13); the kit only reports them.
 */
export function CarePlan({
  label,
  items,
  onToggle,
  progressText,
  tickLabel,
  className,
}: {
  /** The list's name: "Today's plan". */
  label: string;
  items: readonly CareItem[];
  onToggle: (key: string) => void;
  /** "4 of 6 done" */
  progressText?: string;
  /** The tick's name: (item, done) => done ? `Untick ${item.label}` : `Tick ${item.label}, ${item.at}`. */
  tickLabel: (item: CareItem, done: boolean) => string;
  className?: string;
}) {
  const done = items.filter((i) => i.done).length;
  return (
    <section aria-label={label} className={cn("flex min-w-0 flex-col gap-3", className)}>
      {progressText ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-pw-ink text-[0.9375rem] font-semibold">{label}</span>
            <span className="text-pw-ink-2 text-[0.875rem] tabular-nums">{progressText}</span>
          </div>
          <span aria-hidden className="bg-pw-surface-3 block h-1.5 overflow-hidden rounded-full">
            <span
              className="bg-pw-accent ease-expo-out block h-full rounded-full transition-[width] duration-400 motion-reduce:transition-none"
              style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
            />
          </span>
        </div>
      ) : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((it) => {
          const Icon = KIND_ICON[it.kind];
          return (
            <li
              key={it.key}
              className={cn(
                "bg-pw-surface rounded-pw-card shadow-pw-card flex min-h-[4.5rem] items-center gap-3 px-4 py-3",
                "in-data-[density=desk]:min-h-14 in-data-[density=desk]:rounded-[14px] in-data-[density=desk]:py-2",
                FORCED_EDGE,
              )}
            >
              <IconMark tone={it.done ? "soft" : "accent"} shape="square">
                <Icon {...ICON} />
              </IconMark>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  className={cn(
                    "text-[1rem] leading-snug font-semibold",
                    it.done ? "text-pw-ink-2" : "text-pw-ink",
                  )}
                >
                  {it.label}
                </span>
                <span className="text-pw-ink-3 text-[0.8125rem] tabular-nums">
                  {it.at}
                  {it.note ? ` · ${it.note}` : ""}
                </span>
              </div>
              <span className="text-pw-ink-2 shrink-0 text-right text-[0.8125rem] font-medium">
                {it.word}
              </span>
              <button
                type="button"
                aria-pressed={it.done}
                aria-label={tickLabel(it, it.done)}
                onClick={() => onToggle(it.key)}
                className={cn(
                  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-2",
                  "ease-expo-out transition-[background-color,border-color,scale] duration-150 motion-reduce:transition-none pointer-fine:active:scale-95",
                  it.done
                    ? "bg-pw-accent text-pw-on-accent border-pw-accent"
                    : "border-pw-line-strong pointer-fine:hover:border-pw-ink-3 text-transparent",
                  FOCUS,
                )}
              >
                <CheckIcon {...ICON} strokeWidth={3} className="size-5" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ─── WeekTrack ──────────────────────────────────────────────────────────────────────────────────────

export type TrackDay = "done" | "missed" | "off" | "ahead";

/**
 * How the week went, item by item (after the habit-tracker references): one row per medicine or habit, its kind
 * as an IconMark, its name and a quiet streak line ("12 days in a row"), then a dot per day. Done is a ticked
 * accent dot; missed is an empty ring; a day with nothing planned is a small grey dot; days ahead are faint. Today's
 * column is marked. Each dot's meaning is spoken ("Tuesday, done"), so colour is never alone; missed is never red.
 */
export function WeekTrack({
  label,
  dayLabels,
  dayNames,
  today,
  rows,
  words,
  className,
}: {
  label: string;
  /** Short letters over the columns: ["M", "T", "W", "T", "F", "S", "S"]. */
  dayLabels: readonly string[];
  /** Spoken names: ["Monday", …]. */
  dayNames: readonly string[];
  /** The column index of today. */
  today: number;
  rows: readonly {
    key: string;
    kind: CareKind;
    label: string;
    streak?: string;
    days: readonly TrackDay[];
  }[];
  /** Spoken words for each state: { done: "done", missed: "missed", off: "nothing planned", ahead: "to come" }. */
  words: Record<TrackDay, string>;
  className?: string;
}) {
  return (
    // Under 26rem of room each row's dots go under its name, with the day's letter on each dot.
    <div
      className={cn("@container/week grid w-full min-w-0 grid-cols-[minmax(0,40rem)]", className)}
    >
      <section
        aria-label={label}
        className={cn(CARD_SURFACE, "shadow-pw-card flex flex-col gap-1", FORCED_EDGE)}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 pb-1">
          <span className="text-pw-ink text-[0.9375rem] font-semibold">{label}</span>
          <div aria-hidden className="hidden grid-cols-7 gap-1.5 @[26rem]/week:grid">
            {dayLabels.map((d, i) => (
              <span
                key={`${d}${i}`}
                className={cn(
                  "grid w-7 place-items-center text-[0.6875rem] font-semibold",
                  i === today ? "text-pw-ink" : "text-pw-ink-3",
                )}
              >
                {d}
              </span>
            ))}
          </div>
        </div>
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((r) => {
            const Icon = KIND_ICON[r.kind];
            return (
              <li
                key={r.key}
                className="border-pw-line grid grid-cols-1 items-center gap-x-3 gap-y-2 border-t py-2.5 @[26rem]/week:grid-cols-[minmax(0,1fr)_auto]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <IconMark size="s" shape="square">
                    <Icon {...ICON} />
                  </IconMark>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-pw-ink text-[0.9375rem] leading-snug font-semibold">
                      {r.label}
                    </span>
                    {r.streak ? (
                      <span className="text-pw-ink-3 text-[0.75rem]">{r.streak}</span>
                    ) : null}
                  </div>
                </div>
                <ol
                  aria-label={r.label}
                  className="m-0 grid list-none grid-cols-7 justify-between gap-1.5 p-0 @[26rem]/week:justify-normal"
                >
                  {r.days.map((d, i) => (
                    <li key={i} className="flex flex-col items-center gap-1">
                      <span
                        aria-hidden
                        className={cn(
                          "text-[0.625rem] font-semibold @[26rem]/week:hidden",
                          i === today ? "text-pw-ink" : "text-pw-ink-3",
                        )}
                      >
                        {dayLabels[i]}
                      </span>
                      <span className="sr-only">
                        {dayNames[i]}, {words[d]}
                      </span>
                      <span aria-hidden className="grid size-7 place-items-center">
                        <span
                          className={cn(
                            "grid place-items-center rounded-full",
                            d === "done" && "bg-pw-accent text-pw-on-accent size-6",
                            d === "missed" && "border-pw-line-strong size-6 border-2",
                            d === "off" && "bg-pw-surface-3 size-2",
                            d === "ahead" && "border-pw-line size-6 border border-dashed",
                            i === today && "outline-pw-ink outline-2 outline-offset-2",
                          )}
                        >
                          {d === "done" ? (
                            <CheckIcon {...ICON} strokeWidth={3} className="size-3.5" />
                          ) : null}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

// ─── Mood ───────────────────────────────────────────────────────────────────────────────────────────

export type Mood = "good" | "okay" | "low" | "none";

/**
 * A mood face (the phone's `mood-face.tsx`, same paths): good, okay, low, and an empty dashed ring for a day not
 * recorded. Quiet tokens, never amber or green: a mood is not a clinical state. Decorative inside a control that
 * names it; otherwise an image named by `label`.
 */
export function MoodFace({
  mood,
  size = 48,
  label,
  className,
}: {
  mood: Mood;
  size?: number;
  label?: string;
  className?: string;
}) {
  const line = "fill-none stroke-pw-ink [stroke-linecap:round]";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("shrink-0", className)}
    >
      {mood === "good" ? (
        <>
          <circle cx={24} cy={24} r={22} className="fill-pw-accent-soft" />
          <path d="M13.5 21.5 q3.5 -4.5 7 0" strokeWidth={2.6} className={line} />
          <path d="M27.5 21.5 q3.5 -4.5 7 0" strokeWidth={2.6} className={line} />
          <path d="M14 28 q10 11 20 0 z" className="fill-pw-ink" />
        </>
      ) : null}
      {mood === "okay" ? (
        <>
          <circle cx={24} cy={24} r={22} className="fill-pw-info-tint" />
          <circle cx={17} cy={21} r={2.8} className="fill-pw-ink" />
          <circle cx={31} cy={21} r={2.8} className="fill-pw-ink" />
          <path d="M16.5 31.5 L31.5 29.5" strokeWidth={2.6} className={line} />
        </>
      ) : null}
      {mood === "low" ? (
        <>
          <circle cx={24} cy={24} r={22} className="fill-pw-surface-3" />
          <path d="M13 18.5 l6.5 2.5" strokeWidth={2.3} className={line} />
          <path d="M35 18.5 l-6.5 2.5" strokeWidth={2.3} className={line} />
          <circle cx={17.5} cy={24.5} r={2.6} className="fill-pw-ink" />
          <circle cx={30.5} cy={24.5} r={2.6} className="fill-pw-ink" />
          <path d="M17 35 q7 -6.5 14 0" strokeWidth={2.6} className={line} />
        </>
      ) : null}
      {mood === "none" ? (
        <circle
          cx={24}
          cy={24}
          r={21}
          strokeWidth={2}
          strokeDasharray="3 4"
          className="stroke-pw-line-strong fill-none"
        />
      ) : null}
    </svg>
  );
}

/**
 * How are you today: three faces with their words, one to choose (a radio group; arrow keys move). The chosen face
 * grows a little and its card takes the ink's edge; under reduced motion it does not grow. The answer is the
 * patient's; it never changes their care by itself.
 */
export function MoodPicker({
  label,
  options,
  value,
  onValueChange,
  className,
}: {
  label: string;
  /** [{ value: "good", label: "Good" }, { value: "okay", label: "Okay" }, { value: "low", label: "Low" }] */
  options: readonly { value: Exclude<Mood, "none">; label: string }[];
  value: Exclude<Mood, "none"> | null;
  onValueChange: (v: Exclude<Mood, "none">) => void;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <span className="text-pw-ink text-[1rem] font-semibold">{label}</span>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2.5">
        {options.map((o, i) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={i === at ? 0 : -1}
              onClick={() => onValueChange(o.value)}
              onKeyDown={(e) => {
                const d =
                  e.key === "ArrowRight" || e.key === "ArrowDown"
                    ? 1
                    : e.key === "ArrowLeft" || e.key === "ArrowUp"
                      ? -1
                      : 0;
                if (!d) return;
                e.preventDefault();
                const j = (i + d + options.length) % options.length;
                onValueChange(options[j]!.value);
                refs.current[j]?.focus();
              }}
              className={cn(
                "bg-pw-surface flex cursor-pointer flex-col items-center gap-2 rounded-[18px] border-2 px-2 py-3.5",
                "ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
                on ? "border-pw-ink" : "border-pw-line pointer-fine:hover:border-pw-ink-3",
                FOCUS,
              )}
            >
              <MoodFace
                mood={o.value}
                size={52}
                className={cn(
                  "ease-expo-out transition-[scale] duration-250 motion-reduce:transition-none",
                  on && "scale-110 motion-reduce:scale-100",
                )}
              />
              <span className="text-pw-ink text-[0.9375rem] font-semibold">{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── PlateGuide ─────────────────────────────────────────────────────────────────────────────────────

/**
 * The plate guide drawn with Ugandan foods (the phone's plate guide): greens on half, matooke on a quarter, beans
 * on a quarter, in quiet tokens that follow the theme. An image named by `label`; the screen's words explain it.
 */
export function PlateGuide({ size = 120, label }: { size?: number; label: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 82 82"
      role="img"
      aria-label={label}
      className="shrink-0"
    >
      <circle
        cx={41}
        cy={41}
        r={39}
        strokeWidth={2}
        className="fill-pw-surface stroke-pw-line-strong"
      />
      <path d="M41 41 L41 6 A35 35 0 0 0 41 76 Z" className="fill-pw-accent-tint" />
      <path d="M41 41 L41 6 A35 35 0 0 1 76 41 Z" className="fill-pw-info-tint" />
      <path d="M41 41 L76 41 A35 35 0 0 1 41 76 Z" className="fill-pw-place-tint" />
      {(
        [
          [14, 30, -30],
          [20, 48, 20],
          [30, 62, -10],
        ] as const
      ).map(([x, y, r], i) => (
        <path
          key={`leaf${i}`}
          d={`M${x} ${y} c4 -8 12 -8 14 -2 c-3 7 -10 8 -14 2 Z M${x + 1} ${y} l12 -2`}
          strokeWidth={0.8}
          transform={`rotate(${r} ${x + 7} ${y - 2})`}
          className="fill-pw-accent-text stroke-pw-accent-tint"
        />
      ))}
      {[0, 7].map((d) => (
        <path
          key={`m${d}`}
          d={`M${47 + d} ${32 - d} C${50 + d} ${20 - d} ${60 + d} ${14 - d} ${68 + d / 2} ${18 - d / 2} C${60 + d} ${20 - d} ${54 + d} ${26 - d} ${51 + d} ${34 - d} Z`}
          strokeWidth={1}
          strokeLinejoin="round"
          className="fill-pw-surface stroke-pw-info-text"
        />
      ))}
      {(
        [
          [50, 50],
          [57, 47],
          [64, 50],
          [53, 57],
          [60, 55],
          [56, 63],
          [48, 64],
        ] as const
      ).map(([x, y], i) => (
        <ellipse
          key={`b${i}`}
          cx={x}
          cy={y}
          rx={3}
          ry={2}
          transform={`rotate(${i * 25} ${x} ${y})`}
          className="fill-pw-place-text"
        />
      ))}
    </svg>
  );
}
