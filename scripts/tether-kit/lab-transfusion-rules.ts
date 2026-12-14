/**
 * The transfusion laboratory's rule table, written from the sources in docs/lab/tether-desk/TRANSFUSION-RESEARCH.md
 * and shown on the desk as a published sample, not CSO-signed. Pure functions only: the ABO/RhD interpretation of a
 * forward and reverse group, the compatibility of a unit for a patient, the emergency group O choice, sample
 * validity and the time-out-of-fridge limits. No dose, transfusion trigger or threshold appears here.
 */

export type Abo = "O" | "A" | "B" | "AB";
export type Rh = "pos" | "neg";
export interface BloodGroup {
  abo: Abo;
  rh: Rh;
}
export const ABOS: Abo[] = ["O", "A", "B", "AB"];
export const GROUPS: BloodGroup[] = (["pos", "neg"] as Rh[]).flatMap((rh) =>
  ABOS.map((abo) => ({ abo, rh })),
);
export const groupKey = (g: BloodGroup) => `${g.abo}${g.rh}`;
/** "O RhD positive": the full words, used in confirmations and on the card. Group letters take no colour. */
export const groupWord = (g: BloodGroup) =>
  `${g.abo} RhD ${g.rh === "pos" ? "positive" : "negative"}`;
/** "O pos": the short form for table cells. */
export const groupShort = (g: BloodGroup) => `${g.abo} ${g.rh}`;
export const sameGroup = (a?: BloodGroup | null, b?: BloodGroup | null) =>
  !!a && !!b && a.abo === b.abo && a.rh === b.rh;

export type Component = "wb" | "rcc" | "ffp" | "plt";
export const COMPONENT_WORD: Record<Component, string> = {
  wb: "Whole blood",
  rcc: "Red cells",
  ffp: "Fresh frozen plasma",
  plt: "Platelets",
};
/** Components that carry red cells: crossmatched, and counted against the red cell stock levels. */
export const RED: readonly Component[] = ["wb", "rcc"];

/** Every rule names one of these. */
export const SRC = {
  who: "WHO, The Clinical Use of Blood (2001)",
  bsh: "BSH pre-transfusion compatibility guideline (Milkins et al. 2013)",
  plt: "BSH platelet guideline (Estcourt et al. 2017)",
  shot: "SHOT Bite 10, Why two samples? (2018)",
  vic: "Victoria Department of Health, emergency group O (2025)",
  isbt: "ISBT haemovigilance definitions (2011, TRALI 2013)",
  ug: "Okello et al., PLoS One 2022 (Kampala practice)",
} as const;
export const SAMPLE_NOTE = "Sample, not CSO-signed";

/* ─── Storage and time limits (WHO 2001, pp. 108, 113–114; BSH 2012, 3.7.2, 3.9.2) ──────────────── */

export const LIMITS = {
  /** Red cells and whole blood out of the fridge longer than this never go back into stock (WHO 2001, p. 113). */
  backMins: 30,
  /** Complete the transfusion within this many hours of starting (WHO 2001, figure 6.9 and p. 113). */
  completeHours: 4,
  /** Crossmatched units are reserved for at most this long after the time requested (WHO 2001, p. 108). */
  reserveHours: 48,
  /** Thawed plasma kept at 2–6 °C is transfused within this many hours (WHO 2001, p. 114). */
  thawedHours: 24,
  /** Days a sample stays valid if the patient was transfused or pregnant in the last 3 months (BSH 2012, 3.7.2). */
  recentDays: 3,
  /** Months a sample stays valid otherwise (BSH 2012, 3.7.2). */
  otherMonths: 3,
  /** Days to keep the pre-transfusion sample after transfusion (BSH 2012, 3.9.2). */
  keepDays: 3,
} as const;
export const STORE: Record<
  Component,
  { band: string; place: string; life: string; source: string }
> = {
  wb: {
    band: "+2 °C to +6 °C, never frozen",
    place: "Blood bank fridge",
    life: "35 days in CPDA-1",
    source: `${SRC.who}, pp. 113 and section 5`,
  },
  rcc: {
    band: "+2 °C to +6 °C, never frozen",
    place: "Blood bank fridge",
    life: "35 days in CPDA-1",
    source: `${SRC.who}, pp. 113 and section 5`,
  },
  ffp: {
    band: "–25 °C or colder",
    place: "Plasma freezer",
    life: "Up to 1 year frozen; after thawing, within 30 minutes, or 2–6 °C and within 24 hours",
    source: `${SRC.who}, pp. 113–114`,
  },
  plt: {
    band: "20 °C to 24 °C on an agitator, never refrigerated",
    place: "Platelet agitator",
    life: "3 or 5 days by bag type",
    source: `${SRC.who}, p. 113`,
  },
};

/* ─── ABO and RhD grouping (BSH 2012, 4.3; WHO 2001, p. 109) ─────────────────────────────────────── */

/** A tile or tube reaction in words: no grading numbers are set. Weak and mixed field are anomalies (BSH 4.7–4.8). */
export type Rx = "neg" | "pos" | "weak" | "mf";
export const RX_WORD: Record<Rx, string> = {
  neg: "Negative",
  pos: "Positive",
  weak: "Weak",
  mf: "Mixed field",
};
export interface Reactions {
  antiA: Rx | "";
  antiB: Rx | "";
  antiD1: Rx | "";
  antiD2: Rx | "";
  a1Cells: Rx | "";
  bCells: Rx | "";
}
export const NO_RX: Reactions = {
  antiA: "",
  antiB: "",
  antiD1: "",
  antiD2: "",
  a1Cells: "",
  bCells: "",
};
export const RX_ROWS: { key: keyof Reactions; label: string; part: "Forward" | "Reverse" }[] = [
  { key: "antiA", label: "Anti-A", part: "Forward" },
  { key: "antiB", label: "Anti-B", part: "Forward" },
  { key: "antiD1", label: "Anti-D, first", part: "Forward" },
  { key: "antiD2", label: "Anti-D, second", part: "Forward" },
  { key: "a1Cells", label: "A1 cells", part: "Reverse" },
  { key: "bCells", label: "B cells", part: "Reverse" },
];
/** What the patient's plasma should do to A1 and B cells for each forward group: the naturally occurring antibodies. */
const REVERSE: Record<Abo, [Rx, Rx]> = {
  O: ["pos", "pos"],
  A: ["neg", "pos"],
  B: ["pos", "neg"],
  AB: ["neg", "neg"],
};
export interface Interpretation {
  group: BloodGroup | null;
  /** Why the reactions do not give a group: a discrepancy that blocks group-specific issue. */
  problem: string | null;
  /** The reactions still to enter. */
  missing: number;
}
/** The group from the reactions, or the discrepancy that stops it (BSH 2012, 4.3.1, 4.3.2, 4.7). */
export function interpret(r: Reactions): Interpretation {
  const missing = Object.values(r).filter((v) => v === "").length;
  if (missing) return { group: null, problem: null, missing };
  const odd = RX_ROWS.filter((x) => r[x.key] === "weak" || r[x.key] === "mf");
  if (odd.length)
    return {
      group: null,
      problem: `${odd.map((x) => `${x.label} ${RX_WORD[r[x.key] as Rx].toLowerCase()}`).join(", ")}: investigate before issue (BSH 2012, 4.7–4.8)`,
      missing: 0,
    };
  const a = r.antiA === "pos";
  const b = r.antiB === "pos";
  const abo: Abo = a && b ? "AB" : a ? "A" : b ? "B" : "O";
  const [ea1, eb] = REVERSE[abo];
  if (r.a1Cells !== ea1 || r.bCells !== eb) {
    const rev = (Object.keys(REVERSE) as Abo[]).find(
      (k) => REVERSE[k][0] === r.a1Cells && REVERSE[k][1] === r.bCells,
    );
    return {
      group: null,
      problem: `Forward group ${abo}, reverse group ${rev ?? "fits no group"}: forward and reverse disagree`,
      missing: 0,
    };
  }
  if (r.antiD1 !== r.antiD2)
    return {
      group: null,
      problem: "The two anti-D tests disagree (BSH 2012, 4.3.2 and 4.8.4)",
      missing: 0,
    };
  return { group: { abo, rh: r.antiD1 === "pos" ? "pos" : "neg" }, problem: null, missing: 0 };
}

/* ─── Who must have RhD negative (BSH 2012, 7.8; BSH platelet guideline 2017) ────────────────────── */

export interface PtFacts {
  sex: "Female" | "Male";
  years: number;
  /** Has, or has had, immune anti-D. */
  antiD?: boolean;
}
/** D negative red cells always: women under 51, anyone under 18, immune anti-D (BSH 2012, 7.8.3). */
export const mustBeNeg = (p: PtFacts) =>
  (p.sex === "Female" && p.years < 51) || p.years < 18 || !!p.antiD;

/* ─── Compatibility of one unit for one patient ──────────────────────────────────────────────────── */

export type Verdict = "identical" | "compatible" | "reason" | "blocked";
export interface Compat {
  verdict: Verdict;
  /** One sentence: why, in words. */
  why: string;
  source: string;
}
/** The plasma table read the other way: which plasma groups a patient may have (WHO 2001, figure 6.7). */
export const PLASMA_OK: Record<Abo, Abo[]> = {
  O: ["O", "A", "B", "AB"],
  A: ["A", "AB"],
  B: ["B", "AB"],
  AB: ["AB"],
};
/** Red cells the patient may have, in the order to choose them (WHO 2001, figure 6.6; BSH 2012, 7.7.1–7.7.3). */
export const RED_OK: Record<Abo, Abo[]> = {
  O: ["O"],
  A: ["A", "O"],
  B: ["B", "O"],
  AB: ["AB", "A", "B", "O"],
};

/**
 * Can this unit go to this patient? `pt` null means the group is not established: only group O red cells then
 * (BSH 2012, 7.7.4 and 8.6.2), chosen by the emergency rule.
 */
export function compat(c: Component, unit: BloodGroup, pt: BloodGroup | null, f: PtFacts): Compat {
  if (c === "ffp") {
    if (!pt)
      return {
        verdict: unit.abo === "AB" ? "compatible" : "blocked",
        why:
          unit.abo === "AB"
            ? "Group not established: AB plasma suits every group"
            : "Group not established: only AB plasma suits every group",
        source: `${SRC.who}, figure 6.7`,
      };
    if (unit.abo === pt.abo)
      return { verdict: "identical", why: "Same ABO group", source: `${SRC.who}, figure 6.7` };
    return PLASMA_OK[pt.abo].includes(unit.abo)
      ? {
          verdict: "compatible",
          why: `Group ${unit.abo} plasma suits a group ${pt.abo} patient`,
          source: `${SRC.who}, figure 6.7`,
        }
      : {
          verdict: "blocked",
          why: `Group ${unit.abo} plasma carries antibodies against group ${pt.abo} cells`,
          source: `${SRC.who}, figure 6.7`,
        };
  }
  if (c === "plt") {
    if (!pt)
      return {
        verdict: "blocked",
        why: "Group the patient first: platelets are chosen by group",
        source: SRC.plt,
      };
    const rhNeed = pt.rh === "neg" && unit.rh === "pos" && f.sex === "Female" && f.years < 51;
    if (unit.abo !== pt.abo) {
      const o = unit.abo === "O";
      return {
        verdict: "reason",
        why: o
          ? "Group O platelets for a non-O patient: only if tested negative for high-titre anti-A and anti-B"
          : "Not ABO identical: acceptable to reduce wastage; record why",
        source: SRC.plt,
      };
    }
    if (rhNeed)
      return {
        verdict: "reason",
        why: "RhD positive platelets for an RhD negative woman of childbearing potential: tell the clinician anti-D prophylaxis is needed",
        source: SRC.plt,
      };
    return { verdict: "identical", why: "Same ABO group", source: SRC.plt };
  }
  /* Red cells and whole blood. */
  const target = pt ?? null;
  if (!target) {
    if (unit.abo !== "O" || c === "wb")
      return {
        verdict: "blocked",
        why: "Group not established: group O red cells only",
        source: `${SRC.bsh}, 7.7.4 and 8.6.2`,
      };
  } else if (c === "wb" && unit.abo !== target.abo) {
    return {
      verdict: "blocked",
      why: "Whole blood carries plasma: ABO identical only (the desk's reading of WHO figures 6.6 and 6.7)",
      source: `${SRC.who}, figures 6.6–6.7`,
    };
  } else if (!RED_OK[target.abo].includes(unit.abo)) {
    return {
      verdict: "blocked",
      why: `Group ${unit.abo} red cells for a group ${target.abo} patient: ABO incompatible`,
      source: `${SRC.who}, figure 6.6`,
    };
  }
  const ptRh: Rh = target?.rh ?? "neg";
  if (ptRh === "neg" && unit.rh === "pos") {
    if (mustBeNeg(f))
      return {
        verdict: "blocked",
        why: "RhD negative red cells always for this patient (a woman under 51, under 18, or anti-D)",
        source: `${SRC.bsh}, 7.8.3`,
      };
    return {
      verdict: "reason",
      why: "RhD positive red cells for an RhD negative patient: allowed for this patient; record why",
      source: `${SRC.bsh}, 7.8.1`,
    };
  }
  if (target && unit.abo === target.abo && unit.rh === target.rh)
    return { verdict: "identical", why: "Same ABO and RhD group", source: `${SRC.bsh}, 7.7.1` };
  return {
    verdict: "compatible",
    why: target
      ? `Not identical but compatible: say so on the compatibility tag`
      : "Group O, uncrossmatched: say so on the compatibility tag",
    source: `${SRC.bsh}, 7.6.3 and 7.21.3`,
  };
}

/* ─── Emergency group O (BSH 2012, 8.6.2–8.6.3; Victoria 2025) ───────────────────────────────────── */

export type Band = "child" | "female_young" | "female_older" | "male" | "unknown";
export const BAND_WORD: Record<Band, string> = {
  child: "Child, 18 or under",
  female_young: "Female, 50 or under",
  female_older: "Female, over 50",
  male: "Male, over 18",
  unknown: "Age or sex not known",
};
/** Which O: RhD negative for girls, women 50 or under and boys; RhD positive for women over 50 and men. */
export function emergencyRh(b: Band): { rh: Rh | null; why: string; source: string } {
  if (b === "unknown")
    return {
      rh: null,
      why: "Where age or sex cannot be determined, clinical judgement prevails: choose and record why",
      source: SRC.vic,
    };
  if (b === "female_older" || b === "male")
    return {
      rh: "pos",
      why: "O RhD positive: keeps O RhD negative for girls, women 50 or under and children",
      source: `${SRC.vic}; ${SRC.bsh}, 7.8.1`,
    };
  return {
    rh: "neg",
    why: "O RhD negative: a woman of childbearing potential or a child",
    source: `${SRC.vic}; ${SRC.bsh}, 7.8.3`,
  };
}
export const bandOf = (f: PtFacts): Band =>
  f.years <= 18
    ? "child"
    : f.sex === "Female"
      ? f.years <= 50
        ? "female_young"
        : "female_older"
      : "male";

/* ─── Antibody screen and crossmatch (BSH 2012, 7.3–7.5, 8.5) ───────────────────────────────────── */

export type Screen = "neg" | "pos" | "not_done";
export const SCREEN_WORD: Record<Screen, string> = {
  neg: "Negative",
  pos: "Positive",
  not_done: "Not done: no screening cells",
};
export type XmMethod = "is" | "iat";
export const XM_WORD: Record<XmMethod, string> = {
  is: "Immediate spin",
  iat: "Full (IAT)",
};
/** Why immediate spin cannot be used: it does not detect IgG antibodies (BSH 2012, 7.3.3 and 7.4.3). */
export const isBlocked = (screen: Screen | undefined, knownAb: boolean) =>
  screen === "pos" || knownAb
    ? "Positive screen or a known antibody: full IAT crossmatch only (BSH 2012, 7.3.3)"
    : undefined;
export const EI_WHY =
  "not used, as it needs automated, barcoded grouping and screening interfaced to the LIMS (BSH 2012, 7.5)";

/* ─── Clock arithmetic on "HH:MM" times of the sample day ───────────────────────────────────────── */

export const toMins = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
export const toClock = (m: number) => {
  const d = Math.floor(m / 1440);
  const r = ((m % 1440) + 1440) % 1440;
  const s = `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
  return d > 0 ? `${s} tomorrow` : s;
};
/** Back to the fridge by, and complete by, for a unit issued at `at`. */
export const issueLimits = (c: Component, at: string) =>
  c === "plt"
    ? {
        back: "Never into a fridge",
        complete: "As soon as possible",
        source: `${SRC.who}, p. 113`,
      }
    : {
        back: toClock(toMins(at) + LIMITS.backMins),
        complete: `${LIMITS.completeHours} hours from the start`,
        source: `${SRC.who}, pp. 113–114`,
      };

/* ─── ISBT haemovigilance words ──────────────────────────────────────────────────────────────────── */

export const REACTION_WORD = {
  ahtr: "Acute haemolytic",
  dhtr: "Delayed haemolytic",
  dstr: "Delayed serologic",
  fnhtr: "Febrile non-haemolytic",
  allergic: "Allergic",
  trali: "TRALI (lung injury)",
  taco: "TACO (circulatory overload)",
  tad: "Transfusion-associated dyspnoea",
  hypo: "Hypotensive",
  ptp: "Post-transfusion purpura",
  gvhd: "TA-GvHD",
  other: "Other",
  unclassified: "Not yet classified",
} as const;
export type ReactionKind = keyof typeof REACTION_WORD;
export const SEVERITY_WORD = {
  1: "Grade 1, non-severe",
  2: "Grade 2, severe",
  3: "Grade 3, life-threatening",
  4: "Grade 4, death",
} as const;
export type Severity = keyof typeof SEVERITY_WORD;
export const IMPUT_WORD = {
  definite: "Definite",
  probable: "Probable",
  possible: "Possible",
  unlikely: "Unlikely",
  excluded: "Excluded",
  pending: "Not yet assessed",
} as const;
export type Imputability = keyof typeof IMPUT_WORD;
