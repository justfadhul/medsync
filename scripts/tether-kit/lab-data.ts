/**
 * Sample data for the Tether Lab Desk. The people, patients, wards, machines, partners, lots and values are
 * invented. Test names, their units and their decimals come from the catalogue proposal
 * (`docs/lab/test-menu-v2/lab-catalogue-v2.json`, not signed) and are shown as sample. Reference ranges and
 * critical limits come from published documents (`lab-menu-ranges.ts`, read by `lab-ranges.ts`), treated as
 * signed for the demo; no delta limit or unit conversion appears. QC control targets are invented for the demo and say so.
 * The shape follows the live lab (`lib/lab/**`, `docs/lab/LAB-DOCUMENTATION.md`).
 */
import type { MenuState } from "./lab-menu-data";
import { createContext, useContext } from "react";

export type Page =
  | "today"
  | "needs"
  | "bench"
  | "results"
  | "criticals"
  | "sendouts"
  | "downtime"
  | "quality"
  | "equipment"
  | "stock"
  | "register"
  | "reports"
  | "hmis"
  | "audit"
  | "setup"
  | "menu";
export type Role = "tech" | "lead";
export const ROLE_WORD: Record<Role, string> = {
  tech: "Lab technologist",
  lead: "Laboratory lead",
};
export const ROLE_NAME: Record<Role, string> = { tech: "Sarah Nabirye", lead: "Moses Tumusiime" };
export const HOSPITAL = "Lubiri Regional Referral Hospital";
export const NOW = { day: "Friday 11 December", time: "10:40" };
export const STAFF = [
  { name: "Sarah Nabirye", role: "Lab technologist", shift: "until 17:00" },
  { name: "Denis Opio", role: "Lab technician", shift: "until 17:00" },
  { name: "Esther Kyomuhendo", role: "Lab technologist", shift: "until 13:00" },
  { name: "Moses Tumusiime", role: "Laboratory lead", shift: "on call, 24 h" },
] as const;
export const LEAD_ONLY = "Only the laboratory lead does this. Change who is signed in under Demo.";

/* ─── Patients, tests and machines ───────────────────────────────────────────────────────────────── */

export interface Pt {
  name: string;
  no: string;
  age: string;
  sex: "Female" | "Male";
}
export const PTS: Record<string, Pt> = {
  p1: { name: "Grace Namutebi", no: "SH-0101", age: "34 y", sex: "Female" },
  p2: { name: "Robert Ssekandi", no: "SH-0102", age: "58 y", sex: "Male" },
  p3: { name: "Aisha Nansubuga", no: "SH-0103", age: "7 y", sex: "Female" },
  p4: { name: "Peter Okello", no: "SH-0104", age: "41 y", sex: "Male" },
  p5: { name: "Florence Akello", no: "SH-0105", age: "66 y", sex: "Female" },
  p6: { name: "Brian Mugisha", no: "SH-0106", age: "12 y", sex: "Male" },
  p7: { name: "Juliet Atuhaire", no: "SH-0107", age: "29 y", sex: "Female" },
  p8: { name: "Samuel Wasswa", no: "SH-0108", age: "73 y", sex: "Male" },
};
/** Name, then the second identifier: every row and every confirmation carries both. */
export const ptLine = (id: string) => `${PTS[id]!.name} · ${PTS[id]!.no}`;
export const ptMore = (id: string) => `${PTS[id]!.no} · ${PTS[id]!.age} · ${PTS[id]!.sex}`;

export type SectionId = "chem" | "haem" | "ref";
export const SECTION_WORD: Record<SectionId, string> = {
  chem: "Clinical chemistry",
  haem: "Haematology",
  ref: "Referred",
};
export const ANALYSERS = [
  { id: "an1", name: "Chemistry analyser 1", section: "chem" as SectionId },
  { id: "an2", name: "Haematology analyser 1", section: "haem" as SectionId },
  { id: "man", name: "Manual bench", section: "haem" as SectionId },
] as const;
export type AnalyserId = (typeof ANALYSERS)[number]["id"];
export const analyser = (id: string) => ANALYSERS.find((a) => a.id === id)!;

/** Name, unit and decimals as the catalogue proposal gives them (sample, not signed). */
export interface Test {
  id: string;
  name: string;
  section: SectionId;
  on: AnalyserId;
  unit: string;
  dp: number;
  specimen: string;
  /** Sample stated time in minutes (the live lab's are signed per hospital). */
  stated: number;
  partner?: string;
  /** A whole test with several results: each with its own unit and decimals (catalogue proposal, sample). */
  parts?: { id: string; name: string; unit: string; dp: number }[];
}
export const TESTS: Test[] = [
  {
    id: "mg",
    name: "Magnesium",
    section: "chem",
    on: "an1",
    unit: "mmol/L",
    dp: 2,
    specimen: "Serum",
    stated: 120,
  },
  {
    id: "po4",
    name: "Phosphate",
    section: "chem",
    on: "an1",
    unit: "mmol/L",
    dp: 2,
    specimen: "Serum",
    stated: 120,
  },
  {
    id: "ca",
    name: "Ionised calcium",
    section: "chem",
    on: "an1",
    unit: "mmol/L",
    dp: 2,
    specimen: "Whole blood",
    stated: 60,
  },
  {
    id: "ldh",
    name: "Lactate dehydrogenase (LDH)",
    section: "chem",
    on: "an1",
    unit: "U/L",
    dp: 0,
    specimen: "Serum",
    stated: 240,
  },
  {
    id: "ck",
    name: "Creatine kinase (CK)",
    section: "chem",
    on: "an1",
    unit: "U/L",
    dp: 0,
    specimen: "Serum",
    stated: 240,
  },
  {
    id: "ua",
    name: "Uric acid",
    section: "chem",
    on: "an1",
    unit: "µmol/L",
    dp: 0,
    specimen: "Serum",
    stated: 240,
  },
  {
    id: "retic",
    name: "Reticulocyte count",
    section: "haem",
    on: "an2",
    unit: "%",
    dp: 1,
    specimen: "EDTA whole blood",
    stated: 180,
  },
  {
    id: "pcv",
    name: "Packed cell volume (PCV)",
    section: "haem",
    on: "man",
    unit: "%",
    dp: 0,
    specimen: "EDTA whole blood",
    stated: 60,
  },
  {
    id: "iron",
    name: "Iron studies",
    section: "chem",
    on: "an1",
    unit: "µmol/L",
    dp: 1,
    specimen: "Serum",
    stated: 240,
    parts: [
      { id: "fe", name: "Serum iron", unit: "µmol/L", dp: 1 },
      { id: "tibc", name: "Total iron-binding capacity (TIBC)", unit: "µmol/L", dp: 1 },
      { id: "tsat", name: "Transferrin saturation", unit: "%", dp: 0 },
      { id: "ferr", name: "Ferritin", unit: "ng/mL", dp: 1 },
    ],
  },
  {
    id: "pct",
    name: "Procalcitonin (PCT)",
    section: "ref",
    on: "man",
    unit: "µg/L",
    dp: 2,
    specimen: "Serum",
    stated: 4320,
    partner: "pa",
  },
  {
    id: "b12",
    name: "Vitamin B12",
    section: "ref",
    on: "man",
    unit: "ng/L",
    dp: 0,
    specimen: "Serum",
    stated: 7200,
    partner: "pa",
  },
  {
    id: "hbv",
    name: "Hepatitis B viral load (HBV DNA)",
    section: "ref",
    on: "man",
    unit: "IU/mL",
    dp: 0,
    specimen: "EDTA plasma",
    stated: 10080,
    partner: "pb",
  },
];
export const test = (id: string) => TESTS.find((t) => t.id === id)!;
export const WARDS = [
  "Medical ward 3",
  "Surgical ward 1",
  "Children's ward",
  "Medical outpatients",
  "Emergency unit",
];

/* ─── Specimens on the bench ─────────────────────────────────────────────────────────────────────── */

/**
 * The live worklist has To receive, To result and Preliminary; the desk splits To result into Received and On the
 * analyser, and Preliminary into To verify (a second look at what was typed) and To release (held at a gate).
 */
export type Stage =
  | "to_receive"
  | "received"
  | "analyser"
  | "verify"
  | "release"
  | "released"
  | "rejected";
export const STAGE_WORD: Record<Stage, string> = {
  to_receive: "To receive",
  received: "Received",
  analyser: "On the analyser",
  verify: "To verify",
  release: "To release",
  released: "Released",
  rejected: "Rejected",
};
export const BENCH_STAGES: Stage[] = ["to_receive", "received", "analyser", "verify", "release"];

/** `REJECTION_REASON_TEXT` in lib/emr/orders.ts: the ward sees the reason. */
export const REJECT_WORD = {
  haemolysed: "Haemolysed",
  clotted: "Clotted",
  insufficient: "Insufficient",
  unlabelled_or_mislabelled: "Unlabelled or mislabelled",
  wrong_container: "Wrong container",
  delayed: "Delayed",
  possible_wrong_sample: "Possible wrong sample (delta check)",
} as const;
export type RejectReason = keyof typeof REJECT_WORD;

/** The live delta outcomes (lib/lab/delta.ts, words from the delta panel). */
export const DELTA_WORD = {
  physiological_or_treatment: "Explained by the illness or its treatment",
  transfusion_or_dialysis: "Explained by a transfusion or dialysis",
  confirmed_same_patient: "Confirmed this patient's sample with the ward",
  contamination_suspected: "Contamination suspected",
  previous_specimen_suspect: "The previous specimen is the suspect one",
  recollect: "Hold and ask for a new sample",
  mislabel_confirmed: "Wrong sample confirmed (mislabel)",
} as const;
export type DeltaOutcome = keyof typeof DELTA_WORD;

/** The critical mark's check (lib/lab/criticals/marks.ts). */
export const CHECK_WORD = {
  repeated: "Repeated on the same specimen",
  checked_not_repeated: "Checked, not repeated",
  could_not_check: "Could not check",
} as const;
export type CheckKind = keyof typeof CHECK_WORD;
export const CANNOT_WORD = {
  not_enough_sample: "Not enough sample",
  analyser_down: "Analyser down",
  no_reagent: "No reagent",
  other: "Another reason",
} as const;

export interface Spec {
  id: string;
  pt: string;
  test: string;
  from: string;
  urgent?: boolean;
  /** An amber high-risk block from collection: the procedure must be followed (HR-1/2). */
  highRisk?: boolean;
  collected: string;
  /** The requesting clinician and the person who took the sample, when the seed names them. */
  orderedBy?: string;
  collectedBy?: string;
  received?: string;
  receivedBy?: string;
  loaded?: string;
  stage: Stage;
  value?: string;
  /** Each result of a whole test, by part id (the headline value is the first). */
  parts?: Record<string, string>;
  /** The patient's last results for this test, for the "Last time" column (sample). */
  last?: { at: string; values: Record<string, string> };
  /** The clinical question on the request, and the working diagnosis behind a logged reveal. */
  question?: string;
  diagnosis?: string;
  /** The ward was asked about this specimen (a delta, a label) from the bench. */
  asked?: { at: string; by: string; to: string };
  comment?: string;
  enteredBy?: string;
  entered?: string;
  verifiedBy?: string;
  /** The signed delta rule fired; the decision, once made. */
  delta?: { prev: string; prevAt: string; outcome?: DeltaOutcome; note?: string; by?: string };
  critical?: { check: CheckKind; why?: string; by: string };
  /** QC held this result; the lead's override, with the reason. */
  qcOverride?: { why: string; by: string };
  released?: string;
  releasedBy?: string;
  rejected?: {
    reason: RejectReason;
    note?: string;
    by: string;
    at: string;
    /** How soon the ward is asked for a new sample. */
    recollect?: "urgent" | "routine";
  };
  downtimeForm?: string;
  amended?: { from: string; why: string; by: string; at: string; told?: string };
  /** Minutes the specimen has waited since receipt (or collection, before receipt), at the desk's clock. */
  waited: number;
}

/**
 * Who asked for a specimen and who took it, by where it came from (invented demo staff). A specimen's own
 * `orderedBy` or `collectedBy` wins.
 */
const WARD_STAFF: Record<string, { orderer: string; collector: string; role: string }> = {
  "Children's ward": { orderer: "Dr Ruth Achieng", collector: "Nurse Agnes Nakato", role: "Nurse" },
  "Emergency unit": { orderer: "Dr Paul Kizza", collector: "Nurse Ivan Lubega", role: "Nurse" },
  "Medical outpatients": {
    orderer: "Dr Hellen Auma",
    collector: "Rose Namata",
    role: "Phlebotomist",
  },
  "Medical ward 3": { orderer: "Dr Joseph Mukasa", collector: "Nurse Mary Akot", role: "Nurse" },
  "Surgical ward 1": { orderer: "Dr Simon Ojok", collector: "Nurse Betty Apio", role: "Nurse" },
};
export function specPeople(sp: Spec): { orderedBy: string; collectedBy: string; role: string } {
  const w = WARD_STAFF[sp.from] ?? { orderer: "Not recorded", collector: "Not recorded", role: "" };
  return {
    orderedBy: sp.orderedBy ?? w.orderer,
    collectedBy: sp.collectedBy ?? w.collector,
    role: sp.collectedBy ? "" : w.role,
  };
}

/* ─── Critical alerts ────────────────────────────────────────────────────────────────────────────── */

export interface Call {
  at: string;
  to: string;
  role: string;
  outcome: "reached" | "no_answer";
  readBack: boolean;
  by: string;
}
export interface Alert {
  id: string;
  spec: string;
  pt: string;
  test: string;
  value: string;
  /** 0 the orderer, 1 the department contacts, 2 the hospital contacts (ES-1..5). */
  level: 0 | 1 | 2;
  state: "open" | "acknowledged";
  raised: string;
  events: { at: string; what: string; by: string }[];
  calls: Call[];
  ack?: { by: string; at: string; how: "app" | "phone" };
}
export const LEVEL_WORD = ["The orderer", "Department contacts", "Hospital contacts"] as const;

/* ─── Quality ────────────────────────────────────────────────────────────────────────────────────── */

export type RuleId = "1-2s" | "1-3s" | "2-2s" | "R-4s" | "4-1s" | "10-x";
export interface QcLevel {
  lot: string;
  /** Invented for the demo; a real lab sets its own target from its runs. */
  mean: number;
  sd: number;
}
export interface QcPlan {
  id: string;
  test: string;
  analyser: AnalyserId;
  levels: QcLevel[];
  when: string;
  rejects: RuleId[];
  warns: RuleId[];
  signed: boolean;
  /** The lab's own target is not set yet: the maker's range stands in. */
  provisional?: boolean;
}
export type RunStatus = "passed" | "warning" | "failed";
export interface QcRun {
  id: string;
  plan: string;
  /** Days back from today: 0 is today. */
  day: number;
  at: string;
  by: string;
  /** Position against the target in SDs, one per level. */
  z: number[];
  status: RunStatus;
  rule?: string;
  /** For a failed run: what was done, and whether the hold is lifted. */
  fixed?: { what: string; by: string };
}
export type QcStatus =
  | "passed"
  | "warning"
  | "failed"
  | "not_run_in_window"
  | "no_plan"
  | "provisional_target";
export const QC_WORD: Record<QcStatus, string> = {
  passed: "Passed",
  warning: "Warning",
  failed: "Failed, held",
  not_run_in_window: "Not run today",
  no_plan: "No QC plan",
  provisional_target: "Provisional target",
};
export interface Eqa {
  id: string;
  scheme: string;
  round: string;
  tests: string[];
  due: string;
  state: "to_run" | "submitted" | "scored";
  score?: "acceptable" | "unacceptable";
  /** How the results went to the provider, and its reference. */
  sent?: string;
}
export type NcSource =
  | "qc_reject"
  | "eqa_unacceptable"
  | "temperature"
  | "lot_rejected"
  | "equipment"
  | "mislabel"
  | "lost_referral"
  | "by_hand";
export const NC_SOURCE_WORD: Record<NcSource, string> = {
  qc_reject: "QC run rejected",
  eqa_unacceptable: "EQA score unacceptable",
  temperature: "Temperature out of range",
  lot_rejected: "Lot rejected",
  equipment: "Equipment fault",
  mislabel: "Wrong sample confirmed",
  lost_referral: "Referral lost",
  by_hand: "Raised by hand",
};
export interface Nc {
  id: string;
  title: string;
  source: NcSource;
  found: string;
  by: string;
  owner: string | null;
  status: "open" | "resumption" | "closed";
  actions: { what: string; who: string; done: boolean }[];
  /** Released results since the last good QC, each needing a decision (LB-1..4). */
  lookback?: { id: string; spec: string; decision?: "stands" | "repeat" | "amend" }[];
}
export interface Device {
  id: string;
  name: string;
  ward: string;
  lastCheck: string;
  due: boolean;
  blocked: boolean;
}
export interface Operator {
  name: string;
  ward: string;
  status: "valid" | "grace" | "lapsed";
  until: string;
}

/* ─── Equipment and stock ────────────────────────────────────────────────────────────────────────── */

export type LogKind = "maintenance" | "calibration" | "temperature" | "repair" | "error";
export interface Equipment {
  id: string;
  name: string;
  kind: string;
  section: SectionId;
  analyser?: AnalyserId;
  state: "in_service" | "down";
  downWhy?: string;
  schedule: { what: string; every: string; due: string; overdue?: boolean }[];
  logs: { at: string; kind: LogKind; what: string; by: string }[];
  /** A fridge or incubator: the reading the person typed, and whether it was inside the band on its label. */
  temps?: { slot: "am" | "pm"; value: string; inBand: boolean; by: string }[];
}
export type StockKind = "reagent" | "control" | "calibrator" | "consumable";
export const KIND_WORD: Record<StockKind, string> = {
  reagent: "Reagents",
  control: "Controls",
  calibrator: "Calibrators",
  consumable: "Consumables",
};
export interface StockItem {
  id: string;
  name: string;
  kind: StockKind;
  unit: string;
  /** Sample reorder level, in the item's unit. */
  reorder: number;
  useWeek: number;
  for: string[];
}
export type LotState =
  | "received"
  | "in_acceptance"
  | "accepted"
  | "in_use"
  | "finished"
  | "quarantined";
export const LOT_WORD: Record<LotState, string> = {
  received: "Received",
  in_acceptance: "In acceptance",
  accepted: "Accepted",
  in_use: "In use",
  finished: "Finished",
  quarantined: "Quarantined",
};
export interface Lot {
  id: string;
  item: string;
  lot: string;
  expires: string;
  /** Months to expiry, for first-expiry-first-out. */
  months: number;
  qty: number;
  state: LotState;
  note?: string;
  /** Where it came from and the delivery note, as received. */
  from?: string;
}

/* ─── Send-outs, downtime, sign-offs, audit ──────────────────────────────────────────────────────── */

export type SoStage = "to_refer" | "on_manifest" | "out" | "back";
export const SO_WORD: Record<SoStage, string> = {
  to_refer: "To refer",
  on_manifest: "On a manifest",
  out: "Out",
  back: "Back",
};
export interface SendOut {
  id: string;
  spec: string;
  pt: string;
  test: string;
  partner: string;
  stage: SoStage;
  formNo?: string;
  manifest?: string;
  sent?: string;
  due: string;
  overdue?: boolean;
  events: { at: string; what: string; by: string }[];
  result?: { value: string; unit: string; range: string; checkedBy: string; by: string };
}
export interface Manifest {
  id: string;
  partner: string;
  items: string[];
  state: "open" | "sealed" | "handed_over" | "received";
  prints: number;
  courier?: string;
}
export interface Unmatched {
  id: string;
  partner: string;
  ref: string;
  test: string;
  nameOnReport: string;
  arrived: string;
  resolved?: string;
}
export interface Partner {
  id: string;
  name: string;
  tests: string[];
  contact: string;
  signed: boolean;
}
export interface Connection {
  id: string;
  name: string;
  kind: string;
  state: "connected" | "waiting" | "not_paired";
  last: string;
}
export interface DowntimePeriod {
  id: string;
  from: string;
  to: string | null;
  why: string;
  by: string;
  /** Network, power, Tether or another cause. */
  cause?: "network" | "power" | "tether" | "other";
}
/** A numbered paper form: blank in stock, filled during a downtime and waiting to be typed in, entered, or void. */
export interface PaperForm {
  no: string;
  state: "reserved" | "to_enter" | "entered" | "voided";
  /** The downtime it was used in. */
  period?: string;
  test?: string;
  /** What is written on the form, kept as written: the hospital number and the form's own times. */
  written?: { no: string; collected: string; received: string; released: string };
  spec?: string;
}
/** A practice downtime: what was practised, how long the paper routine ran, and what went wrong. */
export interface Drill {
  id: string;
  at: string;
  by: string;
  note: string;
  scenario?: string;
  mins?: number;
  gaps?: string[];
}
export interface SignItem {
  id: string;
  group: string;
  title: string;
  author: string;
  second: string;
  effect: string;
  signed?: string;
  /** The second signer's signature: the change is in effect. */
  done?: string;
  /** Sent back to the author with a reason; signatures so far are cleared. */
  returned?: { by: string; why: string };
  /** A test-menu range draft (its result key): put in effect when the second signer signs. */
  range?: string;
}
export interface Audit {
  id: string;
  /** Days back from today: 0 is today. */
  day: number;
  at: string;
  who: string;
  cat:
    | "Bench"
    | "Criticals"
    | "Quality"
    | "Equipment"
    | "Stock"
    | "Send-outs"
    | "Downtime"
    | "Reports"
    | "Set-up";
  action: string;
  details: string;
}

export interface LabState {
  seq: number;
  role: Role;
  sim: number;
  specs: Spec[];
  alerts: Alert[];
  plans: QcPlan[];
  runs: QcRun[];
  eqa: Eqa[];
  ncs: Nc[];
  devices: Device[];
  operators: Operator[];
  equipment: Equipment[];
  items: StockItem[];
  lots: Lot[];
  sendouts: SendOut[];
  manifests: Manifest[];
  unmatched: Unmatched[];
  partners: Partner[];
  connections: Connection[];
  downtime: DowntimePeriod[];
  forms: PaperForm[];
  drills: Drill[];
  signs: SignItem[];
  hmis: {
    month: string;
    state: "draft" | "checked" | "signed" | "exported";
    hand: Record<string, number>;
    revision: number;
  };
  prints: { at: string; what: string; by: string }[];
  audit: Audit[];
  /** The hospital's test menu, profiles and level (Set-up, the lead's). */
  menu: MenuState;
  /** The receipt that can still be undone (within 5 minutes). */
  undo?: { id: string; at: string };
}

/* ─── Rules the desk computes from the sample (no number from a signed set) ──────────────────────── */

/** Westgard structure over SD positions (lib/lab/qc-rules.ts). Which rules reject and which warn is the plan's. */
export function evaluate(
  plan: QcPlan,
  history: QcRun[],
  z: number[],
): { status: RunStatus; rule?: string } {
  const prev = history.filter((r) => r.plan === plan.id).sort((a, b) => a.day - b.day)[0];
  const broke = (rule: RuleId) => {
    if (rule === "1-3s") return z.some((v) => Math.abs(v) > 3);
    if (rule === "1-2s") return z.some((v) => Math.abs(v) > 2);
    if (rule === "R-4s") return z.some((v) => v > 2) && z.some((v) => v < -2);
    if (rule === "2-2s") {
      const both = z.length > 1 && (z.every((v) => v > 2) || z.every((v) => v < -2));
      const again =
        !!prev && z.some((v, i) => (v > 2 && prev.z[i]! > 2) || (v < -2 && prev.z[i]! < -2));
      return both || again;
    }
    return false;
  };
  const rej = plan.rejects.find(broke);
  if (rej) return { status: "failed", rule: rej };
  const warn = plan.warns.find(broke);
  return warn ? { status: "warning", rule: warn } : { status: "passed" };
}

export const lastRun = (s: LabState, planId: string) =>
  s.runs
    .filter((r) => r.plan === planId)
    .sort((a, b) => a.day - b.day || b.at.localeCompare(a.at))[0];

export function qcStatus(s: LabState, planId: string | undefined): QcStatus {
  if (!planId) return "no_plan";
  const plan = s.plans.find((p) => p.id === planId)!;
  const r = lastRun(s, planId);
  if (r?.status === "failed" && !r.fixed) return "failed";
  if (!r || r.day > 0) return "not_run_in_window";
  if (plan.provisional) return "provisional_target";
  return r.status === "warning" ? "warning" : "passed";
}
export const planFor = (s: LabState, testId: string) => s.plans.find((p) => p.test === testId);
/** A test is held while its QC failed and the run is not fixed (QH-1). */
export const qcHeld = (s: LabState, testId: string) =>
  qcStatus(s, planFor(s, testId)?.id) === "failed";
export const analyserDown = (s: LabState, id: string) =>
  s.equipment.some((e) => e.analyser === id && e.state === "down");

/** The four gates the live bench shows before a release ("Before release"). */
export function gates(s: LabState, sp: Spec) {
  const t = test(sp.test);
  const held = qcHeld(s, t.id) && !sp.qcOverride;
  const st = qcStatus(s, planFor(s, t.id)?.id);
  return [
    { id: "units", label: "Units", ok: true, word: `Fixed by the test: ${t.unit}` },
    {
      id: "qc",
      label: "QC",
      ok: !held,
      word: sp.qcOverride
        ? `Overridden by ${sp.qcOverride.by}: ${sp.qcOverride.why}`
        : held
          ? "To follow: held for quality control"
          : t.on === "man"
            ? "Manual bench: QC by kit rule"
            : QC_WORD[st],
    },
    {
      id: "delta",
      label: "Delta",
      ok: !sp.delta || !!sp.delta.outcome,
      word: !sp.delta
        ? "No signed delta rule fired"
        : sp.delta.outcome
          ? DELTA_WORD[sp.delta.outcome]
          : "The signed rule fired: decide first",
    },
    {
      id: "critical",
      label: "Critical",
      ok: true,
      word: sp.critical
        ? `Marked critical · ${CHECK_WORD[sp.critical.check].toLowerCase()}`
        : "No signed limit in the sample: mark it by hand",
    },
  ];
}

/** Late against the test's stated time, in minutes over (0 when not late). */
export const lateBy = (sp: Spec) => Math.max(0, sp.waited - test(sp.test).stated);

/** Every act goes to the audit trail. */
export function log(d: LabState, who: string, cat: Audit["cat"], action: string, details: string) {
  d.seq += 1;
  d.audit.unshift({ id: `au${d.seq}`, day: 0, at: NOW.time, who, cat, action, details });
}

/* ─── The desk's context and the dialog it has open ──────────────────────────────────────────────── */

export type Ask =
  | null
  | { kind: "start" }
  | { kind: "receive"; id?: string }
  | { kind: "reject"; id: string }
  | { kind: "load"; ids: string[] }
  | { kind: "result"; id: string; vals?: Record<string, string>; crit?: boolean }
  | { kind: "verify"; id: string }
  | { kind: "release"; id: string }
  | { kind: "delta"; id: string; out?: DeltaOutcome }
  | { kind: "override"; id: string }
  | { kind: "amend"; id: string }
  | { kind: "call"; id: string }
  | { kind: "unreached"; id: string }
  | { kind: "period" }
  | { kind: "forms" }
  | { kind: "drill" }
  | { kind: "send"; id: string }
  | { kind: "seal"; id: string }
  | { kind: "back"; id: string }
  | { kind: "match"; id: string }
  | { kind: "qcrun"; plan?: string }
  | { kind: "qcplan" }
  | { kind: "qcfix"; id: string }
  | { kind: "eqa"; id: string }
  | { kind: "nc"; source?: NcSource; title?: string }
  | { kind: "lookback"; id: string }
  | { kind: "eqlog"; id: string; log?: LogKind }
  | { kind: "eqdown"; id: string }
  | { kind: "stockin" }
  | { kind: "issue"; item: string }
  | { kind: "count"; item: string }
  | { kind: "accept"; lot: string }
  | { kind: "order" }
  | { kind: "sign"; id: string }
  | { kind: "return"; id: string }
  | { kind: "setting"; id: string }
  | { kind: "propose"; rule: string }
  | { kind: "menu_test"; id: string }
  | { kind: "menu_start" }
  | { kind: "menu_add"; q?: string }
  | { kind: "menu_profile"; id?: string }
  | { kind: "menu_range"; test: string; i: number };

export interface LabDesk {
  s: LabState;
  mut: (fn: (d: LabState) => void) => void;
  say: (text: string) => void;
  go: (p: Page, view?: string) => void;
  view: (p: Page, first: string) => string;
  setView: (p: Page, v: string) => void;
  ask: Ask;
  setAsk: (a: Ask) => void;
  role: Role;
  me: string;
  lead: boolean;
}
export const LabContext = createContext<LabDesk | null>(null);
export function useLab(): LabDesk {
  const v = useContext(LabContext);
  if (!v) throw new Error("useLab outside the lab desk");
  return v;
}
