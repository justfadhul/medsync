# Domain parts to rebuild into the kit

A survey of the clinical and operational UI and engines across MedSync and Tether (28 Nov 2026, owner request), so they can be rebuilt as shared kit parts. Read-only survey; importer counts are approximate. `tether-kit` and `components/ui` are left out.

Patterns seen everywhere: route-private `_components` imported across routes (the doctor routes import the nurse triage and resus desks; the nurse controlled-dose dialog imports pharmacy's witness picker), and old and new generations live side by side behind flags (resus v1/v2, EMR v1 desk/clerking v2, `app/patient`/`app/pw`, reception pages/desk, prescribe forms/`PRESCRIBE_V2`). Rebuild from the newer one.

## 1. Triage and vitals

| Part                                                                                                                 | What it does                                                                                            | Where                                                                                                                                                                                                                                                                    | Notes                                                                          |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Triage engine (`runTriage`, `interpretVitals`, `recommend`, `scoreNews2`)                                            | Scores vitals (NEWS2, PEWS, MEOWS, ESI v5, paediatric, shock index) into an acuity level and next steps | `lib/triage/*`                                                                                                                                                                                                                                                           | ~50 users. CSO-authored catalogue; ADR 0492: no threshold outside `lib/triage` |
| `TriageDesk` (`VitalTile`, `NextSteps`, `RapidRedButton`, `AssignDoctorButton`, `OpenResusButton`, `TriageWorklist`) | The full triage desk                                                                                    | `app/nurse/triage/_components/triage-desk.tsx` (1,438 lines)                                                                                                                                                                                                             | Nurse, doctor, doctor `TriageSheet`                                            |
| Clinic-floor triage                                                                                                  | Tether's four-step triage panel                                                                         | `components/clinic-floor/triage.tsx`                                                                                                                                                                                                                                     | Second triage UI over the same engine. `CLINIC_FLOOR`                          |
| Vitals entry                                                                                                         | Typing a set of vitals                                                                                  | 9 versions: triage `VitalTile`; clinic floor; resus v2 `VitalsCapture`; resus v1 `VitalsBand`; clerking `VitalsCard`; EMR v1 `VitalsEntryForm`; nurse `RecordObservationForm`; protocol chart `VitalsCard`; NCD nurse part                                               | Biggest duplication                                                            |
| Vital tone classifiers                                                                                               | What counts as abnormal                                                                                 | 6 sources: `lib/triage/interpret.ts`; `lib/resus/vital-trend.ts` (hard-coded thresholds outside `lib/triage`); `lib/resus/survey/vitals-bands.ts`; `lib/clerking/vital-classification.ts` (draft); `packages/patient-core/readings.ts` (pending CSO); NCD interpretation | Safety risk                                                                    |
| Vitals strips                                                                                                        | Latest vitals with NEWS2                                                                                | clerking `Rail`, EMR `ContextRailView`, resus `VitalsStrip`/`VitalCell`, clinic-floor `Vitals`, `VitalStat` (dead), chart summary                                                                                                                                        |                                                                                |
| Plausibility bounds                                                                                                  | Is a typed number believable                                                                            | `lib/resus/vitals.ts`, `lib/emr/reference/plausibility.ts`, clerking exam catalogue, `lib/triage/constants.ts`                                                                                                                                                           | 4 sources                                                                      |
| Glucose mg/dL ↔ mmol/L                                                                                               | Unit conversion                                                                                         | 8+ places with factors 18.0156, 18.016, 18.0182 and 18                                                                                                                                                                                                                   | Pick one: `lib/units/conversions.ts`                                           |
| Acuity chip                                                                                                          | "L2 Orange"                                                                                             | 8 places: workspace `AcuityChip`, triage desk, clinic floor, incoming panel, worklist, intake snippet, reception route control, doctor queue rail                                                                                                                        |                                                                                |

## 2. Encounter and clerking

| Part                      | What it does                                   | Where                                                                                                                                                     | Notes                                                          |
| ------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Legacy encounter engine   | Old clerkship, drafts, orders, handoff         | `lib/encounter/*`, `app/doctor/encounters/[encounterId]/page.tsx`, `NcdCapture` (2,110 lines)                                                             | `ENCOUNTER_ENGINE_LIVE` and friends; only when `EMR_V1` is off |
| EMR record engines        | The record and its rules                       | `lib/emr/*` (encounter, notes, allergy, orders, results, chart, closure, fhir), `lib/facts`, `lib/units`                                                  | `EMR_V1`, `EMR_PRESCRIBING`. ADRs 0130–0139                    |
| EMR v1 clerking desk      | Note sections, pickers, signing                | `components/emr/desk/*`, `safety-bar.tsx`, `chips.tsx`, `emr-dialog.tsx`                                                                                  |                                                                |
| Clerking desk v2          | Ten-step tap-first clerking                    | `components/clerking/*`, `lib/clerking/*`, `data/clerking/*.json` (signed by hash)                                                                        | `CLERKING_V2`. Some pick lists await the CSO                   |
| Close visit and admission | Outcome, ward and bed, follow-up, patient copy | `components/emr/desk/close-visit.tsx`, `lib/emr/closure.ts`, `components/patient/visit-summary-view.tsx`                                                  | `ENCOUNTER_CLOSE_V2`                                           |
| Doctor workspace board    | Lanes, patient panel, encounter rail           | `app/doctor/_components/workspace/*`, `lib/workspace/flow`                                                                                                | `DOCTOR_WORKSPACE`                                             |
| Allergy capture           | Allergies and "no known allergies"             | `AllergyEditorView` over `lib/emr/allergy.ts`; duplicates in resus AMPLE, resus v1 panels, clerking past history, patient history editors (web and phone) |                                                                |

## 3. Orders, results and charts

| Part                                                            | What it does                                                 | Where                                                                                                                                                                                    | Notes                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Orders                                                          | Order, track, collect, label                                 | `components/emr/orders/*`, `lib/emr/orders.ts`                                                                                                                                           | Second order entry on Plan problem cards; `TestMenu` catalogue |
| Results                                                         | Enter, worklist, critical calls, acknowledgement             | `components/emr/results/*`, `lib/emr/results.ts`; lab twins in `app/lab/_components`                                                                                                     |                                                                |
| `StatusWord`, `ResultValueText`, `CriticalPill`, `CriticalTile` | The one place critical red is allowed                        | `components/emr/status-word.tsx`                                                                                                                                                         | ~100 users: already a library part                             |
| The chart                                                       | Summary, timeline, notes, flowsheet, medicines, live updates | `components/emr/chart/*`, `lib/emr/chart.ts`                                                                                                                                             |                                                                |
| Monitoring graphs                                               | NEWS2, fluid balance, urine, temperature, glucose, MAR grid  | `components/emr/chart/graphs/*`, `lib/emr/charts/*`                                                                                                                                      | `CLERKING_PLAN_V2`; `frame.tsx` 20 users                       |
| Fluid balance entry                                             | Intake and output                                            | `app/nurse/patients/[patientId]/_components/fluid-balance-entry.tsx`                                                                                                                     |                                                                |
| Protocol charts                                                 | DKA, HHS, hypertension, status epilepticus … by role         | `components/protocols/*`, `lib/protocols/*`                                                                                                                                              | `protocolsLiveFor`                                             |
| MAR                                                             | Given or withheld doses                                      | `MarGrid`, `app/nurse/mar/_components/chart-doses.tsx`, older `administer-form.tsx`                                                                                                      |                                                                |
| Sparklines and trends                                           | Small trend lines                                            | 6+ versions: `components/emr/sparkline.tsx`, `tide/work/charts.tsx`, NCD, lab reports, protocols `MiniTrend`, NCD trajectory, resus `VitalTrendGraph`, clinic floor, patient week charts |                                                                |

## 4. Prescribing and pharmacy

| Part                                  | What it does                              | Where                                                                       | Notes                                                                |
| ------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Prescribing engines                   | Safety checks, regimens, formulary search | `lib/prescribing/*`                                                         | Regimens only if verified and CSO-signed; per-kg doses need a weight |
| `PlanPrescribeDialog`                 | Three-column what/how/check prescribing   | `components/clerking/plan/prescribe-dialog.tsx`                             | `CLERKING_PLAN_V2`, `EMR_PRESCRIBING`                                |
| `PrescribeSession`, `PrescribeButton` | "The one Prescribe" outside the Plan      | `components/clerking/plan/prescribe-session.tsx`                            | `PRESCRIBE_V2` (off in production)                                   |
| Older prescribe UIs                   | Live while `PRESCRIBE_V2` is off          | resus `PrescribeDialog`, EMR v1 `PrescribeSheetView`, doctor `propose-form` |                                                                      |
| Formulary search                      | Find a medicine                           | `searchDrugs`, `searchFormulary`, `catalogueSearch`; UI `CataloguePicker`   | 3 engines                                                            |
| Dispensing                            | Queue, review, checks, hand-over, window  | `app/pharmacy/*`, `lib/pharmacy/*` (247 files)                              | `PHARMACY_*`                                                         |
| Witness picker                        | Who is on duty, "Send to …"               | `app/pharmacy/_components/witness.tsx`                                      | Already used by nurses: lift to `components/`                        |
| Pharmacy roster, stock, store, set-up | Pharmacy operations                       | `components/pharmacy/*`                                                     | Five pharmacy-local chip and stepper kits                            |

## 5. Emergency and resus

| Part              | What it does                                                 | Where                                                              | Notes                                            |
| ----------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------ |
| Resus engines     | ABCDE, ALS arrest, close-out, death, debrief, Utstein        | `lib/resus/*`                                                      |                                                  |
| Resus desk v2     | Arrest console, post-ROSC, termination, debrief, AMPLE, team | `app/nurse/resus/[episodeId]/_components/v2/*`                     | `RESUS_DESK_V2`; ADR 0111 go-live awaits the CSO |
| Resus desk v1     | The live desk while v2 is off                                | `resus-desk.tsx` and five ABCDE panels                             |                                                  |
| Resus boards      | All resus episodes                                           | `app/nurse/resus/_components/*`                                    |                                                  |
| `ArrestAlarm`     | Sound, red banner, vibration                                 | `components/resus/arrest-alarm.tsx`                                |                                                  |
| Emergency pathway | Emergency pill, sheet, pre-alert, help and share             | `components/emergency`, `app/emergency`, `app/pw/emergency`, phone | Web and phone twins                              |

## 6. Wards and beds

| Part                   | What it does                                   | Where                                                      | Notes                                        |
| ---------------------- | ---------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| Ward layout engine     | Layout, geometry, checks, reconcile, bed state | `supabase/functions/_shared/ward-layout.ts`, `lib/wards/*` | `WARD_BUILDER`                               |
| `WardEditor`           | Ward builder                                   | `components/wards/editor/*`                                |                                              |
| `PlanView`, `PlanZoom` | SVG ward plan                                  | `components/wards/plan/*`                                  | Also used to pick a bed when closing a visit |
| `BedBoard`             | Live bed board                                 | `components/wards/board/bed-board.tsx`                     |                                              |
| Ward UI                | `Chip`, `Stepper` …                            | `components/wards/ui.tsx`                                  | Duplicates the kit                           |

## 7. Scheduling, booking and queues

| Part                      | What it does                                    | Where                                                                                                                 | Notes                                                 |
| ------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Reception desk            | Arrivals, day/week/month, check-in, booking     | `components/reception/*`, `lib/reception/desk/*`                                                                      | `RECEPTION_DESK`; `reception/ui.tsx` used by 17 files |
| Clinic floor              | Triage, clinic line, floor, waiting-room screen | `components/clinic-floor/*`, `lib/clinic-floor/*`                                                                     | `CLINIC_FLOOR`                                        |
| Tickets                   | The patient's ticket                            | 6 versions despite ADR 0490 "one Ticket": landing `Ticket`, `TicketV2`, `VisitTicket`, `SentTicket`, two on the phone | Engine already shared: `patient-core/ticket-view.ts`  |
| Stage bars                | The patient's steps today                       | `StageList`/`StageStrip` (web) and phone copies; other step bars in lab, pharmacy, resus, clerking, NCD               |                                                       |
| Booking flows             | Book a visit                                    | 4 UIs: old patient wizard, patient web, phone, desk                                                                   | One engine                                            |
| Same-day queue and intake | Front door, incoming                            | `FrontDoorForm`, `DeclareIntakeForm`, `IncomingPanel`, `QueueRail`                                                    |                                                       |
| Calendars                 | Pick days                                       | 6+: `MedSyncCalendar`, reception, clinics-schedule, kit `Calendar`, lab, phone; 2 `DayStrip`s                         |                                                       |
| Clinics and schedule      | Clinics, sessions, week plan, closures          | `components/clinics-schedule/*`, `lib/clinics-schedule/*`                                                             | `shared.tsx` is ~30 hospital-admin files' kit         |
| Availability editors      | A clinician's hours                             | `app/clinician/availability/*`, doctor schedule sheets                                                                | Overlap kit `WeeklyHours`, `TimeSlots`                |
| Symptom pickers           | What brings you in                              | `app/patient/symptoms/*`, desk catalogue, phone                                                                       |                                                       |

## 8. Patient-facing Tether parts

| Part                  | Where                                                                                              | Notes                            |
| --------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------- |
| Shared patient engine | `packages/patient-core/*`, `packages/clinical-rules/patient-thresholds.v0.json`                    | Thresholds pending CSO           |
| Tide patient kit      | `components/tide/kit.tsx` (83 users), `controls.tsx`, `shell.tsx`; phone `primitives.tsx`          | Overlaps the kit                 |
| Readings              | `ReadingDialog`, `reading-check`, `V2ReadingCard`, `WeekChart`, `SugarDiary`; old and phone copies |                                  |
| Care mode             | Hero, cascade, `CareRing`, `CarePlate`, `MoodFace`                                                 | `careModeOn`; Gate CG not signed |
| Cards and money       | `MeHealthCard`, `V2Membership`, `v2-pay`, `v2-money-web`                                           | Phone twins                      |
| Danger interrupts     | 6+ versions; engine `patient-core/danger-flow.ts`                                                  |                                  |

## 9. Admin and operations

| Part                                                                             | Where                                                             | Notes                                      |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| Hospital-admin desk: People, Departments, Today, Lab, setup guide                | `app/hospital-admin/*`, `components/hospital-admin/guide`         | Built on clinics-schedule and reception UI |
| Lab workspace: shell, fields, `PatientBand`, `BeforeRelease`, QC charts, reports | `app/lab/_components/v2/*`, `components/tide/work/*`, `lib/lab/*` | ~25 `LAB_*` flags                          |
| NCD clinic kit: chips, clinic table, charts, visit parts, offline outbox         | `app/ncd/*`, `lib/ncd`, `lib/ncdreg`                              | `NCD_REGISTRY`                             |

## 10. Cross-cutting

- **Patient band and identity strip:** 7+ versions (`SafetyBarView`, lab `PatientBand`, `PatientIdentityCard`, `RecordHeader`, resus `ContextBar`, `Ident`/`TwoIds`, the prescribe strip).
- **Choice controls rebuilt in domain folders:** about 10 segmented controls, 15+ chips, 3 toggles, 6 steppers, 8 dialog wrappers.
- **Live-update hooks:** 11 bespoke. **Offline write queues:** 6+.
- **Dead or near-dead:** `VitalStat`/`VitalStrip`, `ClinicalBadge`, `ClinicalPath`.

## Strongest candidates to rebuild first

1. **Vitals pad and one vital-tone classifier.** 9 entry forms, 6 classifiers (one with thresholds outside `lib/triage`), and four glucose factors. The biggest consistency and safety win.
2. **One Prescribe dialog.** Three live dialogs and three formulary searches; `PRESCRIBE_V2` already points to one.
3. **Ticket and stage strip.** 6 tickets despite ADR 0490; engines already shared, so pure UI work.
4. **Patient band and safety bar.** 7+ identity strips; every clinical screen needs one.
5. **Triage panel and acuity chip.** Two triage UIs on one engine; 8 acuity displays.
6. **Choice controls.** Point the private versions at the kit's `Segments`, `ChipGroup`, `NumberInput`, `Dialog`.
7. **Chart frame, sparkline and trend graph.** 6+ implementations; `components/emr/chart/graphs/frame.tsx` is the base.
8. **Calendar and day strip.** 6+ calendars, 2 day strips.
9. **Allergy capture.** One editor over `lib/emr/allergy.ts` for desk, resus, clerking and patient history.
10. **Witness and on-duty picker and roster.** Already shared from a route-private folder; resus has its own.
