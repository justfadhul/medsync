"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircleIcon, XIcon } from "lucide-react";

import { cx, EASE, FOCUS, ICON, OFF, TOUCH } from "./core";
import { EMERGENCY_FILL } from "./health";

/**
 * Button. One filled button per region (`primary`); everything else is `secondary` or `ghost`. `link` is for
 * navigation inside text. `emergency` is the only red button and is for a real emergency, never for delete.
 */
export type ButtonTone = "primary" | "secondary" | "ghost" | "link" | "emergency";
export type ButtonSize = "s" | "m" | "l" | "field";

const TONE: Record<ButtonTone, string> = {
  primary: "bg-tk-brand text-tk-on-brand border border-tk-brand hover:opacity-90",
  secondary: "bg-tk-surface text-tk-ink border border-tk-line-strong hover:bg-tk-hover",
  ghost: "text-tk-ink-2 border border-transparent hover:bg-tk-hover hover:text-tk-ink",
  link: "text-tk-accent border border-transparent underline underline-offset-2 hover:no-underline",
  emergency: cx(EMERGENCY_FILL, "border border-transparent hover:opacity-90"),
};
const SIZE: Record<ButtonSize, string> = {
  s: "h-6 gap-1 px-2 text-cap",
  m: "h-7 gap-1.5 px-2.5 text-ui",
  l: "h-8 gap-1.5 px-3 text-ui",
  /** Shares a row with a field, so matches its height: 48px below `sm`, 40px above. */
  field: "h-12 sm:h-10 gap-1.5 px-3 text-ui",
};

export function buttonClass(tone: ButtonTone = "secondary", size: ButtonSize = "m", off = false) {
  return cx(
    "relative inline-flex shrink-0 items-center justify-center rounded-ctl font-medium select-none",
    TONE[tone],
    SIZE[size],
    TOUCH,
    FOCUS,
    EASE,
    OFF,
    off && "cursor-not-allowed opacity-50 hover:opacity-50",
  );
}

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> {
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Shows a spinner in the icon's place; the button keeps its width and ignores presses. */
  busy?: boolean;
  /** Why the button cannot act. It stays focusable, and the reason is read out and shown on hover. */
  disabledReason?: string;
  /** A keyboard shortcut, shown as a keycap after the label. */
  kbd?: string;
  /** An icon after the words: a chevron for "opens a list", an arrow for "goes somewhere". */
  trail?: ReactNode;
  /** Fills its column: the one action at the foot of a narrow card or a phone-width form. */
  block?: boolean;
}

export function Button({
  tone = "secondary",
  size = "m",
  icon,
  busy,
  disabledReason,
  kbd,
  trail,
  block,
  children,
  onClick,
  className,
  ...rest
}: ButtonProps) {
  const off = !!disabledReason || !!busy;
  return (
    <button
      type="button"
      {...rest}
      aria-disabled={off || undefined}
      aria-busy={busy || undefined}
      title={disabledReason ?? rest.title}
      onClick={off ? (e) => e.preventDefault() : onClick}
      className={cx(buttonClass(tone, size, off), block && "w-full", className)}
    >
      {busy ? (
        <LoaderCircleIcon {...ICON} className="size-3.5 animate-spin motion-reduce:animate-none" />
      ) : (
        icon
      )}
      <span>{children}</span>
      {trail}
      {kbd ? <Kbd>{kbd}</Kbd> : null}
      {disabledReason ? <span className="sr-only">. {disabledReason}</span> : null}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The accessible name; also the hover title. */
  label: string;
  size?: ButtonSize;
  tone?: "ghost" | "secondary";
  /** Shows a spinner in the icon's place and ignores presses. */
  busy?: boolean;
  /** Why it cannot act. It stays focusable; the reason joins the name and the hover title (rule S4). */
  disabledReason?: string;
}

/** An icon alone. `ghost` for actions inside a row or header; `secondary` when it stands on its own. */
export function IconButton({
  label,
  size = "m",
  tone = "ghost",
  busy,
  disabledReason,
  className,
  children,
  onClick,
  ...rest
}: IconButtonProps) {
  const off = !!disabledReason || !!busy;
  const name = disabledReason ? `${label}. ${disabledReason}` : label;
  return (
    <button
      type="button"
      {...rest}
      aria-label={name}
      title={name}
      aria-disabled={off || undefined}
      aria-busy={busy || undefined}
      onClick={off ? (e) => e.preventDefault() : onClick}
      className={cx(
        "rounded-ctl inline-flex shrink-0 items-center justify-center",
        size === "s"
          ? "size-6"
          : size === "m"
            ? "size-7"
            : size === "field"
              ? "size-12 sm:size-10"
              : "size-8",
        "pointer-coarse:min-h-10 pointer-coarse:min-w-10",
        TONE[tone],
        FOCUS,
        EASE,
        OFF,
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      {busy ? (
        <LoaderCircleIcon {...ICON} className="size-3.5 animate-spin motion-reduce:animate-none" />
      ) : (
        children
      )}
    </button>
  );
}

/** A keycap. For shortcuts only. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="font-tk-mono text-micro rounded-mark border border-current/25 px-1 leading-4 opacity-80">
      {children}
    </kbd>
  );
}

/**
 * The end of a text field: a spinner while it works, else a clear button when there is something to clear, else a
 * shortcut. SearchField and Combobox share it, so busy and clear look and read the same in both. `bare` drops the
 * inset a framed field needs.
 */
export function FieldTrail({
  busy,
  onClear,
  clearLabel = "Clear",
  shortcut,
  bare,
}: {
  busy?: boolean;
  /** Given only while there is something to clear. */
  onClear?: () => void;
  clearLabel?: string;
  shortcut?: string;
  bare?: boolean;
}) {
  if (busy)
    return (
      <LoaderCircleIcon
        {...ICON}
        className={cx(
          "text-tk-ink-3 size-3.5 animate-spin motion-reduce:animate-none",
          !bare && "mr-1.5",
        )}
      />
    );
  if (onClear)
    return (
      <IconButton
        label={clearLabel}
        size="s"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClear}
      >
        <XIcon {...ICON} className="size-3" />
      </IconButton>
    );
  if (!shortcut) return null;
  return bare ? (
    <Kbd>{shortcut}</Kbd>
  ) : (
    <span className="text-tk-ink-3 mr-1.5 inline-flex">
      <Kbd>{shortcut}</Kbd>
    </span>
  );
}
