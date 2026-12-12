/**
 * Stock › Main store (real workspace: /pharmacy/store), after the canvas "Stock › Main store": the overview with
 * its figures and charts, then one section each for requisitions, top-up runs, dispatches, stock everywhere, place
 * balances, orders, put away, store stock, expiry, stock cards, counts, quarantine and losses, and store
 * conditions. Stock leaves on a voucher and counts at the place only once they confirm it. Status is a word, never
 * a colour alone. No strength, dose or storage limit is shown: room readings are recorded as in or out of range.
 */
import type { Delivery, PlaceId, Requisition } from "./pharmacy-data";
import type { CoverBand, MosState } from "./pharmacy-store-logic";
import type { Hue } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useState } from "react";

import {
  Button,
  Code,
  cx,
  FOCUS,
  HUE_DOT,
  Label,
  NUM,
  ProgressBar,
  Tag,
} from "@/components/tether-kit";
import { FormDialog, Line, Lines, Panel, PickField, Quiet, TextField, Views } from "./desk-frame";
import { medName, MEDS, NOW, placeName, STAFF } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { derive, INFO, ugx } from "./pharmacy-med-info";
import { MedName, WitnessStep } from "./pharmacy-parts";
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
const BAND_HUE: Record<CoverBand, Hue> = {
  none: "plum",
  week: "violet",
  month: "sky",
  plenty: "cyan",
};
const BANDS: CoverBand[] = ["none", "week", "month", "plenty"];
const MOS_TAG: Record<MosState, ReactNode> = {
  out: <Tag state="doing">Out</Tag>,
  short: <Tag>Short</Tag>,
  ok: <span>In range</span>,
  over: <Tag>Too much</Tag>,
  idle: <span className="text-tk-ink-3">Not moving</span>,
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
}: {
  label: string;
  head: string[];
  /** Column indexes that are numbers. */
  right?: number[];
  rows: { key: string; cells: ReactNode[] }[];
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-tk-sunk border-tk-line border-b">
          <tr>
            {head.map((h, i) => (
              <th
                key={h || i}
                scope="col"
                className={cx(
                  "text-cap text-tk-ink-3 px-4 py-2 font-medium whitespace-nowrap",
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
                    "text-ui text-tk-ink-2 px-4 py-2.5 align-top",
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
  open,
  children,
}: {
  title: string;
  sub: string;
  head?: { value: string; note: string };
  legend?: { label: string; hue: Hue }[];
  numbers: { cols: string[]; rows: (string | number)[][] };
  open?: { label: string; go: () => void };
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="border-tk-line rounded-panel flex min-w-0 flex-col gap-3 border p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-ui text-tk-ink m-0 font-semibold">{title}</h3>
          <span className="text-cap text-tk-ink-3 max-w-[60ch]">{sub}</span>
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
              <span aria-hidden className={cx("rounded-mark size-2", HUE_DOT[l.hue])} />
              {l.label}
            </span>
          ))}
        </div>
      ) : null}
      {children}
      <div className="flex flex-wrap items-start justify-between gap-2">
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
}: {
  label: string;
  /** 0 to 1 of the scale. */
  share: number;
  value: string;
  chip?: ReactNode;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="text-ui text-tk-ink truncate text-left">{label}</span>
      <span className="flex items-center gap-2">
        <span aria-hidden className="bg-tk-sunk rounded-mark block h-2 flex-1 overflow-hidden">
          <span
            className="bg-tk-accent-fill rounded-mark block h-full"
            style={{ width: `${Math.max(share > 0 ? 2 : 0, Math.min(100, share * 100))}%` }}
          />
        </span>
        <span className={cx("text-cap text-tk-ink-2 w-24 shrink-0 text-right", NUM)}>{value}</span>
      </span>
      <span className="flex justify-end">{chip}</span>
    </>
  );
  const grid = "grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_5.5rem] items-center gap-3 px-1 py-1";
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

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

export function StorePage() {
  const { s, mut, say, me, inCharge, go, view } = usePharm();
  const [sec, setSec] = useState<Section>(() =>
    view("store", "main") === "receive" ? "deliveries" : "home",
  );
  const [issue, setIssue] = useState<Requisition | null>(null);
  const [count, setCount] = useState<string | null>(null);
  const [start, setStart] = useState(false);
  const [counting, setCounting] = useState<Delivery | null>(null);
  const [receive, setReceive] = useState(false);
  const [adhoc, setAdhoc] = useState(false);
  const [loss, setLoss] = useState(false);
  const [reqId, setReqId] = useState<string | null>(null);
  const [cardMed, setCardMed] = useState("a");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [budget, setBudget] = useState("600000");
  const [expAct, setExpAct] = useState<Record<string, string>>({});
  const [quarAct, setQuarAct] = useState<Record<string, string>>({});
  const [quarWit, setQuarWit] = useState<Record<string, string>>({});
  const [shelf, setShelf] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<"all" | "medicine" | "health_supply">("all");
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
    { group: "", items: [{ v: "home", label: "Overview" }] },
    {
      group: "Send out",
      items: [
        { v: "req", label: "Requisitions", n: raised.length },
        { v: "runs", label: "Top-up runs", n: runsDue.length },
        { v: "disp", label: "Dispatches", n: wayReqs.length + wayV.length },
      ],
    },
    {
      group: "The places",
      items: [
        { v: "all", label: "Stock everywhere", n: low.length },
        { v: "books", label: "Place balances" },
      ],
    },
    {
      group: "Bring in",
      items: [
        { v: "order", label: "Orders", n: s.order.sent ? 0 : 1 },
        { v: "deliveries", label: "Deliveries", n: toCount.length },
        { v: "put", label: "Put away", n: toShelve.length },
      ],
    },
    {
      group: "Look after the stock",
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
  const flat = NAV.flatMap((g) => g.items);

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
  const tiles: { label: string; value: string; note: string; to: Section }[] = [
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
    },
    { label: "Store value", value: ugx(storeValue), note: "At the last cost", to: "health" },
    {
      label: "Expiring at risk",
      value: String(atRisk.length),
      note: "Batches that won't be used in time",
      to: "exp",
    },
  ];

  const coverChart = (
    <Chart
      title="Days of cover at each place"
      sub="Medicine lines at each place, counting what is on the way."
      legend={BANDS.map((b) => ({ label: BAND_WORD[b], hue: BAND_HUE[b] }))}
      numbers={{
        cols: ["Place", ...BANDS.map((b) => BAND_WORD[b])],
        rows: SUPPLIED.map((p) => [
          placeName(p),
          ...BANDS.map((b) => lines.filter((l) => l.place === p && l.band === b).length),
        ]),
      }}
      open={sec === "home" ? { label: "Stock everywhere", go: () => setSec("all") } : undefined}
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
              <span
                role="img"
                aria-label={`${placeName(p)}: ${BANDS.map((b) => `${mine.filter((l) => l.band === b).length} ${BAND_WORD[b]}`).join(", ")}`}
                className="flex h-6 gap-0.5"
              >
                {mine.length ? (
                  BANDS.map((b) => {
                    const n = mine.filter((l) => l.band === b).length;
                    return n ? (
                      <span
                        key={b}
                        title={`${n} ${n === 1 ? "line" : "lines"}: ${BAND_WORD[b]}`}
                        style={{ flexGrow: n }}
                        className={cx(
                          "text-cap text-tk-surface rounded-mark inline-flex min-w-6 basis-0 items-center justify-center font-medium",
                          NUM,
                          HUE_DOT[BAND_HUE[b]],
                        )}
                      >
                        {n}
                      </span>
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
      sub="Here ÷ use per month. Short is under 2, too much is over 6 (Rules, Ordering). Bars stop at 12. Click a line for its stock card."
      numbers={{
        cols: ["Medicine", "Months", "State"],
        rows: states.map((x) => [
          x.m.name,
          x.mos == null ? "No use" : x.mos.toFixed(1),
          MOS_WORD[x.st],
        ]),
      }}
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
              chip={x.st === "ok" ? null : MOS_TAG[x.st]}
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-ui text-tk-ink-2">
          <b className="text-tk-ink font-semibold">Main store</b> · {storeMeds.length} lines ·{" "}
          {ugx(storeValue)} on the shelves · as of {NOW.time}
        </span>
        <span className="flex flex-wrap gap-2">
          <Button size="s" onClick={() => setStart(true)}>
            Count a shelf
          </Button>
          <Button size="s" onClick={() => setAdhoc(true)}>
            Issue without a requisition
          </Button>
          <Button size="s" tone="primary" onClick={() => setReceive(true)}>
            Receive a delivery
          </Button>
        </span>
      </div>

      <nav
        aria-label="Store sections"
        className="hidden flex-wrap items-end gap-x-5 gap-y-2 @4xl:flex"
      >
        {NAV.map((g) => (
          <span key={g.group || "home"} className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-3 h-4">{g.group}</span>
            <span className="border-tk-line rounded-ctl inline-flex border p-0.5">
              {g.items.map((it) => (
                <button
                  key={it.v}
                  type="button"
                  aria-current={sec === it.v ? "page" : undefined}
                  onClick={() => setSec(it.v)}
                  className={cx(
                    "text-ui rounded-mark inline-flex items-center gap-1.5 px-2.5 py-1 whitespace-nowrap",
                    sec === it.v
                      ? "bg-tk-accent-tint text-tk-ink font-medium"
                      : "text-tk-ink-2 hover:bg-tk-hover",
                    FOCUS,
                  )}
                >
                  {it.label}
                  {it.n ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{it.n}</span> : null}
                </button>
              ))}
            </span>
          </span>
        ))}
      </nav>
      <div className="@4xl:hidden">
        <PickField
          label="Section"
          value={sec}
          onChange={setSec}
          options={flat.map((it) => ({
            value: it.v,
            label: it.n ? `${it.label} · ${it.n}` : it.label,
          }))}
        />
      </div>

      {/* ── Overview ── */}
      {sec === "home" ? (
        <>
          <div
            role="group"
            aria-label="Store at a glance"
            className="grid grid-cols-2 gap-3 @3xl:grid-cols-3 @6xl:grid-cols-6"
          >
            {tiles.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setSec(t.to)}
                className={cx(
                  "rounded-panel border-tk-line hover:bg-tk-hover flex flex-col gap-0.5 border p-3.5 text-left",
                  FOCUS,
                )}
              >
                <span className="text-cap text-tk-ink-3">{t.label}</span>
                <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{t.value}</span>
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
                  Stock everywhere →
                </Button>
              }
            >
              {low.length ? (
                <Lines label="Lines about to run out">
                  {low.slice(0, 3).map((l) => (
                    <Line
                      key={l.med + l.place}
                      title={`${placeName(l.place)} · ${medName(l.med)}`}
                      note={`${qty(l.have, l.med)} there${l.way ? ` · ${n0(l.way)} on the way` : ""} · ${l.days == null ? "no use recorded" : `${l.days} days of cover`}`}
                      action={
                        <Button size="s" onClick={() => sendNow(l.med, l.place)}>
                          Send now
                        </Button>
                      }
                    />
                  ))}
                </Lines>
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
                    "border-tk-line rounded-panel flex flex-col gap-0.5 border px-3.5 py-2.5 text-left",
                    sel.id === r.id
                      ? "border-tk-accent-line bg-tk-accent-tint"
                      : "hover:bg-tk-hover",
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
              <p className="text-cap text-tk-ink-3 m-0">
                Urgent first, then oldest. Places ask from their own Stock page; the store answers
                here.
              </p>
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
              <Quiet>
                Controlled lines need a witness, chosen when you issue. The place confirms receipt;
                until then the stock is on the way and counts nowhere twice.
              </Quiet>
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
        <Panel
          title="Top-up runs"
          aside="On its delivery day, each place is brought back to its top-up level (set on Medicines), less what is already on its way. Requisitions are for anything extra."
        >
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
          <Quiet>
            Controlled medicines are left off a run: they move with a witness. A line the store is
            out of shows what was wanted and goes on the next order.
          </Quiet>
        </Panel>
      ) : null}

      {/* ── Dispatches ── */}
      {sec === "disp" ? (
        <Panel
          title="Dispatches"
          count={wayReqs.length + wayV.length}
          aside="Everything that left the store or moved between places. It counts at the place only once they confirm it arrived, so nothing is counted twice while it is on the way."
        >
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
          <Panel
            title="About to run out"
            count={low.length}
            aside="7 days of cover or less, counting what is already on its way."
          >
            {low.length ? (
              <Lines label="Lines about to run out">
                {[...low]
                  .sort((a, b) => (a.days ?? 0) - (b.days ?? 0))
                  .map((l) => (
                    <Line
                      key={l.med + l.place}
                      lead={
                        <span className={cx("text-ui text-tk-ink w-14 font-semibold", NUM)}>
                          {l.days == null ? "0 d" : `${l.days} d`}
                        </span>
                      }
                      title={`${placeName(l.place)} · ${medName(l.med)}`}
                      note={`${qty(l.have, l.med)} there · top up to ${n0(l.level)}${l.way ? ` · ${n0(l.way)} on the way` : ""} · the store has ${n0(have(s, l.med, "store"))}`}
                      action={
                        <Button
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
                      }
                    />
                  ))}
              </Lines>
            ) : (
              <Quiet>No place is about to run out.</Quiet>
            )}
          </Panel>
          <Panel
            title="Stock everywhere"
            aside="Click a place's cell to send stock now. The immunisation clinic gets vaccines from the national programme, so it is not supplied from here."
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">Stock of every line at every place</caption>
                <thead className="bg-tk-sunk border-tk-line border-b">
                  <tr>
                    {["Medicine", "Main store", ...SUPPLIED.map(placeName)].map((h, i) => (
                      <th
                        key={h}
                        scope="col"
                        className={cx(
                          "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap",
                          i ? "text-right" : "text-left",
                        )}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {MEDS.map((m) => (
                    <tr key={m.id} className="border-tk-line border-b last:border-b-0">
                      <th scope="row" className="px-3 py-2 text-left font-normal">
                        <Two a={m.name} b={`counted per ${unit(m.id)}`} />
                      </th>
                      <td className={cx("text-ui text-tk-ink px-3 py-2 text-right", NUM)}>
                        {n0(have(s, m.id, "store"))}
                      </td>
                      {SUPPLIED.map((p) => {
                        const l = lines.find((x) => x.med === m.id && x.place === p);
                        if (!l)
                          return (
                            <td key={p} className="text-cap text-tk-ink-4 px-3 py-2 text-right">
                              Not kept
                            </td>
                          );
                        return (
                          <td key={p} className="px-1.5 py-1 text-right">
                            <button
                              type="button"
                              title={`${placeName(p)}: ${n0(l.have)} of ${n0(l.level)}${l.way ? `, ${n0(l.way)} on the way` : ""}. ${BAND_WORD[l.band]}.`}
                              onClick={() => sendNow(m.id, p)}
                              className={cx(
                                "hover:bg-tk-hover rounded-ctl inline-flex w-full flex-col items-end px-1.5 py-1",
                                FOCUS,
                              )}
                            >
                              <span
                                className={cx(
                                  "text-ui text-tk-ink inline-flex items-center gap-1.5 font-medium",
                                  NUM,
                                )}
                              >
                                <span
                                  aria-hidden
                                  className={cx("rounded-mark size-2", HUE_DOT[BAND_HUE[l.band]])}
                                />
                                {n0(l.have)}
                              </span>
                              <span className="text-cap text-tk-ink-3 whitespace-nowrap">
                                {BAND_WORD[l.band]}
                                {l.way ? ` · ${n0(l.way)} coming` : ""}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <div className="grid items-start gap-4 @4xl:grid-cols-2">
            <Panel
              title="Move between places"
              aside="Where one place has much more than it uses and another is short. The store arranges it on a transfer voucher."
            >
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
            <Panel
              title="Coming back to the store"
              aside="Short-dated or unused stock a place sends back, so it can be used elsewhere or returned for credit."
            >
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
        <Panel
          title="Do the places' books balance? · December"
          aside="Stock at the start, plus what the store sent, less what was dispensed or given, should equal what is on the shelf. The rest is unexplained. A large difference, or any controlled medicine, needs a case."
        >
          <Tbl
            label="Place balances"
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
                  gap > 0 ? <Tag key="g">{ugx(gap)}</Tag> : "UGX 0",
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
          aside="Check the boxes against the delivery note. No stock moves until it is received."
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
        <Panel
          title="Put away"
          count={toShelve.length}
          aside="Each batch goes to the shelf where its medicine already is, so a pick list can find it. Cold-chain lines first."
        >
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
          <Panel
            title="Store stock"
            count={states.length}
            aside="Months of stock = here ÷ use per month. Under 2 is short, over 6 is too much (Rules, Ordering)."
            actions={
              <Views
                label="What to show"
                value={kind}
                onChange={setKind}
                tabs={[
                  { value: "all", label: "All" },
                  { value: "medicine", label: "Medicines" },
                  { value: "health_supply", label: "Health supplies" },
                ]}
              />
            }
          >
            <Tbl
              label="Store stock"
              head={[
                "Item",
                "VEN",
                "Here",
                "Use a month",
                "Months of stock",
                "Last moved",
                "State",
              ]}
              right={[2, 3, 4]}
              rows={states
                .filter((x) => kind === "all" || INFO[x.m.id]?.type === kind)
                .map((x) => ({
                  key: x.m.id,
                  cells: [
                    <Button
                      key="n"
                      size="s"
                      tone="link"
                      onClick={() => {
                        setCardMed(x.m.id);
                        setSec("card");
                      }}
                    >
                      {x.m.name}
                    </Button>,
                    <Label key="v">{x.m.ven}</Label>,
                    qty(have(s, x.m.id, "store"), x.m.id),
                    n0(Math.round((INFO[x.m.id]?.usePerDay ?? 0) * 30)),
                    x.mos == null ? "No use" : x.mos.toFixed(1),
                    INFO[x.m.id]?.lastMovedDays
                      ? `${INFO[x.m.id]!.lastMovedDays} days ago`
                      : "Today",
                    MOS_TAG[x.st],
                  ],
                }))}
            />
          </Panel>
        </>
      ) : null}

      {/* ── Expiry ── */}
      {sec === "exp" ? (
        <Panel
          title="Expiring in the next 6 months"
          count={expiring.length}
          aside="Each batch is checked against how fast the store uses it. What won't be used in time can go where it will be, back to the supplier while it can still be credited, or out first."
        >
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
                      done ? <Tag state="done">{done}</Tag> : w > 0 ? <Tag>At risk</Tag> : undefined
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
          aside="A shelf at a time through the month, so month-end is a check, not a day lost. Counts are blind: the record shows only after you save. A large difference needs the in-charge's sign-off (Rules, Stock)."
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
          <Panel
            title={`Quarantine · ${ugx(quarOpen.reduce((n, q) => n + q.value, 0))}`}
            count={quarOpen.length}
            aside="Expired, recalled and rejected stock, kept apart. Nothing here can be issued. Each batch leaves one of two ways, and both are written off with their value."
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
                  l.by,
                ],
              }))}
              empty="No loss recorded this month."
            />
          </Panel>
        </>
      ) : null}

      {/* ── Store conditions ── */}
      {sec === "cond" ? (
        <div className="grid items-start gap-4 @4xl:grid-cols-2">
          <Panel
            title="Store room"
            aside="Read twice a day from the room thermometer and hygrometer. The limits are a signed rule; this demo records only whether a reading was in range."
          >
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
          <Panel
            title="Cold room"
            aside="Fridges, their sensors and excursions are on Immunisation, Fridges."
          >
            <Lines label="Cold room">
              <Line
                title="No cold-chain line is kept in the main store"
                note="When one is added on Set-up, Medicines, its fridge is listed here with its live reading."
                action={
                  <Button size="s" onClick={() => go("immunisation")}>
                    Open the fridges
                  </Button>
                }
              />
            </Lines>
          </Panel>
        </div>
      ) : null}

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
      {adhoc ? <AdhocDialog onClose={() => setAdhoc(false)} /> : null}
      {loss ? <LossDialog onClose={() => setLoss(false)} /> : null}
    </>
  );
}

/* ─── Orders ────────────────────────────────────────────────────────────────────────────────────────── */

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
        aside="Each line is filled up to the top of its range, less what is here and what is already on order. Use per month is the recent average. From Rules, Ordering."
        actions={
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
        }
      >
        <Tbl
          label="Order lines"
          head={[
            "Medicine",
            "VEN",
            "Use a month",
            "Here",
            "Months of stock",
            "Order",
            "Cost",
            "Why",
          ]}
          right={[2, 3, 4, 6]}
          rows={rows.map((r) => ({
            key: r.l.med,
            cells: [
              <Two key="n" a={r.m.name} b={`per ${unit(r.l.med)} · ${ugx(cost(r.l.med))} each`} />,
              <Label key="v">{r.m.ven}</Label>,
              n0(Math.round((INFO[r.l.med]?.usePerDay ?? 0) * 30)),
              n0(have(s, r.l.med, "store")),
              r.mos == null ? "No use" : r.mos.toFixed(1),
              <input
                key="q"
                inputMode="numeric"
                aria-label={`Order quantity, ${r.m.name}`}
                value={String(r.q)}
                disabled={sent}
                onChange={(e) =>
                  mut((d) => {
                    const x = d.order.lines.find((y) => y.med === r.l.med)!;
                    x.propose = Number(e.target.value.replace(/\D/g, "")) || 0;
                    x.cut = false;
                  })
                }
                className={cx(
                  "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink h-7 w-20 border px-2 text-right",
                  NUM,
                  FOCUS,
                )}
              />,
              ugx(r.cost),
              r.l.cut ? (
                <Tag key="w">Cut to fit the budget</Tag>
              ) : have(s, r.l.med, "store") === 0 ? (
                "Out of stock"
              ) : r.mos != null && r.mos < 2 ? (
                "Short"
              ) : (
                "Up to its range"
              ),
            ],
          }))}
        />
        <div className="border-tk-line flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
          <span className="flex flex-col">
            <b className={cx("text-ui text-tk-ink font-semibold", NUM)}>{ugx(total)}</b>
            <span className="text-cap text-tk-ink-3">
              {over
                ? `${ugx(total - cap)} over the budget of ${ugx(cap)}`
                : `${ugx(cap - total)} under the budget of ${ugx(cap)}`}
            </span>
          </span>
          <span className="flex flex-wrap gap-2">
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
          </span>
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
      aside="Every movement is kept with its voucher, receipt or count number. Nothing is deleted; a mistake is corrected by a new line."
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
              r.by,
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

function AdhocDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const [to, setTo] = useState<PlaceId | "">("");
  const [why, setWhy] = useState("");
  const [med, setMed] = useState("");
  const [n, setN] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const cd = !!MEDS.find((m) => m.id === med)?.controlled;
  const inStore = med ? have(s, med, "store") : 0;
  const parts = med && Number(n) > 0 ? picks(s, med, "store", Number(n)) : [];
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Issue without a requisition"
      description="For an emergency only. It still gets a voucher, and the place is asked to confirm receipt."
      submit="Issue on a voucher"
      missing={
        !to
          ? "Choose the place"
          : !why
            ? "Say why"
            : !med
              ? "Choose a medicine or supply"
              : !(Number(n) > 0)
                ? "Type how many"
                : Number(n) > inStore
                  ? `Only ${qty(inStore, med)} in the store`
                  : cd && !witness
                    ? "A controlled medicine needs a witness"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          send(
            d,
            me,
            { kind: "Without a requisition", from: "store", to: to as PlaceId, why, witness },
            [{ med, qty: Number(n) }],
          );
        });
        say(
          `${qty(Number(n), med)} of ${medName(med)} issued to ${placeName(to)}. They confirm it on arrival.`,
        );
        onClose();
      }}
    >
      <PickField
        label="To"
        value={to}
        onChange={setTo}
        placeholder="Choose the place"
        options={SUPPLIED.map((p) => ({ value: p, label: placeName(p) }))}
      />
      <PickField
        label="Why"
        value={why}
        onChange={setWhy}
        placeholder="Choose"
        options={[
          "Emergency at night",
          "Patient waiting, the place is out",
          "Theatre case",
          "Other",
        ].map((x) => ({ value: x, label: x }))}
      />
      <PickField
        label="Medicine or supply"
        value={med}
        onChange={(v) => {
          setMed(v);
          setWitness(null);
        }}
        placeholder="Choose a medicine"
        options={MEDS.map((m) => ({
          value: m.id,
          label: `${m.name} · ${n0(have(s, m.id, "store"))} in the store`,
        }))}
      />
      <TextField
        label={med ? `How many ${unit(med)}s` : "How many"}
        value={n}
        onChange={(v) => setN(v.replace(/\D/g, ""))}
      />
      {parts.length ? (
        <p className="text-cap text-tk-ink-2 m-0">
          Take from: {parts.map((p) => `${p.batch} (exp ${p.expires}) ${n0(p.qty)}`).join(" · ")}
        </p>
      ) : null}
      {cd ? (
        <WitnessStep
          what={`${medName(med)} · to ${to ? placeName(to) : "the place"}`}
          value={witness}
          onChange={setWitness}
        />
      ) : null}
    </FormDialog>
  );
}

/* ─── Record a loss ─────────────────────────────────────────────────────────────────────────────────── */

function LossDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const [med, setMed] = useState("");
  const [batch, setBatch] = useState("");
  const [n, setN] = useState("");
  const [why, setWhy] = useState("");
  const [note, setNote] = useState("");
  const batches = med ? live(s, med, "store").filter((b) => b.units > 0) : [];
  const b = batches.find((x) => x.id === batch);
  const cd = !!MEDS.find((m) => m.id === med)?.controlled;
  const theft = why.startsWith("Missing");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Record a loss"
      description="Taken off the store's books with its value. Theft, and any controlled medicine, opens a case."
      submit="Record the loss"
      missing={
        !med
          ? "Choose a medicine or supply"
          : !b
            ? "Choose the batch"
            : !(Number(n) > 0)
              ? "Type how many"
              : Number(n) > b.units
                ? `Only ${qty(b.units, med)} in that batch`
                : !why
                  ? "Say why"
                  : note.trim().length < 4
                    ? "Say what happened"
                    : undefined
      }
      onSubmit={() => {
        const value = Number(n) * cost(med);
        mut((d) => {
          d.batches.find((x) => x.id === batch)!.units -= Number(n);
          d.seq += 1;
          d.losses.unshift({
            id: `ls${d.seq}`,
            date: "11 Dec",
            place: "store",
            med,
            cause: why,
            qty: Number(n),
            value,
            by: me,
          });
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Stock movement",
            action: "Loss recorded",
            details: `${medName(med)} · ${b!.batch} · ${n} · ${why} · ${note.trim()} · ${ugx(value)}`,
            witness: null,
            tags: theft || cd ? ["Case"] : [],
          });
        });
        say(
          theft || cd
            ? `Loss recorded: ${ugx(value)}. A case is opened for the in-charge.`
            : `Loss recorded: ${ugx(value)} written off.`,
        );
        onClose();
      }}
    >
      <PickField
        label="Medicine or supply"
        value={med}
        onChange={(v) => {
          setMed(v);
          setBatch("");
        }}
        placeholder="Choose a medicine"
        options={MEDS.filter((m) => have(s, m.id, "store") > 0).map((m) => ({
          value: m.id,
          label: m.name,
        }))}
      />
      <PickField
        label="Batch"
        value={batch}
        onChange={setBatch}
        placeholder="Choose"
        options={batches.map((x) => ({
          value: x.id,
          label: `${x.batch} · exp ${x.expires} · ${n0(x.units)}`,
        }))}
      />
      <TextField
        label={med ? `How many ${unit(med)}s` : "How many"}
        value={n}
        onChange={(v) => setN(v.replace(/\D/g, ""))}
      />
      <PickField
        label="Why"
        value={why}
        onChange={setWhy}
        placeholder="Choose"
        options={["Damaged", "Broken", "Spoilt (heat or damp)", "Missing (theft suspected)"].map(
          (x) => ({ value: x, label: x }),
        )}
      />
      <TextField label="Note" value={note} onChange={setNote} placeholder="What happened" />
      {theft || cd ? (
        <p className="text-cap text-tk-ink-2 m-0">
          This opens a case on Investigations for the in-charge.
        </p>
      ) : null}
    </FormDialog>
  );
}

export { onWay, perDayAt };
