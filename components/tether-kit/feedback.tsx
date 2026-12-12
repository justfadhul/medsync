"use client";

import type { ReactNode } from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  CheckIcon,
  CircleAlertIcon,
  CloudOffIcon,
  CloudUploadIcon,
  InfoIcon,
  LoaderCircleIcon,
  XIcon,
} from "lucide-react";

import { Button } from "./button";
import { cx, FOCUS, ICON } from "./core";
import { Dialog } from "./surface";

/** A hint on hover and focus. Never the only place a fact lives (rule X3): it repeats or explains, it does not inform. */
export function Tooltip({
  text,
  children,
}: {
  text: string;
  children: (props: { "aria-describedby": string }) => ReactNode;
}) {
  const id = useId();
  /* Esc puts the hint away without moving focus; it comes back when the pointer or focus leaves and returns. */
  const [away, setAway] = useState(false);
  return (
    <span
      className="group/tip relative inline-flex"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !away) setAway(true);
      }}
      onMouseLeave={() => setAway(false)}
      onBlur={() => setAway(false)}
    >
      {children({ "aria-describedby": id })}
      <span
        id={id}
        role="tooltip"
        className={cx(
          "rounded-ctl bg-tk-act text-cap text-tk-on-act absolute bottom-full left-1/2 z-30 mb-1 w-max max-w-56 -translate-x-1/2 px-1.5 py-0.5 opacity-0",
          /* The hint stays while the pointer is on it: an unseen strip bridges the gap to its trigger. */
          "invisible before:absolute before:inset-x-0 before:top-full before:h-1",
          !away &&
            "group-focus-within/tip:visible group-focus-within/tip:opacity-100 group-hover/tip:visible group-hover/tip:opacity-100",
        )}
      >
        {text}
      </span>
    </span>
  );
}

export interface PopoverProps {
  label: string;
  align?: "start" | "end";
  /** The button that opens it; spread `props` onto it. */
  trigger: (props: {
    "aria-expanded": boolean;
    "aria-haspopup": "dialog";
    onClick: () => void;
  }) => ReactNode;
  children: (close: () => void) => ReactNode;
  /** Draws it open and in place, for documentation. */
  defaultOpen?: boolean;
}

/** A small panel anchored to its trigger. Closes on Esc and on a press outside. */
export function Popover({
  label,
  align = "start",
  trigger,
  children,
  defaultOpen = false,
}: PopoverProps) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useRef<HTMLSpanElement>(null);
  /* Opened by a press (not drawn open for documentation): focus goes into the panel, and back to the button
     when it closes by Esc or by choosing. A press elsewhere leaves focus where the press put it. */
  const [byPress, setByPress] = useState(false);
  const [backs, setBacks] = useState(0);
  const shut = useCallback(() => {
    setOpen(false);
    setBacks((n) => n + 1);
  }, []);
  useEffect(() => {
    if (backs && byPress)
      ref.current?.querySelector<HTMLElement>("[aria-haspopup],button,[tabindex]")?.focus();
  }, [backs, byPress]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") shut();
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, shut]);
  /* Anchored to its trigger, but never off the screen: a panel that would cross an edge is nudged back in. */
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    el.style.translate = "";
    const r = el.getBoundingClientRect();
    const W = document.documentElement.clientWidth;
    const dx = r.left < 8 ? 8 - r.left : r.right > W - 8 ? W - 8 - r.right : 0;
    if (dx) el.style.translate = `${dx}px 0`;
    if (byPress && !el.contains(document.activeElement)) el.focus();
  }, [open, byPress]);
  return (
    <span ref={ref} className="relative inline-flex">
      {trigger({
        "aria-expanded": open,
        "aria-haspopup": "dialog",
        onClick: () => {
          setByPress(true);
          setOpen((o) => !o);
        },
      })}
      {open ? (
        <div
          ref={panel}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          className={cx(
            "rounded-card border-tk-line bg-tk-surface shadow-tk-float absolute top-full z-30 mt-1 min-w-48 border p-1",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {children(shut)}
        </div>
      ) : null}
    </span>
  );
}

export interface Toast {
  id: number;
  text: string;
  /** One way back, never a next step: "Undo". Pressing it runs `onAct` and closes the toast. */
  action?: { label: string; onAct: () => void };
  /** Set while it fades out; leaving takes 150 ms, quicker than the 250 ms arrival. */
  leaving?: boolean;
}
/**
 * Holds the toasts. `push("Sent to pharmacy")` shows one for four seconds. With an action
 * (`push("Moved to Ward 2", { label: "Undo", onAct })`) it stays for ten, so there is time to reach the button.
 */
export function useToasts() {
  const [items, setItems] = useState<Toast[]>([]);
  const next = useRef(1);
  const dismiss = (id: number) => {
    setItems((x) => x.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 150);
  };
  const push = (text: string, action?: Toast["action"]) => {
    const id = next.current++;
    setItems((x) => [...x, { id, text, action }]);
    setTimeout(() => dismiss(id), action ? 10000 : 4000);
  };
  return { items, push, dismiss };
}
/**
 * "Saved", "Sent to pharmacy". A toast confirms; it never carries something that needs action (use a Banner).
 * The one action it may offer is a way back ("Undo"), and only for something that can truly be undone.
 */
export function ToastRegion({
  items,
  onDismiss,
  inline,
  dismissLabel = "Dismiss",
}: {
  items: readonly Toast[];
  onDismiss: (id: number) => void;
  inline?: boolean;
  dismissLabel?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        "z-40 flex flex-col gap-1",
        inline ? "items-start" : "fixed right-4 bottom-4 items-end",
      )}
    >
      {items.map((t) => (
        <div
          key={t.id}
          className={cx(
            "rounded-ctl bg-tk-act text-ui text-tk-on-act shadow-tk-float flex items-center gap-2 py-1 pr-1 pl-2.5 motion-reduce:animate-none",
            t.leaving ? "animate-tk-out pointer-events-none" : "animate-tk-rise",
          )}
        >
          <CheckIcon {...ICON} className="size-3.5" />
          {t.text}
          {t.action ? (
            <button
              type="button"
              onClick={() => {
                t.action!.onAct();
                onDismiss(t.id);
              }}
              className="rounded-mark px-1 font-semibold underline underline-offset-2 outline-none hover:no-underline focus-visible:outline-2 focus-visible:outline-current"
            >
              {t.action.label}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={dismissLabel}
            onClick={() => onDismiss(t.id)}
            className="rounded-mark inline-flex size-6 items-center justify-center opacity-70 outline-none hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-current"
          >
            <XIcon {...ICON} className="size-3" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** A message across a page or card: offline, read-only, a draft, a sample. In ink and the accent; never a health colour. */
export function Banner({
  tone = "plain",
  title,
  children,
  action,
  icon,
  onDismiss,
  dismissLabel = "Dismiss",
}: {
  tone?: "plain" | "accent";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Replaces the information mark: a cloud for offline, a lock for read-only. Decoration; the title says it. */
  icon?: ReactNode;
  /** Gives the banner a close button. Leave it off for a state that still holds (offline, read-only). */
  onDismiss?: () => void;
  dismissLabel?: string;
}) {
  return (
    <div
      role="note"
      className={cx(
        "rounded-card flex flex-wrap items-center gap-x-3 gap-y-1 border px-3 py-2",
        tone === "accent" ? "border-tk-accent-line bg-tk-accent-tint" : "border-tk-line bg-tk-sunk",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "inline-flex shrink-0 [&>svg]:size-3.5",
          tone === "accent" ? "text-tk-accent" : "text-tk-ink-3",
        )}
      >
        {icon ?? <InfoIcon {...ICON} />}
      </span>
      <span className="text-ui text-tk-ink-2 min-w-0 flex-1">
        <span className="text-tk-ink font-semibold">{title}</span>
        {children ? <> {children}</> : null}
      </span>
      {action}
      {onDismiss ? (
        <button
          type="button"
          aria-label={dismissLabel}
          title={dismissLabel}
          onClick={onDismiss}
          className={cx(
            "rounded-ctl text-tk-ink-3 hover:bg-tk-hover hover:text-tk-ink inline-flex size-6 shrink-0 items-center justify-center pointer-coarse:min-h-10 pointer-coarse:min-w-10",
            FOCUS,
          )}
        >
          <XIcon {...ICON} className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/** Confirm a consequence in words. It closes only by its two buttons; the verbs say what will happen (rules A5, C7). */
export function ConfirmDialog({
  open,
  title,
  body,
  confirm,
  cancel,
  onConfirm,
  onCancel,
  inline,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onCancel: () => void;
  inline?: boolean;
}) {
  return (
    <Dialog
      strict
      inline={inline}
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <Button tone="ghost" onClick={onCancel}>
            {cancel}
          </Button>
          <Button tone="primary" onClick={onConfirm}>
            {confirm}
          </Button>
        </>
      }
    >
      <div className="text-body text-tk-ink-2">{body}</div>
    </Dialog>
  );
}

/**
 * The shape of what is coming: grey bars where the content will be. Still under reduced motion. `shape` matches
 * what is loading so nothing jumps when it lands: `lines` for text, `rows` for a list or table (a mark, two
 * lines, a value), `card` for a stat or summary card.
 */
export function Skeleton({
  lines = 3,
  label = "Loading",
  shape = "lines",
}: {
  lines?: number;
  label?: string;
  shape?: "lines" | "rows" | "card";
}) {
  const widths = ["w-11/12", "w-8/12", "w-10/12", "w-6/12"];
  const bar = "rounded-mark bg-tk-hover";
  return (
    <div
      role="status"
      aria-label={label}
      className={cx(
        "flex animate-pulse flex-col motion-reduce:animate-none",
        shape === "rows" ? "divide-tk-line divide-y" : "gap-2",
        shape === "card" && "rounded-card border-tk-line border p-3",
      )}
    >
      {shape === "card" ? (
        <>
          <span className={cx(bar, "h-3 w-4/12")} />
          <span className={cx(bar, "h-6 w-6/12")} />
          <span className={cx(bar, "h-3 w-8/12")} />
        </>
      ) : (
        Array.from({ length: lines }, (_, i) =>
          shape === "rows" ? (
            <span key={i} className="flex h-8 items-center gap-2 px-3">
              <span className={cx(bar, "size-4 shrink-0")} />
              <span className={cx(bar, "h-3", i % 2 ? "w-4/12" : "w-6/12")} />
              <span className={cx(bar, "ml-auto h-3 w-2/12")} />
            </span>
          ) : (
            <span key={i} className={cx(bar, "h-3", widths[i % widths.length])} />
          ),
        )
      )}
    </div>
  );
}
export function Loading({ children }: { children: ReactNode }) {
  return (
    <span role="status" className="text-ui text-tk-ink-2 inline-flex items-center gap-1.5">
      <LoaderCircleIcon {...ICON} className="size-3.5 animate-spin motion-reduce:animate-none" />
      {children}
    </span>
  );
}

/** Something failed: what, and what to do. In ink with a heavy edge; red stays the patient's (rule C1). */
export function ErrorState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="rounded-card border-tk-ink flex flex-col items-start gap-1 border-2 p-3"
    >
      <p className="text-ui text-tk-ink m-0 flex items-center gap-1.5 font-semibold">
        <CircleAlertIcon {...ICON} className="size-3.5" />
        {title}
      </p>
      {body ? <p className="text-cap text-tk-ink-2 m-0">{body}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export type SyncState = "saved" | "saving" | "offline";
/** Where the work is: saved, saving, or offline with changes waiting. Always words; the icon is the second signal. */
export function SyncStatus({
  state,
  words,
}: {
  state: SyncState;
  words: Record<SyncState, string>;
}) {
  const I = state === "saved" ? CheckIcon : state === "saving" ? CloudUploadIcon : CloudOffIcon;
  return (
    <span
      role="status"
      className={cx(
        "text-cap inline-flex items-center gap-1",
        state === "offline" ? "text-tk-ink font-semibold" : "text-tk-ink-3",
      )}
    >
      <I {...ICON} className="size-3" />
      {words[state]}
    </span>
  );
}

/** A line of help or explanation under a field or row. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="text-cap text-tk-ink-2 m-0 flex items-start gap-1">
      <InfoIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-3 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
