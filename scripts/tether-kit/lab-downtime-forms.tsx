"use client";

/**
 * Downtime → Print forms: every paper form the lab works from when the system is down, each printable blank or
 * filled from today's desk (print today's worklist before going down). Opening one shows the sheets in a centred
 * dialog with the A4/A5 preview (lab-print.tsx); Print sends a copy portalled under <body> to the printer, as the
 * lab report does. Numbered result slips take the next DF numbers and are recorded in `s.forms`; the reception
 * log's downtime lab numbers are recorded with the print. The sheets are in lab-downtime-forms-sheets.tsx.
 */
import type { LabState } from "./lab-data";
import type { Bench, FormId } from "./lab-downtime-forms-data";
import type { Doc } from "./lab-downtime-forms-sheets";
import type { Paper } from "./lab-print";
import type { ReactNode } from "react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { PrinterIcon } from "lucide-react";

import { Button, CountStepper, cx, ICON, NUM, Segments, Tag } from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog } from "./desk-frame";
import { CARD } from "./desk-parts";
import { log, NOW, test, useLab } from "./lab-data";
import { fmtNo, formNo } from "./lab-downtime-data";
import {
  BENCH_WORD,
  BENCHES,
  formDef,
  FORMS,
  issueTo,
  labNo,
  metrics,
  nextForms,
  nextLabNo,
  onBench,
  todayCount,
} from "./lab-downtime-forms-data";
import {
  benchWorksheet,
  BRAND,
  criticalLog,
  qcLog,
  rangesCard,
  receptionLog,
  resultSlips,
  tempLog,
} from "./lab-downtime-forms-sheets";
import { PAPER, PrintPreview } from "./lab-print";
import { RequestPaperForm } from "./lab-request-print";

/* ─── Print: the copy under <body>, printed alone ─────────────────────────────────────────────────── */

const cssText = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
function printCss(head: string, paper: Paper) {
  const [t, x, b] = PAPER[paper].m;
  return `.dtf-print{display:none}
@media print{
@page{size:${paper};margin:${t}mm ${x}mm ${b}mm;
@top-left{content:${cssText(head)};font:8pt system-ui,sans-serif;color:#000}
@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt system-ui,sans-serif;color:#000}}
html,body{background:#fff!important;color:#000!important;color-scheme:light!important;overflow:visible!important;height:auto!important}
body>*:not(.dtf-print){display:none!important}
.dtf-print{display:block!important;font:${PAPER[paper].pt}pt/1.35 system-ui,sans-serif}
.dtf-print *{color:#000!important;border-color:#000!important;background:transparent!important;box-shadow:none!important}
.dtf-print .dtf-sheet{break-after:page;break-inside:avoid}
.dtf-print .dtf-sheet:last-child{break-after:auto}
}`;
}
function PrintCopy({ head, paper, children }: { head: string; paper: Paper; children: ReactNode }) {
  return createPortal(
    <div className="dtf-print">
      <style>{printCss(head, paper)}</style>
      {children}
    </div>,
    document.body,
  );
}

/* ─── Building a form ─────────────────────────────────────────────────────────────────────────────── */

interface Opts {
  paper: Paper;
  today: boolean;
  /** Blank numbered slips, or sheets of a blank log. */
  count: number;
  bench: Bench;
  nos: string[];
  labStart: number;
}
/** The slips' specimens when filled from the bench: in the lab, not referred, not yet resulted. */
const slipSpecs = (s: LabState) => onBench(s).filter((x) => test(x.test).section !== "ref");

function build(id: FormId, s: LabState, o: Opts): Doc {
  const m = metrics(o.paper);
  switch (id) {
    case "reception":
      return receptionLog(m, s, { today: o.today, sheets: o.count, start: o.labStart });
    case "worksheet":
      return benchWorksheet(m, s, { today: o.today, bench: o.bench, sheets: o.count });
    case "slip":
      return resultSlips(
        m,
        s,
        o.nos.map((no, i) => ({ no, sp: o.today ? slipSpecs(s)[i] : undefined })),
      );
    case "criticals":
      return criticalLog(m, s, { today: o.today, sheets: o.count });
    case "qc":
      return qcLog(m, s, { today: o.today, sheets: o.count });
    case "temps":
      return tempLog(m, s, { today: o.today });
    case "ranges":
      return rangesCard(m, s);
    default:
      return {
        running: `${BRAND} · Lab request form`,
        sheets: [
          <RequestPaperForm
            key="request"
            blank
            menu={s.menu}
            no={fmtNo(Math.max(0, ...s.forms.map((f) => formNo(f.no))) + 1)}
          />,
        ],
      };
  }
}

/* ─── The print dialog ────────────────────────────────────────────────────────────────────────────── */

/** Blank logs print by the sheet; the slip by the form; the rest one way. */
const BY_SHEET: FormId[] = ["reception", "criticals", "qc"];

function FormPrintDialog({
  id,
  today,
  onClose,
}: {
  id: FormId;
  today: boolean;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const def = formDef(id)!;
  const [paper, setPaper] = useState<Paper>("A4");
  const [count, setCount] = useState(id === "slip" ? 10 : 1);
  const [bench, setBench] = useState<Bench>("haem");
  const [nos, setNos] = useState<string[] | null>(null);
  const [labStart, setLabStart] = useState<number | null>(null);
  const to = issueTo(s);
  const want = id === "slip" ? (today ? slipSpecs(s).length : count) : 0;
  const shownNos = nos ?? nextForms(s, want);
  const start = labStart ?? nextLabNo(s);
  const doc = build(id, s, { paper, today, count, bench, nos: shownNos, labStart: start });
  const name = id === "worksheet" ? `${def.name} · ${BENCH_WORD[bench]}` : def.name;
  const title = `${name} · ${def.single ? "print" : today ? "with today's work" : "blank"}`;
  const print = () => {
    const again = id === "slip" ? !!nos : false;
    mut((d) => {
      let what = `Downtime form · ${name}${today ? " · with today's work" : " · blank"} · ${paper}`;
      if (id === "slip") {
        what = `Downtime forms ${shownNos[0]} to ${shownNos.at(-1)} · result slips${today ? ", filled from the bench" : ""}`;
        if (!again)
          for (const no of shownNos) d.forms.push({ no, state: to.state, period: to.period });
      }
      if (id === "reception" && doc.labNos)
        what = `Downtime reception log ${labNo(doc.labNos[0])} to ${labNo(doc.labNos[1])}`;
      d.prints.unshift({ at: `today ${NOW.time}`, what, by: me });
      log(d, me, "Downtime", again ? "Reprinted downtime forms" : "Printed downtime forms", what);
    });
    if (id === "slip") setNos(shownNos);
    if (id === "reception") setLabStart(start);
    say(
      id === "slip" && !again
        ? `${shownNos.length} numbered slip${shownNos.length === 1 ? "" : "s"} sent to the printer, ${to.word}.`
        : "Sent to the printer. The print is in the audit trail.",
    );
    try {
      window.print();
    } catch {
      /* A browser without printing still keeps the record. */
    }
  };
  const none = !def.single && today && todayCount(s, id, bench) === 0;
  return (
    <FormDialog open wide onClose={onClose} title={title}>
      <div className="flex flex-wrap items-end gap-3">
        <Segments<Paper>
          label="Paper size"
          value={paper}
          onChange={setPaper}
          options={[
            { value: "A4", label: "A4" },
            { value: "A5", label: "A5" },
          ]}
        />
        {id === "slip" && !today ? (
          <span className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">How many forms</span>
            <CountStepper
              label="How many forms"
              value={count}
              onChange={setCount}
              min={1}
              max={50}
              disabledReason={
                nos ? "These numbers are issued; close and open again for more" : undefined
              }
            />
          </span>
        ) : null}
        {BY_SHEET.includes(id) && !today ? (
          <span className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Sheets</span>
            <CountStepper label="Sheets" value={count} onChange={setCount} min={1} max={10} />
          </span>
        ) : null}
        <Button
          size="s"
          tone="primary"
          icon={<PrinterIcon {...ICON} className="size-4" />}
          disabledReason={
            none ? "Nothing from today to fill it with. Print it blank instead." : undefined
          }
          onClick={print}
        >
          {nos ? "Print again" : "Print"}
        </Button>
      </div>
      {id === "worksheet" ? (
        <ChipPick<Bench>
          label="Bench"
          value={bench}
          onChange={setBench}
          options={BENCHES.map((b) => ({ value: b, label: BENCH_WORD[b] }))}
        />
      ) : null}
      {id === "slip" && shownNos.length ? (
        <span className="text-cap text-tk-ink-2">
          Numbers{" "}
          <span className={cx("text-tk-ink font-medium", NUM)}>
            {shownNos[0]}
            {shownNos.length > 1 ? ` to ${shownNos.at(-1)}` : ""}
          </span>
          , each used once: {nos ? "recorded" : "recorded on print"}, {to.word}. Each number prints
          a ward copy and a lab copy.
        </span>
      ) : null}
      {id === "reception" && doc.labNos ? (
        <span className="text-cap text-tk-ink-2">
          Downtime lab numbers{" "}
          <span className={cx("text-tk-ink font-medium", NUM)}>
            {labNo(doc.labNos[0])} to {labNo(doc.labNos[1])}
          </span>
          , recorded with the print so the next log carries on from them.
        </span>
      ) : null}
      {id === "request" ? (
        <span className="text-cap text-tk-ink-2">
          The request form is built by the request tool; this sheet stands in until it is linked.
        </span>
      ) : null}
      <PrintPreview paper={paper} head={doc.running}>
        {doc.sheets}
      </PrintPreview>
      <PrintCopy head={doc.running} paper={paper}>
        {doc.sheets}
      </PrintCopy>
    </FormDialog>
  );
}

/* ─── The view ────────────────────────────────────────────────────────────────────────────────────── */

const TODAY_WORD: Partial<Record<FormId, (n: number) => string>> = {
  reception: (n) => `${n} specimen${n === 1 ? "" : "s"} waiting to be received`,
  worksheet: (n) => `${n} specimen${n === 1 ? "" : "s"} on the benches; choose the bench`,
  slip: (n) => `${n} specimen${n === 1 ? "" : "s"} on the bench: one numbered slip each`,
  criticals: (n) => `${n} critical${n === 1 ? "" : "s"} not yet acknowledged`,
  qc: (n) => `${n} QC plan${n === 1 ? "" : "s"}, with their levels and lots`,
  temps: (n) => `${n} unit${n === 1 ? "" : "s"} and rooms, with today's readings`,
};

export function PrintFormsView({ open }: { open?: string }) {
  const { s, setView } = useLab();
  const first = open && formDef(open) ? { id: open as FormId, today: false } : null;
  const [ask, setAsk] = useState<{ id: FormId; today: boolean } | null>(first);
  const to = issueTo(s);
  const blank = s.forms.filter((f) => f.state === "reserved").length;
  const close = () => {
    setAsk(null);
    if (open) setView("downtime", "print");
  };
  return (
    <>
      <span className="text-cap text-tk-ink-3 -mt-2">
        Numbered slips print {to.word} · <span className={NUM}>{blank}</span> blank numbered slip
        {blank === 1 ? "" : "s"} in stock
      </span>
      <section aria-label="Paper forms kit" className={CARD}>
        <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
          {FORMS.map((f) => {
            const n = f.id === "worksheet" ? onBench(s).length : todayCount(s, f.id);
            return (
              <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
                <span className="flex min-w-0 flex-1 basis-72 flex-col gap-0.5">
                  <span className="text-ui text-tk-ink flex flex-wrap items-center gap-1.5 font-medium">
                    {f.name}
                    {f.numbered ? <Tag>Numbered</Tag> : null}
                  </span>
                  <span className="text-cap text-tk-ink-2">{f.use}</span>
                  <span className="text-cap text-tk-ink-3">
                    {f.who}
                    {f.single ? "" : ` · today: ${TODAY_WORD[f.id]?.(n) ?? f.today}`}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {f.single ? (
                    <Button
                      size="s"
                      icon={<PrinterIcon {...ICON} className="size-4" />}
                      onClick={() => setAsk({ id: f.id, today: false })}
                    >
                      Print
                    </Button>
                  ) : (
                    <>
                      <Button size="s" onClick={() => setAsk({ id: f.id, today: false })}>
                        Print blank
                      </Button>
                      <Button
                        size="s"
                        icon={<PrinterIcon {...ICON} className="size-4" />}
                        disabledReason={
                          f.id !== "worksheet" && n === 0
                            ? "Nothing from today to fill it with"
                            : undefined
                        }
                        onClick={() => setAsk({ id: f.id, today: true })}
                      >
                        Print with today&rsquo;s work
                      </Button>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {ask ? (
        <FormPrintDialog
          key={`${ask.id}-${ask.today}`}
          id={ask.id}
          today={ask.today}
          onClose={close}
        />
      ) : null}
    </>
  );
}
