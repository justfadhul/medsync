# The hospital contract

**Version 1.0.0** · implemented by `core/record.js` (`TH.version`)

Only the Hospital core session changes this file. Need something new? Ask it, saying which hand-off, which field and why.
A new optional field or event raises the second number and breaks nobody. A change that breaks a desk raises the first number, and every affected session is told first.

| Version | What changed | Who it touches |
|---|---|---|
| 1.0.0 | First version | everyone |

## 1. The idea in one minute

- There is **one record**: a log of events that only grows. "Dr Kaggwa prescribed amlodipine at 09:14 on the doctor desk" is an event.
- Every list a desk shows is **worked out from the log**. Desks never keep their own copy of a patient, a bed, a result or a medicine.
- To change something, a desk **emits an event**. To notice something, a desk **listens** or simply redraws on `change`.
- Nothing is deleted. A mistake is put right with another event, and both stay visible.
- Every open tab hears every event straight away.

```html
<script src="../core/record.js"></script>
<script src="../core/cast.js"></script>
<script src="../core/desks.js"></script>
<script src="../core/kit.js"></script>
```
```js
TH.open("lab");                                                  // say which desk this page is
TH.requests({ dept: "lab", state: ["sent", "accepted"] });       // the worklist
TH.emit("sample.received", { requestId: r.id });                 // record something
TH.on("change", draw);                                           // redraw when anything changes, here or in another tab
```

## 2. Recording something

`TH.emit(type, payload, opts?)` returns the event, or **throws a `TH.Error`** whose `message` is a plain sentence that can be shown as it is ("A pharmacist must check it first"). The kit's `Kit.emit` does this for you and shows the message as a toast.

`TH.can(type, payload)` returns `""` when it would work, or the same sentence. Use it to disable a button and say why.

The record fills in: `id`, `at` (the demo clock), `by` (who is signed in at this desk), `desk`, and any new id you leave out. Read a new id from the event: `TH.emit("rx.prescribed", {...}).p.rxId`.

An event looks like this:
```js
{ id: "e-k3f91x2ab", n: 3601, type: "dose.given", at: "2026-12-15T10:42:10", by: "nu1", desk: "nursing",
  real: 1766483210000, p: { doseId: "ds-…", rxId: "rx-p1-1", due: "2026-12-15T08:00:00" } }
```

Rules the record keeps for everyone:
- An id in a payload must exist (`No ward "w44" in the record`).
- Some events are only for some cadres (table, "Who may"). A receptionist can't prescribe.
- States only move in a sensible order. A medicine can't be dispensed before a pharmacist has checked it.
- A desk sending an event that belongs to another desk is **allowed but marked** in the trail. Real life overlaps; the checks report it.
- A field that isn't in the table is kept, and warned about once in the console.
- If two tabs clash (both give the last bed), the earlier one stands. The later one stays in the log, marked as not taken: `TH.refused()`.

**Putting something right.** For events marked "Can be put right":
`TH.emit("record.corrected", { eventId, fields: { hr: 88 }, reason })` or `TH.emit("record.voided", { eventId, reason })`.
Everything is worked out again as if it had been right all along, and the trail shows both. Find the `eventId` in `TH.audit({ patientId })`. For the rest, use the event that undoes it (cancel, stop, decline).

## 3. Ids

| What | Looks like | Notes |
|---|---|---|
| Patient | `p1`, `im-p2`, `wk3`, `pt-…` | Never show it. Show `name` and `hno`. After two records are joined, the old id still works. |
| Hospital number | `SMP-04121`, `LRR-…`, `TEMP-0160` | `SMP` numbers and `LRR` numbers are both this hospital's (the imaging desk's patients came with `LRR`). `TEMP` is an unknown patient, replaced when they are identified. |
| Visit | `vs-…` | One open visit per patient. Closed when they go home or reach a ward bed. |
| Ward stay | `st-…` | From the decision to admit until they leave. |
| Ward, bed | `w4`, `w4-12` | Bed id is ward id, a dash, and the number. Always show `name`. |
| Team | `gen` `card` `neph` `inf` `gi` `resp` `neu` `endo` `haem` `eu` `surg` `obs` `anaes` `paed` `opd` `rad` | |
| Clinic | `ncd` `endc` `sgc` `anc` `pnc` `epi` … | `TH.clinics()`. `days` are 0 Monday to 4 Friday. |
| Staff | `A`, `EB`, `nu1`, `la1` … | The doctor and emergency desks' ids are kept as they were. `TH.name(id)`, `TH.person(id)`. |
| The patient, on their phone | `pt:wk2` | Signs in on the phone desk only, and can act only for themselves. |
| Request, result | `rq-…`, `rs-…` | |
| Prescription, dose | `rx-…`, `ds-…` | |
| Call, consult | `cl-…`, `cs-…` | |
| Operation | `op-…` | `TH.cases()` |
| Pregnancy, birth | `pg-…`, `br-…` | A baby is a patient with a `motherId`. |
| Charge, payment | `ch-…`, `py-…` | |

**Times** are plain text without a zone, `2026-12-15T10:30:00`, and sort as text. The day starts at Tue 15 Dec 2026, 10:30 and the clock runs. It pauses 30 minutes after the last thing recorded. Use `TH.now()`, never `new Date()`. For showing: `TH.time(at)` 10:30, `TH.when(at)`, `TH.ago(at)`, `TH.day(at)`.

**Desks:** `reception` `nursing` `doctor` `emergency` `lab` `pharmacy` `imaging` `clinics` `phone` `theatre` `maternity` `admin` `cashier`, plus `front`.

## 4. Reading the record

Every collection is a function taking nothing, a filter object or a test, and returning **copies**:
`TH.patients` `visits` `stays` `beds` `wards` `units` `clinics` `staff` `rota` `items` `bookings` `requests` `results` `rx` `doses` `obs` `fluids` `notes` `problems` `calls` `consults` `cases` `pregnancies` `births` `vaccines` `charges` `payments` `referrals` `messages` `readings` `refills` `tasks` `charts` `handovers` `incidents` `stock` `blood` `tills`.
```js
TH.results({ patientId: "p1", state: "to review" });   TH.one("rx", id);   TH.beds(b => b.wardId === "w4" && b.state === "free");
```
Things with a state also carry `stateAt`, `stateBy` and `trail` (every state, when, who, which desk). That is how you show "Accepted 10:41, Sarah Nabirye".

| Ask | Get |
|---|---|
| `TH.patient(id)` | the patient, with `ageText`, `pregnant`, `allergy: { status, list }` |
| `TH.find(text)` | patients by name, number or phone |
| `TH.where(pid)` | "Ward 4, Bed 12", "Emergency, Resus 1", "Not in the hospital" |
| `TH.visit(pid)`, `TH.stay(pid)` | the open visit, the open ward stay, or null |
| `TH.queue(q)` | who is waiting at `"triage"`, `"emergency"`, `"maternity"`, `"admission"`, `"clinic:endc"`, most urgent first |
| `TH.wardList(wardId)` | stays on that ward in bed order |
| `TH.allergyText(pid)`, `TH.allergyClash(pid, medicine)` | text; the clash or null |
| `TH.latestObs(pid)`, `TH.news2(obs, { age, pregnant })` | the last set; the score with its parts and source |
| `TH.due({ wardId, date })` | medicines due that day: `state` is due, given, not given or on hold; `blocked` says why one can't be given |
| `TH.canGive(rxId)` | "" or why not |
| `TH.rxLine(rx)` | the prescription as one line |
| `TH.stillOpen(pid)` | what is unfinished before going home. Information only |
| `TH.summaries(pid)` | signed discharge summaries |
| `TH.owing(pid)`, `TH.paid(ref)` | shillings; "paid", "owing", "free", "waived", "refunded" or "no charge" for a request, prescription or visit |
| `TH.price(itemId)` | shillings |
| `TH.onDuty({ wardId })` | who is on the rota today |
| `TH.audit({ patientId, staffId, desk, type, since, limit })` | who did what, when, on which desk |
| `TH.me()`, `TH.signIn(staffId)`, `TH.open(desk)` | who is signed in here |
| `TH.chart(pid, kind)` | the last chart of that kind (see "Anything else") |
| `TH.feature(key)` | false when admin has switched it off |

`TH.on(type, fn)` also takes `"visit.*"`, `"*"`, `"change"` (once per change, best for redrawing) and `"reset"`. It returns a function that stops listening. `fn(event, { remote })`: `remote` is true when another tab did it.

## 5. The thirteen hand-offs

Bold is the event that crosses from one desk to the next.

### 1. Registration → triage queue
Reception emits `patient.registered` (or finds the patient), `allergy.recorded`, then **`visit.opened`** `{ patientId, kind, reason, payer }`.
`kind`: `walk-in` and `emergency` go to triage. `clinic` needs `clinicId` and goes to that clinic. `antenatal` goes to maternity. `planned` goes to planned admission. Pass `queue` to send somewhere else, and `bookingId` when they had a booking (it becomes "arrived").
Nursing and emergency read `TH.queue("triage")`. Visit states: *waiting for triage → waiting → called → with doctor ⇄ at tests → waiting for a bed → admitted*, or *closed*.
Unknown patient: `{ unknown: true, sex: "?" }` gives a temporary number. Later `patient.identified` gives the name, or `patient.merged` `{ fromId, intoId, reason }` joins them to a record they already had.
The visit fee is charged by itself (hand-off 12).

### 2. Triage level → emergency board or clinic line
Nurse emits `obs.recorded`, then **`visit.triaged`** `{ visitId, level: 1–5, to, complaint, signs }`, `to` being `emergency`, `maternity` or `clinic:<id>`.
Level words: 1 Red, 2 Orange, 3 Yellow, 4 and 5 Green (`TH.levelWord`). The nurse chooses the level; the record never works one out. Triage can be repeated; `visit.levels` keeps each.
Emergency reads `TH.queue("emergency")`, the clinic reads `TH.queue("clinic:opd")`. They move the patient with `visit.placed` (a bay), `visit.called` (a room), `visit.seen`, `visit.paused`, `visit.queued` (send on), `visit.closed`.

### 3. Test request → lab or imaging worklist
Doctor, emergency, clinics, maternity or theatre emit **`request.made`** `{ patientId, dept, items: [itemId…], priority, question }`.
`dept`: `lab`, `imaging`, `blood` (goes to the lab desk), `tests` (ECG, echo, endoscopy, done on the ward or clinic). `priority`: `routine`, `urgent`, `emergency`. `respondTo` is who gets the answer; left out, it is whoever asked.
Lab: `request.accepted`, `sample.collected` (nurse, clinic or lab), `sample.received`, `sample.rejected`, `request.started`. Imaging: `request.accepted`, `request.scheduled` `{ for, room }`, `request.started`.
States: *sent → accepted → sample collected → sample received → in progress → (part resulted) → resulted*; also *new sample needed*, *scheduled*, *cancelled*. Steps may be skipped: a sample can be received without a separate "accepted".
Blood: lab emits `blood.issued`, the ward `blood.started` with a second checker (`witnessId`), then `blood.ended`.

### 4. Result and critical call → asking doctor and nurse
Lab or imaging emits **`result.released`** `{ requestId, items: [{ name, value, unit, range, flag }], report, critical, criticalWhy, partial }`. `flag` is `low`, `high`, `critical` or `positive`; the lab decides it, no desk works it out.
The asking doctor reads `TH.results({ respondTo: me.id, state: "to review" })` and emits `result.seen` `{ resultId, action }`. `result.amended` puts it back to "to review" and keeps the old values in `history`.
**Critical** results raise a call by themselves, to `respondTo` and the patient's ward: `TH.calls({ kind: "critical result" })`. The lab records the phone call with `call.phoned` `{ callId, spokeTo, readBack }`. The doctor emits `call.acknowledged`; until then it can't be closed.

### 5. Prescription → pharmacy → nurse gives → doctor sees
Prescriber emits **`rx.prescribed`** `{ patientId, medicine, dose, route, kind, freq, times, days, indication }`.
`kind`: `regular`, `once`, `as needed`, `infusion` (given here); `take home`, `outpatient` (dispensed to the patient). `times` such as `["08:00","20:00"]` make the nurse's round. Dose and frequency are what the prescriber wrote. The record never suggests one.
An allergy clash is refused unless `allergyReason` is given. An intern's prescription waits for `rx.countersigned`.
Pharmacy: `rx.checked`, or `rx.queried` `{ question }` which the prescriber answers with `rx.answered`; then **`rx.dispensed`** `{ rxId, qty }`; `rx.outOfStock`; `rx.collected` for medicines that go home.
Nurse: `TH.due({ wardId })`, then **`dose.given`** `{ rxId, due }` or `dose.missed` `{ rxId, due, reason }`. Give `due` exactly as the round gave it, so the same dose can't be recorded twice.
Where it is: `state` is *waiting for countersign → sent to pharmacy → (query) → checked → dispensed → collected*. Whether it runs: `status` is *active, held, stopped, finished*. A nurse may give an urgent medicine from ward stock before pharmacy has dispensed it, so only a hold, a stop, a missing countersignature or an open query blocks a dose.
Ward stock: `stock.asked` → `stock.supplied` → `stock.received`.

### 6. Admit → bed request → ward accepts → ward list
Emergency, doctor, clinics, maternity or theatre emit **`admit.decided`** `{ patientId, wardId, reason, priority, needs, unitId, consultantId }`. State *bed requested*.
Ward: **`stay.accepted`** `{ stayId, bedId }` keeps the bed (*accepted*; the bed is *reserved*), or `stay.declined` `{ stayId, reason }`. When they arrive: **`stay.arrived`** (*on the ward*; the bed is *occupied*, the visit closes as admitted).
Moving ward: `stay.moveAsked` `{ stayId, toWardId, reason }`, then the new ward does `stay.accepted` and `stay.arrived`. Within a ward: `stay.bedChanged`.
Bed states: *free, reserved, occupied, cleaning, closed*. `bed.changed` moves between free, cleaning and closed.
Read requests for a ward: `TH.stays({ wardId, state: "bed requested" })` and `TH.stays({ toWardId: wardId, state: "moving" })`.

### 7. Observations → score → call → doctor acknowledges
Nurse emits **`obs.recorded`** `{ patientId, rr, spo2, o2, sbp, dbp, hr, temp, avpu, glucose, pain }`. `o2` is true or false, `avpu` is Alert, Confused, Voice, Pain or Unresponsive. Leave out what wasn't measured: never send a guess.
The stored set has `news`: `{ score, band, parts, three, src }`, or `score: null` with `why` (something missing, under 16, or pregnant). Show the source with the tag "Draft, not CSO-signed". Scale 2 is used only when the patient's `scale2` is set by a doctor.
Nurse decides to call: **`call.made`** `{ patientId, text, urgency, toUnitId or toStaffId, obsId }` (left out, it goes to the patient's team). `urgency`: `now`, `soon`, `routine`.
Doctor reads `TH.calls({ state: "raised" })` for themselves or their team, then **`call.acknowledged`** `{ callId, reply }`. No answer: `call.escalated`. Finished: `call.closed` `{ outcome }`.

### 8. Consult → answer → take over
**`consult.asked`** `{ patientId, toUnitId, question, urgency }` → `consult.accepted` `{ when }` → **`consult.answered`** `{ answer, plan, offerTakeOver }` → `consult.closed` by the team that asked. Taking over is `care.takenOver` `{ patientId, unitId, consultantId, consultId }`, which moves the patient to the new team's list.
Inbox: `TH.consults({ toUnitId: me.unitId, state: ["asked", "accepted"] })`.

### 9. Theatre booking → list → operation note → ward
**`surgery.booked`** `{ patientId, procedure, side, urgency, date, indication, bloodUnits }` → `surgery.listed` `{ caseId, date, time, room }` → `surgery.checked` `{ caseId, part, answers }`, `part` being `consent`, `before surgery`, `sign in`, `time out`, `sign out` → `surgery.started` → `surgery.noted` `{ done, findings, bloodLoss, plan }` → `surgery.ended` (*recovery*) → **`surgery.returned`** `{ handoverTo }` (*back on the ward*).
Starting needs consent on record (or `consentReason` in an emergency) and the sign in check. Finishing needs the sign out check. Going back to the ward needs the note.
Others: `surgery.postponed`, `surgery.cancelled`. A patient without a bed yet goes to the ward through hand-off 6.

### 10. Birth → baby's record → postnatal → immunisation
`pregnancy.booked`, `pregnancy.seen`, `labour.started`, then **`birth.recorded`** `{ motherId, sex, mode, outcome, weight, apgar1, apgar5, bornAt }`. This makes the baby's own patient record: `event.p.babyId`, with `motherId`. For twins, set `moreToCome: true` on the first.
Mother and baby then follow the usual hand-offs: `admit.decided` to `mw` (mother) or `nnu` (a baby needing care), `booking.made` at `pnc` or `epi`, `vaccine.given` for either.

### 11. Discharge → medicines, summary on the phone, follow-up
Prescribe take-home medicines first (`kind: "take home"`), then **`discharge.signed`** `{ patientId, diagnosis, advice, course, warnings, takeHome: [rxId…], followUp: { clinicId, date, time, reason } }`.
By itself this books the follow-up, puts the summary on the patient's phone (`TH.messages`, `TH.summaries`) and, for a visit, closes it. For a stay the state becomes *discharge signed*; pharmacy sees the take-home medicines; the nurse then emits `stay.left` `{ stayId, outcome: "home" }` and the bed goes to cleaning.
`TH.stillOpen(pid)` lists what is unfinished. It informs; it never blocks. `discharge.undone` takes it back before they leave.
Interns prepare, senior doctors sign. Death: `patient.died` by a doctor first, then `stay.left` or `visit.closed` with outcome `died`.

### 12. Priced items → cashier → "paid" back
Charges appear by themselves for visits, tests, dispensing, bed days and operations; `charge.added` adds anything else.
Cashier reads `TH.charges({ patientId, state: "owing" })` and emits **`payment.taken`** `{ patientId, chargeIds, method }`. Everyone can then ask `TH.paid(requestId | rxId | visitId)`.
Charge states: *owing, paid, free, waived, cancelled, refund due, refunded*. **Money never blocks care**: a desk may show "owing", and never hides a button because of it.
Others: `charge.waived`, `charge.refunded`, `till.closed`.

### 13. Admin's staff, rota, beds and prices → every desk
`staff.saved`, `rota.saved`, `unit.saved`, `ward.saved`, `bed.saved`, `clinic.saved`, `item.saved`, `feature.saved`, `hospital.saved`. Each sets the fields you send and leaves the rest. Set `active: false` rather than deleting.
Desks read names, prices, beds and clinics from the record every time, so a change shows at once.

## 6. Anything else

- **A chart or form of your own** (partograph, fluid plan, anaesthetic record, clerking): `chart.saved` `{ patientId, kind, title, data }`. Send the same `chartId` again to save a new version. Any desk can read it, so tell the core session what your `kind` holds.
- **Something only your desk needs** (a filter, a draft, a layout): `TH.save(key, value)` and `TH.saved(key)`. It isn't clinical and isn't in the trail.
- **Notes** `note.written`, **tasks** `task.added` and `task.done`, **handover** `handover.given` and `handover.taken`, **incidents** `incident.reported`.
- **The patient's phone**: `message.sent`, `reading.sent`, `refill.asked` → `refill.answered`, `booking.made`, `booking.confirmed`, `booking.changed`, `booking.cancelled`. The phone desk signs in as `pt:<patientId>`.

## 7. Clinical safety

- Nothing here is signed by the Clinical Safety Officer. NEWS2 (Royal College of Physicians, 2017) and the allergy families carry the tag "Draft, not CSO-signed".
- The record supports a decision and never makes one: it doesn't choose a triage level, a dose, a diagnosis or a ward.
- "Allergies not recorded" is not "no known allergies". Always show which.
- A missing measurement stays missing.

## 8. Every event

Made from `record.js` by `node core/checks/contract-table.js`. Don't edit it by hand.
"any" desk means every desk may send it. The states an event can start from are enforced by the record and explained in the sentence it returns.

<!-- table:start -->
| Event | Desks that send it | Who may | Must have | May have | New id | Can be put right |
|---|---|---|---|---|---|---|
| `hospital.saved` | admin | any staff | `name` | `short` `town` `phone` `currency` `first` | – |  |
| `staff.saved` | admin | any staff | `staffId` `name` `cadre` | `role` `grade` `unitId` `wardId` `desks` `active` `phone` `sex` | – |  |
| `unit.saved` | admin | any staff | `unitId` `name` | `short` `kind` `consultantId` | – |  |
| `ward.saved` | admin | any staff | `wardId` `name` | `short` `unitId` `kind` `open` `place` `beds` | – |  |
| `bed.saved` | admin | any staff | `bedId` `wardId` `name` | `order` `kind` | – |  |
| `bed.changed` | nursing, admin | any staff | `bedId` `state` | `note` | – |  |
| `clinic.saved` | admin | any staff | `clinicId` `name` | `unitId` `days` `time` `room` `rooms` `place` `start` `end` `slots` `open` `cap` `cadre` | – |  |
| `item.saved` | admin | any staff | `itemId` `name` `kind` | `price` `dept` `active` `unit` `tube` `sample` `group` `room` | – |  |
| `rota.saved` | admin | any staff | `date` `staffId` `shift` | `wardId` `unitId` `desk` `note` | – |  |
| `feature.saved` | admin | any staff | `key` | `name` `on` | – |  |
| `staff.signedIn` | any | any staff | – | – | – |  |
| `clock.moved` | any | any staff | `to` | `note` | – |  |
| `patient.registered` | reception, emergency, maternity, phone | any staff | `sex` | `name` `dob` `age` `ageAbout` `hno` `unknown` `phone` `village` `district` `nin` `nextOfKin` `payer` `scheme` `weight` `height` `language` `marks` `foundAt` `motherId` `scale2` `job` `religion` | `patientId` |  |
| `patient.updated` | any | any staff | `patientId` `fields` | – | – |  |
| `patient.identified` | reception, emergency, nursing | any staff | `patientId` `name` | `sex` `dob` `age` `phone` `village` `nin` `nextOfKin` `payer` `hno` `how` | – |  |
| `patient.merged` | reception, admin, emergency | any staff | `fromId` `intoId` `reason` | – | – | yes |
| `patient.died` | doctor, emergency, clinics, maternity, theatre, nursing | doctor, clinical officer, anaesthetist | `patientId` | `diedAt` `cause` | – |  |
| `allergy.recorded` | any | any staff | `patientId` `status` | `substance` `reaction` `severity` | – | yes |
| `problem.recorded` | any | any staff | `patientId` `name` | `status` `since` `note` `code` | `problemId` | yes |
| `problem.changed` | any | any staff | `problemId` `status` | `name` `note` | – |  |
| `visit.opened` | reception, emergency, maternity, clinics | any staff | `patientId` `kind` `reason` | `payer` `queue` `clinicId` `bookingId` `complaint` `broughtBy` `arrival` `level` `place` `room` `unitId` `doctorId` `note` | `visitId` |  |
| `visit.triaged` | nursing, emergency | nurse, midwife, doctor, clinical officer, anaesthetist | `visitId` `level` `to` | `complaint` `signs` `notes` `obsId` `place` | – |  |
| `visit.placed` | emergency, clinics, maternity, nursing, reception, doctor | any staff | `visitId` `place` | `room` | – |  |
| `visit.queued` | any | any staff | `visitId` `queue` | `note` `reason` | – |  |
| `visit.called` | clinics, doctor, emergency, nursing, maternity | any staff | `visitId` | `room` | – |  |
| `visit.seen` | clinics, doctor, emergency, maternity | doctor, clinical officer, anaesthetist, midwife, nurse | `visitId` | – | – |  |
| `visit.paused` | clinics, doctor, emergency, maternity | any staff | `visitId` | `note` | – |  |
| `visit.closed` | clinics, doctor, emergency, maternity, reception, nursing | any staff | `visitId` `outcome` | `note` | – |  |
| `booking.made` | reception, phone, clinics, doctor, maternity, theatre | any staff, the patient | `patientId` `clinicId` `date` | `time` `reason` `via` `note` `staffId` `from` | `bookingId` |  |
| `booking.changed` | reception, phone, clinics, maternity | any staff, the patient | `bookingId` `date` | `time` `reason` | – |  |
| `booking.confirmed` | phone, reception, clinics | any staff, the patient | `bookingId` | – | – |  |
| `booking.missed` | clinics, reception, maternity | any staff | `bookingId` | `note` | – |  |
| `booking.cancelled` | phone, reception, clinics, maternity | any staff, the patient | `bookingId` | `reason` | – |  |
| `request.made` | doctor, emergency, clinics, maternity, theatre, nursing | doctor, clinical officer, midwife, nurse, anaesthetist | `patientId` `dept` `items` | `priority` `question` `respondTo` `visitId` `stayId` `room` `note` `answers` `side` `bloodGroup` `units` `neededBy` | `requestId` |  |
| `request.accepted` | lab, imaging, doctor | any staff | `requestId` | `note` | – |  |
| `sample.collected` | nursing, lab, emergency, clinics, maternity, doctor | any staff | `requestId` | `sampleId` `tube` `note` | `sampleId` |  |
| `sample.received` | lab | any staff | `requestId` | `note` | – |  |
| `sample.rejected` | lab | any staff | `requestId` `reason` | – | – |  |
| `request.scheduled` | imaging, lab, doctor | any staff | `requestId` `for` | `room` `note` | – |  |
| `request.started` | imaging, lab, doctor | any staff | `requestId` | `room` | – |  |
| `request.cancelled` | any | any staff | `requestId` `reason` | – | – |  |
| `result.released` | lab, imaging, doctor | lab, doctor, radiographer, sonographer | `requestId` | `items` `report` `title` `critical` `criticalWhy` `partial` `images` `note` `checkedBy` | `resultId` |  |
| `result.amended` | lab, imaging, doctor | lab, doctor, radiographer, sonographer | `resultId` `reason` | `items` `report` | – |  |
| `result.seen` | doctor, emergency, clinics, maternity, theatre | doctor, clinical officer, anaesthetist, midwife | `resultId` | `action` | – |  |
| `result.shared` | doctor, clinics, emergency, maternity | any staff | `resultId` | `note` | – |  |
| `rx.prescribed` | doctor, emergency, clinics, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `patientId` `medicine` `dose` `route` `kind` | `form` `freq` `times` `days` `qty` `start` `stop` `indication` `note` `allergyReason` `visitId` `stayId` `itemId` `source` `max` `gap` | `rxId` |  |
| `rx.countersigned` | doctor, emergency, clinics, maternity, theatre | any staff | `rxId` | `note` | – |  |
| `rx.checked` | pharmacy | pharmacist | `rxId` | `note` | – |  |
| `rx.queried` | pharmacy | pharmacist | `rxId` `question` | `suggest` | – |  |
| `rx.answered` | doctor, emergency, clinics, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `rxId` `answer` | – | – |  |
| `rx.dispensed` | pharmacy | pharmacist, pharmacy technician | `rxId` `qty` | `unit` `batch` `itemId` `note` `expiry` | – |  |
| `rx.outOfStock` | pharmacy | any staff | `rxId` | `instead` | – |  |
| `rx.collected` | pharmacy, nursing | any staff | `rxId` | `collectedBy` | – |  |
| `rx.held` | doctor, emergency, maternity, theatre, nursing | nurse, midwife, doctor, clinical officer, anaesthetist | `rxId` `reason` | – | – |  |
| `rx.resumed` | doctor, emergency, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `rxId` | `note` | – |  |
| `rx.stopped` | doctor, emergency, clinics, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `rxId` `reason` | – | – |  |
| `dose.given` | nursing, emergency, maternity, theatre, clinics | nurse, midwife, doctor, clinical officer, anaesthetist | `rxId` | `due` `dose` `route` `givenAt` `note` `witnessId` `site` | `doseId` | yes |
| `dose.missed` | nursing, emergency, maternity, theatre | nurse, midwife, doctor, clinical officer, anaesthetist | `rxId` `reason` | `due` `note` | `doseId` | yes |
| `stock.asked` | nursing, emergency, maternity, theatre | any staff | `place` `what` `qty` | `unit` `note` | `stockId` |  |
| `stock.supplied` | pharmacy | any staff | `stockId` | `qty` `batch` | – |  |
| `stock.received` | nursing, emergency, maternity, theatre | any staff | `stockId` | `note` | – |  |
| `admit.decided` | emergency, doctor, clinics, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `patientId` `wardId` `reason` | `visitId` `unitId` `consultantId` `priority` `needs` `bedKind` `note` | `stayId` |  |
| `stay.accepted` | nursing, maternity | nurse, midwife, doctor | `stayId` `bedId` | `note` | – |  |
| `stay.declined` | nursing, maternity | any staff | `stayId` `reason` | – | – |  |
| `stay.cancelled` | emergency, doctor, clinics, maternity, theatre | any staff | `stayId` `reason` | – | – |  |
| `stay.arrived` | nursing, maternity | nurse, midwife, doctor | `stayId` | `note` | – |  |
| `stay.moveAsked` | doctor, nursing, maternity, theatre | any staff | `stayId` `toWardId` `reason` | `note` | – |  |
| `stay.bedChanged` | nursing, maternity | any staff | `stayId` `bedId` | `reason` | – |  |
| `care.takenOver` | doctor, emergency, maternity, theatre | doctor, clinical officer, anaesthetist | `patientId` `unitId` | `consultantId` `consultId` `note` | – |  |
| `discharge.signed` | doctor, emergency, clinics, maternity, theatre | any staff | `patientId` `diagnosis` `advice` | `stayId` `visitId` `takeHome` `followUp` `problems` `course` `warnings` `results` | `summaryId` |  |
| `discharge.undone` | doctor, maternity, theatre | doctor, clinical officer, anaesthetist | `stayId` `reason` | – | – |  |
| `stay.left` | nursing, maternity | nurse, midwife, doctor | `stayId` `outcome` | `note` | – |  |
| `referral.sent` | doctor, emergency, clinics, maternity | doctor, clinical officer, midwife, anaesthetist | `patientId` `to` `reason` | `urgency` `unit` `phone` `note` | `referralId` |  |
| `referral.changed` | doctor, emergency, clinics, maternity | any staff | `referralId` `state` | `note` | – |  |
| `obs.recorded` | nursing, emergency, clinics, maternity, theatre | any staff | `patientId` | `rr` `spo2` `o2` `o2How` `scale2` `sbp` `dbp` `hr` `temp` `avpu` `glucose` `pain` `weight` `height` `urine` `takenAt` `visitId` `stayId` `note` `gcs` `fhr` | `obsId` | yes |
| `fluid.recorded` | nursing, emergency, maternity, theatre | any staff | `patientId` `way` `what` `ml` | `takenAt` `note` | `fluidId` | yes |
| `call.made` | any | any staff | `patientId` `text` | `toStaffId` `toUnitId` `kind` `urgency` `wardId` `stayId` `visitId` `obsId` `resultId` `bloodId` `sbar` | `callId` |  |
| `call.phoned` | lab, imaging, nursing, pharmacy | any staff | `callId` `spokeTo` | `readBack` | – |  |
| `call.acknowledged` | doctor, emergency, clinics, maternity, theatre, nursing | doctor, clinical officer, anaesthetist, midwife | `callId` | `reply` | – |  |
| `call.escalated` | doctor, emergency, clinics, maternity, theatre, nursing | any staff | `callId` `reason` | `toStaffId` `toUnitId` | – |  |
| `call.closed` | doctor, emergency, clinics, maternity, theatre, nursing, lab, imaging | any staff | `callId` `outcome` | – | – |  |
| `consult.asked` | doctor, emergency, clinics, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `patientId` `toUnitId` `question` | `urgency` `fromUnitId` `background` | `consultId` |  |
| `consult.accepted` | doctor, emergency, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `consultId` | `when` | – |  |
| `consult.answered` | doctor, emergency, maternity, theatre | doctor, clinical officer, midwife, anaesthetist | `consultId` `answer` | `plan` `offerTakeOver` | – |  |
| `consult.closed` | doctor, emergency, clinics, maternity, theatre | any staff | `consultId` | `withdrawn` | – |  |
| `surgery.booked` | clinics, doctor, emergency, maternity, theatre | doctor, clinical officer, anaesthetist | `patientId` `procedure` `urgency` | `side` `anaesthesia` `date` `time` `room` `surgeonId` `indication` `bloodUnits` `stayId` `visitId` `itemId` `needs` | `caseId` |  |
| `surgery.listed` | theatre | any staff | `caseId` `date` `room` | `time` `order` | – |  |
| `surgery.checked` | theatre, nursing, maternity, doctor, emergency | any staff | `caseId` `part` | `answers` `note` | – |  |
| `surgery.started` | theatre | any staff | `caseId` | `consentReason` | – |  |
| `surgery.noted` | theatre, maternity | doctor, clinical officer, anaesthetist | `caseId` `done` | `findings` `surgeonId` `assistants` `anaesthesia` `bloodLoss` `specimens` `counts` `complications` `plan` `closure` | – |  |
| `surgery.ended` | theatre | any staff | `caseId` | `note` | – |  |
| `surgery.returned` | theatre, nursing, maternity | any staff | `caseId` | `handoverTo` `note` | – |  |
| `surgery.postponed` | theatre, doctor | any staff | `caseId` `reason` | – | – |  |
| `surgery.cancelled` | theatre, doctor, clinics, maternity, emergency | any staff | `caseId` `reason` | – | – |  |
| `blood.issued` | lab | lab | `requestId` `unitNo` `product` | `group` `expiry` | `bloodId` |  |
| `blood.started` | nursing, theatre, emergency, maternity | nurse, midwife, doctor, clinical officer, anaesthetist | `bloodId` `witnessId` | – | – |  |
| `blood.ended` | nursing, theatre, emergency, maternity | nurse, midwife, doctor, clinical officer, anaesthetist | `bloodId` | `returned` `reaction` `ml` | – |  |
| `pregnancy.booked` | maternity, clinics, reception | any staff | `patientId` | `gravida` `para` `lmp` `edd` `risks` `bloodGroup` `note` | `pregnancyId` |  |
| `pregnancy.seen` | maternity | any staff | `pregnancyId` | `weeks` `fundal` `fhr` `presentation` `note` `plan` | – |  |
| `labour.started` | maternity | any staff | `pregnancyId` | `note` | – |  |
| `birth.recorded` | maternity, theatre | midwife, doctor, nurse, clinical officer | `motherId` `sex` `mode` `outcome` | `babyId` `pregnancyId` `weight` `apgar1` `apgar5` `bornAt` `moreToCome` `caseId` `note` `resuscitation` | `birthId` |  |
| `vaccine.given` | maternity, clinics, nursing, pharmacy | nurse, midwife, doctor, clinical officer, anaesthetist, pharmacist | `patientId` `vaccine` | `doseNo` `batch` `site` `next` | `vaccineId` | yes |
| `charge.added` | any | any staff | `patientId` `itemId` | `qty` `visitId` `ref` | `chargeId` |  |
| `payment.taken` | cashier | cashier, receptionist | `patientId` `chargeIds` `method` | `payer` `note` `phone` | `paymentId` |  |
| `charge.waived` | cashier, admin | cashier, admin | `chargeIds` `reason` | – | – |  |
| `charge.refunded` | cashier | cashier | `chargeIds` `reason` | – | – |  |
| `till.closed` | cashier | cashier | `counted` | `note` | `tillId` |  |
| `message.sent` | any | any staff, the patient | `patientId` `text` | `kind` `ref` | `messageId` |  |
| `message.read` | any | any staff, the patient | `messageId` | – | – |  |
| `reading.sent` | phone | any staff, the patient | `patientId` `kind` `value` | `takenAt` `note` | `readingId` | yes |
| `refill.asked` | phone, clinics, reception | any staff, the patient | `patientId` `rxId` | `note` | `refillId` |  |
| `refill.answered` | clinics, doctor, pharmacy | any staff | `refillId` `agreed` | `note` | – |  |
| `note.written` | any | any staff | `patientId` `kind` `text` | `title` `stayId` `visitId` | `noteId` | yes |
| `chart.saved` | any | any staff | `patientId` `kind` `data` | `title` | `chartId` |  |
| `desk.saved` | any | any staff | `key` | `value` | – |  |
| `task.added` | any | any staff | `text` `for` | `patientId` `due` `wardId` | `taskId` | yes |
| `task.done` | any | any staff | `taskId` | `note` | – |  |
| `handover.given` | doctor, emergency, clinics, maternity, theatre, nursing | any staff | `place` `shift` `items` | `wardId` `unitId` | `handoverId` |  |
| `handover.taken` | doctor, emergency, clinics, maternity, theatre, nursing | any staff | `handoverId` | `questions` | – |  |
| `incident.reported` | any | any staff | `what` `place` | `patientId` `harm` `action` | `incidentId` |  |
| `incident.closed` | nursing, admin | any staff | `incidentId` `learned` | – | – |  |
| `record.corrected` | any | any staff | `eventId` `fields` `reason` | – | – |  |
| `record.voided` | any | any staff | `eventId` `reason` | – | – |  |
<!-- table:end -->
