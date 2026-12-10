# Clinical UI: evidence and standards for Tether parts

What a medically oriented part must do, with where each rule comes from. Built on the repo's own rules; where they
already say it, they are cited and not repeated in full. Researched 10 Dec 2026. Anything marked
**(recall, unverified)** was not confirmed against a source in this pass. The house rules win every visual
disagreement (`DESIGN-medsync.md`, then `docs/tether-kit/RULEBOOK.md`); this file adds the clinical evidence behind
them and flags where the evidence and the house rules disagree (section 4). It changes no rule.

Source keys (full URLs in section 5):

| Key        | Source                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| NIST-1     | NISTIR 7804-1 (2015), safety-enhanced design guidance: reserved ID area, wrong-chart cues, lists     |
| NIST-EUP   | NISTIR 7804 (2012), EHR Usability Protocol: safety review checklist 1A to 1H                         |
| NIST-PED   | NISTIR 7865 (2012), pediatric critical user interactions, Table 1                                    |
| CUI-BAN    | NHS CUI Patient Banner (PAB-xxxx), archived mirror                                                   |
| CUI-MED    | NHS CUI Medication Line quick guide (MEDi-xxx), archived mirror                                      |
| CUI-DATE   | NHS CUI Date and Time Display quick guide                                                            |
| CUI-ADR    | NHS CUI Displaying Adverse Drug Reactions (ADR-xxxx)                                                 |
| CUI-GRAPH  | NHS CUI Displaying Graphs and Tables (GTAB-xxx)                                                      |
| CUI-TRUNC  | NHS CUI Clinical Term Truncation (consultation, 2009)                                                |
| CUI-CDS    | NHS CUI Decision Support (v1.0, "low confidence")                                                    |
| CUI-SYM    | NHS CUI Alert Symbol Design (2013 baseline candidate)                                                |
| ISMP       | ISMP List of Error-Prone Abbreviations, Symbols and Dose Designations (2003 edition text, via UW)    |
| ISMPC      | ISMP Canada "Do Not Use" list (2006, reaffirmed 2018)                                                |
| CDSH       | HL7 CDS Hooks 2.0.1, Card attributes                                                                 |
| TJC-50     | Joint Commission Sentinel Event Alert 50, medical device alarm safety (2013)                         |
| IEC-8      | IEC 60601-1-8 alarm systems (clause 6.3.2 text read; Table 2 via secondary sources)                  |
| FDA-HF     | FDA, Applying Human Factors and Usability Engineering to Medical Devices (reissued 3 Aug 2026)       |
| NHS-WARN   | NHS digital service manual, Warning callout                                                          |
| WHO-PS2    | WHO Patient Safety Solution 2, patient identification (2007), via search extracts                    |
| ALERT-SR   | Poly et al. 2020 systematic review of CPOE alert overrides (JMIR Med Inform), via search extract     |
| WCAG       | WCAG 2.2 SC 2.5.5 Target Size (Enhanced)                                                             |
| UG-EHR     | Stre@mline, locally built EHR at Kisiizi Hospital, Uganda (PMC6334711)                               |
| Repo docs  | `RULEBOOK` (rule ids C1, N2, K1…), `DESIGN` (`DESIGN-medsync.md`), `research/*.md` (tether-kit)       |

---

## 1. Clinical UI principles (one line each, checkable)

1. Every view of one patient shows a fixed identity area, top left, in the same order on every screen, never scrolled away. [NIST-1 §1.1–1.2; CUI-BAN PAB-0009–0011; RULEBOOK K1]
2. Identity is at least two person-specific identifiers; ward, bed or room is never one of them. [WHO-PS2; NIST-EUP 1A.1; research/patient-band.md; RULEBOOK K7]
3. Name is FAMILY in capitals, comma, Given in title case; the capitals make the family name unambiguous. [NIST-1 §1.3a; CUI-BAN PAB-0049–0053]
4. Data entry is possible in one patient's chart at a time; view-only and editable charts look different. [NIST-1 §2.1–2.2]
5. Moving to another patient is a deliberate act and visibly different from moving inside one chart; unsaved work survives the switch. [NIST-1 §2.4–2.5]
6. Draft and final are always distinguishable on every display that shows a note or order. [NIST-1 §3.2; NIST-EUP 1D.3]
7. The save model is visible: autosaved, saving, or waiting for a deliberate save. [NIST-1 §3.3; CATALOGUE `SyncStatus`]
8. Nothing clinical is truncated: drug names, doses, numbers and units are never cut; text wraps between words. [CUI-MED MEDi-012/025; CUI-TRUNC; NIST-EUP 1C.1; NIST-PED II-J; RULEBOOK N7]
9. Every number carries its unit, visibly, every time; one unit system throughout; no silent conversion. [NIST-EUP 1E.1–1E.2; CUI-GRAPH GTAB-027/028/030; NIST-PED IV-A/IV-D; RULEBOOK Y7, A3]
10. Every clinical value carries its time (or sits in a column that does). [RULEBOOK N2; CUI-CDS alert headers show date and time]
11. The system never changes what the clinician typed (precision, rounding, units, tablets) without showing it before saving. [NIST-EUP 1C.8, 1C.9, 1G.1; NIST-PED II-C]
12. No error-prone abbreviations or symbols anywhere medicines are shown: no U, IU, QD, QOD, µg, cc, D/C, @, <, >, drug-name abbreviations. [ISMP; ISMPC; CUI-MED symbols]
13. Doses: leading zero always (0.5), never a trailing zero (5 not 5.0), a space between number and unit, commas at 1,000 and above. [ISMP; ISMPC; CUI-MED MEDi-015–017, 041]
14. Colour never carries meaning alone; every state has a word, and a shape or icon. [CUI-SYM; NHS-WARN; RULEBOOK C2; DESIGN colour laws]
15. Health colours are scarce: red only for a genuine emergency or critical, so it keeps its meaning. [DESIGN "Red is a safety property"; TJC-50 alarm fatigue; RULEBOOK C1]
16. Decision support informs and can be overridden with a reason; it never blocks an order outright and never acts on its own. [NIST-PED III-C, III-D; CDSH overrideReasons; RULEBOOK K5]
17. Every alert says why, from what data, and from which source, and links to the record item. [CDSH `source`, `detail`; CUI-CDS; RULEBOOK K3]
18. Alerts are few and graded; most are non-interruptive; interruptive is kept for the top grade. [CDSH indicator; CUI-CDS "without modal behaviour"; ALERT-SR override rates 46–96%]
19. Defaults, auto-fill and pick lists never default a dose and never auto-complete between near-identical names. [NIST-EUP 1F.3; NIST-PED II-D; RULEBOOK K4]
20. A missing value is a stated state ("Not recorded", "Unable to assess"), never blank, zero, "?" or a dash. [CUI-BAN PAB-0019; CUI-DATE null dates; RULEBOOK N1]
21. Interfaces for staff use clinical, task words and no negative questions ("Do you not want to…"). [NIST-1 §3.5; NIST-EUP 1E.6]
22. Training, demo and sample data are always labelled as such on screen. [NIST-EUP 1B.7–1B.8; RULEBOOK K4]
23. Who changed what, and when, is viewable on demand for any clinical item. [NIST-1 §3.7; NIST-EUP 1G.2]
24. Fix use errors in the design first; labels and training are weaker controls. [FDA-HF §5.3]
25. Design for the real environment: bright or dim light, noise, clutter, interruption, shared machines, outages. [FDA-HF §5.2; UG-EHR]

## 2. Component requirements

Each row: **must** / **must never**, with sources. Existing kit parts named in brackets.

### 2.1 Patient banner and identity (`PatientBar`, `PatientBand`)

| Must                                                                                                     | Source                                           |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Fixed at the top, full width, sticky; never obscured by other elements                                   | CUI-BAN PAB-0009–0013; NIST-1 §1.2               |
| Order: name, date of birth (with age), sex, primary identifier                                           | CUI-BAN PAB-0016; NIST-1 §1.3                    |
| Age in brackets after DOB, unlabelled; units y / mo / wo / do for children, never fractional             | CUI-BAN PAB-0034; NIST-1 §1.3d                   |
| Weight (kg) with its date in the banner on prescribing surfaces                                          | NIST-PED I-C; RULEBOOK K1                        |
| Visually distinct from the workspace (border or ground)                                                  | CUI-BAN PAB-0014; research/patient-band.md       |
| Deceased: a different ground and pattern, "Died" date, "Age at Death" without brackets                   | CUI-BAN PAB-0055–0060                            |
| Photo as an optional identifier: recent, single person, head close-up                                    | NIST-1 §1.5g; research/patient-band.md (Adelman) |
| Similar-identity warning (same name, twins, same DOB) shown just before a patient is chosen              | NIST-EUP 1A.7                                    |
| A compact banner keeps name, DOB, identifier and allergies                                               | research/patient-band.md (CUI micro banner)      |

| Must never                                                                                    | Source                         |
| --------------------------------------------------------------------------------------------- | ------------------------------ |
| Use bed, ward or room as an identifier                                                        | WHO-PS2                        |
| Put encounter/visit numbers in the reserved ID area (confusable with the patient number)      | NIST-1 §1.3f                   |
| Show "?" for missing data                                                                     | CUI-BAN PAB-0019               |
| Appear on a screen showing several patients                                                   | CUI-BAN PAB-0015 (recommended) |
| Keep the previous patient's banner when a linked view fails to load                           | NIST-EUP 1A.4–1A.5             |

### 2.2 Allergy and adverse reaction display

| Must                                                                                                                                   | Source                                     |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Four distinct states: known allergies / no known allergies / not recorded / unavailable (plus "Unable to assess", repo)                | CUI-BAN PAB-0064; research/patient-band.md |
| "No known…" carries who checked and when                                                                                               | CUI-ADR ADR-0051–0053                      |
| Unchecked reads "Risk status unknown", never empty                                                                                     | CUI-ADR ADR-0054                           |
| Agent first (generic name), then past reactions in 1–2 key words                                                                       | CUI-ADR ADR-0005, 0018                     |
| Alphabetical by generic agent by default; one row per agent                                                                            | CUI-ADR ADR-0008, 0013                     |
| Each entry shows last-updated date; a route to the full record                                                                         | CUI-BAN PAB-0065–0066                      |
| Allows vague entries ("an antibiotic") without forcing a specific drug                                                                 | NIST-PED II-F                              |
| Flag a medicine for which allergy checking will not fire                                                                               | CUI-ADR ADR-0056                           |

Must never: truncate an allergen (RULEBOOK N7); show severity or allergy-vs-intolerance at risk level unless signed (CUI-ADR §3.3.2; see 4.6); hide allergies from the prescribing view (RULEBOOK K1).

### 2.3 Vital sign value and trend (`ReadingTile`, `VitalInput`, `Sparkline`)

- **Must:** value darkest and largest, unit beside it, time beside it [RULEBOOK §1.3, Y7, N2]; a judgement only from a signed rule, with icon + word [RULEBOOK C3; research/readings.md]; trend sits beside the latest value, in ink [RULEBOOK N3]; continuously monitored parameters grouped together [NIST-PED III-F]; out-of-plausible-range entry questioned, with the range said [NIST-EUP 1B.3, 1C.11; RULEBOOK A2].
- **Must never:** a sparkline alone; a score dial; red for an out-of-range point that is not danger [research/triage.md, readings.md]; a value with no time; a converted value without saying so [CUI-GRAPH GTAB-030].
- **Staleness:** show the age of the reading ("2 h 10 min ago" beside the time) and a stated state once it passes a signed limit; the limit itself is the CSO's (see 4.10). [RULEBOOK N2; NIST-EUP 1C.2, 1D.4; research/patient-band.md weight age]

### 2.4 Observation chart (`ReadingChart`, `components/emr/chart/graphs`)

| Must                                                                                   | Source                       |
| -------------------------------------------------------------------------------------- | ---------------------------- |
| Time on the x-axis, proportional, from fixed preset windows                            | GTAB-084–086, 067            |
| New data shifts the window; the range does not stretch                                 | GTAB-097                     |
| Unit label visible whenever a series is drawn; axes labelled with name and unit        | GTAB-027; NIST-PED IV-C      |
| Never mix units in one series                                                          | GTAB-028                     |
| Normal or target range as a shaded band, labelled with its population, not hiding data | GTAB-174, 178, 182, 184      |
| Default view tall enough that significant rises and falls are visible                  | GTAB-070, 071                |
| Interpolation can be switched off; gaps are not silently bridged (gap is a gap)        | GTAB-164–165 (gap rule: 4.9) |
| White or off-white plot ground, light grey gridlines, ≤ 12 series colours              | GTAB-118, 123, 135           |
| A text or table alternative                                                            | DESIGN Charts; RULEBOOK X4   |

Must never: rely on red vs green to separate series [GTAB-161]; tick every interval [GTAB-089]; plot points that overlap and hide each other [NIST-PED IV-C].

### 2.5 Lab result with reference range and abnormal flag (`ResultValueText`, `ResultPanel`)

- **Must:** value, unit, reference range (with its population/source), collection time and result time on the row [GTAB-178; RULEBOOK N2]; abnormal flag as a word or letter plus tone ("High", "Low", "Critical") [RULEBOOK C2]; critical in red only when the lab marks it critical [DESIGN lab: red only for a critical]; previous value and change as arrow + number + word in ink [RULEBOOK N4; DESIGN "change lines"]; status word for preliminary, final, amended, cancelled [NIST-1 §3.2; NIST-EUP 1C.5].
- **Must never:** strip the lab's reported precision; drop the unit on a graph axis (missing from all 8 EHRs reviewed, PMC4482275 via search extract); show a range with no population when it differs by age or sex [GTAB-178; NIST-PED III-E]; place results on another patient without a traceable correction path [NIST-1 §3.7].

### 2.6 Medication line and drug name (`RxLine`, `DrugList`)

| Must                                                                                                    | Source                         |
| ------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Generic name first, bold, lower case (acronyms kept, e.g. "amphotericin B")                             | MEDi-001, 002, 013             |
| Order: name, strength, form, dose, rate, duration, route, frequency                                     | MEDi-051                       |
| Dose amount and unit bold; a "DOSE" label; space between number and unit                                | MEDi-007, 038, 041; ISMP       |
| Leading zero, no trailing zero, commas ≥ 1,000; prefer a smaller unit over a decimal (500 microgram)    | MEDi-014–017; ISMP; ISMPC      |
| Strength "in" a volume, "per" one unit of fluid; no slash                                               | MEDi-045, 046                  |
| Spaced em dash or dot between attributes; nothing that looks like "1" (brackets, slashes, pipes)        | MEDi-018, 028                  |
| Labels differ from values in weight or colour; no colon after a label                                   | MEDi-009, 032                  |
| Wrap between attributes, never inside one; a label never separated from its value                       | MEDi-008, 010, 021             |
| Line height 120–140%, a full line of space between medicines in a list                                  | MEDi-036, 037                  |
| Words for frequency ("daily", "every 6 hours"), never QD/QOD/OD; "units", never U/IU; "mcg", never µg   | ISMP; ISMPC                    |
| Tall Man mixed case for listed look-alike pairs (e.g. hydrOXYzine / hydrALAZINE)                        | ISMP Tall Man list (see 4.7)   |
| Taper or complex schedules legible for each day without opening a comment                               | NIST-EUP 1D.1–1D.2             |
| Discontinued or changed orders update every display at once                                             | NIST-EUP 1C.7, 1D.4            |

Must never: abbreviate or truncate a drug name [MEDi-022, 025; ISMP]; run name and dose together ("Inderal40") [ISMP]; full stops after units [MEDi-024]; brand names (house rule, ADR 0187; CUI's upper-case brand rule therefore unused).

### 2.7 Dose entry (`NumberInput`, `prescribe-dialog`)

- **Must:** unit inside the field and always visible, and the dose mode stated (mg vs mg/kg vs mL) with feedback on its unit [RULEBOOK A3; NIST-EUP 1B.2; NIST-PED II-A]; input mask for the data type [NIST-PED III]; high precision for low weights, no rounding of sub-1 kg weights to 1 kg [NIST-PED II-C]; unusual doses flagged, overridable with a reason [NIST-EUP 1B.3; NIST-PED II-B, III-C, III-D]; what was typed is what is saved (no 3-character cut-offs) [NIST-EUP 1C.8]; read-back of the whole order as one sentence before signing [research/prescribing.md `WillRead`].
- **Must never:** a default dose or an auto-filled one [RULEBOOK K4; NIST-PED II-D]; a slider or a stepper to set a dose [RULEBOOK §17; research/prescribing.md]; a silent fallback to adult thresholds after a restart [NIST-EUP 1H.7; NIST-PED III-B]; decimals without a leading zero.

### 2.8 Order entry and confirmation (`ConfirmDialog`, `PinConfirm`)

- **Must:** the patient identity on the confirmation itself, not only in the page banner [NIST-EUP 1A.1; RULEBOOK K1]; the full order shown and acknowledged before action (no truncated pick-list items) [CUI-TRUNC; NIST-PED II-J]; fewer, simpler pick-list options, with like names visibly separated [NIST-PED II-G; NIST-EUP 1F.3; ONC pick-list report (search extract)]; draft vs signed status [NIST-1 §3.2]; verbs on buttons ("Sign order") [RULEBOOK A5].
- **Must never:** let a hover tooltip be the only way to see the full item [CUI-TRUNC]; auto-remove outdated orders without telling [NIST-EUP 1C.10]; place the confirm action where the previous screen's frequent action was (mis-tap) **(recall, unverified)**.

### 2.9 CDS alert levels (`Banner`, `CareCard`, flag tiles)

| Level (CDS Hooks) | Our tone                    | Behaviour                                                                                   | Source                                        |
| ----------------- | --------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `info`            | Ink, no health colour       | Inline, non-interruptive, detail collapsed                                                  | CDSH; CUI-CDS (Priority starts collapsed)     |
| `warning`         | Amber + icon + word         | Inline at the point of action; acknowledge or override with a reason                         | CDSH; IEC-8 medium = yellow; NHS-WARN yellow  |
| `critical`        | Red + icon + word           | Interruptive (centred dialog), expanded, override with a coded reason, never a hard stop    | CDSH; IEC-8 high = red; NIST-PED III-C        |

- **Must:** a ≤ 140-character one-sentence summary [CDSH]; source named [CDSH `source`; CUI-CDS]; details with the patient data that fired it, linked [CUI-CDS]; grouped by level, highest first, newest first within a level [CUI-CDS]; override reasons offered on dismissal and recorded [CDSH `overrideReasons`]; "does not apply" always available [NIST-EUP 1H.6]; a text equivalent describing the alert, not the icon [CUI-SYM].
- **Must never:** flash text [IEC-8 6.3.2 note 5; CUI-SYM 2–59 Hz]; auto-fade an alert away (CUI-CDS proposes 5–10 s fade; rejected, see 4.4); red for warnings; stack so many that the real one is missed [TJC-50; ALERT-SR]; act on the patient by itself [RULEBOOK K5].

### 2.10 Handover note (`HandoverCard`)

- **Must:** patient identified by two identifiers on each item [RULEBOOK K7]; giver, receiver, time, and an explicit acceptance step [CUI handover intro: preparation → initiation → negotiation → acceptance]; outstanding tasks and their due times separate from narrative [CUI handover requirement groups "Task Management", "Time Component"]; draft vs given status [NIST-1 §3.2].
- **Must never:** carry copied text from another patient's record unmarked [NIST-EUP 1A.9]; lose an unsaved handover when switching patients [NIST-1 §2.4.2].
- Gap: the CUI handover requirements spreadsheet was not reachable; field list is unverified.

### 2.11 Timeline of events (`Timeline`, `ActivityFeed`)

- **Must:** dates as DD-Mmm-YYYY, 24-hour HH:mm, month in letters, with a 24-hour cue [CUI-DATE]; "Approx." for approximate times; "Unknown"/"Not recorded" for null dates [CUI-DATE]; who and when on every entry [NIST-1 §3.7]; proportional time when drawn as a graph [GTAB-085].
- **Must never:** numeric months (03/04 ambiguity) [CUI-DATE]; seconds unless needed [CUI-DATE]; reorder silently.

### 2.12 Clinical status tags (`StatusTag`, `Tag`, `LevelTag`)

- **Must:** health tone only from a signed rule or engine, with icon + word [RULEBOOK C1–C3]; workflow states in neutral square tags [AGENTS; RULEBOOK §17]; prohibited vs mandatory vs warning distinguished by shape, not only colour [CUI-SYM].
- **Must never:** a coloured dot or stripe alone [RULEBOOK E4, C2]; green for a workflow "done" [DESIGN colour laws].

### 2.13 Task / worklist rows (`TriageQueue`, `RowList`, `DataTable`)

- **Must:** two identifiers per row [RULEBOOK K7; NIST-EUP 1A.1]; ordered by risk first, then time [RULEBOOK L5]; same list in the same place on every display and print-out [NIST-1 §3.1]; STAT/urgent recognisable from the summary [NIST-EUP 1F.5]; row height and separation to stop parallax mis-selection [NIST-EUP 1B.5; DESIGN rows ≥ 44 px].
- **Must never:** actions shown only on hover (fail on touch) [research/tables.md]; red/amber/green for wait time [research/triage.md].

### 2.14 Bed / ward board (`WardPlan`, `BedGrid`)

Covered by `research/wards.md`: state by word + edge pattern, never fill alone, no red/amber/green for bed state. Added: a bed label is a location, never a patient identifier [WHO-PS2]; a selected bed opening a patient shows that patient's banner before any action [NIST-1 §2.4].

### 2.15 Consent, attestation and signature (`PinConfirm`, `SignatureLine`)

- **Must:** sign with `PinConfirm`, not `SignaturePad` [RULEBOOK §17]; the signed item, patient, signer, role and time shown at the point of signing and afterwards [NIST-1 §3.7]; signed records are append-only, corrections are new entries [AGENTS clinical safety]; who is locking a record is visible [NIST-EUP 1A.3, 1H.2].
- **Must never:** let an action be signed for a different patient than the one shown; pre-tick an attestation box **(recall, unverified)**.

### 2.16 Audit trail (`AuditTrail`)

- **Must:** who, role, what, when (DD-Mmm-YYYY HH:mm), from what to what, for every clinical change [NIST-1 §3.7; NIST-EUP 1G.2]; merges show what was overwritten and can be traced [NIST-EUP 1A.8, 1G.3]; downtime entries can be back-entered and are marked as such [NIST-EUP 1H.4].
- **Must never:** be editable; hide entries from other users that change the clinical picture (unsigned notes visible to designated users) [NIST-EUP 1D.3].

### 2.17 Offline and sync state (`SyncStatus`, `Banner`)

- **Must:** the save state always visible: saved, saving, offline with N changes waiting [NIST-1 §3.3; CATALOGUE]; offline is neutral, never amber [DESIGN "Never offline or loading"]; a value shown from cache carries its last-synced time [RULEBOOK N2]; work entered offline survives restart [NIST-EUP 1H.4; UG-EHR outages].
- **Must never:** show a cached value as live; drop queued orders silently; claim "saved" before the server accepts **(design inference, no source)**.
- Context: internet in Uganda is "very unreliable and expensive"; Kisiizi runs on a local network with an inverter for outages [UG-EHR].

## 3. Error modes and the behaviours that prevent them

| Error mode                  | What causes it (source)                                                                  | Component behaviours that prevent it                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Wrong patient               | Weak identifier display, many charts open, similar names (NIST-EUP 1A; NIST-1 §1–2)      | Reserved sticky banner (2.1); two identifiers per row (2.13); ID on the confirm step (2.8); one editable chart; similar-name warning; photo             |
| Wrong drug                  | Adjacent look-alike items, truncation, abbreviations, auto-fill (NIST-EUP 1C.1, 1F.3)    | Full generic names, never truncated (2.6); Tall Man for listed pairs; no auto-complete between close matches; fewer options; read-back (2.7)          |
| Wrong dose                  | Missed decimal, trailing zero, mode confusion, defaults (ISMP; NIST-PED II-A, II-D)      | Leading/no trailing zero, commas, space before unit (2.6); dose mode shown; no default dose; unusual-dose flag with override reason (2.7, 2.9)        |
| Wrong unit                  | Values without units, mixed units, silent conversion (NIST-1 §2; GTAB-027/030)           | Unit in the field and beside every value; one unit system; conversions shown per point; "mcg" and "units" spelled (1.9, 2.4, 2.7)                     |
| Wrong time / stale value    | Values without times, displays not refreshed, outdated copies (NIST-EUP 1C.2, 1D.4)      | Time and age beside every value (2.3); last-synced time on cached data (2.17); one update reaches every display; staleness state from a signed limit |
| Missed alert                | Too many alerts, alerts that fade or are turned off (TJC-50: 36 events, alarms off)      | Graded levels (2.9); critical stays until answered; no auto-fade; grouped highest first; red kept scarce (1.15)                                        |
| Alert fatigue               | 85–99% of alarm signals need no action (TJC-50); 46–96% of CPOE alerts overridden (ALERT-SR) | Most alerts non-interruptive; interruptive only for critical; "does not apply" and override reasons captured; local tuning of thresholds (NIST-PED III-A) |
| Mis-tap                     | Small, close targets, gloves, jostling (FDA-HF §5.2; glove studies)                      | ≥ 44 px desk / ≥ 48 px phone targets (DESIGN; WCAG 2.5.5); spacing between destructive and primary; confirm step for orders; no hover-only actions     |

## 4. Conflicts and gaps for the owner and the CSO

Not changed here. Each item names the conflict and the decision needed.

| #    | Item                                                                                                                                                                                                                                                                                                                                                 | Decision needed                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 4.1  | **Amber for workflow, internal conflict.** `DESIGN-medsync.md` (Tide, authoritative) uses amber for "awaiting co-sign, changed since printing, late, overdue, held"; `RULEBOOK` C1 and AGENTS say red/amber/green never mark a workflow state.                                                                                                       | Which one the kit follows; the skill should not pick.               |
| 4.2  | **Red for errors.** NIST-EUP lists "red reserved for errors, yellow for alerts" as appropriate colour coding. House rule: errors are ink with an icon; red only for emergencies. House rule is consistent with alarm scarcity (TJC-50) and IEC-8; note the deliberate divergence.                                                                    | Confirm the divergence is intended.                                 |
| 4.3  | **Usual dose range and dose defaults.** NIST-1 §3.6 and NIST-PED II-H recommend showing the recommended dose range and easy selection of likely doses. House rule: no dose unless from a signed source; doses never suggested.                                                                                                                       | Whether a signed range (not a dose) may be shown beside entry.     |
| 4.4  | **Auto-fading alerts.** CUI-CDS has new-alert pop-ups fade after 5–10 s. This risks a missed alert and conflicts with house motion rules.                                                                                                                                                                                                             | Confirm: no alert dismisses itself.                                 |
| 4.5  | **Hard stops and override reasons.** NIST-PED III-C: no hard stops on medication orders; override with justification. Is "Answer … to continue" in the prescribing dialog a hard stop? CDS Hooks expects coded override reasons; no kit part records them yet.                                                                                    | Hard-stop policy; an override-reason pattern.                       |
| 4.6  | **Allergy severity and colour.** CUI-ADR says avoid showing severity or allergy-vs-intolerance at risk level; RULEBOOK C1 lists "an allergy" among health colours. What tone an allergy takes, and whether severity shows, is unsettled.                                                                                                             | Allergy tone and severity display.                                  |
| 4.7  | **Tall Man list.** ISMP and FDA lists are US. No Ugandan or WHO Tall Man list was found. The general formulary (MS-RX-CAT-001) needs its own look-alike pairs.                                                                                                                                                                                        | Which list; who maintains it. ISMP Tall Man PDF was unreachable.    |
| 4.8  | **Trailing zeros vs lab precision and decimal alignment.** ISMP/CUI forbid trailing zeros on doses; lab values may need reported precision (e.g. "1.0") and tables align decimals. NIST-EUP 3.9 asks whether spaces are added to align decimals.                                                                                                   | Rule: doses strip trailing zeros; results keep lab precision?       |
| 4.9  | **Interpolation over gaps.** CUI GTAB-164 interpolates by default; it leaves "when to stop" open. Bridging a gap in observations can hide missed observations.                                                                                                                                                                                      | Maximum gap before a chart line breaks.                             |
| 4.10 | **Staleness limits.** No source gives how old a vital, weight or result may be before it is flagged. Repo already asks this for weight (research/patient-band.md).                                                                                                                                                                                   | Per-measure staleness limits, signed.                               |
| 4.11 | **Date format.** CUI-DATE: DD-Mmm-YYYY with hyphens ("08-Jan-1992"); NIST-1: "Nov 9, 1961". The band uses "08-Jan-1992" and also "Died 2 Dec 2026".                                                                                                                                                                                                  | One clinical date format across the kit.                            |
| 4.12 | **Encounter numbers in the band.** NIST-1 §1.3f keeps encounter/episode numbers out of the reserved ID area. The band shows "every identifier, grouped by the engine".                                                                                                                                                                              | Which identifiers sit in the reserved area.                         |
| 4.13 | **Copy-paste between patients.** NIST-EUP 1A.9: mark text pasted from another patient's record. No kit part does.                                                                                                                                                                                                                                    | Whether to build a provenance mark.                                 |
| 4.14 | **Glove-sized targets.** House: ≥ 44 px desk, ≥ 48 px phone (matches WCAG 2.5.5). Glove studies (small, military) suggest more spacing; no clinical nitrile-glove study found. Theatre, resus and isolation wards may need larger targets.                                                                                                           | Target size on gloved surfaces; a test with staff.                  |
| 4.15 | **Glare and low-end screens.** No clinical study found on sunlight readability or cheap displays. Light-only for emergency surfaces (DESIGN) helps; contrast targets beyond WCAG AA are not set.                                                                                                                                                      | Whether to require AAA contrast for clinical values.                |
| 4.16 | **Alarm-system status.** If any MedSync screen raises time-critical alerts (critical labs, NEWS2 escalation), IEC-8 and FDA-HF thinking applies (priority visible at distance, no flashing text). Regulatory status of the software (medical device or not, in Uganda) was not researched.                                                           | Owner: regulatory classification; CSO: which alerts are alarms.    |
| 4.17 | **Shared devices.** NIST-1 §2.2 and NIST-EUP 1A.2 assume one user per login; shared ward machines need fast user switching that keeps patient context honest. No source on shared-device clinical UI was found.                                                                                                                                     | Session and lock behaviour on shared machines.                      |

## 5. Sources

Read in this pass (text or page fetched):

- NISTIR 7804-1: https://www.nist.gov/document/nistir7804-1werb100615pdf (PDF text, §6 recommendations 1–3)
- NISTIR 7804 EUP: https://nvlpubs.nist.gov/nistpubs/ir/2012/NIST.IR.7804.pdf (Appendix safety checklist 1A–1H)
- NISTIR 7865: https://www.nist.gov/document/nist-ir-7865pdf (Table 1, sections II–III)
- NHS CUI mirror index: https://pacharanero.github.io/nhs-cui/ ; patient banner `.../guidance/patient-identification-and-information-entry-and-display/patben/`; medication line QIG `.../guidance/medications-management/medlineqig/`; date and time QIG `.../patient-identification-and-information-entry-and-display/datetimedispqig/`; adverse drug reactions `.../clinical-noting-and-terminology/advdrugrisks/`; graphs and tables `.../clinical-noting-and-terminology/dispgraphs/` (first 100k chars); truncation `.../clinical-noting-and-terminology/truncation/`; decision support `.../decision-support/decsupport/`; alert symbols `.../consistent-navigation/alertsymbdes/`; handover intro `.../handover/handpresintro/`. Third-party mirror of archived NHS CfH guidance (2009–2013).
- NHS service manual components: https://service-manual.nhs.uk/design-system/components ; warning callout: https://service-manual.nhs.uk/design-system/components/warning-callout
- ISMP error-prone abbreviations (2003 newsletter table): https://depts.washington.edu/pharm543/documents/schedule/ISMP%208%2024%20error%20prone%20abrevs.pdf ; ECRI landing page: https://home.ecri.org/blogs/ismp-resources/list-of-error-prone-abbreviations
- ISMP Canada Do Not Use list: https://www.ismp-canada.org/download/ISMPC_List_of_Dangerous_Abbreviations.pdf
- HL7 CDS Hooks 2.0.1: https://cds-hooks.hl7.org/
- Joint Commission Sentinel Event Alert 50: https://digitalassets.jointcommission.org/api/public/content/f65e5c9df2b94000a99445e0a7877007
- IEC 60601-1-8 clause 6.3.2 text: https://standards.har-el.com/Projects/181701/60601-1-8/html/6-3-2-Visual-Generation.htm (Table 2 is an image; colours and rates from search extracts of the consolidated Ed. 2.2 table: high red 1.4–2.8 Hz, medium yellow 0.4–0.8 Hz, low cyan or yellow constant)
- FDA human factors guidance: https://www.fda.gov/media/80481/download (§3 definitions, §5.2–5.3)
- WCAG 2.2 SC 2.5.5: https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html
- Stre@mline, Uganda: https://pmc.ncbi.nlm.nih.gov/articles/PMC6334711/

From search extracts only (page not opened): WHO Patient Safety Solution 2 (https://www.who.int/news/item/02-05-2007-who-launches-nine-patient-safety-solutions); alert override reviews (https://medinform.jmir.org/2020/7/e15653/ ; https://pmc.ncbi.nlm.nih.gov/articles/PMC6748819); wrong-patient trials (https://jamanetwork.com/journals/jama/article-abstract/2733207 , no reduction with 1 vs 4 open records); lab graph review (https://pmc.ncbi.nlm.nih.gov/articles/PMC4482275); ONC pick-list report (https://www.healthit.gov/sites/default/files/report-on-the-safe-use-of-pick-lists-in-ambulatory-care-settings.pdf); glove target studies; VA Clinical Design System header (https://department-of-veterans-affairs.github.io/clinical-design/components/header : sticky header with patient context); FDA/ISMP Tall Man lists (https://www.fda.gov/drugs/medication-errors-related-cder-regulated-drug-products/fda-name-differentiation-project).

Unreachable: ISMP 2024 list and Tall Man PDF (online.ecri.org, proxy 502); Australian ACSQHC on-screen medicines guidelines PDF (503 / stream reset); WHO PS2 PDF mirror (connection reset); VA Clinical Design System pages (GitHub Pages auth redirect); IEC 60601-1-8 Table 2 (image / paywalled); Epic and Oracle Health design writing (none public found beyond Epic Storyboard news and Oracle patient-panel docs); CUI handover requirements spreadsheet.
