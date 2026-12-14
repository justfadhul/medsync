/**
 * The lab desk's Today and Needs you. Today is drawn the way the pharmacy desk's is: the shift on one line, the one
 * thing to do next, figures that open the lists they count, the bench by stage (each stage opens its list), the work
 * list (yours or everyone's, by area) and a rail with criticals to phone, turnaround, analysers and QC, recent
 * activity and who is on shift. Needs you is the live inbox (lib/lab/needs-you.ts): now, the lab, today.
 */
import type { DeskPageDef } from "./desk-frame";
import type { ShiftMark } from "./desk-parts";
import type { Ask, Equipment, LabState, Page, Role, Stage, TestSection } from "./lab-data";
import type { Hue } from "@/components/tether-kit";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  BellRingIcon,
  ClockIcon,
  FlaskConicalIcon,
  ShieldCheckIcon,
} from "lucide-react";

import {
  BarChart,
  Button,
  CriticalResult,
  cx,
  ICON,
  NUM,
  Segments,
  Tag,
} from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import {
  Activity,
  CARD,
  clockMins,
  DoorGroup,
  DoorRow,
  Figures,
  FilterChip,
  OnShift,
  PeekHead,
  PlaceIcon,
  ShiftTrack,
  StageFlow,
} from "./desk-parts";
import {
  alertResult,
  analyserDown,
  ANALYSERS,
  HELD_LOT,
  lateBy,
  LEVEL_WORD,
  NOW,
  planFor,
  ptLine,
  qcStatus,
  ROLE_WORD,
  TEST_SECTION_WORD as SECTION_WORD,
  STAGE_WORD,
  test,
  TEST_SECTIONS,
  TESTS,
  useLab,
} from "./lab-data";
import { SPEC_WORD, whenWord } from "./lab-micro-data";
import { pctOr, QcTag, ServiceTag } from "./lab-parts";
import { onNow } from "./lab-schedule-data";

/* ─── Work, for Today and the menu counts ─────────────────────────────────────────────────────────── */

export interface Work {
  key: string;
  group: string;
  title: string;
  sub: string;
  late?: boolean;
  roles: Role[];
  to: [Page, string?];
  ask?: Ask;
}
const BOTH: Role[] = ["tech", "lead"];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Open criticals to phone: the bench's alerts and microbiology's, as the Criticals page counts them. */
export const openCriticals = (s: LabState) =>
  s.alerts.filter((a) => a.state === "open").length +
  s.micro.cultures.filter((c) => c.crit?.state === "open").length;
/** Maintenance (not a temperature reading) past its date, as the Equipment page's "overdue" counts it. */
const pmLate = (e: Equipment) =>
  e.schedule.find(
    (x) => !x.what.startsWith("Temperature reading") && (x.overdue || (x.dueIn ?? 99) < 0),
  );
/** In use, with maintenance or calibration past its date: the Equipment page's "PM or calibration overdue". */
export const eqOverdue = (e: Equipment) =>
  e.state !== "retired" && (!!pmLate(e) || (e.calDueIn ?? 99) < 0);

export function work(s: LabState): Work[] {
  const out: Work[] = [];
  const at = (st: Stage) => s.specs.filter((x) => x.stage === st);
  for (const a of s.alerts.filter((x) => x.state === "open"))
    out.push({
      key: `ca:${a.id}`,
      group: "Criticals",
      title: `Phone a critical: ${alertResult(a).name}`,
      sub: `${ptLine(a.pt)} · ${a.spec} · ${LEVEL_WORD[a.level].toLowerCase()} told, not acknowledged`,
      late: a.level > 0,
      roles: BOTH,
      to: ["criticals"],
      ask: { kind: "call", id: a.id },
    });
  for (const c of s.micro.cultures.filter((x) => x.crit?.state === "open"))
    out.push({
      key: `mc:${c.id}`,
      group: "Criticals",
      title: `Phone a critical: ${SPEC_WORD[c.type]}`,
      sub: `${ptLine(c.pt)} · ${c.id} · ${c.crit!.what}`,
      roles: BOTH,
      to: ["micro", c.id],
      ask: { kind: "micro", act: "call", id: c.id },
    });
  const rec = at("to_receive");
  if (rec.length) {
    const oldest = Math.max(...rec.map((x) => x.waited));
    out.push({
      key: "receive",
      group: "Bench",
      title: `${plural(rec.length, "specimen")} to receive`,
      sub: `Oldest collected ${oldest} min ago · ${rec.filter((x) => x.urgent).length} urgent`,
      late: rec.some((x) => lateBy(x) > 0),
      roles: BOTH,
      to: ["bench", "to_receive"],
    });
  }
  const load = at("received");
  if (load.length)
    out.push({
      key: "load",
      group: "Bench",
      title: `${plural(load.length, "specimen")} to put on the analyser`,
      sub: [...new Set(load.map((x) => test(x.test).name))].join(" · "),
      roles: BOTH,
      to: ["bench", "received"],
    });
  const run = at("analyser");
  if (run.length)
    out.push({
      key: "enter",
      group: "Bench",
      title: `${plural(run.length, "result")} to enter`,
      sub: `On the analyser since ${run.map((x) => x.loaded).sort()[0]}`,
      roles: BOTH,
      to: ["bench", "analyser"],
    });
  const ver = at("verify");
  if (ver.length)
    out.push({
      key: "verify",
      group: "Bench",
      title: `${plural(ver.length, "result")} to verify`,
      sub: "A second look at what was typed, before release",
      late: ver.some((x) => lateBy(x) > 0),
      roles: BOTH,
      to: ["bench", "verify"],
    });
  for (const x of at("release").filter((y) => y.delta && !y.delta.outcome))
    out.push({
      key: `delta:${x.id}`,
      group: "Bench",
      title: `Decide a delta check: ${test(x.test).name}`,
      sub: `${ptLine(x.pt)} · ${x.id} · release waits for the decision`,
      late: lateBy(x) > 0,
      roles: BOTH,
      to: ["bench", `release|${x.id}`],
      ask: { kind: "delta", id: x.id },
    });
  const free = at("release").filter((y) => !y.delta || y.delta.outcome);
  if (free.length)
    out.push({
      key: "release",
      group: "Bench",
      title: `${plural(free.length, "result")} at the release gates`,
      sub: "Units, QC, delta and critical checked before release",
      late: free.some((x) => lateBy(x) > 0),
      roles: BOTH,
      to: ["bench", "release"],
    });
  for (const p of s.plans) {
    const st = qcStatus(s, p.id);
    if (st === "failed")
      out.push({
        key: `qcf:${p.id}`,
        group: "Quality",
        title: `QC failed: ${test(p.test).name}`,
        sub: `Results held on ${ANALYSERS.find((a) => a.id === p.analyser)!.name} until the run is fixed`,
        roles: BOTH,
        to: ["quality", `iqc|${p.id}`],
      });
    if (st === "not_run_in_window")
      out.push({
        key: `qcr:${p.id}`,
        group: "Quality",
        title: `Run QC: ${test(p.test).name}`,
        sub: `${p.when} · not run today`,
        roles: BOTH,
        to: ["quality", `iqc|${p.id}`],
        ask: { kind: "qcrun", plan: p.id },
      });
  }
  for (const e of s.equipment.filter((x) => x.state !== "retired")) {
    const over = pmLate(e);
    if (over)
      out.push({
        key: `eq:${e.id}`,
        group: "Equipment",
        title: `${over.what}: ${e.name}`,
        sub: `Was due ${over.due}`,
        late: true,
        roles: BOTH,
        to: ["equipment", e.id],
        ask: { kind: "eqlog", id: e.id, log: "maintenance" },
      });
    if ((e.calDueIn ?? 99) < 0)
      out.push({
        key: `cal:${e.id}`,
        group: "Equipment",
        title: `Calibration: ${e.name}`,
        sub: `Was due ${e.calDue ?? "before today"}`,
        late: true,
        roles: BOTH,
        to: ["equipment", e.id],
      });
    if (e.temps && !e.temps.some((t) => t.slot === "pm"))
      out.push({
        key: `tp:${e.id}`,
        group: "Equipment",
        title: `Temperature reading, pm: ${e.name}`,
        sub: "Due after 14:00",
        roles: BOTH,
        to: ["equipment", e.id],
        ask: { kind: "eqlog", id: e.id, log: "temperature" },
      });
  }
  const accept = s.lots.filter((l) => HELD_LOT.includes(l.state));
  if (accept.length)
    out.push({
      key: "lots",
      group: "Stock",
      title: `${plural(accept.length, "lot")} held, not usable until accepted`,
      sub: accept.map((l) => l.lot).join(" · "),
      roles: BOTH,
      to: ["stock", "accept"],
    });
  const refer = s.sendouts.filter((x) => x.stage === "to_refer");
  if (refer.length)
    out.push({
      key: "refer",
      group: "Send-outs",
      title: `${plural(refer.length, "specimen")} to refer`,
      sub: "Fill the send panel, then add to a manifest",
      roles: BOTH,
      to: ["sendouts", "board"],
    });
  for (const x of s.sendouts.filter((y) => y.stage === "back" && !y.result && !y.filed))
    out.push({
      key: `back:${x.id}`,
      group: "Send-outs",
      title: `Enter a result back: ${test(x.test).name}`,
      sub: `${ptLine(x.pt)} · ${x.id} · paper result from the partner`,
      roles: BOTH,
      to: ["sendouts", "board"],
      ask: { kind: "back", id: x.id },
    });
  for (const x of s.sendouts.filter((y) => y.overdue && y.stage === "out"))
    out.push({
      key: `over:${x.id}`,
      group: "Send-outs",
      title: `Referral overdue: ${test(x.test).name}`,
      sub: `${x.id} · was due ${x.due}`,
      late: true,
      roles: BOTH,
      to: ["sendouts", "board"],
    });
  for (const u of s.unmatched.filter((y) => !y.resolved))
    out.push({
      key: `um:${u.id}`,
      group: "Send-outs",
      title: "Match a result that came back",
      sub: `${u.ref} · name on the report: ${u.nameOnReport}`,
      roles: BOTH,
      to: ["sendouts", "match"],
      ask: { kind: "match", id: u.id },
    });
  for (const n of s.ncs.filter((y) => y.status !== "closed" && !y.owner))
    out.push({
      key: `nc:${n.id}`,
      group: "Quality",
      title: `Give out a nonconformity: ${n.id}`,
      sub: n.title,
      roles: ["lead"],
      to: ["quality", `nc|${n.id}`],
    });
  for (const g of s.signs.filter((y) => !y.signed && !y.done && !y.returned))
    out.push({
      key: `sg:${g.id}`,
      group: "Set-up",
      title: `Sign: ${g.title}`,
      sub: `Drafted by ${g.author} · then the ${g.second}`,
      roles: ["lead"],
      to: ["setup", "sign"],
      ask: { kind: "sign", id: g.id },
    });
  for (const d of s.devices.filter((y) => y.blocked))
    out.push({
      key: `dv:${d.id}`,
      group: "Quality",
      title: `Bedside device blocked: ${d.name}`,
      sub: `${d.ward} · control check missed`,
      roles: ["lead"],
      to: ["quality", "bedside"],
    });
  return out.sort((a, b) => Number(!!b.late) - Number(!!a.late));
}

/* ─── Needs you, as the live inbox groups it ──────────────────────────────────────────────────────── */

type NeedGroup = "now" | "lab" | "today";
type NeedFilter = "results" | "quality" | "send_outs" | "setup";
const GROUP_WORD: Record<NeedGroup, string> = {
  now: "Now",
  lab: "Waiting on the lab",
  today: "Today",
};
const FILTER_WORD: Record<NeedFilter, string> = {
  results: "Results",
  quality: "Quality",
  send_outs: "Send-outs",
  setup: "Set-up",
};
export interface Need extends Work {
  in: NeedGroup;
  filter: NeedFilter;
}
export function needs(s: LabState): Need[] {
  const map = (w: Work): Need => {
    const filter: NeedFilter =
      w.group === "Send-outs"
        ? "send_outs"
        : w.group === "Set-up"
          ? "setup"
          : w.group === "Quality" || w.group === "Equipment" || w.group === "Stock"
            ? "quality"
            : "results";
    const now = w.group === "Criticals" || w.key.startsWith("delta") || w.key.startsWith("qcf");
    return {
      ...w,
      filter,
      in: now ? "now" : filter === "setup" || w.group === "Stock" ? "today" : "lab",
    };
  };
  return work(s)
    .filter((w) => !["load", "enter"].includes(w.key))
    .map(map);
}

export function NeedsPage({ places }: { places: Record<Page, DeskPageDef> }) {
  const { s, go, setAsk, role } = useLab();
  const [f, setF] = useState<NeedFilter | "">("");
  const all = needs(s);
  const list = all.filter((n) => !f || n.filter === f);
  const open = (n: Need) => {
    go(...n.to);
    if (n.ask) setAsk(n.ask);
  };
  const acked = s.alerts.filter((a) => a.ack);
  const deltas = s.specs.filter((x) => x.delta);
  const matched = s.unmatched.filter((u) => u.resolved);
  const week = [
    {
      label: "Criticals acknowledged",
      value: s.alerts.length ? `${acked.length} of ${s.alerts.length}` : "No data",
      n: acked.length,
      of: s.alerts.length,
      note: "From the call log, today's sample",
    },
    {
      label: "Delta checks decided",
      value: deltas.length
        ? `${deltas.filter((x) => x.delta!.outcome).length}/${deltas.length}`
        : "No data",
      n: deltas.filter((x) => x.delta!.outcome).length,
      of: deltas.length,
      note: "Each with a note on the record",
    },
    {
      label: "Matches resolved",
      value: s.unmatched.length ? `${matched.length} of ${s.unmatched.length}` : "No data",
      n: matched.length,
      of: s.unmatched.length,
      note: "Never created or picked: matched by a person",
    },
  ];
  return (
    <>
      <div role="group" aria-label="Show only" className="flex flex-wrap gap-1.5">
        <FilterChip label="Everything" n={all.length} on={!f} onClick={() => setF("")} />
        {(Object.keys(FILTER_WORD) as NeedFilter[]).map((k) => (
          <FilterChip
            key={k}
            label={FILTER_WORD[k]}
            n={all.filter((n) => n.filter === k).length}
            on={f === k}
            onClick={() => setF(f === k ? "" : k)}
          />
        ))}
      </div>
      <span className="text-cap text-tk-ink-3 -mt-2">
        The most pressing group first · updates as work arrives · a finished item leaves by itself
      </span>
      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className={CARD}>
          {list.length ? (
            (Object.keys(GROUP_WORD) as NeedGroup[]).map((g) => {
              const items = list.filter((n) => n.in === g);
              return (
                <DoorGroup key={g} title={GROUP_WORD[g]} n={items.length}>
                  {items.map((n) => (
                    <DoorRow
                      key={n.key}
                      onOpen={() => open(n)}
                      label={`Open: ${n.title}`}
                      lead={
                        <PlaceIcon
                          icon={places[n.to[0]].icon}
                          hue={places[n.to[0]].hue}
                          size="size-3.5"
                          box="size-7"
                        />
                      }
                      title={n.title}
                      tags={
                        <>
                          {n.late ? <Tag state="doing">Late</Tag> : null}
                          {n.roles.includes(role) ? null : <Tag>{ROLE_WORD.lead}</Tag>}
                        </>
                      }
                      sub={n.sub}
                      meta={n.group}
                    />
                  ))}
                </DoorGroup>
              );
            })
          ) : (
            <Empty
              title="Nothing is waiting on anyone"
              why="Criticals, delta decisions, QC holds, matches, overdue referrals, lots to accept and signatures land here as they happen."
            />
          )}
        </div>
        <aside aria-label="This week" className="flex min-w-0 flex-col gap-4">
          <section className={cx(CARD, "flex flex-col gap-3 p-4")}>
            <PeekHead>This week</PeekHead>
            {week.map((w) => (
              <div key={w.label} className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-2 flex justify-between gap-2">
                  {w.label}
                  <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>{w.value}</span>
                </span>
                {w.of ? (
                  <span className="bg-tk-sunk rounded-ctl block h-1.5 overflow-hidden">
                    <span
                      className="bg-tk-ink-3 block h-full"
                      style={{ width: `${Math.round((w.n / w.of) * 100)}%` }}
                    />
                  </span>
                ) : null}
                <span className="text-cap text-tk-ink-3">{w.note}</span>
              </div>
            ))}
          </section>
          <section className="flex flex-col gap-1.5 px-1">
            <PeekHead>What lands here</PeekHead>
            <span className="text-cap text-tk-ink-3">
              Open criticals, delta decisions, QC holds, results waiting for a match, overdue
              referrals, lots waiting for acceptance and signatures due. Nothing else. A finished
              item leaves the list by itself.
            </span>
          </section>
        </aside>
      </div>
    </>
  );
}

/* ─── The lab at a glance: sections today, and the hours ──────────────────────────────────────────── */

const HOURS = ["07", "08", "09", "10"];
function Glance() {
  const { s, go } = useLab();
  const [section, setSection] = useState<"" | TestSection>("");
  const secs = TEST_SECTIONS.filter((k) => !section || k === section);
  const rows = secs.map((k) => {
    const sp = s.specs.filter((x) => test(x.test).section === k);
    const rel = sp.filter((x) => x.stage === "released" && x.received && x.released);
    const tats = rel.map((x) => (clockMins(x.released!) ?? 0) - (clockMins(x.received!) ?? 0));
    const med = tats.length ? [...tats].sort((a, b) => a - b)[Math.floor(tats.length / 2)]! : null;
    const plans = s.plans.filter((p) => test(p.test).section === k);
    const worst =
      plans.map((p) => qcStatus(s, p.id)).find((x) => x === "failed") ??
      plans.map((p) => qcStatus(s, p.id))[0];
    return {
      k,
      inLab: sp.filter((x) => ["received", "analyser", "verify", "release"].includes(x.stage))
        .length,
      rel: rel.length,
      late: sp.filter((x) => x.stage !== "released" && x.stage !== "rejected" && lateBy(x) > 0)
        .length,
      med,
      rej: sp.filter((x) => x.stage === "rejected").length,
      worst,
    };
  });
  const scope = s.specs.filter((x) => !section || test(x.test).section === section);
  const hour = (t?: string) => t?.slice(0, 2);
  return (
    <section aria-labelledby="glance" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="glance" className="text-title text-tk-ink m-0 font-semibold">
          The lab at a glance
        </h2>
        <span className="text-cap text-tk-ink-3">
          {NOW.day} · {NOW.time} · no comparison with last week: the demo holds today only
        </span>
      </div>
      <div role="group" aria-label="Section" className="flex flex-wrap gap-1.5">
        <FilterChip label="All sections" on={!section} onClick={() => setSection("")} />
        {TEST_SECTIONS.map((k) => (
          <FilterChip
            key={k}
            label={SECTION_WORD[k]}
            on={section === k}
            onClick={() => setSection(section === k ? "" : k)}
          />
        ))}
      </div>
      <div className="grid items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className={cx(CARD, "overflow-x-auto")}>
          <table className="w-full min-w-[34rem] border-collapse">
            <caption className="sr-only">Sections today</caption>
            <thead>
              <tr className="text-cap text-tk-ink-3 border-tk-line bg-tk-sunk border-b text-left">
                {[
                  "Section",
                  "In the lab",
                  "Released",
                  "Late now",
                  "Turnaround",
                  "Rejected",
                  "QC",
                ].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={cx("px-3 py-1.5 font-medium", i > 0 && i < 6 && "text-right")}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-tk-line divide-y">
              {rows.map((r) => (
                <tr key={r.k} className="text-ui">
                  <th scope="row" className="text-tk-ink px-3 py-2 text-left font-medium">
                    <button
                      type="button"
                      onClick={() => go("bench", "analyser")}
                      className="rounded-ctl hover:underline"
                    >
                      {SECTION_WORD[r.k]}
                    </button>
                  </th>
                  <td className={cx("px-3 py-2 text-right", NUM)}>{r.inLab}</td>
                  <td className={cx("px-3 py-2 text-right", NUM)}>{r.rel}</td>
                  <td className={cx("px-3 py-2 text-right", NUM)}>{r.late}</td>
                  <td className={cx("px-3 py-2 text-right", NUM)}>
                    {r.med === null ? (
                      <span className="text-cap text-tk-ink-3">No data</span>
                    ) : (
                      `${r.med} min`
                    )}
                  </td>
                  <td className={cx("px-3 py-2 text-right", NUM)}>{r.rej}</td>
                  <td className="px-3 py-2">
                    {r.k === "ref" ? (
                      <span className="text-cap text-tk-ink-3">At the partner</span>
                    ) : r.k === "para" || r.k === "sero" ? (
                      <span className="text-cap text-tk-ink-3">Kit controls</span>
                    ) : r.worst ? (
                      <QcTag st={r.worst} />
                    ) : (
                      <span className="text-cap text-tk-ink-3">No plan</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={cx(CARD, "flex flex-col gap-2 p-4")}>
          <PeekHead>Received and released, per hour</PeekHead>
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-cap text-tk-ink-3 text-left">
                <th scope="col" className="py-1 font-medium">
                  Hour
                </th>
                <th scope="col" className="py-1 text-right font-medium">
                  Received
                </th>
                <th scope="col" className="py-1 text-right font-medium">
                  Released
                </th>
              </tr>
            </thead>
            <tbody className="divide-tk-line divide-y">
              {HOURS.map((h) => (
                <tr key={h} className={cx("text-ui", NUM)}>
                  <th scope="row" className="text-tk-ink-2 py-1 text-left font-normal">
                    {h}:00{h === NOW.time.slice(0, 2) ? " (so far)" : ""}
                  </th>
                  <td className="py-1 text-right">
                    {scope.filter((x) => hour(x.received) === h).length}
                  </td>
                  <td className="py-1 text-right">
                    {scope.filter((x) => hour(x.released) === h).length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <span className="text-cap text-tk-ink-3">
            From the sample day. The last hour is the hour so far.
          </span>
        </div>
      </div>
    </section>
  );
}

/* ─── Today ───────────────────────────────────────────────────────────────────────────────────────── */

const FLOW: Stage[] = ["to_receive", "received", "analyser", "verify", "release", "released"];
const FLOW_HUE: Record<string, Hue> = {
  to_receive: "violet",
  received: "sky",
  analyser: "cyan",
  verify: "plum",
  release: "violet",
  released: "slate",
};
/** The live turnaround buckets (lib/lab/today.ts, TD-5), minutes from receipt to release. */
const BUCKETS = [15, 30, 45, 60, 90, 120, 180];
const BUCKET_WORD = ["<15", "15–30", "30–45", "45–60", "60–90", "90–120", "120–180", ">180"];
/* The day shift on the Schedule page's rota starts at 07:30 (lab-schedule-data.ts). */
const START = 7 * 60 + 30;
const END = 17 * 60;
type Who = "mine" | "all";

function ShiftLine() {
  const { s, go } = useLab();
  const now = clockMins(NOW.time) ?? START;
  const marks: ShiftMark[] = s.audit
    .filter((a) => a.day === 0)
    .flatMap((a) => {
      const t = clockMins(a.at);
      return t === null || t < START || t > END
        ? []
        : [
            {
              id: a.id,
              at: t,
              title: a.action,
              note: `${a.who} · ${a.details}`,
              done: true,
              open: () => go("audit"),
            },
          ];
    });
  const fridge = s.equipment.find((e) => e.temps);
  if (fridge) {
    const pm = fridge.temps!.find((t) => t.slot === "pm");
    marks.push({
      id: "pm",
      at: 14 * 60,
      title: "Temperature reading, pm",
      note: pm ? `${fridge.name} · ${pm.value} · ${pm.by}` : `${fridge.name} · due after 14:00`,
      done: !!pm,
      open: () => go("equipment", fridge.id),
    });
  }
  marks.push({
    id: "maint",
    at: 16 * 60 + 30,
    title: "Daily maintenance",
    note: "Chemistry analyser 1 · before the evening shift",
    done: false,
    open: () => go("equipment", "eq1"),
  });
  marks.push({
    id: "ho",
    at: END,
    title: "Hand over the bench",
    note: "Open criticals, held results and referrals",
    done: false,
    open: () => go("needs"),
  });
  return <ShiftTrack start={START} end={END} now={now} marks={marks} endWord="handover" />;
}

export function TodayPage({ places }: { places: Record<Page, DeskPageDef> }) {
  const { s, go, setAsk, role, me } = useLab();
  const [who, setWho] = useState<Who>("mine");
  const [area, setArea] = useState("");
  const all = useMemo(() => work(s), [s]);
  const mine = all.filter((w) => w.roles.includes(role));
  const pool = who === "mine" ? mine : all;
  const areas = [...new Set(pool.map((w) => w.group))];
  const list = pool.filter((w) => !area || (area === "late" ? w.late : w.group === area));
  const top = mine[0];
  const then = mine[1];
  const n = (st: Stage) => s.specs.filter((x) => x.stage === st).length;
  const inLab = s.specs.filter((x) =>
    ["received", "analyser", "verify", "release"].includes(x.stage),
  );
  const lateNow = [...inLab, ...s.specs.filter((x) => x.stage === "to_receive")].filter(
    (x) => lateBy(x) > 0,
  );
  const open = s.alerts.filter((a) => a.state === "open");
  const microOpen = s.micro.cultures.filter((c) => c.crit?.state === "open");
  const lateWork = all.filter((w) => w.late);
  const qcAct = s.plans.filter((p) => ["failed", "not_run_in_window"].includes(qcStatus(s, p.id)));
  const released = s.specs.filter((x) => x.stage === "released" && x.received && x.released);
  const tats = released.map((x) => (clockMins(x.released!) ?? 0) - (clockMins(x.received!) ?? 0));
  const median = tats.length ? [...tats].sort((a, b) => a - b)[Math.floor(tats.length / 2)]! : null;
  const hist = BUCKET_WORD.map((label, i) => ({
    key: label,
    label,
    value: tats.filter((t) =>
      i === 0
        ? t < BUCKETS[0]!
        : i === BUCKETS.length
          ? t >= BUCKETS[i - 1]!
          : t >= BUCKETS[i - 1]! && t < BUCKETS[i]!,
    ).length,
  }));
  const pick = (a: string) => setArea((x) => (x === a ? "" : a));
  const openWork = (w: Work) => {
    go(...w.to);
    if (w.ask) setAsk(w.ask);
  };
  const icon = (p: Page, size = "size-4", box = "size-8") => (
    <PlaceIcon icon={places[p].icon} hue={places[p].hue} size={size} box={box} />
  );
  const figures = [
    {
      label: "To receive",
      value: n("to_receive"),
      note: `${s.specs.filter((x) => x.stage === "to_receive" && x.urgent).length} urgent`,
      icon: FlaskConicalIcon,
      open: () => go("bench", "to_receive"),
    },
    {
      label: "Criticals to phone",
      value: open.length + microOpen.length,
      note:
        open.length + microOpen.length
          ? `${open.filter((a) => a.level > 0).length} escalated`
          : "None open",
      icon: BellRingIcon,
      open: () => go("criticals"),
    },
    {
      label: "Late work",
      value: lateWork.length,
      note: `${plural(lateNow.length, "specimen")} past the stated time`,
      icon: ClockIcon,
      open: () => {
        setWho("all");
        setArea("late");
        document.getElementById("lab-work")?.scrollIntoView({ block: "start" });
      },
    },
    {
      label: "QC to act on",
      value: qcAct.length,
      note: `${qcAct.filter((p) => qcStatus(s, p.id) === "failed").length} failed, held`,
      icon: ShieldCheckIcon,
      open: () => go("quality", "iqc"),
    },
  ];
  const row = (w: Work) => (
    <DoorRow
      key={w.key}
      onOpen={() => openWork(w)}
      label={`Open: ${w.title}`}
      lead={icon(w.to[0], "size-3.5", "size-7")}
      title={w.title}
      tags={
        <>
          {w.late ? <Tag state="doing">Late</Tag> : null}
          {w.roles.includes(role) ? null : <Tag>{ROLE_WORD.lead}</Tag>}
        </>
      }
      sub={w.sub}
      meta={w.group}
    />
  );
  return (
    <>
      <ShiftLine />

      <div className="grid items-stretch gap-3 @4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="next-up"
          className={cx(CARD, "flex min-w-0 flex-col justify-between gap-4 p-5")}
        >
          {top ? (
            <>
              <div className="flex flex-col gap-3">
                <span className="flex flex-wrap items-center gap-2">
                  <Tag state="live">Next up</Tag>
                  {top.late ? <Tag state="doing">Late</Tag> : null}
                  <span className="text-cap text-tk-ink-3">{top.group}</span>
                </span>
                <span className="flex items-start gap-3">
                  {icon(top.to[0], "size-5", "size-10")}
                  <span className="flex min-w-0 flex-col gap-1">
                    <h2 id="next-up" className="text-title text-tk-ink m-0 font-semibold">
                      {top.title}
                    </h2>
                    <span className="text-ui text-tk-ink-2">{top.sub}</span>
                  </span>
                </span>
              </div>
              <div className="border-tk-line flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <span className="text-cap text-tk-ink-3 min-w-0 flex-1 truncate">
                  {then ? (
                    <>
                      Then: <span className="text-tk-ink-2">{then.title}</span>
                    </>
                  ) : (
                    "Nothing else is waiting for you."
                  )}
                </span>
                <Button
                  tone="primary"
                  onClick={() => openWork(top)}
                  icon={<ArrowRightIcon {...ICON} className="size-4" />}
                >
                  Open {places[top.to[0]].title}
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-1">
              <h2 id="next-up" className="text-title text-tk-ink m-0 font-semibold">
                Nothing is waiting for you
              </h2>
              <span className="text-ui text-tk-ink-3">New work appears here as it arrives.</span>
            </div>
          )}
        </section>
        <Figures items={figures} />
      </div>

      <StageFlow
        title="The bench today, by stage"
        note={`${inLab.length} in the lab now · ${s.sendouts.filter((x) => x.stage === "out").length} out at partners · each stage opens its list`}
        steps={FLOW.map((st) => ({
          id: st,
          label: STAGE_WORD[st],
          n: n(st),
          hue: FLOW_HUE[st]!,
          open: () => go("bench", st === "released" ? "released" : st),
        }))}
      />

      <Glance />

      <div className="grid items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <section aria-labelledby="lab-work" className="flex min-w-0 scroll-mt-4 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id="lab-work" className="text-title text-tk-ink m-0 scroll-mt-4 font-semibold">
                {who === "mine" ? "Your work" : "Everyone's work"}
              </h2>
              <span className="text-cap text-tk-ink-3">
                late first, then in the order it arrived
              </span>
            </div>
            <Segments
              label="Whose work"
              value={who}
              onChange={(v) => {
                setWho(v);
                setArea("");
              }}
              options={[
                { value: "mine", label: `${ROLE_WORD[role]} · ${mine.length}` },
                { value: "all", label: `Everyone · ${all.length}` },
              ]}
            />
          </div>
          <div role="group" aria-label="Show only" className="flex flex-wrap gap-1.5">
            <FilterChip
              label="Late"
              n={pool.filter((w) => w.late).length}
              on={area === "late"}
              onClick={() => pick("late")}
            />
            {areas.map((a) => (
              <FilterChip
                key={a}
                label={a}
                n={pool.filter((w) => w.group === a).length}
                on={area === a}
                onClick={() => pick(a)}
              />
            ))}
          </div>
          <div className={CARD}>
            {list.length ? (
              <>
                <DoorGroup title="Late" n={list.filter((w) => w.late).length}>
                  {list.filter((w) => w.late).map(row)}
                </DoorGroup>
                <DoorGroup title="Next" n={list.filter((w) => !w.late).length}>
                  {list.filter((w) => !w.late).map(row)}
                </DoorGroup>
              </>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0 px-4 py-6">
                {pool.length
                  ? "Nothing here with this filter."
                  : "Nothing is waiting for you. New work appears here as it arrives."}
              </p>
            )}
            {who === "mine" && all.length > mine.length ? (
              <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
                <span className="text-cap text-tk-ink-3 flex-1">
                  {all.length - mine.length} more for the laboratory lead, shown so nothing is
                  invisible.
                </span>
                <Button size="s" tone="ghost" onClick={() => setWho("all")}>
                  Show everyone&apos;s
                </Button>
              </div>
            ) : null}
          </div>
        </section>

        <aside
          className="flex min-w-0 flex-col gap-5"
          aria-label="Criticals, turnaround, analysers and who is on shift"
        >
          <section aria-labelledby="to-phone" className="flex flex-col gap-2.5">
            <h2 id="to-phone" className="text-title text-tk-ink m-0 font-semibold">
              Criticals to phone{" "}
              <span className={cx("text-tk-ink-3 font-normal", NUM)}>
                {open.length + microOpen.length}
              </span>
            </h2>
            {open.length + microOpen.length ? (
              [
                ...open.map((a) => (
                  <CriticalResult
                    key={a.id}
                    word="Critical"
                    result={{ key: a.id, ...alertResult(a) }}
                    told={`${ptLine(a.pt)} · raised ${a.raised} · ${LEVEL_WORD[a.level].toLowerCase()} told`}
                    action={
                      <Button
                        size="s"
                        tone="primary"
                        onClick={() => (go("criticals"), setAsk({ kind: "call", id: a.id }))}
                      >
                        Phone
                      </Button>
                    }
                  />
                )),
                ...microOpen.map((c) => (
                  <CriticalResult
                    key={c.id}
                    word="Critical"
                    result={{ key: c.id, name: SPEC_WORD[c.type], value: c.crit!.what }}
                    told={`${ptLine(c.pt)} · ${c.id} · raised ${whenWord(c.crit!.raised)}`}
                    action={
                      <Button
                        size="s"
                        tone="primary"
                        onClick={() => (
                          go("micro", c.id),
                          setAsk({ kind: "micro", act: "call", id: c.id })
                        )}
                      >
                        Phone
                      </Button>
                    }
                  />
                )),
              ]
            ) : (
              <p className="text-cap text-tk-ink-3 m-0">
                No critical result is waiting to be acknowledged.
              </p>
            )}
          </section>

          <section aria-labelledby="tat" className="flex flex-col gap-2.5">
            <h2 id="tat" className="text-title text-tk-ink m-0 font-semibold">
              Turnaround today
            </h2>
            <div className={cx(CARD, "flex flex-col gap-3 p-4")}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="flex items-baseline gap-1.5">
                  <span className={cx("text-head text-tk-ink font-semibold", NUM)}>
                    {median === null ? "No data" : `${median} min`}
                  </span>
                  <span className="text-cap text-tk-ink-3">median, receipt to release</span>
                </span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {released.length} released ·{" "}
                  {pctOr(released.filter((x) => lateBy(x) === 0).length, released.length)} in time
                </span>
              </div>
              <BarChart label="Released today by minutes from receipt to release" bars={hist} />
              <span className="text-cap text-tk-ink-3">
                Referred tests are left out; the stated times are sample.
              </span>
            </div>
          </section>

          <section aria-labelledby="machines" className="flex flex-col gap-2.5">
            <h2 id="machines" className="text-title text-tk-ink m-0 font-semibold">
              Analysers and QC
            </h2>
            <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
              {TESTS.filter((t) => t.section !== "ref" && planFor(s, t.id))
                .concat(TESTS.filter((t) => t.id === "pcv"))
                .map((t) => {
                  const st = qcStatus(s, planFor(s, t.id)?.id);
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() =>
                          go("quality", planFor(s, t.id) ? `iqc|${planFor(s, t.id)!.id}` : "iqc")
                        }
                        className="hover:bg-tk-hover ease-tk flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none"
                      >
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="text-ui text-tk-ink truncate font-medium">{t.name}</span>
                          <span className="text-cap text-tk-ink-3 truncate">
                            {ANALYSERS.find((a) => a.id === t.on)!.name}
                          </span>
                        </span>
                        <QcTag st={st} />
                      </button>
                    </li>
                  );
                })}
              {ANALYSERS.filter((a) => a.id !== "man").map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="text-ui text-tk-ink min-w-0 flex-1 truncate">{a.name}</span>
                  <ServiceTag down={analyserDown(s, a.id)} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="activity" className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="activity" className="text-title text-tk-ink m-0 font-semibold">
                Recent activity
              </h2>
              <Button size="s" tone="ghost" onClick={() => go("audit")}>
                View all
              </Button>
            </div>
            <Activity items={s.audit.filter((a) => a.day === 0).slice(0, 5)} />
          </section>

          <section aria-labelledby="on-shift" className="flex flex-col gap-2.5">
            <h2 id="on-shift" className="text-title text-tk-ink m-0 font-semibold">
              On shift{" "}
              <span className={cx("text-tk-ink-3 font-normal", NUM)}>{onNow(s).length}</span>
            </h2>
            <OnShift people={onNow(s)} me={me} />
          </section>
        </aside>
      </div>
    </>
  );
}
