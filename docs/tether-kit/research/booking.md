# Booking: research

Owner request (30 Nov 2026): "go ahead with booking flows". References from Pinterest's public "ideas" pages: doctor booking app design, doctor booking app interface design, appointment app design (about 530 pins; 72 looked at on sheets; 6 at full size, [01-booking-references.jpg](booking/01-booking-references.jpg)). Third-party designs, for study only.

| Pattern in the references                                         | Kit part                                                                  |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------- |
| The place at the top as a card, with its address                  | `PlaceCard`                                                               |
| A note that is honest about the day ("Prioritise morning times")  | `Note` (ours: "We save your place in line. We cannot tell you the hour.") |
| A row of date pills, then times grouped by part of the day        | `DayStrip`, `TimeSlots`                                                   |
| In person or video as a two-way switch                            | `Segments`                                                                |
| "Review details" with each choice and the total before confirming | `ReviewList`, with a Change link per row                                  |
| One primary button at the bottom                                  | `ActionBar`                                                               |
| Confirmation with the day large as the title and a card under it  | `BookedHeader`, then the `Ticket`                                         |

Not for us: a promised hour or a queue number for a clinic day (MR4: seen in turn), star ratings and photos of doctors (no reviews in Tether), orange call-to-action buttons and gradients, "discount" banners.

## The check card (30 Nov 2026)

Owner comment on "Check the booking": "this needs better UI". More references from the ideas pages booking details UI design, appointment booking UI design and booking app UI (520 pins; 6 at full size, [02-review-references.jpg](booking/02-review-references.jpg)). What they share: who or what is booked at the top in its own tile, each detail led by a small icon with the label above the value, an edit action per section, and the total in a separate block with the amount the largest number on the card. The ReviewList now follows that; we keep the plain-word Change on every row (not one "Edit" per section) so each link can be named for what it changes.
