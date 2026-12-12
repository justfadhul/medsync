/**
 * Quality (live: /lab/quality, tabs today, plans, runs, eqa, bedside, nc). Internal QC per test with a
 * Levey-Jennings chart drawn by the kit's LineChart in SD units (the lines at 1, 2 and 3 SD are bands), the plan's
 * rules in words, a failed run that holds the test's results until it is fixed and rerun, outside schemes (EQA),
 * nonconformities with actions, look-back and resumption, and bedside devices and competency. The sample plans
 * use the rules the lab documentation lists; their control targets are invented for the demo and say so.
 */
import type { Nc, NcSource, QcPlan, QcRun, RunStatus } from "./lab-data";
import { useState } from "react";
import {
  CircleCheckIcon,
  ClipboardListIcon,
  ShieldAlertIcon,
  TimerIcon,
  UserCheckIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  Input,
  LineChart,
  NUM,
  RadioGroup,
  Sparkline,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField, Views } from "./desk-frame";
import {
  DialogCols,
  Figures,
  Group,
  PeekFacts,
  PeekHead,
  PeekTable,
  Related,
  Side,
} from "./desk-parts";
import {
  analyser,
  evaluate,
  lastRun,
  LEAD_ONLY,
  log,
  NC_SOURCE_WORD,
  NOW,
  QC_WORD,
  qcStatus,
  test,
  useLab,
} from "./lab-data";
import { byLine, opts, QcTag, Recorded } from "./lab-parts";
import { QcPlanDialog, QualityToday } from "./lab-quality-today";

type QView = "today" | "iqc" | "eqa" | "nc" | "bedside";
const RUN_WORD: Record<RunStatus, string> = {
  passed: "Passed",
  warning: "Warning",
  failed: "Failed",
};
const BANDS = [
  { from: -3, to: 3, label: "±3 SD" },
  { from: -2, to: 2, label: "±2 SD" },
  { from: -1, to: 1, label: "±1 SD" },
];
const runsOf = (runs: QcRun[], plan: string) =>
  runs.filter((r) => r.plan === plan).sort((a, b) => b.day - a.day || a.at.localeCompare(b.at));
/** Day of the month for a run, counted back from Friday 11 December. */
const dom = (day: number) => {
  const d = 11 - day;
  return d > 0 ? `${d}` : `${30 + d}`;
};
const z2 = (z: number) => `${z > 0 ? "+" : z < 0 ? "−" : ""}${Math.abs(z).toFixed(1)} SD`;

function RunTag({ r }: { r: QcRun }) {
  if (r.status === "passed") return <StatusTag tone="ok">Passed</StatusTag>;
  return (
    <StatusTag tone="caution">
      {RUN_WORD[r.status]} · {r.rule}
      {r.fixed ? " · fixed" : ""}
    </StatusTag>
  );
}

function Lj({ plan, level }: { plan: QcPlan; level: number }) {
  const { s } = useLab();
  const pts = runsOf(s.runs, plan.id)
    .slice(-20)
    .map((r) => ({ at: dom(r.day), value: r.z[level] ?? null }));
  return (
    <LineChart
      label={`Levey-Jennings chart, ${test(plan.test).name} level ${level + 1}, in SD from the target`}
      unit="SD"
      points={pts}
      bands={BANDS}
      min={-4}
      max={4}
      height={150}
      readout={{ label: `Read level ${level + 1}`, gap: "No run" }}
    />
  );
}

function PlanPeek({ plan }: { plan: QcPlan }) {
  const { s, setAsk } = useLab();
  const t = test(plan.test);
  const st = qcStatus(s, plan.id);
  const runs = runsOf(s.runs, plan.id).reverse().slice(0, 5);
  const failed = lastRun(s, plan.id);
  return (
    <>
      <div className="grid gap-4 @3xl:grid-cols-2">
        {plan.levels.map((_, i) => (
          <div key={i} className="flex min-w-0 flex-col gap-1.5">
            <PeekHead>Level {i + 1}, last 20 runs</PeekHead>
            <Lj plan={plan} level={i} />
          </div>
        ))}
      </div>
      <PeekFacts
        items={[
          ["Runs", plan.when],
          ["Rejects on", plan.rejects.join(", ")],
          ["Warns on", plan.warns.join(", ")],
          ["Plan", plan.signed ? "Signed (sample)" : "Draft: waits for the lead and the CSO"],
          ...plan.levels.map((l, i): [string, string] => [
            `Level ${i + 1} target`,
            `${l.mean.toFixed(t.dp)} ± ${l.sd.toFixed(t.dp)} ${t.unit}, lot ${l.lot} (invented for the demo)`,
          ]),
        ]}
      />
      {plan.provisional ? (
        <span className="text-cap text-tk-ink-3">
          Provisional target: the maker&apos;s range stands in until the lab sets its own from 20
          runs.
        </span>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <PeekHead>Latest runs</PeekHead>
        <Related
          rows={runs.map((r) => ({
            key: r.id,
            title: (
              <span className="flex flex-wrap items-center gap-2">
                <span className={NUM}>
                  {r.day === 0 ? `Today ${r.at}` : `${dom(r.day)} Dec ${r.at}`}
                </span>
                <RunTag r={r} />
              </span>
            ),
            note: `${r.z.map((z, i) => `L${i + 1} ${z2(z)}`).join(" · ")} · ${r.by}${r.fixed ? ` · ${r.fixed.what}` : ""}`,
          }))}
          empty="No run recorded."
        />
      </div>
      <span className="flex flex-wrap gap-1.5">
        {st === "failed" && failed ? (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "qcfix", id: failed.id })}>
            Fix and rerun
          </Button>
        ) : (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "qcrun", plan: plan.id })}>
            Record a run
          </Button>
        )}
        <Button
          size="s"
          onClick={() =>
            setAsk({
              kind: "nc",
              source: "qc_reject",
              title: `${t.name} QC on ${analyser(plan.analyser).name}`,
            })
          }
        >
          Raise a nonconformity
        </Button>
      </span>
    </>
  );
}

function NcPeek({ nc }: { nc: Nc }) {
  const { mut, say, me, lead, setAsk } = useLab();
  const [what, setWhat] = useState("");
  const allDone = nc.actions.every((a) => a.done);
  const decided = (nc.lookback ?? []).every((l) => l.decision);
  const patch = (fn: (n: Nc) => void, action: string, toast: string) => {
    mut((d) => {
      fn(d.ncs.find((x) => x.id === nc.id)!);
      log(d, me, "Quality", action, `${nc.id} · ${nc.title}`);
    });
    say(toast);
  };
  return (
    <>
      <PeekFacts
        items={[
          ["From", NC_SOURCE_WORD[nc.source]],
          ["Found", `${nc.found} by ${nc.by}`],
          ["Owner", nc.owner ?? "Not given out"],
          [
            "State",
            nc.status === "open"
              ? "Open"
              : nc.status === "resumption"
                ? "Resumption authorised"
                : "Closed",
          ],
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <PeekHead>Actions</PeekHead>
        {nc.actions.length ? (
          nc.actions.map((a, i) => (
            <Checkbox
              key={i}
              label={a.what}
              note={a.who}
              checked={a.done}
              disabledReason={nc.status === "closed" ? "The nonconformity is closed" : undefined}
              onChange={() =>
                patch(
                  (n) => (n.actions[i]!.done = !a.done),
                  a.done ? "Reopened an action" : "Finished an action",
                  a.done ? "Action reopened." : "Action done.",
                )
              }
            />
          ))
        ) : (
          <span className="text-cap text-tk-ink-3">No action yet.</span>
        )}
        {nc.status !== "closed" ? (
          <form
            className="flex flex-wrap items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (what.trim().length < 3) return;
              patch(
                (n) => n.actions.push({ what: what.trim(), who: me, done: false }),
                "Added an action",
                "Action added.",
              );
              setWhat("");
            }}
          >
            <Input
              aria-label="New action"
              placeholder="Add an action"
              value={what}
              onChange={(e) => setWhat(e.target.value)}
              className="w-64 max-w-full"
            />
            <Button
              size="s"
              type="submit"
              disabledReason={what.trim().length < 3 ? "Type the action" : undefined}
            >
              Add
            </Button>
          </form>
        ) : null}
      </div>
      {nc.lookback?.length ? (
        <div className="flex flex-col gap-1.5">
          <PeekHead>Look-back: results released since the last good QC</PeekHead>
          <Related
            rows={nc.lookback.map((l) => ({
              key: l.id,
              title: <Code>{l.spec}</Code>,
              note: l.decision
                ? {
                    stands: "The result stands",
                    repeat: "Repeat the test",
                    amend: "Amend the result",
                  }[l.decision]
                : "Not decided",
            }))}
            empty="Nothing to look back on."
          />
          {!decided ? (
            <span>
              <Button size="s" onClick={() => setAsk({ kind: "lookback", id: nc.id })}>
                Decide the look-back
              </Button>
            </span>
          ) : null}
        </div>
      ) : null}
      {nc.status !== "closed" ? (
        <span className="flex flex-wrap gap-1.5">
          {!nc.owner ? (
            <Button
              size="s"
              tone="primary"
              onClick={() => patch((n) => (n.owner = me), "Took a nonconformity", "It is yours.")}
            >
              Take it
            </Button>
          ) : null}
          {nc.status === "open" ? (
            <Button
              size="s"
              disabledReason={
                !lead ? LEAD_ONLY : !decided ? "Decide the look-back first" : undefined
              }
              onClick={() =>
                patch(
                  (n) => (n.status = "resumption"),
                  "Authorised resumption",
                  "Resumption authorised. Testing may restart.",
                )
              }
            >
              Authorise resumption
            </Button>
          ) : null}
          <Button
            size="s"
            disabledReason={
              !lead
                ? LEAD_ONLY
                : !allDone
                  ? "Finish every action first"
                  : !decided
                    ? "Decide the look-back first"
                    : undefined
            }
            onClick={() =>
              patch((n) => (n.status = "closed"), "Closed a nonconformity", `${nc.id} closed.`)
            }
          >
            Close
          </Button>
        </span>
      ) : null}
    </>
  );
}

export function QualityPage() {
  const { s, mut, say, me, setAsk, view, setView, lead } = useLab();
  const [v, openId] = view("quality", "today").split("|") as [QView, string?];
  const [qcOnly, setQcOnly] = useState("");
  const set = (x: string) => setView("quality", x);
  const st = (p: QcPlan) => qcStatus(s, p.id);
  const openNc = s.ncs.filter((n) => n.status !== "closed");
  const tests = ["mg", "ca", "po4", "ldh", "ck", "ua", "retic", "pcv"];
  const plans = s.plans.filter(
    (p) => !qcOnly || st(p) === qcOnly || (qcOnly === "warning" && st(p) === "provisional_target"),
  );
  return (
    <>
      <Views
        label="Quality views"
        value={v}
        onChange={set}
        tabs={[
          { value: "today", label: "Today" },
          {
            value: "iqc",
            label: "QC plans and runs",
            count: s.plans.filter((p) => ["failed", "not_run_in_window"].includes(st(p))).length,
          },
          {
            value: "eqa",
            label: "External quality",
            count: s.eqa.filter((e) => e.state === "to_run").length,
          },
          { value: "nc", label: "Nonconformities", count: openNc.length },
          { value: "bedside", label: "Bedside", count: s.devices.filter((d) => d.due).length },
        ]}
      />
      {v === "today" ? <QualityToday onView={set} /> : null}
      {v === "iqc" ? (
        <>
          <span className="flex flex-wrap items-center justify-end gap-2">
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "qcplan" })}
            >
              New QC plan
            </Button>
          </span>
          <Figures
            cols={4}
            items={[
              {
                label: "Passed today",
                value: s.plans.filter((p) => st(p) === "passed").length,
                note: `of ${s.plans.length} plans`,
                icon: CircleCheckIcon,
                on: qcOnly === "passed",
                open: () => setQcOnly(qcOnly === "passed" ? "" : "passed"),
              },
              {
                label: "Warnings",
                value: s.plans.filter((p) => st(p) === "warning" || st(p) === "provisional_target")
                  .length,
                note: "Run on; watch the trend",
                icon: ShieldAlertIcon,
                on: qcOnly === "warning",
                open: () => setQcOnly(qcOnly === "warning" ? "" : "warning"),
              },
              {
                label: "Failed, held",
                value: s.plans.filter((p) => st(p) === "failed").length,
                note: "Results wait at the gate",
                icon: ShieldAlertIcon,
                on: qcOnly === "failed",
                open: () => setQcOnly(qcOnly === "failed" ? "" : "failed"),
              },
              {
                label: "Not run today",
                value: s.plans.filter((p) => st(p) === "not_run_in_window").length,
                note: "Due before patients",
                icon: TimerIcon,
                on: qcOnly === "not_run_in_window",
                open: () => setQcOnly(qcOnly === "not_run_in_window" ? "" : "not_run_in_window"),
              },
            ]}
          />
          <PeekTable<QcPlan>
            label="QC plans and today's state"
            cols={[
              {
                key: "t",
                head: "Test",
                cell: (p) => (
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-ui text-tk-ink font-semibold">{test(p.test).name}</span>
                    <span className="text-cap text-tk-ink-3">
                      {analyser(p.analyser).name} · {p.levels.length} levels
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <QcTag st={st(p)} />
                      {!p.signed ? <Tag>Draft plan</Tag> : null}
                    </span>
                  </span>
                ),
              },
              {
                key: "last",
                head: "Last run",
                wide: true,
                cell: (p) => {
                  const r = lastRun(s, p.id);
                  return r ? (
                    <span className="flex flex-col">
                      <span className={NUM}>
                        {r.day === 0 ? `Today ${r.at}` : `${dom(r.day)} Dec`}
                      </span>
                      <span className="text-cap text-tk-ink-3">{r.by}</span>
                    </span>
                  ) : (
                    "Not run"
                  );
                },
              },
              {
                key: "lj",
                head: "Level 1, 20 runs",
                wide: true,
                cell: (p) => (
                  <Sparkline
                    label={`${test(p.test).name} level 1 trend`}
                    points={runsOf(s.runs, p.id)
                      .slice(-20)
                      .map((r) => r.z[0] ?? 0)}
                    width={96}
                  />
                ),
              },
            ]}
            groups={[{ title: "", rows: plans }]}
            rowKey={(p) => p.id}
            open={openId ?? null}
            onOpen={(k) => set(k ? `iqc|${k}` : "iqc")}
            peek={(p) => <PlanPeek plan={p} />}
            empty="No plan in this state."
          />
          <span className="text-cap text-tk-ink-3">
            Coverage: {s.plans.length} of {tests.length} in-house tests have a QC plan. Packed cell
            volume, LDH, CK and uric acid show as &ldquo;{QC_WORD.no_plan}&rdquo; until the lead
            signs one.
          </span>
        </>
      ) : null}
      {v === "eqa" ? (
        <>
          <PeekTable
            label="External quality rounds"
            cols={[
              {
                key: "r",
                head: "Scheme and round",
                cell: (e) => (
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-ui text-tk-ink font-semibold">{e.scheme}</span>
                    <span className="text-cap text-tk-ink-3">
                      {e.round} · due {e.due}
                      {e.sent ? ` · sent by ${e.sent}` : ""}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <Tag
                        state={
                          e.state === "to_run" ? "todo" : e.state === "submitted" ? "doing" : "done"
                        }
                      >
                        {e.state === "to_run"
                          ? "To run"
                          : e.state === "submitted"
                            ? "Submitted, waiting for scores"
                            : "Scored"}
                      </Tag>
                      {e.score ? (
                        <Tag>{e.score === "acceptable" ? "Acceptable" : "Unacceptable"}</Tag>
                      ) : null}
                    </span>
                  </span>
                ),
              },
              {
                key: "tests",
                head: "Tests",
                wide: true,
                cell: (e) => e.tests.map((t) => test(t).name).join(", "),
              },
            ]}
            groups={[{ title: "", rows: s.eqa }]}
            rowKey={(e) => e.id}
            empty="No EQA round."
            peek={(e) => (
              <>
                <span className="text-cap text-tk-ink-2">
                  The provider&apos;s panel is run like a patient specimen, by the usual staff, and
                  the results are sent before the due date. Their scores come back here; an
                  unacceptable score opens a nonconformity.
                </span>
                {e.state !== "scored" ? (
                  <span>
                    <Button
                      size="s"
                      tone="primary"
                      onClick={() => setAsk({ kind: "eqa", id: e.id })}
                    >
                      {e.state === "to_run" ? "Record the results sent" : "Record the scores"}
                    </Button>
                  </span>
                ) : null}
              </>
            )}
          />
          <span className="text-cap text-tk-ink-3">
            Tests with no scheme are covered by an alternative assessment (split samples with a
            partner), recorded the same way.
          </span>
        </>
      ) : null}
      {v === "nc" ? (
        <>
          <Figures
            cols={4}
            items={[
              {
                label: "Open",
                value: s.ncs.filter((n) => n.status === "open").length,
                note: "Actions under way",
                icon: ClipboardListIcon,
                open: () => set("nc"),
              },
              {
                label: "Not given out",
                value: openNc.filter((n) => !n.owner).length,
                note: "The lead gives them out",
                icon: UserCheckIcon,
                open: () => set("nc"),
              },
              {
                label: "Resumption",
                value: s.ncs.filter((n) => n.status === "resumption").length,
                note: "Testing restarted",
                icon: TimerIcon,
                open: () => set("nc"),
              },
              {
                label: "Closed",
                value: s.ncs.filter((n) => n.status === "closed").length,
                note: "This month",
                icon: CircleCheckIcon,
                open: () => set("nc"),
              },
            ]}
          />
          <PeekTable<Nc>
            label="Nonconformities"
            cols={[
              {
                key: "t",
                head: "Nonconformity",
                cell: (n) => (
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-ui text-tk-ink font-semibold">{n.title}</span>
                    <span className="text-cap text-tk-ink-3">
                      <Code>{n.id}</Code> · {NC_SOURCE_WORD[n.source]} · {n.found}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      <Tag
                        state={
                          n.status === "closed"
                            ? "done"
                            : n.status === "resumption"
                              ? "live"
                              : "doing"
                        }
                      >
                        {n.status === "closed"
                          ? "Closed"
                          : n.status === "resumption"
                            ? "Resumption"
                            : "Open"}
                      </Tag>
                      {!n.owner && n.status !== "closed" ? <Tag>Not given out</Tag> : null}
                    </span>
                  </span>
                ),
              },
              { key: "o", head: "Owner", wide: true, cell: (n) => n.owner ?? "Not given out" },
              {
                key: "a",
                head: "Actions",
                wide: true,
                right: true,
                cell: (n) => (
                  <span className={NUM}>
                    {n.actions.filter((a) => a.done).length} of {n.actions.length}
                  </span>
                ),
              },
            ]}
            groups={[
              { title: "Open", rows: s.ncs.filter((n) => n.status !== "closed") },
              { title: "Closed", rows: s.ncs.filter((n) => n.status === "closed") },
            ]}
            rowKey={(n) => n.id}
            open={openId ?? null}
            onOpen={(k) => set(k ? `nc|${k}` : "nc")}
            peek={(n) => <NcPeek nc={n} />}
            empty="No nonconformity."
          />
        </>
      ) : null}
      {v === "bedside" ? (
        <div className="grid items-start gap-4 @4xl:grid-cols-2">
          <PeekTable
            label="Bedside devices"
            cols={[
              {
                key: "d",
                head: "Device",
                cell: (d) => (
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-ui text-tk-ink font-semibold">{d.name}</span>
                    <span className="text-cap text-tk-ink-3">
                      {d.ward} · last control check {d.lastCheck}
                    </span>
                    <span>
                      {d.blocked ? (
                        <StatusTag tone="caution">Blocked: control check due</StatusTag>
                      ) : d.due ? (
                        <Tag state="doing">Check due today</Tag>
                      ) : (
                        <StatusTag tone="ok">Checked</StatusTag>
                      )}
                    </span>
                  </span>
                ),
              },
            ]}
            groups={[{ title: "", rows: s.devices }]}
            rowKey={(d) => d.id}
            empty="No bedside device."
            peek={(d) => (
              <>
                <span className="text-cap text-tk-ink-2">
                  A blocked device takes no patient reading until its control check passes. The rule
                  (each day of use, each new strip lot) is the lead&apos;s, signed.
                </span>
                <span>
                  <Button
                    size="s"
                    tone="primary"
                    onClick={() => {
                      mut((x) => {
                        const dv = x.devices.find((y) => y.id === d.id)!;
                        dv.blocked = false;
                        dv.due = false;
                        dv.lastCheck = `today ${NOW.time}`;
                        log(
                          x,
                          me,
                          "Quality",
                          "Recorded a device control check",
                          `${d.name} · ${d.ward} · passed`,
                        );
                      });
                      say(`${d.name} checked. It can take readings.`);
                    }}
                  >
                    Record a passed control check
                  </Button>
                </span>
              </>
            )}
          />
          <div className="border-tk-line rounded-panel overflow-hidden border">
            <h3 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-3 py-2 font-medium">
              Operators and competency
            </h3>
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {s.operators.map((o) => (
                <li
                  key={o.name}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">{o.name}</span>
                    <span className="text-cap text-tk-ink-3">
                      {o.ward} · until {o.until}
                    </span>
                  </span>
                  <Tag
                    state={o.status === "valid" ? "done" : o.status === "grace" ? "doing" : "todo"}
                  >
                    {o.status === "valid"
                      ? "Valid"
                      : o.status === "grace"
                        ? "In grace"
                        : "Lapsed: may not test"}
                  </Tag>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ─── Dialogs ─────────────────────────────────────────────────────────────────────────────────────── */

function RunFields({
  plan,
  vals,
  setVals,
}: {
  plan: QcPlan;
  vals: string[];
  setVals: (v: string[]) => void;
}) {
  const t = test(plan.test);
  return (
    <div className="grid gap-3 @md:grid-cols-2">
      {plan.levels.map((l, i) => (
        <div key={i} className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">
            Level {i + 1} · lot {l.lot}
          </span>
          <Input
            aria-label={`Level ${i + 1}, in ${t.unit}`}
            inputMode="decimal"
            unit={t.unit}
            value={vals[i] ?? ""}
            onChange={(e) =>
              setVals(vals.map((x, j) => (j === i ? e.target.value.replace(/[^\d.]/g, "") : x)))
            }
            className={cx("w-40", NUM)}
          />
          <span className="text-cap text-tk-ink-3">
            Sample target {l.mean.toFixed(t.dp)} ± {l.sd.toFixed(t.dp)} {t.unit}
          </span>
        </div>
      ))}
    </div>
  );
}

function useRun(plan: QcPlan | undefined, vals: string[]) {
  const { s } = useLab();
  if (!plan) return null;
  const z = plan.levels.map((l, i) => (Number(vals[i]) - l.mean) / l.sd);
  if (vals.some((v) => !v.trim() || !Number.isFinite(Number(v)))) return null;
  const zr = z.map((x) => Math.round(x * 100) / 100);
  return { z: zr, ...evaluate(plan, s.runs, zr) };
}

function QcRunDialog({ planId, onClose }: { planId?: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [pid, setPid] = useState(planId ?? "");
  const plan = s.plans.find((p) => p.id === pid);
  const [vals, setVals] = useState<string[]>(["", ""]);
  const res = useRun(plan, vals);
  const today = plan ? s.runs.filter((r) => r.plan === plan.id && r.day === 0) : [];
  const lots = plan ? [...new Set(plan.levels.map((l) => l.lot))].join(", ") : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a QC run"
      description="Type each control as the analyser prints it. The plan's rules judge the run."
      submit={res?.status === "failed" ? "Record, reject the run and hold" : "Record the run"}
      missing={!plan ? "Choose the plan" : !res ? "Type every level" : undefined}
      onSubmit={() => {
        const p = plan!;
        mut((d) => {
          d.seq += 1;
          d.runs.push({
            id: `${p.id}-r${d.seq}`,
            plan: p.id,
            day: 0,
            at: NOW.time,
            by: me,
            z: res!.z,
            status: res!.status,
            rule: res!.rule,
          });
          if (res!.status === "failed") {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `${test(p.test).name} QC failed (${res!.rule}) on ${analyser(p.analyser).name}`,
              source: "qc_reject",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              actions: [],
            });
          }
          log(
            d,
            me,
            "Quality",
            `QC run ${RUN_WORD[res!.status].toLowerCase()}${res!.rule ? `: ${res!.rule}` : ""}`,
            `${test(p.test).name} · ${analyser(p.analyser).name}`,
          );
        });
        say(
          res!.status === "failed"
            ? `Run rejected. ${test(p.test).name} results are held and a nonconformity is open.`
            : `QC ${RUN_WORD[res!.status].toLowerCase()} for ${test(p.test).name}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the run will record"
        aside={
          plan ? (
            <>
              <Recorded
                head={
                  res
                    ? `${RUN_WORD[res.status]}${res.rule ? ` · ${res.rule}` : ""}`
                    : "Type the levels"
                }
                lines={[
                  `${test(plan.test).name} · ${analyser(plan.analyser).name}`,
                  `Control lot ${lots}`,
                  res && res.z.map((z, i) => `Level ${i + 1}: ${z2(z)}`).join(" · "),
                  res?.status === "failed" &&
                    "Results for this test are held until it is fixed and rerun",
                  res?.status === "failed" && "A nonconformity opens with a look-back",
                  res?.status === "warning" && "A warning only: patients run, watch the trend",
                  byLine(me),
                ]}
              />
              {res ? <Lj plan={{ ...plan }} level={0} /> : null}
              <Side label={`Runs today on this plan · ${today.length}`}>
                <Related
                  empty="No run today yet."
                  rows={today.map((r) => ({
                    key: r.id,
                    title: `${r.at} · ${RUN_WORD[r.status]}${r.rule ? `, ${r.rule}` : ""}`,
                    note: `${r.by}${r.fixed ? ` · fixed: ${r.fixed.what}` : ""}`,
                  }))}
                />
              </Side>
            </>
          ) : (
            <span className="text-cap text-tk-ink-3">Choose a plan to see its levels.</span>
          )
        }
      >
        <PickField
          label="Plan"
          value={pid}
          onChange={(v) => {
            setPid(v);
            setVals(["", ""]);
          }}
          placeholder="Choose the test"
          options={s.plans.map((p) => ({
            value: p.id,
            label: `${test(p.test).name} · ${analyser(p.analyser).name}`,
          }))}
        />
        {plan ? (
          <>
            <RunFields plan={plan} vals={vals} setVals={setVals} />
            <span className="text-cap text-tk-ink-3">
              Rejects on {plan.rejects.join(", ")}; warns on {plan.warns.join(", ")}. Targets are
              invented for the demo.
            </span>
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const FIXES = [
  "Recalibrated",
  "New control vial opened",
  "Maintenance done",
  "Reagent replaced",
  "Another fix",
] as const;

function QcFixDialog({ runId, onClose }: { runId: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const run = s.runs.find((r) => r.id === runId)!;
  const plan = s.plans.find((p) => p.id === run.plan)!;
  const [fix, setFix] = useState<(typeof FIXES)[number] | null>(null);
  const [note, setNote] = useState("");
  const [vals, setVals] = useState<string[]>(["", ""]);
  const res = useRun(plan, vals);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Fix and rerun · ${test(plan.test).name}`}
      description="Say what was done, then run both levels again. The hold lifts only when the rerun passes."
      submit="Record the fix and the rerun"
      missing={
        !fix
          ? "Say what was done"
          : fix === "Another fix" && note.trim().length < 4
            ? "Describe the fix"
            : !res
              ? "Type the rerun"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.runs.find((r) => r.id === runId)!.fixed = {
            what: fix === "Another fix" ? note.trim() : fix!,
            by: me,
          };
          d.seq += 1;
          d.runs.push({
            id: `${plan.id}-r${d.seq}`,
            plan: plan.id,
            day: 0,
            at: NOW.time,
            by: me,
            z: res!.z,
            status: res!.status,
            rule: res!.rule,
          });
          log(
            d,
            me,
            "Quality",
            `Fixed QC and reran: ${RUN_WORD[res!.status].toLowerCase()}`,
            `${test(plan.test).name} · ${fix}`,
          );
        });
        say(
          res!.status === "failed"
            ? "The rerun failed too. Results stay held."
            : `Rerun ${RUN_WORD[res!.status].toLowerCase()}. ${test(plan.test).name} results can be released.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the fix will record"
        aside={
          <Recorded
            head={res ? `Rerun ${RUN_WORD[res.status].toLowerCase()}` : "Rerun to come"}
            lines={[
              `Failed run ${run.at} · ${run.rule} · ${run.by}`,
              fix && `Fix: ${fix === "Another fix" ? note.trim() || "…" : fix}`,
              res && (res.status === "failed" ? "Still held" : "Hold lifted for new results"),
              "Results released before the failure go to the look-back",
              byLine(me),
            ]}
          />
        }
      >
        <Group label="What was done">
          <RadioGroup
            label="What was done"
            value={fix}
            onChange={setFix}
            options={FIXES.map((f) => ({ value: f, label: f }))}
          />
        </Group>
        {fix === "Another fix" ? (
          <TextField label="The fix" value={note} onChange={setNote} rows={2} />
        ) : null}
        <RunFields plan={plan} vals={vals} setVals={setVals} />
      </DialogCols>
    </FormDialog>
  );
}

const SENT_WORD = { portal: "Provider's portal", form: "Paper form", email: "Email" } as const;

function EqaDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const e = s.eqa.find((x) => x.id === id)!;
  const scoring = e.state === "submitted";
  const [score, setScore] = useState<"acceptable" | "unacceptable" | "">("");
  const [sent, setSent] = useState(false);
  const [how, setHow] = useState<keyof typeof SENT_WORD | "">("");
  const [ref, setRef] = useState("");
  const earlier = s.eqa.filter((x) => x.id !== id && x.scheme === e.scheme);
  const sentWord = how ? `${SENT_WORD[how]} · ${ref.trim() || "…"}` : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={scoring ? "Record the scores" : "Record the results sent"}
      description={`${e.scheme} · ${e.round}`}
      submit={scoring ? "Record the scores" : "Record as submitted"}
      missing={
        scoring
          ? !score
            ? "Choose the provider's verdict"
            : undefined
          : !sent
            ? "Confirm the results were sent"
            : !how
              ? "Say how they were sent"
              : ref.trim().length < 3
                ? "Type the provider's reference"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.eqa.find((y) => y.id === id)!;
          if (scoring) {
            x.state = "scored";
            x.score = score || undefined;
            if (score === "unacceptable") {
              d.seq += 1;
              d.ncs.unshift({
                id: `NC-00${d.seq}`,
                title: `EQA unacceptable: ${e.scheme}, ${e.round}`,
                source: "eqa_unacceptable",
                found: `today ${NOW.time}`,
                by: me,
                owner: null,
                status: "open",
                actions: [],
              });
            }
          } else {
            x.state = "submitted";
            x.sent = sentWord;
          }
          log(
            d,
            me,
            "Quality",
            scoring ? `EQA scored ${score}` : "EQA results submitted",
            `${e.scheme} · ${e.round}${scoring ? "" : ` · ${sentWord}`}`,
          );
        });
        say(
          scoring
            ? score === "unacceptable"
              ? "Scored unacceptable. A nonconformity is open."
              : "Scored acceptable."
            : "Recorded as submitted.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={scoring ? `Scored · ${score || "…"}` : "Submitted to the provider"}
              lines={[
                `Tests: ${e.tests.map((t) => test(t).name).join(", ")}`,
                scoring ? e.sent && `Sent: ${e.sent}` : `Sent: ${sentWord || "…"}`,
                !scoring && `Due ${e.due}`,
                score === "unacceptable" && "Opens a nonconformity for the lead",
                byLine(me),
              ]}
            />
            <Side label="Earlier rounds">
              <Related
                empty="No earlier round in this demo."
                rows={earlier.map((x) => ({
                  key: x.id,
                  title: x.round,
                  note: x.score
                    ? `Scored ${x.score}`
                    : x.state === "submitted"
                      ? "Submitted"
                      : "To run",
                }))}
              />
            </Side>
          </>
        }
      >
        {scoring ? (
          <ChipPick
            label="The provider's verdict"
            value={score}
            onChange={setScore}
            options={[
              { value: "acceptable", label: "Acceptable" },
              { value: "unacceptable", label: "Unacceptable" },
            ]}
          />
        ) : (
          <>
            <Checkbox
              label="The panel was run like patient specimens and the results were sent"
              checked={sent}
              onChange={(x) => setSent(x.target.checked)}
            />
            <ChipPick label="Sent by" value={how} onChange={setHow} options={opts(SENT_WORD)} />
            <TextField
              label="Provider's reference"
              value={ref}
              onChange={setRef}
              placeholder="Submission or receipt number"
            />
          </>
        )}
      </DialogCols>
    </FormDialog>
  );
}

const SOURCES: NcSource[] = [
  "by_hand",
  "qc_reject",
  "eqa_unacceptable",
  "temperature",
  "lot_rejected",
  "equipment",
  "mislabel",
  "lost_referral",
];

const FIRST_ACT = {
  hold: "Hold the affected results",
  quarantine: "Quarantine the affected stock",
  tell: "Tell the wards affected",
  maker: "Call the maker",
} as const;

function NcDialog({
  source,
  title,
  onClose,
}: {
  source?: NcSource;
  title?: string;
  onClose: () => void;
}) {
  const { s, mut, say, me, setView } = useLab();
  const [src, setSrc] = useState<NcSource>(source ?? "by_hand");
  const [what, setWhat] = useState(title ?? "");
  const [act, setAct] = useState("");
  const [take, setTake] = useState(false);
  const actQuick = (Object.keys(FIRST_ACT) as (keyof typeof FIRST_ACT)[]).find(
    (k) => FIRST_ACT[k] === act,
  );
  const id = `NC-00${s.seq + 1}`;
  const like = s.ncs.filter(
    (n) =>
      n.status !== "closed" &&
      (n.source === src ||
        (what.length > 3 && n.title.toLowerCase().includes(what.toLowerCase().slice(0, 12)))),
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Raise a nonconformity"
      description="Anything that went wrong with a specimen, a run, a machine or a referral."
      submit={take ? "Raise it and take it" : "Raise it"}
      missing={what.trim().length < 6 ? "Say what went wrong" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.ncs.unshift({
            id,
            title: what.trim(),
            source: src,
            found: `today ${NOW.time}`,
            by: me,
            owner: take ? me : null,
            status: "open",
            actions: act.trim() ? [{ what: act.trim(), who: me, done: false }] : [],
          });
          log(d, me, "Quality", "Raised a nonconformity", `${id} · ${what.trim()}`);
        });
        say(`${id} raised${take ? " and it is yours" : ". The lead gives it out"}.`);
        setView("quality", `nc|${id}`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The nonconformity it will raise"
        aside={
          <>
            <Recorded
              head={`${id} · ${what.trim() || "…"}`}
              lines={[
                NC_SOURCE_WORD[src],
                act.trim() && `First action: ${act.trim()}`,
                take ? `Owner: ${me}` : "Not given out: the lead gives it an owner",
                byLine(me),
              ]}
            />
            <Side label={`Already open like this · ${like.length}`}>
              <Related
                rows={like
                  .slice(0, 3)
                  .map((n) => ({ key: n.id, title: n.title, note: `${n.id} · ${n.found}` }))}
                empty="Nothing open like this."
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Where it came from"
          value={src}
          onChange={setSrc}
          options={SOURCES.map((k) => ({ value: k, label: NC_SOURCE_WORD[k] }))}
        />
        <TextField label="What went wrong" value={what} onChange={setWhat} rows={3} />
        <ChipPick<keyof typeof FIRST_ACT>
          label="First action"
          value={actQuick ?? ""}
          onChange={(k) => setAct(FIRST_ACT[k])}
          options={opts(FIRST_ACT)}
        />
        <TextField
          label="Or in your words"
          optional
          value={act}
          onChange={setAct}
          placeholder="What will be done first"
        />
        <Checkbox
          label="Take it myself"
          note="Otherwise the laboratory lead gives it out"
          checked={take}
          onChange={(e) => setTake(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

function LookbackDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const nc = s.ncs.find((n) => n.id === id)!;
  const [dec, setDec] = useState<Record<string, "stands" | "repeat" | "amend">>(() =>
    Object.fromEntries(
      (nc.lookback ?? []).filter((l) => l.decision).map((l) => [l.id, l.decision!]),
    ),
  );
  const left = (nc.lookback ?? []).filter((l) => !dec[l.id]).length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Look-back"
      description="Each result released since the last good QC: does it stand, need a repeat, or need amending?"
      submit="Record the decisions"
      missing={left ? `${left} still to decide` : undefined}
      onSubmit={() => {
        mut((d) => {
          const n = d.ncs.find((x) => x.id === id)!;
          for (const l of n.lookback ?? []) l.decision = dec[l.id];
          log(
            d,
            me,
            "Quality",
            "Decided a look-back",
            `${id} · ${(n.lookback ?? []).length} results`,
          );
        });
        say("Look-back decided.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Look-back · ${nc.id}`}
            lines={[
              nc.title,
              `Stands ${Object.values(dec).filter((v) => v === "stands").length} · repeat ${Object.values(dec).filter((v) => v === "repeat").length} · amend ${Object.values(dec).filter((v) => v === "amend").length} · to decide ${left}`,
              "A repeat goes back to the bench; an amendment tells the ward",
              byLine(me),
            ]}
          />
        }
      >
        {(nc.lookback ?? []).map((l) => {
          const sp = s.specs.find((x) => x.id === l.spec);
          return (
            <ChipPick
              key={l.id}
              label={sp ? `${l.spec} · ${test(sp.test).name} · ${sp.from}` : l.spec}
              value={dec[l.id] ?? ""}
              onChange={(v) => setDec((x) => ({ ...x, [l.id]: v }))}
              options={[
                { value: "stands", label: "Stands" },
                { value: "repeat", label: "Repeat" },
                { value: "amend", label: "Amend" },
              ]}
            />
          );
        })}
        <Inset>
          <span className="text-cap text-tk-ink-2">
            Sorted the way the live look-back sorts: where the flag might change first, then near a
            critical, then unchanged.
          </span>
        </Inset>
      </DialogCols>
    </FormDialog>
  );
}

export function QualityDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "qcrun") return <QcRunDialog planId={ask.plan} onClose={close} />;
  if (ask.kind === "qcplan") return <QcPlanDialog onClose={close} />;
  if (ask.kind === "qcfix") return <QcFixDialog runId={ask.id} onClose={close} />;
  if (ask.kind === "eqa") return <EqaDialog id={ask.id} onClose={close} />;
  if (ask.kind === "nc") return <NcDialog source={ask.source} title={ask.title} onClose={close} />;
  if (ask.kind === "lookback") return <LookbackDialog id={ask.id} onClose={close} />;
  return null;
}
