# IconMark

An icon on a tint: `round` beside a figure or a person, `square` beside a thing or a panel's title. `soft` by default, `accent` where it leads the eye to the main thing on the screen, `band` on a navy band. Sizes `s`, `m`, `l`. Pass a Lucide icon element at the kit's stroke (`<CalendarIcon {...ICON} />`).

It is decorative and hidden from screen readers: the words beside it carry the meaning, so it never carries a state and never a health colour (that is a `StatusTag`). It is the one icon tint in the kit: `StatCard` and `TileGrid` draw their icons with it, and it replaces the patient kit's `IconDisc`.
