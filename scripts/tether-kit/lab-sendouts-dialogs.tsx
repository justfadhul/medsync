/**
 * Send-out acts opened by `{ kind: "so", act, id }`: the signed hand-overs (courier, hub, partner reception; built
 * in lab-sendouts-custody.tsx), a box missing in transit and its trace, a specimen the partner refused, closing either
 * (found, recollect, cancel), a partner's EQA status and the monthly invoice reconciliation.
 */
import type { LabState, Manifest, SendOut } from "./lab-data";
import type {
  CustodyStep,
  EqaStatus,
  ProblemOutcome,
  SoInvoice,
  TransitCheck,
} from "./lab-sendouts-data";
import { useState } from "react";

import { Checkbox, Code, cx, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, TextField } from "./desk-frame";
import { DialogCols, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, PTS, test, useLab } from "./lab-data";
import { byLine, ChipsMulti, opts, reasonOf, Recorded } from "./lab-parts";
import {
  CustodyChain,
  CustodyStepDialog,
  outSince,
  SoFarTag,
  stepsFor,
} from "./lab-sendouts-custody";
import {
  breached,
  CHECK_WORD,
  checkWord,
  CUSTODY_WORD,
  EQA_WORD,
  lc,
  LOST_STEP_WORD,
  OUTCOME_WORD,
  problemWord,
  reconcile,
  REJECT_WORD,
  soFarCheck,
  soFarWord,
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

/* ─── One specimen's chain, its time out against its rule, and the rest of its box ────────────────── */

function ItemCustody({ so }: { so: SendOut }) {
  const { s } = useLab();
  const out = outSince(so);
  const c = out ? soFarCheck(so, out.hours) : null;
  const mf = so.manifest ? s.manifests.find((m) => m.id === so.manifest) : undefined;
  const others = mf ? itemsOf(s, mf).filter((x) => x.id !== so.id) : [];
  return (
    <>
      <CustodyChain items={[so]} steps={stepsFor(so.route)} prints={mf?.prints} />
      <Side label="Transit so far">
        <span className="flex flex-wrap items-center gap-1.5">
          <Code>{so.spec}</Code>
          {c ? <SoFarTag c={c} /> : <Tag>No timed hand-over</Tag>}
        </span>
        <span className="text-cap text-tk-ink-3">
          {c ? soFarWord(c) : "Time in transit cannot be counted"}
          {so.transit
            ? ` · last reading ${so.transit.min} to ${so.transit.max} °C (${so.transit.how.toLowerCase()})`
            : ""}
        </span>
      </Side>
      {mf ? (
        <Side label={`The rest of ${mf.id} · ${others.length}`}>
          <Related
            empty="Nothing else on the manifest."
            rows={others.map((x) => ({
              key: x.id,
              title: (
                <span className="flex flex-wrap items-center gap-1.5">
                  <Code>{x.spec}</Code> {test(x.test).name}
                  {x.problem && !x.problem.outcome ? (
                    <Tag state="doing">{problemWord(x.problem)}</Tag>
                  ) : null}
                </span>
              ),
              note: x.custody?.length
                ? `Last: ${CUSTODY_WORD[x.custody.at(-1)!.step].toLowerCase()}, ${x.custody.at(-1)!.at}`
                : "No hand-over signed",
            }))}
          />
        </Side>
      ) : null}
    </>
  );
}

/* ─── Lost in transit, refused by the partner, and closing either ─────────────────────────────────── */

const LAST_SEEN = {
  packed: "After packing, in the lab",
  courier: "With the courier",
  hub: "At the hub",
  partner: "At the partner",
} as const;
const SEEN_OF: Record<CustodyStep, keyof typeof LAST_SEEN> = {
  packed: "packed",
  courier: "courier",
  hub: "hub",
  received: "partner",
};
type Asked = Exclude<keyof typeof LOST_STEP_WORD, "nc">;
const ASKED: Asked[] = ["courier", "hub", "partner", "tracking"];

function LostDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const last = so.custody?.at(-1);
  const [seen, setSeen] = useState<keyof typeof LAST_SEEN | "">(last ? SEEN_OF[last.step] : "");
  const [note, setNote] = useState("");
  const [who, setWho] = useState("");
  const [asked, setAsked] = useState<Asked[]>([]);
  const [nc, setNc] = useState(false);
  const steps = [
    ...asked.map((k) => `${LOST_STEP_WORD[k]}, before reporting it missing`),
    ...(nc ? ["Opened a nonconformity"] : []),
  ];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Missing in transit · ${so.spec}`}
      description={`${test(so.test).name} · ${partnerName(s, so.partner)}${so.manifest ? ` · ${so.manifest}` : ""}`}
      submit="Report missing"
      missing={
        !seen
          ? "Say where it was last seen"
          : note.trim().length < 4
            ? "Describe what is known"
            : who.trim().length < 3
              ? "Say who noticed it missing"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          x.problem = {
            kind: "lost",
            at: stamp(),
            by: me,
            reason: `${LAST_SEEN[seen as keyof typeof LAST_SEEN]}: ${note.trim()} (noticed by ${who.trim()})`,
            steps: steps.map((what) => ({ at: stamp(), what, by: me })),
          };
          x.events.push({ at: stamp(), what: "Reported missing in transit", by: me });
          log(
            d,
            me,
            "Send-outs",
            "Reported a send-out missing",
            `${id} · ${so.spec} · last seen ${LAST_SEEN[seen as keyof typeof LAST_SEEN].toLowerCase()} · noticed by ${who.trim()}${steps.length ? ` · ${steps.length} trace step${steps.length === 1 ? "" : "s"}` : ""}`,
          );
        });
        say(`${so.spec} reported missing. Trace it, then close it as found, recollect or cancel.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${so.spec} · ${PTS[so.pt]!.name}`}
            lines={[
              `${so.spec} will be marked missing in transit; trace it`,
              last
                ? `Last signed for: ${last.signed}, ${last.at}`
                : "No hand-over signed after packing",
              seen ? `Last seen: ${LAST_SEEN[seen]}` : "Last seen: …",
              note.trim() ? `Known: ${note.trim()}` : null,
              who.trim() ? `Noticed by ${who.trim()}` : null,
              ...steps.map((x) => `Trace step: ${x}`),
              "The clinician sees it as missing, being traced",
              "Audit: reported a send-out missing",
              byLine(me),
            ]}
          />
        }
      >
        <ItemCustody so={so} />
        <ChipPick<keyof typeof LAST_SEEN>
          label="Last seen"
          value={seen}
          onChange={setSeen}
          options={opts(LAST_SEEN)}
          note={
            last ? `Last signed hand-over: ${CUSTODY_WORD[last.step].toLowerCase()}` : undefined
          }
        />
        <TextField label="What is known" value={note} onChange={setNote} rows={2} />
        <TextField
          label="Noticed by"
          value={who}
          onChange={setWho}
          hint="Name and where they are, as the hub or partner said"
        />
        <ChipsMulti<Asked>
          label="Already asked (optional)"
          value={asked}
          onChange={setAsked}
          options={ASKED.map((k) => ({ value: k, label: LOST_STEP_WORD[k] }))}
        />
        <Checkbox
          label="Open a nonconformity for it"
          checked={nc}
          onChange={(e) => setNc(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

const TOLD_HOW = {
  phone: "By phone",
  portal: "On their portal",
  slip: "On a rejection slip",
} as const;

function RejectDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const got = so.custody?.find((c) => c.step === "received");
  const [why, setWhy] = useState<keyof typeof REJECT_WORD | "">("");
  const [note, setNote] = useState("");
  const [who, setWho] = useState("");
  const [role, setRole] = useState("");
  const [how, setHow] = useState<keyof typeof TOLD_HOW | "">("");
  const [ref, setRef] = useState(got?.ref ?? "");
  const reason = reasonOf(REJECT_WORD, why, note);
  const ours = transitCheck(so);
  const aboutTransit = why === "time" || why === "temp";
  const told = `${who.trim()}${role.trim() ? `, ${role.trim()}` : ""}${how ? `, ${TOLD_HOW[how].toLowerCase()}` : ""}`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Refused by the partner · ${so.spec}`}
      description={`${test(so.test).name} · ${partnerName(s, so.partner)}${so.manifest ? ` · ${so.manifest}` : ""}`}
      submit="Record the refusal"
      missing={
        !why
          ? "Choose the partner's reason"
          : why === "other" && note.trim().length < 4
            ? "Describe the reason"
            : who.trim().length < 3
              ? "Name who told us at the partner"
              : role.trim().length < 2
                ? "Give their role"
                : !how
                  ? "Say how they told us"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          x.problem = {
            kind: "rejected",
            at: stamp(),
            by: me,
            reason,
            steps: [],
            found: "received",
            told,
          };
          x.events.push({ at: stamp(), what: `Refused by the partner: ${reason}`, by: me });
          log(
            d,
            me,
            "Send-outs",
            "Recorded a refusal by the partner",
            `${id} · ${so.spec} · ${reason} · told by ${told}${ref.trim() ? ` · their ref ${ref.trim()}` : ""}${aboutTransit ? ` · our transit record: ${lc(checkWord(ours))}` : ""}`,
          );
        });
        say(`${so.spec} refused. Close it with a recollection or a cancellation.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${so.spec} · ${PTS[so.pt]!.name}`}
            lines={[
              `${so.spec} will be marked refused by the partner; recollect or cancel`,
              `Refused: ${reason || "…"}`,
              `Told by ${who.trim() ? told : "…"}`,
              ref.trim() ? `Their reference ${ref.trim()}` : null,
              aboutTransit ? `Our transit record: ${checkWord(ours)}` : null,
              got ? null : "No receipt by the partner is recorded yet",
              "Counts in the partner's rejection rate",
              "Audit: recorded a refusal by the partner",
              byLine(me),
            ]}
          />
        }
      >
        <ItemCustody so={so} />
        <ChipPick<keyof typeof REJECT_WORD>
          label="Partner's reason"
          value={why}
          onChange={setWhy}
          options={opts(REJECT_WORD)}
        />
        {aboutTransit ? (
          <Inset>
            <span className="flex flex-wrap items-center gap-1.5">
              Our transit record <TransitTag c={ours} />
            </span>
            <span className="text-cap text-tk-ink-2">
              {checkWord(ours)}
              {breached(ours) ? "" : ". Ask the partner for their reading."}
            </span>
          </Inset>
        ) : null}
        <TextField
          label={why === "other" ? "Reason" : "Note"}
          optional={why !== "other"}
          value={note}
          onChange={setNote}
          rows={2}
        />
        <div className="grid gap-3 @md:grid-cols-2">
          <TextField label="Told by, at the partner" value={who} onChange={setWho} />
          <TextField label="Their role" value={role} onChange={setRole} />
        </div>
        <ChipPick<keyof typeof TOLD_HOW>
          label="How they told us"
          value={how}
          onChange={setHow}
          options={opts(TOLD_HOW)}
        />
        <TextField label="Their reference" optional value={ref} onChange={setRef} />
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
  const [where, setWhere] = useState("");
  const [told, setTold] = useState(false);
  const [note, setNote] = useState("");
  const outcomes: ProblemOutcome[] = lost
    ? ["found", "recollect", "cancelled"]
    : ["recollect", "cancelled"];
  const since = outSince(so);
  const c = since ? soFarCheck(so, since.hours) : null;
  const risky = !c || breached(c) || c.kind === "unset" || c.kind === "if_cool";
  const head = `${so.spec} · ${PTS[so.pt]!.name}`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${lost ? "Trace" : "Close"} · ${so.spec}`}
      description={`${problemWord(p)}: ${p.reason}`}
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
              : out === "found" && where.trim().length < 3
                ? "Say where it was found"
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
            log(
              d,
              me,
              "Send-outs",
              "Added a trace step",
              `${id} · ${so.spec} · ${stepNote.trim()}`,
            );
            return;
          }
          q.outcome = out as ProblemOutcome;
          q.closed = `${stamp()} by ${me}: ${note.trim()}`;
          if (out === "found") {
            x.problem = undefined;
            x.events.push({
              at: stamp(),
              what: `Found (${where.trim()}): ${note.trim()}${c && risky ? `; ${lc(soFarWord(c))}` : ""}`,
              by: me,
            });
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
            `${id} · ${so.spec} · ${OUTCOME_WORD[out as ProblemOutcome]}${out === "found" ? ` (${where.trim()})` : ""}${newId ? ` · ${newId}` : ""} · ${note.trim()}`,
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
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={head}
              lines={
                mode === "step"
                  ? [
                      step ? `Trace step: ${LOST_STEP_WORD[step]}` : "Trace step: …",
                      stepNote.trim() || null,
                      "Stays missing, being traced",
                      "Audit: added a trace step",
                      byLine(me),
                    ]
                  : mode === "close"
                    ? [
                        out ? `Ends: ${OUTCOME_WORD[out]}` : "Ends: …",
                        out === "found"
                          ? `Found (${where.trim() || "…"}); back on the board as Out`
                          : null,
                        out === "recollect"
                          ? `A new referral for ${test(so.test).name} waits for the new sample`
                          : null,
                        out === "cancelled"
                          ? "No result will come; the clinician sees it closed"
                          : null,
                        note.trim() || null,
                        "Audit: closed a send-out problem",
                        byLine(me),
                      ]
                    : ["Choose a trace step or close it"]
              }
            />
            <Side label={`Trace so far · ${p.steps.length}`}>
              <Related
                empty="No step recorded yet."
                rows={p.steps.map((x, i) => ({
                  key: `${i}`,
                  title: x.what,
                  note: `${x.at} · ${x.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ItemCustody so={so} />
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
            {out === "found" ? (
              <>
                <TextField
                  label="Where it was found"
                  value={where}
                  onChange={setWhere}
                  placeholder="In the hub's cool box"
                />
                {risky ? (
                  <Inset>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {c ? <SoFarTag c={c} /> : <Tag>No timed hand-over</Tag>}
                    </span>
                    <span className="text-cap text-tk-ink-2">
                      {c ? soFarWord(c) : "Time in transit cannot be counted"}. The partner may
                      refuse it; a recollection may be safer.
                    </span>
                  </Inset>
                ) : null}
              </>
            ) : null}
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
      return <CustodyStepDialog key={k} id={ask.id} step="courier" onClose={close} />;
    case "hub":
      return <CustodyStepDialog key={k} id={ask.id} step="hub" onClose={close} />;
    case "receive":
      return <CustodyStepDialog key={k} id={ask.id} step="received" onClose={close} />;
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
