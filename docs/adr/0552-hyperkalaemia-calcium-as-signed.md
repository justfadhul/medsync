# ADR 0552: The hyperkalaemia chart gives calcium gluconate as the CSO signed it

**Status:** Accepted, 22 Dec 2026. The owner (also the CSO) chose to bring the app's draft into line with the dose
they signed. Migration 0321 is GATED. The chart's wording is a draft, and its seed stays unsigned.

Changes the calcium numbers of migration 0285 and the "ca" step of 0282 (prescribing kit P5, FEATURES.md §2.3).

## Context

Two doses of calcium gluconate 10% for high potassium stood side by side:

| Where                           | Dose                                                    | Repeats                         | Most in total |
| ------------------------------- | ------------------------------------------------------- | ------------------------------- | ------------- |
| Doctor desk, signed 21 Dec 2026 | 30 ml (3 g) over 10 minutes, only with ECG changes      | none named                      | 30 ml (3 g)   |
| App draft (0285)                | 10 ml (1 g) over 5 to 10 minutes, only with ECG changes | every 10 minutes, up to 3 doses | 30 ml (3 g)   |

## Decision

1. The seed holds one dose of 30 ml (3 g) over 10 minutes. `maxDoses` is 1, because the signed line names no repeat.
   Changing only the size of the dose would have allowed three doses of 30 ml, which is 90 ml.
2. After the dose the chart says to repeat the ECG and, if it is still abnormal, to call a senior and the renal team.
   It offers no second dose.
3. The doctor can mark "ECG back to normal" after any dose, the last one included. Before, the button went away with
   the last allowed dose.
4. After the last dose the nurse gets a task to repeat the ECG, at the time the next dose used to fall due (10
   minutes, a draft number). Before, the second dose was what brought the nurse back.
5. Supply is unchanged: three ampoules of 1 g.

## Consequences

- Ship 0321 and the app together.
- **A hospital's own copy is not changed.** Signed or not, it keeps the dose it was made with, and the chart still
  runs it. 0321's header has the query that finds these copies.
- **The app cannot replace such a copy yet.** Signing a seed copies it under the seed's version number, so a second
  copy is refused while a first one exists. Versioning a hospital's copy is separate work, needed before this
  protocol is used anywhere that holds an old copy.
- **A copy with one signature can still take its second** and go live on the old dose. Check for one before the
  protocol is switched on at a hospital.

## Open, for the CSO

- Whether a second dose may be given if the ECG is still abnormal, and after how long. Today the chart cannot record
  one, even if a senior orders it.
- **On digoxin.** The draft line says to give the calcium over 30 minutes. It was written for 10 ml and now applies
  to 30 ml. It was not part of what was signed.

## Known limits, there before this change

- If the ECG changes come back after "ECG back to normal", the chart ignores them until that mark is undone.
- Ending a chart and starting a new one offers the calcium again; the new chart does not know about the first dose.
- Two devices recording the dose at the same moment may both be accepted (read in the code, not reproduced).
