/**
 * The Tether Labs Manual, part three: results and reports, reference ranges and flags, and critical results.
 */
import type { Chapter } from "./lab-manual-parts";

import { cx, NUM } from "@/components/tether-kit";
import { LEVEL_WORD, PTS } from "./lab-data";
import { PageFig, SpecLine, SpecPart } from "./lab-manual-figs";
import { Arrow, DataRows, LabFigure, Node, Svg } from "./lab-manual-parts";
import { critWord } from "./lab-menu-ranges";
import { PrintPreview } from "./lab-print";
import { critFor, rangeFor } from "./lab-ranges";
import { FlagCell, readSpec, ResultList } from "./lab-readout";
import { Cumulative, ReportDoc } from "./lab-report";

const PART = "Part III · Results";

/** The bench results the desk looks up in the menu's range table, with their names (lab-ranges.ts). */
const RESULTS: [string, string, string, number][] = [
  ["na", "Sodium", "mmol/L", 0],
  ["k", "Potassium", "mmol/L", 1],
  ["cl", "Chloride", "mmol/L", 0],
  ["urea", "Urea", "mmol/L", 1],
  ["crea", "Creatinine", "µmol/L", 0],
  ["mg", "Magnesium", "mmol/L", 2],
  ["po4", "Phosphate", "mmol/L", 2],
  ["ca", "Ionised calcium", "mmol/L", 2],
  ["rbg", "Random glucose", "mmol/L", 1],
  ["fbg", "Fasting glucose", "mmol/L", 1],
  ["alt", "ALT", "U/L", 0],
  ["ast", "AST", "U/L", 0],
  ["alp", "ALP", "U/L", 0],
  ["tbil", "Total bilirubin", "µmol/L", 0],
  ["alb", "Albumin", "g/L", 0],
  ["ldh", "LDH", "U/L", 0],
  ["ck", "Creatine kinase", "U/L", 0],
  ["ua", "Urate", "µmol/L", 0],
  ["hb", "Haemoglobin", "g/dL", 1],
  ["wbc", "White cells", "×10⁹/L", 2],
  ["neut", "Neutrophils", "×10⁹/L", 2],
  ["plt", "Platelets", "×10⁹/L", 0],
  ["pcv", "Packed cell volume", "%", 0],
  ["retic", "Reticulocytes", "%", 1],
];

function RangeTable() {
  const f = PTS.p1!;
  const m = PTS.p4!;
  return (
    <DataRows
      label="Ranges and critical limits"
      head={[
        "Result",
        "Unit",
        `Range, ${f.sex.toLowerCase()} ${f.age}`,
        `Range, ${m.sex.toLowerCase()} ${m.age}`,
        "Critical limits",
        "Range source",
      ]}
      rows={RESULTS.map(([k, name, unit, dp]) => {
        const a = rangeFor(k, f, dp);
        const b = rangeFor(k, m, dp);
        return [
          name,
          unit,
          a.text,
          b.text,
          critWord(critFor(k)) || "Not set",
          a.source || "None loaded",
        ];
      })}
    />
  );
}

function FlagsFig() {
  return (
    <LabFigure>
      <div className="flex flex-wrap items-center gap-3">
        <FlagCell f="in" />
        <FlagCell f="high" />
        <FlagCell f="low" />
        <FlagCell f={null} abn />
        <FlagCell f="high" crit="high" />
        <FlagCell f="low" crit="low" />
        <FlagCell f={null} />
      </div>
    </LabFigure>
  );
}

function ReadsFig({ ids }: { ids: string[] }) {
  return (
    <LabFigure>
      <div className="grid min-w-0 gap-4 @3xl:grid-cols-2">
        {ids.map((id) => (
          <div key={id} className="flex min-w-0 flex-col gap-1.5">
            <SpecLine id={id} />
            <SpecPart
              id={id}
              render={(sp) => <ResultList reads={readSpec(sp).filter((r) => r.need)} />}
            />
          </div>
        ))}
      </div>
    </LabFigure>
  );
}

function ReportFig({ id, paper }: { id: string; paper: "A4" | "A5" }) {
  return (
    <LabFigure scroll>
      <SpecPart
        id={id}
        render={(sp) => (
          <PrintPreview paper={paper} head={`${PTS[sp.pt]!.name} · ${PTS[sp.pt]!.no} · ${sp.id}`}>
            <ReportDoc sp={sp} />
          </PrintPreview>
        )}
      />
    </LabFigure>
  );
}

function CumFig({ id }: { id: string }) {
  return (
    <LabFigure>
      <SpecPart id={id} render={(sp) => <Cumulative sp={sp} />} />
    </LabFigure>
  );
}

function ChannelDiagram() {
  return (
    <Svg
      w={740}
      h={250}
      label="Where a released result goes. The ward inbox and record get the full report at once. The patient gets a notice by the app, SMS, WhatsApp or email only with consent; for a critical result the values are held back, and for HIV, hepatitis B and syphilis the values and the test name are held back, and the clinician gives the result."
    >
      {(m) => (
        <>
          <Node x={10} y={100} w={120} h={50} title="Released" sub="Snapshot taken" strong />
          <Node
            x={200}
            y={20}
            w={190}
            h={50}
            title="Ward inbox and record"
            sub="Full report, at once"
          />
          <Node x={200} y={100} w={190} h={50} title="Printed report" sub="A4 or A5" />
          <Node
            x={200}
            y={180}
            w={190}
            h={50}
            title="To the patient"
            sub={["App, SMS, WhatsApp, email", "with consent only"]}
          />
          <Node
            x={470}
            y={130}
            w={250}
            h={44}
            title="Ordinary result"
            sub="Values, units, High or Low; no diagnosis"
          />
          <Node
            x={470}
            y={186}
            w={250}
            h={56}
            title="Critical, or HIV · HBV · syphilis"
            sub={["A notice that a result is ready;", "the clinician gives it"]}
          />
          <Arrow d="M130 115 L198 48" marker={m} />
          <Arrow d="M130 125 L198 125" marker={m} />
          <Arrow d="M130 135 L198 202" marker={m} dash />
          <Arrow d="M390 200 L468 155" marker={m} />
          <Arrow d="M390 210 L468 212" marker={m} />
        </>
      )}
    </Svg>
  );
}

function CallLoop() {
  return (
    <Svg
      w={760}
      h={300}
      label="The critical call loop. On release an alert goes to the orderer. A call with read-back to a doctor or clinical officer acknowledges it. A nurse or ward phone is logged and the alert stays open. If nobody acknowledges within the signed response time, or the person calling records that nobody could be reached, the alert escalates to the department contacts, then the hospital contacts."
    >
      {(m) => (
        <>
          <Node
            x={10}
            y={120}
            w={120}
            h={50}
            title="Release and alert"
            sub="Critical marked"
            strong
          />
          <Node x={180} y={30} w={150} h={50} title={LEVEL_WORD[0]} sub="App alert, then a call" />
          <Node
            x={180}
            y={120}
            w={150}
            h={50}
            title={LEVEL_WORD[1]}
            sub="After the response time"
          />
          <Node x={180} y={210} w={150} h={50} title={LEVEL_WORD[2]} sub="Then keep trying" />
          <Node x={400} y={30} w={170} h={50} title="Phone call" sub="Say it; ask for read-back" />
          <Node
            x={620}
            y={10}
            w={130}
            h={50}
            title="Acknowledged"
            sub="Doctor or CO, read back"
            strong
          />
          <Node x={620} y={90} w={130} h={50} title="Logged, still open" sub="Nurse, ward phone" />
          <Node
            x={400}
            y={130}
            w={170}
            h={50}
            title="Nobody reached"
            sub="Who was tried, recorded"
          />
          <Arrow d="M130 135 L178 60" marker={m} />
          <Arrow d="M255 80 L255 118" marker={m} label="not acknowledged" lx={300} ly={104} />
          <Arrow d="M255 170 L255 208" marker={m} />
          <Arrow d="M330 55 L398 55" marker={m} />
          <Arrow d="M570 45 L618 35" marker={m} label="read back" lx={590} ly={28} />
          <Arrow d="M570 65 L618 108" marker={m} />
          <Arrow d="M485 80 L485 128" marker={m} label="no answer" lx={530} ly={110} />
          <Arrow
            d="M400 170 C 360 190 350 150 332 145"
            marker={m}
            label="escalate now"
            lx={360}
            ly={200}
          />
          <Arrow
            d="M685 140 C 685 220 500 250 332 235"
            marker={m}
            dash
            label="keep trying a clinician"
            lx={560}
            ly={258}
          />
        </>
      )}
    </Svg>
  );
}

function AckTable() {
  const rows: [string, string][] = [
    ["Medical officer", "Acknowledges by phone, with read-back"],
    ["Consultant", "Acknowledges by phone, with read-back"],
    ["Intern doctor", "Acknowledges by phone, with read-back"],
    ["Clinical officer", "Acknowledges by phone, with read-back"],
    ["Nurse", "Logged; the alert stays open"],
    ["Ward phone", "Logged; the alert stays open"],
  ];
  return (
    <DataRows
      label="Who acknowledges"
      head={["Role of the person reached", "What the call does"]}
      rows={rows}
    />
  );
}

function NumbersFig() {
  return (
    <LabFigure>
      <div className={cx("text-ui text-tk-ink-2 grid gap-1", NUM)}>
        <span>The analyser prints 0.80 mmol/L. The test has two decimals.</span>
        <span>Typed 0.8: refused. &quot;Type it with 2 decimals.&quot;</span>
        <span>Typed 0.80: accepted. The report shows 0.80 mmol/L.</span>
      </div>
    </LabFigure>
  );
}

export const CH10: Chapter[] = [
  {
    id: "results",
    n: "10",
    title: "Results, reports and sending them",
    part: PART,
    body: `
A released result has three readers: the clinician who asked, the patient whose result it is, and, much later, anyone who needs to know what the laboratory said and when. The Results page and the report serve all three.

## The Results page {#page}

**Results** lists every released result, newest first, and opens any of them. Opening a result shows its values in a compact table, with the reference range for this patient, the flag, and the history of the same test for the same patient.

::fig resultspage

## How results are shown {#shown}

Each line of a result has four parts: the result's name, the value with its unit, the reference range for this patient's age and sex, and the flag. On a narrow screen the range moves under the name so the table never scrolls sideways.

::fig reads

> rule: The value and its unit are never split. A unit is never converted. The number of decimals is the test's, as entered.

## Earlier results for this patient {#cumulative}

Under each result the desk shows the same test for the same patient over time, oldest on the left, with a small trend line once there are three numbers or more. A clinician reads a haemoglobin of 8.9 g/dL very differently if last week's was 12 or if last week's was 7.

> sample: In the demo, the earlier points are invented, and the desk says so under the table.

::fig cum

## The report {#report}

The report is the laboratory's formal statement of the result. It is the same on screen, on paper and as a PDF. It carries:

- the laboratory's name and the hospital, and the laboratory's contact line;
- the patient, in the order family name then given name, with hospital number, age and sex;
- the specimen: lab number, type, who requested it, when it was collected, received and released;
- the results, each with unit, range and flag, as snapshotted at release;
- comments, and a critical line if a call was made: who was told, when, and how;
- who entered, verified and released it, and when;
- the earlier results for this patient, and the sources of the ranges.

> sample: The laboratory contact line on reports ("Lab reception, extension 214, open 24 hours") is invented for the demo.

::fig report

The report prints on **A4** or **A5**. Every printed sheet repeats a running head with the patient's name, hospital number and lab number, so a loose page can never be mistaken for another patient's.

::fig a5

## Sending the report {#send}

**Report** on a released result opens the report with a panel for sending it. The ward inbox is always the first channel. A report can also be sent to the requester as a PDF, or to the patient.

::fig channels

| Channel | To | What goes |
| --- | --- | --- |
| The ward inbox | The requester, on the ward | The full report. |
| The Tether app | The patient | A notification that the result is ready; the app opens the report behind the patient's sign-in. |
| WhatsApp, SMS | The patient or the requester | The short text: identifiers, the specimen, the values with units and High or Low in words. No diagnosis, no clinical question, no advice. |
| Email | The patient or the requester | The short text, with the report as a PDF. |

> rule: Nothing goes to the patient without their consent, recorded on the send panel: "[the patient] agreed to get results by [channel] at this number." The note beside it cites Uganda's Data Protection and Privacy Act 2019, which asks for consent before health data is shared.

> rule: A critical result goes to the patient with no values: a notice that it is ready, and the clinician speaks to the patient first. HIV, hepatitis B and syphilis results go with no values and no test name: the clinician gives the result. ISO 15189:2022 (7.4.1.4 d) asks the laboratory to think about results that need counselling before they reach the patient.

> owner: The list of tests held back from SMS, WhatsApp, email and the app (HIV, hepatitis B and syphilis) is the owner's decision. Hepatitis C, pregnancy, TB, histology and sickle cell are named to join it when the desk carries them. See Appendix G.

> safety: In the demo, sending is logged in the audit trail and nothing leaves the desk. Phone numbers and email addresses are invented.

::fig send
`,
    figs: {
      resultspage: {
        kind: "page",
        caption:
          "**Results**: everything released, newest first. Open any result to see its table, its history and its report.",
        render: () => <PageFig page="results" />,
      },
      reads: {
        kind: "part",
        caption:
          "Two result tables as the desk draws them: a full blood count marked critical (LB-4105) and a renal panel with a critical potassium (LB-4097). Each line: name, value and unit, range for this patient, flag.",
        render: () => <ReadsFig ids={["LB-4105", "LB-4097"]} />,
      },
      cum: {
        kind: "part",
        caption:
          "Earlier results for the same patient and test (LB-4087, a full blood count). Columns are days, oldest left. The earlier points are invented for the demo.",
        render: () => <CumFig id="LB-4087" />,
      },
      report: {
        kind: "part",
        caption:
          "The laboratory report for LB-4096 (a full blood count) on an A4 sheet, as it prints. Scroll inside the figure to read it all.",
        render: () => <ReportFig id="LB-4096" paper="A4" />,
      },
      a5: {
        kind: "part",
        caption:
          "The same kind of report on A5, for a renal panel with a critical potassium (LB-4097): the critical line names the call.",
        render: () => <ReportFig id="LB-4097" paper="A5" />,
      },
      channels: {
        kind: "diagram",
        caption:
          "Where a released result goes, and what each reader gets. The patient's channels need consent; critical results and the hold-list tests never carry values to the patient.",
        render: () => <ChannelDiagram />,
      },
      send: {
        kind: "page",
        caption:
          "Send a report, live. LB-4094 (liver function tests) is an ordinary result; LB-4095 (HIV, non-reactive) is on the hold list, so its SMS says only that a result is ready.",
        render: () => (
          <PageFig
            page="results"
            live={[
              { label: "Report LB-4094", ask: { kind: "report", id: "LB-4094" } },
              { label: "Report LB-4095 (HIV)", ask: { kind: "report", id: "LB-4095" } },
              { label: "Report LB-4098 (critical)", ask: { kind: "report", id: "LB-4098" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "ranges",
    n: "11",
    title: "Reference ranges, flags and critical limits",
    part: PART,
    body: `
A number alone means little. "Potassium 5.6" needs a range to read against, and a decision about how far outside the range is dangerous. This chapter explains where the desk's ranges and limits come from, how it picks the right one for a patient, and how it flags a result.

## Three different numbers {#three}

| Number | What it is | Who uses it |
| --- | --- | --- |
| Reference range | The interval within which most healthy people of this age and sex fall (usually the central 95 %). | The clinician, to read the result. |
| Critical limit | A value so far out that the patient may be in danger now; the laboratory must tell a clinician straight away. | The laboratory, to start a call. |
| Delta limit | How much a result may change from the same patient's last one before someone checks it is the same patient. | The laboratory, before release. |

A value outside the reference range is flagged **High** or **Low**. It is not an emergency: about one healthy person in twenty falls outside any 95 % range on any one test. A value beyond a critical limit is flagged **Critical high** or **Critical low** and must be phoned.

::fig flags

## Where the numbers come from {#sources}

> sample: Every range and limit in the demo is a published sample, not CSO-signed.

- **Reference ranges** come from the Leeds Teaching Hospitals Blood Sciences Reference Range Database, version 3.20 (2026), which names its own origin per analyte (Pathology Harmony, CALIPER, makers' inserts, local studies). Transferrin saturation comes from the Maidstone and Tunbridge Wells adult biochemistry ranges (2025).
- **Critical limits** come from the Royal College of Pathologists, *The communication of critical and unexpected pathology results* (G158, version 2, May 2026): Appendix A for adult clinical biochemistry, given as "at or below" and "at or above" (≤, ≥), and Table B1 for haematology, given as "below" and "above" (<, >).

A row is loaded only when the source's unit is the desk's unit. Where the source writes the same unit another way (µg/L for ng/mL), the row says so. Haemoglobin, MCHC and haematocrit are converted by an exact factor (g/L ÷ 10; L/L × 100), and their source line says so. Any other unit difference is left unfilled. Ionised calcium is in neither source, so it has no range and no limit: **not set**.

> why: The ranges are British. A Ugandan laboratory should, in time, use ranges that fit its own population: a reference interval study, or published East African intervals, verified locally. Until the CSO signs a set, the desk shows a clearly sourced sample rather than numbers from nowhere.

::fig rangetable

## Picking the band for a patient {#bands}

Many results have different ranges for children and adults, or for women and men. The desk reads the patient's age and sex from the record and picks the band. Age bands are read exactly as the source prints them: a band whose top is the next band's bottom ends there; whole-year bands such as "5–9 years" then "10–14 years" include the whole top year. If there is no band for the patient's age, the desk says "No band for this age" rather than borrowing the nearest one.

## How the flag is decided {#flag}

- **High** when the value is above the range's high limit; **Low** when below its low limit.
- Where the source gives an upper limit only, written "≤ 40", 40 itself is in range; written "< 40", 40 is high.
- **Critical** when the value is at or beyond a critical limit that the source counts inclusively (≤, ≥), or beyond one it counts exclusively (<, >).
- Words (malaria, dipstick, rapid test words) are never flagged against a numeric range. A word result marked abnormal on the test's own list shows **Abnormal**.

## Signing a set {#signing}

On the Test menu (Chapter 33), the laboratory lead can propose a different range or limit for a result, with its source. It is a **draft** until the lead and the CSO sign it, and a draft is never used. Once signed, it replaces the published sample for that result. The release snapshot keeps the range in force at the moment of release, so a report printed later shows the range the clinician saw.

::fig numbers
`,
    figs: {
      flags: {
        kind: "part",
        caption:
          "Every flag the desk can show, drawn with its own FlagCell: in range, High, Low, Abnormal (for a word result), Critical high, Critical low, and no flag (no range). Each has a word; arrows show direction.",
        render: () => <FlagsFig />,
      },
      rangetable: {
        kind: "table",
        caption:
          "Ranges and critical limits for the bench results, read from the desk's own tables for two invented adult patients. Not set means no source gave a number in the desk's unit.",
        render: () => <RangeTable />,
      },
      numbers: {
        kind: "part",
        caption: "Decimals are part of the result. A worked example of the decimal check on entry.",
        render: () => <NumbersFig />,
      },
    },
  },
  {
    id: "criticals",
    n: "12",
    title: "Critical results",
    part: PART,
    body: `
A critical result is a result that means the patient may come to harm unless someone acts now: a potassium high enough to stop the heart, a glucose low enough to cause a fit, a magnesium of 0.31 mmol/L in a confused old woman. The laboratory's job does not end when it releases such a result. It ends when a clinician who can act has heard it, and said it back.

> why: Every review of patients harmed by a missed laboratory result finds the same story: the result was right and was released, and nobody who could act on it saw it in time. The Royal College of Pathologists' G158 guidance exists to close that gap: critical results are communicated to a person, quickly, and the communication is recorded.

## From release to acknowledgement {#loop}

::fig loop

1. **Release and alert.** When a result marked critical is released, the desk raises a critical alert (CA-) and sends it to **the orderer** in the Tether app at once.
2. **Phone.** The laboratory phones too. **Log a call** says what to say: the patient, the test and the value. Ask the person to read it back.
3. **Acknowledged.** A call with read-back to a medical officer, consultant, intern doctor or clinical officer acknowledges the alert by phone. A clinician can also acknowledge it in the app.
4. **Not acknowledged in time.** If nobody acknowledges within the signed response time, the server escalates the alert to the **department contacts**, then to the **hospital contacts**. Escalation runs every minute.
5. **Nobody reached.** **Could not reach anyone** records who was tried and sends the alert to the next contacts now, without waiting for the clock.

::fig ack

> rule: Nurses and ward phones never acknowledge a critical result. The call is logged, and the alert stays open: keep trying a clinician.

> why: A nurse who takes the message may pass it on, but the duty to act on a critical result sits with a clinician who can prescribe or order. The desk keeps the alert open until such a person has the result, so a message left on a ward does not count as done.

> rule: A phone acknowledgement can be disputed by the doctor named. If a doctor says they were never told, the dispute is recorded against the call.

> owner: The response time before escalation is "the signed response time": the number is not set in the demo. The Criticals page says when escalation last ran.

## The Criticals page {#page}

**Criticals** lists every open alert with the patient, the result, who has been told so far, and when it was raised; then the acknowledged ones from the last 24 hours. A microbiology critical (a positive blood culture, a CSF Gram stain) appears here too, from the Microbiology page (Chapter 13).

::fig page

> tip: The Criticals filter chip beats while any alert is unacknowledged. When it stops, everyone has been told.

## What to say on the phone {#say}

A critical call is short and exact.

1. Say who you are and that you are calling from the laboratory with a critical result.
2. Ask for the person by name and role. If it is not a clinician who can act, ask for one.
3. Give the patient's full name and hospital number, then the test, the value and the unit.
4. Ask them to read it back. If the read-back is wrong, say it again.
5. Log the call straight away, with the name and role of the person, the outcome and whether they read it back.

> safety: Never leave a critical value on voicemail or with a person who will "pass it on" without logging that the alert stays open.
`,
    figs: {
      loop: {
        kind: "diagram",
        caption:
          "The critical call loop. The alert escalates through three levels until a doctor or clinical officer acknowledges it with read-back. A nurse or ward phone is logged and the alert stays open.",
        render: () => <CallLoop />,
      },
      ack: {
        kind: "table",
        caption: "Who a phone call can acknowledge with, read from the desk's own lists.",
        render: () => <AckTable />,
      },
      page: {
        kind: "page",
        caption:
          "**Criticals.** CA-311 (magnesium 0.31) has escalated to the department contacts; CA-312 (potassium 6.8) is with the orderer. Log a call or record that nobody could be reached, live.",
        render: () => (
          <PageFig
            page="criticals"
            live={[
              { label: "Log a call for CA-311", ask: { kind: "call", id: "CA-311" } },
              {
                label: "Could not reach anyone (CA-312)",
                ask: { kind: "unreached", id: "CA-312" },
              },
            ]}
          />
        ),
      },
    },
  },
];
