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
  /** The signer's role and organisation, how they signed, and what was checked at this hand-over. */
  role?: string;
  org?: string;
  how?: SignHow;
  /** The number read off the box label, and the seal. */
  box?: string;
  seal?: SealState;
  /** This specimen at this hand-over: present, or damaged or leaking. */
  check?: ItemCheck;
  /** Cold chain: the cool box, and a logger or thermometer reading (°C) at this hand-over. */
  cool?: CoolBox;
  logger?: number;
  /** The partner's own reference for this specimen. */
  ref?: string;
  /** Anything in the box that was not on the manifest. */
  extra?: string;
}

/** What was found for one specimen at a hand-over. */
export type ItemCheck = "present" | "missing" | "damaged";
export const ITEM_CHECK_WORD: Record<ItemCheck, string> = {
  present: "Present",
  missing: "Missing",
  damaged: "Damaged or leaking",
};
export type SealState = "intact" | "broken";
export const SEAL_WORD: Record<SealState, string> = {
  intact: "Seal intact",
  broken: "Seal broken or tampered",
};
export type CoolBox = "cold" | "warm" | "none";
export const COOL_WORD: Record<CoolBox, string> = {
  cold: "Cool, ice packs firm",
  warm: "Ice packs soft or box warm",
  none: "No cool box",
};
export type SignHow = "paper" | "screen" | "tracking" | "portal" | "phone";
export const SIGN_HOW_WORD: Record<SignHow, string> = {
  paper: "Signed the printed manifest",
  screen: "Signed on this screen",
  tracking: "Hub sample tracking",
  portal: "Partner's portal",
  phone: "By phone, signature to follow",
};
/** How a hand-over can be signed, by step. */
export const SIGN_HOW_AT: Record<Exclude<CustodyStep, "packed">, SignHow[]> = {
  courier: ["paper", "screen"],
  hub: ["paper", "tracking", "phone"],
  received: ["paper", "portal", "tracking", "phone"],
};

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
  /** The hand-over at which it was found missing or damaged, and who at the partner told us (a refusal). */
  found?: CustodyStep;
  told?: string;
}
/** A problem in words: where it was found as well as what it is. */
export const problemWord = (p: SoProblem) =>
  p.kind === "lost"
    ? "Missing in transit"
    : p.found === "hub"
      ? "Damaged, found at the hub"
      : "Refused by the partner";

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
export const breached = (c: { kind: string }) =>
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
      : problemWord(x.problem)
    : x.recollectOf && x.stage === "to_refer"
      ? "A new sample is needed"
      : x.stage === "back"
        ? "Back, being entered"
        : x.stage === "out"
          ? x.overdue
            ? `Overdue, expected ${x.due}`
            : `Expected ${x.due}`
          : `Not sent yet, expected ${x.due}`;

/* ─── Time in transit so far ──────────────────────────────────────────────────────────────────────── */

/** Cold chain by the test's rule: yes when a 2–8 °C hold is set, no when the rule has none, unset without a rule. */
export function coldChain(testId: string): "yes" | "no" | "unset" {
  const r = STABILITY[testId];
  if (!r) return "unset";
  return r.holds.some((h) => h.upTo <= 8) ? "yes" : "no";
}

/** Within the limit only if kept no warmer than `upTo` °C: no reading says whether it was. */
export type SoFar =
  | TransitCheck
  | { kind: "if_cool"; upTo: number; allowed: number }
  | { kind: "any_temp"; upTo: number; allowed: number };

/**
 * A specimen `hours` into transit against its rule. With a reading (this step's, or the trip's so far) the rule
 * engine decides; without one, it is within at any allowed temperature, within only if kept cool, or past every
 * hold.
 */
export function soFarCheck(so: SendOut, hours: number, reading?: number | null): SoFar {
  const rule = STABILITY[so.test];
  if (!rule) return { kind: "unset", why: UNSET_WHY[so.test] ?? "No rule set" };
  const t = so.transit;
  if (t || (reading !== undefined && reading !== null)) {
    const lo = Math.min(...[t?.min, reading].filter((v): v is number => typeof v === "number"));
    const hi = Math.max(...[t?.max, reading].filter((v): v is number => typeof v === "number"));
    return transitCheck({
      ...so,
      transit: { hours: Math.max(hours, t?.hours ?? 0), min: lo, max: hi, how: "So far" },
    });
  }
  const warmest = rule.holds.reduce((a, h) => (h.upTo > a.upTo ? h : a));
  if (hours <= warmest.hours)
    return { kind: "any_temp", upTo: warmest.upTo, allowed: warmest.hours };
  const cool = rule.holds.filter((h) => hours <= h.hours);
  if (cool.length) {
    const best = cool.reduce((a, h) => (h.upTo > a.upTo ? h : a));
    return { kind: "if_cool", upTo: best.upTo, allowed: best.hours };
  }
  return { kind: "long", allowed: Math.max(...rule.holds.map((h) => h.hours)) };
}
export const soFarWord = (c: SoFar) =>
  c.kind === "if_cool"
    ? `Within ${hoursWord(c.allowed)} only if kept at ${c.upTo} °C or cooler`
    : c.kind === "any_temp"
      ? `Within ${hoursWord(c.allowed)} at up to ${c.upTo} °C`
      : checkWord(c);

/** A sentence lower-cased at its first letter only, so units such as °C keep their capitals. */
export const lc = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

/** Hours as words: "51 h", or "3 days 4 h" from two days on. */
export function spanWord(h: number) {
  const r = Math.round(h);
  if (r < 48) return `${r} h`;
  const d = Math.floor(r / 24);
  return r % 24 ? `${d} days ${r % 24} h` : `${d} days`;
}

export const SO_SOURCES = [WHO_VL, COBAS_DBS, XPERT];
