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
  Shake,
  SwapText,
  Tag,
} from "@/components/tether-kit";
import {
  Details,
  FormDialog,
  Inset,
  Panel,
  Person,
  PickField,
  Quiet,
  Sub,
  TextField,
} from "./desk-frame";
import { CD_KIND, CD_NOW, CD_PRESCRIBERS, CD_WARD_STAFF, cdAt } from "./pharmacy-cd-seed";
import { med, medName, placeName, PTS, STAFF } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { Flag, FLAG_TEXT } from "./pharmacy-flags";
import { WitnessStep } from "./pharmacy-parts";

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
            "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5 whitespace-nowrap disabled:opacity-40",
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
function Csv({ name, head, rows }: { name: string; head: string[]; rows: (string | number)[][] }) {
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
      {ask?.kind === "aside" ? <SetAsideDialog onClose={() => setAsk(null)} /> : null}
      {ask?.kind === "destroy" ? <DestroyDialog id={ask.id} onClose={() => setAsk(null)} /> : null}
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
      aside="One register per medicine per place. The register is the ledger itself."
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
      <Quiet>
        Every line is a movement, so the balance cannot drift from the stock, and nothing can be
        deleted: a correction is a new signed line. The real register also records each dose and
        what was discarded from an opened ampoule; the preview counts units only.
      </Quiet>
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

function AllLines({ onOpen }: { onOpen: (reg: string) => void }) {
  const { s } = useCd();
  const [q, setQ] = useState("");
  const [type, setType] = useState<CdMove | "all">("all");
  const [place, setPlace] = useState<PlaceId | "">("");
  const [wit, setWit] = useState<WitFilter>("all");
  const [span, setSpan] = useState<Span>("all");
  const { sort, dir, onSort } = useSort<LineSort>("when", -1);
  const inSpan = (e: CdEntry) => span === "all" || (e.ts ?? 0) > CD_NOW - SPAN_MIN[span];
  const everything = s.registers.flatMap((r) => r.entries.map((e) => ({ r, e })));
  const all = everything.filter((x) => inSpan(x.e));
  const witTest: Record<WitFilter, (e: CdEntry) => boolean> = {
    all: () => true,
    none: (e) => !e.witness && e.type !== "open",
    paper: (e) => !!e.witness?.endsWith("(paper)"),
    late: (e) => !!e.entered || !!e.tags?.includes("Witness added late"),
  };
  const word = q.trim().toLowerCase();
  const base = all
    .filter((x) => !place || x.r.place === place)
    .filter((x) => witTest[wit](x.e))
    .filter(
      (x) =>
        !word ||
        [x.e.what, x.e.by, x.e.witness ?? "", x.e.ref ?? "", medName(x.r.med)]
          .join(" ")
          .toLowerCase()
          .includes(word),
    );
  const rows = base
    .filter((x) => type === "all" || x.e.type === type)
    .sort((a, b) => {
      const k =
        sort === "med"
          ? medName(a.r.med).localeCompare(medName(b.r.med))
          : sort === "place"
            ? CD_PLACES.indexOf(a.r.place) - CD_PLACES.indexOf(b.r.place)
            : tsOf(a.e) - tsOf(b.e);
      return (k || tsOf(a.e) - tsOf(b.e)) * dir;
    });
  const TYPES: CdMove[] = ["receive", "issue", "give", "handout", "return", "destroy", "adjust"];
  const cols: Col<LineSort>[] = [
    { head: "When", sort: "when" },
    { head: "Medicine", sort: "med" },
    { head: "Place", sort: "place" },
    { head: "Line" },
    { head: "In", right: true },
    { head: "Out", right: true },
    { head: "Balance", right: true },
    { head: "Signed" },
    { head: "Witness" },
    { head: "" },
  ];
  const clear = () => {
    setQ("");
    setPlace("");
    setWit("all");
    setType("all");
    setSpan("all");
  };
  const sumIn = rows.reduce((n, x) => n + x.e.qtyIn, 0);
  const sumOut = rows.reduce((n, x) => n + x.e.qtyOut, 0);
  return (
    <Panel
      title="All lines"
      count={rows.length}
      aside="Every register's lines in one list. Open a line's register to see it in book order."
    >
      <Toolbar>
        <Search label="Find a name or reference" value={q} onChange={setQ} />
        <span className="w-44">
          <PickField
            label="Place"
            value={place}
            onChange={setPlace}
            placeholder="All places"
            options={CD_PLACES.map((p) => ({ value: p, label: placeName(p) }))}
          />
        </span>
        <Chips
          label="Witness"
          value={wit}
          onChange={setWit}
          items={(
            [
              ["all", "Any witness"],
              ["none", "No witness"],
              ["paper", "On paper"],
              ["late", "Late"],
            ] as const
          ).map(([value, label]) => ({
            value,
            label,
            n: all.filter((x) => (!place || x.r.place === place) && witTest[value](x.e)).length,
          }))}
        />
      </Toolbar>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2.5">
        <Chips
          label="When"
          value={span}
          onChange={setSpan}
          items={(["day", "week", "month", "all"] as const).map((k) => ({
            value: k,
            label: SPAN_WORD[k],
            n: everything.filter((x) => k === "all" || (x.e.ts ?? 0) > CD_NOW - SPAN_MIN[k]).length,
          }))}
        />
        <span aria-hidden className="bg-tk-line h-5 w-px" />
        <Chips
          label="Kind of line"
          value={type}
          onChange={setType}
          items={[
            { value: "all" as const, label: "All", n: base.length },
            ...TYPES.map((t) => ({
              value: t,
              label: CD_KIND[t],
              n: base.filter((x) => x.e.type === t).length,
            })),
          ]}
        />
        <span className="ml-auto flex">
          <Csv
            name="cd-all-lines"
            head={[
              "When",
              "Medicine",
              "Place",
              "Line",
              "Kind",
              "Reference",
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
            {rows.map(({ r, e }) => (
              <tr key={`${r.id}-${e.no}`} className="border-tk-line hover:bg-tk-hover border-b">
                <td className={cx(TD, "whitespace-nowrap", NUM)}>{e.at}</td>
                <td className={TD}>{medName(r.med)}</td>
                <td className={cx(TD, "whitespace-nowrap")}>{placeName(r.place)}</td>
                <td className={cx(TD, "min-w-56")}>
                  <Two
                    a={e.what}
                    b={[e.kind, e.ref, e.entered ? `typed ${e.entered}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                </td>
                <td className={TDN}>{e.qtyIn || ""}</td>
                <td className={TDN}>{e.qtyOut || ""}</td>
                <td className={cx(TDN, "text-tk-ink font-medium")}>{e.balance}</td>
                <td className={TD}>
                  <Person name={e.by} />
                </td>
                <td className={TD}>
                  <WitnessCell e={e} />
                </td>
                <td className="px-2 py-1.5 text-right align-top whitespace-nowrap">
                  <Button size="s" tone="ghost" onClick={() => onOpen(r.id)}>
                    Open register
                  </Button>
                </td>
              </tr>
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
                  colSpan={4}
                  className={cx(TD, "text-cap text-tk-ink-2 text-left font-medium")}
                >
                  {rows.length} {rows.length === 1 ? "line" : "lines"} shown
                </th>
                <td className={cx(TDN, "text-tk-ink font-semibold")}>{sumIn || ""}</td>
                <td className={cx(TDN, "text-tk-ink font-semibold")}>{sumOut || ""}</td>
                <td colSpan={4} className={cx(TD, "text-cap text-tk-ink-3")}>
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

function FixTable({ onAct }: { onAct: (f: CdFlag) => void }) {
  const { s } = usePharm();
  const [k, setK] = useState<FlagKind | "all">("all");
  const [closed, setClosed] = useState(false);
  const pool = s.flags.filter((f) => (closed ? !!f.closed : !f.closed));
  const rows = pool
    .filter((f) => k === "all" || f.kind === k)
    .sort((a, b) => FLAG_ORDER.indexOf(a.kind) - FLAG_ORDER.indexOf(b.kind));
  const cols = ["Kind", "What", "Place", "Since", ""];
  return (
    <Panel
      title={closed ? "Closed" : "To fix"}
      count={rows.length}
      aside="Most serious first. Each one is closed by a signed action, never deleted."
      actions={
        <Button size="s" tone="ghost" onClick={() => setClosed((x) => !x)}>
          {closed ? "Show open" : `Show closed (${s.flags.filter((f) => f.closed).length})`}
        </Button>
      }
    >
      <Toolbar>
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
      </Toolbar>
      <div className={SCROLL}>
        <table className="w-full border-collapse">
          <caption className="sr-only">Controlled drugs: to fix</caption>
          <thead>
            <tr>
              {cols.map((h, i) => (
                <th key={h || i} scope="col" className={cx(TH, "text-left")}>
                  {h || <span className="sr-only">Action</span>}
                </th>
              ))}
            </tr>
          </thead>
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
                <td className={TD}>
                  <Two a={f.title} b={f.closed ?? f.meta} />
                </td>
                <td className={cx(TD, "whitespace-nowrap")}>
                  {f.place ? placeName(f.place) : "None"}
                </td>
                <td className={cx(TD, "whitespace-nowrap", NUM)}>
                  {f.ts != null ? cdAt(f.ts) : "Earlier"}
                </td>
                <td className="px-2 py-1.5 text-right align-top">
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
              <Empty cols={cols.length}>
                {closed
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

function ChecksView({ onCheck }: { onCheck: (p: PlaceId) => void }) {
  const cd = useCd();
  const { s } = cd;
  const [f, setF] = useState<CheckFilter>("all");
  const [p, setP] = useState<PlaceId | "">("");
  const [open, setOpen] = useState<string | null>(null);
  const hist = [...s.checks]
    .filter((c) => !p || c.place === p)
    .sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  const rows = hist.filter((c) => f === "all" || c.result === f);
  const WORD = { ok: "Matches", open: "Not matching", resolved: "Resolved" };
  return (
    <>
      <Panel title="Places" count={cd.places.length} aside="Always counted with a witness.">
        <div className={cx(SCROLL, "border-t-0")}>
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
              {cd.places.map((pl) => {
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
      <Panel title="Balance checks" count={rows.length} aside="A blind count, then the register.">
        <Toolbar>
          <span className="w-44">
            <PickField
              label="Place"
              value={p}
              onChange={setP}
              placeholder="All places"
              options={cd.places.map((x) => ({ value: x, label: placeName(x) }))}
            />
          </span>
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
        </Toolbar>
        <div className={SCROLL}>
          <table className="w-full border-collapse">
            <caption className="sr-only">Balance checks</caption>
            <thead>
              <tr>
                {["When", "Place", "Counted", "Result", "Signed", "Witness"].map((h) => (
                  <th key={h} scope="col" className={cx(TH, "text-left")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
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
              {rows.length === 0 ? <Empty cols={6}>No balance check matches.</Empty> : null}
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
  const word = q.trim().toLowerCase();
  const test = (r: CdReceipt) =>
    f === "all" ? true : f === "on_the_way" ? r.state === "on_the_way" : r.state !== "on_the_way";
  const rows = all
    .filter(test)
    .filter(
      (r) =>
        !word ||
        [r.ref, r.from, placeName(r.to), medName(r.med)].join(" ").toLowerCase().includes(word),
    );
  const cols = ["Sent", "Medicine", "From", "Into", "Kind", "Units", "Reference", "State", ""];
  return (
    <Panel
      title="Receipts into a register"
      count={rows.length}
      aside="Stock counts at a place only once it is entered there with a witness."
    >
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
            {rows.length === 0 ? <Empty cols={cols.length}>Nothing on the way.</Empty> : null}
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
  const rows = all.filter((x) => x.state === f);
  const returns = (s.cdReceipts ?? []).filter((r) => r.kind === "return");
  return (
    <>
      <Panel
        title="Held for destruction"
        count={all.filter((x) => x.state === "held").length}
        aside="Expired, damaged or returned stock is kept apart in the cupboard. It stays in the register until it is destroyed with a witness."
        actions={
          <Button size="s" onClick={onAside}>
            Set stock aside
          </Button>
        }
      >
        <Toolbar>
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
                <Empty cols={7}>
                  {f === "held" ? "Nothing held apart." : "Nothing destroyed yet."}
                </Empty>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel
        title="Returns to the store"
        count={returns.length}
        aside="Unused stock a ward sends back. It leaves the ward's register when sent and enters the store's when received."
      >
        <Tblish
          label="Returns to the store"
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

function Tblish({
  label,
  head,
  rows,
  right = [],
  empty,
}: {
  label: string;
  head: string[];
  rows: ReactNode[][];
  right?: number[];
  empty: string;
}) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={cx(TH, right.includes(i) ? "text-right" : "text-left")}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, j) => (
            <tr key={j} className="border-tk-line hover:bg-tk-hover border-b last:border-b-0">
              {r.map((c, i) => (
                <td key={i} className={right.includes(i) ? TDN : TD}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 ? <Empty cols={head.length}>{empty}</Empty> : null}
        </tbody>
      </table>
    </div>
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
      aside="Each one is checked against the paper register by the in-charge, then confirmed here."
    >
      <Tblish
        label="Paper witnesses"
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

function SetAsideDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const cd = useCd();
  const [reg, setReg] = useState("");
  const [qty, setQty] = useState("1");
  const [why, setWhy] = useState<(typeof REASONS)[number] | null>(null);
  const [batch, setBatch] = useState("");
  const r = s.registers.find((x) => x.id === reg);
  const free = r ? r.balance - cd.heldAt(r.med, r.place) : 0;
  const n = Number(qty);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Set stock aside for destruction"
      description="It stays in the register, kept apart in the cupboard, until it is destroyed with a witness."
      submit="Set aside"
      missing={
        !r
          ? "Choose the register"
          : !(n > 0)
            ? "Type the units"
            : n > free
              ? `Only ${units(free)} not already held`
              : !why
                ? "Choose why"
                : batch.trim().length < 3
                  ? "Type the batch"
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
            batch: batch.trim(),
            since: NOW_AT,
            by: me,
            state: "held",
          });
        });
        say(`${units(n)} of ${medName(r!.med)} held apart at ${placeName(r!.place)}.`);
        onClose();
      }}
    >
      <PickField
        label="Register"
        value={reg}
        onChange={setReg}
        placeholder="Choose the register"
        options={s.registers.map((x) => ({ value: x.id, label: `${regTitle(x)} · ${x.balance}` }))}
      />
      <Shake n={r && n > free ? n : 0} className="w-48">
        <NumberInput label="Units" value={qty} onChange={setQty} unit="units" min={1} max={free} />
      </Shake>
      {r && n > free ? (
        <span className="text-cap text-tk-ink-2">{`Only ${units(free)} not already held`}</span>
      ) : null}
      <RadioGroup
        label="Why"
        value={why}
        onChange={setWhy}
        options={REASONS.map((x) => ({ value: x, label: x }))}
      />
      <TextField label="Batch" value={batch} onChange={setBatch} placeholder="e.g. PT-24-118" />
    </FormDialog>
  );
}

function DestroyDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, inCharge } = usePharm();
  const x = (s.cdDisposals ?? []).find((y) => y.id === id) as CdDisposal;
  const [cert, setCert] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Record destruction"
      description="Destroyed on site in front of a witness. The register line carries the certificate number."
      submit="Sign and record"
      missing={
        !inCharge
          ? IN_CHARGE_ONLY
          : cert.trim().length < 3
            ? "Type the destruction certificate number"
            : !witness
              ? "Choose who is witnessing"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const y = d.cdDisposals!.find((z) => z.id === id)!;
          post(d, y.med, y.place, {
            type: "destroy",
            what: `${y.reason}: destroyed on site`,
            qtyIn: 0,
            qtyOut: y.qty,
            by: me,
            witness,
            ref: cert.trim(),
            batch: y.batch,
          });
          y.state = "destroyed";
          y.done = `${NOW_AT} by ${me}`;
          y.cert = cert.trim();
          y.witness = witness!;
        });
        say(`Destroyed: ${units(x.qty)} of ${medName(x.med)}. The line is in the register.`);
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">
          {medName(x.med)} · {units(x.qty)} · {placeName(x.place)}
        </span>
        <span className="text-cap text-tk-ink-3">
          {x.reason} · batch <Code>{x.batch}</Code> · held since {x.since}
        </span>
      </Inset>
      <TextField
        label="Destruction certificate number"
        value={cert}
        onChange={setCert}
        placeholder="e.g. DC-2026-015"
      />
      <WitnessStep
        what={`Destroying ${units(x.qty)} of ${medName(x.med)}`}
        value={witness}
        onChange={setWitness}
      />
    </FormDialog>
  );
}
