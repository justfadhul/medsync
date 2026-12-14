/**
 * A culture's report as the ward reads it, on screen and on paper: the laboratory and status, the patient as FAMILY,
 * Given with the hospital number, the specimen and its times, microscopy in words, each organism, the susceptibility
 * table of only what the cascade reports (a selective report, and it says so), comments, the critical call record,
 * who authorised it and when, and the breakpoint standard. Same layout as the patient report in lab-report.tsx.
 * Print opens a preview in the same dialog (lab-print.tsx); the real print is a copy portalled under <body> with
 * its own print stylesheet. Release and its gates stay as they were in lab-micro-dialogs.tsx.
 */
import type { Culture, Report } from "./lab-micro-data";
import type { Paper } from "./lab-print";
import type { ReactNode } from "react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { PrinterIcon } from "lucide-react";

import { Button, Code, cx, ICON, NUM, Segments, StatusTag, Tag } from "@/components/tether-kit";
import { FormDialog, Inset, TextField } from "./desk-frame";
import { PeekHead } from "./desk-parts";
import { HOSPITAL, log, NOW, ptLine, PTS, useLab } from "./lab-data";
import {
  ABS,
  BP_STANDARD,
  firstFlag,
  FIVE_DAYS,
  GROWTH_WORD,
  hoursWord,
  incubated,
  org,
  QUANT_WORD,
  readPanel,
  reportText,
  SPEC_WORD,
  ttp,
  whenWord,
} from "./lab-micro-data";
import { AstPanel } from "./lab-micro-sens";
import { PrintPreview } from "./lab-print";

const LAB_NAME = `Microbiology laboratory, ${HOSPITAL}`;
const LAB_CONTACT = "Lab reception, extension 214 (sample), open 24 hours";

type Status = "preliminary" | "final";
const STATUS_WORD: Record<Status, string> = { preliminary: "Preliminary", final: "Final" };

/** "Grace Namutebi" as FAMILY, Given (the order the patient report uses). */
const familyFirst = (name: string) => {
  const w = name.trim().split(/\s+/);
  return w.length < 2
    ? name.toUpperCase()
    : `${w.at(-1)!.toUpperCase()}, ${w.slice(0, -1).join(" ")}`;
};

function Facts({ items }: { items: readonly (readonly [string, string, string?])[] }) {
  return (
    <dl className="rep-facts text-cap m-0 grid grid-cols-2 gap-x-4 gap-y-2 @xl:grid-cols-3 @3xl:grid-cols-4">
      {items.map(([k, v, sub]) => (
        <div key={k} className="flex min-w-0 flex-col">
          <dt className="text-tk-ink-3">{k}</dt>
          <dd className={cx("text-tk-ink m-0 break-words", NUM)}>{v}</dd>
          {sub ? <dd className="text-tk-ink-3 m-0 break-words">{sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex min-w-0 flex-col gap-1">
      <PeekHead>{label}</PeekHead>
      {children}
    </section>
  );
}

/** The Gram stain in words, or for blood the bottle that flagged first. */
function microscopy(c: Culture): string {
  const g = c.gram;
  if (!g) return c.type === "stool" ? "Not routine for stool." : "Not done.";
  return [
    g.found.join(", "),
    g.cells && `pus cells ${QUANT_WORD[g.cells].toLowerCase()}`,
    g.epi && `epithelial cells ${QUANT_WORD[g.epi].toLowerCase()}`,
    g.note,
  ]
    .filter(Boolean)
    .join("; ")
    .concat(".");
}

/** How much grew: the plate's own words and count where the bench gave them; blood says which bottle. */
function quantity(c: Culture): string | null {
  if (c.type === "blood") {
    const f = firstFlag(c);
    return f ? `${f.kind} bottle positive after ${hoursWord(ttp(f)!)}` : null;
  }
  const last = c.plates.at(-1);
  return last ? `${GROWTH_WORD[last.growth]}${last.count ? `, ${last.count}` : ""}` : null;
}

function noGrowth(c: Culture, status: Status): string {
  if (c.type !== "blood") return "No growth.";
  if (status === "final" && incubated(c) >= FIVE_DAYS) return "No growth after 5 days.";
  const h = Math.floor(incubated(c) / 60);
  return `No growth after ${h >= 48 ? `${Math.floor(h / 24)} days` : `${h} hours`} so far.`;
}

export function MicroReportDoc({
  c,
  status,
  rep,
}: {
  c: Culture;
  status: Status;
  /** Who authorised it and when; a draft carries the releasing scientist and "on release". */
  rep: { by: string; at: string; comment?: string };
}) {
  const pt = PTS[c.pt]!;
  const read = c.isolates.filter((i) => i.astAt);
  const held = read.reduce(
    (n, i) => n + readPanel(c, i).filter((v) => v.row.raw && !v.release).length,
    0,
  );
  const hand = read.flatMap((i) =>
    readPanel(c, i)
      .filter((v) => v.release && v.row.hand?.cat)
      .map((v) => `${ABS[v.row.ab].name} (isolate ${i.no}): ${v.row.hand!.why}`),
  );
  const comments = [
    rep.comment?.trim(),
    held
      ? `Selective report: ${held} antibiotic${held === 1 ? "" : "s"} tested ${held === 1 ? "is" : "are"} not shown. Ask the laboratory if needed.`
      : null,
    ...hand.map((h) => `Category chosen by hand for ${h}.`),
    c.isolates.some((i) => !i.astAt) ? "Susceptibility to follow." : null,
    status === "preliminary" ? "Preliminary: a final report follows." : null,
  ].filter((x): x is string => !!x);
  const q = quantity(c);
  return (
    <article
      aria-label={`Culture report ${c.id}`}
      className="rep-doc @container flex flex-col gap-4"
    >
      <header className="border-tk-line flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b pb-3">
        <span className="flex min-w-0 flex-col">
          <span className="text-head text-tk-ink font-semibold">{LAB_NAME}</span>
          <span className="text-cap text-tk-ink-3">
            Culture report · <Code>{c.id}</Code>
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Tag state={status === "preliminary" ? "doing" : "done"}>{STATUS_WORD[status]}</Tag>
          {c.crit ? <StatusTag tone="critical">Critical result</StatusTag> : null}
        </span>
      </header>

      <section aria-label="Patient" className="flex flex-col gap-2">
        <span className="text-head text-tk-ink font-semibold">{familyFirst(pt.name)}</span>
        <Facts
          items={[
            ["Hospital no.", pt.no],
            ["Age, sex", `${pt.age} · ${pt.sex}`],
            ["Ward or clinic", c.from],
            ["Requested by", c.orderedBy],
          ]}
        />
      </section>

      <section aria-label="Specimen" className="border-tk-line border-t pt-3">
        <Facts
          items={[
            ["Lab no.", c.id],
            ["Specimen", `${SPEC_WORD[c.type]}${c.site ? `, ${c.site.toLowerCase()}` : ""}`],
            ["Collected", whenWord(c.collected)],
            ["Received", whenWord(c.received)],
            ["Reported", rep.at],
            ["Clinical question", c.question ?? "Not given"],
          ]}
        />
      </section>

      <Part label="Microscopy">
        <span className="text-ui text-tk-ink">Gram stain: {microscopy(c)}</span>
      </Part>

      <Part label="Culture">
        {c.isolates.length ? (
          <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
            {c.isolates.map((i) => (
              <li key={i.no} className="text-ui text-tk-ink">
                {i.no}. <span className="font-semibold italic">{org(i.org).name}</span>
                {q ? <span className="text-tk-ink-2"> · {q}</span> : null}
              </li>
            ))}
          </ol>
        ) : (
          <span className="text-ui text-tk-ink">{noGrowth(c, status)}</span>
        )}
      </Part>

      {read.length ? (
        <Part label="Susceptibility">
          <div className={cx("grid gap-4", read.length > 1 && "@3xl:grid-cols-2")}>
            {read.map((i) => (
              <div key={i.no} className="flex max-w-2xl min-w-0 flex-col gap-1">
                <span className="text-cap text-tk-ink-2">
                  Isolate {i.no} · <span className="italic">{org(i.org).name}</span>
                </span>
                <AstPanel c={c} i={i} report />
              </div>
            ))}
          </div>
          <span className="text-cap text-tk-ink-3">
            S susceptible · I intermediate · SDD susceptible-dose dependent · R resistant. Ruler: R
            on the left, S on the right, the dot is the result.
          </span>
        </Part>
      ) : null}

      {comments.length ? (
        <Part label="Comments">
          <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-col gap-0.5 p-0">
            {comments.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Part>
      ) : null}

      {c.crit ? (
        <Inset>
          <span className="font-medium">Critical result: {c.crit.what}</span>
          <span className="text-cap text-tk-ink-2">
            Raised {whenWord(c.crit.raised)} ·{" "}
            {c.crit.ack ? `acknowledged by ${c.crit.ack.by}, ${c.crit.ack.at}` : "not acknowledged"}
          </span>
          {c.crit.calls.map((x, n) => (
            <span key={n} className={cx("text-cap text-tk-ink-2", NUM)}>
              {x.at} · {x.to}, {x.role.toLowerCase()} ·{" "}
              {x.outcome === "reached"
                ? x.readBack
                  ? "reached, read back"
                  : "reached, not read back"
                : "no answer"}{" "}
              · phoned by {x.by}
            </span>
          ))}
        </Inset>
      ) : null}

      <section aria-label="Signed off" className="border-tk-line border-t pt-3">
        <Facts
          items={[
            ["Authorised by", rep.by],
            ["Authorised at", rep.at],
            ["Status", STATUS_WORD[status]],
          ]}
        />
      </section>

      <footer className="border-tk-line text-cap text-tk-ink-3 flex flex-col gap-0.5 border-t pt-3">
        <span>
          {LAB_NAME} · {LAB_CONTACT}
        </span>
        <span>Breakpoints: {BP_STANDARD}. Sample, not CSO-signed.</span>
        <span>
          Sample report: the patient, people and values are invented. Not for clinical use.
        </span>
        <span className="text-tk-ink-2">
          End of report · <Code>{c.id}</Code>
        </span>
      </footer>
    </article>
  );
}

/* ─── Print: the copy under <body>, printed alone ─────────────────────────────────────────────────── */

const cssText = (v: string) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const headOf = (c: Culture) => `${ptLine(c.pt)} · ${c.id} · ${SPEC_WORD[c.type]}`;
function printCss(c: Culture, paper: Paper) {
  const margin = paper === "A4" ? "14mm 12mm 16mm" : "10mm 8mm 12mm";
  return `.micro-report-print{display:none}
@media print{
@page{size:${paper};margin:${margin};
@top-left{content:${cssText(headOf(c))};font:8pt system-ui,sans-serif;color:#000}
@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt system-ui,sans-serif;color:#000}}
html,body{background:#fff!important;color:#000!important;color-scheme:light!important;overflow:visible!important;height:auto!important}
body>*:not(.micro-report-print){display:none!important}
.micro-report-print{display:block!important;font:${paper === "A4" ? "10pt" : "8.5pt"}/1.35 system-ui,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.micro-report-print *{color:#000!important;border-color:#000!important;box-shadow:none!important}
.micro-report-print :not(.cat-chip){background:transparent!important}
.micro-report-print .cat-chip.bg-tk-ink{background:#000!important;color:#fff!important}
.micro-report-print svg rect,.micro-report-print svg circle{fill:#000}
.micro-report-print svg text{fill:#000}
.micro-report-print li{break-inside:avoid}
.micro-report-print .rep-facts{grid-template-columns:repeat(${paper === "A4" ? 4 : 3},minmax(0,1fr))!important}
}`;
}

function PrintCopy({ children, c, paper }: { children: ReactNode; c: Culture; paper: Paper }) {
  return createPortal(
    <div className="micro-report-print">
      <style>{printCss(c, paper)}</style>
      {children}
    </div>,
    document.body,
  );
}

/** The print preview view: Back, the paper switch and Print, over the sheets. */
function Preview({ c, onBack, doc }: { c: Culture; onBack: () => void; doc: ReactNode }) {
  const { mut, say, me } = useLab();
  const [paper, setPaper] = useState<Paper>("A4");
  const print = () => {
    mut((d) => {
      d.prints.unshift({ at: `today ${NOW.time}`, what: `Culture report ${c.id}`, by: me });
      log(d, me, "Reports", "Printed a culture report", `${c.id} · ${ptLine(c.pt)} · ${paper}`);
    });
    say("Report sent to the printer. The print is in the audit trail.");
    try {
      window.print();
    } catch {
      /* A browser without printing still keeps the record. */
    }
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="s" onClick={onBack}>
          Back to the report
        </Button>
        <Segments<Paper>
          label="Paper size"
          value={paper}
          onChange={setPaper}
          options={[
            { value: "A4", label: "A4" },
            { value: "A5", label: "A5" },
          ]}
        />
        <Button
          size="s"
          tone="primary"
          icon={<PrinterIcon {...ICON} className="size-4" />}
          onClick={print}
        >
          Print
        </Button>
      </div>
      <PrintPreview paper={paper} head={headOf(c)}>
        {doc}
      </PrintPreview>
      <PrintCopy c={c} paper={paper}>
        {doc}
      </PrintCopy>
    </>
  );
}

function PrintButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="s" icon={<PrinterIcon {...ICON} className="size-4" />} onClick={onClick}>
      Print preview
    </Button>
  );
}

/* ─── Writing and releasing the report ────────────────────────────────────────────────────────────── */

export function MicroReportDialog({
  c,
  onClose,
  final,
}: {
  c: Culture;
  onClose: () => void;
  final: boolean;
}) {
  const { mut, say, me } = useLab();
  const [comment, setComment] = useState("");
  const [preview, setPreview] = useState(false);
  const noFlag = c.type === "blood" && !firstFlag(c);
  const unread = c.isolates.filter((i) => !i.astAt);
  const handless = c.isolates.flatMap((i) =>
    readPanel(c, i)
      .filter((v) => v.row.raw && !v.cat && !v.read.screen)
      .map((v) => `${ABS[v.row.ab].name} (isolate ${i.no})`),
  );
  const missing = !final
    ? undefined
    : c.crit?.state === "open"
      ? "Phone the critical first: it is not acknowledged"
      : noFlag && incubated(c) < FIVE_DAYS
        ? "The bottles have not had 5 days yet"
        : unread.length
          ? `Read the AST for isolate ${unread.map((i) => i.no).join(", ")} first`
          : handless.length
            ? `No category from the table for ${handless.join(", ")}: choose one by hand in the AST`
            : undefined;
  const ng5 = final && noFlag;
  const status: Status = final ? "final" : "preliminary";
  const doc = (
    <MicroReportDoc
      c={c}
      status={status}
      rep={{ by: me, at: `On release, ${whenWord({ d: 0, t: NOW.time })}`, comment }}
    />
  );
  const title = ng5 ? "Final: no growth at 5 days" : final ? "Final report" : "Preliminary report";
  if (preview)
    return (
      <FormDialog open wide onClose={onClose} title={`Print preview · ${title} · ${c.id}`}>
        <Preview c={c} onBack={() => setPreview(false)} doc={doc} />
      </FormDialog>
    );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${title} · ${c.id}`}
      description={
        final ? "Goes to the ward and closes the culture." : "A final report always follows."
      }
      submit={final ? "Release the final report" : "Send the preliminary report"}
      missing={missing}
      extra={<PrintButton onClick={() => setPreview(true)} />}
      onSubmit={() => {
        mut((d) => {
          const x = d.micro.cultures.find((y) => y.id === c.id)!;
          const r: Report = {
            at: { d: 0, t: NOW.time },
            by: me,
            text: reportText(c, final),
            comment: comment.trim() || undefined,
          };
          if (final) x.final = r;
          else x.prelims.push(r);
          log(
            d,
            me,
            "Bench",
            final ? "Final culture report released" : "Preliminary culture report sent",
            `${c.id} · ${ptLine(c.pt)}`,
          );
        });
        say(final ? "Final report released to the ward." : "Preliminary report sent.");
        onClose();
      }}
    >
      <TextField
        label="Comment on the report"
        optional
        value={comment}
        onChange={setComment}
        rows={2}
      />
      <div className="border-tk-line rounded-panel border p-4">{doc}</div>
    </FormDialog>
  );
}

/** A report already sent: the final if there is one, else the latest preliminary; read and print only. */
export function MicroReportView({ c, onClose }: { c: Culture; onClose: () => void }) {
  const [preview, setPreview] = useState(false);
  const r = c.final ?? c.prelims.at(-1);
  if (!r) return null;
  const status: Status = c.final ? "final" : "preliminary";
  const doc = (
    <MicroReportDoc
      c={c}
      status={status}
      rep={{ by: r.by, at: whenWord(r.at), comment: r.comment }}
    />
  );
  const title = `${STATUS_WORD[status]} report · ${c.id}`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={preview ? `Print preview · ${title}` : title}
      extra={preview ? undefined : <PrintButton onClick={() => setPreview(true)} />}
    >
      {preview ? <Preview c={c} onBack={() => setPreview(false)} doc={doc} /> : null}
      {preview ? null : <div className="border-tk-line rounded-panel border p-4">{doc}</div>}
    </FormDialog>
  );
}
