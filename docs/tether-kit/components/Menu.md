# Menu

A few actions on one thing, from a button: usually an `IconButton` named for what it acts on ("More for this visit"). Items are `{ label, icon?, onSelect?, disabled?, keys? }` or `"separator"`; shortcuts show at the desk only. A step that cannot be undone goes last, after a separator, and opens a `DangerDialog`: the menu never colours an item red. Keyboard: Enter, Space or Down opens it; arrows move; typing jumps; Escape closes and returns focus.
