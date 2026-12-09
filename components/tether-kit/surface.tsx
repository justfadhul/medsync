"use client";

import type { Hue } from "./tag";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon, XIcon } from "lucide-react";

import { IconButton } from "./button";
import { cx, EASE, FOCUS, ICON, LABEL, NUM, roveKeys } from "./core";
import { Count, HUE_FILL } from "./tag";

/** A surface: white, a hairline edge, no shadow. Shadows are for things that float (rule E1). */
export function Card({
  children,
  className,
  flush,
  loading,
}: {
  children?: ReactNode;
  className?: string;
  flush?: boolean;
  /** Set while the card's content is being fetched: the words to read out. Bars take the content's place. */
  loading?: string;
}) {
  return (
    <section
      aria-busy={loading ? true : undefined}
      className={cx(
        "rounded-card border-tk-line bg-tk-surface min-w-0 border",
        (!flush || loading) && "p-3",
        className,
      )}
    >
      {loading ? <Bars label={loading} widths={["w-4/12", "w-10/12", "w-7/12"]} /> : children}
    </section>
  );
}

/** Grey bars where content will be, with a name. Still under reduced motion. (`Skeleton` is the general part.) */
function Bars({ label, widths }: { label: string; widths: readonly string[] }) {
  return (
    <span
      role="status"
      aria-label={label}
      className="flex animate-pulse flex-col gap-2 motion-reduce:animate-none"
    >
      {widths.map((w, i) => (
        <span key={i} className={cx("rounded-mark bg-tk-hover h-3", w)} />
      ))}
    </span>
  );
}

/** The header row of a card or panel: icon, title, a count, then actions pushed right. */
export function CardHead({
  icon,
  title,
  count,
  aside,
  children,
}: {
  icon?: ReactNode;
  title: string;
  count?: number | string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="border-tk-line flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-1">
      {icon ? (
        <span className="rounded-ctl bg-tk-place-tint text-tk-place-text inline-flex size-6 shrink-0 items-center justify-center">
          {icon}
        </span>
      ) : null}
      <h3 className="text-ui text-tk-ink m-0 font-semibold">{title}</h3>
      {count != null ? <Count>{count}</Count> : null}
      {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
      {children ? (
        <span className="ml-auto flex flex-wrap items-center gap-1">{children}</span>
      ) : null}
    </header>
  );
}

/** A record's fields as rows: icon, label, value. The label column is fixed so values line up down the card. */
export interface Prop {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
}
export function Props({ items, className }: { items: readonly Prop[]; className?: string }) {
  return (
    <dl
      className={cx("text-ui m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1", className)}
    >
      {items.map((p) => (
        <div key={p.label} className="col-span-2 grid grid-cols-subgrid items-baseline">
          <dt className="text-tk-ink-3 flex items-center gap-1.5">
            {p.icon}
            {p.label}
          </dt>
          <dd className="text-tk-ink m-0 min-w-0">{p.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabs<V extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: readonly { value: V; label: string; count?: number }[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={(e) => roveKeys(e, '[role="tab"]', "x")?.click()}
      className="border-tk-line flex gap-3 overflow-x-auto border-b px-3"
    >
      {tabs.map((t, i) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          tabIndex={t.value === value || (i === 0 && !tabs.some((x) => x.value === value)) ? 0 : -1}
          onClick={() => onChange(t.value)}
          className={cx(
            "text-ui -mb-px inline-flex h-8 shrink-0 items-center gap-1.5 border-b-2 font-medium",
            FOCUS,
            EASE,
            t.value === value
              ? "border-tk-accent text-tk-ink"
              : "text-tk-ink-3 hover:text-tk-ink border-transparent",
          )}
        >
          {t.label}
          {t.count != null ? <Count>{t.count}</Count> : null}
        </button>
      ))}
    </div>
  );
}

/**
 * Initials in a cool tint. Colour means role and only role (rule C6): pass `hue` (nurses sky, doctors violet) and
 * say the roles in words nearby. Without it the avatar is slate, so a colour never comes from a name alone.
 */
export function Avatar({
  name,
  size = "m",
  hue,
  photo,
}: {
  name: string;
  size?: "s" | "m" | "l";
  hue?: Hue;
  /** The person's photo on file. Without one, or if it fails to load, their initials stand in; never a stock face. */
  photo?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = photo && failed !== photo ? photo : undefined;
  const words = name
    .replace(/[^\p{L}\s-]/gu, "")
    .split(/\s+/)
    .filter(Boolean);
  const initials = (
    (words[0]?.[0] ?? "") + (words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "")
  ).toUpperCase();
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        size === "s" ? "text-micro size-5" : size === "m" ? "text-micro size-6" : "text-ui size-9",
        src ? "bg-tk-sunk overflow-hidden" : HUE_FILL[hue ?? "slate"],
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a kit part, not tied to next/image
        <img src={src} alt="" onError={() => setFailed(src)} className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

/** Nothing to show, said plainly, with the one next step when there is one. */
export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
  /** A plain icon for the kind of thing that is missing, in a sunk tile. Decoration: the title carries the meaning. */
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-card border-tk-line-strong flex flex-col items-start gap-1 border border-dashed p-3">
      {icon ? (
        <span
          aria-hidden
          className="rounded-ctl bg-tk-sunk text-tk-ink-3 mb-1 inline-flex size-7 items-center justify-center"
        >
          {icon}
        </span>
      ) : null}
      <p className="text-ui text-tk-ink m-0 font-medium">{title}</p>
      {body ? <p className="text-cap text-tk-ink-3 m-0">{body}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

/**
 * An operational figure. The change is an arrow, a number and a word in ink: never green or red, because a count
 * of visits is not a patient's health (rule C1). Clinical readings use VitalTile.
 */
export function Stat({
  label,
  value,
  unit,
  change,
  note,
  loading,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  change?: { dir: "up" | "down" | "flat"; text: string };
  note?: string;
  /** Set while the figure is being fetched: the words to read out. The label stays; a bar holds the figure's place. */
  loading?: string;
}) {
  if (loading)
    return (
      <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
        <span className={LABEL}>{label}</span>
        <span
          role="status"
          aria-label={loading}
          className="flex h-7 animate-pulse items-center motion-reduce:animate-none"
        >
          <span className="rounded-mark bg-tk-hover h-5 w-16" />
        </span>
      </div>
    );
  const Arrow =
    change?.dir === "up"
      ? ArrowUpRightIcon
      : change?.dir === "down"
        ? ArrowDownRightIcon
        : ArrowRightIcon;
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2">
      <span className={LABEL}>{label}</span>
      <span className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{value}</span>
        {unit ? <span className="text-cap text-tk-ink-3">{unit}</span> : null}
        {change ? (
          <span
            className={cx(
              "text-cap text-tk-ink-2 inline-flex items-center gap-0.5 font-medium",
              NUM,
            )}
          >
            <Arrow {...ICON} className="size-3" />
            {change.text}
          </span>
        ) : null}
      </span>
      {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
    </div>
  );
}

/** A row of figures split by hairlines, as one card. */
export function StatRow({ children }: { children: ReactNode }) {
  return (
    <Card
      flush
      className="divide-tk-line grid grid-cols-2 @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none @2xl:divide-x"
    >
      {children}
    </Card>
  );
}

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Wide for sections side by side; medium for a short form. */
  size?: "medium" | "wide";
  /** The actions, right-aligned: the one primary last. */
  actions?: ReactNode;
  children: ReactNode;
  /** Draws the panel in the page, not as a pop-up: for documentation and screenshots. */
  inline?: boolean;
  /** Closes only by its actions: no close button, and Esc does nothing. For a consequence that must be answered. */
  strict?: boolean;
  /** The close button's name, for a screen in another language. */
  closeLabel?: string;
}

/** A centred landscape dialog on the native `<dialog>`: focus is trapped and Esc closes it. Nothing slides from an edge. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  size = "medium",
  actions,
  children,
  inline,
  strict,
  closeLabel = "Close",
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  /* Focus goes back to whatever opened the dialog, in every browser, if it is still on the page. */
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || inline) return;
    if (open && !d.open) {
      opener.current = document.activeElement as HTMLElement | null;
      d.showModal();
    }
    if (!open && d.open) {
      d.close();
      if (opener.current?.isConnected) opener.current.focus();
      opener.current = null;
    }
  }, [open, inline]);
  const panel = (
    <div className="flex max-h-[85dvh] flex-col">
      <header className="border-tk-line flex items-start gap-3 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-title text-tk-ink m-0 font-semibold">
            {title}
          </h2>
          {description ? (
            <p id={`${titleId}-d`} className="text-ui text-tk-ink-3 m-0">
              {description}
            </p>
          ) : null}
        </div>
        {strict ? null : (
          <IconButton label={closeLabel} onClick={onClose}>
            <XIcon {...ICON} className="size-3.5" />
          </IconButton>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
      {actions ? (
        <footer className="border-tk-line bg-tk-sunk flex flex-wrap justify-end gap-2 border-t px-4 py-2">
          {actions}
        </footer>
      ) : null}
    </div>
  );
  const shell = cx(
    "w-full rounded-panel border border-tk-line bg-tk-surface p-0 text-tk-ink shadow-tk-float",
    size === "wide" ? "max-w-4xl" : "max-w-xl",
  );
  if (inline)
    return (
      <div role="group" aria-label={title} className={cx(shell, "overflow-hidden")}>
        {panel}
      </div>
    );
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? `${titleId}-d` : undefined}
      onClose={onClose}
      onCancel={strict ? (e) => e.preventDefault() : undefined}
      className={cx(shell, "backdrop:bg-tk-scrim m-auto overflow-hidden")}
    >
      {open ? panel : null}
    </dialog>
  );
}
