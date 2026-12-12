/**
 * Controls › Controlled drugs (real workspace: /pharmacy/controls/cd), after the reference prototype's register:
 * one register per medicine per place, built line by line, every line with two signatures. An overview strip, then
 * the registers (by place or by medicine, each opening its bound-book ledger with the running balance), every line
 * across the registers, the things to fix, balance checks, receipts into a register, returns and destruction, and
 * paper witnesses. Units only: the real register also carries the dose and what was discarded from an opened
 * ampoule, and flags a dose given sooner than the prescription allows; the preview leaves every dose, residue and
 * gap out and says where the signed rule lives instead.
 */
import type {
  CdCheck,
  CdDisposal,
  CdEntry,
  CdFlag,
  CdMove,
  CdReceipt,
  CdRegister,
  FlagKind,
  PharmState,
  PlaceId,
} from "./pharmacy-data";
import type { ReactNode } from "react";
import { Fragment, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  DownloadIcon,
  SearchXIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  FOCUS,
  ICON,
  Label,
  NUM,
  NumberInput,
  RadioGroup,
  RollNumber,
  SearchBox,
  Segments,
  Select,
  Shake,
  Stepper,
  SwapText,
  Tag,
} from "@/components/tether-kit";
import { Details, FormDialog, Inset, Panel, Person, PickField, Sub, TextField } from "./desk-frame";
import { CD_KIND, CD_NOW, CD_PRESCRIBERS, CD_WARD_STAFF, cdAt } from "./pharmacy-cd-seed";
import { med, medName, placeName, PTS, STAFF } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { Flag, FLAG_TEXT } from "./pharmacy-flags";
import { WitnessStep } from "./pharmacy-parts";
import { Change, DialogCols, Group, Related, Side } from "./pharmacy-stock";

/* ─── Words and small helpers ───────────────────────────────────────────────────────────────────────── */

type View = "register" | "entries" | "flags" | "checks" | "receipts" | "destroy" | "paper";
const NOW_AT = cdAt(CD_NOW);
const units = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;
const CD_PLACES: PlaceId[] = ["store", "disp", "wardA", "wardB"];
const CADENCE = (p: PlaceId) => (p === "store" ? "Weekly" : "Every day");
const FLAG_WORD: Record<FlagKind, string> = {
  disc: "Count not matching",
  wit: "No witness",
  due: "Check due",
  paper: "Paper witness",
};
const FLAG_ACT: Record<FlagKind, string> = {
  disc: "Resolve",
  wit: "Add the witness",
  due: "Check now",
  paper: "Check",
};
const FLAG_ORDER: FlagKind[] = ["disc", "wit", "due", "paper"];
const RECEIPT_KIND = { delivery: "Delivery", issue: "From the store", return: "Return" };
const IN_TYPES: CdMove[] = ["open", "receive"];
const isIn = (e: CdEntry) => e.qtyIn > 0 || IN_TYPES.includes(e.type ?? "receive");
const regTitle = (r: CdRegister) => `${medName(r.med)} · ${placeName(r.place)}`;
/** Book order: the line's minute when known, then its number. */
const tsOf = (e: CdEntry) => e.ts ?? e.no;

/** Everything signed in this session reads "now", but keeps the order it was signed in. */
const tick = (d: PharmState) => CD_NOW + d.seq / 1000;

/** Write one line at the end of a register, so the running balance is always the sum of the lines. */
function post(
  d: PharmState,
  medId: string,
  place: PlaceId,
  line: Omit<CdEntry, "no" | "balance" | "at" | "ts" | "kind"> & { type: CdMove },
) {
  let r = d.registers.find((x) => x.med === medId && x.place === place);
  if (!r) {
    d.seq += 1;
    r = { id: `reg${d.seq}`, med: medId, place, balance: 0, checked: null, entries: [] };
    d.registers.push(r);
  }
  const balance = r.balance + line.qtyIn - line.qtyOut;
  d.seq += 1;
  r.entries.push({
    ...line,
    no: r.entries.length + 1,
    at: NOW_AT,
    ts: tick(d),
    kind: CD_KIND[line.type],
    balance,
  });
  r.balance = balance;
  return r;
}

function openCase(d: PharmState, title: string, me: string, src: string) {
  d.seq += 1;
  d.cases.unshift({
    id: `CS-0${d.seq}`,
    title,
    sev: "high",
    src,
    found: `today ${NOW_AT.split(", ")[1]}`,
    by: me,
    owner: null,
    status: "new",
    due: "Due in 24 h",
    steps: [{ at: `today ${NOW_AT.split(", ")[1]}`, what: "Case opened", by: "MedSync" }],
  });
}

const Two = ({ a, b }: { a: ReactNode; b?: ReactNode }) => (
  <span className="flex min-w-0 flex-col">
    <span className="text-tk-ink font-medium">{a}</span>
    {b ? <span className="text-cap text-tk-ink-3">{b}</span> : null}
  </span>
);

/** A medicine in a CD row: the name and its form, no "Controlled" label (everything here is). */
const MedCell = ({ id }: { id: string }) => <Two a={medName(id)} b={med(id).form} />;

function Search({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <SearchBox
      label={label}
      placeholder={label}
      value={value}
      onChange={onChange}
      className="w-full max-w-56"
    />
  );
}

/** Quiet filter buttons with a count each; a filter with nothing in it is off. */
function Chips<V extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  items: readonly { value: V; label: string; n: number }[];
}) {
  return (
    <span role="group" aria-label={label} className="flex flex-wrap gap-1">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          aria-pressed={value === it.value}
          disabled={!it.n && value !== it.value}
          onClick={() => onChange(it.value)}
          className={cx(
            "text-ui rounded-ctl inline-flex min-h-8 items-center gap-1.5 px-2.5 whitespace-nowrap disabled:opacity-40",
            value === it.value
              ? "bg-tk-sunk text-tk-ink font-medium"
              : "text-tk-ink-2 hover:bg-tk-hover",
            FOCUS,
          )}
        >
          {it.label}
          <span className={cx("text-cap text-tk-ink-3", NUM)}>{it.n}</span>
        </button>
      ))}
    </span>
  );
}

/** Pick one place, or all of them. */
const PlacePick = ({
  value,
  onChange,
  places = CD_PLACES,
}: {
  value: PlaceId | "";
  onChange: (p: PlaceId | "") => void;
  places?: PlaceId[];
}) => (
  <Select
    aria-label="Place"
    value={value}
    onChange={(e) => onChange(e.target.value as PlaceId | "")}
    className="h-8 w-44"
  >
    <option value="">All places</option>
    {places.map((p) => (
      <option key={p} value={p}>
        {placeName(p)}
      </option>
    ))}
  </Select>
);
const has = (word: string, parts: (string | null | undefined)[]) =>
  !word || parts.filter(Boolean).join(" ").toLowerCase().includes(word);

const Toolbar = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">{children}</div>
);

/** Heads stay in view while the rows scroll under them; the rule under them is drawn, so it sticks too. */
const TH =
  "text-cap text-tk-ink-3 bg-tk-surface sticky top-0 z-[1] px-4 py-2 font-medium whitespace-nowrap shadow-[inset_0_-1px_0_var(--color-tk-line)]";
const TD = "text-ui text-tk-ink-2 px-4 py-2.5 align-top";
/** Every table scrolls in its own box, so a long book never pushes the page's tools out of reach. */
const SCROLL = "border-tk-line relative max-h-[36rem] overflow-auto overscroll-x-contain border-t";
const TDN = cx(TD, "text-right whitespace-nowrap", NUM);

interface Col<K extends string> {
  head: string;
  sort?: K;
  right?: boolean;
}
/** A table head whose sortable columns are buttons; the sorted one says its direction. */
function Head<K extends string>({
  cols,
  sort,
  dir,
  onSort,
}: {
  cols: readonly Col<K>[];
  sort: K;
  dir: 1 | -1;
  onSort: (k: K) => void;
}) {
  return (
    <thead>
      <tr>
        {cols.map((c, i) => (
          <th
            key={c.head || i}
            scope="col"
            aria-sort={
              c.sort && sort === c.sort ? (dir === 1 ? "ascending" : "descending") : undefined
            }
            className={cx(TH, c.right ? "text-right" : "text-left")}
          >
            {c.sort ? (
              <button
                type="button"
                onClick={() => onSort(c.sort!)}
                className={cx(
                  "group/sort hover:text-tk-ink rounded-mark inline-flex items-center gap-1",
                  c.right && "flex-row-reverse",
                  sort === c.sort && "text-tk-ink",
                  FOCUS,
                )}
              >
                {c.head}
                {sort === c.sort ? (
                  dir === 1 ? (
                    <ArrowUpIcon {...ICON} className="size-3" />
                  ) : (
                    <ArrowDownIcon {...ICON} className="size-3" />
                  )
                ) : (
                  <ArrowUpDownIcon
                    {...ICON}
                    className="size-3 opacity-0 transition-opacity duration-100 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60"
                  />
                )}
              </button>
            ) : (
              c.head || <span className="sr-only">Actions</span>
            )}
          </th>
        ))}
      </tr>
    </thead>
  );
}
function useSort<K extends string>(first: K, firstDir: 1 | -1 = 1) {
  const [sort, setSort] = useState<K>(first);
  const [dir, setDir] = useState<1 | -1>(firstDir);
  const onSort = (k: K) => {
    if (k === sort) setDir((x) => (x === 1 ? -1 : 1));
    else {
      setSort(k);
      setDir(1);
    }
  };
  return { sort, dir, onSort };
}
const Empty = ({
  cols,
  children,
  onClear,
}: {
  cols: number;
  children: ReactNode;
  onClear?: () => void;
}) => (
  <tr>
    <td colSpan={cols} className="text-ui text-tk-ink-3 px-4 py-8 text-center">
      <span className="flex flex-col items-center gap-2">
        <SearchXIcon {...ICON} className="size-5" />
        {children}
        {onClear ? (
          <Button size="s" tone="ghost" onClick={onClear}>
            Clear the search and filters
          </Button>
        ) : null}
      </span>
    </td>
  </tr>
);

/** Downloads what the table shows, as the rows are filtered and sorted, for a report or an inspector. */
export function Csv({
  name,
  head,
  rows,
}: {
  name: string;
  head: string[];
  rows: (string | number)[][];
}) {
  const { say } = usePharm();
  const cell = (v: string | number) => {
    const t = String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return (
    <Button
      size="s"
      tone="ghost"
      disabledReason={rows.length ? undefined : "Nothing to download"}
      icon={<DownloadIcon {...ICON} className="size-3.5" />}
      onClick={() => {
        const text = [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
        const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        say(`${rows.length} ${rows.length === 1 ? "row" : "rows"} downloaded as ${name}.csv.`);
      }}
    >
      Download CSV
    </Button>
  );
}

/** Who witnessed a line, said in words; a missing witness is a flag, never a blank. */
function WitnessCell({ e }: { e: CdEntry }) {
  if (e.type === "open") return <span className="text-tk-ink-3">Not needed</span>;
  if (!e.witness) return <Flag tone="caution">None</Flag>;
  const paper = e.witness.endsWith("(paper)");
  return (
    <span className="flex flex-col items-start gap-0.5">
      <Person name={e.witness.replace(" (paper)", "")} />
      {paper ? <Label>Paper</Label> : null}
      {e.tags?.includes("Witness added late") ? <Label>Added late</Label> : null}
    </span>
  );
}

/* ─── Derived views of the registers ────────────────────────────────────────────────────────────────── */

function useCd() {
  const { s } = usePharm();
  const flags = s.flags.filter((f) => !f.closed);
  const due = (p: PlaceId) => flags.some((f) => f.kind === "due" && f.place === p);
  const lastCheck = (p: PlaceId) =>
    [...s.checks].filter((c) => c.place === p).sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))[0];
  const held = (s.cdDisposals ?? []).filter((x) => x.state === "held");
  const heldAt = (medId: string, p: PlaceId) =>
    held.filter((x) => x.med === medId && x.place === p).reduce((n, x) => n + x.qty, 0);
  const flagsOf = (r: CdRegister) =>
    flags.filter((f) => f.register === r.id || (f.kind === "due" && f.place === r.place));
  const places = CD_PLACES.filter((p) => s.registers.some((r) => r.place === p));
  return { s, flags, due, lastCheck, held, heldAt, flagsOf, places };
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

type Ask =
  | { kind: "entry"; reg: string }
  | { kind: "check"; place: PlaceId; flag?: string }
  | { kind: "resolve"; flag: CdFlag }
  | { kind: "witness"; flag: CdFlag }
  | { kind: "paper"; flag: CdFlag }
  | { kind: "receive"; id: string }
  | { kind: "aside" }
  | { kind: "destroy"; id: string }
  | null;

export function CdPage() {
  const { view, setView } = usePharm();
  const cd = useCd();
  const { s, flags, held } = cd;
  const v = view("cd", "register") as View;
  const go = (x: View) => setView("cd", x);
  const [reg, setReg] = useState<string>(
    () => s.flags.find((f) => !f.closed && f.register)?.register ?? s.registers[0]!.id,
  );
  const [ask, setAsk] = useState<Ask>(null);
  const toFix = flags.filter((f) => f.kind === "disc" || f.kind === "wit");
  const dueN = flags.filter((f) => f.kind === "due").length;
  const paperN = flags.filter((f) => f.kind === "paper").length;
  const onWay = (s.cdReceipts ?? []).filter((r) => r.state === "on_the_way");
  const day = s.registers.reduce(
    (n, r) => n + r.entries.filter((e) => (e.ts ?? 0) > CD_NOW - 1440).length,
    0,
  );
  const meds = new Set(s.registers.map((r) => r.med)).size;
  const act = (f: CdFlag) =>
    f.kind === "disc"
      ? setAsk({ kind: "resolve", flag: f })
      : f.kind === "wit"
        ? setAsk({ kind: "witness", flag: f })
        : f.kind === "due"
          ? setAsk({ kind: "check", place: f.place ?? "store", flag: f.id })
          : setAsk({ kind: "paper", flag: f });

  /* One row of views, each carrying its figure: the figures were the tabs' counts said twice. */
  const tabs: {
    value: View;
    label: string;
    figure: number;
    note: string;
    flag?: { tone: "critical" | "caution"; word: string } | null;
  }[] = [
    {
      value: "register",
      label: "Registers",
      figure: s.registers.length,
      note: `${meds} medicines in ${cd.places.length} places`,
    },
    { value: "entries", label: "All lines", figure: day, note: "Lines in the last 24 h" },
    {
      value: "flags",
      label: "To fix",
      figure: toFix.length,
      note: toFix.length ? "Count or witness missing" : "Every line signed twice",
      flag: toFix.some((f) => f.kind === "disc")
        ? { tone: "critical", word: "Count off" }
        : toFix.length
          ? { tone: "caution", word: "Act today" }
          : null,
    },
    {
      value: "checks",
      label: "Balance checks",
      figure: dueN,
      note: dueN ? "Due now" : "None due",
      flag: dueN ? { tone: "caution", word: "Due" } : null,
    },
    {
      value: "receipts",
      label: "Receipts",
      figure: onWay.length,
      note: `${onWay.reduce((n, r) => n + r.qty, 0)} units on the way in`,
    },
    {
      value: "destroy",
      label: "Returns and destruction",
      figure: held.reduce((n, x) => n + x.qty, 0),
      note: `units held in ${held.length} ${held.length === 1 ? "lot" : "lots"}`,
    },
    {
      value: "paper",
      label: "Paper",
      figure: paperN,
      note: paperN ? "Witnessed on paper, to check" : "Nothing on paper",
    },
  ];

  return (
    <>
      <div
        role="group"
        aria-label="Controlled drugs views"
        className="border-tk-line grid grid-cols-2 gap-1 border-b pb-2 @3xl:grid-cols-4 @6xl:grid-cols-7"
      >
        {tabs.map((t) => {
          const on = v === t.value;
          return (
            <button
              key={t.value}
              type="button"
              aria-pressed={on}
              onClick={() => go(t.value)}
              className={cx(
                "rounded-ctl ease-tk flex min-w-0 flex-col gap-0.5 px-3 py-2 text-left transition-colors duration-150",
                on ? "bg-tk-surface ring-tk-line-strong shadow-xs ring-1" : "hover:bg-tk-hover",
                FOCUS,
              )}
            >
              <span className={cx("text-cap", on ? "text-tk-ink font-semibold" : "text-tk-ink-2")}>
                {t.label}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <span
                  className={cx(
                    "text-head font-semibold",
                    t.flag ? FLAG_TEXT[t.flag.tone] : "text-tk-ink",
                    NUM,
                  )}
                >
                  <RollNumber value={String(t.figure)} />
                </span>
                {t.flag ? <Flag tone={t.flag.tone}>{t.flag.word}</Flag> : null}
              </span>
              <span className="text-cap text-tk-ink-3 truncate">{t.note}</span>
            </button>
          );
        })}
      </div>

      {v === "register" ? (
        <>
          <RegistersTable
            sel={reg}
            onSel={setReg}
            ledger={(id) => (
              <Ledger
                reg={id}
                onEntry={() => setAsk({ kind: "entry", reg: id })}
                onCheck={(p) => setAsk({ kind: "check", place: p })}
                onFlag={act}
              />
            )}
          />
        </>
      ) : null}
      {v === "entries" ? (
        <AllLines
          onOpen={(id) => {
            setReg(id);
            go("register");
          }}
        />
      ) : null}
      {v === "flags" ? <FixTable onAct={act} /> : null}
      {v === "checks" ? <ChecksView onCheck={(p) => setAsk({ kind: "check", place: p })} /> : null}
      {v === "receipts" ? (
        <ReceiptsView onReceive={(id) => setAsk({ kind: "receive", id })} />
      ) : null}
      {v === "destroy" ? (
        <DestroyView
          onAside={() => setAsk({ kind: "aside" })}
          onDestroy={(id) => setAsk({ kind: "destroy", id })}
        />
      ) : null}
      {v === "paper" ? <PaperView onCheck={act} /> : null}

      {ask?.kind === "entry" ? <EntryDialog reg={ask.reg} onClose={() => setAsk(null)} /> : null}
      {ask?.kind === "check" ? (
        <BalanceCheckDialog place={ask.place} flag={ask.flag} onClose={() => setAsk(null)} />
      ) : null}
      {ask?.kind === "resolve" ? (
        <ResolveDialog flag={ask.flag} onClose={() => setAsk(null)} />
      ) : null}
      {ask?.kind === "witness" || ask?.kind === "paper" ? (
        <LateWitnessDialog
          flag={ask.flag}
          paper={ask.kind === "paper"}
          onClose={() => setAsk(null)}
        />
      ) : null}
      {ask?.kind === "receive" ? <ReceiveDialog id={ask.id} onClose={() => setAsk(null)} /> : null}
      {ask?.kind === "aside" ? (
        <SetAsideDialog
          onClose={() => setAsk(null)}
          onDestroy={(id) => setAsk({ kind: "destroy", id })}
        />
      ) : null}
      {ask?.kind === "destroy" ? (
        <DestroyDialog key={ask.id} id={ask.id} onClose={() => setAsk(null)} />
      ) : null}
    </>
  );
}

/* ─── Registers: one row per medicine per place, grouped by place or by medicine ─────────────────────── */

type RegSort = "med" | "place" | "bal" | "last" | "checked";
type RegFilter = "all" | "fix" | "due" | "held";

function RegistersTable({
  sel,
  onSel,
  ledger,
}: {
  sel: string;
  onSel: (id: string) => void;
  /** The register's book, opened in place under its row. */
  ledger: (id: string) => ReactNode;
}) {
  const cd = useCd();
  const { s } = cd;
  const [by, setBy] = useState<"place" | "med">("place");
  const [q, setQ] = useState("");
  const [f, setF] = useState<RegFilter>("all");
  const { sort, dir, onSort } = useSort<RegSort>("place");
  const all = s.registers.map((r) => {
    const last = [...r.entries].sort((a, b) => tsOf(b) - tsOf(a))[0];
    const ck = cd.lastCheck(r.place);
    return {
      r,
      last,
      ck,
      due: cd.due(r.place),
      fix: cd.flagsOf(r).filter((x) => x.kind !== "due").length,
      off: cd.flagsOf(r).some((x) => x.kind === "disc"),
      held: cd.heldAt(r.med, r.place),
    };
  });
  const test: Record<RegFilter, (x: (typeof all)[number]) => boolean> = {
    all: () => true,
    fix: (x) => x.fix > 0,
    due: (x) => x.due,
    held: (x) => x.held > 0,
  };
  const word = q.trim().toLowerCase();
  const rows = all
    .filter(test[f])
    .filter((x) => !word || regTitle(x.r).toLowerCase().includes(word))
    .sort((a, b) => {
      const k =
        sort === "med"
          ? medName(a.r.med).localeCompare(medName(b.r.med))
          : sort === "place"
            ? CD_PLACES.indexOf(a.r.place) - CD_PLACES.indexOf(b.r.place)
            : sort === "bal"
              ? a.r.balance - b.r.balance
              : sort === "last"
                ? (a.last ? tsOf(a.last) : 0) - (b.last ? tsOf(b.last) : 0)
                : (a.ck?.ts ?? 0) - (b.ck?.ts ?? 0);
      return k * dir;
    });
  const groups =
    by === "place"
      ? CD_PLACES.map((p) => ({
          key: p,
          title: placeName(p),
          rows: rows.filter((x) => x.r.place === p),
        }))
      : [...new Set(s.registers.map((r) => r.med))].map((m) => ({
          key: m,
          title: medName(m),
          rows: rows.filter((x) => x.r.med === m),
        }));
  const cols: Col<RegSort>[] = [
    { head: by === "place" ? "Medicine" : "Place", sort: by === "place" ? "med" : "place" },
    { head: by === "place" ? "Place" : "Medicine", sort: by === "place" ? "place" : "med" },
    { head: "Balance", sort: "bal", right: true },
    { head: "Held apart", right: true },
    { head: "Last line", sort: "last" },
    { head: "Last balance check", sort: "checked" },
    { head: "To fix" },
  ];
  const clear = () => {
    setQ("");
    setF("all");
  };
  return (
    <Panel
      title="Registers"
      count={rows.length}
      actions={
        <span role="group" aria-label="Group the registers" className="flex flex-wrap gap-1">
          {(
            [
              ["place", "By place"],
              ["med", "By medicine"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              aria-pressed={by === k}
              onClick={() => setBy(k)}
              className={cx(
                "text-ui rounded-ctl inline-flex min-h-7 items-center px-2.5 whitespace-nowrap",
                by === k ? "bg-tk-sunk text-tk-ink font-medium" : "text-tk-ink-2 hover:bg-tk-hover",
                FOCUS,
              )}
            >
              {l}
            </button>
          ))}
        </span>
      }
    >
      <Toolbar>
        <Search label="Find a register" value={q} onChange={setQ} />

        <Chips
          label="Show"
          value={f}
          onChange={setF}
          items={[
            { value: "all", label: "All", n: all.length },
            { value: "fix", label: "With something to fix", n: all.filter(test.fix).length },
            { value: "due", label: "Check due", n: all.filter(test.due).length },
            {
              value: "held",
              label: "Holding stock for destruction",
              n: all.filter(test.held).length,
            },
          ]}
        />
        <span className="ml-auto flex">
          <Csv
            name="cd-registers"
            head={[
              "Medicine",
              "Place",
              "Balance",
              "Held apart",
              "Last line",
              "Last balance check",
              "To fix",
            ]}
            rows={rows.map((x) => [
              medName(x.r.med),
              placeName(x.r.place),
              x.r.balance,
              x.held,
              x.last?.at ?? "",
              x.ck?.at ?? "Never",
              x.fix,
            ])}
          />
        </span>
      </Toolbar>
      <div className="border-tk-line relative overflow-x-auto border-t">
        <table className="w-full border-collapse">
          <caption className="sr-only">Controlled-drug registers</caption>
          <Head cols={cols} sort={sort} dir={dir} onSort={onSort} />
          <tbody>
            {groups
              .filter((g) => g.rows.length)
              .map((g) => (
                <Fragment key={g.key}>
                  <tr className="border-tk-line bg-tk-sunk border-b">
                    <th
                      scope="colgroup"
                      colSpan={cols.length}
                      className="text-cap text-tk-ink-2 px-4 py-1.5 text-left font-medium"
                    >
                      {g.title}
                      <span className={cx("text-tk-ink-3 ml-2", NUM)}>
                        {g.rows.length} {g.rows.length === 1 ? "register" : "registers"}
                      </span>
                    </th>
                  </tr>
                  {g.rows.map((x) => {
                    const on = sel === x.r.id;
                    const toggle = () => onSel(on ? "" : x.r.id);
                    return (
                      <Fragment key={x.r.id}>
                        <tr
                          onClick={toggle}
                          className={cx(
                            "border-tk-line cursor-pointer border-b",
                            on ? "bg-tk-sunk" : "hover:bg-tk-hover",
                          )}
                        >
                          <td className={TD}>
                            <button
                              type="button"
                              aria-expanded={on}
                              aria-label={`${regTitle(x.r)}: ${on ? "close" : "open"} the register`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggle();
                              }}
                              className={cx(
                                "rounded-mark flex items-start gap-1.5 text-left",
                                FOCUS,
                              )}
                            >
                              <ChevronRightIcon
                                {...ICON}
                                className={cx(
                                  "text-tk-ink-3 ease-tk mt-0.5 size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                                  on && "rotate-90",
                                )}
                              />
                              {by === "place" ? (
                                <MedCell id={x.r.med} />
                              ) : (
                                <Two a={placeName(x.r.place)} />
                              )}
                            </button>
                          </td>
                          <td className={TD}>
                            {by === "place" ? placeName(x.r.place) : medName(x.r.med)}
                          </td>
                          <td className={cx(TDN, "text-tk-ink font-semibold")}>{x.r.balance}</td>
                          <td className={TDN}>
                            {x.held ? x.held : <span className="text-tk-ink-4">0</span>}
                          </td>
                          <td className={cx(TD, "whitespace-nowrap")}>
                            {x.last ? <Two a={x.last.at} b={x.last.kind} /> : "No line yet"}
                          </td>
                          <td className={cx(TD, "whitespace-nowrap")}>
                            <span className="flex flex-col items-start gap-1">
                              <span className={NUM}>{x.ck ? x.ck.at : "Never checked"}</span>
                              {x.due ? <Flag tone="caution">Due</Flag> : null}
                            </span>
                          </td>
                          <td className={cx(TD, "whitespace-nowrap")}>
                            {x.fix ? (
                              <Flag tone={x.off ? "critical" : "caution"}>
                                {x.off ? `Count off · ${x.fix} to fix` : `${x.fix} to fix`}
                              </Flag>
                            ) : (
                              <span className="text-tk-ink-3">None</span>
                            )}
                          </td>
                        </tr>
                        {on ? (
                          <tr className="border-tk-line bg-tk-sunk border-b">
                            <td colSpan={cols.length} className="p-0">
                              {/* Takes no width of its own, so the book scrolls inside the row, not the table. */}
                              <div className="animate-tk-swap w-0 min-w-full p-3">
                                <div className="border-tk-line bg-tk-surface rounded-card border">
                                  {ledger(x.r.id)}
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </Fragment>
              ))}
            {rows.length === 0 ? (
              <Empty cols={cols.length} onClear={clear}>
                No register matches.
              </Empty>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* ─── One register, as the bound book reads ─────────────────────────────────────────────────────────── */

type LedgerRow =
  | { t: "line"; key: string; ts: number; e: CdEntry; fl: CdFlag[] }
  | { t: "check"; key: string; ts: number; c: CdCheck; l: { expected: number; counted: number } };
type LedgerFilter = "all" | "in" | "out" | "checks" | "fix";

function Ledger({
  reg,
  onEntry,
  onCheck,
  onFlag,
}: {
  reg: string;
  onEntry: () => void;
  onCheck: (p: PlaceId) => void;
  onFlag: (f: CdFlag) => void;
}) {
  const cd = useCd();
  const { say } = usePharm();
  const { s } = cd;
  const r = s.registers.find((x) => x.id === reg) ?? s.registers[0]!;
  const [f, setF] = useState<LedgerFilter>("all");
  const [q, setQ] = useState("");
  const [newest, setNewest] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const flags = cd.flagsOf(r).filter((x) => x.kind !== "due");
  const lineRows: LedgerRow[] = r.entries.map((e) => ({
    t: "line",
    key: `e${e.no}`,
    ts: tsOf(e),
    e,
    fl: flags.filter((x) => x.entryNo === e.no),
  }));
  const checkRows: LedgerRow[] = s.checks
    .filter((c) => c.place === r.place && c.lines?.some((l) => l.med === r.med))
    .map((c) => ({
      t: "check",
      key: `c${c.id}`,
      ts: (c.ts ?? 0) + 0.0001,
      c,
      l: c.lines!.find((l) => l.med === r.med)!,
    }));
  const all = [...lineRows, ...checkRows].sort((a, b) => a.ts - b.ts);
  const test: Record<LedgerFilter, (x: LedgerRow) => boolean> = {
    all: () => true,
    in: (x) => x.t === "line" && isIn(x.e),
    out: (x) => x.t === "line" && !isIn(x.e),
    checks: (x) => x.t === "check",
    fix: (x) =>
      x.t === "line"
        ? x.fl.length > 0 || !x.e.witness
        : x.l.counted !== x.l.expected && x.c.result === "open",
  };
  const word = q.trim().toLowerCase();
  const rows = all
    .filter(test[f])
    .filter(
      (x) =>
        !word ||
        (x.t === "line"
          ? [x.e.what, x.e.by, x.e.witness ?? "", x.e.ref ?? "", x.e.prescriber ?? "", x.e.kind]
          : [x.c.by, x.c.witness, "balance check"]
        )
          .join(" ")
          .toLowerCase()
          .includes(word),
    );
  if (newest) rows.reverse();
  const held = cd.heldAt(r.med, r.place);
  const ck = cd.lastCheck(r.place);
  const cols = [
    "No.",
    "Date",
    "Patient, or from / to",
    "Prescriber or reference",
    "In",
    "Out",
    "Balance",
    "Signed",
    "Witness",
  ];
  return (
    <Panel
      title={regTitle(r)}
      aside={
        <span className={NUM}>
          {/* Keyed by register: opening another one is a new figure, not a change to roll. */}
          Balance <RollNumber key={r.id} value={units(r.balance)} />
          {held ? ` · ${held} held for destruction` : ""} ·{" "}
          {ck ? `Checked ${ck.at}` : "Never checked"}
          {flags.length ? ` · ${flags.length} to fix` : ""}
        </span>
      }
      actions={
        <>
          <Button size="s" tone="primary" onClick={onEntry}>
            Record a line
          </Button>
          <Button size="s" onClick={() => onCheck(r.place)}>
            Balance check
          </Button>
          <Button
            size="s"
            tone="ghost"
            onClick={() => say(`Register page for ${regTitle(r)}: nothing prints in this preview.`)}
          >
            Print
          </Button>
        </>
      }
    >
      {flags.length ? (
        <ul
          aria-label="To fix in this register"
          className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-b p-0"
        >
          {flags.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              {x.kind === "paper" ? (
                <Tag>{FLAG_WORD[x.kind]}</Tag>
              ) : (
                <Flag tone={x.kind === "disc" ? "critical" : "caution"}>{FLAG_WORD[x.kind]}</Flag>
              )}
              <span className="text-ui text-tk-ink min-w-0 flex-1 basis-56">{x.title}</span>
              <Button size="s" onClick={() => onFlag(x)}>
                {FLAG_ACT[x.kind]}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <Toolbar>
        <Search label="Find a line" value={q} onChange={setQ} />
        <Chips
          label="Lines"
          value={f}
          onChange={setF}
          items={(
            [
              ["all", "All"],
              ["in", "In"],
              ["out", "Out"],
              ["checks", "Balance checks"],
              ["fix", "To fix"],
            ] as const
          ).map(([value, label]) => ({ value, label, n: all.filter(test[value]).length }))}
        />
        <span className="ml-auto flex gap-1">
          <Button size="s" tone="ghost" onClick={() => setNewest((x) => !x)}>
            <SwapText>{newest ? "Newest first" : "Book order"}</SwapText>
          </Button>
          <Csv
            name={`cd-register-${medName(r.med)}-${placeName(r.place)}`
              .toLowerCase()
              .replace(/\s+/g, "-")}
            head={[
              "No.",
              "Date",
              "Line",
              "Kind",
              "Prescriber or reference",
              "In",
              "Out",
              "Balance",
              "Signed",
              "Witness",
            ]}
            rows={rows.map((x) =>
              x.t === "line"
                ? [
                    x.e.no,
                    x.e.at,
                    x.e.what,
                    x.e.kind,
                    x.e.prescriber ?? x.e.ref ?? "",
                    x.e.qtyIn || "",
                    x.e.qtyOut || "",
                    x.e.balance,
                    x.e.by,
                    x.e.type === "open" ? "Not needed" : (x.e.witness ?? "None"),
                  ]
                : [
                    "",
                    x.c.at,
                    `Balance check: counted ${x.l.counted}, register ${x.l.expected}`,
                    "Balance check",
                    "",
                    "",
                    "",
                    "",
                    x.c.by,
                    x.c.witness,
                  ],
            )}
          />
        </span>
      </Toolbar>
      <div className={SCROLL}>
        <table className="w-full border-collapse">
          <caption className="sr-only">{`Register: ${regTitle(r)}`}</caption>
          <thead>
            <tr>
              {cols.map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={cx(TH, i === 0 || (i >= 4 && i <= 6) ? "text-right" : "text-left")}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((x) =>
              x.t === "check" ? (
                <tr key={x.key} className="border-tk-line bg-tk-sunk border-b">
                  <td className={TDN} />
                  <td className={cx(TD, "whitespace-nowrap", NUM)}>{x.c.at}</td>
                  <td className={TD} colSpan={5}>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-tk-ink font-medium">Balance check</span>
                      <span className={NUM}>
                        counted {x.l.counted} · register {x.l.expected}
                      </span>
                      {x.l.counted === x.l.expected ? (
                        <Flag tone="ok">Matches</Flag>
                      ) : x.c.result === "resolved" ? (
                        <Tag state="done">Resolved</Tag>
                      ) : (
                        <Flag tone="critical">
                          {x.l.counted - x.l.expected > 0 ? "+" : ""}
                          {x.l.counted - x.l.expected} · open
                        </Flag>
                      )}
                    </span>
                    {x.c.resolved ? (
                      <span className="text-cap text-tk-ink-3 block">{x.c.resolved}</span>
                    ) : null}
                  </td>
                  <td className={TD}>
                    <Person name={x.c.by} />
                  </td>
                  <td className={TD}>
                    <Person name={x.c.witness} />
                  </td>
                </tr>
              ) : (
                <Fragment key={x.key}>
                  <tr
                    className={cx(
                      "border-tk-line border-b",
                      open === x.key ? "bg-tk-sunk" : "hover:bg-tk-hover",
                    )}
                  >
                    <td className={cx(TDN, "text-tk-ink-3")}>{x.e.no}</td>
                    <td className={cx(TD, "whitespace-nowrap", NUM)}>{x.e.at}</td>
                    <td className={TD}>
                      <button
                        type="button"
                        aria-expanded={open === x.key}
                        onClick={() => setOpen(open === x.key ? null : x.key)}
                        className={cx("rounded-mark flex items-start gap-1.5 text-left", FOCUS)}
                      >
                        <span aria-hidden className="text-tk-ink-3 text-cap w-3 pt-0.5">
                          {open === x.key ? "▾" : "▸"}
                        </span>
                        <span className="flex flex-col">
                          <span className="text-tk-ink font-medium">{x.e.what}</span>
                          <span className="text-cap text-tk-ink-3">{x.e.kind}</span>
                        </span>
                      </button>
                      {x.e.tags?.filter((t) => t !== "Witness added late" && t !== "Paper witness")
                        .length ? (
                        <span className="flex flex-wrap gap-1 pt-1 pl-4.5">
                          {x.e.tags
                            .filter((t) => t !== "Witness added late" && t !== "Paper witness")
                            .map((t) => (
                              <Tag key={t}>{t}</Tag>
                            ))}
                        </span>
                      ) : null}
                    </td>
                    <td className={TD}>
                      {x.e.prescriber ? (
                        <Person name={x.e.prescriber} />
                      ) : x.e.ref ? (
                        <Code>{x.e.ref}</Code>
                      ) : (
                        <span className="text-tk-ink-4">None</span>
                      )}
                    </td>
                    <td className={TDN}>{x.e.qtyIn || ""}</td>
                    <td className={TDN}>{x.e.qtyOut || ""}</td>
                    <td className={cx(TDN, "text-tk-ink font-semibold")}>{x.e.balance}</td>
                    <td className={TD}>
                      <Person name={x.e.by} />
                    </td>
                    <td className={TD}>
                      <WitnessCell e={x.e} />
                    </td>
                  </tr>
                  {open === x.key ? (
                    <tr className="border-tk-line bg-tk-sunk border-b">
                      <td />
                      <td colSpan={cols.length - 1} className="px-3 pb-3">
                        <div className="max-w-xl">
                          <Details
                            label={`Line ${x.e.no}`}
                            items={[
                              { icon: null, label: "What", value: `${x.e.kind}: ${x.e.what}` },
                              {
                                icon: null,
                                label: "Units",
                                value: x.e.qtyIn ? `${x.e.qtyIn} in` : `${x.e.qtyOut} out`,
                              },
                              {
                                icon: null,
                                label: "Reference",
                                value: x.e.ref ? <Code>{x.e.ref}</Code> : "None",
                                none: !x.e.ref,
                              },
                              {
                                icon: null,
                                label: "Batch",
                                value: x.e.batch ? <Code>{x.e.batch}</Code> : "Not recorded",
                                none: !x.e.batch,
                              },
                              {
                                icon: null,
                                label: "Prescriber",
                                value: x.e.prescriber ?? "Not a patient line",
                                none: !x.e.prescriber,
                              },
                              {
                                icon: null,
                                label: "Dose",
                                value:
                                  x.e.type === "give" || x.e.type === "handout"
                                    ? "On the patient's chart; not shown in the preview"
                                    : "Not a patient line",
                                none: true,
                              },
                              {
                                icon: null,
                                label: "Typed",
                                value: x.e.entered ?? `At the time, by ${x.e.by}`,
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ),
            )}
            {rows.length === 0 ? (
              <Empty
                cols={cols.length}
                onClear={() => {
                  setQ("");
                  setF("all");
                }}
              >
                No line matches.
              </Empty>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* ─── All lines, across every register ──────────────────────────────────────────────────────────────── */

type LineSort = "when" | "med" | "place";
type Span = "day" | "week" | "month" | "all";
const SPAN_MIN: Record<Span, number> = { day: 1440, week: 7 * 1440, month: 30 * 1440, all: 0 };
const SPAN_WORD: Record<Span, string> = {
  day: "Last 24 h",
  week: "7 days",
  month: "30 days",
  all: "Whole book",
};
type WitFilter = "all" | "none" | "paper" | "late";

const WIT_WORD: Record<WitFilter, string> = {
  all: "Any witness",
  none: "No witness",
  paper: "On paper",
  late: "Added late",
};
const LINE_TYPES: CdMove[] = ["receive", "issue", "give", "handout", "return", "destroy", "adjust"];
const dayOf = (at: string) => at.split(", ")[0]!;
const TODAY = dayOf(cdAt(CD_NOW));
const YESTERDAY = dayOf(cdAt(CD_NOW - 1440));
const dayWord = (d: string) =>
  d === TODAY ? `Today · ${d}` : d === YESTERDAY ? `Yesterday · ${d}` : d;

type LineRow = { r: CdRegister; e: CdEntry; key: string };

/**
 * Every register's lines in one list, for a look across the cupboard: by day when read by time, each line opening
 * to its details. The filters sit in one row; what is filtered is said in words under them and clears in one press.
 */
function AllLines({ onOpen }: { onOpen: (reg: string) => void }) {
  const { s } = useCd();
  const [q, setQ] = useState("");
  const [type, setType] = useState<CdMove | "all">("all");
  const [place, setPlace] = useState<PlaceId | "">("");
  const [wit, setWit] = useState<WitFilter>("all");
  const [span, setSpan] = useState<Span>("all");
  const [open, setOpen] = useState<string | null>(null);
  const { sort, dir, onSort } = useSort<LineSort>("when", -1);
  const witTest: Record<WitFilter, (e: CdEntry) => boolean> = {
    all: () => true,
    none: (e) => !e.witness && e.type !== "open",
    paper: (e) => !!e.witness?.endsWith("(paper)"),
    late: (e) => !!e.entered || !!e.tags?.includes("Witness added late"),
  };
  const everything: LineRow[] = s.registers.flatMap((r) =>
    r.entries.map((e) => ({ r, e, key: `${r.id}-${e.no}` })),
  );
  const word = q.trim().toLowerCase();
  const pass = (x: LineRow, skip?: "type" | "wit" | "span" | "place") =>
    (skip === "span" || span === "all" || (x.e.ts ?? 0) > CD_NOW - SPAN_MIN[span]) &&
    (skip === "place" || !place || x.r.place === place) &&
    (skip === "wit" || witTest[wit](x.e)) &&
    (skip === "type" || type === "all" || x.e.type === type) &&
    has(word, [
      x.e.what,
      x.e.by,
      x.e.witness,
      x.e.ref,
      x.e.batch,
      x.e.prescriber,
      medName(x.r.med),
    ]);
  const rows = everything
    .filter((x) => pass(x))
    .sort((a, b) => {
      const k =
        sort === "med"
          ? medName(a.r.med).localeCompare(medName(b.r.med)) ||
            CD_PLACES.indexOf(a.r.place) - CD_PLACES.indexOf(b.r.place)
          : sort === "place"
            ? CD_PLACES.indexOf(a.r.place) - CD_PLACES.indexOf(b.r.place)
            : tsOf(a.e) - tsOf(b.e);
      return (k || tsOf(a.e) - tsOf(b.e)) * dir;
    });
  const byDay = sort === "when";
  const days = byDay
    ? rows.reduce<{ day: string; rows: LineRow[] }[]>((acc, x) => {
        const d = dayOf(x.e.at);
        const last = acc[acc.length - 1];
        if (last && last.day === d) last.rows.push(x);
        else acc.push({ day: d, rows: [x] });
        return acc;
      }, [])
    : [{ day: "", rows }];
  const cols: Col<LineSort>[] = [
    { head: byDay ? "Time" : "When", sort: "when" },
    { head: "Register", sort: "med" },
    { head: "Line" },
    { head: "In", right: true },
    { head: "Out", right: true },
    { head: "Balance", right: true },
    { head: "Signed" },
    { head: "Witness" },
  ];
  /* What is filtered, in words, each one removable on its own. */
  const active: { label: string; off: () => void }[] = [
    ...(word ? [{ label: `“${q.trim()}”`, off: () => setQ("") }] : []),
    ...(place ? [{ label: placeName(place), off: () => setPlace("") }] : []),
    ...(type !== "all" ? [{ label: CD_KIND[type], off: () => setType("all") }] : []),
    ...(wit !== "all" ? [{ label: WIT_WORD[wit], off: () => setWit("all") }] : []),
    ...(span !== "all" ? [{ label: SPAN_WORD[span], off: () => setSpan("all") }] : []),
  ];
  const clear = () => {
    setQ("");
    setPlace("");
    setWit("all");
    setType("all");
    setSpan("all");
  };
  const sum = (list: LineRow[], k: "qtyIn" | "qtyOut") => list.reduce((n, x) => n + x.e[k], 0);
  return (
    <Panel title="All lines" count={rows.length}>
      <Toolbar>
        <Search label="Find a name, batch or reference" value={q} onChange={setQ} />
        <PlacePick value={place} onChange={setPlace} />
        <Select
          aria-label="Kind of line"
          value={type}
          onChange={(e) => setType(e.target.value as CdMove | "all")}
          className="h-8 w-48"
        >
          <option value="all">Any kind of line</option>
          {LINE_TYPES.map((t) => (
            <option key={t} value={t}>
              {`${CD_KIND[t]} (${everything.filter((x) => x.e.type === t && pass(x, "type")).length})`}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Witness"
          value={wit}
          onChange={(e) => setWit(e.target.value as WitFilter)}
          className="h-8 w-40"
        >
          {(["all", "none", "paper", "late"] as const).map((w) => (
            <option key={w} value={w}>
              {w === "all"
                ? WIT_WORD[w]
                : `${WIT_WORD[w]} (${everything.filter((x) => witTest[w](x.e) && pass(x, "wit")).length})`}
            </option>
          ))}
        </Select>
      </Toolbar>
      <div className="border-tk-line flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 border-t px-4 py-1.5">
        <span className={cx("text-cap text-tk-ink-2", NUM)}>
          {active.length
            ? `${rows.length} of ${everything.length} lines`
            : `All ${everything.length} lines`}
        </span>
        {active.map((f) => (
          <button
            key={f.label}
            type="button"
            onClick={f.off}
            aria-label={`Remove the filter: ${f.label}`}
            className={cx(
              "text-cap bg-tk-sunk text-tk-ink hover:bg-tk-hover rounded-mark inline-flex items-center gap-1 px-1.5 py-0.5",
              FOCUS,
            )}
          >
            {f.label}
            <span aria-hidden className="text-tk-ink-3">
              ×
            </span>
          </button>
        ))}
        {active.length > 1 ? (
          <Button size="s" tone="ghost" onClick={clear}>
            Clear all
          </Button>
        ) : null}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <span className="flex">
            <Chips
              label="When"
              value={span}
              onChange={setSpan}
              items={(["day", "week", "month", "all"] as const).map((k) => ({
                value: k,
                label: SPAN_WORD[k],
                n: everything.filter(
                  (x) => (k === "all" || (x.e.ts ?? 0) > CD_NOW - SPAN_MIN[k]) && pass(x, "span"),
                ).length,
              }))}
            />
          </span>
          <Csv
            name="cd-all-lines"
            head={[
              "When",
              "Medicine",
              "Place",
              "Line",
              "Kind",
              "Reference",
              "Batch",
              "In",
              "Out",
              "Balance",
              "Signed",
              "Witness",
            ]}
            rows={rows.map(({ r, e }) => [
              e.at,
              medName(r.med),
              placeName(r.place),
              e.what,
              e.kind,
              e.ref ?? "",
              e.batch ?? "",
              e.qtyIn || "",
              e.qtyOut || "",
              e.balance,
              e.by,
              e.type === "open" ? "Not needed" : (e.witness ?? "None"),
            ])}
          />
        </span>
      </div>
      <div className={SCROLL}>
        <table className="w-full border-collapse">
          <caption className="sr-only">All controlled-drug lines</caption>
          <Head cols={cols} sort={sort} dir={dir} onSort={onSort} />
          <tbody>
            {days.map((d) => (
              <Fragment key={d.day || "all"}>
                {byDay ? (
                  <tr className="bg-tk-sunk">
                    <th
                      scope="colgroup"
                      colSpan={cols.length}
                      className="text-cap text-tk-ink-2 px-4 py-1.5 text-left font-medium"
                    >
                      <span className="flex flex-wrap items-baseline gap-x-3">
                        <span className="text-tk-ink">{dayWord(d.day)}</span>
                        <span className={cx("text-tk-ink-3 font-normal", NUM)}>
                          {d.rows.length} {d.rows.length === 1 ? "line" : "lines"} ·{" "}
                          {sum(d.rows, "qtyIn")} in · {sum(d.rows, "qtyOut")} out
                        </span>
                      </span>
                    </th>
                  </tr>
                ) : null}
                {d.rows.map((x) => {
                  const { r, e } = x;
                  const on = open === x.key;
                  const toggle = () => setOpen(on ? null : x.key);
                  const tags = (e.tags ?? []).filter(
                    (t) => t !== "Witness added late" && t !== "Paper witness",
                  );
                  return (
                    <Fragment key={x.key}>
                      <tr
                        onClick={toggle}
                        className={cx(
                          "border-tk-line cursor-pointer border-b",
                          on ? "bg-tk-sunk" : "hover:bg-tk-hover",
                        )}
                      >
                        <td className={cx(TD, "whitespace-nowrap", NUM)}>
                          <button
                            type="button"
                            aria-expanded={on}
                            aria-label={`${e.at}, ${medName(r.med)} at ${placeName(r.place)}: ${on ? "hide" : "show"} details`}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              toggle();
                            }}
                            className={cx("rounded-mark flex items-start gap-1.5 text-left", FOCUS)}
                          >
                            <ChevronRightIcon
                              {...ICON}
                              className={cx(
                                "text-tk-ink-3 ease-tk mt-0.5 size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                                on && "rotate-90",
                              )}
                            />
                            {byDay ? e.at.split(", ")[1] : e.at}
                          </button>
                        </td>
                        <td className={cx(TD, "whitespace-nowrap")}>
                          <Two a={medName(r.med)} b={placeName(r.place)} />
                        </td>
                        <td className={cx(TD, "min-w-56")}>
                          <span className="flex flex-col gap-0.5">
                            <span className="text-tk-ink font-medium">{e.what}</span>
                            <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-1">
                              {e.kind}
                              {e.ref ? (
                                <>
                                  {" · "}
                                  <Code>{e.ref}</Code>
                                </>
                              ) : null}
                              {tags.map((t) => (
                                <Tag key={t}>{t}</Tag>
                              ))}
                            </span>
                          </span>
                        </td>
                        <td className={TDN}>{e.qtyIn || ""}</td>
                        <td className={TDN}>{e.qtyOut || ""}</td>
                        <td className={cx(TDN, "text-tk-ink font-semibold")}>{e.balance}</td>
                        <td className={TD}>
                          <Person name={e.by} />
                        </td>
                        <td className={TD}>
                          <WitnessCell e={e} />
                        </td>
                      </tr>
                      {on ? (
                        <tr className="border-tk-line bg-tk-sunk border-b">
                          <td />
                          <td colSpan={cols.length - 1} className="px-3 pb-3">
                            <div className="animate-tk-swap flex max-w-xl flex-col items-start gap-3 pt-1">
                              <div className="w-full">
                                <Details
                                  label={`Line ${e.no} of ${regTitle(r)}`}
                                  items={[
                                    {
                                      icon: null,
                                      label: "Register",
                                      value: `${regTitle(r)}, line ${e.no}`,
                                    },
                                    {
                                      icon: null,
                                      label: "Units",
                                      value: e.qtyIn ? `${e.qtyIn} in` : `${e.qtyOut} out`,
                                    },
                                    {
                                      icon: null,
                                      label: "Batch",
                                      value: e.batch ? <Code>{e.batch}</Code> : "Not recorded",
                                      none: !e.batch,
                                    },
                                    {
                                      icon: null,
                                      label: "Prescriber",
                                      value: e.prescriber ?? "Not a patient line",
                                      none: !e.prescriber,
                                    },
                                    {
                                      icon: null,
                                      label: "Typed",
                                      value: e.entered ?? `At the time, by ${e.by}`,
                                    },
                                  ]}
                                />
                              </div>
                              <Button
                                size="s"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  onOpen(r.id);
                                }}
                              >
                                Open the register
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </Fragment>
            ))}
            {rows.length === 0 ? (
              <Empty cols={cols.length} onClear={clear}>
                No line matches.
              </Empty>
            ) : null}
          </tbody>
          {rows.length ? (
            <tfoot>
              <tr className="bg-tk-sunk">
                <th
                  scope="row"
                  colSpan={3}
                  className={cx(TD, "text-cap text-tk-ink-2 text-left font-medium")}
                >
                  {rows.length} {rows.length === 1 ? "line" : "lines"} shown
                </th>
                <td className={cx(TDN, "text-tk-ink font-semibold")}>{sum(rows, "qtyIn") || ""}</td>
                <td className={cx(TDN, "text-tk-ink font-semibold")}>
                  {sum(rows, "qtyOut") || ""}
                </td>
                <td colSpan={3} className={cx(TD, "text-cap text-tk-ink-3")}>
                  Units in and out across the lines shown; each register keeps its own balance.
                </td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </Panel>
  );
}

/* ─── To fix ────────────────────────────────────────────────────────────────────────────────────────── */

type FixSort = "kind" | "place" | "since";

function FixTable({ onAct }: { onAct: (f: CdFlag) => void }) {
  const { s } = usePharm();
  const [k, setK] = useState<FlagKind | "all">("all");
  const [closed, setClosed] = useState(false);
  const [q, setQ] = useState("");
  const [place, setPlace] = useState<PlaceId | "">("");
  const { sort, dir, onSort } = useSort<FixSort>("kind");
  const word = q.trim().toLowerCase();
  const pool = s.flags
    .filter((f) => (closed ? !!f.closed : !f.closed))
    .filter((f) => !place || f.place === place)
    .filter((f) => has(word, [f.title, f.meta, f.closed, FLAG_WORD[f.kind]]));
  const rows = pool
    .filter((f) => k === "all" || f.kind === k)
    .sort((a, b) => {
      const n =
        sort === "kind"
          ? FLAG_ORDER.indexOf(a.kind) - FLAG_ORDER.indexOf(b.kind)
          : sort === "place"
            ? CD_PLACES.indexOf(a.place ?? "store") - CD_PLACES.indexOf(b.place ?? "store")
            : (a.ts ?? 0) - (b.ts ?? 0);
      return (n || (a.ts ?? 0) - (b.ts ?? 0)) * dir;
    });
  const cols: Col<FixSort>[] = [
    { head: "Kind", sort: "kind" },
    { head: "What" },
    { head: "Place", sort: "place" },
    { head: "Since", sort: "since" },
    { head: "" },
  ];
  const clear = () => {
    setQ("");
    setPlace("");
    setK("all");
  };
  return (
    <Panel
      title={closed ? "Closed" : "To fix"}
      count={rows.length}
      actions={
        <Button size="s" tone="ghost" onClick={() => setClosed((x) => !x)}>
          {closed ? "Show open" : `Show closed (${s.flags.filter((f) => f.closed).length})`}
        </Button>
      }
    >
      <Toolbar>
        <Search label="Find a line or name" value={q} onChange={setQ} />
        <PlacePick value={place} onChange={setPlace} />
        <Chips
          label="Kind"
          value={k}
          onChange={setK}
          items={[
            { value: "all" as const, label: "All", n: pool.length },
            ...FLAG_ORDER.map((x) => ({
              value: x,
              label: FLAG_WORD[x],
              n: pool.filter((f) => f.kind === x).length,
            })),
          ]}
        />
        <span className="ml-auto flex">
          <Csv
            name={closed ? "cd-closed" : "cd-to-fix"}
            head={["Kind", "What", "Detail", "Place", "Since", "State"]}
            rows={rows.map((f) => [
              FLAG_WORD[f.kind],
              f.title,
              f.closed ?? f.meta ?? "",
              f.place ? placeName(f.place) : "",
              f.ts != null ? cdAt(f.ts) : "Earlier",
              f.closed ? "Closed" : "Open",
            ])}
          />
        </span>
      </Toolbar>
      <div className={SCROLL}>
        <table className="w-full border-collapse">
          <caption className="sr-only">Controlled drugs: to fix</caption>
          <Head cols={cols} sort={sort} dir={dir} onSort={onSort} />
          <tbody>
            {rows.map((f) => (
              <tr key={f.id} className="border-tk-line hover:bg-tk-hover border-b">
                <td className={cx(TD, "whitespace-nowrap")}>
                  {f.closed ? (
                    <Tag state="done">{FLAG_WORD[f.kind]}</Tag>
                  ) : f.kind === "paper" ? (
                    <Tag state="todo">{FLAG_WORD[f.kind]}</Tag>
                  ) : (
                    <Flag tone={f.kind === "disc" ? "critical" : "caution"}>
                      {FLAG_WORD[f.kind]}
                    </Flag>
                  )}
                </td>
                <td className={cx(TD, "min-w-56")}>
                  <Two a={f.title} b={f.closed ?? f.meta} />
                </td>
                <td className={cx(TD, "whitespace-nowrap")}>
                  {f.place ? placeName(f.place) : "None"}
                </td>
                <td className={cx(TD, "whitespace-nowrap", NUM)}>
                  {f.ts != null ? cdAt(f.ts) : "Earlier"}
                </td>
                <td className="px-2 py-1.5 text-right align-top whitespace-nowrap">
                  {f.closed ? null : (
                    <Button
                      size="s"
                      tone={f.kind === "disc" ? "primary" : "secondary"}
                      onClick={() => onAct(f)}
                    >
                      {FLAG_ACT[f.kind]}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <Empty cols={cols.length} onClear={word || place || k !== "all" ? clear : undefined}>
                {word || place || k !== "all"
                  ? "Nothing matches."
                  : closed
                    ? "Nothing closed yet."
                    : "Nothing to fix. Every line is witnessed and every count matches."}
              </Empty>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* ─── Balance checks ────────────────────────────────────────────────────────────────────────────────── */

type CheckFilter = "all" | "ok" | "open" | "resolved";
type CheckSort = "when" | "place";
type PlaceState = "due" | "off" | "ok";
const PLACE_STATE_WORD: Record<PlaceState, string> = {
  due: "Due",
  off: "Not matching",
  ok: "Up to date",
};

function ChecksView({ onCheck }: { onCheck: (p: PlaceId) => void }) {
  const cd = useCd();
  const { s } = cd;
  const [f, setF] = useState<CheckFilter>("all");
  const [p, setP] = useState<PlaceId | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [ps, setPs] = useState<PlaceState | "all">("all");
  const { sort, dir, onSort } = useSort<CheckSort>("when", -1);
  const word = q.trim().toLowerCase();
  const hist = [...s.checks]
    .filter((c) => !p || c.place === p)
    .filter((c) => has(word, [c.by, c.witness, placeName(c.place), c.resolved]));
  const rows = hist
    .filter((c) => f === "all" || c.result === f)
    .sort((a, b) => {
      const n =
        sort === "place"
          ? CD_PLACES.indexOf(a.place) - CD_PLACES.indexOf(b.place)
          : (a.ts ?? 0) - (b.ts ?? 0);
      return (n || (a.ts ?? 0) - (b.ts ?? 0)) * dir;
    });
  const WORD = { ok: "Matches", open: "Not matching", resolved: "Resolved" };
  const stateOf = (pl: PlaceId): PlaceState =>
    cd.due(pl) ? "due" : cd.lastCheck(pl)?.result === "open" ? "off" : "ok";
  const placeRows = cd.places.filter((pl) => ps === "all" || stateOf(pl) === ps);
  const clear = () => {
    setQ("");
    setP("");
    setF("all");
  };
  return (
    <>
      <Panel title="Places" count={placeRows.length}>
        <Toolbar>
          <Chips
            label="State"
            value={ps}
            onChange={setPs}
            items={[
              { value: "all" as const, label: "All", n: cd.places.length },
              ...(["due", "off", "ok"] as const).map((x) => ({
                value: x,
                label: PLACE_STATE_WORD[x],
                n: cd.places.filter((pl) => stateOf(pl) === x).length,
              })),
            ]}
          />
          <span className="ml-auto flex">
            <Csv
              name="cd-places"
              head={["Place", "Holds", "How often", "Last checked", "By", "Witness", "State"]}
              rows={placeRows.map((pl) => {
                const last = cd.lastCheck(pl);
                return [
                  placeName(pl),
                  s.registers
                    .filter((r) => r.place === pl)
                    .map((r) => `${medName(r.med)} ${r.balance}`)
                    .join("; "),
                  CADENCE(pl),
                  last?.at ?? "Never",
                  last?.by ?? "",
                  last?.witness ?? "",
                  PLACE_STATE_WORD[stateOf(pl)],
                ];
              })}
            />
          </span>
        </Toolbar>
        <div className={SCROLL}>
          <table className="w-full border-collapse">
            <caption className="sr-only">Places holding controlled medicines</caption>
            <thead>
              <tr>
                {["Place", "Holds", "How often", "Last checked", "State", ""].map((h, i) => (
                  <th key={h || i} scope="col" className={cx(TH, "text-left")}>
                    {h || <span className="sr-only">Action</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {placeRows.map((pl) => {
                const last = cd.lastCheck(pl);
                const due = cd.due(pl);
                return (
                  <tr
                    key={pl}
                    className="border-tk-line hover:bg-tk-hover border-b last:border-b-0"
                  >
                    <td className={cx(TD, "text-tk-ink font-medium whitespace-nowrap")}>
                      {placeName(pl)}
                    </td>
                    <td className={cx(TD, NUM)}>
                      {s.registers
                        .filter((r) => r.place === pl)
                        .map((r) => `${medName(r.med)} ${r.balance}`)
                        .join(" · ")}
                    </td>
                    <td className={TD}>{CADENCE(pl)}</td>
                    <td className={cx(TD, "whitespace-nowrap", NUM)}>
                      {last ? <Two a={last.at} b={`${last.by} · ${last.witness}`} /> : "Never"}
                    </td>
                    <td className={TD}>
                      {due ? (
                        <Flag tone="caution">Due</Flag>
                      ) : last?.result === "open" ? (
                        <Flag tone="critical">Not matching</Flag>
                      ) : (
                        <Flag tone="ok">Up to date</Flag>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-right align-top">
                      <Button
                        size="s"
                        tone={due ? "primary" : "secondary"}
                        onClick={() => onCheck(pl)}
                      >
                        Check now
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Balance checks" count={rows.length}>
        <Toolbar>
          <Search label="Find a name" value={q} onChange={setQ} />
          <PlacePick value={p} onChange={setP} places={cd.places} />
          <Chips
            label="Result"
            value={f}
            onChange={setF}
            items={(["all", "ok", "open", "resolved"] as const).map((x) => ({
              value: x,
              label: x === "all" ? "All" : WORD[x],
              n: x === "all" ? hist.length : hist.filter((c) => c.result === x).length,
            }))}
          />
          <span className="ml-auto flex">
            <Csv
              name="cd-balance-checks"
              head={["When", "Place", "Counted", "Result", "Signed", "Witness", "Note"]}
              rows={rows.map((c) => [
                c.at,
                placeName(c.place),
                c.counted,
                WORD[c.result],
                c.by,
                c.witness,
                c.resolved ?? "",
              ])}
            />
          </span>
        </Toolbar>
        <div className={SCROLL}>
          <table className="w-full border-collapse">
            <caption className="sr-only">Balance checks</caption>
            <Head
              cols={[
                { head: "When", sort: "when" },
                { head: "Place", sort: "place" },
                { head: "Counted" },
                { head: "Result" },
                { head: "Signed" },
                { head: "Witness" },
              ]}
              sort={sort}
              dir={dir}
              onSort={onSort}
            />
            <tbody>
              {rows.map((c) => (
                <Fragment key={c.id}>
                  <tr
                    className={cx(
                      "border-tk-line border-b",
                      open === c.id ? "bg-tk-sunk" : "hover:bg-tk-hover",
                    )}
                  >
                    <td className={cx(TD, "whitespace-nowrap", NUM)}>
                      <button
                        type="button"
                        aria-expanded={open === c.id}
                        onClick={() => setOpen(open === c.id ? null : c.id)}
                        className={cx("rounded-mark flex items-start gap-1.5 text-left", FOCUS)}
                      >
                        <span aria-hidden className="text-tk-ink-3 text-cap w-3 pt-0.5">
                          {open === c.id ? "▾" : "▸"}
                        </span>
                        {c.at}
                      </button>
                    </td>
                    <td className={cx(TD, "whitespace-nowrap")}>{placeName(c.place)}</td>
                    <td className={cx(TD, NUM)}>{c.counted}</td>
                    <td className={TD}>
                      {c.result === "ok" ? (
                        <Flag tone="ok">Matches</Flag>
                      ) : c.result === "open" ? (
                        <Flag tone="critical">Not matching</Flag>
                      ) : (
                        <Tag state="done">Resolved</Tag>
                      )}
                    </td>
                    <td className={TD}>
                      <Person name={c.by} />
                    </td>
                    <td className={TD}>
                      <Person name={c.witness} />
                    </td>
                  </tr>
                  {open === c.id ? (
                    <tr className="border-tk-line bg-tk-sunk border-b">
                      <td colSpan={6} className="px-3 pb-3 pl-8">
                        <table className="w-full max-w-xl border-collapse">
                          <caption className="sr-only">{`Lines counted ${c.at}`}</caption>
                          <thead>
                            <tr>
                              {["Medicine", "Register", "Counted", "Difference"].map((h, i) => (
                                <th
                                  key={h}
                                  scope="col"
                                  className={cx(TH, i ? "text-right" : "text-left")}
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {(c.lines ?? []).map((l) => (
                              <tr key={l.med} className="border-tk-line border-t">
                                <td className={TD}>{medName(l.med)}</td>
                                <td className={TDN}>{l.expected}</td>
                                <td className={TDN}>{l.counted}</td>
                                <td className={TDN}>
                                  {l.counted === l.expected
                                    ? "None"
                                    : `${l.counted - l.expected > 0 ? "+" : ""}${l.counted - l.expected}`}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {c.resolved ? (
                          <p className="text-cap text-tk-ink-3 m-0 pt-2">{c.resolved}</p>
                        ) : null}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
              {rows.length === 0 ? (
                <Empty cols={6} onClear={clear}>
                  No balance check matches.
                </Empty>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

/* ─── Receipts into a register ──────────────────────────────────────────────────────────────────────── */

type RcFilter = "on_the_way" | "received" | "all";

function ReceiptsView({ onReceive }: { onReceive: (id: string) => void }) {
  const { s } = usePharm();
  const all = [...(s.cdReceipts ?? [])].sort((a, b) => b.ts - a.ts);
  const [f, setF] = useState<RcFilter>(
    all.some((r) => r.state === "on_the_way") ? "on_the_way" : "all",
  );
  const [q, setQ] = useState("");
  const [into, setInto] = useState<PlaceId | "">("");
  const [kind, setKind] = useState<CdReceipt["kind"] | "all">("all");
  const word = q.trim().toLowerCase();
  const test = (r: CdReceipt) =>
    f === "all" ? true : f === "on_the_way" ? r.state === "on_the_way" : r.state !== "on_the_way";
  const base = all
    .filter(test)
    .filter((r) => !into || r.to === into)
    .filter((r) => has(word, [r.ref, r.from, placeName(r.to), medName(r.med), r.sentBy]));
  const rows = base.filter((r) => kind === "all" || r.kind === kind);
  const clear = () => {
    setQ("");
    setInto("");
    setKind("all");
    setF("all");
  };
  const cols = ["Sent", "Medicine", "From", "Into", "Kind", "Units", "Reference", "State", ""];
  return (
    <Panel title="Receipts into a register" count={rows.length}>
      <Toolbar>
        <Search label="Find a reference" value={q} onChange={setQ} />
        <Chips
          label="State"
          value={f}
          onChange={setF}
          items={[
            {
              value: "on_the_way",
              label: "To enter",
              n: all.filter((r) => r.state === "on_the_way").length,
            },
            {
              value: "received",
              label: "Entered",
              n: all.filter((r) => r.state !== "on_the_way").length,
            },
            { value: "all", label: "All", n: all.length },
          ]}
        />
        <PlacePick value={into} onChange={setInto} />
        <Chips
          label="Kind"
          value={kind}
          onChange={setKind}
          items={[
            { value: "all" as const, label: "Any kind", n: base.length },
            ...(Object.keys(RECEIPT_KIND) as CdReceipt["kind"][]).map((x) => ({
              value: x,
              label: RECEIPT_KIND[x],
              n: base.filter((r) => r.kind === x).length,
            })),
          ]}
        />
        <span className="ml-auto flex">
          <Csv
            name="cd-receipts"
            head={[
              "Sent",
              "Sent by",
              "Medicine",
              "From",
              "Into",
              "Kind",
              "Units",
              "Counted",
              "Reference",
              "State",
              "Entered",
              "By",
              "Witness",
            ]}
            rows={rows.map((r) => [
              r.sent,
              r.sentBy,
              medName(r.med),
              r.from,
              placeName(r.to),
              RECEIPT_KIND[r.kind],
              r.qty,
              r.counted ?? "",
              r.ref,
              r.state === "on_the_way" ? "To enter" : r.state === "short" ? "Short" : "Entered",
              r.received ?? "",
              r.by ?? "",
              r.witness ?? "",
            ])}
          />
        </span>
      </Toolbar>
      <div className={SCROLL}>
        <table className="w-full border-collapse">
          <caption className="sr-only">Receipts into a register</caption>
          <thead>
            <tr>
              {cols.map((h, i) => (
                <th
                  key={h || i}
                  scope="col"
                  className={cx(TH, i === 5 ? "text-right" : "text-left")}
                >
                  {h || <span className="sr-only">Action</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-tk-line hover:bg-tk-hover border-b">
                <td className={cx(TD, "whitespace-nowrap", NUM)}>
                  <Two a={r.sent} b={`by ${r.sentBy}`} />
                </td>
                <td className={TD}>{medName(r.med)}</td>
                <td className={TD}>{r.from}</td>
                <td className={cx(TD, "whitespace-nowrap")}>{placeName(r.to)}</td>
                <td className={TD}>
                  <Label>{RECEIPT_KIND[r.kind]}</Label>
                </td>
                <td className={cx(TDN, "text-tk-ink font-medium")}>
                  {r.counted != null && r.counted !== r.qty ? `${r.counted} of ${r.qty}` : r.qty}
                </td>
                <td className={TD}>
                  <Code>{r.ref}</Code>
                </td>
                <td className={TD}>
                  {r.state === "on_the_way" ? (
                    <Tag state="doing">To enter</Tag>
                  ) : r.state === "short" ? (
                    <Flag tone="critical">Short</Flag>
                  ) : (
                    <span className="flex flex-col items-start gap-0.5">
                      <Tag state="done">Entered</Tag>
                      <span className="text-cap text-tk-ink-3">
                        {r.received} · {r.by} · witness {r.witness}
                      </span>
                    </span>
                  )}
                </td>
                <td className="px-2 py-1.5 text-right align-top">
                  {r.state === "on_the_way" ? (
                    <Button size="s" tone="primary" onClick={() => onReceive(r.id)}>
                      Enter in the register
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <Empty
                cols={cols.length}
                onClear={word || into || kind !== "all" || f !== "all" ? clear : undefined}
              >
                {word || into || kind !== "all" ? "Nothing matches." : "Nothing on the way."}
              </Empty>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/* ─── Returns and destruction ───────────────────────────────────────────────────────────────────────── */

function DestroyView({
  onAside,
  onDestroy,
}: {
  onAside: () => void;
  onDestroy: (id: string) => void;
}) {
  const { s, inCharge } = usePharm();
  const all = s.cdDisposals ?? [];
  const [f, setF] = useState<"held" | "destroyed">("held");
  const [q, setQ] = useState("");
  const [place, setPlace] = useState<PlaceId | "">("");
  const word = q.trim().toLowerCase();
  const rows = all
    .filter((x) => x.state === f)
    .filter((x) => !place || x.place === place)
    .filter((x) => has(word, [medName(x.med), x.reason, x.batch, x.by, x.cert, x.witness]));
  const units = rows.reduce((n, x) => n + x.qty, 0);
  const clearD = () => {
    setQ("");
    setPlace("");
  };
  const returns = (s.cdReceipts ?? []).filter((r) => r.kind === "return");
  return (
    <>
      <Panel
        title="Held for destruction"
        count={all.filter((x) => x.state === "held").length}
        actions={
          <Button size="s" onClick={onAside}>
            Set stock aside
          </Button>
        }
      >
        <Toolbar>
          <Search label="Find a batch or reason" value={q} onChange={setQ} />
          <PlacePick value={place} onChange={setPlace} />
          <Chips
            label="State"
            value={f}
            onChange={setF}
            items={[
              { value: "held", label: "Held", n: all.filter((x) => x.state === "held").length },
              {
                value: "destroyed",
                label: "Destroyed",
                n: all.filter((x) => x.state === "destroyed").length,
              },
            ]}
          />
          <span className="ml-auto flex">
            <Csv
              name={f === "held" ? "cd-held-for-destruction" : "cd-destroyed"}
              head={[
                "Medicine",
                "Place",
                "Units",
                "Why",
                "Batch",
                "Set aside",
                "By",
                "Destroyed",
                "Certificate",
                "Witness",
              ]}
              rows={rows.map((x) => [
                medName(x.med),
                placeName(x.place),
                x.qty,
                x.reason,
                x.batch,
                x.since,
                x.by,
                x.done ?? "",
                x.cert ?? "",
                x.witness ?? "",
              ])}
            />
          </span>
        </Toolbar>
        <div className={SCROLL}>
          <table className="w-full border-collapse">
            <caption className="sr-only">Controlled stock held for destruction</caption>
            <thead>
              <tr>
                {[
                  "Medicine",
                  "Place",
                  "Units",
                  "Why",
                  "Batch",
                  "Set aside",
                  f === "held" ? "" : "Destroyed",
                ].map((h, i) => (
                  <th
                    key={h || i}
                    scope="col"
                    className={cx(TH, i === 2 ? "text-right" : "text-left")}
                  >
                    {h || <span className="sr-only">Action</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className="border-tk-line hover:bg-tk-hover border-b">
                  <td className={TD}>
                    <MedCell id={x.med} />
                  </td>
                  <td className={cx(TD, "whitespace-nowrap")}>{placeName(x.place)}</td>
                  <td className={cx(TDN, "text-tk-ink font-medium")}>{x.qty}</td>
                  <td className={TD}>{x.reason}</td>
                  <td className={TD}>
                    <Code>{x.batch}</Code>
                  </td>
                  <td className={cx(TD, "whitespace-nowrap", NUM)}>
                    <Two a={x.since} b={`by ${x.by}`} />
                  </td>
                  <td className={cx(f === "held" ? "px-2 py-1.5 text-right" : TD, "align-top")}>
                    {x.state === "held" ? (
                      <Button
                        size="s"
                        disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
                        onClick={() => onDestroy(x.id)}
                      >
                        Record destruction
                      </Button>
                    ) : (
                      <Two
                        a={x.done}
                        b={
                          <>
                            Certificate <Code>{x.cert}</Code> · witness {x.witness}
                          </>
                        }
                      />
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <Empty cols={7} onClear={word || place ? clearD : undefined}>
                  {word || place
                    ? "Nothing matches."
                    : f === "held"
                      ? "Nothing held apart."
                      : "Nothing destroyed yet."}
                </Empty>
              ) : null}
            </tbody>
            {rows.length ? (
              <tfoot>
                <tr className="bg-tk-sunk">
                  <th
                    scope="row"
                    colSpan={2}
                    className={cx(TD, "text-cap text-tk-ink-2 text-left font-medium")}
                  >
                    {rows.length} {rows.length === 1 ? "lot" : "lots"} shown
                  </th>
                  <td className={cx(TDN, "text-tk-ink font-semibold")}>{units}</td>
                  <td colSpan={4} className={cx(TD, "text-cap text-tk-ink-3")}>
                    {f === "held"
                      ? "Units still in the registers until destroyed."
                      : "Units destroyed with a witness."}
                  </td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </Panel>
      <Panel title="Returns to the store" count={returns.length}>
        <Tblish
          label="Returns to the store"
          name="cd-returns"
          group={5}
          text={returns.map((r) => [
            r.sent,
            medName(r.med),
            r.from,
            String(r.qty),
            r.ref,
            r.state === "on_the_way" ? "On the way" : "Entered",
          ])}
          head={["Sent", "Medicine", "From", "Units", "Return slip", "State"]}
          rows={returns.map((r) => [
            <Two key="a" a={r.sent} b={`by ${r.sentBy}`} />,
            medName(r.med),
            r.from,
            r.qty,
            <Code key="c">{r.ref}</Code>,
            r.state === "on_the_way" ? (
              <Tag key="t" state="doing">
                On the way: enter it under Receipts
              </Tag>
            ) : (
              <Tag key="t" state="done">
                Entered
              </Tag>
            ),
          ])}
          right={[3]}
          empty="No return yet."
        />
      </Panel>
    </>
  );
}

/** A plain table with its own search, a filter on one column's words, and a CSV of what it shows. */
function Tblish({
  label,
  name,
  head,
  rows,
  text,
  group,
  right = [],
  empty,
}: {
  label: string;
  /** The CSV's file name. */
  name: string;
  head: string[];
  rows: ReactNode[][];
  /** Each row as plain words, column by column: what is searched and what goes in the CSV. */
  text: string[][];
  /** The column whose words become the filter chips. */
  group?: number;
  right?: number[];
  empty: string;
}) {
  const [q, setQ] = useState("");
  const [g, setG] = useState("all");
  const word = q.trim().toLowerCase();
  const keep = rows.map((r, i) => ({ r, t: text[i]! })).filter((x) => has(word, x.t));
  const shown = keep.filter((x) => group == null || g === "all" || x.t[group] === g);
  const kinds = group == null ? [] : [...new Set(text.map((t) => t[group]!))];
  const clear = () => {
    setQ("");
    setG("all");
  };
  return (
    <>
      <Toolbar>
        <Search label={`Find in ${label.toLowerCase()}`} value={q} onChange={setQ} />
        {group != null ? (
          <Chips
            label={head[group]!}
            value={g}
            onChange={setG}
            items={[
              { value: "all", label: "All", n: keep.length },
              ...kinds.map((k) => ({
                value: k,
                label: k,
                n: keep.filter((x) => x.t[group] === k).length,
              })),
            ]}
          />
        ) : null}
        <span className="ml-auto flex">
          <Csv
            name={name}
            head={head.filter(Boolean)}
            rows={shown.map((x) => x.t.slice(0, head.filter(Boolean).length))}
          />
        </span>
      </Toolbar>
      <div className={SCROLL}>
        <table className="w-full border-collapse">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              {head.map((h, i) => (
                <th
                  key={h || i}
                  scope="col"
                  className={cx(TH, right.includes(i) ? "text-right" : "text-left")}
                >
                  {h || <span className="sr-only">Action</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(({ r }, j) => (
              <tr key={j} className="border-tk-line hover:bg-tk-hover border-b last:border-b-0">
                {r.map((c, i) => (
                  <td key={i} className={right.includes(i) ? TDN : TD}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
            {shown.length === 0 ? (
              <Empty cols={head.length} onClear={rows.length ? clear : undefined}>
                {rows.length ? "Nothing matches." : empty}
              </Empty>
            ) : null}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ─── Paper witnesses ───────────────────────────────────────────────────────────────────────────────── */

function PaperView({ onCheck }: { onCheck: (f: CdFlag) => void }) {
  const { s, inCharge } = usePharm();
  const paper = s.flags.filter((f) => f.kind === "paper");
  return (
    <Panel
      title="Witnessed on paper during a network cut"
      count={paper.filter((f) => !f.closed).length}
    >
      <Tblish
        label="Paper witnesses"
        name="cd-paper-witnesses"
        group={3}
        text={paper.map((f) => [
          f.title,
          f.place ? placeName(f.place) : "None",
          f.ts != null ? cdAt(f.ts) : "Earlier",
          f.closed ? "Checked" : "For the in-charge",
          f.closed ?? f.meta ?? "",
        ])}
        head={["Line", "Place", "When", "State", ""]}
        rows={paper.map((f) => [
          <Two key="a" a={f.title} b={f.closed ?? f.meta} />,
          f.place ? placeName(f.place) : "None",
          f.ts != null ? cdAt(f.ts) : "Earlier",
          <Tag key="t" state={f.closed ? "done" : "doing"}>
            {f.closed ? "Checked" : "For the in-charge"}
          </Tag>,
          f.closed ? null : (
            <Button
              key="b"
              size="s"
              disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
              onClick={() => onCheck(f)}
            >
              Check
            </Button>
          ),
        ])}
        empty="None. Lines witnessed on paper during a network cut appear here."
      />
    </Panel>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────────────────────────────────── */

const DOSE_WORD =
  "The dose, and anything discarded from an opened ampoule, are on the patient's chart under the signed rule: not shown in the preview. The register counts units.";

function EntryDialog({ reg, onClose }: { reg: string; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const r = s.registers.find((x) => x.id === reg)!;
  const TYPES: { value: CdMove; label: string; note: string }[] =
    r.place === "store"
      ? [{ value: "issue", label: "Issue to a place", note: "It counts there once they enter it." }]
      : r.place === "disp"
        ? [
            {
              value: "handout",
              label: "Hand to a patient",
              note: "Take-home supply on a prescription.",
            },
            { value: "return", label: "Return to the store", note: "Unused stock going back." },
          ]
        : [
            {
              value: "give",
              label: "Given on the ward",
              note: "Usually entered on the ward desk.",
            },
            { value: "return", label: "Return to the store", note: "Unused stock going back." },
          ];
  const [type, setType] = useState<CdMove | null>(TYPES.length === 1 ? TYPES[0]!.value : null);
  const [qty, setQty] = useState("1");
  const [pt, setPt] = useState("");
  const [rx, setRx] = useState("");
  const [to, setTo] = useState<PlaceId | "">("");
  const [givenBy, setGivenBy] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const n = Number(qty);
  const patient = type === "give" || type === "handout";
  const missing = !type
    ? "Choose what this line is"
    : !(n > 0)
      ? "Type the units"
      : n > r.balance
        ? `Only ${units(r.balance)} in this register`
        : patient && !pt
          ? "Choose the patient"
          : patient && !rx
            ? "Choose the prescriber"
            : type === "give" && !givenBy
              ? "Choose who gave it"
              : type === "issue" && !to
                ? "Choose where it goes"
                : !witness
                  ? "Choose who is witnessing"
                  : undefined;
  const ptWord = pt ? `${PTS[pt]!.name} · ${PTS[pt]!.no}` : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Record a line · ${regTitle(r)}`}
      description={`${units(r.balance)} in this register. You sign; a witness approves on their own screen.`}
      submit="Sign and save the line"
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          const ref =
            type === "issue" ? `IV-0${d.seq}` : type === "return" ? `RT-0${d.seq}` : undefined;
          post(d, r.med, r.place, {
            type: type!,
            what:
              type === "issue" ? placeName(to) : type === "return" ? "Main store (unused)" : ptWord,
            qtyIn: 0,
            qtyOut: n,
            by: type === "give" ? givenBy : me,
            witness,
            ...(ref ? { ref } : {}),
            ...(patient ? { prescriber: rx } : {}),
          });
          if (ref)
            (d.cdReceipts ??= []).unshift({
              id: `rc${d.seq}`,
              med: r.med,
              from: placeName(r.place),
              to: type === "issue" ? (to as PlaceId) : "store",
              qty: n,
              ref,
              kind: type === "issue" ? "issue" : "return",
              sent: NOW_AT,
              ts: CD_NOW,
              sentBy: me,
              state: "on_the_way",
            });
        });
        say(
          `${units(n)} of ${medName(r.med)} out of the ${placeName(r.place)} register, witnessed by ${witness}.`,
        );
        onClose();
      }}
    >
      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Sub>What this line is</Sub>
          <RadioGroup label="What this line is" value={type} onChange={setType} options={TYPES} />
          {/* More than the register holds shakes the box once per new figure; the words under it say why. */}
          <Shake n={n > r.balance ? n : 0} className="w-full">
            <NumberInput
              label="Units"
              value={qty}
              onChange={setQty}
              unit="units"
              min={1}
              max={r.balance}
            />
          </Shake>
          {n > r.balance ? (
            <span className="text-cap text-tk-ink-2">{`Only ${units(r.balance)} in this register`}</span>
          ) : null}
          {type === "issue" ? (
            <PickField
              label="To"
              value={to}
              onChange={setTo}
              placeholder="Choose a place"
              options={CD_PLACES.filter((p) => p !== "store").map((p) => ({
                value: p,
                label: placeName(p),
              }))}
            />
          ) : null}
          {patient ? (
            <>
              <PickField
                label="Patient"
                value={pt}
                onChange={setPt}
                placeholder="Choose the patient"
                options={Object.entries(PTS).map(([id, p]) => ({
                  value: id,
                  label: `${p.name} · ${p.no}`,
                }))}
              />
              <PickField
                label="Prescriber"
                hint="Only staff allowed to prescribe controlled medicines are listed."
                value={rx}
                onChange={setRx}
                placeholder="Choose the prescriber"
                options={CD_PRESCRIBERS.map((p) => ({ value: p, label: p }))}
              />
            </>
          ) : null}
          {type === "give" ? (
            <PickField
              label="Given by"
              value={givenBy}
              onChange={setGivenBy}
              placeholder="Who gave it"
              options={(CD_WARD_STAFF[r.place] ?? []).map((p) => ({ value: p, label: p }))}
            />
          ) : null}
          {patient ? <p className="text-cap text-tk-ink-3 m-0">{DOSE_WORD}</p> : null}
        </div>
        <div className="flex flex-col gap-3">
          <Inset>
            <span className="font-medium">
              {type ? CD_KIND[type] : "A line"}: {n > 0 ? units(n) : "units not typed"}
            </span>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              Balance after: {n > 0 && n <= r.balance ? r.balance - n : "not yet"}
            </span>
          </Inset>
          <WitnessStep
            what={`${medName(r.med)} · ${units(n || 0)} · ${type ? CD_KIND[type] : ""}`}
            value={witness}
            onChange={setWitness}
          />
        </div>
      </div>
    </FormDialog>
  );
}

function BalanceCheckDialog({
  place,
  flag,
  onClose,
}: {
  place: PlaceId;
  flag?: string;
  onClose: () => void;
}) {
  const { s, mut, say, me } = usePharm();
  const regs = s.registers.filter((r) => r.place === place);
  const [n, setN] = useState<Record<string, string>>({});
  const [compared, setCompared] = useState(false);
  const [witness, setWitness] = useState<string | null>(null);
  const all = regs.every((r) => (n[r.id] ?? "").trim());
  const diffs = regs.filter((r) => Number(n[r.id]) !== r.balance);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Balance check · ${placeName(place)}`}
      description="Count what is physically there first. The register's figure shows only after you have counted."
      submit="Sign and ask a witness"
      missing={
        !regs.length
          ? "No controlled medicine is held here."
          : !all
            ? "Count every medicine first"
            : !compared
              ? "Compare with the register"
              : !witness
                ? "Choose who is witnessing"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          const id = `ck${d.seq}`;
          const lines = regs.map((r) => ({
            med: r.med,
            expected: r.balance,
            counted: Number(n[r.id]),
          }));
          d.checks.unshift({
            id,
            at: NOW_AT,
            ts: tick(d),
            place,
            lines,
            counted: lines
              .map(
                (l) =>
                  `${medName(l.med)} ${l.counted}${l.counted !== l.expected ? ` (reg. ${l.expected})` : ""}`,
              )
              .join(" · "),
            result: diffs.length ? "open" : "ok",
            by: me,
            witness: witness!,
          });
          for (const r of d.registers)
            if (r.place === place && Number(n[r.id]) === r.balance) r.checked = NOW_AT;
          for (const f of d.flags)
            if (!f.closed && f.kind === "due" && (f.id === flag || f.place === place))
              f.closed = `Checked ${NOW_AT} by ${me}`;
          for (const r of diffs) {
            d.seq += 1;
            const diff = Number(n[r.id]) - r.balance;
            d.flags.unshift({
              id: `fl${d.seq}`,
              kind: "disc",
              title: `${medName(r.med)} at ${placeName(place)}: counted ${n[r.id]}, register says ${r.balance}`,
              meta: `${diff < 0 ? `${units(-diff)} unaccounted for` : `${units(diff)} more than the register`} · counted ${NOW_AT} by ${me}`,
              register: r.id,
              place,
              med: r.med,
              check: id,
              ts: CD_NOW,
            });
            openCase(
              d,
              `${medName(r.med)} at ${placeName(place)}: counted ${n[r.id]}, register ${r.balance}`,
              me,
              "Controlled-drug balance check",
            );
          }
        });
        say(
          diffs.length
            ? `Check saved. ${diffs.length} not matching: flagged, and a case is open for the in-charge.`
            : "Check saved. All match.",
        );
        onClose();
      }}
    >
      {regs.map((r) => (
        <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="min-w-0 flex-1 basis-48">
            <MedCell id={r.med} />
          </span>
          <span className="w-40">
            <NumberInput
              label={`Counted, ${medName(r.med)}`}
              value={n[r.id] ?? ""}
              onChange={(x) => {
                setCompared(false);
                setN((o) => ({ ...o, [r.id]: x }));
              }}
              unit="units"
              min={0}
            />
          </span>
          <span className="text-cap text-tk-ink-2 w-32">
            {!compared ? (
              "Register hidden"
            ) : Number(n[r.id]) === r.balance ? (
              <Flag tone="ok">Matches</Flag>
            ) : (
              <Flag tone="critical">{`Register ${r.balance}`}</Flag>
            )}
          </span>
        </div>
      ))}
      <p className="text-cap text-tk-ink-3 m-0">
        Stock held apart for destruction is counted too: it is still in the register.
      </p>
      <span>
        <Button
          size="s"
          disabledReason={all ? undefined : "Count every medicine first"}
          onClick={() => setCompared(true)}
        >
          Compare with the register
        </Button>
      </span>
      {compared ? (
        <p className="text-cap text-tk-ink-2 m-0">
          {diffs.length
            ? `${diffs.length} not matching: saving flags them and opens a case for the in-charge.`
            : "All match."}
        </p>
      ) : null}
      {compared ? (
        <WitnessStep
          what={`Balance check · ${placeName(place)}`}
          value={witness}
          onChange={setWitness}
        />
      ) : null}
    </FormDialog>
  );
}

type Found = "recount" | "missed" | "loss" | "excess";

function ResolveDialog({ flag, onClose }: { flag: CdFlag; onClose: () => void }) {
  const { s, mut, say, me, inCharge } = usePharm();
  const reg = s.registers.find((r) => r.id === flag.register);
  const check = s.checks.find((c) => c.id === flag.check);
  const line = check?.lines?.find((l) => l.med === flag.med);
  const diff = line ? line.counted - line.expected : 0;
  const [found, setFound] = useState<Found | null>(null);
  const [incident, setIncident] = useState("");
  const [note, setNote] = useState("");
  const [pt, setPt] = useState("");
  const [rx, setRx] = useState("");
  const [givenBy, setGivenBy] = useState("");
  const [when, setWhen] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const place = reg?.place ?? flag.place ?? "store";
  const prevOk = s.checks
    .filter(
      (c) =>
        c.place === place &&
        (c.ts ?? 0) < (check?.ts ?? 0) &&
        c.lines?.some((l) => l.med === flag.med && l.counted === l.expected),
    )
    .sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))[0];
  const hadIt = reg
    ? [
        ...new Set(
          reg.entries
            .filter((e) => (e.type === "give" || e.type === "handout") && PTS_BY_LINE(e.what))
            .map((e) => PTS_BY_LINE(e.what)!),
        ),
      ]
    : [];
  const missing = !found
    ? "Choose what was found"
    : found === "missed" && (!pt || !rx || !givenBy || !when.trim())
      ? !pt
        ? "Choose the patient"
        : !rx
          ? "Choose the prescriber"
          : !givenBy
            ? "Choose who gave it"
            : "Type when it was given"
      : (found === "loss" || found === "excess") && incident.trim().length < 3
        ? "Type the incident report number"
        : !witness
          ? "Choose who is witnessing"
          : undefined;
  const WORD: Record<Found, string> = {
    recount: "Recounted: it matches",
    missed: "Given but not entered: late line added",
    loss: "Confirmed loss",
    excess: "Confirmed excess",
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Resolve a count that does not match"
      description={flag.meta}
      submit="Sign and ask a witness"
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          const words = `${WORD[found!]}${incident.trim() ? ` · ${incident.trim()}` : ""}`;
          if (found === "missed" && reg)
            post(d, reg.med, reg.place, {
              type: reg.place === "disp" ? "handout" : "give",
              what: `${PTS[pt]!.name} · ${PTS[pt]!.no}`,
              qtyIn: 0,
              qtyOut: Math.max(1, -diff),
              by: givenBy,
              witness,
              prescriber: rx,
              tags: ["Late entry"],
              entered: `${NOW_AT} by ${me} · given ${when.trim()}`,
            });
          if ((found === "loss" || found === "excess") && reg)
            post(d, reg.med, reg.place, {
              type: "adjust",
              what: `${found === "loss" ? "Confirmed loss" : "Confirmed excess"} · incident ${incident.trim()}`,
              qtyIn: Math.max(0, diff),
              qtyOut: Math.max(0, -diff),
              by: me,
              witness,
              ref: incident.trim(),
            });
          d.flags.find((f) => f.id === flag.id)!.closed = `Resolved: ${words} · ${me}, ${NOW_AT}`;
          const ck = d.checks.find((c) => c.id === flag.check);
          if (ck) {
            ck.result = "resolved";
            ck.resolved = `Resolved ${NOW_AT} by ${me}: ${words}. Witness ${witness}.${note.trim() ? ` ${note.trim()}` : ""}`;
          }
          const cs = d.cases.find((c) => c.status !== "closed" && c.src.startsWith("Controlled"));
          if (cs) cs.fixed = `Number fixed: ${words.toLowerCase()} · ${me}, ${NOW_AT}`;
        });
        say("Resolved. The case records why it happened.");
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">{flag.title}</span>
        {line ? (
          <span className="text-cap text-tk-ink-3">
            Missing between {prevOk ? `${prevOk.at} (last count that matched)` : "the first line"}{" "}
            and {check!.at} (this count). Look on the charts of patients here in that window.
          </span>
        ) : null}
      </Inset>
      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Sub>What was found</Sub>
          <RadioGroup
            label="What was found"
            value={found}
            onChange={setFound}
            options={[
              { value: "recount", label: WORD.recount },
              {
                value: "missed",
                label: "It was given but not entered",
                note: "Saved as a late line, marked late in the register for good.",
                disabledReason: diff < 0 ? undefined : "Only when units are missing.",
              },
              {
                value: "loss",
                label: "Confirmed loss",
                note: "The register is adjusted with the incident number on the line.",
                disabledReason: !inCharge
                  ? "Only the in-charge pharmacist can sign a loss."
                  : diff < 0
                    ? undefined
                    : "Only when units are missing.",
              },
              {
                value: "excess",
                label: "Confirmed excess",
                disabledReason: !inCharge
                  ? "Only the in-charge pharmacist can sign an excess."
                  : diff > 0
                    ? undefined
                    : "Only when there are more units than the register.",
              },
            ]}
          />
          {found === "loss" || found === "excess" ? (
            <TextField
              label="Incident report number"
              hint="The one thing typed: it links this line to the incident report."
              value={incident}
              onChange={setIncident}
              placeholder="e.g. IR-2026-041"
            />
          ) : null}
          <TextField label="Note" optional value={note} onChange={setNote} />
        </div>
        <div className="flex flex-col gap-3">
          {found === "missed" ? (
            <>
              <Sub aside={hadIt.length ? "Patients who had it here come first." : undefined}>
                The line that was missed
              </Sub>
              <PickField
                label="Patient, from the chart"
                value={pt}
                onChange={setPt}
                placeholder="Choose the patient"
                options={[
                  ...hadIt.map((id) => ({
                    value: id,
                    label: `${PTS[id]!.name} · ${PTS[id]!.no} · had it here`,
                  })),
                  ...Object.entries(PTS)
                    .filter(([id]) => !hadIt.includes(id))
                    .map(([id, p]) => ({ value: id, label: `${p.name} · ${p.no}` })),
                ]}
              />
              <PickField
                label="Prescriber"
                value={rx}
                onChange={setRx}
                placeholder="Choose the prescriber"
                options={CD_PRESCRIBERS.map((p) => ({ value: p, label: p }))}
              />
              <PickField
                label="Given by"
                value={givenBy}
                onChange={setGivenBy}
                placeholder="Who gave it"
                options={(CD_WARD_STAFF[place] ?? STAFF.map((p) => p.name)).map((p) => ({
                  value: p,
                  label: p,
                }))}
              />
              <TextField
                label="When it was given, from the chart"
                hint="Inside the window above."
                value={when}
                onChange={setWhen}
                placeholder="e.g. Thu 10 Dec, 22:00"
              />
              <p className="text-cap text-tk-ink-3 m-0">{DOSE_WORD}</p>
            </>
          ) : null}
          {found ? (
            <WitnessStep what={`Resolving: ${WORD[found]}`} value={witness} onChange={setWitness} />
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">
              A loss is reported to the medical superintendent and handled as a case.
            </p>
          )}
        </div>
      </div>
    </FormDialog>
  );
}
/** The patient id for a line's "Name · Number" words. */
function PTS_BY_LINE(what: string) {
  return Object.entries(PTS).find(([, p]) => what.includes(p.no))?.[0];
}

function LateWitnessDialog({
  flag,
  paper,
  onClose,
}: {
  flag: CdFlag;
  paper: boolean;
  onClose: () => void;
}) {
  const { mut, say, me, inCharge } = usePharm();
  const [witness, setWitness] = useState<string | null>(null);
  const [saw, setSaw] = useState(false);
  const [ok, setOk] = useState(false);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={paper ? "Check a paper witness" : "Add the missing witness"}
      description={flag.meta}
      submit={paper ? "Confirm it matches the register" : "Save, marked as late"}
      missing={
        paper
          ? !inCharge
            ? IN_CHARGE_ONLY
            : ok
              ? undefined
              : "Tick that it matches the paper register"
          : !saw
            ? "Confirm the witness saw it"
            : witness
              ? undefined
              : "Choose who is witnessing"
      }
      onSubmit={() => {
        mut((d) => {
          d.flags.find((f) => f.id === flag.id)!.closed = paper
            ? `Matches the register · checked by ${me}, ${NOW_AT}`
            : `Witness added late: ${witness} · ${NOW_AT}`;
          const e = d.registers
            .find((r) => r.id === flag.register)
            ?.entries.find((x) => x.no === flag.entryNo);
          if (e && !paper) {
            e.witness = witness;
            e.tags = [...(e.tags ?? []), "Witness added late"];
          }
          if (e && paper) e.tags = [...(e.tags ?? []), "Paper checked"];
        });
        say(paper ? "Checked against the paper register." : "Saved, marked as late.");
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">{flag.title}</span>
      </Inset>
      {paper ? (
        <Checkbox
          label="The line matches the paper controlled-drugs register"
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
        />
      ) : (
        <>
          <Checkbox
            label="The witness actually saw it"
            note="Only someone who saw it may sign. The line keeps showing that the witness was added late, and when."
            checked={saw}
            onChange={(e) => setSaw(e.target.checked)}
          />
          {saw ? <WitnessStep what={flag.title} value={witness} onChange={setWitness} /> : null}
        </>
      )}
    </FormDialog>
  );
}

function ReceiveDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const r = (s.cdReceipts ?? []).find((x) => x.id === id)!;
  const [n, setN] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const got = Number(n);
  const short = n.trim() !== "" && got !== r.qty;
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Enter into the register · ${placeName(r.to)}`}
      description={`${RECEIPT_KIND[r.kind]} ${r.ref} from ${r.from}, sent ${r.sent} by ${r.sentBy}.`}
      submit="Sign and enter"
      missing={
        n.trim() === "" || got < 0
          ? "Type how many units arrived"
          : !witness
            ? "Choose who is witnessing"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.cdReceipts!.find((y) => y.id === id)!;
          if (got > 0)
            post(d, x.med, x.to, {
              type: "receive",
              what: x.kind === "return" ? `Returned from ${x.from}` : x.from,
              qtyIn: got,
              qtyOut: 0,
              by: me,
              witness,
              ref: x.ref,
            });
          x.state = got === x.qty ? "received" : "short";
          x.counted = got;
          x.received = NOW_AT;
          x.by = me;
          x.witness = witness!;
          if (got !== x.qty) {
            d.seq += 1;
            const reg = d.registers.find((y) => y.med === x.med && y.place === x.to);
            d.flags.unshift({
              id: `fl${d.seq}`,
              kind: "disc",
              title: `${medName(x.med)} ${x.ref}: ${x.qty} sent, ${got} arrived at ${placeName(x.to)}`,
              meta: `${units(Math.abs(x.qty - got))} ${got < x.qty ? "missing on the way" : "more than sent"} · entered ${NOW_AT} by ${me}`,
              register: reg?.id,
              place: x.to,
              med: x.med,
              ts: CD_NOW,
            });
            openCase(
              d,
              `${medName(x.med)} ${x.ref}: ${x.qty} sent, ${got} arrived`,
              me,
              "Controlled-drug receipt",
            );
          }
        });
        say(
          short
            ? `Entered ${units(got)}. The difference is flagged and a case is open.`
            : `Entered ${units(got)} into the ${placeName(r.to)} register.`,
        );
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">
          {medName(r.med)} · {units(r.qty)} sent
        </span>
        <span className="text-cap text-tk-ink-3">
          Count the sealed pack with the witness before signing.
        </span>
      </Inset>
      <span className="w-48">
        <NumberInput label="Units that arrived" value={n} onChange={setN} unit="units" min={0} />
      </span>
      {short ? (
        <Flag tone="critical">{`Not the ${r.qty} sent: saving flags it and opens a case`}</Flag>
      ) : null}
      <WitnessStep
        what={`${medName(r.med)} · ${r.ref} · into ${placeName(r.to)}`}
        value={witness}
        onChange={setWitness}
      />
    </FormDialog>
  );
}

const REASONS = ["Expired", "Damaged", "Returned by a patient, unused", "Recalled"] as const;
const OTHER_BATCH = "__other";
/** How a destruction is recorded: the words the register and the store already use. */
const METHODS = ["Destroyed on site", "Returned to the supplier"] as const;
type Method = (typeof METHODS)[number];
const WITNESS_RULE =
  "Who may witness, and how many must, come from the signed rules (Witness list for controlled medicines).";

function SetAsideDialog({
  onClose,
  onDestroy,
}: {
  onClose: () => void;
  onDestroy: (id: string) => void;
}) {
  const { s, mut, say, me, inCharge } = usePharm();
  const cd = useCd();
  const [reg, setReg] = useState("");
  const [qty, setQty] = useState("1");
  const [why, setWhy] = useState<(typeof REASONS)[number] | null>(null);
  const [pick, setPick] = useState("");
  const [typed, setTyped] = useState("");
  const [sealed, setSealed] = useState(false);
  const r = s.registers.find((x) => x.id === reg);
  const held = r ? cd.heldAt(r.med, r.place) : 0;
  const free = r ? r.balance - held : 0;
  const n = Number(qty);
  const known = r
    ? [
        ...new Set([
          ...s.batches.filter((b) => b.med === r.med && b.place === r.place).map((b) => b.batch),
          ...r.entries.map((e) => e.batch).filter((b): b is string => !!b),
        ]),
      ]
    : [];
  const batch = pick === OTHER_BATCH ? typed.trim() : pick;
  const already = r ? cd.held.filter((x) => x.med === r.med && x.place === r.place) : [];
  const ok = n > 0 && n <= free;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Set stock aside for destruction"
      description="It stays in the register, kept apart in the cupboard, until it is destroyed with a witness."
      submit={r && ok ? `Set aside ${units(n)}` : "Set aside"}
      missing={
        !r
          ? "Choose the register"
          : !(n > 0)
            ? "Type the units"
            : n > free
              ? `Only ${units(free)} not already held`
              : !why
                ? "Choose why"
                : batch.length < 3
                  ? pick === OTHER_BATCH
                    ? "Type the batch"
                    : "Choose the batch"
                  : !sealed
                    ? "Tick that it is sealed, labelled and kept apart"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          (d.cdDisposals ??= []).unshift({
            id: `ds${d.seq}`,
            med: r!.med,
            place: r!.place,
            qty: n,
            reason: why!,
            batch,
            since: NOW_AT,
            by: me,
            state: "held",
            sealed: true,
          });
        });
        say(
          `${units(n)} of ${medName(r!.med)} held apart at ${placeName(r!.place)}. It stays in the register until destroyed.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be held"
        aside={
          <>
            <Side label="Will be held as">
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <Label>Held for destruction</Label>
                </span>
                <span className="font-medium">{r ? regTitle(r) : "No register chosen"}</span>
                <span className="text-cap text-tk-ink-2">
                  {n > 0 ? units(n) : "Units not typed"} · {why ?? "reason not chosen"} · batch{" "}
                  {batch ? <Code>{batch}</Code> : "not chosen"}
                </span>
                <span className="text-cap text-tk-ink-3">
                  Set aside {NOW_AT} by {me} · {sealed ? "sealed and labelled" : "not sealed yet"}
                </span>
              </Inset>
            </Side>
            <Side label="What the register says">
              {r ? (
                <div className="flex flex-col gap-1">
                  <Change label="Balance in the book" from={r.balance} to={r.balance} />
                  <Change label="Held apart" from={held} to={held + (ok ? n : 0)} />
                  <Change label="Free to use" from={free} to={free - (ok ? n : 0)} />
                  <span className="text-cap text-tk-ink-3">
                    The balance changes only when it is destroyed.
                  </span>
                </div>
              ) : (
                <span className="text-cap text-tk-ink-3">Choose the register to see.</span>
              )}
            </Side>
            <Side label={`Already held here · ${already.length}`}>
              <Related
                empty={
                  r ? "Nothing of this register is held apart." : "Choose a register to check."
                }
                rows={already.map((x) => ({
                  key: x.id,
                  title: `${units(x.qty)} · ${x.reason}`,
                  note: (
                    <>
                      Batch <Code>{x.batch}</Code> · since {x.since}
                    </>
                  ),
                  action: (
                    <Button
                      size="s"
                      tone="ghost"
                      disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
                      onClick={() => onDestroy(x.id)}
                    >
                      Destroy
                    </Button>
                  ),
                }))}
              />
              {already.some((x) => x.batch === batch) ? (
                <span className="text-cap text-tk-ink-2">
                  Batch {batch} is already held here. Add to it only if this is more of the same.
                </span>
              ) : null}
            </Side>
            <Side label="Then">
              <Stepper
                label="What happens to it"
                steps={[
                  { id: "a", label: "Set aside", state: "current" },
                  { id: "k", label: "Kept apart in the cupboard", state: "todo" },
                  {
                    id: "d",
                    label: "Destroyed with witnesses (from the signed rules)",
                    state: "todo",
                  },
                  { id: "l", label: "Register line written", state: "todo" },
                ]}
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Register"
          value={reg}
          onChange={(v) => {
            setReg(v);
            setPick("");
            setTyped("");
          }}
          placeholder="Choose the register"
          options={s.registers.map((x) => ({
            value: x.id,
            label: `${regTitle(x)} · ${x.balance} in the book · ${x.balance - cd.heldAt(x.med, x.place)} free`,
          }))}
        />
        <div className="grid gap-4 @md:grid-cols-2">
          <PickField
            label="Batch"
            value={pick}
            onChange={setPick}
            placeholder={r ? "Choose the batch" : "Choose the register first"}
            options={[
              ...known.map((b) => ({ value: b, label: b })),
              ...(r ? [{ value: OTHER_BATCH, label: "Another batch: type it" }] : []),
            ]}
          />
          {pick === OTHER_BATCH ? (
            <TextField
              label="Batch number"
              value={typed}
              onChange={setTyped}
              placeholder="e.g. PT-24-118"
            />
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Units</span>
          <Shake n={r && n > free ? n : 0} className="w-48">
            <NumberInput
              label="Units"
              value={qty}
              onChange={setQty}
              unit="units"
              min={1}
              max={free}
            />
          </Shake>
          <span className="text-cap text-tk-ink-3">
            {r
              ? n > free
                ? `Only ${units(free)} not already held`
                : `${units(free)} free of ${r.balance} in the book`
              : "Choose the register to see what is free"}
          </span>
        </div>
        <Group label="Why">
          <RadioGroup
            label="Why"
            value={why}
            onChange={setWhy}
            options={REASONS.map((x) => ({ value: x, label: x }))}
          />
        </Group>
        <Checkbox
          label="Sealed, labelled and kept apart in the cupboard"
          note="So it is not given by mistake while it waits"
          checked={sealed}
          onChange={(e) => setSealed(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

interface WitnessSlot {
  key: number;
  name: string | null;
}

function DestroyDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, inCharge } = usePharm();
  const all = s.cdDisposals ?? [];
  const x = all.find((y) => y.id === id) as CdDisposal;
  const lots = all.filter((y) => y.state === "held" && y.place === x.place);
  const [chosen, setChosen] = useState<string[]>([id]);
  const [method, setMethod] = useState<Method>(METHODS[0]);
  const [cert, setCert] = useState("");
  const [wits, setWits] = useState<WitnessSlot[]>([{ key: 1, name: null }]);
  const picked = lots.filter((y) => chosen.includes(y.id));
  const total = picked.reduce((n, y) => n + y.qty, 0);
  const names = wits.map((w) => w.name).filter((w): w is string => !!w);
  const dupWit = names.some((w, i) => names.indexOf(w) !== i);
  const certUsed = !!cert.trim() && all.some((y) => y.cert === cert.trim());
  const certLabel =
    method === "Destroyed on site"
      ? "Destruction certificate number"
      : "Supplier's certificate number";
  /* The register lines it will write, with running balances when two lots share a register. */
  const bal = new Map<string, { no: number; balance: number }>();
  const lines = picked.map((y) => {
    const r = s.registers.find((z) => z.med === y.med && z.place === y.place);
    const key = `${y.med}:${y.place}`;
    const at = bal.get(key) ?? { no: r?.entries.length ?? 0, balance: r?.balance ?? 0 };
    const next = { no: at.no + 1, balance: at.balance - y.qty };
    bal.set(key, next);
    return { y, no: next.no, from: at.balance, to: next.balance };
  });
  const recent = all.filter((y) => y.state === "destroyed" && y.place === x.place).slice(0, 3);
  const summary =
    picked.length === 1
      ? `${units(x.qty)} of ${medName(x.med)}`
      : `${picked.length} lots, ${units(total)}`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record destruction"
      description={`At ${placeName(x.place)}, in front of the witnesses. Each register line carries the certificate number.`}
      submit={picked.length > 1 ? `Sign and record ${picked.length} lots` : "Sign and record"}
      missing={
        !inCharge
          ? IN_CHARGE_ONLY
          : !picked.length
            ? "Choose what is being destroyed"
            : cert.trim().length < 3
              ? `Type the ${certLabel.toLowerCase()}`
              : certUsed
                ? "That certificate number is already on a destruction"
                : !wits[0]?.name
                  ? "Choose who is witnessing"
                  : wits.some((w) => !w.name)
                    ? "Finish or remove the extra witness"
                    : dupWit
                      ? "Each witness must be a different person"
                      : undefined
      }
      onSubmit={() => {
        const joined = names.join(", ");
        mut((d) => {
          for (const p of picked) {
            const y = d.cdDisposals!.find((z) => z.id === p.id)!;
            post(d, y.med, y.place, {
              type: "destroy",
              what: `${y.reason}: ${method.toLowerCase()}`,
              qtyIn: 0,
              qtyOut: y.qty,
              by: me,
              witness: joined,
              ref: cert.trim(),
              batch: y.batch,
            });
            y.state = "destroyed";
            y.done = `${NOW_AT} by ${me}`;
            y.cert = cert.trim();
            y.witness = joined;
            y.witnesses = names;
            y.method = method;
          }
        });
        say(
          `${method}: ${summary}. ${picked.length === 1 ? "The line is" : "The lines are"} in the register, certificate ${cert.trim()}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The destruction register entry"
        aside={
          <>
            <Side label="Destruction register entry">
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <Label>{CD_KIND.destroy}</Label>
                  {cert.trim() ? <Code>{cert.trim()}</Code> : null}
                </span>
                {lines.length ? (
                  lines.map((l) => (
                    <span key={l.y.id} className="flex flex-col">
                      <span className="font-medium">
                        {medName(l.y.med)} · {placeName(l.y.place)} · line {l.no}
                      </span>
                      <span className={cx("text-cap text-tk-ink-2", NUM)}>
                        Out {l.y.qty} · balance {l.from} → {l.to} · batch <Code>{l.y.batch}</Code>
                      </span>
                      <span className="text-cap text-tk-ink-3">
                        {l.y.reason}: {method.toLowerCase()}
                      </span>
                    </span>
                  ))
                ) : (
                  <span className="text-cap text-tk-ink-3">Nothing chosen</span>
                )}
                <span className="text-cap text-tk-ink-3">
                  Signed by {me}, {NOW_AT} · witness{names.length === 1 ? "" : "es"}{" "}
                  {names.length ? names.join(", ") : "not approved yet"}
                </span>
              </Inset>
            </Side>
            <Side label={`Destroyed here before · ${recent.length}`}>
              <Related
                empty="Nothing destroyed at this place yet."
                rows={recent.map((y) => ({
                  key: y.id,
                  title: `${medName(y.med)} · ${units(y.qty)}`,
                  note: (
                    <>
                      <Code>{y.cert}</Code> · {y.done}
                    </>
                  ),
                }))}
              />
              {certUsed ? (
                <span className="text-cap text-tk-ink-2">
                  {cert.trim()} is already on a destruction. Check the number on the certificate.
                </span>
              ) : null}
            </Side>
            <Side label="Then">
              <Stepper
                label="What happens to the destruction"
                steps={[
                  { id: "h", label: "Held apart", state: "done" },
                  {
                    id: "w",
                    label: "Witnesses approve",
                    state: wits.every((w) => w.name) ? "done" : "current",
                  },
                  {
                    id: "s",
                    label: "You sign",
                    state: wits.every((w) => w.name) ? "current" : "todo",
                  },
                  { id: "l", label: "Register lines written", state: "todo" },
                ]}
              />
            </Side>
          </>
        }
      >
        <Group label={`What is being destroyed · held at ${placeName(x.place)}`}>
          <div className="flex flex-col gap-2">
            {lots.map((y) => (
              <Checkbox
                key={y.id}
                label={`${medName(y.med)} · ${units(y.qty)} · batch ${y.batch}`}
                note={`${y.reason} · held since ${y.since} by ${y.by}`}
                checked={chosen.includes(y.id)}
                onChange={(e) =>
                  setChosen((c) => (e.target.checked ? [...c, y.id] : c.filter((v) => v !== y.id)))
                }
              />
            ))}
          </div>
        </Group>
        <Group label="How">
          <Segments
            label="How"
            value={method}
            onChange={setMethod}
            options={METHODS.map((m) => ({ value: m, label: m }))}
          />
        </Group>
        <TextField
          label={certLabel}
          value={cert}
          onChange={setCert}
          placeholder="e.g. DC-2026-015"
        />
        <div className="flex flex-col gap-3">
          <p className="text-cap text-tk-ink-2 m-0 max-w-[65ch]">
            {WITNESS_RULE} Add each witness who is present.
          </p>
          {wits.map((w, i) => (
            <div key={w.key} className="flex flex-col gap-1">
              <WitnessStep
                what={`Destroying ${summary}`}
                value={w.name}
                onChange={(name) =>
                  setWits((ws) => ws.map((v) => (v.key === w.key ? { ...v, name } : v)))
                }
              />
              {i > 0 ? (
                <span>
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => setWits((ws) => ws.filter((v) => v.key !== w.key))}
                  >
                    Remove this witness
                  </Button>
                </span>
              ) : null}
            </div>
          ))}
          <span>
            <Button
              size="s"
              onClick={() =>
                setWits((ws) => [...ws, { key: Math.max(...ws.map((v) => v.key)) + 1, name: null }])
              }
            >
              Add another witness
            </Button>
          </span>
        </div>
      </DialogCols>
    </FormDialog>
  );
}
