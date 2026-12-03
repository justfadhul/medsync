# Triage desk: research

Owner request (3 Dec 2026): "lets move on to the triage desk." Pinterest's search pages need a browser, so the references came through web search and the public pages it found: the ideas pages hospital queue management dashboard, patient list UI, patient dashboard UI, patient management system UI design, vital signs patient monitor, healthcare dashboard UI and hospital management dashboard interface, and the board "Patient monitor" (liuyuke1996). 192 pins on eight sheets; 6 at full size ([01-triage-references.jpg](triage/01-triage-references.jpg)). Third-party designs, for study only.

The product's own triage was the starting point: the clinic floor's Triage view and panel (`components/clinic-floor/triage.tsx`, screenshots in `docs/clinic-floor/screens/triage-*.jpg`), its words (`FLOOR.triage`, `FLOOR.panel`, draft) and the engine (`lib/triage`: `runTriage`, `interpretVitals`, `recommend`, `LIFE_THREAT_DISCRIMINATORS`, `ACUITY_TIERS`).

| Pattern in the references                                                        | Kit part                                  |
| -------------------------------------------------------------------------------- | ----------------------------------------- |
| A monitor's tiles: the value huge, a small label above and the unit beside (K05) | `VitalInput` with `VitalVerdict` under it |
| A patient list row: avatar, name, a measure, a flag, one action (K02-01, K02-07) | `TriageQueue` rows                        |
| A today list with times and dots down the side (K02-12)                          | the wait and "since 08:12" in each row    |
| A counter board: who is next, large, with their token (K01-04)                   | `NextUp` on the navy band                 |
| A dashboard header of a few figures                                              | `StatStrip` (waiting, longest, done)      |
| A legend of coloured levels, each with its word                                  | `LevelTag`, `LevelPick`                   |

Not for us:

- **Red, amber and green for waiting.** Queue boards colour a long wait red. Waiting is workflow, so a long wait is heavier ink and a darker bar, never a health colour.
- **Waveforms and live trends.** The desk takes one set of observations; the monitor's waveforms belong to a bedside monitor, not to triage.
- **A score dial or gauge.** NEWS2 is a fact beside the level ("NEWS2 7"), not a dial: the level and its reasons are what the nurse acts on.
- **Red for a critical vital.** The floor's rule stands: a flagged vital is amber with its mark and the engine's word; red is kept for a life threat (L1), which raises the alarm.
- **A side panel.** Triage opens as a centred workspace dialog (owner rule: no side sheets), Steps 1 and 2 left, Steps 3 and 4 right.

## Sources

- https://www.pinterest.com/ideas/hospital-queue-management-dashboard/894404919885/
- https://www.pinterest.com/ideas/patient-list-ui/901750897403/
- https://www.pinterest.com/ideas/patient-dashboard-ui/955750166315/
- https://www.pinterest.com/ideas/patient-management-system-ui-design/915517938176/
- https://in.pinterest.com/ideas/vital-signs-patient-monitor/944343500063/
- https://www.pinterest.com/ideas/healthcare-dashboard-ui/923674589064/
- https://www.pinterest.com/liuyuke1996/patient-monitor/
- https://www.pinterest.com/ideas/hospital-management-dashboard-interface/924995541065/
