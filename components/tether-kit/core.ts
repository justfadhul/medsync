/**
 * The Tether kit's shared constants (docs/tether-kit/gate-a-proposal.md, D-TK-02 to D-TK-05). Tokens only: every
 * colour is a `pw-*` utility, generated from mobile/src/theme/tide.ts. Density is read from the nearest
 * `data-density="desk"` ancestor through Tailwind's `in-data-[density=desk]:` variant, so static parts need no
 * context. Parts that portal out of the page take density from `KitRoot` instead. A `Band` re-points the colour
 * tokens for everything inside it (surface.tsx), so controls on navy adapt with no classes of their own.
 */

export type Density = "patient" | "desk";

/** Lucide outline icons at Tide's stroke, hidden from assistive tech: the word beside them carries the meaning. */
export const ICON = { strokeWidth: 1.8, "aria-hidden": true } as const;

/**
 * The one focus ring: 2 px, 2 px gap, in `pw-focus`. A `Band` re-points `pw-focus` to `on-band-accent`, because the
 * page's focus shade is too dark to see on navy (2.3:1 in light; the light ring is 10:1).
 */
export const FOCUS =
  "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pw-focus";

/**
 * Presses on the expo-out curve: in fast (150 ms) and back slower (250 ms), so a tap reads at once and the release
 * settles. A mouse press scales to 0.97; a touch press does not scale, because a scale under a thumb reads as lag
 * while scrolling (after Meta's Astryx). Nothing moves under reduced motion.
 */
export const PRESS = [
  "transition-[scale,background-color,border-color,color,box-shadow] duration-250 ease-expo-out active:duration-150",
  "pointer-fine:active:scale-[0.97] motion-reduce:transition-none motion-reduce:pointer-fine:active:scale-100",
].join(" ");

/**
 * The state layer: one overlay in the control's own text colour, 8% on hover and 14% on press, so every tone and
 * both themes answer a pointer the same way (hover only where a device can hover). The parent must be `relative`
 * and clip its corners with `rounded-*`; the layer inherits them. `before:` is left free for hit areas.
 */
export const STATE = [
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-current after:opacity-0",
  "after:transition-opacity after:duration-250 after:ease-expo-out active:after:duration-150 motion-reduce:after:transition-none",
  "hover:after:opacity-[0.08] active:after:opacity-[0.14]",
].join(" ");

/** A control that cannot act: no press, no state layer, a not-allowed cursor. */
export const INERT =
  "cursor-not-allowed pointer-fine:active:scale-100 after:hidden hover:after:opacity-0";

/**
 * High-contrast (forced colours) mode paints fills away. A transparent border becomes a visible system-coloured
 * edge there, so every control keeps its shape; elsewhere it is invisible and costs nothing.
 */
export const FORCED_EDGE = "border border-transparent";

/**
 * A badge's words stay on one line (owner rule, 3 Dec 2026): a pill that wraps reads as two badges. It is the one
 * place the kit stops text wrapping, so a badge's words must be short; buttons, labels and cells still wrap.
 */
export const ONE_LINE = "text-nowrap";

/**
 * A field's frame (Set 2): the edge, the hover, the focus ring and the invalid, disabled and read-only looks, on
 * a wrapper around the native control so prefixes, units and buttons sit inside the same edge. Focus anywhere
 * inside shows the kit's one ring (2 px, 2 px gap) and a focus-coloured edge. An invalid field doubles its edge in
 * the error red without moving (an inset line); the error's icon and word carry the meaning, so colour is never alone
 * (owner ruling, 28 Nov 2026: errors take error colouring).
 */
export const FIELD_FRAME = [
  "relative flex w-full min-w-0 items-stretch overflow-hidden border border-pw-line-strong bg-pw-surface text-pw-ink",
  "transition-[border-color,box-shadow] duration-150 ease-expo-out motion-reduce:transition-none",
  "pointer-fine:hover:not-focus-within:not-data-[invalid]:border-pw-ink-3",
  "focus-within:border-pw-focus focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-pw-focus",
  "data-[invalid]:border-pw-critical-text data-[invalid]:shadow-[inset_0_0_0_1px_var(--pw-critical-text)]",
  "data-[disabled]:cursor-not-allowed data-[disabled]:bg-pw-surface-2 data-[disabled]:text-pw-ink-3 data-[disabled]:pointer-fine:hover:border-pw-line-strong",
  "data-[readonly]:bg-pw-surface-2 data-[readonly]:border-pw-line data-[readonly]:pointer-fine:hover:border-pw-line",
].join(" ");

/**
 * Field sizes: 48 px tall with 17 px type for patients (16 px or more, so a phone never zooms on focus), 40 px with
 * 14 px at the desk. Minimum heights, in rem type, so a larger text setting grows the field instead of clipping it.
 */
export const FIELD_SIZE = [
  "min-h-12 rounded-pw-field text-[1.0625rem]",
  "in-data-[density=desk]:min-h-10 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:text-sm",
].join(" ");

/** The native control inside a frame: borderless, transparent, the frame does the rest. Autofill keeps the kit's colours. */
export const FIELD_CONTROL = [
  "min-w-0 flex-1 bg-transparent px-4 py-2.5 outline-none placeholder:text-pw-ink-4 disabled:cursor-not-allowed",
  "in-data-[density=desk]:px-3 in-data-[density=desk]:py-2",
  "autofill:shadow-[inset_0_0_0_100px_var(--pw-surface)] autofill:[-webkit-text-fill-color:var(--pw-ink)]",
].join(" ");

/** Floating surfaces (a unit list now; menus and select lists in later sets): raised, float shadow, a quick scale-in. */
export const POPUP = [
  "bg-pw-raised text-pw-ink border-pw-line shadow-pw-float font-pw min-w-[10rem] rounded-[14px] border p-1.5 outline-none",
  "origin-[var(--transform-origin)] transition-[opacity,scale] duration-150 ease-expo-out",
  "data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
  "motion-reduce:transition-opacity motion-reduce:data-[starting-style]:scale-100",
].join(" ");

/** A row in a floating list: 48 px for patients, 36 px at the desk; highlighted rows take the quiet fill. */
export const POPUP_ROW = [
  "text-pw-ink flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-[10px] px-3 py-2 text-[1.0625rem] outline-none",
  "in-data-[density=desk]:min-h-9 in-data-[density=desk]:text-sm",
  "data-[highlighted]:bg-pw-surface-3 data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed",
].join(" ");

/** A field's or a group's words (Set 2, shared by Set 3): the label, the hint, and the error in the error red. */
export const LABEL =
  "text-pw-ink text-[0.9375rem] leading-[1.3] font-semibold in-data-[density=desk]:text-[0.8125rem]";
/**
 * `beside`: the label in a left column and the control (with its hint and error) in the right, once the nearest
 * `@container` is 24rem wide; stacked below that. For dense forms (a prescription's dose, route, how often), after
 * the owner's comment that the stacked fields took too much room.
 */
export const BESIDE =
  "@min-[24rem]:grid @min-[24rem]:grid-cols-[7.5rem_minmax(0,1fr)] @min-[24rem]:items-start @min-[24rem]:gap-x-4 @min-[24rem]:[&>*:not(:first-child)]:col-start-2";
export const BESIDE_LABEL =
  "@min-[24rem]:col-start-1 @min-[24rem]:row-start-1 @min-[24rem]:flex @min-[24rem]:min-h-11 @min-[24rem]:items-center in-data-[density=desk]:@min-[24rem]:min-h-8";
export const HINT = "text-pw-ink-2 text-[0.875rem] leading-[1.4] in-data-[density=desk]:text-xs";
export const ERROR =
  "text-pw-critical-text flex items-start gap-1.5 text-[0.875rem] leading-[1.4] font-semibold in-data-[density=desk]:text-xs";
