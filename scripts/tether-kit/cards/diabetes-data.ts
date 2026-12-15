/**
 * The diabetes patient card or book: one record kept over many visits at an NCD clinic. Its sources, its two forms
 * (registration once, a visit each time), their sections and fields, the record's checks, the read-outs over time
 * (blood glucose by visit with whether it was fasting or random, HbA1c, the checks the sources ask for once a year
 * or so, the medicines and insulin as written, the appointments), and one fictional patient. Pure data and
 * functions; the views are in `diabetes-card.tsx`.
 *
 * Read, and what each gave (see SOURCES for the links):
 *  - "ucg2023": Uganda Clinical Guidelines 2023, 8.1.3 Diabetes mellitus (pp. 469–476): the types, the risk
 *    factors, the chronic complications, the investigations (blood glucose fasting, random or two hours after
 *    glucose; urine glucose and ketones; HbA1c; kidney function, lipids, ECG, urine protein) and the treatment
 *    targets (p. 473). Its medicines, insulin regimens and doses are not used: none is CSO-signed.
 *  - "hearts": WHO HEARTS technical package, Systems for monitoring (2018), Annex: the CVD patient treatment card,
 *    whose block D (diabetes treatment at registration), visit rows (fasting blood sugar, treatment with N new and
 *    D discontinued, referral, next visit), investigations (fundus and foot examination) and new complications are
 *    the card's shape. Shared with the hypertension card.
 *  - "heartsD": WHO HEARTS-D, Diagnosis and management of type 2 diabetes (WHO/UCN/NCD/20.1, 2020), derived from
 *    WHO PEN: blood pressure at every visit; HbA1c, or fasting glucose when there is none, to follow control; feet
 *    examined for ulcers at every visit; amputation risk once a year; a retinal exam at diagnosis and every two
 *    years; proteinuria, and kidney function, once a year. Its protocol, thresholds and doses are not used.
 * Not found: a current Ministry of Health Uganda diabetes or NCD patient card or book, an HMIS NCD clinic register,
 * a UgandaEMR diabetes form, and a WHO patient-held diabetes card. Nothing here computes a dose, judges a reading
 * as controlled or not, says a check is overdue, schedules a visit or advises.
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
    id: "ucg2023",
    title:
      "Ministry of Health Uganda, Uganda Clinical Guidelines 2023: National guidelines for management of common health conditions, 8.1.3 Diabetes mellitus (ICD10 E08–E13), pp. 469–476",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/UCG-2023-Publication-Final-PDF-Version-1.pdf",
    status: "read",
    note: "Types: type 1, type 2, gestational, secondary (p. 469). Risk factors for type 2: age over 40, family history in first-degree relatives, gestational diabetes, a baby over 4 kg; unhealthy diet, physical inactivity, tobacco, harmful alcohol, hypertension, stress, obesity, high cholesterol, impaired glucose tolerance (p. 469). Chronic complications: retinopathy, nephropathy, neuropathy; stroke, heart attack, peripheral artery disease; blindness, impotence; diabetic foot and amputation (pp. 470–471). Investigations: blood glucose fasting, random or two hours after glucose; urine glucose and ketones; HbA1c; kidney function, lipid profile, ECG, urine protein (p. 471). Treatment targets: fasting blood sugar below 7 mmol/L, postprandial below 10 mmol/L, HbA1c below 7% (7.5% for the elderly) (p. 473). The diagnostic criteria, the treatment lines, every insulin regimen and every dose are not used: none is CSO-signed.",
  },
  {
    id: "hearts",
    title:
      "WHO, HEARTS: Technical package for cardiovascular disease management in primary health care. Systems for monitoring (WHO/NMH/NVI/18.5, version 1.1, 2018), Annex: CVD patient treatment card",
    url: "https://medbox.org/index.php/dl/5e148832db60a2044c2d5f39",
    status: "read",
    note: "The card's identification block, B diagnosis (diabetes, hypertension, chronic kidney disease, smoking), D diabetes treatment at registration (medication and dose, four lines), lifestyle modification; E visit rows (date attended, systolic, diastolic, blood sugar fasting, treatment with N new and D discontinued, metformin among the printed medicines), F referred to specialist, G date of next visit, H signature; I investigations (serum creatinine, total cholesterol, urine protein, fundus examination, foot examination); J new complications. Medicines are kept as written lines; no medicine is pre-filled and no dose is shown.",
  },
  {
    id: "heartsD",
    title:
      "WHO, HEARTS-D: Diagnosis and management of type 2 diabetes (WHO/UCN/NCD/20.1, 2020), derived from WHO PEN",
    url: "https://www.who.int/publications/i/item/WHO-UCN-NCD-20.1",
    status: "read",
    note: "Blood pressure at every visit (p. 17). HbA1c follows control; without it, fasting glucose, better with a postprandial value; random glucose is the least informative (p. 17): hence each reading says fasting or random, and the graph joins only fasting readings. The PEN-derived protocol (fig. 2): examine feet for ulcers at every visit; assess the risk of lower limb amputation annually (foot pulses, monofilament, healed or open ulcers, calluses); refer for a dilated-pupil retinal exam at diagnosis and every two years; test for proteinuria annually. Kidney disease screening once a year by urine albumin/creatinine or eGFR (p. 21). Its HbA1c target (7.0%), its thresholds, protocol steps and doses are not used.",
  },
  {
    id: "mohCard",
    title:
      "Ministry of Health Uganda, diabetes or NCD patient card or book, and NCD clinic register (paper, current revision)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Not read: no copy of a current Ugandan diabetes card or book, an HMIS NCD clinic register, or a UgandaEMR diabetes form was found. The MoH NCD needs assessment tool (2013) lists an “NCD patient card” as an item to look for, without its fields. The patient's own card here is Tether's.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type DmForm = "reg" | "visit";

export const FORMS: readonly (FormDef & { id: DmForm })[] = [
  {
    id: "reg",
    title: "Registration",
    note: "Once, at the first visit: the type, the year diagnosed, risk factors, complications so far, the treatment he came with.",
    src: "hearts",
  },
  {
    id: "visit",
    title: "Visit",
    note: "At every visit: blood glucose and whether fasting, HbA1c when done, blood pressure, weight, feet, eyes, medicines and insulin as written, the next appointment.",
    src: "hearts",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const opts = (labels: readonly string[]): Opt[] => labels.map((l) => o(l, l));
const YES_NO = opts(["Yes", "No"]);

/** The kind of glucose reading: UCG 2023's investigations (p. 471) in plain words. */
export const GLUCOSE_KINDS = ["Fasting", "Random", "2 hours after a meal"] as const;
export type GlucoseKind = (typeof GLUCOSE_KINDS)[number];

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  { id: "client", title: "Patient identification information", src: "hearts", form: "reg" },
  { id: "diagnosis", title: "Diagnosis", src: "ucg2023", form: "reg" },
  {
    id: "risk",
    title: "Risk factors",
    src: "ucg2023",
    form: "reg",
    note: "The Uganda Clinical Guidelines' list for type 2 (2023, p. 469).",
  },
  {
    id: "history",
    title: "Complications so far",
    src: "ucg2023",
    form: "reg",
    note: "What he has had before registration, from his notes or in his words. The list is the guidelines' chronic complications (2023, pp. 470–471).",
  },
  {
    id: "rxStart",
    title: "Diabetes treatment at registration",
    src: "hearts",
    form: "reg",
    note: "As written by the prescriber, one medicine a line. Tether suggests no medicine and no dose; dosing is not CSO-signed.",
  },
  {
    id: "glucose",
    title: "Blood glucose",
    src: "ucg2023",
    form: "visit",
    note: "Say whether the reading was fasting or random: HEARTS-D reads them differently (2020, p. 17). Tether does not judge a reading.",
  },
  {
    id: "vitals",
    title: "Blood pressure and weight",
    src: "heartsD",
    form: "visit",
    note: "HEARTS-D measures blood pressure at every visit.",
  },
  {
    id: "feet",
    title: "Feet",
    src: "heartsD",
    form: "visit",
    note: "HEARTS-D: look for ulcers at every visit; assess amputation risk once a year. Findings as written.",
  },
  {
    id: "eyes",
    title: "Eyes",
    src: "heartsD",
    form: "visit",
    note: "HEARTS-D: a dilated-pupil retinal exam at diagnosis and every two years. Findings as written by whoever examined.",
  },
  {
    id: "invest",
    title: "Additional investigations if available",
    src: "hearts",
    form: "visit",
    note: "Only what was done at this visit. Results in ink, with no colour and no range.",
  },
  {
    id: "meds",
    title: "Treatment",
    src: "hearts",
    form: "visit",
    note: "What was given, one medicine a line, as written. Mark N for a new medicine and D for one discontinued, as on the HEARTS card. Insulin is its own line, as written.",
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
const INSULIN_HINT =
  "Copied from the prescription as written. Tether reads nothing in it: no units are added up, checked or suggested.";

const COMPLICATIONS = opts([
  "Retinopathy",
  "Nephropathy",
  "Neuropathy",
  "Stroke",
  "Heart attack",
  "Peripheral artery disease",
  "Diabetic foot ulcer",
  "Lower limb amputation",
  "Impotence",
  "Others",
]);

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
    hint: "From the clinic's register. The format is the clinic's (an owner decision).",
  },
  { key: "phone", label: "Phone number", section: "client", src: "hearts", kind: "text" },
  {
    key: "altPhone",
    label: "Alternative phone number",
    section: "client",
    src: "hearts",
    kind: "text",
    hint: "Someone who can reach him: whose phone it is, in words.",
  },

  /* Registration · diagnosis. */
  {
    key: "dmType",
    label: "Type of diabetes",
    section: "diagnosis",
    src: "ucg2023",
    kind: "choice",
    required: "record",
    options: opts([
      "Type 1",
      "Type 2",
      "Gestational diabetes",
      "Secondary diabetes",
      "Not yet classified",
    ]),
    hint: "As the clinician wrote it. Tether does not classify.",
  },
  {
    key: "yearDx",
    label: "Year diagnosed",
    section: "diagnosis",
    src: "ucg2023",
    kind: "number",
    hint: "The year, as he or his notes give it.",
  },
  {
    key: "dxWhere",
    label: "Where diagnosed",
    section: "diagnosis",
    src: "ucg2023",
    kind: "text",
  },
  {
    key: "htn",
    label: "Hypertension",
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
    key: "smoking",
    label: "History of smoking",
    section: "diagnosis",
    src: "hearts",
    kind: "choice",
    options: YES_NO,
  },

  /* Registration · risk factors. */
  {
    key: "riskFactors",
    label: "Risk factors",
    section: "risk",
    src: "ucg2023",
    kind: "multi",
    options: opts([
      "Age over 40 years",
      "Family history in first-degree relatives",
      "Gestational diabetes",
      "Delivery of a baby over 4 kg",
      "Unhealthy diet",
      "Physical inactivity",
      "Tobacco use",
      "Harmful use of alcohol",
      "Hypertension",
      "Stress",
      "Obesity",
      "High cholesterol",
      "Impaired glucose tolerance",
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
    hint: "Asked once so each visit can show BMI beside the weight (an owner decision).",
  },

  /* Registration · complications so far. */
  {
    key: "complicHx",
    label: "Complications before registration",
    section: "history",
    src: "ucg2023",
    kind: "multi",
    options: COMPLICATIONS,
  },
  {
    key: "complicHxOther",
    label: "Other complication",
    section: "history",
    src: "ucg2023",
    kind: "text",
    show: picked("complicHx", "Others"),
    showWords: "If others",
    specifies: true,
  },
  {
    key: "acuteHx",
    label: "Admitted before for ketoacidosis, a hyperosmolar state or low sugar",
    section: "history",
    src: "ucg2023",
    kind: "choice",
    options: YES_NO,
    hint: "The guidelines' acute complications (2023, p. 470).",
  },
  {
    key: "acuteHxWhen",
    label: "When and where, in words",
    section: "history",
    src: "ucg2023",
    kind: "text",
    show: is("acuteHx", "Yes"),
    showWords: "If yes",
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
    key: "insulinAtReg",
    label: "Insulin, as written",
    section: "rxStart",
    src: "ucg2023",
    kind: "long",
    hint: INSULIN_HINT,
  },
  {
    key: "lsm",
    label: "Life-style modification",
    section: "rxStart",
    src: "hearts",
    kind: "choice",
    options: opts(["Life-style modification alone", "Both lifestyle modification & medication"]),
  },
  { key: "advice", label: "Any other advice", section: "rxStart", src: "hearts", kind: "text" },
  {
    key: "regNotes",
    label: "Additional notes",
    section: "rxStart",
    src: "hearts",
    kind: "long",
  },

  /* Visit · blood glucose. */
  {
    key: "visitDate",
    label: "Date attended",
    section: "glucose",
    src: "hearts",
    kind: "date",
    required: "record",
  },
  {
    key: "glucose",
    label: "Blood glucose",
    section: "glucose",
    src: "ucg2023",
    kind: "number",
    decimal: true,
    unit: "mmol/L",
    hint: "Leave blank if not done at this visit.",
  },
  {
    key: "glucoseKind",
    label: "Fasting or random",
    section: "glucose",
    src: "ucg2023",
    kind: "choice",
    options: opts(GLUCOSE_KINDS),
  },
  {
    key: "hba1c",
    label: "HbA1c",
    section: "glucose",
    src: "ucg2023",
    kind: "number",
    decimal: true,
    unit: "%",
    hint: "When done. Whether to record in % or mmol/mol is an owner decision.",
  },
  {
    key: "hba1cDate",
    label: "Date of the HbA1c sample",
    section: "glucose",
    src: "ucg2023",
    kind: "date",
    hint: "Leave blank when the sample was taken today.",
  },

  /* Visit · blood pressure and weight. */
  {
    key: "sys",
    label: "Blood pressure, systolic",
    section: "vitals",
    src: "heartsD",
    kind: "number",
    unit: "mmHg",
  },
  {
    key: "dia",
    label: "Blood pressure, diastolic",
    section: "vitals",
    src: "heartsD",
    kind: "number",
    unit: "mmHg",
  },
  {
    key: "weight",
    label: "Weight",
    section: "vitals",
    src: "hearts",
    kind: "number",
    decimal: true,
    unit: "kg",
    hint: "With the height from registration, the card shows BMI.",
  },

  /* Visit · feet. */
  {
    key: "footCheck",
    label: "Feet looked at for ulcers",
    section: "feet",
    src: "heartsD",
    kind: "choice",
    options: opts(["Examined, no ulcer seen", "Examined, ulcer seen", "Not examined"]),
  },
  {
    key: "footRisk",
    label: "Amputation-risk check done (pulses, monofilament, ulcers, calluses)",
    section: "feet",
    src: "heartsD",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "footNote",
    label: "Foot findings, as written",
    section: "feet",
    src: "hearts",
    kind: "text",
  },

  /* Visit · eyes. */
  {
    key: "eyeCheck",
    label: "Retinal exam",
    section: "eyes",
    src: "heartsD",
    kind: "choice",
    options: opts(["Done", "Referred for it", "Not done"]),
  },
  {
    key: "eyeNote",
    label: "Eye findings, as written",
    section: "eyes",
    src: "hearts",
    kind: "text",
    hint: "From the eye clinic's note or the examiner, in their words.",
  },

  /* Visit · investigations. */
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
    key: "urineProtein",
    label: "Urine protein",
    section: "invest",
    src: "hearts",
    kind: "text",
  },
  {
    key: "urineKetones",
    label: "Urine glucose and ketones",
    section: "invest",
    src: "ucg2023",
    kind: "text",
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
    key: "insulinGiven",
    label: "Insulin given, as written",
    section: "meds",
    src: "ucg2023",
    kind: "long",
    hint: INSULIN_HINT,
  },
  {
    key: "lowSugar",
    label: "Low sugar episodes since the last visit, in his words",
    section: "meds",
    src: "ucg2023",
    kind: "text",
  },
  {
    key: "adherence",
    label: "Adherence, in his words",
    section: "meds",
    src: "heartsD",
    kind: "text",
    hint: "HEARTS-D counsels on adherence at all visits. The answer list is an owner decision.",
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

  /* Visit · new complications. */
  {
    key: "complications",
    label: "New complications",
    section: "complic",
    src: "ucg2023",
    kind: "multi",
    options: COMPLICATIONS,
  },
  {
    key: "complicOther",
    label: "Other complication",
    section: "complic",
    src: "ucg2023",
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

export const formSections = (form: DmForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: DmForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`DM field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`DM section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("DM: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/**
 * Data-keeping checks beyond the required marks: a glucose reading says fasting or random, blood pressure whole and
 * the right way round, the HbA1c sample not after the visit, the year diagnosed not in the future, the next visit
 * after this one. None judges a reading: there is no range and no threshold here.
 */
export function dmChecks(v: Values, today: string): Problem[] {
  const out: Problem[] = [];
  const g = str(v, "glucose").trim();
  const gk = str(v, "glucoseKind");
  if (g && !gk)
    out.push({
      key: "glucoseKind",
      text: "Say whether the reading was fasting or random.",
      by: "record",
    });
  if (gk && !g)
    out.push({ key: "glucose", text: "Enter the reading, or clear the choice.", by: "record" });
  const s = str(v, "sys").trim();
  const d = str(v, "dia").trim();
  if (s && !d)
    out.push({ key: "dia", text: "Enter the diastolic too, or clear both.", by: "record" });
  if (d && !s)
    out.push({ key: "sys", text: "Enter the systolic too, or clear both.", by: "record" });
  if (/^\d+$/.test(s) && /^\d+$/.test(d) && Number(d) >= Number(s))
    out.push({
      key: "dia",
      text: "The diastolic is the lower number: check the two are not swapped.",
      by: "record",
    });
  const on = str(v, "visitDate");
  const hd = str(v, "hba1cDate");
  if (hd && !str(v, "hba1c").trim())
    out.push({ key: "hba1c", text: "Enter the HbA1c result, or clear its date.", by: "record" });
  if (hd && on && hd > on)
    out.push({
      key: "hba1cDate",
      text: "The sample cannot be after the date attended.",
      by: "record",
    });
  const y = str(v, "yearDx").trim();
  if (/^\d+$/.test(y) && (Number(y) > Number(today.slice(0, 4)) || Number(y) < 1900))
    out.push({
      key: "yearDx",
      text: "Enter the year as four figures, not after this year.",
      by: "record",
    });
  const next = str(v, "nextDate");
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
export function inOrder(entries: readonly Entry[], form?: DmForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The registration: the latest one saved wins (a correction is a new entry). */
export const registration = (entries: readonly Entry[]) => inOrder(entries, "reg").at(-1);

export const visits = (entries: readonly Entry[]) => inOrder(entries, "visit");

const dec = (v: Values, k: string) => {
  const x = str(v, k).trim();
  return /^\d+(\.\d+)?$/.test(x) ? Number(x) : null;
};

/** One visit's glucose reading, with whether it was fasting or random. */
export interface GlucosePoint {
  id: string;
  on: string;
  value: number;
  kind: GlucoseKind;
}

/** Every glucose reading on the card, oldest first, each with its kind. A reading without a kind is left out. */
export function glucoseSeries(entries: readonly Entry[]): GlucosePoint[] {
  const out: GlucosePoint[] = [];
  for (const e of visits(entries)) {
    const value = dec(e.values, "glucose");
    const kind = str(e.values, "glucoseKind") as GlucoseKind;
    if (value === null || !GLUCOSE_KINDS.includes(kind)) continue;
    out.push({ id: e.id, on: entryDate(e), value, kind });
  }
  return out;
}

/** One HbA1c result, dated by its sample (or the visit when the sample date was left blank). */
export interface Hba1cPoint {
  id: string;
  on: string;
  value: string;
}

export function hba1cSeries(entries: readonly Entry[]): Hba1cPoint[] {
  return visits(entries)
    .filter((e) => dec(e.values, "hba1c") !== null)
    .map((e) => ({
      id: e.id,
      on: str(e.values, "hba1cDate") || entryDate(e),
      value: str(e.values, "hba1c"),
    }));
}

/** "F" for fasting, "R" for random, "2h" after a meal: the short code written beside a reading. */
export const kindCode = (k: string) =>
  k === "Fasting" ? "F" : k === "Random" ? "R" : k === "2 hours after a meal" ? "2h" : "";

/** BMI from a weight and the registration's height: arithmetic, to one place. No category is given. */
export function bmi(weightKg: string, heightCm: string): string {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!(w > 0) || !(h > 0)) return "";
  return (w / (h * h)).toFixed(1);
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

/** The medicines and insulin written at the latest visit, or at registration when there is no visit yet. */
export function latestMeds(entries: readonly Entry[]) {
  const v = visits(entries).at(-1);
  if (v)
    return {
      on: entryDate(v),
      lines: medLines(str(v.values, "medsGiven")),
      insulin: str(v.values, "insulinGiven").trim(),
    };
  const r = registration(entries);
  if (r)
    return {
      on: entryDate(r),
      lines: medLines(str(r.values, "medsAtReg")),
      insulin: str(r.values, "insulinAtReg").trim(),
    };
  return null;
}

/** The next visit: the latest visit that gave one. */
export function nextAppointment(entries: readonly Entry[]) {
  const e = visits(entries)
    .filter((x) => str(x.values, "nextDate"))
    .at(-1);
  return e ? { date: str(e.values, "nextDate"), setOn: entryDate(e) } : null;
}

/* ─── The periodic checks ─────────────────────────────────────────────────────────────────────────── */

/** A check the sources ask for now and then, with how often in their words. */
export interface CheckDef {
  id: string;
  label: string;
  src: string;
  /** How often, in the source's words. Tether computes no due date from it. */
  often: string;
  /** Whether a visit recorded it, and what to show. */
  done: (v: Values) => string;
}

export const CHECKS: readonly CheckDef[] = [
  {
    id: "hba1c",
    label: "HbA1c",
    src: "heartsD",
    often: "Used to follow control; no interval given (HEARTS-D, p. 17)",
    done: (v) => (str(v, "hba1c") ? `${str(v, "hba1c")} %` : ""),
  },
  {
    id: "eyes",
    label: "Retinal exam",
    src: "heartsD",
    often: "At diagnosis and every two years (HEARTS-D, fig. 2)",
    done: (v) => (str(v, "eyeCheck") === "Done" ? str(v, "eyeNote") || "Done" : ""),
  },
  {
    id: "footRisk",
    label: "Amputation-risk foot check",
    src: "heartsD",
    often: "Annually (HEARTS-D, fig. 2)",
    done: (v) => (str(v, "footRisk") === "Yes" ? str(v, "footNote") || "Done" : ""),
  },
  {
    id: "urineProtein",
    label: "Urine protein",
    src: "heartsD",
    often: "Annually (HEARTS-D, fig. 2)",
    done: (v) => str(v, "urineProtein"),
  },
  {
    id: "creatinine",
    label: "Serum creatinine",
    src: "heartsD",
    often: "Once a year, with eGFR (HEARTS-D, p. 21)",
    done: (v) => (str(v, "creatinine") ? `${str(v, "creatinine")} µmol/L` : ""),
  },
  {
    id: "cholesterol",
    label: "Lipids",
    src: "ucg2023",
    often: "A baseline test; no interval given (UCG 2023, p. 471)",
    done: (v) => (str(v, "cholesterol") ? `Total cholesterol ${str(v, "cholesterol")} mmol/L` : ""),
  },
];

/** Each check with the latest visit that recorded it. Nothing is called due or overdue. */
export function checksDone(entries: readonly Entry[]) {
  const vs = visits(entries);
  return CHECKS.map((c) => {
    const e = vs.filter((x) => c.done(x.values)).at(-1);
    const on = e
      ? c.id === "hba1c"
        ? str(e.values, "hba1cDate") || entryDate(e)
        : entryDate(e)
      : "";
    return { check: c, last: e ? { on, value: c.done(e.values), by: e.savedBy } : null };
  });
}

/* ─── The patient and card: fictional (not a real record) ──────────────────────────────────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface DmPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  /** The hospital number. */
  id: string;
  address: string;
  district: string;
}

export const SAMPLE_PATIENT: DmPatient = {
  name: "Ssemakula Joseph",
  sex: "Male",
  born: "1969-03-02",
  id: "MNRH-26-118402",
  address: "Bwaise III, Kawempe Division",
  district: "Kampala",
};

export const SAMPLE_FACILITY = {
  healthUnit: "Mulago National Referral Hospital",
  clinic: "Medical outpatients, NCD clinic",
  district: "Kampala",
};

const entry = (id: string, form: DmForm, at: string, by: string, values: Values): Entry => ({
  id,
  form,
  savedAt: at,
  savedBy: by,
  values,
});

const NURSE = "Nabirye Esther";
const DOCTOR = "Dr Kato Denis";

/**
 * His card since 11 May 2026: type 2 diagnosed in 2019 at a private clinic in Bwaise, on metformin bought when he
 * could afford it, referred to Mulago's NCD clinic after a foot sore healed slowly. Seen about every four to six
 * weeks; one reading was random because he had eaten on the way. An evening insulin was added in September.
 * Medicines and insulin are names and words only: no strength, unit or dose is shown, because none is CSO-signed.
 * Today is 14 Dec.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  entry("r1", "reg", "09:20", NURSE, {
    regDate: "2026-05-11",
    uniqueNo: "DM 0187/26",
    phone: "0759 402 116",
    altPhone: "0782 630 945 · his wife, Nakato Sarah",
    dmType: "Type 2",
    yearDx: "2019",
    dxWhere: "Private clinic, Bwaise",
    htn: "Yes",
    ckd: "No",
    smoking: "No",
    riskFactors: [
      "Age over 40 years",
      "Family history in first-degree relatives",
      "Obesity",
      "Physical inactivity",
    ],
    height: "172",
    complicHx: ["Diabetic foot ulcer"],
    acuteHx: "No",
    medsAtReg: "Metformin",
    insulinAtReg: "",
    lsm: "Both lifestyle modification & medication",
    advice: "Fewer sodas and less posho at night; walk to the stage in the morning.",
    regNotes:
      "Referred from a private clinic after a sore on the right heel took two months to heal (healed now). His father had diabetes.",
  }),
  entry("v1", "visit", "10:05", DOCTOR, {
    visitDate: "2026-05-11",
    glucose: "11.8",
    glucoseKind: "Fasting",
    hba1c: "9.6",
    sys: "146",
    dia: "90",
    weight: "94.0",
    footCheck: "Examined, no ulcer seen",
    footRisk: "Yes",
    footNote: "Pulses felt both feet; monofilament felt at all sites; healed scar right heel",
    eyeCheck: "Referred for it",
    creatinine: "88",
    urineProtein: "Trace",
    cholesterol: "5.8",
    medsGiven: "Metformin\nAtorvastatin (N)",
    adherence: "Missed many days: bought it when he had money",
    referred: "Yes",
    referredTo: "Mulago eye clinic, for a retinal exam",
    nextDate: "2026-06-15",
  }),
  entry("v2", "visit", "11:20", NURSE, {
    visitDate: "2026-06-15",
    glucose: "10.4",
    glucoseKind: "Fasting",
    sys: "140",
    dia: "88",
    weight: "93.2",
    footCheck: "Examined, no ulcer seen",
    eyeCheck: "Done",
    eyeNote: "Eye clinic letter: no retinopathy seen in either eye",
    medsGiven: "Metformin\nAtorvastatin",
    adherence: "Gets them free here now; no missed doses",
    referred: "No",
    nextDate: "2026-07-20",
  }),
  entry("v3", "visit", "10:40", DOCTOR, {
    visitDate: "2026-07-20",
    glucose: "13.6",
    glucoseKind: "Random",
    sys: "138",
    dia: "86",
    weight: "92.8",
    footCheck: "Examined, no ulcer seen",
    medsGiven: "Metformin\nGlimepiride (N)\nAtorvastatin",
    adherence: "No missed doses",
    lowSugar: "None",
    referred: "No",
    nextDate: "2026-08-24",
    visitNotes: "Ate rolex at the stage before coming: the reading is random.",
  }),
  entry("v4", "visit", "09:50", DOCTOR, {
    visitDate: "2026-08-24",
    glucose: "10.9",
    glucoseKind: "Fasting",
    hba1c: "8.9",
    hba1cDate: "2026-08-24",
    sys: "136",
    dia: "84",
    weight: "92.1",
    footCheck: "Examined, no ulcer seen",
    medsGiven: "Metformin\nGlimepiride\nAtorvastatin",
    adherence: "No missed doses",
    lowSugar: "Felt shaky once before lunch, better after tea with sugar",
    referred: "No",
    nextDate: "2026-09-28",
  }),
  entry("v5", "visit", "10:15", DOCTOR, {
    visitDate: "2026-09-28",
    glucose: "9.8",
    glucoseKind: "Fasting",
    sys: "134",
    dia: "84",
    weight: "91.6",
    footCheck: "Examined, no ulcer seen",
    medsGiven: "Metformin\nGlimepiride\nAtorvastatin",
    insulinGiven:
      "Insulatard (NPH), in the evening (N). Units as written on the prescription sheet.",
    adherence: "No missed doses",
    lowSugar: "None",
    referred: "No",
    nextDate: "2026-10-26",
    visitNotes: "Shown how to keep the insulin cool in a clay pot; injection taught by the nurse.",
  }),
  entry("v6", "visit", "11:00", NURSE, {
    visitDate: "2026-10-26",
    glucose: "8.6",
    glucoseKind: "Fasting",
    sys: "132",
    dia: "82",
    weight: "91.4",
    footCheck: "Examined, no ulcer seen",
    medsGiven: "Metformin\nGlimepiride\nAtorvastatin",
    insulinGiven: "Insulatard (NPH), in the evening, as written.",
    adherence: "Missed the insulin two nights at a burial in Luweero",
    lowSugar: "None",
    referred: "No",
    nextDate: "2026-11-23",
  }),
  entry("v7", "visit", "10:30", DOCTOR, {
    visitDate: "2026-11-23",
    glucose: "8.1",
    glucoseKind: "Fasting",
    hba1c: "7.9",
    hba1cDate: "2026-11-23",
    sys: "130",
    dia: "82",
    weight: "90.8",
    footCheck: "Examined, no ulcer seen",
    urineProtein: "Negative",
    creatinine: "91",
    medsGiven: "Metformin\nGlimepiride\nAtorvastatin",
    insulinGiven: "Insulatard (NPH), in the evening, as written.",
    adherence: "No missed doses",
    lowSugar: "None",
    referred: "No",
    nextDate: "2026-12-14",
  }),
  entry("v8", "visit", "09:40", NURSE, {
    visitDate: "2026-12-14",
    glucose: "7.6",
    glucoseKind: "Fasting",
    sys: "128",
    dia: "80",
    weight: "90.5",
    footCheck: "Examined, no ulcer seen",
    medsGiven: "Metformin\nGlimepiride\nAtorvastatin",
    insulinGiven: "Insulatard (NPH), in the evening, as written.",
    adherence: "No missed doses",
    lowSugar: "None",
    referred: "No",
    nextDate: "2027-01-25",
  }),
];
