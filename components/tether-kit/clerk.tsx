"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useId, useState } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  Link2Icon,
  LockIcon,
  MinusIcon,
  OctagonAlertIcon,
  PencilIcon,
  PlusIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "./button";
import { FOCUS, FORCED_EDGE, ICON, ONE_LINE, PRESS, STATE } from "./core";

/**
 * The clerking desk (Set 9 · Tier 4), after the product's v2 desk (docs/emr/clerking-v2/PROMPT-CLERKING-DESK-V2.md
 * §4 and §5) and its engines in lib/clerking. The kit draws; the engines decide. Every word, option and status
 * comes in by props, from the signed catalogue (data/clerking) or the screen:
 *
 *   the frame: steps on top, context left, the section in the middle, flags and note right ... ClerkDesk
 *   the ten sections, each with its one-line status ......................................... ClerkSteps
 *   one section, its number, title and the way on ........................................... ClerkSection
 *   a label in its own column and the answers beside it ..................................... AnswerRow
 *   a property's options (one or many: the engine toggles and clears) ...................... AnswerChip
 *   a count with its unit, and the 0–10 strip ............................................... CountStepper, ScaleStrip
 *   a yes or no (a red flag, a system's item), or the linked answer from the complaint ..... YesNoRow
 *   a complaint, folded to its sentence ..................................................... ComplaintCard
 *   a system in the review, with its status and Nothing else ................................ SystemCard
 *   the flags, worded as the symptom ........................................................ ClerkFlags
 *   the note, written by fixed rules, the current block marked ............................... NoteBlocks
 *   the context: triage, vital signs with their NEWS2 points, results, medicines ............ RailBlock, RailVitals
 *   signing ................................................................................. SignBar
 *
 * Colour: workflow (a step's state, a chosen answer, the current block) is cool, always with a mark and a word. Amber
 * and red are the patient's: a flag (urgent red with an octagon, caution amber with a triangle), a NEWS2 point, a
 * score at or above the signed reference. Nothing here judges: the engines give the flags, statuses and points.
 */

/** A flag or a reading the engine marked for the patient's health: urgent red, caution amber, each with its mark. */
const URGENT = "bg-pw-critical-tint text-pw-critical-text";
const CAUTION = "bg-pw-caution-tint text-pw-caution-text";
/** The same, as a mark's colour alone (the mark sits beside its words). */
const URGENT_MARK = "text-pw-critical-text";
const CAUTION_MARK = "text-pw-caution-text";
const CAUTION_EDGE = "border-pw-caution-text";

const CAPS = "text-[0.6875rem] font-semibold tracking-[0.1em] uppercase";

// ─── ClerkDesk ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The desk's frame: `steps` across the top, then the context rail (17rem), the section (the rest) and the side
 * (24.5rem: flags above the note, signing at its foot). Container queries, not the screen: at 70rem all three
 * columns; from 46rem the section and the side, with the rail under the section; below that one column, the
 * section first, then the side, then the rail.
 */
export function ClerkDesk({
  label,
  head,
  steps,
  rail,
  side,
  children,
  className,
}: {
  /** What the desk is, for screen readers: "Clerking, Patient Three-3". */
  label: string;
  /** Above the steps: the patient band. */
  head?: ReactNode;
  steps: ReactNode;
  rail: ReactNode;
  side: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "bg-pw-bg border-pw-line @container/desk w-full min-w-0 overflow-hidden rounded-[16px] border",
        className,
      )}
    >
      {head ? <div className="bg-pw-surface border-pw-line border-b">{head}</div> : null}
      <div className="bg-pw-surface border-pw-line border-b">{steps}</div>
      <div
        className={cn(
          "grid grid-cols-1",
          "@[46rem]/desk:grid-cols-[minmax(0,1fr)_22rem]",
          "@[64rem]/desk:grid-cols-[15rem_minmax(0,1fr)_21rem]",
          "@[84rem]/desk:grid-cols-[17rem_minmax(0,1fr)_24.5rem]",
        )}
      >
        <aside
          aria-label="Context"
          className={cn(
            "bg-pw-surface border-pw-line order-3 min-w-0 border-t",
            "@[46rem]/desk:order-3 @[46rem]/desk:col-span-1",
            "@[64rem]/desk:order-1 @[64rem]/desk:border-t-0 @[64rem]/desk:border-r",
          )}
        >
          {rail}
        </aside>
        <div className="order-1 min-w-0 p-3 @[46rem]/desk:p-4 @[64rem]/desk:order-2">
          {children}
        </div>
        <div
          className={cn(
            "bg-pw-surface border-pw-line order-2 flex min-w-0 flex-col border-t",
            "@[46rem]/desk:row-span-2 @[46rem]/desk:border-t-0 @[46rem]/desk:border-l",
            "@[64rem]/desk:order-3 @[64rem]/desk:row-span-1",
          )}
        >
          {side}
        </div>
      </div>
    </section>
  );
}

// ─── ClerkSteps ─────────────────────────────────────────────────────────────────────────────────────

/** A step's state from the status engine (lib/clerking/status.ts `Tone`): workflow, so cool fills and its word. */
export type StepTone = "done" | "required" | "partial" | "open";

export interface ClerkStep {
  id: string;
  /** "03" */
  num: string;
  /** "Systems" */
  short: string;
  /** The engine's one line: "9 positive, 2 to do". */
  status: string;
  tone: StepTone;
}

const DOT: Record<StepTone, string> = {
  done: "bg-pw-accent text-pw-on-accent",
  required: "bg-pw-info-tint text-pw-info-text border-pw-info-text border border-dashed",
  partial: "bg-pw-accent-tint text-pw-accent-text border-pw-accent border",
  open: "bg-pw-surface text-pw-ink-2 border-pw-line-strong border",
};

function StepDot({ step, here }: { step: ClerkStep; here: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[1.375rem] shrink-0 place-items-center rounded-full font-mono text-[0.625rem] font-semibold tabular-nums",
        here ? "bg-pw-act text-pw-on-act ring-pw-act/30 ring-4" : DOT[step.tone],
      )}
    >
      {step.tone === "done" && !here ? (
        <CheckIcon {...ICON} strokeWidth={3} className="size-3" />
      ) : (
        step.num
      )}
    </span>
  );
}

/**
 * The section bar (§5.1): the ten sections in their groups, each a 22px mark (a tick when done, its number
 * otherwise; the current one filled), its short name and the engine's one-line status, joined by a line that fills
 * once a step is done; `count` ("6 of 10 done") at the end. Under 76rem only the current step shows its words
 * (the others keep theirs for screen readers); Under 46rem of room it is one button that says where
 * you are ("Step 3 of 10 · Systems") and opens the list. A step is a button with aria-current; its name and status
 * are read together, so the state is never only the mark.
 */
export function ClerkSteps({
  label,
  groups,
  current,
  onPick,
  count,
  stepOf,
}: {
  /** "Sections" */
  label: string;
  groups: readonly { key: string; label: string; steps: readonly ClerkStep[] }[];
  current: string;
  onPick: (id: string) => void;
  /** "6 of 10 done" */
  count: string;
  /** The phone button's words: (3, 10, "Systems") → "Step 3 of 10 · Systems". */
  stepOf: (n: number, total: number, short: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const all = groups.flatMap((g) => g.steps);
  const at = Math.max(
    0,
    all.findIndex((s) => s.id === current),
  );
  const here = all[at];
  const pick = (id: string) => {
    onPick(id);
    setOpen(false);
  };
  return (
    <nav aria-label={label} className="@container/steps w-full min-w-0">
      {/* Wide: every step in a row. */}
      <div className="hidden items-stretch gap-3 px-3 py-2.5 @[46rem]/steps:flex">
        {groups.map((g, gi) => (
          <div
            key={g.key}
            className={cn(
              "flex min-w-0 flex-col gap-1.5",
              gi > 0 && "border-pw-line border-l pl-3",
            )}
            style={{ flexGrow: g.steps.length, flexBasis: 0 }}
          >
            <span className={cn(CAPS, "text-pw-ink-3 px-1.5")}>{g.label}</span>
            <ol className="m-0 flex min-w-0 list-none items-center p-0">
              {g.steps.map((s, i) => {
                const on = s.id === current;
                return (
                  <li
                    key={s.id}
                    className={cn(
                      "flex min-w-0 items-center @[76rem]/steps:flex-1",
                      on ? "flex-none" : "flex-1",
                    )}
                  >
                    <button
                      type="button"
                      aria-current={on ? "step" : undefined}
                      onClick={() => onPick(s.id)}
                      data-tone={s.tone}
                      className={cn(
                        "relative flex min-w-0 items-center gap-2 rounded-[10px] px-1.5 py-1 text-left",
                        "flex-none @[76rem]/steps:flex-1",
                        on && "bg-pw-accent-tint",
                        FOCUS,
                        STATE,
                      )}
                    >
                      <StepDot step={s} here={on} />
                      {/* Between 46 and 76rem only the current step keeps its words; the others are named. */}
                      <span
                        className={cn(
                          "min-w-0 flex-col",
                          on ? "flex" : "sr-only @[76rem]/steps:not-sr-only @[76rem]/steps:flex",
                        )}
                      >
                        <span className="text-pw-ink line-clamp-1 text-[0.8125rem] leading-tight font-semibold">
                          {s.short}
                        </span>
                        <span className="text-pw-ink-2 line-clamp-1 text-[0.6875rem] leading-tight">
                          {s.status}
                        </span>
                      </span>
                    </button>
                    {i < g.steps.length - 1 ? (
                      <span
                        aria-hidden
                        className={cn(
                          "mx-0.5 h-0.5 min-w-2 flex-1 rounded-full @[76rem]/steps:w-3 @[76rem]/steps:flex-none",
                          s.tone === "done" ? "bg-pw-accent" : "bg-pw-line",
                        )}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        <span className="text-pw-ink-2 border-pw-line flex shrink-0 items-center border-l pl-3 font-mono text-[0.75rem] tabular-nums">
          {count}
        </span>
      </div>

      {/* Narrow: where you are, and the list on demand. */}
      <div className="flex flex-col gap-2 px-3 py-2.5 @[46rem]/steps:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className={cn(
              "bg-pw-surface-2 text-pw-ink relative flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[12px] px-3 text-left text-[0.9375rem] font-semibold in-data-[density=desk]:min-h-9 in-data-[density=desk]:text-[0.8125rem]",
              FORCED_EDGE,
              FOCUS,
              STATE,
            )}
          >
            {here ? <StepDot step={here} here /> : null}
            <span className="min-w-0 flex-1">
              {here ? stepOf(at + 1, all.length, here.short) : null}
            </span>
            <ChevronDownIcon
              {...ICON}
              className={cn(
                "ease-expo-out size-4 shrink-0 transition-transform duration-250 motion-reduce:transition-none",
                open && "rotate-180",
              )}
            />
          </button>
          <span className="text-pw-ink-2 shrink-0 font-mono text-[0.75rem] tabular-nums">
            {count}
          </span>
        </div>
        <div id={listId} hidden={!open} className="flex flex-col gap-2">
          {groups.map((g) => (
            <div key={g.key} className="flex flex-col gap-1">
              <span className={cn(CAPS, "text-pw-ink-3 px-1")}>{g.label}</span>
              <ol className="m-0 flex list-none flex-col p-0">
                {g.steps.map((s) => {
                  const on = s.id === current;
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-current={on ? "step" : undefined}
                        onClick={() => pick(s.id)}
                        className={cn(
                          "relative flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-2 text-left in-data-[density=desk]:min-h-9",
                          on && "bg-pw-accent-tint",
                          FOCUS,
                          STATE,
                        )}
                      >
                        <StepDot step={s} here={on} />
                        <span className="text-pw-ink flex-1 text-[0.875rem] font-semibold in-data-[density=desk]:text-[0.8125rem]">
                          {s.short}
                        </span>
                        <span className="text-pw-ink-2 text-right text-[0.8125rem] in-data-[density=desk]:text-[0.75rem]">
                          {s.status}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}

// ─── ClerkSection ───────────────────────────────────────────────────────────────────────────────────

/** One section in the middle: its number in mono, its title, a sentence, "Step 1 of 10", the body and the way on. */
export function ClerkSection({
  num,
  title,
  lede,
  step,
  next,
  children,
}: {
  num: string;
  title: string;
  lede?: string;
  /** "Step 1 of 10" */
  step?: string;
  /** { label: "Next: History", onClick } */
  next?: { label: string; onClick: () => void };
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="bg-pw-surface border-pw-line shadow-pw-card flex min-w-0 flex-col rounded-[14px] border"
    >
      <header className="border-pw-line flex flex-wrap items-start gap-x-4 gap-y-1 border-b px-4 py-3.5">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2
            id={id}
            className="text-pw-ink m-0 flex flex-wrap items-baseline gap-x-2.5 text-[1.0625rem] leading-tight font-semibold"
          >
            <span className="text-pw-accent-text font-mono text-[0.8125rem]">[{num}]</span>
            {title}
          </h2>
          {lede ? <p className="text-pw-ink-2 m-0 text-[0.8125rem] leading-snug">{lede}</p> : null}
        </div>
        {step ? (
          <span className="text-pw-ink-3 pt-0.5 font-mono text-[0.75rem] tabular-nums">{step}</span>
        ) : null}
      </header>
      <div className="flex min-w-0 flex-col gap-3 p-4">{children}</div>
      {next ? (
        <footer className="border-pw-line flex justify-end border-t px-4 py-3">
          <Button tone="primary" size="s" onClick={next.onClick}>
            {next.label}
            <ChevronRightIcon {...ICON} />
          </Button>
        </footer>
      ) : null}
    </section>
  );
}

// ─── AnswerRow, AnswerChip, CountStepper, ScaleStrip ─────────────────────────────────────────────────

/**
 * A property's row (§5.4): the label in its own 92px column and the answers beside it, wrapping; stacked under
 * 22rem of room. With `group` the answers form one group named by the label (chips); without, they name themselves.
 */
export function AnswerRow({
  label,
  group = true,
  children,
  className,
}: {
  label: string;
  group?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("@container/row min-w-0", className)}>
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 gap-1.5",
          "@[22rem]/row:grid-cols-[5.75rem_minmax(0,1fr)] @[22rem]/row:gap-3",
        )}
      >
        <span
          aria-hidden={group || undefined}
          className="text-pw-ink-2 text-[0.8125rem] leading-snug @[22rem]/row:pt-1.5"
        >
          {label}
        </span>
        <div
          role={group ? "group" : undefined}
          aria-label={group ? label : undefined}
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const CHIP =
  "relative inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border px-3 text-[0.9375rem] font-medium leading-tight in-data-[density=desk]:min-h-8 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.8125rem]";

/**
 * One option (one or many): pressed shows a tick on the accent tint, so the chosen ones read without colour. The
 * engine decides what a press does (a single choice toggles, an exclusive option clears the rest).
 */
export function AnswerChip({
  selected,
  onPress,
  disabled,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onPress}
      className={cn(
        CHIP,
        selected
          ? "border-pw-accent bg-pw-accent-tint text-pw-accent-text"
          : "border-pw-line-strong bg-pw-surface text-pw-ink",
        "disabled:text-pw-ink-4 disabled:cursor-not-allowed",
        FOCUS,
        PRESS,
        STATE,
      )}
    >
      {selected ? <CheckIcon {...ICON} strokeWidth={2.6} className="size-3.5 shrink-0" /> : null}
      {children}
    </button>
  );
}

/** − value + for a count (night-time passes) or a duration's number; the arrow keys step too. */
export function CountStepper({
  label,
  value,
  onStep,
  unit,
  words,
  disabled,
}: {
  label: string;
  value: number | null;
  onStep: (delta: 1 | -1) => void;
  unit?: string;
  /** { less: "less", more: "more" }: read as "Nocturia: less". */
  words: { less: string; more: string };
  disabled?: boolean;
}) {
  const keys = (e: KeyboardEvent) => {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") onStep(1);
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") onStep(-1);
    else return;
    e.preventDefault();
  };
  const btn = cn(
    "text-pw-ink-2 relative grid w-11 place-items-center self-stretch disabled:cursor-not-allowed in-data-[density=desk]:w-8",
    FOCUS,
    STATE,
  );
  return (
    <span className="inline-flex items-center gap-2">
      <span
        role="group"
        aria-label={label}
        onKeyDown={keys}
        className="border-pw-line-strong bg-pw-surface inline-flex min-h-11 items-stretch overflow-hidden rounded-[10px] border in-data-[density=desk]:min-h-8"
      >
        <button
          type="button"
          aria-label={`${label}: ${words.less}`}
          disabled={disabled}
          onClick={() => onStep(-1)}
          className={btn}
        >
          <MinusIcon {...ICON} className="size-3.5" />
        </button>
        <output
          aria-live="polite"
          className="text-pw-ink flex min-w-9 items-center justify-center font-mono text-[0.9375rem] font-semibold tabular-nums in-data-[density=desk]:min-w-7 in-data-[density=desk]:text-[0.8125rem]"
        >
          {value ?? "–"}
        </output>
        <button
          type="button"
          aria-label={`${label}: ${words.more}`}
          disabled={disabled}
          onClick={() => onStep(1)}
          className={btn}
        >
          <PlusIcon {...ICON} className="size-3.5" />
        </button>
      </span>
      {unit ? <span className="text-pw-ink-2 text-[0.8125rem]">{unit}</span> : null}
    </span>
  );
}

/**
 * The 0–10 strip, a radio group with the arrow keys. A score at or above `cautionFrom` (a signed reference entry;
 * null when unsigned) is amber with a triangle beside its words: the patient's state, so it may be amber. Tapping
 * the chosen number clears it (the engine does that).
 */
export function ScaleStrip({
  label,
  value,
  onPick,
  cautionFrom,
  words,
  disabled,
}: {
  label: string;
  value: number | undefined;
  onPick: (n: number) => void;
  cautionFrom: number | null;
  /** { none: "Not scored", of: (n) => `${n} out of 10` } */
  words: { none: string; of: (n: number) => string };
  disabled?: boolean;
}) {
  const caution = value !== undefined && cautionFrom !== null && value >= cautionFrom;
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const d =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? -1
          : 0;
    if (!d) return;
    e.preventDefault();
    const next = Math.min(10, Math.max(0, (value ?? (d > 0 ? -1 : 11)) + d));
    if (next !== value) onPick(next);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div role="radiogroup" aria-label={label} onKeyDown={keys} className="flex flex-wrap gap-1">
        {Array.from({ length: 11 }, (_, n) => {
          const on = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={words.of(n)}
              tabIndex={on || (value === undefined && n === 0) ? 0 : -1}
              disabled={disabled}
              onClick={() => onPick(n)}
              className={cn(
                "relative grid size-11 place-items-center rounded-[8px] border font-mono text-[0.875rem] tabular-nums in-data-[density=desk]:size-7 in-data-[density=desk]:text-[0.75rem]",
                on
                  ? caution
                    ? cn(CAUTION_EDGE, "font-semibold", CAUTION)
                    : "border-pw-act bg-pw-act text-pw-on-act font-semibold"
                  : cn(
                      "bg-pw-surface text-pw-ink",
                      cautionFrom !== null && n >= cautionFrom
                        ? "border-pw-line-strong border-dashed"
                        : "border-pw-line",
                    ),
                FOCUS,
                STATE,
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <span
        aria-live="polite"
        className={cn(
          "inline-flex items-center gap-1 text-[0.8125rem]",
          caution ? "text-pw-ink font-semibold" : "text-pw-ink-2",
        )}
      >
        {caution ? <TriangleAlertIcon {...ICON} className={cn(CAUTION_MARK, "size-3.5")} /> : null}
        {value === undefined ? words.none : words.of(value)}
      </span>
    </span>
  );
}

// ─── YesNoRow ───────────────────────────────────────────────────────────────────────────────────────

/**
 * A yes or no (a red flag, a system's item): two buttons with aria-pressed, a tick on yes and a dash on no;
 * tapping the same answer clears it back to not asked (the engine does that). A `linked` answer comes from the
 * complaint and cannot be answered here: it shows its words ("Yes, in complaint") with a link mark instead of the
 * buttons. `restricted` puts a lock and its word after the label. `aside` sits before the buttons (Details).
 */
export function YesNoRow({
  label,
  value,
  onAnswer,
  words,
  linked,
  restricted,
  aside,
  disabled,
}: {
  label: string;
  value: "yes" | "no" | undefined;
  onAnswer: (a: "yes" | "no") => void;
  words: { yes: string; no: string };
  /** "Yes, in complaint" */
  linked?: string;
  /** "Restricted" */
  restricted?: string;
  aside?: ReactNode;
  disabled?: boolean;
}) {
  const btn = (a: "yes" | "no", word: string) => {
    const on = value === a;
    const Icon = a === "yes" ? CheckIcon : MinusIcon;
    return (
      <button
        type="button"
        data-answer={a}
        aria-pressed={on}
        disabled={disabled}
        onClick={() => onAnswer(a)}
        className={cn(
          "relative inline-flex min-h-10 min-w-14 items-center justify-center gap-1 rounded-[8px] px-2.5 text-[0.875rem] in-data-[density=desk]:min-h-7 in-data-[density=desk]:min-w-11 in-data-[density=desk]:text-[0.75rem]",
          on
            ? a === "yes"
              ? "bg-pw-surface text-pw-accent-text shadow-pw-card font-semibold"
              : "bg-pw-surface text-pw-ink shadow-pw-card font-semibold"
            : "text-pw-ink-3",
          FOCUS,
          STATE,
        )}
      >
        {on ? <Icon {...ICON} strokeWidth={2.6} className="size-3" /> : null}
        {word}
      </button>
    );
  };
  return (
    <div
      data-yesno=""
      className="border-pw-line flex min-h-12 items-center justify-between gap-3 border-b py-1 last:border-b-0 in-data-[density=desk]:min-h-10"
    >
      <span className="text-pw-ink inline-flex min-w-0 flex-wrap items-center gap-1.5 text-[0.9375rem] leading-snug in-data-[density=desk]:text-[0.8125rem]">
        {label}
        {restricted ? (
          <span className="text-pw-ink-3 inline-flex items-center gap-1 text-[0.75rem]">
            <LockIcon {...ICON} className="size-3" />
            {restricted}
          </span>
        ) : null}
      </span>
      <span className="inline-flex shrink-0 items-center gap-2">
        {aside}
        {linked ? (
          <span
            data-linked=""
            className={cn(
              "bg-pw-accent-tint text-pw-accent-text inline-flex min-h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[0.8125rem] font-semibold in-data-[density=desk]:min-h-7 in-data-[density=desk]:text-[0.75rem]",
              ONE_LINE,
            )}
          >
            <Link2Icon {...ICON} className="size-3.5" />
            {linked}
          </span>
        ) : (
          <span
            role="group"
            aria-label={label}
            className="bg-pw-surface-2 inline-flex rounded-[10px] p-0.5"
          >
            {btn("yes", words.yes)}
            {btn("no", words.no)}
          </span>
        )}
      </span>
    </div>
  );
}

// ─── ComplaintCard ──────────────────────────────────────────────────────────────────────────────────

/**
 * A presenting complaint (§5.3): its name, how long, and the engine's sentence of its answers, one line when
 * folded; Properties opens the editor under it and Done folds it again. Remove is named with the complaint. `flags`
 * (the badges for this complaint) sit under the head on a phone, where the Flags list is out of sight.
 */
export function ComplaintCard({
  title,
  duration,
  summary,
  open,
  onToggle,
  words,
  onRemove,
  flags,
  children,
}: {
  title: string;
  /** "2 months" */
  duration?: string;
  /** The engine's sentence: "lower back · gradual · dull, aching …" */
  summary?: string;
  open: boolean;
  onToggle: () => void;
  /** { open: "Properties", close: "Done", remove: "Remove" } */
  words: { open: string; close: string; remove: string };
  onRemove?: () => void;
  flags?: ReactNode;
  children?: ReactNode;
}) {
  const bodyId = useId();
  return (
    <article
      className={cn(
        "border-pw-line flex min-w-0 flex-col overflow-hidden rounded-[12px] border",
        open ? "bg-pw-surface" : "bg-pw-surface-2",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h3 className="text-pw-ink m-0 text-[0.9375rem] font-semibold">{title}</h3>
          {duration ? (
            <span className="text-pw-ink font-mono text-[0.8125rem] tabular-nums">{duration}</span>
          ) : null}
          {summary ? (
            <span className="text-pw-ink-2 line-clamp-1 min-w-0 flex-1 basis-40 text-[0.8125rem]">
              {summary}
            </span>
          ) : null}
        </div>
        <span className="flex shrink-0 items-center gap-1.5">
          <Button
            tone={open ? "soft" : "outline"}
            size="s"
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
          >
            {open ? words.close : words.open}
          </Button>
          {onRemove ? (
            <button
              type="button"
              aria-label={`${words.remove}: ${title}`}
              onClick={onRemove}
              className={cn(
                "text-pw-ink-2 relative grid size-11 place-items-center rounded-full in-data-[density=desk]:size-8",
                FOCUS,
                STATE,
              )}
            >
              <XIcon {...ICON} className="size-4" />
            </button>
          ) : null}
        </span>
      </div>
      {flags ? <div className="px-3.5 pb-2.5">{flags}</div> : null}
      <div
        id={bodyId}
        hidden={!open}
        className="border-pw-line flex flex-col gap-2.5 border-t px-3.5 py-3"
      >
        {children}
      </div>
    </article>
  );
}

// ─── SystemCard ─────────────────────────────────────────────────────────────────────────────────────

/** The review's status per system (lib/clerking/status.ts `systemStatuses`), in the engine's words. */
export function SystemCard({
  label,
  status,
  tone,
  open,
  onToggle,
  nothingElse,
  children,
}: {
  label: string;
  /** "Not reviewed", "Nothing to report", "2 positive" */
  status: string;
  tone: StepTone;
  open: boolean;
  onToggle: () => void;
  /** { label: "Nothing else", onClick }: every item not yet answered becomes no. */
  nothingElse?: { label: string; onClick: () => void };
  /** The items, as YesNoRows. */
  children: ReactNode;
}) {
  const bodyId = useId();
  return (
    <article className="border-pw-line bg-pw-surface @container/sys flex min-w-0 flex-col overflow-hidden rounded-[12px] border">
      <div className="flex min-w-0 items-center gap-2 pr-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className={cn(
            "relative flex min-h-12 min-w-0 flex-1 items-center gap-2.5 px-3.5 text-left in-data-[density=desk]:min-h-11",
            FOCUS,
            STATE,
          )}
        >
          <StepDot step={{ id: label, num: "", short: label, status, tone }} here={false} />
          <span className="text-pw-ink flex-1 text-[0.9375rem] font-semibold in-data-[density=desk]:text-[0.875rem]">
            {label}
          </span>
          <span
            className={cn(
              "text-[0.8125rem] in-data-[density=desk]:text-[0.75rem]",
              tone === "done" ? "text-pw-ink" : "text-pw-ink-2",
            )}
          >
            {status}
          </span>
          <ChevronDownIcon
            {...ICON}
            className={cn(
              "text-pw-ink-2 ease-expo-out size-4 shrink-0 transition-transform duration-250 motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
        {nothingElse && open ? (
          <Button tone="quiet" size="s" onClick={nothingElse.onClick}>
            {nothingElse.label}
          </Button>
        ) : null}
      </div>
      <div
        id={bodyId}
        hidden={!open}
        className="border-pw-line grid grid-cols-1 gap-x-6 border-t px-3.5 py-1 @[40rem]/sys:grid-cols-2"
      >
        {children}
      </div>
    </article>
  );
}

// ─── ClerkFlags ─────────────────────────────────────────────────────────────────────────────────────

/** A badge from the flag engine (lib/clerking/flags.ts `toBadges`): merged by wording, the most severe level. */
export interface ClerkBadge {
  label: string;
  level: "urgent" | "caution";
  reasons: readonly { where: string; reason: string }[];
  restricted?: boolean;
}

/**
 * The Flags panel (§5.9): the one place the desk's flags live, each worded as the symptom. Urgent is red with an
 * octagon, caution amber with a triangle, and each says its level to a screen reader. Pressing one shows its
 * reasons with where each came from, and Go to (the section) when the caller gives `onGo`. Decision support only:
 * nothing here blocks, orders or writes.
 */
export function ClerkFlags({
  title,
  badges,
  words,
  onGo,
}: {
  /** "Flags" */
  title: string;
  badges: readonly ClerkBadge[];
  /** { empty: "Nothing flagged so far.", urgent: "Urgent", caution: "Needs attention", restricted: "Restricted",
   *  go: "Go to the answer" } */
  words: { empty: string; urgent: string; caution: string; restricted: string; go?: string };
  onGo?: (badge: ClerkBadge) => void;
}) {
  const id = useId();
  const [shown, setShown] = useState<string | null>(null);
  const urgent = badges.filter((b) => b.level === "urgent").length;
  const Count = urgent ? OctagonAlertIcon : TriangleAlertIcon;
  const open = badges.find((b) => b.label === shown);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2.5 px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-pw-ink m-0 text-[0.9375rem] font-semibold">
          {title}
        </h2>
        {badges.length ? (
          <span
            className={cn(
              "inline-flex min-h-6 items-center gap-1 rounded-full px-2 font-mono text-[0.75rem] font-semibold tabular-nums",
              urgent ? URGENT : CAUTION,
            )}
          >
            <Count {...ICON} strokeWidth={2.2} className="size-3.5" />
            {badges.length}
            <span className="sr-only">{`, ${urgent} ${words.urgent}`}</span>
          </span>
        ) : null}
      </div>
      {badges.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {badges.map((b) => {
            const Icon = b.level === "urgent" ? OctagonAlertIcon : TriangleAlertIcon;
            const on = shown === b.label;
            return (
              <li key={b.label}>
                <button
                  type="button"
                  data-level={b.level}
                  aria-expanded={on}
                  onClick={() => setShown(on ? null : b.label)}
                  className={cn(
                    "relative inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-semibold in-data-[density=desk]:min-h-7 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.75rem]",
                    b.level === "urgent" ? URGENT : CAUTION,
                    on && "ring-offset-pw-surface ring-2 ring-current ring-offset-1",
                    ONE_LINE,
                    FOCUS,
                    STATE,
                  )}
                >
                  <Icon {...ICON} strokeWidth={2.2} className="size-3.5 shrink-0" />
                  {b.label}
                  {b.restricted ? (
                    <>
                      <LockIcon {...ICON} className="size-3 shrink-0" />
                      <span className="sr-only">{`, ${words.restricted}`}</span>
                    </>
                  ) : null}
                  <span className="sr-only">
                    {`, ${b.level === "urgent" ? words.urgent : words.caution}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-pw-ink-2 m-0 text-[0.8125rem]">{words.empty}</p>
      )}
      {open ? (
        <div
          role="status"
          className="bg-pw-surface-2 flex flex-col gap-2 rounded-[12px] px-3 py-2.5"
        >
          <span className="text-pw-ink inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold">
            {open.level === "urgent" ? (
              <OctagonAlertIcon {...ICON} className={cn(URGENT_MARK, "size-3.5")} />
            ) : (
              <TriangleAlertIcon {...ICON} className={cn(CAUTION_MARK, "size-3.5")} />
            )}
            {open.label} · {open.level === "urgent" ? words.urgent : words.caution}
          </span>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {open.reasons.map((r) => (
              <li key={`${r.where}:${r.reason}`} className="flex flex-col">
                <span className={cn(CAPS, "text-pw-ink-3")}>{r.where}</span>
                <span className="text-pw-ink text-[0.8125rem] leading-snug">{r.reason}</span>
              </li>
            ))}
          </ul>
          {onGo && words.go ? (
            <Button tone="outline" size="s" onClick={() => onGo(open)} className="self-start">
              {words.go}
              <ChevronRightIcon {...ICON} />
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

// ─── NoteBlocks ─────────────────────────────────────────────────────────────────────────────────────

export interface NoteBlock {
  key: string;
  head: string;
  text: string;
  /** The clinician's own text: it no longer updates. */
  edited?: boolean;
}

/**
 * The note (§5.10), written from the answers by fixed rules (lib/clerking/compose.ts): one block per part, the
 * current section's block on a cool tint with a ring (never a bar) and aria-current. Edit text hands the current
 * block to the clinician: a box with "Edited, will not update" and Undo edits.
 */
export function NoteBlocks({
  title,
  intro,
  blocks,
  current,
  words,
  onEdit,
  editable = true,
}: {
  /** "Note" */
  title: string;
  intro?: string;
  blocks: readonly NoteBlock[];
  current?: string;
  /** { edit: "Edit text", edited: "Edited, will not update", undo: "Undo edits", empty: "Nothing written yet." } */
  words: { edit: string; edited: string; undo: string; empty: string };
  /** Set (string) or hand back (null) a block's text. */
  onEdit?: (key: string, text: string | null) => void;
  editable?: boolean;
}) {
  const id = useId();
  const cur = blocks.find((b) => b.key === current);
  return (
    <section aria-labelledby={id} className="flex min-h-0 flex-col gap-2.5 px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-pw-ink m-0 text-[0.9375rem] font-semibold">
          {title}
        </h2>
        {onEdit && editable && cur && !cur.edited ? (
          <Button tone="quiet" size="s" onClick={() => onEdit(cur.key, cur.text)}>
            <PencilIcon {...ICON} />
            {words.edit}
          </Button>
        ) : null}
      </div>
      {intro ? <p className="text-pw-ink-2 m-0 text-[0.8125rem] leading-snug">{intro}</p> : null}
      {blocks.length ? (
        <div className="flex flex-col gap-1">
          {blocks.map((b) => {
            const here = b.key === current;
            return (
              <div
                key={b.key}
                data-block={b.key}
                aria-current={here ? "true" : undefined}
                className={cn(
                  "-mx-2 flex flex-col gap-1 rounded-[10px] px-2 py-2",
                  here && "bg-pw-info-tint ring-pw-info-text/25 ring-1",
                )}
              >
                <h3 className={cn(CAPS, "m-0", here ? "text-pw-info-text" : "text-pw-ink-3")}>
                  {b.head}
                </h3>
                {b.edited ? (
                  <>
                    <textarea
                      aria-label={b.head}
                      value={b.text}
                      disabled={!editable}
                      rows={Math.min(12, Math.max(3, Math.ceil(b.text.length / 44)))}
                      onChange={(e) => onEdit?.(b.key, e.target.value)}
                      className={cn(
                        "border-pw-line-strong bg-pw-surface text-pw-ink w-full rounded-[10px] border px-2.5 py-2 text-[0.875rem] leading-relaxed",
                        FOCUS,
                      )}
                    />
                    <span className="text-pw-ink-2 inline-flex flex-wrap items-center gap-x-2 text-[0.75rem]">
                      {words.edited}
                      {editable && onEdit ? (
                        <button
                          type="button"
                          onClick={() => onEdit(b.key, null)}
                          className={cn(
                            "text-pw-accent-text rounded-[4px] font-semibold underline-offset-2 hover:underline",
                            FOCUS,
                          )}
                        >
                          {words.undo}
                        </button>
                      ) : null}
                    </span>
                  </>
                ) : (
                  <p className="text-pw-ink m-0 text-[0.875rem] leading-relaxed whitespace-pre-wrap in-data-[density=desk]:text-[0.8125rem]">
                    {b.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-pw-ink-2 m-0 text-[0.8125rem]">{words.empty}</p>
      )}
    </section>
  );
}

// ─── SignBar ────────────────────────────────────────────────────────────────────────────────────────

/**
 * The foot of the side column: what signing still needs ("Required 2 of 3", a tick once all are met, a dashed ring
 * until then), Sign note and Complete visit. A sign that waits says why in its disabled reason.
 */
export function SignBar({
  status,
  ready,
  sign,
  other,
}: {
  /** "Required 3 of 3" */
  status: string;
  ready: boolean;
  /** { label: "Sign note", onClick, waiting?: "Answer the presenting complaint first" } */
  sign: { label: string; onClick?: () => void; waiting?: string };
  other?: { label: string; onClick?: () => void };
}) {
  return (
    <div className="border-pw-line bg-pw-surface mt-auto flex flex-col gap-2.5 border-t px-4 py-3">
      <span
        role="status"
        className={cn(
          "inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold",
          ready ? "text-pw-accent-text" : "text-pw-ink-2",
        )}
      >
        {ready ? (
          <CheckIcon {...ICON} strokeWidth={2.6} className="size-3.5" />
        ) : (
          <span aria-hidden className="border-pw-ink-3 size-3 rounded-full border border-dashed" />
        )}
        {status}
      </span>
      <div className="flex flex-wrap gap-2">
        <Button
          tone="primary"
          size="m"
          className="flex-1"
          disabledReason={ready ? undefined : sign.waiting}
          onClick={sign.onClick}
        >
          {sign.label}
        </Button>
        {other ? (
          <Button tone="outline" size="m" onClick={other.onClick}>
            {other.label}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

// ─── The rail ───────────────────────────────────────────────────────────────────────────────────────

/** A block of the context rail (§4.2): its title, an aside (a time in mono), and its body. */
export function RailBlock({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-pw-line flex flex-col gap-2 border-b px-4 py-3.5 last:border-b-0"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-pw-ink m-0 text-[0.875rem] font-semibold">
          {title}
        </h2>
        {aside ? (
          <span className="text-pw-ink-3 font-mono text-[0.75rem] tabular-nums">{aside}</span>
        ) : null}
      </div>
      <div className="text-pw-ink flex flex-col gap-1.5 text-[0.8125rem] leading-snug">
        {children}
      </div>
    </section>
  );
}

export interface RailVital {
  key: string;
  label: string;
  /** "110/73"; null when not recorded. */
  value: string | null;
  unit?: string;
  /** NEWS2 points from the engine: 1–2 amber, 3 red (a single parameter scoring 3), with the number. */
  points?: number;
  /** "Air or oxygen?": what is missing for a full score. */
  note?: string;
}

/**
 * The vital signs in the rail, each with its NEWS2 points from the engine as a numbered square: 1 or 2 amber,
 * 3 red, the number always in it and spoken ("1 NEWS2 point"). A missing value says its words.
 */
export function RailVitals({
  vitals,
  words,
}: {
  vitals: readonly RailVital[];
  /** { missing: "Not recorded", points: (n) => `${n} NEWS2 points` } */
  words: { missing: string; points: (n: number) => string };
}) {
  return (
    <dl className="m-0 flex flex-col">
      {vitals.map((v) => (
        <div
          key={v.key}
          className="border-pw-line grid grid-cols-[minmax(0,1fr)_auto_1.375rem] items-baseline gap-x-2 border-b py-1.5 last:border-b-0"
        >
          <dt className="text-pw-ink-2">{v.label}</dt>
          <dd className="m-0 text-right">
            {v.value === null ? (
              <span className="text-pw-ink-3">{words.missing}</span>
            ) : (
              <>
                <span className="text-pw-ink font-mono font-semibold tabular-nums">{v.value}</span>
                {v.unit ? (
                  <span className="text-pw-ink-3 ml-1 text-[0.75rem]">{v.unit}</span>
                ) : null}
              </>
            )}
            {v.note ? <span className="text-pw-ink-2 block text-[0.75rem]">{v.note}</span> : null}
          </dd>
          <dd className="m-0 self-start pt-0.5">
            {v.points ? (
              <span
                className={cn(
                  "grid size-[1.375rem] place-items-center rounded-[6px] font-mono text-[0.75rem] font-semibold",
                  v.points >= 3 ? URGENT : CAUTION,
                )}
              >
                <span aria-hidden>{v.points}</span>
                <span className="sr-only">{words.points(v.points)}</span>
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
