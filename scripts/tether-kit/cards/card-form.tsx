/**
 * The fill form every card shares, drawn from its sections and fields (`card-model.ts`): one panel per section,
 * a label over each control, the source's show rules applied as the answers change, and each problem under its
 * field in ink with an icon (rule A2). A handful of answers are chips (one chosen; press it again to clear it);
 * many are a select. Nothing here knows which card it is.
 */
import type { FieldDef, Problem, SectionDef, Values } from "./card-model";
import type { ReactNode } from "react";
import { useId } from "react";
import { CircleAlertIcon } from "lucide-react";

import { Chip, cx, Field, ICON, Input, Select, Textarea } from "@/components/tether-kit";
import { Panel } from "../desk-frame";
import { list, shown, str } from "./card-model";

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
}: {
  sections: readonly SectionDef[];
  fields: readonly FieldDef[];
  values: Values;
  onChange: (next: Values) => void;
  /** Shown only once someone has tried to save. */
  problems: readonly Problem[];
  /** Read-only facts drawn at the head of a section, by section id: the client's name and address. */
  lead?: Partial<Record<string, ReactNode>>;
  /** The short name of a source, for the section's aside: "2010 card". */
  srcWord: (src: string) => string;
}) {
  const set = (k: string, x: string | readonly string[]) => onChange({ ...values, [k]: x });
  return (
    <div className="flex flex-col gap-4">
      {sections.map((s) => {
        const here = fields.filter((f) => f.section === s.id && shown(values, f));
        return (
          <Panel key={s.id} title={s.title} aside={`From the ${srcWord(s.src)}`} pad>
            {s.note ? <p className="text-cap text-tk-ink-3 m-0">{s.note}</p> : null}
            {lead?.[s.id] ?? null}
            <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
              {here.map((f) => (
                <FieldControl
                  key={f.key}
                  f={f}
                  values={values}
                  error={problems.find((p) => p.key === f.key)?.text}
                  onSet={set}
                />
              ))}
            </div>
          </Panel>
        );
      })}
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
            inputMode={f.kind === "number" ? "numeric" : undefined}
            unit={f.unit}
            value={str(values, f.key)}
            onChange={(e) => onSet(f.key, e.target.value)}
            className={f.kind === "date" || f.kind === "number" ? "w-44" : undefined}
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
