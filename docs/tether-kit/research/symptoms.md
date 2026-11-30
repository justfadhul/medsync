# Symptom pickers: research

Owner request (30 Nov 2026): "go ahead with symptom pickers". Pinterest's search pages need a browser, so the references came through web search and the public pages it found: the board "Symptom checker" (danieljaystudio), the ideas pages mental health app UX design and colour-coded body map pain tracker, and the board "Health app design" (rolex_jusva). About 470 pins; 120 on sheets, 6 at full size ([01-chooser-references.jpg](symptoms/01-chooser-references.jpg)). Third-party designs, for study only.

| Pattern in the references                                                | Kit part                                  |
| ------------------------------------------------------------------------ | ----------------------------------------- |
| "Assessment · 1 of 7": one big question at the top, a thin progress line | `FlowHeader` (booking), or the page title |
| Large option tiles, an icon over a short word, two or three across       | `AreaGrid`                                |
| A chosen tile keeps a ring and fills its mark                            | `AreaGrid`, `SymptomRow`                  |
| Answers as big rounded pills under the question                          | `FollowUp`                                |
| "Select one or more options", then one dark button at the bottom         | `ChosenTray`                              |
| The result as one card with the word large                               | `CareCard` (danger interrupts)            |

Not for us:

- **Body maps.** The pain-tracker references colour regions of a body outline. The signed catalogue groups symptoms into areas that are not all places on the body ("Fever & infection", "Mood, sleep & mind"), so a map would invent a mapping the catalogue does not hold. The AreaGrid follows the catalogue.
- **Faces and mood scales.** They suit a check-in (the MoodPicker, care mode); a symptom is ticked, not rated.
- **Red for the danger signs.** They are amber with a warning mark and the words read out; red is the outcome's, when the tier is get help now (MR5).
