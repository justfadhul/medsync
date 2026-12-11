# Tether Kit rulebook

The rules every part in `components/tether-kit` follows, and every new part must follow. Staff screens only:
doctors, nurses, reception and triage, hospital admin. Nothing here is for a patient's phone.

Status: prototype. The look is settled by the owner (8 Dec 2026): compact, in the manner of attio.com, with the
Jacaranda ink and lilac. Clinical wording, thresholds and colours on clinical values stay with the Clinical Safety
Officer (CSO).

The parts themselves, by tier and with their use in each workspace, are in `CATALOGUE.md`. Sections 17 to 21
(which part when, the states every part has, naming, do and don't, taking ideas from references) were added with
the library edition on 9 Dec 2026.

**Where this sits.** `DESIGN-medsync.md` and `AGENTS.md` govern the product; this rulebook governs
`components/tether-kit` and keeps their non-negotiables: health colours for the patient only and never alone, a
place hue never on an action, no gradients between hues, no accent bars, no decorative motion, centred dialogs and
no side sheets, tokens and no raw hex. Where the kit differs (its Jacaranda `tk-*` tokens, its lilac action
colour, its seven type steps), the kit's tokens apply inside the kit and nowhere else. The owner confirmed this
precedence on 9 Dec 2026: inside `components/tether-kit` the kit's tokens govern.

A rule has an id. Rules marked **tested** are enforced by `tests/design/tether-kit.test.ts`; a part that breaks
one fails the build.

## 1. What the kit is for

A clinician reads a screen in seconds, many times an hour, often while doing something else. The kit exists to
put **a lot of true information in a small space without it turning to noise**. Five ideas carry that:

1. **Dense, then calm.** Small type and tight rows make room; hairlines, alignment and a near-monochrome page keep
   it quiet. Density without calm is clutter.
2. **Colour is information.** The page is ink on white. Colour appears only where it tells you something: the
   accent for what is chosen or focused, red, amber and green for the patient.
3. **The value first.** In any cell, tile or row the number or word that answers the question is the darkest,
   heaviest thing. Labels, units and times step back.
4. **Never guess, never hide.** A missing value says it is missing. A flag says why it was raised. A sample says it
   is a sample. Nothing clinical is truncated.
5. **One way to do each thing.** One selected look, one focus ring, one tag per meaning. A clinician learns it once.

## 2. Colour

- **C1 · Health colours are for health. (tested)** Red, amber and green describe the patient's state and nothing
  else: a NEWS2 band, a flag, an allergy, a triage level. Never a workflow state, a trend in visit counts, a
  form error, a delete button or a brand moment. Only `health.ts` may name these colours; parts import its maps.
- **C2 · Never colour alone.** Every health colour sits with an icon and a word, or with the number it judges.
  Remove the colour and the meaning must survive.
- **C3 · The kit does not judge.** A part colours a value only when the caller passes a tone, and the caller takes
  it from a signed rule or the scoring engine. No tone, no colour. A flag beyond a signed rule is a draft for
  the CSO and is labelled as one.
- **C4 · One accent, three jobs.** Jacaranda lilac marks what is selected, what has focus, and links. It is never
  a status and never a decoration.
- **C5 · One filled button, in brand lilac. (tested)** The filled button (`primary`) is the deep lilac `brand`
  with white words (at least 7:1). There is one per region. The same lilac marks "now" on a schedule and a finished
  step's tick; nothing else is filled with it. Ink fills are kept for toasts and tooltips.
- **C6 · Cool hues for place and kind, not states.** Five tints (violet, sky, plum, cyan, slate), none near red,
  amber or green. They go on: a side-menu group's icons and its page's title and card-head icons (wrap the page in
  `PLACE[hue]`; `bg-tk-place-tint`/`text-tk-place-text` pick it up), a `Label`, an avatar by role (said in words
  nearby; with no role it is slate), and a schedule slot by kind of work (with a `kinds` legend). A hue never goes
  on a button, link, count, or anything about the patient's health.
- **C7 · Red buttons are emergencies.** `emergency` is for calling help. Delete and discard are ink buttons whose
  words say what will happen.
- **C8 · No hex in a part. (tested)** Colours come from `kit.css` tokens through `tk-*` utilities. Light and dark
  are both designed; a new token needs both values.
- **C9 · Contrast. (tested)** Body ink is at least 7:1 on the surface; secondary and tertiary ink at least 4.5:1.
  `ink-4` is below that and is only for placeholders and the dot that marks a gap.

## 3. Type

- **Y1 · Seven steps and no others. (tested)** `micro` 11, `cap` 12, `ui` 13, `body` 14, `title` 16, `head` 20,
  `fig` 28 (px, set in rem). 13 is the default for controls, rows and values. No arbitrary sizes.
- **Y2 · Micro is for times and counts.** 11 px may carry a clock time in a column head, a count, or the state
  word inside a bed cell. It never carries a value, a name or a sentence, and never in `ink-4`.
- **Y3 · Mono is for what people copy or compare.** Identifiers, booking codes and clock times in a column. Not
  labels, not counts, not headings.
- **Y4 · Numbers are tabular.** Every number uses tabular figures so columns line up and a ticking value does not
  shift its neighbours. Numbers and times align right in tables.
- **Y5 · Sentence case, no capitals.** Labels are sentence case at `cap` in `ink-3`. No letter-spaced uppercase.
- **Y6 · Three weights.** 400 for text, 500 for labels and controls, 600 for values and titles.
- **Y7 · A unit is part of the value.** It follows the number, one step smaller and lighter, and is never left off.

## 4. Space and density

- **D1 · A 4 px grid.** Gaps are 4, 8, 12, 16 or 24. Inside a control 8 to 12; between rows of a form 12;
  between cards 12; between sections 24.
- **D2 · Control heights.** 24 (`s`), 28 (`m`, the default), 32 (`l`). Table and list rows are 32; observation
  rows 28.
- **D3 · Touch grows the target, not the look.** On a touch screen every control gains a 40 px hit area. With a
  mouse the visible size is the target and is never under 24 px.
- **D4 · One density.** There is no "comfortable" switch. If a screen feels cramped, remove something.
- **D5 · Align to read down.** Labels share a left edge, values share a left edge, numbers share a right edge.
  `Props` and `DataTable` do this for you; do not rebuild them with flex rows.

## 5. Shape and elevation

- **E1 · Hairlines, not shadows.** A surface is white with a 1 px `line` edge. Only things that float above the
  page (dialogs, menus) take the one shadow.
- **E2 · Four corners. (tested)** `mark` 4 (tags, chips' ticks, cells), `ctl` 6 (buttons, inputs, chips), `card`
  8, `panel` 12 (dialogs). Pills (`rounded-full`) only for avatars, switches and bars. No arbitrary radii.
- **E3 · Two levels.** A card on the page, and a sunk tint inside a card for headers and insets. Never a white
  card directly inside a white card.
- **E4 · No accent bars, no gradients.** State is a tag or a tint, never a coloured stripe down an edge.

## 6. States and selection

- **S1 · Two selected looks, by job.** An answer among many (`Chip`, a chosen row, the current note block):
  accent tint, accent edge, and a tick where there is room. A switch between views (`Segments`, `Tabs`): a raised
  thumb or an accent underline. Nothing else means "selected". In particular, a filled ink shape means "this is
  the main action" or "this is happening now", not "you chose this".
- **S2 · One focus ring.** 2 px accent, 1 px off the edge, on keyboard focus only.
- **S3 · Hover is a tint.** Rows and quiet controls take the `hover` fill. Nothing moves or grows.
- **S4 · A disabled control says why. (tested)** Use `disabledReason`: the control stays focusable, looks inert
  (`OFF` in `core.ts`), and the reason is read out and shown on hover or under the label. Never a dead grey
  control with no explanation, and never the bare `disabled` attribute on a new part.
- **S5 · Busy holds its width.** A busy button swaps its icon for a spinner and ignores presses. For waits over a
  second, say what is happening in words.

## 7. Tags

- **T1 · A tag is named for what it means. (tested)** `Tag` takes a `state`, not a colour:

  | state   | means                                | look                   |
  | ------- | ------------------------------------ | ---------------------- |
  | `todo`  | not started, waiting                 | outline                |
  | `doing` | in progress, or needs someone to act | accent tint            |
  | `live`  | happening right now, with a person   | accent outline and dot |
  | `done`  | finished, closed, cancelled          | quiet slate tint       |

  No tag is solid: the only solid shapes on a page are its main button and the patient's scores.

- **T2 · Four kinds of tag, never mixed.** `Tag` for work, `Label` for a category, `StatusTag` for the patient's
  state, `TriageTag` for a triage level. A workflow word never goes in a `StatusTag`.
- **T3 · One line, short words.** A tag does not wrap, so its words must fit: two or three at most.
- **T4 · Counts are not tags.** A number beside a tab or heading is a `Count`.

## 8. Layout

- **L1 · Three zones.** A clinical desk is: the patient across the top (`PatientBar`), the work in the middle, and
  context in a rail (vitals, flags, history). The rail is 18 to 22rem; the middle takes the rest.
- **L2 · Header, then body.** A card with a title uses `CardHead`: icon, title, count, then actions on the right.
  The body starts under a hairline.
- **L3 · Nothing scrolls sideways.** Parts size themselves with container queries. A table narrower than 36rem
  becomes labelled cards. Only the observations grid scrolls inside itself, with its row names fixed.
- **L4 · Pop-ups are centred landscape dialogs.** Nothing slides in from an edge. `medium` for a short form,
  `wide` for sections side by side. One primary action, last on the right.
- **L5 · The most urgent thing is first.** Lists that carry risk are ordered by it (triage level, flags), then by
  time. Do not make the reader sort.

## 9. Showing data

- **N1 · Missing is a state.** Not recorded, not weighed, unable to assess, no entry this hour: each has its own
  words. Never a blank, a zero or a dash that could be read as a value.
- **N2 · Every value has its time.** A reading shows when it was taken, or sits in a column that does.
- **N3 · A trend sits beside its latest value.** `Sparkline` has no axis, so it never appears alone. It is drawn
  in ink: it shows shape, not judgement.
- **N4 · Change is an arrow, a number and a word.** In ink. "Better" and "worse" are clinical judgements and are
  not made by a stat card.
- **N5 · Parts of a whole are named and counted.** `SegBar` draws the bar and lists every part with its number.
  No pie charts, no legends without numbers.
- **N6 · Tables are for comparing.** Use `DataTable` when the reader compares rows down a column. For one record's
  fields use `Props`.
- **N7 · Do not truncate clinical text.** Names, medicines, allergies and reasons wrap. Only a tag is held to one
  line.

## 10. Clinical safety

- **K1 · The patient is always on screen.** Any view of one patient's data carries `PatientBar`. Allergies and
  weight are always shown, with their own missing states.
- **K2 · Scores come from the engine.** A part shows a score and the points behind it; it never computes or
  rounds one. An incomplete score says it is incomplete.
- **K3 · A flag says why.** Every flag lists the reason and where in the record it came from.
- **K4 · No invented data.** Examples run on the product's own fixtures and engines and are labelled as samples.
  No dose appears unless it comes from a signed source.
- **K5 · Decision support, never a decision.** Parts suggest, show and warn. The clinician acts.
- **K6 · Words through props.** A part holds no clinical wording. Labels, units, states and reasons are passed in,
  so the CSO-owned copy lives in one place.
- **K7 · Identify by two things.** A patient row shows the name and at least one more identifier (age and sex, a
  code, a bed).

## 11. Actions and forms

- **A1 · Label, then control, then help.** The label is always visible above the control. Placeholders are
  examples, never labels.
- **A2 · An error says what to do.** One sentence under the field, with an icon, in ink, and the field takes a
  heavy ink edge. "Enter a weight between 2 and 250 kg", not "Invalid".
- **A3 · The unit is inside the field.** A number input shows its unit after the value.
- **A4 · Pick the control by the number of choices.** Two to four, all visible: `Segments`. A handful, one or
  many: `Chip`s. Many: `Select`. Yes or no that applies at once: `Switch`. Yes or no in a form: `Checkbox`.
- **A5 · Verbs on buttons.** "Start triage", "Sign note". Never "OK" or "Submit".
- **A6 · Shortcuts are shown.** A button with a keyboard shortcut carries its keycap.

## 12. Motion

- **M1 · Colour changes only.** 150 ms on `cubic-bezier(0.16, 1, 0.3, 1)`. Nothing slides, scales or bounces, with the exceptions in M4, M5, M6 and M7.
- **M2 · No decorative motion.** A spinner for a wait is the only thing that moves on its own.
- **M3 · Reduced motion is respected** by every transition and the spinner.
- **M4 · A summary may unfold in place.** A card that opens from its short form to its full form (`MorphCard`) grows
  where it sits: 250 ms on the same curve, its parts arriving 40 ms apart with a short fade. The motion shows that
  the detail belongs to the summary; it is the only movement a part makes. It opens on a press, and on a pointer
  resting on it only when the card floats over its neighbours, so nothing else on the screen is pushed.
- **M5 · A finished item settles.** In a `CheckList`, a tick draws a line through the words (250 ms), and a moment
  later the item sinks below what is still to do while the rest close up (250 ms, same curve). The move shows where
  the item went, so nobody hunts for it. Unticking sends it back the same way.
- **M6 · A ticket's stub tears off at check-in** (owner's request, 11 Dec 2026). The stub of a `Ticket` can be pulled along its tear line and comes away (400 ms) when the visit is checked in; let go early and it goes back (250 ms). The movement is the check-in, never decoration, a button always does the same job, and under reduced motion the stub is simply gone.
- **M7 · One of several turns over** (owner's request, 11 Dec 2026). On a `Ticket`, a fact that is any of several (the doctors running a clinic) shows one at a time and changes every 2.4 s: the chip lifts out and the next settles in (150 ms). "1 of 3" stays beside it, a screen reader hears them all at once, and under reduced motion they are listed. Never for a value someone must act on.

## 13. Accessibility

- **X1 · Keyboard first. (tested)** Every action is reachable by Tab and operated by Enter or Space; dialogs trap
  focus and close on Esc. A group of like things (segments, tabs, a menu, a tree, a calendar, accordion titles)
  is one tab stop, and the arrow keys, Home and End move inside it (`roveKeys` in `core.ts`).
- **X2 · Real elements.** Buttons are `button`, tables are `table` with `th scope`, a dialog is `dialog`.
- **X3 · Icons are decoration** unless they stand alone; then `IconButton` requires a label.
- **X4 · Graphs have words.** A sparkline, meter or bar carries a label that is read in its place.
- **X5 · No text wraps off.** `whitespace-nowrap` is not used; only tags hold one line. **(tested)**

## 14. Building a new part

1. Check that an existing part cannot do it. Most clinical screens are `PatientBar`, `Card` + `CardHead`,
   `DataTable`, `Props`, `VitalRows`, `ObsGrid`, `FlagList` and tags.
2. Write down what question the part answers at a glance, and which value is the answer (principle 3).
3. Take data and words as props. No fetching, no engine calls, no clinical strings inside the part.
4. Use only the tokens: the seven type steps, four corners, `tk-*` colours. Health colours come from `health.ts`.
5. Give every missing value its own state and words.
6. Add it to `index.ts`, show it on a preview page with product fixtures or labelled samples, add a test for
   anything it promises, and add its row to `CATALOGUE.md` with its use in each workspace.
7. Run `npm run typecheck && npm run lint && npx vitest run tests/design/tether-kit.test.ts`.

## 15. Where things are

- `components/tether-kit/kit.css`: tokens and the Tailwind theme.
- `components/tether-kit/health.ts`: the health and triage colours.
- `components/tether-kit/*.tsx`: the parts. `layout.tsx` holds the layout primitives; `library.tsx` the general
  parts added with the library edition.
- `docs/tether-kit/CATALOGUE.md`: every part, its status, file, use cases and what inspired it.
- `scripts/tether-kit/library.tsx`: the library edition's page (`build-previews.mjs <out> library`);
  `parts.tsx`: every older part (`... <out> parts`).
- `scripts/tether-kit/site.tsx` and `show-data.ts`: the kit page and its sample data, over product fixtures.
- `node scripts/tether-kit/build-previews.mjs <out>`: builds the page.

## 16. What was studied

attio.com, measured on 8 Dec 2026: 14 px and 12 px Inter for almost all interface text, 8 px corners on cards,
hairline borders in place of shadows, near-black ink on white, one blue accent, small tinted tags, record cards
as icon-and-value rows, and tables with 36 px rows. The kit takes the compactness, the hairlines, the record-row
pattern and the quiet page. It leaves the marketing scale, the blue, and colour used for decoration.

## 17. Which part when

Pick by the question the reader is asking, not by how the part looks.

| The need                                        | Use                                                 | Not                                                          |
| ----------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------ |
| Compare rows down a column                      | `DataTable`                                         | `ListRow`s with values lined up by hand                      |
| Open one of a list of things                    | `RowList` and `ListRow`                             | A table with one column                                      |
| One record's fields                             | `Props` or `KeyValueGrid`                           | A two-column table                                           |
| Two to four views of the same thing             | `Segments`                                          | `Tabs` (those are for different content)                     |
| Different content under one heading             | `Tabs`                                              | `Segments`                                                   |
| One section that folds                          | `Disclosure`                                        | `Accordion` with one item                                    |
| Several sections, read one at a time            | `Accordion`                                         | A page of `Disclosure`s all closed                           |
| Places inside places                            | `TreeNav`                                           | Nested `SideNav` groups                                      |
| The workspace's main pages                      | `SideNav`                                           | `TreeNav`                                                    |
| A day where the weekday matters (book, roster)  | `DatePicker` or `Calendar`                          | `DateField`                                                  |
| A date the person knows (birth, last period)    | `DateField` or `DateOfBirthField`                   | A calendar to page through                                   |
| Find something                                  | `SearchField` (a patient: `PatientSearch`)          | An `Input` with a magnifier drawn on                         |
| A message that still holds (offline, read-only) | `Banner` with no dismiss                            | A toast                                                      |
| Something just happened                         | A toast                                             | A `Banner`                                                   |
| A consequence that must be answered             | `ConfirmDialog`                                     | A toast with a button                                        |
| Detail on one record without leaving the page   | `Dialog`, or a `Rail` beside the work               | A side sheet or drawer (rule L4)                             |
| Step through records one by one                 | `RecordPager`                                       | `Pager` (that is for pages of a table)                       |
| A work state                                    | `Tag`                                               | `StatusTag`, or any red, amber or green                      |
| The patient's state                             | `StatusTag`, `ScoreChip`, `TriageTag`               | `Tag` or `Label`                                             |
| A number beside a heading or tab                | `Count`                                             | A tag                                                        |
| Gaps and columns                                | `Stack`, `Row`, `Grid`                              | One-off margins                                              |
| Waiting                                         | `Skeleton` in the shape of what is coming           | A spinner alone in an empty card                             |
| Things that last for days, by person or place   | `SpanChart`                                         | `ScheduleGrid` (that is one day, by the hour)                |
| A period of days                                | `DateRangePicker`                                   | Two `DatePicker`s                                            |
| A choice where each option needs a line or two  | `ChoiceCards`                                       | `Chip`s with long words                                      |
| A setting on a range, exact figure not critical | `Slider` (it also takes a typed number)             | A slider for a dose or any clinical value: use `NumberInput` |
| The exact value at a point on a chart           | `LineChart` with `readout`                          | A tooltip on each dot                                        |
| A way back from something just done             | A toast with one action ("Undo")                    | A toast with a next step, or two actions                     |
| A row's actions, faster                         | `ContextMenu` around the row, as well as its `Menu` | `ContextMenu` as the only way to an action                   |
| How a few things link                           | `NodeCanvas`                                        | A drawing with no list for a screen reader                   |
| Words by voice                                  | `VoiceInput` feeding a field the person checks      | Anything that sends, saves or signs what was heard           |
| A mark on a non-clinical form                   | `SignaturePad`                                      | `SignaturePad` to sign a clinical record: use `PinConfirm`   |

## 18. The states every part has

A part is not finished until each of these is drawn, or the part's comment says why it cannot occur.

| State          | What it must do                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------ |
| Rest           | Ink on the surface; the value is the darkest thing (principle 3).                                                  |
| Hover          | The `hover` tint, 150 ms. Nothing moves or grows (rule S3).                                                        |
| Focus          | `FOCUS`: the one ring, on keyboard focus only (rule S2). A group has one tab stop (rule X1).                       |
| Pressed/chosen | One of the two selected looks (rule S1), and `aria-pressed`, `aria-selected`, `aria-checked` or `aria-current`.    |
| Off            | `disabledReason`: focusable, `aria-disabled`, the `OFF` look, the reason read out and shown (rule S4).             |
| Busy           | A spinner in the icon's place, same width, presses ignored, `aria-busy`; words for a wait over a second (rule S5). |
| Loading        | A `Skeleton` in the part's own shape, with a name ("Loading the queue").                                           |
| Empty          | `EmptyState`: what is missing in plain words, and the one next step.                                               |
| Missing value  | Its own words. Never a blank, a zero or a dash (rule N1).                                                          |
| Error          | One sentence on what to do, an icon, in ink; the field takes the heavy ink edge (rule A2).                         |
| Narrow         | No sideways scroll at 320 px; a touch target of 40 px (rules L3, D3).                                              |
| Dark           | Tokens only, so it follows the theme; check it once in dark.                                                       |
| Reduced motion | Every transition and the spinner stand still (rule M3).                                                            |

## 19. Naming

- **G1 · A part is named for what it is, in one or two words.** `ListRow`, `DatePicker`. Not for where it is used
  (`DoctorCard`) or how it looks (`BlueBox`).
- **G2 · Props are named for meaning.** `state`, `tone`, `selected`, `busy`. Never a colour (`color="red"`).
- **G3 · The same prop means the same thing everywhere.** `label` is the accessible name. `disabledReason` is why
  a control is off. `busy` is a wait. `onGo` goes somewhere; `onChange` changes a value; `onToggle` opens or closes.
  `words` holds the part's own short strings, so a screen can pass another language. `lead` and `trail` are the
  slots before and after. `note` is one line under a title; `hint` is one line under a field's label.
- **G4 · Sizes are `s`, `m`, `l`.** `m` is the default and is never written.
- **G5 · Files are by tier, not by screen.** A general part goes in the tier file it belongs to (section 15). A
  part only one screen needs stays in that screen's folder until a second screen asks for it.
- **G6 · Tokens are `tk-` plus the job.** `tk-ink-2`, `tk-accent-tint`, `tk-sunk`. A new token is named for its
  job, has light and dark values, and is added to `kit.css` only.

## 20. Do and don't

| Do                                                                        | Don't                                                         |
| ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Use red, amber and green for the patient's state, with an icon and a word | Use them for errors, success, deltas, "active" or delete      |
| Mark an error in ink with an icon and a sentence                          | Turn the field red, or the valid field green                  |
| Use the accent for what is chosen, focused, or a link                     | Use a place hue on a button, link, focus ring or count        |
| Keep one filled button per region                                         | Fill two buttons, or fill a tag                               |
| Separate with a hairline or a sunk tint                                   | Add a coloured bar down an edge, a gradient or a glow         |
| Open detail in a centred `Dialog` or beside the work in a `Rail`          | Slide a sheet or drawer in from an edge                       |
| Change colour in 150 ms; unfold in place in 250 ms                        | Slide, scale, bounce, pulse for attention, or animate on load |
| Use the durations 100, 150, 250 or 400 ms on `ease-tk`                    | Invent a duration or a spring                                 |
| Say why a control is off                                                  | Leave a dead grey control                                     |
| Let text wrap                                                             | Truncate a name, a medicine, an allergy or a reason           |
| Pass clinical words, units and tones in as props                          | Write a clinical word, a dose or a range inside a part        |
| Label every example "sample" and use no real names                        | Invent a patient, a reading or a reference range              |
| Use `Stack`, `Row`, `Grid` and the 4 px steps                             | Use arbitrary margins, sizes, radii or hex colours            |
| Upgrade a part in place, adding props                                     | Copy a part to change it, or rename a prop others use         |

## 21. Taking ideas from references

Reference boards and other products are a source of patterns, never of rules.

- **R1 · Take the job, not the paint.** Note what the pattern lets the reader do (step through records, fold a
  section, find a place in a tree). Build that with the kit's tokens.
- **R2 · The rules win.** A reference's gradient becomes ink; its red and green deltas become an arrow, a number
  and a word; its side sheet becomes a centred dialog or a rail; its bounce becomes a 150 ms colour change; its
  left bar on the active row becomes the accent tint.
- **R3 · Write down what was left out.** The catalogue records, for each reference, what was taken and what was
  not, with the rule that decided it.
- **R4 · A reference is not a reason to build.** A part is built when a screen needs it (section 14, step 1);
  until then it is listed as proposed.
