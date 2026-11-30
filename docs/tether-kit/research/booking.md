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
