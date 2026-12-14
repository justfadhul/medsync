/**
 * The lab's front end, before the bench: ward orders, the collection list, specimen labels and the acceptance check
 * at reception. A collected specimen joins the bench's To receive; the check accepts it into Received or rejects it,
 * tells the ward and asks for a recollection.
 *
 * Requests, requesters, rounds, collectors, prints and the past week's counts are invented demo data. The tube and
 * container per test come from the catalogue proposal's specimen and tube fields (lab-menu-catalogue.ts, sample, not
 * signed); no volume is set anywhere. The acceptance criteria and the four age limits are a published sample, not
 * CSO-signed, copied from the documents named in `SOURCES`; a test with no published age limit has none here.
 */
import type { RejectReason, Spec } from "./lab-data";

import { CATALOGUE } from "./lab-menu-catalogue";

/* ─── Sources (read Dec 2026) ─────────────────────────────────────────────────────────────────────── */

export const SOURCES = {
  lqms54:
    "WHO, Laboratory quality management system: handbook (2011), 5-4 Sample processing, p. 64",
  lqms53:
    "WHO, Laboratory quality management system: handbook (2011), 5-3 Collection and preservation, pp. 62–63",
  nhls: "National Health Laboratory Service (South Africa), NHLS Handbook GPQ0064 v1 (2015), 13.5 Specimen rejection criteria, p. 94",
  phleb:
    "WHO guidelines on drawing blood: best practices in phlebotomy (2010), Table 2.3 note c and step 9",
} as const;
export const nhlsTable = (page: number) => `NHLS Handbook GPQ0064 v1 (2015), Table 5, p. ${page}`;

/* ─── The request form (WHO LQMS 5-3: essential information on the request) ──────────────────────── */

/** What a request can lack. Tests and the patient's name are always on an electronic request. */
export type FormGap = "second_id" | "clinical" | "contact";
export const GAP_WORD: Record<FormGap, string> = {
  second_id: "Patient number (the second identifier)",
  clinical: "Clinical details",
  contact: "Requester's phone or extension",
};

export type Urgency = "urgent" | "routine";
export const URGENCY_WORD: Record<Urgency, string> = { urgent: "Urgent", routine: "Routine" };

/** Phlebotomy rounds (sample times for the demo) and the urgent list, collected now. */
export type RoundId = "r1" | "r2" | "r3" | "now";
export const ROUNDS: { id: RoundId; label: string; at?: string }[] = [
  { id: "now", label: "Urgent, collect now" },
  { id: "r1", label: "Early round", at: "06:00" },
  { id: "r2", label: "Late morning round", at: "11:00" },
  { id: "r3", label: "Afternoon round", at: "14:00" },
];
export const roundWord = (id: RoundId) => {
  const r = ROUNDS.find((x) => x.id === id)!;
  return r.at ? `${r.label} · ${r.at}` : r.label;
};

export type OrderState = "new" | "queried" | "to_collect" | "collected";
export const ORDER_WORD: Record<OrderState, string> = {
  new: "New",
  queried: "Queried",
  to_collect: "To collect",
  collected: "Collected",
};

export interface WardOrder {
  id: string;
  pt: string;
  ward: string;
  bed?: string;
  /** The requesting clinician and how to reach them. */
  by: string;
  contact?: string;
  tests: string[];
  urgency: Urgency;
  clinical?: string;
  /** When the request was made (today). */
  at: string;
  /** The request came without the patient number. */
  noId?: boolean;
  state: OrderState;
  round?: RoundId;
  /** The specimen number printed for each test, by test id. */
  lbs?: Record<string, string>;
  collected?: { at: string; by: string };
  query?: { at: string; by: string; gaps: FormGap[]; note?: string };
  /** What the ward sends back to a query (the demo's reply). */
  reply?: { clinical?: string; contact?: string };
  answered?: { at: string; by: string };
  /** A recollection the lab asked for after a rejection. */
  recollectOf?: { lb: string; reason: RejectReason };
  /** What the lab request form (lab-request*.ts) adds: diagnosis, collector and each test's answers. */
  form?: {
    diagnosis: string;
    urgency: string;
    why?: string;
    collector: string;
    answers: { test: string; ask: string; answer: string }[];
  };
}

export interface LabelPrint {
  lb: string;
  at: string;
  by: string;
  /** Set on a reprint: why it was reprinted. */
  reason?: string;
}

/** What the ward is told when a specimen is rejected. */
export interface WardNotice {
  id: string;
  at: string;
  ward: string;
  to: string;
  lb: string;
  pt: string;
  test: string;
  reason: RejectReason;
  note?: string;
  recollect: Urgency;
  /** The recollection request, when one was raised from the desk. */
  order?: string;
  by: string;
}

export interface PastDay {
  /** Days back from today. */
  day: number;
  received: number;
  rejected: number;
}

export interface PreState {
  orders: WardOrder[];
  prints: LabelPrint[];
  notices: WardNotice[];
  /** The next specimen number to print. */
  next: number;
  /** The next request number. */
  nextRq: number;
  past: PastDay[];
}

export type PreAct = "open" | "query" | "print" | "collect" | "label" | "reprint" | "check";
export type PreAsk = { kind: "pre"; act: PreAct; id: string };

/** What a request lacks now. */
export function gapsOf(o: WardOrder): FormGap[] {
  const g: FormGap[] = [];
  if (o.noId) g.push("second_id");
  if (!o.clinical?.trim()) g.push("clinical");
  if (!o.contact?.trim()) g.push("contact");
  return g;
}

/* ─── The ward team (invented demo staff, the same people the bench names) ────────────────────────── */

export const WARD_TEAM: Record<string, { doctor: string; nurse: string; ext: string }> = {
  "Medical ward 3": { doctor: "Dr Joseph Mukasa", nurse: "Nurse Mary Akot", ext: "Ext. 214" },
  "Surgical ward 1": { doctor: "Dr Simon Ojok", nurse: "Nurse Betty Apio", ext: "Ext. 220" },
  "Children's ward": { doctor: "Dr Ruth Achieng", nurse: "Nurse Agnes Nakato", ext: "Ext. 231" },
  "Medical outpatients": { doctor: "Dr Hellen Auma", nurse: "Rose Namata", ext: "Ext. 140" },
  "Emergency unit": { doctor: "Dr Paul Kizza", nurse: "Nurse Ivan Lubega", ext: "Ext. 101" },
  "Antenatal clinic": {
    doctor: "Dr Annet Kyobe",
    nurse: "Midwife Prossy Nalwoga",
    ext: "Ext. 305",
  },
};
/** The lab's own phlebotomists (invented). */
export const PHLEBOTOMISTS = ["Agnes Birungi", "Rose Namata"] as const;
export const collectorsFor = (ward: string) => {
  const n = WARD_TEAM[ward]?.nurse;
  const all: string[] = [...PHLEBOTOMISTS];
  if (n && !all.includes(n)) all.push(n);
  return all;
};

/* ─── Tube and container: the catalogue proposal's specimen and tube fields ───────────────────────── */

/** The desk's test ids mapped to the catalogue proposal's ids. */
const CAT_ID: Record<string, string> = {
  cbc: "fbc",
  rft: "urea_electrolytes",
  lft: "lft",
  rbg: "glucose_random",
  fbg: "glucose_fasting",
  bs: "malaria_smear",
  mrdt: "malaria_rdt",
  ure: "urinalysis_complete",
  hiv: "hiv_rapid",
  hbsag: "hbsag",
  syph: "syphilis",
  mg: "magnesium",
  po4: "phosphate",
  ca: "calcium_ionised",
  ldh: "ldh",
  ck: "ck",
  ua: "uric_acid",
  retic: "reticulocyte_count",
  pcv: "pcv",
  iron: "iron_studies",
  pct: "procalcitonin",
  b12: "vitamin_b12",
  hbv: "hbv_viral_load",
};
/** The desk's test ids mapped to the catalogue's, for the lab request form. */
export const DESK_CAT: Readonly<Record<string, string>> = CAT_ID;
export const NO_TUBE = "Tube not stated in the catalogue";
/** The specimen and the tube or container, as the catalogue proposal gives them. */
export function containerOf(testId: string): { specimen: string; tube: string } {
  const c = CATALOGUE.find((x) => x.id === (CAT_ID[testId] ?? testId));
  if (!c) return { specimen: "Not in the catalogue", tube: NO_TUBE };
  return { specimen: c.specimen, tube: c.tube || NO_TUBE };
}

/* ─── Acceptance criteria at reception ────────────────────────────────────────────────────────────── */

export type CheckId =
  | "unlabelled"
  | "mislabelled"
  | "haemolysed"
  | "clotted"
  | "insufficient"
  | "wrong_container"
  | "too_old";

export interface Criterion {
  id: CheckId;
  /** The check, said as the thing that must be true to accept. */
  ask: string;
  /** The rejection reason it writes when it fails, and the word on the reject button. */
  fails: RejectReason;
  word: string;
  /** Where the criterion is written, quoted. */
  from: { src: string; quote: string }[];
}
export const CRITERIA: Criterion[] = [
  {
    id: "unlabelled",
    ask: "The specimen carries a label",
    fails: "unlabelled",
    word: "unlabelled",
    from: [
      { src: SOURCES.lqms54, quote: "unlabelled sample" },
      { src: SOURCES.nhls, quote: "Unlabeled or improperly labeled specimen" },
    ],
  },
  {
    id: "mislabelled",
    ask: "The label matches the request: name, patient number and test",
    fails: "mislabelled",
    word: "mislabelled",
    from: [
      {
        src: SOURCES.lqms54,
        quote: "sample label and patient name on the test request form do not match",
      },
      {
        src: SOURCES.nhls,
        quote:
          "Specimen identification is missing or incorrect or does not correlate with the information on request form",
      },
    ],
  },
  {
    id: "haemolysed",
    ask: "Not haemolysed",
    fails: "haemolysed",
    word: "haemolysed",
    from: [
      { src: SOURCES.lqms54, quote: "haemolysed sample (depending on test requested)" },
      { src: SOURCES.nhls, quote: "Specimen haemolysed" },
    ],
  },
  {
    id: "clotted",
    ask: "Not clotted",
    fails: "clotted",
    word: "clotted",
    from: [
      { src: SOURCES.nhls, quote: "Specimen clotted" },
      {
        src: SOURCES.phleb,
        quote:
          "erroneous test results may be obtained when the blood is not thoroughly mixed with the additive",
      },
    ],
  },
  {
    id: "insufficient",
    ask: "Enough specimen for the tests asked, and the tube filled to its mark",
    fails: "insufficient",
    word: "insufficient volume",
    from: [
      {
        src: SOURCES.lqms54,
        quote:
          "inadequate volume for the quantity of preservative; insufficient quantity for the test requested",
      },
      {
        src: SOURCES.nhls,
        quote:
          "Inadequate volume or overfilling of specimen container; Specimen insufficient for testing",
      },
    ],
  },
  {
    id: "wrong_container",
    ask: "The right tube or container for the test",
    fails: "wrong_container",
    word: "wrong container",
    from: [
      { src: SOURCES.lqms54, quote: "sample collected in wrong tube/container" },
      { src: SOURCES.nhls, quote: "Incorrect specimen container or tube" },
    ],
  },
  {
    id: "too_old",
    ask: "Not too old on arrival",
    fails: "delayed",
    word: "too old",
    from: [
      {
        src: SOURCES.lqms54,
        quote: "prolonged transport time or other poor handling during transport",
      },
      {
        src: SOURCES.nhls,
        quote:
          "Stability of the analyte in the specimen has been exceeded (specimen is too old upon receipt)",
      },
    ],
  },
];

/**
 * Age limits per test, copied from the NHLS Handbook's Table 5 notes (sample, not CSO-signed). Only these four
 * tests carry one; every other test has none set and the technologist judges age against the lab's own SOP.
 */
export const AGE_LIMIT: Record<string, { mins: number; rule: string; src: string }> = {
  cbc: {
    mins: 24 * 60,
    rule: "Sample must reach the laboratory within 24 hrs of collection",
    src: nhlsTable(284),
  },
  bs: {
    mins: 24 * 60,
    rule: "Sample must be tested within 24 hrs after collection",
    src: nhlsTable(301),
  },
  retic: {
    mins: 4 * 60,
    rule: "Sample must reach the laboratory within 4 hrs of collection",
    src: nhlsTable(317),
  },
  ca: {
    mins: 30,
    rule: "Deliver sample on ice to the laboratory within 30 min of collection",
    src: nhlsTable(257),
  },
};

/** Whether a check applies to this test's specimen: haemolysis to blood, clotting to anticoagulated tubes. */
export function applies(c: CheckId, testId: string): boolean {
  const { specimen, tube } = containerOf(testId);
  if (c === "haemolysed") return /blood|serum|plasma/i.test(specimen);
  if (c === "clotted")
    return /EDTA|heparin|citrate|fluoride|oxalate/i.test(tube) && /blood|plasma/i.test(specimen);
  return true;
}

/** The age check, decided by the clock where a published limit exists. */
export function ageCheck(sp: Spec): "pass" | "fail" | "unset" {
  const lim = AGE_LIMIT[sp.test];
  if (!lim) return "unset";
  return sp.waited > lim.mins ? "fail" : "pass";
}

/** "FAMILY, Given" for a label. */
export const labelName = (name: string) => {
  const parts = name.split(" ");
  const family = parts.pop() ?? "";
  return `${family.toUpperCase()}, ${parts.join(" ")}`;
};
/** A person's initials, as a collector signs a label. */
export const initials = (name: string) =>
  name
    .replace(/^(Dr|Nurse|Midwife)\s+/, "")
    .split(" ")
    .map((w) => w[0])
    .join("");
