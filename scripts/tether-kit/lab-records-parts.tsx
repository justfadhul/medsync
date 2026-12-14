"use client";

/**
 * Parts the Register and Reports pages share: the period picker over the register's days, a compact table that
 * folds into cards on a phone and sorts by its headers, a thin column chart on one axis, and the printed sheet
 * a report or a day's register goes out on.
 */
import type { DateRange } from "@/components/tether-kit";
import type { ReactNode } from "react";

import { cx, DataTable, DateRangePicker, NUM, ONE_LINE } from "@/components/tether-kit";
import { FilterChip } from "./desk-parts";
import { HOSPITAL } from "./lab-data";
import { addDays, TODAY } from "./lab-hmis-data";
import { dayLabel, dayShort } from "./lab-register-data";

/* ─── Periods ─────────────────────────────────────────────────────────────────────────────────────── */

export type Period = "today" | "yesterday" | "7d" | "month" | "last" | "3m" | "pick";
export const PERIOD_WORD: Record<Period, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  month: "This month",
  last: "Last month",
  "3m": "Last 3 months",
  pick: "Pick dates",
};
/** The first day the demo's register holds. */
export const FIRST_DAY = "2026-10-01";

export interface Span {
  from: string;
  to: string;
  /** "5 to 11 Dec 2026". */
  line: string;
  /** Days before the register's first day, said so a short count is not read as a quiet month. */
  before: boolean;
}
export function spanOf(p: Period, range: DateRange): Span | null {
  const [from, to] =
    p === "today"
      ? [TODAY, TODAY]
      : p === "yesterday"
        ? [addDays(TODAY, -1), addDays(TODAY, -1)]
        : p === "7d"
          ? [addDays(TODAY, -6), TODAY]
          : p === "month"
            ? [`${TODAY.slice(0, 7)}-01`, TODAY]
            : p === "last"
              ? ["2026-11-01", "2026-11-30"]
              : p === "3m"
                ? ["2026-09-01", "2026-11-30"]
                : [range.from, range.to || range.from];
  if (!from) return null;
  return {
    from,
    to,
    line:
      from === to
        ? `${dayLabel(from)} ${from.slice(0, 4)}`
        : `${dayShort(from).replace(/ \d{4}$/, "")} to ${dayShort(to)}`,
    before: from < FIRST_DAY,
  };
}

export function PeriodPick({
  value,
  onChange,
  range,
  onRange,
  only,
}: {
  value: Period;
  onChange: (p: Period) => void;
  range: DateRange;
  onRange: (r: DateRange) => void;
  only?: readonly Period[];
}) {
  const keys = only ?? (Object.keys(PERIOD_WORD) as Period[]);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Period" className="flex flex-wrap gap-1.5">
        {keys.map((k) => (
          <FilterChip key={k} label={PERIOD_WORD[k]} on={value === k} onClick={() => onChange(k)} />
        ))}
      </div>
      {value === "pick" ? (
        <div className="flex max-w-sm flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Days</span>
          <DateRangePicker
            label="Period"
            placeholder="Choose the days"
            value={range}
            onChange={onRange}
            today={TODAY}
            max={TODAY}
          />
        </div>
      ) : null}
    </div>
  );
}

/* ─── A report's table: the same rows on screen, in the CSV and on paper ──────────────────────────── */

export interface RCol {
  head: string;
  /** Numbers and times: right-aligned, sorted as numbers. */
  num?: boolean;
}
export interface RTableData {
  key: string;
  title: string;
  cols: readonly RCol[];
  rows: readonly (readonly (string | number)[])[];
  /** Said under the table: the stated basis or why a cell is empty. */
  foot?: string;
}
const sortVal = (v: string | number) => {
  if (typeof v === "number") return v;
  const n = Number.parseFloat(v.replace(/[, %]/g, ""));
  return Number.isFinite(n) ? n : Number.NEGATIVE_INFINITY;
};

/** A white-surface table with its heading: sortable headers; on a phone each row becomes a labelled card. */
export function RTable({ t, empty }: { t: RTableData; empty?: string }) {
  type Row = { i: number; r: readonly (string | number)[] };
  const rows: Row[] = t.rows.map((r, i) => ({ i, r }));
  return (
    <section className="flex min-w-0 flex-col gap-1.5" aria-label={t.title}>
      <h3 className="text-cap text-tk-ink-2 m-0 font-medium">{t.title}</h3>
      <div className="border-tk-line bg-tk-surface rounded-panel min-w-0 overflow-hidden border">
        <DataTable<Row>
          label={t.title}
          rows={rows}
          rowKey={(x) => `${t.key}-${x.i}`}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-6 text-center">
              {empty ?? "No data for this period."}
            </p>
          }
          columns={t.cols.map((c, ci) => ({
            key: `c${ci}`,
            head: c.head,
            primary: ci === 0,
            align: c.num ? ("right" as const) : undefined,
            sort: (a: Row, b: Row) =>
              c.num
                ? sortVal(a.r[ci]!) - sortVal(b.r[ci]!)
                : String(a.r[ci]).localeCompare(String(b.r[ci])),
            cell: (x: Row) => {
              const v = x.r[ci]!;
              return ci === 0 ? (
                <span className="text-tk-ink">{v}</span>
              ) : (
                <span className={cx(c.num ? "text-tk-ink" : "text-tk-ink-2", c.num && NUM)}>
                  {typeof v === "number" ? v.toLocaleString("en-GB") : v}
                </span>
              );
            },
          }))}
        />
      </div>
      {t.foot ? <span className="text-cap text-tk-ink-3">{t.foot}</span> : null}
    </section>
  );
}

/* ─── A thin column chart on one axis ─────────────────────────────────────────────────────────────── */

/**
 * One series as thin ink columns over a baseline, the largest labelled; labels under the axis at the ends and
 * at `every`. No gridlines and no legend. A table always sits beside it with the numbers.
 */
export function Columns({
  label,
  bars,
  every = 1,
  unit,
}: {
  label: string;
  bars: readonly { key: string; label: string; value: number }[];
  every?: number;
  unit: string;
}) {
  const W = 600;
  const H = 96;
  const top = Math.max(1, ...bars.map((b) => b.value));
  const step = W / Math.max(1, bars.length);
  const bw = Math.max(2, Math.min(14, step * 0.55));
  const peak = bars.reduce((m, b, i) => (b.value > bars[m]!.value ? i : m), 0);
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-1">
      <svg
        role="img"
        aria-label={`${label}. Highest ${bars[peak]?.value ?? 0} ${unit}, ${bars[peak]?.label ?? ""}.`}
        viewBox={`0 0 ${W} ${H + 18}`}
        preserveAspectRatio="none"
        className="text-tk-ink-2 h-28 w-full"
      >
        {bars.map((b, i) => {
          const h = (b.value / top) * (H - 14);
          return (
            <rect
              key={b.key}
              x={i * step + (step - bw) / 2}
              y={H - h}
              width={bw}
              height={Math.max(b.value ? 1 : 0, h)}
              rx={1}
              className={i === peak ? "fill-tk-ink" : "fill-current"}
            >
              <title>{`${b.label}: ${b.value} ${unit}`}</title>
            </rect>
          );
        })}
        <line x1={0} x2={W} y1={H + 0.5} y2={H + 0.5} className="stroke-tk-line" />
      </svg>
      <div className={cx("text-micro text-tk-ink-3 relative h-4", NUM)} aria-hidden>
        {bars.map((b, i) =>
          i === 0 || i === bars.length - 1 || i % every === 0 ? (
            <span
              key={b.key}
              className={cx("absolute top-0", ONE_LINE)}
              style={{
                left:
                  i === 0
                    ? 0
                    : i === bars.length - 1
                      ? "100%"
                      : `${((i + 0.5) / bars.length) * 100}%`,
                transform:
                  i === 0
                    ? "none"
                    : i === bars.length - 1
                      ? "translateX(-100%)"
                      : "translateX(-50%)",
              }}
            >
              {b.label}
            </span>
          ) : null,
        )}
      </div>
      <figcaption className={cx("text-cap text-tk-ink-3", NUM)}>
        Highest: {bars[peak]?.value ?? 0} {unit}, {bars[peak]?.label}
      </figcaption>
    </figure>
  );
}

/* ─── The printed sheet ───────────────────────────────────────────────────────────────────────────── */

/** A plain document for PrintPreview: the hospital, the title, the period, the tables, then who printed it. */
export function PrintDoc({
  title,
  line,
  facts,
  tables,
  by,
  at,
  children,
}: {
  title: string;
  line: string;
  facts?: readonly [string, string][];
  tables: readonly RTableData[];
  by: string;
  at: string;
  children?: ReactNode;
}) {
  const TH = "border-b border-[var(--tk-line)] px-1 py-0.5 text-left font-semibold align-bottom";
  const TD = "border-b border-[var(--tk-line)] px-1 py-0.5 align-top";
  return (
    <div className="text-tk-ink flex flex-col gap-3">
      <div className="flex flex-col">
        <span>{HOSPITAL} · Laboratory</span>
        <span style={{ fontSize: "1.35em", fontWeight: 600 }}>{title}</span>
        <span>{line}</span>
      </div>
      {facts?.length ? (
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          {facts.map(([k, v]) => (
            <span key={k}>
              {k}: <b className={NUM}>{v}</b>
            </span>
          ))}
        </div>
      ) : null}
      {children}
      {tables.map((t) => (
        <div key={t.key} className="flex flex-col gap-1">
          <span style={{ fontWeight: 600 }}>{t.title}</span>
          {t.rows.length ? (
            <table className="text-tk-ink w-full border-collapse" style={{ fontSize: "0.92em" }}>
              <thead>
                <tr>
                  {t.cols.map((c) => (
                    <th key={c.head} className={cx(TH, c.num && "text-right")}>
                      {c.head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((v, ci) => (
                      <td key={ci} className={cx(TD, t.cols[ci]?.num && cx("text-right", NUM))}>
                        {typeof v === "number" ? v.toLocaleString("en-GB") : v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <span>No data for this period.</span>
          )}
          {t.foot ? <span style={{ fontSize: "0.9em" }}>{t.foot}</span> : null}
        </div>
      ))}
      <span style={{ fontSize: "0.9em" }}>
        Printed {at} by {by}. Demo desk: invented data.
      </span>
    </div>
  );
}
