"use client";

import type { StatusTone } from "./tag";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Fragment, useId, useMemo, useState } from "react";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MinusIcon,
  MoveRightIcon,
  TrendingDownIcon,
  TrendingUpIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { buttonClass } from "./button";
import { BOX, Select } from "./choose";
import { FOCUS, ICON } from "./core";
import { CARD_SURFACE } from "./surface";

/**
 * Set 7 · Data (docs/tether-kit/gate-a-proposal.md). The kit's own Table on Base UI Checkbox, a Pager and a StatCard.
 *
 *   rows to scan, sort and act on together ........ Table (sort by a column, select rows, act on the selection)
 *   more rows than one screen ...................... Pager under the Table
 *   one number that matters, with its change ....... StatCard
 *
 * The table is for desks first. Under 40rem of room (a container query, so a narrow panel counts too) every row
 * becomes a card, and the page never scrolls sideways. A bulk bar takes the toolbar's place when rows are selected,
 * at the same height and on one row (it scrolls sideways on a phone rather than wrapping), so selecting never moves
 * the table. Numbers in columns are tabular and right-aligned; a big number on its own is proportional. A stat's
 * change is an arrow and words; its colour says better (green) or worse (amber, red only when asked), never alone.
 */

// ─── Table ──────────────────────────────────────────────────────────────────────────────────────────

export interface Column<R> {
  key: string;
  header: string;
  /** What the cell shows; defaults to `row[key]`. */
  cell?: (row: R) => ReactNode;
  /** What the column sorts by; defaults to `row[key]`. Give it to make the column sortable. */
  sortValue?: (row: R) => string | number;
  sortable?: boolean;
  /** Numbers: right-aligned and tabular. */
  numeric?: boolean;
  /** The column that names the row: it carries the avatar, and it is the title of the row's card on a phone. */
  primary?: boolean;
  /** Left out of the card on a phone: a column the card's title already says. Same as `card: "hidden"`. */
  hideOnCard?: boolean;
  /**
   * Where the column goes on the row's card (after the table research, 29 Nov 2026): `pair` (default) a label and
   * value under the title; `trailing` the one key figure at the right of the title line; `meta` the footer line
   * under a hairline (a code, a date, a tag), its label spoken only; `hidden` left out.
   */
  card?: "pair" | "trailing" | "meta" | "hidden";
}

/** A person's picture, or their initials on a tint when there is none. Decorative: the name always sits beside it. */
export function Avatar({
  name,
  src,
  className,
}: {
  name: string;
  src?: string;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "bg-pw-accent-tint text-pw-accent-text grid size-9 shrink-0 place-items-center overflow-hidden rounded-full text-[0.8125rem] font-semibold in-data-[density=desk]:size-8 in-data-[density=desk]:text-xs",
        className,
      )}
    >
      {src ? (
        // A plain img: the kit cannot assume next/image's loader or remote patterns; avatars are small.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

type Sort = { key: string; dir: "ascending" | "descending" } | null;

const TH =
  "text-pw-ink-2 bg-pw-surface-2 border-pw-line h-11 border-b px-4 text-left text-[0.8125rem] font-semibold whitespace-normal in-data-[density=desk]:h-9 in-data-[density=desk]:px-3 in-data-[density=desk]:text-xs";
const TD =
  "border-pw-line h-14 border-b px-4 align-middle text-[0.9375rem] in-data-[density=desk]:h-10 in-data-[density=desk]:px-3 in-data-[density=desk]:text-sm";

function Box({
  checked,
  indeterminate,
  label,
  onChange,
}: {
  checked: boolean;
  indeterminate?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <BaseCheckbox.Root
      checked={checked}
      indeterminate={indeterminate}
      onCheckedChange={(c) => onChange(c)}
      aria-label={label}
      className={cn(BOX, "mt-0")}
    >
      <BaseCheckbox.Indicator className="grid place-items-center [&_svg]:size-4 in-data-[density=desk]:[&_svg]:size-3.5">
        <CheckIcon {...ICON} strokeWidth={3} className="group-data-[indeterminate]/box:hidden" />
        <MinusIcon
          {...ICON}
          strokeWidth={3}
          className="hidden group-data-[indeterminate]/box:block"
        />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

/** Opens and closes its content in place: rows from 0fr to 1fr over 250ms, and nothing to tab to while shut. */
function Opening({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows] duration-[250ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      {/* Hidden from the keyboard and screen readers while shut; it stays drawn while the rows close. */}
      <div
        className={cn(
          "min-h-0 overflow-hidden transition-[visibility] duration-[250ms]",
          !open && "invisible",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function Disclosure({
  open,
  label,
  onClick,
}: {
  open: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "text-pw-ink-2 pointer-fine:hover:bg-pw-surface-3 inline-grid size-9 cursor-pointer place-items-center rounded-full",
        FOCUS,
      )}
    >
      <ChevronDownIcon
        {...ICON}
        className={cn(
          "size-4 transition-transform duration-[250ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </button>
  );
}

/**
 * A row as a card (reworked after the owner's comment, 29 Nov 2026: compact, after the phone references in
 * docs/tether-kit/research/tables.md). The head: box, avatar and name with its second line, the one key figure at
 * the right with its label under it, the row's menu. One hairline, then the other columns as lines of label at the
 * left and value at the right (never stacked like a form), the footer of codes and dates at the left and a tag at
 * the right, and "Show more", which opens the rest in place.
 */
function RowCard({
  on,
  isOpen,
  box,
  title,
  trailing,
  pairs,
  meta,
  actions,
  more,
  about,
  onMore,
}: {
  on: boolean;
  isOpen: boolean;
  box: ReactNode;
  title: ReactNode;
  trailing: { key: string; label: string; value: ReactNode; numeric?: boolean }[];
  pairs: { key: string; label: string; value: ReactNode; numeric?: boolean }[];
  meta: { key: string; label: string; value: ReactNode }[];
  actions: ReactNode;
  more: ReactNode;
  about: string;
  onMore: () => void;
}) {
  const rule = "border-pw-line border-t pt-3 in-data-[density=desk]:pt-2.5";
  return (
    <li
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex min-w-0 flex-col gap-3 border border-transparent p-4",
        "transition-colors duration-150",
        "in-data-[density=desk]:gap-2.5 in-data-[density=desk]:rounded-[14px] in-data-[density=desk]:p-3.5",
        on && "bg-pw-accent-tint border-pw-accent",
      )}
    >
      <div className="flex items-start gap-3">
        {box ? <div className="flex h-9 shrink-0 items-center">{box}</div> : null}
        <div className="text-pw-ink min-w-0 flex-1 self-center text-[1rem] font-semibold">
          {title}
        </div>
        {trailing.length ? (
          <div className="flex shrink-0 flex-col items-end gap-1 self-center">
            {trailing.map((c) => (
              <div key={c.key} className="flex flex-col items-end leading-tight">
                <span
                  className={cn(
                    "text-pw-ink text-[1rem] font-semibold",
                    c.numeric && "tabular-nums",
                  )}
                >
                  {c.value}
                </span>
                <span className="text-pw-ink-3 text-[0.75rem]">{c.label}</span>
              </div>
            ))}
          </div>
        ) : null}
        {actions ? <div className="-my-0.5 -mr-1.5 shrink-0">{actions}</div> : null}
      </div>
      {pairs.length ? (
        <dl className={cn("m-0 flex flex-col gap-2 in-data-[density=desk]:gap-1.5", rule)}>
          {pairs.map((c) => (
            <div key={c.key} className="flex min-w-0 items-baseline justify-between gap-4">
              <dt className="text-pw-ink-3 shrink-0 text-[0.875rem] in-data-[density=desk]:text-[0.8125rem]">
                {c.label}
              </dt>
              <dd
                className={cn(
                  "text-pw-ink m-0 min-w-0 text-right text-[0.9375rem] font-medium in-data-[density=desk]:text-sm",
                  c.numeric && "tabular-nums",
                )}
              >
                {c.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {meta.length ? (
        <dl
          className={cn(
            "text-pw-ink-2 m-0 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.8125rem]",
            // The last item, usually a tag, sits at the right.
            "[&>div:last-child:not(:first-child)]:ml-auto",
            // One hairline per card: under the head. The footer follows the lines without a second rule.
            !pairs.length && rule,
          )}
        >
          {meta.map((c) => (
            <div key={c.key} className="flex min-w-0 items-center">
              <dt className="sr-only">{c.label}</dt>
              <dd className="m-0">{c.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {more ? (
        <div className="-mt-1 flex flex-col">
          <Opening open={isOpen}>
            <div className="text-pw-ink-2 pt-2 text-[0.9375rem] in-data-[density=desk]:text-sm">
              {more}
            </div>
          </Opening>
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={onMore}
            className={cn(
              "text-pw-ink-2 pointer-fine:hover:text-pw-ink -mb-1.5 flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-[10px] text-[0.875rem] font-semibold",
              FOCUS,
            )}
          >
            <span>
              {isOpen ? "Show less" : "Show more"}
              <span className="sr-only"> about {about}</span>
            </span>
            <ChevronDownIcon
              {...ICON}
              className={cn(
                "size-4 transition-transform duration-[250ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                isOpen && "rotate-180",
              )}
            />
          </button>
        </div>
      ) : null}
    </li>
  );
}

/**
 * Rows to scan, sort and act on. `caption` names the table for screen readers. With `selectable`, each row gets a
 * box named for that row ("Select Amina Nakato"), the header a box for all; `bulk` receives the chosen ids and draws
 * the actions shown in place of the toolbar.
 */
export function Table<R extends { id: string }>({
  caption,
  columns,
  rows,
  rowLabel,
  selectable,
  bulk,
  toolbar,
  empty = "Nothing to show yet.",
  defaultSort = null,
  avatar,
  rowActions,
  dense,
  cards = true,
  expand,
  group,
  className,
}: {
  caption: string;
  columns: readonly Column<R>[];
  rows: readonly R[];
  /** Names a row for its select box: the patient's name, the visit's time. */
  rowLabel?: (row: R) => string;
  selectable?: boolean;
  /** The actions for the selected rows. `clear` empties the selection. */
  bulk?: (ids: string[], clear: () => void) => ReactNode;
  /** What the toolbar holds when nothing is selected: a search, a filter, a count. */
  toolbar?: ReactNode;
  /** Shown in place of rows when there are none. */
  empty?: ReactNode;
  defaultSort?: Sort;
  /** A picture or initials in the primary column: patients, staff. */
  avatar?: (row: R) => { name: string; src?: string };
  /** A row's own actions, at the end of the row (a Menu from an IconButton, a Button). */
  rowActions?: (row: R) => ReactNode;
  /** Tighter rows, for long lists at the desk. */
  dense?: boolean;
  /**
   * `false` keeps the table at every width: a grid of numbers to compare across (results over time) scrolls
   * sideways inside its card with its first column held, instead of turning into cards.
   */
  cards?: boolean;
  /** More about a row, opened in place under it (and inside its card): a short history, the last result. */
  expand?: (row: R) => ReactNode;
  /** Rows under headings, in the order the groups first appear: "Morning", "Afternoon"; each says its count. */
  group?: (row: R) => string;
  className?: string;
}) {
  const [sort, setSort] = useState<Sort>(defaultSort);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Set<string>>(new Set());
  const flip = (id: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const captionId = useId();
  const read = (row: R, c: Column<R>) =>
    c.sortValue ? c.sortValue(row) : ((row as Record<string, unknown>)[c.key] as string | number);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const c = columns.find((x) => x.key === sort.key);
    if (!c) return rows;
    const out = [...rows].sort((a, b) => {
      const x = read(a, c);
      const y = read(b, c);
      const n =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "en", { numeric: true, sensitivity: "base" });
      return sort.dir === "ascending" ? n : -n;
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read is pure over its arguments
  }, [rows, columns, sort]);
  const all = rows.length > 0 && rows.every((r) => chosen.has(r.id));
  const some = !all && rows.some((r) => chosen.has(r.id));
  const ids = rows.filter((r) => chosen.has(r.id)).map((r) => r.id);
  const clear = () => setChosen(new Set());
  const toggle = (id: string, on: boolean) =>
    setChosen((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const label = (r: R) => (rowLabel ? rowLabel(r) : r.id);
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const show = (r: R, c: Column<R>) =>
    c.cell ? c.cell(r) : String((r as Record<string, unknown>)[c.key] ?? "");
  const named = (r: R, c: Column<R>) =>
    avatar && c === primary ? (
      <span className="flex min-w-0 items-center gap-3 in-data-[density=desk]:gap-2.5">
        <Avatar {...avatar(r)} />
        <span className="min-w-0">{show(r, c)}</span>
      </span>
    ) : (
      show(r, c)
    );
  const td = cn(TD, dense && "h-11 in-data-[density=desk]:h-8");
  const place = (c: Column<R>) => (c.hideOnCard ? "hidden" : (c.card ?? "pair"));
  const groups: { name: string | null; rows: R[] }[] = [];
  for (const r of sorted) {
    const name = group ? group(r) : null;
    const g = groups.find((x) => x.name === name);
    if (g) g.rows.push(r);
    else groups.push({ name, rows: [r] });
  }
  const width = columns.length + (selectable ? 1 : 0) + (expand ? 1 : 0) + (rowActions ? 1 : 0);
  // As cards only when the table allows it; `narrow` prefixes the classes that turn it into cards.
  const narrow = (cls: string) => (cards ? cls : "");
  const sortable = columns.filter((c) => c.sortable || c.sortValue);
  const sortWords = (c: Column<R>, dir: "ascending" | "descending") =>
    `${c.header}, ${
      c.numeric
        ? dir === "ascending"
          ? "lowest first"
          : "highest first"
        : dir === "ascending"
          ? "A to Z"
          : "Z to A"
    }`;
  const sortOptions = sortable.flatMap((c) =>
    (["ascending", "descending"] as const).map((dir) => ({
      value: `${c.key}:${dir}`,
      label: sortWords(c, dir),
    })),
  );

  return (
    // One grid track, `minmax(0, 120rem)`: the table fills its column and scrolls inside its card; it never takes
    // its width from its rows, so a long row never pushes the page wide.
    // Under 40rem of room the rows become cards (owner comment, 28 Nov 2026): a container query, so the table follows
    // the space it is given, not the screen.
    <div
      className={cn("@container/table grid w-full min-w-0 grid-cols-[minmax(0,120rem)]", className)}
    >
      <section
        aria-labelledby={captionId}
        className={cn(
          CARD_SURFACE,
          "flex min-w-0 flex-col overflow-hidden p-0",
          // As cards, the table's own card falls away: the bar and each row are cards of their own on the ground.
          narrow(
            "@max-[40rem]/table:gap-3 @max-[40rem]/table:overflow-visible @max-[40rem]/table:rounded-none @max-[40rem]/table:bg-transparent",
          ),
        )}
      >
        {toolbar || selectable ? (
          <div
            className={cn(
              "border-pw-line flex min-h-16 [scrollbar-width:none] items-center gap-3 overflow-x-auto border-b px-4 py-2 in-data-[density=desk]:min-h-[3.25rem] in-data-[density=desk]:px-3 in-data-[density=desk]:py-1.5 [&>*]:shrink-0",
              narrow("@max-[40rem]/table:rounded-pw-card @max-[40rem]/table:border-b-0"),
              ids.length > 0
                ? "bg-pw-accent-tint"
                : narrow("@max-[40rem]/table:bg-pw-surface @max-[40rem]/table:shadow-pw-card"),
            )}
          >
            {ids.length > 0 ? (
              <>
                <span className="text-pw-ink text-[0.9375rem] font-semibold in-data-[density=desk]:text-sm">
                  {ids.length} selected
                </span>
                <div className="flex items-center gap-2">{bulk?.(ids, clear)}</div>
                <button
                  type="button"
                  onClick={clear}
                  className={cn(buttonClass("quiet", "s"), "ml-auto")}
                >
                  Clear selection
                </button>
              </>
            ) : (
              (toolbar ?? (
                <span className="text-pw-ink flex items-baseline gap-2 text-[0.9375rem] font-semibold in-data-[density=desk]:text-sm">
                  {caption}
                  <span className="text-pw-ink-3 font-normal">{rows.length}</span>
                </span>
              ))
            )}
            <span className="sr-only" aria-live="polite">
              {ids.length > 0 ? `${ids.length} selected` : ""}
            </span>
          </div>
        ) : null}
        <div
          className={cn(
            "min-w-0 overflow-x-auto overscroll-x-contain",
            narrow("@max-[40rem]/table:hidden"),
          )}
        >
          <table
            className={cn(
              "w-full border-separate border-spacing-0",
              // A grid of numbers keeps its columns at their width and scrolls instead of squeezing them.
              !cards && "min-w-max",
            )}
          >
            <caption id={captionId} className="sr-only">
              {caption}
            </caption>
            <thead>
              <tr>
                {selectable ? (
                  <th
                    scope="col"
                    className={cn(
                      TH,
                      "w-12 px-0 text-center in-data-[density=desk]:w-10 in-data-[density=desk]:px-0",
                    )}
                  >
                    <span className="inline-grid place-items-center">
                      <Box
                        checked={all}
                        indeterminate={some}
                        label="Select all rows"
                        onChange={(on) =>
                          setChosen(on ? new Set(rows.map((r) => r.id)) : new Set())
                        }
                      />
                    </span>
                  </th>
                ) : null}
                {columns.map((c) => {
                  const on = sort?.key === c.key ? sort.dir : undefined;
                  const canSort = c.sortable || !!c.sortValue;
                  return (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={on ?? (canSort ? "none" : undefined)}
                      className={cn(
                        TH,
                        c.numeric && "text-right",
                        !cards && c === primary && "sticky left-0 z-[1]",
                      )}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSort(
                              on === "ascending"
                                ? { key: c.key, dir: "descending" }
                                : on === "descending"
                                  ? null
                                  : { key: c.key, dir: "ascending" },
                            )
                          }
                          className={cn(
                            "text-pw-ink-2 pointer-fine:hover:text-pw-ink -mx-1 inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-1 py-0.5 font-semibold",
                            on && "text-pw-ink",
                            c.numeric && "flex-row-reverse",
                            FOCUS,
                          )}
                        >
                          {c.header}
                          <span aria-hidden className="[&_svg]:size-3.5">
                            {on === "ascending" ? (
                              <ArrowUpIcon {...ICON} />
                            ) : on === "descending" ? (
                              <ArrowDownIcon {...ICON} />
                            ) : (
                              <ArrowUpDownIcon {...ICON} className="opacity-50" />
                            )}
                          </span>
                        </button>
                      ) : (
                        c.header
                      )}
                    </th>
                  );
                })}
                {expand ? (
                  <th scope="col" className={cn(TH, "w-12")}>
                    <span className="sr-only">More</span>
                  </th>
                ) : null}
                {rowActions ? (
                  <th scope="col" className={cn(TH, "w-14")}>
                    <span className="sr-only">Actions</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td
                    colSpan={width}
                    className="text-pw-ink-2 px-4 py-10 text-center text-[0.9375rem] in-data-[density=desk]:text-sm"
                  >
                    {empty}
                  </td>
                </tr>
              ) : (
                groups.map((g) => (
                  <Fragment key={g.name ?? ""}>
                    {g.name !== null ? (
                      <tr>
                        <th
                          scope="colgroup"
                          colSpan={width}
                          className="bg-pw-surface-2 border-pw-line text-pw-ink h-10 border-b px-4 text-left text-[0.8125rem] font-semibold in-data-[density=desk]:h-8 in-data-[density=desk]:px-3 in-data-[density=desk]:text-xs"
                        >
                          {g.name}
                          <span className="text-pw-ink-3 ml-2 font-normal">{g.rows.length}</span>
                        </th>
                      </tr>
                    ) : null}
                    {g.rows.map((r) => {
                      const on = chosen.has(r.id);
                      const isOpen = open.has(r.id);
                      return (
                        <Fragment key={r.id}>
                          <tr
                            aria-selected={selectable ? on : undefined}
                            className={cn(
                              "group/row text-pw-ink transition-colors duration-150",
                              on ? "bg-pw-accent-tint" : "pointer-fine:hover:bg-pw-surface-2",
                              !expand && "last:[&>td]:border-b-0",
                            )}
                          >
                            {selectable ? (
                              <td
                                className={cn(
                                  td,
                                  "w-12 px-0 text-center in-data-[density=desk]:w-10 in-data-[density=desk]:px-0",
                                )}
                              >
                                <span className="inline-grid place-items-center">
                                  <Box
                                    checked={on}
                                    label={`Select ${label(r)}`}
                                    onChange={(v) => toggle(r.id, v)}
                                  />
                                </span>
                              </td>
                            ) : null}
                            {columns.map((c) => (
                              <td
                                key={c.key}
                                className={cn(
                                  td,
                                  c.numeric && "text-right tabular-nums",
                                  // A grid of numbers holds its first column while it scrolls.
                                  !cards &&
                                    c === primary &&
                                    "bg-pw-surface group-aria-selected/row:bg-pw-accent-tint sticky left-0 z-[1]",
                                )}
                              >
                                {named(r, c)}
                              </td>
                            ))}
                            {expand ? (
                              <td className={cn(td, "w-12 px-1 text-center")}>
                                <Disclosure
                                  open={isOpen}
                                  label={`More about ${label(r)}`}
                                  onClick={() => flip(r.id)}
                                />
                              </td>
                            ) : null}
                            {rowActions ? (
                              <td className={cn(td, "w-14 px-2 text-right")}>{rowActions(r)}</td>
                            ) : null}
                          </tr>
                          {expand ? (
                            <tr className={cn(on && "bg-pw-accent-tint")}>
                              <td
                                colSpan={width}
                                className={cn("border-pw-line p-0", isOpen && "border-b")}
                              >
                                <Opening open={isOpen}>
                                  <div className="text-pw-ink-2 px-4 py-3 text-[0.9375rem] in-data-[density=desk]:px-3 in-data-[density=desk]:text-sm">
                                    {expand(r)}
                                  </div>
                                </Opening>
                              </td>
                            </tr>
                          ) : null}
                        </Fragment>
                      );
                    })}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
        {cards ? (
          <div className="hidden flex-col gap-3 @max-[40rem]/table:flex">
            {(selectable && rows.length > 0) || sortOptions.length > 0 ? (
              <div className="flex items-center gap-3 px-1">
                {selectable && rows.length > 0 ? (
                  <label className="text-pw-ink-2 flex cursor-pointer items-center gap-2 text-[0.875rem] font-semibold">
                    <Box
                      checked={all}
                      indeterminate={some}
                      label="Select all rows"
                      onChange={(on) => setChosen(on ? new Set(rows.map((r) => r.id)) : new Set())}
                    />
                    All
                  </label>
                ) : null}
                {sortOptions.length > 0 ? (
                  <div className="ml-auto flex min-w-0 items-center gap-2">
                    <span className="text-pw-ink-3 shrink-0 text-[0.8125rem]">Sort by</span>
                    <Select
                      width="s"
                      className="min-h-10 text-[0.875rem]"
                      placeholder="As listed"
                      options={sortOptions}
                      value={sort ? `${sort.key}:${sort.dir}` : null}
                      onValueChange={(v) => {
                        if (!v) return setSort(null);
                        const [key = "", dir] = v.split(":");
                        setSort({ key, dir: dir === "descending" ? "descending" : "ascending" });
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
            {sorted.length === 0 ? (
              <p className="text-pw-ink-2 bg-pw-surface rounded-pw-card shadow-pw-card m-0 px-4 py-10 text-center text-[0.9375rem]">
                {empty}
              </p>
            ) : (
              groups.map((g) => (
                <div key={g.name ?? ""} className="flex flex-col gap-2">
                  {g.name !== null ? (
                    <h4 className="text-pw-ink-2 m-0 px-1 text-[0.8125rem] font-semibold">
                      {g.name}
                      <span className="text-pw-ink-3 ml-2 font-normal">{g.rows.length}</span>
                    </h4>
                  ) : null}
                  {/* One card per row (owner comment, 29 Nov 2026), two across once there is room for two. */}
                  <ul
                    aria-label={g.name !== null ? `${caption}: ${g.name}` : caption}
                    className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3 p-0"
                  >
                    {g.rows.map((r) => (
                      <RowCard
                        key={r.id}
                        on={chosen.has(r.id)}
                        isOpen={open.has(r.id)}
                        box={
                          selectable ? (
                            <Box
                              checked={chosen.has(r.id)}
                              label={`Select ${label(r)}`}
                              onChange={(v) => toggle(r.id, v)}
                            />
                          ) : null
                        }
                        title={primary ? named(r, primary) : null}
                        trailing={columns
                          .filter((c) => c !== primary && place(c) === "trailing")
                          .map((c) => ({
                            key: c.key,
                            label: c.header,
                            value: show(r, c),
                            numeric: c.numeric,
                          }))}
                        pairs={columns
                          .filter((c) => c !== primary && place(c) === "pair")
                          .map((c) => ({
                            key: c.key,
                            label: c.header,
                            value: show(r, c),
                            numeric: c.numeric,
                          }))}
                        meta={columns
                          .filter((c) => c !== primary && place(c) === "meta")
                          .map((c) => ({ key: c.key, label: c.header, value: show(r, c) }))}
                        actions={rowActions ? rowActions(r) : null}
                        more={expand ? expand(r) : null}
                        about={label(r)}
                        onMore={() => flip(r.id)}
                      />
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}

// ─── Pager ──────────────────────────────────────────────────────────────────────────────────────────

/** Where the rows are and the way to the next and previous pages: "Showing 21 to 40 of 134". */
export function Pager({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  /** From 1. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const nf = new Intl.NumberFormat("en");
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3">
      <p
        className="text-pw-ink-2 m-0 text-[0.9375rem] tabular-nums in-data-[density=desk]:text-sm"
        aria-live="polite"
      >
        Showing {nf.format(from)} to {nf.format(to)} of {nf.format(total)}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className={cn(buttonClass("outline", "s", page <= 1), "disabled:cursor-not-allowed")}
        >
          <ChevronLeftIcon {...ICON} />
          Previous
        </button>
        <span className="text-pw-ink-2 px-1 text-[0.875rem] tabular-nums in-data-[density=desk]:text-xs">
          Page {page} of {pages}
        </span>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className={cn(buttonClass("outline", "s", page >= pages), "disabled:cursor-not-allowed")}
        >
          Next
          <ChevronRightIcon {...ICON} />
        </button>
      </div>
    </nav>
  );
}

// ─── StatCard ───────────────────────────────────────────────────────────────────────────────────────

/** 1,284 below ten thousand; 12.9K, 4.2M above, so a big number stays short. */
export function compactNumber(n: number): string {
  return Math.abs(n) < 10000
    ? new Intl.NumberFormat("en").format(n)
    : new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/** Which way a number should move: weight in someone losing weight should fall; haemoglobin in anaemia should rise. */
export type Better = "up" | "down";

const TONE = {
  better: "bg-pw-stable-tint text-pw-stable-text",
  caution: "bg-pw-caution-tint text-pw-caution-text",
  critical: "bg-pw-critical-tint text-pw-critical-text",
  neutral: "bg-pw-surface-3 text-pw-ink-2",
} as const;
const TONE_TEXT = {
  better: "text-pw-stable-text",
  caution: "text-pw-caution-text",
  critical: "text-pw-critical-text",
  neutral: "text-pw-ink",
} as const;

/**
 * How a change reads: better (green) when it moves the way it should, worse when it does not (amber, or red only
 * where `worse` says a fall or rise is dangerous), and neutral (grey) when no way is better or nothing changed.
 */
export function trendTone(
  by: number,
  better?: Better,
  worse: "caution" | "critical" = "caution",
): { tone: keyof typeof TONE; word: string | null } {
  if (!better || by === 0) return { tone: "neutral", word: null };
  const good = (by > 0 && better === "up") || (by < 0 && better === "down");
  return good ? { tone: "better", word: "better" } : { tone: worse, word: "worse" };
}

/**
 * One number that matters and how it has moved (after the owner's reference, 28 Nov 2026): the label, the number
 * with "from" what it was, and a tinted pill with the trend. `better` says which way is good for this number, and
 * the pill is green when it moves that way and amber when it does not (red only with `worse="critical"`, where the
 * move is dangerous: oxygen saturation falling). A number with no better way stays grey. The arrow gives the
 * direction and a word ("better", "worse") gives the meaning, so colour is never alone.
 */
export function StatCard({
  label,
  value,
  unit,
  format = compactNumber,
  previous,
  change,
  better,
  worse,
  signed,
  icon,
  size = "l",
  hint,
  className,
}: {
  /** Sentence case, no colon: "Weight". */
  label: string;
  value: number;
  /** After the number: "kg", "%", "min". */
  unit?: string;
  /** How the number is written; compact by default (12.9K). */
  format?: (n: number) => string;
  /** The value it is compared with; the pill shows the change in per cent: "from 94.1 kg". */
  previous?: number;
  /** Instead of `previous`, a change in units against a named period: { by: 6, period: "last Tuesday" }. */
  change?: { by: number; period: string; noun?: [string, string] };
  /** Which way is good for this number. Leave out when neither is. */
  better?: Better;
  /** How a move the wrong way reads: amber by default, red where it is dangerous. */
  worse?: "caution" | "critical";
  /** The value is itself a change ("+ 2.1 kg"): it shows its sign and takes the trend's colour. */
  signed?: boolean;
  /** A small symbol in a round tile, for a desk dashboard. */
  icon?: ReactNode;
  /** l: a headline figure; m: a dashboard figure; s: a compact one, no trend pill. */
  size?: "l" | "m" | "s";
  hint?: ReactNode;
  className?: string;
}) {
  const sep = unit === "%" ? "" : " ";
  const by = previous != null ? value - previous : (change?.by ?? 0);
  const has = previous != null || change != null;
  const { tone, word } = trendTone(signed ? value : by, better, worse);
  const pct = previous != null && previous !== 0 ? Math.abs((by / Math.abs(previous)) * 100) : null;
  const Arrow = by > 0 ? TrendingUpIcon : by < 0 ? TrendingDownIcon : MoveRightIcon;
  const [more, fewer] = change?.noun ?? ["more", "fewer"];
  const direction = by > 0 ? "Up" : by < 0 ? "Down" : "No change";
  const pillText = pct != null ? `${pct.toFixed(2)}%` : change ? format(Math.abs(change.by)) : "";
  const shown = signed
    ? `${value > 0 ? "+ " : value < 0 ? "- " : ""}${format(Math.abs(value))}`
    : format(value);
  const from =
    previous != null
      ? `from ${format(previous)}${unit ? `${sep}${unit}` : ""}`
      : change
        ? change.by === 0
          ? `same as ${change.period}`
          : `${format(Math.abs(change.by))} ${change.by > 0 ? more : fewer} than ${change.period}`
        : null;
  const big = size === "l";
  const small = size === "s";
  return (
    <section
      className={cn(
        CARD_SURFACE,
        // The pill sits at the right when there is room, and drops below when the card is narrow.
        "flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2",
        big
          ? "p-6 in-data-[density=desk]:p-5"
          : small
            ? "p-3 in-data-[density=desk]:p-2.5"
            : "p-5 in-data-[density=desk]:p-4",
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden
          className="bg-pw-surface-3 text-pw-ink-2 grid size-12 shrink-0 place-items-center rounded-full in-data-[density=desk]:size-10 [&_svg]:size-5"
        >
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-[9rem] flex-1 flex-col gap-1">
        <h3
          className={cn(
            "text-pw-ink-3 m-0 font-medium",
            small
              ? "text-[0.8125rem] in-data-[density=desk]:text-xs"
              : "text-[0.9375rem] in-data-[density=desk]:text-[0.8125rem]",
          )}
        >
          {label}
        </h3>
        <p className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            className={cn(
              "leading-none font-semibold tracking-tight",
              signed ? TONE_TEXT[tone] : "text-pw-ink",
              big
                ? "text-[2.25rem] in-data-[density=desk]:text-[2rem]"
                : small
                  ? "text-[1.125rem] in-data-[density=desk]:text-base"
                  : "text-[1.75rem] in-data-[density=desk]:text-[1.5rem]",
            )}
          >
            {shown}
            {unit ? (
              <span
                className={cn(
                  "text-pw-ink-3 text-[0.5em] font-semibold tracking-normal",
                  sep && "ml-1",
                )}
              >
                {unit}
              </span>
            ) : null}
          </span>
          {from && !small ? (
            <span className="text-pw-ink-3 text-[0.8125rem] in-data-[density=desk]:text-xs">
              {from}
              {word ? (
                <span className={cn("font-semibold", TONE_TEXT[tone])}> · {word}</span>
              ) : null}
            </span>
          ) : signed && word ? (
            <span className={cn("text-[0.8125rem] font-semibold", TONE_TEXT[tone])}>{word}</span>
          ) : null}
        </p>
        {hint ? (
          <p className="text-pw-ink-3 m-0 text-[0.8125rem] in-data-[density=desk]:text-xs">
            {hint}
          </p>
        ) : null}
      </div>
      {has && !small && !signed ? (
        <span
          className={cn(
            "ml-auto inline-flex shrink-0 items-center gap-1 self-center rounded-[8px] px-2 py-1 text-[0.875rem] font-semibold tabular-nums",
            "in-data-[density=desk]:text-[0.8125rem]",
            TONE[tone],
          )}
        >
          <Arrow {...ICON} strokeWidth={2.2} className="size-4" />
          <span className="sr-only">{direction} </span>
          {pillText}
          {word ? <span className="sr-only">, {word}</span> : null}
        </span>
      ) : null}
    </section>
  );
}

// ─── Compact stats ──────────────────────────────────────────────────────────────────────────────────

export interface StatItem {
  label: string;
  value: number;
  unit?: string;
  previous?: number;
  better?: Better;
  worse?: "caution" | "critical";
  format?: (n: number) => string;
}

function TrendMark({ s }: { s: StatItem }) {
  if (s.previous == null) return null;
  const by = s.value - s.previous;
  const { tone, word } = trendTone(by, s.better, s.worse);
  const Arrow = by > 0 ? TrendingUpIcon : by < 0 ? TrendingDownIcon : MoveRightIcon;
  const pct = s.previous !== 0 ? Math.abs((by / Math.abs(s.previous)) * 100) : null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 text-[0.8125rem] font-semibold tabular-nums in-data-[density=desk]:text-xs",
        TONE_TEXT[tone] === "text-pw-ink" ? "text-pw-ink-3" : TONE_TEXT[tone],
      )}
    >
      <Arrow {...ICON} strokeWidth={2.2} className="size-3.5" />
      <span className="sr-only">{by > 0 ? "Up" : by < 0 ? "Down" : "No change"} </span>
      {pct != null ? `${pct.toFixed(1)}%` : null}
      {word ? <span className="sr-only">, {word}</span> : null}
    </span>
  );
}

const statValue = (s: StatItem) =>
  `${(s.format ?? compactNumber)(s.value)}${s.unit ? `${s.unit === "%" ? "" : " "}${s.unit}` : ""}`;

/**
 * Compact: several figures in one card, split by hairlines (owner comment, 28 Nov 2026). Two across on a phone, all
 * in a row when there is room. Each keeps its trend as a small arrow and per cent in the trend's colour, with the
 * meaning spoken, so a dashboard header costs one card's height.
 */
export function StatStrip({
  items,
  className,
}: {
  items: readonly StatItem[];
  className?: string;
}) {
  return (
    // Sized by its column, like the Table; two across until the strip itself has 36rem, then all in a row.
    <div
      className={cn("@container/strip grid w-full min-w-0 grid-cols-[minmax(0,80rem)]", className)}
    >
      <section
        className={cn(
          CARD_SURFACE,
          "grid grid-cols-2 overflow-hidden p-0 @[36rem]/strip:auto-cols-fr @[36rem]/strip:grid-flow-col @[36rem]/strip:grid-cols-none",
        )}
      >
        {items.map((s, i) => (
          <div
            key={s.label}
            className={cn(
              "border-pw-line flex min-w-0 flex-col gap-1 px-4 py-3 in-data-[density=desk]:px-3 in-data-[density=desk]:py-2.5",
              i % 2 === 1 && "border-l",
              i >= 2 && "border-t @[36rem]/strip:border-t-0",
              i > 0 && "@[36rem]/strip:border-l",
            )}
          >
            <span className="text-pw-ink-3 truncate text-[0.8125rem] font-medium in-data-[density=desk]:text-xs">
              {s.label}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-pw-ink text-[1.25rem] leading-tight font-semibold in-data-[density=desk]:text-[1.0625rem]">
                {statValue(s)}
              </span>
              <TrendMark s={s} />
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}

/**
 * Most compact: one figure on one line, for a sidebar, a patient band or a list: the label at the left, the number
 * and its trend at the right. No card of its own; put several in a list or a Card.
 */
export function StatLine({ className, ...s }: StatItem & { className?: string }) {
  return (
    <div
      className={cn(
        "border-pw-line flex min-h-11 items-center justify-between gap-3 border-b py-2 last:border-b-0 in-data-[density=desk]:min-h-9 in-data-[density=desk]:py-1.5",
        className,
      )}
    >
      <span className="text-pw-ink-2 min-w-0 truncate text-[0.9375rem] in-data-[density=desk]:text-[0.8125rem]">
        {s.label}
      </span>
      <span className="flex shrink-0 items-baseline gap-2">
        <span className="text-pw-ink text-[0.9375rem] font-semibold tabular-nums in-data-[density=desk]:text-[0.8125rem]">
          {statValue(s)}
        </span>
        <TrendMark s={s} />
      </span>
    </div>
  );
}

// ─── Tile grid ──────────────────────────────────────────────────────────────────────────────────────

/**
 * One thing in a TileGrid: its code ("Bed 03"), a state as a dot and a word, the reading that matters with a
 * smaller detail beside it, what it is, and a meter when the reading is part of a whole. A health tone (`stable`,
 * `caution`, `critical`) is for a patient's clinical state only; a bed, a room or a machine stays `pending` or
 * `info`, and its word says the rest.
 */
export interface TileItem {
  id: string;
  code: string;
  label: string;
  value: string;
  detail?: string;
  state?: { tone: StatusTone; word: string };
  meter?: { value: number; max: number; label: string };
}

/** A figure under the tiles: "Beds filled 22 of 24". */
export interface TileSummary {
  label: string;
  value: string;
  of?: string;
  tone?: "caution" | "critical";
}

const DOT: Record<StatusTone, string> = {
  stable: "bg-pw-stable-text",
  caution: "bg-pw-caution-text",
  critical: "bg-pw-critical-text",
  pending: "bg-pw-ink-3",
  info: "bg-pw-info-text",
};
const HEALTH = new Set<StatusTone>(["stable", "caution", "critical"]);
const HEALTH_TEXT: Partial<Record<StatusTone, string>> = {
  caution: "text-pw-caution-text",
  critical: "text-pw-critical-text",
};

function Tile({ t }: { t: TileItem }) {
  const tone = t.state?.tone;
  const health = tone && HEALTH.has(tone);
  const pct = t.meter ? Math.max(0, Math.min(1, t.meter.value / (t.meter.max || 1))) : 0;
  return (
    <li
      className={cn(
        "bg-pw-surface-2 flex min-w-0 flex-col gap-1.5 rounded-[16px] border border-transparent p-3.5",
        "in-data-[density=desk]:gap-1 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-3",
        tone === "critical" && "border-pw-critical-text",
      )}
    >
      {/* The state word never truncates: when the tile is narrow it wraps under the code instead. */}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
        <span className="text-pw-ink-2 shrink-0 font-mono text-[0.8125rem] in-data-[density=desk]:text-xs">
          {t.code}
        </span>
        {t.state ? (
          <span className="text-pw-ink-2 flex min-w-0 items-center gap-1.5 text-[0.75rem] leading-tight font-semibold in-data-[density=desk]:text-[0.6875rem]">
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[t.state.tone])} />
            {t.state.word}
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
        <span
          className={cn(
            "text-pw-ink text-[1.25rem] leading-tight font-semibold tabular-nums in-data-[density=desk]:text-[1.0625rem]",
            health && HEALTH_TEXT[tone],
          )}
        >
          {t.value}
        </span>
        {t.detail ? (
          <span className="text-pw-ink-3 text-[0.8125rem] tabular-nums in-data-[density=desk]:text-xs">
            {t.detail}
          </span>
        ) : null}
      </div>
      <span className="text-pw-ink-2 text-[0.875rem] leading-snug in-data-[density=desk]:text-[0.8125rem]">
        {t.label}
      </span>
      {t.meter ? (
        <span
          role="meter"
          aria-label={t.meter.label}
          aria-valuemin={0}
          aria-valuemax={t.meter.max}
          aria-valuenow={t.meter.value}
          className="bg-pw-surface-3 mt-1 block h-1.5 overflow-hidden rounded-full"
        >
          <span
            className={cn(
              "block h-full rounded-full transition-[width] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
              health ? DOT[tone] : "bg-pw-accent",
            )}
            style={{ width: `${pct * 100}%` }}
          />
        </span>
      ) : null}
    </li>
  );
}

/**
 * Many like things at a glance (after the owner's reference, 29 Nov 2026): a card with a heading, one small card per
 * thing in a grid, and a row of figures under them. Each tile is its own card, so a tile can be read, and later
 * pressed, on its own. The grid follows the space it is given: as many tiles across as fit at 9.5rem each.
 */
export function TileGrid({
  title,
  description,
  icon: Icon,
  status,
  items,
  summary,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  /** What needs a look now, at the top right: usually a StatusTag ("Bed 08 high"). */
  status?: ReactNode;
  items: readonly TileItem[];
  summary?: readonly TileSummary[];
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("grid w-full min-w-0 grid-cols-[minmax(0,80rem)]", className)}>
      <section
        aria-labelledby={id}
        className={cn(CARD_SURFACE, "shadow-pw-card flex flex-col gap-4 border border-transparent")}
      >
        <header className="flex flex-wrap items-start gap-3">
          {Icon ? (
            <span
              aria-hidden
              className="bg-pw-accent-tint text-pw-accent-text grid size-11 shrink-0 place-items-center rounded-[14px] in-data-[density=desk]:size-9 in-data-[density=desk]:rounded-[10px]"
            >
              <Icon {...ICON} className="size-5 in-data-[density=desk]:size-4" />
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h3
              id={id}
              className="text-pw-ink m-0 text-[1.0625rem] font-semibold in-data-[density=desk]:text-[0.9375rem]"
            >
              {title}
            </h3>
            {description ? (
              <p className="text-pw-ink-3 m-0 text-[0.875rem] in-data-[density=desk]:text-[0.8125rem]">
                {description}
              </p>
            ) : null}
          </div>
          {status ? <div className="ml-auto shrink-0">{status}</div> : null}
        </header>
        <ul
          aria-label={title}
          className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2.5 p-0 in-data-[density=desk]:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] in-data-[density=desk]:gap-2"
        >
          {items.map((t) => (
            <Tile key={t.id} t={t} />
          ))}
        </ul>
        {summary?.length ? (
          <dl className="border-pw-line m-0 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-x-4 gap-y-3 border-t pt-4">
            {summary.map((s) => (
              <div key={s.label} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-pw-ink-3 text-[0.8125rem] in-data-[density=desk]:text-xs">
                  {s.label}
                </dt>
                <dd className="m-0 flex flex-wrap items-baseline gap-x-1.5">
                  <span
                    className={cn(
                      "text-pw-ink text-[1.375rem] leading-tight font-semibold tabular-nums in-data-[density=desk]:text-[1.125rem]",
                      s.tone && HEALTH_TEXT[s.tone],
                    )}
                  >
                    {s.value}
                  </span>
                  {s.of ? (
                    <span className="text-pw-ink-3 text-[0.8125rem] in-data-[density=desk]:text-xs">
                      {s.of}
                    </span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>
    </div>
  );
}
