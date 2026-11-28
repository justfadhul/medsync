"use client";

import type { GroupWords } from "./choose";
import type { KeyboardEvent, ReactNode } from "react";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CopyIcon,
  PlusIcon,
  XIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, IconButton } from "./button";
import { GroupShell, Select, Switch, useGroupIds } from "./choose";
import {
  ERROR,
  FIELD_CONTROL,
  FIELD_FRAME,
  FIELD_SIZE,
  FOCUS,
  ICON,
  POPUP,
  PRESS,
  STATE,
} from "./core";
import { FieldState, useFrameState } from "./field";
import { useDensity } from "./root";

/**
 * Set 6 · Date and time (docs/tether-kit/gate-a-proposal.md). Behaviour: Base UI Popover and RadioGroup, and the
 * kit's own month grid (the APG date-picker grid: arrows by day and week, Page Up and Down by month, Home and End to
 * the week's ends).
 *
 *   a day to come, near today ................. DateField: quick picks (Today, Tomorrow) and a month to pick from
 *   a day long past (a birthday) .............. MemorableDate: day, month and year boxes; nobody scrolls back 40 years
 *   a time at a clinic ........................ TimeSlots: the clinic's own times, grouped by part of the day
 *   a month to look at ........................ Calendar on its own
 *
 * Dates are ISO strings ("2026-12-03") and are worked out in UTC, so a date never shifts across a time zone. Every
 * month shows six weeks, so moving between months never changes the grid's height.
 */

// ─── date maths (pure) ──────────────────────────────────────────────────────────────────────────────

export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, "0");
/** y, m (1 to 12), d; overflow rolls over, so day 0 is the last day of the month before. */
export function isoOf(y: number, m: number, d: number): ISODate {
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
export function partsOf(iso: ISODate): { y: number; m: number; d: number } {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return { y, m, d };
}
export const addDays = (iso: ISODate, n: number) => {
  const { y, m, d } = partsOf(iso);
  return isoOf(y, m, d + n);
};
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** The same day in another month, or that month's last day ("31 Jan" + 1 month is "28 Feb"). */
export const addMonths = (iso: ISODate, n: number) => {
  const { y, m, d } = partsOf(iso);
  const first = partsOf(isoOf(y, m + n, 1));
  return isoOf(first.y, first.m, Math.min(d, daysIn(first.y, first.m)));
};
/** Monday is 0, Sunday 6. */
export const weekday = (iso: ISODate) => {
  const { y, m, d } = partsOf(iso);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};
/** Today on the person's own clock. */
export function today(): ISODate {
  const t = new Date();
  return isoOf(t.getFullYear(), t.getMonth() + 1, t.getDate());
}
const fmt = (iso: ISODate, o: Intl.DateTimeFormatOptions) => {
  const { y, m, d } = partsOf(iso);
  // Joined from the parts, so every engine reads the same: "Thu 3 Dec 2026", never "Thu, 3 Dec 2026".
  return new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" })
    .formatToParts(new Date(Date.UTC(y, m - 1, d)))
    .filter((p) => p.type !== "literal")
    .map((p) => p.value)
    .join(" ");
};
/** "Tue 3 Dec 2026". */
export const shortDate = (iso: ISODate) =>
  fmt(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
/** "Tuesday 3 December 2026", for screen readers. */
export const longDate = (iso: ISODate) =>
  fmt(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** The six weeks shown for a month: 42 days from the Monday on or before the 1st. */
export function monthGrid(iso: ISODate): ISODate[] {
  const { y, m } = partsOf(iso);
  const first = isoOf(y, m, 1);
  const start = addDays(first, -weekday(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

const WEEKDAYS = [
  ["Mon", "Monday"],
  ["Tue", "Tuesday"],
  ["Wed", "Wednesday"],
  ["Thu", "Thursday"],
  ["Fri", "Friday"],
  ["Sat", "Saturday"],
  ["Sun", "Sunday"],
] as const;

// ─── Calendar ───────────────────────────────────────────────────────────────────────────────────────

interface DateRules {
  /** The first day that can be chosen. */
  min?: ISODate;
  /** The last day that can be chosen. */
  max?: ISODate;
  /** Days that cannot be chosen: a clinic's closed days, a full day. Say why in the hint. */
  isDateDisabled?: (iso: ISODate) => boolean;
}

const blocked = (iso: ISODate, r: DateRules) =>
  (r.min != null && iso < r.min) || (r.max != null && iso > r.max) || !!r.isDateDisabled?.(iso);

const NAV = cn(
  "text-pw-ink-2 relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full [&_svg]:size-5",
  "in-data-[density=desk]:size-8 in-data-[density=desk]:[&_svg]:size-4",
  "data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed data-[disabled]:after:hidden disabled:text-pw-ink-4 disabled:cursor-not-allowed disabled:after:hidden",
  FOCUS,
  STATE,
);

/** A month or year in the month and year views: 12 to a page, three across, in the day grid's own box. */
const PICK = cn(
  "text-pw-ink relative grid min-h-12 cursor-pointer place-items-center rounded-full text-[0.9375rem] font-semibold tabular-nums",
  "in-data-[density=desk]:min-h-9 in-data-[density=desk]:text-[0.8125rem]",
  "aria-pressed:bg-pw-act aria-pressed:text-pw-on-act",
  "disabled:text-pw-ink-4 disabled:cursor-not-allowed disabled:after:hidden",
  FOCUS,
  STATE,
);
/** The day grid's box: seven rows of 44 px (32 at the desk) and their 2 px gaps, so every view is the same size. */
const VIEW_BOX =
  "h-[20.25rem] w-[20.25rem] in-data-[density=desk]:h-[15rem] in-data-[density=desk]:w-[15rem]";

const MONTHS = Array.from({ length: 12 }, (_, i) => fmt(isoOf(2026, i + 1, 1), { month: "short" }));
const MONTHS_LONG = Array.from({ length: 12 }, (_, i) =>
  fmt(isoOf(2026, i + 1, 1), { month: "long" }),
);

/**
 * A month to pick a day from. The chosen day is filled and bold; today has a ring and says "today". Days outside the
 * range are pale; days a rule closes are also struck through; both say "not available", so no state is colour
 * alone. The month's name is a button (owner comment, 28 Nov 2026): it opens the twelve months, whose year opens
 * twelve years, so a far month or year is two taps away. Every view keeps the same box; Escape steps back a view.
 */
export function Calendar({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  isDateDisabled,
  className,
}: DateRules & {
  value?: ISODate | null;
  defaultValue?: ISODate | null;
  onValueChange?: (iso: ISODate) => void;
  className?: string;
}) {
  const rules = { min, max, isDateDisabled };
  const now = today();
  const [inner, setInner] = useState<ISODate | null>(defaultValue ?? null);
  const chosen = value !== undefined ? value : inner;
  const [focus, setFocus] = useState<ISODate>(chosen ?? (min && now < min ? min : now));
  const [moved, setMoved] = useState(false);
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const grid = useRef<HTMLTableElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!moved) return;
    if (view === "days")
      grid.current?.querySelector<HTMLButtonElement>(`[data-iso="${focus}"]`)?.focus();
    else box.current?.querySelector<HTMLButtonElement>("[data-here]")?.focus();
  }, [focus, moved, view]);

  const { y, m } = partsOf(focus);
  const days = monthGrid(focus);
  const monthName = fmt(isoOf(y, m, 1), { month: "long", year: "numeric" });
  const prevOk = !min || isoOf(y, m, 0) >= min;
  const nextOk = !max || isoOf(y, m + 1, 1) <= max;
  const go = (iso: ISODate) => {
    setMoved(true);
    setFocus(iso);
  };
  const show = (v: typeof view) => {
    setMoved(true);
    setView(v);
  };
  const minY = min ? partsOf(min).y : -Infinity;
  const maxY = max ? partsOf(max).y : Infinity;
  const monthOff = (mm: number) =>
    (min != null && isoOf(y, mm + 1, 0) < min) || (max != null && isoOf(y, mm, 1) > max);
  const decade = Math.floor(y / 12) * 12;
  const pick = (iso: ISODate) => {
    if (blocked(iso, rules)) return;
    setInner(iso);
    onValueChange?.(iso);
  };
  const onKey = (e: KeyboardEvent) => {
    const moves: Record<string, () => ISODate> = {
      ArrowLeft: () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7),
      ArrowDown: () => addDays(focus, 7),
      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
      Home: () => addDays(focus, -weekday(focus)),
      End: () => addDays(focus, 6 - weekday(focus)),
    };
    const to = moves[e.key];
    if (!to) return;
    e.preventDefault();
    go(to());
  };

  const head =
    view === "days"
      ? {
          prev: ["Previous month", prevOk, () => go(addMonths(focus, -1))] as const,
          next: ["Next month", nextOk, () => go(addMonths(focus, 1))] as const,
        }
      : view === "months"
        ? {
            prev: ["Previous year", y - 1 >= minY, () => go(addMonths(focus, -12))] as const,
            next: ["Next year", y + 1 <= maxY, () => go(addMonths(focus, 12))] as const,
          }
        : {
            prev: ["Earlier years", decade - 1 >= minY, () => go(addMonths(focus, -144))] as const,
            next: ["Later years", decade + 12 <= maxY, () => go(addMonths(focus, 144))] as const,
          };
  return (
    <div
      ref={box}
      onKeyDown={(e) => {
        if (e.key === "Escape" && view !== "days") {
          e.preventDefault();
          e.stopPropagation();
          show(view === "years" ? "months" : "days");
        }
      }}
      className={cn("flex w-max max-w-full flex-col gap-2", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={head.prev[0]}
          disabled={!head.prev[1]}
          onClick={head.prev[2]}
          className={NAV}
        >
          <ChevronLeftIcon {...ICON} />
        </button>
        <h2 id={titleId} aria-live="polite" className="m-0">
          {view === "years" ? (
            <span className="text-pw-ink block px-3 py-1.5 text-[1.0625rem] font-semibold tabular-nums in-data-[density=desk]:text-sm">
              {decade} to {decade + 11}
            </span>
          ) : (
            <button
              type="button"
              aria-label={
                view === "days" ? `${monthName}. Choose a month or year` : `${y}. Choose a year`
              }
              onClick={() => show(view === "days" ? "months" : "years")}
              className={cn(
                "text-pw-ink relative inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[1.0625rem] font-semibold tabular-nums",
                "in-data-[density=desk]:px-2 in-data-[density=desk]:py-1 in-data-[density=desk]:text-sm [&_svg]:size-4",
                FOCUS,
                STATE,
              )}
            >
              {view === "days" ? monthName : y}
              <ChevronDownIcon {...ICON} className="text-pw-ink-3" />
            </button>
          )}
        </h2>
        <button
          type="button"
          aria-label={head.next[0]}
          disabled={!head.next[1]}
          onClick={head.next[2]}
          className={NAV}
        >
          <ChevronRightIcon {...ICON} />
        </button>
      </div>
      {view === "months" ? (
        <div
          role="group"
          aria-labelledby={titleId}
          className={cn("grid grid-cols-3 content-center gap-2 px-1", VIEW_BOX)}
        >
          {MONTHS.map((name, i) => {
            const here = i + 1 === m;
            return (
              <button
                key={name}
                type="button"
                data-here={here || undefined}
                aria-pressed={here}
                aria-label={`${MONTHS_LONG[i]} ${y}`}
                disabled={monthOff(i + 1)}
                onClick={() => {
                  const last = new Date(Date.UTC(y, i + 1, 0)).getUTCDate();
                  setFocus(isoOf(y, i + 1, Math.min(partsOf(focus).d, last)));
                  show("days");
                }}
                className={cn(
                  PICK,
                  partsOf(now).y === y &&
                    partsOf(now).m === i + 1 &&
                    !here &&
                    "ring-pw-ink-3 ring-1 ring-inset",
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      ) : view === "years" ? (
        <div
          role="group"
          aria-labelledby={titleId}
          className={cn("grid grid-cols-3 content-center gap-2 px-1", VIEW_BOX)}
        >
          {Array.from({ length: 12 }, (_, i) => decade + i).map((yy) => {
            const here = yy === y;
            return (
              <button
                key={yy}
                type="button"
                data-here={here || undefined}
                aria-pressed={here}
                disabled={yy < minY || yy > maxY}
                onClick={() => {
                  const last = new Date(Date.UTC(yy, m, 0)).getUTCDate();
                  setFocus(isoOf(yy, m, Math.min(partsOf(focus).d, last)));
                  show("months");
                }}
                className={cn(
                  PICK,
                  partsOf(now).y === yy && !here && "ring-pw-ink-3 ring-1 ring-inset",
                )}
              >
                {yy}
              </button>
            );
          })}
        </div>
      ) : (
        <table
          ref={grid}
          role="grid"
          aria-labelledby={titleId}
          onKeyDown={onKey}
          className="border-separate border-spacing-0.5"
        >
          <thead>
            <tr>
              {WEEKDAYS.map(([s, l]) => (
                <th
                  key={s}
                  scope="col"
                  abbr={l}
                  className="text-pw-ink-3 size-11 p-0 text-center text-[0.75rem] font-semibold in-data-[density=desk]:size-8 in-data-[density=desk]:text-[0.6875rem]"
                >
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, w) => (
              <tr key={w}>
                {days.slice(w * 7, w * 7 + 7).map((iso) => {
                  const inMonth = partsOf(iso).m === m;
                  if (!inMonth)
                    return (
                      <td
                        key={iso}
                        aria-hidden
                        className="size-11 p-0 in-data-[density=desk]:size-8"
                      />
                    );
                  const off = blocked(iso, rules);
                  // Outside the range (past days, too far ahead) is pale; a day a rule closes is also struck through.
                  const closed = !!isDateDisabled?.(iso);
                  const sel = iso === chosen;
                  const isToday = iso === now;
                  return (
                    <td key={iso} role="gridcell" aria-selected={sel} className="p-0">
                      <button
                        type="button"
                        data-iso={iso}
                        tabIndex={iso === focus ? 0 : -1}
                        aria-disabled={off || undefined}
                        aria-label={`${longDate(iso)}${isToday ? ", today" : ""}${off ? ", not available" : ""}`}
                        onClick={() => {
                          setFocus(iso);
                          pick(iso);
                        }}
                        className={cn(
                          "relative grid size-11 cursor-pointer place-items-center rounded-full text-[0.9375rem] tabular-nums",
                          "in-data-[density=desk]:size-8 in-data-[density=desk]:text-[0.8125rem]",
                          FOCUS,
                          sel ? "bg-pw-act text-pw-on-act font-semibold" : cn("text-pw-ink", STATE),
                          isToday && !sel && "ring-pw-ink-3 font-semibold ring-1 ring-inset",
                          off && "text-pw-ink-4 cursor-not-allowed after:hidden",
                          closed && "line-through",
                        )}
                      >
                        {partsOf(iso).d}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ─── DateField ──────────────────────────────────────────────────────────────────────────────────────

export interface QuickPick {
  label: string;
  /** Days from today. */
  days: number;
}

const QUICK: readonly QuickPick[] = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "In a week", days: 7 },
];

/**
 * A day to come, near today: a visit, a follow-up. The field shows the day in words ("Tue 3 Dec 2026"); it opens on
 * quick picks and the month. Put it in a `Field`; it is named by the Field's label and says the day chosen.
 */
export function DateField({
  value,
  defaultValue,
  onValueChange,
  placeholder = "Choose a day",
  quickPicks = QUICK,
  min,
  max,
  isDateDisabled,
  disabled,
  name,
}: DateRules & {
  value?: ISODate | null;
  defaultValue?: ISODate | null;
  onValueChange?: (iso: ISODate) => void;
  placeholder?: string;
  /** Shortcuts over the month; an empty list hides them. */
  quickPicks?: readonly QuickPick[];
  disabled?: boolean;
  name?: string;
}) {
  const density = useDensity();
  const field = useContext(FieldState);
  const frame = useFrameState(disabled);
  const selfId = useId();
  const [open, setOpen] = useState(false);
  const [inner, setInner] = useState<ISODate | null>(defaultValue ?? null);
  const chosen = value !== undefined ? value : inner;
  const rules = { min, max, isDateDisabled };
  const now = today();
  const choose = (iso: ISODate) => {
    setInner(iso);
    onValueChange?.(iso);
    setOpen(false);
  };
  return (
    <div className="grid w-full min-w-0 grid-cols-[minmax(0,22rem)]">
      <BasePopover.Root open={open} onOpenChange={setOpen}>
        <BasePopover.Trigger
          {...frame}
          id={selfId}
          disabled={disabled}
          aria-labelledby={field.labelId ? `${field.labelId} ${selfId}` : undefined}
          aria-describedby={[field.errorId, field.hintId].filter(Boolean).join(" ") || undefined}
          className={cn(
            FIELD_FRAME,
            FIELD_SIZE,
            "cursor-pointer items-center gap-2 px-4 text-left in-data-[density=desk]:px-3",
            "data-[popup-open]:border-pw-focus",
          )}
        >
          <CalendarIcon
            {...ICON}
            className="text-pw-ink-3 size-5 shrink-0 in-data-[density=desk]:size-4"
          />
          <span className={cn("min-w-0 flex-1 truncate", !chosen && "text-pw-ink-4")}>
            {chosen ? shortDate(chosen) : placeholder}
          </span>
          <ChevronDownIcon {...ICON} className="text-pw-ink-3 size-4 shrink-0" />
        </BasePopover.Trigger>
        <BasePopover.Portal>
          <BasePopover.Positioner
            sideOffset={6}
            align="start"
            collisionPadding={16}
            className="z-50 outline-none"
            data-pw=""
            data-density={density}
          >
            <BasePopover.Popup
              aria-label="Choose a day"
              className={cn(POPUP, "flex max-w-[calc(100vw-2rem)] flex-col gap-3 p-3")}
            >
              {quickPicks.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {quickPicks.map((q) => {
                    const iso = addDays(now, q.days);
                    const off = blocked(iso, rules);
                    return (
                      <button
                        key={q.label}
                        type="button"
                        disabled={off}
                        aria-label={`${q.label}, ${longDate(iso)}${off ? ", not available" : ""}`}
                        aria-pressed={iso === chosen}
                        onClick={() => choose(iso)}
                        className={cn(
                          "border-pw-line-strong text-pw-ink relative inline-flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-[0.9375rem] font-semibold",
                          "in-data-[density=desk]:min-h-8 in-data-[density=desk]:px-3 in-data-[density=desk]:text-[0.8125rem]",
                          "aria-pressed:bg-pw-act aria-pressed:border-pw-act aria-pressed:text-pw-on-act",
                          "disabled:text-pw-ink-4 disabled:cursor-not-allowed disabled:after:hidden",
                          FOCUS,
                          PRESS,
                          STATE,
                        )}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              <Calendar {...rules} value={chosen} onValueChange={choose} />
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
      {name ? <input type="hidden" name={name} value={chosen ?? ""} /> : null}
    </div>
  );
}

// ─── MemorableDate ──────────────────────────────────────────────────────────────────────────────────

/** A real date from day, month and year boxes, or null: "31", "2", "1990" is not one. */
export function checkDate(day: string, month: string, year: string): ISODate | null {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year)) return null;
  if (m < 1 || m > 12 || d < 1 || d > daysIn(y, m)) return null;
  return isoOf(y, m, d);
}

/**
 * A day long past, typed: a date of birth. Three boxes, Day, Month and Year, each with its own label (after GOV.UK's
 * date input). `onValueChange` gives the date once it is a real one, and null until then. Put it in a `Field`: the
 * boxes are a group named by the Field's label; say "For example, 27 3 1990" in the hint.
 */
export function MemorableDate({
  defaultValue,
  onValueChange,
  disabled,
  name,
}: {
  defaultValue?: ISODate;
  onValueChange?: (iso: ISODate | null) => void;
  disabled?: boolean;
  name?: string;
}) {
  const field = useContext(FieldState);
  const frame = useFrameState(disabled);
  const start = defaultValue ? partsOf(defaultValue) : null;
  const [parts, setParts] = useState({
    day: start ? String(start.d) : "",
    month: start ? String(start.m) : "",
    year: start ? String(start.y) : "",
  });
  const base = useId();
  const box = (key: keyof typeof parts, label: string, width: string, max: number) => (
    <span className="flex flex-col gap-1">
      <label
        htmlFor={`${base}-${key}`}
        className="text-pw-ink-2 text-[0.875rem] font-semibold in-data-[density=desk]:text-xs"
      >
        {label}
      </label>
      <span {...frame} className={cn(FIELD_FRAME, FIELD_SIZE, width)}>
        <input
          id={`${base}-${key}`}
          inputMode="numeric"
          autoComplete={key === "day" ? "bday-day" : key === "month" ? "bday-month" : "bday-year"}
          maxLength={max}
          disabled={disabled}
          value={parts[key]}
          onChange={(e) => {
            const next = {
              ...parts,
              [key]: e.currentTarget.value.replace(/\D/g, "").slice(0, max),
            };
            setParts(next);
            onValueChange?.(checkDate(next.day, next.month, next.year));
          }}
          className={cn(FIELD_CONTROL, "text-center tabular-nums")}
        />
      </span>
    </span>
  );
  const iso = checkDate(parts.day, parts.month, parts.year);
  return (
    <div
      role="group"
      aria-labelledby={field.labelId}
      aria-describedby={[field.errorId, field.hintId].filter(Boolean).join(" ") || undefined}
      className="flex items-end gap-3 in-data-[density=desk]:gap-2"
    >
      {box("day", "Day", "w-[4.5rem] in-data-[density=desk]:w-16", 2)}
      {box("month", "Month", "w-[4.5rem] in-data-[density=desk]:w-16", 2)}
      {box("year", "Year", "w-[6.5rem] in-data-[density=desk]:w-[5.5rem]", 4)}
      {name ? <input type="hidden" name={name} value={iso ?? ""} /> : null}
    </div>
  );
}

// ─── TimeSlots ──────────────────────────────────────────────────────────────────────────────────────

export interface Slot {
  /** "09:30", 24-hour. */
  time: string;
  /** Booked already: shown, struck through and named "taken", so the day's shape stays clear. */
  taken?: boolean;
}

/** "09:30" as "9:30 am", the way times are said in Uganda. */
export function slotLabel(time: string) {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "am" : "pm"}`;
}

const PARTS = [
  { label: "Morning", until: 12 },
  { label: "Afternoon", until: 17 },
  { label: "Evening", until: 24 },
] as const;

/**
 * A time at a clinic: the clinic's own times, grouped into morning, afternoon and evening, each part of the day a
 * soft card with its free count (after the owner's reference, 28 Nov 2026). Taken times stay in place, struck
 * through, so the shape of the day does not jump. One choice, as radios: arrow keys move.
 */
export function TimeSlots({
  slots,
  value,
  defaultValue,
  onValueChange,
  ...words
}: GroupWords & {
  slots: readonly Slot[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (time: string) => void;
}): ReactNode {
  const ids = useGroupIds(words);
  return (
    <GroupShell words={words} ids={ids}>
      <RadioGroup
        {...ids.aria}
        value={value}
        defaultValue={defaultValue}
        onValueChange={(v) => onValueChange?.(String(v))}
        className="flex flex-col gap-2.5 in-data-[density=desk]:gap-2"
      >
        {PARTS.map((part, i) => {
          const from = i === 0 ? 0 : (PARTS[i - 1]?.until ?? 0);
          const here = slots.filter((s) => {
            const h = Number(s.time.slice(0, 2));
            return h >= from && h < part.until;
          });
          if (!here.length) return null;
          return (
            <div
              key={part.label}
              className="bg-pw-surface-2 flex flex-col gap-2.5 rounded-[16px] p-3 in-data-[density=desk]:gap-2 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:p-2.5"
            >
              <span
                aria-hidden
                className="flex items-baseline justify-between gap-3 px-1 text-[0.9375rem] in-data-[density=desk]:text-[0.8125rem]"
              >
                <span className="text-pw-ink font-semibold">{part.label}</span>
                <span className="text-pw-ink-3 text-[0.8125rem] in-data-[density=desk]:text-xs">
                  {here.filter((x) => !x.taken).length} free
                </span>
              </span>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2 in-data-[density=desk]:grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] in-data-[density=desk]:gap-1.5">
                {here.map((s) => (
                  <Radio.Root
                    key={s.time}
                    value={s.time}
                    disabled={s.taken}
                    aria-label={`${slotLabel(s.time)}${s.taken ? ", taken" : ""}`}
                    className={cn(
                      "border-pw-line bg-pw-surface text-pw-ink relative inline-flex min-h-12 cursor-pointer items-center justify-center rounded-[12px] border text-[0.9375rem] font-semibold tabular-nums",
                      "in-data-[density=desk]:min-h-9 in-data-[density=desk]:rounded-[10px] in-data-[density=desk]:text-[0.8125rem]",
                      "data-[checked]:bg-pw-act data-[checked]:border-pw-act data-[checked]:text-pw-on-act",
                      "data-[disabled]:text-pw-ink-4 data-[disabled]:cursor-not-allowed data-[disabled]:border-transparent data-[disabled]:bg-transparent data-[disabled]:line-through data-[disabled]:after:hidden",
                      FOCUS,
                      PRESS,
                      STATE,
                    )}
                  >
                    {slotLabel(s.time)}
                  </Radio.Root>
                ))}
              </div>
            </div>
          );
        })}
      </RadioGroup>
    </GroupShell>
  );
}

// ─── WeeklyHours ────────────────────────────────────────────────────────────────────────────────────

export type DayId = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export interface HoursRange {
  /** "08:00", 24-hour. */
  from: string;
  to: string;
}
/**
 * Hour boxes in a tight row: smaller side padding and type, so "12:30 pm" fits beside "to" on a phone; on the
 * narrowest phones (a row under 18rem) the boxes drop their chevron, and still open on a tap.
 */
const TIGHT =
  "gap-1 px-3 text-[0.9375rem] in-data-[density=desk]:px-2.5 @max-[18rem]:[&>span:last-child]:hidden";

/** A day with no ranges is closed. */
export type WeekHours = Partial<Record<DayId, HoursRange[]>>;

export const DAYS: readonly (readonly [DayId, string])[] = [
  ["mon", "Monday"],
  ["tue", "Tuesday"],
  ["wed", "Wednesday"],
  ["thu", "Thursday"],
  ["fri", "Friday"],
  ["sat", "Saturday"],
  ["sun", "Sunday"],
];

/** Every time from `start` to `end`, `step` minutes apart: "06:00", "06:30" … */
export function timesBetween(start: string, end: string, step: number): string[] {
  const toMin = (t: string) => {
    const [h = 0, m = 0] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const out: string[] = [];
  for (let t = toMin(start); t <= toMin(end); t += step)
    out.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
  return out;
}

/** What is wrong with a day's ranges, in words, or null: each must end after it starts, and none may overlap. */
export function checkHours(ranges: readonly HoursRange[]): string | null {
  if (ranges.some((r) => r.to <= r.from)) return "Closing time must be after opening time.";
  const sorted = [...ranges].sort((a, b) => a.from.localeCompare(b.from));
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const next = sorted[i];
    if (prev && next && next.from < prev.to)
      return "These hours overlap. Change one so they do not.";
  }
  return null;
}

/**
 * The hours a clinic is open, day by day (after the owner's reference, 28 Nov 2026): each day a soft row with a
 * switch; turning a day on opens it to its hours, which can be split ("8:00 am to 12:30 pm, 2:00 pm to 5:00 pm"),
 * and copied to every day. A closed day says "Closed". The row opens on the expo-out curve; nothing else moves.
 */
export function WeeklyHours({
  value,
  defaultValue,
  onValueChange,
  days = DAYS,
  start = "06:00",
  end = "22:00",
  step = 30,
  ...words
}: GroupWords & {
  value?: WeekHours;
  defaultValue?: WeekHours;
  onValueChange?: (week: WeekHours) => void;
  /** Which days to show, in order. */
  days?: readonly (readonly [DayId, string])[];
  /** The earliest and latest times offered, and the step between them in minutes. */
  start?: string;
  end?: string;
  step?: number;
}) {
  const ids = useGroupIds(words);
  const [inner, setInner] = useState<WeekHours>(defaultValue ?? {});
  const week = value ?? inner;
  const remembered = useRef<WeekHours>({});
  const options = timesBetween(start, end, step).map((t) => ({ value: t, label: slotLabel(t) }));
  const set = (next: WeekHours) => {
    setInner(next);
    onValueChange?.(next);
  };
  const setDay = (id: DayId, ranges: HoursRange[]) => set({ ...week, [id]: ranges });
  return (
    <GroupShell words={words} ids={ids}>
      <div
        role="group"
        {...ids.aria}
        className="flex flex-col gap-2 in-data-[density=desk]:gap-1.5"
      >
        {days.map(([id, name]) => {
          const ranges = week[id] ?? [];
          const on = ranges.length > 0;
          const problem = on ? checkHours(ranges) : null;
          return (
            <div
              key={id}
              className="bg-pw-surface-2 rounded-[16px] px-4 in-data-[density=desk]:rounded-[12px] in-data-[density=desk]:px-3"
            >
              <Switch
                label={<span className="font-semibold">{name}</span>}
                // An open day shows its hours as controls just below, so only a closed day needs words here.
                description={on ? undefined : "Closed"}
                checked={on}
                onCheckedChange={(c) => {
                  if (!c) remembered.current[id] = ranges;
                  setDay(id, c ? (remembered.current[id] ?? [{ from: "08:00", to: "17:00" }]) : []);
                }}
              />
              <div
                className={cn(
                  "ease-expo-out grid transition-[grid-template-rows] duration-250 motion-reduce:transition-none",
                  on ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <div className="min-h-0 overflow-hidden">
                  {on ? (
                    <div className="flex flex-col gap-2 pt-1 pb-3 in-data-[density=desk]:pb-2.5">
                      {ranges.map((r, i) => (
                        <div
                          key={i}
                          className="@container grid grid-cols-[minmax(0,9.5rem)_auto_minmax(0,9.5rem)_2.25rem] items-center gap-1.5 in-data-[density=desk]:grid-cols-[minmax(0,8rem)_auto_minmax(0,8rem)_2rem]"
                        >
                          <Select
                            width="s"
                            className={TIGHT}
                            options={options}
                            value={r.from}
                            onValueChange={(v) =>
                              v &&
                              setDay(
                                id,
                                ranges.map((x, j) => (j === i ? { ...x, from: v } : x)),
                              )
                            }
                          />
                          <span className="text-pw-ink-2 text-[0.9375rem] in-data-[density=desk]:text-sm">
                            to
                          </span>
                          <Select
                            width="s"
                            className={TIGHT}
                            options={options}
                            value={r.to}
                            onValueChange={(v) =>
                              v &&
                              setDay(
                                id,
                                ranges.map((x, j) => (j === i ? { ...x, to: v } : x)),
                              )
                            }
                          />
                          {ranges.length > 1 ? (
                            <IconButton
                              tone="quiet"
                              className="size-9 in-data-[density=desk]:size-8"
                              label={`Remove ${name}'s hours ${slotLabel(r.from)} to ${slotLabel(r.to)}`}
                              icon={<XIcon />}
                              onClick={() =>
                                setDay(
                                  id,
                                  ranges.filter((_, j) => j !== i),
                                )
                              }
                            />
                          ) : null}
                        </div>
                      ))}
                      {problem ? (
                        <p role="alert" className={cn(ERROR, "m-0")}>
                          <CircleAlertIcon
                            {...ICON}
                            strokeWidth={2.2}
                            className="mt-px size-4 shrink-0"
                          />
                          <span>
                            <span className="sr-only">Error: </span>
                            {problem}
                          </span>
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-1">
                        <Button
                          tone="quiet"
                          size="s"
                          onClick={() => {
                            const last = ranges[ranges.length - 1];
                            const from = last ? last.to : "08:00";
                            const at = options.findIndex((o) => o.value === from);
                            const to = options[Math.min(at + 2, options.length - 1)]?.value ?? from;
                            setDay(id, [...ranges, { from, to }]);
                          }}
                        >
                          <PlusIcon {...ICON} />
                          Add hours
                        </Button>
                        <Button
                          tone="quiet"
                          size="s"
                          onClick={() =>
                            set(
                              Object.fromEntries(
                                days.map(([d]) => [d, ranges.map((x) => ({ ...x }))]),
                              ),
                            )
                          }
                        >
                          <CopyIcon {...ICON} />
                          Copy to every day
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </GroupShell>
  );
}
