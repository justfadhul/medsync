/**
 * The fill form every card shares, drawn from its sections and fields (`card-model.ts`), in the cards' look:
 * numbered sections, each with a mini progress bar; the section in focus lifted and open, the ones with answers
 * collapsed to a row with their answers as tags, the ones not reached gathered in an upcoming list. Two or three
 * short answers are joined segments, up to six are chips, more are a pick list; a number carries its unit as an
 * add-on, a date has quick picks. A selection is ocean blue with a tick and the words; progress is ink. Each problem
 * shows under its field in ink with an icon (rule A2). Nothing here knows which card it is.
 *
 * The side column's "This entry" panel (`SectionProgress`) draws the sections as a segmented ring and a list of
 * steps, and holds Save: off until the entry can be saved, with the reason under it.
 */
import type { FieldDef, Problem, SectionDef, Values } from "./card-model";
import type { ReactNode } from "react";
import { useEffect, useId, useState } from "react";
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  InfoIcon,
} from "lucide-react";

import { cx, FOCUS, ICON, NUM } from "@/components/tether-kit";
import { Calendar } from "@/components/tether-kit/library";
import { answered, fmtDate, list, shown, str, word } from "./card-model";
import { BTN_GHOST, BTN_PRI, HATCH, LIFT, LINK, MOTION, SURFACE, TAG } from "./card-ui";

/** More answers than this draw a pick list in place of chips. */
const CHIP_MAX = 6;
/** Up to this many short answers are joined segments; more are separate chips. */
const SEG_MAX = 3;

/** The event the side panel sends to open a section; the form opens it and scrolls to it. */
const OPEN_EVENT = "tk-card-section";

export const sectionAnchor = (id: string) => `card-sec-${id}`;

interface Row {
  s: SectionDef;
  i: number;
  here: FieldDef[];
  done: number;
  of: number;
  /** Problems that stop a save, in this section. */
  fix: number;
}

function rowsOf(
  sections: readonly SectionDef[],
  fields: readonly FieldDef[],
  values: Values,
  problems: readonly Problem[],
): Row[] {
  return sections.map((s, i) => {
    const here = fields.filter((f) => f.section === s.id && shown(values, f));
    const keys = new Set(here.map((f) => f.key));
    return {
      s,
      i,
      here,
      done: here.filter((f) => answered(values, f)).length,
      of: here.length,
      fix: problems.filter((p) => keys.has(p.key)).length,
    };
  });
}

const complete = (r: Row) => r.of > 0 && r.done === r.of && !r.fix;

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
  today,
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
  /** The demo's date (YYYY-MM-DD), for a date's "Today" pick. */
  today?: string;
}) {
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const rows = rowsOf(sections, fields, values, problems);
  const [openSet, setOpen] = useState<ReadonlySet<string>>(() => {
    const first = rows.find((r) => r.of > 0 && !complete(r)) ?? rows[0];
    return new Set(first ? [first.s.id] : []);
  });
  const set = (k: string, x: string | readonly string[]) => {
    setTouched((t) => (t.has(k) ? t : new Set(t).add(k)));
    onChange({ ...values, [k]: x });
  };
  const seen = (p: Problem) => showAll || touched.has(p.key);
  const toggle = (id: string, to?: boolean) =>
    setOpen((o) => {
      const n = new Set(o);
      if (to ?? !n.has(id)) n.add(id);
      else n.delete(id);
      return n;
    });

  /* Once someone tries to save, every section with something to fix stays open until it is fixed. */
  const open: ReadonlySet<string> = showAll
    ? new Set([...openSet, ...rows.filter((r) => r.fix).map((r) => r.s.id)])
    : openSet;

  /* The side panel's steps open a section here. */
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (!sections.some((s) => s.id === id)) return;
      setOpen((o) => new Set(o).add(id));
      requestAnimationFrame(() =>
        document.getElementById(sectionAnchor(id))?.scrollIntoView({ block: "start" }),
      );
    };
    window.addEventListener(OPEN_EVENT, on);
    return () => window.removeEventListener(OPEN_EVENT, on);
  }, [sections]);

  const current = rows.find((r) => open.has(r.s.id))?.s.id;

  /* Consecutive closed sections with no answers go together in one upcoming list. */
  const blocks: ({ kind: "one"; r: Row } | { kind: "later"; rs: Row[] })[] = [];
  for (const r of rows) {
    const later = !open.has(r.s.id) && r.done === 0;
    const last = blocks.at(-1);
    if (later && last?.kind === "later") last.rs.push(r);
    else blocks.push(later ? { kind: "later", rs: [r] } : { kind: "one", r });
  }

  return (
    <div className="@container flex flex-col gap-3">
      {blocks.map((b) =>
        b.kind === "later" ? (
          <Upcoming key={b.rs[0]!.s.id} rows={b.rs} onOpen={(id) => toggle(id, true)} />
        ) : open.has(b.r.s.id) ? (
          <OpenSection
            key={b.r.s.id}
            r={b.r}
            cur={b.r.s.id === current}
            source={srcWord(b.r.s.src)}
            onClose={() => toggle(b.r.s.id, false)}
          >
            {lead?.[b.r.s.id] ? <div className="@3xl:col-span-2">{lead[b.r.s.id]}</div> : null}
            {b.r.here.map((f) => (
              <FieldControl
                key={f.key}
                f={f}
                values={values}
                today={today}
                error={problems.find((p) => p.key === f.key && seen(p))?.text}
                onSet={set}
              />
            ))}
            {!b.r.here.length ? (
              <p className="text-ui text-tk-ink-3 m-0 @3xl:col-span-2">
                Nothing to answer here yet: its questions appear as earlier answers call for them.
              </p>
            ) : null}
          </OpenSection>
        ) : (
          <DoneRow key={b.r.s.id} r={b.r} values={values} onOpen={() => toggle(b.r.s.id, true)} />
        ),
      )}
      <footer className="text-cap text-tk-ink-3 flex flex-col gap-1 px-1 pt-2">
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

/* ─── Section shapes ───────────────────────────────────────────────────────────────────────────────── */

/** A section's number: solid ink in focus, a tick once done, quiet otherwise. Never a status colour. */
function SecNo({ n, state }: { n: number; state: "cur" | "done" | "todo" }) {
  return (
    <span
      aria-hidden
      className={cx(
        "rounded-ctl text-ui grid size-[26px] shrink-0 place-items-center font-semibold",
        NUM,
        MOTION,
        state === "cur"
          ? "bg-tk-ink text-tk-bg"
          : state === "done"
            ? "bg-tk-surface text-tk-ink shadow-[inset_0_0_0_1px_var(--tk-line)]"
            : "bg-tk-hover text-tk-ink-2 shadow-[inset_0_0_0_1px_var(--tk-line)]",
      )}
    >
      {state === "done" ? <CheckIcon {...ICON} strokeWidth={2.25} className="size-3.5" /> : n}
    </span>
  );
}

/** How much of a section is answered: a short ink bar and the count. */
function Mini({ done, of }: { done: number; of: number }) {
  return (
    <span className={cx("text-cap text-tk-ink-2 flex items-center gap-2 font-medium", NUM)}>
      <span
        aria-hidden
        className="bg-tk-line hidden h-1 w-14 overflow-hidden rounded-full @md:block"
      >
        <span
          className="bg-tk-ink ease-tk block h-full rounded-full transition-[width] duration-250 motion-reduce:transition-none"
          style={{ width: `${of ? Math.round((done / of) * 100) : 0}%` }}
        />
      </span>
      <span>
        {done} of {of}
      </span>
    </span>
  );
}

function OpenSection({
  r,
  cur,
  source,
  onClose,
  children,
}: {
  r: Row;
  cur: boolean;
  source: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <section
      id={sectionAnchor(r.s.id)}
      aria-labelledby={`${sectionAnchor(r.s.id)}-h`}
      className={cx(SURFACE, "scroll-mt-4", MOTION, cur && LIFT)}
    >
      <div className="relative flex items-center gap-3 px-4 py-3.5 @3xl:px-5">
        <SecNo n={r.i + 1} state={cur ? "cur" : complete(r) ? "done" : "todo"} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3
            id={`${sectionAnchor(r.s.id)}-h`}
            className="text-title m-0 leading-snug font-semibold tracking-[-0.015em]"
          >
            <button
              type="button"
              aria-expanded
              onClick={onClose}
              className={cx(
                "rounded-panel text-left after:absolute after:inset-0 after:content-['']",
                FOCUS,
              )}
            >
              {r.s.title}
            </button>
          </h3>
          <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-2 font-medium">
            <span className={cx(TAG, "font-tk-mono text-micro min-h-5")}>{source}</span>
            {r.fix ? <span>{r.fix} still needed</span> : null}
          </span>
        </div>
        <span className="ml-auto flex items-center gap-3">
          <Mini done={r.done} of={r.of} />
          <ChevronDownIcon {...ICON} className="text-tk-ink-3 size-4 shrink-0" />
        </span>
      </div>
      <div className="border-tk-line grid grid-cols-1 gap-x-6 gap-y-5 border-t px-4 pt-[18px] pb-5 @3xl:grid-cols-2 @3xl:px-5 @3xl:pt-5 @3xl:pb-[22px]">
        {children}
      </div>
    </section>
  );
}

/** A section with answers, closed: its title, its answers as tags, the count and Edit. */
function DoneRow({ r, values, onOpen }: { r: Row; values: Values; onOpen: () => void }) {
  const sum = r.here.filter((f) => answered(values, f)).slice(0, 3);
  return (
    <div
      id={sectionAnchor(r.s.id)}
      className={cx(SURFACE, "flex scroll-mt-4 flex-wrap items-center gap-3 px-4 py-3 @3xl:px-5")}
    >
      <SecNo n={r.i + 1} state={complete(r) ? "done" : "todo"} />
      <h3 className="text-body m-0 font-semibold tracking-[-0.01em]">{r.s.title}</h3>
      <span className="flex min-w-0 flex-wrap gap-1.5">
        {sum.map((f) => (
          <span key={f.key} className={TAG}>
            {f.sensitive ? (
              <span className={cx("inline-flex items-center gap-1", HATCH)}>Hidden</span>
            ) : f.kind === "date" ? (
              fmtDate(str(values, f.key))
            ) : (
              word(f, values) + (f.unit ? ` ${f.unit}` : "")
            )}
          </span>
        ))}
      </span>
      <span className="ml-auto flex items-center gap-2.5">
        {r.fix ? (
          <span className="text-cap text-tk-ink-2 font-medium">{r.fix} still needed</span>
        ) : null}
        <Mini done={r.done} of={r.of} />
        <button
          type="button"
          className={BTN_GHOST}
          aria-label={`Edit ${r.s.title}`}
          onClick={onOpen}
        >
          Edit
        </button>
      </span>
    </div>
  );
}

/** Sections not reached yet, one row each; a press opens it. */
function Upcoming({ rows, onOpen }: { rows: readonly Row[]; onOpen: (id: string) => void }) {
  return (
    <div className={cx(SURFACE, "overflow-hidden")}>
      {rows.map((r, i) => (
        <button
          key={r.s.id}
          id={sectionAnchor(r.s.id)}
          type="button"
          onClick={() => onOpen(r.s.id)}
          className={cx(
            "text-body hover:bg-tk-hover flex w-full scroll-mt-4 items-center gap-3 px-4 py-2.5 text-left font-medium @3xl:px-5",
            i > 0 && "border-tk-line border-t",
            MOTION,
            FOCUS,
          )}
        >
          <SecNo n={r.i + 1} state="todo" />
          <span className="min-w-0 flex-1">{r.s.title}</span>
          <span className={cx("text-cap text-tk-ink-3 flex items-center gap-2.5", NUM)}>
            {r.fix ? `${r.fix} still needed · ` : ""}
            {r.done} of {r.of}
            <ChevronRightIcon {...ICON} className="size-3.5 shrink-0" />
          </span>
        </button>
      ))}
    </div>
  );
}

/* ─── Fields ───────────────────────────────────────────────────────────────────────────────────────── */

const CHOICE = cx(
  "bg-tk-surface text-tk-ink text-ui inline-flex min-h-8 items-center justify-center gap-1.5 border font-medium",
  MOTION,
  FOCUS,
);
const PICKED = "bg-tk-accent-tint border-tk-brand text-tk-accent z-[1]";
const UNPICKED = "border-tk-line-strong hover:bg-tk-sunk";
const BOX = cx(
  "bg-tk-surface border-tk-line-strong rounded-card text-body flex min-h-9 min-w-0 items-center gap-2 border shadow-[var(--cd-control)]",
  "focus-within:border-tk-brand focus-within:shadow-[0_0_0_1px_var(--tk-surface),0_0_0_3px_var(--tk-brand)]",
  MOTION,
);

function FieldControl({
  f,
  values,
  error,
  today,
  onSet,
}: {
  f: FieldDef;
  values: Values;
  error?: string;
  today?: string;
  onSet: (k: string, x: string | readonly string[]) => void;
}) {
  const id = useId();
  const n = f.options?.length ?? 0;
  const wide = f.kind === "long" || (f.kind === "multi" && n > 3) || n > SEG_MAX;
  const v = str(values, f.key);
  const labelled = {
    "aria-labelledby": `${id}-l`,
    "aria-describedby": error ? `${id}-e` : f.hint ? `${id}-h` : undefined,
  };
  let control: ReactNode;
  if (f.kind === "multi" || (f.kind === "choice" && n <= CHIP_MAX)) {
    const chosen = f.kind === "multi" ? list(values, f.key) : [v].filter(Boolean);
    const pick = (x: string) =>
      f.kind === "multi"
        ? onSet(f.key, chosen.includes(x) ? chosen.filter((y) => y !== x) : [...chosen, x])
        : onSet(f.key, v === x ? "" : x);
    const joined =
      f.kind === "choice" && n <= SEG_MAX && f.options!.every((o) => o.label.length <= 28);
    control = (
      <span
        role={f.kind === "multi" ? "group" : "radiogroup"}
        {...labelled}
        className={cx(
          "max-w-full self-start",
          joined
            ? "rounded-card inline-flex flex-wrap shadow-[var(--cd-control)]"
            : "flex flex-wrap gap-1.5",
        )}
      >
        {f.options!.map((o, i) => {
          const on = chosen.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              role={f.kind === "multi" ? "checkbox" : "radio"}
              aria-checked={on}
              onClick={() => pick(o.value)}
              className={cx(
                CHOICE,
                on ? PICKED : UNPICKED,
                joined
                  ? cx(
                      "relative min-w-16 px-3.5",
                      i > 0 && "-ml-px",
                      i === 0 && "rounded-l-card",
                      i === n - 1 && "rounded-r-card",
                    )
                  : "rounded-card px-3 shadow-[var(--cd-control)]",
              )}
            >
              {on ? <CheckIcon {...ICON} strokeWidth={2.25} className="size-3.5 shrink-0" /> : null}
              {o.label}
            </button>
          );
        })}
      </span>
    );
  } else if (f.kind === "choice") {
    control = (
      <span className={cx(BOX, "relative pr-2")}>
        <select
          id={`${id}-c`}
          {...labelled}
          value={v}
          onChange={(e) => onSet(f.key, e.target.value)}
          className={cx(
            "min-w-0 flex-1 appearance-none bg-transparent py-1.5 pr-6 pl-2.5 outline-none",
            v ? "text-tk-ink" : "text-tk-ink-3",
          )}
        >
          <option value="">Pick an answer</option>
          {f.options!.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className={cx("text-micro text-tk-ink-3 absolute right-8", NUM)}>{n} answers</span>
        <ChevronDownIcon
          {...ICON}
          className="text-tk-ink-3 pointer-events-none absolute right-2 size-3.5"
        />
      </span>
    );
  } else if (f.kind === "long") {
    control = (
      <textarea
        id={`${id}-c`}
        {...labelled}
        rows={3}
        value={v}
        onChange={(e) => onSet(f.key, e.target.value)}
        className={cx(
          BOX,
          "text-tk-ink focus:border-tk-brand resize-y px-2.5 py-2 outline-none focus:shadow-[0_0_0_1px_var(--tk-surface),0_0_0_3px_var(--tk-brand)]",
        )}
      />
    );
  } else if (f.kind === "date") {
    control = (
      <DateBox
        id={`${id}-c`}
        labelled={labelled}
        value={v}
        today={today}
        onSet={(x) => onSet(f.key, x)}
      />
    );
  } else {
    control = (
      <span className={cx(BOX, f.unit ? "pl-2.5" : "px-2.5")}>
        <input
          id={`${id}-c`}
          {...labelled}
          type="text"
          inputMode={f.kind === "number" ? (f.decimal ? "decimal" : "numeric") : undefined}
          value={v}
          onChange={(e) => onSet(f.key, e.target.value)}
          className={cx("text-tk-ink min-w-0 flex-1 bg-transparent py-1.5 outline-none", NUM)}
        />
        {f.unit ? (
          <span className="bg-tk-sunk border-tk-line text-ui text-tk-ink-2 flex items-center self-stretch rounded-r-[7px] border-l px-3 font-medium">
            {f.unit}
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <div className={cx("flex min-w-0 flex-col gap-[7px]", wide && "@3xl:col-span-2")}>
      <label
        id={`${id}-l`}
        htmlFor={`${id}-c`}
        className="text-ui text-tk-ink flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-medium"
      >
        {f.label}
        {f.required ? (
          answered(values, f) ? null : (
            <span className={cx(TAG, "text-micro min-h-5")}>Needed</span>
          )
        ) : (
          <span className="text-tk-ink-3 font-normal">Optional</span>
        )}
      </label>
      {control}
      {error ? (
        <p id={`${id}-e`} className="text-cap text-tk-ink m-0 flex items-start gap-1.5 font-medium">
          <CircleAlertIcon {...ICON} className="mt-0.5 size-3 shrink-0" />
          {error}
        </p>
      ) : f.hint ? (
        <p id={`${id}-h`} className="text-cap text-tk-ink-3 m-0 font-medium">
          {f.hint}
        </p>
      ) : null}
    </div>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A date: typed as year-month-day, read back in words, with quick picks: Today, or the calendar. No native date
 * field on the page; Pick a date opens the kit's own calendar inline (a browser picker is blocked in the viewer).
 */
function DateBox({
  id,
  labelled,
  value,
  today,
  onSet,
}: {
  id: string;
  labelled: { "aria-labelledby": string; "aria-describedby"?: string };
  value: string;
  today?: string;
  onSet: (x: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const q = cx(
    "text-cap rounded-ctl inline-flex min-h-6 items-center gap-1 px-2 font-medium",
    MOTION,
    FOCUS,
  );
  return (
    <span className="flex flex-col gap-1.5">
      <span className={cx(BOX, "px-2.5")}>
        <CalendarIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
        <input
          id={id}
          {...labelled}
          type="text"
          inputMode="numeric"
          placeholder="YYYY-MM-DD"
          value={value}
          onChange={(e) => onSet(e.target.value)}
          className={cx(
            "text-tk-ink placeholder:text-tk-ink-4 min-w-0 flex-1 bg-transparent py-1.5 outline-none",
            NUM,
          )}
        />
        {ISO.test(value) ? (
          <span className={cx("text-cap text-tk-ink-3 font-medium", NUM)}>{fmtDate(value)}</span>
        ) : null}
      </span>
      <span className="relative flex flex-wrap gap-1.5">
        {today ? (
          <button
            type="button"
            onClick={() => onSet(today)}
            aria-pressed={value === today}
            className={cx(
              q,
              value === today
                ? "bg-tk-accent-tint text-tk-accent shadow-[inset_0_0_0_1px_var(--tk-brand)]"
                : "bg-tk-sunk text-tk-ink-2 hover:text-tk-ink shadow-[inset_0_0_0_1px_var(--tk-line)]",
            )}
          >
            Today
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className={cx(
            q,
            open
              ? "bg-tk-accent-tint text-tk-accent shadow-[inset_0_0_0_1px_var(--tk-brand)]"
              : "bg-tk-sunk text-tk-ink-2 hover:text-tk-ink shadow-[inset_0_0_0_1px_var(--tk-line)]",
          )}
        >
          Pick a date
        </button>
        {value ? (
          <button type="button" onClick={() => onSet("")} className={cx(LINK, "text-cap")}>
            Clear
          </button>
        ) : null}
      </span>
      {open ? (
        <span className="bg-tk-surface rounded-ctl block w-fit p-2 shadow-[inset_0_0_0_1px_var(--tk-line)]">
          <Calendar
            label="Pick a date"
            value={ISO.test(value) ? value : ""}
            today={today}
            onChange={(iso) => {
              onSet(iso);
              setOpen(false);
            }}
          />
        </span>
      ) : null}
    </span>
  );
}

/* ─── The side column ──────────────────────────────────────────────────────────────────────────────── */

/**
 * The fill desk's side column: where the entry stands (with Save), then the saved entries and the access log. It
 * stays in view while the form scrolls on a wide screen.
 */
export function FillAside({ progress, children }: { progress: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 @5xl:sticky @5xl:top-4">
      {progress}
      {children}
    </div>
  );
}

const C = 2 * Math.PI * 31;

/** The sections as a segmented ring: done segments in ink, the one in progress partly drawn, the rest a track. */
function Ring({ parts, done, of }: { parts: readonly number[]; done: number; of: number }) {
  const n = Math.max(parts.length, 1);
  const step = 360 / n;
  const gap = n > 1 ? 5 : 0;
  const seg = (C * (step - gap)) / 360;
  return (
    <span className="relative block size-[76px] shrink-0">
      <svg viewBox="0 0 76 76" aria-hidden className="block size-[76px]">
        <g fill="none" strokeWidth="6">
          {parts.map((p, i) => {
            const rot = `rotate(${-90 + i * step + gap / 2} 38 38)`;
            return (
              <g key={i}>
                <circle
                  cx="38"
                  cy="38"
                  r="31"
                  stroke="var(--tk-line)"
                  strokeDasharray={`${seg} ${C}`}
                  transform={rot}
                />
                {p > 0 ? (
                  <circle
                    cx="38"
                    cy="38"
                    r="31"
                    stroke="var(--tk-ink)"
                    strokeDasharray={`${seg * Math.min(p, 1)} ${C}`}
                    transform={rot}
                    className="ease-tk transition-[stroke-dasharray] duration-250 motion-reduce:transition-none"
                  />
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
      <span className="absolute inset-0 grid place-items-center text-center">
        <span className="flex flex-col">
          <span className={cx("text-head leading-none font-semibold tracking-[-0.02em]", NUM)}>
            {done}/{of}
          </span>
          <span className="text-micro text-tk-ink-3 font-medium">sections</span>
        </span>
      </span>
    </span>
  );
}

/** A step's mark: a filled ink circle with a tick, a partly drawn ring, or an outline. */
function StepMark({ state, part }: { state: "done" | "part" | "todo"; part: number }) {
  if (state === "done")
    return (
      <svg viewBox="0 0 18 18" aria-hidden className="mt-px size-[18px] shrink-0">
        <circle cx="9" cy="9" r="8" fill="var(--tk-ink)" />
        <path
          d="m5.5 9.2 2.3 2.2 4.6-4.8"
          fill="none"
          stroke="var(--tk-bg)"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  const c = 2 * Math.PI * 7;
  return (
    <svg viewBox="0 0 18 18" aria-hidden className="mt-px size-[18px] shrink-0" fill="none">
      <circle
        cx="9"
        cy="9"
        r="7"
        stroke={state === "part" ? "var(--tk-line-strong)" : "var(--tk-ink-4)"}
        strokeWidth={state === "part" ? 2.2 : 1.5}
      />
      {state === "part" ? (
        <circle
          cx="9"
          cy="9"
          r="7"
          stroke="var(--tk-ink)"
          strokeWidth="2.2"
          strokeDasharray={`${c * part} ${c}`}
          transform="rotate(-90 9 9)"
        />
      ) : null}
    </svg>
  );
}

/**
 * "This entry": the sections as a segmented ring and a list of steps (a press opens and moves to the section), then
 * Save. Save is off until nothing stops the entry, and the words under it say what to do first; pressed while off,
 * it shows every problem in the form. Ink only: a problem to fix is a form error, not the patient's state (rule C1).
 */
export function SectionProgress({
  sections,
  fields,
  values,
  problems,
  save,
}: {
  sections: readonly SectionDef[];
  fields: readonly FieldDef[];
  values: Values;
  problems: readonly Problem[];
  /** The entry's Save: its words, and what it does (it is pressed while off to show every problem). */
  save?: { label: string; onSave: () => void };
}) {
  const rows = rowsOf(sections, fields, values, problems);
  const doneN = rows.filter(complete).length;
  const going = rows.filter((r) => !complete(r) && r.done > 0).length;
  const cur = rows.find((r) => !complete(r) && r.of > 0)?.s.id;
  const first = problems[0];
  const firstLabel = first ? fields.find((f) => f.key === first.key)?.label : undefined;
  const reason = first
    ? first.text.includes("“") || !firstLabel
      ? `${first.text.replace(/\.$/, "")} to save.`
      : `${firstLabel}: ${first.text.replace(/\.$/, "")} to save.`
    : "";
  const reasonId = useId();
  return (
    <section aria-label="This entry" className={cx(SURFACE, "flex min-w-0 flex-col")}>
      <div className="flex items-center gap-4 p-4">
        <Ring
          parts={rows.map((r) => (complete(r) ? 1 : r.of ? r.done / r.of : 0))}
          done={doneN}
          of={rows.length}
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-body m-0 font-semibold tracking-[-0.01em]">This entry</h3>
          <p className="text-cap text-tk-ink-3 m-0 leading-snug font-medium">
            {doneN} {doneN === 1 ? "section" : "sections"} done
            {going ? `, ${going} in progress` : ""}.
            <br />
            {problems.length
              ? `${problems.length} ${problems.length === 1 ? "answer" : "answers"} still needed to save.`
              : "Ready to save."}
          </p>
        </div>
      </div>
      <ol
        aria-label="Sections of this entry"
        className="border-tk-line m-0 flex list-none flex-col gap-px border-t p-1.5"
      >
        {rows.map((r) => {
          const state = complete(r) ? "done" : r.done ? "part" : "todo";
          return (
            <li key={r.s.id}>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: r.s.id }))
                }
                className={cx(
                  "rounded-card flex w-full items-start gap-2.5 px-2.5 py-[7px] text-left",
                  MOTION,
                  FOCUS,
                  r.s.id === cur
                    ? "bg-tk-hover shadow-[inset_0_0_0_1px_var(--tk-line)]"
                    : "hover:bg-tk-hover",
                )}
              >
                <StepMark state={state} part={r.of ? r.done / r.of : 0} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={cx(
                      "text-ui leading-snug font-medium",
                      state === "todo" ? "text-tk-ink-2" : "text-tk-ink",
                    )}
                  >
                    {r.s.title}
                  </span>
                  <span className="text-cap text-tk-ink-3 leading-snug font-medium">
                    {r.fix
                      ? `${r.fix} still needed`
                      : complete(r)
                        ? "Done"
                        : r.done
                          ? `${r.done} of ${r.of} answered`
                          : "Not started"}
                  </span>
                </span>
                {r.of ? (
                  <span className={cx("text-cap text-tk-ink-3 pt-px font-medium", NUM)}>
                    {r.done}/{r.of}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
      {save ? (
        <div className="border-tk-line flex flex-col gap-2 border-t px-4 pt-3.5 pb-4">
          <button
            type="button"
            aria-disabled={problems.length ? true : undefined}
            aria-describedby={reasonId}
            onClick={save.onSave}
            className={cx(BTN_PRI, "w-full")}
          >
            {save.label}
          </button>
          <p
            id={reasonId}
            className="text-cap text-tk-ink-3 m-0 flex items-start gap-1.5 leading-snug font-medium"
          >
            <InfoIcon {...ICON} className="mt-px size-3.5 shrink-0" />
            <span>
              {problems.length
                ? `${reason}${problems.length > 1 ? ` ${problems.length - 1} more after that; press Save to see them all.` : ""}`
                : "A saved entry is never changed: a correction is a new entry."}
            </span>
          </p>
        </div>
      ) : null}
    </section>
  );
}
