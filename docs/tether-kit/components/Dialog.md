# Dialog

A short task that needs the whole screen's attention, centred over a scrim (Base UI Dialog): a title, an optional description, a body that scrolls, and the actions at the foot. 34rem wide for a short form; `wide` (56rem) for sections side by side. Pop-ups are centred and never slide in from a side; on a phone use a `Sheet`.

Focus starts in the first field of the body (so a form is ready to type into), stays inside while open, and returns to what opened it. Escape, the close button and a click on the scrim close it; `dismissible={false}` leaves only the actions, for a form whose answers would be lost. Actions sit side by side on a wide screen with the main one last, and stack full width on a phone with the main one first. `CloseButton` closes whichever pop-up it sits in.
