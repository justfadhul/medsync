/**
 * The Tether Labs Manual, part four ends: external quality assessment, analytical performance (CV, bias, TEa,
 * sigma, uncertainty), indicators and nonconformities, and the quality system around them (documents, competency,
 * audit, management review, SLIPTA).
 */
import type { Chapter } from "./lab-manual-parts";

import { cx, NUM } from "@/components/tether-kit";
import { useLab } from "./lab-data";
import { PageFig } from "./lab-manual-figs";
import { Arrow, DataRows, LabFigure, Node, Svg } from "./lab-manual-parts";
import { BandTag, NcSteps, ZStrip } from "./lab-quality-parts";
import {
  MR_INPUTS,
  MR_KEYS,
  MR_OUTCOME_WORD,
  MR_OUTPUT_WORD,
  SLIPTA_SECTIONS,
  SLIPTA_STARS,
  SLIPTA_TOTAL,
  TEA,
  TEA_SOURCE,
} from "./lab-quality-qm";
import { zBand } from "./lab-westgard";

const PART = "Part IV · Quality";
const sgn = (v: number, d = 2) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(d)}`;

function EqaZ() {
  const { s } = useLab();
  const rounds = s.eqa.filter((e) => e.state === "scored");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {rounds.map((r) => (
        <section key={r.id} className="flex min-w-0 flex-col gap-1">
          <h5 className="text-ui text-tk-ink m-0 font-semibold">
            {r.id} · {r.scheme}, {r.round}
          </h5>
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {(r.samples ?? []).map((x) => {
              if (x.ours === undefined || x.assigned === undefined || !x.sdpa) return null;
              const z = (x.ours - x.assigned) / x.sdpa;
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <span className={cx("text-ui text-tk-ink min-w-64", NUM)}>
                    {x.id}: ({x.ours} − {x.assigned}) ÷ {x.sdpa} = z {sgn(z)}
                  </span>
                  <ZStrip z={z} label={`Sample ${x.id}, z ${sgn(z)}`} />
                  <BandTag band={zBand(z)} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ZBands() {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {[0.6, -1.9, 2.4, -3.2].map((z) => (
        <div key={z} className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className={cx("text-ui text-tk-ink w-16", NUM)}>z {sgn(z, 1)}</span>
          <ZStrip z={z} label={`z ${sgn(z, 1)}`} />
          <BandTag band={zBand(z)} />
        </div>
      ))}
    </div>
  );
}

function EqaCycle() {
  return (
    <Svg
      w={760}
      h={200}
      label="An EQA round. The scheme sends samples. The laboratory runs them like patient samples, by the staff who do the routine work. It submits its results before the due date. The scheme scores them. The laboratory reviews the scores; an unacceptable sample opens a nonconformity."
    >
      {(m) => (
        <>
          <Node x={10} y={70} w={120} h={50} title="Samples arrive" sub="From the scheme" />
          <Node
            x={160}
            y={70}
            w={130}
            h={50}
            title="Run like patients"
            sub="Routine staff, routine way"
            strong
          />
          <Node x={320} y={70} w={120} h={50} title="Submit" sub="Before the due date" />
          <Node x={470} y={70} w={110} h={50} title="Scored" sub="z per sample" />
          <Node x={610} y={20} w={140} h={50} title="Review" sub="Recorded, with a note" strong />
          <Node x={610} y={130} w={140} h={50} title="Nonconformity" sub="If unacceptable" />
          <Arrow d="M130 95 L158 95" marker={m} />
          <Arrow d="M290 95 L318 95" marker={m} />
          <Arrow d="M440 95 L468 95" marker={m} />
          <Arrow d="M580 85 L608 52" marker={m} />
          <Arrow d="M580 105 L608 148" marker={m} dash />
        </>
      )}
    </Svg>
  );
}

function SigmaRuler() {
  const W = 900;
  const x = (pct: number) => 60 + pct * 40;
  return (
    <Svg
      w={W}
      h={170}
      label="The sigma metric drawn as a budget. Magnesium allows a total error of 15 percent. Bias uses 2.2 percent of it. What is left, 12.8 percent, is divided by the CV. At a CV of 3.9 percent, 3.3 CVs fit; at a CV of 2.4 percent, 5.3 fit. The values are the demo's invented data."
    >
      {() => (
        <>
          <line x1={x(0)} x2={x(15)} y1={60} y2={60} stroke="currentColor" strokeWidth={1.25} />
          {[0, 5, 10, 15].map((p) => (
            <g key={p}>
              <line x1={x(p)} x2={x(p)} y1={55} y2={65} stroke="currentColor" />
              <text
                x={x(p)}
                y={48}
                textAnchor="middle"
                className="fill-tk-ink-3"
                style={{ fontSize: 10.5 }}
              >
                {p} %
              </text>
            </g>
          ))}
          <rect
            x={x(0)}
            y={70}
            width={x(2.2) - x(0)}
            height={22}
            className="fill-tk-sunk stroke-tk-ink"
          />
          <text
            x={x(1.1)}
            y={85}
            textAnchor="middle"
            className="fill-current"
            style={{ fontSize: 10.5 }}
          >
            Bias
          </text>
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={x(2.2 + i * 3.9)}
              y={70}
              width={x(3.9) - x(0)}
              height={22}
              className="fill-tk-surface stroke-tk-line-strong"
            />
          ))}
          <text
            x={x(15) + 16}
            y={85}
            textAnchor="start"
            className="fill-tk-ink-2"
            style={{ fontSize: 10.5 }}
          >
            Level 1: 3.3 CVs of 3.9 % fit
          </text>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect
              key={i}
              x={x(2.2 + i * 2.4)}
              y={104}
              width={x(2.4) - x(0)}
              height={22}
              className="fill-tk-surface stroke-tk-line-strong"
            />
          ))}
          <text
            x={x(15) + 16}
            y={119}
            textAnchor="start"
            className="fill-tk-ink-2"
            style={{ fontSize: 10.5 }}
          >
            Level 2: 5.3 CVs of 2.4 % fit
          </text>
          <text x={x(0)} y={150} className="fill-tk-ink-3" style={{ fontSize: 10.5 }}>
            TEa 15 % for magnesium (CLIA). Level 1 above, level 2 below. Invented demo values.
          </text>
        </>
      )}
    </Svg>
  );
}

function NcFlow() {
  return (
    <Svg
      w={760}
      h={170}
      label="The five steps of a nonconformity: recorded, cause found, actions done, checked effective, closed. If the check finds the action did not work, a new action is added."
    >
      {(m) => (
        <>
          {[
            ["Recorded", "What, when, who, action now"],
            ["Cause found", "Five whys, category"],
            ["Actions done", "Correction, corrective, preventive"],
            ["Checked effective", "How, and the result"],
            ["Closed", "Look-back decided"],
          ].map(([t, sub], i) => (
            <Node
              key={t}
              x={10 + i * 150}
              y={50}
              w={130}
              h={56}
              title={t!}
              sub={sub}
              strong={i === 4}
            />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <Arrow key={i} d={`M${140 + i * 150} 78 L${158 + i * 150} 78`} marker={m} />
          ))}
          <Arrow
            d="M535 106 C 535 150 385 150 385 110"
            marker={m}
            dash
            label="not effective: act again"
            lx={460}
            ly={158}
          />
        </>
      )}
    </Svg>
  );
}

function NcList() {
  const { s } = useLab();
  return (
    <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
      {s.ncs.map((n) => (
        <li key={n.id} className="flex min-w-0 flex-col gap-1.5 py-3">
          <span className="text-ui text-tk-ink font-semibold">
            {n.id} · {n.title}
          </span>
          <NcSteps nc={n} />
        </li>
      ))}
    </ul>
  );
}

function SliptaDemo() {
  const { s } = useLab();
  const sc = s.qm.slipta.scores as Record<number, number>;
  const total = SLIPTA_SECTIONS.reduce((a, x) => a + (sc[x.n] ?? 0), 0);
  const stars = [...SLIPTA_STARS].reverse().find((b) => total >= b.from)?.stars ?? 0;
  return (
    <DataRows
      label="SLIPTA sections and the demo's internal audit score"
      head={["Section", "Name", "Points", "Demo score"]}
      rows={[
        ...SLIPTA_SECTIONS.map((x) => [
          String(x.n),
          x.name,
          String(x.points),
          String(sc[x.n] ?? "—"),
        ]),
        [
          "",
          `Total: ${((total / SLIPTA_TOTAL) * 100).toFixed(1)} %, ${stars} star${stars === 1 ? "" : "s"}`,
          String(SLIPTA_TOTAL),
          String(total),
        ],
      ]}
    />
  );
}

export const CH23: Chapter[] = [
  {
    id: "qc-eqa",
    n: "23",
    title: "Quality VII: external quality assessment",
    part: PART,
    body: `
Internal QC tells you whether today matches yesterday. It cannot tell you whether yesterday was right. If the analyser was calibrated a little high a year ago, every control since has been judged against a target that sits a little high, and every run has passed. **External quality assessment** (EQA), also called proficiency testing (PT), is how a laboratory finds out: an outside scheme sends the same unknown samples to many laboratories, and compares each laboratory's answer with the assigned value.

::fig cycle

## The rules of taking part {#rules}

> rule: EQA samples are run like patient samples, by the staff who do the routine work, in the routine way. No extra replicates, no senior scientist running them specially, no comparing answers with another laboratory before submitting.

> why: ISO 15189:2022 7.3.7.3 c and SLIPTA 8.14 b. EQA that is run specially measures the laboratory's best day, not its ordinary one. The point is to see the ordinary one.

- Every examination the laboratory offers needs EQA, point-of-care testing included (ISO 15189:2022 7.3.7.3 a, b).
- Where no scheme exists for a test, the laboratory uses an **alternative assessment**, such as splitting samples with another laboratory, and records why (7.3.7.3 f). In the demo, LDH has no scheme, so EQ-44 is a split-sample exchange with the regional hub laboratory.
- Results are submitted before the due date. A missed round counts as a failed one in most schemes.

**Submit** asks you to confirm the samples were run like patients, and who ran them.

## The z-score {#z}

Most schemes score each sample with a **z-score**:

**z = (our result − assigned value) ÷ SD for proficiency assessment.** The assigned value is the scheme's best estimate of the true value. The SD for assessment is how far the scheme expects a competent laboratory might fall from it.

A z-score says how many of those SDs you were away from the assigned value, and which way. It is read in three bands (ISO 13528, as Eurachem explains it):

| z | Band | What to do |
| Up to 2 (either side) | Acceptable | Nothing, but look for a pattern across rounds |
| Between 2 and 3 | Questionable | A warning. Look for a cause; a nonconformity can be raised |
| 3 or more | Unacceptable | Action. A nonconformity is raised, the cause found, the look-back decided |

::fig bands

### Worked: the demo's rounds {#worked}

EQ-36 (round 3) scored calcium sample C-302 at 1.31 mmol/L against an assigned 1.18 with an SD for assessment of 0.035. So z = (1.31 − 1.18) ÷ 0.035 = 0.13 ÷ 0.035 = **+3.71**: unacceptable. That opened NC-0010. Magnesium and phosphate in the same round were well within 2.

::fig worked

> tip: Read z-scores across rounds, not one at a time. Three rounds in a row at +1.5, +1.7, +1.9 are each acceptable, and together they are a bias that is growing. Chapter 24 shows how the desk turns EQA results into a bias figure.

### An unacceptable score, step by step {#unacc}

1. **Check the clerical side first.** Was the result typed into the scheme's form correctly, in the right unit, against the right sample number? A transcription slip is the commonest cause of a failed EQA sample, and it is a real error too: the same slip can happen on a patient.
2. **Look at the internal QC on the day** the EQA sample was run. Did QC pass? Was there a warning?
3. **Look at the other samples and rounds.** Is this one sample, or a pattern (all high, all low)?
4. **Raise or complete the nonconformity**, with the cause, the corrective action and, when the cause could have touched patients, the look-back.
5. **Record the review**, with what was found, so the next round can show whether the action worked.

## Reviewing EQA {#review}

Every scored round is **reviewed** by the lead, with a note, even when all is acceptable (ISO 15189:2022 7.3.7.3 g; SLIPTA 8.14 c). Review the scores asks for the note and records who and when. An unacceptable sample asks for a nonconformity linked to the round, and the look-back: were patient results affected in the weeks before?

::fig eqa
`,
    figs: {
      cycle: {
        kind: "diagram",
        caption: "An EQA round from samples to review.",
        render: () => <EqaCycle />,
      },
      bands: {
        kind: "part",
        caption:
          "The z strip and its band, as the desk draws them: marks at ±2 and ±3, the band in words. Four invented z-scores.",
        render: () => (
          <LabFigure hue="plum">
            <ZBands />
          </LabFigure>
        ),
      },
      worked: {
        kind: "part",
        caption:
          "The demo's two scored chemistry rounds, each sample's z worked out from the desk's own numbers. All values are invented; the schemes are not real.",
        render: () => (
          <LabFigure hue="plum">
            <EqaZ />
          </LabFigure>
        ),
      },
      eqa: {
        kind: "page",
        caption:
          "**Quality · External quality**, EQ-36 open. Submit the next round, review a score, or raise the nonconformity live.",
        render: () => (
          <PageFig
            page="quality"
            view="eqa|EQ-36"
            role="lead"
            live={[
              { label: "Submit EQ-41", ask: { kind: "eqa", id: "EQ-41" } },
              { label: "Review the scores of EQ-36", ask: { kind: "eqareview", id: "EQ-36" } },
              { label: "Add an EQA round", ask: { kind: "eqadd" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "qc-perf",
    n: "24",
    title: "Quality VIII: how good is the method? CV, bias, TEa, sigma and uncertainty",
    part: PART,
    body: `
Westgard rules say whether a run is in control. They do not say whether the method is good enough. A method with a CV of 8 % can be perfectly in control and still too imprecise for its clinical use. The **Performance** view answers the second question with five numbers.

## Imprecision: the CV {#cv}

The CV of each control level, from the **accepted** runs only (Chapter 17). It is the method's random error, as a percent.

## Bias {#bias}

Bias is how far the laboratory sits from the true value, on average. The desk works it out from the scored EQA samples of the test:

**bias % = the mean of ((our result − assigned value) ÷ assigned value × 100) over the scored samples.**

So the demo's magnesium (0.86 against 0.84, and 1.02 against 1.00) gives a bias of about +2.2 %. With only two EQA samples, bias is a rough figure; it gets better with every round.

## Allowable total error (TEa) {#tea}

TEa is how much error the result can carry and still be fit for use. It is a **quality goal**: it must come from somewhere outside the laboratory. The desk takes it from the US CLIA acceptance limits (${TEA_SOURCE}), for the tests that list it, and says so:

::fig tea

> owner: For every other test, TEa is **not set**, and so is sigma. In the demo, ionised calcium has a bias (+4.2 %) but no TEa, so its sigma reads "Not set". The laboratory's own quality goals, from biological variation or clinical need, are for the clinical safety officer to sign.

## The sigma metric {#sigma}

Sigma puts the three together: how many CVs fit in the error budget once bias has taken its share.

**sigma = (TEa − |bias|) ÷ CV**

::fig ruler

Worked with the demo's magnesium (invented values): TEa 15 %, bias +2.2 %.

| Level | CV | Working | Sigma |
| Level 1 | 3.9 % | (15 − 2.2) ÷ 3.9 = 12.8 ÷ 3.9 | 3.3 |
| Level 2 | 2.4 % | (15 − 2.2) ÷ 2.4 = 12.8 ÷ 2.4 | 5.3 |

Phosphate is subtler. CLIA allows ±10 % **or** ±0.3 mg/dL, whichever is greater. 0.3 mg/dL is 0.0969 mmol/L (1 mmol/L of phosphorus = 3.097 mg/dL). At a level 1 mean of about 0.9 mmol/L, 0.0969 is 10.8 % of the mean, so 10.8 % is used. With a bias of +2.7 % and a CV of 3.1 %: (10.8 − 2.7) ÷ 3.1 = **2.6**.

### Reading sigma {#read}

Westgard's reading: 6 and over is world class and needs little QC; around 4 needs the full multirule; under 3 means the method is barely fit, and no QC rule will catch its errors reliably. The desk shows the number and the source, and draws no colour on it.

> owner: Which QC rules each sigma calls for (Westgard's sigma rules) is not applied by the desk: the rules per plan stay as the lead sets them. See Appendix G.

## Measurement uncertainty {#mu}

ISO 15189 asks the laboratory to estimate the measurement uncertainty (MU) of each quantitative result. The desk shows a simple estimate from internal QC:

**U (expanded uncertainty, about 95 %) = CV × 2.** Magnesium level 1: 3.9 % × 2 = ±7.7 %; level 2: 2.4 % × 2 = ±4.8 %.

SLIPTA's note on ISO 15189 asks for at least **30 QC values per level**. Below that, the desk marks the figure **Interim** and shows "Fewer than 30 values". Every level in the demo is interim.

::fig perf
`,
    figs: {
      tea: {
        kind: "table",
        caption:
          "The TEa the desk uses, and where it comes from. Any test not in this table has no TEa.",
        render: () => (
          <DataRows
            label="TEa"
            head={["Test", "Rule (CLIA)", "Percent"]}
            rows={Object.entries(TEA).map(([k, v]) => [k, v.rule, `${v.pct} %`])}
          />
        ),
      },
      ruler: {
        kind: "diagram",
        caption: "Sigma as a budget: the TEa, minus the bias, measured in CVs.",
        render: () => <SigmaRuler />,
      },
      perf: {
        kind: "page",
        caption:
          "**Quality · Performance**: CV, bias, TEa, sigma and uncertainty per test and level, each with its source. Invented demo data.",
        render: () => <PageFig page="quality" view="perf" />,
      },
    },
  },
  {
    id: "qc-nc",
    n: "25",
    title: "Quality IX: indicators and nonconformities",
    part: PART,
    body: `
## Quality indicators {#qi}

A quality indicator is a number, measured the same way every time, that shows whether a process is working. ISO 15189:2022 8.8.2 asks the laboratory to plan its indicators: the objective, the method, how to read it, the limits, the action when a limit is crossed, and for how long. WHO's LQMS handbook (15-4) advises few indicators, five or six at a time, spread across the three phases of testing.

The **Indicators** view works its numbers out from the desk's own data:

| Phase | Indicator | How it is counted |
| Before testing | Specimens rejected | Rejected ÷ received |
| Testing | QC runs rejected | Rejected runs ÷ runs, today and over 20 days |
| Testing | EQA samples acceptable | Acceptable ÷ scored samples |
| After testing | Released within the stated time | Released on time ÷ released |
| After testing | Turnaround, median and 90th percentile | From receipt to release |
| After testing | Critical result to the call | From release to the documented call |

> rule: There are no targets on the demo's indicators. Each tile says **Limit not set**: limits are the laboratory's to agree and sign. An indicator with nothing to count says **No data**, never 0 %.

> why: A 0 % rejection rate on a day when nothing was received looks like a perfect day. It is not one.

::fig qi

The 90th percentile is the turnaround that 9 in 10 results beat. It is used because the median hides the long waits, and the long waits are the ones that harm patients (IFCC quality indicators).

### Reading an indicator {#readqi}

One month's figure says little. Read an indicator as a line over months: is it steady, getting better, getting worse? A rejection rate that rises from one ward points to a training need there. A turnaround 90th percentile that rises on weekends points to staffing. When the laboratory sets limits, they should come from its own steady months and what its users need, not from another laboratory's numbers.

## Nonconformities {#nc}

A nonconformity (NC) is anything that did not go as it should: a failed QC run, an unacceptable EQA sample, a fridge out of range, a lost referral, a pattern of haemolysed samples, a complaint. ISO 15189:2022 7.5 and 8.7 ask the laboratory to record it, act on it, find the cause, fix the cause, and check the fix worked.

::fig ncflow

### Raising {#raise}

**Raise a nonconformity** records: where it came from, the phase (before, during or after testing), what happened, what was done straight away (the correction), and a risk grade. Many are raised for you: a failed QC run, an unacceptable EQA sample and a temperature excursion each raise one with a link to it.

> safety: If the nonconformity could affect results already released, mark testing halted and the requester told, and decide the look-back (Chapter 20). Testing resumes on the lead's word.

### Writing a good nonconformity {#write}

A nonconformity is read months later by someone who was not there: an auditor, the quality officer, a new lead. Write it for them.

- **What happened, in facts.** "Ionised calcium QC level 1 read +2.4 SD and level 2 +2.6 SD at 08:05", not "QC was bad".
- **When and where.** The time, the bench, the instrument, the lot.
- **What was done straight away.** "Calcium results held; 2 already released this morning listed for look-back."
- **Who.** The person who found it and the person who acted.
- **No blame.** A nonconformity describes a process that let something go wrong. "The control vial was left out of the fridge overnight", not "Denis left the vial out". The aim is a process where it cannot happen again, whoever is on shift.

> tip: If you are unsure whether something is a nonconformity, raise it. A record closed as "no action needed" costs a minute; a pattern nobody recorded costs a patient.

### Finding the cause {#cause}

**Record the cause** asks for the method used and a category.

- **Five whys**: ask why it happened, then why that happened, five times or until you reach something the laboratory can change. "The sample was haemolysed. Why? It was drawn through a small needle and pushed hard into the tube. Why? The ward had no larger needles. Why? …"
- **Cause and effect** (fishbone): list possible causes under six headings: people, method, equipment, materials, environment, measurement.

A correction fixes this instance. A **corrective action** removes the cause so it does not happen again. A **preventive action** stops a similar thing happening elsewhere. Each action has an owner and a due date.

### Checking it worked {#verify}

**Did it work?** records how effectiveness was checked and the result. "Not effective" sends the NC back to actions. An NC can close only with the cause recorded, its actions done, effectiveness confirmed and the look-back decided (ISO 15189:2022 8.7.1 e; SLIPTA 10.4).

::fig nclist

::fig ncpage
`,
    figs: {
      qi: {
        kind: "page",
        caption:
          "**Quality · Indicators**: computed from the demo's data, every limit not set. Invented demo data.",
        render: () => <PageFig page="quality" view="qi" />,
      },
      ncflow: {
        kind: "diagram",
        caption:
          "The five steps of a nonconformity, and the loop back when an action did not work.",
        render: () => <NcFlow />,
      },
      nclist: {
        kind: "part",
        caption:
          "The step tracker on each of the demo's five nonconformities: done steps ticked, the next one outlined.",
        render: () => (
          <LabFigure hue="plum">
            <NcList />
          </LabFigure>
        ),
      },
      ncpage: {
        kind: "page",
        caption:
          "**Quality · Nonconformities** with NC-0010 open. Raise one, record a cause or check effectiveness live.",
        render: () => (
          <PageFig
            page="quality"
            view="nc|NC-0010"
            role="lead"
            live={[
              { label: "Raise a nonconformity", ask: { kind: "nc" } },
              { label: "Record the cause of NC-0013", ask: { kind: "nccause", id: "NC-0013" } },
              { label: "Did NC-0010's actions work?", ask: { kind: "ncverify", id: "NC-0010" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "qms",
    n: "26",
    title: "Quality X: documents, people, audit, review and SLIPTA",
    part: PART,
    body: `
Quality control checks results. The **quality management system** checks the laboratory: that everyone works from the current procedure, is competent to do it, that someone looks for problems before an assessor does, and that the management sees the whole picture at least once a year.

## Document control {#docs}

Every procedure the laboratory works by is a controlled document: it has an id, a version, an owner, a date it came into use, and a date it must be reviewed (ISO 15189:2022 8.3). The **Documents** view lists them: the quality manual LAB-QM-001 and the SOPs (LAB-SOP-010 specimen collection, receipt and rejection, and others).

- A new version replaces the old one; the old one is kept, marked obsolete, with the dates it was in use (8.3.2 h, i).
- Each document names who must read it. Each person signs for the **version** they read. When a new version comes in, their signature on the old one no longer counts, and the document shows them as unread.
- A document past its review date is flagged.

> rule: Work from the current version. A printed copy on the bench must be the current one; withdraw the old.

::fig docs

## Competency {#competency}

Being trained is not the same as being competent. ISO 15189:2022 6.2.2 and SLIPTA section 3 ask that each person's competence is assessed, by more than one method. The desk tracks six:

| Method | What it means |
| Direct observation | Watch them do the work, start to finish |
| Recording and reporting | Check how they record and report results |
| Work records | Review their worksheets, logs and QC records |
| Problem solving | Ask what they would do if… |
| Blind or retested samples | Give a sample whose answer is known |
| QC and EQA review | Review their QC and EQA results |

The **Staff and audits** view shows each technologist's methods assessed this cycle and the date due. **Competency** records one assessment.

## Internal audit {#audit}

An internal audit is the laboratory checking itself against its own procedures and the standard, on a plan that puts risk to patients first (ISO 15189:2022 8.8.3). The auditor should not audit their own work where it can be avoided. A finding becomes a nonconformity. SLIPTA guidance is to complete the audit cycle in one year.

::fig staff

## Bedside testing {#poct}

Point-of-care devices on the wards (glucose meters, haemoglobin meters) are the laboratory's responsibility too. ISO 15189:2022 annex A and input i of management review cover them. The **Bedside** view lists each device, where it is, its last check and when the next is due.

::fig bedside

## Management review {#mr}

At least once a year the laboratory's management sits down with the whole picture and decides what to change. ISO 15189:2022 8.9.2 lists what the review must look at (its inputs), and 8.9.3 what it must produce (its outputs).

::fig inputs

Each input is **evaluated**: a note, and a conclusion (${Object.values(MR_OUTCOME_WORD).join(", ")}). These are workflow words and show as neutral tags. An input that is not adequate says what has to change, and can lean on nonconformities. Each action from the review is one of three outputs (8.9.3): ${Object.values(MR_OUTPUT_WORD).join(", ")}, with an owner and a due date. Revising an evaluation keeps the earlier one.

In the demo the review covers July to December 2026, meets on Thursday 14 January, and 2 of the 10 inputs have been evaluated.

::fig mgmt

## SLIPTA {#slipta}

SLIPTA, WHO AFRO's Stepwise Laboratory Quality Improvement Process Towards Accreditation, is the audit Ugandan public laboratories are rated against. Its checklist (v2:2015) has 12 sections and 275 points, and gives 0 to 5 stars.

::fig sections

::fig stars

> sample: The demo's internal audit of June 2026 scored 204 of 275: 74.2 %, which is 2 stars (2 stars runs from 178 to 205 points). Two more points would have made 3 stars. Invented demo data.

::fig sliptapage
`,
    figs: {
      docs: {
        kind: "page",
        caption:
          "**Quality · Documents**: id, version, owner, review date and who has read the current version. Open the review live.",
        render: () => (
          <PageFig
            page="quality"
            view="docs"
            role="lead"
            live={[{ label: "Review LAB-SOP-010", ask: { kind: "sopreview", id: "LAB-SOP-010" } }]}
          />
        ),
      },
      staff: {
        kind: "page",
        caption:
          "**Quality · Staff and audits**: competency methods per person, and the audit plan. Record one live.",
        render: () => (
          <PageFig
            page="quality"
            view="staff"
            role="lead"
            live={[
              {
                label: "Competency for Denis Opio",
                ask: { kind: "competency", name: "Denis Opio" },
              },
            ]}
          />
        ),
      },
      bedside: {
        kind: "page",
        caption: "**Quality · Bedside**: point-of-care devices and their checks.",
        render: () => <PageFig page="quality" view="bedside" />,
      },
      inputs: {
        kind: "table",
        caption: "The ten inputs of a management review, ISO 15189:2022 8.9.2 a to j.",
        render: () => (
          <DataRows
            label="Management review inputs"
            head={["", "Input"]}
            rows={MR_KEYS.map((k) => [k, MR_INPUTS[k]])}
          />
        ),
      },
      mgmt: {
        kind: "page",
        caption:
          "**Quality · Management**: the review's inputs, their evaluations and actions. Evaluate input c live (lead).",
        render: () => (
          <PageFig
            page="quality"
            view="mgmt"
            role="lead"
            live={[
              { label: "Evaluate input c", ask: { kind: "mrinput", key: "c" } },
              { label: "Evaluate input h", ask: { kind: "mrinput", key: "h" } },
            ]}
          />
        ),
      },
      sections: {
        kind: "table",
        caption:
          "SLIPTA checklist v2:2015: the 12 sections, their points, and the demo's invented internal audit score.",
        render: () => (
          <LabFigure hue="plum">
            <SliptaDemo />
          </LabFigure>
        ),
      },
      stars: {
        kind: "table",
        caption: "SLIPTA star bands: the lowest score of each band.",
        render: () => (
          <DataRows
            label="Star bands"
            head={["Stars", "From (points)", "Percent"]}
            rows={SLIPTA_STARS.map((b) => [String(b.stars), String(b.from), b.pct])}
          />
        ),
      },
      sliptapage: {
        kind: "page",
        caption: "**Quality · Management**, the SLIPTA panel. Record a section's score live.",
        render: () => (
          <PageFig
            page="quality"
            view="mgmt"
            role="lead"
            live={[
              { label: "Score section 8, Process control", ask: { kind: "slipta", section: 8 } },
            ]}
          />
        ),
      },
    },
  },
];
