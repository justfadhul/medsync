/**
 * The ART appointment card: the card the patient carries between visits to the clinic, with the date she is next
 * expected and what for, and the facility's side of each appointment (the appointment book row and, when she does
 * not come, the follow-up). Its sources, its two forms, their sections and fields, the record's checks, the
 * read-outs over time, the agreement with the HIV care/ART card, and the same fictional patient as that card.
 * Pure data and functions; the views are in `art-appointment-card.tsx`.
 *
 * No copy of the Ministry's client hand-held appointment card was found (see SOURCES, "paperCard"). The card is
 * therefore built from what the read sources say goes on it and around it:
 *  - "dsd2020": the MoH DSD implementation guide (March 2020). The next appointment is recorded "in his/her file,
 *    in the appointment book and in his/her client hand-held card or book" (6.x FTDR, p. 46); "Give actual
 *    appointment day and date (not weeks/months)" and "Document appointment dates in the appointment book and client
 *    held cards" (7.7); the kinds of visit: refill visit, clinical review, comprehensive clinical evaluation, CCLAD
 *    pick-up (Table 16, 7.9). Read.
 *  - "mb053": HMIS 053 Patient appointment book, as printed in that guide (Figure 13), and its UgandaEMR follow-up
 *    form (aijar 053-AppointmentBook.xml): name, file number, phone, type of care, visits after enrolment,
 *    attended, follow-up method, outcome, re-scheduled date, next step. Read.
 *  - "acp007": UgandaEMR HMIS ACP 007 Missed appointment tracking form 4.1.0: service point, medication due for
 *    refill, mode of care, follow-up person, reason for missing. Read.
 *  - "h122a": the 122a encounter page: the ARV drugs' "# days" and the attending clinician. Read.
 * Wording is the sources', in sentence case. Nothing here spaces appointments, judges a visit as kept or missed, or
 * advises: the health worker sets the date and the card records it.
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

import { SAMPLE_ENTRIES as CARE_ENTRIES, ofForm as careOfForm } from "./art-care-data";
import { list, str } from "./card-model";

const EMR =
  "https://github.com/METS-Programme/openmrs-module-ugandaemr/blob/master/omod/src/main/webapp/resources/jsonforms/";
const AIJAR =
  "https://github.com/METS-Programme/openmrs-module-aijar/blob/master/omod/src/main/webapp/resources/htmlforms/";

export const SOURCES: readonly Source[] = [
  {
    id: "dsd2020",
    title:
      "Ministry of Health Uganda, Implementation Guide for Differentiated Service Delivery Models of HIV and TB Services in Uganda (March 2020)",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/Uganda_HIV_TB_DSD.pdf",
    status: "read",
    note: "Names the client hand-held card or book and what goes on it: the next appointment, recorded in the file, the appointment book and the hand-held card (FTDR, p. 46; CCLAD, p. 65); the actual day and date, not weeks or months (7.7, p. 75). The kinds of visit (refill visit, clinical review, comprehensive clinical evaluation, CCLAD pick-up: Table 16, 7.9). The card's own layout is not shown.",
  },
  {
    id: "mb053",
    title:
      "HMIS 053 Patient appointment book (DSD guide, Figure 13, p. 76) and UgandaEMR HMIS 053 Appointment book – followup, version 1.0 (053-AppointmentBook.xml)",
    url: `${AIJAR}053-AppointmentBook.xml`,
    status: "read",
    note: "The facility's book: patient name, patient file number, patient phone number, type of care (Pre-ART, ART, ANC, EID), number of visits after enrollment, patient attended, if no whether followed up, reason and notes, method of follow up, re-scheduled date. The follow-up form adds followup type, outcome and next step, with its rules (a rescheduled date is required and falls after the follow-up).",
  },
  {
    id: "acp007",
    title:
      "UgandaEMR, HMIS ACP 007 Missed appointment tracking form, version 4.1.0 (HMIS ACP 007 Missed Appointment Tracking Form.json)",
    url: `${EMR}HMIS%20ACP%20007%20Missed%20Appointment%20Tracking%20Form.json`,
    status: "read",
    note: "Missed appointment date, service point, medication due for refill, mode of care (FBIM, FBG, FTDR, CCLAD, CDDP), follow-up person, reason for missing appointment. Its quarter outcomes and cause of death are the register's, not the card's, and are not built.",
  },
  {
    id: "h122a",
    title:
      "UgandaEMR (aijar module), HMIS 122a HIV Care/ART Card – encounter page, version 1.2 (122a-HIVCare_ARTCard-EncounterPage.xml)",
    url: `${AIJAR}122a-HIVCare_ARTCard-EncounterPage.xml`,
    status: "read",
    note: "The ARV drugs' # days given at the visit, and the name of the attending clinician.",
  },
  {
    id: "moh2010",
    title:
      "Ministry of Health Uganda, HMIS Health Unit Procedure Manual (August 2010): HMIS 081 ART register, pp. 96–97",
    url: "https://www.gou.go.ug/sites/default/files/media-files/THE%20HEALTH%20MANAGEMENT%20INFORMATION%20SYSTEM_0.pdf",
    status: "read",
    note: "No appointment card in the manual. The ART register records each month whether the client kept the appointment (on the date, before it, or within 7 days after). That rule is the register's and is not applied on this card.",
  },
  {
    id: "taso",
    title:
      "TASO Uganda, standard operating procedures for CDDP and CCLAD (revision 6, 2014), on differentiatedservicedelivery.org",
    url: "https://www.differentiatedservicedelivery.org/wp-content/uploads/TASO-SOPs_CDDP_CCLAD.pdf",
    status: "read",
    note: "Read for the card: appointment lists printed and files retrieved a day before the clinic, the appointment book updated, and a next refill date or follow-up given. No hand-held card's fields.",
  },
  {
    id: "paperCard",
    title: "Ministry of Health Uganda, client hand-held appointment card (ART clinic)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Named in the DSD guide (“client hand-held card or book”, “client held cards”), not read: no copy or scan was found in the MoH, UgandaEMR or DSD material. How often the real card says HIV or ART could not be checked; this card says neither.",
  },
  {
    id: "cg2020",
    title:
      "Ministry of Health Uganda, Consolidated Guidelines for the Prevention and Treatment of HIV and AIDS in Uganda (2020)",
    url: "https://hivpreventioncoalition.unaids.org/sites/default/files/attachments/uganda_consolidated-hiv-and-aids-guidelines-2020-june-30th1.pdf",
    status: "named",
    note: "Named, not read. No appointment spacing, refill length or model eligibility from it appears on this card.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type ApptForm = "visit" | "missed";

export const FORMS: readonly (FormDef & { id: ApptForm })[] = [
  {
    id: "visit",
    title: "Appointment",
    note: "At each visit: the next appointment written on her card, with the book's row.",
    src: "dsd2020",
  },
  {
    id: "missed",
    title: "Missed appointment",
    note: "When she does not come: each follow-up, its outcome and any new date.",
    src: "mb053",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const opts = (labels: readonly string[]): Opt[] => labels.map((l) => o(l, l));
const OTHER = "Other, specify";

/** The kinds of visit the DSD guide names (Table 16; 7.9). What she is booked for, on her card. */
export const VISIT_FOR = opts([
  "Comprehensive clinical evaluation",
  "Clinical review",
  "Refill visit",
  "CCLAD pick-up",
]);

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  {
    id: "seen",
    title: "This visit",
    src: "dsd2020",
    form: "visit",
    note: "The date she came, and the date she was given for it.",
  },
  {
    id: "next",
    title: "Next appointment",
    src: "dsd2020",
    form: "visit",
    note: "Written on her card, in the book and in her file. The day and the date, not weeks or months (DSD guide, 7.7).",
  },
  {
    id: "book",
    title: "Appointment book",
    src: "mb053",
    form: "visit",
    note: "The book's row stays at the clinic. Type and mode of care are not written on her card.",
  },
  { id: "missedAppt", title: "Missed appointment", src: "acp007", form: "missed" },
  {
    id: "followUp",
    title: "Follow-up",
    src: "mb053",
    form: "missed",
    note: "One entry for each attempt. A new date is written on her card when she next comes.",
  },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

const is = (k: string, x: string) => (v: Values) => str(v, k) === x;
const has = (k: string, x: string) => (v: Values) => list(v, k).includes(x);
const RESCHEDULED = "Client visit rescheduled";
const AGAIN = "Try to followup patient again on";
const HOME = "Home visit on";

export const FIELDS: readonly FieldDef[] = [
  /* Appointment · this visit. */
  {
    key: "visitDate",
    label: "Date of this visit",
    section: "seen",
    src: "dsd2020",
    kind: "date",
    required: "record",
  },
  {
    key: "apptDate",
    label: "Appointment date",
    section: "seen",
    src: "mb053",
    kind: "date",
    future: true,
    hint: "The date she was given for this visit. Leave it blank on a new card's first visit.",
  },
  {
    key: "days",
    label: "# days",
    section: "seen",
    src: "h122a",
    kind: "number",
    unit: "days",
    hint: "The days the ARV drugs given today last, as on the 122a page.",
  },

  /* Appointment · next. */
  {
    key: "nextDate",
    label: "Next appointment date",
    section: "next",
    src: "dsd2020",
    kind: "date",
    required: "record",
    future: true,
  },
  {
    key: "nextFor",
    label: "Next visit is for",
    section: "next",
    src: "dsd2020",
    kind: "choice",
    options: VISIT_FOR,
  },
  {
    key: "givenBy",
    label: "Name of attending clinician",
    section: "next",
    src: "h122a",
    kind: "text",
    required: "record",
    hint: "Who gave the appointment and wrote it on her card.",
  },

  /* Appointment · the book's row (HMIS 053). */
  {
    key: "typeOfCare",
    label: "Type of care",
    section: "book",
    src: "mb053",
    kind: "choice",
    options: opts(["Pre-ART", "ART", "ANC", "EID"]),
    required: "source",
    sensitive: true,
  },
  {
    key: "visitsAfter",
    label: "Number of visits after enrollment",
    section: "book",
    src: "mb053",
    kind: "choice",
    options: opts(["1 - 3 visits", "4 or more visits"]),
  },
  {
    key: "mode",
    label: "Mode of care",
    section: "book",
    src: "acp007",
    kind: "choice",
    options: opts(["FBIM", "FBG", "FTDR", "CCLAD", "CDDP"]),
    sensitive: true,
  },

  /* Missed appointment (ACP 007). */
  {
    key: "missedDate",
    label: "Missed appointment date",
    section: "missedAppt",
    src: "acp007",
    kind: "date",
    required: "record",
  },
  {
    key: "servicePoint",
    label: "Service point",
    section: "missedAppt",
    src: "acp007",
    kind: "choice",
    options: opts(["ART Clinic", "TB Clinic", OTHER]),
    sensitive: true,
  },
  {
    key: "servicePointOther",
    label: "Other service point",
    section: "missedAppt",
    src: "acp007",
    kind: "text",
    show: is("servicePoint", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "refillDue",
    label: "Medication due for refill",
    section: "missedAppt",
    src: "acp007",
    kind: "multi",
    options: opts(["ART", "TB Meds/TPT", "Infant NVP/CTX", "Family Planning", "Other"]),
    sensitive: true,
  },
  {
    key: "refillDueOther",
    label: "Other medication due",
    section: "missedAppt",
    src: "acp007",
    kind: "text",
    show: has("refillDue", "Other"),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "missReason",
    label: "Reason for missing appointment",
    section: "missedAppt",
    src: "acp007",
    kind: "choice",
    options: opts([
      "No transport",
      "Forgetfulness",
      "Wrong date given",
      "Lost documents",
      "Still had medication",
      "Work related issues",
      "Traveled",
      "Other reason",
    ]),
  },
  {
    key: "missReasonOther",
    label: "Other reason",
    section: "missedAppt",
    src: "acp007",
    kind: "text",
    show: is("missReason", "Other reason"),
    showWords: "If other reason",
    specifies: true,
  },

  /* Follow-up (HMIS 053 follow-up form). */
  {
    key: "followDate",
    label: "Followup date",
    section: "followUp",
    src: "mb053",
    kind: "date",
    required: "record",
  },
  {
    key: "followType",
    label: "Followup type",
    section: "followUp",
    src: "mb053",
    kind: "multi",
    options: opts(["SMS message", "Phone call", "Home visit", OTHER]),
    required: "source",
  },
  {
    key: "followTypeOther",
    label: "Other followup type",
    section: "followUp",
    src: "mb053",
    kind: "text",
    show: has("followType", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "followBy",
    label: "Follow up person",
    section: "followUp",
    src: "acp007",
    kind: "text",
  },
  {
    key: "outcome",
    label: "Outcome",
    section: "followUp",
    src: "mb053",
    kind: "multi",
    options: opts([
      "SMS message not delivered",
      "SMS message received",
      RESCHEDULED,
      "Telephone off",
      "Telephone not answered",
      "Spoke with patient",
      "Spoke with someone else",
      OTHER,
    ]),
    required: "source",
  },
  {
    key: "outcomeOther",
    label: "Other outcome",
    section: "followUp",
    src: "mb053",
    kind: "text",
    show: has("outcome", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "newDate",
    label: "Client visit rescheduled to",
    section: "followUp",
    src: "mb053",
    kind: "date",
    future: true,
    required: "source",
    show: has("outcome", RESCHEDULED),
    showWords: "If rescheduled",
  },
  {
    key: "nextStep",
    label: "Next step",
    section: "followUp",
    src: "mb053",
    kind: "multi",
    options: opts(["Call treatment supporter", AGAIN, HOME]),
    required: "source",
  },
  {
    key: "againDate",
    label: "Followup again on",
    section: "followUp",
    src: "mb053",
    kind: "date",
    future: true,
    required: "source",
    show: has("nextStep", AGAIN),
    showWords: "If trying again",
  },
  {
    key: "homeDate",
    label: "Home visit on",
    section: "followUp",
    src: "mb053",
    kind: "date",
    future: true,
    required: "source",
    show: has("nextStep", HOME),
    showWords: "If a home visit",
  },
];

/** The fields that show or imply HIV status or treatment: hidden on screen until shown with a reason. */
export const SENSITIVE_KEYS = FIELDS.filter((f) => f.sensitive).map((f) => f.key);

export const formSections = (form: ApptForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: ApptForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`Appt field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`Appt section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length)
  throw new Error("Appt: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/**
 * Data-keeping checks beyond the required marks: dates in order, as the 053 follow-up form requires ("has to be
 * after" the follow-up). None judges whether a visit was early, on time or late.
 */
export function apptChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const after = (key: string, than: string, text: string) => {
    const a = str(v, key);
    const b = str(v, than);
    if (a && b && a <= b) out.push({ key, text, by: "record" });
  };
  after("nextDate", "visitDate", "Enter a next appointment after the date of this visit.");
  after("newDate", "followDate", "Enter a rescheduled date after the follow-up date.");
  after("againDate", "followDate", "Enter the next follow-up after this one's date.");
  after("homeDate", "followDate", "Enter a home visit after this follow-up's date.");
  const missed = str(v, "missedDate");
  const fu = str(v, "followDate");
  if (missed && fu && fu < missed)
    out.push({
      key: "followDate",
      text: "Enter a follow-up date on or after the missed appointment.",
      by: "record",
    });
  return out;
}

/* ─── Reading the card over time ───────────────────────────────────────────────────────────────────── */

/** The date an entry is about. */
export const entryDate = (e: Entry) =>
  str(e.values, "visitDate") || str(e.values, "followDate") || "";

/** A form's entries, oldest first by date (then by when saved); every entry when `form` is left out. */
export function inOrder(entries: readonly Entry[], form?: ApptForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The appointment she holds now: the latest visit's next date, unless a later follow-up rescheduled it. */
export function currentAppointment(entries: readonly Entry[]) {
  const visit = inOrder(entries, "visit").at(-1);
  const moved = inOrder(entries, "missed")
    .filter((e) => str(e.values, "newDate"))
    .at(-1);
  if (moved && (!visit || entryDate(moved) > entryDate(visit)))
    return {
      date: str(moved.values, "newDate"),
      for: "",
      setOn: entryDate(moved),
      how: "Rescheduled at a follow-up",
    };
  if (!visit) return null;
  return {
    date: str(visit.values, "nextDate"),
    for: str(visit.values, "nextFor"),
    setOn: entryDate(visit),
    how: "Given at the visit",
  };
}

/** "2027-02-22" → "Monday". The DSD guide asks for the actual day and date. */
export function weekday(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    d.getUTCDay()
  ]!;
}

/**
 * Whether each visit on this card gave the same next date as the HIV care/ART card's visit that day. Matching is by
 * date only; nothing is changed on either card. "none" when the care card has no visit that day.
 */
export type Agreement = "same" | "differs" | "none";
export function careCardAgreement(
  entries: readonly Entry[],
  care: readonly Entry[],
): { entry: Entry; careDate: string; state: Agreement }[] {
  const visits = careOfForm(care, "visit");
  return inOrder(entries, "visit").map((entry) => {
    const day = str(entry.values, "visitDate");
    const match = visits.find((c) => str(c.values, "visitDate") === day);
    const careDate = match ? str(match.values, "returnDate") : "";
    return {
      entry,
      careDate,
      state: !match ? "none" : careDate === str(entry.values, "nextDate") ? "same" : "differs",
    };
  });
}

/* ─── The patient and card: the care card's fictional patient (not a real record) ──────────────────── */

export const DEMO_TODAY = "2026-12-14";
export { CARE_ENTRIES };

/** What the appointment book holds for her beyond the care card: her own phone (HMIS 053, column 3). */
export const APPT_PATIENT_EXTRA = {
  phone: "0772 604 318",
  fileNo: "KIR-ART-04173",
  /** The card in her hand was issued on this date; earlier cards are full and kept at home. */
  issued: "2026-03-02",
};

const visit = (id: string, at: string, by: string, values: Values): Entry => ({
  id,
  savedAt: at,
  savedBy: by,
  form: "visit",
  values,
});

/**
 * Her current card, issued on 2 Mar 2026: four visits and one missed appointment with two follow-ups. Each visit's
 * next date is the return date on the care card's visit that day; the follow-up moves 31 Aug to 7 Sep, the day the
 * care card has her back.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  visit("a1", "10:20", "Mugisha Ronald", {
    visitDate: "2026-03-02",
    days: "90",
    nextDate: "2026-06-01",
    nextFor: "Refill visit",
    givenBy: "Mugisha Ronald",
    typeOfCare: "ART",
    visitsAfter: "4 or more visits",
    mode: "FTDR",
  }),
  visit("a2", "11:52", "Atim Florence", {
    visitDate: "2026-06-01",
    apptDate: "2026-06-01",
    days: "90",
    nextDate: "2026-08-31",
    nextFor: "Comprehensive clinical evaluation",
    givenBy: "Atim Florence",
    typeOfCare: "ART",
    visitsAfter: "4 or more visits",
    mode: "FTDR",
  }),
  {
    id: "m1",
    savedAt: "16:40",
    savedBy: "Nabirye Sarah",
    form: "missed",
    values: {
      missedDate: "2026-08-31",
      servicePoint: "ART Clinic",
      refillDue: ["ART"],
      followDate: "2026-09-01",
      followType: ["Phone call"],
      followBy: "Nabirye Sarah",
      outcome: ["Telephone not answered"],
      nextStep: [AGAIN],
      againDate: "2026-09-02",
    },
  },
  {
    id: "m2",
    savedAt: "09:15",
    savedBy: "Nabirye Sarah",
    form: "missed",
    values: {
      missedDate: "2026-08-31",
      servicePoint: "ART Clinic",
      refillDue: ["ART"],
      missReason: "Work related issues",
      followDate: "2026-09-02",
      followType: ["Phone call"],
      followBy: "Nabirye Sarah",
      outcome: ["Spoke with patient", RESCHEDULED],
      newDate: "2026-09-07",
      nextStep: [],
    },
  },
  visit("a3", "14:10", "Atim Florence", {
    visitDate: "2026-09-07",
    apptDate: "2026-09-07",
    days: "90",
    nextDate: "2026-11-30",
    nextFor: "Refill visit",
    givenBy: "Atim Florence",
    typeOfCare: "ART",
    visitsAfter: "4 or more visits",
    mode: "FTDR",
  }),
  visit("a4", "09:45", "Mugisha Ronald", {
    visitDate: "2026-11-30",
    apptDate: "2026-11-30",
    days: "90",
    nextDate: "2027-02-22",
    nextFor: "Comprehensive clinical evaluation",
    givenBy: "Mugisha Ronald",
    typeOfCare: "ART",
    visitsAfter: "4 or more visits",
    mode: "FTDR",
  }),
];
