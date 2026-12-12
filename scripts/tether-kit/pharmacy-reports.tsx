/**
 * Records › Reports and Team › Workload and quality, after the owner's prototype (`productivity.js`).
 *
 * Reports fill themselves from the desk's state where it holds the figure (closing stock from the batches, use from
 * each line's record, the controlled-drug registers, the losses) and from invented demo figures where it does not
 * (received, days out of stock, the immunisation tallies); the dialog says which. A report is checked, then
 * submitted by the in-charge; red items block until they are resolved where they arose, amber ones need a remark.
 *
 * Team numbers are invented demo figures. Nothing is coloured as a judgement on a person: a figure worth talking
 * about is boxed, with the reason in words.
 */
import type { PharmState, Report } from "./pharmacy-data";
import type { ReactNode } from "react";
import { useState } from "react";

import { Button, Checkbox, Chip, cx, DataTable, NUM, Segments, Tag } from "@/components/tether-kit";
import { FormDialog, Line, Lines, Panel, Quiet, Stat, StatRow, Sub } from "./desk-frame";
import { HOSPITAL, MEDS, NOW, ROLE_NAME } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { Flag } from "./pharmacy-flags";
import { INFO, ugx } from "./pharmacy-med-info";

const n0 = (n: number) => Math.round(n).toLocaleString("en-GB");

/* ─── What each report is ───────────────────────────────────────────────────────────────────────────── */

type Kind = "meds" | "epi" | "cd" | "loss";
const META: Record<string, { kind: Kind; to: string; who: string }> = {
  hmis: { kind: "meds", to: "DHIS2, through the district biostatistician", who: "Pharmacist" },
  epi: { kind: "epi", to: "DHIS2, through the district biostatistician", who: "EPI focal person" },
  nda: { kind: "cd", to: "National Drug Authority, signed by the in-charge", who: "In-charge" },
  loss: { kind: "loss", to: "Medicines and therapeutics committee", who: "In-charge" },
};
const metaOf = (r: Report) =>
  META[r.id] ?? { kind: "loss" as Kind, to: "Hospital management", who: "In-charge" };

/* Demo figures the desk does not hold: units received in the month and days out of stock. */
const DEMO_RECEIVED: Record<string, number> = {
  a: 2400,
  b: 0,
  c: 120,
  d: 200,
  e: 600,
  f: 0,
  g: 40,
};
const DEMO_OUT: Record<string, number> = { f: 6, c: 3 };
/* Demo immunisation tallies: [antigen, doses given, doses used from vials (first dose of each vaccine), wastage]. */
const ANTIGENS: [string, number, number | null, string][] = [
  ["BCG", 96, 155, "38%"],
  ["OPV0", 80, 372, "14%"],
  ["OPV1", 104, null, "14%"],
  ["OPV3", 91, null, "14%"],
  ["Penta1", 104, 294, "6%"],
  ["Penta3", 92, null, "6%"],
  ["PCV1", 103, 290, "5%"],
  ["PCV3", 90, null, "5%"],
  ["Rota1", 101, 196, "1%"],
  ["Rota2", 95, null, "1%"],
  ["IPV", 88, 97, "9%"],
  ["MR1", 85, 145, "24%"],
  ["MR2", 60, null, "24%"],
  ["Td1", 58, 130, "11%"],
  ["Td2+", 44, null, "11%"],
  ["HPV", 21, 21, "0%"],
];
const REMARKS: Record<"meds" | "epi", string[]> = {
  meds: ["Not supplied by the supplier this cycle", "Delivered late", "Used faster than usual"],
  epi: [
    "Opened vials discarded at session end",
    "Outreach sessions with few children",
    "Cold-chain discard",
  ],
};

function medRows(s: PharmState) {
  return MEDS.filter((m) => !m.controlled).map((m) => {
    const closing = s.batches
      .filter((b) => b.med === m.id && !b.recalled && b.place !== "quar")
      .reduce((n, b) => n + b.units, 0);
    const used = Math.round((INFO[m.id]?.usePerDay ?? 0) * 30);
    const recv = DEMO_RECEIVED[m.id] ?? 0;
    const out = DEMO_OUT[m.id] ?? 0;
    return {
      m,
      opening: Math.max(0, closing + used - recv),
      recv,
      used,
      closing,
      out,
      mos: used ? closing / used : null,
      unit: INFO[m.id]?.unit ?? m.form,
    };
  });
}

function cdRows(s: PharmState) {
  return MEDS.filter((m) => m.controlled).map((m) => {
    const regs = s.registers.filter((r) => r.med === m.id);
    const sum = (fn: (e: PharmState["registers"][number]["entries"][number]) => number) =>
      regs.reduce((n, r) => n + r.entries.reduce((k, e) => k + fn(e), 0), 0);
    const recv = regs
      .filter((r) => r.place === "store")
      .reduce(
        (n, r) =>
          n + r.entries.filter((e) => e.type === "receive").reduce((k, e) => k + e.qtyIn, 0),
        0,
      );
    const given = sum((e) => (e.type === "give" || e.type === "handout" ? e.qtyOut : 0));
    const gone = sum((e) => (e.type === "destroy" ? e.qtyOut : 0));
    const closing = regs.reduce((n, r) => n + r.balance, 0);
    const open = s.flags.filter((f) => f.kind === "disc" && !f.closed && f.med === m.id).length;
    return { m, opening: closing - recv + given + gone, recv, given, gone, closing, open };
  });
}

type Sev = "stop" | "remark" | "note";
interface Issue {
  sev: Sev;
  text: string;
  /** A remark to choose (amber). */
  key?: string;
  /** A stop from the report's own list, ticked as settled where it arose. */
  stopId?: string;
  resolved?: boolean;
}
function issues(s: PharmState, r: Report): Issue[] {
  const out: Issue[] = r.stops.map((x) => ({
    sev: "stop" as Sev,
    text: x.text,
    stopId: x.id,
    resolved: x.done,
  }));
  const kind = metaOf(r).kind;
  if (kind === "meds")
    for (const row of medRows(s).filter((x) => x.out))
      out.push({
        sev: "remark",
        text: `${row.m.name}: ${row.out} days out of stock. Add a remark.`,
        key: `rm-${row.m.id}`,
      });
  if (kind === "epi") {
    out.push({
      sev: "remark",
      text: "BCG wastage 38% and MR 24%, the highest this month. Add a remark.",
      key: "rm-waste",
    });
    const def = s.clients.filter((c) => c.due === "defaulter").length;
    out.push({
      sev: "note",
      text: `${plural(def, "defaulter")} on the register: listed for tracing, not reported.`,
    });
  }
  if (kind === "cd") {
    for (const row of cdRows(s).filter((x) => x.open))
      out.push({
        sev: "stop",
        text: `${row.m.name}: ${row.open} open discrepancy. The closing balance may change: resolve it in Controlled drugs first.`,
      });
    const nw = s.flags.filter((f) => f.kind === "wit" && !f.closed).length;
    if (nw) out.push({ sev: "note", text: `${nw} entries without a witness this month.` });
  }
  if (kind === "loss") {
    const open = s.cases.filter((c) => c.status !== "closed").length;
    if (open)
      out.push({ sev: "note", text: `${open} investigations still open: listed as pending.` });
  }
  return out;
}
const blocking = (s: PharmState, r: Report) =>
  issues(s, r).filter((x) => x.sev === "stop" && !x.resolved).length;
const remarksLeft = (s: PharmState, r: Report) =>
  issues(s, r).filter((x) => x.key && !r.remarks?.[x.key]).length;

const STATE_WORD = { draft: "Draft", checked: "Checked", submitted: "Submitted" };
const STATE_TAG = { draft: "todo", checked: "doing", submitted: "done" } as const;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ─── The list ──────────────────────────────────────────────────────────────────────────────────────── */

export function ReportsPanel() {
  const { s } = usePharm();
  const [open, setOpen] = useState<string | null>(null);
  const current = s.reports.find((r) => r.id === open);
  return (
    <>
      <Panel
        title="Reports"
        count={s.reports.filter((r) => r.state !== "submitted").length}
        aside="Filled from the ledger. Checked, then submitted by the in-charge; the submitted figures are kept as they were."
      >
        <Lines label="Reports">
          {s.reports.map((r) => {
            const m = metaOf(r);
            const stop = blocking(s, r);
            const rem = remarksLeft(s, r);
            return (
              <Line
                key={r.id}
                title={r.title}
                note={`${r.month} · ${r.due} · to ${m.to} · prepared by the ${m.who.toLowerCase()}`}
                tags={
                  <>
                    <Tag state={STATE_TAG[r.state]}>{STATE_WORD[r.state]}</Tag>
                    {r.state === "submitted" ? null : stop ? (
                      <Flag tone="critical">{plural(stop, "item")} to resolve first</Flag>
                    ) : rem ? (
                      <Flag tone="caution">{plural(rem, "remark")} to add</Flag>
                    ) : (
                      <span className="text-cap text-tk-ink-2">Figures ready</span>
                    )}
                  </>
                }
                action={
                  <Button size="s" aria-label={`Open ${r.title}`} onClick={() => setOpen(r.id)}>
                    Open
                  </Button>
                }
              />
            );
          })}
        </Lines>
      </Panel>
      {current ? <ReportDialog r={current} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/* ─── One report ────────────────────────────────────────────────────────────────────────────────────── */

const SEV_WORD: Record<Sev, string> = { stop: "Blocks", remark: "Remark", note: "Note" };

function ReportDialog({ r, onClose }: { r: Report; onClose: () => void }) {
  const { s, mut, say, me, inCharge, go } = usePharm();
  const m = metaOf(r);
  const list = issues(s, r);
  const stop = blocking(s, r);
  const rem = remarksLeft(s, r);
  const set = (fn: (x: Report) => void) => mut((d) => fn(d.reports.find((x) => x.id === r.id)!));
  const status =
    r.state === "submitted"
      ? `Submitted ${r.submitted?.at ?? ""} by ${r.submitted?.by ?? "the in-charge"}. Kept with the figures as they were.`
      : stop
        ? "Resolve the red items first."
        : rem
          ? `${plural(rem, "remark")} to add.`
          : r.state === "checked"
            ? `Checked by ${r.checked?.by ?? "the pharmacist"}. The in-charge submits.`
            : "Check the figures, then mark as checked.";
  const head: [string, string][] = [
    ["Facility", HOSPITAL],
    ["Period", r.month],
    ["Prepared by", r.checked?.by ?? me],
    ["Due", r.due.replace(/^Due /, "")],
    ["To", m.to],
  ];
  return (
    <FormDialog
      open
      onClose={onClose}
      wide
      title={r.title}
      description={`${r.month} · to ${m.to}`}
      submit={
        r.state === "draft" ? "Mark as checked" : r.state === "checked" ? "Submit" : undefined
      }
      missing={
        r.state === "draft"
          ? stop
            ? `${plural(stop, "red item")} to resolve first`
            : rem
              ? `${plural(rem, "remark")} to add first`
              : undefined
          : !inCharge
            ? IN_CHARGE_ONLY
            : stop
              ? "Resolve the red items first"
              : undefined
      }
      extra={
        <Button
          tone="ghost"
          onClick={() => say("Print: the official layout does not print in this preview")}
        >
          Print
        </Button>
      }
      onSubmit={() => {
        if (r.state === "draft") {
          set((x) => {
            x.state = "checked";
            x.checked = { by: me, at: `Today ${NOW.time}` };
          });
          say("Marked as checked. The in-charge submits it.");
        } else {
          set((x) => {
            x.state = "submitted";
            x.submitted = { by: me, at: `today ${NOW.time}` };
          });
          say(`${r.title} submitted. Saved with the figures as they were.`);
        }
        onClose();
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Tag state={STATE_TAG[r.state]}>{STATE_WORD[r.state]}</Tag>
        <span className="text-cap text-tk-ink-2">{status}</span>
      </div>
      <dl className="bg-tk-sunk rounded-ctl m-0 grid gap-x-6 gap-y-2 px-3 py-2 @2xl:grid-cols-3">
        {head.map(([k, v]) => (
          <div key={k} className="flex min-w-0 flex-col">
            <dt className="text-cap text-tk-ink-3">{k}</dt>
            <dd className="text-ui text-tk-ink m-0 font-medium">{v}</dd>
          </div>
        ))}
      </dl>

      {list.length ? (
        <ul
          aria-label="Checks on the figures"
          className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
        >
          {list.map((x, i) => {
            const chosen = x.key ? r.remarks?.[x.key] : undefined;
            return (
              <li key={i} className="flex flex-col gap-1.5 py-2">
                <span className="flex flex-wrap items-start gap-2">
                  {x.sev === "stop" ? (
                    <Flag tone={x.resolved ? "ok" : "critical"}>
                      {x.resolved ? "Resolved" : SEV_WORD.stop}
                    </Flag>
                  ) : x.sev === "remark" ? (
                    <Flag tone={chosen ? "ok" : "caution"}>
                      {chosen ? "Remark added" : SEV_WORD.remark}
                    </Flag>
                  ) : (
                    <Tag>{SEV_WORD.note}</Tag>
                  )}
                  <span className="text-ui text-tk-ink min-w-0 flex-1 basis-60">{x.text}</span>
                </span>
                {x.key && r.state !== "submitted" ? (
                  <span
                    role="group"
                    aria-label={`Remark: ${x.text}`}
                    className="flex flex-wrap gap-1.5"
                  >
                    {REMARKS[m.kind === "epi" ? "epi" : "meds"].map((w) => (
                      <Chip
                        key={w}
                        selected={chosen === w}
                        onClick={() =>
                          set((y) => {
                            y.remarks = { ...y.remarks, [x.key!]: w };
                          })
                        }
                      >
                        {w}
                      </Chip>
                    ))}
                  </span>
                ) : x.key && chosen ? (
                  <span className="text-cap text-tk-ink-2">Remark: {chosen}</span>
                ) : null}
                {x.stopId && r.state === "draft" ? (
                  <Checkbox
                    label="Settled"
                    note="Settled where it arose; ticked here for the preview."
                    checked={!!x.resolved}
                    onChange={(e) =>
                      set((y) => {
                        y.stops.find((z) => z.id === x.stopId)!.done = e.target.checked;
                      })
                    }
                  />
                ) : null}
                {m.kind === "cd" && x.sev === "stop" ? (
                  <span>
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        onClose();
                        go("cd", "flags");
                      }}
                    >
                      Open Controlled drugs
                    </Button>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-cap text-tk-ink-2 m-0">No problems found in the figures.</p>
      )}

      <Sub aside={FIGURE_NOTE[m.kind]}>The figures</Sub>
      <ReportBody kind={m.kind} />
      <p className="text-cap text-tk-ink-3 m-0">
        Simplified layout. The real export follows the official HMIS 105 and NDA forms.
      </p>
    </FormDialog>
  );
}

const FIGURE_NOTE: Record<Kind, string> = {
  meds: "Closing is the stock now and consumed is each line's use; received and days out are demo figures.",
  epi: "Demo figures.",
  cd: "From the controlled-drug registers.",
  loss: "From Records › Losses.",
};

function ReportBody({ kind }: { kind: Kind }) {
  const { s } = usePharm();
  if (kind === "meds")
    return (
      <DataTable
        label="Essential medicines and health supplies"
        rows={medRows(s)}
        rowKey={(r) => r.m.id}
        columns={[
          { key: "m", head: "Tracer item", primary: true, cell: (r) => r.m.name },
          { key: "u", head: "Unit", cell: (r) => r.unit },
          { key: "o", head: "Opening", align: "right", cell: (r) => n0(r.opening) },
          { key: "r", head: "Received", align: "right", cell: (r) => n0(r.recv) },
          { key: "c", head: "Consumed", align: "right", cell: (r) => n0(r.used) },
          {
            key: "cl",
            head: "Closing",
            align: "right",
            cell: (r) => <b className="font-semibold">{n0(r.closing)}</b>,
          },
          {
            key: "out",
            head: "Days out of stock",
            align: "right",
            cell: (r) => (r.out ? <Flag tone="caution">{plural(r.out, "day")}</Flag> : "0"),
          },
          {
            key: "mos",
            head: "Months of stock",
            align: "right",
            cell: (r) => (r.mos == null ? "No use recorded" : r.mos.toFixed(1)),
          },
        ]}
      />
    );
  if (kind === "epi")
    return (
      <DataTable
        label="Immunisation"
        rows={ANTIGENS}
        rowKey={(r) => r[0]}
        columns={[
          { key: "a", head: "Antigen", primary: true, cell: (r) => r[0] },
          { key: "g", head: "Doses given", align: "right", cell: (r) => n0(r[1]) },
          {
            key: "u",
            head: "Doses used (vaccine)",
            align: "right",
            cell: (r) => (r[2] == null ? "Counted above" : n0(r[2])),
          },
          { key: "w", head: "Wastage", align: "right", cell: (r) => r[3] },
        ]}
      />
    );
  if (kind === "cd")
    return (
      <DataTable
        label="Controlled drugs monthly return"
        rows={cdRows(s)}
        rowKey={(r) => r.m.id}
        columns={[
          { key: "m", head: "Controlled medicine", primary: true, cell: (r) => r.m.name },
          { key: "o", head: "Opening", align: "right", cell: (r) => n0(r.opening) },
          { key: "r", head: "Received", align: "right", cell: (r) => n0(r.recv) },
          { key: "g", head: "Given or handed out", align: "right", cell: (r) => n0(r.given) },
          { key: "d", head: "Destroyed or lost", align: "right", cell: (r) => n0(r.gone) },
          {
            key: "c",
            head: "Closing (register)",
            align: "right",
            cell: (r) => <b className="font-semibold">{n0(r.closing)}</b>,
          },
          {
            key: "x",
            head: "Open discrepancies",
            cell: (r) => (r.open ? <Flag tone="critical">{r.open} open</Flag> : "None"),
          },
        ]}
      />
    );
  const causes = [...new Set(s.losses.map((l) => l.cause))];
  const rows = [
    ...causes.map((c) => {
      const l = s.losses.filter((x) => x.cause === c);
      return { c, n: l.length, v: l.reduce((k, x) => k + x.value, 0), total: false };
    }),
    { c: "Total", n: s.losses.length, v: s.losses.reduce((k, x) => k + x.value, 0), total: true },
  ];
  return (
    <DataTable
      label="Monthly losses and expiries"
      rows={rows}
      rowKey={(r) => r.c}
      columns={[
        {
          key: "c",
          head: "Cause",
          primary: true,
          cell: (r) => (r.total ? <b className="font-semibold">{r.c}</b> : r.c),
        },
        { key: "n", head: "Lines", align: "right", cell: (r) => r.n },
        {
          key: "v",
          head: "Value",
          align: "right",
          cell: (r) => (r.total ? <b className="font-semibold">{ugx(r.v)}</b> : ugx(r.v)),
        },
      ]}
    />
  );
}

/* ─── Team: workload and quality, per person and per shift ──────────────────────────────────────────── */

interface Person {
  name: string;
  cadre: string;
  shift: "Day" | "Night";
  hours: number;
  rx: number;
  wait: number;
  owed: number;
  counts: [number, number];
  ho: [number, number];
  late: number;
  nowit: number;
  cases: [number, number];
}
/* Demo figures for one week. */
const PEOPLE: Person[] = [
  {
    name: "Joan Atim",
    cadre: "Pharmacist",
    shift: "Day",
    hours: 8,
    rx: 74,
    wait: 9,
    owed: 3,
    counts: [12, 12],
    ho: [6, 6],
    late: 0,
    nowit: 0,
    cases: [1, 1],
  },
  {
    name: "Ivan Kizza",
    cadre: "Pharmacist",
    shift: "Day",
    hours: 8,
    rx: 61,
    wait: 12,
    owed: 5,
    counts: [9, 10],
    ho: [6, 6],
    late: 1,
    nowit: 0,
    cases: [0, 0],
  },
  {
    name: "Agnes Namuli",
    cadre: "Store keeper",
    shift: "Day",
    hours: 8,
    rx: 0,
    wait: 0,
    owed: 0,
    counts: [7, 7],
    ho: [5, 5],
    late: 0,
    nowit: 0,
    cases: [2, 2],
  },
  {
    name: "Edward Byaruhanga",
    cadre: "In-charge",
    shift: "Day",
    hours: 8,
    rx: 19,
    wait: 7,
    owed: 0,
    counts: [4, 4],
    ho: [5, 5],
    late: 0,
    nowit: 0,
    cases: [3, 3],
  },
  {
    name: "Ronald Ouma",
    cadre: "Technician",
    shift: "Night",
    hours: 15,
    rx: 33,
    wait: 6,
    owed: 1,
    counts: [6, 7],
    ho: [7, 7],
    late: 2,
    nowit: 1,
    cases: [0, 0],
  },
  {
    name: "Moses Ochieng",
    cadre: "Technician",
    shift: "Night",
    hours: 15,
    rx: 27,
    wait: 7,
    owed: 1,
    counts: [5, 5],
    ho: [6, 7],
    late: 0,
    nowit: 0,
    cases: [0, 1],
  },
];
/* Prescriptions per hour at the window, an average weekday over four weeks (demo). */
const HOURLY = [3, 2, 1, 1, 1, 2, 4, 9, 18, 26, 24, 17, 12, 15, 21, 19, 13, 9, 7, 6, 5, 4, 3, 3];
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};
/** A figure worth talking about: boxed, never coloured. */
const Talk = ({ on, children }: { on: boolean; children: ReactNode }) =>
  on ? <Tag>{children}</Tag> : <span>{children}</span>;

export function TeamWork() {
  const { inCharge, me, role } = usePharm();
  const [shift, setShift] = useState<"all" | "Day" | "Night">("all");
  const rows = PEOPLE.filter((p) =>
    inCharge ? shift === "all" || p.shift === shift : p.name === me,
  );
  const dispensing = rows.filter((p) => p.rx > 0);
  const top = Math.max(...HOURLY);
  const nowH = Number(NOW.time.slice(0, 2));
  const sum = (fn: (p: Person) => number) => rows.reduce((n, p) => n + fn(p), 0);
  const countsPct = sum((p) => p.counts[1])
    ? Math.round((sum((p) => p.counts[0]) / sum((p) => p.counts[1])) * 100)
    : 0;
  return (
    <>
      {inCharge ? null : (
        <Quiet>
          You see your own numbers ({ROLE_NAME[role]}). The in-charge sees the whole team, to plan
          shifts and support, not to rank people.
        </Quiet>
      )}
      <StatRow>
        <Stat
          label="Prescriptions handed over"
          value={sum((p) => p.rx)}
          note={`This week, ${shift === "all" || !inCharge ? "all shifts" : `${shift.toLowerCase()} shift`} (demo)`}
        />
        <Stat
          label="Median wait at the window"
          value={`${median(dispensing.map((p) => p.wait))} min`}
        />
        <Stat label="Counts matched first time" value={`${countsPct}%`} />
        <Stat
          label="Handovers signed on time"
          value={`${sum((p) => p.ho[0])} of ${sum((p) => p.ho[1])}`}
        />
      </StatRow>
      <Panel
        title="Prescriptions per hour at the window"
        aside="Average weekday, last 4 weeks (demo). To plan who is on when."
        pad
      >
        <div
          role="img"
          aria-label={`Busiest at 09:00 (${HOURLY[9]} an hour) and 14:00 (${HOURLY[14]} an hour); quietest overnight.`}
          className="flex h-32 items-end gap-0.5"
        >
          {HOURLY.map((v, h) => {
            const day = h >= 8 && h < 17;
            return (
              <div
                key={h}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
              >
                <span
                  className={cx(
                    "rounded-mark w-full",
                    h === nowH ? "bg-tk-ink" : day ? "bg-tk-ink-3" : "bg-tk-line-strong",
                  )}
                  style={{ height: `${Math.max(2, (v / top) * 100)}%` }}
                />
                <span className={cx("text-micro text-tk-ink-3 h-3", NUM)}>
                  {h % 3 === 0 ? String(h).padStart(2, "0") : ""}
                </span>
              </div>
            );
          })}
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
          {[
            ["bg-tk-ink-3", "Day shift, 08:00–17:00"],
            ["bg-tk-line-strong", "Night shift"],
            ["bg-tk-ink", `Now, ${NOW.time}`],
          ].map(([c, w]) => (
            <li key={w} className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
              <span aria-hidden className={cx("rounded-mark size-2.5", c)} />
              {w}
            </li>
          ))}
        </ul>
        <p className="text-cap text-tk-ink-3 m-0">
          Busiest 09:00–11:00 and 14:00–16:00: a second person at the window then cuts the wait
          most.
        </p>
      </Panel>
      <Panel
        title={inCharge ? "The team this week" : "Your week"}
        count={rows.length}
        aside="Boxed figures are something to talk about, not a score. Counts, handovers, late entries and witnesses come from the audit trail."
        actions={
          inCharge ? (
            <Segments
              label="Shift"
              value={shift}
              onChange={setShift}
              options={[
                { value: "all", label: "All shifts" },
                { value: "Day", label: "Day" },
                { value: "Night", label: "Night" },
              ]}
            />
          ) : undefined
        }
      >
        <DataTable
          label="Workload and quality per person"
          rows={rows}
          rowKey={(p) => p.name}
          columns={[
            {
              key: "p",
              head: "Person",
              primary: true,
              cell: (p) => (
                <span className="flex flex-col">
                  <span className="text-tk-ink font-medium">{p.name}</span>
                  <span className="text-cap text-tk-ink-3">
                    {p.cadre} · {p.shift.toLowerCase()} shift
                  </span>
                </span>
              ),
            },
            {
              key: "rx",
              head: "Prescriptions",
              align: "right",
              cell: (p) => (p.rx ? p.rx : "Does not dispense"),
            },
            {
              key: "ph",
              head: "Per hour on shift",
              align: "right",
              cell: (p) => (p.rx ? (p.rx / (p.hours * 5)).toFixed(1) : "None"),
            },
            {
              key: "w",
              head: "Median wait",
              align: "right",
              cell: (p) => (p.rx ? <Talk on={p.wait > 10}>{p.wait} min</Talk> : "None"),
            },
            { key: "o", head: "Owed lines", align: "right", cell: (p) => p.owed },
            {
              key: "c",
              head: "Counts matched",
              align: "right",
              cell: (p) => (
                <Talk on={p.counts[0] < p.counts[1]}>{`${p.counts[0]} of ${p.counts[1]}`}</Talk>
              ),
            },
            {
              key: "h",
              head: "Handovers on time",
              align: "right",
              cell: (p) => <Talk on={p.ho[0] < p.ho[1]}>{`${p.ho[0]} of ${p.ho[1]}`}</Talk>,
            },
            {
              key: "l",
              head: "Late entries",
              align: "right",
              cell: (p) => <Talk on={p.late > 0}>{p.late}</Talk>,
            },
            {
              key: "n",
              head: "No witness",
              align: "right",
              cell: (p) => <Talk on={p.nowit > 0}>{p.nowit}</Talk>,
            },
            {
              key: "k",
              head: "Cases closed",
              align: "right",
              cell: (p) => `${p.cases[0]} of ${p.cases[1]}`,
            },
          ]}
        />
        <Quiet>
          Per hour is per hour on shift, so night staff with fewer patients are not compared
          unfairly. All figures are demo figures.
        </Quiet>
      </Panel>
    </>
  );
}
