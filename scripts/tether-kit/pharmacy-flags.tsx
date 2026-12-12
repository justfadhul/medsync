/**
 * Stock flags for the pharmacy preview. The owner asked for red, amber and green on stock states here (a preview
 * departure from DESIGN-medsync.md, where they are kept for the patient's state). Each flag still carries an icon
 * and a word, so colour is never the only signal:
 *
 *   critical (red)   nothing left: a stock-out in the store or at a place, or a Vital line out
 *   caution (amber)  act soon: 7 days of cover or less, under 2 months in the store, too much stock, a batch that
 *                    will expire before it is used, an unexplained gap in a place's books
 *   ok (green)       in range: more than 7 days at a place, 2 to 6 months in the store
 *
 * The owner also asked for green on the parts a complete prescription holds that are present (the Rx footer).
 * And for status colours on the inpatient medicine chart: green given, amber not given for a ward reason or due
 * and not recorded, red not given for lack of stock; each with its tick, letter or clock and words.
 *
 * Anything without a judgement (not moving, no use recorded) stays in plain ink.
 */
import type { CoverBand, MosState } from "./pharmacy-store-logic";
import type { Health } from "@/components/tether-kit";
import type { ReactNode } from "react";

import { HEALTH_TEXT, StatusTag } from "@/components/tether-kit";

export const BAND_FLAG: Record<CoverBand, Health> = {
  none: "critical",
  week: "caution",
  month: "ok",
  plenty: "ok",
};
export const MOS_FLAG: Record<MosState, Health | null> = {
  out: "critical",
  short: "caution",
  ok: "ok",
  over: "caution",
  idle: null,
};
/** A solid fill for bars and chart blocks. */
export const FLAG_BAR: Record<Health, string> = {
  critical: "bg-tk-critical-text",
  caution: "bg-tk-caution-text",
  ok: "bg-tk-ok-text",
  info: "bg-tk-ink-3",
};
export const FLAG_TEXT = HEALTH_TEXT;

export function Flag({ tone, children }: { tone: Health | null; children: ReactNode }) {
  return tone ? (
    <StatusTag tone={tone}>{children}</StatusTag>
  ) : (
    <span className="text-cap text-tk-ink-3">{children}</span>
  );
}
