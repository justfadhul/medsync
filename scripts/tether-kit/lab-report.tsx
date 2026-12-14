/**
 * The patient lab report for a released result, and the cumulative view of the same test for the patient. Content
 * follows ISO 15189:2022 7.4.1.6 to 7.4.1.8, the SLIPTA checklist v2:2015 item 9.3 and the WHO LQMS handbook 16-6
 * (docs/lab/tether-desk/REPORT-RESEARCH.md): the laboratory, the patient's identifiers on every page, the requester
 * and location, the specimen, collection, receipt and report times, each result with its unit, its reference
 * range and band, its flag in words, comments, who entered, verified and authorised it, final or preliminary, and
 * an amendment that shows what changed, when and why. Every test renders generically from `partsOf(test)`; a part
 * with no range says "Not set" and a value that is not a number is shown as written. Ranges, flags and critical
 * limits come only from lab-ranges.ts. The print copy is portalled under <body> and printed alone, black on white,
 * with the patient and "Page n of N" in the page margins. Earlier points that the bench invents for its "last 30
 * days" are reused here and marked as demo.
 */
import type { LabState, Spec, Test } from "./lab-data";
import type { CritHit, Flag, Range } from "./lab-ranges";
import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyIcon,
  MailIcon,
  MessageCircleIcon,
  PrinterIcon,
  SendIcon,
  SmartphoneIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  Field,
  FOCUS,
  ICON,
  Input,
  LineChart,
  NUM,
  Segments,
  Sparkline,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { FormDialog, Inset } from "./desk-frame";
import { PeekHead } from "./desk-parts";
import {
  analyser,
  HOSPITAL,
  log,
  NOW,
  PTS,
  specPeople,
  test,
  TEST_SECTION_WORD,
  useLab,
} from "./lab-data";
import { critHit, flagOf, rangeFor } from "./lab-ranges";
import { partsOf, valuesOf } from "./lab-workspace";

/* ─── What the report says, worked out from the specimen ──────────────────────────────────────────── */

const YEAR = 2026;
const TODAY = `${NOW.day} ${YEAR}`;
/** The laboratory's line on every report (the extension is invented for the demo and disclosed). */
const LAB_NAME = `Laboratory, ${HOSPITAL}`;
const LAB_CONTACT = "Lab reception, extension 214 (sample), open 24 hours";
/** Tests whose result never goes out by SMS (counselling first, ISO 15189 7.4.1.4 d); the class list is sample. */
const SMS_HOLD = new Set(["hbv"]);

/** "Grace Namutebi" as FAMILY, Given: the identity order of every single-patient view. */
const familyFirst = (name: string) => {
  const w = name.trim().split(/\s+/);
  return w.length < 2
    ? name.toUpperCase()
    : `${w.at(-1)!.toUpperCase()}, ${w.slice(0, -1).join(" ")}`;
};
const initialled = (name: string) => {
  const w = name.trim().split(/\s+/);
  return w.length < 2 ? name : `${w[0]![0]}. ${w.at(-1)}`;
};
/** A value the flag can read: a plain number, nothing else. */
const isNumber = (v: string) => /^-?\d+(\.\d+)?$/.test(v.trim());

/** The result key lab-ranges.ts knows: the part for a whole test, else the test. */
const keyOf = (t: Test, partId: string) => (t.parts ? partId : t.id);

/**
 * The values to report, by part. An amendment rewrites the headline value (`sp.value`), so for a whole test the
 * first part takes the amended value.
 */
function reportValues(sp: Spec): Record<string, string> {
  const t = test(sp.test);
  const v = { ...valuesOf(sp) };
  if (sp.amended && t.parts && sp.value) v[partsOf(t)[0]!.id] = sp.value;
  return v;
}

export interface ReportRow {
  id: string;
  name: string;
  unit: string;
  value: string;
  range: Range;
  flag: Flag | null;
  crit: CritHit | null;
  /** The row the amendment changed, and its first value. */
  was?: string;
}
export function reportRows(s: LabState, sp: Spec): ReportRow[] {
  const t = test(sp.test);
  const pt = PTS[sp.pt]!;
  const vals = reportValues(sp);
  return partsOf(t).map((p, i) => {
    const value = (vals[p.id] ?? "").trim();
    const range = rangeFor(keyOf(t, p.id), pt, p.dp, s.menu.ranges);
    return {
      id: p.id,
      name: p.name,
      unit: p.unit,
      value,
      range,
      flag: isNumber(value) ? flagOf(value, range) : null,
      crit: isNumber(value) ? critHit(keyOf(t, p.id), value, s.menu.ranges) : null,
      was: sp.amended && i === 0 ? sp.amended.from : undefined,
    };
  });
}

export type ReportStatus = "preliminary" | "final" | "amended";
export const reportStatus = (sp: Spec): ReportStatus =>
  sp.stage !== "released" ? "preliminary" : sp.amended ? "amended" : "final";
const STATUS_WORD: Record<ReportStatus, string> = {
  preliminary: "Preliminary, not released",
  final: "Final",
  amended: "Amended",
};

/** The critical call that reached someone, for the report's critical line. */
function criticalLine(s: LabState, sp: Spec) {
  if (!sp.critical) return null;
  const a = s.alerts.find((x) => x.spec === sp.id);
  const call = a?.calls.find((c) => c.outcome === "reached");
  if (call)
    return `Phoned to ${call.to} (${call.role}) at ${call.at} by ${call.by}${call.readBack ? ", read back" : ""}.`;
  if (a?.ack) return `Acknowledged by ${a.ack.by} at ${a.ack.at}.`;
  const tried = a?.calls.at(-1);
  if (tried)
    return `Not reached yet. Last call: ${tried.to} at ${tried.at}, no answer (${tried.by}).`;
  return "Marked critical. The call to the ward is not recorded yet.";
}

/** Comments that bear on reading the result (ISO 15189 7.4.1.7 d); never the working diagnosis. */
function commentsOf(s: LabState, sp: Spec): string[] {
  const t = test(sp.test);
  const out: string[] = [];
  if (sp.comment) out.push(sp.comment);
  if (t.partner) {
    const p = s.partners.find((x) => x.id === t.partner);
    out.push(`Tested by the referral laboratory: ${p?.name ?? "Not recorded"}.`);
  }
  if (sp.downtimeForm) out.push(`Entered from the paper form ${sp.downtimeForm} after a downtime.`);
  if (sp.qcOverride)
    out.push(`Released with the QC hold overridden by ${sp.qcOverride.by}: ${sp.qcOverride.why}.`);
  if (sp.delta?.outcome === "transfusion_or_dialysis")
    out.push("A large change since the last result, explained by a transfusion or dialysis.");
  return out;
}

/** Ranges' sources named once in the footer. */
const sourcesOf = (rows: ReportRow[]) => [
  ...new Set(rows.map((r) => r.range.source).filter((x) => x && !/^Quantified/.test(x))),
];

/* ─── The short text a patient could receive ──────────────────────────────────────────────────────── */

/**
 * A short SMS: identifiers, the sample, the values with their units and High or Low in words. No diagnosis, no
 * clinical question, no advice. A critical result, or a test on the hold list, goes without its values: the
 * clinician speaks to the patient first.
 */
export function smsText(s: LabState, sp: Spec): string {
  const t = test(sp.test);
  const pt = PTS[sp.pt]!;
  const head = `${HOSPITAL} lab. ${sp.amended ? "Corrected result" : "Result"} for ${initialled(pt.name)} (${pt.no}), sample ${sp.id} of ${NOW.day.split(" ").slice(1).join(" ")} ${YEAR}.`;
  if (sp.critical || SMS_HOLD.has(t.id))
    return `${head} ${t.name}: your result is ready. Your clinician will talk it through with you.`;
  const rows = reportRows(s, sp);
  const line = (r: ReportRow) => {
    const v = r.value || "not done";
    const u = r.value && isNumber(r.value) && r.unit ? ` ${r.unit}` : "";
    const f =
      r.flag === "high"
        ? ", high"
        : r.flag === "low"
          ? ", low"
          : r.flag === "in"
            ? ", in range"
            : "";
    return `${r.name}: ${v}${u}${f}`;
  };
  const body = t.parts
    ? `${t.name}: ${rows.map(line).join("; ")}.`
    : `${line({ ...rows[0]!, name: t.name })}.`;
  return `${head} ${body} Please discuss it with your clinician.`;
}

/* ─── The cumulative view ─────────────────────────────────────────────────────────────────────────── */

const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY0 = Date.UTC(YEAR, 11, 11);
/** Days before the desk's today, from "Mon 16 Nov" or "Thursday 10 December, 08:15". */
function daysBack(text: string): number | null {
  const m = /(\d{1,2})\s+([A-Za-z]{3})/.exec(text);
  const mi = m ? MON.indexOf(m[2]!.toLowerCase()) : -1;
  if (!m || mi < 0) return null;
  return Math.round((DAY0 - Date.UTC(YEAR, mi, Number(m[1]))) / 864e5);
}
const dayWord = (back: number) =>
  new Date(DAY0 - back * 864e5).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export interface HistCol {
  key: string;
  label: string;
  /** Invented for the demo (the bench's "last 30 days"). */
  demo?: boolean;
  /** This report's own column. */
  now?: boolean;
  back: number;
  values: Record<string, string>;
}

/** The bench's invented earlier points (lab-workspace.tsx, Trend): 30, 21, 14 and 7 days back. */
const DEMO_BACK = [30, 21, 14, 7];
function demoPoints(sp: Spec, vals: Record<string, string>) {
  const t = test(sp.test);
  const by: Record<string, string>[] = DEMO_BACK.map(() => ({}));
  for (const p of partsOf(t)) {
    const now = vals[p.id] ? Number(vals[p.id]) : NaN;
    const last = Number(sp.last?.values[p.id] ?? (p.id === "main" ? sp.delta?.prev : undefined));
    const base = Number.isFinite(last) ? last : Number.isFinite(now) ? now : null;
    if (base === null) continue;
    DEMO_BACK.forEach((_, i) => {
      by[i]![p.id] = (base * (0.92 + ((i * 29 + sp.id.length) % 7) / 50)).toFixed(p.dp);
    });
  }
  return by;
}

/** Every result of this test for this patient that the desk holds, oldest first, this report last. */
export function historyOf(s: LabState, sp: Spec): HistCol[] {
  const vals = reportValues(sp);
  const cols: HistCol[] = [];
  const demo = demoPoints(sp, valuesOf(sp));
  DEMO_BACK.forEach((back, i) => {
    if (Object.keys(demo[i]!).length)
      cols.push({ key: `demo${back}`, label: dayWord(back), demo: true, back, values: demo[i]! });
  });
  const lastBack = sp.last ? daysBack(sp.last.at) : null;
  if (sp.last && lastBack !== null)
    cols.push({ key: "last", label: sp.last.at, back: lastBack, values: sp.last.values });
  else if (sp.delta) {
    const b = daysBack(sp.delta.prevAt);
    if (b !== null)
      cols.push({ key: "delta", label: dayWord(b), back: b, values: { main: sp.delta.prev } });
  }
  for (const x of s.specs) {
    if (x.id === sp.id || x.pt !== sp.pt || x.test !== sp.test || x.stage !== "released") continue;
    cols.push({
      key: x.id,
      label: `Today ${x.released ?? ""}`.trim(),
      back: 0,
      values: reportValues(x),
    });
  }
  cols.sort((a, b) => b.back - a.back);
  cols.push({ key: "now", label: "This report", now: true, back: -1, values: vals });
  return cols;
}

/* ─── Small parts ─────────────────────────────────────────────────────────────────────────────────── */

/** The flag in words with its icon; red only past a signed critical limit. Never colour alone. */
function FlagWord({
  r,
  short,
}: {
  r: Pick<ReportRow, "value" | "flag" | "crit" | "range">;
  short?: boolean;
}) {
  if (r.crit === "high")
    return (
      <StatusTag tone="critical" icon={ArrowUpIcon}>
        Critical high
      </StatusTag>
    );
  if (r.crit === "low")
    return (
      <StatusTag tone="critical" icon={ArrowDownIcon}>
        Critical low
      </StatusTag>
    );
  if (r.flag === "high")
    return (
      <StatusTag tone="caution" icon={ArrowUpIcon}>
        High
      </StatusTag>
    );
  if (r.flag === "low")
    return (
      <StatusTag tone="caution" icon={ArrowDownIcon}>
        Low
      </StatusTag>
    );
  if (r.flag === "in") return <span className="text-tk-ink-3">In range</span>;
  if (short) return null;
  if (!r.value) return <span className="text-tk-ink-3">Not done</span>;
  return <span className="text-tk-ink-3">Not flagged</span>;
}

function RangeText({ r }: { r: Range }) {
  const has = r.lo !== undefined || r.hi !== undefined;
  return (
    <span className="flex flex-col">
      <span className={cx(has ? "text-tk-ink-2" : "text-tk-ink-3", NUM)}>{r.text}</span>
      {r.band ? <span className="text-tk-ink-3">{r.band}</span> : null}
    </span>
  );
}

function Facts({ items }: { items: readonly (readonly [string, string, string?])[] }) {
  return (
    <dl className="rep-facts text-cap m-0 grid grid-cols-2 gap-x-4 gap-y-2 @xl:grid-cols-3 @3xl:grid-cols-4">
      {items.map(([k, v, sub]) => (
        <div key={k} className="flex min-w-0 flex-col">
          <dt className="text-tk-ink-3">{k}</dt>
          <dd className={cx("text-tk-ink m-0 break-words", NUM)}>{v}</dd>
          {sub ? <dd className="text-tk-ink-3 m-0 break-words">{sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

const TH = "px-3 py-1.5 font-medium";

/** On a narrow screen each result is a short block: name, value with unit, range, flag. */
function ResultList({ rows, t }: { rows: ReportRow[]; t: Test }) {
  return (
    <ul className="rep-narrow divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0 @xl:hidden">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-1 py-2">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-ui text-tk-ink font-medium">{t.parts ? r.name : t.name}</span>
            <FlagWord r={r} />
          </span>
          <span className="flex flex-wrap items-baseline gap-x-2">
            {r.value ? (
              <span className={cx("text-ui text-tk-ink font-semibold", isNumber(r.value) && NUM)}>
                {r.value}
              </span>
            ) : (
              <span className="text-cap text-tk-ink-3">Not done</span>
            )}
            <span className="text-cap text-tk-ink-2">{r.unit || "No unit"}</span>
            {r.was ? (
              <span className="text-cap text-tk-ink-3">
                was <s className={NUM}>{r.was}</s>
              </span>
            ) : null}
          </span>
          <span className="text-cap text-tk-ink-3 flex flex-wrap gap-x-1">
            Range: <RangeText r={r.range} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function ResultTable({ rows, t }: { rows: ReportRow[]; t: Test }) {
  return (
    <div className="rep-wide hidden overflow-x-auto @xl:block">
      <table className="w-full border-collapse">
        <caption className="sr-only">Results for {t.name}</caption>
        <thead>
          <tr className="text-cap text-tk-ink-3 border-tk-line border-b text-left">
            <th scope="col" className={TH}>
              {t.parts ? "Result" : "Test"}
            </th>
            <th scope="col" className={cx(TH, "text-right")}>
              Value
            </th>
            <th scope="col" className={TH}>
              Unit
            </th>
            <th scope="col" className={TH}>
              Reference range
            </th>
            <th scope="col" className={TH}>
              Flag
            </th>
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {rows.map((r) => (
            <tr key={r.id} className="align-top">
              <th scope="row" className="text-ui text-tk-ink px-3 py-2 text-left font-medium">
                {t.parts ? r.name : t.name}
              </th>
              <td className="px-3 py-2 text-right">
                {r.value ? (
                  <span className="flex flex-col items-end">
                    <span
                      className={cx("text-ui text-tk-ink font-semibold", isNumber(r.value) && NUM)}
                    >
                      {r.value}
                    </span>
                    {r.was ? (
                      <span className="text-cap text-tk-ink-3">
                        was <s className={NUM}>{r.was}</s>
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span className="text-cap text-tk-ink-3">Not done</span>
                )}
              </td>
              <td className="text-cap text-tk-ink-2 px-3 py-2">
                {r.unit || <span className="text-tk-ink-3">No unit</span>}
              </td>
              <td className="text-cap px-3 py-2">
                <RangeText r={r.range} />
              </td>
              <td className="text-cap px-3 py-2">
                <FlagWord r={r} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The same test over time: results as rows, days as columns (oldest left), a trend at 3 numbers or more. */
export function Cumulative({ sp }: { sp: Spec }) {
  const { s } = useLab();
  const t = test(sp.test);
  const pt = PTS[sp.pt]!;
  const cols = historyOf(s, sp);
  const earlier = cols.filter((c) => !c.now);
  const anyDemo = cols.some((c) => c.demo);
  const numericParts = partsOf(t).filter(
    (p) => cols.filter((c) => isNumber((c.values[p.id] ?? "").trim())).length >= 2,
  );
  const [sel, setSel] = useState(numericParts[0]?.id);
  const part = numericParts.find((p) => p.id === sel) ?? numericParts[0];
  const chart = (() => {
    if (!part || !earlier.length) return null;
    const r = rangeFor(keyOf(t, part.id), pt, part.dp, s.menu.ranges);
    const pts = cols.map((c) => {
      const v = (c.values[part.id] ?? "").trim();
      return {
        at: c.now ? "Now" : c.label.replace(/^[A-Za-z]+ /, ""),
        value: isNumber(v) ? Number(v) : null,
      };
    });
    const nums = pts.flatMap((x) => (x.value == null ? [] : [x.value]));
    const last = nums.at(-1);
    const prev = nums.at(-2);
    const delta = last != null && prev != null ? last - prev : null;
    const name = t.parts ? part.name : t.name;
    return (
      <div className="border-tk-line rounded-panel flex flex-col gap-2 border p-3 print:hidden">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-ui text-tk-ink font-semibold">{name}</span>
          {last != null ? (
            <span className={cx("text-ui text-tk-ink", NUM)}>
              {last.toFixed(part.dp)} {part.unit}
              {delta != null ? (
                <span className="text-tk-ink-3">
                  {" "}
                  ·{" "}
                  {delta === 0
                    ? "no change"
                    : `${delta > 0 ? "up" : "down"} ${Math.abs(delta).toFixed(part.dp)}`}{" "}
                  since the last result
                </span>
              ) : null}
            </span>
          ) : null}
          <span className="text-cap text-tk-ink-3">
            Reference {r.text}
            {r.band ? ` · ${r.band}` : ""}
          </span>
        </div>
        <LineChart
          label={`${name} over time for ${pt.name}, oldest first: ${nums.join(", ")} ${part.unit}`}
          unit={part.unit}
          points={pts}
          bands={
            r.lo != null && r.hi != null ? [{ from: r.lo, to: r.hi, label: "Reference range" }] : []
          }
          height={160}
          readout={{ label: `${name} results`, gap: "Not done" }}
        />
      </div>
    );
  })();
  return (
    <section aria-label="Earlier results" className="flex flex-col gap-2">
      <PeekHead>
        {t.name} for this patient{" "}
        <span className={cx("text-tk-ink-3", NUM)}>
          · {earlier.length} earlier result{earlier.length === 1 ? "" : "s"}
        </span>
      </PeekHead>
      {chart}
      {!earlier.length ? (
        <span className="text-cap text-tk-ink-3">No earlier result for this patient.</span>
      ) : (
        <div className="overflow-x-auto">
          <table
            className="w-full border-collapse"
            style={{ minWidth: `${10 + cols.length * 6}rem` }}
          >
            <caption className="sr-only">
              {t.name} over time for {pt.name}, oldest first
            </caption>
            <thead>
              <tr className="text-cap text-tk-ink-3 border-tk-line border-b text-left align-bottom">
                <th scope="col" className={TH}>
                  {t.parts ? "Result" : "Test"}
                </th>
                {cols.map((c) => (
                  <th
                    key={c.key}
                    scope="col"
                    className={cx(TH, "text-right", c.now && "text-tk-ink")}
                  >
                    <span className="flex flex-col items-end">
                      <span>{c.label}</span>
                      {c.demo ? <span className="font-normal">demo</span> : null}
                    </span>
                  </th>
                ))}
                <th scope="col" className={TH}>
                  Trend
                </th>
              </tr>
            </thead>
            <tbody className="divide-tk-line divide-y">
              {partsOf(t).map((p) => {
                const r = rangeFor(keyOf(t, p.id), pt, p.dp, s.menu.ranges);
                const nums = cols
                  .map((c) => c.values[p.id] ?? "")
                  .filter(isNumber)
                  .map(Number);
                return (
                  <tr
                    key={p.id}
                    className={cx("align-top", t.parts && part?.id === p.id && "bg-tk-sunk")}
                  >
                    <th
                      scope="row"
                      className="text-cap text-tk-ink px-3 py-2 text-left font-medium"
                    >
                      <span className="flex flex-col">
                        {t.parts && numericParts.some((x) => x.id === p.id) ? (
                          <button
                            type="button"
                            className={cx("text-left underline-offset-2 hover:underline", FOCUS)}
                            aria-pressed={part?.id === p.id}
                            onClick={() => setSel(p.id)}
                          >
                            {p.name}
                          </button>
                        ) : (
                          <span>{t.parts ? p.name : t.name}</span>
                        )}
                        <span className="text-tk-ink-3 font-normal">
                          {p.unit || "No unit"} · {r.text}
                        </span>
                      </span>
                    </th>
                    {cols.map((c) => {
                      const v = (c.values[p.id] ?? "").trim();
                      const n = isNumber(v);
                      return (
                        <td key={c.key} className="text-cap px-3 py-2 text-right">
                          {v ? (
                            <span className="flex flex-col items-end gap-0.5">
                              <span
                                className={cx("text-tk-ink", c.now && "font-semibold", n && NUM)}
                              >
                                {v}
                              </span>
                              <FlagWord
                                short
                                r={{
                                  value: v,
                                  range: r,
                                  flag: n ? flagOf(v, r) : null,
                                  crit: n ? critHit(keyOf(t, p.id), v, s.menu.ranges) : null,
                                }}
                              />
                            </span>
                          ) : (
                            <span className="text-tk-ink-3">Not done</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2">
                      {nums.length >= 3 ? (
                        <Sparkline
                          points={nums}
                          label={`${p.name}: ${nums.join(", ")} ${p.unit}, oldest first`}
                        />
                      ) : (
                        <span className="text-cap text-tk-ink-3">Too few</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {anyDemo ? (
        <span className="text-cap text-tk-ink-3">
          Columns marked demo are invented, as on the bench&rsquo;s last 30 days.
        </span>
      ) : null}
    </section>
  );
}

/* ─── The report document (screen and print share it) ─────────────────────────────────────────────── */

export function ReportDoc({ sp }: { sp: Spec }) {
  const { s } = useLab();
  const t = test(sp.test);
  const pt = PTS[sp.pt]!;
  const who = specPeople(sp);
  const rows = reportRows(s, sp);
  const status = reportStatus(sp);
  const crit = criticalLine(s, sp);
  const comments = commentsOf(s, sp);
  const sources = sourcesOf(rows);
  return (
    <article aria-label={`Lab report ${sp.id}`} className="rep-doc @container flex flex-col gap-4">
      <header className="border-tk-line flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b pb-3">
        <span className="flex min-w-0 flex-col">
          <span className="text-head text-tk-ink font-semibold">{LAB_NAME}</span>
          <span className="text-cap text-tk-ink-3">
            {TEST_SECTION_WORD[t.section]} · Laboratory report
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Tag state={status === "preliminary" ? "doing" : "done"}>{STATUS_WORD[status]}</Tag>
          {sp.critical ? <StatusTag tone="critical">Critical result</StatusTag> : null}
        </span>
      </header>

      <section aria-label="Patient" className="flex flex-col gap-2">
        <span className="text-head text-tk-ink font-semibold">{familyFirst(pt.name)}</span>
        <Facts
          items={[
            ["Hospital no.", pt.no],
            ["Age, sex", `${pt.age} · ${pt.sex}`],
            ["Ward or clinic", sp.from],
            ["Requested by", who.orderedBy],
          ]}
        />
      </section>

      <section aria-label="Specimen" className="border-tk-line flex flex-col gap-2 border-t pt-3">
        <Facts
          items={[
            ["Lab no.", sp.id],
            ["Specimen", t.specimen],
            ["Collected", `${sp.collected}, ${TODAY}`, `by ${who.collectedBy}`],
            [
              "Received",
              sp.received ? `${sp.received}, ${TODAY}` : "Not recorded",
              sp.receivedBy ? `by ${sp.receivedBy}` : undefined,
            ],
            [
              "Reported",
              sp.released ? `${sp.released}, ${TODAY}` : "Not released",
              sp.amended ? `amended ${sp.amended.at}` : undefined,
            ],
            ["Method", t.partner ? "Referral laboratory" : analyser(t.on).name],
          ]}
        />
      </section>

      <section aria-label="Results" className="flex flex-col gap-2">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-ui text-tk-ink m-0 font-semibold">{t.name}</h3>
          {t.parts ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{rows.length} results</span>
          ) : null}
        </span>
        <ResultTable rows={rows} t={t} />
        <ResultList rows={rows} t={t} />
        {crit ? (
          <Inset>
            <span className="font-medium">Critical result</span>
            <span className="text-cap text-tk-ink-2">{crit}</span>
          </Inset>
        ) : null}
        {sp.amended ? (
          <Inset>
            <span className="font-medium">
              Amended at {sp.amended.at}, {TODAY}, by {sp.amended.by}
            </span>
            <span className="text-cap text-tk-ink-2">
              {rows[0]!.name}: <s className={NUM}>{sp.amended.from}</s> →{" "}
              <span className={NUM}>{rows[0]!.value}</span> {rows[0]!.unit}. Why: {sp.amended.why}.
            </span>
            <span className="text-cap text-tk-ink-2">
              Replaces the report released at {sp.released}, {TODAY}, for {pt.name} · {pt.no}.
              {sp.amended.told ? ` Told: ${sp.amended.told}.` : ""}
            </span>
          </Inset>
        ) : null}
      </section>

      {comments.length ? (
        <section aria-label="Comments" className="flex flex-col gap-1">
          <PeekHead>Comments</PeekHead>
          <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-col gap-0.5 p-0">
            {comments.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Signed off" className="border-tk-line border-t pt-3">
        <Facts
          items={[
            [
              "Entered",
              sp.enteredBy ?? "Not recorded",
              sp.entered ? `at ${sp.entered}` : undefined,
            ],
            ["Verified", sp.verifiedBy ?? "Not recorded"],
            [
              "Authorised and released",
              sp.releasedBy ?? "Not released",
              sp.released ? `at ${sp.released}` : undefined,
            ],
          ]}
        />
      </section>

      <section aria-label="Cumulative" className="rep-cum border-tk-line border-t pt-3">
        <Cumulative sp={sp} />
      </section>

      <footer className="border-tk-line text-cap text-tk-ink-3 flex flex-col gap-0.5 border-t pt-3">
        <span>
          {LAB_NAME} · {LAB_CONTACT}
        </span>
        <span>
          Reference ranges and critical limits: {sources.length ? sources.join("; ") : "none set"}.
          Sample, not CSO-signed.
        </span>
        <span>
          Sample report: the patient, people and values are invented. Not for clinical use.
        </span>
        <span className="text-tk-ink-2">
          End of report · <Code>{sp.id}</Code>
        </span>
      </footer>
    </article>
  );
}

/* ─── Print: the copy under <body>, printed alone ─────────────────────────────────────────────────── */

type Paper = "A4" | "A5";
const cssText = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
function printCss(sp: Spec, paper: Paper) {
  const pt = PTS[sp.pt]!;
  const who = cssText(`${pt.name} · ${pt.no} · ${sp.id} · ${test(sp.test).name}`);
  const margin = paper === "A4" ? "14mm 12mm 16mm" : "10mm 8mm 12mm";
  return `.lab-report-print{display:none}
@media print{
@page{size:${paper};margin:${margin};
@top-left{content:${who};font:8pt system-ui,sans-serif;color:#000}
@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt system-ui,sans-serif;color:#000}}
html,body{background:#fff!important;color:#000!important;color-scheme:light!important;overflow:visible!important;height:auto!important}
body>*:not(.lab-report-print){display:none!important}
.lab-report-print{display:block!important;font:${paper === "A4" ? "10pt" : "8.5pt"}/1.35 system-ui,sans-serif}
.lab-report-print *{color:#000!important;background:transparent!important;border-color:#000!important;box-shadow:none!important}
.lab-report-print .overflow-x-auto{overflow:visible!important}
.lab-report-print table{min-width:0!important;width:100%}
.lab-report-print tr{break-inside:avoid}
.lab-report-print .rep-narrow{display:none!important}
.lab-report-print .rep-wide{display:block!important}
.lab-report-print .rep-facts{grid-template-columns:repeat(${paper === "A4" ? 4 : 3},minmax(0,1fr))!important}
}`;
}

function PrintCopy({ sp, paper }: { sp: Spec; paper: Paper }) {
  return createPortal(
    <div className="lab-report-print">
      <style>{printCss(sp, paper)}</style>
      <ReportDoc sp={sp} />
    </div>,
    document.body,
  );
}

/* ─── Sending the report ──────────────────────────────────────────────────────────────────────────── */

type Channel = "ward" | "app" | "whatsapp" | "email" | "sms";
type To = "clinician" | "patient";
const CHANNEL_WORD: Record<Channel, string> = {
  ward: "the ward inbox",
  app: "the Tether app",
  whatsapp: "WhatsApp",
  email: "email",
  sms: "SMS",
};
/** Demo contacts, invented and disclosed: the desk holds no real numbers or addresses. */
const demoPhone = (no: string) => `+256 700 000 ${no.slice(-3)}`;
const demoMail = (name: string) =>
  `${name
    .replace(/^Dr\s+/, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, ".")}@hospital.example`;
const SENT_BY = "Sent the report by";

function SendPanel({ sp, sms, onDone }: { sp: Spec; sms: string; onDone: () => void }) {
  const { mut, say, me } = useLab();
  const t = test(sp.test);
  const pt = PTS[sp.pt]!;
  const requester = specPeople(sp).orderedBy;
  const [channel, setChannel] = useState<Channel>("ward");
  const [to, setTo] = useState<To>("clinician");
  const who = channel === "ward" ? "clinician" : channel === "app" ? "patient" : to;
  const contactFor = (c: Channel, w: To) =>
    c === "email"
      ? demoMail(w === "patient" ? pt.name : requester)
      : w === "patient"
        ? demoPhone(pt.no)
        : demoPhone(sp.id);
  const [contact, setContact] = useState(contactFor("ward", "clinician"));
  const [consent, setConsent] = useState(false);
  const held = !!sp.critical || SMS_HOLD.has(t.id);
  const pick = (c: Channel, w: To) => {
    setChannel(c);
    setTo(w);
    setContact(contactFor(c, w));
    setConsent(false);
  };
  const what =
    who === "clinician"
      ? channel === "ward"
        ? `The full report, to ${requester} on ${sp.from}`
        : `The full report as a PDF, to ${requester}`
      : channel === "app"
        ? held
          ? "A notification that the result is ready. The app shows no values until the clinician has spoken to the patient"
          : "A notification that the result is ready. The app opens the report with its ranges and flags, behind the patient's sign-in"
        : held
          ? "A short note that the result is ready, with no values: the clinician speaks to the patient first"
          : channel === "email"
            ? "The short text, with the report as a PDF"
            : "The short text below, with no diagnosis";
  const needContact = channel !== "ward" && channel !== "app";
  const okContact =
    !needContact ||
    (channel === "email"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
      : /\d{9,}/.test(contact.replace(/\D/g, "")));
  const reason = !okContact
    ? channel === "email"
      ? "Type a valid email address"
      : "Type a phone number with at least 9 digits"
    : who === "patient" && channel !== "app" && !consent
      ? "Record the patient's agreement first"
      : undefined;
  const send = () => {
    const target =
      channel === "ward"
        ? `${requester} · ${sp.from}`
        : `${who === "patient" ? pt.name : requester} · ${contact}`;
    mut((d) =>
      log(
        d,
        me,
        "Reports",
        channel === "ward" ? SENT : `${SENT_BY} ${CHANNEL_WORD[channel]}`,
        `${sp.id} · ${t.name} · to ${target}${who === "patient" ? " · patient agreed" : ""}${held && who === "patient" ? " · values held back" : ""}`,
      ),
    );
    say(
      `Report ${sp.id} sent by ${CHANNEL_WORD[channel]} (demo: logged in the audit trail, nothing left the desk).`,
    );
    onDone();
  };
  return (
    <div className="border-tk-line rounded-panel flex flex-col gap-3 border p-3">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="How">
          {() => (
            <Segments<Channel>
              label="How"
              value={channel}
              onChange={(c) => pick(c, c === "ward" ? "clinician" : c === "app" ? "patient" : to)}
              options={[
                { value: "ward", label: "Ward inbox" },
                { value: "app", label: "Patient app" },
                { value: "whatsapp", label: "WhatsApp" },
                { value: "email", label: "Email" },
                { value: "sms", label: "SMS" },
              ]}
            />
          )}
        </Field>
        {channel !== "ward" && channel !== "app" ? (
          <Field label="To">
            {() => (
              <Segments<To>
                label="To"
                value={to}
                onChange={(w) => pick(channel, w)}
                options={[
                  { value: "clinician", label: "The requester" },
                  { value: "patient", label: "The patient" },
                ]}
              />
            )}
          </Field>
        ) : null}
        {needContact ? (
          <Field
            label={channel === "email" ? "Email address" : "Phone number"}
            hint="Demo contact, invented"
          >
            {(a) => (
              <Input
                {...a}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                inputMode={channel === "email" ? "email" : "tel"}
                className="w-64"
              />
            )}
          </Field>
        ) : null}
      </div>
      <Inset>
        <span className="text-cap text-tk-ink-3">What goes</span>
        <span className="text-ui">{what}</span>
        {who === "patient" ? (
          <span className="text-ui break-words">
            {channel === "app"
              ? held
                ? `${t.name}: your result is ready. Your clinician will talk it through with you.`
                : `Your ${t.name} result from ${HOSPITAL} lab is ready. Tap to see it.`
              : sms}
          </span>
        ) : null}
        {channel === "app" ? (
          <span className="text-cap text-tk-ink-3">
            Linked to {pt.name}&rsquo;s Tether app (demo). Consent was given when the app was
            linked; nothing leaves Tether, and the desk sees when the patient opened it.
          </span>
        ) : null}
        {channel === "whatsapp" ? (
          <span className="text-cap text-tk-ink-3">
            WhatsApp is not the hospital record: the audit trail keeps what was sent, to whom and
            when.
          </span>
        ) : null}
      </Inset>
      {who === "patient" && channel !== "app" ? (
        <Checkbox
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          label={`${pt.name} agreed to get results by ${CHANNEL_WORD[channel]} at this ${channel === "email" ? "address" : "number"}`}
          note="Uganda's Data Protection and Privacy Act 2019 asks for consent before health data is shared"
        />
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="s" onClick={onDone}>
          Cancel
        </Button>
        <Button size="s" tone="primary" disabledReason={reason} onClick={send}>
          Send by {CHANNEL_WORD[channel]}
        </Button>
      </div>
    </div>
  );
}

/* ─── The dialog ──────────────────────────────────────────────────────────────────────────────────── */

const SENT = "Sent the report to the ward";

function ReportDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [paper, setPaper] = useState<Paper>("A4");
  const [sending, setSending] = useState(false);
  const sp = s.specs.find((x) => x.id === id);
  if (!sp) return null;
  const t = test(sp.test);
  const released = sp.stage === "released";
  const sends = s.audit.filter(
    (a) => (a.action === SENT || a.action.startsWith(SENT_BY)) && a.details.startsWith(`${sp.id} `),
  );
  const sms = smsText(s, sp);
  const print = () => {
    mut((d) => {
      d.prints.unshift({
        at: `today ${NOW.time}`,
        what: `Lab report ${sp.id} · ${t.name}`,
        by: me,
      });
      log(d, me, "Reports", "Printed a lab report", `${sp.id} · ${t.name} · ${paper}`);
    });
    say("Report sent to the printer. The print is in the audit trail.");
    try {
      window.print();
    } catch {
      /* A browser without printing still keeps the record. */
    }
  };
  const copy = () => {
    mut((d) => log(d, me, "Reports", "Copied the SMS text of a report", `${sp.id} · ${t.name}`));
    navigator.clipboard?.writeText(sms).then(
      () => say("SMS text copied. No diagnosis is in it."),
      () => say("Copy is blocked in this browser. Select the text under SMS instead."),
    );
  };
  return (
    <FormDialog open wide onClose={onClose} title={`Report · ${t.name} · ${sp.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Segments<Paper>
          label="Paper size"
          value={paper}
          onChange={setPaper}
          options={[
            { value: "A4", label: "A4" },
            { value: "A5", label: "A5" },
          ]}
        />
        <Button
          size="s"
          tone="primary"
          icon={<PrinterIcon {...ICON} className="size-4" />}
          disabledReason={released ? undefined : "Only a released result is printed"}
          onClick={print}
        >
          Print
        </Button>
        <Button
          size="s"
          icon={<SendIcon {...ICON} className="size-4" />}
          disabledReason={released ? undefined : "Only a released result is sent"}
          onClick={() => setSending((x) => !x)}
        >
          Send
        </Button>
        <Button
          size="s"
          icon={<CopyIcon {...ICON} className="size-4" />}
          disabledReason={released ? undefined : "Only a released result is sent"}
          onClick={copy}
        >
          Copy for SMS
        </Button>
      </div>
      {sending && released ? (
        <SendPanel sp={sp} sms={sms} onDone={() => setSending(false)} />
      ) : null}
      {sends.length ? (
        <ul className="text-cap text-tk-ink-3 flex flex-col gap-0.5">
          {sends.map((a, i) => (
            <li key={i} className="flex items-center gap-1.5">
              {a.action.endsWith("Tether app") ? (
                <SmartphoneIcon {...ICON} className="size-3.5" />
              ) : a.action.endsWith("email") ? (
                <MailIcon {...ICON} className="size-3.5" />
              ) : a.action.endsWith("WhatsApp") || a.action.endsWith("SMS") ? (
                <MessageCircleIcon {...ICON} className="size-3.5" />
              ) : (
                <SendIcon {...ICON} className="size-3.5" />
              )}
              {a.action.startsWith(SENT_BY)
                ? a.action.slice("Sent the report ".length)
                : "To the ward"}
              {" · "}
              {a.details.split(" · to ")[1]} · {a.at} · {a.who}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="border-tk-line rounded-panel border p-4">
        <ReportDoc sp={sp} />
      </div>
      <Inset>
        <span className="text-cap text-tk-ink-3">SMS for the patient</span>
        <span className="text-ui break-words select-all">{sms}</span>
        <span className="text-cap text-tk-ink-3">
          {sp.critical || SMS_HOLD.has(t.id)
            ? "Values held back: the clinician speaks to the patient first."
            : "No diagnosis, no advice."}
        </span>
      </Inset>
      {released ? <PrintCopy sp={sp} paper={paper} /> : null}
    </FormDialog>
  );
}

/** The report dialog, opened by `{ kind: "report", id }` from Results or a released specimen on the bench. */
export function ReportDialogs() {
  const { ask, setAsk } = useLab();
  if (ask?.kind !== "report") return null;
  return <ReportDialog key={ask.id} id={ask.id} onClose={() => setAsk(null)} />;
}
