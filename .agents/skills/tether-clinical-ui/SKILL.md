---
name: tether-clinical-ui
description: How to design and review Tether (MedSync) staff-facing UI so it is both well crafted and clinically safe. Use before building, restyling or reviewing any component, screen or preview in components/tether-kit, scripts/tether-kit, components/emr, components/clerking or a staff workspace, and whenever a part shows patients, readings, results, medicines, alerts, handover, beds or signatures. Distilled from public craft writing, mature design systems' measurements and clinical-safety standards (NHS CUI, NIST EHR usability, ISMP, CDS Hooks, IEC 60601-1-8, FDA human factors).
---

# Tether clinical UI

Two jobs at once: **look like a carefully made product** and **never let the screen cause a clinical error**.
This file is the working summary. The evidence, measurements and sources are in `references/`:

- `references/craft.md`: visual craft rules (H, S, B, T, C, D, F, I, L), the diagnosis of the Dec 2026 library, and
  the 20-item pre-show checklist.
- `references/systems.md`: measured values from Radix Themes, shadcn/ui, Geist, Linear, Carbon, Atlassian and Primer,
  and the 16 proposed Tether token and component changes.
- `references/clinical.md`: 25 clinical principles, requirements for 17 medical component types, eight error modes,
  and 17 open conflicts for the owner and the Clinical Safety Officer (CSO).
- `references/motion.md`: the motion catalogue the owner asked to keep using (rolling numbers, state swaps, drawn
  ticks, the error shake, toast in and out, dissolving clear): the parts in `motion.tsx`, where each goes, and what
  stays forbidden.

Read the reference that matches the job before writing code. Claims there marked "(recall, unverified)" are not
evidence; don't cite them as such.

## Precedence

1. The CSO's sign-off and the clinical-safety rules in `AGENTS.md` (no fabricated data, no suggested dose, decision
   support never autonomous, append-only records).
2. Inside `components/tether-kit` and its previews: `docs/tether-kit/RULEBOOK.md` and the kit's `tk-*` tokens
   (owner-confirmed Dec 2026). Elsewhere: `DESIGN-medsync.md`.
3. This skill and its references.
4. General craft skills (`emil-design-eng`, `animate`, `apple-design`, …) only where the above are silent.

A source that disagrees with a house rule loses; `references/craft.md` §0 lists each such case.

## How to work

1. **Start from a real screen, not a catalogue cell.** Compose the part into the screen it serves (a ward list, a
   prescribing dialog, a triage queue) with realistic sample content, then extract the part. Parts judged alone in
   bordered boxes are how the Dec 2026 library came out ugly.
2. **Pick a reference.** Name the system whose pattern you are following (`references/systems.md`) and match its
   proportions before adding our rules on top.
3. **Build, then screenshot at 1280 and 390 px, light and dark.** Look at it as a stranger would.
4. **Run the checklist** in `references/craft.md` §3 and the clinical check below. Fix, re-screenshot, then show.
5. **Write down what you learned** that is durable (a rule, a measurement) in the right reference file, with its source.

## The rules that matter most

### Craft

- **One dominant thing per region**: the value is darkest and heaviest; labels step back. One filled button per
  region.
- **Proximity before boxes.** At most two frames from page to content (page → card → sunk inset). Never a white
  bordered box inside a white bordered card; inside a card use rows with hairlines that run to the edge, or a
  `tk-sunk` tint with no border. No dashed borders at rest.
- **The page ground must differ visibly from the card**, so a card's edge doesn't rest on a hairline alone.
- **Gaps inside a group are at most half the gaps between groups**, all from 4/8/12/16/24. Spacing belongs to the
  parent's gap, not the child's margin.
- **Real hierarchy in type.** At most three heading levels (13 → 16 → 20, 28 for figures only); headings get more
  space above than below; help text ≤ 60–65 ch; tabular figures, numbers right-aligned in columns.
- **Accent is rare** (about 5 % of a screen): chosen, focused, links and the one primary button. A workflow tag must
  differ from a selected row by shape, not only tint.
- **Off controls stay readable.** Dim the chrome, never the reason; reason text ≥ 4.5:1.
- **Cards take their content's height** (`align-items: start`); no voids over 48 px.
- **Every part draws all of its states**: rest, hover, focus, pressed, off with reason, busy, loading, empty, missing,
  error. Skeletons match the final layout.
- **Proposed target sizes for the redesign** (`references/systems.md` §3; the RULEBOOK still says 28/32 until the
  owner signs them off): default control 32 px with 14 px text and 16 px icons (28 small, 36 large); card padding
  16 × 12 with 14–16 px/600 titles; table rows 40 default and 32 compact, chosen per table; three shadows (control,
  floating, modal), none on resting cards.

### Clinical

- **Identity first.** A sticky identity area at the top of every single-patient view, in the same order everywhere:
  FAMILY, Given · date of birth (age) · sex · identifier. Two identifiers on every row and every confirmation; bed or
  ward is never one.
- **Nothing clinical is ever truncated.** Drug names, doses, values and units wrap between words, never mid-attribute;
  no hover-only full text.
- **Every value has its unit and its time** (and its age when that matters). Never silently convert, round or
  reformat what a clinician typed.
- **A missing value is a stated state** ("Not recorded", "Unable to assess", "Risk status unknown"), never blank, 0,
  "?" or a dash.
- **Medicines (ISMP, NHS CUI):** generic name first and bold; fixed order (name, strength, form, dose, route,
  frequency); leading zero, no trailing zero, space before the unit, commas from 1,000; words not abbreviations
  ("units", "mcg", "daily"); Tall Man lettering for listed look-alike pairs; no default dose; no slider or stepper for
  a dose.
- **Alerts in three grades** (CDS Hooks): info in ink and inline; warning in amber with icon and word at the point of
  action; critical in red with icon and word, interruptive in a centred dialog. Each gives a one-sentence reason,
  its source and the data that fired it. Never flash, never dismiss themselves, overridable with a recorded reason.
  Most alerts must not interrupt (alarm fatigue: most alarm signals need no action).
- **Red stays scarce**: genuine emergencies only, always with icon and word. Red, amber and green never mark a
  workflow state; colour never works alone.
- **Draft vs signed, and saved vs waiting, are always visible.** Offline is neutral, cached values carry their
  last-synced time, and nothing says "saved" before the server accepted it.
- **Confirmation steps show the patient and the whole order.** Destructive and primary actions are spaced apart;
  targets ≥ 44 px on desks, ≥ 48 px on phones; no hover-only actions.
- **Dates**: one clinical format across the kit (owner to choose, see below); 24-hour time; months in letters.

### Input fields (owner decision, Dec 2026)

Supersedes the earlier 28–34px fields with 13–14px text. Full rule: `DESIGN-medsync.md` "Input fields".

- **Label always visible above the box.** A placeholder only hints at the format; an icon never replaces the label.
  Helper text says the format or why we ask, and becomes the error.
- **40px tall on desktop, 48px below `sm`.** A button sharing the row matches it with `size="field"`; leave other
  buttons alone.
- **Typed text at least 16px** (`text-title` in the kit, `text-body-l` in Chroma) so iPhone Safari never zooms.
- **Width hints at the answer**: `width="xs" | "s" | "m" | "full"` on the shared fields (PIN/age, code or number with
  unit, name or phone, free text).
- **Right keyboard**: `type`, `inputMode` (`numeric`/`decimal`/`tel`/`email`) and `autoComplete` where the kind is known.
- **Errors say how to fix it**, under the field, with an icon, keeping the typed value.
- **Six states**: default, focus (accent ring), filled, error (heavy ink edge + warning icon + words, never red),
  success (neutral check + "Looks good", never green; `Field success`), disabled (grey, reason shown; `Field
  disabledReason`).
- Inline cells in dense grids keep their compact desktop size.

### Clinical check before showing a screen

1. Could this screen be read as belonging to the wrong patient? Is identity on the action itself?
2. Is any clinical text cut, abbreviated or shown without its unit or time?
3. Is a missing value shown as a word?
4. Does any red, amber or green mark something other than the patient's state? Is any colour alone?
5. Could a dose be defaulted, rounded, reformatted or set by a slider?
6. Does an alert say why, from where, and can it be overridden with a reason without dismissing itself?
7. Is draft/signed and saved/offline visible?
8. Is all sample content labelled once as sample, and is none of it invented clinical data presented as real?

## Open decisions (do not settle these yourself)

From `references/clinical.md` §4; raise them, don't pick:

- **Amber for workflow.** `DESIGN-medsync.md` uses amber for late, overdue, held and awaiting co-sign, but the RULEBOOK
  and `AGENTS.md` forbid it. Which one governs?
- **Signed dose ranges.** NIST recommends showing the usual dose range; we never suggest a dose.
- **Hard stops and override reasons.** Is "Answer … to continue" a hard stop? We also need a part that records
  override reasons.
- **Allergy tone and severity display.**
- **Local look-alike drug list.** There is no Ugandan Tall Man list.
- **Trailing zeros.** Doses drop them; should lab results keep their reported precision?
- **One date format.** The band mixes "08-Jan-1992" and "2 Dec 2026".
- **Gaps and staleness.** The maximum gap before a chart line breaks, and staleness limits per measure.
- **The reserved identity area.** Encounter numbers in it, and how it behaves on shared devices.
- **Field conditions.** Target size for gloved use, contrast for glare.
- **Regulatory status.** Whether any alert counts as an alarm (IEC 60601-1-8), and the software's classification.
