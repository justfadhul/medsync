/**
 * Parts the pharmacy and lab desks both draw, moved out of the pharmacy files so neither desk copies the other:
 * the record dialog's two columns and its aside blocks, figure tiles that open the list they count, the stage
 * strip, the shift line's track, filter chips, door rows (a whole row that opens where it leads), and a table
 * whose rows open a panel underneath. Nothing here knows about pharmacy or the lab.
 */
import type { Hue } from "@/components/tether-kit";
import type { LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Fragment, useState } from "react";
import { ChevronRightIcon, SirenIcon } from "lucide-react";

import {
  Avatar,
  beatPeriod,
  CRITICAL_BEAT,
  CRITICAL_CHIP,
  cx,
  FOCUS,
  HUE_DOT,
  ICON,
  NUM,
  PLACE,
  RollNumber,
  Tag,
} from "@/components/tether-kit";

const HOVER =
  "hover:bg-tk-hover ease-tk transition-colors duration-100 motion-reduce:transition-none";
export const CARD = "border-tk-line bg-tk-surface rounded-panel overflow-hidden border";

/* ─── The house shape of a "record something" dialog: form left, what it will do right ───────────── */

/** Two columns at @2xl: the form, then an aside that previews what the form will write. */
export function DialogCols({
  children,
  aside,
  asideLabel,
}: {
  children: ReactNode;
  aside: ReactNode;
  asideLabel: string;
}) {
  return (
    <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      <aside className="flex min-w-0 flex-col gap-4" aria-label={asideLabel}>
        {aside}
      </aside>
    </div>
  );
}

/** A visible label over a control that has none of its own (Segments, RadioGroup, a row of inputs). */
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
      {children}
    </div>
  );
}

/** One block of the aside: a quiet heading and what is under it. */
export function Side({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <span className="text-cap text-tk-ink-3 font-medium">{label}</span>
      {children}
    </section>
  );
}

export interface RelatedRow {
  key: string;
  title: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
}
/** Things already open or recorded that this one may duplicate, each with a way to go to it. */
export function Related({ rows, empty }: { rows: RelatedRow[]; empty: string }) {
  return rows.length ? (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-2 py-1.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-tk-ink">{r.title}</span>
            {r.note ? <span className="text-cap text-tk-ink-3">{r.note}</span> : null}
          </span>
          {r.action}
        </li>
      ))}
    </ul>
  ) : (
    <span className="text-cap text-tk-ink-3">{empty}</span>
  );
}

/** One figure before and after the write: "In the store  120 → 108". */
export function Change({ label, from, to }: { label: string; from: ReactNode; to: ReactNode }) {
  return (
    <span className="text-cap flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-tk-ink-2">{label}</span>
      <span className={cx("text-tk-ink inline-flex flex-wrap items-center gap-1.5", NUM)}>
        {from}
        <span aria-hidden className="text-tk-ink-3">
          →
        </span>
        <span className="sr-only">becomes</span>
        {to}
      </span>
    </span>
  );
}

/* ─── Figures that are doors ──────────────────────────────────────────────────────────────────────── */

export interface Figure {
  label: string;
  value: number | string;
  note: ReactNode;
  icon: LucideIcon;
  open: () => void;
  /** Pressed: the figure is the filter in force. */
  on?: boolean;
}
/** A grid of figure tiles. A figure is a door: it opens the list it counts. */
export function Figures({ items, cols = 2 }: { items: readonly Figure[]; cols?: 2 | 4 }) {
  return (
    <div className={cx("grid grid-cols-2 gap-3", cols === 4 && "@3xl:grid-cols-4")}>
      {items.map((f) => (
        <button
          key={f.label}
          type="button"
          onClick={f.open}
          aria-pressed={f.on}
          className={cx(
            "rounded-panel border-tk-line bg-tk-surface flex min-w-0 flex-col gap-1 border p-3.5 text-left",
            HOVER,
            f.on && "border-tk-ink",
            FOCUS,
          )}
        >
          <span className="text-cap text-tk-ink-2 flex items-center justify-between gap-2">
            <span className="min-w-0">{f.label}</span>
            <f.icon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
          </span>
          <span className={cx("text-fig text-tk-ink font-semibold", NUM)}>
            <RollNumber value={f.value} />
          </span>
          <span className="text-cap text-tk-ink-3">{f.note}</span>
        </button>
      ))}
    </div>
  );
}

/* ─── Stages in order, each opening its list ─────────────────────────────────────────────────────── */

export interface StageStep {
  id: string;
  label: string;
  n: number;
  /** A chart hue: identity only, never a judgement (red, amber and green stay out). */
  hue: Hue;
  open: () => void;
}
/** A row of stages with a chevron between them, then a bar whose segments are each stage's share. */
export function StageFlow({
  title,
  note,
  steps,
}: {
  title: string;
  note: ReactNode;
  steps: readonly StageStep[];
}) {
  return (
    <section aria-label={title} className={cx(CARD, "flex flex-col gap-3 p-4")}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-ui text-tk-ink m-0 font-semibold">{title}</h2>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>{note}</span>
      </div>
      <ol
        className={cx(
          "m-0 grid list-none grid-cols-1 gap-1.5 p-0 @3xl:gap-2",
          steps.length === 6 ? "@3xl:grid-cols-6" : "@3xl:grid-cols-5",
        )}
      >
        {steps.map((st, i) => (
          <li key={st.id} className="relative flex min-w-0">
            <button
              type="button"
              onClick={st.open}
              aria-label={`${st.label}: ${st.n}. Open the list`}
              className={cx(
                "rounded-ctl border-tk-line flex w-full min-w-0 items-center justify-between gap-1 border px-3 py-2 text-left @3xl:flex-col @3xl:items-start @3xl:py-2.5",
                HOVER,
                FOCUS,
              )}
            >
              <span className="text-cap text-tk-ink-2 flex min-w-0 items-center gap-1.5">
                <span aria-hidden className={cx("size-2 shrink-0 rounded-full", HUE_DOT[st.hue])} />
                <span className="truncate">{st.label}</span>
              </span>
              <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{st.n}</span>
            </button>
            {i < steps.length - 1 ? (
              <ChevronRightIcon
                {...ICON}
                aria-hidden
                className="text-tk-ink-4 absolute top-1/2 -right-2 z-10 hidden size-3.5 -translate-y-1/2 @3xl:block"
              />
            ) : null}
          </li>
        ))}
      </ol>
      <div aria-hidden className="flex h-1.5 gap-0.5">
        {steps
          .filter((st) => st.n > 0)
          .map((st) => (
            <span
              key={st.id}
              className={cx("rounded-mark h-full", HUE_DOT[st.hue])}
              style={{ flexGrow: st.n }}
            />
          ))}
      </div>
    </section>
  );
}

/* ─── The shift line's track ──────────────────────────────────────────────────────────────────────── */

export const clockMins = (t: string) => {
  const m = /(\d{2}):(\d{2})$/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const minsWord = (m: number) => {
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
};

export interface ShiftMark {
  id: string;
  at: number;
  title: string;
  note: string;
  done: boolean;
  open: () => void;
}
/**
 * The shift from start to end. What is done sits behind the now line as filled marks; what is still due sits
 * ahead as hollow ones. Pointing at or focusing a mark names it; the next one due is named at rest.
 */
export function ShiftTrack({
  start,
  end,
  now,
  marks,
  endWord,
  doneWord = "done",
}: {
  start: number;
  end: number;
  now: number;
  marks: readonly ShiftMark[];
  /** What the end of the shift is: "handover". */
  endWord: string;
  /** The word for what is behind the line: "done", "signed". */
  doneWord?: string;
}) {
  const pct = (m: number) =>
    `${((Math.min(end, Math.max(start, m)) - start) / (end - start)) * 100}%`;
  const sorted = [...marks].sort((a, b) => a.at - b.at);
  const ahead = sorted.filter((m) => !m.done && m.at >= now);
  const nextDue = ahead[0];
  const [focus, setFocus] = useState<string | null>(null);
  const shown = sorted.find((m) => m.id === focus) ?? nextDue ?? sorted[sorted.length - 1];
  const hours = Array.from({ length: (end - start) / 60 + 1 }, (_, i) => start + i * 60);
  return (
    <section
      aria-label="Your shift"
      className="border-tk-line bg-tk-surface rounded-panel flex flex-col gap-3 border p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-ui text-tk-ink m-0 font-semibold">
          Your shift{" "}
          <span className={cx("text-tk-ink-3 font-normal", NUM)}>
            {hhmm(start)} – {hhmm(end)}
          </span>
        </h2>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {now < end ? `${minsWord(end - now)} to ${endWord}` : `Past ${endWord} time`} ·{" "}
          {sorted.filter((m) => m.done).length} {doneWord} today · {ahead.length} still due
        </span>
      </div>
      <div className="relative mx-2 h-12">
        <span aria-hidden className="bg-tk-line absolute inset-x-0 top-5 h-0.5 rounded-full" />
        <span
          aria-hidden
          className="bg-tk-ink-3 absolute top-5 left-0 h-0.5 rounded-full"
          style={{ width: pct(now) }}
        />
        <span
          aria-hidden
          className="bg-tk-accent absolute top-1 h-8 w-0.5 -translate-x-1/2 rounded-full"
          style={{ left: pct(now) }}
        />
        <ol className="m-0 list-none p-0">
          {sorted.map((m) => (
            <li
              key={m.id}
              className="absolute top-5 -translate-x-1/2 -translate-y-1/2"
              style={{ left: pct(m.at) }}
            >
              <button
                type="button"
                aria-label={`${hhmm(m.at)} ${m.title}. ${m.note}`}
                onPointerEnter={() => setFocus(m.id)}
                onPointerLeave={() => setFocus(null)}
                onFocus={() => setFocus(m.id)}
                onBlur={() => setFocus(null)}
                onClick={m.open}
                className={cx("group flex size-5 items-center justify-center rounded-full", FOCUS)}
              >
                <span
                  className={cx(
                    "ease-tk block rounded-full transition-transform duration-100 group-hover:scale-125 motion-reduce:transition-none",
                    m.done
                      ? "bg-tk-ink-2 size-2"
                      : "border-tk-ink-2 bg-tk-surface size-2.5 border-2",
                    shown?.id === m.id && "ring-tk-accent ring-2 ring-offset-1",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
        {hours.map((h) => (
          <span
            key={h}
            aria-hidden
            className={cx(
              "text-cap text-tk-ink-4 absolute top-8 -translate-x-1/2",
              NUM,
              (h - start) % 120 ? "hidden @3xl:block" : undefined,
            )}
            style={{ left: pct(h) }}
          >
            {hhmm(h).slice(0, 2)}
          </span>
        ))}
      </div>
      {shown ? (
        <p
          aria-live="polite"
          className="text-cap text-tk-ink-2 m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
        >
          <span className={cx("text-tk-ink font-semibold", NUM)}>{hhmm(shown.at)}</span>
          <span className="text-tk-ink">{shown.title}</span>
          <span className="text-tk-ink-3 min-w-0">{shown.note}</span>
          {!focus && shown === nextDue ? <Tag state="live">Next on the clock</Tag> : null}
        </p>
      ) : null}
    </section>
  );
}

/* ─── Filter chips, place icons and door rows ─────────────────────────────────────────────────────── */

/** A chip that filters a list: pressed is ink on white turned over, never a colour. */
export function FilterChip({
  label,
  n,
  on,
  onClick,
  critical,
}: {
  label: string;
  n?: number;
  on: boolean;
  onClick: () => void;
  /**
   * A chip that leads to critical results: filled red while there are any, beating while `open` of them are
   * unacknowledged, quicker the more there are. Its word and count carry the meaning; the colour adds to them.
   */
  critical?: { open: number };
}) {
  const alarm = !!critical && !!n;
  const beat = alarm && critical.open > 0;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={
        beat ? ({ "--tk-beacon-period": beatPeriod(critical.open) } as CSSProperties) : undefined
      }
      className={cx(
        "text-cap rounded-ctl ease-tk inline-flex h-7 items-center gap-1.5 border px-2.5 transition-colors duration-100 motion-reduce:transition-none",
        alarm
          ? cx(CRITICAL_CHIP, "font-medium", on && "ring-tk-ink ring-2 ring-offset-1")
          : on
            ? "border-tk-ink bg-tk-ink text-tk-surface"
            : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
        beat && CRITICAL_BEAT,
        FOCUS,
      )}
    >
      {alarm ? <SirenIcon {...ICON} className="size-3.5" /> : null}
      {label}
      {n !== undefined ? (
        <span className={cx(NUM, on || alarm ? "opacity-90" : "text-tk-ink-4")}>{n}</span>
      ) : null}
      {beat ? <span className="sr-only">, {critical.open} not acknowledged</span> : null}
    </button>
  );
}

/** A page's icon in its place hue: where a row leads. */
export function PlaceIcon({
  icon: Icon,
  hue,
  size = "size-4",
  box = "size-8",
}: {
  icon: LucideIcon;
  hue: Hue;
  size?: string;
  box?: string;
}) {
  return (
    <span
      className={cx(
        "rounded-ctl bg-tk-place-tint text-tk-place-text inline-flex shrink-0 items-center justify-center",
        box,
        PLACE[hue],
      )}
    >
      <Icon {...ICON} className={size} />
    </span>
  );
}

/** One piece of work: the whole row opens where it leads. */
export function DoorRow({
  lead,
  title,
  tags,
  sub,
  meta,
  label,
  onOpen,
}: {
  lead: ReactNode;
  title: ReactNode;
  tags?: ReactNode;
  sub: ReactNode;
  meta?: ReactNode;
  label: string;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className={cx("group flex w-full items-center gap-3 px-4 py-2.5 text-left", HOVER, FOCUS)}
      >
        {lead}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ui text-tk-ink flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
            {title}
            {tags}
          </span>
          <span className="text-cap text-tk-ink-3 truncate">{sub}</span>
        </span>
        {meta ? (
          <span className="text-cap text-tk-ink-3 hidden shrink-0 @2xl:inline">{meta}</span>
        ) : null}
        <ChevronRightIcon
          {...ICON}
          className="text-tk-ink-4 group-hover:text-tk-ink-2 ease-tk size-4 shrink-0 transition-transform duration-100 group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </button>
    </li>
  );
}

/** A titled run of door rows inside a card; nothing is drawn when it is empty. */
export function DoorGroup({
  title,
  n,
  children,
}: {
  title: string;
  n: number;
  children: ReactNode;
}) {
  return n ? (
    <div>
      <h3 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-4 py-1.5 font-medium">
        {title} <span className={cx("text-tk-ink-4", NUM)}>{n}</span>
      </h3>
      <ul className="divide-tk-line m-0 list-none divide-y p-0">{children}</ul>
    </div>
  ) : null;
}

/** Recent acts, newest first, joined by a thread. */
export function Activity({
  items,
}: {
  items: readonly { id: string; who: string; action: string; details: string; at: string }[];
}) {
  return (
    <ol className={cx(CARD, "m-0 flex list-none flex-col p-0")}>
      {items.map((a, i) => (
        <li key={a.id} className="relative flex items-start gap-3 px-4 py-2.5">
          {i < items.length - 1 ? (
            <span aria-hidden className="bg-tk-line absolute top-9 bottom-0 left-[1.6rem] w-px" />
          ) : null}
          <Avatar name={a.who} size="s" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-tk-ink">{a.action}</span>
            <span className="text-cap text-tk-ink-3 truncate">{a.details}</span>
          </span>
          <span className={cx("text-cap text-tk-ink-3 shrink-0", NUM)}>{a.at}</span>
        </li>
      ))}
    </ol>
  );
}

/** Who is on shift, with their role and until when. */
export function OnShift({
  people,
  me,
}: {
  people: readonly { name: string; role: string; shift: string }[];
  me: string;
}) {
  return (
    <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
      {people.map((p) => (
        <li key={p.name} className="flex items-center gap-3 px-4 py-2">
          <Avatar name={p.name} size="s" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-tk-ink truncate font-medium">
              {p.name}
              {p.name === me ? <span className="text-tk-ink-3 font-normal"> (you)</span> : null}
            </span>
            <span className="text-cap text-tk-ink-3">{p.role}</span>
          </span>
          <span className={cx("text-cap text-tk-ink-3 flex shrink-0 items-center gap-1.5", NUM)}>
            <span
              aria-hidden
              className={cx(
                "size-1.5 rounded-full",
                p.shift.startsWith("on call") ? "border-tk-ink-3 border" : "bg-tk-accent",
              )}
            />
            {p.shift}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ─── A table whose rows open a panel underneath ──────────────────────────────────────────────────── */

export interface PeekCol<T> {
  key: string;
  head: string;
  cell: (row: T) => ReactNode;
  right?: boolean;
  /** Shown from this container width up; narrower screens keep the first column and the chevron. */
  wide?: boolean;
}
/**
 * Rows grouped under quiet headings; pressing a row opens its panel in a full-width row under it, and pressing it
 * again closes it. One panel is open at a time. On a phone the table keeps its first column and the wide ones
 * step out of the way, so nothing scrolls sideways.
 */
export function PeekTable<T>({
  label,
  cols,
  groups,
  rowKey,
  peek,
  open,
  onOpen,
  empty,
}: {
  label: string;
  cols: readonly PeekCol<T>[];
  groups: readonly { title: string; rows: readonly T[] }[];
  rowKey: (row: T) => string;
  peek: (row: T) => ReactNode;
  /** The open row, when the page holds it (so a figure or a search can open one). */
  open?: string | null;
  onOpen?: (key: string | null) => void;
  empty: string;
}) {
  const [own, setOwn] = useState<string | null>(null);
  const cur = open !== undefined ? open : own;
  const set = (k: string | null) => (onOpen ? onOpen(k) : setOwn(k));
  const span = cols.length + 1;
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const hide = (c: PeekCol<T>) => (c.wide ? "hidden @3xl:table-cell" : undefined);
  return (
    <div className="border-tk-line rounded-panel overflow-hidden border">
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-tk-sunk border-tk-line border-b">
          <tr>
            {cols.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx(
                  "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap",
                  c.right ? "text-right" : "text-left",
                  hide(c),
                )}
              >
                {c.head}
              </th>
            ))}
            <th scope="col" className="w-8">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) =>
            g.rows.length ? (
              <Fragment key={g.title || "all"}>
                {g.title ? (
                  <tr className="bg-tk-sunk border-tk-line border-b">
                    <th
                      scope="rowgroup"
                      colSpan={span}
                      className="text-cap text-tk-ink-2 px-3 py-1.5 text-left font-medium"
                    >
                      {g.title} <span className={cx("text-tk-ink-4", NUM)}>{g.rows.length}</span>
                    </th>
                  </tr>
                ) : null}
                {g.rows.map((r) => {
                  const k = rowKey(r);
                  const on = cur === k;
                  return (
                    <Fragment key={k}>
                      <tr
                        onClick={() => set(on ? null : k)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            set(on ? null : k);
                          }
                        }}
                        tabIndex={0}
                        aria-expanded={on}
                        className={cx(
                          "border-tk-line group cursor-pointer border-b last:border-b-0",
                          HOVER,
                          on && "bg-tk-sunk",
                          FOCUS,
                        )}
                      >
                        {cols.map((c) => (
                          <td
                            key={c.key}
                            className={cx(
                              "text-ui text-tk-ink-2 px-3 py-2.5 align-top",
                              c.right && "text-right",
                              hide(c),
                            )}
                          >
                            {c.cell(r)}
                          </td>
                        ))}
                        <td className="pr-3 align-middle">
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
                            <div className="flex flex-col gap-3 p-3 @3xl:p-4">{peek(r)}</div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </Fragment>
            ) : null,
          )}
          {total === 0 ? (
            <tr>
              <td colSpan={span} className="text-ui text-tk-ink-3 px-3 py-8 text-center">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/** A small heading inside a row's panel. */
export function PeekHead({ children }: { children: ReactNode }) {
  return <h4 className="text-cap text-tk-ink-3 m-0 font-medium">{children}</h4>;
}

/** Facts in a row's panel: label over value, in as many columns as fit. */
export function PeekFacts({ items }: { items: readonly [string, ReactNode][] }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 @3xl:grid-cols-4">
      {items.map(([k, v]) => (
        <div key={k} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-cap text-tk-ink-3">{k}</dt>
          <dd className="text-ui text-tk-ink m-0 min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
