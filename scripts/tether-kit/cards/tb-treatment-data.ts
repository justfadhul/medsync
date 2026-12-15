/**
 * The TB treatment card and the patient's TB identity card: one record, two cards. The treatment card is the
 * facility's (or the treatment supporter's, under community DOT) and carries every dose by day; the identity card is
 * the patient's own and repeats a few of its fields. Its sources, its four forms, their sections and fields, the
 * record's checks, the read-outs over time (the regimen's phases, the dose calendar, sputum and weight), and one
 * fictional patient. Pure data and functions; the views are in `tb-treatment-card.tsx`.
 *
 * Read, and what each gave (see SOURCES for the links):
 *  - "emrEnrol", "emrFollow": UgandaEMR, HMIS TB 003 TB client card, enrollment page and follow-up section
 *    (version 4.1.0 in omod, 5.0.8 in api; identical fields). The field names, answers and show rules.
 *  - "who2006": WHO revised TB recording and reporting forms and registers (2006), read in its French edition:
 *    Formulaire 3, the TB treatment card, with the marks for each day (√ taken daily, X collected for several
 *    days with a line to the last day supplied, Ø did not come for drugs); Formulaire 4, the TB identity card;
 *    Annex 4, the earlier English treatment card.
 *  - "ntlp2017": Uganda NTLP manual, 3rd edition (March 2017): the TB patient treatment card is a facility
 *    recording tool; the treatment supporter records each dose swallowed on it; regimen names (2RHZE/4RH,
 *    2RHZE/10RH); adverse reactions go under its comments; outcome definitions.
 *  - "hmis096": HMIS 096 Health unit TB register (2010 HMIS manual): unit TB number "001/year", smear result
 *    codes (ND, NEG, 1-9, +, ++, +++), the treatment phases' names, and the issue of drugs as a date and a number
 *    of days.
 *  - "who2013": WHO definitions and reporting framework (2013 revision, updated December 2014 and January 2020):
 *    outcome definitions; it leaves the treatment card itself out.
 * Wording is the sources', in sentence case. Nothing here computes a dose, schedules a sputum test, judges
 * adherence or advises. Regimen names are the sources' lists, not a recommendation.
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

const EMR =
  "https://github.com/METS-Programme/openmrs-module-ugandaemr/blob/master/omod/src/main/webapp/resources/jsonforms/";

export const SOURCES: readonly Source[] = [
  {
    id: "emrEnrol",
    title:
      "UgandaEMR, DS TB: HMIS TB 003 TB Client Card Enrollment Page, version 4.1.0 (HMIS-TB-003-TBClientCard-EnrollmentPage.json; 5.0.8 in the api module has the same fields)",
    url: `${EMR}HMIS-TB-003-TBClientCard-EnrollmentPage.json`,
    status: "read",
    note: "Unit TB no. (required), date of registration, entry point, district TB number; disease classification (P-BC, P-CD, EPTB) and severity (both required); date started on first line treatment (required) and regimen (2RHZE/6EH, 2RHZE/10RH, 2RHZ/4RH); type of TB patient; risk group; TB/HIV activities (HIV status required; CPT, ART status, ART number); DOT model (required) with its start date and the treatment supporter. Its referral, transfer in, DM and BP, mental health, CD4 and viral load fields are not built: the DM answers carry blood sugar thresholds, which need the CSO.",
  },
  {
    id: "emrFollow",
    title:
      "UgandaEMR, DS TB: HMIS TB 003 TB Client Card Followup Section, version 4.1.0 (HMIS-TB-003-TBClientCard-FollowupSection.json)",
    url: `${EMR}HMIS-TB-003-TBClientCard-FollowupSection.json`,
    status: "read",
    note: "Follow up date, month of follow up (required: 1-2 weeks to month 12), DSD model, transfer out, treatment outcome and its date, DR TB and second line, PTLD, next date of appointment and remarks. It has no sputum, weight or daily dose fields; those come from the WHO card. Its contact screening and mental health sections are not built.",
  },
  {
    id: "who2006",
    title:
      "WHO, Revised TB recording and reporting forms and registers, version 2006 (WHO/HTM/TB/2006.373), read in the French edition: Formulaires et registres d’enregistrement et de notification des cas de tuberculose, version 2006",
    url: "https://www.challengetb.org/publications/tools/me/Formulaires_et_registres_2006.pdf",
    status: "read",
    note: "Formulaire 3, the TB treatment card: name, sex, age, address, health facility, treatment supporter's name and address, disease site, type of patient, the initial and continuation phases with tablets per dose, sputum by month (date, lab no., result) with weight, TB/HIV, one row of days 1 to 31 for each month, treatment outcome and contacts. Its marks: √ for daily delivery; X on the day the patient collects drugs for several days, with a line to the last day supplied; Ø when the patient does not come for drugs. Formulaire 4, the TB identity card: name, register no., address, date of registration, sex, age, treatment start, health facility, supporter, sputum and weight, disease site, type of patient, both phases, appointment dates. Annex 4: the earlier English card (“Tick appropriate box after the drugs have been administered”).",
  },
  {
    id: "ntlp2017",
    title:
      "Ministry of Health Uganda, National Tuberculosis and Leprosy Control Programme, Manual for management and control of tuberculosis and leprosy, 3rd edition (March 2017)",
    url: "https://medbox.org/index.php/dl/5e148832db60a2044c2d3f4b",
    status: "read",
    note: "Lists the TB patient treatment card among the facility recording tools (2.11.5) and in Annex 8.2, where the card itself is not printed. The treatment supporter records each dose swallowed on the card and tallies drug intake day by day (2.3.9, Annex 5); the SCHW transcribes it every two weeks in the intensive phase and monthly in the continuation phase. Facility and community DOT. Regimen names 2RHZE/4RH and 2RHZE/10RH (2.3.3). Adverse reactions under the card's comments (2.3.7). Outcome definitions (Box 2.3). It names an identity card only for leprosy; its dosing table is not used here.",
  },
  {
    id: "hmis096",
    title:
      "Ministry of Health Uganda, HMIS Health Unit Procedure Manual (August 2010): HMIS 096 Health unit TB register, pp. 255–259",
    url: "https://www.gou.go.ug/sites/default/files/media-files/THE%20HEALTH%20MANAGEMENT%20INFORMATION%20SYSTEM_0.pdf",
    status: "read",
    note: "Unit TB no. as 001/year; sputum results ND, NEG, 1-9 (exact number of AFB in 100 fields), +, ++, +++, each with its date; treatment model F (facility DOTS) or C (community DOTS) with the community volunteer; issue of anti-TB drugs as the date dispensed and the number of days, under intensive phase and continuation phase. The manual has the register, not the treatment card.",
  },
  {
    id: "who2013",
    title:
      "WHO, Definitions and reporting framework for tuberculosis, 2013 revision (updated December 2014 and January 2020), WHO/HTM/TB/2013.2",
    url: "https://www.who.int/publications/i/item/9789241505345",
    status: "read",
    note: "Outcome definitions (cured, treatment completed, treatment failed, died, lost to follow-up, not evaluated) and the patient groups. Its forms leave out patient-management tools “such as the TB treatment card”; its register names the facility where the treatment card is kept.",
  },
  {
    id: "msf",
    title:
      "MSF, Tuberculosis guideline, Appendix 23: treatment card for patients on first-line anti-TB therapy",
    url: "https://medicalguidelines.msf.org/sites/default/files/TB-Appendix%2B23.pdf",
    status: "read",
    note: "Not Ugandan. Read only to compare: the same shape as the WHO card (sputum rows by month, one row of days 1 to 31 for each month of each phase, remarks).",
  },
  {
    id: "paperCard",
    title:
      "Ministry of Health Uganda, NTLP TB patient treatment card and TB identity card (paper, current revision)",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Named in the NTLP manual (Annex 8.2), not read: no copy or scan of the current Ugandan paper card or of a Ugandan TB identity card was found. The identity card here follows WHO Formulaire 4.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type TbForm = "start" | "doses" | "followup" | "outcome";

export const FORMS: readonly (FormDef & { id: TbForm })[] = [
  {
    id: "start",
    title: "Registration",
    note: "Once, when treatment starts: the card's front, with the sputum and weight before treatment.",
    src: "emrEnrol",
  },
  {
    id: "doses",
    title: "Doses",
    note: "Each time drugs are given or the supporter's tallies are brought in: the marks on the day rows.",
    src: "who2006",
  },
  {
    id: "followup",
    title: "Follow-up",
    note: "At each follow-up: the month, the phase, sputum and weight, the next appointment.",
    src: "emrFollow",
  },
  {
    id: "outcome",
    title: "Outcome",
    note: "When treatment ends or the patient leaves: the outcome and its date, a transfer out.",
    src: "emrFollow",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const opts = (labels: readonly string[]): Opt[] => labels.map((l) => o(l, l));
const OTHER = "Other specify";

/** UgandaEMR's three regimens, and the NTLP manual's 2RHZE/4RH (2.3.3). Names only. */
export const REGIMENS = opts(["2RHZE/4RH", "2RHZE/6EH", "2RHZE/10RH", "2RHZ/4RH"]);

/** The marks of WHO Formulaire 3. The value is the key the calendar reads. */
export const MARKS = [
  o("observed", "√ Dose taken, observed"),
  o("supply", "X Drugs collected for several days"),
  o("absent", "Ø Did not come for drugs"),
] as const;

/** HMIS 096's smear codes. "1-9" asks for the exact count. */
export const SMEAR = [
  o("NEG", "NEG"),
  o("1-9", "1-9 (exact count)"),
  o("+", "+"),
  o("++", "++"),
  o("+++", "+++"),
  o("ND", "ND (not done)"),
];

/** The sputum rows of the WHO district register (Annex 5). */
export const SPUTUM_MONTHS = opts(["2 or 3 months", "5 months", "End of treatment"]);

export const PHASES = opts(["Intensive phase", "Continuation phase"]);
export const SUPPORTER = opts(["Family Member", "Community Volunteer", "Health Worker"]);

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  { id: "client", title: "Client information", src: "emrEnrol", form: "start" },
  {
    id: "disease",
    title: "Disease classification and patient type",
    src: "emrEnrol",
    form: "start",
  },
  {
    id: "regimen",
    title: "Treatment",
    src: "emrEnrol",
    form: "start",
    note: "Regimen names are the sources' lists, not a recommendation. Tablets per dose are written by the prescriber; Tether suggests no dose, and dosing is not CSO-signed.",
  },
  {
    id: "baseline",
    title: "Before treatment",
    src: "who2006",
    form: "start",
    note: "Month 0 on the WHO card: the diagnostic sputum and the weight. Smear codes from HMIS 096.",
  },
  {
    id: "dot",
    title: "DOT model",
    src: "emrEnrol",
    form: "start",
    note: "The supporter's address is on the WHO card; UgandaEMR asks the name and type.",
  },
  { id: "tbhiv", title: "TB/HIV activities", src: "emrEnrol", form: "start" },
  { id: "risk", title: "Risk group", src: "emrEnrol", form: "start" },
  {
    id: "dose",
    title: "Dose marks",
    src: "who2006",
    form: "doses",
    note: "The WHO card's marks. Daily: √. Drugs for several days: X on the day collected, and the line runs to the last day supplied. Ø when the patient does not come. Days observed in a row may be entered as one range.",
  },
  { id: "visit", title: "Visit information", src: "emrFollow", form: "followup" },
  {
    id: "monitor",
    title: "Sputum and weight",
    src: "who2006",
    form: "followup",
    note: "Sputum rows from the WHO register; codes from HMIS 096. Tether does not say when a sputum is due.",
  },
  {
    id: "next",
    title: "Comments",
    src: "emrFollow",
    form: "followup",
    note: "Adverse reactions go in the remarks (NTLP manual, 2.3.7).",
  },
  {
    id: "result",
    title: "Treatment outcome information",
    src: "emrFollow",
    form: "outcome",
    note: "The outcomes' definitions are WHO's (2013) and the NTLP manual's (Box 2.3); the clinician assigns one.",
  },
  { id: "transfer", title: "Transfer out information", src: "emrFollow", form: "outcome" },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

const is = (k: string, x: string) => (v: Values) => str(v, k) === x;
const has = (k: string, x: string) => (v: Values) => list(v, k).includes(x);
const filled = (k: string) => (v: Values) => str(v, k).trim() !== "";
const HIV_POS = ["KPos", "NPos"];
const hivPos = (v: Values) => HIV_POS.includes(str(v, "hivStatus"));
const CDOT = "cDOT";

export const FIELDS: readonly FieldDef[] = [
  /* Registration · client information. */
  {
    key: "tbNo",
    label: "Unit TB No.",
    section: "client",
    src: "emrEnrol",
    kind: "text",
    required: "source",
    hint: "As in the unit TB register: 001/year, numbered from the first case of each year (HMIS 096).",
  },
  {
    key: "regDate",
    label: "Date of registration",
    section: "client",
    src: "emrEnrol",
    kind: "date",
    required: "record",
  },
  {
    key: "districtTbNo",
    label: "District TB Number",
    section: "client",
    src: "emrEnrol",
    kind: "text",
    hint: "Given by the district TB focal person; leave blank until then.",
  },
  {
    key: "entryPoint",
    label: "Entry point",
    section: "client",
    src: "emrEnrol",
    kind: "choice",
    options: opts([
      "OPD",
      "ART Clinic",
      "TB Clinic",
      "Postnatal Clinic",
      "Mother Baby Care Point",
      "Family Planning Clinic",
      "STI Clinic",
      "Cancer Unit",
      "In patient ward",
      "Community/Outreach",
      "PMTCT",
      "YCC-Young child clinic",
      OTHER,
    ]),
  },
  {
    key: "entryPointOther",
    label: "Other care entry point",
    section: "client",
    src: "emrEnrol",
    kind: "text",
    show: is("entryPoint", OTHER),
    showWords: "If other",
    specifies: true,
  },

  /* Registration · disease classification and patient type. */
  {
    key: "diseaseClass",
    label: "Disease classification",
    section: "disease",
    src: "emrEnrol",
    kind: "choice",
    required: "source",
    options: [
      o("P-BC", "P-BC · Pulmonary bacteriologically confirmed TB"),
      o("P-CD", "P-CD · Pulmonary clinically diagnosed TB"),
      o("EPTB", "EPTB · Extra pulmonary TB"),
    ],
  },
  {
    key: "epSite",
    label: "Extrapulmonary site",
    section: "disease",
    src: "who2006",
    kind: "text",
    required: "source",
    show: is("diseaseClass", "EPTB"),
    showWords: "If EPTB",
    hint: "The WHO card asks to specify it (“Extrapulmonaire, préciser”).",
  },
  {
    key: "severity",
    label: "Severity",
    section: "disease",
    src: "emrEnrol",
    kind: "choice",
    required: "source",
    options: opts(["Severe", "Non Severe"]),
  },
  {
    key: "patientType",
    label: "Type of TB patient",
    section: "disease",
    src: "emrEnrol",
    kind: "choice",
    options: [
      o("N", "N · New case"),
      o("R", "R · Relapse"),
      o("TF", "TF · Treatment after failure"),
      o("TL", "TL · Treatment after lost to follow-up"),
      o("THU", "THU · Treatment history unknown"),
    ],
  },

  /* Registration · treatment. */
  {
    key: "startDate",
    label: "Date started on first line treatment",
    section: "regimen",
    src: "emrEnrol",
    kind: "date",
    required: "source",
  },
  {
    key: "regimen",
    label: "Regimen",
    section: "regimen",
    src: "emrEnrol",
    kind: "choice",
    options: REGIMENS,
    show: filled("startDate"),
    showWords: "Once a start date is entered",
    hint: "2RHZE/4RH from the NTLP manual (2017); the other three as UgandaEMR lists them.",
  },
  {
    key: "tablets",
    label: "Tablets per dose",
    section: "regimen",
    src: "who2006",
    kind: "text",
    show: filled("regimen"),
    showWords: "Once a regimen is chosen",
    hint: "As the prescriber writes it. Dosing is not CSO-signed: Tether never suggests a number.",
  },

  /* Registration · before treatment (month 0). */
  {
    key: "baseWeight",
    label: "Weight",
    section: "baseline",
    src: "who2006",
    kind: "number",
    decimal: true,
    unit: "kg",
  },
  {
    key: "baseSputumDate",
    label: "Sputum examined on",
    section: "baseline",
    src: "hmis096",
    kind: "date",
  },
  {
    key: "baseLabNo",
    label: "Lab. No.",
    section: "baseline",
    src: "who2006",
    kind: "text",
    show: filled("baseSputumDate"),
    showWords: "If a sputum was examined",
  },
  {
    key: "baseSmear",
    label: "Smear result",
    section: "baseline",
    src: "hmis096",
    kind: "choice",
    options: SMEAR,
    required: "record",
    show: filled("baseSputumDate"),
    showWords: "If a sputum was examined",
  },
  {
    key: "baseCount",
    label: "AFB in 100 fields",
    section: "baseline",
    src: "hmis096",
    kind: "number",
    required: "record",
    show: is("baseSmear", "1-9"),
    showWords: "If 1-9",
    hint: "The exact number, 1 to 9.",
  },

  /* Registration · DOT. */
  {
    key: "dotModel",
    label: "DOT model",
    section: "dot",
    src: "emrEnrol",
    kind: "choice",
    required: "source",
    options: [
      o("fDOT", "Health facility-based DOTS (fDOT)"),
      o(CDOT, "Community based DOTS (cDOT)"),
      o("vDOT", "Digital-Video (vDOT)"),
      o("pDOT", "Digital-Pill box (pDOT)"),
      o(OTHER, OTHER),
    ],
  },
  {
    key: "dotModelOther",
    label: "Other DOT model/method",
    section: "dot",
    src: "emrEnrol",
    kind: "text",
    show: is("dotModel", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "dotStart",
    label: "DOT start date",
    section: "dot",
    src: "emrEnrol",
    kind: "date",
    future: true,
    show: filled("dotModel"),
    showWords: "Once a model is chosen",
  },
  {
    key: "supporterName",
    label: "Treatment supporter name",
    section: "dot",
    src: "emrEnrol",
    kind: "text",
    show: is("dotModel", CDOT),
    showWords: "If cDOT",
  },
  {
    key: "supporterType",
    label: "Treatment supporter type",
    section: "dot",
    src: "emrEnrol",
    kind: "choice",
    options: SUPPORTER,
    required: "source",
    show: (v) => is("dotModel", CDOT)(v) && filled("supporterName")(v),
    showWords: "If a supporter is named",
  },
  {
    key: "supporterAddress",
    label: "Treatment supporter's address",
    section: "dot",
    src: "who2006",
    kind: "text",
    show: (v) => is("dotModel", CDOT)(v) && filled("supporterName")(v),
    showWords: "If a supporter is named",
  },

  /* Registration · TB/HIV (sensitive). */
  {
    key: "hivStatus",
    label: "HIV status",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "choice",
    required: "source",
    sensitive: true,
    options: [
      o("KPos", "KPos · Known HIV positive at TB diagnosis"),
      o("Neg", "Neg · Negative"),
      o("NPos", "NPos · Newly tested HIV positive at TB diagnosis"),
      o("Unk", "Unk · Unknown"),
    ],
  },
  {
    key: "hivTestDate",
    label: "HIV test date",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "date",
    sensitive: true,
    show: (v) => filled("hivStatus")(v) && !is("hivStatus", "Unk")(v),
    showWords: "Unless unknown",
  },
  {
    key: "cpt",
    label: "CPT/Dapsone",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "choice",
    sensitive: true,
    options: opts(["Yes", "No"]),
    show: hivPos,
    showWords: "If KPos or NPos",
  },
  {
    key: "cptStart",
    label: "CPT start date",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "date",
    sensitive: true,
    show: (v) => hivPos(v) && is("cpt", "Yes")(v),
    showWords: "If CPT yes",
  },
  {
    key: "artStatus",
    label: "ART status",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "choice",
    sensitive: true,
    options: opts(["Initiated on ART", "Continuing on ART"]),
    show: hivPos,
    showWords: "If KPos or NPos",
  },
  {
    key: "artStart",
    label: "ART start date",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "date",
    sensitive: true,
    show: (v) => hivPos(v) && filled("artStatus")(v),
    showWords: "If on ART",
  },
  {
    key: "artNo",
    label: "ART number",
    section: "tbhiv",
    src: "emrEnrol",
    kind: "text",
    sensitive: true,
    required: "source",
    show: (v) => hivPos(v) && filled("artStatus")(v),
    showWords: "If on ART",
  },

  /* Registration · risk group. */
  {
    key: "riskGroup",
    label: "Risk group/comorbidities",
    section: "risk",
    src: "emrEnrol",
    kind: "multi",
    options: opts([
      "Health Worker",
      "TB Contact",
      "Prisoner",
      "Fisher Folks",
      "Diabetic Patient",
      "Refugee",
      "Uniformed Personnel",
      "Miner",
      "Smoker",
      "Mental Disorder",
      "Slum Dwellers",
      "Under nourished",
      "Alcohol and drug abuse",
      "Other settings",
    ]),
  },
  {
    key: "riskOther",
    label: "Other risk group",
    section: "risk",
    src: "emrEnrol",
    kind: "text",
    show: has("riskGroup", "Other settings"),
    showWords: "If other settings",
    specifies: true,
  },

  /* Doses. */
  {
    key: "doseDate",
    label: "Date",
    section: "dose",
    src: "who2006",
    kind: "date",
    required: "record",
    hint: "The day of the mark; for days observed in a row, the first of them.",
  },
  {
    key: "mark",
    label: "Mark",
    section: "dose",
    src: "who2006",
    kind: "choice",
    required: "record",
    options: MARKS,
  },
  {
    key: "doseTo",
    label: "Last day observed",
    section: "dose",
    src: "who2006",
    kind: "date",
    show: is("mark", "observed"),
    showWords: "If √",
    hint: "Leave blank for one day. The supporter's tallies, brought in, may cover two or four weeks.",
  },
  {
    key: "observedBy",
    label: "Observed by",
    section: "dose",
    src: "emrEnrol",
    kind: "choice",
    required: "record",
    options: SUPPORTER,
    show: is("mark", "observed"),
    showWords: "If √",
  },
  {
    key: "days",
    label: "Number of days dispensed",
    section: "dose",
    src: "hmis096",
    kind: "number",
    unit: "days",
    required: "record",
    show: is("mark", "supply"),
    showWords: "If X",
    hint: "Counted from the day collected; the line on the card runs to the last of them.",
  },
  {
    key: "doseNote",
    label: "Remarks",
    section: "dose",
    src: "ntlp2017",
    kind: "text",
  },

  /* Follow-up · visit. */
  {
    key: "fuDate",
    label: "Follow up date",
    section: "visit",
    src: "emrFollow",
    kind: "date",
    required: "record",
  },
  {
    key: "fuMonth",
    label: "Month of follow up",
    section: "visit",
    src: "emrFollow",
    kind: "choice",
    required: "source",
    options: opts([
      "1-2 Weeks",
      "3-4 Weeks",
      "5-6 Weeks",
      "7-8 Weeks",
      "Month 3",
      "Month 4",
      "Month 5",
      "Month 6",
      "Month 7",
      "Month 8",
      "Month 9",
      "Month 10",
      "Month 11",
      "Month 12",
    ]),
  },
  {
    key: "phase",
    label: "Treatment phase",
    section: "visit",
    src: "hmis096",
    kind: "choice",
    options: PHASES,
    hint: "The phase from this visit on. The day the continuation phase is first chosen starts it on the card.",
  },
  {
    key: "dsdModel",
    label: "DSD model",
    section: "visit",
    src: "emrFollow",
    kind: "choice",
    options: [
      o("GMH", "GMH · Group models managed by HCW"),
      o("GMC", "GMC · Group models managed by client"),
      o("IMF", "IMF · Individual models based at facilities"),
      o("IMC", "IMC · Individual model based in community"),
    ],
  },

  /* Follow-up · sputum and weight. */
  {
    key: "weight",
    label: "Weight",
    section: "monitor",
    src: "who2006",
    kind: "number",
    decimal: true,
    unit: "kg",
  },
  {
    key: "sputumMonth",
    label: "Sputum examination",
    section: "monitor",
    src: "who2006",
    kind: "choice",
    options: SPUTUM_MONTHS,
  },
  {
    key: "sputumDate",
    label: "Sputum examined on",
    section: "monitor",
    src: "hmis096",
    kind: "date",
    required: "record",
    show: filled("sputumMonth"),
    showWords: "If a sputum row",
  },
  {
    key: "labNo",
    label: "Lab. No.",
    section: "monitor",
    src: "who2006",
    kind: "text",
    show: filled("sputumMonth"),
    showWords: "If a sputum row",
  },
  {
    key: "smear",
    label: "Smear result",
    section: "monitor",
    src: "hmis096",
    kind: "choice",
    options: SMEAR,
    required: "record",
    show: filled("sputumMonth"),
    showWords: "If a sputum row",
  },
  {
    key: "smearCount",
    label: "AFB in 100 fields",
    section: "monitor",
    src: "hmis096",
    kind: "number",
    required: "record",
    show: (v) => filled("sputumMonth")(v) && is("smear", "1-9")(v),
    showWords: "If 1-9",
    hint: "The exact number, 1 to 9.",
  },

  /* Follow-up · comments. */
  {
    key: "nextDate",
    label: "Next date of appointment",
    section: "next",
    src: "emrFollow",
    kind: "date",
    future: true,
  },
  {
    key: "remarks",
    label: "Remarks",
    section: "next",
    src: "emrFollow",
    kind: "long",
  },

  /* Outcome. */
  {
    key: "outcomeDate",
    label: "Treatment outcome date",
    section: "result",
    src: "emrFollow",
    kind: "date",
    required: "record",
  },
  {
    key: "outcome",
    label: "Treatment outcome",
    section: "result",
    src: "emrFollow",
    kind: "choice",
    required: "record",
    options: opts([
      "Cured",
      "Completed Treatment",
      "Failed",
      "Died",
      "Lost to follow up",
      "Not evaluated",
    ]),
  },
  {
    key: "drTb",
    label: "Diagnosed with DR TB",
    section: "result",
    src: "emrFollow",
    kind: "choice",
    options: opts(["Yes", "No"]),
  },
  {
    key: "drTbDate",
    label: "DR TB confirmed date",
    section: "result",
    src: "emrFollow",
    kind: "date",
    show: is("drTb", "Yes"),
    showWords: "If yes",
  },
  {
    key: "secondLine",
    label: "Transferred to 2nd line treatment",
    section: "result",
    src: "emrFollow",
    kind: "choice",
    options: opts(["Yes", "No"]),
  },
  {
    key: "secondLineDate",
    label: "Date transferred to 2nd line",
    section: "result",
    src: "emrFollow",
    kind: "date",
    show: is("secondLine", "Yes"),
    showWords: "If yes",
  },
  {
    key: "ptld",
    label: "Diagnosed with PTLD (post TB lung disease)",
    section: "result",
    src: "emrFollow",
    kind: "choice",
    options: opts(["Yes", "No"]),
  },
  {
    key: "ptldDate",
    label: "Date diagnosed with PTLD",
    section: "result",
    src: "emrFollow",
    kind: "date",
    show: is("ptld", "Yes"),
    showWords: "If yes",
  },
  {
    key: "transferDate",
    label: "Transfer out date",
    section: "transfer",
    src: "emrFollow",
    kind: "date",
  },
  {
    key: "transferHf",
    label: "Transfer health facility",
    section: "transfer",
    src: "emrFollow",
    kind: "text",
    required: "record",
    show: filled("transferDate"),
    showWords: "If transferred",
  },
  {
    key: "transferDistrict",
    label: "Transfer district",
    section: "transfer",
    src: "emrFollow",
    kind: "text",
    show: filled("transferDate"),
    showWords: "If transferred",
  },
  {
    key: "transferContact",
    label: "Health facility contact",
    section: "transfer",
    src: "emrFollow",
    kind: "text",
    show: filled("transferDate"),
    showWords: "If transferred",
  },
];

/** The fields that show or imply HIV status: hidden on screen until shown with a reason. */
export const SENSITIVE_KEYS = FIELDS.filter((f) => f.sensitive).map((f) => f.key);

export const formSections = (form: TbForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: TbForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};
export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`TB field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`TB section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("TB: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/** Data-keeping checks beyond the required marks: dates in order, counts in their range. None is clinical. */
export function tbChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const order = (key: string, than: string, text: string, strict = false) => {
    const a = str(v, key);
    const b = str(v, than);
    if (a && b && (strict ? a <= b : a < b)) out.push({ key, text, by: "record" });
  };
  order("startDate", "regDate", "Enter a start date on or after the date of registration.");
  order("doseTo", "doseDate", "Enter a last day on or after the first.");
  order("nextDate", "fuDate", "Enter a next appointment after the follow-up date.", true);
  order("drTbDate", "regDate", "Enter a date on or after registration.");
  for (const k of ["baseCount", "smearCount"]) {
    const x = str(v, k);
    if (/^\d+$/.test(x) && (Number(x) < 1 || Number(x) > 9))
      out.push({ key: k, text: "Enter a number from 1 to 9, as the code says.", by: "record" });
  }
  const days = str(v, "days");
  if (/^\d+$/.test(days) && Number(days) < 1)
    out.push({ key: "days", text: "Enter 1 day or more.", by: "record" });
  if (str(v, "sputumDate") && str(v, "fuDate") && str(v, "sputumDate") > str(v, "fuDate"))
    out.push({
      key: "sputumDate",
      text: "Enter a sputum date on or before the follow-up date.",
      by: "record",
    });
  return out;
}

/* ─── Dates ──────────────────────────────────────────────────────────────────────────────────────────── */

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
};
/** The same day n months on; a day the month lacks falls to its last day. */
export const addMonths = (iso: string, n: number) => {
  const d = toDate(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return toIso(d);
};
export const daysBetween = (a: string, b: string) =>
  Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
export function weekday(iso: string): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    toDate(iso).getUTCDay()
  ]!;
}

/* ─── Reading the card over time ───────────────────────────────────────────────────────────────────── */

/** The date an entry is about. */
export const entryDate = (e: Entry) =>
  str(e.values, "regDate") ||
  str(e.values, "doseDate") ||
  str(e.values, "fuDate") ||
  str(e.values, "outcomeDate") ||
  "";

/** A form's entries, oldest first by date (then by when saved); every entry when `form` is left out. */
export function inOrder(entries: readonly Entry[], form?: TbForm): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !form || e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);
}

/** The registration: the latest one saved wins (a correction is a new entry). */
export const registration = (entries: readonly Entry[]) => inOrder(entries, "start").at(-1);

/**
 * A regimen's phases, read from its name as the NTLP manual explains it (2.3.2): "2RHZE/4RH" is two months of RHZE,
 * then four months of RH. Only the name is read; nothing is added.
 */
export function regimenPhases(name: string) {
  const [a, b, ...rest] = name.split("/").map((p) => /^(\d+)([A-Z]+)$/.exec(p.trim()));
  if (!a || !b || rest.length) return null;
  return {
    intensive: { months: Number(a[1]), drugs: a[2]! },
    continuation: { months: Number(b[1]), drugs: b[2]! },
  };
}

/** The phases on the calendar: when each began and when it is planned to end, by the regimen's name. */
export function phasePlan(entries: readonly Entry[]) {
  const r = registration(entries);
  const start = r ? str(r.values, "startDate") : "";
  if (!start) return null;
  const rx = regimenPhases(str(r!.values, "regimen"));
  const cont = inOrder(entries, "followup").find(
    (e) => str(e.values, "phase") === "Continuation phase",
  );
  const contFrom = cont ? str(cont.values, "fuDate") : "";
  const plannedSwitch = rx ? addMonths(start, rx.intensive.months) : "";
  const contStart = contFrom || plannedSwitch;
  const plannedEnd =
    rx && contStart ? addDays(addMonths(contStart, rx.continuation.months), -1) : "";
  const out = registrationOutcome(entries);
  return {
    start,
    regimen: str(r!.values, "regimen"),
    rx,
    /** The day the continuation phase began on the card, or "" while still intensive. */
    contFrom,
    plannedSwitch,
    plannedEnd,
    end: out ? str(out.values, "outcomeDate") : "",
  };
}
export type PhasePlan = NonNullable<ReturnType<typeof phasePlan>>;

const registrationOutcome = (entries: readonly Entry[]) => inOrder(entries, "outcome").at(-1);
export const outcomeOf = registrationOutcome;

/** Which phase a day falls in, by the plan; "" before the start or after the end. */
export function phaseOn(p: PhasePlan, iso: string): "intensive" | "continuation" | "" {
  if (iso < p.start) return "";
  const last = p.end || p.plannedEnd;
  if (last && iso > last) return "";
  const switchDay = p.contFrom || p.plannedSwitch;
  if (switchDay && iso >= switchDay) return "continuation";
  return "intensive";
}

/** One day on the card: the marks it carries. Shape, never colour, tells them apart. */
export interface DayMark {
  /** √: the dose was taken under observation. */
  observed?: string;
  /** X: drugs collected for several days. */
  collected?: number;
  /** Within a supply's line: the drugs were at home that day. */
  supplied?: boolean;
  /** First and last day of a supply line, for drawing it. */
  lineStart?: boolean;
  lineEnd?: boolean;
  /** Ø: did not come for drugs. */
  absent?: boolean;
  note?: string;
}

/** Every day's marks from the dose entries, by date. */
export function doseDays(entries: readonly Entry[]): Map<string, DayMark> {
  const m = new Map<string, DayMark>();
  const at = (iso: string) => {
    const x = m.get(iso) ?? {};
    m.set(iso, x);
    return x;
  };
  for (const e of inOrder(entries, "doses")) {
    const v = e.values;
    const from = str(v, "doseDate");
    if (!from) continue;
    const mark = str(v, "mark");
    if (mark === "supply") {
      const n = Number(str(v, "days")) || 1;
      for (let i = 0; i < n; i++) {
        const d = at(addDays(from, i));
        d.supplied = true;
        if (i === 0) d.lineStart = true;
        if (i === n - 1) d.lineEnd = true;
      }
      at(from).collected = n;
    } else if (mark === "observed") {
      const to = str(v, "doseTo") || from;
      for (let d = from; d <= to; d = addDays(d, 1)) at(d).observed = str(v, "observedBy");
    } else if (mark === "absent") at(from).absent = true;
    if (str(v, "doseNote")) at(from).note = str(v, "doseNote");
  }
  /* Where one supply line ends and the next begins the same day, the line simply runs on. */
  for (const [iso, d] of m) {
    if (d.lineEnd && m.get(addDays(iso, 1))?.supplied) d.lineEnd = false;
    if (d.lineStart && m.get(addDays(iso, -1))?.supplied) d.lineStart = false;
  }
  return m;
}

/** What a day says, in words: the one thing the calendar draws for it. */
export type DayState = "observed" | "home" | "absent" | "collected" | "none";
export const dayState = (d: DayMark | undefined): DayState =>
  !d
    ? "none"
    : d.absent
      ? "absent"
      : d.observed
        ? "observed"
        : d.collected
          ? "collected"
          : d.supplied
            ? "home"
            : "none";

/**
 * Counts of the days on treatment up to and including `today`, by phase: observed (√), taken from the supply at
 * home with no observation recorded, did not come (Ø), and no mark. A count, never a judgement of adherence.
 */
export function doseCounts(entries: readonly Entry[], today: string) {
  const p = phasePlan(entries);
  const days = doseDays(entries);
  const zero = () => ({ observed: 0, home: 0, absent: 0, none: 0, days: 0 });
  const out = { intensive: zero(), continuation: zero(), all: zero() };
  if (!p) return out;
  const last = [today, p.end || p.plannedEnd].filter(Boolean).sort()[0]!;
  for (let d = p.start; d <= last; d = addDays(d, 1)) {
    const ph = phaseOn(p, d);
    if (!ph) continue;
    const s = dayState(days.get(d));
    const k = s === "collected" ? "home" : s;
    for (const bucket of [out[ph], out.all]) {
      bucket[k] += 1;
      bucket.days += 1;
    }
  }
  return out;
}

/** The sputum results on the card, oldest first: month 0 from the registration, then each follow-up's. */
export function sputumRows(entries: readonly Entry[]) {
  const r = registration(entries);
  const rows: { month: string; date: string; labNo: string; smear: string; count: string }[] = [];
  if (r && str(r.values, "baseSputumDate"))
    rows.push({
      month: "Before treatment",
      date: str(r.values, "baseSputumDate"),
      labNo: str(r.values, "baseLabNo"),
      smear: str(r.values, "baseSmear"),
      count: str(r.values, "baseCount"),
    });
  for (const e of inOrder(entries, "followup"))
    if (str(e.values, "sputumMonth"))
      rows.push({
        month: str(e.values, "sputumMonth"),
        date: str(e.values, "sputumDate"),
        labNo: str(e.values, "labNo"),
        smear: str(e.values, "smear"),
        count: str(e.values, "smearCount"),
      });
  return rows;
}

/** "1-9" with its count reads as the count ("4 AFB/100 fields"); every other code as written. */
export const smearWords = (smear: string, count: string) =>
  smear === "1-9" ? (count ? `${count} AFB/100 fields` : "1-9") : smear;

/** Every weight on the card, oldest first. */
export function weights(entries: readonly Entry[]) {
  const out: { on: string; kg: string }[] = [];
  const r = registration(entries);
  if (r && str(r.values, "baseWeight"))
    out.push({
      on: str(r.values, "baseSputumDate") || str(r.values, "regDate"),
      kg: str(r.values, "baseWeight"),
    });
  for (const e of inOrder(entries, "followup"))
    if (str(e.values, "weight"))
      out.push({ on: str(e.values, "fuDate"), kg: str(e.values, "weight") });
  return out;
}

/** The next appointment: the latest follow-up that gave one. */
export function nextAppointment(entries: readonly Entry[]) {
  const e = inOrder(entries, "followup")
    .filter((x) => str(x.values, "nextDate"))
    .at(-1);
  return e ? { date: str(e.values, "nextDate"), setOn: str(e.values, "fuDate") } : null;
}

/** Every appointment given on the card, oldest first: the identity card's list of dates. */
export const appointments = (entries: readonly Entry[]) =>
  inOrder(entries, "followup")
    .filter((x) => str(x.values, "nextDate"))
    .map((x) => ({ date: str(x.values, "nextDate"), setOn: str(x.values, "fuDate") }));

/** The month of treatment a day falls in: month 1 from the start date. Arithmetic on dates, nothing more. */
export function treatmentMonth(start: string, iso: string) {
  let n = 0;
  while (n < 60 && addMonths(start, n + 1) <= iso) n++;
  return n + 1;
}

/** The months a calendar draws: from the start's month to the later of today's and the planned end's. */
export function calendarMonths(p: PhasePlan, today: string): string[] {
  const last = [p.end || p.plannedEnd, today].filter(Boolean).sort().at(-1)!;
  const out: string[] = [];
  let m = `${p.start.slice(0, 7)}-01`;
  while (m <= last) {
    out.push(m.slice(0, 7));
    m = addMonths(m, 1);
  }
  return out;
}

/* ─── The patient and card: fictional (not a real record) ──────────────────────────────────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface TbPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  /** The hospital number. */
  id: string;
  phone: string;
  address: {
    village: string;
    parish: string;
    subCounty: string;
    county: string;
    district: string;
    nearestUnit: string;
  };
}

export const SAMPLE_PATIENT: TbPatient = {
  name: "Ssemanda Joseph",
  sex: "Male",
  born: "1991-04-23",
  id: "MNRH-26-118422",
  phone: "0701 482 915",
  address: {
    village: "Kisenyi II",
    parish: "Kisenyi",
    subCounty: "Kampala Central Division",
    county: "Kampala Central",
    district: "Kampala",
    nearestUnit: "Kisenyi HC IV",
  },
};

export const SAMPLE_FACILITY = {
  healthUnit: "Mulago National Referral Hospital",
  clinic: "Chest and TB clinic",
};

const entry = (id: string, form: TbForm, at: string, by: string, values: Values): Entry => ({
  id,
  form,
  savedAt: at,
  savedBy: by,
  values,
});

const NURSE = "Nalubega Prossy";
const DOCTOR = "Dr Okello Patrick";
const SCHW = "Kizito Ivan";
const SISTER = "Nakato Rebecca";

const seen = (id: string, from: string, to: string, by: string, note?: string) =>
  entry(id, "doses", "16:05", SCHW, {
    doseDate: from,
    mark: "observed",
    doseTo: to === from ? "" : to,
    observedBy: by,
    ...(note ? { doseNote: note } : {}),
  });
const supply = (id: string, on: string, days: number, at: string, by = NURSE) =>
  entry(id, "doses", at, by, { doseDate: on, mark: "supply", days: String(days) });
const clinic = (id: string, on: string, at: string) =>
  entry(id, "doses", at, NURSE, { doseDate: on, mark: "observed", observedBy: "Health Worker" });

/**
 * His card since 7 Sep 2026: new, pulmonary, bacteriologically confirmed, on 2RHZE/4RH under community DOT with his
 * sister as supporter. The first dose was swallowed at the clinic and a week's drugs given; then two-week supplies
 * in the intensive phase and four-week supplies in the continuation phase (NTLP manual, 2.3.9). The supporter's
 * tallies are brought in at each collection. He did not come on 12 Oct (no transport) and came the next day. The
 * month-2 sputum was negative and the continuation phase began on 9 Nov. Today is 14 Dec: the tallies since 7 Dec
 * are still at home, so those days show the supply's line only.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  entry("r1", "start", "11:40", NURSE, {
    tbNo: "0841/2026",
    regDate: "2026-09-07",
    districtTbNo: "1966/2026",
    entryPoint: "OPD",
    diseaseClass: "P-BC",
    severity: "Non Severe",
    patientType: "N",
    startDate: "2026-09-07",
    regimen: "2RHZE/4RH",
    tablets: "",
    baseWeight: "51.5",
    baseSputumDate: "2026-09-04",
    baseLabNo: "TB 3041/26",
    baseSmear: "++",
    dotModel: CDOT,
    dotStart: "2026-09-07",
    supporterName: SISTER,
    supporterType: "Family Member",
    supporterAddress: "Kisenyi II, Kisenyi parish: his sister, same compound",
    hivStatus: "Neg",
    hivTestDate: "2026-09-04",
    riskGroup: ["Smoker"],
  }),
  clinic("d01", "2026-09-07", "11:52"),
  supply("d02", "2026-09-07", 7, "11:55"),
  clinic("d03", "2026-09-14", "10:12"),
  supply("d04", "2026-09-14", 14, "10:20"),
  seen("d05", "2026-09-15", "2026-09-18", "Family Member"),
  seen("d06", "2026-09-21", "2026-09-27", "Family Member", "Supporter away for a burial 19–20 Sep"),
  supply("d07", "2026-09-28", 14, "09:48"),
  seen("d08", "2026-09-29", "2026-10-11", "Family Member"),
  entry("d09", "doses", "17:10", NURSE, {
    doseDate: "2026-10-12",
    mark: "absent",
    doseNote: "No transport; came the next day",
  }),
  supply("d10", "2026-10-13", 14, "10:31"),
  seen("d11", "2026-10-14", "2026-10-26", "Family Member"),
  supply("d12", "2026-10-27", 13, "09:05"),
  seen("d13", "2026-10-28", "2026-11-08", "Family Member"),
  entry("f1", "followup", "10:40", DOCTOR, {
    fuDate: "2026-11-09",
    fuMonth: "7-8 Weeks",
    phase: "Continuation phase",
    dsdModel: "IMC",
    weight: "54",
    sputumMonth: "2 or 3 months",
    sputumDate: "2026-11-06",
    labNo: "TB 4187/26",
    smear: "NEG",
    nextDate: "2026-12-07",
    remarks: "Joint pains in week 6, eased. Continues with his sister as supporter.",
  }),
  clinic("d14", "2026-11-09", "10:52"),
  supply("d15", "2026-11-09", 28, "10:55"),
  seen("d16", "2026-11-10", "2026-11-20", "Family Member"),
  seen("d17", "2026-11-23", "2026-11-30", "Family Member"),
  seen("d18", "2026-12-02", "2026-12-06", "Family Member"),
  entry("f2", "followup", "11:20", DOCTOR, {
    fuDate: "2026-12-07",
    fuMonth: "Month 3",
    phase: "Continuation phase",
    dsdModel: "IMC",
    weight: "55.5",
    nextDate: "2027-01-04",
    remarks: "No complaints. Tallies for 21–22 Nov and 1 Dec left blank: supporter at work.",
  }),
  clinic("d19", "2026-12-07", "11:30"),
  supply("d20", "2026-12-07", 28, "11:34"),
];
