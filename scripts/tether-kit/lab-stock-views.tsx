/**
 * Reagents and stock, part two (data and sources in lab-stock-x.ts): the traceability, tests-against-kits, cost
 * and monthly-report views, the item dialog's extra facts, and the trace and recall, opening, in-use stability
 * and reconcile dialogs.
 */
import type { LabState, Lot, Spec, StockItem } from "./lab-data";
import type { ReportStatus } from "./lab-stock-x";
import type { ReactNode } from "react";
import { useState } from "react";
import { CalendarXIcon, PackageSearchIcon, ScaleIcon } from "lucide-react";

import {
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
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, PickField, TextField } from "./desk-frame";
import {
  CARD,
  DialogCols,
  Figures,
  FilterChip,
  PeekFacts,
  PeekHead,
  Related,
  Side,
} from "./desk-parts";
import {
  LEAD_ONLY,
  log,
  LOT_WORD,
  NOW,
  stockOf,
  STORE_WORD,
  test,
  USABLE_LOT,
  useLab,
} from "./lab-data";
import { byLine, opts, reasonOf, Recorded } from "./lab-parts";
import {
  costOf,
  creditOf,
  daysToExpiry,
  dayWord,
  HAZARD,
  NOT_CHECKED,
  openOf,
  openWarnOf,
  reconOf,
  REPORT_WORD,
  reportRow,
  resultsOf,
  reviewOf,
  ugx,
} from "./lab-stock-x";

const dec1 = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
const days = (n: number) => `${n} ${Math.abs(n) === 1 ? "day" : "days"}`;
const SAMPLE_PRICE = "Unit prices and the credit line are invented for the demo: not NMS prices.";

/** A row's title as a button, so a row opens on a phone too, where rows become cards. */
function RowLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cx(
        "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

/* ─── Small parts for the item dialog and table ───────────────────────────────────────────────────── */

/** The opened-lot warning for an item's table row: an icon, a word, amber. */
export function OpenWarnTag({ it }: { it: StockItem }) {
  const { s } = useLab();
  const w = openWarnOf(s, it);
  if (!w) return null;
  return (
    <StatusTag tone="caution">
      {w.o.past
        ? "Opened lot past use-by"
        : `Opened lot: ${w.o.left === 0 ? "use today" : `${days(w.o.left!)} left`}`}
    </StatusTag>
  );
}

/** Storage, hazard, reorder level and cost, for the item dialog's facts. */
export function itemFacts(s: LabState, it: StockItem): [string, string][] {
  const lv = stockOf(s, it);
  const hz = HAZARD[it.id];
  const c = costOf(s, it);
  return [
    ["Storage", `${STORE_WORD[it.store]}${hz?.apart ? " · apart from other stock" : ""}`],
    [
      "Hazard",
      hz
        ? `${hz.word}${hz.ghs ? ` · ${hz.ghs}` : ""}${hz.source ? ` (${hz.source})` : ""}`
        : NOT_CHECKED,
    ],
    [
      "Reorder level",
      lv.amc
        ? `${lv.minQ} ${it.unit} = AMC ${dec1(Math.round(lv.amc * 10) / 10)} × min ${dec1(lv.minM)} months`
        : "No use: not set",
    ],
    [
      "Unit price · per test",
      c
        ? `${ugx(c.price)}${c.perTest !== null ? ` · ${ugx(c.perTest)}` : ""} (invented)`
        : "Not set",
    ],
  ];
}

/** An opened lot, in words, for the lot list. */
export function openNote(s: LabState, l: Lot) {
  const o = openOf(s, l);
  if (!o) return null;
  const when =
    o.left === null
      ? "in-use stability not entered"
      : `use by ${dayWord(o.left)}, by its ${o.by2 === "opening" ? `${o.stab}-day in-use stability` : "printed expiry"}`;
  return `Opened ${o.at} by ${o.by} · ${when}`;
}
export function OpenLotTag({ l }: { l: Lot }) {
  const { s } = useLab();
  const o = openOf(s, l);
  if (!o) return null;
  if (o.past) return <StatusTag tone="caution">Past its in-use date</StatusTag>;
  if (o.warn) return <StatusTag tone="caution">Use within {days(o.left!)}</StatusTag>;
  return <Tag state="live">Opened</Tag>;
}

/* ─── Traceability ────────────────────────────────────────────────────────────────────────────────── */

export function TraceView() {
  const { s, setAsk } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"" | "results" | "recalled">("");
  const name = (id: string) => s.items.find((i) => i.id === id)?.name ?? id;
  const all = s.lots
    .filter((l) => s.items.find((i) => i.id === l.item)?.kind !== "consumable")
    .map((l) => ({ l, res: resultsOf(s, l), recall: s.stockx.recalls[l.id] }));
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (r) =>
      (!only || (only === "results" ? r.res.length > 0 : !!r.recall)) &&
      (!needle ||
        r.l.lot.toLowerCase().includes(needle) ||
        name(r.l.item).toLowerCase().includes(needle)),
  );
  const held = s.specs.map((sp) => ({ sp, r: reviewOf(s, sp.id) })).filter((x) => x.r?.open);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {held.length ? (
        <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Results held for review">
          <span className="border-tk-line border-b px-3 py-2">
            <PeekHead>Results held for review · {held.length}</PeekHead>
          </span>
          <Related
            empty="Nothing held."
            rows={held.map(({ sp, r }) => ({
              key: sp.id,
              title: (
                <span className="flex flex-wrap items-center gap-2 px-3">
                  <Code>{sp.id}</Code> {test(sp.test).name}
                  <StatusTag tone="caution">Held for review</StatusTag>
                </span>
              ),
              note: (
                <span className="block px-3">
                  {sp.from} · released {sp.released} · {r!.recall.why}
                </span>
              ),
              action: (
                <span className="pr-3">
                  <Button size="s" onClick={() => setAsk({ kind: "lookback", id: r!.nc.id })}>
                    Decide
                  </Button>
                </span>
              ),
            }))}
          />
        </section>
      ) : null}
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-wrap items-center gap-2 border-b p-3">
          <SearchField
            label="Find a lot or an item"
            placeholder="Find a lot or an item"
            value={q}
            onChange={setQ}
            className="min-w-0 flex-1 basis-56"
          />
          <span className="flex flex-wrap gap-1" role="group" aria-label="Show">
            <FilterChip
              label="With released results"
              n={all.filter((r) => r.res.length).length}
              on={only === "results"}
              onClick={() => setOnly(only === "results" ? "" : "results")}
            />
            <FilterChip
              label="Recalled"
              n={all.filter((r) => r.recall).length}
              on={only === "recalled"}
              onClick={() => setOnly(only === "recalled" ? "" : "recalled")}
            />
          </span>
        </div>
        <DataTable<(typeof rows)[number]>
          label="Lots and the results they produced"
          rows={rows}
          rowKey={(r) => r.l.id}
          onRow={(r) => setAsk({ kind: "sx_trace", lot: r.l.id })}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
              Nothing matches. Clear the search or a filter.
            </p>
          }
          columns={[
            {
              key: "lot",
              head: "Lot",
              primary: true,
              width: "34%",
              sort: (a, b) => a.l.lot.localeCompare(b.l.lot),
              cell: ({ l }) => (
                <span className="flex min-w-0 flex-col py-1">
                  <RowLink onClick={() => setAsk({ kind: "sx_trace", lot: l.id })}>
                    <Code>{l.lot}</Code>
                  </RowLink>
                  <span className="text-cap text-tk-ink-3">{name(l.item)}</span>
                </span>
              ),
            },
            {
              key: "state",
              head: "State",
              sort: (a, b) => a.l.state.localeCompare(b.l.state),
              cell: ({ l, recall }) => (
                <span className="flex flex-wrap gap-1">
                  {recall ? (
                    <StatusTag tone="caution">Recalled</StatusTag>
                  ) : (
                    <Tag state={USABLE_LOT.includes(l.state) ? "live" : "todo"}>
                      {LOT_WORD[l.state]}
                    </Tag>
                  )}
                </span>
              ),
            },
            {
              key: "exp",
              head: "Expires",
              sort: (a, b) => a.l.months - b.l.months,
              cell: ({ l }) => <span className={ONE_LINE}>{l.expires}</span>,
            },
            {
              key: "res",
              head: "Results",
              align: "right",
              sort: (a, b) => a.res.length - b.res.length,
              cell: ({ res }) => res.length,
            },
            {
              key: "rev",
              head: "Held for review",
              align: "right",
              sort: (a, b) => held2(s, a.res) - held2(s, b.res),
              cell: ({ res }) => held2(s, res) || "",
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Each result keeps the reagent and control lots in use when it was released. Recall a lot
          to hold its results for review.
        </p>
      </div>
    </div>
  );
}
const held2 = (s: LabState, res: Spec[]) => res.filter((sp) => reviewOf(s, sp.id)?.open).length;

const RECALL_WORD = {
  maker: "Maker's recall or field notice",
  qc: "QC or EQA points to this lot",
  complaint: "Complaints about results",
  other: "Another reason",
} as const;
type Recall = keyof typeof RECALL_WORD;

function TraceDialog({ lotId, onClose }: { lotId: string; onClose: () => void }) {
  const { s, mut, say, me, lead, setAsk } = useLab();
  const lot = s.lots.find((l) => l.id === lotId)!;
  const it = s.items.find((i) => i.id === lot.item)!;
  const res = resultsOf(s, lot);
  const recall = s.stockx.recalls[lot.id];
  const [kind, setKind] = useState<Recall | "">("");
  const [note, setNote] = useState("");
  const [ref, setRef] = useState("");
  const why = reasonOf(RECALL_WORD, kind, note);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Trace · ${lot.lot}`}
      description={it.name}
      submit={recall ? undefined : "Recall the lot"}
      missing={
        recall
          ? undefined
          : !lead
            ? LEAD_ONLY
            : !kind
              ? "Say why it is recalled"
              : kind === "other" && note.trim().length < 4
                ? "Describe the reason"
                : undefined
      }
      onSubmit={
        recall
          ? undefined
          : () => {
              mut((d) => {
                d.seq += 1;
                const nc = `NC-00${d.seq}`;
                d.ncs.unshift({
                  id: nc,
                  title: `Recall: ${it.name} lot ${lot.lot} (${why})`,
                  source: "lot_rejected",
                  found: `today ${NOW.time}`,
                  by: me,
                  owner: null,
                  status: "open",
                  actions: [],
                  lookback: res.map((sp, i) => ({ id: `${nc}-${i}`, spec: sp.id })),
                });
                const x = d.lots.find((y) => y.id === lot.id)!;
                if (x.state !== "finished") x.state = "quarantined";
                x.note = `Recalled: ${why}`;
                d.stockx.recalls[lot.id] = {
                  at: `today ${NOW.time}`,
                  by: me,
                  why,
                  ref: ref.trim() || undefined,
                  nc,
                };
                log(
                  d,
                  me,
                  "Stock",
                  "Recalled a lot",
                  `${it.name} · ${lot.lot} · ${why} · ${res.length} results held for review · ${nc}`,
                );
              });
              say(
                res.length
                  ? `${lot.lot} recalled. ${res.length} results are held for review.`
                  : `${lot.lot} recalled. No released result used it.`,
              );
              onClose();
            }
      }
    >
      <DialogCols
        asideLabel={recall ? "The recall" : "What the recall will record"}
        aside={
          recall ? (
            <>
              <Recorded
                title="Recorded"
                head={`Recalled · ${lot.lot}`}
                lines={[
                  recall.why,
                  recall.ref && `Notice ${recall.ref}`,
                  `${recall.at} · ${recall.by}`,
                  `Look-back on ${recall.nc}`,
                ]}
              />
              <span>
                <Button size="s" onClick={() => setAsk({ kind: "lookback", id: recall.nc })}>
                  Decide each result
                </Button>
              </span>
            </>
          ) : (
            <Recorded
              head={`Recall · ${lot.lot}`}
              lines={[
                `Why: ${why || "…"}`,
                ref.trim() && `Notice ${ref.trim()}`,
                lot.state !== "finished" && "The lot is quarantined: it cannot be issued",
                `${res.length} released ${res.length === 1 ? "result is" : "results are"} held for review`,
                "A nonconformity opens with a look-back of each result",
                byLine(me),
              ]}
            />
          )
        }
      >
        <PeekFacts
          items={[
            ["State", recall ? "Recalled" : LOT_WORD[lot.state]],
            ["Expires", lot.expires],
            [
              "Received",
              lot.receivedAt
                ? `${lot.receivedAt}${lot.receivedBy ? ` · ${lot.receivedBy}` : ""}`
                : "Not recorded",
            ],
            ["First use", lot.firstUse ?? "Not used yet"],
          ]}
        />
        <Side label={`Released results made with this lot · ${res.length}`}>
          <Related
            empty="No released result used this lot."
            rows={res.map((sp) => {
              const r = reviewOf(s, sp.id);
              return {
                key: sp.id,
                title: (
                  <span className="flex flex-wrap items-center gap-2">
                    <Code>{sp.id}</Code> {test(sp.test).name}
                    {r?.open ? <StatusTag tone="caution">Held for review</StatusTag> : null}
                    {r && !r.open ? <Tag state="done">Reviewed</Tag> : null}
                  </span>
                ),
                note: `${sp.from} · released ${sp.released ?? ""}${sp.releasedBy ? ` by ${sp.releasedBy}` : ""}`,
              };
            })}
          />
        </Side>
        {recall ? null : (
          <>
            <ChipPick<Recall>
              label="Why recall"
              value={kind}
              onChange={setKind}
              options={opts(RECALL_WORD)}
            />
            <TextField
              label={kind === "other" ? "The reason" : "Note"}
              optional={kind !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
            />
            <TextField
              label="Notice or reference"
              optional
              value={ref}
              onChange={setRef}
              placeholder="As on the maker's notice"
            />
          </>
        )}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Opened reagents ─────────────────────────────────────────────────────────────────────────────── */

const AGO = Array.from({ length: 31 }, (_, i) => ({
  value: `${i}`,
  label: i === 0 ? "Today" : i === 1 ? "Yesterday" : `${dayWord(-i)}`,
}));

function OpenDialog({ lotId, onClose }: { lotId: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const lot = s.lots.find((l) => l.id === lotId)!;
  const it = s.items.find((i) => i.id === lot.item)!;
  const stab = s.stockx.inUse[it.id];
  const [ago, setAgo] = useState("0");
  const n = Number(ago);
  const left = stab ? stab.days - n : null;
  const expLeft = daysToExpiry(lot.expires);
  const eff = left === null ? null : expLeft === null ? left : Math.min(left, expLeft);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Record opening · ${lot.lot}`}
      description={it.name}
      submit="Record the opening"
      onSubmit={() => {
        const at = n === 0 ? `today ${NOW.time}` : dayWord(-n);
        mut((d) => {
          d.stockx.opened[lot.id] = { ago: n, at, by: me };
          log(d, me, "Stock", "Recorded a lot opened", `${it.name} · ${lot.lot} · opened ${at}`);
        });
        say(`${lot.lot} recorded as opened.`);
        onClose();
      }}
    >
      <PickField label="Opened" value={ago} onChange={setAgo} options={AGO} />
      <PeekFacts
        items={[
          ["Printed expiry", lot.expires],
          [
            "In-use stability",
            stab ? `${days(stab.days)}, from the kit insert (${stab.insert})` : "Not entered",
          ],
          [
            "Use by",
            eff === null
              ? "The printed expiry, until in-use stability is entered"
              : `${dayWord(eff)} (${eff === left ? "in-use stability" : "printed expiry"}, the earlier)`,
          ],
        ]}
      />
      {left !== null && left < 0 ? (
        <StatusTag tone="caution">Already past its in-use stability</StatusTag>
      ) : null}
      {!stab ? (
        <span>
          <Button size="s" tone="ghost" onClick={() => setAsk({ kind: "sx_inuse", item: it.id })}>
            Enter in-use stability from the insert
          </Button>
        </span>
      ) : null}
    </FormDialog>
  );
}

function InUseDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const it = s.items.find((i) => i.id === item)!;
  const cur = s.stockx.inUse[item];
  const [n, setN] = useState(cur ? String(cur.days) : "");
  const [insert, setInsert] = useState(cur?.insert ?? "");
  const opened = s.lots.filter((l) => l.item === item && s.stockx.opened[l.id]);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`In-use stability · ${it.name}`}
      description="Once opened, as printed on the kit insert."
      submit="Save"
      missing={
        !(Number(n) > 0) || Number(n) > 730
          ? "Type the days on the insert"
          : insert.trim().length < 3
            ? "Name the insert: its version or date"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.stockx.inUse[item] = {
            days: Number(n),
            insert: insert.trim(),
            by: me,
            at: `today ${NOW.time}`,
          };
          log(
            d,
            me,
            "Stock",
            "Entered in-use stability",
            `${it.name} · ${n} days once opened · insert ${insert.trim()}`,
          );
        });
        say(`In-use stability saved for ${it.name}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What it changes"
        aside={
          <Recorded
            head={`${it.name} · ${n || "…"} days once opened`}
            lines={[
              `Insert ${insert.trim() || "…"}`,
              "Each opened lot's use-by becomes the earlier of opening plus this, and its expiry",
              `A warning shows ${s.stockx.warnDays} days before (the lab's own setting)`,
              cur && `Was ${cur.days} days, by ${cur.by}`,
              byLine(me),
            ]}
          />
        }
      >
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Days once opened</span>
          <Input
            aria-label="Days once opened"
            inputMode="numeric"
            unit="days"
            value={n}
            onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
            className={cx("w-36", NUM)}
          />
          <span className="text-cap text-tk-ink-3">
            Typed from the insert. Tether does not supply a figure.
          </span>
        </div>
        <TextField
          label="Kit insert"
          value={insert}
          onChange={setInsert}
          placeholder="Its version or date, as printed"
        />
        <Side label={`Opened lots · ${opened.length}`}>
          <Related
            empty="No lot of this item is recorded as opened."
            rows={opened.map((l) => {
              const at = s.stockx.opened[l.id]!;
              const left = Number(n) > 0 ? Number(n) - at.ago : null;
              return {
                key: l.id,
                title: (
                  <span className="flex flex-wrap items-center gap-2">
                    <Code>{l.lot}</Code> opened {at.at}
                  </span>
                ),
                note:
                  left === null
                    ? `Expires ${l.expires}`
                    : left < 0
                      ? `Past its in-use stability by ${days(-left)}`
                      : `In-use stability ends ${dayWord(left)} · expires ${l.expires}`,
              };
            })}
          />
        </Side>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Tests against kits ──────────────────────────────────────────────────────────────────────────── */

export function ReconView() {
  const { s, setAsk } = useLab();
  const rows = s.items
    .map((it) => ({ it, r: reconOf(s, it) }))
    .filter((x): x is { it: StockItem; r: NonNullable<ReturnType<typeof reconOf>> } => !!x.r);
  const flagged = rows.filter((x) => x.r.flagged && !s.stockx.explained[x.it.id]);
  const month = rows[0]?.r.u.month ?? "Last month";
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <span className="border-tk-line flex flex-wrap items-baseline justify-between gap-2 border-b px-3 py-2">
        <PeekHead>Tests against kits · {month}</PeekHead>
        <span className="text-cap text-tk-ink-3">
          {flagged.length ? `${flagged.length} with unexplained loss` : "No unexplained loss"}
        </span>
      </span>
      <DataTable<(typeof rows)[number]>
        label="Tests against kits"
        rows={rows}
        rowKey={(x) => x.it.id}
        onRow={(x) => setAsk({ kind: "sx_recon", item: x.it.id })}
        empty={<p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">No counts yet.</p>}
        columns={[
          {
            key: "item",
            head: "Item",
            primary: true,
            width: "26%",
            sort: (a, b) => a.it.name.localeCompare(b.it.name),
            cell: ({ it, r }) => (
              <span className="flex min-w-0 flex-col py-1">
                <RowLink onClick={() => setAsk({ kind: "sx_recon", item: it.id })}>
                  {it.name}
                </RowLink>
                <span className="text-cap text-tk-ink-3">
                  {r.kits} {it.unit} issued × {it.testsPer} = {r.available} tests
                </span>
              </span>
            ),
          },
          {
            key: "tests",
            head: "Tests",
            align: "right",
            sort: (a, b) => a.r.u.tests - b.r.u.tests,
            cell: ({ r }) => r.u.tests,
          },
          {
            key: "rep",
            head: "Repeats",
            align: "right",
            cell: ({ r }) => r.u.repeats,
          },
          { key: "qc", head: "QC", align: "right", cell: ({ r }) => r.u.qc },
          { key: "waste", head: "Waste", align: "right", cell: ({ r }) => r.u.waste },
          {
            key: "gap",
            head: "Unexplained",
            align: "right",
            sort: (a, b) => a.r.share - b.r.share,
            cell: ({ r }) =>
              r.gap > 0
                ? `${r.gap} · ${Math.round(r.share * 1000) / 10}%`
                : r.gap < 0
                  ? `${r.gap}`
                  : "0",
          },
          {
            key: "st",
            head: "Status",
            sort: (a, b) => Number(b.r.flagged) - Number(a.r.flagged),
            cell: ({ it, r }) =>
              r.flagged && !s.stockx.explained[it.id] ? (
                <StatusTag tone="caution">Unexplained loss</StatusTag>
              ) : s.stockx.explained[it.id] ? (
                <Tag state="done">Explained</Tag>
              ) : r.gap < 0 ? (
                <span className="text-cap text-tk-ink-2">More used than issued</span>
              ) : (
                <span className="text-cap text-tk-ink-3">Within {s.stockx.tolerance}%</span>
              ),
          },
        ]}
      />
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
        Unexplained = kits issued × tests per kit − (tests + repeats + QC + recorded waste). Issued
        is taken as used, so a kit part-used at month end moves the gap to the next month. Flag
        above {s.stockx.tolerance}%: the lab&apos;s own setting. Tests per kit as on the pack;
        counts are sample.
      </p>
    </div>
  );
}

const GAP_WORD = {
  carry: "A kit part-used at month end",
  register: "Tests not in the register",
  waste: "Waste not recorded",
  voucher: "Taken without a voucher",
  other: "Another reason",
} as const;
type Gap = keyof typeof GAP_WORD;
const NUMS = ["repeats", "qc", "waste"] as const;
const NUM_WORD = { repeats: "Repeats", qc: "QC tests", waste: "Recorded waste, in tests" };

function ReconDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const it = s.items.find((i) => i.id === item)!;
  const r0 = reconOf(s, it)!;
  const [v, setV] = useState<Record<(typeof NUMS)[number], string>>({
    repeats: String(r0.u.repeats),
    qc: String(r0.u.qc),
    waste: String(r0.u.waste),
  });
  const [kind, setKind] = useState<Gap | "">("");
  const [note, setNote] = useState("");
  const [nc, setNc] = useState(false);
  const why = reasonOf(GAP_WORD, kind, note);
  const u = {
    ...r0.u,
    repeats: Number(v.repeats) || 0,
    qc: Number(v.qc) || 0,
    waste: Number(v.waste) || 0,
  };
  const accounted = u.tests + u.repeats + u.qc + u.waste;
  const gap = r0.available - accounted;
  const share = r0.available ? gap / r0.available : 0;
  const flagged = gap > 0 && share * 100 > s.stockx.tolerance;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Tests against kits · ${it.name}`}
      description={u.month}
      submit="Record"
      missing={
        flagged && !kind
          ? "Explain the gap, or raise a nonconformity"
          : flagged && kind === "other" && note.trim().length < 4
            ? "Describe the reason"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.stockx.usage[item] = u;
          if (flagged && kind) d.stockx.explained[item] = { why, by: me, at: `today ${NOW.time}` };
          else delete d.stockx.explained[item];
          if (nc) {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `${it.name}: ${gap} tests unaccounted for in ${u.month}`,
              source: "by_hand",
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
            "Reconciled tests against kits",
            `${it.name} · ${u.month} · ${gap} unexplained${flagged && kind ? ` · ${why}` : ""}${nc ? " · nonconformity opened" : ""}`,
          );
        });
        say(nc ? "Recorded. A nonconformity is open." : "Recorded.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The sum"
        aside={
          <Recorded
            title="Works out as"
            head={`${gap > 0 ? gap : 0} tests unexplained${gap > 0 ? ` · ${Math.round(share * 1000) / 10}%` : ""}`}
            lines={[
              `${r0.kits} ${it.unit} × ${it.testsPer} tests = ${r0.available} available`,
              `${u.tests} tests + ${u.repeats} repeats + ${u.qc} QC + ${u.waste} waste = ${accounted}`,
              flagged
                ? `Above ${s.stockx.tolerance}%: explain it`
                : `Within ${s.stockx.tolerance}% (the lab's own setting)`,
              flagged && kind && `Why: ${why}`,
              nc && "A nonconformity opens",
              byLine(me),
            ]}
          />
        }
      >
        <PeekFacts
          items={[
            ["Kits issued", `${r0.kits} ${it.unit}`],
            ["Tests per kit", `${it.testsPer}, as on the pack`],
            ["Tests reported", `${u.tests} (HMIS 105 count)`],
          ]}
        />
        <div className="flex flex-wrap gap-3">
          {NUMS.map((k) => (
            <div key={k} className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">{NUM_WORD[k]}</span>
              <Input
                aria-label={NUM_WORD[k]}
                inputMode="numeric"
                value={v[k]}
                onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value.replace(/\D/g, "") }))}
                className={cx("w-32", NUM)}
              />
            </div>
          ))}
        </div>
        {flagged ? (
          <>
            <ChipPick<Gap>
              label="Why the gap"
              value={kind}
              onChange={setKind}
              options={opts(GAP_WORD)}
            />
            <TextField
              label={kind === "other" ? "The reason" : "Note"}
              optional={kind !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
            />
          </>
        ) : null}
        <Checkbox
          label="Raise a nonconformity"
          note="For a loss nobody can explain"
          checked={nc}
          onChange={(e) => setNc(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Cost and credit ─────────────────────────────────────────────────────────────────────────────── */

export function CostView() {
  const { s, setAsk } = useLab();
  const cr = creditOf(s);
  const rows = s.items
    .map((it) => ({ it, c: costOf(s, it), lv: stockOf(s, it) }))
    .filter((x): x is typeof x & { c: NonNullable<typeof x.c> } => !!x.c);
  const month = rows.reduce((n, x) => n + x.c.perMonth, 0);
  const pct = Math.min(100, Math.max(0, (cr.used / cr.line) * 100));
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section className={cx(CARD, "flex min-w-0 flex-col gap-3 p-3")} aria-label="NMS credit line">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <PeekHead>National Medical Stores credit line · FY {cr.fy}</PeekHead>
          <span className="text-cap text-tk-ink-3">Invented for the demo</span>
        </span>
        <PeekFacts
          items={[
            ["Credit line", ugx(cr.line)],
            ["Used", `${ugx(cr.used)} · ${Math.round(pct)}%`],
            ["Left", ugx(cr.left)],
            ["Requests this cycle", ugx(cr.thisCycle)],
          ]}
        />
        <div
          className="bg-tk-sunk rounded-ctl h-2 w-full overflow-hidden"
          role="meter"
          aria-label="Credit used"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
        >
          <div className="bg-tk-ink-2 h-full" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-cap text-tk-ink-3">
          Used = spent earlier in the year {ugx(cr.spentBefore)} + NMS requests this cycle.
        </span>
      </section>
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <span className="border-tk-line flex flex-wrap items-baseline justify-between gap-2 border-b px-3 py-2">
          <PeekHead>Cost per test and per month</PeekHead>
          <span className={cx("text-cap text-tk-ink-2", NUM)}>About {ugx(month)} a month</span>
        </span>
        <DataTable<(typeof rows)[number]>
          label="Cost per test and per month"
          rows={rows}
          rowKey={(x) => x.it.id}
          onRow={(x) => setAsk({ kind: "stock_item", item: x.it.id })}
          columns={[
            {
              key: "item",
              head: "Item",
              primary: true,
              width: "30%",
              sort: (a, b) => a.it.name.localeCompare(b.it.name),
              cell: ({ it }) => (
                <span className="flex min-w-0 flex-col py-1">
                  <RowLink onClick={() => setAsk({ kind: "stock_item", item: it.id })}>
                    {it.name}
                  </RowLink>
                  <span className="text-cap text-tk-ink-3">per {it.unit}</span>
                </span>
              ),
            },
            {
              key: "price",
              head: "Unit price",
              align: "right",
              sort: (a, b) => a.c.price - b.c.price,
              cell: ({ c }) => <span className={ONE_LINE}>{ugx(c.price)}</span>,
            },
            {
              key: "test",
              head: "Per test",
              align: "right",
              sort: (a, b) => (a.c.perTest ?? -1) - (b.c.perTest ?? -1),
              cell: ({ c }) =>
                c.perTest !== null ? (
                  <span className={ONE_LINE}>{ugx(c.perTest)}</span>
                ) : (
                  <span className="text-tk-ink-3">No tests per unit</span>
                ),
            },
            {
              key: "amc",
              head: "AMC",
              align: "right",
              sort: (a, b) => a.lv.amc - b.lv.amc,
              cell: ({ lv }) => (lv.amc ? dec1(Math.round(lv.amc * 10) / 10) : "No use"),
            },
            {
              key: "month",
              head: "Per month",
              align: "right",
              sort: (a, b) => a.c.perMonth - b.c.perMonth,
              cell: ({ c }) => <span className={ONE_LINE}>{ugx(c.perMonth)}</span>,
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Per test = unit price ÷ tests per unit. Per month = AMC × unit price. {SAMPLE_PRICE}
        </p>
      </div>
    </div>
  );
}

/* ─── The monthly report ──────────────────────────────────────────────────────────────────────────── */

const REPORT_ORDER: ReportStatus[] = ["out", "under", "ok", "over", "none"];

export function ReportView() {
  const { s } = useLab();
  const [only, setOnly] = useState<ReportStatus | "">("");
  const p = s.stockPolicy;
  const all = s.items.map((it) => ({ it, r: reportRow(s, it) }));
  const rows = all.filter((x) => !only || x.r.status === only);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Figures
        cols={4}
        items={[
          {
            label: "Stocked out",
            value: all.filter((x) => x.r.status === "out").length,
            note: "Nothing usable on hand",
            icon: PackageSearchIcon,
            open: () => setOnly(only === "out" ? "" : "out"),
            on: only === "out",
          },
          {
            label: "Understocked",
            value: all.filter((x) => x.r.status === "under").length,
            note: `Under ${p.min} months of stock`,
            icon: ScaleIcon,
            open: () => setOnly(only === "under" ? "" : "under"),
            on: only === "under",
          },
          {
            label: "Overstocked",
            value: all.filter((x) => x.r.status === "over").length,
            note: `Over ${p.max} months of stock`,
            icon: ScaleIcon,
            open: () => setOnly(only === "over" ? "" : "over"),
            on: only === "over",
          },
          {
            label: "Days out of stock",
            value: all.reduce((n, x) => n + x.r.daysOut, 0),
            note: "All items, this month",
            icon: CalendarXIcon,
            open: () => setOnly(""),
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b px-3 py-2">
          <span className="flex flex-wrap items-baseline justify-between gap-2">
            <PeekHead>HMIS 105 section 6 · stock status · December 2026, to date</PeekHead>
            <span className="text-cap text-tk-ink-3">Draft, not sent</span>
          </span>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Status">
            {REPORT_ORDER.map((k) => (
              <FilterChip
                key={k}
                label={REPORT_WORD[k]}
                n={all.filter((x) => x.r.status === k).length}
                on={only === k}
                onClick={() => setOnly(only === k ? "" : k)}
              />
            ))}
          </span>
        </div>
        <DataTable<(typeof rows)[number]>
          label="Monthly stock report"
          rows={rows}
          rowKey={(x) => x.it.id}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">Nothing matches.</p>
          }
          columns={[
            {
              key: "item",
              head: "Item",
              primary: true,
              width: "30%",
              sort: (a, b) => a.it.name.localeCompare(b.it.name),
              cell: ({ it }) => (
                <span className="flex min-w-0 flex-col py-1">
                  <span className="text-tk-ink">{it.name}</span>
                  <span className="text-cap text-tk-ink-3">per {it.unit}</span>
                </span>
              ),
            },
            {
              key: "soh",
              head: "Stock on hand",
              align: "right",
              sort: (a, b) => a.r.soh - b.r.soh,
              cell: ({ r }) => r.soh,
            },
            {
              key: "used",
              head: "Quantity consumed",
              align: "right",
              sort: (a, b) => a.r.consumed - b.r.consumed,
              cell: ({ r }) => r.consumed,
            },
            {
              key: "out",
              head: "Days out of stock",
              align: "right",
              sort: (a, b) => a.r.daysOut - b.r.daysOut,
              cell: ({ r }) => r.daysOut,
            },
            {
              key: "mos",
              head: "Months of stock",
              align: "right",
              sort: (a, b) => (a.r.months ?? 99) - (b.r.months ?? 99),
              cell: ({ r }) => (r.months === null ? "No use" : r.months.toFixed(1)),
            },
            {
              key: "st",
              head: "Status",
              sort: (a, b) => REPORT_ORDER.indexOf(a.r.status) - REPORT_ORDER.indexOf(b.r.status),
              cell: ({ r }) =>
                r.status === "out" || r.status === "under" ? (
                  <StatusTag tone="caution">{REPORT_WORD[r.status]}</StatusTag>
                ) : r.status === "over" ? (
                  <Tag>{REPORT_WORD[r.status]}</Tag>
                ) : (
                  <span className="text-cap text-tk-ink-2">{REPORT_WORD[r.status]}</span>
                ),
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          The three section 6 data elements per item: stock on hand, quantity consumed, days out of
          stock (MoH DPNM tracer stock status report, 2021; mRDT days out of stock is 105-SS11b).
          Status by months of stock against min {p.min} and max {p.max} (EMHS Manual 2023, table 9).
          Which lab items are tracer lines on the current form is not verified here. Sample figures.
        </p>
      </div>
    </div>
  );
}

/* ─── Router ──────────────────────────────────────────────────────────────────────────────────────── */

export function StockXDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "sx_trace") return <TraceDialog lotId={ask.lot} onClose={close} />;
  if (ask.kind === "sx_open") return <OpenDialog lotId={ask.lot} onClose={close} />;
  if (ask.kind === "sx_inuse") return <InUseDialog item={ask.item} onClose={close} />;
  if (ask.kind === "sx_recon") return <ReconDialog item={ask.item} onClose={close} />;
  return null;
}
