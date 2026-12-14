/**
 * The Tether Labs Manual, part four: quality control taught properly. Internal QC and its statistics, the
 * Levey-Jennings chart point by point, and every Westgard rule with a drawn example from the desk's own engine.
 */
import type { Chapter } from "./lab-manual-parts";
import type { RuleId } from "./lab-westgard";

import { cx, NUM } from "@/components/tether-kit";
import { useLab } from "./lab-data";
import { LjOf, PageFig, RuleFig } from "./lab-manual-figs";
import { Arrow, DataRows, Label, LabFigure, Node, Svg } from "./lab-manual-parts";
import { RULE_ERROR, RULE_WORD, RULES, stats } from "./lab-westgard";

const PART = "Part IV · Quality";

const f2 = (v: number) => v.toFixed(2);
const f3 = (v: number) => v.toFixed(3);

function Anatomy() {
  const mean = 0.82;
  const sd = 0.03;
  const W = 720;
  const H = 300;
  const y = (k: number) => 150 - k * 40;
  const pts = [0.3, -0.7, 1.2, 0.4, -1.4, 0.1, 2.33, -0.2];
  return (
    <Svg
      w={W}
      h={H}
      label="Anatomy of a Levey-Jennings chart for magnesium level 1, target 0.82 mmol/L and SD 0.03, both invented. Lines at the mean and at plus and minus 1, 2 and 3 SD, with the values they stand for. Eight runs are plotted left to right; the seventh, 0.89, sits beyond +2 SD. A bell curve on its side shows that about 68 percent of runs fall within 1 SD, 95 percent within 2 SD and 99.7 percent within 3 SD when nothing is wrong."
    >
      {(m) => (
        <>
          {[3, 2, 1, 0, -1, -2, -3].map((k) => (
            <g key={k}>
              <line
                x1={110}
                x2={560}
                y1={y(k)}
                y2={y(k)}
                stroke="currentColor"
                strokeWidth={k === 0 ? 1.25 : 0.75}
                strokeDasharray={
                  k === 0
                    ? undefined
                    : Math.abs(k) === 3
                      ? undefined
                      : Math.abs(k) === 2
                        ? "5 3"
                        : "1 3"
                }
                className={k === 0 ? "text-tk-ink" : "text-tk-ink-3"}
              />
              <Label x={100} y={y(k) + 4} anchor="end" quiet={k !== 0}>
                {k === 0 ? "Mean" : `${k > 0 ? "+" : "−"}${Math.abs(k)} SD`}
              </Label>
              <Label x={568} y={y(k) + 4} anchor="start" quiet>
                {f2(mean + k * sd)}
              </Label>
            </g>
          ))}
          <polyline
            points={pts.map((z, i) => `${140 + i * 56},${y(z)}`).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            className="text-tk-ink-2"
          />
          {pts.map((z, i) => (
            <circle
              key={i}
              cx={140 + i * 56}
              cy={y(z)}
              r={4}
              className="fill-tk-surface stroke-tk-ink"
              strokeWidth={1.5}
            />
          ))}
          <Arrow
            d={`M${140 + 6 * 56 + 30} ${y(2.33) - 30} L${140 + 6 * 56 + 6} ${y(2.33) - 4}`}
            marker={m}
          />
          <Label x={140 + 6 * 56 + 36} y={y(2.33) - 34} anchor="start">
            0.89: z = +2.33
          </Label>
          <path
            d={`M620 ${y(3)} C 620 ${y(1.5)} 700 ${y(0.6)} 700 ${y(0)} C 700 ${y(-0.6)} 620 ${y(-1.5)} 620 ${y(-3)}`}
            fill="none"
            stroke="currentColor"
            className="text-tk-ink-3"
          />
          <Label x={700} y={y(0.5) + 2} anchor="end" quiet>
            68 %
          </Label>
          <Label x={680} y={y(1.6)} anchor="end" quiet>
            95 %
          </Label>
          <Label x={660} y={y(2.6)} anchor="end" quiet>
            99.7 %
          </Label>
          <Label x={335} y={290} quiet>
            Runs, oldest left · one point per run per level
          </Label>
        </>
      )}
    </Svg>
  );
}

function Tree() {
  const rules: [RuleId, string][] = [
    ["1-3s", "Reject"],
    ["2-2s", "Reject"],
    ["R-4s", "Reject"],
    ["4-1s", "Reject"],
    ["10-x", "Reject"],
  ];
  return (
    <Svg
      w={760}
      h={330}
      label="The multirule decision as the desk applies it with the strict plan. Every rule is checked on every run. If any rejecting rule (1-3s, 2-2s, R-4s, 4-1s, 10-x) is broken, the run is rejected and results are held. Otherwise, if 1-2s is broken, the run is accepted with a warning. Otherwise it is accepted."
    >
      {(m) => (
        <>
          <Node x={10} y={140} w={130} h={50} title="New run" sub="Both levels in" strong />
          {rules.map(([r, w], i) => (
            <g key={r}>
              <Node
                x={200}
                y={10 + i * 62}
                w={170}
                h={44}
                title={`${r} broken?`}
                sub={RULE_WORD[r]}
              />
              <Arrow
                d={`M370 ${32 + i * 62} L478 ${32 + i * 62}`}
                marker={m}
                label="yes"
                lx={420}
                ly={26 + i * 62}
              />
              <Node
                x={480}
                y={14 + i * 62}
                w={120}
                h={36}
                title={w}
                sub={RULE_ERROR[r] === "random" ? "random error" : "systematic error"}
              />
            </g>
          ))}
          <Arrow d="M140 165 L198 32" marker={m} />
          {rules.slice(0, 4).map((_, i) => (
            <Arrow
              key={i}
              d={`M285 ${54 + i * 62} L285 ${70 + i * 62}`}
              marker={m}
              label="no"
              lx={300}
              ly={66 + i * 62}
            />
          ))}
          <Node x={200} y={318 - 10} w={170} h={20} title="" />
          <Arrow d="M285 302 L285 312" marker={m} />
          <Label x={285} y={326}>
            1-2s broken? yes: accept with a warning · no: accept
          </Label>
          <Node
            x={620}
            y={120}
            w={130}
            h={60}
            title="Rejected"
            sub={["Results held", "Fix and rerun"]}
            strong
          />
          <Arrow d="M600 70 C 640 70 660 90 680 118" marker={m} dash />
        </>
      )}
    </Svg>
  );
}

function StatsFig() {
  const { s } = useLab();
  const plan = s.plans.find((p) => p.id === "qp-po4");
  const xs = plan?.crossover?.values[0] ?? [];
  const st = stats(xs);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <span className="text-cap text-tk-ink-3">
        Phosphate level 1, new control lot {plan?.crossover?.lot}: {st.n} values run beside the old
        lot (invented)
      </span>
      <div className={cx("text-ui text-tk-ink flex flex-wrap gap-x-3 gap-y-1", NUM)}>
        {xs.map((x, i) => (
          <span key={i}>{f2(x)}</span>
        ))}
      </div>
      <DataRows
        label="Statistics"
        head={["Statistic", "Formula", "Value"]}
        rows={[
          ["n", "How many values", String(st.n)],
          ["Mean", "Sum of the values ÷ n", `${f3(st.mean)} mmol/L`],
          ["SD", "√( Σ (value − mean)² ÷ (n − 1) )", `${f3(st.sd)} mmol/L`],
          ["CV", "SD ÷ mean × 100", `${st.cv.toFixed(1)} %`],
          ["Values beyond 3 SD of the set", "Outliers (WHO LQMS 7-3)", String(st.outliers)],
        ]}
      />
    </div>
  );
}

function RulesTable() {
  const what: Record<RuleId, string> = {
    "1-2s":
      "Look. Check the other level, the chart and the last runs. The desk accepts the run with a warning in both plans.",
    "1-3s":
      "Reject. Most often a one-off: a bubble, a clot, a wrong vial, a pipetting slip. But a very large shift starts this way too.",
    "2-2s":
      "Reject. Something has moved: calibration, a reagent lot, a control that has deteriorated.",
    "R-4s":
      "Reject. The run is imprecise: the two levels went opposite ways. Look for a random fault in this run.",
    "4-1s":
      "Reject in the strict plan. A small shift has built up over four runs. Look at calibration and reagent.",
    "10-x":
      "Reject in the strict plan. A small, steady bias: the mean has moved. Look at calibration, reagent and control lots.",
  };
  return (
    <DataRows
      label="The Westgard rules"
      head={["Rule", "Breaks when", "Usually points to", "What to do"]}
      rows={RULES.map((r) => [r, RULE_WORD[r], `${RULE_ERROR[r]} error`, what[r]])}
    />
  );
}

function PlansTable() {
  return (
    <DataRows
      label="The two sample plans"
      head={["Plan", "Rejects on", "Warns on", "Used in the demo for"]}
      rows={[
        [
          "Strict",
          "1-3s, 2-2s, R-4s, 4-1s, 10-x",
          "1-2s",
          "Magnesium, ionised calcium, LDH, CK, urate",
        ],
        ["Basic", "1-3s, 2-2s, R-4s", "1-2s", "Phosphate, reticulocyte count"],
      ]}
    />
  );
}

export const CH17: Chapter[] = [
  {
    id: "qc-basics",
    n: "17",
    title: "Quality I: internal quality control and its numbers",
    part: PART,
    body: `
This part of the book is the longest, because quality control is the part of laboratory work that most often goes wrong without anybody noticing. An analyser that has drifted gives numbers that look exactly like right numbers. A patient's potassium of 5.4 mmol/L looks the same on the report whether the true value is 5.4 or 4.9. The only way to know the analyser is telling the truth is to give it, every day, a sample whose answer you already know, and to check the answer with rules that do not depend on anyone's mood.

> why: ISO 15189:2022 (7.3.7.2) requires an internal quality control procedure that checks results are valid, with acceptability criteria; that QC data are recorded so trends and shifts show; and that results are not released when QC fails. SLIPTA (sections 8.9 and 8.10) audits exactly this: whether QC is run, charted, reviewed and acted on.

## What a control is {#control}

A **control** is a sample, bought or made, that behaves like a patient's sample and whose value is known within limits. It is run on the analyser in the same way as patients' samples. If the analyser reports the control's value correctly, you have good reason to believe it is reporting patients' values correctly too.

- Controls come in **levels**: usually two, one near the low end of the clinically important range and one near the high end. A fault that only shows at high values (a failing lamp, a dirty cuvette) may not show at low ones.
- Controls come in **lots**. Each lot has its own value. When the laboratory opens a new lot, it must learn that lot's value on its own analyser (Chapter 21).
- A control is not a **calibrator**. A calibrator sets the analyser's scale; a control checks it. Using the same material for both hides faults.

## The QC plan {#plan}

The desk keeps a **QC plan** for each test run on an analyser. A plan says:

- which analyser and which test;
- the levels, each with its control lot, its **target** (the mean the laboratory expects) and its **SD** (how much the control's value varies on a good day);
- when to run: in the demo, "Two levels, every day before patients";
- which Westgard rules **reject** a run and which only **warn**;
- whether the plan is **signed** by the laboratory lead. An unsigned plan is a draft.

> sample: The demo's QC plans, targets, SDs and lots are invented. A real laboratory sets its own targets from its own runs (Chapter 21).

::fig iqc

## The four numbers of quality control {#numbers}

Four numbers do almost all the work in QC. They are simple, and worth knowing by heart.

### The mean {#mean}

The **mean** is the average: add up the values and divide by how many there are. For a control, the mean of its values on a good analyser is its **target**.

### The standard deviation (SD) {#sd}

The **standard deviation** measures how spread out the values are around the mean. Take each value's distance from the mean, square it, add the squares up, divide by one less than the number of values, and take the square root:

> tip: SD = √( Σ (value − mean)² ÷ (n − 1) ). The desk uses n − 1, as every QC text does, because the mean was worked out from the same values.

When nothing is wrong, the values of a control fall in a bell-shaped spread around the mean: about **68 %** within 1 SD, about **95 %** within 2 SD, and about **99.7 %** within 3 SD. That is the whole basis of the Westgard rules. One value beyond 2 SD happens about one run in twenty by chance alone. One value beyond 3 SD happens about three runs in a thousand. So a value beyond 3 SD is very unlikely to be chance.

### The coefficient of variation (CV) {#cv}

The **CV** is the SD as a percentage of the mean: CV = SD ÷ mean × 100. It lets you compare imprecision across levels and tests with different units. An SD of 0.03 mmol/L on a mean of 0.82 is a CV of 3.7 %; an SD of 0.06 on a mean of 2.05 is a CV of 2.9 %.

### The z-score {#z}

The **z-score** says how far a single value is from the target, in SDs: z = (value − target) ÷ SD. It is how the desk places a point on the chart, and how every Westgard rule is written.

## A worked example {#worked}

Magnesium level 1 in the demo has a target of 0.82 mmol/L and an SD of 0.03 mmol/L (both invented).

| Line | Worked | Value |
| --- | --- | --- |
| +3 SD | 0.82 + 3 × 0.03 | 0.91 mmol/L |
| +2 SD | 0.82 + 2 × 0.03 | 0.88 mmol/L |
| +1 SD | 0.82 + 0.03 | 0.85 mmol/L |
| Mean | | 0.82 mmol/L |
| −1 SD | 0.82 − 0.03 | 0.79 mmol/L |
| −2 SD | 0.82 − 2 × 0.03 | 0.76 mmol/L |
| −3 SD | 0.82 − 3 × 0.03 | 0.73 mmol/L |
| CV | 0.03 ÷ 0.82 × 100 | 3.7 % |

This morning the control reads **0.89 mmol/L**. Its z-score is (0.89 − 0.82) ÷ 0.03 = 0.07 ÷ 0.03 = **+2.33**. It is beyond +2 SD but inside +3 SD. On its own, under the demo's plans, that is a **1-2s warning**: look, but the run is accepted. Chapter 19 explains why.

Ionised calcium level 1 has a target of 0.95 mmol/L and an SD of 0.02. A control reading of 1.00 has z = (1.00 − 0.95) ÷ 0.02 = **+2.5**. Its level 2 (target 1.55, SD 0.03) reads 1.63: z = (1.63 − 1.55) ÷ 0.03 = **+2.67**. Both levels beyond +2 SD in the same run: a **2-2s** rejection. This is what happened in the demo this morning, and Chapter 20 follows it.

## Working out a target from values {#target}

The figure below takes the fourteen values a new phosphate control lot gave when it was run beside the old one, and works out the statistics with the desk's own function.

::fig stats

> rule: Before a target is set from a set of values, look for outliers: values beyond 3 SD of the set. WHO's LQMS handbook (7-3) says one or two may be dropped; with more than two in twenty, the data should not be used. The desk counts them and refuses a target when there are more than two.
`,
    figs: {
      iqc: {
        kind: "page",
        caption:
          "**Quality · Internal QC**: every plan with today's state. Open a plan inline to see its chart, rules and lots. Record a run live.",
        render: () => (
          <PageFig
            page="quality"
            view="iqc|qp-mg"
            live={[{ label: "Record a QC run", ask: { kind: "qcrun", plan: "qp-mg" } }]}
          />
        ),
      },
      stats: {
        kind: "part",
        caption:
          "Mean, SD and CV worked out by the desk's own statistics function from a new phosphate control lot's values (invented).",
        render: () => (
          <LabFigure hue="plum">
            <StatsFig />
          </LabFigure>
        ),
      },
    },
  },
  {
    id: "qc-lj",
    n: "18",
    title: "Quality II: the Levey-Jennings chart, point by point",
    part: PART,
    body: `
A **Levey-Jennings chart** is a picture of one control level over time. It was adapted for the laboratory by Levey and Jennings in 1950 from industrial quality control, and it remains the single most useful picture in the laboratory, because the eye sees a drift on it long before a rule fires.

::fig anatomy

## Reading the chart {#reading}

1. **The middle line is the target**: the mean the laboratory expects for this lot.
2. **The lines above and below** are the target plus and minus 1, 2 and 3 SD. The desk draws ±3 SD solid, ±2 SD dashed and ±1 SD dotted, and writes the value each line stands for at the side, in the test's own unit.
3. **Each point is one run** of this level, oldest on the left. Its height is its z-score.
4. **A point the desk judged** carries the rule that fired, written beside it. A rejected point is drawn as a square, so it can be told apart without colour.
5. **A point beyond ±4 SD** sits on the chart's edge with its value written, so a gross error does not squash the rest of the chart.

## What a good chart looks like {#good}

On a good chart, the points scatter evenly above and below the target, most of them inside ±1 SD, almost all inside ±2 SD, with no pattern. The magnesium chart below is a good chart, apart from one 1-2s warning.

::fig mg

## What a bad chart looks like {#bad}

Look for patterns, not only for points beyond the lines.

| Pattern | What you see | Usually means |
| --- | --- | --- |
| Shift | The points jump to a new level and stay there. | A sudden change: a new reagent lot, a recalibration, a new control vial. |
| Trend | The points climb or fall steadily, run after run. | A slow change: a deteriorating reagent or control, a lamp ageing, an evaporating calibrator. |
| One side | Many points in a row on the same side of the target. | A small bias. The Westgard 10-x rule catches it. |
| Wide scatter | Points spread wider than before, both ways. | Imprecision: a pipette, a probe, a temperature problem. |
| One wild point | A single point far out, then back to normal. | A one-off: a bubble, a clot, a mix-up. |

The LDH level 2 chart in the demo shows the **one side** pattern: it has sat above its target for nine runs in a row. One more run above the target will break 10-x and reject the run, even though no single point is far out.

::fig ldh

## The chart in the desk {#desk}

Every plan has a chart per level, on the plan's own panel on the Quality page. Each point can be read without a mouse: the chart has a readout that says, for the point in focus, the day and time, the value, the z-score and any rule. The chart in the **Record a QC run** dialog adds the run you are typing, unjudged, so you can see where it would land before you save.

::fig ca
`,
    figs: {
      anatomy: {
        kind: "diagram",
        caption:
          "The parts of a Levey-Jennings chart, for magnesium level 1 (target 0.82, SD 0.03, invented). The bell curve on the right shows how often a good analyser's control lands within 1, 2 and 3 SD.",
        render: () => <Anatomy />,
      },
      mg: {
        kind: "part",
        caption:
          "The desk's own chart for magnesium level 1 over the last twenty runs: an even scatter about the target, and yesterday's 1-2s warning written beside its point.",
        render: () => (
          <LabFigure hue="plum">
            <LjOf plan="qp-mg" level={0} />
          </LabFigure>
        ),
      },
      ldh: {
        kind: "part",
        caption:
          "LDH level 2 over twenty runs: nine runs in a row above the target. Nothing is beyond 2 SD, but the mean has moved. The next run above the target will break 10-x.",
        render: () => (
          <LabFigure hue="plum">
            <LjOf plan="qp-ldh" level={1} />
          </LabFigure>
        ),
      },
      ca: {
        kind: "part",
        caption:
          "Ionised calcium, both levels: this morning's run has both levels beyond +2 SD, so 2-2s rejected it, drawn as a square with the rule beside it.",
        render: () => (
          <LabFigure hue="plum">
            <div className="grid min-w-0 gap-4 @3xl:grid-cols-2">
              <LjOf plan="qp-ca" level={0} />
              <LjOf plan="qp-ca" level={1} />
            </div>
          </LabFigure>
        ),
      },
    },
  },
  {
    id: "qc-westgard",
    n: "19",
    title: "Quality III: the Westgard rules, one by one",
    part: PART,
    body: `
A Levey-Jennings chart shows a problem to a careful eye. The **Westgard rules** make the decision the same for every person on every shift. James Westgard and colleagues published the multirule procedure in 1981. It combines several simple rules, each good at catching one kind of error, so that together they catch most real problems while rarely rejecting a good run.

Each rule's name says what it counts. **1-3s** means *one* control beyond *3 s*tandard deviations. **2-2s** means *two* controls beyond the same *2 s*. **R-4s** means a *range* of *4 s* between two controls. **4-1s** means *four* controls beyond the same *1 s*. **10-x** means *ten* controls on the same side of the mean (x̄).

> tip: "Controls" in a rule can be the levels within one run, or the same level across runs. The desk applies each rule as Westgard describes it: 2-2s within a run across both levels, or the same level in this run and the last accepted one; R-4s within a run only; 4-1s and 10-x for one level across runs, or across both levels taken together.

## Two kinds of error {#errors}

- **Random error** is unpredictable scatter: a bubble, a clot, a pipetting slip, electrical noise. It affects one result and not the next. It widens the spread.
- **Systematic error** is a shift that affects every result in the same direction: a calibration that has drifted, a reagent lot that reads high, a control that has deteriorated. It moves the mean.

Some rules are good at catching one kind and some the other. Knowing which kind a rule points to tells you where to look.

::fig rules

## 1-2s: the warning {#r12s}

**One control beyond ±2 SD.**

On a good analyser, about one control in twenty lands beyond 2 SD by chance. With two levels a day, that is a 1-2s about one day in ten. Rejecting on it would throw away a good run far too often and teach people to ignore QC. So 1-2s is a **warning**: look harder. Is the other level also high? Were the last runs drifting? Is it the same side as last time?

::fig r12s

> rule: In both of the desk's sample plans, 1-2s warns and never rejects on its own. The run is accepted and marked **Warning**, and the chart writes "1-2s" beside the point.

## 1-3s: one far out {#r13s}

**One control beyond ±3 SD.** Usually random error, sometimes a large systematic one. Chance alone puts a control beyond 3 SD only about three times in a thousand, so this is almost never chance.

::fig r13s

What to do: reject the run and hold the results. Look first for a one-off: the control vial (wrong level, not mixed, expired, left out), a bubble or clot, a sample-probe problem. If you find and fix it, rerun both levels.

## 2-2s: two beyond the same 2 SD {#r22s}

**Two consecutive controls beyond the same 2 SD limit**: both levels in this run beyond +2 SD (or both beyond −2 SD), or the same level beyond the same 2 SD limit in this run and the last accepted run. Points to systematic error.

::fig r22a

::fig r22b

What to do: reject. Something has moved. Check calibration (when was the last one; did the calibrator lot change), reagent (a new lot or bottle; is it in date; was it stored right), and the controls themselves. This is the rule that held the demo's ionised calcium this morning.

## R-4s: a range of 4 SD within one run {#rr4s}

**One control beyond +2 SD and another beyond −2 SD in the same run.** The two levels moved apart by more than 4 SD. Points to random error: something in this run was imprecise.

::fig rr4s

What to do: reject. Look for what made this run imprecise: the sample probe, a bubble, a mixing fault, a temperature swing.

## 4-1s: a small shift building up {#r41s}

**Four consecutive controls beyond the same 1 SD limit**, for one level across four runs, or across both levels in the last runs. Points to a small systematic error.

::fig r41s

What to do: in the strict plan, reject. Nothing is far out, but four in a row beyond 1 SD on one side is very unlikely by chance (it happens by chance less than one time in a thousand). The analyser has drifted. Look at calibration and reagent. In the basic plan this rule is not applied.

## 10-x: ten on one side {#r10x}

**Ten consecutive controls on the same side of the mean**, for one level, or across both levels. Points to a small, steady systematic error: the mean has moved.

::fig r10x

What to do: in the strict plan, reject. Every one of the ten points may be inside 1 SD, and still the analyser is reading consistently high or low. Check calibration, reagent lots and the control lot. If the control itself has changed (a new lot whose target was never set properly), the fix is the target, not the analyser.

## How the rules work together {#together}

::fig tree

> rule: The desk checks every rule on every run. In Westgard's original scheme, 1-2s is a trigger: the other rules are checked only when a control is beyond 2 SD. The desk does not wait for the trigger, so a 4-1s or 10-x drift is caught even when no point is beyond 2 SD.

> rule: The across-run rules read only **accepted** runs. A rejected run's points stay on the chart, but they are not counted, because the fix and the rerun start a new sequence. A warning run is accepted, so it counts.

## Which rules a plan uses {#plans}

Not every test needs every rule. A test with good precision compared with what clinicians need can use fewer rules and reject fewer good runs; a test that is close to its limit needs more rules to catch small shifts. Choosing the rules from the test's performance is called QC design (Chapter 24 shows the sigma metric that drives it).

::fig plans

> sample: Both plans are samples. The rules each test uses are the laboratory lead's to choose and sign.
`,
    figs: {
      rules: {
        kind: "table",
        caption:
          "The six Westgard rules as the desk names them, with the kind of error each points to and what to do.",
        render: () => <RulesTable />,
      },
      r12s: {
        kind: "part",
        caption:
          "1-2s: eight runs of one level; the last is at +2.3 SD. Judged by the desk's own engine and drawn on its own chart: accepted with a warning.",
        render: () => <RuleFig z={[0.3, -0.5, 0.8, -1.1, 0.2, 0.6, -0.4, 2.3]} />,
      },
      r13s: {
        kind: "part",
        caption: "1-3s: a single control at +3.4 SD after a quiet week. Rejected.",
        render: () => <RuleFig z={[0.3, -0.5, 0.8, -1.1, 0.2, 0.6, -0.4, 3.4]} />,
      },
      r22a: {
        kind: "part",
        caption:
          "2-2s across runs: one level at +2.4 SD (a warning, accepted), then +2.2 SD in the next run. The second run is rejected.",
        render: () => <RuleFig z={[0.1, -0.6, 0.4, -0.2, 0.9, -0.3, 2.4, 2.2]} />,
      },
      r22b: {
        kind: "part",
        caption:
          "2-2s within a run: both levels beyond +2 SD in the same run (+2.4 and +2.6). Rejected. The demo's ionised calcium this morning.",
        render: () => <RuleFig z={[0.3, -0.6, 0.5, 2.4]} z2={[-0.2, 0.4, 0.1, 2.6]} />,
      },
      rr4s: {
        kind: "part",
        caption: "R-4s: level 1 at +2.3 SD and level 2 at −2.2 SD in the same run. Rejected.",
        render: () => <RuleFig z={[0.4, -0.2, 0.7, 2.3]} z2={[-0.5, 0.3, -0.8, -2.2]} />,
      },
      r41s: {
        kind: "part",
        caption:
          "4-1s: four runs in a row above +1 SD, none beyond 2 SD. Rejected in the strict plan.",
        render: () => <RuleFig z={[0.2, -0.4, 0.6, -0.9, 0.3, 1.3, 1.6, 1.2, 1.4]} />,
      },
      r10x: {
        kind: "part",
        caption:
          "10-x: ten runs in a row above the mean, all inside 1 SD. Rejected in the strict plan.",
        render: () => <RuleFig z={[-0.4, 0.3, 0.5, 0.2, 0.8, 0.4, 0.9, 0.3, 0.6, 0.7, 0.5]} />,
      },
      tree: {
        kind: "diagram",
        caption:
          "The multirule decision as the desk applies it with the strict plan. Any rejecting rule rejects the run; otherwise 1-2s warns; otherwise the run is accepted.",
        render: () => <Tree />,
      },
      plans: {
        kind: "table",
        caption: "The two sample plans the demo uses (lab-seed.ts). Sample, not signed.",
        render: () => <PlansTable />,
      },
    },
  },
];
