/**
 * One patient's chart: a compact header, seven tabs, and the two dialogs the chart starts (placing an order
 * and the six-step daily review). Everything shown comes from the invented ward in `ward-data.ts`; the
 * observations, treatment record and results are read-only here because the nurse and the lab write them.
 */
import type { DayKey, DoctorId, History, NurseId, PatientId, VitalSet } from "./ward-data";
import type { ChartTab, OrderX } from "./ward-store";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftIcon, CheckIcon, PlusIcon } from "lucide-react";

import {
  AccessList,
  Button,
  Card,
  CardHead,
  Checkbox,
  Chip,
  ChipGroup,
  CopyLine,
  cx,
  DataTable,
  Dialog,
  DueClock,
  EmptyState,
  Field,
  IC,
  ICON,
  Input,
  KeyValueGrid,
  LineChart,
  Loading,
  Notice,
  NUM,
  Outcome,
  PatientActions,
  PatientBar,
  ScoreBreakdown,
  ScoreChip,
  Segments,
  Select,
  Skeleton,
  StatusTag,
  Stepper,
  SwitchRow,
  Tabs,
  Tag,
  Textarea,
  Timeline,
  TokenInput,
  Unfold,
} from "@/components/tether-kit";
import {
  ACVPU_LABEL,
  DEFAULT_TUBE,
  DIAGNOSIS_EVENTS,
  DOCTORS,
  FLUID_LIMITS,
  GLUCOSE_KINDS,
  glucoseStatus,
  HISTORIES,
  HISTORY_FIELDS,
  LAST_VOID_BEFORE_CHART,
  NEWS_PART_NAMES,
  news2,
  news2Points,
  newsBand,
  NOT_GIVEN_CODES,
  NOTE_CHIPS,
  NOTE_KINDS,
  NOW,
  NURSE_SAYS,
  NURSES,
  OBS_WINDOWS,
  ORDER_CATALOGUE,
  REVIEW_DESK,
  SAMPLE_TUBES,
  toHm,
  toMin,
  TX_EXCEPTIONS,
  VITAL_SIGNS,
  vitalsDue,
  vitalsEveryMin,
  WARD,
  WARD_PLAN,
  WEIGHTS,
} from "./ward-data";
import { ResultList } from "./ward-inbox";
import { Block, PatientSummary, PlanByProblem, Score, VitalChips, VitalTrends } from "./ward-parts";
import { useStopMed } from "./ward-rx";
import {
  callFrom,
  draftLab,
  draftNote,
  firstName,
  nurseFirst,
  openCalls,
  patientOf,
  roundState,
  roundWords,
  scoreOf,
  seniorsAbove,
  shortDr,
  TONE,
  unseenLabs,
  useDesk,
  vitalsNext,
  waited,
} from "./ward-store";

const ic = "size-3.5";
const HOD_WHY = "The head of department reads the chart; the ward team changes it";
const DAY_ORDER: DayKey[] = ["Fri 27", "Sat 28", "Sun 29", "Mon 30", "Tue 1"];
const TODAY = DAY_ORDER.indexOf(NOW.dayKey as DayKey);
/** Minutes from today's midnight; negative for earlier days. */
const absMin = (d: DayKey, t: string) => (DAY_ORDER.indexOf(d) - TODAY) * 1440 + toMin(t);
function roomOf(bed: string): string | undefined {
  const b = WARD_PLAN.beds.find((x) => x.l === bed);
  if (!b) return undefined;
  const cx0 = b.x + b.w / 2;
  const cy0 = b.y + b.h / 2;
  return WARD_PLAN.rooms.find(
    (r) => cx0 >= r.x && cx0 <= r.x + r.w && cy0 >= r.y && cy0 <= r.y + r.h,
  )?.n;
}

/* ─── The chart ─────────────────────────────────────────────────────────────────────────────────────── */

export function ChartPage({
  pid,
  tab,
  onTab,
  onBack,
}: {
  pid: PatientId;
  tab: ChartTab;
  onTab: (t: ChartTab) => void;
  onBack: () => void;
}) {
  const desk = useDesk();
  const { s, me, hod, ask } = desk;
  const p = patientOf(s, pid);
  const reviewed = s.reviewed[pid];
  const seniors = seniorsAbove(s, me);
  const room = roomOf(p.bed);
  const w = WEIGHTS[pid];
  const meds =
    s.charts[pid].regular.filter((m) => !m.stopped).length +
    s.charts[pid].asNeeded.filter((m) => !m.stopped).length;
  const rs = roundState(s, pid);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button
          size="s"
          tone="ghost"
          icon={<ArrowLeftIcon {...ICON} className={ic} />}
          onClick={onBack}
        >
          Back
        </Button>
      </div>
      <PatientBar
        name={p.name}
        who={p.who}
        place={`${p.bed}${room ? ` · ${room}` : ""} · ${WARD.name}`}
        allergies={s.allergies[pid] ?? { state: "none_known", words: HISTORIES[pid].al }}
        weight={w ? { text: `${w.kg} kg`, note: w.note } : null}
        tag={
          <Tag state={rs === "seen" ? "done" : rs === "now" ? "live" : "todo"}>
            {roundWords(s, pid)}
          </Tag>
        }
        actions={
          <>
            {reviewed ? (
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                Reviewed {reviewed.at} by {shortDr(reviewed.by)}
              </span>
            ) : null}
            <PatientActions
              label={`Actions for ${p.name}`}
              actions={[
                {
                  id: "review",
                  label: reviewed ? "Review again" : "Start today’s review",
                  key: "r",
                  primary: true,
                  disabledReason: hod ? HOD_WHY : undefined,
                  onAct: () => ask({ kind: "review", pid }),
                },
                {
                  id: "rx",
                  label: "Prescribe",
                  key: "p",
                  disabledReason: hod ? HOD_WHY : undefined,
                  onAct: () => ask({ kind: "rx", pid }),
                },
                {
                  id: "order",
                  label: "Order",
                  key: "o",
                  disabledReason: hod ? HOD_WHY : undefined,
                  onAct: () => ask({ kind: "order", pid }),
                },
                {
                  id: "callup",
                  label: "Call up",
                  key: "u",
                  disabledReason: seniors.length
                    ? undefined
                    : "Nobody above you is on duty to call",
                  onAct: () => ask({ kind: "callup", pid }),
                },
              ]}
            />
          </>
        }
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Score pid={pid} />
          <span className="text-ui text-tk-ink-2">
            Day {p.day} · {p.dx} · Nurse {nurseFirst(p.nurse)}
          </span>
        </span>
      </PatientBar>
      <Tabs
        label="Chart sections"
        value={tab}
        onChange={onTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "plan", label: "Plan", count: s.plan[pid].length },
          { value: "obs", label: "Observations" },
          { value: "treatment", label: "Treatment", count: meds },
          { value: "results", label: "Results", count: unseenLabs(p).length || undefined },
          { value: "notes", label: "Notes", count: p.notes.length },
          { value: "access", label: "Access" },
        ]}
      />
      {tab === "overview" ? (
        <Overview pid={pid} />
      ) : tab === "plan" ? (
        <Card>
          <div className="flex flex-col gap-3">
            <PlanByProblem pid={pid} />
            <Notice>
              The nursing care plan has {p.nursingCare.length}{" "}
              {p.nursingCare.length === 1 ? "item" : "items"} for {firstName(p)}. The nurses keep it
              on their desk.
            </Notice>
          </div>
        </Card>
      ) : tab === "obs" ? (
        <Observations pid={pid} />
      ) : tab === "treatment" ? (
        <Treatment pid={pid} />
      ) : tab === "results" ? (
        <div className="flex flex-col gap-3">
          <div>
            <Button
              icon={<PlusIcon {...ICON} className={ic} />}
              disabledReason={hod ? HOD_WHY : undefined}
              onClick={() => ask({ kind: "order", pid })}
            >
              Order a test
            </Button>
          </div>
          <ResultList pid={pid} />
        </div>
      ) : tab === "notes" ? (
        <Notes pid={pid} />
      ) : (
        <Access pid={pid} />
      )}
    </div>
  );
}

function Overview({ pid }: { pid: PatientId }) {
  const { s, me, answerCall, finishCall, ask } = useDesk();
  const p = patientOf(s, pid);
  const calls = openCalls(s).filter((c) => c.patient === pid);
  const events = DIAGNOSIS_EVENTS[pid] ?? [];
  const review = [...p.notes].reverse().find((n) => n.kind === "Ward review" && s.reviewed[pid]);
  return (
    <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        {calls.length ? (
          <Card flush>
            <CardHead title="Calls about this patient" count={calls.length} />
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {calls.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                  <span className="flex min-w-48 flex-1 flex-col">
                    <span className="text-ui text-tk-ink">{c.why}</span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      From {callFrom(c)} to {c.to === me.id ? "you" : shortDr(c.to)} · {waited(c)}{" "}
                      min ago
                    </span>
                  </span>
                  <Tag state={c.state === "going" ? "doing" : "todo"}>
                    {c.state === "going" ? (c.eta ?? "Answered") : "Waiting"}
                  </Tag>
                  {c.to !== me.id ? null : c.state === "open" ? (
                    <>
                      <Button
                        size="s"
                        tone="primary"
                        onClick={() => answerCall(c.id, "coming now")}
                      >
                        Coming now
                      </Button>
                      <Button size="s" onClick={() => ask({ kind: "advice", call: c.id })}>
                        Advice
                      </Button>
                    </>
                  ) : (
                    <Button size="s" tone="primary" onClick={() => finishCall(c.id)}>
                      Seen the patient
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        <Card>
          <PatientSummary pid={pid} />
        </Card>
      </div>
      <div className="flex flex-col gap-3">
        <Card flush>
          <CardHead title="Today’s review" />
          <div className="p-3">
            {review ? (
              <div className="flex flex-col gap-1.5">
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  Signed {s.reviewed[pid]!.at} by {DOCTORS[review.by].name}
                </span>
                <p className="text-ui text-tk-ink m-0 whitespace-pre-line">{review.text}</p>
              </div>
            ) : (
              <EmptyState
                title="Not reviewed yet today"
                body="The daily review takes six short steps and writes the note for you."
              />
            )}
          </div>
        </Card>
        <Card flush>
          <CardHead title="How the diagnosis changed" count={events.length || undefined} />
          <div className="p-3">
            {events.length ? (
              <Timeline
                label="Diagnosis changes"
                events={events.map((e, i) => ({
                  key: `${i}`,
                  at: `Day ${p.day + e.day} · ${e.t}`,
                  title: `${e.type[0]!.toUpperCase()}${e.type.slice(1)}: ${e.name}${e.from ? ` (was ${e.from})` : ""}`,
                  by: shortDr(e.by),
                  detail: e.why,
                }))}
              />
            ) : (
              <span className="text-cap text-tk-ink-3">Unchanged since admission.</span>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ─── Observations ──────────────────────────────────────────────────────────────────────────────────── */

type SignKey = (typeof VITAL_SIGNS)[number]["key"];

/** The urine line, worded as the fluid chart words it (SPEC §12). */
function urineWords(
  pid: PatientId,
  fluids: readonly { t: string; kind: string; ml: number; src?: string }[],
) {
  const kg = WEIGHTS[pid]?.kg ?? 60;
  const from = Math.max(NOW.clockMin - 360, toMin(LAST_VOID_BEFORE_CHART[pid] ?? "06:00"));
  const hours = Math.max(0.1, (NOW.clockMin - from) / 60);
  const n = Math.round(hours * 10) / 10;
  const rows = fluids.filter((f) => f.kind === "out" && f.src === "urine");
  if (!rows.length && !FLUID_LIMITS[pid])
    return {
      level: 0,
      text: "Urine is not being measured on this chart. Start measuring if the doctor asks or the patient becomes unwell.",
    };
  if (!rows.length && hours >= 6)
    return {
      level: 2,
      text: `No urine recorded for ${n} h on strict input and output. Check for retention (bladder scan if available) and tell the doctor.`,
    };
  const ml = rows.filter((f) => toMin(f.t) >= from).reduce((a, f) => a + f.ml, 0);
  const perH = ml / hours;
  const rate = perH / kg;
  const x = rate.toFixed(2);
  const y = Math.round(perH);
  if (rate < 0.3)
    return {
      level: 2,
      text: `Severely low: ${x} mL/kg/h over the last ${n} h. Tell the doctor now.`,
    };
  if (rate < 0.5)
    return {
      level: 1,
      text: `Low: ${x} mL/kg/h (${y} mL/h) over the last ${n} h, under the target. ${
        hours >= 6
          ? "Oliguria for 6 h: tell the doctor."
          : "Keep measuring; tell the doctor if it stays low."
      }`,
    };
  return { level: 0, text: `Adequate: ${x} mL/kg/h (${y} mL/h) over the last ${n} h.` };
}

function Observations({ pid }: { pid: PatientId }) {
  const { s } = useDesk();
  const p = patientOf(s, pid);
  const [sign, setSign] = useState<SignKey>("rr");
  const [win, setWin] = useState("24h");
  const [all, setAll] = useState(false);
  const n = scoreOf(p);
  const next = vitalsNext(p);
  const last = p.vitals[p.vitals.length - 1];
  const signs = VITAL_SIGNS.filter((v) => v.key !== "sugar" || p.glucose.length);
  const sg = signs.find((v) => v.key === sign) ?? signs[0]!;
  const minutes = OBS_WINDOWS.find((o) => o.key === win)!.minutes;
  const series =
    sg.key === "sugar"
      ? p.glucose.map((g) => ({ d: g.d, t: g.t, value: g.value }))
      : p.vitals.map((v) => ({ d: v.d, t: v.t, value: v[sg.key as Exclude<SignKey, "sugar">] }));
  const points = series
    .filter((x) => NOW.clockMin - absMin(x.d, x.t) <= minutes)
    .map((x) => ({ at: `${x.d} ${x.t}`, value: x.value }));
  const sets = [...p.vitals].reverse();
  const shown = all ? sets : sets.slice(0, 8);
  const pts = last ? news2Points(last) : [];
  const values = last
    ? [
        `${last.rr} /min`,
        `${last.spo2}%`,
        last.o2 ? "On oxygen" : "Room air",
        `${last.sbp}/${last.dbp}`,
        `${last.hr} /min`,
        ACVPU_LABEL[last.avpu],
        `${last.temp.toFixed(1)} °C`,
      ]
    : [];
  const fin = p.fluids.filter((f) => f.kind === "in").reduce((a, f) => a + f.ml, 0);
  const fout = p.fluids.filter((f) => f.kind === "out").reduce((a, f) => a + f.ml, 0);
  const urine = urineWords(pid, p.fluids);
  const every = vitalsEveryMin(n.score) / 60;
  return (
    <div className="flex flex-col gap-3">
      <Card flush>
        <CardHead title="At a glance" aside="Each vital against the set before it">
          <DueClock
            label="Next vitals"
            nowMin={NOW.clockMin}
            dueMin={vitalsDue(p, NOW.clockMin).dueMin}
            everyMin={vitalsEveryMin(n.score)}
            clock={toHm}
          />
        </CardHead>
        <div className="p-3">
          <VitalTrends pid={pid} />
        </div>
      </Card>
      <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card flush>
          <CardHead title="Trend" aside={`${points.length} readings`}>
            <span className="flex flex-wrap items-center gap-2">
              <Segments
                label="Sign"
                value={sg.key}
                onChange={setSign}
                options={signs.map((v) => ({ value: v.key, label: v.label }))}
              />
              <Segments
                label="Window"
                value={win}
                onChange={setWin}
                options={OBS_WINDOWS.map((o) => ({ value: o.key, label: o.label }))}
              />
            </span>
          </CardHead>
          <div className="p-3">
            {points.length ? (
              <LineChart
                label={`${sg.label} for ${p.name}`}
                unit={sg.unit}
                points={points}
                min={sg.axis[0]}
                max={sg.axis[1]}
                bands={[{ from: sg.normal[0], to: sg.normal[1], label: "Scores 0 on NEWS2" }]}
                height={180}
              />
            ) : (
              <EmptyState title="No readings in this window" body="Choose a longer window." />
            )}
          </div>
        </Card>
        <Card flush>
          <CardHead title="NEWS2" aside={last ? `Set at ${last.t}` : undefined} />
          <div className="flex flex-col gap-2 p-3">
            <span className={cx("text-cap text-tk-ink-2", NUM)}>
              Vitals every {every} h at this score · next set{" "}
              {next.overdue ? <StatusTag tone="caution">{next.words}</StatusTag> : next.words}
            </span>
            <ScoreBreakdown
              name="NEWS2"
              total={last ? n.score : null}
              tone={n.tone}
              response={n.word}
              inputs={NEWS_PART_NAMES.map((label, i) => ({
                key: label,
                label,
                value: values[i] ?? null,
                points: pts[i] ?? null,
              }))}
            />
          </div>
        </Card>
      </div>
      <Card flush>
        <CardHead
          title="Every set"
          count={sets.length}
          aside="Newest first · recorded by the nurses"
        />
        <DataTable<VitalSet>
          label="Every set of vitals"
          rows={shown}
          rowKey={(v) => `${v.d}-${v.t}`}
          empty="No vitals recorded"
          columns={[
            { key: "at", head: "Taken", primary: true, cell: (v) => `${v.d} · ${v.t}` },
            { key: "rr", head: "Breathing", align: "right", cell: (v) => v.rr },
            { key: "spo2", head: "SpO₂", align: "right", cell: (v) => `${v.spo2}%` },
            { key: "o2", head: "Oxygen", cell: (v) => (v.o2 ? "On" : "Room air") },
            { key: "bp", head: "BP", align: "right", cell: (v) => `${v.sbp}/${v.dbp}` },
            { key: "hr", head: "Pulse", align: "right", cell: (v) => v.hr },
            { key: "temp", head: "Temp", align: "right", cell: (v) => v.temp.toFixed(1) },
            { key: "avpu", head: "Alertness", cell: (v) => ACVPU_LABEL[v.avpu] },
            {
              key: "news",
              head: "NEWS2",
              cell: (v) => {
                const x = news2(v);
                return (
                  <ScoreChip
                    value={x.score}
                    tone={TONE[newsBand(x.score, x.single3)]}
                    label={`NEWS2 ${x.score}`}
                  />
                );
              },
            },
            {
              key: "by",
              head: "By",
              cell: (v) =>
                v.by in NURSES ? nurseFirst(v.by as NurseId) : shortDr(v.by as DoctorId),
            },
          ]}
        />
        {sets.length > 8 ? (
          <div className="border-tk-line border-t px-3 py-2">
            <Button size="s" tone="ghost" onClick={() => setAll(!all)}>
              {all ? "Show the latest 8" : `Show all ${sets.length} rows`}
            </Button>
          </div>
        ) : null}
      </Card>
      <Card flush>
        <CardHead title="Fluid in and out" aside="Today, from the nurse’s fluid chart" />
        <div className="flex flex-col gap-2 p-3">
          <KeyValueGrid
            items={[
              { label: "In", value: fin, unit: "mL" },
              { label: "Out", value: fout, unit: "mL" },
              { label: "Balance", value: `${fin - fout > 0 ? "+" : ""}${fin - fout}`, unit: "mL" },
            ]}
          />
          {FLUID_LIMITS[pid] ? (
            <span className="text-cap text-tk-ink-2">
              {FLUID_LIMITS[pid]!.in} · {FLUID_LIMITS[pid]!.note}
            </span>
          ) : null}
          <p className="text-ui text-tk-ink m-0 flex flex-wrap items-center gap-1.5">
            {urine.level === 2 ? (
              <StatusTag tone="critical">Urine</StatusTag>
            ) : urine.level === 1 ? (
              <StatusTag tone="caution">Urine</StatusTag>
            ) : (
              <span className="text-cap text-tk-ink-3">Urine</span>
            )}
            <span>{urine.text}</span>
          </p>
        </div>
      </Card>
    </div>
  );
}

/* ─── Treatment ─────────────────────────────────────────────────────────────────────────────────────── */

/** A small ruled table for the once-only and fluid records. */
function SmallTable({
  head,
  rows,
}: {
  head: string[];
  rows: { key: string; cells: ReactNode[] }[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="text-cap w-full border-collapse">
        <thead>
          <tr className="border-tk-line border-b">
            {head.map((h) => (
              <th key={h} scope="col" className="text-tk-ink-3 px-3 py-1.5 text-left font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-tk-line border-b last:border-b-0">
              {r.cells.map((c, i) => (
                <td key={i} className={cx("text-tk-ink px-3 py-1.5 align-middle", NUM)}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One box on the chart. "out" is a day the medicine was not on the chart; "next" a dose still to come. */
type Mark =
  | { k: "out" }
  | { k: "next" }
  | { k: "due"; word: string }
  | { k: "late" }
  | { k: "given" }
  | { k: "cosign" }
  | { k: "code"; code: string; word: string };

const BOX = "rounded-ctl flex min-h-8 items-center justify-center gap-1 px-1 text-cap";

function DoseMark({ m, label }: { m: Mark; label: string }) {
  switch (m.k) {
    case "out":
      return (
        <span className={cx(BOX, "text-tk-ink-4")} aria-label={`${label}: not on the chart`}>
          –
        </span>
      );
    case "next":
      return (
        <span
          className={cx(BOX, "border-tk-line border border-dashed")}
          aria-label={`${label}: to come`}
        />
      );
    case "due":
      return (
        <span
          className={cx(BOX, "border-tk-line-strong bg-tk-surface text-tk-ink border font-medium")}
        >
          {m.word}
        </span>
      );
    case "late":
      return (
        <span className={cx(BOX, "border-tk-ink bg-tk-surface text-tk-ink border-2 font-semibold")}>
          Late
        </span>
      );
    case "given":
      return (
        <span className={cx(BOX, "text-tk-ink-2")}>
          <CheckIcon {...ICON} className="size-3.5" />
          Given
        </span>
      );
    case "cosign":
      return (
        <span className={cx(BOX, "border-tk-accent-line bg-tk-accent-tint text-tk-accent border")}>
          2nd check
        </span>
      );
    case "code":
      return (
        <span
          className={cx(BOX, "border-tk-ink-3 text-tk-ink-2 border border-dashed")}
          title={m.word}
        >
          <span className="font-tk-mono text-tk-ink font-semibold">{m.code}</span>
          <span className="sr-only">{m.word}</span>
        </span>
      );
  }
}

function DayHead({ d }: { d: DayKey }) {
  const [wd, n] = d.split(" ");
  const today = d === NOW.dayKey;
  return (
    <th
      scope="col"
      className={cx(
        "border-tk-line border-l px-1 py-1.5 text-center font-normal",
        today && "bg-tk-accent-tint",
      )}
    >
      <span className={cx("text-cap block", today ? "text-tk-accent" : "text-tk-ink-3")}>
        {today ? "Today" : wd}
      </span>
      <span className={cx("text-ui text-tk-ink block font-semibold", NUM)}>{n}</span>
    </th>
  );
}

function Treatment({ pid }: { pid: PatientId }) {
  const { s, hod } = useDesk();
  const p = patientOf(s, pid);
  const c = s.charts[pid];
  const stopper = useStopMed(pid);
  const waiting = (name: string) =>
    s.rxWaiting.some((r) => r.patient === pid && r.name === name && !r.countersigned);
  /** A fixed window, as on the paper chart: days before a medicine started read as a dash. */
  const days = DAY_ORDER;
  /** On a narrow screen the chart opens scrolled to today, the last columns. */
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  /** One box of the nurse's record. Past doses with no exception recorded read as given. */
  const mark = (
    name: string,
    start: DayKey,
    stoppedAt: string | undefined,
    d: DayKey,
    t: string,
  ): Mark => {
    const at = absMin(d, t);
    if (DAY_ORDER.indexOf(d) < DAY_ORDER.indexOf(start)) return { k: "out" };
    if (stoppedAt && at > toMin(stoppedAt)) return { k: "out" };
    // A time that passed before the medicine was prescribed was never on the chart.
    const since = s.charts[pid].regular.find((r) => r.name === name)?.startedAt;
    if (since && d === start && toMin(t) < toMin(since)) return { k: "out" };
    const ex = TX_EXCEPTIONS.find(
      (x) => x.patient === pid && x.name === name && x.d === d && x.t === t,
    );
    if (ex) return { k: "code", code: ex.code, word: NOT_GIVEN_CODES[ex.code] ?? "Not given" };
    const due =
      d === NOW.dayKey ? p.dueMeds.find((m) => m.name === name && m.time === t) : undefined;
    if (due?.status === "given" || due?.status === "cosigned") return { k: "given" };
    if (due?.status === "refused") return { k: "code", code: "R", word: NOT_GIVEN_CODES.R! };
    if (due?.status === "withheld") return { k: "code", code: "W", word: NOT_GIVEN_CODES.W! };
    if (due?.status === "asked") return { k: "cosign" };
    if (at < NOW.clockMin) return due ? { k: "late" } : { k: "given" };
    return at - NOW.clockMin <= 60 ? { k: "due", word: "Due" } : { k: "next" };
  };
  const stopCell = (
    name: string,
    stopped: { at: string; by: DoctorId; why?: string } | undefined,
  ) =>
    stopped ? (
      <span className={cx("text-cap text-tk-ink-3", NUM)}>
        Stopped {stopped.at} · {shortDr(stopped.by)}
        {stopped.why ? ` · ${stopped.why}` : ""}
      </span>
    ) : (
      <span className="mt-1">
        <Button
          size="s"
          disabledReason={hod ? "The ward team stops medicines" : undefined}
          onClick={() => stopper.ask(name)}
        >
          Stop
        </Button>
      </span>
    );
  const nameLine = (
    name: string,
    stopped: boolean,
    tags: { highAlert?: boolean; controlled?: boolean },
  ) => (
    <span className="flex flex-wrap items-center gap-1.5">
      <span
        className={cx(
          "text-ui font-semibold",
          stopped ? "text-tk-ink-3 line-through" : "text-tk-ink",
        )}
      >
        {name}
      </span>
      {tags.highAlert ? <Tag state="doing">high-alert</Tag> : null}
      {tags.controlled ? <Tag state="doing">controlled drug</Tag> : null}
      {!stopped && waiting(name) ? <Tag state="todo">With a senior</Tag> : null}
    </span>
  );
  const DRUG =
    "bg-tk-surface border-tk-line sticky left-0 z-[1] border-r px-3 py-2 text-left align-top font-normal";
  const CELL = "border-tk-line border-l p-1 align-middle";
  /** The time stays beside the medicine when the days scroll on a narrow screen. */
  const TIME = "bg-tk-surface border-tk-line sticky left-40 z-[1] border-r @3xl:left-60";
  const today = (d: DayKey) => (d === NOW.dayKey ? "bg-tk-accent-tint/50" : "");
  const section = (title: string) => (
    <tbody>
      <tr className="border-tk-line-strong border-t">
        <th
          colSpan={days.length + 2}
          scope="colgroup"
          className="bg-tk-sunk text-cap text-tk-ink-2 px-3 py-1 text-left font-semibold"
        >
          <span className="sticky left-3">{title}</span>
        </th>
      </tr>
    </tbody>
  );
  const codes = Object.entries(NOT_GIVEN_CODES);
  const empty = !c.regular.length && !c.asNeeded.length;
  return (
    <div className="flex flex-col gap-3">
      <Card flush>
        <CardHead
          title="Treatment chart"
          count={c.regular.length + c.asNeeded.length || undefined}
        />
        {empty ? (
          <div className="p-3">
            <EmptyState
              title="No medicines on the chart"
              body="Nothing is prescribed to a timetable or as needed."
            />
          </div>
        ) : (
          <div ref={scroller} className="overflow-x-auto">
            <table className="w-full min-w-[40rem] table-fixed border-collapse">
              <colgroup>
                <col className="w-40 @3xl:w-60" />
                <col className="w-14 @3xl:w-16" />
                {days.map((d) => (
                  <col key={d} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="bg-tk-surface text-cap text-tk-ink-3 sticky left-0 z-[1] px-3 py-1.5 text-left align-bottom font-medium"
                  >
                    Medicine
                  </th>
                  <th
                    scope="col"
                    className={cx(
                      "text-cap text-tk-ink-3 px-2 py-1.5 text-left align-bottom font-medium",
                      TIME,
                    )}
                  >
                    Time
                  </th>
                  {days.map((d) => (
                    <DayHead key={d} d={d} />
                  ))}
                </tr>
              </thead>
              {c.regular.length ? section("Regular") : null}
              {c.regular.map((m) => (
                <tbody key={`${m.name}-${m.start}`} className="border-tk-line border-t">
                  {m.times.map((t, i) => (
                    <tr key={t} className={i ? "border-tk-line border-t border-dashed" : undefined}>
                      {i === 0 ? (
                        <th scope="rowgroup" rowSpan={m.times.length} className={DRUG}>
                          <span className="flex flex-col gap-0.5">
                            {nameLine(m.name, !!m.stopped, m)}
                            <span className="text-cap text-tk-ink-2">
                              {m.route} · {m.dose ?? "dose as prescribed"}
                            </span>
                            <span className="text-cap text-tk-ink-2">
                              {m.frequency}
                              {m.course ? ` · ${m.course}` : ""}
                            </span>
                            <span className={cx("text-cap text-tk-ink-3", NUM)}>
                              Started {m.start} · {shortDr(m.by)}
                            </span>
                            {stopCell(m.name, m.stopped)}
                          </span>
                        </th>
                      ) : null}
                      <td
                        className={cx(
                          "font-tk-mono text-cap text-tk-ink px-2 align-middle",
                          TIME,
                          NUM,
                        )}
                      >
                        {t}
                      </td>
                      {days.map((d) => (
                        <td key={d} className={cx(CELL, today(d))}>
                          <DoseMark
                            m={mark(m.name, m.start, m.stopped?.at, d, t)}
                            label={`${m.name} ${d} ${t}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
              {c.asNeeded.length ? section("As needed") : null}
              {c.asNeeded.map((m) => (
                <tbody key={m.name} className="border-tk-line border-t">
                  <tr>
                    <th scope="row" className={DRUG}>
                      <span className="flex flex-col gap-0.5">
                        {nameLine(m.name, !!m.stopped, {})}
                        <span className="text-cap text-tk-ink-2">
                          {m.route} · {m.dose ?? "dose as prescribed"}
                        </span>
                        <span className="text-cap text-tk-ink-2">{m.why}</span>
                        <span className="text-cap text-tk-ink-3">{shortDr(m.by)}</span>
                        {stopCell(m.name, m.stopped)}
                      </span>
                    </th>
                    <td className={cx("text-cap text-tk-ink-3 px-2 align-middle", TIME)}>
                      When needed
                    </td>
                    {days.map((d) => {
                      const given = m.given.filter((g) => g.d === d);
                      return (
                        <td key={d} className={cx(CELL, "align-top", today(d))}>
                          {given.length ? (
                            <span className="flex flex-col gap-1">
                              {given.map((g) => (
                                <span
                                  key={g.t}
                                  className={cx(
                                    "bg-tk-sunk text-cap text-tk-ink-2 rounded-ctl flex flex-col px-1.5 py-1",
                                    NUM,
                                  )}
                                >
                                  <span className="text-tk-ink flex items-center gap-1 font-medium">
                                    <CheckIcon {...ICON} className="size-3.5" />
                                    <span className="font-tk-mono">{g.t}</span>
                                  </span>
                                  {nurseFirst(g.by)}
                                </span>
                              ))}
                            </span>
                          ) : (
                            <span className="sr-only">None given</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              ))}
            </table>
          </div>
        )}
        <div className="border-tk-line text-cap text-tk-ink-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2">
          <span className="flex items-center gap-1">
            <CheckIcon {...ICON} className="size-3.5" /> Given
          </span>
          <span>
            <span className="text-tk-ink font-semibold">Late</span> past its time
          </span>
          <span>
            <span className="text-tk-accent font-semibold">2nd check</span> waiting for a second
            nurse
          </span>
          {codes.map(([k, v]) => (
            <span key={k}>
              <span className="font-tk-mono text-tk-ink font-semibold">{k}</span> {v}
            </span>
          ))}
        </div>
      </Card>
      {stopper.dialog}
      <div className="grid gap-3 @5xl:grid-cols-2">
        <Card flush>
          <CardHead title="Once only" count={c.onceOnly.length || undefined} />
          {c.onceOnly.length ? (
            <SmallTable
              head={["Given at", "Medicine", "Prescribed by", "Given by"]}
              rows={c.onceOnly.map((m) => ({
                key: `${m.name}-${m.d}-${m.t}`,
                cells: [
                  `${m.d} ${m.t}`,
                  `${m.name} · ${m.route}`,
                  shortDr(m.by),
                  m.status === "given"
                    ? nurseFirst(m.givenBy)
                    : `${m.status} · ${nurseFirst(m.givenBy)}`,
                ],
              }))}
            />
          ) : (
            <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No once-only doses.</p>
          )}
        </Card>
        <Card flush>
          <CardHead title="IV fluids" count={p.ivFluids.length || undefined} />
          {p.ivFluids.length ? (
            <div className="flex flex-col">
              {p.ivFluids.map((f) => (
                <div key={f.fluid} className="border-tk-line border-b last:border-b-0">
                  <p className="m-0 flex flex-wrap items-baseline gap-x-2 px-3 pt-2">
                    <span className="text-ui text-tk-ink font-semibold">{f.fluid}</span>
                    <span className="text-cap text-tk-ink-2">
                      {f.how} · {f.over} · {f.bagMl} mL bags
                    </span>
                  </p>
                  <SmallTable
                    head={["Bag", "Up", "By", "Finished"]}
                    rows={f.bags.map((b, i) => ({
                      key: b.up,
                      cells: [
                        String(i + 1),
                        b.up,
                        nurseFirst(b.by),
                        b.done ?? <Tag state="live">Running</Tag>,
                      ],
                    }))}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No IV fluids running.</p>
          )}
        </Card>
        {p.glucose.length ? (
          <Card flush>
            <CardHead title="Blood sugar" count={p.glucose.length} aside="mmol/L · newest first" />
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {[...p.glucose].reverse().map((g) => {
                const st = glucoseStatus(g.value, g.kind);
                return (
                  <li
                    key={`${g.d}-${g.t}`}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5"
                  >
                    <span className={cx("text-ui text-tk-ink w-12 font-semibold", NUM)}>
                      {g.value.toFixed(1)}
                    </span>
                    <span className="text-cap text-tk-ink-2 min-w-32 flex-1">
                      {GLUCOSE_KINDS.find((k) => k.key === g.kind)?.label ?? g.kind} · {g.d} {g.t} ·{" "}
                      {nurseFirst(g.by)}
                    </span>
                    {st.key === "ok" ? (
                      <span className="text-cap text-tk-ink-3">{st.label}</span>
                    ) : (
                      <StatusTag tone={st.key === "low" ? "critical" : "caution"}>
                        {st.label}
                      </StatusTag>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

/* ─── Notes ─────────────────────────────────────────────────────────────────────────────────────────── */

type NoteFilter = "all" | "reviews" | "other";
const isReview = (kind: string) => /review|round|clerking/i.test(kind);

function Notes({ pid }: { pid: PatientId }) {
  const { s, hod, addNote, say } = useDesk();
  const p = patientOf(s, pid);
  const [filter, setFilter] = useState<NoteFilter>("all");
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<string>(NOTE_KINDS[0]!);
  const [chips, setChips] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const notes = [...p.notes]
    .reverse()
    .filter((n) => filter === "all" || (filter === "reviews") === isReview(n.kind));
  const close = () => {
    setOpen(false);
    setChips([]);
    setText("");
    setTried(false);
  };
  return (
    <Card flush>
      <CardHead title="Notes" count={notes.length} aside="Newest first">
        <span className="flex flex-wrap items-center gap-2">
          <Segments
            label="Which notes"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "reviews", label: "Reviews and rounds" },
              { value: "other", label: "Other" },
            ]}
          />
          <Button
            size="s"
            tone="primary"
            icon={<IC.note {...ICON} className={ic} />}
            disabledReason={hod ? HOD_WHY : undefined}
            onClick={() => setOpen(true)}
          >
            Write a note
          </Button>
        </span>
      </CardHead>
      {notes.length ? (
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {notes.map((n, i) => (
            <li key={`${n.at}-${i}`} className="flex flex-col gap-1 px-3 py-2.5">
              <span className="flex flex-wrap items-center gap-2">
                <Tag state="done">{n.kind}</Tag>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {n.at} · {DOCTORS[n.by].name}
                </span>
              </span>
              <p className="text-ui text-tk-ink m-0 whitespace-pre-line">{n.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-3">
          <EmptyState title="No notes of this kind" body="Choose All to see every note." />
        </div>
      )}
      <Dialog
        open={open}
        onClose={close}
        title={`Write a note · ${p.name}`}
        size="medium"
        actions={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                const body = [chips.join(". "), text.trim()].filter(Boolean).join(". ");
                if (!body) {
                  setTried(true);
                  return;
                }
                addNote(pid, kind, body);
                say("Note saved");
                close();
              }}
            >
              Save the note
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Kind">
            {(ids) => (
              <Select {...ids} value={kind} onChange={(e) => setKind(e.target.value)}>
                {NOTE_KINDS.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Tap any</span>
            <ChipGroup
              label="Quick phrases"
              value={chips}
              onChange={setChips}
              options={NOTE_CHIPS.map((c) => ({ value: c, label: c }))}
            />
          </div>
          <Field
            label="Note"
            error={tried && !text.trim() && !chips.length ? "Nothing written." : undefined}
          >
            {(ids) => (
              <Textarea {...ids} rows={4} value={text} onChange={(e) => setText(e.target.value)} />
            )}
          </Field>
        </div>
      </Dialog>
    </Card>
  );
}

/* ─── Access ────────────────────────────────────────────────────────────────────────────────────────── */

const ROLES = [
  { value: "view", label: "Can view" },
  { value: "edit", label: "Can edit" },
  { value: "consult", label: "Consulting" },
];

function Access({ pid }: { pid: PatientId }) {
  const { s, mut, say, hod } = useDesk();
  const p = patientOf(s, pid);
  const a = s.access[pid];
  const [pending, setPending] = useState<{ id: string; name: string }[]>([]);
  const staff = [
    ...Object.values(s.doctors).map((d) => ({ value: `d-${d.id}`, label: d.name, hint: d.role })),
    ...Object.values(NURSES).map((n) => ({ value: `n-${n.id}`, label: n.name, hint: n.role })),
  ];
  const free = staff.filter(
    (x) => !a.members.some((m) => m.id === x.value) && !pending.some((t) => t.id === x.value),
  );
  return (
    <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Card flush>
        <CardHead
          icon={<IC.restricted {...ICON} className={ic} />}
          title="Who can open this record"
          aside={p.name}
        />
        <div className="flex flex-col gap-2 p-3">
          <SwitchRow
            icon={<IC.staff {...ICON} className="size-4" />}
            title="Whole care team"
            note={
              a.team
                ? `Everyone working on ${WARD.name} can open this record`
                : "Only the people named below can open it"
            }
            checked={a.team}
            onChange={(on) => {
              if (hod) {
                say(HOD_WHY);
                return;
              }
              mut((d) => {
                d.access[pid].team = on;
              });
              say(
                on
                  ? `${p.name}: record open to the whole team`
                  : `${p.name}: record limited to named people`,
              );
            }}
          />
          <CopyLine
            text={`ward-3b/${p.bed.toLowerCase()}/${pid}`}
            label="Copy the record reference"
            onCopy={() => say("Copied the record reference")}
          />
          <Unfold open={!a.team}>
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-cap text-tk-ink-2 font-medium">Add people</span>
              <TokenInput
                label="Add people by name"
                placeholder="Type a name: Ivan, Dr Ochieng"
                tokens={pending}
                candidates={free}
                onAdd={(id) =>
                  setPending((x) => [...x, { id, name: staff.find((y) => y.value === id)!.label }])
                }
                onRemove={(id) => setPending((x) => x.filter((t) => t.id !== id))}
                words={{
                  remove: (n) => `Remove ${n}`,
                  unknown: (t) => `Nobody on the ward is called “${t}”.`,
                }}
                action={
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={pending.length ? undefined : "Type a name first"}
                    onClick={() => {
                      mut((d) => {
                        d.access[pid].members.push(
                          ...pending.map((t) => ({ id: t.id, name: t.name, role: "view" })),
                        );
                      });
                      say(`Added ${pending.map((t) => t.name).join(", ")}`);
                      setPending([]);
                    }}
                  >
                    Add
                  </Button>
                }
              />
              <AccessList
                title="Named people"
                members={a.members}
                roles={ROLES}
                onRole={(id, role) =>
                  mut((d) => {
                    d.access[pid].members.find((m) => m.id === id)!.role = role;
                  })
                }
                onRemove={(id) => {
                  mut((d) => {
                    d.access[pid].members = d.access[pid].members.filter((m) => m.id !== id);
                  });
                  say("Removed from the record");
                }}
                words={{
                  add: "Add",
                  none: "Nobody matches",
                  remove: (n) => `Remove ${n}`,
                  role: (n) => `Role for ${n}`,
                }}
              />
            </div>
          </Unfold>
        </div>
      </Card>
      <Card>
        <div className="flex flex-col gap-2">
          <span className="text-ui text-tk-ink font-semibold">How access works here</span>
          <p className="text-ui text-tk-ink-2 m-0">
            With the switch on, the ward team opens the record as usual. Turn it off for a record
            that needs more care; then only the people you name can open it, each with a role.
          </p>
          <Notice>
            Prototype: the list is kept on this page only, and every opening would be audited on the
            real desk.
          </Notice>
        </div>
      </Card>
    </div>
  );
}

/* ─── Order ─────────────────────────────────────────────────────────────────────────────────────────── */

const NO_CHANGE = "No change";
const tubeOf = (test: string) => SAMPLE_TUBES[test] ?? DEFAULT_TUBE;

function Ticks({
  title,
  note,
  options,
  value,
  onChange,
}: {
  title: string;
  note?: string;
  options: readonly string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-0 p-0">
      <legend className="text-cap text-tk-ink-2 p-0 pb-1 font-medium">
        {title}
        {note ? <span className="text-tk-ink-3 font-normal"> · {note}</span> : null}
      </legend>
      {options.map((o) => (
        <Checkbox
          key={o}
          label={o}
          checked={value.includes(o)}
          onChange={(e) =>
            onChange(e.target.checked ? [...value, o] : value.filter((x) => x !== o))
          }
        />
      ))}
    </fieldset>
  );
}

export function OrderDialog({
  pid,
  problem,
  onClose,
}: {
  pid: PatientId;
  problem?: number;
  onClose: () => void;
}) {
  const { s, mut, now } = useDesk();
  const p = patientOf(s, pid);
  const plan = s.plan[pid];
  const [tests, setTests] = useState<string[]>([]);
  const [imgs, setImgs] = useState<string[]>([]);
  const [nursing, setNursing] = useState<string[]>([]);
  const [obs, setObs] = useState(NO_CHANGE);
  const [pr, setPr] = useState(Math.min(problem ?? 0, Math.max(0, plan.length - 1)));
  const [phase, setPhase] = useState<"form" | "wait" | "done">("form");
  const [placed, setPlaced] = useState<{ what: string; goes: string }[]>([]);
  useEffect(() => {
    if (phase !== "wait") return;
    const t = setTimeout(() => setPhase("done"), 700);
    return () => clearTimeout(t);
  }, [phase]);
  const mark = Math.ceil((NOW.clockMin + 20) / 10) * 10;
  const dueAt = `${String(Math.floor(mark / 60)).padStart(2, "0")}:${String(mark % 60).padStart(2, "0")}`;
  const lines: { what: string; goes: string }[] = [
    ...tests.map((t) => ({ what: t, goes: `Sample to take by ${dueAt} · ${tubeOf(t)}` })),
    ...imgs.map((t) => ({ what: t, goes: "Imaging request · on the nurse’s plan" })),
    ...nursing.map((t) => ({ what: t, goes: "Nursing order · on the nurse’s plan" })),
    ...(obs === NO_CHANGE ? [] : [{ what: obs, goes: "Replaces the observation order" }]),
  ];
  const reset = () => {
    setTests([]);
    setImgs([]);
    setNursing([]);
    setObs(NO_CHANGE);
    setPhase("form");
  };
  const place = () => {
    setPlaced(lines);
    mut((d) => {
      for (const t of tests) draftLab(d, pid, t, tubeOf(t), pr, mark - NOW.clockMin);
      const target = d.plan[pid][pr];
      if (!target) return;
      const add = (o: Omit<OrderX, "id" | "added">) => {
        d.seq += 1;
        target.orders.push({ ...o, id: `${pid}-new-${d.seq}`, added: now });
      };
      for (const t of imgs) add({ kind: "img", text: t });
      for (const t of nursing) add({ kind: /oxygen/i.test(t) ? "o2" : "other", text: t });
      if (obs !== NO_CHANGE) {
        const hours = /hourly/.test(obs) ? Number(/(\d+)-hourly/.exec(obs)?.[1] ?? 1) : undefined;
        const old = d.plan[pid]
          .flatMap((x) => x.orders)
          .find((o) => o.kind === "obs" && !o.stopped && /^Vitals/.test(o.text));
        if (old && /^Vitals/.test(obs)) {
          old.text = obs;
          old.everyHours = hours;
          old.added = now;
          old.decision = "change";
        } else add({ kind: "obs", text: obs, everyHours: hours });
      }
    });
    setPhase("wait");
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Order · ${p.name}`}
      description={`${p.bed} · ${p.dx}`}
      size="wide"
      actions={
        phase === "form" ? (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              tone="primary"
              disabledReason={
                !plan.length
                  ? "Add a problem to the plan first"
                  : lines.length
                    ? undefined
                    : "Tick something to order"
              }
              onClick={place}
            >
              Place {lines.length > 1 ? `${lines.length} orders` : "order"}
            </Button>
          </>
        ) : undefined
      }
    >
      {phase === "form" ? (
        <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <Field label="For which problem">
              {(ids) => (
                <Select {...ids} value={pr} onChange={(e) => setPr(Number(e.target.value))}>
                  {plan.map((x, i) => (
                    <option key={x.name} value={i}>
                      {x.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="grid gap-4 @xl:grid-cols-2">
              <Ticks
                title="Tests"
                note="the nurse sees a sample to take"
                options={ORDER_CATALOGUE.test}
                value={tests}
                onChange={setTests}
              />
              <div className="flex flex-col gap-4">
                <Ticks
                  title="Imaging"
                  options={ORDER_CATALOGUE.img}
                  value={imgs}
                  onChange={setImgs}
                />
                <Ticks
                  title="Nursing"
                  options={ORDER_CATALOGUE.nurse}
                  value={nursing}
                  onChange={setNursing}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">Observations</span>
              <div className="flex flex-wrap gap-1.5">
                {[NO_CHANGE, ...ORDER_CATALOGUE.obs].map((o) => (
                  <Chip key={o} selected={obs === o} onClick={() => setObs(o)}>
                    {o}
                  </Chip>
                ))}
              </div>
            </div>
            <Notice>Medicines go through Prescribe.</Notice>
          </div>
          <aside className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-2 self-start border p-3">
            <span className="text-ui text-tk-ink font-semibold">
              {lines.length ? `${lines.length} to place` : "Nothing ticked yet"}
            </span>
            {lines.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {lines.map((l) => (
                  <li key={l.what} className="flex flex-col">
                    <span className="text-ui text-tk-ink">{l.what}</span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>{l.goes}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-cap text-tk-ink-3">
                Tick a test, a scan or a nursing order. This panel shows where each one goes.
              </span>
            )}
            {lines.length && plan[pr] ? (
              <KeyValueGrid
                items={[
                  { label: "Problem", value: plan[pr]!.name },
                  { label: "Nurse", value: nurseFirst(p.nurse) },
                ]}
              />
            ) : null}
          </aside>
        </div>
      ) : phase === "wait" ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <Loading>Sending to the nurse’s plan</Loading>
          <div className="w-full">
            <Skeleton lines={4} label="Sending the order" />
          </div>
        </div>
      ) : (
        <Outcome
          title={placed.length > 1 ? "Orders placed" : "Order placed"}
          note={`${p.name} · ${now} · on the nurse’s plan now`}
          figure={placed.length > 1 ? `${placed.length} orders` : placed[0]?.what}
          actions={
            <>
              <Button onClick={reset}>Order another</Button>
              <Button tone="primary" onClick={onClose}>
                Back to the patient
              </Button>
            </>
          }
        >
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-left">
            {placed.map((l) => (
              <li key={l.what} className="flex flex-col">
                <span className="text-ui text-tk-ink">{l.what}</span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>{l.goes}</span>
              </li>
            ))}
          </ul>
        </Outcome>
      )}
    </Dialog>
  );
}

/* ─── Daily review ──────────────────────────────────────────────────────────────────────────────────── */

type Ans = "" | "no" | "yes";
interface Draft {
  step: number;
  visited: number[];
  noNew: boolean;
  concerns: string[];
  words: string;
  systems: Record<string, Ans>;
  history: Partial<History>;
  editing: (keyof History)[];
  general: string[];
  exam: string;
  course: string;
  dx: "keep" | "final" | "change";
  newDx: string;
  excluded: Record<string, string | undefined>;
  addDiff: string;
  overall: string[];
  extra: string;
}
const blank = (): Draft => ({
  step: 0,
  visited: [0],
  noNew: false,
  concerns: [],
  words: "",
  systems: {},
  history: {},
  editing: [],
  general: [],
  exam: "",
  course: "",
  dx: "keep",
  newDx: "",
  excluded: {},
  addDiff: "",
  overall: [REVIEW_DESK.overallPlan[0]],
  extra: "",
});
/** Drafts outlive the dialog, so ordering or prescribing mid-review loses nothing. */
const DRAFTS = new Map<PatientId, Draft>();

export function ReviewDialog({ pid, onClose }: { pid: PatientId; onClose: () => void }) {
  const { s, mut, me, now, say } = useDesk();
  const p = patientOf(s, pid);
  const e = s.encounters[pid];
  const [d, setD] = useState<Draft>(() => DRAFTS.get(pid) ?? blank());
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    if (!signed) DRAFTS.set(pid, d);
  }, [d, pid, signed]);
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const go = (i: number) =>
    setD((x) => ({
      ...x,
      step: i,
      visited: x.visited.includes(i) ? x.visited : [...x.visited, i],
    }));

  const answered = REVIEW_DESK.systems.filter((x) => d.systems[x]);
  const updated = HISTORY_FIELDS.filter(
    (f) => d.history[f.key] != null && d.history[f.key] !== HISTORIES[pid][f.key],
  );
  const openDiffs = e.differentials.filter((x) => x.state === "open");
  const done = [
    d.noNew || !!d.concerns.length || !!d.words.trim(),
    !!answered.length,
    d.visited.includes(2),
    !!d.general.length || !!d.exam.trim(),
    !!d.course && (d.dx !== "change" || !!d.newDx.trim()),
    d.visited.includes(5),
  ];
  const status = [
    done[0] ? "Done" : "To do",
    answered.length ? `${answered.length} answered` : "To do",
    updated.length ? `${updated.length} updated` : done[2] ? "Carried" : "To do",
    done[3] ? "Done" : "To do · vitals in",
    done[4] ? "Done" : "To do",
    done[5] ? "Done" : "To do",
  ];
  const nDone = done.filter(Boolean).length;
  const last = p.vitals[p.vitals.length - 1];
  const n = scoreOf(p);

  const stopped = s.plan[pid].flatMap((x) => x.orders).filter((o) => o.stopped?.at === now);
  const added = s.plan[pid].flatMap((x) => x.orders).filter((o) => o.added === now);
  const paras: { label: string; text: string; step: number }[] = [
    {
      label: "Patient",
      step: -1,
      text: `${p.name}, ${p.who}. Day ${p.day} on ${WARD.name}. ${e.diagnosis} (${e.status.toLowerCase()}).`,
    },
    {
      label: "Concerns",
      step: 0,
      text:
        [
          d.noNew ? "No new concerns" : d.concerns.join(", "),
          d.words.trim() ? `In the patient’s words: “${d.words.trim()}”` : "",
        ]
          .filter(Boolean)
          .join(". ") || "Not asked yet",
    },
    {
      label: "Systems review",
      step: 1,
      text: answered.length
        ? [
            answered.filter((x) => d.systems[x] === "yes").length
              ? `Yes: ${answered.filter((x) => d.systems[x] === "yes").join(", ")}`
              : "",
            answered.filter((x) => d.systems[x] === "no").length
              ? `No: ${answered.filter((x) => d.systems[x] === "no").join(", ")}`
              : "",
          ]
            .filter(Boolean)
            .join(". ")
        : "Not asked yet",
    },
    {
      label: "History",
      step: 2,
      text: updated.length
        ? updated.map((f) => `${f.label} updated: ${d.history[f.key]}`).join(". ")
        : "As at admission",
    },
    {
      label: "Examination",
      step: 3,
      text:
        [
          last
            ? `NEWS2 ${n.score} at ${last.t}: breathing ${last.rr}, SpO₂ ${last.spo2}%${last.o2 ? " on oxygen" : ""}, BP ${last.sbp}/${last.dbp}, pulse ${last.hr}, temperature ${last.temp.toFixed(1)}`
            : "",
          d.general.join(", "),
          d.exam.trim(),
        ]
          .filter(Boolean)
          .join(". ") || "Not examined yet",
    },
    {
      label: "Impression",
      step: 4,
      text:
        [
          d.course,
          d.dx === "final"
            ? `${e.diagnosis} confirmed as the final diagnosis`
            : d.dx === "change" && d.newDx.trim()
              ? `Diagnosis changed to ${d.newDx.trim()}`
              : `Diagnosis unchanged: ${e.diagnosis}`,
          ...openDiffs
            .filter((x) => d.excluded[x.name] !== undefined)
            .map(
              (x) => `${x.name} excluded${d.excluded[x.name] ? ` (${d.excluded[x.name]})` : ""}`,
            ),
          d.addDiff.trim() ? `New differential: ${d.addDiff.trim()}` : "",
        ]
          .filter(Boolean)
          .join(". ") || "Not recorded yet",
    },
    {
      label: "Plan",
      step: 5,
      text: [
        d.overall.join(", "),
        added.length ? `Added: ${added.map((o) => o.text).join(", ")}` : "",
        stopped.length ? `Stopped: ${stopped.map((o) => o.text).join(", ")}` : "",
        d.extra.trim(),
      ]
        .filter(Boolean)
        .join(". "),
    },
  ];

  const sign = () => {
    const text = paras.map((x) => `${x.label}: ${x.text}`).join("\n");
    mut((dr) => {
      draftNote(dr, pid, me.id, "Ward review", text);
      dr.reviewed[pid] = { at: now, by: me.id };
      const en = dr.encounters[pid];
      if (d.dx === "final") en.status = "Final";
      if (d.dx === "change" && d.newDx.trim()) {
        en.diagnosis = d.newDx.trim();
        en.status = "Working";
      }
      for (const x of en.differentials)
        if (x.state === "open" && d.excluded[x.name] !== undefined) x.state = "excluded";
      if (d.addDiff.trim()) en.differentials.push({ name: d.addDiff.trim(), state: "open" });
    });
    DRAFTS.delete(pid);
    setSigned(true);
    say(`Review signed · now in ${firstName(p)}’s Notes`);
  };

  const label = (t: string, sub?: string): ReactNode => (
    <span className="flex flex-col">
      <span className="text-cap text-tk-ink-2 font-medium">{t}</span>
      {sub ? <span className="text-cap text-tk-ink-3">{sub}</span> : null}
    </span>
  );
  const step = REVIEW_DESK.steps[d.step]!;
  const body = () => {
    switch (d.step) {
      case 0:
        return (
          <>
            <Checkbox
              label="No new concerns"
              checked={d.noNew}
              onChange={(ev) =>
                set({ noNew: ev.target.checked, concerns: ev.target.checked ? [] : d.concerns })
              }
            />
            <ChipGroup
              label="Concerns"
              value={d.concerns}
              onChange={(v) => set({ concerns: v, noNew: v.length ? false : d.noNew })}
              options={REVIEW_DESK.concerns.map((c) => ({ value: c, label: c }))}
            />
            <Block title="From the nurses">
              <p className="text-ui text-tk-ink m-0">{NURSE_SAYS[pid]}</p>
              {openCalls(s)
                .filter((c) => c.patient === pid)
                .map((c) => (
                  <p key={c.id} className="text-cap text-tk-ink-2 m-0">
                    Call from {callFrom(c)}: {c.why}
                  </p>
                ))}
            </Block>
            <Field label="In the patient’s words" optional>
              {(ids) => (
                <Textarea
                  {...ids}
                  rows={2}
                  value={d.words}
                  onChange={(ev) => set({ words: ev.target.value })}
                />
              )}
            </Field>
          </>
        );
      case 1:
        return (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {REVIEW_DESK.systems.map((x) => (
              <li key={x} className="flex flex-wrap items-center gap-2 py-1.5">
                <span className="text-ui text-tk-ink min-w-40 flex-1">{x}</span>
                <Segments
                  label={x}
                  value={d.systems[x] ?? ""}
                  onChange={(v: Ans) => set({ systems: { ...d.systems, [x]: v } })}
                  options={[
                    { value: "", label: "Not asked" },
                    { value: "no", label: "No" },
                    { value: "yes", label: "Yes" },
                  ]}
                />
              </li>
            ))}
          </ul>
        );
      case 2:
        return (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {HISTORY_FIELDS.map((f) => {
              const editing = d.editing.includes(f.key);
              return (
                <li key={f.key} className="flex flex-col gap-1.5 py-2">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-cap text-tk-ink-2 font-medium">{f.label}</span>
                    <Tag state={f.stable ? "done" : "todo"}>
                      {f.stable ? "From admission" : "May change"}
                    </Tag>
                    {editing ? null : (
                      <span className="ml-auto">
                        <Button
                          size="s"
                          tone="ghost"
                          onClick={() => set({ editing: [...d.editing, f.key] })}
                        >
                          Update
                        </Button>
                      </span>
                    )}
                  </span>
                  {editing ? (
                    <Input
                      aria-label={f.label}
                      value={d.history[f.key] ?? HISTORIES[pid][f.key]}
                      onChange={(ev) =>
                        set({ history: { ...d.history, [f.key]: ev.target.value } })
                      }
                    />
                  ) : (
                    <span className="text-ui text-tk-ink">{HISTORIES[pid][f.key]}</span>
                  )}
                </li>
              );
            })}
          </ul>
        );
      case 3:
        return (
          <>
            <Block title="Today’s vitals">
              <VitalChips pid={pid} />
            </Block>
            <div className="flex flex-col gap-1">
              {label("General")}
              <ChipGroup
                label="General examination"
                value={d.general}
                onChange={(v) => set({ general: v })}
                options={REVIEW_DESK.general.map((c) => ({ value: c, label: c }))}
              />
            </div>
            <Field label="Systems examination" optional>
              {(ids) => (
                <Textarea
                  {...ids}
                  rows={3}
                  value={d.exam}
                  onChange={(ev) => set({ exam: ev.target.value })}
                />
              )}
            </Field>
          </>
        );
      case 4:
        return (
          <>
            <div className="flex flex-col gap-1">
              {label("Course")}
              <div className="flex flex-wrap gap-1.5">
                {REVIEW_DESK.course.map((c) => (
                  <Chip key={c} selected={d.course === c} onClick={() => set({ course: c })}>
                    {c}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              {label("Diagnosis", e.diagnosis)}
              <Segments
                label="Diagnosis today"
                value={d.dx}
                onChange={(v) => set({ dx: v })}
                options={[
                  { value: "keep", label: "Keep" },
                  { value: "final", label: "Confirm as final" },
                  { value: "change", label: "Change it" },
                ]}
              />
              {d.dx === "change" ? (
                <Field label="New diagnosis">
                  {(ids) => (
                    <Input
                      {...ids}
                      value={d.newDx}
                      onChange={(ev) => set({ newDx: ev.target.value })}
                    />
                  )}
                </Field>
              ) : null}
            </div>
            {openDiffs.length ? (
              <div className="flex flex-col gap-1.5">
                {label("Open differentials")}
                {openDiffs.map((x) => {
                  const out = d.excluded[x.name] !== undefined;
                  return (
                    <div key={x.name} className="flex flex-wrap items-center gap-2">
                      <span className="text-ui text-tk-ink min-w-40 flex-1">{x.name}</span>
                      <Segments
                        label={x.name}
                        value={out ? "out" : "open"}
                        onChange={(v) =>
                          set({
                            excluded: { ...d.excluded, [x.name]: v === "out" ? "" : undefined },
                          })
                        }
                        options={[
                          { value: "open", label: "Keep open" },
                          { value: "out", label: "Exclude" },
                        ]}
                      />
                      {out ? (
                        <Input
                          aria-label={`Why ${x.name} is excluded`}
                          placeholder="Why"
                          value={d.excluded[x.name] ?? ""}
                          onChange={(ev) =>
                            set({ excluded: { ...d.excluded, [x.name]: ev.target.value } })
                          }
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
            <Field label="Add a differential" optional>
              {(ids) => (
                <Input
                  {...ids}
                  value={d.addDiff}
                  onChange={(ev) => set({ addDiff: ev.target.value })}
                />
              )}
            </Field>
          </>
        );
      default:
        return (
          <>
            <PlanByProblem pid={pid} />
            <Notice>
              Order decisions apply as you make them. Adding an order or changing a medicine opens
              its own dialog; this review is kept as a draft and reopens where you left it.
            </Notice>
            <div className="flex flex-col gap-1">
              {label("Overall")}
              <ChipGroup
                label="Overall plan"
                value={d.overall}
                onChange={(v) => set({ overall: v })}
                options={REVIEW_DESK.overallPlan.map((c) => ({ value: c, label: c }))}
              />
            </div>
            <Field label="Anything else" optional>
              {(ids) => (
                <Textarea
                  {...ids}
                  rows={2}
                  value={d.extra}
                  onChange={(ev) => set({ extra: ev.target.value })}
                />
              )}
            </Field>
          </>
        );
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Daily review · ${p.name}`}
      description={`${p.bed} · day ${p.day} · ${nDone} of 6 done`}
      size="wide"
      actions={
        signed ? undefined : (
          <>
            <Button onClick={onClose}>Close · keep the draft</Button>
            {d.step > 0 ? <Button onClick={() => go(d.step - 1)}>Back</Button> : null}
            {d.step < 5 ? (
              <Button tone={nDone === 6 ? "secondary" : "primary"} onClick={() => go(d.step + 1)}>
                Next · {REVIEW_DESK.steps[d.step + 1]!.name}
              </Button>
            ) : null}
            {d.step === 5 || nDone === 6 ? (
              <Button
                tone="primary"
                icon={<IC.signature {...ICON} className={ic} />}
                disabledReason={
                  nDone === 6
                    ? undefined
                    : `Still to do: ${REVIEW_DESK.steps
                        .filter((_, i) => !done[i])
                        .map((x) => x.name)
                        .join(", ")}`
                }
                onClick={sign}
              >
                Sign the review note
              </Button>
            ) : null}
          </>
        )
      }
    >
      {signed ? (
        <Outcome
          title="Review signed"
          note={`${p.name} · ${now} · ${me.name}`}
          figure="Ward review"
          actions={
            <Button tone="primary" onClick={onClose}>
              Back to the patient
            </Button>
          }
        >
          <p className="text-ui text-tk-ink-2 m-0 text-left whitespace-pre-line">
            {paras.map((x) => `${x.label}: ${x.text}`).join("\n")}
          </p>
        </Outcome>
      ) : (
        <div className="flex flex-col gap-3">
          <Stepper
            label="Review steps"
            onGo={(id) => go(Number(id))}
            steps={REVIEW_DESK.steps.map((x, i) => ({
              id: `${i}`,
              label: x.name,
              state: i === d.step ? "current" : done[i] ? "done" : "todo",
              note: status[i],
            }))}
          />
          <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-col">
                <span className="text-title text-tk-ink font-semibold">{step.name}</span>
                <span className="text-cap text-tk-ink-3">{step.about}</span>
              </div>
              {body()}
            </div>
            <aside className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-2 self-start border p-3">
              <span className="text-ui text-tk-ink font-semibold">Note · written as you go</span>
              {paras.map((x) => (
                <p key={x.label} className="text-cap text-tk-ink-2 m-0">
                  <span
                    className={cx(
                      "text-tk-ink",
                      x.step === d.step
                        ? "font-semibold underline underline-offset-2"
                        : "font-medium",
                    )}
                  >
                    {x.label}
                    {x.step === d.step ? " (this step)" : ""}
                  </span>
                  {": "}
                  {x.text}
                </p>
              ))}
            </aside>
          </div>
        </div>
      )}
    </Dialog>
  );
}
