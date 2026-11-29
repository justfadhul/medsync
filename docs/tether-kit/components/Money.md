# Money: Receipt, PlanCard, paying and refunds

Money is never red (MR5). Amounts arrive formatted from `packages/patient-core` (`feeText`); prices from the server's approved rows, never bundled.

**Receipt** is paper with a torn bottom edge (a zigzag cut with a mask; the shadow follows it). The `title` and receipt `number` in mono, `where` (hospital and time), each of the `lines` with a dotted leader to its amount, the `total` under a double rule, an optional `stamp` ("Paid") and the `smallPrint` (how it was paid, the reference, who paid for whom). A confidential clinic's line already reads "Clinic visit" from the engine (MR7). It is a section named by its title and number; each line reads label then amount.

**PlanCard** is one membership plan to choose: a small swatch in the plan's `material`, its `name`, the `price` large with its `period`, a `priceNote` (yearly), `features` with ticks, `smallPrint` ("Plus never moves you ahead in line") and one `action`. The `current` plan is edged in the accent and says so in words (`currentLabel`); it needs no action.

**Paying** is `RadioCards` (Mobile Money, with the network and masked number in its description, or at the hospital). The PIN is entered only in the phone's own Mobile Money prompt, never in Tether. The wait is a `Note` with `announce`, so "Approve on your phone" and then "Paid" (or "Nothing was taken", in grey) are read out politely.

**A refund on its way** is `Steps`: Booking cancelled, Refund approved, Back on your MoMo.
