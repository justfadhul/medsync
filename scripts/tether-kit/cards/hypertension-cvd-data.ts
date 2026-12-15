/**
 * The hypertension / CVD patient card: one record kept over many visits at an NCD clinic. Its sources, its two
 * forms (registration once, a visit each time), their sections and fields, the record's checks, the read-outs over
 * time (blood pressure by visit, weight and BMI, the medicines written at each visit, the appointments), and one
 * fictional patient. Pure data and functions; the views are in `hypertension-cvd-card.tsx`.
 *
 * Read, and what each gave (see SOURCES for the links):
 *  - "hearts": WHO HEARTS technical package, Systems for monitoring (WHO/NMH/NVI/18.5, version 1.1, 2018), Annex:
 *    the CVD patient treatment card (A patient identification, B diagnosis, C hypertension treatment at
 *    registration, lifestyle modification; E initial and follow-up visits: date, systolic, diastolic, fasting blood
 *    sugar, treatment and code with N new and D discontinued, F referred to specialist, G date of next visit,
 *    H signature; I additional investigations; J new complications; K additional information) and the facility
 *    register for hypertension. The card's shape and most of its fields.
 *  - "ucg2023": Uganda Clinical Guidelines 2023, 4.1.6 Hypertension (pp. 310–315): the definition (two
 *    measurements five minutes apart, seated), risk factors, complications, investigations, the BP target. Its
 *    medicine doses and steps are not used: no dose or protocol is CSO-signed.
 *  - "emrNcd": UgandaEMR design notes, the HIV clinical assessment's NCD section (HTN status) and the TB enrollment
 *    page's DM and BP monitoring. Read; not built, because the HTN status answers carry BP thresholds.
 *  - "rtsl2023": Resolve to Save Lives (18 Aug 2023): Mulago ISS clinic adapted the HEARTS register and CVD patient
 *    cards and filled both at each visit. It does not list their fields.
 *  - "mjap": the MJAP hypertension protocol (2023). Read only for "assess and support adherence at each visit";
 *    its steps and doses are not used.
 * Not found: a current Ministry of Health Uganda NCD or hypertension patient card, an HMIS NCD clinic register form,
 * a UgandaEMR NCD clinic form (none in the module's form list), and a WHO HEARTS patient-held card. Nothing here
 * computes a dose, judges a reading as controlled or not, schedules a visit or advises.
 */
import type {
  Entry,
  FieldDef,
  FormDef,
  Opt,
  Problem,
  SectionDef,
  Source,
  Values,
} from "./card-model";

import { str } from "./card-model";

export const SOURCES: readonly Source[] = [
  {
    id: "hearts",
    title:
      "WHO, HEARTS: Technical package for cardiovascular disease management in primary health care. Systems for monitoring (WHO/NMH/NVI/18.5, version 1.1, 2018), Annex: example recording tools",
    url: "https://medbox.org/index.php/dl/5e148832db60a2044c2d5f39",
    status: "read",
    note: "The CVD patient treatment card: name of health facility and district, date of registration, unique patient treatment number; A patient identification (ID number, name, sex, age, address, phone and alternative phone); B diagnosis (hypertension: treatment initiated or already on treatment; prior heart attack and whether in the past 3 years; prior stroke; chronic kidney disease; diabetes; history of smoking; other co-morbidity); C hypertension treatment at registration (medication and dose) and lifestyle modification, any other advice, additional notes; E initial and follow-up visits (date attended, systolic, diastolic, fasting blood sugar, each medicine with its dose and code, N new and D discontinued), F referred to specialist, G date of next visit, H signature; I additional investigations; J new complications; K additional information. Its card lists medicines by name in rows; Tether keeps what was written as a list instead and pre-fills no medicine. Its diabetes treatment block (D) is left to the diabetes card. Its register's BP-control definition is not used.",
  },
  {
    id: "ucg2023",
    title:
      "Ministry of Health Uganda, Uganda Clinical Guidelines 2023: National guidelines for management of common health conditions, 4.1.6 Hypertension (ICD10 I10), pp. 310–315",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/UCG-2023-Publication-Final-PDF-Version-1.pdf",
    status: "read",
    note: "Hypertension is persistently high resting BP on at least two measurements five minutes apart, seated, on 2 or 3 occasions a week apart (p. 310): hence a second reading at each visit. Risk factors: family history, obesity, physical inactivity, excessive salt and alcohol, diabetes and dyslipidaemia (p. 311). Complications: stroke, heart failure, renal failure, impaired vision. Investigations: urine analysis, blood sugar, urea and electrolytes, chest X-ray, ECG. Target BP below 140/90 mmHg (p. 312); below 130/80 mmHg with high CVD risk (p. 314). The classification table, the treatment steps and every dose are not used: none is CSO-signed.",
  },
  {
    id: "emrNcd",
    title:
      "UgandaEMR design notes (METS Programme, ugandaemr-design, ugandaemr_workflows.md): HIV clinical assessment, NCDs; DS TB enrollment, DM and BP monitoring",
    url: "https://github.com/METS-Programme/ugandaemr-design/blob/master/markdown/ugandaemr_workflows.md",
    status: "read",
    note: "The ART clinical assessment asks an HTN status (normal, newly diagnosed on lifestyle modification, with medication, known hypertensive controlled or not, not on treatment, referred); each answer carries a BP threshold in its wording, so it is not built until the CSO signs them. The TB enrollment page records a BP result, its date, new or known, and on treatment. The UgandaEMR module's form list (master) has no NCD or hypertension clinic form.",
  },
  {
    id: "rtsl2023",
    title:
      "Resolve to Save Lives, Including hypertension treatment during HIV care dramatically improved patient outcomes in Uganda (18 August 2023)",
    url: "https://resolvetosavelives.org/strategies-in-action/integrating-hypertension-treatment-with-hiv-care-dramatically-improved-patient-outcomes-in-uganda/",
    status: "read",
    note: "At Mulago ISS clinic the project adapted the HEARTS hypertension register and CVD patient cards; each patient's data went into both at every visit, and the card collated the patient's hypertension and other CVD records. The fields are not listed. Why the HEARTS card is the model here.",
  },
  {
    id: "mjap",
    title: "Makerere University Joint AIDS Program, Hypertension protocol (2023)",
    url: "https://resolvetosavelives.org/wp-content/uploads/2023/06/MJAP-Protocol-Document-8-15.pdf",
    status: "read",
    note: "Read only for “assess and support adherence … during each clinic visit”: hence an adherence line at each visit, in the patient's words. Its steps, thresholds and doses are not used.",
  },
  {
    id: "rogers2018",
    title:
      "Rogers HE, Akiteng AR, Mutungi G, Ettinger AS, Schwartz JI. Capacity of Ugandan public sector health facilities to prevent and control non-communicable diseases: an assessment based upon WHO-PEN standards. BMC Health Serv Res 2018;18:606",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6080524",
    status: "read",
    note: "Context only: most surveyed facilities did not track NCD patients with registries. No card fields.",
  },
  {
    id: "mohCard",
    title:
      "Ministry of Health Uganda, NCD / hypertension patient card and NCD clinic register (paper, current revision)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Not read: no copy of a current Ugandan hypertension or NCD patient card, an HMIS NCD clinic register, or Mulago's adapted CVD card was found. The WHO HEARTS patient-held card was not found either; the patient's own card here is Tether's.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type HtnForm = "reg" | "visit";

export const FORMS: readonly (FormDef & { id: HtnForm })[] = [
  {
    id: "reg",
    title: "Registration",
    note: "Once, at the first visit: the card's front page, the diagnosis and history, the treatment she came with.",
    src: "hearts",
  },
  {
    id: "visit",
    title: "Visit",
    note: "At every visit: blood pressure, weight, the medicines given, adherence, the next appointment.",
    src: "hearts",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const opts = (labels: readonly string[]): Opt[] => labels.map((l) => o(l, l));
const YES_NO = opts(["Yes", "No"]);

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  { id: "client", title: "Patient identification information", src: "hearts", form: "reg" },
  { id: "diagnosis", title: "Diagnosis", src: "hearts", form: "reg" },
  {
    id: "risk",
    title: "Risk factors",
    src: "ucg2023",
    form: "reg",
    note: "The Uganda Clinical Guidelines' list (2023, p. 311). Diabetes and smoking are asked under Diagnosis.",
  },
  {
    id: "rxStart",
    title: "Hypertension treatment at registration",
    src: "hearts",
    form: "reg",
    note: "As written by the prescriber, one medicine a line. Tether suggests no medicine and no dose; dosing is not CSO-signed.",
  },
  {
    id: "bp",
    title: "Blood pressure",
    src: "hearts",
    form: "visit",
    note: "Seated. The Uganda Clinical Guidelines define hypertension on two measurements five minutes apart (2023, p. 310): the second reading is for that. Tether does not judge a reading.",
  },
  { id: "body", title: "Weight and blood sugar", src: "hearts", form: "visit" },
  {
    id: "meds",
    title: "Treatment",
    src: "hearts",
    form: "visit",
    note: "What was given, one medicine a line, as written. Mark N for a new medicine and D for one discontinued, as on the HEARTS card.",
  },
  {
    id: "invest",
    title: "Additional investigations if available",
    src: "hearts",
    form: "visit",
    note: "Only what was done at this visit. Results in ink, with no colour and no range.",
  },
  { id: "complic", title: "New complications", src: "hearts", form: "visit" },
  { id: "next", title: "Next visit", src: "hearts", form: "visit" },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

const is = (k: string, x: string) => (v: Values) => str(v, k) === x;
const picked = (k: string, x: string) => (v: Values) => {
  const l = v[k];
  return Array.isArray(l) && l.includes(x);
};
const MED_HINT =
  "One a line: the name and what the prescriber wrote. Tether suggests none and checks no dose.";

export const FIELDS: readonly FieldDef[] = [
  /* Registration · patient identification. */
  {
    key: "regDate",
    label: "Date of registration",
    section: "client",
    src: "hearts",
    kind: "date",
    required: "record",
  },
  {
    key: "uniqueNo",
    label: "Unique patient treatment number",
    section: "client",
    src: "hearts",
    kind: "text",
    required: "record",
    hint: "From the facility register for hypertension. The format is the clinic's (an owner decision).",
  },
  {
    key: "phone",
    label: "Phone number",
    section: "client",
    src: "hearts",
    kind: "text",
  },
  {
    key: "altPhone",
    label: "Alternative phone number",
    section: "client",
    src: "hearts",
    kind: "text",
    hint: "Someone who can reach her: whose phone it is, in words.",
  },

  /* Registration · diagnosis. */
  {
    key: "htn",
    label: "Hypertension",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    required: "record",
    options: opts(["Yes, treatment initiated", "Yes, was already on treatment when registered"]),
  },
  {
    key: "priorMi",
    label: "Prior heart attack",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "miPast3",
    label: "Heart attack in the past 3 years",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
    show: is("priorMi", "Yes"),
    showWords: "If yes above",
  },
  {
    key: "priorStroke",
    label: "Prior stroke",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "ckd",
    label: "Chronic kidney disease",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "diabetes",
    label: "Diabetes",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "smoking",
    label: "History of smoking",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "otherComorbid",
    label: "Other co-morbidity",
    section: "diagnosis",
    src: "hearts",
    kind: "text",
  },

  /* Registration · risk factors. */
  {
    key: "riskFactors",
    label: "Risk factors",
    section: "risk",
    src: "ucg2023",
    kind: "multi",
    options: opts([
      "Family history",
      "Obesity",
      "Physical inactivity",
      "Excessive salt intake",
      "Excessive alcohol intake",
      "Dyslipidaemia",
    ]),
  },
  {
    key: "height",
    label: "Height",
    section: "risk",
    src: "ucg2023",
    kind: "number",
    decimal: true,
    unit: "cm",
    hint: "Not on the HEARTS card. Asked once so each visit can show BMI beside the weight (an owner decision).",
  },

  /* Registration · treatment at registration. */
  {
    key: "medsAtReg",
    label: "Medication",
    section: "rxStart",
    src: "hearts",
    kind: "long",
    hint: MED_HINT,
  },
  {
    key: "lsm",
    label: "Life-style modification",
    section: "rxStart",
    src: "hearts",
    kind: "choice",
    options: opts(["Life-style modification alone", "Both lifestyle modification & medication"]),
  },
  {
    key: "advice",
    label: "Any other advice",
    section: "rxStart",
    src: "hearts",
    kind: "text",
  },
  {
    key: "regNotes",
    label: "Additional notes",
    section: "rxStart",
    src: "hearts",
    kind: "long",
  },

  /* Visit · blood pressure. */
  {
    key: "visitDate",
    label: "Date attended",
    section: "bp",
    src: "hearts",
    kind: "date",
    required: "record",
  },
  {
    key: "sys1",
    label: "Blood pressure, systolic",
    section: "bp",
    src: "hearts",
    kind: "number",
    unit: "mmHg",
    required: "source",
  },
  {
    key: "dia1",
    label: "Blood pressure, diastolic",
    section: "bp",
    src: "hearts",
    kind: "number",
    unit: "mmHg",
    required: "source",
  },
  {
    key: "sys2",
    label: "Second reading, systolic",
    section: "bp",
    src: "ucg2023",
    kind: "number",
    unit: "mmHg",
    hint: "Five minutes after the first, seated. Leave blank if it was not taken.",
  },
  {
    key: "dia2",
    label: "Second reading, diastolic",
    section: "bp",
    src: "ucg2023",
    kind: "number",
    unit: "mmHg",
  },

  /* Visit · weight and blood sugar. */
  {
    key: "weight",
    label: "Weight",
    section: "body",
    src: "hearts",
    kind: "number",
    decimal: true,
    unit: "kg",
    hint: "With the height from registration, the card shows BMI. Not on the HEARTS card's visit rows.",
  },
  {
    key: "fbs",
    label: "Blood sugar fasting",
    section: "body",
    src: "hearts",
    kind: "number",
    decimal: true,
    unit: "mmol/L",
    hint: "If done at this visit.",
  },

  /* Visit · treatment. */
  {
    key: "medsGiven",
    label: "Treatment given",
    section: "meds",
    src: "hearts",
    kind: "long",
    required: "record",
    hint: `${MED_HINT} Write “None” if nothing was given.`,
  },
  {
    key: "adherence",
    label: "Adherence, in her words",
    section: "meds",
    src: "mjap",
    kind: "text",
    hint: "What she says about taking them since the last visit. The answer list is an owner decision.",
  },
  {
    key: "referred",
    label: "Referred to specialist",
    section: "meds",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "referredTo",
    label: "Referred to",
    section: "meds",
    src: "hearts",
    kind: "text",
    show: is("referred", "Yes"),
    showWords: "If yes",
  },

  /* Visit · investigations. */
  {
    key: "potassium",
    label: "Serum potassium",
    section: "invest",
    src: "hearts",
    kind: "number",
    decimal: true,
    unit: "mmol/L",
  },
  {
    key: "creatinine",
    label: "Serum creatinine",
    section: "invest",
    src: "hearts",
    kind: "number",
    decimal: true,
    unit: "µmol/L",
  },
  {
    key: "cholesterol",
    label: "Total cholesterol",
    section: "invest",
    src: "hearts",
    kind: "number",
    decimal: true,
    unit: "mmol/L",
  },
  {
    key: "urineProtein",
    label: "Urine protein",
    section: "invest",
    src: "hearts",
    kind: "text",
  },
  {
    key: "fundus",
    label: "Fundus examination",
    section: "invest",
    src: "hearts",
    kind: "text",
  },
  {
    key: "foot",
    label: "Foot examination",
    section: "invest",
    src: "hearts",
    kind: "text",
  },

  /* Visit · new complications. */
  {
    key: "complications",
    label: "New complications",
    section: "complic",
    src: "hearts",
    kind: "multi",
    options: opts([
      "Stroke",
      "Hypertension",
      "CVD",
      "Renal failure",
      "Lower limb amputation",
      "Others",
    ]),
    hint: "The HEARTS card's list, as printed.",
  },
  {
    key: "complicOther",
    label: "Other complication",
    section: "complic",
    src: "hearts",
    kind: "text",
    show: picked("complications", "Others"),
    showWords: "If others",
    specifies: true,
  },

  /* Visit · next visit. */
  {
    key: "nextDate",
    label: "Date of next visit",
    section: "next",
    src: "hearts",
    kind: "date",
    future: true,
  },
  {
    key: "visitNotes",
    label: "Additional information",
    section: "next",
    src: "hearts",
    kind: "long",
  },
];

export const formSections = (form: HtnForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: HtnForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`HTN field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`HTN section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("HTN: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/**
 * Data-keeping checks beyond the required marks: a second reading whole, the two numbers the right way round,
 * the next visit after this one. None judges a reading: there is no range and no threshold here.
 */
export function htnChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const s2 = str(v, "sys2").trim();
  const d2 = str(v, "dia2").trim();
  if (s2 && !d2)
    out.push({ key: "dia2", text: "Enter the second diastolic too, or clear both.", by: "record" });
  if (d2 && !s2)
    out.push({ key: "sys2", text: "Enter the second systolic too, or clear both.", by: "record" });
  for (const [s, d] of [
    ["sys1", "dia1"],
    ["sys2", "dia2"],
  ] as const) {
    const a = str(v, s);
    const b = str(v, d);
    if (/^\d+$/.test(a) && /^\d+$/.test(b) && Number(b) >= Number(a))
      out.push({
        key: d,
        text: "The diastolic is the lower number: check the two are not swapped.",
        by: "record",
      });
  }
  const next = str(v, "nextDate");
  const on = str(v, "visitDate");
  if (next && on && next <= on)
    out.push({
      key: "nextDate",
      text: "Enter a next visit after the date attended.",
      by: "record",
    });
  return out;
}

/* ─── Dates ──────────────────────────────────────────────────────────────────────────────────────────── */

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export function weekday(iso: string): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    toDate(iso).getUTCDay()
  ]!;
}

/* ─── Reading the card over time ───────────────────────────────────────────────────────────────────── */

/** The date an entry is about. */
export const entryDate = (e: Entry) => str(e.values, "visitDate") || str(e.values, "regDate") || "";

/** A form's entries, oldest first by date (then by when saved); every entry when `form` is left out. */
export function inOrder(entries: readonly Entry[], form?: HtnForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The registration: the latest one saved wins (a correction is a new entry). */
export const registration = (entries: readonly Entry[]) => inOrder(entries, "reg").at(-1);

export const visits = (entries: readonly Entry[]) => inOrder(entries, "visit");

/** One visit's blood pressure: the first reading, and the second when it was taken. */
export interface BpPoint {
  id: string;
  on: string;
  sys: number;
  dia: number;
  /** The second reading, when taken. */
  second?: { sys: number; dia: number };
}

const num = (v: Values, k: string) => {
  const x = str(v, k);
  return /^\d+$/.test(x) ? Number(x) : null;
};

/**
 * Every visit's blood pressure, oldest first. The graph plots the first reading; which reading the card should
 * count when two are taken is an owner decision, so neither is averaged or picked here.
 */
export function bpSeries(entries: readonly Entry[]): BpPoint[] {
  const out: BpPoint[] = [];
  for (const e of visits(entries)) {
    const s = num(e.values, "sys1");
    const d = num(e.values, "dia1");
    if (s === null || d === null) continue;
    const s2 = num(e.values, "sys2");
    const d2 = num(e.values, "dia2");
    out.push({
      id: e.id,
      on: entryDate(e),
      sys: s,
      dia: d,
      ...(s2 !== null && d2 !== null ? { second: { sys: s2, dia: d2 } } : {}),
    });
  }
  return out;
}

/** "142/88". */
export const bpWords = (s: number, d: number) => `${s}/${d}`;

/** BMI from a weight and the registration's height: arithmetic, to one place. No category is given. */
export function bmi(weightKg: string, heightCm: string): string {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!(w > 0) || !(h > 0)) return "";
  return (w / (h * h)).toFixed(1);
}

/** Every weight on the card with its BMI, oldest first. */
export function weights(entries: readonly Entry[]) {
  const h = str(registration(entries)?.values ?? {}, "height");
  return visits(entries)
    .filter((e) => str(e.values, "weight"))
    .map((e) => ({
      on: entryDate(e),
      kg: str(e.values, "weight"),
      bmi: bmi(str(e.values, "weight"), h),
    }));
}

/** A medicine line as written, split from its code when it ends in (N) or (D). */
export interface MedLine {
  text: string;
  code: "N" | "D" | "";
}

/** The lines of a written medicine list. "None" reads as no medicine. */
export function medLines(written: string): MedLine[] {
  return written
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^none\.?$/i.test(l))
    .map((l) => {
      const m = /^(.*?)\s*\((N|D)\)\s*$/.exec(l);
      return m ? { text: m[1]!, code: m[2] as "N" | "D" } : { text: l, code: "" as const };
    });
}

/** The medicines written at the latest visit, or at registration when there is no visit yet. */
export function latestMeds(entries: readonly Entry[]) {
  const v = visits(entries).at(-1);
  if (v) return { on: entryDate(v), lines: medLines(str(v.values, "medsGiven")), at: "visit" };
  const r = registration(entries);
  if (r) return { on: entryDate(r), lines: medLines(str(r.values, "medsAtReg")), at: "reg" };
  return null;
}

/** The next visit: the latest visit that gave one. */
export function nextAppointment(entries: readonly Entry[]) {
  const e = visits(entries)
    .filter((x) => str(x.values, "nextDate"))
    .at(-1);
  return e ? { date: str(e.values, "nextDate"), setOn: entryDate(e) } : null;
}

/* ─── The patient and card: fictional (not a real record) ──────────────────────────────────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface HtnPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  /** The hospital number. */
  id: string;
  address: string;
  district: string;
}

export const SAMPLE_PATIENT: HtnPatient = {
  name: "Nakimuli Harriet",
  sex: "Female",
  born: "1967-08-19",
  id: "MNRH-26-207315",
  address: "Kazo-Angola, Kawempe Division",
  district: "Kampala",
};

export const SAMPLE_FACILITY = {
  healthUnit: "Mulago National Referral Hospital",
  clinic: "Medical outpatients, NCD clinic",
  district: "Kampala",
};

const entry = (id: string, form: HtnForm, at: string, by: string, values: Values): Entry => ({
  id,
  form,
  savedAt: at,
  savedBy: by,
  values,
});

const NURSE = "Achieng Grace";
const DOCTOR = "Dr Mugisha Ronald";

/**
 * Her card since 8 Jun 2026: referred from Kawempe HC IV after raised readings at a screening day, registered at
 * the NCD clinic, seen about monthly. She missed the August visit by a week (ran out, no transport money) and came
 * on 17 Aug. Medicines are names only, with N new and D discontinued as on the HEARTS card: no strength or dose is
 * shown, because none is CSO-signed. Today is 14 Dec.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  entry("r1", "reg", "09:40", NURSE, {
    regDate: "2026-06-08",
    uniqueNo: "HTN 0412/26",
    phone: "0772 318 604",
    altPhone: "0701 559 210 · her son, Ssekandi Brian",
    htn: "Yes, treatment initiated",
    priorMi: "No",
    priorStroke: "No",
    ckd: "No",
    diabetes: "No",
    smoking: "No",
    riskFactors: ["Family history", "Obesity", "Excessive salt intake"],
    height: "161",
    medsAtReg: "",
    lsm: "Both lifestyle modification & medication",
    advice: "Less salt in cooking; walk to the market instead of a boda boda.",
    regNotes: "Referred from Kawempe HC IV after a screening day. Mother had a stroke.",
  }),
  entry("v1", "visit", "10:25", DOCTOR, {
    visitDate: "2026-06-08",
    sys1: "168",
    dia1: "102",
    sys2: "164",
    dia2: "100",
    weight: "84.5",
    fbs: "5.6",
    medsGiven: "Amlodipine (N)",
    referred: "No",
    potassium: "4.1",
    creatinine: "82",
    cholesterol: "5.4",
    urineProtein: "Negative",
    nextDate: "2026-07-06",
    visitNotes: "ECG done: report filed in her notes.",
  }),
  entry("v2", "visit", "11:05", DOCTOR, {
    visitDate: "2026-07-06",
    sys1: "156",
    dia1: "96",
    weight: "83.8",
    medsGiven: "Amlodipine\nLosartan (N)",
    adherence: "Takes it every morning with tea",
    referred: "No",
    nextDate: "2026-08-10",
  }),
  entry("v3", "visit", "10:50", DOCTOR, {
    visitDate: "2026-08-17",
    sys1: "162",
    dia1: "98",
    sys2: "158",
    dia2: "96",
    weight: "84.1",
    medsGiven: "Amlodipine\nLosartan",
    adherence: "Ran out on 9 Aug; no transport money for the 10th. Missed about a week.",
    referred: "No",
    nextDate: "2026-09-14",
    visitNotes: "Talked through refills at the hospital pharmacy before running out.",
  }),
  entry("v4", "visit", "09:55", NURSE, {
    visitDate: "2026-09-14",
    sys1: "146",
    dia1: "92",
    weight: "83.0",
    medsGiven: "Amlodipine\nLosartan",
    adherence: "No missed doses since the last visit",
    referred: "No",
    nextDate: "2026-10-12",
  }),
  entry("v5", "visit", "10:10", DOCTOR, {
    visitDate: "2026-10-12",
    sys1: "140",
    dia1: "88",
    weight: "82.4",
    medsGiven: "Amlodipine\nLosartan",
    adherence: "No missed doses",
    referred: "No",
    creatinine: "85",
    potassium: "4.4",
    nextDate: "2026-11-16",
  }),
  entry("v6", "visit", "10:40", NURSE, {
    visitDate: "2026-11-16",
    sys1: "138",
    dia1: "86",
    weight: "81.9",
    medsGiven: "Amlodipine\nLosartan",
    adherence: "Missed two evenings at a funeral in Masaka",
    referred: "No",
    nextDate: "2026-12-14",
  }),
  entry("v7", "visit", "09:35", DOCTOR, {
    visitDate: "2026-12-14",
    sys1: "134",
    dia1: "84",
    sys2: "132",
    dia2: "84",
    weight: "81.2",
    medsGiven: "Amlodipine\nLosartan",
    adherence: "No missed doses",
    referred: "No",
    fundus: "Not done: no ophthalmoscope in clinic today",
    nextDate: "2027-01-18",
  }),
];
