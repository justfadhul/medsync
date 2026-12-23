# Imaging desk, version 1: specification

Drafted 2026-12-17 for the owner/CSO. Research-session output: nothing built, committed or pushed. Built on decisions R-01 to R-16 (`signoffs.md`) and the critical-findings draft (`critical-findings-draft.md`). All clinical content is **not CSO-signed** unless a decision number says otherwise; all names, rooms, machines and patients in a prototype are **sample**.

## 1. Goal and shape

One radiology workspace ("Imaging desk") built the way the lab desk is, plus an imaging request form and an imaging result card in the doctor desk. Request → vet → (book) → arrive and check → perform → report → verify → acknowledge works end to end **without a PACS** (R-10). All modalities the hospital lists are in scope (R-01): X-ray, ultrasound, CT, fluoroscopy, MRI, mammography.

Country-neutral: everything site-specific is a hospital setting (§8). Mulago is the first configuration.

**Phase 1 is a prototype** in `scripts/tether-kit/` (sample data, role switch under Demo), as the lab and pharmacy desks were. Phase 2 wires it to the EMR (`lib/emr`), behind a flag, with an ADR set and any migration owner-applied.

## 2. Roles

| Role                 | Cadre (existing)                                                                                                                                                                     | Does in v1                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Requesting clinician | doctor cadres; intern and clinical officer need the existing high-cost-imaging co-sign for CT, MRI and fluoroscopy only (R-20); an emergency goes ahead with the co-sign owed (R-29) | Requests, answers returned requests, reads and acknowledges reports                 |
| Radiographer         | RADIOGRAPHER                                                                                                                                                                         | Arrival, pause and check, performs, records the exam, raises an urgent-finding call |
| Registrar            | doctor cadre with a radiology posting (hospital setting)                                                                                                                             | Vets (R-02 default), writes preliminary reports                                     |
| Radiologist          | doctor cadre, radiology                                                                                                                                                              | Vets, reports, verifies, addenda, alerts                                            |
| Booking / reception  | reception                                                                                                                                                                            | Books, arrival, payment state, did not attend                                       |
| Radiology lead       | radiologist with lead role                                                                                                                                                           | Everything above plus the lead view, downtime, reassignment                         |

Who may vet and who may report or verify each modality are hospital settings (R-02); defaults: radiologist and registrar vet; any radiologist on the hospital's list verifies (R-17).

## 3. Surfaces

### 3.1 Request form (doctor desk; opened from the plan step's "Order imaging and ECG" and from the desk)

Four numbered parts, as `lab-request.tsx`, with "what radiology will receive" on the right.

1. **Patient**: identity band (FAMILY, Given · DOB (age) · sex · identifier), location, mobility (walks / wheelchair / trolley / bed / portable needed), isolation.
2. **Exam**: modality → exam from the hospital's imaging menu → body part → **side** (left / right / both / not applicable; required where the exam has a side). Contrast asked for (yes / no / radiologist to decide). Availability shown, not hidden: machine down, hours, fee, "not offered here: refer out".
3. **Clinical details**: clinical question (required, free text); relevant history; earlier imaging (Tether's own list plus "outside imaging, describe"). Then the checks:
   - **Pregnancy** (ionising exams, within the signed REF-PREG-AGE range, 12 to 50, R-23): pregnant / not pregnant / not known, with how it was established. Prompts at request, never blocks (D-EMR-12, R-03). At vetting, "not known" stops until someone asks for a test or writes a reason (R-27).
   - **Contrast questions** (only when contrast is yes or radiologist to decide; R-06): latest kidney function result, shown with its value, unit and date from the chart or "Not recorded"; earlier contrast reaction (yes / no / not known, with what happened); taking metformin (from the medicines list, confirmed). **No thresholds; nothing is judged.**
   - **MRI screening** (MRI only): implanted devices, metal, earlier surgery, claustrophobia, as questions; the radiographer confirms at arrival.
4. **Requester and urgency**: urgency (routine / urgent / immediate / emergency, existing `ORDER_PRIORITIES`, definitions shown as proposed); **contact for urgent findings, including out of hours (required)**; co-sign where the cadre rule needs it.

Send places the order (existing `encounter_orders`, kind `imaging`). Warnings: duplicate exam today, same exam recently (shown with date; no interval set), machine down. Print: a paper request for downtime.

### 3.2 Imaging desk: Today and Needs you

As `lab-today.tsx`: shift line, the one next thing, figures that open their lists (to vet, booked today, waiting, to report, to verify, alerts to call, unacknowledged), rooms and machines, who is on.

### 3.3 Vetting queue (radiologist, registrar)

Left: queue, emergency and immediate first, then by age. Middle: the request in full, earlier imaging and reports for the patient, the pregnancy, contrast and screening answers. Actions:

- **Accept**: sets protocol (free text plus contrast yes/no), may change the exam (shows what was asked and what was accepted), may change priority. Records **the justifying practitioner** and time (GSR Part 3 §3.151; Uganda AER 2012 reg 46–47).
- **Return to requester**: a required question; the order shows "Returned: more information needed" in the doctor desk and Needs you; the answer brings it back to the queue.
- **Decline**: required reason; the requester sees it and must acknowledge.

Emergency and immediate requests may be performed before vetting (R-18, hospital setting, on by default); vetting is then recorded afterwards and shown as "vetted after the exam".

### 3.4 Booking and arrival (reception)

Day list by room. Book a slot (or "walk-in today"), prep instructions as hospital text (no clinical content authored by Tether), payment state (R-07: a hospital setting; emergency and immediate are never held), transport requested for ward patients. Mark arrived (two identifiers checked), did not attend, rebook, move off a machine that is down.

### 3.5 Acquisition (radiographer)

Today's list by room, urgent first. Opening a patient shows the identity band and the accepted exam and protocol.

- **Pause and check** (all required before Start): right patient (two identifiers, said back), right exam and **side**, previous imaging looked at, **pregnancy recorded at the machine** (R-03; for ionising exams within the age range; "not known" needs the radiographer's action recorded, which is a hospital procedure, not a Tether rule), contrast questions reviewed (if contrast), MRI screening confirmed (if MRI).
- **Start → Performed** or **Incomplete** (required reason) or **Abandoned**.
- **Exam record**: room and machine; start and end; exposures count; fluoroscopy time; dose figure and its unit as the machine shows it (optional, typed, never converted); contrast given (agent, amount as typed with unit, route, batch, who gave it; never defaulted); reaction during the exam (free text); **repeats with reason**; where the images are: film / CD / machine console / external study ID.
- **Urgent finding seen**: a radiographer may call the requester before any report (R-19). Recorded as a communication (who, whom, how, when, read-back), never as a report.

### 3.6 Reporting (registrar, radiologist)

List: performed, not reported, by priority then age; and preliminary, not verified. Left: request, clinical question, earlier reports. Middle, the report in fixed sections:

1. Clinical information (prefilled from the request, editable)
2. Technique (prefilled from the exam record: contrast and protocol)
3. Comparison
4. Findings
5. Impression / conclusion (required)

Right: alerts and release checks.

- Save draft (not visible outside radiology).
- **Issue preliminary** (registrar or radiologist): reaches the doctor desk labelled Preliminary (R-04).
- **Verify (final)** (radiologist): the verifier's name and role on the report. If the final changes the preliminary's meaning, the reporter ticks ADDITION.
- **Addendum** (after final): a new version; if it may change management, tick ADDITION (R-15).
- **Alerts** (R-13 to R-15): tick CRITICAL and/or CANCER and/or ADDITION; Tether never infers one from the text. A CRITICAL finding chosen from the signed list (once signed) that requires a call cannot be released until the communication record exists. Until the list is signed, CRITICAL is a tick with a free-text finding and no list.
- **Type in an outside report** (paper, CD, teleradiology): who wrote it, where, when; a second person checks the typing before release (the lab downtime paper gate).

### 3.7 Doctor desk Results card (R-09)

Per exam: exam and side · status word · **impression first**, full report one click below (never truncated) · alert word (CRITICAL red with icon; CANCER, ADDITION square Tag) · reporter and verifier · where the images are · when. Acknowledge per version (seen / acted / forwarded, existing `AckAction`). Status words in §5. The card must show "Scanned — report pending" with the scan time.

### 3.8 Lead view (R-08, R-12)

- Backlog: performed and unreported, by modality and age band.
- Turnaround: request→vetted, vetted→performed, performed→preliminary, performed→final, final→acknowledged; medians by modality and priority. **No targets until signed**; overdue is a square Tag "Overdue 3 h" against a signed target only.
- **Unacknowledged reports, hospital-wide** (the fail-safe; owned by the requesting team, R-08), alerts first.
- Machines: up / limited / down, downtime days this month; repeats by reason; did not attend.
- Reassign reporting; export the register (date, patient, exam, requester, performed by, reported by) and monthly counts.

### 3.9 Machines and downtime (thin in v1)

List of rooms and machines from setup; declare down / limited / up with reason; a down machine shows on the request form and booking. Paper request form print; paper reports typed in through §3.6.

## 4. Data

### Request (extends `encounter_orders`, kind `imaging`)

patient, encounter, requester (user, cadre), co-signer, modality, exam code (hospital imaging menu), body part, side, contrast asked, clinical question, history, earlier imaging (links / text), pregnancy answer (value, how established, who, when), contrast answers (kidney result reference, reaction, metformin), MRI screening answers, mobility, isolation, urgency, urgent contact (in hours / out of hours), payment state.

### Vetting (new event on the order)

decision (accepted / returned / declined), justifying practitioner, time, protocol text, contrast decision, exam changed from → to, priority changed, reason / question, after-exam flag.

### Booking and arrival (events)

slot, room, booked by; arrived at, identifiers checked by; did not attend; rebooked.

### Exam performed (new: one per performed procedure step)

order, room, machine, radiographer(s), check answers (each with who and when), started, ended, outcome (performed / incomplete / abandoned + reason), exposures, fluoroscopy time, dose value + unit as shown, contrast (agent, amount + unit, route, batch, given by), reaction text, repeats (count, reasons), images location (kind + text or study ID), accession number (hospital's own, may be handwritten).

### Report version (existing `diagnostic_reports`)

order, exam performed, version, status, sections (5 text fields, encrypted as notes are), author (role), verifier (role), alerts (CRITICAL / CANCER / ADDITION), critical finding (signed list entry or free text), outside report source, typed by and checked by.

**Addendum (R-21):** `ReportStatus` has no `appended`; an addendum is a new version with status `amended` and a change kind `addendum`, which keeps ADR 0136's re-acknowledgement rule and maps to FHIR `appended`.

### Communication (existing `critical_result_communications`)

reused for CRITICAL calls and the radiographer's pre-report call.

## 5. Statuses (what each person sees)

| Order state                             | Doctor desk word                            | Radiology word     |
| --------------------------------------- | ------------------------------------------- | ------------------ |
| active, not vetted                      | Requested                                   | To vet             |
| returned                                | Returned: more information needed           | Returned           |
| declined                                | Declined: see reason                        | Declined           |
| vetted                                  | Accepted                                    | To book            |
| booked                                  | Booked for 18 Dec, 09:30                    | Booked             |
| arrived                                 | Arrived in radiology                        | Waiting            |
| in progress                             | Being scanned                               | In the room        |
| performed, no report                    | **Scanned — report pending**                | To report          |
| incomplete / abandoned / did not attend | as words, with reason                       | as words           |
| preliminary                             | Preliminary report                          | To verify          |
| final                                   | Report available — awaiting acknowledgement | Reported           |
| amended / addendum                      | Amended — acknowledge again                 | Reported (amended) |
| acknowledged                            | Acknowledged (seen / acted / forwarded)     | Acknowledged       |
| cancelled                               | Cancelled                                   | Cancelled          |

`OrderStatus` gains `vetted`, `returned`, `declined`, `booked`, `arrived` (or these live as events under `active`, decided in the build ADR); `orderStatusText` becomes kind-aware (today `in_progress` reads "Received by the laboratory").

FHIR (ADR 0138 projection): ServiceRequest (status active / on-hold for returned / revoked for declined / completed), ImagingStudy only when a study ID exists, DiagnosticReport category RAD with preliminary / final / amended.

## 6. Mirrors the lab desk

Desk frame, Today, Needs you, role switch, lead-only actions with the stated reason; request form layout; versioned reports and acknowledgement; critical lane and communication record; machines and downtime; paper forms with a second check; register export.

## 7. Safety rules (checklist for build and review)

1. Identity band on every single-patient view; two identifiers on every row and confirmation.
2. Side is never defaulted and is shown wherever the exam is shown.
3. Pregnancy: prompted at request, recorded at the machine before Start (R-03); "not known" is a stated state, and it stops vetting until someone asks for a test or writes a reason (R-27).
4. Contrast and MRI: questions shown to the radiologist and radiographer, with dates and units; no thresholds, no judgement (R-06). An implant found in the MRI room stops the scan until a named radiologist decides, by phone if needed; who, the device and why are recorded (R-28).
5. No dose, contrast amount or count defaulted, rounded or converted.
6. Nothing flagged critical except by the reporter's tick; findings list and time frames pending (R-16).
7. Red only for CRITICAL, with icon and word; workflow states are square Tags; overdue is a Tag with words (R-12).
8. Draft vs preliminary vs final always visible; nothing says sent before the server accepted it.
9. A report is never truncated; impression first, full text one click away (R-09).
10. All sample content labelled once as sample.

## 8. Hospital settings (v1)

Regulator name; imaging menu (modalities, exams, side rule, ionising, contrast possible, fee, hours, rooms, machines); who may vet (R-02); who may report / verify per modality; emergency before vetting allowed; payment rule (R-07); radiology posting for registrars; prep instruction text per exam; urgent contact required. Signed reference entries: REF-PREG-AGE (signed, 12 to 50; R-23). Pending: critical findings list, verbal-call rule, escalation time frames, turnaround targets.

## 9. Not in v1

PACS, viewer, modality worklist, DICOM (R-25 now brings image reading into Tether; scope and design still to be written); report templates per exam; teleradiology hub; dose reference levels; point-of-care ultrasound by ward clinicians (R-11); discrepancy / learning meetings; HMIS form mapping beyond counts; patient-facing report.

## 10. Prototype build plan (phase 1, `scripts/tether-kit/`)

| Step | Files (proposed)                                                                                       | Done when                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| 1    | `rad-data.ts`, `rad-seed.ts` (state, statuses, sample day: about 30 sample requests across modalities) | Types compile; every status in §5 has a sample                                                           |
| 2    | `rad-request.tsx` (+ doctor-desk entry)                                                                | All four parts, checks, availability, print                                                              |
| 3    | `rad-vet.tsx`                                                                                          | Accept / return / decline round-trip to the doctor desk                                                  |
| 4    | `rad-room.tsx` (booking, arrival, acquisition)                                                         | Pause and check gates Start; exam record complete                                                        |
| 5    | `rad-report.tsx`                                                                                       | Draft → preliminary → final → addendum; alerts; call record gate; outside report typed with second check |
| 6    | Results card in the doctor desk                                                                        | Every §5 word renders; acknowledge per version                                                           |
| 7    | `rad-today.tsx`, `rad-lead.tsx`, `rad-machines.tsx`                                                    | Figures open their lists; fail-safe list; downtime shows on the request form                             |

Each step: screenshot at 1,280 and 390 px, light and dark; the `tether-clinical-ui` clinical check; typecheck, lint, test.

Phase 2 (EMR wiring) needs: an ADR set (radiology orders and vetting, exam performed record, report sections and addendum status, alerts), a GATED migration for the new events and the exam-performed table (owner-applied), and the flag `IMAGING_DESK`.

## 11. Open before or during the build

Answered 2026-12-17 as R-17 to R-24 (see `signoffs.md`). Still open:

1. Critical findings list, verbal-call rule and time frames: CSO with the head of radiology (R-16).
2. Turnaround targets per modality and priority (no overdue Tag until signed).
3. The Endoscopy desk on the same engine (R-24): its own spec later.
