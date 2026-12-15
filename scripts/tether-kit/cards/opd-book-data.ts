/**
 * The patient exercise book, or OPD book: the general book a Ugandan outpatient buys or is given and carries to
 * every visit, in which any clinician writes a dated note. One record: the book's first page once (who she is, next
 * of kin, allergies and chronic conditions as recorded) and a dated entry at every visit, in a SOAP-light shape
 * (complaint, findings, vital signs, the diagnosis as written, tests ordered and results, the treatment as written,
 * the plan, a review date, the clinician and the facility). Its sources, two forms, sections, fields, the record's
 * checks, the read-outs and one fictional patient. Pure data and functions; the views are in `opd-book-card.tsx`.
 *
 * Sources (see SOURCES): the Uganda HMIS outpatient register (HMIS 031) and monthly outpatient report (HMIS 105)
 * give the register's words (new attendance or re-attendance, referral in and out, the diagnosis as written); the
 * Uganda Clinical Guidelines 2023 give only the order of a clinical note (history, examination, investigations,
 * management). None of the three could be opened and read column by column here, and no Ministry of Health
 * guidance on the patient-held book was found: the book is a plain exercise book with no printed fields, so the
 * fields are the register's and the note's, and the layout is Tether's own. Nothing here suggests a diagnosis,
 * a medicine or a dose, judges a vital sign, or schedules a visit.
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
    id: "hmis031",
    title:
      "Ministry of Health Uganda, HMIS Form 031: Outpatient register (Health Management Information System manual, 2014 revision, as carried in UgandaEMR's HMIS 031 Outpatient Form)",
    url: "https://mets-programme.gitbook.io/ugandaemr-documentation/data_entry",
    status: "named",
    note: "Confirmed only that HMIS 031 is the outpatient register, that UgandaEMR carries it as the “HMIS 031 Outpatient Form” from the October 2014 HMIS manual, and that new and returning patients are written in the same register. Its column headings could not be opened here; the visit's attendance, referral and diagnosis fields follow the register's purpose and must be checked against the printed register.",
  },
  {
    id: "hmis105",
    title: "Ministry of Health Uganda, HMIS 105: Health unit outpatient monthly report",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Its attendance lines, OA01 new attendance and OA02 re-attendance, and its referrals and diagnoses tallied from the outpatient register, give the words of the attendance and referral answers. Not opened page by page here: the current revision's codes need checking.",
  },
  {
    id: "ucg2023",
    title:
      "Ministry of Health Uganda, Uganda Clinical Guidelines 2023: National guidelines for management of common health conditions",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/UCG-2023-Publication-Final-PDF-Version-1.pdf",
    status: "named",
    note: "Used for structure only: each condition is set out as features, investigations and management, which is the order of a visit note here. No diagnosis, test, medicine, dose, threshold or protocol is taken from it.",
  },
  {
    id: "mohBook",
    title:
      "Ministry of Health Uganda, guidance on patient-held records and the outpatient exercise book (any current revision)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Not found. The book Ugandan outpatients carry is usually a plain ruled exercise book with no printed fields; the cover page and the entry shape here are Tether's, built from the register and the note's order. A copy of national guidance, or a photo of books seen at Mulago's OPD, would settle the fields.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type OpdForm = "cover" | "visit";

export const FORMS: readonly (FormDef & { id: OpdForm })[] = [
  {
    id: "cover",
    title: "Book cover",
    note: "The book's first page: who she is, next of kin, allergies and chronic conditions as recorded. A change is a new cover entry.",
    src: "mohBook",
  },
  {
    id: "visit",
    title: "Visit entry",
    note: "At every visit, by whoever sees her: complaint, findings, vital signs, diagnosis as written, tests, treatment as written, plan, review date.",
    src: "hmis031",
  },
];

/* ─── Answers ───────────────────────────────────────────────────────────────────────────────────────── */

const opts = (labels: readonly string[]): Opt[] => labels.map((l) => ({ value: l, label: l }));

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  { id: "book", title: "The book", src: "mohBook", form: "cover" },
  { id: "kin", title: "Next of kin", src: "mohBook", form: "cover" },
  {
    id: "health",
    title: "Allergies and chronic conditions",
    src: "mohBook",
    form: "cover",
    note: "As recorded: from her, her notes or an earlier entry, in the words given. Tether checks nothing against them.",
  },
  { id: "attend", title: "Attendance", src: "hmis031", form: "visit" },
  {
    id: "subj",
    title: "Complaint",
    src: "ucg2023",
    form: "visit",
    note: "What she came with, in her words, and for how long.",
  },
  {
    id: "vitals",
    title: "Vital signs",
    src: "ucg2023",
    form: "visit",
    note: "Only what was taken. Written as measured: no colour, range or flag.",
  },
  { id: "obj", title: "Findings", src: "ucg2023", form: "visit" },
  {
    id: "tests",
    title: "Tests",
    src: "ucg2023",
    form: "visit",
    note: "Ordered at this visit, and any results back, as written.",
  },
  {
    id: "dx",
    title: "Diagnosis",
    src: "hmis031",
    form: "visit",
    note: "As the clinician wrote it. Tether does not suggest or code a diagnosis.",
  },
  {
    id: "rx",
    title: "Treatment",
    src: "ucg2023",
    form: "visit",
    note: "As written, names only on screen. Tether suggests no medicine and checks no dose.",
  },
  { id: "plan", title: "Plan and review", src: "ucg2023", form: "visit" },
  { id: "sign", title: "Clinician", src: "hmis031", form: "visit" },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

export const FIELDS: readonly FieldDef[] = [
  /* Cover · the book. */
  {
    key: "coverDate",
    label: "Date written",
    section: "book",
    src: "mohBook",
    kind: "date",
    required: "record",
  },
  {
    key: "opdNo",
    label: "OPD number",
    section: "book",
    src: "hmis031",
    kind: "text",
    required: "record",
    hint: "The number in the outpatient register. Its format is the facility's.",
  },
  { key: "phone", label: "Phone number", section: "book", src: "mohBook", kind: "text" },
  {
    key: "village",
    label: "Village or cell",
    section: "book",
    src: "hmis031",
    kind: "text",
  },

  /* Cover · next of kin. */
  { key: "kinName", label: "Name", section: "kin", src: "mohBook", kind: "text" },
  { key: "kinRel", label: "Relationship", section: "kin", src: "mohBook", kind: "text" },
  { key: "kinPhone", label: "Phone number", section: "kin", src: "mohBook", kind: "text" },

  /* Cover · allergies and chronic conditions. */
  {
    key: "allergies",
    label: "Allergies as recorded",
    section: "health",
    src: "mohBook",
    kind: "long",
    required: "record",
    hint: "What, and what happened, in the words given. Write “None known” when she knows of none.",
  },
  {
    key: "chronic",
    label: "Chronic conditions as recorded",
    section: "health",
    src: "mohBook",
    kind: "long",
    hint: "With the year or the entry they were first written in.",
  },
  {
    key: "chronicPrivate",
    label: "Private conditions",
    section: "health",
    src: "mohBook",
    kind: "long",
    sensitive: true,
    hint: "HIV, a mental health condition or another she has asked to keep private: hidden on screen until opened with a reason.",
  },

  /* Visit · attendance. */
  {
    key: "visitDate",
    label: "Date",
    section: "attend",
    src: "hmis031",
    kind: "date",
    required: "record",
  },
  {
    key: "attendance",
    label: "Attendance",
    section: "attend",
    src: "hmis105",
    kind: "choice",
    options: opts(["New attendance", "Re-attendance"]),
    hint: "New for a new illness; re-attendance for the same illness again.",
  },
  {
    key: "referredIn",
    label: "Referred in from",
    section: "attend",
    src: "hmis105",
    kind: "text",
    hint: "Leave empty when she came on her own.",
  },

  /* Visit · complaint. */
  {
    key: "complaint",
    label: "Complaint",
    section: "subj",
    src: "ucg2023",
    kind: "long",
    required: "record",
  },

  /* Visit · vital signs. */
  {
    key: "temp",
    label: "Temperature",
    section: "vitals",
    src: "ucg2023",
    kind: "number",
    decimal: true,
    unit: "°C",
  },
  { key: "pulse", label: "Pulse", section: "vitals", src: "ucg2023", kind: "number", unit: "/min" },
  {
    key: "resp",
    label: "Respiratory rate",
    section: "vitals",
    src: "ucg2023",
    kind: "number",
    unit: "/min",
  },
  {
    key: "sys",
    label: "Systolic",
    section: "vitals",
    src: "ucg2023",
    kind: "number",
    unit: "mmHg",
  },
  {
    key: "dia",
    label: "Diastolic",
    section: "vitals",
    src: "ucg2023",
    kind: "number",
    unit: "mmHg",
  },
  {
    key: "weight",
    label: "Weight",
    section: "vitals",
    src: "ucg2023",
    kind: "number",
    decimal: true,
    unit: "kg",
  },

  /* Visit · findings. */
  {
    key: "findings",
    label: "On examination",
    section: "obj",
    src: "ucg2023",
    kind: "long",
  },

  /* Visit · tests. */
  {
    key: "testsOrdered",
    label: "Tests ordered",
    section: "tests",
    src: "ucg2023",
    kind: "long",
    hint: "One a line.",
  },
  {
    key: "results",
    label: "Results back",
    section: "tests",
    src: "ucg2023",
    kind: "long",
    hint: "As written on the result, with its date if it is from an earlier visit. Results that show a private condition go in the private entry.",
  },

  /* Visit · diagnosis. */
  {
    key: "diagnosis",
    label: "Diagnosis as written",
    section: "dx",
    src: "hmis031",
    kind: "long",
    required: "record",
    hint: "A working diagnosis can carry a question mark, as written.",
  },
  {
    key: "privateEntry",
    label: "Private entry",
    section: "dx",
    src: "hmis031",
    kind: "long",
    sensitive: true,
    hint: "A diagnosis, result or referral she has asked to keep private (HIV, mental health): hidden on screen until opened with a reason, and every opening is logged.",
  },

  /* Visit · treatment. */
  {
    key: "treatment",
    label: "Treatment as written",
    section: "rx",
    src: "ucg2023",
    kind: "long",
    hint: "One a line, as the prescriber wrote it. Write “None” when nothing was given.",
  },

  /* Visit · plan. */
  { key: "plan", label: "Plan", section: "plan", src: "ucg2023", kind: "long" },
  {
    key: "referredOut",
    label: "Referred to",
    section: "plan",
    src: "hmis105",
    kind: "text",
  },
  {
    key: "reviewDate",
    label: "Review date",
    section: "plan",
    src: "ucg2023",
    kind: "date",
    future: true,
    hint: "When to come back, if a date was given.",
  },

  /* Visit · clinician. */
  {
    key: "clinician",
    label: "Clinician",
    section: "sign",
    src: "hmis031",
    kind: "text",
    required: "record",
  },
  {
    key: "cadre",
    label: "Cadre",
    section: "sign",
    src: "hmis031",
    kind: "choice",
    options: opts([
      "Medical officer",
      "Clinical officer",
      "Nurse or midwife",
      "Intern doctor",
      "Specialist",
      "Other",
    ]),
  },
  {
    key: "facility",
    label: "Facility and clinic",
    section: "sign",
    src: "hmis031",
    kind: "text",
    required: "record",
  },
];

export const formSections = (form: OpdForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: OpdForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`OPD field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`OPD section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("OPD: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/**
 * Data-keeping checks beyond the required marks: blood pressure whole and the right way round, the review after the
 * visit. None judges a reading: there is no range and no threshold here.
 */
export function opdChecks(v: Values): Problem[] {
  const out: Problem[] = [];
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
  const review = str(v, "reviewDate");
  if (review && on && review <= on)
    out.push({ key: "reviewDate", text: "Enter a review date after the visit.", by: "record" });
  return out;
}

/* ─── Reading the book over time ───────────────────────────────────────────────────────────────────── */

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export function weekday(iso: string): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    toDate(iso).getUTCDay()
  ]!;
}

/** The date an entry is about. */
export const entryDate = (e: Entry) =>
  str(e.values, "visitDate") || str(e.values, "coverDate") || "";

/** A form's entries, oldest first by date (then by when saved); every entry when `form` is left out. */
export function inOrder(entries: readonly Entry[], form?: OpdForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The cover: the latest one saved wins (a change is a new entry; the earlier stays in the book). */
export const cover = (entries: readonly Entry[]) => inOrder(entries, "cover").at(-1);

export const visits = (entries: readonly Entry[]) => inOrder(entries, "visit");

/** The page a visit is on: covers take page 1, visits follow in date order from page 2. */
export const pageOf = (entries: readonly Entry[], id: string) =>
  visits(entries).findIndex((e) => e.id === id) + 2;

/** The lines of a written list, empty lines dropped. */
export const lines = (written: string) =>
  written
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** The latest review date given, with the visit that gave it. */
export function nextReview(entries: readonly Entry[]) {
  const e = visits(entries)
    .filter((x) => str(x.values, "reviewDate"))
    .at(-1);
  return e ? { date: str(e.values, "reviewDate"), setOn: entryDate(e), by: e } : null;
}

/** "Dr Nakimuli Ruth · Medical officer". */
export const signedBy = (v: Values) =>
  [str(v, "clinician"), str(v, "cadre")].filter(Boolean).join(" · ");

/* ─── The patient and book: fictional (not a real record) ──────────────────────────────────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface OpdPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  /** The hospital number. */
  id: string;
  address: string;
  district: string;
}

export const SAMPLE_PATIENT: OpdPatient = {
  name: "Namusoke Harriet",
  sex: "Female",
  born: "1984-07-19",
  id: "MNRH-26-204517",
  address: "Kisenyi II, Central Division",
  district: "Kampala",
};

export const SAMPLE_FACILITY = {
  healthUnit: "Mulago National Referral Hospital",
  clinic: "General outpatients (OPD)",
  district: "Kampala",
};

const FAC = "Mulago NRH, general OPD";

const entry = (id: string, form: OpdForm, at: string, by: string, values: Values): Entry => ({
  id,
  form,
  savedAt: at,
  savedBy: by,
  values,
});

/**
 * Her book since 9 March 2026, seen at Mulago's general OPD by four clinicians: malaria in March; a cough in June,
 * with an HIV test that came back positive (a private entry, referred to the ISS clinic); raised blood pressure in
 * September, then hypertension in October, when she also spoke of low mood (a private entry). The cover was
 * written again in October with the new condition; the first cover stays in the book. Medicines are names only:
 * no strength or dose is shown, because none is CSO-signed. Today is 14 Dec.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  entry("c1", "cover", "08:40", "Okello Brian", {
    coverDate: "2026-03-09",
    opdNo: "OPD 26/04117",
    phone: "0756 318 204",
    village: "Kisenyi II",
    kinName: "Mukasa Robert",
    kinRel: "Brother",
    kinPhone: "0772 905 461",
    allergies: "Sulphur medicines: a rash all over in 2019, as she reports. No card or note seen.",
    chronic: "None known at opening.",
  }),
  entry("v1", "visit", "08:55", "Okello Brian", {
    visitDate: "2026-03-09",
    attendance: "New attendance",
    complaint: "Fever and headache for 3 days, joint pains, poor appetite.",
    temp: "38.4",
    pulse: "102",
    resp: "20",
    sys: "118",
    dia: "76",
    weight: "63.5",
    findings: "Warm to touch, not pale, not jaundiced. No neck stiffness. Chest clear.",
    testsOrdered: "Malaria RDT",
    results: "Malaria RDT: positive (same day).",
    diagnosis: "Uncomplicated malaria",
    treatment: "Artemether-lumefantrine\nParacetamol",
    plan: "Complete the course. Come back if not better.",
    clinician: "Okello Brian",
    cadre: "Clinical officer",
    facility: FAC,
  }),
  entry("v2", "visit", "10:20", "Dr Nakimuli Ruth", {
    visitDate: "2026-06-22",
    attendance: "New attendance",
    complaint: "Cough for 3 weeks, sweating at night, has lost weight. No blood in the sputum.",
    temp: "37.6",
    pulse: "96",
    resp: "22",
    sys: "116",
    dia: "74",
    weight: "60.1",
    findings: "Thin. Crackles over the right upper chest. No lymph nodes felt.",
    testsOrdered: "Sputum GeneXpert\nChest X-ray\nHIV test (offered and accepted)",
    diagnosis: "Chest infection, ?TB",
    treatment: "Amoxicillin",
    plan: "Bring the sputum and X-ray results.",
    reviewDate: "2026-06-29",
    clinician: "Dr Nakimuli Ruth",
    cadre: "Medical officer",
    facility: FAC,
  }),
  entry("v3", "visit", "09:45", "Dr Nakimuli Ruth", {
    visitDate: "2026-06-29",
    attendance: "Re-attendance",
    complaint: "Cough less. Still tired.",
    temp: "36.9",
    pulse: "88",
    sys: "120",
    dia: "78",
    weight: "60.4",
    findings: "Fewer crackles on the right.",
    results:
      "Sputum GeneXpert (22 Jun): MTB not detected.\nChest X-ray (22 Jun): right upper zone shadowing, as reported.",
    diagnosis: "Pneumonia, improving",
    privateEntry:
      "HIV test (22 Jun): positive, as written on the result. Told today with her sister present, at her wish. Referred to the ISS clinic, Mulago, seen there the same day.",
    treatment: "Finish the amoxicillin",
    plan: "Keep her ISS clinic appointments. Come back to the OPD for any new illness.",
    clinician: "Dr Nakimuli Ruth",
    cadre: "Medical officer",
    facility: FAC,
  }),
  entry("v4", "visit", "11:10", "Wasswa Ivan", {
    visitDate: "2026-09-14",
    attendance: "New attendance",
    complaint: "Headaches on and off for a month, dizzy when she stands quickly.",
    temp: "36.7",
    pulse: "84",
    sys: "152",
    dia: "96",
    weight: "62.8",
    findings: "Well looking. Heart sounds normal. No swelling of the legs.",
    testsOrdered: "Urinalysis\nSerum creatinine",
    diagnosis: "Raised blood pressure, for review",
    treatment: "None started",
    plan: "Check the blood pressure again at review. Less salt in food.",
    reviewDate: "2026-10-12",
    clinician: "Wasswa Ivan",
    cadre: "Clinical officer",
    facility: FAC,
  }),
  entry("c2", "cover", "10:30", "Dr Kizza Allan", {
    coverDate: "2026-10-12",
    opdNo: "OPD 26/04117",
    phone: "0756 318 204",
    village: "Kisenyi II",
    kinName: "Mukasa Robert",
    kinRel: "Brother",
    kinPhone: "0772 905 461",
    allergies: "Sulphur medicines: a rash all over in 2019, as she reports. No card or note seen.",
    chronic: "Hypertension (from 12 Oct 2026, page 6).",
    chronicPrivate: "HIV (from 29 Jun 2026, page 4); in care at the ISS clinic, Mulago.",
  }),
  entry("v5", "visit", "10:15", "Dr Kizza Allan", {
    visitDate: "2026-10-12",
    attendance: "Re-attendance",
    complaint: "For the blood pressure review. Sleeping poorly.",
    pulse: "80",
    sys: "148",
    dia: "94",
    weight: "63.0",
    findings: "Well looking. No new findings.",
    results:
      "Urinalysis (14 Sep): no protein, as written.\nSerum creatinine (14 Sep): 71 µmol/L, as written.",
    diagnosis: "Hypertension",
    privateEntry:
      "Low mood and poor sleep since June, in her words. Talked it through. Referred to the mental health clinic, Mulago, with her agreement.",
    treatment: "Amlodipine",
    plan: "Take the tablets as written. Bring this book to the review.",
    referredOut: "Medical outpatients, NCD clinic, Mulago",
    reviewDate: "2026-12-21",
    clinician: "Dr Kizza Allan",
    cadre: "Medical officer",
    facility: FAC,
  }),
];
