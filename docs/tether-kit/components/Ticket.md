# Ticket

The visit ticket (Set 8): one design for the six tickets there were (`v2-ticket`, `visits-ticket`, the landing ticket, `SentTicket`, two on the phone), as ADR 0490 asked. A navy half with the hospital and its initials, a `kicker` line, an optional `badge` ("Paid"), the day large in ticket pink, the `dayLine`, the `window` and its `note`; a tear with two real cut-outs (a mask, so the page shows through in either theme); and a light stub with the `details` (clinic, room, patient, block), the payment as a `TicketLine`, and the `code` with its `codeHint`. The stub stays light in both themes, like paper, so the code reads at the desk.

It lies sideways when the ticket has 38rem of room and stands up below that: a container query, so it follows its column, not the screen. `compact` gives one row per visit for a list: the weekday and day in a navy block, the clinic, the window and note, the code at the right.

Build it from `ticketView()` in `packages/patient-core` (Kampala time, the grouped code, the payment line) and the screen's copy; the kit holds no words. A clinic day shows its window and "Seen in turn"; a doctor's time shows its clock and "Come 15 minutes early". Never a position, a count ahead or a wait (MR4). Payment is never red (MR5). A visit with no code shows a dash and the desk asks.

The ticket is an article named by `label`. The code is read a character at a time in its groups ("K, 7, M. 4, 2, Q"; `spokenCode`). The tear and its cut-outs are hidden from screen readers.
