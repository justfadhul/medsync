/**
 * The diagnosis board for step 09 of the clerking prototype: the visit's diagnoses as a mind map.
 * An outliner on the left lists what is on the visit; the dotted canvas on the right holds a card
 * for each diagnosis, joined by labelled connectors (complication of, secondary to, with), with
 * the patient's own context (age, sex, pregnancy, known conditions, exposures) as cards of its own,
 * tied to the diagnoses it is a risk factor for. Select a diagnosis and the signed catalogues'
 * offers appear as faded cards: nothing is added or linked until the clinician does it.
 *
 * Everything shown is derived by the real engines in lib/clerking/impression (places, associations,
 * stages, risk-line). Cards start where the tree puts them and can be dragged; where a card sits is
 * a view of the record, never part of it.
 */
import type { Derived, Draft, DxLink } from "./clerk-data";
import type { MenuItem } from "@/components/tether-kit";
import type { Association } from "@/lib/clerking/impression/associations";
import type { BoardRow } from "@/lib/clerking/impression/board";
import type { Card } from "@/lib/clerking/impression/relations";
import type { DueLabel } from "@/lib/clerking/impression/relations-catalogue";
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  CornerDownRightIcon,
  EyeIcon,
  EyeOffIcon,
  Link2Icon,
  ListIcon,
  MapIcon,
  MaximizeIcon,
  MousePointer2Icon,
  PanelLeftIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
  UnlinkIcon,
  XIcon,
  ZapIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";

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
  IconButton,
  Menu,
  NUM,
  Popover,
  SwitchRow,
  Tag,
} from "@/components/tether-kit";
import { counts } from "@/lib/clerking/impression/evidence";
import { relWord } from "@/lib/clerking/impression/relations";
import { riskWords } from "@/lib/clerking/impression/risk-line";
import { stageNote } from "@/lib/clerking/impression/stages";
import { TEST_NAME } from "./clerk-data";

/* ─── Geometry ─────────────────────────────────────────────────────── */

const W = 232; // a diagnosis card
const H_GHOST = 36;
const W_CTX = 184;
const CTX_ROW = 4; // context cards to a row, along the top
const PLUS_AT = 0.78; // how far down a card's edge its round plus sits
const H_CTX = 48;
const GAP_X = 132; // room for the relation's words on the connector
const GAP_Y = 16;
const GHOSTS = 5;
const LOOSE_SAYS = "Still being weighed";
const LOOSE_THEN = "Not linked until you keep it";
const PAD_X = 24;
const PAD_TOP = 72; // clears the toolbar that floats over the canvas
const PAD_END = 96; // clears the zoom rail and the add button
const DOT = 20;
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 1.5;

type Sel =
  | { kind: "dx"; id: string }
  | { kind: "ghost"; parent: string; dxId: string }
  | { kind: "ctx"; id: string }
  | { kind: "link"; id: string };

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TNode extends Box {
  key: string;
  kind: "dx" | "ghost" | "more";
  /** The connector's words to its parent: "complication of", "with". */
  rel: string | null;
  /** A diagnosis card's two lines: where it stands, then its severity or what can be linked. */
  says?: string;
  then?: string;
  card?: Card;
  assoc?: Association;
  parent?: string;
  more?: number;
  children: TNode[];
}

interface Ctx extends Box {
  id: string;
  key: string;
  title: string;
  sub: string;
  icon: ReactNode;
}

interface Line {
  key: string;
  /** The sentence runs from `from`, through the words, to `to`: the arrowhead is on `to`. */
  from: Box;
  to: Box;
  words: string | null;
  /** link: in the record. risk: derived from the record. offer: the catalogue's, not yet added. */
  tone: "link" | "risk" | "offer";
  arrow: boolean;
  edgeId?: string;
  says?: string;
}

type Pos = Record<string, { x: number; y: number }>;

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

/** Where the clinician dragged a card wins; what hangs under a moved card moves with it. */
function settle(n: TNode, pos: Pos, dx: number, dy: number) {
  const p = pos[n.key];
  const nx = p ? p.x : n.x + dx;
  const ny = p ? p.y : n.y + dy;
  const ddx = nx - n.x;
  const ddy = ny - n.y;
  n.x = nx;
  n.y = ny;
  for (const c of n.children) settle(c, pos, ddx, ddy);
}

const flat = (n: TNode): TNode[] => [n, ...n.children.flatMap(flat)];

/** A connector between two cards: it leaves and enters by the sides that face each other. */
function route(a: Box, b: Box, sideways = false) {
  let x1: number, y1: number, x2: number, y2: number;
  let across = true;
  const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gy = sideways ? -Infinity : Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  if (gx >= gy && b.x >= a.x + a.w) {
    [x1, y1, x2, y2] = [a.x + a.w, a.y + a.h / 2, b.x, b.y + b.h / 2];
  } else if (gx >= gy && a.x >= b.x + b.w) {
    [x1, y1, x2, y2] = [a.x, a.y + a.h / 2, b.x + b.w, b.y + b.h / 2];
  } else if (b.y >= a.y + a.h / 2) {
    across = false;
    [x1, y1, x2, y2] = [a.x + a.w / 2, a.y + a.h, b.x + b.w / 2, b.y];
  } else {
    across = false;
    [x1, y1, x2, y2] = [a.x + a.w / 2, a.y, b.x + b.w / 2, b.y + b.h];
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const d = across
    ? `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
    : `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
  return { d, mx, my };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* A card is as tall as its words: nothing clinical is cut short (a name wraps, it is never clipped). */
const linesOf = (s: string, perLine: number) => Math.max(1, Math.ceil(s.length / perLine));
const cardH = (title: string, says: string, then: string) =>
  98 + linesOf(title, 24) * 20 + ((says ? linesOf(says, 36) : 0) + linesOf(then, 36)) * 16;

/** A diagnosis's deciding tests: how many are already in the plan, of how many the catalogue lists. */
const testsOf = (row: BoardRow, d: Draft) => {
  const all = row.profile?.tests_to_decide ?? [];
  return all.length
    ? { planned: all.filter((t) => d.tests.includes(t)).length, all: all.length }
    : null;
};
const ghostH = (title: string) => H_GHOST + (linesOf(title, 25) - 1) * 18;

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
  /** Put one of a diagnosis's deciding tests in the plan, or take it back out. */
  onTest: (test: string, on: boolean) => void;
  /** The step's own ways to add a diagnosis (search, suggestions, the full list), shown in the board. */
  addPanel: ReactNode;
  /** Back to the working list. */
  onList: () => void;
}

const selKey = (s: Sel | null) =>
  !s
    ? null
    : s.kind === "dx"
      ? s.id
      : s.kind === "ctx"
        ? `ctx:${s.id}`
        : s.kind === "ghost"
          ? `ghost:${s.parent}:${s.dxId}`
          : null;

const wide = () => typeof window !== "undefined" && window.matchMedia("(min-width: 834px)").matches;

export function DxBoard(props: BoardProps) {
  const { d, x } = props;
  const imp = x.imp;
  const pl = imp.places;
  const roots = [pl.leading, ...pl.coexisting].filter((c): c is Card => !!c);
  const diffs = imp.board.differential;
  const [picked, setPicked] = useState<Sel | null>(null);
  const [allFor, setAllFor] = useState<string | null>(null);
  const [relate, setRelate] = useState<string | null>(null);
  const [pos, setPos] = useState<Pos>({});
  const [zoom, setZoom] = useState(1);
  const [offersOn, setOffersOn] = useState(true);
  const [outline, setOutline] = useState(wide);
  const [adding, setAdding] = useState(false);
  const [infoShut, setInfoShut] = useState<string | null>(null);
  const dots = useId();

  const isDiff = (id: string) => diffs.some((r) => r.dx.logicalId === id);
  // The selection, while it still exists; else the leading diagnosis.
  const sel: Sel | null =
    picked?.kind === "dx" && !pl.cardOf.has(picked.id) && !isDiff(picked.id)
      ? null
      : picked?.kind === "ghost" && !pl.cardOf.has(picked.parent)
        ? null
        : picked?.kind === "link" && !imp.edges.some((e) => e.id === picked.id)
          ? null
          : picked;
  const focus: Sel | null =
    sel ?? (pl.leading ? { kind: "dx", id: pl.leading.row.dx.logicalId } : null);
  const offersFor = !offersOn
    ? null
    : focus?.kind === "dx"
      ? focus.id
      : focus?.kind === "ghost"
        ? focus.parent
        : null;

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
          w: W,
          h: ghostH(a.display),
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
          w: W,
          h: H_GHOST,
          rel: null,
          parent: id,
          more: all.length - shown.length,
          children: [],
          x: 0,
          y: 0,
        });
    }
    const stage = imp.stages.get(id);
    const grade = d.imp.meta[id]?.severity;
    const more = offers(id).length;
    const says =
      card.via && card.parentId
        ? `${cap(relWord(card.via))} ${imp.nameOf(card.parentId).toLowerCase()}`
        : "";
    const then = grade
      ? `${cap(grade)} (your grading)`
      : stage
        ? "insufficient" in stage
          ? "Severity not yet known"
          : cap(stage.words)
        : more
          ? `${more} in the catalogue to link under it`
          : "Nothing more in the catalogue to link";
    return {
      key: id,
      kind: "dx",
      w: W,
      h: cardH(card.row.dx.display, says, then),
      rel: card.via ? relWord(card.via) : null,
      says,
      then,
      card,
      children: kids,
      x: 0,
      y: 0,
    };
  };

  /* The patient's context: who they are, what they are known to have, what they are exposed to. */
  const p = imp.patient;
  const ctxList = [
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
    },
    ...imp.known.map((k) => ({
      id: k.logicalId,
      title: k.display,
      sub: "Known condition",
      icon: <IC.note {...ICON} className="size-3.5" />,
    })),
    ...imp.exposures.map((e) => ({
      id: e.id,
      title: e.display,
      sub: "From the social history",
      icon: <IC.vitals {...ICON} className="size-3.5" />,
    })),
  ];
  const ctxH = Math.max(...ctxList.map((c) => H_CTX + (linesOf(c.title, 18) - 1) * 18));
  const ctx: Ctx[] = ctxList.map((c, n) => {
    const key = `ctx:${c.id}`;
    const at = pos[key];
    return {
      ...c,
      key,
      x: at?.x ?? PAD_X + (n % CTX_ROW) * (W_CTX + GAP_Y),
      y: at?.y ?? PAD_TOP + Math.floor(n / CTX_ROW) * (ctxH + GAP_Y),
      w: W_CTX,
      h: ctxH,
    };
  });

  /* The tree where the layout puts it, then wherever the clinician dragged its cards. */
  const x0 = PAD_X;
  const trees = roots.map(build);
  // The context runs along the top; the tree starts under it, with room for a risk-factor line.
  const top0 = PAD_TOP + Math.ceil(ctx.length / CTX_ROW) * (ctxH + GAP_Y) + 40;
  let top = top0;
  for (const t of trees) top += place(t, 0, top, x0) + GAP_Y * 2;
  const autoBottom = trees.length ? top - GAP_Y * 2 : top0 - 48;
  for (const t of trees) settle(t, pos, 0, 0);
  const nodes = trees.flatMap(flat);
  const at = new Map<string, Box>(nodes.map((n) => [n.key, n]));

  /* The differential: weighed, not part of the tree. Its cards float, unconnected, below it. */
  const loose = diffs.map((row, n) => {
    const id = row.dx.logicalId;
    const moved = pos[id];
    return {
      row,
      key: id,
      x: moved?.x ?? x0 + n * (W + 24),
      y: moved?.y ?? autoBottom + 48,
      w: W,
      h: cardH(row.dx.display, LOOSE_SAYS, LOOSE_THEN),
    };
  });

  const boxes: Box[] = [...ctx, ...nodes, ...loose];
  const width = Math.max(...boxes.map((b) => b.x + b.w)) + PAD_END;
  const height = Math.max(...boxes.map((b) => b.y + b.h)) + PAD_END;

  /* Connectors: the tree's own, links to a known condition, and derived risk factors. */
  const lines: Line[] = [];
  for (const n of nodes)
    for (const c of n.children) {
      if (c.kind === "more") continue;
      if (c.kind === "ghost")
        lines.push({
          key: `${n.key}>${c.key}`,
          // Offers leave from the round plus, below where the links arrive.
          from: { x: n.x + n.w + 12, y: n.y + n.h * PLUS_AT, w: 0, h: 0 },
          to: c,
          words: c.rel,
          tone: "offer",
          arrow: false,
        });
      else
        lines.push({
          key: `${c.key}>${n.key}`,
          from: c,
          to: n,
          words: c.rel,
          tone: "link",
          arrow: c.card?.via?.relationType !== "associated_with",
          edgeId: c.card?.via?.id,
          says: `${c.card!.row.dx.display}, ${c.rel} ${n.card!.row.dx.display}`,
        });
    }
  const ctxAt = new Map(ctx.map((c) => [c.id, c]));
  for (const n of nodes) {
    if (n.kind !== "dx" || !n.card) continue;
    const name = n.card.row.dx.display;
    for (const c of n.card.clauses) {
      if (!c.fromCondition) continue;
      const other: Box | undefined = c.known ? ctxAt.get(c.otherId) : at.get(c.otherId);
      if (other)
        lines.push({
          key: `${n.key}>${c.otherId}:clause`,
          from: n,
          to: other,
          words: relWord(c.edge),
          tone: "link",
          arrow: c.edge.relationType !== "associated_with",
          edgeId: c.edge.id,
          says: `${name}, ${relWord(c.edge)} ${c.other}`,
        });
    }
    const risk = imp.risk.get(n.key);
    const riskFrom = (id: string) => {
      const c = ctxAt.get(id);
      if (c)
        lines.push({
          key: `${id}>${n.key}:risk`,
          from: c,
          to: n,
          words: "risk factor",
          tone: "risk",
          arrow: true,
        });
    };
    for (const f of risk?.factors ?? []) if (f.logicalId) riskFrom(f.logicalId);
    for (const e of risk?.exposures ?? []) riskFrom(e.id);
  }

  /* Keep the selected card on screen, with room for the offers that hang one column to its right. */
  const scroller = useRef<HTMLDivElement>(null);
  // An offer keeps its parent in view: the offer hangs beside it.
  const focusKey = focus?.kind === "ghost" ? focus.parent : selKey(focus);
  const reach = offersFor && offersFor === focusKey ? GAP_X + W : 0;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !focusKey) return;
    const n = el.querySelector<HTMLElement>(`[data-node="${CSS.escape(focusKey)}"]`);
    if (!n) return;
    const l = n.offsetLeft * zoom;
    const t = n.offsetTop * zoom;
    const r = l + (n.offsetWidth + reach) * zoom;
    const b = t + n.offsetHeight * zoom;
    let left = el.scrollLeft;
    if (r + 64 > left + el.clientWidth) left = r + 64 - el.clientWidth;
    // Never past the selected card itself: on a phone it stays at the left edge.
    if (l - 16 < left) left = Math.max(0, l - 16);
    let up = el.scrollTop;
    if (b + 24 > up + el.clientHeight) up = b + 24 - el.clientHeight;
    if (t - PAD_TOP < up) up = Math.max(0, t - PAD_TOP);
    if (left !== el.scrollLeft || up !== el.scrollTop) el.scrollTo(left, up);
  }, [focusKey, reach, zoom]);

  /* Dragging: a card with the mouse or pen (a finger scrolls), or the dotted ground to pan. */
  const drag = useRef<{
    key: string | null;
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    moved: boolean;
  } | null>(null);
  const dragged = useRef(false);
  const grab = (e: ReactPointerEvent<HTMLElement>, key: string, b: Box) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    if ((e.target as HTMLElement).closest('[aria-haspopup],[role="dialog"],[data-nodrag]')) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { key, sx: e.clientX, sy: e.clientY, ox: b.x, oy: b.y, moved: false };
  };
  const pan = (e: ReactPointerEvent<HTMLElement>) => {
    const el = scroller.current;
    if (!el || e.button !== 0 || e.pointerType !== "mouse") return;
    if ((e.target as HTMLElement).closest("[data-node],button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      key: null,
      sx: e.clientX,
      sy: e.clientY,
      ox: el.scrollLeft,
      oy: el.scrollTop,
      moved: false,
    };
  };
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    if (!g) return;
    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    if (!g.moved && Math.hypot(dx, dy) < 4) return;
    g.moved = true;
    if (g.key === null) scroller.current?.scrollTo(g.ox - dx, g.oy - dy);
    else {
      const key = g.key;
      const to = { x: Math.max(8, g.ox + dx / zoom), y: Math.max(8, g.oy + dy / zoom) };
      setPos((o) => ({ ...o, [key]: to }));
    }
  };
  const drop = () => {
    dragged.current = !!drag.current?.moved && drag.current.key !== null;
    drag.current = null;
  };
  /** A press that was not a drag selects. */
  const pick = (s: Sel) => {
    if (dragged.current) dragged.current = false;
    else setPicked(s);
  };
  const dragProps = (key: string, b: Box) => ({
    "data-node": key,
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => grab(e, key, b),
    onPointerMove: move,
    onPointerUp: drop,
    onPointerCancel: drop,
  });

  const fit = () => {
    const el = scroller.current;
    if (!el) return;
    const z = Math.min(1, el.clientWidth / width, el.clientHeight / height);
    setZoom(Math.max(ZOOM_MIN, Math.round(z * 20) / 20));
    el.scrollTo(0, 0);
  };
  const step = (by: number) =>
    setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((z + by) * 10) / 10)));

  const infoKey = focus
    ? `${focus.kind}:${selKey(focus) ?? (focus.kind === "link" ? focus.id : "")}`
    : null;
  const isSel = (s: Sel) => !!focus && focus.kind === s.kind && selKey(focus) === selKey(s);
  const linkSel = focus?.kind === "link" ? focus.id : null;

  const menuFor = (id: string): MenuItem[] => {
    const card = pl.cardOf.get(id);
    const lead = card?.row.slot === "leading";
    const mi = (mid: string, label: string, icon: ReactNode): MenuItem => ({
      id: mid,
      label,
      icon,
    });
    return [
      mi("open", "Open details", <EyeIcon {...ICON} className="size-3.5" />),
      mi("outline", "Show in the outliner", <PanelLeftIcon {...ICON} className="size-3.5" />),
      ...(card
        ? [mi("relate", "Relate to…", <Link2Icon {...ICON} className="size-3.5" />)]
        : [mi("coexist", "Keep as co-existing", <PinIcon {...ICON} className="size-3.5" />)]),
      ...(lead ? [] : [mi("lead", "Make leading", <StarIcon {...ICON} className="size-3.5" />)]),
      ...(card?.via ? [mi("unlink", "Unlink", <UnlinkIcon {...ICON} className="size-3.5" />)] : []),
      mi("remove", "Remove from the visit", <Trash2Icon {...ICON} className="size-3.5" />),
    ];
  };
  const onMenu = (id: string, action: string) => {
    const via = pl.cardOf.get(id)?.via;
    if (action === "open") props.onDetails(id);
    else if (action === "outline") {
      setOutline(true);
      setPicked({ kind: "dx", id });
    } else if (action === "relate") setRelate(id);
    else if (action === "coexist") props.onCoexist(id);
    else if (action === "lead") props.onMakeLeading(id);
    else if (action === "unlink" && via) props.onUnlink(via.id);
    else if (action === "remove") props.onRemove(id);
  };

  const cardBase = cx(
    "bg-tk-surface absolute flex cursor-grab touch-pan-x touch-pan-y flex-col border select-none",
    "transition-[border-color,background-color] duration-150",
    EASE,
  );
  const relateOf = focus?.kind === "dx" && pl.cardOf.has(focus.id) ? focus.id : null;
  const moved = Object.keys(pos).length;
  const findable = [
    ...[...pl.cardOf.values()].map((c) => ({
      value: c.row.dx.logicalId,
      label: c.row.dx.display,
      hint: c.row.slot === "leading" ? "Leading" : c.via ? "Linked" : "Co-existing",
    })),
    ...diffs.map((r) => ({ value: r.dx.logicalId, label: r.dx.display, hint: "Differential" })),
    ...ctx.map((c) => ({ value: c.key, label: c.title, hint: c.sub })),
  ];

  return (
    <section
      aria-label="Diagnosis board"
      className="border-tk-line rounded-card flex flex-col overflow-hidden border"
    >
      <div className="flex h-[clamp(28rem,calc(100vh-23.5rem),56rem)] flex-col md:flex-row">
        {outline ? (
          <Outliner
            x={x}
            ctx={ctx}
            focus={focus}
            offers={offers}
            onPick={setPicked}
            onDetails={props.onDetails}
            onClose={() => setOutline(false)}
          />
        ) : null}

        <div className="bg-tk-sunk relative min-h-0 min-w-0 flex-1">
          <div
            ref={scroller}
            role="group"
            aria-label="The diagnosis map. Scrolls both ways; drag the ground to pan."
            tabIndex={-1}
            onPointerDown={pan}
            onPointerMove={move}
            onPointerUp={drop}
            onPointerCancel={drop}
            className="absolute inset-0 cursor-grab overflow-auto"
          >
            <div
              className="relative"
              style={{
                width: width * zoom,
                height: height * zoom,
                minWidth: "100%",
                minHeight: "100%",
              }}
            >
              <svg
                aria-hidden
                className="text-tk-line-strong pointer-events-none absolute inset-0 size-full"
              >
                <defs>
                  <pattern
                    id={dots}
                    width={DOT * zoom}
                    height={DOT * zoom}
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx={DOT * zoom * 0.5} cy={DOT * zoom * 0.5} r={1} fill="currentColor" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill={`url(#${dots})`} />
              </svg>

              <div
                className="absolute top-0 left-0 origin-top-left"
                style={{ width, height, transform: `scale(${zoom})` }}
              >
                <svg
                  aria-hidden
                  width={width}
                  height={height}
                  className="pointer-events-none absolute inset-0"
                >
                  <defs>
                    <g className="text-tk-ink">
                      <marker
                        id={`${dots}-link`}
                        markerWidth="9"
                        markerHeight="9"
                        refX="8"
                        refY="4.5"
                        orient="auto"
                        markerUnits="userSpaceOnUse"
                      >
                        <path d="M 0 0 L 9 4.5 L 0 9 z" fill="currentColor" />
                      </marker>
                    </g>
                    <g className="text-tk-ink-4">
                      <marker
                        id={`${dots}-risk`}
                        markerWidth="8"
                        markerHeight="8"
                        refX="7"
                        refY="4"
                        orient="auto"
                        markerUnits="userSpaceOnUse"
                      >
                        <path d="M 0 0 L 8 4 L 0 8 z" fill="currentColor" />
                      </marker>
                    </g>
                  </defs>
                  {lines.map((l) => (
                    <path
                      key={l.key}
                      d={route(l.from, l.to, l.tone === "offer").d}
                      fill="none"
                      stroke="currentColor"
                      className={l.tone === "link" ? "text-tk-ink" : "text-tk-ink-4"}
                      strokeWidth={l.tone === "link" ? 1.75 : 1.25}
                      strokeDasharray={
                        l.tone === "link" ? "5 4" : l.tone === "risk" ? "1.5 4" : undefined
                      }
                      strokeLinecap="round"
                      markerEnd={l.arrow ? `url(#${dots}-${l.tone})` : undefined}
                    />
                  ))}
                </svg>

                {lines.map((l) => {
                  if (!l.words) return null;
                  const { mx, my } = route(l.from, l.to);
                  const at2 = { left: mx, top: my };
                  return l.tone === "link" && l.edgeId ? (
                    <button
                      key={l.key}
                      type="button"
                      data-nodrag
                      aria-pressed={linkSel === l.edgeId}
                      aria-label={`${l.says}. Why are these connected?`}
                      title="Why are these connected?"
                      onClick={() => setPicked({ kind: "link", id: l.edgeId! })}
                      style={at2}
                      className={cx(
                        "text-cap bg-tk-ink text-tk-surface absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full px-2 py-0.5 font-medium whitespace-nowrap",
                        "aria-pressed:ring-tk-accent aria-pressed:ring-offset-tk-sunk aria-pressed:ring-2 aria-pressed:ring-offset-1",
                        FOCUS,
                      )}
                    >
                      {l.words}
                    </button>
                  ) : (
                    <span
                      key={l.key}
                      aria-hidden
                      // An offer's words sit beside its card: five fan out from one point.
                      style={
                        l.tone === "offer" ? { left: l.to.x - 8, top: l.to.y + l.to.h / 2 } : at2
                      }
                      className={cx(
                        "text-cap text-tk-ink-3 bg-tk-sunk absolute -translate-y-1/2 px-1.5 whitespace-nowrap",
                        l.tone === "offer"
                          ? "-translate-x-full"
                          : "border-tk-line -translate-x-1/2 rounded-full border",
                      )}
                    >
                      {l.words}
                    </span>
                  );
                })}

                {ctx.map((c) => {
                  const s: Sel = { kind: "ctx", id: c.id };
                  const on = isSel(s);
                  return (
                    <div
                      key={c.key}
                      {...dragProps(c.key, c)}
                      onClick={() => pick(s)}
                      style={{ left: c.x, top: c.y, width: c.w, height: c.h }}
                      className={cx(
                        cardBase,
                        "rounded-card justify-center px-2.5",
                        on
                          ? "border-tk-ink z-20 border-dashed"
                          : "border-tk-line hover:border-tk-line-strong",
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={on}
                        className={cx("rounded-ctl flex items-center gap-2 text-left", FOCUS)}
                      >
                        <span className="text-tk-ink-3 shrink-0">{c.icon}</span>
                        <span className="flex min-w-0 flex-col">
                          <span className="text-ui text-tk-ink leading-[18px] font-medium">
                            {c.title}
                          </span>
                          <span className="text-cap text-tk-ink-3">{c.sub}</span>
                        </span>
                      </button>
                    </div>
                  );
                })}

                {nodes.map((n) => {
                  if (n.kind === "more")
                    return (
                      <button
                        key={n.key}
                        type="button"
                        onClick={() => setAllFor(n.parent!)}
                        style={{ left: n.x, top: n.y, width: n.w, height: n.h }}
                        className={cx(
                          "text-cap text-tk-ink-2 hover:bg-tk-hover rounded-ctl absolute px-3 text-left font-medium",
                          FOCUS,
                        )}
                      >
                        {`Show ${n.more} more from the catalogue`}
                      </button>
                    );
                  if (n.kind === "ghost") {
                    const a = n.assoc!;
                    const s: Sel = { kind: "ghost", parent: n.parent!, dxId: a.dxId };
                    const on = isSel(s);
                    return (
                      <button
                        key={n.key}
                        type="button"
                        data-node={n.key}
                        aria-pressed={on}
                        aria-label={`${a.display}: offered by the catalogue, ${n.rel} ${imp.nameOf(n.parent!)}. Not added.`}
                        onClick={() => setPicked(s)}
                        style={{ left: n.x, top: n.y, width: n.w, height: n.h }}
                        className={cx(
                          "text-ui rounded-card absolute flex items-center gap-1.5 border px-2.5 text-left leading-[18px]",
                          "transition-[border-color,background-color,color] duration-150",
                          EASE,
                          FOCUS,
                          on
                            ? "border-tk-ink bg-tk-surface text-tk-ink z-20 border-dashed"
                            : "border-tk-line bg-tk-surface/60 text-tk-ink-3 hover:bg-tk-surface hover:text-tk-ink-2",
                        )}
                      >
                        <PlusIcon {...ICON} className="size-3.5 shrink-0" />
                        <span className="min-w-0 flex-1">{a.display}</span>
                        {a.mustNotMiss ? (
                          <IC.isolation {...ICON} className="size-3 shrink-0" />
                        ) : null}
                      </button>
                    );
                  }
                  const card = n.card!;
                  const row = card.row;
                  const id = n.key;
                  const lead = row.slot === "leading";
                  const s: Sel = { kind: "dx", id };
                  const on = isSel(s);
                  return (
                    <DxCard
                      key={id}
                      box={n}
                      drag={dragProps(id, n)}
                      className={cardBase}
                      selected={on}
                      accent={lead}
                      icon={
                        lead ? (
                          <StarIcon {...ICON} className="text-tk-accent size-3.5 fill-current" />
                        ) : card.via ? (
                          <CornerDownRightIcon {...ICON} className="size-3.5" />
                        ) : (
                          <IC.note {...ICON} className="size-3.5" />
                        )
                      }
                      title={row.dx.display}
                      says={n.says!}
                      then={n.then!}
                      tests={testsOf(row, d)}
                      tags={[
                        lead ? "Leading" : card.via ? "Linked" : "Co-existing",
                        ...(row.likelihood ? [cap(row.likelihood)] : []),
                      ]}
                      mnm={row.mustNotMiss}
                      evidence={imp.col(id) ? counts(imp.col(id)!) : null}
                      menu={menuFor(id)}
                      onMenu={(a) => onMenu(id, a)}
                      onPick={() => pick(s)}
                      onOpen={() => props.onDetails(id)}
                      plus={on || offersFor === id ? () => setRelate(id) : undefined}
                    />
                  );
                })}

                {loose.map((b) => {
                  const id = b.key;
                  const s: Sel = { kind: "dx", id };
                  return (
                    <DxCard
                      key={id}
                      box={b}
                      drag={dragProps(id, b)}
                      className={cardBase}
                      selected={isSel(s)}
                      accent={false}
                      icon={<CircleHelpIcon {...ICON} className="size-3.5" />}
                      title={b.row.dx.display}
                      says={LOOSE_SAYS}
                      then={LOOSE_THEN}
                      tests={testsOf(b.row, d)}
                      tags={["Differential", ...(b.row.likelihood ? [cap(b.row.likelihood)] : [])]}
                      mnm={b.row.mustNotMiss}
                      evidence={imp.col(id) ? counts(imp.col(id)!) : null}
                      menu={menuFor(id)}
                      onMenu={(a) => onMenu(id, a)}
                      onPick={() => pick(s)}
                      onOpen={() => props.onDetails(id)}
                    />
                  );
                })}

                {roots.length || loose.length ? null : (
                  <div
                    className="absolute flex max-w-72 flex-col gap-1"
                    style={{ left: x0, top: top0 }}
                  >
                    <span className="text-ui text-tk-ink font-semibold">
                      Nothing on the map yet
                    </span>
                    <p className="text-ui text-tk-ink-3 m-0">
                      Add the diagnosis you would treat for now with the plus button, bottom right.
                      Its complications, what it can cause and what goes with it then appear here to
                      link.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* The toolbar floats over the ground, as on any map */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex items-start justify-between gap-2">
            <div className="pointer-events-auto flex items-center gap-2">
              <IconButton
                tone="secondary"
                label={outline ? "Hide the outliner" : "Show the outliner"}
                aria-pressed={outline}
                onClick={() => setOutline((o) => !o)}
                className="bg-tk-surface"
              >
                <PanelLeftIcon {...ICON} className="size-4" />
              </IconButton>
              <span className="border-tk-line bg-tk-surface rounded-ctl text-ui text-tk-ink flex h-8 items-center gap-2 border px-2.5 font-medium max-sm:hidden">
                <MapIcon {...ICON} className="text-tk-ink-3 size-3.5" />
                Diagnosis map
              </span>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <div
                role="group"
                aria-label="View"
                className="border-tk-line bg-tk-surface rounded-ctl flex items-center border p-0.5"
              >
                <IconButton
                  size="s"
                  label="Map view"
                  aria-pressed
                  className="bg-tk-ink text-tk-surface"
                >
                  <MapIcon {...ICON} className="size-3.5" />
                </IconButton>
                <IconButton size="s" label="Working list view" onClick={props.onList}>
                  <ListIcon {...ICON} className="size-3.5" />
                </IconButton>
              </div>
              <Popover
                label="Find on the map"
                align="end"
                trigger={(t) => (
                  <IconButton
                    tone="secondary"
                    label="Find on the map"
                    {...t}
                    className="bg-tk-surface"
                  >
                    <SearchIcon {...ICON} className="size-4" />
                  </IconButton>
                )}
              >
                {(close) => (
                  <div className="w-64 p-1">
                    <Combobox
                      aria-label="Find a card on the map"
                      options={findable}
                      value={null}
                      onChange={(v) => {
                        if (v)
                          setPicked(
                            v.startsWith("ctx:")
                              ? { kind: "ctx", id: v.slice(4) }
                              : { kind: "dx", id: v },
                          );
                        close();
                      }}
                      placeholder="Find a card"
                      empty="Nothing on the map by that name"
                    />
                  </div>
                )}
              </Popover>
              <IconButton
                tone="secondary"
                label="Relate the selected diagnosis to another"
                disabledReason={
                  relateOf ? undefined : "Select a diagnosis of this visit to relate it"
                }
                onClick={() => relateOf && setRelate(relateOf)}
                className="bg-tk-surface"
              >
                <Link2Icon {...ICON} className="size-4" />
              </IconButton>
            </div>
          </div>

          <div className="absolute top-14 right-3 z-30 flex flex-col gap-2 md:top-1/2 md:-translate-y-1/2">
            <IconButton
              tone="secondary"
              label="Zoom in"
              disabledReason={zoom >= ZOOM_MAX ? "As close as the map goes" : undefined}
              onClick={() => step(0.1)}
              className="bg-tk-surface"
            >
              <ZoomInIcon {...ICON} className="size-4" />
            </IconButton>
            <IconButton
              tone="secondary"
              label="Zoom out"
              disabledReason={zoom <= ZOOM_MIN ? "As far out as the map goes" : undefined}
              onClick={() => step(-0.1)}
              className="bg-tk-surface"
            >
              <ZoomOutIcon {...ICON} className="size-4" />
            </IconButton>
            <IconButton
              tone="secondary"
              label="Fit the whole map"
              onClick={fit}
              className="bg-tk-surface"
            >
              <MaximizeIcon {...ICON} className="size-4" />
            </IconButton>
            <IconButton
              tone="secondary"
              label={offersOn ? "Hide the catalogue's offers" : "Show the catalogue's offers"}
              aria-pressed={!offersOn}
              onClick={() => setOffersOn((o) => !o)}
              className="bg-tk-surface"
            >
              {offersOn ? (
                <EyeOffIcon {...ICON} className="size-4" />
              ) : (
                <EyeIcon {...ICON} className="size-4" />
              )}
            </IconButton>
          </div>

          <div className="absolute bottom-3 left-3 z-30">
            <IconButton
              tone="secondary"
              label="Tidy the map: put every card back in its place"
              disabledReason={moved ? undefined : "No card has been moved"}
              onClick={() => setPos({})}
              className="bg-tk-surface"
            >
              <ZapIcon {...ICON} className="size-4" />
            </IconButton>
          </div>
          <button
            type="button"
            aria-label={adding ? "Close add a diagnosis" : "Add a diagnosis"}
            title={adding ? "Close" : "Add a diagnosis"}
            aria-expanded={adding}
            onClick={() => setAdding((o) => !o)}
            className={cx(
              "bg-tk-act text-tk-on-act rounded-ctl absolute right-3 bottom-3 z-30 flex size-9 items-center justify-center",
              FOCUS,
            )}
          >
            {adding ? (
              <XIcon {...ICON} className="size-4" />
            ) : (
              <PlusIcon {...ICON} className="size-4" />
            )}
          </button>
          {/* What is selected, and what can be done with it: a card on the map, not a strip under it */}
          {focus && infoKey !== infoShut && !adding ? (
            <div
              role="region"
              aria-label="The selected card"
              aria-live="polite"
              className="border-tk-line bg-tk-surface rounded-card shadow-tk-float absolute inset-x-3 bottom-14 z-30 flex max-h-[45%] items-start gap-2 overflow-y-auto border py-3 pr-2 pl-4 md:inset-x-16 md:bottom-3"
            >
              <div className="min-w-0 flex-1">
                <Inspector {...props} sel={focus} onRelate={setRelate} />
              </div>
              <IconButton
                size="s"
                label="Hide this until another card is selected"
                onClick={() => setInfoShut(infoKey)}
              >
                <XIcon {...ICON} className="size-3.5" />
              </IconButton>
            </div>
          ) : null}
          {adding ? (
            <div
              role="dialog"
              aria-label="Add a diagnosis"
              onKeyDown={(e) => {
                if (e.key === "Escape") setAdding(false);
              }}
              className="border-tk-line bg-tk-surface rounded-card shadow-tk-float absolute top-14 right-3 z-40 flex w-96 max-w-[calc(100%-1.5rem)] flex-col gap-2 border p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-ui text-tk-ink font-semibold">Add a diagnosis</span>
                <IconButton size="s" label="Close" onClick={() => setAdding(false)}>
                  <XIcon {...ICON} className="size-3.5" />
                </IconButton>
              </div>
              {props.addPanel}
            </div>
          ) : null}
        </div>
      </div>

      <p className="border-tk-line text-cap text-tk-ink-3 m-0 flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-4 py-2">
        <Key tone="link" words="Linked in the record: read along the arrow" />
        <Key tone="risk" words="Risk factor on record (derived)" />
        <Key tone="offer" words="A catalogue offer, not yet added" />
        <span className="inline-flex items-center gap-1">
          <IC.isolation {...ICON} className="size-3" />
          Must not miss
        </span>
        <span className={NUM}>{`${Math.round(zoom * 100)}%`}</span>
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

function Key({ tone, words }: { tone: Line["tone"]; words: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg
        aria-hidden
        width="22"
        height="6"
        className={tone === "link" ? "text-tk-ink" : "text-tk-ink-4"}
      >
        <path
          d="M 1 3 H 21"
          stroke="currentColor"
          strokeWidth={tone === "link" ? 1.75 : 1.25}
          strokeLinecap="round"
          strokeDasharray={tone === "link" ? "5 4" : tone === "risk" ? "1.5 4" : undefined}
        />
      </svg>
      {words}
    </span>
  );
}

/* ─── A diagnosis card ─────────────────────────────────────────────── */

function DxCard({
  box,
  drag,
  className,
  selected,
  accent,
  icon,
  title,
  says,
  then,
  tests,
  tags,
  mnm,
  evidence,
  menu,
  onMenu,
  onPick,
  onOpen,
  plus,
}: {
  box: Box;
  drag: object;
  className: string;
  selected: boolean;
  accent: boolean;
  icon: ReactNode;
  title: string;
  says: string;
  then: string;
  tests: { planned: number; all: number } | null;
  tags: string[];
  mnm: boolean;
  evidence: { for: number; against: number } | null;
  menu: MenuItem[];
  onMenu: (id: string) => void;
  onPick: () => void;
  onOpen: () => void;
  /** The round plus on its edge: relate it to another. Only on the selected card. */
  plus?: () => void;
}) {
  return (
    <div
      {...drag}
      onClick={onPick}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest('[aria-haspopup],[role="dialog"],[data-nodrag]'))
          onOpen();
      }}
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
      className={cx(
        className,
        "rounded-card",
        accent ? "bg-tk-accent-tint" : null,
        selected
          ? "border-tk-ink z-20 border-dashed"
          : accent
            ? "border-tk-accent-line"
            : "border-tk-line hover:border-tk-line-strong",
      )}
    >
      {/* What it is on this visit, before its name */}
      <div className="mt-1.5 flex h-7 items-center gap-1.5 pr-1 pl-3">
        <span
          className={cx(
            "text-cap inline-flex items-center gap-1 font-semibold tracking-wide uppercase",
            accent ? "text-tk-accent" : "text-tk-ink-3",
          )}
        >
          {icon}
          {tags[0]}
        </span>
        {tags[1] ? <span className="text-cap text-tk-ink-3">{`· ${tags[1]}`}</span> : null}
        {mnm ? (
          <span title="Must not miss" className="text-tk-ink-2 inline-flex">
            <IC.isolation {...ICON} className="size-3.5" />
            <span className="sr-only">Must not miss</span>
          </span>
        ) : null}
        <span className="ml-auto inline-flex">
          <Menu label={`Actions for ${title}`} items={menu} onSelect={onMenu} />
        </span>
      </div>
      <div className="flex flex-col px-3">
        <button
          type="button"
          aria-pressed={selected}
          className={cx(
            "text-ui text-tk-ink rounded-ctl cursor-grab text-left leading-5 font-semibold",
            FOCUS,
          )}
        >
          {title}
        </button>
        {says ? <p className="text-cap text-tk-ink-2 m-0 leading-4">{says}</p> : null}
        <p className="text-cap text-tk-ink-3 m-0 leading-4">{then}</p>
      </div>
      {/* The case for it at a glance: findings marked, and its deciding tests */}
      <dl
        className={cx(
          "m-0 mt-auto grid grid-cols-[1fr_1fr_1.5fr] border-t",
          accent ? "border-tk-accent-line" : "border-tk-line",
        )}
      >
        {[
          { v: String(evidence?.for ?? 0), l: "for" },
          { v: String(evidence?.against ?? 0), l: "against" },
          tests
            ? { v: `${tests.planned} of ${tests.all}`, l: "tests in plan" }
            : { v: "None", l: "tests listed" },
        ].map((c) => (
          <div
            key={c.l}
            className={cx(
              "flex flex-col border-l px-3 py-1.5 first:border-l-0",
              accent ? "border-tk-accent-line" : "border-tk-line",
            )}
          >
            <dd className={cx("text-ui text-tk-ink m-0 leading-[18px] font-semibold", NUM)}>
              {c.v}
            </dd>
            <dt className="text-cap text-tk-ink-3 leading-4">{c.l}</dt>
          </div>
        ))}
      </dl>
      {plus ? (
        <button
          type="button"
          data-nodrag
          aria-label={`Relate ${title} to another diagnosis`}
          title="Relate to…"
          onClick={(e) => {
            e.stopPropagation();
            plus();
          }}
          className={cx(
            "bg-tk-ink text-tk-surface absolute top-[78%] -right-3 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full",
            FOCUS,
          )}
        >
          <PlusIcon {...ICON} className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/* ─── The outliner ─────────────────────────────────────────────────── */

function Outliner({
  x,
  ctx,
  focus,
  offers,
  onPick,
  onDetails,
  onClose,
}: {
  x: Derived;
  ctx: Ctx[];
  focus: Sel | null;
  offers: (id: string) => Association[];
  onPick: (s: Sel) => void;
  onDetails: (id: string) => void;
  onClose: () => void;
}) {
  const imp = x.imp;
  const pl = imp.places;
  const [shut, setShut] = useState<ReadonlySet<string>>(new Set());
  const [withOffers, setWithOffers] = useState(false);
  const [mnmOnly, setMnmOnly] = useState(false);
  const on = (s: Sel) => !!focus && selKey(focus) === selKey(s) && focus.kind === s.kind;
  const toggle = (id: string) =>
    setShut((o) => {
      const next = new Set(o);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rows = (card: Card, depth: number): ReactNode[] => {
    const id = card.row.dx.logicalId;
    const mine = withOffers ? offers(id).filter((a) => !mnmOnly || a.mustNotMiss) : [];
    const open = !shut.has(id);
    const shown = !mnmOnly || card.row.mustNotMiss;
    const deeper = mnmOnly ? depth : depth + 1;
    const s: Sel = { kind: "dx", id };
    return [
      shown ? (
        <OutRow
          key={id}
          depth={depth}
          icon={
            card.row.slot === "leading" ? (
              <StarIcon {...ICON} className="text-tk-accent size-3.5 fill-current" />
            ) : card.via ? (
              <CornerDownRightIcon {...ICON} className="size-3.5" />
            ) : (
              <IC.note {...ICON} className="size-3.5" />
            )
          }
          title={card.row.dx.display}
          hint={card.via ? relWord(card.via) : undefined}
          mnm={card.row.mustNotMiss}
          selected={on(s)}
          caret={
            card.children.length || mine.length
              ? { open, toggle: () => toggle(id), of: card.row.dx.display }
              : undefined
          }
          onClick={() => onPick(s)}
          onOpen={() => onDetails(id)}
        />
      ) : null,
      ...(open || !shown
        ? [
            ...card.children.flatMap((c) => rows(c, deeper)),
            ...mine.map((a) => {
              const g: Sel = { kind: "ghost", parent: id, dxId: a.dxId };
              return (
                <OutRow
                  key={`${id}:${a.dxId}`}
                  depth={deeper}
                  faded
                  icon={<PlusIcon {...ICON} className="size-3.5" />}
                  title={a.display}
                  hint="offered"
                  mnm={a.mustNotMiss}
                  selected={on(g)}
                  onClick={() => onPick(g)}
                />
              );
            }),
          ]
        : []),
    ];
  };

  const leading = pl.leading ? rows(pl.leading, 0).filter(Boolean) : [];
  const also = pl.coexisting.flatMap((c) => rows(c, 0)).filter(Boolean);
  const diff = imp.board.differential.filter((r) => !mnmOnly || r.mustNotMiss);
  const empty = !leading.length && !also.length && !diff.length;

  return (
    <aside
      aria-label="Outliner"
      className="border-tk-line bg-tk-surface flex shrink-0 flex-col max-md:max-h-60 max-md:border-b md:w-64 md:border-r"
    >
      <div className="flex items-center justify-between gap-2 px-3 pt-3">
        <span className="text-ui text-tk-ink font-semibold">Outliner</span>
        <IconButton size="s" label="Close the outliner" onClick={onClose}>
          <XIcon {...ICON} className="size-3.5" />
        </IconButton>
      </div>
      <div
        role="group"
        aria-label="Show in the outliner"
        className="flex flex-wrap gap-1.5 px-3 pt-2"
      >
        <Chip selected={mnmOnly} onClick={() => setMnmOnly((v) => !v)}>
          Must not miss
        </Chip>
        <Chip selected={withOffers} onClick={() => setWithOffers((v) => !v)}>
          Catalogue offers
        </Chip>
      </div>
      <p className="text-cap text-tk-ink-3 m-0 flex items-center gap-1.5 px-3 pt-2.5">
        <MousePointer2Icon {...ICON} className="size-3 shrink-0" />
        Click to select a card, double-click to open it
      </p>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 py-3">
        {leading.length ? <OutGroup title="Leading">{leading}</OutGroup> : null}
        {also.length ? <OutGroup title="Also this visit">{also}</OutGroup> : null}
        {diff.length ? (
          <OutGroup title="Differential">
            {diff.map((r) => {
              const s: Sel = { kind: "dx", id: r.dx.logicalId };
              return (
                <OutRow
                  key={r.dx.logicalId}
                  depth={0}
                  icon={<CircleHelpIcon {...ICON} className="size-3.5" />}
                  title={r.dx.display}
                  hint={r.likelihood ?? undefined}
                  mnm={r.mustNotMiss}
                  selected={on(s)}
                  onClick={() => onPick(s)}
                  onOpen={() => onDetails(r.dx.logicalId)}
                />
              );
            })}
          </OutGroup>
        ) : null}
        {empty ? (
          <p className="text-ui text-tk-ink-3 m-0 px-1.5">
            {mnmOnly ? "No must-not-miss diagnosis on the visit." : "Nothing on the visit yet."}
          </p>
        ) : null}
        {mnmOnly ? null : (
          <OutGroup title="In this patient">
            {ctx.map((c) => {
              const s: Sel = { kind: "ctx", id: c.id };
              return (
                <OutRow
                  key={c.key}
                  depth={0}
                  icon={c.icon}
                  title={c.title}
                  selected={on(s)}
                  onClick={() => onPick(s)}
                />
              );
            })}
          </OutGroup>
        )}
      </div>
    </aside>
  );
}

function OutGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-cap text-tk-ink-3 px-1.5 pb-0.5 font-semibold tracking-wide uppercase">
        {title}
      </span>
      {children}
    </div>
  );
}

function OutRow({
  depth,
  icon,
  title,
  hint,
  mnm,
  faded,
  selected,
  caret,
  onClick,
  onOpen,
}: {
  depth: number;
  icon: ReactNode;
  title: string;
  hint?: string;
  mnm?: boolean;
  faded?: boolean;
  selected: boolean;
  caret?: { open: boolean; toggle: () => void; of: string };
  onClick: () => void;
  onOpen?: () => void;
}) {
  return (
    <div className="flex items-center" style={{ paddingLeft: depth * 14 }}>
      {caret ? (
        <button
          type="button"
          aria-expanded={caret.open}
          aria-label={`${caret.open ? "Collapse" : "Expand"} ${caret.of}`}
          onClick={caret.toggle}
          className={cx(
            "text-tk-ink-3 hover:bg-tk-hover rounded-ctl flex size-5 shrink-0 items-center justify-center",
            FOCUS,
          )}
        >
          {caret.open ? (
            <ChevronDownIcon {...ICON} className="size-3" />
          ) : (
            <ChevronRightIcon {...ICON} className="size-3" />
          )}
        </button>
      ) : (
        <span aria-hidden className="size-5 shrink-0" />
      )}
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        onDoubleClick={onOpen}
        className={cx(
          "rounded-ctl text-ui hover:bg-tk-hover flex min-h-8 min-w-0 flex-1 items-center gap-2 px-1.5 text-left",
          "aria-pressed:bg-tk-accent-tint",
          faded ? "text-tk-ink-3" : "text-tk-ink",
          FOCUS,
        )}
      >
        <span className="text-tk-ink-3 shrink-0">{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col py-1 leading-[18px]">
          {title}
          {hint ? <span className="text-cap text-tk-ink-3">{hint}</span> : null}
        </span>
        {mnm ? <IC.isolation {...ICON} className="text-tk-ink-3 size-3 shrink-0" /> : null}
      </button>
    </div>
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

  if (sel.kind === "link") {
    const e = imp.edges.find((z) => z.id === sel.id);
    if (!e) return null;
    const child = imp.nameOf(e.conditionId);
    const parent = imp.nameOf(e.relatedConditionId);
    const listed =
      !!d.rel.find((l) => l.id === e.id)?.ref ||
      !!imp.catalogued(e.conditionId, e.relatedConditionId);
    return (
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-ui text-tk-ink font-semibold">Why these are connected</span>
            <Tag>{listed ? "Listed in the signed catalogue" : "Your own link"}</Tag>
          </span>
          <p className="text-ui text-tk-ink-2 m-0">
            {`You linked them: “${child}, ${relWord(e)} ${parent.toLowerCase()}”. It is written that way in the note and kept in the record.`}
            {listed ? "" : " This pair is not in the signed catalogue."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="s" onClick={() => on.onUnlink(e.id)}>
            Unlink
          </Button>
          <Button size="s" tone="ghost" onClick={() => on.onDetails(e.conditionId)}>
            Details
          </Button>
        </div>
      </div>
    );
  }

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
          <TestsRow d={d} x={x} row={diff} onTest={on.onTest} />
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
              ? `The signed catalogue lists ${n} ${n === 1 ? "diagnosis" : "diagnoses"} that can be linked under it: the faded cards.`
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
      <TestsRow d={d} x={x} row={row} onTest={on.onTest} />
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

/* ─── The tests that would decide it, added to the plan from the board ─── */

function TestsRow({
  d,
  x,
  row,
  onTest,
}: {
  d: Draft;
  x: Derived;
  row: BoardRow;
  onTest: (test: string, on: boolean) => void;
}) {
  const tests = row.profile?.tests_to_decide ?? [];
  if (!tests.length) return null;
  const planned = tests.filter((t) => d.tests.includes(t)).length;
  const off = tests.filter((t) => !TEST_NAME[t]);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-cap text-tk-ink-3">
        {`Tests that would help decide it · ${planned} of ${tests.length} in the plan. Select one to add it.`}
      </span>
      <div
        role="group"
        aria-label={`Tests for ${row.dx.display}`}
        className="flex flex-wrap gap-1.5"
      >
        {tests
          .filter((t) => TEST_NAME[t])
          .map((t) => {
            const inPlan = d.tests.includes(t);
            const ordered = !!d.orders[t];
            return (
              <Chip
                key={t}
                selected={inPlan}
                disabledReason={ordered ? "Already requested: change it in the plan" : undefined}
                onClick={() => {
                  if (!ordered) onTest(t, !inPlan);
                }}
              >
                {x.imp.testName(t)}
                {ordered ? " · requested" : ""}
              </Chip>
            );
          })}
      </div>
      {off.length ? (
        <span className="text-cap text-tk-ink-3">
          {`Not on this hospital’s test menu: ${off.map(x.imp.testName).join(", ")}.`}
        </span>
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
