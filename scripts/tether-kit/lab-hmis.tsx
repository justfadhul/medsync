/**
 * HMIS (live: /lab/hmis). The HMIS 105 laboratory part (Section 10) counted from the desk's own register, every
 * figure opening to the register lines behind it; the checks before the In-Charge signs (month closed, no blank
 * required cell, counts agree with the register, outliers against last month reviewed); the form version with each
 * row's eHMIS ID marked not verified; a DHIS2-style data value set with the due date (7th of the following month)
 * and whether it went on time; and the lab's rows of the weekly HMIS 033b. Logic and sources: lab-hmis-data.ts.
 */
import type { CellView, FormRow, MonthCount, RegLine, Week } from "./lab-hmis-data";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  CheckIcon,
  CircleDotIcon,
  DownloadIcon,
  FileJsonIcon,
  LockIcon,
  SendIcon,
} from "lucide-react";

import {
  Button,
  Code,
  cx,
  DataTable,
  FOCUS,
  Input,
  NUM,
  Segments,
  Stepper,
  Tabs,
  Tag,
} from "@/components/tether-kit";
import { FormDialog, Inset, PickField } from "./desk-frame";
import { CARD, PeekHead, Related } from "./desk-parts";
import { LEAD_ONLY, log, REJECT_WORD, useLab } from "./lab-data";
import {
  cellView,
  checksFor,
  countMonth,
  dataValues,
  dateWord,
  daysBetween,
  dueOf,
  FORM,
  monthEnd,
  monthEnded,
  monthWord,
  outlierWord,
  periodOf,
  PERIODS,
  prevPeriod,
  reachOf,
  registerLines,
  RESTRICTED,
  rowName,
  SECTIONS,
  timeliness,
  TODAY,
  valueSetCsv,
  valueSetJson,
  weekEnded,
  WEEKLY,
  weekMalaria,
  weekRows,
  WEEKS,
} from "./lab-hmis-data";

const STATE_STEP = ["draft", "checked", "signed", "exported"] as const;
const STATE_WORD = { draft: "Draft", checked: "Checked", signed: "Signed", exported: "Exported" };
/** How each section is filled, in a line under the section picker (mappings are a sample, not signed). */
const SECTION_NOTE: Record<string, string> = {
  "10.1": "Specimens received, by ward (OPD or IPD) and specimen; referred-in specimens on SC02.",
  "10.2":
    "Released tests; renal and liver profiles per analyte. Positives only where the desk reads one.",
  "10.3": "HIV tests by kit step and clinic; the purposes the register does not record are typed.",
  "10.4": "Referrals by the day sent; turnaround is the mean of those back.",
  "10.5": "Routine tests sent out, by the reason on the referral.",
  "10.6":
    "Isolates and their S/I/SDD/R by antibiotic (CLSI M100 Ed36), from the microbiology register.",
  "10.7": "Rejected specimens by reason and specimen.",
};

/* ─── The register lines behind a figure ──────────────────────────────────────────────────────────── */

const resultWord = (l: RegLine) =>
  l.state === "rejected"
    ? `Rejected: ${REJECT_WORD[l.reject!] ?? "other"}`
    : l.state === "open"
      ? "Not released"
      : l.refer
        ? l.refer.back
          ? `Back after ${daysBetween(l.refer.sent, l.refer.back)} days`
          : "Pending"
        : l.amr
          ? `${l.amr.rows.filter((r) => r.cat === "R").length} resistant of ${l.amr.rows.length}`
          : l.hiv
            ? `${l.hiv.kits} kit${l.hiv.kits > 1 ? "s" : ""} · ${l.hiv.outcome}`
            : l.pos === true
              ? "Positive"
              : l.pos === false
                ? "Negative"
                : "Released";

function Lines({ lines }: { lines: RegLine[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? lines : lines.slice(0, 40);
  return (
    <>
      <div className={CARD}>
        <DataTable<RegLine>
          label="Register lines"
          rows={shown}
          rowKey={(l) => l.id}
          sortBy="date"
          empty={<p className="text-ui text-tk-ink-3 m-0 px-3 py-6">No register line: a zero.</p>}
          columns={[
            {
              key: "id",
              head: "Specimen",
              primary: true,
              sort: (a, b) => a.id.localeCompare(b.id),
              cell: (l) => <Code>{l.id}</Code>,
            },
            {
              key: "date",
              head: "Date",
              sort: (a, b) => a.date.localeCompare(b.date),
              cell: (l) => <span className={NUM}>{dateWord(l.date)}</span>,
            },
            { key: "test", head: "Test", cell: (l) => l.name },
            {
              key: "pt",
              head: "Patient",
              cell: (l) =>
                RESTRICTED.has(l.test) ? (
                  <span className="text-tk-ink-3">Restricted, counted only</span>
                ) : (
                  <span className={NUM}>{l.pt}</span>
                ),
            },
            {
              key: "from",
              head: "From",
              sort: (a, b) => a.from.localeCompare(b.from),
              cell: (l) => `${l.from} · ${l.visit}`,
            },
            { key: "res", head: "Result", cell: resultWord },
            { key: "src", head: "Record", cell: (l) => l.src },
          ]}
        />
      </div>
      {lines.length > 40 ? (
        <span>
          <Button size="s" tone="ghost" onClick={() => setAll(!all)}>
            {all ? "Show the first 40" : `Show all ${lines.length}`}
          </Button>
        </span>
      ) : null}
    </>
  );
}

/* ─── One cell of the form ────────────────────────────────────────────────────────────────────────── */

function Cell({
  v,
  label,
  edit,
  kept,
  onOpen,
  onType,
}: {
  v: CellView;
  label: string;
  edit: boolean;
  /** Typed figures are kept for the working month only. */
  kept: boolean;
  onOpen: () => void;
  onType: (n: number | null) => void;
}) {
  if (v.kind === "na")
    return (
      <span className="text-tk-ink-3" aria-label="Not on the form">
        —
      </span>
    );
  if (v.kind === "none") return <span className="text-cap text-tk-ink-4">No record</span>;
  if (v.kind === "hand")
    return edit ? (
      <Input
        aria-label={label}
        inputMode="numeric"
        value={v.typed?.toString() ?? ""}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, "");
          onType(t ? Number(t) : null);
        }}
        className={cx("w-16 text-right", NUM)}
      />
    ) : (
      <span
        className={cx(
          kept && v.typed !== undefined ? "text-ui text-tk-ink" : "text-cap text-tk-ink-3",
          NUM,
        )}
      >
        {!kept ? "Typed on paper" : v.typed === undefined ? "Blank" : v.typed}
      </span>
    );
  const off = v.typed !== undefined && v.typed !== v.register;
  return (
    <span className="inline-flex flex-col items-start @xl:items-end">
      <button
        type="button"
        aria-label={`${label}: ${v.value ?? "no data"}. Open the register lines`}
        onClick={onOpen}
        className={cx(
          "text-ui text-tk-ink rounded-mark font-medium underline-offset-2 hover:underline",
          NUM,
          FOCUS,
        )}
      >
        {v.value ?? "No data"}
      </button>
      {off ? (
        <span className={cx("text-cap text-tk-ink-3", NUM)}>register {v.register}</span>
      ) : null}
    </span>
  );
}

/* ─── Monthly HMIS 105 ────────────────────────────────────────────────────────────────────────────── */

type Drill = { title: string; note: string; lines: RegLine[]; key?: string; register?: number };

function CheckLine({
  ok,
  title,
  note,
  children,
}: {
  ok: boolean;
  title: string;
  note?: string;
  children?: ReactNode;
}) {
  const I = ok ? CheckIcon : CircleDotIcon;
  return (
    <li className="flex flex-col gap-1.5 px-3 py-2">
      <span className="flex flex-wrap items-center gap-2">
        <I aria-hidden className="text-tk-ink-2 size-4 shrink-0" />
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        <Tag state={ok ? "done" : "doing"}>{ok ? "Done" : "To do"}</Tag>
      </span>
      {note ? <span className="text-cap text-tk-ink-3 pl-6">{note}</span> : null}
      {children ? <div className="flex flex-col gap-1 pl-6">{children}</div> : null}
    </li>
  );
}

function Monthly() {
  const { s, mut, say, me, lead } = useLab();
  const h = s.hmis;
  const work = periodOf(h.month);
  const [period, setPeriod] = useState<string>(work);
  const [sec, setSec] = useState("10.2");
  const [all, setAll] = useState(false);
  const [drill, setDrill] = useState<Drill | null>(null);
  const [dlg, setDlg] = useState<"close" | "export" | null>(null);
  const [fmt, setFmt] = useState<"json" | "csv">("json");
  const lines = useMemo(() => registerLines(s), [s]);
  const reach = useMemo(() => reachOf(lines), [lines]);
  const last = useMemo(() => countMonth(lines, prevPeriod(period)), [lines, period]);
  const mc: MonthCount = useMemo(
    () => countMonth(lines, period, last.lines),
    [lines, period, last],
  );
  const isWork = period === work;
  const hand = isWork ? h.hand : {};
  const closed = h.closed ?? [];
  const sent = isWork ? (h.sent?.[period] ?? undefined) : h.sent?.[period];
  const checks = checksFor(mc, last, reach, hand, closed);
  const reviewed = new Set(h.reviewed ?? []);
  const outOpen = checks.outliers.filter((o) => !reviewed.has(`${period}:${o.key}`));
  const at = STATE_STEP.indexOf(h.state);
  const edit = isWork && h.state === "draft";
  const timely = timeliness(dueOf(period), sent);
  const section = SECTIONS.find((x) => x.id === sec)!;
  const rows = mc.rows.filter((r) => r.sec === sec);
  const shown = all ? rows : rows.slice(0, 12);
  const vals = dataValues(mc, reach, hand);
  const fixFirst =
    checks.blanks.length || checks.disagree.length
      ? `Fix the checks first: ${[
          checks.blanks.length ? `${checks.blanks.length} blank` : "",
          checks.disagree.length ? `${checks.disagree.length} not agreeing` : "",
        ]
          .filter(Boolean)
          .join(", ")}.`
      : undefined;
  const signBlock = !checks.closed
    ? `${monthWord(period)} is not closed.`
    : outOpen.length
      ? `Review the ${outOpen.length} outlier${outOpen.length > 1 ? "s" : ""} first.`
      : fixFirst;

  const move = (to: (typeof STATE_STEP)[number], what: string) => {
    mut((d) => {
      d.hmis.state = to;
      log(d, me, "Reports", what, `HMIS 105 laboratory · ${h.month} · revision ${h.revision}`);
    });
    say(`${what}.`);
  };
  const type = (key: string, n: number | null) =>
    mut((d) => {
      if (n === null) delete d.hmis.hand[key];
      else d.hmis.hand[key] = n;
    });
  const takeRegister = (key: string, what: string) => {
    mut((d) => {
      delete d.hmis.hand[key];
      log(d, me, "Reports", "Took the register count on the HMIS form", `${h.month} · ${what}`);
    });
    say("The register count is on the form.");
  };
  const openCell = (row: FormRow, col: string, v: CellView) =>
    setDrill({
      title: `${rowName(row)} · ${col}`,
      note: `${monthWord(period)} · ${sec} ${section.title} · ${SECTION_NOTE[row.sec] ?? ""}`,
      lines: v.kind === "derived" ? (mc.by.get(`${row.key}|Total`) ?? []) : v.lines,
      key: v.kind === "count" || v.kind === "mean" ? v.key : undefined,
      register: v.register,
    });
  const download = () => {
    const text = fmt === "json" ? valueSetJson(period, vals) : valueSetCsv(period, vals);
    const blob = new Blob([text], {
      type: fmt === "json" ? "application/json" : "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hmis105-lab-${period}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say(`Downloaded ${vals.length} values. The IDs are not verified.`);
  };
  const preview = (fmt === "json" ? valueSetJson(period, vals) : valueSetCsv(period, vals))
    .split("\n")
    .slice(0, fmt === "json" ? 24 : 12)
    .join("\n");
  const drillTyped = drill?.key !== undefined ? hand[drill.key] : undefined;

  return (
    <>
      <Inset>
        <span className="font-medium">
          {FORM.print} · {FORM.revision} revision
        </span>
        <span className="text-cap text-tk-ink-2">
          eHMIS / DHIS2 IDs verified: 0 of {mc.rows.length} rows. Rows from the research
          transcription; row mappings are a sample, not signed. {FORM.later}
        </span>
      </Inset>

      <div className={cx(CARD, "flex flex-col gap-3 p-4")}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-60 max-w-full">
            <PickField
              label="Month"
              value={period}
              onChange={(v) => {
                setPeriod(v);
                setAll(false);
              }}
              options={PERIODS.map((p) => ({ value: p, label: monthWord(p) }))}
            />
          </div>
          <span className="flex flex-wrap gap-1.5">
            <Button
              size="s"
              onClick={() => setDlg("export")}
              icon={<FileJsonIcon aria-hidden className="size-4" />}
            >
              Data value set
            </Button>
            {isWork && !checks.closed ? (
              <Button
                size="s"
                onClick={() => setDlg("close")}
                icon={<LockIcon aria-hidden className="size-4" />}
              >
                Close the month
              </Button>
            ) : null}
            {!isWork ? null : h.state === "draft" ? (
              <Button
                size="s"
                tone="primary"
                disabledReason={fixFirst}
                onClick={() => move("checked", "Checked the HMIS counts")}
              >
                Mark checked
              </Button>
            ) : h.state === "checked" ? (
              <Button
                size="s"
                tone="primary"
                disabledReason={lead ? signBlock : `${LEAD_ONLY} The In-Charge signs.`}
                onClick={() => move("signed", "Signed the HMIS form as In-Charge")}
              >
                Sign as In-Charge
              </Button>
            ) : h.state === "signed" ? (
              <Button
                size="s"
                tone="primary"
                onClick={() => setDlg("export")}
                icon={<SendIcon aria-hidden className="size-4" />}
              >
                Export and send
              </Button>
            ) : (
              <Button
                size="s"
                onClick={() => {
                  mut((d) => {
                    d.hmis.state = "draft";
                    d.hmis.revision += 1;
                    log(
                      d,
                      me,
                      "Reports",
                      "Opened a revision of the HMIS form",
                      `${h.month} · revision ${h.revision + 1}`,
                    );
                  });
                  say("A new revision is open. The exported one is kept.");
                }}
              >
                Open a revision
              </Button>
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-head text-tk-ink font-semibold">{monthWord(period)}</span>
          <Tag
            state={isWork ? (h.state === "exported" ? "done" : "doing") : sent ? "done" : "todo"}
          >
            {isWork
              ? `${STATE_WORD[h.state]} · revision ${h.revision}`
              : sent
                ? "Exported"
                : monthEnded(period)
                  ? "Not started"
                  : "Month running"}
          </Tag>
          <span className="text-cap text-tk-ink-2">
            Due {dateWord(dueOf(period))} ({FORM.timing})
          </span>
          <Tag state={timely.late ? "doing" : sent ? "done" : "todo"}>{timely.word}</Tag>
        </div>
        {isWork ? (
          <Stepper
            label="HMIS form"
            steps={[
              { id: "count", label: "Count", state: at === 0 ? "current" : "done" },
              {
                id: "check",
                label: "Check",
                state: at === 1 ? "current" : at > 1 ? "done" : "todo",
              },
              {
                id: "sign",
                label: "Sign (In-Charge)",
                state: at === 2 ? "current" : at > 2 ? "done" : "todo",
              },
              { id: "export", label: "Export", state: at === 3 ? "done" : "todo" },
            ]}
          />
        ) : null}
      </div>

      {sent && !isWork ? null : (
        <section className="flex flex-col gap-1.5">
          <PeekHead>Before the In-Charge signs</PeekHead>
          <ul className={cx(CARD, "divide-tk-line m-0 flex list-none flex-col divide-y p-0")}>
            <CheckLine
              ok={checks.closed}
              title={checks.closed ? "Month closed" : `${monthWord(period)} is not closed`}
              note={
                checks.closed
                  ? undefined
                  : checks.ended
                    ? `${mc.open.length} register line${mc.open.length === 1 ? "" : "s"} still open.`
                    : `The month runs to ${dateWord(monthEnd(period))}.`
              }
            />
            <CheckLine
              ok={!checks.blanks.length}
              title={
                checks.blanks.length
                  ? `${checks.blanks.length} required cells blank`
                  : "No required cell blank"
              }
              note={
                checks.blanks.length
                  ? "Type a zero where nothing was done: a blank reads as missing (IDSR 2021)."
                  : undefined
              }
            >
              {checks.blanks.slice(0, 6).map((b) => (
                <span key={b.key} className="flex flex-wrap items-center gap-2">
                  <span className="text-cap text-tk-ink-2">
                    {b.row.sec} · {rowName(b.row)} · {b.col}
                  </span>
                  <Button size="s" tone="ghost" onClick={() => setSec(b.row.sec)}>
                    Show
                  </Button>
                </span>
              ))}
            </CheckLine>
            <CheckLine
              ok={!checks.disagree.length}
              title={
                checks.disagree.length
                  ? `${checks.disagree.length} count${checks.disagree.length > 1 ? "s" : ""} disagree with the register`
                  : "Counts agree with the register"
              }
            >
              {checks.disagree.map((x) => (
                <span key={x.key} className="flex flex-wrap items-center gap-2">
                  <span className={cx("text-cap text-tk-ink-2", NUM)}>
                    {x.row.sec} · {rowName(x.row)} · {x.col}: typed {x.typed}, register {x.register}
                  </span>
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() =>
                      setDrill({
                        title: `${rowName(x.row)} · ${x.col}`,
                        note: `${monthWord(period)} · ${x.row.sec}`,
                        lines: mc.by.get(x.key) ?? [],
                        key: x.key,
                        register: x.register,
                      })
                    }
                  >
                    Lines
                  </Button>
                  <Button
                    size="s"
                    disabledReason={edit ? undefined : "Only a draft can change."}
                    onClick={() => takeRegister(x.key, `${rowName(x.row)} · ${x.col}`)}
                  >
                    Use the register count
                  </Button>
                </span>
              ))}
            </CheckLine>
            <CheckLine
              ok={!outOpen.length && checks.ended}
              title={
                checks.outliers.length
                  ? `${checks.outliers.length - outOpen.length} of ${checks.outliers.length} outliers against ${monthWord(prevPeriod(period))} reviewed`
                  : checks.ended
                    ? `No outlier against ${monthWord(prevPeriod(period))}`
                    : `Compared with ${monthWord(prevPeriod(period))} once the month ends`
              }
              note={outlierWord}
            >
              {checks.outliers.map((o) => {
                const done = reviewed.has(`${period}:${o.key}`);
                return (
                  <span key={o.key} className="flex flex-wrap items-center gap-2">
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      {o.row.sec} · {rowName(o.row)} · {o.col}: {o.now}, was {o.last}
                    </span>
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() =>
                        setDrill({
                          title: `${rowName(o.row)} · ${o.col}`,
                          note: `${monthWord(period)} · was ${o.last} in ${monthWord(prevPeriod(period))}`,
                          lines: mc.by.get(o.key) ?? [],
                        })
                      }
                    >
                      Lines
                    </Button>
                    {done ? (
                      <Tag state="done">Reviewed</Tag>
                    ) : (
                      <Button
                        size="s"
                        disabledReason={isWork ? undefined : "Reviewed on the working month only."}
                        onClick={() =>
                          mut((d) => {
                            d.hmis.reviewed = [...(d.hmis.reviewed ?? []), `${period}:${o.key}`];
                            log(
                              d,
                              me,
                              "Reports",
                              "Reviewed an HMIS outlier",
                              `${h.month} · ${rowName(o.row)} · ${o.col}: ${o.now}, was ${o.last}`,
                            );
                          })
                        }
                      >
                        Looks right
                      </Button>
                    )}
                  </span>
                );
              })}
            </CheckLine>
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-sm">
          <PickField
            label="Section"
            value={sec}
            onChange={(v) => {
              setSec(v);
              setAll(false);
            }}
            options={SECTIONS.map((x) => ({ value: x.id, label: `${x.id} · ${x.title}` }))}
          />
        </div>
        <span className="text-cap text-tk-ink-3 pb-2">{SECTION_NOTE[sec]}</span>
      </div>
      <div className={CARD}>
        <DataTable<FormRow>
          label={`HMIS 105 ${sec}`}
          rows={shown}
          rowKey={(r) => r.key}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-6">
              Nothing in the register for this section in {monthWord(period)}.
            </p>
          }
          columns={[
            {
              key: "row",
              head: "Row",
              primary: true,
              width: sec === "10.3" ? "14%" : "30%",
              cell: (r) => (
                <span className="flex min-w-0 flex-col py-1">
                  <span>
                    {r.code ? <Code>{r.code}</Code> : null} {r.label}
                  </span>
                  <span className="text-cap text-tk-ink-3 font-normal">
                    {r.group && (r.sec !== "10.6" || r.na?.includes("Isolates"))
                      ? `${r.group} · `
                      : ""}
                    eHMIS ID not verified
                  </span>
                </span>
              ),
            },
            ...section.cols.map((c) => ({
              key: c,
              head: c,
              align: "right" as const,
              cell: (r: FormRow) => {
                const v = cellView(mc, reach, hand, r, c);
                return (
                  <Cell
                    v={v}
                    label={`${rowName(r)}, ${c}`}
                    edit={edit}
                    kept={isWork}
                    onOpen={() => openCell(r, c, v)}
                    onType={(n) => type(v.key, n)}
                  />
                );
              },
            })),
          ]}
        />
      </div>
      {rows.length > 12 ? (
        <span>
          <Button size="s" tone="ghost" onClick={() => setAll(!all)}>
            {all ? "Show the first 12 rows" : `Show all ${rows.length} rows`}
          </Button>
        </span>
      ) : null}
      {sec === "10.2" && mc.unmapped.length ? (
        <section className="flex flex-col gap-1.5">
          <PeekHead>On the register, on no row of the form</PeekHead>
          <Related
            rows={[...new Set(mc.unmapped.map((u) => `${u.line.name}|${u.why}`))].map((k) => {
              const [name, why] = k.split("|");
              const ls = mc.unmapped.filter((u) => u.line.name === name).map((u) => u.line);
              return {
                key: k,
                title: `${name} · ${ls.length}`,
                note: why,
                action: (
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => setDrill({ title: name!, note: why!, lines: ls })}
                  >
                    Lines
                  </Button>
                ),
              };
            })}
            empty=""
          />
        </section>
      ) : null}
      {isWork && !edit ? (
        <span className="text-cap text-tk-ink-3">
          Checked forms are locked. Open a revision to change a figure.
        </span>
      ) : null}

      <FormDialog
        open={!!drill}
        onClose={() => setDrill(null)}
        title={drill?.title ?? ""}
        description={drill?.note}
        wide
      >
        {drill ? (
          <>
            <span className={cx("text-ui text-tk-ink", NUM)}>
              {drill.lines.length} register line{drill.lines.length === 1 ? "" : "s"}
              {drillTyped !== undefined && drillTyped !== drill.register
                ? ` · typed on the form: ${drillTyped}, register: ${drill.register}`
                : ""}
            </span>
            {drill.key && drillTyped !== undefined && drillTyped !== drill.register ? (
              <span>
                <Button
                  size="s"
                  disabledReason={edit ? undefined : "Only a draft can change."}
                  onClick={() => {
                    takeRegister(drill.key!, drill.title);
                    setDrill(null);
                  }}
                >
                  Use the register count
                </Button>
              </span>
            ) : null}
            <Lines lines={drill.lines} />
          </>
        ) : null}
      </FormDialog>

      <FormDialog
        open={dlg === "close"}
        onClose={() => setDlg(null)}
        title={`Close ${monthWord(period)}`}
        submit="Close the month"
        missing={
          !lead
            ? LEAD_ONLY
            : !checks.ended
              ? `The month runs to ${dateWord(monthEnd(period))}.`
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.hmis.closed = [...(d.hmis.closed ?? []), period];
            log(
              d,
              me,
              "Reports",
              "Closed the register month",
              `${monthWord(period)} · ${mc.open.length} line(s) still open, not counted`,
            );
          });
          setDlg(null);
          say(`${monthWord(period)} is closed.`);
        }}
      >
        <span className="text-ui text-tk-ink">
          {mc.open.length
            ? `${mc.open.length} line${mc.open.length > 1 ? "s are" : " is"} not released. They are not counted in ${monthWord(period)}.`
            : "Every line is released or rejected."}
        </span>
        {mc.open.length ? <Lines lines={mc.open} /> : null}
      </FormDialog>

      <FormDialog
        open={dlg === "export"}
        onClose={() => setDlg(null)}
        title={`Data value set · ${monthWord(period)}`}
        description={`DHIS2 period ${period.replace("-", "")} · ${vals.length} values`}
        wide
        submit={isWork && h.state === "signed" ? "Record as sent" : undefined}
        onSubmit={() => {
          mut((d) => {
            d.hmis.state = "exported";
            d.hmis.sent = { ...(d.hmis.sent ?? {}), [period]: TODAY };
            log(
              d,
              me,
              "Reports",
              "Exported the HMIS form",
              `${h.month} · revision ${h.revision} · ${timeliness(dueOf(period), TODAY).word}`,
            );
          });
          setDlg(null);
          say(`Recorded: ${timeliness(dueOf(period), TODAY).word.toLowerCase()}.`);
        }}
        extra={
          <Button onClick={download} icon={<DownloadIcon aria-hidden className="size-4" />}>
            Download
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Segments
            label="Format"
            value={fmt}
            onChange={setFmt}
            options={[
              { value: "json", label: "JSON" },
              { value: "csv", label: "CSV" },
            ]}
          />
          <Tag>IDs not verified</Tag>
        </div>
        <span className="text-cap text-tk-ink-2">
          Data element, category option and org unit IDs are unset: none could be checked against
          eHMIS. It cannot be imported until they are filled in.
        </span>
        <pre className="bg-tk-sunk rounded-ctl text-cap text-tk-ink m-0 max-h-72 overflow-auto px-3 py-2 break-all whitespace-pre-wrap">
          {preview}
        </pre>
      </FormDialog>
    </>
  );
}

/* ─── Weekly HMIS 033b ────────────────────────────────────────────────────────────────────────────── */

function Figure({ n, label, onOpen }: { n?: number; label: string; onOpen: () => void }) {
  if (n === undefined) return <span className="text-cap text-tk-ink-3">Not tested here</span>;
  return (
    <button
      type="button"
      aria-label={`${label}: ${n}. Open the register lines`}
      onClick={onOpen}
      className={cx(
        "text-ui text-tk-ink rounded-mark font-medium underline-offset-2 hover:underline",
        NUM,
        FOCUS,
      )}
    >
      {n}
    </button>
  );
}

function Weekly() {
  const { s, mut, say, me } = useLab();
  const [wid, setWid] = useState(WEEKS[2]!.id);
  const [drill, setDrill] = useState<Drill | null>(null);
  const lines = useMemo(() => registerLines(s), [s]);
  const w: Week = WEEKS.find((x) => x.id === wid)!;
  const rows = weekRows(lines, w);
  const mal = weekMalaria(lines, w);
  const sent = s.hmis.weekly?.[w.id];
  const timely = timeliness(w.due, sent);
  const span = `${dateWord(w.start)} to ${dateWord(w.end)}`;
  return (
    <>
      <Inset>
        <span className="font-medium">{WEEKLY.name}</span>
        <span className="text-cap text-tk-ink-2">
          The lab fills Tested and Positive; cases and deaths come from the clinics. Row mappings
          are a sample, not signed. {WEEKLY.source}.
        </span>
      </Inset>
      <div className={cx(CARD, "flex flex-col gap-3 p-4")}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="w-72 max-w-full">
            <PickField
              label="Week"
              value={wid}
              onChange={setWid}
              options={WEEKS.map((x) => ({
                value: x.id,
                label: `Week ${x.id.slice(-2)} · ${dateWord(x.start)} to ${dateWord(x.end)}`,
              }))}
            />
          </div>
          <Button
            size="s"
            tone="primary"
            disabledReason={
              sent
                ? "Already given to the In-Charge."
                : weekEnded(w)
                  ? undefined
                  : `The week runs to ${dateWord(w.end)}.`
            }
            onClick={() => {
              mut((d) => {
                d.hmis.weekly = { ...(d.hmis.weekly ?? {}), [w.id]: TODAY };
                log(
                  d,
                  me,
                  "Reports",
                  "Gave the lab's HMIS 033b counts to the In-Charge",
                  `Week ${w.id.slice(-2)} · ${span}`,
                );
              });
              say("Given to the In-Charge for the weekly return.");
            }}
            icon={<SendIcon aria-hidden className="size-4" />}
          >
            Give to the In-Charge
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-head text-tk-ink font-semibold">Week {w.id.slice(-2)}</span>
          <span className="text-cap text-tk-ink-2">
            {span} · DHIS2 period {w.period} · due Monday {dateWord(w.due)}
          </span>
          <Tag state={timely.late ? "doing" : sent ? "done" : "todo"}>
            {!sent && !weekEnded(w) ? "Week running" : timely.word}
          </Tag>
        </div>
      </div>
      <section className="flex flex-col gap-1.5">
        <PeekHead>5 · Summary of malaria cases tested</PeekHead>
        <div className={cx(CARD, "grid grid-cols-2 gap-3 p-4 @3xl:grid-cols-4")}>
          {mal.map((m) => (
            <span key={m.label} className="flex min-w-0 flex-col gap-0.5">
              <span className="text-cap text-tk-ink-3">{m.label}</span>
              <Figure
                n={m.lines.length}
                label={m.label}
                onOpen={() =>
                  setDrill({
                    title: m.label,
                    note: `Week ${w.id.slice(-2)} · ${span}`,
                    lines: m.lines,
                  })
                }
              />
            </span>
          ))}
        </div>
      </section>
      <section className="flex flex-col gap-1.5">
        <PeekHead>1 · Cases this week: tested and positive</PeekHead>
        <div className={CARD}>
          <DataTable
            label="HMIS 033b rows the lab fills"
            rows={rows}
            rowKey={(r) => r.code}
            columns={[
              {
                key: "code",
                head: "Condition",
                primary: true,
                width: "34%",
                sort: (a, b) => a.name.localeCompare(b.name),
                cell: (r) => (
                  <span>
                    <Code>{r.code}</Code> {r.name}
                  </span>
                ),
              },
              {
                key: "tested",
                head: "Tested",
                align: "right",
                cell: (r) => (
                  <Figure
                    n={r.tested?.length}
                    label={`${r.name}, tested`}
                    onOpen={() =>
                      setDrill({ title: `${r.name} · tested`, note: r.how, lines: r.tested ?? [] })
                    }
                  />
                ),
              },
              {
                key: "pos",
                head: "Pos. (+ve)",
                align: "right",
                cell: (r) => (
                  <Figure
                    n={r.pos?.length}
                    label={`${r.name}, positive`}
                    onOpen={() =>
                      setDrill({ title: `${r.name} · positive`, note: r.how, lines: r.pos ?? [] })
                    }
                  />
                ),
              },
              {
                key: "how",
                head: "How the lab counts it",
                cell: (r) => <span className="text-cap text-tk-ink-2">{r.how}</span>,
              },
            ]}
          />
        </div>
      </section>
      <FormDialog
        open={!!drill}
        onClose={() => setDrill(null)}
        title={drill?.title ?? ""}
        description={drill?.note}
        wide
      >
        {drill ? (
          <>
            <span className={cx("text-ui text-tk-ink", NUM)}>
              {drill.lines.length} register line{drill.lines.length === 1 ? "" : "s"}
            </span>
            <Lines lines={drill.lines} />
          </>
        ) : null}
      </FormDialog>
    </>
  );
}

/* ─── The page ────────────────────────────────────────────────────────────────────────────────────── */

export function HmisPage() {
  const { view, setView } = useLab();
  const tab = view("hmis", "month") as "month" | "week";
  return (
    <>
      <Tabs
        label="HMIS returns"
        value={tab}
        onChange={(v) => setView("hmis", v)}
        tabs={[
          { value: "month", label: "HMIS 105 monthly" },
          { value: "week", label: "HMIS 033b weekly" },
        ]}
      />
      {tab === "week" ? <Weekly /> : <Monthly />}
    </>
  );
}
