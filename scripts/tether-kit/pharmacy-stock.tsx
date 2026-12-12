/**
 * Stock (real workspace: /pharmacy/stock/*): Medicines and supplies, with the recall, and the Store with its
 * sections (requisitions, dispatches, counts, orders, expiry) and Receive a delivery. Every figure is a count of
 * units from sample batches.
 */
import type { Batch, CountSheet, Delivery, PlaceId, Requisition } from "./pharmacy-data";
import type { ReactNode } from "react";
import { useState } from "react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  DataTable,
  Label,
  NUM,
  NumberInput,
  RadioGroup,
  Segments,
  Select,
  Stepper,
} from "@/components/tether-kit";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { medName, MEDS, NOW, placeName, STAFF } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { INFO, ugx } from "./pharmacy-med-info";
import { MedName, WitnessStep } from "./pharmacy-parts";
import { samplePatients, startRecall } from "./pharmacy-recall";

const total = (bs: Batch[]) => bs.reduce((n, b) => n + b.units, 0);

/* ─── The house shape of a "record something" dialog (as Report a discrepancy): form left, what it will do right ── */

/** Two columns at @2xl: the form, then an aside that previews what the form will write. */
export function DialogCols({
  children,
  aside,
  asideLabel,
}: {
  children: ReactNode;
  aside: ReactNode;
  asideLabel: string;
}) {
  return (
    <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      <aside className="flex min-w-0 flex-col gap-4" aria-label={asideLabel}>
        {aside}
      </aside>
    </div>
  );
}

/** A visible label over a control that has none of its own (Segments, RadioGroup, a row of inputs). */
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
      {children}
    </div>
  );
}

/** One block of the aside: a quiet heading and what is under it. */
export function Side({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <span className="text-cap text-tk-ink-3 font-medium">{label}</span>
      {children}
    </section>
  );
}

export interface RelatedRow {
  key: string;
  title: ReactNode;
  note?: ReactNode;
  action?: ReactNode;
}
/** Things already open or recorded that this one may duplicate, each with a way to go to it. */
export function Related({ rows, empty }: { rows: RelatedRow[]; empty: string }) {
  return rows.length ? (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center gap-2 py-1.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-tk-ink">{r.title}</span>
            {r.note ? <span className="text-cap text-tk-ink-3">{r.note}</span> : null}
          </span>
          {r.action}
        </li>
      ))}
    </ul>
  ) : (
    <span className="text-cap text-tk-ink-3">{empty}</span>
  );
}

/** One figure before and after the write: "In the store  120 → 108". */
export function Change({ label, from, to }: { label: string; from: ReactNode; to: ReactNode }) {
  return (
    <span className="text-cap flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-tk-ink-2">{label}</span>
      <span className={cx("text-tk-ink inline-flex flex-wrap items-center gap-1.5", NUM)}>
        {from}
        <span aria-hidden className="text-tk-ink-3">
          →
        </span>
        <span className="sr-only">becomes</span>
        {to}
      </span>
    </span>
  );
}

/* ─── Recall (used by the Medicines record) ───── */

const RECALL_FROM = ["The NDA", "The supplier or maker", "Found here"] as const;
type RecallFrom = (typeof RECALL_FROM)[number];

export function RecallDialog({ medId, onClose }: { medId?: string; onClose: () => void }) {
  const { s, mut, say, me, go } = usePharm();
  const can = MEDS.filter(
    (m) => !m.controlled && s.batches.some((b) => b.med === m.id && !b.recalled && b.units > 0),
  );
  const [med, setMed] = useState(medId ?? "");
  const lots = s.batches.filter((b) => b.med === med && !b.recalled);
  const batches = [...new Set(lots.map((b) => b.batch))];
  const [picked, setBatch] = useState("");
  const batch = batches.includes(picked) ? picked : (batches[0] ?? "");
  const [from, setFrom] = useState<RecallFrom>(RECALL_FROM[0]);
  const [notice, setNotice] = useState("");
  const [why, setWhy] = useState("");
  const [openAfter, setOpenAfter] = useState(true);
  const held = s.batches.filter((b) => b.med === med && b.batch === batch && b.units > 0);
  const heldUnits = total(held);
  const expires = lots.find((b) => b.batch === batch)?.expires;
  const price = INFO[med]?.cost ?? null;
  const pts = batch ? samplePatients(batch) : [];
  const nextId = `RC-${String(s.seq + 1).padStart(3, "0")}`;
  const already = (s.recalls ?? []).filter((r) => r.status === "open" && r.med === med);
  const needNotice = from !== "Found here";
  const unitsIn = (b: string) =>
    total(s.batches.filter((x) => x.med === med && x.batch === b && !x.recalled));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={medId ? `Recall a batch: ${medName(medId)}` : "Recall a batch"}
      description="Block it everywhere, then take it off the shelves and tell the patients."
      submit={batch ? `Block ${batch} and open the recall` : "Block the batch and open the recall"}
      missing={
        !med
          ? "Choose the medicine"
          : !batch
            ? "No batch of this medicine can be recalled"
            : needNotice && notice.trim().length < 3
              ? "Type the notice number"
              : why.trim().length < 3
                ? "Write the reason first (at least 3 letters)."
                : undefined
      }
      onSubmit={() => {
        /* startRecall names the recall after the next sequence number, so the page can open on it now. */
        const id = nextId;
        mut((d) => {
          startRecall(d, me, med, batch, why.trim());
          const r = d.recalls?.[0];
          if (r) {
            r.source = from;
            r.notice = needNotice ? notice.trim() : undefined;
          }
        });
        say(
          `${id}: batch ${batch} is blocked at every place.${heldUnits ? ` ${heldUnits} units still on shelves at ${held.length === 1 ? placeName(held[0]!.place) : `${held.length} places`}.` : ""}`,
        );
        onClose();
        if (openAfter) go("medicines", `recall:${id}`);
      }}
    >
      <DialogCols
        asideLabel="The recall it will open"
        aside={
          <>
            <Side label="Will open as">
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <Code>{nextId}</Code>
                  <Label>{from}</Label>
                </span>
                <span className="font-medium">
                  {med ? medName(med) : "No medicine chosen"}
                  {batch ? (
                    <>
                      {" "}
                      · batch <Code>{batch}</Code>
                    </>
                  ) : null}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {expires ? `Expires ${expires}` : "Expiry not recorded"}
                  {needNotice ? ` · notice ${notice.trim() || "not typed yet"}` : " · found here"}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {why.trim() || "Reason not written yet"}
                </span>
                <span className="text-cap text-tk-ink-3">
                  Opened by {me}, {NOW.time}
                </span>
              </Inset>
            </Side>
            <Side label={`Where it is now · ${heldUnits} units`}>
              <Related
                empty={
                  med && batch
                    ? "Nothing of this batch is on any shelf."
                    : "Choose the batch to see."
                }
                rows={held.map((b) => ({
                  key: b.id,
                  title: placeName(b.place),
                  note:
                    price != null
                      ? `${b.units} units · ${ugx(b.units * price)}`
                      : `${b.units} units · no cost recorded`,
                }))}
              />
              {pts.length ? (
                <span className="text-cap text-tk-ink-3">
                  Handed to {pts.length} patients (a sample list in the preview): each is told on
                  the recall.
                </span>
              ) : null}
            </Side>
            <Side label={`Already open for this medicine · ${already.length}`}>
              <Related
                empty={med ? "No open recall for this medicine." : "Choose a medicine to check."}
                rows={already.map((r) => ({
                  key: r.id,
                  title: (
                    <>
                      Batch <Code>{r.batch}</Code>
                    </>
                  ),
                  note: (
                    <>
                      <Code>{r.id}</Code> · opened {r.opened}
                    </>
                  ),
                  action: (
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        onClose();
                        go("medicines", `recall:${r.id}`);
                      }}
                    >
                      Open
                    </Button>
                  ),
                }))}
              />
            </Side>
            <Side label="Then">
              <Stepper
                label="What happens to the recall"
                steps={[
                  { id: "b", label: "Blocked everywhere", state: "current" },
                  { id: "s", label: "Off every shelf", state: heldUnits ? "todo" : "done" },
                  { id: "p", label: "Every patient told", state: "todo" },
                  { id: "c", label: "Closed", state: "todo" },
                ]}
              />
            </Side>
          </>
        }
      >
        <div className="grid gap-4 @md:grid-cols-2">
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
              options={batches.map((b) => ({
                value: b,
                label: `${b} · exp ${lots.find((x) => x.batch === b)?.expires ?? "not recorded"} · ${unitsIn(b)} units`,
              }))}
            />
          ) : null}
        </div>
        <Group label="Who issued the recall">
          <Segments
            label="Who issued the recall"
            value={from}
            onChange={setFrom}
            options={RECALL_FROM.map((x) => ({ value: x, label: x }))}
          />
        </Group>
        {needNotice ? (
          <TextField
            label="Notice number"
            value={notice}
            onChange={setNotice}
            placeholder="As printed on the recall notice"
          />
        ) : null}
        <TextField
          label="Reason"
          value={why}
          onChange={setWhy}
          rows={2}
          placeholder={needNotice ? "What the notice says is wrong" : "What was found, and where"}
        />
        <Checkbox
          label="Open the recall when it is made"
          note="It opens on the medicine's record, at step 1: take it off the shelves"
          checked={openAfter}
          onChange={(e) => setOpenAfter(e.target.checked)}
        />
        <p className="text-cap text-tk-ink-3 m-0">
          The ledger refuses a recalled batch at every hand-over from then on. Controlled medicines
          are not listed here.
        </p>
      </DialogCols>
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

type Scope = "all" | "class" | "flagged";
const SCOPE_WORD: Record<Scope, string> = {
  all: "Everything here",
  class: "One class",
  flagged: "Controlled and high-risk",
};
const COUNT_PLACES: PlaceId[] = ["store", "disp", "wardA", "wardB"];
const isControlled = (m: string) => !!MEDS.find((x) => x.id === m)?.controlled;
const isFlagged = (m: string) =>
  isControlled(m) || !!INFO[m]?.flags.some((f) => f === "cd" || f === "high");
const listed = (names: string[], most = 6) =>
  names.length > most
    ? `${names.slice(0, most).join(", ")} and ${names.length - most} more`
    : names.join(", ");

export function StartCountDialog({
  onClose,
  onOpen,
}: {
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const { s, mut, say, me } = usePharm();
  const [place, setPlace] = useState<PlaceId | "">("");
  const [scope, setScope] = useState<Scope>("all");
  const [cls, setCls] = useState("");
  const [blind, setBlind] = useState<"blind" | "open">("blind");
  const [who, setWho] = useState<string>(me);
  const [second, setSecond] = useState("");
  const [openAfter, setOpenAfter] = useState(true);
  const here = place
    ? [...new Set(s.batches.filter((b) => b.place === place).map((b) => b.med))]
    : [];
  const classes = [...new Set(here.map((m) => INFO[m]?.cls ?? "Not classed"))].sort();
  const inScope = (k: Scope) =>
    here.filter((m) =>
      k === "all" ? true : k === "class" ? (INFO[m]?.cls ?? "Not classed") === cls : isFlagged(m),
    );
  const meds = inScope(scope);
  const hasCd = meds.some(isControlled);
  const scopeWord = scope === "class" ? cls || "a class" : SCOPE_WORD[scope].toLowerCase();
  const label = `${placeName(place)}${scope === "all" ? "" : ` · ${scope === "class" ? cls : "controlled and high-risk"}`}, 11 Dec`;
  const open = place ? s.counts.filter((c) => c.place === place && c.state !== "done") : [];
  const nextId = `CT-${s.seq + 1}`;
  const isBlind = blind === "blind";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Start a count"
      description="Count a whole place, one class or the controlled and high-risk lines. It saves as you type."
      submit={
        meds.length
          ? `Start counting ${meds.length} ${meds.length === 1 ? "line" : "lines"}`
          : "Start counting"
      }
      missing={
        !place
          ? "Choose where you are counting"
          : scope === "class" && !cls
            ? "Choose the class"
            : !meds.length
              ? "Nothing at this place in that scope"
              : !who
                ? "Choose who counts"
                : hasCd && !second
                  ? "Controlled lines are counted with a second person: choose who"
                  : second && second === who
                    ? "The second person must be someone else"
                    : undefined
      }
      onSubmit={() => {
        const id = nextId;
        mut((d) => {
          d.seq += 1;
          d.counts.unshift({
            id,
            place: place as PlaceId,
            label,
            state: "counting",
            lines: meds.map((m) => ({
              med: m,
              recorded: total(d.batches.filter((b) => b.place === place && b.med === m)),
              counted: "",
            })),
            scope: scope === "class" ? cls : SCOPE_WORD[scope],
            blind: isBlind,
            counter: who,
            second: second || undefined,
          });
        });
        say(
          `${id} started: ${meds.length} ${meds.length === 1 ? "line" : "lines"} at ${placeName(place)}. ${isBlind ? "The record stays hidden until every line is counted." : "The record shows beside each line."}`,
        );
        onClose();
        if (openAfter) onOpen(id);
      }}
    >
      <DialogCols
        asideLabel="The count it will start"
        aside={
          <>
            <Side label="Will start as">
              <Inset>
                <span className="flex flex-wrap items-center gap-2">
                  <Code>{nextId}</Code>
                  <Label>{isBlind ? "Blind" : "Record shown"}</Label>
                </span>
                <span className="font-medium">{place ? label : "No place chosen"}</span>
                <span className="text-cap text-tk-ink-2">
                  {place
                    ? `${meds.length} ${meds.length === 1 ? "line" : "lines"} · ${scopeWord}`
                    : "Choose the place to see the lines"}
                </span>
                {meds.length ? (
                  <span className="text-cap text-tk-ink-2">{listed(meds.map(medName))}</span>
                ) : null}
                <span className="text-cap text-tk-ink-3">
                  Counted by {who || "nobody yet"}
                  {second ? ` with ${second}` : ""} · started by {me}, {NOW.time}
                </span>
              </Inset>
              {hasCd ? (
                <span className="text-cap text-tk-ink-2">
                  Controlled lines are in this count. Who may count them with you is on the signed
                  witness list.
                </span>
              ) : null}
            </Side>
            <Side label={`Already open here · ${open.length}`}>
              <Related
                empty={place ? "No count open at this place." : "Choose a place to check."}
                rows={open.map((c) => ({
                  key: c.id,
                  title: c.label,
                  note: (
                    <>
                      <Code>{c.id}</Code> · {c.lines.filter((l) => l.counted.trim()).length} of{" "}
                      {c.lines.length} counted
                    </>
                  ),
                  action: (
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        onClose();
                        onOpen(c.id);
                      }}
                    >
                      {c.state === "counting" ? "Continue" : "Review"}
                    </Button>
                  ),
                }))}
              />
              {open.length ? (
                <span className="text-cap text-tk-ink-3">
                  If it covers the same lines, finish that count instead of starting a second.
                </span>
              ) : null}
            </Side>
            <Side label="Then">
              <Stepper
                label="What happens to the count"
                steps={[
                  { id: "s", label: "Started", state: "current" },
                  { id: "c", label: "Every line counted", state: "todo" },
                  { id: "a", label: "Sent for approval", state: "todo" },
                  { id: "i", label: "In-charge approves", state: "todo" },
                ]}
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Where are you counting?"
          value={place}
          onChange={(v) => {
            setPlace(v);
            setCls("");
          }}
          placeholder="Choose a place"
          options={COUNT_PLACES.map((p) => ({ value: p, label: placeName(p) }))}
        />
        <Group label="What to count">
          <RadioGroup
            label="What to count"
            value={scope}
            onChange={setScope}
            options={(Object.keys(SCOPE_WORD) as Scope[]).map((k) => ({
              value: k,
              label: SCOPE_WORD[k],
              note: place
                ? k === "class"
                  ? `${classes.length} ${classes.length === 1 ? "class" : "classes"} here`
                  : `${inScope(k).length} ${inScope(k).length === 1 ? "line" : "lines"} here`
                : k === "all"
                  ? "Every line the place holds"
                  : k === "class"
                    ? "Such as analgesics or fluids"
                    : "Controlled medicines and the high-risk list",
            }))}
          />
        </Group>
        {scope === "class" ? (
          <PickField
            label="Class"
            value={cls}
            onChange={setCls}
            placeholder={place ? "Choose the class" : "Choose the place first"}
            options={classes.map((c) => ({
              value: c,
              label: `${c} · ${here.filter((m) => (INFO[m]?.cls ?? "Not classed") === c).length} lines`,
            }))}
          />
        ) : null}
        <Group label="The record's figure">
          <Segments
            label="The record's figure"
            value={blind}
            onChange={setBlind}
            options={[
              { value: "blind", label: "Hidden while counting" },
              { value: "open", label: "Shown" },
            ]}
          />
          <span className="text-cap text-tk-ink-3">
            {isBlind
              ? "Blind: the figure shows only once every line is counted, so it cannot steer the count."
              : "The figure shows beside each line. Quicker, but the count can follow the record."}
          </span>
        </Group>
        <div className="grid gap-4 @md:grid-cols-2">
          <PickField
            label="Who counts"
            value={who}
            onChange={setWho}
            placeholder="Choose"
            options={STAFF.map((p) => ({ value: p.name, label: `${p.name} · ${p.role}` }))}
          />
          <PickField
            label={hasCd ? "Second person" : "Second person (optional)"}
            value={second}
            onChange={setSecond}
            placeholder="Nobody"
            options={STAFF.filter((p) => p.name !== who).map((p) => ({
              value: p.name,
              label: `${p.name} · ${p.role}`,
            }))}
          />
        </div>
        <Checkbox
          label="Open the count sheet when it is made"
          checked={openAfter}
          onChange={(e) => setOpenAfter(e.target.checked)}
        />
      </DialogCols>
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
  const blind = c.blind !== false;
  const who = c.counter ? ` Counted by ${c.counter}${c.second ? ` with ${c.second}` : ""}.` : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={approving ? `Review the count: ${c.label}` : `Count: ${c.label}`}
      description={
        approving
          ? "Sent for approval. The in-charge approves it; the record changes only then."
          : `${blind ? "Blind: the record's figure shows only once every line is counted." : "The record's figure shows beside each line."} Saved as you go.${who}`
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
            cell: (l) => (blind && left && !approving ? "Hidden" : `${l.recorded} units`),
          },
          {
            key: "why",
            head: "Why it differs",
            cell: (l) =>
              (blind ? left : !l.counted.trim()) && !approving ? (
                <span className="text-cap text-tk-ink-3">
                  {blind ? "After every line is counted" : "After this line is counted"}
                </span>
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
