# Tickets, cards and money: Pinterest research

Owner comments (29 Nov 2026): "redesign the tickets to look like real tickets", then "your cards designs are poorly executed, please pick reference from pinterest, same goes to the money segment". Third-party designs, kept for study only; nothing is copied.

## Sources

Pinterest's public "ideas" pages (no sign-in), reached by plain requests. Tickets: 16 topics (ticket UI, digital, event, creative, boarding pass, flight UI, mobile ticketing, ticket app, booking, retro train, vintage printable, paper stubs, Japanese train, ticket graphic, concert booking, bus app), about 2,500 pins, 96 looked at on sheets. Cards and money: 12 topics (membership card UI, credit card UI, mobile wallet, wallet app, premium loyalty card, digital ID card, receipt UI, payment page, card checkout, pricing table, mobile pricing, app pricing pages), about 1,900 pins, 120 looked at on sheets and 12 at full size.

| Sheet                                                    | What it shows                                    |
| -------------------------------------------------------- | ------------------------------------------------ |
| [01-best-references.jpg](cards/01-best-references.jpg)   | Cards, wallets, receipts and pricing, full size  |
| [02-tickets-event.jpg](cards/02-tickets-event.jpg)       | Event tickets: notches, stubs, boxed fields      |
| [03-tickets-boarding.jpg](cards/03-tickets-boarding.jpg) | Boarding passes: big times, fields, perforations |

## What makes them read as real

- **Tickets:** rounded-in corners; a perforation of punched holes between two half-circle notches; boxed fields with tiny labels (gate, seat: our clinic, room, block); a big date and a time with an arrow; the number in bold mono; the stub's word up its edge ("Admit one"). Built in `Ticket`.
- **Cards:** true 1.586:1 proportions and corners; a contact chip with its lines; fine security lines in the card's own ink; the number grouped in mono; the holder in spaced capitals along the bottom; the back as a card back: a dark stripe and a signature strip. Built in `IdCard`.
- **Receipts:** a success mark, the title and the amount large at the top; a perforation; facts as label and value; the method in a soft panel; a bitten or zigzag bottom edge. Built in `Receipt`.
- **Pricing:** an icon sitting on each card's top edge; the plan's name in spaced capitals; the price large with a small period; one full-width button under the price; features with ticked circles below a rule; the featured plan inverted and lifted; a Monthly and Yearly switch above. Built in `PlanCard`.

## Not for us

Brand logos and card networks (Visa, Mastercard), contactless marks (our cards cannot be tapped), barcodes and QR codes that nothing scans (a QR only as a real short-lived token), gradients between hues and glows, red or green for payment states (MR5), metallic textures.
