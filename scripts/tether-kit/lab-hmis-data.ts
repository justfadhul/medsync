/**
 * HMIS 105 laboratory part (Section 10) and the lab's rows of the weekly HMIS 033b, counted from the desk's own
 * register: today's bench, cultures, past isolates, the transfusion lab and send-outs, plus the register's past
 * lines (lab-hmis-seed.ts, invented). Every count keeps the register lines behind it, so a figure opens to them.
 *
 * Form: HMIS 105 "Print Version September 2019", the form of the 2020 HMIS revision, as transcribed in
 * data/lab/hmis105-2019-09.json (text extraction, not checked against eHMIS: OA-1). No eHMIS / DHIS2 data element
 * or category option ID was found in a public source (OA-2), so every ID is left unset and says so.
 * Timing: "7th of the following month" (MoH HMIS Health Unit Procedure Manual, August 2010, HMIS 105 instructions
 * p. 304 and Table N1 p. 294; the 2019 print says the same per docs/lab/phase-3/LAB-PHASE-3-RESEARCH.md). HMIS 033b:
 * "Every Monday" for the Monday-to-Sunday week (Uganda National Technical Guidelines for IDSR, 3rd ed., Sept 2021,
 * Annex 2H, printed pp. 125-129; Table N1 of the 2010 manual: "Every Monday of the following week").
 *
 * Row mappings from the desk's tests to form rows are a sample, not signed: the lab lead and the HMIS focal person
 * sign the real ones. The outlier rule is the lab's own sample setting, not a published number.
 */
import type { LabState, RejectReason, Spec } from "./lab-data";
import type { AbId, OrgId, Sir, SpecType } from "./lab-micro-data";

import hmis from "@/data/lab/hmis105-2019-09.json";
import { PTS, test } from "./lab-data";
import { hmisRegister } from "./lab-hmis-seed";
import { ABS, flatten, org, positive, SPEC_WORD } from "./lab-micro-data";
import { readSpec } from "./lab-readout";

/* ─── The form in use ─────────────────────────────────────────────────────────────────────────────── */

export const FORM = {
  name: "HMIS 105 Health Unit Outpatient Monthly Report, Section 10 Laboratory",
  print: "Print version September 2019",
  revision: 2020,
  source: hmis.source,
  transcription: hmis.transcription,
  /** The newest MoH mention of a later revision we could find; no revised form was published. */
  later:
    "MoH named a roll-out of revised HMIS tools in December 2024 (CQUIN 8th annual meeting, Uganda); no revised HMIS 105 was found. Check the live eHMIS dataset.",
  timing: "7th of the following month",
  timingSource:
    "MoH HMIS Health Unit Procedure Manual (August 2010), HMIS 105 instructions p. 304 and Table N1 p. 294",
} as const;
export const WEEKLY = {
  name: "HMIS 033b Health Unit Weekly Epidemiological Surveillance Form",
  source:
    "Uganda National Technical Guidelines for IDSR, 3rd edition (MoH, September 2021), Annex 2H, printed pp. 125-129",
  timing: "Every Monday, for the Monday-to-Sunday week before",
} as const;

/* ─── Dates (the desk's today is Friday 11 December 2026) ─────────────────────────────────────────── */

export const TODAY = "2026-12-11";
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
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const addDays = (iso: string, n: number) =>
  new Date(ms(iso) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86400000);
/** "2026-11" from "November 2026". */
export const periodOf = (month: string) => {
  const [m, y] = month.split(" ");
  return `${y}-${String(MONTHS.indexOf(m!) + 1).padStart(2, "0")}`;
};
export const monthWord = (p: string) => `${MONTHS[Number(p.slice(5, 7)) - 1]} ${p.slice(0, 4)}`;
export const prevPeriod = (p: string) => addDays(`${p}-01`, -1).slice(0, 7);
export const dateWord = (iso: string) =>
  `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
/** The months the desk holds a register for. */
export const PERIODS = ["2026-10", "2026-11", "2026-12"] as const;
const lastDay = (p: string) => addDays(`${nextPeriod(p)}-01`, -1);
const nextPeriod = (p: string) => addDays(`${p}-28`, 7).slice(0, 7);
/** The month has ended (its last day is before today). */
export const monthEnded = (p: string) => lastDay(p) < TODAY;
export const monthEnd = (p: string) => lastDay(p);
/** Due on the 7th of the following month. */
export const dueOf = (p: string) => `${nextPeriod(p)}-07`;

/** Where a report stands against its due date: a workflow state, shown with a neutral tag. */
export function timeliness(due: string, sent?: string) {
  if (sent) {
    const late = daysBetween(due, sent);
    return late > 0
      ? { late: true, word: `Sent ${dateWord(sent)}, ${late} day${late > 1 ? "s" : ""} late` }
      : { late: false, word: `Sent ${dateWord(sent)}, on time` };
  }
  const left = daysBetween(TODAY, due);
  return left < 0
    ? { late: true, word: `Not sent, ${-left} day${left < -1 ? "s" : ""} late` }
    : { late: false, word: left === 0 ? "Due today" : `Due in ${left} day${left > 1 ? "s" : ""}` };
}

/* ─── The register line ───────────────────────────────────────────────────────────────────────────── */

export type Visit = "OPD" | "IPD" | "IN";
export interface RegLine {
  id: string;
  /** ISO date the specimen was received (a referral: the day it was sent). */
  date: string;
  kind: "test" | "culture" | "group" | "xm" | "screen" | "refer" | "isolate";
  /** The desk's test id, when it is one. */
  test: string;
  name: string;
  /** Hospital number; never a name. */
  pt: string;
  from: string;
  visit: Visit;
  /** The specimen in words, which decides the specimen column. */
  spec: string;
  state: "released" | "rejected" | "open";
  pos?: boolean;
  reject?: RejectReason;
  hiv?: { kits: number; outcome: "negative" | "positive" | "inconclusive" };
  culture?: { type: SpecType; org?: OrgId };
  refer?: { sent: string; back?: string; row?: string; reason?: string };
  amr?: { org: OrgId; rows: { ab: AbId; cat?: Sir }[] };
  src: "Register" | "Bench" | "Microbiology" | "Transfusion" | "Send-outs";
}
/** Counted, never named on a list (the register's rule). */
export const RESTRICTED = new Set(["hbv", "hiv", "syph"]);

const VISIT: Record<string, Visit> = {
  "Medical outpatients": "OPD",
  "Emergency unit": "OPD",
  "Antenatal clinic": "OPD",
  "Medical ward 3": "IPD",
  "Surgical ward 1": "IPD",
  "Children's ward": "IPD",
};
const visitOf = (from: string): Visit => VISIT[from] ?? (/referred in/i.test(from) ? "IN" : "IPD");
const POS_TESTS = new Set(["bs", "mrdt", "hbsag", "syph"]);
const ptNo = (id: string) => PTS[id]?.no ?? id;

function benchLine(sp: Spec): RegLine | null {
  const t = test(sp.test);
  if (t.section === "ref") return null;
  const state =
    sp.stage === "released" ? "released" : sp.stage === "rejected" ? "rejected" : "open";
  const line: RegLine = {
    id: sp.id,
    date: TODAY,
    kind: "test",
    test: t.id,
    name: t.name,
    pt: ptNo(sp.pt),
    from: sp.from,
    visit: visitOf(sp.from),
    spec: t.specimen,
    state,
    reject: sp.rejected?.reason,
    src: "Bench",
  };
  if (state !== "released") return line;
  if (t.id === "hiv") {
    const v = sp.parts ?? {};
    const r = v.hivr ?? "";
    line.hiv = {
      kits: ["hiv1", "hiv2", "hiv3"].filter((k) => v[k]).length || 1,
      outcome:
        r === "HIV negative" ? "negative" : r === "HIV positive" ? "positive" : "inconclusive",
    };
    line.pos = line.hiv.outcome === "positive";
  } else if (POS_TESTS.has(t.id)) line.pos = readSpec(sp).some((r) => r.need && r.abn);
  return line;
}

const TODAY_WORDS: Record<string, number> = { today: 0, yesterday: 1 };
/** "Monday 30 November", "today 09:10" or "yesterday" as an ISO date (the year is the desk's). */
function dateFromWords(at: string): string | null {
  const first = at
    .trim()
    .split(/[\s,]+/)[0]!
    .toLowerCase();
  if (first in TODAY_WORDS) return addDays(TODAY, -TODAY_WORDS[first]!);
  const m = /(\d{1,2})\s+([A-Z][a-z]+)/.exec(at);
  if (!m) return null;
  const mi = MONTHS.indexOf(m[2]!);
  return mi < 0 ? null : `2026-${String(mi + 1).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
}
/** Referred tests the form has a 10.4 row for (sample mapping). The rest go on 10.5 with a reason. */
const REFER_ROW: Record<string, string> = { hbv: "VS23" };

/** Every register line the desk holds, oldest first. */
export function registerLines(s: LabState): RegLine[] {
  const out: RegLine[] = [...hmisRegister()];
  for (const sp of s.specs) {
    const l = benchLine(sp);
    if (l) out.push(l);
  }
  for (const c of s.micro.cultures)
    out.push({
      id: c.id,
      date: addDays(TODAY, -c.received.d),
      kind: "culture",
      test: "",
      name: SPEC_WORD[c.type],
      pt: ptNo(c.pt),
      from: c.from,
      visit: visitOf(c.from),
      spec: SPEC_WORD[c.type],
      state: c.final ? "released" : "open",
      pos: positive(c),
      culture: { type: c.type, org: c.isolates[0]?.org },
      src: "Microbiology",
    });
  for (const p of s.micro.past)
    out.push({
      id: p.id,
      date: p.date,
      kind: "culture",
      test: "",
      name: SPEC_WORD[p.type],
      pt: p.pt,
      from: p.ward,
      visit: visitOf(p.ward),
      spec: SPEC_WORD[p.type],
      state: "released",
      pos: true,
      culture: { type: p.type, org: p.org },
      src: "Microbiology",
    });
  for (const f of flatten(s.micro, (id) => ({
    no: ptNo(id),
    sex: PTS[id]?.sex ?? "",
    age: PTS[id]?.age ?? "",
  })))
    out.push({
      id: f.id,
      date: f.date,
      kind: "isolate",
      test: "",
      name: org(f.org).name,
      pt: f.pt,
      from: f.ward,
      visit: visitOf(f.ward),
      spec: SPEC_WORD[f.type],
      state: f.status === "Final" ? "released" : "open",
      culture: { type: f.type, org: f.org },
      amr: {
        org: f.org,
        rows: f.rows.filter((r) => !r.screen).map((r) => ({ ab: r.ab, cat: r.cat })),
      },
      src: "Microbiology",
    });
  for (const r of s.tx.requests) {
    const grouped = r.samples.filter((x) => !x.rejected && x.reactions);
    const day = r.samples[0]?.day ?? 0;
    const base = {
      test: "",
      pt: ptNo(r.pt),
      from: r.ward,
      visit: visitOf(r.ward),
      spec: "EDTA whole blood",
      state: "released" as const,
      src: "Transfusion" as const,
    };
    for (const x of grouped)
      out.push({
        ...base,
        id: x.id,
        date: addDays(TODAY, -x.day),
        kind: "group",
        name: "ABO and RhD group",
      });
    if (r.screen)
      out.push({
        ...base,
        id: `${r.id}-AS`,
        date: addDays(TODAY, -day),
        kind: "screen",
        name: "Antibody screen (indirect antiglobulin)",
      });
    for (const a of r.allocations.filter((x) => x.xm))
      out.push({
        ...base,
        id: `${r.id}-${a.unit}`,
        date: addDays(TODAY, -day),
        kind: "xm",
        name: "Crossmatch",
      });
  }
  for (const so of s.sendouts) {
    if (so.stage !== "out" && so.stage !== "back") continue;
    const handed = so.events.find((e) => /courier|handed|sent/i.test(e.what)) ?? so.events[0];
    const sent = (handed && dateFromWords(handed.at)) ?? TODAY;
    const back =
      so.stage === "back" ? (dateFromWords(so.events.at(-1)?.at ?? "") ?? TODAY) : undefined;
    const t = test(so.test);
    out.push({
      id: so.id,
      date: sent,
      kind: "refer",
      test: t.id,
      name: t.name,
      pt: ptNo(so.pt),
      from: "Send-outs",
      visit: "IPD",
      spec: t.specimen,
      state: "released",
      refer: REFER_ROW[t.id]
        ? { sent, back, row: REFER_ROW[t.id] }
        : { sent, back, reason: "Lack of required equipment" },
      src: "Send-outs",
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/* ─── The form's rows and how a line lands in them (sample mapping, not signed) ───────────────────── */

export interface FormRow {
  sec: string;
  key: string;
  code: string | null;
  label: string;
  group: string | null;
  cols: string[];
  /** Cells the form shades or that have no meaning for the row. */
  na?: string[];
}
interface JsonRow {
  code: string | null;
  label: string;
  section: string;
  group: string | null;
}
export const SECTIONS = hmis.sections
  .filter((x) => x.id.startsWith("10."))
  .map((x) => ({
    id: x.id,
    title: x.title.split(" (")[0]!,
    cols: x.id === "10.6" ? ["Isolates", "R", "I", "S"] : x.columns,
  }));
const colsOf = (sec: string) => SECTIONS.find((x) => x.id === sec)!.cols;
const rowKey = (r: { code: string | null; label: string }) => r.code ?? r.label;
const STATIC: FormRow[] = (hmis.rows as JsonRow[])
  .filter((r) => r.section.startsWith("10."))
  .map((r) => ({
    sec: r.section,
    key: rowKey(r),
    code: r.code,
    label: r.label,
    group: r.group,
    cols: colsOf(r.section),
  }));

const PART_ROW: Record<string, Record<string, string>> = {
  rft: { urea: "RP01", k: "RP03", na: "RP04", crea: "RP05" },
  lft: { alt: "LP01", ast: "LP02", alb: "LP03", alp: "CX01", tbil: "CX04" },
};
const TEST_ROW: Record<string, string> = {
  cbc: "HE02",
  pcv: "HE09",
  retic: "HE09",
  bs: "PS01",
  mrdt: "PS02",
  hbsag: "SR04",
  rbg: "CX03",
  fbg: "CX03",
  ca: "RP02",
  ure: "MB06",
  mg: "CX07",
  po4: "CX07",
  ldh: "CX07",
  ck: "CX07",
  ua: "CX07",
  iron: "CX07",
};
const CULTURE_ROW: Partial<Record<SpecType, string>> = {
  blood: "CS01",
  urine: "CS02",
  stool: "CS03",
  sputum: "CS05",
};
/** Rows whose Number Positive the desk fills; the transcription does not say which cells the form shades. */
const POS_ROWS = new Set(["PS01", "PS02", "SR04", "CS01", "CS02", "CS03", "CS04", "CS05"]);
/** 10.7 rows for the desk's rejection reasons (sample). */
const REJECT_ROW: Partial<Record<RejectReason, string>> = {
  insufficient: "RS01",
  haemolysed: "Hemolyzed specimen",
  unlabelled_or_mislabelled: "Wrong/Unclear specimen label",
  delayed: "Too old specimen",
  wrong_container: "Specimen type unacceptable for required test",
};
/** 10.3 columns the register cannot fill (no purpose or QC record): typed by hand. */
export const HAND_103 = [
  "HCT",
  "SMC",
  "Test for Verification",
  "Recency Testing",
  "IQC",
  "EQA",
  "Repeat Testers",
  "DNA Confirmed Tests",
];
const PURPOSE_103 = [
  "HCT",
  "eMTCT",
  "Clinical Diagnosis",
  "SMC",
  "Test for Verification",
  "Recency Testing",
  "IQC",
  "EQA",
];
/** Kit by step of the national algorithm (sample: kit names as the form's rows and tracer items SS07-SS09). */
const KIT_ROWS = ["Determine", "Statpak", "SD Bioline"];
const TAT = "Average Turn Around Time (Days)";

const SPEC_RX: [RegExp, string][] = [
  [/urine/i, "Urine"],
  [/stool|rectal/i, "Stool/Rectal swab"],
  [/sputum/i, "Sputum"],
  [/csf|cerebro/i, "CSF"],
  [/pus|wound/i, "Pus Swab"],
  [/genital|vaginal|urethral/i, "Genital Swab"],
  [/skin/i, "Skin Snip"],
  [/blood|serum|plasma/i, "Blood"],
];
const col101 = (spec: string) => SPEC_RX.find(([rx]) => rx.test(spec))?.[1] ?? "Others";
const col107 = (spec: string) => {
  const c = col101(spec);
  return c === "Stool/Rectal swab"
    ? "Stool/Rectal Swab"
    : c === "Skin Snip"
      ? "Skin snip"
      : c === "CSF"
        ? "Others"
        : c;
};
const AMR_ROW = (o: OrgId) => `AMR:${o}`;
const AMR_AB = (o: OrgId, ab: AbId) => `AMR:${o}:${ab}`;
const RT_ROW = (name: string) => `RT:${name}`;

export const cellKey = (row: string, col: string) => `${row}|${col}`;

/** The form cells one register line counts in, as [row key, column]. */
export function cellsOf(l: RegLine): [string, string][] {
  const out: [string, string][] = [];
  if (l.state === "rejected") {
    out.push([REJECT_ROW[l.reject!] ?? "RS14", col107(l.spec)]);
  }
  if (l.kind === "test" || l.kind === "culture" || l.kind === "group") {
    if (l.state !== "open") {
      const c = col101(l.spec);
      out.push([l.visit === "OPD" ? "LV01" : "LV02", c]);
      out.push([l.visit === "IN" ? "SC02" : "SC01", c]);
    }
  }
  if (l.state !== "released") return out;
  const done = (row: string) => {
    out.push([row, "Number Done"]);
    if (POS_ROWS.has(row) && l.pos) out.push([row, "Number Positive"]);
  };
  if (l.kind === "test") {
    if (l.hiv) {
      const purpose = l.from === "Antenatal clinic" ? "eMTCT" : "Clinical Diagnosis";
      KIT_ROWS.slice(0, l.hiv.kits).forEach((k) => {
        out.push([k, purpose]);
        out.push([k, "Total"]);
      });
      if (l.hiv.outcome === "inconclusive")
        out.push([KIT_ROWS[l.hiv.kits - 1]!, "Inconclusive Results"]);
    } else if (PART_ROW[l.test]) for (const row of Object.values(PART_ROW[l.test]!)) done(row);
    else if (TEST_ROW[l.test]) done(TEST_ROW[l.test]!);
  }
  if (l.kind === "culture" && l.culture && CULTURE_ROW[l.culture.type])
    done(CULTURE_ROW[l.culture.type]!);
  if (l.kind === "group") {
    done("BT02");
    done("BT03");
  }
  if (l.kind === "screen") done("BT01");
  if (l.kind === "xm") done("BT04");
  if (l.kind === "refer" && l.refer) {
    if (l.refer.row) {
      out.push([l.refer.row, "No. of Specimen Referred"]);
      if (l.refer.back) out.push([l.refer.row, TAT]);
      else out.push([l.refer.row, "No. of Pending Results/Feedback"]);
    } else out.push([RT_ROW(l.name), l.refer.reason ?? "Others"]);
  }
  if (l.kind === "isolate" && l.amr) {
    out.push([AMR_ROW(l.amr.org), "Isolates"]);
    // The paper form has only R, I and S; a CLSI SDD counts under I (sample mapping, not signed).
    for (const r of l.amr.rows)
      if (r.cat) out.push([AMR_AB(l.amr.org, r.ab), r.cat === "SDD" ? "I" : r.cat]);
  }
  return out;
}

/** The month a line counts in: its date (a referral: the day it was sent). */
const periodOfLine = (l: RegLine) => (l.refer?.sent ?? l.date).slice(0, 7);
/** A register line that counts in no row of the lab part, with the reason. */
export function unmappedWhy(l: RegLine): string | null {
  if (l.state !== "released") return null;
  if (l.kind === "test" && !l.hiv && !PART_ROW[l.test] && !TEST_ROW[l.test])
    return l.test === "syph"
      ? "Treponemal rapid test: no matching row (VDRL/RPR is non-treponemal, TPHA another method)"
      : "No row on the form";
  if (l.kind === "culture" && l.culture && !CULTURE_ROW[l.culture.type])
    return "No culture row for this specimen; its isolates count in 10.6";
  return null;
}

/* ─── Counting a month ────────────────────────────────────────────────────────────────────────────── */

export type CellKind = "count" | "mean" | "derived" | "hand" | "na" | "none";
export interface MonthCount {
  period: string;
  lines: RegLine[];
  /** Lines by cell. */
  by: Map<string, RegLine[]>;
  rows: FormRow[];
  open: RegLine[];
  unmapped: { line: RegLine; why: string }[];
}

/** Every cell any register line can reach: a reached cell with no line this month is a zero, not a blank. */
export function reachOf(all: RegLine[]) {
  const reach = new Set<string>();
  for (const l of all) for (const [r, c] of cellsOf(l)) reach.add(cellKey(r, c));
  return reach;
}

const abName = (ab: AbId) => ABS[ab].name;
function dynamicRows(lines: RegLine[]): FormRow[] {
  const rt = new Set<string>();
  const orgs = new Map<OrgId, Set<AbId>>();
  for (const l of lines) {
    if (l.kind === "refer" && l.refer && !l.refer.row) rt.add(l.name);
    if (l.kind === "isolate" && l.amr) {
      const set = orgs.get(l.amr.org) ?? new Set<AbId>();
      for (const r of l.amr.rows) if (r.cat) set.add(r.ab);
      orgs.set(l.amr.org, set);
    }
  }
  const rows: FormRow[] = [...rt].sort().map((name) => ({
    sec: "10.5",
    key: RT_ROW(name),
    code: null,
    label: name,
    group: null,
    cols: colsOf("10.5"),
  }));
  for (const [o, abs] of [...orgs].sort((a, b) => org(a[0]).name.localeCompare(org(b[0]).name))) {
    rows.push({
      sec: "10.6",
      key: AMR_ROW(o),
      code: null,
      label: `${org(o).name}, isolates`,
      group: org(o).name,
      cols: colsOf("10.6"),
      na: ["R", "I", "S"],
    });
    for (const ab of [...abs].sort((a, b) => abName(a).localeCompare(abName(b))))
      rows.push({
        sec: "10.6",
        key: AMR_AB(o, ab),
        code: null,
        label: abName(ab),
        group: org(o).name,
        cols: colsOf("10.6"),
        na: ["Isolates"],
      });
  }
  return rows;
}

export function countMonth(all: RegLine[], period: string, also: RegLine[] = []): MonthCount {
  const lines = all.filter((l) => periodOfLine(l) === period);
  const by = new Map<string, RegLine[]>();
  for (const l of lines)
    for (const [r, c] of cellsOf(l)) {
      const k = cellKey(r, c);
      const arr = by.get(k) ?? [];
      if (!arr.includes(l)) arr.push(l);
      by.set(k, arr);
    }
  const rows = [
    ...STATIC.map((r) =>
      r.sec === "10.2" && !POS_ROWS.has(r.key) ? { ...r, na: ["Number Positive"] } : r,
    ),
    ...dynamicRows([...lines, ...also]),
  ];
  return {
    period,
    lines,
    by,
    rows,
    open: lines.filter((l) => l.state === "open" && l.kind !== "isolate"),
    unmapped: lines.flatMap((l) => {
      const why = unmappedWhy(l);
      return why ? [{ line: l, why }] : [];
    }),
  };
}

/** What a cell holds: how it is filled, the figure the register gives, and the figure on the form. */
export interface CellView {
  kind: CellKind;
  key: string;
  lines: RegLine[];
  /** From the register (count, mean of days, or the derived total). */
  register?: number;
  typed?: number;
  /** On the form: the typed figure where there is one, else the register's. */
  value?: number;
}
export function cellView(
  mc: MonthCount,
  reach: Set<string>,
  hand: Record<string, number>,
  row: FormRow,
  col: string,
): CellView {
  const key = cellKey(row.key, col);
  const lines = mc.by.get(key) ?? [];
  const typed = hand[key];
  if (row.na?.includes(col)) return { kind: "na", key, lines };
  if (row.sec === "10.3" && col === "Total") {
    const parts = PURPOSE_103.map((c) => cellView(mc, reach, hand, row, c));
    if (parts.every((p) => p.kind === "none")) return { kind: "none", key, lines };
    const register = parts.reduce((n, p) => n + (p.value ?? 0), 0);
    return { kind: "derived", key, lines, register, value: register };
  }
  if (col === TAT) {
    const days = lines.map((l) => daysBetween(l.refer!.sent, l.refer!.back!));
    if (!days.length) return { kind: reach.has(key) ? "mean" : "none", key, lines };
    const register = Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10;
    return { kind: "mean", key, lines, register, typed, value: typed ?? register };
  }
  if (reach.has(key) || row.sec === "10.5" || row.sec === "10.6") {
    const register = lines.length;
    return { kind: "count", key, lines, register, typed, value: typed ?? register };
  }
  if (
    row.sec === "10.3" &&
    KIT_ROWS.includes(row.key) &&
    HAND_103.includes(col) &&
    reach.has(cellKey(row.key, "Total"))
  )
    return { kind: "hand", key, lines, typed, value: typed };
  return { kind: "none", key, lines };
}

/* ─── Checks before the In-Charge signs ───────────────────────────────────────────────────────────── */

export interface Outlier {
  key: string;
  row: FormRow;
  col: string;
  now: number;
  last: number;
}
/**
 * The lab's own sample rule for "compare with last month" (the 2010 manual asks the In-Charge to compare each figure
 * with previous values, p. 293, without a number): flag a count that moved by 10 or more and by half or more.
 */
export const OUTLIER = { min: 10, share: 0.5 } as const;
export const outlierWord = `Moved by ${OUTLIER.min} or more and by ${OUTLIER.share * 100} % or more against last month (the lab's own sample rule)`;

export interface Checks {
  closed: boolean;
  ended: boolean;
  blanks: { row: FormRow; col: string; key: string }[];
  disagree: { row: FormRow; col: string; key: string; typed: number; register: number }[];
  outliers: Outlier[];
}
export function checksFor(
  mc: MonthCount,
  last: MonthCount,
  reach: Set<string>,
  hand: Record<string, number>,
  closed: readonly string[],
): Checks {
  const blanks: Checks["blanks"] = [];
  const disagree: Checks["disagree"] = [];
  const outliers: Outlier[] = [];
  for (const row of mc.rows)
    for (const col of row.cols) {
      const v = cellView(mc, reach, hand, row, col);
      if (v.kind === "hand" && v.typed === undefined) blanks.push({ row, col, key: v.key });
      if (
        (v.kind === "count" || v.kind === "mean") &&
        v.typed !== undefined &&
        v.register !== undefined &&
        v.typed !== v.register
      )
        disagree.push({ row, col, key: v.key, typed: v.typed, register: v.register });
      /* A running month is compared once it has ended: a part month against a whole one says nothing. */
      if (v.kind === "count" && monthEnded(mc.period)) {
        const now = v.register!;
        const before = (last.by.get(v.key) ?? []).length;
        const moved = Math.abs(now - before);
        if (moved >= OUTLIER.min && (before === 0 || moved / before >= OUTLIER.share))
          outliers.push({ key: v.key, row, col, now, last: before });
      }
    }
  return {
    closed: closed.includes(mc.period),
    ended: monthEnded(mc.period),
    blanks,
    disagree,
    outliers,
  };
}

/* ─── The DHIS2-style data value set ──────────────────────────────────────────────────────────────── */

/** A row as the form and the export name it: "PS02 Malaria RDTs", "Escherichia coli, Ceftriaxone". */
export const rowName = (row: FormRow) =>
  row.code
    ? `${row.code} ${row.label}`
    : row.sec === "10.6" && row.na?.includes("Isolates")
      ? `${row.group}, ${row.label}`
      : row.label;

export interface DataValue {
  section: string;
  row: string;
  col: string;
  value: number;
}
export function dataValues(mc: MonthCount, reach: Set<string>, hand: Record<string, number>) {
  const out: DataValue[] = [];
  for (const row of mc.rows)
    for (const col of row.cols) {
      const v = cellView(mc, reach, hand, row, col);
      if (v.value === undefined || v.kind === "na" || v.kind === "none") continue;
      out.push({
        section: row.sec,
        row: rowName(row),
        col,
        value: v.value,
      });
    }
  return out;
}
const UNSET = "not verified";
const comment = (d: DataValue) =>
  `HMIS 105 ${d.section} ${d.row} / ${d.col}. Data element and category option ID ${UNSET}.`;
/** DHIS2 dataValueSets JSON. IDs are null: no eHMIS ID was verified (OA-2), so it cannot be imported as is. */
export function valueSetJson(period: string, vals: DataValue[]) {
  return JSON.stringify(
    {
      dataSet: null,
      period: period.replace("-", ""),
      orgUnit: null,
      completeDate: TODAY,
      dataValues: vals.map((d) => ({
        dataElement: null,
        categoryOptionCombo: null,
        attributeOptionCombo: null,
        value: `${d.value}`,
        comment: comment(d),
      })),
    },
    null,
    2,
  );
}
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
/** DHIS2 CSV data value set columns; the ID columns are empty and the comment says why. */
export function valueSetCsv(period: string, vals: DataValue[]) {
  const head =
    "dataelement,period,orgunit,catoptcombo,attroptcombo,value,storedby,lastupdated,comment,followup";
  return [
    head,
    ...vals.map((d) =>
      ["", period.replace("-", ""), "", "", "", `${d.value}`, "", TODAY, comment(d), "false"]
        .map(csvCell)
        .join(","),
    ),
  ].join("\n");
}

/* ─── HMIS 033b, the lab's part ───────────────────────────────────────────────────────────────────── */

export interface Week {
  id: string;
  /** DHIS2 weekly period. */
  period: string;
  start: string;
  end: string;
  due: string;
}
/** ISO weeks 47 to 50 of 2026 (Monday to Sunday). Week 50 is still running. */
export const WEEKS: Week[] = [47, 48, 49, 50].map((n) => {
  const start = addDays("2026-11-16", (n - 47) * 7);
  const end = addDays(start, 6);
  return { id: `2026-W${n}`, period: `2026W${n}`, start, end, due: addDays(end, 1) };
});
export const weekEnded = (w: Week) => w.end < TODAY;

export interface WeekRow {
  code: string;
  name: string;
  /** How the lab fills it, or why it does not. */
  how: string;
  tested?: RegLine[];
  pos?: RegLine[];
}
const CULT = (t: SpecType) => (l: RegLine) =>
  l.kind === "culture" && l.state === "released" && l.culture?.type === t;
/**
 * Section 1 rows whose Tested and Pos.(+ve) cells are open on the form (Malaria's are shaded: its tests go in
 * section 5). Which desk test fills which row is a sample mapping, not signed.
 */
export function weekRows(all: RegLine[], w: Week): WeekRow[] {
  const inWeek = all.filter((l) => l.date >= w.start && l.date <= w.end && l.state === "released");
  const of = (f: (l: RegLine) => boolean) => inWeek.filter(f);
  const none = (code: string, name: string, how: string): WeekRow => ({ code, name, how });
  const bloodStool = of((l) => CULT("blood")(l) || CULT("stool")(l));
  const stool = of(CULT("stool"));
  const csf = of(CULT("csf"));
  const hb = of((l) => l.test === "hbsag");
  return [
    {
      code: "DY",
      name: "Dysentery",
      how: "Stool cultures; positive when Shigella is isolated (not on the desk's organism list)",
      tested: stool,
      pos: stool.filter(() => false),
    },
    none("SA", "Severe Acute Respiratory Infection (SARI)", "Not tested in this lab"),
    none("AF", "Acute Flaccid Paralysis", "Not tested in this lab: referred (10.4 VS06)"),
    none("AB", "Animal Bites (suspected rabies)", "Not tested in this lab"),
    {
      code: "MG",
      name: "Bacterial Meningitis",
      how: "CSF cultures; positive when a bacterium is isolated",
      tested: csf,
      pos: csf.filter((l) => l.pos),
    },
    none("CH", "Cholera", "No cholera test on the desk's menu"),
    none("ME", "Measles", "Not tested in this lab"),
    none("PL", "Plague", "Not tested in this lab"),
    {
      code: "TF",
      name: "Typhoid Fever",
      how: "Blood and stool cultures; positive when Salmonella Typhi is isolated",
      tested: bloodStool,
      pos: bloodStool.filter((l) => l.culture?.org === "sty"),
    },
    {
      code: "HB",
      name: "Hepatitis B",
      how: "HBsAg rapid tests; positive when reactive",
      tested: hb,
      pos: hb.filter((l) => l.pos),
    },
    none("DR", "Rifampicin resistant TB cases", "No GeneXpert on the desk"),
    none("YF", "Yellow Fever", "Not tested in this lab"),
    none("VF", "Other Viral Haemorrhagic Fevers (EVD, MVD, RVF, CCHF)", "Not tested in this lab"),
  ];
}
/** Section 5, Summary of malaria cases tested and treated: the four cells the lab fills. */
export function weekMalaria(all: RegLine[], w: Week) {
  const inWeek = all.filter((l) => l.date >= w.start && l.date <= w.end && l.state === "released");
  const rdt = inWeek.filter((l) => l.test === "mrdt");
  const bs = inWeek.filter((l) => l.test === "bs");
  return [
    { label: "Cases tested with RDT", lines: rdt },
    { label: "RDT Positive Cases", lines: rdt.filter((l) => l.pos) },
    { label: "Cases tested with Microscopy", lines: bs },
    { label: "Microscopy Positive Cases", lines: bs.filter((l) => l.pos) },
  ];
}
