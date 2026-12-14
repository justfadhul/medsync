/**
 * The dialogs of kits and lots, documents and management, in the desk's shape: the form on the left, what will be
 * recorded on the right, the primary action saying what is missing.
 */
import type { CtlRead, KitTest, MrKey, MrOutcome, MrOutput, QmAsk } from "./lab-quality-qm";
import { useState } from "react";

import { Button, Checkbox, cx, NUM } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { DialogCols, Group, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, STAFF, useLab } from "./lab-data";
import { byLine, opts, Recorded } from "./lab-parts";
import { heldSpecs } from "./lab-quality-parts";
import {
  dateIn,
  daysTo,
  daysWord,
  KIT_TESTS,
  kitOk,
  kitState,
  MR_INPUTS,
  MR_OUTCOME_WORD,
  MR_OUTPUT_WORD,
  mrOverdue,
  QM_ASKS,
  readWord,
  SLIPTA_SECTIONS,
  sliptaStars,
} from "./lab-quality-qm";
import { actionsWord, mrEvidence } from "./lab-quality-review";

const KIT_NAME: Record<KitTest, string> = {
  hiv: "HIV",
  hbsag: "HBsAg",
  syph: "Syphilis",
  mrdt: "Malaria RDT",
  bs: "Malaria smear",
};
const READS: CtlRead[] = ["pos", "neg", "invalid"];
const TODAY = "Friday 11 December";

/* ─── Kit controls ────────────────────────────────────────────────────────────────────────────────── */

function KitRunDialog({ lotId, onClose }: { lotId?: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const lots = s.qm.kitLots.filter((k) => !k.retired);
  const [id, setId] = useState(lotId ?? "");
  const [pos, setPos] = useState<CtlRead | "">("");
  const [neg, setNeg] = useState<CtlRead | "">("");
  const [note, setNote] = useState("");
  const k = lots.find((x) => x.id === id);
  const days = k ? daysTo(k.expires) : null;
  const ok = pos && neg ? kitOk({ pos, neg }) : null;
  const held = k ? heldSpecs(s, k.test).length : 0;
  const waiting = k
    ? s.specs.filter(
        (x) =>
          x.test === k.test && (x.stage === "verify" || x.stage === "release") && !x.qcOverride,
      ).length
    : 0;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={k ? `Kit controls · ${KIT_NAME[k.test]}, lot ${k.lot}` : "Record kit controls"}
      description="Run the positive and negative control like a patient sample, then read each."
      submit="Record the controls"
      missing={
        !k
          ? "Choose the kit lot"
          : days !== null && days < 0
            ? "This lot has expired: replace it, do not run it"
            : !pos
              ? "Read the positive control"
              : !neg
                ? "Read the negative control"
                : ok === false && note.trim().length < 3
                  ? "Say what was seen"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.qm.kitRuns.push({
            id: `kr${d.seq}`,
            lot: k!.id,
            day: 0,
            at: NOW.time,
            by: me,
            pos: pos as CtlRead,
            neg: neg as CtlRead,
            note: note.trim() || undefined,
          });
          log(
            d,
            me,
            "Quality",
            ok ? "Recorded kit controls, passed" : "Recorded kit controls, rejected",
            `${KIT_NAME[k!.test]} · ${k!.kit} · lot ${k!.lot}`,
          );
        });
        say(
          ok
            ? `Controls passed. ${KIT_NAME[k!.test]} results can be released.`
            : `Controls rejected. ${KIT_NAME[k!.test]} results are held until a rerun passes.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={k ? `${KIT_NAME[k.test]} kit controls · lot ${k.lot}` : "Kit controls"}
              lines={[
                k && k.kit,
                k && pos && `Positive control: ${readWord(k.test, pos)}`,
                k && neg && `Negative control: ${readWord(k.test, neg)}`,
                ok === null
                  ? "Not judged yet"
                  : ok
                    ? held
                      ? `Passed: lifts the hold on ${held} result${held === 1 ? "" : "s"}`
                      : "Passed"
                    : `Rejected: holds ${waiting} ${k ? KIT_NAME[k.test] : ""} result${waiting === 1 ? "" : "s"} at the gate`,
                byLine(me),
              ]}
            />
            {k ? (
              <Side label="This lot">
                <span className="text-cap text-tk-ink-2">
                  Use by {k.expires}
                  {days !== null ? ` · ${daysWord(days)}` : ""} · today:{" "}
                  {
                    { passed: "passed", failed: "failed, held", not_run: "not run" }[
                      kitState(s, k.id)
                    ]
                  }
                </span>
              </Side>
            ) : null}
          </>
        }
      >
        <PickField
          label="Kit lot"
          value={id}
          onChange={(v) => {
            setId(v);
            setPos("");
            setNeg("");
          }}
          placeholder="Choose the kit lot"
          options={lots.map((x) => ({
            value: x.id,
            label: `${KIT_NAME[x.test]} · ${x.kit} · lot ${x.lot}`,
          }))}
        />
        {k ? (
          <>
            <ChipPick
              label="Positive control read as"
              value={pos}
              onChange={setPos}
              options={READS.map((r) => ({ value: r, label: readWord(k.test, r) }))}
              note={`Expected: ${readWord(k.test, "pos")}`}
            />
            <ChipPick
              label="Negative control read as"
              value={neg}
              onChange={setNeg}
              options={READS.map((r) => ({ value: r, label: readWord(k.test, r) }))}
              note={`Expected: ${readWord(k.test, "neg")}`}
            />
            {ok === false ? (
              <Inset>
                The run is rejected. {KIT_NAME[k.test]} results wait at the QC gate until a rerun
                passes or the lot is replaced.
              </Inset>
            ) : null}
            <TextField
              label="What was seen"
              optional={ok !== false}
              value={note}
              onChange={setNote}
              rows={2}
              placeholder={ok === false ? "Faint test line, no control line, …" : ""}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function KitLotDialog({
  testId,
  replace,
  onClose,
}: {
  testId?: KitTest;
  replace?: string;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const old = replace ? s.qm.kitLots.find((k) => k.id === replace) : undefined;
  const [tst, setTst] = useState<KitTest | "">(testId ?? "");
  const [kit, setKit] = useState(old?.kit ?? "");
  const [lot, setLot] = useState("");
  const [use, setUse] = useState("");
  const days = daysTo(use);
  const inUse = tst ? s.qm.kitLots.filter((k) => k.test === tst && !k.retired) : [];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={old ? `Replace lot ${old.lot}` : "New kit lot"}
      description="Run its positive and negative controls before the first patient."
      submit={old ? "Replace the lot" : "Add the lot"}
      missing={
        !tst
          ? "Choose the test"
          : kit.trim().length < 3
            ? "Name the kit, without the brand"
            : lot.trim().length < 3
              ? "Type the lot number"
              : days === null
                ? "Type the use-by date, as 31 March 2027"
                : days < 0
                  ? "That date has passed: do not put this lot in use"
                  : s.qm.kitLots.some((k) => k.lot === lot.trim() && !k.retired)
                    ? "That lot is already in use"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          if (old) {
            d.qm.kitLots.find((k) => k.id === old.id)!.retired = {
              at: `today ${NOW.time}`,
              by: me,
              why: `Replaced by ${lot.trim()}`,
            };
          }
          d.qm.kitLots.push({
            id: `k${d.seq}`,
            test: tst as KitTest,
            kit: kit.trim(),
            lot: lot.trim(),
            expires: use.trim(),
            opened: TODAY,
          });
          log(
            d,
            me,
            "Quality",
            old ? "Replaced a kit lot" : "Added a kit lot",
            `${KIT_NAME[tst as KitTest]} · ${kit.trim()} · ${lot.trim()}${old ? ` for ${old.lot}` : ""}`,
          );
        });
        say(`Lot ${lot.trim()} in use. Record its controls before the first patient.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Kit lot · ${lot.trim() || "…"}`}
              lines={[
                tst && KIT_NAME[tst],
                kit.trim(),
                days !== null ? `Use by ${use.trim()} · ${daysWord(days)}` : null,
                old ? `Takes lot ${old.lot} out of use` : null,
                "Controls not run yet",
                byLine(me),
              ]}
            />
            <Side label="Lots of this test in use">
              <Related
                rows={inUse.map((k) => ({
                  key: k.id,
                  title: `${k.kit} · ${k.lot}`,
                  note: `Use by ${k.expires}`,
                }))}
                empty={tst ? "None." : "Choose the test."}
              />
            </Side>
          </>
        }
      >
        <ChipPick
          label="Test"
          value={tst}
          onChange={setTst}
          options={KIT_TESTS.map((t) => ({ value: t, label: KIT_NAME[t] }))}
        />
        <TextField label="Kit" value={kit} onChange={setKit} placeholder="Test 1 (screening) kit" />
        <TextField label="Lot" value={lot} onChange={setLot} placeholder="As printed on the box" />
        <TextField label="Use by" value={use} onChange={setUse} placeholder="31 March 2027" />
      </DialogCols>
    </FormDialog>
  );
}

function ExpiryDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [v, setV] = useState<string>(s.qm.expiryDays === null ? "" : String(s.qm.expiryDays));
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Lot expiry warning"
      description="Warn before a control or kit lot runs out of date."
      submit="Save"
      missing={!lead ? LEAD_ONLY : !v ? "Choose the window" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.qm.expiryDays = Number(v);
          log(d, me, "Quality", "Set the lot expiry warning", `${v} days`);
        });
        say(`Lots now warn ${v} days before they expire.`);
        onClose();
      }}
    >
      <ChipPick
        label="Warn this many days before"
        value={v}
        onChange={setV}
        options={["14", "30", "60", "90"].map((x) => ({ value: x, label: `${x} days` }))}
        note="A new control lot needs about 20 days of runs beside the old one before its target is set."
      />
    </FormDialog>
  );
}

/* ─── Documents ───────────────────────────────────────────────────────────────────────────────────── */

function SopReviewDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const d = s.qm.sops.find((x) => x.id === id)!;
  const [out, setOut] = useState<"same" | "new" | "">("");
  const [next, setNext] = useState<"1" | "2" | "">("");
  const [note, setNote] = useState("");
  const nextDate = next ? `11 December ${2026 + Number(next)}` : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Review · ${d.id}`}
      description={d.title}
      submit="Record the review"
      missing={
        !lead
          ? LEAD_ONLY
          : !out
            ? "Choose the outcome"
            : !next
              ? "Set the next review"
              : note.trim().length < 3
                ? out === "new"
                  ? "Say what changed"
                  : "Note what was checked"
                : undefined
      }
      onSubmit={() => {
        mut((x) => {
          const doc = x.qm.sops.find((y) => y.id === id)!;
          if (out === "new") {
            doc.past.push({ version: doc.version, effective: doc.effective, retired: TODAY });
            doc.version += 1;
            doc.effective = TODAY;
          }
          doc.review = nextDate;
          doc.last = { at: `today ${NOW.time}`, by: me, note: note.trim() };
          log(
            x,
            me,
            "Quality",
            out === "new" ? "Issued a new document version" : "Reviewed a document, no change",
            `${d.id} v${doc.version} · next review ${nextDate}`,
          );
        });
        say(
          out === "new"
            ? `${d.id} version ${d.version + 1} issued. Staff must read and sign it.`
            : `${d.id} reviewed. Next review ${nextDate}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${d.id} · version ${out === "new" ? d.version + 1 : d.version}`}
            lines={[
              out === "new"
                ? `Version ${d.version} marked obsolete and kept`
                : out === "same"
                  ? "No change to the text"
                  : null,
              out === "new" ? `${d.readers.length} staff to read and sign again` : null,
              next ? `Next review ${nextDate}` : null,
              byLine(me),
            ]}
          />
        }
      >
        <ChipPick
          label="Outcome"
          value={out}
          onChange={setOut}
          options={[
            { value: "same", label: "Still right, no change" },
            { value: "new", label: "Changed: new version" },
          ]}
        />
        <ChipPick
          label="Next review"
          value={next}
          onChange={setNext}
          options={[
            { value: "1", label: "In 1 year" },
            { value: "2", label: "In 2 years" },
          ]}
        />
        <TextField
          label={out === "new" ? "What changed" : "What was checked"}
          value={note}
          onChange={setNote}
          rows={3}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Management review ───────────────────────────────────────────────────────────────────────────── */

type DuePick = "30" | "90" | "next" | "typed";
interface ActDraft {
  n: number;
  what: string;
  output: MrOutput | "";
  owner: string;
  pick: DuePick | "";
  typed: string;
}
const blankAct = (n: number): ActDraft => ({
  n,
  what: "",
  output: "",
  owner: "",
  pick: "",
  typed: "",
});
const dueOf = (a: ActDraft, next: string | undefined) =>
  a.pick === "30"
    ? dateIn(30)
    : a.pick === "90"
      ? dateIn(90)
      : a.pick === "next"
        ? (next ?? "")
        : a.typed.trim();
/** Why a started action cannot be saved yet; undefined when it can, or when it is still blank. */
function actMissing(a: ActDraft, next: string | undefined) {
  if (!a.what.trim()) return undefined;
  const due = dueOf(a, next);
  const days = daysTo(due);
  if (a.what.trim().length < 3) return "Type the action";
  if (!a.output) return "Say what kind of output the action is";
  if (!a.owner) return "Give the action an owner";
  if (!a.pick) return "Give the action a due date";
  if (days === null) return "Type the due date, as 31 March 2027";
  if (days < 0) return "That due date has passed";
  return undefined;
}

function ActRow({
  a,
  i,
  next,
  onChange,
  onRemove,
}: {
  a: ActDraft;
  i: number;
  next?: string;
  onChange: (a: ActDraft) => void;
  onRemove?: () => void;
}) {
  const set = (p: Partial<ActDraft>) => onChange({ ...a, ...p });
  const due = dueOf(a, next);
  const days = daysTo(due);
  return (
    <div className="border-tk-line rounded-ctl flex min-w-0 flex-col gap-3 border p-3">
      <span className="flex items-center gap-2">
        <span className="text-cap text-tk-ink-2 font-medium">New action {i + 1}</span>
        {onRemove ? (
          <span className="ml-auto">
            <Button size="s" tone="ghost" onClick={onRemove}>
              Remove
            </Button>
          </span>
        ) : null}
      </span>
      <TextField
        label="What will be done"
        optional={i === 0}
        value={a.what}
        onChange={(v) => set({ what: v })}
      />
      {a.what.trim() ? (
        <>
          <ChipPick
            label="Review output"
            value={a.output}
            onChange={(v) => set({ output: v })}
            options={opts(MR_OUTPUT_WORD)}
          />
          <ChipPick
            label="Owner"
            value={a.owner}
            onChange={(v) => set({ owner: v })}
            options={STAFF.map((x) => ({ value: x.name, label: x.name }))}
          />
          <ChipPick
            label="Due by"
            value={a.pick}
            onChange={(v) => set({ pick: v })}
            options={[
              { value: "30", label: "In 30 days" },
              { value: "90", label: "In 90 days" },
              {
                value: "next",
                label: "Before the next review",
                disabledReason: next ? undefined : "The next review is not set",
              },
              { value: "typed", label: "Type a date" },
            ]}
            note={
              a.pick && a.pick !== "typed" && due
                ? `${due}${days !== null ? ` · ${daysWord(days)}` : ""}`
                : undefined
            }
          />
          {a.pick === "typed" ? (
            <TextField
              label="Due date"
              value={a.typed}
              onChange={(v) => set({ typed: v })}
              placeholder="31 March 2027"
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function MrInputDialog({ k, onClose }: { k: MrKey; onClose: () => void }) {
  const { s, mut, say, me, go } = useLab();
  const r = s.qm.review;
  const ev = r.evaluated[k];
  const evidence = mrEvidence(s)[k];
  const acts = r.actions.filter((a) => a.input === k);
  const [outcome, setOutcome] = useState<MrOutcome | "">(ev?.outcome ?? "");
  const [note, setNote] = useState(ev?.note ?? "");
  const [gaps, setGaps] = useState(ev?.gaps ?? "");
  const [ncs, setNcs] = useState<string[]>(ev?.ncs ?? []);
  const [drafts, setDrafts] = useState<ActDraft[]>([blankAct(1)]);
  const ncPool = s.ncs.filter((n) => n.status !== "closed" || ncs.includes(n.id));
  const started = drafts.filter((a) => a.what.trim());
  const changed =
    !ev ||
    outcome !== (ev.outcome ?? "") ||
    note.trim() !== ev.note ||
    gaps.trim() !== (ev.gaps ?? "") ||
    [...ncs].sort().join() !== [...(ev.ncs ?? [])].sort().join();
  const actGap = drafts.map((a) => actMissing(a, r.next)).find(Boolean);
  const needGaps = outcome === "improve" || outcome === "not_adequate";
  const missing = !outcome
    ? "Choose the conclusion"
    : note.trim().length < 3
      ? "Write what the evidence shows"
      : needGaps && gaps.trim().length < 3
        ? "Say what needs to change"
        : actGap
          ? actGap
          : ev && !changed && !started.length
            ? "Change the evaluation or add an action"
            : undefined;
  const submit = !ev
    ? "Record the evaluation"
    : changed
      ? "Save the revision"
      : started.length === 0
        ? "Save"
        : started.length === 1
          ? "Add the action"
          : `Add ${started.length} actions`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={ev ? `Input ${k}) · evaluation` : `Evaluate input ${k})`}
      description={MR_INPUTS[k]}
      submit={submit}
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          const rv = d.qm.review;
          const old = rv.evaluated[k];
          if (changed) {
            const past = old
              ? [
                  ...(old.past ?? []),
                  { outcome: old.outcome, note: old.note, gaps: old.gaps, by: old.by, at: old.at },
                ]
              : undefined;
            rv.evaluated[k] = {
              note: note.trim(),
              by: me,
              at: `today ${NOW.time}`,
              outcome: outcome as MrOutcome,
              gaps: gaps.trim() || undefined,
              ncs: ncs.length ? [...ncs] : undefined,
              past,
            };
            const now = `${MR_OUTCOME_WORD[outcome as MrOutcome]}: ${note.trim()}`;
            log(
              d,
              me,
              "Quality",
              old
                ? "Revised a management review evaluation"
                : "Evaluated a management review input",
              old
                ? `Input ${k}) · was ${old.outcome ? MR_OUTCOME_WORD[old.outcome] : "evaluated"}: ${old.note}${old.gaps ? ` To change: ${old.gaps}` : ""} (${old.by}, ${old.at}) · now ${now}`
                : `Input ${k}) · ${now}${ncs.length ? ` · ${ncs.join(", ")}` : ""}`,
            );
          }
          for (const a of started) {
            d.seq += 1;
            const due = dueOf(a, rv.next);
            rv.actions.push({
              id: `mra${d.seq}`,
              input: k,
              what: a.what.trim(),
              owner: a.owner,
              due,
              done: false,
              output: a.output as MrOutput,
            });
            log(
              d,
              me,
              "Quality",
              "Added a management review action",
              `Input ${k}) · ${a.what.trim()} · ${a.owner}, by ${due}`,
            );
          }
        });
        const n = started.length;
        say(
          [
            changed ? (ev ? `Input ${k}) revised.` : `Input ${k}) evaluated.`) : "",
            n ? `${n} action${n === 1 ? "" : "s"} added.` : "",
          ]
            .filter(Boolean)
            .join(" "),
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Management review · input ${k})`}
              lines={[
                outcome ? `Conclusion: ${MR_OUTCOME_WORD[outcome]}` : "No conclusion yet",
                note.trim() || null,
                gaps.trim() ? `To change: ${gaps.trim()}` : null,
                ncs.length ? `Leans on ${ncs.join(", ")}` : null,
                ev && changed ? "The earlier evaluation is kept in the history" : null,
                ...started.map(
                  (a) =>
                    `Action: ${a.what.trim()}${a.owner ? `, ${a.owner}` : ""}${dueOf(a, r.next) ? `, by ${dueOf(a, r.next)}` : ""}`,
                ),
                started.length ? null : "No new action",
                byLine(me),
              ]}
            />
            {ev ? (
              <Side label="Evaluation history">
                <Related
                  rows={[
                    { ...ev, now: true },
                    ...[...(ev.past ?? [])].reverse().map((p) => ({ ...p, now: false })),
                  ].map((p, i) => ({
                    key: String(i),
                    title: `${p.outcome ? MR_OUTCOME_WORD[p.outcome] : "Evaluated"}${p.now ? " · current" : ""}`,
                    note: `${p.note}${p.gaps ? ` To change: ${p.gaps}` : ""} · ${p.by}, ${p.at}`,
                  }))}
                  empty="None."
                />
              </Side>
            ) : null}
          </>
        }
      >
        <Side label="From the desk">
          <Related
            rows={evidence.map((e) => ({
              key: e.key,
              title: (
                <span>
                  {e.label}: <span className={cx("font-semibold", NUM)}>{e.figure}</span>
                </span>
              ),
              action: e.go ? (
                <Button
                  size="s"
                  tone="ghost"
                  aria-label={`Go to ${e.label.toLowerCase()}`}
                  onClick={() => {
                    onClose();
                    go(e.go!.page, e.go!.view);
                  }}
                >
                  Go there
                </Button>
              ) : undefined,
            }))}
            empty="Nothing on the desk for this input."
          />
        </Side>
        <ChipPick
          label="Conclusion"
          value={outcome}
          onChange={setOutcome}
          options={opts(MR_OUTCOME_WORD)}
        />
        <TextField label="What the evidence shows" value={note} onChange={setNote} rows={3} />
        <TextField
          label="What needs to change"
          optional={!needGaps}
          value={gaps}
          onChange={setGaps}
          rows={2}
        />
        {ncPool.length ? (
          <Group label="Nonconformities it leans on (optional)">
            <span className="flex flex-col gap-1">
              {ncPool.map((n) => (
                <Checkbox
                  key={n.id}
                  label={n.title}
                  note={`${n.id} · ${n.status === "closed" ? "closed" : "open"}`}
                  checked={ncs.includes(n.id)}
                  onChange={() =>
                    setNcs((x) => (x.includes(n.id) ? x.filter((y) => y !== n.id) : [...x, n.id]))
                  }
                />
              ))}
            </span>
          </Group>
        ) : null}
        {acts.length ? (
          <Side label={`Actions from this input · ${actionsWord(acts)}`}>
            <span className="flex flex-col gap-1">
              {acts.map((a) => (
                <Checkbox
                  key={a.id}
                  label={a.what}
                  note={`${a.output ? `${MR_OUTPUT_WORD[a.output]} · ` : ""}${a.owner} · by ${a.due}${mrOverdue(a) ? " · overdue" : ""}`}
                  checked={a.done}
                  onChange={() => {
                    mut((d) => {
                      const x = d.qm.review.actions.find((y) => y.id === a.id)!;
                      x.done = !x.done;
                      log(
                        d,
                        me,
                        "Quality",
                        x.done ? "Finished a review action" : "Reopened a review action",
                        a.what,
                      );
                    });
                  }}
                />
              ))}
            </span>
          </Side>
        ) : null}
        {drafts.map((a, i) => (
          <ActRow
            key={a.n}
            a={a}
            i={i}
            next={r.next}
            onChange={(x) => setDrafts((ds) => ds.map((y) => (y.n === x.n ? x : y)))}
            onRemove={
              drafts.length > 1 ? () => setDrafts((ds) => ds.filter((y) => y.n !== a.n)) : undefined
            }
          />
        ))}
        <span>
          <Button
            size="s"
            disabledReason={
              drafts.some((a) => !a.what.trim()) ? "Fill in the action above first" : undefined
            }
            onClick={() =>
              setDrafts((ds) => [...ds, blankAct(Math.max(...ds.map((y) => y.n)) + 1)])
            }
          >
            Add another action
          </Button>
        </span>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── SLIPTA ──────────────────────────────────────────────────────────────────────────────────────── */

function SliptaDialog({ section, onClose }: { section?: number; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [n, setN] = useState(section ? String(section) : "");
  const sec = SLIPTA_SECTIONS.find((x) => String(x.n) === n);
  const [v, setV] = useState(
    sec && s.qm.slipta.scores[sec.n] !== undefined ? String(s.qm.slipta.scores[sec.n]) : "",
  );
  const num = v.trim() === "" ? null : Number(v);
  const valid = sec && num !== null && Number.isInteger(num) && num >= 0 && num <= sec.points;
  const after =
    sec && valid ? { ...s.qm.slipta, scores: { ...s.qm.slipta.scores, [sec.n]: num! } } : null;
  const st = after ? sliptaStars(after) : null;
  return (
    <FormDialog
      open
      onClose={onClose}
      title="SLIPTA section score"
      description="As scored on the checklist: yes full points, partial 1, no 0."
      submit="Save the score"
      missing={
        !lead
          ? LEAD_ONLY
          : !sec
            ? "Choose the section"
            : !valid
              ? `Type a whole number from 0 to ${sec.points}`
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.qm.slipta.scores[sec!.n] = num!;
          log(
            d,
            me,
            "Quality",
            "Recorded a SLIPTA section score",
            `Section ${sec!.n}: ${num} of ${sec!.points}`,
          );
        });
        say(`Section ${sec!.n} scored ${num} of ${sec!.points}.`);
        onClose();
      }}
    >
      <PickField
        label="Section"
        value={n}
        onChange={(x) => {
          setN(x);
          const sc = s.qm.slipta.scores[Number(x)];
          setV(sc === undefined ? "" : String(sc));
        }}
        placeholder="Choose the section"
        options={SLIPTA_SECTIONS.map((x) => ({
          value: String(x.n),
          label: `${x.n} · ${x.name} (${x.points} points)`,
        }))}
      />
      {sec ? (
        <TextField
          label={`Points, out of ${sec.points}`}
          value={v}
          onChange={(x) => setV(x.replace(/[^\d]/g, ""))}
        />
      ) : null}
      {st ? (
        <Inset>
          <span className={cx(NUM)}>
            Total {st.total} of 275
            {st.stars !== null ? ` · ${st.stars} star${st.stars === 1 ? "" : "s"}` : ""}
          </span>
        </Inset>
      ) : null}
    </FormDialog>
  );
}

/** True when the open dialog is one of these. */
export const isQmAsk = (a: { kind: string } | null): a is QmAsk => !!a && QM_ASKS.includes(a.kind);

export function QmDialogs({ ask, onClose }: { ask: QmAsk; onClose: () => void }) {
  if (ask.kind === "kitrun") return <KitRunDialog lotId={ask.lot} onClose={onClose} />;
  if (ask.kind === "kitlot")
    return <KitLotDialog testId={ask.test} replace={ask.replace} onClose={onClose} />;
  if (ask.kind === "expirywin") return <ExpiryDialog onClose={onClose} />;
  if (ask.kind === "sopreview") return <SopReviewDialog id={ask.id} onClose={onClose} />;
  if (ask.kind === "mrinput") return <MrInputDialog k={ask.key} onClose={onClose} />;
  return <SliptaDialog section={ask.section} onClose={onClose} />;
}
