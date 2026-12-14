/**
 * The lab request form on paper: the same sections and wording as the form on screen, filled from a request or
 * blank for downtime (numbered like the lab's paper forms). Drawn inside PrintPreview (lab-print.tsx) and printed
 * alone from a copy under <body>, as the lab report is.
 */
import type { MenuState } from "./lab-menu-data";
import type { Paper } from "./lab-print";
import type { Draft, MenuTest, ReqSection } from "./lab-request-data";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import { cx, NUM } from "@/components/tether-kit";
import { HOSPITAL, NOW } from "./lab-data";
import { menuSeed } from "./lab-menu-data";
import { CRITERIA, roundWord } from "./lab-orders-data";
import { PAPER } from "./lab-print";
import {
  akey,
  asked,
  COLLECTOR_WORD,
  isCulture,
  isOffered,
  isTransfusion,
  menuTests,
  questionsFor,
  QUICK,
  REQ_SECTION_WORD,
  REQ_SECTIONS,
  REQ_URGENCY_WORD,
  smsHeld,
} from "./lab-request-data";

const BOX = "inline-block size-[1.1em] shrink-0 border border-current text-center leading-[1em]";
const RULE = "border-tk-line border-b";

function Tick({ on }: { on?: boolean }) {
  return (
    <span aria-hidden className={BOX}>
      {on ? "✕" : ""}
    </span>
  );
}
function Opt({ on, children }: { on?: boolean; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Tick on={on} />
      <span className="sr-only">{on ? "ticked: " : "not ticked: "}</span>
      {children}
    </span>
  );
}
function Cell({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className={cx("flex min-h-[2.2em] flex-col gap-0.5 px-1.5 py-1", RULE)}>
      <span className="text-tk-ink-3 text-[0.8em]">{label}</span>
      <span className="text-tk-ink min-h-[1.2em]">{children}</span>
    </div>
  );
}
function Head({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-tk-ink m-0 mt-[0.8em] border-b border-current pb-0.5 text-[1.05em] font-semibold">
      {children}
    </h3>
  );
}

/** The tests a blank form lists per section: the ones the bench carries, the quick picks and the cultures. */
function blankTests(all: MenuTest[]) {
  return all.filter(
    (t) =>
      isOffered(t) &&
      !isTransfusion(t) &&
      (!!t.desk || (QUICK as readonly string[]).includes(t.id) || isCulture(t)),
  );
}

/** A filled request: the form's draft and its tests (lab-request-data.ts). */
export interface PaperRequest {
  draft: Draft;
  tests: MenuTest[];
}

/**
 * The request form's sheet body, no preview or dialog around it. Blank, it lists the menu's common tests per
 * section for downtime and carries the form number `no` (DF-xxxx); filled, `no` is the request number.
 * `menu` is the lab's test menu (the sample start's when omitted).
 */
export function RequestPaperForm({
  no,
  blank,
  request,
  menu,
}: {
  no: string;
  blank?: boolean;
  request?: PaperRequest;
  menu?: MenuState;
}) {
  const all = menuTests({ menu: menu ?? menuSeed() });
  const draft = blank || !request ? null : request.draft;
  const tests = draft ? request!.tests : [];
  const p = draft?.pt ?? null;
  const sex = p?.sex ?? "Female";
  const list = draft ? tests : blankTests(all);
  const id = no;
  const next = no;
  const sections = REQ_SECTIONS.filter((k) => list.some((t) => t.section === k));
  return (
    <article className="text-tk-ink flex flex-col">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-current pb-1">
        <div className="flex flex-col">
          <span className="font-semibold">Laboratory, {HOSPITAL}</span>
          <span className="text-[1.3em] font-semibold">Laboratory request form</span>
        </div>
        <div className={cx("flex flex-col items-end", NUM)}>
          {!draft ? (
            <>
              <span className="font-semibold">Form no. {next}</span>
              <span className="text-tk-ink-3 text-[0.85em]">
                For downtime: the lab enters it later
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold">Request {id}</span>
              <span className="text-tk-ink-3 text-[0.85em]">
                {NOW.day} 2026 · {NOW.time}
              </span>
            </>
          )}
        </div>
      </header>

      <Head>Patient</Head>
      <div className="grid grid-cols-3">
        <Cell label="Name">{p?.name}</Cell>
        <Cell label="Hospital number">{p ? (p.no ?? "Not given") : null}</Cell>
        <Cell label="Age · sex">{p ? `${p.age} · ${p.sex}` : null}</Cell>
        <Cell label="Ward or clinic">{draft?.ward}</Cell>
        <Cell label="Bed">{draft?.bed}</Cell>
        <Cell label="Date and time asked">{draft ? `11 Dec 2026 · ${NOW.time}` : null}</Cell>
      </div>

      <Head>Request</Head>
      <div className="grid grid-cols-3">
        <Cell label="Requester">{draft?.by}</Cell>
        <Cell label="Phone or extension">{draft?.contact}</Cell>
        <Cell label="Urgency">
          <span className="flex flex-wrap gap-x-3">
            {(["routine", "urgent", "emergency"] as const).map((u) => (
              <Opt key={u} on={draft?.urgency === u}>
                {REQ_URGENCY_WORD[u]}
              </Opt>
            ))}
          </span>
        </Cell>
      </div>
      <Cell label="Why urgent">{draft && draft.urgency !== "routine" ? draft.why : null}</Cell>
      <Cell label="Clinical question">{draft?.question}</Cell>
      <Cell label="Working diagnosis">{draft?.diagnosis}</Cell>

      <Head>Tests</Head>
      <div className="grid grid-cols-2 gap-x-4">
        {sections.map((k: ReqSection) => (
          <section key={k} className="flex flex-col gap-0.5 pt-1">
            <span className="font-semibold">{REQ_SECTION_WORD[k]}</span>
            {list
              .filter((t) => t.section === k)
              .map((t) => {
                const qs = !draft ? questionsFor(t, sex) : asked(t, sex, draft.answers);
                return (
                  <div key={t.id} className="flex flex-col">
                    <Opt on={!!draft}>{t.name}</Opt>
                    {qs.map((q) => (
                      <span key={q.id} className="text-tk-ink-2 pl-[1.6em] text-[0.9em]">
                        {q.ask}:{" "}
                        {!draft ? (
                          q.options ? (
                            <span className="inline-flex flex-wrap gap-x-2">
                              {q.options.map((o) => (
                                <Opt key={o}>{o}</Opt>
                              ))}
                            </span>
                          ) : (
                            "________________"
                          )
                        ) : (
                          (draft.answers[akey(t.id, q.id)] ?? "")
                        )}
                      </span>
                    ))}
                    {smsHeld(t) ? (
                      <span className="text-tk-ink-3 pl-[1.6em] text-[0.85em]">
                        Result not sent by SMS: the clinician gives it
                      </span>
                    ) : null}
                  </div>
                );
              })}
            {!draft ? <span className="text-tk-ink-2">Other: ______________________</span> : null}
          </section>
        ))}
      </div>
      {!draft ? (
        <p className="text-tk-ink-3 m-0 pt-1 text-[0.85em]">
          Blood transfusion goes on the transfusion request, not this form.
        </p>
      ) : null}

      <Head>Collection</Head>
      <div className="grid grid-cols-3">
        <Cell label="Collected by">
          <span className="flex flex-wrap gap-x-3">
            {(["ward", "lab"] as const).map((c) => (
              <Opt key={c} on={draft?.collector === c}>
                {COLLECTOR_WORD[c]}
              </Opt>
            ))}
          </span>
        </Cell>
        <Cell label="When">{draft?.round ? roundWord(draft.round) : null}</Cell>
        <Cell label="Collected at · initials">____:____ · ______</Cell>
      </div>

      <Head>Lab use only</Head>
      <div className="grid grid-cols-3">
        <Cell label="Received at · by">____:____ · ______</Cell>
        <Cell label="Specimen numbers (LB)" />
        <Cell label="Accepted">
          <span className="flex flex-wrap gap-x-3">
            <Opt>Yes</Opt>
            <Opt>Rejected</Opt>
          </span>
        </Cell>
      </div>
      <Cell label="If rejected, why">
        <span className="flex flex-wrap gap-x-3 text-[0.9em]">
          {CRITERIA.map((c) => (
            <Opt key={c.id}>{c.word}</Opt>
          ))}
        </span>
      </Cell>
      <p className="text-tk-ink-3 m-0 pt-1 text-[0.8em]">
        Sample form for the demo, not CSO-signed. HIV, hepatitis B and syphilis results are not sent
        to the patient by SMS.
      </p>
    </article>
  );
}

/* ─── Print: the copy under <body>, printed alone ─────────────────────────────────────────────────── */

function printCss(paper: Paper, head: string) {
  const [top, side, bottom] = PAPER[paper].m;
  const who = `"${head.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  return `.lab-request-print{display:none}
@media print{
@page{size:${paper};margin:${top}mm ${side}mm ${bottom}mm;
@top-left{content:${who};font:8pt system-ui,sans-serif;color:#000}
@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt system-ui,sans-serif;color:#000}}
html,body{background:#fff!important;color:#000!important;color-scheme:light!important;overflow:visible!important;height:auto!important}
body>*:not(.lab-request-print){display:none!important}
.lab-request-print{display:block!important;font:${PAPER[paper].pt}pt/1.35 system-ui,sans-serif}
.lab-request-print *{color:#000!important;background:transparent!important;border-color:#000!important;box-shadow:none!important}
.lab-request-print section{break-inside:avoid}
}`;
}

export function PrintCopy({
  paper,
  head,
  children,
}: {
  paper: Paper;
  head: string;
  children: ReactNode;
}) {
  return createPortal(
    <div className="lab-request-print">
      <style>{printCss(paper, head)}</style>
      {children}
    </div>,
    document.body,
  );
}
