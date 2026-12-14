/**
 * Demo data for the Blood transfusion page. Every patient, person, request, donation number and the regional blood
 * bank are invented; the donation number format is invented too. Shelf lives and storage places follow WHO 2001
 * (lab-transfusion-rules.ts); stock levels and the near-expiry window are the lab's own settings.
 */
import type { TxRequest, TxState, TxUnit } from "./lab-transfusion-data";
import type { Abo, Component, Reactions, Rh } from "./lab-transfusion-rules";

import { REGIONAL_BANK } from "./lab-transfusion-data";

const R = (
  antiA: "pos" | "neg",
  antiB: "pos" | "neg",
  d: "pos" | "neg",
  a1: "pos" | "neg",
  b: "pos" | "neg",
): Reactions => ({ antiA, antiB, antiD1: d, antiD2: d, a1Cells: a1, bCells: b });
const O_POS = R("neg", "neg", "pos", "pos", "pos");
const A_POS = R("pos", "neg", "pos", "neg", "pos");
const AB_POS = R("pos", "pos", "pos", "neg", "neg");
const B_POS = R("neg", "pos", "pos", "pos", "neg");
const ok = (by: string, at: string) => ({ match: true, ids: true, signed: true, by, at });

export function txSeed(): TxState {
  let n = 418230;
  const units: TxUnit[] = [];
  const place = (c: Component, i: number) =>
    c === "ffp"
      ? "Plasma freezer"
      : c === "plt"
        ? "Platelet agitator"
        : i % 2
          ? "Blood bank fridge 2"
          : "Blood bank fridge 1";
  const add = (c: Component, abo: Abo, rh: Rh, exps: number[], extra: Partial<TxUnit> = {}) =>
    exps.map((exp, i) => {
      const u: TxUnit = {
        id: `RBB-26-${n++}`,
        component: c,
        group: { abo, rh },
        exp,
        place: place(c, i),
        state: "stock",
        received: {
          at: exp > 20 ? "Thursday 10 December" : "Monday 7 December",
          from: REGIONAL_BANK,
          note: exp > 20 ? "Delivery note DN-2611" : "Delivery note DN-2598",
          by: exp > 20 ? "Denis Opio" : "Esther Kyomuhendo",
        },
        ...extra,
      };
      units.push(u);
      return u.id;
    });

  /* Stock on the shelf. Whole blood is the usual product; red cells, plasma and platelets are scarcer. */
  add("wb", "O", "pos", [29, 27, 22, 9, 4]);
  add("wb", "A", "pos", [30, 18, 6]);
  add("wb", "B", "pos", [26, 12]);
  add("wb", "AB", "pos", [21]);
  add("wb", "O", "neg", [24]);
  add("rcc", "O", "pos", [33, 25, 16]);
  add("rcc", "A", "pos", [31, 5]);
  add("rcc", "B", "pos", [19]);
  add("rcc", "O", "neg", [28, 3]);
  add("rcc", "A", "neg", [-1]);
  add("ffp", "O", "pos", [290, 210]);
  add("ffp", "A", "pos", [300, 150, 90]);
  add("ffp", "B", "pos", [240]);
  add("ffp", "AB", "pos", [320, 260]);
  add("plt", "O", "pos", [2]);
  add("plt", "A", "pos", [3, 0]);

  /* Units tied to requests. */
  const [kato1, kato2] = add("rcc", "O", "pos", [27, 23], {
    state: "reserved",
    reservedFor: "TR-0414",
    reservedUntil: "08:00 Sunday",
  });
  const [atim1] = add("wb", "A", "pos", [20], {
    state: "reserved",
    reservedFor: "TR-0416",
    reservedUntil: "13:30 Sunday",
  });
  const [auma1, auma2] = add("ffp", "AB", "pos", [280, 275], {
    state: "issued",
    reservedFor: "TR-0411",
    issue: { at: "10:20", collector: "Nurse Brenda Kisakye", by: "Denis Opio" },
  });
  const [nak1, nak2] = add("rcc", "O", "neg", [26, 21], {
    state: "issued",
    reservedFor: "TR-0417",
    issue: {
      at: "09:52",
      collector: "Midwife Jane Apio",
      by: "Sarah Nabirye",
      uncrossmatched: true,
    },
  });
  const [tum1] = add("plt", "B", "pos", [1], {
    state: "quarantined",
    reservedFor: "TR-0406",
    issue: { at: "Thursday 17:05", collector: "Nurse Paul Okot", by: "Esther Kyomuhendo" },
    transfused: { at: "Thursday 17:20", by: "Ward 3 nurse" },
  });
  const [any1] = add("rcc", "A", "pos", [24], {
    state: "stock",
    issue: {
      at: "08:40",
      collector: "Nurse Paul Okot",
      by: "Sarah Nabirye",
      back: { at: "08:58", mins: 18, by: "Sarah Nabirye" },
    },
  });
  const [nal1, nal2] = add("rcc", "O", "pos", [30, 14], {
    state: "reserved",
    reservedFor: "TR-0419",
    reservedUntil: "12:00 Sunday",
  });
  const [tumOld] = add("wb", "B", "pos", [12], {
    state: "transfused",
    reservedFor: "TR-0398",
    issue: { at: "Monday 11:15", collector: "Nurse Paul Okot", by: "Denis Opio" },
    transfused: { at: "Monday 11:30", by: "Ward 3 nurse" },
  });
  const [gone] = add("wb", "O", "pos", [-2], {
    state: "discarded",
    discard: {
      why: "Expired",
      by: "Esther Kyomuhendo",
      at: "Wednesday 9 December, 08:10",
    },
  });
  const [gone2] = add("rcc", "B", "pos", [17], {
    state: "discarded",
    issue: {
      at: "Tuesday 14:05",
      collector: "Nurse Paul Okot",
      by: "Denis Opio",
      back: { at: "Tuesday 15:10", mins: 65, by: "Denis Opio" },
    },
    discard: {
      why: "Out of the fridge over 30 minutes",
      by: "Denis Opio",
      at: "Tuesday 8 December, 15:12",
    },
  });
  void gone;
  void gone2;

  const requests: TxRequest[] = [
    {
      id: "TR-0417",
      pt: "x1",
      kind: "xm",
      urgency: "emergency",
      ward: "Maternity ward",
      component: "rcc",
      units: 2,
      neededBy: "Now",
      doctor: "Dr Ronald Mukasa",
      reason: "Bleeding after delivery",
      recent: "yes",
      receivedAt: "09:48",
      samples: [
        {
          id: "S-0417-1",
          takenBy: "Midwife Jane Apio",
          takenAt: "09:45",
          day: 0,
          check: ok("Sarah Nabirye", "09:49"),
        },
      ],
      allocations: [{ unit: nak1! }, { unit: nak2! }],
      emergency: {
        by: "Dr Ronald Mukasa",
        role: "Doctor in charge",
        at: "09:50",
        collector: "Midwife Jane Apio",
        owed: ["ABO and RhD group", "Antibody screen", "Retrospective crossmatch"],
      },
      log: [
        {
          at: "09:48",
          who: "Sarah Nabirye",
          what: "Emergency request received by phone, then form",
        },
        {
          at: "09:52",
          who: "Sarah Nabirye",
          what: "2 units O RhD negative red cells issued uncrossmatched",
        },
      ],
    },
    {
      id: "TR-0419",
      pt: "x10",
      kind: "xm",
      urgency: "urgent",
      ward: "Surgical ward 1",
      component: "rcc",
      units: 2,
      neededBy: "14:00",
      doctor: "Dr Irene Nankya",
      reason: "Laparotomy this afternoon",
      recent: "no",
      receivedAt: "08:15",
      samples: [
        {
          id: "S-0419-1",
          takenBy: "Nurse Brenda Kisakye",
          takenAt: "08:05",
          day: 0,
          check: ok("Denis Opio", "08:17"),
          reactions: O_POS,
          groupedBy: "Denis Opio",
          groupedAt: "08:35",
        },
      ],
      screen: "pos",
      screenBy: "Denis Opio",
      allocations: [
        {
          unit: nal1!,
          xm: { method: "iat", result: "incompatible", by: "Denis Opio", at: "09:30" },
        },
        { unit: nal2! },
      ],
      log: [
        {
          at: "08:35",
          who: "Denis Opio",
          what: "Grouped O RhD positive; matches the group on file",
        },
        { at: "08:50", who: "Denis Opio", what: "Antibody screen positive; known anti-E" },
        { at: "09:30", who: "Denis Opio", what: `IAT crossmatch: ${nal1} incompatible` },
      ],
    },
    {
      id: "TR-0414",
      pt: "x2",
      kind: "xm",
      urgency: "routine",
      ward: "Surgical ward 1",
      component: "rcc",
      units: 2,
      neededBy: "Monday 08:00",
      doctor: "Dr Irene Nankya",
      reason: "Hernia repair, theatre list Monday",
      recent: "no",
      receivedAt: "07:40",
      samples: [
        {
          id: "S-0414-1",
          takenBy: "Nurse Brenda Kisakye",
          takenAt: "07:20",
          day: 0,
          check: ok("Sarah Nabirye", "07:42"),
          reactions: O_POS,
          groupedBy: "Sarah Nabirye",
          groupedAt: "08:05",
        },
      ],
      screen: "neg",
      screenBy: "Sarah Nabirye",
      allocations: [
        {
          unit: kato1!,
          xm: { method: "is", result: "compatible", by: "Sarah Nabirye", at: "08:30" },
        },
        {
          unit: kato2!,
          xm: { method: "is", result: "compatible", by: "Sarah Nabirye", at: "08:31" },
        },
      ],
      log: [
        {
          at: "08:05",
          who: "Sarah Nabirye",
          what: "Grouped O RhD positive; matches the group on file",
        },
        { at: "08:31", who: "Sarah Nabirye", what: "2 units crossmatched compatible, reserved" },
      ],
    },
    {
      id: "TR-0416",
      pt: "x3",
      kind: "xm",
      urgency: "urgent",
      ward: "Children's ward",
      component: "wb",
      units: 1,
      neededBy: "12:00",
      doctor: "Dr Grace Ayebare",
      reason: "Severe anaemia with malaria",
      recent: "unknown",
      receivedAt: "09:10",
      samples: [
        {
          id: "S-0416-1",
          takenBy: "Nurse Sharon Akol",
          takenAt: "09:00",
          day: 0,
          check: ok("Sarah Nabirye", "09:12"),
          reactions: A_POS,
          groupedBy: "Sarah Nabirye",
          groupedAt: "09:30",
        },
      ],
      screen: "not_done",
      screenBy: "Sarah Nabirye",
      allocations: [
        {
          unit: atim1!,
          xm: { method: "is", result: "compatible", by: "Sarah Nabirye", at: "09:50" },
        },
      ],
      log: [
        { at: "09:30", who: "Sarah Nabirye", what: "Grouped A RhD positive; no group on file" },
        {
          at: "09:31",
          who: "Sarah Nabirye",
          what: "Group-check sample asked for from the Children's ward",
        },
        { at: "09:50", who: "Sarah Nabirye", what: `${atim1} crossmatched compatible, reserved` },
      ],
    },
    {
      id: "TR-0418",
      pt: "x5",
      kind: "xm",
      urgency: "routine",
      ward: "Medical ward 3",
      component: "rcc",
      units: 1,
      neededBy: "16:00",
      doctor: "Dr Samuel Odongo",
      reason: "Chronic kidney disease, anaemia",
      recent: "yes",
      receivedAt: "09:35",
      samples: [
        {
          id: "S-0418-1",
          takenBy: "Nurse Paul Okot",
          takenAt: "09:20",
          day: 0,
          check: ok("Denis Opio", "09:38"),
          reactions: { ...A_POS, a1Cells: "pos" },
          groupedBy: "Denis Opio",
          groupedAt: "10:05",
        },
      ],
      discrepancy: { what: "Forward group A, reverse group O" },
      allocations: [],
      log: [{ at: "10:05", who: "Denis Opio", what: "Grouping discrepancy: forward A, reverse O" }],
    },
    {
      id: "TR-0420",
      pt: "x9",
      kind: "xm",
      urgency: "urgent",
      ward: "Emergency unit",
      component: "wb",
      units: 2,
      neededBy: "11:30",
      doctor: "Dr Ronald Mukasa",
      reason: "Road traffic injury, bleeding",
      recent: "unknown",
      receivedAt: "10:30",
      samples: [{ id: "S-0420-1", takenBy: "Nurse Sharon Akol", takenAt: "10:22", day: 0 }],
      allocations: [],
      log: [{ at: "10:30", who: "Sarah Nabirye", what: "Request and sample received" }],
    },
    {
      id: "TR-0415",
      pt: "x4",
      kind: "gs",
      urgency: "routine",
      ward: "Maternity ward",
      component: "rcc",
      units: 0,
      neededBy: "Not set",
      doctor: "Dr Ronald Mukasa",
      reason: "Planned caesarean section, Monday",
      recent: "no",
      receivedAt: "08:55",
      samples: [
        {
          id: "S-0415-1",
          takenBy: "Midwife Jane Apio",
          takenAt: "08:40",
          day: 0,
          check: ok("Sarah Nabirye", "08:57"),
        },
      ],
      allocations: [],
      log: [{ at: "08:57", who: "Sarah Nabirye", what: "Sample checked against the form" }],
    },
    {
      id: "TR-0411",
      pt: "x6",
      kind: "xm",
      urgency: "urgent",
      ward: "Surgical ward 1",
      component: "ffp",
      units: 2,
      neededBy: "10:30",
      doctor: "Dr Irene Nankya",
      reason: "Bleeding after surgery",
      recent: "no",
      receivedAt: "09:05",
      samples: [
        {
          id: "S-0411-1",
          takenBy: "Nurse Brenda Kisakye",
          takenAt: "08:55",
          day: 0,
          check: ok("Denis Opio", "09:06"),
          reactions: AB_POS,
          groupedBy: "Denis Opio",
          groupedAt: "09:25",
        },
      ],
      allocations: [{ unit: auma1! }, { unit: auma2! }],
      log: [
        {
          at: "09:25",
          who: "Denis Opio",
          what: "Grouped AB RhD positive; matches the group on file",
        },
        {
          at: "10:20",
          who: "Denis Opio",
          what: "2 units AB plasma issued to Nurse Brenda Kisakye",
        },
      ],
    },
    {
      id: "TR-0413",
      pt: "x8",
      kind: "xm",
      urgency: "routine",
      ward: "Medical ward 3",
      component: "rcc",
      units: 1,
      neededBy: "09:00",
      doctor: "Dr Samuel Odongo",
      reason: "Anaemia, cause under investigation",
      recent: "no",
      receivedAt: "Thursday 15:40",
      samples: [
        {
          id: "S-0413-1",
          takenBy: "Nurse Paul Okot",
          takenAt: "Thursday 15:30",
          day: 1,
          check: ok("Esther Kyomuhendo", "Thursday 15:42"),
          reactions: A_POS,
          groupedBy: "Esther Kyomuhendo",
          groupedAt: "Thursday 16:10",
        },
      ],
      screen: "neg",
      screenBy: "Esther Kyomuhendo",
      allocations: [
        {
          unit: any1!,
          xm: {
            method: "is",
            result: "compatible",
            by: "Esther Kyomuhendo",
            at: "Thursday 16:30",
          },
        },
      ],
      closed: "returned",
      log: [
        { at: "08:40", who: "Sarah Nabirye", what: `${any1} issued to Nurse Paul Okot` },
        {
          at: "08:58",
          who: "Sarah Nabirye",
          what: "Returned unused after 18 minutes: patient's transfusion postponed; back in stock",
        },
      ],
    },
    {
      id: "TR-0406",
      pt: "x7",
      kind: "xm",
      urgency: "urgent",
      ward: "Medical ward 3",
      component: "plt",
      units: 1,
      neededBy: "Thursday 17:00",
      doctor: "Dr Samuel Odongo",
      reason: "Low platelets, bleeding gums",
      recent: "yes",
      receivedAt: "Thursday 16:20",
      samples: [
        {
          id: "S-0406-1",
          takenBy: "Nurse Paul Okot",
          takenAt: "Thursday 16:10",
          day: 1,
          check: ok("Esther Kyomuhendo", "Thursday 16:22"),
          reactions: B_POS,
          groupedBy: "Esther Kyomuhendo",
          groupedAt: "Thursday 16:40",
        },
      ],
      allocations: [{ unit: tum1! }],
      log: [
        { at: "Thursday 17:05", who: "Esther Kyomuhendo", what: `${tum1} issued` },
        {
          at: "Thursday 18:00",
          who: "Ward 3 nurse",
          what: "Reaction reported; bag returned to the lab",
        },
      ],
    },
    {
      id: "TR-0398",
      pt: "x7",
      kind: "xm",
      urgency: "routine",
      ward: "Medical ward 3",
      component: "wb",
      units: 1,
      neededBy: "Monday 11:00",
      doctor: "Dr Samuel Odongo",
      reason: "Anaemia",
      recent: "no",
      receivedAt: "Monday 08:20",
      samples: [
        {
          id: "S-0398-1",
          takenBy: "Nurse Paul Okot",
          takenAt: "Monday 08:10",
          day: 4,
          check: ok("Denis Opio", "Monday 08:22"),
          reactions: B_POS,
          groupedBy: "Denis Opio",
          groupedAt: "Monday 08:50",
        },
      ],
      screen: "neg",
      screenBy: "Denis Opio",
      allocations: [
        {
          unit: tumOld!,
          xm: { method: "is", result: "compatible", by: "Denis Opio", at: "Monday 09:10" },
        },
      ],
      log: [{ at: "Monday 11:15", who: "Denis Opio", what: `${tumOld} issued` }],
    },
  ];

  return {
    seq: 0,
    requests,
    units,
    reactions: [
      {
        id: "HV-026",
        req: "TR-0406",
        pt: "x7",
        unit: tum1!,
        day: 1,
        at: "Thursday 18:00",
        after: "40 minutes",
        signs: ["fever", "rigors"],
        actions: ["stopped", "line", "doctor", "bag", "samples", "culture"],
        kind: "fnhtr",
        severity: 1,
        imputability: "possible",
        reportedBy: "Nurse Paul Okot",
        notes: "Settled after the transfusion was stopped.",
        bagBack: true,
        inv: {
          regroup: "normal",
          dat: "normal",
          clerical: "normal",
          bag: "normal",
          culture: "pending",
        },
        state: "investigating",
      },
      {
        id: "HV-024",
        req: "TR-0389",
        pt: "x2",
        unit: "RBB-26-417902",
        day: 9,
        at: "Wednesday 2 December, 14:30",
        after: "15 minutes",
        signs: ["urticaria"],
        actions: ["stopped", "doctor"],
        kind: "allergic",
        severity: 1,
        imputability: "probable",
        reportedBy: "Nurse Brenda Kisakye",
        notes: "Rash only. Category 1: reported to the lab for the register.",
        bagBack: false,
        inv: {
          regroup: "normal",
          dat: "normal",
          clerical: "normal",
          bag: "pending",
          culture: "pending",
        },
        conclusion: "Mild allergic reaction; no laboratory error found.",
        state: "closed",
        committee: { at: "Monday 7 December", note: "Reviewed; no action for the lab." },
      },
    ],
    history: {
      x2: { group: { abo: "O", rh: "pos" }, when: "2024" },
      x5: { group: { abo: "A", rh: "pos" }, when: "2025" },
      x6: { group: { abo: "AB", rh: "pos" }, when: "2023" },
      x7: { group: { abo: "B", rh: "pos" }, when: "Monday" },
      x8: { group: { abo: "A", rh: "pos" }, when: "Thursday" },
      x10: { group: { abo: "O", rh: "pos" }, when: "2025" },
    },
    low: { Opos: 8, Apos: 5, Bpos: 3, ABpos: 1, Oneg: 3, Aneg: 1, Bneg: 0, ABneg: 0 },
    nearDays: 7,
  };
}
