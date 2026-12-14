/**
 * The quality-management sample: kit lots and their control runs, the SOP register, the management review in
 * preparation and the last SLIPTA self-audit. Lots, dates, document titles, people, notes and audit scores are
 * invented for the demo; section points and star bands are the checklist's (lab-quality-qm.ts).
 */
import type { CtlRead, KitLot, KitRun, QmState } from "./lab-quality-qm";

const WHO = ["Denis Opio", "Esther Kyomuhendo", "Sarah Nabirye"];

function kitHistory(lots: KitLot[]): KitRun[] {
  const out: KitRun[] = [];
  lots.forEach((l, li) => {
    for (let day = 6; day >= 1; day -= 1)
      out.push({
        id: `kr-${l.id}-${day}`,
        lot: l.id,
        day,
        at: `07:${String(30 + li * 4).padStart(2, "0")}`,
        by: WHO[(day + li) % 3]!,
        pos: "pos",
        neg: "neg",
      });
  });
  const today = (lot: string, at: string, by: string, pos: CtlRead, neg: CtlRead, note?: string) =>
    out.push({ id: `kr-${lot}-0`, lot, day: 0, at, by, pos, neg, note });
  today("k-hiv1", "07:52", "Sarah Nabirye", "pos", "neg");
  today("k-hiv2", "07:55", "Sarah Nabirye", "pos", "neg");
  today("k-hiv3", "07:58", "Sarah Nabirye", "pos", "neg");
  today("k-hbs", "08:02", "Denis Opio", "pos", "neg");
  today(
    "k-syp",
    "08:05",
    "Denis Opio",
    "neg",
    "neg",
    "Positive control showed no test line; control line present",
  );
  today("k-bs", "08:20", "Esther Kyomuhendo", "pos", "neg");
  return out;
}

export function qmSeed(): QmState {
  const kitLots: KitLot[] = [
    {
      id: "k-hiv1",
      test: "hiv",
      kit: "Test 1 (screening) kit",
      lot: "DT-6H0412",
      expires: "31 August 2027",
      opened: "Monday 30 November",
    },
    {
      id: "k-hiv2",
      test: "hiv",
      kit: "Test 2 (confirmatory) kit",
      lot: "SP-25091",
      expires: "28 February 2027",
      opened: "Monday 23 November",
    },
    {
      id: "k-hiv3",
      test: "hiv",
      kit: "Test 3 (tie-breaker) kit",
      lot: "SB-03R227",
      expires: "31 May 2027",
      opened: "Tuesday 3 November",
    },
    {
      id: "k-hbs",
      test: "hbsag",
      kit: "HBsAg rapid test kit",
      lot: "HB-2290",
      expires: "31 July 2027",
      opened: "Wednesday 2 December",
    },
    {
      id: "k-syp",
      test: "syph",
      kit: "Syphilis rapid test kit",
      lot: "SY-0661",
      expires: "30 June 2027",
      opened: "Saturday 5 December",
    },
    {
      id: "k-mrdt",
      test: "mrdt",
      kit: "Malaria RDT kit",
      lot: "MR-24K0918",
      expires: "30 September 2027",
      opened: "Friday 4 December",
    },
    {
      id: "k-bs",
      test: "bs",
      kit: "Giemsa stock stain, with positive and negative control slides",
      lot: "GS-1544",
      expires: "31 March 2028",
      opened: "Monday 9 November",
    },
  ];
  return {
    kitLots,
    kitRuns: kitHistory(kitLots),
    expiryDays: 30,
    sops: [
      {
        id: "LAB-QM-001",
        title: "Quality manual",
        area: "Management",
        version: 4,
        owner: "Moses Tumusiime",
        effective: "1 December 2025",
        review: "Friday 4 December",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo", "Moses Tumusiime"],
        reads: [
          { who: "Moses Tumusiime", version: 4, at: "1 December 2025" },
          { who: "Sarah Nabirye", version: 4, at: "3 December 2025" },
          { who: "Esther Kyomuhendo", version: 4, at: "8 December 2025" },
          { who: "Denis Opio", version: 4, at: "9 December 2025" },
        ],
        past: [{ version: 3, effective: "1 December 2024", retired: "1 December 2025" }],
      },
      {
        id: "LAB-SOP-010",
        title: "Specimen collection, receipt and rejection",
        area: "Before testing",
        version: 3,
        owner: "Esther Kyomuhendo",
        effective: "14 July 2026",
        review: "14 July 2027",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo"],
        reads: [
          { who: "Esther Kyomuhendo", version: 3, at: "14 July 2026" },
          { who: "Sarah Nabirye", version: 3, at: "16 July 2026" },
        ],
        past: [{ version: 2, effective: "3 June 2024", retired: "14 July 2026" }],
      },
      {
        id: "LAB-SOP-021",
        title: "Internal quality control, quantitative tests",
        area: "Testing",
        version: 2,
        owner: "Moses Tumusiime",
        effective: "5 January 2026",
        review: "Thursday 31 December",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo"],
        reads: [
          { who: "Sarah Nabirye", version: 2, at: "6 January 2026" },
          { who: "Denis Opio", version: 2, at: "7 January 2026" },
          { who: "Esther Kyomuhendo", version: 2, at: "7 January 2026" },
        ],
        past: [{ version: 1, effective: "1 March 2024", retired: "5 January 2026" }],
      },
      {
        id: "LAB-SOP-022",
        title: "Kit controls for rapid tests and the malaria smear",
        area: "Testing",
        version: 1,
        owner: "Esther Kyomuhendo",
        effective: "Tuesday 1 December",
        review: "1 December 2027",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo"],
        reads: [{ who: "Esther Kyomuhendo", version: 1, at: "Tuesday 1 December" }],
        past: [],
      },
      {
        id: "LAB-SOP-031",
        title: "HIV rapid testing, national serial algorithm",
        area: "Testing",
        version: 5,
        owner: "Sarah Nabirye",
        effective: "20 November 2024",
        review: "20 November 2026",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo"],
        reads: [
          { who: "Sarah Nabirye", version: 5, at: "20 November 2024" },
          { who: "Denis Opio", version: 5, at: "22 November 2024" },
          { who: "Esther Kyomuhendo", version: 5, at: "25 November 2024" },
        ],
        past: [{ version: 4, effective: "2 August 2023", retired: "20 November 2024" }],
      },
      {
        id: "LAB-SOP-040",
        title: "Phoning critical results",
        area: "After testing",
        version: 2,
        owner: "Moses Tumusiime",
        effective: "2 March 2026",
        review: "2 March 2027",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo"],
        reads: [
          { who: "Sarah Nabirye", version: 2, at: "2 March 2026" },
          { who: "Denis Opio", version: 2, at: "4 March 2026" },
          { who: "Esther Kyomuhendo", version: 2, at: "3 March 2026" },
        ],
        past: [{ version: 1, effective: "10 May 2024", retired: "2 March 2026" }],
      },
      {
        id: "LAB-SOP-055",
        title: "Blood gas analyser, ionised calcium",
        area: "Testing",
        version: 1,
        owner: "Denis Opio",
        effective: "Monday 7 December",
        review: "7 December 2027",
        readers: ["Sarah Nabirye", "Denis Opio", "Esther Kyomuhendo"],
        reads: [{ who: "Denis Opio", version: 1, at: "Monday 7 December" }],
        past: [],
      },
    ],
    review: {
      period: "July to December 2026",
      meets: "Thursday 14 January",
      next: "15 July 2027",
      chair: "Moses Tumusiime",
      previous: { period: "January to June 2026", held: "Thursday 16 July", open: 1, total: 5 },
      evaluated: {
        a: {
          note: "4 of 5 actions from July done; the second centrifuge is still not bought. Workload up with the new ward.",
          by: "Moses Tumusiime",
          at: "Wednesday 9 December",
          outcome: "improve",
          gaps: "Centrifuge capacity for the new ward's workload.",
        },
        h: {
          note: "Chemistry rounds 2 and 3 scored; one ionised calcium sample unacceptable, NC raised.",
          by: "Esther Kyomuhendo",
          at: "Thursday 10 December",
          outcome: "improve",
          gaps: "Ionised calcium has no external scheme.",
          ncs: ["NC-0010"],
        },
      },
      actions: [
        {
          id: "mra1",
          input: "a",
          what: "Buy the second centrifuge (carried over from July)",
          owner: "Moses Tumusiime",
          due: "31 January 2027",
          done: false,
          output: "resource",
        },
        {
          id: "mra2",
          input: "h",
          what: "Enrol ionised calcium in a blood gas EQA scheme",
          owner: "Esther Kyomuhendo",
          due: "28 February 2027",
          done: false,
          output: "improve",
        },
      ],
    },
    slipta: {
      at: "June 2026",
      by: "The lab's trained internal auditor",
      kind: "internal",
      scores: {
        1: 22,
        2: 9,
        3: 18,
        4: 8,
        5: 27,
        6: 10,
        7: 19,
        8: 25,
        9: 16,
        10: 14,
        11: 7,
        12: 29,
      },
    },
  };
}
