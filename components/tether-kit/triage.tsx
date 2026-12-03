"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import {
  CheckIcon,
  ClockIcon,
  FlagIcon,
  MessageSquareQuoteIcon,
  SirenIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Checkbox } from "./choose";
import { FOCUS, FORCED_EDGE, ICON, PRESS, STATE } from "./core";
import { Avatar } from "./data";
import { Popover } from "./lookup";
import { Band } from "./surface";

/**
 * Set 9 · Tier 4: the triage desk (docs/tether-kit/components/Triage.md). Parts over the product's triage engine
 * (`lib/triage`: `runTriage`, `interpretVitals`, `recommend`) and the clinic floor's words (`FLOOR.triage`,
 * `FLOOR.panel`). The kit judges nothing: every level, reason, vital judgement and recommendation is passed in from
 * the engine, and every word from the screen's copy.
 *
 * Colour: the five triage levels wear their own CSO-owned colours (Red, Orange, Yellow, Green, Blue), always with
 * the level's word ("L2 · Orange") and a swatch, never colour alone. They are kit-only tokens (`pw-triage-*`) until
 * Tide carries them. A vital the engine flags is amber with its mark and the engine's word; red is kept for a life
 * threat (L1), a genuine emergency. A long wait, a due re-check and a desk flag are workflow: ink weight and words,
 * never red, amber or green.
 */

export type Level = 1 | 2 | 3 | 4 | 5;

// Literal class strings, so Tailwind finds every one.
const LEVEL: Record<Level, { tint: string; swatch: string; on: string }> = {
  1: {
    tint: "bg-pw-triage-1-tint text-pw-triage-1-text",
    swatch: "bg-pw-triage-1-edge",
    on: "data-[on]:bg-pw-triage-1-tint data-[on]:text-pw-triage-1-text data-[on]:border-pw-triage-1-edge",
  },
  2: {
    tint: "bg-pw-triage-2-tint text-pw-triage-2-text",
    swatch: "bg-pw-triage-2-edge",
    on: "data-[on]:bg-pw-triage-2-tint data-[on]:text-pw-triage-2-text data-[on]:border-pw-triage-2-edge",
  },
  3: {
    tint: "bg-pw-triage-3-tint text-pw-triage-3-text",
    swatch: "bg-pw-triage-3-edge",
    on: "data-[on]:bg-pw-triage-3-tint data-[on]:text-pw-triage-3-text data-[on]:border-pw-triage-3-edge",
  },
  4: {
    tint: "bg-pw-triage-4-tint text-pw-triage-4-text",
    swatch: "bg-pw-triage-4-edge",
    on: "data-[on]:bg-pw-triage-4-tint data-[on]:text-pw-triage-4-text data-[on]:border-pw-triage-4-edge",
  },
  5: {
    tint: "bg-pw-triage-5-tint text-pw-triage-5-text",
    swatch: "bg-pw-triage-5-edge",
    on: "data-[on]:bg-pw-triage-5-tint data-[on]:text-pw-triage-5-text data-[on]:border-pw-triage-5-edge",
  },
};

const CAPTION =
  "text-pw-ink-3 text-[0.75rem] font-semibold tracking-[0.06em] uppercase in-data-[density=desk]:text-[0.6875rem]";

// ─── LevelTag ───────────────────────────────────────────────────────────────────────────────────────

/**
 * A triage level: its swatch and its word ("L2 · Orange") on the level's tint. `l` is the result's size. The word is
 * required, so a level is never colour alone.
 */
export function LevelTag({
  level,
  children,
  size = "m",
  className,
}: {
  level: Level;
  /** "L2 · Orange" */
  children: string;
  size?: "m" | "l";
  className?: string;
}) {
  return (
    <span
      data-level={level}
      className={cn(
        "inline-flex max-w-full items-center font-semibold tabular-nums",
        size === "l"
          ? "min-h-10 gap-2.5 rounded-[12px] px-4 py-1.5 text-[1.25rem] leading-tight in-data-[density=desk]:min-h-9 in-data-[density=desk]:text-[1.0625rem]"
          : "min-h-7 gap-1.5 rounded-[8px] px-2.5 py-0.5 text-[0.8125rem] leading-[1.2] in-data-[density=desk]:min-h-6 in-data-[density=desk]:text-xs",
        LEVEL[level].tint,
        FORCED_EDGE,
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "shrink-0 rounded-[3px]",
          size === "l" ? "size-3.5" : "size-2.5",
          LEVEL[level].swatch,
        )}
      />
      {children}
    </span>
  );
}

// ─── TriageStep ─────────────────────────────────────────────────────────────────────────────────────

/**
 * One step of the triage form, in its own container (owner comment, 3 Dec 2026: "a better container"): a bordered
 * card with a tinted head that holds the caption ("Step 2 · Observations") and any `aside`, then the fields.
 */
export function TriageStep({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  /** Beside the caption: a "+ Blood sugar" button, a note. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "border-pw-line bg-pw-surface flex min-w-0 shrink-0 flex-col overflow-hidden rounded-[16px] border in-data-[density=desk]:rounded-[14px]",
        className,
      )}
    >
      <div className="border-pw-line bg-pw-surface-2 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-4 py-1.5 in-data-[density=desk]:min-h-9 in-data-[density=desk]:px-3.5">
        <h3 id={id} className={CAPTION}>
          {title}
        </h3>
        {aside}
      </div>
      <div className="flex min-w-0 flex-col gap-3 p-4 in-data-[density=desk]:p-3.5">{children}</div>
    </section>
  );
}

// ─── ThreatCheck ────────────────────────────────────────────────────────────────────────────────────

/**
 * Step 1: the engine's life threats, asked first ("Right now, do you have any of these?"). Any one ticked is L1 and
 * shows the alarm at once: the one red on the desk, a genuine emergency, with its siren, its words and the way to
 * resus. "None of these" clears the threats; a threat clears "None of these". The kit decides nothing: the threats
 * are the engine's (`LIFE_THREAT_DISCRIMINATORS`) and the alarm's words the screen's.
 */
export function ThreatCheck({
  ask,
  threats,
  value,
  none,
  noneLabel,
  onChange,
  alarm,
  className,
}: {
  /** 'Look and ask: "Right now, do you have any of these?"' */
  ask: string;
  threats: readonly { code: string; label: string }[];
  value: readonly string[];
  none: boolean;
  /** "None of these" */
  noneLabel: string;
  onChange: (value: string[], none: boolean) => void;
  /** Shown while any threat is ticked: "L1 · Red. Do not finish triage." and the resus link. */
  alarm?: { title: string; line?: string; action?: ReactNode };
  className?: string;
}) {
  const id = useId();
  const any = value.length > 0;
  return (
    <div className={cn("@container flex min-w-0 flex-col gap-3", className)}>
      <div role="group" aria-labelledby={id} className="flex flex-col">
        <p id={id} className="text-pw-ink-2 pb-1 text-[0.9375rem] in-data-[density=desk]:text-sm">
          {ask}
        </p>
        <div className="grid gap-x-4 @[34rem]:grid-cols-2">
          {threats.map((t) => (
            <Checkbox
              key={t.code}
              label={t.label}
              checked={value.includes(t.code)}
              onCheckedChange={(c) =>
                onChange(c ? [...value, t.code] : value.filter((v) => v !== t.code), false)
              }
            />
          ))}
        </div>
        <Checkbox
          className="border-pw-line mt-1 border-t"
          label={<span className="font-semibold">{noneLabel}</span>}
          checked={none && !any}
          onCheckedChange={(c) => onChange(c ? [] : [...value], c)}
        />
      </div>
      {any && alarm ? (
        <div
          role="alert"
          className="bg-pw-emergency text-pw-on-emergency flex flex-col gap-3 rounded-[16px] p-4 @[30rem]:flex-row @[30rem]:items-center"
        >
          <span className="flex min-w-0 flex-1 items-start gap-3">
            <SirenIcon {...ICON} strokeWidth={2.2} className="mt-0.5 size-5 shrink-0" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[1.0625rem] font-semibold">{alarm.title}</span>
              {alarm.line ? <span className="text-[0.9375rem]">{alarm.line}</span> : null}
            </span>
          </span>
          {alarm.action}
        </div>
      ) : null}
    </div>
  );
}

// ─── VitalVerdict ───────────────────────────────────────────────────────────────────────────────────

/** `interpretVitals`' tones, as the engine names them. */
export type VitalTone = "normal" | "borderline" | "abnormal" | "critical" | "missing" | "info";

/**
 * The engine's word for one vital, under its VitalInput (`check`). In range is plain ink with a tick; borderline,
 * abnormal and critical are amber with the warning mark and the engine's word ("Abnormal", "Severe hypertension"):
 * on the desk red is kept for a life threat. Not recorded is a dashed outline. `detail` is a small fact after the
 * word ("NEWS2 2").
 */
export function VitalVerdict({
  tone,
  word,
  detail,
  className,
}: {
  tone: VitalTone;
  /** The engine's label: "Normal", "Borderline", "Not recorded". */
  word: string;
  detail?: string;
  className?: string;
}) {
  const flagged = tone === "borderline" || tone === "abnormal" || tone === "critical";
  if (tone === "info" && !word) return null;
  return (
    <span
      role="status"
      data-tone={tone}
      className={cn(
        "inline-flex min-h-7 max-w-full items-center gap-1.5 self-start rounded-[8px] px-2.5 py-0.5 text-[0.8125rem] leading-[1.2] font-semibold",
        "in-data-[density=desk]:min-h-6 in-data-[density=desk]:text-xs [&_svg]:size-3.5 [&_svg]:shrink-0",
        flagged
          ? "bg-pw-caution-tint text-pw-caution-text"
          : tone === "missing"
            ? "border-pw-line-strong text-pw-ink-3 border border-dashed font-normal"
            : "text-pw-ink-2 px-0",
        tone !== "missing" ? FORCED_EDGE : null,
        className,
      )}
    >
      {flagged ? (
        <TriangleAlertIcon {...ICON} strokeWidth={2.2} />
      ) : tone === "normal" ? (
        <CheckIcon {...ICON} strokeWidth={2.4} />
      ) : null}
      <span>{word}</span>
      {detail ? <span className="font-normal opacity-80">· {detail}</span> : null}
    </span>
  );
}

// ─── TriageOutcome ──────────────────────────────────────────────────────────────────────────────────

/**
 * Step 3: what the engine says. Until the required vitals are in, the waiting line in a dashed box; then the level
 * large with its meaning (`ACUITY_TIERS`), the first reason, the scores as facts ("NEWS2 4", "provisional") and the
 * engine's recommendations, each with its rationale. The note says who decides ("The engine decides; you can
 * override with a reason").
 */
export function TriageOutcome({
  level,
  levelWord,
  meaning,
  reason,
  facts,
  recommendations,
  waiting,
  note,
  show = 2,
  moreLabel,
  className,
}: {
  level: Level | null;
  levelWord?: string;
  /** "High risk / time-critical" */
  meaning?: string;
  /** The engine's first reason. */
  reason?: string;
  /** "NEWS2 4", "provisional" */
  facts?: readonly string[];
  recommendations?: readonly { key: string; text: string; detail?: string }[];
  /** "The level appears once breathing, SpO₂, blood pressure, pulse and temperature are in." */
  waiting: string;
  note?: string;
  /** Recommendations shown in full; the rest open from `moreLabel` ("+4 more") in a Popover, so the step never stretches. */
  show?: number;
  moreLabel?: string;
  className?: string;
}) {
  const recs = recommendations ?? [];
  const rest = moreLabel ? recs.slice(show) : [];
  const shown = rest.length ? recs.slice(0, show) : recs;
  const rec = (r: { key: string; text: string; detail?: string }) => (
    <li key={r.key} className="flex flex-col gap-0.5 px-3.5 py-2.5 in-data-[density=desk]:py-2">
      <span className="text-pw-ink text-[0.9375rem] font-semibold in-data-[density=desk]:text-sm">
        {r.text}
      </span>
      {r.detail ? (
        <span className="text-pw-ink-2 text-[0.8125rem] leading-snug in-data-[density=desk]:text-xs">
          {r.detail}
        </span>
      ) : null}
    </li>
  );
  return (
    <div role="status" className={cn("flex min-w-0 flex-col gap-3", className)}>
      {level == null || !levelWord ? (
        <p className="border-pw-line-strong text-pw-ink-2 rounded-[14px] border border-dashed p-4 text-[0.9375rem] in-data-[density=desk]:p-3 in-data-[density=desk]:text-sm">
          {waiting}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <LevelTag level={level} size="l">
              {levelWord}
            </LevelTag>
            {meaning ? (
              <span className="text-pw-ink text-[1rem] font-semibold in-data-[density=desk]:text-sm">
                {meaning}
              </span>
            ) : null}
          </div>
          {reason ? (
            <p className="text-pw-ink text-[0.9375rem] leading-snug in-data-[density=desk]:text-sm">
              {reason}
            </p>
          ) : null}
          {facts?.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {facts.map((f) => (
                <li
                  key={f}
                  className="bg-pw-surface-3 text-pw-ink-2 rounded-[8px] px-2.5 py-0.5 text-[0.8125rem] font-semibold tabular-nums in-data-[density=desk]:text-xs"
                >
                  {f}
                </li>
              ))}
            </ul>
          ) : null}
          {shown.length ? (
            <div className="flex flex-col items-start gap-2">
              <ul className="border-pw-line divide-pw-line flex w-full flex-col divide-y rounded-[14px] border">
                {shown.map(rec)}
              </ul>
              {rest.length && moreLabel ? (
                <Popover
                  title={moreLabel}
                  trigger={
                    <button
                      type="button"
                      className={cn(
                        "bg-pw-surface-2 text-pw-ink relative inline-flex min-h-10 items-center rounded-full px-3.5 text-[0.875rem] font-semibold in-data-[density=desk]:min-h-8 in-data-[density=desk]:text-[0.8125rem]",
                        FOCUS,
                        PRESS,
                        STATE,
                      )}
                    >
                      {moreLabel}
                    </button>
                  }
                >
                  <ul className="divide-pw-line -mx-3.5 flex max-h-[min(24rem,60dvh)] flex-col divide-y overflow-y-auto">
                    {rest.map(rec)}
                  </ul>
                </Popover>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      {note ? (
        <p className="text-pw-ink-3 text-[0.8125rem] leading-snug in-data-[density=desk]:text-xs">
          {note}
        </p>
      ) : null}
    </div>
  );
}

// ─── LevelPick ──────────────────────────────────────────────────────────────────────────────────────

/**
 * "Your level (you can change it)": L2 to L5 as four short toggles in one row (owner comment, 3 Dec 2026: "unnecessarily
 * big"; each level's meaning is spoken, not shown), the engine's own marked "Suggested". The chosen one fills with its level's tint and edge and shows a tick, so the choice is never colour alone. Choosing another
 * level than the engine's opens `why` (the reasons, up or down, from the screen's copy). L1 is not offered: a life
 * threat is the engine's, and goes to resus.
 */
export function LevelPick({
  label,
  levels,
  value,
  suggested,
  suggestedWord,
  onChange,
  why,
  className,
}: {
  /** "Your level (you can change it)" */
  label: string;
  levels: readonly { level: Level; word: string; meaning?: string }[];
  value: Level | null;
  /** The engine's level. */
  suggested?: Level | null;
  /** "Suggested" */
  suggestedWord?: string;
  onChange: (level: Level) => void;
  /** Shown under the cards when the level is not the engine's: why it changed. */
  why?: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("@container flex min-w-0 flex-col gap-3", className)}>
      <div role="group" aria-labelledby={id} className="flex flex-col gap-2">
        <p
          id={id}
          className="text-pw-ink text-[0.9375rem] font-semibold in-data-[density=desk]:text-sm"
        >
          {label}
        </p>
        <div className="grid grid-cols-2 gap-1.5 @[30rem]:grid-cols-4">
          {levels.map((l) => {
            const on = value === l.level;
            return (
              <button
                key={l.level}
                type="button"
                aria-pressed={on}
                data-on={on ? "" : undefined}
                onClick={() => onChange(l.level)}
                className={cn(
                  "border-pw-line bg-pw-surface text-pw-ink relative flex min-h-11 cursor-pointer flex-col justify-center gap-0.5 rounded-[10px] border-2 px-2.5 py-1 text-left",
                  "in-data-[density=desk]:min-h-9 in-data-[density=desk]:rounded-[8px] in-data-[density=desk]:px-2",
                  "hover:border-pw-line-strong",
                  LEVEL[l.level].on,
                  PRESS,
                  STATE,
                  FOCUS,
                )}
              >
                <span className="flex w-full items-center gap-1.5 text-[0.875rem] font-semibold tabular-nums in-data-[density=desk]:text-[0.8125rem]">
                  <span
                    aria-hidden
                    className={cn("size-2.5 shrink-0 rounded-[3px]", LEVEL[l.level].swatch)}
                  />
                  <span className="min-w-0 flex-1">{l.word}</span>
                  {on ? (
                    <CheckIcon {...ICON} strokeWidth={2.6} className="size-4 shrink-0" />
                  ) : null}
                </span>
                {l.meaning ? <span className="sr-only">{l.meaning}</span> : null}
                {suggested === l.level && suggestedWord ? (
                  <span className="pl-4 text-[0.625rem] leading-tight font-semibold tracking-[0.08em] uppercase opacity-80">
                    {suggestedWord}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      {why}
    </div>
  );
}

// ─── TriageQueue ────────────────────────────────────────────────────────────────────────────────────

export interface QueuePerson {
  id: string;
  name: string;
  /** "F · 34 · TK-0412" */
  meta: string;
  /** Why they are here: the desk's flag ("Desk: chest pain") or their own words. */
  why?: { text: string; flag?: boolean; label?: string };
  /** Minutes waited, its words ("42 min") and since when ("since 09:12"). `bar: false` leaves the bar out (done). */
  wait: { minutes: number; text: string; since?: string; bar?: boolean };
  /** Their level, once triaged. */
  level?: { level: Level; word: string };
  /** A re-check: "Re-check due now", "Re-check in 20 min". */
  due?: { text: string; now?: boolean };
  /** "Triage", "Re-check": the row's one action. */
  action?: { label: string; onClick?: () => void };
}

/**
 * The triage line (after the queue boards and patient lists of the research, 3 Dec 2026): groups ("Look at first ·
 * desk flags", "In order of arrival"), each person a row with their initials, name and meta, why they came (a desk
 * flag with its mark, or their own words), how long they have waited with a bar against the longest wait, their
 * level once triaged or a re-check due, and the row's action. A long wait is heavier ink, never amber: waiting is
 * workflow. Rows reflow to cards in a narrow column.
 */
export function TriageQueue({
  label,
  groups,
  empty,
  className,
}: {
  label: string;
  groups: readonly { key: string; label: string; sub?: string; people: readonly QueuePerson[] }[];
  /** Shown when every group is empty: an EmptyState. */
  empty?: ReactNode;
  className?: string;
}) {
  const longest = Math.max(
    1,
    ...groups.flatMap((g) =>
      g.people.filter((p) => p.wait.bar !== false).map((p) => p.wait.minutes),
    ),
  );
  const shown = groups.filter((g) => g.people.length);
  return (
    <section
      aria-label={label}
      className={cn("@container/q flex min-w-0 flex-col gap-5", className)}
    >
      {shown.length === 0 ? empty : null}
      {shown.map((g) => (
        <div key={g.key} className="flex min-w-0 flex-col gap-2">
          <h3 className="flex flex-wrap items-baseline gap-x-2 px-1">
            <span className={CAPTION}>{g.label}</span>
            {g.sub ? (
              <span className="text-pw-ink-3 text-[0.75rem] in-data-[density=desk]:text-[0.6875rem]">
                {g.sub}
              </span>
            ) : null}
            <span className="text-pw-ink-3 ml-auto text-[0.75rem] tabular-nums">
              {g.people.length}
            </span>
          </h3>
          <ul className="bg-pw-surface border-pw-line divide-pw-line flex flex-col divide-y overflow-hidden rounded-[16px] border">
            {g.people.map((p) => (
              <QueueRow key={p.id} p={p} longest={longest} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function QueueRow({ p, longest }: { p: QueuePerson; longest: number }) {
  const share = Math.min(1, p.wait.minutes / longest);
  const long = p.wait.bar !== false && share >= 0.75;
  const WhyIcon = p.why?.flag ? FlagIcon : p.why?.label ? MessageSquareQuoteIcon : null;
  return (
    <li
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3",
        "in-data-[density=desk]:py-2.5",
        "@[46rem]/q:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1.3fr)_8.5rem_minmax(0,9rem)_auto] @[46rem]/q:gap-x-4",
      )}
    >
      <Avatar name={p.name} />
      <span className="flex min-w-0 flex-col">
        <span className="text-pw-ink text-[0.9375rem] font-semibold in-data-[density=desk]:text-sm">
          {p.name}
        </span>
        <span className="text-pw-ink-3 text-[0.8125rem] tabular-nums in-data-[density=desk]:text-xs">
          {p.meta}
        </span>
      </span>
      <span className="col-span-2 flex min-w-0 items-start gap-1.5 @[46rem]/q:col-span-1">
        {p.why ? (
          <>
            {WhyIcon ? (
              <WhyIcon
                {...ICON}
                className={cn(
                  "mt-0.5 size-3.5 shrink-0",
                  p.why.flag ? "text-pw-ink" : "text-pw-ink-3",
                )}
              />
            ) : (
              <span aria-hidden className="w-3.5 shrink-0" />
            )}
            <span
              className={cn(
                "min-w-0 text-[0.875rem] leading-snug in-data-[density=desk]:text-[0.8125rem]",
                p.why.flag ? "text-pw-ink font-semibold" : "text-pw-ink-2",
              )}
            >
              {p.why.label ? <span className="sr-only">{p.why.label}: </span> : null}
              {p.why.text}
            </span>
          </>
        ) : null}
      </span>
      <span className="col-span-2 flex min-w-0 flex-col gap-1 @[46rem]/q:col-span-1">
        <span className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-[0.9375rem] tabular-nums in-data-[density=desk]:text-sm",
              long ? "text-pw-ink font-semibold" : "text-pw-ink-2",
            )}
          >
            {p.wait.text}
          </span>
          {p.wait.since ? (
            <span className="text-pw-ink-3 text-[0.75rem] tabular-nums">{p.wait.since}</span>
          ) : null}
        </span>
        {p.wait.bar === false ? null : (
          <span aria-hidden className="bg-pw-surface-3 h-1 w-full overflow-hidden rounded-full">
            <span
              className={cn("block h-full rounded-full", long ? "bg-pw-ink" : "bg-pw-line-strong")}
              style={{ width: `${Math.max(4, share * 100)}%` }}
            />
          </span>
        )}
      </span>
      <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-2 @[46rem]/q:col-span-1">
        {p.level ? <LevelTag level={p.level.level}>{p.level.word}</LevelTag> : null}
        {p.due ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-[0.8125rem] in-data-[density=desk]:text-xs",
              p.due.now ? "text-pw-ink font-semibold" : "text-pw-ink-2",
            )}
          >
            <ClockIcon {...ICON} className="size-3.5 shrink-0" />
            {p.due.text}
          </span>
        ) : null}
      </span>
      {p.action ? (
        <span className="col-span-2 flex justify-end @[46rem]/q:col-span-1">
          <button
            type="button"
            onClick={p.action.onClick}
            aria-label={`${p.action.label}: ${p.name}`}
            className={cn(
              "border-pw-line-strong text-pw-ink relative inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-full border px-4 text-[0.875rem] font-semibold @[46rem]/q:w-auto",
              "in-data-[density=desk]:min-h-8 in-data-[density=desk]:text-[0.8125rem]",
              PRESS,
              STATE,
              FOCUS,
            )}
          >
            {p.action.label}
          </button>
        </span>
      ) : null}
    </li>
  );
}

// ─── NextUp ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * Who to triage next, on the navy band: why they are next ("Next up · Desk noted chest pain", "Waited longest"), the
 * name large, the meta and wait, and the start button (`action`). It names the person the line already puts first;
 * it never reorders.
 */
export function NextUp({
  label,
  name,
  meta,
  wait,
  action,
  className,
}: {
  /** "Next up · Desk noted chest pain" */
  label: string;
  name: string;
  meta?: string;
  /** "42 min · since 09:12" */
  wait?: string;
  /** A Button: "Start triage". */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Band aria-label={label} className={cn("@container/next", className)}>
      <div className="flex flex-col gap-3 @[30rem]/next:flex-row @[30rem]/next:items-center">
        <Avatar name={name} className="bg-pw-band-glass text-pw-on-band size-12 text-[1rem]" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-pw-on-band-accent text-[0.75rem] font-semibold tracking-[0.06em] uppercase">
            {label}
          </span>
          <span className="text-[1.375rem] leading-tight font-semibold in-data-[density=desk]:text-[1.125rem]">
            {name}
          </span>
          {meta || wait ? (
            <span className="text-pw-on-band-2 text-[0.875rem] tabular-nums in-data-[density=desk]:text-[0.8125rem]">
              {[meta, wait].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </span>
        {action}
      </div>
    </Band>
  );
}

// ─── TriagePerson ───────────────────────────────────────────────────────────────────────────────────

export interface PersonFact {
  /** "Waiting", "Why", "Booked for" */
  label: string;
  icon?: ReactNode;
  /** The value: a number ("8") shown large, or words ("Desk: Chest symptoms"). */
  value: ReactNode;
  /** Beside a number: "min". */
  unit?: string;
  /** Under the value, small and in capitals, as under a vital's number: "since 08:33". */
  caption?: string;
  /** The value is a figure: large, like a vital's number. */
  figure?: boolean;
}

/**
 * Who is being triaged, at the top of the triage pop-up (owner comments, 3 Dec 2026: "pick a lot from the vital
 * input", then "unnecessarily too big"). One compact frame in the vital's manner: the person first (initials, the
 * name, sex, age and code in small capitals), then each fact in its own cell split by hairlines, its label in small
 * capitals, the value (a figure a little larger, its unit and caption beside it). One short row when there is room;
 * two across on a phone.
 */
export function TriagePerson({
  name,
  meta,
  facts,
  className,
}: {
  name: string;
  /** "Male · 38 · CJVTC4" */
  meta?: string;
  facts: readonly PersonFact[];
  className?: string;
}) {
  const cell =
    "bg-pw-surface flex min-w-0 flex-col justify-center gap-0.5 px-3.5 py-2 in-data-[density=desk]:px-3 in-data-[density=desk]:py-1.5";
  const small =
    "text-pw-ink-3 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase tabular-nums in-data-[density=desk]:text-[0.625rem]";
  return (
    <div className={cn("@container/person", className)}>
      <div
        className={cn(
          "border-pw-line-strong bg-pw-line grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border in-data-[density=desk]:rounded-[12px]",
          "@[44rem]/person:auto-cols-fr @[44rem]/person:grid-flow-col @[44rem]/person:grid-cols-[minmax(0,1.4fr)]",
          // Two across on a phone: an odd last fact takes the whole row, so no empty cell shows.
          "[&>*:last-child:nth-child(even)]:col-span-2 @[44rem]/person:[&>*:last-child:nth-child(even)]:col-span-1",
        )}
      >
        <div className={cn(cell, "col-span-2 @[44rem]/person:col-span-1")}>
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={name} className="size-8 text-xs in-data-[density=desk]:size-7" />
            <span className="flex min-w-0 flex-col">
              <span className="text-pw-ink text-[1.0625rem] leading-tight font-semibold in-data-[density=desk]:text-[0.9375rem]">
                {name}
              </span>
              {meta ? <span className={small}>{meta}</span> : null}
            </span>
          </div>
        </div>
        {facts.map((f) => (
          <div key={f.label} className={cell}>
            <span className={cn(small, "flex items-center gap-1.5")}>
              {f.icon ? (
                <span aria-hidden className="flex [&_svg]:size-3">
                  {f.icon}
                </span>
              ) : null}
              {f.label}
            </span>
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
              <span
                className={cn(
                  "text-pw-ink min-w-0 font-semibold",
                  f.figure
                    ? "text-[1.375rem] leading-none tracking-[-0.01em] tabular-nums in-data-[density=desk]:text-[1.1875rem]"
                    : "text-[0.9375rem] leading-snug in-data-[density=desk]:text-[0.875rem]",
                )}
              >
                {f.value}
              </span>
              {f.unit ? (
                <span className="text-pw-ink-3 text-[0.875rem] font-medium in-data-[density=desk]:text-[0.8125rem]">
                  {f.unit}
                </span>
              ) : null}
              {f.caption ? <span className={small}>{f.caption}</span> : null}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── BpClass ────────────────────────────────────────────────────────────────────────────────────────

/**
 * Where a blood pressure falls among its classes (owner comment, 3 Dec 2026: "a blood pressure classification
 * selector"): the classes in order, each with its word and range from the engine's reference
 * (`ADULT_BP_CLINICAL`), the reading's class filled with a tick. It follows the numbers; nobody sets it by hand, so
 * the class can never disagree with the reading. Before both numbers are in, none is filled. Neutral fills: the
 * VitalVerdict beside it carries the amber.
 */
export function BpClass({
  label,
  classes,
  value,
  className,
}: {
  /** "Class" */
  label: string;
  classes: readonly { key: string; word: string; range?: string }[];
  /** The reading's class, or null before both numbers are in. */
  value: string | null;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <span id={id} className={CAPTION}>
        {label}
      </span>
      <ol
        aria-labelledby={id}
        className={cn(
          "bg-pw-line border-pw-line grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border sm:grid-cols-5",
          // Two across on a phone: an odd last class takes the whole row, so no empty cell shows.
          "[&>li:last-child:nth-child(odd)]:col-span-2 sm:[&>li:last-child:nth-child(odd)]:col-span-1",
        )}
      >
        {classes.map((c) => {
          const on = c.key === value;
          return (
            <li
              key={c.key}
              aria-current={on ? "true" : undefined}
              className={cn(
                "flex min-w-0 flex-col justify-center gap-0.5 px-2.5 py-1.5",
                on ? "bg-pw-act text-pw-on-act" : "bg-pw-surface text-pw-ink-2",
              )}
            >
              <span className="flex items-center gap-1 text-[0.8125rem] leading-tight font-semibold in-data-[density=desk]:text-[0.75rem]">
                {on ? (
                  <CheckIcon {...ICON} strokeWidth={2.6} className="size-3.5 shrink-0" />
                ) : null}
                {c.word}
              </span>
              {c.range ? (
                <span className="text-[0.6875rem] tabular-nums opacity-80">{c.range}</span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
