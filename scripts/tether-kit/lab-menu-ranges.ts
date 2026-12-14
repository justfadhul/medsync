/**
 * Reference ranges and critical limits for the test menu's results, prefilled for the prototype of a working lab.
 * Every number is copied from a published document and carries its source; none is invented:
 *
 * - Reference ranges: Leeds Teaching Hospitals Blood Sciences Reference Range Database (BSHC-REC-317a, version
 *   3.20, 2026), which names its own origin per analyte (Pathology Harmony, CALIPER, maker's inserts, local
 *   studies); transferrin saturation from the Maidstone and Tunbridge Wells adult biochemistry ranges (2025).
 * - Critical limits: The Royal College of Pathologists, "The communication of critical and unexpected pathology
 *   results" (G158, version 2, May 2026), Appendix A (clinical biochemistry, adults, cut points ≤ and ≥) and
 *   Table B1 (haematology, < and >). Only limits given as a number in the result's own unit are entered.
 *
 * A row matches a catalogue result by its LOINC code (by name when the result has none) and only when the units
 * are the same. Where the source writes the same unit another way (µg/L for ng/mL, kU/L for U/mL, mU/L for
 * mIU/L) the row says so in `srcUnit`. Haemoglobin, MCHC and haematocrit change by an exact factor (g/L ÷ 10,
 * L/L × 100) and say so in their source line; any other unit difference (ng/L against pmol/L, mmol/mol against %)
 * is left unfilled. Age bands are read as the source prints them: a band whose top is the next band's bottom ends
 * there; integer bands such as "5-9 yrs" then "10-14 yrs" include the whole top year. Sample, not CSO-signed.
 */

export type AgeUnit = "days" | "weeks" | "months" | "years";
export type Sex = "any" | "F" | "M";
export interface Age {
  n: number;
  u: AgeUnit;
}
export interface RefBand {
  sex: Sex;
  /** Inclusive. */
  from?: Age;
  /** Exclusive. */
  to?: Age;
  /** As printed, so the source's precision is kept. */
  lo?: string;
  hi?: string;
  /** An upper limit only that includes its value (≤); otherwise "<". */
  le?: boolean;
}
export interface Crit {
  lo?: string;
  hi?: string;
  /** Phoned at the limit itself (≤ and ≥), or only beyond it (< and >). */
  incl: boolean;
}
export interface RangeSet {
  bands: RefBand[];
  /** Where the bands come from; "" when there are none. */
  source: string;
  crit?: Crit;
  critSource?: string;
}
interface Row {
  loinc: string;
  name: string;
  unit: string;
  /** The source's spelling of the same unit, when it differs. */
  srcUnit?: string;
  set: RangeSet;
}

export const LEEDS = "Leeds Blood Sciences v3.20 (2026)";
export const RCPATH = "RCPath G158 v2 (May 2026)";
const MTW = "Maidstone and Tunbridge Wells adult ranges (2025)";

const d = (n: number): Age => ({ n, u: "days" });
const w = (n: number): Age => ({ n, u: "weeks" });
const m = (n: number): Age => ({ n, u: "months" });
const y = (n: number): Age => ({ n, u: "years" });
/** A band: low and high as printed ("" for none), then sex, ages and ≤. */
const b = (lo: string, hi: string, x: Partial<RefBand> = {}): RefBand => ({
  sex: "any",
  ...(lo ? { lo } : {}),
  ...(hi ? { hi } : {}),
  ...x,
});
const F = (lo: string, hi: string, x: Partial<RefBand> = {}) => b(lo, hi, { ...x, sex: "F" });
const M = (lo: string, hi: string, x: Partial<RefBand> = {}) => b(lo, hi, { ...x, sex: "M" });
const ab = (from?: Age, to?: Age) => ({ ...(from ? { from } : {}), ...(to ? { to } : {}) });

/** Adult biochemistry cut points (≤ low, ≥ high). */
const bio = (lo: string, hi: string, note = ""): Pick<RangeSet, "crit" | "critSource"> => ({
  crit: { ...(lo ? { lo } : {}), ...(hi ? { hi } : {}), incl: true },
  critSource: `${RCPATH}, Appendix A, adults${note ? `; ${note}` : ""}`,
});
/** Haematology criteria (< low, > high). */
const haem = (lo: string, hi: string, note = ""): Pick<RangeSet, "crit" | "critSource"> => ({
  crit: { ...(lo ? { lo } : {}), ...(hi ? { hi } : {}), incl: false },
  critSource: `${RCPATH}, Table B1${note ? `; ${note}` : ""}`,
});
const L = (origin: string) => `${LEEDS} (${origin})`;
const HM = L("Hall and Malia; Hinchcliffe and Lilleyman for children");

const ROWS: Row[] = [
  /* ─── Haematology ─────────────────────────────────────────────────────────────────────────────── */
  /* Exact-factor unit changes only (g/L ÷ 10 to g/dL, L/L × 100 to %); said in the source line. */
  {
    loinc: "718-7",
    name: "Haemoglobin",
    unit: "g/dL",
    set: {
      source: `${HM}; g/L ÷ 10`,
      bands: [
        b("13.0", "20.6", ab(undefined, d(14))),
        b("9.5", "14.0", ab(w(2), w(13))),
        b("10.5", "14.0", ab(w(13), y(1))),
        b("11.5", "15.0", ab(y(1), y(16))),
        F("12.0", "16.0", ab(y(16))),
        M("13.0", "18.0", ab(y(16))),
      ],
      ...haem("5.0", "", "< 50 g/L ÷ 10"),
    },
  },
  {
    loinc: "786-4",
    name: "Mean cell haemoglobin concentration",
    unit: "g/dL",
    set: { source: `${HM}; g/L ÷ 10`, bands: [b("32.0", "35.0")] },
  },
  ...(["4544-3", "4545-0"] as const).map((loinc) => ({
    loinc,
    name: loinc === "4544-3" ? "Haematocrit" : "Packed cell volume (spun, microhaematocrit)",
    unit: "%",
    set: {
      source: `${HM}; L/L × 100`,
      bands: [
        b("42", "60", ab(undefined, w(2))),
        b("32", "44", ab(w(2), w(14))),
        b("33", "44", ab(w(14), y(1))),
        b("36", "44", ab(y(1), y(5))),
        b("35", "45", ab(y(5), y(12))),
        F("36", "48", ab(y(12))),
        M("40", "52", ab(y(12))),
      ],
    },
  })),
  {
    loinc: "6690-2",
    name: "White cell count",
    unit: "×10⁹/L",
    set: {
      source: HM,
      bands: [
        b("10.0", "25.0", ab(undefined, d(1))),
        b("9.0", "15.0", ab(d(1), d(3))),
        b("5.0", "21.0", ab(d(3), d(7))),
        b("7.0", "15.0", ab(w(1), w(6))),
        b("6.0", "15.0", ab(w(6), w(14))),
        b("6.0", "16.0", ab(w(14), y(1))),
        b("6.0", "14.0", ab(y(1), y(6))),
        b("4.5", "13.5", ab(y(6), y(11))),
        b("3.5", "10.0", ab(y(11))),
      ],
    },
  },
  {
    loinc: "751-8",
    name: "Neutrophils, absolute",
    unit: "×10⁹/L",
    set: {
      source: HM,
      bands: [
        b("1.5", "10.0", ab(undefined, d(14))),
        b("1.5", "7.0", ab(w(2), w(13))),
        b("1.5", "7.0", ab(w(13), y(1))),
        b("2.0", "6.0", ab(y(1), y(6))),
        b("2.0", "6.0", ab(y(6), y(10))),
        b("1.5", "7.0", ab(y(10))),
      ],
      ...haem("0.5", "50"),
    },
  },
  {
    loinc: "731-0",
    name: "Lymphocytes, absolute",
    unit: "×10⁹/L",
    set: {
      source: HM,
      bands: [
        b("2.0", "16.0", ab(undefined, w(2))),
        b("4.0", "12.0", ab(w(2), w(14))),
        b("4.0", "10.0", ab(w(14), y(2))),
        b("2.5", "8.0", ab(y(2), y(4))),
        b("2.0", "8.0", ab(y(4), y(7))),
        b("1.5", "4.5", ab(y(7), y(11))),
        b("1.0", "4.5", ab(y(11))),
      ],
      ...haem("", "50", "urgent, not immediate"),
    },
  },
  {
    loinc: "742-7",
    name: "Monocytes (absolute)",
    unit: "×10⁹/L",
    set: {
      source: HM,
      bands: [
        b("0.3", "1.5", ab(undefined, d(14))),
        b("0.2", "1.5", ab(w(2), y(1))),
        b("0.2", "1.5", ab(y(1), y(6))),
        b("0.2", "1.5", ab(y(6), y(10))),
        b("0.2", "0.8", ab(y(10))),
      ],
    },
  },
  {
    loinc: "711-2",
    name: "Eosinophils, absolute",
    unit: "×10⁹/L",
    set: {
      source: L("Hall and Malia; Dacie and Lewis"),
      bands: [b("0.2", "0.9", ab(undefined, d(14))), b("0.00", "0.50", ab(d(14)))],
    },
  },
  {
    loinc: "704-7",
    name: "Basophils (absolute)",
    unit: "×10⁹/L",
    set: { source: L("Hall and Malia; Dacie and Lewis"), bands: [b("0.00", "0.20")] },
  },
  {
    loinc: "789-8",
    name: "Red blood cell count",
    unit: "×10¹²/L",
    set: {
      source: HM,
      bands: [
        b("4.0", "6.0", ab(undefined, d(14))),
        b("3.2", "4.8", ab(w(2), w(13))),
        b("3.6", "5.2", ab(w(13), y(1))),
        b("4.1", "5.5", ab(y(1), y(4))),
        b("4.0", "5.4", ab(y(4), y(12))),
        F("3.8", "5.8", ab(y(12))),
        M("4.5", "6.5", ab(y(12))),
      ],
    },
  },
  {
    loinc: "787-2",
    name: "Mean cell volume",
    unit: "fL",
    set: {
      source: HM,
      bands: [
        b("100", "115", ab(undefined, d(15))),
        b("85", "105", ab(d(15), w(14))),
        b("71", "90", ab(w(14), y(2))),
        b("71", "90", ab(y(2), y(5))),
        b("77", "94", ab(y(5), y(12))),
        F("78", "100", ab(y(12))),
        M("80", "100", ab(y(12))),
      ],
    },
  },
  {
    loinc: "785-6",
    name: "Mean cell haemoglobin",
    unit: "pg",
    set: {
      source: HM,
      bands: [
        b("32", "39", ab(undefined, d(15))),
        b("23", "31", ab(d(15), y(2))),
        b("24", "30", ab(y(2), y(13))),
        F("27", "32", ab(y(13))),
        M("27", "34", ab(y(13))),
      ],
    },
  },
  {
    loinc: "788-0",
    name: "Red cell distribution width (CV)",
    unit: "%",
    set: { source: L("locally determined"), bands: [b("12.0", "15.0")] },
  },
  {
    loinc: "777-3",
    name: "Platelet count",
    unit: "×10⁹/L",
    set: {
      source: L("Dacie and Lewis, adult range"),
      bands: [b("150", "400")],
      ...haem("30", "1000", "> 600 needs assessment"),
    },
  },
  {
    loinc: "4679-7",
    name: "Reticulocytes %",
    unit: "%",
    set: { source: L("locally determined"), bands: [b("0.64", "2.52")] },
  },
  {
    loinc: "14196-0",
    name: "Reticulocytes (absolute)",
    unit: "×10⁹/L",
    set: { source: L("locally determined"), bands: [b("29", "106")] },
  },
  {
    loinc: "30341-2",
    name: "Erythrocyte sedimentation rate",
    unit: "mm/h",
    set: { source: L("NCCLS 2000; Dacie and Lewis"), bands: [M("", "10"), F("", "15")] },
  },
  {
    loinc: "32546-4",
    name: "G6PD activity (quantitative)",
    unit: "U/g",
    srcUnit: "iU/g Hb",
    set: { source: L("Sentinel insert"), bands: [b("10.10", "14.19", ab(y(16)))] },
  },
  /* ─── Coagulation ─────────────────────────────────────────────────────────────────────────────── */
  {
    loinc: "14979-9",
    name: "Activated partial thromboplastin time",
    unit: "s",
    set: { source: L("locally determined, Synthesil"), bands: [b("23.5", "37.5")] },
  },
  {
    loinc: "5902-2",
    name: "Prothrombin time",
    unit: "s",
    set: { source: L("locally determined 2006"), bands: [b("9.0", "14.0")] },
  },
  {
    loinc: "6301-6",
    name: "INR",
    unit: "",
    set: {
      source: L("not anticoagulated"),
      bands: [b("0.8", "1.3")],
      ...haem("", "5.0", "on warfarin; > 6.5 urgent"),
    },
  },
  {
    loinc: "3243-3",
    name: "Thrombin time",
    unit: "s",
    set: { source: L("locally determined 2006"), bands: [b("10", "17")] },
  },
  {
    loinc: "3255-7",
    name: "Fibrinogen (Clauss)",
    unit: "g/L",
    set: { source: L("locally determined 2006"), bands: [b("1.5", "5.8")] },
  },
  /* ─── Clinical chemistry ──────────────────────────────────────────────────────────────────────── */
  {
    loinc: "2951-2",
    name: "Sodium",
    unit: "mmol/L",
    set: {
      source: L("Pathology Harmony"),
      bands: [b("133", "146")],
      ...bio("120", "160", "low 130 under 16 y not entered"),
    },
  },
  {
    loinc: "2823-3",
    name: "Potassium",
    unit: "mmol/L",
    set: {
      source: L("Pathology Harmony"),
      bands: [
        b("3.4", "6.0", ab(undefined, w(5))),
        b("3.5", "5.7", ab(w(5), y(2))),
        b("3.5", "5.0", ab(y(2), y(17))),
        b("3.5", "5.3", ab(y(17))),
      ],
      ...bio("2.5", "6.5"),
    },
  },
  {
    loinc: "2075-0",
    name: "Chloride",
    unit: "mmol/L",
    set: { source: L("locally determined"), bands: [b("95", "108")] },
  },
  {
    loinc: "1963-8",
    name: "Bicarbonate",
    unit: "mmol/L",
    set: {
      source: L("Pathology Harmony"),
      bands: [b("19", "28", ab(undefined, y(17))), b("22", "29", ab(y(17)))],
      ...bio("10", ""),
    },
  },
  {
    loinc: "3094-0",
    name: "Urea",
    unit: "mmol/L",
    set: {
      source: L("Pathology Harmony"),
      bands: [
        b("0.8", "5.5", ab(undefined, w(5))),
        b("1.0", "5.5", ab(w(5), y(2))),
        b("2.5", "6.5", ab(y(2), y(17))),
        b("2.5", "7.8", ab(y(17))),
      ],
      ...bio("", "30", "10 under 16 y not entered"),
    },
  },
  {
    loinc: "14682-9",
    name: "Creatinine",
    unit: "µmol/L",
    set: {
      source: L("WYAAT 2024; CALIPER for children"),
      bands: [
        b("25", "73", ab(undefined, d(15))),
        b("13", "27", ab(d(15), y(2))),
        b("18", "40", ab(y(2), y(5))),
        b("27", "58", ab(y(5), y(10))),
        b("35", "65", ab(y(10), y(15))),
        F("43", "74", ab(y(15), y(18))),
        M("45", "86", ab(y(15), y(18))),
        F("49", "90", ab(y(18))),
        M("62", "115", ab(y(18))),
      ],
      ...bio("", "354", "200 under 16 y not entered"),
    },
  },
  {
    loinc: "2601-3",
    name: "Magnesium",
    unit: "mmol/L",
    set: {
      source: L("Pathology Harmony"),
      bands: [b("0.6", "1.0", ab(undefined, w(5))), b("0.7", "1.0", ab(w(5)))],
      ...bio("0.4", ""),
    },
  },
  {
    loinc: "14879-1",
    name: "Phosphate (inorganic)",
    unit: "mmol/L",
    set: {
      source: L("Pathology Harmony; CALIPER for children"),
      bands: [
        b("1.36", "2.49", ab(undefined, y(1))),
        b("1.42", "1.99", ab(y(1), y(5))),
        b("1.29", "1.84", ab(y(5), y(13))),
        M("1.05", "1.82", ab(y(13), y(16))),
        F("1.05", "1.68", ab(y(13), y(16))),
        b("0.87", "1.57", ab(y(16), y(19))),
        b("0.80", "1.50", ab(y(19))),
      ],
      ...bio("0.3", ""),
    },
  },
  {
    loinc: "2000-8",
    name: "Calcium, total",
    unit: "mmol/L",
    set: {
      source: L("WYAAT 2024; Pathology Harmony"),
      bands: [
        b("2.0", "2.7", ab(undefined, d(29))),
        b("2.2", "2.7", ab(d(29), y(17))),
        b("2.2", "2.6", ab(y(17))),
      ],
    },
  },
  {
    loinc: "29265-6",
    name: "Calcium, adjusted (albumin-corrected)",
    unit: "mmol/L",
    set: {
      source: L("WYAAT 2024; Pathology Harmony"),
      bands: [
        b("2.0", "2.7", ab(undefined, d(29))),
        b("2.2", "2.7", ab(d(29), y(17))),
        b("2.2", "2.6", ab(y(17))),
      ],
      ...bio("1.5", "3.5"),
    },
  },
  {
    loinc: "1751-7",
    name: "Albumin",
    unit: "g/L",
    set: {
      source: L("WYAAT 2024; Pathology Harmony"),
      bands: [
        b("30", "45", ab(undefined, y(1))),
        b("30", "50", ab(y(1), y(17))),
        b("35", "50", ab(y(17))),
      ],
    },
  },
  {
    loinc: "2885-2",
    name: "Total protein",
    unit: "g/L",
    set: { source: L("Pathology Harmony"), bands: [b("60", "80")] },
  },
  {
    loinc: "14631-6",
    name: "Bilirubin, total",
    unit: "µmol/L",
    set: { source: L("Pathology Harmony"), bands: [b("", "21")] },
  },
  {
    loinc: "14629-0",
    name: "Bilirubin, direct",
    unit: "µmol/L",
    set: { source: L("locally determined"), bands: [b("", "4")] },
  },
  {
    loinc: "1742-6",
    name: "ALT",
    unit: "U/L",
    set: {
      source: L("Siemens insert, after Tietz; 4–12 y band not entered"),
      bands: [
        b("", "55", { le: true, ...ab(undefined, w(27)) }),
        b("", "60", { le: true, ...ab(w(27), y(4)) }),
        F("", "45", { le: true, ...ab(y(12), y(14)) }),
        M("", "70", { le: true, ...ab(y(12), y(14)) }),
        F("", "45", { le: true, ...ab(y(14), y(16)) }),
        M("", "60", { le: true, ...ab(y(14), y(16)) }),
        F("", "45", { le: true, ...ab(y(16), y(19)) }),
        M("", "55", { le: true, ...ab(y(16), y(19)) }),
        b("", "40", { le: true, ...ab(y(19)) }),
      ],
    },
  },
  {
    loinc: "1920-8",
    name: "AST",
    unit: "U/L",
    set: { source: L("WYAAT 2024, IFCC"), bands: [b("", "35")] },
  },
  {
    loinc: "6768-6",
    name: "Alkaline phosphatase",
    unit: "U/L",
    set: {
      source: L("CALIPER to 18 y; adult range"),
      bands: [
        b("91", "281", ab(undefined, d(15))),
        b("137", "535", ab(d(15), y(1))),
        b("160", "381", ab(y(1), y(10))),
        b("144", "475", ab(y(10), y(13))),
        F("62", "288", ab(y(13), y(15))),
        M("130", "534", ab(y(13), y(15))),
        F("54", "131", ab(y(15), y(17))),
        M("90", "377", ab(y(15), y(17))),
        F("48", "96", ab(y(17), y(19))),
        M("59", "168", ab(y(17), y(19))),
        b("30", "130", ab(y(19))),
      ],
    },
  },
  {
    loinc: "2324-2",
    name: "Gamma-glutamyl transferase (GGT)",
    unit: "U/L",
    set: { source: L("WYAAT 2024, IFCC"), bands: [F("6", "40"), M("12", "68")] },
  },
  {
    loinc: "14804-9",
    name: "Lactate dehydrogenase (LDH)",
    unit: "U/L",
    srcUnit: "iU/L",
    set: { source: L("Siemens insert"), bands: [b("120", "246")] },
  },
  {
    loinc: "2157-6",
    name: "Creatine kinase (CK), total",
    unit: "U/L",
    set: {
      source: L("Pathology Harmony"),
      bands: [M("40", "320"), F("25", "200")],
      ...bio("", "5000"),
    },
  },
  {
    loinc: "1798-8",
    name: "Amylase",
    unit: "U/L",
    set: { source: L("locally determined"), bands: [b("", "110")] },
  },
  {
    loinc: "2742-5",
    name: "Angiotensin-converting enzyme (serum ACE)",
    unit: "U/L",
    set: { source: L("Buhlmann insert"), bands: [b("20", "70")] },
  },
  {
    loinc: "14933-6",
    name: "Uric acid (urate)",
    unit: "µmol/L",
    set: { source: L("Pathology Harmony"), bands: [M("200", "430"), F("140", "360")] },
  },
  {
    loinc: "1988-5",
    name: "C-reactive protein",
    unit: "mg/L",
    set: { source: L("Siemens insert"), bands: [b("", "10")], ...bio("", "300") },
  },
  {
    loinc: "2524-7",
    name: "Lactate",
    unit: "mmol/L",
    set: { source: L("Pathology Harmony; NICE NG51"), bands: [b("0.5", "2.0")] },
  },
  {
    loinc: "16362-6",
    name: "Ammonia",
    unit: "µmol/L",
    set: {
      source: L("Pathology Harmony; term babies, pre-term not entered"),
      bands: [b("", "100", ab(undefined, w(5))), b("", "50", ab(w(5)))],
      ...bio("", "100"),
    },
  },
  {
    loinc: "14771-0",
    name: "Glucose, fasting",
    unit: "mmol/L",
    set: {
      source: L("WHO 2006"),
      bands: [b("3.5", "6.0")],
      ...bio("2.5", "25", "glucose; under 16 y high 15 not entered"),
    },
  },
  {
    loinc: "14749-6",
    name: "Glucose (blood, plasma or serum)",
    unit: "mmol/L",
    set: { source: "", bands: [], ...bio("2.5", "25", "under 16 y high 15 not entered") },
  },
  {
    loinc: "14927-8",
    name: "Triglycerides",
    unit: "mmol/L",
    set: { source: L("fasting; EAS 1987"), bands: [b("", "2.3")], ...bio("", "30") },
  },
  {
    loinc: "2692-2",
    name: "Osmolality, serum (measured)",
    unit: "mosm/kg",
    srcUnit: "mOsmol/kg",
    set: { source: L("Pathology Harmony"), bands: [b("275", "295")] },
  },
  {
    loinc: "2880-3",
    name: "CSF protein",
    unit: "g/L",
    set: { source: LEEDS, bands: [b("0.2", "0.4")] },
  },
  {
    loinc: "9318-7",
    name: "Urine albumin-to-creatinine ratio",
    unit: "mg/mmol",
    srcUnit: "mg Alb/mmol Creat",
    set: { source: L("WYAAT 2024; NICE NG203"), bands: [b("", "3.0")] },
  },
  {
    loinc: "34366-5",
    name: "Urine protein:creatinine ratio (uPCR)",
    unit: "mg/mmol",
    set: { source: L("locally determined"), bands: [b("", "13")] },
  },
  {
    loinc: "2889-4",
    name: "Urine protein, 24-hour excretion",
    unit: "g/(24.h)",
    srcUnit: "g/Day",
    set: { source: L("locally determined"), bands: [b("", "0.14")] },
  },
  /* ─── Iron, vitamins, markers ─────────────────────────────────────────────────────────────────── */
  {
    loinc: "14798-3",
    name: "Serum iron",
    unit: "µmol/L",
    set: { source: L("Siemens insert"), bands: [F("9.0", "30.4"), M("11.6", "31.3")] },
  },
  {
    loinc: "14800-7",
    name: "Total iron-binding capacity (TIBC)",
    unit: "µmol/L",
    set: { source: L("Siemens insert"), bands: [b("45", "76")] },
  },
  {
    loinc: "14801-5",
    name: "Transferrin saturation",
    unit: "%",
    set: { source: MTW, bands: [b("15", "45")] },
  },
  {
    loinc: "2276-4",
    name: "Ferritin",
    unit: "ng/mL",
    srcUnit: "µg/L",
    set: { source: L("WYAAT 2024; lower limit NICE CKS"), bands: [b("30", "337")] },
  },
  {
    loinc: "2132-9",
    name: "Vitamin B12",
    unit: "ng/L",
    set: { source: L("Siemens insert"), bands: [b("211", "911")] },
  },
  {
    loinc: "33959-8",
    name: "Procalcitonin (PCT)",
    unit: "µg/L",
    srcUnit: "ng/mL",
    set: { source: L("Siemens; BRAHMS PCT"), bands: [b("", "0.1")] },
  },
  {
    loinc: "2039-6",
    name: "Carcinoembryonic antigen (CEA)",
    unit: "ng/mL",
    srcUnit: "µg/L",
    set: { source: L("Tietz; NACB"), bands: [b("", "5")] },
  },
  {
    loinc: "6875-9",
    name: "CA 15-3",
    unit: "arb'U/mL",
    srcUnit: "kU/L",
    set: { source: L("Tietz; NACB"), bands: [b("", "30")] },
  },
  {
    loinc: "24108-3",
    name: "CA 19-9",
    unit: "arb'U/mL",
    srcUnit: "kU/L",
    set: { source: L("Siemens insert 2025"), bands: [b("", "37")] },
  },
  {
    loinc: "10334-1",
    name: "CA-125",
    unit: "arb'U/mL",
    srcUnit: "kU/L",
    set: { source: L("NICE CG122"), bands: [b("", "35")] },
  },
  {
    loinc: "2857-1",
    name: "PSA, total",
    unit: "ng/mL",
    srcUnit: "µg/L",
    set: {
      source: L("NICE NG12; West Yorkshire and Harrogate Cancer Alliance"),
      bands: [
        M("", "2.5", ab(undefined, y(50))),
        M("", "3.5", ab(y(50), y(60))),
        M("", "4.5", ab(y(60), y(70))),
        M("", "6.5", ab(y(70))),
      ],
    },
  },
  {
    loinc: "89579-7",
    name: "Troponin I, high-sensitivity",
    unit: "ng/L",
    set: {
      source: L("Siemens 99th percentile"),
      bands: [F("", "37", { le: true }), M("", "57", { le: true })],
    },
  },
  {
    loinc: "11572-5",
    name: "Rheumatoid factor (quantitative)",
    unit: "IU/mL",
    srcUnit: "iU/mL",
    set: { source: L("Siemens insert"), bands: [b("", "14")] },
  },
  /* ─── Endocrine ───────────────────────────────────────────────────────────────────────────────── */
  {
    loinc: "3016-3",
    name: "Thyroid-stimulating hormone",
    unit: "mIU/L",
    srcUnit: "mU/L",
    set: { source: L("local evaluation 2011"), bands: [b("0.2", "4.3")] },
  },
  {
    loinc: "14920-3",
    name: "Free thyroxine",
    unit: "pmol/L",
    set: { source: L("local evaluation 2011"), bands: [b("10", "20")] },
  },
  {
    loinc: "14928-6",
    name: "Free T3",
    unit: "pmol/L",
    set: { source: L("WYAAT; Siemens insert"), bands: [b("3.5", "6.8")] },
  },
  {
    loinc: "8098-6",
    name: "Anti-thyroglobulin antibody",
    unit: "IU/mL",
    srcUnit: "iU/mL",
    set: { source: L("Siemens insert 2023"), bands: [b("", "4.5")] },
  },
  {
    loinc: "8099-4",
    name: "Anti-TPO (thyroid peroxidase antibody)",
    unit: "IU/mL",
    set: { source: L("Siemens insert 2025"), bands: [b("", "13.8")] },
  },
  {
    loinc: "14866-8",
    name: "Parathyroid hormone (intact PTH)",
    unit: "pmol/L",
    set: { source: L("Siemens insert"), bands: [b("1.5", "7.6")] },
  },
  {
    loinc: "14675-3",
    name: "Cortisol",
    unit: "nmol/L",
    set: {
      source: "",
      bands: [],
      ...bio("50", "", "not in a dexamethasone suppression test"),
    },
  },
  {
    loinc: "15067-2",
    name: "FSH (follicle-stimulating hormone)",
    unit: "IU/L",
    set: {
      source: L("locally determined; female ranges depend on the cycle, not entered"),
      bands: [M("1", "9", ab(y(14), y(41)))],
    },
  },
  {
    loinc: "10501-5",
    name: "LH (luteinising hormone)",
    unit: "IU/L",
    set: {
      source: L("locally determined; female ranges depend on the cycle, not entered"),
      bands: [M("1", "9", ab(y(14), y(41)))],
    },
  },
  {
    loinc: "14890-8",
    name: "Progesterone",
    unit: "nmol/L",
    set: { source: L("locally determined; males only"), bands: [M("0.89", "3.88")] },
  },
  {
    loinc: "14913-8",
    name: "Testosterone, total",
    unit: "nmol/L",
    set: { source: L("locally determined"), bands: [M("8", "27"), F("0", "2.8")] },
  },
  {
    loinc: "19080-1",
    name: "Beta-hCG, quantitative (serum)",
    unit: "IU/L",
    srcUnit: "U/L",
    set: { source: L("Siemens; local evaluation 2014"), bands: [b("", "5")] },
  },
  /* ─── Immunoglobulins ─────────────────────────────────────────────────────────────────────────── */
  {
    loinc: "2458-8",
    name: "Immunoglobulin A (IgA)",
    unit: "g/L",
    set: {
      source: L("PRU 2007; cord not entered"),
      bands: [
        b("0.01", "0.08", ab(d(2), d(14))),
        b("0.02", "0.15", ab(w(2), w(6))),
        b("0.05", "0.40", ab(w(6), w(12))),
        b("0.10", "0.50", ab(m(3), m(6))),
        b("0.15", "0.70", ab(m(6), m(9))),
        b("0.20", "0.70", ab(m(9), m(12))),
        b("0.30", "1.20", ab(y(1), y(2))),
        b("0.30", "1.30", ab(y(2), y(3))),
        b("0.40", "2.00", ab(y(3), y(6))),
        b("0.50", "2.40", ab(y(6), y(9))),
        b("0.70", "2.50", ab(y(9), y(12))),
        b("0.80", "2.80", ab(y(12), y(45))),
        b("0.80", "4.00", ab(y(45))),
      ],
    },
  },
  {
    loinc: "2465-3",
    name: "Immunoglobulin G (IgG)",
    unit: "g/L",
    set: {
      source: L("PRU 2007; cord not entered"),
      bands: [
        b("5.0", "17", ab(d(2), d(14))),
        b("3.9", "13", ab(w(2), w(6))),
        b("2.1", "7.7", ab(w(6), w(12))),
        b("2.4", "8.8", ab(m(3), m(6))),
        b("3.0", "9.0", ab(m(6), m(9))),
        b("3.0", "10.9", ab(m(9), m(12))),
        b("3.1", "13.8", ab(y(1), y(2))),
        b("3.7", "15.8", ab(y(2), y(3))),
        b("4.9", "16.1", ab(y(3), y(6))),
        b("5.4", "16.1", ab(y(6), y(9))),
        b("5.4", "16.1", ab(y(9), y(12))),
        b("5.4", "16.1", ab(y(12), y(15))),
        b("6.0", "16.0", ab(y(15))),
      ],
    },
  },
  {
    loinc: "2472-9",
    name: "Immunoglobulin M (IgM)",
    unit: "g/L",
    set: {
      source: L("Northern Immunology and Allergy Network 2022; cord not entered"),
      bands: [
        b("0.05", "0.2", ab(d(2), d(14))),
        b("0.08", "0.4", ab(w(2), w(6))),
        b("0.15", "0.7", ab(w(6), w(12))),
        b("0.20", "1.0", ab(m(3), m(6))),
        b("0.40", "1.6", ab(m(6), m(9))),
        b("0.60", "2.1", ab(m(9), m(12))),
        b("0.50", "2.2", ab(y(1), y(3))),
        b("0.50", "2.0", ab(y(3), y(4))),
        M("0.36", "1.86", ab(y(4), y(10))),
        F("0.44", "2.23", ab(y(4), y(10))),
        M("0.38", "1.83", ab(y(10), y(15))),
        F("0.52", "2.63", ab(y(10), y(15))),
        M("0.39", "2.20", ab(y(15), y(20))),
        F("0.50", "2.69", ab(y(15), y(20))),
        M("0.33", "2.34", ab(y(20), y(40))),
        F("0.49", "2.96", ab(y(20), y(40))),
        M("0.28", "2.35", ab(y(40), y(60))),
        F("0.36", "2.89", ab(y(40), y(60))),
        M("0.23", "2.32", ab(y(60), y(80))),
        F("0.28", "2.67", ab(y(60), y(80))),
        M("0.20", "2.20", ab(y(80), y(99))),
        F("0.23", "2.57", ab(y(80), y(99))),
      ],
    },
  },
  /* ─── Drug levels (target ranges as the source gives them) ────────────────────────────────────── */
  {
    loinc: "10535-3",
    name: "Digoxin level",
    unit: "µg/L",
    set: {
      source: L("post-dose target; ESC 2008, Pathology Harmony"),
      bands: [b("0.5", "1.0")],
      ...bio("", "2.5", "over 6 h after the dose"),
    },
  },
  {
    loinc: "14334-7",
    name: "Lithium level",
    unit: "mmol/L",
    set: {
      source: L("12 h post-dose target; Pathology Harmony"),
      bands: [b("0.4", "1.0")],
      ...bio("", "1.5"),
    },
  },
  {
    loinc: "3968-5",
    name: "Phenytoin level",
    unit: "mg/L",
    set: { source: L("target; Pathology Harmony"), bands: [b("5", "20")], ...bio("", "25") },
  },
  {
    loinc: "3432-2",
    name: "Carbamazepine level",
    unit: "mg/L",
    set: { source: L("target; Pathology Harmony"), bands: [b("4", "12")] },
  },
  {
    loinc: "4092-3",
    name: "Vancomycin level, trough",
    unit: "mg/L",
    set: { source: L("pre-dose target; BNF"), bands: [b("10", "20")] },
  },
  {
    loinc: "4024-6",
    name: "Salicylate level",
    unit: "mg/L",
    set: { source: "", bands: [], ...bio("", "300") },
  },
];

/* ─── Keys and lookup ─────────────────────────────────────────────────────────────────────────────── */

/** One result across the menu: the same analyte in the same unit has one range wherever it appears. */
export const rkey = (name: string, unit: string, loinc: string) => `${loinc || name}|${unit}`;
const BY_KEY = new Map(ROWS.map((r) => [rkey(r.name, r.unit, r.loinc), r]));
/** The prefilled (published) set for a result, or nothing. */
export function seedRange(key: string): RangeSet | undefined {
  return BY_KEY.get(key)?.set;
}
export const seedKeys = () => [...BY_KEY.keys()];
export const seedSrcUnit = (key: string) => BY_KEY.get(key)?.srcUnit;

/* ─── Words and checks ────────────────────────────────────────────────────────────────────────────── */

const DAYS: Record<AgeUnit, number> = { days: 1, weeks: 7, months: 30.4375, years: 365.25 };
export const AGE_SHORT: Record<AgeUnit, string> = {
  days: "d",
  weeks: "wk",
  months: "mo",
  years: "y",
};
export const SEX_WORD: Record<Sex, string> = { any: "Any", F: "Female", M: "Male" };
export const days = (a: Age) => a.n * DAYS[a.u];
const ageW = (a: Age) => `${a.n} ${AGE_SHORT[a.u]}`;

/** "15 d to under 2 y", "19 y and over", "under 5 wk", or nothing for all ages. */
export function ageWord(x: RefBand): string {
  if (x.from && x.to) return `${ageW(x.from)} to under ${ageW(x.to)}`;
  if (x.from) return `${ageW(x.from)} and over`;
  if (x.to) return `under ${ageW(x.to)}`;
  return "";
}
/** The patient group: "Female, 19 y and over"; "" for everyone. */
export function groupWord(x: RefBand): string {
  return [x.sex === "any" ? "" : SEX_WORD[x.sex], ageWord(x)].filter(Boolean).join(", ");
}
/** "0.70–1.00", "< 21", "≤ 40", "> 5". */
export function limitsWord(x: { lo?: string; hi?: string; le?: boolean }): string {
  if (x.lo && x.hi) return `${x.lo}–${x.hi}`;
  if (x.hi) return `${x.le ? "≤" : "<"} ${x.hi}`;
  if (x.lo) return `> ${x.lo}`;
  return "No limits";
}
/** "≤ 2.5 · ≥ 6.5", or "" when there is none. */
export function critWord(c?: Crit): string {
  if (!c || (!c.lo && !c.hi)) return "";
  return [c.lo && `${c.incl ? "≤" : "<"} ${c.lo}`, c.hi && `${c.incl ? "≥" : ">"} ${c.hi}`]
    .filter(Boolean)
    .join(" · ");
}

const num = (v?: string) => (v === undefined || v === "" ? undefined : Number(v));
const isNum = (v?: string) => v === undefined || v === "" || /^\d+(\.\d+)?$/.test(v.trim());

/** What stops a set from being saved, in words; nothing when it can be. */
export function setProblem(x: RangeSet): string | undefined {
  for (const [i, band] of x.bands.entries()) {
    const n = x.bands.length > 1 ? `Band ${i + 1}: ` : "";
    if (!band.lo && !band.hi) return `${n}type a low or a high`;
    if (!isNum(band.lo) || !isNum(band.hi)) return `${n}low and high are numbers`;
    if (band.lo && band.hi && num(band.lo)! >= num(band.hi)!) return `${n}low must be below high`;
    if (band.from && band.to && days(band.from) >= days(band.to))
      return `${n}the age "from" must be below "to"`;
  }
  const c = x.crit;
  if (c) {
    if (!isNum(c.lo) || !isNum(c.hi)) return "Critical limits are numbers";
    if (c.lo && c.hi && num(c.lo)! >= num(c.hi)!) return "Critical low must be below critical high";
  }
  return undefined;
}

/** Overlapping or missing ages per sex, as text; they do not stop a save. */
export function ageNotes(bands: RefBand[]): string[] {
  const out = new Set<string>();
  for (const sex of ["F", "M"] as const) {
    const mine = bands
      .filter((x) => x.sex === "any" || x.sex === sex)
      .map((x) => ({ x, a: x.from ? days(x.from) : 0, z: x.to ? days(x.to) : Infinity }))
      .sort((p, q) => p.a - q.a);
    if (!mine.length) continue;
    const who = bands.some((x) => x.sex !== "any") ? `${SEX_WORD[sex]}: ` : "";
    if (mine[0]!.a > 0) out.add(`${who}no band under ${ageW(mine[0]!.x.from!)}`);
    for (let i = 1; i < mine.length; i++) {
      const p = mine[i - 1]!;
      const q = mine[i]!;
      if (q.a < p.z - 0.5)
        out.add(`${who}bands overlap from ${ageW(q.x.from ?? { n: 0, u: "days" })}`);
      else if (q.a > p.z + 0.5)
        out.add(`${who}no band from ${ageW(p.x.to!)} to ${ageW(q.x.from!)}`);
    }
    if (mine[mine.length - 1]!.z !== Infinity)
      out.add(`${who}no band from ${ageW(mine[mine.length - 1]!.x.to!)}`);
  }
  return [...out];
}

/** The band for a patient of this age in days and sex, if one fits. */
export function bandFor(bands: RefBand[], ageDays: number, sex: "F" | "M"): RefBand | undefined {
  return bands.find(
    (x) =>
      (x.sex === "any" || x.sex === sex) &&
      (!x.from || ageDays >= days(x.from)) &&
      (!x.to || ageDays < days(x.to)),
  );
}
