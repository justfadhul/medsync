# Tooltip

The name of an icon-only button, on hover and keyboard focus (Base UI Tooltip). Every `IconButton` has one built in, showing its label, or its label and the reason when disabled; `Tooltip` wraps any other trigger. A tooltip repeats what the control already says, for sighted pointer users: touch shows nothing, so it never holds the only copy of a fact. Wrap a surface once in `TooltipProvider`: the first tooltip waits 400 ms and the next opens at once.
