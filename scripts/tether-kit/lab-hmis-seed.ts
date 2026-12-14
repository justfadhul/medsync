/**
 * The register's past lines, 1 October to 10 December 2026, for the HMIS pages (lab-hmis-data.ts). Invented for the
 * demo by a seeded generator, so every load is the same: hospital numbers, wards, results and dates are made up;
 * positive cultures come from the microbiology seed's isolates, so they are not made here. Today's lines come from
 * the bench, cultures, the transfusion lab and send-outs. November has a malaria rise and a chemistry analyser
 * breakdown (23 to 26 November) so the outlier and 10.5 checks have something to find.
 */
import type { RejectReason } from "./lab-data";
import type { RegLine, Visit } from "./lab-hmis-data";
import type { SpecType } from "./lab-micro-data";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T>(r: () => number, xs: readonly (readonly [T, number])[]): T => {
  const total = xs.reduce((n, [, w]) => n + w, 0);
  let x = r() * total;
  for (const [v, w] of xs) {
    x -= w;
    if (x <= 0) return v;
  }
  return xs.at(-1)![0];
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Test id, name, specimen: the desk's own tests (lab-data.ts). */
const TESTS: Record<string, [string, string]> = {
  cbc: ["Full blood count", "EDTA whole blood"],
  bs: ["Malaria blood smear (B/S for MPs)", "Capillary or EDTA blood, thick and thin films"],
  mrdt: ["Malaria rapid diagnostic test (mRDT)", "Capillary blood"],
  rft: ["Urea, electrolytes and creatinine (RFTs)", "Serum"],
  lft: ["Liver function tests (LFTs)", "Serum"],
  rbg: ["Random blood glucose (laboratory)", "Fluoride plasma"],
  fbg: ["Fasting blood glucose", "Fluoride plasma"],
  ure: ["Urinalysis (urine R/E)", "Fresh midstream urine"],
  hbsag: ["Hepatitis B surface antigen (HBsAg)", "Capillary blood or serum"],
  hiv: ["HIV rapid test (national algorithm)", "Capillary or EDTA blood"],
  syph: ["Syphilis rapid test (treponemal)", "Capillary blood or serum"],
  mg: ["Magnesium", "Serum"],
  po4: ["Phosphate", "Serum"],
  ca: ["Ionised calcium", "Whole blood"],
  pcv: ["Packed cell volume (PCV)", "EDTA whole blood"],
  retic: ["Reticulocyte count", "EDTA whole blood"],
  ua: ["Uric acid", "Serum"],
};
/** Daily mix by month: November has more malaria testing (the season's rise). */
const MIX = (month: number): [string, number][] => [
  ["cbc", 12],
  ["bs", month === 11 ? 11 : 7],
  ["mrdt", month === 11 ? 12 : 6],
  ["rft", 6],
  ["lft", 4],
  ["rbg", 4],
  ["fbg", 1],
  ["ure", 6],
  ["hbsag", 2],
  ["hiv", 4],
  ["syph", 2],
  ["mg", 1],
  ["po4", 1],
  ["ca", 1],
  ["pcv", 1],
  ["retic", 0.5],
  ["ua", 0.5],
];
const POS: Record<string, (month: number) => number> = {
  bs: (m) => (m === 11 ? 0.34 : 0.22),
  mrdt: (m) => (m === 11 ? 0.4 : 0.28),
  hbsag: () => 0.05,
  syph: () => 0.03,
};
const WARDS: [[string, Visit], number][] = [
  [["Medical outpatients", "OPD"], 3],
  [["Emergency unit", "OPD"], 3],
  [["Antenatal clinic", "OPD"], 1.5],
  [["Medical ward 3", "IPD"], 3],
  [["Children's ward", "IPD"], 3],
  [["Surgical ward 1", "IPD"], 2],
  [["Kasangati HC IV, referred in", "IN"], 0.4],
];
const REJECTS: [RejectReason, number][] = [
  ["haemolysed", 4],
  ["insufficient", 3],
  ["clotted", 2],
  ["unlabelled_or_mislabelled", 1],
  ["delayed", 1],
  ["wrong_container", 1],
];
/** Negative cultures a day, by specimen: positive ones are the microbiology seed's isolates. */
const CULTURES: [SpecType, string, number][] = [
  ["blood", "Blood culture", 0.9],
  ["urine", "Urine culture", 1.1],
  ["stool", "Stool culture", 0.25],
  ["sputum", "Sputum", 0.15],
  ["csf", "CSF", 0.15],
  ["pus", "Pus / wound swab", 0.2],
];
/** Referrals to the hub and partners: 10.4 row, name, chance a weekday, days back (typical, invented). */
const REFERRALS: [string, string, string, number, number][] = [
  ["VS02", "", "Viral load for HIV", 0.9, 14],
  ["VS01", "", "Early infant diagnosis (EID)", 0.3, 21],
  ["VS05", "", "Histology", 0.2, 10],
  ["VS23", "hbv", "Hepatitis B viral load (HBV DNA)", 0.2, 7],
  ["VS17", "", "Isolate for confirmation", 0.06, 12],
];

let cache: RegLine[] | null = null;
export function hmisRegister(): RegLine[] {
  if (cache) return cache;
  const r = rng(20261101);
  const out: RegLine[] = [];
  const start = new Date("2026-10-01T00:00:00Z");
  const end = new Date("2026-12-10T00:00:00Z");
  for (let d = start; d <= end; d = new Date(d.getTime() + 86400000)) {
    const date = iso(d);
    const month = d.getUTCMonth() + 1;
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const dd = date.slice(5).replace("-", "");
    let seq = 0;
    const id = (p: string) => `${p}-${dd}-${String(++seq).padStart(3, "0")}`;
    const n = (weekend ? 16 : 34) + Math.floor(r() * 8);
    const analyserDown = date >= "2026-11-23" && date <= "2026-11-26";
    for (let i = 0; i < n; i++) {
      let t = pick(r, MIX(month));
      if (analyserDown && (t === "rft" || t === "lft")) t = "cbc";
      const [from, visit] = pick(r, WARDS);
      const [name, spec] = TESTS[t]!;
      const line: RegLine = {
        id: id("LB"),
        date,
        kind: "test",
        test: t,
        name,
        pt: `SH-${2000 + Math.floor(r() * 7900)}`,
        from,
        visit,
        spec,
        state: "released",
        src: "Register",
      };
      if (r() < 0.022) {
        line.state = "rejected";
        line.reject = pick(r, REJECTS);
      } else if (t === "hiv") {
        const x = r();
        const outcome = x < 0.06 ? "positive" : x < 0.07 ? "inconclusive" : "negative";
        line.hiv = { kits: outcome === "negative" ? 1 : outcome === "positive" ? 2 : 3, outcome };
        line.pos = outcome === "positive";
      } else if (POS[t]) line.pos = r() < POS[t]!(month);
      out.push(line);
    }
    /* Two November specimens never released: the month cannot close cleanly without a decision. */
    if (date === "2026-11-30")
      for (const t of ["rft", "lft"]) {
        const [name, spec] = TESTS[t]!;
        out.push({
          id: id("LB"),
          date,
          kind: "test",
          test: t,
          name,
          pt: `SH-${2000 + Math.floor(r() * 7900)}`,
          from: "Medical ward 3",
          visit: "IPD",
          spec,
          state: "open",
          src: "Register",
        });
      }
    for (const [type, word, rate] of CULTURES) {
      const k = Math.floor(rate * (weekend ? 0.6 : 1) + r());
      for (let i = 0; i < k; i++) {
        const [from, visit] = pick(r, WARDS.slice(0, 6));
        out.push({
          id: id("MB"),
          date,
          kind: "culture",
          test: "",
          name: word,
          pt: `SH-${2000 + Math.floor(r() * 7900)}`,
          from,
          visit,
          spec: word,
          state: "released",
          pos: false,
          culture: { type },
          src: "Register",
        });
      }
    }
    const tx = {
      test: "",
      spec: "EDTA whole blood",
      state: "released" as const,
      src: "Register" as const,
    };
    for (let i = 0, k = Math.floor(2 + r() * 3); i < k; i++) {
      const [from, visit] = pick(r, WARDS.slice(3, 6));
      const pt = `SH-${2000 + Math.floor(r() * 7900)}`;
      out.push({
        ...tx,
        id: id("TR"),
        date,
        kind: "group",
        name: "ABO and RhD group",
        pt,
        from,
        visit,
      });
      if (r() < 0.8)
        out.push({ ...tx, id: id("TR"), date, kind: "xm", name: "Crossmatch", pt, from, visit });
      if (r() < 0.25)
        out.push({
          ...tx,
          id: id("TR"),
          date,
          kind: "screen",
          name: "Antibody screen (indirect antiglobulin)",
          pt,
          from,
          visit,
        });
    }
    if (!weekend) {
      for (const [row, t, name, rate, days] of REFERRALS)
        if (r() < rate) {
          const back = addIso(date, days - 3 + Math.floor(r() * 7));
          out.push(referral(id("RF"), date, t, name, row, undefined, back, r));
        }
      if (r() < 0.15)
        out.push(
          referral(
            id("RF"),
            date,
            "pct",
            "Procalcitonin (PCT)",
            undefined,
            "Lack of required equipment",
            addIso(date, 3),
            r,
          ),
        );
      if (date >= "2026-10-05" && date <= "2026-10-16")
        out.push(
          referral(
            id("RF"),
            date,
            "",
            "Thyroid-stimulating hormone (TSH)",
            undefined,
            "Reagent stock out",
            addIso(date, 5),
            r,
          ),
        );
      if (analyserDown)
        for (let i = 0; i < 3; i++)
          out.push(
            referral(
              id("RF"),
              date,
              "rft",
              "Urea, electrolytes and creatinine (RFTs)",
              undefined,
              "Equipment break down",
              addIso(date, 1),
              r,
            ),
          );
    }
  }
  cache = out;
  return out;
}
const addIso = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
function referral(
  id: string,
  date: string,
  test: string,
  name: string,
  row: string | undefined,
  reason: string | undefined,
  back: string,
  r: () => number,
): RegLine {
  return {
    id,
    date,
    kind: "refer",
    test,
    name,
    pt: `SH-${2000 + Math.floor(r() * 7900)}`,
    from: "Send-outs",
    visit: "IPD",
    spec: /histology/i.test(name) ? "Tissue in formalin" : "Blood",
    state: "released",
    refer: { sent: date, back: back < "2026-12-11" ? back : undefined, row, reason },
    src: "Register",
  };
}

/**
 * November's figures typed on the form before the desk counted them: malaria RDTs from the paper tally (12 short of
 * the register, a missed page), and the HIV purpose columns the register cannot fill, two of them still blank.
 */
export function hmisHand(): Record<string, number> {
  const rdt = hmisRegister().filter(
    (l) => l.test === "mrdt" && l.state === "released" && l.date.startsWith("2026-11"),
  ).length;
  const hand: Record<string, number> = { "PS02|Number Done": rdt - 12 };
  for (const kit of ["Determine", "Statpak", "SD Bioline"])
    for (const col of [
      "HCT",
      "SMC",
      "Test for Verification",
      "Recency Testing",
      "IQC",
      "EQA",
      "Repeat Testers",
      "DNA Confirmed Tests",
    ])
      hand[`${kit}|${col}`] = col === "IQC" && kit === "Determine" ? 4 : 0;
  delete hand["Determine|EQA"];
  delete hand["Statpak|IQC"];
  return hand;
}
/** October was closed and sent on time; two weekly 033b returns went in on their Mondays. */
export const HMIS_SEED = {
  closed: ["2026-10"],
  sent: { "2026-10": "2026-11-06" } as Record<string, string>,
  reviewed: [] as string[],
  weekly: { "2026-W47": "2026-11-23", "2026-W48": "2026-11-30" } as Record<string, string>,
};
