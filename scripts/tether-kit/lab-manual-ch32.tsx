/**
 * The Tether Labs Manual, part seven: records and running the lab. HMIS returns, the register, reports, the audit
 * trail and print previews, set-up and the test menu, and the Schedule.
 */
import type { Chapter } from "./lab-manual-parts";

import { FORM } from "./lab-hmis-data";
import { PageFig } from "./lab-manual-figs";
import { Arrow, DataRows, Node, Svg } from "./lab-manual-parts";
import { BENCHES, GAP_WORD, KIND_WORD, SHIFT_NOTE, SHIFTS, shiftTime } from "./lab-schedule-data";

const PART = "Part VII · Records and running the lab";

function SignFlow() {
  return (
    <Svg
      w={760}
      h={150}
      label="How a setting changes. Someone drafts the change. The author never signs their own draft. The lead signs with a fresh second factor. A clinical rule then waits for the clinical safety officer. Only then does it come into effect, when signed or on a date. A signer can return the draft with a reason."
    >
      {(m) => (
        <>
          <Node x={10} y={40} w={130} h={50} title="Draft" sub="Anyone allowed" />
          <Node
            x={180}
            y={40}
            w={150}
            h={50}
            title="Lead signs"
            sub="Not the author; second factor"
            strong
          />
          <Node x={370} y={40} w={150} h={50} title="CSO signs" sub="Clinical rules only" strong />
          <Node x={560} y={40} w={190} h={50} title="In effect" sub="When signed, or on a date" />
          <Arrow d="M140 65 L178 65" marker={m} />
          <Arrow d="M330 65 L368 65" marker={m} />
          <Arrow d="M520 65 L558 65" marker={m} />
          <Arrow
            d="M255 90 C 255 130 75 130 75 92"
            marker={m}
            dash
            label="returned, with a reason"
            lx={165}
            ly={138}
          />
        </>
      )}
    </Svg>
  );
}

function HmisFlow() {
  return (
    <Svg
      w={760}
      h={120}
      label="The HMIS 105 laboratory return in four steps: count from the register, check (month closed, no blank required cell, counts agree, outliers reviewed), sign by the In-Charge, export, by the 7th of the following month."
    >
      {(m) => (
        <>
          {[
            ["Count", "From the register"],
            ["Check", "Closed, complete, agrees"],
            ["Sign", "The In-Charge"],
            ["Export", "By the 7th"],
          ].map(([t, sub], i) => (
            <Node
              key={t}
              x={10 + i * 190}
              y={35}
              w={170}
              h={50}
              title={t!}
              sub={sub}
              strong={i === 2}
            />
          ))}
          {[0, 1, 2].map((i) => (
            <Arrow key={i} d={`M${180 + i * 190} 60 L${198 + i * 190} 60`} marker={m} />
          ))}
        </>
      )}
    </Svg>
  );
}

export const CH32: Chapter[] = [
  {
    id: "hmis",
    n: "32",
    title: "HMIS 105 and 033b: the national returns",
    part: PART,
    body: `
Every month the laboratory reports what it did to the Ministry of Health on the **HMIS 105**, the health unit's outpatient monthly report, whose Section 10 is the laboratory. Every week it reports notifiable conditions on the **HMIS 033b**. Both are filled by hand in many laboratories, from paper registers, late at night. The desk counts them from its own register, and every figure opens to the register lines behind it.

::fig flow

## HMIS 105, monthly {#105}

The form in use is ${FORM.name}, ${FORM.print} (the form of the ${FORM.revision} HMIS revision). It is due on the **${FORM.timing}** (${FORM.timingSource}).

The page works in four steps:

1. **Count**: each row of the form, counted from the register for the month. Press a figure to see the register lines it counts.
2. **Check**: the month is closed; no required cell is blank; the counts agree with the register; outliers against last month have been reviewed.
3. **Sign**: the In-Charge signs.
4. **Export**: as a DHIS2-style data value set (JSON) or CSV, with the due date and whether it went on time.

> owner: No eHMIS or DHIS2 data element ID was found in a public source, so every row's ID is left unset and marked not verified. ${FORM.later}

> sample: Which of the desk's tests count on which row of the form is a sample, not signed: the laboratory lead and the HMIS focal person sign the real mapping. The outlier rule is the laboratory's own sample setting.

::fig month

### When a count does not agree {#agree}

The check "counts agree with the register" fails when a figure on the form differs from the register's lines for the month. The commonest reasons, and what to do:

- **Paper forms not yet typed in.** A downtime's results are not in the register until entered (Chapter 31). Finish the entry first.
- **A specimen counted under the wrong row.** The row mapping decides which test goes where; open the figure, read the lines, and correct the mapping draft for signing if a test is on the wrong row.
- **A result amended after the month closed.** The register shows the amendment; the form counts the result as it stands at closing.

An **outlier** is a row that moved a lot from last month. It is not an error; it is a question. A malaria count that doubled may be a real outbreak, which the district wants to know about fast, or a counting fault. Review each outlier and say which.

> why: HMIS figures decide where the country sends test kits and staff. A wrong count is not only a paperwork error; next quarter's kits arrive on it.

## HMIS 033b, weekly {#033b}

The weekly return covers Monday to Sunday and is sent **every Monday** (Uganda National Technical Guidelines for IDSR, 3rd edition, 2021, Annex 2H). The desk fills the laboratory's rows (for example, malaria tests done and positive) for each week, and records when each week was sent.

::fig week
`,
    figs: {
      flow: {
        kind: "diagram",
        caption: "The monthly return: count, check, sign, export.",
        render: () => <HmisFlow />,
      },
      month: {
        kind: "page",
        caption:
          "**HMIS 105 · monthly**: the laboratory section counted from the register, with its checks. Invented counts.",
        render: () => <PageFig page="hmis" view="month" role="lead" />,
      },
      week: {
        kind: "page",
        caption: "**HMIS 033b · weekly**: the laboratory's rows, week by week. Invented counts.",
        render: () => <PageFig page="hmis" view="week" />,
      },
    },
  },
  {
    id: "records",
    n: "33",
    title: "The register, reports, the audit trail and print previews",
    part: PART,
    body: `
## The register {#register}

The **Register** is the laboratory's legal record of every specimen it took in: one line each, by day, from the bench, cultures, transfusion and send-outs, and the past lines back to 1 October in the demo. Tiles across the top count specimens, rejected, in progress, and those released later than stated.

- **Search and filters**: by period, section, ward, outcome and mark (critical, amended, late, downtime).
- **Page totals** at the foot of each page.
- **Each line opens its full record**: who did what and when, turnaround against the stated time, holds, calls and amendments.
- **Print** the day's register in its own columns (A4 or A5), or **save it as CSV**.

> rule: A restricted test (HIV, hepatitis B, syphilis) keeps its line, number and times in the register, but never the patient, the test name or the result.

> why: The register is read by many people for many reasons: auditors, HMIS counts, a manager looking at workload. None of them needs to know who tested positive for HIV.

::fig register

## Reports {#reports}

**Reports** are the lead's management reports, each counted from the register and the desk's records over a chosen period, ward, section and priority (urgent or routine):

| Report | What it shows |
| Workload | Specimens received, a day on average, the busiest hour of receipt, urgent; by section, test and ward |
| Turnaround | Median and 90th percentile from receipt to release, within and later than the stated time; by test, section and bench stage |
| Rejections | The rejection rate, the commonest reason, the highest ward rate, new samples asked for; by reason, ward and section |
| Critical calls | Critical results, the median and longest time to reach someone, nobody reached; each critical result |
| Referrals | Sent out, median days out, still out, with an agreed target; by test |
| Quality | QC runs, EQA rounds open, downtimes, kits with unexplained loss; with a door to HMIS 105 |

> rule: A rate with nothing under it says **No data**, never 0 %. A target nobody set says **Not set**.

Each report gives its figures, compact tables, a small chart only where a shape helps, a CSV and a printout.

::fig reports

## The audit trail {#audit}

Every act on the desk writes a line to the **Audit trail**: when, who, the category (Bench, Criticals, Quality, Equipment, Stock, Send-outs, Downtime, Reports, Set-up, Transfusion), the action and the details. Lines cannot be edited or deleted. The trail can be searched, filtered by category, and saved as a view. Appendix C lists the actions found in the demo's trail.

::fig audit

### The register and the audit trail are not the same {#regaudit}

The **register** answers "what specimens did the laboratory take in, and what happened to each?" It is one line per specimen, and it is what HMIS and the reports count. The **audit trail** answers "who did what on the desk, and when?" It is one line per act: a receipt, a release, a printed report, a changed setting. An auditor uses both: the register to pick a specimen, the trail to see every act on it.

### Turnaround, defined {#tat}

Turnaround on the desk runs from **receipt** at the laboratory to **release** of the result. It does not include the time before the specimen reached the laboratory, which the laboratory does not control and the ward does. Each test has a **stated time**: the laboratory's own promise on the Test menu. "Later than stated" counts results that took longer than that promise.

## Print previews {#print}

Patient reports, culture reports, the register, reports, manifests, rotas and the paper forms all print through the same **print preview**: the document laid out on A4 or A5 sheets as the printer will cut them, with the running head and "Page n of N" on each sheet, always on white paper whatever the screen theme. **Full screen** opens the preview over the whole screen, with zoom (fit, page width, 100 %, 150 %).

> tip: The preview is close, not the printer's own: a row the printer keeps whole may move to the next sheet. Check the first page of a long printout.
`,
    figs: {
      register: {
        kind: "page",
        caption:
          "**Register**: a line per specimen, filters, totals, and a line's full record. Invented patients and times.",
        render: () => <PageFig page="register" />,
      },
      reports: {
        kind: "page",
        caption:
          "**Reports · Workload** over the chosen period. Switch report on the page itself. Invented figures.",
        render: () => <PageFig page="reports" view="work" role="lead" />,
      },
      audit: {
        kind: "page",
        caption: "**Audit trail**: every act, who and when. Invented entries.",
        render: () => <PageFig page="audit" />,
      },
    },
  },
  {
    id: "setup",
    n: "34",
    title: "Set-up, signatures and the test menu",
    part: PART,
    body: `
## Waiting for a signature {#sign}

Nothing that changes how results are made or reported comes into effect on one person's word. **Set-up** begins with what waits for a signature: needs your signature, waiting for others, returned, in effect.

::fig signflow

> rule: The author never signs their own draft. A signature needs a fresh second factor. Clinical rules (reference ranges, critical limits, delta checks) wait for the clinical safety officer after the lead.

In the demo: critical limits for clinical chemistry (version 3), a QC plan for the reticulocyte count, a delta rule for magnesium (version 2), and the partner tests for a referral laboratory.

### Why a second factor, and why never the author {#whysign}

A signature says "I checked this and I stand behind it". If the person who wrote a change could sign it, nobody would have checked it. If a signature needed only a password, anyone who saw the password over a shoulder could sign. The second factor, asked for again at the moment of signing, makes the signature that person's own.

A signer who disagrees **returns** the draft with a reason; the author can change it and send it back for signing, or withdraw it. A change can come into effect **when signed** or **on a date**, so a new critical limit can start at a shift change, with everyone told.

## Settings {#settings}

**Settings** are grouped: **Tests** (the menu, profiles, the catalogue, analyser profiles), **Result safety** (reference ranges, critical limits, call contacts, delta checks), **Patients** (release, plain-language reports, SMS), **Quality plans** (QC, kits, lots) and others. Each setting shows its value as signed, or "from the signed catalogue"; the demo shows no clinical number for any of them. **Propose a change** starts a draft.

::fig settings

## The test menu {#menu}

The **Test menu** is the laboratory's list of the tests it offers, by section, each with the results that come with it, where it is done (in-house, referred, not offered), its hours, the laboratory's own stated turnaround, and its partner for referred tests.

- **Start from your level** loads a full menu for the hospital's level in one step (lead only).
- **Add tests** by name, short name or a result inside them (lead only).
- A test's detail opens its results table: each result's reference range and critical limits, prefilled from published sources, edited by the lead as a draft that the lead and the CSO sign. The signed values stay in effect until then.
- **Hospital profiles** are several tests ordered as one (an antenatal profile, pre-operative bloods). They appear on the request form as toggles (Chapter 5).

### Where a test is done, and its stated time {#where}

Each test on the menu is **in-house**, **referred** (to a named partner, with the partner's own stated time) or **not offered**. Changing where a test is done changes the request form at once: a referred test shows its route on the form's right-hand side, and a test not offered says "Not on this lab's menu. Phone the lab before asking." The **hours** say when the test runs (all hours, working hours, or set later); the menu gives no clock times, so the form says so rather than guessing whether a test runs now.

The **stated turnaround** is the laboratory's promise to its users for each test. It is not a national figure; it is what this laboratory says it can do, and the Reports and the register measure it against what actually happened. Set it honestly: a promise the laboratory keeps nine times in ten is worth more than a fast one it rarely keeps.

> sample: Tests and results come from the catalogue proposal, a sample not yet signed. Sections are the catalogue's recommendation; a laboratory changes one only when it runs the test elsewhere.

::fig menu
`,
    figs: {
      signflow: {
        kind: "diagram",
        caption:
          "How a setting changes: drafted, signed by the lead (never the author), by the CSO for clinical rules, then in effect.",
        render: () => <SignFlow />,
      },
      settings: {
        kind: "page",
        caption: "**Set-up · Waiting for a signature**, as the lead. Sign or return a draft live.",
        render: () => (
          <PageFig
            page="setup"
            view="sign"
            role="lead"
            live={[
              { label: "Sign the delta rule for magnesium", ask: { kind: "sign", id: "sg3" } },
              { label: "Return the QC plan draft", ask: { kind: "return", id: "sg2" } },
            ]}
          />
        ),
      },
      menu: {
        kind: "page",
        caption: "**Test menu · Tests by section**. Add tests or edit a profile live (lead).",
        render: () => (
          <PageFig
            page="menu"
            view="menu"
            role="lead"
            live={[
              { label: "Add tests", ask: { kind: "menu_add" } },
              { label: "New hospital profile", ask: { kind: "menu_profile" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "schedule",
    n: "35",
    title: "The Schedule: rota, calendar and who can work where",
    part: PART,
    body: `
A laboratory is only as safe as the people on its benches at 3 in the morning. The **Schedule** holds the staff rota, the calendar of the laboratory's scheduled jobs, who may work where, and the swaps, leave and training that change the rota.

## The rota {#rota}

The rota is a week grid, laid out like the pharmacy roster: **benches and shifts are rows, days are columns, and people are chips** in the cells. A group called **The whole lab** holds the shifts that are not tied to one bench, such as the on-call phone; **leave and training** have rows of their own. A status line under the title says whether the week is **In use** or a **Draft** (next week is a draft until the lead puts it in use).

::fig shifts

The toolbar moves a week back or forward, returns to **Today**, filters by bench, switches between In use and Draft, **Print**s the rota, and **Change a day** opens one person's day.

## Coverage problems {#gaps}

A cell with a problem carries a tag with a **word**, never colour alone:

::fig gapwords

The lead gets **Fill** on each problem: it opens the day dialog for that slot, with each person's **authorisation** shown, so the lead only puts someone on a bench they may work. **Coverage problems** on the page lists every problem from today to Sunday, grouped by day.

> rule: Every bench a shift must cover has at least one authorised person on it. Out of hours, the emergency benches (reception, haematology, clinical chemistry, parasitology and transfusion) must be covered; on a weekday day shift, every bench.

> sample: ${SHIFT_NOTE}.

### Filling a gap, step by step {#fill}

1. In **Coverage problems**, read the word and the place: "No authorised person, Microbiology, Friday day shift".
2. Press **Fill**. The day dialog opens on that slot.
3. Look at each person's authorisation for the bench: authorised, in training (with a review date), or not authorised. Pick an authorised person who is not already on another shift that day.
4. Save. The problem leaves the list, and the change is written to the rota's history and the audit trail.
5. Tell the person. The desk records the change; it does not ring anyone.

> safety: A person in training on an instrument works under supervision. Putting them alone on a night shift on that bench leaves the bench uncovered in all but name.

## Who carries the load {#load}

Under the grid, **Who carries the load** counts each person's day, evening, night and on-call shifts and weekends this week, and the total, busiest first. A rota that is fair on paper can still put every night on the same two people; this table shows it.

::fig rota

## Who's on now {#now}

**Who's on now** is a table of benches: who is on each, and until when. The same list appears on the Today page, so anyone can find who to call.

## Who can work where {#cover}

**Who can work where** shows, for each person and bench, whether they may work it and why: authorised on the bench's instruments (from Equipment, users), in training with a review date, or not authorised; and their competency from Quality (Chapter 26).

## The lab calendar {#calendar}

The **Lab calendar** lists every scheduled job the desk already holds, today or over the next 7 days and later to mid-January: ${Object.values(KIND_WORD).join(", ").toLowerCase()} and more, each with its time, who does it from the rota, its state (done, due, overdue) and a way to the page that does it.

## Swaps, leave and changes {#swaps}

**Ask for a swap** offers one of your shifts to someone else, with a reason; the lead approves or declines it. **Add leave or training** (lead) records time away. Every change to the rota is kept in its own history and in the audit trail.

::fig swaps
`,
    figs: {
      shifts: {
        kind: "table",
        caption:
          "The shifts and benches of the demo's rota: the laboratory's own sample setting, not a rule.",
        render: () => (
          <DataRows
            label="Shifts and benches"
            head={["Shift or bench", "Times or instruments checked"]}
            rows={[
              ...Object.entries(SHIFTS).map(([k, v]) => [
                v.word,
                shiftTime(k as keyof typeof SHIFTS),
              ]),
              ...Object.values(BENCHES).map((b) => [
                b.word,
                b.eq.length
                  ? `${b.eq.length} instrument${b.eq.length === 1 ? "" : "s"} with a users list`
                  : "None listed",
              ]),
            ]}
          />
        ),
      },
      gapwords: {
        kind: "table",
        caption: "The words a coverage problem carries.",
        render: () => (
          <DataRows
            label="Coverage problem words"
            head={["Problem"]}
            rows={Object.values(GAP_WORD).map((w) => [w])}
          />
        ),
      },
      rota: {
        kind: "page",
        caption:
          "**Schedule · Rota** as the lead: benches by shift, days across, people as chips, problems with Fill, and Who carries the load. Open a day or print the rota live. People are invented.",
        render: () => (
          <PageFig
            page="schedule"
            view="rota"
            role="lead"
            live={[
              {
                label: "Change Sarah Nabirye's Friday",
                ask: { kind: "sc_shift", who: "Sarah Nabirye", day: 4 },
              },
              { label: "Print this week's rota", ask: { kind: "sc_print", week: 0 } },
            ]}
          />
        ),
      },
      swaps: {
        kind: "page",
        caption:
          "**Schedule · Swaps, leave and changes**. Ask for a swap, add leave, or decide a waiting swap live.",
        render: () => (
          <PageFig
            page="schedule"
            view="swaps"
            role="lead"
            live={[
              { label: "Ask for a swap", ask: { kind: "sc_swap" } },
              { label: "Add leave or training", ask: { kind: "sc_away" } },
              { label: "Decide swap sw3", ask: { kind: "sc_decide", id: "sw3" } },
            ]}
          />
        ),
      },
    },
  },
];
