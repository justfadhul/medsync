/**
 * Receive a delivery (canvas "Receive a delivery"): one line per batch on the delivery note. Packs × per pack is
 * the quantity; a line can be part rejected, with the reason, and part sent straight on to a place. Controlled
 * lines need a witness. Saving adds the batches to the place, writes the goods-received note and puts the rejected
 * packs in quarantine. No strength is shown and nothing here is a real supplier record.
 */
import type { PlaceId } from "./pharmacy-data";
import { useState } from "react";

import { Button, Checkbox, Code, cx, FOCUS, NUM, RollNumber } from "@/components/tether-kit";
import { FormDialog, PickField, Quiet, TextField } from "./desk-frame";
import { medName, MEDS, NOW, placeName } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { INFO, ugx } from "./pharmacy-med-info";
import { WitnessStep } from "./pharmacy-parts";
import { cost, monthsFromNow, send, SUPPLIED, tidyMonth } from "./pharmacy-store-logic";

interface RLine {
  key: number;
  med: string;
  batch: string;
  expiry: string;
  packs: string;
  per: string;
  cost: string;
  asked?: number;
  rejectOn: boolean;
  reject: string;
  why: string;
  fwdOn: boolean;
  fwd: string;
  to: PlaceId | "";
}
interface Draft {
  order: string;
  from: string;
  supplier: string;
  note: string;
  into: PlaceId;
  lines: RLine[];
}
interface Grn {
  no: string;
  into: PlaceId;
  from: string;
  note: string;
  witness: string | null;
  rows: { med: string; batch: string; expiry: string; got: number; lost: string; cost: number }[];
}

const SOURCES = [
  "A supplier",
  "The main store",
  "Borrowed from another facility",
  "Returned from a ward",
];
const SUPPLIERS = ["National Medical Stores", "Joint Medical Store", "Another supplier"];
const WHYS = [
  "damaged or broken",
  "the wrong item",
  "the expiry is too short",
  "the seal is broken",
  "it was not ordered",
];
const ORDERS = [
  { value: "none", label: "No order" },
  { value: "jms", label: "Joint Medical Store top-up · sent Mon 30 Nov" },
  { value: "nms", label: "National Medical Stores · this cycle" },
];
const n0 = (n: number) => n.toLocaleString("en-US");
const num = (v: string) => Number(v) || 0;
const digits = (v: string) => v.replace(/\D/g, "");
const packOf = (med: string) => INFO[med]?.packs[0] ?? 1;

let seq = 0;
const blank = (med = "", asked?: number): RLine => ({
  key: ++seq,
  med,
  batch: "",
  expiry: "",
  packs: asked && med ? String(Math.ceil(asked / packOf(med))) : "",
  per: med ? String(packOf(med)) : "",
  cost: med ? String(packOf(med) * cost(med)) : "",
  asked,
  rejectOn: false,
  reject: "",
  why: WHYS[0]!,
  fwdOn: false,
  fwd: "",
  to: "",
});
const fresh = (): Draft => ({
  order: "none",
  from: SOURCES[0]!,
  supplier: SUPPLIERS[0]!,
  note: "",
  into: "store",
  lines: [blank()],
});
/** The draft survives closing the dialog, for this visit only. */
let kept: Draft | null = null;
function keep(d: Draft | null) {
  kept = d;
}
const keptDraft = () => kept;

const CELL = cx(
  "border-tk-line rounded-ctl text-ui bg-tk-surface text-tk-ink h-8 min-w-0 border px-2",
  FOCUS,
);

export function ReceiveFlow({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const [d, setD] = useState<Draft>(() => keptDraft() ?? fresh());
  const [witness, setWitness] = useState<string | null>(null);
  const [done, setDone] = useState<Grn | null>(null);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const line = (key: number, p: Partial<RLine>) =>
    setD((x) => ({ ...x, lines: x.lines.map((l) => (l.key === key ? { ...l, ...p } : l)) }));
  const pickMed = (key: number, med: string) =>
    line(key, { med, per: String(packOf(med)), cost: String(packOf(med) * cost(med)) });

  const used = d.lines.filter((l) => l.med);
  const hasCd = used.some((l) => MEDS.find((m) => m.id === l.med)?.controlled);
  const kept_ = (l: RLine) => Math.max(0, num(l.packs) - (l.rejectOn ? num(l.reject) : 0));
  const total = used.reduce((n, l) => n + kept_(l) * num(l.cost), 0);
  const bad = (l: RLine): string | null =>
    !l.batch.trim()
      ? "the batch number"
      : monthsFromNow(l.expiry) == null
        ? "the expiry as month and year, like Mar 2028"
        : monthsFromNow(l.expiry)! < 0
          ? "an expiry that has not passed"
          : !(num(l.packs) > 0)
            ? "the packs"
            : !(num(l.per) > 0)
              ? "how many per pack"
              : l.rejectOn && !(num(l.reject) > 0 && num(l.reject) <= num(l.packs))
                ? "how many packs are rejected"
                : l.fwdOn && !(num(l.fwd) > 0 && num(l.fwd) <= kept_(l))
                  ? "how many packs go straight on"
                  : l.fwdOn && !l.to
                    ? "the place it goes on to"
                    : null;
  const firstBad = used.map((l) => ({ l, b: bad(l) })).find((x) => x.b);
  const missing = !used.length
    ? "Add at least one line"
    : d.from === SOURCES[0] && !d.note.trim()
      ? "Type the delivery note number"
      : firstBad
        ? `${medName(firstBad.l.med)}: type ${firstBad.b}`
        : hasCd && !witness
          ? "A controlled medicine needs a witness"
          : undefined;

  const fromWord = d.from === SOURCES[0] ? d.supplier : d.from;

  const save = () => {
    const no = `GRN-${String(126 + s.store.received).padStart(4, "0")}`;
    const rows: Grn["rows"] = [];
    mut((x) => {
      const dl = {
        id: `DL-${89 + x.store.received}`,
        note: d.note.trim() ? `Delivery note ${d.note.trim()}` : no,
        supplier: fromWord,
        arrived: `Today, ${NOW.time}`,
        state: "put_away" as const,
        witness: witness ?? undefined,
        lines: [] as {
          med: string;
          batch: string;
          expires: string;
          ordered: number;
          counted: string;
        }[],
      };
      for (const l of used) {
        const per = num(l.per);
        const got = kept_(l) * per;
        const rej = l.rejectOn ? num(l.reject) * per : 0;
        const expires = tidyMonth(l.expiry);
        const months = monthsFromNow(l.expiry) ?? 12;
        const batch = l.batch.trim().toUpperCase();
        if (got > 0) {
          const same = x.batches.find(
            (b) => b.place === d.into && b.med === l.med && b.batch === batch && !b.recalled,
          );
          if (same) same.units += got;
          else {
            x.seq += 1;
            x.batches.push({
              id: `b${x.seq}`,
              med: l.med,
              place: d.into,
              batch,
              expires,
              months,
              units: got,
            });
            if (d.into === "store") x.store.toShelve.push(`b${x.seq}`);
          }
        }
        if (rej > 0) {
          x.seq += 1;
          x.store.quar.unshift({
            id: `q${x.seq}`,
            med: l.med,
            batch,
            why: `Rejected at receipt: ${l.why}`,
            qty: rej,
            value: rej * (num(l.cost) / per),
          });
        }
        dl.lines.push({
          med: l.med,
          batch,
          expires,
          ordered: l.asked ?? num(l.packs) * per,
          counted: String(got),
        });
        const short =
          l.asked != null && num(l.packs) * per < l.asked ? l.asked - num(l.packs) * per : 0;
        rows.push({
          med: l.med,
          batch,
          expiry: expires,
          got,
          lost: [rej ? `${n0(rej)} rejected: ${l.why}` : "", short ? `${n0(short)} short` : ""]
            .filter(Boolean)
            .join(" · "),
          cost: kept_(l) * num(l.cost),
        });
      }
      x.deliveries.unshift(dl);
      x.store.received += 1;
      x.seq += 1;
      x.audit.unshift({
        id: `a${x.seq}`,
        at: NOW.time,
        today: true,
        who: me,
        cat: "Stock movement",
        action: "Delivery received",
        details: `${no} · ${fromWord} · ${used.length} ${used.length === 1 ? "line" : "lines"} · ${ugx(total)} · into ${placeName(d.into)}`,
        witness,
        tags: rows.some((r) => r.lost) ? ["not matching"] : [],
      });
      for (const l of used)
        if (l.fwdOn && l.to && d.into === "store")
          send(
            x,
            me,
            {
              kind: "Urgent send",
              from: "store",
              to: l.to,
              why: "Straight on from receipt",
              witness,
            },
            [{ med: l.med, qty: num(l.fwd) * num(l.per) }],
          );
    });
    setDone({ no, into: d.into, from: fromWord, note: d.note.trim(), witness, rows });
  };

  if (done)
    return (
      <FormDialog
        open
        wide
        onClose={onClose}
        title={`Added to ${placeName(done.into)}`}
        description={`Goods-received note ${done.no} · from ${done.from}${done.note ? ` · delivery note ${done.note}` : ""} · ${NOW.day}, ${NOW.time}`}
        submit="Receive another delivery"
        onSubmit={() => {
          setD(fresh());
          setWitness(null);
          setDone(null);
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <caption className="sr-only">Goods-received note</caption>
            <thead className="border-tk-line border-b">
              <tr>
                {["Medicine", "Batch", "Expiry", "Received", "Rejected or short", "Cost"].map(
                  (h, i) => (
                    <th
                      key={h}
                      scope="col"
                      className={cx(
                        "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap",
                        i === 3 || i === 5 ? "text-right" : "text-left",
                      )}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {done.rows.map((r) => (
                <tr key={r.med + r.batch} className="border-tk-line text-ui text-tk-ink-2 border-b">
                  <td className="text-tk-ink px-3 py-2 font-medium">{medName(r.med)}</td>
                  <td className="px-3 py-2">
                    <Code>{r.batch}</Code>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.expiry}</td>
                  <td className={cx("px-3 py-2 text-right whitespace-nowrap", NUM)}>
                    {n0(r.got)} {INFO[r.med]?.unit ?? "unit"}s
                  </td>
                  <td className="px-3 py-2">{r.lost || "None"}</td>
                  <td className={cx("px-3 py-2 text-right whitespace-nowrap", NUM)}>
                    {ugx(r.cost)}
                  </td>
                </tr>
              ))}
              <tr className="text-ui text-tk-ink">
                <td colSpan={5} className="px-3 py-2 font-semibold">
                  Total
                </td>
                <td className={cx("px-3 py-2 text-right font-semibold whitespace-nowrap", NUM)}>
                  {ugx(done.rows.reduce((n, r) => n + r.cost, 0))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Quiet>
          Received by {me}
          {done.witness ? ` · witnessed by ${done.witness}` : ""}. The batches are waiting on Put
          away; rejected packs are in Quarantine.
        </Quiet>
      </FormDialog>
    );

  return (
    <FormDialog
      open
      wide
      onClose={() => {
        keep(null);
        onClose();
      }}
      title="Receive a delivery"
      description="One line per batch on the delivery note."
      submit={`Add to ${placeName(d.into)}`}
      missing={missing}
      onSubmit={() => {
        keep(null);
        save();
      }}
      extra={
        <Button
          onClick={() => {
            keep(d);
            say("Draft saved. Open Receive a delivery to carry on.");
            onClose();
          }}
        >
          Save draft
        </Button>
      }
    >
      <div className="grid gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
        <PickField
          label="Against an order"
          value={d.order}
          options={ORDERS}
          onChange={(v) =>
            v === "jms"
              ? set({
                  order: v,
                  supplier: SUPPLIERS[1]!,
                  from: SOURCES[0]!,
                  lines: [blank("g", 100)],
                })
              : v === "nms"
                ? set({
                    order: v,
                    supplier: SUPPLIERS[0]!,
                    from: SOURCES[0]!,
                    lines: s.order.lines.filter((l) => !l.cut).map((l) => blank(l.med, l.propose)),
                  })
                : set({ order: v })
          }
        />
        <PickField
          label="From"
          value={d.from}
          onChange={(v) => set({ from: v })}
          options={SOURCES.map((x) => ({ value: x, label: x }))}
        />
        {d.from === SOURCES[0] ? (
          <PickField
            label="Supplier"
            value={d.supplier}
            onChange={(v) => set({ supplier: v })}
            options={SUPPLIERS.map((x) => ({ value: x, label: x }))}
          />
        ) : null}
        <TextField
          label="Delivery note no."
          value={d.note}
          onChange={(v) => set({ note: v })}
          optional={d.from !== SOURCES[0]}
        />
        <PickField
          label="Into"
          value={d.into}
          onChange={(v) => set({ into: v })}
          options={(["store", ...SUPPLIED] as PlaceId[]).map((p) => ({
            value: p,
            label: placeName(p),
          }))}
        />
      </div>

      <div className="bg-tk-sunk rounded-panel flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <span className="text-cap text-tk-ink-2">
          Scan a pack to add its line with the batch and expiry filled in. No scanner is linked in
          this demo.
        </span>
        <Button
          size="s"
          onClick={() =>
            setD((x) => ({
              ...x,
              lines: [
                ...x.lines.filter((l) => l.med),
                { ...blank("c"), batch: "C-0519", expiry: "Aug 2028", packs: "1" },
              ],
            }))
          }
        >
          Try a Paracetamol pack
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {d.lines.map((l, i) => {
          const q = num(l.packs) * num(l.per);
          const u = INFO[l.med]?.unit ?? "unit";
          return (
            <fieldset
              key={l.key}
              className="border-tk-line rounded-panel m-0 flex flex-col gap-2 border p-3"
            >
              <legend className="text-cap text-tk-ink-3 px-1">Line {i + 1}</legend>
              <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-[minmax(0,2fr)_repeat(5,minmax(0,1fr))_auto]">
                <label className="col-span-2 flex flex-col gap-1 @3xl:col-span-1">
                  <span className="text-cap text-tk-ink-3">Medicine</span>
                  <select
                    value={l.med}
                    onChange={(e) => pickMed(l.key, e.target.value)}
                    className={cx(CELL, "w-full")}
                  >
                    <option value="">Choose a medicine</option>
                    {MEDS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.form}
                      </option>
                    ))}
                  </select>
                </label>
                {(
                  [
                    ["Batch", "batch", "", false],
                    ["Expiry", "expiry", "Mar 2028", false],
                    ["Packs", "packs", "", true],
                    ["Per pack", "per", "", true],
                    ["Cost, UGX a pack", "cost", "", true],
                  ] as const
                ).map(([label, k, ph, isNum]) => (
                  <label key={k} className="flex flex-col gap-1">
                    <span className="text-cap text-tk-ink-3 whitespace-nowrap">{label}</span>
                    <input
                      value={l[k]}
                      placeholder={ph}
                      inputMode={isNum ? "numeric" : undefined}
                      onChange={(e) =>
                        line(l.key, { [k]: isNum ? digits(e.target.value) : e.target.value })
                      }
                      className={cx(CELL, "w-full", isNum && cx("text-right", NUM))}
                    />
                  </label>
                ))}
                <span className="flex items-end">
                  <Button
                    size="s"
                    tone="ghost"
                    disabledReason={
                      d.lines.length === 1 ? "A delivery has at least one line" : undefined
                    }
                    onClick={() =>
                      setD((x) => ({ ...x, lines: x.lines.filter((y) => y.key !== l.key) }))
                    }
                  >
                    Remove
                  </Button>
                </span>
              </div>
              {l.med ? (
                <>
                  <p className={cx("text-cap text-tk-ink-2 m-0", NUM)}>
                    Quantity: {n0(q)} {u}s
                    {num(l.packs) && num(l.per) ? ` (${n0(num(l.packs))} × ${n0(num(l.per))})` : ""}
                    {num(l.cost) && num(l.per) ? ` · ${ugx(num(l.cost) / num(l.per))} a ${u}` : ""}
                    {num(l.packs) && num(l.cost) ? ` · line ${ugx(kept_(l) * num(l.cost))}` : ""}
                    {l.asked != null ? ` · ${n0(l.asked)} asked on the order` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <Checkbox
                        label="Reject some packs"
                        checked={l.rejectOn}
                        onChange={(e) => line(l.key, { rejectOn: e.target.checked })}
                      />
                      {l.rejectOn ? (
                        <>
                          <input
                            aria-label={`Packs rejected, line ${i + 1}`}
                            inputMode="numeric"
                            value={l.reject}
                            onChange={(e) => line(l.key, { reject: digits(e.target.value) })}
                            className={cx(CELL, "w-16 text-right", NUM)}
                          />
                          <span className="text-cap text-tk-ink-2">packs because</span>
                          <select
                            aria-label={`Why rejected, line ${i + 1}`}
                            value={l.why}
                            onChange={(e) => line(l.key, { why: e.target.value })}
                            className={cx(CELL, "w-auto")}
                          >
                            {WHYS.map((w) => (
                              <option key={w}>{w}</option>
                            ))}
                          </select>
                        </>
                      ) : null}
                    </span>
                    {d.into === "store" ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <Checkbox
                          label="Send some straight on"
                          checked={l.fwdOn}
                          onChange={(e) => line(l.key, { fwdOn: e.target.checked })}
                        />
                        {l.fwdOn ? (
                          <>
                            <input
                              aria-label={`Packs sent straight on, line ${i + 1}`}
                              inputMode="numeric"
                              value={l.fwd}
                              onChange={(e) => line(l.key, { fwd: digits(e.target.value) })}
                              className={cx(CELL, "w-16 text-right", NUM)}
                            />
                            <span className="text-cap text-tk-ink-2">packs to</span>
                            <select
                              aria-label={`Place, line ${i + 1}`}
                              value={l.to}
                              onChange={(e) => line(l.key, { to: e.target.value as PlaceId })}
                              className={cx(CELL, "w-auto")}
                            >
                              <option value="">Choose the place</option>
                              {SUPPLIED.map((p) => (
                                <option key={p} value={p}>
                                  {placeName(p)}
                                </option>
                              ))}
                            </select>
                          </>
                        ) : null}
                      </span>
                    ) : null}
                  </div>
                </>
              ) : null}
            </fieldset>
          );
        })}
        <div className="flex flex-wrap items-center gap-3">
          <Button size="s" onClick={() => setD((x) => ({ ...x, lines: [...x.lines, blank()] }))}>
            Add a line
          </Button>
          <span className="text-cap text-tk-ink-3">
            Same batch twice? It adds to the one already here.
          </span>
        </div>
      </div>

      {hasCd ? (
        <WitnessStep
          what={`Controlled lines on this delivery · into ${placeName(d.into)}`}
          value={witness}
          onChange={setWitness}
        />
      ) : null}
      <p className={cx("text-ui text-tk-ink m-0 font-medium", NUM)}>
        <RollNumber
          value={`${used.length} ${used.length === 1 ? "line" : "lines"} · ${ugx(total)}`}
        />
      </p>
    </FormDialog>
  );
}
