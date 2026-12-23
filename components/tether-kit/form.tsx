"use client";

import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useId } from "react";
import { CheckIcon, ChevronsUpDownIcon, CircleAlertIcon, LockIcon } from "lucide-react";

import { cx, EASE, FOCUS, ICON, NUM, OFF, roveKeys, TOUCH } from "./core";

/**
 * The frame every text control shares: hairline edge, accent edge and ring on focus, a heavy ink edge when invalid.
 * Input fields (owner, Dec 2026): 40px tall on desktop, 48px below `sm`; typed text 16px (`text-title`) so iPhone
 * Safari never zooms.
 */
export const FIELD_HEIGHT = "h-12 sm:h-10";
export const FIELD_TEXT = "text-title";
const FRAME = cx(
  "flex items-center rounded-ctl border border-tk-line-strong bg-tk-surface text-tk-ink",
  FIELD_TEXT,
  "focus-within:border-tk-accent focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-tk-accent-line",
  "has-[:disabled]:bg-tk-sunk has-[:disabled]:text-tk-ink-3 has-[[aria-invalid=true]]:border-2 has-[[aria-invalid=true]]:border-tk-ink",
  "has-[[aria-disabled=true]]:bg-tk-sunk has-[[aria-disabled=true]]:text-tk-ink-3",
  TOUCH,
  EASE,
);
/**
 * The width hints at the answer: `xs` a PIN or an age, `s` a short code or a number with its unit, `m` a name or a
 * phone number, `full` an address or free text.
 */
export type FieldWidth = "xs" | "s" | "m" | "full";
export const FIELD_WIDTH: Record<FieldWidth, string> = {
  xs: "w-24 max-w-full",
  s: "w-36 max-w-full",
  m: "w-64 max-w-full",
  full: "w-full",
};
/** A control fills its column unless the caller gives it a width. */
const wide = (className?: string, width?: FieldWidth) =>
  width ? FIELD_WIDTH[width] : !/(^|\s)w-/.test(className ?? "") && "w-full";
const BARE =
  "min-w-0 flex-1 self-stretch bg-transparent px-2 outline-none placeholder:text-tk-ink-4";

export interface FieldProps {
  label: string;
  /** One short line under the label: the format, or where to find the value. */
  hint?: string;
  /** What to fix, as a sentence. Shown with an icon in ink, not red: red is the patient's state (rule C1). */
  error?: string;
  /** The value checks out, in words ("Looks good"). A neutral check in ink, never green (rule C1). */
  success?: string;
  /** Why the control is off, shown under it in grey. Give the control the same `disabledReason`. */
  disabledReason?: string;
  optional?: boolean;
  /** Receives the ids to wire onto the control. */
  children: (ids: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
  className?: string;
}

export function Field({
  label,
  hint,
  error,
  success,
  disabledReason,
  optional,
  children,
  className,
}: FieldProps) {
  const id = useId();
  const note = error ? "e" : disabledReason ? "d" : success ? "s" : hint ? "h" : null;
  const described = note ? `${id}-${note}` : undefined;
  return (
    <div className={cx("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-cap text-tk-ink-2 font-medium">
        {label}
        {optional ? <span className="text-tk-ink-3 font-normal"> (optional)</span> : null}
      </label>
      {children({
        id,
        "aria-describedby": described,
        ...(error ? { "aria-invalid": true as const } : {}),
      })}
      {error ? (
        <p id={`${id}-e`} className="text-cap text-tk-ink m-0 flex items-start gap-1 font-medium">
          <CircleAlertIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
          {error}
        </p>
      ) : disabledReason ? (
        <p id={`${id}-d`} className="text-cap text-tk-ink-3 m-0 flex items-start gap-1">
          <LockIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
          {disabledReason}
        </p>
      ) : success ? (
        <p id={`${id}-s`} className="text-cap text-tk-ink-2 m-0 flex items-start gap-1">
          <CheckIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
          {success}
        </p>
      ) : hint ? (
        <p id={`${id}-h`} className="text-cap text-tk-ink-3 m-0">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "width"> {
  /** How wide the answer is (see `FieldWidth`). Without it the field fills its column. */
  width?: FieldWidth;
  /** Sits inside the edge, before the value: an icon or a code such as +256. */
  prefix?: string;
  lead?: ReactNode;
  /** The unit, inside the edge after the value. */
  unit?: string;
  /** Sits inside the edge, after the value and its unit: a clear or reveal button, a spinner, a keycap. */
  trail?: ReactNode;
  /** A ref to the `<input>` itself, to return focus to it. */
  inputRef?: Ref<HTMLInputElement>;
  /** Why the value cannot be changed. The field stays focusable and readable; the reason is read out (rule S4). */
  disabledReason?: string;
}

/** The reason a control is off, for a screen reader; sighted readers get it as the hover title. */
const Why = ({ children }: { children?: string }) =>
  children ? <span className="sr-only">{children}</span> : null;

export function Input({
  prefix,
  lead,
  unit,
  trail,
  inputRef,
  disabledReason,
  width,
  className,
  ...rest
}: InputProps) {
  const numeric = rest.inputMode === "numeric" || rest.inputMode === "decimal";
  if (disabledReason)
    rest = { ...rest, readOnly: true, "aria-disabled": true, title: disabledReason };
  return (
    <span className={cx(FRAME, FIELD_HEIGHT, wide(className, width), className)}>
      <Why>{disabledReason}</Why>
      {lead ? <span className="text-tk-ink-3 pl-2">{lead}</span> : null}
      {prefix ? (
        <span className="border-tk-line text-tk-ink-3 border-r pr-2 pl-2">{prefix}</span>
      ) : null}
      <input {...rest} ref={inputRef} className={cx(BARE, numeric && NUM)} />
      {unit ? <span className="text-cap text-tk-ink-3 pr-2">{unit}</span> : null}
      {trail ? <span className="flex shrink-0 items-center pr-0.5">{trail}</span> : null}
    </span>
  );
}

export function Select({
  className,
  children,
  disabledReason,
  width,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  width?: FieldWidth;
  /** Why the choice cannot be changed. It stays focusable and shows its value; the list does not open (rule S4). */
  disabledReason?: string;
}) {
  const off = !!disabledReason;
  return (
    <span className={cx(FRAME, FIELD_HEIGHT, "relative", wide(className, width), className)}>
      <Why>{disabledReason}</Why>
      <select
        {...rest}
        aria-disabled={off || undefined}
        title={disabledReason ?? rest.title}
        onMouseDown={off ? (e) => e.preventDefault() : rest.onMouseDown}
        onKeyDown={off ? (e) => (e.key === "Tab" ? undefined : e.preventDefault()) : rest.onKeyDown}
        onChange={off ? () => {} : rest.onChange}
        className={cx(BARE, "appearance-none pr-7", off && "cursor-not-allowed")}
      >
        {children}
      </select>
      <ChevronsUpDownIcon
        {...ICON}
        className="text-tk-ink-3 pointer-events-none absolute right-2 size-3.5"
      />
    </span>
  );
}

export function Textarea({
  className,
  disabledReason,
  width,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  width?: FieldWidth;
  /** Why the text cannot be changed. It stays focusable and readable (rule S4). */
  disabledReason?: string;
}) {
  if (disabledReason)
    rest = { ...rest, readOnly: true, "aria-disabled": true, title: disabledReason };
  return (
    <span className={cx(FRAME, "min-h-12 sm:min-h-10", wide(className, width), className)}>
      <Why>{disabledReason}</Why>
      <textarea rows={3} {...rest} className={cx(BARE, "resize-y py-2")} />
    </span>
  );
}

export function Checkbox({
  label,
  note,
  disabledReason,
  className,
  onChange,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  /** One line under the label: what ticking it means. */
  note?: string;
  /** Why it cannot be changed. It stays focusable and the reason is shown under the label (rule S4). */
  disabledReason?: string;
}) {
  const off = !!disabledReason;
  const sub = disabledReason ?? note;
  return (
    <label
      className={cx(
        "text-ui text-tk-ink inline-flex min-h-6 gap-2",
        sub ? "items-start" : "items-center",
        off ? "cursor-not-allowed" : "cursor-pointer",
        TOUCH,
        className,
      )}
    >
      <input
        type="checkbox"
        {...rest}
        aria-disabled={off || undefined}
        onChange={off ? () => {} : onChange}
        onClick={off ? (e) => e.preventDefault() : rest.onClick}
        className={cx(
          "rounded-mark accent-tk-accent size-3.5 shrink-0",
          sub && "mt-0.5",
          FOCUS,
          OFF,
        )}
      />
      <span className="flex min-w-0 flex-col">
        <span className={cx(off && "text-tk-ink-3")}>{label}</span>
        {sub ? <span className="text-cap text-tk-ink-3">{sub}</span> : null}
      </span>
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  hideLabel,
  disabledReason,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  /** The label is read out but not drawn: for a row that already says it. */
  hideLabel?: boolean;
  /** Why it cannot be turned. It stays focusable; the reason is read out and shown on hover (rule S4). */
  disabledReason?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={disabledReason ? true : undefined}
      title={disabledReason}
      onClick={() => (disabledReason ? undefined : onChange(!checked))}
      className={cx(
        "rounded-ctl text-ui text-tk-ink inline-flex min-h-6 items-center gap-2",
        TOUCH,
        FOCUS,
        OFF,
      )}
    >
      <span
        className={cx(
          "flex h-4 w-7 items-center rounded-full border px-0.5",
          EASE,
          checked
            ? "border-tk-accent bg-tk-accent justify-end"
            : "border-tk-line-strong bg-tk-sunk justify-start",
        )}
      >
        <span className={cx("size-2.5 rounded-full", checked ? "bg-tk-surface" : "bg-tk-ink-3")} />
      </span>
      {hideLabel ? <span className="sr-only">{label}</span> : label}
      {disabledReason ? <span className="sr-only">. {disabledReason}</span> : null}
    </button>
  );
}

export interface Option<V extends string = string> {
  value: V;
  label: string;
}

/**
 * One of two to four views or modes, all visible. The chosen one is a raised thumb (rule S1). Tab reaches the
 * chosen one; the arrow keys move and choose, as in any radio group.
 */
export function Segments<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option<V>[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => roveKeys(e, '[role="radio"]')?.click()}
      className="rounded-ctl bg-tk-sunk inline-flex h-7 max-w-full items-center gap-0.5 p-0.5"
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={
            o.value === value || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1
          }
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-mark text-cap h-6 px-2 font-medium",
            FOCUS,
            EASE,
            o.value === value
              ? "bg-tk-surface text-tk-ink ring-tk-line shadow-xs ring-1"
              : "text-tk-ink-2 hover:text-tk-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** An answer among many. Chosen is always the same: accent tint, accent edge and a tick (rule S1). */
export function Chip({
  selected,
  onClick,
  disabledReason,
  children,
}: {
  selected: boolean;
  onClick?: () => void;
  /** Why it cannot be chosen. It stays focusable; the reason is read out and shown on hover (rule S4). */
  disabledReason?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-disabled={disabledReason ? true : undefined}
      title={disabledReason}
      onClick={disabledReason ? undefined : onClick}
      className={cx(
        "rounded-ctl text-cap inline-flex h-6 items-center gap-1 border px-2 font-medium",
        TOUCH,
        FOCUS,
        EASE,
        OFF,
        selected
          ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent"
          : "border-tk-line-strong bg-tk-surface text-tk-ink-2 hover:bg-tk-hover",
      )}
    >
      {selected ? <CheckIcon {...ICON} className="size-3" /> : null}
      {children}
      {disabledReason ? <span className="sr-only">. {disabledReason}</span> : null}
    </button>
  );
}

export function ChipGroup<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option<V>[];
  value: readonly V[];
  onChange: (v: V[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <Chip
            key={o.value}
            selected={on}
            onClick={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
          >
            {o.label}
          </Chip>
        );
      })}
    </div>
  );
}
