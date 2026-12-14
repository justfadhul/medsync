/**
 * Send-out acts opened by `{ kind: "so", act, id }`: the signed hand-overs (courier, hub, partner reception with
 * the transit reading), a box missing in transit and its trace, a specimen the partner refused, closing either
 * (found, recollect, cancel), a partner's EQA status and the monthly invoice reconciliation.
 */
import type { LabState, Manifest, SendOut } from "./lab-data";
import type {
  EqaStatus,
  ProblemOutcome,
  SoInvoice,
  Transit,
  TransitCheck,
} from "./lab-sendouts-data";
import { useState } from "react";

import { Checkbox, Code, cx, Input, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, TextField } from "./desk-frame";
import { DialogCols, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, PTS, test, useLab } from "./lab-data";
import { byLine, opts, reasonOf, Recorded } from "./lab-parts";
import {
  breached,
  CHECK_WORD,
  checkWord,
  EQA_WORD,
  HUB,
  LOST_STEP_WORD,
  OUTCOME_WORD,
  reconcile,
  REJECT_WORD,
  STABILITY,
  transitCheck,
  ugx,
} from "./lab-sendouts-data";

const partnerName = (s: LabState, id: string) => s.partners.find((p) => p.id === id)?.name ?? id;
const itemsOf = (s: LabState, m: Manifest) =>
  m.items.map((i) => s.sendouts.find((y) => y.id === i)).filter((y): y is SendOut => !!y);
const stamp = () => `today ${NOW.time}`;

/** The transit check as a specimen state: an icon and a word; amber when a limit is passed. */
export function TransitTag({ c }: { c: TransitCheck }) {
  if (breached(c)) return <StatusTag tone="caution">Transit limit passed</StatusTag>;
  if (c.kind === "ok") return <StatusTag tone="ok">Within transit limit</StatusTag>;
  return <Tag>{c.kind === "unset" ? "No transit rule" : "No transit reading"}</Tag>;
}

/* ─── Hand-overs ──────────────────────────────────────────────────────────────────────────────────── */

function HandoverDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const m = s.manifests.find((x) => x.id === id)!;
  const named = (m.courier ?? "").replace(/, [^,]*$/, "");
  const [who, setWho] = useState(named);
  const [signed, setSigned] = useState(false);
  const [cool, setCool] = useState(false);
  const items = itemsOf(s, m);
  const needsCold = items.some((x) => STABILITY[x.test]);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Hand to the courier · ${m.id}`}
      description="The person who takes the box signs the printed manifest."
      submit="Signed for"
      missing={
        who.trim().length < 3
          ? "Name the person taking the box"
          : !signed
            ? "They sign the printed manifest"
            : needsCold && !cool
              ? "Check the cool box and its logger"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.manifests.find((y) => y.id === id)!;
          x.state = "handed_over";
          for (const so of itemsOf(d, x)) {
            so.stage = "out";
            so.sent = NOW.day;
            (so.custody ??= []).push({
              step: "courier",
              at: stamp(),
              by: me,
              signed: who.trim(),
            });
            so.events.push({
              at: stamp(),
              what: `Signed for by ${who.trim()} on ${m.id}`,
              by: me,
            });
          }
          log(d, me, "Send-outs", "Handed a manifest to the courier", `${m.id} · signed ${who}`);
        });
        say(`${m.id} signed for by ${who.trim()}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${m.id} · ${partnerName(s, m.partner)}`}
            lines={[
              `${items.length} specimen${items.length === 1 ? "" : "s"}, now Out`,
              `Signed for by ${who.trim() || "…"}`,
              m.partner && s.partners.find((p) => p.id === m.partner)?.mon?.route === "hub"
                ? `Next hand-over: ${HUB}`
                : "Next hand-over: the partner's reception",
              byLine(me),
            ]}
          />
        }
      >
        <TextField
          label="Signed for by"
          value={who}
          onChange={setWho}
          hint="As written on the printed manifest"
        />
        <Checkbox
          label="They signed the printed manifest"
          checked={signed}
          onChange={(e) => setSigned(e.target.checked)}
        />
        {needsCold ? (
          <Checkbox
            label="Cool box packed as the transit rule says, logger started"
            note="Rules are on the Transit view"
            checked={cool}
            onChange={(e) => setCool(e.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function HubDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const m = s.manifests.find((x) => x.id === id)!;
  const items = itemsOf(s, m);
  const [who, setWho] = useState("");
  const [count, setCount] = useState<"all" | "short" | "">("");
  const [missing, setMissing] = useState<string[]>([]);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Signed in at the hub · ${m.id}`}
      description={HUB}
      submit="Record the hub sign-in"
      missing={
        who.trim().length < 3
          ? "Name the hub person who signed"
          : !count
            ? "Say whether the box was complete"
            : count === "short" && !missing.length
              ? "Tick what was missing"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.manifests.find((y) => y.id === id)!;
          x.hub = { at: stamp(), signed: who.trim() };
          for (const so of itemsOf(d, x)) {
            if (missing.includes(so.id)) {
              so.problem = {
                kind: "lost",
                at: stamp(),
                by: me,
                reason: "Not in the box signed in at the hub",
                steps: [],
              };
              so.events.push({ at: stamp(), what: "Reported missing in transit", by: me });
            } else {
              (so.custody ??= []).push({ step: "hub", at: stamp(), by: me, signed: who.trim() });
              so.events.push({
                at: stamp(),
                what: `Signed in at the hub by ${who.trim()}`,
                by: me,
              });
            }
          }
          log(
            d,
            me,
            "Send-outs",
            "Recorded a hub sign-in",
            `${m.id} · ${who.trim()}${missing.length ? ` · missing ${missing.join(", ")}` : ""}`,
          );
        });
        say(missing.length ? `Recorded. ${missing.length} missing: trace it.` : "Recorded.");
        onClose();
      }}
    >
      <TextField label="Signed in by, at the hub" value={who} onChange={setWho} />
      <ChipPick<"all" | "short">
        label="The box"
        value={count}
        onChange={setCount}
        options={[
          { value: "all", label: `Complete, ${items.length} as listed` },
          { value: "short", label: "Something missing" },
        ]}
      />
      {count === "short" ? (
        <div className="flex flex-col gap-1.5">
          {items.map((so) => (
            <Checkbox
              key={so.id}
              label={`${so.spec} · ${test(so.test).name}`}
              note="Missing from the box"
              checked={missing.includes(so.id)}
              onChange={(e) =>
                setMissing(
                  e.target.checked ? [...missing, so.id] : missing.filter((k) => k !== so.id),
                )
              }
            />
          ))}
        </div>
      ) : null}
    </FormDialog>
  );
}

const num = (v: string) => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null);

function ReceiveDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const m = s.manifests.find((x) => x.id === id)!;
  const items = itemsOf(s, m).filter((x) => !x.problem);
  const [who, setWho] = useState("");
  const [ref, setRef] = useState("");
  const [hours, setHours] = useState("");
  const [lo, setLo] = useState("");
  const [hi, setHi] = useState("");
  const [noLogger, setNoLogger] = useState(false);
  const h = num(hours);
  const a = num(lo);
  const b = num(hi);
  const reading: Transit | null =
    !noLogger && h !== null && a !== null && b !== null
      ? { hours: h, min: a, max: b, how: "Box logger, read at the partner" }
      : null;
  const checks = items.map((so) => ({
    so,
    c: reading ? transitCheck({ ...so, transit: reading }) : transitCheck(so),
  }));
  const bad = checks.filter((x) => breached(x.c));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Received by the partner · ${m.id}`}
      description={partnerName(s, m.partner)}
      submit="Record the receipt"
      missing={
        who.trim().length < 3
          ? "Name who signed at the partner"
          : ref.trim().length < 3
            ? "Write the partner's reference"
            : !noLogger && !reading
              ? "Type the transit hours and the logger's lowest and highest"
              : reading && reading.min > reading.max
                ? "The lowest is above the highest"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.manifests.find((y) => y.id === id)!;
          x.state = "received";
          x.received = { at: stamp(), signed: who.trim(), ref: ref.trim() };
          for (const so of itemsOf(d, x).filter((y) => !y.problem)) {
            (so.custody ??= []).push({
              step: "received",
              at: stamp(),
              by: me,
              signed: who.trim(),
              note: `Partner reference ${ref.trim()}`,
            });
            if (reading) so.transit = reading;
            const c = transitCheck(so);
            so.events.push({
              at: stamp(),
              what: breached(c)
                ? `Received by the partner; transit limit passed: ${checkWord(c).toLowerCase()}`
                : "Received by the partner",
              by: me,
            });
          }
          log(
            d,
            me,
            "Send-outs",
            "Recorded receipt by the partner",
            `${m.id} · ${who.trim()} · ref ${ref.trim()}${bad.length ? ` · ${bad.length} past the transit limit` : ""}`,
          );
        });
        say(
          bad.length
            ? `Recorded. ${bad.length} passed the transit limit: ask the partner before they run it.`
            : "Receipt recorded.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="Transit check"
        aside={
          <Side label="Each specimen against its rule">
            <Related
              empty="Nothing on the manifest."
              rows={checks.map(({ so, c }) => ({
                key: so.id,
                title: (
                  <span className="flex flex-wrap items-center gap-1.5">
                    {so.spec} · {test(so.test).name}
                    <TransitTag c={c} />
                  </span>
                ),
                note: checkWord(c),
              }))}
            />
          </Side>
        }
      >
        <div className="grid gap-3 @md:grid-cols-2">
          <TextField label="Signed for at the partner by" value={who} onChange={setWho} />
          <TextField label="Partner's reference" value={ref} onChange={setRef} />
        </div>
        {!noLogger ? (
          <div className="grid grid-cols-3 items-end gap-3">
            {(
              [
                ["Hours since collection", hours, setHours],
                ["Lowest °C", lo, setLo],
                ["Highest °C", hi, setHi],
              ] as const
            ).map(([label, v, set]) => (
              <label key={label} className="flex min-w-0 flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
                <Input
                  inputMode="decimal"
                  value={v}
                  onChange={(e) => set(e.target.value)}
                  className={cx("w-full", NUM)}
                />
              </label>
            ))}
          </div>
        ) : null}
        <Checkbox
          label="No logger reading came back"
          note="The transit check cannot run; the partner is asked for one"
          checked={noLogger}
          onChange={(e) => setNoLogger(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Lost in transit, refused by the partner, and closing either ─────────────────────────────────── */

const LAST_SEEN = {
  packed: "After packing, in the lab",
  courier: "With the courier",
  hub: "At the hub",
  partner: "At the partner",
} as const;

function LostDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const [seen, setSeen] = useState<keyof typeof LAST_SEEN | "">("");
  const [note, setNote] = useState("");
  const [nc, setNc] = useState(false);
  const last = so.custody?.at(-1);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Missing in transit · ${so.spec}`}
      description={`${test(so.test).name} · ${partnerName(s, so.partner)}`}
      submit="Report missing"
      missing={
        !seen
          ? "Say where it was last signed for"
          : note.trim().length < 4
            ? "Describe what is known"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          x.problem = {
            kind: "lost",
            at: stamp(),
            by: me,
            reason: `${LAST_SEEN[seen as keyof typeof LAST_SEEN]}: ${note.trim()}`,
            steps: nc ? [{ at: stamp(), what: "Opened a nonconformity", by: me }] : [],
          };
          x.events.push({ at: stamp(), what: "Reported missing in transit", by: me });
          log(d, me, "Send-outs", "Reported a send-out missing", `${id} · ${so.spec}`);
        });
        say("Reported missing. Trace it, then close it as found, recollect or cancel.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${so.spec} · ${PTS[so.pt]!.name}`}
            lines={[
              last
                ? `Last signed for: ${last.signed}, ${last.at}`
                : "No hand-over signed after packing",
              seen ? `Last seen: ${LAST_SEEN[seen]}` : "Last seen: …",
              "The clinician sees it as missing, being traced",
              byLine(me),
            ]}
          />
        }
      >
        <ChipPick<keyof typeof LAST_SEEN>
          label="Last seen"
          value={seen}
          onChange={setSeen}
          options={opts(LAST_SEEN)}
        />
        <TextField label="What is known" value={note} onChange={setNote} rows={2} />
        <Checkbox
          label="Open a nonconformity for it"
          checked={nc}
          onChange={(e) => setNc(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

function RejectDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const [why, setWhy] = useState<keyof typeof REJECT_WORD | "">("");
  const [note, setNote] = useState("");
  const [who, setWho] = useState("");
  const reason = reasonOf(REJECT_WORD, why, note);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Refused by the partner · ${so.spec}`}
      description={`${test(so.test).name} · ${partnerName(s, so.partner)}`}
      submit="Record the refusal"
      missing={
        !why
          ? "Choose the partner's reason"
          : why === "other" && note.trim().length < 4
            ? "Describe the reason"
            : who.trim().length < 3
              ? "Name who told us at the partner"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          x.problem = { kind: "rejected", at: stamp(), by: me, reason, steps: [] };
          x.events.push({ at: stamp(), what: `Refused by the partner: ${reason}`, by: me });
          log(d, me, "Send-outs", "Recorded a refusal by the partner", `${id} · ${reason}`);
        });
        say("Refusal recorded. Close it with a recollection or a cancellation.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${so.spec} · ${PTS[so.pt]!.name}`}
            lines={[
              `Refused: ${reason || "…"}`,
              `Told by ${who.trim() || "…"}`,
              "Counts in the partner's rejection rate",
              byLine(me),
            ]}
          />
        }
      >
        <ChipPick<keyof typeof REJECT_WORD>
          label="Partner's reason"
          value={why}
          onChange={setWhy}
          options={opts(REJECT_WORD)}
        />
        <TextField
          label={why === "other" ? "Reason" : "Note"}
          optional={why !== "other"}
          value={note}
          onChange={setNote}
          rows={2}
        />
        <TextField label="Told by, at the partner" value={who} onChange={setWho} />
      </DialogCols>
    </FormDialog>
  );
}

function CloseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const p = so.problem!;
  const lost = p.kind === "lost";
  const [mode, setMode] = useState<"step" | "close" | "">(lost ? "" : "close");
  const [step, setStep] = useState<keyof typeof LOST_STEP_WORD | "">("");
  const [stepNote, setStepNote] = useState("");
  const [out, setOut] = useState<ProblemOutcome | "">("");
  const [told, setTold] = useState(false);
  const [note, setNote] = useState("");
  const outcomes: ProblemOutcome[] = lost
    ? ["found", "recollect", "cancelled"]
    : ["recollect", "cancelled"];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${lost ? "Trace" : "Close"} · ${so.spec}`}
      description={`${lost ? "Missing in transit" : "Refused by the partner"}: ${p.reason}`}
      submit={mode === "step" ? "Add the step" : "Close it"}
      missing={
        !mode
          ? "Add a trace step or close it"
          : mode === "step"
            ? !step
              ? "Choose what was done"
              : stepNote.trim().length < 4
                ? "Write what was found"
                : undefined
            : !out
              ? "Choose how it ends"
              : out !== "found" && !told
                ? "Tell the requester first"
                : note.trim().length < 4
                  ? "Write a closing note"
                  : undefined
      }
      onSubmit={() => {
        let newId = "";
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          const q = x.problem!;
          if (mode === "step") {
            q.steps.push({
              at: stamp(),
              what: `${LOST_STEP_WORD[step as keyof typeof LOST_STEP_WORD]}: ${stepNote.trim()}`,
              by: me,
            });
            log(d, me, "Send-outs", "Added a trace step", `${id} · ${stepNote.trim()}`);
            return;
          }
          q.outcome = out as ProblemOutcome;
          q.closed = `${stamp()} by ${me}: ${note.trim()}`;
          if (out === "found") {
            x.problem = undefined;
            x.events.push({ at: stamp(), what: `Found: ${note.trim()}`, by: me });
          } else {
            x.events.push({
              at: stamp(),
              what: `${OUTCOME_WORD[out as ProblemOutcome]}: ${note.trim()}`,
              by: me,
            });
          }
          if (out === "recollect") {
            d.seq += 1;
            newId = `RF-${300 + d.seq}`;
            q.recollect = newId;
            d.sendouts.unshift({
              id: newId,
              spec: "Not collected yet",
              pt: x.pt,
              test: x.test,
              partner: x.partner,
              stage: "to_refer",
              route: x.route,
              payer: x.payer,
              due: x.due,
              recollectOf: x.id,
              events: [{ at: stamp(), what: `Recollection for ${x.id}`, by: me }],
            });
          }
          log(
            d,
            me,
            "Send-outs",
            "Closed a send-out problem",
            `${id} · ${OUTCOME_WORD[out as ProblemOutcome]}${newId ? ` · ${newId}` : ""}`,
          );
        });
        say(
          mode === "step"
            ? "Step added."
            : out === "recollect"
              ? `Closed. ${newId} waits for the new sample.`
              : "Closed.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="Trace so far"
        aside={
          <Side label={`Steps · ${p.steps.length}`}>
            <Related
              empty="No step recorded yet."
              rows={p.steps.map((x, i) => ({
                key: `${i}`,
                title: x.what,
                note: `${x.at} · ${x.by}`,
              }))}
            />
          </Side>
        }
      >
        {lost ? (
          <ChipPick<"step" | "close">
            label="Now"
            value={mode}
            onChange={setMode}
            options={[
              { value: "step", label: "Add a trace step" },
              { value: "close", label: "Close it" },
            ]}
          />
        ) : null}
        {mode === "step" ? (
          <>
            <ChipPick<keyof typeof LOST_STEP_WORD>
              label="What was done"
              value={step}
              onChange={setStep}
              options={opts(LOST_STEP_WORD)}
            />
            <TextField label="What was found" value={stepNote} onChange={setStepNote} rows={2} />
          </>
        ) : null}
        {mode === "close" ? (
          <>
            <ChipPick<ProblemOutcome>
              label="How it ends"
              value={out}
              onChange={setOut}
              options={outcomes.map((o) => ({ value: o, label: OUTCOME_WORD[o] }))}
            />
            {out && out !== "found" ? (
              <Checkbox
                label={`The requester for ${PTS[so.pt]!.name} has been told`}
                note={out === "recollect" ? "A new sample is needed" : "No result will come"}
                checked={told}
                onChange={(e) => setTold(e.target.checked)}
              />
            ) : null}
            <TextField label="Closing note" value={note} onChange={setNote} rows={2} />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Partner EQA status, and the monthly invoice ─────────────────────────────────────────────────── */

function EqaDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const p = s.partners.find((x) => x.id === id)!;
  const [st, setSt] = useState<EqaStatus | "">(p.mon?.eqa.status ?? "");
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`EQA and accreditation · ${p.name}`}
      submit="Record"
      missing={
        !lead
          ? LEAD_ONLY
          : !st
            ? "Choose the status"
            : note.trim().length < 4
              ? "Write what is on file"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.partners.find((y) => y.id === id)!;
          if (x.mon)
            x.mon.eqa = { status: st as EqaStatus, note: note.trim(), by: me, at: NOW.day };
          log(
            d,
            me,
            "Send-outs",
            "Recorded a partner's EQA status",
            `${p.name} · ${EQA_WORD[st as EqaStatus]}`,
          );
        });
        say("Recorded.");
        onClose();
      }}
    >
      {p.mon ? (
        <Inset>
          <span className="text-cap text-tk-ink-2">
            Now: {EQA_WORD[p.mon.eqa.status]} · {p.mon.eqa.note}
          </span>
        </Inset>
      ) : null}
      <ChipPick<EqaStatus> label="Status" value={st} onChange={setSt} options={opts(EQA_WORD)} />
      <TextField
        label="What is on file"
        value={note}
        onChange={setNote}
        rows={2}
        placeholder="Certificate, scheme, last report"
      />
    </FormDialog>
  );
}

function InvoiceDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const inv = (s.soInvoices ?? []).find((x) => x.id === id)!;
  const rows = reconcile(s, inv);
  const diffs = rows.filter((r) => r.kind !== "match");
  const billed = inv.lines.reduce((n, l) => n + l.fee, 0);
  const ours = rows.reduce(
    (n, r) => n + (r.kind === "match" ? r.line.fee : r.kind === "not_ours" ? 0 : r.ours),
    0,
  );
  const [out, setOut] = useState<SoInvoice["state"] | "">("");
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Reconcile · ${partnerName(s, inv.partner)} · ${inv.month}`}
      description={`Invoice ${inv.ref} against our referrals. Fees are demo values.`}
      submit={out === "queried" ? "Query the partner" : "Mark reconciled"}
      missing={
        !out
          ? "Query the partner or mark it reconciled"
          : out === "reconciled" && !lead
            ? LEAD_ONLY
            : (diffs.length || out === "queried") && note.trim().length < 4
              ? "Write what was agreed or asked"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = (d.soInvoices ?? []).find((y) => y.id === id)!;
          x.state = out as SoInvoice["state"];
          x.note = note.trim();
          x.by = me;
          log(
            d,
            me,
            "Send-outs",
            out === "queried" ? "Queried a partner invoice" : "Reconciled a partner invoice",
            `${inv.ref} · ${diffs.length} differences · ${note.trim()}`,
          );
        });
        say(out === "queried" ? "Query recorded." : "Reconciled.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="Totals"
        aside={
          <Recorded
            title="Totals (demo)"
            head={`${inv.lines.length} lines on the invoice`}
            lines={[
              `Invoiced: ${ugx(billed)}`,
              `By our fee list: ${ugx(ours)}`,
              `${diffs.length} difference${diffs.length === 1 ? "" : "s"}`,
              byLine(me),
            ]}
          />
        }
      >
        <ul className="border-tk-line rounded-panel m-0 flex list-none flex-col border p-0">
          {rows.map((r, i) => {
            const so = r.kind === "not_ours" ? null : r.so;
            const line = r.kind === "not_billed" ? null : r.line;
            return (
              <li
                key={i}
                className="border-tk-line flex flex-col gap-0.5 border-b px-3 py-2 last:border-b-0"
              >
                <span className="text-ui text-tk-ink flex flex-wrap items-center gap-1.5">
                  <Code>{line?.spec ?? so?.spec}</Code>
                  {test(line?.test ?? so!.test).name}
                  <Tag state={r.kind === "match" ? "done" : "doing"}>{CHECK_WORD[r.kind]}</Tag>
                </span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {line ? `Invoice ${line.ref}: ${ugx(line.fee)}` : "Not on the invoice"}
                  {r.kind === "fee" || r.kind === "not_billed" ? ` · our fee ${ugx(r.ours)}` : ""}
                  {so ? ` · ${so.id}, sent ${so.sent}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <ChipPick<"queried" | "reconciled">
          label="Outcome"
          value={out === "open" ? "" : out}
          onChange={setOut}
          options={[
            { value: "queried", label: "Query the partner" },
            {
              value: "reconciled",
              label: "Reconciled",
              disabledReason: lead ? undefined : LEAD_ONLY,
            },
          ]}
        />
        <TextField
          label="Note"
          optional={!diffs.length && out !== "queried"}
          value={note}
          onChange={setNote}
          rows={2}
        />
      </DialogCols>
    </FormDialog>
  );
}

/** The send-out acts, by `act`. */
export function SendoutActDialogs() {
  const { ask, setAsk } = useLab();
  if (ask?.kind !== "so") return null;
  const close = () => setAsk(null);
  const k = `${ask.act}-${ask.id}`;
  switch (ask.act) {
    case "handover":
      return <HandoverDialog key={k} id={ask.id} onClose={close} />;
    case "hub":
      return <HubDialog key={k} id={ask.id} onClose={close} />;
    case "receive":
      return <ReceiveDialog key={k} id={ask.id} onClose={close} />;
    case "lost":
      return <LostDialog key={k} id={ask.id} onClose={close} />;
    case "reject":
      return <RejectDialog key={k} id={ask.id} onClose={close} />;
    case "close":
      return <CloseDialog key={k} id={ask.id} onClose={close} />;
    case "eqa":
      return <EqaDialog key={k} id={ask.id} onClose={close} />;
    case "invoice":
      return <InvoiceDialog key={k} id={ask.id} onClose={close} />;
    default:
      return null;
  }
}
