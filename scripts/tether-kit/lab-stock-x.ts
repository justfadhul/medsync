/**
 * Reagents and stock, part two: result-to-lot traceability and recall, opened-reagent expiry, tests against kits,
 * cost and the National Medical Stores credit line, storage and hazard per item, and the monthly stock report.
 *
 * Sources (read December 2026; sample, not CSO-signed):
 * - Item names and pack sizes: Uganda MoH stock status report, 1 October 2019 (NMS, JMS and MAUL tables),
 *   https://library.health.go.ug/sites/default/files/resources/MOH%20SSR%201st%20October%202019.pdf
 * - HIV kits in the serial algorithm (screen, confirm, tie-breaker): the same report lists Determine, Stat-Pak and
 *   SD Bioline 3.0 as the HIV test kits; Kaleebu et al., BMC Infect Dis 2018 (doi 10.1186/s12879-018-3001-4)
 *   recommends Determine, Stat-Pak and SD Bioline as the tie-breaker. The lab lead confirms the kits in use.
 * - Monthly report: HMIS 105 section 6 has three data elements per tracer item, stock on hand, quantity consumed
 *   and days out of stock; facilities are classed stocked out, understocked, appropriately stocked or overstocked
 *   by months of stock (MoH DPNM, Facility tracer medicines stock status summary report, September 2021). The
 *   malaria RDT days-out-of-stock element is 105-SS11b (UNIPH bulletin, 2023). Min 2 and max 4 months are the
 *   EMHS Manual 2023, table 9.
 * - Hazards: Merck 109204 Giemsa's solution SDS; Merck 109215 Ziehl-Neelsen carbol fuchsin SDS (v13.12, 2013);
 *   Cepheid Xpert MTB/RIF Sample Reagent SDS 301-8379 rev D. Store flammables and corrosives apart: EMHS 10.2.5.
 * Unit prices, the credit line, tests run and every lot and count are invented for the demo and say so.
 */
import type { BinRow, LabState, Lot, Spec, StockItem } from "./lab-data";

import { stockOf, test } from "./lab-data";

/* ─── State ───────────────────────────────────────────────────────────────────────────────────────── */

/** A lot a released result was made with: a reagent lot from the stock, or a control lot from the QC plan. */
export interface TraceLot {
  lot: string;
  /** The stock item, when the lot is on the stock. */
  item?: string;
  kind: "reagent" | "control";
}
/** Last month's tests against the kits issued for them (invented counts). */
export interface Usage {
  month: string;
  /** Patient tests reported (HMIS 105 counts). */
  tests: number;
  repeats: number;
  qc: number;
  /** Recorded waste, in tests: invalid devices, spills, expired opened kits. */
  waste: number;
}
export interface StockX {
  /** Released result (specimen id) → the lots in use at release. */
  trace: Record<string, TraceLot[]>;
  /** Lot id → its recall: why, and the nonconformity that holds the look-back of its results. */
  recalls: Record<string, { at: string; by: string; why: string; ref?: string; nc: string }>;
  /** Lot id → when it was opened (days before today). */
  opened: Record<string, { ago: number; at: string; by: string }>;
  /** Item id → in-use stability once opened, as typed from the kit insert. Never seeded. */
  inUse: Record<string, { days: number; insert: string; by: string; at: string }>;
  /** Warn this many days before an opened lot's effective expiry: the lab's own setting. */
  warnDays: number;
  /** UGX per stock unit. Invented for the demo: not NMS prices. */
  prices: Record<string, number>;
  /** The NMS credit line for the financial year. Invented for the demo. */
  credit: { fy: string; line: number; spentBefore: number };
  usage: Record<string, Usage>;
  /** Unexplained loss above this share of tests available is flagged: the lab's own setting. */
  tolerance: number;
  /** Item id → the explanation recorded for last month's gap. */
  explained: Record<string, { why: string; by: string; at: string }>;
  /** Item id → days out of stock this month, for the monthly report. */
  monthOut: Record<string, number>;
}

export type StockXAsk =
  | { kind: "sx_trace"; lot: string }
  | { kind: "sx_open"; lot: string }
  | { kind: "sx_inuse"; item: string }
  | { kind: "sx_recon"; item: string };

/* ─── Storage and hazard per item ─────────────────────────────────────────────────────────────────── */

export interface Hazard {
  word: string;
  /** GHS hazard statements, as printed on the SDS read. */
  ghs?: string;
  source?: string;
  /** Kept apart from other stock (EMHS 10.2.5). */
  apart?: boolean;
}
export const HAZARD: Record<string, Hazard> = {
  su5: {
    word: "Highly flammable, toxic",
    ghs: "H225, H301 + H311 + H331, H370",
    source: "Merck 109204 SDS",
    apart: true,
  },
  su19: {
    word: "Flammable, corrosive, suspected mutagen",
    ghs: "H226, H314, H341",
    source: "Merck 109215 SDS, 2013",
    apart: true,
  },
  su14: {
    word: "Sample reagent: flammable, corrosive",
    ghs: "H226, H314",
    source: "Cepheid SDS 301-8379 rev D",
    apart: true,
  },
  su16: { word: "Sharps once used: sharps container" },
};
export const NOT_CHECKED = "Not checked: read the maker's SDS";

/* ─── Opened-reagent expiry ───────────────────────────────────────────────────────────────────────── */

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
/** The desk's today: Friday 11 December 2026. */
const TODAY = Date.UTC(2026, 11, 11);
const DAY = 86_400_000;
/** "June 2027" → days from today to the last day of that month (a lot is good to the end of its month). */
export function daysToExpiry(expires: string): number | null {
  const m = /([A-Z][a-z]+) (\d{4})/.exec(expires);
  if (!m) return null;
  const mi = MONTHS.indexOf(m[1]!);
  if (mi < 0) return null;
  return Math.round((Date.UTC(Number(m[2]), mi + 1, 0) - TODAY) / DAY);
}
/** Days from today as a date: "Thursday 24 December 2026". */
export function dayWord(days: number) {
  const d = new Date(TODAY + days * DAY);
  const wd = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${wd[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export interface OpenLevel {
  ago: number;
  at: string;
  by: string;
  /** Entered in-use stability, in days; undefined when not entered. */
  stab?: number;
  /** Days left by the in-use stability; null when it is not entered. */
  openLeft: number | null;
  /** Days left by the printed expiry. */
  expLeft: number | null;
  /** The earlier of the two. */
  left: number | null;
  /** Which date governs. */
  by2: "opening" | "expiry" | null;
  warn: boolean;
  past: boolean;
}
/** An opened lot's effective expiry: the earlier of the printed expiry and opening + in-use stability. */
export function openOf(s: LabState, lot: Lot): OpenLevel | null {
  const o = s.stockx.opened[lot.id];
  if (!o) return null;
  const stab = s.stockx.inUse[lot.item]?.days;
  const expLeft = daysToExpiry(lot.expires);
  const openLeft = stab !== undefined ? stab - o.ago : null;
  const both = [openLeft, expLeft].filter((x): x is number => x !== null);
  const left = both.length ? Math.min(...both) : null;
  const by2 = left === null ? null : openLeft !== null && left === openLeft ? "opening" : "expiry";
  return {
    ago: o.ago,
    at: o.at,
    by: o.by,
    stab,
    openLeft,
    expLeft,
    left,
    by2,
    warn: left !== null && left >= 0 && left <= s.stockx.warnDays,
    past: left !== null && left < 0,
  };
}
/** The worst opened lot of an item, for the table: past first, then the soonest within the warning. */
export function openWarnOf(s: LabState, it: StockItem) {
  const open = s.lots
    .filter((l) => l.item === it.id && l.state !== "finished" && s.stockx.opened[l.id])
    .map((l) => ({ l, o: openOf(s, l)! }));
  const past = open.find((x) => x.o.past);
  if (past) return past;
  return open.filter((x) => x.o.warn).sort((a, b) => a.o.left! - b.o.left!)[0];
}

/* ─── Traceability ────────────────────────────────────────────────────────────────────────────────── */

/** The lots a test is run with now: each reagent item's lot in use (or its soonest usable), and the QC lots. */
export function lotsInUse(s: Pick<LabState, "items" | "lots" | "plans">, testId: string) {
  const out: TraceLot[] = [];
  for (const it of s.items.filter((i) => i.for.includes(testId) && i.kind !== "consumable")) {
    if (it.kind === "control") continue;
    const mine = s.lots.filter((l) => l.item === it.id);
    const lot =
      mine.find((l) => l.state === "in_use") ??
      [...mine]
        .filter((l) => l.state === "accepted" && l.qty > 0)
        .sort((a, b) => a.months - b.months)[0];
    if (lot) out.push({ lot: lot.lot, item: it.id, kind: "reagent" });
  }
  for (const p of s.plans.filter((x) => x.test === testId))
    for (const lv of p.levels) {
      if (out.some((x) => x.lot === lv.lot)) continue;
      const onStock = s.lots.find((l) => l.lot === lv.lot);
      out.push({ lot: lv.lot, item: onStock?.item, kind: "control" });
    }
  return out;
}
/** What a released result was made with: its snapshot, or none recorded. */
export const traceOf = (s: LabState, spec: string) => s.stockx.trace[spec] ?? [];
/** Release: snapshot the lots in use onto the result. */
export function snapLots(d: LabState, sp: Spec) {
  d.stockx.trace[sp.id] = lotsInUse(d, sp.test);
}
/** The released results a lot was used for. */
export function resultsOf(s: LabState, lot: Lot) {
  return s.specs.filter(
    (sp) =>
      sp.stage === "released" &&
      traceOf(s, sp.id).some((t) => t.lot === lot.lot && (!t.item || t.item === lot.item)),
  );
}
/** The look-back entry holding a result for review after a recall, if not yet decided. */
export function reviewOf(s: LabState, spec: string) {
  for (const r of Object.values(s.stockx.recalls)) {
    const nc = s.ncs.find((n) => n.id === r.nc);
    const l = nc?.lookback?.find((x) => x.spec === spec);
    if (nc && l) return { nc, l, recall: r, open: !l.decision };
  }
  return null;
}

/* ─── Tests against kits ──────────────────────────────────────────────────────────────────────────── */

/** Last month: tests the issued kits give, against tests, repeats, QC and recorded waste. */
export function reconOf(s: LabState, it: StockItem) {
  const u = s.stockx.usage[it.id];
  if (!u || !it.testsPer) return null;
  const kits = it.issued.at(-2) ?? 0;
  const available = kits * it.testsPer;
  const accounted = u.tests + u.repeats + u.qc + u.waste;
  const gap = available - accounted;
  const share = available ? gap / available : 0;
  const flagged = gap > 0 && share * 100 > s.stockx.tolerance;
  return { u, kits, available, accounted, gap, share, flagged };
}

/* ─── Cost and credit ─────────────────────────────────────────────────────────────────────────────── */

export const ugx = (n: number) => `UGX ${Math.round(n).toLocaleString("en-GB")}`;
export function costOf(s: LabState, it: StockItem) {
  const price = s.stockx.prices[it.id];
  if (price === undefined) return null;
  const amc = stockOf(s, it).amc;
  return {
    price,
    perTest: it.testsPer ? price / it.testsPer : null,
    perMonth: amc * price,
  };
}
/** NMS credit used: spent earlier in the year plus every NMS request this cycle, at the demo prices. */
export function creditOf(s: LabState) {
  const c = s.stockx.credit;
  const value = (lines: { item: string; qty: number }[]) =>
    lines.reduce((n, l) => n + (s.stockx.prices[l.item] ?? 0) * l.qty, 0);
  const requests = s.orders.filter((o) => o.supplier === "nms");
  const thisCycle = requests.reduce((n, o) => n + value(o.lines), 0);
  const used = c.spentBefore + thisCycle;
  return { ...c, thisCycle, used, left: c.line - used, value };
}

/* ─── The monthly report ──────────────────────────────────────────────────────────────────────────── */

export type ReportStatus = "out" | "under" | "ok" | "over" | "none";
export const REPORT_WORD: Record<ReportStatus, string> = {
  out: "Stocked out",
  under: "Understocked",
  ok: "Appropriately stocked",
  over: "Overstocked",
  none: "No consumption",
};
export function reportRow(s: LabState, it: StockItem) {
  const lv = stockOf(s, it);
  const status: ReportStatus = !lv.amc
    ? "none"
    : lv.onHand === 0
      ? "out"
      : lv.onHand < lv.minQ
        ? "under"
        : lv.onHand > lv.maxQ
          ? "over"
          : "ok";
  return {
    soh: lv.onHand,
    consumed: it.issued.at(-1) ?? 0,
    daysOut: s.stockx.monthOut[it.id] ?? 0,
    months: lv.months,
    status,
  };
}

/* ─── Seed: Uganda regional referral hospital items (names and pack sizes from the MoH stock status report) ─ */

type Row = [string, BinRow["kind"], number, string?, string?, string?];
function card(end: number, rows: Row[]): BinRow[] {
  let bal = end;
  const out: BinRow[] = [];
  for (const [at, kind, qty, lot, ref, by] of [...rows].reverse()) {
    out.push({ at, kind, qty, lot, ref, balance: bal, by: by ?? "Not recorded" });
    bal -= qty;
  }
  return out;
}
const DO = "Denis Opio";
const SN = "Sarah Nabirye";
const EK = "Esther Kyomuhendo";
const NMS1 = "NMS DN 88213";
const NMS2 = "NMS DN 90117";
type ItemIn = Omit<StockItem, "reorder" | "useWeek" | "daysOut" | "bin"> & {
  daysOut?: number;
  bin: BinRow[];
};
const item = (x: ItemIn): StockItem => ({ reorder: 0, useWeek: 0, daysOut: 0, ...x });
const counted = { at: "Friday 4 December", by: DO };

export const UG_ITEMS: StockItem[] = [
  item({
    id: "su1",
    name: "Determine HIV-1/2, 100 tests",
    kind: "reagent",
    unit: "kit",
    for: ["hiv"],
    testsPer: 100,
    store: "cool",
    issued: [4, 5, 4, 5, 5, 3],
    lastCount: counted,
    bin: card(9, [
      ["Monday 2 November", "received", 10, "DT-6H0412", NMS1, DO],
      ["Monday 9 November", "issued", -3, "DT-6H0412", "Voucher 017-0332", SN],
      ["Monday 23 November", "issued", -2, "DT-6H0412", "Voucher 017-0346", SN],
      ["Monday 7 December", "issued", -3, "DT-6H0412", "Voucher 017-0355", SN],
      ["Tuesday 8 December", "received", 7, "DT-6J1180", NMS2, DO],
    ]),
  }),
  item({
    id: "su2",
    name: "HIV 1/2 Stat-Pak, 30 tests",
    kind: "reagent",
    unit: "kit",
    for: ["hiv"],
    testsPer: 30,
    store: "cool",
    issued: [2, 2, 3, 2, 3, 1],
    lastCount: counted,
    bin: card(3, [
      ["Monday 2 November", "received", 6, "SP-25091", NMS1, DO],
      ["Monday 9 November", "issued", -2, "SP-25091", "Voucher 017-0332", SN],
      ["Monday 23 November", "issued", -1, "SP-25091", "Voucher 017-0346", SN],
    ]),
  }),
  item({
    id: "su3",
    name: "SD Bioline HIV 1/2 3.0, 25 tests",
    kind: "reagent",
    unit: "kit",
    for: ["hiv"],
    testsPer: 25,
    store: "cool",
    issued: [1, 0, 1, 1, 1, 0],
    daysOut: 0,
    lastCount: counted,
    bin: card(1, [
      ["Monday 5 October", "received", 3, "SB-03R227", "NMS DN 86540", DO],
      ["Monday 2 November", "issued", -1, "SB-03R227", "Voucher 017-0329", SN],
    ]),
  }),
  item({
    id: "su4",
    name: "Malaria antigen rapid test (mRDT), 25 tests",
    kind: "reagent",
    unit: "kit",
    for: ["mrdt"],
    testsPer: 25,
    store: "cool",
    issued: [38, 41, 44, 52, 56, 21],
    lastCount: counted,
    bin: card(96, [
      ["Monday 2 November", "received", 120, "MR-24K0918", NMS1, DO],
      ["Monday 9 November", "issued", -28, "MR-24K0918", "Voucher 017-0332", SN],
      ["Monday 23 November", "issued", -28, "MR-24K0918", "Voucher 017-0346", SN],
      ["Monday 7 December", "issued", -21, "MR-24K0918", "Voucher 017-0355", SN],
    ]),
  }),
  item({
    id: "su5",
    name: "Giemsa stain solution, 500 mL",
    kind: "reagent",
    unit: "bottle",
    for: ["bs"],
    store: "cool",
    issued: [2, 2, 3, 2, 3, 1],
    lastCount: counted,
    bin: card(5, [
      ["Monday 2 November", "received", 8, "GS-1544", NMS1, DO],
      ["Monday 9 November", "issued", -2, "GS-1544", "Voucher 017-0332", SN],
      ["Monday 30 November", "issued", -1, "GS-1544", "Voucher 017-0349", SN],
    ]),
  }),
  item({
    id: "su6",
    name: "Field stain A, 1 L",
    kind: "reagent",
    unit: "bottle",
    for: ["bs"],
    store: "cool",
    issued: [1, 1, 1, 1, 1, 0],
    bin: card(2, [["Monday 5 October", "received", 4, "FA-0721", "JMS DN 3318", DO]]),
  }),
  item({
    id: "su7",
    name: "Field stain B, 1 L",
    kind: "reagent",
    unit: "bottle",
    for: ["bs"],
    store: "cool",
    issued: [1, 1, 1, 1, 1, 0],
    bin: card(2, [["Monday 5 October", "received", 4, "FB-0722", "JMS DN 3318", DO]]),
  }),
  item({
    id: "su8",
    name: "Haematology analyser diluent, 20 L",
    kind: "reagent",
    unit: "cube",
    for: ["cbc"],
    testsPer: 400,
    store: "cool",
    issued: [3, 3, 3, 4, 3, 2],
    lastCount: counted,
    bin: card(4, [
      ["Monday 2 November", "received", 8, "DL-2611", NMS1, DO],
      ["Monday 16 November", "issued", -2, "DL-2611", "Voucher 017-0338", SN],
      ["Monday 7 December", "issued", -2, "DL-2611", "Voucher 017-0355", SN],
    ]),
  }),
  item({
    id: "su9",
    name: "Haematology analyser lyse, 500 mL",
    kind: "reagent",
    unit: "bottle",
    for: ["cbc"],
    testsPer: 500,
    store: "cool",
    issued: [2, 3, 2, 3, 3, 1],
    lastCount: counted,
    bin: card(3, [
      ["Monday 2 November", "received", 6, "LY-0388", NMS1, DO],
      ["Monday 16 November", "issued", -3, "LY-0388", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su10",
    name: "Creatinine reagent (Jaffe)",
    kind: "reagent",
    unit: "kit",
    for: ["rft"],
    testsPer: 250,
    store: "cold",
    issued: [1, 1, 2, 1, 2, 1],
    lastCount: counted,
    bin: card(3, [
      ["Monday 2 November", "received", 4, "CR-7102", NMS1, DO],
      ["Monday 16 November", "issued", -1, "CR-7102", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su11",
    name: "Urea reagent",
    kind: "reagent",
    unit: "kit",
    for: ["rft"],
    testsPer: 250,
    store: "cold",
    issued: [1, 1, 1, 1, 2, 1],
    lastCount: counted,
    bin: card(2, [
      ["Monday 2 November", "received", 3, "UR-4410", NMS1, DO],
      ["Monday 16 November", "issued", -1, "UR-4410", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su12",
    name: "ALT reagent",
    kind: "reagent",
    unit: "kit",
    for: ["lft"],
    testsPer: 200,
    store: "cold",
    issued: [1, 1, 1, 1, 1, 0],
    bin: card(2, [["Monday 2 November", "received", 3, "AL-0915", NMS1, DO]]),
  }),
  item({
    id: "su13",
    name: "Glucose reagent (GOD-PAP)",
    kind: "reagent",
    unit: "kit",
    for: ["rbg", "fbg"],
    testsPer: 500,
    store: "cold",
    issued: [1, 1, 1, 2, 1, 1],
    lastCount: counted,
    bin: card(2, [["Monday 2 November", "received", 4, "GL-3307", NMS1, DO]]),
  }),
  item({
    id: "su14",
    name: "Xpert MTB/RIF Ultra cartridges, 50 tests",
    kind: "reagent",
    unit: "kit",
    for: [],
    testsPer: 50,
    store: "cool",
    issued: [2, 2, 2, 3, 3, 1],
    daysOut: 4,
    lastCount: counted,
    bin: card(1, [
      ["Monday 2 November", "received", 4, "XU-1001845", NMS1, DO],
      ["Monday 9 November", "issued", -2, "XU-1001845", "Voucher 017-0332", SN],
      ["Monday 30 November", "issued", -1, "XU-1001845", "Voucher 017-0349", SN],
    ]),
  }),
  item({
    id: "su15",
    name: "Blood collection tube, K2 EDTA, 4 mL, 100 pcs",
    kind: "consumable",
    unit: "pack",
    for: [],
    store: "cool",
    issued: [14, 15, 15, 16, 17, 7],
    lastCount: counted,
    bin: card(31, [
      ["Monday 2 November", "received", 40, "ED-22018", NMS1, DO],
      ["Monday 16 November", "issued", -16, "ED-22018", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su16",
    name: "Vacutainer needle 21G, 100 pcs",
    kind: "consumable",
    unit: "box",
    for: [],
    store: "cool",
    issued: [9, 10, 9, 11, 12, 5],
    daysOut: 3,
    lastCount: counted,
    bin: card(6, [
      ["Monday 2 November", "received", 20, "VN-8812", NMS1, DO],
      ["Monday 16 November", "issued", -12, "VN-8812", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su17",
    name: "Hepatitis B antigen screening kit, 50 tests",
    kind: "reagent",
    unit: "kit",
    for: ["hbsag"],
    testsPer: 50,
    store: "cool",
    issued: [3, 3, 4, 3, 4, 2],
    lastCount: counted,
    bin: card(14, [
      ["Monday 2 November", "received", 20, "HB-2290", NMS1, DO],
      ["Monday 16 November", "issued", -4, "HB-2290", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su18",
    name: "Syphilis testing device, 30 tests",
    kind: "reagent",
    unit: "kit",
    for: ["syph"],
    testsPer: 30,
    store: "cool",
    issued: [4, 4, 5, 4, 5, 2],
    lastCount: counted,
    bin: card(16, [
      ["Monday 2 November", "received", 24, "SY-0661", NMS1, DO],
      ["Monday 16 November", "issued", -5, "SY-0661", "Voucher 017-0338", SN],
    ]),
  }),
  item({
    id: "su19",
    name: "Strong carbol fuchsin (ZN), 1 L",
    kind: "reagent",
    unit: "bottle",
    for: [],
    store: "cool",
    issued: [1, 0, 1, 1, 0, 1],
    bin: card(3, [["Monday 5 October", "received", 4, "ZN-0118", "NMS DN 86540", DO]]),
  }),
  item({
    id: "su20",
    name: "CrAg LFA kit, 50 tests",
    kind: "reagent",
    unit: "kit",
    for: [],
    testsPer: 50,
    store: "cool",
    issued: [1, 0, 1, 0, 1, 0],
    bin: card(2, [["Monday 5 October", "received", 3, "CG-40021", "NMS DN 86540", DO]]),
  }),
  item({
    id: "su21",
    name: "Microscope slides, frosted, 76 × 26 mm",
    kind: "consumable",
    unit: "box of 72",
    for: [],
    store: "cool",
    issued: [10, 11, 11, 12, 13, 6],
    bin: card(22, [["Monday 2 November", "received", 40, "MS-5530", NMS1, DO]]),
  }),
];

type LotIn = [string, string, string, string, number, number, Lot["state"], string?];
const lot = ([id, it, no, expires, months, qty, state, firstUse]: LotIn): Lot => ({
  id,
  item: it,
  lot: no,
  expires,
  months,
  qty,
  state,
  from: `National Medical Stores · ${NMS1}`,
  receivedAt: "Monday 2 November",
  receivedBy: DO,
  firstUse,
});
export const UG_LOTS: Lot[] = [
  lot(["lu1", "su1", "DT-6H0412", "August 2027", 8, 2, "in_use", "Monday 9 November"]),
  {
    ...lot(["lu2", "su1", "DT-6J1180", "November 2027", 11, 7, "accepted"]),
    from: `National Medical Stores · ${NMS2}`,
    receivedAt: "Tuesday 8 December",
  },
  lot(["lu3", "su2", "SP-25091", "February 2027", 2, 3, "in_use", "Monday 9 November"]),
  {
    ...lot(["lu4", "su3", "SB-03R227", "May 2027", 5, 1, "in_use", "Monday 2 November"]),
    from: "National Medical Stores · NMS DN 86540",
    receivedAt: "Monday 5 October",
  },
  lot(["lu5", "su4", "MR-24K0918", "September 2027", 9, 96, "in_use", "Monday 9 November"]),
  lot(["lu6", "su5", "GS-1544", "March 2028", 15, 5, "in_use", "Monday 9 November"]),
  {
    ...lot(["lu7", "su6", "FA-0721", "June 2027", 6, 2, "in_use", "Monday 5 October"]),
    from: "Joint Medical Store · JMS DN 3318",
    receivedAt: "Monday 5 October",
  },
  {
    ...lot(["lu8", "su7", "FB-0722", "June 2027", 6, 2, "in_use", "Monday 5 October"]),
    from: "Joint Medical Store · JMS DN 3318",
    receivedAt: "Monday 5 October",
  },
  lot(["lu9", "su8", "DL-2611", "October 2027", 10, 4, "in_use", "Monday 16 November"]),
  lot(["lu10", "su9", "LY-0388", "July 2027", 7, 3, "in_use", "Monday 16 November"]),
  lot(["lu11", "su10", "CR-7102", "April 2027", 4, 3, "in_use", "Monday 16 November"]),
  lot(["lu12", "su11", "UR-4410", "March 2027", 3, 2, "in_use", "Monday 16 November"]),
  lot(["lu13", "su12", "AL-0915", "May 2027", 5, 2, "in_use", "Monday 2 November"]),
  lot(["lu14", "su13", "GL-3307", "June 2027", 6, 2, "in_use", "Monday 2 November"]),
  lot(["lu15", "su14", "XU-1001845", "April 2027", 4, 1, "in_use", "Monday 9 November"]),
  lot(["lu16", "su15", "ED-22018", "October 2028", 22, 31, "in_use", "Monday 16 November"]),
  lot(["lu17", "su16", "VN-8812", "August 2030", 44, 6, "in_use", "Monday 16 November"]),
  lot(["lu18", "su17", "HB-2290", "July 2027", 7, 14, "in_use", "Monday 16 November"]),
  lot(["lu19", "su18", "SY-0661", "June 2027", 6, 16, "in_use", "Monday 16 November"]),
  {
    ...lot(["lu20", "su19", "ZN-0118", "January 2028", 13, 3, "in_use", "Monday 5 October"]),
    from: "National Medical Stores · NMS DN 86540",
    receivedAt: "Monday 5 October",
  },
  {
    ...lot(["lu21", "su20", "CG-40021", "February 2027", 2, 2, "in_use", "Monday 5 October"]),
    from: "National Medical Stores · NMS DN 86540",
    receivedAt: "Monday 5 October",
  },
  lot(["lu22", "su21", "MS-5530", "December 2030", 48, 22, "in_use", "Monday 2 November"]),
];

/** The stock's second part at the sample start. Prices, credit, counts and opening dates are invented. */
export function stockXSeed(): StockX {
  return {
    trace: {},
    recalls: {},
    opened: {
      lt1: { ago: 23, at: "Wednesday 18 November", by: SN },
      lt4: { ago: 39, at: "Monday 2 November", by: SN },
      lt6: { ago: 9, at: "Wednesday 2 December", by: DO },
      lt13: { ago: 39, at: "Monday 2 November", by: EK },
      lu6: { ago: 32, at: "Monday 9 November", by: SN },
      lu7: { ago: 30, at: "Wednesday 11 November", by: SN },
      lu8: { ago: 30, at: "Wednesday 11 November", by: SN },
      lu9: { ago: 4, at: "Monday 7 December", by: SN },
      lu11: { ago: 25, at: "Monday 16 November", by: SN },
      lu12: { ago: 25, at: "Monday 16 November", by: SN },
    },
    inUse: {},
    warnDays: 7,
    prices: {
      st1: 182_000,
      st2: 96_000,
      st3: 154_000,
      st4: 310_000,
      st5: 265_000,
      st6: 420_000,
      st7: 38_000,
      st8: 21_000,
      st9: 64_000,
      st10: 27_000,
      su1: 168_000,
      su2: 72_000,
      su3: 81_000,
      su4: 41_000,
      su5: 58_000,
      su6: 46_000,
      su7: 46_000,
      su8: 215_000,
      su9: 188_000,
      su10: 126_000,
      su11: 119_000,
      su12: 142_000,
      su13: 98_000,
      su14: 2_450_000,
      su15: 36_000,
      su16: 31_000,
      su17: 94_000,
      su18: 63_000,
      su19: 52_000,
      su20: 310_000,
      su21: 18_000,
    },
    credit: { fy: "2026/27", line: 240_000_000, spentBefore: 131_400_000 },
    usage: {
      st1: { month: "November 2026", tests: 241, repeats: 8, qc: 44, waste: 3 },
      su1: { month: "November 2026", tests: 452, repeats: 6, qc: 4, waste: 18 },
      su2: { month: "November 2026", tests: 51, repeats: 2, qc: 4, waste: 3 },
      su4: { month: "November 2026", tests: 1331, repeats: 22, qc: 0, waste: 31 },
      su8: { month: "November 2026", tests: 1088, repeats: 31, qc: 66, waste: 0 },
      su10: { month: "November 2026", tests: 402, repeats: 12, qc: 44, waste: 9 },
      su17: { month: "November 2026", tests: 182, repeats: 3, qc: 4, waste: 6 },
      su18: { month: "November 2026", tests: 138, repeats: 2, qc: 4, waste: 4 },
    },
    tolerance: 5,
    explained: {},
    monthOut: { st6: 6, su14: 4, su16: 3 },
  };
}

/** The sample's released results carry the lots in use when they were released. */
export function withStockX(s: Omit<LabState, "stockx">): LabState {
  const out = { ...s, stockx: stockXSeed() } as LabState;
  for (const sp of out.specs)
    if (sp.stage === "released") out.stockx.trace[sp.id] = lotsInUse(out, sp.test);
  return out;
}

/** "Haematology" or "HIV" etc. for a test id, used in trace lists. */
export const testName = (id: string) => test(id).name;
