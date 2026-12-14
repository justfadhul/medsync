/**
 * The Tether Labs Manual, part six: when the work leaves the building or the system goes down. Send-outs with
 * their chain of custody, and downtime with its paper forms kit.
 */
import type { Chapter } from "./lab-manual-parts";

import { FORMS } from "./lab-downtime-forms-data";
import { PageFig } from "./lab-manual-figs";
import { Arrow, DataRows, Node, Svg } from "./lab-manual-parts";
import {
  COOL_WORD,
  CUSTODY_WORD,
  SEAL_WORD,
  SIGN_HOW_WORD,
  STABILITY,
  UNSET_WHY,
} from "./lab-sendouts-data";

const PART = "Part VI · Beyond the bench";

function Custody() {
  const steps = Object.values(CUSTODY_WORD);
  return (
    <Svg
      w={760}
      h={230}
      label="The chain of custody of a send-out. Packed and sealed onto a manifest; signed for by the courier; signed in at the hub; received at the partner. At each hand-over the person taking the box signs, the seal and each specimen are checked, and for a cold-chain test the cool box and a logger reading are recorded. The result comes back and is matched to the patient. A specimen missing or damaged at any hand-over raises a problem: trace it, recollect, or cancel and tell the requester."
    >
      {(m) => (
        <>
          {steps.map((t, i) => (
            <Node
              key={t}
              x={10 + i * 190}
              y={30}
              w={170}
              h={56}
              title={t}
              sub={
                i === 0 ? "Manifest printed" : ["Signer, seal, each specimen", "Cool box, logger"]
              }
              strong={i === 0 || i === 3}
            />
          ))}
          {[0, 1, 2].map((i) => (
            <Arrow key={i} d={`M${180 + i * 190} 58 L${198 + i * 190} 58`} marker={m} />
          ))}
          <Node
            x={580}
            y={150}
            w={170}
            h={50}
            title="Result back"
            sub="Matched to the patient"
            strong
          />
          <Node
            x={200}
            y={150}
            w={250}
            h={50}
            title="Problem"
            sub="Missing, damaged, refused, too long or warm"
          />
          <Arrow d="M665 86 L665 148" marker={m} />
          <Arrow
            d="M290 86 C 290 120 320 130 325 148"
            marker={m}
            dash
            label="found at a hand-over"
            lx={360}
            ly={122}
          />
          <Arrow
            d="M200 175 C 120 175 95 140 95 88"
            marker={m}
            dash
            label="recollect"
            lx={95}
            ly={190}
          />
        </>
      )}
    </Svg>
  );
}

function DowntimeCycle() {
  return (
    <Svg
      w={760}
      h={240}
      label="The downtime cycle. Prepare before: plans, a paper kit, drills. Declare the downtime when the system or network goes down. Work on paper with numbered forms. End the downtime when the system returns. Enter the paper forms, each with a second check, and account for every form number. Close the downtime with a summary. Then back to preparing."
    >
      {(m) => (
        <>
          <Node x={300} y={10} w={160} h={50} title="Prepare" sub="Plans, kit, drills" />
          <Node
            x={560}
            y={70}
            w={170}
            h={50}
            title="Declare"
            sub="Lead; the wards are told"
            strong
          />
          <Node x={560} y={160} w={170} h={50} title="Work on paper" sub="Numbered DF- forms" />
          <Node x={300} y={180} w={160} h={50} title="End" sub="The system is back" />
          <Node
            x={30}
            y={160}
            w={190}
            h={50}
            title="Enter and check"
            sub="Second check, every number"
          />
          <Node x={30} y={70} w={190} h={50} title="Close" sub="Summary, lead" strong />
          <Arrow d="M460 35 C 560 35 640 40 640 68" marker={m} />
          <Arrow d="M645 120 L645 158" marker={m} />
          <Arrow d="M560 190 L462 200" marker={m} />
          <Arrow d="M300 205 L222 190" marker={m} />
          <Arrow d="M125 160 L125 122" marker={m} />
          <Arrow d="M125 70 C 125 35 200 35 298 35" marker={m} />
        </>
      )}
    </Svg>
  );
}

export const CH30: Chapter[] = [
  {
    id: "sendouts",
    n: "30",
    title: "Send-outs: referral, custody and results back",
    part: PART,
    body: `
Some tests are not done here. A viral load goes to the Central Public Health Laboratories, a TB culture to the National TB Reference Laboratory, a biopsy to a pathology department. A specimen that leaves the laboratory is out of its sight: it can be lost, warmed, broken or refused, and its result can come back on paper with the patient's name spelled differently. **Send-outs** keeps the thread unbroken.

::fig chain

## The board {#board}

The **Board** shows every referral by stage, in columns: **To refer** (packed onto a manifest next), **On a manifest** (waiting for the courier), **Out** (with the partner, with the date it is due back), and **Back, to enter or file**. Tiles across the top count what needs attention: to refer, on a manifest, **overdue** (past the partner's stated time), **back to enter** (paper results in), **missing or refused** (trace, recollect or cancel), and **transit limit passed** (time or temperature). A **List** view shows the same as a table, filtered by partner.

::fig board

## Packing and the manifest {#manifest}

**Send** puts a referral onto the open manifest for its partner. **Seal** closes the manifest: the box is sealed, the manifest printed with every specimen on it, and its number written on the box.

> rule: One manifest, one box, one partner. Every specimen in the box is on the manifest, and nothing on the manifest is outside the box.

### Packing a box, step by step {#pack}

1. On the Board, under **To refer**, check each specimen against its referral: the right tube, labelled with two identifiers, the referral form with it.
2. Press **Pack onto a manifest**. The specimen joins the open manifest for its partner.
3. When the box is full or the courier is due, **Seal** the manifest. Print it: one copy goes in the box, one stays with the laboratory until the courier signs it.
4. Pack as the partner and the transport rules ask (the triple packaging of WHO's guidance on the transport of infectious substances): leak-proof primary tube, absorbent material, a sealed secondary container, an outer box; cold-chain tests in a cool box with firm ice packs and a logger or thermometer.
5. Write the manifest number and the seal number on the box label.

> tip: Seal the manifest only when the box is sealed. A manifest sealed with the box still open invites a specimen added later that is on no list.

## Each hand-over is signed {#handover}

At every hand-over the person who **takes** the box signs for it: the courier, the hub, the partner's reception. The hand-over records:

- who signed, their role and organisation, and how: ${Object.values(SIGN_HOW_WORD).join("; ")};
- the number read off the box label, and the seal: ${Object.values(SEAL_WORD).join(" or ")};
- each specimen checked against the printed manifest: present, missing, or damaged or leaking;
- for a cold-chain test, the cool box (${Object.values(COOL_WORD).join("; ")}) and a logger or thermometer reading;
- at the partner, its own reference for each specimen; and anything in the box that was not on the manifest.

> why: Custody is a chain: one missing link and nobody can say where the specimen went. A signature at each hand-over tells you which link broke.

## Time and temperature in transit {#transit}

Each specimen's time in transit is checked against its **stability rule**: how long, at what temperature, it stays fit for the test. The desk carries a rule only where a published document was read for it, and names the source; everywhere else it says the rule is not set, and why.

::fig stability

The **Transit** view lists shipments that passed their limit: too long, too warm or too cold. A breach is raised as a problem, and usually means a recollection.

> sample: The stability rules are a sample, not CSO-signed.

## Problems: missing, damaged, refused {#problems}

A specimen **missing in transit** opens a trace: ask the courier, ask the hub, ask the partner, in order, each step recorded. A specimen **damaged** at the hub, or **refused** by the partner, records why and who told us. Each ends in one outcome: found, recollection asked for, or cancelled and the requester told. A recollection raises a new referral linked to the old.

::fig custody

## Results back {#back}

Results return by the partner's portal, a connected system, an SMS printer, or paper. **Back** enters a paper result against its referral. A result that cannot be matched to a referral waits in **Waiting for a match**, with the name and reference as printed, until someone matches it to the right patient, or sets it aside.

> safety: Match on two identifiers, not on a name alone. "AKELLO F." on a partner's report is not enough to put a result on a patient's record.

## Partners, fees and connections {#partners}

**Partners** shows each partner's figures over 90 days: sent, back, back within their stated time, rejected, and the median days. **Fees** reconciles a partner's invoice against what was sent. **Connections** lists how each partner sends results back. Partner history, fees and invoices are invented for the demo.
`,
    figs: {
      chain: {
        kind: "diagram",
        caption:
          "The chain of custody: each hand-over signed, each specimen checked, and the problems that a break raises.",
        render: () => <Custody />,
      },
      board: {
        kind: "page",
        caption:
          "**Send-outs · Board**: referrals by stage, with the tiles that need attention. Pack, seal and enter a result live. Patients and partners' figures are invented.",
        render: () => (
          <PageFig
            page="sendouts"
            view="board"
            live={[
              { label: "Pack RF-207 onto a manifest", ask: { kind: "send", id: "RF-207" } },
              { label: "Seal MF-32", ask: { kind: "seal", id: "MF-32" } },
              { label: "Enter the paper result of RF-199", ask: { kind: "back", id: "RF-199" } },
              { label: "Match UM-14", ask: { kind: "match", id: "UM-14" } },
            ]}
          />
        ),
      },
      stability: {
        kind: "table",
        caption: "The stability rules the desk holds, and the tests it holds none for.",
        render: () => (
          <DataRows
            label="Stability in transit"
            head={["Test", "Sample", "Rule", "Source or why not set"]}
            rows={[
              ...Object.entries(STABILITY).map(([k, r]) => [
                k,
                r.sample,
                r.holds.map((h) => h.words).join("; "),
                r.source,
              ]),
              ...Object.entries(UNSET_WHY).map(([k, w]) => [k, "—", "Not set", w]),
            ]}
          />
        ),
      },
      custody: {
        kind: "page",
        caption:
          "**Send-outs · Manifests**. Record a hand-over at the hub or the partner, or report a box missing, live.",
        render: () => (
          <PageFig
            page="sendouts"
            view="manifests"
            live={[
              {
                label: "Signed in at the hub: MF-31",
                ask: { kind: "so", act: "hub", id: "MF-31" },
              },
              {
                label: "Received at the partner: MF-31",
                ask: { kind: "so", act: "receive", id: "MF-31" },
              },
              { label: "Trace RF-192, missing", ask: { kind: "so", act: "lost", id: "RF-192" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "downtime",
    n: "31",
    title: "Downtime: working on paper and coming back",
    part: PART,
    body: `
Systems go down: the network, the power, the server. A laboratory that cannot work without its computer stops treating patients. **Downtime** is the laboratory's plan for working on paper and coming back without losing a single result.

::fig cycle

## Before: plans, the kit, drills {#before}

- **Plans** list, per scenario (network down, power out, the system down), what each role does, which tests continue and how results go out.
- The **Kit** is the downtime box: printed forms, the reference ranges and critical limits card, pens, the phone list. Its contents are checked.
- **Drills** practise a downtime and record how long it took and what went wrong.
- **Offline** shows what the desk still does with no network, and what it cannot.

## Declaring {#declare}

Only the laboratory lead **declares a downtime**: the reason, when it started, the plan in use. The wards are told that results will come on paper. The desk shows a strip across every page while the downtime runs.

## Working on paper: the forms kit {#forms}

**Print forms** holds the paper kit: eight forms, each printed from the desk with today's work already on it where that helps.

::fig kit

> rule: Paper result slips are **numbered** (DF-0412, DF-0413, …). Every number is accounted for: used, spoilt (void), or still blank in stock. A missing number is chased.

> why: A numbered slip that cannot be found may be a result that reached a patient's notes and never reached the record. Numbering is how the laboratory knows.

No clinical number is invented on a form. Units, decimals, ranges, critical limits, QC targets and temperature bands are read from the desk's own data when the sheet is drawn, and left blank where the desk has none.

::fig print

## Who does what on paper {#roles}

| Role | During the downtime |
| Laboratory lead | Declares it; tells the wards; decides which tests continue; ends it |
| Reception clerk | Logs each specimen on the reception log, with a downtime lab number (DL-) already printed |
| Technologist on shift | Writes results on the bench worksheet; fills a numbered result slip per specimen; runs QC on the QC log sheet; phones criticals and writes each call on the phone log |
| Lab technician | Reads the temperatures twice a day on the temperature log |
| The wards | Send requests on the printed request form; collect the ward copy of each result slip |

> rule: A critical result is phoned exactly as on the desk (Chapter 12), and written on the critical result phone log: to whom, the read-back, and how long it took. Paper does not slow a critical call down.

> tip: Keep the reference ranges and critical limits card in the downtime box, printed from the desk. It is the card with the values in force today; an old photocopy pinned to the wall may not be.

### What not to do {#dont}

- Do not write results on scraps of paper "to type in later". Every result goes on a numbered slip.
- Do not reuse a spoilt slip number. Mark it void; the number is accounted for.
- Do not type the forms in from memory. Type from the paper, and have someone else check against the paper.
- Do not change the form's times to the time you typed it in. The form's own times keep turnaround and HMIS counts right.

## Coming back: enter and check {#enter}

When the system returns, the lead **ends** the downtime. Every paper form is then typed in. **Enter paper forms** takes each form in three steps: **Patient and times** (find the patient by the hospital number written on the form, or the name; keep the form's own collected, received and released times so turnaround and HMIS counts stay right), **Results**, and **Check**. The ranges and limits in force on the day of the form are applied.

Each entry then needs a **second check** by another person, against the paper. **Paper forms** shows every form number: typed in, to type in, void, missing, and blank stock.

::fig enter

## Closing {#close}

The lead **closes** the downtime with a summary once every form is entered and checked and every number is accounted for. In the demo, DT-08 (network down, Thursday 10 December, 09:10–10:25) has ended but is not closed: six forms to type in, one to check, one number missing.
`,
    figs: {
      cycle: {
        kind: "diagram",
        caption: "The downtime cycle, from preparing to closing.",
        render: () => <DowntimeCycle />,
      },
      kit: {
        kind: "table",
        caption:
          "The paper forms kit: eight forms, who uses each, and what the desk fills in from today's work.",
        render: () => (
          <DataRows
            label="Paper forms kit"
            head={["Form", "What it is for", "Who uses it", "Printed with"]}
            rows={FORMS.map((f) => [
              f.name,
              f.use,
              f.who,
              f.today ?? (f.single ? "Prints one way only" : "—"),
            ])}
          />
        ),
      },
      print: {
        kind: "page",
        caption:
          "**Downtime · Print forms**: choose a form, the paper, blank or with today's work, and open the print preview (full screen, with zoom).",
        render: () => <PageFig page="downtime" view="print" />,
      },
      enter: {
        kind: "page",
        caption:
          "**Downtime · Enter paper forms**: DF-0412 in its three steps. Declare a downtime or close one live (lead).",
        render: () => (
          <PageFig
            page="downtime"
            view="enter"
            role="lead"
            live={[
              { label: "Declare a downtime", ask: { kind: "dt", act: "declare" } },
              {
                label: "Close DT-08 with a summary",
                ask: { kind: "dt", act: "close", id: "DT-08" },
              },
            ]}
          />
        ),
      },
    },
  },
];
