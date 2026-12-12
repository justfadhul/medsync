/**
 * Sample records for Patients › Inpatients and Outpatients in the pharmacy desk preview. Patients, nurses and
 * notes are invented. Charted doses are held in order per day (given, not given and why, not yet recorded, still
 * to come); each line's regimen and ward times are standard ones the owner asked the prototype to assume are
 * signed (not CSO-signed); supplies are units. Outpatient pill counts carry the word the
 * pharmacist recorded at the window, never a percentage from a signed band. Course lengths are the prescription's.
 */
import type { PlaceId } from "./pharmacy-data";

export type WardId = Extract<PlaceId, "wardA" | "wardB">;
export const WARD_IDS: WardId[] = ["wardA", "wardB"];

export interface InPt {
  id: string;
  name: string;
  no: string;
  sex: "F" | "M";
  age: number;
  ward: WardId;
  bed: string;
  dx: string;
  /** The allergy as recorded on the patient's record, or null when none is recorded. */
  allergy: { what: string; med?: string } | null;
  admitted: string;
  by: string;
}

export const STOCK_WHY = ["No stock on the ward", "No stock at the pharmacy"] as const;
export const NOT_WHY = [
  ...STOCK_WHY,
  "Patient refused",
  "Patient vomited",
  "Patient away from the ward",
  "Nil by mouth",
  "Withheld by the prescriber",
  "Cannula not working",
] as const;
export type NotWhy = (typeof NOT_WHY)[number];

/** One charted dose, without its time: given, not given (and why), due and not recorded, or still to come today. */
export interface Dose {
  day: "y" | "t";
  state: "given" | "not" | "due" | "todo";
  why?: NotWhy;
  by?: string;
}
export interface Supply {
  id: string;
  units: number;
  batch: string;
  at: string;
  by: string;
  recv?: { at: string; by: string };
  round?: string;
}
export interface ChartLine {
  id: string;
  pt: string;
  med: string;
  /** When needed, given from the ward's own stock; otherwise picked for this patient. */
  prn?: boolean;
  started: string;
  by: string;
  doses: Dose[];
  prnLog?: { day: "y" | "t"; by: string; why: string }[];
  /** Units the chart says are needed in the next 12, 24 and 48 hours. */
  need: [number, number, number];
  /** Units to the end of the course, as the chart works it out. */
  rest: number;
  supplies: Supply[];
  givenUnits: number;
  returned: number;
  checked: { by: string; at: string };
}
export interface Note {
  t: string;
  at: string;
  by: string;
}
export interface Round {
  id: string;
  ward: WardId;
  at: string;
  by: string;
  bags: number;
  confirmed?: string;
}

/* ─── Outpatients ───────────────────────────────────────────────────────────────────────────────────── */

export const OP_MEDS: Record<string, { name: string; form: string }> = {
  m1: { name: "Metformin", form: "tablet" },
  m2: { name: "Amlodipine", form: "tablet" },
  m3: { name: "Cotrimoxazole", form: "tablet" },
  m4: { name: "Ferrous sulphate", form: "tablet" },
  m5: { name: "Amoxicillin", form: "capsule" },
  m6: { name: "Nifedipine", form: "tablet" },
  m7: { name: "Ciprofloxacin", form: "tablet" },
};

export interface OutPt {
  id: string;
  name: string;
  no: string;
  sex: "F" | "M";
  age: number;
  clinic: string;
  phone: string;
  conds: string[];
  /** Recorded on the record as stable, for multi-month refills. */
  stable?: boolean;
  /**
   * A diagnosis the hospital treats as sensitive (HIV care, mental health and the like): the diagnosis and the
   * clinic that would name it stay hidden, and showing them asks for a reason that goes in the audit log.
   */
  sensitive?: boolean;
  /** Why the patient gets no SMS; none means they agreed to reminders. */
  noSms?: string;
}
/** Why doses were missed, as the patient said at the window. */
export const MISS_WHY = [
  "Forgot",
  "Transport cost",
  "Side effects",
  "Felt better",
  "Ran out early",
  "Away from home",
  "Could not afford",
] as const;
export type MissWhy = (typeof MISS_WHY)[number];
/** The prescription a refill is given against: who signed it and how many refills it still allows. */
export interface RefillRx {
  by: string;
  at: string;
  /** Refills the prescription still allows; at none, the doctor must approve a new one. */
  left: number;
}
/** A refill order waiting on, or decided by, the doctor. */
export interface RefillOrder {
  via: "SMS" | "Phone" | "At the window" | "Pharmacy";
  at: string;
  dr: string;
  stage: "doctor" | "approved" | "changed";
  decided?: string;
  note?: string;
}
/** How a side effect affects the patient, in their words; not a clinical grade. */
export const FX_HOW = ["Mild, carrying on", "Bothering them", "Stopped the medicine"] as const;
export interface SideFx {
  id: string;
  pt: string;
  med: string;
  what: string;
  how: (typeof FX_HOW)[number];
  at: string;
  by: string;
  via: string;
  state: "open" | "doctor" | "settled";
  note?: string;
}
export const READINGS = ["Taking it well", "Missing some", "Missing many"] as const;
export type Reading = (typeof READINGS)[number] | "Didn't bring them";
export interface Visit {
  date: string;
  units: number;
  /** Units brought back at this visit; null on the first supply or when they did not bring them. */
  back: number | null;
  reading?: Reading;
  /** Days after the last supply ran out that they came, as recorded. */
  late?: number;
  by?: string;
  /** Why doses were missed, as the patient said. */
  why?: MissWhy[];
}
export interface Chronic {
  id: string;
  pt: string;
  med: string;
  visits: Visit[];
  runsOut: string;
  /** Days from today to the run-out date; below zero, it ran out that many days ago. */
  daysLeft: number;
  /** Refilled today: the next run-out date is worked out from the prescription. */
  handed?: boolean;
  prepacked?: boolean;
  reminded?: boolean;
  rx: RefillRx;
  order?: RefillOrder;
  sig: Sig;
}
/** The prescription line as written: a standard regimen, assumed signed for the prototype. */
export interface Sig {
  strength: string;
  dose: string;
  freq: string;
  /** Days each supply covers. */
  days: number;
  /** Refills the prescriber allowed when signing. */
  of?: number;
}
export const GOING = ["Taking as prescribed", "Missed some doses", "Stopped early", "Not started"];
export interface CheckIn {
  date: string;
  how: string;
  /** "Reached", or why the patient was not: a failed call is still recorded. */
  reached?: "Reached" | "No answer" | "Wrong number";
  going: string;
  missed: number;
  se: string[];
  by: string;
}
export interface CourseLine {
  id: string;
  pt: string;
  med: string;
  started: string;
  day: number;
  total: number;
  units: number;
  /** Doses a day, from the prescription. */
  perDay: number;
  sig: Sig;
  /** Doses taken on each day so far, as the patient said; null where nobody asked. */
  taken: (number | null)[];
  checks: CheckIn[];
  due: boolean;
  /** The last day of the course, once it has passed. */
  ended?: string;
}

/** Why a reminder goes out. Messages never name a medicine, a clinic or a diagnosis. */
export const SMS_KIND = [
  "Refill due",
  "Missed refill",
  "Course check-in",
  "Ready to collect",
] as const;
export type SmsKind = (typeof SMS_KIND)[number];
export interface OpSms {
  id: string;
  pt: string;
  kind: SmsKind;
  /** The refills or course it is about, for the pharmacy only: never in the message. */
  about: string[];
  at: string;
  state: "scheduled" | "sent" | "delivered" | "replied" | "failed";
  reply?: "1" | "2";
  failed?: string;
  done?: string;
}
/** A medicine the patient takes that this pharmacy did not hand over, as they told us. */
export interface OtherMed {
  key: string;
  name: string;
  from: string;
  at: string;
  by: string;
}
/**
 * Pairs the interaction check looks for, by medicine id or other-medicine key. Sample entries for the preview:
 * the real list, its wording and what to advise come from a signed interaction source.
 */
export const IX: { a: string; b: string; kind: string; word: string }[] = [
  {
    a: "m2",
    b: "m6",
    kind: "Same class",
    word: "Two calcium-channel blockers on one record: amlodipine and nifedipine",
  },
  {
    a: "m7",
    b: "antacid",
    kind: "Absorption",
    word: "Antacids reduce how much ciprofloxacin is absorbed",
  },
  {
    a: "m7",
    b: "m4",
    kind: "Absorption",
    word: "Iron reduces how much ciprofloxacin is absorbed",
  },
];
export interface IxAck {
  by: string;
  at: string;
  how: string;
}
/** A request to the main store for outpatient stock. */
export interface OpRequest {
  med: string;
  units: number;
  at: string;
  by: string;
}

export interface WardptsState {
  seq: number;
  inpts: InPt[];
  lines: ChartLine[];
  ipNotes: Record<string, Note[]>;
  rounds: Round[];
  outpts: OutPt[];
  chronic: Chronic[];
  courses: CourseLine[];
  opNotes: Record<string, Note[]>;
  sideFx: SideFx[];
  opSms: OpSms[];
  otherMeds: Record<string, OtherMed[]>;
  /** Interaction flags reviewed, by patient and pair. */
  ixAck: Record<string, IxAck>;
  opRequests: OpRequest[];
  /** Units of each outpatient medicine at the Dispensary. */
  opStock: Record<string, number>;
}

const g = (day: "y" | "t", by: string): Dose => ({ day, state: "given", by });
const not = (day: "y" | "t", why: NotWhy, by: string): Dose => ({ day, state: "not", why, by });
const todo: Dose = { day: "t", state: "todo" };
const due: Dose = { day: "t", state: "due" };
const recv = (at: string, by: string) => ({ at, by });
const PH = "Joan Atim";
const NA = "Nurse Akello";
const NS = "Nurse Ssempa";
const NO = "Nurse Okot";

export const WP_SEED: WardptsState = {
  seq: 100,
  inpts: [
    {
      id: "ip1",
      name: "Sarah Nakato",
      no: "SH-0211",
      sex: "F",
      age: 34,
      ward: "wardA",
      bed: "Bed 2",
      dx: "Severe malaria",
      allergy: null,
      admitted: "Wed 9 Dec",
      by: "Dr Mukasa, Medical",
    },
    {
      id: "ip2",
      name: "Joseph Wasswa",
      no: "SH-0214",
      sex: "M",
      age: 52,
      ward: "wardA",
      bed: "Bed 5",
      dx: "Upper gastrointestinal bleed",
      allergy: null,
      admitted: "Thu 10 Dec",
      by: "Dr Mukasa, Medical",
    },
    {
      id: "ip3",
      name: "Ruth Kyomuhendo",
      no: "SH-0219",
      sex: "F",
      age: 61,
      ward: "wardA",
      bed: "Bed 9",
      dx: "Pneumonia",
      allergy: { what: "Gentamicin (rash, 2023)", med: "d" },
      admitted: "Tue 8 Dec",
      by: "Dr Nabirye, Medical",
    },
    {
      id: "ip4",
      name: "Daniel Opio",
      no: "SH-0223",
      sex: "M",
      age: 28,
      ward: "wardA",
      bed: "Bed 11",
      dx: "Cellulitis of the left leg",
      allergy: null,
      admitted: "Wed 9 Dec",
      by: "Dr Nabirye, Medical",
    },
    {
      id: "ip5",
      name: "Agnes Atuhaire",
      no: "SH-0230",
      sex: "F",
      age: 45,
      ward: "wardB",
      bed: "Bed 1",
      dx: "Day 1 after laparotomy",
      allergy: { what: "Penicillin (swelling, 2019)" },
      admitted: "Thu 10 Dec",
      by: "Dr Kiggundu, Surgical",
    },
    {
      id: "ip6",
      name: "Henry Mugabi",
      no: "SH-0233",
      sex: "M",
      age: 39,
      ward: "wardB",
      bed: "Bed 4",
      dx: "Open fracture of the right tibia",
      allergy: null,
      admitted: "Wed 9 Dec",
      by: "Dr Kiggundu, Surgical",
    },
    {
      id: "ip7",
      name: "Prossy Nalwoga",
      no: "SH-0236",
      sex: "F",
      age: 23,
      ward: "wardB",
      bed: "Bed 6",
      dx: "Day 2 after appendicectomy",
      allergy: null,
      admitted: "Wed 9 Dec",
      by: "Dr Kiggundu, Surgical",
    },
    {
      id: "ip8",
      name: "Grace Nambi",
      no: "SH-0241",
      sex: "F",
      age: 41,
      ward: "wardA",
      bed: "Bed 12",
      dx: "Pyelonephritis",
      allergy: null,
      admitted: "Thu 10 Dec",
      by: "Dr Nabirye, Medical",
    },
    {
      id: "ip9",
      name: "Moses Kato",
      no: "SH-0244",
      sex: "M",
      age: 57,
      ward: "wardA",
      bed: "Bed 14",
      dx: "Sepsis, source being looked for",
      allergy: null,
      admitted: "Thu 10 Dec",
      by: "Dr Nabirye, Medical",
    },
    {
      id: "ip10",
      name: "Esther Auma",
      no: "SH-0247",
      sex: "F",
      age: 29,
      ward: "wardA",
      bed: "Bed 15",
      dx: "Pelvic inflammatory disease",
      allergy: null,
      admitted: "Thu 10 Dec",
      by: "Dr Nabirye, Medical",
    },
    {
      id: "ip11",
      name: "Peter Ssali",
      no: "SH-0108",
      sex: "M",
      age: 48,
      ward: "wardA",
      bed: "Bed 16",
      dx: "Sepsis from a pressure sore, paraplegia",
      allergy: null,
      admitted: "Fri 6 Nov",
      by: "Dr Mukasa, Medical",
    },
  ],
  lines: [
    {
      id: "L1",
      pt: "ip1",
      med: "a",
      started: "Wed 9 Dec",
      by: "Dr Mukasa",
      doses: [g("y", NA), g("y", NO), g("t", NO), todo],
      need: [4, 8, 8],
      rest: 8,
      supplies: [
        {
          id: "S1",
          units: 24,
          batch: "A-2201",
          at: "Wed 9 Dec",
          by: PH,
          recv: recv("Wed 9 Dec", NA),
        },
      ],
      givenUnits: 12,
      returned: 0,
      checked: { by: PH, at: "Wed 9 Dec" },
    },
    {
      id: "L2",
      pt: "ip1",
      med: "f",
      started: "Wed 9 Dec",
      by: "Dr Mukasa",
      doses: [
        g("y", NA),
        g("y", NO),
        not("y", "No stock at the pharmacy", NO),
        not("t", "No stock at the pharmacy", NO),
        due,
        todo,
      ],
      need: [2, 3, 6],
      rest: 6,
      supplies: [
        {
          id: "S2",
          units: 2,
          batch: "F-7781",
          at: "Wed 9 Dec",
          by: PH,
          recv: recv("Wed 9 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Wed 9 Dec" },
    },
    {
      id: "L3",
      pt: "ip1",
      med: "c",
      prn: true,
      started: "Wed 9 Dec",
      by: "Dr Mukasa",
      doses: [],
      prnLog: [{ day: "y", by: NO, why: "Fever recorded" }],
      need: [1, 1, 2],
      rest: 0,
      supplies: [],
      givenUnits: 1,
      returned: 0,
      checked: { by: PH, at: "Wed 9 Dec" },
    },
    {
      id: "L4",
      pt: "ip2",
      med: "b",
      started: "Thu 10 Dec",
      by: "Dr Mukasa",
      doses: [g("y", NA), g("y", NO), not("t", "No stock on the ward", NO), todo],
      need: [1, 2, 4],
      rest: 10,
      supplies: [],
      givenUnits: 0,
      returned: 0,
      checked: { by: "Ivan Kizza", at: "Thu 10 Dec" },
    },
    {
      id: "L5",
      pt: "ip2",
      med: "y",
      prn: true,
      started: "Thu 10 Dec",
      by: "Dr Mukasa",
      doses: [],
      prnLog: [{ day: "t", by: NO, why: "Pain recorded" }],
      need: [1, 2, 3],
      rest: 0,
      supplies: [],
      givenUnits: 1,
      returned: 0,
      checked: { by: "Ivan Kizza", at: "Thu 10 Dec" },
    },
    {
      id: "L6",
      pt: "ip3",
      med: "d",
      started: "Tue 8 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), todo],
      need: [1, 1, 2],
      rest: 3,
      supplies: [
        {
          id: "S3",
          units: 1,
          batch: "D-3310",
          at: "Tue 8 Dec",
          by: PH,
          recv: recv("Tue 8 Dec", NA),
        },
      ],
      givenUnits: 1,
      returned: 0,
      checked: { by: PH, at: "Tue 8 Dec" },
    },
    {
      id: "L7",
      pt: "ip3",
      med: "c",
      started: "Tue 8 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), g("y", NO), g("y", NO), g("t", NO), due, todo],
      need: [2, 3, 6],
      rest: 6,
      supplies: [
        {
          id: "S4",
          units: 6,
          batch: "C-0450",
          at: "Tue 8 Dec",
          by: PH,
          recv: recv("Tue 8 Dec", NA),
        },
      ],
      givenUnits: 3,
      returned: 0,
      checked: { by: PH, at: "Tue 8 Dec" },
    },
    {
      id: "L8",
      pt: "ip3",
      med: "e",
      started: "Tue 8 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), g("t", NO)],
      need: [0, 1, 2],
      rest: 10,
      supplies: [
        {
          id: "S5",
          units: 14,
          batch: "E-0912",
          at: "Tue 8 Dec",
          by: PH,
          recv: recv("Tue 8 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Tue 8 Dec" },
    },
    {
      id: "L9",
      pt: "ip4",
      med: "d",
      started: "Wed 9 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), not("t", "Patient away from the ward", NO)],
      need: [1, 1, 2],
      rest: 3,
      supplies: [
        {
          id: "S6",
          units: 2,
          batch: "D-3310",
          at: "Wed 9 Dec",
          by: PH,
          recv: recv("Wed 9 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: "Ivan Kizza", at: "Wed 9 Dec" },
    },
    {
      id: "L10",
      pt: "ip5",
      med: "d",
      started: "Thu 10 Dec",
      by: "Dr Kiggundu",
      doses: [g("y", NS), g("t", NS)],
      need: [1, 1, 2],
      rest: 3,
      supplies: [
        {
          id: "S7",
          units: 2,
          batch: "D-3310",
          at: "Thu 10 Dec",
          by: PH,
          recv: recv("Thu 10 Dec", NS),
        },
        { id: "S8", units: 3, batch: "D-3310", at: "Today 09:55", by: "Ivan Kizza" },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Thu 10 Dec" },
    },
    {
      id: "L11",
      pt: "ip5",
      med: "c",
      started: "Thu 10 Dec",
      by: "Dr Kiggundu",
      doses: [g("y", NS), g("y", NS), g("y", NS), g("t", NS), g("t", NS), todo],
      need: [2, 3, 6],
      rest: 6,
      supplies: [
        {
          id: "S9",
          units: 8,
          batch: "C-0450",
          at: "Thu 10 Dec",
          by: PH,
          recv: recv("Thu 10 Dec", NS),
        },
      ],
      givenUnits: 3,
      returned: 0,
      checked: { by: PH, at: "Thu 10 Dec" },
    },
    {
      id: "L12",
      pt: "ip5",
      med: "x",
      prn: true,
      started: "Thu 10 Dec",
      by: "Dr Kiggundu",
      doses: [],
      prnLog: [
        { day: "y", by: NS, why: "Pain recorded" },
        { day: "t", by: NS, why: "Pain recorded" },
      ],
      need: [1, 1, 2],
      rest: 0,
      supplies: [],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Thu 10 Dec" },
    },
    {
      id: "L13",
      pt: "ip6",
      med: "d",
      started: "Wed 9 Dec",
      by: "Dr Kiggundu",
      doses: [g("y", NS), not("t", "No stock on the ward", NS)],
      need: [1, 1, 2],
      rest: 4,
      supplies: [
        {
          id: "S10",
          units: 2,
          batch: "D-3310",
          at: "Wed 9 Dec",
          by: PH,
          recv: recv("Wed 9 Dec", NS),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: "Ivan Kizza", at: "Wed 9 Dec" },
    },
    {
      id: "L14",
      pt: "ip6",
      med: "e",
      started: "Thu 10 Dec",
      by: "Dr Kiggundu",
      doses: [g("t", NS)],
      need: [0, 1, 2],
      rest: 12,
      supplies: [
        {
          id: "S11",
          units: 14,
          batch: "E-0912",
          at: "Thu 10 Dec",
          by: PH,
          recv: recv("Thu 10 Dec", NS),
        },
      ],
      givenUnits: 1,
      returned: 0,
      checked: { by: "Ivan Kizza", at: "Thu 10 Dec" },
    },
    {
      id: "L15",
      pt: "ip7",
      med: "b",
      started: "Wed 9 Dec",
      by: "Dr Kiggundu",
      doses: [g("y", NS), g("t", NS)],
      need: [1, 1, 2],
      rest: 4,
      supplies: [
        {
          id: "S12",
          units: 7,
          batch: "B-1107",
          at: "Wed 9 Dec",
          by: PH,
          recv: recv("Wed 9 Dec", NS),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Wed 9 Dec" },
    },
    {
      id: "L16",
      pt: "ip7",
      med: "c",
      prn: true,
      started: "Wed 9 Dec",
      by: "Dr Kiggundu",
      doses: [],
      prnLog: [{ day: "y", by: NS, why: "Pain recorded" }],
      need: [1, 1, 2],
      rest: 0,
      supplies: [],
      givenUnits: 1,
      returned: 0,
      checked: { by: PH, at: "Wed 9 Dec" },
    },
    {
      id: "L17",
      pt: "ip8",
      med: "d",
      started: "Thu 10 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), g("t", NO)],
      need: [1, 1, 2],
      rest: 3,
      supplies: [
        {
          id: "S40",
          units: 2,
          batch: "D-3310",
          at: "Thu 10 Dec",
          by: PH,
          recv: recv("Thu 10 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Thu 10 Dec" },
    },
    {
      id: "L18",
      pt: "ip9",
      med: "d",
      started: "Thu 10 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), g("t", NO)],
      need: [1, 1, 2],
      rest: 3,
      supplies: [
        {
          id: "S41",
          units: 2,
          batch: "D-3310",
          at: "Thu 10 Dec",
          by: PH,
          recv: recv("Thu 10 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Thu 10 Dec" },
    },
    {
      id: "L19",
      pt: "ip10",
      med: "d",
      started: "Thu 10 Dec",
      by: "Dr Nabirye",
      doses: [g("y", NA), g("t", NO)],
      need: [1, 1, 2],
      rest: 3,
      supplies: [
        {
          id: "S42",
          units: 2,
          batch: "D-3310",
          at: "Thu 10 Dec",
          by: PH,
          recv: recv("Thu 10 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Thu 10 Dec" },
    },
    {
      id: "L20",
      pt: "ip11",
      med: "c",
      started: "Sun 15 Nov",
      by: "Dr Mukasa",
      doses: [g("y", NA), g("y", NO), g("y", NO), g("t", NO), g("t", NA), todo],
      need: [2, 3, 6],
      rest: 0,
      supplies: [
        {
          id: "S43",
          units: 12,
          batch: "LS-43",
          at: "Tue 8 Dec",
          by: PH,
          recv: recv("Tue 8 Dec", NA),
        },
      ],
      givenUnits: 5,
      returned: 0,
      checked: { by: PH, at: "Sun 15 Nov" },
    },
    {
      id: "L21",
      pt: "ip11",
      med: "b",
      started: "Mon 23 Nov",
      by: "Dr Nabirye",
      doses: [g("y", NA), g("y", NO), g("t", NA), todo],
      need: [1, 2, 4],
      rest: 0,
      supplies: [
        {
          id: "S44",
          units: 10,
          batch: "LS-44",
          at: "Tue 8 Dec",
          by: PH,
          recv: recv("Tue 8 Dec", NA),
        },
      ],
      givenUnits: 3,
      returned: 0,
      checked: { by: PH, at: "Mon 23 Nov" },
    },
    {
      id: "L22",
      pt: "ip11",
      med: "e",
      started: "Tue 17 Nov",
      by: "Dr Mukasa",
      doses: [g("y", NA), g("t", NA)],
      need: [1, 1, 2],
      rest: 0,
      supplies: [
        {
          id: "S45",
          units: 14,
          batch: "LS-45",
          at: "Tue 8 Dec",
          by: PH,
          recv: recv("Tue 8 Dec", NA),
        },
      ],
      givenUnits: 2,
      returned: 0,
      checked: { by: PH, at: "Tue 17 Nov" },
    },
  ],
  ipNotes: {
    ip3: [
      {
        t: "Spoke to the prescriber about the recorded gentamicin allergy",
        at: "Today 08:20",
        by: PH,
      },
    ],
  },
  rounds: [
    {
      id: "R1",
      ward: "wardA",
      at: "Thu 10 Dec",
      by: "Ivan Kizza",
      bags: 4,
      confirmed: "Thu 10 Dec",
    },
  ],
  outpts: [
    {
      id: "o1",
      name: "Samuel Kato",
      no: "SH-0412",
      sex: "M",
      age: 58,
      clinic: "Chronic care clinic",
      phone: "0772 ··· 141",
      conds: ["Type 2 diabetes", "Hypertension"],
      stable: true,
    },
    {
      id: "o2",
      name: "Betty Nankya",
      no: "SH-0418",
      sex: "F",
      age: 46,
      clinic: "Chronic care clinic",
      phone: "0701 ··· 242",
      conds: ["Hypertension"],
    },
    {
      id: "o3",
      name: "Mary Achan",
      no: "SH-0421",
      sex: "F",
      age: 34,
      clinic: "ART clinic",
      phone: "0752 ··· 343",
      conds: ["HIV care: prophylaxis"],
      sensitive: true,
      stable: true,
    },
    {
      id: "o4",
      name: "Isaac Ssali",
      no: "SH-0425",
      sex: "M",
      age: 29,
      clinic: "Outpatients",
      phone: "0789 ··· 444",
      conds: ["Community-acquired pneumonia"],
    },
    {
      id: "o5",
      name: "Lydia Auma",
      no: "SH-0427",
      sex: "F",
      age: 23,
      clinic: "Outpatients",
      phone: "0774 ··· 545",
      conds: ["Urinary tract infection"],
    },
    {
      id: "o6",
      name: "Christine Namara",
      no: "SH-0430",
      sex: "F",
      age: 27,
      clinic: "Antenatal clinic",
      phone: "0706 ··· 646",
      conds: ["Antenatal care"],
    },
    {
      id: "o7",
      name: "Patrick Tumwine",
      no: "SH-0433",
      sex: "M",
      age: 63,
      clinic: "Chronic care clinic",
      phone: "0757 ··· 747",
      noSms: "Asked not to get SMS: shares the phone",
      conds: ["Type 2 diabetes"],
    },
    {
      id: "o8",
      name: "Juliet Babirye",
      no: "SH-0436",
      sex: "F",
      age: 51,
      clinic: "Chronic care clinic",
      phone: "0782 ··· 848",
      conds: ["Hypertension", "Type 2 diabetes"],
    },
  ],
  chronic: [
    {
      id: "q1",
      pt: "o1",
      med: "m1",
      visits: [
        { date: "2 Sep", units: 180, back: null },
        { date: "1 Dec", units: 180, back: 4, reading: "Taking it well", late: 0, by: PH },
      ],
      runsOut: "28 Feb",
      daysLeft: 79,
      sig: { strength: "500 mg", dose: "1 tablet", freq: "twice a day", days: 90, of: 3 },
      rx: { by: "Dr Mukasa", at: "1 Dec", left: 2 },
    },
    {
      id: "q2",
      pt: "o1",
      med: "m2",
      visits: [
        { date: "2 Sep", units: 90, back: null },
        { date: "1 Dec", units: 90, back: 1, reading: "Taking it well", late: 0, by: PH },
      ],
      runsOut: "28 Feb",
      daysLeft: 79,
      sig: { strength: "5 mg", dose: "1 tablet", freq: "once a day", days: 90, of: 3 },
      rx: { by: "Dr Mukasa", at: "1 Dec", left: 2 },
    },
    {
      id: "q3",
      pt: "o2",
      med: "m2",
      visits: [
        { date: "12 Aug", units: 60, back: null },
        {
          date: "11 Sep",
          units: 60,
          back: 6,
          reading: "Taking it well",
          late: 0,
          by: "Ivan Kizza",
        },
        {
          date: "13 Oct",
          units: 60,
          back: 18,
          reading: "Missing some",
          late: 2,
          by: PH,
          why: ["Transport cost"],
        },
        {
          date: "10 Nov",
          units: 60,
          back: 26,
          reading: "Missing many",
          late: 0,
          by: PH,
          why: ["Forgot", "Transport cost"],
        },
      ],
      runsOut: "9 Dec",
      daysLeft: -2,
      sig: { strength: "5 mg", dose: "2 tablets", freq: "once a day", days: 30, of: 3 },
      rx: { by: "Dr Mukasa", at: "12 Aug", left: 0 },
      order: { via: "SMS", at: "Thu 10 Dec", dr: "Dr Mukasa", stage: "doctor" },
    },
    {
      id: "q4",
      pt: "o3",
      med: "m3",
      visits: [
        { date: "7 Apr", units: 180, back: null },
        {
          date: "6 Jul",
          units: 180,
          back: 4,
          reading: "Taking it well",
          late: 0,
          by: "Ivan Kizza",
        },
        { date: "5 Oct", units: 180, back: 2, reading: "Taking it well", late: 0, by: PH },
      ],
      runsOut: "3 Jan",
      daysLeft: 23,
      sig: { strength: "480 mg", dose: "2 tablets", freq: "once a day", days: 90, of: 2 },
      rx: { by: "Dr Okello", at: "5 Oct", left: 1 },
    },
    {
      id: "q5",
      pt: "o6",
      med: "m4",
      visits: [
        { date: "11 Oct", units: 30, back: null },
        {
          date: "11 Nov",
          units: 30,
          back: 9,
          reading: "Missing some",
          late: 1,
          by: PH,
          why: ["Side effects"],
        },
      ],
      runsOut: "11 Dec",
      daysLeft: 0,
      sig: { strength: "200 mg", dose: "1 tablet", freq: "once a day", days: 30, of: 1 },
      rx: { by: "Dr Nabirye", at: "11 Nov", left: 0 },
      order: {
        via: "Pharmacy",
        at: "Thu 10 Dec",
        dr: "Dr Nabirye",
        stage: "approved",
        decided: "Today 09:15",
      },
    },
    {
      id: "q6",
      pt: "o7",
      med: "m1",
      visits: [
        { date: "16 Sep", units: 120, back: null },
        { date: "15 Oct", units: 120, back: 0, reading: "Taking it well", late: 0, by: PH },
        {
          date: "14 Nov",
          units: 120,
          back: 4,
          reading: "Taking it well",
          late: 0,
          by: "Ivan Kizza",
        },
      ],
      runsOut: "14 Dec",
      daysLeft: 3,
      sig: { strength: "500 mg", dose: "2 tablets", freq: "twice a day", days: 30, of: 2 },
      rx: { by: "Dr Mukasa", at: "15 Oct", left: 1 },
    },
    {
      id: "q7",
      pt: "o8",
      med: "m2",
      visits: [
        { date: "18 Sep", units: 30, back: null },
        { date: "18 Oct", units: 30, back: 3, reading: "Taking it well", late: 0, by: PH },
        { date: "16 Nov", units: 30, back: null, reading: "Didn't bring them", late: 0, by: PH },
      ],
      runsOut: "16 Dec",
      daysLeft: 5,
      sig: { strength: "5 mg", dose: "1 tablet", freq: "once a day", days: 30, of: 2 },
      rx: { by: "Dr Mukasa", at: "18 Oct", left: 1 },
    },
    {
      id: "q8",
      pt: "o8",
      med: "m6",
      visits: [
        { date: "18 Sep", units: 60, back: null },
        {
          date: "18 Oct",
          units: 60,
          back: 10,
          reading: "Missing some",
          late: 0,
          by: PH,
          why: ["Forgot"],
        },
        {
          date: "16 Nov",
          units: 60,
          back: 12,
          reading: "Missing some",
          late: 0,
          by: PH,
          why: ["Side effects"],
        },
      ],
      runsOut: "16 Dec",
      daysLeft: 5,
      sig: {
        strength: "20 mg modified-release",
        dose: "1 tablet",
        freq: "twice a day",
        days: 30,
        of: 2,
      },
      rx: { by: "Dr Mukasa", at: "18 Oct", left: 1 },
      order: {
        via: "At the window",
        at: "16 Nov",
        dr: "Dr Mukasa",
        stage: "changed",
        decided: "Wed 9 Dec",
        note: "Review at the clinic before the next refill",
      },
    },
  ],
  courses: [
    {
      id: "k1",
      pt: "o4",
      med: "m5",
      started: "Wed 9 Dec",
      day: 3,
      total: 5,
      units: 15,
      sig: { strength: "500 mg", dose: "1 capsule", freq: "three times a day", days: 5 },
      perDay: 3,
      taken: [3, 3],
      checks: [
        {
          date: "Thu 10 Dec",
          how: "SMS reply",
          going: "Taking as prescribed",
          missed: 0,
          se: [],
          by: PH,
        },
      ],
      due: false,
    },
    {
      id: "k2",
      pt: "o5",
      med: "m7",
      started: "Mon 7 Dec",
      day: 5,
      total: 7,
      units: 14,
      sig: { strength: "500 mg", dose: "1 tablet", freq: "twice a day", days: 7 },
      perDay: 2,
      taken: [1, 1, null, null],
      checks: [
        {
          date: "Tue 8 Dec",
          how: "Call",
          going: "Missed some doses",
          missed: 2,
          se: ["Nausea"],
          by: "Ivan Kizza",
        },
      ],
      due: true,
    },
    {
      id: "k3",
      pt: "o7",
      med: "m5",
      started: "Tue 1 Dec",
      day: 7,
      total: 7,
      units: 21,
      sig: { strength: "500 mg", dose: "1 capsule", freq: "three times a day", days: 7 },
      perDay: 3,
      taken: [3, 3, 3, 3, 2, 3, 3],
      checks: [
        {
          date: "Thu 3 Dec",
          how: "Call",
          going: "Taking as prescribed",
          missed: 0,
          se: [],
          by: PH,
        },
        {
          date: "Mon 7 Dec",
          how: "At a visit",
          going: "Taking as prescribed",
          missed: 0,
          se: ["Diarrhoea"],
          by: PH,
        },
      ],
      due: false,
      ended: "Mon 7 Dec",
    },
  ],
  opNotes: {
    o2: [
      { t: "Counselled on adherence", at: "10 Nov", by: PH },
      { t: "Says the cost of transport makes her late", at: "10 Nov", by: PH },
    ],
    o8: [{ t: "Treatment supporter named: her daughter", at: "16 Nov", by: PH }],
  },
  opSms: [
    {
      id: "s1",
      pt: "o2",
      kind: "Missed refill",
      about: ["q3"],
      at: "Today 08:00",
      state: "delivered",
    },
    {
      id: "s2",
      pt: "o6",
      kind: "Refill due",
      about: ["q5"],
      at: "Today 08:00",
      state: "replied",
      reply: "1",
    },
    {
      id: "s3",
      pt: "o8",
      kind: "Refill due",
      about: ["q7", "q8"],
      at: "Today 14:00",
      state: "scheduled",
    },
    {
      id: "s4",
      pt: "o5",
      kind: "Course check-in",
      about: ["k2"],
      at: "Today 09:00",
      state: "failed",
      failed: "Number not reachable",
    },
    {
      id: "s5",
      pt: "o3",
      kind: "Refill due",
      about: ["q4"],
      at: "31 Dec 08:00",
      state: "scheduled",
    },
    {
      id: "s6",
      pt: "o1",
      kind: "Refill due",
      about: ["q1", "q2"],
      at: "28 Nov 08:00",
      state: "replied",
      reply: "2",
    },
  ],
  otherMeds: {
    o5: [
      {
        key: "antacid",
        name: "Antacid tablets",
        from: "Bought at a drug shop",
        at: "Tue 8 Dec",
        by: "Ivan Kizza",
      },
    ],
    o8: [
      {
        key: "paracetamol",
        name: "Paracetamol, when needed",
        from: "At home",
        at: "16 Nov",
        by: PH,
      },
    ],
  },
  ixAck: {},
  opRequests: [],
  sideFx: [
    {
      id: "fx1",
      pt: "o8",
      med: "m6",
      what: "Swollen ankles",
      how: "Bothering them",
      at: "16 Nov",
      by: PH,
      via: "At the window",
      state: "doctor",
      note: "Told Dr Mukasa",
    },
    {
      id: "fx2",
      pt: "o6",
      med: "m4",
      what: "Constipation",
      how: "Mild, carrying on",
      at: "11 Nov",
      by: PH,
      via: "At the window",
      state: "open",
    },
    {
      id: "fx3",
      pt: "o7",
      med: "m1",
      what: "Stomach upset",
      how: "Mild, carrying on",
      at: "15 Oct",
      by: PH,
      via: "At the window",
      state: "settled",
      note: "Gone by the next refill",
    },
  ],
  opStock: { m1: 480, m2: 300, m3: 1200, m4: 0, m5: 200, m6: 90, m7: 60 },
};

/**
 * Each chart line's regimen as the prescriber wrote it, with the ward's administration times. Standard regimens
 * the owner asked the prototype to assume are signed (not CSO-signed). "Until review" where the prescription
 * gives no end; no maximum is given for when-needed lines, the real chart takes it from the signed record.
 */
export interface LineRegimen {
  route: string;
  strength: string;
  dose: string;
  often: string;
  /** Ward administration times, 24-hour; empty for when-needed lines. */
  times: string[];
  long: string;
}
const PARA = { route: "PO", strength: "120 mg/5 mL syrup", dose: "15 mg/kg" };
const GENT = { route: "IV", strength: "40 mg/mL, 2 mL vial", dose: "5 mg/kg", often: "OD" };
const VITB = { route: "PO", strength: "tablet", dose: "1 tablet", often: "OD", times: ["08:00"] };
export const LINE_REGIMEN: Record<string, LineRegimen> = {
  L1: {
    route: "PO",
    strength: "20/120 mg tablet",
    dose: "4 tablets",
    often: "BD",
    times: ["08:00", "20:00"],
    long: "3 days",
  },
  L2: {
    route: "IV",
    strength: "0.9%, 1 L bag",
    dose: "1 L",
    often: "8-hourly",
    times: ["02:00", "10:00", "18:00"],
    long: "Until review",
  },
  L3: { ...PARA, often: "PRN", times: [], long: "Until review" },
  L4: {
    route: "PO",
    strength: "20 mg capsule",
    dose: "20 mg",
    often: "BD",
    times: ["08:00", "20:00"],
    long: "Until review",
  },
  L5: {
    route: "IM",
    strength: "50 mg/mL ampoule",
    dose: "50 mg",
    often: "4-hourly PRN",
    times: [],
    long: "Until review",
  },
  L6: { ...GENT, times: ["12:00"], long: "Until review" },
  L7: { ...PARA, often: "8-hourly", times: ["02:00", "10:00", "18:00"], long: "Until review" },
  L8: { ...VITB, long: "Until review" },
  L9: { ...GENT, times: ["08:00"], long: "Until review" },
  L10: { ...GENT, times: ["08:00"], long: "Until review" },
  L11: { ...PARA, often: "8-hourly", times: ["02:00", "10:00", "18:00"], long: "Until review" },
  L12: {
    route: "IV",
    strength: "10 mg/mL ampoule",
    dose: "5 mg",
    often: "4-hourly PRN",
    times: [],
    long: "Until review",
  },
  L13: { ...GENT, times: ["08:00"], long: "Until review" },
  L14: { ...VITB, long: "Until review" },
  L15: {
    route: "PO",
    strength: "20 mg capsule",
    dose: "20 mg",
    often: "OD",
    times: ["08:00"],
    long: "Until review",
  },
  L16: { ...PARA, often: "PRN", times: [], long: "Until review" },
  L17: { ...GENT, times: ["08:00"], long: "Until review" },
  L18: { ...GENT, times: ["08:00"], long: "Until review" },
  L19: { ...GENT, times: ["08:00"], long: "Until review" },
  L20: { ...PARA, often: "8-hourly", times: ["02:00", "10:00", "18:00"], long: "Until review" },
  L21: {
    route: "PO",
    strength: "20 mg capsule",
    dose: "20 mg",
    often: "BD",
    times: ["08:00", "20:00"],
    long: "Until review",
  },
  L22: { ...VITB, long: "Until review" },
};

/**
 * A long-stay patient's prescriptions over the whole admission, so the chart can show a week or a month: each
 * chain is one treatment, with each order in it from the day it started to the day it ended and why (a switch, a
 * dose change, a stop or a finished course). Day 1 is Fri 6 Nov, the day of admission; day 36 is today, Fri 11 Dec.
 * The last two days come from the chart lines above. Missed doses on earlier days are invented and disclosed.
 */
export interface LongOrder {
  key: string;
  med: string;
  r: LineRegimen;
  from: number;
  /** The last day the order ran; none while it still runs. */
  to?: number;
  end?: "Switched" | "Dose changed" | "Stopped" | "Course complete";
  why?: string;
  by: string;
  /** The chart line that carries it now, while it runs. */
  line?: string;
  prn?: boolean;
  /** Earlier days with a dose not given, and why. */
  misses?: Record<number, NotWhy>;
  /** Earlier days a when-needed medicine was given, and how many times. */
  prnDays?: Record<number, number>;
}
export const LONG_STAY: Record<string, { admitted: number; chains: LongOrder[][] }> = {
  ip11: {
    admitted: 1,
    chains: [
      [
        {
          key: "ls-fluids",
          med: "f",
          r: {
            route: "IV",
            strength: "0.9%, 1 L bag",
            dose: "1 L",
            often: "8-hourly",
            times: ["02:00", "10:00", "18:00"],
            long: "Until review",
          },
          from: 1,
          to: 3,
          end: "Stopped",
          why: "Drinking well",
          by: "Dr Mukasa",
        },
      ],
      [
        {
          key: "ls-gent",
          med: "d",
          r: { ...GENT, times: ["08:00"], long: "7 days" },
          from: 1,
          to: 7,
          end: "Course complete",
          by: "Dr Mukasa",
          misses: { 4: "Cannula not working" },
        },
      ],
      [
        {
          key: "ls-morph",
          med: "x",
          r: {
            route: "IV",
            strength: "10 mg/mL ampoule",
            dose: "5 mg",
            often: "4-hourly PRN",
            times: [],
            long: "Until review",
          },
          from: 1,
          to: 9,
          end: "Switched",
          why: "Pain controlled by mouth",
          by: "Dr Mukasa",
          prn: true,
          prnDays: { 1: 3, 2: 4, 3: 3, 4: 2, 5: 2, 6: 2, 7: 1, 8: 1, 9: 1 },
        },
        {
          key: "ls-para",
          med: "c",
          r: {
            ...PARA,
            often: "8-hourly",
            times: ["02:00", "10:00", "18:00"],
            long: "Until review",
          },
          from: 10,
          by: "Dr Mukasa",
          line: "L20",
          misses: { 21: "Patient refused", 29: "No stock on the ward" },
        },
      ],
      [
        {
          key: "ls-ppi1",
          med: "b",
          r: {
            route: "PO",
            strength: "20 mg capsule",
            dose: "20 mg",
            often: "OD",
            times: ["08:00"],
            long: "Until review",
          },
          from: 2,
          to: 17,
          end: "Dose changed",
          why: "Dyspepsia on 20 mg once a day",
          by: "Dr Nabirye",
          misses: { 9: "No stock at the pharmacy" },
        },
        {
          key: "ls-ppi2",
          med: "b",
          r: {
            route: "PO",
            strength: "20 mg capsule",
            dose: "20 mg",
            often: "BD",
            times: ["08:00", "20:00"],
            long: "Until review",
          },
          from: 18,
          by: "Dr Nabirye",
          line: "L21",
        },
      ],
      [
        {
          key: "ls-vitb",
          med: "e",
          r: { ...VITB, long: "Until review" },
          from: 12,
          by: "Dr Mukasa",
          line: "L22",
          misses: { 25: "Patient vomited" },
        },
      ],
    ],
  },
};
