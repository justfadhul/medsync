/**
 * The epilepsy clinic card: one record kept over many visits at a neurology or mental, neurological and substance
 * use (MNS) clinic. Its sources, its two forms (registration once, a visit each time), their sections and fields,
 * the record's checks, the read-outs over time (seizures since the last visit, the last seizure, the medicines as
 * written, the appointments), the seizure first-aid words the patient's card quotes, and one fictional patient.
 * Pure data and functions; the views are in `epilepsy-card.tsx`.
 *
 * Read, and what each gave (see SOURCES for the links):
 *  - "ucg2023": Uganda Clinical Guidelines 2023, 9.1.1 Epilepsy (pp. 486–493): convulsive and non-convulsive
 *    forms, the types of epilepsy (the table on pp. 487–488), the causes (p. 486), the EEG (p. 488), follow-up
 *    "monthly until stable, then every 3 months" and the warning that treatment interruptions can trigger seizures
 *    (p. 491), the side effects named under each medicine (pp. 491–493), the referral of all pregnant women with
 *    epilepsy to a specialist (p. 493), and the first aid for an acute seizure (pp. 489–490), quoted on the
 *    patient's card. Its doses, its status epilepticus steps and its "less than 50% reduction" rule are not used.
 *  - "mhgap": WHO mhGAP Intervention Guide 2.0 (2016), Epilepsy module EPI 1–3 (pp. 57–68): the questions
 *    (how frequent, how many in the past year, when the last episode), the underlying causes asked about, other
 *    MNS conditions (depression, substance use; in children, mental and behavioural disorders), the special
 *    populations (woman of childbearing age, child, person living with HIV), psychoeducation topics (2.1, 2.2),
 *    traditional or faith healers and herbal products, and at every follow-up: side effects, new symptoms of
 *    depression and anxiety, new medicines, considering pregnancy. Its doses, intervals and protocol steps are not
 *    used.
 * Not found: a Ministry of Health Uganda epilepsy or MNS clinic card, an HMIS mental health register's fields,
 * or a UgandaEMR epilepsy or mental health form. Nothing here computes a dose, judges seizure control, says a
 * patient may stop a medicine, schedules a visit or advises.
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

import { list, str } from "./card-model";

export const SOURCES: readonly Source[] = [
  {
    id: "ucg2023",
    title:
      "Ministry of Health Uganda, Uganda Clinical Guidelines 2023: National guidelines for management of common health conditions, 9.1.1 Epilepsy (ICD10 G40), pp. 486–493",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/UCG-2023-Publication-Final-PDF-Version-1.pdf",
    status: "read",
    note: "Convulsive and non-convulsive forms; non-convulsive confirmed by a specialist (pp. 486, 489). Types: generalized (tonic-clonic, absence, atonic or tonic, myoclonus) and focal (simple, complex) (pp. 487–488). Causes: genetic, congenital malformation, birth asphyxia, brain tumour, brain infections, cysticercosis, trauma, metabolic disorders, none identified (p. 486). EEG at specialist level (p. 488). Follow up monthly until stable, then every 3 months; warn that treatment interruptions can trigger seizures (p. 491). Side effects as listed under each medicine (pp. 491–493). All pregnant women with epilepsy referred to a specialist (p. 493). First aid for acute seizure (pp. 489–490), quoted word for word on the patient's card. Every dose, the status epilepticus steps and the treatment-failure rule are not used: none is CSO-signed.",
  },
  {
    id: "mhgap",
    title:
      "WHO, mhGAP Intervention Guide for mental, neurological and substance use disorders in non-specialized health settings, version 2.0 (2016), Epilepsy module (EPI), pp. 57–68",
    url: "https://www.afro.who.int/sites/default/files/2017-06/9789241549790-eng.pdf",
    status: "read",
    note: "EPI 1: ask how frequent the episodes are, how many in the past year, when the last one was (p. 61); underlying causes (birth asphyxia or trauma, head injury, brain infection, family history of seizures); concurrent MNS conditions, with higher risk of depression and substance use (p. 63). EPI 2: special populations (woman of childbearing age, child or adolescent, person living with HIV) (p. 63); psychoeducation and daily-life topics, carers' first aid, when to get medical help, traditional or faith healers and herbal products (p. 64); side-effect words (table 1, pp. 65–66). EPI 3, at every contact: side effects, new symptoms of depression and anxiety, new medicines, a woman considering pregnancy (p. 68). The card's structure follows it. Its doses, folate dose, follow-up intervals and protocol steps are not used.",
  },
  {
    id: "mohMns",
    title:
      "Ministry of Health Uganda, epilepsy or MNS clinic card, HMIS mental health register, and UgandaEMR mental health or epilepsy form (current revision)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Not read: no copy was found. Published Ugandan studies describe HMIS registers modified to carry mental health fields, and note that patients' charts had no place for mental health indicators, but none shows the fields. The clinic card and the patient's card here are Tether's own.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type EpiForm = "reg" | "visit";

export const FORMS: readonly (FormDef & { id: EpiForm })[] = [
  {
    id: "reg",
    title: "Registration",
    note: "Once, at the first visit: the seizure type and age at onset as recorded, causes, triggers, other conditions, pregnancy status, the medicines she came with.",
    src: "mhgap",
  },
  {
    id: "visit",
    title: "Visit",
    note: "At every visit: seizures since the last visit and the diary, side effects, mood, pregnancy, medicines as written, adherence, the next appointment.",
    src: "mhgap",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const opts = (labels: readonly string[]): Opt[] => labels.map((l) => o(l, l));
const YES_NO = opts(["Yes", "No"]);

/** The types of epilepsy in UCG 2023's table (pp. 487–488), as recorded by the clinician. */
export const SEIZURE_TYPES = [
  "Generalized: tonic-clonic (convulsive)",
  "Generalized: absence",
  "Generalized: atonic or tonic (drop attacks)",
  "Generalized: myoclonus",
  "Focal: simple (stays alert)",
  "Focal: complex (altered awareness)",
  "Not yet classified",
] as const;

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  { id: "client", title: "Patient identification", src: "mhgap", form: "reg" },
  {
    id: "diagnosis",
    title: "Seizures as recorded",
    src: "ucg2023",
    form: "reg",
    note: "As the clinician recorded them. Tether does not classify a seizure or confirm a diagnosis.",
  },
  {
    id: "cause",
    title: "Causes and triggers",
    src: "ucg2023",
    form: "reg",
    note: "Causes are the guidelines' list (2023, p. 486); triggers are the things mhGAP advises avoiding (2016, p. 64) and missed medicine (UCG 2023, p. 491).",
  },
  {
    id: "comorb",
    title: "Other conditions",
    src: "mhgap",
    form: "reg",
    note: "mhGAP asks about other MNS conditions: people with epilepsy are at higher risk of depression and substance use (2016, p. 63). Hidden on screen until opened with a reason.",
  },
  {
    id: "women",
    title: "Woman of childbearing age",
    src: "mhgap",
    form: "reg",
    note: "A special population in mhGAP (2016, p. 63). UCG 2023 refers all pregnant women with epilepsy to a specialist (p. 493). Status as recorded.",
  },
  {
    id: "rxStart",
    title: "Medicines at registration",
    src: "ucg2023",
    form: "reg",
    note: "As written by the prescriber, one medicine a line. Tether suggests no medicine and no dose; dosing is not CSO-signed.",
  },
  {
    id: "seizures",
    title: "Seizures since the last visit",
    src: "mhgap",
    form: "visit",
    note: "mhGAP asks how frequent, and when the last one was (2016, p. 61). Tether counts nothing and does not judge control.",
  },
  {
    id: "side",
    title: "Side effects",
    src: "mhgap",
    form: "visit",
    note: "Asked at every contact (mhGAP 2016, p. 68). The words are mhGAP's (table 1) and the guidelines' (2023, pp. 491–493); Tether links no side effect to a medicine or a dose.",
  },
  {
    id: "mood",
    title: "Mood and new symptoms",
    src: "mhgap",
    form: "visit",
    note: "mhGAP reviews new symptoms of depression and anxiety at every contact (2016, p. 68). Hidden on screen until opened with a reason.",
  },
  {
    id: "visitWomen",
    title: "Pregnancy",
    src: "mhgap",
    form: "visit",
    note: "mhGAP: a woman of childbearing age considering pregnancy, consult a specialist (2016, p. 68).",
  },
  {
    id: "meds",
    title: "Medicines",
    src: "ucg2023",
    form: "visit",
    note: "What was given, one medicine a line, as written. UCG 2023 warns that treatment interruptions can trigger seizures (p. 491).",
  },
  {
    id: "educ",
    title: "Psychoeducation",
    src: "mhgap",
    form: "visit",
    note: "The topics in mhGAP 2.1 and 2.2 (2016, p. 64).",
  },
  { id: "next", title: "Referral and next visit", src: "ucg2023", form: "visit" },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

const is = (k: string, x: string) => (v: Values) => str(v, k) === x;
const picked = (k: string, x: string) => (v: Values) => list(v, k).includes(x);
const MED_HINT =
  "One a line: the name and what the prescriber wrote. Tether suggests none and checks no dose.";

const SIDE_EFFECTS = opts([
  "Drowsiness or sedation",
  "Dizziness",
  "Unsteady walking (ataxia)",
  "Double or blurred vision",
  "Skin rash",
  "Nausea or vomiting",
  "Confusion",
  "Depression",
  "Others",
  "None reported",
]);

export const FIELDS: readonly FieldDef[] = [
  /* Registration · identification. */
  {
    key: "regDate",
    label: "Date of registration",
    section: "client",
    src: "mhgap",
    kind: "date",
    required: "record",
  },
  {
    key: "clinicNo",
    label: "Clinic number",
    section: "client",
    src: "mohMns",
    kind: "text",
    required: "record",
    hint: "From the clinic's register. The format is the clinic's (an owner decision).",
  },
  { key: "phone", label: "Phone number", section: "client", src: "mhgap", kind: "text" },
  {
    key: "carer",
    label: "Carer who helps during seizures",
    section: "client",
    src: "mhgap",
    kind: "text",
    hint: "mhGAP: the person may have several people helping with their seizures (2016, p. 64). Name, relation and phone, in words.",
  },

  /* Registration · seizures as recorded. */
  {
    key: "seizureType",
    label: "Type of epilepsy, as recorded",
    section: "diagnosis",
    src: "ucg2023",
    kind: "choice",
    required: "record",
    options: opts(SEIZURE_TYPES),
    hint: "The guidelines' table (2023, pp. 487–488).",
  },
  {
    key: "convulsive",
    label: "Convulsive or non-convulsive",
    section: "diagnosis",
    src: "ucg2023",
    kind: "choice",
    options: opts(["Convulsive", "Non-convulsive"]),
    hint: "UCG 2023: suspected non-convulsive epilepsy is confirmed and treated by a specialist (p. 489).",
  },
  {
    key: "ageOnset",
    label: "Age at the first seizure",
    section: "diagnosis",
    src: "mhgap",
    kind: "number",
    unit: "years",
    hint: "As she, her carer or her notes give it.",
  },
  {
    key: "seizuresPastYear",
    label: "Seizures in the past year, as told",
    section: "diagnosis",
    src: "mhgap",
    kind: "number",
    hint: "mhGAP asks how many in the past year (2016, p. 61). Leave blank if not known.",
  },
  {
    key: "aura",
    label: "Warning before a seizure, in her words",
    section: "diagnosis",
    src: "ucg2023",
    kind: "text",
    hint: "UCG 2023 calls it an aura (p. 487); mhGAP: some people know a seizure is coming (2016, p. 64).",
  },
  {
    key: "dxWhere",
    label: "Where and by whom diagnosed",
    section: "diagnosis",
    src: "ucg2023",
    kind: "text",
  },
  {
    key: "eeg",
    label: "EEG",
    section: "diagnosis",
    src: "ucg2023",
    kind: "choice",
    options: opts(["Done", "Referred for it", "Not done"]),
    hint: "At specialist level (UCG 2023, p. 488).",
  },
  {
    key: "eegNote",
    label: "EEG report, as written",
    section: "diagnosis",
    src: "ucg2023",
    kind: "text",
    show: is("eeg", "Done"),
    showWords: "If done",
  },

  /* Registration · causes and triggers. */
  {
    key: "causes",
    label: "Causes, as recorded",
    section: "cause",
    src: "ucg2023",
    kind: "multi",
    options: opts([
      "Genetic",
      "Congenital malformation",
      "Birth asphyxia",
      "Brain tumour",
      "Brain infection",
      "Cysticercosis",
      "Head injury",
      "Metabolic disorder",
      "No specific cause identified",
      "Others",
    ]),
  },
  {
    key: "causesOther",
    label: "Other cause",
    section: "cause",
    src: "ucg2023",
    kind: "text",
    show: picked("causes", "Others"),
    showWords: "If others",
    specifies: true,
  },
  {
    key: "familyHx",
    label: "Family history of seizures",
    section: "cause",
    src: "mhgap",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "triggers",
    label: "Triggers she or her carer has noticed",
    section: "cause",
    src: "mhgap",
    kind: "multi",
    options: opts([
      "Sleeping too little",
      "Alcohol or recreational substances",
      "Flashing lights",
      "Missed medicine",
      "Others",
    ]),
  },
  {
    key: "triggersOther",
    label: "Other trigger",
    section: "cause",
    src: "mhgap",
    kind: "text",
    show: picked("triggers", "Others"),
    showWords: "If others",
    specifies: true,
  },

  /* Registration · other conditions (hidden on screen). */
  {
    key: "comorbid",
    label: "Other conditions, as recorded",
    section: "comorb",
    src: "mhgap",
    kind: "multi",
    sensitive: true,
    options: opts([
      "Depression",
      "Anxiety",
      "Substance use disorder",
      "Intellectual or developmental disorder",
      "Behavioural disorder",
      "Living with HIV",
      "Others",
      "None recorded",
    ]),
  },
  {
    key: "comorbidOther",
    label: "Other condition",
    section: "comorb",
    src: "mhgap",
    kind: "text",
    sensitive: true,
    show: picked("comorbid", "Others"),
    showWords: "If others",
    specifies: true,
  },

  /* Registration · woman of childbearing age. */
  {
    key: "childbearing",
    label: "Woman of childbearing age",
    section: "women",
    src: "mhgap",
    kind: "choice",
    options: opts(["Yes", "No", "Not applicable"]),
  },
  {
    key: "pregnancy",
    label: "Pregnancy status, as recorded",
    section: "women",
    src: "ucg2023",
    kind: "choice",
    options: opts(["Pregnant", "Not pregnant", "Not known"]),
    show: is("childbearing", "Yes"),
    showWords: "If a woman of childbearing age",
  },
  {
    key: "breastfeeding",
    label: "Breastfeeding",
    section: "women",
    src: "mhgap",
    kind: "choice",
    options: YES_NO,
    show: is("childbearing", "Yes"),
    showWords: "If a woman of childbearing age",
  },

  /* Registration · medicines at registration. */
  {
    key: "medsAtReg",
    label: "Medicines she came with",
    section: "rxStart",
    src: "ucg2023",
    kind: "long",
    hint: MED_HINT,
  },
  {
    key: "healer",
    label: "Traditional or faith healer, herbal products, in her words",
    section: "rxStart",
    src: "mhgap",
    kind: "text",
    hint: "mhGAP: ask with respect; the prescriber needs to know everything she takes (2016, p. 64).",
  },
  {
    key: "regNotes",
    label: "Additional notes",
    section: "rxStart",
    src: "mhgap",
    kind: "long",
  },

  /* Visit · seizures since the last visit. */
  {
    key: "visitDate",
    label: "Date attended",
    section: "seizures",
    src: "mhgap",
    kind: "date",
    required: "record",
  },
  {
    key: "seizureCount",
    label: "Seizures since the last visit",
    section: "seizures",
    src: "mhgap",
    kind: "number",
    hint: "The number she, her carer or her diary gives. Leave blank if not known; write 0 for none.",
  },
  {
    key: "countFrom",
    label: "Counted from",
    section: "seizures",
    src: "mhgap",
    kind: "choice",
    options: opts(["Her seizure diary", "Her account", "Her carer's account"]),
  },
  {
    key: "lastSeizure",
    label: "Date of the last seizure",
    section: "seizures",
    src: "mhgap",
    kind: "date",
    hint: "mhGAP: when was the last episode? (2016, p. 61).",
  },
  {
    key: "diary",
    label: "Seizure diary summary, as written",
    section: "seizures",
    src: "mhgap",
    kind: "long",
    hint: "What the diary or her account says: when, what happened, how long, what came before. In her words.",
  },
  {
    key: "injury",
    label: "Injury or admission since the last visit, in words",
    section: "seizures",
    src: "mhgap",
    kind: "text",
  },

  /* Visit · side effects. */
  {
    key: "sideEffects",
    label: "Side effects reported",
    section: "side",
    src: "mhgap",
    kind: "multi",
    options: SIDE_EFFECTS,
  },
  {
    key: "sideOther",
    label: "Other side effect",
    section: "side",
    src: "mhgap",
    kind: "text",
    show: picked("sideEffects", "Others"),
    showWords: "If others",
    specifies: true,
  },

  /* Visit · mood (hidden on screen). */
  {
    key: "mood",
    label: "New symptoms of depression or anxiety, as written",
    section: "mood",
    src: "mhgap",
    kind: "text",
    sensitive: true,
  },

  /* Visit · pregnancy. */
  {
    key: "visitPregnancy",
    label: "Pregnancy status, as recorded",
    section: "visitWomen",
    src: "ucg2023",
    kind: "choice",
    options: opts(["Pregnant", "Not pregnant", "Not known", "Not applicable"]),
  },
  {
    key: "planning",
    label: "Considering pregnancy",
    section: "visitWomen",
    src: "mhgap",
    kind: "choice",
    options: YES_NO,
    show: (v) => str(v, "visitPregnancy") === "Not pregnant",
    showWords: "If not pregnant",
  },

  /* Visit · medicines. */
  {
    key: "medsGiven",
    label: "Medicines given",
    section: "meds",
    src: "ucg2023",
    kind: "long",
    required: "record",
    hint: `${MED_HINT} Write “None” if nothing was given.`,
  },
  {
    key: "adherence",
    label: "Adherence, in her words",
    section: "meds",
    src: "mhgap",
    kind: "text",
    hint: "mhGAP reviews adherence (2016, p. 67). The answer list is an owner decision.",
  },
  {
    key: "newMeds",
    label: "Other new medicines or herbs since the last visit",
    section: "meds",
    src: "mhgap",
    kind: "text",
    hint: "mhGAP: many antiepileptics interact with other medicines (2016, p. 68). Tether checks no interaction.",
  },

  /* Visit · psychoeducation. */
  {
    key: "educ",
    label: "Talked about at this visit",
    section: "educ",
    src: "mhgap",
    kind: "multi",
    options: opts([
      "What epilepsy is, and that it is not caused by witchcraft or spirits",
      "The importance of medicine",
      "First aid at home, for carers",
      "When to get medical help",
      "Daily life: open fires, swimming alone, sleep, alcohol",
      "School and work",
    ]),
  },

  /* Visit · referral and next visit. */
  {
    key: "referred",
    label: "Referred to specialist",
    section: "next",
    src: "ucg2023",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "referredTo",
    label: "Referred to, and why, as written",
    section: "next",
    src: "ucg2023",
    kind: "text",
    show: is("referred", "Yes"),
    showWords: "If yes",
  },
  {
    key: "nextDate",
    label: "Date of next visit",
    section: "next",
    src: "ucg2023",
    kind: "date",
    future: true,
  },
  {
    key: "visitNotes",
    label: "Additional information",
    section: "next",
    src: "mhgap",
    kind: "long",
  },
];

export const formSections = (form: EpiForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: EpiForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, every source is cited, no key repeats. */
for (const f of FIELDS) {
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`EPI field ${f.key}: no section`);
  if (!SOURCES.some((s) => s.id === f.src)) throw new Error(`EPI field ${f.key}: no source`);
}
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`EPI section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("EPI: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/**
 * Data-keeping checks beyond the required marks: the last seizure not after the visit, "none reported" alone,
 * "none recorded" alone, the age at onset a plausible number of years, the next visit after this one. None judges
 * seizure control: there is no range and no threshold here.
 */
export function epiChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const on = str(v, "visitDate");
  const last = str(v, "lastSeizure");
  if (last && on && last > on)
    out.push({
      key: "lastSeizure",
      text: "The last seizure cannot be after the date attended.",
      by: "record",
    });
  const count = str(v, "seizureCount").trim();
  if (count && !str(v, "countFrom"))
    out.push({
      key: "countFrom",
      text: "Say where the number came from: her diary, her account or her carer's.",
      by: "record",
    });
  const se = list(v, "sideEffects");
  if (se.includes("None reported") && se.length > 1)
    out.push({
      key: "sideEffects",
      text: "“None reported” cannot go with a side effect: choose one or the other.",
      by: "record",
    });
  const cm = list(v, "comorbid");
  if (cm.includes("None recorded") && cm.length > 1)
    out.push({
      key: "comorbid",
      text: "“None recorded” cannot go with a condition: choose one or the other.",
      by: "record",
    });
  const age = str(v, "ageOnset").trim();
  if (/^\d+$/.test(age) && Number(age) > 120)
    out.push({ key: "ageOnset", text: "Enter the age in years.", by: "record" });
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

const dayNo = (iso: string) => Math.round(new Date(`${iso}T00:00:00Z`).getTime() / 86_400_000);
export function weekday(iso: string): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    new Date(`${iso}T00:00:00Z`).getUTCDay()
  ]!;
}

/* ─── Reading the card over time ───────────────────────────────────────────────────────────────────── */

/** The date an entry is about. */
export const entryDate = (e: Entry) => str(e.values, "visitDate") || str(e.values, "regDate") || "";

/** A form's entries, oldest first by date (then by when saved); every entry when `form` is left out. */
export function inOrder(entries: readonly Entry[], form?: EpiForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The registration: the latest one saved wins (a correction is a new entry). */
export const registration = (entries: readonly Entry[]) => inOrder(entries, "reg").at(-1);

export const visits = (entries: readonly Entry[]) => inOrder(entries, "visit");

/** One visit's seizure count since the visit before, with the days between them (arithmetic, no rate). */
export interface SeizurePoint {
  id: string;
  on: string;
  /** The count as recorded, or null when it was left blank (not known). */
  count: number | null;
  /** Days since the visit before; null at the first visit. */
  days: number | null;
  from: string;
}

/** Every visit, oldest first, with its count (or null for not known) and the days since the visit before. */
export function seizureSeries(entries: readonly Entry[]): SeizurePoint[] {
  const vs = visits(entries);
  return vs.map((e, i) => {
    const x = str(e.values, "seizureCount").trim();
    const prev = vs[i - 1];
    return {
      id: e.id,
      on: entryDate(e),
      count: /^\d+$/.test(x) ? Number(x) : null,
      days: prev ? dayNo(entryDate(e)) - dayNo(entryDate(prev)) : null,
      from: str(e.values, "countFrom"),
    };
  });
}

/** The latest date of a last seizure recorded on any visit, as written; nothing is computed from it. */
export function lastSeizure(entries: readonly Entry[]) {
  const e = visits(entries)
    .filter((x) => str(x.values, "lastSeizure"))
    .at(-1);
  return e ? { date: str(e.values, "lastSeizure"), setOn: entryDate(e) } : null;
}

/** The lines of a written medicine list. "None" reads as no medicine. */
export function medLines(written: string): string[] {
  return written
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^none\.?$/i.test(l));
}

/** The medicines written at the latest visit, or at registration when there is no visit yet. */
export function latestMeds(entries: readonly Entry[]) {
  const v = visits(entries).at(-1);
  if (v) return { on: entryDate(v), lines: medLines(str(v.values, "medsGiven")) };
  const r = registration(entries);
  if (r) return { on: entryDate(r), lines: medLines(str(r.values, "medsAtReg")) };
  return null;
}

/** The next visit: the latest visit that gave one. */
export function nextAppointment(entries: readonly Entry[]) {
  const e = visits(entries)
    .filter((x) => str(x.values, "nextDate"))
    .at(-1);
  return e ? { date: str(e.values, "nextDate"), setOn: entryDate(e) } : null;
}

/* ─── Seizure first aid: quoted, never written by Tether ───────────────────────────────────────────── */

/** One quoted line, with where it came from. */
export interface Quote {
  text: string;
  cite: string;
}

/**
 * The first aid for an acute seizure, word for word from UCG 2023 (pp. 489–490), and when to get help, word for
 * word from mhGAP 2.0 (2.2, p. 64). Only casing is changed (the guideline sets some words in capitals). The
 * selection and the order are Tether's; the CSO signs the wording before a card is printed for a patient.
 */
export const FIRST_AID: readonly Quote[] = [
  { text: "Do not restrain or put anything in the mouth.", cite: "UCG 2023, p. 489" },
  {
    text: "Protect person from injury: make sure they are in a safe place away from fire or other things that might injure them.",
    cite: "UCG 2023, p. 489",
  },
  { text: "Do not leave patient alone. Seek help if possible.", cite: "UCG 2023, p. 490" },
  {
    text: "After the crisis, check airway, breathing and circulation and, while unconscious, put the person in recovery position (on their side).",
    cite: "UCG 2023, p. 490",
  },
];

export const GET_HELP: readonly Quote[] = [
  {
    text: "When a person with epilepsy has a convulsion lasting longer than 5 minutes outside of a health facility, they need to be taken to one.",
    cite: "mhGAP 2.0, p. 64",
  },
  {
    text: "When a person with epilepsy is not waking up after a convulsion, they need to be taken to a health facility.",
    cite: "mhGAP 2.0, p. 64",
  },
  {
    text: "When a person with epilepsy appears to have trouble breathing during a convulsion, they need immediate medical help.",
    cite: "mhGAP 2.0, p. 64",
  },
];

/* ─── The patient and card: fictional (not a real record) ──────────────────────────────────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface EpiPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  /** The hospital number. */
  id: string;
  address: string;
  district: string;
}

export const SAMPLE_PATIENT: EpiPatient = {
  name: "Nakimuli Rebecca",
  sex: "Female",
  born: "1999-08-17",
  id: "MNRH-26-130771",
  address: "Kasangati, Nangabo",
  district: "Wakiso",
};

export const SAMPLE_FACILITY = {
  healthUnit: "Mulago National Referral Hospital",
  clinic: "Neurology clinic (MNS)",
  district: "Kampala",
};

const entry = (id: string, form: EpiForm, at: string, by: string, values: Values): Entry => ({
  id,
  form,
  savedAt: at,
  savedBy: by,
  values,
});

const NURSE = "Akello Grace";
const DOCTOR = "Dr Mugisha Allan";

/**
 * Her card since 8 Jun 2026: convulsive seizures since she was 14, after cerebral malaria; seen first at a health
 * centre in Kasangati, buying her tablets when she could, referred to Mulago's neurology clinic after a seizure at
 * the market stall where she sells tomatoes. Her mother keeps the diary. Seen monthly, then six weeks. Medicines
 * are names only: no strength or dose is shown, because none is CSO-signed. Today is 14 Dec.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  entry("r1", "reg", "09:10", NURSE, {
    regDate: "2026-06-08",
    clinicNo: "EPI 0412/26",
    phone: "0772 318 904",
    carer: "Her mother, Nansubuga Florence · 0701 552 367",
    seizureType: "Generalized: tonic-clonic (convulsive)",
    convulsive: "Convulsive",
    ageOnset: "14",
    seizuresPastYear: "30",
    aura: "A funny smell, then a feeling in the stomach",
    dxWhere: "Kasangati Health Centre IV, 2013",
    eeg: "Referred for it",
    causes: ["Brain infection"],
    familyHx: "No",
    triggers: ["Sleeping too little", "Missed medicine"],
    comorbid: ["Depression"],
    childbearing: "Yes",
    pregnancy: "Not pregnant",
    breastfeeding: "No",
    medsAtReg: "Phenobarbital",
    healer: "Went to a herbalist in 2019; takes no herbs now",
    regNotes:
      "Cerebral malaria at 13 (her mother's account). Referred after a seizure at her market stall in Kasangati: fell near the charcoal stove, no burn.",
  }),
  entry("v1", "visit", "10:20", DOCTOR, {
    visitDate: "2026-06-08",
    seizureCount: "6",
    countFrom: "Her carer's account",
    lastSeizure: "2026-06-02",
    diary:
      "About six in the last month, mostly early morning after late nights at the stall. Each a few minutes, then sleeps.",
    injury: "Bitten tongue on 2 Jun",
    sideEffects: ["Drowsiness or sedation"],
    mood: "Feels low and ashamed after seizures in public; sleeping badly",
    visitPregnancy: "Not pregnant",
    planning: "No",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "Missed many days: bought phenobarbital when she had money",
    educ: [
      "What epilepsy is, and that it is not caused by witchcraft or spirits",
      "The importance of medicine",
      "First aid at home, for carers",
    ],
    referred: "Yes",
    referredTo: "Mulago EEG unit; Butabika outreach for low mood, as written",
    nextDate: "2026-07-06",
    visitNotes:
      "Phenobarbital stopped by the doctor and carbamazepine started, as written on her prescription. Mother given a diary book.",
  }),
  entry("v2", "visit", "11:05", NURSE, {
    visitDate: "2026-07-06",
    seizureCount: "4",
    countFrom: "Her seizure diary",
    lastSeizure: "2026-06-29",
    diary: "4 seizures, 12, 19, 21 and 29 Jun. Two after nights without sleep.",
    sideEffects: ["Dizziness"],
    visitPregnancy: "Not pregnant",
    planning: "No",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "No missed doses; gets them free here",
    educ: ["Daily life: open fires, swimming alone, sleep, alcohol"],
    referred: "No",
    nextDate: "2026-08-03",
  }),
  entry("v3", "visit", "10:40", DOCTOR, {
    visitDate: "2026-08-03",
    seizureCount: "2",
    countFrom: "Her seizure diary",
    lastSeizure: "2026-07-22",
    diary: "2 seizures, 14 and 22 Jul, both at night.",
    sideEffects: ["None reported"],
    mood: "Says she is sleeping better; still worries about customers seeing a seizure",
    visitPregnancy: "Not pregnant",
    planning: "No",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "No missed doses",
    referred: "No",
    nextDate: "2026-09-07",
    visitNotes: "EEG report back from the EEG unit; letter filed in her notes.",
  }),
  entry("v4", "visit", "09:55", NURSE, {
    visitDate: "2026-09-07",
    seizureCount: "3",
    countFrom: "Her seizure diary",
    lastSeizure: "2026-08-30",
    diary: "3 seizures, 26, 28 and 30 Aug, after the pharmacy ran out and she missed four days.",
    sideEffects: ["None reported"],
    visitPregnancy: "Not pregnant",
    planning: "No",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "Missed four days in August: out of stock at the pharmacy",
    educ: ["The importance of medicine", "When to get medical help"],
    referred: "No",
    nextDate: "2026-10-05",
  }),
  entry("v5", "visit", "10:15", DOCTOR, {
    visitDate: "2026-10-05",
    seizureCount: "1",
    countFrom: "Her seizure diary",
    lastSeizure: "2026-09-18",
    diary: "1 seizure on 18 Sep, in her sleep.",
    sideEffects: ["None reported"],
    visitPregnancy: "Not pregnant",
    planning: "No",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "No missed doses; keeps two weeks spare at home",
    referred: "No",
    nextDate: "2026-11-02",
  }),
  entry("v6", "visit", "11:30", NURSE, {
    visitDate: "2026-11-02",
    seizureCount: "0",
    countFrom: "Her seizure diary",
    diary: "No seizure recorded since 18 Sep.",
    sideEffects: ["None reported"],
    visitPregnancy: "Not pregnant",
    planning: "Yes",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "No missed doses",
    referred: "Yes",
    referredTo: "Neurologist, to discuss planning a pregnancy, as written",
    nextDate: "2026-12-14",
  }),
  entry("v7", "visit", "09:35", DOCTOR, {
    visitDate: "2026-12-14",
    seizureCount: "0",
    countFrom: "Her seizure diary",
    diary: "None since 18 Sep. One morning of the funny smell in November, no seizure followed.",
    sideEffects: ["None reported"],
    mood: "Back to selling daily; no low mood reported",
    visitPregnancy: "Not pregnant",
    planning: "Yes",
    medsGiven: "Carbamazepine\nFolic acid",
    adherence: "No missed doses",
    educ: ["School and work"],
    referred: "No",
    nextDate: "2027-01-25",
    visitNotes: "Seen by the neurologist on 23 Nov; letter filed. Continue as written.",
  }),
];
