/**
 * The HIV Counselling and Testing (HTS) client card: its sources, sections and fields, its record checks, an empty
 * entry and an invented client. ACP 018 hides "Accompanied by" over 12; the 2010 card says below 14 (an
 * open question for the owner). Pure data and functions; the views are in `hts-client-card.tsx`.
 *
 * Where the fields come from (see SOURCES):
 *  - "moh2010": Annex VI of the Ministry of Health's HMIS Health Unit Procedure Manual (August 2010), the paper
 *    card itself: section A (the client), section B (pre-test counselling), consent, results and the client's slip.
 *    Read in full. Its section A (who and where) and its client's slip are used here.
 *  - "acp018": the current revision as the national EMR digitises it, "HMIS ACP 018: HTS Client Card" in UgandaEMR
 *    (form 4.1.1, "2019 version of HMIS tools", with the recency addendum). Read in full. Every section from client
 *    details to recency, with the form's own show rules, is taken from it.
 * The paper layout of the 2019 revision was not found, so the printed card is Tether's layout of these fields.
 * Field wording is the sources', with capitals made sentence case and two spelling slips mended ("FInal Result",
 * "Bilogical"). No result is worked out from the test kits' readings: the final result is what the tester records.
 */
import type { Entry, FieldDef, Opt, Problem, SectionDef, Source, Values } from "./card-model";

import { list, str } from "./card-model";

export const SOURCES: readonly Source[] = [
  {
    id: "moh2010",
    title:
      "Ministry of Health Uganda, Health Management Information System: Health Unit Procedure Manual (August 2010), Annex VI: HIV Counselling and Testing Client Card, pp. 376–377; HMIS Form 055b HCT register, pp. 84–86",
    url: "https://www.gou.go.ug/sites/default/files/media-files/THE%20HEALTH%20MANAGEMENT%20INFORMATION%20SYSTEM_0.pdf",
    status: "read",
    note: "The paper card: section A (date, health unit, HSD, district, serial no., client no./year, name, sex, age, accompanied by, address), section B (pre-test counselling), consent, test results and the tear-off client's slip. Section A and the slip are used here; the register explains the serial and client numbers.",
  },
  {
    id: "acp018",
    title:
      "UgandaEMR, HMIS ACP 018: HTS Client Card, form version 4.1.1 (METS Programme, openmrs-module-ugandaemr, HMIS-ACP-018-HTSClientCard.json)",
    url: "https://github.com/METS-Programme/openmrs-module-ugandaemr/blob/master/omod/src/main/webapp/resources/jsonforms/HMIS-ACP-018-HTSClientCard.json",
    status: "read",
    note: "The current revision's fields as the national EMR records them: client details, HIV risk assessment, results from the lab, result received as and TB screening, prevention services and referral, and the recent-infection test. Its sections, answers, required marks and show rules are copied. It is the digital form, not the paper card.",
  },
  {
    id: "emr300",
    title:
      "UgandaEMR 3.0.0 release notes: “2019 version of HMIS tools”, “HIV Testing Client Card with Recency Addendum”",
    url: "https://mets-programme.gitbook.io/ugandaemr-documentation/release-notes/ugandaemr-300",
    status: "read",
    note: "Confirms that the HTS client card was revised with the 2019 HMIS tools and carries a recency addendum. No fields.",
  },
  {
    id: "cg2020",
    title:
      "Ministry of Health Uganda, Consolidated Guidelines for the Prevention and Treatment of HIV and AIDS in Uganda (2020)",
    url: "https://hivpreventioncoalition.unaids.org/sites/default/files/attachments/uganda_consolidated-hiv-and-aids-guidelines-2020-june-30th1.pdf",
    status: "named",
    note: "Named, not read: the server refused the download (403). Its HTS chapter and testing algorithm were not used; no algorithm wording appears on this card.",
  },
  {
    id: "cg2022",
    title:
      "Ministry of Health Uganda, Consolidated Guidelines for the Prevention and Treatment of HIV and AIDS in Uganda (2022)",
    url: "https://hivpreventioncoalition.unaids.org/sites/default/files/attachments/consolidated_guidelines_for_the_prevention_and_treatment_of_hiv_and_aids_in_uganda_2022.pdf",
    status: "named",
    note: "Named, not read. Not opened for this card.",
  },
  {
    id: "hts-policy",
    title:
      "Ministry of Health Uganda, National HIV Testing Services Policy and Implementation Guidelines",
    url: "https://www.health.go.ug",
    status: "named",
    note: "Named, not read: no copy was found to open. The paper of the 2019 HTS client card itself was not found either.",
  },
];

/* ─── Answers, in the sources' words ───────────────────────────────────────────────────────────────── */

const o = (value: string, label: string): Opt => ({ value, label });
const YES_NO = [o("yes", "Yes"), o("no", "No")] as const;
const REACTIVE = [o("nonreactive", "Non-reactive"), o("reactive", "Reactive")] as const;

/** The final result's answers on ACP 018, as the form gives them. */
export const FINAL_RESULT = [
  o("inc", "INC (HTC)"),
  o("negative", "Negative"),
  o("positive", "Positive"),
] as const;

const ENTRY_FACILITY = [
  o("opd", "OPD"),
  o("ward", "Ward"),
  o("art", "ART clinic"),
  o("tb", "TB clinic"),
  o("nutrition", "Nutrition unit"),
  o("ycc", "Young child clinic (YCC)"),
  o("anc", "ANC"),
  o("maternity", "Maternity"),
  o("pnc", "PNC"),
  o("fp", "Family planning"),
  o("smc", "SMC"),
  o("sti", "STI clinic"),
  o("adolescent", "Adolescent clinic"),
  o("other", "Others, specify"),
] as const;

const ENTRY_COMMUNITY = [
  o("home", "Home based"),
  o("hotspot", "Hotspot"),
  o("workplace", "Workplace"),
  o("outreach", "Outreach"),
  o("dic", "Drop in centre (DIC)"),
  o("safe", "Safe space"),
  o("other", "Others, specify"),
] as const;

const REASON = [
  o("apn", "Index – assisted partner (APN)"),
  o("child", "Index – biological child < 19"),
  o("outpatient", "Outpatient clinical services"),
  o("prep", "PrEP"),
  o("sti", "STI treatment"),
  o("inpatient", "Inpatient services"),
  o("tb", "TB treatment"),
  o("smc", "SMC"),
  o("pep", "PEP"),
  o("hivst", "HIVST positive"),
  o("inconclusive", "Inconclusive HIV result"),
  o("self", "Self-initiative"),
  o("sns", "Social network strategy (SNS)"),
  o("anc1", "EMTCT ANC1"),
  o("anc2", "EMTCT ANC2+"),
  o("maternity", "Maternity"),
  o("pnc", "PNC services"),
  o("fp", "Family planning services"),
  o("nutrition", "Nutrition"),
  o("epi", "EPI"),
  o("eid", "EID"),
  o("ayp", "AYP"),
  o("pmtct", "PMTCT"),
  o("other", "Other, specify"),
] as const;

const PREVENTION = [
  o("rrc", "Risk reduction counselling"),
  o("condoms", "Condoms"),
  o("stiScreen", "STI screening"),
  o("stiTreat", "STI treatment"),
  o("info", "Prevention information"),
  o("gbvCare", "Post-GBV care"),
  o("pep", "PEP"),
  o("prep", "PrEP"),
  o("vmmc", "VMMC"),
  o("gbvScreen", "GBV screening"),
  o("social", "Social economic services"),
  o("hivst", "HIV self testing for partner"),
  o("other", "Other, specify"),
] as const;

/* ─── Sections and fields ─────────────────────────────────────────────────────────────────────────── */

export const SECTIONS: readonly SectionDef[] = [
  {
    id: "client",
    title: "Client",
    src: "moh2010",
    note: "Section A of the 2010 card. Name, sex, address and the health unit come from the client's record.",
  },
  { id: "details", title: "Client details", src: "acp018" },
  { id: "risk", title: "HIV risk assessment", src: "acp018" },
  { id: "results", title: "HIV test results from lab", src: "acp018" },
  { id: "received", title: "Result received as / TB screening", src: "acp018" },
  { id: "prevention", title: "Prevention services and referral", src: "acp018" },
  { id: "recency", title: "Rapid test for HIV recent infection", src: "acp018" },
  {
    id: "slip",
    title: "Client's slip",
    src: "moh2010",
    note: "The part the client takes home: the 2010 card's slip, below its cut line.",
  },
];

const is = (k: string, x: string) => (v: Values) => str(v, k) === x;
const AGE = "age";

export const FIELDS: readonly FieldDef[] = [
  /* Client: the 2010 card's section A. */
  {
    key: "date",
    label: "Date",
    section: "client",
    src: "moh2010",
    kind: "date",
    required: "record",
    hint: "Needed to keep the record.",
  },
  {
    key: "serialNo",
    label: "Serial number",
    section: "client",
    src: "acp018",
    kind: "text",
    required: "source",
    hint: "Starts at 1 on the first day of each month (HMIS 055b).",
  },
  {
    key: "clientNoYear",
    label: "Client no./year",
    section: "client",
    src: "moh2010",
    kind: "text",
    hint: "Only for a client not yet tested this financial year (HMIS 055b).",
  },
  { key: AGE, label: "Age", section: "client", src: "moh2010", kind: "number", unit: "years" },

  /* Client details (ACP 018). */
  {
    key: "accompaniedBy",
    label: "Accompanied by",
    section: "details",
    src: "acp018",
    kind: "choice",
    options: [
      o("mother", "Mother"),
      o("father", "Father"),
      o("both", "Both parents"),
      o("other", "Other, specify"),
    ],
    show: (v) => !str(v, AGE) || Number(str(v, AGE)) <= 12,
    showWords: "If aged 12 or under",
  },
  {
    key: "accompaniedOther",
    label: "Other person",
    section: "details",
    src: "acp018",
    kind: "text",
    show: is("accompaniedBy", "other"),
    showWords: "If other",
    specifies: true,
  },
  {
    key: "deliveryModel",
    label: "HTS delivery model",
    section: "details",
    src: "acp018",
    kind: "choice",
    options: [o("facility", "Health facility (HF)"), o("community", "Community")],
  },
  {
    key: "approach",
    label: "HTS approach",
    section: "details",
    src: "acp018",
    kind: "choice",
    options: [o("cict", "CICT/VC"), o("pitc", "PITC")],
  },
  {
    key: "entryFacility",
    label: "Entry point for health facility testing",
    section: "details",
    src: "acp018",
    kind: "choice",
    options: ENTRY_FACILITY,
    required: "source",
    show: is("deliveryModel", "facility"),
    showWords: "If health facility",
  },
  {
    key: "entryFacilityOther",
    label: "Other entry point",
    section: "details",
    src: "acp018",
    kind: "text",
    show: (v) => is("deliveryModel", "facility")(v) && is("entryFacility", "other")(v),
    showWords: "If others",
    specifies: true,
  },
  {
    key: "entryCommunity",
    label: "Entry point for community health testing",
    section: "details",
    src: "acp018",
    kind: "choice",
    options: ENTRY_COMMUNITY,
    required: "source",
    show: is("deliveryModel", "community"),
    showWords: "If community",
  },
  {
    key: "entryCommunityOther",
    label: "Other community entry point",
    section: "details",
    src: "acp018",
    kind: "text",
    show: (v) => is("deliveryModel", "community")(v) && is("entryCommunity", "other")(v),
    showWords: "If others",
    specifies: true,
  },
  {
    key: "reason",
    label: "Reason for testing",
    section: "details",
    src: "acp018",
    kind: "choice",
    options: REASON,
    sensitive: true,
  },
  {
    key: "reasonOther",
    label: "Other reasons for testing",
    section: "details",
    src: "acp018",
    kind: "text",
    show: is("reason", "other"),
    showWords: "If other",
    specifies: true,
  },

  /* HIV risk assessment (ACP 018). */
  {
    key: "firstTime",
    label: "Testing for HIV for the first time",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "lastVisitDate",
    label: "Last HIV visit date",
    section: "risk",
    src: "acp018",
    kind: "date",
    show: is("firstTime", "no"),
    showWords: "If not the first time",
  },
  {
    key: "monthsSince",
    label: "Number of months since last tested",
    section: "risk",
    src: "acp018",
    kind: "number",
    unit: "months",
    show: is("firstTime", "no"),
    showWords: "If not the first time",
  },
  {
    key: "previousResult",
    label: "Previous test results",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: [o("positive", "Positive"), o("negative", "Negative")],
    show: is("firstTime", "no"),
    showWords: "If not the first time",
    sensitive: true,
  },
  {
    key: "timesTested12m",
    label: "Times tested in last 12 months",
    section: "risk",
    src: "acp018",
    kind: "number",
    show: is("firstTime", "no"),
    showWords: "If not the first time",
  },
  {
    key: "previousLocation",
    label: "Previous test location",
    section: "risk",
    src: "acp018",
    kind: "text",
    show: is("firstTime", "no"),
    showWords: "If not the first time",
  },
  {
    key: "partners12m",
    label: "Number of sexual partners in the last 12 months",
    section: "risk",
    src: "acp018",
    kind: "number",
  },
  {
    key: "partnerTested",
    label: "Spouse/partner ever been tested for HIV before",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: [...YES_NO, o("dontknow", "Don't know"), o("na", "Not applicable")],
  },
  {
    key: "partnerResult",
    label: "Recent partner test result",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: [o("positive", "Positive"), o("negative", "Negative"), o("dontknow", "Don't know")],
    show: is("partnerTested", "yes"),
    showWords: "If yes",
    sensitive: true,
  },
  {
    key: "atRisk",
    label: "Client at risk of acquiring HIV",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "riskProfile",
    label: "Risk profile",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: [o("low", "Low risk"), o("moderate", "Moderate risk"), o("high", "High risk")],
    show: is("atRisk", "yes"),
    showWords: "If yes",
  },
  {
    key: "counselled",
    label: "Pre-test counselling done",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    required: "source",
  },
  {
    key: "counselledAs",
    label: "Counselled as",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: [o("individual", "Individual"), o("couple", "Couple"), o("group", "Group")],
    show: is("counselled", "yes"),
    showWords: "If yes",
  },
  {
    key: "consent",
    label: "Do you consent for an HIV test",
    section: "risk",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "consentDate",
    label: "Consent date",
    section: "risk",
    src: "acp018",
    kind: "date",
    show: is("consent", "yes"),
    showWords: "If yes",
  },

  /* HIV test results from lab (ACP 018). */
  {
    key: "determine",
    label: "Determine",
    section: "results",
    src: "acp018",
    kind: "choice",
    options: REACTIVE,
    sensitive: true,
  },
  {
    key: "statPak",
    label: "Stat Pak",
    section: "results",
    src: "acp018",
    kind: "choice",
    options: REACTIVE,
    sensitive: true,
  },
  {
    key: "sdBioline",
    label: "SD Bioline",
    section: "results",
    src: "acp018",
    kind: "choice",
    options: REACTIVE,
    sensitive: true,
  },
  {
    key: "finalResult",
    label: "Final result",
    section: "results",
    src: "acp018",
    kind: "choice",
    options: FINAL_RESULT,
    sensitive: true,
    hint: "Recorded by the tester. Not worked out from the kits here.",
  },
  {
    key: "refLab",
    label: "Sample sent to reference laboratory",
    section: "results",
    src: "acp018",
    kind: "choice",
    options: [...YES_NO, o("notCollected", "Not collected")],
  },

  /* Result received as / TB screening (ACP 018). */
  {
    key: "receivedIndividual",
    label: "Results received as individual",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "receivedCouple",
    label: "Results received as a couple",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "coupleResult",
    label: "Couple results",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: [
      o("discordant", "Discordant"),
      o("concNeg", "Concordant, negative"),
      o("concPos", "Concordant, positive"),
    ],
    show: is("receivedCouple", "yes"),
    showWords: "If yes",
    sensitive: true,
  },
  {
    key: "tbScreened",
    label: "Client screened for TB",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
  },
  {
    key: "tbPresumptive",
    label: "Client has presumptive TB",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    show: is("tbScreened", "yes"),
    showWords: "If screened",
  },
  {
    key: "tbReferred",
    label: "Presumptive TB case referred for TB testing",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    show: is("tbPresumptive", "yes"),
    showWords: "If presumptive TB",
  },
  {
    key: "linkedCare",
    label: "Client linked for HIV care",
    section: "received",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    sensitive: true,
  },
  {
    key: "linkedFacility",
    label: "Health facility name",
    section: "received",
    src: "acp018",
    kind: "text",
    show: is("linkedCare", "yes"),
    showWords: "If linked",
    sensitive: true,
  },
  {
    key: "artNo",
    label: "ART no.",
    section: "received",
    src: "acp018",
    kind: "text",
    show: is("linkedCare", "yes"),
    showWords: "If linked",
    sensitive: true,
  },

  /* Prevention services and referral (ACP 018). */
  {
    key: "linkedPrevention",
    label: "Client has been linked to prevention services",
    section: "prevention",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    sensitive: true,
  },
  {
    key: "preventionPlace",
    label: "Place of referral",
    section: "prevention",
    src: "acp018",
    kind: "text",
    show: is("linkedPrevention", "yes"),
    showWords: "If linked",
    sensitive: true,
  },
  {
    key: "receivedPrevention",
    label: "Received prevention services",
    section: "prevention",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    show: is("linkedPrevention", "yes"),
    showWords: "If linked",
    sensitive: true,
  },
  {
    key: "preventionServices",
    label: "Prevention services",
    section: "prevention",
    src: "acp018",
    kind: "multi",
    options: PREVENTION,
    show: (v) => is("linkedPrevention", "yes")(v) && is("receivedPrevention", "yes")(v),
    showWords: "If received",
    sensitive: true,
  },
  {
    key: "preventionOther",
    label: "Other prevention services",
    section: "prevention",
    src: "acp018",
    kind: "text",
    show: (v) =>
      is("linkedPrevention", "yes")(v) &&
      is("receivedPrevention", "yes")(v) &&
      list(v, "preventionServices").includes("other"),
    showWords: "If other",
    specifies: true,
    sensitive: true,
  },

  /* Rapid test for HIV recent infection (ACP 018). */
  {
    key: "recencyTestName",
    label: "Test name",
    section: "recency",
    src: "acp018",
    kind: "text",
    sensitive: true,
  },
  {
    key: "recencyTestDate",
    label: "Test date",
    section: "recency",
    src: "acp018",
    kind: "date",
    show: (v) => !!str(v, "recencyTestName").trim(),
    showWords: "If a test is named",
    sensitive: true,
  },
  {
    key: "recencyConsent",
    label: "Do you agree to have blood drawn for recency?",
    section: "recency",
    src: "acp018",
    kind: "choice",
    options: YES_NO,
    sensitive: true,
  },
  {
    key: "recencyResult",
    label: "HIV recency test result",
    section: "recency",
    src: "acp018",
    kind: "choice",
    options: [
      o("recent", "Recent infection"),
      o("longterm", "Long term infection"),
      o("inconclusive", "Inconclusive"),
    ],
    show: is("recencyConsent", "yes"),
    showWords: "If yes",
    sensitive: true,
  },
  { key: "testDoneBy", label: "Test done by", section: "recency", src: "acp018", kind: "text" },

  /* Client's slip (2010). */
  /* Free text that can name where the client was linked, so it is hidden with the result. */
  {
    key: "comments",
    label: "Comments",
    section: "slip",
    src: "moh2010",
    kind: "long",
    sensitive: true,
  },
  { key: "counsellor", label: "Counsellor's name", section: "slip", src: "moh2010", kind: "text" },
];

/** The fields that show or imply the result: hidden on every screen until someone reveals them. */
export const SENSITIVE_KEYS = FIELDS.filter((f) => f.sensitive).map((f) => f.key);

/* Tested: no field may lean on a section that does not exist. */
for (const f of FIELDS)
  if (!SECTIONS.some((s) => s.id === f.section)) throw new Error(`HTS field ${f.key}: no section`);

/* ─── The record's own checks ──────────────────────────────────────────────────────────────────────── */

/** Data-keeping checks of this card, beyond the source's required marks. None judges a clinical value. */
export function htsChecks(v: Values): Problem[] {
  const out: Problem[] = [];
  const results = ["determine", "statPak", "sdBioline", "finalResult"].filter((k) => str(v, k));
  if (str(v, "consent") === "no" && results.length)
    out.push({
      key: "consent",
      text: "Consent is No, so no test result can be kept. Clear the results or change the answer.",
      by: "record",
    });
  return out;
}

/* ─── The client, facility and visits: fictional people and realistic places (not real records) ───── */

/** The demo's today: no date on an entry may be after it. */
export const DEMO_TODAY = "2026-12-14";

export interface HtsClient {
  /** FAMILY, Given. */
  name: string;
  sex: "Female" | "Male";
  born: string;
  id: string;
  address: { village: string; parish: string; subCounty: string; lc1: string };
}
export interface HtsFacility {
  healthUnit: string;
  hsd: string;
  district: string;
}

export const SAMPLE_CLIENT: HtsClient = {
  name: "Namusoke Sarah",
  sex: "Female",
  born: "1997-03-02",
  id: "MNRH-26-018342",
  address: {
    village: "Kiyindi",
    parish: "Mulago II",
    subCounty: "Kawempe Division",
    lc1: "Kiyindi zone",
  },
};

export const SAMPLE_FACILITY: HtsFacility = {
  healthUnit: "Mulago National Referral Hospital",
  hsd: "Kawempe Division",
  district: "Kampala",
};

export const emptyValues = (): Values => ({ date: DEMO_TODAY });

/** Three visits in 2026, oldest first. Fictional: not a real person's results. */
export const SAMPLE_ENTRIES: readonly Entry[] = [
  {
    id: "e1",
    savedAt: "10:12",
    savedBy: "Nakato Brenda",
    values: {
      date: "2026-02-11",
      serialNo: "14",
      clientNoYear: "312/2026",
      age: "28",
      deliveryModel: "facility",
      approach: "pitc",
      entryFacility: "opd",
      reason: "outpatient",
      firstTime: "yes",
      partners12m: "1",
      partnerTested: "dontknow",
      atRisk: "no",
      counselled: "yes",
      counselledAs: "individual",
      consent: "yes",
      consentDate: "2026-02-11",
      determine: "nonreactive",
      finalResult: "negative",
      refLab: "no",
      receivedIndividual: "yes",
      receivedCouple: "no",
      tbScreened: "yes",
      tbPresumptive: "no",
      linkedPrevention: "yes",
      preventionPlace: "Mulago NRH, MARPI clinic",
      receivedPrevention: "yes",
      preventionServices: ["rrc", "condoms"],
      comments: "Condoms given; to return with her partner.",
      counsellor: "Nakato Brenda",
    },
  },
  {
    id: "e2",
    savedAt: "14:40",
    savedBy: "Ssemakula Ivan",
    values: {
      date: "2026-07-20",
      serialNo: "31",
      clientNoYear: "57/2026",
      age: "29",
      deliveryModel: "community",
      approach: "cict",
      entryCommunity: "outreach",
      reason: "self",
      firstTime: "no",
      lastVisitDate: "2026-02-11",
      monthsSince: "5",
      previousResult: "negative",
      timesTested12m: "1",
      previousLocation: "Mulago NRH, OPD",
      partners12m: "1",
      partnerTested: "no",
      atRisk: "no",
      counselled: "yes",
      counselledAs: "couple",
      consent: "yes",
      consentDate: "2026-07-20",
      determine: "nonreactive",
      finalResult: "negative",
      receivedIndividual: "no",
      receivedCouple: "yes",
      coupleResult: "concNeg",
      tbScreened: "yes",
      tbPresumptive: "no",
      comments: "",
      counsellor: "Ssemakula Ivan",
    },
  },
  {
    id: "e3",
    savedAt: "09:05",
    savedBy: "Nakato Brenda",
    values: {
      date: "2026-12-01",
      serialNo: "3",
      age: "29",
      deliveryModel: "facility",
      approach: "pitc",
      entryFacility: "anc",
      reason: "anc1",
      firstTime: "no",
      lastVisitDate: "2026-07-20",
      monthsSince: "4",
      previousResult: "negative",
      timesTested12m: "2",
      previousLocation: "Outreach, Kyebando",
      partners12m: "1",
      partnerTested: "no",
      atRisk: "yes",
      riskProfile: "moderate",
      counselled: "yes",
      counselledAs: "individual",
      consent: "yes",
      consentDate: "2026-12-01",
      determine: "reactive",
      statPak: "reactive",
      finalResult: "positive",
      refLab: "no",
      receivedIndividual: "yes",
      receivedCouple: "no",
      tbScreened: "yes",
      tbPresumptive: "no",
      linkedCare: "yes",
      linkedFacility: "Mulago NRH, ISS clinic",
      artNo: "ISS/26/0917",
      recencyConsent: "no",
      testDoneBy: "Kato Moses",
      comments: "Linked to the ISS clinic the same day.",
      counsellor: "Nakato Brenda",
    },
  },
];

/** The age in whole years on a date, from a date of birth (both YYYY-MM-DD). */
export function ageOn(born: string, on: string): number {
  const [by, bm, bd] = born.split("-").map(Number) as [number, number, number];
  const [y, m, d] = on.split("-").map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}
