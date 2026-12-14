/**
 * Send-outs: chain of custody, transit stability, partner monitoring and fees. Pure data and rules, no React.
 *
 * Stability (time and temperature in transit) comes only from published documents read for this desk; each rule
 * names its source and is a sample, not CSO-signed. Where no document was read, the rule is left unset and the
 * desk says so. Fees, turnaround targets, partner history and invoices are invented for the demo and labelled.
 */
import type { LabState, Partner, SendOut } from "./lab-data";

/* ─── Chain of custody ────────────────────────────────────────────────────────────────────────────── */

/** Each hand-over is signed by the person who takes the box. */
export type CustodyStep = "packed" | "courier" | "hub" | "received";
export const CUSTODY_WORD: Record<CustodyStep, string> = {
  packed: "Packed and sealed",
  courier: "Signed for by the courier",
  hub: "Signed in at the hub",
  received: "Received at the partner",
};
export interface Custody {
  step: CustodyStep;
  at: string;
  /** Who recorded it on the desk. */
  by: string;
  /** Who signed for the box at this hand-over. */
  signed: string;
  note?: string;
}

/** A reading of the box in transit: hours from collection to receipt, and the logger's lowest and highest. */
export interface Transit {
  hours: number;
  min: number;
  max: number;
  how: string;
}

export type ProblemKind = "lost" | "rejected";
export type ProblemOutcome = "found" | "recollect" | "cancelled";
export const OUTCOME_WORD: Record<ProblemOutcome, string> = {
  found: "Found",
  recollect: "Recollection asked for",
  cancelled: "Cancelled, requester told",
};
/** A send-out that went missing in transit or that the partner refused. */
export interface SoProblem {
  kind: ProblemKind;
  at: string;
  by: string;
  reason: string;
  /** Investigation steps, in order. */
  steps: { at: string; what: string; by: string }[];
  outcome?: ProblemOutcome;
  closed?: string;
  /** The referral raised for the recollected specimen. */
  recollect?: string;
}

export const LOST_STEP_WORD = {
  courier: "Asked the courier",
  hub: "Asked the hub",
  partner: "Asked the partner's reception",
  tracking: "Checked hub sample tracking",
  nc: "Opened a nonconformity",
} as const;
export const REJECT_WORD = {
  leaked: "Leaked or broken",
  form: "Request form missing or does not match",
  label: "Label missing or does not match",
  time: "Too long in transit",
  temp: "Temperature out of range",
  volume: "Not enough sample",
  other: "Another reason",
} as const;

/** How a result came back. Paper and the SMS printer are typed in and checked by a second person. */
export type BackVia = "paper" | "sms_printer" | "portal";
export const BACK_VIA_WORD: Record<BackVia, string> = {
  paper: "Paper report",
  sms_printer: "SMS printer slip",
  portal: "Partner's portal",
};

/* ─── Routes ──────────────────────────────────────────────────────────────────────────────────────── */

export type Route = "hub" | "direct";
export const ROUTE_WORD: Record<Route, string> = {
  hub: "Through the hub (sample transport network)",
  direct: "Direct to the partner",
};
/** The hub this hospital sends through. Invented name for the demo. */
export const HUB = "Lubiri hub laboratory (demo)";

/* ─── Who pays and what it costs (demo) ───────────────────────────────────────────────────────────── */

export type Payer = "programme" | "hospital" | "patient" | "insurer";
export const PAYER_WORD: Record<Payer, string> = {
  programme: "National programme",
  hospital: "Hospital",
  patient: "Patient",
  insurer: "Insurer",
};
/** Fee per test in UGX by partner and test. Invented for the demo; a real list comes from each agreement. */
export const FEES: Record<string, { fee: number; payer: Payer }> = {
  "pa:hbv": { fee: 0, payer: "programme" },
  "pa:vl": { fee: 0, payer: "programme" },
  "pa:eid": { fee: 0, payer: "programme" },
  "pb:hbv": { fee: 0, payer: "programme" },
  "pd:tbc": { fee: 0, payer: "programme" },
  "pd:xpert": { fee: 0, payer: "programme" },
  "pe:histo": { fee: 50000, payer: "patient" },
  "pc:pct": { fee: 85000, payer: "patient" },
  "pc:b12": { fee: 60000, payer: "patient" },
};
export const feeOf = (partner: string, testId: string) => FEES[`${partner}:${testId}`];
export const ugx = (n: number) => (n ? `UGX ${n.toLocaleString("en-GB")}` : "No fee");

export interface InvoiceLine {
  /** The partner's own reference, as on the invoice. */
  ref: string;
  spec: string;
  test: string;
  fee: number;
}
export interface SoInvoice {
  id: string;
  partner: string;
  month: string;
  ref: string;
  lines: InvoiceLine[];
  state: "open" | "queried" | "reconciled";
  note?: string;
  by?: string;
}

export type LineCheck =
  | { kind: "match"; line: InvoiceLine; so: SendOut }
  | { kind: "fee"; line: InvoiceLine; so: SendOut; ours: number }
  | { kind: "not_ours"; line: InvoiceLine }
  | { kind: "not_billed"; so: SendOut; ours: number };
export const CHECK_WORD: Record<LineCheck["kind"], string> = {
  match: "Matches",
  fee: "Fee differs",
  not_ours: "Not our referral",
  not_billed: "Ours, not on the invoice",
};

/** Our referrals to this partner sent in the invoice's month (by the month word in the sent date). */
export const referralsIn = (s: LabState, inv: SoInvoice) => {
  const word = inv.month.split(" ")[0]!;
  return s.sendouts.filter(
    (x) =>
      x.partner === inv.partner && !!x.sent && x.sent.includes(word) && x.payer !== "programme",
  );
};

/** Each invoice line against our referrals: by specimen number, then the fee in our list. */
export function reconcile(s: LabState, inv: SoInvoice): LineCheck[] {
  const ours = referralsIn(s, inv);
  const seen = new Set<string>();
  const out: LineCheck[] = inv.lines.map((line) => {
    const so = s.sendouts.find((x) => x.partner === inv.partner && x.spec === line.spec);
    if (!so) return { kind: "not_ours", line };
    seen.add(so.id);
    const fee = feeOf(so.partner, so.test)?.fee ?? 0;
    return fee === line.fee ? { kind: "match", line, so } : { kind: "fee", line, so, ours: fee };
  });
  for (const so of ours)
    if (!seen.has(so.id))
      out.push({ kind: "not_billed", so, ours: feeOf(so.partner, so.test)?.fee ?? 0 });
  return out;
}

/* ─── Partners: monitoring (demo figures) ─────────────────────────────────────────────────────────── */

export type PartnerKind = "national" | "private";
export const PARTNER_KIND_WORD: Record<PartnerKind, string> = {
  national: "National reference laboratory",
  private: "Private laboratory",
};
/** What the lab records about a partner. Targets and the last 90 days are demo values. */
export interface PartnerMon {
  kind: PartnerKind;
  route: Route;
  /** Agreed turnaround in days, by test (demo). */
  target: Record<string, number>;
  /** The last 90 days (demo): sent, back, back within target, rejected, median days. */
  last90: { sent: number; back: number; inTarget: number; rejected: number; median: number };
  eqa: { status: EqaStatus; note: string; by?: string; at?: string };
}
export type EqaStatus = "on_file" | "asked" | "not_on_file" | "lapsed";
export const EQA_WORD: Record<EqaStatus, string> = {
  on_file: "Certificate on file",
  asked: "Asked for",
  not_on_file: "Not on file",
  lapsed: "Lapsed",
};

export const inTargetPct = (p: Partner) =>
  p.mon && p.mon.last90.back ? Math.round((p.mon.last90.inTarget / p.mon.last90.back) * 100) : null;
export const rejectPct = (p: Partner) =>
  p.mon && p.mon.last90.sent
    ? Math.round((p.mon.last90.rejected / p.mon.last90.sent) * 1000) / 10
    : null;

/* ─── Transit stability ───────────────────────────────────────────────────────────────────────────── */

/** Kept no warmer than `upTo` °C, the sample holds for `hours`. */
export interface Hold {
  upTo: number;
  hours: number;
  words: string;
}
export interface Stability {
  sample: string;
  /** No colder than this (°C); null when the source states no lower limit. */
  floor: number | null;
  holds: Hold[];
  note?: string;
  source: string;
}

const WHO_VL =
  "WHO, Technical and operational considerations for implementing HIV viral load testing, interim technical update (July 2014), Box 3 and Table 2";
const COBAS_DBS =
  "Roche cobas HIV-1 (cobas 4800) instructions for use, qualitative test on dried blood spots, in WHO PQ public report PQDx 0710-118-00 v3.0 (November 2023)";
const XPERT = "Cepheid Xpert MTB/RIF Ultra instructions for use 301-5987 Rev M (CE-IVD), section 9";

/** Stability in transit by test. Sample, not CSO-signed. A test missing here has no rule set. */
export const STABILITY: Record<string, Stability> = {
  vl: {
    sample: "EDTA plasma, separated",
    floor: 2,
    holds: [
      { upTo: 30, hours: 24, words: "Room temperature: up to 24 h" },
      { upTo: 8, hours: 120, words: "2–8 °C: up to 5 days" },
    ],
    note: "Plasma separated within 6 h of collection",
    source: WHO_VL,
  },
  eid: {
    sample: "Dried blood spot, with desiccant",
    floor: 15,
    holds: [{ upTo: 30, hours: 24 * 90, words: "15–30 °C: up to 3 months" }],
    source: COBAS_DBS,
  },
  xpert: {
    sample: "Sputum, unprocessed",
    floor: null,
    holds: [
      { upTo: 35, hours: 72, words: "Up to 35 °C: up to 3 days" },
      { upTo: 8, hours: 72 + 168, words: "Then 2–8 °C: 7 more days" },
    ],
    note: "Kept at 2–8 °C whenever possible",
    source: XPERT,
  },
};
/** Why a referral test has no stability rule here. */
export const UNSET_WHY: Record<string, string> = {
  tbc: "No published transport limit read for this desk",
  histo: "No published transport limit read for this desk",
  hbv: "No published transport limit read for this desk",
  pct: "Demo partner: its handbook is not on file",
  b12: "Demo partner: its handbook is not on file",
};

export type TransitCheck =
  | { kind: "unset"; why: string }
  | { kind: "none" }
  | { kind: "ok"; allowed: number }
  | { kind: "warm"; limit: number }
  | { kind: "cold"; floor: number }
  | { kind: "long"; allowed: number };

/** The shipment against its rule: too warm, too cold, too long, within, or no rule or reading. */
export function transitCheck(so: SendOut): TransitCheck {
  const rule = STABILITY[so.test];
  if (!rule) return { kind: "unset", why: UNSET_WHY[so.test] ?? "No rule set" };
  const t = so.transit;
  if (!t) return { kind: "none" };
  if (rule.floor !== null && t.min < rule.floor) return { kind: "cold", floor: rule.floor };
  const fits = rule.holds.filter((h) => t.max <= h.upTo);
  if (!fits.length) return { kind: "warm", limit: Math.max(...rule.holds.map((h) => h.upTo)) };
  const allowed = Math.max(...fits.map((h) => h.hours));
  return t.hours > allowed ? { kind: "long", allowed } : { kind: "ok", allowed };
}
export const breached = (c: TransitCheck) =>
  c.kind === "warm" || c.kind === "cold" || c.kind === "long";
export const hoursWord = (h: number) => (h >= 48 && h % 24 === 0 ? `${h / 24} days` : `${h} h`);
export function checkWord(c: TransitCheck): string {
  switch (c.kind) {
    case "unset":
      return `No rule set: ${c.why.toLowerCase()}`;
    case "none":
      return "No transit reading yet";
    case "ok":
      return `Within the limit (${hoursWord(c.allowed)} at that temperature)`;
    case "warm":
      return `Warmer than ${c.limit} °C`;
    case "cold":
      return `Colder than ${c.floor} °C`;
    case "long":
      return `Longer than ${hoursWord(c.allowed)} at that temperature`;
  }
}

/* ─── Pending, for the clinician ──────────────────────────────────────────────────────────────────── */

/** Referred tests for a patient that have no result yet: what the clinician sees on the lab view. */
export const pendingFor = (s: LabState, pt: string) =>
  s.sendouts.filter(
    (x) =>
      x.pt === pt &&
      !x.result &&
      !x.filed &&
      x.problem?.outcome !== "cancelled" &&
      x.problem?.outcome !== "recollect",
  );
export const pendingWord = (x: SendOut) =>
  x.problem && !x.problem.outcome
    ? x.problem.kind === "lost"
      ? "Missing in transit, being traced"
      : "Refused by the partner"
    : x.recollectOf && x.stage === "to_refer"
      ? "A new sample is needed"
      : x.stage === "back"
        ? "Back, being entered"
        : x.stage === "out"
          ? x.overdue
            ? `Overdue, expected ${x.due}`
            : `Expected ${x.due}`
          : `Not sent yet, expected ${x.due}`;

export const SO_SOURCES = [WHO_VL, COBAS_DBS, XPERT];
