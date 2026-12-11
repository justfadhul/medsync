/**
 * Sample data of the "Tether Ward Doctor Desk" prototype (Ward 3B, invented people), extracted from the running
 * page so the React rebuild shows the same patients, numbers and wording. Values are verbatim; only key names
 * were made readable and hex colours replaced by a neutral `hue`. Nothing here is real clinical data, and no
 * dose appears anywhere (the prototype shows "as prescribed").
 *
 * Counts, scores and "late" flags are NOT stored: the small pure functions at the bottom are the page's own
 * rules, ported exactly. The maternity ward of the prototype cannot be reached from its sign-in list and is left out.
 */

// ---------------------------------------------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------------------------------------------

export type Hue = "sky" | "violet" | "cyan" | "plum" | "slate";
export type NurseId = "A" | "B" | "C" | "D" | "E";
export type DoctorId = "X0" | "X1" | "X2" | "X3" | "X6" | "X10" | "X11" | "X12" | "X13" | "X14";
/** p7 is the new admission: on the ward only once its clerking is signed (ward-clerk.tsx). */
export type PatientId = "p1" | "p2" | "p3" | "p4" | "p5" | "p6" | "p7";
export type Grade = "hod" | "cons" | "sho" | "mo" | "intern";
export type UserKey = "hod" | "cons" | "sho" | "mo" | "intern" | "intern2";
/** A day on the doctors' rota: R = ward round 08:00–17:00, OC = on call 17:00–08:00. */
export type RotaShift = "R" | "OC" | "Off" | "Leave";
/** Day labels the page uses for dated rows ("Mon 30" is today). */
export type DayKey = "Fri 27" | "Sat 28" | "Sun 29" | "Mon 30" | "Tue 1";
export type Acvpu = "A" | "C" | "V" | "P" | "U";
export type Option<V extends string = string> = { value: V; label: string };

export interface Nurse {
  id: NurseId;
  name: string;
  role: string;
  hue: Hue;
}

export interface Doctor {
  id: DoctorId;
  name: string;
  role: string;
  grade: Grade;
  /** Mon 30 … Sun 6, one entry per day of ROTA_DAYS. */
  week: RotaShift[];
  /** Phone extension. */
  ext: string;
  /** Clock-in today, shown on "On duty now" for those on the ward round; absent for X14 (on leave). */
  attendance?: string;
}

export interface User {
  key: UserKey;
  doctor: DoctorId;
  grade: Grade;
}

export interface VitalSet {
  d: DayKey;
  /** "HH:MM" */
  t: string;
  rr: number;
  spo2: number;
  /** On oxygen. */
  o2: boolean;
  sbp: number;
  dbp: number;
  hr: number;
  temp: number;
  avpu: Acvpu;
  /** Who took it: a nurse, or the doctor who clerked the admission. */
  by: NurseId | DoctorId;
}

/** A dose the nurse has to give this shift (what the plan's medicine orders report their state from). */
export interface DueMed {
  id: string;
  name: string;
  route: string;
  time: string;
  status: "due" | "given" | "withheld" | "refused" | "asked" | "cosigned";
  highAlert?: boolean;
  controlled?: boolean;
  /** Oral medicine the patient ("pt") or a relative ("rel") gives; marked from the phone app. */
  self?: "pt" | "rel";
}

export interface FluidEntry {
  t: string;
  kind: "in" | "out";
  ml: number;
  /** Absent on two old rows: the page then reads "in" as oral and "out" as urine. */
  src?: "oral" | "iv" | "urine" | "other";
}

export type GlucoseKind =
  | "fast"
  | "preB"
  | "post"
  | "preL"
  | "preS"
  | "bed"
  | "night"
  | "rand"
  | "hypo";

export interface GlucoseReading {
  d: DayKey;
  t: string;
  /** mmol/L */
  value: number;
  kind: GlucoseKind;
  by: NurseId;
}

export interface IvBag {
  /** "Mon 30 06:10" */
  up: string;
  by: NurseId;
  done: string | null;
}

export interface IvFluidOrder {
  fluid: string;
  how: string;
  over: string;
  bagMl: number;
  bags: IvBag[];
}

export interface LabSeen {
  by: DoctorId;
  t: string;
  act: string;
}

/** A lab test: take = sample to take, taken = taken not sent, sent = at the lab, back = result out. */
export interface LabTest {
  id: string;
  test: string;
  tube: string;
  /** Index of the plan problem it belongs to. */
  problem: number;
  state: "take" | "taken" | "sent" | "back";
  due?: string;
  why?: string;
  taken?: string;
  takenBy?: NurseId;
  sent?: string;
  via?: string;
  back?: string;
  /** The result in a word, e.g. "Hyperkalaemia". */
  result?: string;
  /** The headline value(s), joined with " · ". */
  value?: string;
  abnormal?: boolean;
  critical?: boolean;
  /** "flagged by" a nurse, with the time. */
  nurseFlag?: string;
  seen?: LabSeen;
}

export interface NursingCareItem {
  problem: string;
  tag: string;
  relatedTo: string;
  shownBy: string;
  /** Index of the doctor's plan problem it is linked to, or null. */
  planProblem?: number | null;
  goal: string;
  by: string;
  /** [problem index, order index] pairs of the doctor's orders it relies on. */
  dependsOn?: number[][];
  nursingCare: string[];
  withOthers: string[][];
  evaluations: { t: string; by: NurseId; st: "met" | "partly" | "not"; note: string }[];
}

export interface Note {
  /** "Sun 29 22:10" */
  at: string;
  by: DoctorId;
  kind: string;
  text: string;
}

export interface Patient {
  id: PatientId;
  bed: string;
  name: string;
  /** "M · 61" as the page prints it. */
  who: string;
  sex: "M" | "F";
  age: number;
  /** The doctor desk's wording. */
  dx: string;
  /** The nurse desk's wording (hover card on the bed plan only). */
  nurseDx: string;
  /** "day N" as printed in the row and chart header (see SPEC: differs from the stay bar for p2). */
  day: number;
  nurse: NurseId;
  /** Minutes since midnight of the last vitals set; "next vitals" = this + vitalsEveryMin(score). */
  lastVitalsMin: number;
  doctorCalledAt?: string;
  doctorCalledTo?: DoctorId;
  vitals: VitalSet[];
  dueMeds: DueMed[];
  fluids: FluidEntry[];
  glucose: GlucoseReading[];
  ivFluids: IvFluidOrder[];
  labs: LabTest[];
  nursingCare: NursingCareItem[];
  notes: Note[];
}

export type BedState = "occupied" | "free" | "cleaning" | "reserved";
export interface PlanRoom {
  n: string;
  k: "bay" | "side";
  x: number;
  y: number;
  w: number;
  h: number;
  door?: "top" | "bottom";
}
export interface PlanBed {
  l: string;
  x: number;
  y: number;
  w: number;
  h: number;
  head: "top" | "bottom" | "left";
}
export interface PlanFixture {
  n: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type OrderKind = "obs" | "o2" | "med" | "img" | "test" | "fluid" | "other";
export interface PlanOrder {
  kind: OrderKind;
  text: string;
  /** Observation orders: every N hours. */
  everyHours?: number;
  /** Medicine orders: the name on the treatment chart and in dueMeds. */
  med?: string;
  /** A fixed state word, e.g. "Done 09:00". */
  status?: string;
  note?: string;
}
export interface PlanProblem {
  name: string;
  summary?: string;
  orders: PlanOrder[];
}

export interface RegularMed {
  name: string;
  route: string;
  frequency: string;
  times: string[];
  start: DayKey;
  by: DoctorId;
  highAlert?: boolean;
  controlled?: boolean;
}
export interface AsNeededMed {
  name: string;
  route: string;
  why: string;
  by: DoctorId;
  given: { d: DayKey; t: string; by: NurseId }[];
}
export interface OnceOnlyMed {
  name: string;
  route: string;
  d: DayKey;
  t: string;
  by: DoctorId;
  status: string;
  givenBy: NurseId;
}
export interface TreatmentChart {
  regular: RegularMed[];
  asNeeded: AsNeededMed[];
  onceOnly: OnceOnlyMed[];
}

export type Urgency = "now" | "30" | "free";
export interface DoctorCall {
  id: string;
  patient: PatientId;
  /** A nurse, or a doctor when fromDoctor (a call "up" to a senior). */
  from: NurseId | DoctorId;
  fromDoctor?: boolean;
  to: DoctorId;
  /** Minutes since midnight. */
  atMin: number;
  urgency: Urgency;
  why: string;
  state: "open" | "going" | "done";
  answer?: string;
  note?: string;
  doneAt?: string;
}

export interface Job {
  id: string;
  patient: PatientId;
  text: string;
  who: DoctorId;
  /** Where it came from, e.g. "round 09:40". */
  from: string;
  /** Time done, absent while open. */
  done?: string;
}

export interface ReviewOut {
  id: string;
  dir: "out";
  patient: PatientId;
  to: string;
  question: string;
  urgency: string;
  at: string;
  by: DoctorId;
  state: "Sent" | "Accepted" | "Replied";
  reply?: string;
}
export interface ReviewIn {
  id: string;
  dir: "in";
  name: string;
  who: string;
  bed: string;
  where: string;
  from: string;
  question: string;
  urgency: string;
  at: string;
  state: "New" | "Accepted" | "Replied";
}
export type Review = ReviewOut | ReviewIn;

export interface Discharge {
  patient: PatientId;
  state: "draft" | "waiting" | "signed";
  by: DoctorId;
  at: string;
}

export interface Encounter {
  complaint: string;
  status: "Working" | "Final";
  diagnosis: string;
  associated: string[];
  differentials: { name: string; state: "open" | "excluded" }[];
}
export interface DiagnosisEvent {
  /** Days from today (0 = Mon 30, -1 = Sun 29). */
  day: number;
  t: string;
  by: DoctorId;
  type: "excluded" | "confirmed" | "refined" | "added";
  /** For "refined": the diagnosis before. */
  from?: string;
  name: string;
  why: string;
}
export interface History {
  pmh: string;
  dh: string;
  al: string;
  fh: string;
  sh: string;
}

export interface LabReference {
  name: string;
  unit: string;
  low: { F: number | null; M: number | null };
  high: { F: number | null; M: number | null };
  criticalLow: number | null;
  criticalHigh: number | null;
}

export interface RotaTeam {
  id: "cons" | "sho" | "mo" | "intern";
  name: string;
  lead: DoctorId;
  leadTitle: string;
  need: { R: number; OC: number };
  /** This week published (locked) or still a draft. */
  published: boolean;
}
export interface SwapRequest {
  id: string;
  from: DoctorId;
  to: DoctorId;
  kind: "swap" | "cover";
  /** day = index into ROTA_DAYS. */
  give: { day: number; shift: "R" | "OC" };
  take?: { day: number; shift: "R" | "OC" };
  why: string;
  state: "colleague" | "hod" | "approved" | "declined" | "rejected" | "withdrawn";
  trail: string[];
}
export interface LeaveRequest {
  id: string;
  from: DoctorId;
  kind: string;
  firstDay: number;
  lastDay: number;
  why: string;
  state: "pending" | "approved" | "declined" | "withdrawn";
  asked: string;
}

export interface CalendarEvent {
  id: string;
  /** Days from today (Mon 30 Nov 2026 = 0). */
  day: number;
  at: string;
  end: string;
  kind: string;
  title: string;
  where: string;
  lead?: DoctorId;
  tell?: string[];
  going?: DoctorId[];
  cases?: string[];
  /** A ward activity shared by the nurse in-charge (no lead, nobody "going"). */
  wardItem?: boolean;
  sharedBy?: string;
}

export interface ExampleWard {
  name: string;
  bedsFull: number;
  bedsTotal: number;
  admittedToday: number;
  dischargedToday: number;
  score5Plus: number;
  round: string;
  planDonePct: number;
  resultsNotSeen: number;
  averageStayDays: string;
  deathsThisMonth: number;
  consultant: string;
  sickest: {
    name: string;
    bed: string;
    who: string;
    dx: string;
    news: number;
    vitalsAt: string;
    planDonePct: number;
    lastReview: string;
    lastSeenBy: string;
    /** level 0 normal, 1 amber, 2 red; "was" = the value before. */
    /** level null: the source row "CT: ICH volume 22 ml:2:1" is split on ":" by the page, so it shows just "CT" with no level. */
    vitals: { label: string; value: string; level: number; direction?: string; was?: string }[];
    labs: { text: string; level: number | "waiting" | null; seen?: boolean }[];
  }[];
}

export interface DrugInfo {
  name: string;
  routes: string[];
  form: string;
  highAlert?: boolean;
  controlled?: boolean;
  /** Runs the "Cultures before antibiotics" check. */
  antibiotic?: boolean;
}

export interface BpRule {
  test: (s: number, d: number) => boolean;
  label: string;
  /** Tone 0–3 (0 plain … 3 most severe). */
  tone: number;
}
export interface BpScheme {
  name: string;
  sub?: string;
  rules: BpRule[];
}

// ---------------------------------------------------------------------------------------------------------------
// The pretend "now", the ward, the people
// ---------------------------------------------------------------------------------------------------------------

/** What the page pretends the time is. */
export const NOW = {
  /** The page's date line. */
  label: "Mon 30 Nov",
  dayKey: "Mon 30",
  /** new Date(2026, 10, 30): day 0 of every "days from today" index. */
  iso: "2026-11-30",
  /** Minutes since midnight; each stamped action advances it by one minute. */
  clockMin: 710,
  time: "11:50",
  rotaWeekLabel: "30 Nov – 6 Dec 2026",
  rotaMonthLabel: "December 2026",
} as const;

export const WARD = {
  id: "3B",
  name: "Ward 3B",
  kind: "Medical",
  hospital: "[Hospital name]",
  poweredBy: "Tether",
  /** Page title of the head of department's home. */
  department: "Internal medicine",
  /** Caption beside "Doctors today". */
  specialty: "medicine",
  /** "Ward 3B · medical team". */
  team: "medical",
  nursesOnShift: ["A", "B", "D"] as NurseId[],
  footer: "Prototype · invented people · nothing saved",
} as const;

export const NURSES: Record<NurseId, Nurse> = {
  A: {
    id: "A",
    name: "Harriet Auma",
    role: "Ward in-charge",
    hue: "sky",
  },
  B: {
    id: "B",
    name: "Ivan Mugisha",
    role: "Registered nurse",
    hue: "violet",
  },
  C: {
    id: "C",
    name: "Fiona Nambi",
    role: "Registered nurse",
    hue: "cyan",
  },
  D: {
    id: "D",
    name: "Ronald Opio",
    role: "Enrolled nurse",
    hue: "plum",
  },
  E: {
    id: "E",
    name: "Juliet Kyomugisha",
    role: "Enrolled nurse",
    hue: "slate",
  },
};

/** The ward's doctors in the page's order (also the order of the "Doctors today" list). */
export const DOCTORS: Record<DoctorId, Doctor> = {
  X0: {
    id: "X0",
    name: "Dr Margaret Kisakye",
    role: "Head of internal medicine",
    grade: "hod",
    week: ["R", "OC", "R", "OC", "R", "Off", "OC"],
    ext: "201",
    attendance: "In 07:30",
  },
  X1: {
    id: "X1",
    name: "Dr Kenneth Mwesigwa",
    role: "Consultant physician",
    grade: "cons",
    week: ["OC", "R", "OC", "R", "OC", "R", "R"],
    ext: "214",
    attendance: "In 07:41",
  },
  X6: {
    id: "X6",
    name: "Dr Brian Ochieng",
    role: "Senior house officer · senior resident",
    grade: "sho",
    week: ["OC", "R", "R", "OC", "R", "Off", "R"],
    ext: "233",
    attendance: "In 07:55",
  },
  X10: {
    id: "X10",
    name: "Dr Ruth Atuhaire",
    role: "Senior house officer",
    grade: "sho",
    week: ["R", "OC", "OC", "R", "OC", "R", "OC"],
    ext: "234",
    attendance: "In 07:52",
  },
  X2: {
    id: "X2",
    name: "Dr Patricia Nabirye",
    role: "Medical officer · head of medical officers",
    grade: "mo",
    week: ["R", "OC", "R", "R", "OC", "Off", "OC"],
    ext: "236",
    attendance: "Late · in 08:22",
  },
  X11: {
    id: "X11",
    name: "Dr Isaac Kintu",
    role: "Medical officer",
    grade: "mo",
    week: ["OC", "R", "OC", "OC", "R", "R", "R"],
    ext: "237",
    attendance: "In 07:58",
  },
  X3: {
    id: "X3",
    name: "Dr Samuel Odongo",
    role: "Intern doctor · intern lead",
    grade: "intern",
    week: ["R", "R", "OC", "R", "R", "R", "Off"],
    ext: "240",
    attendance: "In 07:48",
  },
  X12: {
    id: "X12",
    name: "Dr Esther Nalwoga",
    role: "Intern doctor",
    grade: "intern",
    week: ["OC", "R", "R", "R", "OC", "Off", "R"],
    ext: "241",
    attendance: "In 07:45",
  },
  X13: {
    id: "X13",
    name: "Dr Moses Okello",
    role: "Intern doctor",
    grade: "intern",
    week: ["R", "OC", "R", "OC", "R", "R", "Off"],
    ext: "242",
    attendance: "In 07:57",
  },
  X14: {
    id: "X14",
    name: "Dr Joan Achieng",
    role: "Intern doctor",
    grade: "intern",
    week: ["Leave", "Leave", "Off", "Off", "Off", "OC", "OC"],
    ext: "243",
  },
};

/** The sign-in list of "Switch user". */
export const USERS: User[] = [
  {
    key: "hod",
    doctor: "X0",
    grade: "hod",
  },
  {
    key: "cons",
    doctor: "X1",
    grade: "cons",
  },
  {
    key: "sho",
    doctor: "X6",
    grade: "sho",
  },
  {
    key: "mo",
    doctor: "X2",
    grade: "mo",
  },
  {
    key: "intern",
    doctor: "X3",
    grade: "intern",
  },
  {
    key: "intern2",
    doctor: "X12",
    grade: "intern",
  },
];

/** Who is signed in when the page opens. */
export const SIGNED_IN_USER: UserKey = "mo";

export const GRADE_LABEL: Record<Grade, string> = {
  hod: "Head of department",
  cons: "Consultant",
  sho: "Senior house officer",
  mo: "Medical officer",
  intern: "Intern",
};

/** Seniority, for "Call up". */
export const GRADE_RANK: Record<Grade, number> = {
  intern: 0,
  mo: 1,
  sho: 2,
  cons: 3,
  hod: 4,
};

// ---------------------------------------------------------------------------------------------------------------
// Patients
// ---------------------------------------------------------------------------------------------------------------

export const PATIENTS: Patient[] = [
  {
    id: "p1",
    bed: "B4",
    name: "Joseph Kato",
    who: "M · 61",
    sex: "M",
    age: 61,
    dx: "Community-acquired pneumonia",
    nurseDx: "Pneumonia",
    day: 2,
    nurse: "B",
    lastVitalsMin: 630,
    doctorCalledAt: "11:38",
    doctorCalledTo: "X2",
    vitals: [
      {
        d: "Sun 29",
        t: "10:00",
        rr: 28,
        spo2: 89,
        o2: true,
        sbp: 98,
        dbp: 60,
        hr: 124,
        temp: 39.3,
        avpu: "A",
        by: "B",
      },
      {
        d: "Sun 29",
        t: "14:00",
        rr: 27,
        spo2: 90,
        o2: true,
        sbp: 100,
        dbp: 62,
        hr: 122,
        temp: 39.1,
        avpu: "A",
        by: "C",
      },
      {
        d: "Sun 29",
        t: "18:00",
        rr: 26,
        spo2: 91,
        o2: true,
        sbp: 104,
        dbp: 64,
        hr: 120,
        temp: 38.9,
        avpu: "A",
        by: "C",
      },
      {
        d: "Sun 29",
        t: "22:00",
        rr: 25,
        spo2: 92,
        o2: true,
        sbp: 106,
        dbp: 66,
        hr: 116,
        temp: 38.8,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "02:00",
        rr: 24,
        spo2: 92,
        o2: true,
        sbp: 108,
        dbp: 66,
        hr: 112,
        temp: 38.7,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "06:00",
        rr: 23,
        spo2: 93,
        o2: true,
        sbp: 110,
        dbp: 68,
        hr: 108,
        temp: 38.6,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "10:30",
        rr: 22,
        spo2: 94,
        o2: true,
        sbp: 112,
        dbp: 70,
        hr: 104,
        temp: 38.4,
        avpu: "A",
        by: "B",
      },
    ],
    dueMeds: [
      {
        id: "m1",
        name: "Ceftriaxone",
        route: "IV",
        time: "12:00",
        status: "due",
      },
    ],
    fluids: [
      {
        t: "06:00",
        kind: "in",
        ml: 1000,
        src: "iv",
      },
    ],
    glucose: [],
    ivFluids: [
      {
        fluid: "Ringer's lactate",
        how: "IV · rate as prescribed",
        over: "each bag over 8 h",
        bagMl: 1000,
        bags: [
          {
            up: "Sun 29 22:00",
            by: "E",
            done: "Mon 30 06:00",
          },
          {
            up: "Mon 30 06:10",
            by: "E",
            done: null,
          },
        ],
      },
    ],
    labs: [
      {
        id: "p1-l1",
        test: "Full blood count",
        tube: "EDTA (purple top)",
        problem: 0,
        state: "back",
        taken: "06:10",
        takenBy: "E",
        sent: "06:15",
        back: "07:40",
        result: "Leucocytosis",
        value: "White cells 16.2 ×10⁹/L",
        abnormal: true,
        seen: {
          by: "X2",
          t: "08:30",
          act: "No change needed",
        },
      },
      {
        id: "p1-l2",
        test: "CRP",
        tube: "Serum (gold top)",
        problem: 0,
        state: "sent",
        taken: "06:10",
        takenBy: "E",
        sent: "06:15",
        via: "with the porter",
      },
      {
        id: "p1-l3",
        test: "Sputum for culture",
        tube: "Sterile pot",
        problem: 0,
        state: "take",
        due: "12:00",
        why: "the next time they cough some up",
      },
    ],
    nursingCare: [
      {
        problem: "Not getting enough oxygen",
        tag: "Impaired gas exchange",
        relatedTo: "infection in the lungs",
        shownBy: "SpO₂ 94% on oxygen, breathing 22",
        planProblem: 0,
        goal: "SpO₂ 94% or more on room air, breathing 20 or less",
        by: "Day 4 · Thu 3",
        dependsOn: [
          [0, 0],
          [0, 1],
          [0, 2],
        ],
        nursingCare: [
          "Sit upright, 45° or more",
          "Deep breathing and coughing, every 2 hours while awake",
          "Mouth care, morning and evening",
        ],
        withOthers: [["Chest physiotherapy", "Physiotherapist"]],
        evaluations: [
          {
            t: "06:30",
            by: "E",
            st: "partly",
            note: "Still on oxygen. Less breathless after sitting up.",
          },
        ],
      },
      {
        problem: "Fever",
        tag: "Hyperthermia",
        relatedTo: "infection",
        shownBy: "temperature 38.4 °C",
        planProblem: 0,
        goal: "Temperature 37.5 °C or lower",
        by: "Within 24 hours",
        dependsOn: [
          [0, 0],
          [0, 4],
        ],
        nursingCare: [
          "Light clothing and bedding",
          "Tepid sponging when hot",
          "Record every drink on the fluid chart",
        ],
        withOthers: [],
        evaluations: [],
      },
    ],
    notes: [
      {
        at: "Sun 29 10:00",
        by: "X2",
        kind: "Admission clerking",
        text: "Cough with green sputum and fever for 5 days; breathless for 2. Working diagnosis: Community-acquired pneumonia, right lower lobe.",
      },
      {
        at: "Sun 29 22:10",
        by: "X2",
        kind: "On call review",
        text: "Febrile 38.8, SpO₂ 92% on oxygen. Blood culture sent, carry on ceftriaxone, oxygen to target.",
      },
    ],
  },
  {
    id: "p2",
    bed: "B7",
    name: "Mary Atim",
    who: "F · 48",
    sex: "F",
    age: 48,
    dx: "T2DM with hyperglycaemia",
    nurseDx: "Diabetes, high sugar",
    day: 1,
    nurse: "D",
    lastVitalsMin: 480,
    vitals: [
      {
        d: "Sun 29",
        t: "16:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 142,
        dbp: 88,
        hr: 94,
        temp: 37,
        avpu: "A",
        by: "C",
      },
      {
        d: "Sun 29",
        t: "20:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 138,
        dbp: 86,
        hr: 92,
        temp: 36.9,
        avpu: "A",
        by: "C",
      },
      {
        d: "Mon 30",
        t: "00:00",
        rr: 17,
        spo2: 98,
        o2: false,
        sbp: 134,
        dbp: 84,
        hr: 90,
        temp: 36.8,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "04:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 136,
        dbp: 84,
        hr: 92,
        temp: 36.9,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "08:00",
        rr: 20,
        spo2: 96,
        o2: false,
        sbp: 132,
        dbp: 82,
        hr: 96,
        temp: 37.1,
        avpu: "A",
        by: "D",
      },
    ],
    dueMeds: [
      {
        id: "m2",
        name: "Insulin",
        route: "under the skin",
        time: "12:00",
        status: "due",
        highAlert: true,
      },
      {
        id: "m3",
        name: "Metformin",
        route: "by mouth",
        time: "13:00",
        status: "due",
        self: "pt",
      },
    ],
    fluids: [],
    glucose: [
      {
        d: "Sun 29",
        t: "16:00",
        value: 19.6,
        kind: "rand",
        by: "C",
      },
      {
        d: "Sun 29",
        t: "17:45",
        value: 16.8,
        kind: "preS",
        by: "C",
      },
      {
        d: "Sun 29",
        t: "21:30",
        value: 15.1,
        kind: "bed",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "03:00",
        value: 13,
        kind: "night",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "06:30",
        value: 12.4,
        kind: "preB",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "09:30",
        value: 14.2,
        kind: "post",
        by: "D",
      },
    ],
    ivFluids: [],
    labs: [
      {
        id: "p2-l1",
        test: "HbA1c",
        tube: "EDTA (purple top)",
        problem: 0,
        state: "sent",
        taken: "07:30",
        takenBy: "E",
        sent: "07:40",
        via: "with the porter",
      },
      {
        id: "p2-l2",
        test: "Kidney function",
        tube: "Serum (gold top)",
        problem: 0,
        state: "take",
        due: "12:00",
      },
    ],
    nursingCare: [
      {
        problem: "Blood sugar not steady",
        tag: "Risk of unstable blood glucose",
        relatedTo: "diabetes not yet controlled",
        shownBy: "high readings since admission",
        planProblem: 0,
        goal: "Blood sugar in the range the doctor set, with no low sugar",
        by: "Day 3 · Wed 2",
        dependsOn: [
          [0, 1],
          [0, 2],
          [0, 3],
        ],
        nursingCare: [
          "Make sure the meal is there before insulin",
          "Watch for low sugar: sweating, shaking, confusion",
        ],
        withOthers: [["Diabetic diet", "Dietitian"]],
        evaluations: [],
      },
      {
        problem: "Needs to learn insulin self-care",
        tag: "Deficient knowledge",
        relatedTo: "new to insulin",
        shownBy: "asks how to inject",
        goal: "Shows a safe injection and names the low-sugar signs (teach-back)",
        by: "Before discharge",
        nursingCare: [
          "Teach the injection, once a shift",
          "Teach low-sugar signs and what to do",
          "Teach daily foot checks",
        ],
        withOthers: [["Diabetes clinic follow-up", "Diabetes nurse"]],
        evaluations: [],
      },
    ],
    notes: [
      {
        at: "Sun 29 16:00",
        by: "X2",
        kind: "Admission clerking",
        text: "Thirst, passing a lot of urine and tiredness for 2 weeks. Working diagnosis: Type 2 diabetes mellitus with hyperglycaemia.",
      },
    ],
  },
  {
    id: "p3",
    bed: "B2",
    name: "Sarah Nakato",
    who: "F · 33",
    sex: "F",
    age: 33,
    dx: "Severe falciparum malaria",
    nurseDx: "Malaria",
    day: 3,
    nurse: "D",
    lastVitalsMin: 600,
    vitals: [
      {
        d: "Sat 28",
        t: "10:00",
        rr: 22,
        spo2: 96,
        o2: false,
        sbp: 104,
        dbp: 64,
        hr: 118,
        temp: 39.6,
        avpu: "A",
        by: "D",
      },
      {
        d: "Sat 28",
        t: "18:00",
        rr: 20,
        spo2: 96,
        o2: false,
        sbp: 108,
        dbp: 66,
        hr: 108,
        temp: 38.9,
        avpu: "A",
        by: "C",
      },
      {
        d: "Sun 29",
        t: "06:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 112,
        dbp: 70,
        hr: 100,
        temp: 38.2,
        avpu: "A",
        by: "E",
      },
      {
        d: "Sun 29",
        t: "18:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 114,
        dbp: 72,
        hr: 94,
        temp: 37.8,
        avpu: "A",
        by: "C",
      },
      {
        d: "Mon 30",
        t: "06:00",
        rr: 17,
        spo2: 98,
        o2: false,
        sbp: 116,
        dbp: 72,
        hr: 88,
        temp: 37.4,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "10:00",
        rr: 16,
        spo2: 98,
        o2: false,
        sbp: 118,
        dbp: 74,
        hr: 86,
        temp: 37.2,
        avpu: "A",
        by: "D",
      },
    ],
    dueMeds: [
      {
        id: "m4",
        name: "Artesunate",
        route: "IV",
        time: "12:00",
        status: "due",
      },
      {
        id: "m5",
        name: "Paracetamol",
        route: "by mouth",
        time: "12:00",
        status: "due",
        self: "pt",
      },
    ],
    fluids: [
      {
        t: "10:00",
        kind: "in",
        ml: 500,
        src: "iv",
      },
    ],
    glucose: [],
    ivFluids: [
      {
        fluid: "Sodium chloride 0.9%",
        how: "IV · rate as prescribed",
        over: "each bag over 6 h",
        bagMl: 500,
        bags: [
          {
            up: "Mon 30 04:00",
            by: "E",
            done: "Mon 30 10:00",
          },
        ],
      },
    ],
    labs: [
      {
        id: "p3-l1",
        test: "Blood smear for malaria parasites",
        tube: "EDTA (purple top)",
        problem: 0,
        state: "take",
        due: "11:00",
        why: "repeat, 48 h into treatment",
      },
      {
        id: "p3-l2",
        test: "Full blood count",
        tube: "EDTA (purple top)",
        problem: 0,
        state: "back",
        taken: "06:00",
        takenBy: "E",
        sent: "06:20",
        back: "09:10",
        result: "Anaemia",
        value: "Haemoglobin 7.9 g/dL",
        abnormal: true,
        nurseFlag: "Ronald, 11:05",
      },
      {
        id: "p3-l3",
        test: "Blood sugar (lab)",
        tube: "Fluoride (grey top)",
        problem: 0,
        state: "taken",
        taken: "10:00",
        takenBy: "D",
      },
    ],
    nursingCare: [],
    notes: [
      {
        at: "Sat 28 10:00",
        by: "X2",
        kind: "Admission clerking",
        text: "Fever, headache and vomiting for 3 days. Final diagnosis: Severe malaria (P. falciparum).",
      },
      {
        at: "Sun 29 10:15",
        by: "X1",
        kind: "Ward round",
        text: "Malaria: IV artesunate as prescribed; tablets once eating and drinking, on the doctor's decision. Repeat the blood smear. Watch for low sugar and drowsiness.",
      },
    ],
  },
  {
    id: "p4",
    bed: "B9",
    name: "John Okello",
    who: "M · 70",
    sex: "M",
    age: 70,
    dx: "Acute decompensated heart failure",
    nurseDx: "Heart failure",
    day: 4,
    nurse: "B",
    lastVitalsMin: 660,
    vitals: [
      {
        d: "Fri 27",
        t: "12:00",
        rr: 28,
        spo2: 89,
        o2: true,
        sbp: 104,
        dbp: 70,
        hr: 108,
        temp: 36.8,
        avpu: "A",
        by: "B",
      },
      {
        d: "Sat 28",
        t: "12:00",
        rr: 26,
        spo2: 91,
        o2: true,
        sbp: 106,
        dbp: 70,
        hr: 102,
        temp: 36.7,
        avpu: "A",
        by: "B",
      },
      {
        d: "Sun 29",
        t: "12:00",
        rr: 24,
        spo2: 93,
        o2: true,
        sbp: 108,
        dbp: 72,
        hr: 98,
        temp: 36.8,
        avpu: "A",
        by: "B",
      },
      {
        d: "Sun 29",
        t: "22:00",
        rr: 22,
        spo2: 94,
        o2: true,
        sbp: 110,
        dbp: 72,
        hr: 96,
        temp: 36.7,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "06:00",
        rr: 21,
        spo2: 95,
        o2: true,
        sbp: 112,
        dbp: 74,
        hr: 94,
        temp: 36.8,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "11:00",
        rr: 21,
        spo2: 95,
        o2: true,
        sbp: 112,
        dbp: 74,
        hr: 94,
        temp: 36.9,
        avpu: "A",
        by: "B",
      },
    ],
    dueMeds: [
      {
        id: "m6",
        name: "Furosemide",
        route: "IV",
        time: "12:00",
        status: "due",
      },
      {
        id: "m7",
        name: "Morphine",
        route: "by mouth",
        time: "12:30",
        status: "due",
        controlled: true,
      },
    ],
    fluids: [
      {
        t: "08:00",
        kind: "in",
        ml: 250,
      },
      {
        t: "10:00",
        kind: "out",
        ml: 400,
      },
      {
        t: "11:30",
        kind: "out",
        ml: 250,
        src: "urine",
      },
    ],
    glucose: [],
    ivFluids: [],
    labs: [
      {
        id: "p4-l1",
        test: "Kidney function and potassium",
        tube: "Serum (gold top)",
        problem: 0,
        state: "back",
        taken: "06:00",
        takenBy: "E",
        sent: "06:10",
        back: "08:20",
        result: "Hypokalaemia",
        value: "Potassium 3.1 mmol/L · creatinine 98 µmol/L",
        abnormal: true,
        seen: {
          by: "X1",
          t: "09:40",
          act: "Changed the plan",
        },
      },
    ],
    nursingCare: [
      {
        problem: "Too much fluid in the body",
        tag: "Excess fluid volume",
        relatedTo: "weak heart pump",
        shownBy: "breathless lying flat, swollen legs",
        planProblem: 0,
        goal: "More out than in each day, weight falling, less breathless",
        by: "Checked daily",
        dependsOn: [
          [0, 0],
          [0, 1],
          [0, 2],
          [0, 3],
          [0, 4],
        ],
        nursingCare: [
          "Sit upright; raise swollen legs when sitting",
          "Measure every drink and every urine",
          "Skin care on the swollen legs",
        ],
        withOthers: [],
        evaluations: [
          {
            t: "06:30",
            by: "E",
            st: "met",
            note: "150 ml more out than in overnight.",
          },
        ],
      },
      {
        problem: "Risk of pressure sores",
        tag: "Risk of pressure injury",
        relatedTo: "swollen legs, long hours in bed",
        shownBy: "risk only, skin intact",
        goal: "Skin stays intact",
        by: "Every shift",
        nursingCare: [
          "Turn or shift position every 2 hours",
          "Check heels and the lower back each shift",
          "Keep sheets dry and smooth",
        ],
        withOthers: [],
        evaluations: [],
      },
    ],
    notes: [
      {
        at: "Fri 27 12:00",
        by: "X2",
        kind: "Admission clerking",
        text: "Breathless lying flat and swollen legs for 1 week. Working diagnosis: Acute decompensated heart failure.",
      },
      {
        at: "Sat 28 10:15",
        by: "X1",
        kind: "Ward round",
        text: "Acute decompensated heart failure with fluid overload: Off-load with IV furosemide, fluid restriction, daily weight. Kidney function and potassium daily. Pain",
      },
      {
        at: "Sun 29 10:30",
        by: "X1",
        kind: "Ward round",
        text: "Still overloaded. IV furosemide twice daily, fluid restriction, daily weight. Echo.",
      },
    ],
  },
  {
    id: "p5",
    bed: "B11",
    name: "Peter Ssali",
    who: "M · 25",
    sex: "M",
    age: 25,
    dx: "Sickle cell vaso-occlusive crisis",
    nurseDx: "Sickle cell crisis",
    day: 1,
    nurse: "A",
    lastVitalsMin: 480,
    doctorCalledAt: "10:50",
    doctorCalledTo: "X3",
    vitals: [
      {
        d: "Mon 30",
        t: "00:00",
        rr: 20,
        spo2: 96,
        o2: false,
        sbp: 124,
        dbp: 78,
        hr: 108,
        temp: 37.9,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "04:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 122,
        dbp: 76,
        hr: 98,
        temp: 37.6,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "08:00",
        rr: 16,
        spo2: 98,
        o2: false,
        sbp: 120,
        dbp: 76,
        hr: 92,
        temp: 37.3,
        avpu: "A",
        by: "A",
      },
    ],
    dueMeds: [
      {
        id: "m8",
        name: "Morphine",
        route: "by mouth",
        time: "12:00",
        status: "due",
        controlled: true,
      },
      {
        id: "m9",
        name: "Folic acid",
        route: "by mouth",
        time: "12:00",
        status: "due",
        self: "rel",
      },
    ],
    fluids: [],
    glucose: [],
    ivFluids: [],
    labs: [
      {
        id: "p5-l1",
        test: "Full blood count",
        tube: "EDTA (purple top)",
        problem: 0,
        state: "back",
        taken: "08:00",
        takenBy: "A",
        sent: "08:10",
        back: "09:30",
        result: "Anaemia",
        value: "Haemoglobin 6.8 g/dL",
        abnormal: true,
        seen: {
          by: "X3",
          t: "09:45",
          act: "Called a senior",
        },
      },
      {
        id: "p5-l2",
        test: "Group and save",
        tube: "EDTA (pink top)",
        problem: 0,
        state: "taken",
        taken: "08:00",
        takenBy: "A",
      },
    ],
    nursingCare: [],
    notes: [
      {
        at: "Mon 30 00:00",
        by: "X2",
        kind: "Admission clerking",
        text: "Severe pain in the back and legs since last night. Final diagnosis: Sickle cell disease, vaso-occlusive crisis.",
      },
    ],
  },
  {
    id: "p6",
    bed: "B14",
    name: "Grace Namubiru",
    who: "F · 56",
    sex: "F",
    age: 56,
    dx: "AKI with hyperkalaemia",
    nurseDx: "Kidney injury",
    day: 2,
    nurse: "D",
    lastVitalsMin: 540,
    doctorCalledAt: "11:20",
    doctorCalledTo: "X2",
    vitals: [
      {
        d: "Sun 29",
        t: "09:00",
        rr: 20,
        spo2: 96,
        o2: false,
        sbp: 152,
        dbp: 94,
        hr: 92,
        temp: 36.8,
        avpu: "A",
        by: "D",
      },
      {
        d: "Sun 29",
        t: "17:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 146,
        dbp: 92,
        hr: 88,
        temp: 36.7,
        avpu: "A",
        by: "C",
      },
      {
        d: "Mon 30",
        t: "01:00",
        rr: 18,
        spo2: 97,
        o2: false,
        sbp: 142,
        dbp: 90,
        hr: 90,
        temp: 36.8,
        avpu: "A",
        by: "E",
      },
      {
        d: "Mon 30",
        t: "09:00",
        rr: 21,
        spo2: 96,
        o2: false,
        sbp: 140,
        dbp: 88,
        hr: 92,
        temp: 36.9,
        avpu: "A",
        by: "D",
      },
    ],
    dueMeds: [
      {
        id: "m10",
        name: "Potassium",
        route: "IV",
        time: "12:00",
        status: "due",
        highAlert: true,
      },
    ],
    fluids: [
      {
        t: "09:00",
        kind: "in",
        ml: 1000,
        src: "iv",
      },
      {
        t: "07:00",
        kind: "out",
        ml: 40,
        src: "urine",
      },
      {
        t: "09:00",
        kind: "out",
        ml: 45,
        src: "urine",
      },
      {
        t: "10:00",
        kind: "in",
        ml: 150,
        src: "oral",
      },
      {
        t: "11:00",
        kind: "out",
        ml: 35,
        src: "urine",
      },
    ],
    glucose: [
      {
        d: "Mon 30",
        t: "06:00",
        value: 6.4,
        kind: "preB",
        by: "E",
      },
    ],
    ivFluids: [
      {
        fluid: "Sodium chloride 0.9%",
        how: "IV · rate as prescribed",
        over: "each bag over 8 h",
        bagMl: 1000,
        bags: [
          {
            up: "Mon 30 01:00",
            by: "E",
            done: "Mon 30 09:00",
          },
          {
            up: "Mon 30 09:10",
            by: "D",
            done: null,
          },
        ],
      },
    ],
    labs: [
      {
        id: "p6-l1",
        test: "Potassium and kidney function",
        tube: "Serum (gold top)",
        problem: 0,
        state: "back",
        taken: "02:00",
        takenBy: "E",
        sent: "02:10",
        back: "11:30",
        result: "Hyperkalaemia",
        value: "Potassium 6.1 mmol/L · creatinine 310 µmol/L",
        abnormal: true,
        critical: true,
      },
      {
        id: "p6-l2",
        test: "Potassium and kidney function",
        tube: "Serum (gold top)",
        problem: 0,
        state: "take",
        due: "14:00",
        why: "every 12 hours",
      },
    ],
    nursingCare: [],
    notes: [
      {
        at: "Sun 29 09:00",
        by: "X2",
        kind: "Admission clerking",
        text: "Passing little urine and vomiting for 3 days, after diarrhoea. Working diagnosis: Pre-renal acute kidney injury with hyperkalaemia.",
      },
      {
        at: "Mon 30 02:40",
        by: "X2",
        kind: "On call review",
        text: "Urine low overnight. Fluid chart strict, repeat potassium and kidney function.",
      },
    ],
  },
];

/** "The nurse says" line; also shown as a nursing note stamped Mon 30 11:30. */
export const NURSE_SAYS: Record<PatientId, string> = {
  p1: "Breathing better than last night but still on oxygen. Coughing green sputum; sample due 12:00.",
  p2: "Sugars 13–19 since admission. Learning to inject.",
  p3: "Eating today, no fever since 06:00. Asks when she can go home.",
  p4: "Less breathless lying flat. 400 ml out since 08:00.",
  p5: "Pain 6 out of 10 at 08:00, 3 after the morphine.",
  p6: "Urine about 20 ml an hour since 09:00. Legs swollen.",
  p7: "New admission: no nursing handover yet.",
};

/** The encounter's diagnosis section as it stands today. */
export const ENCOUNTERS: Record<PatientId, Encounter> = {
  p1: {
    complaint: "Cough with green sputum and fever for 5 days; breathless for 2",
    status: "Working",
    diagnosis: "Community-acquired pneumonia, right lower lobe",
    associated: ["Type 2 diabetes", "Hypertension"],
    differentials: [
      {
        name: "Pulmonary tuberculosis",
        state: "open",
      },
      {
        name: "Heart failure",
        state: "excluded",
      },
    ],
  },
  p2: {
    complaint: "Thirst, passing a lot of urine and tiredness for 2 weeks",
    status: "Working",
    diagnosis: "Type 2 diabetes mellitus with hyperglycaemia",
    associated: ["Obesity"],
    differentials: [
      {
        name: "Diabetic ketoacidosis",
        state: "excluded",
      },
      {
        name: "Urinary tract infection",
        state: "open",
      },
    ],
  },
  p3: {
    complaint: "Fever, headache and vomiting for 3 days",
    status: "Final",
    diagnosis: "Severe malaria (P. falciparum)",
    associated: ["Anaemia"],
    differentials: [
      {
        name: "Bacterial meningitis",
        state: "excluded",
      },
      {
        name: "Typhoid fever",
        state: "excluded",
      },
    ],
  },
  p4: {
    complaint: "Breathless lying flat and swollen legs for 1 week",
    status: "Working",
    diagnosis: "Acute decompensated heart failure",
    associated: ["Hypertension", "Chronic kidney disease, stage 3"],
    differentials: [
      {
        name: "Pericardial effusion",
        state: "open",
      },
      {
        name: "Nephrotic syndrome",
        state: "excluded",
      },
    ],
  },
  p5: {
    complaint: "Severe pain in the back and legs since last night",
    status: "Final",
    diagnosis: "Sickle cell disease, vaso-occlusive crisis",
    associated: ["Anaemia"],
    differentials: [
      {
        name: "Acute chest syndrome",
        state: "open",
      },
      {
        name: "Osteomyelitis",
        state: "open",
      },
    ],
  },
  p6: {
    complaint: "Passing little urine and vomiting for 3 days, after diarrhoea",
    status: "Working",
    diagnosis: "Pre-renal acute kidney injury with hyperkalaemia",
    associated: ["Hypertension", "Type 2 diabetes"],
    differentials: [
      {
        name: "Obstructive uropathy",
        state: "open",
      },
      {
        name: "Drug-induced nephrotoxicity",
        state: "open",
      },
    ],
  },
  p7: {
    complaint: "In the admission clerking note",
    status: "Working",
    diagnosis: "Not yet recorded",
    associated: [],
    differentials: [],
  },
};

/** How the diagnosis changed, by day; lets the chart show it "as it stood" on an earlier day. */
export const DIAGNOSIS_EVENTS: Record<PatientId, DiagnosisEvent[]> = {
  p1: [
    {
      day: 0,
      t: "10:00",
      by: "X1",
      type: "excluded",
      name: "Heart failure",
      why: "JVP not raised, no peripheral oedema; normal cardiothoracic ratio on CXR",
    },
  ],
  p2: [
    {
      day: 0,
      t: "09:50",
      by: "X1",
      type: "excluded",
      name: "Diabetic ketoacidosis",
      why: "urine ketones negative, no Kussmaul breathing",
    },
  ],
  p3: [
    {
      day: -1,
      t: "10:00",
      by: "X1",
      type: "excluded",
      name: "Bacterial meningitis",
      why: "no meningism, no rash, GCS 15",
    },
    {
      day: -1,
      t: "10:00",
      by: "X1",
      type: "excluded",
      name: "Typhoid fever",
      why: "heavy parasitaemia on smear, defervescing",
    },
    {
      day: 0,
      t: "10:05",
      by: "X1",
      type: "confirmed",
      name: "Severe malaria (P. falciparum)",
      why: "positive blood smear and mRDT",
    },
  ],
  p4: [
    {
      day: -2,
      t: "10:15",
      by: "X1",
      type: "added",
      name: "Chronic kidney disease, stage 3",
      why: "chronically raised creatinine on previous results",
    },
    {
      day: -1,
      t: "10:30",
      by: "X1",
      type: "excluded",
      name: "Nephrotic syndrome",
      why: "trace proteinuria only",
    },
  ],
  p5: [
    {
      day: 0,
      t: "09:45",
      by: "X3",
      type: "confirmed",
      name: "Sickle cell disease, vaso-occlusive crisis",
      why: "known HbSS, typical vaso-occlusive pain",
    },
  ],
  p6: [
    {
      day: 0,
      t: "02:40",
      by: "X2",
      type: "refined",
      from: "Acute kidney injury",
      name: "Pre-renal acute kidney injury with hyperkalaemia",
      why: "K⁺ 6.1 mmol/L overnight",
    },
  ],
  p7: [],
};

export const HISTORIES: Record<PatientId, History> = {
  p1: {
    pmh: "Type 2 diabetes (5 years), hypertension",
    dh: "Metformin, amlodipine",
    al: "No known drug allergies",
    fh: "Mother had diabetes",
    sh: "Retired teacher, lives with his wife; ex-smoker (20 pack-years), no alcohol",
  },
  p2: {
    pmh: "Type 2 diabetes diagnosed 2 years ago, poor follow-up",
    dh: "Metformin, taken irregularly",
    al: "No known drug allergies",
    fh: "Father had diabetes",
    sh: "Market vendor, lives with her 3 children, no alcohol",
  },
  p3: {
    pmh: "No chronic illness",
    dh: "None",
    al: "No known drug allergies",
    fh: "Nothing relevant",
    sh: "Teacher in Mukono; uses a bed net irregularly",
  },
  p4: {
    pmh: "Hypertension (10 years), CKD stage 3, admitted with heart failure in 2025",
    dh: "Furosemide, enalapril, spironolactone",
    al: "No known drug allergies",
    fh: "Brother had a stroke",
    sh: "Farmer, lives with his wife; stopped alcohol 5 years ago",
  },
  p5: {
    pmh: "Sickle cell disease (HbSS), 2–3 crises a year",
    dh: "Folic acid; hydroxyurea, taken irregularly",
    al: "No known drug allergies",
    fh: "Sister has sickle cell disease",
    sh: "University student",
  },
  p6: {
    pmh: "Hypertension, type 2 diabetes",
    dh: "Enalapril, metformin; a herbal remedy last week",
    al: "No known drug allergies",
    fh: "Nothing relevant",
    sh: "Shopkeeper, lives with her husband",
  },
  p7: {
    pmh: "In the admission clerking note",
    dh: "In the admission clerking note",
    al: "In the admission clerking note",
    fh: "In the admission clerking note",
    sh: "In the admission clerking note",
  },
};

/** stable = tagged "from admission" (else "may change"). */
export const HISTORY_FIELDS: { key: keyof History; label: string; stable: boolean }[] = [
  {
    key: "pmh",
    label: "Past medical history",
    stable: true,
  },
  {
    key: "dh",
    label: "Drug history",
    stable: false,
  },
  {
    key: "al",
    label: "Allergies",
    stable: true,
  },
  {
    key: "fh",
    label: "Family history",
    stable: true,
  },
  {
    key: "sh",
    label: "Social history",
    stable: false,
  },
];

export const WEIGHTS: Partial<Record<PatientId, { kg: number; note: string }>> = {
  p1: {
    kg: 68,
    note: "weighed Sun 29",
  },
  p2: {
    kg: 82,
    note: "weighed Sun 29",
  },
  p3: {
    kg: 58,
    note: "weighed Sat 28",
  },
  p4: {
    kg: 74,
    note: "weighed today 06:00",
  },
  p5: {
    kg: 55,
    note: "weighed Mon 30",
  },
  p6: {
    kg: 66,
    note: "weighed today 06:00",
  },
};

/** Last urine before the fluid chart starts at 06:00. */
export const LAST_VOID_BEFORE_CHART: Partial<Record<PatientId, string>> = {
  p4: "06:00",
  p6: "06:00",
  p1: "06:00",
  p3: "06:00",
};

export const FLUID_LIMITS: Partial<Record<PatientId, { in: string; note: string }>> = {
  p4: {
    in: "Fluid restriction as written",
    note: "Aim: more out than in",
  },
  p6: {
    in: "Strict input and output",
    note: "Tell the doctor if urine is below the doctor's limit",
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Ward plan, round
// ---------------------------------------------------------------------------------------------------------------

/** Beds without a patient. Every other bed of WARD_PLAN is occupied by the patient whose `bed` matches. */
export const BED_STATES: Record<string, Exclude<BedState, "occupied">> = {
  B1: "free",
  B3: "cleaning",
  B5: "free",
  B6: "reserved",
  B8: "free",
  B10: "free",
  B12: "free",
};

export const BED_STATE_LABEL: Record<BedState, string> = {
  occupied: "In use",
  free: "Free",
  cleaning: "Cleaning",
  reserved: "Held",
};

/** The floor plan in its own units (760 × 420); a "CORRIDOR" caption sits at y = 275. */
export const WARD_PLAN: {
  width: number;
  height: number;
  rooms: PlanRoom[];
  beds: PlanBed[];
  fixtures: PlanFixture[];
} = {
  width: 760,
  height: 420,
  rooms: [
    {
      n: "Bay A",
      k: "bay",
      x: 20,
      y: 20,
      w: 340,
      h: 220,
    },
    {
      n: "Bay B",
      k: "bay",
      x: 400,
      y: 20,
      w: 340,
      h: 220,
    },
    {
      n: "Side room",
      k: "side",
      x: 20,
      y: 300,
      w: 150,
      h: 100,
      door: "top",
    },
    {
      n: "Toilets",
      k: "side",
      x: 620,
      y: 300,
      w: 120,
      h: 100,
      door: "top",
    },
  ],
  beds: [
    {
      l: "B1",
      x: 50,
      y: 30,
      w: 56,
      h: 92,
      head: "top",
    },
    {
      l: "B2",
      x: 150,
      y: 30,
      w: 56,
      h: 92,
      head: "top",
    },
    {
      l: "B3",
      x: 250,
      y: 30,
      w: 56,
      h: 92,
      head: "top",
    },
    {
      l: "B4",
      x: 50,
      y: 138,
      w: 56,
      h: 92,
      head: "bottom",
    },
    {
      l: "B5",
      x: 150,
      y: 138,
      w: 56,
      h: 92,
      head: "bottom",
    },
    {
      l: "B6",
      x: 250,
      y: 138,
      w: 56,
      h: 92,
      head: "bottom",
    },
    {
      l: "B7",
      x: 430,
      y: 30,
      w: 56,
      h: 92,
      head: "top",
    },
    {
      l: "B8",
      x: 530,
      y: 30,
      w: 56,
      h: 92,
      head: "top",
    },
    {
      l: "B9",
      x: 630,
      y: 30,
      w: 56,
      h: 92,
      head: "top",
    },
    {
      l: "B10",
      x: 430,
      y: 138,
      w: 56,
      h: 92,
      head: "bottom",
    },
    {
      l: "B11",
      x: 530,
      y: 138,
      w: 56,
      h: 92,
      head: "bottom",
    },
    {
      l: "B12",
      x: 630,
      y: 138,
      w: 56,
      h: 92,
      head: "bottom",
    },
    {
      l: "B14",
      x: 40,
      y: 322,
      w: 92,
      h: 56,
      head: "left",
    },
  ],
  fixtures: [
    {
      n: "Nurses’ station",
      x: 290,
      y: 318,
      w: 180,
      h: 44,
    },
    {
      n: "HW",
      x: 500,
      y: 325,
      w: 30,
      h: 30,
    },
    {
      n: "Resus",
      x: 540,
      y: 325,
      w: 56,
      h: 30,
    },
  ],
};

export const WARD_ROUND: {
  by: DoctorId;
  started: string;
  seen: Partial<Record<PatientId, string>>;
  now: PatientId | null;
} = {
  by: "X1",
  started: "09:30",
  seen: {
    p3: "10:05",
    p6: "10:20",
  },
  now: "p4",
};

export const ROUND_WORD: Record<"seen" | "now" | "todo", string> = {
  seen: "Seen on the round",
  now: "Being seen now",
  todo: "Not seen yet",
};

// ---------------------------------------------------------------------------------------------------------------
// Plan by problem, orders
// ---------------------------------------------------------------------------------------------------------------

export const PLAN_BY_PROBLEM: Record<PatientId, PlanProblem[]> = {
  p1: [
    {
      name: "Community-acquired pneumonia",
      summary:
        "Oxygen to target, IV antibiotic, chase the bloods. Review the chest X-ray when reported.",
      orders: [
        {
          kind: "obs",
          text: "Vitals 4-hourly",
          everyHours: 4,
        },
        {
          kind: "o2",
          text: "Oxygen to keep SpO₂ 94–98%",
        },
        {
          kind: "med",
          text: "Ceftriaxone IV, as prescribed",
          med: "Ceftriaxone",
        },
        {
          kind: "img",
          text: "Chest X-ray",
          status: "Done 09:00",
          note: "taken to X-ray 09:00 · report awaited",
        },
        {
          kind: "other",
          text: "Encourage oral fluids",
        },
      ],
    },
  ],
  p2: [
    {
      name: "Type 2 diabetes mellitus with hyperglycaemia",
      summary:
        "Sugar before meals and at bedtime, insulin as charted. Check kidney function before going on with metformin.",
      orders: [
        {
          kind: "obs",
          text: "Vitals 6-hourly",
          everyHours: 6,
        },
        {
          kind: "test",
          text: "Blood sugar before meals and at bedtime",
        },
        {
          kind: "med",
          text: "Insulin, as prescribed (high-alert, co-sign)",
          med: "Insulin",
        },
        {
          kind: "med",
          text: "Metformin, as prescribed",
          med: "Metformin",
        },
        {
          kind: "other",
          text: "Diabetic diet",
        },
      ],
    },
  ],
  p3: [
    {
      name: "Malaria",
      summary:
        "IV artesunate as prescribed; tablets once eating and drinking, on the doctor's decision. Repeat the blood smear. Watch for low sugar and drowsiness.",
      orders: [
        {
          kind: "obs",
          text: "Vitals 4-hourly",
          everyHours: 4,
        },
        {
          kind: "med",
          text: "Artesunate IV, as prescribed",
          med: "Artesunate",
        },
        {
          kind: "med",
          text: "Paracetamol, as prescribed",
          med: "Paracetamol",
        },
        {
          kind: "other",
          text: "Encourage oral fluids and food",
        },
      ],
    },
  ],
  p4: [
    {
      name: "Acute decompensated heart failure with fluid overload",
      summary:
        "Off-load with IV furosemide, fluid restriction, daily weight. Kidney function and potassium daily.",
      orders: [
        {
          kind: "obs",
          text: "Vitals 4-hourly",
          everyHours: 4,
        },
        {
          kind: "med",
          text: "Furosemide IV, as prescribed",
          med: "Furosemide",
        },
        {
          kind: "other",
          text: "Fluid restriction as written",
        },
        {
          kind: "other",
          text: "Daily weight, same scale, before breakfast",
        },
        {
          kind: "fluid",
          text: "Strict fluid chart",
        },
      ],
    },
    {
      name: "Pain",
      orders: [
        {
          kind: "med",
          text: "Morphine by mouth, as prescribed (controlled drug)",
          med: "Morphine",
        },
      ],
    },
  ],
  p5: [
    {
      name: "Sickle cell vaso-occlusive crisis",
      orders: [
        {
          kind: "obs",
          text: "Vitals 4-hourly",
          everyHours: 4,
        },
        {
          kind: "med",
          text: "Morphine by mouth, as prescribed (controlled drug)",
          med: "Morphine",
        },
        {
          kind: "med",
          text: "Folic acid, as prescribed",
          med: "Folic acid",
        },
        {
          kind: "fluid",
          text: "Fluid chart",
        },
      ],
    },
  ],
  p6: [
    {
      name: "Acute kidney injury",
      summary:
        "Strict fluid chart. Potassium and kidney function every 12 hours; call if urine stays low.",
      orders: [
        {
          kind: "obs",
          text: "Vitals 4-hourly",
          everyHours: 4,
        },
        {
          kind: "med",
          text: "Potassium IV, as prescribed (high-alert)",
          med: "Potassium",
        },
        {
          kind: "fluid",
          text: "Strict fluid chart",
        },
      ],
    },
  ],
  p7: [],
};

export const ORDER_DECISIONS: Option<"keep" | "change" | "stop">[] = [
  {
    value: "keep",
    label: "Keep",
  },
  {
    value: "change",
    label: "Change",
  },
  {
    value: "stop",
    label: "Stop",
  },
];

/** The Order dialog's tick lists. */
export const ORDER_CATALOGUE: { test: string[]; img: string[]; nurse: string[]; obs: string[] } = {
  test: [
    "Full blood count",
    "Kidney function",
    "Liver tests",
    "Blood culture",
    "Malaria test",
    "Blood sugar",
    "Urine dipstick",
    "Group and save",
  ],
  img: ["Chest X-ray", "Abdominal ultrasound", "CT head", "Echo", "ECG"],
  nurse: [
    "Strict fluid chart",
    "Daily weight",
    "Turn 2-hourly",
    "Nil by mouth",
    "Oxygen to keep SpO₂ 94–98%",
  ],
  obs: ["Vitals hourly", "Vitals 2-hourly", "Vitals 4-hourly", "Neuro checks hourly"],
};

/** Tube for an ordered test; anything else is "Serum (gold top)". */
export const SAMPLE_TUBES: Record<string, string> = {
  "Full blood count": "EDTA (purple top)",
  "Group and save": "EDTA (pink top)",
  "Blood culture": "Culture bottles",
  "Blood sugar": "Fluoride (grey top)",
  "Malaria test": "EDTA (purple top)",
  "Urine dipstick": "Urine pot",
};

export const DEFAULT_TUBE = "Serum (gold top)";

export const PROBLEM_CHIPS: string[] = [
  "Hypokalaemia",
  "Hyperkalaemia",
  "Anaemia",
  "Acute kidney injury",
  "Hypertension",
  "Hospital-acquired pneumonia",
  "Pressure injury",
  "Delirium",
  "Hypovolaemia",
];

/** Stopping a medicine order from the plan (default "No longer needed"). */
export const ORDER_STOP_REASONS: string[] = [
  "Course finished",
  "Changed to tablets",
  "Side effect",
  "No longer needed",
];

// ---------------------------------------------------------------------------------------------------------------
// Treatment chart
// ---------------------------------------------------------------------------------------------------------------

export const TREATMENT_CHARTS: Record<PatientId, TreatmentChart> = {
  p1: {
    regular: [
      {
        name: "Ceftriaxone",
        route: "IV",
        frequency: "Once daily",
        times: ["12:00"],
        start: "Sun 29",
        by: "X2",
      },
    ],
    asNeeded: [
      {
        name: "Paracetamol",
        route: "by mouth",
        why: "For fever or pain · at least 4 h apart",
        by: "X2",
        given: [
          {
            d: "Mon 30",
            t: "02:00",
            by: "E",
          },
        ],
      },
    ],
    onceOnly: [
      {
        name: "Furosemide",
        route: "IV",
        d: "Sun 29",
        t: "10:30",
        by: "X3",
        status: "given",
        givenBy: "D",
      },
    ],
  },
  p2: {
    regular: [
      {
        name: "Insulin",
        route: "under the skin",
        frequency: "Before meals",
        times: ["07:00", "12:00", "18:00"],
        start: "Sun 29",
        by: "X2",
        highAlert: true,
      },
      {
        name: "Metformin",
        route: "by mouth",
        frequency: "With lunch and supper",
        times: ["13:00", "19:00"],
        start: "Sun 29",
        by: "X2",
      },
    ],
    asNeeded: [
      {
        name: "Glucose 50%",
        route: "IV",
        why: "For sugar 3.9 or below, per protocol",
        by: "X2",
        given: [],
      },
    ],
    onceOnly: [],
  },
  p3: {
    regular: [
      {
        name: "Artesunate",
        route: "IV",
        frequency: "Every 12 hours",
        times: ["00:00", "12:00"],
        start: "Sat 28",
        by: "X3",
      },
      {
        name: "Paracetamol",
        route: "by mouth",
        frequency: "Three times daily",
        times: ["06:00", "12:00", "18:00"],
        start: "Sat 28",
        by: "X3",
      },
      {
        name: "Artemether-lumefantrine",
        route: "by mouth",
        frequency: "Twice daily for 3 days",
        times: ["20:00"],
        start: "Mon 30",
        by: "X3",
      },
    ],
    asNeeded: [],
    onceOnly: [],
  },
  p4: {
    regular: [
      {
        name: "Furosemide",
        route: "IV",
        frequency: "Twice daily",
        times: ["06:00", "12:00"],
        start: "Fri 27",
        by: "X1",
      },
      {
        name: "Morphine",
        route: "by mouth",
        frequency: "Every 6 hours",
        times: ["00:30", "06:30", "12:30", "18:30"],
        start: "Sat 28",
        by: "X1",
        controlled: true,
      },
    ],
    asNeeded: [],
    onceOnly: [],
  },
  p5: {
    regular: [
      {
        name: "Morphine",
        route: "by mouth",
        frequency: "Every 6 hours",
        times: ["00:00", "06:00", "12:00", "18:00"],
        start: "Mon 30",
        by: "X3",
        controlled: true,
      },
      {
        name: "Folic acid",
        route: "by mouth",
        frequency: "Once daily",
        times: ["12:00"],
        start: "Mon 30",
        by: "X3",
      },
    ],
    asNeeded: [
      {
        name: "Paracetamol",
        route: "by mouth",
        why: "For pain · at least 4 h apart",
        by: "X3",
        given: [],
      },
    ],
    onceOnly: [],
  },
  p6: {
    regular: [
      {
        name: "Potassium",
        route: "IV",
        frequency: "Once daily, over 4 hours",
        times: ["12:00"],
        start: "Sun 29",
        by: "X2",
        highAlert: true,
      },
    ],
    asNeeded: [],
    onceOnly: [],
  },
  p7: { regular: [], asNeeded: [], onceOnly: [] },
};

/** Prescriptions written by an intern; countersigned false = the nurse cannot give it yet. */
export const RX_WAITING: {
  patient: PatientId;
  name: string;
  by: DoctorId;
  at: string;
  countersigned: boolean;
}[] = [
  {
    patient: "p3",
    name: "Artemether-lumefantrine",
    by: "X3",
    at: "11:12",
    countersigned: false,
  },
];

/** Columns of the regular-medicines grid. */
export const TX_DAYS: DayKey[] = ["Sun 29", "Mon 30", "Tue 1"];

/** Past doses that were not given. */
export const TX_EXCEPTIONS: {
  patient: PatientId;
  name: string;
  d: DayKey;
  t: string;
  code: string;
}[] = [
  {
    patient: "p3",
    name: "Paracetamol",
    d: "Mon 30",
    t: "06:00",
    code: "R",
  },
  {
    patient: "p2",
    name: "Metformin",
    d: "Sun 29",
    t: "19:00",
    code: "V",
  },
];

export const NOT_GIVEN_CODES: Record<string, string> = {
  A: "Absent from the ward",
  F: "Fasting / nil by mouth",
  R: "Refused",
  V: "Vomiting",
  N: "Not available",
  W: "Withheld (reason recorded)",
};

/** "Before giving: N checks" on the chart (the count is what the doctor sees). */
export const SPECIAL_CHECKS: Record<string, string[]> = {
  Insulin: [
    "Blood glucose checked within the last hour",
    "The meal is here (or the doctor's plan for nil by mouth is followed)",
    "A second nurse has checked the dose",
  ],
  Morphine: [
    "A witness on duty is checking the controlled drug",
    "Breathing and drowsiness checked before giving",
    "Pain score recorded",
  ],
  Potassium: [
    "Given by infusion pump, never as a push",
    "Latest potassium result is within the doctor's range",
    "The line is running well",
  ],
  Furosemide: ["Weighed today, same scale", "Urine output being measured", "BP checked, not low"],
};

/** Example bands; labels read "≤ 3.9", "4–10", "10.1–14", "14.1–18", "> 18". */
export const INSULIN_CORRECTION: { from: number; to: number; text: string }[] = [
  {
    from: 0,
    to: 3.9,
    text: "Do not give insulin. Treat the low sugar per the protocol and tell the doctor.",
  },
  {
    from: 4,
    to: 10,
    text: "No correction dose.",
  },
  {
    from: 10.1,
    to: 14,
    text: "Add the correction dose for this band from the doctor's scale.",
  },
  {
    from: 14.1,
    to: 18,
    text: "Add the correction dose for this band from the doctor's scale.",
  },
  {
    from: 18.1,
    to: 99,
    text: "Add the correction dose for this band and tell the doctor.",
  },
];

export const RX_STOP_REASONS: string[] = [
  "Course finished",
  "Changed to tablets",
  "Side effect",
  "No longer needed",
  "Wrong medicine",
];

/** Treatments marked on the vital-sign trend. */
export const TREATMENT_EVENTS: Record<PatientId, { d: DayKey; t: string; label: string }[]> = {
  p1: [
    {
      d: "Sun 29",
      t: "10:30",
      label: "Oxygen started",
    },
    {
      d: "Sun 29",
      t: "12:00",
      label: "Ceftriaxone",
    },
  ],
  p2: [
    {
      d: "Sun 29",
      t: "18:00",
      label: "Insulin",
    },
    {
      d: "Mon 30",
      t: "07:00",
      label: "Insulin",
    },
  ],
  p3: [
    {
      d: "Sat 28",
      t: "12:00",
      label: "Artesunate",
    },
    {
      d: "Sat 28",
      t: "20:00",
      label: "Paracetamol",
    },
    {
      d: "Sun 29",
      t: "12:00",
      label: "Artesunate",
    },
    {
      d: "Mon 30",
      t: "00:00",
      label: "Artesunate",
    },
  ],
  p4: [
    {
      d: "Fri 27",
      t: "12:00",
      label: "Oxygen started",
    },
    {
      d: "Sat 28",
      t: "08:00",
      label: "Furosemide",
    },
    {
      d: "Sun 29",
      t: "08:00",
      label: "Furosemide",
    },
    {
      d: "Mon 30",
      t: "08:00",
      label: "Furosemide",
    },
  ],
  p5: [
    {
      d: "Mon 30",
      t: "00:30",
      label: "Morphine",
    },
    {
      d: "Mon 30",
      t: "06:30",
      label: "Morphine",
    },
  ],
  p6: [],
  p7: [],
};

/** Which trend a treatment marker shows on. */
export const TREATMENT_BEARS_ON: Record<string, string[]> = {
  "Oxygen started": ["spo2", "rr"],
  Insulin: ["sugar"],
  Metformin: ["sugar"],
  Ceftriaxone: ["temp", "hr"],
  Artesunate: ["temp", "hr"],
  Paracetamol: ["temp"],
  Furosemide: ["sbp", "rr"],
  Morphine: ["hr", "rr"],
  "Magnesium sulfate": ["sbp", "rr"],
  Potassium: ["hr"],
};

// ---------------------------------------------------------------------------------------------------------------
// Calls, jobs, reviews, results, discharge, handover
// ---------------------------------------------------------------------------------------------------------------

export const DOCTOR_CALLS: DoctorCall[] = [
  {
    id: "d1",
    patient: "p1",
    from: "B",
    to: "X2",
    atMin: 698,
    urgency: "now",
    why: "Score 7, breathing faster, SpO₂ 92% on oxygen",
    state: "open",
  },
  {
    id: "d2",
    patient: "p6",
    from: "D",
    to: "X2",
    atMin: 680,
    urgency: "30",
    why: "Urine about 20 ml an hour for 2 hours",
    state: "open",
  },
  {
    id: "d5",
    patient: "p6",
    from: "X1",
    fromDoctor: true,
    to: "X0",
    atMin: 702,
    urgency: "30",
    why: "Refractory hyperkalaemia in AKI, needs haemodialysis today; renal unit has no slot",
    state: "open",
  },
  {
    id: "d4",
    patient: "p5",
    from: "A",
    to: "X3",
    atMin: 650,
    urgency: "free",
    why: "Pain back to 6 out of 10",
    state: "done",
    answer: "Advice",
    note: "Give the as-needed paracetamol; I will see him on the round",
    doneAt: "10:56",
  },
];

export const URGENCY_LABEL: Record<Urgency, string> = {
  "30": "Within 30 min",
  now: "Now",
  free: "When free",
};

export const URGENCY_ORDER: Urgency[] = ["now", "30", "free"];

/** "Try a call from a nurse" picks one at random. */
export const SIM_CALL_REASONS: string[] = [
  "Score went up",
  "Low urine output",
  "New fever",
  "Pain not controlled",
  "Result back abnormal",
  "Family asking to talk to a doctor",
  "Cannula out, IV medicines due",
];

export const CALL_UP_REASONS: string[] = [
  "Getting worse despite treatment",
  "Needs a decision above my grade",
  "May need ICU or HDU",
  "Not sure of the diagnosis",
  "Family asking for a senior",
];

export const ADVICE_GROUPS: Record<string, string[]> = {
  Monitor: [
    "Repeat vitals in 30 minutes",
    "Repeat vitals in 1 hour",
    "Keep a strict fluid chart",
    "Measure urine output hourly",
    "Do neuro observations hourly",
  ],
  Treat: [
    "Give the as-needed medicine on the chart",
    "Oxygen to keep SpO₂ 94–98%",
    "Keep nil by mouth",
    "Sit the patient up",
    "Hold the next dose until I review",
  ],
  Investigate: [
    "Repeat potassium now",
    "ECG now",
    "Capillary blood glucose now",
    "Blood cultures",
    "Urine dipstick",
  ],
  "Call me back if": [
    "NEWS2 rises to 7 or more",
    "SpO₂ below 92%",
    "Urine below 30 ml an hour",
    "Systolic BP below 90",
    "New confusion or drowsiness",
  ],
};

/** Ticking these under Investigate also orders the test. */
export const ADVICE_TESTS: Record<string, string> = {
  "Repeat potassium now": "Potassium and kidney function",
  "Capillary blood glucose now": "Blood sugar",
  "Blood cultures": "Blood culture",
  "Urine dipstick": "Urine dipstick",
};

export const ADVICE_SEE: { value: string; label: string; says: string }[] = [
  {
    value: "now",
    label: "Coming now",
    says: "I am coming now.",
  },
  {
    value: "30",
    label: "Within 30 min",
    says: "I will come within 30 minutes.",
  },
  {
    value: "round",
    label: "On the round",
    says: "I will see the patient on the round.",
  },
  {
    value: "no",
    label: "No need to see",
    says: "I do not need to see the patient now.",
  },
];

export const JOBS: Job[] = [
  {
    id: "j1",
    patient: "p1",
    text: "Chase the chest X-ray report",
    who: "X3",
    from: "round 09:40",
  },
  {
    id: "j2",
    patient: "p3",
    text: "Repeat the blood smear at 48 hours",
    who: "X3",
    from: "round 10:05",
  },
  {
    id: "j3",
    patient: "p6",
    text: "Review the fluid chart at 14:00",
    who: "X2",
    from: "round 10:20",
  },
  {
    id: "j4",
    patient: "p4",
    text: "Fill the echo request form",
    who: "X3",
    from: "round 11:10",
  },
  {
    id: "j5",
    patient: "p2",
    text: "Refer to the diabetes educator",
    who: "X3",
    from: "round 09:50",
    done: "10:30",
  },
];

export const JOB_CHIPS: string[] = [
  "Take bloods",
  "Put in a cannula",
  "Chase a result",
  "Fill a request form",
  "Book a scan",
  "Talk to the family",
  "Refer to another team",
  "Write the discharge summary",
];

/** Round-note tags and the Note dialog's "Tap any". */
export const NOTE_CHIPS: string[] = [
  "Improving",
  "No change",
  "Getting worse",
  "Plan unchanged",
  "For discharge tomorrow",
  "Family updated",
  "Ceiling of care agreed",
];

export const NOTE_KINDS: string[] = ["Ward review", "Plan change", "Family meeting", "Procedure"];

export const REVIEWS: Review[] = [
  {
    id: "v1",
    dir: "out",
    patient: "p4",
    to: "Cardiology",
    question: "Echo and advice on heart failure treatment",
    urgency: "Today",
    at: "10:45",
    by: "X1",
    state: "Accepted",
    reply: "Will see him after clinic, about 15:00",
  },
  {
    id: "v2",
    dir: "out",
    patient: "p6",
    to: "Renal team",
    question: "AKI with K⁺ 6.1 mmol/L: is there an indication for haemodialysis today?",
    urgency: "Within 4 hours",
    at: "11:35",
    by: "X2",
    state: "Sent",
  },
  {
    id: "v3",
    dir: "in",
    name: "David Ouma",
    who: "M · 52",
    bed: "S12",
    where: "Ward 5 · General surgery",
    from: "Surgical team",
    question: "Day 2 after a laparotomy, known diabetic, sugars 18–22: please advise on insulin",
    urgency: "Today",
    at: "09:40",
    state: "New",
  },
];

export const REVIEW_ANSWERS: Option[] = [
  {
    value: "Coming to see the patient within the hour",
    label: "Coming within the hour",
  },
  {
    value: "Coming to see the patient this afternoon",
    label: "This afternoon",
  },
  {
    value: "Coming to see the patient tomorrow morning",
    label: "Tomorrow morning",
  },
  {
    value: "Advice only, see below",
    label: "Advice only",
  },
];

export const REVIEW_TEAMS: string[] = [
  "General surgery",
  "Cardiology",
  "Renal team",
  "Neurology",
  "Anaesthesia and ICU",
  "Obstetrics",
  "Psychiatry",
  "Physiotherapy",
  "Nutrition",
];

export const REVIEW_URGENCY: string[] = ["Now", "Within 4 hours", "Today", "Routine"];

/** "Their reply ▸" stands in for the other team: renal for "Renal team", other for anyone else. */
export const REVIEW_SIM_REPLY: { renal: string; other: string } = {
  renal: "Dialysis slot at 16:00 if potassium stays above 6; repeat it at 14:00",
  other: "Seen; fit for anaesthesia, team aware",
};

export const RESULT_ACTIONS: string[] = [
  "No change needed",
  "Changed the plan",
  "Treated it now",
  "Will discuss on the round",
];

export const RESULT_ALSO: string[] = [
  "Repeat the test",
  "Told the nurse",
  "Told the patient",
  "Called a senior",
];

export const PENDING_LABEL: Record<"take" | "taken" | "sent", string> = {
  take: "Pending · sample to take",
  taken: "Pending · taken, not sent",
  sent: "Pending · at the lab",
};

/** Full panels for results that are back; matched to a LabTest by patient + test name. */
export const LAB_PANELS: {
  patient: PatientId;
  test: string;
  rows: { name: string; value: number }[];
}[] = [
  {
    patient: "p1",
    test: "Full blood count",
    rows: [
      {
        name: "White cells",
        value: 16.2,
      },
      {
        name: "Neutrophils",
        value: 13.1,
      },
      {
        name: "Lymphocytes",
        value: 1.8,
      },
      {
        name: "Haemoglobin",
        value: 13.4,
      },
      {
        name: "MCV",
        value: 88,
      },
      {
        name: "Platelets",
        value: 312,
      },
    ],
  },
  {
    patient: "p3",
    test: "Full blood count",
    rows: [
      {
        name: "White cells",
        value: 6.8,
      },
      {
        name: "Neutrophils",
        value: 4.1,
      },
      {
        name: "Lymphocytes",
        value: 2,
      },
      {
        name: "Haemoglobin",
        value: 7.9,
      },
      {
        name: "MCV",
        value: 82,
      },
      {
        name: "Platelets",
        value: 96,
      },
    ],
  },
  {
    patient: "p4",
    test: "Kidney function and potassium",
    rows: [
      {
        name: "Sodium",
        value: 134,
      },
      {
        name: "Potassium",
        value: 3.1,
      },
      {
        name: "Chloride",
        value: 99,
      },
      {
        name: "Urea",
        value: 9.8,
      },
      {
        name: "Creatinine",
        value: 98,
      },
      {
        name: "eGFR",
        value: 66,
      },
    ],
  },
  {
    patient: "p5",
    test: "Full blood count",
    rows: [
      {
        name: "White cells",
        value: 13.5,
      },
      {
        name: "Neutrophils",
        value: 9,
      },
      {
        name: "Lymphocytes",
        value: 3.6,
      },
      {
        name: "Haemoglobin",
        value: 6.8,
      },
      {
        name: "MCV",
        value: 84,
      },
      {
        name: "Platelets",
        value: 420,
      },
    ],
  },
  {
    patient: "p6",
    test: "Potassium and kidney function",
    rows: [
      {
        name: "Sodium",
        value: 133,
      },
      {
        name: "Potassium",
        value: 6.1,
      },
      {
        name: "Chloride",
        value: 101,
      },
      {
        name: "Urea",
        value: 24.5,
      },
      {
        name: "Creatinine",
        value: 310,
      },
      {
        name: "eGFR",
        value: 14,
      },
    ],
  },
];

/** Example adult ranges; sex-specific where F and M differ. */
export const LAB_REFERENCE: LabReference[] = [
  {
    name: "White cells",
    unit: "×10⁹/L",
    low: {
      F: 4,
      M: 4,
    },
    high: {
      F: 11,
      M: 11,
    },
    criticalLow: 1,
    criticalHigh: 30,
  },
  {
    name: "Neutrophils",
    unit: "×10⁹/L",
    low: {
      F: 2,
      M: 2,
    },
    high: {
      F: 7.5,
      M: 7.5,
    },
    criticalLow: 0.5,
    criticalHigh: null,
  },
  {
    name: "Lymphocytes",
    unit: "×10⁹/L",
    low: {
      F: 1,
      M: 1,
    },
    high: {
      F: 4,
      M: 4,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "Haemoglobin",
    unit: "g/dL",
    low: {
      F: 12,
      M: 13,
    },
    high: {
      F: 16,
      M: 17,
    },
    criticalLow: 7,
    criticalHigh: null,
  },
  {
    name: "MCV",
    unit: "fL",
    low: {
      F: 80,
      M: 80,
    },
    high: {
      F: 100,
      M: 100,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "Platelets",
    unit: "×10⁹/L",
    low: {
      F: 150,
      M: 150,
    },
    high: {
      F: 400,
      M: 400,
    },
    criticalLow: 50,
    criticalHigh: 1000,
  },
  {
    name: "Sodium",
    unit: "mmol/L",
    low: {
      F: 135,
      M: 135,
    },
    high: {
      F: 145,
      M: 145,
    },
    criticalLow: 120,
    criticalHigh: 155,
  },
  {
    name: "Potassium",
    unit: "mmol/L",
    low: {
      F: 3.5,
      M: 3.5,
    },
    high: {
      F: 5.1,
      M: 5.1,
    },
    criticalLow: 2.5,
    criticalHigh: 6,
  },
  {
    name: "Chloride",
    unit: "mmol/L",
    low: {
      F: 98,
      M: 98,
    },
    high: {
      F: 107,
      M: 107,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "Urea",
    unit: "mmol/L",
    low: {
      F: 2.5,
      M: 2.5,
    },
    high: {
      F: 7.8,
      M: 7.8,
    },
    criticalLow: null,
    criticalHigh: 30,
  },
  {
    name: "Creatinine",
    unit: "µmol/L",
    low: {
      F: 45,
      M: 60,
    },
    high: {
      F: 90,
      M: 110,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "eGFR",
    unit: "mL/min/1.73m²",
    low: {
      F: 90,
      M: 90,
    },
    high: {
      F: null,
      M: null,
    },
    criticalLow: 15,
    criticalHigh: null,
  },
  {
    name: "ALT",
    unit: "U/L",
    low: {
      F: 7,
      M: 7,
    },
    high: {
      F: 35,
      M: 45,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "AST",
    unit: "U/L",
    low: {
      F: 10,
      M: 10,
    },
    high: {
      F: 35,
      M: 35,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "ALP",
    unit: "U/L",
    low: {
      F: 30,
      M: 30,
    },
    high: {
      F: 130,
      M: 130,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "Total bilirubin",
    unit: "µmol/L",
    low: {
      F: 0,
      M: 0,
    },
    high: {
      F: 21,
      M: 21,
    },
    criticalLow: null,
    criticalHigh: null,
  },
  {
    name: "Albumin",
    unit: "g/L",
    low: {
      F: 35,
      M: 35,
    },
    high: {
      F: 50,
      M: 50,
    },
    criticalLow: null,
    criticalHigh: null,
  },
];

export const DISCHARGES: Discharge[] = [
  {
    patient: "p3",
    state: "waiting",
    by: "X3",
    at: "11:15",
  },
];

export const DISCHARGE_STATE_LABEL: Record<Discharge["state"], string> = {
  draft: "Discharge started",
  waiting: "Discharge waiting for a senior",
  signed: "Discharge signed",
};

export const DISCHARGE_OPTIONS = {
  steps: ["Readiness", "Diagnoses", "Medicines", "Follow-up", "Advice"],
  fitToGo: [
    "Afebrile for 24 hours",
    "Eating and drinking",
    "Mobile as before admission",
    "Pain controlled on oral medicines",
    "Understands the plan",
    "Carer able to help at home",
  ],
  types: [
    {
      value: "home",
      label: "Home",
    },
    {
      value: "transfer",
      label: "Transfer to another facility",
    },
    {
      value: "ama",
      label: "Against medical advice",
    },
    {
      value: "died",
      label: "Died",
    },
  ],
  conditions: [
    {
      value: "Improved",
      label: "Improved",
    },
    {
      value: "Stable",
      label: "Stable",
    },
    {
      value: "Unchanged",
      label: "Unchanged",
    },
    {
      value: "Worse",
      label: "Worse",
    },
  ],
  course: [
    "Improved on treatment",
    "IV-to-oral switch",
    "Required supplemental oxygen",
    "Transfused",
    "Reviewed by another specialty",
    "Complication during admission",
  ],
  medChoices: [
    {
      value: "continue",
      label: "Continue at home",
    },
    {
      value: "stop",
      label: "Stop",
    },
  ],
  preAdmission: [
    {
      value: "restart",
      label: "Restart as before",
    },
    {
      value: "review",
      label: "Review at clinic",
    },
    {
      value: "stop",
      label: "Stop",
    },
  ],
  newMedicines: [
    "Artemether-lumefantrine",
    "Amoxicillin",
    "Paracetamol",
    "Omeprazole",
    "Folic acid",
    "Ferrous sulphate",
    "Furosemide",
    "Enalapril",
    "Metformin",
  ],
  followUpWhere: [
    "Medical clinic",
    "Diabetes clinic",
    "Heart clinic",
    "Kidney clinic",
    "Sickle cell clinic",
    "Chronic care (HIV) clinic",
    "Health centre near home",
  ],
  followUpWhen: ["1 week", "2 weeks", "1 month", "3 months"],
  repeatTests: [
    "Kidney function",
    "Potassium",
    "Full blood count",
    "Blood sugar",
    "Malaria smear",
    "Chest X-ray",
  ],
  comeBackIf: [
    "Fever comes back",
    "Short of breath",
    "Vomiting, cannot keep medicines down",
    "Heavy bleeding",
    "Very sleepy or confused",
    "Passing very little urine",
    "Chest pain",
  ],
  taught: [
    "Medicines: what each is for",
    "Warning signs",
    "Diet and fluids",
    "Follow-up date and place",
    "Insulin injection (teach-back)",
  ],
  languages: ["English", "Luganda", "Runyankole"],
} as const;

export const HANDOVER_WATCH: Option<"stable" | "watch" | "sick" | "ceiling">[] = [
  {
    value: "stable",
    label: "Stable",
  },
  {
    value: "watch",
    label: "Watch closely",
  },
  {
    value: "sick",
    label: "Sick · may need HDU",
  },
  {
    value: "ceiling",
    label: "Ceiling of care agreed",
  },
];

export const HANDOVER_IFS: string[] = [
  "If NEWS2 ≥ 7: review and call the SHO",
  "If UO < 30 ml/h: review fluid balance",
  "If hyperkalaemic: ECG and treat per protocol",
  "If febrile: blood cultures before the next antibiotic dose",
  "If BP ≥ 160/110: review now",
  "Chase the result tonight",
];

export const HANDOVER = { time: "16:30", onCallHours: "17:00–08:00" } as const;

// ---------------------------------------------------------------------------------------------------------------
// Prescribing (examples; no dose is ever suggested)
// ---------------------------------------------------------------------------------------------------------------

export const DRUG_CLASSES: { name: string; drugs: string[] }[] = [
  {
    name: "Cephalosporins, third generation",
    drugs: ["Ceftriaxone", "Ceftazidime"],
  },
  {
    name: "Penicillins",
    drugs: ["Amoxicillin", "Benzylpenicillin"],
  },
  {
    name: "Penicillins with beta-lactamase inhibitor",
    drugs: ["Amoxicillin-clavulanic acid", "Piperacillin-tazobactam"],
  },
  {
    name: "Macrolides",
    drugs: ["Azithromycin", "Erythromycin"],
  },
  {
    name: "Nitroimidazoles",
    drugs: ["Metronidazole"],
  },
  {
    name: "Antimalarials",
    drugs: ["Artesunate", "Artemether-lumefantrine", "Quinine"],
  },
  {
    name: "Analgesics",
    drugs: ["Paracetamol", "Ibuprofen", "Morphine"],
  },
  {
    name: "Loop diuretics",
    drugs: ["Furosemide"],
  },
  {
    name: "Aldosterone antagonists",
    drugs: ["Spironolactone"],
  },
  {
    name: "ACE inhibitors",
    drugs: ["Enalapril", "Captopril"],
  },
  {
    name: "Insulins",
    drugs: ["Insulin, soluble", "Insulin, isophane"],
  },
  {
    name: "Biguanides",
    drugs: ["Metformin"],
  },
  {
    name: "Anticoagulants",
    drugs: ["Enoxaparin", "Heparin"],
  },
  {
    name: "Electrolytes",
    drugs: ["Potassium chloride", "Calcium gluconate"],
  },
  {
    name: "Proton pump inhibitors",
    drugs: ["Omeprazole"],
  },
  {
    name: "Haematinics",
    drugs: ["Folic acid", "Ferrous sulphate"],
  },
  {
    name: "Antihypertensives in pregnancy",
    drugs: ["Nifedipine", "Labetalol", "Methyldopa"],
  },
  {
    name: "Anticonvulsants",
    drugs: ["Magnesium sulfate", "Diazepam"],
  },
  {
    name: "Uterotonics",
    drugs: ["Oxytocin", "Misoprostol"],
  },
  {
    name: "IV fluids and glucose",
    drugs: ["Sodium chloride 0.9%", "Ringer's lactate", "Glucose 10%"],
  },
  {
    name: "Hydroxyurea",
    drugs: ["Hydroxyurea"],
  },
];

export const DRUGS: DrugInfo[] = [
  {
    name: "Ceftriaxone",
    routes: ["IV", "IM"],
    form: "Powder for injection",
    antibiotic: true,
  },
  {
    name: "Ceftazidime",
    routes: ["IV", "IM"],
    form: "Powder for injection",
    antibiotic: true,
  },
  {
    name: "Amoxicillin",
    routes: ["by mouth"],
    form: "Capsule",
    antibiotic: true,
  },
  {
    name: "Benzylpenicillin",
    routes: ["IV", "IM"],
    form: "Powder for injection",
    antibiotic: true,
  },
  {
    name: "Amoxicillin-clavulanic acid",
    routes: ["by mouth", "IV"],
    form: "Tablet",
    antibiotic: true,
  },
  {
    name: "Piperacillin-tazobactam",
    routes: ["IV"],
    form: "Powder for injection",
    antibiotic: true,
  },
  {
    name: "Azithromycin",
    routes: ["by mouth", "IV"],
    form: "Tablet",
    antibiotic: true,
  },
  {
    name: "Erythromycin",
    routes: ["by mouth"],
    form: "Tablet",
    antibiotic: true,
  },
  {
    name: "Metronidazole",
    routes: ["IV", "by mouth"],
    form: "Infusion bag",
    antibiotic: true,
  },
  {
    name: "Artesunate",
    routes: ["IV", "IM"],
    form: "Powder for injection",
  },
  {
    name: "Artemether-lumefantrine",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Quinine",
    routes: ["IV", "by mouth"],
    form: "Injection",
  },
  {
    name: "Paracetamol",
    routes: ["by mouth", "IV"],
    form: "Tablet",
  },
  {
    name: "Ibuprofen",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Morphine",
    routes: ["by mouth", "IV", "under the skin"],
    form: "Oral solution",
    controlled: true,
  },
  {
    name: "Furosemide",
    routes: ["IV", "by mouth"],
    form: "Injection",
  },
  {
    name: "Spironolactone",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Enalapril",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Captopril",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Insulin, soluble",
    routes: ["under the skin", "IV"],
    form: "Vial",
    highAlert: true,
  },
  {
    name: "Insulin, isophane",
    routes: ["under the skin"],
    form: "Vial",
    highAlert: true,
  },
  {
    name: "Metformin",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Enoxaparin",
    routes: ["under the skin"],
    form: "Prefilled syringe",
    highAlert: true,
  },
  {
    name: "Heparin",
    routes: ["IV", "under the skin"],
    form: "Injection",
    highAlert: true,
  },
  {
    name: "Potassium chloride",
    routes: ["IV", "by mouth"],
    form: "Concentrate for infusion",
    highAlert: true,
  },
  {
    name: "Calcium gluconate",
    routes: ["IV"],
    form: "Injection",
  },
  {
    name: "Omeprazole",
    routes: ["by mouth", "IV"],
    form: "Capsule",
  },
  {
    name: "Folic acid",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Ferrous sulphate",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Nifedipine",
    routes: ["by mouth"],
    form: "Modified-release tablet",
  },
  {
    name: "Labetalol",
    routes: ["IV", "by mouth"],
    form: "Injection",
  },
  {
    name: "Methyldopa",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Magnesium sulfate",
    routes: ["IV", "IM"],
    form: "Injection",
    highAlert: true,
  },
  {
    name: "Diazepam",
    routes: ["IV"],
    form: "Injection",
    controlled: true,
  },
  {
    name: "Oxytocin",
    routes: ["IV", "IM"],
    form: "Injection",
    highAlert: true,
  },
  {
    name: "Misoprostol",
    routes: ["by mouth"],
    form: "Tablet",
  },
  {
    name: "Sodium chloride 0.9%",
    routes: ["IV"],
    form: "Infusion bag",
  },
  {
    name: "Ringer's lactate",
    routes: ["IV"],
    form: "Infusion bag",
  },
  {
    name: "Glucose 10%",
    routes: ["IV"],
    form: "Infusion bag",
  },
  {
    name: "Hydroxyurea",
    routes: ["by mouth"],
    form: "Capsule",
  },
];

/** Classes offered for a problem (every matching row, de-duplicated); none matching → DEFAULT_CLASSES. */
export const PROBLEM_CLASS_MAP: { match: RegExp; classes: string[] }[] = [
  {
    match: /pneumonia|sepsis|infect|mening/i,
    classes: [
      "Cephalosporins, third generation",
      "Penicillins",
      "Penicillins with beta-lactamase inhibitor",
      "Macrolides",
      "Nitroimidazoles",
    ],
  },
  { match: /malaria/i, classes: ["Antimalarials", "Analgesics", "IV fluids and glucose"] },
  {
    match: /sickle/i,
    classes: ["Analgesics", "IV fluids and glucose", "Haematinics", "Hydroxyurea"],
  },
  {
    match: /heart failure/i,
    classes: ["Loop diuretics", "Aldosterone antagonists", "ACE inhibitors", "Anticoagulants"],
  },
  {
    match: /diabetes|hyperglyc|DKA/i,
    classes: ["Insulins", "Biguanides", "IV fluids and glucose", "Electrolytes"],
  },
  { match: /kidney|AKI/i, classes: ["IV fluids and glucose", "Loop diuretics", "Electrolytes"] },
  { match: /eclampsia|hypertens/i, classes: ["Antihypertensives in pregnancy", "Anticonvulsants"] },
  {
    match: /labour|caesarean|haemorrhage/i,
    classes: ["Uterotonics", "Analgesics", "Penicillins", "Anticoagulants"],
  },
  { match: /pain/i, classes: ["Analgesics", "Proton pump inhibitors"] },
];

export const DEFAULT_CLASSES: string[] = ["Analgesics", "Proton pump inhibitors"];

export const DOSE_UNITS: string[] = ["mg", "g", "µg", "mL", "units", "mmol"];

/** times null = once (stat); [] = as needed. */
export const FREQUENCIES: { value: string; label: string; times: string[] | null }[] = [
  {
    value: "stat",
    label: "Once (stat)",
    times: null,
  },
  {
    value: "daily",
    label: "Once daily",
    times: ["08:00"],
  },
  {
    value: "12h",
    label: "12-hourly",
    times: ["08:00", "20:00"],
  },
  {
    value: "8h",
    label: "8-hourly",
    times: ["06:00", "14:00", "22:00"],
  },
  {
    value: "6h",
    label: "6-hourly",
    times: ["00:00", "06:00", "12:00", "18:00"],
  },
  {
    value: "4h",
    label: "4-hourly",
    times: ["02:00", "06:00", "10:00", "14:00", "18:00", "22:00"],
  },
  {
    value: "prn",
    label: "PRN",
    times: [],
  },
];

export const COURSES: string[] = [
  "Single dose",
  "3 days",
  "5 days",
  "7 days",
  "14 days",
  "Until review",
];

export const STARTS: Option[] = [
  {
    value: "now",
    label: "Give now",
  },
  {
    value: "next",
    label: "Next round time",
  },
  {
    value: "tom",
    label: "Tomorrow 08:00",
  },
];

export const HOW_GIVEN: Record<string, string[]> = {
  IV: ["Slow IV injection", "Intermittent infusion", "IV infusion"],
  IM: ["IM injection"],
  "by mouth": ["Swallowed"],
  "under the skin": ["Subcutaneous injection"],
};

/** Answers offered on a "Check" that needs one. */
export const CHECK_ANSWERS: string[] = [
  "Aware; will monitor",
  "Senior reviewed and agreed",
  "Result awaited; will review",
  "Other, I will write it",
];

// ---------------------------------------------------------------------------------------------------------------
// Review desk
// ---------------------------------------------------------------------------------------------------------------

export const REVIEW_DESK = {
  steps: [
    {
      name: "Concerns",
      about: "What is bothering the patient today. Replaces the presenting complaint.",
    },
    {
      name: "Systems",
      about: "Each system since the last review.",
    },
    {
      name: "History",
      about: "Carried from the admission. Update only with new or clearer information.",
    },
    {
      name: "Examination",
      about: "Today's vitals come from the nurse's latest set.",
    },
    {
      name: "Impression",
      about: "How the diagnosis stands today.",
    },
    {
      name: "Plan",
      about: "What happens next. Orders and medicines change on their own tabs.",
    },
  ],
  concerns: [
    "Pain",
    "Breathlessness",
    "Fever",
    "Not eating",
    "Vomiting",
    "Diarrhoea",
    "Poor sleep",
    "Passing little urine",
    "Confusion",
    "Bleeding",
    "Worried about going home",
  ],
  systems: [
    "Fever",
    "Chest pain",
    "Cough",
    "Shortness of breath",
    "Abdominal pain",
    "Diarrhoea",
    "Reduced urine",
    "Headache",
    "Bleeding",
  ],
  general: [
    "Alert",
    "Comfortable",
    "In distress",
    "Pale",
    "Jaundiced",
    "Dehydrated",
    "Oedema",
    "Febrile to touch",
  ],
  course: ["Improving", "Static", "Worsening"],
  overallPlan: [
    "Continue the current plan",
    "Repeat bloods tomorrow",
    "IV to oral switch",
    "Step down monitoring",
    "Increase monitoring",
    "Refer to another team",
    "Plan for discharge",
    "Update the family",
  ],
  addOrders: [
    "Repeat kidney function tomorrow",
    "Full blood count",
    "Blood culture",
    "Strict fluid chart",
    "Vitals 2-hourly",
    "Daily weight",
    "Nil by mouth",
  ],
} as const;

// ---------------------------------------------------------------------------------------------------------------
// Doctors' rota
// ---------------------------------------------------------------------------------------------------------------

export const ROTA_DAYS: string[] = ["Mon 30", "Tue 1", "Wed 2", "Thu 3", "Fri 4", "Sat 5", "Sun 6"];

export const ROTA_DOW: string[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export const ROTA_DATE: number[] = [30, 1, 2, 3, 4, 5, 6];

export const SHIFT_LABEL: Record<RotaShift, string> = {
  R: "Ward round",
  OC: "On call",
  Off: "Off",
  Leave: "Leave",
};

export const SHIFT_HOURS: Record<"R" | "OC", string> = {
  R: "08:00–17:00",
  OC: "17:00–08:00",
};

/** One rota per grade, made by its lead; the head of department is on the consultants' rota. */
export const ROTA_TEAMS: RotaTeam[] = [
  {
    id: "cons",
    name: "Consultants",
    lead: "X0",
    leadTitle: "Head of department",
    need: {
      R: 1,
      OC: 1,
    },
    published: true,
  },
  {
    id: "sho",
    name: "Senior house officers",
    lead: "X6",
    leadTitle: "Senior resident",
    need: {
      R: 1,
      OC: 1,
    },
    published: true,
  },
  {
    id: "mo",
    name: "Medical officers",
    lead: "X2",
    leadTitle: "Head of medical officers",
    need: {
      R: 1,
      OC: 1,
    },
    published: true,
  },
  {
    id: "intern",
    name: "Interns",
    lead: "X3",
    leadTitle: "Intern lead",
    need: {
      R: 2,
      OC: 1,
    },
    published: false,
  },
];

export const SWAP_REQUESTS: SwapRequest[] = [
  {
    id: "q1",
    from: "X13",
    to: "X12",
    kind: "swap",
    give: {
      day: 1,
      shift: "OC",
    },
    take: {
      day: 4,
      shift: "OC",
    },
    why: "Exam on Tuesday",
    state: "hod",
    trail: ["Asked 29 Nov, 16:05", "Dr Esther Nalwoga accepted 29 Nov, 18:20"],
  },
  {
    id: "q2",
    from: "X11",
    to: "X2",
    kind: "cover",
    give: {
      day: 3,
      shift: "OC",
    },
    why: "Family wedding",
    state: "colleague",
    trail: ["Asked 30 Nov, 09:10"],
  },
  {
    id: "q4",
    from: "X10",
    to: "X6",
    kind: "swap",
    give: {
      day: 2,
      shift: "OC",
    },
    take: {
      day: 3,
      shift: "OC",
    },
    why: "Course on Wednesday",
    state: "colleague",
    trail: ["Asked 30 Nov, 07:50"],
  },
];

export const LEAVE_REQUESTS: LeaveRequest[] = [
  {
    id: "lv1",
    from: "X6",
    kind: "Study leave",
    firstDay: 4,
    lastDay: 4,
    why: "MMed exam",
    state: "pending",
    asked: "28 Nov",
  },
  {
    id: "lv3",
    from: "X12",
    kind: "Day off",
    firstDay: 6,
    lastDay: 6,
    why: "",
    state: "pending",
    asked: "29 Nov",
  },
];

export const LEAVE_KINDS: string[] = ["Annual leave", "Day off", "Study leave", "Sick leave"];

export const SWAP_KINDS: Option<"cover" | "swap">[] = [
  {
    value: "cover",
    label: "Ask them to cover it",
  },
  {
    value: "swap",
    label: "Swap with one of theirs",
  },
];

export const ROTA_MOVE_TO: Option<RotaShift>[] = [
  {
    value: "R",
    label: "Ward round",
  },
  {
    value: "OC",
    label: "On call",
  },
  {
    value: "Off",
    label: "Off",
  },
  {
    value: "Leave",
    label: "Leave",
  },
];

/** The four earlier weeks of "Who carries the load"; anyone not listed uses PAST_LOAD_DEFAULT. */
export const PAST_LOAD: {
  doctor: DoctorId;
  wardRounds: number;
  onCalls: number;
  weekends: number;
}[] = [
  {
    doctor: "X0",
    wardRounds: 18,
    onCalls: 0,
    weekends: 2,
  },
  {
    doctor: "X1",
    wardRounds: 21,
    onCalls: 0,
    weekends: 3,
  },
  {
    doctor: "X6",
    wardRounds: 13,
    onCalls: 7,
    weekends: 4,
  },
  {
    doctor: "X2",
    wardRounds: 14,
    onCalls: 8,
    weekends: 5,
  },
  {
    doctor: "X3",
    wardRounds: 17,
    onCalls: 6,
    weekends: 4,
  },
];

export const PAST_LOAD_DEFAULT = { wardRounds: 15, onCalls: 4, weekends: 3 } as const;

// ---------------------------------------------------------------------------------------------------------------
// Department calendar and the head of department's page
// ---------------------------------------------------------------------------------------------------------------

export const CALENDAR_EVENTS: CalendarEvent[] = [
  {
    id: "k1",
    day: 0,
    at: "13:00",
    end: "14:00",
    kind: "Teaching",
    title: "Grand round: hyperkalaemia in acute kidney injury",
    where: "Lecture room 2",
    lead: "X6",
  },
  {
    id: "k2",
    day: 1,
    at: "14:00",
    end: "16:00",
    kind: "Mortality audit",
    title: "Mortality and morbidity meeting",
    where: "Department boardroom",
    lead: "X0",
    tell: ["All doctors"],
    going: ["X0", "X1", "X6", "X2"],
    cases: [
      "Ward 4B · 2 deaths this month",
      "Ward 3A · 1 death this month",
      "Ward 3B · 1 death this month",
    ],
  },
  {
    id: "k3",
    day: 2,
    at: "08:00",
    end: "09:00",
    kind: "Department meeting",
    title: "December rota and leave",
    where: "Department boardroom",
    lead: "X0",
  },
  {
    id: "k4",
    day: 3,
    at: "12:30",
    end: "13:30",
    kind: "Teaching",
    title: "Journal club, presented by the interns",
    where: "Lecture room 2",
    lead: "X3",
    tell: ["Interns", "Consultants"],
  },
  {
    id: "k5",
    day: 4,
    at: "10:00",
    end: "11:00",
    kind: "Clinical audit",
    title: "Sepsis care audit: results",
    where: "Department boardroom",
    lead: "X1",
    tell: ["Consultants"],
  },
  {
    id: "k9",
    day: 14,
    at: "14:00",
    end: "16:00",
    kind: "Mortality audit",
    title: "Mortality and morbidity meeting",
    where: "Department boardroom",
    lead: "X0",
    cases: ["To be listed from December's deaths"],
  },
  {
    id: "k10",
    day: 9,
    at: "08:00",
    end: "10:00",
    kind: "Teaching",
    title: "CME: managing sepsis on the ward",
    where: "Lecture room 2",
    lead: "X1",
    going: ["X1", "X3", "X0"],
  },
  {
    id: "k11",
    day: 23,
    at: "08:00",
    end: "09:00",
    kind: "Department meeting",
    title: "January rota",
    where: "Department boardroom",
    lead: "X0",
  },
  {
    id: "k12",
    day: -6,
    at: "14:00",
    end: "16:00",
    kind: "Mortality audit",
    title: "Mortality and morbidity meeting",
    where: "Department boardroom",
    lead: "X0",
  },
  {
    id: "w1",
    day: 1,
    at: "10:00",
    end: "11:00",
    kind: "Ward",
    title: "Hand hygiene audit",
    where: "Ward 3B",
    wardItem: true,
    sharedBy: "Ward 3B nurse in-charge",
  },
  {
    id: "w2",
    day: 4,
    at: "14:00",
    end: "15:00",
    kind: "Ward",
    title: "Nursing notes audit: results",
    where: "Department boardroom",
    wardItem: true,
    sharedBy: "Ward 3B nurse in-charge",
  },
];

/** "Clinics running now" on the head of department's calendar pane. */
export const CLINICS: {
  name: string;
  hours: string;
  where: string;
  booked: number;
  seen: number;
  waiting: number;
  doctors: number;
}[] = [
  {
    name: "Medical outpatients",
    hours: "08:00–14:00",
    where: "OPD room 4",
    booked: 90,
    seen: 64,
    waiting: 18,
    doctors: 3,
  },
  {
    name: "Diabetes clinic",
    hours: "09:00–13:00",
    where: "OPD room 6",
    booked: 40,
    seen: 28,
    waiting: 9,
    doctors: 2,
  },
  {
    name: "Chronic care (HIV) clinic",
    hours: "08:00–16:00",
    where: "Clinic block B",
    booked: 120,
    seen: 71,
    waiting: 30,
    doctors: 4,
  },
];

export const CALENDAR_KINDS: string[] = [
  "Department meeting",
  "Mortality audit",
  "Clinical audit",
  "Teaching",
  "Clinic",
  "Other",
];

export const CALENDAR_SUGGESTIONS: Record<string, string[]> = {
  "Department meeting": ["Department meeting", "Rota and leave", "Quality and safety update"],
  "Mortality audit": ["Mortality and morbidity meeting", "Maternal and perinatal death review"],
  "Clinical audit": ["Sepsis care audit", "Antibiotic use audit", "Handover and notes audit"],
  Teaching: ["Grand round", "Journal club", "CME session", "Skills drill"],
  Clinic: ["Extra outpatient clinic", "Specialist clinic"],
  Other: [],
};

export const CALENDAR_PLACES: string[] = [
  "Department boardroom",
  "Lecture room 2",
  "Labour suite",
  "Online",
];

export const CALENDAR_STARTS: string[] = ["07:30", "08:00", "10:00", "12:30", "14:00", "16:00"];

export const CALENDAR_DURATIONS: Option[] = [
  {
    value: "30",
    label: "30 min",
  },
  {
    value: "60",
    label: "1 hour",
  },
  {
    value: "90",
    label: "1½ hours",
  },
  {
    value: "120",
    label: "2 hours",
  },
];

export const CALENDAR_REPEATS: Option[] = [
  {
    value: "",
    label: "No",
  },
  {
    value: "7",
    label: "Weekly",
  },
  {
    value: "28",
    label: "Every 4 weeks",
  },
];

export const CALENDAR_TELL: string[] = ["All doctors", "Consultants", "Interns", "Ward in-charges"];

/** Tick list when the activity is a mortality audit. */
export const DEATHS_TO_REVIEW: string[] = [
  "Ward 4B · [patient], 74, sepsis · died 12 Nov",
  "Ward 4B · [patient], 58, stroke · died 19 Nov",
  "Ward 3A · [patient], 66, GI bleed · died 21 Nov",
  "Ward 3B · [patient], 81, heart failure · died 8 Nov",
];

/** Ward 3B's figures on the department table that are not counted from the patients. */
export const MONTH_FIGURES = {
  averageStayDays: "5.2",
  deaths: 1,
  admittedToday: 2,
  dischargedToday: 1,
} as const;

/** The other wards of the department table (placeholders). */
export const EXAMPLE_WARDS: ExampleWard[] = [
  {
    name: "Ward 3A",
    bedsFull: 19,
    bedsTotal: 20,
    admittedToday: 3,
    dischargedToday: 2,
    score5Plus: 3,
    round: "11/19",
    planDonePct: 74,
    resultsNotSeen: 2,
    averageStayDays: "6.1",
    deathsThisMonth: 1,
    consultant: "Dr [physician]",
    sickest: [
      {
        name: "[Patient E]",
        bed: "A6",
        who: "M · 58",
        dx: "Upper GI bleed",
        news: 6,
        vitalsAt: "11:10",
        planDonePct: 55,
        lastReview: "today 08:40, on-call review",
        lastSeenBy: "Dr [on-call medical officer]",
        vitals: [
          {
            label: "RR",
            value: "22",
            level: 1,
            direction: "high",
            was: "20",
          },
          {
            label: "SpO₂",
            value: "96%",
            level: 0,
            was: "96%",
          },
          {
            label: "BP",
            value: "92/54",
            level: 1,
            direction: "low",
            was: "104/54",
          },
          {
            label: "Pulse",
            value: "124",
            level: 1,
            direction: "high",
            was: "116",
          },
          {
            label: "Temp",
            value: "36.8°",
            level: 0,
            was: "36.8°",
          },
        ],
        labs: [
          {
            text: "Haemoglobin 6.2 g/dL",
            level: 2,
            seen: false,
          },
          {
            text: "Urea 14 mmol/L",
            level: 1,
            seen: true,
          },
        ],
      },
      {
        name: "[Patient F]",
        bed: "A11",
        who: "F · 66",
        dx: "Severe pneumonia, HIV-positive",
        news: 6,
        vitalsAt: "10:30",
        planDonePct: 70,
        lastReview: "Sun 29 21:30, on-call review",
        lastSeenBy: "Dr [on-call SHO]",
        vitals: [
          {
            label: "RR",
            value: "28",
            level: 2,
            direction: "high",
            was: "26",
          },
          {
            label: "SpO₂",
            value: "90%",
            level: 2,
            direction: "low",
            was: "92%",
          },
          {
            label: "O₂",
            value: "on",
            level: 1,
          },
          {
            label: "BP",
            value: "108/66",
            level: 1,
            direction: "low",
            was: "108/66",
          },
          {
            label: "Pulse",
            value: "112",
            level: 1,
            direction: "high",
            was: "120",
          },
          {
            label: "Temp",
            value: "38.6°",
            level: 1,
            direction: "high",
            was: "39.0°",
          },
        ],
        labs: [
          {
            text: "Sodium 128 mmol/L",
            level: 1,
            seen: true,
          },
          {
            text: "CD4 count",
            level: "waiting",
          },
          {
            text: "Blood culture",
            level: "waiting",
          },
        ],
      },
    ],
  },
  {
    name: "Ward 4B",
    bedsFull: 22,
    bedsTotal: 24,
    admittedToday: 4,
    dischargedToday: 1,
    score5Plus: 4,
    round: "8/22",
    planDonePct: 61,
    resultsNotSeen: 3,
    averageStayDays: "7.4",
    deathsThisMonth: 2,
    consultant: "Dr [physician]",
    sickest: [
      {
        name: "[Patient G]",
        bed: "B3",
        who: "M · 45",
        dx: "Diabetic ketoacidosis",
        news: 6,
        vitalsAt: "11:00",
        planDonePct: 58,
        lastReview: "today 07:50, admission",
        lastSeenBy: "Dr [medical officer]",
        vitals: [
          {
            label: "RR",
            value: "26",
            level: 2,
            direction: "high",
            was: "24",
          },
          {
            label: "SpO₂",
            value: "97%",
            level: 0,
            was: "97%",
          },
          {
            label: "BP",
            value: "104/62",
            level: 1,
            direction: "low",
            was: "116/62",
          },
          {
            label: "Pulse",
            value: "118",
            level: 1,
            direction: "high",
            was: "118",
          },
          {
            label: "Temp",
            value: "37.1°",
            level: 0,
            was: "37.1°",
          },
        ],
        labs: [
          {
            text: "Glucose 24 mmol/L",
            level: 2,
            seen: true,
          },
          {
            text: "K⁺ 3.0 mmol/L",
            level: 1,
            seen: false,
          },
          {
            text: "Ketones 4.1 mmol/L",
            level: 2,
            seen: true,
          },
        ],
      },
      {
        name: "[Patient H]",
        bed: "B17",
        who: "F · 72",
        dx: "Ischaemic stroke with dysphagia",
        news: 5,
        vitalsAt: "09:30",
        planDonePct: 40,
        lastReview: "Sat 28, ward round",
        lastSeenBy: "Dr [physician]",
        vitals: [
          {
            label: "RR",
            value: "18",
            level: 0,
            was: "18",
          },
          {
            label: "SpO₂",
            value: "95%",
            level: 1,
            direction: "low",
            was: "97%",
          },
          {
            label: "BP",
            value: "188/102",
            level: 0,
            was: "176/102",
          },
          {
            label: "Pulse",
            value: "96",
            level: 1,
            direction: "high",
            was: "88",
          },
          {
            label: "Temp",
            value: "37.4°",
            level: 0,
            was: "37.4°",
          },
        ],
        labs: [
          {
            text: "Sodium 129 mmol/L",
            level: 1,
            seen: false,
          },
          {
            text: "Glucose 8.1 mmol/L",
            level: 0,
            seen: true,
          },
        ],
      },
      {
        name: "[Patient J]",
        bed: "B8",
        who: "M · 39",
        dx: "Cryptococcal meningitis, HIV",
        news: 5,
        vitalsAt: "10:40",
        planDonePct: 62,
        lastReview: "today 09:10, ward round",
        lastSeenBy: "Dr [physician]",
        vitals: [
          {
            label: "RR",
            value: "20",
            level: 0,
            was: "20",
          },
          {
            label: "SpO₂",
            value: "96%",
            level: 0,
            was: "96%",
          },
          {
            label: "BP",
            value: "118/76",
            level: 0,
            was: "118/76",
          },
          {
            label: "Pulse",
            value: "104",
            level: 1,
            direction: "high",
            was: "96",
          },
          {
            label: "Temp",
            value: "38.4°",
            level: 1,
            direction: "high",
            was: "38.0°",
          },
        ],
        labs: [
          {
            text: "CSF cryptococcal antigen positive",
            level: 2,
            seen: true,
          },
          {
            text: "Sodium 131 mmol/L",
            level: 1,
            seen: false,
          },
        ],
      },
      {
        name: "[Patient K]",
        bed: "B21",
        who: "F · 52",
        dx: "Severe anaemia from GI blood loss",
        news: 5,
        vitalsAt: "11:15",
        planDonePct: 45,
        lastReview: "today 08:20, on-call review",
        lastSeenBy: "Dr [on-call medical officer]",
        vitals: [
          {
            label: "RR",
            value: "21",
            level: 2,
            direction: "high",
            was: "19",
          },
          {
            label: "SpO₂",
            value: "96%",
            level: 0,
            was: "96%",
          },
          {
            label: "BP",
            value: "102/64",
            level: 1,
            direction: "low",
            was: "114/64",
          },
          {
            label: "Pulse",
            value: "116",
            level: 1,
            direction: "high",
            was: "108",
          },
          {
            label: "Temp",
            value: "36.9°",
            level: 0,
            was: "36.9°",
          },
        ],
        labs: [
          {
            text: "Haemoglobin 5.1 g/dL",
            level: 2,
            seen: false,
          },
          {
            text: "Group and save",
            level: "waiting",
          },
        ],
      },
    ],
  },
  {
    name: "Stroke unit",
    bedsFull: 8,
    bedsTotal: 8,
    admittedToday: 1,
    dischargedToday: 1,
    score5Plus: 2,
    round: "8/8",
    planDonePct: 88,
    resultsNotSeen: 0,
    averageStayDays: "9.2",
    deathsThisMonth: 0,
    consultant: "Dr [neurologist]",
    sickest: [
      {
        name: "[Patient I]",
        bed: "S2",
        who: "M · 63",
        dx: "Intracerebral haemorrhage",
        news: 6,
        vitalsAt: "11:30",
        planDonePct: 80,
        lastReview: "today 10:10, ward round",
        lastSeenBy: "Dr [neurologist]",
        vitals: [
          {
            label: "RR",
            value: "20",
            level: 0,
            was: "20",
          },
          {
            label: "SpO₂",
            value: "94%",
            level: 1,
            direction: "low",
            was: "96%",
          },
          {
            label: "BP",
            value: "196/110",
            level: 0,
            was: "184/110",
          },
          {
            label: "Pulse",
            value: "58",
            level: 0,
            was: "66",
          },
          {
            label: "Temp",
            value: "37.8°",
            level: 0,
            was: "37.4°",
          },
        ],
        labs: [
          {
            text: "CT",
            level: null,
            seen: false,
          },
          {
            text: "INR 1.1",
            level: 0,
            seen: true,
          },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Vital signs, glucose, blood pressure: labels and thresholds
// ---------------------------------------------------------------------------------------------------------------

/** The score pill reads "7 · Emergency review". */
export const LEVEL_LABEL: Record<"high" | "mid" | "low", string> = {
  high: "Emergency review",
  mid: "Urgent review",
  low: "Routine",
};

/** Names of the seven NEWS2 parts, in the order news2Points returns them. */
export const NEWS_PART_NAMES: string[] = [
  "Breathing",
  "SpO₂",
  "Oxygen",
  "BP",
  "Pulse",
  "Alertness",
  "Temperature",
];

export const ACVPU_LABEL: Record<Acvpu, string> = {
  A: "Alert",
  C: "New confusion",
  V: "Voice",
  P: "Pain",
  U: "Unresponsive",
};

/** Trend tabs on Observations: normal band and the default axis. */
export const VITAL_SIGNS: {
  key: "rr" | "spo2" | "hr" | "sbp" | "temp" | "sugar";
  label: string;
  unit: string;
  normal: [number, number];
  axis: [number, number];
}[] = [
  {
    key: "rr",
    label: "Breathing",
    unit: "/min",
    normal: [12, 20],
    axis: [5, 35],
  },
  {
    key: "spo2",
    label: "SpO₂",
    unit: "%",
    normal: [96, 100],
    axis: [84, 100],
  },
  {
    key: "hr",
    label: "Pulse",
    unit: "/min",
    normal: [51, 90],
    axis: [40, 140],
  },
  {
    key: "sbp",
    label: "Blood pressure",
    unit: "mmHg",
    normal: [111, 219],
    axis: [60, 180],
  },
  {
    key: "temp",
    label: "Temperature",
    unit: "°C",
    normal: [36.1, 38],
    axis: [35, 40.5],
  },
  {
    key: "sugar",
    label: "Blood sugar",
    unit: "mmol/L",
    normal: [4, 10],
    axis: [2, 22],
  },
];

/** Hard axis limits and minimum padding of the fitted trend axis. */
export const TREND_LIMITS: Record<string, { min: number; max: number; pad: number }> = {
  rr: {
    min: 0,
    max: 60,
    pad: 2,
  },
  spo2: {
    min: 70,
    max: 100,
    pad: 1,
  },
  hr: {
    min: 20,
    max: 220,
    pad: 5,
  },
  sbp: {
    min: 40,
    max: 260,
    pad: 8,
  },
  temp: {
    min: 33,
    max: 42,
    pad: 0.3,
  },
  sugar: {
    min: 0,
    max: 35,
    pad: 1,
  },
};

export const OBS_WINDOWS: { key: string; label: string; minutes: number }[] = [
  {
    key: "6h",
    label: "6 h",
    minutes: 360,
  },
  {
    key: "12h",
    label: "12 h",
    minutes: 720,
  },
  {
    key: "24h",
    label: "24 h",
    minutes: 1440,
  },
  {
    key: "3d",
    label: "3 days",
    minutes: 4320,
  },
  {
    key: "all",
    label: "All",
    minutes: 1000000000,
  },
];

export const GLUCOSE_KINDS: { key: GlucoseKind; label: string; short: string }[] = [
  {
    key: "fast",
    label: "Fasting",
    short: "FBS",
  },
  {
    key: "preB",
    label: "Before breakfast",
    short: "Pre-B",
  },
  {
    key: "post",
    label: "2 h after a meal",
    short: "2h PP",
  },
  {
    key: "preL",
    label: "Before lunch",
    short: "Pre-L",
  },
  {
    key: "preS",
    label: "Before supper",
    short: "Pre-S",
  },
  {
    key: "bed",
    label: "Bedtime",
    short: "Bed",
  },
  {
    key: "night",
    label: "Overnight",
    short: "Night",
  },
  {
    key: "rand",
    label: "Random",
    short: "RBS",
  },
  {
    key: "hypo",
    label: "Re-check after a low",
    short: "Re-check",
  },
];

/** Example targets, mmol/L. */
export const GLUCOSE_TARGETS = {
  beforeMeals: [4, 7.8],
  otherTimes: [4, 10],
  low: 3.9,
} as const;

export const GLUCOSE_FILTERS: { key: string; label: string; kinds?: GlucoseKind[] }[] = [
  {
    key: "all",
    label: "All",
  },
  {
    key: "pre",
    label: "Before meals",
    kinds: ["fast", "preB", "preL", "preS"],
  },
  {
    key: "post",
    label: "After meals",
    kinds: ["post"],
  },
  {
    key: "night",
    label: "Bedtime & night",
    kinds: ["bed", "night"],
  },
  {
    key: "rand",
    label: "Random & re-check",
    kinds: ["rand", "hypo"],
  },
];

export const GLUCOSE_ORDERED: Partial<Record<PatientId, { kind: GlucoseKind; t: string }[]>> = {
  p2: [
    {
      kind: "preB",
      t: "07:00",
    },
    {
      kind: "preL",
      t: "12:30",
    },
    {
      kind: "preS",
      t: "18:00",
    },
    {
      kind: "bed",
      t: "21:30",
    },
  ],
};

/** BP classification schemes of the "BP class" picker. Rules run top-down, first match wins. "auto" = ish on this ward. */
export const BP_SCHEMES: Record<
  "auto" | "ish" | "aha" | "esh" | "esc24" | "jnc7" | "preg",
  BpScheme
> = {
  auto: {
    name: "Automatic",
    sub: "ISH 2020; pregnancy scheme on maternity",
    rules: [],
  },
  ish: {
    name: "ISH 2020",
    rules: [
      { test: (s, d) => s >= 160 || d >= 100, label: "Grade 2 hypertension", tone: 2 },
      { test: (s, d) => s >= 140 || d >= 90, label: "Grade 1 hypertension", tone: 1 },
      { test: (s, d) => s >= 130 || d >= 85, label: "High-normal", tone: 0 },
      { test: () => true, label: "Normal", tone: 0 },
    ],
  },
  aha: {
    name: "ACC/AHA 2017",
    rules: [
      { test: (s, d) => s > 180 || d > 120, label: "Hypertensive crisis", tone: 3 },
      { test: (s, d) => s >= 140 || d >= 90, label: "Stage 2 hypertension", tone: 2 },
      { test: (s, d) => s >= 130 || d >= 80, label: "Stage 1 hypertension", tone: 1 },
      { test: (s) => s >= 120, label: "Elevated", tone: 0 },
      { test: () => true, label: "Normal", tone: 0 },
    ],
  },
  esh: {
    name: "ESC/ESH 2018",
    rules: [
      { test: (s, d) => s >= 180 || d >= 110, label: "Grade 3 hypertension", tone: 3 },
      { test: (s, d) => s >= 160 || d >= 100, label: "Grade 2 hypertension", tone: 2 },
      { test: (s, d) => s >= 140 || d >= 90, label: "Grade 1 hypertension", tone: 1 },
      { test: (s, d) => s >= 130 || d >= 85, label: "High normal", tone: 0 },
      { test: (s, d) => s >= 120 || d >= 80, label: "Normal", tone: 0 },
      { test: () => true, label: "Optimal", tone: 0 },
    ],
  },
  esc24: {
    name: "ESC 2024",
    rules: [
      { test: (s, d) => s >= 140 || d >= 90, label: "Hypertension", tone: 2 },
      { test: (s, d) => s >= 120 || d >= 70, label: "Elevated", tone: 1 },
      { test: () => true, label: "Non-elevated", tone: 0 },
    ],
  },
  jnc7: {
    name: "JNC 7",
    rules: [
      { test: (s, d) => s >= 160 || d >= 100, label: "Stage 2 hypertension", tone: 2 },
      { test: (s, d) => s >= 140 || d >= 90, label: "Stage 1 hypertension", tone: 1 },
      { test: (s, d) => s >= 120 || d >= 80, label: "Prehypertension", tone: 0 },
      { test: () => true, label: "Normal", tone: 0 },
    ],
  },
  preg: {
    name: "Pregnancy (ISSHP / WHO)",
    rules: [
      { test: (s, d) => s >= 160 || d >= 110, label: "Severe hypertension", tone: 3 },
      { test: (s, d) => s >= 140 || d >= 90, label: "Hypertension in pregnancy", tone: 2 },
      { test: () => true, label: "Normal for pregnancy", tone: 0 },
    ],
  },
};

// ---------------------------------------------------------------------------------------------------------------
// The page's own rules, ported exactly
// ---------------------------------------------------------------------------------------------------------------

/** "HH:MM" → minutes since midnight. */
export const toMin = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Minutes since midnight → "HH:MM". */
export const toHm = (m: number): string =>
  String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

/**
 * NEWS2 points per part, in NEWS_PART_NAMES order: breathing, SpO₂ (scale 1), oxygen, systolic BP, pulse,
 * alertness, temperature.
 */
export function news2Points(
  v: Pick<VitalSet, "rr" | "spo2" | "o2" | "sbp" | "hr" | "avpu" | "temp">,
): number[] {
  const rr = v.rr <= 8 ? 3 : v.rr <= 11 ? 1 : v.rr <= 20 ? 0 : v.rr <= 24 ? 2 : 3;
  const spo2 = v.spo2 <= 91 ? 3 : v.spo2 <= 93 ? 2 : v.spo2 <= 95 ? 1 : 0;
  const o2 = v.o2 ? 2 : 0;
  const sbp = v.sbp <= 90 ? 3 : v.sbp <= 100 ? 2 : v.sbp <= 110 ? 1 : v.sbp <= 219 ? 0 : 3;
  const hr =
    v.hr <= 40 ? 3 : v.hr <= 50 ? 1 : v.hr <= 90 ? 0 : v.hr <= 110 ? 1 : v.hr <= 130 ? 2 : 3;
  const avpu = v.avpu === "A" ? 0 : 3;
  const temp = v.temp <= 35 ? 3 : v.temp <= 36 ? 1 : v.temp <= 38 ? 0 : v.temp <= 39 ? 1 : 2;
  return [rr, spo2, o2, sbp, hr, avpu, temp];
}

/** The NEWS2 total of one set, and whether any single part scores 3. */
export function news2(v: Pick<VitalSet, "rr" | "spo2" | "o2" | "sbp" | "hr" | "avpu" | "temp">): {
  score: number;
  single3: boolean;
} {
  const pts = news2Points(v);
  return { score: pts.reduce((a, b) => a + b, 0), single3: pts.includes(3) };
}

/** A patient's score is the score of the latest vitals set (0 when there is none). */
export function patientNews(p: Pick<Patient, "vitals">): { score: number; single3: boolean } {
  const last = p.vitals[p.vitals.length - 1];
  return last ? news2(last) : { score: 0, single3: false };
}

/** Score band: 7+ high ("Emergency review"); 5–6, or any single part scoring 3, mid ("Urgent review"); else low. */
export function newsBand(score: number, single3: boolean): "high" | "mid" | "low" {
  return score >= 7 ? "high" : score >= 5 || single3 ? "mid" : "low";
}

/** How often vitals are due, in minutes: score 5+ hourly, 1–4 every 4 hours, 0 every 12 hours. */
export function vitalsEveryMin(score: number): number {
  return score >= 5 ? 60 : score >= 1 ? 240 : 720;
}

/** Next vitals due (minutes since midnight) and whether that is overdue at `nowMin` (due ≤ now). */
export function vitalsDue(
  p: Pick<Patient, "vitals" | "lastVitalsMin">,
  nowMin: number,
): { dueMin: number; overdue: boolean } {
  const dueMin = p.lastVitalsMin + vitalsEveryMin(patientNews(p).score);
  return { dueMin, overdue: dueMin <= nowMin };
}

/** The direction word on a vital chip; shown only when that sign scores at least 1 NEWS2 point. */
export function vitalDirection(
  key: "rr" | "spo2" | "sbp" | "hr" | "temp",
  x: number,
): "high" | "low" | "" {
  switch (key) {
    case "rr":
      return x > 20 ? "high" : x < 12 ? "low" : "";
    case "spo2":
      return x < 96 ? "low" : "";
    case "sbp":
      return x < 111 ? "low" : x > 219 ? "high" : "";
    case "hr":
      return x > 90 ? "high" : x < 51 ? "low" : "";
    case "temp":
      return x > 38 ? "high" : x < 36.1 ? "low" : "";
  }
}

/** A panel value against its reference: critical first, then low, then high. */
export function labFlag(
  value: number,
  ref: LabReference,
  sex: "M" | "F",
): { key: "crit" | "lo" | "hi" | ""; label: string } {
  if (
    (ref.criticalLow != null && value < ref.criticalLow) ||
    (ref.criticalHigh != null && value >= ref.criticalHigh)
  )
    return { key: "crit", label: "Critical" };
  const lo = ref.low[sex];
  const hi = ref.high[sex];
  if (lo != null && value < lo) return { key: "lo", label: "Low" };
  if (hi != null && value > hi) return { key: "hi", label: "High" };
  return { key: "", label: "" };
}

/** A capillary glucose against the example targets. */
export function glucoseStatus(
  value: number,
  kind: GlucoseKind,
): { key: "low" | "high" | "ok"; label: string } {
  const preMeal = kind === "fast" || kind === "preB" || kind === "preL" || kind === "preS";
  if (value <= GLUCOSE_TARGETS.low) return { key: "low", label: "Low" };
  if (value > (preMeal ? GLUCOSE_TARGETS.beforeMeals[1] : GLUCOSE_TARGETS.otherTimes[1]))
    return { key: "high", label: "Above target" };
  return { key: "ok", label: "In target" };
}

/** BP class under a scheme ("auto" uses ISH 2020 here). Systolic under 90 is "Low BP" in every scheme. */
export function classifyBP(
  s: number | null,
  d: number | null,
  scheme: keyof typeof BP_SCHEMES = "auto",
): { label: string; tone: number; scheme: string } | null {
  if (s == null) return null;
  if (s < 90) return { label: "Low BP (systolic under 90)", tone: 2, scheme: "All schemes" };
  const k = scheme === "auto" ? "ish" : scheme;
  const sch = BP_SCHEMES[k];
  const rule = sch.rules.find((r) => r.test(s, d ?? 0));
  if (!rule) return null;
  let label = rule.label;
  if ((k === "esh" || k === "ish") && s >= 140 && d != null && d < 90)
    label += ", isolated systolic";
  return { label, tone: rule.tone, scheme: sch.name };
}
