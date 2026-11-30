# Care mode: research

Owner request (29 Nov 2026): "go ahead with care mode". References from Pinterest's public "ideas" pages: medicine app design, daily habit tracker app, habit app design, Apple Fitness app UI, fitness app home screen (about 930 pins; 120 looked at on sheets; 8 at full size, [01-care-references.jpg](care/01-care-references.jpg)). Third-party designs, for study only.

## What the references agree on, and where it went

| Pattern                                                                                | Kit part                             |
| -------------------------------------------------------------------------------------- | ------------------------------------ |
| A hero card for today with a ring showing how far through ("4 of 5 completed", 75%)    | `TodayCard` with `ProgressRing`      |
| A row of days across the top, today marked, the chosen day filled                      | `DayStrip`                           |
| Today's items as cards: an icon tile, the name and time, a big round tick at the right | `CarePlan`                           |
| A progress bar and "3 of 6" over the list                                              | `CarePlan` `progressText`            |
| Habits as rows of day dots, with a streak ("20 days")                                  | `WeekTrack`                          |
| "A habit tracker that doesn't guilt you": missed days quiet, not red                   | Missed is grey words everywhere      |
| Activity rings with the number in the middle                                           | `ProgressRing` (one ring, not three) |
| "How are you feeling today?" as faces                                                  | `MoodPicker` with the phone's faces  |

## Not for us

Dose amounts and pill counts on a patient's plan (MR3: "As on your pharmacy label"); red or amber for a missed dose (only danger is red, MR5); gamified rewards, badges and confetti (decorative motion; Tide allows none); 3D pills and glows; streak-loss warnings.

## Open for the owner and the CSO

Care mode is behind `careModeOn`, and Gate CG is not signed. What counts as missed (and when), whether streaks are shown at all, and what a low mood leads to are decisions for the owner and the Clinical Safety Officer.
