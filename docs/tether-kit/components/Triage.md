# Triage desk

Set 9 · Tier 4. Source `components/tether-kit/triage.tsx`. The kit's own, over the triage engine (`lib/triage`) and the clinic floor's words (`FLOOR.triage`, `FLOOR.panel`, draft, not CSO-signed). Research: [docs/tether-kit/research/triage.md](../research/triage.md).

The kit judges nothing. Every level, reason, vital word and recommendation comes from `runTriage`, `interpretVitals` and `recommend`; every word from the screen's copy. The demos run on the clinic floor's own sample morning (`busyMorning`, invented names), labelled as samples.

## Parts

| Part            | What it is                                                                                                                                                                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LevelTag`      | A triage level: its swatch and its word ("L2 · Orange") on the level's tint. `size="l"` for the result.                                                                                                                                                                                                              |
| `TriageStep`    | One step of the form: its caption ("Step 2 · Observations") over a hairline, an optional `aside` (a "+ Blood sugar" button).                                                                                                                                                                                         |
| `ThreatCheck`   | Step 1: the engine's six life threats and "None of these". Any one ticked raises the alarm (`role="alert"`), the one red on the desk.                                                                                                                                                                                |
| `VitalVerdict`  | The engine's word for one vital, in `VitalInput`'s `check`: plain with a tick, amber with its mark when flagged, dashed not recorded.                                                                                                                                                                                |
| `TriageOutcome` | Step 3: the waiting line until the vitals are in; then the level large, its meaning, the reason, scores, two recommendations, "+n more".                                                                                                                                                                             |
| `LevelPick`     | "Your level (you can change it)": L2 to L5 as four short toggles (meanings spoken), the engine's own marked Suggested, `why` shown when it is changed.                                                                                                                                                               |
| `TriageQueue`   | The line: groups ("Look at first · desk flags", "In order of arrival"), each row why, wait with a bar, level or re-check, one action.                                                                                                                                                                                |
| `TriagePerson`  | Who is being triaged, at the top of the pop-up, as a profile header on a soft tint: initials, name, sex and age, the code in mono, then each fact led by its icon and its label in small capitals (why, booked for, needs, last time), the wait at the right end as a figure. One row when wide, stacked on a phone. |
| `BpClass`       | Where a blood pressure falls: the classes in order with their ranges, the reading's class filled with its flag (green with a tick in range, amber with a mark outside it). It follows the numbers; nobody sets it by hand. `schemes` adds a select for the classifying body.                                         |
| `GcsInput`      | The Glasgow Coma Scale, small: one row per part (eye, verbal, motor), its scores as numbered squares (each word spoken and on hover), the chosen word beside them, filled green with a tick or amber with a mark (`judge`); the sum and its spelling ("14 · E4 V4 M6") with its flag (`totalTone`).                  |
| `LevelWhy`      | What set a level, for `LevelPick`'s `explain` (on hover and focus of the engine's level): the engine's reasons, then each NEWS2 parameter with the engine's band and points, a row that added points amber with a mark, and the total.                                                                               |
| `SendSplit`     | The pop-up's one action with where it goes: the send button ("Send to the OPD line · L2 · Orange"), and a chevron opening a Menu of clinics and doctors, the current ones ticked; the reason under the pair.                                                                                                         |
| `NextUp`        | Who to triage next, on the navy band, with the start button. It names who the line already puts first; it never reorders.                                                                                                                                                                                            |

## Composition

The desk is a `StatStrip` (waiting, longest, done today), `NextUp`, and `Tabs` (Waiting, Re-checks, Triaged today) over a `TriageQueue`. Triage opens a centred `Dialog` with `workspace` and `dismissible={false}`, titled Triage: the `TriagePerson` card first, then Step 1 and Step 2 on the left, Step 3 (with the note) on the right, each column scrolling on its own on a wide screen and stacked on a phone. There is no Step 4 (owner comment, 3 Dec 2026): the footer's `SendSplit` names the line and level ("Send to the OPD line · L3 · Yellow") and carries where to send on its menu. "+N more" recommendations open a centred landscape Dialog. Hovering or focusing the engine's level shows `LevelWhy`; touch shows nothing, so the same facts stay in Step 3. The send button's disabled reason lists what is still needed, or says L1 goes to resus.

If the engine says L1, a level chosen earlier is set aside: L1 is never overridden at the desk.

## Size

The pop-up is a working form, so it is kept small (owner comments, 3 Dec 2026): the vitals are `VitalInput` with `compact` (one short row each, the part labels spoken only), the steps are cards, and the levels are one row of toggles.

## Blood pressure bodies and GCS

The owner asked for a select of classification bodies (3 Dec 2026). The kit page offers the engine's reference (`ADULT_BP_CLINICAL`, which sets the level) and four published tables, web-checked on 3 Dec 2026 and **draft, not CSO-signed**: ACC/AHA 2017 (normal, elevated, stage 1, stage 2), ESH 2023 with the ESC/ESH 2018 grades (optimal, normal, high-normal, grades 1 to 3), ISH 2020 (normal, high-normal, grades 1 and 2) and ESC 2024 (non-elevated, elevated, hypertension). The higher of the two numbers' classes applies. Whatever body is shown, the level always comes from the engine. Before the product carries the bodies, their tables need the CSO's sign-off and a home in `lib/triage/reference`.

Consciousness is ACVPU or GCS (`Segments`). The engine reads ACVPU only, so the page feeds it GCS 15 as Alert and under 15 as not alert (RCP NEWS2: any deviation from alert, GCS below 15, scores 3), and nothing until all three parts are in. Unresponsive is still ticked in Step 1 for the life threat. This is a stand-in until the engine takes GCS itself.

## Colour

- The five triage levels wear their own CSO-owned colours, copied unchanged from the product's acuity chips (`components/reception/desk.module.css`): L1 the critical tint, L2 orange, L3 yellow, L4 the stable tint with a green edge, L5 sky. Each has a tint, its text and an edge. They are kit-only tokens (`pw-triage-{1–5}-{tint,text,edge}`) in the prototype palette, light and dark; Tide does not carry them yet, so adopting these parts in the product needs those tokens added to Tide with the CSO's values. A level always shows its word.
- A flagged vital (borderline, abnormal, critical) is amber with the warning mark and the engine's word, and its frame fills amber (`VitalInput` `flagged`), so a flagged sign shows across the pad. Red is kept for a life threat.
- The blood pressure's class fills green with a tick when in range and amber with a mark outside it, severe included.
- Waiting, a due re-check and a desk flag are workflow: ink weight and words, never red, amber or green.

## Tests

`tests/design/tether-kit.test.ts`, "Set 9 · triage desk": the level's word and tokens, the tokens only in `triage.tsx` and present light and dark, the vital's amber and no red, the engine's words flowing through, the alarm only with a threat, two recommendations and a Popover, one pressed level with Suggested, and a line with no health colour.
