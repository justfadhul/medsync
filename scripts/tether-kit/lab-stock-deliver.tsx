/**
 * Reagents and stock: ask for a delivery (an order request on the bimonthly cycle, or an emergency order) and
 * receive one against its request, lot by lot. Quantities follow the MoH EMHS Manual 2023: quantity to order is
 * the maximum less stock on hand, less what is already on order; on arrival, short expiry (under three months for
 * lab supplies) and a broken cold chain are refused, and a new reagent lot is held until it is accepted.
 */
import type { BinRow, LabState, StockItem, StockOrder, StockSupplier } from "./lab-data";
import { useState } from "react";

import { Button, Code, cx, Input, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, PickField, TextField } from "./desk-frame";
import { Change, DialogCols, Side } from "./desk-parts";
import { log, NOW, stockOf, SUPPLIER_WORD, USABLE_LOT, useLab } from "./lab-data";
import { byLine, opts, reasonOf, Recorded } from "./lab-parts";
import { creditOf, ugx } from "./lab-stock-x";

const dec1 = (n: number) => `${Math.round(n * 10) / 10}`;

/* ─── Ask for a delivery ──────────────────────────────────────────────────────────────────────────── */

const EMERGENCY_WORD = {
  eop: "Below the emergency order point",
  out: "Stock-out",
  missed: "Missed or short delivery",
  demand: "Rise in demand",
  other: "Another reason",
} as const;
type Emergency = keyof typeof EMERGENCY_WORD;

export function OrderDialog({ items, onClose }: { items?: string[]; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const p = s.stockPolicy;
  const level = (id: string) => stockOf(s, s.items.find((i) => i.id === id)!);
  const start =
    items && items.length
      ? items
      : s.items
          .filter((i) => stockOf(s, i).flags.some((f) => f === "out" || f === "eop" || f === "min"))
          .map((i) => i.id);
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(start.map((id) => [id, String(level(id).suggest || "")])),
  );
  const urgent0 = start.some((id) => level(id).flags.some((f) => f === "out" || f === "eop"));
  const [supplier, setSupplier] = useState<StockSupplier | "">("nms");
  const [facility, setFacility] = useState("");
  const [urgency, setUrgency] = useState<"routine" | "emergency" | "">(
    urgent0 ? "emergency" : "routine",
  );
  const [kind, setKind] = useState<Emergency | "">("");
  const [note, setNote] = useState("");
  const [add, setAdd] = useState("");
  const why = reasonOf(EMERGENCY_WORD, kind, note);
  const ids = Object.keys(qty);
  const lines = ids.filter((id) => Number(qty[id]) > 0);
  const credit = creditOf(s);
  const worth = credit.value(lines.map((l) => ({ item: l, qty: Number(qty[l]) })));
  const item = (id: string) => s.items.find((i) => i.id === id)!;
  const left = (o: StockOrder) =>
    o.lines.filter((l) => ids.includes(l.item) && l.qty - (o.got[l.item] ?? 0) > 0);
  const open = s.orders.filter((o) => o.state !== "received" && left(o).length);
  const from =
    supplier === "redistribution"
      ? facility.trim() || "Another facility"
      : supplier
        ? SUPPLIER_WORD[supplier]
        : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Ask for a delivery"
      description={`Cycle ${p.cycle} · next routine order ${p.nextOrder}`}
      submit={urgency === "emergency" ? "Send the emergency order" : "Send the request"}
      missing={
        !lines.length
          ? "Add at least one line with a quantity"
          : !supplier
            ? "Choose the supplier"
            : supplier === "redistribution" && facility.trim().length < 3
              ? "Name the facility"
              : !urgency
                ? "Choose routine or emergency"
                : urgency === "emergency" && !kind
                  ? "Say why it is an emergency"
                  : urgency === "emergency" && kind === "other" && note.trim().length < 4
                    ? "Describe the reason"
                    : undefined
      }
      onSubmit={() => {
        let id = "";
        mut((d) => {
          d.seq += 1;
          id = `OR-0${413 + d.orders.length}`;
          d.orders.unshift({
            id,
            at: `today ${NOW.time}`,
            by: me,
            supplier: supplier as StockSupplier,
            fromFacility: supplier === "redistribution" ? facility.trim() : undefined,
            urgency: urgency as "routine" | "emergency",
            why: urgency === "emergency" ? why : undefined,
            cycle: p.cycle,
            lines: lines.map((l) => ({ item: l, qty: Number(qty[l]) })),
            got: {},
            state: "sent",
            notes: [],
          });
          log(
            d,
            me,
            "Stock",
            `Sent an order request${urgency === "emergency" ? ", emergency" : ""}`,
            `${id} · ${from} · ${lines.map((l) => `${item(l).name} × ${qty[l]}`).join(" · ")}`,
          );
        });
        say(
          urgency === "emergency"
            ? `${id} sent as an emergency order to ${from}.`
            : `${id} sent to ${from} on this cycle's order.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Order request · ${lines.length} ${lines.length === 1 ? "line" : "lines"}`}
              lines={[
                ...lines.map((l) => `${item(l).name}: ${qty[l]} ${item(l).unit}`),
                `To ${from || "…"}`,
                urgency === "emergency"
                  ? `Emergency, outside the schedule: ${why || "…"}`
                  : `Routine, on the ${p.cycle} order`,
                supplier === "nms" &&
                  `About ${ugx(worth)} · NMS credit left after ${ugx(credit.left - worth)} (invented prices)`,
                byLine(me),
              ]}
              after={
                urgency === "emergency"
                  ? "The hospital in-charge writes to the warehouse (EMHS Manual 2023, 4.2)."
                  : undefined
              }
            />
            <Side label={`Already on order · ${open.length}`}>
              {open.length ? (
                <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                  {open.map((o) => (
                    <li key={o.id} className="flex flex-col gap-0.5 py-1.5">
                      <span className="text-ui text-tk-ink flex flex-wrap items-center gap-1.5">
                        <Code>{o.id}</Code> {SUPPLIER_WORD[o.supplier]}
                        {o.urgency === "emergency" ? <Tag state="doing">Emergency</Tag> : null}
                      </span>
                      <span className="text-cap text-tk-ink-3">
                        {o.at} ·{" "}
                        {left(o)
                          .map((l) => `${item(l.item).name} ${l.qty - (o.got[l.item] ?? 0)}`)
                          .join(", ")}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-cap text-tk-ink-3">Nothing on order for these items.</span>
              )}
            </Side>
          </>
        }
      >
        <ChipPick<StockSupplier>
          label="From"
          value={supplier}
          onChange={setSupplier}
          options={opts(SUPPLIER_WORD)}
        />
        {supplier === "redistribution" ? (
          <TextField
            label="Facility"
            value={facility}
            onChange={setFacility}
            placeholder="The facility with spare stock"
          />
        ) : null}
        <ChipPick
          label="How urgent"
          value={urgency}
          onChange={setUrgency}
          options={[
            { value: "routine", label: "Routine, on the cycle" },
            { value: "emergency", label: "Emergency" },
          ]}
        />
        {urgency === "emergency" ? (
          <>
            <ChipPick<Emergency>
              label="Why"
              value={kind}
              onChange={setKind}
              options={opts(EMERGENCY_WORD)}
            />
            {kind === "other" ? (
              <TextField label="The reason" value={note} onChange={setNote} rows={2} />
            ) : null}
          </>
        ) : null}
        <div className="flex flex-col gap-2">
          <span className="text-cap text-tk-ink-2 font-medium">Lines</span>
          {ids.map((id) => (
            <OrderLine
              key={id}
              it={item(id)}
              s={s}
              value={qty[id] ?? ""}
              onChange={(v) => setQty((x) => ({ ...x, [id]: v }))}
              onRemove={() =>
                setQty((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== id)))
              }
            />
          ))}
          {!ids.length ? (
            <span className="text-cap text-tk-ink-3">No line yet. Add an item below.</span>
          ) : null}
          <PickField
            label="Add an item"
            value={add}
            placeholder="Choose an item to add"
            onChange={(v) => {
              setAdd("");
              if (v) setQty((x) => ({ ...x, [v]: String(level(v).suggest || "") }));
            }}
            options={s.items
              .filter((i) => !ids.includes(i.id))
              .map((i) => ({ value: i.id, label: i.name }))}
          />
        </div>
        <span className="text-cap text-tk-ink-3">
          Suggested = max − on hand − on order (MoH EMHS Manual 2023). Max {p.max} months unless the
          lab set a lower one.
        </span>
      </DialogCols>
    </FormDialog>
  );
}

function OrderLine({
  it,
  s,
  value,
  onChange,
  onRemove,
}: {
  it: StockItem;
  s: LabState;
  value: string;
  onChange: (v: string) => void;
  onRemove: () => void;
}) {
  const lv = stockOf(s, it);
  const n = Number(value) || 0;
  const over = lv.amc > 0 && lv.onHand + lv.onOrder + n > lv.maxQ;
  return (
    <div className="bg-tk-sunk rounded-ctl flex flex-col gap-2 px-3 py-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col">
          <span className="text-ui text-tk-ink font-semibold">{it.name}</span>
          <span className={cx("text-cap text-tk-ink-2", NUM)}>
            {lv.amc
              ? `Max ${lv.maxM} mo × AMC ${dec1(lv.amc)} = ${lv.maxQ} − on hand ${lv.onHand} − on order ${lv.onOrder} = ${lv.suggest}`
              : "No use recorded: no suggestion"}
          </span>
        </span>
        <Button size="s" tone="ghost" onClick={onRemove}>
          Remove
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={`Quantity, ${it.name}`}
          inputMode="numeric"
          unit={it.unit}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
          className={cx("w-44", NUM)}
        />
        {lv.flags.includes("out") || lv.flags.includes("eop") ? (
          <StatusTag tone="caution">
            {lv.flags.includes("out") ? "Stock-out" : "Order now"}
          </StatusTag>
        ) : null}
        {over ? (
          <span className="text-cap text-tk-ink-2">
            Above the max of {lv.maxQ}: may expire unused
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ─── Receive a delivery ──────────────────────────────────────────────────────────────────────────── */

const MONTH = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
/** Expiry months from January 2027 (the demo's today is December 2026), with months left to each. */
const EXPIRY = Array.from({ length: 36 }, (_, i) => ({
  value: `${i + 1}`,
  label: `${MONTH[i % 12]} ${2027 + Math.floor(i / 12)}`,
}));

interface Entry {
  key: string;
  item: string;
  lot: string;
  exp: string;
  qty: string;
  temp: string;
  cond: "ok" | "damaged" | "";
}
const fresh = (key: string, item: string, qty = ""): Entry => ({
  key,
  item,
  lot: "",
  exp: "",
  qty,
  temp: "",
  cond: "",
});
const cold = (it: StockItem) => it.store !== "cool";
/** The storage band from the EMHS Manual 2023, 10.2.5: cold 2–8 °C, frozen −20 °C or below. */
const inBand = (it: StockItem, t: number) =>
  it.store === "frozen" ? t <= -20 : it.store === "cold" ? t >= 2 && t <= 8 : true;
const TEMP_RE = /^-?\d{1,2}(\.\d)?$/;

type Outcome = "held" | "usable" | "quarantine";
function outcome(s: LabState, it: StockItem, e: Entry, packs: string) {
  const months = Number(e.exp) || 0;
  const t = Number(e.temp);
  const excursion = cold(it) && ((TEMP_RE.test(e.temp.trim()) && !inBand(it, t)) || packs === "no");
  const short = !!months && months < s.stockPolicy.rejectBelow;
  const known = s.lots.some(
    (l) => l.item === it.id && l.lot === e.lot.trim().toUpperCase() && USABLE_LOT.includes(l.state),
  );
  const lv = stockOf(s, it);
  const canUse = Math.max(0, Math.floor(lv.amc * months) - lv.onHand);
  const waste = months && lv.amc ? Math.max(0, (Number(e.qty) || 0) - canUse) : 0;
  const state: Outcome =
    e.cond === "damaged" || excursion || short
      ? "quarantine"
      : known || it.kind === "consumable"
        ? "usable"
        : "held";
  return { excursion, short, known, waste, state, months };
}
const OUTCOME_WORD: Record<Outcome, string> = {
  held: "Held until the lot is accepted",
  usable: "Usable at once",
  quarantine: "Quarantined: return or replace",
};

export function ReceiveDialog({ order, onClose }: { order?: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const openOrders = s.orders.filter((o) => o.state !== "received");
  const linesOf = (id: string) => {
    const o = s.orders.find((x) => x.id === id);
    return o
      ? o.lines
          .filter((l) => l.qty - (o.got[l.item] ?? 0) > 0)
          .map((l, i) => fresh(`${id}-${i}`, l.item, String(l.qty - (o.got[l.item] ?? 0))))
      : [];
  };
  const first = order ?? openOrders[0]?.id ?? "none";
  const [against, setAgainst] = useState(first);
  const [entries, setEntries] = useState<Entry[]>(() => linesOf(first));
  const [supplier, setSupplier] = useState<StockSupplier | "">("");
  const [dn, setDn] = useState("");
  const [packs, setPacks] = useState<"yes" | "no" | "">("");
  const [add, setAdd] = useState("");
  const [seq, setSeq] = useState(1);
  const ord = s.orders.find((o) => o.id === against);
  const item = (id: string) => s.items.find((i) => i.id === id)!;
  const sup = ord?.supplier ?? (supplier || undefined);
  const supWord = ord?.fromFacility ?? (sup ? SUPPLIER_WORD[sup] : "");
  const anyCold = entries.some((e) => cold(item(e.item)));
  const set = (key: string, patch: Partial<Entry>) =>
    setEntries((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const itemsHere = [
    ...new Set([...(ord?.lines.map((l) => l.item) ?? []), ...entries.map((e) => e.item)]),
  ];
  const gotNow = (id: string) =>
    entries.filter((e) => e.item === id).reduce((n, e) => n + (Number(e.qty) || 0), 0);
  const due = (id: string) => {
    const l = ord?.lines.find((x) => x.item === id);
    return l ? l.qty - (ord!.got[id] ?? 0) : 0;
  };
  const bad = entries.find(
    (e) =>
      e.lot.trim().length < 3 ||
      !e.exp ||
      !(Number(e.qty) > 0) ||
      (cold(item(e.item)) && !TEMP_RE.test(e.temp.trim())) ||
      !e.cond,
  );
  const badWord = (e: Entry) => {
    const n = item(e.item).name;
    if (e.lot.trim().length < 3) return `Type the lot number: ${n}`;
    if (!e.exp) return `Choose the expiry: ${n}`;
    if (!(Number(e.qty) > 0)) return `Say how many: ${n}`;
    if (cold(item(e.item)) && !TEMP_RE.test(e.temp.trim()))
      return `Type the temperature on arrival, one decimal: ${n}`;
    return `Say how it arrived: ${n}`;
  };
  const results = entries.map((e) => ({
    e,
    it: item(e.item),
    o: outcome(s, item(e.item), e, packs),
  }));
  const quarantined = results.filter((r) => r.o.state === "quarantine");
  const disc = itemsHere
    .filter((id) => ord?.lines.some((l) => l.item === id))
    .map((id) => ({ id, d: gotNow(id) - due(id) }))
    .filter((x) => x.d !== 0);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Receive a delivery"
      description="Count against the delivery note, lot by lot."
      submit={quarantined.length ? "Receive, with lots quarantined" : "Receive"}
      missing={
        !entries.length
          ? "Add what arrived"
          : !sup
            ? "Choose where it came from"
            : dn.trim().length < 3
              ? "Type the delivery note number"
              : anyCold && !packs
                ? "Say whether the cold items came in cold packs"
                : bad
                  ? badWord(bad)
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const from = `${supWord} · ${dn.trim()}`;
          for (const { e, it, o } of results) {
            d.seq += 1;
            const lotNo = e.lot.trim().toUpperCase();
            const why = [
              e.cond === "damaged" && "Arrived damaged",
              o.excursion &&
                (packs === "no" ? "No cold packs on arrival" : `Arrived at ${e.temp.trim()} °C`),
              o.short && `Expires in ${o.months} months, under ${s.stockPolicy.rejectBelow}`,
            ].filter(Boolean);
            d.lots.push({
              id: `lt${d.seq}`,
              item: it.id,
              lot: lotNo,
              expires: EXPIRY[o.months - 1]!.label,
              months: o.months,
              qty: Number(e.qty),
              state:
                o.state === "quarantine"
                  ? "quarantined"
                  : o.state === "held"
                    ? "received"
                    : "accepted",
              note: why.length ? `${why.join("; ")}: tell the supplier` : undefined,
              from,
              receivedAt: `today ${NOW.time}`,
              receivedBy: me,
              arrivalTemp: cold(it) ? `${e.temp.trim()} °C` : undefined,
              excursion: o.excursion || undefined,
              order: ord?.id,
            });
            const row: Omit<BinRow, "balance"> = {
              at: `today ${NOW.time}`,
              kind: "received",
              qty: Number(e.qty),
              lot: lotNo,
              ref: dn.trim(),
              by: me,
              note: o.state === "quarantine" ? "Quarantined on arrival" : undefined,
            };
            const card = d.items.find((y) => y.id === it.id)!;
            const balance = d.lots
              .filter((l) => l.item === it.id && l.state !== "finished")
              .reduce((n, l) => n + l.qty, 0);
            card.bin.unshift({ ...row, balance });
            if (o.excursion) {
              d.seq += 1;
              d.ncs.unshift({
                id: `NC-00${d.seq}`,
                title: `${it.name} lot ${lotNo} arrived outside the cold chain`,
                source: "temperature",
                found: `today ${NOW.time}`,
                by: me,
                owner: null,
                status: "open",
                actions: [],
              });
            }
          }
          if (ord) {
            const x = d.orders.find((y) => y.id === ord.id)!;
            for (const id of itemsHere) x.got[id] = (x.got[id] ?? 0) + gotNow(id);
            x.notes.push(dn.trim());
            x.state = x.lines.every((l) => (x.got[l.item] ?? 0) >= l.qty) ? "received" : "part";
          }
          log(
            d,
            me,
            "Stock",
            quarantined.length ? "Received a delivery, lots quarantined" : "Received a delivery",
            `${dn.trim()} · ${supWord}${ord ? ` · against ${ord.id}` : ""} · ${results
              .map((r) => `${r.it.name} ${r.e.lot.trim().toUpperCase()} × ${r.e.qty}`)
              .join(" · ")}`,
          );
        });
        say(
          disc.some((x) => x.d < 0)
            ? "Received. Short lines: raise a discrepancy report with the supplier."
            : quarantined.length
              ? "Received. Quarantined lots stay off the bench."
              : results.some((r) => r.o.state === "held")
                ? "Received. Accept each new lot before it is used."
                : "Received and usable.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Delivery · ${dn.trim() || "note …"}`}
              lines={[
                `From ${supWord || "…"}${ord ? `, against ${ord.id}` : ", no request"}`,
                ...results.map(
                  (r) =>
                    `${r.it.name} · ${r.e.lot.trim().toUpperCase() || "lot …"} · ${r.e.qty || "…"} ${r.it.unit} · ${OUTCOME_WORD[r.o.state].toLowerCase()}`,
                ),
                anyCold &&
                  (packs === "yes"
                    ? "Cold items arrived in cold packs"
                    : packs === "no"
                      ? "No cold packs: cold items quarantined"
                      : "Cold packs …"),
                ...disc.map(
                  (x) =>
                    `${item(x.id).name}: ${x.d < 0 ? `short by ${-x.d}` : `over by ${x.d}`} against the request`,
                ),
                "A row on each stock card",
                byLine(me),
              ]}
              after={
                disc.some((x) => x.d < 0)
                  ? "Short or over: the delivery note is signed with the discrepancy, and a discrepancy report goes to the supplier (EMHS Manual 2023, 5.3)."
                  : undefined
              }
            />
            {itemsHere.map((id) => {
              const lv = stockOf(s, item(id));
              const add2 = results
                .filter((r) => r.it.id === id && r.o.state === "usable")
                .reduce((n, r) => n + (Number(r.e.qty) || 0), 0);
              return add2 ? (
                <Change
                  key={id}
                  label={`${item(id).name}, usable`}
                  from={lv.onHand}
                  to={lv.onHand + add2}
                />
              ) : null;
            })}
          </>
        }
      >
        <PickField
          label="Against"
          value={against}
          onChange={(v) => {
            setAgainst(v);
            setEntries(linesOf(v));
          }}
          options={[
            ...openOrders.map((o) => ({
              value: o.id,
              label: `${o.id} · ${SUPPLIER_WORD[o.supplier]} · ${o.at}${o.urgency === "emergency" ? " · emergency" : ""}`,
            })),
            { value: "none", label: "No request: a donation or other delivery" },
          ]}
        />
        {!ord ? (
          <ChipPick<StockSupplier>
            label="From"
            value={supplier}
            onChange={setSupplier}
            options={opts(SUPPLIER_WORD)}
          />
        ) : null}
        <TextField
          label="Delivery note number"
          value={dn}
          onChange={setDn}
          placeholder="As printed on the note"
        />
        {anyCold ? (
          <ChipPick
            label="Cold items in cold packs or a cold box"
            value={packs}
            onChange={setPacks}
            note="If not, do not receive them into stock (EMHS Manual 2023, 5.3.4)"
            options={[
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ]}
          />
        ) : null}
        {itemsHere.map((id) => {
          const it = item(id);
          const mine = results.filter((r) => r.it.id === id);
          const d = due(id);
          const got = gotNow(id);
          const onOrder = !!ord?.lines.some((l) => l.item === id);
          return (
            <div key={id} className="flex flex-col gap-2">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-ui text-tk-ink font-semibold">{it.name}</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {onOrder ? (
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      Due {d} · now {got}
                    </span>
                  ) : null}
                  {onOrder ? (
                    got === d ? (
                      <Tag state="done">Complete</Tag>
                    ) : got < d ? (
                      <Tag state="doing">Short by {d - got}</Tag>
                    ) : (
                      <Tag state="doing">Over by {got - d}</Tag>
                    )
                  ) : null}
                </span>
              </span>
              {mine.map(({ e, o }) => (
                <LotEntry
                  key={e.key}
                  e={e}
                  it={it}
                  o={o}
                  onChange={(patch) => set(e.key, patch)}
                  onRemove={() => setEntries((xs) => xs.filter((x) => x.key !== e.key))}
                />
              ))}
              {!mine.length ? (
                <span className="text-cap text-tk-ink-3">Not in this delivery.</span>
              ) : null}
              <span>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    setEntries((xs) => [...xs, fresh(`n${seq}`, id)]);
                    setSeq(seq + 1);
                  }}
                >
                  {mine.length ? "Another lot of this item" : "Add a lot"}
                </Button>
              </span>
            </div>
          );
        })}
        <PickField
          label="Something else arrived"
          value={add}
          placeholder="Choose an item to add"
          onChange={(v) => {
            setAdd("");
            if (v) {
              setEntries((xs) => [...xs, fresh(`n${seq}`, v)]);
              setSeq(seq + 1);
            }
          }}
          options={s.items
            .filter((i) => !itemsHere.includes(i.id))
            .map((i) => ({ value: i.id, label: i.name }))}
        />
      </DialogCols>
    </FormDialog>
  );
}

function LotEntry({
  e,
  it,
  o,
  onChange,
  onRemove,
}: {
  e: Entry;
  it: StockItem;
  o: ReturnType<typeof outcome>;
  onChange: (patch: Partial<Entry>) => void;
  onRemove: () => void;
}) {
  const { s } = useLab();
  return (
    <div className="bg-tk-sunk rounded-ctl flex flex-col gap-3 px-3 py-3">
      <div className="grid gap-3 @md:grid-cols-2">
        <TextField
          label="Lot number"
          value={e.lot}
          onChange={(v) => onChange({ lot: v })}
          placeholder="As printed on the box"
        />
        <PickField
          label="Expires"
          value={e.exp}
          onChange={(v) => onChange({ exp: v })}
          placeholder="Choose the month"
          options={EXPIRY}
        />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many</span>
          <Input
            aria-label={`How many, ${it.name}`}
            inputMode="numeric"
            unit={it.unit}
            value={e.qty}
            onChange={(x) => onChange({ qty: x.target.value.replace(/\D/g, "") })}
            className={cx("w-44", NUM)}
          />
        </div>
        {cold(it) ? (
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">On arrival</span>
            <Input
              aria-label={`Temperature on arrival, ${it.name}`}
              inputMode="decimal"
              unit="°C"
              value={e.temp}
              onChange={(x) => onChange({ temp: x.target.value.replace(/[^\d.-]/g, "") })}
              className={cx("w-32", NUM)}
            />
          </div>
        ) : null}
      </div>
      <ChipPick
        label="How it arrived"
        value={e.cond}
        onChange={(v) => onChange({ cond: v })}
        options={[
          { value: "ok", label: "Intact, sealed, labelled" },
          { value: "damaged", label: "Damaged, leaking or unsealed" },
        ]}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        {o.excursion ? (
          <StatusTag tone="caution">
            Outside {it.store === "frozen" ? "−20 °C" : "2–8 °C"}
          </StatusTag>
        ) : null}
        {o.short ? (
          <StatusTag tone="caution">
            Short expiry: under {s.stockPolicy.rejectBelow} months
          </StatusTag>
        ) : null}
        {!o.short && o.waste ? (
          <StatusTag tone="caution">About {o.waste} would expire unused</StatusTag>
        ) : null}
        {e.exp && e.qty && e.cond && (!cold(it) || e.temp) ? (
          <Tag state={o.state === "usable" ? "live" : "todo"}>{OUTCOME_WORD[o.state]}</Tag>
        ) : null}
        <Button size="s" tone="ghost" onClick={onRemove}>
          Remove
        </Button>
      </div>
      {o.short ? (
        <span className="text-cap text-tk-ink-2">
          Lab supplies with under 3 months left are refused at receipt (EMHS Manual 2023, 5.3.3).
        </span>
      ) : null}
    </div>
  );
}
