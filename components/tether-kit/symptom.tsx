"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useId, useState } from "react";
import { CheckIcon, ChevronUpIcon, SirenIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON, PRESS, STATE } from "./core";

/**
 * Symptom pickers (Set 8; after the assessment and check-in references in docs/tether-kit/research/symptoms.md).
 * The pieces the patient web, the phone and the desk share over the signed symptom catalogue
 * (`supabase/functions/_shared/symptom-catalog`):
 *
 *   the danger signs first ............................ SignTiles
 *   the body areas as large tiles ...................... AreaGrid
 *   an area's symptoms as rows to tick ................. SymptomRow, inside a SymptomList
 *   the one or two questions under a ticked symptom .... FollowUp
 *   what you chose, and the one way on ................. ChosenTray
 *
 * The outcome is a CareCard (danger.tsx) with the tier's words. The kit judges nothing: the catalogue's `classify`
 * gives the tier, and every word (labels, the tier's words, "2 chosen") comes from the catalogue or the screen.
 */

// ─── SignTiles ──────────────────────────────────────────────────────────────────────────────────────

export interface SignTile {
  key: string;
  label: string;
}

/**
 * The audience's danger signs, first and apart: amber tiles with a warning mark, two across (amber is the caution
 * pair; red is kept for the outcome, MR5), one column until two fit (28rem, a container query). On the picker each tile is a toggle that chooses the sign (the screen then
 * interrupts); with `hrefOf` (the home) each is a link into the picker. `srNote` (", Get help now") is read after
 * each label. `all` is one more way to the full list.
 */
export function SignTiles({
  label,
  signs,
  selected,
  onToggle,
  hrefOf,
  srNote,
  all,
  hideLabel,
  className,
}: {
  /** "Danger signs" */
  label: string;
  signs: readonly SignTile[];
  selected?: readonly string[];
  onToggle?: (key: string) => void;
  /** The home: each tile links into the picker with that sign chosen. */
  hrefOf?: (key: string) => string;
  srNote?: string;
  /** { label: "All danger signs (14)", onClick | href } */
  all?: { label: string; onClick?: () => void; href?: string };
  hideLabel?: boolean;
  className?: string;
}) {
  const id = useId();
  const tile =
    "relative flex min-h-14 w-full items-center gap-2.5 rounded-[14px] px-3 py-2 text-left text-[0.9375rem] leading-snug font-semibold in-data-[density=desk]:min-h-11 in-data-[density=desk]:text-[0.8125rem]";
  return (
    <section
      aria-labelledby={id}
      className={cn("@container/signs grid w-full min-w-0 gap-2", className)}
    >
      <h2
        id={id}
        className={cn(
          "text-pw-ink m-0 text-[0.75rem] font-semibold tracking-[0.12em] uppercase",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 @[28rem]/signs:grid-cols-2">
        {signs.map((s) => {
          const on = selected?.includes(s.key) ?? false;
          const inner = (
            <>
              <TriangleAlertIcon
                {...ICON}
                className={cn("size-5 shrink-0", on ? "text-pw-on-act" : "text-pw-caution-text")}
              />
              <span className="min-w-0">{s.label}</span>
              {srNote ? <span className="sr-only">{srNote}</span> : null}
            </>
          );
          const look = cn(
            tile,
            on ? "bg-pw-act text-pw-on-act" : "bg-pw-caution-tint text-pw-caution-text",
            FORCED_EDGE,
            FOCUS,
            PRESS,
            STATE,
          );
          return (
            <li key={s.key} className="min-w-0">
              {onToggle ? (
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(s.key)}
                  className={look}
                >
                  {inner}
                </button>
              ) : (
                <Link href={hrefOf?.(s.key) ?? "#"} className={look}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      {all ? (
        all.href ? (
          <Link
            href={all.href}
            className={cn(
              "text-pw-accent-text inline-flex min-h-11 w-fit items-center rounded-[6px] text-[0.9375rem] font-semibold underline decoration-[1.5px] underline-offset-[3px]",
              FOCUS,
            )}
          >
            {all.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={all.onClick}
            className={cn(
              "text-pw-accent-text inline-flex min-h-11 w-fit items-center rounded-[6px] text-[0.9375rem] font-semibold underline decoration-[1.5px] underline-offset-[3px]",
              FOCUS,
            )}
          >
            {all.label}
          </button>
        )
      ) : null}
    </section>
  );
}

// ─── AreaGrid ───────────────────────────────────────────────────────────────────────────────────────

export interface SymptomArea {
  key: string;
  label: string;
  /** A Lucide icon element at the kit's stroke. Decoration: the label says it. */
  icon: ReactNode;
  /** "2 chosen": shown on the tile when the area holds a choice. Words, never a colour. */
  chosen?: string;
}

/**
 * Where it is: the catalogue's areas as large tiles (after the references' option grids), an icon in a soft square
 * at the top, the area's name at the bottom; two across on a phone, three from 30rem, four from 44rem (a container
 * query, so it fits the space it is given). An area that holds a choice keeps a ring and says "2 chosen". Each tile
 * is a button that opens the area.
 */
export function AreaGrid({
  label,
  areas,
  onOpen,
  hideLabel,
  className,
}: {
  /** "Where is the problem?" */
  label: string;
  areas: readonly SymptomArea[];
  onOpen: (key: string) => void;
  hideLabel?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn("@container/areas grid w-full min-w-0 gap-2", className)}
    >
      <h2
        id={id}
        className={cn(
          "text-pw-ink m-0 text-[0.75rem] font-semibold tracking-[0.12em] uppercase",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 @[30rem]/areas:grid-cols-3 @[44rem]/areas:grid-cols-4">
        {areas.map((a) => (
          <li key={a.key} className="min-w-0">
            <button
              type="button"
              onClick={() => onOpen(a.key)}
              className={cn(
                "bg-pw-surface text-pw-ink shadow-pw-card relative flex min-h-[6.5rem] w-full flex-col items-start justify-between gap-3 rounded-[18px] p-3 text-left",
                "in-data-[density=desk]:min-h-[5rem] in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-2.5",
                a.chosen && "ring-pw-act ring-2",
                FORCED_EDGE,
                FOCUS,
                PRESS,
                STATE,
              )}
            >
              <span className="flex w-full items-start justify-between gap-2">
                <span
                  aria-hidden
                  className="bg-pw-accent-tint text-pw-accent-text grid size-10 shrink-0 place-items-center rounded-[12px] in-data-[density=desk]:size-8 in-data-[density=desk]:rounded-[9px] [&_svg]:size-5 in-data-[density=desk]:[&_svg]:size-4"
                >
                  {a.icon}
                </span>
                {a.chosen ? (
                  <span className="bg-pw-act text-pw-on-act rounded-full px-2 py-0.5 text-[0.75rem] font-semibold tabular-nums">
                    {a.chosen}
                  </span>
                ) : null}
              </span>
              <span className="text-[0.9375rem] leading-snug font-semibold text-balance in-data-[density=desk]:text-[0.8125rem]">
                {a.label}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── SymptomList and SymptomRow ─────────────────────────────────────────────────────────────────────

/** An area's symptoms: a named list of SymptomRows, most urgent first (the screen orders them). */
export function SymptomList({
  label,
  hideLabel,
  children,
  className,
}: {
  label: string;
  hideLabel?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col gap-2", className)}>
      <h3
        id={id}
        className={cn("text-pw-ink m-0 text-[1.0625rem] font-semibold", hideLabel && "sr-only")}
      >
        {label}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">{children}</ul>
    </section>
  );
}

/**
 * One symptom to tick: a large row (56px) with a round tick at the left, the catalogue's words and its helper line,
 * and, for a symptom that means get help now, a red mark with a siren and its word ("Emergency"), the one red here.
 * Ticked, the row takes a ring and the follow-up questions (children) open under it. A toggle button; `srNote`
 * (", Get help now") is read after the words so the urgency is heard as well as seen.
 */
export function SymptomRow({
  label,
  helper,
  selected,
  onToggle,
  urgent,
  srNote,
  children,
  className,
}: {
  label: string;
  helper?: string;
  selected: boolean;
  onToggle: () => void;
  /** "Emergency": shown for a symptom whose tier is get help now. */
  urgent?: string;
  srNote?: string;
  /** The FollowUp questions, shown while ticked. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "bg-pw-surface shadow-pw-card flex flex-col overflow-hidden rounded-[16px] in-data-[density=desk]:rounded-[10px]",
        selected && "ring-pw-act ring-2",
        FORCED_EDGE,
        className,
      )}
    >
      <button
        type="button"
        aria-pressed={selected}
        onClick={onToggle}
        className={cn(
          "text-pw-ink relative flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left in-data-[density=desk]:min-h-11 in-data-[density=desk]:px-3 in-data-[density=desk]:py-2",
          "rounded-[inherit]",
          FOCUS,
          STATE,
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full border-2 in-data-[density=desk]:size-5",
            "ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
            selected ? "border-pw-act bg-pw-act text-pw-on-act" : "border-pw-line-strong",
          )}
        >
          {selected ? <CheckIcon {...ICON} strokeWidth={3} className="size-3.5" /> : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(
              "text-[1rem] leading-snug in-data-[density=desk]:text-[0.875rem]",
              selected && "font-semibold",
            )}
          >
            {label}
          </span>
          {helper ? (
            <span className="text-pw-ink-2 text-[0.8125rem] leading-snug">{helper}</span>
          ) : null}
          {srNote ? <span className="sr-only">{srNote}</span> : null}
        </span>
        {urgent ? (
          <span className="bg-pw-emergency text-pw-on-emergency inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold">
            <SirenIcon {...ICON} strokeWidth={2.2} className="size-3.5" />
            {urgent}
          </span>
        ) : null}
      </button>
      {selected && children ? (
        <div className="border-pw-line flex flex-col gap-3 border-t px-4 pt-3 pb-4 in-data-[density=desk]:px-3">
          {children}
        </div>
      ) : null}
    </li>
  );
}

// ─── FollowUp ───────────────────────────────────────────────────────────────────────────────────────

/**
 * One of the catalogue's questions under a ticked symptom ("Can you speak normally?"): the question, then its
 * answers as large pills, real radios in a fieldset (arrow keys move, the browser's own). Answering never lowers
 * the tier; the catalogue's rules decide what an answer means.
 */
export function FollowUp({
  question,
  options,
  value,
  onValueChange,
  className,
}: {
  question: string;
  options: readonly { value: string; label: string }[];
  value: string | null;
  onValueChange: (value: string) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn("m-0 flex min-w-0 flex-col gap-2 border-0 p-0", className)}>
      <legend className="text-pw-ink mb-2 p-0 text-[0.9375rem] font-semibold">{question}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                "relative inline-flex min-h-11 min-w-[5rem] cursor-pointer items-center justify-center rounded-full border px-4 text-[0.9375rem] font-semibold in-data-[density=desk]:min-h-8 in-data-[density=desk]:text-[0.8125rem]",
                "has-[:focus-visible]:outline-pw-focus has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
                on
                  ? "border-pw-act bg-pw-act text-pw-on-act"
                  : "border-pw-line-strong bg-pw-surface text-pw-ink",
                PRESS,
                STATE,
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onValueChange(o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// ─── ChosenTray ─────────────────────────────────────────────────────────────────────────────────────

/**
 * What you chose and the one way on: a bar at the bottom of a phone screen (under the form on a wider one) that is
 * hidden until the first choice. The count ("2 chosen") is a button that opens the list above it, each choice a
 * chip with its own remove button, named ("Remove Snake bite"). The list opens on the expo curve in 250ms; under
 * reduced motion it only appears.
 */
export function ChosenTray({
  countText,
  listLabel,
  items,
  onRemove,
  removeLabel,
  action,
  sticky = true,
  className,
}: {
  /** "2 chosen" */
  countText: string;
  /** "What you chose" */
  listLabel: string;
  items: readonly { key: string; label: string }[];
  onRemove: (key: string) => void;
  /** (label) => "Remove Snake bite" */
  removeLabel: (label: string) => string;
  /** The one way on: <Button>Continue</Button>. */
  action: ReactNode;
  sticky?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (items.length === 0) return null;
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        sticky &&
          "bg-pw-bg/90 border-pw-line sticky bottom-0 z-20 -mx-4 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:rounded-[18px] sm:border",
        className,
      )}
    >
      <div
        id={listId}
        className={cn(
          "ease-expo-out grid transition-[grid-template-rows] duration-250 motion-reduce:transition-none",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className={cn("min-h-0 overflow-hidden", !open && "invisible")}>
          <ul aria-label={listLabel} className="m-0 flex list-none flex-wrap gap-2 p-0 pb-1">
            {items.map((it) => (
              <li
                key={it.key}
                className="bg-pw-surface text-pw-ink shadow-pw-card inline-flex max-w-full items-center gap-1 rounded-full py-1 pr-1 pl-3.5 text-[0.875rem] font-semibold"
              >
                <span className="min-w-0">{it.label}</span>
                <button
                  type="button"
                  aria-label={removeLabel(it.label)}
                  onClick={() => onRemove(it.key)}
                  className={cn(
                    "text-pw-ink-2 relative grid size-8 shrink-0 place-items-center rounded-full",
                    "after:absolute after:-inset-1.5 after:content-['']",
                    "pointer-fine:hover:bg-pw-surface-2 ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
                    FOCUS,
                  )}
                >
                  <XIcon {...ICON} className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "text-pw-ink inline-flex min-h-11 items-center gap-1.5 rounded-[10px] text-[1rem] font-semibold tabular-nums",
            FOCUS,
          )}
        >
          {countText}
          <ChevronUpIcon
            {...ICON}
            className={cn(
              "ease-expo-out size-4 transition-transform duration-250 motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
        <div className="flex">{action}</div>
      </div>
    </div>
  );
}
