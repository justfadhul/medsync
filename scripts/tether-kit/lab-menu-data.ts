/**
 * The test menu's state for the Lab Desk (the lab canvas's test-menu artboards): which catalogue tests this
 * hospital offers, in-house or referred, in which section, with what hours, its own stated turnaround and its
 * partner; and the hospital's profiles (several tests, one order). Tests, sections, results, units and levels
 * come from the catalogue proposal (lab-menu-catalogue.ts, generated, not signed). A stated turnaround starts
 * empty: it is the lab's own figure, never a clinical target.
 */
import type { CatTest, Level, SectionKey } from "./lab-menu-catalogue";
import type { RangeSet } from "./lab-menu-ranges";

import { CATALOGUE, LEVELS, SECTIONS } from "./lab-menu-catalogue";

export type Where = "in" | "ref" | "off";
export const WHERE_WORD: Record<Where, string> = {
  in: "In-house",
  ref: "Referred",
  off: "Not offered",
};
export type Hours = "24h" | "working" | "monsat" | "custom" | "";
export const HOURS_WORD: Record<Hours, string> = {
  "24h": "24 h",
  working: "Working hours",
  monsat: "Mon–Sat",
  custom: "Custom",
  "": "Not set",
};
export interface MenuEntry {
  where: Where;
  /** The lab's own section, when it differs from the recommended one. */
  section?: SectionKey;
  hours: Hours;
  /** The lab's stated turnaround in hours, as typed; "" until the lab sets it. */
  tat: string;
  /** Partner id for a referred test, or where it goes when the analyser is down. */
  partner: string;
  reagentOut?: boolean;
}
export interface Profile {
  id: string;
  name: string;
  tests: string[];
  note: string;
}
/**
 * The lab's own reference ranges and critical limits per result (keyed by `rkey`), over the published sample in
 * lab-menu-ranges.ts. A saved edit is a draft waiting for the lead and the CSO; the signed set (or the sample)
 * stays in effect until the CSO signs, then the draft becomes the signed set.
 */
export interface RangeEdit {
  signed?: RangeSet;
  draft?: { set: RangeSet; sign: string; by: string };
}
export type RangeEdits = Record<string, RangeEdit>;
export interface MenuState {
  level: Level | null;
  entries: Record<string, MenuEntry>;
  profiles: Profile[];
  ranges: RangeEdits;
}

/** When the sign queue settles a range draft: put it in effect, or drop it. */
export function settleRange(menu: MenuState, key: string, apply: boolean) {
  const e = menu.ranges[key];
  if (!e?.draft) return;
  if (apply) e.signed = e.draft.set;
  delete e.draft;
}

export const LEVEL_WORD: Record<Level, string> = {
  "HC II": "Health centre II",
  "HC III": "Health centre III",
  "HC IV": "Health centre IV",
  GH: "General hospital",
  RRH: "Regional referral",
  NRH: "National referral",
  Reference: "Reference laboratory",
};
export const sectionName = (k: SectionKey) => SECTIONS.find((x) => x.key === k)!.name;
export const cat = (id: string) => CATALOGUE.find((t) => t.id === id)!;
const idx = (l: Level) => LEVELS.indexOf(l);

/**
 * Where a hospital at a level usually does each test (sample rule over the proposal): a test whose lowest level
 * is at or below this one is done in-house when its usual route is in-house, else referred; a test for a higher
 * level is referred up; reference-laboratory tests are referred only from regional referral level up.
 */
export function placeAt(t: CatTest, level: Level): Where | null {
  if (t.level === "Reference") return idx(level) >= idx("RRH") ? "ref" : null;
  if (idx(t.level) <= idx(level))
    return t.route === "in" || idx(level) >= idx("NRH") ? "in" : "ref";
  return idx(t.level) - idx(level) <= 2 ? "ref" : null;
}
export function fromLevel(level: Level, hours: Hours): Record<string, MenuEntry> {
  const out: Record<string, MenuEntry> = {};
  for (const t of CATALOGUE) {
    const w = placeAt(t, level);
    if (w) out[t.id] = { where: w, hours: w === "in" ? hours : "", tat: "", partner: "" };
  }
  return out;
}
export const levelCounts = (level: Level) => {
  const e = Object.values(fromLevel(level, ""));
  return {
    in: e.filter((x) => x.where === "in").length,
    ref: e.filter((x) => x.where === "ref").length,
  };
};

export function menuSeed(): MenuState {
  const entries = fromLevel("RRH", "24h");
  const set = (id: string, x: Partial<MenuEntry>) => {
    if (entries[id]) Object.assign(entries[id], x);
  };
  set("fbc", { tat: "2" });
  set("esr", { hours: "monsat", tat: "4" });
  set("coag_screen", { tat: "2", reagentOut: true });
  set("urea_electrolytes", { tat: "2" });
  set("lft", { tat: "2" });
  set("urinalysis_complete", { section: "clinical_chemistry", tat: "1" });
  set("malaria_smear", { tat: "1" });
  for (const id of ["c3_c4", "ana_ifa", "anti_dsdna"]) set(id, { tat: "168", partner: "pa" });
  return {
    level: "RRH",
    entries,
    ranges: {},
    profiles: [
      {
        id: "pf1",
        name: "Antenatal profile (first visit)",
        tests: [
          "haemoglobin",
          "blood_group",
          "dual_hiv_syphilis_rdt",
          "hbsag",
          "urinalysis_dipstick",
          "malaria_rdt",
        ],
        note: "Doctors see it as one line in ordering.",
      },
      {
        id: "pf2",
        name: "Pre-operative bloods",
        tests: ["fbc", "urea_electrolytes", "coag_screen", "group_and_save"],
        note: "Used by theatre lists. Group and save goes to Blood transfusion by its own section.",
      },
      {
        id: "pf3",
        name: "Medical check-up",
        tests: [
          "fbc",
          "lft",
          "urea_electrolytes",
          "lipid_panel",
          "hba1c",
          "urinalysis_complete",
          "hbsag",
        ],
        note: "Used by the wellness clinic. Each test is billed by its own line.",
      },
      {
        id: "pf4",
        name: "Lupus work-up",
        tests: ["ana_ifa", "anti_dsdna", "c3_c4", "fbc", "urinalysis_complete", "upcr"],
        note: "Built by the physicians. The referred tests leave on one manifest with the partner.",
      },
    ],
  };
}
