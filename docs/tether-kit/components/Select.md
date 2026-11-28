# Select

One of five or more, in a list that opens from a field (Base UI Select). Four or fewer belong on the screen as `Segments` or `RadioCards`. Put it in a `Field` for its label, hint and error; it is a combobox named by that label.

Options are `{ value, label, description?, disabled? }`; a description is a short second line. The chosen row shows a tick. `width` (`full`, `m`, `s`) caps the box at 40rem, 22rem or 12rem: the box is one grid track of `minmax(0, cap)`, so it fills its column up to the cap and never takes its width from the chosen words. The list is at least as wide as the box and scrolls past about twelve rows.
