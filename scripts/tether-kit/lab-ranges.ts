/**
 * Reference ranges for the Lab Desk's demo tests, treated as signed for the prototype of a working lab. Every
 * number is copied from a published laboratory document, never invented: the Leeds Teaching Hospitals Blood
 * Sciences Reference Range Database (BSHC-REC-317a, version 3.20, 2026), and transferrin saturation from the
 * Maidstone and Tunbridge Wells biochemistry adult ranges (2025). They are a sample, not CSO-signed for any
 * Tether hospital. Ionised calcium is not in either source and stays without a range. The flag is High or Low
 * against the range for the patient's age and sex; critical limits are not here.
 */
import type { Pt } from "./lab-data";

export interface Band {
  lo?: number;
  hi?: number;
  sex?: Pt["sex"];
  /** Age in years, inclusive at the bottom and exclusive at the top. */
  from?: number;
  to?: number;
}
export interface RangeDef {
  bands: Band[];
  /** Where the numbers come from, in short. */
  source: string;
  /** Said in place of a range, when the test has none. */
  none?: string;
}
const LEEDS = "Leeds Blood Sciences v3.20";

/** Keyed by test id for a single result, or by part id for a whole test with several. */
export const RANGES: Record<string, RangeDef> = {
  mg: { bands: [{ lo: 0.7, hi: 1.0 }], source: `${LEEDS} (Pathology Harmony)` },
  po4: {
    bands: [
      { from: 1, to: 5, lo: 1.42, hi: 1.99 },
      { from: 5, to: 13, lo: 1.29, hi: 1.84 },
      { from: 13, to: 16, sex: "Male", lo: 1.05, hi: 1.82 },
      { from: 13, to: 16, sex: "Female", lo: 1.05, hi: 1.68 },
      { from: 16, to: 19, lo: 0.87, hi: 1.57 },
      { from: 19, lo: 0.8, hi: 1.5 },
    ],
    source: `${LEEDS} (Pathology Harmony; CALIPER for children)`,
  },
  ca: {
    bands: [],
    source: "Not in the source documents",
    none: "No published range in the sample",
  },
  ldh: { bands: [{ lo: 120, hi: 246 }], source: `${LEEDS} (Siemens IFU)` },
  ck: {
    bands: [
      { sex: "Male", lo: 40, hi: 320 },
      { sex: "Female", lo: 25, hi: 200 },
    ],
    source: `${LEEDS} (Pathology Harmony)`,
  },
  ua: {
    bands: [
      { sex: "Male", lo: 200, hi: 430 },
      { sex: "Female", lo: 140, hi: 360 },
    ],
    source: `${LEEDS} (Pathology Harmony)`,
  },
  retic: { bands: [{ lo: 0.64, hi: 2.52 }], source: `${LEEDS} (locally determined)` },
  /** The source gives a fraction (L/L); the desk's unit is %, so the same range reads ×100. */
  pcv: {
    bands: [
      { from: 1, to: 5, lo: 36, hi: 44 },
      { from: 5, to: 12, lo: 35, hi: 45 },
      { from: 12, sex: "Female", lo: 36, hi: 48 },
      { from: 12, sex: "Male", lo: 40, hi: 52 },
    ],
    source: `${LEEDS} (0.35–0.45 L/L read as %)`,
  },
  fe: {
    bands: [
      { sex: "Female", lo: 9.0, hi: 30.4 },
      { sex: "Male", lo: 11.6, hi: 31.3 },
    ],
    source: `${LEEDS} (Siemens IFU)`,
  },
  tibc: { bands: [{ lo: 45, hi: 76 }], source: `${LEEDS} (Siemens IFU)` },
  tsat: {
    bands: [{ lo: 15, hi: 45 }],
    source: "Maidstone and Tunbridge Wells adult ranges (2025)",
  },
  ferr: { bands: [{ lo: 30, hi: 337 }], source: `${LEEDS} (WYAAT 2024; lower limit NICE CKS)` },
  pct: { bands: [{ hi: 0.1 }], source: `${LEEDS} (Siemens; BRAHMS PCT)` },
  b12: { bands: [{ lo: 211, hi: 911 }], source: `${LEEDS} (Siemens IFU)` },
  hbv: {
    bands: [],
    source: "Quantified; no reference range",
    none: "Target not detected is expected",
  },
};

const years = (age: string) => {
  const n = parseFloat(age);
  if (/m/.test(age)) return n / 12;
  if (/w/.test(age)) return n / 52;
  if (/d/.test(age)) return n / 365;
  return n;
};

export interface Range {
  text: string;
  lo?: number;
  hi?: number;
  source: string;
  /** Which band was used, when the test has more than one. */
  band?: string;
}

/** The range for this result and this patient, or the reason there is none. */
export function rangeFor(key: string, pt: Pt, dp = 0): Range {
  /** At least the test's decimals, never fewer than the source printed. */
  const num = (n: number) => n.toFixed(Math.max(dp, (String(n).split(".")[1] ?? "").length));
  const def = RANGES[key];
  if (!def) return { text: "Not in the sample", source: "" };
  if (!def.bands.length) return { text: def.none ?? "No range", source: def.source };
  const y = years(pt.age);
  const b = def.bands.find(
    (x) =>
      (!x.sex || x.sex === pt.sex) &&
      (x.from === undefined || y >= x.from) &&
      (x.to === undefined || y < x.to),
  );
  if (!b) return { text: "No band for this age", source: def.source };
  const text =
    b.lo === undefined
      ? `< ${num(b.hi!)}`
      : b.hi === undefined
        ? `> ${num(b.lo)}`
        : `${num(b.lo)}–${num(b.hi)}`;
  const parts = [
    b.sex,
    b.from !== undefined || b.to !== undefined
      ? b.to === undefined
        ? `${b.from} y and over`
        : `${b.from ?? 0}–${b.to - 1} y`
      : undefined,
  ].filter(Boolean);
  return { text, lo: b.lo, hi: b.hi, source: def.source, band: parts.join(", ") || undefined };
}

export type Flag = "high" | "low" | "in";
/** High or Low against the range; nothing when there is no value or no range. */
export function flagOf(value: string, r: Range): Flag | null {
  const v = parseFloat(value);
  if (!value || Number.isNaN(v) || (r.lo === undefined && r.hi === undefined)) return null;
  if (r.hi !== undefined && (r.lo === undefined ? v >= r.hi : v > r.hi)) return "high";
  if (r.lo !== undefined && v < r.lo) return "low";
  return "in";
}
