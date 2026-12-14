/**
 * Records (live: /lab/register, /lab/reports, /lab/hmis, /lab/audit). The daily register by section, with
 * restricted tests counted and never named; indicators counted from the sample specimens on the page (a rate with
 * nothing under it says "No data", never 0 %); the HMIS 105 laboratory section from the research transcription in
 * data/lab (unverified, OA-1) taken through count, check, sign and export; and the audit trail.
 */
import type { Audit, Spec, TestSection } from "./lab-data";
import type { DateRange } from "@/components/tether-kit";
import { useMemo, useState } from "react";
import {
  BellRingIcon,
  ClockIcon,
  DownloadIcon,
  FlaskConicalIcon,
  PencilLineIcon,
  PrinterIcon,
  SearchIcon,
  ShieldAlertIcon,
  TagIcon,
  TimerIcon,
  WrenchIcon,
  XCircleIcon,
} from "lucide-react";

import {
  BarChart,
  Button,
  Code,
  cx,
  DateRangePicker,
  Input,
  NUM,
  SavedViews,
  Stepper,
  Tag,
} from "@/components/tether-kit";
import hmis from "@/data/lab/hmis105-2019-09.json";
import { Inset, PickField } from "./desk-frame";
import { CARD, Figures, FilterChip, PeekHead, Related } from "./desk-parts";
import {
  lateBy,
  LEAD_ONLY,
  log,
  NOW,
  PTS,
  REJECT_WORD,
  TEST_SECTION_WORD as SECTION_WORD,
  test,
  TEST_SECTIONS,
  useLab,
} from "./lab-data";
import { pctOr } from "./lab-parts";
import { readSpec, ResultSummary } from "./lab-readout";

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m]! : Math.round((a[m - 1]! + a[m]!) / 2);
};
/**
 * Tests whose register line is counted and never named (sample: the class list is the lead's, signed). HIV and
 * syphilis carry the catalogue proposal's restricted classes (hiv, srh).
 */
const RESTRICTED = new Set(["hbv", "hiv", "syph"]);

/* ─── Register ────────────────────────────────────────────────────────────────────────────────────── */

export function RegisterPage() {
  const { s, mut, say, me } = useLab();
  const [sec, setSec] = useState<TestSection | "all">("all");
  const done = s.specs.filter((x) => x.stage === "released" || x.stage === "rejected");
  const rows = done.filter((x) => sec === "all" || test(x.test).section === sec);
  const shown = rows.filter((x) => !RESTRICTED.has(x.test));
  const hidden = rows.length - shown.length;
  const print = () => {
    mut((d) => {
      d.prints.unshift({
        at: `today ${NOW.time}`,
        what: `Daily register · ${sec === "all" ? "All sections" : SECTION_WORD[sec]}`,
        by: me,
      });
      log(
        d,
        me,
        "Reports",
        "Printed the daily register",
        `${sec === "all" ? "All sections" : SECTION_WORD[sec]} · ${NOW.day}`,
      );
    });
    say("Register printed. The print is in the audit trail.");
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-cap text-tk-ink-2 font-medium">{NOW.day}</span>
        <span className="flex flex-wrap gap-1.5">
          {(["all", ...TEST_SECTIONS] as const).map((k) => (
            <FilterChip
              key={k}
              label={k === "all" ? "All sections" : SECTION_WORD[k]}
              n={done.filter((x) => k === "all" || test(x.test).section === k).length}
              on={sec === k}
              onClick={() => setSec(k)}
            />
          ))}
        </span>
        <span className="ml-auto">
          <Button size="s" onClick={print}>
            <PrinterIcon aria-hidden className="size-4" /> Print
          </Button>
        </span>
      </div>
      <div className={cx(CARD, "overflow-x-auto")}>
        <table className="text-ui w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="text-cap text-tk-ink-3 border-tk-line border-b text-left">
              <th className="px-3 py-2 font-medium">Specimen</th>
              <th className="px-3 py-2 font-medium">Patient</th>
              <th className="px-3 py-2 font-medium">Test</th>
              <th className="px-3 py-2 font-medium">Outcome</th>
              <th className="px-3 py-2 font-medium">By</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((x) => (
              <tr key={x.id} className="border-tk-line border-b last:border-b-0">
                <td className="px-3 py-2">
                  <Code>{x.id}</Code>
                </td>
                <td className="px-3 py-2">
                  {PTS[x.pt]!.name}{" "}
                  <span className="text-cap text-tk-ink-3">· {PTS[x.pt]!.no}</span>
                </td>
                <td className="px-3 py-2">{test(x.test).name}</td>
                <td className="px-3 py-2">
                  {x.stage === "rejected" ? (
                    `Rejected: ${REJECT_WORD[x.rejected!.reason]}`
                  ) : (
                    <ResultSummary reads={readSpec(x, s.menu.ranges)} />
                  )}
                </td>
                <td className="text-tk-ink-2 px-3 py-2">
                  {x.releasedBy ?? x.rejected?.by ?? x.enteredBy}
                </td>
              </tr>
            ))}
            {!shown.length ? (
              <tr>
                <td colSpan={5} className="text-tk-ink-3 px-3 py-4">
                  Nothing released or rejected in this section today.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {hidden ? (
        <Inset>
          <span className="font-medium">
            {hidden} restricted test{hidden === 1 ? "" : "s"}, counted and not named
          </span>
          <span className="text-cap text-tk-ink-2">
            The register never names a patient for a restricted class. The class list here is
            sample.
          </span>
        </Inset>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <PeekHead>Printed before</PeekHead>
        <Related
          rows={s.prints.map((p, i) => ({ key: `${i}`, title: p.what, note: `${p.at} · ${p.by}` }))}
          empty="Nothing printed yet."
        />
      </div>
    </>
  );
}

/* ─── Reports ─────────────────────────────────────────────────────────────────────────────────────── */

type Period = "today" | "7d" | "month" | "last" | "3m" | "pick";
const PERIOD_WORD: Record<Period, string> = {
  today: "Today",
  "7d": "Last 7 days",
  month: "This month",
  last: "Last month",
  "3m": "Last 3 months",
  pick: "Pick dates",
};
const PERIOD_LINE: Record<Exclude<Period, "pick">, string> = {
  today: "Friday 11 December 2026",
  "7d": "5 to 11 December 2026",
  month: "December 2026 · to 11 December",
  last: "November 2026",
  "3m": "September to November 2026",
};
const isoDay = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export function ReportsPage() {
  const { s, mut, say, me, go } = useLab();
  const [period, setPeriod] = useState<Period>("today");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [ward, setWard] = useState("");
  const [section, setSection] = useState<TestSection | "">("");
  const [priority, setPriority] = useState<"" | "urgent" | "routine">("");
  const [focus, setFocus] = useState<"tat" | "rej" | "crit">("tat");
  const today =
    period === "today" ||
    (period === "pick" && range.from === "2026-12-11" && (!range.to || range.to === "2026-12-11"));
  const keep = (x: Spec) =>
    (!ward || x.from === ward) &&
    (!section || test(x.test).section === section) &&
    (!priority || (priority === "urgent" ? !!x.urgent : !x.urgent));
  const specs = s.specs.filter(keep);
  const got = specs.filter((x) => x.stage !== "to_receive");
  const rel = specs.filter((x) => x.stage === "released" && test(x.test).section !== "ref");
  const rej = specs.filter((x) => x.stage === "rejected");
  const tat = median(rel.map((x) => x.waited));
  const late = rel.filter((x) => lateBy(x) > 0).length;
  const acked = s.alerts.filter((a) => a.ack);
  const todayRuns = s.runs.filter((r) => r.day === 0);
  const failedRuns = todayRuns.filter((r) => r.status === "failed");
  const caught = s.ncs.filter((n) => n.source === "mislabel").length;
  const amended = rel.filter((x) => x.amended).length;
  const down = s.equipment.filter((e) => e.state === "down").length;
  const line =
    period === "pick"
      ? range.from
        ? `${isoDay(range.from)}${range.to ? ` to ${isoDay(range.to)}` : ""}`
        : "Choose the days"
      : PERIOD_LINE[period];
  const download = (what: string) => {
    mut((d) => log(d, me, "Reports", "Downloaded a report", `${what} · ${line}`));
    say(`${what} downloaded (demo: no file is made).`);
  };
  const bySection = (list: Spec[]) =>
    TEST_SECTIONS.map((k) => ({
      key: k,
      label: SECTION_WORD[k],
      value: list.filter((x) => test(x.test).section === k).length,
    }));
  const nd = (v: string | number) => (today ? v : "No data");
  return (
    <>
      <div className={cx(CARD, "flex flex-col gap-3 p-4")}>
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-head text-tk-ink font-semibold">{line}</span>
          <Button
            size="s"
            icon={<DownloadIcon aria-hidden className="size-4" />}
            onClick={() => download("Indicators")}
          >
            Download CSV
          </Button>
        </span>
        <div role="group" aria-label="Period" className="flex flex-wrap gap-1.5">
          {(Object.keys(PERIOD_WORD) as Period[]).map((k) => (
            <FilterChip
              key={k}
              label={PERIOD_WORD[k]}
              on={period === k}
              onClick={() => setPeriod(k)}
            />
          ))}
        </div>
        {period === "pick" ? (
          <div className="flex max-w-sm flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Days</span>
            <DateRangePicker
              label="Report period"
              placeholder="Choose the days"
              value={range}
              onChange={setRange}
              today="2026-12-11"
              max="2026-12-11"
            />
          </div>
        ) : null}
        <div className="grid gap-3 @2xl:grid-cols-3">
          <PickField
            label="Ward"
            value={ward}
            onChange={setWard}
            placeholder="All wards"
            options={[...new Set(s.specs.map((x) => x.from))].map((w) => ({ value: w, label: w }))}
          />
          <PickField
            label="Section"
            value={section}
            onChange={setSection}
            placeholder="All sections"
            options={TEST_SECTIONS.map((k) => ({
              value: k,
              label: SECTION_WORD[k],
            }))}
          />
          <PickField
            label="Priority"
            value={priority}
            onChange={setPriority}
            placeholder="All priorities"
            options={[
              { value: "urgent", label: "Urgent" },
              { value: "routine", label: "Routine" },
            ]}
          />
        </div>
        {!today ? (
          <span className="text-cap text-tk-ink-3">
            The demo holds today only, so this period shows No data: nothing was recorded, which is
            not the same as 0.
          </span>
        ) : null}
      </div>
      <Figures
        cols={4}
        items={[
          {
            label: "Tests released",
            value: nd(rel.length),
            note: today ? `${got.length} received` : "Nothing counted",
            icon: FlaskConicalIcon,
            open: () => setFocus("tat"),
            on: focus === "tat",
          },
          {
            label: "Later than stated",
            value: today ? pctOr(late, rel.length) : "No data",
            note: today
              ? `${late} of ${rel.length} · median ${tat ?? "no"} min (sample times)`
              : "Nothing counted",
            icon: TimerIcon,
            open: () => setFocus("tat"),
          },
          {
            label: "Specimens rejected",
            value: today ? pctOr(rej.length, got.length) : "No data",
            note: today ? `${rej.length} of ${got.length}` : "Nothing counted",
            icon: XCircleIcon,
            open: () => setFocus("rej"),
            on: focus === "rej",
          },
          {
            label: "Criticals acknowledged",
            value: today ? pctOr(acked.length, s.alerts.length) : "No data",
            note: today
              ? `${acked.length} of ${s.alerts.length}, from the call log`
              : "Nothing counted",
            icon: BellRingIcon,
            open: () => setFocus("crit"),
            on: focus === "crit",
          },
          {
            label: "QC runs rejected",
            value: today ? pctOr(failedRuns.length, todayRuns.length) : "No data",
            note: today ? `Of ${todayRuns.length} runs today` : "Nothing counted",
            icon: ShieldAlertIcon,
            open: () => go("quality", "iqc"),
          },
          {
            label: "Wrong label caught",
            value: nd(caught),
            note: "Nonconformities from a confirmed wrong sample",
            icon: TagIcon,
            open: () => go("quality", "nc"),
          },
          {
            label: "Corrected after release",
            value: today ? pctOr(amended, rel.length) : "No data",
            note: today ? `${amended} amended` : "Nothing counted",
            icon: PencilLineIcon,
            open: () => go("results"),
          },
          {
            label: "Equipment down",
            value: nd(down),
            note: "Machines out of service now",
            icon: WrenchIcon,
            open: () => go("equipment"),
          },
        ]}
      />
      <div className={cx(CARD, "flex flex-col gap-3 p-4")}>
        {!today ? (
          <span className="text-ui text-tk-ink-3">No data for this period in the demo.</span>
        ) : focus === "tat" ? (
          <>
            <PeekHead>Released today, by section</PeekHead>
            <BarChart label="Released today by section" bars={bySection(rel)} />
            <span className="text-cap text-tk-ink-3">
              {late} released late against the stated time. Stated times are sample. Referred tests
              are counted on Send-outs.
            </span>
          </>
        ) : focus === "rej" ? (
          <>
            <PeekHead>Rejections today, by reason</PeekHead>
            {rej.length ? (
              <BarChart
                label="Rejections today by reason"
                bars={(Object.keys(REJECT_WORD) as (keyof typeof REJECT_WORD)[])
                  .map((k) => ({
                    key: k,
                    label: REJECT_WORD[k],
                    value: rej.filter((x) => x.rejected?.reason === k).length,
                  }))
                  .filter((b) => b.value)}
              />
            ) : (
              <span className="text-ui text-tk-ink-3">No data: nothing rejected.</span>
            )}
          </>
        ) : (
          <>
            <PeekHead>Critical results today</PeekHead>
            <Related
              rows={s.alerts.map((a) => ({
                key: a.id,
                title: `${test(a.test).name} · ${PTS[a.pt]!.name}`,
                note: a.ack
                  ? `Acknowledged ${a.ack.how === "phone" ? "by phone" : "in the app"} by ${a.ack.by} at ${a.ack.at}`
                  : `Open since ${a.raised} · ${a.calls.length} call${a.calls.length === 1 ? "" : "s"}`,
              }))}
              empty="No critical result."
            />
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <PeekHead>Downloads</PeekHead>
        <Related
          rows={[
            { key: "ind", title: "Indicators", note: "CSV, the figures above with their counts" },
            {
              key: "tat",
              title: "Turnaround by test",
              note: "CSV, one line per released specimen, no names",
            },
            { key: "rej", title: "Rejections", note: "CSV, by reason and section" },
          ].map((r) => ({
            ...r,
            action: (
              <Button
                size="s"
                tone="ghost"
                aria-label={`Download ${r.title}`}
                onClick={() => download(r.title)}
              >
                <DownloadIcon aria-hidden className="size-4" /> CSV
              </Button>
            ),
          }))}
          empty=""
        />
      </div>
    </>
  );
}

/* ─── HMIS 105 ────────────────────────────────────────────────────────────────────────────────────── */

interface HmisRow {
  code: string | null;
  label: string;
  section: string;
  group: string | null;
  cells: { column: string }[];
}
const SECTIONS = hmis.sections.filter((x) => x.id.startsWith("10.") && x.columns.length);
const ROWS = hmis.rows as HmisRow[];
/** A proposed mapping from the desk's rejection reasons to the 10.7 rows: not signed (sample). */
const REJECT_ROW: Record<string, string> = {
  insufficient: "Inadequate specimen volume",
  haemolysed: "Hemolyzed specimen",
  unlabelled_or_mislabelled: "Wrong/Unclear specimen label",
  delayed: "Too old specimen",
  wrong_container: "Specimen type unacceptable for required test",
};
/**
 * A proposed mapping from the desk's tests to the 10.2 rows, counted from released specimens: a whole test counts
 * once per row it maps to (renal profile rows per result); positive only for a malaria or HBsAg test with an
 * abnormal word. Not signed (sample).
 */
const TEST_ROWS: Record<string, string[]> = {
  cbc: ["HE02"],
  bs: ["PS01"],
  mrdt: ["PS02"],
  hbsag: ["SR04"],
  rft: ["RP01", "RP03", "RP04", "RP05"],
  lft: ["LP01", "LP02", "LP03", "CX01", "CX04"],
  rbg: ["CX03"],
  fbg: ["CX03"],
  ure: ["MB06"],
};
const POSITIVE = new Set(["bs", "mrdt", "hbsag"]);
/** The 10.7 column a rejected specimen counts in, from its specimen type. */
const rejectColumn = (specimen: string) =>
  /urine/i.test(specimen) ? "Urine" : /stool/i.test(specimen) ? "Stool/Rectal Swab" : "Blood";
const STATE_STEP = ["draft", "checked", "signed", "exported"] as const;

export function HmisPage() {
  const { s, mut, say, me, lead } = useLab();
  const [sec, setSec] = useState(SECTIONS.find((x) => x.id === "10.7")!.id);
  const [all, setAll] = useState(false);
  const h = s.hmis;
  const at = STATE_STEP.indexOf(h.state);
  const section = SECTIONS.find((x) => x.id === sec)!;
  const rows = ROWS.filter((r) => r.section === sec);
  const counted = useMemo(() => {
    const out: Record<string, number> = {};
    for (const x of s.specs.filter((y) => y.stage === "rejected")) {
      const row = REJECT_ROW[x.rejected!.reason] ?? "Other reasons";
      const col = rejectColumn(test(x.test).specimen);
      out[`${row}|${col}`] = (out[`${row}|${col}`] ?? 0) + 1;
    }
    for (const x of s.specs.filter((y) => y.stage === "released")) {
      const pos = POSITIVE.has(x.test) && readSpec(x).some((r) => r.need && r.abn);
      for (const code of TEST_ROWS[x.test] ?? []) {
        out[`${code}|Number Done`] = (out[`${code}|Number Done`] ?? 0) + 1;
        if (POSITIVE.has(x.test))
          out[`${code}|Number Positive`] = (out[`${code}|Number Positive`] ?? 0) + (pos ? 1 : 0);
      }
    }
    return out;
  }, [s.specs]);
  const auto = (r: HmisRow, c: string) =>
    sec === "10.7"
      ? counted[`${r.label}|${c}`]
      : sec === "10.2" && r.code
        ? counted[`${r.code}|${c}`]
        : undefined;
  const key = (r: HmisRow, c: string) => `${r.code ?? r.label}|${c}`;
  const cell = (r: HmisRow, c: string) => auto(r, c) ?? h.hand[key(r, c)];
  const locked = h.state !== "draft";
  const move = (to: (typeof STATE_STEP)[number], what: string) => {
    mut((d) => {
      d.hmis.state = to;
      log(
        d,
        me,
        "Reports",
        what,
        `HMIS 105 laboratory section · ${h.month} · revision ${h.revision}`,
      );
    });
    say(`${what}.`);
  };
  const shown = all ? rows : rows.slice(0, 10);
  return (
    <>
      <Inset>
        <span className="font-medium">From the research transcription, unverified (OA-1)</span>
        <span className="text-cap text-tk-ink-2">
          Rows and columns come from data/lab/hmis105-2019-09.json, read from the 2019 print by text
          extraction and not checked against the printed form or eHMIS. The rejection and test
          mappings are proposed and unsigned. Counts are from the demo.
        </span>
      </Inset>
      <div className={cx(CARD, "flex flex-col gap-3 p-4")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-head text-tk-ink font-semibold">
            {h.month} · revision {h.revision}
          </span>
          <span className="flex flex-wrap gap-1.5">
            {h.state === "draft" ? (
              <Button
                size="s"
                tone="primary"
                onClick={() => move("checked", "Checked the HMIS counts")}
              >
                Mark checked
              </Button>
            ) : h.state === "checked" ? (
              <Button
                size="s"
                tone="primary"
                disabledReason={lead ? undefined : `${LEAD_ONLY} The In-Charge signs.`}
                onClick={() => move("signed", "Signed the HMIS form as In-Charge")}
              >
                Sign as In-Charge
              </Button>
            ) : h.state === "signed" ? (
              <Button
                size="s"
                tone="primary"
                onClick={() => move("exported", "Exported the HMIS form")}
              >
                Export CSV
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
        <Stepper
          label="HMIS form"
          steps={[
            { id: "count", label: "Count", state: at === 0 ? "current" : "done" },
            { id: "check", label: "Check", state: at === 1 ? "current" : at > 1 ? "done" : "todo" },
            {
              id: "sign",
              label: "Sign (In-Charge)",
              state: at === 2 ? "current" : at > 2 ? "done" : "todo",
            },
            { id: "export", label: "Export", state: at === 3 ? "done" : "todo" },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-sm">
          <PickField
            label="Section"
            value={sec}
            onChange={(v) => {
              setSec(v);
              setAll(false);
            }}
            options={SECTIONS.map((x) => ({
              value: x.id,
              label: `${x.id} · ${x.title.split(" (")[0]}`,
            }))}
          />
        </div>
        <span className="text-cap text-tk-ink-3 pb-2">
          {sec === "10.7"
            ? "Counted by the desk from today's rejections, by specimen; the rest typed by hand."
            : sec === "10.2"
              ? "Counted by the desk from today's released tests (proposed mapping); the rest typed by hand."
              : "Typed by hand: no signed mapping for this section yet."}
        </span>
      </div>
      <div className={cx(CARD, "overflow-x-auto")}>
        <table
          className="text-ui w-full border-collapse"
          style={{ minWidth: 220 + section.columns.length * 96 }}
        >
          <thead>
            <tr className="text-cap text-tk-ink-3 border-tk-line border-b text-left">
              <th className="px-3 py-2 font-medium">Row</th>
              {section.columns.map((c) => (
                <th key={c} className="px-2 py-2 text-right font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={`${r.code}${i}`} className="border-tk-line border-b last:border-b-0">
                <td className="px-3 py-1.5">
                  {r.code ? <Code>{r.code}</Code> : null} {r.label}
                  {r.group ? <span className="text-cap text-tk-ink-3"> · {r.group}</span> : null}
                </td>
                {section.columns.map((c) => {
                  const counts = auto(r, c);
                  return (
                    <td key={c} className="px-2 py-1 text-right">
                      {counts !== undefined || locked ? (
                        <span className={NUM}>{cell(r, c) ?? ""}</span>
                      ) : (
                        <Input
                          aria-label={`${r.label}, ${c}`}
                          inputMode="numeric"
                          value={h.hand[key(r, c)]?.toString() ?? ""}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, "");
                            mut((d) => {
                              if (v) d.hmis.hand[key(r, c)] = Number(v);
                              else delete d.hmis.hand[key(r, c)];
                            });
                          }}
                          className={cx("w-16 text-right", NUM)}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 10 ? (
        <span>
          <Button size="s" tone="ghost" onClick={() => setAll(!all)}>
            {all ? "Show the first 10 rows" : `Show all ${rows.length} rows`}
          </Button>
        </span>
      ) : null}
      {locked ? (
        <span className="text-cap text-tk-ink-3">
          Checked forms are locked. Open a revision to change a count.
        </span>
      ) : null}
    </>
  );
}

/* ─── Audit ───────────────────────────────────────────────────────────────────────────────────────── */

const CATS: Audit["cat"][] = [
  "Bench",
  "Criticals",
  "Quality",
  "Equipment",
  "Stock",
  "Send-outs",
  "Downtime",
  "Reports",
  "Set-up",
];
const DAY_WORD = (d: number) => (d === 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`);

export function AuditPage() {
  const { s, me } = useLab();
  const [saved, setSaved] = useState("all");
  const [cat, setCat] = useState<Audit["cat"] | "">("");
  const [q, setQ] = useState("");
  const rows = s.audit.filter(
    (a) =>
      (saved === "all" || (saved === "mine" ? a.who === me : a.day === 0)) &&
      (!cat || a.cat === cat) &&
      (!q.trim() ||
        `${a.action} ${a.details} ${a.who}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const days = [...new Set(rows.map((a) => a.day))].sort((x, y) => x - y);
  return (
    <>
      <SavedViews
        label="Audit views"
        current={saved}
        onChange={setSaved}
        views={[
          { id: "all", label: "Everything", count: s.audit.length },
          { id: "today", label: "Today", count: s.audit.filter((a) => a.day === 0).length },
          { id: "mine", label: "Mine", count: s.audit.filter((a) => a.who === me).length },
        ]}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full max-w-xs">
          <Input
            aria-label="Search the audit trail"
            placeholder="Search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <span className="flex flex-wrap gap-1.5">
          {CATS.map((c) => {
            const n = s.audit.filter((a) => a.cat === c).length;
            return n ? (
              <FilterChip
                key={c}
                label={c}
                n={n}
                on={cat === c}
                onClick={() => setCat(cat === c ? "" : c)}
              />
            ) : null;
          })}
        </span>
      </div>
      {days.length ? (
        days.map((d) => (
          <section key={d} className="flex flex-col gap-1.5">
            <PeekHead>{DAY_WORD(d)}</PeekHead>
            <div className={CARD}>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {rows
                  .filter((a) => a.day === d)
                  .map((a) => (
                    <li key={a.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2">
                      <span className={cx("text-cap text-tk-ink-3 w-12 pt-0.5", NUM)}>
                        <ClockIcon aria-hidden className="mr-1 inline size-3" />
                        {a.at}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-ui text-tk-ink">
                          {a.action} <span className="text-tk-ink-3">· {a.who}</span>
                        </span>
                        <span className="text-cap text-tk-ink-2 break-words">{a.details}</span>
                      </span>
                      <Tag>{a.cat}</Tag>
                    </li>
                  ))}
              </ul>
            </div>
          </section>
        ))
      ) : (
        <span className="text-ui text-tk-ink-3">
          <SearchIcon aria-hidden className="mr-1 inline size-4" />
          Nothing matches.
        </span>
      )}
    </>
  );
}
