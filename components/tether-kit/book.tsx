"use client";

import type { KeyboardEvent, ReactNode } from "react";
import Link from "next/link";
import { useRef } from "react";
import { ArrowLeftIcon, CheckIcon, ChevronRightIcon, PlusIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON } from "./core";
import { Tag } from "./tag";

/**
 * Set 8 · Booking (owner, 30 Nov 2026): the pieces the four booking flows share (the old wizard, the patient web,
 * the phone, the desk), over the one engine in `packages/patient-core/book-days.ts`; after the doctor-booking and
 * appointment-app references (docs/tether-kit/research/booking.md). The dates, times and notes are parts the kit
 * already has (DayStrip, TimeSlots, Calendar, Note); these are the flow's own:
 *
 *   where you are in the flow, and the way back ........ FlowHeader
 *   who the visit is for ................................. WhoPicker
 *   how to come: today, or ask for a day ................ PathCard
 *   the hospital or clinic ................................ PlaceCard
 *   check it before booking ............................... ReviewList
 *   the one action, in thumb reach ........................ ActionBar
 *   booked ................................................. BookedHeader (then the Ticket)
 *
 * Never a position in the queue, a count ahead or a promised hour for a clinic day (MR4): "Seen in turn".
 * Every word comes from the screen's copy.
 */

// ─── FlowHeader ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Where you are in a flow: the way back, the step in words ("Step 2 of 4"), the title, and a thin bar of the
 * steps (done in the accent, the current one in ink). The bar is decoration; the words say it.
 */
export function FlowHeader({
  back,
  step,
  of,
  stepText,
  title,
  note,
  className,
}: {
  /** { href: "/patient", label: "Back to home" }: a link, named. */
  back?: { href: string; label: string };
  /** The current step, from 1. */
  step: number;
  of: number;
  /** "Step 2 of 4" */
  stepText: string;
  title: string;
  note?: string;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-3">
        {back ? (
          <Link
            href={back.href}
            aria-label={back.label}
            className={cn(
              "bg-pw-surface text-pw-ink shadow-pw-card grid size-11 shrink-0 place-items-center rounded-full",
              "pointer-fine:hover:bg-pw-surface-2 ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
              FOCUS,
            )}
          >
            <ArrowLeftIcon {...ICON} className="size-5" />
          </Link>
        ) : null}
        <div className="flex flex-1 flex-col gap-1.5">
          <span className="text-pw-ink-3 text-[0.75rem] font-semibold tracking-[0.12em] uppercase">
            {stepText}
          </span>
          <span aria-hidden className="flex gap-1">
            {Array.from({ length: of }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "ease-expo-out h-1 flex-1 rounded-full transition-colors duration-250 motion-reduce:transition-none",
                  i < step - 1 ? "bg-pw-accent" : i === step - 1 ? "bg-pw-act" : "bg-pw-surface-3",
                )}
              />
            ))}
          </span>
        </div>
      </div>
      <h1 className="text-pw-ink m-0 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">
        {title}
      </h1>
      {note ? <p className="text-pw-ink-2 m-0 text-[1rem]">{note}</p> : null}
    </header>
  );
}

// ─── WhoPicker ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Who the visit is for: you and the people in your household as round chips with their initials, one chosen (a
 * radio group: arrow keys move), and a round add button that goes to the household page.
 */
export function WhoPicker({
  label,
  people,
  value,
  onValueChange,
  add,
  hideLabel,
  className,
}: {
  label: string;
  /** [{ id: "me", name: "Amina Nakato", note: "You" }, …] */
  people: readonly { id: string; name: string; note?: string }[];
  value: string;
  onValueChange: (id: string) => void;
  /** { href: "/patient/household", label: "Add someone" } */
  add?: { href: string; label: string };
  /** In a flow whose title already asks the question: the label is kept for screen readers only. */
  hideLabel?: boolean;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = Math.max(
    0,
    people.findIndex((p) => p.id === value),
  );
  const key = (e: KeyboardEvent, i: number) => {
    const d =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!d) return;
    e.preventDefault();
    const j = (i + d + people.length) % people.length;
    onValueChange(people[j]!.id);
    refs.current[j]?.focus();
  };
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <span className={cn("text-pw-ink text-[1rem] font-semibold", hideLabel && "sr-only")}>
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label={label} className="contents">
          {people.map((p, i) => {
            const on = p.id === value;
            const initials = p.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join("");
            return (
              <button
                key={p.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={i === at ? 0 : -1}
                onClick={() => onValueChange(p.id)}
                onKeyDown={(e) => key(e, i)}
                className={cn(
                  "inline-flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full border py-1 pr-4 pl-1",
                  "ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
                  on
                    ? "bg-pw-act text-pw-on-act border-transparent"
                    : "bg-pw-surface text-pw-ink border-pw-line-strong pointer-fine:hover:bg-pw-surface-2",
                  FOCUS,
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 place-items-center rounded-full text-[0.8125rem] font-bold",
                    on ? "bg-pw-on-act/15" : "bg-pw-accent-tint text-pw-accent-text",
                  )}
                >
                  {on ? <CheckIcon {...ICON} strokeWidth={2.6} className="size-4" /> : initials}
                </span>
                <span className="flex flex-col text-left leading-tight">
                  <span className="text-[0.9375rem] font-semibold">{p.name}</span>
                  {p.note ? <span className="text-[0.75rem] opacity-75">{p.note}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
        {add ? (
          <Link
            href={add.href}
            aria-label={add.label}
            className={cn(
              "border-pw-line-strong text-pw-ink grid size-12 place-items-center rounded-full border border-dashed",
              "pointer-fine:hover:bg-pw-surface-2 ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
              FOCUS,
            )}
          >
            <PlusIcon {...ICON} className="size-5" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

// ─── PathCard ───────────────────────────────────────────────────────────────────────────────────────

/**
 * How to come (from the booking page's door cards): a large card to press, with a tag in words ("Open now", "Next
 * open: Thursday"), a title ("Come today", "Ask for a day"), one honest line, and a chevron. `band` makes the main
 * path navy. With no `href` it is shown but not pressable, and `off` says why in words.
 */
export function PathCard({
  href,
  tag,
  title,
  line,
  band,
  off,
  className,
}: {
  href?: string | null;
  tag?: string;
  title: string;
  line: string;
  band?: boolean;
  /** Why this path is not for this person now: "Coming today is for your own visit only." */
  off?: string;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        {tag ? (
          <Tag
            tone={band ? "plain" : "accent"}
            className={cn(band && "bg-pw-band-glass text-pw-on-band")}
          >
            {tag}
          </Tag>
        ) : (
          <span />
        )}
        {href ? <ChevronRightIcon {...ICON} className="size-5 shrink-0 opacity-70" /> : null}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[1.375rem] leading-tight font-semibold tracking-[-0.01em]">
          {title}
        </span>
        <span className={cn("text-[0.9375rem]", band ? "text-pw-on-band-2" : "text-pw-ink-2")}>
          {off ?? line}
        </span>
      </div>
    </>
  );
  const cls = cn(
    "rounded-pw-card flex min-h-40 flex-col justify-between gap-6 p-5 no-underline",
    band ? "bg-pw-band text-pw-on-band" : "bg-pw-surface text-pw-ink shadow-pw-card",
    FORCED_EDGE,
    className,
  );
  return href ? (
    <Link
      href={href}
      className={cn(
        cls,
        "ease-expo-out pointer-fine:hover:shadow-pw-float transition-[scale,box-shadow] duration-150 motion-reduce:transition-none pointer-fine:active:scale-[0.99]",
        FOCUS,
      )}
    >
      {body}
    </Link>
  ) : (
    <div aria-disabled className={cn(cls, "opacity-60")}>
      {body}
    </div>
  );
}

// ─── PlaceCard ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The hospital or clinic (after the references' location card): its initials in a navy square, the name, the
 * address or area, whether it is open now in words, and the next open day; one action at the right ("Change",
 * "Directions"). Open and closed are workflow words in a plain Tag, never green or red.
 */
export function PlaceCard({
  initials,
  name,
  address,
  status,
  next,
  action,
  className,
}: {
  initials: string;
  name: string;
  address?: string;
  /** "Open now", "Closed today". */
  status?: string;
  /** "Next open day: Thursday" */
  next?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={name}
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex items-center gap-4 p-4",
        FORCED_EDGE,
        className,
      )}
    >
      <span
        aria-hidden
        className="bg-pw-band text-pw-on-band grid size-12 shrink-0 place-items-center rounded-[14px] text-[0.875rem] font-bold"
      >
        {initials}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-pw-ink text-[1rem] leading-snug font-semibold">{name}</span>
        {address ? <span className="text-pw-ink-3 text-[0.8125rem]">{address}</span> : null}
        {status || next ? (
          <span className="flex flex-wrap items-center gap-2">
            {status ? <Tag tone="outline">{status}</Tag> : null}
            {next ? <span className="text-pw-ink-2 text-[0.8125rem]">{next}</span> : null}
          </span>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </section>
  );
}

// ─── ReviewList ─────────────────────────────────────────────────────────────────────────────────────

type ReviewRow = {
  label: string;
  value: string;
  note?: string;
  /** A small mark for the row: a calendar for the day, a pin for the place. Decoration. */
  icon?: ReactNode;
  change?: { href: string; label: string; text: string };
};

/**
 * Check it before booking (owner, 30 Nov 2026: "this needs better UI"; after the "Review details" and "Booking
 * details" references in docs/tether-kit/research/booking.md). One card in three parts:
 *
 *   who it is for ... a soft tile: initials in a navy circle, the name, one line under it
 *   the choices ..... rows led by a small mark in a tinted square: the label small, the value large, a note;
 *                     a quiet "Change" pill at the right goes back to that step, named for its row
 *   the money ....... a soft tile: what you pay and how, the amount large
 *
 * then the small print. A list a screen reader reads in order.
 */
export function ReviewList({
  title,
  person,
  rows,
  total,
  smallPrint,
  hideTitle,
  className,
}: {
  title: string;
  /** Who it is for, at the top: { initials: "JS", name: "Joseph Ssemanda", note: "Born 1978", change }. */
  person?: { initials: string; name: string; note?: string; change?: ReviewRow["change"] };
  /** { label: "Day", value: "Thursday 4 December", note: "Seen in turn", icon, change: { href, label, text } } */
  rows: readonly ReviewRow[];
  /** { label: "To pay", value: "UGX 20,000", note: "Pay now or at the hospital" } */
  total?: { label: string; value: string; note?: string };
  smallPrint?: string;
  /** In a flow whose title already says it: the heading is kept for screen readers only. */
  hideTitle?: boolean;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex flex-col gap-2 p-2",
        FORCED_EDGE,
        className,
      )}
    >
      <h2
        className={cn(
          "text-pw-ink m-0 px-3 pt-2 pb-1 text-[1.0625rem] font-semibold",
          hideTitle && "sr-only",
        )}
      >
        {title}
      </h2>
      {person ? (
        <div className="bg-pw-surface-2 flex items-center gap-3 rounded-[16px] p-3">
          <span
            aria-hidden
            className="bg-pw-band text-pw-on-band grid size-11 shrink-0 place-items-center rounded-full text-[0.875rem] font-bold"
          >
            {person.initials}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-pw-ink text-[1rem] font-semibold">{person.name}</span>
            {person.note ? (
              <span className="text-pw-ink-2 text-[0.8125rem]">{person.note}</span>
            ) : null}
          </div>
          {person.change ? <ChangeLink {...person.change} className="bg-pw-surface" /> : null}
        </div>
      ) : null}
      <dl className="m-0 flex flex-col px-3">
        {rows.map((r, i) => (
          <div key={r.label} className="flex items-start gap-3">
            {r.icon ? (
              <span
                aria-hidden
                className="bg-pw-accent-tint text-pw-accent-text mt-3 grid size-10 shrink-0 place-items-center rounded-[12px] [&>svg]:size-5"
              >
                {r.icon}
              </span>
            ) : null}
            <div
              className={cn(
                "flex min-w-0 flex-1 items-center gap-3 py-3",
                i > 0 && "border-pw-line border-t",
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <dt className="text-pw-ink-3 text-[0.8125rem]">{r.label}</dt>
                <dd className="text-pw-ink m-0 text-[1rem] leading-snug font-semibold">
                  {r.value}
                </dd>
                {r.note ? <dd className="text-pw-ink-2 m-0 text-[0.8125rem]">{r.note}</dd> : null}
              </div>
              {r.change ? <ChangeLink {...r.change} /> : null}
            </div>
          </div>
        ))}
      </dl>
      {total ? (
        <div className="bg-pw-surface-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[16px] p-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-pw-ink text-[1rem] font-semibold">{total.label}</span>
            {total.note ? (
              <span className="text-pw-ink-2 text-[0.8125rem]">{total.note}</span>
            ) : null}
          </div>
          <span className="text-pw-ink text-[1.5rem] leading-none font-semibold tracking-[-0.01em] tabular-nums">
            {total.value}
          </span>
        </div>
      ) : null}
      {smallPrint ? (
        <p className="text-pw-ink-3 m-0 px-3 pt-1 pb-2 text-[0.8125rem]">{smallPrint}</p>
      ) : null}
    </section>
  );
}

/** The quiet "Change" pill: a link back to a step, named for its row; the hit area reaches 44px. */
function ChangeLink({
  href,
  label,
  text,
  className,
}: {
  href: string;
  label: string;
  text: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "bg-pw-surface-2 text-pw-ink relative inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[0.8125rem] font-semibold",
        "after:absolute after:-inset-1 after:content-['']",
        "pointer-fine:hover:bg-pw-surface-3 ease-expo-out transition-colors duration-150 motion-reduce:transition-none",
        FOCUS,
        className,
      )}
    >
      {text}
    </Link>
  );
}

// ─── ActionBar ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The flow's one action, in thumb reach: on a phone it stays at the bottom of the screen over a soft edge, the main
 * action wide and a quiet one beside it; on a wider screen it sits under the form, right-aligned. A line above can
 * say what the action does ("You can change or cancel later").
 */
export function ActionBar({
  primary,
  secondary,
  note,
  sticky = true,
  className,
}: {
  primary: ReactNode;
  secondary?: ReactNode;
  note?: string;
  /** Stays at the bottom of the screen on a phone. */
  sticky?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        sticky &&
          "bg-pw-bg/90 border-pw-line sticky bottom-0 z-20 -mx-4 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none",
        className,
      )}
    >
      {note ? (
        <p className="text-pw-ink-3 m-0 text-center text-[0.8125rem] sm:text-right">{note}</p>
      ) : null}
      <div className="flex gap-2 sm:justify-end">
        {secondary}
        {/* The main action fills the row on a phone, where a thumb reaches for it; it fits its words above. */}
        <div className="flex flex-1 sm:flex-none [&>*]:w-full sm:[&>*]:w-auto">{primary}</div>
      </div>
    </div>
  );
}

// ─── BookedHeader ───────────────────────────────────────────────────────────────────────────────────

/**
 * Booked (after the references' confirmation): a tick in a navy circle, the words ("You're booked"), the day large
 * as the title with the window under it, and a line of what happens next. Announced politely. The Ticket follows.
 */
export function BookedHeader({
  words,
  day,
  window: w,
  next,
  className,
}: {
  /** "You're booked" */
  words: string;
  /** "Thursday 4 December" */
  day: string;
  /** "08:00 to 10:00 · Seen in turn" */
  window?: string;
  /** "We'll text you the day before." */
  next?: string;
  className?: string;
}) {
  return (
    <section role="status" className={cn("flex flex-col items-start gap-3", className)}>
      <span className="text-pw-ink inline-flex items-center gap-2.5 text-[1rem] font-semibold">
        <span className="bg-pw-band text-pw-on-band grid size-9 place-items-center rounded-full">
          <CheckIcon {...ICON} strokeWidth={2.6} className="size-5" />
        </span>
        {words}
      </span>
      <h1 className="text-pw-ink m-0 text-[2rem] leading-tight font-semibold tracking-[-0.02em]">
        {day}
      </h1>
      {w ? (
        <p className="text-pw-accent-text m-0 text-[1.125rem] font-semibold tabular-nums">{w}</p>
      ) : null}
      {next ? <p className="text-pw-ink-2 m-0 text-[0.9375rem]">{next}</p> : null}
    </section>
  );
}
