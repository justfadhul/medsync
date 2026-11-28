# PhoneField

A phone number with its country code in the field. Uganda (+256) comes first; Kenya, Tanzania, Rwanda, South Sudan and DR Congo are in a menu on the code, named "Country code: Uganda, +256. Change the country". Each takes nine digits after its code, so all group as 772 123 456 while typed. A leading 0, spaces, dashes or a pasted +256 are taken off (`phoneDigits`). `onValueChange` gives the full number (+256772123456) once all nine digits are in, and null until then. The input is `type="tel"`, so phones show the dial pad and can suggest the person's own number.
