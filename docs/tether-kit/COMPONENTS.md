# Tether Kit: components to make

> The catalogue of every part, by tier, with use cases per workspace, is now `CATALOGUE.md` (library edition,
> 9 Dec 2026). This file stays as the earlier build list and the wave plan for the clinical systems.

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
| Icon set and sizes                       | Which lucide icon means what (allergy, flag, bed, dose…), one meaning each | Built  |
| Print styles                             | Notes, prescriptions and charts on paper                                   | Built  |

## 2. Controls

| Part                      | Purpose                                                         | Who   | Status           |
| ------------------------- | --------------------------------------------------------------- | ----- | ---------------- |
| Button, IconButton, Kbd   | Actions and shortcuts                                           | All   | Built            |
| Field, Input, Textarea    | Typed answers, with label, hint, error                          | All   | Built            |
| Select                    | One of many, native                                             | All   | Built            |
| Checkbox, Switch          | Yes or no                                                       | All   | Built            |
| Segments                  | One of two to four views                                        | All   | Built            |
| Chip, ChipGroup           | An answer among several                                         | All   | Built            |
| NumberInput               | A number with unit, step buttons and unit switch (kg/lb, °C/°F) | D N   | Built            |
| Combobox                  | Search and pick: a medicine, a diagnosis, a staff member        | All   | Built            |
| Menu                      | Actions behind a "more" button on a row                         | All   | Built            |
| RadioGroup                | One of several with a line of explanation each                  | All   | Built            |
| DateField, TimeField      | A date or time, typed, with quick picks (now, today 08:00)      | All   | Built            |
| DateOfBirthField          | Day, month, year boxes; age worked out; "estimated" option      | R     | Built            |
| PhoneField                | +256 and nine digits, grouped                                   | R A   | Built            |
| CodeField                 | Booking code or one-time code, boxed characters                 | R     | Built            |
| YesNoUnknown              | Three-way answer for history and checklists                     | D N   | Built            |
| ScaleInput                | 0 to 10 severity, pain score                                    | D N   | Built            |
| CountStepper              | A small count with minus and plus (episodes, pillows)           | D     | Built            |
| RichText                  | Free-text note with headings and lists                          | D     | Built            |
| SignaturePad / PinConfirm | Sign or co-sign with a PIN                                      | D N P | Built (PIN only) |
| FileDrop                  | Attach a scan or photo                                          | R A   | Built            |

## 3. Structure

| Part                | Purpose                                                    | Who   | Status |
| ------------------- | ---------------------------------------------------------- | ----- | ------ |
| Card, CardHead      | A surface and its header                                   | All   | Built  |
| Tabs                | Switch views in a panel                                    | All   | Built  |
| Dialog              | Centred landscape pop-up                                   | All   | Built  |
| AppShell            | Sidebar, top bar and content area for a workspace          | All   | Built  |
| SideNav             | Workspace navigation with counts and the place hue         | All   | Built  |
| PageHeader          | Title, context, the page's one primary action              | All   | Built  |
| Toolbar, FilterBar  | Search, filters, view switch above a list                  | All   | Built  |
| SplitPane           | List on the left, record on the right, resizable           | D N R | Built  |
| Rail                | The context column of a clinical desk                      | D N   | Built  |
| Section, Disclosure | A titled group that can open and close                     | All   | Built  |
| Stepper             | Where you are in a multi-step task, steps named            | D R   | Built  |
| CommandPalette      | Jump to a patient, a screen or an action from the keyboard | All   | Built  |
| Breadcrumb          | Hospital, ward, patient                                    | All   | Built  |

## 4. Data display

| Part                     | Purpose                                                         | Who   | Status |
| ------------------------ | --------------------------------------------------------------- | ----- | ------ |
| DataTable, TwoLine, Code | Dense sortable table; cards on a phone                          | All   | Built  |
| Props                    | A record's fields as aligned rows                               | All   | Built  |
| Stat, StatRow            | Operational figures                                             | A R   | Built  |
| Sparkline, Meter, SegBar | Trend, share, parts of a whole                                  | All   | Built  |
| Tag, Label, Count        | Work state, kind, count                                         | All   | Built  |
| Avatar                   | A person, by initials                                           | All   | Built  |
| Table extras             | Row selection, bulk bar, pager, column chooser, saved views     | A R   | Built  |
| GroupedList              | Rows under headed groups with counts (by ward, by level)        | All   | Built  |
| Timeline                 | Events in time order with who and when                          | D N A | Built  |
| Board                    | Columns of cards by stage (the line, bed flow)                  | R A N | Built  |
| KeyValueGrid             | Many labelled values in columns (a results panel)               | D P   | Built  |
| LineChart                | A measured series against time with reference bands             | D N   | Built  |
| BarChart                 | Counts by day or category                                       | A     | Built  |
| Heatmap                  | Load by hour and day                                            | A     | Built  |
| DiffText                 | What changed between two versions of a note or order            | D P   | Built  |
| Ticket, TicketLine       | The visit ticket as the desk sees it; a row per visit in a list | R N   | Built  |
| AvatarStack, PersonChip  | Several people; a person with role                              | All   | Built  |

## 5. Feedback and overlays

| Part              | Purpose                                                            | Who | Status |
| ----------------- | ------------------------------------------------------------------ | --- | ------ |
| EmptyState        | Nothing to show, and the next step                                 | All | Built  |
| Tooltip           | A hint on hover and focus; never the only place a fact lives       | All | Built  |
| Popover           | A small panel anchored to its trigger                              | All | Built  |
| Toast             | "Saved", "Sent to pharmacy"; never for something that needs action | All | Built  |
| Banner            | A message across a page or card: offline, read-only, draft         | All | Built  |
| ConfirmDialog     | Confirm a consequence in words; closes only by its buttons         | All | Built  |
| Skeleton, Loading | The shape of what is coming                                        | All | Built  |
| ErrorState        | Something failed: what, and what to do                             | All | Built  |
| SyncStatus        | Online, saving, saved, offline with queued changes                 | All | Built  |
| Notice            | An inline note under a field or row, in ink                        | All | Built  |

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
| PatientRow                      | A patient in any list: name, second identifier, place, score, flags  | All   | Built  |
| AllergyList                     | Substance, reaction, severity, who confirmed and when                | D N P | Built  |
| ProblemList                     | Active and past problems with dates and status                       | D     | Built  |
| MedicineLine                    | One medicine as it will read: name, dose, route, frequency, duration | D N P | Built  |
| MedicineList                    | Current, stopped and home medicines, with adherence                  | D N P | Built  |
| ResultRow                       | A lab value: number, unit, reference range bar, flag, previous value | D P   | Built  |
| ResultPanel                     | A set of results (full blood count) with what changed                | D P   | Built  |
| CriticalResult                  | A result that must be acknowledged, with who was told                | D N P | Built  |
| OrderLine                       | A test or task: what, why, urgency, stage                            | D N P | Built  |
| VitalInput                      | Record one vital with unit, site and "unable to measure"             | N R   | Built  |
| ObsSetForm                      | Record a full set; shows the score the engine returns                | N R   | Built  |
| ScoreBreakdown                  | A score, each input's points, and the band's response                | D N   | Built  |
| ConsciousnessInput (ACVPU, GCS) | The scale, each level named                                          | N D   | Built  |
| PainScale                       | 0 to 10 with words                                                   | N D   | Built  |
| FluidRow, FluidBalance          | Intake, output, running balance by hour                              | N D   | Built  |
| DoseCell                        | One due dose: due, given, late, omitted with reason, who gave it     | N     | Built  |
| TaskItem                        | A nursing or clinical task with due time and owner                   | N D   | Built  |
| HandoverCard                    | Situation, background, assessment, recommendation for one patient    | N D   | Built  |
| EncounterCard                   | One visit: when, where, who, why, outcome                            | D R   | Built  |
| DiagnosisPicker                 | Search and choose a diagnosis, with certainty                        | D     | Built  |
| IsolationTag, RiskTags          | Isolation, falls, pressure injury, pregnancy: icon and word          | N D   | Built  |
| CodeStatus                      | Resuscitation status, with its own "not recorded"                    | D N   | Built  |
| SignatureLine                   | Who signed or co-signed, role, time                                  | D N P | Built  |
| AuditTrail                      | Who changed what and when on a record (append-only)                  | D A   | Built  |
| RestrictedMask                  | A restricted item: present, hidden, and how to open it               | D N   | Built  |
| BodyMap                         | Mark a site on a figure, with the words beside it                    | D N   | Built  |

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

| Part                 | Purpose                                                         | Who   | Status            |
| -------------------- | --------------------------------------------------------------- | ----- | ----------------- |
| QueueRow             | A person in a line: level, reason, stage, wait                  | R     | Built             |
| WaitMeter            | A wait against the longest or a target                          | R A   | Built             |
| CheckInForm          | Find or register, confirm identity, send to triage or a clinic  | R     | Built             |
| PatientSearch        | Find by name, phone, code or number; shows likely duplicates    | R D N | Built             |
| BookingSlotPicker    | A day and a free time in a clinic                               | R     | Built             |
| ClinicCard           | A clinic today: room, hours, doctors, load                      | R A   | Built             |
| RoomStatus           | Who is in which room and whether they can take the next patient | R     | Built             |
| StaffRow, RoleTag    | A staff member, role, department, state                         | A     | Built             |
| RosterGrid           | Who works when, by day and shift                                | A     | Built             |
| AssignmentBoard      | Patients to nurses, or doctors to clinics                       | A N   | Built             |
| ApprovalItem         | A request to approve or reject, with what will change           | A     | Built             |
| OccupancyBar         | Beds by state for a ward or the hospital                        | A N   | Built (as SegBar) |
| PaymentLine, Receipt | A fee, how it was paid, the receipt number                      | R     | Built             |
| StockLine            | A ward or pharmacy item: on hand, minimum, expiry               | N P   | Built             |
| ActivityFeed         | What happened across the hospital, filtered                     | A     | Built             |
| ReportTile           | A figure with its period and comparison, for reports            | A     | Built             |

### Dense work surfaces

Added for busy lists and dashboards. Every small thing in a row has one fixed shape, so rows line up.

| Part                             | Purpose                                                                       | Who     | Status |
| -------------------------------- | ----------------------------------------------------------------------------- | ------- | ------ |
| WorkList, WorkRow                | Dense rows whose parts share columns; a row unfolds its detail (M4)           | D N R A | Built  |
| SheetTable                       | A spreadsheet-like grid with an active cell and other people's cells          | D N A   | Built  |
| MorphCard                        | A short card that unfolds in place into its full form (M4)                    | D N R A | Built  |
| Meta, ProgressRing, ProgressBar  | An icon and a count; a fraction as a ring or a bar                            | all     | Built  |
| Stage, EntityChip, Pips          | A dot and a word; a lettered tile and a name; a priority in bars              | all     | Built  |
| StatusTabs, ViewToggle, Presence | Tabs with counts; rows, sheet or cards; who else is here                      | all     | Built  |
| PillSelect                       | A tinted value that opens to change it                                        | D N R A | Built  |
| AccessList, TokenInput           | Who can open something and in what role; typed names that become chips        | D A     | Built  |
| SwitchRow, Unfold, CopyLine      | A setting as a row that reveals what follows; a reference to copy             | all     | Built  |
| CheckList                        | Tasks as pills: a tick strikes the words, then the item sinks to the end (M5) | D N     | Built  |
| ScheduleGrid                     | A day by person or room: slots by state, the now line, gaps, a detail card    | D N R A | Built  |
| Outcome                          | The end of a short flow: what was done, the key figure, what next             | all     | Built  |

### Glance parts

Added for reading a patient, a ward or a day at a glance. Each part is shown in several uses on the parts page; samples there are labelled.

| Part           | Purpose                                                                         | Who     | Status |
| -------------- | ------------------------------------------------------------------------------- | ------- | ------ |
| FloatCard      | A small card that floats open on rest or press: a bed, a person, an order       | D N R A | Built  |
| PeopleStack    | Overlapping avatars that unfold into a list: who is on duty, who is in the room | all     | Built  |
| FlagTiles      | A grid of readings, each filled with its own flag colour and word               | D N     | Built  |
| SideLayout     | Main work with a side column that scrolls on its own                            | all     | Built  |
| ActionQueue    | Things waiting for you, grouped, each with its one action                       | D N R A | Built  |
| TrendChip      | A reading with its direction and what it was before, with a small line          | D N     | Built  |
| DueClock       | A ring for when the next check is due; late is said in words                    | D N     | Built  |
| RoundStrip     | A row of stops: done, now, still to do (ward round, clinic room)                | D N     | Built  |
| ShiftRibbon    | A day as a band of blocks with the now line (a shift, a theatre list)           | all     | Built  |
| ResultCompare  | One result now against before, with the reference only when given               | D N     | Built  |
| PatientActions | The main actions on a patient, each with a key (outside text boxes and dialogs) | D N     | Built  |

## 9. Build order

| Wave | Goal                                         | What                                                                                                                                                                                                                                                                                                                                                          |
| ---- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Any list or record screen can be built       | AppShell, SideNav, PageHeader, Toolbar; Combobox, Menu, NumberInput, RadioGroup, YesNoUnknown; table extras, GroupedList; Tooltip, Popover, Toast, Banner, ConfirmDialog, Skeleton, ErrorState; PatientRow, AllergyList, ProblemList, MedicineLine, ResultRow, OrderLine, VitalInput, ScoreBreakdown, TaskItem, risk tags, SignatureLine; QueueRow, WaitMeter |
| 2    | The three built screens become working desks | Date, time, phone and code fields; SplitPane, Rail, Stepper; Timeline, Board, LineChart; ObsSetForm, FluidBalance, DoseCell, MedicineList, ResultPanel, CriticalResult, HandoverCard, EncounterCard, CodeStatus; triage desk, clerking desk and observations chart made interactive; CheckInForm, PatientSearch, ClinicCard, staff rows                       |
| 3    | Prescribing, plan, rounds and admin          | RichText, PinConfirm, CommandPalette; BarChart, DiffText; DiagnosisPicker, AuditTrail; prescribing dialog, plan by problem, medicine round, fluid chart, results inbox, orders, ward plan; roster, assignments, payments, reports                                                                                                                             |
| 4    | The rest                                     | Handover, resus board, discharge, co-sign queue, dispensing queue, lab worklist; BodyMap, Heatmap, stock, print styles                                                                                                                                                                                                                                        |

## 10. Counts

| Class                     | Built                      | To make |
| ------------------------- | -------------------------- | ------- |
| 1 · Foundations           | 7                          | 0       |
| 2 · Controls              | 26                         | 0       |
| 3 · Structure             | 14                         | 0       |
| 4 · Data display          | 22                         | 0       |
| 5 · Feedback and overlays | 10                         | 0       |
| 6 · Clinical parts        | 37                         | 0       |
| 7 · Clinical systems      | 0 (3 read-only screens)    | 16      |
| 8 · Operations parts      | 16 (+22 dense, +11 glance) | 0       |

Classes 1 to 6 and 8 are built (the glance parts live in `components/tether-kit/glance.tsx`) and shown live on the parts page (`node scripts/tether-kit/build-previews.mjs <out> parts`,
source `scripts/tether-kit/parts.tsx`). The clinical systems in class 7 are what is left. A drawn signature pad is not
built; signing is by PIN.

Wave contents are a proposal for the owner. Anything that shows a dose, a threshold or clinical wording waits on a
signed source before it is built with real content (rule K4).
