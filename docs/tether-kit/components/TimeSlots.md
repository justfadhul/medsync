# TimeSlots

A time at a clinic: the clinic's own times as a radio group (Base UI RadioGroup), grouped into morning, afternoon and evening, read as people say them ("9:30 am"). Taken times stay in place, struck through and named "taken", so the shape of the day does not jump as others book. `slots` are `{ time: "09:30", taken? }`; label, hint and error work as on every group.

Each part of the day is a soft card (after the owner's reference, 28 Nov 2026) with its label and how many times are free; slots are white pills inside it, and taken ones lose their box and are struck through.

## WeeklyHours

The other side of time slots: the hours a clinic or a clinician is open, day by day, after the same reference. Each day is a soft row with a `Switch`; a closed day says "Closed". Turning a day on opens the row (on the expo-out curve) to its hours as a "from to" pair of compact `Select`s on one line; Add hours splits a day ("8:00 am to 12:30 pm, 2:00 pm to 5:00 pm"), × removes a range, and Copy to every day copies the day. Turning a day off and on again restores its hours. Hours that end before they start, or overlap, say so in the error red (`checkHours`). `value` is `{ mon?: [{ from, to }], … }`; `days`, `start`, `end` and `step` set what is offered. On the narrowest phones the hour boxes drop their chevron so "12:30 pm" never clips.
