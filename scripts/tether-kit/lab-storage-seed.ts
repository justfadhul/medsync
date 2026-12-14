/**
 * Demo storage state for the Lab Desk: a specimen fridge added to the Equipment register, the haematology
 * specimen shelf in Reagent fridge 2 (out of its band this morning, in the Equipment data), the sample archive
 * freezer, and a room-temperature slide cabinet; with specimens released on earlier days, isolates, a legal hold,
 * an investigation hold, this month's retrievals and the last disposal. All invented; the periods come from
 * `lab-storage-data.ts` (a published sample, not CSO-signed).
 */
import type { Equipment } from "./lab-data";
import type {
  RuleId,
  StDisposal,
  StHold,
  StoreState,
  StPlace,
  StRetrieval,
  StSample,
  StUnit,
} from "./lab-storage-data";

import { PTS } from "./lab-data";
import { retainOf, tAt } from "./lab-storage-data";

const S = "Sarah Nabirye";
const D = "Denis Opio";
const E = "Esther Kyomuhendo";
const M = "Moses Tumusiime";

/** A specimen fridge for kept samples, added to the register (ids eqs*); appended in `lab-seed.ts`. */
export const STORE_EQUIPMENT: Equipment[] = [
  {
    id: "eqs1",
    name: "Specimen fridge 1",
    kind: "Fridge",
    type: "cold",
    section: "chem",
    state: "in_service",
    make: "Sample maker RF-300",
    serial: "RF3-1307",
    asset: "LAB/24-011",
    location: "Reception and processing",
    held: "purchase",
    received: "Monday 2 September 2024",
    condition: "new",
    warrantyTo: "September 2026",
    warrantyOk: false,
    verified: {
      at: "Thursday 5 September 2024",
      how: "Temperature stable inside the band for 72 hours",
      by: S,
    },
    calEvery: "Thermometer against a certified one, every 12 months",
    calDue: "Friday 3 September",
    calDueIn: 266,
    cals: [],
    faults: [],
    band: { lo: 2, hi: 8, source: "cold storage, EMHS Manual 2023" },
    schedule: [
      {
        what: "Temperature reading",
        every: "Twice a day, am and pm",
        due: "today 14:00",
        freq: "daily",
        who: "user",
        dueIn: 0,
      },
      {
        what: "Clean inside, check the door gasket",
        every: "Every 3 months",
        due: "Wednesday 3 February",
        freq: "monthly",
        who: "user",
        dueIn: 54,
        last: "Tuesday 3 November",
      },
    ],
    logs: [],
    temps: [{ slot: "am", value: "4.5 °C", inBand: true, by: D }],
    tempDays: [
      { day: "Thursday 10 December", am: "5.0 °C", pm: "5.5 °C" },
      { day: "Wednesday 9 December", am: "4.5 °C", pm: "5.0 °C" },
    ],
  },
];

const box = (id: string, name: string, rows = 9, cols = 9) => ({ id, name, rows, cols });
const UNITS: StUnit[] = [
  {
    id: "su1",
    name: "Specimen fridge 1",
    eq: "eqs1",
    where: "Reception and processing",
    kind: "fridge",
    racks: [
      { id: "A", name: "Rack A, chemistry", boxes: [box("A1", "Box 1"), box("A2", "Box 2")] },
      { id: "B", name: "Rack B, serology", boxes: [box("B1", "Box 1")] },
    ],
  },
  {
    id: "su2",
    name: "Reagent fridge 2, specimen shelf",
    eq: "eqx7",
    where: "Haematology bench",
    kind: "fridge",
    note: "Bottom shelf, kept apart from the reagents",
    racks: [{ id: "H", name: "Rack H, haematology", boxes: [box("H1", "Box 1")] }],
  },
  {
    id: "su3",
    name: "Freezer 2, sample archive",
    eq: "eqx8",
    where: "Specimen referral room",
    kind: "freezer",
    racks: [
      {
        id: "F",
        name: "Rack F, long-kept sera",
        boxes: [box("F1", "Box 1, antenatal booking"), box("F2", "Box 2, exposure sera")],
      },
      { id: "M", name: "Rack M, isolates", boxes: [box("M1", "Box 1, cryovials")] },
    ],
  },
  {
    id: "su4",
    name: "Slide cabinet",
    where: "Haematology bench",
    kind: "room",
    note: "Room temperature; not on the Equipment register, no reading kept",
    racks: [
      {
        id: "S",
        name: "Drawer 1",
        boxes: [box("S1", "Box 1, malaria films", 5, 10), box("S2", "Box 2, marrow films", 5, 10)],
      },
    ],
  },
];
const UNIT_OF: Record<string, [string, string]> = {
  A1: ["su1", "A"],
  A2: ["su1", "A"],
  B1: ["su1", "B"],
  H1: ["su2", "H"],
  F1: ["su3", "F"],
  F2: ["su3", "F"],
  M1: ["su3", "M"],
  S1: ["su4", "S"],
  S2: ["su4", "S"],
};

interface Row {
  id: string;
  pt: string;
  test: string;
  rule: RuleId;
  section: string;
  /** The final report: day offset and time. */
  rep: [number, string];
  /** Stored, minutes after the report (default 20). */
  after?: number;
  by?: string;
  at: [string, number];
  hold?: StHold;
  state?: StSample["state"];
}
function sample(r: Row): StSample {
  const reported = tAt(r.rep[0], r.rep[1]);
  const stored = reported + (r.after ?? 20);
  const [unit, rack] = UNIT_OF[r.at[0]]!;
  const place: StPlace = { unit, rack, box: r.at[0], pos: r.at[1] };
  const by = r.by ?? D;
  return {
    id: r.id,
    pt: { name: PTS[r.pt]!.name, no: PTS[r.pt]!.no },
    test: r.test,
    rule: r.rule,
    section: r.section,
    reported,
    stored,
    storedBy: by,
    retain: retainOf(r.rule, reported),
    place,
    state: r.state ?? "stored",
    hold: r.hold,
    events: [
      {
        t: stored,
        what: `Stored in ${r.at[0].slice(0, 1)} rack, box ${r.at[0].slice(1)}, position ${"ABCDEFGHI"[Math.floor(r.at[1] / (r.at[0].startsWith("S") ? 10 : 9))]}${(r.at[1] % (r.at[0].startsWith("S") ? 10 : 9)) + 1}`,
        by,
      },
      ...(r.hold
        ? [
            {
              t: r.hold.t,
              what: `${r.hold.kind === "legal" ? "Legal" : "Investigation"} hold placed: ${r.hold.why}`,
              by: r.hold.by,
            },
          ]
        : []),
    ],
  };
}

const ROWS: Row[] = [
  /* Chemistry serum, 48 hours after the final report */
  {
    id: "LB-4012",
    pt: "p4",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-11, "11:40"],
    at: ["A1", 0],
    by: E,
    hold: {
      kind: "legal",
      why: "Medico-legal case: the police asked the hospital to keep the sample (letter on file)",
      by: M,
      t: tAt(-10, "09:15"),
    },
  },
  {
    id: "LB-4041",
    pt: "p2",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-2, "09:10"],
    at: ["A1", 9],
  },
  {
    id: "LB-4043",
    pt: "p8",
    test: "Liver function tests (LFTs)",
    rule: "serum",
    section: "chem",
    rep: [-2, "09:30"],
    at: ["A1", 10],
  },
  {
    id: "LB-4045",
    pt: "p12",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-2, "10:05"],
    at: ["A1", 11],
  },
  {
    id: "LB-4047",
    pt: "p17",
    test: "Magnesium",
    rule: "serum",
    section: "chem",
    rep: [-2, "14:00"],
    at: ["A1", 12],
  },
  {
    id: "LB-4051",
    pt: "p5",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-1, "09:00"],
    at: ["A1", 13],
  },
  {
    id: "LB-4054",
    pt: "p14",
    test: "Liver function tests (LFTs)",
    rule: "serum",
    section: "chem",
    rep: [-1, "10:30"],
    at: ["A1", 14],
    by: S,
  },
  {
    id: "LB-4056",
    pt: "p22",
    test: "Creatine kinase (CK)",
    rule: "serum",
    section: "chem",
    rep: [-1, "11:15"],
    at: ["A1", 15],
    by: S,
  },
  {
    id: "LB-4058",
    pt: "p19",
    test: "Uric acid",
    rule: "serum",
    section: "chem",
    rep: [-1, "12:40"],
    at: ["A1", 16],
    by: S,
    state: "out",
  },
  {
    id: "LB-4063",
    pt: "p1",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-1, "15:20"],
    at: ["A1", 17],
    by: E,
  },
  {
    id: "LB-4062",
    pt: "p21",
    test: "Iron studies",
    rule: "serum",
    section: "chem",
    rep: [-1, "16:05"],
    at: ["A1", 18],
    by: E,
  },
  {
    id: "LB-4067",
    pt: "p7",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-1, "17:30"],
    at: ["A1", 19],
  },
  {
    id: "LB-4080",
    pt: "p14",
    test: "Fasting blood glucose",
    rule: "serum",
    section: "chem",
    rep: [0, "08:35"],
    after: 15,
    by: S,
    at: ["A1", 20],
  },
  /* Serology serum */
  {
    id: "LB-4030",
    pt: "p9",
    test: "Hepatitis B surface antigen (HBsAg)",
    rule: "serum",
    section: "sero",
    rep: [-3, "10:00"],
    at: ["B1", 0],
  },
  {
    id: "LB-4033",
    pt: "p13",
    test: "Syphilis rapid test (treponemal)",
    rule: "serum",
    section: "sero",
    rep: [-2, "11:30"],
    at: ["B1", 1],
    by: S,
  },
  {
    id: "LB-4059",
    pt: "p15",
    test: "Hepatitis B surface antigen (HBsAg)",
    rule: "serum",
    section: "sero",
    rep: [-1, "13:10"],
    at: ["B1", 2],
    by: E,
  },
  /* Haematology EDTA, 24 hours; in the shelf that went out of band this morning */
  {
    id: "LB-4053",
    pt: "p3",
    test: "Full blood count",
    rule: "wb",
    section: "haem",
    rep: [-1, "08:40"],
    at: ["H1", 0],
  },
  {
    id: "LB-4065",
    pt: "p11",
    test: "Full blood count",
    rule: "wb",
    section: "haem",
    rep: [-1, "09:10"],
    at: ["H1", 1],
  },
  {
    id: "LB-4055",
    pt: "p16",
    test: "Reticulocyte count",
    rule: "wb",
    section: "haem",
    rep: [-1, "11:00"],
    at: ["H1", 2],
    by: S,
  },
  {
    id: "LB-4068",
    pt: "p20",
    test: "Full blood count",
    rule: "wb",
    section: "haem",
    rep: [-1, "14:30"],
    at: ["H1", 3],
    by: E,
  },
  {
    id: "LB-4069",
    pt: "p23",
    test: "Full blood count",
    rule: "wb",
    section: "haem",
    rep: [-1, "16:00"],
    at: ["H1", 4],
    by: E,
  },
  {
    id: "LB-4070",
    pt: "p6",
    test: "Packed cell volume (PCV)",
    rule: "wb",
    section: "haem",
    rep: [-1, "18:10"],
    at: ["H1", 5],
  },
  {
    id: "LB-4087",
    pt: "p10",
    test: "Full blood count",
    rule: "wb",
    section: "haem",
    rep: [0, "09:12"],
    at: ["H1", 6],
    by: S,
  },
  /* Long-kept sera in the archive freezer */
  {
    id: "LB-3702",
    pt: "p15",
    test: "Antenatal booking serology",
    rule: "anc",
    section: "sero",
    rep: [-60, "11:00"],
    at: ["F1", 0],
    by: E,
  },
  {
    id: "LB-3811",
    pt: "p19",
    test: "Antenatal booking serology",
    rule: "anc",
    section: "sero",
    rep: [-38, "10:20"],
    at: ["F1", 1],
    by: E,
  },
  {
    id: "LB-3896",
    pt: "p9",
    test: "Antenatal booking serology",
    rule: "anc",
    section: "sero",
    rep: [-25, "12:15"],
    at: ["F1", 2],
    by: S,
  },
  {
    id: "LB-4018",
    pt: "p7",
    test: "Antenatal booking serology",
    rule: "anc",
    section: "sero",
    rep: [-9, "09:45"],
    at: ["F1", 3],
    by: S,
  },
  {
    id: "LB-3950",
    pt: "p12",
    test: "HIV and hepatitis B, source patient after a needlestick",
    rule: "nsi",
    section: "sero",
    rep: [-40, "15:30"],
    at: ["F2", 0],
    by: E,
  },
  /* Isolates */
  {
    id: "MB-5059-1",
    pt: "p4",
    test: "Culture isolate, pus",
    rule: "culture",
    section: "micro",
    rep: [-6, "12:00"],
    at: ["M1", 0],
  },
  {
    id: "MB-5064-1",
    pt: "p20",
    test: "Culture isolate, stool (Salmonella Typhi)",
    rule: "isolate",
    section: "micro",
    rep: [-7, "11:00"],
    at: ["M1", 1],
  },
  {
    id: "MB-5066-1",
    pt: "p22",
    test: "Culture isolate, blood (Klebsiella pneumoniae)",
    rule: "isolate",
    section: "micro",
    rep: [-5, "14:20"],
    at: ["M1", 2],
    hold: {
      kind: "investigation",
      why: "Two Klebsiella pneumoniae blood isolates on Surgical ward 1 this week: infection prevention asked to keep them",
      by: M,
      t: tAt(-3, "11:00"),
    },
  },
  {
    id: "MB-5071-1",
    pt: "p8",
    test: "Culture isolate, blood (Klebsiella pneumoniae)",
    rule: "isolate",
    section: "micro",
    rep: [-4, "12:00"],
    at: ["M1", 3],
  },
  /* Slides, room temperature */
  {
    id: "LB-4021",
    pt: "p10",
    test: "Malaria blood smear (B/S for MPs)",
    rule: "mfilm",
    section: "para",
    rep: [-8, "10:10"],
    at: ["S1", 0],
    by: S,
  },
  {
    id: "LB-4049",
    pt: "p13",
    test: "Malaria blood smear (B/S for MPs)",
    rule: "mfilm",
    section: "para",
    rep: [-2, "09:50"],
    at: ["S1", 1],
    by: S,
  },
  {
    id: "LB-4057",
    pt: "p6",
    test: "Malaria blood smear (B/S for MPs)",
    rule: "mfilm",
    section: "para",
    rep: [-1, "11:40"],
    at: ["S1", 2],
    by: E,
  },
  {
    id: "LB-3310",
    pt: "p5",
    test: "Bone marrow aspirate film",
    rule: "bmfilm",
    section: "haem",
    rep: [-203, "15:00"],
    at: ["S2", 0],
    by: M,
  },
  /* Disposed last night: the slots are free again */
  {
    id: "LB-4002",
    pt: "p18",
    test: "Urea, electrolytes and creatinine (RFTs)",
    rule: "serum",
    section: "chem",
    rep: [-4, "10:00"],
    at: ["A1", 1],
    state: "disposed",
  },
  {
    id: "LB-4005",
    pt: "p17",
    test: "Liver function tests (LFTs)",
    rule: "serum",
    section: "chem",
    rep: [-4, "11:30"],
    at: ["A1", 2],
    state: "disposed",
  },
  {
    id: "LB-4007",
    pt: "p11",
    test: "Full blood count",
    rule: "wb",
    section: "haem",
    rep: [-3, "09:00"],
    at: ["H1", 7],
    state: "disposed",
  },
];

const RETRIEVALS: StRetrieval[] = [
  {
    id: "RQ-21",
    sample: "LB-4033",
    why: "addon",
    test: "Hepatitis B surface antigen (HBsAg)",
    askedBy: "Dr Annet Kyobe",
    t: tAt(-1, "10:15"),
    state: "back",
    out: { by: S, t: tAt(-1, "10:25") },
    back: { by: S, t: tAt(-1, "11:05") },
  },
  {
    id: "RQ-22",
    sample: "LB-4045",
    why: "repeat",
    askedBy: "Dr Joseph Mukasa",
    note: "Potassium checked again: the ward queried it",
    t: tAt(-1, "14:20"),
    state: "back",
    out: { by: D, t: tAt(-1, "14:30") },
    back: { by: D, t: tAt(-1, "15:10") },
  },
  {
    id: "RQ-23",
    sample: "LB-4051",
    why: "referral",
    test: "Vitamin B12",
    askedBy: "Dr Hellen Auma",
    t: tAt(-1, "16:00"),
    state: "back",
    out: { by: E, t: tAt(-1, "16:10") },
    back: {
      by: E,
      t: tAt(-1, "16:40"),
      note: "Aliquot taken for the referral; the rest back in its place",
    },
  },
  {
    id: "RQ-24",
    sample: "LB-4058",
    why: "repeat",
    test: "Uric acid",
    askedBy: "Dr Joseph Mukasa",
    t: tAt(0, "10:05"),
    state: "out",
    out: { by: E, t: tAt(0, "10:20") },
  },
  {
    id: "RQ-25",
    sample: "LB-4067",
    why: "addon",
    test: "Magnesium",
    askedBy: "Dr Joseph Mukasa",
    note: "Phoned from Medical ward 3",
    t: tAt(0, "09:50"),
    state: "asked",
  },
];

const DISPOSALS: StDisposal[] = [
  {
    id: "DS-07",
    t: tAt(-1, "16:30"),
    by: D,
    witness: S,
    method: "incinerate",
    ids: ["LB-4002", "LB-4005", "LB-4007"],
  },
];

export function storeSeed(): StoreState {
  const samples = ROWS.map(sample);
  for (const r of RETRIEVALS) {
    const x = samples.find((y) => y.id === r.sample)!;
    x.events.push({
      t: r.t,
      what: `Asked for: ${r.why === "addon" ? "add-on" : r.why}${r.test ? `, ${r.test}` : ""}`,
      by: r.askedBy,
    });
    if (r.out) x.events.push({ t: r.out.t, what: "Checked out", by: r.out.by });
    if (r.back) x.events.push({ t: r.back.t, what: "Checked back in", by: r.back.by });
  }
  for (const d of DISPOSALS)
    for (const id of d.ids)
      samples
        .find((y) => y.id === id)!
        .events.push({ t: d.t, what: `Disposed (${d.id}), witnessed by ${d.witness}`, by: d.by });
  return { units: UNITS, samples, retrievals: RETRIEVALS, disposals: DISPOSALS, assessed: {} };
}
