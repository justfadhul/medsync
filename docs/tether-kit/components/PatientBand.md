# PatientBand

Who this is, on every clinical screen (Set 8, the plan's PatientBand): one part for the seven identity strips there were (the EMR safety bar, the lab's `PatientBand`, `PatientIdentityCard`, `RecordHeader`, the resus `ContextBar`, `Ident`/`TwoIds`, and the prescribe strip).

The `name` (or the code when the name is not revealed, never a made-up name) with two `identifiers` in mono (Law 5), `ageSex`, a `photo` (initials, or a signed photo URL; never a stock face), the `place`, and `flags` as `StatusTag`s in words (pregnancy only when the record has it; Deceased neutral, and the page removes clinical actions; "1 critical result to acknowledge" in caution). `restricted` is a lock and a word and reveals nothing.

Then the two lines that never fold away, even on a phone: the `allergy` line (items listed worst first, or the engine's words; "Not recorded" is caution and is never shown as "None") and `weight` with when it was taken (caution when missing or old, because doses per kilogram wait for it). Each line can carry one `action` (Edit, Record allergies, Add weight).

Every word and tone comes from the engines (the safety bar in `lib/emr/chart`, `lib/emr/allergy.ts`) and the screen's copy; the kit decides nothing clinical. The `summary` sentence is read first by a screen reader; the section is labelled by the name, a real heading at the page's level (`headingLevel`).

- `bar` (default): light, at the top of a record or desk; sticky is the page's choice.
- `band`: navy, where the patient heads a workspace (the lab bench).
- `strip`: one line inside a dialog (Prescribe, a result), so the patient stays in sight.

It follows its own width (a container query): the allergy and weight actions move beside their lines from 34rem.
