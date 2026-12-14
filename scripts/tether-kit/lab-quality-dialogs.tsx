/**
 * Quality's dialogs, each in the desk's shape: the form on the left, what will be recorded on the right, anything
 * already open that it may duplicate under that, choices as chips, and the primary action saying what is missing.
 * The run dialogs judge the run with the plan's Westgard rules as the values are typed (lab-westgard.ts), show the
 * point on the chart before it is recorded, and count the results a failure holds.
 */
import type {
  CompMethod,
  Eqa,
  LabState,
  NcPhase,
  NcRisk,
  NcSource,
  QcPlan,
  QcRun,
} from "./lab-data";
import type { ZBand } from "./lab-westgard";
import { useState } from "react";

import { Checkbox, cx, NUM } from "@/components/tether-kit";
import { ChipPick, LockedUnit } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { Change, DialogCols, Related, Side } from "./desk-parts";
import {
  analyser,
  COMP_WORD,
  LEAD_ONLY,
  log,
  NC_PHASE_WORD,
  NC_SOURCE_WORD,
  NOW,
  runsInOrder,
  STAFF,
  test,
  useLab,
} from "./lab-data";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";
import { heldSpecs, LjChart, RuleCheck, sampleBand, sampleZ, z2 } from "./lab-quality-parts";
import { isQmAsk, QmDialogs } from "./lab-quality-qm-dialogs";
import { QcPlanDialog } from "./lab-quality-today";
import { judge, RULE_ERROR, stats, westgard } from "./lab-westgard";

const RUN_WORD = { passed: "Passed", warning: "Warning", failed: "Rejected" } as const;
const num = (v: string) => (v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const clean = (v: string) => v.replace(/[^\d.]/g, "");
const results = (n: number) => (n ? `${n} result${n === 1 ? "" : "s"}` : "no result");
/** The next nonconformity number after the highest on the desk. */
const nextNc = (s: LabState) =>
  `NC-${String(Math.max(0, ...s.ncs.map((n) => Number(/\d+/.exec(n.id)?.[0] ?? 0))) + 1).padStart(4, "0")}`;

/* ─── Judging a run as it is typed ────────────────────────────────────────────────────────────────── */

function useJudged(plan: QcPlan | undefined, vals: string[]) {
  const { s, me } = useLab();
  if (!plan) return null;
  const xs = plan.levels.map((_, i) => num(vals[i] ?? ""));
  if (xs.some((x) => x === null)) return null;
  const z = plan.levels.map((l, i) => Math.round(((xs[i]! - l.mean) / l.sd) * 100) / 100);
  const before = runsInOrder(s.runs, plan.id)
    .filter((r) => r.status !== "failed")
    .map((r) => r.z);
  const broken = westgard(z, before);
  const v = judge(broken, plan.rejects, plan.warns);
  const run: QcRun = {
    id: "new",
    plan: plan.id,
    day: 0,
    at: NOW.time,
    by: me,
    z,
    values: xs as number[],
    lots: plan.levels.map((l) => l.lot),
    status: v.status,
    rule: v.rule,
    why: v.why,
    on: v.on,
    broken: broken.map((b) => b.rule),
  };
  return { run, broken };
}

/** The level boxes: the unit locked, the SD position said back as it is typed. */
function LevelFields({
  plan,
  vals,
  setVals,
  label = "Level",
}: {
  plan: QcPlan;
  vals: string[];
  setVals: (v: string[]) => void;
  label?: string;
}) {
  const t = test(plan.test);
  return (
    <div className="grid gap-3 @md:grid-cols-2">
      {plan.levels.map((l, i) => {
        const x = num(vals[i] ?? "");
        return (
          <div key={i} className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">
              {label} {i + 1} · lot {l.lot}
            </span>
            <LockedUnit
              label={`${label} ${i + 1}`}
              unit={t.unit}
              value={vals[i] ?? ""}
              onChange={(v) => setVals(vals.map((y, j) => (j === i ? clean(v) : y)))}
              className="w-40"
            />
            <span className={cx("text-cap", x === null ? "text-tk-ink-3" : "text-tk-ink", NUM)}>
              {x === null
                ? `Target ${l.mean.toFixed(t.dp)} ± ${l.sd.toFixed(t.dp)} (invented)`
                : `${z2((x - l.mean) / l.sd)} from the target`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Released results of a test today that a failed run puts in doubt (the look-back, ISO 15189 7.3.7.2 g 2). */
const releasedToday = (s: LabState, testId: string) =>
  s.specs.filter((x) => x.test === testId && x.stage === "released");

/* ─── Record a QC run ─────────────────────────────────────────────────────────────────────────────── */

function QcRunDialog({ planId, onClose }: { planId?: string; onClose: () => void }) {
  const { s, mut, say, me, setView } = useLab();
  const [pid, setPid] = useState(planId ?? "");
  const plan = s.plans.find((p) => p.id === pid);
  const [vals, setVals] = useState<string[]>(["", "", ""]);
  const [lotVals, setLotVals] = useState<string[]>(["", "", ""]);
  const j = useJudged(plan, vals);
  const held = plan
    ? s.specs.filter((x) => x.test === plan.test && (x.stage === "verify" || x.stage === "release"))
    : [];
  const today = plan ? s.runs.filter((r) => r.plan === plan.id && r.day === 0) : [];
  const failed = j?.run.status === "failed";
  const crossTyped = plan?.crossover ? plan.levels.map((_, i) => num(lotVals[i] ?? "")) : [];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a QC run"
      description="Type each control as the analyser prints it. The plan's rules judge the run."
      submit={failed ? "Reject the run and hold results" : "Accept the run"}
      missing={!plan ? "Choose the plan" : !j ? "Type every level" : undefined}
      onSubmit={() => {
        const p = plan!;
        const t = test(p.test);
        let ncId = "";
        mut((d) => {
          d.seq += 1;
          const id = `${p.id}-r${d.seq}`;
          d.runs.push({ ...j!.run, id, held: failed ? held.map((x) => x.id) : undefined });
          const dp = d.plans.find((x) => x.id === p.id)!;
          if (dp.crossover && crossTyped.every((x) => x !== null))
            crossTyped.forEach((x, i) => dp.crossover!.values[i]!.push(x!));
          if (failed) {
            ncId = nextNc(d);
            d.ncs.unshift({
              id: ncId,
              title: `${t.name} QC rejected (${j!.run.rule}) on ${analyser(p.analyser).name}`,
              source: "qc_reject",
              phase: "analytical",
              risk: "high",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              immediate: "Hold the affected results",
              halted: true,
              link: { kind: "run", id },
              actions: [],
              lookback: releasedToday(d, p.test).map((x, k) => ({
                id: `${ncId}-${k}`,
                spec: x.id,
              })),
            });
          }
          log(
            d,
            me,
            "Quality",
            `QC run ${RUN_WORD[j!.run.status].toLowerCase()}${j!.run.rule ? `: ${j!.run.rule}` : ""}`,
            `${t.name} · ${analyser(p.analyser).name} · ${j!.run.z.map((z, i) => `L${i + 1} ${z2(z)}`).join(", ")}`,
          );
        });
        say(
          failed
            ? `Run rejected (${j!.run.rule}). ${t.name}: ${results(held.length)} held; ${ncId} open.`
            : `QC ${RUN_WORD[j!.run.status].toLowerCase()} for ${t.name}.`,
        );
        setView("quality", `iqc|${p.id}`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          plan ? (
            <>
              <Recorded
                head={
                  j
                    ? `${RUN_WORD[j.run.status]}${j.run.rule ? ` · ${j.run.rule}` : ""}`
                    : "Type the levels"
                }
                lines={[
                  `${test(plan.test).name} · ${analyser(plan.analyser).name}`,
                  j?.run.why,
                  failed &&
                    (held.length
                      ? `${results(held.length)} held until a rerun passes: ${held.map((x) => x.id).join(", ")}`
                      : "No result waiting now; new ones are held until a rerun passes"),
                  failed &&
                    `A nonconformity opens; look-back: ${results(releasedToday(s, plan.test).length)} released today`,
                  j?.run.status === "warning" && "A warning only: patients run, watch the trend",
                  byLine(me),
                ]}
              />
              <Side label="Rule check">
                <RuleCheck plan={plan} broken={j ? j.broken : null} />
              </Side>
              <Side label="Runs today on this plan">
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
            <span className="text-cap text-tk-ink-3">Choose a plan to see its rules.</span>
          )
        }
      >
        <PickField
          label="Plan"
          value={pid}
          onChange={(v) => {
            setPid(v);
            setVals(["", "", ""]);
            setLotVals(["", "", ""]);
          }}
          placeholder="Choose the test"
          options={s.plans.map((p) => ({
            value: p.id,
            label: `${test(p.test).name} · ${analyser(p.analyser).name}`,
          }))}
        />
        {plan ? (
          <>
            <LevelFields plan={plan} vals={vals} setVals={setVals} />
            {j ? (
              <div className="flex min-w-0 flex-col gap-3">
                {plan.levels.map((_, i) => (
                  <LjChart
                    key={i}
                    plan={plan}
                    level={i}
                    runs={s.runs}
                    extra={j.run}
                    count={12}
                    height={160}
                  />
                ))}
              </div>
            ) : null}
            {plan.crossover ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-cap text-tk-ink-2 font-medium">
                  New lot {plan.crossover.lot}, run beside it (not judged, optional)
                </span>
                <div className="grid gap-3 @md:grid-cols-2">
                  {plan.levels.map((_, i) => (
                    <LockedUnit
                      key={i}
                      label={`New lot level ${i + 1}`}
                      unit={test(plan.test).unit}
                      value={lotVals[i] ?? ""}
                      onChange={(v) => setLotVals(lotVals.map((y, k) => (k === i ? clean(v) : y)))}
                      className="w-40"
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Fix and rerun ───────────────────────────────────────────────────────────────────────────────── */

const CAUSES = {
  calibration: "Calibration drift",
  reagent: "Reagent lot or deterioration",
  control: "Control vial or storage",
  analyser: "Analyser fault",
  operator: "Pipetting or handling",
  random: "Random error, nothing found",
} as const;
type Cause = keyof typeof CAUSES;
const FIXES = {
  recal: "Recalibrated",
  vial: "New control vial opened",
  reagent: "Fresh reagent loaded",
  maint: "Maintenance done",
  maker: "Maker called",
} as const;
type Fix = keyof typeof FIXES;

function QcFixDialog({ runId, onClose }: { runId: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const run = s.runs.find((r) => r.id === runId)!;
  const plan = s.plans.find((p) => p.id === run.plan)!;
  const t = test(plan.test);
  const [cause, setCause] = useState<Cause | "">("");
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [note, setNote] = useState("");
  const [vals, setVals] = useState<string[]>(["", "", ""]);
  const j = useJudged(plan, vals);
  const held = heldSpecs(s, plan.test);
  const nc = s.ncs.find(
    (n) => n.link?.kind === "run" && n.link.id === runId && n.status !== "closed",
  );
  const kind = run.rule ? RULE_ERROR[run.rule as keyof typeof RULE_ERROR] : undefined;
  const fixWord = fixes.map((f) => FIXES[f]).join(", ");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Fix and rerun · ${t.name}`}
      description={`Rejected at ${run.at} on ${run.rule}${run.why ? `: ${run.why}` : ""}.`}
      submit={
        j?.run.status === "failed" ? "Record; results stay held" : "Record the fix and the rerun"
      }
      missing={
        !cause
          ? "Choose the likely cause"
          : !fixes.length
            ? "Say what was done"
            : !j
              ? "Type the rerun"
              : undefined
      }
      onSubmit={() => {
        const ok = j!.run.status !== "failed";
        mut((d) => {
          d.runs.find((r) => r.id === runId)!.fixed = {
            what: `${fixWord}${note.trim() ? `. ${note.trim()}` : ""}`,
            cause: CAUSES[cause as Cause],
            by: me,
            at: NOW.time,
          };
          d.seq += 1;
          d.runs.push({ ...j!.run, id: `${plan.id}-r${d.seq}` });
          const n = nc ? d.ncs.find((x) => x.id === nc.id) : undefined;
          if (n)
            n.actions.push({
              what: `${fixWord}; rerun ${RUN_WORD[j!.run.status].toLowerCase()}`,
              who: me,
              done: ok,
              kind: "correction",
              due: "today",
            });
          log(
            d,
            me,
            "Quality",
            `Fixed QC and reran: ${RUN_WORD[j!.run.status].toLowerCase()}`,
            `${t.name} · ${CAUSES[cause as Cause]} · ${fixWord}`,
          );
        });
        say(
          ok
            ? `Rerun ${RUN_WORD[j!.run.status].toLowerCase()}. The ${t.name} hold is lifted (${results(held.length)} waiting).`
            : "The rerun was rejected too. Results stay held.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={
                j
                  ? `Rerun ${RUN_WORD[j.run.status].toLowerCase()}${j.run.rule ? ` · ${j.run.rule}` : ""}`
                  : "Rerun to come"
              }
              lines={[
                cause && `Cause: ${CAUSES[cause]}`,
                fixes.length > 0 && `Done: ${fixWord}`,
                j &&
                  (j.run.status === "failed"
                    ? `Still held: ${results(held.length)}`
                    : `Hold lifted: ${results(held.length)} free to release`),
                nc && `Added to ${nc.id} as a correction`,
                byLine(me),
              ]}
            />
            <Side label="Rerun rule check">
              <RuleCheck plan={plan} broken={j ? j.broken : null} />
            </Side>
          </>
        }
      >
        <Inset>
          <span className="text-cap text-tk-ink-2">
            {run.rule} usually points to{" "}
            {kind === "systematic"
              ? "systematic error: calibration, reagent or a shift"
              : "random error: a bubble, a pipette, a vial"}
            .
          </span>
        </Inset>
        <ChipPick label="Likely cause" value={cause} onChange={setCause} options={opts(CAUSES)} />
        <ChipsMulti label="What was done" value={fixes} onChange={setFixes} options={opts(FIXES)} />
        <TextField
          label="Note"
          optional
          value={note}
          onChange={setNote}
          placeholder="What you saw"
        />
        <span className="text-ui text-tk-ink font-medium">Rerun both levels</span>
        <LevelFields plan={plan} vals={vals} setVals={setVals} />
        {j ? (
          <LjChart plan={plan} level={0} runs={s.runs} extra={j.run} count={12} height={150} />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── A new control lot, and its target ───────────────────────────────────────────────────────────── */

function QcLotDialog({ planId, onClose }: { planId: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const plan = s.plans.find((p) => p.id === planId)!;
  const t = test(plan.test);
  const [lot, setLot] = useState("");
  const [use, setUse] = useState("");
  const [noChange, setNoChange] = useState(false);
  const clash = s.plans.filter((p) => p.crossover?.lot === lot.trim() && lot.trim());
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`New control lot · ${t.name}`}
      description="Run it beside the old lot until it has its own target."
      submit="Start the crossover"
      missing={
        lot.trim().length < 3
          ? "Type the new lot number"
          : use.trim().length < 4
            ? "Type its use-by date"
            : !noChange
              ? "Confirm no reagent or calibrator lot changes today"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.plans.find((p) => p.id === planId)!.crossover = {
            lot: lot.trim(),
            expires: use.trim(),
            started: `today ${NOW.time}`,
            by: me,
            values: plan.levels.map(() => []),
          };
          log(d, me, "Quality", "Started a control lot crossover", `${t.name} · ${lot.trim()}`);
        });
        say(`Crossover started. Log ${lot.trim()} beside each run.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Crossover · ${lot.trim() || "…"}`}
              lines={[
                `${t.name} · ${analyser(plan.analyser).name}`,
                `Replaces ${[...new Set(plan.levels.map((l) => l.lot))].join(", ")}`,
                "Values logged beside each run, not judged",
                "Target set from 20 values per level",
                byLine(me),
              ]}
            />
            <Side label="Other lots in crossover">
              <Related
                empty="None with this number."
                rows={clash.map((p) => ({
                  key: p.id,
                  title: test(p.test).name,
                  note: p.crossover!.started,
                }))}
              />
            </Side>
          </>
        }
      >
        <TextField
          label="New lot"
          value={lot}
          onChange={setLot}
          placeholder="As printed on the box"
        />
        <TextField label="Use by" value={use} onChange={setUse} placeholder="30 September 2027" />
        <Checkbox
          label="No reagent or calibrator lot changes today"
          note="A shift then shows which lot moved (ISO 15189 7.3.7.2)."
          checked={noChange}
          onChange={(e) => setNoChange(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

type TargetWay = "own" | "bridge";

function QcTargetDialog({ planId, onClose }: { planId: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const plan = s.plans.find((p) => p.id === planId)!;
  const cross = plan.crossover!;
  const t = test(plan.test);
  const st = cross.values.map((v) => stats(v));
  const n = Math.min(...st.map((x) => x.n));
  const tooMany = st.some((x) => x.outliers > 2);
  const [way, setWay] = useState<TargetWay | "">(n >= 20 && !tooMany ? "own" : "");
  const target = (i: number) =>
    way === "own"
      ? { mean: st[i]!.mean, sd: st[i]!.sd }
      : { mean: st[i]!.mean, sd: (plan.levels[i]!.sd / plan.levels[i]!.mean) * st[i]!.mean };
  const f = (v: number) => v.toFixed(t.dp + 1);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Set the target · ${t.name}, lot ${cross.lot}`}
      description={`${n} values per level since ${cross.started}.`}
      submit="Adopt the new lot"
      missing={
        !lead
          ? LEAD_ONLY
          : tooMany
            ? "More than two outliers: collect the values again"
            : !way
              ? "Choose how the target is set"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const p = d.plans.find((x) => x.id === planId)!;
          p.levels = p.levels.map((l, i) => ({
            lot: cross.lot,
            expires: cross.expires,
            mean: Number(target(i).mean.toFixed(t.dp + 1)),
            sd: Number(target(i).sd.toFixed(t.dp + 2)),
          }));
          p.provisional = way === "bridge";
          p.crossover = undefined;
          d.seq += 1;
          d.signs.unshift({
            id: `sg${d.seq}`,
            group: "Quality plans",
            title: `QC target · ${t.name}, lot ${cross.lot}`,
            author: me,
            second: "Second lead",
            effect: `${way === "own" ? `From ${n} values` : `Provisional: old CV × new mean, ${n} values`}`,
          });
          log(
            d,
            me,
            "Quality",
            "Set a new control lot target",
            `${t.name} · ${cross.lot} · ${way}`,
          );
        });
        say(`Lot ${cross.lot} adopted. Runs are judged against its target from now.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Lot ${cross.lot} · ${way === "own" ? "own target" : way === "bridge" ? "provisional target" : "…"}`}
              lines={[
                ...plan.levels.map((l, i) =>
                  way
                    ? `Level ${i + 1}: ${f(target(i).mean)} ± ${f(target(i).sd)} ${t.unit}`
                    : null,
                ),
                "The chart marks where the lot changes",
                "Waits for a second lead's signature in Set-up",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <div className="border-tk-line rounded-ctl overflow-hidden border">
          <table className="w-full border-collapse">
            <caption className="sr-only">Old and new lot, per level</caption>
            <thead className="bg-tk-sunk border-tk-line border-b">
              <tr className="text-cap text-tk-ink-3">
                <th scope="col" className="px-3 py-1.5 text-left font-medium">
                  Level
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  Values
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  Mean
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  SD
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  CV
                </th>
                <th scope="col" className="px-3 py-1.5 text-right font-medium">
                  Outliers
                </th>
              </tr>
            </thead>
            <tbody>
              {plan.levels.map((l, i) => (
                <tr key={i} className="border-tk-line border-b last:border-b-0">
                  <th scope="row" className="text-ui text-tk-ink px-3 py-2 text-left font-medium">
                    {i + 1}
                    <span className="text-cap text-tk-ink-3 block font-normal">
                      old {l.lot}: {l.mean.toFixed(t.dp)} ± {l.sd.toFixed(t.dp)}
                    </span>
                  </th>
                  <td className={cx("text-ui text-tk-ink px-3 py-2 text-right", NUM)}>
                    {st[i]!.n}
                  </td>
                  <td className={cx("text-ui text-tk-ink px-3 py-2 text-right", NUM)}>
                    {f(st[i]!.mean)}
                  </td>
                  <td className={cx("text-ui text-tk-ink px-3 py-2 text-right", NUM)}>
                    {f(st[i]!.sd)}
                  </td>
                  <td className={cx("text-ui text-tk-ink px-3 py-2 text-right", NUM)}>
                    {st[i]!.cv.toFixed(1)} %
                  </td>
                  <td className={cx("text-ui text-tk-ink px-3 py-2 text-right", NUM)}>
                    {st[i]!.outliers}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <span className="text-cap text-tk-ink-3">
          In {t.unit}. Outliers: beyond 3 SD of the set. Values invented for the demo.
        </span>
        <ChipPick<TargetWay>
          label="Set the target"
          value={way}
          onChange={setWay}
          options={[
            {
              value: "own",
              label: `From the ${n} values`,
              disabledReason:
                n < 20 ? `${20 - n} more values per level first (20 needed)` : undefined,
            },
            {
              value: "bridge",
              label: "Provisional: old CV × new mean",
              disabledReason: n < 10 ? "At least 10 values per level" : undefined,
            },
          ]}
          note="20 values over 20 to 30 days (WHO LQMS 7-3). The provisional way is Westgard's bridge until then."
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Periodic review of QC data ──────────────────────────────────────────────────────────────────── */

function QcReviewDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const plans = s.plans.filter((p) => ids.includes(p.id));
  const [note, setNote] = useState("");
  const [seen, setSeen] = useState(false);
  const bias = (p: QcPlan, i: number) => {
    const z = s.runs
      .filter((r) => r.plan === p.id && r.status !== "failed")
      .map((r) => r.z[i] ?? 0);
    return z.length ? z.reduce((a, b) => a + b, 0) / z.length : 0;
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Review QC data · ${plans.length} plan${plans.length === 1 ? "" : "s"}`}
      description="Charts, rejections and drift over the last 20 days."
      submit="Record the review"
      missing={!lead ? LEAD_ONLY : !seen ? "Confirm the charts were looked at" : undefined}
      onSubmit={() => {
        mut((d) => {
          for (const p of d.plans.filter((x) => ids.includes(x.id)))
            p.reviewed = { by: me, at: `today ${NOW.time}`, note: note.trim() || undefined };
          log(
            d,
            me,
            "Quality",
            "Reviewed QC data",
            `${plans.map((p) => test(p.test).name).join(", ")}`,
          );
        });
        say(`Review recorded for ${plans.length} plan${plans.length === 1 ? "" : "s"}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Reviewed · ${plans.length} plan${plans.length === 1 ? "" : "s"}`}
            lines={[
              ...plans.map((p) => test(p.test).name),
              note.trim() && `Note: ${note.trim()}`,
              byLine(me),
            ]}
          />
        }
      >
        <Related
          empty="No plan chosen."
          rows={plans.map((p) => {
            const runs = s.runs.filter((r) => r.plan === p.id);
            return {
              key: p.id,
              title: `${test(p.test).name} · ${analyser(p.analyser).name}`,
              note: `${runs.length} runs · ${runs.filter((r) => r.status === "failed").length} rejected · ${runs.filter((r) => r.status === "warning").length} warnings · mean ${p.levels.map((_, i) => `L${i + 1} ${z2(bias(p, i))}`).join(", ")}`,
            };
          })}
        />
        <TextField
          label="Note"
          optional
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="Drift, a lot to watch, an action"
        />
        <Checkbox
          label="I looked at each level's chart"
          checked={seen}
          onChange={(e) => setSeen(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── EQA: results sent, then scores ──────────────────────────────────────────────────────────────── */

const SENT_WORD = { portal: "Provider's portal", form: "Paper form", email: "Email" } as const;
type Scoring = "z" | "grade";

function EqaDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, setView } = useLab();
  const e = s.eqa.find((x) => x.id === id)!;
  const scoring = e.state === "submitted";
  const samples = e.samples ?? [];
  const [ours, setOurs] = useState<Record<string, string>>({});
  const [ran, setRan] = useState("");
  const [like, setLike] = useState(false);
  const [how, setHow] = useState<keyof typeof SENT_WORD | "">("");
  const [ref, setRef] = useState("");
  const [by, setBy] = useState<Scoring | "">(e.kind === "alt" ? "grade" : "");
  const [assigned, setAssigned] = useState<Record<string, string>>({});
  const [sdpa, setSdpa] = useState<Record<string, string>>({});
  const [grade, setGrade] = useState<Record<string, ZBand>>({});
  const [ncQ, setNcQ] = useState(false);
  const scored = samples.map((x) => {
    const y = {
      ...x,
      assigned: by === "z" ? (num(assigned[x.id] ?? "") ?? undefined) : undefined,
      sdpa: by === "z" ? (num(sdpa[x.id] ?? "") ?? undefined) : undefined,
      grade: by === "grade" ? grade[x.id] : undefined,
    };
    return { ...y, z: sampleZ(y), band: sampleBand(y) };
  });
  const allScored = scored.every((x) => x.band);
  const worst: ZBand | undefined = !allScored
    ? undefined
    : scored.some((x) => x.band === "unacceptable")
      ? "unacceptable"
      : scored.some((x) => x.band === "questionable")
        ? "questionable"
        : "acceptable";
  const opensNc = worst === "unacceptable" || (worst === "questionable" && ncQ);
  const ncNo = nextNc(s);
  const sentWord = how ? `${SENT_WORD[how]} · ${ref.trim() || "…"}` : "";
  const allOurs = samples.every((x) => num(ours[x.id] ?? "") !== null);
  const earlier = s.eqa.filter((x) => x.id !== id && x.scheme === e.scheme);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={scoring ? "Record the scores" : "Record the results sent"}
      description={`${e.scheme} · ${e.round} · due ${e.due}`}
      submit={
        scoring
          ? opensNc
            ? "Record and open a nonconformity"
            : "Record the scores"
          : "Record as sent"
      }
      missing={
        scoring
          ? !by
            ? "Choose how the scheme scores"
            : !allScored
              ? by === "z"
                ? "Type every assigned value and SD"
                : "Grade every sample"
              : undefined
          : !allOurs
            ? "Type our result for every sample"
            : !ran
              ? "Choose who ran the panel"
              : !like
                ? "Confirm it was run like patient samples"
                : !how
                  ? "Say how it was sent"
                  : ref.trim().length < 3
                    ? "Type the provider's reference"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.eqa.find((y) => y.id === id)!;
          if (scoring) {
            x.state = "scored";
            x.score = worst;
            x.samples = scored.map(({ z: _z, band: _b, ...rest }) => rest);
            if (opensNc) {
              const bad = scored.filter((y) => y.band !== "acceptable");
              d.ncs.unshift({
                id: ncNo,
                title: `EQA ${bad.map((y) => `${test(y.test).name} ${y.id}`).join(", ")} ${worst} (${e.round})`,
                source: "eqa_unacceptable",
                phase: "analytical",
                risk: worst === "unacceptable" ? "high" : "medium",
                found: `today ${NOW.time}`,
                by: me,
                owner: null,
                status: "open",
                link: { kind: "eqa", id },
                actions: [],
              });
              x.nc = ncNo;
            }
          } else {
            x.state = "submitted";
            x.sent = sentWord;
            x.ranBy = ran;
            x.samples = samples.map((y) => ({ ...y, ours: num(ours[y.id] ?? "") ?? undefined }));
          }
          log(
            d,
            me,
            "Quality",
            scoring ? `EQA scored ${worst}` : "EQA results sent",
            `${e.scheme} · ${e.round}${scoring ? "" : ` · ${sentWord}`}`,
          );
        });
        say(
          scoring
            ? opensNc
              ? `Scored ${worst}. ${ncNo} is open.`
              : `Scored ${worst}.`
            : "Recorded as sent.",
        );
        if (scoring && opensNc) setView("quality", `nc|${ncNo}`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={scoring ? `Scored · ${worst ?? "…"}` : "Sent to the scheme"}
              lines={[
                ...(scoring
                  ? scored.map(
                      (x) =>
                        `${x.id} ${test(x.test).name}: ${x.z !== undefined ? `z ${x.z.toFixed(1)}, ` : ""}${x.band ?? "…"}`,
                    )
                  : samples.map(
                      (x) =>
                        `${x.id} ${test(x.test).name}: ${ours[x.id] || "…"} ${test(x.test).unit}`,
                    )),
                !scoring && `Run by ${ran || "…"} · ${sentWord || "…"}`,
                opensNc && `Opens ${ncNo}, linked to this round`,
                byLine(me),
              ]}
            />
            <Side label="Earlier rounds of this scheme">
              <Related
                empty="No earlier round."
                rows={earlier.map((x) => ({
                  key: x.id,
                  title: x.round,
                  note: x.score
                    ? `Scored ${x.score}`
                    : x.state === "submitted"
                      ? "Waiting for scores"
                      : "To run",
                }))}
              />
            </Side>
          </>
        }
      >
        {scoring ? (
          <>
            <ChipPick<Scoring>
              label="The scheme reports"
              value={by}
              onChange={setBy}
              options={[
                { value: "z", label: "Assigned value and SD" },
                { value: "grade", label: "A grade per sample" },
              ]}
            />
            {by
              ? samples.map((x) => {
                  const t = test(x.test);
                  const sc = scored.find((y) => y.id === x.id)!;
                  return (
                    <div key={x.id} className="flex flex-col gap-1.5">
                      <span className="text-cap text-tk-ink-2 font-medium">
                        {x.id} · {t.name} · ours{" "}
                        {x.ours !== undefined ? `${x.ours.toFixed(t.dp)} ${t.unit}` : "not sent"}
                      </span>
                      {by === "z" ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <LockedUnit
                            label={`${x.id} assigned value`}
                            unit={t.unit}
                            value={assigned[x.id] ?? ""}
                            onChange={(v) => setAssigned({ ...assigned, [x.id]: clean(v) })}
                            className="w-36"
                          />
                          <LockedUnit
                            label={`${x.id} SD for assessment`}
                            unit={t.unit}
                            value={sdpa[x.id] ?? ""}
                            onChange={(v) => setSdpa({ ...sdpa, [x.id]: clean(v) })}
                            className="w-36"
                          />
                          <span className={cx("text-ui text-tk-ink", NUM)}>
                            {sc.z !== undefined
                              ? `z ${sc.z.toFixed(1)} · ${sc.band}`
                              : "z after both"}
                          </span>
                        </span>
                      ) : (
                        <ChipPick<ZBand>
                          label={`${x.id} grade`}
                          value={grade[x.id] ?? ""}
                          onChange={(v) => setGrade({ ...grade, [x.id]: v })}
                          options={[
                            { value: "acceptable", label: "Acceptable" },
                            { value: "questionable", label: "Questionable" },
                            { value: "unacceptable", label: "Unacceptable" },
                          ]}
                        />
                      )}
                    </div>
                  );
                })
              : null}
            {worst === "questionable" ? (
              <Checkbox
                label="Open a nonconformity for the questionable result"
                note="Acceptable results that show bias should also be looked into (SLIPTA 8.14)."
                checked={ncQ}
                onChange={(ev) => setNcQ(ev.target.checked)}
              />
            ) : null}
          </>
        ) : (
          <>
            {samples.map((x) => (
              <div key={x.id} className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">
                  {x.id} · {test(x.test).name}
                </span>
                <LockedUnit
                  label={`${x.id} our result`}
                  unit={test(x.test).unit}
                  value={ours[x.id] ?? ""}
                  onChange={(v) => setOurs({ ...ours, [x.id]: clean(v) })}
                  className="w-40"
                />
              </div>
            ))}
            <ChipPick
              label="Run by"
              value={ran}
              onChange={setRan}
              options={STAFF.filter((p) => p.role !== "Laboratory lead").map((p) => ({
                value: p.name,
                label: p.name,
              }))}
              note="The staff who run patient samples, not the lead alone."
            />
            <Checkbox
              label="Run like patient samples, and not discussed with other labs"
              checked={like}
              onChange={(ev) => setLike(ev.target.checked)}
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

function EqaReviewDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const e: Eqa = s.eqa.find((x) => x.id === id)!;
  const [note, setNote] = useState("");
  const [talked, setTalked] = useState(false);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Review the scores"
      description={`${e.scheme} · ${e.round}`}
      submit="Record the review"
      missing={
        note.trim().length < 4
          ? "Say what the scores show"
          : !talked
            ? "Confirm the staff saw them"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.eqa.find((x) => x.id === id)!.reviewed = {
            by: me,
            at: `today ${NOW.time}`,
            note: note.trim(),
          };
          log(d, me, "Quality", "Reviewed EQA scores", `${e.scheme} · ${e.round}`);
        });
        say("Review recorded.");
        onClose();
      }}
    >
      <TextField
        label="What the scores show"
        value={note}
        onChange={setNote}
        rows={2}
        placeholder="All within 2; calcium reads high again"
      />
      <Checkbox
        label="Discussed with the staff who ran it"
        checked={talked}
        onChange={(ev) => setTalked(ev.target.checked)}
      />
    </FormDialog>
  );
}

/* ─── Nonconformities ─────────────────────────────────────────────────────────────────────────────── */

const SOURCES: NcSource[] = [
  "by_hand",
  "qc_reject",
  "eqa_unacceptable",
  "complaint",
  "audit",
  "temperature",
  "lot_rejected",
  "equipment",
  "mislabel",
  "lost_referral",
];
const PHASE_OF: Partial<Record<NcSource, NcPhase>> = {
  qc_reject: "analytical",
  eqa_unacceptable: "analytical",
  equipment: "analytical",
  lot_rejected: "analytical",
  temperature: "pre",
  mislabel: "pre",
  lost_referral: "post",
  audit: "management",
};
const FIRST_ACT = {
  hold: "Hold the affected results",
  quarantine: "Quarantine the affected stock",
  tell: "Tell the wards affected",
  maker: "Call the maker",
} as const;
const RISK_WORD: Record<NcRisk, string> = { low: "Low", medium: "Medium", high: "High" };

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
  const [phase, setPhase] = useState<NcPhase | "">(source ? (PHASE_OF[source] ?? "") : "");
  const [what, setWhat] = useState(title ?? "");
  const [risk, setRisk] = useState<NcRisk | "">("");
  const [act, setAct] = useState<keyof typeof FIRST_ACT | "">("");
  const [halt, setHalt] = useState(false);
  const [told, setTold] = useState(false);
  const [take, setTake] = useState(false);
  const id = nextNc(s);
  const key = what.toLowerCase().slice(0, 12);
  const like = s.ncs.filter(
    (n) =>
      n.status !== "closed" &&
      (n.source === src || (what.length > 3 && n.title.toLowerCase().includes(key))),
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Raise a nonconformity"
      description="Anything that went wrong with a specimen, a run, a machine, a referral or a complaint."
      submit={take ? "Raise it and take it" : "Raise it"}
      missing={
        what.trim().length < 6
          ? "Say what went wrong"
          : !phase
            ? "Choose the phase"
            : !risk
              ? "Grade the risk to patients"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.ncs.unshift({
            id,
            title: what.trim(),
            source: src,
            phase: phase as NcPhase,
            risk: risk as NcRisk,
            found: `today ${NOW.time}`,
            by: me,
            owner: take ? me : null,
            status: "open",
            immediate: act ? FIRST_ACT[act] : undefined,
            halted: halt,
            told,
            actions: act
              ? [{ what: FIRST_ACT[act], who: me, done: false, kind: "correction" }]
              : [],
          });
          log(d, me, "Quality", "Raised a nonconformity", `${id} · ${what.trim()}`);
        });
        say(`${id} raised${take ? " and it is yours" : ". The lead gives it out"}.`);
        setView("quality", `nc|${id}`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`${id} · ${what.trim() || "…"}`}
              lines={[
                `${NC_SOURCE_WORD[src]} · ${phase ? NC_PHASE_WORD[phase] : "phase …"}`,
                risk && `Risk ${RISK_WORD[risk].toLowerCase()}`,
                act && `Immediate action: ${FIRST_ACT[act]}`,
                halt && "Testing halted, results withheld",
                told && "Requester told",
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
          onChange={(v) => {
            setSrc(v);
            if (PHASE_OF[v]) setPhase(PHASE_OF[v]!);
          }}
          options={SOURCES.map((k) => ({ value: k, label: NC_SOURCE_WORD[k] }))}
        />
        <TextField label="What went wrong" value={what} onChange={setWhat} rows={3} />
        <ChipPick<NcPhase>
          label="Phase"
          value={phase}
          onChange={setPhase}
          options={opts(NC_PHASE_WORD)}
        />
        <ChipPick<NcRisk>
          label="Risk to patients"
          value={risk}
          onChange={setRisk}
          options={opts(RISK_WORD)}
        />
        <ChipPick<keyof typeof FIRST_ACT>
          label="Immediate action"
          value={act}
          onChange={setAct}
          options={opts(FIRST_ACT)}
        />
        <span className="flex flex-col gap-2">
          <Checkbox
            label="Testing halted, results withheld"
            checked={halt}
            onChange={(e) => setHalt(e.target.checked)}
          />
          <Checkbox
            label="Requester told"
            checked={told}
            onChange={(e) => setTold(e.target.checked)}
          />
          <Checkbox
            label="Take it myself"
            note="Otherwise the laboratory lead gives it out"
            checked={take}
            onChange={(e) => setTake(e.target.checked)}
          />
        </span>
      </DialogCols>
    </FormDialog>
  );
}

const METHODS = { why: "Five whys", fish: "Cause and effect", other: "Other review" } as const;
const CATS = {
  people: "People",
  method: "Method",
  equipment: "Equipment",
  materials: "Materials",
  environment: "Environment",
  measurement: "Measurement",
} as const;

function NcCauseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const nc = s.ncs.find((n) => n.id === id)!;
  const [method, setMethod] = useState<keyof typeof METHODS | "">("");
  const [cat, setCat] = useState<keyof typeof CATS | "">("");
  const [text, setText] = useState("");
  const [ca, setCa] = useState("");
  const [who, setWho] = useState("");
  const [due, setDue] = useState("");
  const [pa, setPa] = useState("");
  const same = s.ncs.filter((n) => n.id !== id && cat && n.cause?.category === CATS[cat]);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Record the cause · ${nc.id}`}
      description={nc.title}
      submit="Record the cause and actions"
      missing={
        !method
          ? "Choose how the cause was found"
          : !cat
            ? "Choose the kind of cause"
            : text.trim().length < 8
              ? "Say the cause in a sentence"
              : ca.trim().length < 4
                ? "Add the corrective action"
                : !who
                  ? "Choose who does it"
                  : due.trim().length < 3
                    ? "Say by when"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const n = d.ncs.find((x) => x.id === id)!;
          n.cause = {
            method: METHODS[method as keyof typeof METHODS],
            category: CATS[cat as keyof typeof CATS],
            text: text.trim(),
            by: me,
          };
          n.actions.push({
            what: ca.trim(),
            who,
            done: false,
            kind: "corrective",
            due: due.trim(),
          });
          if (pa.trim())
            n.actions.push({
              what: pa.trim(),
              who,
              done: false,
              kind: "preventive",
              due: due.trim(),
            });
          log(
            d,
            me,
            "Quality",
            "Recorded a root cause",
            `${id} · ${CATS[cat as keyof typeof CATS]}`,
          );
        });
        say("Cause and actions recorded.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Cause · ${cat ? CATS[cat] : "…"}`}
              lines={[
                method && METHODS[method],
                text.trim() || "…",
                ca.trim() && `Corrective: ${ca.trim()} · ${who || "…"} · by ${due.trim() || "…"}`,
                pa.trim() && `Preventive: ${pa.trim()}`,
                byLine(me),
              ]}
            />
            <Side label={`Same kind of cause before · ${same.length}`}>
              <Related
                empty={cat ? "None recorded." : "Choose the kind of cause."}
                rows={same.map((n) => ({
                  key: n.id,
                  title: n.title,
                  note: `${n.id} · ${n.cause!.text}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick
          label="How it was found"
          value={method}
          onChange={setMethod}
          options={opts(METHODS)}
        />
        <ChipPick label="Kind of cause" value={cat} onChange={setCat} options={opts(CATS)} />
        <TextField
          label="The cause"
          value={text}
          onChange={setText}
          rows={3}
          placeholder="Why it happened, not what happened"
        />
        <TextField
          label="Corrective action"
          value={ca}
          onChange={setCa}
          placeholder="What removes the cause"
        />
        <ChipPick
          label="Who does it"
          value={who}
          onChange={setWho}
          options={STAFF.map((p) => ({ value: p.name, label: p.name }))}
        />
        <TextField label="By when" value={due} onChange={setDue} placeholder="Friday 18 December" />
        <TextField
          label="Preventive action"
          optional
          value={pa}
          onChange={setPa}
          placeholder="What stops it elsewhere"
        />
      </DialogCols>
    </FormDialog>
  );
}

const CHECKS = {
  qc: "No repeat in QC since",
  eqa: "Next EQA round acceptable",
  records: "Records reviewed",
  watch: "Seen done in practice",
  audit: "Audited the step",
} as const;

function NcVerifyDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const nc = s.ncs.find((n) => n.id === id)!;
  const [how, setHow] = useState<keyof typeof CHECKS | "">("");
  const [res, setRes] = useState<"yes" | "no" | "">("");
  const [note, setNote] = useState("");
  const [again, setAgain] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Did it work? · ${nc.id}`}
      description={nc.title}
      submit={res === "no" ? "Record and add the action" : "Record the check"}
      missing={
        !how
          ? "Choose how it was checked"
          : !res
            ? "Say whether it worked"
            : res === "no" && again.trim().length < 4
              ? "Add the next action"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const n = d.ncs.find((x) => x.id === id)!;
          n.verify = {
            how: CHECKS[how as keyof typeof CHECKS],
            effective: res === "yes",
            by: me,
            at: `today ${NOW.time}`,
            note: note.trim() || undefined,
          };
          if (res === "no")
            n.actions.push({ what: again.trim(), who: me, done: false, kind: "corrective" });
          log(
            d,
            me,
            "Quality",
            res === "yes" ? "Checked effective" : "Checked not effective",
            `${id} · ${CHECKS[how as keyof typeof CHECKS]}`,
          );
        });
        say(
          res === "yes"
            ? `${nc.id} checked effective. The lead can close it.`
            : "Not effective. The new action is added.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={res === "yes" ? "Effective" : res === "no" ? "Not effective" : "…"}
              lines={[
                how && CHECKS[how],
                note.trim(),
                res === "no" && `New action: ${again.trim() || "…"}`,
                byLine(me),
              ]}
            />
            <Side label="Actions taken">
              <Related
                empty="No action."
                rows={nc.actions.map((a, i) => ({
                  key: `${i}`,
                  title: a.what,
                  note: `${a.kind ? a.kind : "action"} · ${a.who}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick label="How it was checked" value={how} onChange={setHow} options={opts(CHECKS)} />
        <ChipPick
          label="Did it stop it happening again?"
          value={res}
          onChange={setRes}
          options={[
            { value: "yes", label: "Yes, effective" },
            { value: "no", label: "No, act again" },
          ]}
        />
        <TextField
          label="What you saw"
          optional
          value={note}
          onChange={setNote}
          placeholder="20 runs since, none rejected"
        />
        {res === "no" ? <TextField label="Next action" value={again} onChange={setAgain} /> : null}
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
  const count = (k: string) => Object.values(dec).filter((v) => v === k).length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Look-back"
      description={
        nc.title.startsWith("Recall:")
          ? "Each result released with the recalled lot: does it stand, need a repeat, or need amending?"
          : "Each result released since the last good QC: does it stand, need a repeat, or need amending?"
      }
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
              <Change key="c" label="To decide" from={(nc.lookback ?? []).length} to={left} />,
              `Stands ${count("stands")} · repeat ${count("repeat")} · amend ${count("amend")}`,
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
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Competency ──────────────────────────────────────────────────────────────────────────────────── */

function CompetencyDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const c = s.competency.find((x) => x.name === name)!;
  const [methods, setMethods] = useState<CompMethod[]>([]);
  const [out, setOut] = useState<"ok" | "retrain" | "">("");
  const [note, setNote] = useState("");
  const left = (Object.keys(COMP_WORD) as CompMethod[]).filter((k) => !c.done.includes(k));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Competency · ${c.name}`}
      description={`${c.role} · ${c.area} · due ${c.due}`}
      submit="Record the assessment"
      missing={
        !lead
          ? LEAD_ONLY
          : name === me
            ? "Someone else assesses you"
            : !methods.length
              ? "Choose the methods used"
              : !out
                ? "Choose the outcome"
                : out === "retrain" && note.trim().length < 4
                  ? "Say what to retrain"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.competency.find((y) => y.name === name)!;
          x.done = [...new Set([...x.done, ...methods])];
          x.last = `today`;
          log(
            d,
            me,
            "Quality",
            "Recorded a competency assessment",
            `${name} · ${methods.map((m) => COMP_WORD[m]).join(", ")} · ${out}`,
          );
        });
        say(`Assessment recorded for ${name}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${c.name} · ${out === "ok" ? "Competent" : out === "retrain" ? "Retrain" : "…"}`}
            lines={[
              methods.length ? methods.map((m) => COMP_WORD[m]).join(", ") : "Methods …",
              <Change
                key="n"
                label="Methods this cycle"
                from={c.done.length}
                to={new Set([...c.done, ...methods]).size}
              />,
              note.trim(),
              byLine(me),
            ]}
          />
        }
      >
        <ChipsMulti
          label="Methods used"
          value={methods}
          onChange={setMethods}
          options={opts(COMP_WORD)}
          note={
            left.length
              ? `Not yet this cycle: ${left.map((k) => COMP_WORD[k]).join(", ")}`
              : "All six done this cycle"
          }
        />
        <ChipPick
          label="Outcome"
          value={out}
          onChange={setOut}
          options={[
            { value: "ok", label: "Competent" },
            { value: "retrain", label: "Retrain first" },
          ]}
        />
        <TextField
          label="Note"
          optional={out !== "retrain"}
          value={note}
          onChange={setNote}
          rows={2}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── The dialog the desk has open ────────────────────────────────────────────────────────────────── */

export function QualityDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "qcrun") return <QcRunDialog planId={ask.plan} onClose={close} />;
  if (ask.kind === "qcplan") return <QcPlanDialog onClose={close} />;
  if (ask.kind === "qcfix") return <QcFixDialog runId={ask.id} onClose={close} />;
  if (ask.kind === "qclot") return <QcLotDialog planId={ask.plan} onClose={close} />;
  if (ask.kind === "qctarget") return <QcTargetDialog planId={ask.plan} onClose={close} />;
  if (ask.kind === "qcreview") return <QcReviewDialog ids={ask.ids} onClose={close} />;
  if (ask.kind === "eqa") return <EqaDialog id={ask.id} onClose={close} />;
  if (ask.kind === "eqareview") return <EqaReviewDialog id={ask.id} onClose={close} />;
  if (ask.kind === "nc") return <NcDialog source={ask.source} title={ask.title} onClose={close} />;
  if (ask.kind === "nccause") return <NcCauseDialog id={ask.id} onClose={close} />;
  if (ask.kind === "ncverify") return <NcVerifyDialog id={ask.id} onClose={close} />;
  if (ask.kind === "lookback") return <LookbackDialog id={ask.id} onClose={close} />;
  if (ask.kind === "competency") return <CompetencyDialog name={ask.name} onClose={close} />;
  if (isQmAsk(ask)) return <QmDialogs ask={ask} onClose={close} />;
  return null;
}
