# Readings

Blood pressure, sugar, weight and pulse (Set 8; from `v2-reading-card.tsx`, `care-week-chart.tsx`, `care-sugar-diary.tsx`, `reading-check.tsx` and `reading-dialog.tsx`; after the references in `docs/tether-kit/research/readings.md`). A reading's judgement is a patient's clinical state, so these parts carry green, amber and red, always with words and an icon, and always from `checkReading()`; the kit judges nothing.

- **ReadingTile:** the latest of one kind: its name in the readings place colour and when it was taken, "Latest", the number large with a small unit, the engine's words as a StatusTag, the week as a `Sparkline` with the target shaded, and a line for the week ("4 of 7 above target this week"). A link to the kind's page with `href`.
- **Sparkline:** a small line of recent values that joins across days without a reading, the target band shaded, the last point in its judgement's colour. Decoration beside words that say the same.
- **ReadingChart:** a week against the target: the band shaded, gridlines with their values, a line per series (blood pressure has a solid top and a dashed bottom), each point in its judgement's colour, and a ring on points outside the target so the shape tells too. A legend in words, and the numbers as a table for screen readers.
- **ReadingCheck:** what the reading being typed means, live, under the numbers: the engine's words with their icon on the judgement's tint, and a line of what to do. A polite status. A danger judgement is the screen's cue to open the danger interrupt.
- **SugarDiary:** a week by time of day (`DIARY_SLOTS`): each cell the number on its judgement's tint with an icon; an empty cell is a dashed outline and says "Not measured". A real table, scrolling inside its card on a phone.

Logging a reading composes kit parts: `Segments` for the kind, `NumberInput` (with `UNITS.glucose` to switch mmol/L and mg/dL, `UNITS.weight`), `ChipGroup` for when it was taken, and `ReadingCheck` under the numbers.
