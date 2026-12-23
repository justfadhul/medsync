"use client";

/**
 * The motion catalogue (docs: .agents/skills/tether-clinical-ui/references/motion.md). Each part says that something
 * changed: a figure, a state's words, an icon, a step done, a wrong answer. None plays when the page first draws, none
 * decorates, and every one stands still under reduced motion. Curve `ease-tk`; durations from 100/150/250/400 ms;
 * neighbours 40 ms apart.
 */
import type { InputHTMLAttributes, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { SearchIcon, XIcon } from "lucide-react";

import { cx, FOCUS, ICON } from "./core";

/** False on the first paint, true after: a part animates only what changes once it is on screen. */
export function useSettled() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return settled;
}

/**
 * A figure whose changed characters roll up into place, 40 ms apart. Screen readers hear the whole value once.
 * Use it for counts and amounts that change because of something the reader did.
 */
export function RollNumber({ value, className }: { value: string | number; className?: string }) {
  const settled = useSettled();
  const text = typeof value === "number" ? value.toLocaleString("en-GB") : value;
  const chars = [...text];
  return (
    <span className={cx("inline-flex tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex overflow-hidden">
        {chars.map((ch, i) => (
          /* Keyed by place from the right and the character: only a changed digit mounts again. */
          <Moving
            key={`${chars.length - i}:${ch}`}
            live={settled}
            motion="animate-tk-digit"
            className="inline-block whitespace-pre"
            delay={i * 40}
          >
            {ch}
          </Moving>
        ))}
      </span>
    </span>
  );
}

/**
 * One span that animates only if it mounted after the part was on screen: `live` is read once, when it mounts, so
 * what was there from the first paint stays still.
 */
function Moving({
  live,
  motion,
  className,
  delay,
  children,
}: {
  live: boolean;
  motion: string;
  className?: string;
  delay?: number;
  children: ReactNode;
}) {
  const [on] = useState(live);
  return (
    <span
      className={cx(className, on && `${motion} motion-reduce:animate-none`)}
      style={on && delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </span>
  );
}

/** Words that change with a state ("Send" to "Sent"): the new words swap in, 150 ms. */
export function SwapText({ children, className }: { children: string; className?: string }) {
  const settled = useSettled();
  return (
    <Moving
      key={children}
      live={settled}
      motion="animate-tk-swap"
      className={cx("inline-block", className)}
    >
      {children}
    </Moving>
  );
}

/** An icon that changes with a state (pause to play): the new one swaps in, 150 ms. `k` names the state. */
export function SwapIcon({ k, children }: { k: string; children: ReactNode }) {
  const settled = useSettled();
  return (
    <Moving key={k} live={settled} motion="animate-tk-swap" className="inline-flex">
      {children}
    </Moving>
  );
}

/**
 * A tick that draws itself once when it appears: matched, done, recorded. A ring around it with `ring`. Decoration
 * for the words beside it, which say what is done.
 */
export function DrawCheck({ ring, className }: { ring?: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cx("size-3.5 shrink-0", className)}
    >
      {ring ? <circle cx="8" cy="8" r="6.75" /> : null}
      <path
        d={ring ? "M5.2 8.3 7.2 10.2 10.9 6" : "M3 8.5 6.3 11.6 13 4.6"}
        pathLength={1}
        strokeDasharray={1}
        className="animate-tk-draw motion-reduce:animate-none"
      />
    </svg>
  );
}

/**
 * Wraps something that shakes once when `n` goes up: a wrong answer, a number past what is there. Pair it with the
 * words that say what is wrong; the shake only draws the eye.
 */
export function Shake({
  n,
  children,
  className,
}: {
  n: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      key={n}
      className={cx(
        "inline-flex",
        n > 0 && "animate-tk-shake motion-reduce:animate-none",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * A search box with a clear button. Clearing dissolves the old words in 150 ms instead of snapping them away, and
 * puts the focus back in the box.
 */
export function SearchBox({
  value,
  onChange,
  label,
  className,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  const [gone, setGone] = useState<{ n: number; text: string } | null>(null);
  const box = useRef<HTMLInputElement>(null);
  return (
    <label
      className={cx(
        "border-tk-line-strong bg-tk-surface rounded-ctl relative flex h-12 min-w-0 items-center gap-1.5 border px-2 sm:h-10",
        "focus-within:outline-tk-accent focus-within:outline-2 focus-within:outline-offset-1",
        className,
      )}
    >
      <SearchIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
      <span className="relative flex min-w-0 flex-1">
        <input
          ref={box}
          {...rest}
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="text-title text-tk-ink placeholder:text-tk-ink-3 min-w-0 flex-1 bg-transparent outline-none"
        />
        {gone ? (
          <span
            key={gone.n}
            aria-hidden
            onAnimationEnd={() => setGone(null)}
            className="text-ui text-tk-ink animate-tk-out pointer-events-none absolute inset-y-0 left-0 flex items-center whitespace-pre motion-reduce:hidden"
          >
            {gone.text}
          </span>
        ) : null}
      </span>
      {value ? (
        <button
          type="button"
          aria-label={`Clear ${label.toLowerCase()}`}
          title="Clear"
          onClick={() => {
            setGone((g) => ({ n: (g?.n ?? 0) + 1, text: value }));
            onChange("");
            box.current?.focus();
          }}
          className={cx(
            "text-tk-ink-3 hover:text-tk-ink rounded-mark -mr-1 inline-flex size-6 shrink-0 items-center justify-center",
            FOCUS,
          )}
        >
          <XIcon {...ICON} className="size-3.5" />
        </button>
      ) : null}
    </label>
  );
}
