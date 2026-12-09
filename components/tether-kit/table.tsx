"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";

import { cx, FOCUS, ICON, NUM } from "./core";
import { Skeleton } from "./feedback";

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
  /** Set while the rows are being fetched: the words to read out ("Loading the queue"). Rows take a skeleton's place. */
  loading?: string;
  /** Row selection. With rows chosen, `bulk` takes the header's place: the count, then the actions. */
  selection?: {
    selected: ReadonlySet<string>;
    onChange: (next: Set<string>) => void;
    bulk?: (ids: string[]) => ReactNode;
    words: {
      all: string;
      row: (key: string) => string;
      chosen: (n: number) => string;
      clear: string;
    };
  };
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
  loading,
  selection,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(
    sortBy ? { key: sortBy, dir: 1 } : null,
  );
  const sorted = useMemo(() => {
    const col = sort ? columns.find((c) => c.key === sort.key) : null;
    return col?.sort ? [...rows].sort((a, b) => col.sort!(a, b) * sort!.dir) : rows;
  }, [rows, columns, sort]);
  if (loading && !rows.length) return <Skeleton shape="rows" lines={5} label={loading} />;
  if (!rows.length && empty) return <>{empty}</>;
  const primary = columns.find((c) => c.primary) ?? columns[0]!;
  const chosen = selection ? rows.map(rowKey).filter((k) => selection.selected.has(k)) : [];
  const tick = (key: string) =>
    selection ? (
      <input
        type="checkbox"
        aria-label={selection.words.row(key)}
        checked={selection.selected.has(key)}
        onChange={(e) => {
          const next = new Set(selection.selected);
          if (e.target.checked) next.add(key);
          else next.delete(key);
          selection.onChange(next);
        }}
        className={cx("accent-tk-accent size-3.5 align-middle", FOCUS)}
      />
    ) : null;
  return (
    <div className="@container min-w-0">
      {selection && chosen.length ? (
        <div className="border-tk-accent-line bg-tk-accent-tint flex min-h-8 flex-wrap items-center gap-2 border-b px-3 py-1">
          <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
            {selection.words.chosen(chosen.length)}
          </span>
          {selection.bulk?.(chosen)}
          <button
            type="button"
            onClick={() => selection.onChange(new Set())}
            className={cx(
              "text-cap text-tk-ink-2 rounded-mark ml-auto underline underline-offset-2",
              FOCUS,
            )}
          >
            {selection.words.clear}
          </button>
        </div>
      ) : null}
      <table aria-label={label} className="text-ui hidden w-full border-collapse @xl:table">
        <thead>
          <tr>
            {selection ? (
              <th
                scope="col"
                className="border-tk-line bg-tk-sunk sticky top-0 z-10 h-8 w-8 border-b pl-3 text-left"
              >
                <input
                  type="checkbox"
                  aria-label={selection.words.all}
                  checked={chosen.length === rows.length && rows.length > 0}
                  onChange={(e) =>
                    selection.onChange(new Set(e.target.checked ? rows.map(rowKey) : []))
                  }
                  className={cx("accent-tk-accent size-3.5 align-middle", FOCUS)}
                />
              </th>
            ) : null}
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
              {selection ? (
                <td className="h-8 w-8 pl-3 align-middle" onClick={(e) => e.stopPropagation()}>
                  {tick(rowKey(r))}
                </td>
              ) : null}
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
            <div className="text-ui text-tk-ink flex items-center gap-2 font-medium">
              {selection ? tick(rowKey(r)) : null}
              {primary.cell(r)}
            </div>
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

/** Pages of a long list: where you are, and back and forward. */
export function Pager({
  page,
  pages,
  onPage,
  words,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
  words: { prev: string; next: string; of: (page: number, pages: number) => string };
}) {
  const btn = cx(
    "text-cap text-tk-ink border-tk-line-strong hover:bg-tk-hover h-6 rounded-ctl border px-2 font-medium aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
    FOCUS,
  );
  return (
    <nav
      aria-label={words.of(page, pages)}
      className="border-tk-line flex items-center justify-end gap-2 border-t px-3 py-1.5"
    >
      <span className={cx("text-cap text-tk-ink-3", NUM)}>{words.of(page, pages)}</span>
      <button
        type="button"
        aria-disabled={page <= 1 || undefined}
        onClick={() => page > 1 && onPage(page - 1)}
        className={btn}
      >
        {words.prev}
      </button>
      <button
        type="button"
        aria-disabled={page >= pages || undefined}
        onClick={() => page < pages && onPage(page + 1)}
        className={btn}
      >
        {words.next}
      </button>
    </nav>
  );
}
