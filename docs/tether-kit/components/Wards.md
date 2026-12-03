# Ward plan and bed board

The pieces the hospital admin's bed board (`app/hospital-admin`, `components/wards/board`) and a nurse's phone can share over the ward engine (`supabase/functions/_shared/ward-layout.ts`, ADRs 0191 to 0196). Set 9, the first Tier 4 part; after the references in `docs/tether-kit/research/wards.md`. The engine gives the layout, its geometry, each bed's state (`bedState`), the counts (`stateCounts`) and the free beds by need (`freeByNeed`); the kit draws them and judges nothing. Every word comes from the engine (`BED_STATES`, `NEEDS`, `SERVICES`) or the screen.

- **WardPlan:** the published layout to scale. The floor, rooms named in place (a bay curtained with a dashed edge, a single room walled with a door gap), walls, curtains, glass and windows, doors with their swing, fixtures named where they fit, and every bed as a rounded box with its head bar, its label and its state's short word. The beds are one tab stop: the arrow keys move to the nearest bed that way, Home and End to the first and last, Enter or Space chooses. Each is read as "B4, Out of service". `dim` fades the beds a filter leaves out. With no `onSelect` it is a picture.
- **BedGrid:** the same beds as large tiles, grouped (by bay, then the single rooms together): the label large, the state's word, a since line. On a phone, where the plan is too small to tap, the list comes first.
- **BedLegend:** each state with its small bed, its word and its count; with `onValueChange` each is a toggle that filters the plan and the grid.
- **OccupancyBar:** the figure large ("5 of 11", from the beds in service), its words, one bar split by state (decoration) and the counts in words.
- **NeedFinder:** "Free beds, by what the patient needs": a row per need with its count and the free beds as chips that choose the bed; a need with none says "None free".
- **BedPanel:** one bed: its small bed with the label, the state's word in its look, the room and since when, the services at the bed (or "None recorded"), then what staff can do as children: the settable states (Free, Cleaning, Reserved) as Segments, "Put a patient in this bed". Beside the plan on a wide board; in a centred dialog on a phone (`hideLabel`, since the dialog's title names the bed).
- **BedSwatch:** a small bed in a state's look, for keys.

## The states

A bed's state is a workflow state, never the patient's health: no red, amber or green. Each state has a fill, an edge and its word, so it never rests on colour.

| State          | Look                                 |
| -------------- | ------------------------------------ |
| Occupied       | the solid navy (the action colour)   |
| Arriving       | white with a navy dashed edge        |
| Free           | the accent tint with the accent edge |
| Cleaning       | the info tint, striped               |
| Reserved       | grey with a grey dashed edge         |
| Out of service | the deepest grey, hatched            |

## Not yet

- The editor (`components/wards/editor`) stays the product's: it is a tool for one admin, not a shared part.
- The service glyphs the product's plan draws on a bed (O₂, S, M) are not drawn on the kit plan yet; the services show in the panel.
- The waiting list and the move flow (ADR 0199) compose these parts with the kit's Dialog and Table; they are not parts of their own.
