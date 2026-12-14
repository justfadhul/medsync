/**
 * The Blood transfusion page's record dialogs: issue to a collector (WHO 2001, figure 6.8), a unit's return from
 * the ward against the 30-minute rule, a new request, receiving units from the regional blood bank, a unit's trace
 * from vein to vein, return or discard with a reason, emergency group O with who authorised it, and the
 * transfusion reaction report and its investigation (WHO 2001, figure 7.3; ISBT definitions).
 */
import type {
  DiscardWhy,
  Finding,
  Sign,
  TxAction,
  TxKind,
  TxReaction,
  TxRequest,
  Urgency,
} from "./lab-transfusion-data";
import type {
  Abo,
  Band,
  Component,
  Imputability,
  ReactionKind,
  Rh,
  Severity,
} from "./lab-transfusion-rules";
import { useState } from "react";

import { Button, Checkbox, Code, cx, Input, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, PickField, TextField } from "./desk-frame";
import { Change, DialogCols, PeekFacts, Related } from "./desk-parts";
import { LEAD_ONLY, NOW, useLab } from "./lab-data";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";
import {
  ACTION_TX_WORD,
  dayWord,
  DISCARD_WORD,
  FINDING_LABEL,
  FINDING_WORD,
  groupOf,
  ptFacts,
  readyUnits,
  REGIONAL_BANK,
  SIGN_WORD,
  TX_KIND_WORD,
  TX_PTS,
  TX_WARDS,
  txLine,
  txPt,
  UNIT_WORD,
  unitOf,
  URGENCY_WORD,
} from "./lab-transfusion-data";
import { ExpiryFlag, GroupText, txLog } from "./lab-transfusion-parts";
import {
  ABOS,
  BAND_WORD,
  bandOf,
  COMPONENT_WORD,
  emergencyRh,
  groupWord,
  IMPUT_WORD,
  issueLimits,
  LIMITS,
  REACTION_WORD,
  SAMPLE_NOTE,
  SEVERITY_WORD,
  SRC,
  STORE,
  toMins,
} from "./lab-transfusion-rules";

const nextId = (prefix: string, ids: string[], start: number) => {
  const n = Math.max(start, ...ids.map((i) => Number(i.replace(/\D/g, "")) || 0)) + 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
};
const isClock = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/* ─── Issue ──────────────────────────────────────────────────────────────────────────────────────── */

export function IssueDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const tx = s.tx;
  const r = tx.requests.find((x) => x.id === id)!;
  const ready = readyUnits(tx, r);
  const [pick, setPick] = useState<string[]>(ready.slice(0, r.units).map((a) => a.unit));
  const [who, setWho] = useState("");
  const [ids, setIds] = useState(false);
  const [tag, setTag] = useState(false);
  const [look, setLook] = useState(false);
  const g = groupOf(tx, r);
  const p = txPt(r.pt);
  const lim = issueLimits(r.component, NOW.time);
  return (
    <FormDialog
      open
      wide
      onClose={() => setAsk({ kind: "tx_req", id })}
      title={`Issue · ${p.name} · ${p.no}`}
      description={`${r.id} · ${r.ward}`}
      submit={`Issue ${pick.length} unit${pick.length === 1 ? "" : "s"}`}
      missing={
        !pick.length
          ? "Choose the units"
          : who.trim().length < 3
            ? "Who is collecting"
            : !ids
              ? "The collector must bring the patient's identification"
              : !tag
                ? "Check the tag against it"
                : !look
                  ? "Look at each pack"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const q = d.tx.requests.find((x) => x.id === id)!;
          for (const uid of pick) {
            const u = d.tx.units.find((x) => x.id === uid)!;
            u.state = "issued";
            u.reservedUntil = undefined;
            u.issue = { at: NOW.time, collector: who.trim(), by: me };
          }
          txLog(d, me, q, "Issued", `${pick.join(", ")} to ${who.trim()}`);
        });
        say(
          `${pick.length} issued to ${who.trim()} at ${NOW.time}. Back to the fridge by ${lim.back}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the issue will record"
        aside={
          <>
            <Recorded
              head={`Issued at ${NOW.time} to ${who.trim() || "…"}`}
              lines={[
                `${p.name} · ${p.no} · ${r.ward}`,
                g.group ? `Patient ${groupWord(g.group)}` : "Patient group not established",
                ...pick.map((u) => {
                  const x = unitOf(tx, u)!;
                  return `${u} · ${COMPONENT_WORD[x.component]} · ${groupWord(x.group)}`;
                }),
                byLine(me),
              ]}
            />
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">Limits on the tag</span>
              <span className="text-cap text-tk-ink-2">
                {r.component === "plt"
                  ? `${STORE.plt.band}. Transfuse as soon as possible.`
                  : `Start within ${LIMITS.backMins} minutes; not used by ${lim.back}, it cannot go back into stock. Complete within ${LIMITS.completeHours} hours of starting.`}
              </span>
              <span className="text-cap text-tk-ink-3">
                {lim.source}. {SAMPLE_NOTE}.
              </span>
            </div>
          </>
        }
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-cap text-tk-ink-2 font-medium">Units</span>
          {ready.map((a) => {
            const u = unitOf(tx, a.unit)!;
            return (
              <Checkbox
                key={a.unit}
                label={
                  <span className="flex flex-wrap items-center gap-2">
                    <Code>{u.id}</Code> <GroupText g={u.group} /> · {COMPONENT_WORD[u.component]} ·
                    expires {dayWord(u.exp)}
                  </span>
                }
                checked={pick.includes(a.unit)}
                onChange={(e) =>
                  setPick(e.target.checked ? [...pick, a.unit] : pick.filter((x) => x !== a.unit))
                }
              />
            );
          })}
        </div>
        <TextField label="Collected by" hint="Name and role" value={who} onChange={setWho} />
        <div className="flex flex-col gap-2">
          <Checkbox
            label="The collector brought written identification for the patient"
            checked={ids}
            onChange={(e) => setIds(e.target.checked)}
          />
          <Checkbox
            label="Tag checked against it: name, number, ward, ABO and RhD"
            note="WHO 2001, figure 6.8; BSH 2012, 7.21"
            checked={tag}
            onChange={(e) => setTag(e.target.checked)}
          />
          <Checkbox
            label="Each pack looked at: no leak, haemolysis, clot or discolouration"
            note="BSH 2012, 7.22"
            checked={look}
            onChange={(e) => setLook(e.target.checked)}
          />
        </div>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Back from the ward ─────────────────────────────────────────────────────────────────────────── */

export function BackDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const u = unitOf(s.tx, id)!;
  const [at, setAt] = useState(NOW.time);
  const [cool, setCool] = useState(false);
  const out = isClock(at) ? toMins(at) - toMins(u.issue!.at) : NaN;
  const plt = u.component === "plt";
  const late = !plt && out > LIMITS.backMins;
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Returned · ${u.id}`}
      description={`Issued at ${u.issue!.at} to ${u.issue!.collector}`}
      submit={late ? "Discard the unit" : "Back into stock"}
      missing={
        !isClock(at)
          ? "Time back as HH:MM"
          : out < 0
            ? "Back before it was issued"
            : plt && !cool
              ? "Confirm it stayed at 20–24 °C"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.tx.units.find((y) => y.id === id)!;
          const q = d.tx.requests.find((y) => y.id === x.reservedFor);
          x.issue!.back = { at, mins: out, by: me };
          if (late) {
            x.state = "discarded";
            x.discard = { why: DISCARD_WORD.out, by: me, at: `today ${NOW.time}` };
          } else {
            x.state = "reserved";
            x.reservedUntil = "48 hours after the time asked";
          }
          txLog(
            d,
            me,
            q ?? null,
            late ? "Returned and discarded" : "Returned to stock",
            `${id} · ${out} minutes out`,
          );
        });
        say(
          late
            ? `${id} discarded: out over ${LIMITS.backMins} minutes.`
            : `${id} back in stock, still reserved.`,
        );
        onClose();
      }}
    >
      <TextField label="Back in the lab at" value={at} onChange={setAt} />
      {Number.isFinite(out) && out >= 0 ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className={cx("text-ui text-tk-ink", NUM)}>{out} minutes out of the fridge</span>
          {late ? <StatusTag tone="caution">Over {LIMITS.backMins} minutes</StatusTag> : null}
        </span>
      ) : null}
      {plt ? (
        <Checkbox
          label="Kept at 20–24 °C, never refrigerated"
          note={`${SRC.who}, p. 113`}
          checked={cool}
          onChange={(e) => setCool(e.target.checked)}
        />
      ) : (
        <span className="text-cap text-tk-ink-3">
          Out of correct storage over {LIMITS.backMins} minutes never goes back into the fridge (
          {SRC.who}, p. 113). {SAMPLE_NOTE}.
        </span>
      )}
    </FormDialog>
  );
}

/* ─── New request ────────────────────────────────────────────────────────────────────────────────── */

export function NewRequestDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const [pt, setPt] = useState("");
  const [kind, setKind] = useState<TxKind | "">("");
  const [comp, setComp] = useState<Component | "">("");
  const [units, setUnits] = useState("");
  const [urg, setUrg] = useState<Urgency | "">("");
  const [ward, setWard] = useState("");
  const [needed, setNeeded] = useState("");
  const [doctor, setDoctor] = useState("");
  const [reason, setReason] = useState("");
  const [recent, setRecent] = useState<"yes" | "no" | "unknown" | "">("");
  const [taker, setTaker] = useState("");
  const [signed, setSigned] = useState(false);
  const xm = kind === "xm";
  const n = Number(units);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="New request"
      description="Copy it from the form that came with the sample."
      submit="Receive the request"
      missing={
        !pt
          ? "Choose the patient"
          : !kind
            ? "Group and save or crossmatch"
            : xm && !comp
              ? "Choose the component"
              : xm && !(n > 0 && n < 10)
                ? "Units, 1 to 9"
                : !urg
                  ? "Choose the urgency"
                  : !ward
                    ? "Choose the ward"
                    : doctor.trim().length < 3
                      ? "The doctor's name"
                      : !recent
                        ? "Transfused or pregnant in 3 months?"
                        : taker.trim().length < 3
                          ? "Who took the sample"
                          : !signed
                            ? "The form must be signed (WHO 2001, figure 6.4)"
                            : undefined
      }
      onSubmit={() => {
        const rid = nextId(
          "TR-",
          s.tx.requests.map((x) => x.id),
          420,
        );
        mut((d) => {
          const req: TxRequest = {
            id: rid,
            pt,
            kind: kind as TxKind,
            urgency: urg as Urgency,
            ward,
            component: xm ? (comp as Component) : "rcc",
            units: xm ? n : 0,
            neededBy: needed.trim() || "Not set",
            doctor: doctor.trim(),
            reason: reason.trim() || "Not given",
            recent: recent as "yes" | "no" | "unknown",
            receivedAt: NOW.time,
            samples: [
              { id: `S-${rid.slice(3)}-1`, takenBy: taker.trim(), takenAt: NOW.time, day: 0 },
            ],
            allocations: [],
            log: [],
          };
          d.tx.requests.unshift(req);
          txLog(d, me, req, "Request and sample received", `${TX_KIND_WORD[req.kind]} · ${ward}`);
        });
        say(`${rid} received. Check the sample against the form.`);
        setAsk({ kind: "tx_req", id: rid });
      }}
    >
      <DialogCols
        asideLabel="The patient"
        aside={
          pt ? (
            <Recorded
              title="Patient"
              head={txLine(pt)}
              lines={[
                `${txPt(pt).years} y · ${txPt(pt).sex}`,
                s.tx.history[pt]
                  ? `Group on file: ${groupWord(s.tx.history[pt]!.group)}`
                  : "No group on file: a group-check sample will be needed",
                txPt(pt).antibody,
              ]}
            />
          ) : (
            <span className="text-cap text-tk-ink-3">
              Choose the patient to see the group on file.
            </span>
          )
        }
      >
        <PickField
          label="Patient"
          value={pt}
          onChange={setPt}
          placeholder="Choose"
          options={Object.keys(TX_PTS).map((k) => ({ value: k, label: txLine(k) }))}
        />
        <ChipPick<TxKind>
          label="Request"
          value={kind}
          onChange={setKind}
          options={opts(TX_KIND_WORD)}
        />
        {xm ? (
          <>
            <ChipPick<Component>
              label="Component"
              value={comp}
              onChange={setComp}
              options={opts(COMPONENT_WORD)}
            />
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">Units</span>
              <Input
                aria-label="Units"
                inputMode="numeric"
                value={units}
                onChange={(e) => setUnits(e.target.value.replace(/\D/g, "").slice(0, 1))}
                className={cx("w-24", NUM)}
              />
            </div>
          </>
        ) : null}
        <ChipPick<Urgency>
          label="Urgency"
          value={urg}
          onChange={setUrg}
          options={opts(URGENCY_WORD)}
        />
        <ChipPick<string>
          label="Ward"
          value={ward}
          onChange={setWard}
          options={TX_WARDS.map((w) => ({ value: w, label: w }))}
        />
        <TextField
          label="Needed by"
          optional
          value={needed}
          onChange={setNeeded}
          placeholder="14:00"
        />
        <TextField label="Requesting doctor" value={doctor} onChange={setDoctor} />
        <TextField label="Reason on the form" optional value={reason} onChange={setReason} />
        <ChipPick<"yes" | "no" | "unknown">
          label="Transfused or pregnant in the last 3 months"
          value={recent}
          onChange={setRecent}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
            { value: "unknown", label: "Not known" },
          ]}
          note="Sets how long the sample stays valid (BSH 2012, 3.7.2)"
        />
        <TextField label="Sample taken by" value={taker} onChange={setTaker} />
        <Checkbox
          label="The form is signed and every section filled"
          checked={signed}
          onChange={(e) => setSigned(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Receive from the regional blood bank ──────────────────────────────────────────────────────── */

interface Line {
  comp: Component;
  abo: Abo;
  rh: Rh;
  n: string;
  days: string;
}

export function ReceiveDialog({ onClose }: { onClose: () => void }) {
  const { mut, say, me } = useLab();
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<Line[]>([
    { comp: "wb", abo: "O", rh: "pos", n: "", days: "" },
  ]);
  const [cold, setCold] = useState(false);
  const [looked, setLooked] = useState(false);
  const set = (i: number, patch: Partial<Line>) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((t, l) => t + (Number(l.n) || 0), 0);
  const bad = lines.find((l) => !(Number(l.n) > 0) || !(Number(l.days) > 0));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Receive units"
      description={`From ${REGIONAL_BANK}`}
      submit={`Receive ${total} unit${total === 1 ? "" : "s"}`}
      missing={
        note.trim().length < 3
          ? "The delivery note number"
          : bad
            ? "Each line needs how many and days to expiry"
            : !cold
              ? "Confirm the cool box temperature"
              : !looked
                ? "Look at each pack"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          let n = Math.max(...d.tx.units.map((u) => Number(u.id.slice(-6)) || 0));
          for (const l of lines) {
            for (let k = 0; k < Number(l.n); k++) {
              n += 1;
              d.tx.units.push({
                id: `RBB-26-${n}`,
                component: l.comp,
                group: { abo: l.abo, rh: l.comp === "ffp" ? "pos" : l.rh },
                exp: Number(l.days),
                place:
                  STORE[l.comp].place === "Blood bank fridge"
                    ? "Blood bank fridge 1"
                    : STORE[l.comp].place,
                state: "stock",
                received: {
                  at: `today ${NOW.time}`,
                  from: REGIONAL_BANK,
                  note: note.trim(),
                  by: me,
                },
              });
            }
          }
          txLog(
            d,
            me,
            null,
            "Units received",
            `${total} units · ${note.trim()} · ${REGIONAL_BANK}`,
          );
        });
        say(`${total} units received into stock.`);
        onClose();
      }}
    >
      <TextField label="Delivery note" value={note} onChange={setNote} placeholder="DN-2612" />
      <div className="flex flex-col gap-3">
        {lines.map((l, i) => (
          <div key={i} className="bg-tk-sunk rounded-ctl flex flex-col gap-2 p-3">
            <ChipPick<Component>
              label="Component"
              value={l.comp}
              onChange={(v) => set(i, { comp: v })}
              options={opts(COMPONENT_WORD)}
              note={`${STORE[l.comp].band} · ${STORE[l.comp].life}`}
            />
            <span className="flex flex-wrap items-end gap-3">
              <ChipPick<Abo>
                label="ABO"
                value={l.abo}
                onChange={(v) => set(i, { abo: v })}
                options={ABOS.map((a) => ({ value: a, label: a }))}
              />
              {l.comp !== "ffp" ? (
                <ChipPick<Rh>
                  label="RhD"
                  value={l.rh}
                  onChange={(v) => set(i, { rh: v })}
                  options={[
                    { value: "pos", label: "Positive" },
                    { value: "neg", label: "Negative" },
                  ]}
                />
              ) : null}
            </span>
            <span className="flex flex-wrap gap-3">
              <span className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">How many</span>
                <Input
                  aria-label="How many"
                  inputMode="numeric"
                  value={l.n}
                  onChange={(e) => set(i, { n: e.target.value.replace(/\D/g, "").slice(0, 2) })}
                  className={cx("w-24", NUM)}
                />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">Days to expiry</span>
                <Input
                  aria-label="Days to expiry"
                  inputMode="numeric"
                  unit="days"
                  value={l.days}
                  onChange={(e) => set(i, { days: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                  className={cx("w-32", NUM)}
                />
              </span>
            </span>
            {lines.length > 1 ? (
              <span>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => setLines(lines.filter((_, j) => j !== i))}
                >
                  Remove this line
                </Button>
              </span>
            ) : null}
          </div>
        ))}
        <span>
          <Button
            size="s"
            onClick={() =>
              setLines([...lines, { comp: "wb", abo: "O", rh: "pos", n: "", days: "" }])
            }
          >
            Add a line
          </Button>
        </span>
      </div>
      <Checkbox
        label="Cool box kept the red cells under 10 °C on the way"
        note={`${SRC.who}, p. 113`}
        checked={cold}
        onChange={(e) => setCold(e.target.checked)}
      />
      <Checkbox
        label="Each pack looked at: no leak, haemolysis, clot or discolouration; labels readable"
        note="BSH 2012, 7.22. Infection markers were tested negative by UBTS before release."
        checked={looked}
        onChange={(e) => setLooked(e.target.checked)}
      />
    </FormDialog>
  );
}

/* ─── One unit, vein to vein ─────────────────────────────────────────────────────────────────────── */

export function UnitDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, setAsk } = useLab();
  const tx = s.tx;
  const u = unitOf(tx, id);
  if (!u) return null;
  const r = tx.requests.find((x) => x.id === u.reservedFor);
  const steps = [
    {
      key: "in",
      title: `Received from ${u.received.from}`,
      note: `${u.received.at} · ${u.received.note} · ${u.received.by}`,
    },
    r
      ? {
          key: "res",
          title: `Reserved for ${txLine(r.pt)}`,
          note: `${r.id} · ${r.ward}${u.reservedUntil ? ` · until ${u.reservedUntil}` : ""}`,
        }
      : null,
    u.issue
      ? {
          key: "iss",
          title: `Issued to ${u.issue.collector}${u.issue.uncrossmatched ? ", uncrossmatched" : ""}`,
          note: `${u.issue.at} · by ${u.issue.by}`,
        }
      : null,
    u.issue?.back
      ? {
          key: "back",
          title: `Back in the lab after ${u.issue.back.mins} minutes`,
          note: `${u.issue.back.at} · ${u.issue.back.by}`,
        }
      : null,
    u.transfused
      ? { key: "tx", title: "Transfused", note: `${u.transfused.at} · ${u.transfused.by}` }
      : null,
    u.state === "quarantined"
      ? { key: "q", title: "Held for a reaction investigation", note: "Bag returned to the lab" }
      : null,
    u.discard
      ? {
          key: "d",
          title: u.discard.to ?? `Discarded: ${u.discard.why}`,
          note: `${u.discard.at} · ${u.discard.by}`,
        }
      : null,
  ].filter((x): x is { key: string; title: string; note: string } => !!x);
  const inStock = u.state === "stock" || u.state === "reserved";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={u.id}
      description={`${COMPONENT_WORD[u.component]} · ${groupWord(u.group)}`}
      extra={
        <>
          {u.state === "issued" || u.state === "transfused" ? (
            <Button onClick={() => setAsk({ kind: "tx_reaction", unit: u.id })}>
              Report a reaction
            </Button>
          ) : null}
          {inStock ? (
            <Button
              disabledReason={
                u.state === "reserved" ? "Reserved: release it from the request first" : undefined
              }
              onClick={() => setAsk({ kind: "tx_discard", id: u.id })}
            >
              Return or discard
            </Button>
          ) : null}
        </>
      }
    >
      <span className="flex flex-wrap items-center gap-2">
        <Tag>{UNIT_WORD[u.state]}</Tag>
        <ExpiryFlag tx={tx} u={u} />
      </span>
      <PeekFacts
        items={[
          ["Group", <GroupText key="g" g={u.group} full />],
          ["Expires", dayWord(u.exp)],
          ["Location", u.state === "issued" ? "On the ward" : u.place],
          ["Storage", STORE[u.component].band],
        ]}
      />
      <Related empty="No movement." rows={steps} />
      <span className="text-cap text-tk-ink-3">
        Every transfused component is recorded as transfused (BSH 2012, 9.1). {SRC.who}. Donation
        number format invented.
      </span>
    </FormDialog>
  );
}

/* ─── Return to the bank or discard ─────────────────────────────────────────────────────────────── */

export function DiscardDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const u = unitOf(s.tx, id)!;
  const [act, setAct] = useState<"discard" | "back" | "">(u.exp < 0 ? "discard" : "");
  const [why, setWhy] = useState<DiscardWhy | "">(u.exp < 0 ? "expired" : "");
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Return or discard · ${u.id}`}
      description={`${COMPONENT_WORD[u.component]} · ${groupWord(u.group)} · expires ${dayWord(u.exp)}`}
      submit={act === "back" ? "Return to the blood bank" : "Discard"}
      missing={
        !act
          ? "Return or discard"
          : act === "back" && u.exp < 0
            ? "Expired units are discarded, not returned"
            : act === "discard" && !why
              ? "Say why"
              : (act === "back" || why === "other") && note.trim().length < 4
                ? "Add a note"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.tx.units.find((y) => y.id === id)!;
          if (act === "back") {
            x.state = "sent_back";
            x.discard = {
              why: note.trim(),
              by: me,
              at: `today ${NOW.time}`,
              to: `Returned to ${REGIONAL_BANK}`,
            };
          } else {
            x.state = "discarded";
            x.discard = {
              why:
                why === "other"
                  ? note.trim()
                  : `${DISCARD_WORD[why as DiscardWhy]}${note.trim() ? `: ${note.trim()}` : ""}`,
              by: me,
              at: `today ${NOW.time}`,
            };
          }
          txLog(
            d,
            me,
            null,
            act === "back" ? "Unit returned to the blood bank" : "Unit discarded",
            `${id} · ${x.discard.why}`,
          );
        });
        say(
          act === "back"
            ? `${id} goes back to the regional blood bank.`
            : `${id} discarded and counted as wastage.`,
        );
        onClose();
      }}
    >
      <ChipPick<"discard" | "back">
        label="What happens to it"
        value={act}
        onChange={setAct}
        options={[
          { value: "back", label: "Return to the regional blood bank" },
          { value: "discard", label: "Discard" },
        ]}
      />
      {act === "discard" ? (
        <ChipPick<DiscardWhy>
          label="Why"
          value={why}
          onChange={setWhy}
          options={opts(DISCARD_WORD)}
        />
      ) : null}
      <TextField
        label={act === "back" ? "Why it goes back" : "Note"}
        optional={act === "discard" && why !== "other"}
        value={note}
        onChange={setNote}
        rows={2}
      />
    </FormDialog>
  );
}

/* ─── Emergency group O ──────────────────────────────────────────────────────────────────────────── */

const ROLE_WORD = {
  incharge: "Doctor in charge",
  mo: "Medical officer",
  consultant: "Consultant",
} as const;

export function EmergencyDialog({ req, onClose }: { req?: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const tx = s.tx;
  const r = req ? tx.requests.find((x) => x.id === req) : undefined;
  const [pt, setPt] = useState(r?.pt ?? "");
  const facts = pt ? ptFacts(pt) : null;
  const [band, setBand] = useState<Band | "">(facts ? bandOf(facts) : "");
  const [n, setN] = useState("1");
  const [by, setBy] = useState("");
  const [role, setRole] = useState<keyof typeof ROLE_WORD | "">("");
  const [collector, setCollector] = useState("");
  const [sample, setSample] = useState<"yes" | "no" | "">("");
  const [chosenRh, setChosenRh] = useState<Rh | "">("");
  const [why, setWhy] = useState("");
  const rule = band ? emergencyRh(band) : null;
  const rh: Rh | "" = rule?.rh ?? chosenRh;
  const pool = tx.units
    .filter(
      (u) => u.component === "rcc" && u.group.abo === "O" && u.state === "stock" && u.exp >= 0,
    )
    .sort((a, b) => a.exp - b.exp);
  const want = pool.filter((u) => u.group.rh === rh);
  const other = pool.filter((u) => rh && u.group.rh !== rh);
  const k = Number(n) || 0;
  const short = rh && want.length < k;
  /** Too few of the rule's RhD: O positive for an RhD-negative rule needs a recorded concession (BSH 2012, 8.6.4). */
  const concession = short && rh === "neg";
  const use = [...want, ...(short ? other : [])].slice(0, k);
  return (
    <FormDialog
      open
      wide
      onClose={() => (req ? setAsk({ kind: "tx_req", id: req }) : onClose())}
      title="Emergency group O"
      description="Uncrossmatched group O red cells, before the group is known"
      submit={`Issue ${use.length || ""} uncrossmatched`.replace("  ", " ")}
      missing={
        !pt
          ? "Choose the patient"
          : !band
            ? "Age and sex"
            : !rh
              ? "Choose O RhD negative or positive"
              : band === "unknown" && why.trim().length < 4
                ? "Say why this RhD"
                : !(k > 0 && k < 7)
                  ? "Units, 1 to 6"
                  : use.length < k
                    ? `Only ${use.length} group O red cell units in stock`
                    : concession && why.trim().length < 4
                      ? "Record why O RhD positive is used (concession)"
                      : by.trim().length < 3
                        ? "Who authorised it"
                        : !role
                          ? "Their role"
                          : collector.trim().length < 3
                            ? "Who is collecting"
                            : !sample
                              ? "Was a sample taken first?"
                              : undefined
      }
      onSubmit={() => {
        let rid = r?.id ?? "";
        mut((d) => {
          let q = r ? d.tx.requests.find((x) => x.id === r.id)! : undefined;
          if (!q) {
            rid = nextId(
              "TR-",
              d.tx.requests.map((x) => x.id),
              420,
            );
            q = {
              id: rid,
              pt,
              kind: "xm",
              urgency: "emergency",
              ward: "Emergency unit",
              component: "rcc",
              units: k,
              neededBy: "Now",
              doctor: by.trim(),
              reason: "Emergency",
              recent: "unknown",
              receivedAt: NOW.time,
              samples:
                sample === "yes"
                  ? [
                      {
                        id: `S-${rid.slice(3)}-1`,
                        takenBy: collector.trim(),
                        takenAt: NOW.time,
                        day: 0,
                      },
                    ]
                  : [],
              allocations: [],
              log: [],
            };
            d.tx.requests.unshift(q);
          }
          q.urgency = "emergency";
          for (const u of use) {
            const x = d.tx.units.find((y) => y.id === u.id)!;
            x.state = "issued";
            x.reservedFor = q.id;
            x.issue = { at: NOW.time, collector: collector.trim(), by: me, uncrossmatched: true };
            q.allocations.push({
              unit: u.id,
              reason: concession || band === "unknown" ? why.trim() : undefined,
            });
          }
          q.emergency = {
            by: by.trim(),
            role: ROLE_WORD[role as keyof typeof ROLE_WORD],
            at: NOW.time,
            collector: collector.trim(),
            owed: [
              ...(groupOf(d.tx, q).grouped ? [] : ["ABO and RhD group"]),
              ...(q.screen ? [] : ["Antibody screen"]),
              "Retrospective crossmatch",
              ...(sample === "no" ? ["A pre-transfusion sample"] : []),
            ],
          };
          txLog(
            d,
            me,
            q,
            "Emergency group O issued",
            `${use.map((u) => u.id).join(", ")} · authorised by ${by.trim()} (${ROLE_WORD[role as keyof typeof ROLE_WORD]})`,
          );
        });
        say(`${use.length} uncrossmatched group O issued to ${collector.trim()}. Tests are owed.`);
        setAsk({ kind: "tx_req", id: rid });
      }}
    >
      <DialogCols
        asideLabel="Which group O"
        aside={
          <>
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">Which group O</span>
              {rule ? (
                <>
                  <span className="text-ui text-tk-ink">
                    {rule.rh
                      ? rule.rh === "neg"
                        ? "O RhD negative"
                        : "O RhD positive"
                      : "Clinical judgement"}
                  </span>
                  <span className="text-cap text-tk-ink-2">{rule.why}</span>
                  <span className="text-cap text-tk-ink-3">
                    {rule.source}. {SAMPLE_NOTE}.
                  </span>
                </>
              ) : (
                <span className="text-cap text-tk-ink-3">Choose age and sex.</span>
              )}
            </div>
            <Change
              label="O RhD negative red cells in stock"
              from={pool.filter((u) => u.group.rh === "neg").length}
              to={
                pool.filter((u) => u.group.rh === "neg").length -
                use.filter((u) => u.group.rh === "neg").length
              }
            />
            <Change
              label="O RhD positive red cells in stock"
              from={pool.filter((u) => u.group.rh === "pos").length}
              to={
                pool.filter((u) => u.group.rh === "pos").length -
                use.filter((u) => u.group.rh === "pos").length
              }
            />
            <Recorded
              head="Owed afterwards"
              lines={[
                "ABO and RhD group, then group-specific units",
                "Antibody screen, retrospectively (BSH 2012, 8.5.1)",
                "Retrospective crossmatch of the issued units (BSH 2012, 8.1.4)",
                "Tag says: uncrossmatched (WHO 2001, p. 108)",
                byLine(me),
              ]}
            />
          </>
        }
      >
        {r ? (
          <span className="text-ui text-tk-ink">
            {txLine(r.pt)} · {r.id} · {r.ward}
          </span>
        ) : (
          <PickField
            label="Patient"
            value={pt}
            onChange={(v) => {
              setPt(v);
              setBand(bandOf(ptFacts(v)));
            }}
            placeholder="Choose"
            options={Object.keys(TX_PTS).map((x) => ({ value: x, label: txLine(x) }))}
          />
        )}
        <ChipPick<Band>
          label="Age and sex"
          value={band}
          onChange={setBand}
          options={opts(BAND_WORD)}
        />
        {band === "unknown" ? (
          <ChipPick<Rh>
            label="Group O chosen"
            value={chosenRh}
            onChange={setChosenRh}
            options={[
              { value: "neg", label: "O RhD negative" },
              { value: "pos", label: "O RhD positive" },
            ]}
          />
        ) : null}
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Units</span>
          <Input
            aria-label="Units"
            inputMode="numeric"
            value={n}
            onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 1))}
            className={cx("w-24", NUM)}
          />
          {short ? (
            <span className="flex flex-wrap items-center gap-2">
              <StatusTag tone="caution">
                {want.length} O RhD {rh === "neg" ? "negative" : "positive"} in stock
              </StatusTag>
              <span className="text-cap text-tk-ink-2">The rest from the other RhD group.</span>
            </span>
          ) : null}
        </div>
        {concession || band === "unknown" ? (
          <TextField
            label={
              concession
                ? "Why O RhD positive (concessionary release, BSH 2012, 8.6.4)"
                : "Why this RhD"
            }
            value={why}
            onChange={setWhy}
            rows={2}
          />
        ) : null}
        <TextField
          label="Authorised by"
          hint="The clinician taking responsibility"
          value={by}
          onChange={setBy}
        />
        <ChipPick<keyof typeof ROLE_WORD>
          label="Their role"
          value={role}
          onChange={setRole}
          options={opts(ROLE_WORD)}
        />
        <TextField label="Collected by" value={collector} onChange={setCollector} />
        <ChipPick<"yes" | "no">
          label="Pre-transfusion sample taken before the first unit"
          value={sample}
          onChange={setSample}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Reaction report ────────────────────────────────────────────────────────────────────────────── */

export function ReactionDialog({ unit, onClose }: { unit?: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const tx = s.tx;
  const candidates = tx.units.filter(
    (u) => (u.state === "issued" || u.state === "transfused") && u.reservedFor,
  );
  const [uid, setUid] = useState(unit ?? "");
  const u = unitOf(tx, uid);
  const r = u ? tx.requests.find((x) => x.id === u.reservedFor) : undefined;
  const [after, setAfter] = useState("");
  const [signs, setSigns] = useState<Sign[]>([]);
  const [acts, setActs] = useState<TxAction[]>([]);
  const [kind, setKind] = useState<ReactionKind>("unclassified");
  const [sev, setSev] = useState<"1" | "2" | "3" | "4" | "">("");
  const [by, setBy] = useState("");
  const [notes, setNotes] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Report a transfusion reaction"
      description="From the ward, with the bag and the samples"
      submit="Report"
      missing={
        !u || !r
          ? "Choose the unit"
          : after.trim().length < 2
            ? "How long after the start"
            : !signs.length
              ? "At least one sign"
              : !sev
                ? "Severity"
                : by.trim().length < 3
                  ? "Who reported it"
                  : undefined
      }
      onSubmit={() => {
        const rid = nextId(
          "HV-",
          tx.reactions.map((x) => x.id),
          26,
        ).replace(/^HV-0/, "HV-");
        mut((d) => {
          const x = d.tx.units.find((y) => y.id === uid)!;
          const bag = acts.includes("bag");
          if (bag) x.state = "quarantined";
          const rec: TxReaction = {
            id: rid,
            req: r!.id,
            pt: r!.pt,
            unit: uid,
            day: 0,
            at: `today ${NOW.time}`,
            after: after.trim(),
            signs,
            actions: acts,
            kind,
            severity: Number(sev) as Severity,
            imputability: "pending",
            reportedBy: by.trim(),
            notes: notes.trim(),
            bagBack: bag,
            inv: {
              regroup: "pending",
              dat: "pending",
              clerical: "pending",
              bag: "pending",
              culture: "pending",
            },
            state: "open",
          };
          d.tx.reactions.unshift(rec);
          const q = d.tx.requests.find((y) => y.id === r!.id)!;
          txLog(
            d,
            me,
            q,
            "Transfusion reaction reported",
            `${rid} · ${uid} · ${signs.map((g) => SIGN_WORD[g]).join(", ")}`,
          );
        });
        say(`${rid} reported. Repeat the group on the pre- and post-transfusion samples.`);
        setAsk({ kind: "tx_rx", id: rid });
      }}
    >
      <DialogCols
        asideLabel="What the lab does next"
        aside={
          <Recorded
            title="The lab then"
            head="Investigates"
            lines={[
              "Repeats ABO and RhD on the pre- and post-transfusion samples",
              "Direct antiglobulin test on the post-transfusion sample",
              "Checks the tag, the form and the register",
              "Looks at the bag; sends it for culture",
              `Keeps the pre-transfusion sample at least ${LIMITS.keepDays} days (BSH 2012, 3.9.2)`,
              `${SRC.who}, figure 7.3. ${SRC.isbt}.`,
            ]}
          />
        }
      >
        {unit && u && r ? (
          <span className="text-ui text-tk-ink">
            {txLine(r.pt)} · <Code>{u.id}</Code> · {COMPONENT_WORD[u.component]}
          </span>
        ) : (
          <PickField
            label="Unit"
            value={uid}
            onChange={setUid}
            placeholder="Choose"
            options={candidates.map((c) => {
              const q = tx.requests.find((x) => x.id === c.reservedFor);
              return {
                value: c.id,
                label: `${c.id} · ${q ? txLine(q.pt) : ""} · ${UNIT_WORD[c.state]}`,
              };
            })}
          />
        )}
        <TextField
          label="How long after the start"
          placeholder="20 minutes"
          value={after}
          onChange={setAfter}
        />
        <ChipsMulti<Sign>
          label="Signs"
          value={signs}
          onChange={setSigns}
          options={opts(SIGN_WORD)}
        />
        <ChipsMulti<TxAction>
          label="Done on the ward"
          value={acts}
          onChange={setActs}
          options={opts(ACTION_TX_WORD)}
          note="WHO 2001, figure 7.3"
        />
        <PickField
          label="Kind, if known"
          value={kind}
          onChange={setKind}
          options={opts(REACTION_WORD)}
        />
        <ChipPick<"1" | "2" | "3" | "4">
          label="Severity (ISBT)"
          value={sev}
          onChange={setSev}
          options={(["1", "2", "3", "4"] as const).map((v) => ({
            value: v,
            label: SEVERITY_WORD[Number(v) as Severity],
          }))}
        />
        <TextField label="Reported by" value={by} onChange={setBy} />
        <TextField label="Notes" optional value={notes} onChange={setNotes} rows={2} />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── A reaction's investigation ─────────────────────────────────────────────────────────────────── */

export function ReactionView({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const tx = s.tx;
  const x = tx.reactions.find((y) => y.id === id);
  const [inv, setInv] = useState(x?.inv);
  const [imp, setImp] = useState<Imputability>(x?.imputability ?? "pending");
  const [kind, setKind] = useState<ReactionKind>(x?.kind ?? "unclassified");
  const [concl, setConcl] = useState(x?.conclusion ?? "");
  const [cnote, setCnote] = useState("");
  if (!x || !inv) return null;
  const closed = x.state === "closed";
  const pending = (Object.keys(inv) as (keyof typeof inv)[]).filter((k) => inv[k] === "pending");
  const save = (close: boolean) => {
    mut((d) => {
      const y = d.tx.reactions.find((z) => z.id === id)!;
      y.inv = inv;
      y.imputability = imp;
      y.kind = kind;
      y.conclusion = concl.trim() || undefined;
      y.state = close ? "closed" : "investigating";
      const q = d.tx.requests.find((z) => z.id === y.req) ?? null;
      txLog(
        d,
        me,
        q,
        close ? "Reaction investigation closed" : "Reaction investigation updated",
        `${id}${close ? ` · ${concl.trim()}` : ""}`,
      );
    });
    say(close ? `${id} closed. It goes to the hospital transfusion committee.` : `${id} saved.`);
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Reaction ${x.id} · ${txPt(x.pt).name} · ${txPt(x.pt).no}`}
      description={`${x.at} · ${x.after} after the start · reported by ${x.reportedBy}`}
      submit={closed ? undefined : "Close the investigation"}
      missing={
        pending.filter((k) => k !== "culture").length
          ? "Record every finding (culture may follow)"
          : imp === "pending"
            ? "Assess imputability"
            : concl.trim().length < 6
              ? "Write the conclusion"
              : undefined
      }
      onSubmit={() => save(true)}
      extra={closed ? undefined : <Button onClick={() => save(false)}>Save findings</Button>}
    >
      <span className="flex flex-wrap items-center gap-2">
        <StatusTag tone={x.severity >= 2 ? "critical" : "caution"}>
          {REACTION_WORD[x.kind]}
        </StatusTag>
        <span className="text-cap text-tk-ink-2">{SEVERITY_WORD[x.severity]}</span>
        <Code>{x.unit}</Code>
      </span>
      <PeekFacts
        items={[
          ["Signs", x.signs.map((g) => SIGN_WORD[g]).join(", ")],
          [
            "Done on the ward",
            x.actions.map((a) => ACTION_TX_WORD[a]).join(", ") || "Not recorded",
          ],
          ["Bag returned", x.bagBack ? "Yes, held in the lab" : "No"],
          ["Notes", x.notes || "None"],
        ]}
      />
      <div className="grid gap-3 @2xl:grid-cols-2">
        {(Object.keys(FINDING_LABEL) as (keyof typeof FINDING_LABEL)[]).map((k) =>
          closed ? (
            <div key={k} className="flex flex-col">
              <span className="text-cap text-tk-ink-3">{FINDING_LABEL[k]}</span>
              <span className="text-ui text-tk-ink">{FINDING_WORD[k][inv[k]]}</span>
            </div>
          ) : (
            <ChipPick<Finding>
              key={k}
              label={FINDING_LABEL[k]}
              value={inv[k]}
              onChange={(v) => setInv({ ...inv, [k]: v })}
              options={(["pending", "normal", "abnormal"] as Finding[]).map((v) => ({
                value: v,
                label: FINDING_WORD[k][v],
              }))}
            />
          ),
        )}
      </div>
      {(Object.keys(inv) as (keyof typeof inv)[]).some((k) => inv[k] === "abnormal") ? (
        <span className="flex flex-wrap items-center gap-2">
          <StatusTag tone="critical">Abnormal finding</StatusTag>
          <span className="text-cap text-tk-ink-2">
            Tell the doctor now and keep every sample and the bag (WHO 2001, figure 7.3).
          </span>
        </span>
      ) : null}
      {closed ? (
        <PeekFacts
          items={[
            ["Kind", REACTION_WORD[x.kind]],
            ["Imputability", IMPUT_WORD[x.imputability]],
            ["Conclusion", x.conclusion ?? "None"],
            [
              "Committee",
              x.committee ? `${x.committee.at}: ${x.committee.note}` : "Not yet reviewed",
            ],
          ]}
        />
      ) : (
        <>
          <PickField
            label="Kind (ISBT)"
            value={kind}
            onChange={setKind}
            options={opts(REACTION_WORD)}
          />
          <ChipPick<Imputability>
            label="Imputability (ISBT)"
            value={imp}
            onChange={setImp}
            options={opts(IMPUT_WORD)}
          />
          <TextField label="Conclusion" value={concl} onChange={setConcl} rows={2} />
        </>
      )}
      {closed && !x.committee ? (
        <div className="bg-tk-sunk rounded-ctl flex flex-col gap-2 p-3">
          <TextField
            label="Hospital transfusion committee review"
            value={cnote}
            onChange={setCnote}
            rows={2}
          />
          <span>
            <Button
              size="s"
              disabledReason={
                !lead
                  ? LEAD_ONLY
                  : cnote.trim().length < 4
                    ? "Write what the committee decided"
                    : undefined
              }
              onClick={() => {
                mut((d) => {
                  const y = d.tx.reactions.find((z) => z.id === id)!;
                  y.committee = { at: NOW.day, note: cnote.trim() };
                  txLog(
                    d,
                    me,
                    null,
                    "Reaction reviewed by the committee",
                    `${id} · ${cnote.trim()}`,
                  );
                });
                say(`${id} marked as reviewed by the committee.`);
              }}
            >
              Record the review
            </Button>
          </span>
        </div>
      ) : null}
      <span className="text-cap text-tk-ink-3">
        {SRC.isbt}: surveillance definitions, not diagnostic criteria. {SRC.who}, figure 7.3.
      </span>
    </FormDialog>
  );
}
