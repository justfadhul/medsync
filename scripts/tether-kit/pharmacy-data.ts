/**
 * Sample data for the pharmacy desk preview. Everything here is invented and says so: patients are "Patient One-1",
 * staff "Pharmacist A", medicines "Sample medicine A", quantities in "units". No dose, strength, range or threshold
 * appears anywhere: where the real workspace shows one, the preview leaves it out. The shape follows the real
 * workspace (`lib/pharmacy/ia.ts`): six sections and Set-up.
 */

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
  pharmacist: "Pharmacist A",
  storekeeper: "Store keeper A",
  incharge: "In-charge A",
};

export const HOSPITAL = "Sample Hospital";
export const NOW = { day: "Friday 11 December", time: "10:40" };

/** Staff on the duty roster now, with the witness role each holds. */
export const STAFF = [
  { name: "Pharmacist A", role: "Pharmacist", shift: "until 17:00" },
  { name: "Pharmacist B", role: "Pharmacist", shift: "until 17:00" },
  { name: "Technician A", role: "Technician", shift: "until 17:00" },
  { name: "Store keeper A", role: "Store keeper", shift: "until 17:00" },
  { name: "In-charge A", role: "In-charge", shift: "on call, 24 h" },
  { name: "Nurse A", role: "Nurse in-charge", shift: "until 17:00" },
] as const;

export interface Pt {
  name: string;
  no: string;
  who: string;
}
export const PTS: Record<string, Pt> = {
  p1: { name: "Patient One-1", no: "SH-0101", who: "Adult" },
  p2: { name: "Patient Two-2", no: "SH-0102", who: "Adult" },
  p3: { name: "Patient Three-3", no: "SH-0103", who: "Child" },
  p4: { name: "Patient Four-4", no: "SH-0104", who: "Adult" },
  p5: { name: "Patient Five-5", no: "SH-0105", who: "Adult" },
  p6: { name: "Patient Six-6", no: "SH-0106", who: "Child" },
  p7: { name: "Patient Seven-7", no: "SH-0107", who: "Adult" },
  p8: { name: "Patient Eight-8", no: "SH-0108", who: "Adult" },
};

export const PLACES = [
  { id: "store", name: "Main store", kind: "Store", live: true },
  { id: "disp", name: "Dispensary", kind: "Dispensing point", live: true },
  { id: "wardA", name: "Sample Ward A", kind: "Ward", live: true },
  { id: "wardB", name: "Sample Ward B", kind: "Ward", live: true },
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
  { id: "a", name: "Sample medicine A", form: "tablet", ven: "Vital" },
  { id: "b", name: "Sample medicine B", form: "capsule", ven: "Essential" },
  { id: "c", name: "Sample medicine C", form: "syrup", ven: "Essential" },
  { id: "d", name: "Sample medicine D", form: "injection", ven: "Vital" },
  { id: "e", name: "Sample medicine E", form: "tablet", ven: "Necessary" },
  { id: "f", name: "Sample medicine F", form: "infusion", ven: "Vital" },
  {
    id: "x",
    name: "Sample controlled medicine X",
    form: "ampoule",
    ven: "Vital",
    controlled: true,
  },
  {
    id: "y",
    name: "Sample controlled medicine Y",
    form: "ampoule",
    ven: "Vital",
    controlled: true,
  },
  { id: "g", name: "Sample supply G (gloves)", form: "box", ven: "Necessary" },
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
}
export interface Owed {
  id: string;
  pt: string;
  med: string;
  group: "shelf" | "patient" | "out";
  since: string;
  closed?: string;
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
}
export interface Vial {
  id: string;
  vaccine: string;
  opened: string;
  used: number;
  total: number;
  discarded?: boolean;
}
export interface Client {
  id: string;
  name: string;
  no: string;
  kind: "Child" | "Woman" | "Girl";
  due: "today" | "week" | "defaulter" | "done";
  vaccine: string;
  note: string;
}
export interface Fridge {
  id: string;
  name: string;
  place: string;
  last: string;
  excursion?: { at: string; acted?: string };
}
export interface Sms {
  id: string;
  pt: string;
  rule: string;
  status: "scheduled" | "sent" | "held" | "opted_out";
  note?: string;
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
}
export interface CdCheck {
  id: string;
  at: string;
  place: PlaceId;
  counted: string;
  result: "ok" | "open" | "resolved";
  by: string;
  witness: string;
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
  handovers: Handover[];
  handoverSent: string | null;
  cases: Case[];
  audit: Audit[];
  losses: Loss[];
  risks: Risk[];
  sheets: Sheet[];
  reports: Report[];
  rules: Rule[];
  roster: Roster[];
  extraPlaces: { name: string; kind: string }[];
  extraMeds: { name: string; form: string; ven: Ven }[];
  witnessAsks: WitnessAsk[];
  sim: number;
}
