"use client";

/**
 * The downtime paper forms as printed sheets: black on white, write-in boxes, tick boxes and signature lines, the
 * form's head on every sheet. Each form is built as rows of known height in millimetres and packed onto A4 or A5
 * sheets here (a table that runs on repeats its head on the next sheet), so the preview in lab-print.tsx and the
 * printer cut the sheets in the same places.
 *
 * Every unit, decimal, range, critical limit, QC target and temperature band is read from the desk's data as it
 * stands; where the desk has none, the sheet says so and leaves a box to write in.
 */
import type { LabState, Part, Spec, Test } from "./lab-data";
import type { Bench, Metrics } from "./lab-downtime-forms-data";
import type { CSSProperties, ReactNode } from "react";

import { alertResult, analyser, HOSPITAL, NOW, PTS, REJECT_WORD, test, TESTS } from "./lab-data";
import {
  BENCH_WORD,
  labNo,
  linesOf,
  onBench,
  openCriticals,
  openCultures,
  tempUnits,
  waiting,
} from "./lab-downtime-forms-data";
import { critWord, groupWord, limitsWord } from "./lab-menu-ranges";
import { GRAM_FINDINGS, GROWTH_WORD, SPEC_WORD } from "./lab-micro-data";
import { CRITERIA } from "./lab-orders-data";
import { benchSet, benchSigned, critFor, rangeFor } from "./lab-ranges";
import { keyOf, partsOf } from "./lab-readout";
import { RULE_WORD } from "./lab-westgard";

/* ─── Paper primitives ────────────────────────────────────────────────────────────────────────────── */

const INK = "var(--tk-ink)";
const RULE = `0.25mm solid ${INK}`;
const GAP = 2;
export const BRAND = "Tether Labs · downtime form";

/** A tick box, sized to the text around it. */
export function Tick({ children }: { children?: ReactNode }) {
  return (
    <span style={{ whiteSpace: "nowrap", marginRight: "0.35em" }}>
      <span
        aria-hidden
        style={{
          display: "inline-block",
          width: "0.95em",
          height: "0.95em",
          border: RULE,
          verticalAlign: "-0.15em",
          marginRight: "0.2em",
        }}
      />
      {children}
    </span>
  );
}

/** A labelled write-in line: the label small, the line long enough to write on. */
function WriteIn({ label, value, grow }: { label: string; value?: string; grow?: boolean }) {
  return (
    <span
      style={{ display: "flex", alignItems: "flex-end", gap: "1mm", flex: grow ? 1 : undefined }}
    >
      <span style={{ fontSize: "0.78em", whiteSpace: "nowrap" }}>{label}</span>
      <span
        style={{
          flex: 1,
          minWidth: "14mm",
          borderBottom: RULE,
          minHeight: "1.2em",
          paddingLeft: "1mm",
        }}
      >
        {value ?? ""}
      </span>
    </span>
  );
}

/** The form's head on every sheet: brand and hospital, the title, and the form number or a date to write. */
function FormHead({ m, title, sub, no }: { m: Metrics; title: string; sub?: string; no?: string }) {
  return (
    <div
      style={{
        height: `${m.head}mm`,
        display: "flex",
        justifyContent: "space-between",
        gap: "3mm",
        borderBottom: `0.5mm solid ${INK}`,
        paddingBottom: "1mm",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ fontSize: "0.75em" }}>
          {BRAND} · {HOSPITAL}
        </span>
        <span style={{ fontSize: "1.3em", fontWeight: 600, lineHeight: 1.2 }}>{title}</span>
        {sub ? <span style={{ fontSize: "0.75em" }}>{sub}</span> : null}
      </div>
      {no ? (
        <div
          style={{
            border: `0.5mm solid ${INK}`,
            padding: "0.5mm 2mm",
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            alignSelf: "flex-start",
          }}
        >
          <span style={{ fontSize: "0.7em" }}>Form no.</span>
          <span
            style={{
              fontSize: "1.35em",
              fontWeight: 700,
              fontVariantNumeric: "tabular-nums",
              letterSpacing: "0.02em",
            }}
          >
            {no}
          </span>
        </div>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1mm",
            width: m.paper === "A4" ? "52mm" : "40mm",
            flexShrink: 0,
          }}
        >
          <WriteIn label="Date" />
          <WriteIn label="Downtime" />
        </div>
      )}
    </div>
  );
}

/** One printed sheet's body, exactly the printable height, so the preview and the printer cut in one place. */
function Sheet({ m, children }: { m: Metrics; children: ReactNode }) {
  return (
    <div
      className="dtf-sheet"
      style={{
        height: `${m.h}mm`,
        position: "relative",
        color: INK,
        breakAfter: "page",
      }}
    >
      {children}
    </div>
  );
}

/* ─── Tables packed onto sheets ───────────────────────────────────────────────────────────────────── */

interface Cell {
  n?: ReactNode;
  rs?: number;
  cs?: number;
  /** A head cell: smaller and heavier. */
  head?: boolean;
  center?: boolean;
}
interface Tr {
  h: number;
  cells: Cell[];
}
/** Rows kept together on one sheet (a specimen whose results run over two lines). */
interface Group {
  h: number;
  rows: Tr[];
}
interface TableItem {
  k: "table";
  key: string;
  title?: string;
  cols: number[];
  head: Tr[];
  groups: Group[];
  /** Blank rows after the groups, to fill the last sheet, and at least this many sheets. */
  fill?: { row: (i: number) => Group; sheets: number };
}
interface BlockItem {
  k: "block";
  key: string;
  h: number;
  node: ReactNode;
}
type Item = TableItem | BlockItem;
type Piece = BlockItem | { k: "table"; t: TableItem; cont: boolean; groups: Group[] };

const one = (rows: Tr[]): Group => ({ h: rows.reduce((n, r) => n + r.h, 0), rows });
const titleH = (m: Metrics) => m.line + 1;

/** Packs the items onto sheets of `avail` mm. Returns the sheets and how many fill rows each table used. */
function paginate(items: Item[], avail: number, m: Metrics) {
  const sheets: Piece[][] = [[]];
  const filled: Record<string, number> = {};
  let used = 0;
  const fresh = () => {
    sheets.push([]);
    used = 0;
  };
  const here = () => sheets[sheets.length - 1]!;
  for (const it of items) {
    if (it.k === "block") {
      if (used > 0 && used + it.h + GAP > avail) fresh();
      here().push(it);
      used += it.h + GAP;
      continue;
    }
    const hh = GAP + (it.title ? titleH(m) : 0) + it.head.reduce((n, r) => n + r.h, 0);
    let piece: Extract<Piece, { k: "table" }> | null = null;
    const open = (cont: boolean) => {
      piece = { k: "table", t: it, cont, groups: [] };
      here().push(piece);
      used += hh;
    };
    const put = (g: Group) => {
      if (!piece) {
        if (used > 0 && used + hh + g.h > avail) fresh();
        open(false);
      } else if (used + g.h > avail) {
        fresh();
        open(true);
      }
      piece!.groups.push(g);
      used += g.h;
    };
    it.groups.forEach(put);
    if (it.fill) {
      let i = 0;
      while (i < 400) {
        const g = it.fill.row(i);
        if (piece && used + g.h > avail && sheets.length >= it.fill.sheets) break;
        put(g);
        i += 1;
      }
      filled[it.key] = i;
    }
  }
  return { sheets, filled };
}

const tableStyle = (cols: number[]): CSSProperties => ({
  width: `${cols.reduce((a, b) => a + b, 0)}mm`,
  tableLayout: "fixed",
  borderCollapse: "collapse",
  fontSize: "1em",
  color: INK,
});
function cellStyle(c: Cell): CSSProperties {
  return {
    border: RULE,
    color: INK,
    padding: "0.4mm 0.8mm",
    verticalAlign: "top",
    textAlign: c.center ? "center" : "left",
    fontSize: c.head ? "0.75em" : "0.85em",
    fontWeight: c.head ? 600 : 400,
    lineHeight: 1.3,
    overflowWrap: "anywhere",
    whiteSpace: "pre-line",
  };
}
function TableView({ p, m }: { p: Extract<Piece, { k: "table" }>; m: Metrics }) {
  const { t } = p;
  const row = (r: Tr, i: number, head: boolean) => (
    <tr key={i} style={{ height: `${r.h}mm` }}>
      {r.cells.map((c, j) =>
        head ? (
          <th key={j} rowSpan={c.rs} colSpan={c.cs} style={cellStyle({ ...c, head: true })}>
            {c.n}
          </th>
        ) : (
          <td key={j} rowSpan={c.rs} colSpan={c.cs} style={cellStyle(c)}>
            {c.n}
          </td>
        ),
      )}
    </tr>
  );
  return (
    <div style={{ marginTop: `${GAP}mm` }}>
      {t.title ? (
        <div style={{ fontWeight: 600, fontSize: "0.9em", height: `${titleH(m)}mm` }}>
          {t.title}
          {p.cont ? " (continued)" : ""}
        </div>
      ) : null}
      <table style={tableStyle(t.cols)}>
        <colgroup>
          {t.cols.map((w, i) => (
            <col key={i} style={{ width: `${w}mm` }} />
          ))}
        </colgroup>
        <thead>{t.head.map((r, i) => row(r, i, true))}</thead>
        <tbody>{p.groups.flatMap((g) => g.rows).map((r, i) => row(r, i, false))}</tbody>
      </table>
    </div>
  );
}

/** A built form: its sheets, the running head, and the lab numbers it printed. */
export interface Doc {
  running: string;
  sheets: ReactNode[];
  /** Downtime lab numbers printed on the reception log (first and last). */
  labNos?: [number, number];
}

interface Spec2 {
  m: Metrics;
  title: string;
  sub?: string;
  items: Item[];
  foot?: { h: number; node: ReactNode };
}
function pack({ m, title, sub, items, foot }: Spec2) {
  const avail = (m.h - m.head - (foot ? foot.h + GAP : 0)) * 0.985;
  const { sheets, filled } = paginate(items, avail, m);
  return {
    filled,
    sheets: sheets.map((pieces, i) => (
      <Sheet key={i} m={m}>
        <FormHead m={m} title={title} sub={sub} />
        {pieces.map((p) =>
          p.k === "block" ? (
            <div key={p.key} style={{ marginTop: `${GAP}mm`, height: `${p.h}mm` }}>
              {p.node}
            </div>
          ) : (
            <TableView key={`${p.t.key}-${p.cont}`} p={p} m={m} />
          ),
        )}
        {foot ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: `${foot.h}mm`,
              fontSize: "0.75em",
              lineHeight: 1.3,
              borderTop: RULE,
              paddingTop: "0.6mm",
            }}
          >
            {foot.node}
          </div>
        ) : null}
      </Sheet>
    )),
  };
}

/* ─── Sizes ───────────────────────────────────────────────────────────────────────────────────────── */

/** Relative column weights to millimetres across the printable width. */
const mmOf = (m: Metrics, weights: number[]) => {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => (w / sum) * (m.w - 0.6));
};
/** A row tall enough for each text in its column, and never shorter than a write-in row. */
function rowH(m: Metrics, texts: (string | undefined)[], cols: number[], size = 0.85, min = m.row) {
  const lines = Math.max(1, ...texts.map((t, i) => (t ? linesOf(t, cols[i] ?? m.w, size, m) : 1)));
  return Math.max(min, lines * m.em * size * 1.3 + 1.6);
}
/** A head row: the texts' lines at the head size. */
const headH = (m: Metrics, texts: (string | undefined)[], cols: number[]) =>
  rowH(m, texts, cols, 0.75, 0);
/** A foot or a block of short lines at `size`, each line as long as the text needs. */
const blockH = (m: Metrics, lines: string[], size = 0.75, width = m.w) =>
  lines.reduce((n, l) => n + linesOf(l, width, size, m), 0) * m.em * size * 1.3 + 1.6;

const headRow = (m: Metrics, texts: string[], cols: number[]): Tr => ({
  h: headH(m, texts, cols),
  cells: texts.map((n) => ({ n })),
});
const blankRow = (m: Metrics, n: number, first?: Cell[]): Group =>
  one([
    {
      h: m.row,
      cells: [...(first ?? []), ...Array.from({ length: n - (first?.length ?? 0) }, () => ({}))],
    },
  ]);
const ptOf = (sp: { pt: string }) => PTS[sp.pt];
const who = (sp: { pt: string }) => {
  const p = ptOf(sp);
  return p ? `${p.name}\n${p.no}` : "Patient not found";
};
const dpWord = (p: Part) =>
  p.choices
    ? "write the answer"
    : `${p.unit || "no unit"} · ${p.dp ? `${p.dp} ${p.dp === 1 ? "decimal" : "decimals"}` : "whole number"}`;
const lines = (xs: string[]) =>
  xs.map((x, i) => (
    <span key={i} style={{ display: "block" }}>
      {x}
    </span>
  ));

/* ─── 1 Specimen reception log ────────────────────────────────────────────────────────────────────── */

const CODES = CRITERIA.map((c, i) => ({
  code: String.fromCharCode(65 + i),
  word: REJECT_WORD[c.fails],
}));

export function receptionLog(
  m: Metrics,
  s: LabState,
  o: { today: boolean; sheets: number; start: number },
): Doc {
  const heads = [
    "Lab no.",
    "Time received",
    "Patient\nhospital no.",
    "Ward",
    "Tests",
    "Sample type",
    "Received by",
    "Accepted (A)\nrejected (R)",
    "Reason code",
  ];
  const cols = mmOf(m, [11, 8, 19, 12, 16, 12, 11, 9, 7]);
  const ticks: Cell = {
    n: (
      <>
        <Tick>A</Tick>
        <Tick>R</Tick>
      </>
    ),
  };
  const rows: Group[] = o.today
    ? waiting(s).map((sp) => {
        const t = test(sp.test);
        const texts = [sp.id, "", who(sp), sp.from, t.name, t.specimen];
        return one([
          {
            h: rowH(m, texts, cols),
            cells: [...texts.map((n) => ({ n })), {}, ticks, {}],
          },
        ]);
      })
    : [];
  const codes = `Reason codes: ${CODES.map((c) => `${c.code} ${c.word}`).join(" · ")} · or write the reason.`;
  const foot = [
    codes,
    "Reasons as the desk's reception check names them. Lab numbers are printed once; a spoilt row is struck through, never reused.",
  ];
  const { sheets, filled } = pack({
    m,
    title: "Specimen reception log",
    sub: "One row per specimen, in the order received",
    items: [
      {
        k: "table",
        key: "rec",
        cols,
        head: [headRow(m, heads, cols)],
        groups: rows,
        fill: {
          sheets: o.today ? 1 : o.sheets,
          row: (i) => {
            const g = blankRow(m, heads.length, [{ n: labNo(o.start + i) }]);
            g.rows[0]!.cells[7] = ticks;
            return g;
          },
        },
      },
    ],
    foot: { h: blockH(m, foot), node: lines(foot) },
  });
  const n = filled.rec ?? 0;
  return {
    running: `${BRAND} · Specimen reception log${n ? ` · ${labNo(o.start)} to ${labNo(o.start + n - 1)}` : ""}`,
    sheets,
    labNos: n ? [o.start, o.start + n - 1] : undefined,
  };
}

/* ─── 2 Bench worksheets ──────────────────────────────────────────────────────────────────────────── */

function testTable(m: Metrics, t: Test, specs: Spec[], spare: number): Item[] {
  const ps = partsOf(t);
  const per = Math.min(ps.length, m.cols);
  const k = Math.ceil(ps.length / per);
  const cols = mmOf(m, [22, ...Array.from({ length: per }, () => 16), 11, 11, 8]);
  const chunk = (j: number) => ps.slice(j * per, j * per + per);
  const partHead = (p?: Part) =>
    p ? `${p.name}\n${dpWord(p)}${p.when ? " · if needed" : ""}` : "";
  const head: Tr[] = Array.from({ length: k }, (_, j) => {
    const parts = chunk(j);
    const texts = Array.from({ length: per }, (_, i) => partHead(parts[i]));
    const tr: Tr = {
      h: headH(m, ["", ...texts], cols),
      cells: texts.map((n) => ({ n })),
    };
    if (j === 0)
      tr.cells = [
        { n: "Lab no.\npatient", rs: k },
        ...tr.cells,
        { n: "Entered by", rs: k },
        { n: "Checked by", rs: k },
        { n: "Time", rs: k },
      ];
    return tr;
  });
  const group = (id?: string): Group => {
    const idH = id ? rowH(m, [id], cols) : m.row;
    const h = Math.max(m.row, idH / k);
    return one(
      Array.from({ length: k }, (_, j) => ({
        h,
        cells: [
          ...(j === 0 ? [{ n: id ?? "", rs: k }] : []),
          ...Array.from({ length: per }, (_, i) => (chunk(j)[i] ? {} : { n: "", center: true })),
          ...(j === 0 ? [{ rs: k }, { rs: k }, { rs: k }] : []),
        ],
      })),
    );
  };
  const coded = ps.filter((p) => p.choices);
  const answers = coded.map((p) => `${p.name}: ${p.choices!.join(" · ")}`);
  const items: Item[] = [
    {
      k: "table",
      key: t.id,
      title: `${t.name} · ${t.specimen} · ${analyser(t.on).name}`,
      cols,
      head,
      groups: [
        ...specs.map((sp) => {
          const p = ptOf(sp);
          return group(`${sp.id}\n${p ? `${p.name}\n${p.no}` : "Patient not found"}`);
        }),
        ...Array.from({ length: spare }, () => group()),
      ],
    },
  ];
  if (answers.length)
    items.push({
      k: "block",
      key: `${t.id}-answers`,
      h: blockH(m, ["Answers", ...answers]),
      node: (
        <div style={{ fontSize: "0.75em", lineHeight: 1.3 }}>
          <span style={{ fontWeight: 600 }}>Answers, as the catalogue lists them</span>
          {lines(answers)}
        </div>
      ),
    });
  return items;
}

function microTable(m: Metrics, s: LabState, today: boolean, sheets: number): Item[] {
  const heads = [
    "Lab no.\npatient",
    "Specimen",
    "Gram stain",
    "Day 1 growth",
    "Day 2 growth",
    "Organism",
    "AST set up",
    "Entered by\nchecked by",
    "Time",
  ];
  const cols = mmOf(m, [20, 14, 16, 12, 12, 14, 8, 12, 7]);
  const rows: Group[] = today
    ? openCultures(s).map((c) => {
        const texts = [
          `${c.id}\n${who(c)}`,
          `${SPEC_WORD[c.type]}${c.site ? `\n${c.site}` : ""}\nDay ${c.received.d}`,
        ];
        return one([
          {
            h: rowH(m, texts, cols),
            cells: [...texts.map((n) => ({ n })), {}, {}, {}, {}, { n: <Tick /> }, {}, {}],
          },
        ]);
      })
    : [];
  return [
    {
      k: "table",
      key: "micro",
      title: "Cultures in progress",
      cols,
      head: [headRow(m, heads, cols)],
      groups: rows,
      fill: {
        sheets,
        row: () => {
          const g = blankRow(m, heads.length);
          g.rows[0]!.cells[6] = { n: <Tick /> };
          return g;
        },
      },
    },
  ];
}

export function benchWorksheet(
  m: Metrics,
  s: LabState,
  o: { today: boolean; bench: Bench; sheets: number },
): Doc {
  const title = `Bench worksheet · ${BENCH_WORD[o.bench]}`;
  let items: Item[];
  let foot: string[];
  if (o.bench === "micro") {
    items = microTable(m, s, o.today, o.today ? 1 : o.sheets);
    foot = [
      `Growth: ${Object.values(GROWTH_WORD).join(" · ")}.`,
      `Gram stain: ${GRAM_FINDINGS.join(" · ")}.`,
    ];
  } else {
    const specs = onBench(s).filter((x) => test(x.test).section === o.bench);
    const tests = TESTS.filter(
      (t) => t.section === o.bench && (!o.today || specs.some((x) => x.test === t.id)),
    );
    items = tests.flatMap((t) =>
      testTable(
        m,
        t,
        specs.filter((x) => x.test === t.id),
        o.today ? 2 : 4,
      ),
    );
    foot = [
      "Write each value as the analyser prints it, in the unit shown, to the decimals shown.",
      "A second person checks each row before it goes on a result slip.",
    ];
  }
  if (!items.length)
    items = [
      {
        k: "block",
        key: "none",
        h: m.row,
        node: "No specimen on this bench now. Print it blank instead.",
      },
    ];
  const { sheets } = pack({
    m,
    title,
    sub: "Units and decimals from the desk's catalogue (sample, not CSO-signed)",
    items,
    foot: { h: blockH(m, foot), node: lines(foot) },
  });
  return { running: `${BRAND} · ${title}`, sheets };
}

/* ─── 3 Paper result slip (numbered, ward copy and lab copy) ──────────────────────────────────────── */

interface SlipRow {
  name: string;
  unit: string;
  range: string;
  crit: string;
  coded: boolean;
}
function slipRows(s: LabState, sp: Spec): SlipRow[] {
  const t = test(sp.test);
  const pt = PTS[sp.pt];
  return partsOf(t).map((p) => {
    if (p.choices)
      return {
        name: p.name,
        unit: "Answer",
        range: p.abnormal?.length ? `Abnormal: ${p.abnormal.join(", ")}` : "Not set",
        crit: "None set",
        coded: true,
      };
    const key = keyOf(t, p);
    const r = pt ? rangeFor(key, pt, p.dp, s.menu.ranges) : undefined;
    return {
      name: p.name,
      unit: p.unit || "No unit",
      range: r ? `${r.text}${r.band ? `\n${r.band}` : ""}` : "Not set",
      crit: critWord(critFor(key, s.menu.ranges)) || "None set",
      coded: false,
    };
  });
}

/** One part of a slip: the rows from `from` to `to`, out of `n` parts. */
interface SlipPart {
  from: number;
  to: number;
  i: number;
  n: number;
}

function Slip({
  m,
  no,
  copy,
  sp,
  rows,
  cols,
  rowHs,
  part,
}: {
  m: Metrics;
  no: string;
  copy: string;
  sp?: Spec;
  rows: SlipRow[] | null;
  cols: number[];
  rowHs: number[];
  part: SlipPart;
}) {
  const p = sp ? PTS[sp.pt] : undefined;
  const t = sp ? test(sp.test) : undefined;
  const first = part.i === 0;
  const last = part.i === part.n - 1;
  const field = (label: string, value?: string) => (
    <div
      style={{
        borderRight: RULE,
        borderBottom: RULE,
        padding: "0.4mm 1mm",
        minHeight: `${m.row}mm`,
      }}
    >
      <div style={{ fontSize: "0.7em" }}>{label}</div>
      <div style={{ fontSize: "0.9em", fontWeight: value ? 600 : 400 }}>{value ?? ""}</div>
    </div>
  );
  const heads = ["Test or result", "Result", "Unit", "Reference range", "Critical limit", "Flag"];
  const grid = (cells: ReactNode) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        borderTop: RULE,
        borderLeft: RULE,
      }}
    >
      {cells}
    </div>
  );
  const idx = Array.from({ length: part.to - part.from }, (_, k) => part.from + k);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: `${GAP}mm` }}>
      <FormHead
        m={m}
        title="Paper result slip"
        sub={`${copy}${part.n > 1 ? ` · sheet ${part.i + 1} of ${part.n} of this form` : ""} · keep with the specimen record`}
        no={no}
      />
      {first
        ? grid(
            <>
              {field("Patient name", p?.name)}
              {field("Hospital no.", p?.no)}
              {field("Age · sex", p ? `${p.age} · ${p.sex}` : undefined)}
              {field("Ward", sp?.from)}
              {field("Lab no.", sp?.id)}
              {field("Test", t?.name)}
              {field("Collected", sp?.collected)}
              {field("Received", sp?.received)}
              {field("Released on paper")}
            </>,
          )
        : grid(
            <>
              {field("Patient name", p?.name)}
              {field("Hospital no.", p?.no)}
              {field("Lab no.", sp?.id)}
            </>,
          )}
      <table style={tableStyle(cols)}>
        <colgroup>
          {cols.map((w, i) => (
            <col key={i} style={{ width: `${w}mm` }} />
          ))}
        </colgroup>
        <thead>
          <tr style={{ height: `${headH(m, heads, cols)}mm` }}>
            {heads.map((h) => (
              <th key={h} style={cellStyle({ head: true })}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {idx.map((i) => {
            const r = rows?.[i];
            return (
              <tr key={i} style={{ height: `${rowHs[i]}mm` }}>
                <td style={cellStyle({})}>{r?.name}</td>
                <td style={cellStyle({})} />
                <td style={cellStyle({})}>{r?.unit}</td>
                <td style={cellStyle({})}>{r?.range}</td>
                <td style={cellStyle({})}>{r?.crit}</td>
                <td style={cellStyle({})}>
                  {r ? (
                    r.coded ? (
                      <Tick>Abn</Tick>
                    ) : (
                      <>
                        <Tick>H</Tick>
                        <Tick>L</Tick>
                      </>
                    )
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {last ? (
        <>
          <div style={{ fontSize: "0.85em", display: "flex", flexWrap: "wrap", gap: "1mm 3mm" }}>
            <span style={{ fontWeight: 600 }}>Critical result</span>
            <Tick>No</Tick>
            <Tick>Yes: phoned</Tick>
            <WriteIn label="to" grow />
            <WriteIn label="at" />
            <Tick>Read back</Tick>
          </div>
          <div style={{ display: "flex", gap: "4mm", fontSize: "0.9em" }}>
            <WriteIn label="Entered by (name, signature)" grow />
            <WriteIn label="Time" />
          </div>
          <div style={{ display: "flex", gap: "4mm", fontSize: "0.9em" }}>
            <WriteIn label="Checked by, second person (name, signature)" grow />
            <WriteIn label="Time" />
          </div>
        </>
      ) : (
        <span style={{ fontSize: "0.75em" }}>Continued on the next sheet</span>
      )}
    </div>
  );
}

const SLIP_HEADS = [
  "Test or result",
  "Result",
  "Unit",
  "Reference range",
  "Critical limit",
  "Flag",
];

export function resultSlips(m: Metrics, s: LabState, slips: { no: string; sp?: Spec }[]): Doc {
  const cols = mmOf(m, [30, 14, 11, 24, 13, 11]);
  const BLANK = m.paper === "A4" ? 6 : 10;
  const half = (m.h - 8) / 2;
  /* Fixed parts: the head, the patient block (three rows, or one on a continuation), the table head, and the
     critical line and two signatures, each with the gap above it. */
  const tableTop = headH(m, SLIP_HEADS, cols) + GAP;
  const top = (first: boolean) => m.head + (first ? 3 : 1) * m.row + 0.6 + GAP + tableTop;
  const bottom = 3 * (m.line + 0.6) + 3 * GAP;
  const built = slips.map((x) => {
    const rows = x.sp ? slipRows(s, x.sp) : null;
    const rowHs = rows
      ? rows.map((r) => rowH(m, [r.name, "", r.unit, r.range, r.crit], cols, 0.85, m.row - 1.5))
      : Array.from({ length: BLANK }, () => m.row);
    const total = rowHs.reduce((a, b) => a + b, 0);
    if (top(true) + total + bottom <= half)
      return { ...x, rows, rowHs, half: true, parts: [{ from: 0, to: rowHs.length, i: 0, n: 1 }] };
    /* Rows packed onto as many sheets as they need, the sign-off on the last. */
    const parts: SlipPart[] = [];
    let from = 0;
    let used = top(true);
    rowHs.forEach((h, i) => {
      const fitsHere = used + h + bottom <= m.h * 0.985;
      if (!fitsHere && i > from) {
        parts.push({ from, to: i, i: parts.length, n: 0 });
        from = i;
        used = top(false);
      }
      used += h;
    });
    parts.push({ from, to: rowHs.length, i: parts.length, n: 0 });
    for (const pt of parts) pt.n = parts.length;
    return { ...x, rows, rowHs, half: false, parts };
  });
  const sheets: ReactNode[] = [];
  for (const x of built) {
    const slip = (copy: string, part: SlipPart) => (
      <Slip
        m={m}
        no={x.no}
        copy={copy}
        sp={x.sp}
        rows={x.rows}
        cols={cols}
        rowHs={x.rowHs}
        part={part}
      />
    );
    if (x.half)
      sheets.push(
        <Sheet key={x.no} m={m}>
          <div style={{ height: `${half}mm` }}>{slip("Ward copy", x.parts[0]!)}</div>
          <div
            style={{
              height: "8mm",
              display: "flex",
              alignItems: "center",
              gap: "2mm",
              fontSize: "0.7em",
            }}
          >
            <span>Cut here</span>
            <span style={{ flex: 1, borderTop: RULE }} />
          </div>
          <div style={{ height: `${half}mm` }}>{slip("Lab copy", x.parts[0]!)}</div>
        </Sheet>,
      );
    else
      for (const copy of ["Ward copy", "Lab copy"])
        for (const part of x.parts)
          sheets.push(
            <Sheet key={`${x.no}-${copy}-${part.i}`} m={m}>
              {slip(copy, part)}
            </Sheet>,
          );
  }
  const nos = slips.map((x) => x.no);
  return {
    running: `${BRAND} · Paper result slip · ${nos.length > 1 ? `${nos[0]} to ${nos.at(-1)}` : (nos[0] ?? "")}`,
    sheets,
  };
}

/* ─── 4 Critical result phone log ─────────────────────────────────────────────────────────────────── */

export function criticalLog(m: Metrics, s: LabState, o: { today: boolean; sheets: number }): Doc {
  const heads = [
    "Result time",
    "Lab no.",
    "Patient\nhospital no.",
    "Test and value",
    "Called to (name)",
    "Role",
    "Read back",
    "Called by",
    "Time called",
    "Minutes to call",
  ];
  const cols = mmOf(m, [8, 10, 17, 17, 13, 10, 7, 11, 8, 8]);
  const rb: Cell = { n: <Tick>Yes</Tick> };
  const rows: Group[] = o.today
    ? openCriticals(s).map((a) => {
        const r = alertResult(a);
        const texts = [a.raised, a.spec, who(a), `${r.name}\n${r.value} ${r.unit}`];
        return one([
          {
            h: rowH(m, texts, cols),
            cells: [...texts.map((n) => ({ n })), {}, {}, rb, {}, {}, {}],
          },
        ]);
      })
    : [];
  const foot = [
    "Read back: the person called repeats the patient's name and hospital number, the test and the value.",
    "Limits: the reference ranges and critical limits card in the downtime box. Type every call in when the system is back.",
  ];
  const { sheets } = pack({
    m,
    title: "Critical result phone log",
    sub: "One row per call, including calls not answered",
    items: [
      {
        k: "table",
        key: "crit",
        cols,
        head: [headRow(m, heads, cols)],
        groups: rows,
        fill: {
          sheets: o.today ? 1 : o.sheets,
          row: () => {
            const g = blankRow(m, heads.length);
            g.rows[0]!.cells[6] = rb;
            return g;
          },
        },
      },
    ],
    foot: { h: blockH(m, foot), node: lines(foot) },
  });
  return { running: `${BRAND} · Critical result phone log`, sheets };
}

/* ─── 5 QC log sheet ──────────────────────────────────────────────────────────────────────────────── */

export function qcLog(m: Metrics, s: LabState, o: { today: boolean; sheets: number }): Doc {
  const ar: Cell = {
    n: (
      <>
        <Tick>Accept</Tick>
        <Tick>Reject</Tick>
      </>
    ),
  };
  let items: Item[];
  if (o.today) {
    const heads = [
      "Time",
      "Level",
      "Lot",
      "Target\nmean · SD",
      "Value",
      "Rule broken",
      "Accept or reject",
      "By",
    ];
    const cols = mmOf(m, [9, 8, 12, 14, 11, 12, 15, 12]);
    items = s.plans.map((pl) => {
      const t = test(pl.test);
      const fix = (v: number) => v.toFixed(Math.max(t.dp, 1));
      const notes = [
        pl.provisional && "target provisional, the maker's range",
        !pl.signed && "plan not signed",
      ].filter(Boolean);
      return {
        k: "table",
        key: pl.id,
        title: `${t.name} · ${analyser(pl.analyser).name} · ${t.unit} · rejects on ${pl.rejects.join(", ") || "none set"}${pl.warns.length ? ` · warns on ${pl.warns.join(", ")}` : ""}${notes.length ? ` · ${notes.join(", ")}` : ""}`,
        cols,
        head: [headRow(m, heads, cols)],
        groups: pl.levels.flatMap((lv, i) =>
          [0, 1].map(() =>
            one([
              {
                h: m.row,
                cells: [
                  {},
                  { n: `Level ${i + 1}` },
                  { n: lv.lot },
                  { n: `${fix(lv.mean)} · ${fix(lv.sd)}` },
                  {},
                  {},
                  ar,
                  {},
                ],
              },
            ]),
          ),
        ),
      } satisfies TableItem;
    });
  } else {
    const heads = [
      "Time",
      "Test\nanalyser",
      "Level",
      "Lot",
      "Target\nmean · SD",
      "Value",
      "Rule broken",
      "Accept or reject",
      "By",
    ];
    const cols = mmOf(m, [8, 16, 7, 11, 12, 10, 11, 14, 11]);
    items = [
      {
        k: "table",
        key: "qc",
        cols,
        head: [headRow(m, heads, cols)],
        groups: [],
        fill: {
          sheets: o.sheets,
          row: () => {
            const g = blankRow(m, heads.length);
            g.rows[0]!.cells[7] = ar;
            return g;
          },
        },
      },
    ];
  }
  const foot = [
    `Rules: ${Object.entries(RULE_WORD)
      .map(([k, v]) => `${k} ${v.toLowerCase()}`)
      .join(" · ")}.`,
    "Which rules reject and which warn is the plan's. A rejected run holds every patient result since the last good run.",
  ];
  const { sheets } = pack({
    m,
    title: "QC log sheet",
    sub: o.today ? "Targets and lots from the desk's QC plans" : "One row per control run",
    items,
    foot: { h: blockH(m, foot), node: lines(foot) },
  });
  return { running: `${BRAND} · QC log sheet`, sheets };
}

/* ─── 6 Temperature log ───────────────────────────────────────────────────────────────────────────── */

export function tempLog(m: Metrics, s: LabState, o: { today: boolean }): Doc {
  const band = (b?: { lo: number; hi: number; source: string }) =>
    b ? `band ${b.lo} to ${b.hi} °C (${b.source})` : "no band set: write the band from the label";
  const yn: Cell = {
    n: (
      <>
        <Tick>Yes</Tick>
        <Tick>No</Tick>
      </>
    ),
  };
  const strip = (v?: string) => v?.replace(/\s*°C\s*$/, "");
  const DAYS = 7;
  const unitHeads = [
    "Date",
    "AM °C",
    "Time",
    "By",
    "PM °C",
    "Time",
    "By",
    "In band",
    "Action if out of band",
  ];
  const roomHeads = [
    "Date",
    "AM °C",
    "AM RH %",
    "By",
    "PM °C",
    "PM RH %",
    "By",
    "In band",
    "Action if out of band",
  ];
  const cols = mmOf(m, [14, 9, 8, 12, 9, 8, 12, 12, 16]);
  const table = (key: string, title: string, heads: string[], first?: Cell[]): TableItem => ({
    k: "table",
    key,
    title,
    cols,
    head: [headRow(m, heads, cols)],
    groups: Array.from({ length: DAYS }, (_, i) => {
      const g = blankRow(m, heads.length, i === 0 && first ? first : undefined);
      g.rows[0]!.cells[7] = yn;
      return g;
    }),
  });
  const items: Item[] = [
    ...tempUnits(s).map((e) => {
      const am = e.temps?.find((x) => x.slot === "am");
      const pm = e.temps?.find((x) => x.slot === "pm");
      return table(
        e.id,
        `${e.name}${e.location ? ` · ${e.location}` : ""} · ${band(e.band)}`,
        unitHeads,
        o.today && (am || pm)
          ? [
              { n: NOW.day },
              { n: strip(am?.value) },
              {},
              { n: am?.by },
              { n: strip(pm?.value) },
              {},
              { n: pm?.by },
            ]
          : undefined,
      );
    }),
    ...(s.eqx?.rooms ?? []).map((r) => {
      const am = r.readings.find((x) => x.day === 0 && x.slot === "am");
      const pm = r.readings.find((x) => x.day === 0 && x.slot === "pm");
      return table(
        r.id,
        `${r.name} · ${band(r.band)}`,
        roomHeads,
        o.today && (am || pm)
          ? [
              { n: NOW.day },
              { n: am?.temp.toFixed(1) },
              { n: am ? String(am.rh) : undefined },
              { n: am?.by },
              { n: pm?.temp.toFixed(1) },
              { n: pm ? String(pm.rh) : undefined },
              { n: pm?.by },
            ]
          : undefined,
      );
    }),
  ];
  const foot = [
    "Read at the start and the end of the day. Bands as the Equipment page holds them.",
    "Out of band: write what was done and tell the senior on shift. Type the readings in when the system is back.",
  ];
  const { sheets } = pack({
    m,
    title: "Temperature log",
    sub: "Fridges, freezers, incubators and rooms · one week per table",
    items,
    foot: { h: blockH(m, foot), node: lines(foot) },
  });
  return { running: `${BRAND} · Temperature log`, sheets };
}

/* ─── 7 Reference ranges and critical limits card ─────────────────────────────────────────────────── */

export function rangesCard(m: Metrics, s: LabState): Doc {
  const edits = s.menu.ranges;
  const sources: string[] = [];
  const src = (x?: string) => {
    if (!x) return "";
    if (!sources.includes(x)) sources.push(x);
    return String(sources.indexOf(x) + 1);
  };
  const heads = ["Result", "Unit", "Reference range, by age and sex", "Critical limit", "Source"];
  const cols = mmOf(m, [28, 13, 37, 14, 8]);
  const items: Item[] = (["haem", "chem"] as const).map((sec) => {
    const groups: Group[] = [];
    const seen = new Set<string>();
    for (const t of TESTS.filter((x) => x.section === sec))
      for (const p of partsOf(t)) {
        if (p.choices) continue;
        const key = keyOf(t, p);
        if (seen.has(key)) continue;
        seen.add(key);
        const set = benchSet(key, edits);
        const bands = set?.bands.length
          ? set.bands.map((b) => `${groupWord(b) || "All ages"}: ${limitsWord(b)}`).join("\n")
          : "Not set";
        const crit = critWord(set?.crit) || "None set";
        const from = [
          src(set?.bands.length ? set.source : ""),
          src(set?.crit ? set.critSource : ""),
        ]
          .filter(Boolean)
          .join(", ");
        const name = t.parts ? `${p.name}\n(${t.name})` : p.name;
        const texts = [
          name,
          p.unit,
          bands,
          crit,
          `${from}${benchSigned(key, edits) ? " signed" : ""}`,
        ];
        groups.push(
          one([{ h: rowH(m, texts, cols, 0.85, m.row - 2), cells: texts.map((n) => ({ n })) }]),
        );
      }
    return {
      k: "table",
      key: sec,
      title: BENCH_WORD[sec],
      cols,
      head: [headRow(m, heads, cols)],
      groups,
    } satisfies TableItem;
  });
  const keyLines = sources.map((x, i) => `${i + 1} ${x}`);
  items.push({
    k: "block",
    key: "sources",
    h: blockH(m, ["Sources", ...keyLines]),
    node: (
      <div style={{ fontSize: "0.75em", lineHeight: 1.3 }}>
        <span style={{ fontWeight: 600 }}>Sources</span>
        {lines(keyLines)}
      </div>
    ),
  });
  const foot = [
    `Sample, not CSO-signed, unless marked signed. The ranges and limits the desk applies on ${NOW.day}; "Not set" where it has none.`,
  ];
  const { sheets } = pack({
    m,
    title: "Reference ranges and critical limits",
    sub: "Sample, not CSO-signed · for the downtime box",
    items,
    foot: { h: blockH(m, foot), node: lines(foot) },
  });
  return { running: `${BRAND} · Reference ranges and critical limits · ${NOW.day}`, sheets };
}
