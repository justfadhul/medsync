/**
 * The Tether Labs Manual, part two continued: receiving at the bench, loading and entering, verification and the
 * release gates.
 */
import type { LabState } from "./lab-data";
import type { Chapter } from "./lab-manual-parts";

import { CANNOT_WORD, CHECK_WORD, DELTA_WORD, REJECT_WORD } from "./lab-data";
import { PageFig, SpecLine, SpecPart } from "./lab-manual-figs";
import { Arrow, DataRows, LabFigure, Node, Svg } from "./lab-manual-parts";
import { Gates } from "./lab-workspace";

const PART = "Part II · A specimen's journey";

const words = (w: Record<string, string>) => Object.values(w).join(" · ");

function GateDiagram() {
  const gates: [string, string][] = [
    ["Units", "fixed by the test"],
    ["QC", "passed, not held"],
    ["Delta", "decided, if it fired"],
    ["Critical", "marked, call planned"],
    ["Equipment", "in date, not held"],
    ["Authorised", "on the instrument"],
    ["Paper", "checked, if from a form"],
  ];
  return (
    <Svg
      w={760}
      h={250}
      label="The release gates. A verified result passes seven gates in turn: units, QC, delta, critical, equipment, authorised, and paper when it came from a downtime form. Any gate not clear stops release and says why; only the lead can override the QC and equipment holds, with a reason."
    >
      {(m) => (
        <>
          <Node x={8} y={98} w={92} h={50} title="Verified" sub="To release" />
          {gates.map(([t, s], i) => (
            <Node key={t} x={118 + i * 88} y={98} w={80} h={50} title={t} sub={s} />
          ))}
          <Node x={118 + 7 * 88 - 8} y={98} w={22} h={50} title="" />
          {gates.map((_, i) => (
            <Arrow
              key={i}
              d={`M${i === 0 ? 100 : 118 + (i - 1) * 88 + 80} 123 L${118 + i * 88 - 2} 123`}
              marker={m}
            />
          ))}
          <Arrow d={`M${118 + 6 * 88 + 80} 123 L${118 + 7 * 88 - 10} 123`} marker={m} />
          <text
            x={735}
            y={92}
            textAnchor="middle"
            className="fill-current"
            style={{ fontSize: 12, fontWeight: 600 }}
          >
            Release
          </text>
          <text
            x={380}
            y={40}
            textAnchor="middle"
            className="fill-tk-ink-3"
            style={{ fontSize: 10.5 }}
          >
            Every gate must read Clear. The first one Waiting names itself on the Release button.
          </text>
          <Arrow d="M246 150 L246 200" marker={m} dash />
          <Arrow d="M510 150 L510 200" marker={m} dash />
          <Node
            x={170}
            y={200}
            w={150}
            h={40}
            title="Override the QC hold"
            sub="Lead only, with a reason"
          />
          <Node
            x={420}
            y={200}
            w={180}
            h={40}
            title="Override the equipment hold"
            sub="Lead only, with a reason"
          />
          <text
            x={650}
            y={225}
            textAnchor="middle"
            className="fill-tk-ink-3"
            style={{ fontSize: 10.5 }}
          >
            No other gate can be overridden.
          </text>
        </>
      )}
    </Svg>
  );
}

function GatesFig({
  id,
  role,
  prep,
}: {
  id: string;
  role?: "tech" | "lead";
  prep?: (d: LabState) => void;
}) {
  return (
    <LabFigure role={role} prep={prep}>
      <SpecLine id={id} />
      <SpecPart id={id} render={(sp) => <Gates sp={sp} />} />
    </LabFigure>
  );
}

function ThreeGates() {
  return (
    <div className="grid min-w-0 gap-3 @3xl:grid-cols-3">
      <GatesFig id="LB-4104" />
      <GatesFig id="LB-4106" />
      <GatesFig id="LB-4061" />
    </div>
  );
}

function WordsTable() {
  return (
    <DataRows
      label="Word lists"
      head={["List", "Words"]}
      rows={[
        ["Rejection reasons", words(REJECT_WORD)],
        ["How a critical was checked", words(CHECK_WORD)],
        ["Why it could not be checked", words(CANNOT_WORD)],
        ["Delta decisions", words(DELTA_WORD)],
      ]}
    />
  );
}

/** For the delta figure only: the demo fires a delta on LB-4107 so the dialog can be shown. No delta limit is set. */
const fireDelta = (d: LabState) => {
  const sp = d.specs.find((x) => x.id === "LB-4107");
  if (sp) sp.delta = { prev: "126", prevAt: "Tuesday 8 December" };
};

export const CH07: Chapter[] = [
  {
    id: "receive",
    n: "7",
    title: "Receiving and rejecting specimens",
    part: PART,
    body: `
Receipt is the moment the laboratory takes responsibility for a specimen. Before it, the specimen belongs to the ward. After it, the laboratory owns it: its turnaround clock is running, and if it is lost or spoilt, the laboratory must answer for it. So receipt is a deliberate act with a check, not a scan in passing.

## Receiving {#receiving}

On the Bench, the **To receive** tab lists every specimen that has been collected but not yet received, urgent and late first. **Receive a specimen** (or a scan of the label) opens the receive dialog.

1. **Scan or pick the specimen.** The dialog shows the patient, the test, who collected it and when, and how long it has waited.
2. **Tick "The label matches the request: name, number and test."** Read the label. Do not assume.
3. **If it is high risk**, the dialog says so and asks you to tick "Procedure followed": open it in the safety cabinet and follow the signed high-risk procedure.
4. **If it waited more than 60 minutes**, the dialog asks why it is received late: held at the ward, came with the next round, waited for a porter, or another reason. The button then reads **Receive anyway**.
5. **Receive.** The turnaround clock starts. The specimen moves to **Received**.

The dialog also shows, at the side, any specimen for the **same patient and test** already on the bench. A second specimen may be a planned repeat, or a duplicate request that wastes reagent, or a sign that one of the two is somebody else's blood. You decide; the desk makes sure you see it.

> tip: A receipt can be undone for 5 minutes, from the note at the top of the Bench. After that, a specimen received by mistake is rejected with a reason, so the record shows what happened.

::fig receive

> why: The turnaround time the laboratory reports is from receipt to release, because that is the part the laboratory controls. The wait before receipt is real for the patient, so the desk keeps it too and asks why when it is long. A pattern of "waited for a porter" is a finding for the management review, not a personal failing at the window.

## Rejecting {#rejecting}

A specimen that cannot give a trustworthy result is rejected, not tested. **Reject specimen** asks for the reason from a fixed list, and the ward sees the reason and is asked for a new sample. The side of the dialog shows how many specimens the same ward has had rejected today, and any other open specimens for the same patient, so a pattern is visible at the moment it matters.

::fig reasons

| Reason | What it usually means | What the ward is asked |
| --- | --- | --- |
| Haemolysed | Red cells burst: often a small needle, a hard pull, or shaking. Potassium, LDH and others read falsely high. | A new sample, drawn gently. |
| Clotted | An anticoagulated tube clotted: not mixed, or underfilled. Counts are wrong. | A new sample, mixed by inversion. |
| Insufficient | Not enough for the tests asked, or the tube not filled to its mark. | A new sample, filled to the mark. |
| Unlabelled or mislabelled | No label, or the label does not match the request. | A new sample, labelled at the bedside. |
| Wrong container | Not the tube the test needs. | A new sample in the right tube. |
| Delayed | Past its age limit, or held too long. | A new sample, sent straight away. |
| Possible wrong sample (delta check) | The result does not fit this patient's last result, and the ward could not confirm it. | A new sample, with identity confirmed. |

> rule: An unlabelled or mislabelled specimen is never relabelled in the laboratory. A specimen that cannot be replaced (a cerebrospinal fluid, a biopsy) is a decision for the laboratory lead and the requesting clinician together, recorded with a reason. The desk records the reason; it does not make the exception.

> why: Relabelling in the laboratory means somebody who did not see the patient decides whose blood it is. It is the single most dangerous shortcut in a laboratory.

::fig reject
`,
    figs: {
      receive: {
        kind: "page",
        caption:
          "**Bench · To receive.** Receive the urgent ionised calcium (LB-4121), or the reticulocyte count that waited 260 minutes (LB-4203), which asks why it is late and reads **Receive anyway**.",
        render: () => (
          <PageFig
            page="bench"
            view="to_receive"
            live={[
              { label: "Receive LB-4121", ask: { kind: "receive", id: "LB-4121" } },
              { label: "Receive LB-4203 (late)", ask: { kind: "receive", id: "LB-4203" } },
              { label: "Receive LB-4120 (high risk)", ask: { kind: "receive", id: "LB-4120" } },
            ]}
          />
        ),
      },
      reasons: {
        kind: "table",
        caption: "The fixed word lists the bench uses, read from the desk.",
        render: () => <WordsTable />,
      },
      reject: {
        kind: "page",
        caption:
          "**Bench · Rejected**: four specimens rejected today, each with its reason. Open the reject dialog for a waiting specimen with the live button.",
        render: () => (
          <PageFig
            page="bench"
            view="rejected"
            live={[{ label: "Reject LB-4122", ask: { kind: "reject", id: "LB-4122" } }]}
          />
        ),
      },
    },
  },
  {
    id: "enter",
    n: "8",
    title: "Loading the analyser and entering results",
    part: PART,
    body: `
Once received, a specimen waits to be tested. On an analyser that means loading it into a run; on the manual bench (a malaria smear, a rapid test, a packed cell volume) it means doing the test by hand. Either way, a result comes back and is entered.

## Loading {#load}

The **Received** tab lists what is waiting. **Put on the analyser** moves one specimen, or all of them in one go, to **On the analyser**. The analyser keeps its own run list; the desk keeps the time each specimen went on and who put it there.

The desk will not let you load a test onto an instrument you are not authorised on (Chapter 27). It says so in words: "Sarah Nabirye is not authorised on …".

::fig load

## Entering a result {#entry}

When the run ends, the result is entered against the specimen. In a connected laboratory the analyser's interface fills it in; in the demo it is typed. The entry is a small table: one line per result, with the unit fixed by the test, the reference range for this patient's age and sex, a flag, and the last result this patient had, with its date.

> rule: Type the result exactly as the analyser prints it, in the test's own unit and with the test's own number of decimals. The desk refuses anything else and says how: "Type it with 2 decimals."

> why: A unit the person can change is a unit the person can get wrong. Every test in the menu has one fixed unit, and results are never converted on entry. Decimals are fixed for the same reason: "0.8" typed for "0.80" might be a typing slip, or might be an analyser that printed fewer figures; the desk makes you look.

Some tests give words, not numbers: a malaria smear, an HIV rapid test, a urinalysis colour. For these the entry offers only the test's own list of words. You cannot type "neg" or "+ve".

::fig entry

### When a result is beyond a critical limit {#crit-entry}

If a value is beyond the critical limit for its test, the desk will not save it as an ordinary preliminary result. The **Save preliminary** button says why: "Phosphate is beyond the critical limit: mark it critical." Use **Mark critical and save**, and say how the value was checked.

| How it was checked | Meaning |
| --- | --- |
| Repeated on the same specimen | Run again; the repeat agreed. |
| Checked, not repeated | Checked by other means (the specimen, the label, the analyser flags, the history) but not rerun. |
| Could not check | Not possible to check, with the reason: not enough sample, analyser down, no reagent, or another reason. |

You can also mark a result critical that is inside the limits, when you judge that the doctor must hear it now. Chapter 12 covers what happens next.

> safety: Do not delay a critical result to repeat it when the patient may be harmed by the wait. "Checked, not repeated" exists for that reason. The Royal College of Pathologists' guidance (G158) says the same: the purpose of the critical limit is speed.

### A comment for the report {#comment}

A short comment can go on the report: for example, "Sample slightly haemolysed; potassium may be falsely raised." Comments are for facts about the specimen or the test, not for clinical advice.

## Preliminary {#prelim}

**Save preliminary** stores the result as preliminary and moves the specimen to **To verify**. A preliminary result is not yet visible to the ward. It waits for a second look.
`,
    figs: {
      load: {
        kind: "page",
        caption:
          "**Bench · Received**: seven specimens waiting. Put them all on the analyser in one go with the live button.",
        render: () => (
          <PageFig
            page="bench"
            view="received"
            live={[
              {
                label: "Put all received on the analyser",
                ask: {
                  kind: "load",
                  ids: [
                    "LB-4119",
                    "LB-4126",
                    "LB-4127",
                    "LB-4128",
                    "LB-4129",
                    "LB-4130",
                    "LB-4079",
                  ],
                },
              },
            ]}
          />
        ),
      },
      entry: {
        kind: "page",
        caption:
          "**Bench · On the analyser**, with the phosphate for LB-4112 open. Type a value in the entry table: try 0.8 (refused: two decimals), then a value beyond the critical limit, and watch Save preliminary explain itself.",
        render: () => <PageFig page="bench" view="analyser|LB-4112" />,
      },
    },
  },
  {
    id: "release",
    n: "9",
    title: "Verification and the release gates",
    part: PART,
    body: `
A result leaves the laboratory once. After that, a doctor may act on it within minutes. So the desk puts two barriers between entry and the ward: a second person's look, and a set of gates that check everything that must be true.

## Verification {#verify}

**Verify** asks a second person to read what was typed against the analyser print. If it matches, the result moves to **To release**. If not, it is sent back to **On the analyser** with the reason: a typing error, decimals not as printed, the wrong specimen or line, a print too unclear to read (rerun), or another reason.

> rule: The person who typed a result does not verify it. The desk says: "You typed this result: a second person verifies it."

> why: Transcription errors are among the commonest laboratory errors, and the person who made one is the person least likely to see it. A second reader catches what the first one reads as they meant to type it.

::fig verify

## The release gates {#gates}

When a verified result is ready to release, the desk checks it against every gate under **Before release**. Each gate says **Clear** or **Waiting**, with a line of words saying why.

::fig gatediagram

| Gate | Clear when | Waiting when |
| --- | --- | --- |
| Units | Always: the unit is fixed by the test, or the result is a word from the test's own list. | Never. The gate is there so the snapshot records the unit. |
| QC | QC for the test passed today and is not held; for a kit test, the kit's controls passed for this lot today. | QC failed and the run is not fixed: "To follow: held for quality control." |
| Delta | No signed delta rule fired, or it fired and someone decided. | The signed rule fired: decide first. |
| Critical | Every value is inside the signed critical limits, or the result is marked critical. | A value is beyond a critical limit and is not marked: mark it critical to phone it. |
| Equipment | The instrument's maintenance, calibration and temperature are in date, and it is not held. | The instrument is held, with the reason. |
| Authorised | The person releasing is authorised on the instrument, or none is needed. | They are not: an authorised user releases. |
| Paper | Only for results entered from a downtime form: a second person checked the entry against the paper. | Not yet checked, or it does not match. |

The **Release** button names the first gate that is waiting. For example: "QC: To follow: held for quality control."

::fig gates

> rule: Only two holds can be overridden: QC and equipment. Only the laboratory lead can override them, for one result at a time, with a recorded reason. The override is printed in the release snapshot and stays in the audit trail.

> why: A failed QC run means the laboratory does not know whether the analyser is telling the truth. Releasing on it should be rare, deliberate and owned by one accountable person, and it must be visible afterwards. For example: a calcium on a patient in theatre, when the run failed on a high control and the patient's value is normal and fits the clinical picture. That is the lead's call, not the bench's.

::fig override

## The delta check {#delta}

A delta check compares a result with the same patient's last one. A large change may be real (the patient was transfused, dialysed or treated), or it may mean the specimen is somebody else's. When a signed delta rule fires, release waits until someone decides, with a note, from a fixed list.

> owner: No delta limit is set in the demo, so delta checks are off. The desk carries the machinery; the limits per test are the hospital's to set and the CSO's to sign. The figure below forces a delta to fire on one specimen so you can see the dialog.

::fig delta

If the decision is "Wrong sample confirmed (mislabel)", the specimen is rejected as a possible wrong sample and a new one is asked for.

## Release {#releasing}

**Release** (or **Release and alert** for a critical result) does four things at once.

1. **It snapshots** the unit, the reference range, the flag, the control lots and the QC state at that moment, so the report shows exactly what was true when the result left the laboratory, even if a range changes next month.
2. **It sends** the result to the ward inbox and the patient's record. The doctor sees it now; the patient sees it after review, by the channels they agreed to (Chapter 10).
3. **For a critical result, it raises an alert** to the person who ordered it, which escalates on the signed response time (Chapter 12).
4. **It writes** the release to the audit trail, with the person and the time.

::fig releasefig

## Amending a released result {#amend}

A released result that turns out wrong is amended, never deleted. **Amend** records the new value and the reason. The old value stays on the record, struck through, and the ward is told. The report shows **Amended**.

> safety: Amend means a doctor may already have acted on the old value. The desk tells the ward; you should also phone if the change could alter care.
`,
    figs: {
      verify: {
        kind: "page",
        caption:
          "**Bench · To verify**, with LB-4110 open. Verify it live: as Sarah Nabirye you can verify it, because Denis Opio typed it.",
        render: () => (
          <PageFig
            page="bench"
            view="verify|LB-4110"
            live={[{ label: "Verify LB-4110", ask: { kind: "verify", id: "LB-4110" } }]}
          />
        ),
      },
      gatediagram: {
        kind: "diagram",
        caption:
          "The release gates in order. Every gate must be clear. Only the QC and equipment holds can be overridden, only by the lead, with a reason.",
        render: () => <GateDiagram />,
      },
      gates: {
        kind: "part",
        caption:
          "**Before release** on three demo specimens: a magnesium with every gate clear (LB-4104); an ionised calcium held because its QC failed this morning (LB-4106); and a creatine kinase typed in from a downtime paper form, waiting for the paper check (LB-4061).",
        render: () => <ThreeGates />,
      },
      override: {
        kind: "page",
        caption:
          "**Bench · To release** as the laboratory lead, with the held ionised calcium open. Open the override dialog live and read what it asks for.",
        render: () => (
          <PageFig
            page="bench"
            view="release|LB-4106"
            role="lead"
            live={[
              {
                label: "Override the QC hold on LB-4106",
                ask: { kind: "override", id: "LB-4106" },
              },
            ]}
          />
        ),
      },
      delta: {
        kind: "page",
        caption:
          "A delta check, forced to fire on LB-4107 for this figure only (no delta limit is set in the demo). Open the decision dialog live.",
        render: () => (
          <PageFig
            page="bench"
            view="release|LB-4107"
            prep={fireDelta}
            live={[{ label: "Decide the delta on LB-4107", ask: { kind: "delta", id: "LB-4107" } }]}
          />
        ),
      },
      releasefig: {
        kind: "page",
        caption:
          "Release, live. LB-4104 (magnesium) releases normally; LB-4105 (a full blood count marked critical) reads **Release and alert**. After release, try **Amend** on a released result.",
        render: () => (
          <PageFig
            page="bench"
            view="release|LB-4105"
            live={[
              { label: "Release LB-4104", ask: { kind: "release", id: "LB-4104" } },
              { label: "Release and alert LB-4105", ask: { kind: "release", id: "LB-4105" } },
              { label: "Amend LB-4096", ask: { kind: "amend", id: "LB-4096" } },
            ]}
          />
        ),
      },
    },
  },
];
