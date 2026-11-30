# Booking

The pieces the four booking flows share (the old wizard, the patient web, the phone, the desk), over the one engine in `packages/patient-core/book-days.ts` (Set 8; after the references in `docs/tether-kit/research/booking.md`). Dates, times and notes are `DayStrip`, `TimeSlots`, `Calendar` and `Note`; the confirmation is the `Ticket`. Never a promised hour or a place in the line for a clinic day (MR4). Every word comes from `content/patient/book.ts`.

- **FlowHeader:** the way back (a named link), the step in words ("Step 2 of 4") over a thin bar of the steps (decoration), the question as the title (h1) and an optional note.
- **WhoPicker:** you and your household as round chips with initials (a tick on the chosen one), a radio group with one tab stop and arrow keys, and a dashed add button to the household page. `hideLabel` keeps the label for screen readers when the flow's title already asks.
- **PathCard:** how to come: a large card to press with a tag in words ("Open now", "Next open day: Thursday"), a title and one honest line; `band` makes the main path navy. With no `href` it stays visible, is not pressable (`aria-disabled`) and `off` says why.
- **PlaceCard:** the hospital or clinic: initials in a navy square, name, address, whether it is open in a plain Tag (never green or red), the next open day, and one action ("Change", "Directions").
- **ReviewList:** one card in three parts (redesigned 30 Nov 2026 after the owner's comment, from the "Review details" and "Booking details" references): who it is for in a soft tile (initials in a navy circle, name, one line), each choice led by a small mark in a tinted square with the label small, the value large and a note, and a quiet Change pill back to its step named for its row ("Change the day"); then the money in its own soft tile with the amount large, and the small print. `hideTitle` as above.
- **ActionBar:** the one action: sticky at the bottom of a phone screen with the main action filling the row, right-aligned under the form on a wider screen.
- **BookedHeader:** a tick in a navy circle and "You're booked", the day large, the window, and what happens next; a polite status. The Ticket follows.
