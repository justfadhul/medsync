/**
 * The blood transfusion laboratory's sample state: requests (group and save, crossmatch), their samples and
 * groups, the blood bank's units from vein to vein, and the haemovigilance register. Patients, people, unit numbers
 * and the regional blood bank are invented. Rules come from lab-transfusion-rules.ts (sample, not CSO-signed).
 */
import type {
  BloodGroup,
  Compat,
  Component,
  Imputability,
  ReactionKind,
  Reactions,
  Screen,
  Severity,
  XmMethod,
} from "./lab-transfusion-rules";

import { compat, interpret, LIMITS, RED, sameGroup } from "./lab-transfusion-rules";

/* ─── Patients (invented) ───────────────────────────────────────────────────────────────────────── */

export interface TxPt {
  name: string;
  no: string;
  years: number;
  sex: "Female" | "Male";
  /** Has, or has had, immune anti-D or another clinically significant antibody. */
  antibody?: string;
}
export const TX_PTS: Record<string, TxPt> = {
  x1: { name: "Harriet Nakato", no: "SH-0211", years: 26, sex: "Female" },
  x2: { name: "Joseph Kato", no: "SH-0212", years: 45, sex: "Male" },
  x3: { name: "Precious Atim", no: "SH-0213", years: 4, sex: "Female" },
  x4: { name: "Ruth Achieng", no: "SH-0214", years: 31, sex: "Female" },
  x5: { name: "Moses Ochieng", no: "SH-0215", years: 62, sex: "Male" },
  x6: { name: "Sylvia Auma", no: "SH-0216", years: 38, sex: "Female" },
  x7: { name: "Richard Tumwine", no: "SH-0217", years: 54, sex: "Male" },
  x8: { name: "Dorothy Anyango", no: "SH-0218", years: 70, sex: "Female" },
  x9: { name: "Ivan Byaruhanga", no: "SH-0219", years: 19, sex: "Male" },
  x10: {
    name: "Agnes Nalubega",
    no: "SH-0220",
    years: 42,
    sex: "Female",
    antibody: "Anti-E, found here in 2025",
  },
};
export const txPt = (id: string) =>
  TX_PTS[id] ?? { name: "Unknown patient", no: id, years: 30, sex: "Male" as const };
export const txLine = (id: string) => `${txPt(id).name} · ${txPt(id).no}`;
export const txMore = (id: string) => `${txPt(id).no} · ${txPt(id).years} y · ${txPt(id).sex}`;
export const TX_WARDS = [
  "Maternity ward",
  "Surgical ward 1",
  "Children's ward",
  "Medical ward 3",
  "Emergency unit",
  "Main theatre",
];
export const REGIONAL_BANK = "Lubiri Regional Blood Bank (UBTS)";
export const TX_FRIDGES = ["Blood bank fridge 1", "Blood bank fridge 2"] as const;

/* ─── Requests ───────────────────────────────────────────────────────────────────────────────────── */

export type TxKind = "gs" | "xm";
export const TX_KIND_WORD: Record<TxKind, string> = { gs: "Group and save", xm: "Crossmatch" };
export type Urgency = "routine" | "urgent" | "emergency";
export const URGENCY_WORD: Record<Urgency, string> = {
  routine: "Routine",
  urgent: "Urgent",
  emergency: "Emergency",
};
export type TxStage =
  | "received"
  | "grouped"
  | "screened"
  | "crossmatched"
  | "ready"
  | "issued"
  | "transfused"
  | "returned"
  | "rejected";
export const TX_STAGE_WORD: Record<TxStage, string> = {
  received: "Sample received",
  grouped: "Grouped",
  screened: "Screened",
  crossmatched: "Crossmatched",
  ready: "Ready",
  issued: "Issued",
  transfused: "Transfused",
  returned: "Returned",
  rejected: "Sample rejected",
};
export const TX_STAGES: TxStage[] = [
  "received",
  "grouped",
  "screened",
  "crossmatched",
  "ready",
  "issued",
  "transfused",
  "returned",
  "rejected",
];

export interface SampleCheck {
  /** Name, number and date of birth on the tube match the request form. */
  match: boolean;
  /** At least two identifiers on the tube (WHO 2001, figure 6.5). */
  ids: boolean;
  /** Signed and dated by whoever took it, labelled at the bedside. */
  signed: boolean;
}
export interface TxSample {
  id: string;
  takenBy: string;
  takenAt: string;
  /** Days back from today: 0 is today. */
  day: number;
  check?: SampleCheck & { by: string; at: string };
  rejected?: string;
  reactions?: Reactions;
  groupedBy?: string;
  groupedAt?: string;
}
export interface Allocation {
  unit: string;
  xm?: { method: XmMethod; result: "compatible" | "incompatible"; by: string; at: string };
  /** Why a non-identical or RhD-positive unit was chosen, when the rule asks for one. */
  reason?: string;
}
export interface TxRequest {
  id: string;
  pt: string;
  kind: TxKind;
  urgency: Urgency;
  ward: string;
  component: Component;
  units: number;
  neededBy: string;
  doctor: string;
  /** The reason given on the form, in the doctor's words. Shown, never judged here. */
  reason: string;
  /** Transfused or pregnant in the last 3 months: decides how long the sample stays valid (BSH 2012, 3.7.2). */
  recent: "yes" | "no" | "unknown";
  receivedAt: string;
  samples: TxSample[];
  screen?: Screen;
  screenBy?: string;
  discrepancy?: { what: string; resolution?: string; group?: BloodGroup; by?: string };
  allocations: Allocation[];
  emergency?: { by: string; role: string; at: string; collector: string; owed: string[] };
  closed?: "returned";
  log: { at: string; who: string; what: string }[];
}

/* ─── Units, vein to vein ────────────────────────────────────────────────────────────────────────── */

export type UnitState =
  | "stock"
  | "reserved"
  | "issued"
  | "transfused"
  | "quarantined"
  | "discarded"
  | "sent_back";
export const UNIT_WORD: Record<UnitState, string> = {
  stock: "In stock",
  reserved: "Reserved",
  issued: "Issued",
  transfused: "Transfused",
  quarantined: "Held for a reaction",
  discarded: "Discarded",
  sent_back: "Returned to the blood bank",
};
export const DISCARD_WORD = {
  expired: "Expired",
  out: "Out of the fridge over 30 minutes",
  leak: "Leak or damaged pack",
  look: "Haemolysis, clots or discolouration seen",
  temp: "Fridge out of its band",
  reaction: "Implicated in a reaction",
  other: "Another reason",
} as const;
export type DiscardWhy = keyof typeof DISCARD_WORD;
export interface TxUnit {
  id: string;
  component: Component;
  group: BloodGroup;
  /** Days from today to expiry: 0 expires today, negative has expired. */
  exp: number;
  place: string;
  state: UnitState;
  received: { at: string; from: string; note: string; by: string };
  reservedFor?: string;
  /** "HH:MM" of the reservation end, with "tomorrow" or a day when not today. */
  reservedUntil?: string;
  issue?: {
    at: string;
    collector: string;
    by: string;
    uncrossmatched?: boolean;
    back?: { at: string; mins: number; by: string };
  };
  transfused?: { at: string; by: string };
  discard?: { why: string; by: string; at: string; to?: string };
}

/* ─── Haemovigilance ─────────────────────────────────────────────────────────────────────────────── */

export const SIGN_WORD = {
  fever: "Fever",
  rigors: "Chills or rigors",
  urticaria: "Urticaria or itch",
  breath: "Breathlessness",
  hypotension: "Low blood pressure",
  tachy: "Fast pulse",
  pain: "Back, loin or chest pain",
  urine: "Dark urine",
  bleeding: "Unexplained bleeding",
  anxiety: "Restless or anxious",
} as const;
export type Sign = keyof typeof SIGN_WORD;
export const ACTION_TX_WORD = {
  stopped: "Transfusion stopped",
  line: "Line kept open",
  doctor: "Doctor told",
  bag: "Bag and giving set sent to the lab",
  samples: "Post-transfusion samples sent (clotted and EDTA)",
  culture: "Blood culture taken",
  urine: "First urine sent",
} as const;
export type TxAction = keyof typeof ACTION_TX_WORD;
export type Finding = "pending" | "normal" | "abnormal";
export interface TxReaction {
  id: string;
  req: string;
  pt: string;
  unit: string;
  day: number;
  at: string;
  after: string;
  signs: Sign[];
  actions: TxAction[];
  kind: ReactionKind;
  severity: Severity;
  imputability: Imputability;
  reportedBy: string;
  notes: string;
  bagBack: boolean;
  inv: {
    regroup: Finding;
    dat: Finding;
    clerical: Finding;
    bag: Finding;
    culture: Finding;
  };
  conclusion?: string;
  state: "open" | "investigating" | "closed";
  committee?: { at: string; note: string };
}
export const FINDING_LABEL = {
  regroup: "Repeat ABO and RhD, pre- and post-transfusion samples",
  dat: "Direct antiglobulin test (DAT)",
  clerical: "Clerical check: tag, form and register agree",
  bag: "Bag looked at: haemolysis, clots, leaks",
  culture: "Culture of the bag",
} as const;
export const FINDING_WORD: Record<keyof TxReaction["inv"], Record<Finding, string>> = {
  regroup: { pending: "Pending", normal: "Groups match", abnormal: "Groups differ" },
  dat: { pending: "Pending", normal: "Negative", abnormal: "Positive" },
  clerical: { pending: "Pending", normal: "All agree", abnormal: "Error found" },
  bag: { pending: "Pending", normal: "Nothing seen", abnormal: "Abnormal" },
  culture: { pending: "Pending", normal: "No growth", abnormal: "Growth" },
};

export interface TxState {
  seq: number;
  requests: TxRequest[];
  units: TxUnit[];
  reactions: TxReaction[];
  /** The group on file from earlier visits, by patient. */
  history: Record<string, { group: BloodGroup; when: string }>;
  /** Red cell units (whole blood and red cells) per group below which the bench asks for more: the lab's own. */
  low: Record<string, number>;
  /** Days to expiry at which a unit is shown as near expiry: the lab's own setting. */
  nearDays: number;
}

/* ─── Derived state ──────────────────────────────────────────────────────────────────────────────── */

const live = (s: TxSample) => !s.rejected;
/** The first accepted sample and the group check after it (a second, separately taken sample). */
export function samplesOf(r: TxRequest) {
  const ok = r.samples.filter(live);
  return { first: ok[0], check: ok[1] };
}
export const checked = (s?: TxSample) =>
  !!s?.check && s.check.match && s.check.ids && s.check.signed;

/** The group the lab will issue against, the discrepancy that stops it, and the group-check state. */
export function groupOf(tx: TxState, r: TxRequest) {
  const { first, check } = samplesOf(r);
  const a = first?.reactions ? interpret(first.reactions) : null;
  const b = check?.reactions ? interpret(check.reactions) : null;
  const onFile = tx.history[r.pt]?.group ?? null;
  let problem = a?.problem ?? b?.problem ?? null;
  if (!problem && a?.group && onFile && !sameGroup(a.group, onFile))
    problem =
      "Differs from the group on file: take a new sample and test it at once (BSH 2012, 4.6.2)";
  if (!problem && a?.group && b?.group && !sameGroup(a.group, b.group))
    problem = "The group-check sample gives a different group: possible wrong blood in tube";
  const resolved = r.discrepancy?.resolution ? (r.discrepancy.group ?? null) : null;
  const group = resolved ?? (problem ? null : (a?.group ?? null));
  /** First-time patient: a second sample must confirm the group before non-emergency issue (BSH 2012, 7.2.1). */
  const needsCheck = !onFile;
  const confirmed = !needsCheck || (!!b?.group && sameGroup(a?.group, b.group)) || !!resolved;
  return {
    group,
    onFile,
    problem: resolved ? null : problem,
    needsCheck,
    confirmed,
    grouped: !!a && a.missing === 0,
  };
}

/** Sample valid until, by the 3-day / 3-month rule (BSH 2012, 3.7.2). */
export function validity(r: TxRequest) {
  const { first } = samplesOf(r);
  if (!first) return { ok: false, word: "No accepted sample" };
  if (r.recent === "no")
    return {
      ok: true,
      word: `${LIMITS.otherMonths} months from the sample (no transfusion or pregnancy)`,
    };
  const left = LIMITS.recentDays - first.day;
  return left > 0
    ? {
        ok: true,
        word: `${left === LIMITS.recentDays ? "3 days" : `${left} day${left === 1 ? "" : "s"} left`}: transfused or pregnant in 3 months${r.recent === "unknown" ? ", or not known" : ""}`,
      }
    : { ok: false, word: "Older than 3 days: a new sample is needed (BSH 2012, 3.7.2)" };
}

export const unitOf = (tx: TxState, id: string) => tx.units.find((u) => u.id === id);
export const ptFacts = (pt: string) => {
  const p = txPt(pt);
  return { sex: p.sex, years: p.years, antiD: /anti-D/i.test(p.antibody ?? "") };
};
export const compatFor = (tx: TxState, r: TxRequest, u: TxUnit): Compat =>
  compat(u.component, u.group, groupOf(tx, r).group, ptFacts(r.pt));

/** The request's stage, computed from what has been done. */
export function stageOf(tx: TxState, r: TxRequest): TxStage {
  const { first } = samplesOf(r);
  if (!first && r.samples.some((x) => x.rejected) && !r.emergency) return "rejected";
  const units = r.allocations.map((a) => unitOf(tx, a.unit)).filter(Boolean) as TxUnit[];
  if (units.some((u) => u.state === "issued")) return "issued";
  if (units.some((u) => u.state === "transfused" || u.state === "quarantined")) return "transfused";
  if (r.closed === "returned") return "returned";
  const g = groupOf(tx, r);
  if (r.kind === "gs") return r.screen ? "ready" : g.grouped ? "grouped" : "received";
  const ok = r.allocations.filter((a) => {
    const u = unitOf(tx, a.unit);
    return u?.state === "reserved" && (!RED.includes(r.component) || a.xm?.result === "compatible");
  });
  if (ok.length >= r.units && (g.confirmed || r.urgency === "emergency")) return "ready";
  if (r.allocations.some((a) => a.xm)) return "crossmatched";
  if (r.screen) return "screened";
  return g.grouped ? "grouped" : "received";
}

/** What stops a routine issue, each in words. Empty means the units may be issued. */
export function issueBlocks(tx: TxState, r: TxRequest): string[] {
  const out: string[] = [];
  const { first } = samplesOf(r);
  const g = groupOf(tx, r);
  if (r.kind === "gs") out.push("A group and save issues nothing: ask for a crossmatch");
  if (!first) out.push("No accepted sample");
  else if (!checked(first)) out.push("Check the sample against the form");
  if (g.problem) out.push("Grouping discrepancy: resolve it, or issue group O as an emergency");
  else if (!g.group) out.push("Group the sample");
  if (g.group && g.needsCheck && !g.confirmed && r.urgency !== "emergency")
    out.push("Group check: a second sample, taken separately, must give the same group");
  if (first && !validity(r).ok) out.push("The sample is too old");
  if (RED.includes(r.component) && !r.screen) out.push("Record the antibody screen");
  const ready = r.allocations.filter((a) => {
    const u = unitOf(tx, a.unit);
    return u?.state === "reserved" && (!RED.includes(r.component) || a.xm?.result === "compatible");
  });
  if (!ready.length)
    out.push(RED.includes(r.component) ? "No compatible crossmatched unit" : "Select units");
  return out;
}

/** Units a request is waiting to issue: reserved and, for red cells, crossmatched compatible. */
export const readyUnits = (tx: TxState, r: TxRequest) =>
  r.allocations.filter((a) => {
    const u = unitOf(tx, a.unit);
    return u?.state === "reserved" && (!RED.includes(r.component) || a.xm?.result === "compatible");
  });

/** "18 Dec" for a day offset from Friday 11 December 2026 (the desk's today). */
export function dayWord(offset: number) {
  const d = new Date(Date.UTC(2026, 11, 11 + offset));
  const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${d.getUTCDate()} ${m[d.getUTCMonth()]}`;
}

/** What the transfusion page offers on the desk's dialog channel. */
export type TxAsk =
  | { kind: "tx_req"; id: string }
  | { kind: "tx_new" }
  | { kind: "tx_issue"; id: string }
  | { kind: "tx_receive" }
  | { kind: "tx_unit"; id: string }
  | { kind: "tx_discard"; id: string }
  | { kind: "tx_back"; id: string }
  | { kind: "tx_emergency"; req?: string }
  | { kind: "tx_reaction"; unit?: string }
  | { kind: "tx_rx"; id: string };
