import type { AnchorHTMLAttributes, ReactNode } from "react";
import { ArrowUpRightIcon } from "lucide-react";

import { cx, EASE, FOCUS, ICON, LABEL } from "./core";

/**
 * Layout primitives (rule D1): the kit's 4 px grid as parts, so a screen never invents a gap. `gap` is in grid
 * steps: 1 = 4 px, 2 = 8, 3 = 12, 4 = 16, 6 = 24. Inside a control 1 to 3; between form rows and cards 3; between
 * sections 6.
 */
export type Gap = 0 | 1 | 2 | 3 | 4 | 6;
const GAP: Record<Gap, string> = {
  0: "gap-0",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  6: "gap-6",
};
const ALIGN = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  baseline: "items-baseline",
  stretch: "items-stretch",
} as const;
const JUSTIFY = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end",
  between: "justify-between",
} as const;

interface BoxProps {
  gap?: Gap;
  align?: keyof typeof ALIGN;
  className?: string;
  children: ReactNode;
}

/** Things one under another. The default gap is 12 px: rows of a form, cards in a column. */
export function Stack({ gap = 3, align = "stretch", className, children }: BoxProps) {
  return (
    <div className={cx("flex min-w-0 flex-col", GAP[gap], ALIGN[align], className)}>{children}</div>
  );
}

/** Things side by side that wrap when the room runs out, so nothing scrolls sideways (rule L3). */
export function Row({
  gap = 2,
  align = "center",
  justify = "start",
  nowrap,
  className,
  children,
}: BoxProps & { justify?: keyof typeof JUSTIFY; nowrap?: boolean }) {
  return (
    <div
      className={cx(
        "flex min-w-0",
        !nowrap && "flex-wrap",
        GAP[gap],
        ALIGN[align],
        JUSTIFY[justify],
        className,
      )}
    >
      {children}
    </div>
  );
}

const MIN = {
  s: "grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))]",
  m: "grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]",
  l: "grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))]",
} as const;

/**
 * Equal columns that fill the width and drop to fewer as it narrows, with no breakpoints to choose. `min` is the
 * narrowest a column may get: `s` for stat tiles, `m` for cards, `l` for panels with a form or a table inside.
 */
export function Grid({
  min = "m",
  gap = 3,
  className,
  children,
}: {
  min?: keyof typeof MIN;
  gap?: Gap;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cx("grid min-w-0", MIN[min], GAP[gap], className)}>{children}</div>;
}

/**
 * A hairline between two things that belong apart. With a `label` it names what follows ("Earlier today"). Upright,
 * it parts things in a row. A line is never coloured and never an accent bar (rule E4).
 */
export function Divider({ label, upright }: { label?: string; upright?: boolean }) {
  if (upright)
    return (
      <span role="separator" aria-orientation="vertical" className="bg-tk-line w-px self-stretch" />
    );
  if (!label) return <hr className="border-tk-line m-0 w-full border-0 border-t" />;
  return (
    <div role="separator" aria-label={label} className="flex items-center gap-2">
      <span aria-hidden className={LABEL}>
        {label}
      </span>
      <span aria-hidden className="bg-tk-line h-px flex-1" />
    </div>
  );
}

/** Words for a screen reader that sighted readers already get from the layout. */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

/**
 * A link in running text or a row: accent and underlined, so it never depends on colour alone. `external` adds
 * the arrow and says, in the caller's words, that it leaves the app.
 */
export function TextLink({
  external,
  className,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  /** The words read out for a link that leaves the app: "opens in a new tab". */
  external?: string;
}) {
  return (
    <a
      {...rest}
      {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
      className={cx(
        "rounded-mark text-tk-accent inline-flex items-center gap-0.5 underline underline-offset-2 hover:no-underline",
        FOCUS,
        EASE,
        className,
      )}
    >
      {children}
      {external ? (
        <>
          <ArrowUpRightIcon {...ICON} className="size-3" />
          <span className="sr-only"> ({external})</span>
        </>
      ) : null}
    </a>
  );
}
