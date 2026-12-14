/**
 * The lab request form's rules, read from the lab desk as it stands: the test menu (what is on, referred or not
 * offered, its hours, its stated turnaround, a reagent out), the tube and container per test and the acceptance
 * criteria from Ward orders, the partners and their agreed turnaround from Send-outs, microbiology's questions,
 * the held-from-SMS rule, the analysers, QC, stock, recalls and downtime. Pure data and rules, no React.
 *
 * Nothing here sets a clinical number. Volumes appear only where the catalogue's specimen text gives one, and are
 * quoted, not added up. The duplicate check looks at today only (the desk holds one day). The 72-hour antibiotic
 * question is the owner's wording for the request form, a sample, not CSO-signed. Which tests share one tube is a
 * sample rule (tests that accept the same kind of blood tube share it), not CSO-signed; the lab confirms.
 */
import type { LabState, Test, TestSection } from "./lab-data";
import type { SectionKey } from "./lab-menu-catalogue";
import type { MenuEntry, Profile } from "./lab-menu-data";
import type { CheckId, RoundId, WardOrder } from "./lab-orders-data";

import { analyserDown, NOW, PTS, qcHeld, stockOf, TESTS } from "./lab-data";
import { liveDowntime } from "./lab-downtime-data";
import { CATALOGUE } from "./lab-menu-catalogue";
import { HOURS_WORD } from "./lab-menu-data";
import { AGE_LIMIT, applies, containerOf, CRITERIA, DESK_CAT, NO_TUBE } from "./lab-orders-data";

/* ─── Test ids: the desk's and the catalogue's ────────────────────────────────────────────────────── */

/** Desk test id → catalogue id: Ward orders' map, plus the referred tests it does not carry. */
const DESK_TO_CAT: Record<string, string> = {
  ...DESK_CAT,
  vl: "hiv_viral_load",
  eid: "hiv_eid_pcr",
  tbc: "tb_culture",
  xpert: "tb_xpert",
  histo: "histology_biopsy",
};
const CAT_TO_DESK: Record<string, string> = Object.fromEntries(
  Object.entries(DESK_TO_CAT).map(([d, c]) => [c, d]),
);
export const deskIdOf = (catId: string): string | undefined => CAT_TO_DESK[catId];
const deskTest = (catId: string): Test | undefined => {
  const d = CAT_TO_DESK[catId];
  return d ? TESTS.find((t) => t.id === d) : undefined;
};

/* ─── Sections, as the lab names its benches ──────────────────────────────────────────────────────── */

export type ReqSection =
  | "haem"
  | "chem"
  | "para"
  | "sero"
  | "micro"
  | "mol"
  | "histo"
  | "tx"
  | "ref";
export const REQ_SECTION_WORD: Record<ReqSection, string> = {
  haem: "Haematology",
  chem: "Clinical chemistry",
  para: "Parasitology",
  sero: "Serology",
  micro: "Microbiology",
  mol: "Molecular",
  histo: "Histopathology",
  tx: "Blood transfusion",
  ref: "Referred",
};
export const REQ_SECTIONS: ReqSection[] = [
  "haem",
  "chem",
  "para",
  "sero",
  "micro",
  "mol",
  "histo",
  "tx",
  "ref",
];
const SECTION_OF: Record<SectionKey, ReqSection> = {
  haematology: "haem",
  blood_transfusion: "tx",
  clinical_chemistry: "chem",
  immunology_serology: "sero",
  microbiology: "micro",
  parasitology: "para",
  molecular: "mol",
  histopathology_cytology: "histo",
};
/** The bench section a catalogue test gets when it joins the desk's test list (micro runs on the manual bench). */
const BENCH_OF: Record<ReqSection, TestSection> = {
  haem: "haem",
  chem: "chem",
  para: "para",
  sero: "sero",
  micro: "para",
  mol: "sero",
  histo: "ref",
  tx: "haem",
  ref: "ref",
};

/* ─── The menu as the lab has it now ──────────────────────────────────────────────────────────────── */

export interface MenuTest {
  /** The catalogue id. */
  id: string;
  /** The desk's own test id, when the bench already carries it. */
  desk?: string;
  name: string;
  short: string[];
  cat: SectionKey;
  /** The lab's section, or Referred when the lab sends it out. */
  section: ReqSection;
  specimen: string;
  tube: string;
  restricted: string;
  /** This lab's menu entry; none when the lab does not offer it. */
  entry?: MenuEntry;
}
export function menuTests(s: Pick<LabState, "menu">): MenuTest[] {
  return CATALOGUE.map((c) => {
    const entry = s.menu.entries[c.id];
    const own = SECTION_OF[entry?.section ?? c.section];
    return {
      id: c.id,
      desk: CAT_TO_DESK[c.id],
      name: c.name,
      short: c.short,
      cat: c.section,
      section: entry?.where === "ref" ? "ref" : own,
      specimen: c.specimen,
      tube: c.tube,
      restricted: c.restricted,
      entry,
    };
  });
}
export const isOffered = (t: MenuTest) => !!t.entry && t.entry.where !== "off";
export const isTransfusion = (t: MenuTest) => t.cat === "blood_transfusion";
/** Why a test cannot go on this form, or null. */
export function cannotAsk(t: MenuTest): string | null {
  if (!isOffered(t)) return "Not on this lab's menu. Phone the lab before asking.";
  if (isTransfusion(t)) return "Blood transfusion has its own request.";
  return null;
}

/** How well a test matches: an exact short name first, then a name or short name that starts so, then the rest. */
function matchRank(t: MenuTest, n: string): number {
  const shorts = t.short.map((x) => x.toLowerCase());
  const name = t.name.toLowerCase();
  if (shorts.includes(n) || name === n) return 0;
  if (name.startsWith(n) || shorts.some((x) => x.startsWith(n))) return 1;
  if (name.includes(n) || shorts.some((x) => x.includes(n))) return 2;
  return t.specimen.toLowerCase().includes(n) ? 3 : 4;
}

/** The menu filtered by a search and a section, best match first (the catalogue's order within a rank). */
export function searchMenu(all: MenuTest[], q: string, section: ReqSection | "") {
  const n = q.trim().toLowerCase();
  const inSection = all.filter((t) => !section || t.section === section);
  if (!n) return inSection;
  return inSection
    .map((t, i) => ({ t, i, r: matchRank(t, n) }))
    .filter((x) => x.r < 4)
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.t);
}

/** A profile of the lab's menu as this form can take it: the tests it adds, and those it cannot, with why. */
export function profileOf(all: MenuTest[], p: Profile) {
  const add: MenuTest[] = [];
  const skip: { test: MenuTest; why: string }[] = [];
  for (const id of p.tests) {
    const t = all.find((x) => x.id === id);
    if (!t) continue;
    const no = cannotAsk(t);
    if (no) skip.push({ test: t, why: no });
    else add.push(t);
  }
  return { add, skip };
}

/** The quick picks: common requests, shown only while they are on the menu. */
export const QUICK = [
  "fbc",
  "malaria_smear",
  "malaria_rdt",
  "urea_electrolytes",
  "lft",
  "glucose_random",
  "blood_culture",
  "urinalysis_complete",
  "hiv_rapid",
] as const;

/* ─── Questions each test needs on the form ───────────────────────────────────────────────────────── */

export interface Question {
  id: string;
  ask: string;
  /** Chips; a question without options takes typed text. */
  options?: readonly string[];
  /** Asked only when another of this test's answers is one of these. */
  when?: readonly [string, readonly string[]];
  note?: string;
}

const FASTING = new Set(["glucose_fasting", "lipid_panel"]);
const HIV_DIAGNOSIS = new Set(["hiv_rapid", "dual_hiv_syphilis_rdt", "hiv_eid_pcr"]);
/**
 * Tests whose result never goes to the patient by SMS, WhatsApp, email or the app: the owner's rule on the lab
 * report (SMS_HOLD in lab-report.tsx: HIV, hepatitis B and syphilis), by catalogue id.
 */
const SMS_HOLD = new Set([
  "hiv_rapid",
  "dual_hiv_syphilis_rdt",
  "hbsag",
  "hbv_viral_load",
  "syphilis",
]);
const HORMONE = /hCG|pregnan|progesterone|oestradiol|estradiol|follicle|luteini|prolactin/i;
const CULTURE_URINE = "urine_culture";
/** Micro specimens whose site the type itself says. */
const SITE_SAID = new Set(["blood_culture", "urine_culture", "csf_culture", "sputum_culture"]);

export const smsHeld = (t: MenuTest) => SMS_HOLD.has(t.id) || t.restricted === "hiv";
export const isCulture = (t: MenuTest) => t.cat === "microbiology";

export function questionsFor(t: MenuTest, sex: "Female" | "Male"): Question[] {
  const q: Question[] = [];
  if (FASTING.has(t.id) || /fasting/i.test(t.name))
    q.push({ id: "fasting", ask: "Fasting", options: ["Fasting", "Not fasting", "Not known"] });
  if (isCulture(t)) {
    if (t.id === "blood_culture") {
      q.push({ id: "drawn", ask: "Drawn from", options: ["A peripheral vein", "A line"] });
      q.push({ id: "line", ask: "Which line", when: ["drawn", ["A line"]] });
    }
    if (t.id === CULTURE_URINE)
      q.push({
        id: "how",
        ask: "Collected as",
        options: ["Midstream", "From a catheter", "Other"],
      });
    if (!SITE_SAID.has(t.id))
      q.push({ id: "site", ask: "Specimen site", note: "As the micro page records it" });
    q.push({
      id: "abx",
      ask: "Antibiotics in the last 72 hours",
      options: ["None", "Yes", "Not known"],
    });
    q.push({ id: "abx_what", ask: "Which, and when started", when: ["abx", ["Yes"]] });
  }
  if (HIV_DIAGNOSIS.has(t.id)) {
    q.push({ id: "counsel", ask: "Pre-test counselling", options: ["Given", "Not given"] });
    q.push({ id: "consent", ask: "Consent", options: ["Recorded", "Not given"] });
  }
  if (sex === "Female" && HORMONE.test(t.name)) {
    q.push({
      id: "lmp",
      ask: "Last menstrual period",
      options: ["Date known", "Not known", "Not applicable"],
    });
    q.push({ id: "lmp_date", ask: "Date of the last period", when: ["lmp", ["Date known"]] });
  }
  return q;
}

export type Answers = Record<string, string>;
export const akey = (test: string, q: string) => `${test}:${q}`;
/** The questions in force: those without a condition, and those whose condition is met. */
export function asked(t: MenuTest, sex: "Female" | "Male", a: Answers): Question[] {
  return questionsFor(t, sex).filter(
    (q) => !q.when || q.when[1].includes(a[akey(t.id, q.when[0])] ?? ""),
  );
}
export function unanswered(tests: MenuTest[], sex: "Female" | "Male", a: Answers) {
  return tests.flatMap((t) =>
    asked(t, sex, a)
      .filter((q) => !(a[akey(t.id, q.id)] ?? "").trim())
      .map((q) => ({ test: t, q })),
  );
}

/* ─── Tubes and containers ────────────────────────────────────────────────────────────────────────── */

/** Kinds of blood tube a test may share; anything else goes in its own container. */
const KINDS: { id: string; word: string; re: RegExp }[] = [
  { id: "edta", word: "EDTA (purple)", re: /\bEDTA\b/i },
  { id: "citrate", word: "Sodium citrate (light blue)", re: /citrate/i },
  { id: "fluoride", word: "Fluoride oxalate (grey)", re: /fluoride/i },
  { id: "plain", word: "Plain (red) or SST (gold)", re: /plain \(red|\bSST\b|gold/i },
  { id: "heparin", word: "Lithium heparin (green)", re: /lithium heparin/i },
  {
    id: "capillary",
    word: "Capillary (fingerprick)",
    re: /^\s*(direct\s+)?capillary|finger ?prick/i,
  },
];
/** The kinds a tube text allows, in the catalogue's order of preference. */
function kindsOf(tube: string): string[] {
  if (/blood culture bottle/i.test(tube)) return [];
  const out: string[] = [];
  for (const piece of tube.split(/;|,| or /i)) {
    if (/\bnever\b|\bnot\b/i.test(piece)) continue;
    const k = KINDS.find((x) => x.re.test(piece));
    if (k && !out.includes(k.id)) out.push(k.id);
  }
  return out;
}

export interface Tube {
  key: string;
  word: string;
  /** The catalogue's own text for each test in it. */
  tests: { test: MenuTest; text: string }[];
  shared: boolean;
  /** Quoted from the catalogue's specimen field, when it gives a volume. */
  volume: string | null;
  /** The published age limits (Ward orders, NHLS) of the tests in it. */
  limits: { test: MenuTest; rule: string; src: string }[];
}

const VOLUME = /\d\s*(?:[-–]\s*\d+\s*)?mL/i;

export function tubePlan(tests: MenuTest[]): Tube[] {
  const kinds = new Map(tests.map((t) => [t.id, kindsOf(t.tube)]));
  const fixed = new Set(
    tests.filter((t) => kinds.get(t.id)!.length === 1).map((t) => kinds.get(t.id)![0]!),
  );
  const tubes: Tube[] = [];
  const limitOf = (t: MenuTest) => {
    const l = t.desk ? AGE_LIMIT[t.desk] : undefined;
    return l ? [{ test: t, rule: l.rule, src: l.src }] : [];
  };
  for (const t of tests) {
    const ks = kinds.get(t.id)!;
    const k = ks.find((x) => fixed.has(x)) ?? ks[0];
    const text = t.tube || NO_TUBE;
    const volume = VOLUME.test(t.specimen) ? t.specimen : null;
    const into = k ? tubes.find((x) => x.key === k) : undefined;
    if (into) {
      into.tests.push({ test: t, text });
      into.shared = true;
      into.volume = into.volume ?? volume;
      into.limits.push(...limitOf(t));
      continue;
    }
    if (k) fixed.add(k);
    tubes.push({
      key: k ?? `own-${t.id}`,
      word: k ? KINDS.find((x) => x.id === k)!.word : t.tube || NO_TUBE,
      tests: [{ test: t, text }],
      shared: false,
      volume,
      limits: limitOf(t),
    });
  }
  return tubes;
}

/** What reception will check on arrival (Ward orders' criteria) for these tests. */
export function receptionChecks(tests: MenuTest[]): { id: CheckId; ask: string }[] {
  return CRITERIA.filter((c) => tests.some((t) => applies(c.id, t.desk ?? t.id))).map((c) => ({
    id: c.id,
    ask: c.ask,
  }));
}

/* ─── Checks: decision support, they inform; only a missing answer stops the request ─────────────── */

/** `state` marks the specimen, an instrument or stock (StatusTag); `work` is the lab's process (Tag). */
export interface ReqCheck {
  key: string;
  kind: "state" | "work" | "stop";
  tag: string;
  title: string;
  text: string;
}

export interface ReqPatient {
  /** The lab desk's patient key, when the patient is in its records. */
  key?: string;
  name: string;
  no: string | null;
  age: string;
  sex: "Female" | "Male";
  /** Diagnoses on the patient's record, newest first, with where each came from. */
  dx?: ReqDx[];
}

/** A diagnosis the form can take from the record instead of typing it again. */
export interface ReqDx {
  text: string;
  from: string;
}

/** The working diagnoses on the lab's own records for a patient: earlier requests that carried one. */
export function ptDx(s: LabState, key: string): ReqDx[] {
  const out: ReqDx[] = [];
  for (const x of s.specs)
    if (x.pt === key && x.diagnosis && !out.some((d) => d.text === x.diagnosis))
      out.push({ text: x.diagnosis, from: `on request ${x.id}` });
  return out;
}

/** One earlier ask for a test today: a specimen at the lab or a request still waiting for collection. */
export interface Earlier {
  id: string;
  word: string;
}

/** What the lab already holds today for this patient and test (the desk holds one day; a sample window). */
export function askedToday(s: LabState, key: string, t: MenuTest): Earlier[] {
  if (!t.desk) return [];
  return [
    ...s.specs
      .filter((x) => x.pt === key && x.test === t.desk && x.stage !== "rejected")
      .map((x) => ({
        id: x.id,
        word: `${x.id}, collected ${x.collected}, ${x.stage.replace("_", " ")}`,
      })),
    ...s.pre.orders
      .filter((o) => o.pt === key && o.tests.includes(t.desk!) && o.state !== "collected")
      .map((o) => ({ id: o.id, word: `${o.id}, asked ${o.at}, waiting for collection` })),
  ];
}

/** The tests asked for this patient today, as the form's menu names them, each with what the lab holds. */
export function ptToday(s: LabState, key: string, all: MenuTest[]) {
  const ids = new Set([
    ...s.specs.filter((x) => x.pt === key && x.stage !== "rejected").map((x) => x.test),
    ...s.pre.orders.filter((o) => o.pt === key && o.state !== "collected").flatMap((o) => o.tests),
  ]);
  return all
    .filter((t) => t.desk && ids.has(t.desk))
    .map((t) => ({ test: t, seen: askedToday(s, key, t) }))
    .filter((x) => x.seen.length);
}

const partnerOf = (s: LabState, t: MenuTest) => {
  const p =
    (t.desk ? s.partners.find((x) => x.tests.includes(t.desk!)) : undefined) ??
    s.partners.find((x) => x.id === t.entry?.partner);
  const days = p && t.desk ? p.mon?.target?.[t.desk] : undefined;
  return p ? { name: p.name, days } : null;
};

/** Where a test goes and how long the lab says it takes, as the menu and Send-outs hold it. */
export function routeOf(s: LabState, t: MenuTest): string {
  const tat = t.entry?.tat ? `stated turnaround ${t.entry.tat} h` : "no stated turnaround set";
  if (t.section !== "ref") return `In-house · ${tat}`;
  const p = partnerOf(s, t);
  if (!p) return `Referred · partner not set on the menu · ${tat}`;
  return `Referred to ${p.name}${p.days ? ` · agreed target ${p.days} days (demo)` : ""} · ${tat}`;
}

export function checksFor(
  s: LabState,
  pt: ReqPatient | null,
  tests: MenuTest[],
  a: Answers,
): ReqCheck[] {
  const out: ReqCheck[] = [];
  const dt = liveDowntime(s);
  if (dt || s.dt.offline)
    out.push({
      key: "downtime",
      kind: "work",
      tag: "Downtime",
      title: "The lab is on paper",
      text: dt
        ? `Downtime since ${dt.from}: ${dt.why}. Print this form and send it with the specimens; results will be delayed.`
        : "The lab's computer is offline. Print this form and send it with the specimens.",
    });
  for (const m of unanswered(tests, pt?.sex ?? "Female", a))
    out.push({
      key: `ans-${m.test.id}-${m.q.id}`,
      kind: "stop",
      tag: "To answer",
      title: `${m.test.name}: ${m.q.ask.toLowerCase()}`,
      text: "The lab needs this answer before it can accept the request.",
    });
  for (const t of tests) {
    const d = deskTest(t.id);
    const seen = pt?.key ? askedToday(s, pt.key, t) : [];
    if (seen.length)
      out.push({
        key: `dup-${t.id}`,
        kind: "work",
        tag: "Already asked today",
        title: t.name,
        text: `${seen.map((x) => x.word).join("; ")}. Ask again only if a new sample is needed. (Window: today, a sample rule.)`,
      });
    if (isCulture(t) && a[akey(t.id, "abx")] === "Yes")
      out.push({
        key: `abx-${t.id}`,
        kind: "state",
        tag: "After antibiotics",
        title: t.name,
        text: "Taken after antibiotics were started. The lab reads the culture with that on the request.",
      });
    if (d && analyserDown(s, d.on))
      out.push({
        key: `down-${t.id}`,
        kind: "state",
        tag: "Analyser out of service",
        title: t.name,
        text: "The analyser for this test is down. The result will be delayed or referred.",
      });
    else if (d && qcHeld(s, d.id))
      out.push({
        key: `qc-${t.id}`,
        kind: "state",
        tag: "QC held",
        title: t.name,
        text: "Quality control is holding this test. Results wait until QC passes.",
      });
    if (t.entry?.reagentOut)
      out.push({
        key: `reagent-${t.id}`,
        kind: "state",
        tag: "Reagent out",
        title: t.name,
        text: "The menu marks the reagent out. The lab may refer it or hold it.",
      });
    if (t.desk) {
      const items = s.items.filter((it) => it.for.includes(t.desk!));
      if (items.some((it) => stockOf(s, it).flags.includes("out")))
        out.push({
          key: `stock-${t.id}`,
          kind: "state",
          tag: "Kit out of stock",
          title: t.name,
          text: "A kit or reagent for this test is out of stock on the Stock page.",
        });
      const recalled = Object.keys(s.stockx.recalls).some((lot) => {
        const l = s.lots.find((x) => x.id === lot);
        return !!l && items.some((it) => it.id === l.item);
      });
      if (recalled)
        out.push({
          key: `recall-${t.id}`,
          kind: "state",
          tag: "Lot recalled",
          title: t.name,
          text: "A lot used for this test is recalled. The lab runs it on another lot.",
        });
    }
    if (t.entry && t.entry.hours && t.entry.hours !== "24h")
      out.push({
        key: `hours-${t.id}`,
        kind: "work",
        tag: HOURS_WORD[t.entry.hours],
        title: t.name,
        text: `The menu says ${HOURS_WORD[t.entry.hours].toLowerCase()}. It gives no clock times, so the form cannot say whether it runs now.`,
      });
    if (t.section === "ref")
      out.push({
        key: `ref-${t.id}`,
        kind: "work",
        tag: "Send-out",
        title: t.name,
        text: `${routeOf(s, t)}.`,
      });
    if (smsHeld(t))
      out.push({
        key: `sms-${t.id}`,
        kind: "work",
        tag: "Not sent by SMS",
        title: t.name,
        text: "The result is never sent to the patient by SMS, WhatsApp, email or the app. You give it.",
      });
    if (HIV_DIAGNOSIS.has(t.id) && a[akey(t.id, "consent")] === "Not given")
      out.push({
        key: `consent-${t.id}`,
        kind: "work",
        tag: "No consent",
        title: t.name,
        text: "Consent is recorded as not given. The lab will hold the request and phone you.",
      });
  }
  const blood = tubePlan(tests).filter(
    (x) => (!x.key.startsWith("own-") && x.key !== "capillary") || /blood culture/i.test(x.word),
  );
  if (blood.length && blood.some((x) => !x.volume))
    out.push({
      key: "volume",
      kind: "work",
      tag: "Volume not set",
      title: "Total blood volume",
      text: `The catalogue gives no volume for ${blood.filter((x) => !x.volume).length} of ${blood.length} blood ${blood.length === 1 ? "tube" : "tubes"}, so the total is not added up. Check it for a small child.`,
    });
  return out;
}

/* ─── The request, as Ward orders keeps it ────────────────────────────────────────────────────────── */

export type ReqUrgency = "routine" | "urgent" | "emergency";
export const REQ_URGENCY_WORD: Record<ReqUrgency, string> = {
  routine: "Routine",
  urgent: "Urgent",
  emergency: "Emergency",
};
export type Collector = "ward" | "lab";
export const COLLECTOR_WORD: Record<Collector, string> = {
  ward: "Ward nurse",
  lab: "Lab phlebotomy",
};

export interface Draft {
  pt: ReqPatient | null;
  ward: string;
  bed: string;
  by: string;
  contact: string;
  urgency: ReqUrgency;
  why: string;
  question: string;
  diagnosis: string;
  collector: Collector | "";
  round: RoundId | "";
  tests: string[];
  answers: Answers;
}

/** The form's four parts, in the order a clinician fills them. */
export type ReqStep = "patient" | "tests" | "clinical" | "collection";
export const REQ_STEPS: ReqStep[] = ["patient", "tests", "clinical", "collection"];
export const REQ_STEP_WORD: Record<ReqStep, string> = {
  patient: "Patient",
  tests: "Tests",
  clinical: "Clinical details",
  collection: "Requester and collection",
};

/** One thing that still stops the request, and the part of the form it belongs to. */
export interface Need {
  step: ReqStep;
  word: string;
}

/** Everything that still stops the request, in the form's order. */
export function needsOf(d: Draft, tests: MenuTest[]): Need[] {
  const m: Need[] = [];
  const need = (step: ReqStep, word: string) => m.push({ step, word });
  if (!d.pt) need("patient", "the patient");
  if (!tests.length) need("tests", "a test");
  const n = d.pt ? unanswered(tests, d.pt.sex, d.answers).length : 0;
  if (n) need("tests", `${n} ${n === 1 ? "answer" : "answers"} on the tests`);
  if (d.urgency !== "routine" && !d.why.trim()) need("clinical", `why it is ${d.urgency}`);
  if (!d.question.trim()) need("clinical", "the clinical question");
  if (!d.diagnosis.trim()) need("clinical", "the working diagnosis");
  if (!d.ward) need("collection", "the ward or clinic");
  if (!d.by.trim()) need("collection", "the requester");
  if (!d.contact.trim()) need("collection", "a phone or extension");
  if (!d.collector) need("collection", "who collects");
  if (!d.round) need("collection", "when");
  return m;
}

/** What still stops the request, in words, or undefined. */
export function missingOf(d: Draft, tests: MenuTest[]): string | undefined {
  const m = needsOf(d, tests);
  return m.length ? `Still needed: ${m.map((x) => x.word).join(", ")}.` : undefined;
}

/**
 * A catalogue test the bench does not carry joins the desk's test list when it is first asked for, so Ward orders
 * and the bench can name it. Its stated time is unset (0): the lab has not set one.
 */
export function ensureDeskTest(t: MenuTest): string {
  if (t.desk) return t.desk;
  if (!TESTS.some((x) => x.id === t.id))
    TESTS.push({
      id: t.id,
      name: t.name,
      section: BENCH_OF[t.section],
      on: "man",
      unit: "",
      dp: 0,
      specimen: containerOf(t.id).specimen,
      stated: 0,
    });
  return t.id;
}

export function answerLines(tests: MenuTest[], sex: "Female" | "Male", a: Answers) {
  return tests.flatMap((t) =>
    asked(t, sex, a).map((q) => ({
      test: t.name,
      ask: q.ask,
      answer: a[akey(t.id, q.id)] ?? "",
    })),
  );
}

export function toOrder(d: Draft, tests: MenuTest[], id: string): WardOrder {
  const pt = d.pt!;
  return {
    id,
    pt: pt.key ?? pt.name,
    ward: d.ward,
    bed: d.bed.trim() || undefined,
    by: d.by.trim(),
    contact: d.contact.trim(),
    tests: tests.map(ensureDeskTest),
    urgency: d.urgency === "routine" ? "routine" : "urgent",
    clinical: d.question.trim(),
    at: NOW.time,
    noId: !pt.no,
    state: "new",
    round: d.round || undefined,
    form: {
      diagnosis: d.diagnosis.trim(),
      urgency: REQ_URGENCY_WORD[d.urgency],
      why: d.urgency === "routine" ? undefined : d.why.trim(),
      collector: d.collector ? COLLECTOR_WORD[d.collector] : "",
      answers: answerLines(tests, pt.sex, d.answers),
    },
  };
}

export const ptOf = (key: string): ReqPatient => {
  const p = PTS[key]!;
  return { key, name: p.name, no: p.no, age: p.age, sex: p.sex };
};
