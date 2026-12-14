/**
 * The rota's sample start: two weeks, Monday 7 to Sunday 20 December, invented for the demo. This week agrees with
 * who did what in the rest of the seed: Sarah, Denis and Esther open the lab at 07:30 each weekday (QC and kit
 * controls), Moses signs on Thursday afternoon and is on call today, Esther leaves at 13:00 today. Next week
 * repeats this week's pattern and is a draft.
 */
import type {
  BenchId,
  RotaAway,
  RotaShift,
  SchedState,
  ShiftKind,
  SwapReq,
} from "./lab-schedule-data";

import { swapShiftWord } from "./lab-schedule-data";

const M = "Moses Tumusiime";
const S = "Sarah Nabirye";
const D = "Denis Opio";
const E = "Esther Kyomuhendo";
const C = "Charles Wandera";
const F = "Fiona Namubiru";
const OOH: BenchId[] = ["reception", "haem", "chem", "para", "tx"];

/** One week: [who, kind, day, benches]. */
const WEEK: [string, ShiftKind, number, BenchId[]][] = [
  /* The lead: the day shift Monday to Thursday, on the microbiology bench; on call four days. */
  ...[0, 1, 2, 3].map((d) => [M, "day", d, ["micro"]] as [string, ShiftKind, number, BenchId[]]),
  ...[0, 2, 4, 5].map((d) => [M, "oncall", d, []] as [string, ShiftKind, number, BenchId[]]),
  [S, "day", 0, ["chem", "para"]],
  [S, "day", 1, ["chem", "haem"]],
  [S, "day", 2, ["chem", "para"]],
  [S, "day", 3, ["chem", "haem"]],
  [S, "day", 4, ["chem", "haem", "tx"]],
  [S, "day", 6, OOH],
  [D, "day", 0, ["reception", "sero"]],
  [D, "day", 1, ["reception", "para", "sero", "chem"]],
  [D, "day", 2, ["reception", "sero"]],
  [D, "day", 3, ["reception", "para"]],
  [D, "day", 4, ["reception", "para", "sero"]],
  [D, "day", 5, OOH],
  [E, "day", 0, ["haem", "tx"]],
  [E, "day", 1, ["haem", "tx"]],
  [E, "day", 2, ["haem", "tx"]],
  [E, "day", 3, ["sero", "tx"]],
  [E, "day", 4, ["micro"]],
  [E, "oncall", 1, []],
  [E, "oncall", 3, []],
  ...[0, 1, 3, 4, 5].map((d) => [C, "night", d, OOH] as [string, ShiftKind, number, BenchId[]]),
  [C, "evening", 2, OOH],
  [C, "evening", 6, OOH],
  ...[0, 1, 3, 4, 5].map((d) => [F, "evening", d, OOH] as [string, ShiftKind, number, BenchId[]]),
  [F, "night", 2, OOH],
  [F, "night", 6, OOH],
];

export function schedSeed(): SchedState {
  let n = 0;
  const shifts: RotaShift[] = [0, 7].flatMap((plus) =>
    WEEK.map(([who, kind, day, benches]) => ({
      id: `sh${++n}`,
      who,
      kind,
      day: day + plus,
      benches: [...benches],
    })),
  );
  const find = (who: string, day: number, kind: ShiftKind) =>
    shifts.find((x) => x.who === who && x.day === day && x.kind === kind)!;
  const away: RotaAway[] = [
    {
      id: "aw1",
      who: E,
      day: 4,
      kind: "leave",
      from: "13:00",
      what: "Annual leave, half day",
      by: M,
    },
    {
      id: "aw2",
      who: S,
      day: 1,
      kind: "training",
      from: "13:00",
      what: "GeneXpert IV training, with Moses Tumusiime",
      by: M,
    },
    {
      id: "aw3",
      who: S,
      day: 8,
      kind: "training",
      from: "13:00",
      what: "GeneXpert IV training, with Moses Tumusiime",
      by: M,
    },
    { id: "aw4", who: F, day: 9, kind: "leave", what: "Study leave", by: M },
  ];
  const cw = find(C, 2, "evening");
  const fn = find(F, 2, "night");
  const ds = find(D, 5, "day");
  const ss = find(S, 6, "day");
  const fe = find(F, 4, "evening");
  const swaps: SwapReq[] = [
    {
      id: "sw3",
      by: D,
      mine: ds.id,
      theirs: ss.id,
      to: S,
      why: "A family wedding on Saturday",
      at: "Thursday 10 December, 16:05",
      state: "asked",
      words: [swapShiftWord(ds), swapShiftWord(ss)],
    },
    {
      id: "sw2",
      by: F,
      mine: fe.id,
      to: E,
      why: "A clinic appointment on Friday evening",
      at: "Wednesday 9 December, 10:15",
      state: "declined",
      decided: {
        by: M,
        at: "Thursday 10 December, 16:40",
        note: "Esther is on leave from 13:00 on Friday. Ask Charles or Sarah.",
      },
      words: [swapShiftWord(fe)],
    },
    {
      id: "sw1",
      by: C,
      /* Already applied: Charles now has the Wednesday evening, Fiona the night. */
      mine: cw.id,
      theirs: fn.id,
      to: F,
      why: "A family function on Wednesday night",
      at: "Monday 7 December, 09:10",
      state: "approved",
      decided: { by: M, at: "Monday 7 December, 11:20" },
      words: [
        "Wednesday 9 December, Night 22:00 – 07:30 · Reception, Haematology, Clinical chemistry, Parasitology, Blood transfusion",
        "Wednesday 9 December, Evening 17:00 – 22:00 · Reception, Haematology, Clinical chemistry, Parasitology, Blood transfusion",
      ],
    },
  ];
  return {
    seq: 10,
    shifts,
    away,
    swaps,
    changes: [
      {
        id: "rc6",
        ago: 1,
        at: "16:40",
        who: M,
        what: "Declined a swap: Fiona Namubiru's Friday evening to Esther Kyomuhendo",
      },
      {
        id: "rc5",
        ago: 1,
        at: "16:05",
        who: D,
        what: "Asked for a swap: his Saturday day for Sarah Nabirye's Sunday day",
      },
      {
        id: "rc4",
        ago: 2,
        at: "15:30",
        who: M,
        what: "Added leave: Esther Kyomuhendo, Friday 11 December from 13:00",
      },
      {
        id: "rc3",
        ago: 4,
        at: "11:20",
        who: M,
        what: "Approved a swap: Charles Wandera takes Wednesday's evening, Fiona Namubiru the night",
      },
      {
        id: "rc2",
        ago: 4,
        at: "08:40",
        who: M,
        what: "Added training: Sarah Nabirye, GeneXpert IV, Tuesdays 8 and 15 December from 13:00",
      },
      {
        id: "rc1",
        ago: 7,
        at: "14:00",
        who: M,
        what: "Drew the rota: 7 to 20 December, next week as a draft",
      },
    ],
  };
}
