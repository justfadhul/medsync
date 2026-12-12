/**
 * Sample controlled-drug registers for the pharmacy desk preview: one register per medicine per place, two weeks of
 * lines with two signatures each, the balance checks, the things to fix, stock on its way into a register and stock
 * held for destruction. Units only: no strength, dose, residue or dose gap appears anywhere. Names, vouchers,
 * batches and certificates are invented.
 */
import type {
  CdCheck,
  CdDisposal,
  CdEntry,
  CdFlag,
  CdMove,
  CdReceipt,
  CdRegister,
  PlaceId,
} from "./pharmacy-data";

/* ─── Time: minutes since 1 December, and the words the book uses ─────────────────────────────────── */

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n: number) => String(n).padStart(2, "0");
/** Minutes since 1 December 00:00. 30 November is day 0. */
export const cdTs = (day: number, h: number, m = 0) => day * 1440 + h * 60 + m;
/** "Mon 7 Dec, 09:30". */
export function cdAt(at: number) {
  const ts = Math.floor(at);
  const day = Math.floor(ts / 1440);
  const h = Math.floor((ts % 1440) / 60);
  const m = ts % 60;
  const date = day <= 0 ? `${DOW[1]} 30 Nov` : `${DOW[(day + 1) % 7]} ${day} Dec`;
  return `${date}, ${pad(h)}:${pad(m)}`;
}
/** Now in the preview: Friday 11 December, 10:40. */
export const CD_NOW = cdTs(11, 10, 40);
/** How often each kind of place counts its controlled medicines, in minutes. */
export const CD_EVERY: Record<string, number> = {
  store: 7 * 1440,
  disp: 1440,
  wardA: 1440,
  wardB: 1440,
};

/* ─── People who appear on the lines (sample) ─────────────────────────────────────────────────────── */

/** Staff who may prescribe a controlled medicine (a signed list in the real product). */
export const CD_PRESCRIBERS = [
  "Dr Samuel Opio · Medical Officer",
  "Dr Ruth Nakiganda · Palliative care",
  "Dr Grace Akot · Surgeon",
  "Dr Daniel Mutebi · Anaesthetist",
] as const;
/** Ward staff who give and witness on each ward. */
export const CD_WARD_STAFF: Partial<Record<PlaceId, string[]>> = {
  wardA: ["Harriet Achieng", "Sarah Auma", "Rose Kemigisha"],
  wardB: ["Paul Wasswa", "Juliet Nabukenya", "Moses Ochieng"],
};

/* ─── A register, built line by line so the running balance is always the sum of the lines ─────────── */

interface Mv {
  ts: number;
  type: CdMove;
  what: string;
  q: number;
  by: string;
  wit: string | null;
  ref?: string;
  rx?: string;
  batch?: string;
  tags?: string[];
  entered?: string;
}

export const CD_KIND: Record<CdMove, string> = {
  open: "Balance brought forward",
  receive: "Received",
  issue: "Issued",
  give: "Given on the ward",
  handout: "Handed to a patient",
  return: "Returned",
  destroy: "Destroyed",
  adjust: "Adjusted",
};
/** Which lines add to the balance. */
export const CD_IN: Record<CdMove, boolean> = {
  open: true,
  receive: true,
  issue: false,
  give: false,
  handout: false,
  return: false,
  destroy: false,
  adjust: false,
};

function book(id: string, med: string, place: PlaceId, checked: string | null, mvs: Mv[]) {
  let bal = 0;
  const entries: CdEntry[] = [...mvs]
    .sort((a, b) => a.ts - b.ts)
    .map((m, i) => {
      const inn = m.type === "adjust" ? Math.max(0, m.q) : CD_IN[m.type] ? m.q : 0;
      const out = m.type === "adjust" ? Math.max(0, -m.q) : CD_IN[m.type] ? 0 : m.q;
      bal += inn - out;
      return {
        no: i + 1,
        at: cdAt(m.ts),
        ts: m.ts,
        type: m.type,
        what: m.what,
        kind: CD_KIND[m.type],
        qtyIn: inn,
        qtyOut: out,
        balance: bal,
        by: m.by,
        witness: m.wit,
        ...(m.ref ? { ref: m.ref } : {}),
        ...(m.rx ? { prescriber: m.rx } : {}),
        ...(m.batch ? { batch: m.batch } : {}),
        ...(m.tags ? { tags: m.tags } : {}),
        ...(m.entered ? { entered: m.entered } : {}),
      };
    });
  return { id, med, place, balance: bal, checked, entries } satisfies CdRegister;
}

const RX = CD_PRESCRIBERS;

export function cdSeed(): {
  registers: CdRegister[];
  flags: CdFlag[];
  checks: CdCheck[];
  cdReceipts: CdReceipt[];
  cdDisposals: CdDisposal[];
} {
  const registers: CdRegister[] = [
    book("reg2", "x", "store", "Fri 4 Dec, 16:30", [
      {
        ts: cdTs(0, 8),
        type: "open",
        what: "Carried from the last register book",
        q: 23,
        by: "Agnes Namuli",
        wit: null,
      },
      {
        ts: cdTs(0, 11),
        type: "destroy",
        what: "Expired: destroyed on site",
        q: 3,
        by: "Edward Byaruhanga",
        wit: "Ivan Kizza",
        ref: "DC-2026-014",
        batch: "MO-23-077",
      },
      {
        ts: cdTs(7, 9, 5),
        type: "receive",
        what: "Joint Medical Store",
        q: 50,
        by: "Agnes Namuli",
        wit: "Edward Byaruhanga",
        ref: "DN-JMS-88412",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(7, 9, 30),
        type: "issue",
        what: "Dispensary",
        q: 10,
        by: "Agnes Namuli",
        wit: "Joan Atim",
        ref: "IV-0311",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(8, 9, 45),
        type: "issue",
        what: "Ward 4B Medical",
        q: 10,
        by: "Agnes Namuli",
        wit: "Ivan Kizza",
        ref: "IV-0312",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(9, 9, 40),
        type: "issue",
        what: "Ward 6 Surgical",
        q: 10,
        by: "Agnes Namuli",
        wit: "Joan Atim",
        ref: "IV-0314",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(11, 8, 50),
        type: "issue",
        what: "Ward 4B Medical",
        q: 5,
        by: "Agnes Namuli",
        wit: "Edward Byaruhanga",
        ref: "IV-0318",
        batch: "MO-26-003",
      },
    ]),
    book("reg5", "y", "store", "Fri 4 Dec, 16:30", [
      {
        ts: cdTs(0, 8),
        type: "open",
        what: "Carried from the last register book",
        q: 30,
        by: "Agnes Namuli",
        wit: null,
      },
      {
        ts: cdTs(8, 10),
        type: "issue",
        what: "Ward 4B Medical",
        q: 6,
        by: "Agnes Namuli",
        wit: "Ivan Kizza",
        ref: "IV-0313",
        batch: "PT-25-210",
      },
      {
        ts: cdTs(9, 10, 10),
        type: "issue",
        what: "Ward 6 Surgical",
        q: 6,
        by: "Agnes Namuli",
        wit: "Joan Atim",
        ref: "IV-0315",
        batch: "PT-25-210",
      },
    ]),
    book("reg1", "x", "disp", "Thu 10 Dec, 17:02", [
      {
        ts: cdTs(7, 9, 30),
        type: "receive",
        what: "Main store",
        q: 10,
        by: "Joan Atim",
        wit: "Agnes Namuli",
        ref: "IV-0311",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(8, 11, 15),
        type: "handout",
        what: "Moses Tumusiime · SH-0108",
        q: 2,
        by: "Ivan Kizza",
        wit: "Joan Atim",
        rx: RX[1],
      },
      {
        ts: cdTs(9, 20, 40),
        type: "handout",
        what: "Florence Akello · SH-0105",
        q: 1,
        by: "Ronald Ouma",
        wit: null,
        rx: RX[1],
        tags: ["Late entry"],
        entered: "Thu 10 Dec, 07:55 by Ronald Ouma",
      },
      {
        ts: cdTs(11, 9, 20),
        type: "receive",
        what: "Returned by Moses Tumusiime's family, unused",
        q: 1,
        by: "Joan Atim",
        wit: "Ivan Kizza",
        ref: "RP-0007",
        tags: ["Held for destruction"],
      },
    ]),
    book("reg4", "x", "wardA", "Thu 10 Dec, 17:10", [
      {
        ts: cdTs(8, 9, 45),
        type: "receive",
        what: "Main store",
        q: 10,
        by: "Harriet Achieng",
        wit: "Ivan Kizza",
        ref: "IV-0312",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(8, 22, 10),
        type: "give",
        what: "Grace Namutebi · SH-0101",
        q: 1,
        by: "Rose Kemigisha",
        wit: "Sarah Auma",
        rx: RX[0],
      },
      {
        ts: cdTs(9, 6),
        type: "give",
        what: "Grace Namutebi · SH-0101",
        q: 1,
        by: "Rose Kemigisha",
        wit: "Sarah Auma",
        rx: RX[0],
      },
      {
        ts: cdTs(10, 14, 30),
        type: "give",
        what: "Peter Okello · SH-0104",
        q: 1,
        by: "Sarah Auma",
        wit: "Harriet Achieng",
        rx: RX[0],
      },
      {
        ts: cdTs(11, 6, 15),
        type: "give",
        what: "Grace Namutebi · SH-0101",
        q: 1,
        by: "Rose Kemigisha",
        wit: "Sarah Auma",
        rx: RX[0],
      },
    ]),
    book("reg3", "y", "wardA", null, [
      {
        ts: cdTs(8, 10),
        type: "receive",
        what: "Main store",
        q: 6,
        by: "Harriet Achieng",
        wit: "Ivan Kizza",
        ref: "IV-0313",
        batch: "PT-25-210",
      },
      {
        ts: cdTs(10, 3, 20),
        type: "give",
        what: "Robert Ssekandi · SH-0102",
        q: 1,
        by: "Rose Kemigisha",
        wit: "Nurse B (paper)",
        rx: RX[3],
        tags: ["Paper witness"],
      },
    ]),
    book("reg6", "x", "wardB", "Wed 9 Dec, 20:00", [
      {
        ts: cdTs(9, 9, 40),
        type: "receive",
        what: "Main store",
        q: 10,
        by: "Paul Wasswa",
        wit: "Agnes Namuli",
        ref: "IV-0314",
        batch: "MO-26-003",
      },
      {
        ts: cdTs(9, 18, 30),
        type: "give",
        what: "Esther Nambi · SH-0107",
        q: 1,
        by: "Juliet Nabukenya",
        wit: "Paul Wasswa",
        rx: RX[2],
      },
      {
        ts: cdTs(10, 2),
        type: "give",
        what: "Esther Nambi · SH-0107",
        q: 1,
        by: "Moses Ochieng",
        wit: "Juliet Nabukenya",
        rx: RX[2],
      },
      {
        ts: cdTs(10, 11),
        type: "give",
        what: "Brian Mugisha · SH-0106",
        q: 1,
        by: "Juliet Nabukenya",
        wit: "Paul Wasswa",
        rx: RX[2],
      },
      {
        ts: cdTs(11, 9),
        type: "return",
        what: "Main store (unused, stopped)",
        q: 2,
        by: "Paul Wasswa",
        wit: "Juliet Nabukenya",
        ref: "RT-0043",
        batch: "MO-26-003",
      },
    ]),
    book("reg7", "y", "wardB", "Wed 9 Dec, 20:00", [
      {
        ts: cdTs(9, 10, 10),
        type: "receive",
        what: "Main store",
        q: 6,
        by: "Paul Wasswa",
        wit: "Joan Atim",
        ref: "IV-0315",
        batch: "PT-25-210",
      },
      {
        ts: cdTs(10, 21, 45),
        type: "give",
        what: "Esther Nambi · SH-0107",
        q: 1,
        by: "Moses Ochieng",
        wit: "Juliet Nabukenya",
        rx: RX[3],
        tags: ["Late entry"],
        entered: "Fri 11 Dec, 07:30 by Moses Ochieng",
      },
      {
        ts: cdTs(11, 6, 40),
        type: "give",
        what: "Esther Nambi · SH-0107",
        q: 1,
        by: "Moses Ochieng",
        wit: null,
        rx: RX[3],
      },
    ]),
  ];

  const ck = (
    id: string,
    ts: number,
    place: PlaceId,
    by: string,
    witness: string,
    lines: { med: string; expected: number; counted: number }[],
  ): CdCheck => ({
    id,
    at: cdAt(ts),
    ts,
    place,
    by,
    witness,
    lines,
    counted: lines
      .map(
        (l) =>
          `${l.med === "x" ? "Morphine" : "Pethidine"} ${l.counted}${l.counted !== l.expected ? ` (reg. ${l.expected})` : ""}`,
      )
      .join(" · "),
    result: lines.every((l) => l.counted === l.expected) ? "ok" : "open",
  });
  const checks: CdCheck[] = [
    ck("ck1", cdTs(10, 17, 10), "wardA", "Harriet Achieng", "Nurse B", [
      { med: "x", expected: 7, counted: 7 },
      { med: "y", expected: 5, counted: 4 },
    ]),
    ck("ck2", cdTs(10, 17, 2), "disp", "Ivan Kizza", "Joan Atim", [
      { med: "x", expected: 7, counted: 7 },
    ]),
    ck("ck4", cdTs(9, 20), "wardB", "Paul Wasswa", "Juliet Nabukenya", [
      { med: "x", expected: 9, counted: 9 },
      { med: "y", expected: 6, counted: 6 },
    ]),
    ck("ck5", cdTs(9, 17, 5), "disp", "Joan Atim", "Ronald Ouma", [
      { med: "x", expected: 8, counted: 8 },
    ]),
    ck("ck6", cdTs(9, 17), "wardA", "Harriet Achieng", "Sarah Auma", [
      { med: "x", expected: 8, counted: 8 },
      { med: "y", expected: 6, counted: 6 },
    ]),
    ck("ck3", cdTs(4, 16, 30), "store", "Agnes Namuli", "Edward Byaruhanga", [
      { med: "x", expected: 20, counted: 20 },
      { med: "y", expected: 30, counted: 30 },
    ]),
  ];

  const flags: CdFlag[] = [
    {
      id: "fl1",
      kind: "disc",
      title: "Pethidine at Ward 4B Medical: counted 4, register says 5",
      meta: "1 unaccounted for · counted Thu 10 Dec, 17:10 by Harriet Achieng",
      register: "reg3",
      place: "wardA",
      med: "y",
      check: "ck1",
      ts: cdTs(10, 17, 10),
    },
    {
      id: "fl2",
      kind: "wit",
      title: "No witness: Morphine handed to Florence Akello",
      meta: "Dispensary · Wed 9 Dec, 20:40 · entered by Ronald Ouma",
      register: "reg1",
      place: "disp",
      med: "x",
      entryNo: 3,
      ts: cdTs(9, 20, 40),
    },
    {
      id: "fl5",
      kind: "wit",
      title: "No witness: Pethidine given to Esther Nambi",
      meta: "Ward 6 Surgical · Fri 11 Dec, 06:40 · entered by Moses Ochieng",
      register: "reg7",
      place: "wardB",
      med: "y",
      entryNo: 3,
      ts: cdTs(11, 6, 40),
    },
    {
      id: "fl3",
      kind: "due",
      title: "Balance check due: Main store",
      meta: "Last checked Fri 4 Dec · weekly with a witness",
      place: "store",
      ts: cdTs(11, 16, 30),
    },
    {
      id: "fl6",
      kind: "due",
      title: "Balance check due: Ward 6 Surgical",
      meta: "Last checked Wed 9 Dec · every day with a witness",
      place: "wardB",
      ts: cdTs(10, 20),
    },
    {
      id: "fl4",
      kind: "paper",
      title: "Witnessed on paper: Pethidine given to Robert Ssekandi",
      meta: 'Witness "Nurse B" · Thu 10 Dec, 03:20 · the in-charge checks it against the paper register',
      register: "reg3",
      place: "wardA",
      med: "y",
      entryNo: 2,
      ts: cdTs(10, 3, 20),
    },
    {
      id: "fl7",
      kind: "paper",
      title: "Witnessed on paper: Morphine received at Ward 6 Surgical",
      meta: 'Witness "Agnes Namuli" · Wed 9 Dec, 09:40 · during the network cut',
      register: "reg6",
      place: "wardB",
      med: "x",
      entryNo: 1,
      ts: cdTs(9, 9, 40),
      closed: "Matches the register · checked by Edward Byaruhanga, Thu 10 Dec, 08:20",
    },
  ];

  const rc = (r: Omit<CdReceipt, "sent">): CdReceipt => ({ ...r, sent: cdAt(r.ts) });
  const cdReceipts: CdReceipt[] = [
    rc({
      id: "rc1",
      med: "x",
      from: "Main store",
      to: "wardA",
      qty: 5,
      ref: "IV-0318",
      kind: "issue",
      ts: cdTs(11, 8, 50),
      sentBy: "Agnes Namuli",
      state: "on_the_way",
    }),
    rc({
      id: "rc2",
      med: "x",
      from: "Ward 6 Surgical",
      to: "store",
      qty: 2,
      ref: "RT-0043",
      kind: "return",
      ts: cdTs(11, 9),
      sentBy: "Paul Wasswa",
      state: "on_the_way",
    }),
    rc({
      id: "rc3",
      med: "y",
      from: "Joint Medical Store",
      to: "store",
      qty: 20,
      ref: "DN-JMS-88519",
      kind: "delivery",
      ts: cdTs(10, 16),
      sentBy: "Joint Medical Store driver",
      state: "on_the_way",
    }),
    rc({
      id: "rc4",
      med: "x",
      from: "Main store",
      to: "wardB",
      qty: 10,
      ref: "IV-0314",
      kind: "issue",
      ts: cdTs(9, 9, 15),
      sentBy: "Agnes Namuli",
      state: "received",
      counted: 10,
      received: "Wed 9 Dec, 09:40",
      by: "Paul Wasswa",
      witness: "Agnes Namuli (paper)",
    }),
    rc({
      id: "rc5",
      med: "y",
      from: "Main store",
      to: "wardB",
      qty: 6,
      ref: "IV-0315",
      kind: "issue",
      ts: cdTs(9, 9, 50),
      sentBy: "Agnes Namuli",
      state: "received",
      counted: 6,
      received: "Wed 9 Dec, 10:10",
      by: "Paul Wasswa",
      witness: "Joan Atim",
    }),
    rc({
      id: "rc6",
      med: "y",
      from: "Main store",
      to: "wardA",
      qty: 6,
      ref: "IV-0313",
      kind: "issue",
      ts: cdTs(8, 9, 40),
      sentBy: "Agnes Namuli",
      state: "received",
      counted: 6,
      received: "Tue 8 Dec, 10:00",
      by: "Harriet Achieng",
      witness: "Ivan Kizza",
    }),
    rc({
      id: "rc7",
      med: "x",
      from: "Main store",
      to: "wardA",
      qty: 10,
      ref: "IV-0312",
      kind: "issue",
      ts: cdTs(8, 9, 30),
      sentBy: "Agnes Namuli",
      state: "received",
      counted: 10,
      received: "Tue 8 Dec, 09:45",
      by: "Harriet Achieng",
      witness: "Ivan Kizza",
    }),
    rc({
      id: "rc8",
      med: "x",
      from: "Main store",
      to: "disp",
      qty: 10,
      ref: "IV-0311",
      kind: "issue",
      ts: cdTs(7, 9, 20),
      sentBy: "Agnes Namuli",
      state: "received",
      counted: 10,
      received: "Mon 7 Dec, 09:30",
      by: "Joan Atim",
      witness: "Agnes Namuli",
    }),
    rc({
      id: "rc9",
      med: "x",
      from: "Joint Medical Store",
      to: "store",
      qty: 50,
      ref: "DN-JMS-88412",
      kind: "delivery",
      ts: cdTs(7, 8, 30),
      sentBy: "Joint Medical Store driver",
      state: "received",
      counted: 50,
      received: "Mon 7 Dec, 09:05",
      by: "Agnes Namuli",
      witness: "Edward Byaruhanga",
    }),
  ];

  const cdDisposals: CdDisposal[] = [
    {
      id: "ds1",
      med: "y",
      place: "store",
      qty: 2,
      reason: "Expired",
      batch: "PT-24-118",
      since: "Tue 1 Dec, 10:15",
      by: "Agnes Namuli",
      state: "held",
    },
    {
      id: "ds2",
      med: "x",
      place: "disp",
      qty: 1,
      reason: "Returned by a patient's family, unused",
      batch: "MO-26-003",
      since: "Fri 11 Dec, 09:25",
      by: "Joan Atim",
      state: "held",
    },
    {
      id: "ds3",
      med: "x",
      place: "store",
      qty: 3,
      reason: "Expired",
      batch: "MO-23-077",
      since: "Fri 20 Nov, 14:00",
      by: "Agnes Namuli",
      state: "destroyed",
      done: "Mon 30 Nov, 11:00 by Edward Byaruhanga",
      cert: "DC-2026-014",
      witness: "Ivan Kizza",
    },
  ];

  return { registers, flags, checks, cdReceipts, cdDisposals };
}
