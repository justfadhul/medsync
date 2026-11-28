/**
 * Units a number field can switch between (Set 2, owner comments 28 Nov 2026). Switching a unit must never change
 * what a number means. Within a family the conversion is exact (64 kg is 64,000 g; 3 years is 36 months; 2 weeks is
 * 14 days) and the number converts. Across age families (months to weeks) it rests on the average month, 30.4375
 * days, so the number converts to completed units and is spoken as "about". A set's first unit is the one `min`
 * and `max` are given in. Lab factors: glucose 18.016 mg/dL per mmol/L (molar mass 180.16 g/mol), creatinine 88.4
 * µmol/L per mg/dL (molar mass 113.12 g/mol), haemoglobin 10 g/L per g/dL.
 */
export interface UnitOption {
  id: string;
  /** Shown beside the number: "kg", "°C". */
  label: string;
  /** Read aloud: "kilograms". */
  spoken: string;
  /** Each stepper press, in this unit. Its decimals are the precision a converted number keeps. */
  step: number;
  /** To the set's common measure (kilograms, days); absent when the unit cannot be converted. */
  toBase?: (n: number) => number;
  /** From the common measure to this unit. */
  fromBase?: (n: number) => number;
  /** Units in the same family convert exactly; across families the conversion is an estimate. */
  family?: string;
  /** "down" counts completed units, as ages are counted: 11 months is 0 years. Default: nearest. */
  round?: "nearest" | "down";
}

const same = { toBase: (n: number) => n, fromBase: (n: number) => n };
/** `factor` of this unit make one of the common measure. */
const per = (factor: number) => ({
  toBase: (n: number) => n / factor,
  fromBase: (n: number) => n * factor,
});
/** One of this unit is `size` of the common measure. */
const of = (size: number) => ({
  toBase: (n: number) => n * size,
  fromBase: (n: number) => n / size,
});

const DAYS_PER_YEAR = 365.25;
const AGE = { round: "down", step: 1 } as const;

export const UNITS = {
  weight: [
    { id: "kg", label: "kg", spoken: "kilograms", step: 0.1, ...same },
    { id: "g", label: "g", spoken: "grams", step: 1, ...per(1000) },
    { id: "lb", label: "lb", spoken: "pounds", step: 0.1, ...of(0.45359237) },
  ],
  temperature: [
    { id: "c", label: "°C", spoken: "degrees Celsius", step: 0.1, ...same },
    {
      id: "f",
      label: "°F",
      spoken: "degrees Fahrenheit",
      step: 0.1,
      toBase: (n: number) => ((n - 32) * 5) / 9,
      fromBase: (n: number) => (n * 9) / 5 + 32,
    },
  ],
  length: [
    { id: "cm", label: "cm", spoken: "centimetres", step: 0.5, ...same },
    { id: "m", label: "m", spoken: "metres", step: 0.01, ...per(0.01) },
  ],
  /** Counted in completed units. Years and months are one family, weeks and days another. */
  age: [
    {
      id: "years",
      label: "years",
      spoken: "years",
      family: "calendar",
      ...AGE,
      ...of(DAYS_PER_YEAR),
    },
    {
      id: "months",
      label: "months",
      spoken: "months",
      family: "calendar",
      ...AGE,
      ...of(DAYS_PER_YEAR / 12),
    },
    { id: "weeks", label: "weeks", spoken: "weeks", family: "days", ...AGE, ...of(7) },
    { id: "days", label: "days", spoken: "days", family: "days", ...AGE, ...same },
  ],
  glucose: [
    { id: "mmol", label: "mmol/L", spoken: "millimoles per litre", step: 0.1, ...same },
    { id: "mgdl", label: "mg/dL", spoken: "milligrams per decilitre", step: 1, ...per(18.016) },
  ],
  haemoglobin: [
    { id: "gdl", label: "g/dL", spoken: "grams per decilitre", step: 0.1, ...same },
    { id: "gl", label: "g/L", spoken: "grams per litre", step: 1, ...per(10) },
  ],
  creatinine: [
    { id: "umol", label: "µmol/L", spoken: "micromoles per litre", step: 1, ...same },
    { id: "mgdl", label: "mg/dL", spoken: "milligrams per decilitre", step: 0.01, ...of(88.4) },
  ],
} as const satisfies Record<string, readonly UnitOption[]>;

const decimals = (step: number) => (String(step).split(".")[1] ?? "").length;

/** Whether a switch between two units keeps the number exact (same family), or estimates it. */
export function isExactConversion(from: UnitOption, to: UnitOption): boolean {
  return from.family === to.family;
}

/** The same quantity in another unit, rounded to that unit's precision; null when it cannot be converted. */
export function convertUnit(value: number, from: UnitOption, to: UnitOption): number | null {
  if (from.id === to.id) return value;
  if (!from.toBase || !to.fromBase) return null;
  const d = decimals(to.step);
  const raw = Number(`${to.fromBase(from.toBase(value))}e${d}`);
  // Round on the decimal digits, not the binary float (64.35 must become 64.4, not 64.3). Counting down allows a
  // hair of float error, so 36 months is 3 years and not 2.
  const n = to.round === "down" ? Math.floor(raw + 1e-9) : Math.round(raw);
  return Number(`${n}e-${d}`);
}
