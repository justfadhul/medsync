/**
 * The frame of The Tether Labs Manual: the chapter shape, a small text format for the chapters (headings, steps,
 * tables, callouts and figure slots), the figure frame, the live lab figure (the desk's own pages and parts over
 * the demo seed, each in its own page state), the callouts and the diagram primitives. Nothing here is clinical.
 */
import type { Ask, LabDesk, LabState, Page, Role } from "./lab-data";
import type { Hue } from "@/components/tether-kit";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import {
  BanIcon,
  CircleHelpIcon,
  FlaskConicalIcon,
  HammerIcon,
  HourglassIcon,
  LightbulbIcon,
  PlayIcon,
  ShieldAlertIcon,
} from "lucide-react";

import { Button, cx, ICON, NUM, PLACE } from "@/components/tether-kit";
import { LookContext } from "./desk-frame";
import { BenchDialogs } from "./lab-bench";
import { LabContext, ROLE_NAME } from "./lab-data";
import { DowntimeDialogs } from "./lab-downtime";
import { EquipmentDialogs } from "./lab-equipment";
import { LiveNote } from "./lab-manual-print";
import { MenuDialogs } from "./lab-menu";
import { MicroDialogs } from "./lab-micro-dialogs";
import { OrdersDialogs } from "./lab-orders-dialogs";
import { QualityDialogs } from "./lab-quality";
import { ReportDialogs } from "./lab-report";
import { RequestDialogs } from "./lab-request";
import { ScheduleDialogs } from "./lab-schedule-dialogs";
import { seed } from "./lab-seed";
import { SendoutDialogs } from "./lab-sendouts";
import { SetupDialogs } from "./lab-setup";
import { StockDialogs } from "./lab-stock";
import { StorageDialogs } from "./lab-storage-dialogs";
import { TransfusionDialogs } from "./lab-transfusion";

/* ─── Chapters ────────────────────────────────────────────────────────────────────────────────────── */

export interface FigDef {
  caption: string;
  /** What the figure is: a live desk page or part, a diagram, or a table read from the desk's own data. */
  kind: "page" | "part" | "diagram" | "table";
  render: () => ReactNode;
}
export interface Chapter {
  id: string;
  /** "1", "17", or "A" for an appendix. */
  n: string;
  title: string;
  part: string;
  /** Being built: the page is being finished now; the chapter is a framework. */
  being?: boolean;
  body: string;
  figs?: Record<string, FigDef>;
  /** Blocks without a figure frame (`::x key`). */
  blocks?: Record<string, () => ReactNode>;
}

/* ─── The text format ─────────────────────────────────────────────────────────────────────────────── */

export type CallKind = "rule" | "why" | "safety" | "sample" | "owner" | "tip" | "built";
export type Block =
  | { t: "h2" | "h3"; id: string; text: string }
  | { t: "p"; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "call"; kind: CallKind; text: string[] }
  | { t: "fig"; key: string; no: number }
  | { t: "x"; key: string };

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const CALL_KEYS: Record<string, CallKind> = {
  rule: "rule",
  why: "why",
  safety: "safety",
  sample: "sample",
  owner: "owner",
  tip: "tip",
  built: "built",
};
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

/**
 * Reads a chapter's text. `## Heading {#id}` and `### Sub`; a blank line ends a paragraph; `- ` bullets; `1. `
 * steps; `| a | b |` tables (first row the head); `> rule: …` callouts (also why, safety, sample, owner, tip,
 * built), continued by further `> ` lines; `::fig key` a numbered figure; `::x key` a block without a frame.
 */
export function parse(body: string, prefix: string): Block[] {
  const out: Block[] = [];
  const lines = body.replace(/\r/g, "").split("\n");
  let fig = 0;
  let i = 0;
  const used = new Set<string>();
  const idOf = (text: string, given?: string) => {
    let id = `${prefix}-${given ?? slug(text)}`;
    while (used.has(id)) id += "-x";
    used.add(id);
    return id;
  };
  while (i < lines.length) {
    const line = lines[i]!;
    const tr = line.trim();
    if (!tr) {
      i += 1;
      continue;
    }
    const h = /^(#{2,3})\s+(.*?)(?:\s*\{#([a-z0-9-]+)\})?$/.exec(tr);
    if (h) {
      out.push({ t: h[1] === "##" ? "h2" : "h3", id: idOf(h[2]!, h[3]), text: h[2]! });
      i += 1;
      continue;
    }
    const f = /^::(fig|x)\s+([\w-]+)$/.exec(tr);
    if (f) {
      if (f[1] === "fig") out.push({ t: "fig", key: f[2]!, no: ++fig });
      else out.push({ t: "x", key: f[2]! });
      i += 1;
      continue;
    }
    if (tr.startsWith(">")) {
      const m = /^>\s*(\w+):\s*(.*)$/.exec(tr);
      const kind = (m && CALL_KEYS[m[1]!.toLowerCase()]) || "tip";
      const text: string[] = [m ? m[2]! : tr.replace(/^>\s*/, "")];
      i += 1;
      while (i < lines.length && lines[i]!.trim().startsWith(">")) {
        text.push(lines[i]!.trim().replace(/^>\s?/, ""));
        i += 1;
      }
      out.push({ t: "call", kind, text: text.filter((x) => x.trim()) });
      continue;
    }
    if (tr.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        const r = lines[i]!.trim();
        if (!/^\|[\s:|-]+\|$/.test(r)) rows.push(cells(r));
        i += 1;
      }
      out.push({ t: "table", head: rows[0] ?? [], rows: rows.slice(1) });
      continue;
    }
    const isUl = (x: string) => /^- /.test(x.trim());
    const isOl = (x: string) => /^\d+\.\s/.test(x.trim());
    if (isUl(tr) || isOl(tr)) {
      const ol = isOl(tr);
      const items: string[] = [];
      while (i < lines.length && lines[i]!.trim() && (ol ? isOl(lines[i]!) : isUl(lines[i]!))) {
        let item = lines[i]!.trim().replace(ol ? /^\d+\.\s+/ : /^- /, "");
        i += 1;
        while (
          i < lines.length &&
          /^\s{2,}\S/.test(lines[i]!) &&
          !isUl(lines[i]!) &&
          !isOl(lines[i]!)
        ) {
          item += ` ${lines[i]!.trim()}`;
          i += 1;
        }
        items.push(item);
      }
      out.push({ t: ol ? "ol" : "ul", items });
      continue;
    }
    const para: string[] = [tr];
    i += 1;
    while (i < lines.length) {
      const n = lines[i]!.trim();
      if (
        !n ||
        n.startsWith("#") ||
        n.startsWith(">") ||
        n.startsWith("|") ||
        n.startsWith("::") ||
        isUl(n) ||
        isOl(n)
      )
        break;
      para.push(n);
      i += 1;
    }
    out.push({ t: "p", text: para.join(" ") });
  }
  return out;
}

/** **bold**, `code`, and [words](#anchor). */
export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((#[\w-]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<strong key={k++}>{m[1]}</strong>);
    else if (m[2])
      parts.push(
        <code
          key={k++}
          className="font-tk-mono bg-tk-sunk rounded-mark text-cap px-1 py-px [overflow-wrap:anywhere]"
        >
          {m[2]}
        </code>,
      );
    else
      parts.push(
        <a key={k++} href={m[4]} className="text-tk-accent underline underline-offset-2">
          {m[3]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/* ─── Callouts ────────────────────────────────────────────────────────────────────────────────────── */

export const CALL: Record<CallKind, { word: string; icon: LucideIcon }> = {
  rule: { word: "Rule", icon: BanIcon },
  why: { word: "Why", icon: CircleHelpIcon },
  safety: { word: "Safety", icon: ShieldAlertIcon },
  sample: { word: "Sample, not CSO-signed", icon: FlaskConicalIcon },
  owner: { word: "Owner decision pending", icon: HourglassIcon },
  tip: { word: "Tip", icon: LightbulbIcon },
  built: { word: "Being built", icon: HammerIcon },
};

export function Callout({ kind, children }: { kind: CallKind; children: ReactNode }) {
  const c = CALL[kind];
  const I = c.icon;
  return (
    <aside
      aria-label={c.word}
      className={cx(
        "rounded-card flex max-w-[70ch] flex-col gap-1 border px-3 py-2.5 print:break-inside-avoid",
        kind === "safety" || kind === "rule"
          ? "border-tk-line-strong bg-tk-surface"
          : "border-tk-line bg-tk-sunk",
      )}
    >
      <span className="text-cap text-tk-ink flex items-center gap-1.5 font-semibold">
        <I {...ICON} className="size-3.5 shrink-0" />
        {c.word}
      </span>
      <div className="text-body text-tk-ink-2 flex flex-col gap-1.5">{children}</div>
    </aside>
  );
}

/* ─── Figures ─────────────────────────────────────────────────────────────────────────────────────── */

const KIND_WORD: Record<FigDef["kind"], string> = {
  page: "Live desk page · invented demo data",
  part: "Live desk part · invented demo data",
  diagram: "Diagram",
  table: "Read from the desk's own tables",
};

/** Renders its children once it comes near the screen (and for print), so the book opens fast. */
function Lazy({ children, eager }: { children: ReactNode; eager: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(eager);
  useEffect(() => {
    if (on) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) setOn(true);
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(el);
    const all = () => setOn(true);
    window.addEventListener("beforeprint", all);
    window.addEventListener("tk-manual-all", all);
    return () => {
      io.disconnect();
      window.removeEventListener("beforeprint", all);
      window.removeEventListener("tk-manual-all", all);
    };
  }, [on]);
  return (
    <div ref={ref} className={on ? undefined : "bg-tk-sunk rounded-card min-h-40"}>
      {on ? children : null}
    </div>
  );
}

export function Figure({
  chapter,
  no,
  def,
  id,
}: {
  chapter: string;
  no: number;
  def: FigDef;
  id: string;
}) {
  return (
    <figure
      id={id}
      data-fig={def.kind}
      className="border-tk-line bg-tk-surface rounded-panel m-0 flex min-w-0 scroll-mt-16 flex-col overflow-hidden border print:break-inside-avoid"
    >
      <div className="border-tk-line text-cap text-tk-ink-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b px-3 py-1.5">
        <span className={cx("text-tk-ink font-semibold", NUM)}>
          Figure {chapter}.{no}
        </span>
        <span>{KIND_WORD[def.kind]}</span>
      </div>
      <div data-bk="figbody" className="min-w-0 p-3">
        <Lazy eager={def.kind === "diagram" || def.kind === "table"}>{def.render()}</Lazy>
        {/* Filled by the print edition: the figure cut into page-high still slices. */}
        <div data-bk="slices" />
      </div>
      <figcaption className="border-tk-line text-ui text-tk-ink-2 border-t px-3 py-2">
        <span className="text-tk-ink font-semibold">
          Figure {chapter}.{no}.{" "}
        </span>
        <Inline text={def.caption} />
      </figcaption>
    </figure>
  );
}

/* ─── The live lab figure ─────────────────────────────────────────────────────────────────────────── */

/** Every dialog group the desk has, mounted only while one is open. */
function AllDialogs() {
  return (
    <>
      <BenchDialogs />
      <SendoutDialogs />
      <DowntimeDialogs />
      <QualityDialogs />
      <EquipmentDialogs />
      <StockDialogs />
      <SetupDialogs />
      <MenuDialogs />
      <ReportDialogs />
      <TransfusionDialogs />
      <MicroDialogs />
      <OrdersDialogs />
      <RequestDialogs />
      <ScheduleDialogs />
      <StorageDialogs />
    </>
  );
}

export interface LiveAct {
  label: string;
  /** A dialog to open, or a view of the figure's page to switch to (a culture card opens this way). */
  ask?: Ask;
  view?: string;
}

/**
 * A desk page or part with its own copy of the demo seed: it can be clicked, its tabs switch, and its dialogs
 * open for real. What it would do elsewhere in the desk is said in a line under it, not done.
 */
export function LabFigure({
  page,
  view,
  role = "tech",
  prep,
  hue = "sky",
  live,
  scroll,
  children,
}: {
  page?: Page;
  view?: string;
  role?: Role;
  prep?: (d: LabState) => void;
  hue?: Hue;
  live?: readonly LiveAct[];
  /** A whole page: held to a height with its own scroll on screen, full length in print. */
  scroll?: boolean;
  children: ReactNode;
}) {
  const [s, setS] = useState<LabState>(() => {
    const d = seed(role);
    prep?.(d);
    return d;
  });
  const [views, setViews] = useState<Partial<Record<Page, string>>>(() =>
    page && view ? { [page]: view } : {},
  );
  const [ask, setAsk] = useState<Ask>(null);
  const [said, setSaid] = useState("");
  const desk: LabDesk = {
    s,
    mut: (fn) =>
      setS((prev) => {
        const d = structuredClone(prev);
        fn(d);
        return d;
      }),
    say: setSaid,
    go: (p, v) => {
      if (v) setViews((x) => ({ ...x, [p]: v }));
      if (page && p !== page) setSaid(`In the desk this opens the ${PAGE_WORD[p]} page.`);
    },
    view: (p, first) => views[p] ?? first,
    setView: (p, v) => setViews((x) => ({ ...x, [p]: v })),
    ask,
    setAsk,
    role: s.role,
    me: ROLE_NAME[s.role],
    lead: s.role === "lead",
  };
  return (
    <LabContext.Provider value={desk}>
      <LookContext.Provider value="attio">
        <div className="flex min-w-0 flex-col gap-2">
          {live?.length ? (
            <div data-bk="chrome" className="flex flex-wrap items-center gap-1.5 print:hidden">
              {live.map((a) => (
                <Button
                  key={a.label}
                  size="s"
                  icon={<PlayIcon {...ICON} className="size-3" />}
                  onClick={() => {
                    if (a.view && page) setViews((x) => ({ ...x, [page]: a.view }));
                    if (a.ask) setAsk(a.ask);
                  }}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          ) : null}
          {live?.length ? <LiveNote labels={live.map((a) => a.label)} /> : null}
          <div
            data-bk={scroll ? "scroll" : undefined}
            className={cx(
              "@container flex min-w-0 flex-col gap-4",
              PLACE[hue],
              scroll &&
                "border-tk-line rounded-card max-h-[40rem] overflow-y-auto border p-3 print:max-h-none print:overflow-visible",
            )}
          >
            {children}
          </div>
          <p
            data-bk={said ? undefined : "chrome"}
            aria-live="polite"
            className={cx("text-cap text-tk-ink-3 m-0 min-h-4", !said && "print:hidden")}
          >
            {said ? `The desk says: ${said}` : ""}
          </p>
        </div>
        {ask ? <AllDialogs /> : null}
      </LookContext.Provider>
    </LabContext.Provider>
  );
}

export const PAGE_WORD: Record<Page, string> = {
  today: "Today",
  needs: "Needs you",
  orders: "Ward orders",
  bench: "Bench",
  results: "Results",
  criticals: "Criticals",
  micro: "Microbiology",
  sendouts: "Send-outs",
  downtime: "Downtime",
  transfusion: "Blood transfusion",
  quality: "Quality",
  equipment: "Equipment",
  stock: "Reagents and stock",
  register: "Register",
  reports: "Reports",
  hmis: "HMIS 105",
  audit: "Audit trail",
  setup: "Set-up",
  menu: "Test menu",
  schedule: "Schedule",
  storage: "Sample storage",
};

/* ─── Tables read from the desk ───────────────────────────────────────────────────────────────────── */

export function DataRows({
  label,
  head,
  rows,
}: {
  label: string;
  head: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table aria-label={label} className="text-ui w-full border-collapse">
        <thead>
          <tr className="border-tk-line border-b">
            {head.map((h) => (
              <th
                key={h}
                scope="col"
                className="text-cap text-tk-ink-3 px-2 py-1.5 text-left align-bottom font-medium"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td
                  key={j}
                  className={cx(
                    "text-tk-ink-2 px-2 py-1.5 align-top [overflow-wrap:anywhere]",
                    j === 0 && "text-tk-ink",
                    NUM,
                  )}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Diagrams ────────────────────────────────────────────────────────────────────────────────────── */

/** An SVG drawn in currentColor, scaled by its viewBox; arrowheads are its own marker. */
export function Svg({
  w,
  h,
  label,
  children,
}: {
  w: number;
  h: number;
  label: string;
  children: (arrow: string) => ReactNode;
}) {
  const id = `ar${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={label}
      className="text-tk-ink h-auto w-full"
      style={{ maxWidth: w }}
    >
      <defs>
        <marker
          id={id}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
        </marker>
      </defs>
      {children(`url(#${id})`)}
    </svg>
  );
}

/** A labelled box: a title line and up to two quieter lines under it. */
export function Node({
  x,
  y,
  w,
  h = 44,
  title,
  sub,
  strong,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  title: string;
  sub?: string | string[];
  strong?: boolean;
}) {
  const subs = sub === undefined ? [] : Array.isArray(sub) ? sub : [sub];
  const top = y + h / 2 - (subs.length * 13) / 2 + 4;
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={6}
        className={cx("fill-tk-surface", strong ? "stroke-tk-ink" : "stroke-tk-line-strong")}
        strokeWidth={strong ? 1.5 : 1}
      />
      <text
        x={x + w / 2}
        y={top}
        textAnchor="middle"
        className="fill-current"
        style={{ fontSize: 12, fontWeight: 600 }}
      >
        {title}
      </text>
      {subs.map((t, i) => (
        <text
          key={t}
          x={x + w / 2}
          y={top + 14 + i * 13}
          textAnchor="middle"
          className="fill-tk-ink-3"
          style={{ fontSize: 10.5 }}
        >
          {t}
        </text>
      ))}
    </g>
  );
}

/** A line with an arrowhead and an optional label at its middle. */
export function Arrow({
  d,
  marker,
  label,
  lx,
  ly,
  dash,
}: {
  d: string;
  marker: string;
  label?: string;
  lx?: number;
  ly?: number;
  dash?: boolean;
}) {
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.25}
        markerEnd={marker}
        strokeDasharray={dash ? "4 3" : undefined}
        className="text-tk-ink-2"
      />
      {label && lx !== undefined && ly !== undefined ? (
        <text
          x={lx}
          y={ly}
          textAnchor="middle"
          className="fill-tk-ink-3"
          style={{ fontSize: 10.5 }}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** Words placed freely on a diagram. */
export function Label({
  x,
  y,
  children,
  anchor = "middle",
  quiet,
  bold,
}: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  quiet?: boolean;
  bold?: boolean;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      className={quiet ? "fill-tk-ink-3" : "fill-current"}
      style={{ fontSize: quiet ? 10.5 : 12, fontWeight: bold ? 600 : 400 }}
    >
      {children}
    </text>
  );
}
