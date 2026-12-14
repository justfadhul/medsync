/**
 * Sample microbiology for the Lab Desk: today's cultures and this year's past isolates. Patients, times, zone
 * diameters, MICs and the past isolates are invented; organisms and antibiotics are real. Every category the desk
 * shows is computed from the CLSI M100 Ed36 rows in lab-micro-data.ts, never typed here.
 */
import type { AbId, Culture, MicroState, OrgId, PastIsolate, SpecType } from "./lab-micro-data";

import { bpFor, ctxOf, PANEL, reportText } from "./lab-micro-data";

const ast = (rows: [AbId, "disk" | "mic", string][]) =>
  rows.map(([ab, method, raw]) => ({ ab, method, raw }));

function cultures(): Culture[] {
  return [
    {
      id: "MB-5101",
      pt: "p2",
      type: "blood",
      from: "Emergency unit",
      urgent: true,
      collected: { d: 1, t: "22:40" },
      received: { d: 1, t: "23:05" },
      orderedBy: "Dr Paul Kizza",
      question: "Fever and rigors; sepsis?",
      bottles: [
        { id: "A", kind: "Aerobic", loaded: { d: 1, t: "23:10" }, flag: { d: 0, t: "09:52" } },
        { id: "B", kind: "Anaerobic", loaded: { d: 1, t: "23:10" } },
      ],
      plates: [],
      isolates: [],
      prelims: [],
    },
    {
      id: "MB-5108",
      pt: "p3",
      type: "csf",
      from: "Children's ward",
      urgent: true,
      collected: { d: 0, t: "09:05" },
      received: { d: 0, t: "09:30" },
      orderedBy: "Dr Ruth Achieng",
      question: "Fever, neck stiffness; meningitis?",
      gram: {
        found: ["Gram-positive diplococci"],
        cells: "many",
        by: "Sarah Nabirye",
        at: { d: 0, t: "10:05" },
      },
      plates: [],
      isolates: [],
      crit: {
        what: "Gram-positive diplococci seen in CSF",
        raised: { d: 0, t: "10:05" },
        state: "open",
        calls: [
          {
            at: "10:08",
            to: "Dr Ruth Achieng",
            role: "Medical officer",
            outcome: "no_answer",
            readBack: false,
            by: "Sarah Nabirye",
          },
        ],
      },
      prelims: [],
    },
    {
      id: "MB-5098",
      pt: "p5",
      type: "blood",
      from: "Medical ward 3",
      collected: { d: 2, t: "08:05" },
      received: { d: 2, t: "08:30" },
      orderedBy: "Dr Joseph Mukasa",
      bottles: [
        { id: "A", kind: "Aerobic", loaded: { d: 2, t: "08:40" }, flag: { d: 2, t: "22:15" } },
        { id: "B", kind: "Anaerobic", loaded: { d: 2, t: "08:40" }, flag: { d: 1, t: "01:30" } },
      ],
      gram: {
        found: ["Gram-negative rods"],
        cells: "none",
        by: "Esther Kyomuhendo",
        at: { d: 2, t: "22:40" },
      },
      crit: {
        what: "Positive blood culture: Gram-negative rods",
        raised: { d: 2, t: "22:40" },
        state: "acknowledged",
        calls: [
          {
            at: "Wed 22:52",
            to: "Dr Joseph Mukasa",
            role: "Medical officer",
            outcome: "reached",
            readBack: true,
            by: "Esther Kyomuhendo",
          },
        ],
        ack: { by: "Dr Joseph Mukasa", at: "Wed 22:52" },
      },
      plates: [
        {
          day: 1,
          at: { d: 1, t: "08:20" },
          by: "Denis Opio",
          growth: "growth",
          media: ["Blood agar", "MacConkey agar"],
          text: "Lactose-fermenting colonies on MacConkey; grey, non-haemolytic on blood agar; pure",
        },
      ],
      isolates: [
        {
          no: 1,
          org: "eco",
          how: "TSI acid/acid with gas; indole positive; citrate negative; urease negative",
          by: "Denis Opio",
          at: { d: 1, t: "14:00" },
          ast: ast([
            ["amp", "disk", "6"],
            ["amc", "disk", "15"],
            ["tzp", "disk", "23"],
            ["cxm", "disk", "10"],
            ["cro", "disk", "12"],
            ["caz", "disk", "16"],
            ["fep", "disk", "20"],
            ["mem", "disk", "27"],
            ["etp", "disk", "25"],
            ["gen", "disk", "13"],
            ["amk", "disk", "22"],
            ["cip", "disk", "14"],
            ["sxt", "disk", "6"],
          ]),
          astAt: { d: 0, t: "08:30" },
          astBy: "Denis Opio",
        },
      ],
      prelims: [
        {
          at: { d: 2, t: "22:55" },
          by: "Esther Kyomuhendo",
          text: "Gram stain: Gram-negative rods. Positive after 13 h 35 min (aerobic bottle). Identification to follow. Preliminary report: a final report follows.",
        },
      ],
    },
    {
      id: "MB-5090",
      pt: "p8",
      type: "blood",
      from: "Medical ward 3",
      collected: { d: 3, t: "10:30" },
      received: { d: 3, t: "11:00" },
      orderedBy: "Dr Joseph Mukasa",
      bottles: [
        { id: "A", kind: "Aerobic", loaded: { d: 3, t: "11:10" }, flag: { d: 3, t: "23:40" } },
        { id: "B", kind: "Anaerobic", loaded: { d: 3, t: "11:10" }, flag: { d: 2, t: "02:05" } },
      ],
      gram: {
        found: ["Gram-positive cocci in clusters"],
        cells: "none",
        by: "Denis Opio",
        at: { d: 2, t: "00:05" },
      },
      crit: {
        what: "Positive blood culture: Gram-positive cocci in clusters",
        raised: { d: 2, t: "00:05" },
        state: "acknowledged",
        calls: [
          {
            at: "Wed 00:14",
            to: "Dr Grace Atim",
            role: "Intern doctor",
            outcome: "reached",
            readBack: true,
            by: "Denis Opio",
          },
        ],
        ack: { by: "Dr Grace Atim", at: "Wed 00:14" },
      },
      plates: [
        {
          day: 1,
          at: { d: 2, t: "08:30" },
          by: "Esther Kyomuhendo",
          growth: "growth",
          media: ["Blood agar", "Chocolate agar", "MacConkey agar"],
          text: "Golden, beta-haemolytic colonies on blood agar; no growth on MacConkey; pure",
        },
      ],
      isolates: [
        {
          no: 1,
          org: "sau",
          how: "Catalase positive; tube coagulase positive",
          by: "Esther Kyomuhendo",
          at: { d: 2, t: "11:20" },
          ast: ast([
            ["pen", "disk", "12"],
            ["fox", "disk", "25"],
            ["ery", "disk", "24"],
            ["cli", "disk", "25"],
            ["gen", "disk", "21"],
            ["lvx", "disk", "25"],
            ["sxt", "disk", "27"],
            ["tcy", "disk", "25"],
            ["rif", "disk", "30"],
            ["van", "mic", "1"],
            ["chl", "disk", ""],
          ]),
          astAt: { d: 1, t: "09:40" },
          astBy: "Esther Kyomuhendo",
        },
      ],
      prelims: [
        {
          at: { d: 2, t: "00:20" },
          by: "Denis Opio",
          text: "Gram stain: Gram-positive cocci in clusters. Positive after 12 h 30 min (aerobic bottle). Identification to follow. Preliminary report: a final report follows.",
        },
        {
          at: { d: 2, t: "11:30" },
          by: "Esther Kyomuhendo",
          text: "Isolate 1: Staphylococcus aureus. Susceptibility to follow. Preliminary report: a final report follows.",
        },
      ],
    },
    {
      id: "MB-5096",
      pt: "p7",
      type: "blood",
      from: "Medical ward 3",
      collected: { d: 3, t: "13:40" },
      received: { d: 3, t: "14:00" },
      orderedBy: "Dr Joseph Mukasa",
      question: "Fever for 10 days; typhoid?",
      bottles: [
        { id: "A", kind: "Aerobic", loaded: { d: 3, t: "14:10" }, flag: { d: 2, t: "06:30" } },
      ],
      gram: {
        found: ["Gram-negative rods"],
        cells: "none",
        by: "Denis Opio",
        at: { d: 2, t: "06:55" },
      },
      crit: {
        what: "Positive blood culture: Gram-negative rods",
        raised: { d: 2, t: "06:55" },
        state: "acknowledged",
        calls: [
          {
            at: "Wed 07:05",
            to: "Dr Joseph Mukasa",
            role: "Medical officer",
            outcome: "reached",
            readBack: true,
            by: "Denis Opio",
          },
        ],
        ack: { by: "Dr Joseph Mukasa", at: "Wed 07:05" },
      },
      plates: [
        {
          day: 1,
          at: { d: 2, t: "16:00" },
          by: "Sarah Nabirye",
          growth: "growth",
          media: ["Blood agar", "MacConkey agar"],
          text: "Non-lactose-fermenting colonies on MacConkey; pure",
        },
      ],
      isolates: [
        {
          no: 1,
          org: "sty",
          how: "TSI alkaline/acid, little H2S; agglutinates Salmonella O9 and Vi antisera",
          by: "Sarah Nabirye",
          at: { d: 1, t: "10:30" },
          ast: ast([
            ["amp", "disk", "6"],
            ["cro", "disk", "30"],
            ["cip", "mic", "0.25"],
            ["pef", "disk", "18"],
            ["sxt", "disk", "8"],
            ["chl", "disk", "26"],
          ]),
          astAt: { d: 0, t: "09:30" },
          astBy: "Sarah Nabirye",
        },
      ],
      prelims: [
        {
          at: { d: 2, t: "07:10" },
          by: "Denis Opio",
          text: "Gram stain: Gram-negative rods. Positive after 16 h 20 min (aerobic bottle). Identification to follow. Preliminary report: a final report follows.",
        },
        {
          at: { d: 1, t: "10:40" },
          by: "Sarah Nabirye",
          text: "Isolate 1: Salmonella Typhi. Susceptibility to follow. Preliminary report: a final report follows.",
        },
      ],
    },
    {
      id: "MB-5085",
      pt: "p4",
      type: "blood",
      from: "Medical ward 3",
      collected: { d: 5, t: "08:40" },
      received: { d: 5, t: "09:00" },
      orderedBy: "Dr Joseph Mukasa",
      bottles: [
        { id: "A", kind: "Aerobic", loaded: { d: 5, t: "09:10" } },
        { id: "B", kind: "Anaerobic", loaded: { d: 5, t: "09:10" } },
      ],
      plates: [],
      isolates: [],
      prelims: [
        {
          at: { d: 3, t: "09:15" },
          by: "Esther Kyomuhendo",
          text: "No growth after 2 days of incubation. Preliminary report: a final report follows.",
        },
      ],
    },
    {
      id: "MB-5102",
      pt: "p6",
      type: "blood",
      from: "Children's ward",
      collected: { d: 2, t: "08:40" },
      received: { d: 2, t: "08:55" },
      orderedBy: "Dr Ruth Achieng",
      bottles: [{ id: "A", kind: "Paediatric", loaded: { d: 2, t: "09:00" } }],
      plates: [],
      isolates: [],
      prelims: [],
    },
    {
      id: "MB-5110",
      pt: "p1",
      type: "blood",
      from: "Medical outpatients",
      collected: { d: 0, t: "07:30" },
      received: { d: 0, t: "07:45" },
      orderedBy: "Dr Hellen Auma",
      bottles: [
        { id: "A", kind: "Aerobic", loaded: { d: 0, t: "07:50" } },
        { id: "B", kind: "Anaerobic", loaded: { d: 0, t: "07:50" } },
      ],
      plates: [],
      isolates: [],
      prelims: [],
    },
    {
      id: "MB-5100",
      pt: "p1",
      type: "urine",
      site: "Midstream urine",
      from: "Medical outpatients",
      collected: { d: 2, t: "09:30" },
      received: { d: 2, t: "10:10" },
      orderedBy: "Dr Hellen Auma",
      gram: {
        found: ["Gram-negative rods"],
        cells: "many",
        epi: "occasional",
        by: "Sarah Nabirye",
        at: { d: 2, t: "10:40" },
      },
      plates: [
        {
          day: 1,
          at: { d: 1, t: "08:15" },
          by: "Denis Opio",
          growth: "growth",
          media: ["Blood agar", "MacConkey agar"],
          text: "Lactose fermenter on MacConkey; pure",
          count: "more than 100,000 CFU/mL",
        },
      ],
      isolates: [
        {
          no: 1,
          org: "eco",
          how: "TSI acid/acid with gas; indole positive; citrate negative",
          by: "Denis Opio",
          at: { d: 1, t: "13:10" },
          ast: ast([
            ["amp", "disk", "6"],
            ["amc", "disk", "17"],
            ["tzp", "disk", "22"],
            ["cxm", "disk", "15"],
            ["cro", "disk", "19"],
            ["caz", "disk", "20"],
            ["fep", "disk", "22"],
            ["mem", "disk", "28"],
            ["etp", "disk", "27"],
            ["gen", "disk", "20"],
            ["amk", "disk", "21"],
            ["cip", "disk", "18"],
            ["sxt", "disk", "6"],
            ["nit", "disk", "19"],
          ]),
          astAt: { d: 0, t: "08:50" },
          astBy: "Denis Opio",
        },
      ],
      prelims: [
        {
          at: { d: 1, t: "08:30" },
          by: "Denis Opio",
          text: "Gram stain: Gram-negative rods; pus cells many. Growth, more than 100,000 CFU/mL: lactose fermenter on MacConkey; pure. Identification to follow. Preliminary report: a final report follows.",
        },
      ],
    },
    {
      id: "MB-5107",
      pt: "p4",
      type: "urine",
      site: "Catheter urine",
      from: "Surgical ward 1",
      collected: { d: 0, t: "08:20" },
      received: { d: 0, t: "08:45" },
      orderedBy: "Dr Simon Ojok",
      plates: [],
      isolates: [],
      prelims: [],
    },
    {
      id: "MB-5103",
      pt: "p4",
      type: "pus",
      site: "Left leg wound",
      from: "Surgical ward 1",
      collected: { d: 1, t: "10:50" },
      received: { d: 1, t: "11:20" },
      orderedBy: "Dr Simon Ojok",
      gram: {
        found: ["Gram-positive cocci in clusters", "Gram-negative rods"],
        cells: "moderate",
        by: "Esther Kyomuhendo",
        at: { d: 1, t: "12:05" },
      },
      plates: [],
      isolates: [],
      prelims: [],
    },
    {
      id: "MB-5092",
      pt: "p2",
      type: "pus",
      site: "Sacral pressure ulcer",
      from: "Surgical ward 1",
      collected: { d: 3, t: "09:10" },
      received: { d: 3, t: "09:40" },
      orderedBy: "Dr Simon Ojok",
      gram: {
        found: ["Gram-negative rods"],
        cells: "moderate",
        by: "Denis Opio",
        at: { d: 3, t: "10:30" },
      },
      plates: [
        {
          day: 1,
          at: { d: 2, t: "08:40" },
          by: "Denis Opio",
          growth: "growth",
          media: ["Blood agar", "MacConkey agar"],
          text: "Flat spreading colonies with green pigment; non-lactose fermenter; oxidase positive",
        },
      ],
      isolates: [
        {
          no: 1,
          org: "pae",
          how: "Oxidase positive; green pigment; growth at 42 °C",
          by: "Denis Opio",
          at: { d: 2, t: "12:00" },
          ast: ast([
            ["tzp", "disk", "22"],
            ["caz", "disk", "20"],
            ["fep", "disk", "24"],
            ["ipm", "disk", "24"],
            ["mem", "disk", "25"],
            ["cip", "disk", "28"],
            ["lvx", "disk", "21"],
            ["amk", "disk", "18"],
            ["tob", "disk", "20"],
            ["gen", "disk", ""],
          ]).map((r) =>
            r.ab === "amk"
              ? {
                  ...r,
                  hand: {
                    cat: "S" as const,
                    why: "demo: no CLSI breakpoint outside urine; lab lead's call, not reported",
                  },
                }
              : r,
          ),
          astAt: { d: 1, t: "09:00" },
          astBy: "Denis Opio",
        },
      ],
      prelims: [
        {
          at: { d: 2, t: "12:10" },
          by: "Denis Opio",
          text: "Gram stain: Gram-negative rods; pus cells moderate. Isolate 1: Pseudomonas aeruginosa. Susceptibility to follow. Preliminary report: a final report follows.",
        },
      ],
      final: {
        at: { d: 0, t: "09:15" },
        by: "Moses Tumusiime",
        text: "",
      },
    },
    {
      id: "MB-5104",
      pt: "p5",
      type: "sputum",
      from: "Medical ward 3",
      collected: { d: 0, t: "07:40" },
      received: { d: 0, t: "08:10" },
      orderedBy: "Dr Joseph Mukasa",
      question: "Cough and fever; pneumonia?",
      plates: [],
      isolates: [],
      prelims: [],
    },
    {
      id: "MB-5099",
      pt: "p6",
      type: "stool",
      from: "Children's ward",
      collected: { d: 1, t: "11:30" },
      received: { d: 1, t: "12:00" },
      orderedBy: "Dr Ruth Achieng",
      question: "Bloody diarrhoea",
      plates: [],
      isolates: [],
      prelims: [],
    },
  ];
}

/* ─── This year's past isolates (invented), for the antibiogram and the export ───────────────────── */

/** A small seeded generator, so the sample is the same on every load. */
function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}
/** Invented share resistant per organism and agent (for the demo only; not surveillance data). */
const SHARE_R: Partial<Record<OrgId, Partial<Record<AbId, number>>>> = {
  eco: {
    amp: 0.9,
    amc: 0.6,
    tzp: 0.2,
    cxm: 0.65,
    cro: 0.55,
    caz: 0.5,
    fep: 0.5,
    mem: 0.03,
    etp: 0.04,
    gen: 0.35,
    amk: 0.08,
    cip: 0.55,
    sxt: 0.8,
    nit: 0.1,
  },
  kpn: {
    amc: 0.6,
    tzp: 0.3,
    cxm: 0.65,
    cro: 0.6,
    caz: 0.55,
    fep: 0.55,
    mem: 0.06,
    etp: 0.08,
    gen: 0.45,
    amk: 0.1,
    cip: 0.45,
    sxt: 0.7,
  },
  sty: { amp: 0.5, cro: 0.03, cip: 0.6, pef: 0.6, sxt: 0.4 },
  pae: {
    tzp: 0.15,
    caz: 0.15,
    fep: 0.15,
    ipm: 0.2,
    mem: 0.15,
    cip: 0.2,
    lvx: 0.25,
    amk: 0.1,
    tob: 0.15,
  },
  sau: {
    pen: 0.9,
    fox: 0.3,
    ery: 0.4,
    cli: 0.2,
    gen: 0.1,
    lvx: 0.2,
    sxt: 0.5,
    tcy: 0.35,
    rif: 0.05,
    van: 0,
  },
  spn: { oxa: 0.2, ery: 0.2, cli: 0.15, tcy: 0.4, sxt: 0.6, lvx: 0.02, van: 0, rif: 0.02 },
};
/**
 * A raw value on the right side of the copied breakpoint, so the category is computed, never typed. It draws one
 * number every time, so the rest of the sample (patients, wards, dates) stays the same whatever the table holds.
 */
function rawFor(o: OrgId, ab: AbId, type: SpecType, resistant: boolean, r: () => number) {
  const x = r();
  const b = bpFor(o, ab, ctxOf(type));
  if (!b) return null;
  if (b.disk) {
    const [s, rr] = b.disk;
    if (resistant)
      return {
        method: "disk" as const,
        raw: `${Math.max(6, (rr ?? s - 1) - Math.floor(x * 7))}`,
      };
    return { method: "disk" as const, raw: `${s + Math.floor(x * 7)}` };
  }
  if (b.mic) {
    const [s, rr] = b.mic;
    if (resistant) return { method: "mic" as const, raw: `${(rr ?? s * 2) * (x < 0.5 ? 1 : 2)}` };
    return { method: "mic" as const, raw: `${x < 0.5 ? s : s / 2}` };
  }
  return null;
}
const PLAN: [OrgId, SpecType, number][] = [
  ["eco", "urine", 46],
  ["eco", "blood", 20],
  ["kpn", "blood", 18],
  ["kpn", "urine", 16],
  ["sau", "pus", 26],
  ["sau", "blood", 16],
  ["pae", "pus", 12],
  ["sty", "blood", 11],
  ["spn", "csf", 3],
  ["spn", "sputum", 4],
];
const WARD_LIST = [
  "Medical ward 3",
  "Surgical ward 1",
  "Children's ward",
  "Medical outpatients",
  "Emergency unit",
];
function past(): PastIsolate[] {
  const r = rng(20261211);
  const out: PastIsolate[] = [];
  let n = 0;
  for (const [o, type, count] of PLAN)
    for (let i = 0; i < count; i++) {
      n += 1;
      /* About one in ten is a repeat isolate from a patient already in the list: de-duplication drops it. */
      const prior = out.filter((x) => x.org === o);
      const repeat = prior.length > 4 && r() < 0.1 ? prior[Math.floor(r() * prior.length)]! : null;
      const month = 1 + Math.floor(r() * 11);
      const day = 1 + Math.floor(r() * 28);
      const rows = PANEL[o]
        .filter((ab) => ab !== "nit" || type === "urine")
        .map((ab) => {
          const share = SHARE_R[o]?.[ab];
          if (share === undefined) return null;
          const v = rawFor(o, ab, type, r() < share, r);
          return v ? { ab, ...v } : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x);
      out.push({
        id: `MB-${3000 + n}`,
        pt: repeat ? repeat.pt : `SH-${1200 + Math.floor(r() * 7000)}`,
        sex: repeat ? repeat.sex : r() < 0.5 ? "F" : "M",
        age: repeat
          ? repeat.age
          : type === "csf"
            ? 1 + Math.floor(r() * 12)
            : 16 + Math.floor(r() * 64),
        type,
        ward: WARD_LIST[Math.floor(r() * WARD_LIST.length)]!,
        date: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        org: o,
        ast: rows,
      });
    }
  return out;
}

export function microSeed(): MicroState {
  const cs = cultures().map((c) =>
    c.final && !c.final.text ? { ...c, final: { ...c.final, text: reportText(c, true) } } : c,
  );
  return { cultures: cs, past: past() };
}
