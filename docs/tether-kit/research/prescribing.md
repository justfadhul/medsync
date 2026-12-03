# Prescribing: research

Owner request (3 Dec 2026): "go ahead with prescribing". Pinterest's search pages need a browser, so the references came through web search and the public pages it found: the ideas pages pharmacy app design ideas, medication tracker UI mobile screens, medicine app design, medical app UI design and smart pill reminder app, and the boards "Prescription app" (christopherclark202), "Pill control UI" (davidlin1401) and "Pill box app" (thyen_96). 192 pins on eight sheets; 6 at full size ([01-medicine-references.jpg](prescribing/01-medicine-references.jpg)). Third-party designs, for study only.

The product's own dialog (`components/clerking/plan/prescribe-dialog.tsx`, ADR 0186; screenshots in `docs/emr/clerking-v2/plan/screenshots`, R01 to R05) was the starting point: three columns (what, how, check), the facts strip on top, regimens or "No verified regimen yet", the dose struck through when changed, checks with reason chips, and "Answer … to continue" beside the button.

| Pattern in the references                                                      | Kit part                  |
| ------------------------------------------------------------------------------ | ------------------------- |
| A medicine card: a tinted mark, the name large, one quiet line, small pills    | `DrugList` rows, `RxLine` |
| The detail screen's attribute tiles ("Amount 2 pill/day", "Cause", "Cap size") | `WillRead` tiles          |
| "I take 1 pill at 8:00 AM": the prescription said as one sentence              | `WillRead`                |
| The dose large in its card, the schedule under it                              | `RegimenPick` cards       |
| A summary tile with one large figure and its unit                              | `RateReadout`             |
| Pills under a card for when and why ("After breakfast", "Diabetes")            | `RxLine` tags             |

Not for us:

- **Pill pictures, colours and shapes.** They identify a brand's product; the formulary is generic only and brand names are never shown (ADR 0187). The mark is the form (bag, injection, tablet), not the pill.
- **Steppers for "1 pill".** A dose here is typed or comes from a signed regimen; a stepper invites guessing. The kit's NumberInput keeps its steppers for small corrections only.
- **Red for a warning.** A check that fired is amber with its mark and its word ("Stop and check", "Check"); red is kept for genuine emergencies.
- **Reminders, streaks and "All taken".** They belong to the patient's care mode (Set 8), not to the prescriber.
