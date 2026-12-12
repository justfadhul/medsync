/**
 * Sample data for Set-up (real workspace: /pharmacy/setup), after the design canvas "The other Set-up tabs": the
 * going-live checklist, places, fridges and suppliers, the rule groups and their signatures, people and the roster,
 * and the SMS set-up. Names, phone numbers, UGX money and counts are invented. No rule's clinical content or limit
 * is held here: a rule is a name, what it applies to, who owns it and whether it is signed.
 */
import type { PlaceId } from "./pharmacy-data";

/** The preview's today: Friday 11 December 2026. Week 0 starts on Monday 7 December. */
export const TODAY = "2026-12-11";
export const WEEK0 = "2026-12-07";

export type SetupTab = "live" | "places" | "items" | "rules" | "people" | "messages";

/* ─── Going live ────────────────────────────────────────────────────────────────────────────────────── */

export type GoKind = "record" | "mark" | "auto";
export interface GoItem {
  id: string;
  /** Index into GO_GROUPS. */
  g: number;
  name: string;
  why: string;
  owner: string;
  due: string;
  blocks: boolean;
  /** record: an answer someone decides · mark: done by hand · auto: MedSync counts it. */
  kind: GoKind;
  link?: SetupTab;
  choices?: string[];
  prog?: [number, number, string];
  status: "todo" | "done";
  answer?: string;
  by?: string;
  at?: string;
  /** How a recorded answer was decided: who, where it is written, and when it applies. */
  rec?: { source: string; ref: string; from: string; review: string; names?: string[] };
  /** Answers it replaced, newest first, each with why it changed. */
  history?: { answer: string; by: string; at: string; why: string }[];
}
export const GO_GROUPS = [
  "Legal answers and safety switches",
  "Places and stock",
  "People and training",
  "Rules, wording and reports",
];
export const GO_OWNERS = [
  "In-charge",
  "Medical superintendent",
  "Store keeper",
  "IT officer",
  "Records officer",
  "MedSync support",
  "A Luganda speaker",
  "Ward in-charges",
];
export type GoPhase = "setup" | "practice" | "live" | "retired";

const I = (
  id: string,
  g: number,
  name: string,
  why: string,
  owner: string,
  due: string,
  blocks: boolean,
  kind: GoKind,
  more: Partial<GoItem> = {},
): GoItem => ({ id, g, name, why, owner, due, blocks, kind, status: "todo", ...more });

const GO_ITEMS: GoItem[] = [
  I(
    "q1",
    0,
    "Who may dispense and hand over when no pharmacist is on duty",
    "Dispensing stays pharmacist-only until this is recorded.",
    "In-charge",
    "2026-12-14",
    true,
    "record",
    {
      choices: [
        "Pharmacist only",
        "Pharmacist or pharmacy technician",
        "Pharmacist, technician, or a named nurse at night",
      ],
    },
  ),
  I(
    "q24",
    0,
    "The controlled-drug register",
    "Electronic beside paper, ward and cart registers, and how long they are kept.",
    "Medical superintendent",
    "2026-12-14",
    true,
    "record",
    {
      choices: [
        "Electronic and paper side by side",
        "Electronic only, paper retired after the parallel run",
      ],
    },
  ),
  I(
    "wit",
    0,
    "Who may witness a controlled dose, by cadre",
    "The witness list on wards and in the pharmacy uses this.",
    "In-charge",
    "2026-12-10",
    true,
    "record",
    { link: "rules" },
  ),
  I(
    "mfa",
    0,
    "Two-step sign-in on every pharmacy account",
    "Witness approvals rely on it.",
    "IT officer",
    "2026-12-18",
    true,
    "auto",
    { prog: [9, 14, "accounts"] },
  ),
  I(
    "dev",
    0,
    "Development overrides unset",
    "Production will not start with an override on.",
    "MedSync support",
    "2026-12-12",
    true,
    "mark",
    { status: "done", by: "MedSync support", at: "5 Dec" },
  ),
  I(
    "demo",
    0,
    "Demo data kept in its own project",
    "Nothing marked demo is in this hospital.",
    "MedSync support",
    "2026-12-12",
    true,
    "mark",
    { status: "done", by: "MedSync support", at: "5 Dec" },
  ),
  I(
    "places",
    1,
    "Places, devices and handover times",
    "Each place has a device and its handover times.",
    "In-charge",
    "2026-12-12",
    false,
    "auto",
    { link: "places", prog: [6, 6, "places"] },
  ),
  I(
    "levels",
    1,
    "Top-up levels for every medicine at every place",
    "Without levels, Issue cannot suggest amounts.",
    "Store keeper",
    "2026-12-18",
    true,
    "auto",
    { link: "items", prog: [44, 47, "medicines"] },
  ),
  I(
    "prices",
    1,
    "A price for every medicine stocked",
    "Losses in UGX and the order budget need it.",
    "Store keeper",
    "2026-12-18",
    false,
    "auto",
    { link: "items", prog: [41, 47, "medicines"] },
  ),
  I(
    "supplies",
    1,
    "Health and lab supplies loaded from EMHSLU 2023",
    "Sections B and D: gloves, syringes, cannulas, dressings, sutures and test kits, each with its level of care.",
    "Store keeper",
    "2026-12-18",
    false,
    "auto",
    { link: "items", prog: [28, 28, "items"] },
  ),
  I(
    "suplevels",
    1,
    "Top-up levels for health and lab supplies",
    "Wards run out of gloves and cannulas before medicines. Issue suggests amounts from these levels.",
    "Store keeper",
    "2026-12-20",
    false,
    "auto",
    { link: "items", prog: [12, 28, "items"] },
  ),
  I(
    "opening",
    1,
    "Opening stock counted at every place",
    "The first balance in MedSync. Count blind, then sign.",
    "Store keeper",
    "2026-12-21",
    true,
    "auto",
    { link: "items", prog: [3, 6, "places"] },
  ),
  I(
    "sensor",
    1,
    "A sensor on every fridge, or typed readings set up",
    "The dispensary fridge has no sensor; its readings are typed twice a day.",
    "Store keeper",
    "2026-12-20",
    false,
    "auto",
    { link: "places", prog: [2, 3, "fridges"] },
  ),
  I(
    "supp",
    1,
    "Suppliers and the NMS cycle",
    "NMS on its cycle, JMS top-ups, UNEPI vaccines.",
    "In-charge",
    "2026-12-12",
    false,
    "mark",
    { link: "places", status: "done", by: "Edward Byaruhanga", at: "7 Dec" },
  ),
  I(
    "roster",
    2,
    "Roster published for the first two weeks",
    "Witness pickers and handover only offer people on duty.",
    "In-charge",
    "2026-12-20",
    true,
    "auto",
    { link: "people", prog: [0, 2, "weeks published"] },
  ),
  I(
    "lic",
    2,
    "A current licence for every pharmacist and technician",
    "Nobody can be rostered after their licence expires.",
    "In-charge",
    "2026-12-20",
    true,
    "auto",
    { link: "people", prog: [4, 5, "people"] },
  ),
  I(
    "presc",
    2,
    "Prescriber list, with who may prescribe controlled drugs",
    "Controlled entries pick the prescriber from this list.",
    "Medical superintendent",
    "2026-12-19",
    false,
    "mark",
    { link: "people" },
  ),
  I(
    "train",
    2,
    "Everyone trained on a practice day",
    "Each person signs in once in practice mode and dispenses a sample prescription.",
    "In-charge",
    "2026-12-21",
    true,
    "auto",
    { prog: [7, 12, "people trained"] },
  ),
  I(
    "words",
    3,
    "Workspace wording signed",
    "New words show as drafts until signed.",
    "In-charge",
    "2026-12-20",
    false,
    "mark",
  ),
  I(
    "rules",
    3,
    "Every rule group signed",
    "Prescription checks, Ordering and Health and lab supplies are not signed yet.",
    "In-charge",
    "2026-12-20",
    true,
    "auto",
    { link: "rules", prog: [9, 12, "groups signed"] },
  ),
  I(
    "lug",
    3,
    "Luganda SMS templates checked",
    "Until then reminders go in English only.",
    "A Luganda speaker",
    "2026-12-21",
    false,
    "mark",
    { link: "messages" },
  ),
  I(
    "hmis",
    3,
    "HMIS 105 and NDA return columns confirmed",
    "Reports stay as drafts until the columns match the paper forms.",
    "Records officer",
    "2026-12-21",
    false,
    "record",
    { choices: ["Columns match the paper forms", "Columns need changes (say which)"] },
  ),
];

/* ─── Places, fridges, suppliers ────────────────────────────────────────────────────────────────────── */

export type PlaceKind = "Store" | "Dispensing point" | "Ward" | "Clinic" | "Theatre" | "Quarantine";
export const PLACE_KINDS: PlaceKind[] = [
  "Store",
  "Dispensing point",
  "Ward",
  "Clinic",
  "Theatre",
  "Quarantine",
];
export const HOURS = ["24 hours", "Day only, 08:00–17:00", "Weekdays, 08:00–17:00"];
export const DEVICES = [
  "Store desk",
  "Dispensary station",
  "Ward tablet",
  "Clinic tablet",
  "Shared station",
];
export const SLOT_TIMES = ["08:00", "17:00", "20:00"];

export interface PlaceRec {
  id: string;
  name: string;
  kind: PlaceKind;
  hours: string;
  /** Where its stock comes from: a place id, or a supplier name. */
  from: string;
  device: string;
  /** Minutes since the device was last seen. */
  seen: number;
  slots: string[];
  free: boolean;
  pay: boolean;
  closed: boolean;
  closedNote?: string;
  /** Cold-chain items kept here, by name only. */
  cold: string[];
}
export interface HandoverRec {
  place: string;
  day: string;
  slot: string;
  who: string;
  state: "done" | "missed";
  at?: string;
  diffs: number;
}
export interface FridgeRec {
  id: string;
  name: string;
  place: string;
  sensor: string;
  last: string;
  /** Readings typed by hand: the time, who, and whether it was inside the signed range on the label. */
  typed: { at: string; by: string; reading: string; inRange: boolean }[];
}
export interface Supplier {
  name: string;
  what: string;
  cycle: number;
  next: string;
  lead: number;
  budget: number;
  used: number;
  period: string;
  contact: string;
}

const P = (o: Partial<PlaceRec> & Pick<PlaceRec, "id" | "name" | "kind">): PlaceRec => ({
  hours: "24 hours",
  from: "store",
  device: "Ward tablet",
  seen: 3,
  slots: ["08:00", "17:00"],
  free: false,
  pay: false,
  closed: false,
  cold: [],
  ...o,
});

/* ─── Rules ─────────────────────────────────────────────────────────────────────────────────────────── */

export interface RuleRec {
  id: string;
  name: string;
  applies: string;
  /** The last change, said as who and when. Never what the rule says. */
  changed: string;
  /** What the desk does when the rule is not met, once changed by a signed proposal. */
  how?: RuleHow;
}
/** Stop the action, warn and let it go on with a reason, or only record it. */
export type RuleHow = "Blocks" | "Warns" | "Records";
export interface RuleGroup {
  id: string;
  title: string;
  /** The pages that show it. */
  shows: SetupTab[];
  pages: string[];
  /** Who answers for the content; the Clinical Safety Officer for anything clinical. */
  owner: string;
  second: string;
  clinical: boolean;
  sig: { a: boolean; b: boolean };
  rules: RuleRec[];
  /** When the group is next reviewed by its owner (ISO date); unsigned groups have none. */
  review?: string;
}
export interface Proposal {
  id: string;
  gid: string;
  rule: string;
  /** A new rule asked for, rather than a change. */
  isNew?: boolean;
  /** What the change touches: the signed wording or list, how strictly the desk acts, or who it covers. */
  kind?: "words" | "how" | "who" | "retire";
  /** What should change, in plain words; the owner writes the signed wording. */
  what?: string;
  /** Where it comes from: an incident, guidance, an audit… */
  basis?: string;
  /** Incident number, guideline or minutes. */
  ref?: string;
  /** When it should start once both have signed. */
  starts?: string;
  /** For a change to how the desk acts: the proposed behaviour. */
  to?: RuleHow;
  /** For a change to who it covers: the proposed scope. */
  scope?: string;
  /** A safety change the signers are asked to look at first. */
  urgent?: boolean;
  why: string;
  by: string;
  at: string;
  a: boolean;
  b: boolean;
  rejecting?: string;
}
export interface RuleEvent {
  when: string;
  gid: string;
  rule: string;
  by: string;
  kind: "Changed" | "Rejected" | "Group signed" | "Added" | "Withdrawn" | "Reviewed" | "Retired";
}

const SIGNED = "Signed 20 Nov · Edward Byaruhanga and the Clinical Safety Officer";
const SIGNED_OPS = "Signed 20 Nov · Edward Byaruhanga and the medical superintendent";
const DEFAULT = "Not signed yet";
const G = (
  id: string,
  title: string,
  shows: SetupTab[],
  pages: string[],
  clinical: boolean,
  signed: boolean,
  rules: [string, string][],
): RuleGroup => ({
  id,
  title,
  shows,
  pages,
  owner: clinical ? "Clinical Safety Officer" : "Pharmacy in-charge",
  second: clinical ? "Clinical Safety Officer" : "Medical superintendent",
  clinical,
  sig: { a: signed, b: signed },
  review: signed ? "2027-11-20" : undefined,
  rules: rules.map(([name, applies], i) => ({
    id: `${id}${i}`,
    name,
    applies,
    changed: signed ? (clinical ? SIGNED : SIGNED_OPS) : DEFAULT,
  })),
});

const RULE_GROUPS: RuleGroup[] = [
  G(
    "cd",
    "Controlled drugs",
    ["items", "people"],
    ["Medicines", "Dispense", "Controls"],
    true,
    true,
    [
      ["Witness on a ward", "Controlled medicines on wards"],
      ["Witness in the pharmacy", "Controlled medicines in the pharmacy"],
      ["Minimum gap between doses", "Named controlled medicines"],
      ["Balance check", "Every controlled line"],
      ["Residue", "Part-used ampoules"],
      ["Offline entries", "Every device"],
    ],
  ),
  G("ho", "Shift handover", ["places"], ["Places", "Controls"], false, true, [
    ["Handover times", "Every place"],
    ["Missed handover", "Every place"],
    ["Counted blind", "Controlled and high-risk medicines"],
    ["Who hands over", "Everyone"],
  ]),
  G("inv", "Investigations", [], ["Controls"], false, true, [
    ["Opened from", "Counts and handovers"],
    ["Deadline, high", "High-severity cases"],
    ["Deadline, medium", "Medium cases"],
    ["Past deadline", "Every case"],
    ["Closed by", "Every case"],
  ]),
  G("rx", "Prescription checks", ["items"], ["Dispense", "Medicines"], true, false, [
    ["Children's doses by weight", "Named medicines for children"],
    ["Kidney function", "Named medicines"],
    ["Allergy", "Every prescription with an allergy recorded"],
    ["Pregnancy", "Named medicines"],
  ]),
  G("cold", "Stock and cold chain", ["items", "places"], ["Medicines", "Places"], true, true, [
    ["Expiry warning", "Every batch"],
    ["Fridge range", "Every fridge"],
    ["Near the limit", "Every fridge"],
    ["Excursion", "Every fridge"],
    ["Open vials", "Vaccines"],
    ["Count reasons", "Every count"],
  ]),
  G("ord", "Ordering", ["places"], ["Stock", "Places"], false, false, [
    ["Order covers", "NMS orders"],
    ["Stock-outs", "Every line"],
    ["Over budget", "Every order"],
    ["Order due", "Every supplier with a cycle"],
  ]),
  G("sup", "Health and lab supplies", ["items"], ["Medicines", "Stock"], false, false, [
    ["Sterile packs", "Sterile health supplies"],
    ["Test kits", "Laboratory test kits"],
    ["Kit expiry warning", "Laboratory test kits"],
    ["No expiry", "Safety boxes and items marked no expiry"],
    ["Issued, not sold", "Health and lab supplies"],
  ]),
  G("price", "Prices and billing", ["items", "places"], ["Medicines", "Places"], false, true, [
    ["Price rule", "Lines without a typed price"],
    ["Free point", "Free dispensing points"],
    ["Pay before collecting", "Pay-first dispensing points"],
  ]),
  G("roster", "Roster and people", ["people"], ["People"], false, true, [
    ["People per shift", "Wards and pharmacy"],
    ["Shifts a week", "Everyone rostered"],
    ["Rest", "Everyone rostered"],
    ["Late", "Pharmacy shifts"],
    ["Not signed in", "Pharmacy shifts"],
    ["Leave notice", "Pharmacy staff"],
    ["Licence warning", "Pharmacists, technicians"],
  ]),
  G("swap", "Swaps and who makes the roster", ["people"], ["People"], false, true, [
    ["Swaps", "Pharmacy staff"],
    ["Unanswered", "Pharmacy staff"],
    ["Roster maker", "Pharmacy roster"],
  ]),
  G("msg", "Messages", ["messages"], ["Messages"], false, true, [
    ["Consent", "Every patient SMS"],
    ["Quiet hours", "Every SMS"],
    ["Per patient", "Patient reminders"],
    ["Monthly cap", "Every SMS"],
  ]),
];

// Two groups come up for review: one this month, one already past it.
RULE_GROUPS.find((g) => g.id === "price")!.review = "2026-12-05";
RULE_GROUPS.find((g) => g.id === "swap")!.review = "2026-12-28";

/* ─── People and roster ─────────────────────────────────────────────────────────────────────────────── */

export type Dept = "pharmacy" | "wards";
export type ShiftId = "day" | "night" | "call";
export const SHIFTS: { id: ShiftId; label: string; time: string }[] = [
  { id: "day", label: "Day", time: "08:00–17:00" },
  { id: "night", label: "Night", time: "17:00–08:00" },
  { id: "call", label: "On call", time: "17:00–08:00, by phone" },
];
/** The places each department rosters, and which shifts each staffs. */
export const ROSTER_PLACES: { id: PlaceId; dept: Dept; shifts: ShiftId[] }[] = [
  { id: "store", dept: "pharmacy", shifts: ["day", "call"] },
  { id: "disp", dept: "pharmacy", shifts: ["day", "night"] },
  { id: "wardA", dept: "wards", shifts: ["day", "night", "call"] },
  { id: "wardB", dept: "wards", shifts: ["day", "night", "call"] },
  { id: "epi", dept: "wards", shifts: ["day"] },
];
export interface Person {
  id: string;
  name: string;
  cadre: string;
  dept: Dept;
  places: PlaceId[];
  /** Can be named as a witness: store keepers cannot. */
  witness: boolean;
  lic?: { body: string; no: string; exp: string };
}
export interface Slot {
  wk: number;
  d: number;
  place: PlaceId;
  sh: ShiftId;
}
export type SwapState =
  | "colleague"
  | "incharge"
  | "approved"
  | "declined"
  | "turned_down"
  | "withdrawn";
export interface Swap {
  id: string;
  from: string;
  to: string;
  kind: "cover" | "swap";
  give: Slot;
  take?: Slot;
  reason: string;
  status: SwapState;
  note?: string;
  log: string[];
}
export interface Leave {
  id: string;
  pid: string;
  type: string;
  from: string;
  to: string;
  status: "pending" | "approved" | "declined";
  reason: string;
  log: string[];
}
export interface Prescriber {
  name: string;
  cadre: string;
  cd: boolean;
  limit: string;
  /** A change waiting for the medical superintendent. */
  pending?: boolean;
}
export interface Deleg {
  id: string;
  to: string;
  places: PlaceId[];
  until: string;
  publish: boolean;
}

const PSU = "Pharmaceutical Society of Uganda";
const AHPC = "Allied Health Professionals Council";
const PEOPLE: Person[] = [
  {
    id: "eb",
    name: "Edward Byaruhanga",
    cadre: "Pharmacist, in-charge",
    dept: "pharmacy",
    places: ["store", "disp"],
    witness: true,
    lic: { body: PSU, no: "PSU/P/0412", exp: "2027-06-30" },
  },
  {
    id: "ja",
    name: "Joan Atim",
    cadre: "Pharmacist",
    dept: "pharmacy",
    places: ["store", "disp"],
    witness: true,
    lic: { body: PSU, no: "PSU/P/0877", exp: "2026-12-31" },
  },
  {
    id: "ik",
    name: "Ivan Kizza",
    cadre: "Pharmacist",
    dept: "pharmacy",
    places: ["store", "disp"],
    witness: true,
    lic: { body: PSU, no: "PSU/P/1093", exp: "2027-03-31" },
  },
  {
    id: "ro",
    name: "Ronald Ouma",
    cadre: "Pharmacy technician",
    dept: "pharmacy",
    places: ["store", "disp"],
    witness: true,
    lic: { body: AHPC, no: "AHPC/PT/2210", exp: "2027-03-31" },
  },
  {
    id: "pn",
    name: "Prossy Nakato",
    cadre: "Pharmacy technician",
    dept: "pharmacy",
    places: ["store", "disp"],
    witness: true,
    lic: { body: AHPC, no: "AHPC/PT/2675", exp: "2026-11-30" },
  },
  {
    id: "an",
    name: "Agnes Namuli",
    cadre: "Store keeper",
    dept: "pharmacy",
    places: ["store"],
    witness: false,
  },
  {
    id: "mw",
    name: "Moses Wanyama",
    cadre: "Store keeper",
    dept: "pharmacy",
    places: ["store"],
    witness: false,
  },
  {
    id: "ha",
    name: "Harriet Achieng",
    cadre: "Nurse in-charge",
    dept: "wards",
    places: ["wardA"],
    witness: true,
  },
  {
    id: "rn",
    name: "Ruth Nansubuga",
    cadre: "Nurse",
    dept: "wards",
    places: ["wardA"],
    witness: true,
  },
  {
    id: "pm",
    name: "Peter Mugisha",
    cadre: "Nurse",
    dept: "wards",
    places: ["wardA"],
    witness: true,
  },
  { id: "aa", name: "Agnes Apio", cadre: "Nurse", dept: "wards", places: ["wardA"], witness: true },
  { id: "do", name: "Denis Opio", cadre: "Nurse", dept: "wards", places: ["wardB"], witness: true },
  {
    id: "ca",
    name: "Christine Auma",
    cadre: "Nurse",
    dept: "wards",
    places: ["wardB"],
    witness: true,
  },
  {
    id: "ba",
    name: "Brenda Akot",
    cadre: "Nurse",
    dept: "wards",
    places: ["wardB"],
    witness: true,
  },
  {
    id: "it",
    name: "Ivan Tumusiime",
    cadre: "Nurse",
    dept: "wards",
    places: ["wardB"],
    witness: true,
  },
  {
    id: "mn",
    name: "Margaret Nakimuli",
    cadre: "Nurse",
    dept: "wards",
    places: ["epi"],
    witness: true,
  },
  {
    id: "sk",
    name: "Dr Samuel Kato",
    cadre: "Doctor",
    dept: "wards",
    places: ["wardA", "wardB"],
    witness: true,
  },
  {
    id: "pa",
    name: "Dr Patience Ainembabazi",
    cadre: "Doctor",
    dept: "wards",
    places: ["wardA", "wardB"],
    witness: true,
  },
];

export const slotKey = (wk: number, d: number, place: string, sh: ShiftId) =>
  `${wk}|${d}|${place}|${sh}`;

/** A sample roster for last week, this week and next, filled so the rest rules mostly hold, with gaps left. */
function sampleRoster(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const wk of [-1, 0, 1]) {
    const count: Record<string, number> = {};
    const on: Record<string, boolean> = {};
    for (let d = 0; d < 7; d++) {
      ROSTER_PLACES.forEach((p, pi) => {
        p.shifts.forEach((sh, si) => {
          const elig = PEOPLE.filter(
            (x) => x.places.includes(p.id) && !(sh === "call" && !x.witness),
          );
          let want = sh === "call" || p.id === "epi" || (p.id === "disp" && sh === "night") ? 1 : 2;
          if (wk === 1 && d >= 4) want = 0;
          if (wk === 0 && d === 5 && p.id === "disp" && sh === "night") want = 0;
          const cell: string[] = [];
          const start = (d * 2 + pi + si + (wk + 3) * 3) % elig.length;
          for (let i = 0; i < elig.length && cell.length < want; i++) {
            const x = elig[(start + i) % elig.length]!;
            if (on[`${d}|${x.id}`]) continue;
            if (sh === "day" && on[`${d - 1}|${x.id}|night`]) continue;
            if (sh !== "call" && (count[x.id] ?? 0) >= 5) continue;
            if (x.lic && x.lic.exp < TODAY && wk >= 0) continue;
            cell.push(x.id);
            on[`${d}|${x.id}`] = true;
            on[`${d}|${x.id}|${sh}`] = true;
            if (sh !== "call") count[x.id] = (count[x.id] ?? 0) + 1;
          }
          out[slotKey(wk, d, p.id, sh)] = cell;
        });
      });
    }
  }
  // One deliberate rest-rule break in this week's draft, so the check shows: Joan Atim works the dispensary's
  // Wednesday night and then Thursday's day shift.
  const strip = (d: number) => {
    for (const p of ROSTER_PLACES)
      for (const sh of p.shifts) {
        const k = slotKey(0, d, p.id, sh);
        out[k] = (out[k] ?? []).filter((x) => x !== "ja");
      }
  };
  strip(2);
  strip(3);
  out[slotKey(0, 2, "disp", "night")] = ["ja"];
  out[slotKey(0, 3, "disp", "day")] = ["ja", ...(out[slotKey(0, 3, "disp", "day")] ?? [])].slice(
    0,
    2,
  );
  return out;
}

function sampleSwaps(roster: Record<string, string[]>): Swap[] {
  const find = (pid: string, wk: number, fromD: number, sh?: ShiftId): Slot | null => {
    for (let d = fromD; d < 7; d++)
      for (const p of ROSTER_PLACES)
        for (const s of p.shifts)
          if ((!sh || s === sh) && roster[slotKey(wk, d, p.id, s)]?.includes(pid))
            return { wk, d, place: p.id, sh: s };
    return null;
  };
  const out: Swap[] = [];
  const g1 = find("ik", 1, 0, "day");
  if (g1)
    out.push({
      id: "r1",
      from: "ik",
      to: "ja",
      kind: "cover",
      give: g1,
      reason: "Family function upcountry",
      status: "colleague",
      log: ["Asked 11 Dec, 08:40"],
    });
  const g2 = find("ro", 1, 0);
  const t2 = find("ik", 1, 1);
  if (g2 && t2)
    out.push({
      id: "r2",
      from: "ro",
      to: "ik",
      kind: "swap",
      give: g2,
      take: t2,
      reason: "Clinic appointment",
      status: "incharge",
      log: ["Asked 10 Dec, 16:05", "Ivan Kizza accepted 10 Dec, 18:20"],
    });
  const g3 = find("ja", 1, 0);
  if (g3)
    out.push({
      id: "r3",
      from: "ja",
      to: "eb",
      kind: "cover",
      give: g3,
      reason: "",
      status: "declined",
      note: "I am at the regional stock review that day",
      log: ["Asked 9 Dec, 10:12", "Edward Byaruhanga declined 9 Dec, 12:30"],
    });
  const g4 = find("ro", -1, 2);
  if (g4)
    out.push({
      id: "r4",
      from: "pn",
      to: "ro",
      kind: "cover",
      give: g4,
      reason: "Pharmacy board exam",
      status: "approved",
      log: [
        "Asked 3 Dec, 09:00",
        "Ronald Ouma accepted 3 Dec, 09:45",
        "Edward Byaruhanga approved 3 Dec, 11:10",
      ],
    });
  return out;
}

/* ─── Messages ──────────────────────────────────────────────────────────────────────────────────────── */

export interface StaffTemplate {
  id: string;
  name: string;
  timing: string;
  value: string;
  hint: string;
  on: boolean;
  en: string;
  enDefault: string;
  lg: string;
  lgChecked: boolean;
  sent: number;
}
/** What Set-up adds to each patient reminder the Reminders page keeps (`s.smsRules`). */
export interface PatientExtra {
  timing: string;
  value: string;
  hint: string;
  lg: string;
  lgChecked: boolean;
  sent: number;
}
export type OutState = "delivered" | "sent" | "failed" | "queued";
export interface OutMsg {
  id: string;
  at: string;
  type: string;
  to: string;
  lang: string;
  state: OutState;
  note?: string;
}

const T = (
  id: string,
  name: string,
  timing: string,
  value: string,
  hint: string,
  en: string,
  sent: number,
): StaffTemplate => ({
  id,
  name,
  timing,
  value,
  hint,
  on: true,
  en,
  enDefault: en,
  lg: "",
  lgChecked: false,
  sent,
});

/* ─── The whole of Set-up ───────────────────────────────────────────────────────────────────────────── */

export interface SetupState {
  go: {
    items: GoItem[];
    target: string;
    phase: GoPhase;
    sig: { a: boolean; b: boolean };
    liveAt?: string;
    log: { when: string; what: string }[];
  };
  places: PlaceRec[];
  handovers: HandoverRec[];
  fridges: FridgeRec[];
  suppliers: Supplier[];
  groups: RuleGroup[];
  proposals: Proposal[];
  history: RuleEvent[];
  people: Person[];
  roster: Record<string, string[]>;
  published: Record<string, boolean>;
  swaps: Swap[];
  leaves: Leave[];
  prescribers: Prescriber[];
  delegs: Deleg[];
  delegLog: string[];
  reminders: { eve: boolean; change: boolean; unpub: boolean; lic: boolean };
  remTime: string;
  msg: {
    provider: {
      name: string;
      sender: string;
      key: string;
      cost: string;
      facility: string;
      connected: boolean;
    };
    staff: StaffTemplate[];
    patient: Record<string, PatientExtra>;
    outbox: OutMsg[];
    optOuts: { phone: string; note: string }[];
    budget: number;
    consent: [number, number];
  };
}

const roster = sampleRoster();

export const SETUP_SEED: SetupState = {
  go: {
    items: GO_ITEMS,
    target: "2026-12-23",
    phase: "setup",
    sig: { a: false, b: false },
    log: [
      { when: "7 Dec, 11:20", what: 'Edward Byaruhanga marked "Suppliers and the NMS cycle" done' },
      {
        when: "5 Dec, 16:05",
        what: 'MedSync support marked "Demo data kept in its own project" done',
      },
      { when: "5 Dec, 16:02", what: 'MedSync support marked "Development overrides unset" done' },
    ],
  },
  places: [
    P({
      id: "store",
      name: "Main store",
      kind: "Store",
      device: "Store desk",
      hours: "Weekdays, 08:00–17:00",
      from: "NMS, JMS",
      seen: 2,
      cold: ["Oxytocin", "Insulin, soluble"],
    }),
    P({
      id: "disp",
      name: "Dispensary",
      kind: "Dispensing point",
      device: "Dispensary station",
      hours: "24 hours",
      seen: 1,
      pay: true,
      cold: ["Insulin, soluble"],
    }),
    P({
      id: "wardA",
      name: "Ward 4B Medical",
      kind: "Ward",
      slots: ["08:00", "17:00", "20:00"],
      seen: 220,
      cold: ["Insulin, soluble"],
    }),
    P({ id: "wardB", name: "Ward 6 Surgical", kind: "Ward", seen: 9 }),
    P({
      id: "epi",
      name: "Immunisation clinic",
      kind: "Clinic",
      device: "Clinic tablet",
      hours: "Weekdays, 08:00–17:00",
      from: "UNEPI",
      slots: ["08:00"],
      seen: 35,
      free: true,
      cold: ["Vaccines and diluents"],
    }),
    P({
      id: "quar",
      name: "Quarantine",
      kind: "Quarantine",
      device: "Store desk",
      hours: "Weekdays, 08:00–17:00",
      slots: [],
      seen: 2,
    }),
    P({
      id: "oldth",
      name: "Old theatre store",
      kind: "Theatre",
      device: "Shared station",
      hours: "Day only, 08:00–17:00",
      slots: [],
      seen: 99999,
      closed: true,
      closedNote: "Closed 14 Aug 2026 by Edward Byaruhanga · theatre moved to the new block",
    }),
  ],
  handovers: [
    {
      place: "store",
      day: "11 Dec",
      slot: "08:00",
      who: "Moses Wanyama → Agnes Namuli",
      state: "done",
      at: "08:06",
      diffs: 0,
    },
    {
      place: "store",
      day: "10 Dec",
      slot: "17:00",
      who: "Agnes Namuli → Moses Wanyama",
      state: "done",
      at: "17:03",
      diffs: 0,
    },
    {
      place: "disp",
      day: "11 Dec",
      slot: "08:00",
      who: "Ronald Ouma → Joan Atim",
      state: "done",
      at: "08:12",
      diffs: 1,
    },
    {
      place: "disp",
      day: "10 Dec",
      slot: "17:00",
      who: "Ivan Kizza → Ronald Ouma",
      state: "done",
      at: "17:20",
      diffs: 0,
    },
    {
      place: "wardA",
      day: "11 Dec",
      slot: "08:00",
      who: "Ruth Nansubuga → Harriet Achieng",
      state: "missed",
      diffs: 0,
    },
    {
      place: "wardA",
      day: "10 Dec",
      slot: "20:00",
      who: "Peter Mugisha → Ruth Nansubuga",
      state: "done",
      at: "20:09",
      diffs: 0,
    },
    {
      place: "wardB",
      day: "11 Dec",
      slot: "08:00",
      who: "Christine Auma → Denis Opio",
      state: "done",
      at: "08:07",
      diffs: 0,
    },
    {
      place: "wardB",
      day: "10 Dec",
      slot: "17:00",
      who: "Brenda Akot → Christine Auma",
      state: "done",
      at: "17:14",
      diffs: 2,
    },
    {
      place: "epi",
      day: "11 Dec",
      slot: "08:00",
      who: "Margaret Nakimuli (opening count)",
      state: "done",
      at: "07:58",
      diffs: 0,
    },
  ],
  fridges: [
    { id: "f2", name: "Cold room", place: "store", sensor: "SN-44A1", last: "10:30", typed: [] },
    { id: "f1", name: "EPI fridge", place: "epi", sensor: "SN-44B7", last: "10:35", typed: [] },
    {
      id: "f3",
      name: "Dispensary fridge",
      place: "disp",
      sensor: "",
      last: "08:00",
      typed: [{ at: "08:00", by: "Joan Atim", reading: "5.1", inRange: true }],
    },
  ],
  suppliers: [
    {
      name: "NMS",
      what: "National Medical Stores · main supply, on the cycle",
      cycle: 2,
      next: "2026-12-28",
      lead: 21,
      budget: 48000000,
      used: 31200000,
      period: "this cycle",
      contact: "Account manager",
    },
    {
      name: "JMS",
      what: "Joint Medical Store · top-ups between NMS cycles",
      cycle: 0,
      next: "",
      lead: 7,
      budget: 12000000,
      used: 7450000,
      period: "this quarter",
      contact: "Sales desk",
    },
    {
      name: "UNEPI",
      what: "Vaccines and diluents for the immunisation clinic, through the district",
      cycle: 1,
      next: "2027-01-07",
      lead: 5,
      budget: 0,
      used: 0,
      period: "",
      contact: "District cold chain officer",
    },
  ],
  groups: RULE_GROUPS,
  proposals: [
    {
      id: "p1",
      gid: "cold",
      rule: "cold0",
      why: "NMS often delivers short-dated stock; we need longer notice to redistribute it",
      kind: "words",
      by: "Ivan Kizza",
      at: "10 Dec, 15:40",
      a: false,
      b: true,
    },
    {
      id: "p2",
      gid: "cd",
      rule: "cd2",
      why: "A new controlled injection is now stocked on Ward 4B",
      kind: "how",
      to: "Blocks",
      urgent: true,
      by: "Harriet Achieng",
      at: "11 Dec, 09:12",
      a: false,
      b: false,
    },
  ],
  history: [
    {
      when: "6 Dec",
      gid: "roster",
      rule: "Shifts a week",
      by: "Proposed by Edward Byaruhanga · signed by Edward Byaruhanga and the medical superintendent",
      kind: "Changed",
    },
    {
      when: "28 Nov",
      gid: "msg",
      rule: "Quiet hours",
      by: "Proposed by Ivan Kizza · signed by Edward Byaruhanga and the medical superintendent",
      kind: "Changed",
    },
    {
      when: "23 Nov",
      gid: "cd",
      rule: "Offline entries",
      by: 'Proposed by Edward Byaruhanga · rejected by the second signer: "Wards lose network for a full day at times"',
      kind: "Rejected",
    },
    {
      when: "20 Nov",
      gid: "cd",
      rule: "Group",
      by: "Signed by Edward Byaruhanga and the Clinical Safety Officer",
      kind: "Group signed",
    },
  ],
  people: PEOPLE,
  roster,
  published: { "-1": true },
  swaps: sampleSwaps(roster),
  leaves: [
    {
      id: "l1",
      pid: "ik",
      type: "Study leave",
      from: "2026-12-16",
      to: "2026-12-16",
      status: "pending",
      reason: "Continuing professional development course",
      log: ["Asked 10 Dec, 15:30"],
    },
    {
      id: "l2",
      pid: "an",
      type: "Annual leave",
      from: "2026-12-21",
      to: "2026-12-24",
      status: "approved",
      reason: "Family visit in Mbale",
      log: ["Asked 1 Dec, 10:00", "Edward Byaruhanga approved 1 Dec, 14:20"],
    },
    {
      id: "l3",
      pid: "pn",
      type: "Sick leave",
      from: "2026-12-02",
      to: "2026-12-03",
      status: "approved",
      reason: "",
      log: ["Asked 2 Dec, 06:40", "Edward Byaruhanga approved 2 Dec, 07:05"],
    },
  ],
  prescribers: [
    { name: "Dr Samuel Kato", cadre: "Medical officer", cd: true, limit: "" },
    { name: "Dr Patience Ainembabazi", cadre: "Medical officer", cd: true, limit: "" },
    { name: "Isaac Waiswa", cadre: "Clinical officer", cd: false, limit: "" },
    { name: "Lydia Nantongo", cadre: "Nurse prescriber", cd: true, limit: "Oral morphine only" },
  ],
  delegs: [{ id: "d1", to: "ik", places: ["disp"], until: "2026-12-31", publish: false }],
  delegLog: [
    "2 Dec 2026 · Edward Byaruhanga handed the Dispensary to Ivan Kizza until 31 Dec, without publishing",
  ],
  reminders: { eve: true, change: true, unpub: true, lic: true },
  remTime: "18:00",
  msg: {
    provider: {
      name: "Sample SMS provider",
      sender: "MEDSYNC",
      key: "••••••••••••",
      cost: "35",
      facility: "Lubiri RRH",
      connected: true,
    },
    staff: [
      T(
        "shift",
        "Shift tomorrow",
        "Time to send, the evening before",
        "18:00",
        "e.g. 18:00",
        "MedSync: Hello {first name}, you are on {shift} shift tomorrow, {date}, at {place}, {time}.",
        168,
      ),
      T(
        "change",
        "Shift changed",
        "Sent when a published shift changes",
        "at once",
        "at once",
        "MedSync: {first name}, your {date} shift changed. You are now on {shift} at {place}, {time}.",
        12,
      ),
      T(
        "unpub",
        "Next week not published",
        "Day to remind the in-charge",
        "Thursday 16:00",
        "e.g. Thursday 16:00",
        "MedSync: next week's pharmacy roster is not published yet. Please publish it today.",
        3,
      ),
      T(
        "lic",
        "Licence expiring",
        "Days before the licence expires",
        "30",
        "e.g. 30",
        "MedSync: {first name}, your practising licence expires on {date}. Please renew it and bring the new licence to the in-charge.",
        1,
      ),
    ],
    patient: {
      refill_due: {
        timing: "Days before the refill date",
        value: "3",
        hint: "e.g. 3",
        lg: "",
        lgChecked: false,
        sent: 412,
      },
      refill_missed: {
        timing: "Days after the missed date",
        value: "1, 7",
        hint: "comma-separated, e.g. 1, 7",
        lg: "",
        lgChecked: false,
        sent: 96,
      },
      course: {
        timing: "Day of the course to check in",
        value: "3",
        hint: "e.g. 3",
        lg: "",
        lgChecked: false,
        sent: 58,
      },
      epi: {
        timing: "Days before the visit",
        value: "1",
        hint: "e.g. 1",
        lg: "",
        lgChecked: false,
        sent: 0,
      },
    },
    outbox: [
      {
        id: "o1",
        at: "10:32",
        type: "Refill due",
        to: "+256 772 418 093",
        lang: "English",
        state: "delivered",
      },
      {
        id: "o2",
        at: "10:32",
        type: "Refill due",
        to: "+256 701 552 210",
        lang: "English",
        state: "delivered",
      },
      {
        id: "o3",
        at: "10:31",
        type: "Refill due",
        to: "+256 788 904 117",
        lang: "English",
        state: "failed",
        note: "Phone switched off",
      },
      {
        id: "o4",
        at: "09:30",
        type: "Shift changed",
        to: "+256 754 234 855",
        lang: "English",
        state: "delivered",
      },
      {
        id: "o5",
        at: "09:05",
        type: "Course check-in",
        to: "+256 703 116 482",
        lang: "English",
        state: "sent",
      },
      {
        id: "o6",
        at: "07:00",
        type: "Refill missed",
        to: "+256 752 008 361",
        lang: "English",
        state: "delivered",
        note: "Held overnight by quiet hours",
      },
      {
        id: "o7",
        at: "Thu 20:15",
        type: "Refill due",
        to: "+256 781 447 029",
        lang: "English",
        state: "delivered",
        note: "Held by quiet hours, went at 07:00",
      },
      {
        id: "o8",
        at: "10:38",
        type: "Refill missed",
        to: "+256 712 660 245",
        lang: "English",
        state: "queued",
        note: "Waiting for the provider",
      },
    ],
    optOuts: [
      { phone: "+256 772 300 118", note: "Replied STOP · 9 Dec" },
      { phone: "+256 704 921 650", note: "Wrong number · 6 Dec · at the desk" },
      { phone: "+256 785 112 904", note: "Replied STOP · 28 Nov" },
    ],
    budget: 60000,
    consent: [3412, 4020],
  },
};
