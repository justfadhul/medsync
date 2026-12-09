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

/** Rule M4: the one movement. A card unfolding in place: its height and the fade of what arrives, 250 ms. */
export const UNFOLD =
  "transition-[grid-template-rows,opacity,box-shadow,border-color] duration-250 ease-tk motion-reduce:transition-none";
/** A part arriving inside an unfolding card; delay it by 40 ms per part with `arrive(i)`. */
export const ARRIVE = "animate-tk-in motion-reduce:animate-none";
export const arrive = (i: number) => ({ animationDelay: `${i * 40}ms` });

/**
 * A control that cannot act: inert to look at, and the cursor says so. It is off by `aria-disabled`, never the
 * `disabled` attribute, so it stays focusable and can say why (rule S4).
 */
export const OFF = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

/**
 * Arrow keys inside a group (rule X1): moves focus among the parts matching `selector` inside the element that
 * hears the key, wrapping at the ends; Home and End jump. Returns the part that took focus, so a radio group can
 * also choose it. `axis` limits the keys to a row ("x") or a column ("y").
 */
export function roveKeys(
  e: { key: string; currentTarget: HTMLElement; preventDefault: () => void },
  selector: string,
  axis: "x" | "y" | "both" = "both",
): HTMLElement | null {
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(selector));
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0 || !items.length) return null;
  const back = (axis !== "y" && e.key === "ArrowLeft") || (axis !== "x" && e.key === "ArrowUp");
  const on = (axis !== "y" && e.key === "ArrowRight") || (axis !== "x" && e.key === "ArrowDown");
  const to = on
    ? (at + 1) % items.length
    : back
      ? (at - 1 + items.length) % items.length
      : e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : -1;
  if (to < 0) return null;
  e.preventDefault();
  items[to]!.focus();
  return items[to]!;
}
