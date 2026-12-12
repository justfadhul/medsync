/**
 * Stock › Main store (real workspace: /pharmacy/store), after the canvas "Stock › Main store": the overview with
 * its figures and charts, then one section each for requisitions, top-up runs, dispatches, stock everywhere, place
 * balances, orders, put away, store stock, expiry, stock cards, counts, quarantine and losses, and store
 * conditions. Stock leaves on a voucher and counts at the place only once they confirm it. Status is a word, never
 * a colour alone. No strength or dose is shown: store-room readings are recorded as in or out of range, and the
 * cold room draws the owner's prototype band (2–8 °C) over a simulated sensor (`pharmacy-cold.tsx`).
 */
import type { Delivery, PlaceId, Requisition } from "./pharmacy-data";
import type { CoverBand, MosState, PlaceLine } from "./pharmacy-store-logic";
import type { Hue } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { Fragment, useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  FOCUS,
  HUE_DOT,
  IconButton,
  Input,
  Label,
  NUM,
  ProgressBar,
  RadioGroup,
  RollNumber,
  SearchBox,
  Segments,
  Stepper,
  SwapIcon,
  SwapText,
  Tag,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  Person,
  PickField,
  Quiet,
  TextField,
  Views,
} from "./desk-frame";
import { Change, DialogCols, Group, Related, Side } from "./desk-parts";
import { ColdChain } from "./pharmacy-cold";
import { medName, MEDS, NOW, placeName, STAFF } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { BAND_FLAG, Flag, FLAG_BAR, FLAG_TEXT, MOS_FLAG } from "./pharmacy-flags";
import { derive, FLAG_WORD, INFO, ugx } from "./pharmacy-med-info";
import { MedName, WitnessStep } from "./pharmacy-parts";
import { RecallList } from "./pharmacy-recall";
import { ReceiveFlow } from "./pharmacy-receive";
import { CountDialog, IssueDialog, ReceiveDialog, StartCountDialog } from "./pharmacy-stock";
import {
  BAND_WORD,
  confirm,
  cost,
  have,
  live,
  monthsOfStock,
  MOS_WORD,
  mosState,
  onWay,
  perDayAt,
  picks,
  placeLines,
  RUN_DAY,
  runLines,
  send,
  SUPPLIED,
  transfers,
  valueAt,
} from "./pharmacy-store-logic";

type Section =
  | "home"
  | "req"
  | "runs"
  | "disp"
  | "all"
  | "books"
  | "order"
  | "put"
  | "deliveries"
  | "health"
  | "exp"
  | "card"
  | "count"
  | "quar"
  | "cond";

const COUNT_WORD = { counting: "Counting", approval: "Waiting for approval", done: "Approved" };
const BANDS: CoverBand[] = ["none", "week", "month", "plenty"];
const MOS_TAG: Record<MosState, ReactNode> = {
  out: <Flag tone="critical">Out</Flag>,
  short: <Flag tone="caution">Short</Flag>,
  ok: <Flag tone="ok">In range</Flag>,
  over: <Flag tone="caution">Too much</Flag>,
  idle: <Flag tone={null}>Not moving</Flag>,
};
const n0 = (n: number) => n.toLocaleString("en-US");
const unit = (med: string) => INFO[med]?.unit ?? "unit";
const qty = (n: number, med: string) => `${n0(n)} ${unit(med)}${n === 1 ? "" : "s"}`;
const WITNESSES = STAFF.map((p) => p.name);

/* ─── Small shared pieces ───────────────────────────────────────────────────────────────────────────── */

function Tbl({
  label,
  head,
  right = [],
  rows,
  empty,
  dense,
}: {
  label: string;
  head: string[];
  /** Tighter rows, cells centred on the row: for small summary tables. */
  dense?: boolean;
  /** Column indexes that are numbers. */
  right?: number[];
  rows: { key: string; cells: ReactNode[] }[];
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="border-tk-line border-b">
          <tr>
            {head.map((h, i) => (
              <th
                key={h || i}
                scope="col"
                className={cx(
                  "text-cap text-tk-ink-3 font-medium whitespace-nowrap",
                  dense ? "px-3 py-1.5" : "px-4 py-2",
                  right.includes(i) ? "text-right" : "text-left",
                )}
              >
                {h || <span className="sr-only">Action</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-tk-line border-b last:border-b-0">
              {r.cells.map((c, i) => (
                <td
                  key={i}
                  className={cx(
                    "text-ui text-tk-ink-2",
                    dense ? "h-9 px-3 py-1 align-middle" : "px-4 py-2.5 align-top",
                    right.includes(i) && cx("text-right whitespace-nowrap", NUM),
                  )}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && empty ? (
            <tr>
              <td colSpan={head.length} className="text-ui text-tk-ink-3 px-4 py-6 text-center">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

const Two = ({ a, b }: { a: ReactNode; b?: ReactNode }) => (
  <span className="flex min-w-0 flex-col">
    <span className="text-tk-ink font-medium">{a}</span>
    {b ? <span className="text-cap text-tk-ink-3">{b}</span> : null}
  </span>
);

/** A chart card: title, what it shows, the picture, and the same figures as a table. */
function Chart({
  title,
  sub,
  head,
  legend,
  numbers,
  table,
  open,
  children,
}: {
  title: string;
  sub?: string;
  head?: { value: string; note: string };
  legend?: { label: string; hue?: Hue; bar?: string }[];
  numbers?: { cols: string[]; rows: (string | number)[][] };
  /** A working table in place of the folded figures. */
  table?: ReactNode;
  open?: { label: string; go: () => void };
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="border-tk-line flex min-w-0 flex-col gap-3 border-t pt-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-ui text-tk-ink m-0 font-semibold">{title}</h3>
          {sub ? <span className="text-cap text-tk-ink-3 max-w-[60ch]">{sub}</span> : null}
        </span>
        {head ? (
          <span className="flex flex-col items-end">
            <span className={cx("text-title text-tk-ink font-semibold", NUM)}>{head.value}</span>
            <span className="text-cap text-tk-ink-3">{head.note}</span>
          </span>
        ) : null}
      </div>
      {legend ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {legend.map((l) => (
            <span key={l.label} className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={cx("rounded-mark size-2", l.bar ?? HUE_DOT[l.hue ?? "slate"])}
              />
              {l.label}
            </span>
          ))}
        </div>
      ) : null}
      {children}
      {table}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {numbers ? (
          <details className="min-w-0">
            <summary className={cx("text-cap text-tk-ink-2 rounded-mark cursor-pointer", FOCUS)}>
              Show the numbers
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="border-collapse">
                <thead>
                  <tr>
                    {numbers.cols.map((c, i) => (
                      <th
                        key={c}
                        scope="col"
                        className={cx(
                          "text-cap text-tk-ink-3 py-1 pr-5 font-medium",
                          i ? "text-right" : "text-left",
                        )}
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {numbers.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td
                          key={j}
                          className={cx(
                            "text-cap text-tk-ink-2 py-0.5 pr-5",
                            j ? cx("text-right", NUM) : undefined,
                          )}
                        >
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : (
          <span />
        )}
        {open ? (
          <Button size="s" tone="ghost" onClick={open.go}>
            {open.label} →
          </Button>
        ) : null}
      </div>
    </section>
  );
}

/** One row of a horizontal bar chart: a label, a bar against the scale's end, and the figure in words. */
function Bar({
  label,
  share,
  value,
  chip,
  onClick,
  bar,
}: {
  label: string;
  /** 0 to 1 of the scale. */
  share: number;
  value: string;
  chip?: ReactNode;
  onClick?: () => void;
  /** The bar's fill; the accent when not given. */
  bar?: string;
}) {
  const body = (
    <>
      <span className="text-ui text-tk-ink truncate text-left">{label}</span>
      <span className="flex items-center gap-2">
        <span aria-hidden className="bg-tk-sunk rounded-mark block h-2 flex-1 overflow-hidden">
          <span
            className={cx("rounded-mark block h-full", bar ?? "bg-tk-accent-fill")}
            style={{ width: `${Math.max(share > 0 ? 2 : 0, Math.min(100, share * 100))}%` }}
          />
        </span>
        <span className={cx("text-cap text-tk-ink-2 shrink-0 text-right @xl:w-24", NUM)}>
          {value}
        </span>
      </span>
      <span className="flex justify-end">{chip}</span>
    </>
  );
  const grid =
    "grid grid-cols-[minmax(0,7rem)_minmax(3rem,1fr)_auto] items-center gap-2 @xl:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_6.5rem] @xl:gap-3 px-1 py-1";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cx(grid, "hover:bg-tk-hover rounded-ctl w-full", FOCUS)}
    >
      {body}
    </button>
  ) : (
    <div className={grid}>{body}</div>
  );
}

/** A "By" cell: a member of staff with their picture; a team or system ("Store", "Count") in words. */
function By({ name }: { name: string }) {
  return STAFF.some((x) => x.name === name) ? <Person name={name} /> : <>{name}</>;
}

/** How long each card stays in view before the row moves on by one. */
const STEP_MS = 4000;

/**
 * Lines about to run out, one card each: the medicine with its route, form, group and handling marks (no
 * strength), the place, its cover, what is there, and the send. When the cards do not fit, they sit in one row
 * that moves on by one card at a time; it stops while the pointer or focus is on it, has a pause button, and does
 * not move at all when the reader asks for reduced motion.
 */
function LowCards({
  rows,
  onSend,
}: {
  rows: PlaceLine[];
  onSend: (med: string, place: PlaceId) => void;
}) {
  const { s } = usePharm();
  const track = useRef<HTMLUListElement>(null);
  const [fits, setFits] = useState(true);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setFits(el.scrollWidth <= el.clientWidth + 2);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setStill(mq.matches);
    motion();
    mq.addEventListener("change", motion);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", motion);
    };
  }, [rows.length]);

  const step = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector("li");
    const by = card ? card.getBoundingClientRect().width + 8 : el.clientWidth;
    const behavior = still ? "auto" : "smooth";
    if (dir === 1 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4)
      el.scrollTo({ left: 0, behavior });
    else if (dir === -1 && el.scrollLeft <= 4) el.scrollTo({ left: el.scrollWidth, behavior });
    else el.scrollBy({ left: dir * by, behavior });
  };

  const moving = !fits && !held && !paused && !still;
  useEffect(() => {
    if (!moving) return;
    const id = window.setInterval(() => step(1), STEP_MS);
    return () => window.clearInterval(id);
  });

  return (
    <div className="flex flex-col gap-2 pt-3">
      <ul
        ref={track}
        aria-label="Lines about to run out"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
        }}
        className="m-0 flex snap-x snap-mandatory [scrollbar-width:thin] list-none gap-2 overflow-x-auto p-0 pb-1"
      >
        {rows.map((l) => {
          const inStore = have(s, l.med, "store");
          const filled = l.level ? Math.min(1, (l.have + l.way) / l.level) : 0;
          const m = MEDS.find((x) => x.id === l.med);
          const i = INFO[l.med];
          const marks = (i?.flags ?? []).filter((f) => f !== "sterile");
          return (
            <li
              key={l.med + l.place}
              className="border-tk-line rounded-ctl flex w-60 shrink-0 snap-start flex-col gap-1.5 border px-2.5 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <b className="text-ui text-tk-ink truncate font-semibold">{medName(l.med)}</b>
                <Flag tone={BAND_FLAG[l.band]}>
                  {l.band === "none" ? "Out" : `${l.days ?? 0} d`}
                </Flag>
              </div>
              <span className="text-cap text-tk-ink-3 -mt-1 truncate">
                {i?.group ?? "—"}
                {m ? ` · ${m.ven}` : ""}
              </span>
              <span className="flex flex-wrap gap-1" aria-label="Route, form and handling">
                <Label>{i?.route ?? "Supply"}</Label>
                {m ? <Label>{m.form.charAt(0).toUpperCase() + m.form.slice(1)}</Label> : null}
                {marks.map((f) => (
                  <Label key={f}>{FLAG_WORD[f]}</Label>
                ))}
              </span>
              <span className="text-cap text-tk-ink-2 truncate">{placeName(l.place)}</span>
              <span
                role="img"
                aria-label={`${n0(l.have + l.way)} of ${n0(l.level)} at the place or on the way`}
                className="bg-tk-sunk rounded-mark -mt-0.5 block h-1 overflow-hidden"
              >
                <span
                  className={cx("rounded-mark block h-full", FLAG_BAR[BAND_FLAG[l.band]])}
                  style={{ width: `${filled * 100}%` }}
                />
              </span>
              <div className="flex items-center justify-between gap-2">
                <span className={cx("text-cap text-tk-ink-2 truncate", NUM)}>
                  {n0(l.have)} / {n0(l.level)}
                  {l.way ? ` · ${n0(l.way)} coming` : ""} · store {inStore ? n0(inStore) : "out"}
                </span>
                <Button
                  size="s"
                  tone="ghost"
                  disabledReason={inStore ? undefined : "The store is out: it is on the next order"}
                  onClick={() => onSend(l.med, l.place)}
                >
                  Send
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {fits ? null : (
        <div className="flex items-center justify-end gap-1">
          <span className="text-cap text-tk-ink-3 mr-auto">
            {/* Held on hover or focus is said, not animated: only the reader's pause swaps in. */}
            {!still && !paused && held ? (
              "Held while you look"
            ) : (
              <SwapText>
                {still ? "Scroll for more" : paused ? "Paused" : "Moves on every few seconds"}
              </SwapText>
            )}
          </span>
          <IconButton size="s" label="Earlier cards" onClick={() => step(-1)}>
            <ChevronLeftIcon className="size-3.5" aria-hidden />
          </IconButton>
          {still ? null : (
            <IconButton
              size="s"
              label={paused ? "Start moving" : "Stop moving"}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              <SwapIcon k={paused ? "play" : "pause"}>
                {paused ? (
                  <PlayIcon className="size-3.5" aria-hidden />
                ) : (
                  <PauseIcon className="size-3.5" aria-hidden />
                )}
              </SwapIcon>
            </IconButton>
          )}
          <IconButton size="s" label="Later cards" onClick={() => step(1)}>
            <ChevronRightIcon className="size-3.5" aria-hidden />
          </IconButton>
        </div>
      )}
    </div>
  );
}

type GridFilter = "all" | "short" | "storeOut" | "Vital";
type GridSort = "name" | "cover" | "store";

/**
 * Every line at every place, as a working grid: search, filters, sort, and a cell per place with what is there
 * against its top-up level. Selecting lines tops up every short place in one go. A place that does not keep the
 * line says so in words.
 */
function StockGrid({
  lines,
  onSend,
}: {
  lines: PlaceLine[];
  onSend: (med: string, place: PlaceId) => void;
}) {
  const { s } = usePharm();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<GridFilter>("all");
  const [sort, setSort] = useState<GridSort>("cover");
  const [picked, setPicked] = useState<string[]>([]);
  const at = (med: string, p: PlaceId) => lines.find((x) => x.med === med && x.place === p);
  const lowest = (med: string) => {
    const mine = lines.filter((l) => l.med === med);
    return mine.length ? Math.min(...mine.map((l) => l.days ?? 0)) : 9999;
  };
  const shortAt = (med: string) =>
    SUPPLIED.filter((p) => {
      const l = at(med, p);
      return l && (l.band === "none" || l.band === "week");
    });
  const counts: Record<GridFilter, number> = {
    all: MEDS.length,
    short: MEDS.filter((m) => shortAt(m.id).length).length,
    storeOut: MEDS.filter((m) => have(s, m.id, "store") === 0).length,
    Vital: MEDS.filter((m) => m.ven === "Vital").length,
  };
  const rows = MEDS.filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((m) =>
      filter === "short"
        ? shortAt(m.id).length > 0
        : filter === "storeOut"
          ? have(s, m.id, "store") === 0
          : filter === "Vital"
            ? m.ven === "Vital"
            : true,
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "store"
          ? have(s, a.id, "store") - have(s, b.id, "store")
          : lowest(a.id) - lowest(b.id),
    );
  const allOn = rows.length > 0 && rows.every((m) => picked.includes(m.id));
  const sendable = picked.flatMap((med) =>
    SUPPLIED.filter((p) => {
      const l = at(med, p);
      return l && l.have + l.way < l.level && have(s, med, "store") > 0;
    }).map((p) => ({ med, p })),
  );
  const TH = "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap";
  return (
    <Panel title="Stock by place" count={rows.length}>
      <div className="flex flex-wrap items-center gap-2 pt-3">
        <SearchBox
          label="Find a medicine"
          placeholder="Find a medicine"
          value={q}
          onChange={setQ}
          className="w-56"
        />
        <span role="group" aria-label="Show" className="flex flex-wrap gap-1">
          {(
            [
              ["all", "All"],
              ["short", "Short somewhere"],
              ["storeOut", "Store is out"],
              ["Vital", "Vital"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={filter === v}
              onClick={() => setFilter(v)}
              className={cx(
                "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5",
                filter === v
                  ? "bg-tk-sunk text-tk-ink font-medium"
                  : "text-tk-ink-2 hover:bg-tk-hover",
                FOCUS,
              )}
            >
              {label}
              <span className={cx("text-cap text-tk-ink-3", NUM)}>{counts[v]}</span>
            </button>
          ))}
        </span>
        <label className="text-cap text-tk-ink-3 ml-auto inline-flex items-center gap-1.5">
          Sort
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as GridSort)}
            className={cx(
              "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink h-8 border px-2",
              FOCUS,
            )}
          >
            <option value="cover">Lowest cover first</option>
            <option value="store">Least in the store first</option>
            <option value="name">Name</option>
          </select>
        </label>
      </div>
      {picked.length ? (
        <div className="bg-tk-sunk rounded-ctl mt-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
          <span className="text-ui text-tk-ink">
            {picked.length} selected · {sendable.length} short{" "}
            {sendable.length === 1 ? "place" : "places"} to top up
          </span>
          <span className="flex gap-2">
            <Button size="s" tone="ghost" onClick={() => setPicked([])}>
              Clear
            </Button>
            <Button
              size="s"
              tone="primary"
              disabledReason={
                sendable.length ? undefined : "Nothing selected is short, or the store is out"
              }
              onClick={() => {
                for (const x of sendable) onSend(x.med, x.p);
                setPicked([]);
              }}
            >
              Top up every short place
            </Button>
          </span>
        </div>
      ) : null}
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse">
          <caption className="sr-only">Stock of every line at every place</caption>
          <thead className="border-tk-line border-b">
            <tr>
              <th scope="col" className="w-8 pl-3">
                <input
                  type="checkbox"
                  aria-label="Select every line shown"
                  checked={allOn}
                  onChange={(e) => setPicked(e.target.checked ? rows.map((m) => m.id) : [])}
                  className="accent-tk-brand"
                />
              </th>
              <th scope="col" className={cx(TH, "bg-tk-surface sticky left-0 text-left")}>
                Medicine
              </th>
              <th scope="col" className={cx(TH, "text-right")}>
                Main store
              </th>
              {SUPPLIED.map((p) => (
                <th key={p} scope="col" className={cx(TH, "min-w-36 text-left")}>
                  {placeName(p)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const inStore = have(s, m.id, "store");
              const mos = monthsOfStock(s, m.id);
              const on = picked.includes(m.id);
              return (
                <tr
                  key={m.id}
                  className={cx(
                    "border-tk-line border-b last:border-b-0",
                    on && "bg-tk-accent-tint",
                  )}
                >
                  <td className="w-8 pt-3 pl-3 align-top">
                    <input
                      type="checkbox"
                      aria-label={`Select ${m.name}`}
                      checked={on}
                      onChange={(e) =>
                        setPicked((x) =>
                          e.target.checked ? [...x, m.id] : x.filter((y) => y !== m.id),
                        )
                      }
                      className="accent-tk-brand"
                    />
                  </td>
                  <th
                    scope="row"
                    className={cx(
                      "sticky left-0 px-3 py-2 text-left align-top font-normal",
                      on ? "bg-tk-accent-tint" : "bg-tk-surface",
                    )}
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-ui text-tk-ink font-medium">{m.name}</span>
                        {m.ven === "Vital" ? <Label>Vital</Label> : null}
                      </span>
                      <span className="text-cap text-tk-ink-3">
                        {m.form} · counted per {unit(m.id)}
                      </span>
                    </span>
                  </th>
                  <td className={cx("px-3 py-2 text-right align-top", NUM)}>
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="text-ui text-tk-ink font-medium">
                        {inStore ? n0(inStore) : <Flag tone="critical">Out</Flag>}
                      </span>
                      <span className="text-cap text-tk-ink-3 whitespace-nowrap">
                        {mos == null ? "No use" : `${mos.toFixed(1)} months`}
                      </span>
                    </span>
                  </td>
                  {SUPPLIED.map((p) => {
                    const l = at(m.id, p);
                    if (!l)
                      return (
                        <td key={p} className="text-cap text-tk-ink-4 px-3 py-2 align-top">
                          Not kept here
                        </td>
                      );
                    const fill = l.level ? Math.min(1, (l.have + l.way) / l.level) : 0;
                    const need = l.have + l.way < l.level;
                    return (
                      <td key={p} className="px-3 py-2 align-top">
                        <span className="flex min-w-32 flex-col gap-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
                              {n0(l.have)}
                              <span className="text-cap text-tk-ink-3 font-normal">
                                {" "}
                                / {n0(l.level)}
                              </span>
                            </span>
                            {need ? (
                              <Button
                                size="s"
                                tone="ghost"
                                disabledReason={inStore ? undefined : "The store is out"}
                                onClick={() => onSend(m.id, p)}
                              >
                                Send
                              </Button>
                            ) : null}
                          </span>
                          <span
                            aria-hidden
                            className="bg-tk-sunk rounded-mark block h-1 overflow-hidden"
                          >
                            <span
                              className={cx(
                                "rounded-mark block h-full",
                                FLAG_BAR[BAND_FLAG[l.band]],
                              )}
                              style={{ width: `${fill * 100}%` }}
                            />
                          </span>
                          <span
                            className={cx(
                              "text-cap whitespace-nowrap",
                              BAND_FLAG[l.band] === "ok"
                                ? "text-tk-ink-3"
                                : FLAG_TEXT[BAND_FLAG[l.band]],
                            )}
                          >
                            {l.days == null ? "No use recorded" : `${l.days} days`} ·{" "}
                            {BAND_WORD[l.band]}
                            {l.way ? ` · ${n0(l.way)} coming` : ""}
                          </span>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={3 + SUPPLIED.length}
                  className="text-ui text-tk-ink-3 px-3 py-6 text-center"
                >
                  No line matches.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

type StockSort = "mos" | "name" | "here" | "value" | "expiry";

/** Everything in the main store: find, filter by state and type, sort, open a line's batches, act on it. */
function StoreStockTable({ onCard }: { onCard: (id: string) => void }) {
  const { s, mut, say } = usePharm();
  const [q, setQ] = useState("");
  const [state, setState] = useState<MosState | "all">("all");
  const [type, setType] = useState<"all" | "medicine" | "health_supply">("all");
  const [sort, setSort] = useState<StockSort>("mos");
  const [open, setOpen] = useState<string | null>(null);
  const all = MEDS.filter((m) => INFO[m.id]?.levels.store || have(s, m.id, "store") > 0).map(
    (m) => {
      const batches = live(s, m.id, "store").filter((b) => b.units > 0);
      const first = [...batches].sort((a, b) => a.months - b.months)[0];
      const here = have(s, m.id, "store");
      return {
        m,
        here,
        mos: monthsOfStock(s, m.id),
        st: mosState(s, m.id),
        value: here * cost(m.id),
        batches,
        first,
        ordered: s.order.lines.some((l) => l.med === m.id && !l.cut),
      };
    },
  );
  const STATES: MosState[] = ["out", "short", "ok", "over", "idle"];
  const rows = all
    .filter((x) => x.m.name.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((x) => state === "all" || x.st === state)
    .filter((x) => type === "all" || INFO[x.m.id]?.type === type)
    .sort((a, b) =>
      sort === "name"
        ? a.m.name.localeCompare(b.m.name)
        : sort === "here"
          ? a.here - b.here
          : sort === "value"
            ? b.value - a.value
            : sort === "expiry"
              ? (a.first?.months ?? 999) - (b.first?.months ?? 999)
              : (a.mos ?? 99) - (b.mos ?? 99),
    );
  const total = rows.reduce((n, x) => n + x.value, 0);
  const TH = "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap";
  const head: [string, StockSort | null, "left" | "right"][] = [
    ["Item", "name", "left"],
    ["VEN", null, "left"],
    ["Here", "here", "right"],
    ["Use a month", null, "right"],
    ["Months of stock", "mos", "left"],
    ["First expiry", "expiry", "left"],
    ["Value", "value", "right"],
    ["", null, "right"],
  ];
  return (
    <Panel
      title="Store stock"
      count={rows.length}
      actions={
        <Views
          label="Type"
          value={type}
          onChange={setType}
          tabs={[
            { value: "all", label: "All" },
            { value: "medicine", label: "Medicines" },
            { value: "health_supply", label: "Health supplies" },
          ]}
        />
      }
    >
      <div className="flex flex-wrap items-center gap-2 pt-3">
        <SearchBox
          label="Find an item"
          placeholder="Find an item"
          value={q}
          onChange={setQ}
          className="w-56"
        />
        <span role="group" aria-label="State" className="flex flex-wrap gap-1">
          {(["all", ...STATES] as const).map((v) => {
            const n = v === "all" ? all.length : all.filter((x) => x.st === v).length;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={state === v}
                disabled={!n}
                onClick={() => setState(v)}
                className={cx(
                  "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5 disabled:opacity-40",
                  state === v
                    ? "bg-tk-sunk text-tk-ink font-medium"
                    : "text-tk-ink-2 hover:bg-tk-hover",
                  FOCUS,
                )}
              >
                {v === "all" ? "All" : MOS_WORD[v]}
                <span className={cx("text-cap text-tk-ink-3", NUM)}>{n}</span>
              </button>
            );
          })}
        </span>
        <span className={cx("text-cap text-tk-ink-3 ml-auto", NUM)}>{ugx(total)} shown</span>
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full border-collapse">
          <caption className="sr-only">Store stock</caption>
          <thead className="border-tk-line border-b">
            <tr>
              {head.map(([h, key, al]) => (
                <th
                  key={h || "x"}
                  scope="col"
                  aria-sort={key && sort === key ? "ascending" : undefined}
                  className={cx(TH, al === "right" ? "text-right" : "text-left")}
                >
                  {key ? (
                    <button
                      type="button"
                      onClick={() => setSort(key)}
                      className={cx(
                        "hover:text-tk-ink rounded-mark",
                        sort === key && "text-tk-ink",
                        FOCUS,
                      )}
                    >
                      {h}
                      {sort === key ? " ↓" : ""}
                    </button>
                  ) : (
                    h || <span className="sr-only">Actions</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => {
              const use = (INFO[x.m.id]?.usePerDay ?? 0) * 30;
              const isOpen = open === x.m.id;
              return (
                <Fragment key={x.m.id}>
                  <tr className={cx("border-tk-line border-b", isOpen && "bg-tk-sunk")}>
                    <td className="px-3 py-2 align-top">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpen(isOpen ? null : x.m.id)}
                        className={cx(
                          "rounded-mark flex min-w-0 items-start gap-1.5 text-left",
                          FOCUS,
                        )}
                      >
                        <span aria-hidden className="text-tk-ink-3 text-cap w-3 pt-0.5">
                          {isOpen ? "▾" : "▸"}
                        </span>
                        <span className="flex flex-col">
                          <span className="text-ui text-tk-ink font-medium">{x.m.name}</span>
                          <span className="text-cap text-tk-ink-3">
                            {x.batches.length} {x.batches.length === 1 ? "batch" : "batches"} · per{" "}
                            {unit(x.m.id)}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-2 align-top">
                      <Label>{x.m.ven}</Label>
                    </td>
                    <td
                      className={cx(
                        "text-ui text-tk-ink px-3 py-2 text-right align-top font-medium",
                        NUM,
                      )}
                    >
                      {n0(x.here)}
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right align-top", NUM)}>
                      {n0(Math.round(use))}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <span className="flex min-w-40 flex-col gap-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className={cx("text-ui text-tk-ink", NUM)}>
                            {x.mos == null ? "No use" : x.mos.toFixed(1)}
                          </span>
                          {MOS_TAG[x.st]}
                        </span>
                        <span aria-hidden className="bg-tk-sunk rounded-mark relative block h-1">
                          <span
                            className={cx(
                              "rounded-mark absolute inset-y-0 left-0",
                              MOS_FLAG[x.st] ? FLAG_BAR[MOS_FLAG[x.st]!] : "bg-tk-ink-4",
                            )}
                            style={{ width: `${(Math.min(12, x.mos ?? 0) / 12) * 100}%` }}
                          />
                          <span
                            className="bg-tk-ink-3 absolute -inset-y-0.5 w-px"
                            style={{ left: `${(2 / 12) * 100}%` }}
                          />
                          <span
                            className="bg-tk-ink-3 absolute -inset-y-0.5 w-px"
                            style={{ left: `${(6 / 12) * 100}%` }}
                          />
                        </span>
                      </span>
                    </td>
                    <td className="text-ui text-tk-ink-2 px-3 py-2 align-top whitespace-nowrap">
                      {x.first ? (
                        <Two
                          a={x.first.expires}
                          b={`in ${x.first.months} ${x.first.months === 1 ? "month" : "months"}`}
                        />
                      ) : (
                        <span className="text-tk-ink-3">None here</span>
                      )}
                    </td>
                    <td
                      className={cx(
                        "text-ui text-tk-ink-2 px-3 py-2 text-right align-top whitespace-nowrap",
                        NUM,
                      )}
                    >
                      {ugx(x.value)}
                    </td>
                    <td className="px-2 py-1.5 text-right align-top">
                      <span className="flex justify-end gap-1">
                        <Button size="s" tone="ghost" onClick={() => onCard(x.m.id)}>
                          Stock card
                        </Button>
                        <Button
                          size="s"
                          tone="ghost"
                          disabledReason={
                            s.order.sent
                              ? "The order was sent"
                              : x.ordered
                                ? "Already on the next order"
                                : undefined
                          }
                          onClick={() => {
                            mut((d) => {
                              const l = d.order.lines.find((y) => y.med === x.m.id);
                              const p = INFO[x.m.id]?.packs[0] ?? 1;
                              const want = Math.ceil(Math.max(p, use * 6 - x.here) / p) * p;
                              if (l) l.cut = false;
                              else d.order.lines.push({ med: x.m.id, propose: want });
                            });
                            say(`${x.m.name} added to the next order.`);
                          }}
                        >
                          {x.ordered ? "On order" : "Order"}
                        </Button>
                      </span>
                    </td>
                  </tr>
                  {isOpen ? (
                    <tr className="border-tk-line bg-tk-sunk border-b">
                      <td colSpan={head.length} className="px-3 pb-3 pl-8">
                        {x.batches.length ? (
                          <Tbl
                            label={`Batches of ${x.m.name}`}
                            head={["Batch", "Expires", "Units", "Value"]}
                            right={[2, 3]}
                            rows={[...x.batches]
                              .sort((a, b) => a.months - b.months)
                              .map((b) => ({
                                key: b.id,
                                cells: [
                                  <Code key="b">{b.batch}</Code>,
                                  b.expires,
                                  n0(b.units),
                                  ugx(b.units * cost(x.m.id)),
                                ],
                              }))}
                          />
                        ) : (
                          <span className="text-cap text-tk-ink-3">No batch in the store.</span>
                        )}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={head.length} className="text-ui text-tk-ink-3 px-3 py-6 text-center">
                  Nothing matches.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

export type StoreAsk = "count" | "adhoc" | "receive" | null;

export function StorePage({ ask, onAsk }: { ask: StoreAsk; onAsk: (a: StoreAsk) => void }) {
  const { s, mut, say, me, inCharge, go, view } = usePharm();
  const [sec, setSec] = useState<Section>(() =>
    view("store", "main") === "receive" ? "deliveries" : "home",
  );
  const [issue, setIssue] = useState<Requisition | null>(null);
  const [count, setCount] = useState<string | null>(null);
  const start = ask === "count";
  const setStart = (on: boolean) => onAsk(on ? "count" : null);
  const [counting, setCounting] = useState<Delivery | null>(null);
  const receive = ask === "receive";
  const setReceive = (on: boolean) => onAsk(on ? "receive" : null);
  const adhoc = ask === "adhoc";
  const setAdhoc = (on: boolean) => onAsk(on ? "adhoc" : null);
  const [loss, setLoss] = useState(false);
  const [reqId, setReqId] = useState<string | null>(null);
  const [cardMed, setCardMed] = useState("a");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [budget, setBudget] = useState("600000");
  const [expAct, setExpAct] = useState<Record<string, string>>({});
  const [quarAct, setQuarAct] = useState<Record<string, string>>({});
  const [quarWit, setQuarWit] = useState<Record<string, string>>({});
  const [shelf, setShelf] = useState<Record<string, string>>({});
  const [pick, setPick] = useState<{ place: PlaceId; band: CoverBand | "all" } | null>(null);
  const X = s.store;

  const raised = [...s.reqs.filter((r) => r.state === "raised")].sort(
    (a, b) => Number(!!b.urgent) - Number(!!a.urgent),
  );
  const wayReqs = s.reqs.filter((r) => r.state === "on_the_way");
  const wayV = X.vouchers.filter((v) => v.state === "on_the_way");
  const lines = placeLines(s);
  const low = lines.filter((l) => l.band === "none" || l.band === "week");
  const runsDue = SUPPLIED.filter(
    (p) => RUN_DAY[p]?.due && !X.runsSent.includes(p) && runLines(s, p).some((l) => l.qty > 0),
  );
  const toCount = s.deliveries.filter((d) => d.state === "counting");
  const toShelve = X.toShelve.filter((id) => !X.shelved[id]);
  const storeMeds = MEDS.filter((m) => INFO[m.id]?.levels.store || have(s, m.id, "store") > 0);
  const states = storeMeds.map((m) => ({ m, st: mosState(s, m.id), mos: monthsOfStock(s, m.id) }));
  const outN = states.filter((x) => x.st === "out").length;
  const shortN = states.filter((x) => x.st === "short").length;
  const expiring = s.batches
    .filter((b) => b.place === "store" && !b.recalled && b.units > 0 && b.months <= 6)
    .sort((a, b) => a.months - b.months);
  const wasteOf = (med: string) => derive(med, null, s.batches).waste;
  const atRisk = expiring.filter((b) => wasteOf(b.med) > 0 && !X.expDone[b.id]);
  const countsDue = s.counts.filter((c) => c.state !== "done").length;
  const quarOpen = X.quar.filter((q) => !q.after);
  const storeValue = valueAt(s, "store");
  const vital = MEDS.filter((m) => m.ven === "Vital");
  const vitalOut = vital.filter((m) => have(s, m.id, "store") === 0);

  const NAV: { group: string; items: { v: Section; label: string; n?: number }[] }[] = [
    { group: "Overview", items: [{ v: "home", label: "Overview" }] },
    {
      group: "Issuing",
      items: [
        { v: "req", label: "Requisitions", n: raised.length },
        { v: "runs", label: "Top-up runs", n: runsDue.length },
        { v: "disp", label: "Dispatches", n: wayReqs.length + wayV.length },
      ],
    },
    {
      group: "Wards and units",
      items: [
        { v: "all", label: "Stock by place", n: low.length },
        { v: "books", label: "Reconciliation" },
      ],
    },
    {
      group: "Receiving",
      items: [
        { v: "order", label: "Orders", n: s.order.sent ? 0 : 1 },
        { v: "deliveries", label: "Deliveries", n: toCount.length },
        { v: "put", label: "Put away", n: toShelve.length },
      ],
    },
    {
      group: "Inventory",
      items: [
        { v: "health", label: "Store stock", n: outN + shortN },
        { v: "exp", label: "Expiry", n: atRisk.length },
        { v: "card", label: "Stock cards" },
        { v: "count", label: "Counts", n: countsDue },
        { v: "quar", label: "Quarantine and losses", n: quarOpen.length },
        { v: "cond", label: "Store conditions" },
      ],
    },
  ];
  const group = NAV.find((g) => g.items.some((it) => it.v === sec))!;

  /** Send stock now, outside a run: fill the place back to its level from the first batches to expire. */
  const sendNow = (
    med: string,
    place: PlaceId,
    kindOf: "Urgent send" | "Top-up run" = "Urgent send",
  ) => {
    const l = lines.find((x) => x.med === med && x.place === place);
    const want = l ? Math.max(0, l.level - l.have - l.way) : 0;
    const q = Math.min(want, have(s, med, "store"));
    if (!q)
      return say(`Nothing in the store to send: ${medName(med)} is out. It is on the next order.`);
    if (MEDS.find((m) => m.id === med)?.controlled)
      return say("A controlled medicine moves with a witness: use Issue without a requisition.");
    mut((d) => {
      send(d, me, { kind: kindOf, from: "store", to: place }, [{ med, qty: q }]);
    });
    say(
      `${qty(q, med)} of ${medName(med)} sent to ${placeName(place)}. It counts there once they confirm.`,
    );
  };

  const sel = raised.find((r) => r.id === reqId) ?? raised[0] ?? null;
  const tiles: {
    label: string;
    value: string;
    note: string;
    to: Section;
    flag?: { tone: "critical" | "caution"; word: string } | null;
  }[] = [
    {
      label: "Waiting to pick",
      value: String(raised.length),
      note: raised.some((r) => r.urgent)
        ? `${raised.filter((r) => r.urgent).length} urgent`
        : "None urgent",
      to: "req",
    },
    {
      label: "About to run out",
      value: String(low.length),
      note: "Lines at the places, 7 days or less",
      to: "all",
      flag: low.some((l) => l.band === "none")
        ? { tone: "critical", word: `${low.filter((l) => l.band === "none").length} out` }
        : low.length
          ? { tone: "caution", word: "Act soon" }
          : null,
    },
    {
      label: "On the way",
      value: String(wayReqs.length + wayV.length),
      note: "Waiting for the place to confirm",
      to: "disp",
    },
    {
      label: "Vital in stock",
      value: `${vital.length - vitalOut.length} of ${vital.length}`,
      note: vitalOut.length ? `${vitalOut.map((m) => m.name).join(", ")} out` : "All in stock",
      to: "health",
      flag: vitalOut.length ? { tone: "critical", word: "Stock-out" } : null,
    },
    { label: "Store value", value: ugx(storeValue), note: "At the last cost", to: "health" },
    {
      label: "Expiring at risk",
      value: String(atRisk.length),
      note: "Batches that won't be used in time",
      to: "exp",
      flag: atRisk.length ? { tone: "caution", word: "At risk" } : null,
    },
  ];

  const togglePick = (place: PlaceId, band: CoverBand | "all") =>
    setPick((x) => (x && x.place === place && x.band === band ? null : { place, band }));
  const picked = pick
    ? lines
        .filter((l) => l.place === pick.place && (pick.band === "all" || l.band === pick.band))
        .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999))
    : [];
  const countCell = (place: PlaceId, band: CoverBand | "all", n: number) =>
    n ? (
      <button
        type="button"
        aria-pressed={pick?.place === place && pick.band === band}
        aria-label={`${placeName(place)}: ${n} ${n === 1 ? "line" : "lines"}, ${band === "all" ? "all" : BAND_WORD[band]}. Show them.`}
        onClick={() => togglePick(place, band)}
        className={cx(
          "rounded-mark min-w-7 px-1.5 py-0.5 font-medium underline decoration-dotted underline-offset-2",
          pick?.place === place && pick.band === band ? "bg-tk-sunk" : "hover:bg-tk-hover",
          band === "none" || band === "week" ? FLAG_TEXT[BAND_FLAG[band]] : "text-tk-ink",
          NUM,
          FOCUS,
        )}
      >
        {n}
      </button>
    ) : (
      <span className="text-tk-ink-4 px-1.5">0</span>
    );
  const coverTable = (
    <div className="flex flex-col gap-3">
      <details className="group min-w-0">
        <summary className={cx("text-cap text-tk-ink-2 rounded-mark w-fit cursor-pointer", FOCUS)}>
          <span className="group-open:hidden">Show the numbers</span>
          <span className="hidden group-open:inline">Hide the numbers</span>
        </summary>
        <div className="mt-2">
          <Tbl
            dense
            label="Lines at each place by days of cover"
            head={[
              "Place",
              "None left",
              "≤ 7 days",
              "8–30 days",
              "> 30 days",
              "Lines",
              "Lowest cover",
              "Top-up run",
            ]}
            right={[1, 2, 3, 4, 5]}
            rows={[
              ...SUPPLIED.map((p) => {
                const mine = lines.filter((l) => l.place === p);
                const lowest = mine.length ? Math.min(...mine.map((l) => l.days ?? 9999)) : null;
                const lowLine = mine.find((l) => (l.days ?? 9999) === lowest);
                const rl = runLines(s, p).filter(
                  (l) => l.qty > 0 && !MEDS.find((m) => m.id === l.med)?.controlled,
                );
                const sent = X.runsSent.includes(p);
                return {
                  key: p,
                  cells: [
                    <b key="p" className="text-tk-ink font-medium">
                      {placeName(p)}
                    </b>,
                    ...BANDS.map((b) => (
                      <span key={b}>
                        {countCell(p, b, mine.filter((l) => l.band === b).length)}
                      </span>
                    )),
                    <span key="all">{countCell(p, "all", mine.length)}</span>,
                    lowLine ? (
                      <span key="low" className="whitespace-nowrap">
                        <span className={cx("text-tk-ink", NUM)}>
                          {lowest === 9999 ? "No use" : `${lowest} d`}
                        </span>
                        <span className="text-tk-ink-3"> · {medName(lowLine.med)}</span>
                      </span>
                    ) : (
                      "Nothing kept"
                    ),
                    sent ? (
                      <Tag key="r" state="done">
                        Sent today
                      </Tag>
                    ) : !rl.length ? (
                      <span key="r" className="text-tk-ink-3">
                        At its levels
                      </span>
                    ) : RUN_DAY[p]?.due ? (
                      <Button
                        key="r"
                        size="s"
                        onClick={() => {
                          mut((d) => {
                            send(d, me, { kind: "Top-up run", from: "store", to: p }, rl);
                            d.store.runsSent.push(p);
                          });
                          say(
                            `Top-up run sent to ${placeName(p)}: ${rl.length} ${rl.length === 1 ? "line" : "lines"}.`,
                          );
                        }}
                      >
                        Send today&rsquo;s run
                      </Button>
                    ) : (
                      <span key="r" className="text-tk-ink-3 whitespace-nowrap">
                        Next {RUN_DAY[p]?.when.split("next on ")[1] ?? "run day"}
                      </span>
                    ),
                  ],
                };
              }),
              {
                key: "total",
                cells: [
                  <b key="t" className="text-tk-ink font-semibold">
                    All places
                  </b>,
                  ...BANDS.map((b) => (
                    <b key={b} className="text-tk-ink px-1.5 font-semibold">
                      {lines.filter((l) => l.band === b).length}
                    </b>
                  )),
                  <b key="all" className="text-tk-ink px-1.5 font-semibold">
                    {lines.length}
                  </b>,
                  "",
                  "",
                ],
              },
            ]}
          />
        </div>
      </details>
      {pick ? (
        <div className="bg-tk-sunk rounded-panel flex flex-col gap-1 p-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1">
            <span className="text-ui text-tk-ink font-medium">
              {placeName(pick.place)} · {pick.band === "all" ? "all lines" : BAND_WORD[pick.band]} ·{" "}
              {picked.length}
            </span>
            <Button size="s" tone="ghost" onClick={() => setPick(null)}>
              Hide
            </Button>
          </div>
          <Tbl
            dense
            label={`Lines at ${placeName(pick.place)}`}
            head={[
              "Medicine",
              "There",
              "On the way",
              "Top up to",
              "Days of cover",
              "In the store",
              "",
            ]}
            right={[1, 2, 3, 4, 5]}
            rows={picked.map((l) => ({
              key: l.med,
              cells: [
                <MedName key="m" id={l.med} />,
                n0(l.have),
                n0(l.way),
                n0(l.level),
                l.days == null ? "No use recorded" : `${l.days}`,
                n0(have(s, l.med, "store")),
                l.have + l.way < l.level ? (
                  <Button
                    key="a"
                    size="s"
                    disabledReason={
                      have(s, l.med, "store")
                        ? undefined
                        : "The store is out: it is on the next order"
                    }
                    onClick={() => sendNow(l.med, l.place)}
                  >
                    Send now
                  </Button>
                ) : (
                  <span key="a" className="text-cap text-tk-ink-3">
                    At its level
                  </span>
                ),
              ],
            }))}
            empty="No line here."
          />
        </div>
      ) : null}
    </div>
  );
  const coverChart = (
    <Chart
      title="Days of cover at each place"
      legend={BANDS.map((b) => ({ label: BAND_WORD[b], bar: FLAG_BAR[BAND_FLAG[b]] }))}
      table={coverTable}
      open={sec === "home" ? { label: "Stock by place", go: () => setSec("all") } : undefined}
    >
      <div className="flex flex-col gap-2">
        {SUPPLIED.map((p) => {
          const mine = lines.filter((l) => l.place === p);
          return (
            <div
              key={p}
              className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3"
            >
              <span className="text-ui text-tk-ink truncate">{placeName(p)}</span>
              <span className="flex h-6 gap-0.5">
                {mine.length ? (
                  BANDS.map((b) => {
                    const n = mine.filter((l) => l.band === b).length;
                    return n ? (
                      <button
                        key={b}
                        type="button"
                        aria-pressed={pick?.place === p && pick.band === b}
                        aria-label={`${placeName(p)}: ${n} ${n === 1 ? "line" : "lines"}, ${BAND_WORD[b]}. Show them.`}
                        onClick={() => togglePick(p, b)}
                        style={{ flexGrow: n }}
                        className={cx(
                          "text-cap text-tk-surface rounded-mark inline-flex min-w-6 basis-0 items-center justify-center font-medium",
                          NUM,
                          FLAG_BAR[BAND_FLAG[b]],
                          FOCUS,
                        )}
                      >
                        {n}
                      </button>
                    ) : null;
                  })
                ) : (
                  <span className="text-cap text-tk-ink-3">Nothing kept here</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </Chart>
  );
  const mosChart = (
    <Chart
      title="Months of stock in the store"
      open={sec === "home" ? { label: "Store stock", go: () => setSec("health") } : undefined}
    >
      <div className="flex flex-col">
        {[...states]
          .sort((a, b) => (a.mos ?? 99) - (b.mos ?? 99))
          .map((x) => (
            <Bar
              key={x.m.id}
              label={x.m.name}
              share={Math.min(12, x.mos ?? 12) / 12}
              value={x.mos == null ? "No use" : `${x.mos.toFixed(1)} months`}
              chip={MOS_TAG[x.st]}
              bar={MOS_FLAG[x.st] ? FLAG_BAR[MOS_FLAG[x.st]!] : "bg-tk-ink-4"}
              onClick={() => {
                setCardMed(x.m.id);
                setSec("card");
              }}
            />
          ))}
      </div>
    </Chart>
  );

  return (
    <>
      <Views
        label="Store sections"
        value={group.group}
        onChange={(g) => setSec(NAV.find((x) => x.group === g)!.items[0]!.v)}
        tabs={NAV.map((g) => ({
          value: g.group,
          label: g.group,
          count: g.items.reduce((n, it) => n + (it.n ?? 0), 0) || undefined,
        }))}
      />
      {group.items.length > 1 ? (
        <div role="group" aria-label={group.group} className="-mt-2 flex flex-wrap gap-1.5">
          {group.items.map((it) => (
            <button
              key={it.v}
              type="button"
              aria-pressed={sec === it.v}
              onClick={() => setSec(it.v)}
              className={cx(
                "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5 whitespace-nowrap",
                sec === it.v
                  ? "bg-tk-sunk text-tk-ink font-medium"
                  : "text-tk-ink-2 hover:bg-tk-hover",
                FOCUS,
              )}
            >
              {it.label}
              {it.n ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{it.n}</span> : null}
            </button>
          ))}
        </div>
      ) : null}

      {/* ── Overview ── */}
      {sec === "home" ? (
        <>
          <div
            role="group"
            aria-label="Store at a glance"
            className="divide-tk-line grid grid-cols-2 gap-y-2 @3xl:grid-cols-3 @6xl:grid-cols-6 @6xl:divide-x"
          >
            {tiles.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setSec(t.to)}
                className={cx(
                  "hover:bg-tk-hover rounded-ctl flex min-w-0 flex-col gap-1 px-3 py-1.5 text-left",
                  FOCUS,
                )}
              >
                <span className="text-cap text-tk-ink-3">{t.label}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    className={cx(
                      "text-head font-semibold",
                      t.flag ? FLAG_TEXT[t.flag.tone] : "text-tk-ink",
                      NUM,
                    )}
                  >
                    <RollNumber value={t.value} />
                  </span>
                  {t.flag ? <Flag tone={t.flag.tone}>{t.flag.word}</Flag> : null}
                </span>
                <span className="text-cap text-tk-ink-3">{t.note}</span>
              </button>
            ))}
          </div>
          <div className="grid items-start gap-4 @5xl:grid-cols-2">
            {coverChart}
            {mosChart}
          </div>
          <h2 className="text-ui text-tk-ink m-0 font-semibold">Needs you now</h2>
          <div className="grid items-start gap-4 @4xl:grid-cols-2">
            <Panel
              title="Requisitions"
              count={raised.length}
              actions={
                <Button size="s" tone="ghost" onClick={() => setSec("req")}>
                  All requisitions →
                </Button>
              }
            >
              {raised.length ? (
                <Lines label="Requisitions waiting">
                  {raised.slice(0, 3).map((r) => (
                    <Line
                      key={r.id}
                      title={`${placeName(r.from)} · ${r.lines.length} lines`}
                      note={`Raised ${r.raised}`}
                      tags={r.urgent ? <Label>Urgent</Label> : undefined}
                      action={
                        <Button size="s" onClick={() => setIssue(r)}>
                          Review and issue
                        </Button>
                      }
                    />
                  ))}
                </Lines>
              ) : (
                <Quiet>No requisition is waiting.</Quiet>
              )}
            </Panel>
            <Panel
              title="About to run out"
              count={low.length}
              actions={
                <Button size="s" tone="ghost" onClick={() => setSec("all")}>
                  Stock by place →
                </Button>
              }
            >
              {low.length ? (
                <LowCards
                  rows={[...low].sort((x, y) => (x.days ?? 0) - (y.days ?? 0))}
                  onSend={sendNow}
                />
              ) : (
                <Quiet>No place is about to run out.</Quiet>
              )}
            </Panel>
            <Panel
              title="Coming in"
              count={toCount.length + toShelve.length}
              actions={
                <Button size="s" tone="ghost" onClick={() => setSec("deliveries")}>
                  Deliveries →
                </Button>
              }
            >
              <Lines label="Deliveries and put away">
                {toCount.map((d) => (
                  <Line
                    key={d.id}
                    title={`${d.note} · ${d.supplier}`}
                    note={`${d.lines.length} lines · arrived ${d.arrived} · no stock has moved yet`}
                    action={
                      <Button size="s" onClick={() => setCounting(d)}>
                        Continue counting
                      </Button>
                    }
                  />
                ))}
                <Line
                  title={`${toShelve.length} ${toShelve.length === 1 ? "batch" : "batches"} to put away`}
                  note="Each goes to the shelf where its medicine already is"
                  action={
                    <Button size="s" onClick={() => setSec("put")}>
                      Put away
                    </Button>
                  }
                />
              </Lines>
            </Panel>
            <Panel
              title="Expiry"
              count={atRisk.length}
              actions={
                <Button size="s" tone="ghost" onClick={() => setSec("exp")}>
                  Expiry →
                </Button>
              }
            >
              {atRisk.length ? (
                <Lines label="Batches at risk">
                  {atRisk.slice(0, 3).map((b) => (
                    <Line
                      key={b.id}
                      title={medName(b.med)}
                      note={
                        <>
                          <Code>{b.batch}</Code> · expires {b.expires} · about{" "}
                          {qty(wasteOf(b.med), b.med)} won&rsquo;t be used in time
                        </>
                      }
                    />
                  ))}
                </Lines>
              ) : (
                <Quiet>Nothing in the store will expire before it is used.</Quiet>
              )}
            </Panel>
          </div>
        </>
      ) : null}

      {/* ── Requisitions ── */}
      {sec === "req" ? (
        raised.length && sel ? (
          <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
            <div className="flex flex-col gap-2">
              {raised.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-current={sel.id === r.id ? "true" : undefined}
                  onClick={() => setReqId(r.id)}
                  className={cx(
                    "rounded-ctl flex flex-col gap-0.5 px-3 py-2 text-left",
                    sel.id === r.id ? "bg-tk-accent-tint" : "hover:bg-tk-hover",
                    FOCUS,
                  )}
                >
                  <span className="flex items-center gap-2">
                    <b className="text-ui text-tk-ink font-semibold">{placeName(r.from)}</b>
                    {r.urgent ? <Label>Urgent</Label> : null}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {r.id} · {r.lines.length} lines · raised {r.raised}
                  </span>
                  <span className="text-cap text-tk-ink-2">Waiting to pick</span>
                </button>
              ))}
            </div>
            <Panel
              title={`Pick list · ${placeName(sel.from)}`}
              aside={`${sel.id} · raised ${sel.raised}`}
              actions={
                <>
                  <Button
                    size="s"
                    onClick={() =>
                      say("Pick list sent to the printer. Nothing leaves this preview.")
                    }
                  >
                    Print the pick list
                  </Button>
                  <Button size="s" tone="primary" onClick={() => setIssue(sel)}>
                    Review and issue
                  </Button>
                </>
              }
            >
              <Tbl
                label={`Pick list for ${placeName(sel.from)}`}
                head={[
                  "Medicine",
                  "Asked",
                  "At the place",
                  "In the store",
                  "Take from (first expiry)",
                ]}
                right={[1, 3]}
                rows={sel.lines.map((l) => {
                  const inStore = have(s, l.med, "store");
                  const pl = lines.find((x) => x.med === l.med && x.place === sel.from);
                  const parts = picks(s, l.med, "store", Math.min(l.asked, inStore));
                  return {
                    key: l.med,
                    cells: [
                      <MedName key="m" id={l.med} />,
                      qty(l.asked, l.med),
                      <Two
                        key="p"
                        a={qty(have(s, l.med, sel.from), l.med)}
                        b={pl?.days == null ? "No use recorded" : `${pl.days} days of cover`}
                      />,
                      qty(inStore, l.med),
                      <span key="t" className="flex flex-col gap-0.5">
                        {parts.map((p) => (
                          <span key={p.batch} className="whitespace-nowrap">
                            <Code>{p.batch}</Code> · exp {p.expires} · take {n0(p.qty)}
                          </span>
                        ))}
                        {inStore < l.asked ? (
                          <span className="text-cap text-tk-ink-2">
                            {inStore
                              ? `Short by ${n0(l.asked - inStore)}: the rest stays owed`
                              : "Out: stays owed until stock arrives"}
                          </span>
                        ) : null}
                      </span>,
                    ],
                  };
                })}
              />
            </Panel>
          </div>
        ) : (
          <Panel title="Requisitions" count={0}>
            <Quiet>No requisition is waiting to be issued.</Quiet>
          </Panel>
        )
      ) : null}

      {/* ── Top-up runs ── */}
      {sec === "runs" ? (
        <Panel title="Top-up runs">
          <Lines label="Top-up runs">
            {SUPPLIED.map((p) => {
              const rl = runLines(s, p);
              const can = rl.filter(
                (l) => l.qty > 0 && !MEDS.find((m) => m.id === l.med)?.controlled,
              );
              const sent = X.runsSent.includes(p);
              const day = RUN_DAY[p]!;
              return (
                <Line
                  key={p}
                  title={placeName(p)}
                  note={
                    <>
                      {day.when}
                      {rl.length ? (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {rl.map((l) => (
                            <Label key={l.med}>
                              {medName(l.med)} {n0(l.qty)}
                              {l.qty < l.want ? ` of ${n0(l.want)}` : ""}
                            </Label>
                          ))}
                        </span>
                      ) : null}
                    </>
                  }
                  tags={
                    sent ? (
                      <Tag state="done">Sent today</Tag>
                    ) : !rl.length ? (
                      <span className="text-cap text-tk-ink-3">At its levels</span>
                    ) : day.due ? (
                      <Tag state="doing">Due today</Tag>
                    ) : (
                      <Tag>Not due</Tag>
                    )
                  }
                  action={
                    !sent && can.length ? (
                      <Button
                        size="s"
                        tone={day.due ? "primary" : "secondary"}
                        onClick={() => {
                          mut((d) => {
                            send(d, me, { kind: "Top-up run", from: "store", to: p }, can);
                            d.store.runsSent.push(p);
                          });
                          say(
                            `Top-up run sent to ${placeName(p)}: ${can.length} ${can.length === 1 ? "line" : "lines"}.`,
                          );
                        }}
                      >
                        {day.due ? "Send the run" : "Send it early"}
                      </Button>
                    ) : undefined
                  }
                />
              );
            })}
          </Lines>
        </Panel>
      ) : null}

      {/* ── Dispatches ── */}
      {sec === "disp" ? (
        <Panel title="Dispatches" count={wayReqs.length + wayV.length}>
          <Lines label="Dispatches">
            {wayReqs.map((r) => (
              <Line
                key={r.id}
                title={`${r.id} · ${placeName(r.from)}`}
                note={`Requisition · ${r.lines.map((l) => `${medName(l.med)} ${n0(l.asked)}`).join(", ")} · sent ${r.sent ?? "Not recorded"}`}
                tags={<Tag state="doing">On the way</Tag>}
                action={
                  <Button
                    size="s"
                    onClick={() => {
                      mut((d) => {
                        d.reqs.find((x) => x.id === r.id)!.state = "confirmed";
                      });
                      say(`${placeName(r.from)} confirmed ${r.id}`);
                    }}
                  >
                    Confirm (as {placeName(r.from)})
                  </Button>
                }
              />
            ))}
            {X.vouchers.map((v) => (
              <Line
                key={v.id}
                title={`${v.id} · ${placeName(v.to)}`}
                note={`${v.kind}${v.from !== "store" ? ` from ${placeName(v.from)}` : ""} · ${v.lines.map((l) => `${medName(l.med)} ${n0(l.qty)}`).join(", ")} · sent ${v.at}${v.why ? ` · ${v.why}` : ""}${v.witness ? ` · witness ${v.witness}` : ""}${v.note ? ` · difference: ${v.note}` : ""}`}
                tags={
                  v.state === "confirmed" ? (
                    <Tag state="done">Confirmed</Tag>
                  ) : (
                    <Tag state="doing">On the way</Tag>
                  )
                }
                action={
                  v.state === "on_the_way" ? (
                    <span className="flex flex-wrap items-center justify-end gap-2">
                      <input
                        aria-label={`Difference on arrival, ${v.id}`}
                        placeholder="Difference, if any"
                        value={notes[v.id] ?? ""}
                        onChange={(e) => setNotes((x) => ({ ...x, [v.id]: e.target.value }))}
                        className={cx(
                          "border-tk-line rounded-ctl text-cap bg-tk-surface text-tk-ink h-6 w-40 border px-2",
                          FOCUS,
                        )}
                      />
                      <Button
                        size="s"
                        onClick={() => {
                          mut((d) => confirm(d, me, v.id, notes[v.id] ?? ""));
                          say(
                            `${placeName(v.to)} confirmed ${v.id}. It now counts on their shelf.`,
                          );
                        }}
                      >
                        Confirm (as {placeName(v.to)})
                      </Button>
                    </span>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}

      {/* ── Stock everywhere ── */}
      {sec === "all" ? (
        <>
          {coverChart}
          <Panel title="About to run out" count={low.length}>
            {low.length ? (
              <LowCards
                rows={[...low].sort((x, y) => (x.days ?? 0) - (y.days ?? 0))}
                onSend={sendNow}
              />
            ) : (
              <Quiet>No place is about to run out.</Quiet>
            )}
          </Panel>
          <StockGrid lines={lines} onSend={sendNow} />
          <div className="grid items-start gap-4 @4xl:grid-cols-2">
            <Panel title="Move between places">
              {transfers(s).length || X.xferDone.length ? (
                <Lines label="Transfers">
                  {transfers(s).map((t) => (
                    <Line
                      key={t.key}
                      title={`Move ${qty(t.qty, t.med)} of ${medName(t.med)}`}
                      note={`From ${placeName(t.from)} to ${placeName(t.to)}`}
                      action={
                        <Button
                          size="s"
                          onClick={() => {
                            mut((d) => {
                              send(d, me, { kind: "Transfer", from: t.from, to: t.to }, [
                                { med: t.med, qty: t.qty },
                              ]);
                              d.store.xferDone.push(t.key);
                            });
                            say(`Transfer arranged. ${placeName(t.to)} confirms it on arrival.`);
                          }}
                        >
                          Arrange it
                        </Button>
                      }
                    />
                  ))}
                  {X.xferDone.map((k) => (
                    <Line
                      key={k}
                      title={`${medName(k.split(":")[0]!)} · ${placeName(k.split(":")[1]!)} to ${placeName(k.split(":")[2]!)}`}
                      tags={<Tag state="done">On a voucher</Tag>}
                    />
                  ))}
                </Lines>
              ) : (
                <Quiet>Nothing to move.</Quiet>
              )}
            </Panel>
            <Panel title="Coming back to the store">
              <Lines label="Returns">
                {[
                  {
                    id: "rt1",
                    med: "y",
                    from: "wardA" as PlaceId,
                    n: 2,
                    why: "Unused after a patient was discharged",
                  },
                ].map((r) => (
                  <Line
                    key={r.id}
                    title={`${qty(r.n, r.med)} of ${medName(r.med)} from ${placeName(r.from)}`}
                    note={`${r.why} · a controlled medicine comes back with a witness, on the Controlled drugs page`}
                    tags={
                      X.returnsDone.includes(r.id) ? (
                        <Tag state="done">Sent to Controlled drugs</Tag>
                      ) : undefined
                    }
                    action={
                      X.returnsDone.includes(r.id) ? undefined : (
                        <Button
                          size="s"
                          onClick={() => {
                            mut((d) => {
                              d.store.returnsDone.push(r.id);
                            });
                            go("cd");
                          }}
                        >
                          Open Controlled drugs
                        </Button>
                      )
                    }
                  />
                ))}
              </Lines>
            </Panel>
          </div>
        </>
      ) : null}

      {/* ── Place balances ── */}
      {sec === "books" ? (
        <Panel title="Do the places' books balance? · December">
          <Tbl
            label="Reconciliation"
            head={[
              "Place",
              "At the start",
              "Sent by the store",
              "Dispensed or given",
              "On the shelf now",
              "Unexplained",
              "",
            ]}
            right={[1, 2, 3, 4, 5]}
            rows={SUPPLIED.map((p) => {
              const B = {
                disp: { open: 310000, recv: 96000, gap: 0 },
                wardA: { open: 24000, recv: 0, gap: 13000 },
                wardB: { open: 0, recv: 0, gap: 0 },
              }[p as "disp" | "wardA" | "wardB"];
              const recv =
                B.recv +
                X.vouchers
                  .filter((v) => v.to === p && v.state === "confirmed" && v.at.startsWith("Today"))
                  .reduce((n, v) => n + v.lines.reduce((a, l) => a + l.qty * cost(l.med), 0), 0);
              const shelfV = valueAt(s, p);
              const used = Math.max(0, B.open + recv - shelfV - B.gap);
              const gap = B.open + recv - used - shelfV;
              const hasCase = X.bookCases.includes(p);
              return {
                key: p,
                cells: [
                  <Two
                    key="p"
                    a={placeName(p)}
                    b={
                      gap > 0
                        ? p === "wardA"
                          ? "Includes a controlled medicine"
                          : "Above the limit"
                        : "Balances"
                    }
                  />,
                  ugx(B.open),
                  ugx(recv),
                  ugx(used),
                  ugx(shelfV),
                  gap > 0 ? (
                    <Flag key="g" tone="caution">
                      {ugx(gap)} unexplained
                    </Flag>
                  ) : (
                    <Flag key="g" tone="ok">
                      Balances
                    </Flag>
                  ),
                  gap > 0 ? (
                    hasCase ? (
                      <Tag key="c" state="doing">
                        Case open
                      </Tag>
                    ) : (
                      <Button
                        key="c"
                        size="s"
                        onClick={() => {
                          mut((d) => {
                            d.store.bookCases.push(p);
                            d.seq += 1;
                            d.audit.unshift({
                              id: `a${d.seq}`,
                              at: NOW.time,
                              today: true,
                              who: me,
                              cat: "Investigation",
                              action: "Case opened from the place balances",
                              details: `${placeName(p)} · ${ugx(gap)} unexplained in December`,
                              witness: null,
                              tags: [],
                            });
                          });
                          say(`Case opened for ${placeName(p)}. It is on Investigations.`);
                        }}
                      >
                        Open a case
                      </Button>
                    )
                  ) : null,
                ],
              };
            })}
          />
        </Panel>
      ) : null}

      {/* ── Orders ── */}
      {sec === "order" ? (
        <OrderSection budget={budget} setBudget={setBudget} onReceive={() => setReceive(true)} />
      ) : null}

      {/* ── Deliveries ── */}
      {sec === "deliveries" ? (
        <Panel
          title="Deliveries"
          count={s.deliveries.length}
          actions={
            <Button size="s" tone="primary" onClick={() => setReceive(true)}>
              Receive a delivery
            </Button>
          }
        >
          <Lines label="Deliveries">
            {s.deliveries.map((d) => (
              <Line
                key={d.id}
                title={`${d.note} · ${d.supplier}`}
                note={`Main store · ${d.lines.length} lines · arrived ${d.arrived}${d.state === "counting" ? " · no stock has moved yet" : ` · witnessed by ${d.witness ?? "Not needed"}`}`}
                tags={
                  <Tag state={d.state === "counting" ? "doing" : "done"}>
                    {d.state === "counting" ? "Being counted" : "Received"}
                  </Tag>
                }
                meta={<Code>{d.id}</Code>}
                action={
                  d.state === "counting" ? (
                    <Button size="s" onClick={() => setCounting(d)}>
                      Continue counting
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}

      {/* ── Put away ── */}
      {sec === "put" ? (
        <Panel title="Put away" count={toShelve.length}>
          {X.toShelve.length ? (
            <Lines label="Batches to put away">
              {X.toShelve.map((id) => {
                const b = s.batches.find((x) => x.id === id);
                if (!b) return null;
                const done = X.shelved[id];
                const hint = `Shelf ${b.med.toUpperCase()}-1`;
                return (
                  <Line
                    key={id}
                    title={medName(b.med)}
                    note={
                      <>
                        <Code>{b.batch}</Code> · expires {b.expires} · {qty(b.units, b.med)} · its
                        medicine is on {hint.toLowerCase()}
                      </>
                    }
                    tags={done ? <Tag state="done">On shelf {done}</Tag> : undefined}
                    action={
                      done ? undefined : (
                        <span className="flex items-center gap-2">
                          <input
                            aria-label={`Shelf for ${medName(b.med)} ${b.batch}`}
                            placeholder={hint.replace("Shelf ", "")}
                            value={shelf[id] ?? ""}
                            onChange={(e) => setShelf((x) => ({ ...x, [id]: e.target.value }))}
                            className={cx(
                              "border-tk-line rounded-ctl text-cap bg-tk-surface text-tk-ink h-6 w-20 border px-2",
                              FOCUS,
                            )}
                          />
                          <Button
                            size="s"
                            onClick={() => {
                              const to = (shelf[id] ?? "").trim() || hint.replace("Shelf ", "");
                              mut((d) => {
                                d.store.shelved[id] = to;
                              });
                              say(`${medName(b.med)} ${b.batch} put on shelf ${to}.`);
                            }}
                          >
                            Put away
                          </Button>
                        </span>
                      )
                    }
                  />
                );
              })}
            </Lines>
          ) : (
            <Quiet>Nothing is waiting to be put away.</Quiet>
          )}
        </Panel>
      ) : null}

      {/* ── Store stock ── */}
      {sec === "health" ? (
        <>
          {mosChart}
          <StoreStockTable
            onCard={(id) => {
              setCardMed(id);
              setSec("card");
            }}
          />
        </>
      ) : null}

      {/* ── Expiry ── */}
      {sec === "exp" ? (
        <Panel title="Expiring in the next 6 months" count={expiring.length}>
          {expiring.length ? (
            <Lines label="Batches expiring">
              {expiring.map((b) => {
                const w = wasteOf(b.med);
                const done = X.expDone[b.id];
                return (
                  <Line
                    key={b.id}
                    title={medName(b.med)}
                    note={
                      <>
                        <Code>{b.batch}</Code> · {qty(b.units, b.med)} · expires {b.expires}, in{" "}
                        {b.months} {b.months === 1 ? "month" : "months"} ·{" "}
                        {w > 0
                          ? `about ${qty(Math.min(w, b.units), b.med)} won't be used in time (${ugx(Math.min(w, b.units) * cost(b.med))})`
                          : "will be used in time at the present rate"}
                      </>
                    }
                    tags={
                      done ? (
                        <Tag state="done">{done}</Tag>
                      ) : w > 0 ? (
                        <Flag tone="caution">At risk</Flag>
                      ) : undefined
                    }
                    action={
                      done ? undefined : (
                        <span className="flex items-center gap-2">
                          <select
                            aria-label={`What to do with ${medName(b.med)} ${b.batch}`}
                            value={expAct[b.id] ?? "first"}
                            onChange={(e) => setExpAct((x) => ({ ...x, [b.id]: e.target.value }))}
                            className={cx(
                              "border-tk-line rounded-ctl text-cap bg-tk-surface text-tk-ink h-6 border px-1.5",
                              FOCUS,
                            )}
                          >
                            <option value="first">Issue it first</option>
                            <option value="move">Send where it will be used</option>
                            <option value="return">Return to the supplier for credit</option>
                          </select>
                          <Button
                            size="s"
                            onClick={() => {
                              const word = {
                                first: "Marked to issue first",
                                move: "Offered to the places",
                                return: "Return to the supplier asked",
                              }[expAct[b.id] ?? "first"]!;
                              mut((d) => {
                                d.store.expDone[b.id] = word;
                                d.seq += 1;
                                d.audit.unshift({
                                  id: `a${d.seq}`,
                                  at: NOW.time,
                                  today: true,
                                  who: me,
                                  cat: "Stock movement",
                                  action: `Expiry: ${word.toLowerCase()}`,
                                  details: `${medName(b.med)} · ${b.batch} · expires ${b.expires}`,
                                  witness: null,
                                  tags: [],
                                });
                              });
                              say(`${medName(b.med)} ${b.batch}: ${word.toLowerCase()}.`);
                            }}
                          >
                            Do it
                          </Button>
                        </span>
                      )
                    }
                  />
                );
              })}
            </Lines>
          ) : (
            <Quiet>No batch in the store expires in the next 6 months.</Quiet>
          )}
        </Panel>
      ) : null}

      {/* ── Stock cards ── */}
      {sec === "card" ? <StockCard med={cardMed} setMed={setCardMed} /> : null}

      {/* ── Counts ── */}
      {sec === "count" ? (
        <Panel
          title="Shelves and counts"
          count={countsDue}
          actions={
            <>
              <Button
                size="s"
                disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
                onClick={() => {
                  mut((d) => {
                    d.store.stocktake = !d.store.stocktake;
                  });
                  say(
                    X.stocktake
                      ? "Stocktake closed. Issues run again."
                      : "Stocktake started. Issues are held until it is closed.",
                  );
                }}
              >
                {X.stocktake ? "Close the stocktake" : "Start a full stocktake"}
              </Button>
              <Button size="s" tone="primary" onClick={() => setStart(true)}>
                Count a shelf
              </Button>
            </>
          }
        >
          {X.stocktake ? (
            <Quiet>
              A full stocktake is open: issues from the store are held until it is closed.
            </Quiet>
          ) : null}
          <Lines label="Counts">
            {s.counts.map((c) => {
              const done = c.lines.filter((l) => l.counted.trim()).length;
              return (
                <Line
                  key={c.id}
                  title={c.label}
                  note={`${done} of ${c.lines.length} lines counted`}
                  tags={
                    <>
                      <Tag state={c.state === "done" ? "done" : "doing"}>{COUNT_WORD[c.state]}</Tag>
                      <ProgressBar
                        done={done}
                        total={c.lines.length}
                        label={`${done} of ${c.lines.length} lines counted`}
                      />
                    </>
                  }
                  meta={<Code>{c.id}</Code>}
                  action={
                    c.state === "done" ? undefined : (
                      <Button size="s" onClick={() => setCount(c.id)}>
                        {c.state === "counting" ? "Continue" : "Review"}
                      </Button>
                    )
                  }
                />
              );
            })}
          </Lines>
        </Panel>
      ) : null}

      {/* ── Quarantine and losses ── */}
      {sec === "quar" ? (
        <>
          <RecallList />
          <Panel
            title={`Quarantine · ${ugx(quarOpen.reduce((n, q) => n + q.value, 0))}`}
            count={quarOpen.length}
          >
            <Lines label="Quarantine">
              {X.quar.map((q) => {
                const act = quarAct[q.id] ?? "return";
                return (
                  <Line
                    key={q.id}
                    title={medName(q.med)}
                    note={
                      <>
                        <Code>{q.batch}</Code> · {q.why} · {qty(q.qty, q.med)} · {ugx(q.value)}
                      </>
                    }
                    tags={q.after ? <Tag state="done">{q.after}</Tag> : undefined}
                    action={
                      q.after ? undefined : (
                        <span className="flex flex-wrap items-center justify-end gap-2">
                          <select
                            aria-label={`How ${medName(q.med)} ${q.batch} leaves`}
                            value={act}
                            onChange={(e) => setQuarAct((x) => ({ ...x, [q.id]: e.target.value }))}
                            className={cx(
                              "border-tk-line rounded-ctl text-cap bg-tk-surface text-tk-ink h-6 border px-1.5",
                              FOCUS,
                            )}
                          >
                            <option value="return">Return to the supplier</option>
                            <option value="destroy">Destroy, with a witness</option>
                          </select>
                          {act === "destroy" ? (
                            <select
                              aria-label="Witness"
                              value={quarWit[q.id] ?? ""}
                              onChange={(e) =>
                                setQuarWit((x) => ({ ...x, [q.id]: e.target.value }))
                              }
                              className={cx(
                                "border-tk-line rounded-ctl text-cap bg-tk-surface text-tk-ink h-6 border px-1.5",
                                FOCUS,
                              )}
                            >
                              <option value="">Witness</option>
                              {WITNESSES.filter((w) => w !== me).map((w) => (
                                <option key={w}>{w}</option>
                              ))}
                            </select>
                          ) : null}
                          <Button
                            size="s"
                            disabledReason={
                              act === "destroy" && !quarWit[q.id] ? "Choose the witness" : undefined
                            }
                            onClick={() => {
                              const after =
                                act === "destroy"
                                  ? `Destroyed · witness ${quarWit[q.id]}`
                                  : "Returned to the supplier";
                              mut((d) => {
                                d.store.quar.find((x) => x.id === q.id)!.after = after;
                                d.losses.unshift({
                                  id: `ls${d.seq + 1}`,
                                  date: "11 Dec",
                                  place: "store",
                                  med: q.med,
                                  cause:
                                    act === "destroy"
                                      ? "Destroyed from quarantine"
                                      : "Returned to the supplier",
                                  qty: q.qty,
                                  value: q.value,
                                  by: me,
                                });
                                d.seq += 1;
                                d.audit.unshift({
                                  id: `a${d.seq}`,
                                  at: NOW.time,
                                  today: true,
                                  who: me,
                                  cat: "Stock movement",
                                  action: `Quarantine: ${after.split(" · ")[0]!.toLowerCase()}`,
                                  details: `${medName(q.med)} · ${q.batch} · ${ugx(q.value)} written off`,
                                  witness: act === "destroy" ? quarWit[q.id]! : null,
                                  tags: [],
                                });
                              });
                              say(
                                `${medName(q.med)} ${q.batch}: ${after.toLowerCase()}. ${ugx(q.value)} written off.`,
                              );
                            }}
                          >
                            Record
                          </Button>
                        </span>
                      )
                    }
                  />
                );
              })}
            </Lines>
          </Panel>
          <Panel
            title={`Losses and adjustments · ${ugx(s.losses.reduce((n, l) => n + l.value, 0))} this month`}
            count={s.losses.length}
            actions={
              <Button size="s" onClick={() => setLoss(true)}>
                Record a loss
              </Button>
            }
          >
            <Tbl
              label="Losses this month"
              head={["Date", "Item", "Where", "Why", "Quantity", "Value", "By"]}
              right={[4, 5]}
              rows={s.losses.map((l) => ({
                key: l.id,
                cells: [
                  l.date,
                  <b key="m" className="text-tk-ink font-medium">
                    {medName(l.med)}
                  </b>,
                  placeName(l.place),
                  l.cause,
                  n0(l.qty),
                  ugx(l.value),
                  <By key="b" name={l.by} />,
                ],
              }))}
              empty="No loss recorded this month."
            />
          </Panel>
        </>
      ) : null}

      {/* ── Store conditions ── */}
      {sec === "cond" ? (
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Store room">
            <Lines label="Room readings">
              {X.room.map((r) => (
                <Line
                  key={r.when}
                  title={r.when}
                  note={`Read by ${r.by}`}
                  tags={
                    r.ok ? (
                      <span className="text-cap text-tk-ink-2">In range</span>
                    ) : (
                      <Tag state="doing">Out of range</Tag>
                    )
                  }
                />
              ))}
              {X.room.some((r) => r.when === "Today, 14:00") ? null : (
                <Line
                  title="Today, 14:00 reading"
                  note="Due this afternoon"
                  action={
                    <span className="flex gap-2">
                      {[true, false].map((ok) => (
                        <Button
                          key={String(ok)}
                          size="s"
                          onClick={() => {
                            mut((d) => {
                              d.store.room.push({ when: "Today, 14:00", ok, by: me });
                            });
                            say(
                              ok
                                ? "Reading saved: in range."
                                : "Reading saved: out of range. Tell the in-charge and check the room.",
                            );
                          }}
                        >
                          {ok ? "In range" : "Out of range"}
                        </Button>
                      ))}
                    </span>
                  }
                />
              )}
            </Lines>
            <Quiet>
              {X.room.filter((r) => r.ok).length} of {X.room.length} readings in range since
              yesterday.
            </Quiet>
          </Panel>
        </div>
      ) : null}
      {sec === "cond" ? <ColdChain only="f2" /> : null}

      {issue ? <IssueDialog key={issue.id} r={issue} onClose={() => setIssue(null)} /> : null}
      {count ? (
        <CountDialog
          key={count}
          c={s.counts.find((c) => c.id === count)!}
          onClose={() => setCount(null)}
        />
      ) : null}
      {start ? <StartCountDialog onClose={() => setStart(false)} onOpen={setCount} /> : null}
      {counting ? (
        <ReceiveDialog key={counting.id} dl={counting} onClose={() => setCounting(null)} />
      ) : null}
      {receive ? <ReceiveFlow onClose={() => setReceive(false)} /> : null}
      {adhoc ? (
        <AdhocDialog
          onClose={() => setAdhoc(false)}
          onUseReq={(r) => {
            setAdhoc(false);
            setSec("req");
            setIssue(r);
          }}
        />
      ) : null}
      {loss ? <LossDialog onClose={() => setLoss(false)} /> : null}
    </>
  );
}

/* ─── Orders ────────────────────────────────────────────────────────────────────────────────────────── */

const packOf = (med: string) => INFO[med]?.packs[0] ?? 1;

function OrderSection({
  budget,
  setBudget,
  onReceive,
}: {
  budget: string;
  setBudget: (v: string) => void;
  onReceive: () => void;
}) {
  const { s, mut, say, inCharge } = usePharm();
  const sent = s.order.sent;
  const rows = s.order.lines.map((l) => {
    const m = MEDS.find((x) => x.id === l.med)!;
    const mos = monthsOfStock(s, l.med);
    const q = l.cut ? 0 : l.propose;
    return { l, m, mos, q, cost: q * cost(l.med) };
  });
  const total = rows.reduce((n, r) => n + r.cost, 0);
  const cap = Number(budget) || 0;
  const over = total > cap;
  const [sortBy, setSortBy] = useState<"name" | "ven" | "mos" | "cost">("ven");
  const VENS = ["Vital", "Essential", "Necessary"] as const;
  const VEN_HUE: Record<(typeof VENS)[number], Hue> = {
    Vital: "violet",
    Essential: "sky",
    Necessary: "slate",
  };
  const byVen = Object.fromEntries(
    VENS.map((v) => [v, rows.filter((r) => r.m.ven === v).reduce((n, r) => n + r.cost, 0)]),
  ) as Record<(typeof VENS)[number], number>;
  const sorted = [...rows].sort((a, b) =>
    sortBy === "name"
      ? a.m.name.localeCompare(b.m.name)
      : sortBy === "mos"
        ? (a.mos ?? 99) - (b.mos ?? 99)
        : sortBy === "cost"
          ? b.cost - a.cost
          : VENS.indexOf(a.m.ven) - VENS.indexOf(b.m.ven),
  );
  const suggest = (med: string) => {
    const want = Math.max(0, (INFO[med]?.usePerDay ?? 0) * 30 * 6 - have(s, med, "store"));
    const p = packOf(med);
    return Math.ceil(want / p) * p;
  };
  const addable = MEDS.filter((m) => !s.order.lines.some((l) => l.med === m.id));
  return (
    <>
      <Panel title="Orders" count={3}>
        <Lines label="Orders">
          <Line
            title="National Medical Stores · this cycle"
            note={
              sent
                ? "Sent today · delivery follows the supplier's cycle"
                : "Draft · built from months of stock below"
            }
            tags={sent ? <Tag state="done">Sent</Tag> : <Tag>Draft</Tag>}
          />
          <Line
            title="Joint Medical Store top-up · sent Mon 30 Nov"
            note="1 of 2 lines delivered · Artemether-lumefantrine received in full · Sodium chloride still to come"
            tags={<Tag state="doing">Partly delivered</Tag>}
            action={
              <Button size="s" onClick={onReceive}>
                Receive the rest
              </Button>
            }
          />
          <Line
            title="National Medical Stores · last cycle"
            note="Delivered in November · most lines filled"
            tags={<Tag state="done">Closed</Tag>}
          />
        </Lines>
      </Panel>
      <Panel
        title={`Next order to National Medical Stores · ${sent ? "sent" : "draft"}`}
        count={rows.filter((r) => r.q > 0).length}
        actions={
          <span className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Add a line to the order"
              value=""
              disabled={sent || !addable.length}
              onChange={(e) =>
                e.target.value &&
                mut((d) => {
                  d.order.lines.push({ med: e.target.value, propose: suggest(e.target.value) });
                })
              }
              className={cx(
                "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink h-7 border px-2",
                FOCUS,
              )}
            >
              <option value="">Add a line</option>
              {addable.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <label className="text-cap text-tk-ink-2 inline-flex items-center gap-2">
              Budget, UGX
              <input
                inputMode="numeric"
                value={budget}
                disabled={sent}
                onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))}
                className={cx(
                  "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink h-7 w-28 border px-2 text-right",
                  NUM,
                  FOCUS,
                )}
              />
            </label>
          </span>
        }
      >
        <div className="flex flex-col gap-1.5 px-4 pt-3">
          <span className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="flex items-baseline gap-2">
              <b className={cx("text-head text-tk-ink font-semibold", NUM)}>{ugx(total)}</b>
              <span className="text-cap text-tk-ink-3">of {ugx(cap)}</span>
            </span>
            <span
              className={cx("text-cap", over ? "text-tk-ink font-medium" : "text-tk-ink-3", NUM)}
            >
              {over ? `${ugx(total - cap)} over the budget` : `${ugx(cap - total)} left`}
            </span>
          </span>
          <span
            role="img"
            aria-label={`Order by VEN: ${VENS.map((v) => `${v} ${ugx(byVen[v])}`).join(", ")}`}
            className="bg-tk-sunk rounded-mark flex h-2 gap-0.5 overflow-hidden"
          >
            {VENS.map((v) =>
              byVen[v] ? (
                <span
                  key={v}
                  className={cx("block h-full", HUE_DOT[VEN_HUE[v]])}
                  style={{ width: `${(byVen[v] / Math.max(total, cap, 1)) * 100}%` }}
                />
              ) : null,
            )}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            {VENS.map((v) => (
              <span
                key={v}
                className={cx("text-cap text-tk-ink-2 inline-flex items-center gap-1.5", NUM)}
              >
                <span aria-hidden className={cx("rounded-mark size-2", HUE_DOT[VEN_HUE[v]])} />
                {v} {ugx(byVen[v])}
              </span>
            ))}
          </span>
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse">
            <caption className="sr-only">Order lines</caption>
            <thead className="border-tk-line border-b">
              <tr>
                {(
                  [
                    ["Medicine", "left", "name"],
                    ["VEN", "left", "ven"],
                    ["Use a month", "right", null],
                    ["Here", "right", null],
                    ["Months now", "right", "mos"],
                    ["Order", "left", null],
                    ["Months after", "right", null],
                    ["Cost", "right", "cost"],
                    ["", "right", null],
                  ] as const
                ).map(([h, al, key]) => (
                  <th
                    key={h || "x"}
                    scope="col"
                    aria-sort={key && sortBy === key ? "ascending" : undefined}
                    className={cx(
                      "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap",
                      al === "right" ? "text-right" : "text-left",
                    )}
                  >
                    {key ? (
                      <button
                        type="button"
                        onClick={() => setSortBy(key)}
                        className={cx(
                          "hover:text-tk-ink rounded-mark",
                          sortBy === key && "text-tk-ink",
                          FOCUS,
                        )}
                      >
                        {h}
                        {sortBy === key ? " ↓" : ""}
                      </button>
                    ) : (
                      h || <span className="sr-only">Remove</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                const use = (INFO[r.l.med]?.usePerDay ?? 0) * 30;
                const here = have(s, r.l.med, "store");
                const after = use > 0 ? (here + r.q) / use : null;
                const sug = suggest(r.l.med);
                const setQ = (n: number) =>
                  mut((d) => {
                    const x = d.order.lines.find((y) => y.med === r.l.med)!;
                    x.propose = Math.max(0, n);
                    x.cut = false;
                  });
                const step = Math.max(1, packOf(r.l.med));
                return (
                  <tr
                    key={r.l.med}
                    className={cx(
                      "border-tk-line border-b last:border-b-0",
                      r.l.cut && "text-tk-ink-3",
                    )}
                  >
                    <td className="text-ui px-3 py-2 align-top">
                      <Two
                        a={r.m.name}
                        b={`${ugx(cost(r.l.med))} a ${unit(r.l.med)} · packs of ${n0(step)}`}
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <Label>{r.m.ven}</Label>
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right align-top", NUM)}>
                      {n0(Math.round(use))}
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right align-top", NUM)}>
                      {here ? n0(here) : <Flag tone="critical">Out</Flag>}
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right align-top", NUM)}>
                      {r.mos == null ? "No use" : r.mos.toFixed(1)}
                    </td>
                    <td className="px-3 py-1.5 align-top">
                      <span className="flex flex-col gap-1">
                        <span className="border-tk-line rounded-ctl inline-flex h-8 w-fit items-stretch border">
                          <button
                            type="button"
                            aria-label={`One pack less, ${r.m.name}`}
                            disabled={sent || r.q === 0}
                            onClick={() => setQ(r.q - step)}
                            className={cx(
                              "text-tk-ink-2 hover:bg-tk-hover w-7 disabled:opacity-40",
                              FOCUS,
                            )}
                          >
                            −
                          </button>
                          <input
                            inputMode="numeric"
                            aria-label={`Order quantity, ${r.m.name}`}
                            value={String(r.q)}
                            disabled={sent}
                            onChange={(e) => setQ(Number(e.target.value.replace(/\D/g, "")) || 0)}
                            className={cx(
                              "border-tk-line text-ui bg-tk-surface text-tk-ink w-20 border-x px-2 text-right",
                              NUM,
                              FOCUS,
                            )}
                          />
                          <button
                            type="button"
                            aria-label={`One pack more, ${r.m.name}`}
                            disabled={sent}
                            onClick={() => setQ(r.q + step)}
                            className={cx(
                              "text-tk-ink-2 hover:bg-tk-hover w-7 disabled:opacity-40",
                              FOCUS,
                            )}
                          >
                            +
                          </button>
                        </span>
                        <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-1.5">
                          {r.l.cut ? (
                            <Tag>Cut to fit the budget</Tag>
                          ) : r.q === sug ? (
                            "Suggested"
                          ) : (
                            <>
                              Suggested {n0(sug)}
                              {!sent ? (
                                <button
                                  type="button"
                                  onClick={() => setQ(sug)}
                                  className={cx(
                                    "text-tk-ink rounded-mark underline underline-offset-2",
                                    FOCUS,
                                  )}
                                >
                                  Use it
                                </button>
                              ) : null}
                            </>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right align-top", NUM)}>
                      {after == null ? "No use" : after.toFixed(1)}
                    </td>
                    <td
                      className={cx(
                        "text-ui text-tk-ink px-3 py-2 text-right align-top font-medium",
                        NUM,
                      )}
                    >
                      {ugx(r.cost)}
                    </td>
                    <td className="px-2 py-1.5 text-right align-top">
                      <Button
                        size="s"
                        tone="ghost"
                        disabledReason={
                          sent
                            ? "The order was sent"
                            : r.m.ven === "Vital"
                              ? "A Vital line stays on the order"
                              : undefined
                        }
                        onClick={() =>
                          mut((d) => {
                            d.order.lines = d.order.lines.filter((y) => y.med !== r.l.med);
                          })
                        }
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-tk-line border-t">
                <td colSpan={7} className="text-ui text-tk-ink px-3 py-2 font-semibold">
                  {rows.filter((r) => r.q > 0).length} lines
                </td>
                <td className={cx("text-ui text-tk-ink px-3 py-2 text-right font-semibold", NUM)}>
                  {ugx(total)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="border-tk-line flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
          {!sent ? (
            <Button
              size="s"
              onClick={() =>
                mut((d) => {
                  for (const l of d.order.lines) {
                    l.propose = suggest(l.med);
                    l.cut = false;
                  }
                })
              }
            >
              Reset to suggested
            </Button>
          ) : null}
          {over && !sent ? (
            <Button
              size="s"
              onClick={() => {
                mut((d) => {
                  let sum = d.order.lines.reduce(
                    (n, l) => n + (l.cut ? 0 : l.propose) * cost(l.med),
                    0,
                  );
                  for (const ven of ["Necessary", "Essential"] as const)
                    for (const l of d.order.lines) {
                      if (sum <= cap) break;
                      if (l.cut || MEDS.find((m) => m.id === l.med)!.ven !== ven) continue;
                      sum -= l.propose * cost(l.med);
                      l.cut = true;
                    }
                  d.order.fitted = true;
                });
                say("Trimmed: Necessary lines first, then Essential. Vital lines are never cut.");
              }}
            >
              Trim to the budget
            </Button>
          ) : null}
          <Button
            size="s"
            tone="primary"
            disabledReason={
              sent
                ? "The order was sent"
                : !inCharge
                  ? IN_CHARGE_ONLY
                  : over
                    ? "Over the budget: trim it or raise the budget"
                    : undefined
            }
            onClick={() => {
              mut((d) => {
                d.order.sent = true;
              });
              say("Order sent. Nothing leaves this preview.");
            }}
          >
            {sent ? "Sent" : "Send the order"}
          </Button>
        </div>
      </Panel>
    </>
  );
}

/* ─── Stock card ────────────────────────────────────────────────────────────────────────────────────── */

function StockCard({ med, setMed }: { med: string; setMed: (m: string) => void }) {
  const { s } = usePharm();
  const now = have(s, med, "store");
  /* Newest first; the balance is walked back from what is on the shelf now. */
  const moves: {
    date: string;
    ref: string;
    party: string;
    inQ: number;
    outQ: number;
    by: string;
  }[] = [
    ...s.store.vouchers
      .filter((v) => v.lines.some((l) => l.med === med))
      .flatMap((v) => {
        const q = v.lines.filter((l) => l.med === med).reduce((n, l) => n + l.qty, 0);
        return [
          ...(v.from === "store"
            ? [
                {
                  date: v.at,
                  ref: v.id,
                  party: `To ${placeName(v.to)} · ${v.kind}`,
                  inQ: 0,
                  outQ: q,
                  by: "Store",
                },
              ]
            : []),
        ];
      }),
    ...s.reqs
      .filter((r) => r.state !== "raised" && r.lines.some((l) => l.med === med))
      .map((r) => ({
        date: r.sent ?? r.raised,
        ref: r.id,
        party: `To ${placeName(r.from)} · requisition`,
        inQ: 0,
        outQ: r.lines.filter((l) => l.med === med).reduce((n, l) => n + l.asked, 0),
        by: "Store",
      })),
    ...s.deliveries
      .filter((d) => d.state === "put_away" && d.lines.some((l) => l.med === med))
      .map((d) => ({
        date: d.arrived,
        ref: d.note.replace("Delivery note ", ""),
        party: `From ${d.supplier}`,
        inQ: d.lines.filter((l) => l.med === med).reduce((n, l) => n + (Number(l.counted) || 0), 0),
        outQ: 0,
        by: d.witness ?? "Store",
      })),
    ...s.losses
      .filter((l) => l.med === med && l.place === "store")
      .map((l) => ({ date: l.date, ref: "Loss", party: l.cause, inQ: 0, outQ: l.qty, by: l.by })),
  ];
  let bal = now;
  const rows = moves.map((m) => {
    const after = bal;
    bal = bal - m.inQ + m.outQ;
    return { ...m, bal: after };
  });
  const use = (INFO[med]?.usePerDay ?? 0) * 30;
  const mos = monthsOfStock(s, med);
  return (
    <Panel
      title={`Stock card · ${medName(med)}`}
      actions={
        <PickField
          label="Stock card for"
          value={med}
          onChange={setMed}
          options={MEDS.map((m) => ({ value: m.id, label: m.name }))}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 px-4 pt-3 @3xl:grid-cols-4">
        {[
          { k: "In the store", v: qty(now, med) },
          { k: "Use a month", v: n0(Math.round(use)) },
          { k: "Months of stock", v: mos == null ? "No use" : mos.toFixed(1) },
          { k: "Top up to", v: INFO[med]?.levels.store ? n0(INFO[med]!.levels.store!) : "Not set" },
        ].map((x) => (
          <span key={x.k} className="flex flex-col">
            <span className="text-cap text-tk-ink-3">{x.k}</span>
            <b className={cx("text-ui text-tk-ink font-semibold", NUM)}>{x.v}</b>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 py-3">
        {live(s, med, "store").filter((b) => b.units > 0).length ? (
          live(s, med, "store")
            .filter((b) => b.units > 0)
            .map((b) => (
              <Label key={b.id}>
                {b.batch} · exp {b.expires} · {n0(b.units)}
              </Label>
            ))
        ) : (
          <Tag state="doing">Out of stock</Tag>
        )}
      </div>
      <Tbl
        label={`Movements of ${medName(med)}`}
        head={["Date", "Ref", "From / to", "In", "Out", "Balance", "By"]}
        right={[3, 4, 5]}
        rows={[
          ...rows.map((r, i) => ({
            key: r.ref + i,
            cells: [
              r.date,
              <Code key="r">{r.ref}</Code>,
              r.party,
              r.inQ ? n0(r.inQ) : "",
              r.outQ ? n0(r.outQ) : "",
              n0(r.bal),
              <By key="b" name={r.by} />,
            ],
          })),
          {
            key: "open",
            cells: [
              "1 Dec",
              <Code key="r">Opening</Code>,
              "Balance brought forward",
              "",
              "",
              n0(Math.max(0, bal)),
              "Count",
            ],
          },
        ]}
      />
    </Panel>
  );
}

/* ─── Issue without a requisition ───────────────────────────────────────────────────────────────────── */

const ADHOC_WHY = [
  "Emergency at night",
  "Patient waiting, the place is out",
  "Theatre case",
  "Other",
] as const;
interface AdhocLine {
  key: number;
  med: string;
  n: string;
}

function AdhocDialog({
  onClose,
  onUseReq,
}: {
  onClose: () => void;
  /** Close this and issue a requisition the place already raised instead. */
  onUseReq: (r: Requisition) => void;
}) {
  const { s, mut, say, me } = usePharm();
  const [to, setTo] = useState<PlaceId | "">("");
  const [why, setWhy] = useState<(typeof ADHOC_WHY)[number] | null>(null);
  const [other, setOther] = useState("");
  const [asked, setAsked] = useState("");
  const [lines, setLines] = useState<AdhocLine[]>([{ key: 1, med: "", n: "" }]);
  const [witness, setWitness] = useState<string | null>(null);
  const [reqAfter, setReqAfter] = useState(true);
  const setLine = (key: number, patch: Partial<AdhocLine>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const filled = lines.filter((l) => l.med);
  const cdLines = filled.filter((l) => MEDS.find((m) => m.id === l.med)?.controlled);
  const noQty = filled.find((l) => !(Number(l.n) > 0));
  const dup = filled.find((l, i) => filled.findIndex((x) => x.med === l.med) !== i);
  const over = filled.find((l) => Number(l.n) > have(s, l.med, "store"));
  const reason = why === "Other" ? other.trim() : (why ?? "");
  const raised = to
    ? s.reqs.filter(
        (r) =>
          r.from === to &&
          r.state === "raised" &&
          (!filled.length || r.lines.some((x) => filled.some((l) => l.med === x.med))),
      )
    : [];
  const onTheWay = to
    ? s.store.vouchers.filter((v) => v.to === to && v.state === "on_the_way")
    : [];
  const n = filled.length;
  const where = to ? placeName(to) : "the place";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Issue without a requisition"
      description="For an emergency only. It still gets a voucher, and the place is asked to confirm receipt."
      submit={
        n
          ? `Issue ${n} ${n === 1 ? "line" : "lines"}${to ? ` to ${placeName(to)}` : ""}`
          : "Issue on a voucher"
      }
      missing={
        !to
          ? "Choose the place"
          : !why
            ? "Say why"
            : why === "Other" && other.trim().length < 3
              ? "Say what the other reason is"
              : !n
                ? "Choose a medicine or supply"
                : noQty
                  ? `Type how many of ${medName(noQty.med)}`
                  : dup
                    ? `${medName(dup.med)} is on two lines: put it on one`
                    : over
                      ? `Only ${qty(have(s, over.med, "store"), over.med)} of ${medName(over.med)} in the store`
                      : cdLines.length && !witness
                        ? "A controlled medicine needs a witness"
                        : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const v = send(
            d,
            me,
            {
              kind: "Without a requisition",
              from: "store",
              to: to as PlaceId,
              why: reason,
              witness,
            },
            filled.map((l) => ({ med: l.med, qty: Number(l.n) })),
          );
          if (v) {
            v.askedBy = asked.trim() || undefined;
            v.reqAfter = reqAfter;
          }
        });
        say(
          n === 1
            ? `${qty(Number(filled[0]!.n), filled[0]!.med)} of ${medName(filled[0]!.med)} issued to ${placeName(to)}. They confirm it on arrival.`
            : `${n} lines issued to ${placeName(to)} on one voucher. They confirm it on arrival.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The issue note it will make"
        aside={
          <>
            <Side label="Issue note">
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <Label>Without a requisition</Label>
                  {cdLines.length ? <Label>Controlled</Label> : null}
                </span>
                <span className="font-medium">Main store to {where}</span>
                {filled.length ? (
                  filled.map((l) => {
                    const parts = Number(l.n) > 0 ? picks(s, l.med, "store", Number(l.n)) : [];
                    return (
                      <span key={l.key} className="flex flex-col">
                        <span>
                          {medName(l.med)} ·{" "}
                          {Number(l.n) > 0 ? qty(Number(l.n), l.med) : "how many not typed"}
                        </span>
                        {parts.length ? (
                          <span className="text-cap text-tk-ink-3">
                            From{" "}
                            {parts
                              .map((p) => `${p.batch} (exp ${p.expires}) ${n0(p.qty)}`)
                              .join(", ")}
                          </span>
                        ) : null}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-cap text-tk-ink-3">No line yet</span>
                )}
                <span className="text-cap text-tk-ink-2">
                  {reason || "Reason not chosen"} · asked by {asked.trim() || "not recorded"}
                </span>
                <span className="text-cap text-tk-ink-3">
                  Issued by {me}, {NOW.time} ·{" "}
                  {witness
                    ? `witness ${witness}`
                    : cdLines.length
                      ? "witness still needed"
                      : "no witness needed"}{" "}
                  · voucher number given on issue
                </span>
              </Inset>
              <span className="text-cap text-tk-ink-3">
                Batches are taken first to expire, first out.
              </span>
            </Side>
            <Side label={`Already raised or on its way · ${raised.length + onTheWay.length}`}>
              <Related
                empty={
                  to ? `Nothing raised by or on its way to ${where}.` : "Choose the place to check."
                }
                rows={[
                  ...raised.map((r) => ({
                    key: r.id,
                    title: `Requisition ${r.id} · ${r.lines.length} ${r.lines.length === 1 ? "line" : "lines"}`,
                    note: `Raised ${r.raised}${r.urgent ? " · urgent" : ""} · not issued yet`,
                    action: (
                      <Button size="s" tone="ghost" onClick={() => onUseReq(r)}>
                        Issue that
                      </Button>
                    ),
                  })),
                  ...onTheWay.map((v) => ({
                    key: v.id,
                    title: `${v.id} · ${v.kind}`,
                    note: `On its way since ${v.at} · ${v.lines.map((l) => medName(l.med)).join(", ")}`,
                  })),
                ]}
              />
              {raised.length ? (
                <span className="text-cap text-tk-ink-3">
                  If the place already asked for it, issue their requisition instead.
                </span>
              ) : null}
            </Side>
            <Side label="Then">
              <Stepper
                label="What happens to the issue"
                steps={[
                  { id: "i", label: "Issued on a voucher", state: "current" },
                  { id: "w", label: "On its way", state: "todo" },
                  {
                    id: "c",
                    label: `${to ? placeName(to) : "The place"} confirms receipt`,
                    state: "todo",
                  },
                  ...(reqAfter
                    ? [
                        {
                          id: "r",
                          label: "They raise the requisition after",
                          state: "todo" as const,
                        },
                      ]
                    : []),
                ]}
              />
            </Side>
          </>
        }
      >
        <PickField
          label="To"
          value={to}
          onChange={setTo}
          placeholder="Choose the place"
          options={SUPPLIED.map((p) => ({ value: p, label: placeName(p) }))}
        />
        <Group label="Lines">
          <div className="flex flex-col gap-3">
            {lines.map((l, i) => {
              const inStore = l.med ? have(s, l.med, "store") : 0;
              const atPlace = l.med && to ? have(s, l.med, to) : null;
              return (
                <div key={l.key} className="flex flex-col gap-1">
                  <div className="grid items-end gap-2 @md:grid-cols-[minmax(0,1fr)_10rem_auto]">
                    <PickField
                      label={`Line ${i + 1}: medicine or supply`}
                      value={l.med}
                      onChange={(v) => {
                        setLine(l.key, { med: v });
                        setWitness(null);
                      }}
                      placeholder="Choose a medicine"
                      options={MEDS.map((m) => ({
                        value: m.id,
                        label: `${m.name} · ${n0(have(s, m.id, "store"))} in the store`,
                      }))}
                    />
                    <div className="flex flex-col gap-1">
                      <span className="text-cap text-tk-ink-2 font-medium">How many</span>
                      <Input
                        aria-label={`How many, line ${i + 1}`}
                        inputMode="numeric"
                        unit={l.med ? `${unit(l.med)}s` : "units"}
                        value={l.n}
                        onChange={(e) => setLine(l.key, { n: e.target.value.replace(/\D/g, "") })}
                        className={NUM}
                      />
                    </div>
                    {lines.length > 1 ? (
                      <span>
                        <Button
                          size="s"
                          tone="ghost"
                          onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                        >
                          Remove
                        </Button>
                      </span>
                    ) : null}
                  </div>
                  {l.med ? (
                    <span className="text-cap text-tk-ink-3">
                      {n0(inStore)} in the store
                      {atPlace != null ? ` · ${n0(atPlace)} already at ${placeName(to)}` : ""}
                      {Number(l.n) > inStore ? ` · only ${qty(inStore, l.med)} can go` : ""}
                    </span>
                  ) : null}
                </div>
              );
            })}
            <span>
              <Button
                size="s"
                onClick={() =>
                  setLines((ls) => [
                    ...ls,
                    { key: Math.max(...ls.map((x) => x.key)) + 1, med: "", n: "" },
                  ])
                }
              >
                Add a line
              </Button>
            </span>
          </div>
        </Group>
        <Group label="Why">
          <RadioGroup
            label="Why"
            value={why}
            onChange={setWhy}
            options={ADHOC_WHY.map((x) => ({ value: x, label: x }))}
          />
        </Group>
        {why === "Other" ? (
          <TextField label="The other reason" value={other} onChange={setOther} />
        ) : null}
        <TextField
          label="Who asked"
          optional
          value={asked}
          onChange={setAsked}
          placeholder="The nurse or doctor who asked, and their ward"
        />
        <Checkbox
          label="Ask the place to raise the requisition after"
          note="So their books show why the stock came"
          checked={reqAfter}
          onChange={(e) => setReqAfter(e.target.checked)}
        />
        {cdLines.length ? (
          <WitnessStep
            what={`${cdLines.map((l) => medName(l.med)).join(", ")} · to ${where}`}
            value={witness}
            onChange={setWitness}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Record a loss ─────────────────────────────────────────────────────────────────────────────────── */

const LOSS_CAUSE = {
  damaged: "Damaged or broken",
  spoilt: "Spoilt (heat or damp)",
  expired: "Expired on the shelf",
  missing: "Missing",
} as const;
type LossCause = keyof typeof LOSS_CAUSE;
const MISSING = ["Not explained", "Theft suspected"] as const;
/** Months of stock after a change, by the same sum as `mosState`. */
function mosAfter(med: string, left: number): MosState {
  const use = (INFO[med]?.usePerDay ?? 0) * 30;
  if (left <= 0) return "out";
  if (use <= 0) return "idle";
  const m = left / use;
  return m < 2 ? "short" : m > 6 ? "over" : "ok";
}

function LossDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, go } = usePharm();
  const [med, setMed] = useState("");
  const [picked, setBatch] = useState("");
  const [cause, setCause] = useState<LossCause | null>(null);
  const [miss, setMiss] = useState<(typeof MISSING)[number]>(MISSING[0]);
  const [n, setN] = useState("");
  const [note, setNote] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const [inv, setInv] = useState(false);
  const [take, setTake] = useState(false);
  const batches = med ? live(s, med, "store").filter((b) => b.units > 0) : [];
  const b = batches.find((x) => x.id === picked) ?? batches[0];
  const fefo = !!b && b.id === batches[0]?.id;
  const cd = !!MEDS.find((m) => m.id === med)?.controlled;
  const why =
    cause === "missing" ? `Missing (${miss.toLowerCase()})` : cause ? LOSS_CAUSE[cause] : "";
  const unexplained = cause === "missing";
  const mustCase = unexplained || cd;
  const investigate = mustCase || inv;
  const count = Number(n);
  const price = med ? (INFO[med]?.cost ?? null) : null;
  const value = count > 0 && price != null ? count * price : 0;
  const money = count > 0 && price != null ? ugx(value) : null;
  const onHand = med ? have(s, med, "store") : 0;
  const caseId = `CS-0${s.seq + 1}`;
  const before = med ? mosState(s, med) : null;
  const after = med ? mosAfter(med, onHand - (count > 0 ? count : 0)) : null;
  const openCases = med
    ? s.cases.filter((c) => c.status !== "closed" && c.title.includes(medName(med)))
    : [];
  const thisMonth = med ? s.losses.filter((l) => l.med === med) : [];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a loss"
      description="Taken off the store's books with its value. Anything missing, and any controlled medicine, opens a case."
      submit={
        investigate
          ? money
            ? `Record ${money} and open a case`
            : "Record and open a case"
          : money
            ? `Write off ${money}`
            : "Record the loss"
      }
      missing={
        !med
          ? "Choose a medicine or supply"
          : !b
            ? "Choose the batch"
            : !cause
              ? "Say why"
              : !(count > 0)
                ? "Type how many"
                : count > b.units
                  ? `Only ${qty(b.units, med)} in that batch`
                  : note.trim().length < 4
                    ? "Say what happened"
                    : cd && !witness
                      ? "A controlled medicine needs a witness"
                      : undefined
      }
      onSubmit={() => {
        mut((d) => {
          if (investigate) {
            d.seq += 1;
            d.cases.unshift({
              id: caseId,
              title: `${medName(med)} at Main store: ${qty(count, med)} ${why.toLowerCase()}`,
              sev: cd ? "high" : "medium",
              src: `Loss recorded in the Main store · batch ${b!.batch}`,
              found: `today ${NOW.time}`,
              by: me,
              owner: take ? me : null,
              status: take ? "open" : "new",
              due: cd ? "Due in 24 h" : "Due in 48 h",
              fixed: `Number fixed: written off as a loss · ${me}, today ${NOW.time}`,
              steps: [
                { at: `today ${NOW.time}`, what: `Case opened: ${note.trim()}`, by: me },
                ...(take ? [{ at: `today ${NOW.time}`, what: "Case taken on", by: me }] : []),
              ],
            });
          }
          d.batches.find((x) => x.id === b!.id)!.units -= count;
          d.seq += 1;
          d.losses.unshift({
            id: `ls${d.seq}`,
            date: "11 Dec",
            place: "store",
            med,
            cause: why,
            qty: count,
            value,
            by: me,
            batch: b!.batch,
            note: note.trim(),
            witness: cd ? witness : null,
            caseId: investigate ? caseId : undefined,
          });
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Stock movement",
            action: "Loss recorded",
            details: `${medName(med)} · ${b!.batch} · ${count} · ${why} · ${note.trim()} · ${money ?? "no cost recorded"}`,
            witness: cd ? witness : null,
            tags: investigate ? ["Case"] : [],
          });
        });
        say(
          `${qty(count, med)} of ${medName(med)} (${b!.batch}) written off${money ? `: ${money}` : ""}.${investigate ? ` ${caseId} opened${take ? " and it is yours" : " for the in-charge"}.` : ""}`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The ledger line it will write"
        aside={
          <>
            <Side label="Will go on the ledger as">
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <Label>Loss</Label>
                  {investigate ? <Code>{caseId}</Code> : null}
                </span>
                <span className="font-medium">
                  {med ? medName(med) : "No item chosen"}
                  {b ? (
                    <>
                      {" "}
                      · batch <Code>{b.batch}</Code>
                    </>
                  ) : null}
                </span>
                <span className="text-cap text-tk-ink-2">
                  11 Dec · Main store · {why || "cause not chosen"} ·{" "}
                  {count > 0 && med ? qty(count, med) : "how many not typed"}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {money
                    ? `${money} written off (${ugx(price!)} per ${unit(med)}, the last received cost)`
                    : med && price == null
                      ? "No cost recorded for this line: the value is not recorded"
                      : "Value shows once the quantity is typed"}
                </span>
                <span className="text-cap text-tk-ink-3">
                  By {me}, {NOW.time} ·{" "}
                  {cd
                    ? witness
                      ? `witness ${witness}`
                      : "witness still needed"
                    : "no witness needed"}
                </span>
              </Inset>
            </Side>
            <Side label="What it does to stock">
              {med && b ? (
                <div className="flex flex-col gap-1">
                  <Change
                    label={`Batch ${b.batch}`}
                    from={n0(b.units)}
                    to={n0(Math.max(0, b.units - (count > 0 ? count : 0)))}
                  />
                  <Change
                    label="In the Main store"
                    from={n0(onHand)}
                    to={n0(Math.max(0, onHand - (count > 0 ? count : 0)))}
                  />
                  {before && after ? (
                    <Change
                      label="Months of stock"
                      from={<Flag tone={MOS_FLAG[before]}>{MOS_WORD[before]}</Flag>}
                      to={<Flag tone={MOS_FLAG[after]}>{MOS_WORD[after]}</Flag>}
                    />
                  ) : null}
                </div>
              ) : (
                <span className="text-cap text-tk-ink-3">Choose the item and batch to see.</span>
              )}
            </Side>
            <Side label={`Already open here · ${openCases.length}`}>
              <Related
                empty={med ? "No open case for this item." : "Choose an item to check."}
                rows={openCases.slice(0, 3).map((c) => ({
                  key: c.id,
                  title: c.title,
                  note: <Code>{c.id}</Code>,
                  action: (
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        onClose();
                        go("cases");
                      }}
                    >
                      Open
                    </Button>
                  ),
                }))}
              />
              {med ? (
                <span className="text-cap text-tk-ink-3">
                  {thisMonth.length
                    ? `Lost this month already: ${thisMonth.length} ${thisMonth.length === 1 ? "time" : "times"}, ${ugx(thisMonth.reduce((x, l) => x + l.value, 0))}.`
                    : "No loss of this item recorded this month."}
                </span>
              ) : null}
            </Side>
            <Side label="Then">
              <Stepper
                label="What happens to the loss"
                steps={[
                  { id: "o", label: "Taken off the books", state: "current" },
                  ...(cd
                    ? [
                        {
                          id: "w",
                          label: "Witness approves",
                          state: witness ? ("done" as const) : ("todo" as const),
                        },
                      ]
                    : []),
                  ...(investigate
                    ? [
                        { id: "c", label: `Case ${caseId} opened`, state: "todo" as const },
                        { id: "s", label: "In-charge signs off", state: "todo" as const },
                      ]
                    : [{ id: "r", label: "On the monthly losses report", state: "todo" as const }]),
                ]}
              />
            </Side>
          </>
        }
      >
        <div className="grid gap-4 @md:grid-cols-2">
          <PickField
            label="Medicine or supply"
            value={med}
            onChange={(v) => {
              setMed(v);
              setBatch("");
              setWitness(null);
            }}
            placeholder="Choose a medicine"
            options={MEDS.filter((m) => have(s, m.id, "store") > 0).map((m) => ({
              value: m.id,
              label: `${m.name} · ${n0(have(s, m.id, "store"))} in the store`,
            }))}
          />
          <PickField
            label="Batch"
            value={b?.id ?? ""}
            onChange={setBatch}
            placeholder={med ? "Choose" : "Choose the item first"}
            options={batches.map((x, i) => ({
              value: x.id,
              label: `${x.batch} · exp ${x.expires} · ${n0(x.units)}${i === 0 ? " · first to expire" : ""}`,
            }))}
          />
        </div>
        {b && !fefo ? (
          <span className="text-cap text-tk-ink-2">
            Not the first batch to expire. Fine if this is the batch that was lost; say so in the
            note.
          </span>
        ) : null}
        <Group label="Why">
          <RadioGroup
            label="Why"
            value={cause}
            onChange={setCause}
            options={(Object.keys(LOSS_CAUSE) as LossCause[]).map((k) => ({
              value: k,
              label: LOSS_CAUSE[k],
              note:
                k === "missing"
                  ? "Not on the shelf and no record of where it went. Opens a case."
                  : k === "expired"
                    ? "Past its date before it was used"
                    : undefined,
            }))}
          />
        </Group>
        {unexplained ? (
          <Group label="Missing">
            <Segments
              label="Missing"
              value={miss}
              onChange={setMiss}
              options={MISSING.map((x) => ({ value: x, label: x }))}
            />
          </Group>
        ) : null}
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many</span>
          <Input
            aria-label="How many"
            inputMode="numeric"
            unit={med ? `${unit(med)}s` : "units"}
            value={n}
            onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
            className={cx("w-40", NUM)}
          />
          <span className="text-cap text-tk-ink-3">
            {b
              ? count > b.units
                ? `Only ${qty(b.units, med)} in batch ${b.batch}`
                : `${qty(b.units, med)} in batch ${b.batch} · ${qty(onHand, med)} in the store`
              : "Choose the batch to see what is on hand"}
          </span>
        </div>
        <TextField
          label="What happened"
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="Where it was found, and anything that may explain it"
        />
        <div className="flex flex-col gap-2">
          <Checkbox
            label="Open an investigation"
            note="For a loss that may happen again"
            checked={investigate}
            disabledReason={
              mustCase
                ? unexplained
                  ? "Always opened when stock is missing"
                  : "Always opened for a controlled medicine"
                : undefined
            }
            onChange={(e) => setInv(e.target.checked)}
          />
          {investigate ? (
            <Checkbox
              label="Take the case myself"
              note="Otherwise it waits, not assigned, for the in-charge to give it out"
              checked={take}
              onChange={(e) => setTake(e.target.checked)}
            />
          ) : null}
        </div>
        {cd ? (
          <WitnessStep
            what={`Loss of ${med ? medName(med) : "the medicine"}${b ? ` · ${b.batch}` : ""}`}
            value={witness}
            onChange={setWitness}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

export { onWay, perDayAt };
