import type { Health } from "./health";
import type { Hue } from "./tag";
import type { ReactNode } from "react";

import { cx, LABEL, NUM, ONE_LINE } from "./core";
import { HEALTH_FILL } from "./health";
import { ChartReadout } from "./readout";
import { Avatar } from "./surface";
import { Count } from "./tag";

/** A person with their role: avatar, name, and one line under it. */
export function PersonChip({ name, role }: { name: string; role?: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Avatar name={name} size="s" />
      <span className="text-ui text-tk-ink">{name}</span>
      {role ? <span className="text-cap text-tk-ink-3">{role}</span> : null}
    </span>
  );
}
/** Several people in little room: the first few faces, then how many more. Every name is read out. */
export function AvatarStack({
  names,
  max = 3,
  hue,
}: {
  names: readonly string[];
  max?: number;
  /** One hue for the whole group, when they share a role (rule C6). */
  hue?: Hue;
}) {
  return (
    <span className="inline-flex items-center" title={names.join(", ")}>
      <span className="sr-only">{names.join(", ")}</span>
      {names.slice(0, max).map((n) => (
        <span key={n} className="ring-tk-surface -ml-1 rounded-full ring-2 first:ml-0">
          <Avatar name={n} size="s" hue={hue} />
        </span>
      ))}
      {names.length > max ? (
        <span className={cx("text-cap text-tk-ink-3 ml-1", NUM)}>+{names.length - max}</span>
      ) : null}
    </span>
  );
}

/** Rows under headed groups, each head with its count: by ward, by level, by day. Groups keep the order given (rule L5). */
export function GroupedList<T>({
  label,
  groups,
  rowKey,
  row,
  empty,
}: {
  label: string;
  groups: readonly { key: string; title: ReactNode; aside?: ReactNode; rows: readonly T[] }[];
  rowKey: (row: T) => string;
  row: (row: T) => ReactNode;
  empty?: string;
}) {
  return (
    <div aria-label={label} role="group" className="flex flex-col">
      {groups.map((g) => (
        <section key={g.key}>
          <header className="border-tk-line bg-tk-sunk sticky top-0 flex min-h-7 items-center gap-2 border-b px-3">
            <h4 className="text-cap text-tk-ink-2 m-0 font-medium">{g.title}</h4>
            <Count>{g.rows.length}</Count>
            {g.aside ? <span className="text-cap text-tk-ink-3 ml-auto">{g.aside}</span> : null}
          </header>
          {g.rows.length ? (
            <ul className="m-0 flex list-none flex-col p-0">
              {g.rows.map((r) => (
                <li
                  key={rowKey(r)}
                  className="border-tk-line hover:bg-tk-hover border-b px-3 py-1.5"
                >
                  {row(r)}
                </li>
              ))}
            </ul>
          ) : empty ? (
            <p className="border-tk-line text-cap text-tk-ink-3 m-0 border-b px-3 py-1.5">
              {empty}
            </p>
          ) : null}
        </section>
      ))}
    </div>
  );
}

export interface TimelineEvent {
  key: string;
  at: string;
  title: ReactNode;
  by?: string;
  detail?: ReactNode;
}
/** What happened, in time order, each with when and who. Times sit in one mono column so the eye runs down it. */
export function Timeline({ label, events }: { label: string; events: readonly TimelineEvent[] }) {
  return (
    <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
      {events.map((e, i) => (
        <li key={e.key} className="grid grid-cols-[3rem_0.75rem_minmax(0,1fr)] gap-x-2">
          <time className={cx("font-tk-mono text-micro text-tk-ink-3 pt-0.5 text-right", NUM)}>
            {e.at}
          </time>
          <span aria-hidden className="flex flex-col items-center">
            <span className="bg-tk-ink-3 mt-1.5 size-1.5 rounded-full" />
            {i < events.length - 1 ? <span className="bg-tk-line w-px flex-1" /> : null}
          </span>
          <div className="flex min-w-0 flex-col pb-2">
            <span className="text-ui text-tk-ink">{e.title}</span>
            {e.detail ? <span className="text-cap text-tk-ink-2">{e.detail}</span> : null}
            {e.by ? <span className="text-cap text-tk-ink-3">{e.by}</span> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Columns of cards by stage. A column scrolls inside itself; the board scrolls sideways only inside its own frame. */
export function Board<T>({
  label,
  columns,
  cardKey,
  card,
  empty,
}: {
  label: string;
  columns: readonly { key: string; title: string; cards: readonly T[] }[];
  cardKey: (c: T) => string;
  card: (c: T) => ReactNode;
  empty: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto p-2">
      {columns.map((col) => (
        <section
          key={col.key}
          aria-label={col.title}
          className="rounded-card bg-tk-sunk flex w-56 shrink-0 flex-col gap-1.5 p-1.5"
        >
          <header className="flex items-center gap-1.5 px-1">
            <h4 className="text-cap text-tk-ink-2 m-0 font-medium">{col.title}</h4>
            <Count>{col.cards.length}</Count>
          </header>
          {col.cards.length ? (
            col.cards.map((c) => (
              <article
                key={cardKey(c)}
                className="rounded-ctl border-tk-line bg-tk-surface border p-2"
              >
                {card(c)}
              </article>
            ))
          ) : (
            <p className="text-cap text-tk-ink-3 m-0 px-1 py-2">{empty}</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** Many labelled values in columns: a results panel, a set of settings. Fills as many columns as fit. */
export function KeyValueGrid({
  items,
}: {
  items: readonly { label: string; value: ReactNode; unit?: string }[];
}) {
  return (
    <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-4 gap-y-2">
      {items.map((it) => (
        <div key={it.label} className="flex min-w-0 flex-col">
          <dt className={LABEL}>{it.label}</dt>
          <dd className="text-ui text-tk-ink m-0">
            <span className={cx("font-semibold", NUM)}>{it.value}</span>
            {it.unit ? <span className="text-cap text-tk-ink-3"> {it.unit}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface ChartBand {
  from: number;
  to: number;
  label: string;
  /** From the caller's signed rule; with none the band is a plain tint (rule C3). */
  tone?: Health;
}
/**
 * One measured series against time. The line is ink; a reference band is drawn only when the caller gives one,
 * and is named inside the plot. Every point is also in the table underneath for a screen reader (rule X4).
 * With `readout`, the value under the pointer is shown, and Left and Right read the same values from the keyboard.
 */
export function LineChart({
  label,
  unit,
  points,
  bands = [],
  min,
  max,
  height = 140,
  readout,
}: {
  label: string;
  unit?: string;
  points: readonly { at: string; value: number | null }[];
  bands?: readonly ChartBand[];
  min?: number;
  max?: number;
  height?: number;
  /** Turns on the read-out. `gap` is the words for a point with no entry; `label` names the control. */
  readout?: { label: string; gap: string };
}) {
  const vals = points.flatMap((p) => (p.value == null ? [] : [p.value]));
  const lo = min ?? Math.min(...vals, ...bands.map((b) => b.from));
  const hi = max ?? Math.max(...vals, ...bands.map((b) => b.to));
  const W = 480;
  const pad = { l: 30, r: 8, t: 8, b: 18 };
  const x = (i: number) =>
    pad.l + (points.length > 1 ? (i * (W - pad.l - pad.r)) / (points.length - 1) : 0);
  const y = (v: number) => pad.t + (height - pad.t - pad.b) * (1 - (v - lo) / (hi - lo || 1));
  const runs: string[] = [];
  let run: string[] = [];
  points.forEach((p, i) => {
    if (p.value == null) {
      if (run.length) runs.push(run.join(" "));
      run = [];
    } else run.push(`${x(i)},${y(p.value)}`);
  });
  if (run.length) runs.push(run.join(" "));
  return (
    <figure className={cx("m-0 max-w-2xl", readout && "relative")}>
      {readout ? (
        <ChartReadout
          label={readout.label}
          points={points.map((p, i) => ({
            x: x(i) / W,
            y: p.value == null ? null : y(p.value) / height,
            at: p.at,
            text: p.value == null ? readout.gap : `${p.value}${unit ? ` ${unit}` : ""}`,
          }))}
        />
      ) : null}
      <svg
        viewBox={`0 0 ${W} ${height}`}
        role="img"
        aria-label={label}
        className="block h-auto w-full"
      >
        {bands.map((b) => (
          <g key={b.label}>
            <rect
              x={pad.l}
              y={y(Math.min(b.to, hi))}
              width={W - pad.l - pad.r}
              height={Math.max(0, y(Math.max(b.from, lo)) - y(Math.min(b.to, hi)))}
              className={cx(
                b.tone ? HEALTH_FILL[b.tone] : "text-tk-ink-3",
                "fill-current opacity-15",
              )}
            />
            <text
              x={W - pad.r - 4}
              y={y(Math.min(b.to, hi)) + 11}
              textAnchor="end"
              className="fill-tk-ink-2 text-micro"
            >
              {b.label}
            </text>
          </g>
        ))}
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(v)}
              y2={y(v)}
              className="stroke-tk-line"
              strokeDasharray={v === lo ? undefined : "2 3"}
            />
            <text
              x={pad.l - 4}
              y={y(v) + 3}
              textAnchor="end"
              className={cx("fill-tk-ink-3 text-micro", NUM)}
            >
              {Math.round(v * 10) / 10}
            </text>
          </g>
        ))}
        {runs.map((r) => (
          <polyline
            key={r}
            points={r}
            fill="none"
            className="stroke-tk-ink"
            strokeWidth="1.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {points.map((p, i) => (
          <g key={p.at}>
            {p.value != null ? (
              <circle
                cx={x(i)}
                cy={y(p.value)}
                r="2.5"
                className="fill-tk-ink stroke-tk-surface"
                strokeWidth="1.5"
              >
                <title>{`${p.at}: ${p.value}${unit ? ` ${unit}` : ""}`}</title>
              </circle>
            ) : null}
            <text
              x={x(i)}
              y={height - 4}
              textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}
              className={cx("fill-tk-ink-3 font-tk-mono text-micro", NUM)}
            >
              {p.at}
            </text>
          </g>
        ))}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.at}>
              <th scope="row">{p.at}</th>
              <td>{p.value ?? "No entry"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Counts by day or category, as rows: the label, a bar, the number. Reads like a table because it is one. */
export function BarChart({
  label,
  bars,
  unit,
}: {
  label: string;
  bars: readonly { key: string; label: string; value: number }[];
  unit?: string;
}) {
  const top = Math.max(1, ...bars.map((b) => b.value));
  return (
    <table aria-label={label} className="text-ui w-full border-collapse">
      <tbody>
        {bars.map((b) => (
          <tr key={b.key}>
            <th
              scope="row"
              className={cx("text-tk-ink-2 h-6 w-px pr-3 text-left font-normal", ONE_LINE)}
            >
              {b.label}
            </th>
            <td aria-hidden className="w-full">
              <span
                className="bg-tk-ink-2 block h-2 rounded-full"
                style={{ width: `${Math.max(1, (b.value / top) * 100)}%` }}
              />
            </td>
            <td className={cx("text-tk-ink pl-3 text-right font-medium", NUM)}>
              {b.value}
              {unit ? <span className="text-cap text-tk-ink-3 font-normal"> {unit}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const HEAT = [
  "bg-tk-sunk text-tk-ink-3",
  "bg-tk-accent-tint text-tk-ink",
  "bg-tk-accent-line text-tk-ink",
  "bg-tk-accent-fill text-tk-ink",
  "bg-tk-accent text-tk-surface",
];
/** Load by two things at once (hour by day). Five accent steps, and the number in every cell: the shade is never alone. */
export function Heatmap({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: readonly string[];
  rows: readonly { label: string; values: readonly number[] }[];
}) {
  const top = Math.max(1, ...rows.flatMap((r) => r.values));
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="text-cap border-separate border-spacing-0.5">
        <thead>
          <tr>
            <td />
            {columns.map((c) => (
              <th
                key={c}
                scope="col"
                className={cx("font-tk-mono text-micro text-tk-ink-3 px-1 font-medium", NUM)}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="text-tk-ink-2 pr-2 text-left font-normal">
                {r.label}
              </th>
              {r.values.map((v, i) => (
                <td
                  key={i}
                  title={`${r.label} · ${columns[i] ?? ""}: ${v}`}
                  className={cx(
                    "rounded-mark h-6 min-w-7 text-center",
                    NUM,
                    HEAT[
                      v <= 0
                        ? 0
                        : Math.min(
                            HEAT.length - 1,
                            1 + Math.floor((v / top) * (HEAT.length - 1.001)),
                          )
                    ],
                  )}
                >
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Words of `after` against `before`: kept, added or removed (longest common run of words). */
export function diffWords(
  before: string,
  after: string,
): { text: string; kind: "same" | "added" | "removed" }[] {
  const a = before.split(/\s+/).filter(Boolean);
  const b = after.split(/\s+/).filter(Boolean);
  const t: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i]![j] = a[i] === b[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const out: { text: string; kind: "same" | "added" | "removed" }[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ text: a[i++]!, kind: "same" });
      j++;
    } else if (t[i + 1]![j]! >= t[i]![j + 1]!) out.push({ text: a[i++]!, kind: "removed" });
    else out.push({ text: b[j++]!, kind: "added" });
  }
  while (i < a.length) out.push({ text: a[i++]!, kind: "removed" });
  while (j < b.length) out.push({ text: b[j++]!, kind: "added" });
  return out;
}
/** What changed between two versions. Added is underlined on the accent tint; removed is struck through. Both are also real `ins` and `del`. */
export function DiffText({ before, after }: { before: string; after: string }) {
  return (
    <p className="text-ui text-tk-ink m-0">
      {diffWords(before, after).map((w, i) =>
        w.kind === "added" ? (
          <ins
            key={i}
            className="rounded-mark bg-tk-accent-tint text-tk-accent px-0.5 underline underline-offset-2"
          >
            {w.text}{" "}
          </ins>
        ) : w.kind === "removed" ? (
          <del key={i} className="text-tk-ink-3 line-through">
            {w.text}{" "}
          </del>
        ) : (
          <span key={i}>{w.text} </span>
        ),
      )}
    </p>
  );
}

export interface SavedView {
  id: string;
  label: string;
  count?: number;
}
/** Saved views of a list (My patients, Due now): one is always current, as an underlined tab. */
export function SavedViews({
  label,
  views,
  current,
  onChange,
  children,
}: {
  label: string;
  views: readonly SavedView[];
  current: string;
  onChange: (id: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="border-tk-line flex flex-wrap items-center gap-x-3 border-b px-3">
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-x-3">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={v.id === current}
            onClick={() => onChange(v.id)}
            className={cx(
              "text-ui focus-visible:outline-tk-accent -mb-px inline-flex h-8 items-center gap-1.5 border-b-2 font-medium outline-none focus-visible:outline-2",
              v.id === current
                ? "border-tk-accent text-tk-ink"
                : "text-tk-ink-3 hover:text-tk-ink border-transparent",
            )}
          >
            {v.label}
            {v.count != null ? <Count>{v.count}</Count> : null}
          </button>
        ))}
      </div>
      {children ? <span className="ml-auto flex items-center gap-1">{children}</span> : null}
    </div>
  );
}
