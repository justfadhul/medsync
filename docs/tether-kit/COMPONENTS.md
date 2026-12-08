# Tether Kit: components to make

The list of parts for the staff kit, classified, with what is built and the order to build the rest. Rules for
every part: `RULEBOOK.md`. Staff screens only.

**Status:** Built = in `components/tether-kit` today. Wave 1 to 4 = build order (section 9).
**Who:** D doctor · N nurse · R reception and triage · P pharmacy and lab · A hospital admin · All.

A part earns a place only if two or more screens need it, or if it carries a safety rule that must not be
rebuilt by hand (rulebook section 14, step 1).

## How the parts are classified

| Class                     | What it is                                         | Holds clinical meaning? | Data                         |
| ------------------------- | -------------------------------------------------- | ----------------------- | ---------------------------- |
| 1 · Foundations           | Tokens and constants                               | No                      | None                         |
| 2 · Controls              | One thing a person presses or types into           | No                      | Props                        |
| 3 · Structure             | Containers, navigation, page furniture             | No                      | Props                        |
| 4 · Data display          | Shows values, rows and figures                     | No                      | Props                        |
| 5 · Feedback and overlays | Tells the person something, or interrupts          | No                      | Props                        |
| 6 · Clinical parts        | One patient fact or record, shown safely           | Yes                     | Props, tones from the caller |
| 7 · Clinical systems      | A whole clinical task, several parts and an engine | Yes                     | A `lib/` engine's payload    |
| 8 · Operations parts      | Running the hospital: queues, beds, people, money  | No                      | Props                        |

Classes 1 to 5 know nothing about medicine. Classes 6 and 7 carry the safety rules (K1 to K7). A class 7 system is
built only from parts in classes 2 to 6; if it needs something new, that part is made first, in its own class.

## 1. Foundations

| Part                                     | Purpose                                                                    | Status |
| ---------------------------------------- | -------------------------------------------------------------------------- | ------ |
| Colour tokens (light, dark)              | Ink, lines, accent, health, kinds, triage                                  | Built  |
| Type scale                               | Seven steps                                                                | Built  |
| Corners, heights, spacing                | 4/6/8/12; 24/28/32; 4 px grid                                              | Built  |
| Health colour maps (`health.ts`)         | The only place a health colour is named                                    | Built  |
| Focus, ease, one-line, numeric constants | Shared behaviour                                                           | Built  |
| Icon set and sizes                       | Which lucide icon means what (allergy, flag, bed, dose…), one meaning each | Wave 1 |
| Print styles                             | Notes, prescriptions and charts on paper                                   | Wave 4 |

## 2. Controls

| Part                      | Purpose                                                         | Who   | Status |
| ------------------------- | --------------------------------------------------------------- | ----- | ------ |
| Button, IconButton, Kbd   | Actions and shortcuts                                           | All   | Built  |
| Field, Input, Textarea    | Typed answers, with label, hint, error                          | All   | Built  |
| Select                    | One of many, native                                             | All   | Built  |
| Checkbox, Switch          | Yes or no                                                       | All   | Built  |
| Segments                  | One of two to four views                                        | All   | Built  |
| Chip, ChipGroup           | An answer among several                                         | All   | Built  |
| NumberInput               | A number with unit, step buttons and unit switch (kg/lb, °C/°F) | D N   | Wave 1 |
| Combobox                  | Search and pick: a medicine, a diagnosis, a staff member        | All   | Wave 1 |
| Menu                      | Actions behind a "more" button on a row                         | All   | Wave 1 |
| RadioGroup                | One of several with a line of explanation each                  | All   | Wave 1 |
| DateField, TimeField      | A date or time, typed, with quick picks (now, today 08:00)      | All   | Wave 2 |
| DateOfBirthField          | Day, month, year boxes; age worked out; "estimated" option      | R     | Wave 2 |
| PhoneField                | +256 and nine digits, grouped                                   | R A   | Wave 2 |
| CodeField                 | Booking code or one-time code, boxed characters                 | R     | Wave 2 |
| YesNoUnknown              | Three-way answer for history and checklists                     | D N   | Wave 1 |
| ScaleInput                | 0 to 10 severity, pain score                                    | D N   | Wave 2 |
| CountStepper              | A small count with minus and plus (episodes, pillows)           | D     | Wave 2 |
| RichText                  | Free-text note with headings and lists                          | D     | Wave 3 |
| SignaturePad / PinConfirm | Sign or co-sign with a PIN                                      | D N P | Wave 3 |
| FileDrop                  | Attach a scan or photo                                          | R A   | Wave 4 |

## 3. Structure

| Part                | Purpose                                                    | Who   | Status |
| ------------------- | ---------------------------------------------------------- | ----- | ------ |
| Card, CardHead      | A surface and its header                                   | All   | Built  |
| Tabs                | Switch views in a panel                                    | All   | Built  |
| Dialog              | Centred landscape pop-up                                   | All   | Built  |
| AppShell            | Sidebar, top bar and content area for a workspace          | All   | Wave 1 |
| SideNav             | Workspace navigation with counts and the place hue         | All   | Wave 1 |
| PageHeader          | Title, context, the page's one primary action              | All   | Wave 1 |
| Toolbar, FilterBar  | Search, filters, view switch above a list                  | All   | Wave 1 |
| SplitPane           | List on the left, record on the right, resizable           | D N R | Wave 2 |
| Rail                | The context column of a clinical desk                      | D N   | Wave 2 |
| Section, Disclosure | A titled group that can open and close                     | All   | Wave 1 |
| Stepper             | Where you are in a multi-step task, steps named            | D R   | Wave 2 |
| CommandPalette      | Jump to a patient, a screen or an action from the keyboard | All   | Wave 3 |
| Breadcrumb          | Hospital, ward, patient                                    | All   | Wave 3 |

## 4. Data display

| Part                     | Purpose                                                     | Who   | Status |
| ------------------------ | ----------------------------------------------------------- | ----- | ------ |
| DataTable, TwoLine, Code | Dense sortable table; cards on a phone                      | All   | Built  |
| Props                    | A record's fields as aligned rows                           | All   | Built  |
| Stat, StatRow            | Operational figures                                         | A R   | Built  |
| Sparkline, Meter, SegBar | Trend, share, parts of a whole                              | All   | Built  |
| Tag, Label, Count        | Work state, kind, count                                     | All   | Built  |
| Avatar                   | A person, by initials                                       | All   | Built  |
| Table extras             | Row selection, bulk bar, pager, column chooser, saved views | A R   | Wave 1 |
| GroupedList              | Rows under headed groups with counts (by ward, by level)    | All   | Wave 1 |
| Timeline                 | Events in time order with who and when                      | D N A | Wave 2 |
| Board                    | Columns of cards by stage (the line, bed flow)              | R A N | Wave 2 |
| KeyValueGrid             | Many labelled values in columns (a results panel)           | D P   | Wave 2 |
| LineChart                | A measured series against time with reference bands         | D N   | Wave 2 |
| BarChart                 | Counts by day or category                                   | A     | Wave 3 |
| Heatmap                  | Load by hour and day                                        | A     | Wave 4 |
| DiffText                 | What changed between two versions of a note or order        | D P   | Wave 3 |
| AvatarStack, PersonChip  | Several people; a person with role                          | All   | Wave 1 |

## 5. Feedback and overlays

| Part              | Purpose                                                            | Who | Status |
| ----------------- | ------------------------------------------------------------------ | --- | ------ |
| EmptyState        | Nothing to show, and the next step                                 | All | Built  |
| Tooltip           | A hint on hover and focus; never the only place a fact lives       | All | Wave 1 |
| Popover           | A small panel anchored to its trigger                              | All | Wave 1 |
| Toast             | "Saved", "Sent to pharmacy"; never for something that needs action | All | Wave 1 |
| Banner            | A message across a page or card: offline, read-only, draft         | All | Wave 1 |
| ConfirmDialog     | Confirm a consequence in words; closes only by its buttons         | All | Wave 1 |
| Skeleton, Loading | The shape of what is coming                                        | All | Wave 1 |
| ErrorState        | Something failed: what, and what to do                             | All | Wave 1 |
| SyncStatus        | Online, saving, saved, offline with queued changes                 | All | Wave 2 |
| Notice            | An inline note under a field or row, in ink                        | All | Wave 1 |

## 6. Clinical parts

One patient fact, shown safely. Every part here has a named missing state and takes its tone from the caller.

| Part                            | Purpose                                                              | Who   | Status |
| ------------------------------- | -------------------------------------------------------------------- | ----- | ------ |
| PatientBar, Fact                | Who this is; allergies and weight never hidden                       | All   | Built  |
| StatusTag, ScoreChip, TriageTag | Patient state, a score, a triage level                               | All   | Built  |
| VitalRows, VitalTile            | Latest vitals with points and trend                                  | D N R | Built  |
| ObsGrid                         | Observations by time, as the paper chart                             | N D   | Built  |
| FlagList                        | What the rules raised, and why                                       | D N   | Built  |
| NoteBlocks                      | The note as headed prose                                             | D     | Built  |
| BedStrip                        | Beds and their states, compact                                       | N A   | Built  |
| PatientRow                      | A patient in any list: name, second identifier, place, score, flags  | All   | Wave 1 |
| AllergyList                     | Substance, reaction, severity, who confirmed and when                | D N P | Wave 1 |
| ProblemList                     | Active and past problems with dates and status                       | D     | Wave 1 |
| MedicineLine                    | One medicine as it will read: name, dose, route, frequency, duration | D N P | Wave 1 |
| MedicineList                    | Current, stopped and home medicines, with adherence                  | D N P | Wave 2 |
| ResultRow                       | A lab value: number, unit, reference range bar, flag, previous value | D P   | Wave 1 |
| ResultPanel                     | A set of results (full blood count) with what changed                | D P   | Wave 2 |
| CriticalResult                  | A result that must be acknowledged, with who was told                | D N P | Wave 2 |
| OrderLine                       | A test or task: what, why, urgency, stage                            | D N P | Wave 1 |
| VitalInput                      | Record one vital with unit, site and "unable to measure"             | N R   | Wave 1 |
| ObsSetForm                      | Record a full set; shows the score the engine returns                | N R   | Wave 2 |
| ScoreBreakdown                  | A score, each input's points, and the band's response                | D N   | Wave 1 |
| ConsciousnessInput (ACVPU, GCS) | The scale, each level named                                          | N D   | Wave 2 |
| PainScale                       | 0 to 10 with words                                                   | N D   | Wave 2 |
| FluidRow, FluidBalance          | Intake, output, running balance by hour                              | N D   | Wave 2 |
| DoseCell                        | One due dose: due, given, late, omitted with reason, who gave it     | N     | Wave 2 |
| TaskItem                        | A nursing or clinical task with due time and owner                   | N D   | Wave 1 |
| HandoverCard                    | Situation, background, assessment, recommendation for one patient    | N D   | Wave 2 |
| EncounterCard                   | One visit: when, where, who, why, outcome                            | D R   | Wave 2 |
| DiagnosisPicker                 | Search and choose a diagnosis, with certainty                        | D     | Wave 3 |
| IsolationTag, RiskTags          | Isolation, falls, pressure injury, pregnancy: icon and word          | N D   | Wave 1 |
| CodeStatus                      | Resuscitation status, with its own "not recorded"                    | D N   | Wave 2 |
| SignatureLine                   | Who signed or co-signed, role, time                                  | D N P | Wave 1 |
| AuditTrail                      | Who changed what and when on a record (append-only)                  | D A   | Wave 3 |
| RestrictedMask                  | A restricted item: present, hidden, and how to open it               | D N   | Wave 2 |
| BodyMap                         | Mark a site on a figure, with the words beside it                    | D N   | Wave 4 |

## 7. Clinical systems

A whole task over an engine in `lib/`. Each is built from the parts above.

| System                  | Purpose                                                      | Engine                           | Who   | Status                          |
| ----------------------- | ------------------------------------------------------------ | -------------------------------- | ----- | ------------------------------- |
| Triage desk             | The line, the triage pop-up, level and re-checks             | `lib/triage`, `lib/clinic-floor` | R N   | Wave 2 (read-only screen built) |
| Clerking desk           | History by step, the note written as you go, flags           | `lib/clerking`                   | D     | Wave 2 (read-only screen built) |
| Observations chart      | Record, chart and escalate against NEWS2                     | `lib/emr/charts`                 | N D   | Wave 2 (read-only screen built) |
| Prescribing dialog      | Search, regimen, checks, "will read"                         | `lib/prescribing`                | D     | Wave 3                          |
| Plan by problem         | Problems, orders, monitoring and review per problem          | `lib/clerking/plan`              | D     | Wave 3                          |
| Medicine round (MAR)    | Due doses by hour, give, omit, co-sign                       | `lib/emr/charts`                 | N     | Wave 3                          |
| Fluid balance chart     | Running fluids, hourly in and out                            | `lib/emr/charts`                 | N D   | Wave 3                          |
| Results inbox           | New, abnormal and critical results to review and acknowledge | `lib/emr/results`                | D P   | Wave 3                          |
| Orders                  | Place, track and cancel tests and tasks                      | `lib/emr/orders`                 | D N P | Wave 3                          |
| Ward plan and bed board | The drawn ward, bed states, free beds by need                | `lib/wards`                      | N A   | Wave 3                          |
| Handover                | The ward's patients for the next shift                       | none yet                         | N D   | Wave 4                          |
| Resus board             | Timed events, roles, drugs given, in an emergency            | resus module                     | D N   | Wave 4                          |
| Discharge               | Summary, medicines to take home, follow-up                   | none yet                         | D N   | Wave 4                          |
| Co-sign queue           | Notes and orders waiting for a senior                        | none yet                         | D     | Wave 4                          |
| Dispensing queue        | Prescriptions to check, prepare and hand over                | `lib/prescribing/pharmacy`       | P     | Wave 4                          |
| Lab worklist            | Samples received, in progress, results to release            | lab module                       | P     | Wave 4                          |

## 8. Operations parts

| Part                 | Purpose                                                         | Who   | Status                          |
| -------------------- | --------------------------------------------------------------- | ----- | ------------------------------- |
| QueueRow             | A person in a line: level, reason, stage, wait                  | R     | Wave 1 (as table columns today) |
| WaitMeter            | A wait against the longest or a target                          | R A   | Wave 1                          |
| CheckInForm          | Find or register, confirm identity, send to triage or a clinic  | R     | Wave 2                          |
| PatientSearch        | Find by name, phone, code or number; shows likely duplicates    | R D N | Wave 2                          |
| BookingSlotPicker    | A day and a free time in a clinic                               | R     | Wave 3                          |
| ClinicCard           | A clinic today: room, hours, doctors, load                      | R A   | Wave 2                          |
| RoomStatus           | Who is in which room and whether they can take the next patient | R     | Wave 2                          |
| StaffRow, RoleTag    | A staff member, role, department, state                         | A     | Wave 2                          |
| RosterGrid           | Who works when, by day and shift                                | A     | Wave 3                          |
| AssignmentBoard      | Patients to nurses, or doctors to clinics                       | A N   | Wave 3                          |
| ApprovalItem         | A request to approve or reject, with what will change           | A     | Wave 2                          |
| OccupancyBar         | Beds by state for a ward or the hospital                        | A N   | Built (as SegBar)               |
| PaymentLine, Receipt | A fee, how it was paid, the receipt number                      | R     | Wave 3                          |
| StockLine            | A ward or pharmacy item: on hand, minimum, expiry               | N P   | Wave 4                          |
| ActivityFeed         | What happened across the hospital, filtered                     | A     | Wave 3                          |
| ReportTile           | A figure with its period and comparison, for reports            | A     | Wave 3                          |

## 9. Build order

| Wave | Goal                                         | What                                                                                                                                                                                                                                                                                                                                                          |
| ---- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Any list or record screen can be built       | AppShell, SideNav, PageHeader, Toolbar; Combobox, Menu, NumberInput, RadioGroup, YesNoUnknown; table extras, GroupedList; Tooltip, Popover, Toast, Banner, ConfirmDialog, Skeleton, ErrorState; PatientRow, AllergyList, ProblemList, MedicineLine, ResultRow, OrderLine, VitalInput, ScoreBreakdown, TaskItem, risk tags, SignatureLine; QueueRow, WaitMeter |
| 2    | The three built screens become working desks | Date, time, phone and code fields; SplitPane, Rail, Stepper; Timeline, Board, LineChart; ObsSetForm, FluidBalance, DoseCell, MedicineList, ResultPanel, CriticalResult, HandoverCard, EncounterCard, CodeStatus; triage desk, clerking desk and observations chart made interactive; CheckInForm, PatientSearch, ClinicCard, staff rows                       |
| 3    | Prescribing, plan, rounds and admin          | RichText, PinConfirm, CommandPalette; BarChart, DiffText; DiagnosisPicker, AuditTrail; prescribing dialog, plan by problem, medicine round, fluid chart, results inbox, orders, ward plan; roster, assignments, payments, reports                                                                                                                             |
| 4    | The rest                                     | Handover, resus board, discharge, co-sign queue, dispensing queue, lab worklist; BodyMap, Heatmap, stock, print styles                                                                                                                                                                                                                                        |

## 10. Counts

| Class                     | Built                   | To make |
| ------------------------- | ----------------------- | ------- |
| 1 · Foundations           | 5                       | 2       |
| 2 · Controls              | 12                      | 14      |
| 3 · Structure             | 4                       | 10      |
| 4 · Data display          | 12                      | 10      |
| 5 · Feedback and overlays | 1                       | 9       |
| 6 · Clinical parts        | 11                      | 26      |
| 7 · Clinical systems      | 0 (3 read-only screens) | 16      |
| 8 · Operations parts      | 1                       | 15      |

Wave contents are a proposal for the owner. Anything that shows a dose, a threshold or clinical wording waits on a
signed source before it is built with real content (rule K4).
