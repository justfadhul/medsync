# IconButton

A round button with only a glyph, for the few glyphs everyone reads: close, more, and the − and + steppers. Everything else is a `Button` with a word, because in Tide every icon carries its word.

**What you provide**

- `label` (required): what it does, read out and shown on hover ("Close", "More").
- `icon`: one Lucide outline icon with `{...ICON}`.
- `tone`: `soft` (default), `outline` or `quiet`. Never accent or danger.

**Size.** 48 px for patients, 36 px at the desk, from the surface's density.

**Disabled and busy (Set 1.1).** `disabledReason` disables it; the reason is read with it and shown on hover. `busy` blocks a press and, after 400 ms, swaps the glyph for a spinner; screen readers hear `busyLabel`.

Its name shows in the kit's `Tooltip` on hover and keyboard focus (Set 5), with the reason added when it is disabled, in place of the browser's own `title`. It forwards its ref, so a `Menu`, `Popover` or `Dialog` can anchor to it and return focus to it.
