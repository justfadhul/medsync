# DangerDialog

Before a step that cannot be undone (Base UI AlertDialog). The title is a question naming the step ("Cancel this visit?"); the description says what happens next; the danger button names the action ("Cancel visit"), never "OK" or "Yes"; the safe button says what stays ("Keep visit") and takes focus first, so Enter never takes the step by accident. A click on the scrim does nothing.

If `onConfirm` returns a promise, the button is busy until it settles. A failure keeps the dialog open with an alert that nothing was changed (`failure`). The red warning mark is one of the few places red appears in the kit, always with words.
