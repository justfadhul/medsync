# Blood transfusion: how a hospital transfusion laboratory works

Research for the Tether Lab Desk's Blood transfusion page (`scripts/tether-kit/lab-transfusion*.ts(x)`), December 2026. The focus is a public regional referral hospital in Uganda that draws its blood from a Uganda Blood
Transfusion Service (UBTS) regional blood bank. A number or timing rule appears here only where a named source
gives it; the desk shows each one as **sample, not CSO-signed**. Anything else on the desk is **the lab's own
setting**. The page records laboratory work only: it gives no dose, no transfusion trigger and no threshold.

## 1. Where the blood comes from (Uganda)

- **UBTS** is the national body for blood safety. It collects, tests and processes blood centrally and supplies
  public and private hospitals through **regional blood banks** (Okello et al. 2022; Leiden thesis summary;
  CDC success stories). Sources disagree on how many regional banks exist and which: a Daily Monitor report names
  Arua, Mbale, Gulu, Lira, Nakasero, Masaka, Mbarara and Fort Portal; a donor profile names Arua, Fort Portal,
  Gulu, Kitovu, Mbale, Mbarara and Nakasero; the FY2026/27 budget papers refer to ten. The desk therefore names
  **one invented regional bank** and does not list the real roster.
- Every donated unit is tested for **HIV, hepatitis B, hepatitis C and syphilis**, and is issued to the hospital
  only when all markers are negative; nucleic acid testing has recently been added at UBTS (Okello et al. 2022).
  The hospital lab does **not** repeat infection screening; it receives units already released.
- **Whole blood** is the main product in sub-Saharan Africa. In the Kampala study units were in **CPDA-1** and
  **not leucoreduced** (Okello et al. 2022). Red cell concentrates, plasma and platelets exist but are scarcer;
  the desk carries all four so the compatibility rules can be shown.
- Supply is short: hospital blood banks often issue blood as soon as stock arrives (Okello et al. 2022). Low stock
  per group is therefore the figure the bench watches most.
- **Pre-transfusion testing in practice** at two Kampala hospitals: recipient **ABO and RhD typing and a room
  temperature immediate spin crossmatch, by the tile method**; no antibody screen is mentioned (Okello et al.
  2022). The desk makes the antibody screen **optional ("where available")** and the crossmatch method a choice
  (immediate spin or full IAT).
- **Haemovigilance**: "There is no active haemovigilance system in Uganda" (Okello et al. 2022). Ugandan studies
  report that many hospitals have no hospital transfusion committee (Mulago study, PMC2920473; Moyo audit) and
  UBTS has planned setting them up (BFP 2014/15). The desk keeps its own reaction register for the committee and
  marks reports as "for the hospital transfusion committee"; it names no national form because none was found.
- No current Uganda MoH national transfusion guideline was found online (a 2007 Mulago study says the guidelines
  then in use dated from 1989). Where Uganda is silent, the desk follows **WHO, The Clinical Use of Blood
  (WHO/BTS/99.2, 2001)** and the **BSH (BCSH) guideline for pre-transfusion compatibility procedures (Milkins et
  al., Transfusion Medicine 2013;23:3–35)**, both read in full for this work.

## 2. The request and the sample

- **The request form** must identify the patient uniquely, say the type and number of units, and when and where
  they are needed; it carries family name, given name, hospital number, date of birth, sex, ward, known group,
  diagnosis and reason, antibodies, previous transfusions, reactions and pregnancies, and the doctor's printed name
  and signature. "This blood request form will not be accepted if it is not signed or any section is left blank"
  (WHO 2001, figure 6.4). Requests are either **group, screen and hold** ("group and save", "type and screen") or
  **provide product** (crossmatch) (WHO 2001, figure 6.4 and p. 111).
- **Sample label** (WHO 2001, figure 6.5): given and family name, date of birth, hospital number, ward, date and
  the signature of the person who took it; labelled **at the bedside at the time of sampling**, never pre-labelled.
- **Mismatch**: "The blood bank should not accept requests for blood unless all the patient's details on the blood
  sample match those on the blood request form. If the details do not match, they should request a new sample and
  request form" (WHO 2001, p. 106). The desk's sample check has three ticks (label matches the form; two
  identifiers present; signed and dated) and **rejects** the sample if any fails.
- **Two-sample (group-check) rule**: "Unless secure electronic patient identification systems are in place, a
  second sample should be requested for confirmation of the ABO group of a first time patient prior to
  transfusion, where this does not impede the delivery of urgent red cells or other components" (BSH 2012,
  7.2.1). SHOT Bite 10 (2018): issue only if the two samples match, unless it is an emergency; the two samples
  must be **taken separately in time**, ideally by different people; FFP and platelets need two groups too; some
  local policies issue only group O until the group-check sample is in. The desk: a patient with **no historical
  group** needs a second, separately taken sample before **non-emergency** issue; an emergency issues group O.
- **Historical group**: the ABO and D group must be checked against any previous result; a discrepancy needs a new
  sample tested at once, and group O is given meanwhile if transfusion cannot wait (BSH 2012, 4.6.2–4.6.3).
- **Sample age** (BSH 2012, 3.7.2): blood collected **no more than 3 days** before the transfusion when the
  patient was **transfused or pregnant in the last 3 months**, or this is unknown; otherwise valid up to
  **3 months**. Chronically transfused patients without antibodies may be allowed up to 7 days by formal deviation
  (3.7.3). WHO 2001 (figure 6.5) asks for a new sample for further red cells after a transfusion completed more than
  24 hours earlier. The desk computes "valid until" from the BSH rule and the answer on the form.
- **Retention**: keep the pre-transfusion sample **at least 3 days after transfusion** so the ABO group can be
  repeated after an acute reaction (BSH 2012, 3.9.2).

## 3. Grouping, screening and crossmatching

- **Full ABO group** = forward group with anti-A and anti-B, and a reverse group with A1 and B reagent cells; a
  full group on every first-time patient (except neonates) (BSH 2012, 4.3.1). The reverse group is "a valuable
  in-built check of the forward group" (4.1.3).
- **Expected reverse reactions** follow from the naturally occurring antibodies: group A has anti-B, group B has
  anti-A, group O has both, AB has neither (WHO 2001, p. 109). So: A = anti-A +, anti-B −, A1 cells −, B cells +;
  B = −, +, +, −; O = −, −, +, +; AB = +, +, −, −. Any other pattern is a **grouping discrepancy**.
- **D typing** without secure automation: test in **duplicate** (same reagent twice or two IgM monoclonal anti-D);
  weak or discrepant D in a woman of childbearing potential: treat as D negative and refer (BSH 2012, 4.3.2,
  4.8.4, figure 1).
- **Anomalies** (mixed field, cold alloantibodies, A/B variants, weak D) are resolved **before** red cells or other
  cellular components are provided unless that seriously compromises care; if transfusion is needed first, give
  **group O red cells** (BSH 2012, 4.7–4.8, 7.7.4). The desk blocks group-specific issue while a discrepancy is
  open and asks for a written resolution.
- **Antibody screen**: tests the patient's serum for IgG red cell antibodies active at 37 °C (WHO 2001, p. 111).
  In an emergency blood may be issued without it, with a retrospective screen; a crossmatch is not a substitute for
  a screen (BSH 2012, 8.5.1).
- **Crossmatch**: the **IAT crossmatch** is the default without validated IT (BSH 2012, 7.3.2) and is required
  when the screen is positive or a clinically significant antibody is known (7.3.3). The **immediate (saline)
  spin** crossmatch is a rapid check for ABO incompatibility only; it "does not detect incompatibility due to IgG
  antibodies" and is not a substitute for the IAT (7.4.1–7.4.3). The desk lets the bench choose immediate spin
  only when the screen is negative or not done and no antibody is known, and records which method was used.
- **Electronic issue** needs fully automated, barcoded grouping and screening interfaced to the LIMS, a negative
  current screen, a group identical to the historical record and no known antibody (BSH 2012, 7.5.5–7.5.6). A
  manual tile-method lab does not meet this, so the desk shows electronic issue as **not used** and says why.
- **Reservation**: crossmatched units are typically reserved for a **maximum of 48 hours** after the time they were
  requested (WHO 2001, p. 108). Locally defined reservation times, as short as possible (BSH 2012, 9.2). The desk
  shows "Reserved until" and returns units to stock after that.

## 4. Compatibility rules (the desk's rule table)

| Component              | Patient O                                                                                               | Patient A | Patient B | Patient AB  | Source                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------- | --------- | --------- | ----------- | ------------------------------- |
| Red cells, whole blood | O                                                                                                       | A, O      | B, O      | AB, A, B, O | WHO 2001 fig. 6.6; BSH 2012 7.7 |
| Plasma                 | O, A, B, AB                                                                                             | A, AB     | B, AB     | AB          | WHO 2001 fig. 6.7               |
| Platelets              | ABO-identical first; others acceptable to reduce wastage (group O to non-O only if high-titre negative) |           |           |             | BSH 2016 platelet guideline     |

- **Red cells**: the same ABO group whenever possible; if not, group O for A or B patients; for AB patients, A or
  B before O (BSH 2012, 7.7.1–7.7.3). Non-identical but compatible units are allowed with an alert (7.6.3) and the
  difference is printed on the compatibility tag (7.21.3). WHO 2001 notes red cell concentrates are preferable when
  non-group-specific blood is given. **Whole blood carries plasma**, so the desk issues whole blood **ABO
  identical only** and offers group O red cell concentrate as the non-identical choice. (WHO's red cell table is
  for "red cell components"; restricting whole blood to identical is the desk's reading, marked as such.)
- **RhD**: D negative red cells always for D negative women of childbearing potential (under 51), D negative
  patients under 18, anyone with immune anti-D, and transfusion-dependent D negative adults. D positive red cells
  may be selected for D negative women over 50 and adult men (BSH 2012, 7.8). The desk flags D positive units for
  a D negative patient: **blocked** for the always-negative groups, **allowed with a recorded reason** otherwise.
- **Platelets**: RhD negative girls and women of childbearing potential should receive RhD negative platelets; if
  unavailable, RhD positive can be given with anti-D prophylaxis (BSH 2016). The desk records the prophylaxis need
  as a word for the clinician; it gives no dose.
- **Emergency group O**: group O red cells when the ABO group is not yet established (BSH 2012, 8.6.2). Which O:
  O D negative for females of childbearing potential (≤ 50) and children; O D positive for females over 50 and
  adult males (Victoria Department of Health, 2025; BSH 2012, 7.8 and 8.6.3; WHO 2001: "group O (and possibly
  Rhesus negative)"). Uncrossmatched issue must be stated on the compatibility label (WHO 2001, p. 108; BSH 2012,
  7.21.4), authorised under a written protocol naming who may authorise it (BSH 2012, 8.2.1), followed by a
  retrospective group, screen and crossmatch on the pre-transfusion sample (8.5.1, 8.1.4).

## 5. Storage, issue and the time out of the fridge

- **Red cells and whole blood**: **+2 °C to +6 °C** in a blood bank refrigerator, never frozen (WHO 2001, p. 113).
  Shelf life in CPDA-1 **35 days** (WHO 2001, section 5).
- **Platelets**: **20 °C to 24 °C on an agitator**, never refrigerated; shelf life **3 or 5 days** by bag type
  (WHO 2001, p. 113).
- **Fresh frozen plasma**: **–25 °C or colder**, up to **1 year**; thawed at +30 to +37 °C; infuse within
  **30 minutes** of thawing, or keep at 2–6 °C and transfuse within **24 hours** (WHO 2001, pp. 113–114).
- **Time out of the fridge**: "Red cells and whole blood should be infused within 30 minutes of removal from
  refrigeration"; units out of correct storage for **more than 30 minutes should never be returned** to the
  refrigerator for later use; complete the transfusion **within 4 hours** of starting (WHO 2001, pp. 113, 120,
  figure 6.9 summary table). BSH (Robinson et al. 2018) and the UK Red Book use "within 4 hours of removal from
  controlled storage" and allow some excursions with quarantine; the desk follows WHO (30 minutes to return, 4
  hours to complete) and cites it.
- **Issue**: record the **time of issue**; the collector brings written patient identification and checks family
  and given name, hospital number, ward and ABO/RhD on the compatibility label against it, and signs the blood
  collection register (WHO 2001, figure 6.8). The compatibility tag carries last and first name, date of birth,
  patient number, ward, patient ABO and D, donation number, component and donor ABO and D (BSH 2012, 7.21.2).
- **Visual inspection** at selection and labelling: leaks, discolouration, haemolysis, clots; do not use and tell
  the supplying blood centre (BSH 2012, 7.22).
- **Fridge temperature** in clinical areas recorded **every four hours** (WHO 2001, p. 114).
- **Traceability**: every transfused component must be documented as transfused (BSH 2012, 9.1); the desk follows
  each unit from receipt (regional bank, donation number) to issue, transfusion or return (vein to vein).

## 6. Transfusion reactions and haemovigilance

- **Report** every acute reaction except mild hypersensitivity (category 1) to the doctor and the blood bank;
  record the type, the time after starting, and the volume, type and pack numbers; send **post-transfusion samples**
  (clotted and EDTA) for FBC, coagulation screen, **DAT**, urea, creatinine and electrolytes; a **blood culture**;
  the **blood unit and giving set**; the first urine; complete a **transfusion reaction report form** (WHO 2001,
  figure 7.3).
- **Lab investigation** of a suspected haemolytic reaction looks for group mismatches and atypical antibodies
  (BSH 2012, 9.3): repeat ABO/D on the pre- and post-transfusion samples, DAT, re-check of the bag.
- **Categories** (ISBT 2011, TRALI corrected 2013): acute and delayed haemolytic, delayed serologic, febrile
  non-haemolytic, allergic, TRALI, TACO, transfusion-associated dyspnoea, hypotensive, post-transfusion purpura,
  TA-GvHD, other. **Severity** grades 1 non-severe, 2 severe, 3 life-threatening, 4 death. **Imputability**:
  definite, probable, possible, unlikely, excluded. These are surveillance definitions, not diagnostic criteria.
- **Hospital transfusion committee** (WHO 2001, 15.3): monitors supply, sets procedures and the blood ordering
  schedule, coordinates training, monitors usage, and **reviews severe adverse effects and errors**. Members:
  prescribing specialties, the blood bank officer and a supplying-service representative, pharmacy/supplies, the
  senior nurse.

## 7. What the desk does with each

| Need                                                          | On the desk                                                                           |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Group and save vs crossmatch, urgency, ward, component, units | Requests board, filter chips and sortable columns                                     |
| Sample check, reject on mismatch                              | Request card: three ticks; a fail rejects with the reason                             |
| Two-sample rule (BSH 2012 7.2.1)                              | "Group check needed" until a second, separately taken sample matches                  |
| Forward and reverse group, D in duplicate                     | Reaction grid; the group is computed; a mismatch is "Discrepancy" and blocks issue    |
| Antibody screen where available                               | Negative, positive or not done; positive forces IAT                                   |
| Crossmatch method                                             | Immediate spin or IAT per unit, compatible or incompatible                            |
| Compatibility rule table                                      | `lab-transfusion-rules.ts`, every rule with its source                                |
| Issue with collector and time; 30 min / 4 h                   | Issue dialog; issued units show "Back by" and "Complete by"                           |
| Inventory by component and group, expiry, fridge              | Inventory view; low stock per group (the lab's own level) and near expiry             |
| Receive from the regional bank, return or discard             | Receive and Return/discard dialogs, each with a reason                                |
| Emergency group O                                             | Emergency dialog: who authorised, which O by the cited rule, retrospective tests owed |
| Reactions                                                     | Report form with signs, actions, bag returned, investigation; a haemovigilance list   |

**Left unset**: low-stock levels per group and the near-expiry window are **the lab's own settings** (no source
gives them); no reservation time other than WHO's 48-hour maximum; no Ugandan reaction form or national
haemovigilance route (none found); the real UBTS regional bank roster (sources disagree).

## 8. Sources

- WHO. _The Clinical Use of Blood_ (WHO/BTS/99.2), Geneva 2001. Sections 5, 6, 7, 15. Read in full from WHO IRIS:
  https://www.who.int/publications/i/item/WHO-BTS-99.2
- Milkins C, Berryman J, Cantwell C, et al., for the BCSH. Guidelines for pre-transfusion compatibility procedures
  in blood transfusion laboratories. _Transfusion Medicine_ 2013;23:3–35. Read in full:
  https://www.thebloodproject.com/wp-content/uploads/2022/07/ANTIBODY_SCREEN_GUIDELINES.pdf ; BSH page:
  https://b-s-h.org.uk/guidelines/guidelines/pre-transfusion-compatibility-procedures-in-blood-transfusion-laboratories
- SHOT. _SHOT Bite No 10: Why two samples?_ June 2018. https://www.isbtweb.org/asset/3EB8FBE3-E3F0-4BA9-80D6A47CA24E3A2B
- Estcourt LJ, Birchall J, Allard S, et al., for the BCSH. Guidelines for the use of platelet transfusions. _Br J
  Haematol_ 2017;176:365–394 (accepted 2016). https://ora.ox.ac.uk/objects/uuid:8fe1c0fe-5df0-448f-9199-6b53d5d65cd5
- Okello CD, Shih AW, Angucia B, et al. Mortality and its associated factors in transfused patients at a tertiary
  hospital in Uganda. _PLoS One_ 2022;17(9):e0275126. https://pmc.ncbi.nlm.nih.gov/articles/PMC9499229
- ISBT Working Party on Haemovigilance. Proposed standard definitions for surveillance of non infectious adverse
  transfusion reactions, July 2011 (TRALI corrected June 2013).
  https://www.isbtweb.org/resources/toolkits/hv-tools/haemovigilance-in-clinical-transfusion/patient-adverse-events/standardized-definitions.html
- Victoria Department of Health. Emergency use of group O red blood cells and clinical plasma (updated 29 September
  2025). https://www.health.vic.gov.au/patient-care/emergency-use-of-group-o-red-blood-cell
- Robinson S, et al., for the BSH. The administration of blood components. _Transfusion Medicine_ 2018;28:3–21
  (cited through SHOT 2024 and NHS Lothian policy; not read in full).
- Uganda context: CDC, Improving blood safety in Uganda
  (https://www.cdc.gov/globalhivtb/who-we-are/success-stories/success-story-pages/blood-safety.html); Daily
  Monitor, Referral hospitals continue to battle shortage of blood
  (https://www.monitor.co.ug/uganda/special-reports/referral-hospitals-continue-to-battle-shortage-of-blood-1768672);
  Uganda budget papers for UBTS (https://budget.finance.go.ug); Mulago transfusion study, PMC2920473
  (https://pmc.ncbi.nlm.nih.gov/articles/PMC2920473).
