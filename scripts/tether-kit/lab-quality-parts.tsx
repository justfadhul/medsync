/**
 * Parts only Quality draws: the Levey-Jennings chart (mean and ±1, 2 and 3 SD lines, each labelled; the rule that
 * fired written on its point; a rejected run drawn as a square, a warning as a ring, so shape and word carry the
 * state, never colour), a table that sorts, selects and opens a panel under a row, a rule-by-rule check, an EQA
 * z-score strip and the steps of a nonconformity. Lines are thin and in ink.
 */
import type { EqaSample, LabState, Nc, QcPlan, QcRun } from "./lab-data";
import type { RuleId, ZBand } from "./lab-westgard";
import type { ReactNode } from "react";
import { Fragment, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  CircleIcon,
} from "lucide-react";

import { ChartReadout, cx, FOCUS, ICON, NUM, StatusTag } from "@/components/tether-kit";
import { qcHeld, runsInOrder, test } from "./lab-data";
import { RULE_WORD, zBand } from "./lab-westgard";

/* ─── Small words ─────────────────────────────────────────────────────────────────────────────────── */

/** Day of the month for a run, counted back from Friday 11 December. */
export const dom = (day: number) => {
  const d = 11 - day;
  return d > 0 ? `${d}` : `${30 + d}`;
};
export const runDay = (r: QcRun) => (r.day === 0 ? `Today ${r.at}` : `${dom(r.day)} Dec ${r.at}`);
/** A position in SD, signed: "+2.4 SD". */
export const z2 = (z: number) => `${z > 0 ? "+" : z < 0 ? "−" : ""}${Math.abs(z).toFixed(1)} SD`;
/** The value a run typed for a level, or the one its SD position stands for, in the test's unit. */
export const runValue = (plan: QcPlan, r: QcRun, i: number) => {
  const t = test(plan.test);
  const v = r.values?.[i] ?? plan.levels[i]!.mean + (r.z[i] ?? 0) * plan.levels[i]!.sd;
  return `${v.toFixed(t.dp)} ${t.unit}`;
};

/* ─── The hold and EQA scores ─────────────────────────────────────────────────────────────────────── */

/** Results waiting at the QC gate for a test: to verify or release, held, not overridden. */
export const heldSpecs = (s: LabState, testId: string) =>
  s.specs.filter(
    (x) =>
      x.test === testId &&
      (x.stage === "verify" || x.stage === "release") &&
      qcHeld(s, x.test) &&
      !x.qcOverride,
  );

/** The z of a scored EQA sample, when the scheme gave an assigned value and an SD. */
export const sampleZ = (x: EqaSample) =>
  x.ours !== undefined && x.assigned !== undefined && x.sdpa
    ? Math.round(((x.ours - x.assigned) / x.sdpa) * 100) / 100
    : undefined;
export const sampleBand = (x: EqaSample): ZBand | undefined => {
  const z = sampleZ(x);
  return z !== undefined ? zBand(z) : x.grade;
};
const BAND_WORD: Record<ZBand, string> = {
  acceptable: "Acceptable",
  questionable: "Questionable",
  unacceptable: "Unacceptable",
};
/** An EQA score is a result's state: green only when acceptable, amber otherwise, always with the word. */
export function BandTag({ band }: { band: ZBand }) {
  return band === "acceptable" ? (
    <StatusTag tone="ok">{BAND_WORD[band]}</StatusTag>
  ) : (
    <StatusTag tone="caution">{BAND_WORD[band]}</StatusTag>
  );
}

/* ─── The Levey-Jennings chart ────────────────────────────────────────────────────────────────────── */

const LINES = [
  { k: 3, dash: undefined, w: 1 },
  { k: 2, dash: "5 3", w: 1 },
  { k: 1, dash: "1 3", w: 1 },
] as const;

/**
 * One level of one plan over its last `count` runs, in SD from the target. `extra` adds a run not yet recorded (the
 * run dialog's preview). Points beyond ±4 SD sit on the edge with their value written.
 */
export function LjChart({
  plan,
  level,
  runs,
  extra,
  count = 20,
  height = 196,
}: {
  plan: QcPlan;
  level: number;
  runs: readonly QcRun[];
  extra?: QcRun;
  count?: number;
  height?: number;
}) {
  const t = test(plan.test);
  const lv = plan.levels[level]!;
  const pts = [...runsInOrder(runs, plan.id), ...(extra ? [extra] : [])]
    .filter((r) => r.z[level] !== undefined)
    .slice(-count);
  const W = 640;
  const pad = { l: 48, r: 64, t: 18, b: 22 };
  const span = 4;
  const x = (i: number) =>
    pad.l +
    (pts.length > 1 ? (i * (W - pad.l - pad.r)) / (pts.length - 1) : (W - pad.l - pad.r) / 2);
  const y = (v: number) =>
    pad.t + ((height - pad.t - pad.b) * (span - Math.max(-span, Math.min(span, v)))) / (2 * span);
  const val = (k: number) => (lv.mean + k * lv.sd).toFixed(t.dp);
  const lotAt = (r: QcRun) => r.lots?.[level] ?? lv.lot;
  const label = `Levey-Jennings chart, ${t.name} level ${level + 1}, lot ${lv.lot}: target ${val(0)} ${t.unit}, SD ${lv.sd.toFixed(t.dp)} (invented for the demo). ${pts.length} runs.`;
  const ruleOf = (r: QcRun) =>
    r.status === "passed" || (r.on && !r.on.includes(level)) ? null : r.rule;
  return (
    <figure className="relative m-0 min-w-0">
      {pts.length ? (
        <ChartReadout
          label={`Read ${t.name} level ${level + 1}`}
          points={pts.map((r, i) => ({
            x: x(i) / W,
            y: y(r.z[level]!) / height,
            at: r === extra ? "This run" : runDay(r),
            text: `${runValue(plan, r, level)}, ${z2(r.z[level]!)}${ruleOf(r) ? `, ${r.status === "failed" ? "rejected" : "warning"} ${ruleOf(r)}` : ""}`,
          }))}
        />
      ) : null}
      <svg
        viewBox={`0 0 ${W} ${height}`}
        role="img"
        aria-label={label}
        className="block h-auto w-full"
      >
        <line
          x1={pad.l}
          x2={W - pad.r}
          y1={y(0)}
          y2={y(0)}
          className="stroke-tk-ink-2"
          strokeWidth="1"
        />
        <text x={pad.l - 6} y={y(0) + 3} textAnchor="end" className="fill-tk-ink-2 text-micro">
          Mean
        </text>
        <text x={W - pad.r + 6} y={y(0) + 3} className={cx("fill-tk-ink-2 text-micro", NUM)}>
          {val(0)}
        </text>
        {LINES.flatMap((l) =>
          [1, -1].map((sgn) => (
            <g key={`${l.k}${sgn}`}>
              <line
                x1={pad.l}
                x2={W - pad.r}
                y1={y(l.k * sgn)}
                y2={y(l.k * sgn)}
                className={l.k === 1 ? "stroke-tk-line" : "stroke-tk-ink-4"}
                strokeWidth={l.w}
                strokeDasharray={l.dash}
              />
              <text
                x={pad.l - 6}
                y={y(l.k * sgn) + 3}
                textAnchor="end"
                className={cx("fill-tk-ink-3 text-micro", NUM)}
              >
                {sgn > 0 ? "+" : "−"}
                {l.k} SD
              </text>
              {l.k > 1 ? (
                <text
                  x={W - pad.r + 6}
                  y={y(l.k * sgn) + 3}
                  className={cx("fill-tk-ink-3 text-micro", NUM)}
                >
                  {val(l.k * sgn)}
                </text>
              ) : null}
            </g>
          )),
        )}
        {pts.map((r, i) =>
          i > 0 && lotAt(r) !== lotAt(pts[i - 1]!) ? (
            <g key={`lot${r.id}`}>
              <line
                x1={x(i) - 6}
                x2={x(i) - 6}
                y1={pad.t - 6}
                y2={height - pad.b}
                className="stroke-tk-ink-3"
                strokeDasharray="2 2"
              />
              <text x={x(i) - 3} y={pad.t - 8} className="fill-tk-ink-2 text-micro">
                Lot {lotAt(r)}
              </text>
            </g>
          ) : null,
        )}
        {pts.length > 1 ? (
          <polyline
            points={pts.map((r, i) => `${x(i)},${y(r.z[level]!)}`).join(" ")}
            fill="none"
            className="stroke-tk-ink-2"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        ) : null}
        {pts.map((r, i) => {
          const v = r.z[level]!;
          const cx0 = x(i);
          const cy0 = y(v);
          const rule = ruleOf(r);
          const off = Math.abs(v) > span;
          return (
            <g key={r.id}>
              {r.status === "failed" ? (
                <rect
                  x={cx0 - 4}
                  y={cy0 - 4}
                  width="8"
                  height="8"
                  className="fill-tk-ink stroke-tk-surface"
                  strokeWidth="1.5"
                />
              ) : r.status === "warning" ? (
                <circle
                  cx={cx0}
                  cy={cy0}
                  r="4"
                  className="fill-tk-surface stroke-tk-ink"
                  strokeWidth="1.75"
                />
              ) : (
                <circle
                  cx={cx0}
                  cy={cy0}
                  r="2.75"
                  className="fill-tk-ink stroke-tk-surface"
                  strokeWidth="1.25"
                />
              )}
              {r === extra ? (
                <circle
                  cx={cx0}
                  cy={cy0}
                  r="8"
                  fill="none"
                  className="stroke-tk-ink-3"
                  strokeDasharray="2 2"
                />
              ) : null}
              {rule || off ? (
                <text
                  x={cx0}
                  y={v >= 0 ? cy0 - 8 : cy0 + 15}
                  textAnchor={i > pts.length - 3 ? "end" : "middle"}
                  className={cx("fill-tk-ink text-micro font-semibold", NUM)}
                >
                  {[rule, off ? z2(v) : null].filter(Boolean).join(" · ")}
                </text>
              ) : null}
            </g>
          );
        })}
        {pts.map((r, i) =>
          i % 4 === pts.length % 4 || i === pts.length - 1 ? (
            <text
              key={`d${r.id}`}
              x={x(i)}
              y={height - 6}
              textAnchor="middle"
              className={cx("fill-tk-ink-3 text-micro", NUM)}
            >
              {r === extra ? "Now" : r.day === 0 ? "Today" : dom(r.day)}
            </text>
          ) : null,
        )}
      </svg>
      <figcaption className="text-cap text-tk-ink-3 flex flex-wrap gap-x-3 gap-y-0.5">
        <span>
          Target {val(0)} {t.unit} · SD {lv.sd.toFixed(t.dp)} · lot {lv.lot} · invented for the demo
        </span>
        <span className="inline-flex items-center gap-1">
          <span aria-hidden className="bg-tk-ink inline-block size-2" /> rejected
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            aria-hidden
            className="border-tk-ink inline-block size-2 rounded-full border-[1.5px]"
          />{" "}
          warning
        </span>
      </figcaption>
    </figure>
  );
}

/* ─── The rule check ──────────────────────────────────────────────────────────────────────────────── */

/** Each of the plan's rules, broken or clear, and whether it rejects or warns. */
export function RuleCheck({
  plan,
  broken,
}: {
  plan: QcPlan;
  broken: readonly { rule: RuleId; why: string }[] | null;
}) {
  const rules = [...plan.warns, ...plan.rejects];
  return (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {rules.map((r) => {
        const b = broken?.find((x) => x.rule === r);
        const rejects = plan.rejects.includes(r);
        return (
          <li key={r} className="flex items-start gap-2 py-1.5">
            <span className={cx("text-ui text-tk-ink w-11 shrink-0 font-semibold", NUM)}>{r}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-cap text-tk-ink-2">{b ? b.why : RULE_WORD[r]}</span>
            </span>
            {broken === null ? (
              <span className="text-cap text-tk-ink-4">Not checked</span>
            ) : b ? (
              <StatusTag tone="caution">{rejects ? "Broken: rejects" : "Broken: warns"}</StatusTag>
            ) : (
              <span className="text-cap text-tk-ink-3 inline-flex items-center gap-1">
                <CheckIcon {...ICON} className="size-3.5" />
                Clear
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ─── An EQA z-score on a strip ───────────────────────────────────────────────────────────────────── */

/** z from −4 to +4 with marks at ±2 and ±3; the point is a dot, its value written beside it. */
export function ZStrip({ z, label }: { z: number; label: string }) {
  const W = 120;
  const H = 18;
  const x = (v: number) => 4 + ((Math.max(-4, Math.min(4, v)) + 4) * (W - 8)) / 8;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-[18px] w-[120px]">
      <line x1={x(-4)} x2={x(4)} y1={H / 2} y2={H / 2} className="stroke-tk-line" />
      {[-3, -2, 0, 2, 3].map((k) => (
        <line
          key={k}
          x1={x(k)}
          x2={x(k)}
          y1={k === 0 ? 4 : Math.abs(k) === 2 ? 5 : 3}
          y2={k === 0 ? H - 4 : Math.abs(k) === 2 ? H - 5 : H - 3}
          className={k === 0 ? "stroke-tk-ink-3" : "stroke-tk-ink-4"}
          strokeDasharray={Math.abs(k) === 2 ? "2 1" : undefined}
        />
      ))}
      <circle
        cx={x(z)}
        cy={H / 2}
        r="3.5"
        className="fill-tk-ink stroke-tk-surface"
        strokeWidth="1.25"
      />
    </svg>
  );
}

/* ─── A nonconformity's steps ─────────────────────────────────────────────────────────────────────── */

export type NcStep = "recorded" | "cause" | "actions" | "effective" | "closed";
export const NC_STEP_WORD: Record<NcStep, string> = {
  recorded: "Recorded",
  cause: "Cause found",
  actions: "Actions done",
  effective: "Checked effective",
  closed: "Closed",
};
/** How far it has come: the last step reached. */
export function ncStep(n: Nc): NcStep {
  if (n.status === "closed") return "closed";
  if (n.verify?.effective) return "effective";
  if (n.cause && n.actions.length && n.actions.every((a) => a.done)) return "actions";
  if (n.cause) return "cause";
  return "recorded";
}
/** What waits next, in words. */
export const ncNext = (n: Nc): string => {
  const st = ncStep(n);
  if (st === "recorded") return "Find the cause";
  if (st === "cause") return n.actions.length ? "Finish the actions" : "Add a corrective action";
  if (st === "actions")
    return n.verify && !n.verify.effective ? "Not effective: act again" : "Check it worked";
  if (st === "effective") return "Close";
  return "Closed";
};

export function NcSteps({ nc }: { nc: Nc }) {
  const order: NcStep[] = ["recorded", "cause", "actions", "effective", "closed"];
  const at = order.indexOf(ncStep(nc));
  return (
    <ol
      aria-label="Steps"
      className="m-0 flex list-none flex-wrap items-center gap-x-1 gap-y-1 p-0"
    >
      {order.map((s, i) => (
        <li key={s} className="flex items-center gap-1">
          <span
            aria-current={i === at + 1 ? "step" : undefined}
            className={cx(
              "text-cap rounded-ctl inline-flex h-6 items-center gap-1 px-2",
              i <= at
                ? "bg-tk-sunk text-tk-ink"
                : i === at + 1
                  ? "border-tk-ink text-tk-ink border"
                  : "text-tk-ink-3",
            )}
          >
            {i <= at ? (
              <CheckIcon {...ICON} className="size-3" />
            ) : (
              <CircleIcon {...ICON} className="size-2.5" />
            )}
            {NC_STEP_WORD[s]}
            <span className="sr-only">{i <= at ? ", done" : i === at + 1 ? ", next" : ""}</span>
          </span>
          {i < order.length - 1 ? (
            <ChevronRightIcon {...ICON} className="text-tk-ink-4 size-3" />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/* ─── A table that sorts, selects and opens a row's panel ─────────────────────────────────────────── */

export interface QCol<T> {
  key: string;
  head: string;
  cell: (row: T) => ReactNode;
  /** Gives the header a sort button. */
  sort?: (a: T, b: T) => number;
  right?: boolean;
  /** Shown from this container width up; narrower screens keep the first column. */
  wide?: boolean;
}

const HOVER =
  "hover:bg-tk-hover ease-tk transition-colors duration-100 motion-reduce:transition-none";

/**
 * The working table of a Quality view: a toolbar slot (search and filters), sortable headers, a check box per row
 * with bulk actions over the chosen rows, and a panel that opens under a row. On a phone only the first column,
 * the box and the chevron stay, so nothing scrolls sideways.
 */
export function QTable<T>({
  label,
  cols,
  rows,
  rowKey,
  peek,
  open,
  onOpen,
  empty,
  toolbar,
  sortBy,
  select,
  count,
}: {
  label: string;
  cols: readonly QCol<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  peek: (row: T) => ReactNode;
  open: string | null;
  onOpen: (key: string | null) => void;
  empty: ReactNode;
  toolbar?: ReactNode;
  sortBy?: { key: string; dir: 1 | -1 };
  select?: {
    chosen: ReadonlySet<string>;
    onChange: (next: Set<string>) => void;
    bulk: (keys: string[]) => ReactNode;
    noun: [string, string];
  };
  /** "4 of 7 plans": what the filters left, said under the toolbar. */
  count?: string;
}) {
  const [sort, setSort] = useState(sortBy ?? null);
  const shown = useMemo(() => {
    const c = sort ? cols.find((x) => x.key === sort.key) : null;
    return c?.sort ? [...rows].sort((a, b) => c.sort!(a, b) * sort!.dir) : rows;
  }, [rows, cols, sort]);
  const keys = shown.map(rowKey);
  const chosen = select ? keys.filter((k) => select.chosen.has(k)) : [];
  const span = cols.length + 1 + (select ? 1 : 0);
  const hide = (c: QCol<T>) => (c.wide ? "hidden @3xl:table-cell" : undefined);
  const tick = (k: string, on: boolean) => {
    const next = new Set(select!.chosen);
    if (on) next.add(k);
    else next.delete(k);
    select!.onChange(next);
  };
  return (
    <div className="border-tk-line bg-tk-surface rounded-panel @container min-w-0 overflow-hidden border">
      {toolbar ? (
        <div className="border-tk-line flex flex-col gap-2 border-b px-3 py-2.5">{toolbar}</div>
      ) : null}
      {select && chosen.length ? (
        <div className="border-tk-accent-line bg-tk-accent-tint flex min-h-10 flex-wrap items-center gap-2 border-b px-3 py-1.5">
          <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
            {chosen.length} {chosen.length === 1 ? select.noun[0] : select.noun[1]} chosen
          </span>
          {select.bulk(chosen)}
          <button
            type="button"
            onClick={() => select.onChange(new Set())}
            className={cx(
              "text-cap text-tk-ink-2 rounded-mark ml-auto underline underline-offset-2",
              FOCUS,
            )}
          >
            Clear
          </button>
        </div>
      ) : count ? (
        <div
          className="text-cap text-tk-ink-3 border-tk-line border-b px-3 py-1.5"
          aria-live="polite"
        >
          {count}
        </div>
      ) : null}
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-tk-sunk border-tk-line border-b">
          <tr>
            {select ? (
              <th scope="col" className="w-9 pl-3 text-left">
                <input
                  type="checkbox"
                  aria-label={`Choose every ${select.noun[0]} shown`}
                  checked={chosen.length === keys.length && keys.length > 0}
                  onChange={(e) => select.onChange(new Set(e.target.checked ? keys : []))}
                  className={cx("accent-tk-accent size-4 align-middle", FOCUS)}
                />
              </th>
            ) : null}
            {cols.map((c) => {
              const on = sort?.key === c.key;
              const I = on ? (sort!.dir === 1 ? ArrowUpIcon : ArrowDownIcon) : ChevronsUpDownIcon;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                  className={cx(
                    "text-cap text-tk-ink-3 px-3 py-2 font-medium",
                    c.right ? "text-right" : "text-left",
                    hide(c),
                  )}
                >
                  {c.sort ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSort(
                          on
                            ? { key: c.key, dir: sort!.dir === 1 ? -1 : 1 }
                            : { key: c.key, dir: 1 },
                        )
                      }
                      className={cx(
                        "rounded-mark hover:text-tk-ink inline-flex items-center gap-1",
                        FOCUS,
                      )}
                    >
                      {c.head}
                      <I {...ICON} className="size-3" />
                    </button>
                  ) : (
                    c.head
                  )}
                </th>
              );
            })}
            <th scope="col" className="w-8">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => {
            const k = rowKey(r);
            const on = open === k;
            return (
              <Fragment key={k}>
                <tr
                  onClick={() => onOpen(on ? null : k)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpen(on ? null : k);
                    }
                  }}
                  tabIndex={0}
                  aria-expanded={on}
                  className={cx(
                    "border-tk-line group cursor-pointer border-b last:border-b-0",
                    HOVER,
                    on && "bg-tk-sunk",
                    select?.chosen.has(k) && !on && "bg-tk-accent-tint",
                    FOCUS,
                  )}
                >
                  {select ? (
                    <td className="w-9 pl-3 align-top" onClick={(e) => e.stopPropagation()}>
                      <span className="flex h-10 items-start pt-3">
                        <input
                          type="checkbox"
                          aria-label={`Choose ${k}`}
                          checked={select.chosen.has(k)}
                          onChange={(e) => tick(k, e.target.checked)}
                          className={cx("accent-tk-accent size-4", FOCUS)}
                        />
                      </span>
                    </td>
                  ) : null}
                  {cols.map((c) => (
                    <td
                      key={c.key}
                      className={cx(
                        "text-ui text-tk-ink-2 px-3 py-2.5 align-top",
                        c.right && cx("text-right", NUM),
                        hide(c),
                      )}
                    >
                      {c.cell(r)}
                    </td>
                  ))}
                  <td className="pt-3 pr-3 align-top">
                    <ChevronRightIcon
                      {...ICON}
                      className={cx(
                        "text-tk-ink-4 group-hover:text-tk-ink-2 ease-tk size-4 transition-transform duration-150 motion-reduce:transition-none",
                        on && "rotate-90",
                      )}
                    />
                  </td>
                </tr>
                {on ? (
                  <tr className="border-tk-line border-b">
                    <td colSpan={span} className="bg-tk-sunk p-0">
                      <div className="flex min-w-0 flex-col gap-4 p-3 @3xl:p-4">{peek(r)}</div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
          {shown.length === 0 ? (
            <tr>
              <td colSpan={span} className="p-0">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
