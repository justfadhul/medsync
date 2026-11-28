# Sheet

A short task on a phone (Base UI Drawer): it rises from the bottom within thumb reach, keeps its actions above the home bar, and closes by dragging its top down, by the close button or by Escape. At any screen 640 px or wider it is a centred `Dialog`, so desks never get a sliding panel (plan ruling 1; ADR 0161). Only the body is the drawer's content, so a drag on the header closes it while the body still scrolls. Same props as Dialog.
