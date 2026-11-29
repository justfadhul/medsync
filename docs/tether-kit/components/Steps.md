# Steps

Where someone is in a few named steps (Set 8, the plan's StageBar, from `v2-stages.tsx`). Done steps are ticked in the accent, the current one is the ink and bold, the rest wait in grey; never red, amber or green, which are for health. `currentLabel` gives the current step more exact words ("Waiting for the doctor") while the others keep their names. In words only: never a position in a queue, a count ahead or a wait (MR4).

- `list` (default): down the page, with the `time` each step happened; the visit screen.
- `row`: across, the label and time under each mark; turns into a list under 36rem of room (a container query). The lab's and pharmacy's step bars.
- `strip`: a thin bar of segments with the current words under it; a card on Home. Its bar is hidden from screen readers, and a list of the steps is read in its place.

For a visit, `stageOf()` in `packages/patient-core` gives the step and its words from the appointment and the clinic floor, so the phone, the web and the widget agree. It is an ordered list named by `label`; the current step has `aria-current="step"` and done steps say "done". The "Called to Room 4" banner stays with the visit screen for now.
