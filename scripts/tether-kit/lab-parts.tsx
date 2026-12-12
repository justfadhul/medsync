/**
 * Small parts only the lab desk draws: the "will be recorded as" aside, a specimen's identity line, its tags,
 * the QC and instrument state words, and a result value with its unit. Red, amber and green come only from
 * StatusTag (components/tether-kit/health.ts) and mark the result, the specimen or the instrument, never work.
 */
import type { QcStatus, Spec } from "./lab-data";
import type { ReactNode } from "react";

import { ChipGroup, Code, cx, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { Inset } from "./desk-frame";
import { Side } from "./desk-parts";
import { lateBy, NOW, PTS, QC_WORD, STAGE_WORD, test } from "./lab-data";

/** The aside of a record dialog: what the act will write, said back before it is written. */
export function Recorded({
  title = "Will be recorded as",
  head,
  lines,
  after,
}: {
  title?: string;
  head: ReactNode;
  lines: readonly (ReactNode | false | null | undefined)[];
  after?: ReactNode;
}) {
  return (
    <Side label={title}>
      <Inset>
        <span className="font-medium">{head}</span>
        {lines.filter(Boolean).map((l, i) => (
          <span key={i} className="text-cap text-tk-ink-2">
            {l}
          </span>
        ))}
      </Inset>
      {after ? <span className="text-cap text-tk-ink-3">{after}</span> : null}
    </Side>
  );
}

/** Several choices at once, as chips under a visible label (who was tried, what went wrong). */
export function ChipsMulti<V extends string>({
  label,
  value,
  onChange,
  options,
  note,
}: {
  label: string;
  value: readonly V[];
  onChange: (v: V[]) => void;
  options: readonly { value: V; label: string }[];
  note?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-cap text-tk-ink-2 font-medium">{label}</span>
      <ChipGroup label={label} options={options} value={value} onChange={onChange} />
      {note ? <span className="text-cap text-tk-ink-3">{note}</span> : null}
    </div>
  );
}

/** The chips of a word map, in its order: `opts(REASON_WORD)`. */
export const opts = <V extends string>(words: Record<V, string>) =>
  (Object.keys(words) as V[]).map((v) => ({ value: v, label: words[v] }));

/** A chosen reason in words, with the typed note when it is "other" or adds to it. */
export function reasonOf<V extends string>(words: Record<V, string>, v: V | "", note: string) {
  const n = note.trim();
  if (!v) return n;
  if (v === "other") return n;
  return n ? `${words[v]}: ${n}` : words[v];
}

/** "by Sarah Nabirye at 10:40": the last line of every record. */
export const byLine = (me: string) => `By ${me} at ${NOW.time}, into the audit trail`;

/** A specimen in a row: patient and second identifier, then the specimen number and test. */
export function SpecCell({ sp }: { sp: Spec }) {
  const p = PTS[sp.pt]!;
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="text-ui text-tk-ink font-semibold">{p.name}</span>
      <span className="text-cap text-tk-ink-3">
        {p.no} · {p.age} · {p.sex}
      </span>
    </span>
  );
}
export function TestCell({ sp }: { sp: Spec }) {
  const t = test(sp.test);
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="text-ui text-tk-ink">{t.name}</span>
      <span className="text-cap text-tk-ink-3">
        <Code>{sp.id}</Code> · {t.specimen}
      </span>
    </span>
  );
}

/** The specimen's tags: urgent and late are work (neutral); high risk and critical are its state (with a word). */
export function SpecTags({ sp, stage }: { sp: Spec; stage?: boolean }) {
  const late = lateBy(sp);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {stage ? (
        <Tag state={sp.stage === "released" ? "done" : "todo"}>{STAGE_WORD[sp.stage]}</Tag>
      ) : null}
      {sp.urgent ? <Tag state="doing">Urgent</Tag> : null}
      {late && sp.stage !== "released" && sp.stage !== "rejected" ? (
        <Tag state="doing">Late by {late} min</Tag>
      ) : null}
      {sp.highRisk ? <StatusTag tone="caution">High risk</StatusTag> : null}
      {sp.critical ? <StatusTag tone="critical">Critical</StatusTag> : null}
      {sp.delta && !sp.delta.outcome ? <Tag state="doing">Delta to decide</Tag> : null}
      {sp.downtimeForm ? <Tag>From paper {sp.downtimeForm}</Tag> : null}
      {sp.amended ? <Tag>Amended</Tag> : null}
    </span>
  );
}

/** A value and its unit, never apart. */
export function Value({ sp, value }: { sp: Spec; value?: string }) {
  const v = value ?? sp.value;
  const t = test(sp.test);
  return v ? (
    <span className={cx("text-tk-ink font-semibold whitespace-nowrap", NUM)}>
      {v} <span className="text-cap text-tk-ink-3 font-normal">{t.unit}</span>
    </span>
  ) : (
    <span className="text-cap text-tk-ink-3">Not entered</span>
  );
}

/** QC as an instrument state: passed is green, a warning or a hold amber, each with its word. */
export function QcTag({ st }: { st: QcStatus }) {
  if (st === "passed") return <StatusTag tone="ok">{QC_WORD[st]}</StatusTag>;
  if (st === "warning" || st === "failed")
    return <StatusTag tone="caution">{QC_WORD[st]}</StatusTag>;
  return <Tag>{QC_WORD[st]}</Tag>;
}

/** An instrument in service or down. */
export function ServiceTag({ down }: { down: boolean }) {
  return down ? (
    <StatusTag tone="caution">Down</StatusTag>
  ) : (
    <StatusTag tone="ok">In service</StatusTag>
  );
}

/** A figure that has no data says so in words, never as 0 % (QI-4). */
export const pctOr = (n: number, of: number) =>
  of ? `${Math.round((n / of) * 100)} %` : "No data";
