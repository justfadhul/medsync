/**
 * Quality (live: /lab/quality). Six views, each built on the research in docs/lab/tether-desk/QUALITY-RESEARCH.md:
 * Today; internal QC (plans you can search, filter, sort and choose, a Levey-Jennings chart per level with the rule
 * that fired on its point, the hold, the fix and rerun, a new control lot run beside the old one until its target is
 * set); external quality (rounds by scheme with due dates, results sent, z-scores and an unacceptable result's
 * nonconformity); nonconformities (cause, corrective and preventive action, effectiveness, closure); quality
 * indicators computed from the desk's own data; bedside devices; and staff competency with internal audits. Control
 * targets, EQA values and staff are invented for the demo and say so. The dialogs live in lab-quality-dialogs.tsx.
 */
import type { Eqa, Nc, NcPhase, QcPlan, SectionId } from "./lab-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  CalendarClockIcon,
  CircleCheckIcon,
  ClipboardListIcon,
  FlaskConicalIcon,
  PauseCircleIcon,
  SearchCheckIcon,
  ShieldAlertIcon,
  TimerIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  Input,
  NUM,
  SearchField,
  SegBar,
  Sparkline,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import { Views } from "./desk-frame";
import { CARD, Figures, FilterChip, PeekFacts, PeekHead, Related } from "./desk-parts";
import {
  ACTION_WORD,
  analyser,
  ANALYSERS,
  COMP_WORD,
  lastRun,
  LEAD_ONLY,
  log,
  NC_PHASE_WORD,
  NC_SOURCE_WORD,
  NOW,
  qcStatus,
  runsInOrder,
  SECTION_WORD,
  test,
  TESTS,
  useLab,
} from "./lab-data";
import { QcTag } from "./lab-parts";
import { DocsView } from "./lab-quality-docs";
import { KitView } from "./lab-quality-kits";
import {
  BandTag,
  heldSpecs,
  LjChart,
  NC_STEP_WORD,
  ncNext,
  ncStep,
  NcSteps,
  QTable,
  runDay,
  runValue,
  sampleBand,
  sampleZ,
  z2,
  ZStrip,
} from "./lab-quality-parts";
import { PerfView } from "./lab-quality-perf";
import { kitState, sopUnread } from "./lab-quality-qm";
import { MgmtView } from "./lab-quality-review";
import { QualityToday } from "./lab-quality-today";
import { RULE_WORD } from "./lab-westgard";

export { QualityDialogs } from "./lab-quality-dialogs";

type QView =
  | "today"
  | "iqc"
  | "kits"
  | "perf"
  | "eqa"
  | "nc"
  | "qi"
  | "docs"
  | "mgmt"
  | "bedside"
  | "staff";

const RANK: Record<string, number> = {
  failed: 0,
  not_run_in_window: 1,
  warning: 2,
  provisional_target: 3,
  passed: 4,
  no_plan: 5,
};

const dueWord = (e: Eqa) =>
  e.dueIn === undefined
    ? e.due
    : e.dueIn === 0
      ? "due today"
      : e.dueIn > 0
        ? `in ${e.dueIn} day${e.dueIn === 1 ? "" : "s"}`
        : `${-e.dueIn} days ago`;

/* ─── Internal QC ─────────────────────────────────────────────────────────────────────────────────── */

function PlanPeek({ plan }: { plan: QcPlan }) {
  const { s, setAsk, lead } = useLab();
  const t = test(plan.test);
  const st = qcStatus(s, plan.id);
  const runs = runsInOrder(s.runs, plan.id);
  const last = lastRun(s, plan.id);
  const held = heldSpecs(s, plan.test);
  const cross = plan.crossover;
  const n = cross ? Math.min(...cross.values.map((v) => v.length)) : 0;
  return (
    <>
      {st === "failed" && last ? (
        <div className="border-tk-line bg-tk-surface rounded-ctl flex flex-col gap-1.5 border p-3">
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone="caution">Rejected · {last.rule}</StatusTag>
            <span className="text-ui text-tk-ink">
              {last.why ?? RULE_WORD[last.rule as "1-3s"]}
            </span>
          </span>
          <span className="text-cap text-tk-ink-2">
            {held.length
              ? `${held.length} result${held.length === 1 ? "" : "s"} held: ${held.map((x) => x.id).join(", ")}`
              : "No result is waiting at the gate"}
            {" · "}held until a rerun passes
          </span>
        </div>
      ) : null}
      <div className="grid min-w-0 gap-4 @3xl:grid-cols-2">
        {plan.levels.map((_, i) => (
          <div key={i} className="flex min-w-0 flex-col gap-1.5">
            <PeekHead>Level {i + 1} · last 20 runs</PeekHead>
            <LjChart plan={plan} level={i} runs={s.runs} />
          </div>
        ))}
      </div>
      <PeekFacts
        items={[
          ["Runs", plan.when],
          ["Rejects on", plan.rejects.join(", ")],
          ["Warns on", plan.warns.join(", ")],
          ["Plan", plan.signed ? "Signed (sample)" : "Draft: waits for the lead and the CSO"],
          ...plan.levels.map((l, i): [string, ReactNode] => [
            `Level ${i + 1} lot`,
            `${l.lot}${l.expires ? `, use by ${l.expires}` : ""}`,
          ]),
          [
            "Target",
            plan.provisional ? "Provisional: maker's range" : "This lab's, from its own runs",
          ],
          [
            "Last review",
            plan.reviewed ? `${plan.reviewed.at} by ${plan.reviewed.by}` : "Not reviewed yet",
          ],
        ]}
      />
      {cross ? (
        <div className="flex flex-col gap-1.5">
          <PeekHead>New control lot {cross.lot}, run beside the old one</PeekHead>
          <span className="text-cap text-tk-ink-2">
            <span className={NUM}>{n}</span> of 20 values per level · started {cross.started} by{" "}
            {cross.by} · use by {cross.expires}
          </span>
          <span
            aria-hidden
            className="bg-tk-surface border-tk-line rounded-ctl block h-1.5 max-w-sm overflow-hidden border"
          >
            <span
              className="bg-tk-ink-2 block h-full"
              style={{ width: `${Math.min(100, (n / 20) * 100)}%` }}
            />
          </span>
          <span>
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "qctarget", plan: plan.id })}
            >
              Set the new lot&rsquo;s target
            </Button>
          </span>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <PeekHead>Latest runs</PeekHead>
        {runs.length === 0 ? (
          <p className="text-cap text-tk-ink-3 m-0">No run recorded.</p>
        ) : (
          <div className="border-tk-line bg-tk-surface rounded-panel @container overflow-hidden border">
            <table className="w-full border-collapse">
              <thead className="border-tk-line border-b">
                <tr>
                  <th scope="col" className={RUN_TH}>
                    Run
                  </th>
                  {plan.levels.map((l, i) => (
                    <th key={i} scope="col" className={cx(RUN_TH, "text-right")}>
                      L{i + 1}
                      <span className="sr-only">, lot {l.lot}</span>
                    </th>
                  ))}
                  <th scope="col" className={RUN_TH}>
                    Outcome
                  </th>
                  <th scope="col" className={cx(RUN_TH, "hidden @md:table-cell")}>
                    By
                  </th>
                </tr>
              </thead>
              <tbody className="divide-tk-line divide-y">
                {runs
                  .slice(-5)
                  .reverse()
                  .map((r) => (
                    <tr key={r.id} className="align-top">
                      <th
                        scope="row"
                        className={cx("text-ui text-tk-ink px-2.5 py-1 text-left font-normal", NUM)}
                      >
                        {runDay(r)}
                        <span className="text-cap text-tk-ink-3 block @md:hidden">{r.by}</span>
                      </th>
                      {plan.levels.map((_, i) => (
                        <td
                          key={i}
                          className={cx("text-ui text-tk-ink px-2.5 py-1 text-right", NUM)}
                        >
                          {runValue(plan, r, i)}
                          <span className="text-cap text-tk-ink-3 block">z {z2(r.z[i] ?? 0)}</span>
                        </td>
                      ))}
                      <td className="text-cap px-2.5 py-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {r.status === "passed" ? (
                            <StatusTag tone="ok">Passed</StatusTag>
                          ) : (
                            <StatusTag tone="caution">
                              {r.status === "failed" ? "Rejected" : "Warning"} · {r.rule}
                            </StatusTag>
                          )}
                          {r.fixed ? <Tag state="done">Fixed</Tag> : null}
                        </span>
                        {r.fixed ? (
                          <span className="text-tk-ink-2 mt-0.5 block">
                            {r.fixed.cause ? `${r.fixed.cause}: ` : ""}
                            {r.fixed.what}
                          </span>
                        ) : null}
                      </td>
                      <td className="text-cap text-tk-ink-2 hidden px-2.5 py-1 @md:table-cell">
                        {r.by}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <span className="flex flex-wrap gap-1.5">
        {st === "failed" && last ? (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "qcfix", id: last.id })}>
            Fix and rerun
          </Button>
        ) : (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "qcrun", plan: plan.id })}>
            Record a run
          </Button>
        )}
        {!cross ? (
          <Button size="s" onClick={() => setAsk({ kind: "qclot", plan: plan.id })}>
            New control lot
          </Button>
        ) : null}
        <Button
          size="s"
          tone="ghost"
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

const RUN_TH = "text-cap text-tk-ink-3 px-2.5 py-1.5 text-left font-medium";

function IqcView({ openId, set }: { openId?: string; set: (v: string) => void }) {
  const { s, setAsk, lead, mut, say, me } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("");
  const [sec, setSec] = useState<SectionId | "">("");
  const [an, setAn] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const st = (p: QcPlan) => qcStatus(s, p.id);
  const rejected20 = (p: QcPlan) =>
    s.runs.filter((r) => r.plan === p.id && r.status === "failed").length;
  const words = (p: QcPlan) =>
    `${test(p.test).name} ${analyser(p.analyser).name} ${p.levels.map((l) => l.lot).join(" ")}`.toLowerCase();
  const rows = s.plans.filter(
    (p) =>
      (!only ||
        st(p) === only ||
        (only === "warning" && st(p) === "provisional_target") ||
        (only === "draft" && !p.signed)) &&
      (!sec || test(p.test).section === sec) &&
      (!an || p.analyser === an) &&
      (!q.trim() || words(p).includes(q.trim().toLowerCase())),
  );
  const inHouse = TESTS.filter((x) => x.section !== "ref");
  const noPlan = inHouse.filter((x) => !s.plans.some((p) => p.test === x.id));
  const fig = (k: string) => ({ on: only === k, open: () => setOnly(only === k ? "" : k) });
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Failed, held",
            value: s.plans.filter((p) => st(p) === "failed").length,
            note: "Results wait at the gate",
            icon: PauseCircleIcon,
            ...fig("failed"),
          },
          {
            label: "Not run today",
            value: s.plans.filter((p) => st(p) === "not_run_in_window").length,
            note: "Due before patients",
            icon: TimerIcon,
            ...fig("not_run_in_window"),
          },
          {
            label: "Warnings",
            value: s.plans.filter((p) => st(p) === "warning" || st(p) === "provisional_target")
              .length,
            note: "Run on; watch the trend",
            icon: ShieldAlertIcon,
            ...fig("warning"),
          },
          {
            label: "Passed today",
            value: s.plans.filter((p) => st(p) === "passed").length,
            note: `of ${s.plans.length} plans`,
            icon: CircleCheckIcon,
            ...fig("passed"),
          },
        ]}
      />
      <QTable<QcPlan>
        label="QC plans and today's state"
        rows={rows}
        rowKey={(p) => p.id}
        open={openId ?? null}
        onOpen={(k) => set(k ? `iqc|${k}` : "iqc")}
        peek={(p) => <PlanPeek plan={p} />}
        sortBy={{ key: "state", dir: 1 }}
        count={`${rows.length} of ${s.plans.length} plans`}
        empty={
          <Empty
            title="No plan matches"
            why="Clear the search or a filter to see every plan."
            action={
              <Button
                size="s"
                onClick={() => {
                  setQ("");
                  setOnly("");
                  setSec("");
                  setAn("");
                }}
              >
                Clear filters
              </Button>
            }
          />
        }
        toolbar={
          <>
            <span className="flex flex-wrap items-center gap-2">
              <SearchField
                label="Search QC plans"
                placeholder="Test, analyser or lot"
                value={q}
                onChange={setQ}
                className="w-64 max-w-full"
                results={`${rows.length} plans`}
              />
              <span className="ml-auto flex flex-wrap gap-1.5">
                <Button size="s" onClick={() => setAsk({ kind: "qcrun" })}>
                  Record a run
                </Button>
                <Button
                  size="s"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  onClick={() => setAsk({ kind: "qcplan" })}
                >
                  New QC plan
                </Button>
              </span>
            </span>
            <span role="group" aria-label="Filters" className="flex flex-wrap items-center gap-1.5">
              {(["chem", "haem"] as const).map((k) => (
                <FilterChip
                  key={k}
                  label={SECTION_WORD[k]}
                  n={s.plans.filter((p) => test(p.test).section === k).length}
                  on={sec === k}
                  onClick={() => setSec(sec === k ? "" : k)}
                />
              ))}
              <span aria-hidden className="bg-tk-line mx-1 h-4 w-px" />
              {ANALYSERS.filter((a) => s.plans.some((p) => p.analyser === a.id)).map((a) => (
                <FilterChip
                  key={a.id}
                  label={a.name}
                  on={an === a.id}
                  onClick={() => setAn(an === a.id ? "" : a.id)}
                />
              ))}
              <span aria-hidden className="bg-tk-line mx-1 h-4 w-px" />
              <FilterChip
                label="Draft plans"
                n={s.plans.filter((p) => !p.signed).length}
                on={only === "draft"}
                onClick={() => setOnly(only === "draft" ? "" : "draft")}
              />
            </span>
          </>
        }
        select={{
          chosen,
          onChange: setChosen,
          noun: ["plan", "plans"],
          bulk: (keys) => (
            <>
              <Button
                size="s"
                tone="primary"
                disabledReason={lead ? undefined : LEAD_ONLY}
                onClick={() => setAsk({ kind: "qcreview", ids: keys })}
              >
                Record the review
              </Button>
              <Button
                size="s"
                disabledReason={keys.length === 1 ? undefined : "Choose one plan to record a run"}
                onClick={() => setAsk({ kind: "qcrun", plan: keys[0] })}
              >
                Record a run
              </Button>
              <Button
                size="s"
                onClick={() => {
                  mut((d) => {
                    d.prints.unshift({
                      at: NOW.time,
                      what: `Levey-Jennings charts · ${keys.length} plans`,
                      by: me,
                    });
                    log(d, me, "Quality", "Printed Levey-Jennings charts", `${keys.length} plans`);
                  });
                  say(`Charts for ${keys.length} plans sent to print (demo: nothing prints).`);
                }}
              >
                Print charts
              </Button>
            </>
          ),
        }}
        cols={[
          {
            key: "state",
            head: "Test",
            sort: (a, b) =>
              RANK[st(a)]! - RANK[st(b)]! || test(a.test).name.localeCompare(test(b.test).name),
            cell: (p) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{test(p.test).name}</span>
                <span className="text-cap text-tk-ink-3">
                  {analyser(p.analyser).name} · {p.levels.length} levels · {test(p.test).unit}
                </span>
                <span className="flex flex-wrap gap-1">
                  <QcTag st={st(p)} />
                  {!p.signed ? <Tag>Draft plan</Tag> : null}
                  {p.crossover ? <Tag state="live">New lot running</Tag> : null}
                </span>
              </span>
            ),
          },
          {
            key: "last",
            head: "Last run",
            wide: true,
            sort: (a, b) => {
              const ra = lastRun(s, a.id);
              const rb = lastRun(s, b.id);
              return (
                (ra?.day ?? 99) - (rb?.day ?? 99) || (rb?.at ?? "").localeCompare(ra?.at ?? "")
              );
            },
            cell: (p) => {
              const r = lastRun(s, p.id);
              return r ? (
                <span className="flex flex-col">
                  <span className={cx("text-tk-ink", NUM)}>{runDay(r)}</span>
                  <span className="text-cap text-tk-ink-3">
                    {r.by}
                    {r.status !== "passed" ? ` · ${r.rule}` : ""}
                  </span>
                </span>
              ) : (
                "Not run"
              );
            },
          },
          {
            key: "levels",
            head: "Levels, last run",
            wide: true,
            cell: (p) => {
              const r = lastRun(s, p.id);
              return r ? (
                <span className="flex flex-col gap-0.5">
                  {p.levels.map((_, i) => (
                    <span key={i} className={cx("text-cap text-tk-ink-2", NUM)}>
                      L{i + 1} {runValue(p, r, i)}{" "}
                      <span className="text-tk-ink font-medium">{z2(r.z[i] ?? 0)}</span>
                    </span>
                  ))}
                </span>
              ) : (
                "No run"
              );
            },
          },
          {
            key: "trend",
            head: "Level 1, 20 runs",
            wide: true,
            cell: (p) => (
              <Sparkline
                label={`${test(p.test).name} level 1, last 20 runs in SD`}
                points={runsInOrder(s.runs, p.id)
                  .slice(-20)
                  .map((r) => r.z[0] ?? 0)}
                width={96}
              />
            ),
          },
          {
            key: "rej",
            head: "Rejected, 20 days",
            wide: true,
            right: true,
            sort: (a, b) => rejected20(b) - rejected20(a),
            cell: (p) => <span className={NUM}>{rejected20(p)}</span>,
          },
          {
            key: "rev",
            head: "Reviewed",
            wide: true,
            sort: (a, b) => Number(!!a.reviewed) - Number(!!b.reviewed),
            cell: (p) =>
              p.reviewed ? (
                <span className="flex flex-col">
                  <span className="text-tk-ink">{p.reviewed.at}</span>
                  <span className="text-cap text-tk-ink-3">{p.reviewed.by}</span>
                </span>
              ) : (
                <span className="text-tk-ink-3">Not reviewed</span>
              ),
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3">
        {s.plans.length} plans for {inHouse.length} in-house tests.
        {noPlan.length
          ? ` No plan yet: ${noPlan.map((x) => x.name).join(", ")}.`
          : " Every in-house test has a plan."}{" "}
        Targets are invented for the demo.
      </span>
    </>
  );
}

/* ─── External quality ────────────────────────────────────────────────────────────────────────────── */

function EqaPeek({ e }: { e: Eqa }) {
  const { s, setAsk, setView } = useLab();
  const samples = e.samples ?? [];
  const nc = e.nc ? s.ncs.find((n) => n.id === e.nc) : undefined;
  return (
    <>
      <PeekFacts
        items={[
          ["Kind", e.kind === "alt" ? "Alternative assessment" : "Proficiency testing"],
          ["Due", `${e.due} · ${dueWord(e)}`],
          ["Run by", e.ranBy ?? "Not yet"],
          ["Sent", e.sent ?? "Not yet"],
          ...(e.why ? ([["Why an alternative", e.why]] as [string, string][]) : []),
          [
            "Review",
            e.reviewed ? `${e.reviewed.at}, ${e.reviewed.by}: ${e.reviewed.note}` : "Not reviewed",
          ],
        ]}
      />
      <div className="border-tk-line bg-tk-surface rounded-ctl overflow-hidden border">
        <table className="w-full border-collapse">
          <caption className="sr-only">Panel samples</caption>
          <thead className="bg-tk-sunk border-tk-line border-b">
            <tr className="text-cap text-tk-ink-3 text-left">
              <th scope="col" className="px-3 py-1.5 font-medium">
                Sample
              </th>
              <th scope="col" className="px-3 py-1.5 text-right font-medium">
                Ours
              </th>
              <th scope="col" className="hidden px-3 py-1.5 text-right font-medium @2xl:table-cell">
                Assigned ± SD
              </th>
              <th scope="col" className="px-3 py-1.5 font-medium">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {samples.map((x) => {
              const t = test(x.test);
              const z = sampleZ(x);
              const band = sampleBand(x);
              return (
                <tr key={x.id} className="border-tk-line border-b last:border-b-0">
                  <td className="text-ui text-tk-ink px-3 py-2 align-top">
                    <span className="flex flex-col">
                      <Code>{x.id}</Code>
                      <span className="text-cap text-tk-ink-3">{t.name}</span>
                    </span>
                  </td>
                  <td className={cx("text-ui text-tk-ink px-3 py-2 text-right align-top", NUM)}>
                    {x.ours !== undefined ? `${x.ours.toFixed(t.dp)} ${t.unit}` : "Not run"}
                  </td>
                  <td
                    className={cx(
                      "text-ui text-tk-ink-2 hidden px-3 py-2 text-right align-top @2xl:table-cell",
                      NUM,
                    )}
                  >
                    {x.assigned !== undefined && x.sdpa
                      ? `${x.assigned.toFixed(t.dp)} ± ${x.sdpa.toFixed(t.dp + 1)}`
                      : x.grade
                        ? "Graded"
                        : "Not scored"}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {band ? (
                      <span className="flex flex-wrap items-center gap-2">
                        {z !== undefined ? (
                          <>
                            <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
                              z {z > 0 ? "+" : z < 0 ? "−" : ""}
                              {Math.abs(z).toFixed(1)}
                            </span>
                            <ZStrip z={z} label={`z ${z.toFixed(1)}; marks at ±2 and ±3`} />
                          </>
                        ) : null}
                        <BandTag band={band} />
                      </span>
                    ) : (
                      <span className="text-cap text-tk-ink-3">Waiting for the scheme</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <span className="text-cap text-tk-ink-3">
        Values invented for the demo. z = (ours − assigned) ÷ SD; up to 2 acceptable, 2 to 3
        questionable, 3 and over unacceptable.
      </span>
      <span className="flex flex-wrap gap-1.5">
        {e.state !== "scored" ? (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "eqa", id: e.id })}>
            {e.state === "to_run" ? "Record the results sent" : "Record the scores"}
          </Button>
        ) : null}
        {e.state === "scored" && !e.reviewed ? (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "eqareview", id: e.id })}>
            Review with the staff
          </Button>
        ) : null}
        {nc ? (
          <Button size="s" onClick={() => setView("quality", `nc|${nc.id}`)}>
            Open {nc.id}
          </Button>
        ) : null}
      </span>
    </>
  );
}

function EqaView({ openId, set }: { openId?: string; set: (v: string) => void }) {
  const { s } = useLab();
  const [q, setQ] = useState("");
  const [state, setState] = useState("");
  const [kind, setKind] = useState("");
  const scored = s.eqa.flatMap((e) => (e.samples ?? []).filter((x) => sampleBand(x)));
  const ok = scored.filter((x) => sampleBand(x) === "acceptable").length;
  const rows = s.eqa.filter(
    (e) =>
      (!state ||
        e.state === state ||
        (state === "due" && e.state === "to_run" && (e.dueIn ?? 99) <= 14)) &&
      (!kind || (e.kind ?? "pt") === kind) &&
      (!q.trim() ||
        `${e.scheme} ${e.round} ${e.tests.map((t) => test(t).name).join(" ")}`
          .toLowerCase()
          .includes(q.trim().toLowerCase())),
  );
  const flt = (k: string) => ({ on: state === k, open: () => setState(state === k ? "" : k) });
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Due in 14 days",
            value: s.eqa.filter((e) => e.state === "to_run" && (e.dueIn ?? 99) <= 14).length,
            note: "Run like patient samples",
            icon: CalendarClockIcon,
            ...flt("due"),
          },
          {
            label: "Waiting for scores",
            value: s.eqa.filter((e) => e.state === "submitted").length,
            note: "Sent to the scheme",
            icon: TimerIcon,
            ...flt("submitted"),
          },
          {
            label: "Samples acceptable",
            value: scored.length ? `${Math.round((ok / scored.length) * 100)} %` : "No data",
            note: `${ok} of ${scored.length} scored samples`,
            icon: CircleCheckIcon,
            ...flt("scored"),
          },
          {
            label: "Not reviewed",
            value: s.eqa.filter((e) => e.state === "scored" && !e.reviewed).length,
            note: "Discuss scores with staff",
            icon: SearchCheckIcon,
            on: false,
            open: () => setState("scored"),
          },
        ]}
      />
      <QTable<Eqa>
        label="External quality rounds"
        rows={rows}
        rowKey={(e) => e.id}
        open={openId ?? null}
        onOpen={(k) => set(k ? `eqa|${k}` : "eqa")}
        peek={(e) => <EqaPeek e={e} />}
        sortBy={{ key: "due", dir: 1 }}
        count={`${rows.length} of ${s.eqa.length} rounds`}
        empty={<Empty title="No round matches" why="Clear the search or a filter." />}
        toolbar={
          <span className="flex flex-wrap items-center gap-2">
            <SearchField
              label="Search rounds"
              placeholder="Scheme, round or test"
              value={q}
              onChange={setQ}
              className="w-64 max-w-full"
              results={`${rows.length} rounds`}
            />
            <span role="group" aria-label="Kind" className="flex flex-wrap gap-1.5">
              <FilterChip
                label="Schemes"
                on={kind === "pt"}
                onClick={() => setKind(kind === "pt" ? "" : "pt")}
              />
              <FilterChip
                label="Alternatives"
                on={kind === "alt"}
                onClick={() => setKind(kind === "alt" ? "" : "alt")}
              />
            </span>
          </span>
        }
        cols={[
          {
            key: "r",
            head: "Scheme and round",
            sort: (a, b) => a.scheme.localeCompare(b.scheme) || a.round.localeCompare(b.round),
            cell: (e) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{e.scheme}</span>
                <span className="text-cap text-tk-ink-3">
                  <Code>{e.id}</Code> · {e.round}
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
                        ? "Waiting for scores"
                        : "Scored"}
                  </Tag>
                  {e.kind === "alt" ? <Tag>Alternative</Tag> : null}
                  {e.score ? <BandTag band={e.score} /> : null}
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
          {
            key: "due",
            head: "Due",
            wide: true,
            sort: (a, b) =>
              Number(a.state === "scored") - Number(b.state === "scored") ||
              (a.dueIn ?? 0) - (b.dueIn ?? 0),
            cell: (e) => (
              <span className="flex flex-col">
                <span className="text-tk-ink">{e.due}</span>
                <span className="text-cap text-tk-ink-3">{dueWord(e)}</span>
              </span>
            ),
          },
          {
            key: "nc",
            head: "Nonconformity",
            wide: true,
            cell: (e) => (e.nc ? <Code>{e.nc}</Code> : <span className="text-tk-ink-3">None</span>),
          },
        ]}
      />
    </>
  );
}

/* ─── Nonconformities ─────────────────────────────────────────────────────────────────────────────── */

function NcPeek({ nc }: { nc: Nc }) {
  const { s, mut, say, me, lead, setAsk, setView } = useLab();
  const [what, setWhat] = useState("");
  const allDone = nc.actions.length > 0 && nc.actions.every((a) => a.done);
  const decided = (nc.lookback ?? []).every((l) => l.decision);
  const closed = nc.status === "closed";
  const patch = (fn: (n: Nc) => void, action: string, toast: string) => {
    mut((d) => {
      fn(d.ncs.find((x) => x.id === nc.id)!);
      log(d, me, "Quality", action, `${nc.id} · ${nc.title}`);
    });
    say(toast);
  };
  const linkRun = nc.link?.kind === "run" ? s.runs.find((r) => r.id === nc.link!.id) : undefined;
  const linkPlan = linkRun ? s.plans.find((p) => p.id === linkRun.plan) : undefined;
  const closeWhy = !lead
    ? LEAD_ONLY
    : !nc.cause
      ? "Record the cause first"
      : !allDone
        ? "Finish every action first"
        : !decided
          ? "Decide the look-back first"
          : !nc.verify?.effective
            ? "Check the actions worked first"
            : undefined;
  return (
    <>
      <NcSteps nc={nc} />
      <PeekFacts
        items={[
          ["From", NC_SOURCE_WORD[nc.source]],
          ["Phase", nc.phase ? NC_PHASE_WORD[nc.phase] : "Not classed"],
          ["Found", `${nc.found} by ${nc.by}`],
          ["Owner", nc.owner ?? "Not given out"],
          [
            "Risk",
            nc.risk ? { low: "Low", medium: "Medium", high: "High" }[nc.risk] : "Not graded",
          ],
          ["Immediate action", nc.immediate ?? "None recorded"],
          ["Testing", nc.halted ? "Halted, results withheld" : "Not halted"],
          ["Requester", nc.told ? "Told" : "Not told"],
        ]}
      />
      {nc.link ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-cap text-tk-ink-3">Came from</span>
          {nc.link.kind === "eqa" ? (
            <Button size="s" tone="ghost" onClick={() => setView("quality", `eqa|${nc.link!.id}`)}>
              EQA round {nc.link.id}
            </Button>
          ) : linkPlan ? (
            <Button size="s" tone="ghost" onClick={() => setView("quality", `iqc|${linkPlan.id}`)}>
              {test(linkPlan.test).name} QC run, {linkRun!.at}
            </Button>
          ) : null}
        </span>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <PeekHead>Cause</PeekHead>
        {nc.cause ? (
          <span className="flex flex-col gap-0.5">
            <span className="text-ui text-tk-ink">{nc.cause.text}</span>
            <span className="text-cap text-tk-ink-3">
              {nc.cause.method} · {nc.cause.category} · {nc.cause.by}
            </span>
          </span>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-cap text-tk-ink-3">
              Not found yet. Find it before acting on it.
            </span>
            {!closed ? (
              <Button
                size="s"
                tone="primary"
                onClick={() => setAsk({ kind: "nccause", id: nc.id })}
              >
                Record the cause
              </Button>
            ) : null}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <PeekHead>Actions</PeekHead>
        {nc.actions.length ? (
          nc.actions.map((a, i) => (
            <Checkbox
              key={i}
              label={a.what}
              note={`${a.kind ? ACTION_WORD[a.kind] : "Action"} · ${a.who}${a.due ? ` · by ${a.due}` : ""}`}
              checked={a.done}
              disabledReason={closed ? "The nonconformity is closed" : undefined}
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
        {!closed ? (
          <form
            className="flex flex-wrap items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (what.trim().length < 3) return;
              patch(
                (n) => {
                  n.actions.push({ what: what.trim(), who: me, done: false, kind: "corrective" });
                  if (n.verify && !n.verify.effective) n.verify = undefined;
                },
                "Added an action",
                "Action added.",
              );
              setWhat("");
            }}
          >
            <Input
              aria-label="New corrective action"
              placeholder="Add a corrective action"
              value={what}
              onChange={(e) => setWhat(e.target.value)}
              className="w-72 max-w-full"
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
      <div className="flex flex-col gap-1.5">
        <PeekHead>Did it work?</PeekHead>
        {nc.verify ? (
          <span className="flex flex-col gap-0.5">
            <span className="text-ui text-tk-ink">
              {nc.verify.effective ? "Effective" : "Not effective: act again"} · {nc.verify.how}
            </span>
            <span className="text-cap text-tk-ink-3">
              {nc.verify.at} · {nc.verify.by}
              {nc.verify.note ? ` · ${nc.verify.note}` : ""}
            </span>
          </span>
        ) : (
          <span className="text-cap text-tk-ink-3">
            {allDone
              ? "Actions done. Check they worked before closing."
              : "After the actions are done."}
          </span>
        )}
      </div>
      {!closed ? (
        <span className="flex flex-wrap gap-1.5">
          {!nc.owner ? (
            <Button
              size="s"
              onClick={() => patch((n) => (n.owner = me), "Took a nonconformity", "It is yours.")}
            >
              Take it
            </Button>
          ) : null}
          {nc.cause && allDone && !nc.verify?.effective ? (
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "ncverify", id: nc.id })}>
              Check it worked
            </Button>
          ) : null}
          {nc.halted && nc.status === "open" ? (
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
            tone={nc.verify?.effective ? "primary" : undefined}
            disabledReason={closeWhy}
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

function NcView({ openId, set }: { openId?: string; set: (v: string) => void }) {
  const { s, me, setAsk } = useLab();
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<NcPhase | "">("");
  const [step, setStep] = useState("");
  const [mine, setMine] = useState(false);
  const open = s.ncs.filter((n) => n.status !== "closed");
  const rows = s.ncs.filter(
    (n) =>
      (!phase || n.phase === phase) &&
      (!mine || n.owner === me) &&
      (!step ||
        (step === "open" && n.status !== "closed") ||
        (step === "cause" && n.status !== "closed" && !n.cause) ||
        (step === "verify" && ncStep(n) === "actions") ||
        (step === "closed" && n.status === "closed")) &&
      (!q.trim() ||
        `${n.id} ${n.title} ${n.owner ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const flt = (k: string) => ({ on: step === k, open: () => setStep(step === k ? "" : k) });
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Open",
            value: open.length,
            note: `${open.filter((n) => !n.owner).length} not given out`,
            icon: ClipboardListIcon,
            ...flt("open"),
          },
          {
            label: "Cause not found",
            value: open.filter((n) => !n.cause).length,
            note: "Find it before acting",
            icon: SearchCheckIcon,
            ...flt("cause"),
          },
          {
            label: "Check it worked",
            value: open.filter((n) => ncStep(n) === "actions").length,
            note: "Actions done, not checked",
            icon: FlaskConicalIcon,
            ...flt("verify"),
          },
          {
            label: "Closed",
            value: s.ncs.filter((n) => n.status === "closed").length,
            note: "Checked effective",
            icon: CircleCheckIcon,
            ...flt("closed"),
          },
        ]}
      />
      <QTable<Nc>
        label="Nonconformities"
        rows={rows}
        rowKey={(n) => n.id}
        open={openId ?? null}
        onOpen={(k) => set(k ? `nc|${k}` : "nc")}
        peek={(n) => <NcPeek nc={n} />}
        sortBy={{ key: "t", dir: 1 }}
        count={`${rows.length} of ${s.ncs.length} nonconformities`}
        empty={<Empty title="Nothing matches" why="Clear the search or a filter." />}
        toolbar={
          <>
            <span className="flex flex-wrap items-center gap-2">
              <SearchField
                label="Search nonconformities"
                placeholder="Number, words or owner"
                value={q}
                onChange={setQ}
                className="w-64 max-w-full"
                results={`${rows.length} nonconformities`}
              />
              <span className="ml-auto">
                <Button size="s" onClick={() => setAsk({ kind: "nc" })}>
                  Raise a nonconformity
                </Button>
              </span>
            </span>
            <span role="group" aria-label="Filters" className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(NC_PHASE_WORD) as NcPhase[]).map((k) => (
                <FilterChip
                  key={k}
                  label={NC_PHASE_WORD[k]}
                  n={s.ncs.filter((n) => n.phase === k).length}
                  on={phase === k}
                  onClick={() => setPhase(phase === k ? "" : k)}
                />
              ))}
              <span aria-hidden className="bg-tk-line mx-1 h-4 w-px" />
              <FilterChip label="Mine" on={mine} onClick={() => setMine(!mine)} />
            </span>
          </>
        }
        cols={[
          {
            key: "t",
            head: "Nonconformity",
            sort: (a, b) =>
              Number(a.status === "closed") - Number(b.status === "closed") ||
              b.id.localeCompare(a.id),
            cell: (n) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{n.title}</span>
                <span className="text-cap text-tk-ink-3">
                  <Code>{n.id}</Code> · {NC_SOURCE_WORD[n.source]} · {n.found}
                </span>
                <span className="flex flex-wrap gap-1">
                  <Tag
                    state={
                      n.status === "closed" ? "done" : n.status === "resumption" ? "live" : "doing"
                    }
                  >
                    {n.status === "resumption" ? "Resumption" : NC_STEP_WORD[ncStep(n)]}
                  </Tag>
                  {n.risk === "high" && n.status !== "closed" ? <Tag>High risk</Tag> : null}
                  {!n.owner && n.status !== "closed" ? <Tag>Not given out</Tag> : null}
                </span>
              </span>
            ),
          },
          {
            key: "p",
            head: "Phase",
            wide: true,
            sort: (a, b) => (a.phase ?? "z").localeCompare(b.phase ?? "z"),
            cell: (n) => (n.phase ? NC_PHASE_WORD[n.phase] : "Not classed"),
          },
          {
            key: "next",
            head: "Next",
            wide: true,
            cell: (n) => <span className="text-tk-ink">{ncNext(n)}</span>,
          },
          {
            key: "o",
            head: "Owner",
            wide: true,
            sort: (a, b) => (a.owner ?? "~").localeCompare(b.owner ?? "~"),
            cell: (n) => n.owner ?? "Not given out",
          },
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
      />
    </>
  );
}

/* ─── Quality indicators, computed from the desk ──────────────────────────────────────────────────── */

const mins = (t: string) => {
  const m = /(\d{1,2}):(\d{2})/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const v = [...xs].sort((a, b) => a - b);
  const h = Math.floor(v.length / 2);
  return v.length % 2 ? v[h]! : (v[h - 1]! + v[h]!) / 2;
};
/** Nearest-rank percentile. */
const pct = (xs: number[], p: number) => {
  if (!xs.length) return null;
  const v = [...xs].sort((a, b) => a - b);
  return v[Math.max(0, Math.ceil((p / 100) * v.length) - 1)]!;
};
const minWord = (m: number | null) =>
  m === null
    ? "No data"
    : m >= 60
      ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`
      : `${Math.round(m)} min`;

interface Qi {
  label: string;
  value: string;
  basis: string;
  go: () => void;
}
function QiCard({ title, items }: { title: string; items: Qi[] }) {
  return (
    <section aria-label={title} className={cx(CARD, "flex flex-col")}>
      <h3 className="text-ui text-tk-ink border-tk-line m-0 border-b px-4 py-2.5 font-semibold">
        {title}
      </h3>
      <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {items.map((i) => (
          <li key={i.label}>
            <button
              type="button"
              onClick={i.go}
              className="hover:bg-tk-hover ease-tk flex w-full flex-col gap-0.5 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-cap text-tk-ink-2">{i.label}</span>
                <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{i.value}</span>
              </span>
              <span className="text-cap text-tk-ink-3">{i.basis} · limit not set</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QiView({ set }: { set: (v: string) => void }) {
  const { s, go } = useLab();
  const received = s.specs.filter((x) => x.stage !== "to_receive");
  const rejected = s.specs.filter((x) => x.stage === "rejected");
  const rel = s.specs.filter((x) => x.stage === "released" && test(x.test).section !== "ref");
  const tats = rel.map((x) => x.waited);
  const inTime = rel.filter((x) => x.waited <= test(x.test).stated).length;
  const runsToday = s.runs.filter((r) => r.day === 0);
  const runs20 = s.runs;
  const scored = s.eqa.flatMap((e) => (e.samples ?? []).filter((x) => sampleBand(x)));
  const calls = s.alerts.flatMap((a) => {
    const reached = a.calls.find((c) => c.outcome === "reached");
    const from = mins(a.raised);
    const to = reached ? mins(reached.at) : null;
    return from !== null && to !== null && to >= from ? [to - from] : [];
  });
  const unreached = s.alerts.filter(
    (a) => !a.calls.some((c) => c.outcome === "reached") && !a.ack,
  ).length;
  const share = (n: number, of: number) =>
    of ? `${Math.round((n / of) * 1000) / 10} %` : "No data";
  const byPhase = (Object.keys(NC_PHASE_WORD) as NcPhase[]).map((k) => ({
    key: k,
    label: NC_PHASE_WORD[k],
    value: s.ncs.filter((n) => n.phase === k).length,
  }));
  return (
    <>
      <div className="grid items-start gap-4 @4xl:grid-cols-3">
        <QiCard
          title="Before testing"
          items={[
            {
              label: "Specimens rejected",
              value: share(rejected.length, received.length),
              basis: `${rejected.length} of ${received.length} received today`,
              go: () => go("bench", "rejected"),
            },
            {
              label: "Wrong samples caught",
              value: `${s.ncs.filter((n) => n.source === "mislabel").length}`,
              basis: "Nonconformities from a label check",
              go: () => set("nc"),
            },
          ]}
        />
        <QiCard
          title="Testing"
          items={[
            {
              label: "QC runs rejected today",
              value: share(runsToday.filter((r) => r.status === "failed").length, runsToday.length),
              basis: `${runsToday.filter((r) => r.status === "failed").length} of ${runsToday.length} runs`,
              go: () => set("iqc"),
            },
            {
              label: "QC runs rejected, 20 days",
              value: share(runs20.filter((r) => r.status === "failed").length, runs20.length),
              basis: `${runs20.filter((r) => r.status === "failed").length} of ${runs20.length} runs`,
              go: () => set("iqc"),
            },
            {
              label: "EQA samples acceptable",
              value: share(
                scored.filter((x) => sampleBand(x) === "acceptable").length,
                scored.length,
              ),
              basis: `${scored.filter((x) => sampleBand(x) === "acceptable").length} of ${scored.length} scored`,
              go: () => set("eqa"),
            },
          ]}
        />
        <QiCard
          title="After testing"
          items={[
            {
              label: "Released within the stated time",
              value: share(inTime, rel.length),
              basis: `${inTime} of ${rel.length} released today`,
              go: () => go("bench", "released"),
            },
            {
              label: "Turnaround, median",
              value: tats.length ? minWord(median(tats)) : "No data",
              basis: `From receipt to release · ${tats.length} today`,
              go: () => go("reports"),
            },
            {
              label: "Turnaround, 90th percentile",
              value: tats.length ? minWord(pct(tats, 90)) : "No data",
              basis: "Nine in ten released within this",
              go: () => go("reports"),
            },
            {
              label: "Critical result to the call",
              value: minWord(median(calls)),
              basis: `Median of ${calls.length} reached · ${unreached} not reached yet`,
              go: () => go("criticals"),
            },
          ]}
        />
      </div>
      <section
        aria-label="Nonconformities by phase"
        className={cx(CARD, "flex flex-col gap-3 p-4")}
      >
        <PeekHead>Nonconformities by phase, all recorded</PeekHead>
        <SegBar label="Nonconformities by phase" segments={byPhase} />
      </section>
      <span className="text-cap text-tk-ink-3">
        Computed from today&rsquo;s desk data. Limits are the lab&rsquo;s to set and sign.
      </span>
    </>
  );
}

/* ─── Bedside, and staff and audits ───────────────────────────────────────────────────────────────── */

function BedsideView() {
  const { s, mut, say, me } = useLab();
  return (
    <div className="grid items-start gap-4 @4xl:grid-cols-2">
      <section aria-label="Bedside devices" className={CARD}>
        <h3 className="text-ui text-tk-ink border-tk-line m-0 border-b px-4 py-2.5 font-semibold">
          Bedside devices
        </h3>
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {s.devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-ui text-tk-ink font-medium">{d.name}</span>
                <span className="text-cap text-tk-ink-3">
                  {d.ward} · last control check {d.lastCheck}
                </span>
              </span>
              {d.blocked ? (
                <StatusTag tone="caution">Blocked: control check due</StatusTag>
              ) : d.due ? (
                <Tag state="doing">Check due today</Tag>
              ) : (
                <StatusTag tone="ok">Checked</StatusTag>
              )}
              {d.due || d.blocked ? (
                <Button
                  size="s"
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
                  Record a passed check
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Bedside operators" className={CARD}>
        <h3 className="text-ui text-tk-ink border-tk-line m-0 border-b px-4 py-2.5 font-semibold">
          Operators and competency
        </h3>
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {s.operators.map((o) => (
            <li key={o.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-ui text-tk-ink font-medium">{o.name}</span>
                <span className="text-cap text-tk-ink-3">
                  {o.ward} · until {o.until}
                </span>
              </span>
              <Tag state={o.status === "valid" ? "done" : o.status === "grace" ? "doing" : "todo"}>
                {o.status === "valid"
                  ? "Valid"
                  : o.status === "grace"
                    ? "In grace"
                    : "Lapsed: may not test"}
              </Tag>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function StaffView() {
  const { s, setAsk } = useLab();
  const all = Object.keys(COMP_WORD).length;
  return (
    <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-label="Staff competency" className={CARD}>
        <h3 className="text-ui text-tk-ink border-tk-line m-0 border-b px-4 py-2.5 font-semibold">
          Staff competency, this cycle
        </h3>
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {s.competency.map((c) => (
            <li key={c.name} className="flex flex-col gap-1.5 px-4 py-3">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="flex min-w-0 flex-[1_1_14rem] flex-col">
                  <span className="text-ui text-tk-ink font-medium">{c.name}</span>
                  <span className="text-cap text-tk-ink-3">
                    {c.role} · {c.area} · due {c.due}
                  </span>
                </span>
                {c.overdue && c.done.length < all ? <Tag state="todo">Overdue</Tag> : null}
                <Tag state={c.done.length === all ? "done" : c.done.length ? "doing" : "todo"}>
                  {c.done.length === all ? "Complete" : `${c.done.length} of ${all} methods`}
                </Tag>
                <Button size="s" onClick={() => setAsk({ kind: "competency", name: c.name })}>
                  Record an assessment
                </Button>
              </span>
              <span className="flex flex-wrap gap-x-3 gap-y-0.5">
                {(Object.keys(COMP_WORD) as (keyof typeof COMP_WORD)[]).map((k) => (
                  <span
                    key={k}
                    className={cx("text-cap", c.done.includes(k) ? "text-tk-ink" : "text-tk-ink-4")}
                  >
                    {c.done.includes(k) ? "✓ " : "○ "}
                    {COMP_WORD[k]}
                    <span className="sr-only">{c.done.includes(k) ? ", done" : ", not done"}</span>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Internal audits" className={CARD}>
        <h3 className="text-ui text-tk-ink border-tk-line m-0 border-b px-4 py-2.5 font-semibold">
          Internal audits, by SLIPTA section
        </h3>
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {s.audits.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <span className="flex min-w-0 flex-[1_1_14rem] flex-col">
                <span className="text-ui text-tk-ink font-medium">{a.section}</span>
                <span className="text-cap text-tk-ink-3">
                  {a.points} points ·{" "}
                  {a.last.startsWith("Not") ? "not audited yet" : `last ${a.last}`} · next {a.next}{" "}
                  · {a.findings} finding
                  {a.findings === 1 ? "" : "s"}
                </span>
              </span>
              <Button
                size="s"
                tone="ghost"
                onClick={() =>
                  setAsk({
                    kind: "nc",
                    source: "audit",
                    title: `Audit finding, section ${a.section}`,
                  })
                }
              >
                Raise a finding
              </Button>
            </li>
          ))}
        </ul>
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
          Points from the SLIPTA checklist v2:2015. Dates invented.
        </p>
      </section>
    </div>
  );
}

export function QualityPage() {
  const { s, view, setView } = useLab();
  const [v, openId] = view("quality", "today").split("|") as [QView, string?];
  const set = (x: string) => setView("quality", x);
  const st = (p: QcPlan) => qcStatus(s, p.id);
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
            label: "Internal QC",
            count: s.plans.filter((p) => ["failed", "not_run_in_window"].includes(st(p))).length,
          },
          {
            value: "kits",
            label: "Kits and lots",
            count: s.qm.kitLots.filter((k) => !k.retired && kitState(s, k.id) !== "passed").length,
          },
          { value: "perf", label: "Performance" },
          {
            value: "eqa",
            label: "External quality",
            count: s.eqa.filter((e) => e.state === "to_run").length,
          },
          {
            value: "nc",
            label: "Nonconformities",
            count: s.ncs.filter((n) => n.status !== "closed").length,
          },
          { value: "qi", label: "Indicators" },
          {
            value: "docs",
            label: "Documents",
            count: s.qm.sops.filter((d) => sopUnread(d).length).length,
          },
          { value: "mgmt", label: "Management" },
          { value: "bedside", label: "Bedside", count: s.devices.filter((d) => d.due).length },
          {
            value: "staff",
            label: "Staff and audits",
            count: s.competency.filter((c) => c.done.length < Object.keys(COMP_WORD).length).length,
          },
        ]}
      />
      {v === "today" ? <QualityToday onView={set} /> : null}
      {v === "iqc" ? <IqcView openId={openId} set={set} /> : null}
      {v === "kits" ? <KitView openId={openId} set={set} /> : null}
      {v === "perf" ? <PerfView openId={openId} set={set} /> : null}
      {v === "eqa" ? <EqaView openId={openId} set={set} /> : null}
      {v === "nc" ? <NcView openId={openId} set={set} /> : null}
      {v === "qi" ? <QiView set={set} /> : null}
      {v === "docs" ? <DocsView openId={openId} set={set} /> : null}
      {v === "mgmt" ? <MgmtView /> : null}
      {v === "bedside" ? <BedsideView /> : null}
      {v === "staff" ? <StaffView /> : null}
    </>
  );
}
