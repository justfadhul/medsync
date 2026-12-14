# Microbiology: how a working lab runs cultures

Research for the Tether Lab Desk's Microbiology page (`scripts/tether-kit/lab-micro*.ts(x)`), December 2026. The
desk is a demo: patients and values are invented. Every breakpoint the desk computes from is copied from one named
table, EUCAST v16.1, with its page. Anything a source does not give is the lab's own setting, and the desk says so.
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
  acknowledges it, as G158 asks; a nurse or ward phone is logged and the critical stays open.

## 2. Breakpoints

### The table used: EUCAST Clinical Breakpoint Tables v16.1

- _"The European Committee on Antimicrobial Susceptibility Testing. Breakpoint tables for interpretation of MICs and
  zone diameters. Version 16.1, 2026."_ Valid from 2026-06-24 (eucast.org). v16.0 was valid from 1 January 2026;
  v16.1 is the current version for the rest of 2026. Read in full from the PDF (123 pages) for the organisms the
  desk uses: Enterobacterales (PDF pp. 16–22), _Pseudomonas_ spp. (PDF pp. 23–27), _Staphylococcus_ spp. (PDF
  pp. 34–40) and _Streptococcus pneumoniae_ (PDF pp. 51–56). Page numbers here and on the desk are the PDF's own
  page count, not the printed footer.
- **Rules from the Notes sheet (PDF pp. 5–6), applied on the desk:**
  - Categories: **S** susceptible, standard dosing regimen; **I** susceptible, increased exposure; **R** resistant
    (note 6). I is everything between the S and R breakpoints (note 15). MIC: S if ≤ S, R if > R. Zone: S if ≥ S,
    R if < R.
  - **S ≤ 0.001 mg/L / S ≥ 50 mm** is an arbitrary off-scale breakpoint: wild type is I, and S is never reported
    (note 13).
  - **Breakpoints in brackets** are ECOFF-based: isolates with resistance can be reported R; "Reporting S or I should
    be avoided and if considered necessary, there should be a comment" (note 12). The desk never releases a
    bracketed S or I by default.
  - **"-"** means unsuitable; report R without testing (note 8). **"IE"** means insufficient evidence; follow "When
    there are no breakpoints" (note 9). **"Note"** means no breakpoint for that method. The desk shows all three as
    **No breakpoint set**, and the technologist chooses S, I or R by hand with a reason.
  - **ATU**, the area of technical uncertainty, is flagged when a result falls in it (note 14).
  - **Screening tests** (cefoxitin for _S. aureus_, oxacillin for _S. pneumoniae_, pefloxacin for _Salmonella_)
    give negative or positive, not a category for the screening agent (note 10).
  - **Indications**: meningitis breakpoints for CSF; "infections originating from the urinary tract" for urine where
    the table has them; "uncomplicated UTI only" agents (nitrofurantoin, fosfomycin oral) are offered only on urine
    and labelled.
- **The values copied** are in `lab-micro-data.ts` (`BREAKPOINTS`), one row per organism group, agent and indication,
  each with its page. Examples: Enterobacterales ceftriaxone (indications other than meningitis) MIC S ≤ 1, R > 2;
  30 µg disk S ≥ 27, R < 24 (PDF p. 18). _S. aureus_ cefoxitin screen 30 µg S ≥ 22, R < 22 (PDF p. 36).
  _P. aeruginosa_ gentamicin IE (PDF p. 25). _Salmonella_ ciprofloxacin MIC S ≤ 0.06, R > 0.06, disk "Note A": use
  the pefloxacin 5 µg screen, S ≥ 24, R < 24 (PDF p. 19). Enterobacterales chloramphenicol "Note 1": no breakpoint
  (PDF p. 22).
- **Uganda uses CLSI.** The national network performs AST "following the CLSI guidelines" (Mugerwa et al., 2021).
  CLSI M100 is a paid document that could not be opened here, so the desk carries EUCAST v16.1 and names it on every
  result. **Owner decision:** keep EUCAST, or license CLSI M100 and copy its tables the same way. Do not mix the two
  on one isolate.

### Selective and cascade reporting

- **Selective reporting** withholds results on criteria unrelated to the susceptibility data (organism, site,
  patient); **cascade reporting** releases broader agents only when the isolate is resistant to the narrower ones
  (CDC / CLSI M100 summaries; M100 Ed33 tiers: Tier 2 "may be reported following cascade reporting rules established
  at each institution", Tier 3 "should only be reported following cascade reporting rules").
- The rules are the institution's. The desk ships a **sample rule, not signed**: first-line agents are reported;
  carbapenems, piperacillin-tazobactam, cefepime and amikacin are reported for an Enterobacterales isolate only when
  it is resistant to ceftriaxone; nitrofurantoin only on urine; bracketed S or I never by default. The technologist
  can change what is released per antibiotic, and the change is audited.

## 3. Surveillance

- **WHONET** (WHO Collaborating Centre, free) holds isolate-level data: identification number, specimen number,
  organism, sex, age, location, specimen date, specimen type, isolate number, ESBL, carbapenemase, MRSA screening
  test, inducible clindamycin resistance, comment, and one column per antibiotic and method (`AMP_ND10`, `CIP_EE`
  in its example data; AMR R package `WHONET` dataset). The desk's CSV uses these headers. The antibiotic column
  names follow the same pattern with E for EUCAST, D for disk, M for MIC and the disk content (`CRO_ED30`,
  `CIP_EM`); **this reading of the pattern is ours and unverified: check it in WHONET's BacLink before import.**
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
  de-duplicates by first isolate per patient per species, and shows %S with I counted separately.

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
- Media, stains and AST are quality controlled with reference strains of stable, documented characteristics. Each
  EUCAST table names its QC strain (_E. coli_ ATCC 25922 for Enterobacterales, _S. aureus_ ATCC 29213,
  _S. pneumoniae_ ATCC 49619). Media and AST QC are out of scope for this page; the Quality page holds QC.
- Verification of microbiology methods, AST included, before routine use: a 2024 practical guide interprets
  ISO 15189:2022 for this (PubMed 38977077; read as an abstract only).

## 6. Left unset, and why

- **Urine colony-count significance** and **sputum rejection**: the desk records the words, it does not decide.
  Thresholds are the lab's to sign (ICMR gives guides, not Ugandan policy).
- **Antibiogram** percentages come from invented isolates and say so.
- **Cascade rules** are a sample and say so; the lab and the medicines and therapeutics committee set them.
- **Response times** for micro criticals: none set; the Criticals page's rule (none signed, no automatic escalation)
  stands.
- **Expert rules and expected phenotypes** (e.g. _Klebsiella_ intrinsically resistant to ampicillin) are not
  applied; EUCAST publishes them separately.

## Sources

- EUCAST. Breakpoint tables for interpretation of MICs and zone diameters, version 16.1, valid from 2026-06-24.
  https://www.eucast.org/clinical_breakpoints/ (PDF `v_16.1_Breakpoint_Tables.pdf`, read in full for the four groups).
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
