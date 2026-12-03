# Prescribing

The pieces of the one Prescribe (ADRs 0186 and 0187, `PRESCRIBE_V2`, `docs/prescribing/HANDOFF.md`) over the prescribing engine in `lib/prescribing`. Set 9, Tier 4; after the references in `docs/tether-kit/research/prescribing.md`. The kit judges nothing and proposes no dose: `resolveRegimens` offers a regimen only from a verified, CSO-signed dose (today the signed emergency entries: Glucose 10%, Sodium chloride 0.9%, Ringer's lactate, Glucagon); `planChecks` decides every check; `willRead` writes the sentence; `regimenEdits` finds the changes; `fluidRate` does the arithmetic. Every word comes from the engine or the screen (`PRESCRIBE_COPY`, draft).

- **RxFacts:** what the dose depends on, first: age band, weight with where and when, kidney function, allergies, pregnancy. A fact not recorded is a dashed chip that says so; an allergy (or a safety fact the screen marks `caution`) is amber with a warning mark.
- **DrugList:** the formulary by class, generic names only. Each class is one list of compact rows (no icon, after the owner's comments): the name, the presentations, the reference state as a tag in words (accent for a signed regimen, a dashed outline for "Not verified"), the stock line. Each row is a toggle.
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
