# Tether Ward Doctor Desk: rebuild spec

Source: `ward-desk.html` (single-file prototype, invented people). Data: `scripts/tether-kit/ward-data.ts`
(export names in `CODE`). Everything below describes what the prototype does today; the last section says what
is wrong with it. `me` = the signed-in doctor (`USERS` → `DOCTORS`); default `SIGNED_IN_USER` = `mo` (Dr Patricia Nabirye, X2).

## 0. Ground rules of the prototype

- One ward (`WARD`, "Ward 3B"), six patients (`PATIENTS`), pretend time `NOW` (Mon 30 Nov, 11:50). The clock
  only moves when an action stamps a time: each stamp uses the current HH:MM then adds one minute.
- Nothing is saved. All state is in memory; switching user keeps it.
- Roles: `hod`, `cons`, `sho`, `mo`, `intern`. **Senior** = cons or sho (can countersign, sign discharges, take
  others' calls). **HOD** is mostly read-only on clinical pages and gets a different home. **Intern**
  prescriptions wait for a countersign.
- On call tonight = first doctor, searching grades in the order sho, mo, intern, cons, hod, whose `week[0]`
  is `"OC"` → Dr Brian Ochieng (X6). "Seniors above me" = doctors with a higher `GRADE_RANK`, not `Off` today
  (the HOD is offered only to consultants).
- Short name = "Dr " + last name ("Dr Ochieng"); nurses by first name ("Ivan").
- Toast: bottom, 2.6 s; when the action is undoable it carries an **Undo** button and stays 5 s; undo restores
  the previous snapshot and shows "Undone". (Bug to not copy: the snapshot covers only part of the state; see Critique 9.)
- Dialogs: one centred modal (title, body, Cancel, one primary button). Sizes: normal, wide, xwide.
  Required fields use native validation.
- Derived per patient: `news = patientNews(p)`, band `newsBand`, pill text `"{score} · {LEVEL_LABEL[band]}"`,
  vitals due `vitalsDue(p, clock)` (text "HH:MM" or "overdue since HH:MM"/"late").

## 1. Shell

### Sidebar

1. Head: `WARD.hospital` / "Powered by Tether"; a collapse button turns the sidebar into an icon rail
   (remembered per browser). ≤ 860 px wide: sidebar is a drawer opened by a menu button, with a scrim.
2. **Summary card** (a button; goes to the home page): "Ward 3B · Mon 30 Nov", the clock, then three numbers:
   patients (6), "calls to you" (`myCalls`), "results to see" (`unseenAb`); a progress bar = seen ÷ patients
   on the round; caption "Ward round n of N seen · on call tonight Dr Ochieng".
3. **Nav** (label · count). Counts, with the opening values for the default user:
   - My patients · number of patients (6)
   - Ward round · patients not in `WARD_ROUND.seen` (4)
   - Calls · `myCalls` = `DOCTOR_CALLS` with `to === me` and state open or going (2)
   - Results · `unseenAb` = labs with state back, `abnormal`, no `seen` (2)
   - Jobs · `JOBS` with `who === me`, not done (1; intern X3: 3)
   - Prescribing · seniors only: `RX_WAITING` not countersigned (1); others no count
   - Reviews · incoming `REVIEWS` (dir in) with state New (1)
   - Discharge · seniors/HOD only: `DISCHARGES` in state waiting (1)
   - Handover · no count
   - Doctors' rota · "needs me": swaps waiting for my accept or (if I lead the team) my approval, plus leave
     waiting for my approval (mo 1, intern 2, sho 1, hod 1)
   - Calendar · no count
   - **Emergency review** (red, separate): count of patients with score ≥ 7 (1). Not a page: it opens the chart
     of the first such patient.
   - HOD nav instead: Department, My patients, Ward round, Calls, Results, Reviews, Discharge, Handover,
     Doctors' rota. No Jobs, Prescribing or Calendar (calendar is a side panel of Department).
4. **Doctors today · medicine**: every doctor whose `week[0]` is not Off/Leave, in `DOCTORS` order. Each row
   looks like a checklist item: a tick box (ticked only on my own row, which also reads "(you)"), name, and a
   meta word: "on call" if OC today, otherwise the grade word (head, consultant, SHO, medical, intern).
   Clicking a row only shows a toast: `"{name} · {role} · Ward round"` or `"… · On call 17:00–08:00"`.
   **Ticking does nothing else**; no state changes.
5. Footer: my avatar, name, "{role} · Ward 3B"; theme toggle (light/dark, default follows the OS); **Switch
   user** → dialog "Switch user", text "Hand the tablet to the next doctor. On the real desk each person signs
   in with their own code.", list of `USERS`; picking one goes to that user's home and toasts
   "Signed in as {name}". Small print `WARD.footer`.

### Top bar

- View segments: "My patients", "Ward round", "Calls" (HOD: "Department", "My patients", "Doctors' rota").
  They duplicate the first nav items.
- Pulse pill "N need emergency review" (when any score ≥ 7) → same as the Emergency review nav item.
- Search "Find a patient or bed": filters every patient list live on bed + name + diagnosis. Enter opens the
  first match's chart; no match → toast `No patient matches “{q}”`.
- **Emergency** button → dialog "Emergency": "On the real desk this opens the resus desk and alerts the team,
  the same as on the clinic floor." [OK]. A placeholder.

### Page frame

Title, "Mon 30 Nov · HH:MM", stat chips, an optional **Table | Cards** switch (one global setting shared by all
list pages; hidden ≤ 760 px where cards are forced), main column, optional right aside.

## 2. My patients (home for everyone except the HOD)

Stats: patients · calls to you · results to see · "n/N seen on the round".

1. **Next up** card, first that applies:
   a. my most urgent open call: "Next up · nurse calling" (or "called up to you") "· now | within 30 min | when
   free" (`URGENCY_LABEL`), patient, reason; buttons **Coming now** (open) / **Seen the patient** (going);
   b. first unseen abnormal result: test, value, **See it** (opens the Seen dialog, §5);
   c. the round's current patient: **Round card**.
2. **Sickest first**: patients sorted by score, highest first. Row: avatar + bed, name, "{who} · day {day} ·
   {bed}", `dx`, round word (`ROUND_WORD`, with the time when seen) + nurse, score pill, flags ("nurse calling
   · N min", "n results to see", "n jobs", discharge state `DISCHARGE_STATE_LABEL`), **Round card** button.
   Row click → chart. Cards variant adds: Reviewed (time or "not yet"), Plan % (§12), Next dose (earliest
   `dueMeds` with status due), Tests (pending count).
3. **Ward layout** card: the bed plan (§3) at small height.
4. Aside **Needs you** (this page only), groups in this order, each row with one button:
   - Nurse calling / Called up to you: **Coming** (open) → **Seen** (going)
   - Result to see: **See**
   - Countersign (seniors): **Sign**
   - Discharge to sign (seniors, HOD): **Open**
   - Review asked of your team: **Answer**
   - Your jobs: **Done**
   - Handover (the on-call doctor, once sent): **Accept**
   - Rota (things waiting for me): **Open**
     Footer line "Calls first, then results, then what is waiting for your signature." Empty: "Nothing needs you right now."

## 3. Ward plan (bed map)

Reads `WARD_PLAN` (rooms Bay A, Bay B, Side room, Toilets; fixtures nurses' station, hand-wash, Resus),
`BED_STATES`, patients by `bed`.

- Bed: occupied shows initials and is tinted by score band; others show `BED_STATE_LABEL`. Score badge on the
  bed when ≥ 5 (red when ≥ 7). Round marker: tick (seen), dot (now), dashed ring (to see).
- Zoom: + (×1.25), − (×0.8), fit; drag to pan; view box never smaller than a quarter of the plan.
- Hover card: name, score pill, Problem (`nurseDx`), Nurse, Last vitals, Next vitals, Medicines due, Doctor
  called (`doctorCalledAt`), Ward round word; "Click for today's list".
- Above the plan: round bar "Ward round · Dr Kenneth Mwesigwa · from 09:30", progress, "2 of 6 seen · now at
  B9 John", **Round card** (→ Ward round page). Call chips, one per open call to me: "B4 · Ivan calling you
  12 min" (click selects the bed). Button **Try a call from a nurse**: picks a random patient without an open
  call and a random `SIM_CALL_REASONS`, to me (to the first MO when I am cons/HOD), urgency now if score ≥ 7,
  "30" if ≥ 5, else free; toast `"{Nurse} is calling you about {bed} {first name}: {why}"`.
- Click an occupied bed → toggles the **patient pane** beside the plan (stacks below at ≤ 1100 px): bed, score
  pill, close; name, who, day, dx; call strip with **Coming**; facts (Nurse, Ward round, Last vitals, Results
  to see); plan problems (names from `PLAN_BY_PROBLEM`); buttons **Chart**, **Round card**.
- No bed selected → the pane lists "Doctors today" with shift pills and a **Rota** link.
- Click a free/cleaning/held bed → leaves for a nurse-desk "Bed board" page (big plan; stats full, free,
  cleaning, reserved; "only the in-charge changes beds"). Doctors can do nothing there.
- Legend: In use, Free, Cleaning, Held; score 5–6, 7+; seen, now, to see.

## 4. Ward round

Reads `WARD_ROUND`, `PLAN_BY_PROBLEM`, `ENCOUNTERS`, `NURSE_SAYS`, `JOBS`. Stats: n/N seen · lead · started.
Two columns.

**Left**: patients sickest first; tag "Seen HH:MM" / "Now" / "To see". Click selects; for a non-HOD on an
unseen patient it also makes that patient the round's "now".

**Right: round card**

1. Header: avatar, name, who, bed, score pill; "Patient k of N on the round · day D on the ward"; ‹ › previous
   and next in list order; **Full chart**; **Review desk** (or "Review again" once reviewed today) → chart, Review tab.
2. Summary block (reused in Calls, Handover): Presenting complaint; Diagnosis + status tag (Working/Final);
   Associated; Differentials still open / excluded; "The nurse says" (+ "calling now" when a call is open);
   Vitals chips (latest set; each chip value, direction word from `vitalDirection`, "was X at HH:MM" from the
   set before; O₂ chip "on"); Results chips with **Mark {test} seen** for unseen abnormal ones and "Full panels ›"
   (→ chart Results tab); Pending tests with `PENDING_LABEL`.
3. **Plan by problem · keep, change or stop each order**. Per problem: name, summary, orders; each order shows
   its state tag (§12) and three choices `ORDER_DECISIONS`:
   - Keep: records the decision.
   - Stop: dialog "Stop · {order}". Medicine orders: "Why" from `ORDER_STOP_REASONS` (default "No longer
     needed"); also stops it on the treatment chart. Toast "Stopped: {order}".
   - Change: for a medicine → goes to the chart's Treatment tab with toast "To change a medicine, stop it here
     and prescribe it again". Others: dialog "Change · {problem}" with a text field prefilled with the order;
     toast "Changed: {text}".
   - **+ Order** (per problem) → Order dialog (§10). **+ Problem** → dialog "New problem · {patient}":
     `PROBLEM_CHIPS` (pick one), "Or write it", "Plan in a line (optional)"; neither → toast "Pick or write a
     problem"; else adds an empty problem, toast "Problem added: {name}".
4. **Jobs**: this patient's jobs, plus one button per `JOB_CHIPS` ("+ Chase the results" …). A tap creates the
   job for me if I am an intern, otherwise for the first intern on the list not Off; `from` = "round HH:MM";
   toast "Job for {Dr X}: {text}".
5. **Round note** chips `NOTE_CHIPS` (toggle).
6. Footer: **Later** (jump to the next unseen patient, no change) and **Seen · next patient**: stamps
   `seen[p] = time`, writes a note of kind "Ward round": "Seen on the ward round led by {lead}. {chips}.
   Added: …. Changed: …. Stopped: …." (or "Plan unchanged.") "Jobs: …"; moves "now" to the next unseen patient
   (sickest first); toast `"{name} seen · round note written · next: {bed} {name}"` or "Ward round finished:
   everyone seen".
   HOD sees all of it read-only.

## 5. Calls

Reads `DOCTOR_CALLS`. Stats: to you · to others · answered today. Button **Try a call from a nurse** (§3).

- **To you**: open/going calls to me, by urgency (`URGENCY_ORDER`) then longest waiting.
- **To others on the ward** (seniors, HOD): other doctors' open calls, with **I'll take it** → `to = me`,
  toast "You took the call from {Dr X}".
- **Answered**: done calls, newest first, with the answer and time.

**Open call card**: patient line, "from {nurse} to {doctor} · HH:MM · N min ago", score pill, urgency tag, the
reason, the round-card summary block, **Open the chart**, then:

- **Coming now** → state going, "coming now"; toast "{Nurse} sees that you are coming".
- **In 15 min** → state going; toast "{Nurse} sees: in 15 minutes".
- **Advice** → dialog below. **Call up** (only if there are seniors above me) → dialog below.
- A going call shows its tag and **Seen the patient** → state done, answer "Seen", time stamped, and the chart
  opens on the Review tab.

**Advice dialog** "Advice · {patient}" (wide). Left: the call reason, latest vitals, results, medicines on the
chart, and a live preview "What {Nurse} receives · also saved in the notes"; checkbox "Nurse read it back".
Right: `ADVICE_GROUPS` as chip groups (Monitor, Treat, Investigate, Call me back if); "Will you see the
patient?" `ADVICE_SEE` (default "now" when the call is urgent, else the round option); "Anything else".
Submit **Send the advice**: builds one message from the picks; each pick in `ADVICE_TESTS` also orders that
test (state take, due now + 10 min); adds a note "Advice by phone"; the call becomes going (if I am coming) or
done; toast "Advice sent to {Nurse} · n tests ordered · you are marked {eta}".

**Call up dialog** "Call up · {patient}": Who (seniors above me), How soon (`URGENCY_LABEL`; default now when
score ≥ 7, else 30), Why `CALL_UP_REASONS`, "Anything else" prefilled "{why}. NEWS2 {n}.". Submit **Call**:
new call from me to the senior (`fromDoctor`), my original call is closed with answer "Called up to {Dr X}";
toast "{Dr X} called · {urgency word}".

## 6. Results

Reads each patient's `labs`, `LAB_PANELS`, `LAB_REFERENCE`. Filter segments with counts: All · Results out ·
Pending · Not seen · Outside the range. Order: back first, critical, unseen, newest.

- **Result card** (state back): test, patient, bed, "back HH:MM", tags "Result out", "Critical"/"Outside the
  range", "seen by {Dr} HH:MM" or "not seen" + **Seen**. Collapsed line: chips of flagged analytes and "N
  others normal". Open (default open when unseen and abnormal): table Test · Result · Unit · Reference · Flag
  from the panel rows; flag by `labFlag(value, ref, sex)`.
- **Pending card**: `PENDING_LABEL[state]`, with due / taken (by whom) / sent (how) times, and "why".
- **Seen dialog** "{test} · {patient}": "What you did" `RESULT_ACTIONS` (default "Changed the plan" when the
  result is abnormal, else "No change needed"); "Also" `RESULT_ALSO` chips (default "Told the nurse"). Submit
  **Mark seen**: `seen = {by: me, t, act}`; "Repeat the test" adds the same test (take, due now + 60 min);
  adds a note "Result seen"; toast "{test} for {first name} marked seen" (undo).
- Cards view has a "Results tab" button that should open the chart's Results tab (in the prototype it lands
  on Review: bug).

## 7. Jobs

Reads `JOBS`. Toggle **Mine | Whole team**. Caption "Jobs come from the round card; tick when done".

- Row: tick box, text, patient + bed, who, `from`. Tick → `done = time`, toast "Done: {text}" (undo). A "Done"
  section lists finished ones. Empty: "Nothing to do." / "None yet."
- **Add a job** dialog: Patient (select), Job (`JOB_CHIPS` or free text), Who (doctors not Off, no HOD) →
  toast "Job for {Dr X}: {text}".
- HOD (no nav entry, but reachable): team list, boxes disabled.

## 8. Prescribing

Reads `TREATMENT_CHARTS`, `RX_WAITING`, `DRUG_CLASSES`, `DRUGS`, `PROBLEM_CLASS_MAP`. Stats: medicines on
charts · waiting for countersign. No dose is ever suggested anywhere; lines read "dose as prescribed" unless
the doctor typed one.

1. **Waiting for countersign** card: each `RX_WAITING` not countersigned. Seniors: **Countersign** → marks it,
   adds the dose to the nurse's due list, toast "{drug} countersigned · the nurse can give it now". Others see
   the tag "With a senior".
2. One card per patient: header (name, bed, dx, "no known drug allergies", score pill, **Chart** → Treatment
   tab, **Prescribe**); lines for regular and as-needed medicines: name; "route · dose · frequency · times";
   "from {day} · {prescriber}" or "as needed · {prescriber}"; "high-alert", "controlled drug"; **Stop** →
   dialog "Stop {drug} · {patient}" with `RX_STOP_REASONS` → removes it from the chart and due list, marks the
   linked plan order stopped, toast "{drug} stopped for {first name}". Stopped lines stay, greyed: "stopped
   HH:MM by {Dr} · {why}".

**Prescribe dialog** "Prescribe · {patient}" (xwide, three columns **What / How / Check**).

- Strip of tags: age and sex; bed and ward; "Weight not recorded" (or the weight); "! Kidney function:
  abnormal today" when a kidney result is flagged; "No known drug allergies"; "A senior countersigns" (interns).
- **What**: "For" (the plan's problems, one choice); search box over classes and drugs; classes mapped to the
  problem (`PROBLEM_CLASS_MAP`, else `DEFAULT_CLASSES`) first, captioned "Draft map, not CSO-signed"; drugs of
  the chosen class; "Stock: not linked".
- **How**: drug name with tag "Not verified"; form; "No verified regimen yet: type the dose."; Dose (text) +
  unit `DOSE_UNITS`; Route (the drug's `routes`); How given `HOW_GIVEN[route]`; How often `FREQUENCIES`;
  Course `COURSES`; Start `STARTS` (default next round time).
- **Check**: "Will read" sentence built from the fields; "Pharmacy not linked yet"; checks, each of three
  kinds: _stop_ (Already on the chart; Hyperkalaemia when a potassium result is critical and the drug raises
  potassium), _check_ (Kidney function abnormal; Cultures before antibiotics for `antibiotic` drugs), _info_
  (High-alert, Controlled drug, Countersign). Stop and check items need an answer from `CHECK_ANSWERS` before
  the button unlocks. Passed checks hide behind "Show n more checks".
- Gate text under the button, first that applies: "Choose a medicine" / "Type the dose" / "Choose the unit" /
  "Choose the route" / "Choose how often" / `Answer "{check}" to continue` / "Ready. The nurse sees it on the
  treatment chart once you prescribe."
- Button: "Prescribe"; "Override and prescribe" when a stop check was answered; interns get " · countersign".
- Save: adds to the chart (as-needed when the frequency is "as needed", else regular with the frequency's
  times), adds an order line under the chosen problem, and for non-interns a due dose. Interns: recorded in
  `RX_WAITING` as not countersigned. Toast "{drug} is on {first name}'s treatment chart · the nurse sees it
  now" or "{drug} prescribed · waiting for a senior to countersign".

## 9. Reviews ("Reviews and consults")

Reads `REVIEWS`. Stats: asked of your team · waiting for a reply.

- **Asked of your team** (dir in): name, who, where, from, question, urgency, time, state. **Answer** → dialog
  "Review · {name}": `REVIEW_ANSWERS` + "Advice or note" → state Accepted or Replied; toast "Answered {from}".
- **Your team asked** (dir out): patient, to, question, state; **Their reply ▸** fakes the other team's
  answer (`REVIEW_SIM_REPLY`), state Replied, toast "{team} replied".
- **Ask for a review** dialog: Patient, Which team `REVIEW_TEAMS`, How soon `REVIEW_URGENCY` (default
  "Today"), Question (required) → new outgoing review "Sent"; toast "Review asked of {team}".

## 10. Patient chart

Opened from any list. Header: ← back; "Nurse {name} · {bed} · {room}"; name; "{who} · day {day} on Ward 3B ·
{dx} · no known drug allergies"; score pill; round tag. Actions: **Round card**, **Prescribe** (§8),
**Order**, **Call up** (if seniors above me; §5), **Clerking desk** (toast "On the real desk this opens
MedSync's clerking desk for this admission, as it is").

**Stay bar**: live counter "On the ward d hh:mm:ss" (from the first vitals set); "Day n · admitted {date}"; a
seven-day strip with a dot per review that day, earlier/later week arrows; picking a day shows that day's
reviews as pills (→ Notes tab) and re-dates the diagnosis block.

**Diagnosis block** "Diagnosis · today, day n" (or the picked day): complaint, diagnosis + status,
associated, differentials, "changes this day" from `DIAGNOSIS_EVENTS` (or "on admission"), that day's vitals.
For an earlier day the block is rebuilt by undoing later events.

**Tabs**: "Review · due today" / "Review · done HH:MM" | "Plan · n problems" | "Observations" | "Treatment
chart · n" | "Results · n to see" | "Notes · n". A persistent button **Start today's review** / **Review again**.

**Review tab**

- "Today" day line: chips in time order for vitals taken, vitals due, medicines, samples, results, notes,
  calls, ward round; a Now marker; late items tagged; hover shows details.
- Not reviewed: the **Review desk** inline, six steps `REVIEW_DESK.steps` with status under each ("To do",
  "Done", "n answered", "Carried", "n updated", "To do · vitals in") and "n of 6 done":
  1. Concerns: "No new concerns" box, `concerns` chips, "From the nurses" (the nurse-says line and call
     reasons), "In the patient's words".
  2. Systems: each of `systems` Not asked / No / Yes.
  3. History: `HISTORY_FIELDS` from `HISTORIES`, read-only until **Update**; tag "from admission" or "may change".
  4. Examination: latest vitals chips; `general` chips; "Systems examination" text ("Same as the last review"
     copies the previous one).
  5. Impression: course `course`; diagnosis Keep / Confirm as final / Change it (+ new diagnosis); each open
     differential Keep open / Exclude (+ why); "Add a differential".
  6. Plan: per problem each order Keep / Stop, "Add" chips `addOrders`; "Overall" `overallPlan` (default
     "Continue the current plan"); "Anything else". Caption "Signing puts these changes on the Plan tab and
     the nurse desk. Medicines are changed on the Treatment chart."
     Right: live narrative **Note** in seven paragraphs (Patient, Concerns, Systems review, History, Examination,
     Impression, Plan), the paragraph of the current step highlighted. Draft survives leaving the page.
     **Sign the review note**: note of kind "Ward review"; stops and adds applied to the plan (adds matching
     kidney/count/culture also create a sample to take; "Vitals 2-hourly" replaces the observation order);
     diagnosis, differentials and histories updated with new `DIAGNOSIS_EVENTS`; toast "Review signed · now in
     {first name}'s Notes" (+ " · diagnosis updated").
- Reviewed: a bar "Reviewed HH:MM by {Dr}" and the signed note(s).

**Plan tab**: "From today's review" box (overall items, stops, adds) or "Not reviewed yet today" + start
button; **+ Order**, **+ Problem**; problems and orders exactly as on the round card; a line about the
nursing care plan (count of `nursingCare` items).

**Order dialog** "Order · {patient}": tick lists `ORDER_CATALOGUE` (Tests "the nurse sees a sample to take",
Imaging, Nursing, Observations: "No change" + the list), "For which problem", note "Medicines go through
Prescribe." Submit: tests become labs (take; due = next 10-minute mark after now + 20; tube `SAMPLE_TUBES` or
`DEFAULT_TUBE`), others become orders; toast "Ordered: a, b · on the nurse's plan now" or "Nothing ticked".

**Observations tab** (read-only): score pill + next vitals; trend card (window `OBS_WINDOWS`, sign tabs
`VITAL_SIGNS`, a one-line plain reading of the trend, chart with the normal band, `TREATMENT_EVENTS` markers,
"next set due", hover values); NEWS2 panel (score ring, frequency text from `vitalsEveryMin`, change since the
last set, "Driving the score" = parts with points, score over time with 0–4 / 5–6 / 7+ zones); **Every set**
table, newest first, 8 rows then "Show all n rows", with a "BP class" picker (`BP_SCHEMES`, `classifyBP`);
fluid in/out totals (`fluids`).

**Treatment chart tab**: prescriptions list as in §8; then the nurse's record, read-only: allergies banner;
regular medicines grid (rows = medicine × time, columns `TX_DAYS`; cells show the giver's initials, a
`NOT_GIVEN_CODES` code from `TX_EXCEPTIONS`, "late", or blank); IV fluids (`ivFluids` bags); as-needed log;
once-only; glucose and `INSULIN_CORRECTION` panel for p2 (`glucose`, `GLUCOSE_ORDERED`, `glucoseStatus`);
fluid balance with the urine panel (§12); key of codes.

**Results tab**: this patient's result cards and pending block (§6); **Order a test** (Order dialog).

**Notes tab**: filter All / Ward doctors / Nurses / Other teams, plus author chips; newest first; ward reviews
shown as the signed narrative. **Write a note** dialog: Kind `NOTE_KINDS`, "Tap any" `NOTE_CHIPS`, Note; empty
→ toast "Nothing written"; else "Note saved".

## 11. Discharge, Handover, Rota, Calendar, Department

### Discharge

Reads `DISCHARGES`, `DISCHARGE_OPTIONS`. Stats: going home · waiting for a senior · signed.
Lists: "Going home · started today" and "Everyone else · least sick first". Row: "k of 5 ready · not yet: …"
(§12), state tag, button **Start discharge** / **Open** / **Check and sign** (seniors, HOD, on waiting).

Dialog "Discharge · {patient}" (xwide), five steps `steps`, each with To do / Done, and a live **Discharge
summary** aside (Patient, Diagnoses, Hospital course, Medicines on discharge, Follow-up, Advice):

1. Readiness: the five checks (✓ / !); "Fit to go" `fitToGo`; type `types` (Transfer shows "Transfer to");
   condition `conditions` (default Improved).
2. Diagnoses: primary + "Confirm as the final diagnosis"; secondary (the associated list, all ticked) + add;
   excluded; hospital course `course` (default "Improved on treatment"); key results (abnormal ones, ticked).
3. Medicines: each chart medicine Continue at home / Stop (default continue when by mouth, else stop); "Taken
   before admission" (history text) `preAdmission` (default restart); "Start new" `newMedicines`.
4. Follow-up: where `followUpWhere`; when `followUpWhen` (default 2 weeks); tests `repeatTests`.
5. Advice: `comeBackIf` (default "Fever comes back"); `taught` (default first two); language `languages`;
   "Send to the patient's Tether app" (ticked).
   Unmet checks show "! n checks not met … You can still sign; the note says so." Button: seniors/HOD **Sign the
   discharge** (state signed; note "Discharge summary"; diagnosis made Final if confirmed); others **Send to a
   senior to sign** (state waiting; "Save" when already waiting). Toasts: "{name}: discharge signed · summary in
   Notes and on the patient's app · the nurse's going-home checklist is open" / "{name}: summary sent to a senior to sign".

### Handover ("Handover to on call")

Stats: on-call doctor · ready n/N · "16:30 handover" (`HANDOVER`). Left: patients sickest first with "To do" or
the chosen watch label. Right card: summary block; plan-by-problem summary; **How they are tonight**
`HANDOVER_WATCH` (one choice); **For the night · if this, then that** `HANDOVER_IFS` chips; jobs left; results
to chase; "What the on-call doctor will read" (generated text). **Ready · next patient** (without a watch
choice: toast "Pick how they are tonight first.") / **Change**. Bar: "k of N ready · to Dr Ochieng, on call
17:00–08:00", **Send to Dr Ochieng** / **Send again** → toast "Handover sent to {Dr} · n not marked ready"
(sending with unready patients is allowed). The on-call doctor sees **Accept the handover** → "Handover
accepted · you hold the ward from 17:00". On-call doctor and HOD: read-only.

### Doctors' rota

Reads `DOCTORS.week`, `ROTA_TEAMS`, `SWAP_REQUESTS`, `LEAVE_REQUESTS`, `PAST_LOAD`. Stats: on the round today ·
on call tonight · swaps open · leave asked.

- **On duty now**: "On the ward" (R today, with `attendance` tag) and "On call tonight"; phone icon → toast
  "Calling {Dr X} · ext {n} (prototype)".
- **Team rota**: my grade's team (HOD: tabs "All rotas" + each team, with an overview table). Week | Month
  toggle; other periods → toast "Only this week is in the prototype". Tag "Published · locked" / "Draft".
  Team lead: **Unlock to edit** (toast "Unlocked. Changes now show as a draft until you publish."), **Fill
  gaps**, **Publish week** (toast "{team} week published. They see it, the head of department sees it, and the
  nurse desks show who to call."). Member: **Ask for a swap**.
- Coverage line "c of n shifts have someone · g short": per day, R and OC each count as covered when at least
  one person has it; `need` gives the wanted number ("Short by n", "Nobody on duty").
- Week grid: rows "Leave and off", "Ward round 08:00–17:00", "On call 17:00–08:00"; a card per person per
  day. Click: lead (unlocked) → move dialog `ROTA_MOVE_TO` with a rest-rule note (no ward round the morning
  after an on call); my own card → swap dialog; anyone else → toast with their extension.
- **Swap requests**: filters Needs me / Pending / All. Card: who, what for what, reason, three steps (asked →
  colleague accepts → lead approves), `trail`. Buttons by role: Accept ("Accepted · now with {lead}"), Decline
  ("Declined"), Approve ("Approved · the rota has changed and both doctors are told"; before the colleague
  accepted: "Waits for the colleague to accept first"), Reject ("Rejected"), Withdraw ("Withdrawn"). Approving
  swaps the two `week` entries.
- Swap dialog "Ask for a swap": Your shift, Kind `SWAP_KINDS`, Colleague (same team), their shift (swap only),
  Reason, preview with rest-rule warning. Toasts "Request sent to {Dr X}" / "Pick their shift to take" / "You
  have no shifts this week to swap".
- **Leave and days off**: list; lead: Approve ("Approved. n shifts are now open. Try Fill gaps.") / Decline;
  owner: Withdraw. Dialog "Ask for leave or a day off": Kind `LEAVE_KINDS`, From, To, Reason; "The last day is
  before the first day."; toast "Leave request sent to {lead}".
- **Who carries the load**: per doctor, last five weeks = `PAST_LOAD` (or `PAST_LOAD_DEFAULT`) + this week's
  R, OC and weekend shifts; load = R + 1.5 × OC; tag Heavy ≥ 1.25 × team average, Light ≤ 0.75 ×.

### Calendar ("Department calendar")

Reads `CALENDAR_EVENTS`. Stats: this week · you're going. Left: "The next 7 days" grouped by day (or one picked
day): time–end, title, "where · lead · you're going / asked to go", kind tag. Right: month grid (November 2026,
one month back to two forward), dots on days with events, tap a day; "Show the next 7 days".

- Who sees what: HOD all; others see ward items, events with no `tell`, those told to "All doctors", and their
  own group. "Going" = I lead it, I am in `going`, or it has no list.
- Event dialog: details, Lead, Told, Going, Cases. Non-HOD **Ask to go** → toast "Asked Dr Margaret Kisakye to
  add you to {title}". HOD: **Remove it**, agree to asks.
- HOD **+ Add** dialog "Add to the department calendar": What `CALENDAR_KINDS`, Title + `CALENDAR_SUGGESTIONS`,
  cases `DEATHS_TO_REVIEW` (mortality audit), Where `CALENDAR_PLACES`, Lead, Tell `CALENDAR_TELL`, date,
  Starts `CALENDAR_STARTS`, Lasts `CALENDAR_DURATIONS`, Repeats `CALENDAR_REPEATS`; preview warns about a
  clash, the lead being off/on call, a weekend. Toast "Added: {title} …".

### Department (HOD home, title `WARD.department`)

KPIs: Beds full %, Admitted, Discharged, Score 5+, Plan done, Escalated, Deaths, Discharges waiting. Table of
wards: live Ward 3B (counted from the data + `MONTH_FIGURES`) and `EXAMPLE_WARDS`; each row expands to
"Sickest n" patient cards; Show all / Hide all; **Open ›** (example wards: toast "{ward} is an example; only
Ward 3B is in the prototype"). "Escalated to you" cards (calls up to me). Right: the calendar with **+ Add**
and "Clinics running now" (`CLINICS`).

## 12. Clinical logic (exact)

- **NEWS2**: `news2Points` / `news2`; band `newsBand`; labels `LEVEL_LABEL`. Sorting "sickest first" = score desc.
- **Vitals frequency**: `vitalsEveryMin` (5+ hourly, 1–4 four-hourly, 0 twelve-hourly); overdue when due ≤ now.
- **Vital chip level**: 2 when that sign scores 3 points, 1 when it scores 1–2, else 0; O₂ "on" is level 1.
- **Order state tag**: obs → "Late" when vitals are overdue, else "Done {last vitals time}"; med → no dose in
  `dueMeds` "Not this shift"; given "Given {t}"; withheld/refused "Not given"; time passed "Late · {t}"; else
  "Due {t}"; o2, fluid, test → "Ongoing"; an order with a fixed `status` shows it; anything else "To do".
- **Plan %** = orders whose tag is a done/ongoing kind ÷ (orders not stopped + labs in take/taken); 100 when
  there is nothing. Opening values: p1 33, p2 33, p3 17, p4 33, p5 40, p6 50.
- **Discharge readiness**, five checks: score under 5 ("score N" / "score N, 5 or more"); "abnormal results
  seen"; "no open jobs"; "no open calls"; "prescriptions countersigned".
- **Lab flag** `labFlag`; **glucose** `glucoseStatus` (`GLUCOSE_TARGETS`); **BP class** `classifyBP`.
- **Urine** (fluid chart): target = 0.5 mL/kg/h × `WEIGHTS[p].kg` (60 kg when unknown). Rate over the last 6 h
  (or since `LAST_VOID_BEFORE_CHART`, default 06:00). Wording, first that applies:
  no urine rows and no `FLUID_LIMITS` → "Urine is not being measured on this chart. Start measuring if the
  doctor asks or the patient becomes unwell."; no rows and ≥ 6 h → "No urine recorded for N h on strict input
  and output. Check for retention (bladder scan if available) and tell the doctor."; rate < 0.3 → "Severely
  low: X mL/kg/h over the last N h. Tell the doctor now."; rate < 0.5 or mL/h under target → "Low: X mL/kg/h
  (Y mL/h) over the last N h, under the target." + ("Oliguria for 6 h: tell the doctor." at 6 h, else "Keep
  measuring; tell the doctor if it stays low."); else "Adequate: X mL/kg/h (Y mL/h) over the last N h."
- **Day of stay**: rows and headers print `Patient.day`; the stay bar counts from the first vitals set. They
  disagree for p2 (header day 1, stay bar Day 2). Pick one rule in the rebuild.

## 13. Cross-page flows

1. Nurse calls → chip on the plan, "Next up", Needs you, Calls. Coming → Seen → chart Review tab → sign review.
2. Round: Seen · next patient → round note in Notes, jobs to interns (Jobs page), order decisions on the Plan
   tab and the nurse's plan.
3. Result back → Results / Needs you → Seen dialog → note; optional repeat test appears as Pending.
4. Intern prescribes → Waiting for countersign (Prescribing, Needs you for seniors) → Countersign → nurse can
   give; discharge check "prescriptions countersigned" clears.
5. Discharge started by a junior → waiting → senior "Check and sign" → note + state signed.
6. Handover: mark each patient → Send → on-call doctor's Needs you → Accept.
7. Call up: junior's call closes, the senior gets a call "Called up to you".

## 14. Critique: what to fix in the rebuild

1. **Three things are all called "review"** (round "Seen", the six-step Review desk, consult "Reviews"), plus a
   red "Emergency review". Rename: "Ward round" (seen), "Daily review", "Consults"; the red item becomes a
   filter, see 2.
2. **"Emergency review" is a nav item that is not a page** and silently opens only the first sick patient; the
   top-bar pill does the same. Replace both with one pinned "Needs emergency review (n)" strip at the top of My
   patients listing every patient with score ≥ 7, each with Open chart and Call up.
3. **The Emergency button is a placeholder** sitting in the most prominent spot. Either wire it to the real
   resus flow or leave it out of the rebuild; a red button that opens an explanation teaches people to ignore it.
4. **"Doctors today" looks like a checklist but ticking does nothing**; only a toast. Make it a plain "On
   duty" list (name, role, on call, extension) with one clear action (call), or remove it from the sidebar
   since the rota page and the plan pane already show it.
5. **The same work appears in up to five places** (calls: Next up, Needs you, plan chips, Calls, chart;
   results: Next up, Needs you, round card, Results, chart). Keep one inbox ("Needs you", ordered calls →
   results → signatures) on the home page and make the pages the full lists; drop "Next up" and the plan chips.
6. **Top-bar segments duplicate the first three nav items.** Remove them; give the space to search and the
   emergency strip.
7. **Plan by problem exists four times** (round card, chart Plan tab, review step 6, handover) with slightly
   different controls (Keep/Change/Stop vs Keep/Stop). One component, one set of decisions, used everywhere.
8. **"Change" on a medicine order is a dead end**: it throws you to another tab with a toast telling you to
   stop and re-prescribe. Open the Prescribe dialog prefilled, and stop the old line on save.
9. **Undo is partial and the clock jumps.** Undo restores calls and jobs but not plan, chart, rota or calendar
   changes, so "Undone" can be untrue. Offer undo only where the whole change reverses, and stamp real time.
10. **Toasts are the only confirmation for clinical actions** (advice sent, discharge signed, prescription
    written) and several are too long to read in 2.6 s. Show the result in place (the row changes state, with
    who and when) and keep toasts short.
11. **The chart is overloaded above the fold**: header, stay bar with a ticking seconds counter, diagnosis
    block, six tabs, and on the first tab an inline six-step form. Drop the seconds counter, fold stay and
    diagnosis into one compact header, and open the daily review in a centred wide dialog.
12. **Clicking a free bed drops the doctor into a nurse "Bed board"** with nothing they can do, and the
    bed call indicator never lights for nurse-to-doctor calls. Free beds should be inert for doctors; a
    calling bed should be visibly marked (label + ring, not colour alone).
13. **Role differences are invisible.** Rota cells do different things depending on who clicks; countersign
    and sign buttons simply vanish for juniors; the HOD loses Jobs, Prescribing and Calendar with no
    explanation. Show disabled controls with a reason ("A senior signs this") and keep the nav stable.
14. **Handover lets you send with patients not marked ready** and only mentions it in a toast. Ask for
    confirmation listing the unready patients, and show the sent/accepted state on the page.
15. **Discharge can be signed with unmet safety checks** behind a small note. Require a typed reason when a
    check is unmet, and record it in the summary.
16. **The Table | Cards switch is one global setting** applied to very different lists, and the cards add
    data the table lacks (plan %, next dose). Pick one layout per page; put the extra figures in the row.
17. **Day of stay disagrees with itself** (header vs stay bar), and "day n" is shown in four formats. One
    rule, one format.
18. **Prescribing shows "Not verified", "Draft map, not CSO-signed", "Stock: not linked", "Pharmacy not linked
    yet" all at once.** Honest, but noisy; collapse into one banner at the top of the dialog.
19. **Search only filters the current list and Enter opens the first match without showing it.** Show a
    results list (bed, name, diagnosis) and open on an explicit choice.
20. **No empty, loading or error states** beyond a few one-liners, and sample "simulate" buttons ("Try a call
    from a nurse", "Their reply ▸") sit among real actions. Keep simulators out of the clinical UI (a
    separate demo control), and design the empty states.
