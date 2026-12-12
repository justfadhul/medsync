/**
 * The desks' field kit (the lab canvas's "Fields, picks and empty states"): a typed 24-hour time that says back
 * what it read ("0810 → 08:10") with quick time chips and an inline error, a few choices as chips rather than a
 * dropdown, a value whose unit is fixed by the test and shown with a lock, an empty state that says why it is
 * empty and what happens next, and the scan-or-search palette (groups, Ctrl Enter for the second action, a
 * scanned label opening its record at once). Nothing here knows about the lab or pharmacy.
 */
import type { Command } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LockIcon } from "lucide-react";

import { Chip, cx, ICON, Input, Kbd, NUM, SearchField } from "@/components/tether-kit";

/* ─── Time, typed ─────────────────────────────────────────────────────────────────────────────────── */

/** Read a typed clock time: "0810", "810", "8.10", "8:10" and "08:10" all read 08:10. Always 24-hour. */
export function parseTime(raw: string): string | null {
  const t = raw.trim().replace(/[.h ]/g, ":");
  const m = /^(\d{1,2}):?(\d{2})$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export interface TimePick {
  label: string;
  /** The time the pick sets, HH:MM. */
  value: string;
}

/**
 * A clock time typed as the person says it, in place of the browser's "--:--" mask. Under it, what was read
 * ("→ 08:10"), or the error in words. Quick chips set the common times in one press.
 */
export function TimeTyped({
  label,
  value,
  onChange,
  picks,
  day,
  error,
  hint = "Type 0810, 8.10 or 8:10. Always 24-hour.",
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  picks?: readonly TimePick[];
  /** The day the time belongs to, said before it: "Fri 16 Oct". */
  day?: string;
  /** Why the time cannot stand ("Ends before it started (08:10)"). */
  error?: string;
  hint?: string;
  optional?: boolean;
}) {
  const read = parseTime(value);
  const wrong = value.trim() !== "" && !read ? "Not a time. Type hours then minutes." : undefined;
  const err = wrong ?? (read ? error : undefined);
  const id = `t-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-cap text-tk-ink-2 font-medium">
        {label}
        {optional ? <span className="text-tk-ink-3 font-normal"> (optional)</span> : null}
      </label>
      <span className="flex flex-wrap items-center gap-1.5">
        {day ? <span className="text-ui text-tk-ink-2">{day}</span> : null}
        <Input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="hh:mm"
          value={value}
          aria-invalid={err ? true : undefined}
          aria-describedby={`${id}-note`}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => read && read !== value && onChange(read)}
          className={cx("w-24", NUM)}
        />
        {read && read !== value.trim() ? (
          <span className={cx("text-ui text-tk-ink", NUM)}>
            <span aria-hidden className="text-tk-ink-3">
              →{" "}
            </span>
            {read}
          </span>
        ) : null}
        {picks?.length ? (
          <span role="group" aria-label={`${label}: quick times`} className="flex flex-wrap gap-1">
            {picks.map((p) => (
              <Chip key={p.label} selected={read === p.value} onClick={() => onChange(p.value)}>
                {p.label}
              </Chip>
            ))}
          </span>
        ) : null}
      </span>
      <span
        id={`${id}-note`}
        className={cx("text-cap", err ? "text-tk-ink font-medium" : "text-tk-ink-3")}
      >
        {err ?? hint}
      </span>
    </div>
  );
}

/** Minutes since midnight of an HH:MM time, for "ends before it started". */
export const minsOf = (t: string | null) =>
  t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null;
/** HH:MM some minutes before another. */
export const before = (t: string, mins: number) => {
  const m = (minsOf(t)! - mins + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** The usual quick times: now, 15 minutes ago, an hour ago. */
export const quickTimes = (now: string): TimePick[] => [
  { label: "Now", value: now },
  { label: "15 min ago", value: before(now, 15) },
  { label: "1 h ago", value: before(now, 60) },
];

/* ─── Few choices: chips ──────────────────────────────────────────────────────────────────────────── */

/** One choice from a handful, shown all at once as chips (no dropdown for four words). */
export function ChipPick<V extends string>({
  label,
  value,
  onChange,
  options,
  note,
}: {
  label: string;
  value: V | "";
  onChange: (v: V) => void;
  options: readonly { value: V; label: string; disabledReason?: string }[];
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
      <span role="group" aria-label={label} className="flex flex-wrap gap-1">
        {options.map((o) => (
          <Chip
            key={o.value}
            selected={value === o.value}
            disabledReason={o.disabledReason}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </Chip>
        ))}
      </span>
      {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
    </div>
  );
}

/* ─── A value whose unit the test fixes ───────────────────────────────────────────────────────────── */

/** A result box with the unit inside its edge and a lock: the unit is the test's, never chosen here. */
export function LockedUnit({
  label,
  value,
  onChange,
  unit,
  error,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  error?: string;
  className?: string;
}) {
  return (
    <Input
      aria-label={`${label}, in ${unit}`}
      aria-invalid={error ? true : undefined}
      title={error}
      inputMode="decimal"
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      unit={unit || "no unit"}
      trail={
        <LockIcon
          {...ICON}
          aria-label="Unit fixed by the test"
          className="text-tk-ink-3 mr-1.5 size-3"
        />
      }
      className={cx("w-36", NUM, className)}
    />
  );
}

/* ─── Empty states ────────────────────────────────────────────────────────────────────────────────── */

/** Every empty state says why it is empty and what happens next, with the action if this person may take it. */
export function Empty({ title, why, action }: { title: string; why: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5 px-4 py-5">
      <span className="text-ui text-tk-ink font-medium">{title}</span>
      <span className="text-cap text-tk-ink-3 max-w-prose">{why}</span>
      {action}
    </div>
  );
}

/* ─── Scan or search ──────────────────────────────────────────────────────────────────────────────── */

export interface DeskCommand extends Command {
  /** What Ctrl Enter does on this row (receive a specimen), and the word for it. */
  alt?: { id: string; label: string };
}

/**
 * The palette a desk opens with Ctrl K or its search button. Results come in their groups, in the order given
 * (Specimens, Do, Go to); arrows move, Enter opens, Ctrl Enter runs the row's second action. A query that is a
 * whole record number (a scanned label) opens that record at once.
 */
export function DeskPalette({
  open,
  onClose,
  commands,
  onRun,
  placeholder,
  empty,
  match,
  foot,
}: {
  open: boolean;
  onClose: () => void;
  commands: readonly DeskCommand[];
  onRun: (id: string) => void;
  placeholder: string;
  empty: string;
  /** The command a whole scanned label opens, or null. */
  match?: (q: string) => string | null;
  /** The last words of the key line: "A scanned label opens its specimen at once". */
  foot?: string;
}) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const found = useMemo(() => {
    const k = q.trim().toLowerCase();
    const hit = commands.filter((c) =>
      `${c.label} ${c.group} ${c.hint ?? ""}`.toLowerCase().includes(k),
    );
    const groups = [...new Set(hit.map((c) => c.group))];
    return groups.flatMap((g) => hit.filter((c) => c.group === g).slice(0, k ? 8 : 4));
  }, [commands, q]);
  const shut = () => {
    setQ("");
    setAt(0);
    onClose();
  };
  const run = (id: string) => {
    shut();
    onRun(id);
  };
  const hasAlt = found.some((c) => c.alt);
  return (
    <dialog
      ref={ref}
      onClose={shut}
      aria-label={placeholder}
      className="rounded-panel border-tk-line bg-tk-surface text-tk-ink shadow-tk-float backdrop:bg-tk-scrim m-auto w-[calc(100%-2rem)] max-w-xl overflow-hidden border p-0"
    >
      {open ? (
        <div className="flex flex-col">
          <SearchField
            bare
            clearable={false}
            autoFocus
            label={placeholder}
            placeholder={placeholder}
            shortcut="Esc"
            value={q}
            onChange={(v) => {
              const id = match?.(v);
              if (id) return run(id);
              setQ(v);
              setAt(0);
            }}
            onKeyDown={(e) => {
              const c = found[at];
              if (e.key === "ArrowDown") setAt((a) => Math.min(found.length - 1, a + 1));
              else if (e.key === "ArrowUp") setAt((a) => Math.max(0, a - 1));
              else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && c?.alt) run(c.alt.id);
              else if (e.key === "Enter" && c) run(c.id);
              else return;
              e.preventDefault();
            }}
            className="border-tk-line h-10 border-b px-3"
          />
          <ul
            role="listbox"
            aria-label={placeholder}
            className="m-0 flex max-h-80 list-none flex-col overflow-y-auto p-1"
          >
            {found.length ? (
              found.map((c, i) => (
                <li key={c.id} role="option" aria-selected={i === at} className="flex flex-col">
                  {i === 0 || found[i - 1]!.group !== c.group ? (
                    <span className="text-cap text-tk-ink-3 px-2 pt-2 pb-1 font-medium">
                      {c.group}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => run(c.id)}
                    onMouseEnter={() => setAt(i)}
                    className={cx(
                      "rounded-ctl text-ui flex min-h-9 w-full items-center gap-2 px-2 text-left",
                      i === at ? "bg-tk-accent-tint text-tk-ink" : "text-tk-ink-2",
                    )}
                  >
                    <span className="min-w-0 flex-1">{c.label}</span>
                    {c.hint ? (
                      <span className="text-cap text-tk-ink-3 hidden sm:inline">{c.hint}</span>
                    ) : null}
                    {c.alt && i === at ? (
                      <span className="text-cap text-tk-ink-3 hidden items-center gap-1 sm:inline-flex">
                        {c.alt.label} <Kbd>Ctrl ↵</Kbd>
                      </span>
                    ) : null}
                  </button>
                </li>
              ))
            ) : (
              <li className="text-ui text-tk-ink-3 px-2 py-3">{empty}</li>
            )}
          </ul>
          <p className="text-cap text-tk-ink-3 border-tk-line m-0 flex flex-wrap items-center gap-x-3 gap-y-1 border-t px-3 py-2">
            <span>
              <Kbd>↑↓</Kbd> move
            </span>
            <span>
              <Kbd>↵</Kbd> open
            </span>
            {hasAlt ? (
              <span>
                <Kbd>Ctrl ↵</Kbd> {found.find((c) => c.alt)!.alt!.label.toLowerCase()}
              </span>
            ) : null}
            {foot ? <span>{foot}</span> : null}
          </p>
        </div>
      ) : null}
    </dialog>
  );
}
