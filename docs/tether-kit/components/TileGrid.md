# TileGrid

Many like things at a glance, one small card each (after the owner's reference, 29 Nov 2026): beds on a ward, rooms in a clinic, patients on watch, machines in the lab. A card holds a heading (an icon in a tinted square, a title, a line of description and, at the right, what needs a look now as a `Tag` or `StatusTag`), a grid of tiles, and a row of figures under them. The grid fits as many tiles across as there is room for at 9.5rem each (8.5rem at the desk), so it is four to six across on a desk and two on a phone.

Each tile is its own card: a code in mono ("Bed 03"), a state as a dot and a word, the reading that matters with a smaller detail ("Day 3 of stay", "7 NEWS2"), a label, and a meter when the reading is part of a whole ("14 of 20 seen").

**When to use.** Many of the same thing, each with one reading. When people need to sort, select or compare columns, use a `Table`.

**Colour.** A tile's tone is a `StatusTag` tone. Green, amber and red (`stable`, `caution`, `critical`) are for a patient's clinical state only, and that state comes from the engine (NEWS2 from `lib/triage`), never set by hand. A bed, a room or a machine stays `pending` (grey) or `info`, and its word says the rest. A critical tile also has a red edge; its value and meter take the tone. Every dot has its word beside it.

**Figures.** `summary` sums the tiles up; say what of (`of: "of 12"`). A figure may take `caution` or `critical` only when it is a patient's clinical state.

**Accessibility.** The grid is a list named by its title; each tile reads code, state word, value, detail and label. A meter is a `role="meter"` with its value, maximum and a spoken label.
