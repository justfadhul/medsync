# EmptyState, Loading and Skeleton

**EmptyState** stands where a list or panel would be and says which of the four honest empties it is (DESIGN-medsync rule 3), each with its own mark: `nothing-yet` (no visits booked: give the action that starts it), `no-data` (no readings this week), `not-set` (no emergency contact: give the action that adds it), and `failed` (could not load: say so and offer Try again; never show it as empty). `failed` is a polite status, because it replaces what the person was waiting for. `title`, `body`, one `action`; `align="center"` inside a table or a wide panel, start-aligned on patient screens.

**Loading** wraps skeletons while content is on its way. It is a status region that says its `label` once ("Loading your visits"), and shows its children only after 400ms, so a quick load never flashes grey shapes. Render the content in its place when it arrives.

**Skeleton** is the shape of what is coming: `line`, `title`, `block` (a card, a chart) or `circle` (an avatar, an IconMark). Size it like what it stands for, so nothing jumps. It pulses gently and keeps still under reduced motion. It is hidden from screen readers; `Loading` speaks for it.
