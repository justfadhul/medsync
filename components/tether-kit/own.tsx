"use client";

import type { Area, StatusTone } from "./tag";
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { useId, useState } from "react";
import {
  ArrowRightIcon,
  ChartNoAxesColumnIcon,
  CheckIcon,
  CloudOffIcon,
  InboxIcon,
  InfoIcon,
  LockIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
  SmartphoneIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "./button";
import { FOCUS, FORCED_EDGE, ICON } from "./core";
import { Band, CARD_SURFACE } from "./surface";
import { StatusTag, Tag } from "./tag";

/**
 * Set 8 · Tether's own, first part (owner, 29 Nov 2026): the pieces the patient kit (components/tide/kit.tsx) has
 * and the Tether kit did not. Note, EmptyState, Skeleton and Loading, SectionHead, TextLink and IconMark. Overline
 * is SectionHead's `eyebrow`; IconDisc is IconMark. No visible strings: every word comes from the screen.
 *
 *   a sentence of context, reassurance or what happens next ...... Note
 *   a list or panel with nothing in it, or that could not load ... EmptyState
 *   the shape of what is loading ................................. Loading with Skeleton inside
 *   a section's title, with an action at its right ................ SectionHead
 *   a link inside a sentence ...................................... TextLink (a link that looks like a button: ButtonLink)
 *   an icon on a tint, beside a title or in a list ................ IconMark
 *   a booked visit, as a ticket or a row in a list ................ Ticket (TicketLine on its stub)
 *   where someone is in a few named steps ......................... Steps (list, row, strip)
 *   the health or membership card in the wallet ................... IdCard
 *   what was paid .................................................. Receipt
 *   a membership plan to choose ..................................... PlanCard
 *   who this patient is, on every clinical screen ................. PatientBand (bar, band, strip)
 *   how to pay (Mobile Money or at the hospital) ................... RadioCards (Set 3)
 *   a refund on its way ............................................. Steps
 *   "Approve on your phone", then "Paid" .......................... Note with announce
 */

// ─── IconMark ───────────────────────────────────────────────────────────────────────────────────────

export type IconMarkTone = "soft" | "accent" | "band";

const MARK_TONE: Record<IconMarkTone, string> = {
  soft: "bg-pw-surface-3 text-pw-ink-2",
  accent: "bg-pw-accent-tint text-pw-accent-text",
  // On a navy band: the band's glass and its own ink.
  band: "bg-pw-band-glass text-pw-on-band",
};
const MARK_SIZE = {
  s: "size-9 [&_svg]:size-4 in-data-[density=desk]:size-8",
  m: "size-11 [&_svg]:size-5 in-data-[density=desk]:size-9 in-data-[density=desk]:[&_svg]:size-4",
  l: "size-12 [&_svg]:size-5 in-data-[density=desk]:size-10",
} as const;
const MARK_SHAPE = {
  round: "rounded-full",
  square: "rounded-[14px] in-data-[density=desk]:rounded-[10px]",
} as const;

/**
 * An icon on a tint: round beside a figure or a person, square beside a thing or a panel's title. Decorative: the
 * word beside it carries the meaning. One part for what the patient kit called IconDisc and for the marks in
 * StatCard and TileGrid. Never a health colour; a state is a StatusTag.
 */
export function IconMark({
  children,
  tone = "soft",
  shape = "round",
  size = "m",
  className,
}: {
  /** A Lucide icon element, at the kit's stroke: `<CalendarIcon {...ICON} />`. */
  children: ReactNode;
  tone?: IconMarkTone;
  shape?: keyof typeof MARK_SHAPE;
  size?: keyof typeof MARK_SIZE;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center",
        MARK_TONE[tone],
        MARK_SIZE[size],
        MARK_SHAPE[shape],
        className,
      )}
    >
      {children}
    </span>
  );
}

// ─── Note ───────────────────────────────────────────────────────────────────────────────────────────

export type NoteTone = "plain" | "info" | "place" | "caution";

const NOTE: Record<NoteTone, { cls: string; Icon: typeof InfoIcon }> = {
  plain: { cls: "bg-pw-surface-2 text-pw-ink-2", Icon: InfoIcon },
  info: { cls: "bg-pw-info-tint text-pw-info-text", Icon: InfoIcon },
  place: { cls: "bg-pw-place-tint text-pw-place-text", Icon: MapPinIcon },
  caution: { cls: "bg-pw-caution-tint text-pw-caution-text", Icon: TriangleAlertIcon },
};

/**
 * A sentence of context on a soft tint, with its icon: what happens next, why we ask, where to go. `plain` for most,
 * `info` for something to know, `place` for directions in the hospital. `caution` (amber) is for the patient's
 * health only, and always says why in words; a workflow note ("Your visit moved") is never amber. Not for errors
 * (a Field's error) and not for danger (DangerDialog). `title` is a short bold line; `action` sits under the text.
 */
export function Note({
  tone = "plain",
  title,
  icon,
  action,
  announce,
  children,
  className,
}: {
  tone?: NoteTone;
  title?: string;
  /** Another Lucide icon element in place of the tone's own. */
  icon?: ReactNode;
  action?: ReactNode;
  /** Read out when it appears or changes, politely: a payment's "Approve on your phone", then "Paid". */
  announce?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { cls, Icon } = NOTE[tone];
  return (
    <div
      role={announce ? "status" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-[16px] p-4 text-[0.9375rem] leading-snug",
        "in-data-[density=desk]:gap-2.5 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-3 in-data-[density=desk]:text-sm",
        "[&_svg]:size-5 [&_svg]:shrink-0 in-data-[density=desk]:[&_svg]:size-4",
        FORCED_EDGE,
        cls,
        className,
      )}
    >
      <span aria-hidden className="mt-px flex">
        {icon ?? <Icon {...ICON} strokeWidth={2} />}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        {title ? <p className="m-0 font-semibold">{title}</p> : null}
        <div className={cn("min-w-0", title && "opacity-90")}>{children}</div>
        {action ? <div className="mt-1.5 flex flex-wrap gap-2">{action}</div> : null}
      </div>
    </div>
  );
}

// ─── EmptyState ─────────────────────────────────────────────────────────────────────────────────────

/**
 * The four honest empties (DESIGN-medsync rule 3), each with its own mark so they are told apart at a glance:
 * nothing yet (no visits booked), no data (no readings this week), not set (no emergency contact), and could not
 * load (with a way to try again).
 */
export type EmptyKind = "nothing-yet" | "no-data" | "not-set" | "failed";

const EMPTY_ICON: Record<EmptyKind, typeof InboxIcon> = {
  "nothing-yet": InboxIcon,
  "no-data": ChartNoAxesColumnIcon,
  "not-set": SlidersHorizontalIcon,
  failed: CloudOffIcon,
};

/**
 * Where a list or panel would be. Says which empty it is, what it means and the one thing to do next (`action`, a
 * Button or ButtonLink). `failed` is announced politely, since it replaces content the person was waiting for.
 * `align="center"` inside a table or a wide panel; start-aligned on patient screens, as the rest of the page reads.
 */
export function EmptyState({
  kind = "nothing-yet",
  title,
  body,
  action,
  icon,
  align = "start",
  className,
}: {
  kind?: EmptyKind;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  /** Another Lucide icon element in place of the kind's own. */
  icon?: ReactNode;
  align?: "start" | "center";
  className?: string;
}) {
  const Icon = EMPTY_ICON[kind];
  return (
    <div
      role={kind === "failed" ? "status" : undefined}
      className={cn(
        "bg-pw-surface-2 rounded-pw-card flex flex-col gap-3 p-6 in-data-[density=desk]:rounded-[18px] in-data-[density=desk]:p-5",
        align === "center" ? "items-center text-center" : "items-start",
        FORCED_EDGE,
        className,
      )}
    >
      <IconMark tone="soft" size="l" className="bg-pw-surface">
        {icon ?? <Icon {...ICON} />}
      </IconMark>
      <div className="flex flex-col gap-1">
        <p className="text-pw-ink m-0 text-[1.0625rem] leading-snug font-semibold in-data-[density=desk]:text-[0.9375rem]">
          {title}
        </p>
        {body ? (
          <div className="text-pw-ink-2 max-w-[42ch] text-[0.9375rem] leading-snug in-data-[density=desk]:text-sm">
            {body}
          </div>
        ) : null}
      </div>
      {action ? (
        <div className={cn("flex flex-wrap gap-2", align === "center" && "justify-center")}>
          {action}
        </div>
      ) : null}
    </div>
  );
}

// ─── Skeleton and Loading ───────────────────────────────────────────────────────────────────────────

const SHAPE = {
  line: "h-4 w-full rounded-full",
  title: "h-6 w-2/3 rounded-full",
  block: "h-24 w-full rounded-[16px]",
  circle: "size-11 rounded-full",
} as const;

/**
 * The shape of something on its way: a line of text, a title, a block (a card, a chart) or a circle (an avatar, an
 * IconMark). Give it the size of what it stands for, so nothing jumps when the content arrives. It pulses gently to
 * say it is still loading, and stays still under reduced motion. Always inside a `Loading`, which speaks for it.
 */
export function Skeleton({
  shape = "line",
  className,
}: {
  shape?: keyof typeof SHAPE;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-pw-surface-3 block animate-pulse motion-reduce:animate-none",
        SHAPE[shape],
        className,
      )}
    />
  );
}

/**
 * A loading region: says `label` to screen readers once ("Loading your visits") and shows its skeletons only after
 * 400ms, so a quick load never flashes grey shapes. When the content arrives, render it in this one's place.
 */
export function Loading({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={cn("min-w-0", className)}>
      <span className="sr-only">{label}</span>
      <div
        aria-hidden
        className="ease-expo-out flex flex-col gap-3 transition-opacity delay-400 duration-150 motion-reduce:delay-0 starting:opacity-0"
      >
        {children}
      </div>
    </div>
  );
}

// ─── SectionHead ────────────────────────────────────────────────────────────────────────────────────

const AREA_DOT: Record<Area, string> = {
  readings: "bg-pw-area-readings",
  medicines: "bg-pw-area-medicines",
  visits: "bg-pw-area-visits",
  team: "bg-pw-area-team",
  me: "bg-pw-area-me",
};

/**
 * A section's title, with what it offers at the right ("See all", "Add"). The heading level follows the page
 * (`as`, h2 by default); the look stays the same. `eyebrow` is the small line above, with the place dot of its area
 * (what the patient kit called Overline): a dot and a word, never a fill behind text.
 */
export function SectionHead({
  title,
  eyebrow,
  area,
  description,
  action,
  as: H = "h2",
  id,
  className,
}: {
  title: string;
  eyebrow?: string;
  area?: Area;
  description?: string;
  action?: ReactNode;
  as?: "h2" | "h3" | "h4";
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-4 gap-y-2", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow ? (
          <span className="text-pw-ink-2 inline-flex items-center gap-2 text-[0.75rem] font-semibold tracking-[0.06em] uppercase">
            {area ? (
              <span aria-hidden className={cn("size-2 shrink-0 rounded-full", AREA_DOT[area])} />
            ) : null}
            {eyebrow}
          </span>
        ) : null}
        <H
          id={id}
          className="text-pw-ink m-0 text-[1.25rem] leading-tight font-semibold tracking-[-0.015em] in-data-[density=desk]:text-[1.0625rem]"
        >
          {title}
        </H>
        {description ? (
          <p className="text-pw-ink-2 m-0 text-[0.9375rem] in-data-[density=desk]:text-sm">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

// ─── TextLink ───────────────────────────────────────────────────────────────────────────────────────

/**
 * A link inside or after a sentence ("Read why", "Change"). Underlined always, so it is a link without colour;
 * the accent's text shade, the kit's focus ring, and a 44px tap area that does not move the line around it. For a
 * link that looks like a button, use ButtonLink. `external` opens a new tab and says so to screen readers.
 */
export function TextLink({
  external,
  externalLabel,
  className,
  children,
  ...rest
}: ComponentProps<typeof Link> & {
  external?: boolean;
  /** Spoken after the link when `external`: the screen's own words ("opens in a new tab"). */
  externalLabel?: string;
}) {
  return (
    <Link
      {...rest}
      {...(external ? { target: "_blank", rel: "noreferrer" } : null)}
      className={cn(
        "text-pw-accent-text decoration-pw-accent-text/40 hover:decoration-pw-accent-text relative rounded-[4px] font-semibold underline decoration-[1.5px] underline-offset-[3px]",
        "ease-expo-out transition-[text-decoration-color] duration-150 motion-reduce:transition-none",
        // The tap area grows past the text without moving the line: 44px tall on touch.
        "before:absolute before:inset-x-0 before:top-1/2 before:h-11 before:-translate-y-1/2 pointer-fine:before:hidden",
        FOCUS,
        className,
      )}
    >
      {children}
      {external && externalLabel ? <span className="sr-only"> ({externalLabel})</span> : null}
    </Link>
  );
}

// ─── Ticket ─────────────────────────────────────────────────────────────────────────────────────────

/** "K7M 42Q" read as "K, 7, M. 4, 2, Q.": a code is spoken a character at a time, in its groups. */
export function spokenCode(code: string): string {
  return code
    .split(/\s+/)
    .filter(Boolean)
    .map((g) => g.split("").join(", "))
    .join(". ");
}

/*
 * The paper (redesigned after the owner's comment and the ticket references, 29 Nov 2026): every cut is a real
 * hole made with a mask, so the page shows through in either theme. Rounded-in corners, two half-circle notches at
 * the perforation, and a row of punched holes along it. A mask clips box-shadow, so the paper's shadow is a
 * drop-shadow filter on its wrapper, which follows the cuts.
 */
const hole = (at: string, r: number) =>
  `radial-gradient(circle at ${at}, transparent ${r}px, black ${r + 0.5}px)`;
const CORNERS = (r: number) => ({
  WebkitMaskImage: [
    hole("0 0", r),
    hole("100% 0", r),
    hole("0 100%", r),
    hole("100% 100%", r),
  ].join(", "),
  WebkitMaskComposite: "source-in",
  maskImage: [hole("0 0", r), hole("100% 0", r), hole("0 100%", r), hole("100% 100%", r)].join(
    ", ",
  ),
  maskComposite: "intersect",
});
// The perforation: two notches at its ends and a punched hole every 12px between them.
const PERF = (across: boolean) => {
  const ends = across
    ? [hole("0 50%", 12), hole("100% 50%", 12)]
    : [hole("50% 0", 12), hole("50% 100%", 12)];
  const punch = "radial-gradient(circle at 50% 50%, transparent 2px, black 2.5px)";
  const image = [...ends, punch].join(", ");
  const size = across ? "100% 100%, 100% 100%, 12px 100%" : "100% 100%, 100% 100%, 100% 12px";
  const repeat = across ? "no-repeat, no-repeat, repeat-x" : "no-repeat, no-repeat, repeat-y";
  const position = across ? "0 0, 0 0, 6px 0" : "0 0, 0 0, 0 6px";
  return {
    WebkitMaskImage: image,
    WebkitMaskSize: size,
    WebkitMaskRepeat: repeat,
    WebkitMaskPosition: position,
    WebkitMaskComposite: "source-in",
    maskImage: image,
    maskSize: size,
    maskRepeat: repeat,
    maskPosition: position,
    maskComposite: "intersect",
  };
};
const PAPER_SHADOW =
  "[filter:drop-shadow(0_1px_1px_color-mix(in_srgb,var(--pw-ink)_10%,transparent))_drop-shadow(0_10px_18px_color-mix(in_srgb,var(--pw-ink)_14%,transparent))]";

export interface TicketProps {
  /** The ticket's name for screen readers: "Visit ticket, Tuesday 2 December". */
  label: string;
  hospitalName: string;
  /** "MH": shown in a square at the top left. */
  hospitalInitials?: string;
  /** The small line under the hospital: "Kampala · Tether visit ticket". */
  kicker?: string;
  /** "2" */
  day: string;
  /** "Tuesday · December" */
  dayLine: string;
  /** "08:00 to 10:00" for a clinic day, "10:40" for a doctor's time. A " to " becomes an arrow. */
  window: string;
  /** "Seen in turn" or "Come 15 minutes early": never a position, a count ahead or a wait (MR4). */
  note?: string;
  /** A word on the navy half, such as "Paid". Payment is never red (MR5). */
  badge?: string;
  /** Clinic, room, block: the boxed fields on the navy half, as on a boarding pass. Three fit best. */
  details: readonly { label: string; value: string }[];
  /** Who the ticket is for, large on the stub: { label: "Patient", value: "Amina Nakato" }. */
  holder?: { label: string; value: string };
  /** The word printed up the stub's edge, as "Admit one" is: "Visit ticket". */
  stubLabel?: string;
  /** The desk code, grouped ("K7M 42Q"); null when the visit has none. */
  code: string | null;
  /** Over the code: "Ticket number" or "Desk code". */
  codeLabel?: string;
  /** Under the code: "Show this code at the desk". */
  codeHint?: string;
  /** On the stub above the code: the payment line (TicketLine). */
  children?: ReactNode;
  /** One small ticket for a list of visits: the day, the clinic and window, the code. */
  compact?: boolean;
  /** "TUE": the compact ticket's weekday over the day. */
  weekday?: string;
  className?: string;
}

/** "08:00 to 10:00" → 08:00 → 10:00, the arrow drawn and the words kept for screen readers. */
function TicketWindow({ window: w, className }: { window: string; className?: string }) {
  const parts = w.split(" to ");
  if (parts.length !== 2) return <span className={cn("tabular-nums", className)}>{w}</span>;
  return (
    <span className={cn("inline-flex items-center gap-2 tabular-nums", className)}>
      <span className="sr-only">{w}</span>
      <span aria-hidden>{parts[0]}</span>
      <ArrowRightIcon aria-hidden strokeWidth={2} className="size-[0.8em] opacity-70" />
      <span aria-hidden>{parts[1]}</span>
    </span>
  );
}

/**
 * The visit ticket (Set 8; redesigned after the owner's comment to look like a real ticket, 29 Nov 2026): one
 * design for the six tickets there were (ADR 0490). Paper with rounded-in corners. A navy half with the hospital,
 * the day large in ticket pink beside its weekday and month, the window as a time with an arrow, and boxed fields
 * as on a boarding pass. A perforation of punched holes between two half-circle notches. A light stub, like the
 * paper part you keep: its word printed up the edge, who it is for, the payment line, and the code large in mono.
 * It lies sideways when it has 38rem of room and stands up below that (a container query, not the screen). The
 * stub stays light in both themes. Data comes from `ticketView` in packages/patient-core; every word from the
 * screen's copy. No barcode or QR: the desk reads the code aloud, and a mark nothing can scan would mislead.
 */
export function Ticket(p: TicketProps) {
  if (p.compact) return <TicketCompact {...p} />;
  const code = p.code ?? "—";
  return (
    <div
      className={cn(
        "@container/ticket grid w-full min-w-0 grid-cols-[minmax(0,48rem)]",
        PAPER_SHADOW,
        p.className,
      )}
    >
      <article
        aria-label={p.label}
        style={CORNERS(14)}
        className="flex min-w-0 flex-col rounded-[6px] @[38rem]/ticket:flex-row"
      >
        <div className="bg-pw-ticket-navy text-pw-ticket-on-navy flex min-w-0 flex-1 flex-col gap-5 p-6 @[38rem]/ticket:pr-5">
          <div className="flex items-start gap-3">
            {p.hospitalInitials ? (
              <span
                aria-hidden
                className="border-pw-on-band-2/40 grid size-10 shrink-0 place-items-center rounded-[10px] border text-[0.8125rem] font-bold tracking-[0.04em]"
              >
                {p.hospitalInitials}
              </span>
            ) : null}
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="m-0 text-[0.9375rem] leading-snug font-semibold">{p.hospitalName}</p>
              {p.kicker ? (
                <p className="text-pw-on-band-2 m-0 text-[0.6875rem] font-semibold tracking-[0.12em] uppercase">
                  {p.kicker}
                </p>
              ) : null}
            </div>
            {p.badge ? (
              <span className="border-pw-ticket-day text-pw-ticket-day shrink-0 rotate-[-4deg] rounded-[6px] border-2 px-2 py-0.5 text-[0.75rem] font-bold tracking-[0.1em] uppercase">
                {p.badge}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="text-pw-ticket-day text-[4.5rem] leading-[0.85] font-semibold tracking-[-0.03em] tabular-nums">
              {p.day}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-pw-on-band-2 text-[0.75rem] font-semibold tracking-[0.12em] uppercase">
                {p.dayLine}
              </span>
              <TicketWindow
                window={p.window}
                className="text-[1.5rem] leading-tight font-semibold"
              />
              {p.note ? <span className="text-pw-on-band-2 text-[0.8125rem]">{p.note}</span> : null}
            </div>
          </div>

          {p.details.length ? (
            <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2">
              {p.details.map((d) => (
                <div
                  key={d.label}
                  className="border-pw-on-band-2/35 flex min-w-0 flex-col gap-0.5 rounded-[8px] border px-3 py-2"
                >
                  <dt className="text-pw-on-band-2 text-[0.625rem] font-semibold tracking-[0.12em] uppercase">
                    {d.label}
                  </dt>
                  <dd className="m-0 text-[0.9375rem] leading-snug font-semibold">{d.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        {/* The perforation: across the ticket when it stands up, down it when it lies sideways. */}
        <div
          aria-hidden
          style={PERF(true)}
          className="bg-pw-ticket-stub h-6 w-full shrink-0 @[38rem]/ticket:hidden"
        />
        <div
          aria-hidden
          style={PERF(false)}
          className="bg-pw-ticket-stub hidden w-6 shrink-0 @[38rem]/ticket:block"
        />

        <div className="bg-pw-ticket-stub text-pw-ticket-on-stub relative flex min-w-0 flex-col gap-4 px-6 pt-2 pb-6 @[38rem]/ticket:w-[17.5rem] @[38rem]/ticket:pt-6 @[38rem]/ticket:pr-12 @[38rem]/ticket:pl-2">
          {p.stubLabel ? (
            // Printed up the stub's edge when the ticket lies sideways; across its top when it stands up.
            <span className="text-pw-ticket-on-stub/60 text-[0.6875rem] font-bold tracking-[0.2em] uppercase @[38rem]/ticket:absolute @[38rem]/ticket:top-1/2 @[38rem]/ticket:right-3 @[38rem]/ticket:origin-center @[38rem]/ticket:translate-x-1/2 @[38rem]/ticket:-translate-y-1/2 @[38rem]/ticket:rotate-90">
              {p.stubLabel}
            </span>
          ) : null}
          {p.holder ? (
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-pw-ticket-on-stub/65 text-[0.625rem] font-semibold tracking-[0.12em] uppercase">
                {p.holder.label}
              </span>
              <span className="text-[1.125rem] leading-snug font-semibold">{p.holder.value}</span>
            </div>
          ) : null}
          {p.children}
          <div className="mt-auto flex flex-col gap-1">
            {p.codeLabel ? (
              <span className="text-pw-ticket-on-stub/65 text-[0.625rem] font-semibold tracking-[0.12em] uppercase">
                {p.codeLabel}
              </span>
            ) : null}
            <span
              aria-label={p.code ? spokenCode(p.code) : undefined}
              className="font-mono text-[1.75rem] leading-none font-bold tracking-[0.14em] tabular-nums"
            >
              {code}
            </span>
            {p.codeHint ? (
              <span className="text-pw-ticket-on-stub/70 text-[0.75rem]">{p.codeHint}</span>
            ) : null}
          </div>
        </div>
      </article>
    </div>
  );
}

/**
 * The compact ticket: a small stub for a list of visits. The day in its navy block, a perforation, the clinic and
 * window on the paper, and the code at the right past a second perforation.
 */
function TicketCompact(p: TicketProps) {
  const first = p.details[0];
  return (
    <div className={cn("min-w-0", PAPER_SHADOW, p.className)}>
      <article aria-label={p.label} style={CORNERS(9)} className="flex min-w-0 items-stretch">
        <div className="bg-pw-ticket-navy text-pw-ticket-on-navy flex w-[4.5rem] shrink-0 flex-col items-center justify-center gap-1 py-3">
          {p.weekday ? (
            <span className="text-pw-on-band-2 text-[0.625rem] font-bold tracking-[0.14em]">
              {p.weekday}
            </span>
          ) : null}
          <span className="text-pw-ticket-day text-[1.875rem] leading-none font-semibold tabular-nums">
            {p.day}
          </span>
        </div>
        <div aria-hidden style={PERF(false)} className="bg-pw-ticket-stub w-4 shrink-0" />
        <div className="bg-pw-ticket-stub text-pw-ticket-on-stub flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-3 pr-3 pl-3">
          <span className="text-[1rem] leading-snug font-semibold">
            {first ? first.value : p.hospitalName}
          </span>
          <span className="text-pw-ticket-on-stub/75 text-[0.875rem]">
            <TicketWindow window={p.window} />
            {p.note ? <span> · {p.note}</span> : null}
          </span>
          {p.badge ? (
            <span className="text-pw-ticket-on-stub text-[0.6875rem] font-bold tracking-[0.12em] uppercase">
              {p.badge}
            </span>
          ) : null}
        </div>
        <div aria-hidden style={PERF(false)} className="bg-pw-ticket-stub w-4 shrink-0" />
        <div className="bg-pw-ticket-stub text-pw-ticket-on-stub flex shrink-0 flex-col items-center justify-center py-3 pr-4 pl-1">
          <span
            aria-label={p.code ? spokenCode(p.code) : undefined}
            className="font-mono text-[0.9375rem] leading-tight font-bold tracking-[0.1em]"
          >
            {p.code ?? "—"}
          </span>
        </div>
      </article>
    </div>
  );
}

/**
 * A line on the ticket's stub: the payment ("UGX 20,000 to pay" with Pay now, "Paid by MTN MoMo, R 0042"). It
 * takes the stub's own ink, so it reads the same in both themes. Payment is never red (MR5).
 */
export function TicketLine({
  children,
  action,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-pw-ticket-tear text-pw-ticket-on-stub flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-y border-dashed py-2.5 text-[0.8125rem] font-semibold",
        className,
      )}
    >
      <span className="min-w-0 tabular-nums">{children}</span>
      {action}
    </div>
  );
}

// ─── IdCard ─────────────────────────────────────────────────────────────────────────────────────────

/** The card's material: navy for the health card; the membership tiers' own. Decoration, never a clinical state. */
export type CardMaterial = "band" | "basic" | "plus-family" | "plus-care" | "family-care";

const MATERIAL: Record<CardMaterial, string> = {
  band: "bg-pw-band text-pw-on-band",
  basic: "bg-pw-tier-basic text-pw-tier-on-basic",
  "plus-family": "bg-pw-tier-plus-family text-pw-tier-on-tier",
  "plus-care": "bg-pw-tier-plus-care text-pw-tier-on-tier",
  "family-care": "bg-pw-tier-family-care text-pw-tier-on-tier",
};

const MICRO = "block text-[0.625rem] leading-tight font-semibold tracking-[0.14em] uppercase";

export interface IdCardRow {
  label: string;
  value: string;
  /** Kept off the card until the holder asks (conditions, by default). */
  hidden?: boolean;
}

/** The fine security lines printed on real cards: rings from a corner, in the card's own ink. Decoration. */
function Guilloche() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 252"
      preserveAspectRatio="xMaxYMax slice"
      className="pointer-events-none absolute inset-0 size-full opacity-[0.09]"
    >
      {Array.from({ length: 14 }, (_, i) => (
        <circle
          key={i}
          cx="400"
          cy="252"
          r={60 + i * 16}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <circle
          key={`b${i}`}
          cx="-20"
          cy="-30"
          r={40 + i * 14}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
        />
      ))}
    </svg>
  );
}

/**
 * The card in the wallet (Set 8; redesigned after the owner's comment and the card references, 29 Nov 2026): one
 * part for the health card and the membership card. A real card's build: 1.586:1 with rounded corners, the fine
 * security lines of a printed card, the brand at the top with the tier in spaced capitals (no chip: nothing on
 * this card is read by a machine; owner, 29 Nov 2026), the number large in grouped mono, and the holder and one fact along the bottom edge. The back is a card's back:
 * the dark stripe across the top, the signature strip with the holder's name and the last digits, then the
 * medical ID for whoever finds the card or treats the holder, the rows the holder keeps hidden until asked, a line
 * for if found, and a slot for a QR of a short-lived token (drawn by the caller; never PHI, never a fake).
 * "Turn over" is a real button under the card; the turn is 400ms on the system's ease, and under reduced motion the
 * faces swap. The face turned away is hidden from screen readers and the keyboard. Every word comes from the screen.
 */
export function IdCard({
  label,
  brand,
  badge,
  number,
  numberLabel,
  holder,
  holderLabel,
  aside,
  material = "band",
  back,
  turnLabels,
  revealLabel,
  className,
}: {
  /** The card's name for screen readers: "Health card". */
  label: string;
  /** "Tether" */
  brand: string;
  /** The tier, or what the card is: "Plus Care". */
  badge?: string;
  /** "TT-4821 0093", or words when there is no number yet ("Given at your first visit"). */
  number: string;
  numberLabel?: string;
  holder: string;
  holderLabel?: string;
  /** One more fact at the bottom right: { label: "Age", value: "34" }. */
  aside?: { label: string; value: string };
  material?: CardMaterial;
  back: {
    title: string;
    rows: readonly IdCardRow[];
    /** "If found, please call 0772 000 000." */
    ifFound?: string;
    /** A QR of a short-lived token, drawn by the caller. */
    qr?: ReactNode;
    qrNote?: string;
  };
  /** The button's words: ["Turn over", "Turn back"]. */
  turnLabels: readonly [string, string];
  /** The words that show a hidden row: "Show conditions". */
  revealLabel?: string;
  className?: string;
}) {
  const [turned, setTurned] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const coded = /\d/.test(number);
  const tail = number.replace(/\D/g, "").slice(-4);
  const face =
    "rounded-[1.125rem] shadow-pw-float [grid-area:1/1] backface-hidden transition-[visibility] delay-200 duration-0 motion-reduce:delay-0";
  return (
    <div className={cn("flex w-full flex-col items-center gap-4", className)}>
      <section aria-label={label} className="w-full max-w-[24rem] perspective-[1200px]">
        <div
          className={cn(
            "ease-expo-out grid aspect-[1.586] grid-cols-[minmax(0,1fr)] transition-transform duration-400 transform-3d motion-reduce:transition-none",
            turned && "rotate-y-180 motion-reduce:rotate-y-0",
          )}
        >
          {/* Front */}
          <div
            aria-hidden={turned}
            className={cn(
              face,
              MATERIAL[material],
              "relative flex flex-col overflow-hidden px-[6.5%] pt-[6%] pb-[6.5%]",
              turned && "invisible",
            )}
          >
            <Guilloche />
            <div className="relative flex items-start justify-between gap-3">
              <span className="text-[1.25rem] leading-none font-semibold tracking-[-0.01em]">
                {brand}
              </span>
              {badge ? (
                <span
                  className={cn(
                    "pt-0.5 text-[0.6875rem] font-bold tracking-[0.18em] uppercase",
                    material === "family-care" ? "text-pw-tier-gold" : "opacity-80",
                  )}
                >
                  {badge}
                </span>
              ) : null}
            </div>
            <div className="relative mt-auto flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                {numberLabel ? (
                  <span className={cn(MICRO, "opacity-65")}>{numberLabel}</span>
                ) : null}
                <span
                  className={cn(
                    coded
                      ? "font-mono text-[1.3125rem] leading-tight font-semibold tracking-[0.14em] [text-shadow:0_1px_0_color-mix(in_srgb,currentColor_25%,transparent)]"
                      : "text-[0.9375rem] font-semibold opacity-85",
                  )}
                >
                  {number}
                </span>
              </div>
            </div>
            <div className="relative mt-[5%] flex items-end justify-between gap-3">
              <span className="min-w-0">
                {holderLabel ? (
                  <span className={cn(MICRO, "opacity-65")}>{holderLabel}</span>
                ) : null}
                <span className="block text-[0.875rem] leading-snug font-semibold tracking-[0.08em] uppercase">
                  {holder}
                </span>
              </span>
              {aside ? (
                <span className="shrink-0 text-right">
                  <span className={cn(MICRO, "opacity-65")}>{aside.label}</span>
                  <span className="block text-[0.875rem] font-semibold tabular-nums">
                    {aside.value}
                  </span>
                </span>
              ) : null}
            </div>
          </div>

          {/* Back */}
          <div
            aria-hidden={!turned}
            className={cn(
              face,
              "bg-pw-surface text-pw-ink flex rotate-y-180 flex-col overflow-hidden border border-transparent motion-reduce:rotate-y-0",
              !turned && "invisible",
            )}
          >
            <span aria-hidden className="bg-pw-band mt-[5%] block h-[13%] w-full shrink-0" />
            <div className="flex min-h-0 flex-1 gap-3 px-[5%] pt-2.5 pb-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {/* The signature strip: the holder's name, as signed, and the last digits. */}
                <div className="bg-pw-surface-2 flex items-center justify-between gap-2 rounded-[4px] px-2.5 py-1">
                  <span className="truncate text-[0.875rem] font-medium italic">{holder}</span>
                  {tail ? (
                    <span className="text-pw-ink-3 shrink-0 font-mono text-[0.75rem]">{tail}</span>
                  ) : null}
                </div>
                <span className={cn(MICRO, "text-pw-accent-text mt-0.5")}>{back.title}</span>
                <dl className="m-0 flex flex-col gap-0.5">
                  {back.rows.map((r) =>
                    r.hidden && !revealed ? (
                      revealLabel ? (
                        <div key={r.label} className="flex justify-between gap-3">
                          <dt className="text-pw-ink-3 text-[0.75rem]">{r.label}</dt>
                          <dd className="m-0">
                            <button
                              type="button"
                              onClick={() => setRevealed(true)}
                              className={cn(
                                "text-pw-accent-text cursor-pointer rounded-[4px] text-[0.75rem] font-semibold underline underline-offset-2",
                                FOCUS,
                              )}
                            >
                              {revealLabel}
                            </button>
                          </dd>
                        </div>
                      ) : null
                    ) : (
                      <div
                        key={r.label}
                        className="flex min-w-0 justify-between gap-3 text-[0.75rem] leading-snug"
                      >
                        <dt className="text-pw-ink-3 shrink-0">{r.label}</dt>
                        <dd className="m-0 min-w-0 truncate text-right font-semibold">{r.value}</dd>
                      </div>
                    ),
                  )}
                </dl>
                {back.ifFound ? (
                  <p className="text-pw-ink-2 m-0 mt-auto text-[0.6875rem] leading-snug">
                    {back.ifFound}
                  </p>
                ) : null}
              </div>
              {back.qr ? (
                <div className="flex w-[22%] shrink-0 flex-col items-center gap-1">
                  {back.qr}
                  {back.qrNote ? (
                    <span className="text-pw-ink-3 text-center text-[0.625rem] leading-tight">
                      {back.qrNote}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>
      <Button tone="soft" size="m" aria-pressed={turned} onClick={() => setTurned((t) => !t)}>
        {turned ? turnLabels[1] : turnLabels[0]}
      </Button>
    </div>
  );
}

// ─── Receipt ────────────────────────────────────────────────────────────────────────────────────────

// The receipt's bottom edge: a row of half-circle bites, cut with a mask, so the page shows through.
const SCALLOP = {
  WebkitMaskImage:
    "linear-gradient(black, black), radial-gradient(circle at 50% 100%, transparent 6px, black 6.5px)",
  WebkitMaskSize: "100% calc(100% - 7px), 18px 100%",
  WebkitMaskPosition: "top, 9px bottom",
  WebkitMaskRepeat: "no-repeat, repeat-x",
  maskImage:
    "linear-gradient(black, black), radial-gradient(circle at 50% 100%, transparent 6px, black 6.5px)",
  maskSize: "100% calc(100% - 7px), 18px 100%",
  maskPosition: "top, 9px bottom",
  maskRepeat: "no-repeat, repeat-x",
} as const;

/**
 * A receipt (Set 8; redesigned after the owner's comment and the receipt references, 29 Nov 2026). Paper: a mark
 * and a title at the top ("Payment received"), the amount large, a perforation with two notches, the facts as
 * label and value (receipt number in mono, date and time), each line of the bill, the total, how it was paid in a
 * soft panel, the small print, and a bitten bottom edge. Amounts arrive formatted (`feeText` in patient-core). Money
 * is never red (MR5); a confidential clinic's line already reads "Clinic visit" (MR7).
 */
export function Receipt({
  title,
  note,
  amount,
  facts,
  lines,
  total,
  method,
  smallPrint,
  className,
}: {
  /** "Payment received" */
  title: string;
  /** "Skip the cash office: show this at the desk." */
  note?: string;
  /** The amount, large at the top: "UGX 21,000". */
  amount: string;
  /** Receipt number, date and time: { label: "Receipt", value: "R 0042", mono: true }. */
  facts?: readonly { label: string; value: string; mono?: boolean }[];
  lines: readonly { label: string; amount: string }[];
  total: { label: string; amount: string };
  /** How it was paid: { label: "Paid by", value: "MTN MoMo", note: "077 ••• 4821" }. */
  method?: { label: string; value: string; note?: string };
  smallPrint?: readonly string[];
  className?: string;
}) {
  return (
    <div className={cn("w-full max-w-[23rem] min-w-0", PAPER_SHADOW, className)}>
      <section
        aria-label={title}
        style={SCALLOP}
        className="bg-pw-ticket-stub text-pw-ticket-on-stub flex flex-col rounded-t-[18px]"
      >
        <header className="flex flex-col items-center gap-2 px-6 pt-7 pb-5 text-center">
          <span className="bg-pw-ticket-navy text-pw-ticket-day grid size-12 place-items-center rounded-full">
            <CheckIcon {...ICON} strokeWidth={2.4} className="size-6" />
          </span>
          <h3 className="m-0 mt-1 text-[1.0625rem] font-semibold">{title}</h3>
          {note ? <p className="text-pw-ticket-on-stub/70 m-0 text-[0.8125rem]">{note}</p> : null}
          <p className="m-0 mt-1 text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">
            {amount}
          </p>
        </header>
        <div aria-hidden style={PERF(true)} className="bg-pw-ticket-stub h-6 w-full shrink-0" />
        <div className="flex flex-col gap-4 px-6 pt-3 pb-9">
          {facts?.length ? (
            <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3">
              {facts.map((f) => (
                <div key={f.label} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-pw-ticket-on-stub/60 text-[0.6875rem] font-semibold tracking-[0.1em] uppercase">
                    {f.label}
                  </dt>
                  <dd
                    className={cn(
                      "m-0 text-[0.875rem] font-semibold",
                      f.mono && "font-mono tracking-[0.06em]",
                    )}
                  >
                    {f.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          <dl className="m-0 flex flex-col gap-2 text-[0.9375rem]">
            {lines.map((l) => (
              <div key={l.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-pw-ticket-on-stub/80 min-w-0">{l.label}</dt>
                <dd className="m-0 shrink-0 tabular-nums">{l.amount}</dd>
              </div>
            ))}
            <div className="border-pw-ticket-tear mt-1 flex items-baseline justify-between gap-3 border-t border-dashed pt-3 font-semibold">
              <dt>{total.label}</dt>
              <dd className="m-0 text-[1.0625rem] tabular-nums">{total.amount}</dd>
            </div>
          </dl>
          {method ? (
            <div className="border-pw-ticket-tear flex items-center gap-3 rounded-[12px] border px-3 py-2.5">
              <span
                aria-hidden
                className="bg-pw-ticket-navy text-pw-ticket-on-navy grid size-9 shrink-0 place-items-center rounded-[10px]"
              >
                <SmartphoneIcon {...ICON} className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-pw-ticket-on-stub/60 text-[0.75rem]">{method.label}</span>
                <span className="text-[0.875rem] font-semibold">
                  {method.value}
                  {method.note ? (
                    <span className="text-pw-ticket-on-stub/70 font-normal tabular-nums">
                      {" "}
                      · {method.note}
                    </span>
                  ) : null}
                </span>
              </span>
            </div>
          ) : null}
          {smallPrint?.length ? (
            <div className="text-pw-ticket-on-stub/60 flex flex-col gap-0.5 text-center text-[0.75rem]">
              {smallPrint.map((t) => (
                <p key={t} className="m-0">
                  {t}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

// ─── PlanCard ───────────────────────────────────────────────────────────────────────────────────────

/**
 * One plan to choose (Set 8; redesigned after the owner's comment and the pricing references, 29 Nov 2026). An
 * icon mark that sits on the card's top edge in the plan's material, the plan's name in spaced capitals, the price
 * large with its period, one line on who it is for, one full-width action, a rule, and what it gives, each with a
 * ticked circle. `featured` turns the card navy and lifts it (the plan most people choose, or the holder's own);
 * the current plan also says so in words (`currentLabel`). Prices arrive formatted from the server's approved rows.
 */
export function PlanCard({
  name,
  material,
  icon,
  price,
  period,
  description,
  priceNote,
  features,
  smallPrint,
  action,
  featured,
  current,
  currentLabel,
  className,
}: {
  name: string;
  material: CardMaterial;
  /** A Lucide icon element for the mark on the top edge. */
  icon?: ReactNode;
  /** "UGX 25,000" */
  price: string;
  /** "/ month" */
  period: string;
  /** "For you and your readings" */
  description?: string;
  /** "Yearly: UGX 250,000 · A year for the price of 10 months" */
  priceNote?: string;
  features: readonly string[];
  smallPrint?: string;
  action?: ReactNode;
  /** Navy and lifted: the plan most choose, or the holder's own. */
  featured?: boolean;
  current?: boolean;
  /** "Your plan" */
  currentLabel?: string;
  className?: string;
}) {
  const body = (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute -top-6 left-1/2 grid size-12 -translate-x-1/2 place-items-center rounded-full border-4 [&_svg]:size-5",
          featured ? "border-pw-band" : "border-pw-surface",
          MATERIAL[material],
        )}
      >
        {icon}
      </span>
      <div className="flex flex-col items-center gap-2 pt-4 text-center">
        <span className="flex flex-wrap items-center justify-center gap-2">
          <h3 className="m-0 text-[0.75rem] font-semibold tracking-[0.16em] uppercase opacity-80">
            {name}
          </h3>
          {current && currentLabel ? (
            <Tag tone={featured ? "outline" : "accent"}>{currentLabel}</Tag>
          ) : null}
        </span>
        <p className="m-0 flex flex-wrap items-baseline justify-center gap-x-1 tabular-nums">
          <span className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em]">
            {price}
          </span>
          <span className="text-[0.875rem] opacity-70">{period}</span>
        </p>
        {description ? <p className="m-0 text-[0.875rem] opacity-80">{description}</p> : null}
        {priceNote ? (
          <p className="m-0 text-[0.75rem] tabular-nums opacity-65">{priceNote}</p>
        ) : null}
      </div>
      {action ? <div className="flex flex-col">{action}</div> : null}
      <ul
        className={cn(
          "m-0 flex list-none flex-col gap-2.5 border-t p-0 pt-4",
          featured ? "border-pw-on-band-2/25" : "border-pw-line",
        )}
      >
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-[0.875rem] leading-snug">
            <span
              aria-hidden
              className={cn(
                "mt-px grid size-[1.125rem] shrink-0 place-items-center rounded-full",
                featured ? "bg-pw-on-band text-pw-band" : "bg-pw-accent-tint text-pw-accent-text",
              )}
            >
              <CheckIcon {...ICON} strokeWidth={3} className="size-3" />
            </span>
            <span className={cn(!featured && "text-pw-ink-2")}>{f}</span>
          </li>
        ))}
      </ul>
      {smallPrint ? (
        <p className="m-0 text-center text-[0.75rem] opacity-65">{smallPrint}</p>
      ) : null}
    </>
  );
  const frame = cn(
    "relative mt-6 flex flex-col gap-5 rounded-[22px] px-5 pt-5 pb-6",
    "in-data-[density=desk]:rounded-[18px] in-data-[density=desk]:px-4",
    className,
  );
  return featured ? (
    <Band aria-label={name} className={cn(frame, "shadow-pw-float md:-translate-y-3")}>
      {body}
    </Band>
  ) : (
    <section
      aria-label={name}
      className={cn(frame, CARD_SURFACE, "shadow-pw-card border border-transparent")}
    >
      {body}
    </section>
  );
}

// ─── PatientBand ────────────────────────────────────────────────────────────────────────────────────

/** A patient's name: the family name is shown in capitals so it is never mistaken, whatever the order. */
export type PatientName = string | { family: string; given?: string; title?: string };

export interface PatientBandProps {
  /** The name, or the code when the name is not revealed (never a made-up name). */
  name: PatientName;
  /** Date of birth, the second person-specific identifier: { label: "Born", date: "08-Jan-1992", age: "34y" }. */
  born?: { label: string; date: string; age: string; note?: string };
  /** "Female": what the record holds (sex drives reference ranges). */
  sex?: string;
  /** "34 y · Female", only when there is no date of birth. */
  ageSex?: string;
  /** Each labelled and shown in full, grouped by the engine: { label: "MRN", value: "0042 118" }. In mono. */
  identifiers: readonly { label: string; value: string }[];
  /** A signed photo URL (a photo helps catch the wrong patient), else initials; never a stock face. */
  photo?: { name: string; src?: string };
  /** "Ward 4B · Bed 08": where they are now. Shown under the identifiers; never an identifier. */
  place?: string;
  /** High-priority alerts that stay in sight (isolation, and what the CSO decides belongs here). */
  alerts?: readonly { tone: StatusTone; word: string }[];
  /** The alerts line's label: "Alerts". */
  alertsLabel?: string;
  /**
   * The allergy line, as the engine words it (`lib/emr/allergy.ts`): items worst first, or a state in words. "No
   * known drug allergies", "Not recorded" and "Unable to assess" are three different things; the tone comes from
   * the engine. `reviewed` says when and by whom.
   */
  allergy: {
    label: string;
    items?: readonly { text: string; note?: string }[];
    words?: string;
    tone?: StatusTone;
    reviewed?: string;
    action?: ReactNode;
  };
  /** Weight and when it was taken; doses per kilogram need it. `tone: "caution"` when missing or old. */
  weight?: { label: string; value: string; when?: string; tone?: StatusTone; action?: ReactNode };
  /** Pregnant, "Died 2 Dec 2026", "1 critical result to acknowledge": StatusTags, words always. */
  flags?: readonly { tone: StatusTone; word: string }[];
  /** "Restricted": a lock and the word. It hides contact and place in the engine, never the identifiers. */
  restricted?: string;
  /** Read first by a screen reader: one sentence with all of the above. */
  summary: string;
  /** Words for "+2 more" in the strip: (n) => `${n} more`. */
  moreLabel?: (n: number) => string;
  /** `bar` at the top of a record; `band` navy (the lab); `strip` one line inside a dialog. */
  variant?: "bar" | "band" | "strip";
  /** Stays in view while the record scrolls (the page gives the offset with `className`). */
  sticky?: boolean;
  headingLevel?: "h1" | "h2" | "h3";
  className?: string;
}

/** A state in words, or a plain word when there is no tone. */
function StateWords({ tone, children }: { tone?: StatusTone; children: string }) {
  return tone ? (
    <StatusTag tone={tone}>{children}</StatusTag>
  ) : (
    <span className="text-[0.9375rem] font-semibold">{children}</span>
  );
}

/** "NAKATO, Amina (Ms)": the family name in capitals by style, so a screen reader still reads it as a word. */
function NameText({ name }: { name: PatientName }) {
  if (typeof name === "string") return <>{name}</>;
  return (
    <>
      <span className="uppercase">{name.family}</span>
      {name.given ? `, ${name.given}` : ""}
      {name.title ? <span className="font-normal opacity-70"> ({name.title})</span> : null}
    </>
  );
}

/** A photo when there is one, else initials; a square with soft corners, so it reads as an identity photo. */
function BandPhoto({ photo, size }: { photo: { name: string; src?: string }; size: "l" | "s" }) {
  const initials = photo.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "bg-pw-accent-tint text-pw-accent-text grid shrink-0 place-items-center overflow-hidden font-semibold",
        size === "l"
          ? "size-16 rounded-[16px] text-[1.25rem] in-data-[density=desk]:size-14 in-data-[density=desk]:rounded-[14px] in-data-[density=desk]:text-[1.0625rem]"
          : "size-8 rounded-[8px] text-[0.75rem]",
      )}
    >
      {photo.src ? (
        // A plain img: the kit cannot assume next/image's loader; the URL is signed and short-lived.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.src} alt="" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

/**
 * Who this is, on every clinical screen (Set 8; one part for the seven identity strips; reworked after the patient
 * banner research, 29 Nov 2026: the NHS CUI patient banner, WHO's two-identifier rule, the Epic and Oracle Health
 * headers, the VA clinical design header, and the photo trials). Two zones, so it is never mistaken for the page:
 *
 *   identity ... a photo (or initials), the name with the family name in capitals, "Born 08-Jan-1992 (34y)" and
 *                sex, every identifier labelled and in full in mono, then where they are (never an identifier);
 *                flags at the right as StatusTags in words; restricted as a lock and a word
 *   safety ..... the lines that never fold away, even on a phone: alerts (isolation), allergies (worst first, or
 *                the engine's words, with when they were reviewed) and weight with when it was taken
 *
 * Everything comes from the engines and the screen's copy; the kit decides nothing clinical. The summary is read
 * first. `bar` sits at the top of a record (`sticky` keeps it there), `band` heads a workspace in navy, `strip` keeps
 * the patient in sight inside a dialog: the name, date of birth, an identifier and the allergies, never cut to
 * nothing ("+2 more").
 */
export function PatientBand({
  name,
  born,
  sex,
  ageSex,
  identifiers,
  photo,
  place,
  alerts,
  alertsLabel,
  allergy,
  weight,
  flags,
  restricted,
  summary,
  moreLabel = (n) => `+${n}`,
  variant = "bar",
  sticky,
  headingLevel = "h2",
  className,
}: PatientBandProps) {
  const H = headingLevel;
  const id = useId();
  const items = allergy.items ?? [];
  const bornText = born ? `${born.label} ${born.date} (${born.age})` : null;

  if (variant === "strip") {
    const shown = items.slice(0, 2);
    const more = items.length - shown.length;
    return (
      <section
        aria-labelledby={id}
        className={cn(
          "border-pw-line-strong bg-pw-surface text-pw-ink flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[12px] border px-3 py-2 text-[0.875rem]",
          className,
        )}
      >
        <p className="sr-only">{summary}</p>
        <span className="flex min-w-0 items-center gap-2">
          {photo ? <BandPhoto photo={photo} size="s" /> : null}
          <H id={id} className="m-0 text-[0.9375rem] font-semibold">
            <NameText name={name} />
          </H>
        </span>
        {bornText ? (
          <span className="text-pw-ink-2 tabular-nums">{bornText}</span>
        ) : ageSex ? (
          <span className="text-pw-ink-2 tabular-nums">{ageSex}</span>
        ) : null}
        {identifiers[0] ? (
          <span className="inline-flex items-baseline gap-1.5">
            <span className="text-pw-ink-3 text-[0.75rem] font-semibold">
              {identifiers[0].label}
            </span>
            <span className="font-mono tabular-nums">{identifiers[0].value}</span>
          </span>
        ) : null}
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="text-pw-ink-3">{allergy.label}</span>
          {shown.length ? (
            <>
              {shown.map((a) => (
                <span
                  key={a.text}
                  className="border-pw-line-strong rounded-[6px] border px-1.5 text-[0.8125rem] font-semibold"
                >
                  {a.text}
                </span>
              ))}
              {more > 0 ? (
                <span className="text-pw-ink-2 text-[0.8125rem] font-semibold">
                  {moreLabel(more)}
                </span>
              ) : null}
            </>
          ) : (
            <StateWords tone={allergy.tone}>{allergy.words ?? ""}</StateWords>
          )}
        </span>
        {weight ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="text-pw-ink-3">{weight.label}</span>
            <StateWords tone={weight.tone}>{weight.value}</StateWords>
          </span>
        ) : null}
        {[...(alerts ?? []), ...(flags ?? [])].map((f) => (
          <StatusTag key={f.word} tone={f.tone}>
            {f.word}
          </StatusTag>
        ))}
      </section>
    );
  }

  const onBand = variant === "band";
  const line = (label: string, value: ReactNode, side?: ReactNode) => (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 @[36rem]/band:grid-cols-[7rem_minmax(0,1fr)_auto]">
      <span className="text-[0.75rem] font-semibold tracking-[0.06em] uppercase opacity-65">
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">{value}</div>
      {side ? (
        <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 @[36rem]/band:col-start-3 @[36rem]/band:row-start-1 @[36rem]/band:justify-end">
          {side}
        </div>
      ) : null}
    </div>
  );
  const quiet = (t?: string) =>
    t ? <span className="text-[0.8125rem] opacity-65">{t}</span> : null;

  const identity = (
    <div
      className={cn(
        "flex flex-wrap items-start gap-x-4 gap-y-3 px-5 py-4 in-data-[density=desk]:px-4 in-data-[density=desk]:py-3",
        !onBand && "bg-pw-surface-2",
      )}
    >
      {photo ? <BandPhoto photo={photo} size="l" /> : null}
      <div className="flex min-w-[12rem] flex-1 flex-col gap-1">
        <H
          id={id}
          className="m-0 text-[1.375rem] leading-tight font-semibold tracking-[-0.01em] in-data-[density=desk]:text-[1.1875rem]"
        >
          <NameText name={name} />
        </H>
        {bornText || sex || ageSex ? (
          <p className="m-0 flex flex-wrap gap-x-3 text-[0.9375rem] tabular-nums">
            {bornText ? (
              <span>
                {bornText}
                {born?.note ? <span className="opacity-65"> · {born.note}</span> : null}
              </span>
            ) : ageSex ? (
              <span>{ageSex}</span>
            ) : null}
            {sex && bornText ? <span>{sex}</span> : null}
          </p>
        ) : null}
        <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1">
          {identifiers.map((x) => (
            <div key={x.label} className="flex items-baseline gap-1.5">
              <dt className="text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-60">
                {x.label}
              </dt>
              <dd className="m-0 font-mono text-[0.9375rem] font-medium tracking-[0.03em] tabular-nums">
                {x.value}
              </dd>
            </div>
          ))}
        </dl>
        {place ? <p className="m-0 text-[0.8125rem] opacity-70">{place}</p> : null}
      </div>
      {flags?.length || restricted ? (
        <div className="flex max-w-full flex-wrap items-start gap-2 @[36rem]/band:max-w-[45%] @[36rem]/band:justify-end">
          {flags?.map((f) => (
            <StatusTag key={f.word} tone={f.tone}>
              {f.word}
            </StatusTag>
          ))}
          {restricted ? (
            <span className="inline-flex min-h-7 items-center gap-1.5 text-[0.8125rem] font-semibold">
              <LockIcon {...ICON} className="size-3.5" />
              {restricted}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  const safety = (
    <div
      className={cn(
        "flex flex-col gap-2.5 px-5 py-3.5 in-data-[density=desk]:gap-2 in-data-[density=desk]:px-4 in-data-[density=desk]:py-3",
        onBand && "border-pw-on-band-2/25 border-t",
      )}
    >
      {alerts?.length
        ? line(
            alertsLabel ?? "",
            alerts.map((a) => (
              <StatusTag key={a.word} tone={a.tone}>
                {a.word}
              </StatusTag>
            )),
          )
        : null}
      {line(
        allergy.label,
        items.length ? (
          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {items.map((a) => (
              <li
                key={a.text}
                className={cn(
                  "inline-flex flex-wrap items-center gap-x-1.5 rounded-[8px] border px-2 py-0.5 text-[0.875rem] font-semibold",
                  onBand ? "border-pw-on-band-2/40" : "border-pw-line-strong",
                )}
              >
                {a.text}
                {a.note ? <span className="font-normal opacity-70">· {a.note}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <StateWords tone={allergy.tone}>{allergy.words ?? ""}</StateWords>
        ),
        allergy.reviewed || allergy.action ? (
          <>
            {quiet(allergy.reviewed)}
            {allergy.action}
          </>
        ) : undefined,
      )}
      {weight
        ? line(
            weight.label,
            <>
              <StateWords tone={weight.tone}>{weight.value}</StateWords>
              {quiet(weight.when)}
            </>,
            weight.action,
          )
        : null}
    </div>
  );

  const inner = (
    <>
      <p className="sr-only">{summary}</p>
      {identity}
      {safety}
    </>
  );
  return (
    <div
      className={cn(
        "@container/band grid w-full min-w-0 grid-cols-[minmax(0,72rem)]",
        sticky && "sticky top-0 z-20",
        className,
      )}
    >
      {onBand ? (
        <Band
          aria-labelledby={id}
          className="flex flex-col overflow-hidden p-0 in-data-[density=desk]:p-0"
        >
          {inner}
        </Band>
      ) : (
        <section
          aria-labelledby={id}
          className={cn(
            "bg-pw-surface text-pw-ink rounded-pw-card shadow-pw-card border-pw-line flex flex-col overflow-hidden border",
            "in-data-[density=desk]:rounded-[18px]",
          )}
        >
          {inner}
        </section>
      )}
    </div>
  );
}

// ─── Steps ──────────────────────────────────────────────────────────────────────────────────────────

export interface Step {
  label: string;
  /** When the step happened: "08:12". */
  time?: string | null;
}

/**
 * Where someone is in a few named steps (Set 8, the plan's StageBar, from `v2-stages.tsx`; the same part serves
 * the lab's and pharmacy's step bars). Done steps are ticked in the accent, the current one is the ink and bold,
 * the rest wait in grey; the current step's own words (`currentLabel`, "Waiting for the doctor") can be more
 * exact than its name. In words only: never a position in a queue, a count ahead or a wait (MR4).
 *
 *   list ... down the page, with the time each step happened (the visit screen)
 *   row .... across, labels under each mark; turns into a list under 36rem of room
 *   strip .. a thin bar of segments and the current words (a card on Home)
 */
export function Steps({
  steps,
  current,
  currentLabel,
  variant = "list",
  label,
  className,
}: {
  steps: readonly Step[];
  /** The index of the step the person is on. */
  current: number;
  currentLabel?: string;
  variant?: "list" | "row" | "strip";
  /** The list's name for screen readers: "Where you are". */
  label: string;
  className?: string;
}) {
  const words = (i: number) => (i === current && currentLabel ? currentLabel : steps[i]!.label);
  if (variant === "strip") {
    return (
      <div className={cn("flex min-w-0 flex-col gap-2", className)}>
        <div aria-hidden className="flex gap-1.5">
          {steps.map((s, i) => (
            <span
              key={s.label}
              className={cn(
                "ease-expo-out h-1.5 flex-1 rounded-full transition-colors duration-400 motion-reduce:transition-none",
                i < current ? "bg-pw-accent" : i === current ? "bg-pw-act" : "bg-pw-surface-3",
              )}
            />
          ))}
        </div>
        <p aria-hidden className="text-pw-ink m-0 text-[0.875rem] font-semibold">
          {words(current)}
        </p>
        <ol aria-label={label} className="sr-only">
          {steps.map((s, i) => (
            <li key={s.label} aria-current={i === current ? "step" : undefined}>
              {words(i)}
              {i < current ? ", done" : ""}
            </li>
          ))}
        </ol>
      </div>
    );
  }
  const row = variant === "row";
  return (
    <div className={cn("@container/steps w-full min-w-0", className)}>
      <ol
        aria-label={label}
        className={cn("m-0 flex list-none flex-col p-0", row && "@[36rem]/steps:flex-row")}
      >
        {steps.map((s, i) => {
          const done = i < current;
          const now = i === current;
          const last = i === steps.length - 1;
          return (
            <li
              key={s.label}
              aria-current={now ? "step" : undefined}
              className={cn(
                "flex gap-3",
                row && "@[36rem]/steps:flex-1 @[36rem]/steps:flex-col @[36rem]/steps:gap-2",
              )}
            >
              <span
                className={cn(
                  "flex flex-col items-center",
                  row && "@[36rem]/steps:flex-row @[36rem]/steps:items-center",
                )}
              >
                <span
                  className={cn(
                    "ease-expo-out grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-400 motion-reduce:transition-none",
                    done && "bg-pw-accent text-pw-on-accent",
                    now && "bg-pw-act text-pw-on-act",
                    !done && !now && "bg-pw-surface-3 text-pw-ink-3",
                  )}
                >
                  {done ? (
                    <CheckIcon {...ICON} strokeWidth={2.4} className="size-4" />
                  ) : (
                    <span className="size-2 rounded-full bg-current" />
                  )}
                </span>
                {!last ? (
                  <span
                    aria-hidden
                    className={cn(
                      "my-1 min-h-5 w-0.5 flex-1 rounded-full",
                      row &&
                        "@[36rem]/steps:mx-2 @[36rem]/steps:my-0 @[36rem]/steps:h-0.5 @[36rem]/steps:min-h-0 @[36rem]/steps:w-auto",
                      done ? "bg-pw-accent" : "bg-pw-line",
                    )}
                  />
                ) : null}
              </span>
              <span
                className={cn(
                  "flex flex-1 justify-between gap-3 pb-4",
                  row &&
                    "@[36rem]/steps:flex-col @[36rem]/steps:justify-start @[36rem]/steps:gap-0.5 @[36rem]/steps:pr-3 @[36rem]/steps:pb-0",
                )}
              >
                <span
                  className={cn(
                    "min-w-0 text-[0.9375rem] leading-snug in-data-[density=desk]:text-sm",
                    now ? "text-pw-ink font-semibold" : done ? "text-pw-ink" : "text-pw-ink-3",
                  )}
                >
                  {words(i)}
                  {done ? <span className="sr-only">, done</span> : null}
                </span>
                {s.time ? (
                  <span className="text-pw-ink-3 shrink-0 text-[0.8125rem] tabular-nums">
                    {s.time}
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
