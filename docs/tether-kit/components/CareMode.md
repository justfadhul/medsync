# Care mode

For a patient living with a long-term condition (Set 8, from `care-ring.tsx`, `care-plate.tsx`, `mood-face.tsx` and `v2-care.tsx`; redesigned after the references in `docs/tether-kit/research/care.md`). Care mode is behind `careModeOn` and its gate (CG) is not signed: these are kit parts only. Every word comes from the screen's copy.

- **TodayCard:** what matters now, first thing. A small line in spaced capitals, the title large, a note, one action and a `ProgressRing` at the right. `band` (navy) for most days, `plain` for a quiet day, and `danger`, the only red (MR5), announced at once; its action opens the danger dialog with Help.
- **DayStrip:** a row of days that scrolls sideways; today ringed, the chosen day navy, a tick under days whose plan was all done. A radio group: one tab stop, arrow keys, Home and End.
- **CarePlan:** today's doses, injections, checks, walks and meals to tick. A progress line ("4 of 6 done") and bar, then a card per item: its kind as an IconMark, the name, the time and note, its state in words ("Taken 08:05", "Later", "Missed") and a 44px round tick, a toggle named by `tickLabel`. Never a dose amount: a medicine reads "As on your pharmacy label" (MR3). Missed is grey words, never red or amber. Ticks queue offline in the app (MR13); the kit only reports them.
- **WeekTrack:** each item's week as dots: done ticked in the accent, missed an empty ring, nothing planned a small grey dot, days ahead faint; today's column marked; a quiet streak line. Every dot says its day and state to a screen reader. Under 26rem the dots move under the name, with the day's letter on each.
- **ProgressRing:** an arc from twelve o'clock filling over 400ms (still under reduced motion), the number in the middle; an image when it has a `label`.
- **MoodPicker / MoodFace:** three faces with their words, a radio group; the chosen one grows a little (not under reduced motion). Quiet tokens: a mood is not a clinical state, and the answer never changes care by itself.
- **PlateGuide:** greens on half, matooke and beans on a quarter each, in quiet tokens; an image named by `label`.
