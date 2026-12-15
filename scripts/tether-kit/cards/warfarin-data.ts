/**
 * The anticoagulation (warfarin) card: one record kept over many INR visits, and the dose diary the patient keeps.
 * Its sources, its two forms (registration once, a visit at every INR check), their sections and fields, the
 * record's checks, the read-outs over time (INR by visit, the prescriber's target as written, the dose as written,
 * the next INR date, the diary's days), and one fictional patient. Pure data and functions; the views are in
 * `warfarin-card.tsx`.
 *
 * Warfarin is a high-alert medicine. Nothing here computes, suggests, checks or adjusts a dose: a dose is only ever
 * the words the clinician wrote, kept as typed. There is no dosing algorithm, no INR threshold and no in-range or
 * out-of-range judgement. The target range is the prescriber's, as written; Tether draws it only as a neutral band.
 *
 * Read, and what each gave (see SOURCES for the links):
 *  - "ucg2023": Uganda Clinical Guidelines 2023: 4.1.1 DVT/PE (pp. 298–300) and 4.1.5 atrial fibrillation
 *    (pp. 308–309) for the indications and that warfarin is followed by the INR; 11.1.2 bleeding disorders
 *    (pp. 574–576) for the INR as the warfarin test and its list of medicines that interfere with coagulation;
 *    1.3.10 warfarin poisoning (p. 80) for bleeding as the feature to ask about. Its doses and INR figures are not
 *    used: none is CSO-signed.
 * Named for structure only, not opened: the NHS/BSH oral anticoagulant therapy record book ("the yellow book").
 * Named for context: the 2020 evaluation of warfarin services in Uganda and South Africa (no dedicated INR clinic at
 * Mulago; INR off site at some clinics; warfarin stock-outs).
 * Not found: any Ugandan anticoagulation clinic card, a Ministry of Health warfarin record, or a UgandaEMR form.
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
      "Ministry of Health Uganda, Uganda Clinical Guidelines 2023: 4.1.1 Deep vein thrombosis/pulmonary embolism (pp. 298–300), 4.1.5 Atrial fibrillation (pp. 308–309), 11.1.2 Bleeding disorders (pp. 574–576), 1.3.10 Warfarin poisoning (p. 80)",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/UCG-2023-Publication-Final-PDF-Version-1.pdf",
    status: "read",
    note: "Warfarin started with heparin for DVT/PE and followed by the INR (pp. 299–300); in chronic atrial fibrillation, referral to assess anticoagulation with aspirin or warfarin to prevent stroke (p. 309); the INR monitors anticoagulation with warfarin, not heparin or rivaroxaban (p. 575); medicines that interfere with coagulation: cephalosporins, dipyridamole, thiazides, alcohol, chlorpromazine, sulfonamides, rifampicin, methyldopa, phenytoin, barbiturates, quinidine, isoniazid (p. 575); bleeding, internal or from mucosae, as the feature of warfarin excess (p. 80). Every dose, the starting and maintenance doses, the INR figures, the vitamin K and plasma steps are not used: none is CSO-signed.",
  },
  {
    id: "yellowBook",
    title:
      "NHS / British Society for Haematology, Oral anticoagulant therapy: patient information booklet and record book (“the yellow book”, NPSA 2007, updated 2022)",
    url: "https://b-s-h.org.uk/about-us/news/update-to-oral-anticoagulation-information-and-monitoring-booklets-the-yellow-book",
    status: "named",
    note: "Not opened: used for its structure only, as described by NHS pages that cite it. The prescriber fills the reason for treatment, the target INR, the start date and the intended duration at the start; each visit records the INR, the dose to take and the date of the next test; missed doses are noted and discussed at the next visit. Its wording, page layout and any dosing content are not copied.",
  },
  {
    id: "ugServices",
    title:
      "Semakula JR et al., A cross-sectional evaluation of five warfarin anticoagulation services in Uganda and South Africa, PLoS ONE 2020;15(1):e0227458",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6988943/",
    status: "named",
    note: "Not opened in full; read for context through its abstract and an index. No dedicated INR clinic at the Kampala sites: patients on warfarin are followed in the specialty clinic that started it; INR testing off site at some clinics, point-of-care at another; frequent warfarin stock-outs. Hence: where the INR was done, the tablet strengths as dispensed, and the clinic named as the cardiac clinic.",
  },
  {
    id: "ugCard",
    title:
      "Ugandan anticoagulation clinic card or warfarin record (Mulago, Uganda Heart Institute or MoH)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Not found: no Ugandan anticoagulation clinic card, Ministry of Health warfarin record, or UgandaEMR anticoagulation form could be found. The card and the dose diary here are Tether's own layout.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type WfForm = "reg" | "visit";

export const FORMS: readonly (FormDef & { id: WfForm })[] = [
  {
    id: "reg",
    title: "Registration",
    note: "Once, when warfarin starts or the card is opened: the indication, the target as the prescriber wrote it, the start, the duration, the tablets dispensed, what may interact.",
    src: "yellowBook",
  },
  {
    id: "visit",
    title: "INR visit",
    note: "At every INR check: the result, the dose taken as she tells it, missed doses, bleeding or bruising, the dose the clinician wrote until the next INR, and its date.",
    src: "yellowBook",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const opts = (labels: readonly string[]): Opt[] => labels.map((l) => ({ value: l, label: l }));

/** UCG 2023, 11.1.2 (p. 575): medicines that interfere with coagulation, in its words (spelling corrected). */
const UCG_INTERACTING = opts([
  "Cephalosporins",
  "Dipyridamole",
  "Thiazides",
  "Alcohol",
  "Chlorpromazine",
  "Sulfonamides",
  "Rifampicin",
  "Methyldopa",
  "Phenytoin",
  "Barbiturates",
  "Quinidine",
  "Isoniazid",
  "Others",
]);

export const BLEEDING = ["None reported", "Bruising reported", "Bleeding reported"] as const;

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

const DOSE_NOTE =
  "Tether never computes, suggests, checks or adjusts a warfarin dose. The dose is the clinician's words, kept as typed.";

export const SECTIONS: readonly SectionDef[] = [
  { id: "client", title: "Patient and clinic", src: "yellowBook", form: "reg" },
  {
    id: "indication",
    title: "Reason for treatment",
    src: "yellowBook",
    form: "reg",
    note: "As the prescriber recorded it. Tether derives nothing from it: no target, no duration.",
  },
  {
    id: "target",
    title: "Target INR range",
    src: "yellowBook",
    form: "reg",
    note: "Exactly as the prescriber wrote it. The card draws it as a plain band and never marks a result against it. A changed target is a new registration.",
  },
  {
    id: "course",
    title: "Start, duration and tablets",
    src: "yellowBook",
    form: "reg",
    note: "Tablet strengths as dispensed, so a dose written in milligrams can be matched to the tablets in her hand. Tether does no arithmetic on them.",
  },
  {
    id: "interact",
    title: "Interacting medicines and conditions",
    src: "ucg2023",
    form: "reg",
    note: "As recorded. The list is UCG 2023's medicines that interfere with coagulation (p. 575). Tether checks no interaction.",
  },
  {
    id: "inr",
    title: "INR result",
    src: "ucg2023",
    form: "visit",
    note: "The result as reported, in ink. Tether does not say whether it is in range.",
  },
  {
    id: "since",
    title: "Since the last visit",
    src: "yellowBook",
    form: "visit",
    note: "In her words: the dose she took, doses missed, bleeding or bruising, new medicines or illness.",
  },
  {
    id: "dose",
    title: "Dose until the next INR",
    src: "yellowBook",
    form: "visit",
    note: DOSE_NOTE,
  },
  { id: "next", title: "Next INR", src: "yellowBook", form: "visit" },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

const picked = (k: string, x: string) => (v: Values) => {
  const l = v[k];
  return Array.isArray(l) && l.includes(x);
};
const DOSE_HINT =
  "Copied word for word from what the clinician wrote, with the days. Tether reads nothing in it: no milligrams are added up, checked or suggested.";

export const FIELDS: readonly FieldDef[] = [
  /* Registration · patient and clinic. */
  {
    key: "regDate",
    label: "Date the card was opened",
    section: "client",
    src: "yellowBook",
    kind: "date",
    required: "record",
  },
  {
    key: "clinicNo",
    label: "Clinic number",
    section: "client",
    src: "yellowBook",
    kind: "text",
    required: "record",
    hint: "The format is the clinic's (an owner decision).",
  },
  { key: "phone", label: "Phone number", section: "client", src: "yellowBook", kind: "text" },
  {
    key: "altPhone",
    label: "Next of kin and phone",
    section: "client",
    src: "yellowBook",
    kind: "text",
  },

  /* Registration · indication. */
  {
    key: "indication",
    label: "Indication, as recorded",
    section: "indication",
    src: "yellowBook",
    kind: "long",
    required: "record",
    hint: "In the prescriber's words, e.g. from the referral or the discharge note.",
  },
  {
    key: "startedWhere",
    label: "Where warfarin was started",
    section: "indication",
    src: "ugServices",
    kind: "text",
  },

  /* Registration · target. */
  {
    key: "targetLo",
    label: "Target INR, lower figure",
    section: "target",
    src: "yellowBook",
    kind: "number",
    decimal: true,
    hint: "As written by the prescriber. Leave both blank if no target was written.",
  },
  {
    key: "targetHi",
    label: "Target INR, upper figure",
    section: "target",
    src: "yellowBook",
    kind: "number",
    decimal: true,
  },
  {
    key: "targetBy",
    label: "Target written by",
    section: "target",
    src: "yellowBook",
    kind: "text",
    hint: "The prescriber's name, so the band on the graph always says whose it is.",
  },

  /* Registration · course. */
  {
    key: "startDate",
    label: "Date warfarin started",
    section: "course",
    src: "yellowBook",
    kind: "date",
  },
  {
    key: "duration",
    label: "Planned duration, as written",
    section: "course",
    src: "yellowBook",
    kind: "text",
    hint: "In the prescriber's words (“six months”, “lifelong”). Tether computes no end date.",
  },
  {
    key: "strengths",
    label: "Tablet strength(s) dispensed",
    section: "course",
    src: "ugServices",
    kind: "long",
    hint: "One a line, as on the label. Stock-outs may change the strength; write the new one at the visit.",
  },

  /* Registration · interactions. */
  {
    key: "interacting",
    label: "Interacting medicines recorded",
    section: "interact",
    src: "ucg2023",
    kind: "multi",
    options: UCG_INTERACTING,
  },
  {
    key: "interactingOther",
    label: "Other interacting medicines or herbs",
    section: "interact",
    src: "ucg2023",
    kind: "text",
    show: picked("interacting", "Others"),
    showWords: "If others",
    specifies: true,
  },
  {
    key: "conditions",
    label: "Conditions recorded that bear on anticoagulation",
    section: "interact",
    src: "ucg2023",
    kind: "long",
    hint: "As written (pregnancy, liver disease, a past bleed). Tether draws no conclusion.",
  },
  {
    key: "regNotes",
    label: "Additional notes",
    section: "interact",
    src: "yellowBook",
    kind: "long",
  },

  /* Visit · INR. */
  {
    key: "visitDate",
    label: "Date of the INR visit",
    section: "inr",
    src: "yellowBook",
    kind: "date",
    required: "record",
  },
  {
    key: "inr",
    label: "INR result",
    section: "inr",
    src: "ucg2023",
    kind: "number",
    decimal: true,
    hint: "As reported. Leave blank if the test was not done (say why in the notes).",
  },
  {
    key: "inrWhere",
    label: "Where the INR was done",
    section: "inr",
    src: "ugServices",
    kind: "choice",
    options: opts(["Hospital laboratory", "Point-of-care device", "Outside laboratory"]),
  },

  /* Visit · since the last visit. */
  {
    key: "doseTaken",
    label: "Dose taken since the last visit, as she tells it",
    section: "since",
    src: "yellowBook",
    kind: "long",
    hint: "Her words. Tether does not compare it with the dose written last time.",
  },
  {
    key: "missed",
    label: "Missed doses, in her words",
    section: "since",
    src: "yellowBook",
    kind: "text",
  },
  {
    key: "bleeding",
    label: "Bleeding or bruising, as reported",
    section: "since",
    src: "ucg2023",
    kind: "choice",
    options: opts(BLEEDING),
  },
  {
    key: "bleedingNote",
    label: "What she reported, in her words",
    section: "since",
    src: "ucg2023",
    kind: "text",
    show: (v) => str(v, "bleeding") !== "" && str(v, "bleeding") !== "None reported",
    showWords: "If bruising or bleeding",
  },
  {
    key: "changes",
    label: "New medicines, herbs or illness since the last visit",
    section: "since",
    src: "yellowBook",
    kind: "text",
  },

  /* Visit · dose. */
  {
    key: "doseWritten",
    label: "Dose until the next INR, as written by the clinician",
    section: "dose",
    src: "yellowBook",
    kind: "long",
    required: "record",
    hint: `${DOSE_HINT} Write “Stopped, see notes” if warfarin was held.`,
  },
  {
    key: "strengthNow",
    label: "Tablet strength dispensed today, if changed",
    section: "dose",
    src: "ugServices",
    kind: "text",
  },

  /* Visit · next. */
  {
    key: "nextInr",
    label: "Date of the next INR",
    section: "next",
    src: "yellowBook",
    kind: "date",
    future: true,
  },
  {
    key: "clinician",
    label: "Clinician",
    section: "next",
    src: "yellowBook",
    kind: "text",
    required: "record",
    hint: "Who wrote the dose.",
  },
  {
    key: "visitNotes",
    label: "Additional information",
    section: "next",
    src: "yellowBook",
    kind: "long",
  },
];

export const formSections = (form: WfForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: WfForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`WF field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`WF section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("WF: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

const dec = (v: Values, k: string) => {
  const x = str(v, k).trim();
  return /^\d+(\.\d+)?$/.test(x) ? Number(x) : null;
};

/**
 * Data-keeping checks beyond the required marks: the target has both figures, the lower first; where the INR was
 * done has a result; a reported bleed says what; the next INR after this visit; the start not after the card was
 * opened. None judges an INR or a dose: there is no range and no threshold here.
 */
export function wfChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const lo = str(v, "targetLo").trim();
  const hi = str(v, "targetHi").trim();
  if (lo && !hi)
    out.push({ key: "targetHi", text: "Enter the upper figure too, or clear both.", by: "record" });
  if (hi && !lo)
    out.push({ key: "targetLo", text: "Enter the lower figure too, or clear both.", by: "record" });
  const a = dec(v, "targetLo");
  const b = dec(v, "targetHi");
  if (a !== null && b !== null && a >= b)
    out.push({
      key: "targetHi",
      text: "The upper figure must be above the lower: check the two are not swapped.",
      by: "record",
    });
  if ((lo || hi) && !str(v, "targetBy").trim())
    out.push({ key: "targetBy", text: "Say who wrote the target.", by: "record" });
  if (str(v, "inrWhere") && !str(v, "inr").trim())
    out.push({ key: "inr", text: "Enter the result, or clear where it was done.", by: "record" });
  const bl = str(v, "bleeding");
  if (bl && bl !== "None reported" && !str(v, "bleedingNote").trim())
    out.push({ key: "bleedingNote", text: "Write what she reported.", by: "record" });
  const on = str(v, "visitDate");
  const next = str(v, "nextInr");
  if (next && on && next <= on)
    out.push({ key: "nextInr", text: "Enter a next INR after this visit.", by: "record" });
  const start = str(v, "startDate");
  const reg = str(v, "regDate");
  if (start && reg && start > reg)
    out.push({
      key: "startDate",
      text: "The start cannot be after the card was opened.",
      by: "record",
    });
  return out;
}

/* ─── Dates ──────────────────────────────────────────────────────────────────────────────────────────── */

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekday = (iso: string) => DAYS[toDate(iso).getUTCDay()]!;

/* ─── Reading the card over time ───────────────────────────────────────────────────────────────────── */

export const entryDate = (e: Entry) => str(e.values, "visitDate") || str(e.values, "regDate") || "";

export function inOrder(entries: readonly Entry[], form?: WfForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The registration: the latest one saved wins (a correction or a new target is a new entry). */
export const registration = (entries: readonly Entry[]) => inOrder(entries, "reg").at(-1);
export const visits = (entries: readonly Entry[]) => inOrder(entries, "visit");

export interface InrPoint {
  id: string;
  on: string;
  value: number;
}

/** Every INR result on the card, oldest first. A visit without a result is left out. */
export function inrSeries(entries: readonly Entry[]): InrPoint[] {
  const out: InrPoint[] = [];
  for (const e of visits(entries)) {
    const value = dec(e.values, "inr");
    if (value !== null) out.push({ id: e.id, on: entryDate(e), value });
  }
  return out;
}

/** The target as the prescriber wrote it, from the latest registration: both figures, or nothing. */
export function writtenTarget(entries: readonly Entry[]) {
  const r = registration(entries);
  if (!r) return null;
  const lo = dec(r.values, "targetLo");
  const hi = dec(r.values, "targetHi");
  if (lo === null || hi === null || lo >= hi) return null;
  return {
    lo,
    hi,
    words: `${str(r.values, "targetLo")}–${str(r.values, "targetHi")}`,
    by: str(r.values, "targetBy"),
    on: entryDate(r),
  };
}

/** The dose the clinician wrote at the latest visit, word for word, with who wrote it and until when. */
export function latestDose(entries: readonly Entry[]) {
  const v = visits(entries)
    .filter((e) => str(e.values, "doseWritten").trim())
    .at(-1);
  if (!v) return null;
  return {
    id: v.id,
    on: entryDate(v),
    text: str(v.values, "doseWritten").trim(),
    by: str(v.values, "clinician") || v.savedBy,
    until: str(v.values, "nextInr"),
  };
}

/** The next INR: the latest visit that gave one. */
export function nextInr(entries: readonly Entry[]) {
  const e = visits(entries)
    .filter((x) => str(x.values, "nextInr"))
    .at(-1);
  return e ? { date: str(e.values, "nextInr"), setOn: entryDate(e) } : null;
}

/** The tablet strengths in her hand: the latest visit's change, else the registration's lines. */
export function strengthsNow(entries: readonly Entry[]): string[] {
  const changed = visits(entries)
    .filter((e) => str(e.values, "strengthNow").trim())
    .at(-1);
  if (changed) return [str(changed.values, "strengthNow").trim()];
  return str(registration(entries)?.values ?? {}, "strengths")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** The most days the diary card has boxes for: five weeks. */
export const DIARY_MAX = 35;

/**
 * The days on the dose diary: from the visit day to the day before the next INR, as calendar dates only (no dose is
 * attached to a day). Capped at five weeks; `more` says the interval runs past the card.
 */
export function diaryDays(from: string, until: string) {
  const out: string[] = [];
  if (!from) return { days: out, more: false };
  const end = until ? toDate(until).getTime() : toDate(from).getTime() + 28 * 86_400_000;
  for (let t = toDate(from).getTime(); t < end && out.length < DIARY_MAX; t += 86_400_000)
    out.push(new Date(t).toISOString().slice(0, 10));
  return { days: out, more: toDate(from).getTime() + DIARY_MAX * 86_400_000 < end };
}

/* ─── The patient and card: fictional (not a real record) ──────────────────────────────────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface WfPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  id: string;
  address: string;
  district: string;
}

export const SAMPLE_PATIENT: WfPatient = {
  name: "Atim Grace",
  sex: "Female",
  born: "1988-04-19",
  id: "MNRH-26-207315",
  address: "Kisenyi II, Kampala Central Division",
  district: "Kampala",
};

export const SAMPLE_FACILITY = {
  healthUnit: "Mulago National Referral Hospital",
  clinic: "Medical outpatients, cardiac clinic (anticoagulation follow-up)",
  district: "Kampala",
};

const entry = (id: string, form: WfForm, at: string, by: string, values: Values): Entry => ({
  id,
  form,
  savedAt: at,
  savedBy: by,
  values,
});

const NURSE = "Akello Brenda";
const DOCTOR = "Dr Okello Patrick";
/** The sample never shows a dose: dosing is not CSO-signed. A real card holds the clinician's words here. */
const AS_WRITTEN = "As written by the clinician on the clinic sheet (sample: no dose shown).";

/**
 * Her card since 2 Jun 2026: atrial fibrillation with rheumatic mitral stenosis, warfarin started on the medical
 * ward and followed in the cardiac clinic. Every figure is fictional; the target is the fictional prescriber's. No
 * dose appears anywhere in the sample, because none is CSO-signed. Today is 14 Dec.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  entry("r1", "reg", "09:10", NURSE, {
    regDate: "2026-06-02",
    clinicNo: "AC 0042/26",
    phone: "0772 318 604",
    altPhone: "Her brother, Opio Samuel · 0701 552 930",
    indication:
      "Atrial fibrillation with rheumatic mitral stenosis, as written on the ward discharge note.",
    startedWhere: "Mulago, medical ward 4B, on admission in May 2026",
    targetLo: "2.0",
    targetHi: "3.0",
    targetBy: "Dr Okello Patrick",
    startDate: "2026-05-26",
    duration: "Lifelong, as written",
    strengths: "Warfarin 5 mg tablets",
    interacting: ["Alcohol", "Others"],
    interactingOther: "Herbal mixture from Owino market, stopped on advice",
    conditions: "Rheumatic heart disease, mitral stenosis. Not pregnant; using an implant.",
    regNotes: "Lives with her brother. INR done in the hospital laboratory; results the same day.",
  }),
  entry("v1", "visit", "10:20", DOCTOR, {
    visitDate: "2026-06-09",
    inr: "1.4",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written at discharge, she says",
    missed: "None",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    nextInr: "2026-06-16",
    clinician: DOCTOR,
  }),
  entry("v2", "visit", "10:05", DOCTOR, {
    visitDate: "2026-06-16",
    inr: "1.9",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written",
    missed: "None",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    nextInr: "2026-06-30",
    clinician: DOCTOR,
  }),
  entry("v3", "visit", "09:50", NURSE, {
    visitDate: "2026-06-30",
    inr: "2.6",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written",
    missed: "None",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    nextInr: "2026-07-28",
    clinician: DOCTOR,
  }),
  entry("v4", "visit", "11:15", DOCTOR, {
    visitDate: "2026-07-28",
    inr: "3.4",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written",
    missed: "None",
    bleeding: "Bruising reported",
    bleedingNote: "A bruise on the left thigh after bumping a bench; no other bleeding",
    changes: "Took a course of co-trimoxazole from a clinic in Kisenyi for a cough",
    doseWritten: AS_WRITTEN,
    nextInr: "2026-08-11",
    clinician: DOCTOR,
  }),
  entry("v5", "visit", "10:40", DOCTOR, {
    visitDate: "2026-08-11",
    inr: "2.4",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written",
    missed: "None",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    nextInr: "2026-09-22",
    clinician: DOCTOR,
  }),
  entry("v6", "visit", "10:00", NURSE, {
    visitDate: "2026-09-22",
    inr: "1.8",
    inrWhere: "Point-of-care device",
    doseTaken: "As written, except the days away",
    missed: "Three days at a funeral in Lira; tablets left at home",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    strengthNow: "Warfarin 1 mg tablets (5 mg out of stock)",
    nextInr: "2026-10-20",
    clinician: DOCTOR,
    visitNotes: "Laboratory reagent out; point-of-care device in the clinic used.",
  }),
  entry("v7", "visit", "09:35", DOCTOR, {
    visitDate: "2026-10-20",
    inr: "2.5",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written",
    missed: "None",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    strengthNow: "Warfarin 5 mg tablets",
    nextInr: "2026-12-14",
    clinician: DOCTOR,
  }),
  entry("v8", "visit", "10:10", NURSE, {
    visitDate: "2026-12-14",
    inr: "2.7",
    inrWhere: "Hospital laboratory",
    doseTaken: "As written",
    missed: "One evening, she thinks",
    bleeding: "None reported",
    doseWritten: AS_WRITTEN,
    nextInr: "2027-01-11",
    clinician: DOCTOR,
  }),
];
