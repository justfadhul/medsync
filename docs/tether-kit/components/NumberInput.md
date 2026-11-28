# NumberInput

A number with its unit beside it and − and + steppers (48 px wide for patients), inside a `Field`. Behaviour from Base UI NumberField: arrow keys step, Shift steps by ten, digits stay tabular.

Give the range in the Field's hint ("Between 2 and 250 kg"). Use it for amounts a person might nudge; codes and phone numbers are `Input`. Name the steppers when "Less" and "More" are unclear (`lessLabel="Fewer people"`).

## Switching the unit

Where people use more than one unit, pass `units` instead of `unit` and the unit becomes a switch: `UNITS.weight` (kg, g, lb), `UNITS.temperature` (°C, °F), `UNITS.length` (cm, m), `UNITS.age` (years, months, weeks, days), `UNITS.glucose` (mmol/L, mg/dL), `UNITS.haemoglobin` (g/dL, g/L), `UNITS.creatinine` (µmol/L, mg/dL), or your own `UnitOption[]`. `min` and `max` are given in the first unit and shown in whichever unit is chosen. `onUnitChange(unitId, value)` reports the switch.

Switching never changes what the number means. The number converts to the new unit's precision (64 kg is 64,000 g; 37 °C is 98.6 °F; 5.5 mmol/L is 99 mg/dL) and a polite announcement says so ("Unit: grams. 64,000 grams."). Each switch converts from what the person typed, so switching away and back returns their number exactly.

Ages count completed units, as ages are counted: 11 months is 0 years. Years and months convert exactly, as do weeks and days; between the two families the average month (30.4375 days) is used, and the announcement says "about". Enter a newborn's age in days rather than converting it. A custom unit with no conversion clears the number and asks for it again.

Lab factors: glucose 18.016 mg/dL per mmol/L (molar mass 180.16 g/mol); creatinine 88.4 µmol/L per mg/dL (113.12 g/mol); haemoglobin 10 g/L per g/dL.

The switch button is named by its unit ("Unit: kilograms. Change the unit"). Read-only and disabled fields show the unit as plain text.
