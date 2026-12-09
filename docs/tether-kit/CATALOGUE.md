# Tether Kit catalogue (library edition, first edition)

Every part in `components/tether-kit`, in tiers from the foundations up, with what each is for and which Tether
workspace uses it. The rules are in `RULEBOOK.md`. Staff workspaces only; the patient side is out of scope.

- **Edition:** first, 9 Dec 2026, with its second set the same day. 227 exported parts and helpers across 23
  source files.
- **See it live:** `node scripts/tether-kit/build-previews.mjs <out> library` (this edition's new and upgraded
  parts, `scripts/tether-kit/library.tsx`) and `... <out> parts` (every older part, `scripts/tether-kit/parts.tsx`).
- **Guard tests:** `npx vitest run tests/design/tether-kit.test.ts`.
- `COMPONENTS.md` is the earlier build list and its wave plan for the clinical systems; this file replaces it as
  the catalogue.

## How to read it

**Status**

| Word     | Means                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------- |
| exists   | Built before this edition and not changed by it.                                                     |
| upgraded | Built before; changed in this edition. The line, or section 12, says what changed. Props only added. |
| new      | Added in this edition.                                                                               |
| proposed | Not built. Listed at the end of section 11 with the reason.                                          |

**Workspaces:** D doctor · N nurse · R reception and triage · C clinician (other clinical staff) · HA hospital
admin · SA super admin · All.

**Inspired by:** `B1` to `B17` are pins on the owner's board (section 1). `Dash` means the part came from the
doctor and ward dashboard work (`glance.tsx`, `dense.tsx`). `attio` is the study recorded in the rulebook.

## 1. The reference board

The board (`pinterest.com/fadhulusama/tether-ui-board`) was read on 9 Dec 2026 through its public feed: 17 pins,
all still images in the feed. No video was served to the feed, so any motion on the board was **not** seen; the
notes below are from the still frames only. Pins are inspiration, not instructions: where a pin breaks a rule, the
idea was taken and the rule kept.

| Pin | What it shows                                                        | Taken into the kit                                                      | Left out, and why                                                         |
| --- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| B1  | A summary card: figure, small trend chart, a setting row, a link row | `ListRow` (the link row), `SwitchRow`, `Stat` with `Sparkline`          | The orange gradient under the line (rule E4); 24 px corners (rule E2)     |
| B2  | Schedule send: a day select and a time select over a month calendar  | `Calendar`, `DatePicker`; `TimeField` already covers the time           | The frosted glass panel (rule E1)                                         |
| B3  | An appointment request in a pop-up, with "3 of 12" and Approve       | `RecordPager`; the recipe "detail dialog" (section 10)                  | Nothing; it is already a centred dialog                                   |
| B4  | Projects as a Gantt chart                                            | `SpanChart` (section 11)                                                | Red and blue bars as decoration (rule C1)                                 |
| B5  | A node map with an outliner and a context menu                       | `TreeNav`, `NodeCanvas`, `ContextMenu`; `Menu` gains arrow keys         | Editing on the canvas: the first edition shows, pans and selects          |
| B6  | An activity heatmap with a hover card                                | `Heatmap` exists; `LineChart` gains a read-out (`ChartReadout`)         | Two hues blended in one row (rule E4)                                     |
| B7  | A month timeline with a pop-up list of the day's jobs                | `ScheduleGrid` and `RosterGrid` exist; `RowList` for the pop-up list    | Colour-coded bars with no legend (rule C6 needs one)                      |
| B8  | Chart cards with rainbow gradient lines                              | `LineChart`, `Stat`, `ReportTile` exist                                 | Gradients between hues, glow (rule E4). Charts stay in ink                |
| B9  | The anatomy of a sidebar: groups, sub-items, a count, folders        | `TreeNav`; `Count` gains `max`; `SideNav` exists                        | Nothing                                                                   |
| B10 | A fleet desk: tree, list cards with switches, tabs, a detail pane    | `TreeNav`, `ListRow` with an `action`, `Tabs` arrow keys, `SplitPane`   | Green and red state words on a non-clinical state (rule C1): use `Tag`    |
| B11 | A finance dashboard: stat tiles, toolbar, charts, an insights list   | `Grid`, `Stat`, `Toolbar`, `Segments`, `RowList`                        | Green and red deltas (rule N4: an arrow, a number and a word, in ink)     |
| B12 | An activity panel sliding from the right, a timeline of small cards  | `Timeline` (its events already take a `detail`), `Banner` gains dismiss | The side sheet: in Tether it is a centred `Dialog` or a `Rail` (rule L4)  |
| B13 | An accordion with an icon on each row                                | `Accordion`                                                             | The 28 px type and pill corners (rules Y1, E2)                            |
| B14 | A date picker and a time list with AM and PM                         | `Calendar`, `DatePicker`                                                | AM and PM: Tether uses the 24-hour clock (`TimeField`)                    |
| B15 | Navigation parts: trees, menu rows with counts, active rows          | `TreeNav`, `ListRow`, `Count`                                           | The green "active" fill and the blue left bar on the active row (C1, E4)  |
| B16 | Field states: focus, error, success, reveal password, select, date   | `PasswordField`, `Input` gains a trailing slot, `DatePicker` error edge | Red error and green success edges: an error is ink with an icon (rule A2) |
| B17 | A prompt composer: status strip, context chip, attach, send or stop  | `Composer`                                                              | The green "running" tint (rule C1). `VoiceInput` is a separate part       |

## 2. Foundations

| Part                                                          | Status | File         | What it is for                                                                    | Workspaces | Inspired by |
| ------------------------------------------------------------- | ------ | ------------ | --------------------------------------------------------------------------------- | ---------- | ----------- |
| Tokens (`tk-*` colours, 7 type steps, 4 corners)              | exists | `kit.css`    | The only source of colour, type size, radius, ease and shadow                     | All        | attio       |
| `cx`, `ICON`, `FOCUS`, `EASE`, `NUM`, `LABEL`                 | exists | `core.ts`    | Class joiner, icon stroke, the one focus ring, the one transition, tabular digits | All        |             |
| `TOUCH`, `ONE_LINE`, `UNFOLD`, `ARRIVE`, `arrive`             | exists | `core.ts`    | 40 px touch target, the tag's one line, the one sanctioned movement (rule M4)     | All        |             |
| `OFF`                                                         | new    | `core.ts`    | The look of a control that cannot act and says why (rule S4)                      | All        |             |
| `roveKeys`                                                    | new    | `core.ts`    | Arrow keys, Home and End inside a group: one tab stop (rule X1)                   | All        | B5, B15     |
| `HEALTH_FILL`, `HEALTH_TEXT`, `TRIAGE_FILL`, `EMERGENCY_FILL` | exists | `health.ts`  | The only place a health or triage colour is named (rule C1)                       | D N R C    |             |
| Icon names                                                    | exists | `icons.ts`   | One icon per meaning, so the same thing never has two pictures                    | All        |             |
| `Stack`, `Row`                                                | new    | `layout.tsx` | Things under one another, or side by side and wrapping, on the 4 px grid          | All        | B11         |
| `Grid`                                                        | new    | `layout.tsx` | Equal columns that drop to fewer as the width narrows: tiles, cards, panels       | All        | B8, B11     |
| `Divider`                                                     | new    | `layout.tsx` | A hairline between things, with a name ("Earlier today") or upright in a row      | All        | B12         |
| `VisuallyHidden`                                              | new    | `layout.tsx` | Words for a screen reader only                                                    | All        |             |
| `TextLink`                                                    | new    | `layout.tsx` | A link in text or a row: accent and underlined; says when it leaves the app       | All        | B12         |
| `Kbd`                                                         | exists | `button.tsx` | A keycap for a shortcut                                                           | All        |             |

## 3. Controls

| Part                                  | Status   | File         | What it is for                                                                                         | Workspaces | Inspired by |
| ------------------------------------- | -------- | ------------ | ------------------------------------------------------------------------------------------------------ | ---------- | ----------- |
| `Button`                              | upgraded | `button.tsx` | The action. Upgraded: `trail` icon after the words, `block` full width                                 | All        | B2, B3      |
| `IconButton`                          | upgraded | `button.tsx` | An action as an icon in a row or header. Upgraded: `busy`, `disabledReason`, a look when off           | All        | B11         |
| `Checkbox`                            | upgraded | `form.tsx`   | Yes or no in a form. Upgraded: a `note` line, `disabledReason` shown under the label                   | All        | B3          |
| `Switch`                              | upgraded | `form.tsx`   | Yes or no that applies at once. Upgraded: `disabledReason`                                             | All        | B1, B10     |
| `Segments`                            | upgraded | `form.tsx`   | Two to four views, all visible. Upgraded: one tab stop; arrow keys move and choose                     | All        | B11, B14    |
| `Chip`, `ChipGroup`                   | upgraded | `form.tsx`   | An answer among a handful, one or many. Upgraded: `disabledReason` on a chip                           | D N R C    |             |
| `RadioGroup`                          | upgraded | `inputs.tsx` | One of several, each with a line of explanation                                                        | All        |             |
| `YesNoUnknown`                        | exists   | `inputs.tsx` | Three answers, because "not asked" is not "no"                                                         | D N R C    |             |
| `ScaleInput`, `CountStepper`          | upgraded | `inputs.tsx` | A 0 to 10 scale; a small count with minus and plus                                                     | D N C      |             |
| `Menu`                                | upgraded | `inputs.tsx` | The actions behind "more". Upgraded: focus lands on the first action; arrow keys, Home and End move    | All        | B5          |
| `PillSelect`                          | exists   | `dense.tsx`  | A value changed in place, drawn as the tag it is                                                       | D N HA     | Dash        |
| `ViewToggle`                          | upgraded | `dense.tsx`  | Switch how one list is drawn: rows, sheet, board                                                       | D N HA     | Dash        |
| `Tag`                                 | exists   | `tag.tsx`    | A work state: to do, doing, live, done. Never a colour of health                                       | All        |             |
| `Label`                               | exists   | `tag.tsx`    | A category or a place, in one cool hue                                                                 | All        |             |
| `StatusTag`, `ScoreChip`, `TriageTag` | exists   | `tag.tsx`    | The patient's state, a score, a triage level: icon, word and the signed colour                         | D N R C    |             |
| `Count`                               | upgraded | `tag.tsx`    | A number beside a tab or heading. Upgraded: `max` ("99+", full number still read), `label` for readers | All        | B9, B15     |

## 4. Inputs

| Part                             | Status   | File          | What it is for                                                                        | Workspaces | Inspired by  |
| -------------------------------- | -------- | ------------- | ------------------------------------------------------------------------------------- | ---------- | ------------ |
| `Field`                          | exists   | `form.tsx`    | Label, control, then hint or error. Wraps every input below                           | All        | B16          |
| `Input`                          | upgraded | `form.tsx`    | One line of text. Upgraded: a `trail` slot inside the edge, `inputRef`                | All        | B16          |
| `Select`, `Textarea`             | upgraded | `form.tsx`    | Many choices; several lines of text                                                   | All        | B16          |
| `SearchField`                    | new      | `library.tsx` | The one search box: clear, busy, shortcut, results read out. Lists, desks, pickers    | All        | B3, B10      |
| `PasswordField`                  | new      | `library.tsx` | A password or PIN that can be shown while typed. Sign-in, PIN set-up, account pages   | All        | B16          |
| `Calendar`                       | new      | `library.tsx` | A month of days to choose from, Monday first, with reasons on days that are closed    | R HA D N   | B2, B14, B16 |
| `DatePicker`                     | new      | `library.tsx` | A day chosen from a calendar under a button. Booking, rostering, leave, report ranges | R HA D N   | B2, B14      |
| `DateField`, `TimeField`         | exists   | `inputs.tsx`  | A date or 24-hour time the person types, with quick picks                             | All        | B14          |
| `DateOfBirthField`, `ageFromDob` | exists   | `inputs.tsx`  | A date of birth as three boxes, with the age                                          | R D N C    |              |
| `NumberInput`                    | upgraded | `inputs.tsx`  | A number with its unit inside the edge                                                | D N C      |              |
| `PhoneField`, `groupPhone`       | exists   | `inputs.tsx`  | A phone number after a fixed country code                                             | R HA       |              |
| `CodeField`                      | exists   | `inputs.tsx`  | A booking code or one-time code                                                       | R All      |              |
| `Combobox`                       | upgraded | `inputs.tsx`  | Search and pick one of many                                                           | All        | B16          |
| `TokenInput`                     | upgraded | `dense.tsx`   | Type a name and it becomes the person: assign, share, invite                          | D N HA SA  | Dash         |
| `RichText`                       | exists   | `inputs.tsx`  | A note with headings, bold and lists                                                  | D N C      |              |
| `FileDrop`                       | exists   | `inputs.tsx`  | Attach a scan or photo: drop or browse, each file listed and removable                | R D HA SA  |              |
| `PinConfirm`                     | exists   | `inputs.tsx`  | Sign or co-sign with a PIN                                                            | D N C      |              |
| `CopyLine`                       | exists   | `dense.tsx`   | A reference to copy, with a button that says it was copied                            | R HA SA    | Dash         |

## 5. Feedback

| Part                                   | Status   | File                     | What it is for                                                                          | Workspaces | Inspired by |
| -------------------------------------- | -------- | ------------------------ | --------------------------------------------------------------------------------------- | ---------- | ----------- |
| `Banner`                               | upgraded | `feedback.tsx`           | A message across a page: offline, read-only, a draft. Upgraded: own `icon`, `onDismiss` | All        | B12         |
| `Notice`                               | exists   | `feedback.tsx`           | One line of help under a field or row                                                   | All        |             |
| `ToastRegion`, `useToasts`             | upgraded | `feedback.tsx`           | "Saved", "Sent". Upgraded: the dismiss button shows focus; its name can be passed       | All        |             |
| `Skeleton`                             | upgraded | `feedback.tsx`           | The shape of what is loading. Upgraded: `shape` of lines, rows or a card                | All        |             |
| `Loading`                              | exists   | `feedback.tsx`           | A spinner with words, for a wait over a second                                          | All        |             |
| `ErrorState`                           | exists   | `feedback.tsx`           | Something failed: what, and what to do                                                  | All        |             |
| `EmptyState`                           | upgraded | `surface.tsx`            | Nothing to show, said plainly, with the next step. Upgraded: an optional `icon`         | All        |             |
| `SyncStatus`                           | exists   | `feedback.tsx`           | Saved, saving, or offline with changes waiting                                          | D N R C    |             |
| `Outcome`                              | exists   | `dense.tsx`              | How an action ended: what happened, the reference, the detail                           | R HA D     | Dash        |
| `ProgressBar`, `ProgressRing`, `Meter` | exists   | `dense.tsx`, `spark.tsx` | How far through, or how much of a whole, always with its number                         | All        | Dash        |
| `Tooltip`                              | upgraded | `feedback.tsx`           | A hint on hover and focus. Never the only place a fact lives                            | All        | B6          |

## 6. Navigation

| Part                       | Status   | File                    | What it is for                                                                                    | Workspaces | Inspired by      |
| -------------------------- | -------- | ----------------------- | ------------------------------------------------------------------------------------------------- | ---------- | ---------------- |
| `AppShell`, `SideNav`      | exists   | `structure.tsx`         | A workspace: grouped navigation at the side that collapses, a bar on top, the page                | All        | B9, B10          |
| `TreeNav`                  | new      | `library.tsx`           | Places inside places: wards in a block, clinics in a department, document folders. Full tree keys | HA SA D N  | B5, B9, B10, B15 |
| `PageHeader`               | exists   | `structure.tsx`         | The top of a page: where you are, what this is, the one primary action                            | All        |                  |
| `Breadcrumb`               | upgraded | `structure.tsx`         | Where the page sits. Upgraded: a crumb can be a link (`href` or `onGo`); the last never is        | All        |                  |
| `Tabs`                     | upgraded | `surface.tsx`           | Views of one thing. Upgraded: one tab stop; Left, Right, Home and End move and choose             | All        | B10              |
| `StatusTabs`, `SavedViews` | exists   | `dense.tsx`, `data.tsx` | A list cut by status with counts; saved views of a list                                           | D N R HA   | Dash             |
| `Stepper`                  | exists   | `structure.tsx`         | Where you are in a task; every step keeps its name                                                | D N R HA   |                  |
| `CommandPalette`           | exists   | `structure.tsx`         | Jump to a patient, a screen or an action from the keyboard                                        | All        |                  |
| `Pager`                    | exists   | `table.tsx`             | Pages of a long list                                                                              | All        |                  |
| `RecordPager`              | new      | `library.tsx`           | "3 of 12": step through records inside a dialog or detail pane; says why it stops at an end       | R HA D N   | B3               |
| `Toolbar`, `FilterBar`     | exists   | `structure.tsx`         | The row above a list: search and filters left, view and actions right                             | All        | B11              |

## 7. Data display

| Part                                                             | Status   | File                                                 | What it is for                                                                   | Workspaces | Inspired by      |
| ---------------------------------------------------------------- | -------- | ---------------------------------------------------- | -------------------------------------------------------------------------------- | ---------- | ---------------- |
| `Card`, `CardHead`                                               | upgraded | `surface.tsx`                                        | A surface with a hairline; its header row                                        | All        | attio            |
| `Props`, `Fact`, `KeyValueGrid`                                  | exists   | `surface.tsx`, `clinical.tsx`, `data.tsx`            | One record's fields, aligned to read down                                        | All        | attio, B3        |
| `RowList`, `ListRow`                                             | new      | `library.tsx`                                        | A list of things to open, not compare: inbox, settings, pick lists, pop-up lists | All        | B1, B7, B10, B15 |
| `DataTable`, `TwoLine`, `Code`                                   | upgraded | `table.tsx`                                          | Rows compared down a column. Upgraded: `loading` draws skeleton rows with a name | All        |                  |
| `SheetTable`                                                     | exists   | `dense.tsx`                                          | A sheet where one cell is yours and another person's is marked                   | HA N       | Dash             |
| `WorkList`, `WorkRow`, `GroupedList`                             | exists   | `dense.tsx`, `data.tsx`                              | Dense rows whose parts line up; rows under headed groups                         | D N R HA   | Dash             |
| `Board`                                                          | exists   | `data.tsx`                                           | Columns of cards by stage                                                        | HA D N     |                  |
| `Avatar`, `AvatarStack`, `PersonChip`, `PeopleStack`, `Presence` | upgraded | `surface.tsx`, `data.tsx`, `glance.tsx`, `dense.tsx` | People: one, a few, who is here                                                  | All        | Dash, B12        |
| `EntityChip`, `Meta`, `Stage`, `Pips`                            | exists   | `dense.tsx`                                          | A named thing, an icon with a value, a pipeline step, a small level              | All        | Dash             |
| `Stat`, `StatRow`, `ReportTile`                                  | upgraded | `surface.tsx`, `ops.tsx`                             | An operational figure with its change, in ink                                    | HA SA D    | B1, B11          |
| `Sparkline`, `SegBar`                                            | exists   | `spark.tsx`                                          | A trend beside its value; parts of a whole, named and counted                    | All        | B1               |
| `LineChart`, `BarChart`, `Heatmap`                               | upgraded | `data.tsx`                                           | One series against time; counts by category; load by two things                  | HA SA D N  | B6, B8, B11      |
| `Timeline`, `ActivityFeed`, `AuditTrail`                         | exists   | `data.tsx`, `ops.tsx`, `record.tsx`                  | What happened, when and by whom                                                  | All        | B12              |
| `DiffText`, `diffWords`                                          | exists   | `data.tsx`                                           | What changed between two versions                                                | D SA       |                  |
| `TrendChip`, `DueClock`, `FlagTiles`, `ResultCompare`            | exists   | `glance.tsx`                                         | A value and where it is heading; time to the next thing due; readings as tiles   | D N        | Dash             |

## 8. Overlays

All overlays are centred dialogs or small anchored panels. Nothing slides in from an edge (rule L4).

| Part                               | Status   | File                      | What it is for                                                                       | Workspaces | Inspired by |
| ---------------------------------- | -------- | ------------------------- | ------------------------------------------------------------------------------------ | ---------- | ----------- |
| `Dialog`                           | upgraded | `surface.tsx`             | The centred landscape pop-up. Upgraded: named by its title for readers; `closeLabel` | All        | B3, B12     |
| `ConfirmDialog`                    | exists   | `feedback.tsx`            | Confirm a consequence in words; closes only by its two buttons                       | All        |             |
| `Popover`                          | upgraded | `feedback.tsx`            | A small panel anchored to its button; never off the screen                           | All        | B2, B7      |
| `FloatCard`, `MorphCard`, `Unfold` | upgraded | `glance.tsx`, `dense.tsx` | A summary that unfolds in place into its detail (rule M4)                            | D N        | Dash        |

## 9. Layout shells

| Part                    | Status   | File                          | What it is for                                                   | Workspaces | Inspired by |
| ----------------------- | -------- | ----------------------------- | ---------------------------------------------------------------- | ---------- | ----------- |
| `SplitPane`             | exists   | `structure.tsx`               | A list beside the record it opens                                | All        | B10         |
| `SideLayout`, `Rail`    | exists   | `glance.tsx`, `structure.tsx` | A main column and a context column (rule L1)                     | D N C      | Dash        |
| `Section`, `Disclosure` | upgraded | `structure.tsx`               | A titled group; one group that opens and closes                  | All        |             |
| `Accordion`             | new      | `library.tsx`                 | Several sections, one open at a time: settings, long forms, help | HA SA R D  | B13         |

## 10. Composites and clinical domain parts

Composites are built from the tiers above. Clinical parts carry safety rules (section 10 of the rulebook) and take
every clinical word, unit and tone as a prop.

| Part                                                                                               | Status   | File                         | What it is for                                                                          | Workspaces |
| -------------------------------------------------------------------------------------------------- | -------- | ---------------------------- | --------------------------------------------------------------------------------------- | ---------- |
| `Composer`                                                                                         | new      | `library.tsx`                | Write and send a message or short note, with what it is about as chips. Inspired by B17 | D N R HA   |
| `SwitchRow`, `AccessList`, `CheckList`                                                             | upgraded | `dense.tsx`                  | A setting as a row; who is on a team; things to do                                      | HA SA D N  |
| `ActionQueue`, `PatientActions`, `RoundStrip`, `ShiftRibbon`                                       | upgraded | `glance.tsx`                 | What is waiting, the main actions, a round, a person's day (Dash)                       | D N        |
| `ScheduleGrid`, `RosterGrid`, `BookingSlotPicker`                                                  | upgraded | `schedule.tsx`, `ops.tsx`    | A day by person; who works when; choose a time                                          | R HA D N   |
| `QueueRow`, `WaitMeter`, `CheckInForm`, `PatientSearch`                                            | upgraded | `ops.tsx`                    | The queue and the front desk                                                            | R N        |
| `ClinicCard`, `RoomStatus`, `RoleTag`, `StaffRow`, `AssignmentBoard`, `ApprovalItem`               | exists   | `ops.tsx`                    | Running clinics, rooms, staff and requests                                              | HA SA R    |
| `PaymentLine`, `Receipt`, `StockLine`                                                              | exists   | `ops.tsx`                    | Charges and stock                                                                       | R HA       |
| `PatientBar`, `PatientRow`                                                                         | upgraded | `clinical.tsx`, `record.tsx` | The patient, always on screen (rule K1)                                                 | D N R C    |
| `VitalRows`, `VitalTile`, `ObsGrid`, `VitalInput`, `ObsSetForm`, `ConsciousnessInput`, `PainScale` | exists   | `clinical.tsx`, `record.tsx` | Reading and recording observations                                                      | D N C      |
| `FlagList`, `RiskTag`, `CodeStatus`, `CriticalResult`, `ScoreBreakdown`                            | exists   | `clinical.tsx`, `record.tsx` | What the rules raised and why                                                           | D N C      |
| `AllergyList`, `ProblemList`, `MedicineLine`, `MedicineList`, `DoseCell`, `DiagnosisPicker`        | exists   | `record.tsx`                 | The record's lists                                                                      | D N C      |
| `ResultRow`, `ResultPanel`, `RangeBar`, `OrderLine`, `TaskItem`, `FluidBalance`                    | exists   | `record.tsx`                 | Results, orders, tasks, fluids                                                          | D N C      |
| `NoteBlocks`, `HandoverCard`, `EncounterCard`, `SignatureLine`, `RestrictedMask`, `BodyMap`        | exists   | `clinical.tsx`, `record.tsx` | Notes, handover, visits, signing                                                        | D N C      |
| `BedCell`, `BedStrip`                                                                              | exists   | `clinical.tsx`               | Beds at a glance                                                                        | N D HA     |

**Recipes** (no new part; compose these):

- **Detail dialog** (B3): `Dialog` (`wide`) with `RecordPager` in the body's first row, `Props` for the fields,
  `Timeline` for the history, and the one primary action last on the right.
- **Activity panel** (B12): the same content in a `Rail` beside the work, or a `Dialog`; never a side sheet.
- **Dashboard row** (B11): `Grid min="s"` of `Stat` tiles, then `Grid min="l"` of `Card`s with a `LineChart`.
- **Settings page** (B1, B10): `Accordion` or `Section`s of `SwitchRow` and `ListRow`.

## 11. The second set

First listed here as proposed; built on 9 Dec 2026 when the owner asked for them. All are in
`components/tether-kit/advanced.tsx` unless the row says otherwise, and all are on the library preview page.

| Part                                        | Status   | What it is for                                                                                                    | Workspaces | Inspired by |
| ------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------- | ---------- | ----------- |
| `SpanChart`, `spanLanes`                    | new      | Things that last for days, one row each: leave, a rota month. Kinds are cool hues with a legend, never states     | HA N D R   | B4, B7      |
| `DateRangePicker`, `nextRange`              | new      | Two days on one calendar: a report's period, a stretch of leave. `Calendar` gained `range` for it                 | HA SA R    | B2, B14     |
| `ChartReadout` (`readout.tsx`)              | new      | The value under the pointer on `LineChart`; with focus, Left and Right read the same values (a slider to readers) | HA SA D N  | B6, B11     |
| `LineChart`, `Heatmap` (`data.tsx`)         | upgraded | `LineChart` takes `readout`; each `Heatmap` cell has its row, column and value as its hover title                 | HA SA D N  | B6, B11     |
| `ChoiceCards`                               | new      | A choice where each option needs room to explain itself; one or several                                           | R HA SA    | B10         |
| `ContextMenu`                               | new      | A row's actions on a right-click, long press or Shift and F10. A shortcut, never the only way to an action        | All        | B5          |
| `ToastRegion`, `useToasts` (`feedback.tsx`) | upgraded | A toast may carry one way back ("Undo"): `push(text, { label, onAct })`; it then stays ten seconds                | All        |             |
| `Slider`, `snapToStep`                      | new      | A setting on a range that can also be typed. Never for a dose or any clinical value                               | HA SA      |             |
| `NodeCanvas`, `nodeToward`                  | new      | A small map of linked things: shows, pans, selects; arrow keys move between nodes; the same map as a list         | HA SA      | B5          |
| `VoiceInput`                                | new      | Speak instead of type where the browser can. Hands words to a field to check; never sends, saves or signs         | D N R C    | B17         |
| `SignaturePad`                              | new      | A mark drawn, or a name typed, with an unsigned state and Clear. Records a mark; proves nothing about who made it | R HA       |             |

Limits of this first edition, said plainly:

- `VoiceInput` uses the browser's own speech service, which may send the sound off the device, and is missing in
  some browsers (it then says so and stays off). Whether any Tether screen may offer it for clinical words is a
  decision for the owner and the CSO; no screen uses it yet. Listening with a real microphone was not tested.
- `SignaturePad` is not how a clinical record is signed (that is `PinConfirm`), and the kit makes no claim that a
  drawn or typed mark is valid for any form. A drawn mark keeps the ink colour of the theme it was drawn in.
- `NodeCanvas` does not edit, zoom or lay itself out; the caller gives each node its place.
- `SpanChart` shows up to about a month; it does not drag, resize or scroll.
- `ContextMenu` by long press works only where the device sends a context-menu event (not iOS Safari).
- The chart read-out is on `LineChart` only. `BarChart` and `Heatmap` already print every value.

**Still proposed, not built:** nothing from the first list. New ideas go here with the screen that asks for them.

## 12. Upgrades from the review

Found while reviewing the older parts against the rulebook. Done on 9 Dec 2026 unless marked open.

| Item                                               | State            | What changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Select`, `Textarea`, `Input`                      | done             | `disabledReason`: focusable, readable, `aria-disabled`, reason read out and on hover                                                                                                                                                                                                                                                                                                                                                                                                       |
| `NumberInput`                                      | done             | `disabledReason`; `words` for "Less", "More" and "Unit for" (defaults unchanged)                                                                                                                                                                                                                                                                                                                                                                                                           |
| `CountStepper`                                     | done             | `disabledReason`; `words`; each button says why it stops at its end                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `Combobox`                                         | done             | `disabledReason`: shows its value, does not open                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `RadioGroup`                                       | done             | An option takes `disabledReason` and shows it as its line                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Popover`                                          | done             | Focus moves into the panel when opened by a press, and back to its button on Esc or on choosing                                                                                                                                                                                                                                                                                                                                                                                            |
| `Dialog`                                           | done             | Focus returns to whatever opened it, in every browser                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Tooltip`                                          | done             | Esc puts it away; it stays while the pointer is on it                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Stat`, `Card`                                     | done             | `loading`: bars in the part's own shape, with a name                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Avatar`                                           | done             | A photo that fails to load falls back to initials                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `PatientSearch`                                    | done             | Uses `SearchField` (gains the clear button; `words.clear` optional)                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `Disclosure`                                       | done             | A button with `aria-expanded` that unfolds in place (rule M4); content stays mounted while closed                                                                                                                                                                                                                                                                                                                                                                                          |
| `glance.tsx`, `dense.tsx`, `ops.tsx`, `record.tsx` | done             | Every raw button checked for focus ring, hover, transition, touch target and cursor; ten gaps closed in `FloatCard`, `PeopleStack`, `RoundStrip`, `ViewToggle`, `MorphCard`, `CheckList`, `TokenInput`, `RosterGrid`, `PatientRow`                                                                                                                                                                                                                                                         |
| `CommandPalette` onto `SearchField`                | done             | `SearchField` has a `bare` form (no frame; `clearable={false}` leaves Escape to the holder) and the palette's head is now that. Pixel-identical before and after, empty and with text typed. With `clearable={false}` the box is a text box with the search role, because a browser's own search box swallows the first Escape                                                                                                                                                             |
| `Combobox` and `SearchField`                       | done, in part    | They share `FieldTrail` (`button.tsx`): the spinner and the clear button. `Combobox` gains `busy` and `clearLabel`; with neither it draws as before. It is not built on the `SearchField` component itself, for two reasons: `inputs.tsx` cannot import `library.tsx` without a loop (`library` imports `dense`, which imports `inputs`), and a combobox is a value field named by its `Field` label, while `SearchField` is a search box with a fixed magnifier and its own required name |
| `ViewToggle`, `StatusTabs`                         | done             | One tab stop; the arrow keys, Home and End move and choose (`roveKeys`). Neither draws anything when given no options                                                                                                                                                                                                                                                                                                                                                                      |
| `FloatCard`, `PeopleStack`, `RoundStrip`           | done             | The English words are props with the same defaults: `words` on `FloatCard`, `verbs` on `PeopleStack`, `words` (with the count line) on `RoundStrip`                                                                                                                                                                                                                                                                                                                                        |
| Empty states in `glance`, `dense`, `ops`, `record` | done             | `FlagTiles`, `RoundStrip`, `SheetTable`, `ResultPanel`, `AuditTrail` take `empty`; `Receipt`, `RosterGrid`, `FluidBalance` take it in `words`; `PeopleStack` with nobody is its words and no button; `PatientActions` with no actions draws nothing. An empty `Receipt` no longer says "settled"                                                                                                                                                                                           |
| Loading and missing values                         | done, in part    | `ReportTile` has `loading` and `missing`, and skips a trend of fewer than two points; `CopyLine` has `missing`. The list parts have no loading form of their own: their holder shows it (`Card loading`, `Skeleton`, `DataTable loading`)                                                                                                                                                                                                                                                  |
| Off with a reason                                  | done, in part    | `TokenInput`, `ApprovalItem` (with `busy`) and `CopyLine` now say why they cannot act. See the open row for the rest                                                                                                                                                                                                                                                                                                                                                                       |
| `LineChart`                                        | done             | The figure is a positioned box only when it has a read-out, so charts on older pages draw exactly as before                                                                                                                                                                                                                                                                                                                                                                                |
| `NodeCanvas`                                       | done             | A chosen node is opaque in dark mode; a link no longer shows through it                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Off states not added                               | open             | `MorphCard`, `CheckList`, `CheckInForm`, `SheetTable`, `AccessList`, `RosterGrid`, `PatientRow`, `ConsciousnessInput`, `DiagnosisPicker`, `BodyMap`, `EncounterCard`, `RestrictedMask` and `StatusTabs` have no `disabledReason`. Each is read-only when its handler is left out, which no screen has needed more than so far; add the prop when one does. `FloatCard`, `PeopleStack` and `RoundStrip` only unfold or move, so they have nothing to switch off                             |
| Empty states not added                             | open             | `ShiftRibbon`, `AssignmentBoard` and `BookingSlotPicker` with no rows draw their frame only. `VitalInput`, `ConsciousnessInput`, `RestrictedMask` and `CheckInForm` take fixed lists from the caller (sites, levels, reasons, payers) and expect at least one entry                                                                                                                                                                                                                        |
| Long text                                          | checked, in part | Nothing in the kit cuts text (rule tested), so long text wraps. Seen in the browser for `ReportTile` and `ApprovalItem`; the other parts in these four files were read, not each drawn with long text                                                                                                                                                                                                                                                                                      |

### What the before and after pictures showed

Each older page was built from the commit before this work (`8f265664`) and from this one, and drawn in the same
browser with the clock held still.

- Doctor, ward and clerking pages: no pixel differs. The clerking page scrolls inside itself, so only its first screen
  was compared.
- Parts page: no pixel differs now. The 325 that differed earlier were the edges of one line chart, caused by the
  chart's figure becoming a positioned box; adding that one style to the old build removed every difference, and the
  figure is now positioned only when it has a read-out.
- Kit page: no pixel differs outside the rulebook section, which is longer because the rulebook is.
- The 148 pixels once seen on the doctor page are not a change. The old build compared with itself gives the same
  148 on some runs (corner pixels of buttons at the right of the page) and none on others, and sometimes about
  10,000 in text. It is the browser drawing the same page slightly differently from one capture to the next, not the
  code; a run that draws both builds the same way shows no difference.

Not verified in this work, because it cannot be here: a real microphone for `VoiceInput`, touch devices, and a screen
reader. Keyboard paths were checked in a desktop browser only.
