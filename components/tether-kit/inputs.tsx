"use client";

import type { FieldWidth, Option } from "./form";
import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BoldIcon,
  CheckIcon,
  EllipsisIcon,
  HeadingIcon,
  ListIcon,
  MinusIcon,
  PlusIcon,
  UploadIcon,
} from "lucide-react";

import { Button, FieldTrail, IconButton } from "./button";
import { cx, EASE, FOCUS, ICON, NUM, roveKeys, TOUCH } from "./core";
import { Popover } from "./feedback";
import { FIELD_HEIGHT, FIELD_TEXT, FIELD_WIDTH, Input } from "./form";

type Ids = { id?: string; "aria-describedby"?: string; "aria-invalid"?: true };
const FRAME = cx(
  "flex items-center rounded-ctl border border-tk-line-strong bg-tk-surface text-tk-ink focus-within:border-tk-accent focus-within:outline-2 focus-within:outline-tk-accent-line",
  FIELD_HEIGHT,
  FIELD_TEXT,
);
const STEP_BTN = cx(
  "inline-flex h-full w-10 shrink-0 items-center justify-center text-tk-ink-2 hover:bg-tk-hover",
  "aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent",
  TOUCH,
  FOCUS,
  EASE,
);

/** A number with its unit inside the edge, step buttons, and a unit switch when the caller offers more than one. */
export interface NumberInputProps extends Ids {
  value: string;
  onChange: (value: string) => void;
  unit: string;
  /** Other units the reader may type in. The caller converts; the part only reports the choice. */
  units?: readonly string[];
  onUnit?: (unit: string) => void;
  step?: number;
  min?: number;
  max?: number;
  label: string;
  /** Why the number cannot be changed. The field stays focusable and readable (rule S4). */
  disabledReason?: string;
  /** A number with its unit and step buttons is short: `m` by default, `full` to fill the column. */
  width?: FieldWidth;
  /** The names of the step buttons and the unit list, for a screen in another language. */
  words?: {
    less: (label: string) => string;
    more: (label: string) => string;
    unit: (label: string) => string;
  };
}
const STEP_WORDS = {
  less: (label: string) => `Less ${label}`,
  more: (label: string) => `More ${label}`,
  unit: (label: string) => `Unit for ${label}`,
};
export function NumberInput({
  value,
  onChange,
  unit,
  units,
  onUnit,
  step = 1,
  min,
  max,
  label,
  disabledReason,
  words = STEP_WORDS,
  width = "m",
  ...ids
}: NumberInputProps) {
  const off = !!disabledReason;
  const bump = (by: number) => {
    if (off) return;
    const n = Number(value || 0) + by;
    const c = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
    onChange(String(Math.round(c * 1000) / 1000));
  };
  return (
    <span
      title={disabledReason}
      className={cx(
        FRAME,
        FIELD_WIDTH[width],
        "overflow-hidden",
        off && "bg-tk-sunk text-tk-ink-3",
      )}
    >
      {off ? <span className="sr-only">{disabledReason}</span> : null}
      <button
        type="button"
        aria-label={words.less(label)}
        aria-disabled={off || undefined}
        onClick={() => bump(-step)}
        className={cx(STEP_BTN, "border-tk-line border-r")}
      >
        <MinusIcon {...ICON} className="size-3" />
      </button>
      <input
        {...ids}
        aria-label={label}
        aria-disabled={off || undefined}
        readOnly={off}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
        className={cx(
          "min-w-0 flex-1 self-stretch bg-transparent px-2 text-right outline-none",
          NUM,
        )}
      />
      {units && units.length > 1 ? (
        <select
          aria-label={words.unit(label)}
          value={unit}
          onChange={(e) => (off ? undefined : onUnit?.(e.target.value))}
          className="text-cap text-tk-ink-2 self-stretch bg-transparent pr-1 outline-none"
        >
          {units.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      ) : (
        <span className="text-cap text-tk-ink-3 pr-2">{unit}</span>
      )}
      <button
        type="button"
        aria-label={words.more(label)}
        aria-disabled={off || undefined}
        onClick={() => bump(step)}
        className={cx(STEP_BTN, "border-tk-line border-l")}
      >
        <PlusIcon {...ICON} className="size-3" />
      </button>
    </span>
  );
}

/** A small count with minus and plus: episodes, pillows, people. */
export function CountStepper({
  value,
  onChange,
  label,
  min = 0,
  max = 99,
  disabledReason,
  words = { fewer: "Fewer", more: "More", least: "This is the least", most: "This is the most" },
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  min?: number;
  max?: number;
  /** Why the count cannot be changed (rule S4). */
  disabledReason?: string;
  /** The names of the two buttons, and why each stops at its end. */
  words?: { fewer: string; more: string; least: string; most: string };
}) {
  const noLess = disabledReason ?? (value <= min ? words.least : undefined);
  const noMore = disabledReason ?? (value >= max ? words.most : undefined);
  return (
    <span
      role="group"
      aria-label={label}
      title={disabledReason}
      className={cx(FRAME, "inline-flex overflow-hidden")}
    >
      <button
        type="button"
        aria-label={noLess ? `${words.fewer}. ${noLess}` : words.fewer}
        aria-disabled={noLess ? true : undefined}
        onClick={() => (noLess ? undefined : onChange(Math.max(min, value - 1)))}
        className={STEP_BTN}
      >
        <MinusIcon {...ICON} className="size-3" />
      </button>
      <output className={cx("min-w-7 px-1 text-center font-medium", NUM)}>{value}</output>
      <button
        type="button"
        aria-label={noMore ? `${words.more}. ${noMore}` : words.more}
        aria-disabled={noMore ? true : undefined}
        onClick={() => (noMore ? undefined : onChange(Math.min(max, value + 1)))}
        className={STEP_BTN}
      >
        <PlusIcon {...ICON} className="size-3" />
      </button>
    </span>
  );
}

export interface ComboOption extends Option {
  /** A second line: a synonym, a code, a role. Searched too. */
  hint?: string;
}
/** Search and pick one of many. Arrow keys move, Enter chooses, Esc closes; the list says when nothing matches. */
export function Combobox({
  options,
  value,
  onChange,
  placeholder,
  empty,
  lead,
  defaultOpen,
  disabledReason,
  busy,
  clearLabel,
  ...ids
}: Ids & {
  /** The options are still being fetched: a spinner at the end, the same one a search box shows. */
  busy?: boolean;
  /** Give it to let the choice be emptied: a clear button at the end, named by this, while something is chosen. */
  clearLabel?: string;
  options: readonly ComboOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  empty: string;
  lead?: ReactNode;
  defaultOpen?: boolean;
  /** Why the choice cannot be changed. The field stays focusable and shows its value; the list does not open. */
  disabledReason?: string;
}) {
  const off = !!disabledReason;
  const listId = useId();
  const chosen = options.find((o) => o.value === value) ?? null;
  const [q, setQ] = useState("");
  const [isOpen, setOpen] = useState(!!defaultOpen);
  const open = isOpen && !off;
  const [at, setAt] = useState(0);
  const [up, setUp] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  /** Open upward when the space below, inside the nearest scrolling box, is too short for the list. */
  const place = () => {
    const el = box.current;
    if (!el) return;
    let clip: { top: number; bottom: number } = { top: 0, bottom: window.innerHeight };
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (/(auto|scroll|hidden)/.test(getComputedStyle(p).overflowY)) {
        const r = p.getBoundingClientRect();
        clip = { top: Math.max(r.top, 0), bottom: Math.min(r.bottom, window.innerHeight) };
        break;
      }
    }
    const r = el.getBoundingClientRect();
    setUp(clip.bottom - r.bottom < 236 && r.top - clip.top > clip.bottom - r.bottom);
  };
  const found = useMemo(
    () =>
      options.filter((o) =>
        `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [options, q],
  );
  const pick = (v: string) => {
    onChange(v);
    setQ("");
    setOpen(false);
  };
  return (
    <span ref={box} className="relative block">
      <Input
        {...ids}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        disabledReason={disabledReason}
        aria-busy={busy || undefined}
        lead={lead}
        trail={
          busy || (clearLabel && chosen && !off) ? (
            <FieldTrail
              busy={busy}
              clearLabel={clearLabel}
              onClear={
                clearLabel && chosen && !off
                  ? () => {
                      onChange(null);
                      setQ("");
                    }
                  : undefined
              }
            />
          ) : undefined
        }
        placeholder={chosen ? chosen.label : placeholder}
        value={open ? q : (chosen?.label ?? "")}
        onFocus={() => {
          place();
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setAt((a) => Math.min(found.length - 1, a + 1));
          else if (e.key === "ArrowUp") setAt((a) => Math.max(0, a - 1));
          else if (e.key === "Enter" && open && found[at]) pick(found[at].value);
          else if (e.key === "Escape") setOpen(false);
          else return;
          e.preventDefault();
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className={cx(
            "rounded-card border-tk-line bg-tk-surface shadow-tk-float absolute right-0 left-0 z-30 m-0 flex max-h-56 list-none flex-col overflow-y-auto overscroll-contain border p-1",
            up ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          {found.length ? (
            found.map((o, i) => (
              <li
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o.value)}
                onMouseEnter={() => setAt(i)}
                className={cx(
                  "rounded-ctl text-ui flex min-h-7 shrink-0 cursor-pointer items-center gap-2 px-2 py-1",
                  i === at ? "bg-tk-hover text-tk-ink" : "text-tk-ink-2",
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-tk-ink">{o.label}</span>
                  {o.hint ? <span className="text-cap text-tk-ink-3">{o.hint}</span> : null}
                </span>
                {o.value === value ? (
                  <CheckIcon {...ICON} className="text-tk-accent size-3.5" />
                ) : null}
              </li>
            ))
          ) : (
            <li className="text-ui text-tk-ink-3 px-2 py-2">{empty}</li>
          )}
        </ul>
      ) : null}
    </span>
  );
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Why it cannot be chosen now. */
  disabledReason?: string;
}
/** Actions behind a "more" button on a row or header. Verbs only; what is unavailable says why. */
/** The open list: focus lands on the first action, and the arrow keys, Home and End move among them. */
function MenuList({
  label,
  focusFirst,
  children,
}: {
  label: string;
  focusFirst: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (focusFirst) ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [focusFirst]);
  return (
    <ul
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={(e) => roveKeys(e, '[role="menuitem"]', "y")}
      className="m-0 flex list-none flex-col p-0"
    >
      {children}
    </ul>
  );
}

export function Menu({
  label,
  items,
  onSelect,
  defaultOpen,
}: {
  label: string;
  items: readonly MenuItem[];
  onSelect: (id: string) => void;
  defaultOpen?: boolean;
}) {
  return (
    <Popover
      label={label}
      align="end"
      defaultOpen={defaultOpen}
      trigger={(p) => (
        <IconButton label={label} {...p} aria-haspopup="menu">
          <EllipsisIcon {...ICON} className="size-3.5" />
        </IconButton>
      )}
    >
      {(close) => (
        <MenuList label={label} focusFirst={!defaultOpen}>
          {items.map((it) => (
            <li key={it.id} role="none">
              <button
                type="button"
                role="menuitem"
                aria-disabled={it.disabledReason ? true : undefined}
                title={it.disabledReason}
                onClick={() => {
                  if (it.disabledReason) return;
                  onSelect(it.id);
                  close();
                }}
                className={cx(
                  "rounded-ctl text-ui flex min-h-7 w-full items-center gap-2 px-2 text-left",
                  TOUCH,
                  FOCUS,
                  it.disabledReason
                    ? "text-tk-ink-4 cursor-not-allowed"
                    : "text-tk-ink hover:bg-tk-hover",
                )}
              >
                {it.icon}
                <span className="flex flex-col">
                  {it.label}
                  {it.disabledReason ? (
                    <span className="text-cap text-tk-ink-3">{it.disabledReason}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
        </MenuList>
      )}
    </Popover>
  );
}

/** One of several, each with a line of explanation. The whole row is the target. */
export function RadioGroup<V extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  /** An option with `disabledReason` cannot be chosen and says why in its line. */
  options: readonly (Option<V> & { note?: string; disabledReason?: string })[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1">
      {options.map((o) => (
        <label
          key={o.value}
          className={cx(
            "rounded-ctl flex items-start gap-2 border px-2 py-1.5",
            o.disabledReason ? "cursor-not-allowed" : "cursor-pointer",
            TOUCH,
            EASE,
            o.value === value
              ? "border-tk-accent-line bg-tk-accent-tint"
              : cx("border-tk-line", !o.disabledReason && "hover:bg-tk-hover"),
          )}
        >
          <input
            type="radio"
            name={name}
            checked={o.value === value}
            aria-disabled={o.disabledReason ? true : undefined}
            onClick={o.disabledReason ? (e) => e.preventDefault() : undefined}
            onChange={() => (o.disabledReason ? undefined : onChange(o.value))}
            className={cx("accent-tk-accent mt-0.5 size-3.5 aria-disabled:opacity-50", FOCUS)}
          />
          <span className="flex flex-col">
            <span
              className={cx(
                "text-ui font-medium",
                o.disabledReason ? "text-tk-ink-3" : "text-tk-ink",
              )}
            >
              {o.label}
            </span>
            {o.disabledReason || o.note ? (
              <span className="text-cap text-tk-ink-3">{o.disabledReason ?? o.note}</span>
            ) : null}
          </span>
        </label>
      ))}
    </div>
  );
}

export type Ternary = "yes" | "no" | "unknown";
/** Yes, no, or not known: three answers, because "not asked" and "no" are different facts (rule N1). Press again to clear. */
export function YesNoUnknown({
  label,
  value,
  onChange,
  words,
  aside,
}: {
  label: string;
  value: Ternary | null;
  onChange: (v: Ternary | null) => void;
  words: Record<Ternary, string>;
  aside?: ReactNode;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="border-tk-line flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 border-b py-0.5 last:border-b-0"
    >
      <span className="text-ui text-tk-ink min-w-0 flex-1">{label}</span>
      {aside}
      <span className="rounded-ctl bg-tk-sunk inline-flex gap-0.5 p-0.5">
        {(["yes", "no", "unknown"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(value === v ? null : v)}
            className={cx(
              "rounded-mark text-cap h-6 px-2 font-medium",
              TOUCH,
              FOCUS,
              EASE,
              value === v
                ? "bg-tk-surface text-tk-ink ring-tk-line shadow-xs ring-1"
                : "text-tk-ink-2 hover:text-tk-ink",
            )}
          >
            {words[v]}
          </button>
        ))}
      </span>
    </div>
  );
}

/** A 0 to 10 scale as eleven buttons, with words at the ends. The chosen number is the selected chip look. */
export function ScaleInput({
  label,
  value,
  onChange,
  low,
  high,
  max = 10,
}: {
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  low: string;
  high: string;
  max?: number;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-0.5">
        {Array.from({ length: max + 1 }, (_, n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(value === n ? null : n)}
            className={cx(
              "rounded-ctl text-cap h-7 w-7 border font-medium",
              NUM,
              TOUCH,
              FOCUS,
              EASE,
              value === n
                ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent"
                : "border-tk-line-strong bg-tk-surface text-tk-ink-2 hover:bg-tk-hover",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="text-cap text-tk-ink-3 flex justify-between">
        <span>0 · {low}</span>
        <span>
          {max} · {high}
        </span>
      </div>
    </div>
  );
}

export interface QuickPick {
  label: string;
  value: string;
}
function Quick({ picks, onPick }: { picks?: readonly QuickPick[]; onPick: (v: string) => void }) {
  if (!picks?.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {picks.map((p) => (
        <Button key={p.label} size="s" tone="ghost" onClick={() => onPick(p.value)}>
          {p.label}
        </Button>
      ))}
    </span>
  );
}
/** A date, typed or picked with the system's own picker, with quick picks for the common answers. Value is YYYY-MM-DD. */
export function DateField({
  value,
  onChange,
  picks,
  ...ids
}: Ids & { value: string; onChange: (v: string) => void; picks?: readonly QuickPick[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Input
        {...ids}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-40"
      />
      <Quick picks={picks} onPick={onChange} />
    </span>
  );
}
/** A clock time, 24-hour. Value is HH:MM. */
export function TimeField({
  value,
  onChange,
  picks,
  ...ids
}: Ids & { value: string; onChange: (v: string) => void; picks?: readonly QuickPick[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Input
        {...ids}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-28"
      />
      <Quick picks={picks} onPick={onChange} />
    </span>
  );
}

export interface Dob {
  day: string;
  month: string;
  year: string;
  estimated: boolean;
}
/** Whole years between a date of birth and today; null until the three boxes make a real past date. */
export function ageFromDob(d: Dob, today: Date): number | null {
  const [day, month, year] = [Number(d.day), Number(d.month), Number(d.year)];
  if (!day || !month || d.year.length !== 4) return null;
  const born = new Date(year, month - 1, day);
  if (
    born.getFullYear() !== year ||
    born.getMonth() !== month - 1 ||
    born.getDate() !== day ||
    born > today
  )
    return null;
  const had =
    today.getMonth() > born.getMonth() ||
    (today.getMonth() === born.getMonth() && today.getDate() >= born.getDate());
  return today.getFullYear() - year - (had ? 0 : 1);
}
/** A date of birth as three boxes (people know it; a calendar is slower), the age worked out, and "estimated". */
export function DateOfBirthField({
  label,
  value,
  onChange,
  today,
  words,
}: {
  label: string;
  value: Dob;
  onChange: (d: Dob) => void;
  today: Date;
  words: {
    day: string;
    month: string;
    year: string;
    estimated: string;
    age: (years: number) => string;
  };
}) {
  const age = ageFromDob(value, today);
  const box = (key: "day" | "month" | "year", width: string, max: number) => (
    <label className="flex flex-col gap-0.5">
      <span className="text-cap text-tk-ink-3">{words[key]}</span>
      <Input
        inputMode="numeric"
        autoComplete={`bday-${key}`}
        maxLength={max}
        value={value[key]}
        onChange={(e) => onChange({ ...value, [key]: e.target.value.replace(/\D/g, "") })}
        className={width}
      />
    </label>
  );
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
      <legend className="text-cap text-tk-ink-2 p-0 pb-1 font-medium">{label}</legend>
      <div className="flex flex-wrap items-end gap-2">
        {box("day", "w-12", 2)}
        {box("month", "w-12", 2)}
        {box("year", "w-16", 4)}
        {age != null ? (
          <output className="text-ui text-tk-ink pb-1 font-medium">{words.age(age)}</output>
        ) : null}
      </div>
      <label className="text-ui text-tk-ink inline-flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.estimated}
          onChange={(e) => onChange({ ...value, estimated: e.target.checked })}
          className={cx("accent-tk-accent size-3.5", FOCUS)}
        />
        {words.estimated}
      </label>
    </fieldset>
  );
}

/** Nine digits grouped in threes, as a Ugandan mobile number is said aloud. */
export const groupPhone = (digits: string) =>
  digits
    .replace(/\D/g, "")
    .slice(0, 9)
    .replace(/(\d{3})(?=\d)/g, "$1 ");
/** A phone number after a fixed country code: digits only, grouped as typed. */
export function PhoneField({
  value,
  onChange,
  code = "+256",
  ...ids
}: Ids & { value: string; onChange: (digits: string) => void; code?: string }) {
  return (
    <Input
      {...ids}
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      width="m"
      prefix={code}
      value={groupPhone(value)}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 9))}
    />
  );
}

/** A short code in one wide-spaced mono field: a booking code or a one-time code. Uppercased; pasted codes work. */
export function CodeField({
  value,
  onChange,
  length = 6,
  ...ids
}: Ids & { value: string; onChange: (code: string) => void; length?: number }) {
  return (
    <Input
      {...ids}
      autoCapitalize="characters"
      autoComplete="one-time-code"
      width="s"
      spellCheck={false}
      maxLength={length}
      value={value}
      onChange={(e) => onChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
      className="font-tk-mono tracking-widest"
    />
  );
}

/** A free-text note with headings, bold and lists. Gives back HTML; the caller sanitises before storing. */
export function RichText({
  label,
  defaultHtml = "",
  onChange,
}: {
  label: string;
  defaultHtml?: string;
  onChange?: (html: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const run = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    onChange?.(ref.current?.innerHTML ?? "");
  };
  const tools: [string, ReactNode, string, string?][] = [
    ["Heading", <HeadingIcon key="h" {...ICON} className="size-3.5" />, "formatBlock", "h4"],
    ["Bold", <BoldIcon key="b" {...ICON} className="size-3.5" />, "bold"],
    ["List", <ListIcon key="l" {...ICON} className="size-3.5" />, "insertUnorderedList"],
  ];
  return (
    <div className="rounded-ctl border-tk-line-strong bg-tk-surface focus-within:border-tk-accent overflow-hidden border">
      <div
        role="toolbar"
        aria-label={`${label} formatting`}
        className="border-tk-line bg-tk-sunk flex gap-0.5 border-b p-0.5"
      >
        {tools.map(([name, icon, command, arg]) => (
          <IconButton
            key={name}
            label={name}
            size="s"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(command, arg)}
          >
            {icon}
          </IconButton>
        ))}
      </div>
      <div
        ref={ref}
        role="textbox"
        aria-multiline
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        onInput={() => onChange?.(ref.current?.innerHTML ?? "")}
        dangerouslySetInnerHTML={{ __html: defaultHtml }}
        className="text-title text-tk-ink [&_h4]:text-title min-h-20 px-2 py-2 outline-none [&_h4]:m-0 [&_h4]:font-semibold [&_ul]:m-0 [&_ul]:list-disc [&_ul]:pl-5"
      />
    </div>
  );
}

/** Sign or co-sign: who is signing, their PIN, and a button that names the act. The PIN is never shown or kept. */
export function PinConfirm({
  who,
  action,
  onConfirm,
  length = 4,
  pinLabel,
}: {
  who: string;
  action: string;
  onConfirm: (pin: string) => void;
  length?: number;
  pinLabel: string;
}) {
  const [pin, setPin] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (pin.length === length) {
          onConfirm(pin);
          setPin("");
        }
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-cap text-tk-ink-2 font-medium">
          {pinLabel} · <span className="text-tk-ink">{who}</span>
        </span>
        <Input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={length}
          width="xs"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          className="font-tk-mono tracking-widest"
        />
      </label>
      <Button
        type="submit"
        tone="primary"
        size="field"
        disabledReason={pin.length === length ? undefined : `${pinLabel}: ${length} digits`}
      >
        {action}
      </Button>
    </form>
  );
}

/** Attach a scan or a photo: drop it or browse. Each file is listed by name and size, and can be removed. */
export function FileDrop({
  label,
  hint,
  files,
  onFiles,
  browse,
}: {
  label: string;
  hint?: string;
  files: readonly { name: string; size: number }[];
  onFiles: (files: File[]) => void;
  browse: string;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-1">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onFiles([...e.dataTransfer.files]);
        }}
        className={cx(
          "rounded-card flex flex-wrap items-center gap-2 border border-dashed px-3 py-2",
          over ? "border-tk-accent bg-tk-accent-tint" : "border-tk-line-strong",
        )}
      >
        <UploadIcon {...ICON} className="text-tk-ink-3 size-3.5" />
        <span className="text-ui text-tk-ink-2 min-w-0 flex-1">
          {label}
          {hint ? <span className="text-cap text-tk-ink-3"> · {hint}</span> : null}
        </span>
        <input
          ref={input}
          type="file"
          multiple
          className="sr-only"
          aria-label={label}
          onChange={(e) => onFiles([...(e.target.files ?? [])])}
        />
        <Button size="s" onClick={() => input.current?.click()}>
          {browse}
        </Button>
      </div>
      {files.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {files.map((f) => (
            <li
              key={f.name}
              className="border-tk-line text-ui text-tk-ink flex min-h-7 items-center gap-2 border-b last:border-b-0"
            >
              <span className="min-w-0 flex-1">{f.name}</span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {Math.max(1, Math.round(f.size / 1024))} KB
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
