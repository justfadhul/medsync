/**
 * The Tether Labs Manual, part four continued: a failed run and what follows; new control lots, targets and
 * review; kit controls for qualitative tests.
 */
import type { Chapter } from "./lab-manual-parts";

import { PageFig } from "./lab-manual-figs";
import { Arrow, Node, Svg } from "./lab-manual-parts";

const PART = "Part IV · Quality";

function FailLoop() {
  return (
    <Svg
      w={760}
      h={260}
      label="What happens when a QC run fails. The run is rejected and the test's results are held. Find the cause, fix it, and rerun both levels. A passing rerun lifts the hold. Then look back at results released since the last good run and decide whether any must be recalled or amended. A failed rerun goes back to finding the cause."
    >
      {(m) => (
        <>
          <Node x={10} y={100} w={120} h={50} title="Run rejected" sub="Rule broken" strong />
          <Node x={170} y={100} w={130} h={50} title="Results held" sub="QC gate: Waiting" />
          <Node x={340} y={100} w={130} h={50} title="Find the cause" sub="Cause class, actions" />
          <Node x={510} y={100} w={110} h={50} title="Rerun" sub="Both levels" />
          <Node x={650} y={30} w={100} h={50} title="Hold lifts" sub="Rerun passed" strong />
          <Node x={630} y={190} w={120} h={50} title="Look-back" sub="Since the last good run" />
          <Node x={340} y={200} w={160} h={44} title="Nonconformity" sub="NC raised with the run" />
          <Arrow d="M130 125 L168 125" marker={m} />
          <Arrow d="M300 125 L338 125" marker={m} />
          <Arrow d="M470 125 L508 125" marker={m} />
          <Arrow d="M620 112 L660 82" marker={m} label="passed" lx={672} ly={118} />
          <Arrow
            d="M565 100 C 565 50 420 50 405 98"
            marker={m}
            dash
            label="failed again"
            lx={490}
            ly={50}
          />
          <Arrow d="M700 80 L700 188" marker={m} />
          <Arrow d="M70 150 C 70 220 200 222 338 222" marker={m} dash />
        </>
      )}
    </Svg>
  );
}

function Crossover() {
  return (
    <Svg
      w={760}
      h={220}
      label="Changing control lots. The new lot is run beside the old one for at least 20 values over 20 to 30 days, unjudged. Its target is set from those values: mean, SD and CV. Before 20 values, a provisional target may be used: the new lot's mean with the old lot's CV. Then the new lot replaces the old one."
    >
      {(m) => (
        <>
          <Node x={10} y={80} w={140} h={50} title="New lot arrives" sub="Lead accepts it" />
          <Node
            x={190}
            y={80}
            w={170}
            h={50}
            title="Crossover"
            sub="Run beside the old lot"
            strong
          />
          <Node x={400} y={20} w={170} h={50} title="Provisional target" sub="New mean, old CV" />
          <Node x={400} y={140} w={170} h={50} title="Set the target" sub="20 values or more" />
          <Node
            x={610}
            y={80}
            w={140}
            h={50}
            title="New lot in use"
            sub="Judged by the rules"
            strong
          />
          <Arrow d="M150 105 L188 105" marker={m} />
          <Arrow d="M360 95 L398 50" marker={m} label="under 20" lx={365} ly={62} />
          <Arrow d="M360 115 L398 160" marker={m} label="20 or more" lx={360} ly={158} />
          <Arrow d="M570 45 L608 95" marker={m} />
          <Arrow d="M570 165 L608 115" marker={m} />
        </>
      )}
    </Svg>
  );
}

export const CH20: Chapter[] = [
  {
    id: "qc-fail",
    n: "20",
    title: "Quality IV: when a run fails",
    part: PART,
    body: `
A rejected run is not a disaster. It is QC doing its job: the laboratory found out before a patient did. What matters is what happens next, and in what order.

::fig loop

## The run is rejected and the results are held {#held}

When a run breaks a rejecting rule, the desk marks it **Failed**, records the rule that fired and what it means, in words, and **holds** every result of that test. On the bench, the QC gate of each held specimen reads "To follow: held for quality control", and Release names it. The run dialog counts how many results are held, and the Quality page's Today view puts the failed plan at the top.

> rule: While QC is failed and not fixed, results of that test are not released. The only exception is the laboratory lead's override for one result, with a reason (Chapter 9).

> why: ISO 15189:2022 7.3.7.2 g: when the QC acceptability criteria are not met, the laboratory prevents the release of patient results, and re-examines them after correction. If the run failed, the laboratory cannot say which patient results are right.

## A nonconformity is raised {#nc}

A failed run raises a nonconformity (NC-) with the run, as a **QC run rejected**, in the testing phase. It is where the cause, the actions and the look-back are recorded, and where the lead checks later that the fix worked (Chapter 25). In the demo, NC-0014 is this morning's ionised calcium.

## Find the cause {#cause}

Do not rerun the same controls and hope. A rerun that passes by chance hides the fault. Think first, using the rule that fired.

- A **random-error rule** (1-3s, R-4s) points to something in this run: the control vial (wrong level, not mixed, left warm, expired), a bubble, a clot, a probe, a pipetting slip.
- A **systematic-error rule** (2-2s, 4-1s, 10-x) points to something that moved: calibration, a reagent lot or bottle, a deteriorating control, a temperature.

**Fix and rerun** asks for the cause class from a fixed list: calibration drift, reagent lot or deterioration, control vial or storage, analyser fault, pipetting or handling, or random error with nothing found. Then what was done: recalibrated, new control vial opened, fresh reagent loaded, maintenance done, maker called. And a note.

::fig fix

## Rerun {#rerun}

Rerun both levels after the fix. The rerun is judged by the same rules as any run, with one difference: the across-run rules start again, because a rejected run is not counted.

- If the rerun **passes**, the hold lifts and the held results can go through the gates again.
- If it **fails**, the cause was not found. Go back to step 3. Do not keep rerunning.

## Look back {#lookback}

The fault may have started before this morning. **Look-back** asks: which results of this test were released since the last good QC run, and could any of them be wrong? The laboratory lead decides, with the cause in mind, whether to re-examine retained specimens, amend released results, and tell the clinicians. The decision is recorded on the nonconformity.

> safety: A look-back is the step most often skipped, because the run is fixed and the bench is busy. But a patient who received a wrong potassium yesterday is the one who may be harmed. ISO 15189:2022 7.5 asks the laboratory to evaluate the impact of nonconforming work on results already released.

::fig lookback
`,
    figs: {
      loop: {
        kind: "diagram",
        caption:
          "What happens when a QC run fails, in order. A failed rerun goes back to the cause.",
        render: () => <FailLoop />,
      },
      fix: {
        kind: "page",
        caption:
          "**Quality · Today**: the ionised calcium run failed on 2-2s this morning and its results are held. Open **Fix and rerun** live, choose a cause, type the rerun values and watch the rule check judge them.",
        render: () => (
          <PageFig
            page="quality"
            view="today"
            live={[
              { label: "Fix and rerun the ionised calcium", ask: { kind: "qcfix", id: "qp-ca-0" } },
              { label: "Record a QC run", ask: { kind: "qcrun", plan: "qp-ldh" } },
            ]}
          />
        ),
      },
      lookback: {
        kind: "page",
        caption:
          "**Quality · Nonconformities** with NC-0014 open. Record its cause or its look-back live.",
        render: () => (
          <PageFig
            page="quality"
            view="nc|NC-0014"
            role="lead"
            live={[
              { label: "Record the cause of NC-0014", ask: { kind: "nccause", id: "NC-0014" } },
              { label: "Look-back for NC-0014", ask: { kind: "lookback", id: "NC-0014" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "qc-lots",
    n: "21",
    title: "Quality V: new control lots, targets and review",
    part: PART,
    body: `
Every control lot runs out. When it does, the new lot has a different value, and the laboratory must learn it before the new lot can judge anything. This is one of the commonest sources of false QC failures, and of false QC passes.

::fig cross

## Accepting a new lot {#accept}

**New control lot** records the lot number and its use-by date. It asks you to confirm that the change is not on the same day as a reagent or calibrator change.

> why: ISO 15189:2022 7.3.7.2 a 2 asks laboratories to avoid changing the control lot on the day the reagent or calibrator lot changes. If both change on one day and QC moves, you cannot tell which caused it.

## Crossover {#crossover}

The new lot is run **beside** the old one, every run, for a period. The old lot judges the run; the new lot's values are logged beside it, unjudged. WHO's LQMS handbook (7-3) asks for at least **20 values over 20 to 30 days**. Westgard's guidance is the same idea: run the new lot in parallel for two to four weeks.

## Setting the target {#target}

**Set the target** takes the new lot's values and works out the mean, SD and CV (Chapter 17), counting values beyond 3 SD of the set. It refuses a target when there are more than two such outliers.

### A provisional target {#provisional}

Waiting 20 days without a target is not always possible. With fewer than 20 values, the desk allows a **provisional target**: the new lot's mean so far, with an SD worked out from the **old lot's CV** (old CV × new mean), as Westgard suggests. The plan shows **Provisional target** until the full target is set. In the demo, phosphate runs on a provisional target, with a crossover to lot CM-0502 under way.

### Worked: a provisional target {#provworked}

Invented numbers, to show the arithmetic only. The old lot's level 1 ran with a CV of 4.4 %. The new lot's first five values have a mean of 0.90 mmol/L. The provisional SD is the old CV applied to the new mean: 4.4 % × 0.90 = 0.0396, about 0.04 mmol/L. The new lot is then judged against 0.90 ± 0.04 for 1 SD, ± 0.08 for 2 SD, ± 0.12 for 3 SD, until 20 values allow a target of its own.

Why the old CV and not the new values' own SD? Five values give a very unreliable SD: by chance it may come out half or twice the true one, and the rules would then reject good runs or pass bad ones. The method's precision does not change when the control lot does, so the old CV is the better guess.

> rule: A provisional target is temporary. Replace it with a target from at least 20 values as soon as they exist.

::fig target

## Reviewing QC data {#review}

ISO 15189:2022 7.3.7.2 f asks that QC data are reviewed at regular intervals, to find trends that no single rule catches. **Review QC data** lets the lead select plans and record a review with a note; the plan then shows "Reviewed" with the date and name.

What to look for in a review:

- the CV this month compared with last month: is the analyser getting less precise?
- the mean of the accepted runs compared with the target: is there a small, steady bias?
- warnings: are 1-2s warnings clustering on one level or one side?
- the failed runs and their causes: is the same cause coming back?

## The expiry window {#expiry}

Controls and kits expire. The **Kits and lots** view lists every lot in use with its use-by date and the days left, and flags those that are expired or will expire within the window the lead sets (30 days in the demo).

::fig expiry
`,
    figs: {
      cross: {
        kind: "diagram",
        caption:
          "Changing control lots: crossover, then a target from 20 values or more, or a provisional target until then.",
        render: () => <Crossover />,
      },
      target: {
        kind: "page",
        caption:
          "**Quality · Internal QC**, phosphate open: provisional target, crossover to lot CM-0502. Set the target, accept a new lot, or review QC data live (as the lead).",
        render: () => (
          <PageFig
            page="quality"
            view="iqc|qp-po4"
            role="lead"
            live={[
              { label: "Set the target for phosphate", ask: { kind: "qctarget", plan: "qp-po4" } },
              { label: "New control lot for magnesium", ask: { kind: "qclot", plan: "qp-mg" } },
              {
                label: "Review QC data",
                ask: { kind: "qcreview", ids: ["qp-mg", "qp-po4", "qp-ldh"] },
              },
            ]}
          />
        ),
      },
      expiry: {
        kind: "page",
        caption:
          "**Quality · Kits and lots**: every lot in use, its use-by date and days left. Set the expiry window live (lead).",
        render: () => (
          <PageFig
            page="quality"
            view="kits"
            role="lead"
            live={[{ label: "Set the expiry window", ask: { kind: "expirywin" } }]}
          />
        ),
      },
    },
  },
  {
    id: "qc-kits",
    n: "22",
    title: "Quality VI: kit controls for rapid and manual tests",
    part: PART,
    body: `
Not every test gives a number. An HIV rapid test, a syphilis rapid test, a hepatitis B surface antigen test and a malaria rapid diagnostic test give a word: reactive or non-reactive, positive or negative. A malaria smear is read by eye. Levey-Jennings charts and Westgard rules do not apply. These tests still need quality control, and it is simpler but stricter.

## Positive and negative controls {#controls}

Each kit lot is checked with a **positive control**, which must read positive (reactive), and a **negative control**, which must read negative (non-reactive). For the malaria smear, the "kit" is the stain lot, checked with known positive and negative slides. A control that reads wrong, or a test strip that is **invalid** (no control line), fails the lot.

The desk carries kit controls for five tests: HIV, hepatitis B surface antigen (HBsAg), syphilis, the malaria RDT and the malaria smear. A control reads **Reactive**, **Non-reactive** or **Invalid (no control line)**; on the smear, **Parasites seen**, **No parasites seen** or **Stain unreadable**.

## Per lot, per day {#perlot}

> rule: Kit controls are run on **each kit lot in use, each day**, before patients. A lot that has not been controlled today shows **Not run today**; a lot whose controls failed shows **Control failed, held**, and every result of that test waits.

> why: A rapid test kit can fail from heat in transport or storage, or be a bad lot. Two strips a day per lot are cheap; a false non-reactive HIV result is not.

On the bench, the QC gate of a manual-bench test reads the kit state: "Kit controls passed today", or "Kit controls not run today on 1 of 3 lots", or held.

> owner: Whether a lot that is "not yet run" today should block release, or only warn as it does now, is an owner decision. See Appendix G.

## HIV and the national algorithm {#hiv}

HIV testing in Uganda follows a national serial algorithm: a screening test, a confirmatory test for reactive screens, and a tie-breaker for discordant results. The demo carries three HIV kits as **Test 1 (screening)**, **Test 2 (confirmatory)** and **Test 3 (tie-breaker)**, never by brand. Each kit lot is controlled on its own.

> owner: Which kits fill the three places in the algorithm is set nationally and changes; the desk names no brand. See Appendix G.

::fig kits

## Running kit controls well {#well}

A kit control only tells you something if it is run the way patient tests are run.

1. Use the control material the kit's instructions name, or the laboratory's own known positive and negative material, stored as its instructions say.
2. Run the controls on a device from the same kit lot as the patients' tests, at the same bench, by a person who does that test.
3. Read at the time the kit's instructions give. A strip read too early can miss a faint line; a strip read too late can show a line that means nothing.
4. Record what you saw, not what you expected. A faint line on the positive control is still a reading; write it, and if the instructions call it valid, it passes.
5. If a control reads wrong, do not record patients on that lot. Take a new device and repeat once; if it fails again, the lot is held.

> why: Most failures of rapid tests in the field come from heat during transport and storage, and from reading outside the reading window. Kit controls catch the first; reading discipline prevents the second.

> safety: A rapid test result goes to a patient who may start lifelong treatment on it. The national algorithm, not one test, decides a diagnosis; the laboratory's part is to make each test in it trustworthy.

## Recording kit controls {#record}

**Record kit controls** picks the lot and records the positive and the negative control's reading. A failing reading holds the test straight away. **New kit lot** brings a lot into use, or replaces one, with its use-by date.

> tip: When a kit lot fails its controls, do not keep testing on it. Take a new lot, control it, and record the failed lot as retired with the reason. If a second lot of the same kit fails, suspect storage, and raise a nonconformity.
`,
    figs: {
      kits: {
        kind: "page",
        caption:
          "**Quality · Kits and lots**: the syphilis kit lot failed its controls this morning and its results are held; the malaria RDT lot has not been controlled today. Record kit controls or bring in a new kit lot live.",
        render: () => (
          <PageFig
            page="quality"
            view="kits"
            live={[
              { label: "Record kit controls", ask: { kind: "kitrun" } },
              {
                label: "New kit lot (syphilis)",
                ask: { kind: "kitlot", test: "syph", replace: "k-syp" },
              },
            ]}
          />
        ),
      },
    },
  },
];
