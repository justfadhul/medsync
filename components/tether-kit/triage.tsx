"use client";

import type { Option } from "./choose";
import type { MenuEntry } from "./lookup";
import type { ReactNode } from "react";
import { Fragment, useId } from "react";
import { PreviewCard } from "@base-ui/react/preview-card";
import { Select as BaseSelect } from "@base-ui/react/select";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  ClockIcon,
  FlagIcon,
  MessageSquareQuoteIcon,
  SirenIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { buttonClass } from "./button";
import { Checkbox, Select } from "./choose";
import { FOCUS, FORCED_EDGE, ICON, POPUP, POPUP_ROW, PRESS, STATE } from "./core";
import { Avatar } from "./data";
import { Dialog } from "./interrupt";
import { Menu } from "./lookup";
import { useDensity } from "./root";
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
  /**
   * Recommendations shown in full; the rest open from `moreLabel` ("+4 more") in the wide centred Dialog, one
   * column, each separated by a line (owner comments, 3 Dec 2026: landscape, then "everything in one column, just
   * separated by a line, the width full"), so the step never stretches.
   */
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
                <Dialog
                  wide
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
                  <ul className="divide-pw-line -mx-3.5 flex flex-col divide-y">
                    {rest.map((r) => rec(r))}
                  </ul>
                </Dialog>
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
  explain,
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
  /**
   * What set a level, on hover and keyboard focus of its toggle (owner comment, 3 Dec 2026: "on hover, show a mapping
   * of which parameters contributed"): a LevelWhy, usually for the engine's level only. Touch shows nothing, so
   * the same facts stay in the result above.
   */
  explain?: Partial<Record<Level, ReactNode>>;
  className?: string;
}) {
  const id = useId();
  const density = useDensity();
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
            const button = (
              <button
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
            const card = explain?.[l.level];
            if (!card) return <Fragment key={l.level}>{button}</Fragment>;
            return (
              <PreviewCard.Root key={l.level}>
                <PreviewCard.Trigger delay={250} closeDelay={100} render={button} />
                <PreviewCard.Portal>
                  <PreviewCard.Positioner
                    side="top"
                    sideOffset={8}
                    collisionPadding={16}
                    className="z-[70] outline-none"
                    data-pw=""
                    data-density={density}
                  >
                    <PreviewCard.Popup
                      className={cn(
                        "bg-pw-raised border-pw-line shadow-pw-float font-pw w-[24rem] max-w-[calc(100vw-2rem)] rounded-[14px] border p-3.5",
                        "ease-expo-out origin-[var(--transform-origin)] transition-[opacity,scale] duration-150",
                        "data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0",
                        "motion-reduce:transition-opacity motion-reduce:data-[starting-style]:scale-100",
                      )}
                    >
                      {card}
                    </PreviewCard.Popup>
                  </PreviewCard.Positioner>
                </PreviewCard.Portal>
              </PreviewCard.Root>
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
 * input", "unnecessarily too big", then "a better way to display this"). A profile header on a soft tint, no grid of
 * boxes: the person at the left (initials, the name, sex and age, the code in mono), then each fact as an item led by
 * its icon in a small round mark, its label in small capitals over the value. A `figure` fact (the wait) sits at the
 * right end with its number larger, as a vital's reading does. On a narrow screen the facts wrap under the person.
 */
export function TriagePerson({
  name,
  meta,
  code,
  facts,
  className,
}: {
  name: string;
  /** "Male · 38" */
  meta?: string;
  /** "CJVTC4", in mono. */
  code?: string;
  facts: readonly PersonFact[];
  className?: string;
}) {
  const small =
    "text-pw-ink-3 text-[0.6875rem] font-semibold tracking-[0.08em] uppercase in-data-[density=desk]:text-[0.625rem]";
  return (
    <div className={cn("@container/person", className)}>
      <div className="bg-pw-surface-2 flex flex-col gap-3 rounded-[16px] px-4 py-3 in-data-[density=desk]:rounded-[14px] in-data-[density=desk]:py-2.5 @[44rem]/person:flex-row @[44rem]/person:items-center @[44rem]/person:gap-6">
        <div className="flex min-w-0 items-center gap-3 @[44rem]/person:max-w-[18rem]">
          <Avatar name={name} className="size-10 text-[0.875rem] in-data-[density=desk]:size-9" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-pw-ink text-[1.125rem] leading-tight font-semibold in-data-[density=desk]:text-[1rem]">
              {name}
            </span>
            {meta || code ? (
              <span className="text-pw-ink-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.8125rem] tabular-nums in-data-[density=desk]:text-[0.75rem]">
                {meta ? <span>{meta}</span> : null}
                {code ? (
                  <span className="bg-pw-surface text-pw-ink rounded-[6px] px-1.5 font-mono text-[0.75rem] tracking-[0.04em] in-data-[density=desk]:text-[0.6875rem]">
                    {code}
                  </span>
                ) : null}
              </span>
            ) : null}
          </span>
        </div>
        <ul className="border-pw-line flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-3 border-t pt-3 @[44rem]/person:border-t-0 @[44rem]/person:border-l @[44rem]/person:pt-0 @[44rem]/person:pl-6">
          {facts.map((f) => (
            <li
              key={f.label}
              className={cn(
                "flex min-w-0 items-center gap-2.5",
                f.figure && "@[44rem]/person:ml-auto",
              )}
            >
              {f.icon ? (
                <span
                  aria-hidden
                  className="bg-pw-surface text-pw-ink-2 grid size-8 shrink-0 place-items-center rounded-full in-data-[density=desk]:size-7 [&_svg]:size-4 in-data-[density=desk]:[&_svg]:size-3.5"
                >
                  {f.icon}
                </span>
              ) : null}
              <span className="flex min-w-0 flex-col">
                <span className={small}>{f.label}</span>
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                  <span
                    className={cn(
                      "text-pw-ink min-w-0 font-semibold",
                      f.figure
                        ? "text-[1.375rem] leading-none tracking-[-0.01em] tabular-nums in-data-[density=desk]:text-[1.25rem]"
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
                  {f.caption ? (
                    <span className="text-pw-ink-3 text-[0.75rem] tabular-nums in-data-[density=desk]:text-[0.6875rem]">
                      {f.caption}
                    </span>
                  ) : null}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ─── BpClass ────────────────────────────────────────────────────────────────────────────────────────

/** A class's flag: inside the healthy range (green, a tick) or outside it (amber, a mark). */
export type BpTone = "in" | "flag";

/**
 * Where a blood pressure falls among its classes (owner comments, 3 Dec 2026: "a blood pressure classification
 * selector", "a select for classification bodies", "interpretation should be of flagging colors as a fill"): the
 * classes in order, each with its word and range, the reading's class filled with its flag. A class inside the
 * healthy range fills green with a tick; one outside it fills amber with a mark, severe included (on the desk red is
 * kept for a life threat). It follows the numbers; nobody sets it by hand, so the class can never disagree with the
 * reading. `schemes` adds a select for the body whose classes are shown (the engine's reference, ACC/AHA, ESH, ISH,
 * ESC); the classes, ranges and the class are passed in for the chosen one. Before both numbers are in, none is
 * filled. Any number of classes: one row on a wide screen, two across on a phone.
 */
export function BpClass({
  label,
  classes,
  value,
  schemes,
  scheme,
  onSchemeChange,
  schemeLabel,
  note,
  className,
}: {
  /** "Class" */
  label: string;
  classes: readonly { key: string; word: string; range?: string; tone?: BpTone }[];
  /** The reading's class, or null before both numbers are in. */
  value: string | null;
  /** The bodies whose classes can be shown. */
  schemes?: readonly Option[];
  scheme?: string;
  onSchemeChange?: (scheme: string) => void;
  /** Spoken name of the select: "Classification". */
  schemeLabel?: string;
  /** Under the classes: where the ranges come from. */
  note?: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span id={id} className={CAPTION}>
          {label}
        </span>
        {schemes && schemes.length > 1 ? (
          <label className="w-full max-w-[15rem] min-w-0">
            {schemeLabel ? <span className="sr-only">{schemeLabel}</span> : null}
            <Select
              options={schemes}
              value={scheme ?? schemes[0]?.value}
              onValueChange={(v) => v && onSchemeChange?.(v)}
              width="m"
              className="min-h-9 text-[0.8125rem] in-data-[density=desk]:min-h-8"
            />
          </label>
        ) : null}
      </div>
      <ol
        aria-labelledby={id}
        className={cn(
          "bg-pw-line border-pw-line grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none",
          // Two across on a phone: an odd last class takes the whole row, so no empty cell shows.
          "[&>li:last-child:nth-child(odd)]:col-span-2 sm:[&>li:last-child:nth-child(odd)]:col-span-1",
        )}
      >
        {classes.map((c) => {
          const on = c.key === value;
          const flag = c.tone === "flag";
          return (
            <li
              key={c.key}
              aria-current={on ? "true" : undefined}
              data-tone={on ? (c.tone ?? "in") : undefined}
              className={cn(
                "flex min-w-0 flex-col justify-center gap-0.5 px-2.5 py-1.5",
                !on
                  ? "bg-pw-surface text-pw-ink-2"
                  : flag
                    ? "bg-pw-caution-tint text-pw-caution-text"
                    : "bg-pw-stable-tint text-pw-stable-text",
                on && FORCED_EDGE,
              )}
            >
              <span className="flex items-center gap-1 text-[0.8125rem] leading-tight font-semibold in-data-[density=desk]:text-[0.75rem]">
                {on ? (
                  flag ? (
                    <TriangleAlertIcon {...ICON} strokeWidth={2.4} className="size-3.5 shrink-0" />
                  ) : (
                    <CheckIcon {...ICON} strokeWidth={2.6} className="size-3.5 shrink-0" />
                  )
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
      {note ? (
        <p className="text-pw-ink-3 text-[0.75rem] in-data-[density=desk]:text-[0.6875rem]">
          {note}
        </p>
      ) : null}
    </div>
  );
}

// ─── GcsInput ───────────────────────────────────────────────────────────────────────────────────────

export interface GcsPart {
  key: string;
  /** "Eye" */
  label: string;
  /** "E", for the sum's spelling ("E4 V4 M6"). */
  short: string;
  /** Highest score first: { score: 4, word: "Spontaneous" }. */
  options: readonly { score: number; word: string }[];
}

const TONE_FILL = {
  in: "bg-pw-stable-tint text-pw-stable-text border-pw-stable-text",
  flag: "bg-pw-caution-tint text-pw-caution-text border-pw-caution-text",
} as const;

function ToneMark({ tone }: { tone: BpTone }) {
  return tone === "flag" ? (
    <TriangleAlertIcon {...ICON} strokeWidth={2.4} className="size-3.5 shrink-0" />
  ) : (
    <CheckIcon {...ICON} strokeWidth={2.6} className="size-3.5 shrink-0" />
  );
}

/**
 * The Glasgow Coma Scale (owner comments, 3 Dec 2026: "add GCS", "either GCS or ACVPU", "unnecessarily big",
 * "flagging colours", "a better and more sensible way to display this"): the three parts side by side, as a GCS
 * chart reads (eye, verbal, motor), each one field showing its score and its words ("4 · Confused") and opening the
 * part's list, best first, each score with its words. The sum sits at the top right with its spelling
 * ("14 /15 · E4 V4 M6"). `judge` fills a chosen part and `totalTone` the sum: green with a tick or amber with a mark
 * (red stays for a life threat), always beside the words. Three across from 28rem, stacked below. The kit judges
 * nothing: the caller says what is in range.
 */
export function GcsInput({
  label,
  parts,
  value,
  onChange,
  totalLabel,
  placeholder,
  judge,
  totalTone,
  className,
}: {
  /** "Glasgow Coma Scale" */
  label: string;
  parts: readonly GcsPart[];
  value: Readonly<Record<string, number | null | undefined>>;
  onChange: (key: string, score: number) => void;
  /** "Total" */
  totalLabel: string;
  /** In a part not yet chosen: "Choose". */
  placeholder: string;
  /** A chosen score's flag: "in" (the part's best) or "flag". */
  judge?: (key: string, score: number) => BpTone;
  /** The sum's flag, once every part is in. */
  totalTone?: BpTone;
  className?: string;
}) {
  const id = useId();
  const density = useDensity();
  const done = parts.every((p) => value[p.key] != null);
  const total = done ? parts.reduce((n, p) => n + (value[p.key] ?? 0), 0) : null;
  const max = parts.reduce((n, p) => n + Math.max(0, ...p.options.map((o) => o.score)), 0);
  const sumTone = done ? totalTone : undefined;
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      className={cn("@container/gcs flex min-w-0 flex-col gap-2", className)}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span id={`${id}-label`} className={CAPTION}>
          {label}
        </span>
        <span
          aria-live="polite"
          data-tone={sumTone}
          className={cn(
            "flex items-baseline gap-1.5 rounded-[8px] px-2 py-0.5",
            sumTone ? cn(TONE_FILL[sumTone], FORCED_EDGE) : "text-pw-ink",
          )}
        >
          {sumTone ? (
            <span className="self-center">
              <ToneMark tone={sumTone} />
            </span>
          ) : null}
          <span className="text-[0.75rem] font-semibold">{totalLabel}</span>
          <span className="text-[1.125rem] leading-none font-semibold tabular-nums">
            {total ?? "–"}
          </span>
          <span className="text-[0.75rem] tabular-nums opacity-80">/{max}</span>
          {done ? (
            <span className="pl-0.5 font-mono text-[0.75rem] tabular-nums opacity-80">
              {parts.map((p) => `${p.short}${value[p.key]}`).join(" ")}
            </span>
          ) : null}
        </span>
      </div>
      <div className="grid gap-1.5 @[28rem]/gcs:grid-cols-3">
        {parts.map((p) => {
          const chosen = p.options.find((o) => o.score === value[p.key]);
          const tone = chosen && judge ? judge(p.key, chosen.score) : undefined;
          return (
            <BaseSelect.Root
              key={p.key}
              items={p.options.map((o) => ({
                value: String(o.score),
                label: `${o.score} · ${o.word}`,
              }))}
              value={chosen ? String(chosen.score) : null}
              onValueChange={(v) => v != null && onChange(p.key, Number(v))}
            >
              <BaseSelect.Trigger
                aria-labelledby={`${id}-${p.key}`}
                data-tone={tone}
                className={cn(
                  "border-pw-line-strong bg-pw-surface text-pw-ink relative flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-1 text-left",
                  "in-data-[density=desk]:min-h-11 in-data-[density=desk]:px-2.5",
                  "data-[popup-open]:border-pw-focus",
                  tone && TONE_FILL[tone],
                  FOCUS,
                  STATE,
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    id={`${id}-${p.key}`}
                    className="text-[0.6875rem] leading-tight font-semibold tracking-[0.06em] uppercase opacity-75"
                  >
                    {p.short} · {p.label}
                  </span>
                  <span className="flex min-w-0 items-baseline gap-1 text-[0.875rem] leading-tight font-semibold in-data-[density=desk]:text-[0.8125rem] [&>svg]:self-center">
                    {tone ? <ToneMark tone={tone} /> : null}
                    {chosen ? (
                      <>
                        <span className="tabular-nums">{chosen.score}</span>
                        <span aria-hidden className="opacity-60">
                          ·
                        </span>
                        <span className="min-w-0">{chosen.word}</span>
                      </>
                    ) : (
                      <span className="text-pw-ink-4 font-normal">{placeholder}</span>
                    )}
                  </span>
                </span>
                <BaseSelect.Icon className="grid shrink-0 place-items-center opacity-70">
                  <ChevronsUpDownIcon {...ICON} className="size-4" />
                </BaseSelect.Icon>
              </BaseSelect.Trigger>
              <BaseSelect.Portal>
                <BaseSelect.Positioner
                  sideOffset={6}
                  alignItemWithTrigger={false}
                  className="z-[70] outline-none"
                  data-pw=""
                  data-density={density}
                >
                  <BaseSelect.Popup
                    className={cn(
                      POPUP,
                      "max-h-[min(24rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto",
                    )}
                  >
                    <BaseSelect.List>
                      {p.options.map((o) => (
                        <BaseSelect.Item
                          key={o.score}
                          value={String(o.score)}
                          className={POPUP_ROW}
                        >
                          <span className="text-pw-ink-2 w-4 shrink-0 text-right font-semibold tabular-nums">
                            {o.score}
                          </span>
                          <BaseSelect.ItemText className="min-w-0 flex-1">
                            {o.word}
                          </BaseSelect.ItemText>
                          <BaseSelect.ItemIndicator className="text-pw-accent-text">
                            <CheckIcon {...ICON} strokeWidth={2.2} className="size-4" />
                          </BaseSelect.ItemIndicator>
                        </BaseSelect.Item>
                      ))}
                    </BaseSelect.List>
                  </BaseSelect.Popup>
                </BaseSelect.Positioner>
              </BaseSelect.Portal>
            </BaseSelect.Root>
          );
        })}
      </div>
    </div>
  );
}

// ─── IndicatorTiles ─────────────────────────────────────────────────────────────────────────────────

export interface Indicator {
  key: string;
  /** "Shock index" */
  label: string;
  /** "0.94", or null until its inputs are in. */
  value: string | null;
  unit?: string;
  /** How it is worked out, or what it needs: "Pulse ÷ systolic · over 0.9 occult". */
  caption?: string;
  /** The engine's flag: "in" range or "flag"; none for a number the engine does not judge (MAP). */
  tone?: BpTone;
  /** The flag's words: "Occult shock", "Normal". */
  word?: string;
}

/**
 * Other triage indicators beside the level (owner comment, 3 Dec 2026: "put other triage indicators like shock
 * index"): each a small tile with its name, its number, the engine's word and how it is worked out. A flagged tile
 * fills amber with a mark, as a flagged vital does; one in range shows its word green with a tick; one the engine
 * does not judge stays plain. Every number and word is the engine's (`derived`); the kit computes nothing.
 */
export function IndicatorTiles({
  label,
  items,
  className,
}: {
  /** Names the list: "Other indicators". */
  label: string;
  items: readonly Indicator[];
  className?: string;
}) {
  return (
    <ul
      aria-label={label}
      className={cn("@container/ind grid grid-cols-2 gap-2 @[30rem]/ind:grid-cols-3", className)}
    >
      {items.map((it) => {
        const flag = it.value != null && it.tone === "flag";
        return (
          <li
            key={it.key}
            data-tone={it.value != null ? it.tone : undefined}
            className={cn(
              "flex min-w-0 flex-col gap-1 rounded-[12px] border px-3 py-2",
              flag
                ? "bg-pw-caution-tint text-pw-caution-text border-pw-caution-text"
                : "bg-pw-surface border-pw-line text-pw-ink",
            )}
          >
            <span className="text-[0.6875rem] font-semibold tracking-[0.06em] uppercase opacity-75">
              {it.label}
            </span>
            <span className="flex items-baseline gap-1">
              <span className="text-[1.25rem] leading-none font-semibold tabular-nums in-data-[density=desk]:text-[1.125rem]">
                {it.value ?? "–"}
              </span>
              {it.unit && it.value != null ? (
                <span className="text-[0.75rem] opacity-80">{it.unit}</span>
              ) : null}
            </span>
            {it.value != null && it.word ? (
              <span
                className={cn(
                  "flex items-center gap-1 self-start text-[0.8125rem] font-semibold in-data-[density=desk]:text-[0.75rem]",
                  it.tone === "in" && "text-pw-stable-text",
                )}
              >
                {it.tone ? <ToneMark tone={it.tone} /> : null}
                {it.word}
              </span>
            ) : null}
            {it.caption ? (
              <span
                className={cn(
                  "text-[0.6875rem] leading-snug",
                  flag ? "opacity-85" : "text-pw-ink-3",
                )}
              >
                {it.caption}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

// ─── LevelWhy ───────────────────────────────────────────────────────────────────────────────────────

/**
 * What set a level, for LevelPick's `explain` (owner comment, 3 Dec 2026: "a mapping of which parameters contributed
 * to the classification"): the level with its word, the engine's reasons in order, then each scored parameter as a
 * row (its name, the engine's band, "RR 24 = +2", and its points), a row that added points filled amber with a mark,
 * and the total at the foot. Every word is the engine's or the screen's.
 */
export function LevelWhy({
  title,
  reasons,
  rows,
  totalLabel,
  total,
  className,
}: {
  /** "What set L2 · Orange" */
  title: ReactNode;
  /** The engine's reasoning, first the deciding one. */
  reasons?: readonly string[];
  /** The scored parameters. */
  rows?: readonly { key: string; label: string; band: string; points: number }[];
  /** "NEWS2" */
  totalLabel?: string;
  total?: number;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2.5", className)}>
      <div className="text-pw-ink text-[0.9375rem] font-semibold in-data-[density=desk]:text-sm">
        {title}
      </div>
      {reasons?.length ? (
        <ul className="text-pw-ink-2 flex list-disc flex-col gap-1 pl-4 text-[0.8125rem] leading-snug in-data-[density=desk]:text-xs">
          {reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : null}
      {rows?.length ? (
        <table className="w-full border-separate border-spacing-y-0.5 text-[0.8125rem] in-data-[density=desk]:text-xs">
          <tbody>
            {rows.map((r) => {
              const added = r.points > 0;
              return (
                <tr
                  key={r.key}
                  data-added={added ? "" : undefined}
                  className={added ? "bg-pw-caution-tint text-pw-caution-text" : "text-pw-ink-2"}
                >
                  <th scope="row" className="rounded-l-[6px] px-2 py-1 text-left font-semibold">
                    <span className="flex items-center gap-1.5">
                      {added ? (
                        <TriangleAlertIcon
                          {...ICON}
                          strokeWidth={2.4}
                          className="size-3.5 shrink-0"
                        />
                      ) : (
                        <span aria-hidden className="size-3.5 shrink-0" />
                      )}
                      {r.label}
                    </span>
                  </th>
                  <td className="px-2 py-1 tabular-nums">{r.band}</td>
                  <td className="rounded-r-[6px] px-2 py-1 text-right font-semibold tabular-nums">
                    {added ? `+${r.points}` : "0"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {totalLabel != null && total != null ? (
            <tfoot>
              <tr className="text-pw-ink">
                <th
                  scope="row"
                  colSpan={2}
                  className="border-pw-line border-t px-2 pt-1.5 text-left font-semibold"
                >
                  {totalLabel}
                </th>
                <td className="border-pw-line border-t px-2 pt-1.5 text-right font-semibold tabular-nums">
                  {total}
                </td>
              </tr>
            </tfoot>
          ) : null}
        </table>
      ) : null}
    </div>
  );
}

// ─── SendSplit ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The pop-up's one action with where it goes (owner comment, 3 Dec 2026: "remove this send to section, and let the
 * send button play the role of this"): the main button sends ("Send to General OPD · L2 · Orange"); the chevron
 * beside it opens a Menu of where to (clinics, then doctors), the current one ticked. The menu stays open to use
 * while sending is not yet possible; the reason sits under the pair.
 */
export function SendSplit({
  children,
  onSend,
  disabledReason,
  menuLabel,
  items,
  className,
}: {
  /** "Send to General OPD · L2 · Orange" */
  children: ReactNode;
  onSend: () => void;
  disabledReason?: string;
  /** Names the chevron: "Change where to send". */
  menuLabel: string;
  items: readonly MenuEntry[];
  className?: string;
}) {
  const reasonId = useId();
  const off = Boolean(disabledReason);
  return (
    <span className={cn("inline-flex max-w-full flex-col items-end gap-1.5", className)}>
      <span className="inline-flex max-w-full items-stretch gap-0.5">
        <button
          type="button"
          aria-disabled={off || undefined}
          aria-describedby={off ? reasonId : undefined}
          onClick={() => {
            if (!off) onSend();
          }}
          className={cn(buttonClass("primary", "l", off), "rounded-r-[6px]")}
        >
          {children}
        </button>
        <Menu
          align="end"
          items={items}
          trigger={
            <button
              type="button"
              aria-label={menuLabel}
              className={cn(
                buttonClass("primary", "l"),
                "rounded-l-[6px] px-3.5 in-data-[density=desk]:px-2.5",
              )}
            >
              <ChevronDownIcon {...ICON} strokeWidth={2.2} />
            </button>
          }
        />
      </span>
      {off ? (
        <span
          id={reasonId}
          className="text-pw-ink-2 text-[0.8125rem] leading-[1.4] font-medium in-data-[density=desk]:text-xs"
        >
          {disabledReason}
        </span>
      ) : null}
    </span>
  );
}
