"use client";

/**
 * Register (live: /lab/register). The lab's legal record of every specimen it took in, a line each, by day: today's
 * from the bench, cultures, transfusion and send-outs, and the past lines back to 1 October. Search and filters by
 * period, section, ward, outcome and mark; page totals; each line opens its full record (who did what and when,
 * turnaround against the stated time, holds, calls and amendments); the day's register prints in its own columns
 * and saves as a CSV. A restricted class (HIV, hepatitis B, syphilis) keeps its line, number and times, never the
 * patient, the test name or the result.
 */
import type { Paper } from "./lab-print";
import type { Period } from "./lab-records-parts";
import type { RegRow, RegSection, RegState } from "./lab-register-data";
import type { DateRange, TimelineEvent } from "@/components/tether-kit";
import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  BellRingIcon,
  ClockIcon,
  DownloadIcon,
  FileTextIcon,
  FlaskConicalIcon,
  PrinterIcon,
  TimerIcon,
  XCircleIcon,
} from "lucide-react";

import {
  Button,
  Code,
  cx,
  ICON,
  Input,
  NUM,
  ONE_LINE,
  Segments,
  StatusTag,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import { FormDialog, Inset, PickField } from "./desk-frame";
import { CARD, Figures, FilterChip, PeekHead, Related, Side } from "./desk-parts";
import {
  analyser,
  CHECK_WORD,
  DELTA_WORD,
  log,
  NOW,
  PTS,
  REJECT_WORD,
  specPeople,
  test,
  useLab,
} from "./lab-data";
import { PrintPreview } from "./lab-print";
import { readSpec, ResultList, ResultSummary } from "./lab-readout";
import { PeriodPick, PrintDoc, spanOf } from "./lab-records-parts";
import {
  dayLabel,
  daysBack,
  marksOf,
  minsWord,
  outcomeOf,
  REG_COLS,
  REG_SECTION_WORD,
  REG_SECTIONS,
  REG_STATE_WORD,
  regCells,
  registerRows,
  saveCsv,
  toCsv,
} from "./lab-register-data";

type Mark = "urgent" | "flagged" | "critical" | "amended" | "referred" | "paper" | "late";
const MARK_WORD: Record<Mark, string> = {
  urgent: "Urgent",
  flagged: "Flagged",
  critical: "Critical",
  amended: "Amended",
  referred: "Referred",
  paper: "From paper",
  late: "Later than stated",
};
const hasMark = (r: RegRow, m: Mark) =>
  m === "urgent"
    ? r.urgent
    : m === "flagged"
      ? r.flagged
      : m === "critical"
        ? r.critical
        : m === "amended"
          ? !!r.amended
          : m === "referred"
            ? r.referred
            : m === "paper"
              ? !!r.paper
              : r.late;
const PAGE = 60;
const TH = "text-cap text-tk-ink-3 px-2.5 py-1.5 text-left font-medium";
const TD = "text-ui text-tk-ink px-2.5 py-1.5";

export function RegisterPage() {
  const { s, mut, say, me } = useLab();
  const all = useMemo(() => registerRows(s), [s]);
  const [period, setPeriod] = useState<Period>("today");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [q, setQ] = useState("");
  const [section, setSection] = useState<RegSection | "">("");
  const [ward, setWard] = useState("");
  const [state, setState] = useState<RegState | "">("");
  const [mark, setMark] = useState<Mark | "">("");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const span = spanOf(period, range);
  const reset = () => setLimit(PAGE);
  const inSpan = span ? all.filter((r) => r.date >= span.from && r.date <= span.to) : [];
  const needle = q.trim().toLowerCase();
  const base = inSpan.filter(
    (r) =>
      (!section || r.section === section) &&
      (!ward || r.from === ward) &&
      (!needle ||
        (r.restricted
          ? r.id.toLowerCase().includes(needle)
          : `${r.id} ${r.ptNo} ${r.ptName ?? ""} ${r.name}`.toLowerCase().includes(needle))),
  );
  const byState = base.filter((r) => !state || r.state === state);
  const rows = byState.filter((r) => !mark || hasMark(r, mark));
  const shown = rows.slice(0, limit);
  const days = [...new Set(shown.map((r) => r.date))];
  const wards = [...new Set(all.map((r) => r.from))].sort();
  const where = [
    span?.line ?? "No days chosen",
    section ? REG_SECTION_WORD[section] : "All sections",
    ward || "All wards",
  ].join(" · ");
  const count = (st: RegState) => rows.filter((r) => r.state === st).length;
  const csv = () => {
    const ok = saveCsv(
      `register-${span?.from ?? "none"}-${span?.to ?? ""}.csv`,
      toCsv(
        REG_COLS,
        rows.map((r) => regCells(s, r)),
      ),
    );
    mut((d) =>
      log(d, me, "Reports", "Saved the register as CSV", `${where} · ${rows.length} lines`),
    );
    say(
      ok
        ? `Register saved as CSV: ${rows.length} lines. The save is in the audit trail.`
        : "This browser blocked the file. The save is still in the audit trail.",
    );
  };
  const one = open ? all.find((r) => r.id === open) : undefined;
  return (
    <>
      <div className={cx(CARD, "@container flex flex-col gap-3 p-4")}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <PeriodPick
            value={period}
            onChange={(p) => {
              setPeriod(p);
              reset();
            }}
            range={range}
            onRange={(r) => {
              setRange(r);
              reset();
            }}
            only={["today", "yesterday", "7d", "month", "last", "pick"]}
          />
          <span className="flex shrink-0 flex-wrap gap-2">
            <Button
              size="s"
              icon={<PrinterIcon {...ICON} className="size-4" />}
              disabledReason={
                !rows.length
                  ? "Nothing to print"
                  : rows.length > 600
                    ? "Up to 600 lines print at once: choose fewer days or a section"
                    : undefined
              }
              onClick={() => setPrinting(true)}
            >
              Print
            </Button>
            <Button
              size="s"
              icon={<DownloadIcon {...ICON} className="size-4" />}
              disabledReason={rows.length ? undefined : "Nothing to save"}
              onClick={csv}
            >
              CSV
            </Button>
          </span>
        </div>
        <div className="grid gap-3 @2xl:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Search</span>
            <Input
              aria-label="Search the register"
              placeholder="Lab number, patient or test"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                reset();
              }}
            />
          </div>
          <PickField
            label="Section"
            value={section}
            onChange={(v) => {
              setSection(v);
              reset();
            }}
            placeholder="All sections"
            options={REG_SECTIONS.map((k) => ({ value: k, label: REG_SECTION_WORD[k] }))}
          />
          <PickField
            label="Ward or clinic"
            value={ward}
            onChange={(v) => {
              setWard(v);
              reset();
            }}
            placeholder="All wards"
            options={wards.map((w) => ({ value: w, label: w }))}
          />
          <PickField
            label="Outcome"
            value={state}
            onChange={(v) => {
              setState(v);
              reset();
            }}
            placeholder="Every outcome"
            options={(["released", "rejected", "open"] as const).map((k) => ({
              value: k,
              label: REG_STATE_WORD[k],
            }))}
          />
        </div>
        <div role="group" aria-label="Show only" className="flex flex-wrap gap-1.5">
          {(Object.keys(MARK_WORD) as Mark[]).map((m) => (
            <FilterChip
              key={m}
              label={MARK_WORD[m]}
              n={byState.filter((r) => hasMark(r, m)).length}
              on={mark === m}
              onClick={() => {
                setMark(mark === m ? "" : m);
                reset();
              }}
            />
          ))}
        </div>
      </div>
      <Figures
        cols={4}
        items={[
          {
            label: "Specimens",
            value: rows.length,
            note: `${rows.filter((r) => r.restricted).length} restricted, counted and not named`,
            icon: FlaskConicalIcon,
            open: () => {
              setState("");
              setMark("");
            },
            on: !state && !mark,
          },
          {
            label: "Rejected",
            value: count("rejected"),
            note: `${rows.length ? Math.round((count("rejected") / rows.length) * 100) : 0} % of the lines shown`,
            icon: XCircleIcon,
            open: () => setState(state === "rejected" ? "" : "rejected"),
            on: state === "rejected",
          },
          {
            label: "In progress",
            value: count("open"),
            note: "Received, not yet released",
            icon: ClockIcon,
            open: () => setState(state === "open" ? "" : "open"),
            on: state === "open",
          },
          {
            label: "Later than stated",
            value: rows.filter((r) => r.late).length,
            note: `Of ${rows.filter((r) => r.tat !== undefined).length} with a turnaround`,
            icon: TimerIcon,
            open: () => setMark(mark === "late" ? "" : "late"),
            on: mark === "late",
          },
        ]}
      />
      {span?.before ? (
        <span className="text-cap text-tk-ink-3">
          The demo&apos;s register starts on 1 October 2026: days before it hold no lines.
        </span>
      ) : null}
      <div className="border-tk-line bg-tk-surface rounded-panel @container overflow-hidden border">
        <table className="w-full border-collapse">
          <caption className="sr-only">Laboratory register, {where}</caption>
          <thead className="border-tk-line border-b">
            <tr>
              <th scope="col" className={TH}>
                Lab number
              </th>
              <th scope="col" className={cx(TH, "hidden @2xl:table-cell")}>
                Patient
              </th>
              <th scope="col" className={cx(TH, "hidden @4xl:table-cell")}>
                From
              </th>
              <th scope="col" className={cx(TH, "hidden @xl:table-cell")}>
                Test
              </th>
              <th scope="col" className={cx(TH, "hidden @xl:table-cell")}>
                Result or outcome
              </th>
              <th scope="col" className={cx(TH, "hidden text-right @3xl:table-cell")}>
                Released
              </th>
              <th scope="col" className={cx(TH, "hidden @5xl:table-cell")}>
                By
              </th>
            </tr>
          </thead>
          {days.map((day) => {
            const dayRows = shown.filter((r) => r.date === day);
            const total = rows.filter((r) => r.date === day).length;
            return (
              <tbody
                key={day}
                className="divide-tk-line border-tk-line divide-y border-b last:border-b-0"
              >
                <tr className="bg-tk-sunk">
                  <th
                    scope="rowgroup"
                    colSpan={7}
                    className="text-cap text-tk-ink-2 px-2.5 py-1 text-left font-medium"
                  >
                    {dayLabel(day)}{" "}
                    <span className={cx("text-tk-ink-3 font-normal", NUM)}>
                      · {total} line{total === 1 ? "" : "s"}
                    </span>
                  </th>
                </tr>
                {dayRows.map((r) => (
                  <RegLineRow key={r.id} r={r} onOpen={() => setOpen(r.id)} />
                ))}
              </tbody>
            );
          })}
        </table>
        {!rows.length ? (
          <Empty
            title={span ? "No line matches" : "Choose the days"}
            why={
              span ? "Change the period, a filter or the search." : "Pick the first and last day."
            }
          />
        ) : null}
        {rows.length ? (
          <div className="border-tk-line text-cap text-tk-ink-3 flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2">
            <span className={NUM} aria-live="polite">
              Showing {shown.length.toLocaleString("en-GB")} of{" "}
              {rows.length.toLocaleString("en-GB")} lines · {count("released")} released ·{" "}
              {count("rejected")} rejected · {count("open")} in progress
            </span>
            {shown.length < rows.length ? (
              <Button size="s" onClick={() => setLimit((n) => n + PAGE * 2)}>
                Show {Math.min(PAGE * 2, rows.length - shown.length)} more
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <PeekHead>Printed before</PeekHead>
        <Related
          rows={s.prints
            .filter((p) => /register/i.test(p.what))
            .map((p, i) => ({ key: `${i}`, title: p.what, note: `${p.at} · ${p.by}` }))}
          empty="No register printed yet."
        />
      </div>
      {one ? <RegEntry key={one.id} r={one} onClose={() => setOpen(null)} /> : null}
      {printing ? <RegPrint rows={rows} where={where} onClose={() => setPrinting(false)} /> : null}
    </>
  );
}

/* ─── One line ────────────────────────────────────────────────────────────────────────────────────── */

function Marks({ r }: { r: RegRow }) {
  const m = marksOf(r).filter((x) => x !== "Critical");
  return m.length ? (
    <span className="flex flex-wrap gap-1">
      {m.map((x) => (
        <Tag key={x}>{x.startsWith("From paper") ? "From paper" : x}</Tag>
      ))}
    </span>
  ) : null;
}

function Outcome({ r }: { r: RegRow }) {
  const { s } = useLab();
  if (r.restricted) return <span className="text-tk-ink-3">Not shown: restricted</span>;
  if (r.state === "rejected")
    return (
      <StatusTag tone="caution" icon={XCircleIcon}>
        Rejected: {r.reject ? REJECT_WORD[r.reject] : "reason not recorded"}
      </StatusTag>
    );
  if (r.state === "open") return <Tag>{r.stage}</Tag>;
  if (r.spec) return <ResultSummary reads={readSpec(r.spec, s.menu.ranges)} />;
  if (r.critical)
    return (
      <StatusTag tone="critical" icon={BellRingIcon}>
        Critical, called
      </StatusTag>
    );
  if (r.flagged)
    return (
      <StatusTag tone="caution" icon={AlertTriangleIcon}>
        Positive
      </StatusTag>
    );
  return <span className="text-tk-ink-2">{outcomeOf(s, r)}</span>;
}

function Released({ r }: { r: RegRow }) {
  if (r.referred && r.refer)
    return (
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {r.refer.back ? `Back after ${r.refer.days} d` : "Still out"}
      </span>
    );
  return (
    <span className="flex flex-col items-end">
      <span className={cx(r.done ? "text-ui text-tk-ink" : "text-cap text-tk-ink-3", NUM)}>
        {r.done ?? (r.state === "open" ? "Not yet" : "Time not held")}
      </span>
      {r.tat !== undefined ? (
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {minsWord(r.tat)} of {r.stated ? minsWord(r.stated) : "not set"}
        </span>
      ) : null}
    </span>
  );
}

function RegLineRow({ r, onOpen }: { r: RegRow; onOpen: () => void }) {
  const who = r.restricted ? "Not shown" : r.ptName ? `${r.ptName} · ${r.ptNo}` : r.ptNo;
  return (
    <tr
      className="hover:bg-tk-hover ease-tk cursor-pointer align-top transition-colors duration-100 motion-reduce:transition-none"
      onClick={onOpen}
    >
      <th scope="row" className={cx(TD, "text-left font-normal")}>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              className="text-tk-ink rounded-mark underline-offset-2 hover:underline focus-visible:outline-2"
              aria-label={`Open ${r.id}`}
            >
              <Code>{r.id}</Code>
            </button>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{r.recv ?? "Time not held"}</span>
          </span>
          <span className="text-cap text-tk-ink-2 @2xl:hidden">{who}</span>
          <span className="text-cap text-tk-ink-3 @4xl:hidden">{r.from}</span>
          <span className="flex flex-col items-start gap-1 @xl:hidden">
            <span className="text-ui">{r.restricted ? "Restricted test" : r.name}</span>
            <Outcome r={r} />
            <span className="@3xl:hidden">
              <Released r={r} />
            </span>
            <Marks r={r} />
          </span>
        </span>
      </th>
      <td className={cx(TD, "hidden @2xl:table-cell")}>
        {r.restricted ? (
          <span className="text-tk-ink-3">Not shown</span>
        ) : r.ptName ? (
          <>
            {r.ptName} <span className={cx("text-cap text-tk-ink-3", ONE_LINE)}>· {r.ptNo}</span>
          </>
        ) : (
          <span className={NUM}>{r.ptNo}</span>
        )}
      </td>
      <td className={cx(TD, "text-tk-ink-2 hidden @4xl:table-cell")}>{r.from}</td>
      <td className={cx(TD, "hidden @xl:table-cell")}>
        <span className="flex flex-col">
          {r.restricted ? "Restricted test" : r.name}
          <span className="text-cap text-tk-ink-3">{REG_SECTION_WORD[r.section]}</span>
        </span>
      </td>
      <td className={cx(TD, "hidden @xl:table-cell")}>
        <span className="flex flex-col items-start gap-1">
          <Outcome r={r} />
          <span className="@3xl:hidden">
            <Released r={r} />
          </span>
          <Marks r={r} />
        </span>
      </td>
      <td className={cx(TD, "hidden text-right @3xl:table-cell")}>
        <Released r={r} />
      </td>
      <td className={cx(TD, "text-tk-ink-2 hidden @5xl:table-cell")}>
        {r.by ?? (r.state === "open" ? "Not yet" : "Not recorded")}
      </td>
    </tr>
  );
}

/* ─── The full record of one line ─────────────────────────────────────────────────────────────────── */

interface Ev extends TimelineEvent {
  /** Minutes from today's midnight, for the order. */
  k: number;
}

function eventsOf(r: RegRow, s: ReturnType<typeof useLab>["s"]): Ev[] {
  const out: Ev[] = [];
  let last = -1;
  const add = (at: string | undefined, title: string, by?: string, detail?: string) => {
    const m = at ? /(\d{2}):(\d{2})$/.exec(at) : null;
    const k = m ? Number(m[1]) * 60 + Number(m[2]) - daysBack(at!) * 1440 : last;
    last = Math.max(last, k);
    out.push({
      key: `${out.length}`,
      at: at ? (m ? `${m[1]}:${m[2]}` : at) : "–",
      title,
      by,
      detail,
      k,
    });
  };
  const sp = r.spec;
  if (sp) {
    const order = s.pre.orders.find((o) => Object.values(o.lbs ?? {}).includes(sp.id));
    const people = specPeople(sp);
    if (order)
      add(order.at, "Requested", order.by, order.clinical ? undefined : "No clinical details");
    else add(undefined, "Requested", people.orderedBy, "Request time not recorded");
    add(sp.collected, "Collected", people.collectedBy);
    if (sp.received) add(sp.received, "Received at the lab", sp.receivedBy);
    if (sp.rejected)
      add(
        sp.rejected.at,
        `Rejected: ${REJECT_WORD[sp.rejected.reason]}`,
        sp.rejected.by,
        sp.rejected.note,
      );
    if (sp.asked) add(sp.asked.at, `Asked ${sp.asked.to} about the specimen`, sp.asked.by);
    if (sp.loaded) add(sp.loaded, `Loaded on ${analyser(test(sp.test).on).name}`);
    if (sp.downtimeForm) add(undefined, `Entered from paper form ${sp.downtimeForm}`);
    if (sp.entered) add(sp.entered, "Result entered", sp.enteredBy);
    if (sp.delta)
      add(
        undefined,
        "Delta check",
        sp.delta.by,
        sp.delta.outcome ? DELTA_WORD[sp.delta.outcome] : "Waiting for a decision",
      );
    if (sp.qcOverride)
      add(undefined, "QC hold lifted by the lead", sp.qcOverride.by, sp.qcOverride.why);
    if (sp.eqOverride)
      add(undefined, "Instrument hold lifted by the lead", sp.eqOverride.by, sp.eqOverride.why);
    if (sp.critical)
      add(
        undefined,
        `Critical result checked: ${CHECK_WORD[sp.critical.check]}`,
        sp.critical.by,
        sp.critical.why,
      );
    if (sp.verifiedBy) add(undefined, "Second check", sp.verifiedBy);
    if (sp.released) add(sp.released, "Released", sp.releasedBy);
    const alert = s.alerts.find((a) => a.spec === sp.id);
    if (alert) {
      for (const e of alert.events) add(e.at, e.what, e.by);
      if (alert.ack)
        add(
          alert.ack.at,
          `Critical acknowledged ${alert.ack.how === "phone" ? "by phone" : "in the app"}`,
          alert.ack.by,
        );
    }
    if (sp.amended)
      add(
        sp.amended.at,
        "Amended after release",
        sp.amended.by,
        `${sp.amended.why}${sp.amended.told ? ` · told ${sp.amended.told}` : ""}`,
      );
    for (const a of s.audit.filter(
      (x) =>
        x.day === 0 && x.details.startsWith(`${sp.id} `) && /report|Sent|Printed/i.test(x.action),
    ))
      add(a.at, a.action, a.who);
    const sorted = [...out].sort((a, b) => a.k - b.k);
    return sorted;
  }
  if (r.referred && r.refer) {
    add(undefined, `Sent to the partner on ${dayLabel(r.refer.sent)}`);
    add(
      undefined,
      r.refer.back ? `Back on ${dayLabel(r.refer.back)}, after ${r.refer.days} days` : "Still out",
    );
    return out;
  }
  add(r.recv, "Received at the lab");
  if (r.paper) add(undefined, `Entered from paper form ${r.paper}`, undefined, "During a downtime");
  if (r.state === "rejected")
    add(r.done, `Rejected: ${r.reject ? REJECT_WORD[r.reject] : "reason not recorded"}`, r.by);
  if (r.state === "released") add(r.done, "Released", r.by);
  if (r.crit)
    add(
      undefined,
      r.crit.reached
        ? `Critical called: reached after ${minsWord(r.crit.mins)}`
        : "Critical called: nobody reached",
    );
  if (r.amended) add(r.amended.at, "Amended after release", r.amended.by, r.amended.why);
  return out;
}

function Stages({ r }: { r: RegRow }) {
  const sp = r.spec;
  const m = (a?: string, b?: string) => {
    const x = a ? /(\d{2}):(\d{2})$/.exec(a) : null;
    const y = b ? /(\d{2}):(\d{2})$/.exec(b) : null;
    return x && y ? Number(y[1]) * 60 + Number(y[2]) - Number(x[1]) * 60 - Number(x[2]) : undefined;
  };
  const steps: [string, number | undefined][] = sp
    ? [
        ["Collection to receipt", m(sp.collected, sp.received)],
        ["Receipt to result entered", m(sp.received, sp.entered)],
        ["Entered to released", m(sp.entered, sp.released)],
      ]
    : [];
  return (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {steps.map(([k, v]) => (
        <li key={k} className="text-cap flex items-baseline justify-between gap-3 py-1.5">
          <span className="text-tk-ink-2">{k}</span>
          <span className={cx("text-tk-ink", NUM)}>
            {v === undefined ? "Not recorded" : minsWord(v)}
          </span>
        </li>
      ))}
      <li className="text-ui flex items-baseline justify-between gap-3 py-1.5">
        <span className="text-tk-ink font-medium">Receipt to release</span>
        <span className={cx("text-tk-ink font-semibold", NUM)}>
          {r.tat === undefined ? "Not released" : minsWord(r.tat)}
        </span>
      </li>
      <li className="text-cap flex items-baseline justify-between gap-3 py-1.5">
        <span className="text-tk-ink-2">Stated time (sample)</span>
        <span className={cx("text-tk-ink", NUM)}>{r.stated ? minsWord(r.stated) : "Not set"}</span>
      </li>
      {r.tat !== undefined && r.stated ? (
        <li className="text-cap flex items-center justify-between gap-3 py-1.5">
          <span className="text-tk-ink-2">Against the stated time</span>
          {r.late ? (
            <Tag>Later by {minsWord(r.tat - r.stated)}</Tag>
          ) : (
            <span className="text-tk-ink">Within, {minsWord(r.stated - r.tat)} to spare</span>
          )}
        </li>
      ) : null}
    </ul>
  );
}

function RegEntry({ r, onClose }: { r: RegRow; onClose: () => void }) {
  const { s, go, setAsk } = useLab();
  const events = eventsOf(r, s);
  const pt = r.spec ? PTS[r.spec.pt] : undefined;
  const page =
    r.section === "micro"
      ? "micro"
      : r.section === "tx"
        ? "transfusion"
        : r.referred && !r.spec
          ? "sendouts"
          : null;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${r.id} · ${r.restricted ? "Restricted test" : r.name}`}
      extra={
        r.spec && r.state === "released" && !r.restricted ? (
          <Button
            icon={<FileTextIcon {...ICON} className="size-4" />}
            onClick={() => {
              onClose();
              setAsk({ kind: "report", id: r.spec!.id });
            }}
          >
            Open the report
          </Button>
        ) : page ? (
          <Button
            onClick={() => {
              onClose();
              go(page);
            }}
          >
            Open on{" "}
            {page === "micro"
              ? "Microbiology"
              : page === "transfusion"
                ? "Blood transfusion"
                : "Send-outs"}
          </Button>
        ) : undefined
      }
    >
      <Inset>
        <span className="font-medium">
          {r.restricted
            ? "Patient not shown: restricted class"
            : pt
              ? `${pt.name} · ${pt.no} · ${pt.age} · ${pt.sex}`
              : `${r.ptNo} · name not held on the past register`}
        </span>
        <span className="text-cap text-tk-ink-2">
          {dayLabel(r.date)} · {r.from} ({r.visit}) · {REG_SECTION_WORD[r.section]} · {r.specimen}
        </span>
        {marksOf(r).length ? (
          <span className="flex flex-wrap gap-1">
            {marksOf(r).map((x) => (
              <Tag key={x}>{x}</Tag>
            ))}
          </span>
        ) : null}
      </Inset>
      <div className="grid items-start gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Side label="What happened">
          <Timeline label={`What happened to ${r.id}`} events={events} />
          {!r.spec && r.src === "Register" ? (
            <span className="text-cap text-tk-ink-3">
              A past line: request, collection and entry times are not held.
            </span>
          ) : null}
        </Side>
        <div className="flex min-w-0 flex-col gap-4">
          <Side label="Turnaround">
            <Stages r={r} />
          </Side>
          {r.crit ? (
            <Side label="Critical call">
              <span className="text-ui text-tk-ink">
                {r.crit.reached
                  ? r.crit.mins !== undefined
                    ? `Reached ${minsWord(r.crit.mins)} after release`
                    : "Acknowledged"
                  : "Nobody reached yet"}
              </span>
              <span className="text-cap text-tk-ink-3">Call target: not set</span>
            </Side>
          ) : null}
          {r.amended ? (
            <Side label="Amended">
              <span className="text-ui text-tk-ink">
                {r.amended.from !== undefined && !r.restricted ? (
                  <>
                    Was <s className="text-tk-ink-3">{r.amended.from}</s>
                  </>
                ) : (
                  "Earlier value not held on this line"
                )}
              </span>
              <span className="text-cap text-tk-ink-3">
                {r.amended.why} · {r.amended.by} · {r.amended.at}
              </span>
            </Side>
          ) : null}
        </div>
      </div>
      {r.spec && r.state === "released" ? (
        r.restricted ? (
          <span className="text-cap text-tk-ink-3">
            Result not shown here: restricted class. Open it from the patient&apos;s report with a
            reason.
          </span>
        ) : (
          <Side label="Results">
            <ResultList reads={readSpec(r.spec, s.menu.ranges)} />
          </Side>
        )
      ) : null}
    </FormDialog>
  );
}

/* ─── The day's register, printed ─────────────────────────────────────────────────────────────────── */

const PRINT_COLS = [
  "Lab no.",
  "Received",
  "Patient no.",
  "From",
  "Test",
  "Result or outcome",
  "Released",
  "By",
] as const;

function RegPrint({
  rows,
  where,
  onClose,
}: {
  rows: RegRow[];
  where: string;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const [paper, setPaper] = useState<Paper>("A4");
  const days = [...new Set(rows.map((r) => r.date))].sort();
  const tables = days.map((d) => {
    const list = rows
      .filter((r) => r.date === d)
      .sort((a, b) => (a.recv ?? "99").localeCompare(b.recv ?? "99"));
    return {
      key: d,
      title: `${dayLabel(d)} · ${list.length} lines`,
      cols: PRINT_COLS.map((head) => ({ head, num: head === "Received" || head === "Released" })),
      rows: list.map((r) => {
        const c = regCells(s, r);
        return [c[1]!, c[2]!, c[3]!, c[4]!, c[8]!, c[9]!, c[10]!, c[13]!];
      }),
    };
  });
  const print = () => {
    mut((d) => {
      d.prints.unshift({ at: `today ${NOW.time}`, what: `Laboratory register · ${where}`, by: me });
      log(d, me, "Reports", "Printed the register", `${where} · ${rows.length} lines · ${paper}`);
    });
    say("Register sent to the printer. The print is in the audit trail.");
    try {
      window.print();
    } catch {
      /* A browser without printing still keeps the record. */
    }
  };
  return (
    <FormDialog open wide onClose={onClose} title="Print the register">
      <div className="flex flex-wrap items-center gap-2">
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
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {rows.length} lines over {days.length} day{days.length === 1 ? "" : "s"}
        </span>
      </div>
      <PrintPreview paper={paper} head={`Laboratory register · ${where}`}>
        <PrintDoc
          title="Laboratory register"
          line={where}
          facts={[
            ["Lines", String(rows.length)],
            ["Released", String(rows.filter((r) => r.state === "released").length)],
            ["Rejected", String(rows.filter((r) => r.state === "rejected").length)],
            ["In progress", String(rows.filter((r) => r.state === "open").length)],
            ["Restricted, not named", String(rows.filter((r) => r.restricted).length)],
          ]}
          tables={tables}
          by={me}
          at={`${NOW.day}, ${NOW.time}`}
        />
      </PrintPreview>
    </FormDialog>
  );
}
