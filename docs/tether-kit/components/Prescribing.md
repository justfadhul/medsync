# Prescribing

The pieces of the one Prescribe (ADRs 0186 and 0187, `PRESCRIBE_V2`, `docs/prescribing/HANDOFF.md`) over the prescribing engine in `lib/prescribing`. Set 9, Tier 4; after the references in `docs/tether-kit/research/prescribing.md`. The kit judges nothing and proposes no dose: `resolveRegimens` offers a regimen only from a verified, CSO-signed dose (today the signed emergency entries: Glucose 10%, Sodium chloride 0.9%, Ringer's lactate, Glucagon); `planChecks` decides every check; `willRead` writes the sentence; `regimenEdits` finds the changes; `fluidRate` does the arithmetic. Every word comes from the engine or the screen (`PRESCRIBE_COPY`, draft).

- **RxFacts:** what the dose depends on, first: age band, weight with where and when, kidney function, allergies, pregnancy. A fact not recorded is a dashed chip that says so; an allergy (or a safety fact the screen marks `caution`) is amber with a warning mark.
- **DrugList:** the formulary as a small table per class, generic names only (after the owner's comments): three columns the screen names (Medicine with its first form, Regimen in words, live Stock in words), three rows, and the rest of the class in a Menu under the table ("4 more in this class"), so the list never grows. A chosen medicine from further down takes the last row. The chosen row is filled. Stock is supply, not the patient: no red, amber or green, only heavier or lighter ink and the word; the full stock line (`stockLineWords`) sits beside the chosen medicine. Each row is a toggle.
- **RegimenPick:** the signed regimens for this patient's band as cards (real radios): the indication, "applies to this patient", the dose large, how and how often, the working for a per-kg dose, what next. With none, a dashed box gives the engine's sentence ("No verified regimen yet: type the dose.").
- **ChangedFrom:** each field changed from the chosen regimen, the regimen's value struck through, the new one after an arrow, "was" and "now" for screen readers, and the screen's "Use the regimen". A polite status.
- **WillRead:** the prescription as the note will hold it, large, with its parts as tiles. A blank reads as the engine writes it ("[dose] mg").
- **RxCheck:** a check that needs an answer: the outcome as a mark and its word ("Stop and check" filled amber, "Check" amber tint, "Note" information), the title, "proposed" until the CSO signs it, the record's sentence, then the answers (a `FollowUp` of the engine's reason chips, and a `Textarea` for "Other").
- **CheckRest:** the checks that need none (passed, does not apply, not checked), one row of pills, a count and its word ("Not checked" dashed), each opening a Popover with those checks and their reasons; the form never stretches and "not checked" is never silent.
- **RxLine:** a line in the prescription before it is signed: the sentence, quiet tags, Edit and Remove.
- **RateReadout:** a fluid's rate in mL/h and drops/min, large.

The dose, route, how given, how often and course are the kit's `NumberInput` and single `ChipGroup`s; the action is an `ActionBar` whose button gives `verifyAnswers`' reason when it waits ("Answer "Allergy" to continue.").

## Not yet

- Order sets, brand choice, supply quantity, repeats and the review before Sign and send compose these parts with Dialog, RadioCards and Table; they are not parts of their own.
- The medicine chart (MAR) belongs to the chart and monitoring graphs.
- The kit has no interaction display beyond `RxCheck`: interactions stay "not checked" until a reference is signed.

## Compact dose form

After the owner's comment, the dose form is compact: `Field` and every choice group take `beside` (the label in a left column once the nearest `@container` is 24rem wide, stacked below that), the unit chips sit next to the dose, and `ChipGroup` takes `compact` (smaller chips, no plus or tick; a chosen chip is filled solid, an unchosen one outlined, and widths never change).

## Prescribe is a pop-up

At the owner's request, Prescribe opens from the prescription as a centred `Dialog` with `workspace` (80rem wide, a fixed height so it never jumps as it fills; no side sheet). The facts sit across the top. On a wide screen, three columns scroll on their own: find the medicine, the dose, and what it will read with the checks. Below that they stack and scroll together, and on a phone choosing a medicine brings the dose into view. The footer holds Cancel and the one action, which says what is missing. Adding closes the pop-up and puts the line in the prescription. It is not dismissible by a click outside, because it holds unsaved answers.
