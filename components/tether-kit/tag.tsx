import type { Health, TriageLevel } from "./health";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";

import { cx, ICON, NUM, ONE_LINE } from "./core";
import { HEALTH_FILL, TRIAGE_FILL } from "./health";

const BASE = cx(
  "inline-flex h-5 max-w-full items-center gap-1 rounded-mark px-1.5 text-cap font-medium",
  ONE_LINE,
);

/**
 * Where a piece of work stands (rule T1). Named by meaning, never by look:
 * `todo` not started · `doing` in progress or needs someone · `live` happening right now · `done` finished or closed.
 */
export type WorkState = "todo" | "doing" | "live" | "done";
const WORK: Record<WorkState, string> = {
  todo: "border border-tk-line-strong text-tk-ink-2",
  doing: "bg-tk-accent-tint text-tk-accent",
  live: "border border-tk-accent-line bg-tk-surface text-tk-accent",
  done: "bg-tk-slate-tint text-tk-slate-text",
};
export function Tag({
  state = "todo",
  icon,
  children,
}: {
  state?: WorkState;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className={cx(BASE, WORK[state])}>
      {icon ??
        (state === "live" ? (
          <span aria-hidden className="bg-tk-accent size-1.5 shrink-0 rounded-full" />
        ) : null)}
      {children}
    </span>
  );
}

/** A category or place: a cool tint and a word. Five hues; none is red, amber or green (rule C6). */
export type Hue = "violet" | "sky" | "plum" | "cyan" | "slate";
/** A hue as a tint with its text colour: for tags, tiles, avatars and slots. */
export const HUE_FILL: Record<Hue, string> = {
  violet: "bg-tk-violet-tint text-tk-violet-text",
  sky: "bg-tk-sky-tint text-tk-sky-text",
  plum: "bg-tk-plum-tint text-tk-plum-text",
  cyan: "bg-tk-cyan-tint text-tk-cyan-text",
  slate: "bg-tk-slate-tint text-tk-slate-text",
};
/** A hue as a solid dot or edge colour. */
export const HUE_DOT: Record<Hue, string> = {
  violet: "bg-tk-violet-text",
  sky: "bg-tk-sky-text",
  plum: "bg-tk-plum-text",
  cyan: "bg-tk-cyan-text",
  slate: "bg-tk-slate-text",
};
export const HUE_EDGE: Record<Hue, string> = {
  violet: "border-tk-violet-text",
  sky: "border-tk-sky-text",
  plum: "border-tk-plum-text",
  cyan: "border-tk-cyan-text",
  slate: "border-tk-slate-text",
};
/** The class that sets a region's place hue; icon tiles inside it take that tint. */
export const PLACE: Record<Hue, string> = {
  violet: "tk-place-violet",
  sky: "tk-place-sky",
  plum: "tk-place-plum",
  cyan: "tk-place-cyan",
  slate: "tk-place-slate",
};
const HUE = HUE_FILL;
export function Label({
  hue = "slate",
  icon,
  children,
}: {
  hue?: Hue;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className={cx(BASE, HUE[hue])}>
      {icon}
      {children}
    </span>
  );
}

const HEALTH_ICON = {
  ok: CircleCheckIcon,
  caution: TriangleAlertIcon,
  critical: CircleAlertIcon,
  info: InfoIcon,
};

/** The patient's state. Always an icon and a word; the colour is the third signal, never the only one. */
export function StatusTag({
  tone,
  icon,
  children,
}: {
  tone: Health;
  /** Replaces the tone's icon when the shape itself says more, such as an arrow for high or low. */
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const I = icon ?? HEALTH_ICON[tone];
  return (
    <span className={cx(BASE, HEALTH_FILL[tone])}>
      <I {...ICON} className="size-3 shrink-0" />
      {children}
    </span>
  );
}

/**
 * A score in a square chip, with its name beside or above it. The caller gives the tone from the scoring engine's
 * own band; with no tone the chip is plain. `label` is read out with the number.
 */
export function ScoreChip({
  value,
  tone,
  label,
  size = "m",
}: {
  value: number | string | null;
  tone?: Health;
  label: string;
  size?: "m" | "l";
}) {
  return (
    <span
      aria-label={`${label} ${value ?? "not scored"}`}
      className={cx(
        "rounded-mark inline-flex shrink-0 items-center justify-center font-semibold",
        NUM,
        size === "l" ? "text-body h-7 min-w-7 px-1.5" : "text-cap h-5 min-w-5 px-1",
        tone
          ? HEALTH_FILL[tone]
          : value == null
            ? "border-tk-line-strong text-tk-ink-3 border border-dashed"
            : "bg-tk-sunk text-tk-ink",
      )}
    >
      {value ?? "–"}
    </span>
  );
}

/** A triage level: the CSO's chip, with the level and its colour word written out. */
export function TriageTag({ level, children }: { level: TriageLevel | null; children: ReactNode }) {
  return (
    <span
      className={cx(
        BASE,
        "border",
        level ? TRIAGE_FILL[level] : "border-tk-line-strong text-tk-ink-3 border-dashed",
      )}
    >
      {children}
    </span>
  );
}

/** A count beside a label: tabs, headers, filters. Never a status. */
export function Count({
  children,
  max,
  label,
}: {
  children: ReactNode;
  /** A number above this is drawn as "99+", so a count never widens its row. The full number is still read out. */
  max?: number;
  /** What is being counted, read out after the number: "unread", "waiting". */
  label?: string;
}) {
  const over = typeof children === "number" && max != null && children > max;
  return (
    <span className={cx("rounded-mark bg-tk-sunk text-micro text-tk-ink-2 px-1 font-medium", NUM)}>
      {over ? (
        <>
          <span aria-hidden>{max}+</span>
          <span className="sr-only">{children}</span>
        </>
      ) : (
        children
      )}
      {label ? <span className="sr-only"> {label}</span> : null}
    </span>
  );
}
