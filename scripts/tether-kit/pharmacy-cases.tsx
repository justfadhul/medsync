/**
 * Investigations (real workspace: /pharmacy/controls/investigations): a case for every count that does not match,
 * with an owner, a deadline, findings and the in-charge's sign-off. "Report a discrepancy" opens one by hand.
 */
import type { Case, PlaceId } from "./pharmacy-data";
import { useState } from "react";

import {
  Button,
  Code,
  EmptyState,
  Label,
  RadioGroup,
  Stat,
  StatRow,
  StatusTabs,
  Stepper,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  PickField,
  Quiet,
  Sub,
  TextField,
} from "./desk-frame";
import { NOW, placeName, PLACES } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";

/* ─── Investigations ────────────────────────────────────────────────────────────────────────────────── */

type CaseFilter = "open" | "new" | "overdue" | "signoff" | "mine" | "closed" | "all";
const CASE_WORD = { new: "New", open: "Investigating", signoff: "Sign-off", closed: "Closed" };
const SEV_WORD = { high: "High", medium: "Medium", low: "Low" };
const CASE_TAG = { new: "todo", open: "doing", signoff: "live", closed: "done" } as const;
const CAUSES = [
  "Given but not recorded",
  "Received but not entered",
  "Miscounted",
  "Damaged or expired, not recorded",
  "Unexplained",
];

export function CasesPage({ report, onReported }: { report: boolean; onReported: () => void }) {
  const { s, mut, say, me } = usePharm();
  const [f, setF] = useState<CaseFilter>("open");
  const [open, setOpen] = useState<string | null>(null);
  const [what, setWhat] = useState("");
  const [where, setWhere] = useState<PlaceId | "">("");
  const is: Record<CaseFilter, (c: Case) => boolean> = {
    open: (c) => c.status !== "closed",
    new: (c) => c.status === "new",
    overdue: (c) => !!c.overdue && c.status !== "closed",
    signoff: (c) => c.status === "signoff",
    mine: (c) => c.owner === me && c.status !== "closed",
    closed: (c) => c.status === "closed",
    all: () => true,
  };
  const rows = s.cases
    .filter(is[f])
    .sort((a, b) => "hml".indexOf(a.sev[0]!) - "hml".indexOf(b.sev[0]!));
  const n = (k: CaseFilter) => s.cases.filter(is[k]).length;
  const current = s.cases.find((c) => c.id === open);
  return (
    <>
      <StatRow>
        <Stat label="Open cases" value={n("open")} />
        <Stat label="Not assigned to anyone" value={n("new")} />
        <Stat label="Past their deadline" value={n("overdue")} />
        <Stat
          label="Closed"
          value={n("closed")}
          note="Average time to close: no data in the sample"
        />
      </StatRow>
      <Panel
        title="Cases"
        count={rows.length}
        actions={
          <StatusTabs
            label="Show"
            value={f}
            onChange={setF}
            tabs={[
              { value: "open", label: "Open", count: n("open") },
              { value: "new", label: "Not assigned", count: n("new") },
              { value: "overdue", label: "Overdue", count: n("overdue") },
              { value: "signoff", label: "Awaiting sign-off", count: n("signoff") },
              { value: "mine", label: "Mine", count: n("mine") },
              { value: "closed", label: "Closed" },
              { value: "all", label: "All" },
            ]}
          />
        }
      >
        {rows.length ? (
          <Lines label="Cases">
            {rows.map((c) => (
              <Line
                key={c.id}
                title={c.title}
                note={`${c.src} · found ${c.found} by ${c.by} · ${c.owner ?? "Not assigned"}`}
                tags={
                  <>
                    <Tag state={CASE_TAG[c.status]}>{CASE_WORD[c.status]}</Tag>
                    <Label>Severity: {SEV_WORD[c.sev]}</Label>
                    {c.fixed ? <Label>Number fixed</Label> : <Label>Ledger still differs</Label>}
                  </>
                }
                meta={
                  <>
                    <Code>{c.id}</Code> · {c.due}
                  </>
                }
                action={
                  <Button size="s" aria-label={`Open ${c.id}`} onClick={() => setOpen(c.id)}>
                    Open
                  </Button>
                }
              />
            ))}
          </Lines>
        ) : (
          <div className="p-3">
            <EmptyState
              title="Nothing here"
              body={f === "mine" ? "No open cases assigned to you." : "No cases in this view."}
            />
          </div>
        )}
        <Quiet>
          Cases open themselves from controlled-drug checks, shift handovers and stock counts that
          don&rsquo;t match. Each has an owner, a deadline by severity (a signed setting) and a
          sign-off by the in-charge.
        </Quiet>
      </Panel>
      {current ? <CaseDialog key={current.id} c={current} onClose={() => setOpen(null)} /> : null}
      <FormDialog
        open={report}
        onClose={onReported}
        title="Report a discrepancy"
        description="For something that did not come from a count, a check or a handover."
        submit="Open a case"
        missing={
          !where
            ? "Choose the place"
            : what.trim().length < 3
              ? "Say what does not match"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.seq += 1;
            d.cases.unshift({
              id: `CS-0${d.seq}`,
              title: `${what.trim()} at ${placeName(where)}`,
              sev: "medium",
              src: "Reported by hand",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "new",
              due: "Due in 48 h",
              steps: [{ at: `today ${NOW.time}`, what: "Case opened", by: me }],
            });
          });
          say("Case opened. It is not assigned to anyone yet.");
          setWhat("");
          setWhere("");
          onReported();
        }}
      >
        <PickField
          label="Place"
          value={where}
          onChange={setWhere}
          placeholder="Choose the place"
          options={PLACES.map((p) => ({ value: p.id, label: p.name }))}
        />
        <TextField
          label="What does not match"
          value={what}
          onChange={setWhat}
          rows={2}
          placeholder="Sample medicine B: 3 short"
        />
      </FormDialog>
    </>
  );
}

function CaseDialog({ c, onClose }: { c: Case; onClose: () => void }) {
  const { mut, say, me, inCharge } = usePharm();
  const [cause, setCause] = useState<string | null>(c.findings?.cause ?? null);
  const [action, setAction] = useState(c.findings?.action ?? "");
  const [prevent, setPrevent] = useState(c.findings?.prevent ?? "");
  const [stepText, setStepText] = useState("");
  const upd = (fn: (x: Case) => void, words: string) => {
    mut((d) => fn(d.cases.find((x) => x.id === c.id)!));
    say(words);
  };
  const add = (what: string) => (x: Case) => {
    x.steps.push({ at: `today ${NOW.time}`, what, by: me });
  };
  const mine = c.owner === me;
  const done = (k: number) => {
    const at =
      c.status === "closed"
        ? 7
        : c.status === "signoff"
          ? 6
          : c.findings
            ? 5
            : c.fixed
              ? 4
              : c.owner
                ? 3
                : 2;
    return k < at ? "done" : k === at ? "current" : "todo";
  };
  const primary =
    c.status === "new"
      ? {
          label: "Take this case",
          missing: undefined,
          run: () =>
            upd((x) => {
              x.owner = me;
              x.status = "open";
              add("Case taken on")(x);
            }, `${c.id} is yours`),
        }
      : c.status === "open"
        ? {
            label: "Submit for sign-off",
            missing: !mine
              ? `Only the owner, ${c.owner}, submits the findings`
              : !c.fixed
                ? "Fix the number at the source first"
                : !cause
                  ? "Choose the cause"
                  : action.trim().length < 3
                    ? "Write the action taken"
                    : undefined,
            run: () =>
              upd((x) => {
                x.findings = { cause: cause!, action: action.trim(), prevent: prevent.trim() };
                x.status = "signoff";
                add("Findings submitted")(x);
              }, `${c.id} is waiting for the in-charge to sign off`),
          }
        : c.status === "signoff"
          ? {
              label: "Sign off and close",
              missing: inCharge ? undefined : IN_CHARGE_ONLY,
              run: () =>
                upd((x) => {
                  x.status = "closed";
                  x.due = `Closed today ${NOW.time}`;
                  x.overdue = false;
                  add("Case signed off")(x);
                }, `${c.id} closed. The case stays on the record.`),
            }
          : null;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${c.id} · ${c.title}`}
      description={`${c.src} · found ${c.found} by ${c.by} · ${c.due}`}
      submit={primary?.label}
      missing={primary?.missing}
      onSubmit={() => {
        primary?.run();
        onClose();
      }}
      extra={
        c.status === "signoff" ? (
          <Button
            disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
            onClick={() => {
              upd((x) => {
                x.status = "open";
                add("Case sent back")(x);
              }, `${c.id} sent back`);
              onClose();
            }}
          >
            Send back
          </Button>
        ) : undefined
      }
    >
      <Stepper
        label="Case steps"
        steps={[
          { id: "1", label: "Found", state: done(1) },
          { id: "2", label: "Assigned", state: done(2) },
          { id: "3", label: "Number fixed", state: done(3) },
          { id: "4", label: "Findings", state: done(4) },
          { id: "5", label: "Submitted", state: done(5) },
          { id: "6", label: "Signed off", state: done(6) },
        ]}
      />
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Inset>
            <span className="font-medium">
              {c.fixed ?? "The ledger still differs from the count."}
            </span>
            <span className="text-cap text-tk-ink-2">
              {c.fixed
                ? `Owner: ${c.owner ?? "Not assigned"}`
                : "Fix it where it was found; this case records why it happened."}
            </span>
          </Inset>
          {c.fixed || c.status !== "open" ? null : (
            <span>
              <Button
                size="s"
                onClick={() =>
                  upd((x) => {
                    x.fixed = `Number fixed: recounted, matches · ${me}, today ${NOW.time}`;
                    add("Fixed at the source")(x);
                  }, "Number fixed at the source")
                }
              >
                Demo: fix the number at the source
              </Button>
            </span>
          )}
          <Sub>Timeline</Sub>
          <Timeline
            label="Case timeline"
            events={c.steps.map((x, i) => ({ key: String(i), at: x.at, title: x.what, by: x.by }))}
          />
          {c.status === "open" && mine ? (
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1 basis-48">
                <TextField label="What did you do?" value={stepText} onChange={setStepText} />
              </div>
              <Button
                disabledReason={stepText.trim().length < 3 ? "Write the step first" : undefined}
                onClick={() => {
                  upd(add(stepText.trim()), "Added to the timeline");
                  setStepText("");
                }}
              >
                Add to the timeline
              </Button>
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <Sub>Findings</Sub>
          {c.status === "open" && mine ? (
            <>
              <RadioGroup
                label="Cause"
                value={cause}
                onChange={setCause}
                options={CAUSES.map((x) => ({ value: x, label: x }))}
              />
              <TextField label="Action taken" value={action} onChange={setAction} rows={2} />
              <TextField
                label="So it doesn't happen again"
                optional
                value={prevent}
                onChange={setPrevent}
                rows={2}
              />
            </>
          ) : c.findings ? (
            <Inset>
              <span>
                <span className="text-tk-ink-3">Cause:</span> {c.findings.cause}
              </span>
              <span>
                <span className="text-tk-ink-3">Action taken:</span> {c.findings.action}
              </span>
              <span>
                <span className="text-tk-ink-3">So it doesn&rsquo;t happen again:</span>{" "}
                {c.findings.prevent || "Nothing written"}
              </span>
            </Inset>
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">
              {c.status === "new"
                ? "Take the case to write its findings."
                : `Findings are written by the owner, ${c.owner}.`}
            </p>
          )}
          {c.status === "signoff" ? (
            <p className="text-cap text-tk-ink-2 m-0">Waiting for the in-charge to sign off.</p>
          ) : c.status === "closed" ? (
            <p className="text-cap text-tk-ink-2 m-0">Closed. The case stays on the record.</p>
          ) : null}
        </div>
      </div>
    </FormDialog>
  );
}
