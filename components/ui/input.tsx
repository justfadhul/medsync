import type * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

/**
 * Tether Chroma text field (ADR 0162), resized by the owner's input-field rules (Dec 2026, DESIGN-medsync.md
 * "Input fields"): 40px tall on desktop and 48px below `sm`; typed text 16px (`text-body-l`) so iPhone Safari never
 * zooms. Focus is a `ring` border plus a 3px `teal-tint` halo. Invalid is a heavy ink border, never red: red and
 * green are the patient's clinical state only. Pair it with a visible label above and the fix in words below.
 */
export type InputWidth = "xs" | "s" | "m" | "full";

/** The width hints at the answer: `xs` a PIN or an age, `s` a code or a number with a unit, `m` a name, `full` free text. */
export const INPUT_WIDTH: Record<InputWidth, string> = {
  xs: "w-24 max-w-full",
  s: "w-36 max-w-full",
  m: "w-64 max-w-full",
  full: "w-full",
};

/** The height and type size every field shares; a button on the same row uses `size="field"`. */
export const FIELD_SIZE = "h-12 sm:h-10 text-body-l";

function Input({
  className,
  type,
  width = "full",
  ...props
}: Omit<React.ComponentProps<"input">, "width"> & { width?: InputWidth }) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "border-input bg-card text-foreground shadow-control min-w-0 rounded-md border px-3",
        FIELD_SIZE,
        INPUT_WIDTH[width],
        "ease-expo-out transition-[border-color,box-shadow] duration-150 outline-none",
        "placeholder:text-ink-400",
        "focus-visible:border-ring focus-visible:shadow-[0_0_0_3px_var(--teal-tint),0_0_0_1px_var(--ring)]",
        "disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed",
        "aria-invalid:border-foreground aria-invalid:border-2",
        "file:text-foreground file:text-body-s file:inline-flex file:border-0 file:bg-transparent file:font-medium",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
