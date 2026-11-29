import type { Area } from "./tag";
import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import {
  ChartNoAxesColumnIcon,
  CloudOffIcon,
  InboxIcon,
  InfoIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON } from "./core";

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
  children,
  className,
}: {
  tone?: NoteTone;
  title?: string;
  /** Another Lucide icon element in place of the tone's own. */
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const { cls, Icon } = NOTE[tone];
  return (
    <div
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
