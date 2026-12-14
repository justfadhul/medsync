/**
 * The only file that names a health colour (rule C1). Red, amber and green describe the patient's state and
 * nothing else; every use carries an icon and a word. Parts import these maps; no other file may write
 * `tk-ok`, `tk-caution`, `tk-critical`, `tk-emergency` or `tk-triage` (tests/design/tether-kit.test.ts).
 */
export type Health = "ok" | "caution" | "critical" | "info";

export const HEALTH_FILL: Record<Health, string> = {
  ok: "bg-tk-ok-tint text-tk-ok-text",
  caution: "bg-tk-caution-tint text-tk-caution-text",
  critical: "bg-tk-critical-tint text-tk-critical-text",
  info: "bg-tk-info-tint text-tk-info-text",
};
export const HEALTH_TEXT: Record<Health, string> = {
  ok: "text-tk-ok-text",
  caution: "text-tk-caution-text",
  critical: "text-tk-critical-text",
  info: "text-tk-info-text",
};
/** The emergency action: a filled red button, for a real emergency only. */
export const EMERGENCY_FILL = "bg-tk-emergency text-tk-on-emergency";
/** A control that leads to critical results: filled red; it beats while one is open (unacknowledged). */
export const CRITICAL_CHIP = "border-tk-emergency bg-tk-emergency text-tk-on-emergency";
export const CRITICAL_BEAT = "animate-tk-beacon motion-reduce:animate-none";
/** The beat quickens with the number open: 2 s for one, down to 0.9 s for five or more. */
export const beatPeriod = (open: number) => `${Math.max(0.9, 2 - (open - 1) * 0.275).toFixed(2)}s`;

export type TriageLevel = 1 | 2 | 3 | 4 | 5;
/** CSO-owned triage chips: a tint, its text and an edge. */
export const TRIAGE_FILL: Record<TriageLevel, string> = {
  1: "bg-tk-triage-1-tint text-tk-triage-1-text border-tk-triage-1-edge",
  2: "bg-tk-triage-2-tint text-tk-triage-2-text border-tk-triage-2-edge",
  3: "bg-tk-triage-3-tint text-tk-triage-3-text border-tk-triage-3-edge",
  4: "bg-tk-triage-4-tint text-tk-triage-4-text border-tk-triage-4-edge",
  5: "bg-tk-triage-5-tint text-tk-triage-5-text border-tk-triage-5-edge",
};
