# Readings: research

Owner request (30 Nov 2026): "go ahead with patient readings". References from Pinterest's public "ideas" pages: Apple Health app UI, Apple Health dashboard UI, health app dashboard design, Google health app UI (about 590 pins; 96 looked at on sheets; 6 at full size, [01-health-references.jpg](readings/01-health-references.jpg)). Third-party designs, for study only.

| Pattern in the references                                                                                                                    | Kit part                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Summary rows: the kind's name in its colour, the time at the right, "Latest", the number large with a small unit, a small chart at the right | `ReadingTile` with `Sparkline`                                                          |
| A word beside every number ("Ok", "Excellent", "Resting rate")                                                                               | The engine's words as a `StatusTag`                                                     |
| A week chart with the target range shaded                                                                                                    | `ReadingChart`, with a ring on points outside the target and a table for screen readers |
| A form that says what the number means as it is typed                                                                                        | `ReadingCheck`                                                                          |

Not for us: health scores out of 100 and "wellness" numbers (nothing in the record supports them), red for every point outside a range (amber outside the target; red only for danger, from the rules file), gradients and glows, 3D organs.

The kit judges nothing: every judgement and word comes from `checkReading()` over `packages/clinical-rules/patient-thresholds.v0.json`, pending the CSO.
