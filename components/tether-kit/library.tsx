"use client";

import type { InputHTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LoaderCircleIcon,
  PaperclipIcon,
  SearchIcon,
  SendIcon,
  XIcon,
} from "lucide-react";

import { Button, FieldTrail, IconButton } from "./button";
import { cx, EASE, FOCUS, ICON, NUM, OFF, roveKeys, TOUCH } from "./core";
import { Unfold } from "./dense";
import { Popover } from "./feedback";
import { Input } from "./form";
import { Count } from "./tag";

/**
 * The library edition's general parts: the ones every workspace needs and the kit did not yet have. Catalogue and
 * use cases: docs/tether-kit/CATALOGUE.md. Each takes its words as props and holds no clinical wording (rule K6).
 */

type Ids = { id?: string; "aria-describedby"?: string; "aria-invalid"?: true };
const SPIN = "size-3.5 animate-spin motion-reduce:animate-none";

/* ───────────────────────────── Search and password ───────────────────────────── */

/**
 * The one search box: a magnifier, the words, then a spinner while it looks, a clear button once there is
 * something to clear, or the shortcut that reaches it. Enter submits; Esc clears. `results` is read out as it
 * changes ("4 patients"), so a screen-reader user hears what a sighted one sees.
 */
export function SearchField({
  label,
  value,
  onChange,
  onSubmit,
  placeholder,
  busy,
  results,
  shortcut,
  clearLabel = "Clear search",
  className,
  bare,
  clearable = true,
  autoFocus,
  onKeyDown,
  ...ids
}: Ids & {
  /** The accessible name: "Search patients". A search box has no visible label, so this is required. */
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit?: (v: string) => void;
  placeholder?: string;
  busy?: boolean;
  results?: string;
  shortcut?: string;
  clearLabel?: string;
  className?: string;
  /**
   * No frame of its own: the icon, the box and the end sit on whatever holds them. For a search that is the head of
   * a panel which already has an edge, such as the command palette. The holder shows where focus is.
   */
  bare?: boolean;
  /**
   * False where Escape and the clear button belong to the holder (a palette closes on Escape). The bare box is then a
   * plain text box with the search role, because a browser's own search box swallows the first Escape to clear itself.
   */
  clearable?: boolean;
  autoFocus?: boolean;
  /** Runs first. Call `preventDefault` to keep a key (arrows in a list) from the box's own handling. */
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === "Enter") onSubmit?.(value);
    if (e.key === "Escape" && value && clearable) {
      e.stopPropagation();
      onChange("");
    }
  };
  const trail = (
    <FieldTrail
      busy={busy}
      bare={bare}
      shortcut={shortcut}
      clearLabel={clearLabel}
      onClear={
        clearable && value
          ? () => {
              onChange("");
              ref.current?.focus();
            }
          : undefined
      }
    />
  );
  const said = (
    <span role="status" aria-live="polite" className="sr-only">
      {results}
    </span>
  );
  if (bare)
    return (
      <>
        <label className={cx("flex items-center gap-2", className)}>
          <SearchIcon {...ICON} className="text-tk-ink-3 size-3.5" />
          <input
            {...ids}
            ref={ref}
            type={clearable ? "search" : "text"}
            role={clearable ? undefined : "searchbox"}
            autoFocus={autoFocus}
            aria-label={label}
            aria-busy={busy || undefined}
            value={value}
            placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={keys}
            className="text-title text-tk-ink placeholder:text-tk-ink-4 min-w-0 flex-1 bg-transparent outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {trail}
        </label>
        {said}
      </>
    );
  return (
    <>
      <Input
        {...ids}
        inputRef={ref}
        type="search"
        autoFocus={autoFocus}
        aria-label={label}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={keys}
        className={cx("[&_input::-webkit-search-cancel-button]:hidden", className)}
        lead={<SearchIcon {...ICON} className="size-3.5" />}
        trail={trail}
      />
      {said}
    </>
  );
}

/** A password or PIN that can be shown while it is typed. The button says what it will do, and its state is read out. */
export function PasswordField({
  words = { show: "Show password", hide: "Hide password" },
  className,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "width"> & {
  words?: { show: string; hide: string };
}) {
  const [shown, setShown] = useState(false);
  return (
    <Input
      autoComplete="current-password"
      {...rest}
      type={shown ? "text" : "password"}
      className={className}
      trail={
        <IconButton
          label={shown ? words.hide : words.show}
          aria-pressed={shown}
          size="s"
          onClick={() => setShown((s) => !s)}
        >
          {shown ? (
            <EyeOffIcon {...ICON} className="size-3.5" />
          ) : (
            <EyeIcon {...ICON} className="size-3.5" />
          )}
        </IconButton>
      }
    />
  );
}

/* ───────────────────────────── Accordion ───────────────────────────── */

export interface AccordionItem {
  id: string;
  title: string;
  /** A plain icon before the title. Decoration: the title carries the meaning. */
  icon?: ReactNode;
  /** A few words on the closed row: a count, a state ("3 answered"). */
  summary?: ReactNode;
  body: ReactNode;
  /** Why this section cannot be opened. The row stays focusable and says so (rule S4). */
  disabledReason?: string;
}

/**
 * Sections that open in place, one at a time unless `multiple`. Use it when the reader needs one section's detail
 * and only the titles of the rest; for a single fold use `Disclosure`. Up, Down, Home and End move between the
 * titles. The body unfolds where it sits (rule M4) and stands still under reduced motion.
 */
export function Accordion({
  label,
  items,
  multiple,
  defaultOpen = [],
  onToggle,
}: {
  label: string;
  items: readonly AccordionItem[];
  multiple?: boolean;
  defaultOpen?: readonly string[];
  onToggle?: (id: string, open: boolean) => void;
}) {
  const [open, setOpen] = useState<readonly string[]>(defaultOpen);
  const base = useId();
  const toggle = (id: string) => {
    const was = open.includes(id);
    setOpen(was ? open.filter((x) => x !== id) : multiple ? [...open, id] : [id]);
    onToggle?.(id, !was);
  };
  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={(e) => roveKeys(e, "[data-tk-acc]", "y")}
      className="rounded-card border-tk-line bg-tk-surface divide-tk-line divide-y border"
    >
      {items.map((it) => {
        const on = open.includes(it.id);
        return (
          <div key={it.id}>
            <h4 className="text-ui m-0">
              <button
                type="button"
                data-tk-acc
                id={`${base}-${it.id}-h`}
                aria-expanded={on}
                aria-controls={`${base}-${it.id}-b`}
                aria-disabled={it.disabledReason ? true : undefined}
                title={it.disabledReason}
                onClick={() => (it.disabledReason ? undefined : toggle(it.id))}
                className={cx(
                  "text-ui text-tk-ink flex min-h-8 w-full items-center gap-2 px-3 py-1 text-left font-medium",
                  !it.disabledReason && "hover:bg-tk-hover",
                  TOUCH,
                  FOCUS,
                  EASE,
                  OFF,
                )}
              >
                {it.icon ? (
                  <span aria-hidden className="text-tk-ink-3 inline-flex shrink-0 [&>svg]:size-3.5">
                    {it.icon}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1">
                  {it.title}
                  {it.disabledReason ? (
                    <span className="text-cap text-tk-ink-3 block font-normal">
                      {it.disabledReason}
                    </span>
                  ) : null}
                </span>
                {it.summary ? (
                  <span className="text-cap text-tk-ink-3 font-normal">{it.summary}</span>
                ) : null}
                <ChevronRightIcon
                  {...ICON}
                  className={cx("text-tk-ink-3 size-3.5 shrink-0", on && "rotate-90")}
                />
              </button>
            </h4>
            <div id={`${base}-${it.id}-b`} role="region" aria-labelledby={`${base}-${it.id}-h`}>
              <Unfold open={on}>
                <div className="px-3 pt-1 pb-3">{it.body}</div>
              </Unfold>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── Tree navigation ───────────────────────────── */

export interface TreeNode {
  id: string;
  label: string;
  icon?: ReactNode;
  /** How many things are inside or waiting. A count, never a status (rule T4). */
  count?: number;
  children?: readonly TreeNode[];
}

/**
 * Places inside places: wards in a block, clinics in a department, folders of documents. A branch opens and
 * closes; a leaf goes somewhere. The arrow keys work as in any tree: Up and Down move, Right opens or steps in,
 * Left closes or steps out, Home and End jump, Enter or Space acts. The current place is the accent tint with
 * its words read as "current page" (rule S1); a place hue is never used here (rule C6).
 */
export function TreeNav({
  label,
  nodes,
  current,
  onGo,
  defaultExpanded = [],
}: {
  label: string;
  nodes: readonly TreeNode[];
  current?: string;
  onGo: (id: string) => void;
  defaultExpanded?: readonly string[];
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(defaultExpanded));
  const [focus, setFocus] = useState<string | undefined>(current ?? nodes[0]?.id);
  const flip = (id: string, to?: boolean) =>
    setOpen((s) => {
      const n = new Set(s);
      if (to ?? !n.has(id)) n.add(id);
      else n.delete(id);
      return n;
    });
  const act = (n: TreeNode) => (n.children?.length ? flip(n.id) : onGo(n.id));
  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const el = document.activeElement as HTMLElement | null;
    const id = el?.dataset.tkTree;
    if (!id) return;
    const branch = el.hasAttribute("aria-expanded");
    const isOpen = el.getAttribute("aria-expanded") === "true";
    if (e.key === "ArrowRight" && branch && !isOpen) {
      e.preventDefault();
      flip(id, true);
    } else if (e.key === "ArrowLeft" && branch && isOpen) {
      e.preventDefault();
      flip(id, false);
    } else if (e.key === "ArrowLeft" && el.dataset.tkParent) {
      e.preventDefault();
      e.currentTarget
        .querySelector<HTMLElement>(`[data-tk-tree="${CSS.escape(el.dataset.tkParent)}"]`)
        ?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      el.click();
    } else {
      const key = e.key === "ArrowRight" ? "ArrowDown" : e.key;
      roveKeys(
        { key, currentTarget: e.currentTarget, preventDefault: () => e.preventDefault() },
        "[data-tk-tree]",
        "y",
      );
    }
  };
  const draw = (list: readonly TreeNode[], level: number, parent?: string): ReactNode =>
    list.map((n) => {
      const kids = n.children?.length ? n.children : null;
      const isOpen = kids ? open.has(n.id) : undefined;
      const here = n.id === current;
      return (
        <li key={n.id} role="none">
          <div
            role="treeitem"
            data-tk-tree={n.id}
            data-tk-parent={parent}
            aria-level={level}
            aria-expanded={isOpen}
            aria-selected={here}
            aria-current={here ? "page" : undefined}
            tabIndex={n.id === focus ? 0 : -1}
            onFocus={() => setFocus(n.id)}
            onClick={() => act(n)}
            style={{ paddingInlineStart: `${0.5 + (level - 1) * 1}rem` }}
            className={cx(
              "rounded-ctl text-ui flex min-h-7 cursor-pointer items-center gap-1.5 pr-2 select-none",
              TOUCH,
              FOCUS,
              EASE,
              here
                ? "bg-tk-accent-tint text-tk-accent font-medium"
                : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
            )}
          >
            <span aria-hidden className="inline-flex size-3.5 shrink-0 items-center justify-center">
              {kids ? (
                <ChevronRightIcon {...ICON} className={cx("size-3.5", isOpen && "rotate-90")} />
              ) : null}
            </span>
            {n.icon ? (
              <span aria-hidden className="inline-flex shrink-0 [&>svg]:size-3.5">
                {n.icon}
              </span>
            ) : null}
            <span className="min-w-0 flex-1">{n.label}</span>
            {n.count != null ? <Count max={99}>{n.count}</Count> : null}
          </div>
          {kids && isOpen ? (
            <ul role="group" className="m-0 flex list-none flex-col gap-0.5 p-0 pt-0.5">
              {draw(kids, level + 1, n.id)}
            </ul>
          ) : null}
        </li>
      );
    });
  return (
    <ul
      role="tree"
      aria-label={label}
      onKeyDown={onKey}
      className="m-0 flex list-none flex-col gap-0.5 p-0"
    >
      {draw(nodes, 1)}
    </ul>
  );
}

/* ───────────────────────────── List rows ───────────────────────────── */

/** A list of rows parted by hairlines. `bordered` puts it on its own card; leave it off inside a `Card flush`. */
export function RowList({
  label,
  bordered,
  children,
}: {
  label: string;
  bordered?: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      aria-label={label}
      className={cx(
        "divide-tk-line m-0 flex list-none flex-col divide-y p-0",
        bordered && "rounded-card border-tk-line bg-tk-surface overflow-hidden border",
      )}
    >
      {children}
    </ul>
  );
}

/**
 * One row of a list: a mark, a title, a line under it, then a value or an action on the right. With `onGo` or
 * `href` the whole row is the target and a chevron says it leads somewhere. The title wraps (rule N7). For rows
 * the reader compares down a column, use `DataTable`.
 */
export function ListRow({
  lead,
  title,
  note,
  meta,
  action,
  onGo,
  href,
  selected,
  disabledReason,
}: {
  /** An icon, avatar or tag before the title. */
  lead?: ReactNode;
  title: ReactNode;
  note?: ReactNode;
  /** The value on the right: a time, a count, a tag. */
  meta?: ReactNode;
  /** A control on the right, for a row that is not itself a target. */
  action?: ReactNode;
  onGo?: () => void;
  href?: string;
  /** This row is the chosen one: accent tint, and read as current (rule S1). */
  selected?: boolean;
  disabledReason?: string;
}) {
  const target = !!(onGo || href);
  const body = (
    <>
      {lead ? (
        <span className="text-tk-ink-3 inline-flex shrink-0 items-center">{lead}</span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        {note || disabledReason ? (
          <span className="text-cap text-tk-ink-3">{disabledReason ?? note}</span>
        ) : null}
      </span>
      {meta ? <span className={cx("text-cap text-tk-ink-2 shrink-0", NUM)}>{meta}</span> : null}
      {target ? <ChevronRightIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" /> : action}
    </>
  );
  const row = cx(
    "flex min-h-8 w-full items-center gap-2 px-3 py-1.5 text-left no-underline",
    selected && "bg-tk-accent-tint",
    TOUCH,
  );
  const live = cx(row, !selected && !disabledReason && "hover:bg-tk-hover", FOCUS, EASE, OFF);
  return (
    <li>
      {href && !disabledReason ? (
        <a href={href} onClick={onGo} aria-current={selected ? "true" : undefined} className={live}>
          {body}
        </a>
      ) : target ? (
        <button
          type="button"
          aria-current={selected ? "true" : undefined}
          aria-disabled={disabledReason ? true : undefined}
          onClick={disabledReason ? undefined : onGo}
          className={live}
        >
          {body}
        </button>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

/* ───────────────────────────── Calendar and date picker ───────────────────────────── */

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (t: number) => {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const valid = (iso: string | undefined): iso is string =>
  !!iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(utc(iso));

/** The weeks of a month, Monday first, as YYYY-MM-DD; days outside the month are `null`. `month` is 0 to 11. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = Date.UTC(year, month, 1);
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => isoOf(first + i * DAY)),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

export interface CalendarProps {
  label: string;
  /** The chosen day, YYYY-MM-DD, or "" for none. */
  value: string;
  onChange: (iso: string) => void;
  /** The first and last day that may be chosen. */
  min?: string;
  max?: string;
  /** Today, YYYY-MM-DD. Pass it from the server so the screen and the record agree; else the device's date. */
  today?: string;
  /** A span of days to show as chosen, ends included: the ends take the chosen look, the days between a tint. */
  range?: { from: string; to: string };
  /** Why a day cannot be chosen ("Clinic closed"); return nothing for a day that can. */
  unavailable?: (iso: string) => string | undefined;
  words?: { prev: string; next: string; today: string; outOfRange: string };
  locale?: string;
}

/**
 * A month of days to choose one from. Weeks start on Monday. Arrow keys move by a day or a week, Home and End go
 * to the ends of the week, Page Up and Page Down change the month. The chosen day is the accent tint and edge
 * (rule S1); today is marked with a dot and read as "today". A day that cannot be chosen says why.
 */
export function Calendar({
  label,
  value,
  onChange,
  min,
  max,
  today,
  range,
  unavailable,
  words = {
    prev: "Previous month",
    next: "Next month",
    today: "today",
    outOfRange: "Outside the dates allowed",
  },
  locale = "en-GB",
}: CalendarProps) {
  const now = useMemo(() => {
    if (valid(today)) return today;
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, [today]);
  const [cursor, setCursor] = useState(valid(value) ? value : now);
  const grid = useRef<HTMLTableElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-tk-day="${cursor}"]`)?.focus();
  }, [cursor]);
  const [y, m] = [Number(cursor.slice(0, 4)), Number(cursor.slice(5, 7)) - 1];
  const weeks = useMemo(() => monthGrid(y, m), [y, m]);
  const fmt = (o: Intl.DateTimeFormatOptions) => (iso: string) =>
    new Date(utc(iso)).toLocaleDateString(locale, { ...o, timeZone: "UTC" });
  const title = fmt({ month: "long", year: "numeric" })(cursor);
  /* Built from its parts, so the words do not change with the device's punctuation for a date. */
  const full = (iso: string) =>
    `${fmt({ weekday: "long" })(iso)} ${Number(iso.slice(8))} ${fmt({ month: "long" })(iso)} ${iso.slice(0, 4)}`;
  const why = (iso: string) =>
    (min && iso < min) || (max && iso > max) ? words.outOfRange : unavailable?.(iso);
  const go = (iso: string, focus = true) => {
    moved.current = focus;
    setCursor(iso);
  };
  const shiftMonth = (by: number, focus = false) => {
    const last = new Date(Date.UTC(y, m + by + 1, 0)).getUTCDate();
    go(isoOf(Date.UTC(y, m + by, Math.min(Number(cursor.slice(8)), last))), focus);
  };
  const onKey = (e: KeyboardEvent<HTMLTableElement>) => {
    const t = utc(cursor);
    const dow = (new Date(t).getUTCDay() + 6) % 7;
    const step: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -dow,
      End: 6 - dow,
    };
    if (e.key in step) {
      e.preventDefault();
      go(isoOf(t + step[e.key]! * DAY));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      shiftMonth(e.key === "PageUp" ? -1 : 1, true);
    }
  };
  const heads = weeks.find((w) => w.every(Boolean)) ?? [];
  return (
    <div role="group" aria-label={label} className="inline-flex flex-col gap-1 p-1">
      <div className="flex items-center gap-1">
        <IconButton label={words.prev} size="s" onClick={() => shiftMonth(-1)}>
          <ChevronLeftIcon {...ICON} className="size-3.5" />
        </IconButton>
        <span aria-live="polite" className="text-ui text-tk-ink flex-1 text-center font-semibold">
          {title}
        </span>
        <IconButton label={words.next} size="s" onClick={() => shiftMonth(1)}>
          <ChevronRightIcon {...ICON} className="size-3.5" />
        </IconButton>
      </div>
      <table
        ref={grid}
        role="grid"
        aria-label={title}
        onKeyDown={onKey}
        className="border-separate border-spacing-0.5"
      >
        <thead>
          <tr>
            {heads.map((iso) => (
              <th
                key={iso}
                scope="col"
                abbr={fmt({ weekday: "long" })(iso!)}
                className="text-micro text-tk-ink-3 size-7 font-medium"
              >
                {fmt({ weekday: "short" })(iso!).slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, wi) => (
            <tr key={wi}>
              {w.map((iso, di) => {
                if (!iso) return <td key={di} />;
                const chosen = iso === value || iso === range?.from || iso === range?.to;
                const between = !!range?.from && !!range.to && iso > range.from && iso < range.to;
                const off = why(iso);
                const isToday = iso === now;
                return (
                  <td key={di} role="gridcell" aria-selected={chosen || between} className="p-0">
                    <button
                      type="button"
                      data-tk-day={iso}
                      tabIndex={iso === cursor ? 0 : -1}
                      aria-label={cx(full(iso), isToday && `(${words.today})`, off && `. ${off}`)}
                      aria-current={isToday ? "date" : undefined}
                      aria-disabled={off ? true : undefined}
                      title={off}
                      onClick={() => {
                        if (off) return;
                        go(iso, false);
                        onChange(iso);
                      }}
                      className={cx(
                        "rounded-ctl text-ui relative inline-flex size-7 items-center justify-center border pointer-coarse:size-10",
                        NUM,
                        FOCUS,
                        EASE,
                        OFF,
                        chosen
                          ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent font-semibold"
                          : cx(
                              "text-tk-ink border-transparent",
                              between ? "bg-tk-accent-tint" : !off && "hover:bg-tk-hover",
                            ),
                        isToday && "font-semibold",
                      )}
                    >
                      {Number(iso.slice(8))}
                      {isToday ? (
                        <span
                          aria-hidden
                          className="absolute bottom-0.5 size-1 rounded-full bg-current"
                        />
                      ) : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A date chosen from a calendar that opens under its button: for booking and rostering, where the weekday and the
 * days around it matter. For a date the person knows and types (a date of birth), use `DateField` or
 * `DateOfBirthField`. Esc or a press outside closes it without choosing.
 */
export function DatePicker({
  placeholder,
  className,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...cal
}: CalendarProps & Ids & { placeholder: string; className?: string }) {
  const { value, locale = "en-GB" } = cal;
  const shown = valid(value)
    ? new Date(utc(value)).toLocaleDateString(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;
  return (
    <Popover
      label={cal.label}
      trigger={(p) => (
        <button
          type="button"
          id={id}
          aria-describedby={describedBy}
          {...p}
          className={cx(
            "rounded-ctl bg-tk-surface text-ui hover:bg-tk-hover inline-flex h-7 min-w-44 items-center gap-2 border px-2 text-left",
            invalid ? "border-tk-ink border-2" : "border-tk-line-strong",
            shown ? "text-tk-ink" : "text-tk-ink-3",
            TOUCH,
            FOCUS,
            EASE,
            className,
          )}
        >
          <CalendarIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
          <span className={cx("flex-1", NUM)}>{shown ?? placeholder}</span>
          {shown ? null : <span className="sr-only">. {cal.label}</span>}
        </button>
      )}
    >
      {(close) => (
        <Calendar
          {...cal}
          onChange={(iso) => {
            cal.onChange(iso);
            close();
          }}
        />
      )}
    </Popover>
  );
}

/* ───────────────────────────── Composer ───────────────────────────── */

/**
 * Where a message or a short note is written and sent: a handover message, a note to the ward, a reply to a
 * request. What it is about sits above the words as chips that can be removed; a strip on top says what is
 * happening when something is ("Sending", "Saved as draft"). Ctrl or Cmd with Enter sends. It never sends
 * nothing: with no words the send button says why.
 */
export function Composer({
  label,
  value,
  onChange,
  onSend,
  placeholder,
  context = [],
  onRemoveContext,
  onAttach,
  status,
  busy,
  disabledReason,
  rows = 2,
  words = {
    send: "Send",
    attach: "Attach",
    remove: (what: string) => `Remove ${what}`,
    empty: "Write something to send",
  },
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSend: (v: string) => void;
  placeholder?: string;
  /** What the message is about: the patient, the order, the bed. */
  context?: readonly { id: string; label: string; icon?: ReactNode }[];
  onRemoveContext?: (id: string) => void;
  onAttach?: () => void;
  /** One line above the words on what is happening now. */
  status?: string;
  /** Sending: the button spins and ignores presses, and the words cannot be changed. */
  busy?: boolean;
  /** Why it cannot be sent at all ("You are offline"). */
  disabledReason?: string;
  rows?: number;
  words?: { send: string; attach: string; remove: (what: string) => string; empty: string };
}) {
  const blocked = disabledReason ?? (value.trim() ? undefined : words.empty);
  const send = () => {
    if (!blocked && !busy) onSend(value);
  };
  return (
    <div
      role="group"
      aria-label={label}
      className={cx(
        "rounded-card border-tk-line-strong bg-tk-surface flex flex-col overflow-hidden border",
        "focus-within:border-tk-accent focus-within:outline-tk-accent-line focus-within:outline-2",
        EASE,
      )}
    >
      {status ? (
        <p
          role="status"
          className="border-tk-line bg-tk-sunk text-cap text-tk-ink-2 m-0 flex items-center gap-1.5 border-b px-3 py-1"
        >
          {busy ? <LoaderCircleIcon {...ICON} className={SPIN} /> : null}
          {status}
        </p>
      ) : null}
      {context.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-1 px-2 pt-2">
          {context.map((c) => (
            <li
              key={c.id}
              className="rounded-ctl border-tk-line bg-tk-sunk text-cap text-tk-ink-2 inline-flex min-h-6 items-center gap-1 border pl-1.5 font-medium"
            >
              {c.icon ? (
                <span aria-hidden className="inline-flex [&>svg]:size-3">
                  {c.icon}
                </span>
              ) : null}
              <span className={onRemoveContext ? undefined : "pr-1.5"}>{c.label}</span>
              {onRemoveContext ? (
                <IconButton
                  label={words.remove(c.label)}
                  size="s"
                  onClick={() => onRemoveContext(c.id)}
                >
                  <XIcon {...ICON} className="size-3" />
                </IconButton>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        aria-label={label}
        rows={rows}
        value={value}
        readOnly={busy}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            send();
          }
        }}
        className="text-title text-tk-ink placeholder:text-tk-ink-4 min-h-12 resize-y bg-transparent px-3 py-2 outline-none"
      />
      <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2">
        {onAttach ? (
          <Button
            tone="ghost"
            size="s"
            icon={<PaperclipIcon {...ICON} className="size-3.5" />}
            onClick={onAttach}
          >
            {words.attach}
          </Button>
        ) : null}
        <span className="ml-auto">
          <Button
            tone="primary"
            icon={<SendIcon {...ICON} className="size-3.5" />}
            busy={busy}
            disabledReason={busy ? undefined : blocked}
            kbd="Ctrl ↵"
            onClick={send}
          >
            {words.send}
          </Button>
        </span>
      </div>
    </div>
  );
}

/* ───────────────────────────── Record pager ───────────────────────────── */

/**
 * Stepping through one record at a time inside a dialog or a detail pane: "3 of 12", with back and on. At either
 * end the button stays and says why it will not move. For pages of a table use `Pager`.
 */
export function RecordPager({
  index,
  total,
  onGo,
  words,
}: {
  /** The record shown, counting from 1. */
  index: number;
  total: number;
  onGo: (index: number) => void;
  words: {
    prev: string;
    next: string;
    of: (index: number, total: number) => string;
    first: string;
    last: string;
  };
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <span aria-live="polite" className={cx("text-cap text-tk-ink-2 px-1", NUM)}>
        {words.of(index, total)}
      </span>
      <IconButton
        label={words.prev}
        size="s"
        tone="secondary"
        disabledReason={index <= 1 ? words.first : undefined}
        onClick={() => onGo(index - 1)}
      >
        <ChevronLeftIcon {...ICON} className="size-3.5" />
      </IconButton>
      <IconButton
        label={words.next}
        size="s"
        tone="secondary"
        disabledReason={index >= total ? words.last : undefined}
        onClick={() => onGo(index + 1)}
      >
        <ChevronRightIcon {...ICON} className="size-3.5" />
      </IconButton>
    </span>
  );
}
