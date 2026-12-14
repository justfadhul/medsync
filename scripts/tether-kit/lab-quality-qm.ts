/**
 * Quality management beyond the Levey-Jennings chart: kit controls for the qualitative tests, the lot-expiry window,
 * analytical performance per test, the SOP register with its sign-to-read record, the management review and the
 * SLIPTA star tracker. Types, the published numbers they need (each with its source) and the pure rules. No runtime
 * import from lab-data, so lab-data can ask `kitHeld` without a cycle.
 *
 * Sources read for this file (sample, not CSO-signed):
 * - SLIPTA Checklist Version 2:2015, WHO Regional Office for Africa: the 12 sections and their points (audit score
 *   sheet, page 5), the star bands in points and percent (page 4), the 5-star criterion that each test kit's
 *   positive and negative controls go into each run (page 47), and the measurement-uncertainty note on ISO
 *   15189:2012 5.5.1.4: "CV% x 2 = Uncertainty of measurement (UM)" from at least 30 internal QC values.
 * - ISO 15189:2022 clause 8.9.2 Review input, items a) to j) (text as in ISO/FDIS 15189, 2022), and 8.3.2 Control of
 *   documents (periodic review; current revision identified; obsolete versions retained).
 * - CLIA acceptance limits: 42 CFR 493.931 Routine chemistry, as amended 87 FR 41238 (11 July 2022, in force 2024),
 *   read from the eCFR. Ionised calcium and reticulocytes are not on the list, so their limits stay unset.
 * - Sigma metric: Sigma = (TEa% − |bias%|) ÷ CV% (Westgard, "Standardizing the sigma metric", 2024; Bio-Rad,
 *   "Sigma metrics, total error budgets and QC").
 */
import type { LabState } from "./lab-data";

/* ─── Dates ───────────────────────────────────────────────────────────────────────────────────────── */

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;
/** The demo's today, Friday 11 December 2026. */
const TODAY = Date.UTC(2026, 11, 11);
/**
 * Days from today to a date written as the desk writes them ("31 March 2027", "Thursday 31 December"). A date
 * without a year is this December, or next year for any other month. Null when it cannot be read.
 */
export function daysTo(text: string | undefined): number | null {
  if (!text) return null;
  const m = /(\d{1,2})\s+([A-Za-z]+)(?:\s+(\d{4}))?/.exec(text);
  if (!m) return null;
  const mi = MONTHS.indexOf(m[2]!.toLowerCase() as (typeof MONTHS)[number]);
  if (mi < 0) return null;
  const y = m[3] ? Number(m[3]) : mi === 11 ? 2026 : 2027;
  return Math.round((Date.UTC(y, mi, Number(m[1])) - TODAY) / 86_400_000);
}
/** "in 3 days", "today", "5 days ago". */
export const daysWord = (d: number) =>
  d === 0
    ? "today"
    : d > 0
      ? `in ${d} day${d === 1 ? "" : "s"}`
      : `${-d} day${d === -1 ? "" : "s"} ago`;

/* ─── Kit controls for the qualitative tests ──────────────────────────────────────────────────────── */

/** The qualitative tests whose kits carry a positive and a negative control. */
export const KIT_TESTS = ["hiv", "hbsag", "syph", "mrdt", "bs"] as const;
export type KitTest = (typeof KIT_TESTS)[number];

/** One kit (or, for the smear, one stain lot with its control slides) in use on the bench. */
export interface KitLot {
  id: string;
  test: KitTest;
  /** Which kit of the test: "Test 1 (screening) kit". Kits are never named by brand. */
  kit: string;
  lot: string;
  expires: string;
  opened?: string;
  /** Taken out of use: finished, replaced or failed. */
  retired?: { at: string; by: string; why: string };
}
/** What a control read as. */
export type CtlRead = "pos" | "neg" | "invalid";
export interface KitRun {
  id: string;
  lot: string;
  /** Days back from today: 0 is today. */
  day: number;
  at: string;
  by: string;
  /** What the positive control and the negative control read as. */
  pos: CtlRead;
  neg: CtlRead;
  note?: string;
}
/** The word for a control's reading: an RDT shows a line, a smear shows parasites. */
export const readWord = (test: KitTest, r: CtlRead) =>
  test === "bs"
    ? { pos: "Parasites seen", neg: "No parasites seen", invalid: "Stain unreadable" }[r]
    : { pos: "Reactive", neg: "Non-reactive", invalid: "Invalid (no control line)" }[r];
/** Both controls read as expected: the positive positive, the negative negative. */
export const kitOk = (r: Pick<KitRun, "pos" | "neg">) => r.pos === "pos" && r.neg === "neg";

export type KitState = "passed" | "failed" | "not_run";
const order = (a: KitRun, b: KitRun) => b.day - a.day || a.at.localeCompare(b.at);
export const kitRuns = (s: LabState, lot: string) =>
  s.qm.kitRuns.filter((r) => r.lot === lot).sort(order);
/**
 * A lot's state today. The last run failed: failed, and it stays failed (held) until a run passes or the lot is
 * retired. The last run passed today: passed. Otherwise not run today.
 */
export function kitState(s: LabState, lot: string): KitState {
  const last = kitRuns(s, lot).at(-1);
  if (last && !kitOk(last)) return "failed";
  return last && last.day === 0 ? "passed" : "not_run";
}
export const kitLotsFor = (s: LabState, test: string) =>
  s.qm.kitLots.filter((l) => l.test === test && !l.retired);
/** A qualitative test is held while a kit in use failed its controls (the bench's QC gate). */
export const kitHeld = (s: LabState, test: string) =>
  kitLotsFor(s, test).some((l) => kitState(s, l.id) === "failed");
/** The QC gate's word for a manual-bench test when it is not held. */
export function kitWord(s: LabState, test: string) {
  const lots = kitLotsFor(s, test);
  if (!lots.length) return "Manual bench: QC by kit rule";
  const left = lots.filter((l) => kitState(s, l.id) !== "passed").length;
  return left
    ? `Kit controls not run today on ${left} of ${lots.length} lot${lots.length === 1 ? "" : "s"}`
    : "Kit controls passed today";
}

/* ─── Lots and the expiry window ──────────────────────────────────────────────────────────────────── */

export interface LotRow {
  key: string;
  kind: "Control" | "Kit" | "New control lot";
  what: string;
  lot: string;
  expires: string;
  days: number | null;
  /** Where the row opens: a QC plan or a kit lot. */
  go: { view: "iqc" | "kits"; id: string };
}
/** Every lot the quality plans lean on: control levels, lots in crossover and the kits in use. */
export function qualityLots(s: LabState, name: (test: string) => string): LotRow[] {
  const out: LotRow[] = [];
  for (const p of s.plans) {
    const seen = new Set<string>();
    p.levels.forEach((l, i) => {
      if (seen.has(l.lot)) return;
      seen.add(l.lot);
      const lv = p.levels.map((x, j) => (x.lot === l.lot ? j + 1 : 0)).filter(Boolean);
      out.push({
        key: `${p.id}-${l.lot}-${i}`,
        kind: "Control",
        what: `${name(p.test)} · level ${lv.join(" and ")}`,
        lot: l.lot,
        expires: l.expires ?? "Not recorded",
        days: daysTo(l.expires),
        go: { view: "iqc", id: p.id },
      });
    });
    if (p.crossover)
      out.push({
        key: `${p.id}-x`,
        kind: "New control lot",
        what: name(p.test),
        lot: p.crossover.lot,
        expires: p.crossover.expires,
        days: daysTo(p.crossover.expires),
        go: { view: "iqc", id: p.id },
      });
  }
  for (const k of s.qm.kitLots.filter((x) => !x.retired))
    out.push({
      key: k.id,
      kind: "Kit",
      what: k.kit.startsWith(name(k.test)) ? k.kit : `${name(k.test)} · ${k.kit}`,
      lot: k.lot,
      expires: k.expires,
      days: daysTo(k.expires),
      go: { view: "kits", id: k.id },
    });
  return out;
}
/** Expired, or inside the lead's warning window. Nothing is "soon" while the window is not set. */
export const lotFlag = (days: number | null, win: number | null) =>
  days === null ? null : days < 0 ? "expired" : win !== null && days <= win ? "soon" : null;

/* ─── Analytical performance ──────────────────────────────────────────────────────────────────────── */

/**
 * Allowable total error from CLIA, 42 CFR 493.931 (routine chemistry), as amended 87 FR 41238, in force 2024.
 * `abs` is the absolute limit in the test's unit when the rule says "or ±x (greater)". Phosphorus 0.3 mg/dL is
 * 0.0969 mmol/L (P 30.97 g/mol: 1 mmol/L = 3.097 mg/dL).
 */
export const TEA: Record<string, { pct: number; abs?: number; rule: string }> = {
  mg: { pct: 15, rule: "Magnesium: target value ±15%" },
  po4: {
    pct: 10,
    abs: 0.3 / 3.097,
    rule: "Phosphorus: target value ±10% or ±0.3 mg/dL (greater)",
  },
  ldh: { pct: 15, rule: "Lactate dehydrogenase: target value ±15%" },
  ck: { pct: 20, rule: "Creatine kinase: target value ±20%" },
  ua: { pct: 10, rule: "Uric acid: target value ±10%" },
};
export const TEA_SOURCE =
  "CLIA acceptance limits, 42 CFR 493.931, as amended 87 FR 41238 (2022, in force 2024)";
/** TEa in percent at a level: the percent limit, or the absolute one as a percent of the mean, whichever is greater. */
export function teaAt(test: string, mean: number): number | null {
  const t = TEA[test];
  if (!t) return null;
  return t.abs !== undefined && mean > 0 ? Math.max(t.pct, (t.abs / mean) * 100) : t.pct;
}
/** SLIPTA v2:2015 note on ISO 15189:2012 5.5.1.4: at least 30 internal QC values per level. */
export const MU_MIN = 30;

export function meanSd(xs: readonly number[]) {
  const n = xs.length;
  if (n < 2) return null;
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { n, mean, sd, cv: mean ? (sd / mean) * 100 : 0 };
}

/* ─── Documents ───────────────────────────────────────────────────────────────────────────────────── */

export interface Sop {
  id: string;
  title: string;
  area: string;
  version: number;
  owner: string;
  /** When this version came into use. */
  effective: string;
  /** The next periodic review (ISO 15189:2022 8.3.2 c). */
  review: string;
  /** Who must read it and sign. */
  readers: string[];
  /** Signatures, each for the version read. */
  reads: { who: string; version: number; at: string }[];
  /** Earlier versions, kept and marked obsolete (8.3.2 h, i). */
  past: { version: number; effective: string; retired: string }[];
  last?: { at: string; by: string; note: string };
}
export const sopRead = (d: Sop, who: string) =>
  d.reads.some((r) => r.who === who && r.version === d.version);
export const sopUnread = (d: Sop) => d.readers.filter((w) => !sopRead(d, w));

/* ─── Management review (ISO 15189:2022 8.9) ──────────────────────────────────────────────────────── */

export type MrKey = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j";
/** ISO 15189:2022 8.9.2: the inputs a review records and evaluates, at least. */
export const MR_INPUTS: Record<MrKey, string> = {
  a: "Status of actions from previous management reviews, internal and external changes to the management system, changes in the volume and type of laboratory activities and adequacy of resources",
  b: "Fulfilment of objectives and suitability of policies and procedures",
  c: "Outcomes of recent evaluations, process monitoring using quality indicators, internal audits, analysis of nonconformities, corrective actions, assessments by external bodies",
  d: "Patient, user and personnel feedback and complaints",
  e: "Quality assurance of result validity",
  f: "Effectiveness of any implemented improvements and actions taken to address risks and opportunities for improvement",
  g: "Performance of external providers",
  h: "Results of participation in interlaboratory comparison programmes",
  i: "Evaluation of POCT activities",
  j: "Other relevant factors, such as monitoring activities and training",
};
export const MR_KEYS = Object.keys(MR_INPUTS) as MrKey[];
/** The conclusion on an input. A workflow word, shown as a neutral tag, never in red, amber or green. */
export type MrOutcome = "adequate" | "improve" | "not_adequate";
export const MR_OUTCOME_WORD: Record<MrOutcome, string> = {
  adequate: "Adequate",
  improve: "Needs improvement",
  not_adequate: "Not adequate",
};
/** What an action is, as a review output (ISO 15189:2022 8.9.3): an improvement, a resource need or a change. */
export type MrOutput = "improve" | "resource" | "change";
export const MR_OUTPUT_WORD: Record<MrOutput, string> = {
  improve: "Improvement",
  resource: "Resource need",
  change: "Change",
};
export interface MrAction {
  id: string;
  input: MrKey;
  what: string;
  owner: string;
  due: string;
  done: boolean;
  /** Which review output it is (8.9.3). */
  output?: MrOutput;
}
/** One input's evaluation. Revising it keeps the earlier one in `past` and in the audit trail. */
export interface MrEval {
  note: string;
  by: string;
  at: string;
  outcome?: MrOutcome;
  /** What needs to change, when the outcome is not adequate. */
  gaps?: string;
  /** Nonconformities the evaluation leans on. */
  ncs?: string[];
  past?: { outcome?: MrOutcome; note: string; gaps?: string; by: string; at: string }[];
}
export interface MgmtReview {
  period: string;
  meets: string;
  /** The review after this one, the latest "before the next review" date for an action. */
  next?: string;
  chair: string;
  /** Each input's evaluation, once recorded. */
  evaluated: Partial<Record<MrKey, MrEval>>;
  actions: MrAction[];
  /** The last review, for its actions' status (input a). */
  previous: { period: string; held: string; open: number; total: number };
}
/** A date `n` days from the demo's today, as the desk writes it: "10 January 2027". */
export function dateIn(n: number) {
  const d = new Date(TODAY + n * 86_400_000);
  const m = MONTHS[d.getUTCMonth()]!;
  return `${d.getUTCDate()} ${m[0]!.toUpperCase()}${m.slice(1)} ${d.getUTCFullYear()}`;
}
/** An action not done whose due date has passed. */
export const mrOverdue = (a: MrAction) => !a.done && (daysTo(a.due) ?? 0) < 0;

/* ─── SLIPTA (WHO AFRO checklist v2:2015) ─────────────────────────────────────────────────────────── */

export const SLIPTA_SECTIONS = [
  { n: 1, name: "Documents and records", points: 28 },
  { n: 2, name: "Management reviews", points: 14 },
  { n: 3, name: "Organization and personnel", points: 22 },
  { n: 4, name: "Client management and customer service", points: 10 },
  { n: 5, name: "Equipment", points: 35 },
  { n: 6, name: "Evaluation and audits", points: 15 },
  { n: 7, name: "Purchasing and inventory", points: 24 },
  { n: 8, name: "Process control", points: 32 },
  { n: 9, name: "Information management", points: 21 },
  {
    n: 10,
    name: "Identification of nonconformities, corrective and preventive actions",
    points: 19,
  },
  { n: 11, name: "Occurrence/incident management and process improvement", points: 12 },
  { n: 12, name: "Facilities and biosafety", points: 43 },
] as const;
export const SLIPTA_TOTAL = 275;
/** The star bands, lowest points of each (checklist page 4): 0–150 no stars … 261–275 five stars. */
export const SLIPTA_STARS = [
  { stars: 0, from: 0, pct: "< 55%" },
  { stars: 1, from: 151, pct: "55–64%" },
  { stars: 2, from: 178, pct: "65–74%" },
  { stars: 3, from: 206, pct: "75–84%" },
  { stars: 4, from: 233, pct: "85–94%" },
  { stars: 5, from: 261, pct: "≥ 95%" },
] as const;
export const SLIPTA_SOURCE =
  "SLIPTA Checklist Version 2:2015, WHO Regional Office for Africa: section points and star bands";
export interface SliptaAudit {
  at: string;
  by: string;
  kind: "internal" | "external";
  /** Points per section number; missing: not scored yet. */
  scores: Partial<Record<number, number>>;
}
/** Stars by points when every section is scored (out of 275); otherwise null. */
export function sliptaStars(a: SliptaAudit) {
  const scored = SLIPTA_SECTIONS.filter((x) => a.scores[x.n] !== undefined);
  const total = scored.reduce((n, x) => n + a.scores[x.n]!, 0);
  const all = scored.length === SLIPTA_SECTIONS.length;
  const band = [...SLIPTA_STARS].reverse().find((b) => total >= b.from)!;
  const next = SLIPTA_STARS.find((b) => b.from > total);
  return { total, all, scored: scored.length, stars: all ? band.stars : null, next };
}

/* ─── The slice of state, and the dialogs it opens ────────────────────────────────────────────────── */

export interface QmState {
  kitLots: KitLot[];
  kitRuns: KitRun[];
  /** Warn this many days before a control or kit lot expires; set by the lead. Null: not set. */
  expiryDays: number | null;
  sops: Sop[];
  review: MgmtReview;
  slipta: SliptaAudit;
}
export type QmAsk =
  | { kind: "kitrun"; lot?: string }
  | { kind: "kitlot"; test?: KitTest; replace?: string }
  | { kind: "expirywin" }
  | { kind: "sopreview"; id: string }
  | { kind: "mrinput"; key: MrKey }
  | { kind: "slipta"; section?: number };
export const QM_ASKS: readonly string[] = [
  "kitrun",
  "kitlot",
  "expirywin",
  "sopreview",
  "mrinput",
  "slipta",
];
