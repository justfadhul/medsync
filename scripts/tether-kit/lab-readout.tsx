/**
 * How a test's results are read, wherever they show: the bench grid, the release dialogs, Results and the register.
 * A numeric result carries its range for the patient's age and sex and a High or Low flag (lab-ranges.ts, the test
 * menu's values in effect), and Critical high or low past a signed limit. A coded result is a word from the test's
 * own list (catalogue proposal, sample); it has no range, and the words the proposal marks abnormal say Abnormal.
 * A result that another result made unnecessary (no species when no parasites are seen) says so and is not stored.
 */
import type { Part, Pt, Spec, Test } from "./lab-data";
import type { RangeEdits } from "./lab-menu-data";
import type { CritHit, Flag, Range } from "./lab-ranges";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";

import { cx, NUM, StatusTag } from "@/components/tether-kit";
import { PTS, test } from "./lab-data";
import { critHit, flagOf, rangeFor } from "./lab-ranges";

/* ─── A test's results and how a value is checked ─────────────────────────────────────────────────── */

/** The results a test gives: its parts, or the test itself as one result. */
export const partsOf = (t: Test): Part[] =>
  t.parts ?? [
    { id: "main", name: t.name, unit: t.unit, dp: t.dp, choices: t.choices, abnormal: t.abnormal },
  ];
/** The values entered so far, by part. */
export const valuesOf = (sp: Spec): Record<string, string> =>
  sp.parts ?? (sp.value ? { main: sp.value } : {});
/** The key a result's range and limits are filed under. */
export const keyOf = (t: Test, p: Part) => (t.parts ? p.id : t.id);
/** Needed now: every result it waits on took one of the answers it waits for. */
export const isNeeded = (p: Part, vals: Record<string, string>) =>
  !p.when || p.when.every(([id, is]) => is.includes(vals[id] ?? ""));
export const neededParts = (t: Test, vals: Record<string, string>) =>
  partsOf(t).filter((p) => isNeeded(p, vals));
/** Strict reading against the catalogue's decimals: typed exactly as the analyser prints it. */
export const numError = (dp: number, v: string) => {
  const t = v.trim();
  if (!t) return undefined;
  const ok = (dp ? new RegExp(`^\\d+\\.\\d{${dp}}$`) : /^\d+$/).test(t);
  return ok
    ? undefined
    : `Type it with ${dp ? `${dp} decimal${dp > 1 ? "s" : ""}` : "no decimals"}`;
};
/** What is wrong with one value: a number against its decimals, a word against the test's list. */
export const cellError = (p: Part, v: string) =>
  p.choices
    ? v.trim() && !p.choices.includes(v)
      ? "Choose a word from the list"
      : undefined
    : numError(p.dp, v);
/** The first needed result still empty or wrong. */
export const firstGap = (t: Test, vals: Record<string, string>) =>
  neededParts(t, vals).find((p) => !(vals[p.id] ?? "").trim() || cellError(p, vals[p.id]!));
/** Every needed result typed or picked, and read cleanly. */
export const allClean = (t: Test, vals: Record<string, string>) => !firstGap(t, vals);
/** Only what is needed, trimmed: what is stored. */
export const keepNeeded = (t: Test, vals: Record<string, string>) =>
  Object.fromEntries(neededParts(t, vals).map((p) => [p.id, (vals[p.id] ?? "").trim()]));

/* ─── Reading the values against ranges, limits and the abnormal words ─────────────────────────────── */

export interface Read {
  p: Part;
  v: string;
  need: boolean;
  /** Numeric results only. */
  range?: Range;
  flag: Flag | null;
  crit: CritHit | null;
  /** A coded word the catalogue proposal marks abnormal. */
  abn: boolean;
}
export function readOf(t: Test, pt: Pt, vals: Record<string, string>, edits?: RangeEdits): Read[] {
  return partsOf(t).map((p) => {
    const v = vals[p.id] ?? "";
    const need = isNeeded(p, vals);
    if (p.choices)
      return { p, v, need, flag: null, crit: null, abn: !!v && !!p.abnormal?.includes(v) };
    const range = rangeFor(keyOf(t, p), pt, p.dp, edits);
    return {
      p,
      v,
      need,
      range,
      flag: flagOf(v, range),
      crit: critHit(keyOf(t, p), v, edits),
      abn: false,
    };
  });
}
export const readSpec = (sp: Spec, edits?: RangeEdits) =>
  readOf(test(sp.test), PTS[sp.pt]!, valuesOf(sp), edits);
/** Out of range, past a limit, or an abnormal word. */
export const flagged = (r: Read) =>
  r.need && (!!r.crit || r.abn || r.flag === "high" || r.flag === "low");
/** The flag in words, for a snapshot line. */
export const flagWord = (r: Read) =>
  r.crit === "high"
    ? "Critical high"
    : r.crit === "low"
      ? "Critical low"
      : r.abn
        ? "Abnormal"
        : r.flag === "high"
          ? "High"
          : r.flag === "low"
            ? "Low"
            : r.flag === "in"
              ? "In range"
              : r.p.choices
                ? "None (a word result)"
                : "None";
/** A value with its unit, as one string. */
export const valueWord = (r: Pick<Read, "p" | "v">) =>
  r.v ? `${r.v}${r.p.unit && !r.p.choices ? ` ${r.p.unit}` : ""}` : "Not entered";

/* ─── Cells ───────────────────────────────────────────────────────────────────────────────────────── */

export function RangeCell({
  r,
  coded,
  inline,
}: {
  r?: Range;
  coded?: boolean;
  /** Range and its band on one line, for compact tables. */
  inline?: boolean;
}) {
  if (coded || !r) return <span className="text-tk-ink-3">Word result</span>;
  const has = r.lo !== undefined || r.hi !== undefined;
  return (
    <span
      className={cx("flex", inline ? "flex-wrap gap-x-1.5" : "flex-col")}
      title={r.source || undefined}
    >
      <span className={cx(has ? "text-tk-ink-2" : "text-tk-ink-3", NUM)}>{r.text}</span>
      {r.band ? <span className="text-tk-ink-3">{r.band}</span> : null}
    </span>
  );
}

export function FlagCell({
  f,
  crit,
  abn,
}: {
  f: Flag | null;
  crit?: CritHit | null;
  abn?: boolean;
}) {
  if (crit === "high")
    return (
      <StatusTag tone="critical" icon={ArrowUpIcon}>
        Critical high
      </StatusTag>
    );
  if (crit === "low")
    return (
      <StatusTag tone="critical" icon={ArrowDownIcon}>
        Critical low
      </StatusTag>
    );
  if (abn) return <StatusTag tone="caution">Abnormal</StatusTag>;
  if (f === "high")
    return (
      <StatusTag tone="caution" icon={ArrowUpIcon}>
        High
      </StatusTag>
    );
  if (f === "low")
    return (
      <StatusTag tone="caution" icon={ArrowDownIcon}>
        Low
      </StatusTag>
    );
  if (f === "in") return <span className="text-tk-ink-3">In range</span>;
  return <span className="text-tk-ink-3">—</span>;
}

/**
 * Every result of a specimen as a compact table on a white panel: result, value with its unit, reference range,
 * flag. On a narrow screen the range moves under the name, so nothing scrolls sideways.
 */
export function ResultList({ reads }: { reads: Read[] }) {
  const TH = "text-cap text-tk-ink-3 px-2.5 py-1.5 text-left font-medium";
  return (
    <div className="border-tk-line bg-tk-surface rounded-panel @container overflow-hidden border">
      <table className="w-full border-collapse">
        <thead className="border-tk-line border-b">
          <tr>
            <th scope="col" className={TH}>
              Result
            </th>
            <th scope="col" className={cx(TH, "text-right")}>
              Value
            </th>
            <th scope="col" className={cx(TH, "hidden @md:table-cell")}>
              Reference
            </th>
            <th scope="col" className={TH}>
              Flag
            </th>
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {reads
            .filter((r) => r.need)
            .map((r) => (
              <tr key={r.p.id} className="align-top">
                <th scope="row" className="text-ui text-tk-ink px-2.5 py-1 text-left font-normal">
                  <span className="flex flex-col">
                    {r.p.name}
                    <span className="text-cap @md:hidden">
                      <RangeCell r={r.range} coded={!!r.p.choices} inline />
                    </span>
                  </span>
                </th>
                <td className={cx("text-ui text-tk-ink px-2.5 py-1 text-right font-semibold", NUM)}>
                  {r.v || <span className="text-cap text-tk-ink-3 font-normal">Not entered</span>}
                  {r.v && r.p.unit && !r.p.choices ? (
                    <span className="text-cap text-tk-ink-3 font-normal"> {r.p.unit}</span>
                  ) : null}
                </td>
                <td className="text-cap hidden px-2.5 py-1 @md:table-cell">
                  <RangeCell r={r.range} coded={!!r.p.choices} inline />
                </td>
                <td className="text-cap px-2.5 py-1">
                  <FlagCell f={r.flag} crit={r.crit} abn={r.abn} />
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * One line for a specimen in a table: a single result with its unit and flag; for a test with several results,
 * how many there are and the ones flagged, by name.
 */
export function ResultSummary({
  reads,
  align = "start",
}: {
  reads: Read[];
  align?: "start" | "end";
}) {
  const shown = reads.filter((r) => r.need);
  const one = shown.length === 1 ? shown[0]! : null;
  const flags = shown.filter(flagged);
  const box = cx(
    "flex min-w-0 flex-col gap-1",
    align === "end" ? "items-end text-right" : "items-start",
  );
  if (one)
    return (
      <span className={box}>
        <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
          {one.v || <span className="text-cap text-tk-ink-3 font-normal">Not entered</span>}
          {one.v && one.p.unit && !one.p.choices ? (
            <span className="text-cap text-tk-ink-3 font-normal"> {one.p.unit}</span>
          ) : null}
        </span>
        {flagged(one) ? <FlagCell f={one.flag} crit={one.crit} abn={one.abn} /> : null}
      </span>
    );
  return (
    <span className={box}>
      <span className="text-cap text-tk-ink-2">
        {shown.length} results · {flags.length ? `${flags.length} flagged` : "none flagged"}
      </span>
      {flags.slice(0, 3).map((r) => (
        <span key={r.p.id} className="flex flex-wrap items-center gap-1.5">
          <span className={cx("text-cap text-tk-ink", NUM)}>
            {r.p.choices ? `${r.p.name}: ${r.v}` : `${r.p.name} ${valueWord(r)}`}
          </span>
          <FlagCell f={r.flag} crit={r.crit} abn={r.abn} />
        </span>
      ))}
      {flags.length > 3 ? (
        <span className="text-cap text-tk-ink-3">and {flags.length - 3} more</span>
      ) : null}
    </span>
  );
}
