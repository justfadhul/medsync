import type { Health } from "./health";
import type { ReactNode } from "react";
import { CircleAlertIcon, TriangleAlertIcon } from "lucide-react";

import { cx, ICON, LABEL, NUM } from "./core";
import { HEALTH_FILL, HEALTH_TEXT } from "./health";
import { Sparkline } from "./spark";
import { Avatar } from "./surface";
import { Code } from "./table";
import { StatusTag } from "./tag";

/**
 * Who this is, on every clinical screen. One strip: name, age and sex, labelled identifiers, where they are; then
 * the facts that must never be hidden: allergies and weight, each with its own "not recorded" state.
 */
export interface PatientBarProps {
  name: string;
  /** "76 y · Male" */
  who: string;
  ids?: readonly { label: string; value: string }[];
  place?: string;
  allergies:
    | { state: "listed"; items: readonly string[] }
    | { state: "none_known" | "not_recorded" | "unable_to_assess"; words: string };
  weight?: { text: string; note?: string } | null;
  weightMissing?: string;
  /** Scores and state tags, right of the facts. */
  children?: ReactNode;
  actions?: ReactNode;
  tag?: ReactNode;
}

export function PatientBar({
  name,
  who,
  ids = [],
  place,
  allergies,
  weight,
  weightMissing = "Not weighed",
  children,
  actions,
  tag,
}: PatientBarProps) {
  return (
    <header className="rounded-card border-tk-line bg-tk-surface flex flex-wrap items-center gap-x-4 gap-y-2 border px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Avatar name={name} size="l" />
        <div className="flex min-w-0 flex-col">
          <span className="text-body text-tk-ink flex flex-wrap items-center gap-x-2 font-semibold">
            {name}
            {tag}
          </span>
          <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-x-2">
            <span>{who}</span>
            {ids.map((i) => (
              <span key={i.label} className="inline-flex items-center gap-1">
                {i.label} <Code>{i.value}</Code>
              </span>
            ))}
            {place ? <span>{place}</span> : null}
          </span>
        </div>
      </div>
      <Fact label="Allergies">
        {allergies.state === "listed" ? (
          <span className="flex flex-wrap gap-1">
            {allergies.items.map((a) => (
              <StatusTag key={a} tone="caution">
                {a}
              </StatusTag>
            ))}
          </span>
        ) : allergies.state === "none_known" ? (
          <span className="text-ui text-tk-ink">{allergies.words}</span>
        ) : (
          <StatusTag tone="caution">{allergies.words}</StatusTag>
        )}
      </Fact>
      <Fact label="Weight">
        {weight ? (
          <span className="text-ui text-tk-ink">
            <span className={cx("font-medium", NUM)}>{weight.text}</span>
            {weight.note ? <span className="text-cap text-tk-ink-3"> {weight.note}</span> : null}
          </span>
        ) : (
          <StatusTag tone="caution">{weightMissing}</StatusTag>
        )}
      </Fact>
      {children ? <div className="flex flex-wrap items-center gap-3">{children}</div> : null}
      {actions ? (
        <div className="ml-auto flex flex-wrap items-center gap-1.5">{actions}</div>
      ) : null}
    </header>
  );
}

/** A labelled fact: the small label over its value. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className={LABEL}>{label}</span>
      {children}
    </div>
  );
}

/** NEWS2 points on one parameter, in the chart's own colours: 3 red, 1 to 2 amber, 0 plain. Always with the number. */
export const pointsTone = (points: number): Health | undefined =>
  points >= 3 ? "critical" : points >= 1 ? "caution" : undefined;

export interface Vital {
  key: string;
  label: string;
  /** null = not recorded. */
  value: string | null;
  unit?: string;
  /** The scoring engine's points for this parameter; omit when it has none. */
  points?: number;
  /** Earlier values, oldest first, for the sparkline. */
  trend?: readonly number[];
  at?: string;
}

/** Vital signs as rows: label, trend, value, points. The densest form; for rails and side panels. */
export function VitalRows({
  vitals,
  missing = "Not recorded",
  pointsLabel,
}: {
  vitals: readonly Vital[];
  missing?: string;
  pointsLabel: (n: number) => string;
}) {
  return (
    <dl className="m-0 flex flex-col">
      {vitals.map((v) => {
        const tone = v.points != null ? pointsTone(v.points) : undefined;
        return (
          <div
            key={v.key}
            className="border-tk-line flex min-h-7 items-center gap-2 border-b py-0.5 last:border-b-0"
          >
            <dt className="text-ui text-tk-ink-2 min-w-0 flex-1">{v.label}</dt>
            {v.trend && v.trend.length > 1 ? (
              <Sparkline points={v.trend} label={`${v.label} trend`} width={48} height={16} />
            ) : null}
            <dd className="text-ui m-0 flex items-baseline gap-1">
              {v.value == null ? (
                <span className="text-cap text-tk-ink-3">{missing}</span>
              ) : (
                <>
                  <span className={cx("text-tk-ink font-semibold", NUM)}>{v.value}</span>
                  {v.unit ? <span className="text-cap text-tk-ink-3">{v.unit}</span> : null}
                </>
              )}
            </dd>
            {v.points != null && v.value != null ? (
              <span
                title={pointsLabel(v.points)}
                aria-label={pointsLabel(v.points)}
                className={cx(
                  "rounded-mark text-cap inline-flex h-5 min-w-5 items-center justify-center px-1 font-semibold",
                  NUM,
                  tone ? HEALTH_FILL[tone] : "bg-tk-sunk text-tk-ink-3",
                )}
              >
                {v.points}
              </span>
            ) : null}
          </div>
        );
      })}
    </dl>
  );
}

/** One vital as a tile: label, latest value, when, and the shape of the last readings. */
export function VitalTile({ vital, missing = "Not recorded" }: { vital: Vital; missing?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-3 py-2">
      <span className="flex items-center justify-between gap-2">
        <span className={LABEL}>{vital.label}</span>
        {vital.at ? <span className={cx("text-micro text-tk-ink-3", NUM)}>{vital.at}</span> : null}
      </span>
      <span className="flex items-end justify-between gap-2">
        {vital.value == null ? (
          <span className="text-ui text-tk-ink-3">{missing}</span>
        ) : (
          <span className="flex items-baseline gap-1">
            <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{vital.value}</span>
            {vital.unit ? <span className="text-cap text-tk-ink-3">{vital.unit}</span> : null}
          </span>
        )}
        {vital.trend ? <Sparkline points={vital.trend} label={`${vital.label} trend`} /> : null}
      </span>
    </div>
  );
}

export interface ObsRow {
  key: string;
  label: string;
  unit?: string;
  /** One value per time; null where nothing was recorded. */
  values: readonly (number | string | null)[];
  /** One tone per time, from the caller's rule. With no rule the cell is plain. */
  tones?: readonly (Health | undefined)[];
  strong?: boolean;
}

/**
 * Observations as the paper chart: one column per time, one row per sign, newest on the right. A gap is a dot,
 * never a zero. The table scrolls inside itself; the sign names stay put.
 */
export function ObsGrid({
  label,
  times,
  rows,
  gap = "No entry",
}: {
  label: string;
  times: readonly string[];
  rows: readonly ObsRow[];
  gap?: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="text-ui w-full border-collapse">
        <thead>
          <tr>
            <th
              scope="col"
              className="border-tk-line bg-tk-sunk text-cap text-tk-ink-3 sticky left-0 h-7 border-b px-3 text-left font-medium"
            >
              {label}
            </th>
            {times.map((t) => (
              <th
                key={t}
                scope="col"
                className={cx(
                  "border-tk-line bg-tk-sunk font-tk-mono text-micro text-tk-ink-3 h-7 border-b px-2 text-right font-medium",
                  NUM,
                )}
              >
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-tk-line border-b last:border-b-0">
              <th
                scope="row"
                className="bg-tk-surface text-tk-ink-2 sticky left-0 h-7 px-3 text-left font-normal"
              >
                <span className={cx(r.strong && "text-tk-ink font-semibold")}>{r.label}</span>
                {r.unit ? <span className="text-cap text-tk-ink-3"> {r.unit}</span> : null}
              </th>
              {r.values.map((v, i) => {
                const tone = r.tones?.[i];
                return (
                  <td key={i} className={cx("h-7 px-2 text-right", NUM)}>
                    {v == null ? (
                      <span title={gap} aria-label={gap} className="text-tk-ink-4">
                        ·
                      </span>
                    ) : (
                      <span
                        className={cx(
                          "rounded-mark inline-block min-w-6 px-1 text-right",
                          r.strong && "font-semibold",
                          tone ? HEALTH_FILL[tone] : "text-tk-ink",
                        )}
                      >
                        {v}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface FlagItem {
  key: string;
  level: "urgent" | "caution";
  label: string;
  /** Why it was raised, and where in the record. */
  reasons?: readonly string[];
}

/** What the rules raised, most urgent first. Each flag says why; a flag with no reason is not shown. */
export function FlagList({
  flags,
  words,
  across,
}: {
  flags: readonly FlagItem[];
  words: { urgent: string; caution: string };
  /** Lays the flags side by side in columns, for a panel that runs the width of the page. */
  across?: boolean;
}) {
  const ordered = [...flags].sort((a, b) =>
    a.level === b.level ? 0 : a.level === "urgent" ? -1 : 1,
  );
  return (
    <ul
      className={cx(
        "m-0 list-none p-0",
        across
          ? "grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6 gap-y-2"
          : "flex flex-col",
      )}
    >
      {ordered.map((f) => {
        const urgent = f.level === "urgent";
        const I = urgent ? CircleAlertIcon : TriangleAlertIcon;
        return (
          <li
            key={f.key}
            className={cx(
              "flex items-start gap-2",
              across ? null : "border-tk-line border-b py-1.5 last:border-b-0",
            )}
          >
            <I
              {...ICON}
              aria-label={urgent ? words.urgent : words.caution}
              aria-hidden={undefined}
              className={cx(
                "mt-0.5 size-3.5 shrink-0",
                HEALTH_TEXT[urgent ? "critical" : "caution"],
              )}
            />
            <span className="flex min-w-0 flex-col">
              <span className="text-ui text-tk-ink font-medium">
                {f.label}{" "}
                <span
                  className={cx(
                    "text-cap font-medium",
                    HEALTH_TEXT[urgent ? "critical" : "caution"],
                  )}
                >
                  {urgent ? words.urgent : words.caution}
                </span>
              </span>
              {f.reasons?.map((r) => (
                <span key={r} className="text-cap text-tk-ink-3">
                  {r}
                </span>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** The note as headed blocks of prose. The block being worked on is marked with the accent edge and tint. */
export function NoteBlocks({
  blocks,
  current,
}: {
  blocks: readonly { key: string; head: string; text: string }[];
  current?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {blocks.map((b) => (
        <section
          key={b.key}
          aria-current={b.key === current ? "true" : undefined}
          className={cx(
            "rounded-ctl border px-2 py-1.5",
            b.key === current ? "border-tk-accent-line bg-tk-accent-tint" : "border-transparent",
          )}
        >
          <h4 className={cx("m-0", LABEL)}>{b.head}</h4>
          <p className="text-ui text-tk-ink m-0">{b.text}</p>
        </section>
      ))}
    </div>
  );
}

/** A bed's state is a workflow state: cool fills and an edge style, never red, amber or green (rule C1). */
export type BedLook = "solid" | "tint" | "outline" | "dashed" | "muted";
const BED: Record<BedLook, string> = {
  solid: "bg-tk-act text-tk-on-act border-tk-act",
  tint: "bg-tk-accent-tint text-tk-accent border-tk-accent-line",
  outline: "bg-tk-surface text-tk-ink border-tk-line-strong",
  dashed: "bg-tk-surface text-tk-ink-2 border-dashed border-tk-ink-3",
  muted: "bg-tk-sunk text-tk-ink-3 border-tk-line line-through",
};
export interface BedCell {
  id: string;
  label: string;
  /** The state's short word, drawn in the cell under the bed's label. */
  short: string;
  look: BedLook;
  /** The full state, read out and shown on hover. */
  state: string;
}
export function BedStrip({ beds, label }: { beds: readonly BedCell[]; label: string }) {
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1 p-0"
    >
      {beds.map((b) => (
        <li
          key={b.id}
          title={`${b.label}: ${b.state}`}
          className={cx(
            "rounded-ctl flex h-10 flex-col items-center justify-center border",
            BED[b.look],
          )}
        >
          <span className={cx("text-cap font-semibold", NUM)}>{b.label}</span>
          <span className="text-micro no-underline">{b.short}</span>
          <span className="sr-only">{b.state}</span>
        </li>
      ))}
    </ul>
  );
}
