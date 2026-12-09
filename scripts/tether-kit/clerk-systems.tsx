/**
 * The examination's systems, from the signed examination catalogue (MS-EMR-EXAM-CAT-001) and its
 * engines: answers (unrecorded, normal, finding, not examined; mirrors and shared facts write one
 * owner), classifiers (GTFCC hydration, IMAM MUAC, distress, BMI), exam flags and the composer.
 * All ten systems are built this way, with their blocks, links and the intimate-examination gate.
 * Unrecorded is never normal. Consciousness and air or oxygen are one fact with the vital signs.
 */
import type { Derived, Draft } from "./clerk-data";
import type { Health } from "@/components/tether-kit";
import type { ExamAttribute, ExamItem } from "@/lib/clerking/exam/catalogue";
import type { ClassifierResult } from "@/lib/clerking/exam/classifiers";
import type { ExamDraft, ExamEntry, NotExamined } from "@/lib/clerking/exam/payload";
import { useState } from "react";
import {
  BanIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  LockIcon,
  MinusIcon,
  PlusIcon,
  Undo2Icon,
} from "lucide-react";

import {
  Button,
  Chip,
  cx,
  Dialog,
  FOCUS,
  HEALTH_FILL,
  ICON,
  IconButton,
  NUM,
  ProgressBar,
  Segments,
  StatusTag,
  Tag,
  Textarea,
} from "@/components/tether-kit";
import * as A from "@/lib/clerking/exam/answers";
import { appliesToSex } from "@/lib/clerking/exam/catalogue";
import { EXAM_CATALOGUE as CAT } from "@/lib/clerking/exam/load";
import { placeOfTarget } from "@/lib/clerking/exam/suggest";
import { EXAM_SYSTEMS, PATIENT } from "./clerk-data";
import {
  AmtsBlock,
  gateIsOpen,
  IntimateGate,
  LinkRow,
  MotorBlock,
  PulsesBlock,
} from "./clerk-exam-blocks";
import { ACVPU, ChipRow, GcsPanel } from "./clerk-vitals";

type Set = (fn: (d: Draft) => Draft) => void;
const SEX = PATIENT.sex;

/* ─── Small helpers ───────────────────────────────────────────────── */

const RESTRICTED = (s?: string) => !!s && s !== "standard";
const NE = CAT.data.not_examined as {
  reasons: { id: string; label: string; asks?: string; equipment?: string[] }[];
};
const neLabel = (r?: NotExamined) =>
  r
    ? `${NE.reasons.find((x) => x.id === r.id)?.label ?? r.id}${r.equipment ? `: ${r.equipment}` : ""}${r.detail ? `: ${r.detail}` : ""}`
    : "";

/** Item ids each exam flag rule reads, so a flagged row fills with its level. */
const RULE_ITEMS = new Map(
  CAT.data.flag_rules.map((r) => [
    r.id,
    [...new Set(JSON.stringify(r.when).match(/ex\.[a-z_]+\.[a-z_0-9]+/g) ?? [])],
  ]),
);

/** The classifier an item shows beside it: its own, its severity's, or the BMI class for build. */
function classifierOf(item: ExamItem): string | null {
  const r = item.response as { classifier?: string; severity?: { classifier: string } };
  if (r.classifier) return r.classifier;
  if (r.severity) return r.severity.classifier;
  if (item.id === "ex.general.build") return "bmi_who";
  return null;
}

/** Scores that belong to a whole system, shown under its header once they have something to say. */
const SYSTEM_RESULTS: Record<string, string[]> = {
  respiratory: ["respiratory_distress_severity", "acute_asthma_severity", "crb65"],
  nervous: ["rosier"],
  eyes_ent_neck: ["dr_review"],
  feet: ["iwgdf_risk", "dfi_iwgdf_idsa", "sinbad"],
};

const RESULT_TONE: Record<ClassifierResult["tone"], Health | undefined> = {
  ok: "ok",
  caution: "caution",
  strong: "caution",
  neutral: undefined,
};

function Result({ r }: { r: ClassifierResult | undefined }) {
  if (!r || r.status === "none" || !(r.text || r.reason)) return null;
  const tone = r.status === "result" ? RESULT_TONE[r.tone] : undefined;
  return (
    <span aria-live="polite" className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {tone ? (
        <StatusTag tone={tone}>{r.text || r.label}</StatusTag>
      ) : (
        <Tag>{r.text || r.label}</Tag>
      )}
      {r.reason ? <span className="text-cap text-tk-ink-3">{r.reason}</span> : null}
      {r.note ? <span className="text-cap text-tk-ink-2">{r.note}</span> : null}
    </span>
  );
}

/** Words for what an attribute holds, for the pill summary. */
function valueWords(item: ExamItem, a: ExamAttribute, ex: ExamDraft): string | null {
  const v = A.readAttr(CAT, ex, item.id, a.id);
  if (v == null || (Array.isArray(v) && !v.length)) return null;
  if (typeof v === "number") return `${v}${a.unit ? ` ${a.unit}` : ""}`;
  const opts =
    a.kind === "shared" && a.shared_with
      ? (CAT.attribute(a.shared_with.item, a.shared_with.attribute)?.options ?? [])
      : a.kind === "zones"
        ? CAT.zones(a)
        : (a.options ?? []);
  const ids = Array.isArray(v) ? v : [v];
  return ids.map((id) => opts.find((o) => o.id === id)?.label ?? id).join(", ");
}

/* ─── Attribute controls ──────────────────────────────────────────── */

function Stepper({
  a,
  value,
  onSet,
}: {
  a: ExamAttribute;
  value: number | undefined;
  onSet: (n: number | null) => void;
}) {
  const s = A.stepperValue(a, value);
  const step = a.step ?? 1;
  const dp = String(step).split(".")[1]?.length ?? 0;
  const bump = (k: number) => onSet(Number((s.value + k * step).toFixed(dp)));
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`Less ${a.label}`}
        onClick={() => bump(-1)}
        className={cx(
          "rounded-ctl border-tk-line-strong grid size-6 place-items-center border",
          FOCUS,
        )}
      >
        <MinusIcon {...ICON} className="size-3" />
      </button>
      <input
        inputMode="decimal"
        aria-label={a.label}
        value={s.touched ? String(s.value) : ""}
        placeholder={String(s.value)}
        onChange={(e) => {
          const t = e.target.value.replace(",", ".");
          onSet(t.trim() === "" ? null : Number.isFinite(Number(t)) ? Number(t) : s.value);
        }}
        className={cx(
          "border-tk-line text-ui text-tk-ink w-14 border-b bg-transparent text-center font-semibold outline-none",
          NUM,
        )}
      />
      <button
        type="button"
        aria-label={`More ${a.label}`}
        onClick={() => bump(1)}
        className={cx(
          "rounded-ctl border-tk-line-strong grid size-6 place-items-center border",
          FOCUS,
        )}
      >
        <PlusIcon {...ICON} className="size-3" />
      </button>
      <span className="text-cap text-tk-ink-3">{a.unit}</span>
      {s.touched ? null : <span className="text-cap text-tk-ink-3">not set</span>}
    </span>
  );
}

/** A body map as a small grid: lungs front and back, three zones a side; the abdomen's nine
 *  regions as they lie; spine levels in a run. Each cell says its zone, chosen ones are ticked. */
function ZoneMap({
  a,
  has,
  onPick,
}: {
  a: ExamAttribute;
  has: (id: string) => boolean;
  onPick: (id: string) => void;
}) {
  const zones = CAT.zones(a);
  const cell = (z: { id: string; label: string }) => (
    <button
      key={z.id}
      type="button"
      aria-pressed={has(z.id)}
      onClick={() => onPick(z.id)}
      className={cx(
        "text-cap inline-flex min-h-7 items-center justify-center gap-1 border px-1.5 py-1 text-center font-medium",
        has(z.id)
          ? "border-tk-accent-line bg-tk-accent-tint text-tk-accent"
          : "border-tk-line bg-tk-surface text-tk-ink-2 hover:bg-tk-hover",
        FOCUS,
      )}
    >
      {has(z.id) ? <CheckIcon {...ICON} className="size-3 shrink-0" /> : null}
      {z.label}
    </button>
  );
  const views = (["front", "back"] as const).filter((v) => zones.some((z) => z.view === v));
  if (views.length)
    return (
      <span className="flex flex-wrap gap-4">
        {views.map((v) => (
          <span key={v} className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-3">{v === "front" ? "Front" : "Back"}</span>
            <span className="rounded-ctl grid w-56 grid-cols-2 gap-px overflow-hidden">
              {zones.filter((z) => z.view === v).map(cell)}
            </span>
          </span>
        ))}
      </span>
    );
  if (zones.length === 9)
    return (
      <span className="rounded-ctl grid max-w-md grid-cols-3 gap-px overflow-hidden">
        {zones.map(cell)}
      </span>
    );
  return <span className="flex flex-wrap gap-px">{zones.map(cell)}</span>;
}

function AttributeRow({
  item,
  a,
  ex,
  onEx,
}: {
  item: ExamItem;
  a: ExamAttribute;
  ex: ExamDraft;
  onEx: (fn: (e: ExamDraft) => ExamDraft) => void;
}) {
  const v = A.readAttr(CAT, ex, item.id, a.id);
  const has = (o: string) => (Array.isArray(v) ? v.includes(o) : v === o);
  const write = (val: string | number | null) => onEx((e) => A.setAttr(CAT, e, item.id, a.id, val));
  const shared = a.kind === "shared" && a.shared_with ? a.shared_with : null;
  const opts = shared
    ? (CAT.attribute(shared.item, shared.attribute)?.options ?? [])
    : a.kind === "zones"
      ? CAT.zones(a)
      : (a.options ?? []);
  return (
    <div className="grid gap-x-3 gap-y-1 @xl:grid-cols-[9rem_minmax(0,1fr)]">
      <span className="text-cap text-tk-ink-2 pt-1">
        {a.label}
        {shared ? (
          <span className="text-tk-ink-3 block">
            Same record as {CAT.item(shared.item)?.label ?? shared.item}
          </span>
        ) : null}
      </span>
      {a.kind === "number" ? (
        <Stepper a={a} value={typeof v === "number" ? v : undefined} onSet={write} />
      ) : a.kind === "zones" ? (
        <ZoneMap a={a} has={has} onPick={(z) => write(z)} />
      ) : a.kind === "scale" ? (
        <span className="flex flex-wrap gap-1">
          {Array.from({ length: (a.range?.[1] ?? 10) - (a.range?.[0] ?? 0) + 1 }, (_, i) => {
            const n = (a.range?.[0] ?? 0) + i;
            return (
              <Chip key={n} selected={v === n} onClick={() => write(v === n ? null : n)}>
                <span className={NUM}>{n}</span>
              </Chip>
            );
          })}
        </span>
      ) : (
        <span className="flex flex-wrap gap-1">
          {opts.map((o) => {
            const edge = CAT.mirror({ item: item.id, attribute: a.id, option: o.id });
            const owners = edge?.to.map((t) => CAT.item(t.item)?.label ?? t.item).join(" or ");
            const readOnly = !!edge?.readOnly;
            const opt = o as { who_stage_hint?: number | null; sensitivity?: string };
            return (
              <span key={o.id} className="inline-flex items-center gap-1">
                <span
                  title={
                    edge
                      ? readOnly
                        ? `Read from ${owners}: record it there`
                        : `Recorded under ${owners}`
                      : undefined
                  }
                  className={cx(readOnly && "pointer-events-none opacity-70")}
                >
                  <Chip selected={has(o.id)} onClick={readOnly ? undefined : () => write(o.id)}>
                    {RESTRICTED(opt.sensitivity) ? (
                      <LockIcon {...ICON} className="size-3" aria-label="Restricted" />
                    ) : null}
                    {o.label}
                    {typeof opt.who_stage_hint === "number" ? (
                      <span className="text-tk-ink-3 font-normal"> · WHO {opt.who_stage_hint}</span>
                    ) : null}
                  </Chip>
                </span>
              </span>
            );
          })}
        </span>
      )}
    </div>
  );
}

/* ─── One item ────────────────────────────────────────────────────── */

type Fill = Health | undefined;
type OnEx = (fn: (e: ExamDraft) => ExamDraft, also?: { oxygen: "air" | "oxygen" | null }) => void;

function ItemRow({
  item,
  ex,
  x,
  open,
  onOpen,
  onEx,
  onNotExamined,
  flag,
}: {
  item: ExamItem;
  ex: ExamDraft;
  x: Derived;
  open: boolean;
  onOpen: (o: boolean) => void;
  onEx: OnEx;
  onNotExamined: () => void;
  flag: { level: "urgent" | "caution"; badge: string } | null;
}) {
  const entry: ExamEntry | undefined = ex.entries[item.id];
  const r = item.response;
  const pair = A.pairWords(item);
  const attrs = A.visibleAttributes(item, entry, SEX);
  const always = r.type === "classified" || r.type === "measured";
  const positive = entry?.state === "positive";
  const canOpen = attrs.length > 0 && (always || positive);
  const summary = canOpen
    ? attrs
        .map((a) => {
          const w = valueWords(item, a, ex);
          return w ? { k: a.id, label: a.label, w } : null;
        })
        .filter((p): p is { k: string; label: string; w: string } => !!p)
    : [];
  const asked = attrs.length - summary.length;
  const cls = classifierOf(item);
  const result = cls ? x.exam.results.get(cls) : undefined;
  const fill: Fill = flag ? (flag.level === "urgent" ? "critical" : "caution") : undefined;
  const hint = (item as { hint?: { text?: string } }).hint?.text;

  const setState = (st: "negative" | "positive") => {
    onEx((e) => A.setState(CAT, e, item.id, st));
    onOpen(st === "positive" && entry?.state !== "positive" && CAT.allAttributes(item).length > 0);
  };

  const mark: "none" | "normal" | "found" | "ne" =
    entry?.state === "not_examined"
      ? "ne"
      : entry?.state === "positive"
        ? "found"
        : entry
          ? "normal"
          : "none";

  return (
    <li
      className={cx(
        "grid items-start gap-x-4 gap-y-2 px-3 py-2.5 @xl:grid-cols-[12rem_minmax(0,1fr)_auto]",
        fill ? HEALTH_FILL[fill] : open ? "bg-tk-sunk" : "",
      )}
    >
      <span className="text-ui text-tk-ink flex min-w-0 items-center gap-2 pt-0.5 font-medium">
        <StateMark mark={mark} />
        <span className="min-w-0">{item.label}</span>
        {RESTRICTED(item.sensitivity) ? (
          <LockIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" aria-label="Restricted" />
        ) : null}
      </span>

      <div className="flex min-w-0 flex-col gap-2">
        {entry?.state === "not_examined" ? (
          <span className="flex flex-wrap items-center gap-2">
            <Tag>Not examined</Tag>
            <span className="text-cap text-tk-ink-2">{neLabel(entry.reason)}</span>
            <Button size="s" onClick={() => onEx((e) => A.setNotExamined(e, item.id, null))}>
              Undo
            </Button>
          </span>
        ) : r.type === "choice" ? (
          <span className="flex flex-wrap gap-1">
            {r.options.map((o) => (
              <Chip
                key={o.id}
                selected={entry?.choice === o.id}
                onClick={() => {
                  if (item.id === "ex.general.oxygen") {
                    // Air or oxygen is the vital signs' fact too (NEWS2 reads it).
                    onEx((e) => A.setChoice(CAT, e, item.id, o.id), {
                      oxygen: entry?.choice === o.id ? null : o.expected ? "air" : "oxygen",
                    });
                  } else onEx((e) => A.setChoice(CAT, e, item.id, o.id));
                  onOpen(entry?.choice !== o.id && !!o.attributes?.length);
                }}
              >
                {o.label}
              </Chip>
            ))}
          </span>
        ) : always && item.id !== "ex.eyes_ent_neck.visual_acuity" ? (
          <span>
            <Chip
              selected={entry?.state === "negative"}
              onClick={() => onEx((e) => A.setState(CAT, e, item.id, "negative"))}
            >
              {r.type === "classified" ? "No signs" : "Not undernourished"}
            </Chip>
          </span>
        ) : pair ? (
          <Pair
            negative={pair.negative}
            positive={pair.positive}
            value={entry?.state === "negative" ? "negative" : positive ? "positive" : null}
            onPick={setState}
          />
        ) : null}

        {canOpen && !open ? (
          <span className="flex flex-wrap items-center gap-1">
            {summary.map((p) => (
              <span
                key={p.k}
                className="rounded-ctl border-tk-line bg-tk-surface text-cap text-tk-ink inline-flex gap-1 border px-1.5 py-0.5"
              >
                <span className="text-tk-ink-3">{p.label}</span>
                {p.w}
              </span>
            ))}
            <button
              type="button"
              aria-expanded={false}
              onClick={() => onOpen(true)}
              className={cx(
                "rounded-ctl border-tk-line-strong text-cap text-tk-ink-2 hover:bg-tk-hover inline-flex items-center gap-1 border border-dashed px-1.5 py-0.5",
                FOCUS,
              )}
            >
              {asked > 0 ? `${asked} of ${attrs.length} to describe` : "Edit"}
              <ChevronDownIcon {...ICON} className="size-3" />
            </button>
          </span>
        ) : null}

        {canOpen && open ? (
          <div className="rounded-ctl border-tk-line bg-tk-surface flex flex-col gap-2 border p-2.5">
            {attrs.map((a) => (
              <AttributeRow key={a.id} item={item} a={a} ex={ex} onEx={onEx} />
            ))}
            {hint ? <span className="text-cap text-tk-ink-3">{hint}</span> : null}
            <button
              type="button"
              aria-expanded
              onClick={() => onOpen(false)}
              className={cx(
                "rounded-ctl text-cap text-tk-ink-2 hover:text-tk-ink inline-flex items-center gap-1 self-start",
                FOCUS,
              )}
            >
              <ChevronDownIcon {...ICON} className="size-3 rotate-180" />
              Fold
            </button>
          </div>
        ) : null}

        {result && (entry || canOpen) ? <Result r={result} /> : null}
      </div>

      <span className="flex items-center gap-1.5 justify-self-end">
        {flag ? (
          <StatusTag tone={flag.level === "urgent" ? "critical" : "caution"}>
            {flag.badge}
          </StatusTag>
        ) : null}
        {entry?.state === "not_examined" ? null : (
          <IconButton label={`${item.label}: not examined`} onClick={onNotExamined}>
            <BanIcon {...ICON} className="size-3.5" />
          </IconButton>
        )}
      </span>
    </li>
  );
}

/** Where an item stands, beside its name: a ring unrecorded, a tick normal, a dot found. The answer
 *  words beside it say the same, so the mark is never the only sign. */
function StateMark({ mark }: { mark: "none" | "normal" | "found" | "ne" }) {
  const label = { none: "Not recorded", normal: "Normal", found: "Finding", ne: "Not examined" }[
    mark
  ];
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="grid size-4 shrink-0 place-items-center"
    >
      {mark === "found" ? (
        <span className="bg-tk-brand size-2.5 rounded-full" />
      ) : mark === "normal" ? (
        <CheckIcon {...ICON} className="text-tk-ink-2 size-3.5" />
      ) : mark === "ne" ? (
        <MinusIcon {...ICON} className="text-tk-ink-3 size-3.5" />
      ) : (
        <span className="border-tk-line-strong size-2.5 rounded-full border" />
      )}
    </span>
  );
}

/** The item's own two words as one joined control; the same word again clears it. */
function Pair({
  negative,
  positive,
  value,
  onPick,
}: {
  negative: string;
  positive: string;
  value: "negative" | "positive" | null;
  onPick: (v: "negative" | "positive") => void;
}) {
  const btn = (v: "negative" | "positive", text: string) => {
    const on = value === v;
    return (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => onPick(v)}
        className={cx(
          "text-cap inline-flex h-6 items-center gap-1 px-2.5 font-medium",
          on
            ? v === "positive"
              ? "bg-tk-accent-tint text-tk-accent"
              : "bg-tk-sunk text-tk-ink"
            : "text-tk-ink-2 hover:bg-tk-hover",
          FOCUS,
        )}
      >
        {on ? <CheckIcon {...ICON} className="size-3" /> : null}
        {text}
      </button>
    );
  };
  return (
    <span className="rounded-ctl border-tk-line-strong divide-tk-line-strong inline-flex divide-x self-start overflow-hidden border">
      {btn("negative", negative)}
      {btn("positive", positive)}
    </span>
  );
}

/* ─── Consciousness: the vital signs' own record ──────────────────── */

const ORIENT = [
  { k: "time", label: "Time" },
  { k: "place", label: "Place" },
  { k: "person", label: "Person" },
] as const;

function ConsciousnessPart({ d, set }: { d: Draft; set: Set }) {
  const c = d.vitals.consc;
  const put = (consc: typeof c) => set((o) => ({ ...o, vitals: { ...o.vitals, consc } }));
  return (
    <div className="flex flex-col gap-2">
      <span className="text-cap text-tk-ink-3">
        One record with Vital signs: Consciousness. NEWS2 and CRB65 read it from here too.
      </span>
      <Segments
        label="How consciousness is recorded"
        value={c.method}
        onChange={(method) => put({ ...c, method })}
        options={[
          { value: "acvpu", label: "ACVPU" },
          { value: "gcs", label: "GCS" },
        ]}
      />
      {c.method === "gcs" ? (
        <GcsPanel consc={c} onChange={put} />
      ) : (
        <ChipRow options={ACVPU} value={c.acvpu} onPick={(a) => put({ ...c, acvpu: a })} />
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-cap text-tk-ink-2">Oriented to</span>
        {ORIENT.map(({ k, label }) => {
          const v = c.orientation?.[k];
          return (
            <span key={k} className="inline-flex items-center gap-1">
              <span className="text-cap text-tk-ink-3">{label}</span>
              {(["yes", "no"] as const).map((a) => (
                <Chip
                  key={a}
                  selected={v === a}
                  onClick={() =>
                    put({ ...c, orientation: { ...c.orientation, [k]: v === a ? undefined : a } })
                  }
                >
                  {a === "yes" ? "Yes" : "No"}
                </Chip>
              ))}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Not examined ────────────────────────────────────────────────── */

function NotExaminedDialog({
  what,
  open,
  onClose,
  onPick,
}: {
  what: string;
  open: boolean;
  onClose: () => void;
  onPick: (r: NotExamined) => void;
}) {
  const [id, setId] = useState<string | null>(null);
  const [extra, setExtra] = useState("");
  const reason = NE.reasons.find((r) => r.id === id);
  const done = () => {
    if (!reason) return;
    onPick({
      id: reason.id,
      ...(reason.equipment && extra ? { equipment: extra } : {}),
      ...(!reason.equipment && reason.asks && extra.trim() ? { detail: extra.trim() } : {}),
    });
    setId(null);
    setExtra("");
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Not examined: ${what}`}
      description="Written in the note as not examined, with the reason. Never read as normal."
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={reason ? undefined : "Choose a reason"}
            onClick={done}
          >
            Record
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <span className="flex flex-wrap gap-1">
          {NE.reasons
            .filter((r) => r.id !== "no_chaperone")
            .map((r) => (
              <Chip
                key={r.id}
                selected={id === r.id}
                onClick={() => (setId(id === r.id ? null : r.id), setExtra(""))}
              >
                {r.label}
              </Chip>
            ))}
        </span>
        {reason?.equipment ? (
          <>
            <span className="text-cap text-tk-ink-2">Which</span>
            <ChipRow
              options={reason.equipment.map((e) => ({ id: e, label: e }))}
              value={extra || undefined}
              onPick={(e) => setExtra(e ?? "")}
            />
          </>
        ) : reason?.asks ? (
          <>
            <span className="text-cap text-tk-ink-2">{reason.asks}</span>
            <Textarea
              aria-label={reason.asks}
              rows={2}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </>
        ) : null}
      </div>
    </Dialog>
  );
}

/* ─── A structured system ─────────────────────────────────────────── */

function StructuredSystem({
  id,
  d,
  x,
  set,
  focus,
  onGo,
}: {
  id: string;
  d: Draft;
  x: Derived;
  set: Set;
  focus: { part?: string; item?: string } | null;
  onGo: (system: string, part?: string, item?: string) => void;
}) {
  const system = CAT.system(id)!;
  const [partId, setPartId] = useState(focus?.part ?? system.parts[0]!.id);
  const [open, setOpen] = useState<string | null>(focus?.item ?? null);
  const [ne, setNe] = useState<{ kind: "item" | "system"; id: string; label: string } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo: A.Undo } | null>(null);
  const part = system.parts.find((p) => p.id === partId) ?? system.parts[0]!;
  const ex = d.ex;
  const onEx: OnEx = (fn, also) =>
    set((o) => {
      const n = { ...o, ex: fn(o.ex) };
      return also ? { ...n, vitals: { ...n.vitals, oxygen: also.oxygen } } : n;
    });

  const itemFlags = new Map<string, { level: "urgent" | "caution"; badge: string }>();
  for (const f of x.exam.flags)
    for (const it of RULE_ITEMS.get(f.ruleId) ?? []) {
      const cur = itemFlags.get(it);
      if (!cur || (f.level === "urgent" && cur.level !== "urgent"))
        itemFlags.set(it, { level: f.level, badge: f.badge });
    }

  const items = (pid: string) => CAT.itemsOf(id, pid).filter((it) => appliesToSex(it, SEX));
  const counts = (pid: string) => {
    const list = items(pid).filter((it) => it.response.type !== "link");
    return { done: list.filter((it) => it.id in ex.entries).length, of: list.length };
  };
  const sysNe = ex.systems?.[id]?.notExamined;
  const locked = !!system.gate && !gateIsOpen(ex);
  const sysResults = (SYSTEM_RESULTS[id] ?? [])
    .map((c) => x.exam.results.get(c))
    .filter((r): r is ClassifierResult => !!r && r.status !== "none" && !!(r.text || r.reason));
  const recorded = CAT.itemsOf(id).filter((it) => it.id in ex.entries).length;
  const total = CAT.itemsOf(id).filter(
    (it) => it.response.type !== "link" && appliesToSex(it, SEX),
  ).length;
  const found = CAT.itemsOf(id).filter((it) => ex.entries[it.id]?.state === "positive").length;
  const para = x.exam.blocks.find((b) => b.id === id)?.text;

  const restNormal = () => {
    const r = A.everythingElseNormal(CAT, ex, id, { sex: SEX, gateOpen: gateIsOpen(ex) });
    set((o) => ({ ...o, ex: r.draft }));
    setToast({
      text: r.set.length
        ? `${r.set.length} unrecorded items set to their normal answer.`
        : "Nothing left to set: every item with a normal answer is recorded.",
      undo: r.undo,
    });
  };

  return (
    <section
      aria-label={system.name}
      className="rounded-card border-tk-line bg-tk-surface shadow-card flex flex-col overflow-hidden border"
    >
      <header className="border-tk-line bg-tk-sunk flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-title text-tk-ink m-0 font-semibold">{system.name}</h3>
          {sysNe ? (
            <span className="flex items-center gap-2">
              <Tag>Not examined</Tag>
              <span className="text-cap text-tk-ink-2">{neLabel(sysNe)}</span>
            </span>
          ) : (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <ProgressBar
                done={recorded}
                total={total}
                label={`${recorded} of ${total} recorded`}
              />
              <span className={cx("text-cap text-tk-ink-2", NUM)}>
                {recorded} of {total} recorded
              </span>
              {found ? (
                <span className={cx("text-cap text-tk-ink font-medium", NUM)}>
                  {found} {found === 1 ? "finding" : "findings"}
                </span>
              ) : null}
              {recorded ? null : (
                <span className="text-cap text-tk-ink-3">
                  Unrecorded is never written as normal.
                </span>
              )}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="s"
            onClick={() => setConfirm(true)}
            disabledReason={sysNe ? "Not examined" : undefined}
          >
            Everything else normal
          </Button>
          {sysNe ? (
            <Button
              size="s"
              onClick={() => set((o) => ({ ...o, ex: A.setSystemNotExamined(o.ex, id, null) }))}
            >
              Undo not examined
            </Button>
          ) : (
            <Button size="s" onClick={() => setNe({ kind: "system", id, label: system.name })}>
              Not examined…
            </Button>
          )}
          <Button
            size="s"
            disabledReason={recorded ? undefined : "Nothing recorded"}
            onClick={() => {
              const c = A.clearSystem(CAT, ex, id);
              set((o) => ({ ...o, ex: c.draft }));
              setToast({ text: `Cleared ${system.name}.`, undo: c.undo });
            }}
          >
            Clear
          </Button>
        </div>
      </header>

      {sysResults.length ? (
        <div className="border-tk-line flex flex-col gap-1 border-b px-4 py-2">
          {sysResults.map((r) => (
            <Result key={r.id} r={r} />
          ))}
        </div>
      ) : null}

      {toast ? (
        <p
          role="status"
          className="border-tk-line text-cap text-tk-ink-2 m-0 flex items-center gap-2 border-b px-4 py-1.5"
        >
          {toast.text}
          {Object.keys(toast.undo.entries).length ? (
            <button
              type="button"
              className={cx(
                "rounded-ctl text-tk-accent inline-flex items-center gap-1 font-medium",
                FOCUS,
              )}
              onClick={() => {
                set((o) => ({ ...o, ex: A.applyUndo(o.ex, toast.undo) }));
                setToast(null);
              }}
            >
              <Undo2Icon {...ICON} className="size-3" />
              Undo
            </button>
          ) : null}
        </p>
      ) : null}

      {sysNe ? null : (
        <>
          <div
            role="tablist"
            aria-label={`${system.name} parts`}
            className="border-tk-line flex gap-1 overflow-x-auto border-b px-3"
          >
            {system.parts.map((p) => {
              const c = counts(p.id);
              const on = p.id === part.id;
              const conscDone = !!(d.vitals.consc.acvpu || d.vitals.consc.E);
              const full = p.block === "consciousness" ? conscDone : c.of > 0 && c.done >= c.of;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => (setPartId(p.id), setOpen(null))}
                  className={cx(
                    "text-ui -mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2 py-2",
                    on
                      ? "border-tk-brand text-tk-ink font-medium"
                      : "text-tk-ink-2 hover:text-tk-ink border-transparent",
                    FOCUS,
                  )}
                >
                  {p.label}
                  {full ? (
                    <CheckIcon {...ICON} className="size-3.5" aria-label="all recorded" />
                  ) : c.done ? (
                    <span
                      className={cx("rounded-mark bg-tk-sunk text-cap text-tk-ink-2 px-1", NUM)}
                    >
                      {c.done}/{c.of}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {part.block === "consciousness" ? (
            <div className="px-4 pt-3">
              <ConsciousnessPart d={d} set={set} />
            </div>
          ) : null}
          {system.gate ? (
            <div className="px-4 pt-3">
              <IntimateGate
                ex={ex}
                onEx={onEx}
                reason0={
                  x.exam.suggestions.find((s) => s.target.startsWith(`ex.${id}`))?.reasons[0] ?? ""
                }
                onDeclined={() =>
                  set((o) => ({ ...o, ex: A.setSystemNotExamined(o.ex, id, { id: "declined" }) }))
                }
              />
            </div>
          ) : null}
          {part.block === "amts" ? (
            <div className="px-4 pt-3">
              <AmtsBlock ex={ex} onEx={onEx} />
            </div>
          ) : null}
          <ul
            className={cx(
              "divide-tk-line m-0 flex list-none flex-col divide-y p-0 empty:hidden",
              locked && "pointer-events-none opacity-50",
            )}
            inert={locked}
          >
            {items(part.id).map((it) =>
              it.response.type === "link" ? (
                <LinkRow key={it.id} item={it} ex={ex} x={x} onGo={onGo} />
              ) : (
                <ItemRow
                  key={it.id}
                  item={it}
                  ex={ex}
                  x={x}
                  open={open === it.id}
                  onOpen={(o) => setOpen(o ? it.id : open === it.id ? null : open)}
                  onEx={onEx}
                  onNotExamined={() => setNe({ kind: "item", id: it.id, label: it.label })}
                  flag={itemFlags.get(it.id) ?? null}
                />
              ),
            )}
          </ul>
          {part.block === "pulses_grid" ? (
            <div className="px-4 pb-3">
              <PulsesBlock ex={ex} onEx={onEx} />
            </div>
          ) : null}
          {part.block === "motor_grids" ? (
            <div className="px-4 pb-3">
              <MotorBlock ex={ex} x={x} onEx={onEx} />
            </div>
          ) : null}
        </>
      )}

      <div className="border-tk-line flex flex-col gap-1 border-t px-4 py-3">
        <span className="text-cap text-tk-ink-3">In the note</span>
        <p className="rounded-ctl bg-tk-sunk text-ui text-tk-ink m-0 px-3 py-2">
          {para ??
            (sysNe
              ? `Not examined: ${neLabel(sysNe)}.`
              : "Nothing yet: findings appear here as you record them.")}
        </p>
      </div>

      <NotExaminedDialog
        open={!!ne}
        what={ne?.label ?? ""}
        onClose={() => setNe(null)}
        onPick={(r) =>
          ne &&
          set((o) => ({
            ...o,
            ex:
              ne.kind === "system"
                ? A.setSystemNotExamined(o.ex, ne.id, r)
                : A.setNotExamined(o.ex, ne.id, r),
          }))
        }
      />
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Everything else normal?"
        description={`${system.name}: every unrecorded item with a normal answer is set to it. You can undo it.`}
        actions={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button tone="primary" onClick={() => (restNormal(), setConfirm(false))}>
              Set them
            </Button>
          </>
        }
      >
        <p className="text-ui text-tk-ink-2 m-0">
          Devices, hydration, nutrition, oxygen and consciousness are never set this way: each needs
          its own answer.
        </p>
      </Dialog>
    </section>
  );
}

/* ─── The systems view ────────────────────────────────────────────── */

export function SystemsPanel({ d, x, set }: { d: Draft; x: Derived; set: Set }) {
  const [sys, setSys] = useState("general");
  const [focus, setFocus] = useState<{ part?: string; item?: string } | null>(null);
  const [key, setKey] = useState(0);
  const ex = d.ex;

  const word = (id: string): { text: string; tone?: "found" } => {
    if (ex.systems?.[id]?.notExamined) return { text: "Not examined" };
    const its = CAT.itemsOf(id);
    const rec = its.filter((it) => it.id in ex.entries).length;
    const pos = its.filter((it) => ex.entries[it.id]?.state === "positive").length;
    if (!rec) return { text: "—" };
    return pos ? { text: `${pos} found`, tone: "found" } : { text: `${rec} normal` };
  };

  const todo = x.exam.suggestions.filter((s) => !s.done);
  const sysOf = (t: string) => placeOfTarget(x.exam.x, t)?.system ?? null;
  const here = todo.filter((s) => sysOf(s.target) === sys);
  // One line per reason: the reason once, then what it suggests examining.
  const groups = [
    ...here
      .reduce(
        (m, s) => m.set(s.reasons[0] ?? "", [...(m.get(s.reasons[0] ?? "") ?? []), s]),
        new Map<string, typeof here>(),
      )
      .entries(),
  ];
  const go = (target: string) => {
    const p = placeOfTarget(x.exam.x, target);
    if (!p || p.system === "vitals") return;
    setSys(p.system);
    setFocus({ ...(p.part ? { part: p.part } : {}), ...(p.item ? { item: p.item } : {}) });
    setKey((k) => k + 1);
  };

  return (
    <div className="flex flex-col gap-3">
      {groups.length ? (
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2">
            Suggested in {EXAM_SYSTEMS.find((s) => s.id === sys)?.name} by the history
          </span>
          {groups.map(([why, list]) => (
            <div key={why} className="flex flex-wrap items-center gap-1">
              <span className="text-cap text-tk-ink-3">{why}:</span>
              {list.map((s) => (
                <button
                  key={s.target}
                  type="button"
                  onClick={() => go(s.target)}
                  className={cx(
                    "rounded-ctl border-tk-line-strong text-cap text-tk-ink hover:bg-tk-hover inline-flex items-center gap-1 border border-dashed px-1.5 py-0.5",
                    FOCUS,
                  )}
                >
                  {s.urgent ? (
                    <CircleAlertIcon {...ICON} className="size-3" aria-label="Red flag" />
                  ) : null}
                  {s.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}

      <div role="tablist" aria-label="Systems" className="grid grid-cols-2 gap-1 @xl:grid-cols-5">
        {EXAM_SYSTEMS.map((s) => {
          const w = word(s.id);
          const n = todo.filter((t) => sysOf(t.target) === s.id).length;
          const on = sys === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => (setSys(s.id), setFocus(null), setKey((k) => k + 1))}
              className={cx(
                "rounded-ctl flex min-w-0 flex-col border px-2 py-1 text-left",
                on
                  ? "border-tk-accent-line bg-tk-accent-tint"
                  : "border-tk-line bg-tk-surface hover:bg-tk-hover",
                FOCUS,
              )}
            >
              <span className="text-ui text-tk-ink truncate font-medium">{s.name}</span>
              <span
                className={cx("text-cap", w.tone ? "text-tk-ink font-medium" : "text-tk-ink-3")}
              >
                {w.text === "—" && n ? null : w.text}
                {n ? (
                  <span className="text-tk-ink-3 font-normal">
                    {w.text === "—" ? "" : " · "}
                    {n} suggested
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <StructuredSystem
        key={`${sys}-${key}`}
        id={sys}
        d={d}
        x={x}
        set={set}
        focus={focus}
        onGo={(system, part, item) => {
          setSys(system);
          setFocus({ ...(part ? { part } : {}), ...(item ? { item } : {}) });
          setKey((k) => k + 1);
        }}
      />
    </div>
  );
}
