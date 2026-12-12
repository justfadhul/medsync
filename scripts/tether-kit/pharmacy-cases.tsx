/**
 * Investigations (real workspace: /pharmacy/controls/investigations): a case for every count that does not match,
 * with an owner, a deadline, findings and the in-charge's sign-off. "Report a discrepancy" opens one by hand.
 */
import type { Case, PlaceId } from "./pharmacy-data";
import { useState } from "react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  EmptyState,
  Input,
  Label,
  NUM,
  RadioGroup,
  Segments,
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
  Stat,
  StatRow,
  Sub,
  TextField,
} from "./desk-frame";
import { MEDS, NOW, placeName, PLACES } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { INFO } from "./pharmacy-med-info";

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
  const { s, me } = usePharm();
  const [f, setF] = useState<CaseFilter>("open");
  const [open, setOpen] = useState<string | null>(null);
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
        <Stat label="Closed" value={n("closed")} note="Average time to close: no data yet" />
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
      <ReportDialog open={report} onClose={onReported} onOpened={(id) => setOpen(id)} />
    </>
  );
}

/* ─── Report a discrepancy: what, where, how much, how serious; checks for a case already open ───── */

type Kind = "short" | "over" | "damaged" | "other";
const KIND_WORD: Record<Kind, string> = {
  short: "Count is short",
  over: "Count is over",
  damaged: "Damaged or expired",
  other: "Something else",
};
const WHEN = ["Just now", "Earlier this shift", "Before this shift"] as const;
/** Demo deadlines; on the real desk they come from the signed Investigations rules. */
const DUE: Record<Case["sev"], string> = {
  high: "Due in 24 h",
  medium: "Due in 48 h",
  low: "Due in 5 days",
};

function ReportDialog({
  open,
  onClose,
  onOpened,
}: {
  open: boolean;
  onClose: () => void;
  onOpened: (id: string) => void;
}) {
  const { s, mut, say, me } = usePharm();
  const [kind, setKind] = useState<Kind>("short");
  const [where, setWhere] = useState<PlaceId | "">("");
  const [med, setMed] = useState("");
  const [qty, setQty] = useState("");
  const [when, setWhen] = useState<(typeof WHEN)[number]>(WHEN[0]);
  const [what, setWhat] = useState("");
  const [sev, setSev] = useState<Case["sev"] | null>(null);
  const [take, setTake] = useState(false);
  const [openAfter, setOpenAfter] = useState(true);
  const reset = () => {
    setKind("short");
    setWhere("");
    setMed("");
    setQty("");
    setWhen(WHEN[0]);
    setWhat("");
    setSev(null);
    setTake(false);
    setOpenAfter(true);
  };
  const m = MEDS.find((x) => x.id === med);
  const counted = kind === "short" || kind === "over";
  const risky = !!m && (m.controlled || INFO[m.id]?.flags.some((f) => f === "cd" || f === "high"));
  const suggested: Case["sev"] = risky ? "high" : counted && Number(qty) > 10 ? "medium" : "low";
  const level = sev ?? suggested;
  const title = [
    m ? m.name : null,
    counted && qty
      ? `${qty} ${kind === "short" ? "short" : "over"}`
      : kind === "damaged"
        ? "damaged or expired"
        : null,
    what.trim() && !counted ? what.trim() : null,
  ]
    .filter(Boolean)
    .join(": ");
  const fullTitle = `${title || what.trim() || "Discrepancy"}${where ? ` at ${placeName(where)}` : ""}`;
  const already = s.cases.filter(
    (c) =>
      c.status !== "closed" &&
      ((m && c.title.includes(m.name)) || (where && c.title.includes(placeName(where)))),
  );
  const nextId = `CS-0${s.seq + 1}`;
  const close = () => {
    reset();
    onClose();
  };
  return (
    <FormDialog
      open={open}
      wide
      onClose={close}
      title="Report a discrepancy"
      description="For something that did not come from a count, a check or a handover."
      submit={take ? "Open the case and take it" : "Open a case"}
      missing={
        !where
          ? "Choose the place"
          : counted && !m
            ? "Choose the medicine"
            : counted && !(Number(qty) > 0)
              ? "Say how many"
              : what.trim().length < 3
                ? "Say what happened"
                : undefined
      }
      onSubmit={() => {
        const id = nextId;
        mut((d) => {
          d.seq += 1;
          d.cases.unshift({
            id,
            title: fullTitle,
            sev: level,
            src: `Reported by hand · ${KIND_WORD[kind].toLowerCase()} · noticed ${when.toLowerCase()}`,
            found: `today ${NOW.time}`,
            by: me,
            owner: take ? me : null,
            status: take ? "open" : "new",
            due: DUE[level],
            steps: [
              { at: `today ${NOW.time}`, what: `Case opened: ${what.trim()}`, by: me },
              ...(take ? [{ at: `today ${NOW.time}`, what: "Case taken on", by: me }] : []),
            ],
          });
        });
        say(
          take
            ? `${id} opened and it is yours.`
            : `${id} opened. It is not assigned to anyone yet.`,
        );
        close();
        if (openAfter) onOpened(id);
      }}
    >
      <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-2 font-medium">What kind</span>
            <Segments
              label="What kind"
              value={kind}
              onChange={setKind}
              options={(Object.keys(KIND_WORD) as Kind[]).map((k) => ({
                value: k,
                label: KIND_WORD[k],
              }))}
            />
          </div>
          <div className="grid gap-4 @md:grid-cols-2">
            <PickField
              label="Place"
              value={where}
              onChange={setWhere}
              placeholder="Choose the place"
              options={PLACES.map((p) => ({ value: p.id, label: p.name }))}
            />
            <PickField
              label={counted ? "Medicine" : "Medicine (if any)"}
              value={med}
              onChange={setMed}
              placeholder="Choose the medicine"
              options={MEDS.map((x) => ({ value: x.id, label: x.name }))}
            />
          </div>
          {counted ? (
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">
                How many {kind === "short" ? "short" : "over"}
              </span>
              <Input
                aria-label={`How many ${kind === "short" ? "short" : "over"}`}
                inputMode="numeric"
                unit={m ? `${m.form}s` : "units"}
                value={qty}
                onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
                className={cx("w-40", NUM)}
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-2 font-medium">Noticed</span>
            <Segments
              label="Noticed"
              value={when}
              onChange={setWhen}
              options={WHEN.map((w) => ({ value: w, label: w }))}
            />
          </div>
          <TextField
            label="What happened"
            value={what}
            onChange={setWhat}
            rows={3}
            placeholder="What you found, and anything that may explain it"
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-2 font-medium">How serious</span>
            <RadioGroup
              label="How serious"
              value={level}
              onChange={setSev}
              options={(["high", "medium", "low"] as const).map((v) => ({
                value: v,
                label: `${SEV_WORD[v]}${v === suggested && !sev ? " · suggested" : ""}`,
                note:
                  v === "high"
                    ? `${DUE.high}. Controlled and high-risk medicines start here.`
                    : v === "medium"
                      ? `${DUE.medium}.`
                      : `${DUE.low}.`,
              }))}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Checkbox
              label="Take the case myself"
              note="Otherwise it waits, not assigned, for the in-charge to give it out"
              checked={take}
              onChange={(e) => setTake(e.target.checked)}
            />
            <Checkbox
              label="Open the case when it is made"
              checked={openAfter}
              onChange={(e) => setOpenAfter(e.target.checked)}
            />
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="The case it will open">
          <section className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-3 font-medium">Will open as</span>
            <Inset>
              <span className="flex flex-wrap items-center gap-2">
                <Code>{nextId}</Code>
                <Label>Severity: {SEV_WORD[level]}</Label>
              </span>
              <span className="font-medium">{fullTitle}</span>
              <span className="text-cap text-tk-ink-2">
                {KIND_WORD[kind]} · noticed {when.toLowerCase()} · {DUE[level].toLowerCase()}
              </span>
              <span className="text-cap text-tk-ink-3">
                {take ? `Owner: ${me}` : "Not assigned"} · reported by {me}, {NOW.time}
              </span>
            </Inset>
            {risky ? (
              <span className="text-cap text-tk-ink-2">
                {m!.name} is controlled or high-risk, so the case starts as high.
              </span>
            ) : null}
          </section>

          <section className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-3 font-medium">
              Already open here · {already.length}
            </span>
            {already.length ? (
              <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
                {already.slice(0, 4).map((c) => (
                  <li key={c.id} className="flex items-center gap-2 py-1.5">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-ui text-tk-ink truncate">{c.title}</span>
                      <span className="text-cap text-tk-ink-3">
                        <Code>{c.id}</Code> · {CASE_WORD[c.status]}
                      </span>
                    </span>
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        close();
                        onOpened(c.id);
                      }}
                    >
                      Open
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-cap text-tk-ink-3">
                {where || m
                  ? "No open case for this place or medicine."
                  : "Choose a place or medicine to check."}
              </span>
            )}
            {already.length ? (
              <span className="text-cap text-tk-ink-3">
                If it is the same thing, add to that case instead of opening a second.
              </span>
            ) : null}
          </section>

          <section className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-3 font-medium">Then</span>
            <Stepper
              label="What happens to the case"
              steps={[
                { id: "o", label: "Opened", state: "current" },
                { id: "t", label: "Owner takes it", state: take ? "done" : "todo" },
                { id: "f", label: "Number fixed", state: "todo" },
                { id: "s", label: "In-charge signs off", state: "todo" },
              ]}
            />
          </section>
        </aside>
      </div>
    </FormDialog>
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
