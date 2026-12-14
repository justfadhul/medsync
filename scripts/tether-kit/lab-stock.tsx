/**
 * Reagents and stock (live: /lab/quality?tab=stock, with order and receive; equipment is in lab-equipment.tsx),
 * from docs/lab/tether-desk/STOCK-RESEARCH.md: a sortable, filtered table of items with AMC, months of stock, min
 * and max from the MoH EMHS Manual 2023, the next expiry (FEFO) and status; one item's lots, stock card and use;
 * issue, count, accept, quarantine, redistribution; order requests and deliveries (lab-stock-deliver.tsx); losses
 * and stock-outs.
 */
import type {
  BinRow,
  LabState,
  Lot,
  LotState,
  StockFlag,
  StockItem,
  StockLevels,
  StockOrder,
} from "./lab-data";
import { useState } from "react";
import { PackageCheckIcon, PackageMinusIcon, PackageXIcon, TimerIcon } from "lucide-react";

import {
  BarChart,
  Button,
  Checkbox,
  Code,
  cx,
  DataTable,
  FOCUS,
  Input,
  NUM,
  ONE_LINE,
  SearchField,
  Segments,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, PickField, TextField, Views } from "./desk-frame";
import {
  CARD,
  Change,
  DialogCols,
  Figures,
  FilterChip,
  PeekFacts,
  PeekHead,
  Related,
  Side,
} from "./desk-parts";
import {
  HELD_LOT,
  LEAD_ONLY,
  log,
  LOT_WORD,
  NOW,
  stockOf,
  STORE_WORD,
  SUPPLIER_WORD,
  test,
  USABLE_LOT,
  useLab,
} from "./lab-data";
import { byLine, opts, reasonOf, Recorded } from "./lab-parts";
import { OrderDialog, ReceiveDialog } from "./lab-stock-deliver";
import {
  CostView,
  itemFacts,
  OpenLotTag,
  openNote,
  OpenWarnTag,
  ReconView,
  ReportView,
  StockXDialogs,
  TraceView,
} from "./lab-stock-views";
import { reconOf, resultsOf } from "./lab-stock-x";

/* ─── Stock ───────────────────────────────────────────────────────────────────────────────────────── */

const FLAG_WORD: Record<StockFlag, string> = {
  out: "Stock-out",
  eop: "Order now",
  min: "Below min",
  over: "Above max",
  expiring: "Expiring",
  held: "Lot held",
  excursion: "Temperature excursion",
};
/** Stock state takes an icon, a word and amber; a held lot or overstock is workflow, a neutral tag. */
const FLAG_STATE: StockFlag[] = ["out", "eop", "min", "expiring", "excursion"];

export function StockFlags({ flags }: { flags: readonly StockFlag[] }) {
  if (!flags.length) return <span className="text-cap text-tk-ink-3">Between min and max</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((f) =>
        FLAG_STATE.includes(f) ? (
          <StatusTag key={f} tone="caution">
            {FLAG_WORD[f]}
          </StatusTag>
        ) : (
          <Tag key={f}>{FLAG_WORD[f]}</Tag>
        ),
      )}
    </span>
  );
}

type Bench = "chem" | "haem" | "general";
const BENCH_OF: Record<Bench, string> = {
  chem: "Chemistry",
  haem: "Haematology",
  general: "General",
};
export const benchOf = (it: StockItem): Bench => {
  const sec = it.for.length ? test(it.for[0]!).section : null;
  return sec === "chem" || sec === "haem" ? sec : "general";
};
/** "Friday 4 December" in a table cell: "4 Dec". */
const shortDay = (day: string) =>
  day.replace(/^[A-Z][a-z]+day /, "").replace(/ ([A-Z][a-z]{2})[a-z]+/, " $1");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A sample day ("Friday 4 December", "today 10:40") as a number that sorts; none sorts first. */
const dayKey = (day?: string) => {
  if (!day) return -1;
  if (day.startsWith("today")) return 9999;
  const m = /(\d+) ([A-Z][a-z]{2})/.exec(day);
  return m ? MON.indexOf(m[2]!) * 100 + Number(m[1]) : 0;
};
/** Months and AMC to one decimal; a whole number stays whole. */
export const dec = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));

type Only = "" | "order" | "min" | "expiring" | "held" | "cold" | "excursion" | "over";
const ONLY_WORD: Record<Exclude<Only, "">, string> = {
  order: "Order now",
  min: "Below min",
  expiring: "Expiring in 3 months",
  held: "Held or quarantined",
  cold: "Cold chain",
  excursion: "Temperature excursion",
  over: "Above max",
};
const matches = (k: Only, it: StockItem, lv: StockLevels) =>
  k === ""
    ? true
    : k === "order"
      ? lv.flags.includes("out") || lv.flags.includes("eop")
      : k === "min"
        ? lv.flags.some((f) => f === "out" || f === "eop" || f === "min")
        : k === "cold"
          ? it.store !== "cool"
          : lv.flags.includes(k);

type StockView = "items" | "orders" | "losses" | "trace" | "recon" | "cost" | "report";
const MORE_VIEWS: StockView[] = ["trace", "recon", "cost", "report"];

export function StockPage() {
  const { s, view, setView } = useLab();
  const raw = view("stock", "items");
  const v: StockView =
    raw === "orders" || raw === "losses" || MORE_VIEWS.includes(raw as StockView)
      ? (raw as StockView)
      : "items";
  const open = s.orders.filter((o) => o.state !== "received");
  const losses = s.items.flatMap((i) => i.bin.filter((b) => b.kind === "loss"));
  return (
    <>
      <Views<StockView>
        label="Stock views"
        value={v}
        onChange={(x) => setView("stock", x)}
        tabs={[
          { value: "items", label: "Items", count: s.items.length },
          { value: "orders", label: "Orders and deliveries", count: open.length },
          { value: "losses", label: "Losses and stock-outs", count: losses.length },
          {
            value: "trace",
            label: "Traceability",
            count: Object.keys(s.stockx.recalls).length || undefined,
          },
          {
            value: "recon",
            label: "Tests against kits",
            count:
              s.items.filter((i) => reconOf(s, i)?.flagged && !s.stockx.explained[i.id]).length ||
              undefined,
          },
          { value: "cost", label: "Cost" },
          { value: "report", label: "Monthly report" },
        ]}
      />
      {v === "trace" ? (
        <TraceView />
      ) : v === "recon" ? (
        <ReconView />
      ) : v === "cost" ? (
        <CostView />
      ) : v === "report" ? (
        <ReportView />
      ) : v === "orders" ? (
        <StockOrders />
      ) : v === "losses" ? (
        <StockLosses />
      ) : (
        <StockItems accept={raw === "accept"} />
      )}
    </>
  );
}

function StockItems({ accept }: { accept: boolean }) {
  const { s, setAsk } = useLab();
  const [only, setOnly] = useState<Only>(accept ? "held" : "");
  const [bench, setBench] = useState<Bench | "">("");
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const all = s.items.map((it) => ({ it, lv: stockOf(s, it) }));
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    ({ it, lv }) =>
      matches(only, it, lv) &&
      (!bench || benchOf(it) === bench) &&
      (!needle ||
        it.name.toLowerCase().includes(needle) ||
        lv.lots.some((l) => l.lot.toLowerCase().includes(needle))),
  );
  const n = (k: Only) => all.filter(({ it, lv }) => matches(k, it, lv)).length;
  const flip = (k: Only) => setOnly(only === k ? "" : k);
  const p = s.stockPolicy;
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Order now",
            value: n("order"),
            note: "Out, or under the emergency order point",
            icon: PackageXIcon,
            open: () => flip("order"),
            on: only === "order",
          },
          {
            label: "Below min",
            value: n("min"),
            note: `Under ${p.min} months of stock`,
            icon: PackageMinusIcon,
            open: () => flip("min"),
            on: only === "min",
          },
          {
            label: "Expiring in 3 months",
            value: n("expiring"),
            note: "Issue first, or redistribute",
            icon: TimerIcon,
            open: () => flip("expiring"),
            on: only === "expiring",
          },
          {
            label: "Lots held",
            value: s.lots.filter((l) => HELD_LOT.includes(l.state)).length,
            note: "Not usable until accepted",
            icon: PackageCheckIcon,
            open: () => flip("held"),
            on: only === "held",
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchField
              label="Find an item or a lot number"
              placeholder="Find an item or a lot number"
              value={q}
              onChange={setQ}
              className="min-w-0 flex-1 basis-56"
            />
            <span className="flex flex-wrap gap-1" role="group" aria-label="Section">
              {(Object.keys(BENCH_OF) as Bench[]).map((b) => (
                <FilterChip
                  key={b}
                  label={BENCH_OF[b]}
                  n={all.filter(({ it }) => benchOf(it) === b).length}
                  on={bench === b}
                  onClick={() => setBench(bench === b ? "" : b)}
                />
              ))}
            </span>
          </div>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Status">
            {(Object.keys(ONLY_WORD) as Exclude<Only, "">[]).map((k) => (
              <FilterChip
                key={k}
                label={ONLY_WORD[k]}
                n={n(k)}
                on={only === k}
                onClick={() => flip(k)}
              />
            ))}
          </span>
        </div>
        <DataTable<{ it: StockItem; lv: StockLevels }>
          label="Reagents and stock"
          rows={rows}
          rowKey={(r) => r.it.id}
          onRow={(r) => setAsk({ kind: "stock_item", item: r.it.id })}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
              Nothing matches. Clear the search or a filter.
            </p>
          }
          selection={{
            selected: chosen,
            onChange: setChosen,
            bulk: (ids) => (
              <>
                <Button size="s" onClick={() => setAsk({ kind: "order", items: ids })}>
                  Ask for a delivery
                </Button>
                <Button size="s" onClick={() => setAsk({ kind: "count", items: ids })}>
                  Count
                </Button>
              </>
            ),
            words: {
              all: "Choose every item shown",
              row: (k) => `Choose ${s.items.find((i) => i.id === k)?.name ?? k}`,
              chosen: (c) => `${c} chosen`,
              clear: "Clear",
            },
          }}
          columns={[
            {
              key: "item",
              head: "Item",
              primary: true,
              width: "26%",
              sort: (a, b) => a.it.name.localeCompare(b.it.name),
              cell: ({ it }) => (
                <span className="flex min-w-0 flex-col py-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAsk({ kind: "stock_item", item: it.id });
                    }}
                    className={cx(
                      "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    {it.name}
                  </button>
                  <span className="text-cap text-tk-ink-3">
                    {KIND_ONE[it.kind]} · {BENCH_OF[benchOf(it)]}
                    {it.store !== "cool" ? ` · ${STORE_SHORT[it.store]}` : ""}
                  </span>
                </span>
              ),
            },
            {
              key: "hand",
              head: "On hand",
              align: "right",
              sort: (a, b) => a.lv.onHand - b.lv.onHand,
              cell: ({ it, lv }) => (
                <span className="inline-flex flex-col items-start @xl:items-end">
                  <span className="text-tk-ink font-semibold">
                    {lv.onHand}{" "}
                    <span className="text-cap text-tk-ink-3 font-normal">{it.unit}</span>
                  </span>
                  {lv.tests !== null ? (
                    <span className={cx("text-cap text-tk-ink-3", ONE_LINE)}>
                      about {lv.tests} tests
                    </span>
                  ) : null}
                </span>
              ),
            },
            {
              key: "amc",
              head: "AMC",
              align: "right",
              sort: (a, b) => a.lv.amc - b.lv.amc,
              cell: ({ lv }) => (lv.amc ? dec(Math.round(lv.amc * 10) / 10) : "No use"),
            },
            {
              key: "mos",
              head: "Months",
              align: "right",
              sort: (a, b) => (a.lv.months ?? 99) - (b.lv.months ?? 99),
              cell: ({ lv }) =>
                lv.months === null ? "No use" : lv.months ? lv.months.toFixed(1) : "0",
            },
            {
              key: "minmax",
              head: "Min–max",
              width: "6rem",
              align: "right",
              sort: (a, b) => a.lv.minQ - b.lv.minQ,
              cell: ({ lv }) => (lv.amc ? `${lv.minQ}–${lv.maxQ}` : "Not set"),
            },
            {
              key: "exp",
              head: "Next expiry",
              sort: (a, b) => (a.lv.next?.months ?? 99) - (b.lv.next?.months ?? 99),
              cell: ({ lv }) =>
                lv.next ? (
                  <span className="flex flex-col">
                    <span className={ONE_LINE}>{shortDay(lv.next.expires)}</span>
                    <span className="text-cap text-tk-ink-3">
                      <Code>{lv.next.lot}</Code>
                    </span>
                  </span>
                ) : (
                  <span className="text-tk-ink-3">Nothing usable</span>
                ),
            },
            {
              key: "lots",
              head: "Lots",
              align: "right",
              sort: (a, b) => a.lv.lots.length - b.lv.lots.length,
              cell: ({ lv }) => lv.lots.length,
            },
            {
              key: "count",
              head: "Last count",
              sort: (a, b) => dayKey(a.it.lastCount?.at) - dayKey(b.it.lastCount?.at),
              cell: ({ it }) =>
                it.lastCount ? (
                  <span className={ONE_LINE}>{shortDay(it.lastCount.at)}</span>
                ) : (
                  <span className="text-tk-ink-3">Not counted</span>
                ),
            },
            {
              key: "status",
              head: "Status",
              sort: (a, b) => rank(a.lv) - rank(b.lv),
              cell: ({ it, lv }) => (
                <span className="flex flex-wrap gap-1">
                  <StockFlags flags={lv.flags} />
                  <OpenWarnTag it={it} />
                </span>
              ),
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          AMC adjusted for days out of stock; min {p.min} and max {p.max} months (MoH EMHS Manual
          2023). Emergency order point {p.eop} month: the lab&apos;s own setting. Sample figures.
        </p>
      </div>
    </>
  );
}

const STORE_SHORT = { cool: "", cold: "2–8 °C", frozen: "frozen" } as const;
const KIND_ONE: Record<StockItem["kind"], string> = {
  reagent: "Reagent",
  control: "Control",
  calibrator: "Calibrator",
  consumable: "Consumable",
};
const FLAG_RANK: StockFlag[] = ["out", "eop", "min", "excursion", "expiring", "held", "over"];
const rank = (lv: StockLevels) => {
  const r = lv.flags.map((f) => FLAG_RANK.indexOf(f));
  return r.length ? Math.min(...r) : FLAG_RANK.length;
};

const ORDER_WORD: Record<StockOrder["state"], string> = {
  sent: "Sent",
  part: "Part received",
  received: "Received",
};

function StockOrders() {
  const { s, setAsk } = useLab();
  const name = (id: string) => s.items.find((i) => i.id === id)?.name ?? id;
  const p = s.stockPolicy;
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <p className="text-cap text-tk-ink-2 border-tk-line m-0 border-b px-3 py-2">
        Cycle {p.cycle} · next routine order due {p.nextOrder} (sample date)
      </p>
      <DataTable<StockOrder>
        label="Order requests"
        rows={s.orders}
        rowKey={(o) => o.id}
        empty={<p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">No requests yet.</p>}
        columns={[
          {
            key: "id",
            head: "Request",
            primary: true,
            cell: (o) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink flex flex-wrap items-center gap-1.5">
                  <Code>{o.id}</Code>
                  {o.urgency === "emergency" ? <Tag state="doing">Emergency</Tag> : null}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {o.at} · {o.by}
                </span>
              </span>
            ),
          },
          {
            key: "sup",
            head: "From",
            cell: (o) =>
              o.supplier === "redistribution" && o.fromFacility
                ? o.fromFacility
                : SUPPLIER_WORD[o.supplier],
          },
          {
            key: "lines",
            head: "Lines",
            cell: (o) => (
              <span className="flex flex-col">
                {o.lines.map((l) => {
                  const got = o.got[l.item] ?? 0;
                  return (
                    <span key={l.item}>
                      {name(l.item)} · {got ? `${got} of ${l.qty}` : l.qty}
                    </span>
                  );
                })}
              </span>
            ),
          },
          {
            key: "state",
            head: "State",
            cell: (o) => (
              <span className="flex flex-wrap items-center gap-1.5">
                <Tag
                  state={o.state === "received" ? "done" : o.state === "part" ? "doing" : "todo"}
                >
                  {ORDER_WORD[o.state]}
                </Tag>
                {o.notes.length ? (
                  <span className="text-cap text-tk-ink-3">{o.notes.join(", ")}</span>
                ) : null}
              </span>
            ),
          },
          {
            key: "act",
            head: "",
            align: "right",
            cell: (o) =>
              o.state === "received" ? null : (
                <Button size="s" onClick={() => setAsk({ kind: "stockin", order: o.id })}>
                  Receive
                </Button>
              ),
          },
        ]}
      />
    </div>
  );
}

const LOSS_WORD: Record<NonNullable<BinRow["why"]>, string> = {
  expired: "Expired",
  damaged: "Damaged",
  temperature: "Outside its storage band",
  other: "Other",
};

function StockLosses() {
  const { s, setAsk } = useLab();
  const losses = s.items.flatMap((it) =>
    it.bin
      .filter((b) => b.kind === "loss" || b.kind === "redistributed")
      .map((b) => ({ it, b, key: `${it.id}-${b.at}-${b.lot}-${b.qty}` })),
  );
  const outs = s.items
    .map((it) => ({ it, lv: stockOf(s, it) }))
    .filter(({ it, lv }) => it.daysOut > 0 || lv.flags.includes("out"));
  const short = s.items.flatMap((it) =>
    stockOf(s, it).expiring.map((l) => ({ it, l, lv: stockOf(s, it) })),
  );
  return (
    <div className="grid min-w-0 items-start gap-4 @4xl:grid-cols-2">
      <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Expiry and wastage">
        <span className="border-tk-line flex flex-wrap items-baseline justify-between gap-2 border-b px-3 py-2">
          <PeekHead>Losses and redistribution · this cycle</PeekHead>
          <span className="text-cap text-tk-ink-3">Expired and spoilt go on HMIS 088 monthly</span>
        </span>
        <DataTable<(typeof losses)[number]>
          label="Losses"
          rows={losses}
          rowKey={(r) => r.key}
          empty={<p className="text-ui text-tk-ink-3 m-0 px-3 py-6">No loss recorded.</p>}
          columns={[
            {
              key: "item",
              head: "Item",
              primary: true,
              width: "26%",
              cell: ({ it, b }) => (
                <span className="flex flex-col py-1">
                  <span className="text-tk-ink">{it.name}</span>
                  <span className="text-cap text-tk-ink-3">
                    {b.at} {b.lot ? <Code>{b.lot}</Code> : null}
                  </span>
                </span>
              ),
            },
            {
              key: "qty",
              head: "Quantity",
              align: "right",
              cell: ({ it, b }) => (
                <span className="inline-flex flex-col items-start @xl:items-end">
                  <span>
                    {Math.abs(b.qty)} {it.unit}
                  </span>
                  {it.testsPer ? (
                    <span className="text-cap text-tk-ink-3">
                      {Math.abs(b.qty) * it.testsPer} tests
                    </span>
                  ) : null}
                </span>
              ),
            },
            {
              key: "why",
              head: "Why",
              cell: ({ b }) =>
                b.kind === "redistributed"
                  ? `Redistributed${b.note ? `: ${b.note}` : ""}`
                  : b.why
                    ? LOSS_WORD[b.why]
                    : (b.note ?? "Not recorded"),
            },
          ]}
        />
      </section>
      <div className="flex min-w-0 flex-col gap-4">
        <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Stock-outs">
          <span className="border-tk-line border-b px-3 py-2">
            <PeekHead>Stock-outs · this cycle</PeekHead>
          </span>
          <Related
            empty="No day out of stock this cycle."
            rows={outs.map(({ it, lv }) => ({
              key: it.id,
              title: (
                <span className="flex flex-wrap items-center gap-2 px-3">
                  {it.name}
                  {lv.flags.includes("out") ? <StatusTag tone="caution">Out now</StatusTag> : null}
                </span>
              ),
              note: (
                <span className="px-3">{it.daysOut} days out of stock · AMC adjusted for them</span>
              ),
              action: (
                <span className="pr-3">
                  <Button size="s" onClick={() => setAsk({ kind: "order", items: [it.id] })}>
                    Ask
                  </Button>
                </span>
              ),
            }))}
          />
          <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
            While out: borrow from another lab or refer the samples (SLIPTA 7.15).
          </p>
        </section>
        <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Short-dated">
          <span className="border-tk-line border-b px-3 py-2">
            <PeekHead>Short-dated · expiring in {s.stockPolicy.short} months</PeekHead>
          </span>
          <Related
            empty="Nothing short-dated."
            rows={short.map(({ it, l, lv }) => {
              const left = Math.max(0, l.qty - Math.floor(lv.amc * l.months));
              return {
                key: l.id,
                title: (
                  <span className="px-3">
                    {it.name} · <Code>{l.lot}</Code> · {l.qty} {it.unit}
                  </span>
                ),
                note: (
                  <span className="px-3">
                    Expires {l.expires} ·{" "}
                    {left
                      ? `about ${left} left at expiry at this AMC`
                      : "used before expiry at this AMC"}
                  </span>
                ),
                action: left ? (
                  <span className="pr-3">
                    <Button size="s" onClick={() => setAsk({ kind: "redistribute", item: it.id })}>
                      Redistribute
                    </Button>
                  </span>
                ) : undefined,
              };
            })}
          />
        </section>
      </div>
    </div>
  );
}

/* ─── One item: lots, stock card, use, actions ───────────────────────────────────────────────────── */

const LOT_TAG: Record<LotState, "todo" | "doing" | "live" | "done"> = {
  received: "todo",
  in_acceptance: "doing",
  accepted: "live",
  in_use: "live",
  finished: "done",
  quarantined: "todo",
};
const BIN_WORD: Record<BinRow["kind"], string> = {
  received: "Received",
  issued: "Issued to the bench",
  loss: "Loss",
  count: "Physical count",
  redistributed: "Redistributed",
};
const MONTHS_BACK = ["July", "August", "September", "October", "November", "December"];

function StockItemDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me, lead, setAsk } = useLab();
  const it = s.items.find((x) => x.id === item)!;
  const lv = stockOf(s, it);
  const [tab, setTab] = useState<"lots" | "card" | "use">("lots");
  const all = s.lots.filter((l) => l.item === it.id).sort((a, b) => a.months - b.months);
  const quarantine = (l: Lot, on: boolean) => {
    mut((d) => {
      const x = d.lots.find((y) => y.id === l.id)!;
      x.state = on ? "quarantined" : "accepted";
      log(d, me, "Stock", on ? "Quarantined a lot" : "Released a lot from quarantine", l.lot);
    });
    say(on ? `${l.lot} quarantined. It cannot be issued.` : `${l.lot} released from quarantine.`);
  };
  return (
    <FormDialog open wide onClose={onClose} title={it.name} description={STORE_WORD[it.store]}>
      <StockFlags flags={lv.flags} />
      <PeekFacts
        items={[
          [
            "On hand, usable",
            `${lv.onHand} ${it.unit}${lv.tests !== null ? ` · about ${lv.tests} tests` : ""}`,
          ],
          ["AMC", lv.amc ? `${dec(Math.round(lv.amc * 10) / 10)} ${it.unit} a month` : "No use"],
          ["Months of stock", lv.months === null ? "No use" : lv.months.toFixed(1)],
          ["On order", lv.onOrder ? `${lv.onOrder} ${it.unit}` : "Nothing"],
          ["Min · max", lv.amc ? `${lv.minQ} · ${lv.maxQ} ${it.unit}` : "Not set"],
          ["Emergency order point", lv.amc ? `${lv.eopQ} ${it.unit}` : "Not set"],
          ["Issue first", lv.next ? `${lv.next.lot}, ${lv.next.expires}` : "Nothing usable"],
          ["Last count", it.lastCount ? `${it.lastCount.at} · ${it.lastCount.by}` : "Not counted"],
          ...itemFacts(s, it),
          [
            "In-use stability",
            s.stockx.inUse[it.id]
              ? `${s.stockx.inUse[it.id]!.days} days once opened · insert ${s.stockx.inUse[it.id]!.insert}`
              : "Not entered",
          ],
        ]}
      />
      {it.maxMonths ? (
        <span className="text-cap text-tk-ink-3">
          Max {it.maxMonths} months for a short shelf life: the lab&apos;s own setting.
        </span>
      ) : null}
      <Segments
        label="Item views"
        value={tab}
        onChange={setTab}
        options={[
          { value: "lots", label: `Lots · ${lv.lots.length}` },
          { value: "card", label: "Stock card" },
          { value: "use", label: "Use" },
        ]}
      />
      {tab === "lots" ? (
        <Related
          empty="No lot on hand."
          rows={all.map((l) => ({
            key: l.id,
            title: (
              <span className="flex flex-wrap items-center gap-2">
                <Code>{l.lot}</Code> · {l.qty} {it.unit} · expires {l.expires}
                <Tag state={LOT_TAG[l.state]}>{LOT_WORD[l.state]}</Tag>
                {l.excursion ? (
                  <StatusTag tone="caution">Arrived at {l.arrivalTemp}</StatusTag>
                ) : null}
                {USABLE_LOT.includes(l.state) && l.months <= s.stockPolicy.short ? (
                  <StatusTag tone="caution">Short-dated</StatusTag>
                ) : null}
                {l.state !== "finished" ? <OpenLotTag l={l} /> : null}
              </span>
            ),
            note:
              [
                l.receivedAt &&
                  `Received ${l.receivedAt}${l.receivedBy ? ` by ${l.receivedBy}` : ""}`,
                l.arrivalTemp && !l.excursion && `arrived at ${l.arrivalTemp}`,
                l.firstUse && `first used ${l.firstUse}`,
                l.outAt && `finished ${l.outAt}`,
                l.from,
                l.note,
                l.state !== "finished" && openNote(s, l),
                resultsOf(s, l).length && `${resultsOf(s, l).length} released results`,
              ]
                .filter(Boolean)
                .join(" · ") || undefined,
            action:
              l.state === "received" || l.state === "in_acceptance" ? (
                <Button size="s" onClick={() => setAsk({ kind: "accept", lot: l.id })}>
                  Accept
                </Button>
              ) : l.state === "quarantined" ? (
                <Button
                  size="s"
                  disabledReason={
                    !lead ? LEAD_ONLY : l.excursion ? "Arrived outside its band" : undefined
                  }
                  onClick={() => quarantine(l, false)}
                >
                  Release
                </Button>
              ) : USABLE_LOT.includes(l.state) ? (
                <span className="flex flex-wrap justify-end gap-1">
                  {!s.stockx.opened[l.id] && it.kind !== "consumable" ? (
                    <Button size="s" onClick={() => setAsk({ kind: "sx_open", lot: l.id })}>
                      Opened
                    </Button>
                  ) : null}
                  {it.kind !== "consumable" ? (
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => setAsk({ kind: "sx_trace", lot: l.id })}
                    >
                      Trace
                    </Button>
                  ) : null}
                  <Button size="s" tone="ghost" onClick={() => quarantine(l, true)}>
                    Quarantine
                  </Button>
                </span>
              ) : it.kind !== "consumable" ? (
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => setAsk({ kind: "sx_trace", lot: l.id })}
                >
                  Trace
                </Button>
              ) : undefined,
          }))}
        />
      ) : tab === "card" ? (
        <BinCard it={it} />
      ) : (
        <div className="flex flex-col gap-3">
          <BarChart
            label={`${it.name} issued a month`}
            unit={it.unit}
            bars={it.issued.map((v, i) => ({
              key: `${i}`,
              label: MONTHS_BACK[i] ?? `${i}`,
              value: v,
            }))}
          />
          <span className="text-cap text-tk-ink-2">
            AMC = {lv.used2} used in November and December × 30 ÷ (60 − {it.daysOut} days out of
            stock) = {lv.amc ? dec(Math.round(lv.amc * 10) / 10) : 0} {it.unit}
          </span>
          {lv.amc ? (
            <span className="text-cap text-tk-ink-2">
              Reorder level = AMC × min months = {dec(Math.round(lv.amc * 10) / 10)} ×{" "}
              {dec(lv.minM)} = {lv.minQ} {it.unit} (EMHS Manual 2023, table 9)
            </span>
          ) : null}
        </div>
      )}
      <span className="border-tk-line flex flex-wrap gap-1.5 border-t pt-3">
        <Button
          size="s"
          tone="primary"
          disabledReason={lv.next ? undefined : "No accepted lot to issue"}
          onClick={() => setAsk({ kind: "issue", item: it.id })}
        >
          Issue
        </Button>
        <Button size="s" onClick={() => setAsk({ kind: "order", items: [it.id] })}>
          Ask for a delivery
        </Button>
        <Button size="s" onClick={() => setAsk({ kind: "count", items: [it.id] })}>
          Count
        </Button>
        <Button
          size="s"
          tone="ghost"
          disabledReason={lv.onHand ? undefined : "Nothing usable to send"}
          onClick={() => setAsk({ kind: "redistribute", item: it.id })}
        >
          Send to another facility
        </Button>
        {it.kind !== "consumable" ? (
          <Button size="s" tone="ghost" onClick={() => setAsk({ kind: "sx_inuse", item: it.id })}>
            In-use stability
          </Button>
        ) : null}
      </span>
    </FormDialog>
  );
}

function BinCard({ it }: { it: StockItem }) {
  if (!it.bin.length) return <span className="text-cap text-tk-ink-3">No entry yet.</span>;
  return (
    <DataTable<BinRow & { i: number }>
      label={`${it.name} stock card`}
      rows={it.bin.map((b, i) => ({ ...b, i }))}
      rowKey={(b) => `${b.i}`}
      columns={[
        {
          key: "what",
          head: "Entry",
          primary: true,
          cell: (b) => (
            <span className="flex flex-col py-1">
              <span className="text-tk-ink">
                {BIN_WORD[b.kind]}
                {b.why ? `: ${LOSS_WORD[b.why].toLowerCase()}` : ""}
              </span>
              <span className="text-cap text-tk-ink-3">
                {b.at} · {b.by}
              </span>
            </span>
          ),
        },
        {
          key: "ref",
          head: "Lot · reference",
          cell: (b) => (
            <span className="flex flex-col">
              {b.lot ? <Code>{b.lot}</Code> : null}
              <span className="text-cap text-tk-ink-3">{b.ref ?? b.note ?? ""}</span>
            </span>
          ),
        },
        {
          key: "in",
          head: "In",
          align: "right",
          cell: (b) => (b.qty > 0 ? b.qty : ""),
        },
        {
          key: "out",
          head: "Out",
          align: "right",
          cell: (b) => (b.qty < 0 ? -b.qty : b.kind === "count" ? "Matched" : ""),
        },
        {
          key: "bal",
          head: "Balance",
          align: "right",
          cell: (b) => <span className="font-semibold">{b.balance}</span>,
        },
      ]}
    />
  );
}

/** A row for the stock card, its balance the physical count after the change. */
export function binPush(d: LabState, item: string, row: Omit<BinRow, "balance">) {
  const it = d.items.find((x) => x.id === item)!;
  const balance = d.lots
    .filter((l) => l.item === item && l.state !== "finished")
    .reduce((n, l) => n + l.qty, 0);
  it.bin.unshift({ ...row, balance });
}
const NOT_FIRST_WORD = {
  open: "This lot is already open",
  away: "The soonest lot is not to hand",
  run: "Keeps one lot through a run",
  other: "Another reason",
} as const;
type NotFirst = keyof typeof NOT_FIRST_WORD;
const BENCH_WORD = { chem: "Chemistry bench", haem: "Haematology bench" } as const;
type IssueTo = keyof typeof BENCH_WORD;

function IssueDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const it = s.items.find((x) => x.id === item)!;
  const lv = stockOf(s, it);
  const first = lv.next;
  const sections = [...new Set(it.for.map((t) => test(t).section))].filter(
    (x): x is IssueTo => x === "chem" || x === "haem",
  );
  const [lotId, setLotId] = useState(first?.id ?? "");
  const [qty, setQty] = useState("1");
  const [to, setTo] = useState<IssueTo | "">(sections.length === 1 ? sections[0]! : "");
  const [nf, setNf] = useState<NotFirst | "">("");
  const [why, setWhy] = useState("");
  const lot = s.lots.find((l) => l.id === lotId);
  const notFirst = !!lot && !!first && lot.id !== first.id;
  const nfWord = reasonOf(NOT_FIRST_WORD, nf, why);
  const usable = !!lot && USABLE_LOT.includes(lot.state);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Issue · ${it.name}`}
      description="To the bench, the soonest expiry first."
      submit="Issue"
      missing={
        !lot
          ? "Choose the lot"
          : !usable
            ? `This lot is ${LOT_WORD[lot.state].toLowerCase()}: it cannot be issued`
            : !(Number(qty) > 0) || Number(qty) > lot.qty
              ? `Between 1 and ${lot.qty}`
              : !to
                ? "Choose the bench"
                : notFirst && !nf
                  ? "Say why not the soonest expiry"
                  : notFirst && nf === "other" && why.trim().length < 4
                    ? "Describe the other reason"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.lots.find((y) => y.id === lotId)!;
          x.qty -= Number(qty);
          if (x.state === "accepted") x.state = "in_use";
          if (!x.firstUse) x.firstUse = NOW.day;
          if (x.qty === 0) {
            x.state = "finished";
            x.outAt = NOW.day;
          }
          const row = d.items.find((y) => y.id === it.id)!;
          row.issued[row.issued.length - 1] = (row.issued.at(-1) ?? 0) + Number(qty);
          binPush(d, it.id, {
            at: `today ${NOW.time}`,
            kind: "issued",
            qty: -Number(qty),
            lot: x.lot,
            ref: `To the ${BENCH_WORD[to as IssueTo].toLowerCase()}`,
            by: me,
          });
          log(
            d,
            me,
            "Stock",
            "Issued a lot",
            `${it.name} · lot ${x.lot} · ${qty} ${it.unit} · to the ${BENCH_WORD[to as IssueTo].toLowerCase()}${notFirst ? ` · not first expiry: ${nfWord}` : ""}`,
          );
        });
        say(`${qty} ${it.unit} issued from ${lot!.lot}. Results now carry this lot.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the issue will record"
        aside={
          lot ? (
            <>
              <Recorded
                head={`Issued · lot ${lot.lot}`}
                lines={[
                  `${qty} ${it.unit} to the ${to ? BENCH_WORD[to].toLowerCase() : "…"}`,
                  "Every result from now carries this lot in its snapshot",
                  notFirst && `Not first expiry: ${nfWord || "…"}`,
                  byLine(me),
                ]}
              />
              <Change
                label={`Lot ${lot.lot}`}
                from={lot.qty}
                to={Math.max(0, lot.qty - (Number(qty) || 0))}
              />
              {lv.onHand - (usable ? Number(qty) || 0 : 0) < lv.minQ ? (
                <span className="text-cap text-tk-ink-2">
                  Below min after this issue: ask for a delivery.
                </span>
              ) : null}
            </>
          ) : null
        }
      >
        <PickField
          label="Lot"
          value={lotId}
          onChange={setLotId}
          options={s.lots
            .filter((l) => l.item === item && l.state !== "finished")
            .map((l) => ({
              value: l.id,
              label: `${l.lot} · ${l.qty} · expires ${l.expires}${USABLE_LOT.includes(l.state) ? (l.id === first?.id ? " · soonest" : "") : ` · ${LOT_WORD[l.state].toLowerCase()}, cannot issue`}`,
            }))}
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many</span>
          <Input
            aria-label="How many"
            inputMode="numeric"
            unit={it.unit}
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
            className={cx("w-36", NUM)}
          />
        </div>
        <ChipPick<IssueTo>
          label="To"
          value={to}
          onChange={setTo}
          options={opts(BENCH_WORD).map((o) => ({
            ...o,
            disabledReason: sections.includes(o.value) ? undefined : "Not used on this bench",
          }))}
        />
        {notFirst ? (
          <>
            <ChipPick<NotFirst>
              label="Why not the soonest expiry"
              value={nf}
              onChange={setNf}
              options={opts(NOT_FIRST_WORD)}
              note={first ? `Soonest: ${first.lot}, expires ${first.expires}` : undefined}
            />
            {nf === "other" ? (
              <TextField label="The reason" value={why} onChange={setWhy} rows={2} />
            ) : null}
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const COUNT_WORD = {
  used: "Used, not issued",
  damaged: "Damaged or spilt",
  expired: "Expired, thrown away",
  found: "Found more",
  other: "Another reason",
} as const;
type CountWhy = keyof typeof COUNT_WORD;
const COUNT_LOSS: Partial<Record<CountWhy, BinRow["why"]>> = {
  damaged: "damaged",
  expired: "expired",
  other: "other",
};

function CountDialog({ items, onClose }: { items: string[]; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const its = items.map((id) => s.items.find((x) => x.id === id)!).filter(Boolean);
  const lots = s.lots.filter((l) => items.includes(l.item) && l.state !== "finished");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<CountWhy | "">("");
  const [note, setNote] = useState("");
  const why = reasonOf(COUNT_WORD, kind, note);
  const diff = lots.filter(
    (l) => counts[l.id] !== undefined && counts[l.id] !== "" && Number(counts[l.id]) !== l.qty,
  );
  const left = lots.filter((l) => !counts[l.id]).length;
  const unitOf = (id: string) => s.items.find((x) => x.id === id)!.unit;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={its.length === 1 ? `Count · ${its[0]!.name}` : `Count ${its.length} items`}
      description="Count what is on the shelf, lot by lot."
      submit="Record the count"
      missing={
        left
          ? `Count every lot: ${left} to go`
          : diff.length && !kind
            ? "Say why it differs"
            : diff.length && kind === "other" && note.trim().length < 4
              ? "Describe why it differs"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const it of its) {
            const mine = lots.filter((l) => l.item === it.id);
            let change = 0;
            for (const l of mine) {
              const x = d.lots.find((y) => y.id === l.id)!;
              change += Number(counts[l.id]) - x.qty;
              x.qty = Number(counts[l.id]);
            }
            binPush(d, it.id, {
              at: `today ${NOW.time}`,
              kind: change < 0 && kind && COUNT_LOSS[kind] ? "loss" : "count",
              qty: change,
              by: me,
              note: change ? why : undefined,
              why: change < 0 && kind ? COUNT_LOSS[kind] : undefined,
            });
            d.items.find((y) => y.id === it.id)!.lastCount = { at: `today ${NOW.time}`, by: me };
            log(
              d,
              me,
              "Stock",
              "Counted stock",
              `${it.name} · ${change ? `${change > 0 ? "+" : ""}${change}: ${why}` : "matches"}`,
            );
          }
        });
        say(diff.length ? "Counted and adjusted." : "Counted. It matches.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={
                diff.length
                  ? `${diff.length} lots differ`
                  : left
                    ? "Count to finish"
                    : "Count matches"
              }
              lines={[
                `${its.length} items, ${lots.length} lots`,
                diff.length && `Why: ${why || "…"}`,
                "A row on each stock card, and the last count",
                byLine(me),
              ]}
            />
            {diff.map((l) => (
              <Change key={l.id} label={`Lot ${l.lot}`} from={l.qty} to={Number(counts[l.id])} />
            ))}
          </>
        }
      >
        {its.map((it) => (
          <div key={it.id} className="flex flex-col gap-2">
            <span className="text-ui text-tk-ink font-semibold">
              {it.name}
              <span className="text-cap text-tk-ink-3 font-normal">
                {" "}
                · last count {it.lastCount ? it.lastCount.at : "not recorded"}
              </span>
            </span>
            {lots
              .filter((l) => l.item === it.id)
              .map((l) => (
                <div key={l.id} className="flex flex-wrap items-center gap-3">
                  <span className="text-ui text-tk-ink min-w-40 flex-1">
                    <Code>{l.lot}</Code>{" "}
                    <span className="text-cap text-tk-ink-3">
                      · {LOT_WORD[l.state].toLowerCase()} · card says {l.qty}
                    </span>
                  </span>
                  <Input
                    aria-label={`Counted, lot ${l.lot}`}
                    inputMode="numeric"
                    unit={unitOf(l.item)}
                    value={counts[l.id] ?? ""}
                    onChange={(e) =>
                      setCounts((x) => ({ ...x, [l.id]: e.target.value.replace(/\D/g, "") }))
                    }
                    className={cx("w-40", NUM)}
                  />
                </div>
              ))}
            {!lots.some((l) => l.item === it.id) ? (
              <span className="text-cap text-tk-ink-3">No lot on the shelf.</span>
            ) : null}
          </div>
        ))}
        {diff.length ? (
          <>
            <ChipPick<CountWhy>
              label="Why it differs"
              value={kind}
              onChange={setKind}
              options={opts(COUNT_WORD)}
            />
            <TextField
              label={kind === "other" ? "Why" : "Note"}
              optional={kind !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}
const LOT_REJECT_WORD = {
  qc: "QC failed on the new lot",
  pairs: "Comparison fails the plan",
  damaged: "Damaged in delivery",
  short: "Expires too soon to use",
  other: "Another reason",
} as const;
type LotReject = keyof typeof LOT_REJECT_WORD;

function AcceptDialog({ lotId, onClose }: { lotId: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const lot = s.lots.find((l) => l.id === lotId)!;
  const it = s.items.find((x) => x.id === lot.item)!;
  const current = s.lots.find((l) => l.item === lot.item && l.state === "in_use");
  const others = s.lots.filter(
    (l) => l.item === lot.item && l.id !== lot.id && l.state !== "finished",
  );
  const [pairs, setPairs] = useState(false);
  const [qc, setQc] = useState<"passed" | "failed" | "">("");
  const [verdict, setVerdict] = useState<"accept" | "reject" | "">("");
  const [kind, setKind] = useState<LotReject | "">("");
  const [note, setNote] = useState("");
  const why = reasonOf(LOT_REJECT_WORD, kind, note);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Accept a new lot · ${lot.lot}`}
      description="Before a new lot is used: compare it with the lot in use on the same specimens, and run QC on it."
      submit={verdict === "reject" ? "Reject the lot" : "Accept the lot"}
      missing={
        !verdict
          ? "Choose accept or reject"
          : verdict === "accept" && !pairs
            ? "Run the comparison first"
            : verdict === "accept" && !qc
              ? "Record QC on the new lot"
              : verdict === "accept" && qc === "failed"
                ? "QC failed on the new lot: reject it"
                : verdict === "reject" && !kind
                  ? "Choose why"
                  : verdict === "reject" && kind === "other" && note.trim().length < 4
                    ? "Describe why"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.lots.find((y) => y.id === lotId)!;
          x.state = verdict === "accept" ? "accepted" : "quarantined";
          x.note = verdict === "reject" ? `Rejected: ${why}` : undefined;
          if (verdict === "reject") {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `Lot rejected: ${it.name} ${lot.lot} (${why})`,
              source: "lot_rejected",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              actions: [],
            });
          }
          log(
            d,
            me,
            "Stock",
            verdict === "accept" ? "Accepted a lot" : "Rejected a lot",
            `${it.name} · ${lot.lot}${verdict === "reject" ? ` · ${why}` : ""}`,
          );
        });
        say(
          verdict === "accept"
            ? `${lot.lot} accepted. It can be issued.`
            : `${lot.lot} rejected and quarantined. A nonconformity is open.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What acceptance will record"
        aside={
          <>
            <Recorded
              head={
                verdict === "reject"
                  ? `Rejected · ${lot.lot}`
                  : verdict
                    ? `Accepted · ${lot.lot}`
                    : `Lot ${lot.lot}`
              }
              lines={[
                `${it.name} · ${lot.qty} ${it.unit} · expires ${lot.expires}`,
                lot.from && `From ${lot.from}`,
                current
                  ? `Compared with ${current.lot}, the lot in use`
                  : "No lot in use to compare with",
                `QC on the new lot: ${qc || "…"}`,
                verdict === "reject" && `Why: ${why || "…"}`,
                verdict === "reject" && "Quarantined, and a nonconformity opens",
                byLine(me),
              ]}
              after="The acceptance plan (how many specimens, which criterion) is the lead's, signed; the sample shows no criterion."
            />
            <Side label={`Other lots of this item · ${others.length}`}>
              <Related
                empty="No other lot."
                rows={others.map((l) => ({
                  key: l.id,
                  title: l.lot,
                  note: `${LOT_WORD[l.state]} · ${l.qty} ${it.unit} · expires ${l.expires}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <Checkbox
          label={
            current
              ? `Compared with lot ${current.lot} on the plan's specimens`
              : "Compared on the plan's specimens"
          }
          note="The plan's criterion judges the pairs"
          checked={pairs}
          onChange={(e) => setPairs(e.target.checked)}
        />
        <ChipPick
          label="QC on the new lot"
          value={qc}
          onChange={setQc}
          options={[
            { value: "passed", label: "Passed" },
            { value: "failed", label: "Failed" },
          ]}
        />
        <ChipPick
          label="Verdict"
          value={verdict}
          onChange={(v) => {
            setVerdict(v);
            if (v === "reject" && qc === "failed" && !kind) setKind("qc");
          }}
          options={[
            { value: "accept", label: "Accept" },
            { value: "reject", label: "Reject" },
          ]}
        />
        {verdict === "reject" ? (
          <>
            <ChipPick<LotReject>
              label="Why"
              value={kind}
              onChange={setKind}
              options={opts(LOT_REJECT_WORD)}
            />
            <TextField
              label={kind === "other" ? "Why" : "Note"}
              optional={kind !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const REDIST_WORD = {
  short: "Short-dated: will expire before use",
  over: "Above max",
  need: "Their stock-out",
} as const;
type Redist = keyof typeof REDIST_WORD;

/** EMHS Manual 2023, 19.2: the redistribution form and the requisition and issue voucher, signed by the DHO. */
function RedistributeDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const it = s.items.find((x) => x.id === item)!;
  const lv = stockOf(s, it);
  const usable = lv.lots.filter((l) => USABLE_LOT.includes(l.state) && l.qty > 0);
  const [lotId, setLotId] = useState(lv.expiring[0]?.id ?? usable[0]?.id ?? "");
  const lot = usable.find((l) => l.id === lotId);
  const spare = lot ? Math.max(0, lot.qty - Math.floor(lv.amc * lot.months)) : 0;
  const [qty, setQty] = useState(spare ? String(spare) : "");
  const [to, setTo] = useState("");
  const [why, setWhy] = useState<Redist | "">(
    lv.expiring.length ? "short" : lv.flags.includes("over") ? "over" : "",
  );
  const [form, setForm] = useState("");
  const n = Number(qty) || 0;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Send to another facility · ${it.name}`}
      description="Redistribution, through the DHO."
      submit="Record the redistribution"
      missing={
        !lot
          ? "Choose the lot"
          : !(n > 0) || n > lot.qty
            ? `Between 1 and ${lot.qty}`
            : to.trim().length < 3
              ? "Name the facility"
              : !why
                ? "Say why"
                : form.trim().length < 3
                  ? "Type the form number"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.lots.find((y) => y.id === lotId)!;
          x.qty -= n;
          if (x.qty === 0) {
            x.state = "finished";
            x.outAt = NOW.day;
          }
          binPush(d, it.id, {
            at: `today ${NOW.time}`,
            kind: "redistributed",
            qty: -n,
            lot: x.lot,
            ref: form.trim(),
            by: me,
            note: `to ${to.trim()}`,
          });
          log(
            d,
            me,
            "Stock",
            "Redistributed stock",
            `${it.name} · lot ${x.lot} · ${n} ${it.unit} to ${to.trim()} · ${REDIST_WORD[why as Redist]} · ${form.trim()}`,
          );
        });
        say(`${n} ${it.unit} recorded as sent to ${to.trim()}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Redistributed · ${it.name}`}
              lines={[
                `${n || "…"} ${it.unit} of lot ${lot?.lot ?? "…"} to ${to.trim() || "…"}`,
                why && REDIST_WORD[why],
                `Redistribution form ${form.trim() || "…"}, with the requisition and issue voucher`,
                "A loss or adjustment on the stock card",
                byLine(me),
              ]}
              after="The receiving facility confirms it can use it before expiry (EMHS Manual 2023, 19.1)."
            />
            <Change label="Usable on hand" from={lv.onHand} to={Math.max(0, lv.onHand - n)} />
          </>
        }
      >
        <PickField
          label="Lot"
          value={lotId}
          onChange={(v) => {
            setLotId(v);
            const l = usable.find((x) => x.id === v);
            const sp = l ? Math.max(0, l.qty - Math.floor(lv.amc * l.months)) : 0;
            setQty(sp ? String(sp) : "");
          }}
          options={usable.map((l) => ({
            value: l.id,
            label: `${l.lot} · ${l.qty} · expires ${l.expires}`,
          }))}
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many</span>
          <Input
            aria-label="How many"
            inputMode="numeric"
            unit={it.unit}
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
            className={cx("w-40", NUM)}
          />
          {lot ? (
            <span className="text-cap text-tk-ink-3">
              {spare
                ? `About ${spare} would be left at expiry at this AMC`
                : "All of it is used before expiry at this AMC"}
            </span>
          ) : null}
        </div>
        <TextField label="To" value={to} onChange={setTo} placeholder="The receiving facility" />
        <ChipPick<Redist> label="Why" value={why} onChange={setWhy} options={opts(REDIST_WORD)} />
        <TextField
          label="Redistribution form number"
          value={form}
          onChange={setForm}
          placeholder="As on the form"
        />
      </DialogCols>
    </FormDialog>
  );
}

export function StockDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "stock_item") return <StockItemDialog item={ask.item} onClose={close} />;
  if (ask.kind === "stockin") return <ReceiveDialog order={ask.order} onClose={close} />;
  if (ask.kind === "issue") return <IssueDialog item={ask.item} onClose={close} />;
  if (ask.kind === "count") return <CountDialog items={ask.items} onClose={close} />;
  if (ask.kind === "accept") return <AcceptDialog lotId={ask.lot} onClose={close} />;
  if (ask.kind === "order") return <OrderDialog items={ask.items} onClose={close} />;
  if (ask.kind === "redistribute") return <RedistributeDialog item={ask.item} onClose={close} />;
  if (ask.kind.startsWith("sx_")) return <StockXDialogs />;
  return null;
}
