"use client";

/**
 * Reports (live: /lab/reports). The lead's management reports, each counted from the register's lines
 * (lab-register-data.ts) and the desk's own records over a chosen period, ward, section and priority: workload,
 * turnaround against the stated time, rejections, critical calls, referrals, and quality, stock and downtime with
 * a door to HMIS 105. Each report gives its figures, compact tables, a small chart only where a shape helps, a CSV
 * and a printout. A rate with nothing under it says "No data", never 0 %; a target nobody set says "Not set".
 */
import type { Figure } from "./desk-parts";
import type { LabState, RejectReason, StockItem } from "./lab-data";
import type { Paper } from "./lab-print";
import type { Period, RTableData } from "./lab-records-parts";
import type { RegRow, RegSection } from "./lab-register-data";
import type { DateRange } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  ActivityIcon,
  AlertTriangleIcon,
  BellRingIcon,
  CalendarDaysIcon,
  ClockIcon,
  DownloadIcon,
  FlaskConicalIcon,
  GaugeIcon,
  PhoneOffIcon,
  PrinterIcon,
  ShieldAlertIcon,
  TimerIcon,
  TruckIcon,
  UnplugIcon,
  XCircleIcon,
} from "lucide-react";

import { BarChart, Button, cx, ICON, Segments } from "@/components/tether-kit";
import { FormDialog, PickField } from "./desk-frame";
import { CARD, Figures, FilterChip, PeekHead, Related } from "./desk-parts";
import { log, NOW, QC_WORD, REJECT_WORD, test, useLab } from "./lab-data";
import { addDays, TODAY } from "./lab-hmis-data";
import { PrintPreview } from "./lab-print";
import { Columns, FIRST_DAY, PeriodPick, PrintDoc, RTable, spanOf } from "./lab-records-parts";
import {
  dayLabel,
  daysIn,
  median,
  minsWord,
  pct,
  pctile,
  REG_SECTION_WORD,
  REG_SECTIONS,
  registerRows,
  saveCsv,
  toCsv,
} from "./lab-register-data";
import { reconOf } from "./lab-stock-x";

type Rep = "work" | "tat" | "rej" | "crit" | "refer" | "qual";
const REP_WORD: Record<Rep, string> = {
  work: "Workload",
  tat: "Turnaround",
  rej: "Rejections",
  crit: "Critical results",
  refer: "Referrals",
  qual: "Quality, stock and downtime",
};

interface Built {
  figures: Omit<Figure, "open" | "on">[];
  tables: RTableData[];
  chart?: ReactNode;
  /** Doors to the page that holds the records behind the report. */
  doors?: { label: string; go: () => void }[];
}

const byKey = <T,>(xs: readonly T[], key: (x: T) => string) => {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    m.set(k, [...(m.get(k) ?? []), x]);
  }
  return m;
};

/* ─── Workload ────────────────────────────────────────────────────────────────────────────────────── */

function workload(rows: RegRow[], days: string[]): Built {
  const rel = rows.filter((r) => r.state === "released");
  const live = days.filter((d) => d >= FIRST_DAY && d <= TODAY);
  const hours = Array.from({ length: 24 }, (_, h) => ({
    key: `h${h}`,
    label: String(h).padStart(2, "0"),
    value: rows.filter((r) => r.recv && Number(r.recv.slice(0, 2)) === h).length,
  }));
  const peak = hours.reduce((m, h) => (h.value > m.value ? h : m), hours[0]!);
  const perDay = live.map((d) => ({
    key: d,
    label: dayLabel(d).replace(/^\w+ /, ""),
    value: rows.filter((r) => r.date === d).length,
  }));
  const tests = [
    ...byKey(
      rows.filter((r) => r.kind === "test"),
      (r) => r.test,
    ).entries(),
  ]
    .map(([, xs]) => xs)
    .sort((a, b) => b.length - a.length);
  return {
    figures: [
      {
        label: "Specimens received",
        value: rows.length.toLocaleString("en-GB"),
        note: `${rel.length.toLocaleString("en-GB")} released`,
        icon: FlaskConicalIcon,
      },
      {
        label: "A day, on average",
        value: live.length ? Math.round(rows.length / live.length) : "No data",
        note: `Over ${live.length} day${live.length === 1 ? "" : "s"} on the register`,
        icon: CalendarDaysIcon,
      },
      {
        label: "Busiest hour of receipt",
        value: peak.value ? `${peak.label}:00` : "No data",
        note: peak.value ? `${peak.value} received in that hour` : "No receipt times",
        icon: ClockIcon,
      },
      {
        label: "Urgent",
        value: pct(rows.filter((r) => r.urgent).length, rows.length),
        note: `${rows.filter((r) => r.urgent).length} marked urgent`,
        icon: ActivityIcon,
      },
    ],
    chart: (
      <div className="grid gap-4 @3xl:grid-cols-2">
        {perDay.length > 1 ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <PeekHead>Specimens a day</PeekHead>
            <Columns
              label="Specimens received a day"
              bars={perDay}
              every={Math.max(1, Math.ceil(perDay.length / 6))}
              unit="specimens"
            />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1.5">
          <PeekHead>Received by hour of the day</PeekHead>
          <Columns label="Specimens received by hour" bars={hours} every={6} unit="specimens" />
        </div>
      </div>
    ),
    tables: [
      {
        key: "sec",
        title: "By section",
        cols: [
          { head: "Section" },
          { head: "Received", num: true },
          { head: "Released", num: true },
          { head: "Rejected", num: true },
          { head: "Share", num: true },
        ],
        rows: REG_SECTIONS.map((k) => {
          const xs = rows.filter((r) => r.section === k);
          return [
            REG_SECTION_WORD[k],
            xs.length,
            xs.filter((r) => r.state === "released").length,
            xs.filter((r) => r.state === "rejected").length,
            pct(xs.length, rows.length),
          ];
        }).filter((r) => r[1]),
      },
      {
        key: "test",
        title: "By test",
        cols: [
          { head: "Test" },
          { head: "Section" },
          { head: "Received", num: true },
          { head: "Urgent", num: true },
          { head: "Share", num: true },
        ],
        rows: tests.map((xs) => [
          xs[0]!.name,
          REG_SECTION_WORD[xs[0]!.section],
          xs.length,
          xs.filter((r) => r.urgent).length,
          pct(xs.length, rows.length),
        ]),
      },
      {
        key: "ward",
        title: "By ward or clinic",
        cols: [
          { head: "Ward or clinic" },
          { head: "Visit" },
          { head: "Received", num: true },
          { head: "Urgent", num: true },
          { head: "Share", num: true },
        ],
        rows: [...byKey(rows, (r) => r.from).entries()]
          .sort((a, b) => b[1].length - a[1].length)
          .map(([w, xs]) => [
            w,
            xs[0]!.visit,
            xs.length,
            xs.filter((r) => r.urgent).length,
            pct(xs.length, rows.length),
          ]),
      },
    ],
  };
}

/* ─── Turnaround ──────────────────────────────────────────────────────────────────────────────────── */

function turnaround(rows: RegRow[]): Built {
  const timed = rows.filter((r) => r.tat !== undefined);
  const tats = timed.map((r) => r.tat!);
  const withStated = timed.filter((r) => r.stated);
  const late = withStated.filter((r) => r.late);
  const line = (xs: RegRow[]) => {
    const t = xs.map((r) => r.tat!);
    const st = xs.filter((r) => r.stated);
    return [
      xs.length,
      median(t) ?? "No data",
      pctile(t, 90) ?? "No data",
      pct(st.filter((r) => !r.late).length, st.length),
      st.filter((r) => r.late).length,
    ] as const;
  };
  const bench = rows.filter((r) => r.spec && r.state === "released");
  const gap = (a?: string, b?: string) => {
    const x = a ? /(\d{2}):(\d{2})$/.exec(a) : null;
    const y = b ? /(\d{2}):(\d{2})$/.exec(b) : null;
    return x && y ? Number(y[1]) * 60 + Number(y[2]) - Number(x[1]) * 60 - Number(x[2]) : null;
  };
  const stage = (label: string, f: (r: RegRow) => number | null) => {
    const xs = bench.map(f).filter((x): x is number => x !== null && x >= 0);
    return [label, xs.length, median(xs) ?? "No data", pctile(xs, 90) ?? "No data"] as const;
  };
  return {
    figures: [
      {
        label: "Median, receipt to release",
        value: minsWord(median(tats)),
        note: `${timed.length.toLocaleString("en-GB")} released with both times`,
        icon: TimerIcon,
      },
      {
        label: "90th percentile",
        value: minsWord(pctile(tats, 90)),
        note: "Nine in ten were released within this",
        icon: GaugeIcon,
      },
      {
        label: "Within the stated time",
        value: pct(withStated.length - late.length, withStated.length),
        note: `${withStated.length - late.length} of ${withStated.length} (stated times are sample)`,
        icon: ClockIcon,
      },
      {
        label: "Later than stated",
        value: late.length.toLocaleString("en-GB"),
        note: late.length
          ? `Longest over by ${minsWord(Math.max(...late.map((r) => r.tat! - r.stated!)))}`
          : "None",
        icon: AlertTriangleIcon,
      },
    ],
    tables: [
      {
        key: "test",
        title: "By test, receipt to release (minutes)",
        cols: [
          { head: "Test" },
          { head: "Stated", num: true },
          { head: "Released", num: true },
          { head: "Median", num: true },
          { head: "90th pct", num: true },
          { head: "Within stated", num: true },
          { head: "Late", num: true },
        ],
        rows: [...byKey(timed, (r) => r.test).values()]
          .sort((a, b) => b.length - a.length)
          .map((xs) => {
            const l = line(xs);
            return [xs[0]!.name, xs[0]!.stated ?? "Not set", ...l];
          }),
        foot: "Stated times are the test menu's sample times, not signed.",
      },
      {
        key: "sec",
        title: "By section (minutes)",
        cols: [
          { head: "Section" },
          { head: "Released", num: true },
          { head: "Median", num: true },
          { head: "90th pct", num: true },
          { head: "Within stated", num: true },
          { head: "Late", num: true },
        ],
        rows: REG_SECTIONS.map((k) => timed.filter((r) => r.section === k))
          .filter((xs) => xs.length)
          .map((xs) => [REG_SECTION_WORD[xs[0]!.section], ...line(xs)]),
      },
      {
        key: "stage",
        title: "By stage, today's bench (minutes)",
        cols: [
          { head: "Stage" },
          { head: "Specimens", num: true },
          { head: "Median", num: true },
          { head: "90th pct", num: true },
        ],
        rows: bench.length
          ? [
              stage("Collection to receipt", (r) => gap(r.spec!.collected, r.spec!.received)),
              stage("Receipt to result entered", (r) => gap(r.spec!.received, r.spec!.entered)),
              stage("Entered to released", (r) => gap(r.spec!.entered, r.spec!.released)),
            ]
          : [],
        foot: "Past lines hold receipt and release only, so stages are counted on today's bench.",
      },
    ],
  };
}

/* ─── Rejections ──────────────────────────────────────────────────────────────────────────────────── */

function rejections(rows: RegRow[]): Built {
  const rej = rows.filter((r) => r.state === "rejected");
  const reasons = [...byKey(rej, (r) => r.reject ?? "none").entries()].sort(
    (a, b) => b[1].length - a[1].length,
  );
  const wards = [...byKey(rows, (r) => r.from).entries()]
    .map(([w, xs]) => ({ w, n: xs.length, r: xs.filter((x) => x.state === "rejected").length }))
    .sort((a, b) => b.r / (b.n || 1) - a.r / (a.n || 1));
  const word = (k: string) => (k === "none" ? "Not recorded" : REJECT_WORD[k as RejectReason]);
  return {
    figures: [
      {
        label: "Rejection rate",
        value: pct(rej.length, rows.length),
        note: `${rej.length} of ${rows.length.toLocaleString("en-GB")} received`,
        icon: XCircleIcon,
      },
      {
        label: "Commonest reason",
        value: reasons[0] ? reasons[0][1].length : "No data",
        note: reasons[0] ? word(reasons[0][0]) : "Nothing rejected",
        icon: AlertTriangleIcon,
      },
      {
        label: "Highest ward rate",
        value: wards[0]?.r ? pct(wards[0].r, wards[0].n) : "No data",
        note: wards[0]?.r ? `${wards[0].w}, ${wards[0].r} of ${wards[0].n}` : "Nothing rejected",
        icon: ShieldAlertIcon,
      },
      {
        label: "Asked for a new sample",
        value: rows.filter((r) => r.spec?.rejected?.recollect).length,
        note: "Today's bench: a recollection asked",
        icon: ActivityIcon,
      },
    ],
    chart: rej.length ? (
      <div className="flex min-w-0 flex-col gap-1.5">
        <PeekHead>Rejected, by reason</PeekHead>
        <BarChart
          label="Rejected specimens by reason"
          bars={reasons.map(([k, xs]) => ({ key: k, label: word(k), value: xs.length }))}
        />
      </div>
    ) : undefined,
    tables: [
      {
        key: "reason",
        title: "By reason",
        cols: [{ head: "Reason" }, { head: "Rejected", num: true }, { head: "Share", num: true }],
        rows: reasons.map(([k, xs]) => [word(k), xs.length, pct(xs.length, rej.length)]),
      },
      {
        key: "ward",
        title: "By ward or clinic",
        cols: [
          { head: "Ward or clinic" },
          { head: "Received", num: true },
          { head: "Rejected", num: true },
          { head: "Rate", num: true },
        ],
        rows: wards.map((x) => [x.w, x.n, x.r, pct(x.r, x.n)]),
      },
      {
        key: "sec",
        title: "By section",
        cols: [
          { head: "Section" },
          { head: "Received", num: true },
          { head: "Rejected", num: true },
          { head: "Rate", num: true },
        ],
        rows: REG_SECTIONS.map((k) => {
          const xs = rows.filter((r) => r.section === k);
          const n = xs.filter((r) => r.state === "rejected").length;
          return [REG_SECTION_WORD[k], xs.length, n, pct(n, xs.length)];
        }).filter((r) => r[1]),
      },
    ],
  };
}

/* ─── Critical results ────────────────────────────────────────────────────────────────────────────── */

function criticals(rows: RegRow[]): Built {
  const crit = rows.filter((r) => r.critical);
  const mins = crit.map((r) => r.crit?.mins).filter((x): x is number => x !== undefined);
  const unreached = crit.filter((r) => r.crit && !r.crit.reached);
  return {
    figures: [
      {
        label: "Critical results",
        value: crit.length,
        note: `${pct(crit.length, rows.filter((r) => r.state === "released").length)} of released`,
        icon: BellRingIcon,
      },
      {
        label: "Median time to reach",
        value: minsWord(median(mins)),
        note: "Release to the first person reached · target not set",
        icon: TimerIcon,
      },
      {
        label: "Longest to reach",
        value: minsWord(mins.length ? Math.max(...mins) : null),
        note: `90th percentile ${minsWord(pctile(mins, 90))}`,
        icon: ClockIcon,
      },
      {
        label: "Nobody reached",
        value: unreached.length,
        note: unreached.length
          ? "Open on Criticals, or closed unreached"
          : "Every call reached someone",
        icon: PhoneOffIcon,
      },
    ],
    tables: [
      {
        key: "test",
        title: "By test",
        cols: [
          { head: "Test" },
          { head: "Criticals", num: true },
          { head: "Median to reach (min)", num: true },
          { head: "Nobody reached", num: true },
        ],
        rows: [...byKey(crit, (r) => r.test || r.name).values()].map((xs) => {
          const m = xs.map((r) => r.crit?.mins).filter((x): x is number => x !== undefined);
          return [
            xs[0]!.name,
            xs.length,
            median(m) ?? "No data",
            xs.filter((r) => r.crit && !r.crit.reached).length,
          ];
        }),
      },
      {
        key: "list",
        title: "Each critical result",
        cols: [
          { head: "Lab number" },
          { head: "Date" },
          { head: "Test" },
          { head: "From" },
          { head: "To reach (min)", num: true },
          { head: "Outcome" },
        ],
        rows: crit.map((r) => [
          r.id,
          dayLabel(r.date),
          r.name,
          r.from,
          r.crit?.mins ?? "Not recorded",
          r.crit ? (r.crit.reached ? "Reached" : "Nobody reached yet") : "Not recorded",
        ]),
        foot: "Values are not repeated here. The call target is not set, so nothing is judged late.",
      },
    ],
  };
}

/* ─── Referrals ───────────────────────────────────────────────────────────────────────────────────── */

function referrals(s: LabState, rows: RegRow[]): Built {
  const ref = rows.filter((r) => r.referred);
  const back = ref.filter((r) => r.refer?.back);
  const days = back.map((r) => r.refer!.days!).filter((d) => d >= 0);
  const target = (testId: string) => {
    for (const p of s.partners) {
      const t = p.mon?.target[testId];
      if (t !== undefined) return t;
    }
    return undefined;
  };
  return {
    figures: [
      {
        label: "Sent out",
        value: ref.length,
        note: `${back.length} back, ${ref.length - back.length} still out`,
        icon: TruckIcon,
      },
      {
        label: "Median days out",
        value: median(days) === null ? "No data" : `${median(days)} d`,
        note: `90th percentile ${pctile(days, 90) === null ? "no data" : `${pctile(days, 90)} d`}`,
        icon: TimerIcon,
      },
      {
        label: "Still out",
        value: ref.length - back.length,
        note: "Sent in this period, no result yet",
        icon: ClockIcon,
      },
      {
        label: "With an agreed target",
        value: ref.filter((r) => target(r.test) !== undefined).length,
        note: "Partner targets are demo figures",
        icon: GaugeIcon,
      },
    ],
    tables: [
      {
        key: "test",
        title: "By test",
        cols: [
          { head: "Test" },
          { head: "Sent", num: true },
          { head: "Back", num: true },
          { head: "Median days", num: true },
          { head: "90th pct days", num: true },
          { head: "Target days", num: true },
          { head: "Still out", num: true },
        ],
        rows: [...byKey(ref, (r) => r.name).values()]
          .sort((a, b) => b.length - a.length)
          .map((xs) => {
            const d = xs.filter((r) => r.refer?.back).map((r) => r.refer!.days!);
            return [
              xs[0]!.name,
              xs.length,
              d.length,
              median(d) ?? "No data",
              pctile(d, 90) ?? "No data",
              target(xs[0]!.test) ?? "Not set",
              xs.length - d.length,
            ];
          }),
        foot: "Days from sent to back. A target is shown only where the partner's agreement gives one.",
      },
    ],
  };
}

/* ─── Quality, stock and downtime ─────────────────────────────────────────────────────────────────── */

const MONTH_NO: Record<string, string> = {
  October: "10",
  November: "11",
  December: "12",
};
/** "Tuesday 17 November, 14:05" → ISO date and minutes. */
const whenOf = (t: string) => {
  const m = /(\d{1,2}) (October|November|December),? (\d{2}):(\d{2})/.exec(t);
  return m
    ? {
        iso: `2026-${MONTH_NO[m[2]!]}-${m[1]!.padStart(2, "0")}`,
        mins: Number(m[3]) * 60 + Number(m[4]),
      }
    : null;
};

function quality(s: LabState, rows: RegRow[], all: RegRow[], from: string, to: string): Built {
  const runs = s.runs.filter((r) => {
    const d = addDays(TODAY, -r.day);
    return d >= from && d <= to;
  });
  const plans = byKey(runs, (r) => r.plan);
  const downs = s.downtime
    .map((d) => ({ d, a: whenOf(d.from), b: d.to ? whenOf(d.to) : null }))
    .filter((x) => x.a && x.a.iso >= from && x.a.iso <= to);
  const nov = all.filter((r) => r.date.startsWith("2026-11") && r.state === "released");
  const recon = s.items.map((it: StockItem) => ({ it, r: reconOf(s, it) })).filter((x) => x.r);
  return {
    figures: [
      {
        label: "QC runs",
        value: runs.length,
        note: `${runs.filter((r) => r.status === "failed").length} rejected, ${runs.filter((r) => r.status === "warning").length} with a warning`,
        icon: ShieldAlertIcon,
      },
      {
        label: "EQA rounds open",
        value: s.eqa.filter((e) => e.state !== "scored").length,
        note: `${s.eqa.filter((e) => e.score === "unacceptable").length} scored unacceptable`,
        icon: GaugeIcon,
      },
      {
        label: "Downtimes",
        value: downs.length,
        note: `${rows.filter((r) => r.paper).length} lines entered from paper`,
        icon: UnplugIcon,
      },
      {
        label: "Kits with unexplained loss",
        value: recon.filter((x) => x.r!.flagged && !s.stockx.explained[x.it.id]).length,
        note: `Of ${recon.length} counted, last month`,
        icon: AlertTriangleIcon,
      },
    ],
    tables: [
      {
        key: "qc",
        title: "Internal QC by plan",
        cols: [
          { head: "Test" },
          { head: "Runs", num: true },
          { head: "Passed", num: true },
          { head: "Warning", num: true },
          { head: "Rejected", num: true },
          { head: "Last" },
        ],
        rows: [...plans.entries()].map(([id, xs]) => {
          const plan = s.plans.find((p) => p.id === id);
          const lastRun = [...xs].sort((a, b) => a.day - b.day || b.at.localeCompare(a.at))[0]!;
          return [
            plan ? test(plan.test).name : id,
            xs.length,
            xs.filter((r) => r.status === "passed").length,
            xs.filter((r) => r.status === "warning").length,
            xs.filter((r) => r.status === "failed").length,
            QC_WORD[lastRun.status],
          ];
        }),
      },
      {
        key: "eqa",
        title: "External quality assessment",
        cols: [{ head: "Scheme" }, { head: "Round" }, { head: "State" }, { head: "Score" }],
        rows: s.eqa.map((e) => [
          e.scheme,
          e.round,
          e.state === "to_run" ? "To run" : e.state === "submitted" ? "Submitted" : "Scored",
          e.score ? e.score[0]!.toUpperCase() + e.score.slice(1) : "Not scored",
        ]),
        foot: "Every round on file, whatever the period.",
      },
      {
        key: "stock",
        title: "Kits against tests, November 2026",
        cols: [
          { head: "Item" },
          { head: "Tests the kits give", num: true },
          { head: "Tests on stock count", num: true },
          { head: "Tests on the register", num: true },
          { head: "Unaccounted", num: true },
        ],
        rows: recon.map(({ it, r }) => [
          it.name,
          r!.available,
          r!.u.tests,
          it.for.length ? nov.filter((x) => it.for.includes(x.test)).length : "Not linked",
          r!.gap,
        ]),
        foot: "The register's count is November's released lines for the item's tests; a gap against the stock count is worth a look.",
      },
      {
        key: "down",
        title: "Downtimes in the period",
        cols: [
          { head: "Downtime" },
          { head: "From" },
          { head: "Minutes", num: true },
          { head: "Why" },
        ],
        rows: downs.map(({ d, a, b }) => [
          d.id,
          d.from,
          b && a && b.iso === a.iso ? b.mins - a.mins : d.to ? "Over a day" : "Still down",
          d.why,
        ]),
      },
    ],
  };
}

/* ─── The page ────────────────────────────────────────────────────────────────────────────────────── */

export function ReportsPage() {
  const { s, mut, say, me, go, view, setView } = useLab();
  const all = useMemo(() => registerRows(s), [s]);
  const rep = view("reports", "work") as Rep;
  const [period, setPeriod] = useState<Period>("7d");
  const [range, setRange] = useState<DateRange>({ from: "", to: "" });
  const [ward, setWard] = useState("");
  const [section, setSection] = useState<RegSection | "">("");
  const [priority, setPriority] = useState<"" | "urgent" | "routine">("");
  const [printing, setPrinting] = useState(false);
  const span = spanOf(period, range);
  const rows = span
    ? all.filter(
        (r) =>
          r.date >= span.from &&
          r.date <= span.to &&
          (!ward || r.from === ward) &&
          (!section || r.section === section) &&
          (!priority || (priority === "urgent" ? r.urgent : !r.urgent)),
      )
    : [];
  const days = span ? daysIn(span.from, span.to) : [];
  const built: Built =
    rep === "work"
      ? workload(rows, days)
      : rep === "tat"
        ? turnaround(rows)
        : rep === "rej"
          ? rejections(rows)
          : rep === "crit"
            ? criticals(rows)
            : rep === "refer"
              ? referrals(s, rows)
              : quality(s, rows, all, span?.from ?? TODAY, span?.to ?? TODAY);
  const where = [
    span?.line ?? "No days chosen",
    ward || "All wards",
    section ? REG_SECTION_WORD[section] : "All sections",
    priority ? (priority === "urgent" ? "Urgent" : "Routine") : "All priorities",
  ].join(" · ");
  const csv = () => {
    const text = [
      `${REP_WORD[rep]},${where.replace(/,/g, "")}`,
      toCsv(
        ["Figure", "Value", "Note"],
        built.figures.map((f) => [
          f.label,
          String(f.value),
          typeof f.note === "string" ? f.note : "",
        ]),
      ),
      ...built.tables.map(
        (t) =>
          `\n${t.title}\n${toCsv(
            t.cols.map((c) => c.head),
            t.rows,
          )}`,
      ),
    ].join("\n");
    const ok = saveCsv(
      `${REP_WORD[rep].toLowerCase().replace(/[^a-z]+/g, "-")}-${span?.from ?? ""}.csv`,
      text,
    );
    mut((d) => log(d, me, "Reports", "Saved a report as CSV", `${REP_WORD[rep]} · ${where}`));
    say(
      ok
        ? `${REP_WORD[rep]} saved as CSV. The save is in the audit trail.`
        : "This browser blocked the file. The save is still in the audit trail.",
    );
  };
  const doors: Record<Rep, { label: string; go: () => void }[]> = {
    work: [{ label: "Open the register", go: () => go("register") }],
    tat: [{ label: "Open the bench", go: () => go("bench") }],
    rej: [{ label: "Open ward orders", go: () => go("orders") }],
    crit: [{ label: "Open criticals", go: () => go("criticals") }],
    refer: [{ label: "Open send-outs", go: () => go("sendouts") }],
    qual: [
      { label: "Quality", go: () => go("quality") },
      { label: "Stock", go: () => go("stock") },
      { label: "Downtime", go: () => go("downtime") },
      { label: "HMIS 105", go: () => go("hmis") },
    ],
  };
  return (
    <>
      <div className={cx(CARD, "@container flex flex-col gap-3 p-4")}>
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-head text-tk-ink font-semibold">
            {span?.line ?? "Choose the days"}
          </span>
          <span className="flex flex-wrap gap-2">
            <Button
              size="s"
              icon={<PrinterIcon {...ICON} className="size-4" />}
              disabledReason={span ? undefined : "Choose the days first"}
              onClick={() => setPrinting(true)}
            >
              Print
            </Button>
            <Button
              size="s"
              icon={<DownloadIcon {...ICON} className="size-4" />}
              disabledReason={span ? undefined : "Choose the days first"}
              onClick={csv}
            >
              CSV
            </Button>
          </span>
        </span>
        <PeriodPick value={period} onChange={setPeriod} range={range} onRange={setRange} />
        <div className="grid gap-3 @2xl:grid-cols-3">
          <PickField
            label="Ward or clinic"
            value={ward}
            onChange={setWard}
            placeholder="All wards"
            options={[...new Set(all.map((r) => r.from))]
              .sort()
              .map((w) => ({ value: w, label: w }))}
          />
          <PickField
            label="Section"
            value={section}
            onChange={setSection}
            placeholder="All sections"
            options={REG_SECTIONS.map((k) => ({ value: k, label: REG_SECTION_WORD[k] }))}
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
        {span?.before ? (
          <span className="text-cap text-tk-ink-3">
            The register starts on {dayLabel(FIRST_DAY)} 2026: September holds no lines, which is
            not the same as none received.
          </span>
        ) : null}
      </div>
      <div role="group" aria-label="Report" className="flex flex-wrap gap-1.5">
        {(Object.keys(REP_WORD) as Rep[]).map((k) => (
          <FilterChip
            key={k}
            label={REP_WORD[k]}
            on={rep === k}
            onClick={() => setView("reports", k)}
          />
        ))}
      </div>
      <Figures cols={4} items={built.figures.map((f) => ({ ...f, open: doors[rep][0]!.go }))} />
      {built.chart ? (
        <div className={cx(CARD, "@container flex flex-col gap-3 p-4")}>{built.chart}</div>
      ) : null}
      {built.tables.map((t) => (
        <RTable key={t.key} t={t} />
      ))}
      <div className="flex flex-col gap-1.5">
        <PeekHead>Records behind this report</PeekHead>
        <Related
          rows={doors[rep].map((d) => ({
            key: d.label,
            title: d.label,
            action: (
              <Button size="s" tone="ghost" onClick={d.go}>
                Open
              </Button>
            ),
          }))}
          empty=""
        />
      </div>
      {printing && span ? (
        <ReportPrint
          title={REP_WORD[rep]}
          where={where}
          built={built}
          onClose={() => setPrinting(false)}
        />
      ) : null}
    </>
  );
}

function ReportPrint({
  title,
  where,
  built,
  onClose,
}: {
  title: string;
  where: string;
  built: Built;
  onClose: () => void;
}) {
  const { mut, say, me } = useLab();
  const [paper, setPaper] = useState<Paper>("A4");
  const print = () => {
    mut((d) => {
      d.prints.unshift({ at: `today ${NOW.time}`, what: `${title} report · ${where}`, by: me });
      log(d, me, "Reports", "Printed a report", `${title} · ${where} · ${paper}`);
    });
    say("Report sent to the printer. The print is in the audit trail.");
    try {
      window.print();
    } catch {
      /* A browser without printing still keeps the record. */
    }
  };
  return (
    <FormDialog open wide onClose={onClose} title={`Print · ${title}`}>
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
      </div>
      <PrintPreview paper={paper} head={`${title} · ${where}`}>
        <PrintDoc
          title={`${title} report`}
          line={where}
          facts={built.figures.map((f) => [f.label, String(f.value)] as [string, string])}
          tables={built.tables}
          by={me}
          at={`${NOW.day}, ${NOW.time}`}
        />
      </PrintPreview>
    </FormDialog>
  );
}
