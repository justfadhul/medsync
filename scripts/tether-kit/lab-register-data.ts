/**
 * The laboratory register as one list of lines, for the Register and Reports pages: every specimen the lab took in,
 * today's from the bench, cultures, the transfusion lab and send-outs, and the past lines (1 October to 10 December)
 * from the HMIS register seed (lab-hmis-seed.ts). The past lines hold no times, so this file adds them: receipt and
 * release times, urgency, who released, critical calls, amendments and paper entry during the two seeded downtimes.
 * Those additions are invented for the demo by a seeded generator (every load is the same) and carry no result value.
 * Stated times come only from the test menu's sample `stated`; anything else without a stated time says "Not set".
 */
import type { Alert, LabState, RejectReason, Spec, TestSection } from "./lab-data";
import type { RegLine, Visit } from "./lab-hmis-data";

import { clockMins } from "./desk-parts";
import {
  PTS,
  REJECT_WORD,
  STAFF,
  STAGE_WORD,
  TEST_SECTION_WORD,
  test as testOf,
  TESTS,
} from "./lab-data";
import { addDays, registerLines, RESTRICTED, TODAY } from "./lab-hmis-data";
import { SPEC_WORD } from "./lab-micro-data";
import { flagged, readSpec } from "./lab-readout";
import { TX_PTS } from "./lab-transfusion-data";

/* ─── Sections, as the register files them ────────────────────────────────────────────────────────── */

export type RegSection = TestSection | "micro" | "tx";
export const REG_SECTION_WORD: Record<RegSection, string> = {
  ...TEST_SECTION_WORD,
  micro: "Microbiology",
  tx: "Blood transfusion",
};
export const REG_SECTIONS: RegSection[] = ["haem", "chem", "para", "sero", "micro", "tx", "ref"];

/* ─── The line ────────────────────────────────────────────────────────────────────────────────────── */

export type RegState = "released" | "rejected" | "open";
export const REG_STATE_WORD: Record<RegState, string> = {
  released: "Released",
  rejected: "Rejected",
  open: "In progress",
};

export interface RegEvent {
  /** "08:30", or a day and a time when it is not the line's own day. */
  at: string;
  what: string;
  by?: string;
  note?: string;
}

export interface RegRow {
  id: string;
  /** ISO date received (a referral: the day it was sent). */
  date: string;
  /** Received and released (or rejected) times, "HH:MM", when recorded. */
  recv?: string;
  done?: string;
  kind: RegLine["kind"];
  test: string;
  name: string;
  section: RegSection;
  specimen: string;
  ptNo: string;
  /** Today's patients only: the past lines hold the hospital number alone. */
  ptName?: string;
  from: string;
  visit: Visit;
  urgent: boolean;
  state: RegState;
  /** Where it stands, in the desk's words (Released, To verify, Out to the partner). */
  stage: string;
  reject?: RejectReason;
  rejectNote?: string;
  /** Out of range, abnormal, positive or critical. */
  flagged: boolean;
  critical: boolean;
  /** Minutes from release to the first person reached; reached false: nobody yet. */
  crit?: { mins?: number; reached: boolean; alert?: string };
  amended?: { why: string; by: string; at: string; from?: string };
  referred: boolean;
  /** The paper downtime form it was entered from. */
  paper?: string;
  /** A restricted class (HIV, hepatitis B, syphilis): counted, never named. */
  restricted: boolean;
  /** Receipt to release, minutes. */
  tat?: number;
  /** The test's stated time, minutes (sample). */
  stated?: number;
  late: boolean;
  /** Released or rejected by. */
  by?: string;
  src: RegLine["src"];
  /** Today's bench specimen, for the full record. */
  spec?: Spec;
  /** Days a referral was out, and whether it is back. */
  refer?: { sent: string; back?: string; days?: number };
}

/* ─── Small helpers ───────────────────────────────────────────────────────────────────────────────── */

const hasTest = (id: string) => !!id && TESTS.some((t) => t.id === id);
const sectionOfTest = (id: string): RegSection => (hasTest(id) ? testOf(id).section : "chem");
const minsBetween = (a?: string, b?: string) => {
  const x = a ? clockMins(a) : null;
  const y = b ? clockMins(b) : null;
  return x === null || y === null ? undefined : y - x;
};
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Thursday 18:19" → days back from today (Friday); a bare time is today. */
export const daysBack = (at: string) => {
  const w = WEEKDAYS.findIndex((d) => at.startsWith(d));
  return w < 0 ? 0 : (5 - w + 7) % 7;
};
export const median = (xs: readonly number[]) => {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m]! : Math.round((a[m - 1]! + a[m]!) / 2);
};
/** Nearest-rank percentile. */
export const pctile = (xs: readonly number[], p: number) => {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.max(0, Math.ceil((p / 100) * a.length) - 1)]!;
};
export const minsWord = (m: number | null | undefined) =>
  m === null || m === undefined
    ? "No data"
    : m < 60
      ? `${m} min`
      : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
export const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)} %` : "No data");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "11 Dec 2026". */
export const dayShort = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** "Fri 11 Dec". */
export const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]!.slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
export const daysIn = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

/* ─── The invented times on the past lines (seeded, no result values) ─────────────────────────────── */

function rngOf(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Receipt by hour: the morning ward round's peak, a second after the afternoon clinics, a thin night. */
const HOUR_W = [1, 1, 1, 1, 1, 1, 2, 6, 12, 14, 12, 9, 7, 6, 8, 8, 6, 4, 3, 2, 2, 2, 1, 1];
const HOUR_SUM = HOUR_W.reduce((a, b) => a + b, 0);
const hh = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const URGENT_SHARE: Record<string, number> = {
  "Emergency unit": 0.6,
  "Children's ward": 0.3,
};
/** Tests whose past lines may carry a critical call (no value is kept, only that a call was made). */
const CRIT_TESTS = new Set(["cbc", "rft", "rbg", "mg", "po4", "ca", "lft", "pcv"]);
const AMEND_WHY = [
  "Typing error found at review",
  "Entered on the wrong specimen number",
  "Wrong unit chosen at entry",
];
const PEOPLE = STAFF.filter((p) => p.role !== "Laboratory lead").map((p) => p.name);
const LEAD = STAFF.find((p) => p.role === "Laboratory lead")!.name;
/** The two seeded downtimes (lab-seed.ts DT-07, DT-08): lines received inside them were entered from paper. */
const DOWN = [
  { date: "2026-11-17", from: 14 * 60 + 5, to: 15 * 60 + 20, form: "DF-03" },
  { date: "2026-12-10", from: 9 * 60 + 10, to: 10 * 60 + 25, form: "DF-04" },
];

const histCache = new Map<string, RegRow>();
function histRow(l: RegLine): RegRow {
  const hit = histCache.get(l.id);
  if (hit) return hit;
  const r = rngOf(l.id);
  let x = r() * HOUR_SUM;
  let hour = 0;
  while (hour < 23 && (x -= HOUR_W[hour]!) > 0) hour++;
  const recvM = hour * 60 + Math.floor(r() * 60);
  const isTest = l.kind === "test" && hasTest(l.test);
  const stated = isTest ? testOf(l.test).stated : undefined;
  const urgent = r() < (URGENT_SHARE[l.from] ?? 0.08);
  let tat: number | undefined;
  if (l.state === "released" && stated) {
    const tail = r();
    const f = tail < 0.1 ? 1.05 + r() * 1.4 : 0.3 + r() * 0.72;
    tat = Math.max(8, Math.round(stated * f * (urgent ? 0.7 : 1)));
  }
  const by = PEOPLE[Math.floor(r() * PEOPLE.length)]!;
  const critical = isTest && l.state === "released" && CRIT_TESTS.has(l.test) && r() < 0.012;
  const down = DOWN.find((d) => d.date === l.date && recvM >= d.from && recvM <= d.to);
  const amend = isTest && l.state === "released" && r() < 0.003;
  const doneM = tat !== undefined ? recvM + tat : l.state === "rejected" ? recvM + 6 : undefined;
  const refer = l.refer
    ? {
        sent: l.refer.sent,
        back: l.refer.back,
        days: l.refer.back ? daysBetweenIso(l.refer.sent, l.refer.back) : undefined,
      }
    : undefined;
  const row: RegRow = {
    ...base(l),
    recv: l.kind === "refer" ? undefined : hh(recvM),
    done: doneM !== undefined && doneM < 1440 ? hh(doneM) : undefined,
    urgent,
    flagged: !!l.pos || critical,
    critical,
    crit: critical ? { mins: 4 + Math.floor(r() * 38), reached: r() < 0.94 } : undefined,
    amended: amend
      ? {
          why: AMEND_WHY[Math.floor(r() * AMEND_WHY.length)]!,
          by: LEAD,
          at: `${dayShort(l.date)}, ${hh(Math.min(1439, (doneM ?? recvM) + 90))}`,
        }
      : undefined,
    paper: down ? `${down.form}${String(Math.floor(r() * 90) + 10)}` : undefined,
    tat,
    stated,
    late: tat !== undefined && stated !== undefined && tat > stated,
    by: l.state === "open" ? undefined : by,
    refer,
  };
  histCache.set(l.id, row);
  return row;
}
const daysBetweenIso = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

function base(l: RegLine): Omit<RegRow, "urgent" | "flagged" | "critical" | "late"> {
  const section: RegSection =
    l.kind === "culture" || l.kind === "isolate"
      ? "micro"
      : l.kind === "group" || l.kind === "xm" || l.kind === "screen"
        ? "tx"
        : l.kind === "refer"
          ? "ref"
          : sectionOfTest(l.test);
  return {
    id: l.id,
    date: l.date,
    kind: l.kind,
    test: l.test,
    name: l.name,
    section,
    specimen: l.spec,
    ptNo: l.pt,
    from: l.from,
    visit: l.visit,
    state: l.state,
    stage:
      l.kind === "refer"
        ? l.refer?.back
          ? "Back from the partner"
          : "Out to the partner"
        : REG_STATE_WORD[l.state],
    reject: l.reject,
    referred: l.kind === "refer",
    restricted: RESTRICTED.has(l.test),
    src: l.src,
  };
}

/* ─── Today's specimens from the bench ────────────────────────────────────────────────────────────── */

/** Minutes from release to the first person reached, or to the acknowledgement. */
export function critOf(a: Alert, releasedAt?: string) {
  const start = releasedAt ?? a.raised;
  const reached = a.calls.find((c) => c.outcome === "reached");
  const at = reached?.at ?? (a.ack && daysBack(a.ack.at) === daysBack(a.raised) ? a.ack.at : "");
  const mins = at ? minsBetween(start, at) : undefined;
  return { mins: mins !== undefined && mins >= 0 ? mins : undefined, reached: !!at || !!a.ack };
}

function benchRow(s: LabState, sp: Spec): RegRow {
  const t = testOf(sp.test);
  const pt = PTS[sp.pt]!;
  const state: RegState =
    sp.stage === "released" ? "released" : sp.stage === "rejected" ? "rejected" : "open";
  const reads = state === "released" ? readSpec(sp, s.menu.ranges) : [];
  const alert = s.alerts.find((a) => a.spec === sp.id);
  const tat = state === "released" ? minsBetween(sp.received, sp.released) : undefined;
  const day = alert ? daysBack(alert.raised) : 0;
  return {
    id: sp.id,
    date: addDays(TODAY, -day),
    recv: sp.received,
    done: sp.released ?? sp.rejected?.at,
    kind: "test",
    test: t.id,
    name: t.name,
    section: t.section,
    specimen: t.specimen,
    ptNo: pt.no,
    ptName: pt.name,
    from: sp.from,
    visit: visitOf(sp.from),
    urgent: !!sp.urgent,
    state,
    stage: STAGE_WORD[sp.stage],
    reject: sp.rejected?.reason,
    rejectNote: sp.rejected?.note,
    flagged: !!sp.critical || reads.some(flagged),
    critical: !!sp.critical || !!alert,
    crit: alert ? { ...critOf(alert, sp.released), alert: alert.id } : undefined,
    amended: sp.amended,
    referred: t.section === "ref",
    paper: sp.downtimeForm,
    restricted: RESTRICTED.has(t.id),
    tat: tat !== undefined && tat >= 0 ? tat : undefined,
    stated: t.stated,
    late: tat !== undefined && tat > t.stated,
    by: sp.releasedBy ?? sp.rejected?.by,
    src: "Bench",
    spec: sp,
  };
}
const VISIT: Record<string, Visit> = {
  "Medical outpatients": "OPD",
  "Emergency unit": "OPD",
  "Antenatal clinic": "OPD",
};
const visitOf = (from: string): Visit => VISIT[from] ?? (/referred in/i.test(from) ? "IN" : "IPD");

/* ─── Every line ──────────────────────────────────────────────────────────────────────────────────── */

/** Every line the register holds, newest first. A specimen not yet received is not on it. */
export function registerRows(s: LabState): RegRow[] {
  const out: RegRow[] = [];
  const onBench = new Set(s.specs.map((x) => x.id));
  const soSpec = new Map(s.sendouts.map((so) => [so.id, so.spec]));
  for (const l of registerLines(s)) {
    if (l.kind === "isolate" || l.src === "Bench") continue;
    if (l.src === "Register") {
      out.push(histRow(l));
      continue;
    }
    if (l.src === "Send-outs" && onBench.has(soSpec.get(l.id) ?? "")) continue;
    const c = l.src === "Microbiology" ? s.micro.cultures.find((x) => x.id === l.id) : undefined;
    const tx = TX_PTS[l.pt];
    const known = tx ?? Object.values(PTS).find((p) => p.no === l.pt);
    out.push({
      ...base(l),
      ptNo: known?.no ?? l.pt,
      ptName: known?.name,
      recv: c && c.received.d === 0 ? c.received.t : undefined,
      urgent: !!c?.urgent,
      flagged: !!l.pos,
      critical: !!c?.crit,
      late: false,
      by: c?.final?.by,
      specimen: c ? SPEC_WORD[c.type] : l.spec,
      refer: l.refer
        ? {
            sent: l.refer.sent,
            back: l.refer.back,
            days: l.refer.back ? daysBetweenIso(l.refer.sent, l.refer.back) : undefined,
          }
        : undefined,
    });
  }
  for (const sp of s.specs) if (sp.stage !== "to_receive") out.push(benchRow(s, sp));
  return out.sort(
    (a, b) => b.date.localeCompare(a.date) || (b.recv ?? "").localeCompare(a.recv ?? ""),
  );
}

/* ─── The register's own columns, for the CSV and the printout ─────────────────────────────────────── */

export const REG_COLS = [
  "Date",
  "Lab number",
  "Received",
  "Patient number",
  "Ward or clinic",
  "Visit",
  "Section",
  "Specimen",
  "Test",
  "Result or outcome",
  "Released",
  "Turnaround (min)",
  "Stated (min)",
  "By",
  "Marks",
] as const;

export const marksOf = (r: RegRow) =>
  [
    r.urgent && "Urgent",
    r.critical && "Critical",
    r.amended && "Amended",
    r.referred && "Referred",
    r.paper && `From paper ${r.paper}`,
    r.late && "Later than stated",
  ].filter(Boolean) as string[];

/** What the register prints in the result column: no result for a restricted class, and none for the past lines. */
export function outcomeOf(s: LabState, r: RegRow): string {
  if (r.restricted) return "Restricted: not shown";
  if (r.state === "rejected")
    return `Rejected: ${r.reject ? REJECT_WORD[r.reject] : "reason not recorded"}`;
  if (r.state === "open") return r.stage;
  if (r.spec) {
    const reads = readSpec(r.spec, s.menu.ranges).filter((x) => x.need);
    const flags = reads.filter(flagged);
    if (reads.length === 1)
      return `${reads[0]!.v}${reads[0]!.p.unit && !reads[0]!.p.choices ? ` ${reads[0]!.p.unit}` : ""}${flags.length ? " (flagged)" : ""}`;
    return `${reads.length} results, ${flags.length ? `${flags.length} flagged` : "none flagged"}`;
  }
  if (r.referred) return r.stage;
  if (r.flagged) return r.critical ? "Released, critical called" : "Released, positive";
  return "Released";
}

export function regCells(s: LabState, r: RegRow): string[] {
  return [
    r.date,
    r.id,
    r.recv ?? "",
    r.restricted ? "Not shown" : r.ptNo,
    r.from,
    r.visit,
    REG_SECTION_WORD[r.section],
    r.specimen,
    r.restricted ? "Restricted test" : r.name,
    outcomeOf(s, r),
    r.done ?? "",
    r.tat === undefined ? "" : String(r.tat),
    r.stated === undefined ? "" : String(r.stated),
    r.by ?? "",
    marksOf(r).join("; "),
  ];
}

/* ─── CSV, made in the browser ────────────────────────────────────────────────────────────────────── */

const cell = (v: string | number) => {
  const t = String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export const toCsv = (head: readonly string[], rows: readonly (readonly (string | number)[])[]) =>
  [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
/** Saves the CSV as a file; false where the browser blocks downloads (a sandboxed preview). */
export function saveCsv(name: string, csv: string) {
  try {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
