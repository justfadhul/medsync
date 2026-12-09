"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import { useState } from "react";

import { cx, FOCUS, NUM } from "./core";

export interface ReadoutPoint {
  /** Where the point sits in the plot, as fractions of its width and height (0 to 1). `y` is null for a gap. */
  x: number;
  y: number | null;
  at: string;
  /** The value in words, with its unit; for a gap, the words for a gap. */
  text: string;
}

/**
 * The value under the pointer, and the same value from the keyboard. It lies over a chart's plot: moving the
 * pointer picks the nearest point; with focus, Left and Right step through the points and Home and End jump. It
 * is a slider to a screen reader, so each value is read as it is reached. Nothing here judges a value (rule C3):
 * the read-out is ink on the surface.
 */
export function ChartReadout({
  label,
  points,
}: {
  label: string;
  points: readonly ReadoutPoint[];
}) {
  const [at, setAt] = useState<number | null>(null);
  if (!points.length) return null;
  const p = at == null ? null : points[at]!;
  const near = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - r.left) / (r.width || 1);
    let best = 0;
    points.forEach((q, i) => {
      if (Math.abs(q.x - f) < Math.abs(points[best]!.x - f)) best = i;
    });
    setAt(best);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = at ?? 0;
    const to =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? Math.min(points.length - 1, at == null ? 0 : i + 1)
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? Math.max(0, i - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? points.length - 1
              : e.key === "Escape"
                ? null
                : undefined;
    if (to === undefined) return;
    e.preventDefault();
    setAt(to);
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={points.length}
      aria-valuenow={(at ?? 0) + 1}
      aria-valuetext={p ? `${p.at}: ${p.text}` : undefined}
      onPointerMove={near}
      onPointerDown={near}
      onPointerLeave={() => setAt(null)}
      onFocus={() => setAt((a) => a ?? points.length - 1)}
      onBlur={() => setAt(null)}
      onKeyDown={key}
      className={cx("rounded-mark absolute inset-0 cursor-crosshair touch-pan-y", FOCUS)}
    >
      {p ? (
        <>
          <span
            aria-hidden
            className="bg-tk-ink-3 absolute inset-y-0 w-px"
            style={{ left: `${p.x * 100}%` }}
          />
          {p.y != null ? (
            <span
              aria-hidden
              className="border-tk-ink bg-tk-surface absolute size-2 -translate-1/2 rounded-full border-2"
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            />
          ) : null}
          <span
            aria-hidden
            data-tk-readout
            className={cx(
              "rounded-ctl border-tk-line bg-tk-surface text-cap text-tk-ink shadow-tk-float pointer-events-none absolute top-0 flex flex-col border px-2 py-1",
              p.x > 0.5 ? "-translate-x-full" : "",
            )}
            style={{ left: `calc(${p.x * 100}% + ${p.x > 0.5 ? -8 : 8}px)` }}
          >
            <span className={cx("font-tk-mono text-micro text-tk-ink-3", NUM)}>{p.at}</span>
            <span className={cx("font-semibold", NUM)}>{p.text}</span>
          </span>
        </>
      ) : null}
    </div>
  );
}
