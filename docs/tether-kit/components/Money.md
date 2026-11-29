# Money: Receipt, PlanCard, paying and refunds

Money is never red (MR5). Amounts arrive formatted from `packages/patient-core` (`feeText`); prices from the server's approved rows, never bundled.

**Receipt** (redesigned 29 Nov 2026 after the receipt references) is paper: a mark in a navy circle, the `title` ("Payment received") and `note`, the `amount` large, a perforation with two notches, the `facts` as label and value (the receipt number in mono, the date and time), each of the `lines`, the `total` under a dashed rule, the `method` in a panel ("Paid by MTN MoMo · 077 ••• 4821"), the `smallPrint`, and a bitten bottom edge like paper torn from a roll. It stays paper-light in both themes. A confidential clinic's line already reads "Clinic visit" from the engine (MR7). It is a section named by its title; each line reads label then amount.

**PlanCard** (redesigned after the pricing references) is one membership plan: a mark in the plan's `material` with its `icon` sitting on the card's top edge, the `name` in spaced capitals, the `price` large with its `period`, a `description` of who it is for, the `priceNote` (yearly), one full-width `action`, a rule, and the `features` with ticked circles, then the `smallPrint`. `featured` turns the card navy and lifts it (the plan most choose, or the holder's own); the `current` plan also says so in words (`currentLabel`). A Monthly or Yearly `Segments` sits above the row.

**Paying** is `RadioCards` (Mobile Money, with the network and masked number in its description, or at the hospital). The PIN is entered only in the phone's own Mobile Money prompt, never in Tether. The wait is a `Note` with `announce`, so "Approve on your phone" and then "Paid" (or "Nothing was taken", in grey) are read out politely.

**A refund on its way** is `Steps`: Booking cancelled, Refund approved, Back on your MoMo.
