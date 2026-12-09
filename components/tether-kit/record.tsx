"use client";

import type { Option } from "./form";
import type { Health } from "./health";
import type { IconMeaning } from "./icons";
import type { ComboOption } from "./inputs";
import type { WorkState } from "./tag";
import type { ReactNode } from "react";
import { useState } from "react";
import { CheckIcon, LockIcon } from "lucide-react";

import { Button } from "./button";
import { cx, EASE, FOCUS, ICON, LABEL, NUM, ONE_LINE, TOUCH } from "./core";
import { Checkbox, Segments, Select } from "./form";
import { HEALTH_FILL, HEALTH_TEXT } from "./health";
import { IC } from "./icons";
import { Combobox, NumberInput, ScaleInput } from "./inputs";
import { Avatar } from "./surface";
import { Code } from "./table";
import { ScoreChip, StatusTag, Tag } from "./tag";

const ROW =
  "flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-tk-line py-1.5 last:border-b-0";
const MISSING = "text-cap text-tk-ink-3";

/* ─── Lists and lines ───────────────────────────────────────────────────────────────────────────────── */

/** A patient in any list. Always the name and a second identifier (rule K7); then place, score and tags. */
export function PatientRow({
  name,
  who,
  code,
  place,
  score,
  tags,
  aside,
  onOpen,
}: {
  name: string;
  who: string;
  code?: string;
  place?: string;
  score?: ReactNode;
  tags?: ReactNode;
  aside?: ReactNode;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <Avatar name={name} />
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="text-ui text-tk-ink font-medium">{name}</span>
        <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-x-2">
          {who}
          {code ? <Code>{code}</Code> : null}
          {place ? <span>{place}</span> : null}
        </span>
      </span>
    </>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className={cx(
            "rounded-ctl hover:bg-tk-hover flex min-w-48 flex-1 cursor-pointer items-center gap-2",
            TOUCH,
            FOCUS,
            EASE,
          )}
        >
          {body}
        </button>
      ) : (
        <span className="flex min-w-48 flex-1 items-center gap-2">{body}</span>
      )}
      {tags ? <span className="flex flex-wrap gap-1">{tags}</span> : null}
      {score}
      {aside}
    </div>
  );
}

export interface Allergy {
  substance: string;
  /** What happened: "rash", "wheeze". null = the reaction was not recorded. */
  reaction: string | null;
  severity?: string;
  confirmed?: string;
}
export type AllergyState =
  | { state: "listed"; items: readonly Allergy[] }
  | { state: "none_known" | "not_recorded" | "unable_to_assess"; words: string };
/** Allergies in full: substance, reaction, severity, who confirmed and when. "None known" and "not recorded" are different. */
export function AllergyList({
  allergies,
  noReaction = "Reaction not recorded",
}: {
  allergies: AllergyState;
  noReaction?: string;
}) {
  if (allergies.state !== "listed")
    return allergies.state === "none_known" ? (
      <p className="text-ui text-tk-ink m-0">{allergies.words}</p>
    ) : (
      <StatusTag tone="caution">{allergies.words}</StatusTag>
    );
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {allergies.items.map((a) => (
        <li key={a.substance} className={ROW}>
          <StatusTag tone="caution">{a.substance}</StatusTag>
          <span className="text-ui text-tk-ink min-w-0 flex-1">
            {a.reaction ?? <span className={MISSING}>{noReaction}</span>}
            {a.severity ? <span className="text-tk-ink-2"> · {a.severity}</span> : null}
          </span>
          {a.confirmed ? <span className="text-cap text-tk-ink-3">{a.confirmed}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export interface Problem {
  key: string;
  name: string;
  since?: string;
  state: "active" | "resolved";
  note?: string;
}
/** Problems, active first, each with since when. Active and resolved are work states, so cool tags (rule T2). */
export function ProblemList({
  problems,
  words,
  empty,
}: {
  problems: readonly Problem[];
  words: { active: string; resolved: string };
  empty: string;
}) {
  if (!problems.length) return <p className={cx("m-0", MISSING)}>{empty}</p>;
  const ordered = [...problems].sort((a, b) =>
    a.state === b.state ? 0 : a.state === "active" ? -1 : 1,
  );
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {ordered.map((p) => (
        <li key={p.key} className={ROW}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className={cx(
                "text-ui",
                p.state === "active" ? "text-tk-ink font-medium" : "text-tk-ink-2",
              )}
            >
              {p.name}
            </span>
            {p.note ? <span className="text-cap text-tk-ink-3">{p.note}</span> : null}
          </span>
          {p.since ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{p.since}</span> : null}
          <Tag state={p.state === "active" ? "doing" : "done"}>{words[p.state]}</Tag>
        </li>
      ))}
    </ul>
  );
}

export interface Medicine {
  key: string;
  name: string;
  /** null = no dose recorded. The part never invents or rounds one (rule K4). */
  dose: string | null;
  route?: string;
  frequency?: string;
  duration?: string;
  note?: string;
}
/** One medicine exactly as it will read: name, dose, route, frequency, duration, in that order every time. */
export function MedicineLine({
  medicine: m,
  noDose = "Dose not recorded",
  aside,
}: {
  medicine: Medicine;
  noDose?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-ui text-tk-ink font-semibold">{m.name}</span>
      {m.dose ? (
        <span className={cx("text-ui text-tk-ink font-medium", NUM)}>{m.dose}</span>
      ) : (
        <span className={MISSING}>{noDose}</span>
      )}
      {[m.route, m.frequency, m.duration].filter(Boolean).map((x) => (
        <span key={x} className="text-ui text-tk-ink-2">
          {x}
        </span>
      ))}
      {m.note ? <span className="text-cap text-tk-ink-3 w-full">{m.note}</span> : null}
      {aside ? <span className="ml-auto">{aside}</span> : null}
    </div>
  );
}
/** Medicines in groups (current, stopped, from home), each line the same shape. An empty group says so. */
export function MedicineList({
  groups,
  empty,
  noDose,
}: {
  groups: readonly {
    key: string;
    title: string;
    items: readonly (Medicine & { tag?: ReactNode })[];
  }[];
  empty: string;
  noDose?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {groups.map((g) => (
        <section key={g.key}>
          <h4 className={cx("m-0 pb-0.5", LABEL)}>{g.title}</h4>
          {g.items.length ? (
            <ul className="m-0 flex list-none flex-col p-0">
              {g.items.map((m) => (
                <li key={m.key} className="border-tk-line border-b py-1 last:border-b-0">
                  <MedicineLine medicine={m} noDose={noDose} aside={m.tag} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={cx("m-0", MISSING)}>{empty}</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** Where a value sits against its reference range: the range as a band, the value as a mark. Ink only; the flag carries the judgement. */
export function RangeBar({
  value,
  low,
  high,
  label,
}: {
  value: number;
  low: number;
  high: number;
  label: string;
}) {
  const span = high - low || 1;
  const lo = low - span * 0.5;
  const pos = Math.min(100, Math.max(0, ((value - lo) / (span * 2)) * 100));
  return (
    <span
      role="img"
      aria-label={label}
      className="bg-tk-sunk relative block h-2 w-20 shrink-0 rounded-full"
    >
      <span className="bg-tk-line-strong absolute inset-y-0 left-1/4 w-1/2" />
      <span
        className="bg-tk-ink absolute -top-0.5 h-3 w-0.5 rounded-full"
        style={{ left: `${pos}%` }}
      />
    </span>
  );
}
export interface Result {
  key: string;
  name: string;
  /** null = pending or not done; `pending` says which. */
  value: number | string | null;
  unit?: string;
  /** The reference range, from the lab's own signed source. With none, no bar is drawn. */
  range?: { low: number; high: number };
  /** The lab's or the rule's flag. With none the value is plain (rule C3). */
  flag?: { tone: Health; word: string };
  previous?: { value: number | string; at: string };
  pending?: string;
}
/** A lab value: name, number and unit, its range, the flag, and the value before it. */
export function ResultRow({ result: r }: { result: Result }) {
  return (
    <div className="border-tk-line grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-b py-1 last:border-b-0 @md:grid-cols-[minmax(0,1fr)_7rem_5rem_6rem_6rem]">
      <span className="text-ui text-tk-ink">{r.name}</span>
      <span className="text-ui text-right">
        {r.value == null ? (
          <span className={MISSING}>{r.pending ?? "Pending"}</span>
        ) : (
          <>
            <span className={cx("text-tk-ink font-semibold", NUM)}>{r.value}</span>
            {r.unit ? <span className="text-cap text-tk-ink-3"> {r.unit}</span> : null}
          </>
        )}
      </span>
      <span className="hidden justify-end @md:flex">
        {r.range && typeof r.value === "number" ? (
          <RangeBar
            value={r.value}
            low={r.range.low}
            high={r.range.high}
            label={`Range ${r.range.low} to ${r.range.high}`}
          />
        ) : null}
      </span>
      <span className={cx("text-cap text-tk-ink-3", NUM)}>
        {r.range ? `${r.range.low}–${r.range.high}` : null}
      </span>
      <span className="flex items-center justify-end gap-2">
        {r.flag ? <StatusTag tone={r.flag.tone}>{r.flag.word}</StatusTag> : null}
        {r.previous ? (
          <span className={cx("text-cap text-tk-ink-3", NUM)} title={r.previous.at}>
            was {r.previous.value}
          </span>
        ) : null}
      </span>
    </div>
  );
}
/** A set of results that belong together, with when it was collected and how many are flagged. */
export function ResultPanel({
  title,
  collected,
  results,
  flagged,
  empty,
}: {
  title: string;
  collected: string;
  results: readonly Result[];
  flagged: (n: number) => string;
  /** What the panel says when no result has come back: "Sent, no results yet". */
  empty?: string;
}) {
  const n = results.filter((r) => r.flag).length;
  return (
    <section className="@container flex flex-col">
      <header className="flex flex-wrap items-baseline gap-x-2 pb-1">
        <h4 className="text-ui text-tk-ink m-0 font-semibold">{title}</h4>
        <span className="text-cap text-tk-ink-3">{collected}</span>
        {n ? <span className="text-cap text-tk-ink ml-auto font-medium">{flagged(n)}</span> : null}
      </header>
      {!results.length && empty ? <p className={cx("m-0", MISSING)}>{empty}</p> : null}
      {results.map((r) => (
        <ResultRow key={r.key} result={r} />
      ))}
    </section>
  );
}
/** A result that must be acknowledged: what it is, who was told and when, and the one button. Once done it says by whom. */
export function CriticalResult({
  result,
  word,
  told,
  acknowledged,
  action,
}: {
  result: Result;
  word: string;
  told?: string;
  acknowledged?: string;
  action?: ReactNode;
}) {
  return (
    <div
      role={acknowledged ? undefined : "alert"}
      className="rounded-card border-tk-line-strong bg-tk-surface flex flex-wrap items-center gap-x-3 gap-y-1 border px-3 py-2"
    >
      <StatusTag tone="critical">{word}</StatusTag>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink">
          {result.name} <span className={cx("font-semibold", NUM)}>{result.value}</span>
          {result.unit ? <span className="text-cap text-tk-ink-3"> {result.unit}</span> : null}
        </span>
        {told ? <span className="text-cap text-tk-ink-3">{told}</span> : null}
      </span>
      {acknowledged ? (
        <span className="text-cap text-tk-ink-2 inline-flex items-center gap-1">
          <CheckIcon {...ICON} className="size-3" />
          {acknowledged}
        </span>
      ) : (
        action
      )}
    </div>
  );
}

/** A test or a task that was asked for: what, why, how soon, and where it has got to. */
export function OrderLine({
  what,
  why,
  urgency,
  stage,
  by,
}: {
  what: string;
  why?: string;
  urgency?: string;
  stage: { state: WorkState; words: string };
  by?: string;
}) {
  return (
    <div className={ROW}>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">
          {what}
          {urgency ? <span className="font-semibold"> · {urgency}</span> : null}
        </span>
        {why ? <span className="text-cap text-tk-ink-3">{why}</span> : null}
      </span>
      {by ? <span className="text-cap text-tk-ink-3">{by}</span> : null}
      <Tag state={stage.state}>{stage.words}</Tag>
    </div>
  );
}

/** A task with its due time and owner. Late is said in words and weight, not in red: it is the work that is late (rule C1). */
export function TaskItem({
  title,
  due,
  late,
  owner,
  done,
  onDone,
}: {
  title: string;
  due?: string;
  late?: string;
  owner?: string;
  done: boolean;
  onDone: (done: boolean) => void;
}) {
  return (
    <div className={ROW}>
      <Checkbox
        checked={done}
        onChange={(e) => onDone(e.target.checked)}
        label={<span className={cx(done && "text-tk-ink-3 line-through")}>{title}</span>}
        className="min-w-0 flex-1"
      />
      {late && !done ? <span className="text-cap text-tk-ink font-semibold">{late}</span> : null}
      {due ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{due}</span> : null}
      {owner ? <Avatar name={owner} size="s" /> : null}
    </div>
  );
}

/* ─── Recording ─────────────────────────────────────────────────────────────────────────────────────── */

export interface VitalEntry {
  value: string;
  site?: string;
  /** Why it could not be measured; when set, the number is ignored. */
  unable?: string;
}
/** Record one vital: the number with its unit, the site where it matters, and "unable to measure" with its reason. */
export function VitalInput({
  label,
  unit,
  entry,
  onChange,
  sites,
  reasons,
  words,
  step,
}: {
  label: string;
  unit: string;
  entry: VitalEntry;
  onChange: (e: VitalEntry) => void;
  sites?: readonly Option[];
  reasons: readonly Option[];
  words: { unable: string; site: string; reason: string };
  step?: number;
}) {
  const unable = entry.unable != null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
      {unable ? (
        <Select
          aria-label={`${label}: ${words.reason}`}
          value={entry.unable}
          onChange={(e) => onChange({ ...entry, unable: e.target.value })}
        >
          {reasons.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
      ) : (
        <span className="flex gap-1">
          <span className="min-w-0 flex-1">
            <NumberInput
              label={label}
              unit={unit}
              step={step}
              value={entry.value}
              onChange={(value) => onChange({ ...entry, value })}
            />
          </span>
          {sites ? (
            <Select
              aria-label={`${label}: ${words.site}`}
              value={entry.site ?? ""}
              onChange={(e) => onChange({ ...entry, site: e.target.value })}
              className="w-28"
            >
              {sites.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          ) : null}
        </span>
      )}
      <Checkbox
        label={words.unable}
        checked={unable}
        onChange={(e) =>
          onChange(
            e.target.checked
              ? { ...entry, unable: reasons[0]?.value ?? "" }
              : { value: entry.value, site: entry.site },
          )
        }
      />
    </div>
  );
}

/** Record a full set. The fields are the caller's; the score shown is whatever the engine returns for them (rule K2). */
export function ObsSetForm({
  title,
  children,
  score,
  onRecord,
  record,
  disabledReason,
}: {
  title: string;
  children: ReactNode;
  score: ReactNode;
  onRecord: () => void;
  record: string;
  disabledReason?: string;
}) {
  return (
    <form
      className="@container flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabledReason) onRecord();
      }}
    >
      <h4 className="text-ui text-tk-ink m-0 font-semibold">{title}</h4>
      <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-3">{children}</div>
      <div className="border-tk-line flex flex-wrap items-center gap-3 border-t pt-2">
        <div className="min-w-0 flex-1">{score}</div>
        <Button type="submit" tone="primary" disabledReason={disabledReason}>
          {record}
        </Button>
      </div>
    </form>
  );
}

/** A named scale where every level is written out (ACVPU, GCS parts): one press, and the words stay visible. */
export function ConsciousnessInput<V extends string>({
  label,
  levels,
  value,
  onChange,
}: {
  label: string;
  levels: readonly (Option<V> & { note?: string })[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1">
      <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
      <div className="flex flex-wrap gap-1">
        {levels.map((l) => (
          <button
            key={l.value}
            type="button"
            role="radio"
            aria-checked={l.value === value}
            onClick={() => onChange(l.value)}
            className={cx(
              "rounded-ctl flex min-h-7 flex-col items-start border px-2 py-0.5 text-left",
              TOUCH,
              FOCUS,
              EASE,
              l.value === value
                ? "border-tk-accent-line bg-tk-accent-tint"
                : "border-tk-line-strong bg-tk-surface hover:bg-tk-hover",
            )}
          >
            <span
              className={cx(
                "text-cap font-semibold",
                l.value === value ? "text-tk-accent" : "text-tk-ink",
              )}
            >
              {l.label}
            </span>
            {l.note ? <span className="text-micro text-tk-ink-3">{l.note}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Pain, 0 to 10, with the words for each end. */
export function PainScale({
  value,
  onChange,
  words,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  words: { label: string; none: string; worst: string };
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-cap text-tk-ink-2 font-medium">{words.label}</span>
      <ScaleInput
        label={words.label}
        value={value}
        onChange={onChange}
        low={words.none}
        high={words.worst}
      />
    </div>
  );
}

export interface FluidHour {
  hour: string;
  /** null = no entry this hour, which is not the same as 0 mL. */
  inMl: number | null;
  outMl: number | null;
}
/** Intake and output by hour with the running balance. An hour with no entry says so and is left out of the sums. */
export function FluidBalance({
  hours,
  words,
}: {
  hours: readonly FluidHour[];
  /** `empty` is what the chart says under its headings when no hour has been charted. */
  words: {
    hour: string;
    in: string;
    out: string;
    balance: string;
    total: string;
    none: string;
    empty?: string;
  };
}) {
  const balances = hours.map((_, i) =>
    hours.slice(0, i + 1).reduce((n, h) => n + (h.inMl ?? 0) - (h.outMl ?? 0), 0),
  );
  const totalIn = hours.reduce((n, h) => n + (h.inMl ?? 0), 0);
  const totalOut = hours.reduce((n, h) => n + (h.outMl ?? 0), 0);
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  const th = "h-7 border-b border-tk-line bg-tk-sunk px-3 text-cap font-medium text-tk-ink-3";
  const cell = (v: number | null) =>
    v == null ? (
      <span title={words.none} aria-label={words.none} className="text-tk-ink-4">
        ·
      </span>
    ) : (
      v
    );
  return (
    <div className="overflow-x-auto">
      <table className="text-ui w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className={cx(th, "text-left")}>
              {words.hour}
            </th>
            <th scope="col" className={cx(th, "text-right")}>
              {words.in} mL
            </th>
            <th scope="col" className={cx(th, "text-right")}>
              {words.out} mL
            </th>
            <th scope="col" className={cx(th, "text-right")}>
              {words.balance} mL
            </th>
          </tr>
        </thead>
        <tbody>
          {!hours.length && words.empty ? (
            <tr>
              <td colSpan={4} className={cx("px-3 py-3", MISSING)}>
                {words.empty}
              </td>
            </tr>
          ) : null}
          {hours.map((h, i) => {
            const empty = h.inMl == null && h.outMl == null;
            const running = balances[i]!;
            return (
              <tr key={h.hour} className="border-tk-line border-b">
                <th
                  scope="row"
                  className={cx(
                    "font-tk-mono text-cap text-tk-ink-2 h-7 px-3 text-left font-normal",
                    NUM,
                  )}
                >
                  {h.hour}
                </th>
                <td className={cx("text-tk-ink px-3 text-right", NUM)}>{cell(h.inMl)}</td>
                <td className={cx("text-tk-ink px-3 text-right", NUM)}>{cell(h.outMl)}</td>
                <td
                  className={cx(
                    "px-3 text-right",
                    NUM,
                    empty ? "text-tk-ink-3" : "text-tk-ink font-medium",
                  )}
                >
                  {empty ? words.none : sign(running)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="text-ui text-tk-ink h-8 px-3 text-left font-semibold">
              {words.total}
            </th>
            <td className={cx("text-tk-ink px-3 text-right font-semibold", NUM)}>{totalIn}</td>
            <td className={cx("text-tk-ink px-3 text-right font-semibold", NUM)}>{totalOut}</td>
            <td className={cx("text-tk-ink px-3 text-right font-semibold", NUM)}>
              {sign(totalIn - totalOut)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export type DoseState = "due" | "given" | "late" | "omitted" | "cosign" | "running";
const DOSE: Record<DoseState, string> = {
  due: "border-tk-line-strong bg-tk-surface text-tk-ink",
  given: "border-transparent bg-tk-sunk text-tk-ink-2",
  late: "border-2 border-tk-ink bg-tk-surface text-tk-ink",
  omitted: "border-dashed border-tk-ink-3 bg-tk-surface text-tk-ink-2",
  cosign: "border-tk-accent-line bg-tk-accent-tint text-tk-accent",
  running: "border-tk-act bg-tk-act text-tk-on-act",
};
/** One dose on a round: its time, its state in a word, and who gave it or why it was not given. Cool fills and edges only. */
export function DoseCell({
  time,
  state,
  word,
  by,
  reason,
}: {
  time: string;
  state: DoseState;
  word: string;
  by?: string;
  reason?: string;
}) {
  return (
    <span
      title={[word, by, reason].filter(Boolean).join(" · ")}
      className={cx(
        "rounded-ctl inline-flex min-h-10 min-w-16 flex-col justify-center border px-1.5 py-0.5",
        DOSE[state],
      )}
    >
      <span className={cx("font-tk-mono text-cap font-medium", NUM)}>{time}</span>
      <span className={cx("text-micro", ONE_LINE)}>
        {state === "given" ? <CheckIcon {...ICON} className="mr-0.5 inline size-2.5" /> : null}
        {word}
        {by ? ` · ${by}` : ""}
      </span>
      {reason ? <span className="text-micro">{reason}</span> : null}
    </span>
  );
}

export interface Diagnosis {
  id: string;
  certainty: string;
}
/** Search and choose diagnoses, each with how sure. The list and the certainty words are the caller's. */
export function DiagnosisPicker({
  options,
  value,
  onChange,
  certainties,
  words,
}: {
  options: readonly ComboOption[];
  value: readonly Diagnosis[];
  onChange: (d: Diagnosis[]) => void;
  certainties: readonly Option[];
  words: { search: string; empty: string; remove: string; none: string };
}) {
  const left = options.filter((o) => !value.some((d) => d.id === o.value));
  return (
    <div className="flex flex-col gap-2">
      <Combobox
        options={left}
        value={null}
        placeholder={words.search}
        empty={words.empty}
        onChange={(id) =>
          id && onChange([...value, { id, certainty: certainties[0]?.value ?? "" }])
        }
      />
      {value.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {value.map((d, i) => (
            <li key={d.id} className={ROW}>
              <span className={cx("text-cap text-tk-ink-3 w-4", NUM)}>{i + 1}</span>
              <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">
                {options.find((o) => o.value === d.id)?.label ?? d.id}
              </span>
              <Segments
                label="Certainty"
                options={certainties}
                value={d.certainty}
                onChange={(certainty) =>
                  onChange(value.map((x) => (x.id === d.id ? { ...x, certainty } : x)))
                }
              />
              <Button
                size="s"
                tone="ghost"
                onClick={() => onChange(value.filter((x) => x.id !== d.id))}
              >
                {words.remove}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={cx("m-0", MISSING)}>{words.none}</p>
      )}
    </div>
  );
}

const REGIONS: { id: string; d: string }[] = [
  { id: "head", d: "M50 4a9 10 0 1 0 0.1 0z" },
  { id: "chest", d: "M36 27h28v22H36z" },
  { id: "abdomen", d: "M36 51h28v18H36z" },
  { id: "pelvis", d: "M36 71h28v10H36z" },
  { id: "right_arm", d: "M22 28h12v44H22z" },
  { id: "left_arm", d: "M66 28h12v44H66z" },
  { id: "right_leg", d: "M36 83h13v52H36z" },
  { id: "left_leg", d: "M51 83h13v52H51z" },
];
export type BodyRegion =
  | "head"
  | "chest"
  | "abdomen"
  | "pelvis"
  | "right_arm"
  | "left_arm"
  | "right_leg"
  | "left_leg";
/** Mark where on a simple figure, facing you (the patient's right is on your left). The chosen sites are also listed in words. */
export function BodyMap({
  label,
  value,
  onChange,
  names,
  none,
}: {
  label: string;
  value: readonly BodyRegion[];
  onChange: (v: BodyRegion[]) => void;
  names: Record<BodyRegion, string>;
  none: string;
}) {
  const toggle = (id: BodyRegion) =>
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="flex flex-wrap items-start gap-4">
      <svg viewBox="0 0 100 140" role="group" aria-label={label} className="h-44 w-auto shrink-0">
        {REGIONS.map((r) => {
          const id = r.id as BodyRegion;
          const on = value.includes(id);
          return (
            <path
              key={id}
              d={r.d}
              role="checkbox"
              aria-checked={on}
              aria-label={names[id]}
              tabIndex={0}
              onClick={() => toggle(id)}
              onKeyDown={(e) =>
                (e.key === " " || e.key === "Enter") && (e.preventDefault(), toggle(id))
              }
              className={cx(
                "focus-visible:stroke-tk-accent cursor-pointer outline-none",
                on
                  ? "fill-tk-accent-fill stroke-tk-accent"
                  : "fill-tk-sunk stroke-tk-line-strong hover:fill-tk-hover",
              )}
              strokeWidth="1.5"
            >
              <title>{names[id]}</title>
            </path>
          );
        })}
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={LABEL}>{label}</span>
        {value.length ? (
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
            {value.map((id) => (
              <li key={id}>
                <Tag state="doing">{names[id]}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <span className={MISSING}>{none}</span>
        )}
      </div>
    </div>
  );
}

/* ─── Reading and safety ────────────────────────────────────────────────────────────────────────────── */

/** A score opened up: the total, each input with its value and points, and what the band asks for. Nothing is computed here. */
export function ScoreBreakdown({
  name,
  total,
  tone,
  incomplete,
  inputs,
  response,
  missing = "Not recorded",
}: {
  name: string;
  total: number | null;
  tone?: Health;
  incomplete?: string;
  inputs: readonly { key: string; label: string; value: string | null; points: number | null }[];
  response?: string;
  missing?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <ScoreChip size="l" value={total} tone={tone} label={name} />
        <span className="flex flex-col">
          <span className="text-ui text-tk-ink font-semibold">{name}</span>
          {incomplete ? <span className="text-cap text-tk-ink-3">{incomplete}</span> : null}
        </span>
      </div>
      <dl className="m-0 flex flex-col">
        {inputs.map((i) => (
          <div
            key={i.key}
            className="border-tk-line flex min-h-6 items-center gap-2 border-b last:border-b-0"
          >
            <dt className="text-ui text-tk-ink-2 min-w-0 flex-1">{i.label}</dt>
            <dd
              className={cx(
                "text-ui m-0",
                i.value == null ? MISSING : cx("text-tk-ink font-medium", NUM),
              )}
            >
              {i.value ?? missing}
            </dd>
            <dd className={cx("text-cap text-tk-ink-3 m-0 w-8 text-right", NUM)}>
              {i.points == null ? "" : `+${i.points}`}
            </dd>
          </div>
        ))}
      </dl>
      {response ? (
        <p className={cx("text-ui m-0 font-medium", tone ? HEALTH_TEXT[tone] : "text-tk-ink")}>
          {response}
        </p>
      ) : null}
    </div>
  );
}

/** One patient for the next shift, in four named parts. A part left empty says "Nothing recorded", so a gap is seen. */
export function HandoverCard({
  head,
  parts,
  empty,
}: {
  head: ReactNode;
  parts: readonly { key: string; label: string; text: string | null }[];
  empty: string;
}) {
  return (
    <article
      data-tk-keep
      className="rounded-card border-tk-line bg-tk-surface flex flex-col gap-2 border p-3"
    >
      {head}
      <dl className="m-0 grid gap-x-4 gap-y-2 @md:grid-cols-2">
        {parts.map((p) => (
          <div key={p.key} className="flex min-w-0 flex-col">
            <dt className={LABEL}>{p.label}</dt>
            <dd className={cx("m-0", p.text ? "text-ui text-tk-ink" : MISSING)}>
              {p.text ?? empty}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

/** One visit at a glance: when, where, who saw them, why they came, and how it ended. */
export function EncounterCard({
  when,
  where,
  clinician,
  reason,
  outcome,
  onOpen,
  open,
}: {
  when: string;
  where: string;
  clinician?: string;
  reason: string;
  outcome?: { state: WorkState; words: string };
  onOpen?: () => void;
  open?: string;
}) {
  return (
    <article className="rounded-card border-tk-line bg-tk-surface flex flex-wrap items-center gap-x-3 gap-y-1 border px-3 py-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{reason}</span>
        <span className="text-cap text-tk-ink-3 flex flex-wrap gap-x-2">
          <span className={NUM}>{when}</span>
          <span>{where}</span>
          {clinician ? <span>{clinician}</span> : null}
        </span>
      </span>
      {outcome ? <Tag state={outcome.state}>{outcome.words}</Tag> : null}
      {onOpen ? (
        <Button size="s" tone="ghost" onClick={onOpen}>
          {open}
        </Button>
      ) : null}
    </article>
  );
}

/** A standing risk on the patient: isolation, falls, pregnancy. The kit's one icon for it, and the word. */
export function RiskTag({
  kind,
  tone = "info",
  children,
}: {
  kind: Extract<IconMeaning, "isolation" | "falls" | "pregnancy" | "allergy" | "resus">;
  tone?: Health;
  children: ReactNode;
}) {
  const I = IC[kind];
  return (
    <span
      className={cx(
        "rounded-mark text-cap inline-flex h-5 items-center gap-1 px-1.5 font-medium",
        ONE_LINE,
        HEALTH_FILL[tone],
      )}
    >
      <I {...ICON} className="size-3 shrink-0" />
      {children}
    </span>
  );
}

/** Resuscitation status. Recorded: the decision, by whom, when. Not recorded is its own state and never reads as a decision. */
export function CodeStatus({
  status,
  label,
}: {
  label: string;
  status:
    | { state: "recorded"; words: string; by: string }
    | { state: "not_recorded"; words: string };
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className={LABEL}>{label}</span>
      {status.state === "recorded" ? (
        <>
          <span className="text-ui text-tk-ink font-semibold">{status.words}</span>
          <span className="text-cap text-tk-ink-3">{status.by}</span>
        </>
      ) : (
        <StatusTag tone="caution">{status.words}</StatusTag>
      )}
    </div>
  );
}

/** Who signed, in what role, and when; or that a signature is still owed and by whom. */
export function SignatureLine({
  kind,
  name,
  role,
  at,
  awaiting,
}: {
  kind: string;
  name?: string;
  role?: string;
  at?: string;
  awaiting?: string;
}) {
  const Pen = IC.signature;
  return (
    <div className="text-ui flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <Pen {...ICON} className="text-tk-ink-3 size-3.5" />
      <span className="text-tk-ink-3">{kind}</span>
      {name ? (
        <>
          <span className="text-tk-ink font-medium">{name}</span>
          {role ? <span className="text-cap text-tk-ink-3">{role}</span> : null}
          {at ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{at}</span> : null}
        </>
      ) : (
        <Tag state="doing">{awaiting}</Tag>
      )}
    </div>
  );
}

export interface AuditEntry {
  key: string;
  at: string;
  who: string;
  what: string;
  from?: string;
  to?: string;
}
/** Who changed what and when. The record is append-only, so this list only ever grows; nothing here can be edited. */
export function AuditTrail({
  label,
  entries,
  empty,
}: {
  label: string;
  entries: readonly AuditEntry[];
  /** What to say when nothing has been recorded: "No changes recorded". */
  empty?: string;
}) {
  if (!entries.length && empty) return <p className={cx("m-0", MISSING)}>{empty}</p>;
  return (
    <ol aria-label={label} className="m-0 flex list-none flex-col p-0">
      {entries.map((e) => (
        <li
          key={e.key}
          className="border-tk-line grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 border-b py-1 last:border-b-0"
        >
          <time className={cx("font-tk-mono text-micro text-tk-ink-3", NUM)}>{e.at}</time>
          <span className="flex min-w-0 flex-col">
            <span className="text-ui text-tk-ink">
              <span className="font-medium">{e.who}</span> {e.what}
            </span>
            {e.from != null || e.to != null ? (
              <span className="text-cap text-tk-ink-2">
                {e.from != null ? <del className="text-tk-ink-3">{e.from}</del> : null}
                {e.from != null && e.to != null ? " → " : null}
                {e.to != null ? (
                  <ins className="text-tk-ink font-medium no-underline">{e.to}</ins>
                ) : null}
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** A restricted item: shown to exist, hidden until opened with a reason, and the opening is said to be recorded. */
export function RestrictedMask({
  title,
  reasons,
  words,
  onOpen,
  children,
}: {
  title: string;
  reasons: readonly Option[];
  words: { restricted: string; open: string; reason: string; recorded: string };
  onOpen?: (reason: string) => void;
  children: ReactNode;
}) {
  const [reason, setReason] = useState(reasons[0]?.value ?? "");
  const [open, setOpen] = useState(false);
  if (open) return <div className="rounded-card border-tk-accent-line border p-2">{children}</div>;
  return (
    <div className="rounded-card border-tk-line-strong bg-tk-sunk flex flex-wrap items-center gap-x-3 gap-y-2 border border-dashed px-3 py-2">
      <LockIcon {...ICON} className="text-tk-ink-3 size-3.5" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        <span className="text-cap text-tk-ink-3">
          {words.restricted} {words.recorded}
        </span>
      </span>
      <Select
        aria-label={words.reason}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="w-44"
      >
        {reasons.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </Select>
      <Button
        size="s"
        onClick={() => {
          onOpen?.(reason);
          setOpen(true);
        }}
      >
        {words.open}
      </Button>
    </div>
  );
}
