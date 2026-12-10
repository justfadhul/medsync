/**
 * The diagnosis board for step 09 of the clerking prototype: the visit's diagnoses as a map. The
 * leading and co-existing diagnoses stand on the left of the tree, what is linked under each hangs
 * to its right (complication of, secondary to, with), and the patient's own context (age, sex,
 * pregnancy, known conditions, exposures) sits in a first column, tied to the diagnoses it is a
 * risk factor for. Select a diagnosis and the signed catalogues' offers appear as dashed cards:
 * nothing is added or linked until the clinician does it.
 *
 * Everything shown is derived by the real engines in lib/clerking/impression (places, associations,
 * stages, risk-line); the layout is fixed by the tree, never dragged, so the same record always
 * draws the same map.
 */
import type { Derived, Draft, DxLink } from "./clerk-data";
import type { Association } from "@/lib/clerking/impression/associations";
import type { Card } from "@/lib/clerking/impression/relations";
import type { DueLabel } from "@/lib/clerking/impression/relations-catalogue";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { PlusIcon, StarIcon } from "lucide-react";

import {
  Button,
  Chip,
  Combobox,
  cx,
  Dialog,
  EASE,
  FOCUS,
  IC,
  ICON,
  NUM,
  SwitchRow,
  Tag,
} from "@/components/tether-kit";
import { relWord } from "@/lib/clerking/impression/relations";
import { riskWords } from "@/lib/clerking/impression/risk-line";
import { stageNote } from "@/lib/clerking/impression/stages";

/* ─── Geometry: one tree, laid out left to right ───────────────────── */

const W = 208; // a diagnosis card
const H_DX = 68;
const H_GHOST = 36;
const W_CTX = 168;
const H_CTX = 44;
const GAP_X = 136; // room for the relation's words on the connector
const GAP_Y = 12;
const GHOSTS = 5;

type Sel =
  | { kind: "dx"; id: string }
  | { kind: "ghost"; parent: string; dxId: string }
  | { kind: "ctx"; id: string };

interface TNode {
  key: string;
  kind: "dx" | "ghost" | "more";
  h: number;
  /** The connector's words from its parent: "complication of", "with". */
  rel: string | null;
  card?: Card;
  assoc?: Association;
  parent?: string;
  more?: number;
  children: TNode[];
  x: number;
  y: number;
}

interface Ctx {
  id: string;
  title: string;
  sub: string;
  icon: ReactNode;
  y: number;
}

interface Line {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  words: string | null;
  /** Solid: a link in the record. Dashed: derived, or an offer not yet added. */
  dashed: boolean;
}

/** Stack a subtree from `top`; a parent sits at the middle of its children. Returns the height used. */
function place(n: TNode, depth: number, top: number, x0: number): number {
  n.x = x0 + depth * (W + GAP_X);
  if (!n.children.length) {
    n.y = top;
    return n.h;
  }
  let y = top;
  for (const c of n.children) y += place(c, depth + 1, y, x0) + GAP_Y;
  const used = y - GAP_Y - top;
  if (used < n.h) {
    // One short child under a tall parent: centre the children on the parent instead.
    const shift = (n.h - used) / 2;
    const down = (m: TNode) => {
      m.y += shift;
      m.children.forEach(down);
    };
    n.children.forEach(down);
    n.y = top;
    return n.h;
  }
  n.y = top + (used - n.h) / 2;
  return used;
}

const flat = (n: TNode): TNode[] => [n, ...n.children.flatMap(flat)];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const HOW: { id: DueLabel | "with"; label: string }[] = [
  { id: "complication", label: "Complication of" },
  { id: "secondary", label: "Secondary to" },
  { id: "precipitated_by", label: "Precipitated by" },
  { id: "with", label: "Goes with" },
];

/** Why the catalogue offers it under `parent`, as a sentence. */
const whyOffered = (type: Association["type"], parent: string) =>
  type === "complication"
    ? `A complication of ${parent} in the signed catalogue.`
    : type === "cause"
      ? `${parent} can cause it, by the signed catalogue.`
      : `It often goes with ${parent}, by the signed catalogue.`;

export interface BoardProps {
  d: Draft;
  x: Derived;
  onDetails: (id: string) => void;
  onMakeLeading: (id: string) => void;
  /** A differential kept as a diagnosis of this visit (co-existing), so it can be linked. */
  onCoexist: (id: string) => void;
  onRemove: (id: string) => void;
  onAddLinked: (parent: string, a: Association) => void;
  onLink: (link: Omit<DxLink, "id">) => void;
  onUnlink: (edgeId: string) => void;
  /** Write a diagnosis's derived risk-factor line in the note, or leave it out. */
  onRiskLine: (id: string, on: boolean) => void;
}

export function DxBoard(props: BoardProps) {
  const { d, x } = props;
  const imp = x.imp;
  const pl = imp.places;
  const roots = [pl.leading, ...pl.coexisting].filter((c): c is Card => !!c);
  const [picked, setPicked] = useState<Sel | null>(null);
  const [allFor, setAllFor] = useState<string | null>(null);
  const [relate, setRelate] = useState<string | null>(null);

  // The selection, while it still exists; else the leading diagnosis.
  const sel: Sel | null =
    picked?.kind === "dx" && !pl.cardOf.has(picked.id) && !isDiff(picked.id)
      ? null
      : picked?.kind === "ghost" && !pl.cardOf.has(picked.parent)
        ? null
        : picked;
  function isDiff(id: string) {
    return imp.board.differential.some((r) => r.dx.logicalId === id);
  }
  const focus: Sel | null =
    sel ?? (pl.leading ? { kind: "dx", id: pl.leading.row.dx.logicalId } : null);
  const offersFor = focus?.kind === "dx" ? focus.id : focus?.kind === "ghost" ? focus.parent : null;

  /** A diagnosis's offers the board can still take: not yet linked, and linkable if on the visit. */
  const offers = (id: string) =>
    imp.assoc(id).filter((a) => !a.linked && !(a.onVisit && imp.refusal(a.onVisit, id)));

  const build = (card: Card): TNode => {
    const id = card.row.dx.logicalId;
    const kids = card.children.map(build);
    if (offersFor === id) {
      const all = offers(id);
      const shown = allFor === id ? all : all.slice(0, GHOSTS);
      for (const a of shown)
        kids.push({
          key: `ghost:${id}:${a.dxId}`,
          kind: "ghost",
          h: H_GHOST,
          rel: relWord({ type: a.relationType, label: a.label }),
          assoc: a,
          parent: id,
          children: [],
          x: 0,
          y: 0,
        });
      if (all.length > shown.length)
        kids.push({
          key: `more:${id}`,
          kind: "more",
          h: H_GHOST,
          rel: null,
          parent: id,
          more: all.length - shown.length,
          children: [],
          x: 0,
          y: 0,
        });
    }
    return {
      key: id,
      kind: "dx",
      h: H_DX,
      rel: card.via ? relWord(card.via) : null,
      card,
      children: kids,
      x: 0,
      y: 0,
    };
  };

  /* The patient's context: who they are, what they are known to have, what they are exposed to. */
  const p = imp.patient;
  const ctx: Ctx[] = [
    {
      id: "patient",
      title: [
        p.ageYears !== null ? `${p.ageYears} y` : null,
        p.sex ? cap(p.sex) : null,
        p.pregnancy === "current" ? "Pregnant" : null,
      ]
        .filter(Boolean)
        .join(" · "),
      sub: p.pregnancy === "unknown" ? "Pregnancy: not recorded" : "The patient",
      icon: <IC.patient {...ICON} className="size-3.5" />,
      y: 0,
    },
    ...imp.known.map((k) => ({
      id: k.logicalId,
      title: k.display,
      sub: "Known condition",
      icon: <IC.note {...ICON} className="size-3.5" />,
      y: 0,
    })),
    ...imp.exposures.map((e) => ({
      id: e.id,
      title: e.display,
      sub: "From the social history",
      icon: <IC.vitals {...ICON} className="size-3.5" />,
      y: 0,
    })),
  ];
  ctx.forEach((c, n) => (c.y = n * (H_CTX + GAP_Y)));

  const x0 = W_CTX + GAP_X;
  const trees = roots.map(build);
  let top = 0;
  for (const t of trees) top += place(t, 0, top, x0) + GAP_Y * 2;
  const nodes = trees.flatMap(flat);
  const at = new Map(nodes.map((n) => [n.key, n]));
  const width = Math.max(x0 + W, ...nodes.map((n) => n.x + W));
  const height = Math.max(
    ctx.length * (H_CTX + GAP_Y) - GAP_Y,
    ...nodes.map((n) => n.y + n.h),
    H_DX,
  );

  /* Connectors: the tree's own, links to a known condition, and derived risk factors. */
  const lines: Line[] = [];
  for (const n of nodes)
    for (const c of n.children)
      if (c.kind !== "more")
        lines.push({
          key: `${n.key}>${c.key}`,
          x1: n.x + W,
          y1: n.y + n.h / 2,
          x2: c.x,
          y2: c.y + c.h / 2,
          words: c.rel,
          dashed: c.kind === "ghost",
        });
  const ctxAt = new Map(ctx.map((c) => [c.id, c]));
  const fromCtx = (id: string, to: TNode, words: string, dashed: boolean) => {
    const c = ctxAt.get(id);
    if (c)
      lines.push({
        key: `${id}>${to.key}:${words}`,
        x1: W_CTX,
        y1: c.y + H_CTX / 2,
        x2: to.x,
        y2: to.y + to.h / 2,
        words,
        dashed,
      });
  };
  for (const n of nodes) {
    if (n.kind !== "dx" || !n.card) continue;
    for (const c of n.card.clauses) {
      if (!c.fromCondition) continue;
      if (c.known) fromCtx(c.otherId, n, relWord(c.edge), false);
      else {
        const o = at.get(c.otherId);
        if (o)
          lines.push({
            key: `${o.key}>${n.key}:clause`,
            x1: o.x + W,
            y1: o.y + o.h / 2,
            x2: n.x,
            y2: n.y + n.h / 2,
            words: relWord(c.edge),
            dashed: false,
          });
      }
    }
    const risk = imp.risk.get(n.key);
    for (const f of risk?.factors ?? [])
      if (f.logicalId) fromCtx(f.logicalId, n, "risk factor", true);
    for (const e of risk?.exposures ?? []) fromCtx(e.id, n, "risk factor", true);
  }

  // Bring the selected diagnosis's offers into view: they hang one column to its right.
  const scroller = useRef<HTMLDivElement>(null);
  const focusNode = focus?.kind === "dx" ? at.get(focus.id) : undefined;
  const nodeX = focusNode?.x ?? 0;
  const reach = focusNode ? focusNode.x + (W + GAP_X) * (focusNode.children.length ? 2 : 1) : 0;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !reach) return;
    // Never past the selected card itself: on a phone it stays at the left edge.
    const need = Math.min(reach + 32 - el.clientWidth, nodeX - 8);
    if (need > el.scrollLeft) el.scrollLeft = need;
  }, [reach, nodeX]);

  const isSel = (s: Sel) =>
    !!focus &&
    focus.kind === s.kind &&
    (s.kind === "ghost" && focus.kind === "ghost"
      ? s.parent === focus.parent && s.dxId === focus.dxId
      : "id" in s && "id" in focus && s.id === focus.id);

  const nodeBase = cx(
    "absolute text-left transition-[border-color,background-color,box-shadow] duration-150",
    EASE,
    FOCUS,
  );

  return (
    <section
      aria-label="Diagnosis board"
      className="border-tk-line rounded-card flex flex-col border"
    >
      {roots.length ? (
        <div
          ref={scroller}
          role="group"
          aria-label="Diagnoses and how they are linked. Scrolls sideways."
          tabIndex={-1}
          className="bg-tk-sunk rounded-t-card overflow-auto p-4"
        >
          <div className="relative" style={{ width, height }}>
            <svg
              aria-hidden
              width={width}
              height={height}
              className="text-tk-ink-4 pointer-events-none absolute inset-0"
            >
              {lines.map((l) => {
                const mid = (l.x1 + l.x2) / 2;
                return (
                  <path
                    key={l.key}
                    d={`M ${l.x1} ${l.y1} C ${mid} ${l.y1}, ${mid} ${l.y2}, ${l.x2} ${l.y2}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeDasharray={l.dashed ? "4 4" : undefined}
                  />
                );
              })}
            </svg>
            {lines.map((l) =>
              l.words ? (
                <span
                  key={l.key}
                  aria-hidden
                  className={cx(
                    "text-cap bg-tk-sunk absolute -translate-x-full -translate-y-1/2 px-1.5 whitespace-nowrap",
                    l.dashed ? "text-tk-ink-3" : "text-tk-ink-2 font-medium",
                  )}
                  style={{ left: l.x2 - 10, top: l.y2 }}
                >
                  {l.words}
                </span>
              ) : null,
            )}

            {ctx.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={isSel({ kind: "ctx", id: c.id })}
                onClick={() => setPicked({ kind: "ctx", id: c.id })}
                style={{ left: 0, top: c.y, width: W_CTX, height: H_CTX }}
                className={cx(
                  nodeBase,
                  "border-tk-line bg-tk-surface rounded-ctl hover:border-tk-line-strong flex items-center gap-2 border px-2.5",
                  "aria-pressed:border-tk-accent aria-pressed:ring-tk-accent aria-pressed:ring-1",
                )}
              >
                <span className="text-tk-ink-3 shrink-0">{c.icon}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-ui text-tk-ink truncate font-medium">{c.title}</span>
                  <span className="text-cap text-tk-ink-3 truncate">{c.sub}</span>
                </span>
              </button>
            ))}

            {nodes.map((n) => {
              if (n.kind === "more")
                return (
                  <button
                    key={n.key}
                    type="button"
                    onClick={() => setAllFor(n.parent!)}
                    style={{ left: n.x, top: n.y, width: W, height: n.h }}
                    className={cx(
                      nodeBase,
                      "text-cap text-tk-ink-2 hover:bg-tk-hover rounded-ctl px-3 font-medium",
                    )}
                  >
                    {`Show ${n.more} more from the catalogue`}
                  </button>
                );
              if (n.kind === "ghost") {
                const a = n.assoc!;
                const s: Sel = { kind: "ghost", parent: n.parent!, dxId: a.dxId };
                return (
                  <button
                    key={n.key}
                    type="button"
                    aria-pressed={isSel(s)}
                    aria-label={`${a.display}: offered by the catalogue, ${n.rel} ${imp.nameOf(n.parent!)}. Not added.`}
                    onClick={() => setPicked(s)}
                    style={{ left: n.x, top: n.y, width: W, height: n.h }}
                    className={cx(
                      nodeBase,
                      "text-ui text-tk-ink-2 border-tk-line-strong rounded-ctl hover:bg-tk-surface flex items-center gap-1.5 border border-dashed px-2.5",
                      "aria-pressed:border-tk-accent aria-pressed:bg-tk-surface aria-pressed:text-tk-ink aria-pressed:border-solid",
                    )}
                  >
                    <PlusIcon {...ICON} className="size-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{a.display}</span>
                    {a.supportedBy.length ? (
                      <span className={cx("text-cap text-tk-ink-3 shrink-0", NUM)}>
                        {`${a.supportedBy.length} for`}
                      </span>
                    ) : null}
                    {a.mustNotMiss ? <IC.isolation {...ICON} className="size-3 shrink-0" /> : null}
                  </button>
                );
              }
              const row = n.card!.row;
              const lead = row.slot === "leading";
              const stage = imp.stages.get(n.key);
              const grade = d.imp.meta[n.key]?.severity;
              const s: Sel = { kind: "dx", id: n.key };
              return (
                <button
                  key={n.key}
                  type="button"
                  aria-pressed={isSel(s)}
                  aria-label={`${row.dx.display}: ${
                    n.rel && n.card!.parentId
                      ? `${n.rel} ${imp.nameOf(n.card!.parentId)}`
                      : lead
                        ? "leading diagnosis"
                        : "co-existing"
                  }`}
                  onClick={() => setPicked(s)}
                  style={{ left: n.x, top: n.y, width: W, height: n.h }}
                  className={cx(
                    nodeBase,
                    "rounded-card flex flex-col justify-between border px-3 py-2",
                    lead
                      ? "border-tk-accent-line bg-tk-accent-tint"
                      : "border-tk-line-strong bg-tk-surface",
                    "aria-pressed:border-tk-accent aria-pressed:ring-tk-accent aria-pressed:ring-1",
                  )}
                >
                  <span className="text-ui text-tk-ink line-clamp-2 leading-snug font-medium">
                    {row.dx.display}
                  </span>
                  <span className="text-cap text-tk-ink-3 flex items-center gap-1.5">
                    {lead ? (
                      <span className="text-tk-accent inline-flex items-center gap-1 font-semibold">
                        <StarIcon {...ICON} className="size-3 fill-current" />
                        Leading
                      </span>
                    ) : (
                      <span>{n.card!.parentId ? "Linked" : "Co-existing"}</span>
                    )}
                    {stage || grade ? (
                      <span className="truncate">
                        {"· "}
                        {grade
                          ? `${cap(grade)} (your grading)`
                          : "insufficient" in stage!
                            ? "Severity not yet known"
                            : cap(stage!.words)}
                      </span>
                    ) : null}
                    {row.mustNotMiss ? (
                      <IC.isolation {...ICON} className="ml-auto size-3 shrink-0" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-tk-sunk rounded-t-card flex flex-col gap-1 px-4 py-6">
          <span className="text-ui text-tk-ink font-semibold">Nothing on the board yet</span>
          <p className="text-ui text-tk-ink-3 m-0">
            Add the diagnosis you would treat for now below. Its complications, what it can cause
            and what goes with it then appear here to link.
          </p>
        </div>
      )}

      {/* The differential: weighed, not yet part of the map */}
      {imp.board.differential.length ? (
        <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
          <span className="text-cap text-tk-ink-3">
            {`Differential (${imp.board.differential.length}) · not linked until you keep one`}
          </span>
          {imp.board.differential.map((r) => (
            <Chip
              key={r.dx.logicalId}
              selected={isSel({ kind: "dx", id: r.dx.logicalId })}
              onClick={() => setPicked({ kind: "dx", id: r.dx.logicalId })}
            >
              {r.dx.display}
              {r.likelihood ? ` · ${r.likelihood}` : ""}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="border-tk-line border-t px-4 py-3" aria-live="polite">
        {focus ? (
          <Inspector {...props} sel={focus} onRelate={setRelate} />
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">Select a card to see what it links to.</p>
        )}
      </div>

      <p className="border-tk-line text-cap text-tk-ink-3 m-0 flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2">
        <Key dashed={false} words="Linked in the record" />
        <Key dashed words="Risk factor on record (derived), or a catalogue offer not yet added" />
        <span className="inline-flex items-center gap-1">
          <IC.isolation {...ICON} className="size-3" />
          Must not miss
        </span>
      </p>

      {relate ? (
        <RelateDialog
          x={x}
          id={relate}
          onClose={() => setRelate(null)}
          onLink={(l) => {
            props.onLink(l);
            setRelate(null);
          }}
        />
      ) : null}
    </section>
  );
}

function Key({ dashed, words }: { dashed: boolean; words: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg aria-hidden width="20" height="6" className="text-tk-ink-4">
        <path
          d="M 0 3 H 20"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeDasharray={dashed ? "4 4" : undefined}
        />
      </svg>
      {words}
    </span>
  );
}

/* ─── What is selected, and what can be done with it ───────────────── */

function Inspector({
  d,
  x,
  sel,
  onRelate,
  ...on
}: BoardProps & { sel: Sel; onRelate: (id: string) => void }) {
  const imp = x.imp;
  const findingText = (ref: string) => imp.findings.get(ref)?.text ?? null;

  if (sel.kind === "ctx") {
    const bears = [...imp.risk]
      .filter(
        ([, l]) =>
          l.factors.some((f) => f.logicalId === sel.id) || l.exposures.some((e) => e.id === sel.id),
      )
      .map(([id]) => imp.nameOf(id));
    const causes = imp.edges
      .filter((e) => e.relatedConditionId === sel.id)
      .map((e) => `${imp.nameOf(e.conditionId)} (${relWord(e)} it)`);
    const k = imp.known.find((z) => z.logicalId === sel.id);
    const title =
      sel.id === "patient"
        ? "The patient"
        : (k?.display ?? imp.exposures.find((e) => e.id === sel.id)?.display ?? "");
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-ui text-tk-ink font-semibold">{title}</span>
        {sel.id === "patient" ? (
          <p className="text-ui text-tk-ink-2 m-0">
            Age, sex and pregnancy decide which diagnoses the catalogue offers and which severity
            bands apply.
            {imp.patient.pregnancy === "unknown"
              ? " Pregnancy is not recorded: an anaemia stage is not given until it is."
              : ""}
          </p>
        ) : (
          <p className="text-ui text-tk-ink-2 m-0">
            {bears.length
              ? `On record as a risk factor for ${bears.join(", ")}.`
              : "Not a listed risk factor for a diagnosis on the board."}
            {causes.length ? ` Linked: ${causes.join("; ")}.` : ""}
          </p>
        )}
        {k ? (
          <p className="text-cap text-tk-ink-3 m-0">
            To link a diagnosis to it, select the diagnosis and choose Relate to.
          </p>
        ) : null}
      </div>
    );
  }

  if (sel.kind === "ghost") {
    const a = imp.assoc(sel.parent).find((z) => z.dxId === sel.dxId);
    if (!a) return null;
    const parent = imp.nameOf(sel.parent);
    const no = imp.refusal(a.onVisit ?? a.dxId, sel.parent);
    const supported = a.supportedBy.map(findingText).filter((t): t is string => !!t);
    return (
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-ui text-tk-ink font-semibold">{a.display}</span>
            <Tag>{a.onVisit ? "On this visit, not linked" : "Offered, not added"}</Tag>
            {a.mustNotMiss ? (
              <Tag icon={<IC.isolation {...ICON} className="size-3" />}>Must not miss</Tag>
            ) : null}
          </span>
          <p className="text-ui text-tk-ink-2 m-0">
            {`${whyOffered(a.type, parent)} Linked, it reads “${a.display}, ${relWord({ type: a.relationType, label: a.label })} ${parent.toLowerCase()}”.`}
          </p>
          {a.suggestWhen ? (
            <p className="text-cap text-tk-ink-3 m-0">{`When to consider it: ${a.suggestWhen}`}</p>
          ) : null}
          <p className="text-cap text-tk-ink-3 m-0">
            {supported.length
              ? `Recorded findings that support it: ${supported.join(", ")}.`
              : a.checkFor.length
                ? `Nothing recorded supports it yet. Check for it with: ${a.checkFor.map(imp.testName).join(", ")}.`
                : "Nothing recorded supports it yet."}
          </p>
        </div>
        <Button
          tone="primary"
          disabledReason={no ?? undefined}
          icon={<PlusIcon {...ICON} className="size-3.5" />}
          onClick={() => on.onAddLinked(sel.parent, a)}
        >
          {a.onVisit ? `Link to ${parent}` : `Add, linked to ${parent}`}
        </Button>
      </div>
    );
  }

  const card = imp.places.cardOf.get(sel.id);
  const diff = imp.board.differential.find((r) => r.dx.logicalId === sel.id);
  if (diff)
    return (
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-ui text-tk-ink font-semibold">{diff.dx.display}</span>
            <Tag>Differential</Tag>
          </span>
          <p className="text-ui text-tk-ink-2 m-0">
            A differential is still being weighed, so it is not linked to anything. Keep it as a
            diagnosis of this visit to place it on the board.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="s" onClick={() => on.onCoexist(sel.id)}>
            Keep as co-existing
          </Button>
          <Button size="s" onClick={() => on.onMakeLeading(sel.id)}>
            Make leading
          </Button>
          <Button size="s" tone="ghost" onClick={() => on.onDetails(sel.id)}>
            Details
          </Button>
        </div>
      </div>
    );
  if (!card) return null;

  const row = card.row;
  const stage = imp.stages.get(sel.id);
  const risk = imp.risk.get(sel.id);
  const lead = row.slot === "leading";
  const place =
    card.via && card.parentId
      ? `${cap(relWord(card.via))} ${imp.nameOf(card.parentId).toLowerCase()}`
      : lead
        ? "Leading · primary for this visit"
        : "Co-existing at this visit";
  const others = card.clauses.map((c) =>
    c.fromCondition
      ? `${relWord(c.edge)} ${c.other.toLowerCase()}`
      : `${c.other} is ${relWord(c.edge)} it`,
  );
  const n = imp.assoc(sel.id).filter((a) => !a.linked).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-ui text-tk-ink font-semibold">{row.dx.display}</span>
            {row.mustNotMiss ? (
              <Tag icon={<IC.isolation {...ICON} className="size-3" />}>Must not miss</Tag>
            ) : null}
          </span>
          <p className="text-ui text-tk-ink-2 m-0">
            {[place, ...others].join("; ")}.{stage ? ` Severity: ${stageNote(stage)}.` : ""}
          </p>
          <p className="text-cap text-tk-ink-3 m-0">
            {n
              ? `The signed catalogue lists ${n} ${n === 1 ? "diagnosis" : "diagnoses"} that can be linked under it: the dashed cards.`
              : "The signed catalogue lists nothing more to link under it."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="s" onClick={() => onRelate(sel.id)}>
            Relate to…
          </Button>
          {card.via ? (
            <Button size="s" onClick={() => on.onUnlink(card.via!.id)}>
              Unlink
            </Button>
          ) : null}
          {lead ? null : (
            <Button size="s" tone="ghost" onClick={() => on.onMakeLeading(sel.id)}>
              Make leading
            </Button>
          )}
          <Button size="s" tone="ghost" onClick={() => on.onDetails(sel.id)}>
            Details
          </Button>
          <Button
            size="s"
            tone="ghost"
            title="Added by mistake: remove"
            onClick={() => on.onRemove(sel.id)}
          >
            Remove
          </Button>
        </div>
      </div>
      {risk ? (
        <SwitchRow
          icon={<IC.flag {...ICON} className="size-3.5" />}
          title={riskWords(risk)}
          note="Derived from the record, not asserted. Switch on to write this line in the note."
          checked={!!d.imp.meta[sel.id]?.risk}
          onChange={(v) => on.onRiskLine(sel.id, v)}
        />
      ) : null}
    </div>
  );
}

/* ─── Relate to… ───────────────────────────────────────────────────── */

function RelateDialog({
  x,
  id,
  onClose,
  onLink,
}: {
  x: Derived;
  id: string;
  onClose: () => void;
  onLink: (l: Omit<DxLink, "id">) => void;
}) {
  const imp = x.imp;
  const name = imp.nameOf(id);
  const [other, setOther] = useState<string | null>(null);
  const [chosen, setChosen] = useState<DueLabel | "with" | null>(null);
  const targets = [
    ...[...imp.places.cardOf.values()]
      .filter((c) => c.row.dx.logicalId !== id)
      .map((c) => ({ value: c.row.dx.logicalId, label: c.row.dx.display, hint: "This visit" })),
    ...imp.known.map((k) => ({ value: k.logicalId, label: k.display, hint: "Known condition" })),
  ];
  const listed = other ? imp.catalogued(id, other) : null;
  const how: DueLabel | "with" =
    chosen ?? (listed ? (listed.type === "associated_with" ? "with" : listed.label!) : "secondary");
  const no = other ? imp.refusal(id, other) : null;
  const words = HOW.find((h) => h.id === how)!.label.toLowerCase();
  return (
    <Dialog
      open
      onClose={onClose}
      size="medium"
      title={`Relate ${name}`}
      description="A link is yours to make: the catalogue only offers. It goes in the note and the record."
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={!other ? "Choose what it relates to" : (no ?? undefined)}
            onClick={() =>
              other &&
              onLink({
                child: id,
                parent: other,
                type: how === "with" ? "associated_with" : "due_to",
                label: how === "with" ? null : how,
                ref: listed && !chosen ? listed.ref : null,
              })
            }
          >
            Link
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-cap text-tk-ink-3">{`${name} is…`}</span>
          <div role="group" aria-label="How they relate" className="flex flex-wrap gap-1.5">
            {HOW.map((h) => (
              <Chip key={h.id} selected={how === h.id} onClick={() => setChosen(h.id)}>
                {h.label}
              </Chip>
            ))}
          </div>
        </div>
        <Combobox
          aria-label="The other diagnosis or known condition"
          options={targets}
          value={other}
          onChange={(v) => {
            setOther(v);
            setChosen(null);
          }}
          placeholder="Choose a diagnosis of this visit or a known condition"
          empty="Nothing else on the board to relate it to"
        />
        {other ? (
          <p className="text-ui text-tk-ink-2 m-0">
            {no ??
              `It will read: “${name}, ${words === "goes with" ? "with" : words} ${imp.nameOf(other).toLowerCase()}”. ${
                listed
                  ? "This pair is listed in the signed catalogue."
                  : "This pair is not in the signed catalogue: it is your own link."
              }`}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
