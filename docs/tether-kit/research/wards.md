# Ward plan and bed board: research

Owner request (3 Dec 2026): "lets start on tier 4 components". The ward plan and bed board came first: it is the only Tier 4 system with no clinical sign-off gate, and its engine (`supabase/functions/_shared/ward-layout.ts`, ADRs 0191 to 0196) is already pure and shared. Pinterest's search pages need a browser, so the references came through web search and the public pages it found: the ideas pages seat selection UI, smart home automation floor plan, hospital dashboard examples and table booking app, and the board "Flight seat UI" (cindygugu). 120 pins on five sheets; 6 at full size ([01-board-references.jpg](wards/01-board-references.jpg)). Third-party designs, for study only.

The product's own board (`components/wards/board/bed-board.tsx`, screenshots in `docs/wards/ward-builder/screenshots`) was the starting point: three columns, a legend with counts, the plan, and "Free beds, by what the patient needs". Its beds are small, and their states are short words in small type.

| Pattern in the references                                                       | Kit part                                                |
| ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Seat maps: large rounded squares with the number inside, the state by its fill  | `WardPlan` beds, `BedGrid` tiles                        |
| A key row: a small seat, its word ("Booked", "Selected", "Empty")               | `BedLegend` (also the filter)                           |
| Table booking: zones as tabs ("Main room", "Open space"), tables drawn to scale | the layout switch in the demo; `BedGrid` groups by room |
| Floor plans: rooms named in place, walls heavy, doors with their swing          | `WardPlan` rooms, walls and doors                       |
| A summary bar ("No of tickets 02 · Total") above one action                     | `OccupancyBar`                                          |
| The chosen seat in the strongest fill, a ring around it                         | the selection ring on a bed                             |

Not for us:

- **State by fill alone.** A seat map's booked and empty differ only by colour. Each bed state here has its own edge as well (solid, dashed, striped, hatched) and always its word.
- **Red, amber and green.** Dashboards in the references mark beds red for occupied and green for free. A bed's state is a workflow state, not the patient's health, so the board uses none of them.
- **Dark 3D floor plans.** They look good but hide the walls and the words; the plan is flat and drawn in lines.
- **Swipe between zones.** A ward's rooms are listed in order on a phone, each with its name, and the plan is a second view.
