/**
 * The Tether Labs Manual, part two: the life of a specimen and its numbers, the lab request form, and ward orders.
 */
import type { Chapter } from "./lab-manual-parts";

import { Label } from "@/components/tether-kit";
import { REJECT_WORD } from "./lab-data";
import { PageFig } from "./lab-manual-figs";
import { Arrow, DataRows, LabFigure, Node, Svg } from "./lab-manual-parts";
import { AGE_LIMIT, CRITERIA } from "./lab-orders-data";
import { LabelMock } from "./lab-orders-parts";
import { RequestPaperForm } from "./lab-request-print";

const PART = "Part II · A specimen's journey";

const STEPS: [string, string][] = [
  ["Request", "Ward orders"],
  ["Collect", "Label, round"],
  ["Receive", "Bench · reception"],
  ["Load", "Analyser run"],
  ["Enter", "Typed or from LIS"],
  ["Verify", "A second look"],
  ["Release", "The gates"],
  ["Report", "Ward, app, SMS"],
  ["Store", "Rack, box"],
  ["Dispose", "Signed off"],
];

function Lifecycle() {
  const w = 128;
  const gap = 22;
  const x = (i: number) => 14 + (i % 5) * (w + gap);
  const y = (i: number) => (i < 5 ? 30 : 150);
  return (
    <Svg
      w={760}
      h={262}
      label="The life of a specimen in ten steps: request, collect, receive, load, enter, verify, release, report, store, dispose. Rejection can happen at receipt or later; a rejected specimen asks the ward for a new one."
    >
      {(m) => (
        <>
          {STEPS.map(([t, s], i) => (
            <Node
              key={t}
              x={x(i)}
              y={y(i)}
              w={w}
              h={50}
              title={`${i + 1}. ${t}`}
              sub={s}
              strong={i === 6}
            />
          ))}
          {STEPS.slice(0, 4).map((_, i) => (
            <Arrow
              key={i}
              d={`M${x(i) + w} ${y(i) + 25} L${x(i + 1) - 2} ${y(i + 1) + 25}`}
              marker={m}
            />
          ))}
          <Arrow
            d={`M${x(4) + w / 2} ${y(4) + 50} C ${x(4) + w / 2} 120 ${x(5) + w / 2} 110 ${x(5) + w / 2} ${y(5) - 2}`}
            marker={m}
          />
          {STEPS.slice(5, 9).map((_, k) => {
            const i = k + 5;
            return (
              <Arrow
                key={i}
                d={`M${x(i) + w} ${y(i) + 25} L${x(i + 1) - 2} ${y(i + 1) + 25}`}
                marker={m}
              />
            );
          })}
          <Arrow d={`M${x(2) + w / 2} ${y(2) + 50} L${x(2) + w / 2} 118`} marker={m} dash />
          <text
            x={x(2) + w / 2}
            y={132}
            textAnchor="middle"
            className="fill-tk-ink-3"
            style={{ fontSize: 10.5 }}
          >
            Reject with a reason · the ward is told and asked for a new one
          </text>
          <text
            x={380}
            y={238}
            textAnchor="middle"
            className="fill-tk-ink-3"
            style={{ fontSize: 10.5 }}
          >
            Each arrow is an act by a named person at a time, written to the audit trail.
          </text>
        </>
      )}
    </Svg>
  );
}

function QueryLoop() {
  return (
    <Svg
      w={720}
      h={210}
      label="A request from the ward is checked for the information the lab needs. A complete request goes to collection; an incomplete one is queried to the ward, which answers, and then it goes to collection."
    >
      {(m) => (
        <>
          <Node x={10} y={70} w={130} h={50} title="Request sent" sub="Ward, Tether" />
          <Node x={200} y={70} w={150} h={50} title="Complete?" sub="Lab checks the form" strong />
          <Node x={420} y={10} w={140} h={50} title="Query the ward" sub="What is missing" />
          <Node x={420} y={130} w={140} h={50} title="To collect" sub="On a round, or now" />
          <Node x={600} y={130} w={110} h={50} title="Collected" sub="Labels, tubes" />
          <Arrow d="M140 95 L198 95" marker={m} />
          <Arrow d="M350 85 L418 40" marker={m} label="no" lx={375} ly={52} />
          <Arrow d="M350 105 L418 150" marker={m} label="yes" lx={378} ly={142} />
          <Arrow d="M490 60 L490 128" marker={m} label="ward answers" lx={540} ly={98} />
          <Arrow d="M560 155 L598 155" marker={m} />
        </>
      )}
    </Svg>
  );
}

const IDS: [string, string, string][] = [
  [
    "SH-0101",
    "Hospital number",
    "The patient's number in the hospital record. The second identifier, beside the name.",
  ],
  [
    "RQ-2232",
    "Request",
    "A lab request from the ward (Ward orders). One request can carry many tests.",
  ],
  [
    "LB-4120",
    "Lab number (specimen)",
    "One specimen, one label, one barcode. The number the bench works by.",
  ],
  [
    "MB-5108",
    "Microbiology culture",
    "A culture and its isolates, plates, sensitivities and report.",
  ],
  [
    "CA-311",
    "Critical alert",
    "One critical result's call record: raised, escalated, acknowledged.",
  ],
  ["TR-0417", "Transfusion request", "A request for blood: group, screen, crossmatch, issue."],
  [
    "RBB-26-418230",
    "Blood unit (donation number)",
    "As the regional blood bank labels it. Invented in the demo.",
  ],
  ["HV-026", "Haemovigilance report", "A transfusion reaction, its severity and imputability."],
  ["RF-207", "Referral (send-out)", "One specimen sent to a partner laboratory."],
  ["MF-32", "Manifest", "A sealed box of referrals handed to a courier."],
  [
    "UM-14",
    "Unmatched partner result",
    "A result back from a partner that the desk could not match to a referral.",
  ],
  ["DT-08", "Downtime period", "One declared downtime, from start to close."],
  ["DF-0412", "Downtime paper form", "A numbered paper form used while the system was down."],
  ["DR-3", "Downtime drill", "A practice run of a continuity plan."],
  ["NC-0014", "Nonconformity", "Something that went wrong, its cause, actions and close-out."],
  ["EQ-41", "EQA round", "One external quality assessment round or split-sample exchange."],
  ["WN-1", "Ward notice", "A message the laboratory sent to a ward (a query, a rejection)."],
  ["CM-0440", "Control or reagent lot", "The maker's lot number, as on the box."],
  ["OR-0398", "Stock order", "A request to the store or supplier for a delivery."],
];

function IdTable() {
  return (
    <DataRows
      label="Numbers in the desk"
      head={["Example", "What it numbers", "Notes"]}
      rows={IDS.map(([a, b, c]) => [a, b, c])}
    />
  );
}

function CriteriaTable() {
  return (
    <DataRows
      label="Acceptance criteria"
      head={["Check (true to accept)", "Rejection reason it writes", "Where it is written"]}
      rows={CRITERIA.map((c) => [
        c.ask,
        REJECT_WORD[c.fails],
        c.from.map((f) => `${f.src}: "${f.quote}"`).join(" · "),
      ])}
    />
  );
}

function AgeTable() {
  return (
    <DataRows
      label="Age limits"
      head={["Test (desk id)", "Limit", "The source's words", "Source"]}
      rows={Object.entries(AGE_LIMIT).map(([k, v]) => [
        k,
        v.mins >= 60 ? `${v.mins / 60} h` : `${v.mins} min`,
        v.rule,
        v.src,
      ])}
    />
  );
}

function LabelFig() {
  return (
    <LabFigure>
      <div className="flex flex-col gap-3">
        <LabelMock lb="LB-4201" pt="p2" testId="fbg" ward="Medical ward 3" />
        <LabelMock
          lb="LB-4205"
          pt="p18"
          testId="rft"
          ward="Emergency unit"
          collected={{ at: "10:22", by: "Nurse Ivan Lubega" }}
        />
        <div className="flex flex-wrap gap-1.5">
          <Label hue="sky">Printed before collection</Label>
          <Label hue="sky">Collected: time and initials added</Label>
        </div>
      </div>
    </LabFigure>
  );
}

function FormMap() {
  const parts = ["Patient", "Tests", "Clinical details", "Requester and collection"];
  const side = [
    "Still needed",
    "What the lab will receive",
    "Checks",
    "Tubes",
    "Where each test goes",
    "Reception will check",
  ];
  return (
    <Svg
      w={760}
      h={360}
      label="A map of the request form. Across the top, the progress strip with four steps: Patient, Tests, Clinical details, Requester and collection. Below it on the left, the four numbered parts; the second holds the common tests, the profiles, the search and the chosen tests with their questions. On the right, the running account: still needed, what the lab will receive, checks, tubes, where each test goes, reception will check. At the foot, Print the form and Send to the lab."
    >
      {(m) => (
        <>
          {parts.map((t, i) => (
            <Node
              key={t}
              x={10 + i * 185}
              y={10}
              w={170}
              h={36}
              title={`${i + 1} · ${t}`}
              strong={i === 1}
            />
          ))}
          {[0, 1, 2].map((i) => (
            <Arrow key={i} d={`M${180 + i * 185} 28 L${193 + i * 185} 28`} marker={m} />
          ))}
          <Node
            x={10}
            y={62}
            w={460}
            h={44}
            title="1 Patient"
            sub="Card · At the lab today, with Ask again"
          />
          <Node
            x={10}
            y={114}
            w={460}
            h={84}
            title="2 Tests"
            sub={[
              "Common tests · the lab's profiles (toggles)",
              "Search, ranked: Enter adds the top match",
              "Chosen tests, each asking its own questions",
            ]}
            strong
          />
          <Node
            x={10}
            y={206}
            w={460}
            h={44}
            title="3 Clinical details"
            sub="Urgency, why, question, diagnosis from the record"
          />
          <Node
            x={10}
            y={258}
            w={460}
            h={44}
            title="4 Requester and collection"
            sub="Ward, bed, requester, phone, who collects, when"
          />
          {side.map((t, i) => (
            <Node key={t} x={490} y={62 + i * 40} w={260} h={32} title={t} strong={i === 0} />
          ))}
          <Node x={490} y={310} w={125} h={36} title="Print the form" />
          <Node x={625} y={310} w={125} h={36} title="Send to the lab" sub="Ctrl Enter" strong />
        </>
      )}
    </Svg>
  );
}

function SentFlow() {
  const steps = [
    ["Sent", "RQ- number"],
    ["Requests", "Ward orders, checked"],
    ["To collect", "Round or now"],
    ["Labels", "Printed by the lab"],
    ["Reception", "Checked on arrival"],
    ["Bench", "Received, tested"],
  ];
  return (
    <Svg
      w={760}
      h={110}
      label="What happens after Send: the request gets an RQ number, appears in Ward orders Requests where the lab checks it, moves to To collect for a round or now, labels are printed, reception checks the specimens on arrival, and the bench receives and tests them."
    >
      {(m) => (
        <>
          {steps.map(([t, sub], i) => (
            <Node
              key={t}
              x={5 + i * 127}
              y={30}
              w={112}
              h={50}
              title={t!}
              sub={sub}
              strong={i === 0}
            />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <Arrow key={i} d={`M${117 + i * 127} 55 L${130 + i * 127} 55`} marker={m} />
          ))}
        </>
      )}
    </Svg>
  );
}

function PaperFig() {
  return (
    <LabFigure scroll>
      <RequestPaperForm no="DF-0420" blank />
    </LabFigure>
  );
}

export const CH04: Chapter[] = [
  {
    id: "lifecycle",
    n: "4",
    title: "The life of a specimen, and its numbers",
    part: PART,
    body: `
Every specimen in the laboratory goes through the same life. It is asked for, collected, received, analysed, checked, released, reported, kept for a while and thrown away. The desk follows it through every step and records who did each one and when. This chapter is the map; the chapters that follow walk each step.

::fig life

## The ten steps {#steps}

1. **Request.** A clinician asks for one or more tests on a patient, on the lab request form in Tether, or on paper during a downtime. The request says who the patient is, what is wanted, why, how urgently, and how to reach the requester. (Chapters 5 and 6.)
2. **Collect.** A nurse, midwife or phlebotomist takes the specimen into the right tube, labels it at the bedside with the label the desk printed, and records the time of collection. (Chapter 6.)
3. **Receive.** At the laboratory window, reception checks the label against the request and the specimen against the acceptance criteria, then receives it or rejects it with a reason. **The turnaround clock starts at receipt.** (Chapter 7.)
4. **Load.** Received specimens are put on the analyser, or on the manual bench, in a run. (Chapter 8.)
5. **Enter.** The result is typed, or comes from the analyser's interface, into the specimen's result entry. The desk checks units, decimals and the allowed words. (Chapter 8.)
6. **Verify.** A second look at what was entered: is it this patient's, is it plausible, does it fit the last result? (Chapter 9.)
7. **Release.** The release gates check everything that must be true before a result leaves the laboratory. Only then is it released. (Chapter 9.)
8. **Report.** The result goes to the ward inbox and the record at once. A report can also be printed, or sent to the patient by the channels they agreed to. A critical result also starts a call. (Chapters 10 and 12.)
9. **Store.** After testing, the specimen goes into a rack or box in a fridge or freezer for the time the laboratory keeps it, in case a test must be repeated or added. (Chapter 34, being built.)
10. **Dispose.** At the end of its keeping time it is discarded as clinical waste, and the disposal is signed.

> rule: A specimen can be rejected at receipt, and a result can be stopped at the gates, but nothing is ever deleted. A rejected specimen keeps its number, its reason and the name of the person who rejected it. A released result that turns out wrong is **amended**, not erased: the old value stays in the record beside the new one, with the reason.

> why: When something goes wrong, the laboratory must be able to say exactly what happened and who did it. ISO 15189:2022 asks for records that let each examination be traced. A record that can be quietly changed cannot be trusted by anyone, including the person who made the honest mistake.

## The numbers {#numbers}

The desk numbers many things, and the prefix tells you what each number is. You will see these in every chapter.

::fig ids

The **lab number** (LB-) is the one you will use most. One specimen, one tube, one lab number. If a request asks for three tests that share a tube, the desk prints one label per tube, and each test on that tube refers to the same specimen. If a test needs its own tube, it gets its own lab number.

> tip: Scanning a label anywhere in the desk opens that specimen. You do not need to know which page it is on.

## The label {#label}

The desk prints the label when the request is accepted for collection, before the specimen is taken. The label carries the patient's name, the hospital number, the lab number as text and as a barcode, the test, the ward and space for the time of collection and the collector's initials.

::fig label

> safety: Label the tube at the bedside, in front of the patient, straight after taking the blood. Never label tubes in advance and never carry unlabelled tubes away from the patient. WHO's phlebotomy guidelines (2010) make this a step of their own, because a tube labelled away from the patient is the commonest way a specimen becomes someone else's.

A label that will not scan can be reprinted from Ward orders. Every reprint is counted and its reason kept (Chapter 6).

## Where the specimen is now {#where}

The Bench page shows every specimen in the laboratory by stage. Each stage is a tab with its count: **To receive**, **Received**, **On the analyser**, **To verify**, **To release**, **Released today**, **Rejected**. The specimen's own panel shows its whole history so far: who requested it, who collected it and when, who received it, and so on.

::fig released
`,
    figs: {
      life: {
        kind: "diagram",
        caption:
          "The life of a specimen. Ten steps, each an act by a named person. A specimen may be rejected at receipt (dashed); a result may be held at the release gates (Chapter 9). Nothing is deleted.",
        render: () => <Lifecycle />,
      },
      ids: {
        kind: "table",
        caption:
          "The numbers the desk uses, with an example of each from the demo. The prefixes are the desk's; the numbers themselves are invented.",
        render: () => <IdTable />,
      },
      label: {
        kind: "part",
        caption:
          "Two specimen labels as the desk draws them: one printed and waiting for collection, one collected, with the time and the collector's name. Patients invented.",
        render: () => <LabelFig />,
      },
      released: {
        kind: "page",
        caption:
          "The **Bench** on its **Released today** tab. Click a specimen to see its panel and the history of every step.",
        render: () => <PageFig page="bench" view="released" />,
      },
    },
  },
  {
    id: "request",
    n: "5",
    title: "The lab request form",
    part: PART,
    body: `
A laboratory result is only as good as the request behind it. A test asked for on the wrong patient, without the clinical question, with no way to reach the doctor, or into the wrong tube, wastes a specimen and a patient's time at best, and harms them at worst. The lab request form is how the ward tells the laboratory what it needs to know, and how the laboratory tells the ward, before the specimen is even taken, what will happen to it.

> sample: The questions the form asks per test, which tests share a tube, and the wording of the checks are a sample, not CSO-signed. The 72-hour antibiotic question uses the owner's wording.

## Who uses it {#who}

The form is opened from the patient's record on the ward, next to Prescribe, by a doctor, clinical officer, nurse or midwife who is allowed to request tests. Laboratory staff open the same form from **New request** on the Ward orders page for walk-ins, outpatients and phoned or paper requests. On paper, during a downtime, it is a printed form with the same fields (Chapter 30).

::fig paper

## The four parts {#parts}

The form is set out in four numbered parts, top to bottom, with a progress strip across the top:

1. **Patient**
2. **Tests**
3. **Clinical details**
4. **Requester and collection**

Each step on the strip says how far that part has got: "Complete", the number of tests, or how many things it still needs ("2 needed"). The first part with something missing is marked as the current one. Press a step to jump to its part. Nothing is hidden behind a Next button: you can fill the parts in any order.

| Part | Field | What to put | Why the laboratory needs it |
| --- | --- | --- | --- |
| 1 Patient | Patient | Chosen from the record. Name, hospital number, age and sex come with it. | Two identifiers on every specimen (WHO LQMS 5-3). Age and sex pick the reference range. |
| 2 Tests | Tests | From the common tests, a profile, or the search. | What to do. |
| 2 Tests | Answers on the tests | Questions some tests need, asked on the test's own row. | Without them the laboratory cannot accept the request. |
| 3 Clinical details | Urgency | Routine, urgent or emergency. | Order of work at reception and on the bench. |
| 3 Clinical details | Why it is urgent | Required for urgent and emergency. | So urgency means something. If every request is urgent, none is. |
| 3 Clinical details | Clinical question | What the result should answer. | Lets the laboratory pick the right test, add a comment, or phone when the result does not answer it. |
| 3 Clinical details | Working diagnosis | Typed, or picked from the patient's record. | Interpretation, and the antibiogram for microbiology. |
| 4 Requester and collection | Ward or clinic, bed | Where the patient is now. Choosing the ward fills the ward's doctor and extension, which you can change. | Where the result, the phone call and the phlebotomist go. |
| 4 Requester and collection | Requester | The person asking. | Who the critical call goes to first, and who answers a query. |
| 4 Requester and collection | Phone, extension or bleep | A number that will be answered. | A critical call cannot wait for someone to find a number. |
| 4 Requester and collection | Who collects | Ward nurse, or lab phlebotomy. | Who will be at the bedside with the tubes. |
| 4 Requester and collection | When | Now, or one of the lab's phlebotomy rounds. | The collection list for the round. |

## Part 1: the patient, and what the lab already holds {#today}

Once the patient is chosen, the form shows a short card of who they are and, under it, **At the lab today for this patient**: every test the laboratory already holds for them today, and where it has got to. Each row has **Ask again**, which adds that test to this request.

> why: The commonest waste in a laboratory is the same test asked twice in a day by two people who did not know about each other. Seeing it before asking costs a glance; a second tube costs the patient blood.

## Part 2: finding tests {#find}

There are three ways in, and they can be mixed:

- **Common tests**: chips for the tests asked for most. Press one to add it; press it again to take it off.
- **The lab's profiles**: the hospital's sets of tests (Chapter 33). A profile is a toggle: on adds every test in it, off takes them away again.
- **Search**: by name, short name or specimen, narrowed by section if you like. Results are ranked, best match first, and **Enter** adds the top match, so a fast typist never touches the mouse.

Tests that cannot be asked for here say why in the search list, instead of being hidden: a test not on this laboratory's menu ("Phone the lab before asking"), and blood transfusion, which has its own request (Chapter 16).

The chosen tests sit in a card under the search, one row each. A test that needs answers asks its questions **on its own row**, so the question is beside the test it belongs to. Each row has a remove button; the card has **Clear**.

::fig find

## Part 3: the working diagnosis from the record {#dx}

The working diagnosis can be typed, or picked from **From the patient's record**: the diagnoses already on the record and on earlier requests, each with its source. The form says "Check it still fits before sending": a diagnosis from last week's admission may no longer be the question today.

## The right-hand side: what the lab will receive {#aside}

Beside the four parts, the form keeps a running account of the request as the laboratory will see it:

- **Still needed**: each missing item in plain words, with a link to its part. "Send to the lab" stays unavailable until the list is empty.
- **What the lab will receive**: the request as a short summary.
- **Checks**: what will happen to each test, from the laboratory as it is now (below).
- **Tubes**: the tubes and containers to take, and which tests share each.
- **Where each test goes**: the bench, the analyser, or the partner laboratory it is referred to.
- **Reception will check**: the specimen checks reception will make on arrival (Chapter 7).

When the laboratory is in downtime or offline, a banner across the top says **The lab is on paper.** and offers **Print the form**: send the printed form with the specimens.

## Sending, and the sent screen {#sent}

**Send to the lab** (or **Ctrl Enter**, **Cmd Enter** on a Mac) sends the request. The form is replaced by a sent screen: "The lab has RQ-… for (patient)." It lists the tubes and containers, where each test goes, what the laboratory sees, the answers given on the tests, and **What happens next**, step by step, from collection to result. From there you can print the form, open Ward orders, or start **another request** for the same patient with the ward and requester kept.

::fig sentfig

## Questions some tests need {#questions}

Some tests cannot be done or read safely without a fact only the ward knows. The form asks for it beside the test.

| Test | Question | Answers |
| --- | --- | --- |
| Fasting tests (fasting glucose, lipids and any test named fasting) | Fasting | Fasting · Not fasting · Not known |
| Blood culture | Drawn from | A peripheral vein · A line; if a line, which line |
| Urine culture | Collected as | Midstream · From a catheter · Other |
| Any culture whose site is not in its name | Specimen site | Free text, as the micro page records it |
| Any culture | Antibiotics in the last 72 hours | None · Yes · Not known; if yes, which and when started |
| HIV diagnosis | Pre-test counselling | Given · Not given |
| HIV diagnosis | Consent | Recorded · Not given |
| Hormone tests, for a female patient | Last menstrual period | Date known · Not known · Not applicable; if known, the date |

> why: A blood culture drawn from a line that grows skin bacteria means something different from one drawn from a vein. A culture taken after antibiotics started may grow nothing even when there is infection. A fasting glucose taken after breakfast is not a fasting glucose. The laboratory cannot see any of this in the tube.

> owner: The 72-hour window for the antibiotic question is the owner's wording, and whether an HIV request marked consent "Not given" should be blocked at the form, rather than held and phoned, is not decided. See Appendix G.

## What the form tells you before you send {#checks}

As you add tests, the form checks them against the laboratory as it is right now and tells you what will happen. These are not errors; they are facts you would otherwise learn by phone.

| Check | When it shows | What it says |
| --- | --- | --- |
| Downtime | The laboratory has declared a downtime, or is offline | Print this form and send it with the specimens; results will be delayed. |
| To answer | A test's question is not answered | The lab needs this answer before it can accept the request. |
| Already asked today | The same test was requested for this patient today | Ask again only if a new sample is needed. (The window is today, a sample rule.) |
| After antibiotics | A culture, with antibiotics started | The lab reads the culture with that on the request. |
| Analyser out of service | The test's analyser is down | The result will be delayed or referred. |
| QC held | Quality control is holding the test | Results wait until QC passes. |
| Reagent out | The test menu marks the reagent out | The lab may refer it or hold it. |
| Kit out of stock | A kit for the test is out on the Stock page | Said as such. |
| Lot recalled | A lot used for the test is recalled | The lab runs it on another lot. |
| Hours | The test runs only in some hours | The menu gives no clock times, so the form cannot say whether it runs now. |
| Send-out | The test is referred to a partner | Where it goes and how. |
| Not sent by SMS | HIV, hepatitis B and syphilis tests | The result is never sent to the patient by SMS, WhatsApp, email or the app. You give it. |
| No consent | HIV with consent "Not given" | The lab will hold the request and phone you. |
| Volume not set | A blood tube's volume is not in the catalogue | The total is not added up. Check it for a small child. |

> owner: Whether "Already asked today" is the right window for a duplicate is open, and so is the SMS list. See Appendix G.

## Tubes, and which tests share one {#tubes}

The form works out the tubes for you. Tests whose specimen can go in the same kind of tube share it: a full blood count and a malaria smear can share one EDTA (purple) tube. A test that needs its own container, such as a culture bottle or a urine pot, gets its own. The form lists each tube, which tests go in it and, where the catalogue gives one, the volume.

> sample: Tube sharing is worked out by a simple sample rule: tests that allow the same kind of tube share the first kind they all accept. It is not CSO-signed; a laboratory may have reasons to keep some tests apart (for example, a tube that must go on ice). See Appendix G.

> safety: The form does not add up blood volume when the catalogue gives no volume for a tube, and says so. For a small child or a neonate, check the total yourself. Taking too much blood from a small child is a real harm.

## Try it {#try}

Open the live form below: choose a patient, add tests, and watch the progress strip, the questions, the checks and the tubes change.

::fig orders
`,
    figs: {
      paper: {
        kind: "part",
        caption:
          "The paper version of the request form, blank, as the desk prints it for a downtime. It carries a downtime form number (DF-) so it can be matched when the system returns. Scroll to see the whole sheet.",
        render: () => <PaperFig />,
      },
      find: {
        kind: "diagram",
        caption:
          "A map of the request form: the progress strip, the four numbered parts on the left, the running account of what the lab will receive on the right.",
        render: () => <FormMap />,
      },
      sentfig: {
        kind: "diagram",
        caption:
          "After Send: the path a request takes, as the sent screen's What happens next tells it.",
        render: () => <SentFlow />,
      },
      orders: {
        kind: "page",
        caption:
          "**Ward orders** with its **New request** dialog. Press **Open this live** to open the real request form over the demo hospital. Every patient is invented.",
        render: () => (
          <PageFig
            page="orders"
            view="requests"
            live={[{ label: "New request", ask: { kind: "lab_request" } }]}
          />
        ),
      },
    },
  },
  {
    id: "ward-orders",
    n: "6",
    title: "Ward orders: from request to tube",
    part: PART,
    body: `
Ward orders is the laboratory's view of everything the wards have asked for but the laboratory has not yet received. It has four tabs: **Requests**, **To collect**, **Labels** and **Reception**. It is where reception and phlebotomy live.

## Requests {#requests}

New requests arrive here. Each line shows the patient, the ward and requester, the tests, the clinical details, when it was asked, and whether the form is complete. A request is in one of four states.

| State | Meaning | Next |
| --- | --- | --- |
| New | Just arrived. | Check it. If complete, plan collection; if not, query it. |
| Queried | The laboratory asked the ward for something missing. | Wait for the ward's answer. |
| To collect | Complete and planned for a round, or for now. | Print labels; collect. |
| Collected | Taken and labelled. | On its way to reception. |

The desk checks three things the laboratory needs on every request: the **patient number** (the second identifier), the **clinical details**, and the **requester's phone or extension**. A request missing any of them shows **Incomplete** with the count.

::fig queryloop

> rule: An incomplete request is queried, not guessed. The laboratory never fills in a missing identifier from memory, and never takes "the patient in bed 4" as an identifier.

> why: Two identifiers on every specimen are the basic safeguard against a result going to the wrong patient (WHO LQMS 5-3). A name alone is not enough: wards often have two patients with the same name.

::fig requests

## To collect {#collect}

Complete requests go to a collection list: **Urgent, collect now**, or one of the phlebotomy rounds (the demo has an early round at 06:00, a late-morning round at 11:00 and an afternoon round at 14:00, all invented). Each patient's line lists the tests with their tube and container, taken from the catalogue. The next step is **Print labels**, then **Record collection**, which records the time and who collected.

::fig collect

## Labels {#labels}

Every label printed is listed, with who printed it and when, how often it was reprinted and why. A reprint is not a failure, but many reprints from one ward or one printer point to a problem: a printer running out of ribbon, a scanner that cannot read a small label, or labels printed before collection and then lost.

::fig labels

## Reception {#reception}

The Reception tab is the acceptance check at the window, before a specimen joins the bench. For each specimen waiting it shows what tube to expect, who took it and when, and its **age limit** if a published one is loaded. **Check** opens the acceptance check.

The acceptance check asks the questions below, one per criterion, and writes the right rejection reason when one fails. It also says where each criterion is written.

::fig criteria

> sample: These acceptance criteria are a published sample, not CSO-signed, from the WHO LQMS handbook (2011), the South African NHLS Handbook GPQ0064 (2015) and WHO's phlebotomy guidelines (2010). They are not Ugandan national criteria.

> owner: Whether the Bench's own receive and reject should use these same criteria, and whether Ugandan criteria replace the South African and WHO ones, is open. See Appendix G.

### Age limits {#age}

Some specimens change after collection. Cells break down, glucose is used up, and ionised calcium changes as the blood loses carbon dioxide. A specimen that arrives too old may give a wrong answer that looks right. The desk loads only the four age limits that the NHLS handbook gives, and leaves every other test **not set**: it does not invent a limit that sounds reasonable.

::fig age

> rule: A specimen past its age limit fails the "Not too old on arrival" check, and the rejection reason is **Delayed**. Where no limit is set, the check says "No age limit set" and the decision is the person's, with a reason.

### The rejection rate {#rate}

The Reception tab counts the specimens checked today, the number rejected and the rejection rate. A figure with no data says "No data", never 0 %. The rejection rate is one of the laboratory's quality indicators (Chapter 25).

::fig reception
`,
    figs: {
      queryloop: {
        kind: "diagram",
        caption:
          "A request's path before collection. A complete request goes straight to the collection list. An incomplete one is queried; the ward answers in Tether and the request moves on.",
        render: () => <QueryLoop />,
      },
      requests: {
        kind: "page",
        caption:
          "**Ward orders · Requests.** Two requests are incomplete and one is queried. Open a request, or query an incomplete one, with the live buttons.",
        render: () => (
          <PageFig
            page="orders"
            view="requests"
            live={[
              { label: "Open request RQ-2232", ask: { kind: "pre", act: "open", id: "RQ-2232" } },
              {
                label: "Query the ward about RQ-2232",
                ask: { kind: "pre", act: "query", id: "RQ-2232" },
              },
            ]}
          />
        ),
      },
      collect: {
        kind: "page",
        caption:
          "**Ward orders · To collect**, by round. Print the labels for a request, or record a collection, with the live buttons.",
        render: () => (
          <PageFig
            page="orders"
            view="collect"
            live={[
              {
                label: "Print labels for RQ-2229",
                ask: { kind: "pre", act: "print", id: "RQ-2229" },
              },
              {
                label: "Record collection for RQ-2226",
                ask: { kind: "pre", act: "collect", id: "RQ-2226" },
              },
            ]}
          />
        ),
      },
      labels: {
        kind: "page",
        caption:
          "**Ward orders · Labels**: every label printed, with reprints and their reasons. LB-4203 was reprinted once because the barcode was smudged.",
        render: () => (
          <PageFig
            page="orders"
            view="labels"
            live={[
              { label: "Reprint LB-4203", ask: { kind: "pre", act: "reprint", id: "LB-4203" } },
            ]}
          />
        ),
      },
      criteria: {
        kind: "table",
        caption:
          "The acceptance criteria, read from the desk: each check, the rejection reason it writes, and the source with its own words.",
        render: () => <CriteriaTable />,
      },
      age: {
        kind: "table",
        caption:
          "The four age limits loaded, read from the desk, with the NHLS handbook's own words. Every other test has no age limit set.",
        render: () => <AgeTable />,
      },
      reception: {
        kind: "page",
        caption:
          "**Ward orders · Reception.** LB-4203, a reticulocyte count taken at 06:20, is past its 4-hour limit. Open its acceptance check live.",
        render: () => (
          <PageFig
            page="orders"
            view="reception"
            live={[
              {
                label: "Check LB-4203 (past its limit)",
                ask: { kind: "pre", act: "check", id: "LB-4203" },
              },
              {
                label: "Check LB-4121 (ionised calcium)",
                ask: { kind: "pre", act: "check", id: "LB-4121" },
              },
            ]}
          />
        ),
      },
    },
  },
];
