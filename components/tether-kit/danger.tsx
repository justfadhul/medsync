"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CheckIcon, ChevronRightIcon, SirenIcon, TriangleAlertIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { FOCUS, FORCED_EDGE, ICON } from "./core";
import { StatusTag } from "./tag";

/**
 * Set 8 · Danger interrupts (owner, 29 Nov 2026): one set of parts for the six-plus danger screens (the reading
 * check, "Something is wrong" in booking, the symptom danger strip, the phone's danger flows), over the one state
 * machine in `packages/patient-core/danger-flow.ts` and the one rules file. After the care cards of the NHS and HSE
 * service manuals (three levels of urgency, only the emergency one red) and Apple's Emergency SOS (one deliberate
 * call action). Red is for genuine emergencies only and always carries words; the self-harm path is calm and grey.
 * The thresholds and every word are the CSO's (drafts until signed); the kit decides nothing clinical.
 *
 *   the reading that started it, large ............. DangerReading
 *   "Any of these, right now?" ....................... SignsCheck
 *   what to do, by how soon .......................... CareCard (now, today, routine)
 *   the ways to get help ............................. HelpActions
 *   a step at home, and the recheck wait ............. SelfCareStep, RecheckTimer
 *   someone to talk to (self-harm) .................... CalmPanel
 */

// ─── DangerReading ──────────────────────────────────────────────────────────────────────────────────

/**
 * The reading that started it, announced at once: when it was seen, the number large with its unit, the engine's
 * words as a critical StatusTag, and the headline in plain words ("Your sugar is very low"). Red here is a
 * genuine danger, from the rules file, never set by hand.
 */
export function DangerReading({
  seen,
  value,
  unit,
  status,
  headline,
  className,
}: {
  /** "Seen at 07:40" */
  seen?: string;
  /** "2.6", "190/120" */
  value: string;
  /** "mmol/L" */
  unit: string;
  /** The engine's words: "Very low". */
  status: string;
  /** "Your sugar is very low" */
  headline: string;
  className?: string;
}) {
  return (
    <section
      role="alert"
      className={cn(
        "bg-pw-critical-tint rounded-pw-card flex flex-col gap-3 p-6",
        FORCED_EDGE,
        className,
      )}
    >
      {seen ? (
        <span className="text-pw-critical-text inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold">
          <TriangleAlertIcon {...ICON} strokeWidth={2.2} className="size-4" />
          {seen}
        </span>
      ) : null}
      <p className="text-pw-critical-text m-0 flex flex-wrap items-baseline gap-2">
        <span className="text-[3.25rem] leading-none font-bold tracking-[-0.03em] tabular-nums">
          {value}
        </span>
        <span className="text-[1rem] font-semibold">{unit}</span>
      </p>
      <StatusTag tone="critical" className="bg-pw-surface self-start">
        {status}
      </StatusTag>
      <h2 className="text-pw-ink m-0 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-balance">
        {headline}
      </h2>
    </section>
  );
}

// ─── SignsCheck ─────────────────────────────────────────────────────────────────────────────────────

/**
 * "Any of these, right now?": the warning signs as large checkbox rows on a red tint, each a real checkbox with its
 * words. Ticking any is the caller's cue to open help in place (the flow's `warning_sign` event). The "None of
 * these" action sits under the list, never as a checkbox among them.
 */
export function SignsCheck({
  title,
  signs,
  selected,
  onToggle,
  none,
  className,
}: {
  title: string;
  signs: readonly { key: string; label: string }[];
  selected: readonly string[];
  onToggle: (key: string) => void;
  /** "None of these: I feel all right": a Button. */
  none?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex flex-col gap-2.5 p-4",
        FORCED_EDGE,
        className,
      )}
    >
      <h2 className="text-pw-ink m-0 flex items-center gap-2 text-[1.0625rem] font-semibold">
        <TriangleAlertIcon {...ICON} className="text-pw-critical-text size-5" />
        {title}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {signs.map((s) => {
          const on = selected.includes(s.key);
          return (
            <li key={s.key}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => onToggle(s.key)}
                className={cn(
                  "bg-pw-critical-tint text-pw-ink flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[14px] border-2 px-4 py-3 text-left",
                  on ? "border-pw-critical-text" : "border-transparent",
                  FOCUS,
                )}
              >
                <span className="flex-1 text-[1rem] leading-snug font-semibold">{s.label}</span>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-[7px] border-2",
                    on
                      ? "bg-pw-critical-text border-pw-critical-text text-pw-surface"
                      : "border-pw-critical-text/50",
                  )}
                >
                  {on ? <CheckIcon {...ICON} strokeWidth={3.2} className="size-4" /> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {none ? <div className="flex flex-col pt-1">{none}</div> : null}
    </section>
  );
}

// ─── CareCard ───────────────────────────────────────────────────────────────────────────────────────

export type CareLevel = "now" | "today" | "routine";

const LEVEL: Record<CareLevel, { head: string; body: string }> = {
  // The only red: get help now.
  now: { head: "bg-pw-emergency text-pw-on-emergency", body: "border-pw-emergency" },
  today: { head: "bg-pw-band text-pw-on-band", body: "border-pw-band" },
  routine: { head: "bg-pw-accent-tint text-pw-accent-text", body: "border-pw-accent-tint" },
};

/**
 * What to do, by how soon (after the NHS and HSE care cards): a heading band that says the level in words ("Get help
 * now", "Call your nurse today", "Mention it at your next visit"), then what to do and why, then the actions. Only
 * `now` is red; `today` is navy; `routine` a soft accent. A `now` card is announced.
 */
export function CareCard({
  level,
  heading,
  children,
  actions,
  className,
}: {
  level: CareLevel;
  heading: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const l = LEVEL[level];
  return (
    <section
      role={level === "now" ? "alert" : undefined}
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card overflow-hidden border-2",
        l.body,
        className,
      )}
    >
      <h2
        className={cn(
          "m-0 flex items-center gap-2.5 px-5 py-3.5 text-[1.125rem] leading-snug font-semibold",
          l.head,
        )}
      >
        {level === "now" ? <SirenIcon {...ICON} strokeWidth={2.2} className="size-5" /> : null}
        {heading}
      </h2>
      <div className="text-pw-ink flex flex-col gap-4 px-5 py-4 text-[1rem] leading-relaxed">
        <div className="flex flex-col gap-2">{children}</div>
        {actions ? <div className="flex flex-col gap-2.5">{actions}</div> : null}
      </div>
    </section>
  );
}

// ─── HelpActions ────────────────────────────────────────────────────────────────────────────────────

export interface HelpAction {
  key: string;
  label: string;
  /** "Free from any phone", "Nurse Auma, 0772 000 000". */
  note?: string;
  icon: ReactNode;
  /** "tel:112", "/emergency", "sms:…"; or onClick. */
  href?: string;
  onClick?: () => void;
  /** The one call to emergency services is `danger`: large and red. */
  tone?: "danger" | "plain";
}

/**
 * The ways to get help, in order: one large red action to call for help now (one deliberate tap, never a timed
 * auto-call), then calm rows: call your nurse, share where I am, go to the nearest hospital. Each is a real link or
 * button with its words and a note. Works offline where the action does (a `tel:` link).
 */
export function HelpActions({
  label,
  actions,
  className,
}: {
  label: string;
  actions: readonly HelpAction[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("flex flex-col gap-2.5", className)}>
      {actions.map((a) => {
        const danger = a.tone === "danger";
        const cls = cn(
          "flex w-full cursor-pointer items-center gap-4 rounded-[18px] text-left no-underline",
          "transition-[scale,background-color] duration-150 ease-expo-out pointer-fine:active:scale-[0.98] motion-reduce:transition-none",
          danger
            ? "bg-pw-emergency text-pw-on-emergency shadow-pw-emergency min-h-[4.5rem] px-5 py-4"
            : "bg-pw-surface text-pw-ink shadow-pw-card pointer-fine:hover:bg-pw-surface-2 min-h-16 border border-transparent px-4 py-3",
          FOCUS,
        );
        const inner = (
          <>
            <span
              aria-hidden
              className={cn(
                "grid shrink-0 place-items-center rounded-full",
                danger
                  ? "bg-pw-on-emergency/15 size-12 [&_svg]:size-6"
                  : "bg-pw-surface-3 text-pw-ink-2 size-10 [&_svg]:size-5",
              )}
            >
              {a.icon}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span
                className={cn(
                  "leading-snug font-semibold",
                  danger ? "text-[1.1875rem]" : "text-[1rem]",
                )}
              >
                {a.label}
              </span>
              {a.note ? (
                <span className={cn("text-[0.875rem]", danger ? "opacity-90" : "text-pw-ink-3")}>
                  {a.note}
                </span>
              ) : null}
            </span>
            <ChevronRightIcon {...ICON} className="size-5 shrink-0 opacity-60" />
          </>
        );
        return a.href ? (
          <Link key={a.key} href={a.href} className={cls}>
            {inner}
          </Link>
        ) : (
          <button key={a.key} type="button" onClick={a.onClick} className={cls}>
            {inner}
          </button>
        );
      })}
    </nav>
  );
}

// ─── SelfCareStep and RecheckTimer ──────────────────────────────────────────────────────────────────

/**
 * One step at home in a danger flow (low sugar: something sweet, sit, recheck; very high blood pressure: rest,
 * measure again), from the state machine in `danger-flow.ts`. The step in words ("Step 1 of 3"), the instruction
 * large, why, the one action to go on, and under it, always, the way to help ("I feel worse"). No red: the reading
 * above already says it is serious; this is calm instruction.
 */
export function SelfCareStep({
  step,
  title,
  children,
  action,
  worse,
  className,
}: {
  /** "Step 1 of 3" */
  step: string;
  title: string;
  children?: ReactNode;
  /** "I have had something sweet": a Button. */
  action: ReactNode;
  /** "I feel worse: get help": a Button or link, always present. */
  worse: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={`${step}: ${title}`}
      className={cn(
        "bg-pw-surface rounded-pw-card shadow-pw-card flex flex-col gap-4 p-5",
        FORCED_EDGE,
        className,
      )}
    >
      <span className="text-pw-ink-3 text-[0.75rem] font-semibold tracking-[0.12em] uppercase">
        {step}
      </span>
      <h2 className="text-pw-ink m-0 text-[1.5rem] leading-tight font-semibold tracking-[-0.01em]">
        {title}
      </h2>
      {children ? (
        <div className="text-pw-ink-2 flex flex-col gap-2 text-[1rem] leading-relaxed">
          {children}
        </div>
      ) : null}
      <div className="flex flex-col gap-2.5">
        {action}
        {worse}
      </div>
    </section>
  );
}

/**
 * The recheck wait, a real timer (`timerText` in danger-flow.ts): the minutes and seconds large on the navy band,
 * what to do meanwhile, and a ring that empties. Announced as a timer with its words, not every second.
 */
export function RecheckTimer({
  text,
  value,
  label,
  note,
  className,
}: {
  /** "14:59" */
  text: string;
  /** 0 to 1, how much of the wait is left. */
  value: number;
  /** "14 minutes 59 seconds left": the timer's name. */
  label: string;
  /** "Sit quietly. We will remind you." */
  note?: string;
  className?: string;
}) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <section
      role="timer"
      aria-label={label}
      className={cn(
        "bg-pw-band text-pw-on-band rounded-pw-card flex items-center gap-5 p-5",
        FORCED_EDGE,
        className,
      )}
    >
      <span aria-hidden className="relative grid size-[4.5rem] shrink-0 place-items-center">
        <svg viewBox="0 0 72 72" className="absolute inset-0 size-full -rotate-90">
          <circle
            cx="36"
            cy="36"
            r={r}
            fill="none"
            strokeWidth="6"
            className="stroke-pw-band-glass"
          />
          <circle
            cx="36"
            cy="36"
            r={r}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - v)}
            className="stroke-pw-on-band transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
          />
        </svg>
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span aria-hidden className="text-[2.25rem] leading-none font-semibold tabular-nums">
          {text}
        </span>
        {note ? <span className="text-pw-on-band-2 text-[0.9375rem]">{note}</span> : null}
      </span>
    </section>
  );
}

// ─── CalmPanel ──────────────────────────────────────────────────────────────────────────────────────

/**
 * Someone to talk to (PRD §5.5): when what was said points to self-harm, a calm grey panel in place of the red,
 * with no alarm and no vibration. A heading in warm words, a sentence, and the people to reach (HelpActions in
 * `plain` tone). Never red, never a countdown.
 */
export function CalmPanel({
  heading,
  children,
  actions,
  className,
}: {
  heading: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={heading}
      className={cn(
        "bg-pw-surface-2 rounded-pw-card flex flex-col gap-4 p-6",
        FORCED_EDGE,
        className,
      )}
    >
      <h2 className="text-pw-ink m-0 text-[1.375rem] leading-tight font-semibold">{heading}</h2>
      <div className="text-pw-ink-2 text-[1rem] leading-relaxed">{children}</div>
      {actions}
    </section>
  );
}
