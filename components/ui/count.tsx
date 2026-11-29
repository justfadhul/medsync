"use client";

import NumberFlow from "@number-flow/react";

/**
 * An aggregate count that rolls to its new value (NumberFlow), so a change is noticed. Counts only: queue,
 * beds, stock on hand, dashboard totals. Never a dose, a vital, a lab value, or a price on a prescription:
 * a number caught mid-roll can be misread (docs/tide-upgrade/TIDE.md; tests/design/tide-libraries.test.ts).
 * Reduced motion swaps the value without rolling. No grouping, so it reads as the plain number did before.
 */
export function Count({ value, className }: { value: number; className?: string }) {
  return (
    <NumberFlow
      value={value}
      locales="en-GB"
      format={{ useGrouping: false }}
      respectMotionPreference
      className={className}
    />
  );
}
