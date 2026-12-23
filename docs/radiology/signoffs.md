# Radiology workspace: owner/CSO design decisions (2026-12-17)

Design decisions taken by the owner/CSO in the radiology research session. These are design choices, not clinical content: no clinical number, threshold or list is signed here.

| #    | Decision                                    | Chosen                                                                                                                                     |
| ---- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| R-01 | Modalities in the first version             | All modalities the site lists (X-ray, ultrasound, CT, fluoroscopy, MRI, mammography, as each hospital offers)                              |
| R-02 | Who vets (justifies and protocols)          | A hospital setting; by default radiologists and registrars                                                                                 |
| R-03 | Pregnancy, ionising exams                   | Superseded in part by R-27. Prompt at request (D-EMR-12 unchanged); the radiographer must record the answer at the machine before starting |
| R-04 | Preliminary (registrar) reports             | Reach the doctor desk labelled Preliminary; a changed final needs fresh acknowledgement                                                    |
| R-05 | Critical/urgent findings list               | Draft from AoMRC/RCR 2022 (CRITICAL, CANCER, ADDITION) as pending_cso; nothing flags until signed                                          |
| R-06 | Contrast and MRI safety                     | Questions only (kidney function result and date, earlier reaction, metformin, MRI screening), shown to the radiologist; no thresholds      |
| R-07 | Payment before imaging                      | Hospital setting; emergency and immediate requests never held                                                                              |
| R-08 | Fail-safe for unacknowledged reports        | Requesting team's lane; the radiology lead sees all overdue reports hospital-wide                                                          |
| R-09 | Report view in the doctor desk              | Impression first; full report one click below, never truncated                                                                             |
| R-10 | Images                                      | Superseded by R-25. No PACS in v1; record where images are (film, CD, console, external study ID)                                          |
| R-11 | Point-of-care ultrasound by ward clinicians | Later phase, credentialed by role, restrictable per country                                                                                |
| R-12 | Overdue marking                             | Square Tag with word, no amber                                                                                                             |

Still open (not yet asked): which modalities Mulago and Kiruddu actually run and report now; the signed critical list and its time frames; the pregnancy age range (REF-PREG-AGE); who may verify a registrar's report; the contrast kidney-function rule.

## Critical findings (2026-12-17)

| #    | Decision                                    | Chosen                                                                                                           |
| ---- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| R-13 | CRITICAL alert category (AoMRC/RCR 2022)    | Adopted as written; reporter ticks it; red with icon and word, critical lane until acknowledged                  |
| R-14 | CANCER alert category                       | Adopted as written; square Tag with the word, not red; stays in the requesting team's results until acknowledged |
| R-15 | ADDITION alert category                     | Adopted as written; a flagged addendum or changed final needs fresh acknowledgement                              |
| R-16 | Who signs the findings list and time frames | The CSO together with the head of radiology, both names recorded                                                 |

Still pending: the 45-entry findings list (include / verbal call), the escalation time frames, the radiographer pre-report call.

## Open questions answered (2026-12-17)

| #    | Decision                              | Chosen                                                                                                                                                                            |
| ---- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-17 | Who verifies a registrar's report     | Any radiologist on the hospital's list; each hospital may narrow it per modality                                                                                                  |
| R-18 | Emergency/immediate before vetting    | Allowed (hospital setting, on by default); shown as "vetted after the exam"; vetting still recorded                                                                               |
| R-19 | Radiographer call before a report     | Allowed; recorded as a communication (who, whom, how, when, read-back), never as a report; a report must follow                                                                   |
| R-20 | Intern / clinical officer co-sign     | Amended by R-29 for emergencies. CT, MRI and fluoroscopy need the existing high-cost-imaging co-sign; X-ray, ultrasound, mammography do not (hospital setting)                    |
| R-21 | Addendum storage                      | New version, status `amended`, change kind `addendum`; FHIR projects `appended`                                                                                                   |
| R-22 | Mulago sample modalities              | X-ray, ultrasound, CT, MRI, fluoroscopy, mammography (sample data only)                                                                                                           |
| R-23 | Pregnancy age range for radiology     | Keep the already-signed REF-PREG-AGE (12 to 50, signed 2026-10-05); radiographers may still ask anyone outside it, recorded as asked. Correction: earlier notes called it pending |
| R-24 | Endoscopy, ECG, echo, EEG, spirometry | Not in the Imaging desk. Build the request→perform→report engine once; an Endoscopy desk reuses it later with its own checks (consent, sedation, fasting, histology link)         |

Sources read for R-23 (wider ranges, not adopted): SoR Inclusive pregnancy status guidelines (ISBN 978-1-909802-68-1), "asking all patients aged 12–55 (this age range can vary slightly to reflect the defined local risk range)"; UHB IR(ME)R Procedure 4 v3.0 (approved 28/06/2026), "Every individual between the ages of 11-55 years old"; RCR/HPA/CoR Protection of pregnant patients (2009), "females of childbearing age", no range.

## Decisions during the reading room prototype (2026-12-22)

| #    | Decision                                        | Chosen                                                                                                                                                                                            |
| ---- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-25 | Images                                          | Read inside Tether. Replaces R-10                                                                                                                                                                 |
| R-26 | A critical report when nobody answers the phone | Released at once, marked "Ward not yet told"; the call stays owed until someone is told and reads it back                                                                                         |
| R-27 | Pregnancy not known when a request is vetted    | Tether stops until someone asks for a test or writes why the scan can't wait; the reason is recorded and shown to the radiographer. Replaces the "prompts, never blocks" part of R-03 for vetting |
| R-28 | An implant found in the MRI room                | Decided 2026-12-23. The scan stops until a named radiologist decides. They may allow it by phone; the room records who decided, the device and why                                                |
| R-29 | Emergency CT asked for by an intern             | Decided 2026-12-23. Goes ahead before a senior co-signs, marked "Co-sign owed" until it is signed. Amends R-20                                                                                    |

Notes, not decisions: R-29 sets no time limit for the late co-sign. The question put was an intern's emergency CT; the prototype treats clinical officers and MRI the same way. R-28 does not say which devices are safe or under what conditions, and the MRI question list itself is still unsigned. R-27 changes imaging vetting only; D-EMR-12 elsewhere is left as it was. R-18 still lets an emergency be scanned before vetting. How images get from scanners into Tether, where they are stored, and what displays and approval are needed are not decided. The findings list and time frames are still unsigned (R-16).
