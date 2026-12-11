/**
 * Stock (real workspace: /pharmacy/stock/*): Medicines and supplies, with the recall, and the Store with its
 * sections (requisitions, dispatches, counts, orders, expiry) and Receive a delivery. Every figure is a count of
 * units from sample batches.
 */
import type { Batch, CountSheet, Delivery, Requisition } from "./pharmacy-data";
import { useState } from "react";

import {
  Button,
  Checkbox,
  Code,
  DataTable,
  EmptyState,
  Label,
  NumberInput,
  ProgressBar,
  Select,
  StatusTabs,
  Tag,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  PickField,
  Quiet,
  Stat,
  StatRow,
  Sub,
  TextField,
  Views,
} from "./desk-frame";
import { medName, MEDS, NOW, placeName } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { MedName, WitnessStep } from "./pharmacy-parts";

/* ─── Medicines and supplies ────────────────────────────────────────────────────────────────────────── */

type Filter = "all" | "out" | "expiring" | "recalled";
const total = (bs: Batch[]) => bs.reduce((n, b) => n + b.units, 0);

export function MedicinesPage() {
  const { s } = usePharm();
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [recall, setRecall] = useState<string | null>(null);
  const rows = MEDS.map((m) => {
    const bs = s.batches.filter((b) => b.med === m.id);
    const live = bs.filter((b) => !b.recalled);
    return {
      m,
      bs,
      units: total(live),
      places: new Set(live.filter((b) => b.units > 0).map((b) => b.place)).size,
      outAt: live.filter((b) => b.units === 0).map((b) => placeName(b.place)),
      soon: live.some((b) => b.months <= 3 && b.units > 0),
      recalled: bs.some((b) => b.recalled),
      first: [...live].sort((a, b) => a.months - b.months)[0],
    };
  });
  const is: Record<Filter, (r: (typeof rows)[number]) => boolean> = {
    all: () => true,
    out: (r) => r.units === 0 || r.outAt.length > 0,
    expiring: (r) => r.soon,
    recalled: (r) => r.recalled,
  };
  const shown = rows.filter(is[filter]);
  return (
    <>
      <StatRow>
        <Stat label="Medicines and supplies" value={rows.length} />
        <Stat label="Out somewhere" value={rows.filter(is.out).length} />
        <Stat label="Expiring within 3 months" value={rows.filter(is.expiring).length} />
        <Stat label="Recalled" value={rows.filter(is.recalled).length} />
      </StatRow>
      <Panel
        title="Every medicine in every place"
        count={shown.length}
        aside="Worked out from the ledger"
        actions={
          <StatusTabs
            label="Show"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: "all", label: "All" },
              { value: "out", label: "Out", count: rows.filter(is.out).length },
              { value: "expiring", label: "Expiring", count: rows.filter(is.expiring).length },
              { value: "recalled", label: "Recalled", count: rows.filter(is.recalled).length },
            ]}
          />
        }
      >
        <DataTable
          label="Medicines and supplies"
          rows={shown}
          rowKey={(r) => r.m.id}
          empty={<EmptyState title="Nothing matches this filter" />}
          columns={[
            {
              key: "med",
              head: "Medicine",
              primary: true,
              cell: (r) => <MedName id={r.m.id} />,
            },
            { key: "ven", head: "Class", cell: (r) => <Label>{r.m.ven}</Label> },
            {
              key: "units",
              head: "On hand",
              align: "right",
              sort: (a, b) => a.units - b.units,
              cell: (r) => `${r.units.toLocaleString("en-GB")} units`,
            },
            { key: "places", head: "Places", align: "right", cell: (r) => r.places },
            {
              key: "exp",
              head: "Earliest expiry",
              cell: (r) => (r.first ? r.first.expires : "No batch"),
            },
            {
              key: "state",
              head: "State",
              cell: (r) => (
                <span className="flex flex-wrap gap-1">
                  {r.recalled ? <Tag state="doing">Recalled</Tag> : null}
                  {r.units === 0 ? (
                    <Tag state="doing">Out</Tag>
                  ) : r.outAt.length ? (
                    <Tag>Out at {r.outAt.join(", ")}</Tag>
                  ) : null}
                  {r.soon ? <Tag>Expiring</Tag> : null}
                  {!r.recalled && !r.outAt.length && !r.soon && r.units > 0 ? (
                    <span className="text-cap text-tk-ink-3">OK</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: "act",
              head: "Action",
              cell: (r) => (
                <Button size="s" aria-label={`Open ${r.m.name}`} onClick={() => setOpen(r.m.id)}>
                  Open
                </Button>
              ),
            },
          ]}
        />
      </Panel>
      {open ? (
        <FormDialog
          open
          wide
          onClose={() => setOpen(null)}
          title={medName(open)}
          description="Each batch in each place, from the ledger. Nothing here is typed in: a balance changes only by a movement."
          extra={
            <Button
              onClick={() => {
                setRecall(open);
                setOpen(null);
              }}
            >
              Recall a batch
            </Button>
          }
        >
          <DataTable
            label={`Batches of ${medName(open)}`}
            rows={s.batches.filter((b) => b.med === open)}
            rowKey={(b) => b.id}
            empty={<EmptyState title="No batch has been received yet" />}
            columns={[
              { key: "place", head: "Place", primary: true, cell: (b) => placeName(b.place) },
              { key: "batch", head: "Batch", cell: (b) => <Code>{b.batch}</Code> },
              { key: "exp", head: "Expires", cell: (b) => b.expires },
              { key: "units", head: "On hand", align: "right", cell: (b) => `${b.units} units` },
              {
                key: "state",
                head: "State",
                cell: (b) =>
                  b.recalled ? (
                    <Tag state="doing">Recalled: blocked</Tag>
                  ) : b.units === 0 ? (
                    <Tag>Out</Tag>
                  ) : (
                    <span className="text-cap text-tk-ink-3">Can be used</span>
                  ),
              },
            ]}
          />
        </FormDialog>
      ) : null}
      {recall ? <RecallDialog key={recall} medId={recall} onClose={() => setRecall(null)} /> : null}
    </>
  );
}

function RecallDialog({ medId, onClose }: { medId: string; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const batches = [
    ...new Set(s.batches.filter((b) => b.med === medId && !b.recalled).map((b) => b.batch)),
  ];
  const [batch, setBatch] = useState(batches[0] ?? "");
  const [why, setWhy] = useState("");
  const held = s.batches.filter((b) => b.med === medId && b.batch === batch);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Recall a batch: ${medName(medId)}`}
      description="Find it, take it off the shelves, tell the patients."
      submit="Block the batch everywhere"
      missing={
        !batch
          ? "No batch of this medicine can be recalled"
          : why.trim().length < 3
            ? "Write the reason first (at least 3 letters)."
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const b of d.batches) if (b.med === medId && b.batch === batch) b.recalled = true;
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Stock movement",
            action: "Moved to quarantine",
            details: `${medName(medId)} · batch ${batch} recalled: ${why.trim()}`,
            witness: null,
            tags: [],
          });
        });
        say(`Batch ${batch} is blocked at every place`);
        onClose();
      }}
    >
      <PickField
        label="Batch"
        value={batch}
        onChange={setBatch}
        options={batches.map((b) => ({ value: b, label: b }))}
      />
      <Sub>Where it is now</Sub>
      <Lines label="Where the batch is">
        {held.map((b) => (
          <Line key={b.id} title={placeName(b.place)} meta={`${b.units} units`} />
        ))}
      </Lines>
      <TextField
        label="Reason"
        value={why}
        onChange={setWhy}
        placeholder="The recall notice's number"
      />
      <p className="text-cap text-tk-ink-3 m-0">
        The ledger refuses a recalled batch at every hand-over from then on. Patients supplied from
        it are listed for a call; the list is not drawn in this preview.
      </p>
    </FormDialog>
  );
}

/* ─── Store ─────────────────────────────────────────────────────────────────────────────────────────── */

type Section = "home" | "req" | "disp" | "count" | "order" | "exp";
const SECTIONS: { value: Section; label: string }[] = [
  { value: "home", label: "Overview" },
  { value: "req", label: "Requisitions" },
  { value: "disp", label: "Dispatches" },
  { value: "count", label: "Counts" },
  { value: "order", label: "Orders" },
  { value: "exp", label: "Expiry" },
];
const NOT_DRAWN = [
  "Top-up runs",
  "Stock everywhere",
  "Place balances",
  "Put away",
  "Store stock",
  "Stock cards",
  "Quarantine and losses",
  "Store conditions",
];
const COUNT_WORD = { counting: "Counting", approval: "Waiting for approval", done: "Approved" };
const COUNT_REASONS = [
  "Damaged",
  "Expired",
  "Broken in transit",
  "Given but not recorded",
  "Miscounted last time",
  "Found on another shelf",
  "Received but not recorded",
  "Other",
];

export function StorePage() {
  const { s, mut, say, view, setView, inCharge } = usePharm();
  const v = view("store", "main") as "main" | "receive";
  const [sec, setSec] = useState<Section>("home");
  const [issue, setIssue] = useState<Requisition | null>(null);
  const [count, setCount] = useState<string | null>(null);
  const [start, setStart] = useState(false);
  const [receive, setReceive] = useState<Delivery | null>(null);
  const store = s.batches.filter((b) => b.place === "store" && !b.recalled);
  const raised = s.reqs.filter((r) => r.state === "raised");
  const way = s.reqs.filter((r) => r.state === "on_the_way");
  const counting = s.deliveries.filter((d) => d.state === "counting");
  const vitalOut = MEDS.filter(
    (m) => m.ven === "Vital" && total(store.filter((b) => b.med === m.id)) === 0,
  );
  const reqLine = (r: Requisition) =>
    r.lines.map((l) => `${medName(l.med)} ${l.asked} units`).join(" · ");
  return (
    <>
      <Views
        label="Store views"
        value={v}
        onChange={(x) => setView("store", x)}
        tabs={[
          { value: "main", label: "Main store", count: raised.length },
          { value: "receive", label: "Receive a delivery", count: counting.length },
        ]}
        end={
          v === "main" ? (
            <Select
              aria-label="Store section"
              value={sec}
              onChange={(e) => setSec(e.target.value as Section)}
            >
              {SECTIONS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />
      {v === "main" && sec === "home" ? (
        <>
          <StatRow>
            <Stat label="Lines in the store" value={new Set(store.map((b) => b.med)).size} />
            <Stat
              label="Vital in stock"
              value={`${MEDS.filter((m) => m.ven === "Vital").length - vitalOut.length} of ${MEDS.filter((m) => m.ven === "Vital").length}`}
              note={
                vitalOut.length ? `${vitalOut.map((m) => m.name).join(", ")} out` : "All in stock"
              }
            />
            <Stat
              label="Waiting to pick"
              value={raised.length}
              note={
                raised.some((r) => r.urgent)
                  ? `${raised.filter((r) => r.urgent).length} urgent`
                  : "none urgent"
              }
            />
            <Stat
              label="On the way"
              value={way.length}
              note={way.length ? "waiting for the place to confirm" : "nothing in transit"}
            />
          </StatRow>
          <Panel title="Store sections" pad>
            <div className="flex flex-wrap gap-1.5">
              {SECTIONS.filter((x) => x.value !== "home").map((x) => (
                <Button key={x.value} size="s" onClick={() => setSec(x.value)}>
                  {x.label}
                </Button>
              ))}
            </div>
            <p className="text-cap text-tk-ink-3 m-0">
              The real store also has: {NOT_DRAWN.join(", ")}. They are not drawn in this preview.
              Store value and prices are left out too.
            </p>
          </Panel>
        </>
      ) : null}
      {v === "main" && sec === "req" ? (
        <Panel title="Requisitions" count={raised.length} aside="Urgent first">
          {raised.length ? (
            <Lines label="Requisitions">
              {[...raised]
                .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent))
                .map((r, i) => (
                  <Line
                    key={r.id}
                    title={`Main store to ${placeName(r.from)} · ${r.lines.length} lines`}
                    note={reqLine(r)}
                    tags={
                      <>
                        <Tag state="doing">Waiting to pick</Tag>
                        {r.urgent ? <Label>Urgent</Label> : null}
                      </>
                    }
                    meta={
                      <>
                        <Code>{r.id}</Code> · raised {r.raised}
                      </>
                    }
                    action={
                      <Button
                        size="s"
                        tone={i ? "secondary" : "primary"}
                        onClick={() => setIssue(r)}
                      >
                        Review and issue
                      </Button>
                    }
                  />
                ))}
            </Lines>
          ) : (
            <Quiet>No requisition is waiting to be issued.</Quiet>
          )}
        </Panel>
      ) : null}
      {v === "main" && sec === "disp" ? (
        <Panel
          title="Dispatches"
          count={way.length}
          aside="The store posts both legs when it issues"
        >
          {way.length ? (
            <Lines label="Dispatches">
              {way.map((r) => (
                <Line
                  key={r.id}
                  title={`On the way to ${placeName(r.from)}`}
                  note={`${reqLine(r)} · sent ${r.sent ?? "Not recorded"}`}
                  tags={<Tag state="doing">Waiting for the place to confirm</Tag>}
                  meta={<Code>{r.id}</Code>}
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
                      Demo: the place confirms
                    </Button>
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>Nothing in transit.</Quiet>
          )}
        </Panel>
      ) : null}
      {v === "main" && sec === "count" ? (
        <Panel
          title="Counts"
          count={s.counts.filter((c) => c.state !== "done").length}
          aside="Blind, saved as you go"
          actions={
            <Button size="s" tone="primary" onClick={() => setStart(true)}>
              Start a count
            </Button>
          }
        >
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
      {v === "main" && sec === "order" ? (
        <Panel
          title="Order from NMS"
          aside="Worked out from use"
          actions={
            <>
              <Button
                size="s"
                disabledReason={s.order.sent ? "The order was sent" : undefined}
                onClick={() => {
                  mut((d) => {
                    d.order.fitted = !d.order.fitted;
                    for (const l of d.order.lines)
                      l.cut =
                        d.order.fitted && MEDS.find((m) => m.id === l.med)!.ven === "Necessary";
                  });
                  say(
                    s.order.fitted
                      ? "Every line is back on the order"
                      : "Fitted to budget: Necessary lines cut first, Vital lines never",
                  );
                }}
              >
                {s.order.fitted ? "Undo fit to budget" : "Fit to budget"}
              </Button>
              <Button
                size="s"
                tone="primary"
                disabledReason={
                  s.order.sent ? "The order was sent" : inCharge ? undefined : IN_CHARGE_ONLY
                }
                onClick={() => {
                  mut((d) => {
                    d.order.sent = true;
                  });
                  say("Order sent. Nothing leaves this preview.");
                }}
              >
                Send the order
              </Button>
            </>
          }
        >
          <DataTable
            label="Order lines"
            rows={s.order.lines}
            rowKey={(l) => l.med}
            columns={[
              { key: "med", head: "Medicine", primary: true, cell: (l) => <MedName id={l.med} /> },
              {
                key: "ven",
                head: "Class",
                cell: (l) => <Label>{MEDS.find((m) => m.id === l.med)!.ven}</Label>,
              },
              {
                key: "have",
                head: "In the store",
                align: "right",
                cell: (l) => `${total(store.filter((b) => b.med === l.med))} units`,
              },
              {
                key: "n",
                head: "To order",
                align: "right",
                cell: (l) => (l.cut ? "0 units" : `${l.propose} units`),
              },
              {
                key: "st",
                head: "State",
                cell: (l) =>
                  l.cut ? (
                    <Tag>Cut to fit the budget</Tag>
                  ) : s.order.sent ? (
                    <Tag state="done">Sent</Tag>
                  ) : (
                    <Tag state="doing">Proposed</Tag>
                  ),
              },
            ]}
          />
          <Quiet>
            Fit to budget never cuts Vital lines. The cycle, the buffer and the budget are signed
            settings; quantities here are examples.
          </Quiet>
        </Panel>
      ) : null}
      {v === "main" && sec === "exp" ? (
        <Panel title="Expiry" aside="Earliest first">
          <DataTable
            label="Batches by expiry"
            rows={[...store].filter((b) => b.units > 0).sort((a, b) => a.months - b.months)}
            rowKey={(b) => b.id}
            columns={[
              { key: "med", head: "Medicine", primary: true, cell: (b) => <MedName id={b.med} /> },
              { key: "batch", head: "Batch", cell: (b) => <Code>{b.batch}</Code> },
              { key: "exp", head: "Expires", cell: (b) => b.expires },
              {
                key: "units",
                head: "In the store",
                align: "right",
                cell: (b) => `${b.units} units`,
              },
              {
                key: "st",
                head: "State",
                cell: (b) =>
                  b.months <= 3 ? (
                    <Tag state="doing">Use first</Tag>
                  ) : (
                    <span className="text-cap text-tk-ink-3">OK</span>
                  ),
              },
            ]}
          />
        </Panel>
      ) : null}

      {v === "receive" ? (
        <Panel
          title="Deliveries"
          count={s.deliveries.length}
          aside="Check the boxes against the order"
        >
          <Lines label="Deliveries">
            {s.deliveries.map((d, i) => (
              <Line
                key={d.id}
                title={`${d.note} · ${d.supplier}`}
                note={`Main store · ${d.lines.length} lines · arrived ${d.arrived}${d.state === "counting" ? " · no stock has moved yet" : ` · witnessed by ${d.witness ?? "Not recorded"}`}`}
                tags={
                  <Tag state={d.state === "counting" ? "doing" : "done"}>
                    {d.state === "counting" ? "Being counted" : "Put away"}
                  </Tag>
                }
                meta={<Code>{d.id}</Code>}
                action={
                  d.state === "counting" ? (
                    <Button
                      size="s"
                      tone={i ? "secondary" : "primary"}
                      onClick={() => setReceive(d)}
                    >
                      Continue counting
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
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
      {receive ? (
        <ReceiveDialog key={receive.id} dl={receive} onClose={() => setReceive(null)} />
      ) : null}
    </>
  );
}

function IssueDialog({ r, onClose }: { r: Requisition; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const have = (m: string) =>
    total(s.batches.filter((b) => b.place === "store" && b.med === m && !b.recalled));
  const [send, setSend] = useState<Record<string, string>>(() =>
    Object.fromEntries(r.lines.map((l) => [l.med, String(Math.min(l.asked, have(l.med)))])),
  );
  const [witness, setWitness] = useState<string | null>(null);
  const controlled = r.lines.filter((l) => MEDS.find((m) => m.id === l.med)!.controlled);
  const over = r.lines.find((l) => Number(send[l.med]) > have(l.med));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Issue to ${placeName(r.from)}`}
      description={`Requisition ${r.id} · raised ${r.raised}. What cannot be filled stays owed and is sent when stock arrives.`}
      submit="Issue and dispatch"
      missing={
        over
          ? `Only ${have(over.med)} units of ${medName(over.med)} in the store`
          : controlled.length && !witness
            ? "A controlled medicine needs a witness"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.reqs.find((y) => y.id === r.id)!;
          x.state = "on_the_way";
          x.sent = `today ${NOW.time}`;
          for (const l of x.lines) {
            let left = Number(send[l.med]) || 0;
            l.asked = left;
            for (const b of d.batches.filter(
              (y) => y.place === "store" && y.med === l.med && !y.recalled,
            )) {
              const take = Math.min(left, b.units);
              b.units -= take;
              left -= take;
            }
          }
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Stock movement",
            action: "Issued",
            details: `${r.id} · Main store to ${placeName(r.from)}`,
            witness,
            tags: [],
          });
        });
        say(`${r.id} issued. Waiting for ${placeName(r.from)} to confirm.`);
        onClose();
      }}
    >
      <DataTable
        label="Lines to issue"
        rows={r.lines}
        rowKey={(l) => l.med}
        columns={[
          { key: "med", head: "Medicine", primary: true, cell: (l) => <MedName id={l.med} /> },
          { key: "asked", head: "Asked for", align: "right", cell: (l) => `${l.asked} units` },
          {
            key: "have",
            head: "In the store",
            align: "right",
            cell: (l) => `${have(l.med)} units`,
          },
          {
            key: "send",
            head: "To send",
            cell: (l) => (
              <NumberInput
                label={`To send, ${medName(l.med)}`}
                value={send[l.med] ?? ""}
                onChange={(x) => setSend((o) => ({ ...o, [l.med]: x }))}
                unit="units"
                min={0}
              />
            ),
          },
        ]}
      />
      {controlled.length ? (
        <WitnessStep
          what={`${controlled.map((l) => medName(l.med)).join(", ")} · to ${placeName(r.from)}`}
          value={witness}
          onChange={setWitness}
        />
      ) : null}
    </FormDialog>
  );
}

function StartCountDialog({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const { s, mut } = usePharm();
  const [place, setPlace] = useState<"store" | "disp" | "">("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Start a count"
      description="Start one for the whole place; it saves as you type. The record's figure stays hidden while you count."
      submit="Start counting"
      missing={place ? undefined : "Choose where you are counting"}
      onSubmit={() => {
        const id = `CT-${s.seq + 1}`;
        mut((d) => {
          d.seq += 1;
          d.counts.unshift({
            id,
            place: place as "store",
            label: `${placeName(place)}, 11 Dec`,
            state: "counting",
            lines: [...new Set(d.batches.filter((b) => b.place === place).map((b) => b.med))].map(
              (m) => ({
                med: m,
                recorded: total(d.batches.filter((b) => b.place === place && b.med === m)),
                counted: "",
              }),
            ),
          });
        });
        onClose();
        onOpen(id);
      }}
    >
      <PickField
        label="Where are you counting?"
        value={place}
        onChange={setPlace}
        placeholder="Choose a place"
        options={[
          { value: "store", label: "Main store · everything at this place" },
          { value: "disp", label: "Dispensary · everything at this place" },
        ]}
      />
    </FormDialog>
  );
}

function CountDialog({ c, onClose }: { c: CountSheet; onClose: () => void }) {
  const { mut, say, inCharge } = usePharm();
  const left = c.lines.filter((l) => !l.counted.trim()).length;
  const diffs = c.lines.filter((l) => l.counted.trim() && Number(l.counted) !== l.recorded);
  const unexplained = diffs.filter((l) => !l.reason).length;
  const set = (medId: string, patch: Partial<CountSheet["lines"][number]>) =>
    mut((d) => {
      Object.assign(
        d.counts.find((x) => x.id === c.id)!.lines.find((l) => l.med === medId)!,
        patch,
      );
    });
  const approving = c.state === "approval";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={approving ? `Review the count: ${c.label}` : `Count: ${c.label}`}
      description={
        approving
          ? "Sent for approval. The in-charge approves it; the record changes only then."
          : "Blind: the record's figure shows only once every line is counted. Saved as you go."
      }
      submit={approving ? "Approve and post the differences" : "Send for approval"}
      missing={
        approving
          ? inCharge
            ? undefined
            : IN_CHARGE_ONLY
          : left
            ? `${left} lines left to count`
            : unexplained
              ? `${unexplained} differences need a reason`
              : undefined
      }
      extra={
        approving ? (
          <Button
            disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
            onClick={() => {
              mut((d) => {
                d.counts.find((x) => x.id === c.id)!.state = "counting";
              });
              say("Sent back to recount");
              onClose();
            }}
          >
            Send back to recount
          </Button>
        ) : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.counts.find((y) => y.id === c.id)!;
          if (!approving) {
            x.state = "approval";
            return;
          }
          x.state = "done";
          for (const l of x.lines) {
            const b = d.batches.find((y) => y.place === x.place && y.med === l.med);
            if (b) b.units = Number(l.counted);
            if (Number(l.counted) !== l.recorded && l.reason === "Other") {
              d.seq += 1;
              d.cases.unshift({
                id: `CS-0${d.seq}`,
                title: `${medName(l.med)} at ${placeName(x.place)}: counted ${l.counted}, record ${l.recorded}`,
                sev: "low",
                src: "Stock count",
                found: `today ${NOW.time}`,
                by: "MedSync",
                owner: null,
                status: "new",
                due: "Due in 72 h",
                steps: [{ at: `today ${NOW.time}`, what: "Case opened", by: "MedSync" }],
              });
            }
          }
        });
        say(
          approving
            ? "Approved. The record now matches the count."
            : "Sent for approval. The record changes only when the in-charge approves.",
        );
        onClose();
      }}
    >
      <DataTable
        label="Lines to count"
        rows={c.lines}
        rowKey={(l) => l.med}
        columns={[
          { key: "med", head: "Medicine", primary: true, cell: (l) => <MedName id={l.med} /> },
          {
            key: "count",
            head: "Counted",
            cell: (l) =>
              approving ? (
                `${l.counted} units`
              ) : (
                <NumberInput
                  label={`Counted, ${medName(l.med)}`}
                  value={l.counted}
                  onChange={(x) => set(l.med, { counted: x })}
                  unit="units"
                  min={0}
                />
              ),
          },
          {
            key: "rec",
            head: "Record says",
            align: "right",
            cell: (l) => (left && !approving ? "Hidden" : `${l.recorded} units`),
          },
          {
            key: "why",
            head: "Why it differs",
            cell: (l) =>
              left && !approving ? (
                <span className="text-cap text-tk-ink-3">After every line is counted</span>
              ) : Number(l.counted) === l.recorded ? (
                <span className="text-cap text-tk-ink-3">Matches</span>
              ) : approving ? (
                (l.reason ?? "No reason given")
              ) : (
                <Select
                  aria-label={`Why ${medName(l.med)} differs`}
                  value={l.reason ?? ""}
                  onChange={(e) => set(l.med, { reason: e.target.value || undefined })}
                >
                  <option value="">Choose why</option>
                  {COUNT_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              ),
          },
        ]}
      />
      <p className="text-cap text-tk-ink-3 m-0">
        An approved count opens a case for a controlled medicine&rsquo;s difference, or one
        explained only as &ldquo;Other&rdquo;.
      </p>
    </FormDialog>
  );
}

function ReceiveDialog({ dl, onClose }: { dl: Delivery; onClose: () => void }) {
  const { mut, say, me } = usePharm();
  const [n, setN] = useState<Record<string, string>>(() =>
    Object.fromEntries(dl.lines.map((l) => [l.batch, l.counted])),
  );
  const [ok, setOk] = useState(false);
  const [witness, setWitness] = useState<string | null>(null);
  const left = dl.lines.filter((l) => !(n[l.batch] ?? "").trim()).length;
  const diffs = dl.lines.filter(
    (l) => (n[l.batch] ?? "").trim() && Number(n[l.batch]) !== l.ordered,
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Receive: ${dl.note}`}
      description={`${dl.supplier} · arrived ${dl.arrived}. One witness for the whole delivery. No stock moves until you receive it.`}
      submit="Receive into the Main store"
      missing={
        left
          ? `${left} lines left to count`
          : !ok
            ? "Tick that batch and expiry were checked"
            : !witness
              ? "A delivery needs one witness"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.deliveries.find((y) => y.id === dl.id)!;
          x.state = "put_away";
          x.witness = witness!;
          for (const l of x.lines) {
            l.counted = n[l.batch] ?? "";
            d.seq += 1;
            d.batches.push({
              id: `b${d.seq}`,
              med: l.med,
              place: "store",
              batch: l.batch,
              expires: l.expires,
              months: 12,
              units: Number(l.counted),
            });
          }
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: "Stock movement",
            action: "Received",
            details: `${dl.note} · ${dl.supplier} · ${dl.lines.length} lines`,
            witness,
            tags: diffs.length ? ["not matching"] : [],
          });
        });
        say(`${dl.note} received into the Main store`);
        onClose();
      }}
    >
      <DataTable
        label="Lines on the delivery"
        rows={dl.lines}
        rowKey={(l) => l.batch}
        columns={[
          { key: "med", head: "Medicine", primary: true, cell: (l) => <MedName id={l.med} /> },
          { key: "batch", head: "Batch", cell: (l) => <Code>{l.batch}</Code> },
          { key: "exp", head: "Expires", cell: (l) => l.expires },
          { key: "ord", head: "On the note", align: "right", cell: (l) => `${l.ordered} units` },
          {
            key: "n",
            head: "Counted",
            cell: (l) => (
              <NumberInput
                label={`Counted, ${medName(l.med)}`}
                value={n[l.batch] ?? ""}
                onChange={(x) => setN((o) => ({ ...o, [l.batch]: x }))}
                unit="units"
                min={0}
              />
            ),
          },
        ]}
      />
      {diffs.length ? (
        <Inset>
          <span className="font-medium">{diffs.length} not matching the note</span>
          <span className="text-cap text-tk-ink-2">
            You can still receive: what was counted is what goes on the ledger, and the difference
            is recorded against the delivery.
          </span>
        </Inset>
      ) : null}
      <Checkbox
        label="Batch numbers and expiry dates checked against the boxes"
        checked={ok}
        onChange={(e) => setOk(e.target.checked)}
      />
      <WitnessStep
        what={`${dl.note} · ${dl.lines.length} lines`}
        value={witness}
        onChange={setWitness}
      />
    </FormDialog>
  );
}
