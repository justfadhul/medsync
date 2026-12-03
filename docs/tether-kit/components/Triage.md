# Triage desk

Set 9 · Tier 4. Source `components/tether-kit/triage.tsx`. The kit's own, over the triage engine (`lib/triage`) and the clinic floor's words (`FLOOR.triage`, `FLOOR.panel`, draft, not CSO-signed). Research: [docs/tether-kit/research/triage.md](../research/triage.md).

The kit judges nothing. Every level, reason, vital word and recommendation comes from `runTriage`, `interpretVitals` and `recommend`; every word from the screen's copy. The demos run on the clinic floor's own sample morning (`busyMorning`, invented names), labelled as samples.

## Parts

| Part            | What it is                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LevelTag`      | A triage level: its swatch and its word ("L2 · Orange") on the level's tint. `size="l"` for the result.                                                                                                                         |
| `TriageStep`    | One step of the form: its caption ("Step 2 · Observations") over a hairline, an optional `aside` (a "+ Blood sugar" button).                                                                                                    |
| `ThreatCheck`   | Step 1: the engine's six life threats and "None of these". Any one ticked raises the alarm (`role="alert"`), the one red on the desk.                                                                                           |
| `VitalVerdict`  | The engine's word for one vital, in `VitalInput`'s `check`: plain with a tick, amber with its mark when flagged, dashed not recorded.                                                                                           |
| `TriageOutcome` | Step 3: the waiting line until the vitals are in; then the level large, its meaning, the reason, scores, two recommendations, "+n more".                                                                                        |
| `LevelPick`     | "Your level (you can change it)": L2 to L5 as four short toggles (meanings spoken), the engine's own marked Suggested, `why` shown when it is changed.                                                                          |
| `TriageQueue`   | The line: groups ("Look at first · desk flags", "In order of arrival"), each row why, wait with a bar, level or re-check, one action.                                                                                           |
| `TriagePerson`  | Who is being triaged, at the top of the pop-up, in the vital's manner but one short row: the name, sex, age and code in small capitals, then each fact in its own cell (why, the wait as a figure with since when, booked for). |
| `BpClass`       | Where a blood pressure falls: the classes and ranges from the engine's reference (`ADULT_BP_CLINICAL`), the reading's class filled with a tick. It follows the numbers; nobody sets it by hand.                                 |
| `NextUp`        | Who to triage next, on the navy band, with the start button. It names who the line already puts first; it never reorders.                                                                                                       |

## Composition

The desk is a `StatStrip` (waiting, longest, done today), `NextUp`, and `Tabs` (Waiting, Re-checks, Triaged today) over a `TriageQueue`. Triage opens a centred `Dialog` with `workspace` and `dismissible={false}`, titled Triage: the `TriagePerson` card first, then Step 1 and Step 2 on the left, Step 3 and Step 4 on the right, each column scrolling on its own on a wide screen and stacked on a phone. The footer's button names the line and level ("Send to the OPD line · L3 · Yellow"); its disabled reason lists what is still needed, or says L1 goes to resus.

If the engine says L1, a level chosen earlier is set aside: L1 is never overridden at the desk.

## Size

The pop-up is a working form, so it is kept small (owner comments, 3 Dec 2026): the vitals are `VitalInput` with `compact` (one short row each, the part labels spoken only), the steps are cards, and the levels are one row of toggles.

## Colour

- The five triage levels wear their own CSO-owned colours, copied unchanged from the product's acuity chips (`components/reception/desk.module.css`): L1 the critical tint, L2 orange, L3 yellow, L4 the stable tint with a green edge, L5 sky. Each has a tint, its text and an edge. They are kit-only tokens (`pw-triage-{1–5}-{tint,text,edge}`) in the prototype palette, light and dark; Tide does not carry them yet, so adopting these parts in the product needs those tokens added to Tide with the CSO's values. A level always shows its word.
- A flagged vital (borderline, abnormal, critical) is amber with the warning mark and the engine's word. Red is kept for a life threat.
- Waiting, a due re-check and a desk flag are workflow: ink weight and words, never red, amber or green.

## Tests

`tests/design/tether-kit.test.ts`, "Set 9 · triage desk": the level's word and tokens, the tokens only in `triage.tsx` and present light and dark, the vital's amber and no red, the engine's words flowing through, the alarm only with a threat, two recommendations and a Popover, one pressed level with Suggested, and a line with no health colour.
