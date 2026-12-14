/**
 * The printed edition of The Tether Labs Manual: A4, bound and kept at the bench. The on-screen manual is
 * unchanged; everything here is either hidden on screen or applies only when printing.
 *
 * Chromium prints the book itself from @page rules: the page size and margins, the running head (the book on
 * the left, the chapter on the right, one named page per chapter) and the page number. What Chromium cannot do
 * (target-counter for the contents, right-hand starts) is done by laying the book out once in a column box the
 * size of the printed page, reading which column each chapter and section starts in, and writing the numbers in.
 */
import type { Chapter } from "./lab-manual-parts";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { cx, NUM } from "@/components/tether-kit";

/* ─── The page ────────────────────────────────────────────────────────────────────────────────────── */

/**
 * A4 with symmetric margins (19 mm at the sides), so the same file prints one- or two-sided and binds with a ring,
 * comb or lever-arch punch on either edge. The text area is 172 × 257 mm.
 */
const PAGE = { w: 210, h: 297, top: 20, side: 19, bottom: 20 } as const;
const AREA_W = PAGE.w - PAGE.side * 2;
const AREA_H = PAGE.h - PAGE.top - PAGE.bottom;
const SLACK = 3;
const PX_PER_MM = 96 / 25.4;
/**
 * A live desk page is laid out at this width, as on a laptop, then shrunk to the figure's width on paper. A desk
 * part is laid out at the paper's own width.
 */
const DESK_W = 900;
/** The figure's inner width on paper: the text area less its border (2 px) and padding (24 px). */
const FIG_IN = AREA_W * PX_PER_MM - 26;

/** Harbour light from mono.css (and the kit's light status colours), forced on paper whatever the screen theme. */
const PAPER_VARS: Record<string, string> = {
  "--tk-bg": "#ffffff",
  "--tk-surface": "#ffffff",
  "--tk-sunk": "#f6f7f9",
  "--tk-hover": "#eff3f6",
  "--tk-line": "#d9e2e9",
  "--tk-line-strong": "#b9c6d1",
  "--tk-ink": "#0c1d32",
  "--tk-ink-2": "#33445a",
  "--tk-ink-3": "#5c6b7d",
  "--tk-ink-4": "#9aa6b3",
  "--tk-act": "#0c1d32",
  "--tk-on-act": "#fffbfc",
  "--tk-brand": "#007aad",
  "--tk-on-brand": "#ffffff",
  "--tk-accent": "#007aad",
  "--tk-accent-fill": "#7fb8d6",
  "--tk-accent-tint": "#e5f0f6",
  "--tk-accent-line": "#b3d3e4",
  "--tk-info-tint": "#eef2f6",
  "--tk-info-text": "#33445a",
  "--tk-ok-tint": "#dcfce7",
  "--tk-ok-text": "#15803d",
  "--tk-caution-tint": "#fef3c7",
  "--tk-caution-text": "#92400e",
  "--tk-critical-tint": "#fee2e2",
  "--tk-critical-text": "#b91c1c",
  "--tk-emergency": "#dc2626",
  "--tk-on-emergency": "#ffffff",
  "--tk-violet-tint": "#ede9fe",
  "--tk-violet-text": "#5b21b6",
  "--tk-sky-tint": "#e0f2fe",
  "--tk-sky-text": "#075985",
  "--tk-plum-tint": "#fae8ff",
  "--tk-plum-text": "#86198f",
  "--tk-slate-tint": "#eef0fb",
  "--tk-slate-text": "#39446e",
  "--tk-cyan-tint": "#cffafe",
  "--tk-cyan-text": "#155e75",
  "--tk-shadow": "none",
};

const BOOK = "Tether Labs Manual";
const q = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ")}"`;
const BOX = "font-family:Inter,system-ui,sans-serif;font-size:7.5pt;color:#5c6b7d;";

export const isAppendix = (ch: Chapter) => /^[A-Z]$/.test(ch.n);
export const chWord = (ch: Chapter) => (isAppendix(ch) ? `Appendix ${ch.n}` : `Chapter ${ch.n}`);

/** One @page: A4, the margins, the page number, and the running head when there is one. */
function pageRule(name: string, head: string | null, number = true) {
  return `@page ${name}{size:A4;margin:${PAGE.top}mm ${PAGE.side}mm ${PAGE.bottom}mm;${
    head
      ? `@top-left{content:${q(BOOK)};${BOX}vertical-align:bottom;padding-bottom:3mm}@top-right{content:${q(head)};${BOX}vertical-align:bottom;padding-bottom:3mm;text-align:right}`
      : ""
  }${number ? `@bottom-center{content:counter(page);${BOX}font-size:8.5pt;color:#33445a;vertical-align:top;padding-top:4mm}` : ""}}`;
}

/**
 * The book's layout, for the printer (scope ":root" in print, breaks "page") and for the measuring pass on screen
 * (scope ":root.tk-measure", breaks "column"), so the two lay the pages out alike.
 */
function layout(S: string, brk: "page" | "column") {
  const M = `${S} [data-bk="main"]`;
  return `
${S} [data-bk="chrome"],${S} [data-bk="main"] [data-bk-skip][data-bk-skip]{display:none!important}
${S} [data-bk="only"],${S} [data-bk="front"],${S} [data-bk="part"]{display:block!important}
${S} [data-bk="pgno"]{display:block!important}
${S} [data-bk="grid"]{display:block!important;max-width:none!important;margin:0!important;padding:0!important}
${M}{display:block!important;padding:0!important;margin:0!important}
${M} > *{margin:0!important}
${M} [data-bk="front"],${M} [data-bk="part"],${M} [data-bk="blank"]{break-before:${brk}}
${M} [data-bk="blank"]{display:block!important;height:1px}
${M} [data-bk="ch"]{display:block!important;break-before:${brk}}
${M} [data-bk="ch"] > * + *{margin-top:9pt}
${M} [data-bk="ch"] > h3{margin-top:18pt!important;padding-top:9pt!important}
${M} [data-bk="ch"] > h4{margin-top:12pt!important}
${M} [data-bk="ch"] > h3 + *,${M} [data-bk="ch"] > h4 + *{margin-top:6pt}
${M} [data-bk="opener"]{padding-top:8mm!important;margin-bottom:4pt}
${M} [data-bk="toc"] ol{grid-template-columns:repeat(2,minmax(0,1fr))!important}
${M} [data-bk="toc"] li > a{flex:1 1 0%}
${M} h1,${M} h2,${M} h3,${M} h4{break-after:avoid}
${M} p,${M} li{orphans:3;widows:3}
${M} figure,${M} aside,${M} [data-bk="table"],${M} li,${M} p,${M} tr,${M} dl{break-inside:avoid}
${M} [data-bk-tall]{break-inside:auto!important}
${M} figure[data-bk-new],${M} [data-bk="slice"] + [data-bk="slice"]{break-before:${brk}}
${M} figure[data-bk-sliced] [data-bk="figbody"] > div:first-child{display:none!important}
${M} [data-bk="slices"]{display:block!important}
${M} [data-bk="slice"]{display:flow-root;overflow:clip;break-inside:avoid}
${M} figure > div:first-child{break-after:avoid}
${M} figcaption{break-before:avoid}
${M} .overflow-hidden{overflow:clip!important}
${M} figure{position:relative}
${M} thead{display:table-row-group}
${M} [data-bk="table"]{max-width:none!important;overflow:visible!important}
${M} [data-bk="table"] table{font-size:9pt;line-height:1.3}
${M} td,${M} th{overflow-wrap:break-word!important}
${M} figure .overflow-x-auto,${M} figure .overflow-y-auto,${M} figure .overflow-auto,${M} figure [data-bk="scroll"]{overflow:visible!important;max-height:none!important}
${M} figure [class*="max-h-"]{max-height:none!important}
${M} figure[data-fig="page"] [data-bk="figbody"] > div:first-child{width:${DESK_W}px;zoom:${(FIG_IN / DESK_W).toFixed(4)}}
${M} figure dialog{display:none!important}
`;
}

/** The whole print stylesheet: the pages, the paper palette, and the book layout in print and for measuring. */
export function bookCss(books: readonly { ch: Chapter }[]): string {
  const vars = Object.entries(PAPER_VARS)
    .map(([k, v]) => `${k}:${v}!important;`)
    .join("");
  const named = books
    .map(({ ch }, i) => `${pageRule(`tkc${i}`, `${chWord(ch)} · ${ch.title}`)}`)
    .join("\n");
  const pageOf = books.map(({ ch }, i) => `[id=${q(ch.id)}]{page:tkc${i}}`).join("");
  return `
${pageRule("tkbook", null)}
${pageRule("tkfront", null, false)}
${pageRule("tkcontents", "Contents")}
${named}
[data-bk="only"],[data-bk="front"],[data-bk="part"],[data-bk="blank"],[data-bk="pgno"],[data-bk="slices"]{display:none}
@media print{
:root{${vars}color-scheme:light!important}
html,body{background:#fff!important}
body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
[data-bk="root"]{background:#fff!important;min-height:0!important}
[data-bk="main"]{page:tkbook;position:relative;overflow:clip}
[data-bk="main"] [data-bk="front"]{page:tkfront}
[data-bk="main"] [data-pg="contents"]{page:tkcontents}
[data-bk="main"] [data-bk="blank"]{page:tkfront}
${pageOf}
${layout(":root", "page")}
:root:root [data-bk="main"] [data-bk-brk][data-bk-brk]{break-before:page!important;margin-top:0!important}
}
${layout(":root.tk-measure", "column")}
:root.tk-measure [data-bk="main"] [data-bk="blank"]{display:none!important}
:root.tk-measure [data-tk-noprint]{display:none!important}
:root.tk-measure [data-tk-keep]{break-inside:avoid}
:root.tk-measure [data-bk="main"]{position:absolute!important;left:0;top:0;width:${AREA_W}mm!important;height:${AREA_H - SLACK}mm!important;columns:1;column-gap:0;column-fill:auto;visibility:hidden}
:root.tk-measure.tk-flat [data-bk="main"]{columns:auto;height:auto!important}
`;
}

/* ─── Measuring the pages ─────────────────────────────────────────────────────────────────────────── */

export interface PageMap {
  /** The printed page number of each chapter, part, section and the contents, by its data-pg key. */
  at: Record<string, number>;
  /** The parts (and the contents) that need a blank left-hand page before them to open on the right. */
  blanks: string[];
  /** Pages in the book. */
  total: number;
}

/**
 * Walks a block that the measured layout splits over several pages and marks each child that the split puts at the
 * top of a new page (after a sibling that ended on an earlier one), going down into the children that are split
 * themselves.
 */
function pin(el: Element, colOf: (r: DOMRect) => number, top: number) {
  let end = -1;
  for (const kid of Array.from(el.children)) {
    const rs = kid.getClientRects();
    if (!rs.length) continue;
    const first = colOf(rs[0]!);
    const last = colOf(rs[rs.length - 1]!);
    if (end >= 0 && first > end && rs[0]!.height > 0 && rs[0]!.top - top < 1)
      kid.setAttribute("data-bk-brk", "");
    if (last > first) pin(kid, colOf, top);
    end = Math.max(end, last);
  }
}

/** The block offsets (from the top of a figure's picture) where a page may cut it without cutting through words. */
function cutsOf(inner: HTMLElement): { h: number; ends: number[] } {
  const box = inner.getClientRects()[0];
  if (!box) return { h: 0, ends: [] };
  const spans: [number, number][] = [];
  for (const el of Array.from(inner.querySelectorAll("*"))) {
    const atomic =
      /^(svg|img|canvas|button|input|select|textarea|tr)$/i.test(el.tagName) ||
      Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
    if (!atomic || (el.closest("svg") !== el && el.closest("svg"))) continue;
    for (const r of Array.from(el.getClientRects()))
      if (r.height > 0) spans.push([r.top - box.top, r.bottom - box.top]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const ends: number[] = [];
  let end = -1;
  for (const [t, b] of spans) {
    if (t >= end - 0.5 && end > 0) ends.push(end);
    end = Math.max(end, b);
  }
  return { h: box.height, ends };
}

/**
 * Cuts each figure taller than most of a page into page-high slices of a still copy of itself, each cut between
 * lines rather than through them. A slice is one solid block, so the printer and the measuring pass break the
 * figure in the same places, and the first slice fills what is left of the page the figure starts on.
 */
function slice(main: HTMLElement, root: HTMLElement, base: DOMRect) {
  const H = base.height;
  for (const f of Array.from(main.querySelectorAll("figure[data-bk-sliced]"))) {
    f.removeAttribute("data-bk-sliced");
    f.removeAttribute("data-bk-tall");
    f.removeAttribute("data-bk-new");
  }
  for (const c of Array.from(main.querySelectorAll('[data-bk="slices"]'))) c.replaceChildren();
  for (const el of Array.from(main.querySelectorAll("[data-bk-tall]")))
    el.removeAttribute("data-bk-tall");
  root.classList.add("tk-flat");
  /* A table or other block kept whole that is taller than most of a page may break after all. */
  for (const el of Array.from(
    main.querySelectorAll('[data-bk="table"], [data-bk="ch"] > aside, [data-bk="ch"] > p'),
  ))
    if ((el.getClientRects()[0]?.height ?? 0) > H * 0.8) el.setAttribute("data-bk-tall", "");
  const tall: {
    f: HTMLElement;
    inner: HTMLElement;
    cuts: ReturnType<typeof cutsOf>;
    /** What follows the picture inside the figure: padding, the caption, the border. */
    tail: number;
  }[] = [];
  for (const f of Array.from(main.querySelectorAll<HTMLElement>("figure"))) {
    const inner = f.querySelector<HTMLElement>('[data-bk="figbody"] > div:first-child');
    if (!inner) continue;
    const cuts = cutsOf(inner);
    const fr = f.getClientRects()[0];
    const ir = inner.getClientRects()[0];
    const tail = fr && ir ? fr.bottom - ir.bottom : 0;
    if (cuts.h > H * 0.8) tall.push({ f, inner, cuts, tail });
  }
  root.classList.remove("tk-flat");
  for (const { f } of tall) f.setAttribute("data-bk-tall", "");
  for (const { f, inner, cuts, tail } of tall) {
    const box = f.querySelector<HTMLElement>('[data-bk="slices"]');
    if (!box) continue;
    const cs = getComputedStyle(inner);
    const zoom = Number(cs.zoom) || 1;
    const width = parseFloat(cs.width);
    /* Where the picture would start on its page; with less than a fifth of a page left, the figure starts a page. */
    let r = inner.getClientRects()[0]!;
    if (H - (r.top - base.top) < H * 0.2) {
      f.setAttribute("data-bk-new", "");
      r = inner.getClientRects()[0]!;
    }
    let room = H - (r.top - base.top) - 2;
    /* The caption stays with the last slice, so the last page of the picture leaves room for it. */
    const cap = tail + 4;
    const pieces: [number, number][] = [];
    let at = 0;
    while (at < cuts.h - 0.5) {
      let want = at + room;
      if (cuts.h <= want && cuts.h > want - cap) want -= cap;
      let to = cuts.h <= want ? cuts.h : at;
      if (to === at) for (const e of cuts.ends) if (e > at + room * 0.4 && e <= want) to = e;
      if (to === at) to = Math.min(cuts.h, want);
      pieces.push([at, to]);
      at = to;
      room = H - 2;
    }
    for (const [a, b] of pieces) {
      const s = document.createElement("div");
      s.setAttribute("data-bk", "slice");
      s.style.height = `${b - a}px`;
      const w = document.createElement("div");
      w.style.width = `${width}px`;
      w.style.zoom = String(zoom);
      w.style.marginTop = `${-a / zoom}px`;
      const copy = inner.cloneNode(true) as HTMLElement;
      for (const el of [copy, ...Array.from(copy.querySelectorAll("[id]"))])
        el.removeAttribute("id");
      w.appendChild(copy);
      s.appendChild(w);
      box.appendChild(s);
    }
    f.setAttribute("data-bk-sliced", "");
  }
}

/**
 * Lays the book out in a column box the size of the printed text area and reads the column each marked block
 * starts in. A part or the contents that would start on an even (left-hand) page gets a blank page before it,
 * and everything after it moves on a page.
 */
function measure(): PageMap | null {
  const root = document.documentElement;
  const main = document.querySelector<HTMLElement>('[data-bk="main"]');
  if (!main) return null;
  root.classList.add("tk-measure");
  try {
    const base = main.getBoundingClientRect();
    const col = base.width;
    if (!col) return null;
    slice(main, root, base);
    /*
     * Where the measured layout starts a block at the top of a page, the printer is told to break there too, so
     * the printed pages match the measured ones even where the two engines would weigh a break differently.
     */
    for (const el of main.querySelectorAll("[data-bk-brk]")) el.removeAttribute("data-bk-brk");
    const colOf = (r: DOMRect) => Math.floor((r.left - base.left + 0.5) / col);
    for (const sec of main.querySelectorAll<HTMLElement>('[data-bk="ch"]'))
      pin(sec, colOf, base.top);
    const at: Record<string, number> = {};
    const blanks: string[] = [];
    let shift = 0;
    for (const el of main.querySelectorAll<HTMLElement>("[data-pg]")) {
      const r = el.getClientRects()[0];
      if (!r) continue;
      const key = el.dataset.pg!;
      let page = Math.floor((r.left - base.left + 0.5) / col) + 1 + shift;
      if (el.dataset.right !== undefined && page % 2 === 0) {
        blanks.push(key);
        shift += 1;
        page += 1;
      }
      at[key] = page;
    }
    const ends = Array.from(main.children).flatMap((el) => Array.from(el.getClientRects()));
    const total = ends.reduce((n, r) => Math.max(n, colOf(r) + 1), 0) + shift;
    return { at, blanks, total };
  } finally {
    root.classList.remove("tk-measure");
  }
}

/**
 * The print edition's state: the page map, whether it is being prepared, and which chapter alone is printed.
 * The Print button prepares and then prints; Ctrl+P prepares in `beforeprint`, synchronously.
 */
export function usePrintEdition() {
  const [pages, setPages] = useState<PageMap | null>(null);
  const [busy, setBusy] = useState(false);
  const [only, setOnly] = useState<string | null>(null);
  const fresh = useRef(false);

  const prepare = useCallback(() => {
    flushSync(() => {
      window.dispatchEvent(new Event("tk-manual-all"));
    });
    const y = window.scrollY;
    const m = measure();
    window.scrollTo(0, y);
    if (m) flushSync(() => setPages(m));
  }, []);

  useEffect(() => {
    const before = () => {
      if (fresh.current) return;
      prepare();
    };
    const after = () => {
      fresh.current = false;
      setOnly(null);
      setBusy(false);
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [prepare]);

  /** Prints the whole book, or one chapter when given its id. */
  const print = useCallback(
    (chapter?: string) => {
      setBusy(true);
      setOnly(chapter ?? null);
      /* Two frames so "Preparing the print edition…" is on screen before the layout work starts. */
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => {
          flushSync(() => {
            window.dispatchEvent(new Event("tk-manual-all"));
          });
          /* The figures mount, their fonts and charts settle, then the book is measured and printed. */
          window.setTimeout(() => {
            prepare();
            fresh.current = true;
            window.setTimeout(() => {
              setBusy(false);
              window.print();
            }, 50);
          }, 400);
        }),
      );
    },
    [prepare],
  );

  return { pages, busy, only, print };
}

/* ─── The front of the book ───────────────────────────────────────────────────────────────────────── */

export interface BookPart {
  key: string;
  /** "Part I" or "Appendices". */
  label: string;
  /** "Getting started", or nothing for the appendices. */
  name: string;
  chapters: Chapter[];
}

export function partsOf(chapters: readonly Chapter[]): BookPart[] {
  const out: BookPart[] = [];
  for (const ch of chapters) {
    let p = out.at(-1);
    if (!p || p.chapters[0]!.part !== ch.part) {
      const [label, ...rest] = ch.part.split(" · ");
      p = { key: `part-${out.length + 1}`, label: label!, name: rest.join(" · "), chapters: [] };
      out.push(p);
    }
    p.chapters.push(ch);
  }
  return out;
}

/** The page number set in the right column of a contents line; empty until the book has been measured. */
function Pg({ pages, k }: { pages: PageMap | null; k: string }) {
  const n = pages?.at[k];
  return <span className={cx("text-tk-ink w-8 shrink-0 text-right", NUM)}>{n ?? ""}</span>;
}

/** A contents line: the label, a dotted leader to the page number. */
function Line({
  n,
  title,
  pages,
  k,
  strong,
}: {
  n?: string;
  title: string;
  pages: PageMap | null;
  k: string;
  strong?: boolean;
}) {
  return (
    <li className="flex items-baseline gap-2">
      {n !== undefined ? (
        <span className={cx("text-tk-ink-3 w-6 shrink-0 text-right", NUM)}>{n}</span>
      ) : null}
      <span className={cx("min-w-0", strong ? "text-tk-ink font-semibold" : "text-tk-ink-2")}>
        {title}
      </span>
      <span aria-hidden className="border-tk-line-strong min-w-4 flex-1 border-b border-dotted" />
      <Pg pages={pages} k={k} />
    </li>
  );
}

export function PrintFront({
  parts,
  pages,
  edition,
  date,
  hospital,
  clock,
  counts,
}: {
  parts: BookPart[];
  pages: PageMap | null;
  edition: string;
  date: string;
  hospital: string;
  clock: string;
  counts: string;
}) {
  return (
    <>
      <section data-bk="front" data-pg="cover" aria-label="Cover" className="text-tk-ink">
        <div className="flex flex-col justify-between" style={{ height: "235mm" }}>
          <div className="text-ui text-tk-ink-3 flex items-center gap-2">
            <span className="border-tk-ink text-tk-ink rounded-mark text-cap border px-1.5 py-0.5 font-semibold">
              Lb
            </span>
            Tether · Lab Desk
          </div>
          <div className="flex flex-col gap-4">
            <span className="border-tk-ink block w-16 border-t-2" aria-hidden />
            <h1 className="m-0 text-[44pt] leading-[1.05] font-semibold tracking-tight">
              Tether Labs
            </h1>
            <p className="text-tk-ink-2 m-0 text-[18pt] leading-tight">Laboratory manual</p>
            <p className="text-tk-ink-2 m-0 max-w-[60ch] text-[11pt] leading-normal">
              How the Lab Desk works and why, from the request form on the ward to the result in the
              doctor&apos;s hands, and every quality control rule in between.
            </p>
          </div>
          <dl className="text-tk-ink-2 m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-[9.5pt]">
            <dt className="text-tk-ink-3">Edition</dt>
            <dd className="m-0">{edition}</dd>
            <dt className="text-tk-ink-3">Date</dt>
            <dd className="m-0">{date}</dd>
            <dt className="text-tk-ink-3">Hospital</dt>
            <dd className="m-0">{hospital} (demo; invented for this prototype)</dd>
          </dl>
        </div>
      </section>

      <section data-bk="front" aria-label="About this copy">
        <div className="flex flex-col gap-5 pt-[60mm]">
          <dl className="text-tk-ink-2 m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-[9.5pt]">
            <dt className="text-tk-ink-3">Book</dt>
            <dd className="text-tk-ink m-0 font-semibold">{BOOK}</dd>
            <dt className="text-tk-ink-3">Edition</dt>
            <dd className="m-0">
              {edition}, {date}
            </dd>
            <dt className="text-tk-ink-3">Hospital</dt>
            <dd className="m-0">{hospital} (demo; invented for this prototype)</dd>
            <dt className="text-tk-ink-3">Demo clock</dt>
            <dd className="m-0">{clock}</dd>
            <dt className="text-tk-ink-3">In this book</dt>
            <dd className={cx("m-0", NUM)}>
              {counts}
              {pages ? `, ${pages.total} pages` : ""}
            </dd>
          </dl>
          <p className="text-tk-ink-2 m-0 max-w-[66ch] text-[9.5pt] leading-normal">
            Every patient, specimen, number and person in the figures is invented demo data. The
            figures are pictures of the desk&apos;s own pages and parts. Where a figure says what to
            try on the live desk, the on-screen manual opens that dialog for real. Sample rules that
            are not signed by the Clinical Safety Officer say so where they appear.
          </p>
          <p className="text-tk-ink-2 m-0 max-w-[66ch] text-[9.5pt] leading-normal">
            Reading this copy: the chapter is named at the top right of every page and the page
            number is at the foot. Sections are numbered by chapter (4.2 is the second section of
            Chapter 4) and so are figures (Figure 4.2). The glossary is Appendix A.
          </p>
          <div className="border-tk-line-strong flex max-w-[66ch] flex-col gap-3 border-t pt-4 text-[9.5pt]">
            <span className="text-tk-ink font-semibold">Controlled copy</span>
            {["Copy number", "Issued to", "Date issued", "Checked against the screen edition"].map(
              (x) => (
                <span key={x} className="text-tk-ink-3 flex items-end gap-2">
                  {x}
                  <span aria-hidden className="border-tk-line-strong h-4 flex-1 border-b" />
                </span>
              ),
            )}
          </div>
        </div>
      </section>

      <section data-bk="front" data-pg="contents" data-right="" aria-label="Contents">
        <div className="flex flex-col gap-4">
          <h2 className="text-tk-ink m-0 text-[22pt] leading-tight font-semibold">Contents</h2>
          <ol className="m-0 flex list-none flex-col gap-3 p-0 text-[10pt] leading-snug">
            {parts.map((p) => (
              <li key={p.key} className="flex flex-col gap-1">
                <ol className="m-0 flex list-none flex-col gap-1 p-0">
                  <Line
                    title={p.name ? `${p.label} · ${p.name}` : p.label}
                    pages={pages}
                    k={p.key}
                    strong
                  />
                  {p.chapters.map((ch) => (
                    <Line key={ch.id} n={ch.n} title={ch.title} pages={pages} k={ch.id} />
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

/** A part's opening page, on the right: its number, its name, and its chapters. */
export function PartPage({ part, pages }: { part: BookPart; pages: PageMap | null }) {
  return (
    <>
      {pages?.blanks.includes(part.key) ? <div data-bk="blank" aria-hidden /> : null}
      <section data-bk="part" data-pg={part.key} data-right="" aria-label={part.label}>
        <div className="flex flex-col gap-4 pt-[55mm]">
          <span className="border-tk-ink block w-16 border-t-2" aria-hidden />
          <span className="text-tk-ink-3 text-[12pt] font-semibold">{part.label}</span>
          {part.name ? (
            <h2 className="text-tk-ink m-0 text-[28pt] leading-tight font-semibold">{part.name}</h2>
          ) : null}
          <ol className="m-0 mt-4 flex max-w-[110mm] list-none flex-col gap-1 p-0 text-[10.5pt] leading-snug">
            {part.chapters.map((ch) => (
              <Line key={ch.id} n={ch.n} title={ch.title} pages={pages} k={ch.id} />
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

/**
 * The page a section starts on, at the right of a line in a chapter's "In this chapter" list. Always the same
 * width, number or not, so measuring and printing lay the list out alike.
 */
export function SecPage({ pages, k }: { pages: PageMap | null; k: string }) {
  return (
    <span data-bk="pgno" className={cx("text-ui text-tk-ink-3 w-8 shrink-0 text-right", NUM)}>
      {pages?.at[k] ?? ""}
    </span>
  );
}

/** Shown while the book is laid out for the printer. */
export function Preparing() {
  return (
    <div
      data-bk="chrome"
      role="status"
      className="bg-tk-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="border-tk-line bg-tk-surface rounded-panel shadow-tk-float text-ui text-tk-ink flex flex-col gap-1 border px-5 py-4">
        <span className="font-semibold">Preparing the print edition…</span>
        <span className="text-tk-ink-3">Laying every figure out on A4 pages.</span>
      </div>
    </div>
  );
}

/** The line a live figure prints instead of its "try it live" buttons. */
export function LiveNote({ labels }: { labels: readonly string[] }) {
  return (
    <p data-bk="only" className="text-cap text-tk-ink-3 m-0">
      <span className="text-tk-ink font-semibold">Try on the live desk: </span>
      {labels.map((l, i) => (
        <Fragment key={l}>
          {i ? " · " : ""}
          {l}
        </Fragment>
      ))}
    </p>
  );
}
