/**
 * The pure model every digitised medical card shares: a card is a list of sections and fields copied from a read
 * source, each field saying which source it came from, whether that source requires it, when the source shows it,
 * and whether it shows or implies a sensitive result. A visit is one saved entry of values. Validation here checks
 * only what the source requires and what keeps the record whole (dates, whole numbers, "other, specify"); it never
 * judges a clinical value. No React here: the views import this, never the other way round.
 */

/** One answer the source offers, in the source's words (casing normalised to sentence case). */
export interface Opt {
  value: string;
  label: string;
}

export type FieldKind = "choice" | "multi" | "text" | "long" | "number" | "date";

/** The values of one entry. A multi field holds a list; every other field a string ("" for not answered). */
export type Values = Record<string, string | readonly string[] | undefined>;

export interface FieldDef {
  key: string;
  label: string;
  section: string;
  /** The id of the source the field and its wording were copied from. */
  src: string;
  kind: FieldKind;
  options?: readonly Opt[];
  /** Needed to save: "source" when the source marks it required, "record" when Tether needs it to keep the record. */
  required?: "source" | "record";
  /** When the source shows the field; left out, always. */
  show?: (v: Values) => boolean;
  /** The show rule in words, for the paper card and the library ("If No above"). */
  showWords?: string;
  /** It shows or implies the HIV result (or another sensitive result): hidden on screen until revealed. */
  sensitive?: boolean;
  /** One line under the label. */
  hint?: string;
  /** A unit after a number. */
  unit?: string;
  /** It names the "Other, specify" answer of another field: needed whenever it is shown. */
  specifies?: boolean;
  /** A number that may carry a decimal point (a weight); left out, a number is whole. */
  decimal?: boolean;
  /** A date the source lets fall after today (the next appointment); left out, no date may. */
  future?: boolean;
}

export interface SectionDef {
  id: string;
  title: string;
  src: string;
  /** One line under the section's title. */
  note?: string;
  /** On a card kept over many visits, the form the section belongs to (see `FormDef`). */
  form?: string;
}

/**
 * One of the forms a longitudinal card is filled on (the summary page once, a visit each time, a regimen change
 * when it happens). A card filled on one form, like the HTS card, needs none.
 */
export interface FormDef {
  id: string;
  title: string;
  /** What the form records and how often it is filled, in one line. */
  note: string;
  src: string;
}

export interface Source {
  id: string;
  title: string;
  url: string;
  /** "read": opened and its fields copied; "named": cited by name, not opened (or could not be). */
  status: "read" | "named";
  /** What was taken from it, or why it was not read. */
  note: string;
}

/** One saved visit on a card. Saved entries are never changed (records are append-only). */
export interface Entry {
  id: string;
  /** Clock time the entry was saved, in the demo's day. */
  savedAt: string;
  savedBy: string;
  values: Values;
  /** On a card with several forms, which one this entry was saved on. */
  form?: string;
}

/** A problem with one field, as a sentence that says what to do (rule A2), and whose rule raised it. */
export interface Problem {
  key: string;
  text: string;
  by: "source" | "record";
}

export const str = (v: Values, k: string): string => {
  const x = v[k];
  return typeof x === "string" ? x : "";
};
export const list = (v: Values, k: string): readonly string[] => {
  const x = v[k];
  return Array.isArray(x) ? x : [];
};
export const answered = (v: Values, f: FieldDef) =>
  f.kind === "multi" ? list(v, f.key).length > 0 : str(v, f.key).trim() !== "";

export const shown = (v: Values, f: FieldDef) => (f.show ? f.show(v) : true);

/** The label of the chosen option, or the typed text. */
export function word(f: FieldDef, v: Values): string {
  if (f.kind === "multi")
    return list(v, f.key)
      .map((x) => f.options?.find((o) => o.value === x)?.label ?? x)
      .join(", ");
  const x = str(v, f.key);
  if (f.kind === "choice") return f.options?.find((o) => o.value === x)?.label ?? x;
  return x;
}

/** "2026-12-14" → "14 Dec 2026". Months in letters; a value that is not a date is returned as typed. */
export function fmtDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  return `${Number(m[3])} ${months[Number(m[2]) - 1] ?? "?"} ${m[1]}`;
}

const isDate = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Removes the answers to fields the source no longer shows, so a hidden answer is never saved. */
export function clean(fields: readonly FieldDef[], v: Values): Values {
  const out: Values = { ...v };
  for (const f of fields) if (!shown(out, f)) delete out[f.key];
  return out;
}

/**
 * The problems that stop an entry being saved. `today` is the demo's date (YYYY-MM-DD): no date may be after it.
 * `extra` adds a card's own record checks (for example, no result without consent).
 */
export function validate(
  fields: readonly FieldDef[],
  v: Values,
  today: string,
  extra?: (v: Values) => Problem[],
): Problem[] {
  const out: Problem[] = [];
  for (const f of fields) {
    if (!shown(v, f)) continue;
    const x = str(v, f.key).trim();
    if (f.required && !answered(v, f)) {
      out.push({
        key: f.key,
        text:
          f.kind === "choice" || f.kind === "multi"
            ? `Answer “${f.label}”.`
            : `Enter ${lower(f.label)}.`,
        by: f.required,
      });
      continue;
    }
    if (!x) continue;
    if (f.kind === "date") {
      if (!isDate(x)) out.push({ key: f.key, text: "Enter a whole date.", by: "record" });
      else if (x > today && !f.future)
        out.push({ key: f.key, text: "Enter a date on or before today.", by: "record" });
    }
    if (f.kind === "number" && !f.decimal && !/^\d+$/.test(x))
      out.push({ key: f.key, text: "Enter a whole number, 0 or more.", by: "record" });
    if (f.kind === "number" && f.decimal && !/^\d+(\.\d+)?$/.test(x))
      out.push({
        key: f.key,
        text: "Enter a number, 0 or more, with a point for parts.",
        by: "record",
      });
  }
  /* "Other, specify": when the source offers it and it is chosen, the specify field must say what. */
  for (const f of fields)
    if (f.specifies && shown(v, f) && !str(v, f.key).trim())
      out.push({ key: f.key, text: "Say what “other” is.", by: "record" });
  return [...out, ...(extra ? extra(v) : [])];
}

/** Lower-cases the first letter, unless the word is an acronym ("WHO", "DSDM"). */
const lower = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
