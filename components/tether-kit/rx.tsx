"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  CircleDashedIcon,
  InfoIcon,
  OctagonAlertIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON, PRESS, STATE } from "./core";

/**
 * Prescribing (Set 9 · Tier 4; after the medicine-card, schedule and pill-reminder references in
 * docs/tether-kit/research/prescribing.md). The pieces of the one Prescribe (ADRs 0186 and 0187, PRESCRIBE_V2) over
 * the prescribing engine in `lib/prescribing`:
 *
 *   what the dose depends on, before anything else ..... RxFacts
 *   the formulary, by class ............................ DrugList
 *   the signed regimens for this patient, or none ...... RegimenPick
 *   what was changed from the regimen .................. ChangedFrom
 *   the prescription as it will read ................... WillRead
 *   a check that needs an answer ....................... RxCheck (answers: FollowUp)
 *   the checks that need none .......................... CheckRest
 *   a line in the prescription ......................... RxLine
 *   a fluid's rate, worked out ......................... RateReadout
 *
 * The kit judges nothing and proposes no dose. `resolveRegimens` offers a regimen only from a verified, CSO-signed
 * dose; `planChecks` decides every check; `willRead` writes the sentence. Every word comes from the engine or the
 * screen. Amber marks the patient's safety only (an allergy, a check that fired), always with its icon and words; red
 * is not used here.
 */

const KICKER = "text-pw-ink-2 m-0 text-[0.75rem] font-semibold tracking-[0.12em] uppercase";

// ─── RxFacts ────────────────────────────────────────────────────────────────────────────────────────

export interface RxFact {
  key: string;
  /** "58 kg · triage, 23:10", "Allergies: Cephalosporins (rash)", "Kidney function not recorded". */
  label: ReactNode;
  /** `caution`: a fact about the patient's safety (amber, with a warning mark). `gap`: not recorded (dashed). */
  tone?: "plain" | "caution" | "gap";
  icon?: ReactNode;
}

/**
 * What the dose depends on, in one row above everything else (after the attribute tiles on medicine cards): age band,
 * weight with where and when it was taken, kidney function, allergies, pregnancy. A fact not recorded is a dashed
 * chip that says so in words; an allergy or a missing safety fact the screen marks `caution` is amber with a mark.
 */
export function RxFacts({
  label,
  facts,
  hideLabel = true,
  className,
}: {
  /** "What the dose depends on" */
  label: string;
  facts: readonly RxFact[];
  hideLabel?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-2", className)}>
      <h3 id={id} className={cn(KICKER, hideLabel && "sr-only")}>
        {label}
      </h3>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {facts.map((f) => {
          const tone = f.tone ?? "plain";
          const mark =
            tone === "caution" ? (
              <TriangleAlertIcon {...ICON} className="size-4 shrink-0" />
            ) : tone === "gap" ? (
              <CircleDashedIcon {...ICON} className="size-4 shrink-0" />
            ) : f.icon ? (
              <span className="text-pw-ink-3 grid shrink-0 place-items-center [&>svg]:size-4">
                {f.icon}
              </span>
            ) : null;
          return (
            <li
              key={f.key}
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-[0.875rem] leading-snug font-semibold in-data-[density=desk]:min-h-7 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.8125rem]",
                tone === "caution"
                  ? "bg-pw-caution-tint text-pw-caution-text"
                  : tone === "gap"
                    ? "border-pw-line-strong text-pw-ink-2 border border-dashed"
                    : "bg-pw-surface-2 text-pw-ink",
              )}
            >
              {mark}
              <span>{f.label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ─── DrugList ───────────────────────────────────────────────────────────────────────────────────────

export interface DrugItem {
  id: string;
  /** The generic name, never a brand. */
  name: string;
  /** "Cephalosporins, third generation · Powder for injection" */
  detail?: string;
  /** A small icon for the form, in a tinted square. */
  mark?: ReactNode;
  /** The reference state in words: "Signed emergency formulary" (signed) or "Not verified". */
  reference?: { text: string; signed: boolean };
  /** "Stock: not linked", "In stock at the ward". */
  aside?: string;
}

/**
 * The formulary, by class (after the medicine lists in the references: a mark, the name large, one quiet line). Each
 * drug is a toggle that chooses it; its reference state is a tag in words, accent when a signed regimen exists and a
 * dashed outline when not; the stock line sits under it.
 */
export function DrugList({
  label,
  groups,
  selected,
  onSelect,
  hideLabel,
  empty,
  className,
}: {
  label: string;
  groups: readonly { key: string; label: string; note?: ReactNode; drugs: readonly DrugItem[] }[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  hideLabel?: boolean;
  /** Said when no group has a drug ("Nothing matches. Try the generic name."). */
  empty?: string;
  className?: string;
}) {
  const id = useId();
  const any = groups.some((g) => g.drugs.length);
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-4", className)}>
      <h3 id={id} className={cn(KICKER, hideLabel && "sr-only")}>
        {label}
      </h3>
      {!any && empty ? <p className="text-pw-ink-3 m-0 text-[0.9375rem]">{empty}</p> : null}
      {groups
        .filter((g) => g.drugs.length)
        .map((g) => (
          <div key={g.key} className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h4 className="text-pw-ink m-0 text-[0.875rem] font-semibold">{g.label}</h4>
              {g.note}
            </div>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {g.drugs.map((d) => {
                const on = selected === d.id;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => onSelect?.(d.id)}
                      className={cn(
                        "relative flex w-full items-start gap-3 rounded-[14px] border px-3 py-2.5 text-left in-data-[density=desk]:rounded-[10px] in-data-[density=desk]:px-2.5 in-data-[density=desk]:py-1.5",
                        on
                          ? "border-pw-act bg-pw-surface ring-pw-act ring-1"
                          : "border-pw-line bg-pw-surface",
                        FOCUS,
                        PRESS,
                        STATE,
                      )}
                    >
                      {d.mark ? (
                        <span
                          aria-hidden
                          className="bg-pw-accent-tint text-pw-accent-text grid size-10 shrink-0 place-items-center rounded-[12px] in-data-[density=desk]:size-8 in-data-[density=desk]:rounded-[9px] [&>svg]:size-5 in-data-[density=desk]:[&>svg]:size-4"
                        >
                          {d.mark}
                        </span>
                      ) : null}
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-pw-ink text-[1rem] leading-snug font-semibold in-data-[density=desk]:text-[0.875rem]">
                          {d.name}
                        </span>
                        {d.detail ? (
                          <span className="text-pw-ink-3 text-[0.8125rem] leading-snug in-data-[density=desk]:text-[0.75rem]">
                            {d.detail}
                          </span>
                        ) : null}
                        {d.reference || d.aside ? (
                          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                            {d.reference ? (
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[0.75rem] leading-snug font-semibold",
                                  d.reference.signed
                                    ? "bg-pw-accent-tint text-pw-accent-text"
                                    : "border-pw-line-strong text-pw-ink-2 border border-dashed",
                                )}
                              >
                                {d.reference.text}
                              </span>
                            ) : null}
                            {d.aside ? (
                              <span className="text-pw-ink-3 text-[0.75rem] leading-snug">
                                {d.aside}
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
    </section>
  );
}

// ─── RegimenPick ────────────────────────────────────────────────────────────────────────────────────

export interface RegimenOption {
  id: string;
  /** The indication, in words: "Severe hypoglycaemia, with IV access". */
  title: string;
  /** "applies to this patient" */
  applies?: string;
  /** The dose large: "150 mL of 10%", "20 mL/kg". Absent when it cannot be worked out. */
  dose?: string;
  /** "IV over 10–15 min · Once (stat)" */
  how?: string;
  /** The arithmetic, in words: "2 mL/kg × 20 kg = 40 mL". */
  working?: string;
  /** What happens next, in the source's words. */
  then?: string;
  /** Why the dose is not worked out: "no weight in the vitals, so the dose is not worked out." */
  unresolved?: string;
}

/**
 * The signed regimens for this patient (`resolveRegimens`), as cards to choose one (real radios): the indication, the
 * dose large, how and how often, the working, what next. With none, a dashed box says so ("No verified regimen yet:
 * type the dose.") and the prescriber types the dose; the kit never fills one in.
 */
export function RegimenPick({
  label,
  options,
  value,
  onValueChange,
  empty,
  note,
  className,
}: {
  /** "Formulary regimens for this patient" */
  label: string;
  options: readonly RegimenOption[];
  value: string | null;
  onValueChange: (id: string) => void;
  /** The engine's sentence when there is no regimen. */
  empty: string;
  /** The engine's note: "The source gives no separate older-adult dose: the adult regimen is shown." */
  note?: string | null;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn("m-0 flex min-w-0 flex-col gap-2 border-0 p-0", className)}>
      <legend className="text-pw-ink mb-2 p-0 text-[0.9375rem] font-semibold">{label}</legend>
      {options.length ? (
        <div className="flex flex-col gap-2">
          {options.map((o) => {
            const on = value === o.id;
            return (
              <label
                key={o.id}
                className={cn(
                  "relative flex cursor-pointer flex-col gap-1.5 rounded-[16px] border p-4 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-3",
                  "has-[:focus-visible]:outline-pw-focus has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
                  on
                    ? "border-pw-act bg-pw-surface ring-pw-act ring-1"
                    : "border-pw-line bg-pw-surface",
                  PRESS,
                  STATE,
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={o.id}
                  checked={on}
                  onChange={() => onValueChange(o.id)}
                  className="sr-only"
                />
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full border-2",
                      on ? "border-pw-act" : "border-pw-line-strong",
                    )}
                  >
                    <span
                      className={cn(
                        "bg-pw-act size-2.5 rounded-full",
                        "ease-expo-out transition-transform duration-150 motion-reduce:transition-none",
                        on ? "scale-100" : "scale-0",
                      )}
                    />
                  </span>
                  <span className="text-pw-ink text-[0.9375rem] font-semibold">{o.title}</span>
                  {o.applies ? (
                    <span className="bg-pw-accent-tint text-pw-accent-text rounded-full px-2 py-0.5 text-[0.75rem] font-semibold">
                      {o.applies}
                    </span>
                  ) : null}
                </span>
                {o.dose ? (
                  <span className="text-pw-ink text-[1.5rem] leading-tight font-semibold tracking-[-0.01em] tabular-nums in-data-[density=desk]:text-[1.25rem]">
                    {o.dose}
                  </span>
                ) : null}
                {o.how ? <span className="text-pw-ink-2 text-[0.875rem]">{o.how}</span> : null}
                {o.working ? (
                  <span className="text-pw-ink-2 font-mono text-[0.8125rem] tabular-nums">
                    {o.working}
                  </span>
                ) : null}
                {o.unresolved ? (
                  <span className="text-pw-ink-2 flex items-start gap-1.5 text-[0.875rem]">
                    <CircleDashedIcon {...ICON} className="mt-0.5 size-4 shrink-0" />
                    {o.unresolved}
                  </span>
                ) : null}
                {o.then ? <span className="text-pw-ink-3 text-[0.8125rem]">{o.then}</span> : null}
              </label>
            );
          })}
        </div>
      ) : (
        <p className="border-pw-line-strong text-pw-ink-2 m-0 flex items-center gap-2 rounded-[16px] border border-dashed px-4 py-3 text-[0.9375rem] in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:text-[0.875rem]">
          <CircleDashedIcon {...ICON} className="size-4 shrink-0" />
          {empty}
        </p>
      )}
      {note ? <p className="text-pw-ink-2 m-0 text-[0.875rem]">{note}</p> : null}
    </fieldset>
  );
}

// ─── ChangedFrom ────────────────────────────────────────────────────────────────────────────────────

/**
 * What the prescriber changed from the regimen they chose (`regimenEdits`): each field with the regimen's value struck
 * through and the new one after an arrow, and one way back (the screen's "Use the regimen"). Polite live region, so a
 * change is heard. `wasWord` and `nowWord` are read before each value for screen readers ("was", "now").
 */
export function ChangedFrom({
  label,
  edits,
  wasWord,
  nowWord,
  action,
  className,
}: {
  /** "Changed from the regimen" */
  label: string;
  edits: readonly { field: string; from: string; to: string }[];
  wasWord: string;
  nowWord: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={className}>
      {edits.length ? (
        <div className="bg-pw-surface-2 flex flex-col gap-2 rounded-[14px] p-3">
          <span className="text-pw-ink text-[0.875rem] font-semibold">{label}</span>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {edits.map((e) => (
              <li
                key={e.field}
                className="text-pw-ink flex flex-wrap items-center gap-x-2 text-[0.9375rem] tabular-nums"
              >
                <span className="text-pw-ink-2 min-w-[5.5rem] text-[0.8125rem] font-semibold">
                  {e.field}
                </span>
                <del className="text-pw-ink-3 decoration-pw-ink-3">
                  <span className="sr-only">{wasWord} </span>
                  {e.from}
                </del>
                <ArrowRightIcon {...ICON} className="text-pw-ink-3 size-4" />
                <ins className="font-semibold no-underline">
                  <span className="sr-only">{nowWord} </span>
                  {e.to}
                </ins>
              </li>
            ))}
          </ul>
          {action ? <div className="flex">{action}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

// ─── WillRead ───────────────────────────────────────────────────────────────────────────────────────

/**
 * The prescription as it will read in the note (`willRead`), large, as the references' "I take 1 pill at 8:00 AM",
 * then its parts as small tiles (after the medicine cards' Amount, This month, Cause). Polite live region: the
 * sentence is heard as it changes. A blank dose reads as the engine writes it ("[dose] mg").
 */
export function WillRead({
  label,
  text,
  facts,
  footer,
  className,
}: {
  /** "Will read" */
  label: string;
  text: string;
  facts?: readonly { label: string; value: string }[];
  /** "Older adult · 58 kg, 23:10, triage" */
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card @container/rx flex flex-col gap-3 p-4 in-data-[density=desk]:p-3",
        FORCED_EDGE,
        className,
      )}
    >
      <h3 className={KICKER}>{label}</h3>
      <p
        aria-live="polite"
        className="text-pw-ink m-0 text-[1.25rem] leading-snug font-semibold tracking-[-0.01em] in-data-[density=desk]:text-[1.0625rem]"
      >
        {text}
      </p>
      {facts && facts.length ? (
        <dl className="m-0 grid grid-cols-2 gap-2 @[30rem]/rx:grid-cols-4">
          {facts.map((f) => (
            <div
              key={f.label}
              className="bg-pw-surface-2 flex flex-col gap-0.5 rounded-[12px] p-2.5"
            >
              <dt className="text-pw-ink-3 text-[0.75rem] font-semibold">{f.label}</dt>
              <dd className="text-pw-ink m-0 text-[0.9375rem] font-semibold tabular-nums">
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {footer ? <p className="text-pw-ink-2 m-0 text-[0.8125rem]">{footer}</p> : null}
    </section>
  );
}

// ─── RxCheck ────────────────────────────────────────────────────────────────────────────────────────

const OUTCOME = {
  stop: {
    icon: OctagonAlertIcon,
    tag: "bg-pw-caution-text text-pw-surface",
    box: "border-pw-caution-text/40",
  },
  check: {
    icon: TriangleAlertIcon,
    tag: "bg-pw-caution-tint text-pw-caution-text",
    box: "border-pw-line",
  },
  note: { icon: InfoIcon, tag: "bg-pw-info-tint text-pw-info-text", box: "border-pw-line" },
} as const;

/**
 * A check the engine fired (`planChecks`): the outcome as a mark and its word ("Stop and check", "Check", "Note"),
 * the check's name, "proposed" while the CSO has not signed it, what the record holds in a sentence, then the answers
 * (children: a FollowUp of the engine's reason chips, and a Textarea for "Other"). A stop is the strongest amber,
 * filled; a check is the amber tint; a note is information. `answered` marks a check that has its answer.
 */
export function RxCheck({
  outcome,
  outcomeWord,
  title,
  proposed,
  message,
  answered,
  children,
  footnote,
  className,
}: {
  outcome: "stop" | "check" | "note";
  /** The engine's OUTCOME_WORD: "Stop and check". */
  outcomeWord: string;
  title: string;
  /** "proposed" */
  proposed?: string;
  message: string;
  /** "Answered", shown beside the title once an answer is chosen. */
  answered?: string;
  children?: ReactNode;
  /** "Answer wording is a draft for the CSO." */
  footnote?: string;
  className?: string;
}) {
  const o = OUTCOME[outcome];
  const Icon = o.icon;
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "bg-pw-surface flex flex-col gap-3 rounded-[16px] border p-4 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-3",
        o.box,
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] leading-none font-semibold",
            o.tag,
          )}
        >
          <Icon {...ICON} className="size-4 shrink-0" />
          {outcomeWord}
        </span>
        <h4 id={id} className="text-pw-ink m-0 text-[0.9375rem] font-semibold">
          {title}
        </h4>
        {proposed ? (
          <span className="border-pw-line-strong text-pw-ink-3 rounded-full border border-dashed px-2 py-0.5 text-[0.75rem] font-semibold">
            {proposed}
          </span>
        ) : null}
        {answered ? (
          <span className="text-pw-accent-text ml-auto text-[0.8125rem] font-semibold">
            {answered}
          </span>
        ) : null}
      </div>
      <p className="text-pw-ink-2 m-0 text-[0.9375rem] leading-snug in-data-[density=desk]:text-[0.875rem]">
        {message}
      </p>
      {children}
      {footnote ? <p className="text-pw-ink-3 m-0 text-[0.8125rem] italic">{footnote}</p> : null}
    </section>
  );
}

// ─── CheckRest ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The checks that need no answer (passed, does not apply, not checked), folded behind one button ("Show 11 more
 * checks"), each with its word and its reason, so "not checked" is never silent.
 */
export function CheckRest({
  showLabel,
  hideLabel,
  items,
  className,
}: {
  /** "Show 11 more checks" */
  showLabel: string;
  /** "Hide the other checks" */
  hideLabel: string;
  items: readonly { key: string; word: string; title: string; message: string }[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!items.length) return null;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "text-pw-ink relative inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-3 text-[0.875rem] font-semibold in-data-[density=desk]:min-h-8",
          FOCUS,
          PRESS,
          STATE,
        )}
      >
        {open ? hideLabel : showLabel}
        <ChevronDownIcon
          {...ICON}
          className={cn(
            "ease-expo-out size-4 transition-transform duration-250 motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div
        id={id}
        className={cn(
          "ease-expo-out grid transition-[grid-template-rows] duration-250 motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <ul hidden={!open} className="m-0 flex min-h-0 list-none flex-col overflow-hidden p-0">
          {items.map((c) => (
            <li key={c.key} className="border-pw-line flex flex-col gap-0.5 border-t py-2.5">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-pw-ink text-[0.875rem] font-semibold">{c.title}</span>
                <span className="text-pw-ink-3 text-[0.8125rem] font-semibold">{c.word}</span>
              </span>
              <span className="text-pw-ink-2 text-[0.8125rem] leading-snug">{c.message}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ─── RxLine ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * A line in the prescription before it is signed (after the medicine cards: a mark, the words large, small pills
 * under them): the sentence as it will read, then quiet tags ("For sepsis", "2 checks answered", "Changed from the
 * regimen"), and the line's actions (Edit, Remove) at the end.
 */
export function RxLine({
  text,
  mark,
  tags,
  actions,
  className,
}: {
  text: string;
  mark?: ReactNode;
  tags?: readonly string[];
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex list-none items-start gap-3 p-3.5 in-data-[density=desk]:p-3",
        FORCED_EDGE,
        className,
      )}
    >
      {mark ? (
        <span
          aria-hidden
          className="bg-pw-accent-tint text-pw-accent-text grid size-10 shrink-0 place-items-center rounded-[12px] [&>svg]:size-5"
        >
          {mark}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-pw-ink text-[0.9375rem] leading-snug font-semibold">{text}</span>
        {tags && tags.length ? (
          <span className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span
                key={t}
                className="bg-pw-surface-2 text-pw-ink-2 rounded-full px-2 py-0.5 text-[0.75rem] font-semibold"
              >
                {t}
              </span>
            ))}
          </span>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </li>
  );
}

// ─── RateReadout ────────────────────────────────────────────────────────────────────────────────────

/**
 * A fluid's rate, worked out (`fluidRate`: arithmetic only): each figure large with its unit and label, as the
 * references' summary tiles. Polite live region.
 */
export function RateReadout({
  items,
  className,
}: {
  /** [{ label: "Pump", value: "125", unit: "mL/h" }, { label: "Gravity, 20-drop set", value: "42", unit: "drops/min" }] */
  items: readonly { label: string; value: string; unit: string }[];
  className?: string;
}) {
  return (
    <dl
      aria-live="polite"
      className={cn("m-0 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2", className)}
    >
      {items.map((it) => (
        <div key={it.label} className="bg-pw-surface-2 flex flex-col gap-1 rounded-[14px] p-3">
          <dt className="text-pw-ink-2 text-[0.8125rem] font-semibold">{it.label}</dt>
          <dd className="text-pw-ink m-0 flex items-baseline gap-1.5">
            <span className="text-[1.75rem] leading-none font-semibold tracking-[-0.02em] tabular-nums in-data-[density=desk]:text-[1.375rem]">
              {it.value}
            </span>
            <span className="text-pw-ink-2 text-[0.875rem]">{it.unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
