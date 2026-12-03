"use client";

import type { ReactNode } from "react";
import { useId } from "react";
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
import { Menu, Popover } from "./lookup";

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
 *   the checks that need none, counted ................. CheckRest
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
  /** "Powder for injection", "Tablet · Oral suspension". */
  detail?: string;
  /** The reference state in words: "Signed emergency formulary" (signed) or "Not verified". */
  reference?: { text: string; signed: boolean };
  /**
   * The stock at the dispensing point, short ("In stock", "Low stock", "Out of stock", "Not counted", "Not linked").
   * Stock is supply, not the patient, so it takes no red, amber or green: `strong` (low, out, not stocked) is
   * heavier ink, `quiet` (not counted, not linked) is lighter; the word carries the meaning.
   */
  stock?: { text: string; tone?: "plain" | "strong" | "quiet" };
}

/**
 * The formulary as small tables, one per class (after the owner's comment: a simple table, three rows, the rest of the
 * class behind a button). Three columns, whose headings the screen names: the medicine (generic name, its forms
 * under it), the reference state in words (accent when a signed regimen exists) and the live stock. Each class shows
 * `show` rows (3); a chosen medicine from further down takes the last row. The rest of the class is a Menu under the
 * table ("4 more penicillins"), so the list never grows. A row is a toggle; the chosen row is filled.
 */
export function DrugList({
  label,
  columns,
  groups,
  selected,
  onSelect,
  show = 3,
  hideLabel,
  empty,
  className,
}: {
  label: string;
  /** The column headings: { medicine: "Medicine", reference: "Formulary", stock: "Stock" }. */
  columns: { medicine: string; reference: string; stock: string };
  groups: readonly {
    key: string;
    label: string;
    note?: ReactNode;
    drugs: readonly DrugItem[];
    /** The button for the rest of the class: "4 more penicillins". */
    more?: string;
  }[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  /** Rows shown per class before the rest go behind `more`. */
  show?: number;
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
        .map((g) => {
          let rows = g.drugs.slice(0, show);
          const chosen = g.drugs.find((d) => d.id === selected);
          if (chosen && !rows.includes(chosen)) rows = [...rows.slice(0, show - 1), chosen];
          const rest = g.drugs.filter((d) => !rows.includes(d));
          return (
            <div key={g.key} className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h4 className="text-pw-ink m-0 text-[0.875rem] font-semibold">{g.label}</h4>
                {g.note}
              </div>
              <div className="border-pw-line bg-pw-surface overflow-hidden rounded-[12px] border in-data-[density=desk]:rounded-[9px]">
                <table className="w-full border-collapse text-left">
                  <caption className="sr-only">{g.label}</caption>
                  <thead>
                    <tr className="bg-pw-surface-2">
                      {[columns.medicine, columns.reference, columns.stock].map((c, i) => (
                        <th
                          key={c}
                          scope="col"
                          className={cn(
                            "text-pw-ink-2 px-3 py-1.5 text-[0.75rem] font-semibold in-data-[density=desk]:px-2.5 in-data-[density=desk]:py-1 in-data-[density=desk]:text-[0.6875rem]",
                            i > 0 && "w-[24%]",
                          )}
                        >
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((d) => {
                      const on = selected === d.id;
                      const tone = d.stock?.tone ?? "plain";
                      return (
                        <tr
                          key={d.id}
                          data-on={on || undefined}
                          className="group/row border-pw-line data-[on]:bg-pw-act data-[on]:text-pw-on-act relative border-t align-top"
                        >
                          <td className="px-3 py-2 in-data-[density=desk]:px-2.5 in-data-[density=desk]:py-1.5">
                            <button
                              type="button"
                              aria-pressed={on}
                              onClick={() => onSelect?.(d.id)}
                              className={cn(
                                "static flex cursor-pointer flex-col gap-0.5 text-left outline-none",
                                "focus-visible:after:outline-pw-focus focus-visible:after:outline-2 focus-visible:after:-outline-offset-2",
                                STATE,
                              )}
                            >
                              <span className="text-pw-ink group-data-[on]/row:text-pw-on-act text-[0.9375rem] leading-snug font-semibold in-data-[density=desk]:text-[0.8125rem]">
                                {d.name}
                              </span>
                              {d.detail ? (
                                <span className="text-pw-ink-3 group-data-[on]/row:text-pw-on-act/80 text-[0.75rem] leading-snug in-data-[density=desk]:text-[0.6875rem]">
                                  {d.detail}
                                </span>
                              ) : null}
                            </button>
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-[0.75rem] leading-snug font-semibold in-data-[density=desk]:px-2.5 in-data-[density=desk]:py-1.5 in-data-[density=desk]:text-[0.6875rem]",
                              d.reference?.signed ? "text-pw-accent-text" : "text-pw-ink-3",
                              "group-data-[on]/row:text-pw-on-act",
                            )}
                          >
                            {d.reference?.text}
                          </td>
                          <td
                            className={cn(
                              "px-3 py-2 text-[0.75rem] leading-snug in-data-[density=desk]:px-2.5 in-data-[density=desk]:py-1.5 in-data-[density=desk]:text-[0.6875rem]",
                              tone === "strong"
                                ? "text-pw-ink font-semibold"
                                : tone === "quiet"
                                  ? "text-pw-ink-3"
                                  : "text-pw-ink-2",
                              "group-data-[on]/row:text-pw-on-act",
                            )}
                          >
                            {d.stock?.text}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {rest.length && g.more ? (
                <Menu
                  align="start"
                  items={rest.map((d) => ({
                    label: d.stock ? `${d.name} · ${d.stock.text}` : d.name,
                    onSelect: () => onSelect?.(d.id),
                  }))}
                  trigger={
                    <button
                      type="button"
                      className={cn(
                        "text-pw-ink relative inline-flex min-h-9 w-fit items-center gap-1 rounded-full px-3 text-[0.8125rem] font-semibold in-data-[density=desk]:min-h-7 in-data-[density=desk]:px-2.5 in-data-[density=desk]:text-[0.75rem]",
                        FOCUS,
                        PRESS,
                        STATE,
                      )}
                    >
                      {g.more}
                      <ChevronDownIcon {...ICON} className="size-4" />
                    </button>
                  }
                />
              ) : null}
            </div>
          );
        })}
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
 * then its parts as one ruled strip, like the boxes on a printed medicine label (after the owner's comment asking for
 * a better display than loose tiles): four cells in a row once there is room, two by two below that, the first (the
 * dose) larger. A part not given yet is `missing`: its words stay ("Not typed") in lighter, regular ink, so the strip
 * shows what is left. Polite live region: the sentence is heard as it changes. A blank dose reads as the engine
 * writes it ("[dose] mg").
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
  /** `missing`: not given yet; the value says so ("Not typed", "Not chosen"). */
  facts?: readonly { label: string; value: string; missing?: boolean }[];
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
        <dl className="border-pw-line bg-pw-line m-0 grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border in-data-[density=desk]:rounded-[9px] @[30rem]/rx:grid-cols-4">
          {facts.map((f, i) => (
            <div
              key={f.label}
              className="bg-pw-surface flex min-w-0 flex-col gap-1 px-3 py-2.5 in-data-[density=desk]:px-2.5 in-data-[density=desk]:py-2"
            >
              <dt className="text-pw-ink-3 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase">
                {f.label}
              </dt>
              <dd
                className={cn(
                  "m-0 leading-tight tabular-nums",
                  f.missing ? "text-pw-ink-3 font-normal" : "text-pw-ink font-semibold",
                  i === 0
                    ? "text-[1.25rem] tracking-[-0.01em] in-data-[density=desk]:text-[1.0625rem]"
                    : "text-[0.9375rem] in-data-[density=desk]:text-[0.875rem]",
                  i === 0 && f.missing && "text-[0.9375rem] in-data-[density=desk]:text-[0.875rem]",
                )}
              >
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
 * The checks that need no answer (passed, does not apply, not checked), as one row that never grows: a pill per
 * outcome with its count and word ("8 Passed", "2 Not checked"), after the owner's comment that a fold-out list
 * stretched the form. Each pill opens a Popover over the form with those checks, each with its title and reason, so
 * "not checked" is never silent and never hidden: its pill is dashed, like a fact not recorded.
 */
export function CheckRest({
  label,
  items,
  className,
}: {
  /** "The other checks" (read by screen readers; the row has no visible title). */
  label: string;
  /** `gap`: the check was not made (its pill is dashed). */
  items: readonly { key: string; word: string; title: string; message: string; gap?: boolean }[];
  className?: string;
}) {
  if (!items.length) return null;
  const groups: { word: string; gap: boolean; items: (typeof items)[number][] }[] = [];
  for (const c of items) {
    const g = groups.find((x) => x.word === c.word);
    if (g) g.items.push(c);
    else groups.push({ word: c.word, gap: !!c.gap, items: [c] });
  }
  return (
    <ul aria-label={label} className={cn("m-0 flex list-none flex-wrap gap-2 p-0", className)}>
      {groups.map((g) => (
        <li key={g.word}>
          <Popover
            title={g.word}
            trigger={
              <button
                type="button"
                className={cn(
                  "relative inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.875rem] font-semibold in-data-[density=desk]:min-h-8 in-data-[density=desk]:px-3 in-data-[density=desk]:text-[0.8125rem]",
                  g.gap
                    ? "border-pw-line-strong text-pw-ink-2 border border-dashed"
                    : "bg-pw-surface-2 text-pw-ink",
                  FOCUS,
                  PRESS,
                  STATE,
                )}
              >
                <span className="tabular-nums">{g.items.length}</span>
                <span>{g.word}</span>
              </button>
            }
          >
            <ul className="m-0 flex max-h-[min(22rem,60vh)] list-none flex-col overflow-y-auto p-0">
              {g.items.map((c) => (
                <li
                  key={c.key}
                  className="border-pw-line flex flex-col gap-0.5 border-t py-2 first:border-t-0 first:pt-0"
                >
                  <span className="text-pw-ink text-[0.875rem] font-semibold">{c.title}</span>
                  <span className="text-pw-ink-2 text-[0.8125rem] leading-snug">{c.message}</span>
                </li>
              ))}
            </ul>
          </Popover>
        </li>
      ))}
    </ul>
  );
}

// ─── RxLine ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * A line in the prescription before it is signed (after the medicine cards: the words large, small pills under
 * them; no icon, after the owner's comment): the sentence as it will read, then quiet tags ("For sepsis", "2 checks answered", "Changed from the
 * regimen"), and the line's actions (Edit, Remove) at the end.
 */
export function RxLine({
  text,
  tags,
  actions,
  className,
}: {
  text: string;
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
