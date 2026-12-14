# Microbiology: how a working lab runs cultures

Research for the Tether Lab Desk's Microbiology page (`scripts/tether-kit/lab-micro*.ts(x)`), December 2026. The
desk is a demo: patients and values are invented. Every breakpoint the desk computes from is CLSI M100, 36th
edition (2026), copied from CLSI's own free listing, with its M100 table. (The first version used EUCAST v16.1; the
owner switched it to CLSI in December 2026, see section 2.) Anything a source does not give is the lab's own setting, and the desk says so.
Nothing here is CSO-signed or clinical advice.

## 1. The culture workflow

### Day 0: receipt, microscopy, plating

- **Receipt.** The specimen is checked against the request (two identifiers, specimen type and site, time
  collected), given a lab number and logged. Urine should be cultured within 2 hours of collection, or refrigerated
  for at most 24 hours before plating (ICMR SOP, urine §2). Blood culture bottles go into the incubator as soon as
  possible, ideally within 4 hours of collection, and are never refrigerated (Irish guideline, pre-analytical; ICMR
  SOP, blood §1e).
- **Direct microscopy.** A Gram stain of the specimen itself, reported in words:
  - **Urine:** pus cells and organisms, quantified as many, moderate, few or occasional; epithelial cells noted
    (ICMR SOP, urine §3).
  - **CSF:** "Interpret CSF microscopy immediately. Any bacteria seen are considered significant." Report the white
    cell count and describe the bacteria's morphology (ICMR SOP, CSF).
  - **Sputum:** a quality screen first. Reject for culture at more than 10 squamous epithelial cells per low-power
    field, unless white cells outnumber them ten to one with 3+ to 4+ of one morphotype (ICMR SOP, respiratory).
  - **Pus:** a Gram stain on every specimen, read against the culture (ICMR SOP, pus).
- **Plating media by specimen**, as the ICMR bacteriology SOP gives them for an AMR surveillance network lab:

  | Specimen                | Primary media                                                                             | Incubation                                            |
  | ----------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------- |
  | Blood (positive bottle) | Blood agar and MacConkey; chocolate agar for fastidious organisms                         | 35–37 °C                                              |
  | Urine                   | Blood agar and MacConkey with a 0.01 mL calibrated loop; dilute 1:10 or 1:100 by the Gram | Aerobic, 37 °C, overnight                             |
  | CSF                     | Chocolate agar, blood agar, MacConkey and Robertson's cooked meat broth                   | 37 °C for 48 h, read daily                            |
  | Pus / wound             | Robertson's cooked meat broth, blood agar and MacConkey                                   | 37 °C; at least 24 h, 2–3 days for invasive specimens |
  | Sputum                  | Chocolate agar, blood agar (with a _Staphylococcus_ streak) and MacConkey                 | Candle jar, 37 °C                                     |
  | Stool                   | Blood agar, MacConkey, XLD or DCA, and selenite F enrichment                              | 35 ± 1 °C overnight                                   |

### Days 1 to 3+: reading plates, identification, susceptibility

- **Daily plate reading.** Each day the plates are read and the reading written down: no growth (re-incubate),
  growth (colony appearance on each medium, lactose fermenter or not, haemolysis), or mixed growth. Three or more
  organisms on a wound culture is reported as mixed flora of doubtful significance, with a request for a repeat
  sample (ICMR SOP, pus).
- **Urine colony counts.** Colonies × 100 for undiluted urine (× 1,000 for 1:10, × 10,000 for 1:100) gives CFU/mL.
  The SOP's guide for midstream urine: under 1,000 CFU/mL insignificant; 1,000–100,000 probably significant;
  over 100,000 significant. Any count is significant for suprapubic, nephrostomy and cystoscopy urine (ICMR SOP,
  urine). **The desk records the count in words and does not interpret it**: significance thresholds are the lab's
  own, to be signed.
- **Identification.** By Gram and colony, then rapid tests (catalase, coagulase, oxidase, bile solubility or optochin
  for _S. pneumoniae_) and biochemicals (TSI, citrate, urease, indole, motility) or a kit or analyser. Identification
  is expected 24–48 hours from a pure growth (Irish guideline, analytical).
- **Antimicrobial susceptibility testing (AST).** Disk diffusion (zone diameter in mm) or an MIC (mg/L), on a pure
  isolate, read against a breakpoint table. Expected 24–48 hours from a pure growth (Irish guideline).

### Blood cultures

- **Incubation** in the automated system for 5 days (ICMR SOP: "usually 5 days"; Irish guideline: final negative
  report "after five days of incubation"). Manual broth systems: read daily for 7 days, blind subculture after the
  first night and on day 5 (ICMR SOP).
- **A positive flag**: Gram stain the broth at once and subculture without delay (Irish guideline; ICMR SOP §3).
- **Time to positivity** is the time from loading to the flag. The ICMR SOP asks the report to carry the date and
  time the positive result was reported and whether the draw was from a catheter or a vein (differential time to
  positivity in catheter infection).
- **No growth**: "No growth after x days of incubation" on preliminary and final reports (ICMR SOP §4a).
  Preliminary negative at 48 hours, or as locally agreed; final at 5 days (Irish guideline, post-analytical).

### Preliminary and final reports

- ISO 15189:2022 7.4.1.4 b): "When results are transmitted as a preliminary report, the final report shall always
  be forwarded to the user." 7.4.1.4 c): results given orally are recorded, with how accuracy was checked, and
  "shall always be followed by a report." 7.4.1.6 k) and l): a report identifies results to be considered
  preliminary, and any critical results.
- Irish guideline: preliminary positive reports the same working day; where the preliminary identification may
  change treatment, communicate it promptly.
- **On the desk** (`lab-micro-report.tsx`): the report reads as the patient report does (lab-report.tsx): the lab,
  the culture number and status (Preliminary or Final; there is no amendment flow for cultures yet, so no
  Amended), the patient as FAMILY, Given with the hospital number, age and sex (the demo patients carry no date of
  birth), the specimen with collected, received and reported times, the Gram stain in words, each organism with
  the plate's own growth words and count (urine) or the bottle and time to positivity (blood), the susceptibility
  table of only the antibiotics the cascade reports, a "Selective report" comment with how many were left off,
  hand-chosen categories with their reason, the critical call record, who authorised it and when, and the
  breakpoint standard, labelled sample. Print opens an A4 or A5 preview (lab-print.tsx) in the same dialog; the
  real print is a portalled copy with its own print stylesheet.

### Phoning criticals

- **RCPath G158 v2 (May 2026), Appendix D**: life-threatening sepsis warrants immediate communication, usually by
  telephone, "e.g. positive blood cultures with likely significant pathogens, cerebrospinal fluids (CSFs)". "A
  positive blood culture or CSF requires a prescribing clinician to be informed of the result." Positive blood
  cultures and CSFs must not routinely be emailed only. Results that become positive after discharge go to the last
  team. Also urgent: new positive microscopy or significant culture from a normally sterile site, _S._ Typhi in an
  inpatient, and organisms with infection-control impact (a carbapenemase producer). MRSA screens can go to the nurse.
- **ISO 15189:2022 7.4.1.3**: record date, time, responsible person, person notified, result conveyed,
  verification of accuracy of communication and any difficulty; have an escalation procedure.
- **On the desk**: entering organisms seen in a positive blood culture or a CSF raises a critical to phone. The call
  is logged as on the Criticals page (who, role, reached, read back). Only a prescriber (doctor or clinical officer)
  acknowledges it, as G158 asks; a nurse or ward phone is logged and the critical stays open. A nurse in charge
  may take the call with read-back; it is recorded as such and stays not acknowledged until a prescriber
  confirms. Open micro criticals also list on the Criticals page, with the culture number.

## 2. Breakpoints

### The switch: CLSI M100, 36th edition (2026)

**Owner decision (December 2026):** the page uses CLSI, not EUCAST, because Ugandan labs mostly do. The national
network performs AST "following the CLSI guidelines" (Mugerwa et al., 2021). The EUCAST v16.1 rows, their page
numbers and EUCAST-only ideas (the "I" as "susceptible, increased exposure", the area of technical uncertainty,
bracketed breakpoints, the 0.001 mg/L / 50 mm off-scale breakpoint, "IE") are gone from the desk. No EUCAST number
was carried over.

- **Edition.** M100 Ed36 (2026) is current: CLSI's Breakpoint Implementation Toolkit lists "ALL disk diffusion and
  MIC breakpoints published in CLSI M100 36th edition", and CLSI published an Ed36 correction notice on 9 July 2026.
- **Where the values were read.**
  1. **CLSI Breakpoint Implementation Toolkit (BIT), Part B, "CLSI vs FDA breakpoints"**, version of 26 February
     2026 (clsi.org/bit-toolkit, file `bit-part-b-31626-_clsi_vs_fda_breakpoints.xlsb`), MIC and DD sheets. Free,
     published by CLSI. Every S, I/SDD and R value on the desk was read here. It gives no table numbers and no disk
     contents.
  2. **AMR R package 3.1.0 (CRAN, 16 October 2026), dataset `clinical_breakpoints`, guideline "CLSI 2026"**, imported
     from WHONET; CLSI's CEO endorsed public use of the package's breakpoints (package documentation). Used for the
     M100 table (`ref_tbl`), the disk content (`disk_dose`), the indication (`site`, `uti`) and the SDD flag. Its
     values were checked against the toolkit row by row and agree on S and R (they differ only on the gentamicin MIC
     I, below).
  3. Cross-checks: the Wisconsin State Laboratory of Hygiene's CLSI update slides (M100 Ed33 2023, Ed34 2024, Ed35 2025) for the 2023 aminoglycoside changes, the Salmonella table 2A-2 and the M100 table list; the ICMR
     bacteriology SOP (2015, CLSI 2015 values) for Salmonella disk contents.
- **CLSI M100 itself** (the paid document and the free read-only edition at em100.edaptivedocs.net) could not be
  opened: the online edition needs a login. Unofficial uploads of M100 were found and **not** used.
- **Categories.** S susceptible, I intermediate, SDD susceptible-dose dependent, R resistant (named so in the M100
  Ed35 sample pages, CLSI). MIC: S ≤ s, R ≥ r; zone: S ≥ s, R ≤ r; the values between are I, or SDD where the toolkit
  marks "(SDD)". Where the toolkit gives only an S breakpoint (S. pneumoniae vancomycin), a value above it has no
  category ("nonsusceptible" in the ICMR SOP's CLSI definitions) and the desk asks for a hand choice.
- **Disk diffusion**, as the ICMR SOP (2015, pp. 72–73, "CLSI methodology") states it: Mueller-Hinton agar, 0.5
  McFarland inoculum, 35 ± 2 °C in ambient air, read after 16–18 h, zones to the nearest whole mm, no more than 12
  disks on a 150 mm plate or 5 on a 100 mm plate. Shown in the AST dialog.

### The rows on the desk (`BREAKPOINTS` in `lab-micro-data.ts`, sample, not CSO-signed)

MIC in mg/L as S ≤ / R ≥; zone in mm as S ≥ / R ≤; "I" or "SDD" between unless marked.

| Group (M100 table)      | Agent (disk)                                        | MIC S / R               | Zone S / R   |
| ----------------------- | --------------------------------------------------- | ----------------------- | ------------ |
| Enterobacterales (2A-1) | Ampicillin (10 µg)                                  | 8 / 32                  | 17 / 13      |
|                         | Amoxicillin-clavulanate (20/10 µg)                  | 8/4 / 32/16             | 18 / 13      |
|                         | Piperacillin-tazobactam (100/10 µg)                 | 8/4 / 32/4, SDD         | 25 / 20, SDD |
|                         | Cefuroxime, parenteral (30 µg)                      | 8 / 32                  | 18 / 14      |
|                         | Ceftriaxone (30 µg)                                 | 1 / 4                   | 23 / 19      |
|                         | Cefotaxime (30 µg)                                  | 1 / 4                   | 26 / 22      |
|                         | Ceftazidime (30 µg), not Salmonella                 | 4 / 16                  | 21 / 17      |
|                         | Cefepime (30 µg)                                    | 2 / 16, SDD             | 25 / 18, SDD |
|                         | Meropenem, imipenem (10 µg)                         | 1 / 4                   | 23 / 19      |
|                         | Ertapenem (10 µg)                                   | 0.5 / 2                 | 22 / 18      |
|                         | Gentamicin (10 µg)                                  | 2 / 8, no I (see below) | 18 / 14      |
|                         | Amikacin (30 µg)                                    | 4 / 16                  | 20 / 16      |
|                         | Ciprofloxacin (5 µg), except Salmonella             | 0.25 / 1                | 26 / 21      |
|                         | Trimethoprim-sulfamethoxazole (1.25/23.75 µg)       | 2/38 / 4/76             | 16 / 10      |
|                         | Nitrofurantoin (300 µg), urine only                 | 32 / 128                | 17 / 14      |
|                         | Chloramphenicol (30 µg)                             | 8 / 32                  | 18 / 12      |
| Salmonella (2A-2)       | Ciprofloxacin (5 µg)                                | 0.06 / 1                | 31 / 20      |
|                         | Pefloxacin (5 µg), surrogate screen                 | none                    | 24 / 23      |
| P. aeruginosa (2B-1)    | Piperacillin-tazobactam (100/10 µg)                 | 16/4 / 64/4             | 22 / 17      |
|                         | Ceftazidime, cefepime (30 µg)                       | 8 / 32                  | 18 / 14      |
|                         | Imipenem, meropenem (10 µg)                         | 2 / 8                   | 19 / 15      |
|                         | Ciprofloxacin (5 µg)                                | 0.5 / 2                 | 25 / 18      |
|                         | Levofloxacin (5 µg)                                 | 1 / 4                   | 22 / 14      |
|                         | Amikacin (30 µg), uncomplicated UTI only            | 16 / 64                 | 17 / 14      |
|                         | Tobramycin (10 µg)                                  | 1 / 4                   | 19 / 12      |
| Staphylococcus (2C)     | Penicillin (10 units)                               | 0.125 / 0.25            | 29 / 28      |
|                         | Cefoxitin (30 µg), S. aureus complex, MRSA screen   | 4 / 8                   | 22 / 21      |
|                         | Erythromycin (15 µg)                                | 0.5 / 8                 | 23 / 13      |
|                         | Clindamycin (2 µg)                                  | 0.5 / 4                 | 21 / 14      |
|                         | Gentamicin (10 µg)                                  | 4 / 16                  | 15 / 12      |
|                         | Levofloxacin (5 µg)                                 | 1 / 4                   | 19 / 15      |
|                         | Trimethoprim-sulfamethoxazole                       | 2/38 / 4/76             | 16 / 10      |
|                         | Tetracycline (30 µg)                                | 4 / 16                  | 19 / 14      |
|                         | Rifampin (5 µg)                                     | 1 / 4                   | 20 / 16      |
|                         | Vancomycin, S. aureus                               | 2 / 16                  | none         |
|                         | Chloramphenicol (30 µg)                             | 8 / 32                  | 18 / 12      |
| S. pneumoniae (2G)      | Oxacillin (1 µg), penicillin screen                 | none                    | 20 / none    |
|                         | Penicillin, meningitis / nonmeningitis              | 0.06 / 0.12; 2 / 8      | none         |
|                         | Ceftriaxone, cefotaxime, meningitis / nonmeningitis | 0.5 / 2; 1 / 4          | none         |
|                         | Meropenem                                           | 0.25 / 1                | none         |
|                         | Levofloxacin (5 µg)                                 | 2 / 8                   | 17 / 13      |
|                         | Vancomycin (30 µg)                                  | 1, S only               | 17, S only   |
|                         | Erythromycin (15 µg)                                | 0.25 / 1                | 21 / 15      |
|                         | Clindamycin (2 µg)                                  | 0.25 / 1                | 19 / 15      |
|                         | Tetracycline (30 µg)                                | 1 / 4                   | 28 / 24      |
|                         | Chloramphenicol (30 µg)                             | 4 / 8                   | 21 / 20      |
|                         | Rifampin (5 µg)                                     | 1 / 4                   | 19 / 16      |
|                         | Trimethoprim-sulfamethoxazole                       | 0.5/9.5 / 4/76          | 19 / 15      |

The desk takes an MIC as one number: for a combination, the first agent's part (stated on the line).

### Not verified, so left unset (the "No breakpoint set" or "choose by hand" path applies)

- **P. aeruginosa gentamicin**: CLSI removed it (toolkit, February 2026). No breakpoint.
- **P. aeruginosa amikacin outside urine**: the AMR package (WHONET) restricts it to uncomplicated UTI; the toolkit
  row does not say so. The desk applies it to urine only; on other specimens it is unset. The seeded wound isolate no
  longer has an amikacin zone.
- **Enterobacterales gentamicin MIC of 4 mg/L**: the toolkit gives S ≤ 2, I "-", R ≥ 8; the Ed33 update slides give
  I = 4. The sources disagree, so a value between S and R has no category and is chosen by hand.
- **No disk breakpoints** for S. pneumoniae beta-lactams (read through the oxacillin screen and an MIC), for
  S. aureus vancomycin, and no MIC breakpoint for the pefloxacin and oxacillin screens: the toolkit lists none.
- **S. pneumoniae oxacillin zone under 20 mm**: the toolkit gives S ≥ 20 only. The desk records "no category from the
  screen"; what the lab does next (a penicillin MIC) is the lab's SOP.
- **Intrinsic resistance (M100 Appendix B)**: no open source reproducing it could be read; the desk loads none
  (`INTRINSIC` is empty) and says so in the AST dialog. EUCAST's expected-resistant phenotypes were not substituted.
- **Other M100 comments** (equivalent agents, "report only" and suppression comments beyond the Salmonella one below,
  QC ranges): not read, not applied.
- Salmonella rows other than ciprofloxacin and pefloxacin use the Enterobacterales values (the toolkit lists them
  under Enterobacterales; the 2024 slides: Table 2A-2 "testable agents same as Enterobacterales"). Ceftazidime,
  aztreonam and tobramycin "do not apply to Salmonella" (2025 slides): left unset for Salmonella.

### Selective and cascade reporting

- **Selective reporting** withholds results on criteria unrelated to the susceptibility data (organism, site,
  patient); **cascade reporting** releases broader agents only when the isolate is resistant to the narrower ones
  (CDC / CLSI M100 summaries; M100 Ed33 tiers: Tier 2 "may be reported following cascade reporting rules established
  at each institution", Tier 3 "should only be reported following cascade reporting rules").
- The rules are the institution's. The desk ships a **sample rule, not signed**: first-line agents are reported;
  carbapenems, piperacillin-tazobactam, cefepime and amikacin are reported for an Enterobacterales isolate only when
  it is resistant to ceftriaxone; nitrofurantoin only on urine; Salmonella from stool reports ampicillin, a
  fluoroquinolone and trimethoprim-sulfamethoxazole only ("Ampicillin, fluoroquinolone, T/S for fecal; add 3° cephem
  for extra-intestinal isolates", M100 Ed34 Table 2A-2 as the Wisconsin slides summarise it). The technologist
  can change what is released per antibiotic, and the change is audited.

## 3. Surveillance

- **WHONET** (WHO Collaborating Centre, free) holds isolate-level data: identification number, specimen number,
  organism, sex, age, location, specimen date, specimen type, isolate number, ESBL, carbapenemase, MRSA screening
  test, inducible clindamycin resistance, comment, and one column per antibiotic and method (`AMP_ND10`, `CIP_EE`
  in its example data; AMR R package `WHONET` dataset). The desk's CSV uses these headers. The antibiotic column
  names follow the same pattern with N for CLSI (E is EUCAST; the example data has both, e.g. `IPM_ND10`,
  `CRO_ED30`), D for disk, M for MIC and the disk content (`CRO_ND30`, `CIP_NM`); the Comment column names
  "CLSI M100 Ed36". **This reading of the pattern is ours and unverified: check it in WHONET's BacLink before
  import.**
  Names are left out of the file; the national level anonymises anyway (Mugerwa et al., 2021).
- **GLASS** (WHO): priority specimens blood, urine and faeces (plus urethral/cervical swabs for gonorrhoea);
  blood pathogens _E. coli_, _K. pneumoniae_, _A. baumannii_, _S. aureus_, _S. pneumoniae_, _Salmonella_ spp.;
  urine _E. coli_, _K. pneumoniae_; faeces _Salmonella_, _Shigella_. De-duplication: one result per patient per
  specimen type per pathogen per surveillance period (GLASS Manual for Early Implementation, 2015, Table 2 and
  2.1.2; superseded by the 2023 GLASS manual, section 7).
- **Cumulative antibiogram (CLSI M39, 5th ed., 2022)**, as summarised by Simner et al., _J Clin Microbiol_
  2022;60(10):e02210-21: "Only species with testing data for ≥30 isolates should be included"; first isolate of a
  species per patient per analysis period, regardless of source or profile; report %S and exclude %I from it. The
  desk shows every organism with a count, writes **Too few isolates (under 30)** in place of percentages below 30,
  de-duplicates by first isolate per patient per species, and shows %S with I and SDD counted separately.

## 4. Uganda

- **National reference.** The National Microbiology Reference Laboratory validates and archives isolates referred
  from the sentinel network, does quarterly data cleaning and supervision, and runs an in-country EQA scheme. The
  National AMR Coordination Centre sits in the MoH Department of National Health Laboratories and Diagnostic
  Services (NHLDS; formerly UNHLS, at the Central Public Health Laboratories, CPHL) (Mugerwa et al., 2021).
- **Sentinel sites** are regional referral hospitals (Arua, Kabale, Mbale and Mbarara among 12) and some high-volume
  private facilities. Sites enter patient-level data into WHONET; partners validate it; the national centre
  anonymises it and links WHONET with the African Laboratory Information System; a technical working committee
  validates data before upload to GLASS. Priority specimens: blood, urine, stool, genital swabs and CSF. Ten national
  priority pathogens: _Acinetobacter_ spp., _E. coli_, _K. pneumoniae_, _N. gonorrhoeae_, _Salmonella_ spp.,
  _Shigella_ spp., _S. aureus_, _S. pneumoniae_, _Pseudomonas_ spp. and _H. influenzae_ (Mugerwa et al., 2021).
- **National Action Plan.** NAP-AMR 2018–2023, then the second plan, NAP-AMR II 2024/25–2028/29 (WHO, 30 April
  2025), One Health, with strategic objective 4 "strengthen AMR surveillance and data sharing".
- **Tests at a regional referral hospital.** The MoH/UNHLS National Standard Test Menu (March 2017) places culture
  and sensitivity at general hospital level in its table and RRH in its narrative; the catalogue proposal lists blood
  culture at RRH and CSF, pus/wound, urine, stool, sputum, ear, eye and HVS cultures at GH and above
  (`docs/lab/test-menu-v2/LAB-TEST-MENU-V2-RESEARCH.md`). The desk seeds blood, urine, pus/wound, CSF, sputum and
  stool cultures.

## 5. ISO 15189:2022 points that bite in microbiology

- 7.4.1.3 critical result records and escalation (above); 7.4.1.4 b) and c) preliminary then final, oral results
  followed by a report; 7.4.1.6 k) and l) preliminary and critical marked on the report; 7.4.1.8 amendments.
- Media, stains and AST are quality controlled with reference strains of stable, documented characteristics. Media and AST QC are out of scope for this page.
- Verification of microbiology methods, AST included, before routine use: a 2024 practical guide interprets
  ISO 15189:2022 for this (PubMed 38977077; read as an abstract only).
- QC strains and ranges for CLSI were not read; the Quality page holds QC.

## 6. Left unset, and why

- **Urine colony-count significance** and **sputum rejection**: the desk records the words, it does not decide.
  Thresholds are the lab's to sign (ICMR gives guides, not Ugandan policy).
- **Antibiogram** percentages come from invented isolates and say so.
- **Cascade rules** are a sample and say so; the lab and the medicines and therapeutics committee set them.
- **Response times** for micro criticals: none set; the Criticals page's rule (none signed, no automatic escalation)
  stands.
- **Intrinsic resistance** (CLSI M100 Appendix B) is not applied: not verified from an open source (section 2).
- **Breakpoint rows left unset** are listed in section 2.

## Sources

- CLSI. Breakpoint Implementation Toolkit, Part B: CLSI vs FDA breakpoints (all M100 Ed36 and M45 Ed3
  breakpoints), 26 February 2026. https://clsi.org/bit-toolkit/
- CLSI. M100 Ed35 sample pages (category names, tiers). https://clsi.org/media/fp0hqmu0/m100ed35e_sample.pdf
- CLSI. M100 Ed36 correction notice, Table 2H-1, 9 July 2026 (edition check).
- AMR R package 3.1.0 (CRAN, 2026-10-16), `clinical_breakpoints` (CLSI 2026 from WHONET) and `WHONET` datasets.
  https://cran.r-project.org/package=AMR
- Wisconsin State Laboratory of Hygiene. CLSI M100 update slides, 2023, 2024 (240416) and 2025.
  https://www.slh.wisc.edu/
- (Superseded on the desk) EUCAST breakpoint tables v16.1, 2026: the first version's source.
- Royal College of Pathologists. G158 _The communication of critical and unexpected pathology results_, version 2,
  May 2026, Appendix D (medical microbiology and virology). https://www.rcpath.org/asset/BB86B370-1545-4C5A-B5826A2C431934F5/
- Irish Society of Clinical Microbiologists. _Irish Guideline for the Investigation of Blood Culture Samples_,
  effective October 2021. https://assets.hse.ie/media/documents/ncr/irish-guideline-for-blood-cultures.pdf
- Indian Council of Medical Research. _Standard Operating Procedures, Bacteriology_, AMR Surveillance and Research
  Network, 2015. https://www.icmr.gov.in/icmrobject/custom_data/pdf/resource-guidelines/Standard_Operating_Procedures_Bacteriology_1stEdition.pdf
- ISO 15189:2022 (final draft text, ISO/FDIS 15189, via NATA), clauses 7.4.1.3, 7.4.1.4, 7.4.1.6.
  https://nata.com.au/files/2022/09/ISO_FDIS_15189_E.pdf
- Simner PJ et al. What's new in antibiograms? Updating CLSI M39 guidance with current trends. _J Clin Microbiol_
  2022;60(10):e02210-21. https://pmc.ncbi.nlm.nih.gov/articles/PMC9580356
- WHO. _Global Antimicrobial Resistance Surveillance System: Manual for Early Implementation_, 2015 (Table 2, 2.1.2);
  _GLASS manual for antimicrobial resistance surveillance in common bacteria causing human infection_, 2023.
  https://www.who.int/publications/i/item/9789240076600
- AMR R package, `WHONET` example dataset documentation. https://search.r-project.org/CRAN/refmans/AMR/html/WHONET.html
- Mugerwa I et al. Antimicrobial resistance situational analysis 2019–2020: design and performance for human health
  surveillance in Uganda. _Trop Med Infect Dis_ 2021;6(4):178. https://www.mdpi.com/2414-6366/6/4/178
- Uganda: Second antimicrobial resistance national action plan 2024/25–2028/29. WHO, 30 April 2025.
  https://www.who.int/publications/m/item/uganda-second-antimicrobial-resistance-national-action-plan-2024-25-2028-29
- Uganda: Antimicrobial resistance national action plan 2018–2023.
  https://who.int/publications/m/item/uganda-antimicrobial-resistance-national-action-plan-2018-2023
- CDC and CLSI M100 summaries on selective and cascade reporting (Wisconsin State Laboratory of Hygiene, CLSI 2025
  update slides). https://www.slh.wisc.edu/wp-content/uploads/2025/06/CLSI-2025.pdf
- MoH/UNHLS. _National Standard Test Menu, Techniques and Supplies List for Laboratories_, March 2017 (as read for
  the test-menu research).
