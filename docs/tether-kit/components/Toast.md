# Toast

News that needs nothing back ("Visit booked"), or a step that can be taken back ("Visit cancelled · Undo"), on Base UI Toast (D-TK-06, signed 28 Nov 2026). Wrap the app once in `ToastProvider`, then call `useToast().show({ title, description?, undo? })`.

Grey only: a navy band with white words in both themes, never a status colour. A problem the person must act on is never a toast. Toasts stack at the foot of the screen (centred on a phone, at the right on a wide screen), at most three, for four seconds, or six with an Undo. A pointer or focus on the stack holds and spreads them; swipe one down or right to dismiss it. Each is announced politely; the close button is named "Dismiss".
