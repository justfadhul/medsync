# ADR 0551: Dark mode is designed, not inverted

**Status:** Accepted, 21 Dec 2026. The owner (also the CSO) asked for five dark-mode rules to be applied to Tether's
dark mode. Builds on ADR 0340 (Tide Navy, the dark palette) and screen rules in `DESIGN-medsync.md` (Dark).

## Context

Every dark palette must pass five checks (`DESIGN-medsync.md`, Dark): no pure black ground; elevation by lighter
surfaces, not shadows; softened text; desaturated hues; contrast at least 4.5:1 for body text and 3:1 for large text
and controls. Measured on Tide Navy, the ground (#0B1120), the surface steps and the text passed. Three things did not:

- The action teal (#5EEAD4) sat at 77 % saturation, so it vibrated on navy.
- Tertiary text (#8F99B3) reached only 3.78:1 on the raised surface (#2F3D5F) used by dialogs, menus and sheets.
- Cards still carried a shadow at night, and the patient app's accent button glowed with a teal shadow.

## Decision

Dark values only; light mode is unchanged. Applied in `docs/design/tide/tokens.json`, the phone's
`mobile/src/theme/tide.ts` (`tideDark`), and the dark blocks of `app/globals.css` (Tide desks, the lab's dark, and the
patient web block, regenerated from `tide.ts`).

| Token | Was | Now | Why |
| --- | --- | --- | --- |
| Action teal: accent text, focus, primary, ring, on-band accent | #5EEAD4 | #7FD2C5 | Saturation 77 % to 48 % (check 4) |
| Accent fill (phone and patient web) | #2DD4BF | #59C0B4 | Same; label on it 6.95:1 |
| Accent tint | rgba(45, 212, 191, .16) | rgba(127, 210, 197, .16) | Follows the accent |
| Primary hover and pressed (desks) | #99F6E4, #CCFBF1 | #9DDDD3, #CAECE7 | Follow the accent |
| Raised surface | #2F3D5F | #283552 | Still a step lighter than the card (1.38:1); lets tertiary text pass (check 5) |
| Tertiary text (ink-3) | #8F99B3 | #98A1B9 | 4.73:1 on raised, 6.51:1 on surface |
| Desk card shadow at night | black drop shadow | a 1 px hairline | Elevation by surface, not shadow (check 2) |
| Phone and patient-web accent shadow at night | teal glow | none | No glowing shadows (check 2) |

Left unchanged, for a separate CSO decision: the clinical state colours (red, amber, green and their text), which are
already readable at night but stay highly saturated; the emergency button's red glow; the mood scale colours; line
and border colours; and the older general `.dark` block (ground #0F1012) used by surfaces not yet on Tide.

## Consequences

The teal reads calmer at night and every text tier passes 4.5:1 on every Tide surface. The phone's contrast test pairs
all still pass (checked by computation; the phone's test runner was not installed where this was made). The patient web
token block is regenerated from `tide.ts`, so the guard test that compares the two passes.

## Alternatives considered

Lightening tertiary text alone to pass on the raised surface: rejected, because it became almost the same grey as
secondary text and the third tier disappeared. Darkening the ground further: not needed, the ground already passes.
