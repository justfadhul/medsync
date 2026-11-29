# Note

A sentence of context on a soft tint, with its icon: what happens next, why we ask, where to go (Set 8, from the patient kit's `Note`, 35 importers). `plain` for most notes; `info` for something to know; `place` for directions in the hospital (a pin). `caution` is amber and only for the patient's health ("Above your target"), always with words that say why; a moved visit or a missing form is never amber. A note is not a field error (the field says its own) and not danger (that is a `DangerDialog`).

`title` is a short bold line; `children` the sentence; `action` one `Button` or `ButtonLink` under the text; `icon` replaces the tone's own. Every tone has its icon, so colour is never alone. It is read in the page's order and never interrupts. `announce` makes it a polite status, read out when it appears or changes: a payment's "Approve on your phone", then "Paid".
