/**
 * Demo data for the pharmacy desk preview. People, patients, wards, the hospital, suppliers, batches and money are
 * invented but read as real; medicines are real generic names with no strength; quantities are in "units". No dose,
 * strength, range or threshold
 * appears anywhere: where the real workspace shows one, the preview leaves it out. The shape follows the real
 * workspace (`lib/pharmacy/ia.ts`): six sections and Set-up.
 */

import type { MedInfo } from "./pharmacy-med-info";
import type { SetupState } from "./pharmacy-setup-seed";

export type Page =
  | "today"
  | "dispense"
  | "inpatients"
  | "outpatients"
  | "immunisation"
  | "reminders"
  | "medicines"
  | "store"
  | "cd"
  | "handover"
  | "cases"
  | "records"
  | "team"
  | "setup";

export type Role = "pharmacist" | "storekeeper" | "incharge";
export const ROLE_WORD: Record<Role, string> = {
  pharmacist: "Pharmacist on duty",
  storekeeper: "Store",
  incharge: "In-charge",
};
export const ROLE_NAME: Record<Role, string> = {
  pharmacist: "Joan Atim",
  storekeeper: "Agnes Namuli",
  incharge: "Edward Byaruhanga",
};

export const HOSPITAL = "Lubiri Regional Referral Hospital";
export const NOW = { day: "Friday 11 December", time: "10:40" };

/** Staff on the duty roster now, with the witness role each holds. */
export const STAFF = [
  { name: "Joan Atim", role: "Pharmacist", shift: "until 17:00" },
  { name: "Ivan Kizza", role: "Pharmacist", shift: "until 17:00" },
  { name: "Ronald Ouma", role: "Technician", shift: "until 17:00" },
  { name: "Agnes Namuli", role: "Store keeper", shift: "until 17:00" },
  { name: "Edward Byaruhanga", role: "In-charge", shift: "on call, 24 h" },
  { name: "Harriet Achieng", role: "Nurse in-charge", shift: "until 17:00" },
] as const;

export interface Pt {
  name: string;
  no: string;
  who: string;
}
export const PTS: Record<string, Pt> = {
  p1: { name: "Grace Namutebi", no: "SH-0101", who: "Adult" },
  p2: { name: "Robert Ssekandi", no: "SH-0102", who: "Adult" },
  p3: { name: "Aisha Nansubuga", no: "SH-0103", who: "Child" },
  p4: { name: "Peter Okello", no: "SH-0104", who: "Adult" },
  p5: { name: "Florence Akello", no: "SH-0105", who: "Adult" },
  p6: { name: "Brian Mugisha", no: "SH-0106", who: "Child" },
  p7: { name: "Esther Nambi", no: "SH-0107", who: "Adult" },
  p8: { name: "Moses Tumusiime", no: "SH-0108", who: "Adult" },
};

export const PLACES = [
  { id: "store", name: "Main store", kind: "Store", live: true },
  { id: "disp", name: "Dispensary", kind: "Dispensing point", live: true },
  { id: "wardA", name: "Ward 4B Medical", kind: "Ward", live: true },
  { id: "wardB", name: "Ward 6 Surgical", kind: "Ward", live: true },
  { id: "epi", name: "Immunisation clinic", kind: "Clinic", live: true },
  { id: "quar", name: "Quarantine", kind: "Quarantine", live: false },
] as const;
export type PlaceId = (typeof PLACES)[number]["id"];
export const placeName = (id: string) => PLACES.find((p) => p.id === id)?.name ?? id;

export type Ven = "Vital" | "Essential" | "Necessary";
export interface Med {
  id: string;
  name: string;
  form: string;
  ven: Ven;
  controlled?: boolean;
}
export const MEDS: Med[] = [
  { id: "a", name: "Artemether-lumefantrine", form: "tablet", ven: "Vital" },
  { id: "b", name: "Omeprazole", form: "capsule", ven: "Essential" },
  { id: "c", name: "Paracetamol", form: "syrup", ven: "Essential" },
  { id: "d", name: "Gentamicin", form: "injection", ven: "Vital" },
  { id: "e", name: "Vitamin B complex", form: "tablet", ven: "Necessary" },
  { id: "f", name: "Sodium chloride", form: "infusion", ven: "Vital" },
  {
    id: "x",
    name: "Morphine",
    form: "ampoule",
    ven: "Vital",
    controlled: true,
  },
  {
    id: "y",
    name: "Pethidine",
    form: "ampoule",
    ven: "Vital",
    controlled: true,
  },
  { id: "g", name: "Examination gloves", form: "box", ven: "Necessary" },
];
export const med = (id: string) => MEDS.find((m) => m.id === id)!;
export const medName = (id: string) => med(id).name;

/* ─── Dispense ──────────────────────────────────────────────────────────────────────────────────────── */

export type Stage = "to_review" | "queried" | "awaiting_cosign" | "ready" | "done";
export const STAGE_WORD: Record<Stage, string> = {
  to_review: "To review",
  queried: "Queried",
  awaiting_cosign: "Awaiting co-sign",
  ready: "Ready",
  done: "Handed over",
};
export type Decision = "give" | "owe" | "hold";
export interface RxCheck {
  level: "stop" | "check";
  title: string;
  prescriber: string;
  answer?: string;
}
export interface RxLine {
  id: string;
  med: string;
  shelf: "on" | "out";
  decision?: Decision;
  check?: RxCheck;
}
export interface Rx {
  id: string;
  pt: string;
  from: string;
  lane: "first" | "standard";
  stage: Stage;
  waited: number;
  payment: string;
  why: string[];
  lines: RxLine[];
  doneAt?: string;
  by?: string;
  witness?: string;
  /** What left the shelf at the hand-over, in units. */
  given?: { med: string; qty: number; batch: string }[];
}
export interface Owed {
  id: string;
  pt: string;
  med: string;
  group: "shelf" | "patient" | "out";
  since: string;
  closed?: string;
  /** Units still owed, when recorded. */
  qty?: number;
  /** Why the line is held, when it is held rather than owed. */
  held?: string;
  /** Whether the patient was told it is back. */
  told?: "Phoned" | "Not reachable";
}

/* ─── Patients ──────────────────────────────────────────────────────────────────────────────────────── */

export interface WardNeed {
  id: string;
  ward: PlaceId;
  pt: string;
  med: string;
  kind: "pick" | "out" | "confirm";
}
export interface WardPt {
  pt: string;
  ward: PlaceId;
  bed: string;
  given: number;
  due: number;
  missed: number;
  noStock: number;
  next: string;
}
export interface RoundLine {
  med: string;
  ward: PlaceId;
  patients: number;
  needed: number;
  onWard: number;
  has: number;
  picked?: boolean;
}
export interface Refill {
  id: string;
  pt: string;
  med: string;
  last: string;
  runsOut: string;
  status: "ok" | "due" | "today" | "overdue";
  days: number;
  count?: string;
}
export interface Course {
  id: string;
  pt: string;
  med: string;
  day: number;
  total: number;
  last?: string;
  due: boolean;
}
export interface Vaccine {
  id: string;
  name: string;
  batch: string;
  atEpi: number;
  min: number;
  max: number;
  usedToday: number;
  coldRoom: number;
  /** The antigen's short key (`BCG`, `OPV`, `Penta`, …): which schedule doses this line gives. */
  antigen?: string;
  /** Doses in one vial; 1 for a single-dose presentation. Demo figures. */
  dosesPerVial?: number;
  /** The open-vial marker the signed rule sets: kept between sessions, or discarded when the session ends. */
  openVial?: "keep" | "session";
  /** Batches at the clinic, each with its expiry (YYYY-MM) and doses; first to expire is used first. */
  batches?: EpiBatch[];
  /** This month so far, before today: doses given and doses wasted. Demo figures. */
  givenMonth?: number;
  wastedMonth?: number;
}
export interface EpiBatch {
  no: string;
  expiry: string;
  doses: number;
}
export interface Vial {
  id: string;
  vaccine: string;
  opened: string;
  used: number;
  total: number;
  discarded?: boolean;
  batch?: string;
}
/** A dose on a client's card: the antigen, which dose of it, and when it was given. */
export interface EpiDose {
  antigen: string;
  n: number;
  given?: { on: string; batch: string; site: string; by: string };
}
/** A visit on a client's card. Its date and doses come from the signed schedule; in the demo, from the seed. */
export interface EpiVisit {
  n: number;
  due: string;
  doses: EpiDose[];
}
/** One attempt to trace a defaulter. */
export interface EpiTrace {
  at: string;
  how: "SMS" | "Call";
  outcome: string;
  by: string;
}
export interface Client {
  id: string;
  name: string;
  no: string;
  kind: "Child" | "Woman" | "Girl";
  due: "today" | "week" | "defaulter" | "done";
  vaccine: string;
  note: string;
  /** Date of birth, YYYY-MM-DD. */
  dob?: string;
  sex?: "Female" | "Male";
  carer?: string;
  phone?: string;
  village?: string;
  visits?: EpiVisit[];
  /** The time the client was checked in to today's session. */
  checkedIn?: string;
  /** The next visit given at today's session, YYYY-MM-DD. */
  nextVisit?: string;
  traced?: EpiTrace[];
}
export interface Fridge {
  id: string;
  name: string;
  place: string;
  last: string;
  excursion?: { at: string; acted?: string };
}
/** A cold-chain reading typed off the thermometer, as on the paper chart. */
export interface ColdReading {
  v: number;
  by: string;
  at: string;
}
export interface ColdAck {
  actions: string[];
  by: string;
  at: string;
}
export type RecallOutcome = "Phoned" | "SMS sent" | "Not reachable";
/** A batch recall: one job, from taking it off the shelves to telling each patient who got it. */
export interface Recall {
  id: string;
  med: string;
  batch: string;
  why: string;
  opened: string;
  by: string;
  status: "open" | "closed";
  closed?: string;
  /** Ward to the time it was told. */
  told: Partial<Record<PlaceId, string>>;
  /** The patients the batch was handed to (sample list in the preview). */
  patients: { id: string; pt: string; qty: number; at: string; from: PlaceId }[];
  contacts: Record<string, RecallOutcome>;
  /** Who issued the recall, and their notice number, when recorded. */
  source?: string;
  notice?: string;
}
export interface Sms {
  id: string;
  pt: string;
  rule: string;
  status: "scheduled" | "sent" | "held" | "opted_out";
  note?: string;
  /** Who it goes to when that is not a patient on the list (an immunisation client's carer). */
  who?: string;
}
export interface SmsRule {
  id: string;
  title: string;
  when: string;
  on: boolean;
  words: string;
}

/* ─── Stock ─────────────────────────────────────────────────────────────────────────────────────────── */

export interface Batch {
  id: string;
  med: string;
  place: PlaceId;
  batch: string;
  expires: string;
  /** Months until expiry, for sorting and the "expiring" filter only. */
  months: number;
  units: number;
  recalled?: boolean;
}
export interface Requisition {
  id: string;
  from: PlaceId;
  urgent?: boolean;
  raised: string;
  lines: { med: string; asked: number }[];
  state: "raised" | "on_the_way" | "confirmed";
  sent?: string;
}
export interface Delivery {
  id: string;
  note: string;
  supplier: string;
  arrived: string;
  state: "counting" | "put_away";
  lines: { med: string; batch: string; expires: string; ordered: number; counted: string }[];
  witness?: string;
}
export interface CountSheet {
  id: string;
  place: PlaceId;
  label: string;
  state: "counting" | "approval" | "done";
  lines: { med: string; recorded: number; counted: string; reason?: string }[];
  /** What the count covers, in words ("Everything here", a class, controlled and high-risk). */
  scope?: string;
  /** Blind unless set false: the record's figure stays hidden until every line is counted. */
  blind?: boolean;
  counter?: string;
  second?: string;
}
/** A voucher: stock that left a place and counts at the other only once they confirm it arrived. */
export interface Voucher {
  id: string;
  kind: "Top-up run" | "Urgent send" | "Transfer" | "Without a requisition" | "Return";
  from: PlaceId;
  to: PlaceId;
  at: string;
  why?: string;
  witness?: string | null;
  state: "on_the_way" | "confirmed";
  note?: string;
  /** Who asked for an issue without a requisition, and whether the place raises one after. */
  askedBy?: string;
  reqAfter?: boolean;
  lines: {
    med: string;
    qty: number;
    parts: { batch: string; expires: string; months: number; qty: number }[];
  }[];
}
export interface QuarItem {
  id: string;
  med: string;
  batch: string;
  why: string;
  qty: number;
  value: number;
  after?: string;
}
/** The store's own working state: what was sent, arranged, put away and recorded today. */
export interface StoreState {
  vouchers: Voucher[];
  runsSent: PlaceId[];
  xferDone: string[];
  returnsDone: string[];
  expDone: Record<string, string>;
  /** Batch id to the shelf it was put on. */
  shelved: Record<string, string>;
  toShelve: string[];
  quar: QuarItem[];
  bookCases: PlaceId[];
  room: { when: string; ok: boolean; by: string }[];
  stocktake: boolean;
  received: number;
}
export interface OrderLine {
  med: string;
  propose: number;
  cut?: boolean;
}

/* ─── Controls ──────────────────────────────────────────────────────────────────────────────────────── */

export interface CdEntry {
  no: number;
  at: string;
  what: string;
  kind: string;
  qtyIn: number;
  qtyOut: number;
  balance: number;
  by: string;
  witness: string | null;
  tags?: string[];
  /** Minutes since 1 December, for sorting and "last 24 h". */
  ts?: number;
  /** What kind of line this is (the `kind` words are what the book reads). */
  type?: CdMove;
  /** Voucher, delivery note, return slip, incident or destruction certificate. */
  ref?: string;
  prescriber?: string;
  batch?: string;
  /** For a late entry: when it was typed, and by whom. */
  entered?: string;
}
export type CdMove =
  | "open"
  | "receive"
  | "issue"
  | "give"
  | "handout"
  | "return"
  | "destroy"
  | "adjust";
/** Controlled stock on its way into a register: from the supplier, from the store, or back from a place. */
export interface CdReceipt {
  id: string;
  med: string;
  from: string;
  to: PlaceId;
  qty: number;
  ref: string;
  kind: "delivery" | "issue" | "return";
  sent: string;
  ts: number;
  sentBy: string;
  state: "on_the_way" | "received" | "short";
  counted?: number;
  received?: string;
  by?: string;
  witness?: string;
}
/** Controlled stock set aside for destruction: it stays in the register until it is destroyed with a witness. */
export interface CdDisposal {
  id: string;
  med: string;
  place: PlaceId;
  qty: number;
  reason: string;
  batch: string;
  since: string;
  by: string;
  state: "held" | "destroyed";
  done?: string;
  cert?: string;
  witness?: string;
  /** How it went: "Destroyed on site" or "Returned to the supplier". */
  method?: string;
  /** Every witness, when more than one signed; `witness` holds them joined. */
  witnesses?: string[];
  /** Sealed, labelled and kept apart in the cupboard when set aside. */
  sealed?: boolean;
}
export interface CdRegister {
  id: string;
  med: string;
  place: PlaceId;
  balance: number;
  checked: string | null;
  entries: CdEntry[];
}
export type FlagKind = "disc" | "wit" | "due" | "paper";
export interface CdFlag {
  id: string;
  kind: FlagKind;
  title: string;
  meta: string;
  register?: string;
  closed?: string;
  place?: PlaceId;
  med?: string;
  /** The register line the flag is about. */
  entryNo?: number;
  /** The balance check the flag is about. */
  check?: string;
  ts?: number;
}
export interface CdCheck {
  id: string;
  at: string;
  place: PlaceId;
  counted: string;
  result: "ok" | "open" | "resolved";
  by: string;
  witness: string;
  ts?: number;
  /** One line per register counted: what the book said, and what was there. */
  lines?: { med: string; expected: number; counted: number }[];
  resolved?: string;
}
export interface Handover {
  id: string;
  at: string;
  place: PlaceId;
  from: string;
  to: string;
  counted: string;
  keys: string;
  items: number;
  result: "ok" | "open" | "pending" | "missed";
  explained?: string;
  /** What was counted, handed over and signed, line by line; absent on the oldest records and on a missed slot. */
  detail?: HandoverDetail;
}
/** One handover's record as both shifts signed it. */
export interface HandoverDetail {
  lines: {
    med: string;
    expected: number;
    counted: number;
    recount?: number;
    reason?: string;
    note?: string;
    caseId?: string;
  }[];
  items: { group: string; title: string }[];
  notes?: string;
  seal?: string;
  signedOut: string;
  signedIn?: string;
  late?: string;
}
/** The handover being prepared at the signed-in station, kept while the reader moves between pages. */
export interface HandoverDraft {
  step: number;
  to: string;
  keys: boolean;
  tray: string | null;
  sealNo: string;
  notes: string;
  extra: string[];
  counts: Record<
    string,
    {
      typed: string;
      first?: number;
      retyped?: string;
      recount?: number;
      reason?: string;
      note?: string;
      caseId?: string;
    }
  >;
  seen: string[];
  readNotes: boolean;
  late?: boolean;
  lateWhy?: string;
  signedOut?: string;
}
export type Severity = "high" | "medium" | "low";
export interface Case {
  id: string;
  title: string;
  sev: Severity;
  src: string;
  found: string;
  by: string;
  owner: string | null;
  status: "new" | "open" | "signoff" | "closed";
  due: string;
  overdue?: boolean;
  fixed?: string;
  steps: { at: string; what: string; by: string }[];
  findings?: { cause: string; action: string; prevent: string };
}

/* ─── Records ───────────────────────────────────────────────────────────────────────────────────────── */

export interface Audit {
  id: string;
  at: string;
  today: boolean;
  who: string;
  cat: string;
  action: string;
  details: string;
  witness: string | null;
  tags: string[];
  corrected?: string;
  correctable?: boolean;
  /** Where it happened, when the entry names one place. */
  place?: PlaceId;
  /** When it happened, if that is not when it was typed in (a late entry). */
  happened?: string;
  /** The value before and after, for entries that change one value. */
  before?: string;
  after?: string;
  /** References it points to: a prescription, a batch, a register page, a case. */
  links?: string[];
  /** For a correction or a review: the id of the entry it points back to. */
  of?: string;
  /** Who looked at a flagged entry, and when (a signed line of its own as well). */
  reviewed?: string;
}
/** A saved view of the audit trail: a search and filters with a name. */
export interface AuditFilter {
  q: string;
  tile: string;
  cat: string;
  who: string;
  place: string;
  /** Days back from today, oldest first: 6 and 0 is the last seven days. */
  from: number;
  to: number;
}
export interface Loss {
  id: string;
  date: string;
  place: PlaceId;
  med: string;
  cause: string;
  qty: number;
  value: number;
  by: string;
  batch?: string;
  note?: string;
  witness?: string | null;
  /** The investigation it opened, if any. */
  caseId?: string;
}
export interface Risk {
  id: string;
  med: string;
  batch: string;
  expires: string;
  where: PlaceId;
  have: number;
  waste: number;
  value: number;
  act?: string;
}
export interface Sheet {
  id: string;
  place: PlaceId;
  day: string;
  rows: number;
  entered: boolean;
}
export interface Report {
  id: string;
  title: string;
  month: string;
  due: string;
  state: "draft" | "checked" | "submitted";
  stops: { id: string; text: string; done: boolean }[];
  /** The remark chosen for each flagged line, by the issue's key. */
  remarks?: Record<string, string>;
  checked?: { by: string; at: string };
  submitted?: { by: string; at: string };
}
export interface Rule {
  id: string;
  title: string;
  state: "signed" | "draft" | "none";
  first?: string;
  second?: string;
  blocks: string;
}
export interface Roster {
  name: string;
  role: string;
  place: PlaceId;
  shift: string;
  signedIn: boolean;
}
export interface WitnessAsk {
  id: string;
  from: string;
  summary: string;
  answer?: "approved" | "declined";
}

export interface PharmState {
  seq: number;
  role: Role;
  offline: boolean;
  station: PlaceId;
  rx: Rx[];
  owed: Owed[];
  wardNeeds: WardNeed[];
  wardPts: WardPt[];
  round: RoundLine[];
  roundSent: boolean;
  refills: Refill[];
  courses: Course[];
  vaccines: Vaccine[];
  vials: Vial[];
  clients: Client[];
  fridges: Fridge[];
  sms: Sms[];
  smsRules: SmsRule[];
  batches: Batch[];
  reqs: Requisition[];
  deliveries: Delivery[];
  counts: CountSheet[];
  order: { lines: OrderLine[]; sent: boolean; fitted: boolean };
  registers: CdRegister[];
  flags: CdFlag[];
  checks: CdCheck[];
  cdReceipts?: CdReceipt[];
  cdDisposals?: CdDisposal[];
  handovers: Handover[];
  handoverSent: string | null;
  /** The handover being prepared at this station; absent until someone starts one. */
  handoverDraft?: HandoverDraft;
  cases: Case[];
  audit: Audit[];
  /** Audit-trail views saved by whoever is signed in (the preview keeps them for the session). */
  auditViews?: { id: string; label: string; f: AuditFilter }[];
  losses: Loss[];
  risks: Risk[];
  sheets: Sheet[];
  reports: Report[];
  rules: Rule[];
  roster: Roster[];
  extraPlaces: { name: string; kind: string }[];
  /** Set-up's changes to the medicines list: added lines, VEN and field edits, lines no longer stocked. */
  lines: {
    added: {
      id: string;
      name: string;
      form: string;
      local: string | null;
      by: string;
      info: MedInfo;
    }[];
    ven: Record<string, Ven | null>;
    edits: Record<string, Partial<MedInfo>>;
    stopped: string[];
  };
  witnessAsks: WitnessAsk[];
  store: StoreState;
  /** Set-up's own records (going live, places, rules, roster, messages); absent until Set-up first changes one. */
  setup?: SetupState;
  /** Batch recalls, open and closed; absent until the first is started. */
  recalls?: Recall[];
  /** Cold chain: what was done about each excursion, typed readings by fridge and day, lines no longer listed. */
  coldAck?: Record<string, ColdAck>;
  coldLog?: Record<string, Record<number, { am?: ColdReading; pm?: ColdReading; fi?: "OK" | "X" }>>;
  coldUnlisted?: Record<string, string[]>;
  sim: number;
}
