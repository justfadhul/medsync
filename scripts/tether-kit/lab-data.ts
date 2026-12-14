/**
 * Sample data for the Tether Lab Desk. The people, patients, wards, machines, partners, lots and values are
 * invented. Test names, their units and their decimals come from the catalogue proposal
 * (`docs/lab/test-menu-v2/lab-catalogue-v2.json`, not signed) and are shown as sample. Reference ranges and
 * critical limits come from published documents (`lab-menu-ranges.ts`, read by `lab-ranges.ts`), treated as
 * signed for the demo; no delta limit or unit conversion appears. QC control targets are invented for the demo and say so.
 * The shape follows the live lab (`lib/lab/**`, `docs/lab/LAB-DOCUMENTATION.md`).
 */
import type { Closing, DtAct, DtState, PaperCheck, Scenario } from "./lab-downtime-data";
import type { EqExtra } from "./lab-equipment-data";
import type { MenuState } from "./lab-menu-data";
import type { MicroState } from "./lab-micro-data";
import type { PreAsk, PreState } from "./lab-orders-data";
import type { QmAsk, QmState } from "./lab-quality-qm";
import type { SchedAsk, SchedState } from "./lab-schedule-data";
import type {
  BackVia,
  Custody,
  PartnerMon,
  Payer,
  Route,
  SoInvoice,
  SoProblem,
  Transit,
} from "./lab-sendouts-data";
import type { StockX, StockXAsk } from "./lab-stock-x";
import type { StoreAsk, StoreState } from "./lab-storage-data";
import type { TxAsk, TxState } from "./lab-transfusion-data";
import type { RuleId, ZBand } from "./lab-westgard";
import { createContext, useContext } from "react";

import { paperGate } from "./lab-downtime-data";
import { equipmentGates } from "./lab-equipment-data";
import { kitHeld, kitWord } from "./lab-quality-qm";
import { critHit } from "./lab-ranges";
import { judge, westgard } from "./lab-westgard";

export type { RuleId } from "./lab-westgard";

export type Page =
  | "today"
  | "needs"
  | "bench"
  | "results"
  | "criticals"
  | "sendouts"
  | "downtime"
  | "quality"
  | "equipment"
  | "stock"
  | "register"
  | "reports"
  | "hmis"
  | "audit"
  | "setup"
  | "menu"
  | "transfusion"
  | "micro"
  | "orders"
  | "schedule"
  | "storage";
export type Role = "tech" | "lead";
export const ROLE_WORD: Record<Role, string> = {
  tech: "Lab technologist",
  lead: "Laboratory lead",
};
export const ROLE_NAME: Record<Role, string> = { tech: "Sarah Nabirye", lead: "Moses Tumusiime" };
export const HOSPITAL = "Lubiri Regional Referral Hospital";
export const NOW = { day: "Friday 11 December", time: "10:40" };
export const STAFF = [
  { name: "Sarah Nabirye", role: "Lab technologist", shift: "until 17:00" },
  { name: "Denis Opio", role: "Lab technician", shift: "until 17:00" },
  { name: "Esther Kyomuhendo", role: "Lab technologist", shift: "until 13:00" },
  { name: "Moses Tumusiime", role: "Laboratory lead", shift: "on call, 24 h" },
] as const;
export const LEAD_ONLY = "Only the laboratory lead does this. Change who is signed in under Demo.";

/* ─── Patients, tests and machines ───────────────────────────────────────────────────────────────── */

export interface Pt {
  name: string;
  no: string;
  age: string;
  sex: "Female" | "Male";
}
export const PTS: Record<string, Pt> = {
  p1: { name: "Grace Namutebi", no: "SH-0101", age: "34 y", sex: "Female" },
  p2: { name: "Robert Ssekandi", no: "SH-0102", age: "58 y", sex: "Male" },
  p3: { name: "Aisha Nansubuga", no: "SH-0103", age: "7 y", sex: "Female" },
  p4: { name: "Peter Okello", no: "SH-0104", age: "41 y", sex: "Male" },
  p5: { name: "Florence Akello", no: "SH-0105", age: "66 y", sex: "Female" },
  p6: { name: "Brian Mugisha", no: "SH-0106", age: "12 y", sex: "Male" },
  p7: { name: "Juliet Atuhaire", no: "SH-0107", age: "29 y", sex: "Female" },
  p8: { name: "Samuel Wasswa", no: "SH-0108", age: "73 y", sex: "Male" },
  p9: { name: "Shamim Nakawooya", no: "SH-0109", age: "26 y", sex: "Female" },
  p10: { name: "Daniel Ochieng", no: "SH-0110", age: "9 y", sex: "Male" },
  p11: { name: "Joan Nalubega", no: "SH-0111", age: "4 y", sex: "Female" },
  p12: { name: "Henry Byaruhanga", no: "SH-0112", age: "47 y", sex: "Male" },
  p13: { name: "Rebecca Akullo", no: "SH-0113", age: "19 y", sex: "Female" },
  p14: { name: "Patrick Ssempala", no: "SH-0114", age: "62 y", sex: "Male" },
  p15: { name: "Christine Nankya", no: "SH-0115", age: "31 y", sex: "Female" },
  p16: { name: "Isaac Tumwine", no: "SH-0116", age: "2 y", sex: "Male" },
  p17: { name: "Margaret Anyango", no: "SH-0117", age: "55 y", sex: "Female" },
  p18: { name: "Ronald Kiggundu", no: "SH-0118", age: "38 y", sex: "Male" },
  p19: { name: "Lydia Namirembe", no: "SH-0119", age: "23 y", sex: "Female" },
  p20: { name: "Emmanuel Okot", no: "SH-0120", age: "16 y", sex: "Male" },
  p21: { name: "Winnie Babirye", no: "SH-0121", age: "44 y", sex: "Female" },
  p22: { name: "Godfrey Ouma", no: "SH-0122", age: "69 y", sex: "Male" },
  p23: { name: "Baby of Sylvia Nalwoga", no: "SH-0123", age: "6 wk", sex: "Female" },
};
/** Name, then the second identifier: every row and every confirmation carries both. */
export const ptLine = (id: string) => `${PTS[id]!.name} · ${PTS[id]!.no}`;
export const ptMore = (id: string) => `${PTS[id]!.no} · ${PTS[id]!.age} · ${PTS[id]!.sex}`;

export type SectionId = "chem" | "haem" | "ref";
export const SECTION_WORD: Record<SectionId, string> = {
  chem: "Clinical chemistry",
  haem: "Haematology",
  ref: "Referred",
};
/**
 * The bench sections a test can sit in: the three above, plus parasitology and serology, which run on the manual
 * bench (the catalogue proposal's sections; equipment keeps the three above).
 */
export type TestSection = SectionId | "para" | "sero";
export const TEST_SECTION_WORD: Record<TestSection, string> = {
  ...SECTION_WORD,
  para: "Parasitology",
  sero: "Serology",
};
export const TEST_SECTIONS: TestSection[] = ["haem", "chem", "para", "sero", "ref"];
export const ANALYSERS = [
  { id: "an1", name: "Chemistry analyser 1", section: "chem" as SectionId },
  { id: "an2", name: "Haematology analyser 1", section: "haem" as SectionId },
  { id: "man", name: "Manual bench", section: "haem" as SectionId },
  /** Ionised calcium is measured on whole blood at a blood gas analyser, not on the serum chemistry line. */
  { id: "bga", name: "Blood gas analyser 1", section: "chem" as SectionId },
] as const;
export type AnalyserId = (typeof ANALYSERS)[number]["id"];
export const analyser = (id: string) => ANALYSERS.find((a) => a.id === id)!;

/**
 * One result of a test. A numeric result is typed in its locked unit with its decimals; a coded result is picked
 * from `choices`, the catalogue proposal's answer list (sample, not signed), and `abnormal` lists the answers the
 * proposal marks abnormal. `when` makes a result needed only after other results took one of the given answers
 * (species only once parasites are seen; the HIV tie-breaker only after test 1 reactive and test 2 non-reactive).
 */
export interface Part {
  id: string;
  name: string;
  unit: string;
  dp: number;
  choices?: readonly string[];
  abnormal?: readonly string[];
  when?: readonly (readonly [string, readonly string[]])[];
}
/** Name, unit and decimals as the catalogue proposal gives them (sample, not signed). */
export interface Test {
  id: string;
  name: string;
  section: TestSection;
  on: AnalyserId;
  unit: string;
  dp: number;
  specimen: string;
  /** Sample stated time in minutes (the live lab's are signed per hospital). */
  stated: number;
  partner?: string;
  /** A whole test with several results: each with its own unit and decimals (catalogue proposal, sample). */
  parts?: Part[];
  /** A single coded result: its answer list and the answers marked abnormal (catalogue proposal, sample). */
  choices?: readonly string[];
  abnormal?: readonly string[];
}
/* ─── The high-volume tests of a regional referral hospital laboratory ──────────────────────────────── */

/*
 * Names, units, decimals, LOINC-matched results and the coded answer lists come from the catalogue proposal
 * (docs/lab/test-menu-v2/lab-catalogue-v2.json and its v1 concepts; sample, not signed). The HIV parts follow the
 * serial algorithm the proposal records from the Uganda 2022 consolidated guidelines: test 2 after a reactive
 * test 1, the tie-breaker after reactive then non-reactive; kits are never named. Stated times are sample.
 */
const RDT = ["Non-reactive", "Reactive", "Invalid (no control line), repeat"] as const;
const SEEN = ["Malaria parasites seen"] as const;
const DIP = (name: string, id: string, choices: readonly string[], normal: number): Part => ({
  id,
  name,
  unit: "",
  dp: 0,
  choices,
  abnormal: choices.slice(normal),
});
const FEW = ["Not seen", "+ (few)", "++ (moderate)", "+++ (many)"] as const;
const HPF = ["0–2", "3–5", "6–10", "11–20", "21–50", "> 50 (numerous, packed)"] as const;
const num = (id: string, name: string, unit: string, dp: number): Part => ({ id, name, unit, dp });
function COMMON_TESTS(): Test[] {
  const X9 = "×10⁹/L";
  return [
    {
      id: "cbc",
      name: "Full blood count",
      section: "haem",
      on: "an2",
      unit: X9,
      dp: 2,
      specimen: "EDTA whole blood",
      stated: 120,
      parts: [
        num("wbc", "White cell count", X9, 2),
        num("neut", "Neutrophils, absolute", X9, 2),
        num("lymph", "Lymphocytes, absolute", X9, 2),
        num("mono", "Monocytes, absolute", X9, 2),
        num("eos", "Eosinophils, absolute", X9, 2),
        num("baso", "Basophils, absolute", X9, 2),
        num("rbc", "Red blood cell count", "×10¹²/L", 2),
        num("hb", "Haemoglobin", "g/dL", 1),
        num("hct", "Haematocrit", "%", 1),
        num("mcv", "Mean cell volume", "fL", 1),
        num("mch", "Mean cell haemoglobin", "pg", 1),
        num("mchc", "Mean cell haemoglobin concentration", "g/dL", 1),
        num("rdw", "Red cell distribution width (CV)", "%", 1),
        num("plt", "Platelet count", X9, 0),
      ],
    },
    {
      id: "rft",
      name: "Urea, electrolytes and creatinine (RFTs)",
      section: "chem",
      on: "an1",
      unit: "mmol/L",
      dp: 0,
      specimen: "Serum",
      stated: 180,
      parts: [
        num("na", "Sodium", "mmol/L", 0),
        num("k", "Potassium", "mmol/L", 1),
        num("cl", "Chloride", "mmol/L", 0),
        num("urea", "Urea", "mmol/L", 1),
        num("crea", "Creatinine", "µmol/L", 0),
      ],
    },
    {
      id: "lft",
      name: "Liver function tests (LFTs)",
      section: "chem",
      on: "an1",
      unit: "U/L",
      dp: 0,
      specimen: "Serum",
      stated: 240,
      parts: [
        num("alt", "ALT", "U/L", 0),
        num("ast", "AST", "U/L", 0),
        num("alp", "Alkaline phosphatase", "U/L", 0),
        num("tbil", "Bilirubin, total", "µmol/L", 0),
        num("dbil", "Bilirubin, direct", "µmol/L", 1),
        num("alb", "Albumin", "g/L", 0),
      ],
    },
    {
      id: "rbg",
      name: "Random blood glucose (laboratory)",
      section: "chem",
      on: "an1",
      unit: "mmol/L",
      dp: 1,
      specimen: "Fluoride plasma",
      stated: 60,
    },
    {
      id: "fbg",
      name: "Fasting blood glucose",
      section: "chem",
      on: "an1",
      unit: "mmol/L",
      dp: 1,
      specimen: "Fluoride plasma",
      stated: 60,
    },
    {
      id: "bs",
      name: "Malaria blood smear (B/S for MPs)",
      section: "para",
      on: "man",
      unit: "",
      dp: 0,
      specimen: "Capillary or EDTA blood, thick and thin films",
      stated: 60,
      parts: [
        {
          id: "mp",
          name: "Malaria parasites",
          unit: "",
          dp: 0,
          choices: ["No malaria parasites seen", ...SEEN],
          abnormal: SEEN,
        },
        {
          id: "mpsp",
          name: "Plasmodium species seen",
          unit: "",
          dp: 0,
          choices: [
            "P. falciparum",
            "P. malariae",
            "P. ovale",
            "P. vivax",
            "P. knowlesi",
            "Species not determined",
          ],
          abnormal: [
            "P. falciparum",
            "P. malariae",
            "P. ovale",
            "P. vivax",
            "P. knowlesi",
            "Species not determined",
          ],
          when: [["mp", SEEN]],
        },
        { ...num("mpd", "Parasite density (asexual)", "per µL", 0), when: [["mp", SEEN]] },
      ],
    },
    {
      id: "mrdt",
      name: "Malaria rapid diagnostic test (mRDT)",
      section: "para",
      on: "man",
      unit: "",
      dp: 0,
      specimen: "Capillary blood",
      stated: 30,
      choices: [
        "Negative",
        "P. falciparum positive (Pf line only)",
        "Non-falciparum positive (Pan line only)",
        "Pf and Pan positive",
        "Invalid (no control line), repeat with a new RDT",
      ],
      abnormal: [
        "P. falciparum positive (Pf line only)",
        "Non-falciparum positive (Pan line only)",
        "Pf and Pan positive",
      ],
    },
    {
      id: "ure",
      name: "Urinalysis (urine R/E)",
      section: "para",
      on: "man",
      unit: "",
      dp: 0,
      specimen: "Fresh midstream urine",
      stated: 60,
      parts: [
        DIP(
          "Colour",
          "u_col",
          [
            "Pale yellow",
            "Yellow",
            "Amber, dark yellow",
            "Other",
            "Red, blood-stained",
            "Brown, cola",
          ],
          4,
        ),
        DIP("Appearance", "u_app", ["Clear", "Slightly turbid", "Turbid, cloudy"], 2),
        DIP("Leucocytes (dipstick)", "u_leu", ["Negative", "Trace", "1+", "2+", "3+"], 2),
        DIP("Nitrite (dipstick)", "u_nit", ["Negative", "Positive"], 1),
        DIP("Protein (dipstick)", "u_pro", ["Negative", "Trace", "1+", "2+", "3+", "4+"], 2),
        DIP(
          "Blood (dipstick)",
          "u_bld",
          ["Negative", "Trace, non-haemolysed", "Trace, haemolysed", "1+", "2+", "3+"],
          1,
        ),
        DIP("Glucose (dipstick)", "u_glu", ["Negative", "Trace", "1+", "2+", "3+", "4+"], 1),
        DIP("Ketones (dipstick)", "u_ket", ["Negative", "Trace", "1+", "2+", "3+"], 1),
        DIP("Bilirubin (dipstick)", "u_bil", ["Negative", "1+", "2+", "3+"], 1),
        DIP(
          "Urobilinogen (dipstick)",
          "u_ubg",
          ["0.2 mg/dL (normal)", "1 mg/dL (normal)", "2 mg/dL", "4 mg/dL", "8 mg/dL"],
          2,
        ),
        num("u_ph", "pH", "pH", 1),
        num("u_sg", "Specific gravity", "", 3),
        { ...DIP("Pus cells (microscopy)", "u_wbc", HPF, 2), unit: "per HPF" },
        { ...DIP("Red cells (microscopy)", "u_rbc", HPF, 2), unit: "per HPF" },
        DIP("Epithelial cells", "u_epi", FEW, 1),
        DIP(
          "Casts",
          "u_cast",
          [
            "None seen",
            "Hyaline casts",
            "Granular casts",
            "Red cell casts",
            "White cell casts",
            "Epithelial cell casts",
            "Waxy casts",
            "Fatty casts",
          ],
          2,
        ),
        DIP(
          "Crystals",
          "u_cry",
          [
            "None seen",
            "Calcium oxalate",
            "Uric acid",
            "Amorphous urates",
            "Amorphous phosphates",
            "Triple phosphate",
            "Other",
            "Cystine",
          ],
          7,
        ),
        DIP("Yeast cells", "u_yst", FEW, 1),
        DIP("Bacteria", "u_bac", FEW, 1),
        DIP("Trichomonas vaginalis", "u_tv", ["Not seen", "Seen"], 1),
      ],
    },
    {
      id: "hiv",
      name: "HIV rapid test (national algorithm)",
      section: "sero",
      on: "man",
      unit: "",
      dp: 0,
      specimen: "Capillary or EDTA blood",
      stated: 60,
      parts: [
        {
          id: "hiv1",
          name: "Test 1 (screening)",
          unit: "",
          dp: 0,
          choices: RDT,
          abnormal: ["Reactive"],
        },
        {
          id: "hiv2",
          name: "Test 2 (confirmatory)",
          unit: "",
          dp: 0,
          choices: RDT,
          abnormal: ["Reactive"],
          when: [["hiv1", ["Reactive"]]],
        },
        {
          id: "hiv3",
          name: "Test 3 (tie-breaker)",
          unit: "",
          dp: 0,
          choices: RDT,
          abnormal: ["Reactive"],
          when: [
            ["hiv1", ["Reactive"]],
            ["hiv2", ["Non-reactive"]],
          ],
        },
        {
          id: "hivr",
          name: "HIV test outcome",
          unit: "",
          dp: 0,
          choices: [
            "HIV negative",
            "HIV positive",
            "HIV inconclusive, retest after 14 days",
            "Second inconclusive, sample to UVRI",
            "Discrepant on verification retest, sample to UVRI",
          ],
          abnormal: [
            "HIV positive",
            "HIV inconclusive, retest after 14 days",
            "Second inconclusive, sample to UVRI",
            "Discrepant on verification retest, sample to UVRI",
          ],
        },
      ],
    },
    {
      id: "hbsag",
      name: "Hepatitis B surface antigen (HBsAg)",
      section: "sero",
      on: "man",
      unit: "",
      dp: 0,
      specimen: "Capillary blood or serum",
      stated: 60,
      choices: RDT,
      abnormal: ["Reactive"],
    },
    {
      id: "syph",
      name: "Syphilis rapid test (treponemal)",
      section: "sero",
      on: "man",
      unit: "",
      dp: 0,
      specimen: "Capillary blood or serum",
      stated: 60,
      choices: RDT,
      abnormal: ["Reactive"],
    },
  ];
}
export const TESTS: Test[] = [
  {
    id: "mg",
    name: "Magnesium",
    section: "chem",
    on: "an1",
    unit: "mmol/L",
    dp: 2,
    specimen: "Serum",
    stated: 120,
  },
  {
    id: "po4",
    name: "Phosphate",
    section: "chem",
    on: "an1",
    unit: "mmol/L",
    dp: 2,
    specimen: "Serum",
    stated: 120,
  },
  {
    id: "ca",
    name: "Ionised calcium",
    section: "chem",
    on: "bga",
    unit: "mmol/L",
    dp: 2,
    specimen: "Whole blood",
    stated: 60,
  },
  {
    id: "ldh",
    name: "Lactate dehydrogenase (LDH)",
    section: "chem",
    on: "an1",
    unit: "U/L",
    dp: 0,
    specimen: "Serum",
    stated: 240,
  },
  {
    id: "ck",
    name: "Creatine kinase (CK)",
    section: "chem",
    on: "an1",
    unit: "U/L",
    dp: 0,
    specimen: "Serum",
    stated: 240,
  },
  {
    id: "ua",
    name: "Uric acid",
    section: "chem",
    on: "an1",
    unit: "µmol/L",
    dp: 0,
    specimen: "Serum",
    stated: 240,
  },
  {
    id: "retic",
    name: "Reticulocyte count",
    section: "haem",
    on: "an2",
    unit: "%",
    dp: 1,
    specimen: "EDTA whole blood",
    stated: 180,
  },
  {
    id: "pcv",
    name: "Packed cell volume (PCV)",
    section: "haem",
    on: "man",
    unit: "%",
    dp: 0,
    specimen: "EDTA whole blood",
    stated: 60,
  },
  {
    id: "iron",
    name: "Iron studies",
    section: "chem",
    on: "an1",
    unit: "µmol/L",
    dp: 1,
    specimen: "Serum",
    stated: 240,
    parts: [
      { id: "fe", name: "Serum iron", unit: "µmol/L", dp: 1 },
      { id: "tibc", name: "Total iron-binding capacity (TIBC)", unit: "µmol/L", dp: 1 },
      { id: "tsat", name: "Transferrin saturation", unit: "%", dp: 0 },
      { id: "ferr", name: "Ferritin", unit: "ng/mL", dp: 1 },
    ],
  },
  {
    id: "pct",
    name: "Procalcitonin (PCT)",
    section: "ref",
    on: "man",
    unit: "µg/L",
    dp: 2,
    specimen: "Serum",
    stated: 4320,
    partner: "pc",
  },
  {
    id: "b12",
    name: "Vitamin B12",
    section: "ref",
    on: "man",
    unit: "ng/L",
    dp: 0,
    specimen: "Serum",
    stated: 7200,
    partner: "pc",
  },
  {
    id: "hbv",
    name: "Hepatitis B viral load (HBV DNA)",
    section: "ref",
    on: "man",
    unit: "IU/mL",
    dp: 0,
    specimen: "EDTA plasma",
    stated: 10080,
    partner: "pa",
  },
  /* Referral tests for the Uganda send-out mix (names from the catalogue proposal; stated times sample). */
  {
    id: "vl",
    name: "HIV-1 viral load",
    section: "ref",
    on: "man",
    unit: "per mL",
    dp: 0,
    specimen: "EDTA plasma",
    stated: 20160,
    partner: "pa",
  },
  {
    id: "eid",
    name: "HIV early infant diagnosis (DNA PCR)",
    section: "ref",
    on: "man",
    unit: "",
    dp: 0,
    specimen: "Dried blood spot",
    stated: 20160,
    partner: "pa",
  },
  {
    id: "tbc",
    name: "TB culture (MGIT / LJ)",
    section: "ref",
    on: "man",
    unit: "",
    dp: 0,
    specimen: "Sputum",
    stated: 60480,
    partner: "pd",
  },
  {
    id: "xpert",
    name: "GeneXpert MTB/RIF Ultra",
    section: "ref",
    on: "man",
    unit: "",
    dp: 0,
    specimen: "Sputum",
    stated: 4320,
    partner: "pd",
  },
  {
    id: "histo",
    name: "Histology (tissue biopsy)",
    section: "ref",
    on: "man",
    unit: "",
    dp: 0,
    specimen: "Tissue in formalin",
    stated: 20160,
    partner: "pe",
  },
  ...COMMON_TESTS(),
];
export const test = (id: string) => TESTS.find((t) => t.id === id)!;
export const WARDS = [
  "Medical ward 3",
  "Surgical ward 1",
  "Children's ward",
  "Medical outpatients",
  "Emergency unit",
  "Antenatal clinic",
];

/* ─── Specimens on the bench ─────────────────────────────────────────────────────────────────────── */

/**
 * The live worklist has To receive, To result and Preliminary; the desk splits To result into Received and On the
 * analyser, and Preliminary into To verify (a second look at what was typed) and To release (held at a gate).
 */
export type Stage =
  | "to_receive"
  | "received"
  | "analyser"
  | "verify"
  | "release"
  | "released"
  | "rejected";
export const STAGE_WORD: Record<Stage, string> = {
  to_receive: "To receive",
  received: "Received",
  analyser: "On the analyser",
  verify: "To verify",
  release: "To release",
  released: "Released",
  rejected: "Rejected",
};
export const BENCH_STAGES: Stage[] = ["to_receive", "received", "analyser", "verify", "release"];

/** `REJECTION_REASON_TEXT` in lib/emr/orders.ts: the ward sees the reason. */
export const REJECT_WORD = {
  haemolysed: "Haemolysed",
  clotted: "Clotted",
  insufficient: "Insufficient",
  unlabelled_or_mislabelled: "Unlabelled or mislabelled",
  wrong_container: "Wrong container",
  delayed: "Delayed",
  possible_wrong_sample: "Possible wrong sample (delta check)",
  /* The acceptance check at reception splits the label reason in two (lab-orders-data.ts). */
  unlabelled: "Unlabelled",
  mislabelled: "Mislabelled",
} as const;
export type RejectReason = keyof typeof REJECT_WORD;

/** The live delta outcomes (lib/lab/delta.ts, words from the delta panel). */
export const DELTA_WORD = {
  physiological_or_treatment: "Explained by the illness or its treatment",
  transfusion_or_dialysis: "Explained by a transfusion or dialysis",
  confirmed_same_patient: "Confirmed this patient's sample with the ward",
  contamination_suspected: "Contamination suspected",
  previous_specimen_suspect: "The previous specimen is the suspect one",
  recollect: "Hold and ask for a new sample",
  mislabel_confirmed: "Wrong sample confirmed (mislabel)",
} as const;
export type DeltaOutcome = keyof typeof DELTA_WORD;

/** The critical mark's check (lib/lab/criticals/marks.ts). */
export const CHECK_WORD = {
  repeated: "Repeated on the same specimen",
  checked_not_repeated: "Checked, not repeated",
  could_not_check: "Could not check",
} as const;
export type CheckKind = keyof typeof CHECK_WORD;
export const CANNOT_WORD = {
  not_enough_sample: "Not enough sample",
  analyser_down: "Analyser down",
  no_reagent: "No reagent",
  other: "Another reason",
} as const;

export interface Spec {
  id: string;
  pt: string;
  test: string;
  from: string;
  urgent?: boolean;
  /** An amber high-risk block from collection: the procedure must be followed (HR-1/2). */
  highRisk?: boolean;
  collected: string;
  /** The requesting clinician and the person who took the sample, when the seed names them. */
  orderedBy?: string;
  collectedBy?: string;
  received?: string;
  receivedBy?: string;
  loaded?: string;
  stage: Stage;
  value?: string;
  /** Each result of a whole test, by part id (the headline value is the first). */
  parts?: Record<string, string>;
  /** The patient's last results for this test, for the "Last time" column (sample). */
  last?: { at: string; values: Record<string, string> };
  /** The clinical question on the request, and the working diagnosis behind a logged reveal. */
  question?: string;
  diagnosis?: string;
  /** The ward was asked about this specimen (a delta, a label) from the bench. */
  asked?: { at: string; by: string; to: string };
  comment?: string;
  enteredBy?: string;
  entered?: string;
  verifiedBy?: string;
  /** The signed delta rule fired; the decision, once made. */
  delta?: { prev: string; prevAt: string; outcome?: DeltaOutcome; note?: string; by?: string };
  critical?: { check: CheckKind; why?: string; by: string };
  /** QC held this result; the lead's override, with the reason. */
  qcOverride?: { why: string; by: string };
  /** An instrument held this result (overdue PM or calibration, a failed reading); the lead's override. */
  eqOverride?: { why: string; by: string };
  released?: string;
  releasedBy?: string;
  rejected?: {
    reason: RejectReason;
    note?: string;
    by: string;
    at: string;
    /** How soon the ward is asked for a new sample. */
    recollect?: "urgent" | "routine";
  };
  downtimeForm?: string;
  amended?: { from: string; why: string; by: string; at: string; told?: string; part?: string };
  /** Minutes the specimen has waited since receipt (or collection, before receipt), at the desk's clock. */
  waited: number;
}

/**
 * Who asked for a specimen and who took it, by where it came from (invented demo staff). A specimen's own
 * `orderedBy` or `collectedBy` wins.
 */
const WARD_STAFF: Record<string, { orderer: string; collector: string; role: string }> = {
  "Children's ward": { orderer: "Dr Ruth Achieng", collector: "Nurse Agnes Nakato", role: "Nurse" },
  "Emergency unit": { orderer: "Dr Paul Kizza", collector: "Nurse Ivan Lubega", role: "Nurse" },
  "Medical outpatients": {
    orderer: "Dr Hellen Auma",
    collector: "Rose Namata",
    role: "Phlebotomist",
  },
  "Medical ward 3": { orderer: "Dr Joseph Mukasa", collector: "Nurse Mary Akot", role: "Nurse" },
  "Surgical ward 1": { orderer: "Dr Simon Ojok", collector: "Nurse Betty Apio", role: "Nurse" },
  "Antenatal clinic": {
    orderer: "Dr Annet Kyobe",
    collector: "Midwife Prossy Nalwoga",
    role: "Midwife",
  },
};
/** The cadre of each demo orderer (invented with the staff), so a call to them carries their role. */
const ORDERER_ROLE: Record<string, string> = {
  "Dr Ruth Achieng": "Medical officer",
  "Dr Paul Kizza": "Medical officer",
  "Dr Hellen Auma": "Consultant",
  "Dr Joseph Mukasa": "Consultant",
  "Dr Simon Ojok": "Medical officer",
  "Dr Annet Kyobe": "Medical officer",
};
/** The orderer's role, when the desk knows it. */
export const ordererRole = (name: string) => ORDERER_ROLE[name] ?? "";

export function specPeople(sp: Spec): { orderedBy: string; collectedBy: string; role: string } {
  const w = WARD_STAFF[sp.from] ?? { orderer: "Not recorded", collector: "Not recorded", role: "" };
  return {
    orderedBy: sp.orderedBy ?? w.orderer,
    collectedBy: sp.collectedBy ?? w.collector,
    role: sp.collectedBy ? "" : w.role,
  };
}

/* ─── Critical alerts ────────────────────────────────────────────────────────────────────────────── */

export interface Call {
  at: string;
  to: string;
  role: string;
  outcome: "reached" | "no_answer";
  readBack: boolean;
  by: string;
}
export interface Alert {
  id: string;
  spec: string;
  pt: string;
  test: string;
  value: string;
  /** 0 the orderer, 1 the department contacts, 2 the hospital contacts (ES-1..5). */
  level: 0 | 1 | 2;
  state: "open" | "acknowledged";
  raised: string;
  events: { at: string; what: string; by: string }[];
  calls: Call[];
  ack?: { by: string; at: string; how: "app" | "phone" };
  /** For a test with several results: which result is beyond the limit, and its unit. */
  part?: string;
  unit?: string;
}
/** What an alert says: the result's name, value and unit. */
export const alertResult = (a: Alert) => ({
  name: a.part ?? test(a.test).name,
  value: a.value,
  unit: a.unit ?? test(a.test).unit,
});
export const LEVEL_WORD = ["The orderer", "Department contacts", "Hospital contacts"] as const;

/* ─── Quality ────────────────────────────────────────────────────────────────────────────────────── */

export interface QcLevel {
  lot: string;
  /** Invented for the demo; a real lab sets its own target from its runs. */
  mean: number;
  sd: number;
  /** Use-by of the control lot (invented). */
  expires?: string;
}
/** A new control lot run beside the old one, unjudged, until its own target is set (WHO LQMS 7-3, Westgard). */
export interface QcCross {
  lot: string;
  expires: string;
  started: string;
  by: string;
  /** The new lot's values in the test's unit, per level, oldest first. */
  values: number[][];
}
export interface QcPlan {
  id: string;
  test: string;
  analyser: AnalyserId;
  levels: QcLevel[];
  when: string;
  rejects: RuleId[];
  warns: RuleId[];
  signed: boolean;
  /** The lab's own target is not set yet: the maker's range stands in. */
  provisional?: boolean;
  /** The last periodic review of this plan's QC data (ISO 15189 7.3.7.2 f). */
  reviewed?: { by: string; at: string; note?: string };
  crossover?: QcCross;
}
export type RunStatus = "passed" | "warning" | "failed";
export interface QcRun {
  id: string;
  plan: string;
  /** Days back from today: 0 is today. */
  day: number;
  at: string;
  by: string;
  /** Position against the target in SDs, one per level. */
  z: number[];
  /** What was typed, in the test's unit, when the desk recorded it. */
  values?: number[];
  /** The control lot of each level at the time of the run. */
  lots?: string[];
  status: RunStatus;
  rule?: string;
  /** Every rule the run broke, and why the deciding one fired, in words. */
  broken?: RuleId[];
  why?: string;
  /** The levels the deciding rule fired on (from 0); the chart names the rule on those points. */
  on?: number[];
  /** Results held when the run failed (specimen numbers). */
  held?: string[];
  /** For a failed run: what was done, and whether the hold is lifted. */
  fixed?: { what: string; by: string; cause?: string; at?: string };
}
export type QcStatus =
  | "passed"
  | "warning"
  | "failed"
  | "not_run_in_window"
  | "no_plan"
  | "provisional_target";
export const QC_WORD: Record<QcStatus, string> = {
  passed: "Passed",
  warning: "Warning",
  failed: "Failed, held",
  not_run_in_window: "Not run today",
  no_plan: "No QC plan",
  provisional_target: "Provisional target",
};
/** A panel sample of an EQA round: our result, and the scheme's assigned value and SD, or its grade. */
export interface EqaSample {
  id: string;
  test: string;
  ours?: number;
  assigned?: number;
  /** The scheme's SD for proficiency assessment, when it scores by z. */
  sdpa?: number;
  /** The scheme's own grade, when it grades instead of scoring by z. */
  grade?: ZBand;
}
export interface Eqa {
  id: string;
  scheme: string;
  round: string;
  tests: string[];
  due: string;
  /** Days from today to the due date (negative: past). */
  dueIn?: number;
  state: "to_run" | "submitted" | "scored";
  score?: ZBand;
  /** How the results went to the provider, and its reference. */
  sent?: string;
  /** A proficiency-testing round from a scheme, or an alternative assessment (ISO 15189 7.3.7.3 f). */
  kind?: "pt" | "alt";
  /** Why an alternative stands in for a scheme. */
  why?: string;
  samples?: EqaSample[];
  ranBy?: string;
  /** The nonconformity opened from this round. */
  nc?: string;
  reviewed?: { by: string; at: string; note: string };
}
export type NcSource =
  | "qc_reject"
  | "eqa_unacceptable"
  | "temperature"
  | "lot_rejected"
  | "equipment"
  | "mislabel"
  | "lost_referral"
  | "complaint"
  | "audit"
  | "by_hand";
export const NC_SOURCE_WORD: Record<NcSource, string> = {
  qc_reject: "QC run rejected",
  eqa_unacceptable: "EQA score unacceptable",
  temperature: "Temperature out of range",
  lot_rejected: "Lot rejected",
  equipment: "Equipment fault",
  mislabel: "Wrong sample confirmed",
  lost_referral: "Referral lost",
  complaint: "Complaint",
  audit: "Audit finding",
  by_hand: "Raised by hand",
};
export type NcPhase = "pre" | "analytical" | "post" | "management";
export const NC_PHASE_WORD: Record<NcPhase, string> = {
  pre: "Before testing",
  analytical: "Testing",
  post: "After testing",
  management: "Management system",
};
export type NcRisk = "low" | "medium" | "high";
export type ActionKind = "correction" | "corrective" | "preventive";
export const ACTION_WORD: Record<ActionKind, string> = {
  correction: "Correction",
  corrective: "Corrective",
  preventive: "Preventive",
};
export interface Nc {
  id: string;
  title: string;
  source: NcSource;
  found: string;
  by: string;
  owner: string | null;
  status: "open" | "resumption" | "closed";
  actions: { what: string; who: string; done: boolean; kind?: ActionKind; due?: string }[];
  /** Released results since the last good QC, each needing a decision (LB-1..4). */
  lookback?: { id: string; spec: string; decision?: "stands" | "repeat" | "amend" }[];
  phase?: NcPhase;
  risk?: NcRisk;
  /** The immediate action taken (ISO 15189 8.7.1 a). */
  immediate?: string;
  /** Testing halted and results withheld; the requester told (ISO 15189 7.5 c, f). */
  halted?: boolean;
  told?: boolean;
  /** The root cause, found before corrective action (SLIPTA 10.2). */
  cause?: { method: string; category: string; text: string; by: string };
  /** The effectiveness check before closure (ISO 15189 8.7.1 e). */
  verify?: { how: string; effective: boolean; by: string; at: string; note?: string };
  /** The run or round it came from. */
  link?: { kind: "run" | "eqa"; id: string };
}
/** A technologist's competency this cycle: the methods assessed (ISO 15189 6.2.2 note). */
export type CompMethod = "observe" | "records" | "worklogs" | "problem" | "blind" | "qc_eqa";
export const COMP_WORD: Record<CompMethod, string> = {
  observe: "Direct observation",
  records: "Recording and reporting",
  worklogs: "Work records",
  problem: "Problem solving",
  blind: "Blind or retested samples",
  qc_eqa: "QC and EQA review",
};
export interface Competency {
  name: string;
  role: string;
  area: string;
  done: CompMethod[];
  due: string;
  /** Past its due date. */
  overdue?: boolean;
  last?: string;
}
/** An internal audit of one SLIPTA section (points from the SLIPTA checklist v2:2015). */
export interface InternalAudit {
  id: string;
  section: string;
  points: number;
  last: string;
  next: string;
  findings: number;
}
export interface Device {
  id: string;
  name: string;
  ward: string;
  lastCheck: string;
  due: boolean;
  blocked: boolean;
}
export interface Operator {
  name: string;
  ward: string;
  status: "valid" | "grace" | "lapsed";
  until: string;
}

/* ─── Equipment and stock ────────────────────────────────────────────────────────────────────────── */

export type LogKind = "maintenance" | "calibration" | "temperature" | "repair" | "error";
/** In service and down are the instrument's state; awaiting verification and retired are workflow (ISO 6.4.7 k). */
export type EqState = "in_service" | "down" | "pending" | "retired";
export type EqType =
  | "analyser"
  | "centrifuge"
  | "cold"
  | "incubator"
  | "microscope"
  | "safety"
  | "measure"
  | "power";
/** How often a task comes round (WHO LQMS 3-3: daily, weekly and monthly tasks; the maker's manual governs). */
export type Every = "daily" | "weekly" | "monthly" | "six_monthly" | "annual";
/** Who does it (MoH equipment guidelines 2024, 4.3): the user, the engineer, or the maker under contract. */
export type EqWho = "user" | "engineer" | "maker";
export interface PmTask {
  what: string;
  every: string;
  due: string;
  overdue?: boolean;
  freq?: Every;
  who?: EqWho;
  /** Days from today to the due date in the sample; negative is overdue. */
  dueIn?: number;
  last?: string;
}
export interface CalRecord {
  at: string;
  kind: "maker" | "external" | "in_house";
  by: string;
  cert?: string;
  trace: string;
  passed: boolean;
  reviewedBy?: string;
}
export interface EqFault {
  id: string;
  at: string;
  what: string;
  /** Minutes out of service; an open fault counts to now in the sample. */
  mins: number;
  open: boolean;
  ticket?: string;
  engineer?: string;
  fixed?: string;
  back?: string;
  /** This month's downtime counts toward uptime. */
  month: boolean;
}
export interface Equipment {
  id: string;
  name: string;
  kind: string;
  section: SectionId;
  analyser?: AnalyserId;
  state: EqState;
  downWhy?: string;
  schedule: PmTask[];
  logs: { at: string; kind: LogKind; what: string; by: string }[];
  /** A fridge or incubator: the reading the person typed, and whether it was inside the band on its label. */
  temps?: { slot: "am" | "pm"; value: string; inBand: boolean; by: string }[];
  type?: EqType;
  make?: string;
  serial?: string;
  asset?: string;
  location?: string;
  /** How the lab holds it (MoH equipment guidelines 2024, 3.7). */
  held?: "purchase" | "placement" | "donation" | "lease";
  received?: string;
  condition?: "new" | "used" | "reconditioned";
  warrantyTo?: string;
  warrantyOk?: boolean;
  contract?: { who: string; ref: string; until: string };
  firmware?: string;
  /** Verification before use (ISO 6.4.3). */
  verified?: { at: string; how: string; by: string };
  calEvery?: string;
  calDue?: string;
  calDueIn?: number;
  cals?: CalRecord[];
  faults?: EqFault[];
  /** The storage band and where it comes from; the reading is checked against it. */
  band?: { lo: number; hi: number; source: string };
  tempDays?: { day: string; am: string; pm: string; out?: boolean }[];
  retired?: { at: string; why: string; by: string };
}
export type StockKind = "reagent" | "control" | "calibrator" | "consumable";
export const KIND_WORD: Record<StockKind, string> = {
  reagent: "Reagents",
  control: "Controls",
  calibrator: "Calibrators",
  consumable: "Consumables",
};
/** Storage bands from the EMHS Manual 2023, 10.2.5 (cool 25 ± 5 °C, cold 2–8 °C, frozen −20 °C and below). */
export type StoreAt = "cool" | "cold" | "frozen";
export const STORE_WORD: Record<StoreAt, string> = {
  cool: "Cool, 25 ± 5 °C",
  cold: "Cold chain, 2–8 °C",
  frozen: "Frozen, −20 °C or below",
};
/** One row of an item's stock card (bin card): a receipt, issue, loss, count or redistribution. */
export interface BinRow {
  at: string;
  kind: "received" | "issued" | "loss" | "count" | "redistributed";
  /** Signed: in is positive, out negative; a count is the difference it found. */
  qty: number;
  lot?: string;
  /** Delivery note, voucher or form number. */
  ref?: string;
  /** Physical balance after the row, in the item's unit. */
  balance: number;
  by: string;
  note?: string;
  /** A loss's cause, for the expiry and wastage report. */
  why?: "expired" | "damaged" | "temperature" | "other";
}
export interface StockItem {
  id: string;
  name: string;
  kind: StockKind;
  unit: string;
  /** Sample reorder level, in the item's unit. */
  reorder: number;
  useWeek: number;
  for: string[];
  /** Tests one unit gives, as printed on the pack (sample). */
  testsPer?: number;
  store: StoreAt;
  /** Issued to the bench in each of the last six months, oldest first (sample). */
  issued: number[];
  /** Days out of stock in the current two-month cycle. */
  daysOut: number;
  /** The lab's own lower maximum, in months, for a short shelf life. */
  maxMonths?: number;
  lastCount?: { at: string; by: string };
  bin: BinRow[];
}
export type LotState =
  | "received"
  | "in_acceptance"
  | "accepted"
  | "in_use"
  | "finished"
  | "quarantined";
export const LOT_WORD: Record<LotState, string> = {
  received: "Received",
  in_acceptance: "In acceptance",
  accepted: "Accepted",
  in_use: "In use",
  finished: "Finished",
  quarantined: "Quarantined",
};
export interface Lot {
  id: string;
  item: string;
  lot: string;
  expires: string;
  /** Months to expiry, for first-expiry-first-out. */
  months: number;
  qty: number;
  state: LotState;
  note?: string;
  /** Where it came from and the delivery note, as received. */
  from?: string;
  /** ISO 15189 6.6.7 records: received, condition on arrival, first use, out of service. */
  receivedAt?: string;
  receivedBy?: string;
  /** The reading typed on arrival, for a cold-chain item. */
  arrivalTemp?: string;
  /** Arrived outside its storage band. */
  excursion?: boolean;
  firstUse?: string;
  outAt?: string;
  /** The order request it arrived against. */
  order?: string;
}

/* ─── Order requests ─────────────────────────────────────────────────────────────────────────────── */

export type StockSupplier = "nms" | "jms" | "partner" | "redistribution";
export const SUPPLIER_WORD: Record<StockSupplier, string> = {
  nms: "National Medical Stores",
  jms: "Joint Medical Store",
  partner: "Partner or donor",
  redistribution: "Another facility",
};
export interface StockOrder {
  id: string;
  at: string;
  by: string;
  supplier: StockSupplier;
  /** The facility it comes from, for a redistribution. */
  fromFacility?: string;
  urgency: "routine" | "emergency";
  why?: string;
  /** The bimonthly cycle it belongs to. */
  cycle: string;
  lines: { item: string; qty: number }[];
  /** Received so far, by item. */
  got: Record<string, number>;
  state: "sent" | "part" | "received";
  notes: string[];
}
/**
 * Stock levels in months of AMC. Min 2 and max 4 are the MoH's (EMHS Manual 2023, table 9); the emergency order
 * point and the short-expiry window on the shelf are the lab's own settings.
 */
export interface StockPolicy {
  min: number;
  max: number;
  eop: number;
  /** Expiring within this many months is short-dated (EMHS 18.2: three months). */
  short: number;
  /** Reject on arrival with less than this many months left (EMHS 5.3.3: three for lab supplies). */
  rejectBelow: number;
  cycle: string;
  nextOrder: string;
}

/* ─── Send-outs, downtime, sign-offs, audit ──────────────────────────────────────────────────────── */

export type SoStage = "to_refer" | "on_manifest" | "out" | "back";
export const SO_WORD: Record<SoStage, string> = {
  to_refer: "To refer",
  on_manifest: "On a manifest",
  out: "Out",
  back: "Back",
};
export interface SendOut {
  id: string;
  spec: string;
  pt: string;
  test: string;
  partner: string;
  stage: SoStage;
  formNo?: string;
  manifest?: string;
  sent?: string;
  due: string;
  overdue?: boolean;
  events: { at: string; what: string; by: string }[];
  result?: { value: string; unit: string; range: string; checkedBy: string; by: string };
  /** Send-outs (lab-sendouts-data.ts): route, signed hand-overs, transit reading, problems, who pays. */
  route?: Route;
  custody?: Custody[];
  transit?: Transit;
  problem?: SoProblem;
  payer?: Payer;
  backVia?: BackVia;
  recollectOf?: string;
  filed?: boolean;
}
export interface Manifest {
  id: string;
  partner: string;
  items: string[];
  state: "open" | "sealed" | "handed_over" | "received";
  prints: number;
  courier?: string;
  /** Signed in at the hub, and received at the partner (who signed, their reference). */
  hub?: { at: string; signed: string };
  received?: { at: string; signed: string; ref: string };
}
export interface Unmatched {
  id: string;
  partner: string;
  ref: string;
  test: string;
  nameOnReport: string;
  arrived: string;
  resolved?: string;
}
export interface Partner {
  id: string;
  name: string;
  tests: string[];
  contact: string;
  signed: boolean;
  /** Kind, route, agreed targets, the last 90 days and EQA status (lab-sendouts-data.ts; demo figures). */
  mon?: PartnerMon;
}
export interface Connection {
  id: string;
  name: string;
  kind: string;
  state: "connected" | "waiting" | "not_paired";
  last: string;
}
export interface DowntimePeriod {
  id: string;
  from: string;
  to: string | null;
  why: string;
  by: string;
  /** Network, power, Tether or another cause. */
  cause?: "network" | "power" | "tether" | "other";
  /** Declared live from the desk: the continuity scenario, who was told, who ended it, and the closing summary. */
  scenario?: Scenario;
  told?: string[];
  declaredBy?: string;
  endedBy?: string;
  closing?: Closing;
}
/** A numbered paper form: blank in stock, filled during a downtime and waiting to be typed in, entered, or void. */
export interface PaperForm {
  no: string;
  state: "reserved" | "to_enter" | "entered" | "voided" | "issued";
  /** The downtime it was used in. */
  period?: string;
  test?: string;
  /** What is written on the form, kept as written: the hospital number and the form's own times. */
  written?: { no: string; collected: string; received: string; released: string };
  spec?: string;
  /** The second person's check of what was typed in against this form. */
  check?: PaperCheck;
}
/** A practice downtime: what was practised, how long the paper routine ran, and what went wrong. */
export interface Drill {
  id: string;
  at: string;
  by: string;
  note: string;
  scenario?: string;
  mins?: number;
  gaps?: string[];
}
export interface SignItem {
  id: string;
  group: string;
  title: string;
  author: string;
  second: string;
  effect: string;
  signed?: string;
  /** The second signer's signature: the change is in effect. */
  done?: string;
  /** Sent back to the author with a reason; signatures so far are cleared. */
  returned?: { by: string; why: string };
  /** A test-menu range draft (its result key): put in effect when the second signer signs. */
  range?: string;
}
export interface Audit {
  id: string;
  /** Days back from today: 0 is today. */
  day: number;
  at: string;
  who: string;
  cat:
    | "Bench"
    | "Criticals"
    | "Quality"
    | "Equipment"
    | "Stock"
    | "Send-outs"
    | "Downtime"
    | "Reports"
    | "Set-up"
    | "Transfusion";
  action: string;
  details: string;
}

export interface LabState {
  seq: number;
  role: Role;
  sim: number;
  specs: Spec[];
  alerts: Alert[];
  plans: QcPlan[];
  runs: QcRun[];
  eqa: Eqa[];
  ncs: Nc[];
  devices: Device[];
  operators: Operator[];
  competency: Competency[];
  audits: InternalAudit[];
  equipment: Equipment[];
  items: StockItem[];
  lots: Lot[];
  orders: StockOrder[];
  stockPolicy: StockPolicy;
  sendouts: SendOut[];
  manifests: Manifest[];
  unmatched: Unmatched[];
  partners: Partner[];
  connections: Connection[];
  /** Partner invoices for the monthly fee reconciliation (lab-sendouts-data.ts; demo). */
  soInvoices?: SoInvoice[];
  downtime: DowntimePeriod[];
  forms: PaperForm[];
  drills: Drill[];
  /** Downtime's continuity plans, kit, offline queue and sync (lab-downtime-data.ts). */
  dt: DtState;
  signs: SignItem[];
  hmis: {
    month: string;
    state: "draft" | "checked" | "signed" | "exported";
    hand: Record<string, number>;
    revision: number;
    /** The HMIS page (lab-hmis*.ts): months closed, the day each month was sent, outliers reviewed, 033b weeks sent. */
    closed?: string[];
    sent?: Record<string, string>;
    reviewed?: string[];
    weekly?: Record<string, string>;
  };
  prints: { at: string; what: string; by: string }[];
  audit: Audit[];
  /** The hospital's test menu, profiles and level (Set-up, the lead's). */
  menu: MenuState;
  /** The receipt that can still be undone (within 5 minutes). */
  undo?: { id: string; at: string };
  /** The blood transfusion laboratory (lab-transfusion-data.ts). */
  tx: TxState;
  /** Microbiology: cultures in progress and this year's past isolates (lab-micro-data.ts). */
  micro: MicroState;
  /** Ward orders, collection, labels and the acceptance check (lab-orders-data.ts). */
  pre: PreState;
  /** Equipment beyond the register: users, modules, decontamination, spares, LIS, power, rooms. */
  eqx?: EqExtra;
  /** Stock, part two: lot traceability, opened lots, tests against kits, cost (lab-stock-x.ts). */
  stockx: StockX;
  /** Kit controls, the SOP register, management review and SLIPTA (lab-quality-qm.ts). */
  qm: QmState;
  /** The staff rota: shifts, benches, leave, training, swaps and its change history (lab-schedule-data.ts). */
  sched?: SchedState;
  /** Sample storage: units, kept samples, retrievals and disposals (lab-storage-data.ts). */
  store: StoreState;
}

/* ─── Rules the desk computes from the sample (no number from a signed set) ──────────────────────── */

/** A plan's runs oldest first: by day back, then time, then the order they were recorded. */
export const runsInOrder = (runs: readonly QcRun[], plan: string) =>
  runs
    .map((r, i) => ({ r, i }))
    .filter((x) => x.r.plan === plan)
    .sort((a, b) => b.r.day - a.r.day || a.r.at.localeCompare(b.r.at) || a.i - b.i)
    .map((x) => x.r);

/**
 * Westgard multirule over SD positions (lab-westgard.ts). Across-run rules read the plan's accepted runs before this
 * one. Which rules reject and which warn is the plan's.
 */
export function evaluate(
  plan: QcPlan,
  history: QcRun[],
  z: number[],
): { status: RunStatus; rule?: string; why?: string; on?: number[]; broken: RuleId[] } {
  const before = runsInOrder(history, plan.id)
    .filter((r) => r.status !== "failed")
    .map((r) => r.z);
  const broken = westgard(z, before);
  const v = judge(broken, plan.rejects, plan.warns);
  return { ...v, broken: broken.map((b) => b.rule) };
}

export const lastRun = (s: LabState, planId: string): QcRun | undefined =>
  runsInOrder(s.runs, planId).at(-1);

export function qcStatus(s: LabState, planId: string | undefined): QcStatus {
  if (!planId) return "no_plan";
  const plan = s.plans.find((p) => p.id === planId)!;
  const r = lastRun(s, planId);
  if (r?.status === "failed" && !r.fixed) return "failed";
  if (!r || r.day > 0) return "not_run_in_window";
  if (plan.provisional) return "provisional_target";
  return r.status === "warning" ? "warning" : "passed";
}
export const planFor = (s: LabState, testId: string) => s.plans.find((p) => p.test === testId);
/** A test is held while its QC failed and the run is not fixed (QH-1). */
export const qcHeld = (s: LabState, testId: string) =>
  qcStatus(s, planFor(s, testId)?.id) === "failed" || kitHeld(s, testId);
export const analyserDown = (s: LabState, id: string) =>
  s.equipment.some((e) => e.analyser === id && e.state === "down");

/** The four gates the live bench shows before a release ("Before release"). */
export function gates(s: LabState, sp: Spec) {
  const t = test(sp.test);
  const held = qcHeld(s, t.id) && !sp.qcOverride;
  const st = qcStatus(s, planFor(s, t.id)?.id);
  const vals: Record<string, string> = sp.parts ?? (sp.value ? { main: sp.value } : {});
  const hits = (t.parts ?? [{ id: "main", name: t.name }])
    .filter((p) => critHit(t.parts ? p.id : t.id, vals[p.id] ?? "", s.menu.ranges))
    .map((p) => p.name);
  return [
    {
      id: "units",
      label: "Units",
      ok: true,
      word: t.parts
        ? "Fixed by the test for each result"
        : t.choices
          ? "A word from the test's own list"
          : `Fixed by the test: ${t.unit}`,
    },
    {
      id: "qc",
      label: "QC",
      ok: !held,
      word: sp.qcOverride
        ? `Overridden by ${sp.qcOverride.by}: ${sp.qcOverride.why}`
        : held
          ? "To follow: held for quality control"
          : t.on === "man"
            ? kitWord(s, t.id)
            : QC_WORD[st],
    },
    {
      id: "delta",
      label: "Delta",
      ok: !sp.delta || !!sp.delta.outcome,
      word: !sp.delta
        ? "No signed delta rule fired"
        : sp.delta.outcome
          ? DELTA_WORD[sp.delta.outcome]
          : "The signed rule fired: decide first",
    },
    {
      id: "critical",
      label: "Critical",
      ok: !hits.length || !!sp.critical,
      word: sp.critical
        ? `Marked critical · ${CHECK_WORD[sp.critical.check].toLowerCase()}`
        : hits.length
          ? `Beyond the critical limit: ${hits.join(", ")}. Mark it critical to phone it`
          : "Within the signed critical limits",
    },
    ...equipmentGates(s, sp, t, ROLE_NAME[s.role]),
    ...paperGate(s, sp),
  ];
}

/** Late against the test's stated time, in minutes over (0 when not late). */
export const lateBy = (sp: Spec) => Math.max(0, sp.waited - test(sp.test).stated);

/** Every act goes to the audit trail. */
export function log(d: LabState, who: string, cat: Audit["cat"], action: string, details: string) {
  d.seq += 1;
  d.audit.unshift({ id: `au${d.seq}`, day: 0, at: NOW.time, who, cat, action, details });
}

/* ─── Stock levels (EMHS Manual 2023, table 9) ───────────────────────────────────────────────────── */

export const USABLE_LOT: readonly LotState[] = ["accepted", "in_use"];
export const HELD_LOT: readonly LotState[] = ["received", "in_acceptance", "quarantined"];
export type StockFlag = "out" | "eop" | "min" | "over" | "expiring" | "held" | "excursion";

/** One item's levels: usable on hand, adjusted AMC, months of stock, min, max and EOP as quantities. */
export function stockOf(s: LabState, it: StockItem) {
  const p = s.stockPolicy;
  const lots = s.lots.filter((l) => l.item === it.id && l.state !== "finished");
  const usable = lots.filter((l) => USABLE_LOT.includes(l.state) && l.qty > 0);
  const onHand = usable.reduce((n, l) => n + l.qty, 0);
  const physical = lots.reduce((n, l) => n + l.qty, 0);
  const used2 = it.issued.slice(-2).reduce((n, v) => n + v, 0);
  /** (Quantity used in the 2 months × 30) ÷ (60 − days out of stock). */
  const amc = used2 ? (used2 * 30) / Math.max(1, 60 - it.daysOut) : 0;
  const maxM = it.maxMonths ?? p.max;
  const minM = Math.min(p.min, maxM / 2);
  const q = (m: number) => Math.ceil(amc * m);
  const minQ = q(minM);
  const maxQ = q(maxM);
  const eopQ = q(Math.min(p.eop, minM));
  const months = amc ? onHand / amc : null;
  const onOrder = s.orders
    .filter((o) => o.state !== "received")
    .reduce((n, o) => {
      const line = o.lines.find((l) => l.item === it.id);
      return n + (line ? Math.max(0, line.qty - (o.got[it.id] ?? 0)) : 0);
    }, 0);
  const next = [...usable].sort((a, b) => a.months - b.months)[0];
  const expiring = usable.filter((l) => l.months <= p.short);
  const flags: StockFlag[] = [];
  if (amc && onHand === 0) flags.push("out");
  else if (amc && onHand < eopQ) flags.push("eop");
  else if (amc && onHand < minQ) flags.push("min");
  if (amc && onHand > maxQ) flags.push("over");
  if (expiring.length) flags.push("expiring");
  if (lots.some((l) => HELD_LOT.includes(l.state))) flags.push("held");
  if (lots.some((l) => l.excursion)) flags.push("excursion");
  return {
    lots,
    onHand,
    physical,
    amc,
    used2,
    maxM,
    minM,
    minQ,
    maxQ,
    eopQ,
    months,
    onOrder,
    next,
    expiring,
    flags,
    tests: it.testsPer ? onHand * it.testsPer : null,
    /** Quantity to order = maximum stock − stock on hand, less what is already on order. */
    suggest: Math.max(0, maxQ - onHand - onOrder),
  };
}
export type StockLevels = ReturnType<typeof stockOf>;

/* ─── The desk's context and the dialog it has open ──────────────────────────────────────────────── */

export type Ask =
  | null
  | { kind: "start" }
  | { kind: "receive"; id?: string }
  | { kind: "reject"; id: string }
  | { kind: "load"; ids: string[] }
  | { kind: "result"; id: string; vals?: Record<string, string>; crit?: boolean }
  | { kind: "verify"; id: string }
  | { kind: "release"; id: string }
  | { kind: "delta"; id: string; out?: DeltaOutcome }
  | { kind: "override"; id: string }
  | { kind: "amend"; id: string }
  | { kind: "call"; id: string }
  | { kind: "unreached"; id: string }
  | { kind: "period" }
  | { kind: "forms" }
  | { kind: "drill" }
  | { kind: "dt"; act: DtAct; id?: string }
  | { kind: "send"; id: string }
  | { kind: "seal"; id: string }
  | { kind: "back"; id: string }
  | { kind: "match"; id: string }
  /** Send-out acts (lab-sendouts-dialogs.tsx): handover, hub, receive, lost, reject, close, eqa, invoice. */
  | { kind: "so"; act: string; id: string }
  | { kind: "qcrun"; plan?: string }
  | { kind: "qcplan" }
  | { kind: "qcfix"; id: string }
  | { kind: "eqa"; id: string }
  | { kind: "nc"; source?: NcSource; title?: string }
  | { kind: "lookback"; id: string }
  | { kind: "qclot"; plan: string }
  | { kind: "qctarget"; plan: string }
  | { kind: "qcreview"; ids: string[] }
  | { kind: "eqareview"; id: string }
  | { kind: "nccause"; id: string }
  | { kind: "ncverify"; id: string }
  | { kind: "competency"; name: string }
  | { kind: "eqlog"; id: string; log?: LogKind }
  | { kind: "eqdown"; id: string }
  | { kind: "eqpm"; ids: string[] }
  | { kind: "eqcal"; id: string }
  | { kind: "eqtemp"; id: string }
  | { kind: "eqadd" }
  | { kind: "eqretire"; id: string }
  | { kind: "eqoverride"; id: string }
  | { kind: "equser"; id: string; name?: string }
  | { kind: "eqdecon"; id: string }
  | { kind: "eqmodule"; id: string; module: string }
  | { kind: "eqpower" }
  | { kind: "eqroom"; room?: string }
  | { kind: "stockin"; order?: string }
  | { kind: "issue"; item: string }
  | { kind: "count"; items: string[] }
  | { kind: "accept"; lot: string }
  | { kind: "order"; items?: string[] }
  | { kind: "stock_item"; item: string }
  | { kind: "redistribute"; item: string }
  | { kind: "sign"; id: string }
  | { kind: "return"; id: string }
  | { kind: "setting"; id: string }
  | { kind: "propose"; rule: string }
  | { kind: "menu_test"; id: string }
  | { kind: "menu_start" }
  | { kind: "menu_add"; q?: string }
  | { kind: "menu_profile"; id?: string }
  | { kind: "menu_range"; test: string; i: number }
  | { kind: "report"; id: string }
  | TxAsk
  | StockXAsk
  | QmAsk
  | SchedAsk

  /** Microbiology acts on a culture (lab-micro-dialogs.tsx): gram, flag, plate, id, ast, prelim, final, call. */
  | { kind: "micro"; act: string; id: string; iso?: string }
  /** The lab request form (lab-request.tsx). */
  | { kind: "lab_request" }
  | PreAsk
  | StoreAsk;

export interface LabDesk {
  s: LabState;
  mut: (fn: (d: LabState) => void) => void;
  say: (text: string) => void;
  go: (p: Page, view?: string) => void;
  view: (p: Page, first: string) => string;
  setView: (p: Page, v: string) => void;
  ask: Ask;
  setAsk: (a: Ask) => void;
  role: Role;
  me: string;
  lead: boolean;
}
export const LabContext = createContext<LabDesk | null>(null);
export function useLab(): LabDesk {
  const v = useContext(LabContext);
  if (!v) throw new Error("useLab outside the lab desk");
  return v;
}
