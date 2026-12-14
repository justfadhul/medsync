/**
 * The Tether Labs Manual, part three continued: microbiology in three chapters. Cultures day by day; susceptibility
 * testing, breakpoints and the cascade; reports, criticals, the antibiogram and WHONET.
 */
import type { Chapter } from "./lab-manual-parts";

import { PTS, useLab } from "./lab-data";
import { PageFig } from "./lab-manual-figs";
import { Arrow, LabFigure, Node, Svg, Label as SvgLabel } from "./lab-manual-parts";
import {
  BP_SOURCE,
  BP_STANDARD,
  BP_TABLES,
  DISK_METHOD,
  GROWTH_WORD,
  MIN_ISOLATES,
  NEXT_WORD,
  nextOf,
  QUANT_WORD,
  SIR_WORD,
  SPEC_WORD,
} from "./lab-micro-data";
import { CultureTags, NextTag } from "./lab-micro-parts";
import { AstLegend, AstPanel, MicroCriticals } from "./lab-micro-sens";

const PART = "Part III · Results";

function CultureDays() {
  const cols: [string, string[]][] = [
    [
      "Day 0",
      [
        "Receive, check, number",
        "Gram stain the specimen",
        "Plate on the media",
        "Blood: bottles in",
      ],
    ],
    [
      "Day 1",
      [
        "Read the plates",
        "Growth, no growth, mixed",
        "Blood: a bottle flags?",
        "Gram the broth at once",
      ],
    ],
    ["Day 2", ["Identify the organism", "Set up AST", "Preliminary report", "Phone a critical"]],
    [
      "Day 3+",
      ["Read the AST", "Cascade decides release", "Final report", "Blood: no growth at 5 days"],
    ],
  ];
  return (
    <Svg
      w={760}
      h={210}
      label="A culture day by day. Day 0: receive, Gram stain, plate, load blood bottles. Day 1: read plates; a flagged blood bottle is Gram stained at once. Day 2: identify, set up susceptibility, preliminary report, phone criticals. Day 3 and on: read susceptibility, cascade, final report; a blood culture with no growth is final at 5 days."
    >
      {(m) => (
        <>
          {cols.map(([t, lines], i) => (
            <g key={t}>
              <Node x={10 + i * 190} y={20} w={170} h={36} title={t} strong />
              {lines.map((l, k) => (
                <SvgLabel key={l} x={95 + i * 190} y={84 + k * 22} quiet={k > 1}>
                  {l}
                </SvgLabel>
              ))}
              {i < 3 ? <Arrow d={`M${180 + i * 190} 38 L${198 + i * 190} 38`} marker={m} /> : null}
            </g>
          ))}
          <SvgLabel x={380} y={196} quiet>
            Times are typical (ICMR bacteriology SOP, 2015; an Irish national guideline), not signed
            targets.
          </SvgLabel>
        </>
      )}
    </Svg>
  );
}

function Ruler() {
  /* Ceftriaxone against Enterobacterales, as the desk's table gives it (CLSI M100 Ed36, Table 2A-1). */
  const zx = (mm: number) => 40 + (mm - 10) * 20;
  const mics = ["0.25", "0.5", "1", "2", "4", "8", "16"];
  const mx = (i: number) => 40 + i * 100;
  return (
    <Svg
      w={720}
      h={250}
      label="Breakpoint rulers for ceftriaxone against Enterobacterales, CLSI M100 36th edition Table 2A-1, a sample not CSO-signed. Zone: 23 mm or more is susceptible, 19 mm or less resistant, 20 to 22 intermediate. MIC: 1 mg/L or less susceptible, 4 or more resistant, 2 intermediate. A bigger zone is better; a smaller MIC is better."
    >
      {(m) => (
        <>
          <SvgLabel x={40} y={24} anchor="start" bold>
            Zone diameter, mm (bigger is more susceptible)
          </SvgLabel>
          <line x1={zx(10)} x2={zx(42)} y1={60} y2={60} stroke="currentColor" />
          {[10, 14, 19, 20, 22, 23, 26, 30, 34, 38, 42].map((v) => (
            <g key={v}>
              <line x1={zx(v)} x2={zx(v)} y1={55} y2={65} stroke="currentColor" />
              <SvgLabel x={zx(v)} y={80} quiet>
                {v}
              </SvgLabel>
            </g>
          ))}
          <SvgLabel x={(zx(10) + zx(19)) / 2} y={46} bold>
            R ≤ 19
          </SvgLabel>
          <SvgLabel x={zx(21)} y={46} bold>
            I
          </SvgLabel>
          <SvgLabel x={(zx(23) + zx(42)) / 2} y={46} bold>
            S ≥ 23
          </SvgLabel>
          <Arrow d={`M${zx(19.5)} 92 L${zx(19.5)} 70`} marker={m} dash />
          <Arrow d={`M${zx(22.5)} 92 L${zx(22.5)} 70`} marker={m} dash />
          <SvgLabel x={40} y={140} anchor="start" bold>
            MIC, mg/L (smaller is more susceptible)
          </SvgLabel>
          <line x1={mx(0)} x2={mx(6)} y1={176} y2={176} stroke="currentColor" />
          {mics.map((v, i) => (
            <g key={v}>
              <line x1={mx(i)} x2={mx(i)} y1={171} y2={181} stroke="currentColor" />
              <SvgLabel x={mx(i)} y={196} quiet>
                {v}
              </SvgLabel>
            </g>
          ))}
          <SvgLabel x={(mx(0) + mx(2)) / 2} y={162} bold>
            S ≤ 1
          </SvgLabel>
          <SvgLabel x={mx(3)} y={162} bold>
            I
          </SvgLabel>
          <SvgLabel x={(mx(4) + mx(6)) / 2} y={162} bold>
            R ≥ 4
          </SvgLabel>
          <SvgLabel x={360} y={232} quiet>
            Each step on the MIC scale doubles. The rulers run in opposite directions.
          </SvgLabel>
        </>
      )}
    </Svg>
  );
}

function Cascade() {
  return (
    <Svg
      w={740}
      h={220}
      label="The sample cascade rule for an Enterobacterales isolate. First-line agents are reported. Carbapenems, piperacillin-tazobactam, cefepime and amikacin are reported only when the isolate is resistant to ceftriaxone. Nitrofurantoin is reported only on urine. The technologist can change what is released per antibiotic, and the change is audited."
    >
      {(m) => (
        <>
          <Node x={10} y={85} w={140} h={50} title="AST read" sub="Every agent tested" strong />
          <Node x={210} y={10} w={200} h={50} title="First line" sub="Reported" />
          <Node
            x={210}
            y={85}
            w={200}
            h={50}
            title="Resistant to ceftriaxone?"
            sub="Enterobacterales"
          />
          <Node
            x={470}
            y={60}
            w={250}
            h={50}
            title="Reserve agents reported"
            sub="Carbapenems, pip-tazo, cefepime, amikacin"
          />
          <Node
            x={470}
            y={125}
            w={250}
            h={44}
            title="Reserve agents withheld"
            sub="Read and kept; not on the report"
          />
          <Node x={210} y={160} w={200} h={50} title="Urine?" sub="Nitrofurantoin only on urine" />
          <Arrow d="M150 100 L208 40" marker={m} />
          <Arrow d="M150 110 L208 110" marker={m} />
          <Arrow d="M150 120 L208 182" marker={m} />
          <Arrow d="M410 100 L468 86" marker={m} label="yes" lx={440} ly={84} />
          <Arrow d="M410 118 L468 145" marker={m} label="no" lx={440} ly={146} />
        </>
      )}
    </Svg>
  );
}

function CultureRows() {
  const { s } = useLab();
  return (
    <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
      {s.micro.cultures.slice(0, 8).map((c) => (
        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="text-ui text-tk-ink min-w-0">
            {c.id} · {SPEC_WORD[c.type]} · {PTS[c.pt]!.name}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <CultureTags c={c} />
            <NextTag n={nextOf(c)} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function PanelOf({ id }: { id: string }) {
  const { s } = useLab();
  const c = s.micro.cultures.find((x) => x.id === id);
  const i = c?.isolates[0];
  if (!c || !i) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-cap text-tk-ink-3">
        {c.id} · {SPEC_WORD[c.type]} · isolate 1 (invented readings)
      </span>
      <AstPanel c={c} i={i} />
    </div>
  );
}

function ReportPanelOf({ id }: { id: string }) {
  const { s } = useLab();
  const c = s.micro.cultures.find((x) => x.id === id);
  const i = c?.isolates[0];
  if (!c || !i) return null;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-cap text-tk-ink-3">
        {c.id} · what the report shows after the cascade
      </span>
      <AstPanel c={c} i={i} report />
    </div>
  );
}

const words = (w: Record<string, string>) => Object.values(w).join(" · ");

export const CH13: Chapter[] = [
  {
    id: "micro-cultures",
    n: "13",
    title: "Microbiology I: cultures, day by day",
    part: PART,
    body: `
Microbiology is slower than the rest of the laboratory and its answers come in stages. A full blood count is done in minutes; a blood culture may take five days to be called negative. In between, the laboratory learns something every day, and some of what it learns cannot wait for the end: organisms in a cerebrospinal fluid, a positive blood culture, a *Salmonella* Typhi. So the Microbiology page is built around a worklist that says, for every culture, what is next today.

> sample: Cultures, zone diameters, MICs and the past year's isolates are invented. Organisms and antibiotics are real. Plating media and times are as the ICMR bacteriology SOP (2015) gives them for an antimicrobial resistance surveillance laboratory: a sample, not a signed Ugandan SOP.

::fig days

## The worklist {#worklist}

The worklist shows every culture still in progress, sorted by what matters most: critical calls first, then positive blood cultures, then what is ready for a report. Each line shows the patient, the culture number (MB-), the specimen, the day it is on, the ward, and the next step as a tag.

::fig worklist

The next steps, in the desk's words: ${Object.values(NEXT_WORD)
      .map((w) => `**${w}**`)
      .join(", ")}.

::fig tags

## Day 0: receipt, Gram stain and plating {#day0}

A culture specimen is received like any other (Chapter 7), then:

1. **Gram stain.** A Gram stain of the specimen itself, read and recorded in words. For a urine, pus cells and organisms are quantified as ${words(QUANT_WORD).toLowerCase()}. For a CSF, the ICMR SOP says: "Interpret CSF microscopy immediately. Any bacteria seen are considered significant." For a sputum, the stain is first a quality screen.
2. **Plating.** The specimen goes onto the media for its type.
3. **Blood cultures** go into the incubator as soon as possible and are never refrigerated.

| Specimen | Primary media (ICMR SOP) | Incubation |
| --- | --- | --- |
| Blood (positive bottle) | Blood agar and MacConkey; chocolate agar for fastidious organisms | 35–37 °C |
| Urine | Blood agar and MacConkey with a 0.01 mL calibrated loop | Aerobic, 37 °C, overnight |
| CSF | Chocolate agar, blood agar, MacConkey and Robertson's cooked meat broth | 37 °C for 48 h, read daily |
| Pus or wound | Robertson's cooked meat broth, blood agar and MacConkey | 37 °C; at least 24 h, 2–3 days for invasive specimens |
| Sputum | Chocolate agar, blood agar (with a *Staphylococcus* streak) and MacConkey | Candle jar, 37 °C |
| Stool | Blood agar, MacConkey, XLD or DCA, and selenite F enrichment | 35 ± 1 °C overnight |

> rule: When a Gram stain of a blood culture or a CSF shows organisms, the desk raises a critical to phone at once. See Chapter 15.

## Day 1 onwards: reading plates {#plates}

Each day the plates are read and the reading recorded: ${words(GROWTH_WORD).toLowerCase()}, with the media and the colony appearance in words. A urine records the colony count in words.

> owner: The desk records a urine colony count and a sputum quality screen in words; it does not decide whether the count is significant or the sputum acceptable. Those thresholds are the laboratory's own, to be signed. The ICMR SOP gives guides, not Ugandan policy.

## Blood cultures {#blood}

A blood culture is two or more bottles in an automated incubator, read continuously for 5 days. When a bottle **flags** positive, the broth is Gram stained at once and subcultured without delay. The desk records the **time to positivity**, the time from loading to the flag, which the report carries. A blood culture with no growth after 5 days of incubation gets a final report: "No growth after 5 days of incubation."

> why: Time to positivity matters to the clinician: a bottle drawn through a line that flags well before one drawn from a vein suggests the line is the source. That is why the request form asks "Drawn from: a peripheral vein or a line" (Chapter 5).

## Identification {#identify}

From a pure growth, the organism is identified by Gram and colony, rapid tests (catalase, coagulase, oxidase, bile solubility or optochin) and biochemical tests or a kit. **Identify** records the organism from the desk's list of real organisms. Identification is expected 24 to 48 hours from a pure growth.

::fig card
`,
    figs: {
      days: {
        kind: "diagram",
        caption:
          "A culture, day by day. What is learnt each day, and what cannot wait for the end.",
        render: () => <CultureDays />,
      },
      worklist: {
        kind: "page",
        caption:
          "**Microbiology · Worklist**: thirteen cultures in progress. The CSF (MB-5108) is first: organisms seen, the critical not yet acknowledged.",
        render: () => <PageFig page="micro" view="work" />,
      },
      tags: {
        kind: "part",
        caption:
          "Culture tags and the next-step tag, drawn by the desk's own parts for the first eight cultures.",
        render: () => (
          <LabFigure>
            <CultureRows />
          </LabFigure>
        ),
      },
      card: {
        kind: "page",
        caption:
          "Open a culture's card live (MB-5101, a blood culture from the Emergency unit, day 1), or record its Gram stain, a bottle flag, a plate reading or an identification live.",
        render: () => (
          <PageFig
            page="micro"
            view="work"
            live={[
              { label: "Open culture MB-5101", view: "MB-5101" },
              { label: "Gram stain MB-5101", ask: { kind: "micro", act: "gram", id: "MB-5101" } },
              {
                label: "A bottle flags (MB-5101)",
                ask: { kind: "micro", act: "flag", id: "MB-5101" },
              },
              {
                label: "Read plates (MB-5103)",
                ask: { kind: "micro", act: "plate", id: "MB-5103" },
              },
              { label: "Identify (MB-5099)", ask: { kind: "micro", act: "id", id: "MB-5099" } },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "micro-ast",
    n: "14",
    title: "Microbiology II: susceptibility, breakpoints and the cascade",
    part: PART,
    body: `
Antimicrobial susceptibility testing (AST) asks: will this antibiotic work against this organism? The laboratory cannot answer that directly. It measures how the organism grows in the presence of the drug, and reads the measurement against a **breakpoint**: a published line that separates organisms likely to respond from those that are not.

## Two ways to measure {#methods}

| Method | What is measured | Unit | Reads as |
| --- | --- | --- | --- |
| Disk diffusion | The diameter of the clear zone around a paper disk of the antibiotic on a lawn of the organism. | mm | A bigger zone means more susceptible. |
| MIC (minimum inhibitory concentration) | The lowest concentration of the antibiotic that stops visible growth, in doubling steps. | mg/L | A smaller MIC means more susceptible. |

The disk method, as the desk states it: ${DISK_METHOD}.

> safety: A zone or MIC is only as good as the method. The inoculum, the agar depth, the incubation time and the disk's potency all change the zone. Control strains with known zones check the method (out of scope for this page; Chapter 17 covers QC in general).

## The categories {#categories}

| Letter | Word | Meaning |
| --- | --- | --- |
${Object.entries(SIR_WORD)
  .map(
    ([k, v]) =>
      `| ${k} | ${v} | ${k === "S" ? "Likely to respond at the usual dose." : k === "R" ? "Not likely to respond." : k === "I" ? "Between: may respond where the drug concentrates (for example the urine), or at a higher dose." : "Likely to respond only with a higher dose or more frequent dosing than usual. The dose is the prescriber's; the laboratory reports the category."} |`,
  )
  .join("\n")}

## Breakpoints {#breakpoints}

> sample: Every breakpoint the desk computes from is ${BP_STANDARD}, read from the ${BP_SOURCE}, with table numbers and disk contents from the ${BP_TABLES}. A published sample, not CSO-signed.

> why: The owner chose CLSI, not EUCAST, because Ugandan laboratories mostly use CLSI: the national surveillance network performs susceptibility testing "following the CLSI guidelines" (Mugerwa et al., 2021). No EUCAST value was carried over.

For an MIC, S is at or below the S breakpoint and R at or above the R breakpoint. For a zone, S is at or above the S breakpoint and R at or below the R breakpoint. The values between are I, or SDD where CLSI marks them so.

::fig ruler

### When there is no breakpoint {#none}

The desk computes a category only from its copied table. Where the table has no row, or the source gives no breakpoint for the method, it says **No breakpoint set** and asks the technologist to choose by hand, with a reason. A hand-chosen category is marked as such on the report.

Rows left unset on purpose, because the sources disagree or say nothing:

- *Pseudomonas aeruginosa* and gentamicin: CLSI removed it. No breakpoint.
- *P. aeruginosa* and amikacin outside urine: one source restricts the breakpoint to uncomplicated urinary infection. The desk applies it to urine only.
- Enterobacterales gentamicin MIC of 4 mg/L: the toolkit gives no I; older CLSI update slides give I = 4. A value between S and R has no category and is chosen by hand.
- Intrinsic resistance (CLSI M100 Appendix B): no open source reproducing it could be read, so none is loaded.

> owner: The gentamicin MIC "I", *P. aeruginosa* amikacin outside urine, and loading intrinsic resistance are all open. See Appendix G.

::fig legend

::fig panel

## Selective and cascade reporting {#cascade}

Not every antibiotic tested is reported. **Selective reporting** withholds results for reasons unrelated to the result: the organism, the site, the patient. **Cascade reporting** releases broader, reserve agents only when the organism is resistant to the narrower ones. The aim is to steer prescribers towards the narrowest drug that will work, and keep the reserve drugs working.

> sample: The desk's cascade is a sample rule, not signed. The rules belong to the laboratory and the hospital's medicines and therapeutics committee.

::fig cascade

The sample rule:

- first-line agents are reported;
- for an Enterobacterales isolate, carbapenems, piperacillin-tazobactam, cefepime and amikacin are reported only when it is resistant to ceftriaxone;
- nitrofurantoin is reported only on urine;
- *Salmonella* from stool reports ampicillin, a fluoroquinolone and trimethoprim-sulfamethoxazole only.

The technologist can change what is released per antibiotic. Every change is written to the audit trail.

::fig reportpanel

::fig sens
`,
    figs: {
      ruler: {
        kind: "diagram",
        caption:
          "Two breakpoint rulers for ceftriaxone against Enterobacterales (CLSI M100 Ed36, Table 2A-1; sample, not CSO-signed). The zone ruler and the MIC ruler run in opposite directions.",
        render: () => <Ruler />,
      },
      legend: {
        kind: "part",
        caption: "The legend the AST tables carry, drawn by the desk.",
        render: () => (
          <LabFigure hue="sky">
            <AstLegend />
          </LabFigure>
        ),
      },
      panel: {
        kind: "part",
        caption:
          "Every antibiotic read for an *Escherichia coli* from a blood culture (MB-5098), with the raw reading, the category and the breakpoint it was read against. Readings invented.",
        render: () => (
          <LabFigure>
            <PanelOf id="MB-5098" />
          </LabFigure>
        ),
      },
      cascade: {
        kind: "diagram",
        caption:
          "The sample cascade for an Enterobacterales isolate. Withheld results are kept, not discarded.",
        render: () => <Cascade />,
      },
      reportpanel: {
        kind: "part",
        caption:
          "The same isolate as the report shows it: only what the cascade releases. Compare it with Figure 14.3.",
        render: () => (
          <LabFigure>
            <ReportPanelOf id="MB-5098" />
          </LabFigure>
        ),
      },
      sens: {
        kind: "page",
        caption:
          "**Microbiology · Sensitivities**: every isolate with AST read. Open the AST dialog for MB-5098 live and change a reading to watch the category follow.",
        render: () => (
          <PageFig
            page="micro"
            view="ast"
            live={[
              {
                label: "AST for MB-5098, isolate 1",
                ask: { kind: "micro", act: "ast", id: "MB-5098", iso: "1" },
              },
            ]}
          />
        ),
      },
    },
  },
  {
    id: "micro-report",
    n: "15",
    title: "Microbiology III: reports, criticals, the antibiogram and WHONET",
    part: PART,
    body: `
## Preliminary and final {#prelim}

A culture is reported more than once. A **preliminary report** says what is known so far: "Gram-negative rods seen; identification and sensitivities to follow", or "No growth so far at 48 hours". A **final report** says the culture is finished. ISO 15189:2022 (7.4.1.4 b) is plain: "When results are transmitted as a preliminary report, the final report shall always be forwarded to the user."

The report reads like the ordinary laboratory report (Chapter 10): the laboratory, the culture number and status (Preliminary or Final), the patient, the specimen with collected, received and reported times, the Gram stain in words, each organism with its growth words and count (urine) or the bottle and time to positivity (blood), the susceptibility table of only the antibiotics the cascade reports, a "Selective report" comment saying how many were left off, any hand-chosen categories with their reason, the critical call record, who authorised it and when, and the breakpoint standard, labelled sample.

> owner: There is no amendment flow for cultures yet, so a culture report has no **Amended** status. See Appendix G.

::fig report

## Microbiology criticals {#criticals}

The Royal College of Pathologists' guidance (G158 v2, Appendix D) asks for immediate communication, usually by telephone, of life-threatening sepsis: "e.g. positive blood cultures with likely significant pathogens, cerebrospinal fluids (CSFs)". It adds: "A positive blood culture or CSF requires a prescribing clinician to be informed of the result."

On the desk, recording organisms seen in a positive blood culture or a CSF raises a critical to phone. The call is logged exactly as on the Criticals page (Chapter 12): who, their role, reached or not, read back or not. Only a prescriber acknowledges it; a nurse or ward phone is logged and the critical stays open. Open microbiology criticals also appear on the Criticals page with the culture number.

::fig crits

## The antibiogram {#antibiogram}

The antibiogram is the laboratory's summary of resistance over a period: for each organism, what percentage of isolates were susceptible to each antibiotic. It guides the hospital's empirical treatment choices before a culture comes back, and it is how a hospital sees resistance rising.

The desk follows CLSI M39 (5th edition, 2022), as Simner and colleagues summarise it:

- **first isolate only**: the first isolate of a species per patient in the period, whatever its source or profile, so one patient with ten cultures does not count ten times;
- **at least ${MIN_ISOLATES} isolates**: an organism with fewer is shown with its count and **Too few isolates (under ${MIN_ISOLATES})** in place of percentages;
- **%S only**: the percentage susceptible, with I and SDD counted separately, never added to S.

> sample: The antibiogram's isolates are invented, and the page says so.

::fig abg

## WHONET {#whonet}

WHONET is WHO's free software for microbiology surveillance. Uganda's national antimicrobial resistance surveillance runs on it: sentinel sites, which are regional referral hospitals among others, enter patient-level isolate data into WHONET, and the national coordination centre anonymises it and shares it with WHO's GLASS (Mugerwa et al., 2021). The desk's **WHONET export** writes the isolates as a CSV file with WHONET's column headers, one column per antibiotic and method. Names are left out of the file.

> owner: The antibiotic column names follow WHONET's pattern as the desk reads it (for example a CLSI disk column with its content). The reading is ours and unverified: check it in WHONET's BacLink before importing.

::fig whonet
`,
    figs: {
      report: {
        kind: "page",
        caption:
          "A final culture report (MB-5092, *Pseudomonas aeruginosa* from pus) and a preliminary one (MB-5102, a blood culture with no growth so far), opened live from the Microbiology page.",
        render: () => (
          <PageFig
            page="micro"
            view="work"
            live={[
              { label: "Open culture MB-5092", view: "MB-5092" },
              {
                label: "Report MB-5092 (final)",
                ask: { kind: "micro", act: "report", id: "MB-5092" },
              },
              {
                label: "Preliminary report MB-5102",
                ask: { kind: "micro", act: "prelim", id: "MB-5102" },
              },
              {
                label: "Final report MB-5098",
                ask: { kind: "micro", act: "final", id: "MB-5098" },
              },
            ]}
          />
        ),
      },
      crits: {
        kind: "part",
        caption:
          "Open microbiology criticals, as the desk lists them: the CSF with Gram-positive diplococci (MB-5108). Log the call live.",
        render: () => (
          <LabFigure
            live={[
              {
                label: "Phone the critical for MB-5108",
                ask: { kind: "micro", act: "call", id: "MB-5108" },
              },
            ]}
          >
            <MicroCriticals state="open" />
          </LabFigure>
        ),
      },
      abg: {
        kind: "page",
        caption:
          "**Microbiology · Antibiogram**: 2026 to date, first isolates only. Filter by specimen. Organisms with fewer than 30 isolates show their count and no percentages.",
        render: () => <PageFig page="micro" view="abg" />,
      },
      whonet: {
        kind: "page",
        caption:
          "**Microbiology · WHONET export**: the isolates as WHONET columns, ready to download as CSV. No names.",
        render: () => <PageFig page="micro" view="whonet" />,
      },
    },
  },
];
