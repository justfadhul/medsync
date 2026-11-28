# CodeField

The code sent by SMS, one box per digit (Base UI OTPField, a preview API in Base UI 1.5: the kit pins it and rechecks on upgrade). Typing moves on, Backspace moves back, and a pasted or autofilled code fills every box; the first box takes the phone's one-time-code suggestion and is named by its Field, the rest are "Digit 2 of 6" and on. `onComplete` runs once the last digit is in. Six digits show as two groups of three. `mask` hides digits, for a PIN. Say in the hint where the code went.
