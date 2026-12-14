/**
 * The Tether Labs Manual, appendices: glossary, the status and tag words, audit actions, sources, the numbers on
 * the desk, keyboard shortcuts and the owner decisions still open. Word lists are read from the desk's own code.
 */
import type { Chapter } from "./lab-manual-parts";

import { LOT_WORD, QC_WORD, REJECT_WORD, SO_WORD, STAGE_WORD, useLab } from "./lab-data";
import { DataRows, LabFigure } from "./lab-manual-parts";
import { NC_STEP_WORD } from "./lab-quality-parts";
import { MR_OUTCOME_WORD } from "./lab-quality-qm";
import { GAP_WORD, JOB_WORD, SWAP_WORD } from "./lab-schedule-data";
import { ITEM_CHECK_WORD, SEAL_WORD } from "./lab-sendouts-data";
import { HOLD_WORD } from "./lab-storage-data";

const PART = "Appendices";

const join = (r: Record<string, string>) => Object.values(r).join(" · ");

function Words() {
  return (
    <DataRows
      label="Words the desk uses"
      head={["Where", "Words", "Shown as"]}
      rows={[
        ["A specimen's stage", join(STAGE_WORD), "Neutral tag (workflow)"],
        ["Why a specimen was rejected", join(REJECT_WORD), "Words on the specimen"],
        ["A QC plan today", join(QC_WORD), "Status tag where it is a state of the test"],
        ["A stock lot", join(LOT_WORD), "Neutral tag; quarantined also a status"],
        ["A send-out", join(SO_WORD), "Neutral tag"],
        ["A specimen at a hand-over", join(ITEM_CHECK_WORD), "Status tag"],
        ["A seal", join(SEAL_WORD), "Status tag"],
        ["A nonconformity's step", join(NC_STEP_WORD), "Step tracker"],
        ["A management review input", join(MR_OUTCOME_WORD), "Neutral tag"],
        ["A coverage problem", join(GAP_WORD), "Tag with a word"],
        ["A scheduled job", join(JOB_WORD), "Neutral tag"],
        ["A swap", join(SWAP_WORD), "Neutral tag"],
        ["A stored sample's hold", join(HOLD_WORD), "Neutral tag"],
      ]}
    />
  );
}

function AuditActions() {
  const { s } = useLab();
  const seen = new Map<string, Set<string>>();
  for (const a of s.audit) {
    if (!seen.has(a.cat)) seen.set(a.cat, new Set());
    seen.get(a.cat)!.add(a.action);
  }
  return (
    <DataRows
      label="Audit actions"
      head={["Category", "Actions in the demo's trail"]}
      rows={[...seen.entries()].map(([c, xs]) => [c, [...xs].sort().join(" · ")])}
    />
  );
}

export const APP: Chapter[] = [
  {
    id: "glossary",
    n: "A",
    title: "Glossary",
    part: PART,
    body: `
| Term | Meaning |
| AMC | Average monthly consumption of a stock item, adjusted for days out of stock (Chapter 28) |
| Analyser | An instrument that measures specimens and gives results |
| AST | Antimicrobial susceptibility testing: which antibiotics an organism is sensitive to (Chapter 14) |
| Bias | How far, on average, the laboratory's results sit from the true value (Chapter 24) |
| Chain of custody | The signed record of every hand-over of a specimen (Chapter 30) |
| Control | Material of known value run like a patient sample to check the run (Chapter 17) |
| Critical result | A result that may mean the patient is in danger, phoned at once (Chapter 12) |
| CSO | Clinical safety officer: signs every clinical rule |
| CV | Coefficient of variation: SD ÷ mean × 100 (Chapter 17) |
| Delta check | A comparison of a result with the patient's previous result (Chapter 9) |
| Downtime | A time when the system cannot be used and the laboratory works on paper (Chapter 31) |
| EQA | External quality assessment, or proficiency testing (Chapter 23) |
| FEFO | First expiry, first out (Chapter 28) |
| HMIS | Uganda's health management information system: the 105 monthly and 033b weekly returns (Chapter 32) |
| IQC | Internal quality control (Chapter 17) |
| Levey-Jennings chart | A chart of control values against their mean and SD lines (Chapter 18) |
| Look-back | Checking results released since the last good run, after a failure (Chapter 20) |
| Manifest | The printed list of every specimen in a send-out box (Chapter 30) |
| MTBF, MTTR | Mean time between failures, mean time to repair (Chapter 27) |
| MU | Measurement uncertainty (Chapter 24) |
| NC | Nonconformity (Chapter 25) |
| PM | Preventive maintenance (Chapter 27) |
| Profile | Several tests ordered as one (Chapter 34) |
| SD | Standard deviation: the spread of values around their mean (Chapter 17) |
| Sigma | (TEa − |bias|) ÷ CV: how many CVs fit in the error budget (Chapter 24) |
| SLIPTA | WHO AFRO's Stepwise Laboratory Quality Improvement Process Towards Accreditation (Chapter 26) |
| SOP | Standard operating procedure (Chapter 26) |
| TAT | Turnaround time, from receipt to release (Chapter 33) |
| TEa | Allowable total error: how much error a result can carry and still be fit (Chapter 24) |
| Manifest number | The MF- number on a sealed send-out box (Chapter 30) |
| Nonconformity phase | Before, during or after testing: where in the process it happened (Chapter 25) |
| Placement | An instrument placed by a supplier, often paid for through the reagents (Chapter 27) |
| Quarantine | A new lot kept apart and unusable until accepted (Chapter 28) |
| Retention period | How long a kept sample is kept before disposal (Chapter 29) |
| Stated time | The laboratory's own promised turnaround for a test (Chapter 34) |
| Witness | The second person who checks a disposal batch against its list (Chapter 29) |
| Westgard rules | The rules that judge a QC run (Chapter 19) |
| z-score | How many SDs a value is from its target (Chapters 17 and 23) |
`,
  },
  {
    id: "words",
    n: "B",
    title: "Status and tag words",
    part: PART,
    body: `
Every state on the desk is a **word**. Colour only ever adds to the word, and red, amber and green are kept for the state of a patient, a specimen, stock, a temperature or an instrument (Chapter 3). Workflow states use the neutral tag. The table below is read from the desk's own code, so it is the list the desk uses.

::fig words
`,
    figs: {
      words: {
        kind: "table",
        caption: "The words the desk uses, by where they appear.",
        render: () => <Words />,
      },
    },
  },
  {
    id: "audit-actions",
    n: "C",
    title: "Audit trail actions",
    part: PART,
    body: `
The actions found in the demo's audit trail, by category, read from the seed the figures use. Acts you do in a figure's live dialogs add their own lines to that figure's trail.

::fig actions
`,
    figs: {
      actions: {
        kind: "table",
        caption: "Audit actions in the demo's trail, by category.",
        render: () => (
          <LabFigure hue="slate">
            <AuditActions />
          </LabFigure>
        ),
      },
    },
  },
  {
    id: "sources",
    n: "D",
    title: "Sources",
    part: PART,
    body: `
The rules in this manual come from these documents. Where the desk uses a number from one, it names it on the page. Where no source was found, the value is **not set**.

| Area | Source |
| Quality management | ISO 15189:2022, Medical laboratories: requirements for quality and competence (final draft text) |
| Accreditation steps | WHO AFRO, SLIPTA checklist v2:2015 (and v3:2023 for equipment) |
| Laboratory practice | WHO, Laboratory quality management system handbook (2011) |
| QC rules | Westgard, multirule QC and the FAQ on control lots; CLSI C24 (4th edition, scope only) |
| EQA scores | ISO 13528, as explained by Eurachem's leaflet on PT results |
| Allowable error | US CLIA acceptance limits, 42 CFR 493.931 as amended 87 FR 41238 (in force 2024) |
| Quality indicators | IFCC, quality indicators of the total testing process |
| Equipment | WHO, Maintenance manual for laboratory equipment (2nd edition, 2008); Uganda MoH, National Medical Equipment Guidelines (November 2024) |
| Stock | Uganda MoH, Essential Medicines and Health Supplies Manual (2023); facility SOP manual (2019); Logistics Handbook (2011) |
| Retention | RCPath and IBMS, The retention and storage of pathological records and specimens, 6th edition (G031, October 2025) |
| Send-out stability | WHO, HIV viral load technical update (2014); WHO PQ public report for the cobas HIV-1 DBS test (2023); Xpert MTB/RIF Ultra instructions for use |
| HMIS | MoH HMIS Health Unit Procedure Manual (2010); HMIS 105 print version September 2019; Uganda IDSR technical guidelines, 3rd edition (2021) |
| Microbiology | CLSI M100 (36th edition) breakpoint tables, with EUCAST where cited, as named on each panel (Chapter 14); WHONET |
| Transfusion | WHO, The clinical use of blood (2001); BSH guidelines (2012); SHOT, Why two samples? (2018), as cited in Chapter 16 |

> sample: Every value the desk takes from these sources is a sample, not CSO-signed, until the clinical safety officer signs it for this laboratory.
`,
  },
  {
    id: "numbers",
    n: "E",
    title: "The numbers on the desk",
    part: PART,
    body: `
| Prefix | What it numbers | Chapter |
| LB- | A specimen (laboratory number) | 4 |
| MB- | A culture | 13 |
| RQ- | A ward's lab request | 5, 6 |
| CA- | A critical-result alert | 12 |
| TR- | A transfusion request | 16 |
| HV- | A haemovigilance report | 16 |
| NC- | A nonconformity | 25 |
| EQ- | An EQA round | 23 |
| RF- | A referral (send-out) | 30 |
| MF- | A send-out manifest | 30 |
| UM- | A result back that waits for a match | 30 |
| OR- | A stock order | 28 |
| DT- | A downtime | 31 |
| DF- | A numbered paper form | 31 |
| DL- | A downtime lab number on the paper reception log | 31 |
| LAB-SOP-, LAB-QM- | A controlled document | 26 |

Chapter 4 explains how the numbers are formed and where each is printed.
`,
  },
  {
    id: "keys",
    n: "F",
    title: "Keyboard shortcuts",
    part: PART,
    body: `
| Keys | Where | What it does |
| Ctrl K (Cmd K on a Mac) | Anywhere on the desk | Opens Go to: any page or view by name |
| Enter | The request form's test search | Adds the top match |
| Ctrl Enter (Cmd Enter) | The request form | Sends the request when nothing is still needed |
| Escape | Any dialog | Closes it without saving |
| Tab, Shift Tab | Everywhere | Moves between fields and buttons |

> tip: A barcode scanner types the number it reads and presses Enter. Anywhere a field asks for a lab number, scanning the tube label fills it.
`,
  },
  {
    id: "decisions",
    n: "G",
    title: "Owner decisions still open",
    part: PART,
    body: `
Each of these is marked **Owner decision pending** where it appears. Until it is decided, the desk does what the chapter says and no more.

| Chapter | Decision |
| 2 | Who signs the laboratory lead's own set-up changes |
| 2 | What the Bench and Send-outs badges count |
| 5 | The 72-hour antibiotic window; whether HIV with consent "Not given" is blocked at the form |
| 5 | Whether "Already asked today" is the right duplicate window; the list held from SMS |
| 5 | The tube-sharing rule |
| 6 | Whether the bench uses the reception criteria; whether Ugandan criteria replace the South African and WHO ones |
| 9 | Delta limits per test (none set, so delta checks are off) |
| 10 | The list of tests never sent by SMS, WhatsApp, email or the app |
| 12 | The signed response time before a critical call escalates |
| 13 | Urine colony count and sputum quality thresholds |
| 14 | Gentamicin MIC "I", P. aeruginosa amikacin outside urine, intrinsic resistance |
| 15 | An amendment flow for cultures; the WHONET column names |
| 22 | Whether a kit lot not yet run today blocks release; which kits fill the HIV algorithm |
| 24 | The laboratory's quality goals (TEa) beyond the CLIA list; sigma-based QC rules |
| 32 | eHMIS data element IDs and the row mapping |
| All | Every value marked **Sample, not CSO-signed** |
`,
  },
];
