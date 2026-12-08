/**
 * Tether Kit (staff): shared constants. Rules live in docs/tether-kit/RULEBOOK.md; tokens in kit.css.
 * Every part is compact by default (28 px controls, 13 px text) and grows its hit area on touch screens.
 */

export const cx = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(" ");

/** Lucide icons at the kit's stroke, hidden from assistive tech: the word beside them carries the meaning. */
export const ICON = { strokeWidth: 1.75, "aria-hidden": true } as const;

/** The one focus ring: 2 px in the accent, 1 px off the edge. */
export const FOCUS =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-tk-accent";

/** Colour and edge changes only, 150 ms on the kit's curve. Nothing moves; nothing animates under reduced motion. */
export const EASE =
  "transition-[background-color,border-color,color,box-shadow,opacity] duration-150 ease-tk motion-reduce:transition-none";

/** A badge's words stay on one line: a pill that wraps reads as two. The only place the kit stops text wrapping. */
export const ONE_LINE = "text-nowrap";

/** Numbers line up in columns and never change width as they tick. */
export const NUM = "tabular-nums";

/** The small label above a group of values: sentence case, never capitals. */
export const LABEL = "text-cap font-medium text-tk-ink-3";

/** On a touch screen a compact control keeps its look and gains a 40 px target. */
export const TOUCH = "pointer-coarse:min-h-10";
