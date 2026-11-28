# StatCard

One number that matters and how it has moved (after the owner's reference, 28 Nov 2026): the label, the number with "from" what it was, and a tinted pill with the trend (arrow and per cent). Sizes: `l` (a headline figure), `m` (a dashboard figure, with an optional round `icon` tile) and `s` (compact, no pill). With `signed`, the number is itself a change ("- 1.7 kg") and takes the trend's colour. Numbers below ten thousand show in full (1,284); above, short (12.9K).

**Colour follows which way is better for that number** (owner ruling, 28 Nov 2026). `better` says which way is good: the trend is green and says "better" when it moves that way, amber and "worse" when it does not, and red only where `worse="critical"` marks a dangerous move (oxygen saturation falling). A number with no good direction (reminders sent, visits booked) stays grey. The arrow gives the direction and the word gives the meaning, so colour is never alone; a screen reader hears "Down 1.81%, better".

| Number                                    | Better                | Why                               |
| ----------------------------------------- | --------------------- | --------------------------------- |
| Weight, when losing weight is the goal    | down                  | Falling toward a healthy weight   |
| Blood pressure, HbA1c, high blood glucose | down                  | Falling toward the target         |
| Haemoglobin in anaemia                    | up                    | Rising out of anaemia             |
| Oxygen saturation                         | up; worse is critical | A fall can be dangerous           |
| Steps, visits kept, check-ins             | up                    | More care received                |
| Waiting time, no-shows, cancellations     | down                  | Less waiting, fewer missed visits |
| Reminders sent, visits booked             | none                  | A count, not a goal               |

## Compact alternatives (owner comment, 28 Nov 2026)

`StatStrip` puts several figures in one card, split by hairlines: two across until the strip has 36rem, then all in a row (a container query). `StatLine` puts one figure on a single line (label at the left, number and trend at the right) for a patient's summary or a sidebar. Both show the trend as a small arrow and per cent in the trend's colour, with "better" or "worse" spoken.
