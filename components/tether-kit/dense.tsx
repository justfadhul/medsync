"use client";

import type { Option } from "./form";
import type { ComboOption } from "./inputs";
import type { Hue } from "./tag";
import type { CSSProperties, ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, CopyIcon, UserPlusIcon, XIcon } from "lucide-react";

import { IconButton } from "./button";
import {
  ARRIVE,
  arrive,
  cx,
  EASE,
  FOCUS,
  ICON,
  NUM,
  ONE_LINE,
  roveKeys,
  TOUCH,
  UNFOLD,
} from "./core";
import { PersonChip } from "./data";
import { Select, Switch } from "./form";
import { Combobox } from "./inputs";
import { Avatar } from "./surface";
import { HUE_DOT, HUE_FILL } from "./tag";

/* Dense work surfaces: the parts a busy list is made of. A row says many small things at once, so every small
   thing has one fixed shape: an icon and a count, a ring and a fraction, a dot and a word. */

/** An icon and a short value: "2 results", a date range, a time. The label is read out and shown on hover. */
export function Meta({
  icon,
  label,
  children,
  strong,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <span
      title={label}
      className={cx(
        "text-cap inline-flex items-center gap-1",
        ONE_LINE,
        NUM,
        strong ? "text-tk-ink font-medium" : "text-tk-ink-2",
      )}
    >
      <span className="text-tk-ink-3">{icon}</span>
      <span aria-hidden>{children}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** How far through: a ring and the fraction. Accent while under way, solid with a tick when complete. Never a health colour. */
export function ProgressRing({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  const r = 5.5;
  const c = 2 * Math.PI * r;
  const part = total > 0 ? Math.min(1, done / total) : 0;
  const full = total > 0 && done >= total;
  return (
    <span
      title={label}
      className={cx(
        "text-cap inline-flex items-center gap-1",
        ONE_LINE,
        NUM,
        full ? "text-tk-ink font-medium" : "text-tk-ink-2",
      )}
    >
      {full ? (
        <span className="bg-tk-brand text-tk-on-brand inline-flex size-3.5 items-center justify-center rounded-full">
          <CheckIcon {...ICON} className="size-2.5" strokeWidth={3} />
        </span>
      ) : (
        <svg viewBox="0 0 14 14" aria-hidden className="size-3.5 -rotate-90">
          <circle
            cx="7"
            cy="7"
            r={r}
            fill="none"
            strokeWidth="2"
            className="stroke-tk-line-strong"
          />
          <circle
            cx="7"
            cy="7"
            r={r}
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={`${c * part} ${c}`}
            className="stroke-tk-accent"
          />
        </svg>
      )}
      <span aria-hidden>
        {done}/{total}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

const DOT = HUE_DOT;
const SQUARE = HUE_FILL;

/** A step in a pipeline as a dot and a word, for a cell or a dense row. Cool hues only; the word carries the meaning. */
export function Stage({ hue = "slate", children }: { hue?: Hue; children: ReactNode }) {
  return (
    <span className={cx("text-ui text-tk-ink inline-flex items-center gap-1.5", ONE_LINE)}>
      <span className={cx("size-1.5 shrink-0 rounded-full", DOT[hue])} />
      {children}
    </span>
  );
}

/** A named thing (a clinic, a ward, a team) as a lettered square and its name. */
export function EntityChip({
  name,
  hue = "slate",
  letter,
}: {
  name: string;
  hue?: Hue;
  letter?: string;
}) {
  return (
    <span
      className={cx(
        "rounded-mark bg-tk-sunk text-cap text-tk-ink inline-flex h-5 items-center gap-1 pr-1.5 pl-0.5 font-medium",
        ONE_LINE,
      )}
    >
      <span
        aria-hidden
        className={cx(
          "rounded-mark text-micro inline-flex size-4 items-center justify-center font-semibold",
          SQUARE[hue],
        )}
      >
        {(letter ?? name).charAt(0).toUpperCase()}
      </span>
      {name}
    </span>
  );
}

/** A small level out of a few, as filled and empty pips. For priority or load; not for anything clinical. */
export function Pips({ value, max = 3, label }: { value: number; max?: number; label: string }) {
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex items-center gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={cx("h-2.5 w-1 rounded-full", i < value ? "bg-tk-ink" : "bg-tk-line-strong")}
        />
      ))}
    </span>
  );
}

/** Who is here now: faces, a count, and one action, in a single bordered pill. The dot is the accent, not green. */
export function Presence({
  people,
  count,
  label,
  children,
}: {
  people: readonly { name: string; here?: boolean }[];
  count: number;
  label: string;
  children?: ReactNode;
}) {
  return (
    <span className="rounded-ctl border-tk-line bg-tk-surface inline-flex h-7 items-center gap-2 border pr-0.5 pl-1.5">
      <span title={label} className="inline-flex items-center gap-1.5">
        <span className="flex -space-x-1">
          {people.map((p) => (
            <span
              key={p.name}
              title={p.name}
              className="ring-tk-surface relative inline-flex rounded-full ring-2"
            >
              <Avatar name={p.name} size="s" />
              {p.here ? (
                <span className="bg-tk-accent ring-tk-surface absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2" />
              ) : null}
            </span>
          ))}
        </span>
        <span className={cx("text-cap text-tk-ink-2 font-medium", NUM)}>{count}</span>
        <span className="sr-only">{label}</span>
      </span>
      {children ? (
        <span className="border-tk-line flex items-center border-l pl-0.5">{children}</span>
      ) : null}
    </span>
  );
}

/** Switch how the same list is drawn (rows, sheet, board): icons only, each with its name. */
export function ViewToggle<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (Option<V> & { icon: ReactNode })[];
  value: V;
  onChange: (v: V) => void;
}) {
  if (!options.length) return null;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => roveKeys(e, '[role="radio"]')?.click()}
      className="rounded-ctl bg-tk-sunk inline-flex h-7 items-center gap-0.5 p-0.5"
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={
            o.value === value || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1
          }
          aria-label={o.label}
          title={o.label}
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-mark inline-flex h-6 w-7 items-center justify-center",
            TOUCH,
            FOCUS,
            EASE,
            o.value === value
              ? "bg-tk-surface text-tk-ink ring-tk-line shadow-xs ring-1"
              : "text-tk-ink-3 hover:text-tk-ink",
          )}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}

/** The list cut by status, each with its count, in one bar. One is always chosen. */
export function StatusTabs<V extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: readonly { value: V; label: string; count?: number; icon?: ReactNode }[];
  value: V;
  onChange: (v: V) => void;
}) {
  if (!tabs.length) return null;
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => roveKeys(e, '[role="tab"]', "x")?.click()}
      className="rounded-ctl bg-tk-sunk inline-flex max-w-full flex-wrap items-center gap-0.5 p-0.5"
    >
      {tabs.map((t, i) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          tabIndex={t.value === value || (i === 0 && !tabs.some((x) => x.value === value)) ? 0 : -1}
          onClick={() => onChange(t.value)}
          className={cx(
            "rounded-mark text-cap inline-flex h-6 items-center gap-1.5 px-2 font-medium",
            ONE_LINE,
            TOUCH,
            FOCUS,
            EASE,
            t.value === value
              ? "bg-tk-surface text-tk-ink ring-tk-line shadow-xs ring-1"
              : "text-tk-ink-2 hover:text-tk-ink",
          )}
        >
          {t.icon}
          {t.label}
          {t.count != null ? <span className={cx("text-tk-ink-3", NUM)}>{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/**
 * A list of dense rows whose small parts line up in columns. Wide, every row shares one grid, so the third thing in
 * each row sits under the third thing in the row above. Narrow, each row wraps and nothing scrolls sideways.
 */
export function WorkList({
  label,
  columns,
  children,
}: {
  label: string;
  columns: number;
  children: ReactNode;
}) {
  return (
    <div className="@container">
      <ul
        aria-label={label}
        style={
          {
            gridTemplateColumns: `minmax(15.5rem, 1.4fr) repeat(${columns - 1}, auto)`,
          } as CSSProperties
        }
        className="m-0 list-none gap-x-3 p-0 @5xl:grid"
      >
        {children}
      </ul>
    </div>
  );
}
/** One row of a WorkList. Each direct child is one column. `detail` is revealed under the row when `open` (rule M4). */
export function WorkRow({
  children,
  current,
  detail,
  open = false,
}: {
  children: ReactNode;
  current?: boolean;
  detail?: ReactNode;
  open?: boolean;
}) {
  return (
    <li
      className={cx(
        "border-tk-line border-b last:border-b-0 @5xl:col-span-full @5xl:grid @5xl:grid-cols-subgrid",
        EASE,
        current || open ? "bg-tk-accent-tint" : "hover:bg-tk-hover",
      )}
    >
      <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 @5xl:col-span-full @5xl:grid @5xl:grid-cols-subgrid @5xl:justify-items-start @5xl:py-1">
        {children}
      </div>
      {detail ? (
        <div className="@5xl:col-span-full">
          <Unfold open={open}>
            <div className="border-tk-line bg-tk-surface border-t px-3 py-2">{detail}</div>
          </Unfold>
        </div>
      ) : null}
    </li>
  );
}

export interface SheetColumn<T> {
  key: string;
  head: string;
  icon?: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "right";
}
/**
 * A sheet: every cell has its edges, one cell is yours, and another person's cell carries their name. Arrow-free on
 * purpose: press a cell to select it; the caller decides what a second press does.
 */
export function SheetTable<T>({
  label,
  columns,
  rows,
  rowKey,
  active,
  onCell,
  others = [],
  empty,
}: {
  /** What the sheet says under its headings when it has no rows: "No patients on this list". */
  empty?: string;
  label: string;
  columns: readonly SheetColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  active: { row: string; col: string } | null;
  onCell: (row: string, col: string) => void;
  others?: readonly { row: string; col: string; who: string }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="text-ui w-full border-collapse">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx(
                  "border-tk-line bg-tk-sunk text-cap text-tk-ink-2 h-8 border-r border-b px-2 font-medium last:border-r-0",
                  c.align === "right" ? "text-right" : "text-left",
                )}
              >
                <span className={cx("inline-flex items-center gap-1.5", ONE_LINE)}>
                  {c.icon ? <span className="text-tk-ink-3">{c.icon}</span> : null}
                  {c.head}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {!rows.length && empty ? (
            <tr>
              <td colSpan={columns.length} className="text-cap text-tk-ink-3 px-2 py-3">
                {empty}
              </td>
            </tr>
          ) : null}
          {rows.map((row) => {
            const rk = rowKey(row);
            return (
              <tr key={rk}>
                {columns.map((c) => {
                  const mine = active?.row === rk && active.col === c.key;
                  const other = others.find((o) => o.row === rk && o.col === c.key);
                  return (
                    <td
                      key={c.key}
                      className="border-tk-line relative border-r border-b p-0 last:border-r-0"
                    >
                      <button
                        type="button"
                        aria-pressed={mine}
                        onClick={() => onCell(rk, c.key)}
                        className={cx(
                          "flex min-h-8 w-full items-center px-2 py-1 outline-none",
                          c.align === "right" ? "justify-end text-right" : "text-left",
                          NUM,
                          EASE,
                          mine
                            ? "bg-tk-surface outline-tk-accent outline-2 -outline-offset-2"
                            : other
                              ? "outline-tk-ink-3 outline-2 -outline-offset-2"
                              : "hover:bg-tk-hover focus-visible:outline-tk-accent-line focus-visible:outline-2 focus-visible:-outline-offset-2",
                        )}
                      >
                        {c.cell(row)}
                      </button>
                      {other && !mine ? (
                        <span
                          className={cx(
                            "rounded-mark bg-tk-ink-3 text-micro text-tk-surface pointer-events-none absolute -top-2 right-1 z-10 px-1 font-medium",
                            ONE_LINE,
                          )}
                        >
                          {other.who}
                        </span>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export interface Member {
  id: string;
  name: string;
  role: string;
  /** "(you)", "On call". */
  note?: string;
  /** Why this person's role cannot be changed or removed here. */
  fixed?: string;
}
/** Who is on a team and in what role: add someone, change a role, remove. One person can be fixed, with the reason. */
export function AccessList({
  title,
  note,
  members,
  roles,
  candidates,
  onAdd,
  onRole,
  onRemove,
  words,
}: {
  title: string;
  note?: string;
  members: readonly Member[];
  roles: readonly Option[];
  candidates?: readonly ComboOption[];
  onAdd?: (id: string) => void;
  onRole: (id: string, role: string) => void;
  onRemove: (id: string) => void;
  words: {
    add: string;
    none: string;
    remove: (name: string) => string;
    role: (name: string) => string;
  };
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col">
        <span className="text-ui text-tk-ink font-semibold">{title}</span>
        {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
      </div>
      {candidates && onAdd ? (
        <Combobox
          options={candidates.filter((c) => !members.some((m) => m.id === c.value))}
          value={null}
          placeholder={words.add}
          empty={words.none}
          onChange={(id) => id && onAdd(id)}
        />
      ) : null}
      <ul className="m-0 flex list-none flex-col p-0">
        {members.map((m) => (
          <li
            key={m.id}
            className={cx(
              "border-tk-line flex flex-wrap items-center gap-2 border-b py-1 last:border-b-0",
              ARRIVE,
            )}
          >
            <Avatar name={m.name} size="s" />
            <span className="text-ui text-tk-ink min-w-0 flex-1">
              {m.name}
              {m.note ? <span className="text-tk-ink-3"> {m.note}</span> : null}
            </span>
            {m.fixed ? (
              <span title={m.fixed} className="text-cap text-tk-ink-3">
                {roles.find((r) => r.value === m.role)?.label ?? m.role}
              </span>
            ) : (
              <>
                <Select
                  aria-label={words.role(m.name)}
                  value={m.role}
                  onChange={(e) => onRole(m.id, e.target.value)}
                  className="w-32"
                >
                  {roles.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </Select>
                <IconButton label={words.remove(m.name)} size="s" onClick={() => onRemove(m.id)}>
                  <XIcon {...ICON} className="size-3.5" />
                </IconButton>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const PILL = HUE_FILL;
/** A value you can change, drawn as the tag it is: the word in a cool tint with a chevron. A real select underneath. */
export function PillSelect({
  label,
  value,
  options,
  onChange,
  hue = "slate",
}: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (v: string) => void;
  hue?: Hue;
}) {
  return (
    <span
      className={cx(
        "rounded-mark text-cap focus-within:outline-tk-accent relative inline-flex h-5 items-center font-medium focus-within:outline-2 focus-within:outline-offset-1",
        PILL[hue],
      )}
    >
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-mark h-full cursor-pointer appearance-none bg-transparent pr-5 pl-1.5 font-medium outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon {...ICON} className="pointer-events-none absolute right-1 size-3" />
    </span>
  );
}

/** A slim bar and its percentage. Accent, never green: it measures work done, not the patient. */
export function ProgressBar({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  const pct = total > 0 ? Math.round((Math.min(done, total) / total) * 100) : 0;
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex items-center gap-2">
      <span className="bg-tk-line relative block h-1 w-16 overflow-hidden rounded-full">
        <span
          className="bg-tk-accent ease-tk absolute inset-y-0 left-0 rounded-full transition-[width] duration-250 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </span>
      <span className={cx("text-cap text-tk-ink-2 w-8 text-right", NUM)}>{pct}%</span>
    </span>
  );
}

export interface MorphFact {
  key: string;
  icon: ReactNode;
  label: string;
  /** The short form, shown when the card is closed. Null leaves the fact out of the closed card. */
  value: ReactNode;
  /** The full form, shown when open: usually a PillSelect or a tag. Falls back to `value`. */
  control?: ReactNode;
}
export interface MorphStep {
  key: string;
  label: string;
  done: boolean;
  note?: string;
}
export interface MorphCardProps {
  icon?: ReactNode;
  title: string;
  /** A second identifier or one line of context under the title when open (rule K7). */
  sub?: ReactNode;
  steps: readonly MorphStep[];
  /** With it, each step is a tick box. Without it the steps only report. */
  onStep?: (key: string, done: boolean) => void;
  facts: readonly MorphFact[];
  people: readonly { name: string; role?: string }[];
  /** A "more" menu, shown when open. */
  menu?: ReactNode;
  /** Buttons at the foot of the open card. */
  actions?: ReactNode;
  /** Tags that must show in both forms, such as a patient's state. */
  tags?: ReactNode;
  words: { open: string; close: string; progress: (done: number, total: number) => string };
  /** Count the steps in the progress bar but do not list them: the facts carry the detail. */
  stepsHidden?: boolean;
  /** Opens over its neighbours, not by pushing them. Needed for `hover`. */
  float?: boolean;
  /** Also opens when a pointer rests on it. Only with `float`. */
  hover?: boolean;
  defaultOpen?: boolean;
}
/**
 * A summary that unfolds in place into its detail (rule M4). Closed: title, progress, the facts as words, the team
 * as faces. Open: the same things in full: the steps as a ticked tree, each fact with its control, the team by name.
 * It is one card throughout, so the reader never loses where they were.
 */
export function MorphCard({
  icon,
  title,
  sub,
  steps,
  onStep,
  facts,
  people,
  menu,
  actions,
  tags,
  words,
  float,
  hover,
  stepsHidden,
  defaultOpen = false,
}: MorphCardProps) {
  const [pinned, setPinned] = useState(defaultOpen);
  const [resting, setResting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const open = pinned || (resting && !!float && !!hover);
  const done = steps.filter((s) => s.done).length;
  const rest = (on: boolean) => {
    if (!float || !hover) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setResting(on), on ? 140 : 220);
  };
  const head = (live: boolean) => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        tabIndex={live ? 0 : -1}
        aria-expanded={live ? open : undefined}
        aria-label={live ? `${title}: ${open ? words.close : words.open}` : undefined}
        onClick={live ? () => setPinned(!open) : undefined}
        className={cx(
          "rounded-ctl flex min-w-0 flex-1 items-center gap-2 text-left",
          live ? "cursor-pointer" : "cursor-default",
          TOUCH,
          FOCUS,
          EASE,
        )}
      >
        {icon ? <span className="text-tk-ink-3 shrink-0">{icon}</span> : null}
        <span
          className={cx(
            "rounded-mark ease-tk min-w-0 transition-[font-size,line-height,background-color,padding] duration-250 motion-reduce:transition-none",
            live && open
              ? "text-title text-tk-ink font-semibold"
              : "bg-tk-sunk text-ui text-tk-ink px-1.5 font-medium",
          )}
        >
          {title}
        </span>
      </button>
      {live && open ? (
        <span className={ARRIVE}>{menu}</span>
      ) : (
        <ProgressBar done={done} total={steps.length} label={words.progress(done, steps.length)} />
      )}
      {live ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          title={open ? words.close : words.open}
          onClick={() => setPinned(!open)}
          className={cx(
            "rounded-ctl text-tk-ink-3 hover:bg-tk-hover hover:text-tk-ink inline-flex size-7 shrink-0 items-center justify-center",
            FOCUS,
            EASE,
          )}
        >
          <ChevronDownIcon
            {...ICON}
            className={cx(
              "ease-tk size-4 transition-transform duration-150 motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      ) : null}
    </div>
  );
  const short = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5">
      {facts
        .filter((f) => f.value != null)
        .map((f) => (
          <span
            key={f.key}
            className={cx("text-cap text-tk-ink-2 inline-flex items-center gap-1", ONE_LINE)}
          >
            <span className="text-tk-ink-3">{f.icon}</span>
            {f.value}
          </span>
        ))}
      {tags}
      <span className="ml-auto flex -space-x-1">
        {people.slice(0, 4).map((p) => (
          <span
            key={p.name}
            title={p.name}
            className="ring-tk-surface inline-flex rounded-full ring-2"
          >
            <Avatar name={p.name} size="s" />
          </span>
        ))}
      </span>
    </div>
  );
  const card = (
    <article
      onMouseEnter={() => rest(true)}
      onMouseLeave={() => rest(false)}
      className={cx(
        "rounded-card bg-tk-surface border p-2",
        UNFOLD,
        float && "absolute inset-x-0 top-0",
        open ? cx("border-tk-line-strong", float && "shadow-tk-float z-20") : "border-tk-line",
      )}
    >
      {head(true)}
      <div
        className={cx(
          "grid",
          UNFOLD,
          open ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={open}>
          {short}
        </div>
      </div>
      <div className={cx("grid", UNFOLD, open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {open ? (
            <div className="flex flex-col gap-2 px-1 pt-1 pb-1">
              {sub ? (
                <div style={arrive(0)} className={cx("text-cap text-tk-ink-3", ARRIVE)}>
                  {sub}
                </div>
              ) : null}
              <div style={arrive(1)} className={cx("flex flex-wrap items-center gap-2", ARRIVE)}>
                <span className="border-tk-line inline-flex h-6 items-center gap-2 rounded-full border px-2">
                  <span className={cx("text-cap text-tk-ink-2", NUM)}>
                    {words.progress(done, steps.length)}
                  </span>
                  <ProgressBar
                    done={done}
                    total={steps.length}
                    label={words.progress(done, steps.length)}
                  />
                </span>
                {tags}
              </div>
              {stepsHidden ? null : (
                <ul className="border-tk-line m-0 ml-2 flex list-none flex-col border-l p-0">
                  {steps.map((s, i) => {
                    const mark = (
                      <span
                        className={cx(
                          "inline-flex size-3.5 shrink-0 items-center justify-center rounded-full border",
                          EASE,
                          s.done
                            ? "border-tk-brand bg-tk-brand text-tk-on-brand"
                            : "border-tk-ink-3 bg-tk-surface",
                        )}
                      >
                        {s.done ? (
                          <CheckIcon {...ICON} className="size-2.5" strokeWidth={3} />
                        ) : null}
                      </span>
                    );
                    const text = (
                      <>
                        <span
                          className={cx(
                            "text-ui",
                            s.done ? "text-tk-ink-2" : "text-tk-ink font-medium",
                          )}
                        >
                          {s.label}
                        </span>
                        {s.note ? <span className="text-cap text-tk-ink-3">{s.note}</span> : null}
                      </>
                    );
                    return (
                      <li
                        key={s.key}
                        style={arrive(2 + i)}
                        className={cx(
                          "before:border-tk-line relative flex min-h-6 items-center pl-3 before:absolute before:top-1/2 before:left-0 before:w-2 before:border-t",
                          ARRIVE,
                        )}
                      >
                        {onStep ? (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={s.done}
                            onClick={() => onStep(s.key, !s.done)}
                            className={cx(
                              "rounded-ctl hover:bg-tk-hover flex items-center gap-2 px-1 text-left",
                              TOUCH,
                              FOCUS,
                              EASE,
                            )}
                          >
                            {mark}
                            {text}
                          </button>
                        ) : (
                          <span className="flex items-center gap-2 px-1">
                            {mark}
                            {text}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <dl className="m-0 flex flex-col gap-1">
                {facts.map((f, i) => (
                  <div
                    key={f.key}
                    style={arrive(2 + steps.length + i)}
                    className={cx("flex min-h-6 items-center gap-2", ARRIVE)}
                  >
                    <dt className="text-ui text-tk-ink-2 flex w-24 shrink-0 items-center gap-1.5">
                      <span className="text-tk-ink-3">{f.icon}</span>
                      {f.label}
                    </dt>
                    <dd className="text-ui text-tk-ink m-0 flex min-w-0 flex-wrap items-center gap-1">
                      {f.control ?? f.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {people.length ? (
                <div className="flex flex-wrap gap-1">
                  {people.map((p, i) => (
                    <span
                      key={p.name}
                      style={arrive(2 + steps.length + facts.length + i)}
                      className={cx("inline-flex", ARRIVE)}
                    >
                      <PersonChip name={p.name} role={p.role} />
                    </span>
                  ))}
                </div>
              ) : null}
              {actions ? (
                <div
                  style={arrive(3 + steps.length + facts.length + people.length)}
                  className={cx("border-tk-line flex flex-wrap gap-1.5 border-t pt-2", ARRIVE)}
                >
                  {actions}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
  if (!float) return card;
  return (
    <div className="relative">
      <div aria-hidden inert className="rounded-card invisible border p-2">
        {head(false)}
        {short}
      </div>
      {card}
    </div>
  );
}

/** Content that unfolds in place when `open` turns true (rule M4): the height grows and the content arrives. */
export function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      className={cx(
        "grid",
        UNFOLD,
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden" inert={!open}>
        {open ? <div className={ARRIVE}>{children}</div> : null}
      </div>
    </div>
  );
}

/** A setting as a row: an icon tile, what it is, what it means, and the switch. Turning it can unfold what follows. */
export function SwitchRow({
  icon,
  title,
  note,
  checked,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  note: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="rounded-ctl bg-tk-sunk flex items-center gap-2 p-1.5">
      <span className="rounded-ctl border-tk-line bg-tk-surface text-tk-ink-2 inline-flex size-8 shrink-0 items-center justify-center border">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        <span className="text-cap text-tk-ink-3">{note}</span>
      </span>
      <Switch checked={checked} onChange={onChange} label={title} hideLabel />
    </div>
  );
}

/** A reference to copy: a number or a link in mono, and the copy button, which answers with a tick. */
export function CopyLine({
  text,
  label,
  onCopy,
  missing,
}: {
  text: string;
  label: string;
  onCopy?: (text: string) => void;
  /** What to show when there is nothing to copy yet: "No link yet". The button stays in place and says why. */
  missing?: string;
}) {
  const none = !text && missing ? missing : undefined;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <div className="flex items-center gap-2 px-1.5">
      <span
        className={cx("text-cap text-tk-ink-3 min-w-0 flex-1", none ? "" : "font-tk-mono", NUM)}
      >
        {none ?? text}
      </span>
      <IconButton
        label={label}
        size="s"
        disabledReason={none}
        onClick={() => {
          void navigator.clipboard?.writeText(text).catch(() => {});
          setCopied(true);
          onCopy?.(text);
        }}
      >
        {copied ? (
          <CheckIcon key="done" {...ICON} className={cx("size-3.5", ARRIVE)} />
        ) : (
          <CopyIcon {...ICON} className="size-3.5" />
        )}
      </IconButton>
    </div>
  );
}

/**
 * Type a name and it becomes the person. Enter, a comma or a match settles the text into a chip; Backspace on an
 * empty box takes the last one back. The action sits inside the frame, so the box and its verb read as one thing.
 */
export function TokenInput({
  label,
  placeholder,
  tokens,
  candidates,
  onAdd,
  onRemove,
  action,
  words,
  disabledReason,
}: {
  /** Why nobody can be added or removed now. The names stay readable; the box says why and takes no typing. */
  disabledReason?: string;
  label: string;
  placeholder: string;
  tokens: readonly { id: string; name: string }[];
  candidates: readonly ComboOption[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  action?: ReactNode;
  words: { remove: (name: string) => string; unknown: (text: string) => string };
}) {
  const [text, setText] = useState("");
  const [miss, setMiss] = useState<string | null>(null);
  const left = candidates.filter((c) => !tokens.some((t) => t.id === c.value));
  const find = (q: string) => {
    const n = q.trim().toLowerCase();
    if (!n) return undefined;
    const hits = left.filter(
      (c) =>
        c.label.toLowerCase().startsWith(n) ||
        c.label
          .toLowerCase()
          .split(" ")
          .some((w) => w.startsWith(n)),
    );
    return hits.length === 1 ? hits[0] : left.find((c) => c.label.toLowerCase() === n);
  };
  const settle = (q: string) => {
    const hit = find(q);
    if (hit) {
      onAdd(hit.value);
      setText("");
      setMiss(null);
    } else if (q.trim()) setMiss(q.trim());
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="rounded-ctl border-tk-line-strong bg-tk-surface focus-within:border-tk-accent focus-within:outline-tk-accent-line flex min-h-12 flex-wrap items-center gap-1 border py-0.5 pr-0.5 pl-2 focus-within:outline-2 sm:min-h-10">
        <UserPlusIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
        {tokens.map((t) => (
          <span
            key={t.id}
            className={cx(
              "border-tk-line bg-tk-surface text-cap text-tk-ink inline-flex h-6 items-center gap-1 rounded-full border pr-0.5 pl-0.5",
              ONE_LINE,
              ARRIVE,
            )}
          >
            <Avatar name={t.name} size="s" />
            {t.name}
            <button
              type="button"
              aria-label={
                disabledReason ? `${words.remove(t.name)}. ${disabledReason}` : words.remove(t.name)
              }
              aria-disabled={disabledReason ? true : undefined}
              onClick={disabledReason ? undefined : () => onRemove(t.id)}
              className={cx(
                "text-tk-ink-3 hover:bg-tk-hover hover:text-tk-ink inline-flex size-4 items-center justify-center rounded-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50 pointer-coarse:size-8",
                FOCUS,
                EASE,
              )}
            >
              <XIcon {...ICON} className="size-3" />
            </button>
          </span>
        ))}
        <input
          aria-label={disabledReason ? `${label}. ${disabledReason}` : label}
          aria-disabled={disabledReason ? true : undefined}
          readOnly={!!disabledReason}
          title={disabledReason}
          value={text}
          placeholder={tokens.length ? "" : placeholder}
          onChange={(e) => {
            const v = e.target.value;
            setMiss(null);
            if (v.endsWith(",")) settle(v.slice(0, -1));
            else setText(v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              settle(text);
            } else if (e.key === "Backspace" && !text && tokens.length && !disabledReason)
              onRemove(tokens[tokens.length - 1]!.id);
          }}
          onBlur={() => text && find(text) && settle(text)}
          className="text-title text-tk-ink placeholder:text-tk-ink-4 h-8 min-w-24 flex-1 bg-transparent outline-none"
        />
        {action}
      </div>
      {miss ? (
        <span className="text-cap text-tk-ink font-medium">{words.unknown(miss)}</span>
      ) : null}
      {disabledReason ? <span className="text-cap text-tk-ink-3">{disabledReason}</span> : null}
    </div>
  );
}

/** How an action ended: a tick, what happened, the figure or reference, the details, and where to go next. */
export function Outcome({
  title,
  note,
  figure,
  children,
  actions,
}: {
  title: string;
  note?: string;
  figure?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-2 text-center">
      <span
        className={cx(
          "bg-tk-brand text-tk-on-brand inline-flex size-10 items-center justify-center rounded-full",
          ARRIVE,
        )}
      >
        <CheckIcon {...ICON} className="size-5" strokeWidth={2.5} />
      </span>
      <div style={arrive(1)} className={cx("flex flex-col gap-0.5", ARRIVE)}>
        <span className="text-title text-tk-ink font-semibold">{title}</span>
        {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
        {figure ? (
          <span className={cx("text-head text-tk-ink pt-1 font-semibold", NUM)}>{figure}</span>
        ) : null}
      </div>
      {children ? (
        <div
          style={arrive(2)}
          className={cx("rounded-card border-tk-line w-full border p-3 text-left", ARRIVE)}
        >
          {children}
        </div>
      ) : null}
      {actions ? (
        <div style={arrive(3)} className={cx("flex flex-wrap justify-center gap-2", ARRIVE)}>
          {actions}
        </div>
      ) : null}
    </div>
  );
}

/* ─── A list that settles ───────────────────────────────────────────────────────────────────────────── */

export interface CheckItem {
  id: string;
  title: string;
  done: boolean;
  /** A second line: who it is for, when it is due. */
  note?: string;
  /** Sits at the end of the row: a priority, a due time. */
  aside?: ReactNode;
}
const SETTLE = "transform 250ms cubic-bezier(0.16, 1, 0.3, 1)";
/**
 * Things to do, one to a row, each with a square tick. Ticking one draws a line through its words; a moment later it sinks
 * below what is still to do, and the rest close up. Unticking sends it back. The order always reads the same
 * way: to do first, done last.
 */
export function CheckList({
  label,
  items,
  onToggle,
  empty,
}: {
  label: string;
  items: readonly CheckItem[];
  onToggle: (id: string, done: boolean) => void;
  empty?: string;
}) {
  const doneKey = items
    .filter((i) => i.done)
    .map((i) => i.id)
    .join("|");
  const [sunk, setSunk] = useState(doneKey);
  useEffect(() => {
    const t = setTimeout(() => setSunk(doneKey), 420);
    return () => clearTimeout(t);
  }, [doneKey]);
  const low = new Set(sunk.split("|"));
  const order = [...items.filter((i) => !low.has(i.id)), ...items.filter((i) => low.has(i.id))];
  const orderKey = order.map((i) => i.id).join("|");
  const nodes = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const still =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();
    nodes.current.forEach((el, id) => {
      el.style.transition = "none";
      el.style.transform = "";
      const top = el.offsetTop;
      next.set(id, top);
      const was = tops.current.get(id);
      if (still || was == null || was === top) return;
      el.style.transform = `translateY(${was - top}px)`;
      void el.offsetHeight;
      el.style.transition = SETTLE;
      el.style.transform = "";
    });
    tops.current = next;
  }, [orderKey]);
  if (!items.length)
    return empty ? <p className="text-cap text-tk-ink-3 m-0 py-2">{empty}</p> : null;
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col p-0">
      {order.map((i) => (
        <li
          key={i.id}
          ref={(el) => {
            if (el) nodes.current.set(i.id, el);
            else nodes.current.delete(i.id);
          }}
          className="border-tk-line bg-tk-surface relative flex items-start gap-2.5 border-b py-2 last:border-b-0"
        >
          <button
            type="button"
            role="checkbox"
            aria-checked={i.done}
            aria-label={i.title}
            onClick={() => onToggle(i.id, !i.done)}
            className={cx(
              "rounded-mark mt-0.5 grid size-4 shrink-0 place-items-center border transition-colors duration-150",
              EASE,
              FOCUS,
              TOUCH,
              i.done
                ? "border-tk-accent bg-tk-accent text-tk-surface"
                : "border-tk-line-strong bg-tk-surface hover:border-tk-accent text-transparent",
            )}
          >
            <CheckIcon {...ICON} strokeWidth={3} className="size-2.5" />
          </button>
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className={cx(
                "text-ui ease-tk self-start transition-[background-size,color] duration-250 motion-reduce:transition-none",
                i.done ? "text-tk-ink-3" : "text-tk-ink",
              )}
              style={{
                backgroundImage: "linear-gradient(currentColor, currentColor)",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "0 55%",
                backgroundSize: i.done ? "100% 1px" : "0% 1px",
              }}
            >
              {i.title}
            </span>
            {i.note ? <span className="text-cap text-tk-ink-3">{i.note}</span> : null}
          </span>
          {i.aside ? (
            <span className="flex shrink-0 items-center gap-2 pl-1">{i.aside}</span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
