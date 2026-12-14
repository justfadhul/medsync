/**
 * The fill form every card shares, drawn from its sections and fields (`card-model.ts`): one panel per section,
 * a label over each control (every input as wide as its column), the sources and section notes in one footer, the source's show rules applied as the answers change, and each problem under its
 * field in ink with an icon (rule A2). A handful of answers are chips (one chosen; press it again to clear it);
 * many are a select. Nothing here knows which card it is.
 */
import type { FieldDef, Problem, SectionDef, Values } from "./card-model";
import type { ReactNode } from "react";
import { useId, useState } from "react";
import { CheckIcon, CircleAlertIcon, CircleDashedIcon } from "lucide-react";

import {
  Chip,
  cx,
  Field,
  FOCUS,
  ICON,
  Input,
  NUM,
  ProgressRing,
  Select,
  Textarea,
} from "@/components/tether-kit";
import { Panel } from "../desk-frame";
import { answered, list, shown, str } from "./card-model";

/** More answers than this draw a select in place of chips. */
const CHIP_MAX = 6;

export function CardForm({
  sections,
  fields,
  values,
  onChange,
  problems,
  lead,
  srcWord,
  intro,
  showAll = false,
}: {
  sections: readonly SectionDef[];
  fields: readonly FieldDef[];
  values: Values;
  onChange: (next: Values) => void;
  /**
   * Every problem the entry has now. A field's problem shows once that field has been answered or changed (inline),
   * and every problem shows once someone has tried to save (`showAll`).
   */
  problems: readonly Problem[];
  showAll?: boolean;
  /** Read-only facts drawn at the head of a section, by section id: the client's name and address. */
  lead?: Partial<Record<string, ReactNode>>;
  /** The short name of a source, for the footer: "2010 card". */
  srcWord: (src: string) => string;
  /**
   * Where the fields come from, in a sentence or two. With each section's source and note, it goes in one quiet
   * footer under the form, never above or inside it (owner, 14 Dec 2026).
   */
  intro?: ReactNode;
}) {
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const set = (k: string, x: string | readonly string[]) => {
    setTouched((t) => (t.has(k) ? t : new Set(t).add(k)));
    onChange({ ...values, [k]: x });
  };
  const seen = (p: Problem) => showAll || touched.has(p.key);
  return (
    <div className="flex flex-col gap-6">
      {sections.map((s, i) => {
        const here = fields.filter((f) => f.section === s.id && shown(values, f));
        const done = here.filter((f) => answered(values, f)).length;
        return (
          <div key={s.id} id={sectionAnchor(s.id)} className="scroll-mt-4">
            <Panel
              title={s.title}
              icon={<StepNumber n={i + 1} done={!!here.length && done === here.length} />}
              aside={<span className={NUM}>{`${done} of ${here.length} answered`}</span>}
              pad
            >
              {lead?.[s.id] ?? null}
              <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
                {here.map((f) => (
                  <FieldControl
                    key={f.key}
                    f={f}
                    values={values}
                    error={problems.find((p) => p.key === f.key && seen(p))?.text}
                    onSet={set}
                  />
                ))}
              </div>
            </Panel>
          </div>
        );
      })}
      <footer className="border-tk-line text-cap text-tk-ink-3 flex flex-col gap-1 border-t pt-3">
        {intro ? <p className="m-0">{intro}</p> : null}
        {[...new Set(sections.map((s) => s.src))].map((src) => (
          <p key={src} className="m-0">
            <span className="text-tk-ink-2 font-medium">{srcWord(src)}</span>:{" "}
            {sections
              .filter((s) => s.src === src)
              .map((s) => s.title)
              .join(", ")}
          </p>
        ))}
        {sections
          .filter((s) => s.note)
          .map((s) => (
            <p key={s.id} className="m-0">
              <span className="text-tk-ink-2 font-medium">{s.title}</span>: {s.note}
            </p>
          ))}
      </footer>
    </div>
  );
}

function FieldControl({
  f,
  values,
  error,
  onSet,
}: {
  f: FieldDef;
  values: Values;
  error?: string;
  onSet: (k: string, x: string | readonly string[]) => void;
}) {
  const optional = !f.required;
  const wide = f.kind === "long" || f.kind === "multi" || (f.options?.length ?? 0) > CHIP_MAX;
  const span = wide ? "@xl:col-span-2" : undefined;
  if (f.kind === "choice" && (f.options?.length ?? 0) <= CHIP_MAX)
    return (
      <ChoiceField
        className={span}
        f={f}
        chosen={[str(values, f.key)].filter(Boolean)}
        error={error}
        onPick={(x) => onSet(f.key, str(values, f.key) === x ? "" : x)}
      />
    );
  if (f.kind === "multi")
    return (
      <ChoiceField
        className={span}
        f={f}
        chosen={list(values, f.key)}
        error={error}
        onPick={(x) => {
          const now = list(values, f.key);
          onSet(f.key, now.includes(x) ? now.filter((y) => y !== x) : [...now, x]);
        }}
      />
    );
  return (
    <Field label={f.label} hint={f.hint} error={error} optional={optional} className={span}>
      {(ids) =>
        f.kind === "choice" ? (
          <Select
            {...ids}
            value={str(values, f.key)}
            onChange={(e) => onSet(f.key, e.target.value)}
          >
            <option value="">Not answered</option>
            {f.options!.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        ) : f.kind === "long" ? (
          <Textarea
            {...ids}
            rows={3}
            value={str(values, f.key)}
            onChange={(e) => onSet(f.key, e.target.value)}
          />
        ) : (
          <Input
            {...ids}
            type={f.kind === "date" ? "date" : "text"}
            inputMode={f.kind === "number" ? (f.decimal ? "decimal" : "numeric") : undefined}
            unit={f.unit}
            value={str(values, f.key)}
            onChange={(e) => onSet(f.key, e.target.value)}
          />
        )
      }
    </Field>
  );
}

/** A labelled group of chips: one chosen, or several for a multi field. */
function ChoiceField({
  f,
  chosen,
  error,
  onPick,
  className,
}: {
  f: FieldDef;
  chosen: readonly string[];
  error?: string;
  onPick: (value: string) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={`${id}-l`}
      aria-describedby={error ? `${id}-e` : f.hint ? `${id}-h` : undefined}
      className={cx("flex min-w-0 flex-col gap-1", className)}
    >
      <span id={`${id}-l`} className="text-cap text-tk-ink-2 font-medium">
        {f.label}
        {!f.required ? <span className="text-tk-ink-3 font-normal"> (optional)</span> : null}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {f.options!.map((o) => (
          <Chip key={o.value} selected={chosen.includes(o.value)} onClick={() => onPick(o.value)}>
            {o.label}
          </Chip>
        ))}
      </span>
      {error ? (
        <p id={`${id}-e`} className="text-cap text-tk-ink m-0 flex items-start gap-1 font-medium">
          <CircleAlertIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
          {error}
        </p>
      ) : f.hint ? (
        <p id={`${id}-h`} className="text-cap text-tk-ink-3 m-0">
          {f.hint}
        </p>
      ) : null}
    </div>
  );
}

export const sectionAnchor = (id: string) => `card-sec-${id}`;

/** A section's step number; a tick once every shown field is answered. Ink and accent only, never a health colour. */
function StepNumber({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "text-micro ease-tk inline-flex size-5 items-center justify-center rounded-full font-semibold transition-colors duration-150 motion-reduce:transition-none",
        NUM,
        done ? "bg-tk-accent-tint text-tk-accent" : "bg-tk-sunk text-tk-ink-2",
      )}
    >
      {done ? <CheckIcon {...ICON} className="size-3" strokeWidth={2.5} /> : n}
    </span>
  );
}

/**
 * The fill desk's side column: the saved entries and the access log, then where the entry stands, which stays in
 * view while the form scrolls on a wide screen.
 */
export function FillAside({ progress, children }: { progress: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-5 self-stretch">
      <div className="bg-tk-bg z-10 @5xl:sticky @5xl:top-0 @5xl:pt-4">{progress}</div>
      {children}
    </div>
  );
}

/**
 * Where the entry stands, section by section: complete, how many things to fix, or how many answers so far. A
 * press moves to the section. Ink only: a problem to fix is a form error, not the patient's state (rule C1).
 */
export function SectionProgress({
  sections,
  fields,
  values,
  problems,
}: {
  sections: readonly SectionDef[];
  fields: readonly FieldDef[];
  values: Values;
  problems: readonly Problem[];
}) {
  const rows = sections.map((s) => {
    const here = fields.filter((f) => f.section === s.id && shown(values, f));
    const keys = new Set(here.map((f) => f.key));
    const fix = problems.filter((p) => keys.has(p.key)).length;
    const done = here.filter((f) => answered(values, f)).length;
    return { s, fix, done, of: here.length };
  });
  const complete = rows.filter((r) => !r.fix && r.done > 0).length;
  return (
    <Panel
      title="This entry"
      actions={
        <ProgressRing
          done={complete}
          total={rows.length}
          label={`${complete} of ${rows.length} sections complete`}
        />
      }
    >
      <ol aria-label="Sections of this entry" className="m-0 flex list-none flex-col p-1.5">
        {rows.map(({ s, fix, done, of }) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => document.getElementById(sectionAnchor(s.id))?.scrollIntoView()}
              className={cx(
                "rounded-ctl hover:bg-tk-hover ease-tk flex w-full items-start gap-2 px-2 py-1.5 text-left transition-colors duration-150 motion-reduce:transition-none",
                FOCUS,
              )}
            >
              <span className="text-tk-ink-3 mt-0.5 flex shrink-0">
                {fix ? (
                  <CircleAlertIcon {...ICON} className="text-tk-ink size-3.5" />
                ) : done ? (
                  <CheckIcon {...ICON} className="size-3.5" />
                ) : (
                  <CircleDashedIcon {...ICON} className="size-3.5" />
                )}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cx("text-ui", fix ? "text-tk-ink font-medium" : "text-tk-ink-2")}>
                  {s.title}
                </span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {fix ? `${fix} still needed` : done ? `${done} of ${of} answered` : "Not started"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
