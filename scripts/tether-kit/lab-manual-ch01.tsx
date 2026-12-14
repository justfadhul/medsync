/**
 * The Tether Labs Manual, part one: what the Lab Desk is, who uses it, the shell, and the colour and tag language.
 */
import type { Chapter } from "./lab-manual-parts";

import { Label, StatusTag, Tag } from "@/components/tether-kit";
import { FilterChip } from "./desk-parts";
import { LAB_GROUPS, LAB_JOBS, LAB_PAGES } from "./lab";
import { LEAD_ONLY, ROLE_NAME, STAFF, STAGE_WORD } from "./lab-data";
import { PageFig, SpecLine, SpecPart } from "./lab-manual-figs";
import { Arrow, DataRows, LabFigure, Node, Svg } from "./lab-manual-parts";
import { SpecTags } from "./lab-parts";

const PART = "Part I · Getting started";

function WhoDiagram() {
  return (
    <Svg
      w={720}
      h={300}
      label="Who works with the Lab Desk: the ward sends requests and specimens; reception, the bench and the lead work in the desk; results and calls go back to the ward."
    >
      {(m) => (
        <>
          <Node
            x={20}
            y={40}
            w={170}
            h={56}
            title="Ward and clinic"
            sub={["Doctors, clinical officers", "nurses, phlebotomists"]}
          />
          <Node x={275} y={20} w={170} h={44} title="Reception" sub="Receive or reject" />
          <Node x={275} y={90} w={170} h={44} title="The bench" sub="Load, enter, verify" strong />
          <Node x={275} y={160} w={170} h={44} title="Release" sub="Gates, then the ward" />
          <Node
            x={530}
            y={40}
            w={170}
            h={56}
            title="Laboratory lead"
            sub={["Quality, sign-off", "set-up, test menu"]}
          />
          <Node
            x={530}
            y={160}
            w={170}
            h={56}
            title="Partners"
            sub={["Hub, national labs", "private partner (demo)"]}
          />
          <Node
            x={20}
            y={200}
            w={170}
            h={56}
            title="Patient"
            sub={["Report by app, SMS", "or WhatsApp (consent)"]}
          />
          <Arrow d="M190 60 L272 42" marker={m} label="request, specimen" lx={218} ly={34} />
          <Arrow d="M360 64 L360 88" marker={m} />
          <Arrow d="M360 134 L360 158" marker={m} />
          <Arrow
            d="M273 185 C 220 185 200 130 190 92"
            marker={m}
            label="result, critical call"
            lx={210}
            ly={170}
          />
          <Arrow d="M190 228 L272 190" marker={m} dash label="report" lx={235} ly={226} />
          <Arrow d="M528 70 L448 110" marker={m} dash label="QC, sign-off" lx={522} ly={112} />
          <Arrow
            d="M448 115 C 500 140 510 170 528 182"
            marker={m}
            label="send-out"
            lx={505}
            ly={150}
          />
        </>
      )}
    </Svg>
  );
}

function GroupsTable() {
  return (
    <DataRows
      label="The side menu"
      head={["Group", "Pages, in menu order", "Place hue"]}
      rows={LAB_GROUPS.map((g) => [
        "title" in g ? g.title : "Start",
        g.ids.map((id) => LAB_PAGES[id].title).join(" · "),
        <Label key={g.hue} hue={g.hue}>
          {g.hue}
        </Label>,
      ])}
    />
  );
}

function JobsTable() {
  return (
    <DataRows
      label="The Start jobs"
      head={["Job", "Where it opens"]}
      rows={LAB_JOBS.map((j) => [j.label, j.note])}
    />
  );
}

function PeopleTable() {
  return (
    <DataRows
      label="People in the demo"
      head={["Name (invented)", "Role and shift in the demo"]}
      rows={[
        ...STAFF.map((x) => [
          x.name,
          `${x.role}, ${x.shift}${x.name === ROLE_NAME.tech || x.name === ROLE_NAME.lead ? " · you can sign in as this person" : ""}`,
        ]),
      ]}
    />
  );
}

function TagsFig() {
  return (
    <LabFigure>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Tag state="todo">To receive</Tag>
          <Tag state="doing">Urgent</Tag>
          <Tag state="live">Running now</Tag>
          <Tag state="done">Released</Tag>
        </div>
        <span className="text-cap text-tk-ink-3">
          Workflow: a square Tag in four states. Not started, needs someone, happening now,
          finished. Never red, amber or green.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <StatusTag tone="ok">QC passed</StatusTag>
          <StatusTag tone="caution">High risk</StatusTag>
          <StatusTag tone="critical">Critical</StatusTag>
          <StatusTag tone="info">Provisional target</StatusTag>
        </div>
        <span className="text-cap text-tk-ink-3">
          State of a patient, a specimen, stock, a temperature or an instrument: a StatusTag, always
          an icon and a word.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Label hue="violet">Start</Label>
          <Label hue="sky">Bench</Label>
          <Label hue="plum">Quality</Label>
          <Label hue="slate">Records</Label>
        </div>
        <span className="text-cap text-tk-ink-3">
          Place: a cool hue says where you are. It never marks a state.
        </span>
      </div>
    </LabFigure>
  );
}

function SpecTagsFig() {
  const ids = ["LB-4120", "LB-4105", "LB-4061", "LB-4203"];
  return (
    <LabFigure>
      <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {ids.map((id) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <SpecLine id={id} />
            <SpecPart id={id} render={(sp) => <SpecTags sp={sp} stage />} />
          </li>
        ))}
      </ul>
    </LabFigure>
  );
}

function ChipFig() {
  return (
    <LabFigure>
      <div className="flex flex-wrap items-center gap-2">
        <FilterChip
          label="Open"
          n={3}
          on={false}
          onClick={() => undefined}
          critical={{ open: 3 }}
        />
        <FilterChip label="Acknowledged" n={4} on={false} onClick={() => undefined} />
        <FilterChip label="All sections" on onClick={() => undefined} />
      </div>
    </LabFigure>
  );
}

function StagesTable() {
  return (
    <DataRows
      label="Bench stages"
      head={["Stage key", "What the desk calls it"]}
      rows={Object.entries(STAGE_WORD).map(([k, v]) => [k, v])}
    />
  );
}

export const CH01: Chapter[] = [
  {
    id: "welcome",
    n: "1",
    title: "Welcome to the Lab Desk",
    part: PART,
    body: `
This manual teaches the Tether Lab Desk: the screen a hospital laboratory works from, all day, from the first specimen at the reception window to the last temperature reading before the night shift. It is written for everyone who touches laboratory work. The laboratory technologist and technician at the bench. The person at reception who checks labels against requests. The laboratory lead, who is also the quality officer in most Ugandan regional referral laboratories. And the clinicians and nurses who send work to the laboratory and wait for it to come back.

It is a long book on purpose. A laboratory runs on rules, and most of those rules exist because somebody, somewhere, was harmed when they were missing. A rule you understand is a rule you keep at four in the morning, with a queue at the window and the analyser beeping. So every chapter explains what the desk does, then why it does it, then what you do when it stops you.

## How to read this manual {#how}

You do not need to read it in order. The chapters follow a specimen through the laboratory, then turn to the work that keeps results trustworthy: quality control, equipment, reagents, sample storage, send-outs and downtime. Then come the records the laboratory keeps and reports, set-up and the test menu, and the Schedule. The appendices hold a glossary, every status word, the sources, the numbers, the shortcuts and the decisions still open.

- **New to the desk?** Read Part I (this chapter to Chapter 3), then Chapter 4 on the life of a specimen.
- **At reception?** Chapters 5 to 7.
- **On the bench?** Chapters 7 to 12, then the quality chapters, which are the heart of the book.
- **Laboratory lead or quality officer?** Part IV, Quality, Chapters 17 to 26, then Chapters 27 to 35.
- **Sending work from the ward?** Chapters 5, 6, 10 and 12. They tell you what the laboratory needs from you and what it will send back.

Every figure in this book is the desk itself. Where a figure says **Live desk page** or **Live desk part**, it is the real component, running on the demo hospital's invented data. You can click it. Tabs switch, lists open, and buttons marked **Open this live** open the desk's real dialogs on top of the page. Nothing you do in a figure leaves it: each figure keeps its own copy of the demo laboratory, and closing the manual forgets it.

::fig who

## What the Lab Desk is {#what}

The Lab Desk is a laboratory information system for one hospital laboratory, shaped for the way Ugandan public hospital laboratories work. It is not a separate product bolted onto the hospital record: a request typed on the ward arrives at the bench, the result released at the bench arrives back on the ward, and a critical value goes to the doctor who ordered it and then, if nobody answers, up a chain of people until someone does.

It does six jobs.

1. **It tracks every specimen** from the request to disposal, so nothing is lost between the ward and the bench, and nobody has to phone to ask where a result is.
2. **It keeps results honest.** A result leaves the laboratory only after it has passed the release gates: the units and decimals are right, quality control for that test passed, any delta check has been decided, a critical value has a call planned, the instrument was in service and the person was authorised on it.
3. **It makes critical results reach a person.** Not a printer, not an inbox: a named clinician who acknowledges them, with every attempt timed.
4. **It runs quality control properly**, with Levey-Jennings charts and Westgard rules applied by the desk, not by memory, and results held automatically when a run fails.
5. **It keeps the laboratory's quality management system**: nonconformities, external quality assessment, documents, competency, equipment, stock and the management review, in the shape ISO 15189:2022 and the WHO AFRO SLIPTA checklist ask for.
6. **It keeps working when things break**: paper forms during a downtime, entered and checked afterwards, and an offline mode when the network drops.

::fig today

## What this manual is not {#not}

> safety: This manual describes a prototype with invented data. It is not a standard operating procedure for any real laboratory, and it gives no clinical advice: no doses, no treatment decisions, no interpretation of a patient's result. Where the desk carries a number, such as a reference range, a critical limit, a breakpoint or a stability time, the manual says where it came from and whether it has been signed by the Clinical Safety Officer (CSO). Most have not.

Three words appear throughout.

- **Sample, not CSO-signed.** A rule taken from a published source and loaded so the desk can be shown working. It must be reviewed and signed by the hospital's Clinical Safety Officer before it is used on real patients.
- **Not set.** A number the desk needs, which nobody has verified. The desk leaves it empty and says so, rather than inventing a plausible value. You will see "not set" often in this manual. It is deliberate.
- **Owner decision pending.** A question only the product owner or the hospital can answer, such as whether an HIV result may be sent by SMS. The desk shows what it does today and the manual says that the question is open. Appendix G lists them all.

## A day on the desk {#day}

To see how the parts fit, here is one ordinary day, told through the chapters that cover each step. The names are the demo's.

**07:30, the day shift starts.** Sarah Nabirye signs in. The **Schedule** shows who is on each bench and who holds the on-call phone (Chapter 35). On **Today**, the first things are the jobs before patients: QC on every analyser plan, kit controls on each rapid-test lot in use, the morning temperatures (Chapters 17, 22 and 27).

**08:00, QC.** The magnesium run passes. The ionised calcium run breaks 2-2s: both levels high. The desk holds calcium results, raises a nonconformity, and Sarah follows the steps of Chapter 20: cause, fix, rerun, look-back.

**08:30, the wards.** Requests arrive in **Ward orders** from the four-part request form (Chapters 5 and 6). One has no hospital number; it is queried, not guessed. The phlebotomy round is planned and the labels printed.

**09:00 onwards, the bench.** Specimens are received or rejected with a reason the ward will see (Chapter 7), loaded, resulted, verified and released through the gates (Chapters 8 and 9). A potassium comes out critical: the call is made, the value read back, and the call recorded (Chapter 12).

**10:00, microbiology.** Yesterday's blood cultures are read; a Gram stain is phoned as a critical; plates are read and set up for sensitivities (Chapters 13 to 15).

**11:00, transfusion.** A theatre case needs crossmatched blood; an emergency needs group O at once (Chapter 16).

**12:00, send-outs.** The viral loads are packed onto a manifest, sealed and signed for by the courier (Chapter 30). A paper result back from a partner is entered and matched to its patient.

**14:00, the quality officer's hour.** An EQA round is submitted, a nonconformity closed after its action was checked, a new reagent lot accepted (Chapters 23, 25 and 28).

**16:30, before the evening shift.** Stored samples go into their boxes; samples past their retention are disposed of with a witness (Chapter 29). The afternoon temperatures are read. The lead looks at the day's indicators and the register (Chapters 25 and 33).

**Any time, the network fails.** The lead declares a downtime, and the paper kit comes out (Chapter 31).

## The demo hospital {#demo}

The figures run on one invented laboratory: **Lubiri Regional Referral Hospital**, on a Friday in December at 10:40 in the morning. Its people, patients, wards, analysers, lots and results are all invented. The patients have Ugandan names because the desk is built for Ugandan hospitals; none of them is a real person.

::fig people

The demo has two people you can be. **Sarah Nabirye** is a laboratory technologist on the bench. **Moses Tumusiime** is the laboratory lead. The desk lets the lead do a handful of things the technologist cannot, such as signing a QC plan, declaring a downtime or changing the test menu. When the technologist tries one, the desk says: "${LEAD_ONLY}"

> tip: In the desk itself, the Demo menu at the top of the screen switches who is signed in, makes a specimen arrive, empties the test menu or drops the network. The figures in this manual are fixed to one person each; the caption says which.
`,
    figs: {
      who: {
        kind: "diagram",
        caption:
          "Who works with the Lab Desk. Requests and specimens come from the ward; reception, the bench and release happen in the desk; the lead keeps quality; partners take what the laboratory does not test. Results and critical calls go back to the ward, and the patient may receive a report.",
        render: () => <WhoDiagram />,
      },
      today: {
        kind: "page",
        caption:
          "The **Today** page as Sarah Nabirye sees it at 10:40: her shift, what is due next on the clock, the bench by stage, the laboratory at a glance by section, and her work list with late work first. Every count opens the list it counts.",
        render: () => <PageFig page="today" />,
      },
      people: {
        kind: "table",
        caption: "The people in the demo laboratory. All invented.",
        render: () => <PeopleTable />,
      },
    },
  },
  {
    id: "shell",
    n: "2",
    title: "Roles, signing in and the shell",
    part: PART,
    body: `
The desk has the same frame on every page: a side menu on the left, a bar across the top with the page's name, the clock and the Demo controls, and the page below. On a phone the side menu folds away behind a menu button. This chapter walks through the frame so the rest of the book can talk about pages.

## Who signs in {#roles}

Everyone signs in as themselves. The desk records every act against the person who did it, at the time they did it, in the audit trail. There is no shared bench login. A shared login would make the audit trail say "the bench did it", which is useless when something has gone wrong and somebody needs to know who verified a result.

The desk knows two kinds of laboratory staff today.

| Role | What they do in the desk |
| --- | --- |
| Laboratory technologist or technician | Receive and reject specimens, load the analyser, enter, verify and release results, phone criticals, run QC, log maintenance, receive stock, pack send-outs, enter paper forms. |
| Laboratory lead | Everything above, and the acts a laboratory keeps to one accountable person: signing QC plans and targets, accepting new control lots, declaring and closing a downtime, the test menu and its reference ranges, signing set-up changes, the management review. |

> owner: Who authorises the laboratory lead is an open question. The desk lets the lead sign set-up changes; who signs the lead's own changes (a second lead, the hospital director, the CSO) is not decided. See Appendix G.

The rule that the person who enters a result should not be the only one who checks it is kept by the **verify** step: a result is entered, then verified, then released. Chapter 9 explains when one person may do two of these and when the desk asks for a second.

## The side menu {#menu}

The side menu groups the pages by what they are for. Each group has a **place hue**, a cool tint that tells you where you are. The hue is only ever about place. It never says that something is good, bad or urgent.

::fig groups

Next to most page names is a count. The count is the work waiting on that page, not the number of things on it. For the Bench it is the specimens to receive plus those to verify plus those to release. For Criticals it is the critical results not yet acknowledged. For Quality it is the nonconformities still open. For Equipment it is what is down or overdue for maintenance. For Stock it is the lots on hold. For Send-outs it is the referrals still to send, the overdue ones, the ones back without a result, and the partner results the desk could not match to a referral.

> owner: Two questions about counts are open: whether the Bench badge should count every stage or only the stages a person must act on, and whether a send-out that is missing or refused at the partner should be counted in the Send-outs badge. See Appendix G.

## Start, and the jobs it offers {#start}

On the Today page the **Start** button opens a short list of the jobs people do most, each one sent straight to the page that does it, with the right dialog already open.

::fig jobs

## Scan or search {#find}

The search box at the top of the side menu is also where a barcode scanner types. Scan a specimen label and the desk opens that specimen. Type part of a page name, a job or a specimen number and the desk lists what matches. On a computer, **Ctrl K** (or **⌘ K** on a Mac) opens it from anywhere. Appendix F lists the keyboard shortcuts.

## Today and Needs you {#today}

Two pages sit above the others. **Today** is the person's own day: their shift, what is due on the clock, their work list with late work first, and the laboratory at a glance. **Needs you** is the laboratory's list of everything that is waiting on a person, across every page, sorted so the most urgent is first. A lead uses Needs you to see what is stuck; a technologist uses Today to see what is theirs.

::fig needs

::fig lead

## The clock line {#clock}

At the top right the desk shows the day, the time and the laboratory's state: **Live** when everything is connected, **Downtime** while a declared downtime is running, and **Offline** when this computer has lost the network. Chapter 31 explains each. When a downtime is live, a strip across the top of every page says so and offers the way into paper form entry.

## The Demo controls {#demo}

The Demo menu belongs to the prototype, not to a real laboratory. It switches the person signed in, makes a new specimen arrive at reception, empties the test menu so you can see a first-day laboratory, drops the network, switches the theme and the colours, and resets the desk to its starting state. In this manual, the theme switch at the top of the page does the same job for every figure at once.
`,
    figs: {
      groups: {
        kind: "table",
        caption:
          "The side menu, read from the desk's own definition: four groups, each with its place hue. The violet group holds the two pages about the person's own day.",
        render: () => <GroupsTable />,
      },
      jobs: {
        kind: "table",
        caption:
          "The jobs that Start offers, read from the desk. Each opens on the page that does it.",
        render: () => <JobsTable />,
      },
      needs: {
        kind: "page",
        caption:
          "**Needs you**: everything waiting on a person, across the laboratory. Each line says what, for whom, and where it is done.",
        render: () => <PageFig page="needs" />,
      },
      lead: {
        kind: "page",
        caption:
          "**Today** for the laboratory lead, Moses Tumusiime. The same page, with the lead's own work: plans to sign, reviews due, set-up changes waiting.",
        render: () => <PageFig page="today" role="lead" />,
      },
    },
  },
  {
    id: "colour",
    n: "3",
    title: "The colour and tag language",
    part: PART,
    body: `
A laboratory screen is read in a hurry. The desk uses colour sparingly and the same way everywhere, so that a colour on screen always means the same kind of thing. If you learn this chapter, every other page reads faster.

## Three kinds of meaning {#three}

The desk separates three things that other systems often mix up.

1. **Where you are.** A place hue: violet for your own day, sky for the bench, plum for quality, slate for records. It tints the icon beside a page's name and the tiles inside that page. It never goes on a button, a count or a status.
2. **Where a piece of work stands.** A square **Tag** in one of four states: not started, needs someone, happening now, finished. Workflow tags are neutral. A specimen "to verify" is not in danger; it is waiting for a person.
3. **The state of a patient, a specimen, stock, a temperature or an instrument.** A **StatusTag**, which is the only place red, amber and green appear, and always with an icon and a word.

::fig tags

> rule: Red, amber and green never mark a workflow state. "Late" is a workflow fact, so it is a Tag. "Critical" is a fact about the patient's result, so it is a StatusTag. "QC failed, held" is a fact about the instrument, so it is a StatusTag in amber. "To verify" is neither, so it is a Tag.

> why: A red "To do" teaches people that red means "there is work", and then a red "Critical" no longer stands out. Keeping red for the patient keeps it loud. The rule comes from the Tether design system, which takes it from clinical user-interface research (NHS Common User Interface, NIST EHR usability guidance).

## Never colour alone {#alone}

Every coloured state also has a word, and usually an icon. About one man in twelve has some colour blindness, screens wash out in sunlight, and a printed report may be photocopied in grey. So the desk never relies on colour: a critical value says **Critical**, a high value has an arrow and **High**, and a passed QC run says **Passed**.

## Specimen tags {#spec}

On the Bench, each specimen carries the tags that apply to it. Here are four from the demo.

::fig spec

| Tag | Kind | Meaning |
| --- | --- | --- |
| The stage, such as **To receive** | Tag | Where the specimen is in the laboratory. See Chapter 4. |
| **Urgent** | Tag (needs someone) | Ordered urgent on the request. Goes to the top of its list. |
| **Late by n min** | Tag (needs someone) | Past the stated turnaround time for its test. |
| **High risk** | StatusTag (amber) | Marked high risk at collection. It is opened in the safety cabinet under the signed high-risk procedure, and receiving it asks you to confirm the procedure was followed. |
| **Critical** | StatusTag (red) | A result beyond a critical limit. A call is owed. |
| **Delta to decide** | Tag | The result differs from this patient's last one by more than a set limit, and a person must decide. Delta checks are off in the demo because no delta limit is set. |
| **From paper DF-…** | Tag | The result was first written on a downtime paper form, and carries the form number. |
| **Amended** | Tag | The result was changed after release; the old value is kept and the ward is told. |

## The critical chip {#chip}

One control breaks the quiet rule on purpose. On the Criticals page and on the Bench, the filter chip that leads to critical results is filled red while any exist, and it beats slowly while any are not acknowledged. The more there are, the quicker the beat. Its word and count still carry the meaning; the colour and the beat add to them. The beat stops for people who ask their computer to reduce motion.

::fig chip

## Typography and numbers {#type}

Numbers in the desk use tabular figures, so they line up in columns and do not shift as they change. A value and its unit are never split across lines. Results show exactly the decimals the test menu sets: a magnesium of 0.8 is written 0.80 if the test has two decimals, because "0.8" and "0.80" claim different precision.

## The stages, in words {#stages}

The desk names every bench stage in words, and uses the same words everywhere.

::fig stages
`,
    figs: {
      tags: {
        kind: "part",
        caption:
          "The three kinds of mark. Workflow Tags are neutral; StatusTags carry red, amber or green with an icon and a word; place Labels carry a cool hue. Drawn with the desk's own components.",
        render: () => <TagsFig />,
      },
      spec: {
        kind: "part",
        caption:
          "Specimen tags on four demo specimens: an urgent, high-risk packed cell volume still to receive; a critical full blood count waiting for release; a creatine kinase entered from a paper form during a downtime; and a late reticulocyte count.",
        render: () => <SpecTagsFig />,
      },
      chip: {
        kind: "part",
        caption:
          "The critical chip, filled and beating while three critical results wait for acknowledgement, beside two ordinary filter chips. With reduced motion, it is filled but still.",
        render: () => <ChipFig />,
      },
      stages: {
        kind: "table",
        caption: "The stage words, read from the desk.",
        render: () => <StagesTable />,
      },
    },
  },
];
