/**
 * Stock (real workspace: /pharmacy/stock/*): Medicines and supplies, with the recall, and the Store with its
 * sections (requisitions, dispatches, counts, orders, expiry) and Receive a delivery. Every figure is a count of
 * units from sample batches.
 */
import type { Batch, CountSheet, Delivery, Requisition } from "./pharmacy-data";
import { useState } from "react";

import { Button, Checkbox, Code, DataTable, NumberInput, Select } from "@/components/tether-kit";
import { FormDialog, Inset, Line, Lines, PickField, Sub, TextField } from "./desk-frame";
import { medName, MEDS, NOW, placeName } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { MedName, WitnessStep } from "./pharmacy-parts";
import { startRecall } from "./pharmacy-recall";

const total = (bs: Batch[]) => bs.reduce((n, b) => n + b.units, 0);

/* ─── Recall (used by the Medicines record) ───── */

export function RecallDialog({ medId, onClose }: { medId?: string; onClose: () => void }) {
  const { s, mut, say, me, go } = usePharm();
  const can = MEDS.filter(
    (m) => !m.controlled && s.batches.some((b) => b.med === m.id && !b.recalled && b.units > 0),
  );
  const [med, setMed] = useState(medId ?? "");
  const batches = [
    ...new Set(s.batches.filter((b) => b.med === med && !b.recalled).map((b) => b.batch)),
  ];
  const [picked, setBatch] = useState("");
  const batch = batches.includes(picked) ? picked : (batches[0] ?? "");
  const [why, setWhy] = useState("");
  const held = s.batches.filter((b) => b.med === med && b.batch === batch && b.units > 0);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={medId ? `Recall a batch: ${medName(medId)}` : "Recall a batch"}
      description="Block it everywhere, then take it off the shelves and tell the patients."
      submit="Block the batch and open the recall"
      missing={
        !med
          ? "Choose the medicine"
          : !batch
            ? "No batch of this medicine can be recalled"
            : why.trim().length < 3
              ? "Write the reason first (at least 3 letters)."
              : undefined
      }
      onSubmit={() => {
        /* startRecall names the recall after the next sequence number, so the page can open on it now. */
        const id = `RC-${String(s.seq + 1).padStart(3, "0")}`;
        mut((d) => {
          startRecall(d, me, med, batch, why.trim());
        });
        say(`Batch ${batch} is blocked at every place. The recall is open.`);
        onClose();
        go("medicines", `recall:${id}`);
      }}
    >
      {medId ? null : (
        <PickField
          label="Medicine"
          value={med}
          onChange={setMed}
          placeholder="Choose the medicine"
          options={can.map((m) => ({ value: m.id, label: m.name }))}
        />
      )}
      {med ? (
        <PickField
          label="Batch"
          value={batch}
          onChange={setBatch}
          options={batches.map((b) => ({ value: b, label: b }))}
        />
      ) : null}
      {med && batch ? (
        <>
          <Sub>Where it is now</Sub>
          <Lines label="Where the batch is">
            {held.length ? (
              held.map((b) => (
                <Line key={b.id} title={placeName(b.place)} meta={`${b.units} units`} />
              ))
            ) : (
              <Line title="Nothing on any shelf" />
            )}
          </Lines>
        </>
      ) : null}
      <TextField
        label="Reason"
        value={why}
        onChange={setWhy}
        placeholder="The recall notice and its number"
      />
      <p className="text-cap text-tk-ink-3 m-0">
        The ledger refuses a recalled batch at every hand-over from then on.
      </p>
    </FormDialog>
  );
}

/* ─── Store ─────────────────────────────────────────────────────────────────────────────────────────── */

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

export function IssueDialog({ r, onClose }: { r: Requisition; onClose: () => void }) {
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

export function StartCountDialog({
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

export function CountDialog({ c, onClose }: { c: CountSheet; onClose: () => void }) {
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

export function ReceiveDialog({ dl, onClose }: { dl: Delivery; onClose: () => void }) {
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
