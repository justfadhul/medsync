/**
 * The Tether Labs Manual (preview page "manual"): a book about the Lab Desk, for the people who work in a hospital
 * laboratory and those who send it work. Its figures are the desk's own pages and parts over the demo seed.
 * Always in the record look and the Harbour colours.
 */
import type { Block, Chapter } from "./lab-manual-parts";
import type { PageMap } from "./lab-manual-print";
import { Fragment, useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  ListIcon,
  PrinterIcon,
  SearchIcon,
} from "lucide-react";

import { Button, cx, FOCUS, ICON, NUM } from "@/components/tether-kit";
import { HOSPITAL, NOW } from "./lab-data";
import { APP } from "./lab-manual-app";
import { CH01 } from "./lab-manual-ch01";
import { CH04 } from "./lab-manual-ch04";
import { CH07 } from "./lab-manual-ch07";
import { CH10 } from "./lab-manual-ch10";
import { CH13 } from "./lab-manual-ch13";
import { CH16 } from "./lab-manual-ch16";
import { CH17 } from "./lab-manual-ch17";
import { CH20 } from "./lab-manual-ch20";
import { CH23 } from "./lab-manual-ch23";
import { CH27 } from "./lab-manual-ch27";
import { CH30 } from "./lab-manual-ch30";
import { CH32 } from "./lab-manual-ch32";
import { Callout, Figure, Inline, parse } from "./lab-manual-parts";
import {
  bookCss,
  chWord,
  isAppendix,
  PartPage,
  partsOf,
  Preparing,
  PrintFront,
  SecPage,
  usePrintEdition,
} from "./lab-manual-print";

const CHAPTERS: Chapter[] = [
  ...CH01,
  ...CH04,
  ...CH07,
  ...CH10,
  ...CH13,
  ...CH16,
  ...CH17,
  ...CH20,
  ...CH23,
  ...CH27,
  ...CH30,
  ...CH32,
  ...APP,
];

const EDITION = "First edition, draft for review";
const DATE = "December 2026";

type Theme = "auto" | "light" | "dark";

interface Built {
  ch: Chapter;
  blocks: Block[];
  /** Section numbers by heading id: "4.2". */
  sec: Record<string, string>;
}

function build(): Built[] {
  return CHAPTERS.map((ch) => {
    const blocks = parse(ch.body, ch.id);
    const sec: Record<string, string> = {};
    let k = 0;
    for (const b of blocks) if (b.t === "h2") sec[b.id] = `${ch.n}.${++k}`;
    return { ch, blocks, sec };
  });
}

interface Hit {
  href: string;
  where: string;
  text: string;
}
function hitsOf(books: Built[]): Hit[] {
  const out: Hit[] = [];
  for (const { ch, blocks, sec } of books) {
    const where = ch.n.length === 1 && /[A-Z]/.test(ch.n) ? `Appendix ${ch.n}` : `Chapter ${ch.n}`;
    out.push({ href: `#${ch.id}`, where, text: ch.title });
    for (const b of blocks) {
      if (b.t === "h2") out.push({ href: `#${b.id}`, where: `${sec[b.id]}`, text: b.text });
      else if (b.t === "h3") out.push({ href: `#${b.id}`, where, text: b.text });
      else if (b.t === "fig" && ch.figs?.[b.key])
        out.push({
          href: `#${ch.id}-fig-${b.no}`,
          where: `Figure ${ch.n}.${b.no}`,
          text: ch.figs[b.key]!.caption.replace(/\*\*|`/g, ""),
        });
    }
  }
  return out;
}

/**
 * A chapter opener, after the textbook and field-guide pattern: a large chapter number, the part as a kicker, the
 * title, and an "In this chapter" list of its numbered sections with how many figures it holds.
 */
function ChapterOpener({ b, pages }: { b: Built; pages: PageMap | null }) {
  const { ch, blocks, sec } = b;
  const heads = blocks.filter((x): x is Extract<Block, { id: string }> => x.t === "h2");
  const figs = blocks.filter((x) => x.t === "fig").length;
  return (
    <header
      data-bk="opener"
      className="border-tk-line-strong flex flex-col gap-3 border-t-2 pt-4 pb-2"
    >
      <div className="flex items-end gap-4">
        <span
          aria-hidden
          className={cx("text-tk-ink-4 text-[3.5rem] leading-none font-semibold", NUM)}
        >
          {ch.n}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-cap text-tk-ink-3">
            {ch.part} · {chWord(ch)}
          </span>
          <h2
            id={`${ch.id}-t`}
            className="text-tk-ink m-0 text-[1.75rem] leading-[2.125rem] font-semibold"
          >
            {ch.title}
          </h2>
        </div>
      </div>
      {heads.length > 1 ? (
        <nav
          data-bk="toc"
          aria-label={`In ${chWord(ch)}`}
          className="bg-tk-sunk rounded-card flex max-w-[70ch] flex-col gap-1.5 px-4 py-3"
        >
          <span className="text-cap text-tk-ink-3">
            In this chapter · {heads.length} sections · {figs} figure{figs === 1 ? "" : "s"}
          </span>
          <ol className="m-0 grid list-none gap-x-6 gap-y-1 p-0 md:grid-cols-2">
            {heads.map((h) => (
              <li key={h.id} className="flex min-w-0 gap-2">
                <span className={cx("text-ui text-tk-ink-3 w-10 shrink-0", NUM)}>{sec[h.id]}</span>
                <a
                  href={`#${h.id}`}
                  className={cx(
                    "text-ui text-tk-ink-2 hover:text-tk-ink rounded-ctl min-w-0",
                    FOCUS,
                  )}
                >
                  {h.text}
                </a>
                <SecPage pages={pages} k={h.id} />
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
    </header>
  );
}

function Blocks({ b }: { b: Built }) {
  const { ch, blocks, sec } = b;
  return (
    <>
      {blocks.map((x, i) => {
        switch (x.t) {
          case "h2":
            return (
              <h3
                key={i}
                id={x.id}
                data-pg={x.id}
                className="text-head text-tk-ink border-tk-line m-0 mt-6 max-w-[70ch] scroll-mt-16 border-t pt-4 font-semibold print:break-after-avoid"
              >
                <span className={cx("text-tk-ink-3 mr-2", NUM)}>{sec[x.id]}</span>
                {x.text}
              </h3>
            );
          case "h3":
            return (
              <h4
                key={i}
                id={x.id}
                className="text-title text-tk-ink m-0 mt-3 max-w-[70ch] scroll-mt-16 font-semibold print:break-after-avoid"
              >
                {x.text}
              </h4>
            );
          case "p":
            return (
              <p key={i} className="text-body text-tk-ink-2 m-0 max-w-[70ch]">
                <Inline text={x.text} />
              </p>
            );
          case "ul":
          case "ol": {
            const L = x.t === "ul" ? "ul" : "ol";
            return (
              <L
                key={i}
                className={cx(
                  "text-body text-tk-ink-2 m-0 flex max-w-[70ch] flex-col gap-1 pl-5",
                  x.t === "ul" ? "list-disc" : "list-decimal",
                )}
              >
                {x.items.map((it, j) => (
                  <li key={j} className="pl-1">
                    <Inline text={it} />
                  </li>
                ))}
              </L>
            );
          }
          case "table":
            return (
              <div
                key={i}
                data-bk="table"
                className="border-tk-line rounded-card max-w-[56rem] min-w-0 overflow-x-auto border print:break-inside-avoid"
              >
                <table className="text-ui w-full border-collapse">
                  <thead className="bg-tk-sunk">
                    <tr>
                      {x.head.map((h, j) => (
                        <th
                          key={j}
                          scope="col"
                          className="text-cap text-tk-ink px-2.5 py-1.5 text-left align-bottom font-semibold"
                        >
                          <Inline text={h} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-tk-line divide-y">
                    {x.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td
                            key={k}
                            className={cx(
                              "text-tk-ink-2 px-2.5 py-1.5 align-top [overflow-wrap:anywhere]",
                              k === 0 && "text-tk-ink",
                              NUM,
                            )}
                          >
                            <Inline text={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "call":
            return (
              <Callout key={i} kind={x.kind}>
                {x.text.map((t, j) =>
                  t.startsWith("- ") ? (
                    <span key={j} className="flex gap-1.5">
                      <span aria-hidden="true">·</span>
                      <span>
                        <Inline text={t.slice(2)} />
                      </span>
                    </span>
                  ) : (
                    <span key={j}>
                      <Inline text={t} />
                    </span>
                  ),
                )}
              </Callout>
            );
          case "fig": {
            const def = ch.figs?.[x.key];
            if (!def)
              return (
                <p key={i} className="text-cap text-tk-ink-3 m-0">
                  Figure {ch.n}.{x.no} is missing ({x.key}).
                </p>
              );
            return (
              <Figure key={i} chapter={ch.n} no={x.no} def={def} id={`${ch.id}-fig-${x.no}`} />
            );
          }
          case "x": {
            const r = ch.blocks?.[x.key];
            return <Fragment key={i}>{r ? r() : null}</Fragment>;
          }
        }
      })}
    </>
  );
}

function Contents({ books, here, onPick }: { books: Built[]; here: string; onPick?: () => void }) {
  return (
    <nav aria-label="Contents" className="flex flex-col gap-0.5">
      {books.map(({ ch }, i) => {
        const head = i === 0 || books[i - 1]!.ch.part !== ch.part ? ch.part : null;
        return (
          <Fragment key={ch.id}>
            {head ? (
              <span className="text-cap text-tk-ink-3 mt-3 mb-0.5 px-2 font-medium first:mt-0">
                {head}
              </span>
            ) : null}
            <a
              href={`#${ch.id}`}
              onClick={onPick}
              aria-current={here === ch.id ? "location" : undefined}
              className={cx(
                "text-ui rounded-ctl flex gap-2 px-2 py-1 transition-colors duration-100 ease-(--ease-tk)",
                FOCUS,
                here === ch.id
                  ? "bg-tk-sunk text-tk-ink font-medium"
                  : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
              )}
            >
              <span className={cx("text-tk-ink-3 w-5 shrink-0 text-right", NUM)}>{ch.n}</span>
              <span className="min-w-0">{ch.title}</span>
            </a>
          </Fragment>
        );
      })}
    </nav>
  );
}

function Find({ hits }: { hits: Hit[] }) {
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length
    ? hits
        .filter((h) => words.every((w) => `${h.text} ${h.where}`.toLowerCase().includes(w)))
        .slice(0, 12)
    : [];
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-80">
      <label className="border-tk-line bg-tk-surface rounded-ctl focus-within:border-tk-accent flex items-center gap-1.5 border px-2 py-1">
        <SearchIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
        <span className="sr-only">Search the headings and figures</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQ("");
          }}
          placeholder="Search headings and figures"
          className="text-ui text-tk-ink placeholder:text-tk-ink-3 min-w-0 flex-1 bg-transparent outline-none"
        />
      </label>
      {words.length ? (
        <div className="border-tk-line bg-tk-surface rounded-card shadow-tk-float absolute top-full right-0 left-0 z-30 mt-1 flex max-h-96 flex-col overflow-y-auto border p-1 sm:left-auto sm:w-[26rem]">
          {found.length ? (
            found.map((h) => (
              <a
                key={h.href + h.text}
                href={h.href}
                onClick={() => setQ("")}
                className={cx("rounded-ctl hover:bg-tk-hover flex flex-col px-2 py-1.5", FOCUS)}
              >
                <span className="text-ui text-tk-ink">{h.text}</span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>{h.where}</span>
              </a>
            ))
          ) : (
            <span className="text-ui text-tk-ink-3 px-2 py-1.5">
              No heading or figure matches. Try one word, such as Westgard or critical.
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}

const THEMES: { id: Theme; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const BOOKS = build();
const HITS = hitsOf(BOOKS);
const PARTS = partsOf(CHAPTERS);
const PRINT_CSS = bookCss(BOOKS);

export function LabManualSite() {
  const books = BOOKS;
  const hits = HITS;
  const [theme, setTheme] = useState<Theme>("auto");
  const [here, setHere] = useState(books[0]!.ch.id);
  const [menu, setMenu] = useState(false);
  const { pages, busy, only, print } = usePrintEdition();

  /* Harbour, always, in the record look; keyed on the root so the desk's dialogs follow. */
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-tk-look", "mono");
    root.setAttribute("data-tk-palette", "harbour");
    document.title = "Tether Labs Manual";
  }, []);
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  /* The running head follows the chapter at the top of the screen. */
  useEffect(() => {
    const els = books
      .map((b) => document.getElementById(b.ch.id))
      .filter((x): x is HTMLElement => !!x);
    const io = new IntersectionObserver(
      (es) => {
        const vis = es.filter((e) => e.isIntersecting);
        if (vis.length) setHere(vis[vis.length - 1]!.target.id);
      },
      { rootMargin: "-56px 0px -70% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [books]);

  const cur = books.find((b) => b.ch.id === here)?.ch ?? books[0]!.ch;
  const figs = books.reduce((n, b) => n + b.blocks.filter((x) => x.t === "fig").length, 0);
  const counts = `${books.filter((b) => !isAppendix(b.ch)).length} chapters, ${
    books.filter((b) => isAppendix(b.ch)).length
  } appendices, ${figs} figures`;

  return (
    <div data-bk="root" className="bg-tk-bg text-tk-ink font-tk min-h-screen">
      <style>{PRINT_CSS}</style>
      {busy ? <Preparing /> : null}
      <header
        data-bk="chrome"
        className="border-tk-line bg-tk-surface sticky top-0 z-20 border-b print:hidden"
      >
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2">
          <a
            href="#top"
            className={cx(
              "text-ui text-tk-ink rounded-ctl flex items-center gap-1.5 font-semibold",
              FOCUS,
            )}
          >
            <BookOpenIcon {...ICON} className="size-4" />
            Tether Labs Manual
          </a>
          <span className="text-ui text-tk-ink-3 hidden min-w-0 flex-1 md:block">
            {chWord(cur)} · {cur.title}
          </span>
          <Find hits={hits} />
          <div role="group" aria-label="Theme" className="flex items-center gap-0.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={theme === t.id}
                onClick={() => setTheme(t.id)}
                className={cx(
                  "text-cap rounded-ctl px-2 py-1 transition-colors duration-100 ease-(--ease-tk)",
                  FOCUS,
                  theme === t.id
                    ? "bg-tk-sunk text-tk-ink font-medium"
                    : "text-tk-ink-3 hover:text-tk-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <Button
            size="s"
            icon={<PrinterIcon {...ICON} className="size-3.5" />}
            busy={busy}
            onClick={() => print()}
          >
            Print
          </Button>
        </div>
        <div className="border-tk-line border-t px-4 py-1.5 md:hidden">
          <button
            type="button"
            aria-expanded={menu}
            onClick={() => setMenu((x) => !x)}
            className={cx(
              "text-ui text-tk-ink-2 rounded-ctl flex w-full items-center gap-1.5 text-left",
              FOCUS,
            )}
          >
            <ListIcon {...ICON} className="size-3.5 shrink-0" />
            <span className="min-w-0 flex-1">
              {chWord(cur)} · {cur.title}
            </span>
            <span className="text-cap text-tk-ink-3">{menu ? "Close" : "Contents"}</span>
          </button>
          {menu ? (
            <div className="mt-2 max-h-[60vh] overflow-y-auto pb-2">
              <Contents books={books} here={here} onPick={() => setMenu(false)} />
            </div>
          ) : null}
        </div>
      </header>

      <div
        data-bk="grid"
        className="mx-auto grid max-w-[90rem] gap-8 px-4 md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)]"
      >
        <aside data-bk="chrome" className="hidden md:block print:hidden">
          <div className="sticky top-14 max-h-[calc(100vh-4.5rem)] overflow-y-auto py-6 pr-1">
            <Contents books={books} here={here} />
          </div>
        </aside>

        <main id="top" data-bk="main" className="flex min-w-0 flex-col gap-16 py-8">
          {only ? null : (
            <PrintFront
              parts={PARTS}
              pages={pages}
              edition={EDITION}
              date={DATE}
              hospital={HOSPITAL}
              clock={`${NOW.day}, ${NOW.time}`}
              counts={counts}
            />
          )}
          <section
            data-bk="chrome"
            aria-label="Cover"
            className="border-tk-line bg-tk-surface rounded-panel flex flex-col gap-6 border p-6 sm:p-10 print:min-h-[90vh] print:border-0"
          >
            <div className="text-ui text-tk-ink-3 flex items-center gap-2">
              <span className="bg-tk-ink text-tk-surface rounded-mark text-cap px-1.5 py-0.5 font-semibold">
                Lb
              </span>
              Tether · Lab Desk
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="text-tk-ink m-0 text-[2.5rem] leading-[1.1] font-semibold tracking-tight sm:text-[3.25rem]">
                Tether Labs
              </h1>
              <p className="text-head text-tk-ink-2 m-0">Laboratory manual</p>
            </div>
            <p className="text-body text-tk-ink-2 m-0 max-w-[62ch]">
              How the Lab Desk works and why, from the request form on the ward to the result in the
              doctor&apos;s hands, and every quality control rule in between. For laboratory
              technologists and technicians, reception, the laboratory lead and quality officer, and
              the clinicians and nurses who send work to the laboratory.
            </p>
            <dl className="text-ui grid max-w-[40rem] grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5">
              <dt className="text-tk-ink-3">Edition</dt>
              <dd className="text-tk-ink m-0">{EDITION}</dd>
              <dt className="text-tk-ink-3">Date</dt>
              <dd className="text-tk-ink m-0">{DATE}</dd>
              <dt className="text-tk-ink-3">Hospital</dt>
              <dd className="text-tk-ink m-0">{HOSPITAL} (demo; invented for this prototype)</dd>
              <dt className="text-tk-ink-3">Demo clock</dt>
              <dd className="text-tk-ink m-0">
                {NOW.day}, {NOW.time}
              </dd>
              <dt className="text-tk-ink-3">In this book</dt>
              <dd className={cx("text-tk-ink m-0", NUM)}>{counts}</dd>
            </dl>
            <p className="text-cap text-tk-ink-3 m-0 max-w-[62ch]">
              Every patient, specimen, number and person in the figures is invented demo data. The
              figures are the desk&apos;s own pages and parts, live: you can click them and open
              their dialogs, and nothing you do leaves the figure. Sample rules that are not signed
              by the Clinical Safety Officer say so where they appear.
            </p>
          </section>

          {books.map((b, i) => {
            const prev = books[i - 1]?.ch;
            const next = books[i + 1]?.ch;
            const part =
              prev?.part !== b.ch.part ? PARTS.find((p) => p.chapters[0] === b.ch) : null;
            return (
              <Fragment key={b.ch.id}>
                {part && !only ? <PartPage part={part} pages={pages} /> : null}
                <section
                  id={b.ch.id}
                  data-bk="ch"
                  data-pg={b.ch.id}
                  data-bk-skip={only && only !== b.ch.id ? "" : undefined}
                  aria-labelledby={`${b.ch.id}-t`}
                  className="flex scroll-mt-14 flex-col gap-4 print:break-before-page"
                >
                  <ChapterOpener b={b} pages={pages} />
                  <Blocks b={b} />
                  <nav
                    data-bk="chrome"
                    aria-label={`Around ${chWord(b.ch)}`}
                    className="border-tk-line mt-4 flex flex-wrap justify-between gap-3 border-t pt-3 print:hidden"
                  >
                    {prev ? (
                      <a
                        href={`#${prev.id}`}
                        className={cx(
                          "text-ui text-tk-ink-2 hover:text-tk-ink rounded-ctl flex items-center gap-1.5",
                          FOCUS,
                        )}
                      >
                        <ArrowLeftIcon {...ICON} className="size-3.5 shrink-0" />
                        {chWord(prev)} · {prev.title}
                      </a>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => print(b.ch.id)}
                      className={cx(
                        "text-ui text-tk-ink-3 hover:text-tk-ink rounded-ctl flex items-center gap-1.5",
                        FOCUS,
                      )}
                    >
                      <PrinterIcon {...ICON} className="size-3.5 shrink-0" />
                      Print this chapter
                    </button>
                    {next ? (
                      <a
                        href={`#${next.id}`}
                        className={cx(
                          "text-ui text-tk-ink-2 hover:text-tk-ink rounded-ctl flex items-center gap-1.5 text-right",
                          FOCUS,
                        )}
                      >
                        {chWord(next)} · {next.title}
                        <ArrowRightIcon {...ICON} className="size-3.5 shrink-0" />
                      </a>
                    ) : null}
                  </nav>
                </section>
              </Fragment>
            );
          })}
          <p data-bk="chrome" className="text-cap text-tk-ink-3 m-0">
            Tether Labs Manual · {EDITION} · {DATE}. A prototype&apos;s manual: the desk it
            describes is a preview with invented data, and the rules marked as samples are not
            signed.
          </p>
        </main>
      </div>
    </div>
  );
}
