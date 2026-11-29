# IdCard

The card in the wallet (Set 8): one part for the health card (`me-health-card.tsx`) and the membership card (`v2-membership.tsx`). Bank-card sized (1.586:1). The front carries the `brand`, a `badge` (the tier, or "Health card"), a drawn chip, the `number` large in mono (or words when there is none yet: "Given at your first visit"), the `holder` and one `aside` fact (age). `material` is navy (`band`) for the health card or a membership tier's own (`basic`, `plus-family`, `plus-care`, `family-care`): decoration, never a clinical state.

The back is for whoever finds the card or treats the holder: `back.title`, the medical ID as label and value `rows`, `ifFound`, and a slot for a QR of a short-lived token (`qr`, drawn by the caller; never PHI and never a picture of one). Rows marked `hidden` (conditions, by default) stay off until the holder presses `revealLabel`; rows the holder keeps off the card are not passed at all. No blood group unless the record holds it truthfully.

"Turn over" is a real button under the card (`turnLabels`), with `aria-pressed`. The turn is 400ms on the system's ease; under reduced motion the faces swap. The face turned away is hidden from screen readers and the keyboard (it becomes invisible at the turn's midpoint).
