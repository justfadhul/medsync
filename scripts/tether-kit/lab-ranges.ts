/**
 * Reference ranges for the Lab Desk's bench tests, read from the test menu's table (lab-menu-ranges.ts) so the
 * bench and the menu show the same values: the signed set the lead and the CSO have put in effect on the menu,
 * else the published sample (Leeds Blood Sciences v3.20; transferrin saturation from Maidstone and Tunbridge
 * Wells). A draft waiting for a signature is never used. Packed cell volume reads the source's L/L × 100.
 * Ionised calcium is in neither source. The flag is High or Low against the band for the patient's age and sex.
 * The full blood count, renal and liver results and glucose read the same rows by their LOINC code and unit
 * (lab-menu-catalogue.ts); random glucose has a critical limit and no range there, urine pH and specific gravity
 * have neither, and coded results (malaria, dipstick, RDT words) are never looked up here.
 */
import type { Pt } from "./lab-data";
import type { RangeEdits } from "./lab-menu-data";
import type { RangeSet } from "./lab-menu-ranges";

import { bandFor, groupWord, limitsWord, rkey, seedRange } from "./lab-menu-ranges";

/** Each bench result as the menu knows it: LOINC code and unit (the bench's own unit). */
const BENCH: Record<string, [string, string]> = {
  mg: ["2601-3", "mmol/L"],
  po4: ["14879-1", "mmol/L"],
  ca: ["1994-3", "mmol/L"],
  ldh: ["14804-9", "U/L"],
  ck: ["2157-6", "U/L"],
  ua: ["14933-6", "µmol/L"],
  retic: ["4679-7", "%"],
  pcv: ["4545-0", "%"],
  fe: ["14798-3", "µmol/L"],
  tibc: ["14800-7", "µmol/L"],
  tsat: ["14801-5", "%"],
  ferr: ["2276-4", "ng/mL"],
  pct: ["33959-8", "µg/L"],
  b12: ["2132-9", "ng/L"],
  /* Full blood count (Hb and MCHC in g/dL, haematocrit in %: exact factors, said in the source line). */
  wbc: ["6690-2", "×10⁹/L"],
  neut: ["751-8", "×10⁹/L"],
  lymph: ["731-0", "×10⁹/L"],
  mono: ["742-7", "×10⁹/L"],
  eos: ["711-2", "×10⁹/L"],
  baso: ["704-7", "×10⁹/L"],
  rbc: ["789-8", "×10¹²/L"],
  hb: ["718-7", "g/dL"],
  hct: ["4544-3", "%"],
  mcv: ["787-2", "fL"],
  mch: ["785-6", "pg"],
  mchc: ["786-4", "g/dL"],
  rdw: ["788-0", "%"],
  plt: ["777-3", "×10⁹/L"],
  /* Renal and liver function, glucose. */
  na: ["2951-2", "mmol/L"],
  k: ["2823-3", "mmol/L"],
  cl: ["2075-0", "mmol/L"],
  urea: ["3094-0", "mmol/L"],
  crea: ["14682-9", "µmol/L"],
  alt: ["1742-6", "U/L"],
  ast: ["1920-8", "U/L"],
  alp: ["6768-6", "U/L"],
  tbil: ["14631-6", "µmol/L"],
  dbil: ["14629-0", "µmol/L"],
  alb: ["1751-7", "g/L"],
  rbg: ["14749-6", "mmol/L"],
  fbg: ["14771-0", "mmol/L"],
};
/** Said in place of a range for a test that has none by its nature. */
const NONE: Record<string, string> = {
  hbv: "Target not detected is expected",
  mpd: "A count; no reference range",
};

/** The set in effect for a result: signed on the menu, else the published sample. */
export function setInEffect(key: string, edits?: RangeEdits): RangeSet | undefined {
  return edits?.[key]?.signed ?? seedRange(key);
}

const ageDays = (age: string) => {
  const n = parseFloat(age);
  if (/m/.test(age)) return n * 30.4375;
  if (/w/.test(age)) return n * 7;
  if (/d/.test(age)) return n;
  return n * 365.25;
};

export interface Range {
  text: string;
  lo?: number;
  hi?: number;
  /** The upper limit includes its value (≤). */
  le?: boolean;
  source: string;
  /** Which band was used, when the test has more than one. */
  band?: string;
}

/** The range for this result and this patient, or the reason there is none. */
export function rangeFor(key: string, pt: Pt, dp = 0, edits?: RangeEdits): Range {
  /** At least the test's decimals, never fewer than the source printed. */
  const fix = (v: string) => Number(v).toFixed(Math.max(dp, (v.split(".")[1] ?? "").length));
  if (NONE[key]) return { text: NONE[key], source: "Quantified; no reference range" };
  const at = BENCH[key];
  const def = at ? setInEffect(rkey("", at[1], at[0]), edits) : undefined;
  if (!def || !def.bands.length) return { text: "Not set", source: "" };
  const b = bandFor(def.bands, ageDays(pt.age), pt.sex === "Female" ? "F" : "M");
  if (!b) return { text: "No band for this age", source: def.source };
  return {
    text: limitsWord({ lo: b.lo && fix(b.lo), hi: b.hi && fix(b.hi), le: b.le }),
    lo: b.lo ? Number(b.lo) : undefined,
    hi: b.hi ? Number(b.hi) : undefined,
    le: b.le,
    source: def.source,
    band: def.bands.length > 1 ? groupWord(b) || undefined : undefined,
  };
}

export type Flag = "high" | "low" | "in";
/** High or Low against the range; nothing when there is no value or no range. */
export function flagOf(value: string, r: Range): Flag | null {
  const v = parseFloat(value);
  if (!value || Number.isNaN(v) || (r.lo === undefined && r.hi === undefined)) return null;
  if (r.hi !== undefined && (r.lo === undefined && !r.le ? v >= r.hi : v > r.hi)) return "high";
  if (r.lo !== undefined && v < r.lo) return "low";
  return "in";
}

export type CritHit = "low" | "high";
/** The signed critical limit in effect for a bench result, in words ("≤ 0.40 · ≥ 3.00"), or nothing. */
export function critFor(key: string, edits?: RangeEdits) {
  const at = BENCH[key];
  return at ? setInEffect(rkey("", at[1], at[0]), edits)?.crit : undefined;
}
/** Beyond the critical limit: at it when the source counts the limit itself (≤ ≥), else past it. */
export function critHit(key: string, value: string, edits?: RangeEdits): CritHit | null {
  const c = critFor(key, edits);
  const v = parseFloat(value);
  if (!c || !value || Number.isNaN(v)) return null;
  if (c.lo !== undefined && (c.incl ? v <= Number(c.lo) : v < Number(c.lo))) return "low";
  if (c.hi !== undefined && (c.incl ? v >= Number(c.hi) : v > Number(c.hi))) return "high";
  return null;
}

/** The set in effect for a bench result by its key (a part id, or the test id), for the printed ranges card. */
export function benchSet(key: string, edits?: RangeEdits): RangeSet | undefined {
  const at = BENCH[key];
  return at ? setInEffect(rkey("", at[1], at[0]), edits) : undefined;
}
/** The lead and the CSO signed this bench result's set on the menu (else the published sample is in effect). */
export function benchSigned(key: string, edits?: RangeEdits): boolean {
  const at = BENCH[key];
  return !!(at && edits?.[rkey("", at[1], at[0])]?.signed);
}
