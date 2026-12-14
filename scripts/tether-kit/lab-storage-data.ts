/**
 * Sample storage: where kept specimens sit (unit, rack, box, position), how long each is kept, who asked for one
 * back, what was thrown away and who watched, and what a fridge excursion did to what was inside. Pure data and
 * rules, no React. Only types come from `lab-data.ts` (it imports this file's types), so nothing here runs there.
 *
 * Retention periods are a published sample, not CSO-signed: The Royal College of Pathologists and the Institute of
 * Biomedical Science, "The retention and storage of pathological records and specimens", 6th edition (G031,
 * October 2025, which replaces the 5th edition of 2015), sections 5.2, 5.5, 5.7, 5.18, 5.20 and 6.2, read for
 * this desk. Where the document gives no period for a kind of sample, the period is not set. Where each kind is
 * kept (fridge, freezer, slide cabinet) is the lab's own setting, not from the document. Units, racks, boxes and
 * every stored sample are invented demo data.
 */
import type { Equipment, LabState } from "./lab-data";

import { PTS, test } from "./lab-data";

/* ─── Time: minutes from today 00:00 (Friday 11 December 2026); negative is an earlier day ───────── */

export const NOW_T = 10 * 60 + 40;
const BASE = Date.UTC(2026, 11, 11);
const DAY = 24 * 60;
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const tAt = (day: number, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return day * DAY + h! * 60 + m!;
};
export const dayOfT = (t: number) => Math.floor(t / DAY);
const clock = (t: number) => {
  const m = ((t % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** "Sunday 13 December", with the year when it is not 2026. */
export function dateWord(day: number) {
  const d = new Date(BASE + day * DAY * 60 * 1000);
  const y = d.getUTCFullYear();
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}${y === 2026 ? "" : ` ${y}`}`;
}
/** "today 09:15", "Sunday 13 December 09:15"; a date far off has no time. */
export function whenWord(t: number) {
  const day = dayOfT(t);
  if (day === 0) return `today ${clock(t)}`;
  if (Math.abs(day) > 31) return dateWord(day);
  return `${dateWord(day)} ${clock(t)}`;
}
/** How far a time is from now, in words: "in 3 h", "in 2 days", "2 days ago". */
export function fromNow(t: number) {
  const m = t - NOW_T;
  const a = Math.abs(m);
  const unit = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const w =
    a < 60
      ? `${a} min`
      : a < DAY
        ? `${Math.round(a / 60)} h`
        : a < 60 * DAY
          ? unit(Math.round(a / DAY), "day")
          : a < 730 * DAY
            ? unit(Math.round(a / (30 * DAY)), "month")
            : unit(Math.round(a / (365 * DAY)), "year");
  return m >= 0 ? `in ${w}` : `${w} ago`;
}
/** In this calendar month (December 2026). */
export const thisMonth = (t: number) => dayOfT(t) >= -10;

/* ─── The retention policy ───────────────────────────────────────────────────────────────────────── */

export type RuleId =
  | "serum"
  | "wb"
  | "coag"
  | "fluid"
  | "urine"
  | "film"
  | "mfilm"
  | "bmfilm"
  | "anc"
  | "nsi"
  | "culture"
  | "isolate"
  | "referred"
  | "tx"
  | "rapid"
  | "bga";
export type Keep = "fridge" | "freezer" | "room" | "none";
export const KEEP_WORD: Record<Keep, string> = {
  fridge: "Specimen fridge",
  freezer: "Freezer",
  room: "Slide cabinet",
  none: "Not kept",
};
export interface Rule {
  id: RuleId;
  type: string;
  section: string;
  /** The period in words, as the document gives it. */
  keep: string;
  /** Hours from the final report; null is not set (or not a fixed period); 0 is not kept. */
  hours: number | null;
  /** The document's section, or why none applies. */
  clause: string;
  /** Where the lab keeps it: the lab's own setting, not from the document. */
  place: Keep;
}
export const RETENTION_SOURCE =
  "The Royal College of Pathologists and the Institute of Biomedical Science, The retention and storage of pathological records and specimens, 6th edition (G031, October 2025; replaces the 5th edition, 2015)";
export const RETENTION_LABEL = "Sample, not CSO-signed";
export const RULES: Rule[] = [
  {
    id: "serum",
    type: "Serum or plasma",
    section: "Chemistry, serology",
    keep: "48 hours after the final report",
    hours: 48,
    clause: "5.2",
    place: "fridge",
  },
  {
    id: "wb",
    type: "Whole blood (EDTA), full blood count",
    section: "Haematology",
    keep: "24 hours",
    hours: 24,
    clause: "5.7",
    place: "fridge",
  },
  {
    id: "coag",
    type: "Coagulation sample",
    section: "Haematology",
    keep: "May be discarded after 24 hours",
    hours: 24,
    clause: "5.5",
    place: "fridge",
  },
  {
    id: "fluid",
    type: "Body fluids, aspirates and swabs",
    section: "All",
    keep: "48 hours after the final report",
    hours: 48,
    clause: "5.5",
    place: "fridge",
  },
  {
    id: "urine",
    type: "Urine, easily repeated",
    section: "Parasitology",
    keep: "Not kept: discard once the final report is authorised",
    hours: 0,
    clause: "5.5",
    place: "none",
  },
  {
    id: "film",
    type: "Blood film, routine",
    section: "Haematology",
    keep: "7 days after the final report",
    hours: 7 * 24,
    clause: "5.18.2",
    place: "room",
  },
  {
    id: "mfilm",
    type: "Malaria and other microbiological films",
    section: "Parasitology, microbiology",
    keep: "7 days after the final report",
    hours: 7 * 24,
    clause: "5.18.1",
    place: "room",
  },
  {
    id: "bmfilm",
    type: "Bone marrow aspirate film, stained, used for diagnosis",
    section: "Haematology",
    keep: "At least 8 years",
    hours: 8 * 365 * 24,
    clause: "5.18.5",
    place: "room",
  },
  {
    id: "anc",
    type: "Serum from the first antenatal booking visit",
    section: "Serology",
    keep: "2 years",
    hours: 2 * 365 * 24,
    clause: "5.2",
    place: "freezer",
  },
  {
    id: "nsi",
    type: "Serum after a needlestick injury or other exposure",
    section: "Serology",
    keep: "At least 2 years",
    hours: 2 * 365 * 24,
    clause: "5.2",
    place: "freezer",
  },
  {
    id: "culture",
    type: "Positive culture, most",
    section: "Microbiology",
    keep: "24 to 48 hours after the final report (48 hours here)",
    hours: 48,
    clause: "5.20",
    place: "freezer",
  },
  {
    id: "isolate",
    type: "Isolate of clinical importance: blood culture, CSF, enteric pathogen",
    section: "Microbiology",
    keep: "At least 7 days after the final report",
    hours: 7 * 24,
    clause: "5.20",
    place: "freezer",
  },
  {
    id: "referred",
    type: "Isolate referred to a reference laboratory",
    section: "Microbiology",
    keep: "Until the reference laboratory's final report",
    hours: null,
    clause: "5.20",
    place: "freezer",
  },
  {
    id: "tx",
    type: "Blood for group, screen or crossmatch",
    section: "Blood transfusion",
    keep: "7 days from group and screen; 14 days after a transfusion",
    hours: 7 * 24,
    clause: "6.2.1, 6.2.2",
    place: "fridge",
  },
  {
    id: "rapid",
    type: "Capillary blood for a rapid test",
    section: "Serology, parasitology",
    keep: "Not set",
    hours: null,
    clause: "The document gives no period",
    place: "none",
  },
  {
    id: "bga",
    type: "Whole blood for blood gas or ionised calcium",
    section: "Chemistry",
    keep: "Not set",
    hours: null,
    clause: "The document gives no period",
    place: "none",
  },
];
export const rule = (id: RuleId) => RULES.find((r) => r.id === id)!;

/** The rule for a desk test, from its section and specimen in the catalogue. */
export function ruleOfTest(testId: string): RuleId {
  const t = test(testId);
  const sp = t.specimen.toLowerCase();
  if (sp.includes("urine")) return "urine";
  if (t.id === "bs") return "mfilm";
  if (sp.startsWith("edta whole blood")) return "wb";
  if (sp.includes("serum") || sp.includes("plasma")) return "serum";
  if (sp.includes("capillary")) return "rapid";
  return "bga";
}
/**
 * A microbiology isolate's rule from the culture's own data: a blood culture or CSF isolate, or an enteric pathogen
 * (Salmonella Typhi), is of clinical importance (5.20); any other positive culture follows the general rule.
 * Multi-resistant isolates are not picked out here: the section lead marks them by a hold.
 */
export const ruleOfIsolate = (type: string, org: string): RuleId =>
  type === "blood" || type === "csf" || org === "sty" ? "isolate" : "culture";
/** Retain until: the final report plus the rule's period; null when the rule sets none. */
export function retainOf(r: RuleId, reported: number): number | null {
  const h = rule(r).hours;
  return h === null ? null : reported + h * 60;
}

/* ─── Units, racks, boxes, positions ─────────────────────────────────────────────────────────────── */

export interface StBox {
  id: string;
  name: string;
  rows: number;
  cols: number;
}
export interface StRack {
  id: string;
  name: string;
  boxes: StBox[];
}
export interface StUnit {
  id: string;
  name: string;
  /** The Equipment register entry whose temperature readings this unit uses; none for a room cabinet. */
  eq?: string;
  where: string;
  kind: Exclude<Keep, "none">;
  note?: string;
  racks: StRack[];
}
export interface StPlace {
  unit: string;
  rack: string;
  box: string;
  /** Row-major index in the box, from 0. */
  pos: number;
}
const ROW = "ABCDEFGHIJ";
export const posWord = (b: StBox, pos: number) =>
  `${ROW[Math.floor(pos / b.cols)]}${(pos % b.cols) + 1}`;

/* ─── Stored samples, retrievals, disposals ──────────────────────────────────────────────────────── */

export interface StEvent {
  t: number;
  what: string;
  by: string;
}
export type HoldKind = "legal" | "investigation";
export const HOLD_WORD: Record<HoldKind, string> = {
  legal: "Legal hold",
  investigation: "Investigation hold",
};
export interface StHold {
  kind: HoldKind;
  why: string;
  by: string;
  t: number;
}
export type Decision = "kept" | "discard" | "note";
export const DECISION_WORD: Record<Decision, string> = {
  kept: "Kept: still fit for use",
  discard: "Discard: not fit for use",
  note: "Kept, with a note on its results",
};
export interface StSample {
  /** The lab number: LB- for a specimen, MB-…-n for an isolate. */
  id: string;
  pt: { name: string; no: string };
  test: string;
  rule: RuleId;
  section: string;
  /** The final report. */
  reported: number;
  stored: number;
  storedBy: string;
  retain: number | null;
  place: StPlace;
  state: "stored" | "out" | "disposed";
  hold?: StHold;
  events: StEvent[];
  /** The lead's assessment after a temperature excursion in its unit. */
  excursion?: { key: string; decision: Decision; note?: string; by: string; t: number };
}
export type Why = "addon" | "repeat" | "referral" | "investigation";
export const WHY_WORD: Record<Why, string> = {
  addon: "Add-on test",
  repeat: "Repeat",
  referral: "Referral",
  investigation: "Investigation",
};
export interface StRetrieval {
  id: string;
  sample: string;
  why: Why;
  test?: string;
  askedBy: string;
  t: number;
  note?: string;
  state: "asked" | "out" | "back" | "cancelled";
  out?: { by: string; t: number };
  back?: { by: string; t: number; note?: string };
}
export type Method = "incinerate" | "autoclave" | "sharps";
/** The lab's waste policy, as demo text (no source). */
export const METHOD_WORD: Record<Method, string> = {
  incinerate: "Yellow bag to the hospital incinerator",
  autoclave: "Autoclave, then the incinerator",
  sharps: "Slide box into the sharps bin, then the incinerator",
};
export const METHOD_NOTE: Record<Method, string> = {
  incinerate: "Blood, serum, plasma and body fluids in their tubes, caps on",
  autoclave: "Cultures and isolates: autoclaved in the lab before they leave it",
  sharps: "Glass slides and films",
};
export interface StDisposal {
  id: string;
  t: number;
  by: string;
  witness: string;
  method: Method;
  ids: string[];
}
export interface StoreState {
  units: StUnit[];
  samples: StSample[];
  retrievals: StRetrieval[];
  disposals: StDisposal[];
  /** Excursions the lead has assessed, by key (equipment id and reading slot). */
  assessed: Record<string, { by: string; t: number; nc?: string; note?: string }>;
}

/** The dialog the storage page has open. */
export type StAct = "store" | "retrieve" | "checkout" | "checkin" | "dispose" | "hold" | "assess";
export type StoreAsk = {
  kind: "st";
  act: StAct;
  id?: string;
  ids?: string[];
  at?: StPlace;
};

/* ─── Rules the page computes ────────────────────────────────────────────────────────────────────── */

export const unitOf = (st: StoreState, id: string) => st.units.find((u) => u.id === id)!;
export function boxOf(st: StoreState, p: Pick<StPlace, "unit" | "box">) {
  const u = unitOf(st, p.unit);
  for (const r of u.racks) {
    const b = r.boxes.find((x) => x.id === p.box);
    if (b) return { unit: u, rack: r, box: b };
  }
  throw new Error(`No box ${p.box}`);
}
export const placeWord = (st: StoreState, p: StPlace) => {
  const { unit, rack, box } = boxOf(st, p);
  return `${unit.name} · ${rack.name} · ${box.name} · ${posWord(box, p.pos)}`;
};
/** "Rack A, chemistry · Box 1": a box named with its rack. */
export const boxWord = (st: StoreState, p: Pick<StPlace, "unit" | "box">) => {
  const { rack, box } = boxOf(st, p);
  return `${rack.name} · ${box.name}`;
};
/** Samples taking a place in a box (stored, or out and coming back). */
export const inBox = (st: StoreState, boxId: string) =>
  st.samples.filter((x) => x.state !== "disposed" && x.place.box === boxId);
export const capacity = (b: StBox) => b.rows * b.cols;
/** The free positions of a box in order, from `from` on. */
export function freeFrom(
  st: StoreState,
  unit: string,
  boxId: string,
  from = 0,
  taken: number[] = [],
) {
  const { box } = boxOf(st, { unit, box: boxId });
  const used = new Set([...inBox(st, boxId).map((x) => x.place.pos), ...taken]);
  const out: number[] = [];
  for (let i = 0; i < capacity(box); i++) if (i >= from && !used.has(i)) out.push(i);
  return out;
}
export const isDue = (x: StSample) =>
  x.state === "stored" && x.retain !== null && x.retain <= NOW_T;

/** The unit's reading now: the last one typed today on its Equipment entry, with the same words. */
export function readingOf(s: LabState, u: StUnit) {
  const e: Equipment | undefined = u.eq ? s.equipment.find((x) => x.id === u.eq) : undefined;
  const last = e?.temps?.at(-1);
  const band = e?.band ? `${e.band.lo} to ${e.band.hi} °C` : undefined;
  return { e, last, band, out: !!last && !last.inBand };
}
/** An out-of-band reading today on a unit: its key, and the samples inside when it was read. */
export function excursionsOf(s: LabState) {
  return s.store.units.flatMap((u) => {
    const r = readingOf(s, u);
    const bad = (r.e?.temps ?? []).filter((t) => !t.inBand);
    return bad.map((t) => {
      const key = `${u.eq}:${t.slot}`;
      return {
        key,
        unit: u,
        reading: t,
        band: r.band ?? "",
        samples: s.store.samples.filter((x) => x.state !== "disposed" && x.place.unit === u.id),
        done: s.store.assessed[key],
      };
    });
  });
}
export type Excursion = ReturnType<typeof excursionsOf>[number];

/** Something released and kept that has no place yet. */
export interface Candidate {
  id: string;
  pt: { name: string; no: string };
  test: string;
  rule: RuleId;
  section: string;
  reported: number;
  from: string;
}
/** Released specimens and finished isolates that the policy keeps and that are not stored yet. */
export function toStore(s: LabState): Candidate[] {
  const have = new Set(s.store.samples.map((x) => x.id));
  const specs: Candidate[] = s.specs
    .filter((x) => x.stage === "released" && x.released)
    .map((x) => {
      const t = test(x.test);
      return {
        id: x.id,
        pt: { name: PTS[x.pt]!.name, no: PTS[x.pt]!.no },
        test: t.name,
        rule: ruleOfTest(x.test),
        section: t.section,
        reported: tAt(0, x.released!),
        from: x.from,
      };
    });
  const isolates: Candidate[] = s.micro.cultures
    .filter((c) => c.final)
    .flatMap((c) =>
      c.isolates.map((iso) => ({
        id: `${c.id}-${iso.no}`,
        pt: { name: PTS[c.pt]?.name ?? c.pt, no: PTS[c.pt]?.no ?? "" },
        test: "Culture isolate",
        rule: ruleOfIsolate(c.type, iso.org),
        section: "micro",
        reported: tAt(-c.final!.at.d, c.final!.at.t),
        from: c.from,
      })),
    );
  return [...specs, ...isolates].filter((c) => !have.has(c.id) && (rule(c.rule).hours ?? 0) > 0);
}

/** The page's badge: disposals due, retrievals asked for, units out of band. */
export function storeCount(s: LabState) {
  const st = s.store;
  const due = st.samples.filter((x) => isDue(x) && !x.hold).length;
  const asked = st.retrievals.filter((r) => r.state === "asked").length;
  const out = st.units.filter((u) => readingOf(s, u).out).length;
  return due + asked + out;
}

/* ─── Blood bank samples: kept by the transfusion laboratory, on its own rule ───────────────────── */

const BACK: Record<string, number> = {
  Friday: 0,
  Thursday: 1,
  Wednesday: 2,
  Tuesday: 3,
  Monday: 4,
  Sunday: 5,
  Saturday: 6,
};
/** "Thursday 17:20", "today 09:10" or "09:10" in the transfusion data, as a time; null when it cannot be read. */
function txTime(raw: string | undefined, day: number): number | null {
  if (!raw) return null;
  const m = /^(?:(today|[A-Z][a-z]+day) )?(\d{2}:\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const back = !m[1] ? day : m[1] === "today" ? 0 : BACK[m[1]];
  return back === undefined ? null : tAt(-back, m[2]!);
}
/**
 * Each blood bank sample and how long it is kept, from the transfusion page's own data: 7 days from group and
 * screen, and 14 days after any unit given on that request was transfused (G031 6.2.1, 6.2.2).
 */
export function txSamplesOf(s: LabState) {
  return s.tx.requests.flatMap((r) =>
    r.samples
      .filter((x) => !x.rejected)
      .map((x) => {
        const grouped = txTime(x.groupedAt, x.day);
        const given = r.allocations
          .map((a) => s.tx.units.find((u) => u.id === a.unit)?.transfused?.at)
          .map((at) => txTime(at, 0))
          .filter((t): t is number => t !== null);
        const fromGroup = grouped === null ? null : grouped + 7 * DAY;
        const fromTx = given.length ? Math.max(...given) + 14 * DAY : null;
        const until =
          fromGroup === null && fromTx === null ? null : Math.max(fromGroup ?? 0, fromTx ?? 0);
        return {
          id: x.id,
          req: r.id,
          pt: r.pt,
          grouped,
          transfused: given.length ? Math.max(...given) : null,
          until,
          why: fromTx !== null && fromTx >= (fromGroup ?? 0) ? "transfused" : "grouped",
        };
      }),
  );
}
