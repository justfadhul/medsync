/**
 * The HIV care/ART card: its sources, its four forms (the summary page once, a visit each time, a regimen change and
 * a treatment interruption when they happen), their sections and fields, the record's checks, the longitudinal
 * read-outs (regimen lines, viral load results, appointments) and a fictional patient seven years on ART.
 * Pure data and functions; the views are in `art-care-card.tsx`.
 *
 * Where the fields come from (see SOURCES):
 *  - "acpSum", "acpVisit", "acpRc", "acpTi": the 2019 revision as UgandaEMR digitises it, "HMIS ACP HIV 003: HIV
 *    care ART card" (summary 4.1.1, clinical assessment 4.1.1, regimen change 4.1.0, interruptions 4.1.0). Read.
 *  - "h122a": the earlier UgandaEMR encounter page, "HMIS 122a HIV Care ART Card" (1.2), whose columns follow the
 *    paper card's visit row: weight and height, functional status, CPT/Dapsone and INH, ARV drugs with pill counts,
 *    investigations with the viral load, DSDM model and the attending clinician. The 2019 clinical assessment page
 *    no longer carries these, so they are taken from here. Read.
 *  - "moh2010": the 2010 HMIS manual's pre-ART and ART registers (HMIS 080, 081), filled "from the health facility
 *    held HIV care/ART card". The card itself is not printed in the manual. Read: the functional status codes.
 * Wording is the sources', in sentence case. Regimen names are copied exactly as each source lists them; none is a
 * recommendation. No threshold is applied anywhere: the card records the viral load, it does not judge it.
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
const AIJAR =
  "https://github.com/METS-Programme/openmrs-module-aijar/blob/master/omod/src/main/webapp/resources/htmlforms/";

export const SOURCES: readonly Source[] = [
  {
    id: "acpSum",
    title:
      "UgandaEMR, HMIS ACP HIV 003: HIV care ART card – summary form, version 4.1.1 (003-HMIS_ACP_ARTCard-SummaryPage.json)",
    url: `${EMR}003-HMIS_ACP_ARTCard-SummaryPage%20.json`,
    status: "read",
    note: "Care entry (client clinic #, enrolment into HIV care, registration at this site, the verification HIV test, in school, care entry point, directions to residence), treatment supporter, ART care (ART start, 1st line initial regimen, weight, WHO clinical stage, CD4), eMTCT status and prior ARV/ART with start dates and months. Copied with its required marks and show rules.",
  },
  {
    id: "acpVisit",
    title:
      "UgandaEMR, HMIS 003 HIV care ART card – clinical assessment, version 4.1.1 (HMIS-HIV-003-HivCareArtCard-ClinicalAssessmentPage.json)",
    url: `${EMR}HMIS-HIV-003-HivCareArtCard-ClinicalAssessmentPage.json`,
    status: "read",
    note: "The 2019 visit page: represented, pregnancy/eMTCT status, TB status and TPT status, WHO clinical stage, ARV adherence and why poor or fair, return date and reasons for the next appointment, clinical notes. Its NCD, mental health, nutrition, cervical cancer, vaccination and side-effect sections are not built here (see the open decisions).",
  },
  {
    id: "acpRc",
    title:
      "UgandaEMR, ART regimen change (switch and substitution), version 4.1.0 (003-HMIS_ACP_ARTCard_RegimenChange.json)",
    url: `${EMR}003-HMIS_ACP_ARTCard_RegimenChange.json`,
    status: "read",
    note: "Date, current regimen and line, switch or substitution, new regimen and line, the reason, clinical notes. Regimen and reason lists copied as listed.",
  },
  {
    id: "acpTi",
    title:
      "UgandaEMR, treatment interruptions and outcomes, version 4.1.0 (003-HMIS_ACP_ARTCard_Treatment_outcome-SummaryPage.json)",
    url: `${EMR}003-HMIS_ACP_ARTCard_Treatment_outcome-SummaryPage%20.json`,
    status: "read",
    note: "ART, TPT, fluconazole or TB drugs; stopped or lost to follow-up; stop date, why, and the date if restarted or re-activated.",
  },
  {
    id: "h122a",
    title:
      "UgandaEMR (aijar module), HMIS 122a HIV Care/ART Card – encounter page, version 1.2, and summary page (122a-HIVCare_ARTCard-EncounterPage.xml, …-SummaryPage.xml)",
    url: `${AIJAR}122a-HIVCare_ARTCard-EncounterPage.xml`,
    status: "read",
    note: "The visit row as the paper card draws it: date and next appointment, Wt / Ht / MUAC, functional status, WHO clinical stage, CPT/Dapsone and INH (# pills, days), ARV drugs (adherence, regimen, pill balance, # pills, days), investigations (CD4, date viral load taken, viral load result, copies/ml), stable and DSDM model, name of attending clinician. Its summary page gives ART patient no., drug allergies and transfer in. An earlier revision than 2019; used where the 2019 forms are silent.",
  },
  {
    id: "moh2010",
    title:
      "Ministry of Health Uganda, HMIS Health Unit Procedure Manual (August 2010): HMIS 080 Pre-ART register and HMIS 081 ART register, pp. 87–97",
    url: "https://www.gou.go.ug/sites/default/files/media-files/THE%20HEALTH%20MANAGEMENT%20INFORMATION%20SYSTEM_0.pdf",
    status: "read",
    note: "Both registers are filled “from the health facility held HIV care/ART card”, so the card stays in the clinic. Gives the functional status codes (W working, A ambulatory, B bedridden) and the register's reason and follow-up codes. The card itself is not an annex of the manual.",
  },
  {
    id: "acpPss",
    title:
      "UgandaEMR, HMIS ACP 003: HIV care ART card – health education and psychosocial support page, version 4.1.0",
    url: `${EMR}HMIS-ACP-003-HivCareArtCard-HealthEducationAndPsychosocialSupportPage.json`,
    status: "read",
    note: "Section names read (assess, advise, agree, assist, arrange; PSS notes) to know the card's extent. Not built yet.",
  },
  {
    id: "paper2019",
    title: "Ministry of Health Uganda, HIV care/ART card (HMIS ACP 003), 2019 paper revision",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Named, not read: no copy of the 2019 paper card was found. The printed card here is Tether's layout of the fields above.",
  },
  {
    id: "cg2020",
    title:
      "Ministry of Health Uganda, Consolidated Guidelines for the Prevention and Treatment of HIV and AIDS in Uganda (2020)",
    url: "https://hivpreventioncoalition.unaids.org/sites/default/files/attachments/uganda_consolidated-hiv-and-aids-guidelines-2020-june-30th1.pdf",
    status: "named",
    note: "Named, not read (refused with 403 for the HTS card). No regimen choice, viral load threshold, monitoring schedule or appointment spacing from it appears on this card.",
  },
];

/* ─── Forms ─────────────────────────────────────────────────────────────────────────────────────────── */

export type ArtForm = "summary" | "visit" | "regimen" | "interruption";

export const FORMS: readonly (FormDef & { id: ArtForm })[] = [
  {
    id: "summary",
    title: "Summary page",
    note: "Filled at enrolment. A correction is a new summary; the latest one is read, the earlier ones are kept.",
    src: "acpSum",
  },
  {
    id: "visit",
    title: "Visit",
    note: "One row of the card for each visit to the clinic, over the years.",
    src: "acpVisit",
  },
  {
    id: "regimen",
    title: "Regimen change",
    note: "Each switch or substitution, when it happens.",
    src: "acpRc",
  },
  {
    id: "interruption",
    title: "Treatment interruption",
    note: "Each stop or loss to follow-up, and the restart.",
    src: "acpTi",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const opts = (labels: readonly string[]): Opt[] => labels.map((l) => o(l, l));
const YES_NO = [o("yes", "Yes"), o("no", "No")] as const;
const OTHER = "Other, specify";

/** ACP 003 summary: 1st line initial regimen, as listed. */
const INITIAL_REGIMEN = opts([
  "ABC-3TC-EFV",
  "ABC-3TC-LPV/r",
  "ABC-3TC-NVP",
  "ABC/3TC/DTG",
  "AZT-3TC-EFV",
  "AZT-3TC-NVP",
  "AZT/3TC/DTG",
  "D4T-3TC-EFV",
  "D4T-3TC-NVP",
  "TDF-3TC-EFV",
  "TDF-3TC-NVP",
  "TDF-FTC-EFV",
  "TDF-FTC-NVP",
  "TDF/3TC/DTG",
  OTHER,
]);

/** HMIS 122a encounter page: the ARV regimen dispensed at the visit, as listed. */
const VISIT_REGIMEN = opts([
  "d4T-3TC-NVP",
  "d4T-3TC-EFV",
  "AZT-3TC-NVP",
  "AZT-3TC-EFV",
  "AZT-3TC-DTG",
  "TDF-3TC-NVP",
  "TDF-3TC-EFV",
  "TDF-3TC-DTG",
  "TDF-FTC-NVP",
  "TDF-FTC-EFV",
  "ABC-ddI(250)-LPV/r",
  "ABC-ddI(400)-LPV/r",
  "TDF-3TC-LPV/r",
  "TDF-FTC-LPV/r",
  "ZDV-ddI(250)-LPV/r",
  "ZDV-ddI(400)-LPV/r",
  "AZT-3TC-LPV/r",
  "ABC-ddI-LPV/r",
  "ABC-ddI-NFV",
  "ABC-ddI-SQV/r",
  "ZDV-ddI-LPV/r",
  "AZT-ABC-LPV/r",
  "ABC-ddI-ATV/r",
  "AZT-3TC-ATV/r",
  "ABC-3TC-NVP",
  "ABC-3TC-EFV",
  "ABC-3TC-DTG",
  "ABC-3TC-ATV/r",
  "ABC-3TC-LPV/r",
  "TDF-3TC-ATV/r",
  "Other",
]);

/** ACP 003 regimen change: current and new regimen, as listed (the new list adds "other first/second line"). */
const RC_REGIMEN = [
  "ABC-3TC-ATV/r",
  "ABC-3TC-EFV",
  "ABC-3TC-LPV/r",
  "ABC-3TC-NVP",
  "ABC-DDI-ATV/r",
  "ABC-DDI-LPV/R",
  "ABC-DDI-NFV",
  "ABC-DDI-SQV/R",
  "ABC-DDI(250)-LPV/R",
  "ABC-DDI(250)-SQV/R",
  "ABC-DDI(400)-LPV/R",
  "ABC-DDI(400)-SQV/R",
  "ABC/3TC/DTG",
  "AZT-3TC-ATV/r",
  "AZT-3TC-EFV",
  "AZT-3TC-LPV/r",
  "AZT-3TC-NVP",
  "AZT-ABC-LPV/r",
  "AZT-DDI-LPV/r",
  "AZT-DDI(250)-LPV/r",
  "AZT-DDI(400)-LPV/r",
  "AZT/3TC/DTG",
  "D4T-3TC-EFV",
  "D4T-3TC-NVP",
  "D4T(30)-3TC-EFV",
  "D4T(30)-3TC-NVP",
  "D4T(40)-3TC-EFV",
  "D4T(40)-3TC-NVP",
  "TDF-3TC-ATV/r",
  "TDF-3TC-EFV",
  "TDF-3TC-LPV/r",
  "TDF-3TC-NVP",
  "TDF-DDI-LPV/R",
  "TDF-DDI-SQV/R",
  "TDF-DDI(250)-LPV/R",
  "TDF-DDI(250)-SQV/R",
  "TDF-DDI(400)-LPV/R",
  "TDF-DDI(400)-SQV/R",
  "TDF-FTC-EFV",
  "TDF-FTC-LPV/r",
  "TDF-FTC-NVP",
  "TDF/3TC/DTG",
] as const;

const LINE = opts(["First line ARV regimen", "Second line ARV regimen", "Third line ARV regimen"]);

/** ACP 003 regimen change: the same list for a switch and for a substitution. */
const RC_REASON = opts([
  "Availability of new drug",
  "Clinical treatment failure",
  "Drug stock-out",
  "Excluded HIV infection in infant",
  "Illness or hospitalization",
  "Immunologic failure",
  "Newly diagnosed TB",
  "Patient decision",
  "Patient lacked sufficient financial resources",
  "Planned treatment interruption",
  "Poor adherence",
  "Pregnant",
  "Risk of pregnancy",
  "Toxicity or side effects",
  "Virologic failure",
]);

const PRIOR = [
  o("pep", "PEP"),
  o("prep", "PrEP"),
  o("hepb", "Hep-B"),
  o("pmtct", "PMTCT"),
  o("art", "ART (not transfer in)"),
] as const;

/* ─── Sections ──────────────────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  { id: "entry", title: "Care entry", src: "acpSum", form: "summary" },
  { id: "supporter", title: "Treatment supporter information", src: "acpSum", form: "summary" },
  {
    id: "artCare",
    title: "ART care",
    src: "acpSum",
    form: "summary",
    note: "Status at the start of ART. Functional status is the 2010 ART register's code.",
  },
  { id: "emtct", title: "eMTCT status", src: "acpSum", form: "summary" },
  { id: "prior", title: "Prior ARV/ART", src: "acpSum", form: "summary" },
  {
    id: "transfer",
    title: "Transfer in, allergies",
    src: "h122a",
    form: "summary",
    note: "From the 122a summary page: the 2019 summary form does not carry them.",
  },

  { id: "visit", title: "Visit", src: "h122a", form: "visit" },
  { id: "exam", title: "Wt / Ht, stage", src: "h122a", form: "visit" },
  { id: "preg", title: "Pregnancy/eMTCT status", src: "acpVisit", form: "visit" },
  { id: "tb", title: "TB treatment/assessment", src: "acpVisit", form: "visit" },
  {
    id: "arv",
    title: "ARV drugs",
    src: "h122a",
    form: "visit",
    note: "The regimen dispensed at this visit, with the pill count. Adherence words are the 122a page's.",
  },
  { id: "prophylaxis", title: "CPT/Dapsone, INH", src: "h122a", form: "visit" },
  {
    id: "lab",
    title: "Investigations",
    src: "h122a",
    form: "visit",
    note: "The result as the laboratory gives it. Nothing here judges it.",
  },
  { id: "return", title: "Return visit details", src: "acpVisit", form: "visit" },

  { id: "change", title: "Switch and substitution information", src: "acpRc", form: "regimen" },
  { id: "stop", title: "ART/TPT/fluconazole/TB interruptions", src: "acpTi", form: "interruption" },
];

/* ─── Fields ──────────────────────────────────────────────────────────────────────────────────────── */

const is = (k: string, x: string) => (v: Values) => str(v, k) === x;
const has = (k: string, x: string) => (v: Values) => list(v, k).includes(x);
/** The patient's sex and age at the entry are kept as values (not fields) for the source's show rules. */
const female = (v: Values) => str(v, "sex") === "F";

const prior = (p: (typeof PRIOR)[number]): FieldDef[] => [
  {
    key: `prior_${p.value}_start`,
    label: `${p.label} start date`,
    section: "prior",
    src: "acpSum",
    kind: "date",
    show: has("priorKinds", p.value),
    showWords: `If ${p.label}`,
    sensitive: true,
  },
  {
    key: `prior_${p.value}_months`,
    label: `${p.label} duration`,
    section: "prior",
    src: "acpSum",
    kind: "number",
    unit: "months",
    show: has("priorKinds", p.value),
    showWords: `If ${p.label}`,
    sensitive: true,
  },
];

export const FIELDS: readonly FieldDef[] = [
  /* Summary · care entry (ACP 003 summary; ART patient no. from 122a). */
  {
    key: "clinicNo",
    label: "Client clinic #",
    section: "entry",
    src: "acpSum",
    kind: "text",
    required: "source",
  },
  {
    key: "artNo",
    label: "ART patient no.",
    section: "entry",
    src: "h122a",
    kind: "text",
    sensitive: true,
  },
  {
    key: "enrolDate",
    label: "Enrollment into HIV care",
    section: "entry",
    src: "acpSum",
    kind: "date",
    required: "record",
    hint: "Needed to keep the record.",
    sensitive: true,
  },
  {
    key: "siteDate",
    label: "Date of registration at this site",
    section: "entry",
    src: "acpSum",
    kind: "date",
  },
  {
    key: "hivTestDate",
    label: "Date verification HIV test",
    section: "entry",
    src: "acpSum",
    kind: "date",
    sensitive: true,
  },
  {
    key: "testType",
    label: "Test type",
    section: "entry",
    src: "acpSum",
    kind: "choice",
    options: [o("ab", "Ab"), o("pcr", "PCR")],
    sensitive: true,
  },
  {
    key: "testWhere",
    label: "Where",
    section: "entry",
    src: "acpSum",
    kind: "text",
    sensitive: true,
  },
  {
    key: "inSchool",
    label: "In school",
    section: "entry",
    src: "acpSum",
    kind: "choice",
    options: YES_NO,
    show: (v) => {
      const a = Number(str(v, "age"));
      return str(v, "age") !== "" && a >= 5 && a <= 19;
    },
    showWords: "If aged 5 to 19",
  },
  {
    key: "entryPoint",
    label: "Care entry point",
    section: "entry",
    src: "acpSum",
    kind: "choice",
    options: opts([
      "eMTCT",
      "Outreach",
      "TB",
      "Outpatient",
      "YCC",
      "STI",
      "SMC",
      "Inpatient",
      "KP clinic",
      OTHER,
    ]),
  },
  {
    key: "entryPointOther",
    label: "Other care entry point",
    section: "entry",
    src: "acpSum",
    kind: "text",
    required: "source",
    show: is("entryPoint", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "directions",
    label: "Directions to residence",
    section: "entry",
    src: "acpSum",
    kind: "long",
  },

  /* Summary · treatment supporter. */
  {
    key: "supporter",
    label: "Treatment supporter name/medicine pick-up if ill",
    section: "supporter",
    src: "acpSum",
    kind: "text",
  },
  {
    key: "supporterRelation",
    label: "Relationship to index client",
    section: "supporter",
    src: "acpSum",
    kind: "choice",
    options: opts(["Cousin", "Child", "Partner/spouse", "Grandchild", "Partner", "Friend", OTHER]),
  },
  {
    key: "supporterRelationOther",
    label: "Other relationship to index client",
    section: "supporter",
    src: "acpSum",
    kind: "text",
    show: is("supporterRelation", OTHER),
    showWords: "If other",
    specifies: true,
  },
  { key: "supporterPhone", label: "Telephone", section: "supporter", src: "acpSum", kind: "text" },
  {
    key: "supporterPhoneWhose",
    label: "Whose",
    section: "supporter",
    src: "acpSum",
    kind: "text",
    show: (v) => !!str(v, "supporterPhone").trim(),
    showWords: "If a telephone is given",
  },

  /* Summary · ART care. */
  {
    key: "artStart",
    label: "At ART start",
    section: "artCare",
    src: "acpSum",
    kind: "date",
    required: "source",
    hint: "The date ART was first started, here or elsewhere.",
    sensitive: true,
  },
  {
    key: "initialRegimen",
    label: "1st line initial regimen",
    section: "artCare",
    src: "acpSum",
    kind: "choice",
    options: INITIAL_REGIMEN,
    sensitive: true,
  },
  {
    key: "initialRegimenOther",
    label: "Other 1st line initial regimen",
    section: "artCare",
    src: "acpSum",
    kind: "text",
    show: is("initialRegimen", OTHER),
    showWords: "If other",
    specifies: true,
    sensitive: true,
  },
  {
    key: "baseWeight",
    label: "Weight",
    section: "artCare",
    src: "acpSum",
    kind: "number",
    decimal: true,
    unit: "kg",
  },
  {
    key: "baseStage",
    label: "WHO clinical stage",
    section: "artCare",
    src: "acpSum",
    kind: "choice",
    options: opts([
      "WHO clinical stage 1",
      "WHO clinical stage 2",
      "WHO clinical stage 3",
      "WHO clinical stage 4",
    ]),
    sensitive: true,
  },
  {
    key: "baseCd4",
    label: "CD4",
    section: "artCare",
    src: "acpSum",
    kind: "number",
    hint: "As the laboratory reports it; the source gives no unit.",
    sensitive: true,
  },
  {
    key: "baseFunctional",
    label: "Functional status",
    section: "artCare",
    src: "moh2010",
    kind: "choice",
    options: [o("W", "W – working"), o("A", "A – ambulatory"), o("B", "B – bedridden")],
  },

  /* Summary · eMTCT status (shown for a woman). */
  {
    key: "basePregnant",
    label: "Pregnant",
    section: "emtct",
    src: "acpSum",
    kind: "choice",
    options: YES_NO,
    show: female,
    showWords: "If female",
  },
  {
    key: "baseLactating",
    label: "Lactating",
    section: "emtct",
    src: "acpSum",
    kind: "choice",
    options: YES_NO,
    show: female,
    showWords: "If female",
  },

  /* Summary · prior ARV/ART. */
  {
    key: "priorArt",
    label: "Prior ARV/ART",
    section: "prior",
    src: "acpSum",
    kind: "choice",
    options: YES_NO,
    sensitive: true,
  },
  {
    key: "priorKinds",
    label: "Which",
    section: "prior",
    src: "acpSum",
    kind: "multi",
    options: PRIOR,
    show: is("priorArt", "yes"),
    showWords: "If yes (PMTCT for a woman only)",
    sensitive: true,
  },
  ...PRIOR.flatMap(prior),

  /* Summary · transfer in and allergies (122a summary page). */
  {
    key: "transferDate",
    label: "Date transferred",
    section: "transfer",
    src: "h122a",
    kind: "date",
    sensitive: true,
  },
  {
    key: "transferFrom",
    label: "Transferred from",
    section: "transfer",
    src: "h122a",
    kind: "text",
    show: (v) => !!str(v, "transferDate"),
    showWords: "If transferred in",
    sensitive: true,
  },
  {
    key: "allergies",
    label: "Drug allergies",
    section: "transfer",
    src: "h122a",
    kind: "long",
    hint: "As the patient or the record gives them, one per line. Leave empty if none is known.",
  },

  /* Visit · the row's head (122a), represented (ACP 003). */
  {
    key: "visitDate",
    label: "Date",
    section: "visit",
    src: "h122a",
    kind: "date",
    required: "record",
    hint: "Needed to keep the record.",
  },
  {
    key: "scheduled",
    label: "Scheduled?",
    section: "visit",
    src: "h122a",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "represented",
    label: "Is client represented",
    section: "visit",
    src: "acpVisit",
    kind: "choice",
    options: YES_NO,
    required: "source",
  },

  /* Visit · measures and stage. */
  {
    key: "weight",
    label: "Weight",
    section: "exam",
    src: "h122a",
    kind: "number",
    decimal: true,
    unit: "kg",
  },
  {
    key: "height",
    label: "Height",
    section: "exam",
    src: "h122a",
    kind: "number",
    decimal: true,
    unit: "cm",
  },
  {
    key: "functional",
    label: "Functional status",
    section: "exam",
    src: "h122a",
    kind: "choice",
    options: opts(["Amb", "Work", "Bed"]),
  },
  {
    key: "stage",
    label: "WHO clinical stages",
    section: "exam",
    src: "acpVisit",
    kind: "choice",
    options: opts(["Stage 1", "Stage 2", "Stage 3", "Stage 4", "T1", "T2", "T3", "T4"]),
    required: "source",
    sensitive: true,
  },

  /* Visit · pregnancy/eMTCT (ACP 003, a woman only). */
  {
    key: "pregnancy",
    label: "Pregnancy status",
    section: "preg",
    src: "acpVisit",
    kind: "multi",
    options: opts([
      "Pregnant",
      "Breast feeding",
      "Not pregnant nor breast feeding",
      "Not applicable",
      "On family planning",
      "Not on family planning",
    ]),
    show: female,
    showWords: "If female",
  },
  {
    key: "fpMethods",
    label: "Family planning method",
    section: "preg",
    src: "acpVisit",
    kind: "multi",
    options: opts([
      "Condoms",
      "Oral contraceptive pills",
      "Injectable",
      "Implants",
      "Diaphram/cervical cap",
      "Intra uterine device (IUD)",
      "Fertility awareness methods",
      "Vascetomy",
    ]),
    show: (v) => female(v) && has("pregnancy", "On family planning")(v),
    showWords: "If on family planning",
  },
  ...(
    [
      ["lnmp", "LNMP", "date", undefined],
      ["edd", "EDD", "date", undefined],
      ["gestation", "Gestation age in weeks", "number", "weeks"],
      ["ancNo", "ANC no.", "text", undefined],
    ] as const
  ).map(
    ([key, label, kind, unit]): FieldDef => ({
      key,
      label,
      section: "preg",
      src: "acpVisit",
      kind,
      unit,
      future: key === "edd" ? true : undefined,
      show: (v) => female(v) && has("pregnancy", "Pregnant")(v),
      showWords: "If pregnant",
    }),
  ),

  /* Visit · TB (ACP 003). */
  {
    key: "tbStatus",
    label: "TB status",
    section: "tb",
    src: "acpVisit",
    kind: "choice",
    options: opts([
      "No signs",
      "Presumptive",
      "TB diagnosed – clinically diagnosed",
      "TB diagnosed – GeneXpert/Truenat",
      "TB diagnosed – TB LAM",
      "TB diagnosed – TB microscopy",
      "TB diagnosed – chest X-ray",
      "TB diagnosed – TB LAMP",
      "TB diagnosed – others",
      "TB Rx – currently on TB treatment",
      "Completed TB treatment",
    ]),
  },
  {
    key: "tbStart",
    label: "TB start date",
    section: "tb",
    src: "acpVisit",
    kind: "date",
    show: is("tbStatus", "TB Rx – currently on TB treatment"),
    showWords: "If on TB treatment",
  },
  {
    key: "tbRegNo",
    label: "Reg no.",
    section: "tb",
    src: "acpVisit",
    kind: "text",
    show: is("tbStatus", "TB Rx – currently on TB treatment"),
    showWords: "If on TB treatment",
  },
  {
    key: "tbDone",
    label: "TB completion date",
    section: "tb",
    src: "acpVisit",
    kind: "date",
    show: is("tbStatus", "Completed TB treatment"),
    showWords: "If completed",
  },
  {
    key: "tpt",
    label: "TPT status",
    section: "tb",
    src: "acpVisit",
    kind: "choice",
    options: opts([
      "Eligible not initiated",
      "On TPT (6H)",
      "On TPT (1HP)",
      "On TPT (3HP)",
      "Completed",
      "Not eligible",
      "Defaulted",
      "Taken off due to side effects",
      OTHER,
    ]),
  },
  {
    key: "tptOther",
    label: "Other TPT status",
    section: "tb",
    src: "acpVisit",
    kind: "text",
    show: is("tpt", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "tptStart",
    label: "TPT date initiated",
    section: "tb",
    src: "acpVisit",
    kind: "date",
    show: (v) => str(v, "tpt").startsWith("On TPT"),
    showWords: "If on TPT",
  },
  {
    key: "tptDone",
    label: "TPT date completed",
    section: "tb",
    src: "acpVisit",
    kind: "date",
    show: is("tpt", "Completed"),
    showWords: "If completed",
  },
  {
    key: "tptSideEffects",
    label: "TPT side effects",
    section: "tb",
    src: "acpVisit",
    kind: "text",
    show: is("tpt", "Taken off due to side effects"),
    showWords: "If taken off",
  },

  /* Visit · ARV drugs (122a; why poor/fair from ACP 003). */
  {
    key: "adherence",
    label: "Adherence",
    section: "arv",
    src: "h122a",
    kind: "choice",
    options: opts(["Good", "Fair", "Poor"]),
    sensitive: true,
  },
  {
    key: "whyPoor",
    label: "Why poor/fair adherence",
    section: "arv",
    src: "acpVisit",
    kind: "multi",
    options: opts([
      "Toxicity/side effects",
      "Forgot",
      "Too ill",
      "Drug stock out",
      "Delivery/travel problems",
      "Alcohol",
      "Pill burden or privacy issues",
      "Lack of food",
      "Share with others",
      "Felt better",
      "Stigma, disclosure",
      "Patient lost/ran out of pills",
      "Inability to pay",
      "Depression",
      OTHER,
    ]),
    show: (v) => ["Fair", "Poor"].includes(str(v, "adherence")),
    showWords: "If fair or poor",
    sensitive: true,
  },
  {
    key: "whyPoorOther",
    label: "Other reason",
    section: "arv",
    src: "acpVisit",
    kind: "text",
    show: (v) => ["Fair", "Poor"].includes(str(v, "adherence")) && has("whyPoor", OTHER)(v),
    showWords: "If other",
    specifies: true,
    sensitive: true,
  },
  {
    key: "regimen",
    label: "Regimen",
    section: "arv",
    src: "h122a",
    kind: "choice",
    options: VISIT_REGIMEN,
    sensitive: true,
  },
  {
    key: "regimenOther",
    label: "Specify",
    section: "arv",
    src: "h122a",
    kind: "text",
    show: is("regimen", "Other"),
    showWords: "If other",
    specifies: true,
    sensitive: true,
  },
  {
    key: "pillBalance",
    label: "Pill balance",
    section: "arv",
    src: "h122a",
    kind: "number",
    sensitive: true,
  },
  {
    key: "arvPills",
    label: "# pills",
    section: "arv",
    src: "h122a",
    kind: "number",
    sensitive: true,
  },
  {
    key: "arvDays",
    label: "Days",
    section: "arv",
    src: "h122a",
    kind: "number",
    unit: "days",
    sensitive: true,
  },

  /* Visit · CPT/Dapsone and INH (122a). */
  {
    key: "cptAdherence",
    label: "CPT/Dapsone adherence",
    section: "prophylaxis",
    src: "h122a",
    kind: "choice",
    options: opts(["Good", "Fair", "Poor"]),
  },
  {
    key: "cptPills",
    label: "CPT/Dapsone # pills",
    section: "prophylaxis",
    src: "h122a",
    kind: "number",
  },
  {
    key: "cptDays",
    label: "CPT/Dapsone days",
    section: "prophylaxis",
    src: "h122a",
    kind: "number",
    unit: "days",
  },
  { key: "inhPills", label: "INH # pills", section: "prophylaxis", src: "h122a", kind: "number" },
  {
    key: "inhDays",
    label: "INH days",
    section: "prophylaxis",
    src: "h122a",
    kind: "number",
    unit: "days",
  },

  /* Visit · investigations (122a). */
  { key: "cd4", label: "CD4", section: "lab", src: "h122a", kind: "number", sensitive: true },
  {
    key: "vlDate",
    label: "Date viral load taken",
    section: "lab",
    src: "h122a",
    kind: "date",
    sensitive: true,
  },
  {
    key: "vlResult",
    label: "Viral load results",
    section: "lab",
    src: "h122a",
    kind: "choice",
    options: opts(["Detected", "Not detected", "Sample rejected"]),
    show: (v) => !!str(v, "vlDate"),
    showWords: "If a viral load was taken",
    sensitive: true,
  },
  {
    key: "vlCopies",
    label: "Viral load",
    section: "lab",
    src: "h122a",
    kind: "number",
    unit: "copies/ml",
    show: (v) => !!str(v, "vlDate"),
    showWords: "If a viral load was taken",
    sensitive: true,
  },

  /* Visit · return (ACP 003), DSDM and clinician (122a). */
  {
    key: "stable",
    label: "Stable",
    section: "return",
    src: "h122a",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "dsdm",
    label: "DSDM model",
    section: "return",
    src: "h122a",
    kind: "choice",
    options: opts(["FBIM", "FBG", "FTR", "CDDP", "CCLAD"]),
    required: "source",
  },
  {
    key: "returnDate",
    label: "Return date",
    section: "return",
    src: "acpVisit",
    kind: "date",
    required: "source",
    future: true,
  },
  {
    key: "returnReasons",
    label: "Reasons for next appointment",
    section: "return",
    src: "acpVisit",
    kind: "multi",
    options: opts([
      "ART drug refill",
      "Lab monitoring",
      "Mental/psychosocial monitoring including IAC",
      "Clinical assessment",
      "PMTCT",
      "TB drug refill",
      "EID",
      OTHER,
    ]),
    required: "source",
    sensitive: true,
  },
  {
    key: "returnReasonOther",
    label: "Other reason for next appointment",
    section: "return",
    src: "acpVisit",
    kind: "text",
    required: "source",
    show: has("returnReasons", OTHER),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "clinician",
    label: "Name of attending clinician",
    section: "return",
    src: "h122a",
    kind: "text",
  },
  { key: "notes", label: "Clinical notes", section: "return", src: "acpVisit", kind: "long" },

  /* Regimen change (ACP 003). */
  {
    key: "rcDate",
    label: "Date",
    section: "change",
    src: "acpRc",
    kind: "date",
    required: "record",
    hint: "Needed to keep the record.",
  },
  {
    key: "rcCurrent",
    label: "Current regimen",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: opts([...RC_REGIMEN, "Other specify"]),
    sensitive: true,
  },
  {
    key: "rcCurrentLine",
    label: "Current regimen line",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: LINE,
    sensitive: true,
  },
  {
    key: "rcType",
    label: "Regimen change type",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: opts(["Regimen switch", "Regimen substitution"]),
    required: "record",
    sensitive: true,
  },
  {
    key: "rcNew",
    label: "New regimen",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: opts([
      ...RC_REGIMEN,
      "Other first line regimen",
      "Other second line regimen",
      "Other specify",
    ]),
    required: "record",
    sensitive: true,
  },
  {
    key: "rcNewOther",
    label: "New regimen other",
    section: "change",
    src: "acpRc",
    kind: "text",
    show: is("rcNew", "Other specify"),
    showWords: "If other",
    specifies: true,
    sensitive: true,
  },
  {
    key: "rcNewLine",
    label: "New regimen line",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: LINE,
    sensitive: true,
  },
  {
    key: "rcWhySub",
    label: "Reason for regimen substitution",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: RC_REASON,
    show: is("rcType", "Regimen substitution"),
    showWords: "If substitution",
    sensitive: true,
  },
  {
    key: "rcWhySwitch",
    label: "Reason for regimen switch",
    section: "change",
    src: "acpRc",
    kind: "choice",
    options: RC_REASON,
    show: is("rcType", "Regimen switch"),
    showWords: "If switch",
    sensitive: true,
  },
  { key: "rcNotes", label: "Clinical notes", section: "change", src: "acpRc", kind: "long" },

  /* Treatment interruption (ACP 003). */
  {
    key: "tiType",
    label: "Treatment type",
    section: "stop",
    src: "acpTi",
    kind: "choice",
    options: opts(["ART", "TPT", "Fluconazole", "TB drugs"]),
    required: "source",
    sensitive: true,
  },
  {
    key: "tiKind",
    label: "Interruption (stop/lost)",
    section: "stop",
    src: "acpTi",
    kind: "choice",
    options: opts(["Stopped", "Lost to follow-up"]),
  },
  {
    key: "tiDate",
    label: "Stop date",
    section: "stop",
    src: "acpTi",
    kind: "date",
    required: "record",
    hint: "Needed to keep the record.",
  },
  { key: "tiWhy", label: "Why", section: "stop", src: "acpTi", kind: "text" },
  {
    key: "tiRestart",
    label: "Date if restart/re-activated",
    section: "stop",
    src: "acpTi",
    kind: "date",
  },
];

/** The fields that show or imply HIV status or treatment: listed as such in the library. */
export const SENSITIVE_KEYS = FIELDS.filter((f) => f.sensitive).map((f) => f.key);

/** Each form's sections and fields, for the fill form. */
export const formSections = (form: ArtForm) => SECTIONS.filter((s) => s.form === form);
export const formFields = (form: ArtForm) => {
  const ids = new Set(formSections(form).map((s) => s.id));
  return FIELDS.filter((f) => ids.has(f.section));
};

/* Tested: every field lies in a section, every section in a form, and no key repeats. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`ART field ${f.key}: no section`);
for (const s of SECTIONS)
  if (!FORMS.some((x) => x.id === s.form)) throw new Error(`ART section ${s.id}: no form`);
if (new Set(FIELDS.map((f) => f.key)).size !== FIELDS.length) throw new Error("ART: a key repeats");

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/** Data-keeping checks, beyond the sources' required marks. None judges a clinical value. */
export function artChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const visit = str(v, "visitDate");
  const back = str(v, "returnDate");
  if (visit && back && back < visit)
    out.push({
      key: "returnDate",
      text: "Enter a return date on or after the visit's date.",
      by: "record",
    });
  const vl = str(v, "vlDate");
  if (visit && vl && vl > visit)
    out.push({
      key: "vlDate",
      text: "The viral load was taken after this visit. Enter it on the visit it came back to.",
      by: "record",
    });
  const stop = str(v, "tiDate");
  const restart = str(v, "tiRestart");
  if (stop && restart && restart < stop)
    out.push({
      key: "tiRestart",
      text: "Enter a restart date on or after the stop date.",
      by: "record",
    });
  if (str(v, "rcNew") && str(v, "rcNew") === str(v, "rcCurrent"))
    out.push({
      key: "rcNew",
      text: "The new regimen is the current one. Choose the regimen the patient changes to.",
      by: "record",
    });
  return out;
}

/* ─── Reading the card over time ───────────────────────────────────────────────────────────────────── */

/** The date an entry is about, by its form. */
export function entryDate(e: Entry): string {
  const v = e.values;
  return str(v, "visitDate") || str(v, "rcDate") || str(v, "tiDate") || str(v, "enrolDate") || "";
}

/** A form's entries, oldest first by the date they are about (then by when they were saved). */
export const ofForm = (entries: readonly Entry[], form: ArtForm) =>
  entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.form === form)
    .sort((a, b) => entryDate(a.e).localeCompare(entryDate(b.e)) || a.i - b.i)
    .map(({ e }) => e);

/** The summary in force: the latest saved one. Earlier summaries stay on the card. */
export const latestSummary = (entries: readonly Entry[]) =>
  entries.filter((e) => e.form === "summary").at(-1) ?? null;

export interface RegimenStep {
  date: string;
  regimen: string;
  line: string;
  /** "Start", or the change type as the form words it. */
  how: string;
  reason: string;
  entryId: string;
}

/** The regimen over time: the initial regimen at ART start, then each switch or substitution in date order. */
export function regimenSteps(entries: readonly Entry[]): RegimenStep[] {
  const out: RegimenStep[] = [];
  const s = latestSummary(entries);
  if (s && str(s.values, "initialRegimen")) {
    const r = str(s.values, "initialRegimen");
    out.push({
      date: str(s.values, "artStart"),
      regimen: r === OTHER ? str(s.values, "initialRegimenOther") || "Other" : r,
      line: "First line ARV regimen",
      how: "ART start",
      reason: "",
      entryId: s.id,
    });
  }
  for (const e of ofForm(entries, "regimen")) {
    const v = e.values;
    const r = str(v, "rcNew");
    out.push({
      date: str(v, "rcDate"),
      regimen: r === "Other specify" ? str(v, "rcNewOther") || "Other" : r,
      line: str(v, "rcNewLine"),
      how: str(v, "rcType") || "Change",
      reason: str(v, "rcWhySub") || str(v, "rcWhySwitch"),
      entryId: e.id,
    });
  }
  return out;
}

export interface VlResult {
  taken: string;
  result: string;
  copies: string;
  visit: string;
  entryId: string;
}

/** Every viral load on the card, oldest first, as the visit recorded it. */
export const vlResults = (entries: readonly Entry[]): VlResult[] =>
  ofForm(entries, "visit")
    .filter((e) => str(e.values, "vlDate"))
    .map((e) => ({
      taken: str(e.values, "vlDate"),
      result: str(e.values, "vlResult"),
      copies: str(e.values, "vlCopies"),
      visit: str(e.values, "visitDate"),
      entryId: e.id,
    }))
    .sort((a, b) => a.taken.localeCompare(b.taken));

/** The return date the latest visit set, with its reasons; null with no visit. Not judged as kept or missed. */
export function nextAppointment(entries: readonly Entry[]) {
  const last = ofForm(entries, "visit").at(-1);
  if (!last) return null;
  return {
    date: str(last.values, "returnDate"),
    reasons: list(last.values, "returnReasons"),
    setOn: str(last.values, "visitDate"),
  };
}

/** The latest weight on the card, from a visit or the summary, with its date. */
export function latestWeight(entries: readonly Entry[]) {
  const v = [...ofForm(entries, "visit")].reverse().find((e) => str(e.values, "weight"));
  if (v) return { kg: str(v.values, "weight"), on: str(v.values, "visitDate") };
  const s = latestSummary(entries);
  if (s && str(s.values, "baseWeight"))
    return { kg: str(s.values, "baseWeight"), on: str(s.values, "artStart") };
  return null;
}

/* ─── The patient and card: a fictional person, realistic places (not a real record) ──────────────── */

export const DEMO_TODAY = "2026-12-14";

export interface ArtPatient {
  name: string;
  sex: "Female" | "Male";
  born: string;
  id: string;
  address: { village: string; parish: string; subCounty: string; district: string };
}

export const SAMPLE_PATIENT: ArtPatient = {
  name: "Akello Grace",
  sex: "Female",
  born: "1988-07-19",
  id: "KNRH-19-004173",
  address: {
    village: "Kirundu",
    parish: "Salaama",
    subCounty: "Makindye Division",
    district: "Kampala",
  },
};

export const SAMPLE_FACILITY = {
  healthUnit: "Kiruddu National Referral Hospital",
  clinic: "ART clinic",
};

/** The values every new entry starts from: the patient's sex and age for the sources' show rules. */
export const baseValues = (age: number): Values => ({ sex: "F", age: String(age) });

const visit = (id: string, at: string, by: string, values: Values): Entry => ({
  id,
  savedAt: at,
  savedBy: by,
  form: "visit",
  values: { sex: "F", ...values },
});

/**
 * Seven years of a fictional record: enrolment in 2019, a substitution in 2020, visits with viral loads, one
 * interruption and its restart, and the 2026 visits. Regimen names are picked from the sources' own lists; nothing
 * is CSO-signed, and no choice here is a recommendation.
 */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  {
    id: "s1",
    savedAt: "09:40",
    savedBy: "Mugisha Ronald",
    form: "summary",
    values: {
      sex: "F",
      age: "30",
      clinicNo: "KIR-ART-04173",
      artNo: "04173",
      enrolDate: "2019-05-06",
      siteDate: "2019-05-06",
      hivTestDate: "2019-04-29",
      testType: "ab",
      testWhere: "Kiruddu NRH, OPD",
      entryPoint: "Outpatient",
      directions: "Off Salaama Road, behind Kirundu primary school; second gate on the left.",
      supporter: "Opio Daniel",
      supporterRelation: "Partner/spouse",
      supporterPhone: "0700 418 093",
      supporterPhoneWhose: "Partner's",
      artStart: "2019-05-13",
      initialRegimen: "TDF-3TC-EFV",
      baseWeight: "58",
      baseStage: "WHO clinical stage 1",
      baseFunctional: "W",
      basePregnant: "no",
      baseLactating: "no",
      priorArt: "no",
      allergies: "",
    },
  },
  visit("v1", "10:05", "Mugisha Ronald", {
    visitDate: "2019-06-10",
    scheduled: "yes",
    represented: "no",
    weight: "58.5",
    functional: "Work",
    stage: "Stage 1",
    pregnancy: ["Not pregnant nor breast feeding", "On family planning"],
    fpMethods: ["Injectable"],
    tbStatus: "No signs",
    tpt: "On TPT (6H)",
    tptStart: "2019-06-10",
    adherence: "Good",
    regimen: "TDF-3TC-EFV",
    arvPills: "30",
    arvDays: "30",
    stable: "no",
    dsdm: "FBIM",
    returnDate: "2019-07-08",
    returnReasons: ["ART drug refill", "Clinical assessment"],
    clinician: "Mugisha Ronald",
  }),
  {
    id: "r1",
    savedAt: "11:20",
    savedBy: "Mugisha Ronald",
    form: "regimen",
    values: {
      sex: "F",
      rcDate: "2020-02-17",
      rcCurrent: "TDF-3TC-EFV",
      rcCurrentLine: "First line ARV regimen",
      rcType: "Regimen substitution",
      rcNew: "TDF/3TC/DTG",
      rcNewLine: "First line ARV regimen",
      rcWhySub: "Availability of new drug",
      rcNotes: "Changed with the national transition to DTG.",
    },
  },
  visit("v2", "09:15", "Mugisha Ronald", {
    visitDate: "2020-11-16",
    scheduled: "yes",
    represented: "no",
    weight: "60",
    functional: "Work",
    stage: "T1",
    pregnancy: ["Not pregnant nor breast feeding", "On family planning"],
    fpMethods: ["Injectable"],
    tbStatus: "No signs",
    tpt: "Completed",
    tptDone: "2019-12-02",
    adherence: "Good",
    regimen: "TDF-3TC-DTG",
    arvPills: "90",
    arvDays: "90",
    vlDate: "2020-08-17",
    vlResult: "Not detected",
    stable: "yes",
    dsdm: "FTR",
    returnDate: "2021-02-15",
    returnReasons: ["ART drug refill"],
    clinician: "Mugisha Ronald",
  }),
  {
    id: "t1",
    savedAt: "15:02",
    savedBy: "Atim Florence",
    form: "interruption",
    values: {
      sex: "F",
      tiType: "ART",
      tiKind: "Lost to follow-up",
      tiDate: "2023-05-15",
      tiWhy: "Travelled to Gulu for a family burial; ran out of pills.",
      tiRestart: "2023-07-03",
    },
  },
  visit("v3", "10:48", "Mugisha Ronald", {
    visitDate: "2023-07-03",
    scheduled: "no",
    represented: "no",
    weight: "57",
    functional: "Work",
    stage: "T1",
    pregnancy: ["Not pregnant nor breast feeding", "Not on family planning"],
    tbStatus: "No signs",
    adherence: "Poor",
    whyPoor: ["Delivery/travel problems"],
    regimen: "TDF-3TC-DTG",
    pillBalance: "0",
    arvPills: "30",
    arvDays: "30",
    vlDate: "2023-07-03",
    vlResult: "Detected",
    vlCopies: "2400",
    stable: "no",
    dsdm: "FBIM",
    returnDate: "2023-08-01",
    returnReasons: [
      "ART drug refill",
      "Mental/psychosocial monitoring including IAC",
      "Lab monitoring",
    ],
    clinician: "Mugisha Ronald",
    notes: "Back after two months away. Adherence counselling started.",
  }),
  visit("v5", "10:12", "Mugisha Ronald", {
    visitDate: "2026-03-02",
    scheduled: "yes",
    represented: "no",
    weight: "60.5",
    functional: "Work",
    stage: "T1",
    pregnancy: ["Not pregnant nor breast feeding", "On family planning"],
    fpMethods: ["Implants"],
    tbStatus: "No signs",
    tpt: "Completed",
    tptDone: "2019-12-02",
    adherence: "Good",
    regimen: "TDF-3TC-DTG",
    pillBalance: "6",
    arvPills: "90",
    arvDays: "90",
    stable: "yes",
    dsdm: "FTR",
    returnDate: "2026-06-01",
    returnReasons: ["ART drug refill"],
    clinician: "Mugisha Ronald",
  }),
  visit("v6", "11:40", "Atim Florence", {
    visitDate: "2026-06-01",
    scheduled: "yes",
    represented: "yes",
    functional: "Work",
    stage: "T1",
    pregnancy: ["Not pregnant nor breast feeding", "On family planning"],
    fpMethods: ["Implants"],
    tbStatus: "No signs",
    adherence: "Good",
    regimen: "TDF-3TC-DTG",
    pillBalance: "3",
    arvPills: "90",
    arvDays: "90",
    stable: "yes",
    dsdm: "FTR",
    returnDate: "2026-08-31",
    returnReasons: ["ART drug refill", "Lab monitoring"],
    clinician: "Atim Florence",
    notes: "Refill picked up by her partner, the treatment supporter.",
  }),
  visit("v7", "14:05", "Atim Florence", {
    visitDate: "2026-09-07",
    scheduled: "yes",
    represented: "no",
    weight: "61",
    functional: "Work",
    stage: "T1",
    pregnancy: ["Not pregnant nor breast feeding", "On family planning"],
    fpMethods: ["Implants"],
    tbStatus: "No signs",
    adherence: "Fair",
    whyPoor: ["Patient lost/ran out of pills"],
    regimen: "TDF-3TC-DTG",
    pillBalance: "0",
    arvPills: "90",
    arvDays: "90",
    stable: "yes",
    dsdm: "FTR",
    returnDate: "2026-11-30",
    returnReasons: ["ART drug refill"],
    clinician: "Atim Florence",
    notes: "Missed 31 Aug for work; reached by phone and came on the rescheduled date.",
  }),
  visit("v4", "09:30", "Mugisha Ronald", {
    visitDate: "2026-11-30",
    scheduled: "yes",
    represented: "no",
    weight: "61.5",
    height: "162",
    functional: "Work",
    stage: "T1",
    pregnancy: ["Not pregnant nor breast feeding", "On family planning"],
    fpMethods: ["Implants"],
    tbStatus: "No signs",
    tpt: "Completed",
    tptDone: "2019-12-02",
    adherence: "Good",
    regimen: "TDF-3TC-DTG",
    pillBalance: "4",
    arvPills: "90",
    arvDays: "90",
    cptAdherence: "Good",
    cptPills: "90",
    cptDays: "90",
    vlDate: "2026-11-02",
    vlResult: "Not detected",
    stable: "yes",
    dsdm: "FTR",
    returnDate: "2027-02-22",
    returnReasons: ["ART drug refill", "Clinical assessment"],
    clinician: "Mugisha Ronald",
  }),
];

/** The age in whole years on a date, from a date of birth (both YYYY-MM-DD). */
export function ageOn(born: string, on: string): number {
  const [by, bm, bd] = born.split("-").map(Number) as [number, number, number];
  const [y, m, d] = on.split("-").map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
