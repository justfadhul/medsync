/**
 * Microbiology for the Tether Lab Desk: cultures, the breakpoints the desk interprets from, the selective-reporting
 * sample rule, what each culture needs next, the WHONET-style export and the cumulative antibiogram. Research and
 * sources: docs/lab/tether-desk/MICRO-RESEARCH.md.
 *
 * Every breakpoint below is CLSI M100, 36th edition (2026), read from CLSI's free Breakpoint Implementation Toolkit
 * (Part B, which lists every M100 Ed36 breakpoint), with the M100 table and disk content from the AMR R package's
 * CLSI 2026 rows. It is a published sample, not CSO-signed. Where the sources give no breakpoint, or no category
 * between S and R, the desk says so and the technologist chooses S, I, SDD or R by hand with a reason. Patients,
 * values and the past year's isolates are invented.
 */
import type { Call } from "./lab-data";

/* ─── Time on the desk: days back from today and a clock time ─────────────────────────────────────── */

export interface When {
  /** Days back from today: 0 is today (Friday 11 December). */
  d: number;
  t: string;
}
const DAY_WORD = [
  "today",
  "yesterday",
  "Wed 9 Dec",
  "Tue 8 Dec",
  "Mon 7 Dec",
  "Sun 6 Dec",
  "Sat 5 Dec",
];
export const dayWord = (d: number) => DAY_WORD[d] ?? `${d} days ago`;
export const whenWord = (w: When) => `${dayWord(w.d)} ${w.t}`;
const clock = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** Minutes from `a` to `b` (b later). */
export const minsBetween = (a: When, b: When) => (a.d - b.d) * 1440 + clock(b.t) - clock(a.t);
export const hoursWord = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
};

/* ─── Specimens, organisms and antibiotics ────────────────────────────────────────────────────────── */

export type SpecType = "blood" | "urine" | "pus" | "csf" | "sputum" | "stool";
export const SPEC_WORD: Record<SpecType, string> = {
  blood: "Blood culture",
  urine: "Urine culture",
  pus: "Pus / wound swab",
  csf: "CSF",
  sputum: "Sputum",
  stool: "Stool culture",
};
/** Primary media by specimen, as the ICMR bacteriology SOP (2015) gives them. */
export const MEDIA: Record<SpecType, string[]> = {
  blood: ["Blood agar", "Chocolate agar", "MacConkey agar"],
  urine: ["Blood agar", "MacConkey agar"],
  pus: ["Blood agar", "MacConkey agar", "Cooked meat broth"],
  csf: ["Chocolate agar", "Blood agar", "MacConkey agar", "Cooked meat broth"],
  sputum: ["Chocolate agar", "Blood agar", "MacConkey agar"],
  stool: ["Blood agar", "MacConkey agar", "XLD agar", "Selenite F broth"],
};
/** Which breakpoint indication a specimen reads: meningitis for CSF, urinary for urine, otherwise systemic. */
export type Ctx = "men" | "uti" | "sys";
export const ctxOf = (t: SpecType): Ctx => (t === "csf" ? "men" : t === "urine" ? "uti" : "sys");

export type Group = "ent" | "pse" | "sta" | "spn";
export const GROUP_WORD: Record<Group, string> = {
  ent: "Enterobacterales",
  pse: "Pseudomonas spp.",
  sta: "Staphylococcus spp.",
  spn: "Streptococcus pneumoniae",
};
export type OrgId = "eco" | "kpn" | "sty" | "pae" | "sau" | "spn";
export interface Org {
  id: OrgId;
  name: string;
  group: Group;
  gram: string;
}
export const ORGS: Org[] = [
  { id: "eco", name: "Escherichia coli", group: "ent", gram: "Gram-negative rods" },
  { id: "kpn", name: "Klebsiella pneumoniae", group: "ent", gram: "Gram-negative rods" },
  { id: "sty", name: "Salmonella Typhi", group: "ent", gram: "Gram-negative rods" },
  { id: "pae", name: "Pseudomonas aeruginosa", group: "pse", gram: "Gram-negative rods" },
  {
    id: "sau",
    name: "Staphylococcus aureus",
    group: "sta",
    gram: "Gram-positive cocci in clusters",
  },
  { id: "spn", name: "Streptococcus pneumoniae", group: "spn", gram: "Gram-positive diplococci" },
];
export const org = (id: OrgId) => ORGS.find((o) => o.id === id)!;

export type AbId =
  | "amp"
  | "amc"
  | "tzp"
  | "cxm"
  | "cro"
  | "ctx"
  | "caz"
  | "fep"
  | "mem"
  | "ipm"
  | "etp"
  | "gen"
  | "amk"
  | "tob"
  | "cip"
  | "lvx"
  | "sxt"
  | "nit"
  | "chl"
  | "pef"
  | "pen"
  | "fox"
  | "oxa"
  | "ery"
  | "cli"
  | "van"
  | "tcy"
  | "rif";
/** Generic name and the WHONET three-letter code. */
export const ABS: Record<AbId, { name: string; code: string }> = {
  amp: { name: "Ampicillin", code: "AMP" },
  amc: { name: "Amoxicillin-clavulanic acid", code: "AMC" },
  tzp: { name: "Piperacillin-tazobactam", code: "TZP" },
  cxm: { name: "Cefuroxime", code: "CXM" },
  cro: { name: "Ceftriaxone", code: "CRO" },
  ctx: { name: "Cefotaxime", code: "CTX" },
  caz: { name: "Ceftazidime", code: "CAZ" },
  fep: { name: "Cefepime", code: "FEP" },
  mem: { name: "Meropenem", code: "MEM" },
  ipm: { name: "Imipenem", code: "IPM" },
  etp: { name: "Ertapenem", code: "ETP" },
  gen: { name: "Gentamicin", code: "GEN" },
  amk: { name: "Amikacin", code: "AMK" },
  tob: { name: "Tobramycin", code: "TOB" },
  cip: { name: "Ciprofloxacin", code: "CIP" },
  lvx: { name: "Levofloxacin", code: "LVX" },
  sxt: { name: "Trimethoprim-sulfamethoxazole", code: "SXT" },
  nit: { name: "Nitrofurantoin", code: "NIT" },
  chl: { name: "Chloramphenicol", code: "CHL" },
  pef: { name: "Pefloxacin (screen)", code: "PEF" },
  pen: { name: "Benzylpenicillin", code: "PEN" },
  fox: { name: "Cefoxitin (screen)", code: "FOX" },
  oxa: { name: "Oxacillin (screen)", code: "OXA" },
  ery: { name: "Erythromycin", code: "ERY" },
  cli: { name: "Clindamycin", code: "CLI" },
  van: { name: "Vancomycin", code: "VAN" },
  tcy: { name: "Tetracycline", code: "TCY" },
  rif: { name: "Rifampicin", code: "RIF" },
};

/** The antibiotics set up for each organism (the lab's own panel, sample). */
export const PANEL: Record<OrgId, AbId[]> = {
  eco: [
    "amp",
    "amc",
    "tzp",
    "cxm",
    "cro",
    "caz",
    "fep",
    "mem",
    "etp",
    "gen",
    "amk",
    "cip",
    "sxt",
    "nit",
  ],
  kpn: ["amc", "tzp", "cxm", "cro", "caz", "fep", "mem", "etp", "gen", "amk", "cip", "sxt"],
  sty: ["amp", "cro", "cip", "pef", "sxt", "chl"],
  pae: ["tzp", "caz", "fep", "ipm", "mem", "cip", "lvx", "amk", "tob", "gen"],
  sau: ["pen", "fox", "ery", "cli", "gen", "lvx", "sxt", "tcy", "rif", "van", "chl"],
  spn: ["oxa", "pen", "cro", "ctx", "mem", "lvx", "van", "ery", "cli", "tcy", "sxt", "rif", "chl"],
};

/* ─── CLSI M100 Ed36 breakpoints (copied, sample, not CSO-signed) ────────────────────────────────── */

/** The standard the desk interprets with, named on every result, report and export. */
export const BP_STANDARD = "CLSI M100, 36th edition (2026)";
export const BP_SHORT = "CLSI M100 Ed36";
/** Where the values were read: CLSI's own free listing of every M100 Ed36 breakpoint. */
export const BP_SOURCE =
  "CLSI Breakpoint Implementation Toolkit, Part B: CLSI vs FDA breakpoints (M100 Ed36, 26 Feb 2026)";
/** Where the table numbers and disk contents were read (CLSI 2026 rows imported from WHONET). */
export const BP_TABLES = "AMR R package 3.1.0, clinical_breakpoints, guideline CLSI 2026";
/**
 * The disk diffusion method as the source states it for CLSI testing (ICMR Bacteriology SOP, 2015, AST section,
 * pp. 72–73, "CLSI methodology"): sample, not CSO-signed.
 */
export const DISK_METHOD =
  "Mueller-Hinton agar, 0.5 McFarland inoculum, 35 ± 2 °C in air for 16–18 h, zones to the nearest whole mm (ICMR SOP, CLSI method)";
/** @deprecated The desk now uses CLSI; these keep old imports working and name CLSI. */
export const EUCAST = BP_STANDARD;
/** @deprecated See `EUCAST`. */
export const EUCAST_SHORT = BP_SHORT;

/** Indication rows: any; meningitis or not; systemic or from the urinary tract; uncomplicated UTI only. */
type Ind = "any" | "nonmen" | "men" | "sys" | "uti" | "uuti";
/** The CLSI category between the S and R breakpoints, or none ("-" in the source). */
export type Mid = "I" | "SDD" | "none";
export interface Bp {
  g: Group;
  ab: AbId;
  ind: Ind;
  /** The row's name, as the source prints it. */
  row: string;
  /** Only these organisms (the row names a species); `not` leaves organisms out. */
  only?: OrgId[];
  not?: OrgId[];
  /** MIC breakpoints in mg/L: S ≤ s, R ≥ r; r null is a susceptible-only breakpoint. */
  mic?: [number, number | null];
  micMid?: Mid;
  /** Zone breakpoints in mm: S ≥ s, R ≤ r, with the disk content. */
  disk?: [number, number | null];
  content?: string;
  diskMid?: Mid;
  /** Why a method has no breakpoint. */
  micNo?: string;
  diskNo?: string;
  /** A screening or surrogate test: negative or positive, not a category for the agent. */
  screen?: string;
  /** The screen's result in words, where "mechanism detected" would say too much. */
  screenWord?: { negative: string; positive: string };
  /** A comment the sources give for this row's MIC (shown when the MIC is read). */
  note?: string;
  /** The M100 table. */
  table: string;
}
const NO_DISK_SPN = "No disk breakpoint: read the oxacillin screen and test an MIC";
const GAP =
  "Sources differ on a category between S and R (toolkit: none; CLSI Ed33 update: I at 4 mg/L)";

export const BREAKPOINTS: Bp[] = [
  /* Enterobacterales, M100 Table 2A-1 (Salmonella and Shigella share these rows, Table 2A-2) */
  {
    g: "ent",
    ab: "amp",
    ind: "any",
    row: "Ampicillin",
    mic: [8, 32],
    disk: [17, 13],
    content: "10 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "amc",
    ind: "any",
    row: "Amoxicillin-clavulanate",
    mic: [8, 32],
    disk: [18, 13],
    content: "20/10 µg",
    note: "MIC as the amoxicillin part (S ≤ 8/4, R ≥ 32/16)",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "tzp",
    ind: "any",
    row: "Piperacillin-tazobactam",
    mic: [8, 32],
    micMid: "SDD",
    disk: [25, 20],
    diskMid: "SDD",
    content: "100/10 µg",
    note: "MIC as the piperacillin part, tazobactam 4",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "cxm",
    ind: "any",
    row: "Cefuroxime (parenteral)",
    mic: [8, 32],
    disk: [18, 14],
    content: "30 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "cro",
    ind: "any",
    row: "Ceftriaxone",
    mic: [1, 4],
    disk: [23, 19],
    content: "30 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "ctx",
    ind: "any",
    row: "Cefotaxime",
    mic: [1, 4],
    disk: [26, 22],
    content: "30 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "caz",
    ind: "any",
    row: "Ceftazidime",
    not: ["sty"],
    mic: [4, 16],
    disk: [21, 17],
    content: "30 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "fep",
    ind: "any",
    row: "Cefepime",
    mic: [2, 16],
    micMid: "SDD",
    disk: [25, 18],
    diskMid: "SDD",
    content: "30 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "mem",
    ind: "any",
    row: "Meropenem",
    mic: [1, 4],
    disk: [23, 19],
    content: "10 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "ipm",
    ind: "any",
    row: "Imipenem",
    mic: [1, 4],
    disk: [23, 19],
    content: "10 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "etp",
    ind: "any",
    row: "Ertapenem",
    mic: [0.5, 2],
    disk: [22, 18],
    content: "10 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "gen",
    ind: "any",
    row: "Gentamicin",
    mic: [2, 8],
    micMid: "none",
    disk: [18, 14],
    content: "10 µg",
    note: GAP,
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "amk",
    ind: "any",
    row: "Amikacin",
    mic: [4, 16],
    disk: [20, 16],
    content: "30 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "cip",
    ind: "any",
    row: "Ciprofloxacin, Enterobacterales except Salmonella",
    not: ["sty"],
    mic: [0.25, 1],
    disk: [26, 21],
    content: "5 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "cip",
    ind: "any",
    row: "Ciprofloxacin, Salmonella spp.",
    only: ["sty"],
    mic: [0.06, 1],
    disk: [31, 20],
    content: "5 µg",
    table: "2A-2",
  },
  {
    g: "ent",
    ab: "pef",
    ind: "any",
    row: "Pefloxacin, Salmonella spp. (surrogate for ciprofloxacin)",
    only: ["sty"],
    micNo: "No MIC breakpoint: disk only",
    disk: [24, 23],
    diskMid: "none",
    content: "5 µg",
    screen: "Fluoroquinolone resistance",
    table: "2A-2",
  },
  {
    g: "ent",
    ab: "sxt",
    ind: "any",
    row: "Trimethoprim-sulfamethoxazole",
    mic: [2, 4],
    micMid: "none",
    disk: [16, 10],
    content: "1.25/23.75 µg",
    note: "MIC as the trimethoprim part (S ≤ 2/38, R ≥ 4/76)",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "nit",
    ind: "uuti",
    row: "Nitrofurantoin (urine only)",
    mic: [32, 128],
    disk: [17, 14],
    content: "300 µg",
    table: "2A-1",
  },
  {
    g: "ent",
    ab: "chl",
    ind: "any",
    row: "Chloramphenicol",
    mic: [8, 32],
    disk: [18, 12],
    content: "30 µg",
    table: "2A-1",
  },
  /* Pseudomonas aeruginosa, M100 Table 2B-1 */
  {
    g: "pse",
    ab: "tzp",
    ind: "any",
    row: "Piperacillin-tazobactam",
    mic: [16, 64],
    disk: [22, 17],
    content: "100/10 µg",
    note: "MIC as the piperacillin part, tazobactam 4",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "caz",
    ind: "any",
    row: "Ceftazidime",
    mic: [8, 32],
    disk: [18, 14],
    content: "30 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "fep",
    ind: "any",
    row: "Cefepime",
    mic: [8, 32],
    disk: [18, 14],
    content: "30 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "ipm",
    ind: "any",
    row: "Imipenem",
    mic: [2, 8],
    disk: [19, 15],
    content: "10 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "mem",
    ind: "any",
    row: "Meropenem",
    mic: [2, 8],
    disk: [19, 15],
    content: "10 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "cip",
    ind: "any",
    row: "Ciprofloxacin",
    mic: [0.5, 2],
    disk: [25, 18],
    content: "5 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "lvx",
    ind: "any",
    row: "Levofloxacin",
    mic: [1, 4],
    disk: [22, 14],
    content: "5 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "amk",
    ind: "uuti",
    row: "Amikacin (uncomplicated urinary tract infection only)",
    mic: [16, 64],
    disk: [17, 14],
    content: "30 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "tob",
    ind: "any",
    row: "Tobramycin",
    mic: [1, 4],
    disk: [19, 12],
    content: "10 µg",
    table: "2B-1",
  },
  {
    g: "pse",
    ab: "gen",
    ind: "any",
    row: "Gentamicin",
    micNo: "No CLSI breakpoint (removed; toolkit, Feb 2026)",
    diskNo: "No CLSI breakpoint (removed; toolkit, Feb 2026)",
    table: "2B-1",
  },
  /* Staphylococcus spp., M100 Table 2C (S. aureus rows where the source names it) */
  {
    g: "sta",
    ab: "pen",
    ind: "any",
    row: "Penicillin",
    mic: [0.125, 0.25],
    micMid: "none",
    disk: [29, 28],
    diskMid: "none",
    content: "10 units",
    table: "2C",
  },
  {
    g: "sta",
    ab: "fox",
    ind: "any",
    row: "Cefoxitin, S. aureus complex (surrogate for oxacillin)",
    only: ["sau"],
    mic: [4, 8],
    micMid: "none",
    disk: [22, 21],
    diskMid: "none",
    content: "30 µg",
    screen: "Methicillin resistance (MRSA)",
    table: "2C",
  },
  {
    g: "sta",
    ab: "ery",
    ind: "any",
    row: "Erythromycin",
    mic: [0.5, 8],
    disk: [23, 13],
    content: "15 µg",
    table: "2C",
  },
  {
    g: "sta",
    ab: "cli",
    ind: "any",
    row: "Clindamycin",
    mic: [0.5, 4],
    disk: [21, 14],
    content: "2 µg",
    table: "2C",
  },
  {
    g: "sta",
    ab: "gen",
    ind: "any",
    row: "Gentamicin",
    mic: [4, 16],
    disk: [15, 12],
    content: "10 µg",
    table: "2C",
  },
  {
    g: "sta",
    ab: "lvx",
    ind: "any",
    row: "Levofloxacin",
    mic: [1, 4],
    disk: [19, 15],
    content: "5 µg",
    table: "2C",
  },
  {
    g: "sta",
    ab: "sxt",
    ind: "any",
    row: "Trimethoprim-sulfamethoxazole",
    mic: [2, 4],
    micMid: "none",
    disk: [16, 10],
    content: "1.25/23.75 µg",
    note: "MIC as the trimethoprim part (S ≤ 2/38, R ≥ 4/76)",
    table: "2C",
  },
  {
    g: "sta",
    ab: "tcy",
    ind: "any",
    row: "Tetracycline",
    mic: [4, 16],
    disk: [19, 14],
    content: "30 µg",
    table: "2C",
  },
  {
    g: "sta",
    ab: "rif",
    ind: "any",
    row: "Rifampin",
    mic: [1, 4],
    disk: [20, 16],
    content: "5 µg",
    table: "2C",
  },
  {
    g: "sta",
    ab: "van",
    ind: "any",
    row: "Vancomycin, S. aureus",
    only: ["sau"],
    mic: [2, 16],
    diskNo: "No disk breakpoint: use an MIC",
    table: "2C",
  },
  {
    g: "sta",
    ab: "chl",
    ind: "any",
    row: "Chloramphenicol",
    mic: [8, 32],
    disk: [18, 12],
    content: "30 µg",
    table: "2C",
  },
  /* Streptococcus pneumoniae, M100 Table 2G */
  {
    g: "spn",
    ab: "oxa",
    ind: "any",
    row: "Oxacillin (screen for penicillin)",
    micNo: "No MIC breakpoint: disk screen only",
    disk: [20, null],
    content: "1 µg",
    screen: "Penicillin screen",
    screenWord: {
      negative: "20 mm or more: susceptible by the screen",
      positive: "Under 20 mm: no category from the screen",
    },
    table: "2G",
  },
  {
    g: "spn",
    ab: "pen",
    ind: "nonmen",
    row: "Penicillin (nonmeningitis)",
    mic: [2, 8],
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "pen",
    ind: "men",
    row: "Penicillin (meningitis)",
    mic: [0.06, 0.12],
    micMid: "none",
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "cro",
    ind: "nonmen",
    row: "Ceftriaxone (nonmeningitis)",
    mic: [1, 4],
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "cro",
    ind: "men",
    row: "Ceftriaxone (meningitis)",
    mic: [0.5, 2],
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "ctx",
    ind: "nonmen",
    row: "Cefotaxime (nonmeningitis)",
    mic: [1, 4],
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "ctx",
    ind: "men",
    row: "Cefotaxime (meningitis)",
    mic: [0.5, 2],
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "mem",
    ind: "any",
    row: "Meropenem",
    mic: [0.25, 1],
    diskNo: NO_DISK_SPN,
    table: "2G",
  },
  {
    g: "spn",
    ab: "lvx",
    ind: "any",
    row: "Levofloxacin",
    mic: [2, 8],
    disk: [17, 13],
    content: "5 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "van",
    ind: "any",
    row: "Vancomycin (susceptible only)",
    mic: [1, null],
    disk: [17, null],
    content: "30 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "ery",
    ind: "any",
    row: "Erythromycin",
    mic: [0.25, 1],
    disk: [21, 15],
    content: "15 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "cli",
    ind: "any",
    row: "Clindamycin",
    mic: [0.25, 1],
    disk: [19, 15],
    content: "2 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "tcy",
    ind: "any",
    row: "Tetracycline",
    mic: [1, 4],
    disk: [28, 24],
    content: "30 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "chl",
    ind: "any",
    row: "Chloramphenicol",
    mic: [4, 8],
    micMid: "none",
    disk: [21, 20],
    diskMid: "none",
    content: "30 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "rif",
    ind: "any",
    row: "Rifampin",
    mic: [1, 4],
    disk: [19, 16],
    content: "5 µg",
    table: "2G",
  },
  {
    g: "spn",
    ab: "sxt",
    ind: "any",
    row: "Trimethoprim-sulfamethoxazole",
    mic: [0.5, 4],
    disk: [19, 15],
    content: "1.25/23.75 µg",
    note: "MIC as the trimethoprim part (S ≤ 0.5/9.5, R ≥ 4/76)",
    table: "2G",
  },
];

/**
 * Intrinsic resistance (M100 Appendix B) is not loaded: no open source reproducing it could be read, so the desk
 * flags none. Kept empty on purpose; the lab adds rows only from the signed M100.
 */
export const INTRINSIC: { org: OrgId; ab: AbId; source: string }[] = [];

const IND_FOR: Record<Ctx, Ind[]> = {
  men: ["men", "sys", "any"],
  uti: ["uti", "uuti", "nonmen", "any"],
  sys: ["sys", "nonmen", "any"],
};
/** The table row for an organism, agent and specimen, or none: the table has no row for it. */
export function bpFor(o: OrgId, ab: AbId, ctx: Ctx): Bp | undefined {
  const g = org(o).group;
  const rows = BREAKPOINTS.filter(
    (b) =>
      b.g === g &&
      b.ab === ab &&
      (!b.only || b.only.includes(o)) &&
      (!b.not || !b.not.includes(o)) &&
      IND_FOR[ctx].includes(b.ind),
  );
  return rows.sort((a, b) => IND_FOR[ctx].indexOf(a.ind) - IND_FOR[ctx].indexOf(b.ind))[0];
}

/* ─── Interpretation ──────────────────────────────────────────────────────────────────────────────── */

/** CLSI's interpretive categories. */
export type Sir = "S" | "I" | "SDD" | "R";
export const SIR_WORD: Record<Sir, string> = {
  S: "Susceptible",
  I: "Intermediate",
  SDD: "Susceptible-dose dependent",
  R: "Resistant",
};
export const SIRS: Sir[] = ["S", "I", "SDD", "R"];
export type Method = "disk" | "mic";
export const UNIT: Record<Method, string> = { disk: "mm", mic: "mg/L" };
export interface Reading {
  /** The category, when a breakpoint gives one. */
  cat?: Sir;
  /** For a screen: whether the mechanism was detected. */
  screen?: "negative" | "positive";
  /** The screen's result in words. */
  screenWord?: string;
  /** The breakpoint in words with its source, or why there is none. */
  basis: string;
  /** No category from the table: the technologist chooses by hand. */
  none?: boolean;
  /** Why there is no category, in a few words ("No breakpoint set" when unset). */
  why?: string;
  /** A comment the sources give for the row. */
  note?: string;
}
const num = (raw: string) => {
  const n = Number(
    raw
      .replace(",", ".")
      .replace(/^[<>≤≥=]+/, "")
      .trim(),
  );
  return raw.trim() && Number.isFinite(n) ? n : null;
};
const fmt = (n: number) => `${n}`;
const midWord = (m: Mid) => (m === "none" ? "no category between" : `${m} between`);
export function bpWords(b: Bp, m: Method): string | null {
  if (m === "mic" && b.mic) {
    const [s, r] = b.mic;
    return r === null
      ? `S ≤ ${fmt(s)} mg/L, susceptible only`
      : `S ≤ ${fmt(s)}, R ≥ ${fmt(r)} mg/L (${midWord(b.micMid ?? "I")})`;
  }
  if (m === "disk" && b.disk) {
    const [s, r] = b.disk;
    return r === null
      ? `${b.content} disk, S ≥ ${s} mm, susceptible only`
      : `${b.content} disk, S ≥ ${s}, R ≤ ${r} mm (${midWord(b.diskMid ?? "I")})`;
  }
  return null;
}
/** The category from the copied table only; anything else is "No breakpoint set". */
export function interpret(o: OrgId, ab: AbId, ctx: Ctx, m: Method, raw: string): Reading {
  const b = bpFor(o, ab, ctx);
  if (!b)
    return {
      none: true,
      basis: `No row in ${BP_SHORT} for ${GROUP_WORD[org(o).group]} and this specimen`,
    };
  const src = `${BP_SHORT} Table ${b.table} · ${b.row}`;
  const words = bpWords(b, m);
  if (!words) {
    const why = (m === "mic" ? b.micNo : b.diskNo) ?? "No breakpoint for this method";
    return { none: true, basis: `${why} · ${src}`, note: b.note };
  }
  const v = num(raw);
  const basis = `${words} · ${src}`;
  if (v === null) return { basis, note: b.note };
  const [s, r] = m === "mic" ? b.mic! : b.disk!;
  const mid = (m === "mic" ? b.micMid : b.diskMid) ?? "I";
  const isS = m === "mic" ? v <= s : v >= s;
  const isR = r !== null && (m === "mic" ? v >= r : v <= r);
  if (b.screen) {
    const screen = isS ? "negative" : isR || r === null ? "positive" : undefined;
    if (!screen) return { none: true, why: "No category between S and R", basis, note: b.note };
    return { screen, screenWord: b.screenWord?.[screen], basis, note: b.note };
  }
  if (isS) return { cat: "S", basis, note: b.note };
  if (isR) return { cat: "R", basis, note: b.note };
  if (r === null)
    return { none: true, why: "Above a susceptible-only breakpoint", basis, note: b.note };
  if (mid === "none")
    return { none: true, why: "No category between S and R", basis, note: b.note };
  return { cat: mid, basis, note: b.note };
}

/* ─── Cultures ────────────────────────────────────────────────────────────────────────────────────── */

export type Quant = "none" | "occasional" | "few" | "moderate" | "many";
export const QUANT_WORD: Record<Quant, string> = {
  none: "None seen",
  occasional: "Occasional",
  few: "Few",
  moderate: "Moderate",
  many: "Many",
};
export const GRAM_FINDINGS = [
  "Gram-negative rods",
  "Gram-positive cocci in clusters",
  "Gram-positive cocci in chains",
  "Gram-positive diplococci",
  "Gram-negative diplococci",
  "Gram-positive rods",
  "Yeasts seen",
  "No organisms seen",
] as const;
export interface Gram {
  found: string[];
  /** Not asked of blood culture broth. */
  cells?: Quant;
  epi?: Quant;
  note?: string;
  by: string;
  at: When;
}
export type Growth = "none" | "growth" | "mixed" | "scanty";
export const GROWTH_WORD: Record<Growth, string> = {
  none: "No growth",
  growth: "Growth",
  mixed: "Mixed growth",
  scanty: "Scanty growth",
};
export interface Plate {
  day: number;
  at: When;
  by: string;
  growth: Growth;
  media: string[];
  text: string;
  /** Urine: the colony count in words (CFU/mL), never interpreted by the desk. */
  count?: string;
}
export interface Bottle {
  id: string;
  kind: "Aerobic" | "Anaerobic" | "Paediatric";
  loaded: When;
  flag?: When;
}
export interface AstRow {
  ab: AbId;
  method: Method;
  raw: string;
  /** Chosen by hand where no breakpoint is set (or to overrule), always with a reason. */
  hand?: { cat?: Sir; why: string };
  /** Released to the clinician: unset follows the sample cascade rule. */
  release?: boolean;
}
export interface Isolate {
  no: number;
  org: OrgId;
  how: string;
  by: string;
  at: When;
  ast: AstRow[];
  astAt?: When;
  astBy?: string;
}
export interface MicroCrit {
  what: string;
  raised: When;
  state: "open" | "acknowledged";
  calls: Call[];
  ack?: { by: string; at: string };
}
export interface Report {
  at: When;
  by: string;
  text: string;
  /** The scientist's own comment on the report, apart from what the record builds. */
  comment?: string;
}
export interface Culture {
  id: string;
  pt: string;
  type: SpecType;
  site?: string;
  from: string;
  urgent?: boolean;
  collected: When;
  received: When;
  orderedBy: string;
  question?: string;
  gram?: Gram;
  bottles?: Bottle[];
  plates: Plate[];
  isolates: Isolate[];
  crit?: MicroCrit;
  prelims: Report[];
  final?: Report;
}
/** A past isolate in this year's register (invented for the demo), for the antibiogram and the export. */
export interface PastIsolate {
  id: string;
  pt: string;
  sex: "F" | "M";
  age: number;
  type: SpecType;
  ward: string;
  date: string;
  org: OrgId;
  ast: { ab: AbId; method: Method; raw: string }[];
}
export interface MicroState {
  cultures: Culture[];
  past: PastIsolate[];
}

/** Day in progress: days since receipt. */
export const dayOf = (c: Culture) => c.received.d;
export const dayBand = (c: Culture) =>
  dayOf(c) >= 3 ? "Day 3+" : (`Day ${dayOf(c)}` as "Day 0" | "Day 1" | "Day 2");
export const DAY_BANDS = ["Day 0", "Day 1", "Day 2", "Day 3+"] as const;

/** The first bottle to flag positive. */
export const firstFlag = (c: Culture) =>
  (c.bottles ?? []).filter((b) => b.flag).sort((a, b) => minsBetween(b.flag!, a.flag!))[0];
export const ttp = (b: Bottle) => (b.flag ? minsBetween(b.loaded, b.flag) : null);
/** Minutes in the incubator so far, at the desk's clock. */
export const NOW_WHEN: When = { d: 0, t: "10:40" };
export const incubated = (c: Culture) => {
  const first = (c.bottles ?? [])[0];
  return first ? minsBetween(first.loaded, NOW_WHEN) : 0;
};
/** Five days, the incubation the ICMR SOP and the Irish guideline give for automated systems. */
export const FIVE_DAYS = 5 * 24 * 60;

export const organismsSeen = (g?: Gram) => !!g && g.found.some((f) => f !== "No organisms seen");
export const positive = (c: Culture) =>
  c.type === "blood"
    ? !!firstFlag(c)
    : c.isolates.length > 0 || c.plates.some((p) => p.growth !== "none");

export type Next =
  | "phone"
  | "gram"
  | "bottles"
  | "plates"
  | "prelim"
  | "identify"
  | "ast"
  | "final"
  | "ng5"
  | "done";
export const NEXT_WORD: Record<Next, string> = {
  phone: "Phone the critical",
  gram: "Gram stain",
  bottles: "In the incubator",
  plates: "Read plates",
  prelim: "Preliminary report",
  identify: "Identify",
  ast: "Read AST",
  final: "Final report",
  ng5: "Final: no growth at 5 days",
  done: "Reported",
};
export const NEXT_RANK: Record<Next, number> = {
  phone: 0,
  gram: 1,
  plates: 2,
  ng5: 3,
  prelim: 4,
  identify: 5,
  ast: 6,
  final: 7,
  bottles: 8,
  done: 9,
};
export function nextOf(c: Culture): Next {
  if (c.crit?.state === "open") return "phone";
  if (c.final) return "done";
  const day = dayOf(c);
  if (c.type === "blood") {
    if (!firstFlag(c)) {
      if (incubated(c) >= FIVE_DAYS) return "ng5";
      if (incubated(c) >= 48 * 60 && !c.prelims.length) return "prelim";
      return "bottles";
    }
    if (!c.gram) return "gram";
  } else if (!c.gram && c.type !== "stool") return "gram";
  const last = c.plates.at(-1);
  const growing = c.plates.some((p) => p.growth !== "none");
  if (day >= 1 && (!last || last.day < day) && !c.isolates.length) return "plates";
  if ((organismsSeen(c.gram) || growing) && !c.prelims.length) return "prelim";
  if (growing && !c.isolates.length) return "identify";
  if (c.isolates.some((i) => !i.astAt)) return "ast";
  if (c.isolates.length || (last && last.growth === "none" && day >= 2)) return "final";
  return day >= 1 ? "plates" : "bottles";
}

/* ─── Reading an isolate's panel ──────────────────────────────────────────────────────────────────── */

export interface RowView {
  row: AstRow;
  read: Reading;
  /** The category that will be reported: the table's, or the hand-chosen one. */
  cat?: Sir;
  release: boolean;
}
/** Agents an Enterobacterales isolate shows only when it is resistant to ceftriaxone (sample cascade rule). */
const ENT_RESERVE: AbId[] = ["tzp", "fep", "mem", "etp", "ipm", "amk", "caz"];
const PSE_RESERVE: AbId[] = ["mem", "ipm", "fep", "amk", "lvx", "tob"];
const STA_RESERVE: AbId[] = ["van", "rif", "lvx"];
const SPN_RESERVE: AbId[] = ["mem", "lvx", "rif", "van"];
const STY_STOOL: AbId[] = ["amp", "cip", "pef", "sxt"];
/**
 * The sample selective-reporting rule (not signed; the lab and the medicines committee set the real one): first-line
 * agents are released; broader agents only when the isolate is resistant to the narrower ones; nitrofurantoin only on
 * urine; Salmonella from stool shows ampicillin, a fluoroquinolone and trimethoprim-sulfamethoxazole only (CLSI M100
 * Table 2A-2, as summarised in the Wisconsin State Laboratory of Hygiene's Ed34 update); screens are released as words.
 */
export function cascade(
  c: Culture,
  iso: Isolate,
  ab: AbId,
  cats: Partial<Record<AbId, Sir>>,
  read: Reading,
) {
  const g = org(iso.org).group;
  if (!read.cat && !read.screen) return false;
  if (ab === "nit") return c.type === "urine";
  if (iso.org === "sty" && c.type === "stool") return STY_STOOL.includes(ab);
  if (g === "ent") return ENT_RESERVE.includes(ab) ? cats.cro === "R" || cats.cxm === "R" : true;
  if (g === "pse") return PSE_RESERVE.includes(ab) ? cats.caz === "R" || cats.tzp === "R" : true;
  if (g === "sta") return STA_RESERVE.includes(ab) ? screenOf(iso, "fox", c) === "positive" : true;
  return SPN_RESERVE.includes(ab) ? screenOf(iso, "oxa", c) === "positive" : true;
}
const screenOf = (iso: Isolate, ab: AbId, c: Culture) => {
  const r = iso.ast.find((x) => x.ab === ab);
  return r ? interpret(iso.org, ab, ctxOf(c.type), r.method, r.raw).screen : undefined;
};
export function readPanel(c: Culture, iso: Isolate): RowView[] {
  const ctx = ctxOf(c.type);
  const reads = iso.ast.map((row) => {
    const read = interpret(iso.org, row.ab, ctx, row.method, row.raw);
    return { row, read, cat: row.hand?.cat ?? read.cat };
  });
  const cats: Partial<Record<AbId, Sir>> = {};
  for (const r of reads) if (r.cat) cats[r.row.ab] = r.cat;
  return reads.map((r) => ({
    ...r,
    release:
      r.row.release ??
      (r.row.hand?.cat ? r.row.hand.cat === "R" : cascade(c, iso, r.row.ab, cats, r.read)),
  }));
}
/** The worklist's one-line AST summary: "AST: 2 R of 9", "AST to read", or nothing before an isolate. */
export function astSummary(c: Culture): string | null {
  if (!c.isolates.length) return null;
  const read = c.isolates.filter((i) => i.astAt);
  if (!read.length) return "AST to read";
  const rows = read.flatMap((i) => readPanel(c, i)).filter((v) => v.row.raw);
  const r = rows.filter((v) => v.cat === "R" || v.read.screen === "positive").length;
  const left = c.isolates.length - read.length;
  return `AST: ${r} R of ${rows.length}${left ? ` · ${left} to read` : ""}`;
}
/** A released row in words, for the report: "Ceftriaxone R (resistant)". */
export const rowWord = (v: RowView) =>
  v.read.screen
    ? `${ABS[v.row.ab].name}: ${v.read.screen === "positive" ? "positive" : "negative"}`
    : `${ABS[v.row.ab].name} ${v.cat ?? "not read"}`;

/** The report text, preliminary or final, from what the culture holds. */
export function reportText(c: Culture, final: boolean): string {
  const lines: string[] = [];
  if (c.gram)
    lines.push(
      `Gram stain: ${c.gram.found.join(", ")}${c.gram.cells ? `; pus cells ${QUANT_WORD[c.gram.cells].toLowerCase()}` : ""}.`,
    );
  const f = firstFlag(c);
  if (c.type === "blood") {
    if (f) lines.push(`Positive after ${hoursWord(ttp(f)!)} (${f.kind.toLowerCase()} bottle).`);
    else {
      const h = Math.floor(incubated(c) / 60);
      lines.push(
        final && incubated(c) >= FIVE_DAYS
          ? "No growth after 5 days of incubation."
          : `No growth after ${h >= 48 ? `${Math.floor(h / 24)} days` : `${h} hours`} of incubation.`,
      );
    }
  }
  const last = c.plates.at(-1);
  if (c.type !== "blood" && last)
    lines.push(
      `${GROWTH_WORD[last.growth]}${last.count ? `, ${last.count}` : ""}${last.text ? `: ${last.text}` : ""}.`,
    );
  for (const iso of c.isolates) {
    lines.push(`Isolate ${iso.no}: ${org(iso.org).name}.`);
    const out = readPanel(c, iso).filter((v) => v.release);
    if (out.length) lines.push(`Reported: ${out.map(rowWord).join("; ")}.`);
    else if (!iso.astAt) lines.push("Susceptibility to follow.");
  }
  if (!final && !c.isolates.length && positive(c)) lines.push("Identification to follow.");
  if (c.isolates.some((i) => i.astAt))
    lines.push(`Interpreted with ${BP_STANDARD} breakpoints (S, I, SDD, R).`);
  lines.push(final ? "Final report." : "Preliminary report: a final report follows.");
  return lines.join(" ");
}

/* ─── The WHONET-style export and the antibiogram ─────────────────────────────────────────────────── */

/** One isolate as the export and the antibiogram read it. */
export interface Flat {
  id: string;
  spec: string;
  pt: string;
  sex: string;
  age: string;
  ward: string;
  date: string;
  type: SpecType;
  org: OrgId;
  no: number;
  status: string;
  rows: { ab: AbId; method: Method; raw: string; cat?: Sir; screen?: "negative" | "positive" }[];
}
const SPEC_CODE: Record<SpecType, string> = {
  blood: "Blood",
  urine: "Urine",
  pus: "Pus",
  csf: "Cerebrospinal fluid",
  sputum: "Sputum",
  stool: "Stool",
};
/** Column for an antibiotic and method: `CRO_ND30` (CLSI, disk, 30 µg) or `CIP_NM` (CLSI, MIC). */
export const colOf = (ab: AbId, m: Method, content?: string) =>
  `${ABS[ab].code}_N${m === "disk" ? "D" : "M"}${m === "disk" && content ? (/^[\d.]+/.exec(content)?.[0] ?? "").replace(".", "_") : ""}`;

export function flatten(
  s: MicroState,
  pt: (id: string) => { no: string; sex: string; age: string },
): Flat[] {
  const out: Flat[] = [];
  for (const p of s.past)
    out.push({
      id: p.id,
      spec: p.id,
      pt: p.pt,
      sex: p.sex,
      age: `${p.age}`,
      ward: p.ward,
      date: p.date,
      type: p.type,
      org: p.org,
      no: 1,
      status: "Final",
      rows: p.ast.map((r) => {
        const read = interpret(p.org, r.ab, ctxOf(p.type), r.method, r.raw);
        return { ...r, cat: read.cat, screen: read.screen };
      }),
    });
  for (const c of s.cultures)
    for (const iso of c.isolates.filter((i) => i.astAt)) {
      const p = pt(c.pt);
      out.push({
        id: `${c.id}-${iso.no}`,
        spec: c.id,
        pt: p.no,
        sex: p.sex,
        age: p.age,
        ward: c.from,
        date: `2026-12-${String(11 - c.collected.d).padStart(2, "0")}`,
        type: c.type,
        org: iso.org,
        no: iso.no,
        status: c.final ? "Final" : "Preliminary",
        rows: readPanel(c, iso).map((v) => ({
          ab: v.row.ab,
          method: v.row.method,
          raw: v.row.raw,
          cat: v.cat,
          screen: v.read.screen,
        })),
      });
    }
  return out;
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** CSV with WHONET's field names; names are left out of the file. */
export function whonetCsv(rows: Flat[]): string {
  const cols = new Map<string, { ab: AbId; method: Method }>();
  for (const r of rows)
    for (const x of r.rows.filter((y) => y.raw)) {
      const b = bpFor(r.org, x.ab, ctxOf(r.type));
      cols.set(colOf(x.ab, x.method, b?.content), { ab: x.ab, method: x.method });
    }
  const abCols = [...cols.keys()].sort();
  const head = [
    "Laboratory",
    "Identification number",
    "Sex",
    "Age",
    "Location",
    "Specimen number",
    "Specimen date",
    "Specimen type",
    "Isolate number",
    "Organism",
    "MRSA screening test",
    "Comment",
    ...abCols,
  ];
  const lines = [head.join(",")];
  for (const r of rows) {
    const fox = r.rows.find((x) => x.ab === "fox");
    const byCol = new Map<string, string>();
    for (const x of r.rows) {
      const b = bpFor(r.org, x.ab, ctxOf(r.type));
      byCol.set(colOf(x.ab, x.method, b?.content), x.raw);
    }
    lines.push(
      [
        "Lubiri RRH",
        r.pt,
        r.sex,
        r.age,
        r.ward,
        r.spec,
        r.date,
        SPEC_CODE[r.type],
        `${r.no}`,
        org(r.org).name,
        fox?.screen ? (fox.screen === "positive" ? "+" : "-") : "",
        `${r.status}; ${BP_SHORT}; sample data`,
        ...abCols.map((k) => byCol.get(k) ?? ""),
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return lines.join("\n");
}

/** CLSI M39: fewer than 30 isolates is too few for a percentage. */
export const MIN_ISOLATES = 30;
export interface AbgCell {
  tested: number;
  s: number;
  i: number;
  /** Susceptible-dose dependent, counted apart from S and I. */
  sdd: number;
}
/** First isolate of a species per patient in the period (CLSI M39, GLASS), then %S per organism and agent. */
export function antibiogram(rows: Flat[], only?: SpecType) {
  const seen = new Set<string>();
  const firsts = [...rows]
    .filter((r) => !only || r.type === only)
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((r) => {
      const k = `${r.pt}|${r.org}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  const out = new Map<OrgId, { n: number; dupes: number; cells: Map<AbId, AbgCell> }>();
  for (const r of firsts) {
    const o = out.get(r.org) ?? { n: 0, dupes: 0, cells: new Map() };
    o.n += 1;
    for (const x of r.rows) {
      if (x.screen || !x.cat) continue;
      const c = o.cells.get(x.ab) ?? { tested: 0, s: 0, i: 0, sdd: 0 };
      c.tested += 1;
      if (x.cat === "S") c.s += 1;
      if (x.cat === "I") c.i += 1;
      if (x.cat === "SDD") c.sdd += 1;
      o.cells.set(x.ab, c);
    }
    out.set(r.org, o);
  }
  const total = rows.filter((r) => !only || r.type === only).length;
  return { orgs: out, dupes: total - firsts.length, firsts: firsts.length };
}

/* ─── Work for Today ──────────────────────────────────────────────────────────────────────────────── */

export const openCrits = (s: MicroState) => s.cultures.filter((c) => c.crit?.state === "open");
