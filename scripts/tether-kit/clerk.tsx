/**
 * The clerking desk on Tether Kit parts: the same shell, patient bar, glance parts and dialogs as the ward doctor desk.
 * Ten steps from presenting complaint to plan; the note writes itself beside the work. Every list, flag, suggestion
 * and score comes from the signed engines (`clerk-data.ts`); the patient is the synthetic Patient Three-3.
 * Nothing is saved. No dose is shown or suggested.
 */
import type { Derived, Draft, DxLink } from "./clerk-data";
import type { Complaint, History, PropValue, SymptomEntry, YesNo } from "@/lib/clerking/answers";
import type { Property, Symptom } from "@/lib/clerking/catalogue";
import type { AskRow } from "@/lib/clerking/impression/ask";
import type { Association } from "@/lib/clerking/impression/associations";
import type { BoardRow, DxMeta, Likelihood } from "@/lib/clerking/impression/board";
import type { OnsetId } from "@/lib/clerking/impression/catalogue";
import type { CellState, Column as EvColumn } from "@/lib/clerking/impression/evidence";
import type { Finding, StepTag } from "@/lib/clerking/impression/facts";
import type { SectionId } from "@/lib/clerking/status";
import type { Column, Sentence, SummaryItem } from "@/lib/clerking/summary/compose";
import type { SummaryDraft } from "@/lib/clerking/summary/review";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClipboardListIcon,
  Columns3Icon,
  FileTextIcon,
  HistoryIcon,
  HomeIcon,
  LayoutGridIcon,
  LightbulbIcon,
  ListChecksIcon,
  ListIcon,
  LockIcon,
  MessageSquareTextIcon,
  MinusIcon,
  PlusIcon,
  Rows3Icon,
  SearchIcon,
  StarIcon,
  StethoscopeIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";

import {
  AllergyList,
  Avatar,
  Button,
  Card,
  CheckList,
  Chip,
  Combobox,
  CountStepper,
  cx,
  Dialog,
  EASE,
  EmptyState,
  Field,
  FlagList,
  FOCUS,
  HEALTH_TEXT,
  IC,
  ICON,
  IconButton,
  Input,
  Kbd,
  KeyValueGrid,
  Label,
  MedicineList,
  NoteBlocks,
  Notice,
  NUM,
  Outcome,
  PatientActions,
  PillSelect,
  PLACE,
  Popover,
  Presence,
  ProgressBar,
  ScaleInput,
  ScoreChip,
  Segments,
  SheetTable,
  StatusTag,
  SwitchRow,
  SyncStatus,
  Tabs,
  Tag,
  Textarea,
  ToastRegion,
  Unfold,
  useToasts,
  ViewToggle,
  WorkList,
  WorkRow,
} from "@/components/tether-kit";
import {
  addComplaint,
  applyProp,
  cageScore,
  durationText,
  emptyEntry,
  nothingElse,
  packYears,
  removeComplaint,
  setAlcohol,
  setDuration,
  setFlag,
  setRos,
  setTobacco,
  toggleAnswer,
  toggleEntry,
  toggleIn,
  updateComplaint,
  updateRosDetail,
} from "@/lib/clerking/answers";
import { appliesTo, isRestricted, rosSystemsFor } from "@/lib/clerking/catalogue";
import { SECTION_BLOCK, symptomSentence } from "@/lib/clerking/compose";
import { acvpuOf } from "@/lib/clerking/exam/scores";
import { answerAsk } from "@/lib/clerking/impression/ask";
import {
  afterSwap,
  canMove,
  move,
  REASON_MIN_WORDS,
  withLikelihood,
  withoutDx,
  words,
} from "@/lib/clerking/impression/board";
import {
  acceptColumn,
  cellState,
  counts,
  explainWithLeading,
  nextState,
  pendingSuggestions,
  withMark,
} from "@/lib/clerking/impression/evidence";
import { relWord } from "@/lib/clerking/impression/relations";
import { stageNote } from "@/lib/clerking/impression/stages";
import { SUGGESTION_CHIPS } from "@/lib/clerking/impression/suggest";
import { OCCUPATIONS, operationGroups, OPERATIONS } from "@/lib/clerking/pick-lists";
import { OBS_WORD } from "@/lib/clerking/plan/observations";
import { SECTIONS, systemStatuses } from "@/lib/clerking/status";
import { hashString, markReviewed } from "@/lib/clerking/summary/review";
import { DxBoard } from "./clerk-board";
import {
  ALLERGIES,
  blankDraft,
  CAGE_ITEMS,
  CAGE_NOTE,
  CAT,
  derive,
  DX,
  DX_GROUPS,
  DX_NAME,
  DX_OPTIONS,
  EXAM_SYSTEMS,
  MEDICINES,
  parseNow,
  PATIENT,
  sampleDraft,
  TEST_NAME,
} from "./clerk-data";
import { ClerkSchedule, ClerkTodo, RecordAccessDialog, TestOrderDialog } from "./clerk-more";
import { SystemsPanel } from "./clerk-systems";
import { VitalsPanel } from "./clerk-vitals";
import { news2Tone } from "./show-data";

type Theme = "auto" | "light" | "dark";
type Step = SectionId;
type DockTab = "note" | "todo" | "flags";
const STEP_IDS = SECTIONS.map((s) => s.id);
const SEX = PATIENT.sex;
const OPT = CAT.data.option_sets as Record<string, { id: string; label: string }[]>;

/* ─── Icons, one per step ─────────────────────────────────────────── */

function stepIcon(id: Step, size: "s" | "m" = "s") {
  const c = size === "s" ? "size-3.5" : "size-5";
  const I = {
    complaint: MessageSquareTextIcon,
    history: BookOpenIcon,
    systems: ListChecksIcon,
    pmh: HistoryIcon,
    fh: UsersIcon,
    social: HomeIcon,
    exam: StethoscopeIcon,
    summary: FileTextIcon,
    impression: LightbulbIcon,
    plan: ClipboardListIcon,
  }[id];
  return <I {...ICON} className={c} />;
}

/** History steps sit in violet, the assessment in cyan (rule C6: a place hue, never a state). */
const STEP_HUE = (id: Step) =>
  SECTIONS.find((s) => s.id === id)!.group === "history" ? "violet" : "cyan";

const TONE_TAG = {
  done: "done",
  partial: "doing",
  required: "live",
  open: "todo",
} as const;

/* ─── Small rows ─────────────────────────────────────────────────── */

/** A yes / no question. Pressing the chosen answer again clears it back to "not asked" (Law 4). */
function YesNoRow({
  label,
  value,
  onAnswer,
  locked,
  note,
  children,
}: {
  label: ReactNode;
  value: YesNo | undefined;
  onAnswer: (a: YesNo) => void;
  locked?: boolean;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="border-tk-line border-b py-2 last:border-b-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui text-tk-ink flex min-w-0 flex-1 items-center gap-1.5">
          {label}
          {locked ? (
            <LockIcon {...ICON} aria-label="Restricted" className="text-tk-ink-3 size-3" />
          ) : null}
        </span>
        {note ?? (
          <span className="flex gap-1.5">
            <Chip selected={value === "yes"} onClick={() => onAnswer("yes")}>
              Yes
            </Chip>
            <Chip selected={value === "no"} onClick={() => onAnswer("no")}>
              No
            </Chip>
          </span>
        )}
      </div>
      {children ?? null}
    </div>
  );
}

function Chips({
  label,
  options,
  selected,
  onPick,
}: {
  label: string;
  options: readonly { id: string; label: string }[];
  selected: (id: string) => boolean;
  onPick: (id: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Chip key={o.id} selected={selected(o.id)} onClick={() => onPick(o.id)}>
          {o.label}
        </Chip>
      ))}
    </div>
  );
}

function Block({
  tools,
  title,
  children,
  aside,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  /** Controls pushed to the right of the heading: a view switch. */
  tools?: ReactNode;
}) {
  return (
    <section className="border-tk-line flex flex-col gap-2 border-t pt-3 first:border-t-0 first:pt-0">
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">{title}</h3>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
        {tools ? <span className="ml-auto">{tools}</span> : null}
      </header>
      <div>{children}</div>
    </section>
  );
}

/* ─── One symptom's properties, as the catalogue lists them ───────── */

export interface PropRow {
  key: string;
  label: string;
  /** The answer in words, or null while unasked. */
  value: string | null;
  control: ReactNode;
}

/** A symptom's catalogue questions (how long, then each property) with their answers and controls. */
function propertyRows(
  symptom: Symptom,
  entry: SymptomEntry,
  onChange: (e: SymptomEntry) => void,
  onPickedOne?: () => void,
  only?: readonly (Property & { shown_when?: { property: string; includes_any: string[] } })[],
): PropRow[] {
  const props = only
    ? only.filter((p) => {
        const w = p.shown_when;
        if (!w) return true;
        const v = entry.props[w.property];
        return (Array.isArray(v) ? v : [v]).some((x) => w.includes_any.includes(String(x)));
      })
    : CAT.properties(symptom.id);
  const units = OPT.duration_unit ?? [];
  const has = (p: Property, id: string) => {
    const v: PropValue | undefined = entry.props[p.id];
    return Array.isArray(v) ? v.includes(id) : v === id;
  };
  const answer = (p: Property): string | null => {
    const v = entry.props[p.id];
    if (v == null || v === "" || (Array.isArray(v) && !v.length)) return null;
    if (p.kind === "one" || p.kind === "many") {
      const ids = Array.isArray(v) ? v : [String(v)];
      return ids.map((id) => p.options.find((o) => o.id === id)?.label ?? id).join(", ");
    }
    if (p.kind === "scale") return `${v} out of 10`;
    return p.unit ? `${v} ${p.unit}` : String(v);
  };
  return [
    ...(symptom.duration
      ? [
          {
            key: "duration",
            label: "How long",
            value: entry.duration ? durationText(entry.duration) : null,
            control: (
              <span className="flex flex-wrap items-center gap-2">
                <CountStepper
                  label="Duration"
                  min={1}
                  max={999}
                  value={entry.duration?.value ?? 0}
                  onChange={(n) =>
                    onChange(setDuration(entry, { delta: n - (entry.duration?.value ?? 0) }))
                  }
                />
                <Chips
                  label="Unit"
                  options={units}
                  selected={(id) => entry.duration?.unit === id}
                  onPick={(id) =>
                    onChange(
                      setDuration(entry, { unit: id as "days", delta: entry.duration ? 0 : 1 }),
                    )
                  }
                />
              </span>
            ),
          },
        ]
      : []),
    ...props.map((p) => ({
      key: p.id,
      label: p.label,
      value: answer(p),
      control:
        p.kind === "one" || p.kind === "many" ? (
          <Chips
            label={p.label}
            options={p.options}
            selected={(id) => has(p, id)}
            onPick={(id) => {
              onChange(applyProp(entry, p, id));
              if (p.kind === "one" && !has(p, id)) onPickedOne?.();
            }}
          />
        ) : p.kind === "count" ? (
          <CountStepper
            label={p.label}
            value={Number(entry.props[p.id] ?? 0)}
            onChange={(n) => onChange(applyProp(entry, p, n))}
          />
        ) : p.kind === "scale" ? (
          <ScaleInput
            label={p.label}
            low="None"
            high="Worst"
            value={typeof entry.props[p.id] === "number" ? (entry.props[p.id] as number) : null}
            onChange={(n) => onChange(applyProp(entry, p, n ?? Number(entry.props[p.id])))}
          />
        ) : (
          <span className="block max-w-48">
            <Input
              aria-label={p.label}
              value={String(entry.props[p.id] ?? "")}
              unit={p.unit}
              onChange={(e) => onChange(applyProp(entry, p, e.target.value))}
            />
          </span>
        ),
    })),
  ];
}

function PropertyEditor({
  symptom,
  entry,
  onChange,
  compact,
}: {
  symptom: Symptom;
  entry: SymptomEntry;
  onChange: (e: SymptomEntry) => void;
  /** Inside a review-of-systems row: the questions only, no note line or progress. */
  compact?: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [left, setLeft] = useState<"left" | "all">("all");
  const rows = propertyRows(symptom, entry, onChange, () => setEditing(null));
  const asked = rows.filter((r) => r.value).length;
  const shown = left === "left" ? rows.filter((r) => !r.value || r.key === editing) : rows;
  const sentence = symptomSentence(CAT, symptom, entry as Complaint);
  if (compact && !rows.length)
    return <p className="text-cap text-tk-ink-3 m-0">The catalogue asks nothing more here.</p>;
  return (
    <div className="flex flex-col gap-3">
      {compact ? null : (
        <>
          <div className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-1 border px-3 py-2">
            <span className="text-cap text-tk-ink-3">Goes into the note as</span>
            <span className="text-ui text-tk-ink">{sentence || "Nothing yet: answer below."}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="min-w-40 flex-1">
              <ProgressBar
                done={asked}
                total={rows.length}
                label={`${asked} of ${rows.length} asked`}
              />
            </span>
            <span className={cx("text-cap text-tk-ink-2", NUM)}>
              {asked} of {rows.length} asked
            </span>
            <Segments
              label="Which questions"
              value={left}
              onChange={setLeft}
              options={[
                { value: "left", label: "Left to ask" },
                { value: "all", label: "All" },
              ]}
            />
          </div>
        </>
      )}
      <ul className="m-0 flex list-none flex-col p-0">
        {shown.map((r) => {
          const open = !r.value || editing === r.key;
          return (
            <li
              key={r.key}
              className="border-tk-line grid gap-x-3 gap-y-1 border-b py-2 last:border-b-0 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
            >
              <span className="text-cap text-tk-ink-2 pt-1 font-medium">{r.label}</span>
              {open ? (
                <div className="flex min-w-0 flex-col gap-1.5">
                  {r.control}
                  {r.value ? (
                    <span>
                      <Button size="s" tone="ghost" onClick={() => setEditing(null)}>
                        Done
                      </Button>
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-2">
                  <CheckIcon {...ICON} className="text-tk-accent size-3.5 shrink-0" />
                  <span className="text-ui text-tk-ink min-w-0 flex-1">{r.value}</span>
                  <Button size="s" tone="ghost" onClick={() => setEditing(r.key)}>
                    Change
                  </Button>
                </div>
              )}
            </li>
          );
        })}
        {!shown.length ? (
          <li className="text-ui text-tk-ink-3 py-2">Every question here is asked.</li>
        ) : null}
      </ul>
    </div>
  );
}

/**
 * A positive in review of systems: its answers sit as one line under the symptom, and its
 * questions unfold beneath only while they are being asked. Each question folds into the line
 * once answered, and the whole thing folds itself when the last one is answered.
 */
function InlineDetail({
  symptom,
  only,
  entry,
  onChange,
  open,
  setOpen,
}: {
  symptom: Symptom;
  only?: Parameters<typeof propertyRows>[4];
  entry: SymptomEntry;
  onChange: (e: SymptomEntry) => void;
  open: boolean;
  setOpen: (o: boolean) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const change = (e: SymptomEntry) => {
    onChange(e);
    if (propertyRows(symptom, e, () => {}, undefined, only).every((r) => r.value)) {
      setEditing(null);
      setOpen(false);
    }
  };
  const rows = propertyRows(symptom, entry, change, () => setEditing(null), only);
  if (!rows.length) return null;
  const answered = rows.filter((r) => r.value);
  const left = rows.length - answered.length;
  const asking = rows.filter((r) => !r.value || r.key === editing);
  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-1 pt-1">
        {answered.map((r) => (
          <button
            key={r.key}
            type="button"
            title={`Change ${r.label.toLowerCase()}`}
            aria-pressed={open && editing === r.key}
            onClick={() => {
              setEditing(r.key);
              setOpen(true);
            }}
            className={cx(
              "rounded-mark border-tk-line bg-tk-surface hover:border-tk-line-strong hover:bg-tk-hover text-cap inline-flex max-w-full min-w-0 items-baseline gap-1 border px-1.5 py-0.5 text-left",
              open && editing === r.key && "border-tk-accent-line bg-tk-accent-tint",
              FOCUS,
            )}
          >
            <span className="text-tk-ink-3 shrink-0">{r.label}</span>
            <span className={"text-tk-ink min-w-0 truncate font-medium"}>{r.value}</span>
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setEditing(null);
            setOpen(!open);
          }}
          className={cx(
            "rounded-mark text-cap text-tk-accent hover:bg-tk-hover inline-flex items-center gap-1 border border-dashed px-1.5 py-0.5 font-medium",
            open ? "border-tk-accent-line" : "border-tk-line-strong",
            FOCUS,
          )}
        >
          {open ? "Fold" : left ? `${left} of ${rows.length} to ask` : "All asked"}
          <ChevronDownIcon
            {...ICON}
            className={cx(
              "ease-tk size-3.5 transition-transform duration-150 motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      </div>
      <Unfold open={open}>
        <ul className="m-0 flex list-none flex-col p-0 pt-1">
          {(asking.length ? asking : rows).map((r) => (
            <li
              key={r.key}
              className="grid gap-x-3 gap-y-1 py-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
            >
              <span className="text-cap text-tk-ink-2 pt-1 font-medium">{r.label}</span>
              <div className="min-w-0">{r.control}</div>
            </li>
          ))}
        </ul>
      </Unfold>
    </div>
  );
}

function ComplaintDialog({
  complaint,
  onChange,
  onClose,
}: {
  complaint: Complaint;
  onChange: (c: Complaint) => void;
  onClose: () => void;
}) {
  const s = complaint.symptom ? CAT.symptom(complaint.symptom) : undefined;
  return (
    <Dialog
      open
      size="wide"
      onClose={onClose}
      title={s?.label ?? complaint.text ?? "Complaint"}
      description={
        s
          ? "What the signed catalogue asks about this complaint. Answered questions fold to one line."
          : "Typed words: uncatalogued, no properties. They never drive a flag."
      }
      actions={
        <Button tone="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      {s ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <PropertyEditor
            symptom={s}
            entry={complaint}
            onChange={(e) => onChange({ ...complaint, ...e })}
          />
          <div className="lg:border-tk-line flex flex-col gap-1 lg:border-l lg:pl-4">
            <span className="flex items-center gap-2 pb-1">
              <span className="text-ui text-tk-ink font-semibold">Red flags to ask</span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {s.red_flags.filter((f) => complaint.flags[f.id]).length} of {s.red_flags.length}{" "}
                asked
              </span>
            </span>
            {s.red_flags.length ? (
              s.red_flags.map((f) => (
                <YesNoRow
                  key={f.id}
                  label={f.label}
                  locked={isRestricted(f.sensitivity)}
                  value={complaint.flags[f.id]}
                  onAnswer={(a) => onChange({ ...complaint, ...setFlag(complaint, f.id, a) })}
                />
              ))
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">The catalogue lists no red flags here.</p>
            )}
          </div>
        </div>
      ) : (
        <p className="text-ui text-tk-ink-2 m-0">{complaint.text}</p>
      )}
    </Dialog>
  );
}

/* ─── The ten steps ──────────────────────────────────────────────── */

interface StepProps {
  d: Draft;
  x: Derived;
  set: (fn: (d: Draft) => Draft) => void;
  setH: (fn: (h: History) => History) => void;
  openComplaint: (key: string) => void;
  go: (s: Step) => void;
  /** A step that needs the whole desk (the diagnosis board) hides the flags and note column. */
  setFull?: (on: boolean) => void;
}

const COMPLAINT_OPTIONS = CAT.symptoms
  .filter((s) => s.offer_as_complaint && appliesTo(s.applies_to_sex, SEX))
  .map((s) => ({ value: s.id, label: s.label, hint: s.synonyms.slice(0, 3).join(", ") }));

function ComplaintStep({ d, setH, set, openComplaint }: StepProps) {
  const [seq, setSeq] = useState(1);
  const [all, setAll] = useState(false);
  const [cards, setCards] = useState(false);
  /** The one complaint card whose questions are showing. */
  const [cardOpen, setCardOpen] = useState<string | null>(null);
  const add = (id: string) => {
    const key = `c${seq}`;
    setSeq(seq + 1);
    setH((h) => addComplaint(h, id, key));
    openComplaint(key);
  };
  const picks = (CAT.data.complaint_quick_picks as string[])
    .map((id) => CAT.symptom(id))
    .filter((s): s is Symptom => !!s && appliesTo(s.applies_to_sex, SEX));
  return (
    <>
      <Block
        title="Complaints"
        aside={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Tag>{d.history.complaints.length}</Tag>
            <span className="flex items-center gap-1.5">
              History from
              <PillSelect
                label="History from"
                value={d.header.historian ?? ""}
                options={[
                  { value: "", label: "Not said" },
                  ...(OPT.historian ?? []).map((o) => ({ value: o.id, label: o.label })),
                ]}
                onChange={(v) =>
                  set((x) => ({ ...x, header: { ...x.header, historian: v || undefined } }))
                }
              />
            </span>
          </span>
        }
        tools={
          <ViewToggle
            label="Complaints view"
            value={cards ? "cards" : "list"}
            onChange={(v) => setCards(v === "cards")}
            options={[
              { value: "list", label: "List", icon: <Rows3Icon {...ICON} className="size-3.5" /> },
              {
                value: "cards",
                label: "Cards",
                icon: <LayoutGridIcon {...ICON} className="size-3.5" />,
              },
            ]}
          />
        }
      >
        {d.history.complaints.length && cards ? (
          <div className="grid gap-2 @3xl:grid-cols-2">
            {d.history.complaints.map((c) => {
              const s = c.symptom ? CAT.symptom(c.symptom) : undefined;
              const actions = (
                <>
                  <Button size="s" tone="primary" onClick={() => openComplaint(c.key)}>
                    Red flags and more
                  </Button>
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => setH((h) => removeComplaint(h, c.key))}
                  >
                    Remove
                  </Button>
                </>
              );
              const open = cardOpen === c.key;
              return s ? (
                <div
                  key={c.key}
                  className={cx(
                    "rounded-card bg-tk-surface flex flex-col border p-2",
                    open ? "border-tk-line-strong @3xl:col-span-2" : "border-tk-line",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <MessageSquareTextIcon {...ICON} className="text-tk-ink-3 size-4 shrink-0" />
                    <span className="text-ui text-tk-ink min-w-0 flex-1 font-semibold">
                      {s.label}
                    </span>
                    <Button size="s" tone="ghost" onClick={() => openComplaint(c.key)}>
                      Red flags and more
                    </Button>
                    <IconButton
                      size="s"
                      label={`Remove ${s.label}`}
                      onClick={() => setH((h) => removeComplaint(h, c.key))}
                    >
                      <XIcon {...ICON} className="size-3.5" />
                    </IconButton>
                  </div>
                  <InlineDetail
                    symptom={s}
                    entry={c}
                    onChange={(e) => setH((h) => updateComplaint(h, c.key, () => ({ ...c, ...e })))}
                    open={open}
                    setOpen={(o) => setCardOpen(o ? c.key : null)}
                  />
                </div>
              ) : (
                <div key={c.key} className="rounded-card border-tk-line border p-2">
                  <span className="text-ui text-tk-ink">{c.text}</span>
                  <div className="flex gap-1.5 pt-2">{actions}</div>
                </div>
              );
            })}
          </div>
        ) : d.history.complaints.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {d.history.complaints.map((c) => {
              const s = c.symptom ? CAT.symptom(c.symptom) : undefined;
              return (
                <li key={c.key} className="border-tk-line flex items-start gap-2 border-b py-2">
                  <button
                    type="button"
                    onClick={() => openComplaint(c.key)}
                    className="hover:bg-tk-hover rounded-ctl flex min-w-0 flex-1 flex-col items-start px-1 py-0.5 text-left"
                  >
                    <span className="text-ui text-tk-ink font-semibold">{s?.label ?? c.text}</span>
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      {c.duration ? `For ${durationText(c.duration)}` : "How long? Not asked yet"}
                    </span>
                    {s ? (
                      <span className="text-cap text-tk-ink-3 line-clamp-2">
                        {symptomSentence(CAT, s, c) || "Open to add its properties"}
                      </span>
                    ) : null}
                  </button>
                  <IconButton
                    label={`Remove ${s?.label ?? c.text}`}
                    onClick={() => setH((h) => removeComplaint(h, c.key))}
                  >
                    <XIcon {...ICON} className="size-3.5" />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="No complaint yet" body="Add what brought the patient in." />
        )}
        <div className="flex flex-col gap-2 pt-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Combobox
                aria-label="Add a complaint"
                options={COMPLAINT_OPTIONS}
                value={null}
                onChange={(v) => v && add(v)}
                placeholder="Search symptoms, synonyms and local words"
                empty="No symptom in the catalogue matches"
                lead={<PlusIcon {...ICON} className="size-3.5" />}
              />
            </div>
            <Button icon={<ListIcon {...ICON} className="size-3.5" />} onClick={() => setAll(true)}>
              All symptoms
            </Button>
          </div>
          <AllSymptomsDialog
            open={all}
            onClose={() => setAll(false)}
            has={(id) => d.history.complaints.some((c) => c.symptom === id)}
            onAdd={(id) => {
              const key = `c${seq}`;
              setSeq(seq + 1);
              setH((h) => addComplaint(h, id, key));
            }}
          />
          <Chips
            label="Common complaints"
            options={picks.map((s) => ({ id: s.id, label: s.label }))}
            selected={(id) => d.history.complaints.some((c) => c.symptom === id)}
            onPick={add}
          />
        </div>
      </Block>
    </>
  );
}

function HistoryStep({ d, setH }: StepProps) {
  const also = d.history.complaints.flatMap((c) => {
    const s = c.symptom ? CAT.symptom(c.symptom) : undefined;
    return s
      ? s.also_ask.map((a) => ({ key: `${s.id}:${a.id}`, label: a.label, from: s.label }))
      : [];
  });
  return (
    <>
      <Block title="The story">
        <Field
          label="In the patient's words"
          hint="The facts from the complaint are already in the note."
        >
          {(f) => (
            <Textarea
              {...f}
              rows={5}
              value={d.history.story ?? ""}
              onChange={(e) => setH((h) => ({ ...h, story: e.target.value }))}
            />
          )}
        </Field>
      </Block>
      {also.length ? (
        <Block title="Also asked, because of the complaints">
          {also.map((a) => (
            <YesNoRow
              key={a.key}
              label={
                <span className="flex flex-col">
                  {a.label}
                  <span className="text-cap text-tk-ink-3">{a.from}</span>
                </span>
              }
              value={d.history.alsoAsked[a.key]}
              onAnswer={(v) =>
                setH((h) => ({ ...h, alsoAsked: toggleAnswer(h.alsoAsked, a.key, v) }))
              }
            />
          ))}
        </Block>
      ) : null}
    </>
  );
}

function SystemsStep({ d, x, setH }: StepProps) {
  const systems = rosSystemsFor(CAT, SEX);
  const st = systemStatuses(CAT, d.history, x.linked, SEX);
  const [sheet, setSheet] = useState(false);
  const [cell, setCell] = useState<{ row: string; col: string } | null>(null);
  const rows = systems.map((sys, i) => ({ sys, s: st[i]! }));
  const firstOpen = rows.find((r) => r.s.open > 0)?.sys.id ?? systems[0]?.id ?? "";
  const [sel, setSel] = useState(firstOpen);
  /** The one positive whose questions are showing; the rest stay folded to their summary. */
  const [detail, setDetail] = useState<string | null>(null);
  const cur = rows.find((r) => r.sys.id === sel) ?? rows[0]!;
  const reviewed = rows.filter((r) => r.s.tone === "done").length;
  const positives = rows.flatMap((r) =>
    r.s.yes.map((id) => ({
      sys: r.sys.id,
      id,
      label: r.sys.items.find((it) => it.id === id)?.label ?? id,
    })),
  );
  const clearSystem = (r: (typeof rows)[number]) => {
    const linkedHere = new Set(r.sys.items.map((it) => it.id).filter((id) => x.linked.has(id)));
    setH((h) =>
      nothingElse(
        h,
        r.sys.items.map((it) => it.id),
        linkedHere,
      ),
    );
  };
  const nextOpen = (after: string) => {
    const i = rows.findIndex((r) => r.sys.id === after);
    const later = [...rows.slice(i + 1), ...rows.slice(0, i)];
    return later.find((r) => r.s.open > 0)?.sys.id ?? null;
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="min-w-40 flex-1">
          <ProgressBar
            done={reviewed}
            total={rows.length}
            label={`${reviewed} of ${rows.length} systems reviewed`}
          />
        </span>
        <span className={cx("text-cap text-tk-ink-2", NUM)}>
          {reviewed} of {rows.length} systems reviewed
        </span>
        <ViewToggle
          label="Systems view"
          value={sheet ? "sheet" : "focus"}
          onChange={(v) => setSheet(v === "sheet")}
          options={[
            {
              value: "focus",
              label: "One system",
              icon: <Rows3Icon {...ICON} className="size-3.5" />,
            },
            {
              value: "sheet",
              label: "Sheet",
              icon: <Columns3Icon {...ICON} className="size-3.5" />,
            },
          ]}
        />
      </div>
      {positives.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-cap text-tk-ink-3">Positive</span>
          {positives.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSheet(false);
                setSel(p.sys);
              }}
              className={cx(
                "rounded-mark border-tk-line text-cap text-tk-ink hover:bg-tk-hover border px-1.5 py-0.5",
                FOCUS,
                EASE,
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      ) : null}
      {sheet ? (
        <SheetTable
          label="Review of systems as a sheet"
          rows={rows}
          rowKey={(r) => r.sys.id}
          active={cell}
          onCell={(row, col) => {
            const r = rows.find((z) => z.sys.id === row)!;
            if (cell?.row === row && cell.col === col && col === "open" && r.s.open) clearSystem(r);
            else if (cell?.row === row && cell.col === col) {
              setSel(row);
              setSheet(false);
            } else setCell({ row, col });
          }}
          columns={[
            {
              key: "system",
              head: "System",
              icon: <ListChecksIcon {...ICON} className="size-3.5" />,
              cell: (r) => <span className="text-ui text-tk-ink font-semibold">{r.sys.label}</span>,
            },
            {
              key: "yes",
              head: "Positive",
              cell: (r) =>
                r.s.yes.length ? (
                  <span className="text-ui text-tk-ink">
                    {r.s.yes
                      .map((id) => r.sys.items.find((it) => it.id === id)?.label ?? id)
                      .join(", ")}
                  </span>
                ) : (
                  <span className="text-cap text-tk-ink-4">None</span>
                ),
            },
            {
              key: "no",
              head: "No",
              align: "right",
              cell: (r) => <span className={NUM}>{r.s.no}</span>,
            },
            {
              key: "open",
              head: "Open",
              align: "right",
              cell: (r) => (
                <span className={cx(NUM, r.s.open > 0 && "font-semibold")}>{r.s.open}</span>
              ),
            },
            {
              key: "state",
              head: "State",
              cell: (r) => <Tag state={TONE_TAG[r.s.tone]}>{r.s.text}</Tag>,
            },
          ]}
        />
      ) : (
        <div className="rounded-card border-tk-line grid overflow-hidden border @3xl:grid-cols-[13rem_minmax(0,1fr)]">
          <nav
            aria-label="Body systems"
            className="border-tk-line bg-tk-sunk flex gap-1 overflow-x-auto border-b p-1.5 @3xl:flex-col @3xl:overflow-visible @3xl:border-r @3xl:border-b-0"
          >
            {rows.map((r) => {
              const here = r.sys.id === cur.sys.id;
              const mark = !r.s.open ? "all" : r.s.yes.length || r.s.no ? "some" : "none";
              return (
                <button
                  key={r.sys.id}
                  type="button"
                  aria-current={here ? "true" : undefined}
                  onClick={() => setSel(r.sys.id)}
                  className={cx(
                    "rounded-ctl flex shrink-0 items-center gap-2 px-2 py-1.5 text-left",
                    FOCUS,
                    EASE,
                    here ? "bg-tk-surface shadow-tk-float" : "hover:bg-tk-hover",
                  )}
                >
                  <span
                    aria-hidden
                    className={cx(
                      "inline-flex size-4 shrink-0 items-center justify-center rounded-full border",
                      mark === "all"
                        ? "border-tk-brand bg-tk-brand text-tk-on-brand"
                        : mark === "some"
                          ? "border-tk-brand"
                          : "border-tk-line-strong",
                    )}
                  >
                    {mark === "all" ? (
                      <CheckIcon {...ICON} className="size-2.5" strokeWidth={3} />
                    ) : mark === "some" ? (
                      <span className="bg-tk-brand size-1.5 rounded-full" />
                    ) : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={cx(
                        "text-ui truncate",
                        here ? "text-tk-ink font-semibold" : "text-tk-ink-2",
                      )}
                    >
                      {r.sys.label}
                    </span>
                    <span className={cx("text-micro text-tk-ink-3 hidden @3xl:block", NUM)}>
                      {r.s.yes.length ? `${r.s.yes.length} yes · ` : ""}
                      {r.s.open ? `${r.s.open} open` : "all answered"}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
          <section aria-label={cur.sys.label} className="flex min-w-0 flex-col">
            <header className="border-tk-line flex flex-wrap items-center gap-2 border-b px-3 py-2">
              <h3 className="text-ui text-tk-ink m-0 font-semibold">{cur.sys.label}</h3>
              <Tag state={TONE_TAG[cur.s.tone]}>{cur.s.text}</Tag>
              <span className="ml-auto flex flex-wrap gap-1.5">
                <Button
                  size="s"
                  disabledReason={cur.s.open ? undefined : "Every question here is answered"}
                  onClick={() => {
                    clearSystem(cur);
                    const n = nextOpen(cur.sys.id);
                    if (n) setSel(n);
                  }}
                >
                  Nothing else{cur.s.open ? ` · ${cur.s.open} to no` : ""}
                </Button>
                <Button
                  size="s"
                  tone="ghost"
                  disabledReason={
                    nextOpen(cur.sys.id) ? undefined : "No other system has open questions"
                  }
                  onClick={() => {
                    const n = nextOpen(cur.sys.id);
                    if (n) setSel(n);
                  }}
                >
                  Next open system
                </Button>
              </span>
            </header>
            <div className="px-3 py-1">
              {cur.sys.items.map((it) => {
                const lk = x.linked.get(it.id);
                return (
                  <YesNoRow
                    key={it.id}
                    label={it.label}
                    locked={isRestricted(it.sensitivity)}
                    value={d.history.ros[it.id]}
                    onAnswer={(a) => {
                      setH((h) => setRos(h, it.id, a));
                      const asking = a === "yes" && d.history.ros[it.id] !== "yes";
                      if (asking) setDetail(it.id);
                      else if (detail === it.id) setDetail(null);
                    }}
                    note={
                      lk ? (
                        <Tag state="done">
                          {lk.answer === "yes" ? "Yes" : "No"}, from the complaint
                        </Tag>
                      ) : undefined
                    }
                  >
                    {lk || !CAT.symptom(it.id) || d.history.ros[it.id] !== "yes" ? null : (
                      <InlineDetail
                        symptom={CAT.symptom(it.id)!}
                        entry={d.history.rosDetail[it.id] ?? emptyEntry()}
                        onChange={(e) => setH((h) => updateRosDetail(h, it.id, () => e))}
                        open={detail === it.id}
                        setOpen={(o) => setDetail(o ? it.id : null)}
                      />
                    )}
                  </YesNoRow>
                );
              })}
            </div>
          </section>
        </div>
      )}
      <p className="text-cap text-tk-ink-3 m-0">
        Nothing is answered until you answer it. Answers carried from a complaint are marked.
      </p>
    </>
  );
}

/** The clerker's reminders: each gap the clerking still has. One is done when its gap is filled or ticked. */
function todoList(d: Draft, x: Derived) {
  const v = d.vitals;
  const sys = systemStatuses(CAT, d.history, x.linked, SEX);
  const rosOpen = sys.filter((s) => s.tone !== "done").length;
  return [
    {
      id: "allergy",
      title: "Confirm allergies with the patient",
      note: "04 Past history",
      filled: d.allergiesConfirmed,
    },
    {
      id: "ros",
      title: "Finish the review of systems",
      note: `03 · ${rosOpen} systems still open`,
      filled: !rosOpen,
    },
    {
      id: "dbp",
      title: "Record blood pressure (systolic/diastolic)",
      note: "07 Examination · triage had systolic only",
      filled: !!parseNow(v).values.dbp,
    },
    {
      id: "air",
      title: "Record air or oxygen",
      note: "07 · NEWS2 is incomplete without it",
      filled: !!v.oxygen,
    },
    {
      id: "acvpu",
      title: "Record consciousness (ACVPU or GCS)",
      note: "07 · NEWS2 is incomplete without it",
      filled: !!acvpuOf(v.consc),
    },
    {
      id: "exam",
      title: "Examine each system",
      note: `07 · ${x.examined} of ${EXAM_SYSTEMS.length} examined`,
      filled: x.examined === EXAM_SYSTEMS.length,
    },
    {
      id: "summary",
      title: "Review the summary",
      note: "08 Summary",
      filled: x.si.review === "reviewed",
    },
    {
      id: "leading",
      title: "Choose a leading diagnosis",
      note: "09 Impression",
      filled: !!x.imp.board.leading,
    },
    { id: "obs", title: "Set how often observations are done", note: "10 Plan", filled: !!d.obs },
  ];
}

/** Conditions answered yes in past history, with how long, as the header's known diagnoses. */
function known(d: Draft): string[] {
  const conds = CAT.data.past_history.conditions as { id: string; label: string }[];
  const since = OPT[CAT.data.past_history.since_options_ref as string] ?? [];
  return conds
    .filter((c) => d.history.past.conditions[c.id]?.answer === "yes")
    .map((c) => {
      const s = since.find((o) => o.id === d.history.past.conditions[c.id]?.since)?.label;
      return s ? `${c.label} · ${s.toLowerCase()}` : c.label;
    });
}

function PastStep({ d, set, setH }: StepProps) {
  const conds = CAT.data.past_history.conditions as {
    id: string;
    label: string;
    sensitivity?: string;
  }[];
  return (
    <>
      <Block title="Allergies">
        <AllergyList
          allergies={{
            state: "listed",
            items: ALLERGIES.items.map((a) => ({ substance: a.name, reaction: null })),
          }}
        />
        <div className="pt-2">
          <SwitchRow
            icon={<IC.allergy {...ICON} className="size-4" />}
            title="Still true today"
            note="Confirm the listed allergies with the patient at this visit."
            checked={d.allergiesConfirmed}
            onChange={(on) => set((x) => ({ ...x, allergiesConfirmed: on }))}
          />
        </div>
      </Block>
      <Block title="Medicines before admission">
        <MedicineList
          empty="None recorded"
          noDose="No dose recorded"
          groups={[
            {
              key: "home",
              title: "As the patient takes them",
              items: MEDICINES.map((m) => ({
                key: m.name,
                name: m.name,
                dose: null,
                note: m.adherence === "sometimes_misses" ? "Sometimes misses" : undefined,
              })),
            },
          ]}
        />
      </Block>
      <PastConditions d={d} setH={setH} conds={conds} />
      <div className="grid gap-3 @3xl:grid-cols-2">
        <PastOperations d={d} setH={setH} />
        <PastTransfusions d={d} setH={setH} />
      </div>
    </>
  );
}

type Cond = { id: string; label: string; sensitivity?: string; applies_to_sex?: "female" | "male" };
const NO_DURATION = { id: "", label: "", duration: false } as unknown as Symptom;

/**
 * Conditions by search, not a wall of questions: what the patient has is picked from the signed
 * catalogue (or from its common ones), each with how long and, where the catalogue has them, its
 * own questions. The rest are asked in one pass or answered no together.
 */
function PastConditions({
  d,
  setH,
  conds: every,
}: Pick<StepProps, "d" | "setH"> & { conds: Cond[] }) {
  const conds = every.filter((c) => appliesTo(c.applies_to_sex, SEX));
  const answers = d.history.past.conditions;
  const since = OPT[CAT.data.past_history.since_options_ref as string] ?? [];
  const yes = conds.filter((c) => answers[c.id]?.answer === "yes");
  const no = conds.filter((c) => answers[c.id]?.answer === "no");
  const open = conds.filter((c) => !answers[c.id]);
  const [detail, setDetail] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [all, setAll] = useState(false);
  const cond = (fn: (m: History["past"]["conditions"]) => History["past"]["conditions"]) =>
    setH((h) => ({ ...h, past: { ...h.past, conditions: fn(h.past.conditions) } }));
  const add = (id: string) => {
    cond((m) => ({ ...m, [id]: { answer: "yes" } }));
    if (CAT.details(id)) setDetail(id);
  };
  const label = (c: Cond) => (
    <span className="inline-flex items-center gap-1">
      {c.label}
      {isRestricted(c.sensitivity) ? (
        <LockIcon {...ICON} aria-label="Restricted" className="text-tk-ink-3 size-3" />
      ) : null}
    </span>
  );
  return (
    <Block
      title="Conditions"
      tools={
        <span className="flex items-center gap-2">
          <span className="w-28">
            <ProgressBar
              done={conds.length - open.length}
              total={conds.length}
              label={`${conds.length - open.length} of ${conds.length} asked`}
            />
          </span>
          <span className={cx("text-cap text-tk-ink-2", NUM)}>
            {conds.length - open.length} of {conds.length} asked
          </span>
        </span>
      }
    >
      <span className="flex flex-wrap gap-1.5">
        <span className="min-w-56 flex-1">
          <Combobox
            aria-label="Add a condition the patient has"
            options={[...open, ...no].map((c) => ({
              value: c.id,
              label: c.label,
              hint: answers[c.id]?.answer === "no" ? "Answered no" : undefined,
            }))}
            value={null}
            onChange={(v) => v && add(v)}
            placeholder="Search the conditions catalogue"
            empty="No condition in the catalogue matches"
            lead={<PlusIcon {...ICON} className="size-3.5" />}
          />
        </span>
        <Button icon={<ListIcon {...ICON} className="size-3.5" />} onClick={() => setAll(true)}>
          All conditions
        </Button>
      </span>
      <CatalogueDialog
        open={all}
        onClose={() => setAll(false)}
        title="All conditions"
        description={`${conds.length} in the signed catalogue for this patient. Tap one the patient has; tap again to take it off.`}
        groups={[
          { id: "has", label: "Has", items: yes },
          { id: "open", label: "Not asked yet", items: open },
          { id: "no", label: "Answered no", items: no },
        ]
          .map((g) => ({
            ...g,
            items: g.items.map((c) => ({ ...c, locked: isRestricted(c.sensitivity) })),
          }))
          .filter((g) => g.items.length)}
        selected={(id) => answers[id]?.answer === "yes"}
        onPick={(id) =>
          answers[id]?.answer === "yes"
            ? cond((m) => {
                const next = { ...m };
                delete next[id];
                return next;
              })
            : add(id)
        }
        empty="No condition in the catalogue matches."
      />
      <ul className="m-0 flex list-none flex-col p-0 pt-2">
        {yes.map((c) => {
          const a = answers[c.id]!;
          const def = CAT.details(c.id);
          return (
            <li key={c.id} className="border-tk-line flex flex-col border-b py-2 last:border-b-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">{label(c)}</span>
                <Chips
                  label={`How long: ${c.label}`}
                  options={since}
                  selected={(id) => a.since === id}
                  onPick={(id) =>
                    cond((m) => ({
                      ...m,
                      [c.id]: { ...m[c.id]!, since: m[c.id]?.since === id ? undefined : id },
                    }))
                  }
                />
                <IconButton
                  size="s"
                  label={`Remove ${c.label}`}
                  onClick={() => {
                    cond((m) => {
                      const next = { ...m };
                      delete next[c.id];
                      return next;
                    });
                    if (detail === c.id) setDetail(null);
                  }}
                >
                  <XIcon {...ICON} className="size-3.5" />
                </IconButton>
              </div>
              {def ? (
                <InlineDetail
                  symptom={NO_DURATION}
                  only={def.properties}
                  entry={{ props: a.details ?? {} } as SymptomEntry}
                  onChange={(e) =>
                    cond((m) => ({ ...m, [c.id]: { ...m[c.id]!, details: e.props } }))
                  }
                  open={detail === c.id}
                  setOpen={(o) => setDetail(o ? c.id : null)}
                />
              ) : null}
            </li>
          );
        })}
        {!yes.length ? (
          <li className="text-ui text-tk-ink-3 py-2">No condition recorded yet.</li>
        ) : null}
      </ul>
      {no.length ? (
        <p className="text-cap text-tk-ink-3 m-0 pt-1">
          Answered no: {no.map((c) => c.label).join(", ")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5 pt-2">
        <Button
          size="s"
          disabledReason={open.length ? undefined : "Every condition is asked"}
          onClick={() => setAsking(!asking)}
        >
          {asking ? "Fold the list" : `Ask through the rest · ${open.length}`}
        </Button>
        <Button
          size="s"
          tone="ghost"
          disabledReason={open.length ? undefined : "Every condition is asked"}
          onClick={() =>
            cond((m) => ({
              ...m,
              ...Object.fromEntries(open.map((c) => [c.id, { answer: "no" as const }])),
            }))
          }
        >
          None of the rest{open.length ? ` · ${open.length} to no` : ""}
        </Button>
      </div>
      <Unfold open={asking && open.length > 0}>
        <div className="grid gap-x-6 pt-1 @3xl:grid-cols-2">
          {open.map((c) => (
            <YesNoRow
              key={c.id}
              label={c.label}
              locked={isRestricted(c.sensitivity)}
              value={undefined}
              onAnswer={(v) => (v === "yes" ? add(c.id) : cond((m) => toggleEntry(m, c.id, v)))}
            />
          ))}
        </div>
      </Unfold>
    </Block>
  );
}

/** Past operations: picked from the operations list by name, or typed as the patient says it. */
function PastOperations({ d, setH }: Pick<StepProps, "d" | "setH">) {
  const ops = d.history.past.operations;
  const list = ops === "none" ? [] : (ops ?? []);
  const [typed, setTyped] = useState("");
  const [all, setAll] = useState(false);
  const setOps = (next: History["past"]["operations"]) =>
    setH((h) => ({ ...h, past: { ...h.past, operations: next } }));
  const options = operationGroups(SEX).flatMap((g) =>
    g.items.map((o) => ({ value: o.id, label: o.label, hint: g.label })),
  );
  const addOp = (o: { text: string; code?: string }) => setOps([...list, o]);
  return (
    <Block
      title="Operations"
      tools={
        <Chip selected={ops === "none"} onClick={() => setOps(ops === "none" ? undefined : "none")}>
          None
        </Chip>
      }
    >
      {ops === "none" ? (
        <p className="text-ui text-tk-ink-2 m-0">No operations.</p>
      ) : (
        <>
          <Combobox
            aria-label="Add an operation"
            options={options}
            value={null}
            onChange={(v) => {
              const o = options.find((x) => x.value === v);
              if (o) addOp({ text: o.label, code: o.value });
            }}
            placeholder="Search operations by name"
            empty="Not on the list: type it below"
            lead={<PlusIcon {...ICON} className="size-3.5" />}
          />
          <span className="pt-1.5">
            <Button
              size="s"
              icon={<ListIcon {...ICON} className="size-3.5" />}
              onClick={() => setAll(true)}
            >
              All operations
            </Button>
          </span>
          <CatalogueDialog
            open={all}
            onClose={() => setAll(false)}
            title="All operations"
            description={`${options.length} on the list, by specialty. Tap each one the patient has had.`}
            groups={operationGroups(SEX)}
            selected={(id) => list.some((o) => o.code === id)}
            onPick={(id) => {
              const o = options.find((x) => x.value === id);
              if (!o) return;
              if (list.some((x) => x.code === id)) setOps(list.filter((x) => x.code !== id));
              else addOp({ text: o.label, code: o.value });
            }}
            empty="Nothing on the list matches. Type it in the box below the search instead."
          />
          <form
            className="flex gap-1.5 pt-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) addOp({ text: typed.trim() });
              setTyped("");
            }}
          >
            <span className="min-w-0 flex-1">
              <Input
                aria-label="Type an operation as the patient names it"
                placeholder="Or type it as the patient names it"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </span>
            <Button
              size="s"
              type="submit"
              disabledReason={typed.trim() ? undefined : "Type one first"}
            >
              Add
            </Button>
          </form>
          <ul className="m-0 flex list-none flex-col p-0 pt-2">
            {list.map((o, i) => (
              <li
                key={`${o.text}-${i}`}
                className="border-tk-line flex flex-wrap items-center gap-2 border-b py-1.5 last:border-b-0"
              >
                <span className="text-ui text-tk-ink min-w-0 flex-1">
                  {o.text}
                  {o.code ? null : <span className="text-cap text-tk-ink-3"> · typed</span>}
                </span>
                <span className="w-24">
                  <Input
                    aria-label={`Year of ${o.text}`}
                    placeholder="Year"
                    inputMode="numeric"
                    value={o.year ? String(o.year) : ""}
                    onChange={(e) => {
                      const y = Number(e.target.value.replace(/\D/g, "").slice(0, 4));
                      setOps(list.map((x, j) => (j === i ? { ...x, year: y || undefined } : x)));
                    }}
                  />
                </span>
                <IconButton
                  size="s"
                  label={`Remove ${o.text}`}
                  onClick={() => setOps(list.filter((_, j) => j !== i))}
                >
                  <XIcon {...ICON} className="size-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
          <p className="text-cap text-tk-ink-3 m-0 pt-1">
            Names from {OPERATIONS.id}, a draft list awaiting the Clinical Safety Officer.
          </p>
        </>
      )}
    </Block>
  );
}

/** Transfusions, with when and any reaction from the catalogue. */
function PastTransfusions({ d, setH }: Pick<StepProps, "d" | "setH">) {
  const def = CAT.data.past_history.transfusions as {
    fields: { id: string; options?: { id: string; label: string }[] }[];
    note?: string;
  };
  const tf = d.history.past.transfusions;
  const list = tf === "none" ? [] : (tf ?? []);
  const setTf = (next: History["past"]["transfusions"]) =>
    setH((h) => ({ ...h, past: { ...h.past, transfusions: next } }));
  const field = (id: string) => def.fields.find((f) => f.id === id)?.options ?? [];
  return (
    <Block
      title="Transfusions"
      tools={
        <span className="flex gap-1.5">
          <Chip selected={tf === "none"} onClick={() => setTf(tf === "none" ? undefined : "none")}>
            None
          </Chip>
          <Chip selected={list.length > 0} onClick={() => setTf([...list, {}])}>
            {list.length ? "Add another" : "Had one"}
          </Chip>
        </span>
      }
    >
      {list.map((t, i) => (
        <div key={i} className="border-tk-line flex flex-col gap-1.5 border-b py-2 last:border-b-0">
          {(["when", "reaction"] as const).map((k) => (
            <div key={k} className="flex flex-wrap items-center gap-2">
              <span className="text-cap text-tk-ink-2 w-16 font-medium">
                {k === "when" ? "When" : "Reaction"}
              </span>
              <Chips
                label={k}
                options={field(k)}
                selected={(id) => t[k] === id}
                onPick={(id) =>
                  setTf(
                    list.map((x, j) => (j === i ? { ...x, [k]: x[k] === id ? undefined : id } : x)),
                  )
                }
              />
              {k === "when" ? (
                <span className="ml-auto">
                  <IconButton
                    size="s"
                    label="Remove this transfusion"
                    onClick={() => setTf(list.filter((_, j) => j !== i))}
                  >
                    <XIcon {...ICON} className="size-3.5" />
                  </IconButton>
                </span>
              ) : null}
            </div>
          ))}
        </div>
      ))}
      {tf === "none" ? <p className="text-ui text-tk-ink-2 m-0">No transfusions.</p> : null}
      {!tf ? <p className="text-ui text-tk-ink-3 m-0">Not asked yet.</p> : null}
      {def.note ? <p className="text-cap text-tk-ink-3 m-0 pt-1.5">{def.note}</p> : null}
    </Block>
  );
}

function FamilyStep({ d, setH }: StepProps) {
  const conds = CAT.data.family_history.conditions as Cond[];
  const rel = OPT.relations ?? [];
  const fam = d.history.family;
  const yes = conds.filter((c) => fam[c.id]?.answer === "yes");
  const no = conds.filter((c) => fam[c.id]?.answer === "no");
  const open = conds.filter((c) => !fam[c.id]);
  const [asking, setAsking] = useState(false);
  const setFam = (fn: (f: History["family"]) => History["family"]) =>
    setH((h) => ({ ...h, family: fn(h.family) }));
  const byRelative = rel
    .map((r) => ({
      r,
      has: yes.filter((c) => fam[c.id]?.relations?.includes(r.id)).map((c) => c.label),
    }))
    .filter((x) => x.has.length);
  const name = (c: Cond) => (
    <span className="inline-flex items-center gap-1">
      {c.label}
      {isRestricted(c.sensitivity) ? (
        <LockIcon {...ICON} aria-label="Restricted" className="text-tk-ink-3 size-3" />
      ) : null}
    </span>
  );
  return (
    <Block
      title="Conditions in the family"
      tools={
        <span className="flex items-center gap-2">
          <span className="w-28">
            <ProgressBar
              done={conds.length - open.length}
              total={conds.length}
              label={`${conds.length - open.length} of ${conds.length} asked`}
            />
          </span>
          <span className={cx("text-cap text-tk-ink-2", NUM)}>
            {conds.length - open.length} of {conds.length} asked
          </span>
        </span>
      }
    >
      {open.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-cap text-tk-ink-3">Add what runs in the family</span>
          {open.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFam((f) => ({ ...f, [c.id]: { answer: "yes" } }))}
              className={cx(
                "rounded-mark border-tk-line-strong text-cap text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink inline-flex items-center gap-1 border border-dashed px-1.5 py-0.5",
                FOCUS,
              )}
            >
              <PlusIcon {...ICON} className="size-3" />
              {name(c)}
            </button>
          ))}
        </div>
      ) : null}
      <ul className="m-0 flex list-none flex-col p-0 pt-2">
        {yes.map((c) => {
          const who = fam[c.id]?.relations ?? [];
          return (
            <li
              key={c.id}
              className="border-tk-line grid items-center gap-x-3 gap-y-1 border-b py-2 last:border-b-0 sm:grid-cols-[11rem_minmax(0,1fr)_auto]"
            >
              <span className="text-ui text-tk-ink flex flex-col font-medium">
                {name(c)}
                <span className="text-cap text-tk-ink-3 font-normal">
                  {who.length
                    ? `${who.length} relative${who.length > 1 ? "s" : ""}`
                    : "Who has it?"}
                </span>
              </span>
              <Chips
                label={`Who has ${c.label}`}
                options={rel}
                selected={(id) => who.includes(id)}
                onPick={(id) =>
                  setFam((f) => ({
                    ...f,
                    [c.id]: { ...f[c.id]!, relations: toggleIn(f[c.id]?.relations, id) },
                  }))
                }
              />
              <IconButton
                size="s"
                label={`Remove ${c.label}`}
                onClick={() =>
                  setFam((f) => {
                    const next = { ...f };
                    delete next[c.id];
                    return next;
                  })
                }
              >
                <XIcon {...ICON} className="size-3.5" />
              </IconButton>
            </li>
          );
        })}
        {!yes.length ? (
          <li className="text-ui text-tk-ink-3 py-2">Nothing recorded as running in the family.</li>
        ) : null}
      </ul>
      {byRelative.length ? (
        <div className="flex flex-wrap items-center gap-1 pt-2">
          <span className="text-cap text-tk-ink-3 pr-1">By relative</span>
          {byRelative.map(({ r, has }) => (
            <span
              key={r.id}
              className="rounded-mark border-tk-line text-cap inline-flex items-baseline gap-1 border px-1.5 py-0.5"
            >
              <span className="text-tk-ink-3">{r.label}</span>
              <span className="text-tk-ink font-medium">{has.join(", ")}</span>
            </span>
          ))}
        </div>
      ) : null}
      {no.length ? (
        <p className="text-cap text-tk-ink-3 m-0 pt-2">
          Not in the family: {no.map((c) => c.label).join(", ")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5 pt-2">
        <Button
          size="s"
          disabledReason={open.length ? undefined : "Every condition is asked"}
          onClick={() => setAsking(!asking)}
        >
          {asking ? "Fold the list" : `Ask through the rest · ${open.length}`}
        </Button>
        <Button
          size="s"
          tone="ghost"
          disabledReason={open.length ? undefined : "Every condition is asked"}
          onClick={() =>
            setFam((f) => ({
              ...f,
              ...Object.fromEntries(open.map((c) => [c.id, { answer: "no" as const }])),
            }))
          }
        >
          None of the rest{open.length ? ` · ${open.length} to no` : ""}
        </Button>
      </div>
      <Unfold open={asking && open.length > 0}>
        <div className="grid gap-x-6 pt-1 @3xl:grid-cols-2">
          {open.map((c) => (
            <YesNoRow
              key={c.id}
              label={c.label}
              locked={isRestricted(c.sensitivity)}
              value={undefined}
              onAnswer={(v) => setFam((f) => toggleEntry(f, c.id, v))}
            />
          ))}
        </div>
      </Unfold>
    </Block>
  );
}

function SocialStep({ d, setH }: StepProps) {
  const sh = CAT.data.social_history as {
    tobacco: { status: { id: string; label: string }[] };
    alcohol: { pattern: { id: string; label: string }[] };
    living: { id: string; label: string }[];
    activity: { id: string; label: string }[];
  };
  const so = d.history.social;
  const smoked = so.tobacco === "former" || so.tobacco === "current";
  const py = packYears(so.perDay, so.years);
  const cage = cageScore(so.cage, CAGE_ITEMS);
  const soc = (fn: (s: History["social"]) => History["social"]) =>
    setH((h) => ({ ...h, social: fn(h.social) }));
  return (
    <>
      <Block title="Tobacco">
        <Chips
          label="Tobacco"
          options={sh.tobacco.status}
          selected={(id) => so.tobacco === id}
          onPick={(id) => soc((s) => setTobacco(s, id))}
        />
        {smoked ? (
          <div className="flex flex-wrap items-end gap-4 pt-3">
            <div className="flex flex-col gap-1">
              <Label>Cigarettes a day</Label>
              <CountStepper
                label="Cigarettes a day"
                value={so.perDay ?? 0}
                onChange={(n) => soc((s) => ({ ...s, perDay: n }))}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label>Years</Label>
              <CountStepper
                label="Years"
                value={so.years ?? 0}
                onChange={(n) => soc((s) => ({ ...s, years: n }))}
              />
            </div>
            <span className="text-ui text-tk-ink-2">
              Pack-years <b className={cx("text-tk-ink", NUM)}>{py ?? "—"}</b>
              <span className="text-cap text-tk-ink-3"> · worked out, never typed</span>
            </span>
          </div>
        ) : null}
      </Block>
      <Block title="Alcohol">
        <Chips
          label="Alcohol"
          options={sh.alcohol.pattern}
          selected={(id) => so.alcohol === id}
          onPick={(id) => soc((s) => setAlcohol(s, id))}
        />
        {so.alcohol && so.alcohol !== "none" ? (
          <div className="pt-3">
            <Label>CAGE</Label>
            {CAGE_ITEMS.map((q) => (
              <YesNoRow
                key={q.id}
                label={q.question}
                value={so.cage?.[q.id]}
                onAnswer={(v) => soc((s) => ({ ...s, cage: toggleAnswer(s.cage ?? {}, q.id, v) }))}
              />
            ))}
            <p className={cx("text-ui text-tk-ink-2 m-0 pt-2", NUM)}>
              CAGE {cage.yes} of {cage.of}
              {cage.asked < cage.of ? ` · ${cage.of - cage.asked} not asked` : ""}
            </p>
            <p className="text-cap text-tk-ink-3 m-0">{CAGE_NOTE}</p>
          </div>
        ) : null}
      </Block>
      <Block title="Home and work">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label>Lives</Label>
            <Chips
              label="Lives"
              options={sh.living}
              selected={(id) => so.living === id}
              onPick={(id) => soc((s) => ({ ...s, living: s.living === id ? undefined : id }))}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label>Day to day</Label>
            <Chips
              label="Day to day"
              options={sh.activity}
              selected={(id) => so.activity === id}
              onPick={(id) => soc((s) => ({ ...s, activity: s.activity === id ? undefined : id }))}
            />
          </div>
          <OccupationPicker
            value={so.occupation}
            code={so.occupationCode}
            onChange={(occupation, occupationCode) =>
              soc((s) => ({ ...s, occupation, occupationCode }))
            }
          />
        </div>
      </Block>
    </>
  );
}

function ExamStep({ d, x, set }: StepProps) {
  const [part, setPart] = useState<"vitals" | "systems">("vitals");
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Segments
          label="Part of the examination"
          value={part}
          onChange={setPart}
          options={[
            { value: "vitals", label: "Vital signs" },
            { value: "systems", label: `Systems · ${x.examined} of ${EXAM_SYSTEMS.length}` },
          ]}
        />
      </div>
      {part === "vitals" ? <VitalsPanel d={d} x={x} set={set} /> : null}
      {part === "systems" ? <SystemsPanel d={d} x={x} set={set} /> : null}
    </>
  );
}

/* ─── 08 Summary: as the real desk composes it ─────────────────────── */

const TAG_STEP: Record<StepTag, Step> = {
  "01": "complaint",
  "03": "systems",
  "04": "pmh",
  "05": "fh",
  "06": "social",
  "07": "exam",
};
const STEP_NAME: Record<StepTag, string> = {
  "01": "Complaint",
  "03": "Systems",
  "04": "Past history",
  "05": "Family",
  "06": "Social",
  "07": "Examination",
};
const NEWS2_PARAM: Record<string, string> = {
  "vs:vs.temp": "temperature",
  "vs:vs.pulse": "pulse",
  "vs:vs.bp": "systolic_bp",
  "vs:vs.rr": "respiratory_rate",
  "vs:vs.spo2": "spo2",
};
const COLUMNS: { id: Column; label: string }[] = [
  { id: "history", label: "History and background" },
  { id: "exam", label: "Examination" },
  { id: "negatives", label: "Pertinent negatives" },
];
const hhmm = (iso: string) => iso.slice(11, 16);

/** The step a sentence or finding came from: a small mono reference that opens what it holds. */
function StepRef({
  tag,
  pressed,
  onPress,
}: {
  tag: StepTag;
  pressed?: boolean;
  onPress?: () => void;
}) {
  if (!onPress)
    return (
      <span className={cx("font-tk-mono text-cap text-tk-ink-3", NUM)} title={STEP_NAME[tag]}>
        {tag}
      </span>
    );
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`From ${tag} ${STEP_NAME[tag]}`}
      onClick={onPress}
      className={cx(
        "font-tk-mono text-cap rounded-mark mx-0.5 inline-flex min-h-5 items-center border px-1 align-baseline",
        NUM,
        FOCUS,
        pressed
          ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent"
          : "border-tk-line text-tk-ink-3 hover:bg-tk-hover",
      )}
    >
      {tag}
    </button>
  );
}

/** A finding's words; a vital outside the NEWS2 zero band is bold with its arrow and word. */
function FindingWords({
  item,
  x,
}: {
  item: Pick<SummaryItem, "text" | "out" | "ref">;
  x: Derived;
}) {
  if (!item.out) return <>{item.text}</>;
  const points = x.news?.parameters.find((p) => p.parameter === NEWS2_PARAM[item.ref])?.points ?? 0;
  const Arrow = item.out === "low" ? ArrowDownIcon : ArrowUpIcon;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 font-semibold",
        HEALTH_TEXT[points === 3 ? "critical" : "caution"],
      )}
    >
      {item.text}
      <Arrow {...ICON} className="size-3 shrink-0" />
      <span className="sr-only">{item.out}</span>
    </span>
  );
}

/** One finding as an on/off chip: in is tinted with a tick, left out is plain. Allergies stay in. */
function IncludeChip({
  item,
  x,
  onToggle,
}: {
  item: SummaryItem;
  x: Derived;
  onToggle: (i: SummaryItem) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={item.included}
      aria-disabled={item.locked || undefined}
      title={item.locked ? "Always in" : item.included ? "In the summary" : "Left out"}
      onClick={item.locked ? undefined : () => onToggle(item)}
      className={cx(
        "text-ui rounded-ctl inline-flex min-h-7 max-w-full items-center gap-1.5 border px-2 py-0.5 text-left",
        FOCUS,
        item.locked
          ? "border-tk-line bg-tk-sunk text-tk-ink-2 cursor-default"
          : item.included
            ? "border-tk-accent-line bg-tk-accent-tint text-tk-ink"
            : "border-tk-line bg-tk-surface text-tk-ink-3 hover:bg-tk-hover hover:text-tk-ink",
      )}
    >
      {item.locked ? (
        <LockIcon {...ICON} className="text-tk-ink-3 size-3 shrink-0" />
      ) : item.included ? (
        <CheckIcon {...ICON} className="text-tk-accent size-3.5 shrink-0" />
      ) : (
        <PlusIcon {...ICON} className="text-tk-ink-4 size-3.5 shrink-0" />
      )}
      <span className="min-w-0">
        <FindingWords item={item} x={x} />
      </span>
      {item.cls ? (
        <LockIcon {...ICON} aria-label="Restricted" className="text-tk-ink-3 size-3 shrink-0" />
      ) : null}
      {item.locked ? <span className="text-cap text-tk-ink-3">always in</span> : null}
      <span className="sr-only">{item.included ? ", in the summary" : ", left out"}</span>
    </button>
  );
}

function OneChip({
  label,
  missing,
  onPress,
  children,
}: {
  label: string;
  missing?: boolean;
  onPress?: () => void;
  children: ReactNode;
}) {
  const cls = cx(
    "text-ui rounded-ctl inline-flex min-h-8 items-center gap-1.5 border px-2.5",
    missing ? "border-tk-line-strong border-dashed" : "border-tk-line bg-tk-surface",
  );
  const body = (
    <>
      <span className="text-tk-ink-3">{label}</span>
      <span className="text-tk-ink">{children}</span>
    </>
  );
  return onPress ? (
    <button type="button" onClick={onPress} className={cx(cls, "hover:bg-tk-hover", FOCUS)}>
      {body}
      <span className="sr-only">: record it</span>
    </button>
  ) : (
    <span className={cls}>{body}</span>
  );
}

function SummaryStep({ d, x, set, setH, go }: StepProps) {
  const si = x.si;
  const v = si.view;
  const sum = d.sum;
  const [inspect, setInspect] = useState<{ sentence: Sentence["id"]; tag: StepTag } | null>(null);
  const [compare, setCompare] = useState(false);
  const [show, setShow] = useState<"all" | "in" | "out">("all");
  const put = (fn: (s: SummaryDraft) => SummaryDraft) => set((o) => ({ ...o, sum: fn(o.sum) }));
  const toggle = (item: SummaryItem) =>
    put((cur) => {
      const include = { ...(cur.include ?? {}) };
      const next = !item.included;
      if (next === item.byDefault) delete include[item.ref];
      else include[item.ref] = next;
      return { ...cur, include: Object.keys(include).length ? include : undefined };
    });
  const review = () =>
    put((cur) => markReviewed(cur, si.snapshot, { by: "you", at: new Date().toISOString() }));

  // "r" marks it reviewed on this step, outside text fields and dialogs (as on the desk).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "r" || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable=true], dialog[open]")) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      review();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const tags = [...new Set(v.sentences.flatMap((s) => s.tags))].sort();
  const words = sum.mode === "words";
  const inspected = inspect ? v.sentences.find((s) => s.id === inspect.sentence) : null;
  const inspectedItems = inspected
    ? v.items.filter((i) => inspected.refs.includes(i.ref) && i.step === inspect!.tag)
    : [];

  return (
    <>
      {si.review === "changed" && sum.review ? (
        <section className="border-tk-line-strong rounded-panel flex flex-col gap-1.5 border px-3 py-2.5">
          <h3 className="text-ui text-tk-ink m-0 font-semibold">
            Changed since your review at {hhmm(sum.review.at)}
          </h3>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {si.changes.map((c, n) => (
              <li key={n} className="text-ui text-tk-ink flex gap-2">
                <span className="text-cap text-tk-ink-3 w-16 shrink-0 pt-0.5">
                  {c.kind === "added" ? "Added" : c.kind === "left_out" ? "Left out" : "Edited"}
                </span>
                <span className="min-w-0">{c.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Block title="One-liner">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <OneChip label="Who" missing={!v.oneLiner.who}>
              {v.oneLiner.who ?? "Age and sex not recorded"}
            </OneChip>
            <OneChip label="Onset" missing={!v.oneLiner.onset}>
              {v.oneLiner.onset
                ? `${v.oneLiner.onset.band.charAt(0).toUpperCase()}${v.oneLiner.onset.band.slice(1)} · ${v.oneLiner.onset.words}`
                : "Not recorded"}
            </OneChip>
            {v.oneLiner.course ? (
              <OneChip label="Course">{v.oneLiner.course}</OneChip>
            ) : (
              <OneChip label="Course" missing onPress={() => go("complaint")}>
                Not recorded
              </OneChip>
            )}
          </div>
          <Field
            label="Syndrome"
            hint="Always your words. MedSync never names a syndrome or a diagnosis for you."
          >
            {(f) => (
              <Input
                {...f}
                value={sum.syndrome ?? ""}
                maxLength={120}
                placeholder="e.g. hypothermia with bradycardia"
                onChange={(e) => put((cur) => ({ ...cur, syndrome: e.target.value || undefined }))}
              />
            )}
          </Field>
        </div>
      </Block>

      <Block
        title="Paragraph"
        aside={words ? "Your words go into the note" : `From steps ${tags.join(" ")}`}
        tools={
          <Segments
            label="Summary mode"
            value={sum.mode}
            onChange={(m) =>
              put((cur) =>
                m === "words"
                  ? {
                      ...cur,
                      mode: "words",
                      // The first switch copies the composed text; later switches keep yours.
                      words: cur.words ?? v.text,
                      wordsBase: cur.words ? cur.wordsBase : hashString(v.text),
                    }
                  : { ...cur, mode: "composed" },
              )
            }
            options={[
              { value: "composed", label: "Composed" },
              { value: "words", label: "In my words" },
            ]}
          />
        }
      >
        {words ? (
          <div className="flex flex-col gap-2">
            <div className="bg-tk-sunk rounded-ctl flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
              <p className="text-ui text-tk-ink m-0 min-w-0 flex-1">
                Later changes in the steps will not update your words.
                {si.composedMoved ? (
                  <> The composed summary has changed since you wrote this.</>
                ) : null}
              </p>
              {si.composedMoved ? (
                <Button size="s" onClick={() => setCompare(true)}>
                  Compare
                </Button>
              ) : null}
              <Button size="s" onClick={() => put((cur) => ({ ...cur, mode: "composed" }))}>
                Back to composed
              </Button>
            </div>
            <Textarea
              aria-label="Summary, in your words"
              value={sum.words ?? ""}
              maxLength={20_000}
              rows={Math.min(14, Math.max(4, Math.ceil((sum.words ?? "").length / 90)))}
              onChange={(e) => put((cur) => ({ ...cur, words: e.target.value }))}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-body text-tk-ink m-0 leading-relaxed">
              {v.sentences.map((s) => (
                <span
                  key={s.id}
                  className={cx(
                    "rounded-mark",
                    inspect?.sentence === s.id && "bg-tk-accent-tint/60",
                  )}
                >
                  {s.text}
                  {s.tags.map((t) => (
                    <StepRef
                      key={t}
                      tag={t}
                      pressed={inspect?.sentence === s.id && inspect.tag === t}
                      onPress={() =>
                        setInspect((cur) =>
                          cur?.sentence === s.id && cur.tag === t
                            ? null
                            : { sentence: s.id, tag: t },
                        )
                      }
                    />
                  ))}{" "}
                </span>
              ))}
            </p>
            <span className={cx("font-tk-mono text-cap text-tk-ink-3", NUM)}>
              {v.wordCount} words · updates as the steps change
            </span>
            {inspect && inspected ? (
              <div className="border-tk-line bg-tk-sunk rounded-ctl flex flex-col gap-2 border px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ui text-tk-ink font-semibold">
                    From {inspect.tag} {STEP_NAME[inspect.tag]}
                  </span>
                  <Button size="s" onClick={() => go(TAG_STEP[inspect.tag])}>
                    Open {STEP_NAME[inspect.tag]}
                  </Button>
                </div>
                {inspectedItems.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedItems.map((i) => (
                      <IncludeChip key={i.ref} item={i} x={x} onToggle={toggle} />
                    ))}
                  </div>
                ) : (
                  <p className="text-cap text-tk-ink-3 m-0">
                    Composed from the record by fixed rules; nothing here to tick in or out.
                  </p>
                )}
              </div>
            ) : null}
          </div>
        )}
      </Block>

      <Block
        title="What goes in"
        aside={`${v.items.filter((i) => i.included).length} of ${v.items.length} findings in`}
        tools={
          <Segments
            label="Show"
            value={show}
            onChange={setShow}
            options={[
              { value: "all", label: "All" },
              { value: "in", label: "In" },
              { value: "out", label: "Left out" },
            ]}
          />
        }
      >
        <div className="flex flex-col gap-3">
          {COLUMNS.map((c) => {
            const list = v.items.filter((i) => i.column === c.id);
            const n = list.filter((i) => i.included).length;
            const seen = list.filter((i) =>
              show === "all" ? true : show === "in" ? i.included : !i.included,
            );
            const steps = [...new Set(seen.map((i) => i.step))].sort();
            const neg = c.id === "negatives";
            return (
              <section
                key={c.id}
                aria-label={c.label}
                className="border-tk-line rounded-panel flex min-w-0 flex-col border"
              >
                <header className="border-tk-line flex flex-wrap items-baseline gap-x-2 border-b px-3 py-1.5">
                  <h4 className="text-ui text-tk-ink m-0 font-semibold">{c.label}</h4>
                  {neg ? (
                    <span className="text-cap text-tk-ink-3">reported or found absent</span>
                  ) : null}
                  <span className={cx("text-cap text-tk-ink-3 ml-auto", NUM)}>
                    {n} of {list.length} in
                  </span>
                </header>
                {steps.length ? (
                  <div className="divide-tk-line flex flex-col divide-y">
                    {steps.map((st) => (
                      <div
                        key={st}
                        className="grid gap-x-3 gap-y-1.5 px-3 py-2 @3xl:grid-cols-[8.5rem_minmax(0,1fr)]"
                      >
                        <span className="text-cap text-tk-ink-2 flex items-baseline gap-1.5 pt-1">
                          <span className={cx("font-tk-mono text-tk-ink-3", NUM)}>{st}</span>
                          {STEP_NAME[st]}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {seen
                            .filter((i) => i.step === st)
                            .map((i) => (
                              <IncludeChip key={i.ref} item={i} x={x} onToggle={toggle} />
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
                    {list.length ? "Nothing here with this filter." : "Nothing recorded."}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </Block>

      {si.asks.length ? (
        <Block
          title="Not asked yet, relevant to your differential"
          aside="Answers go into the history step and the summary"
        >
          <AskList rows={si.asks} setH={setH} go={go} />
        </Block>
      ) : null}

      {v.gaps.length ? (
        <Block title="Not recorded, so not stated">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {v.gaps.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => go(TAG_STEP[g.step])}
                  className={cx(
                    "text-ui text-tk-ink border-tk-line-strong rounded-ctl hover:bg-tk-hover inline-flex min-h-8 items-center gap-1.5 border border-dashed px-2.5",
                    FOCUS,
                  )}
                >
                  {g.label}
                  <span className={cx("font-tk-mono text-cap text-tk-ink-3", NUM)}>{g.step}</span>
                </button>
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      <div className="border-tk-line flex flex-wrap items-center gap-3 border-t pt-3">
        <Button
          tone="ghost"
          disabledReason={
            sum.mode === "composed" && !sum.include ? "Already as composed" : undefined
          }
          onClick={() => put((cur) => ({ ...cur, mode: "composed", include: undefined }))}
        >
          Reset to composed
        </Button>
        <span className="flex-1" />
        <span aria-live="polite" className="text-cap text-tk-ink-3">
          {si.review === "reviewed" && sum.review
            ? `Reviewed by you at ${hhmm(sum.review.at)}. Any change asks for review again.`
            : null}
        </span>
        {si.review !== "reviewed" ? (
          <Button tone="primary" onClick={review} aria-keyshortcuts="r">
            {si.review === "changed" ? "Review again" : "Mark as reviewed"}
            <Kbd>R</Kbd>
          </Button>
        ) : null}
      </div>

      <Dialog
        open={compare}
        onClose={() => setCompare(false)}
        title="Compare"
        description="Nothing merges on its own: copy what you want into your words."
        size="wide"
      >
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-3 font-semibold">Composed now</span>
            <p className="text-ui text-tk-ink m-0 leading-relaxed">{v.text}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-cap text-tk-ink-3 font-semibold">Your words</span>
            <p className="text-ui text-tk-ink m-0 leading-relaxed whitespace-pre-wrap">
              {sum.words}
            </p>
          </div>
        </div>
      </Dialog>
    </>
  );
}

const LIKELY: { value: Likelihood; label: string }[] = [
  { value: "likely", label: "Likely" },
  { value: "possible", label: "Possible" },
  { value: "unlikely", label: "Unlikely" },
];

const ONSET_WORD: Record<OnsetId, string> = {
  acute: "Acute",
  subacute: "Subacute",
  chronic: "Chronic",
  acute_on_chronic: "Acute on chronic",
  recurrent: "Recurrent",
};

/** Who accepted a mark and when (the real desk stamps the clinician and the time). */
const stamp = () => ({ by: "you", at: new Date().toISOString() });

/** The questions the board still needs, answered in place or opened at their step. */
function AskList({
  rows,
  setH,
  go,
  showFor = true,
}: {
  rows: readonly AskRow[];
  /** Name the diagnoses that ask it; not inside one diagnosis's own Details. */
  showFor?: boolean;
  setH: StepProps["setH"];
  go: StepProps["go"];
}) {
  return (
    <div className="flex flex-col">
      {rows.map((r) => {
        const label = (
          <span>
            {r.label}{" "}
            {showFor ? <span className="text-tk-ink-3">· for {r.for.join(", ")} </span> : null}
            <StepRef tag={r.step} />
          </span>
        );
        if (r.mode === "yesno" || r.mode === "symptom_first")
          return (
            <YesNoRow
              key={r.key}
              label={label}
              value={undefined}
              onAnswer={(a) => setH((h) => answerAsk(h, r.target, a))}
            />
          );
        if (r.mode === "options")
          return (
            <div
              key={r.key}
              className="border-tk-line flex flex-wrap items-center gap-2 border-b py-2 last:border-b-0"
            >
              <span className="text-ui text-tk-ink min-w-0 flex-1">{label}</span>
              <Chips
                label={r.label}
                options={r.options ?? []}
                selected={() => false}
                onPick={(id) => setH((h) => answerAsk(h, r.target, id))}
              />
            </div>
          );
        return (
          <div
            key={r.key}
            className="border-tk-line flex flex-wrap items-center gap-2 border-b py-2 last:border-b-0"
          >
            <span className="text-ui text-tk-ink min-w-0 flex-1">{label}</span>
            <Button size="s" onClick={() => go(TAG_STEP[r.step])}>
              {r.step === "07" ? "Examine" : `Open ${STEP_NAME[r.step]}`}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

/** "Must not miss", and once marked unlikely, says so. A neutral tag: it is about the diagnosis, not
 *  the patient's state, so it never takes the patient's state colours. */
function MnmTag({ unlikely }: { unlikely: boolean }) {
  return (
    <Tag icon={<IC.isolation {...ICON} className="size-3" />}>
      {unlikely ? "Must not miss · marked unlikely" : "Must not miss"}
    </Tag>
  );
}

function TimeCritical() {
  return (
    <span className="text-cap text-tk-ink-3 inline-flex items-center gap-1">
      <IC.time {...ICON} className="size-3" />
      Time-critical
    </span>
  );
}

/** A must-not-miss marked unlikely needs a reason of three words; it goes in the note. */
function ReasonField({
  row,
  onReason,
}: {
  row: BoardRow;
  onReason: (id: string, text: string) => void;
}) {
  const short = words(row.reason) < REASON_MIN_WORDS;
  return (
    <Field
      label="Why is it unlikely? A must-not-miss needs a reason. It goes in the note."
      error={short ? "At least three words." : undefined}
    >
      {(f) => (
        <Textarea
          {...f}
          rows={2}
          value={row.reason}
          onChange={(e) => onReason(row.dx.logicalId, e.target.value)}
        />
      )}
    </Field>
  );
}

const CELL_FACE: Record<CellState, string> = {
  blank: "·",
  suggested_for: "+ Suggested",
  suggested_against: "− Suggested",
  for: "+ For",
  against: "− Against",
};
const CELL_WORD: Record<CellState, string> = {
  blank: "not weighed",
  suggested_for: "suggested for",
  suggested_against: "suggested against",
  for: "for",
  against: "against",
};
/** Neutral marks with a sign and a word: colour never carries the state, and no patient colours. */
const CELL_STYLE: Record<CellState, string> = {
  blank: "text-tk-ink-4 hover:bg-tk-hover",
  suggested_for: "border border-dashed border-tk-line-strong text-tk-ink-2 hover:bg-tk-hover",
  suggested_against: "border border-dashed border-tk-line-strong text-tk-ink-2 hover:bg-tk-hover",
  for: "bg-tk-accent-tint text-tk-ink font-medium",
  against: "bg-tk-surface text-tk-ink font-medium ring-1 ring-inset ring-tk-line-strong",
};

/** A finding as a chip in Details: the sign, then the words; a tap cycles it. */
function MarkChip({
  f,
  state,
  x,
  onClick,
  label,
}: {
  f: Finding;
  state: CellState;
  x: Derived;
  onClick: () => void;
  label: string;
}) {
  const sign = state === "against" || state === "suggested_against" ? "−" : "+";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cx(
        "text-cap rounded-ctl inline-flex min-h-7 items-center gap-1 px-2 transition-colors duration-150",
        EASE,
        FOCUS,
        CELL_STYLE[state],
      )}
    >
      <span className="font-tk-mono">{sign}</span>
      <FindingWords item={f} x={x} />
    </button>
  );
}

/** Findings as rows, the board's diagnoses as columns; a tap cycles a cell (For, Against, blank). */
function EvidenceMatrix({
  x,
  all,
  onAll,
  onCycle,
  onAccept,
  onDetails,
}: {
  x: Derived;
  all: boolean;
  onAll: (all: boolean) => void;
  onCycle: (col: EvColumn, f: Finding) => void;
  onAccept: (col: EvColumn) => void;
  onDetails: (id: string) => void;
}) {
  const m = x.imp.matrix(all);
  if (!m.cols.length)
    return (
      <p className="text-ui text-tk-ink-3 m-0">
        Add a diagnosis first: each one becomes a column to weigh the findings against.
      </p>
    );
  if (!m.rows.length)
    return (
      <p className="text-ui text-tk-ink-3 m-0">
        Nothing recorded to weigh yet. Record the history and examination first.
      </p>
    );
  return (
    <div className="flex flex-col gap-2">
      <div
        role="region"
        aria-label="Evidence matrix, scrolls sideways"
        tabIndex={-1}
        className="border-tk-line rounded-card max-w-full overflow-x-auto border"
      >
        <table className="text-ui w-max min-w-full border-separate border-spacing-0">
          <caption className="sr-only">
            Findings against diagnoses. Suggested marks are decision support until you accept them.
          </caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="bg-tk-surface border-tk-line text-cap text-tk-ink-3 sticky left-0 z-[1] min-w-48 border-b px-3 py-2 text-left font-medium"
              >
                Finding
              </th>
              {m.cols.map((c) => {
                const r = c.row;
                const tag =
                  r.slot === "leading" ? "Leading" : r.slot === "also" ? "Also" : `#${r.position}`;
                return (
                  <th
                    key={r.dx.logicalId}
                    scope="col"
                    className="border-tk-line border-b border-l px-2 py-1.5 text-left align-bottom font-normal"
                  >
                    <button
                      type="button"
                      onClick={() => onDetails(r.dx.logicalId)}
                      className={cx(
                        "rounded-ctl hover:bg-tk-hover flex max-w-44 flex-col items-start gap-0.5 px-1 py-0.5 text-left",
                        FOCUS,
                      )}
                    >
                      <span
                        className={cx(
                          "font-tk-mono text-cap tracking-[0.04em] uppercase",
                          r.slot === "leading" ? "text-tk-accent" : "text-tk-ink-3",
                        )}
                      >
                        {tag}
                        {r.slot === "differential" && r.mustNotMiss ? " · Must not miss" : ""}
                      </span>
                      <span className="text-ui text-tk-ink line-clamp-2 font-medium">
                        {r.dx.display}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {m.rows.map((f) => (
              <tr key={f.ref}>
                <th
                  scope="row"
                  className="bg-tk-surface border-tk-line sticky left-0 z-[1] border-b px-3 py-1.5 text-left font-normal"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className={f.positive ? "text-tk-ink" : "text-tk-ink-3"}>
                      <FindingWords item={f} x={x} />
                    </span>
                    <span className={cx("font-tk-mono text-cap text-tk-ink-3", NUM)}>{f.step}</span>
                  </span>
                </th>
                {m.cols.map((c) => {
                  const s = cellState(c, f.ref);
                  return (
                    <td key={c.row.dx.logicalId} className="border-tk-line border-b border-l p-1">
                      <button
                        type="button"
                        onClick={() => onCycle(c, f)}
                        aria-label={`${f.text} for ${c.row.dx.display}: ${CELL_WORD[s]}. Select to change.`}
                        className={cx(
                          "text-cap rounded-ctl inline-flex min-h-7 w-full min-w-26 items-center justify-center px-1.5 whitespace-nowrap transition-colors duration-150",
                          EASE,
                          FOCUS,
                          CELL_STYLE[s],
                        )}
                      >
                        {CELL_FACE[s]}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th
                scope="row"
                className="bg-tk-surface sticky left-0 z-[1] px-3 py-2 text-left font-normal"
              >
                <span className="text-cap text-tk-ink-3">Accepted</span>
              </th>
              {m.cols.map((c) => {
                const n = counts(c);
                const k = pendingSuggestions(c);
                return (
                  <td
                    key={c.row.dx.logicalId}
                    className="border-tk-line border-l px-2 py-2 align-top"
                  >
                    <div className="flex flex-col items-start gap-1.5">
                      <span className={cx("font-tk-mono text-cap text-tk-ink-3", NUM)}>
                        {`${n.for} + · ${n.against} −`}
                      </span>
                      {k ? (
                        <Button size="s" onClick={() => onAccept(c)}>
                          {`Accept suggested (${k})`}
                        </Button>
                      ) : null}
                    </div>
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {all || m.more ? (
          <Button size="s" tone="ghost" onClick={() => onAll(!all)}>
            {all ? "Show the findings that matter" : `Show all recorded findings (${m.more} more)`}
          </Button>
        ) : null}
        <span className="text-cap text-tk-ink-3 inline-flex items-center gap-1">
          <IC.isolation {...ICON} className="size-3" />
          Suggested marks are decision support. Nothing is stored until you accept it.
        </span>
      </div>
    </div>
  );
}

type AddAs = "leading" | "differential" | "also";

/** The matrix needs room: below 834 px, as on the real desk, evidence is weighed in Details. */
const WIDE = "(min-width: 834px)";
function useWide() {
  return useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", on);
      return () => m.removeEventListener("change", on);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

function ImpressionStep({ d, x, set, setH, go, setFull }: StepProps) {
  const imp = x.imp;
  const b = imp.board;
  const lead = b.leading;
  const [mode, setMode] = useState<"list" | "board">("list");
  // The board takes the whole desk: the flags and note column steps aside while it is open.
  useEffect(() => {
    setFull?.(mode === "board");
    return () => setFull?.(false);
  }, [mode, setFull]);
  const [view, setView] = useState<"list" | "matrix">("list");
  const wide = useWide();
  const matrixOn = wide && view === "matrix";
  const [allRows, setAllRows] = useState(false);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [addAs, setAddAs] = useState<AddAs>("differential");
  const [browse, setBrowse] = useState(false);
  const slot: AddAs = !lead ? "leading" : addAs === "leading" ? "differential" : addAs;

  const setImp = (fn: (i: Draft["imp"]) => Draft["imp"]) => set((o) => ({ ...o, imp: fn(o.imp) }));
  const add = (id: string, as: AddAs, likely?: Likelihood) =>
    set((o) => {
      if (o.dx.some((e) => e.id === id)) return o;
      const to = as === "leading" && o.dx.some((e) => e.slot === "leading") ? "differential" : as;
      const likelihood = likely && to === "differential" ? { [id]: likely } : {};
      return {
        ...o,
        dx: [...o.dx, { id, slot: to }],
        imp: { ...o.imp, likelihood: { ...o.imp.likelihood, ...likelihood } },
      };
    });
  const makeLeading = (row: BoardRow) =>
    set((o) => {
      const old = o.dx.find((e) => e.slot === "leading")?.id ?? null;
      return {
        ...o,
        // The old leading becomes a differential, and a differential carries no links.
        rel: o.rel.filter((l) => l.child !== old && l.parent !== old),
        dx: o.dx.map((e) =>
          e.id === row.dx.logicalId
            ? { id: e.id, slot: "leading" as const }
            : e.slot === "leading"
              ? { id: e.id, slot: "differential" as const }
              : e,
        ),
        imp: afterSwap(o.imp, old, row.dx.logicalId),
      };
    });
  const toDifferential = (row: BoardRow) =>
    set((o) => ({
      ...o,
      rel: o.rel.filter((l) => l.child !== row.dx.logicalId && l.parent !== row.dx.logicalId),
      dx: o.dx.map((e) =>
        e.id === row.dx.logicalId ? { id: e.id, slot: "differential" as const } : e,
      ),
    }));
  const remove = (row: BoardRow) =>
    set((o) => ({
      ...o,
      rel: o.rel.filter((l) => l.child !== row.dx.logicalId && l.parent !== row.dx.logicalId),
      dx: o.dx.filter((e) => e.id !== row.dx.logicalId),
      imp: withoutDx(o.imp, row.dx.logicalId),
    }));
  const setFinal = (row: BoardRow, final: boolean) =>
    set((o) => ({
      ...o,
      dx: o.dx.map((e) => (e.id === row.dx.logicalId ? { ...e, final } : e)),
    }));
  const rowOf = (id: string) =>
    [lead, ...b.differential, ...b.also].find((r) => r?.dx.logicalId === id) ?? null;
  const link = (l: Omit<DxLink, "id">) =>
    set((o) => ({ ...o, rel: [...o.rel, { ...l, id: `${l.child}>${l.parent}` }] }));
  /** "Add a linked diagnosis": on the visit (if not already) and linked, in one step. */
  const addLinked = (parent: string, a: Association) =>
    set((o) => ({
      ...o,
      dx: o.dx.some((e) => e.id === a.dxId) ? o.dx : [...o.dx, { id: a.dxId, slot: "also" }],
      rel: [
        ...o.rel,
        {
          id: `${a.dxId}>${parent}`,
          child: a.dxId,
          parent,
          type: a.relationType,
          label: a.label,
          ref: a.ref,
        },
      ],
    }));
  const onReason = (id: string, text: string) =>
    setImp((i) => ({ ...i, reasons: { ...i.reasons, [id]: text } }));
  const onCycle = (col: EvColumn, f: Finding) =>
    setImp((i) =>
      withMark(i, col.row.dx.logicalId, f.ref, nextState(cellState(col, f.ref)), stamp()),
    );
  const onAccept = (col: EvColumn) => setImp((i) => acceptColumn(i, col, stamp()));

  const byRef = new Map<string, Finding>(imp.findings);
  for (const f of imp.matrix(true).rows) if (!byRef.has(f.ref)) byRef.set(f.ref, f);
  const leadCol = lead ? imp.col(lead.dx.logicalId) : undefined;
  const supports = leadCol
    ? Object.entries(leadCol.accepted)
        .filter(([, a]) => a.w === "for")
        .map(([ref]) => byRef.get(ref))
        .filter((f): f is Finding => !!f)
    : [];
  const testsInPlan = (row: BoardRow) =>
    (row.profile?.tests_to_decide ?? []).filter((t) => d.tests.includes(t)).length;
  const missingReasons = b.differential.filter((r) => r.reasonMissing).length;
  const shown = more ? imp.suggestions : imp.suggestions.slice(0, SUGGESTION_CHIPS);
  const onBoardIds = new Set(d.dx.map((e) => e.id));
  const detailsRow = open
    ? [lead, ...b.differential, ...b.also].find((r) => r?.dx.logicalId === open)
    : null;
  const addAsControl = (
    <Segments<AddAs>
      label="Add as"
      value={slot}
      onChange={setAddAs}
      options={[
        ...(lead ? [] : [{ value: "leading" as const, label: "Leading" }]),
        { value: "differential", label: "Differential" },
        { value: "also", label: "Also this visit" },
      ]}
    />
  );
  const leadMeta = lead ? (d.imp.meta[lead.dx.logicalId] ?? {}) : {};
  const nTests = lead ? testsInPlan(lead) : 0;
  /* The ways to add a diagnosis: under the working list, or in the board's own add panel. */
  const searchRow = (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <Combobox
          aria-label="Diagnosis"
          options={DX_OPTIONS.filter((o) => !onBoardIds.has(o.value))}
          value={null}
          onChange={(v) => v && add(v, slot)}
          placeholder="Search the diagnosis list"
          empty="No diagnosis in the catalogue matches, or it is already on this visit"
          lead={<SearchIcon {...ICON} className="size-3.5" />}
        />
      </div>
      <Button
        aria-haspopup="dialog"
        icon={<LayoutGridIcon {...ICON} className="size-3.5" />}
        onClick={() => setBrowse(true)}
      >
        Show all<span className="sr-only"> diagnoses</span>
      </Button>
    </div>
  );
  const suggestList = (
    <>
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {shown.map((g) => (
          <li key={g.dxId}>
            <button
              type="button"
              title={g.why.join("; ")}
              aria-describedby={`sugg-why-${g.dxId}`}
              onClick={() =>
                add(g.dxId, g.forLeading && !lead ? "leading" : "differential", "possible")
              }
              className={cx(
                "text-ui text-tk-ink border-tk-line bg-tk-surface rounded-ctl hover:bg-tk-hover inline-flex min-h-8 items-center gap-1 border px-2.5",
                FOCUS,
              )}
            >
              <PlusIcon {...ICON} className="size-3.5" />
              {DX_NAME[g.dxId]}
              {g.mustNotMiss ? (
                <IC.isolation {...ICON} aria-label="Must not miss" className="size-3" />
              ) : null}
            </button>
            <span id={`sugg-why-${g.dxId}`} className="sr-only">
              {`${g.forLeading && !lead ? "Adds as the leading diagnosis. " : ""}Suggested by: ${g.why.join("; ")}`}
            </span>
          </li>
        ))}
      </ul>
      {imp.suggestions.length > SUGGESTION_CHIPS ? (
        <Button size="s" tone="ghost" className="self-start" onClick={() => setMore(!more)}>
          {more ? "Show fewer" : `Show ${imp.suggestions.length - SUGGESTION_CHIPS} more`}
        </Button>
      ) : null}
    </>
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Segments<"list" | "board">
          label="Impression view"
          value={mode}
          onChange={setMode}
          options={[
            { value: "list", label: "Working list" },
            { value: "board", label: "Diagnosis board" },
          ]}
        />
        <span className="text-cap text-tk-ink-3">
          {mode === "board"
            ? "How the diagnoses relate, in this patient. Select a card to see what links to it."
            : "Weigh the differential; open the board to link complications and causes."}
        </span>
      </div>
      {mode === "board" ? (
        <DxBoard
          d={d}
          x={x}
          onDetails={setOpen}
          onMakeLeading={(id) => {
            const r = rowOf(id);
            if (r) makeLeading(r);
          }}
          onCoexist={(id) =>
            set((o) => ({
              ...o,
              dx: o.dx.map((e) => (e.id === id ? { id, slot: "also" as const } : e)),
            }))
          }
          onRemove={(id) => {
            const r = rowOf(id);
            if (r) remove(r);
          }}
          onAddLinked={addLinked}
          onLink={link}
          onUnlink={(id) => set((o) => ({ ...o, rel: o.rel.filter((l) => l.id !== id) }))}
          onTest={(t, on) =>
            set((o) => ({
              ...o,
              tests: on
                ? o.tests.includes(t)
                  ? o.tests
                  : [...o.tests, t]
                : o.tests.filter((z) => z !== t),
            }))
          }
          onRiskLine={(id, on) =>
            setImp((i) => {
              const next = { ...(i.meta[id] ?? {}) };
              if (on) next.risk = true;
              else delete next.risk;
              return { ...i, meta: { ...i.meta, [id]: next } };
            })
          }
          addPanel={
            <div className="flex flex-col gap-3">
              {addAsControl}
              {searchRow}
              {imp.suggestions.length ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-cap text-tk-ink-3">
                    Also considered with these findings. Decision support: add only what you would
                    consider.
                  </span>
                  {suggestList}
                </div>
              ) : null}
            </div>
          }
          onList={() => setMode("list")}
        />
      ) : (
        <>
          {/* Leading: primary for this visit */}
          <section
            aria-labelledby="imp-leading"
            className="border-tk-line rounded-card flex flex-col gap-3 border px-4 py-4"
          >
            {lead ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    id="imp-leading"
                    className="text-cap text-tk-accent inline-flex items-center gap-1.5 font-semibold tracking-[0.06em] uppercase"
                  >
                    <StarIcon {...ICON} className="size-3.5 fill-current" />
                    Leading · primary for this visit
                  </span>
                  <Segments<"working" | "final">
                    label={`Status of ${lead.dx.display}`}
                    value={
                      d.dx.find((e) => e.id === lead.dx.logicalId)?.final ? "final" : "working"
                    }
                    onChange={(v) => setFinal(lead, v === "final")}
                    options={[
                      { value: "working", label: "Working" },
                      { value: "final", label: "Final" },
                    ]}
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <h3 className="text-heading-s text-tk-ink m-0">{lead.dx.display}</h3>
                    {lead.mustNotMiss ? <MnmTag unlikely={false} /> : null}
                    {lead.timeCritical ? <TimeCritical /> : null}
                  </span>
                  <span className="text-cap text-tk-ink-3">Not coded</span>
                </div>
                <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-cap text-tk-ink-3">Supports it</span>
                    {supports.length ? (
                      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                        {supports.map((f) => (
                          <li key={f.ref}>
                            <span className="bg-tk-accent-tint text-cap text-tk-ink rounded-ctl inline-flex min-h-7 items-center gap-1 pr-0.5 pl-2">
                              <span className="font-tk-mono">+</span>
                              <FindingWords item={f} x={x} />
                              <button
                                type="button"
                                aria-label={`Remove ${f.text} from the support`}
                                onClick={() =>
                                  setImp((i) =>
                                    withMark(i, lead.dx.logicalId, f.ref, "blank", stamp()),
                                  )
                                }
                                className={cx(
                                  "hover:bg-tk-surface rounded-ctl inline-flex size-6 items-center justify-center",
                                  FOCUS,
                                )}
                              >
                                <XIcon {...ICON} className="size-3" />
                              </button>
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ui text-tk-ink-3 m-0">
                        {leadCol && leadCol.suggested.size
                          ? "Nothing accepted yet. Open the matrix or Details to accept."
                          : "Nothing accepted yet."}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5" aria-live="polite">
                    <span className="text-cap text-tk-ink-3">
                      Not yet explained by any diagnosis
                    </span>
                    {imp.unexplained.length ? (
                      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                        {imp.unexplained.map((f) => (
                          <li key={f.ref}>
                            <button
                              type="button"
                              onClick={() =>
                                setImp((i) => explainWithLeading(i, b, f.ref, stamp()))
                              }
                              aria-label={`${f.text}: link it to ${lead.dx.display}`}
                              className={cx(
                                "text-cap text-tk-ink border-tk-line-strong rounded-ctl hover:bg-tk-hover inline-flex min-h-7 items-center gap-1 border border-dashed px-2",
                                FOCUS,
                              )}
                            >
                              <FindingWords item={f} x={x} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ui text-tk-ink-3 m-0">
                        Everything recorded is explained by a diagnosis.
                      </p>
                    )}
                  </div>
                </div>
                <p className={cx("text-cap text-tk-ink-3 m-0", NUM)} aria-live="polite">
                  {[
                    leadMeta.onset ? ONSET_WORD[leadMeta.onset] : null,
                    leadMeta.severity ? `${leadMeta.severity} (your grading)` : null,
                    `${nTests} ${nTests === 1 ? "test" : "tests"} in plan`,
                    missingReasons
                      ? `${missingReasons} must-not-miss ${missingReasons === 1 ? "needs" : "need"} a reason`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="s" onClick={() => toDifferential(lead)}>
                    Move to differential
                  </Button>
                  <Button size="s" tone="ghost" onClick={() => setOpen(lead.dx.logicalId)}>
                    Details
                  </Button>
                  <Button
                    size="s"
                    tone="ghost"
                    title="Added by mistake: remove"
                    onClick={() => remove(lead)}
                  >
                    Remove
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span id="imp-leading" className="text-ui text-tk-ink font-semibold">
                  No leading diagnosis yet
                </span>
                <p className="text-ui text-tk-ink-3 m-0">
                  Add the diagnosis you would treat for now below, or pick it from what the findings
                  suggest.
                </p>
              </>
            )}
          </section>

          {/* Also this visit: co-existing */}
          {b.also.length ? (
            <Block title="Also this visit: co-existing">
              <ul className="m-0 flex list-none flex-col p-0">
                {b.also.map((row) => (
                  <li
                    key={row.dx.logicalId}
                    className="border-tk-line flex flex-wrap items-center gap-2 border-b py-2 last:border-b-0"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-ui text-tk-ink font-medium">{row.dx.display}</span>
                      <span className="text-cap text-tk-ink-3">Not coded</span>
                    </span>
                    <Button size="s" tone="ghost" onClick={() => setOpen(row.dx.logicalId)}>
                      Details
                    </Button>
                    <Button
                      size="s"
                      tone="ghost"
                      title="Added by mistake: remove"
                      onClick={() => remove(row)}
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            </Block>
          ) : null}

          {/* Differential: the clinician's order and likelihood; must-not-miss pinned until reasoned */}
          <Block
            title={`Differential (${b.differential.length})`}
            tools={
              wide ? (
                <Segments<"list" | "matrix">
                  label="Differential view"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "list", label: "List" },
                    { value: "matrix", label: "Evidence matrix" },
                  ]}
                />
              ) : null
            }
          >
            {matrixOn ? (
              <EvidenceMatrix
                x={x}
                all={allRows}
                onAll={setAllRows}
                onCycle={onCycle}
                onAccept={onAccept}
                onDetails={setOpen}
              />
            ) : b.differential.length ? (
              <>
                <p className="text-cap text-tk-ink-3 m-0 pb-1">
                  Must-not-miss stay on top until you mark them unlikely, with a reason.
                </p>
                <ol className="m-0 flex list-none flex-col p-0">
                  {b.differential.map((row) => {
                    const col = imp.col(row.dx.logicalId);
                    const c = col ? counts(col) : { for: 0, against: 0 };
                    const moveTo = (dir: -1 | 1) => {
                      const next = move(b, row.dx.logicalId, dir);
                      if (next) setImp((i) => ({ ...i, order: next }));
                    };
                    return (
                      <li
                        key={row.dx.logicalId}
                        className="border-tk-line flex flex-col gap-2 border-b py-3 last:border-b-0"
                      >
                        <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                          <span className="flex shrink-0 flex-col">
                            <IconButton
                              label={`Move ${row.dx.display} up`}
                              disabled={!canMove(b, row.dx.logicalId, -1)}
                              onClick={() => moveTo(-1)}
                            >
                              <ArrowUpIcon {...ICON} className="size-3.5" />
                            </IconButton>
                            <IconButton
                              label={`Move ${row.dx.display} down`}
                              disabled={!canMove(b, row.dx.logicalId, 1)}
                              onClick={() => moveTo(1)}
                            >
                              <ArrowDownIcon {...ICON} className="size-3.5" />
                            </IconButton>
                          </span>
                          <span
                            className={cx(
                              "font-tk-mono text-cap text-tk-ink-3 w-6 shrink-0 pt-1",
                              NUM,
                            )}
                          >{`#${row.position}`}</span>
                          <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-body text-tk-ink font-medium">
                                {row.dx.display}
                              </span>
                              {row.mustNotMiss ? (
                                <MnmTag unlikely={row.likelihood === "unlikely"} />
                              ) : null}
                              {row.timeCritical ? <TimeCritical /> : null}
                              <span
                                className={cx("font-tk-mono text-cap text-tk-ink-3", NUM)}
                              >{`${c.for} for · ${c.against} against`}</span>
                            </span>
                            <span className="text-cap text-tk-ink-3">{imp.basis(row)}</span>
                          </div>
                          <Chips
                            label={`Likelihood of ${row.dx.display}`}
                            options={LIKELY.map((l) => ({ id: l.value, label: l.label }))}
                            selected={(l) => row.likelihood === l}
                            onPick={(l) =>
                              setImp((i) => withLikelihood(i, row.dx.logicalId, l as Likelihood))
                            }
                          />
                        </div>
                        <div className="flex flex-wrap gap-2 @3xl:pl-[4.5rem]">
                          <Button size="s" tone="ghost" onClick={() => setOpen(row.dx.logicalId)}>
                            Details
                          </Button>
                          <Button size="s" tone="ghost" onClick={() => makeLeading(row)}>
                            Make leading
                          </Button>
                          <Button
                            size="s"
                            tone="ghost"
                            title="Added by mistake: remove"
                            onClick={() => remove(row)}
                          >
                            Remove
                          </Button>
                        </div>
                        {row.mustNotMiss && row.likelihood === "unlikely" ? (
                          <div className="@3xl:pl-[4.5rem]">
                            <ReasonField row={row} onReason={onReason} />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">No differential yet.</p>
            )}
          </Block>
        </>
      )}

      {/* Also considered with these findings: decision support, never ranked by likelihood */}
      {mode === "list" && imp.suggestions.length ? (
        <section
          aria-labelledby="imp-suggestions"
          className="border-tk-line-strong rounded-card flex flex-col gap-2 border border-dashed px-4 py-3"
        >
          <h3 id="imp-suggestions" className="text-ui text-tk-ink m-0 font-normal">
            Also considered with these findings.{" "}
            <span className="text-tk-ink-3">
              Decision support: add only what you would consider.
            </span>
          </h3>
          {suggestList}
        </section>
      ) : null}

      {/* Add a diagnosis */}
      {mode === "list" ? (
        <Block title="Add a diagnosis">
          <div className="flex flex-col gap-2">
            {addAsControl}
            {searchRow}
          </div>
        </Block>
      ) : null}
      <AllDiagnosesDialog
        open={browse}
        onClose={() => setBrowse(false)}
        addAs={addAsControl}
        has={(id) => onBoardIds.has(id)}
        onAdd={(id) => add(id, slot)}
      />

      {detailsRow ? (
        <DxDetails
          row={detailsRow}
          d={d}
          x={x}
          set={set}
          setH={setH}
          go={(s) => {
            setOpen(null);
            go(s);
          }}
          onCycle={onCycle}
          onAccept={onAccept}
          onReason={onReason}
          onMakeLeading={(r) => {
            makeLeading(r);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

/** "Show all" diagnoses: every catalogue diagnosis in a centred dialog, grouped by the signed
 *  catalogue's categories. A tap adds it as "Add as" says; the list stays open. */
function AllDiagnosesDialog({
  open,
  onClose,
  addAs,
  has,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  addAs: ReactNode;
  has: (id: string) => boolean;
  onAdd: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const shown = DX_GROUPS.map((g) => ({
    ...g,
    list: g.list.filter((t) => `${t.label} ${t.hint}`.toLowerCase().includes(words)),
  })).filter((g) => g.list.length);
  const total = DX_GROUPS.reduce((n, g) => n + g.list.length, 0);
  return (
    <Dialog
      open={open}
      onClose={() => {
        setQ("");
        onClose();
      }}
      size="wide"
      title="All diagnoses"
      description={`${total} diagnoses in ${DX_GROUPS.length} groups. Tap to add; the list stays open.`}
      actions={
        <Button tone="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-4 sm:min-h-[min(60svh,36rem)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-56 flex-1">
            <Input
              aria-label="Filter diagnoses"
              placeholder="Filter by name or group"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              lead={<SearchIcon {...ICON} className="size-3.5" />}
            />
          </div>
          {addAs}
        </div>
        {shown.length ? (
          <div className="flex flex-col gap-4">
            {shown.map((g) => (
              <section key={g.id} aria-labelledby={`dx-all-${g.id}`}>
                <h3
                  id={`dx-all-${g.id}`}
                  className="text-ui text-tk-ink m-0 mb-1 flex items-baseline gap-2 px-2 font-semibold"
                >
                  {g.label}
                  <span className={cx("font-tk-mono text-cap text-tk-ink-3 font-normal", NUM)}>
                    {g.list.length}
                    <span className="sr-only"> diagnoses</span>
                  </span>
                </h3>
                <ul className="m-0 list-none gap-x-8 p-0 md:columns-2">
                  {g.list.map((t) => {
                    const on = has(t.id);
                    return (
                      <li key={t.id} className="break-inside-avoid">
                        <button
                          type="button"
                          disabled={on}
                          onClick={() => onAdd(t.id)}
                          className={cx(
                            "text-ui rounded-ctl hover:bg-tk-hover flex min-h-8 w-full items-center gap-2 px-2 text-left disabled:hover:bg-transparent",
                            on ? "text-tk-ink-3" : "text-tk-ink",
                            FOCUS,
                          )}
                        >
                          {on ? (
                            <CheckIcon {...ICON} className="size-3.5 shrink-0" />
                          ) : (
                            <PlusIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
                          )}
                          <span className="min-w-0 flex-1">
                            {t.label}
                            {t.mnm ? (
                              <IC.isolation
                                {...ICON}
                                aria-label="Must not miss"
                                className="text-tk-ink-3 ml-1.5 inline size-3 align-[-1px]"
                              />
                            ) : null}
                          </span>
                          <span className="text-cap text-tk-ink-3 shrink-0">
                            {on ? "Already on this visit" : "Not coded"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">No diagnosis in the catalogue matches.</p>
        )}
      </div>
    </Dialog>
  );
}

/** One diagnosis in full: its evidence, the questions it still needs, onset, severity, the tests that
 *  would decide it and your reasoning. A centred dialog. */
function DxDetails({
  row,
  d,
  x,
  set,
  setH,
  go,
  onCycle,
  onAccept,
  onReason,
  onMakeLeading,
  onClose,
}: {
  row: BoardRow;
  d: Draft;
  x: Derived;
  set: StepProps["set"];
  setH: StepProps["setH"];
  go: StepProps["go"];
  onCycle: (col: EvColumn, f: Finding) => void;
  onAccept: (col: EvColumn) => void;
  onReason: (id: string, text: string) => void;
  onMakeLeading: (row: BoardRow) => void;
  onClose: () => void;
}) {
  const imp = x.imp;
  const id = row.dx.logicalId;
  const p = row.profile;
  const meta: DxMeta = d.imp.meta[id] ?? {};
  const setMeta = (patch: Partial<DxMeta>) =>
    set((o) => {
      const next: DxMeta = { ...(o.imp.meta[id] ?? {}), ...patch };
      for (const k of Object.keys(next) as (keyof DxMeta)[])
        if (next[k] === undefined) delete next[k];
      return { ...o, imp: { ...o.imp, meta: { ...o.imp.meta, [id]: next } } };
    });
  const col = imp.col(id);
  const rows = imp.matrix(true).rows;
  const marks = (want: CellState[]) =>
    col ? rows.filter((f) => want.includes(cellState(col, f.ref))) : [];
  const onsets = p?.onset.allowed ?? (["acute", "chronic", "acute_on_chronic"] as OnsetId[]);
  const asks = imp.asksFor(id);
  const role =
    row.slot === "leading"
      ? "Leading · primary"
      : row.slot === "also"
        ? "Also this visit"
        : row.mustNotMiss
          ? "Differential · must not miss"
          : "Differential";
  const sentence = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const card = imp.places.cardOf.get(id);
  const placed =
    card?.via && card.parentId
      ? `${sentence(relWord(card.via))} ${imp.nameOf(card.parentId).toLowerCase()}`
      : role;
  const stage = imp.stages.get(id);
  const tally = col ? counts(col) : { for: 0, against: 0 };
  const pending = col ? pendingSuggestions(col) : 0;
  const tests = p?.tests_to_decide ?? [];
  const planned = tests.filter((t) => d.tests.includes(t)).length;
  const facts: { label: string; value: string }[] = [
    { label: "On this visit as", value: placed },
    {
      label: "Evidence marked",
      value: `${tally.for} for · ${tally.against} against${pending ? ` · ${pending} suggested` : ""}`,
    },
    ...(meta.severity
      ? [{ label: "Severity", value: `${sentence(meta.severity)} (your grading)` }]
      : stage
        ? [{ label: "Severity", value: sentence(stageNote(stage)) }]
        : []),
    {
      label: "Still to ask",
      value: asks.length
        ? `${asks.length} ${asks.length === 1 ? "question" : "questions"}`
        : "Nothing",
    },
    ...(tests.length ? [{ label: "Tests in plan", value: `${planned} of ${tests.length}` }] : []),
  ];

  /** A titled part of the dialog: the title, a count beside it, a control at the right. */
  const part = (title: string, aside: string | null, children: ReactNode, tools?: ReactNode) => (
    <section className="flex flex-col gap-1">
      <header className="flex min-h-8 flex-wrap items-center gap-2">
        <h4 className="text-ui text-tk-ink m-0 font-semibold">{title}</h4>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
        {tools ? <span className="ml-auto">{tools}</span> : null}
      </header>
      {children}
    </section>
  );
  /** A labelled row inside a part: rows are split by hairlines, never boxed. */
  const line = (key: string, label: ReactNode, children: ReactNode) => (
    <div
      key={key}
      className="border-tk-line flex flex-col gap-1.5 border-t py-2.5 first:border-t-0 @xl:flex-row @xl:items-start @xl:gap-4"
    >
      <span className="text-ui text-tk-ink-2 flex shrink-0 items-center gap-1.5 @xl:min-h-7 @xl:w-28">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
  const evidence = (
    key: string,
    icon: ReactNode,
    label: string,
    list: Finding[],
    what: string,
    none: string,
  ) =>
    line(
      key,
      <>
        <span className="text-tk-ink-3">{icon}</span>
        {label}
        <span className={cx("text-cap text-tk-ink-3", NUM)}>{list.length}</span>
      </>,
      list.length && col ? (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {list.map((f) => (
            <li key={f.ref}>
              <MarkChip
                f={f}
                x={x}
                state={cellState(col, f.ref)}
                label={`${f.text}: ${what}. Select to change.`}
                onClick={() => onCycle(col, f)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ui text-tk-ink-3 m-0 flex items-center @xl:min-h-7">{none}</p>
      ),
    );
  const pickOne = (
    label: string,
    options: { id: string; label: string }[],
    value: string | undefined,
    onPick: (v: string | undefined) => void,
  ) => (
    <Chips
      label={label}
      options={options}
      selected={(v) => v === value}
      onPick={(v) => onPick(v === value ? undefined : v)}
    />
  );

  return (
    <Dialog
      open
      onClose={onClose}
      size="wide"
      title={row.dx.display}
      description={`${role} · Not coded`}
      actions={
        <>
          {row.slot === "differential" ? (
            <Button onClick={() => onMakeLeading(row)}>Make leading</Button>
          ) : null}
          <Button tone="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* At a glance: where it stands, before the detail */}
        <div className="bg-tk-sunk rounded-card flex flex-col gap-3 px-4 py-3">
          {row.mustNotMiss || row.timeCritical ? (
            <span className="flex flex-wrap items-center gap-2">
              {row.mustNotMiss ? <MnmTag unlikely={row.likelihood === "unlikely"} /> : null}
              {row.timeCritical ? <TimeCritical /> : null}
            </span>
          ) : null}
          <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-3 @3xl:flex @3xl:flex-wrap">
            {facts.map((t) => (
              <div key={t.label} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-cap text-tk-ink-3">{t.label}</dt>
                <dd className={cx("text-ui text-tk-ink m-0 font-medium", NUM)}>{t.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-5 @3xl:grid-cols-2">
          <div className="flex flex-col gap-5">
            {part(
              "Evidence",
              "Select a finding to change its mark",
              <div className="flex flex-col">
                {evidence(
                  "suggested",
                  <LightbulbIcon {...ICON} className="size-3.5" />,
                  "Suggested",
                  marks(["suggested_for", "suggested_against"]),
                  "suggested",
                  "Nothing recorded suggests a mark.",
                )}
                {evidence(
                  "for",
                  <PlusIcon {...ICON} className="size-3.5" />,
                  "For",
                  marks(["for"]),
                  "for",
                  "Nothing marked for it yet.",
                )}
                {evidence(
                  "against",
                  <MinusIcon {...ICON} className="size-3.5" />,
                  "Against",
                  marks(["against"]),
                  "against",
                  "Nothing marked against it.",
                )}
              </div>,
              pending && col ? (
                <Button size="s" onClick={() => onAccept(col)}>
                  {`Accept suggested (${pending})`}
                </Button>
              ) : undefined,
            )}
            {asks.length
              ? part(
                  "Not asked yet",
                  `${asks.length} that would help decide`,
                  <AskList rows={asks} setH={setH} go={go} showFor={false} />,
                )
              : null}
          </div>

          <div className="flex flex-col gap-5">
            {part(
              "Qualify it",
              null,
              <div className="flex flex-col">
                {line(
                  "onset",
                  "Onset",
                  pickOne(
                    "Onset",
                    onsets.map((o) => ({ id: o, label: ONSET_WORD[o] })),
                    meta.onset,
                    (o) => setMeta({ onset: o as OnsetId | undefined }),
                  ),
                )}
                {p?.severity.kind === "clinician"
                  ? line(
                      "severity",
                      "Severity",
                      <div className="flex flex-col gap-1.5">
                        {pickOne(
                          "Severity",
                          p.severity.options.map((o) => ({ id: o, label: o })),
                          meta.severity,
                          (v) => setMeta({ severity: v }),
                        )}
                        <p className="text-cap text-tk-ink-3 m-0">
                          Your grading. MedSync does not grade automatically without a signed rule.
                        </p>
                      </div>,
                    )
                  : stage
                    ? line(
                        "stage",
                        "Severity",
                        <p className="text-ui text-tk-ink m-0 flex items-center @xl:min-h-7">
                          {sentence(stageNote(stage))}
                        </p>,
                      )
                    : null}
              </div>,
            )}
            {tests.length
              ? part(
                  "Tests that would help decide",
                  `${planned} of ${tests.length} in the plan`,
                  <ul className="m-0 flex list-none flex-col p-0">
                    {tests.map((t) => (
                      <li
                        key={t}
                        className="border-tk-line flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t py-1.5 first:border-t-0"
                      >
                        <span className="text-ui text-tk-ink">{imp.testName(t)}</span>
                        {d.tests.includes(t) ? (
                          <span className="text-cap text-tk-accent inline-flex items-center gap-1 font-semibold">
                            <CheckIcon {...ICON} className="size-3" />
                            In plan
                          </span>
                        ) : TEST_NAME[t] ? (
                          <Button
                            size="s"
                            icon={<PlusIcon {...ICON} className="size-3.5" />}
                            onClick={() => set((o) => ({ ...o, tests: [...o.tests, t] }))}
                          >
                            Add to plan
                          </Button>
                        ) : (
                          <span className="text-cap text-tk-ink-3">
                            Not on this hospital’s test menu
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>,
                )
              : null}
            {row.mustNotMiss && row.likelihood === "unlikely" ? (
              <ReasonField row={row} onReason={onReason} />
            ) : null}
            <Field label="Your reasoning">
              {(fl) => (
                <Textarea
                  {...fl}
                  rows={3}
                  value={meta.reasoning ?? ""}
                  onChange={(e) => setMeta({ reasoning: e.target.value || undefined })}
                />
              )}
            </Field>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function PlanStep({ d, x, set }: StepProps) {
  const problems = [x.imp.board.leading, ...x.imp.board.differential]
    .filter((r) => !!r)
    .map((r) => r.dx.logicalId);
  const tests = [
    ...new Set(problems.flatMap((id) => DX.profile(id)?.tests_to_decide ?? [])),
  ].filter((t) => TEST_NAME[t]);
  const req = x.required;
  const [ordering, setOrdering] = useState<{ test: string | null } | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const decides = (t: string) =>
    problems.filter((p) => DX.profile(p)?.tests_to_decide.includes(t)).map((p) => DX_NAME[p]!);
  const rows = [...new Set([...tests, ...Object.keys(d.orders)])];
  return (
    <>
      <Block
        title="Observations"
        aside={
          req ? (
            <Tag>
              NEWS2 {x.news?.total}: at least {OBS_WORD[req.frequency].toLowerCase()}
            </Tag>
          ) : (
            <Tag>No vital signs yet</Tag>
          )
        }
      >
        <Chips
          label="How often"
          options={(Object.keys(OBS_WORD) as (keyof typeof OBS_WORD)[]).map((k) => ({
            id: k,
            label: OBS_WORD[k],
          }))}
          selected={(id) => d.obs === id}
          onPick={(id) => set((o) => ({ ...o, obs: o.obs === id ? null : id }))}
        />
        {req ? <p className="text-cap text-tk-ink-3 m-0 pt-2">{req.ref.text}</p> : null}
      </Block>
      <Block
        title="Tests to decide"
        aside={<Tag>{Object.keys(d.orders).length} ordered</Tag>}
        tools={
          <Button
            size="s"
            icon={<PlusIcon {...ICON} className="size-3.5" />}
            onClick={() => setOrdering({ test: null })}
          >
            Order a test
          </Button>
        }
      >
        {rows.length ? (
          <WorkList label="Tests to decide" columns={4}>
            {rows.map((t) => {
              const o = d.orders[t];
              const isOpen = shown === t;
              const stages = [
                { key: "chosen", label: "Chosen", done: true },
                { key: "requested", label: "Requested", done: !!o },
                { key: "taken", label: "Sample taken", done: false },
                { key: "result", label: "Result back", done: false },
              ];
              const done = stages.filter((z) => z.done).length;
              return (
                <WorkRow
                  key={t}
                  open={isOpen}
                  detail={
                    <div className="flex flex-col gap-2">
                      <ol className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
                        {stages.map((z) => (
                          <li key={z.key} className="text-cap flex items-center gap-1.5">
                            <span
                              aria-hidden
                              className={cx(
                                "size-2 rounded-full",
                                z.done ? "bg-tk-brand" : "border-tk-line-strong border",
                              )}
                            />
                            <span className={z.done ? "text-tk-ink" : "text-tk-ink-3"}>
                              {z.label}
                              {z.done ? "" : " · not yet"}
                            </span>
                          </li>
                        ))}
                      </ol>
                      {o ? (
                        <KeyValueGrid
                          items={[
                            { label: "Clinical question", value: o.why },
                            { label: "Urgency", value: o.urgent ? "Urgent" : "Routine" },
                            { label: "Ordered", value: `${o.at} · sample, not sent` },
                          ]}
                        />
                      ) : (
                        <span className="text-cap text-tk-ink-3">
                          Not ordered yet. The lab is not linked in this preview.
                        </span>
                      )}
                    </div>
                  }
                >
                  <span className="flex min-w-48 flex-1 items-center gap-1">
                    <IconButton
                      label={`${isOpen ? "Hide" : "Show"} progress for ${TEST_NAME[t]}`}
                      size="s"
                      aria-expanded={isOpen}
                      onClick={() => setShown(isOpen ? null : t)}
                    >
                      <ChevronRightIcon
                        {...ICON}
                        className={cx(
                          "ease-tk size-3.5 transition-transform duration-150 motion-reduce:transition-none",
                          isOpen && "rotate-90",
                        )}
                      />
                    </IconButton>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-ui text-tk-ink font-semibold">{TEST_NAME[t]}</span>
                      <span className="text-cap text-tk-ink-3">
                        {decides(t).length
                          ? `Decides ${decides(t).join(", ")}`
                          : "Ordered from the full list"}
                      </span>
                    </span>
                  </span>
                  <ProgressBar
                    done={done}
                    total={stages.length}
                    label={`${TEST_NAME[t]}: ${done} of ${stages.length}`}
                  />
                  <Tag state={o ? "doing" : "todo"}>{o ? "Requested" : "Not ordered"}</Tag>
                  <span className="ml-auto flex justify-end @5xl:justify-self-end">
                    <Button
                      size="s"
                      tone={o ? "ghost" : "primary"}
                      disabledReason={o ? "Already ordered" : undefined}
                      onClick={() => setOrdering({ test: t })}
                    >
                      Order
                    </Button>
                  </span>
                </WorkRow>
              );
            })}
          </WorkList>
        ) : (
          <EmptyState
            title="No test to decide yet"
            body="Choose a leading diagnosis: its signed profile lists the tests that decide it. Or order one from the full list."
          />
        )}
        {ordering ? (
          <TestOrderDialog
            key={ordering.test ?? "new"}
            open
            initial={ordering.test}
            decides={decides}
            onClose={() => setOrdering(null)}
            onOrder={(t, o) => {
              set((z) => ({
                ...z,
                orders: { ...z.orders, [t]: o },
                tests: z.tests.includes(t) ? z.tests : [...z.tests, t],
              }));
              setShown(t);
            }}
          />
        ) : null}
      </Block>
      <Block title="Plan in your words">
        <Field
          label="Management, review and who to tell"
          hint="Medicines are prescribed on the chart, never here."
        >
          {(f) => (
            <Textarea
              {...f}
              rows={4}
              value={d.planText}
              onChange={(e) => set((o) => ({ ...o, planText: e.target.value }))}
            />
          )}
        </Field>
      </Block>
      <Notice>
        Suggested care waits for the Clinical Safety Officer: the care list is unsigned, so none is
        shown.
      </Notice>
    </>
  );
}

/**
 * The ten steps as one slim row of numbered keys: filled when done, ringed when open, a dot when still
 * required. The name shows on hover and is read out; the count says it in words.
 */
function StepTrack({
  current,
  onPick,
  state,
}: {
  current: Step;
  onPick: (s: Step) => void;
  state: (s: Step) => string;
}) {
  const done = SECTIONS.filter((s) => state(s.id) === "done").length;
  return (
    <nav aria-label="Clerking steps" className="ml-auto flex min-w-0 items-center gap-2">
      <span className={cx("text-cap text-tk-ink-3 whitespace-nowrap", NUM)}>
        {done} of {SECTIONS.length} done
      </span>
      <ol className="m-0 flex list-none flex-wrap gap-0.5 p-0">
        {SECTIONS.map((s) => {
          const t = state(s.id);
          const here = s.id === current;
          return (
            <li key={s.id}>
              <button
                type="button"
                title={`${s.num} ${s.title}`}
                aria-label={`${s.num} ${s.title}: ${t === "done" ? "done" : t === "required" ? "required" : "to do"}`}
                aria-current={here ? "step" : undefined}
                onClick={() => onPick(s.id)}
                className={cx(
                  "rounded-ctl font-tk-mono text-micro relative inline-flex h-6 w-7 items-center justify-center border",
                  NUM,
                  FOCUS,
                  EASE,
                  here
                    ? "border-tk-accent bg-tk-surface text-tk-ink font-semibold"
                    : t === "done"
                      ? "bg-tk-accent-tint text-tk-accent border-transparent"
                      : "text-tk-ink-3 hover:bg-tk-hover border-transparent",
                )}
              >
                {s.num}
                {t === "required" ? (
                  <span
                    aria-hidden
                    className="bg-tk-ink absolute top-0.5 right-0.5 size-1 rounded-full"
                  />
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const SYSTEM_NAME = new Map(
  (CAT.data.review_of_systems.systems as { id: string; label: string }[]).map((s) => [
    s.id,
    s.label,
  ]),
);
const ALL_SYMPTOMS = (() => {
  const groups = new Map<string, Symptom[]>();
  for (const s of CAT.symptoms) {
    if (!s.offer_as_complaint || !appliesTo(s.applies_to_sex, SEX)) continue;
    const g = s.systems[0] === "eye" ? "ent" : (s.systems[0] ?? "gen");
    groups.set(g, [...(groups.get(g) ?? []), s]);
  }
  return [...groups.entries()]
    .map(([id, list]) => ({
      id,
      label: SYSTEM_NAME.get(id) ?? "Other",
      list: list.sort((a, b) => a.label.localeCompare(b.label)),
    }))
    .sort(
      (a, b) =>
        (CAT.data.review_of_systems.systems as { id: string }[]).findIndex((s) => s.id === a.id) -
        (CAT.data.review_of_systems.systems as { id: string }[]).findIndex((s) => s.id === b.id),
    );
})();

/** Every symptom the catalogue offers as a complaint, by body system, with a filter. */
const OCC_OPTIONS = OCCUPATIONS.groups.flatMap((g) =>
  g.items.map((o) => ({ value: o.id, label: o.label, hint: g.label })),
);

/**
 * Work: picked from the occupations list by search or from the whole list by kind of work, or typed
 * as the patient says it. A pick keeps its list id beside the words; typed words have none.
 */
function OccupationPicker({
  value,
  code,
  onChange,
}: {
  value: string | undefined;
  code: string | undefined;
  onChange: (occupation: string | undefined, code: string | undefined) => void;
}) {
  const [all, setAll] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const pick = (id: string) => {
    const o = OCC_OPTIONS.find((x) => x.value === id);
    if (o) onChange(o.label, o.value);
  };
  return (
    <div className="flex flex-col gap-1">
      <Label>Work</Label>
      {value ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className="rounded-mark border-tk-line text-ui inline-flex items-baseline gap-1.5 border px-2 py-0.5">
            <span className="text-tk-ink font-medium">{value}</span>
            <span className="text-cap text-tk-ink-3">
              {code ? OCC_OPTIONS.find((o) => o.value === code)?.hint : "typed"}
            </span>
          </span>
          <Button size="s" tone="ghost" onClick={() => onChange(undefined, undefined)}>
            Change
          </Button>
        </span>
      ) : (
        <>
          <span className="flex flex-wrap gap-1.5">
            <span className="min-w-56 flex-1">
              <Combobox
                aria-label="Search occupations"
                options={OCC_OPTIONS}
                value={null}
                onChange={(v) => v && pick(v)}
                placeholder="Search occupations"
                empty="Not on the list: type it instead"
                lead={<SearchIcon {...ICON} className="size-3.5" />}
              />
            </span>
            <Button icon={<ListIcon {...ICON} className="size-3.5" />} onClick={() => setAll(true)}>
              All occupations
            </Button>
            <Button tone="ghost" onClick={() => setTyping(!typing)}>
              Type my own
            </Button>
          </span>
          <Unfold open={typing}>
            <form
              className="flex gap-1.5 pt-1"
              onSubmit={(e) => {
                e.preventDefault();
                if (typed.trim()) onChange(typed.trim(), undefined);
                setTyped("");
                setTyping(false);
              }}
            >
              <span className="min-w-0 flex-1">
                <Input
                  aria-label="Work, as the patient says it"
                  placeholder="As the patient says it"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                />
              </span>
              <Button
                size="s"
                type="submit"
                disabledReason={typed.trim() ? undefined : "Type it first"}
              >
                Use
              </Button>
            </form>
          </Unfold>
        </>
      )}
      <p className="text-cap text-tk-ink-3 m-0">
        Optional. List {OCCUPATIONS.id} is a draft awaiting the Clinical Safety Officer.
      </p>
      <CatalogueDialog
        open={all}
        onClose={() => setAll(false)}
        title="All occupations"
        description={`${OCC_OPTIONS.length} on the list, by kind of work`}
        groups={OCCUPATIONS.groups}
        selected={(id) => code === id}
        onPick={(id) => {
          pick(id);
          setAll(false);
        }}
        empty="Nothing on the list matches. Close this and use Type my own."
      />
    </div>
  );
}

/** A whole pick list by group, with a filter: the "show all" behind every catalogue search. */
function CatalogueDialog({
  open,
  onClose,
  title,
  description,
  groups,
  selected,
  onPick,
  empty,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  groups: readonly {
    id: string;
    label: string;
    items: readonly { id: string; label: string; terms?: readonly string[]; locked?: boolean }[];
  }[];
  selected: (id: string) => boolean;
  onPick: (id: string) => void;
  empty: string;
}) {
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const shown = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((o) =>
        `${o.label} ${(o.terms ?? []).join(" ")}`.toLowerCase().includes(words),
      ),
    }))
    .filter((g) => g.items.length);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title={title}
      description={description}
      actions={
        <Button tone="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Input
          aria-label={`Filter: ${title}`}
          placeholder="Filter by name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          lead={<SearchIcon {...ICON} className="size-3.5" />}
        />
        {shown.length ? (
          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((g) => (
              <section key={g.id} className="flex flex-col gap-1">
                <h3 className="text-cap text-tk-ink-3 m-0 font-semibold">{g.label}</h3>
                <div className="flex flex-wrap gap-1">
                  {g.items.map((o) => (
                    <Chip key={o.id} selected={selected(o.id)} onClick={() => onPick(o.id)}>
                      <span className="inline-flex items-center gap-1">
                        {o.label}
                        {o.locked ? (
                          <LockIcon {...ICON} aria-label="Restricted" className="size-3" />
                        ) : null}
                      </span>
                    </Chip>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">{empty}</p>
        )}
      </div>
    </Dialog>
  );
}

function AllSymptomsDialog({
  open,
  onClose,
  has,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  has: (id: string) => boolean;
  onAdd: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const shown = ALL_SYMPTOMS.map((g) => ({
    ...g,
    list: g.list.filter((s) =>
      `${s.label} ${s.synonyms.join(" ")} ${s.local_terms.join(" ")}`.toLowerCase().includes(words),
    ),
  })).filter((g) => g.list.length);
  const count = ALL_SYMPTOMS.reduce((n, g) => n + g.list.length, 0);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title="All symptoms"
      description={`${count} complaints from the signed catalogue, by body system`}
      actions={
        <Button tone="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Input
          aria-label="Filter symptoms"
          placeholder="Filter by name, synonym or local word"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          lead={<SearchIcon {...ICON} className="size-3.5" />}
        />
        {shown.length ? (
          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((g) => (
              <section key={g.id} className="flex flex-col gap-1">
                <h3 className="text-cap text-tk-ink-3 m-0 font-semibold">{g.label}</h3>
                <div className="flex flex-wrap gap-1">
                  {g.list.map((s) => (
                    <Chip key={s.id} selected={has(s.id)} onClick={() => !has(s.id) && onAdd(s.id)}>
                      {s.label}
                    </Chip>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">No symptom in the catalogue matches.</p>
        )}
      </div>
    </Dialog>
  );
}

const BODY: Record<Step, (p: StepProps) => ReactNode> = {
  complaint: ComplaintStep,
  history: HistoryStep,
  systems: SystemsStep,
  pmh: PastStep,
  fh: FamilyStep,
  social: SocialStep,
  exam: ExamStep,
  summary: SummaryStep,
  impression: ImpressionStep,
  plan: PlanStep,
};

/* ─── The desk ───────────────────────────────────────────────────── */

export function ClerkSite() {
  const [d, setD] = useState<Draft>(() => sampleDraft());
  const [step, setStep] = useState<Step>("complaint");
  const [editing, setEditing] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [theme, setTheme] = useState<Theme>("auto");
  const [full, setFull] = useState(false);
  const [dock, setDock] = useState<DockTab>("note");
  const [view, setView] = useState<"clerking" | "schedule">("clerking");
  const [access, setAccess] = useState(false);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState("09:41");
  const toasts = useToasts();

  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const x = useMemo(() => derive(d), [d]);
  const set = (fn: (o: Draft) => Draft) => {
    setD((o) => fn(o));
    const t = new Date();
    setSaved(`${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`);
  };
  const setH = (fn: (h: History) => History) => set((o) => ({ ...o, history: fn(o.history) }));
  const todos = todoList(d, x).map(({ filled, ...t }) => ({
    ...t,
    done: filled || !!ticked[t.id],
  }));
  const i = STEP_IDS.indexOf(step);
  const go = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };
  const done = Object.values(x.status).filter((s) => s.tone === "done").length;
  const urgent = x.flags.filter((f) => f.level === "urgent");
  const blockers = (Object.entries(x.status) as [Step, { text: string; tone: string }][]).filter(
    ([, s]) => s.tone === "required",
  );
  const meta = SECTIONS[i]!;
  const Body = BODY[step];
  const editingC = d.history.complaints.find((c) => c.key === editing) ?? null;

  return (
    <div className="bg-tk-bg text-tk-ink min-h-dvh">
      <main
        className={cx(
          "@container mx-auto flex max-w-[80rem] flex-col gap-3 p-3 sm:p-5",
          PLACE[STEP_HUE(step)],
        )}
      >
        <Card flush className="flex flex-col @5xl:h-[min(44rem,calc(100dvh-5.5rem))]">
          <header className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-2">
            <span className="flex min-w-0 items-center gap-2.5">
              <span title="No photo on file">
                <Avatar name={PATIENT.name} size="l" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-ui text-tk-ink flex flex-wrap items-center gap-x-2 font-semibold">
                  {PATIENT.name}
                  {d.signed ? (
                    <Tag state="done">Signed {d.signed}</Tag>
                  ) : (
                    <Tag state="doing">Draft</Tag>
                  )}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {PATIENT.ageYears} y · Male · sample · no photo on file
                </span>
              </span>
            </span>
            <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-1">
              Known
              {known(d).length ? (
                known(d).map((k) => <Tag key={k}>{k}</Tag>)
              ) : (
                <span className="text-tk-ink-2">none recorded</span>
              )}
            </span>
            <StatusTag tone="caution">
              {d.allergiesConfirmed
                ? `Allergy: ${ALLERGIES.items.map((a) => a.name).join(", ")}`
                : "Allergies: confirm at this visit"}
            </StatusTag>
            {x.news ? (
              <span className="text-cap text-tk-ink-3 flex items-center gap-1.5">
                NEWS2
                <ScoreChip
                  label="NEWS2"
                  value={x.news.total}
                  tone={x.news.provisional ? undefined : news2Tone(x.news.total)}
                />
                {x.news.provisional ? "incomplete" : null}
              </span>
            ) : null}

            <span className="ml-auto flex flex-wrap items-center gap-2">
              <Presence
                label="3 people on this clerking (sample)"
                count={3}
                people={[
                  { name: "Dr Sample", here: true },
                  { name: "Nurse A", here: true },
                  { name: "Dr C" },
                ]}
              >
                <Button
                  size="s"
                  tone="ghost"
                  icon={<LockIcon {...ICON} className="size-3.5" />}
                  onClick={() => setAccess(true)}
                >
                  Access
                </Button>
              </Presence>
              <ViewToggle
                label="View"
                value={view}
                onChange={setView}
                options={[
                  {
                    value: "clerking",
                    label: "Clerking",
                    icon: <FileTextIcon {...ICON} className="size-3.5" />,
                  },
                  {
                    value: "schedule",
                    label: "Schedule",
                    icon: <CalendarDaysIcon {...ICON} className="size-3.5" />,
                  },
                ]}
              />
            </span>
          </header>
          {view === "schedule" ? (
            <div className="min-h-0 flex-1 p-3 @5xl:overflow-y-auto">
              <ClerkSchedule say={toasts.push} onOpen={() => setView("clerking")} />
            </div>
          ) : (
            <>
              <div className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b px-3 py-1.5">
                <h1 className="text-title text-tk-ink m-0 flex min-w-0 items-center gap-2 font-semibold">
                  <span className="bg-tk-place-tint text-tk-place-text rounded-ctl inline-flex size-6 shrink-0 items-center justify-center">
                    {stepIcon(step)}
                  </span>
                  <span className={NUM}>{meta.num}</span>
                  <span className="truncate">{meta.title}</span>
                  <Tag state={TONE_TAG[x.status[step].tone]}>{x.status[step].text}</Tag>
                </h1>
                <StepTrack current={step} onPick={go} state={(id) => x.status[id].tone} />
              </div>
              <div
                className={cx(
                  "grid min-h-0 flex-1",
                  full ? null : "@5xl:grid-cols-[minmax(0,1fr)_20rem]",
                )}
              >
                <div
                  key={step}
                  className="flex min-h-0 min-w-0 flex-col gap-3 p-3 *:shrink-0 @5xl:overflow-y-auto @5xl:overscroll-contain"
                >
                  <Body
                    d={d}
                    x={x}
                    set={set}
                    setH={setH}
                    openComplaint={setEditing}
                    go={go}
                    setFull={setFull}
                  />
                </div>
                <aside
                  aria-label="Flags and the note"
                  hidden={full}
                  className="border-tk-line min-w-0 border-t @5xl:min-h-0 @5xl:overflow-y-auto @5xl:overscroll-contain @5xl:border-t-0 @5xl:border-l"
                >
                  {urgent.length ? (
                    <div className="border-tk-line border-b px-3 py-2">
                      <FlagList
                        words={{ urgent: "Urgent", caution: "Caution" }}
                        flags={urgent.map((f) => ({
                          key: f.label,
                          level: f.level,
                          label: f.label,
                          reasons: f.reasons.map((r) => r.reason),
                        }))}
                      />
                    </div>
                  ) : null}
                  <div className="px-3 pt-2">
                    <Tabs<DockTab>
                      label="Flags and the note"
                      value={dock}
                      onChange={setDock}
                      tabs={[
                        { value: "note", label: "Note" },
                        {
                          value: "todo",
                          label: "To do",
                          count: todos.filter((t) => !t.done).length,
                        },
                        { value: "flags", label: "Flags", count: x.flags.length },
                      ]}
                    />
                  </div>
                  <div className="px-3 py-3">
                    {dock === "todo" ? (
                      <ClerkTodo
                        items={todos}
                        onToggle={(id, on) => setTicked((t) => ({ ...t, [id]: on }))}
                      />
                    ) : dock === "flags" ? (
                      x.flags.length ? (
                        <FlagList
                          words={{ urgent: "Urgent", caution: "Caution" }}
                          flags={x.flags.map((f) => ({
                            key: f.label,
                            level: f.level,
                            label: f.label,
                            reasons: f.reasons.map((r) => r.reason),
                          }))}
                        />
                      ) : (
                        <p className="text-ui text-tk-ink-3 m-0">No flag from the signed rules.</p>
                      )
                    ) : x.blocks.length ? (
                      <NoteBlocks blocks={x.blocks} current={SECTION_BLOCK[step]} />
                    ) : (
                      <p className="text-ui text-tk-ink-3 m-0">
                        Nothing yet: answers appear here as you go.
                      </p>
                    )}
                  </div>
                </aside>
              </div>
            </>
          )}
          <footer className="border-tk-line flex flex-wrap items-center justify-end gap-2 border-t px-3 py-2">
            <span className="mr-auto flex flex-wrap items-center gap-2">
              <SyncStatus
                state="saved"
                words={{
                  saved: `Saved ${saved}`,
                  saving: "Saving",
                  offline: "Offline · kept on this device",
                }}
              />
              <Popover
                label="Demo controls"
                align="end"
                trigger={(t) => (
                  <Button {...t} size="s">
                    Demo
                  </Button>
                )}
              >
                {(shut) => (
                  <div className="flex w-72 flex-col gap-3 p-2">
                    <div className="flex flex-col gap-1">
                      <Label>Theme</Label>
                      <Segments
                        label="Theme"
                        value={theme}
                        onChange={setTheme}
                        options={[
                          { value: "auto", label: "Auto" },
                          { value: "light", label: "Light" },
                          { value: "dark", label: "Dark" },
                        ]}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <Label>Start from</Label>
                      <span className="flex flex-wrap gap-1.5">
                        <Button
                          size="s"
                          onClick={() => {
                            setD(sampleDraft());
                            go("complaint");
                            toasts.push("Sample patient loaded");
                            shut();
                          }}
                        >
                          The sample patient
                        </Button>
                        <Button
                          size="s"
                          tone="ghost"
                          onClick={() => {
                            setD(blankDraft());
                            go("complaint");
                            toasts.push("Blank clerking");
                            shut();
                          }}
                        >
                          A blank clerking
                        </Button>
                      </span>
                    </div>
                  </div>
                )}
              </Popover>
            </span>
            {view === "clerking" ? (
              <PatientActions
                label="Clerking actions"
                actions={[
                  {
                    id: "back",
                    label: "Back",
                    key: "b",
                    disabledReason: i === 0 ? "This is the first step" : undefined,
                    onAct: () => go(STEP_IDS[i - 1]!),
                  },
                  {
                    id: "next",
                    label: i < 9 ? `Next: ${SECTIONS[i + 1]!.short}` : "Review and sign",
                    key: "n",
                    primary: true,
                    onAct: () => (i < 9 ? go(STEP_IDS[i + 1]!) : setSigning(true)),
                  },
                ]}
              />
            ) : (
              <Button tone="primary" onClick={() => setView("clerking")}>
                Back to the clerking
              </Button>
            )}
          </footer>
        </Card>
        <Notice>
          Sample: Patient Three-3 is synthetic, from the test fixtures. Lists, flags and suggestions
          come from the signed clerking, examination and diagnosis catalogues. Nothing is saved and
          no dose is ever suggested.
        </Notice>
      </main>

      {editingC ? (
        <ComplaintDialog
          complaint={editingC}
          onChange={(c) => setH((h) => updateComplaint(h, c.key, () => c))}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <Dialog
        open={signing}
        onClose={() => setSigning(false)}
        title={d.signed ? "Clerking signed" : "Review and sign"}
        description={`${PATIENT.name} · ${done} of 10 steps done`}
        actions={
          d.signed ? (
            <Button tone="primary" onClick={() => setSigning(false)}>
              Close
            </Button>
          ) : (
            <>
              <Button tone="ghost" onClick={() => setSigning(false)}>
                Keep working
              </Button>
              <Button
                tone="primary"
                disabledReason={
                  blockers.length
                    ? `${blockers.length} step${blockers.length > 1 ? "s" : ""} still required`
                    : undefined
                }
                onClick={() => {
                  const t = new Date();
                  set((o) => ({
                    ...o,
                    signed: `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`,
                  }));
                  toasts.push("Clerking signed · the note is on the chart");
                }}
              >
                Sign the clerking
              </Button>
            </>
          )
        }
      >
        {d.signed ? (
          <Outcome
            title="Signed"
            note={`At ${d.signed}. The note is on the chart; later changes are addenda.`}
          />
        ) : (
          <CheckList
            label="Before signing"
            onToggle={(id) => {
              setSigning(false);
              go(id as Step);
            }}
            items={SECTIONS.map((s) => ({
              id: s.id,
              title: `${s.num} ${s.title}`,
              done: x.status[s.id].tone === "done",
              note: x.status[s.id].text,
              aside:
                x.status[s.id].tone === "required" ? <Tag state="live">Required</Tag> : undefined,
            }))}
          />
        )}
      </Dialog>

      <RecordAccessDialog open={access} onClose={() => setAccess(false)} say={toasts.push} />

      <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
    </div>
  );
}
