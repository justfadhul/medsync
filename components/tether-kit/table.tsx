"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";

import { cx, FOCUS, ICON, NUM } from "./core";

export interface Column<T> {
  key: string;
  head: string;
  cell: (row: T) => ReactNode;
  /** Numbers and times align right so digits line up. */
  align?: "right";
  /** Gives the header a sort button. */
  sort?: (a: T, b: T) => number;
  /** The row's title on a phone, where each row becomes a card. One column should set it. */
  primary?: boolean;
  width?: string;
}

export interface DataTableProps<T> {
  label: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** Start sorted by this column key. */
  sortBy?: string;
  onRow?: (row: T) => void;
  empty?: ReactNode;
}

/**
 * The dense table: 32 px rows, hairlines, a sticky header, sortable columns. Under 36rem of its own width each
 * row becomes a labelled card, so it never scrolls sideways (rule L3).
 */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  sortBy,
  onRow,
  empty,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(
    sortBy ? { key: sortBy, dir: 1 } : null,
  );
  const sorted = useMemo(() => {
    const col = sort ? columns.find((c) => c.key === sort.key) : null;
    return col?.sort ? [...rows].sort((a, b) => col.sort!(a, b) * sort!.dir) : rows;
  }, [rows, columns, sort]);
  if (!rows.length && empty) return <>{empty}</>;
  const primary = columns.find((c) => c.primary) ?? columns[0]!;
  return (
    <div className="@container min-w-0">
      <table aria-label={label} className="text-ui hidden w-full border-collapse @xl:table">
        <thead>
          <tr>
            {columns.map((c) => {
              const on = sort?.key === c.key;
              const I = on ? (sort!.dir === 1 ? ArrowUpIcon : ArrowDownIcon) : ChevronsUpDownIcon;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                  style={c.width ? { width: c.width } : undefined}
                  className={cx(
                    "border-tk-line bg-tk-sunk text-cap text-tk-ink-3 sticky top-0 z-10 h-8 border-b px-3 font-medium",
                    c.align === "right" ? "text-right" : "text-left",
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
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr
              key={rowKey(r)}
              onClick={onRow ? () => onRow(r) : undefined}
              className={cx(
                "border-tk-line hover:bg-tk-hover border-b last:border-b-0",
                onRow && "cursor-pointer",
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx(
                    "text-tk-ink h-8 px-3 py-1 align-middle",
                    c.align === "right" && cx("text-right", NUM),
                  )}
                >
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul aria-label={label} className="m-0 flex list-none flex-col p-0 @xl:hidden">
        {sorted.map((r) => (
          <li
            key={rowKey(r)}
            className="border-tk-line flex flex-col gap-1 border-b px-3 py-2 last:border-b-0"
          >
            <div className="text-ui text-tk-ink font-medium">{primary.cell(r)}</div>
            <dl className="text-cap m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5">
              {columns
                .filter((c) => c !== primary)
                .map((c) => (
                  <div key={c.key} className="col-span-2 grid grid-cols-subgrid items-center">
                    <dt className="text-tk-ink-3">{c.head}</dt>
                    <dd className={cx("text-tk-ink m-0 min-w-0", NUM)}>{c.cell(r)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Two lines in one cell: the thing, and one line about it. */
export function TwoLine({
  lead,
  title,
  sub,
}: {
  lead?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {lead}
      <span className="flex min-w-0 flex-col">
        <span className="text-tk-ink font-medium">{title}</span>
        {sub ? <span className="text-cap text-tk-ink-3">{sub}</span> : null}
      </span>
    </span>
  );
}

/** An identifier or code: mono, because people compare it character by character (rule Y3). */
export function Code({ children }: { children: ReactNode }) {
  return <span className="font-tk-mono text-cap text-tk-ink-2">{children}</span>;
}
