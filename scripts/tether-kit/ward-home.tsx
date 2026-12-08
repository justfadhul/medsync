/**
 * The ward home and the ward round. Home is one list of patients (rows, sheet or cards), one inbox of what
 * needs this doctor, and the bed plan. The round is a list beside one round card.
 */
import type { Patient, PatientId } from "./ward-data";
import type { WardState } from "./ward-store";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns3Icon,
  FilterIcon,
  LayoutGridIcon,
  ListIcon,
  Rows3Icon,
} from "lucide-react";

import {
  Avatar,
  AvatarStack,
  Button,
  Card,
  CardHead,
  CheckList,
  Chip,
  ChipGroup,
  cx,
  EmptyState,
  EntityChip,
  HEALTH_FILL,
  IC,
  ICON,
  IconButton,
  Meta,
  MorphCard,
  NUM,
  PageHeader,
  PatientRow,
  Popover,
  ProgressRing,
  SheetTable,
  Stage,
  Stat,
  StatRow,
  StatusTabs,
  StatusTag,
  Tag,
  ViewToggle,
  WorkList,
  WorkRow,
} from "@/components/tether-kit";
import {
  BED_STATE_LABEL,
  BED_STATES,
  DISCHARGE_STATE_LABEL,
  DOCTORS,
  GRADE_LABEL,
  JOB_CHIPS,
  NOTE_CHIPS,
  NOW,
  NURSE_SAYS,
  NURSES,
  PENDING_LABEL,
  toHm,
  URGENCY_LABEL,
  URGENCY_ORDER,
  WARD,
  WARD_PLAN,
} from "./ward-data";
import { Block, PatientSummary, PlanByProblem, Score } from "./ward-parts";
import { pageIcon } from "./ward-place";
import {
  callFrom,
  dischargeOf,
  draftNote,
  firstName,
  nurseFirst,
  onCall,
  openCalls,
  orderTag,
  patientOf,
  pendingLabs,
  planProgress,
  rotaNeedsMe,
  roundState,
  roundWords,
  scoreOf,
  seniorsAbove,
  shortDr,
  sickest,
  unseenLabs,
  useDesk,
  vitalsNext,
  waited,
} from "./ward-store";

const ic = "size-3.5";
/** The patient the round page should open on, set by "Round card" buttons elsewhere. */
let roundPick: PatientId | null = null;
function setRoundPick(pid: PatientId | null) {
  roundPick = pid;
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((x) => x[0])
    .join("");
const nextDose = (p: Patient): string => {
  const due = p.dueMeds
    .filter((m) => m.status === "due")
    .sort((a, b) => a.time.localeCompare(b.time))[0];
  return due ? `${due.time} · ${due.name}` : "None due";
};
/** What has happened for this patient today, as steps a card can show. */
function daySteps(s: WardState, p: Patient) {
  const unseen = unseenLabs(p).length;
  const jobs = s.jobs.filter((j) => j.patient === p.id && !j.done).length;
  const v = vitalsNext(p);
  return [
    {
      key: "round",
      label: "Seen on the ward round",
      done: !!s.round.seen[p.id],
      note: s.round.seen[p.id] ?? (s.round.now === p.id ? "now" : undefined),
    },
    {
      key: "review",
      label: "Daily review signed",
      done: !!s.reviewed[p.id],
      note: s.reviewed[p.id]?.at,
    },
    {
      key: "results",
      label: "Abnormal results seen",
      done: !unseen,
      note: unseen ? `${unseen} to see` : undefined,
    },
    { key: "vitals", label: "Vitals on time", done: !v.overdue, note: `next ${v.words}` },
    { key: "jobs", label: "Jobs done", done: !jobs, note: jobs ? `${jobs} open` : undefined },
  ];
}
const ROUND_TAG = { seen: "done", now: "live", todo: "todo" } as const;

/* ─── Home ──────────────────────────────────────────────────────────────────────────────────────────── */

type Tab = "all" | "todo" | "seen" | "leaving";
type View = "rows" | "sheet" | "cards";

export function HomePage() {
  const d = useDesk();
  const { s, me, senior, hod, mut, say, go, openChart, ask } = d;
  const [tab, setTab] = useState<Tab>("all");
  const [view, setView] = useState<View>("rows");
  const [filters, setFilters] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<PatientId | null>(null);
  const [cell, setCell] = useState<{ row: string; col: string } | null>(null);
  const [bed, setBed] = useState<PatientId | null>(null);

  const all = sickest(s);
  const calling = (p: Patient) => openCalls(s).some((c) => c.patient === p.id);
  const inTab = (p: Patient, t: Tab) =>
    t === "all"
      ? true
      : t === "todo"
        ? !s.round.seen[p.id]
        : t === "seen"
          ? !!s.round.seen[p.id]
          : !!dischargeOf(s, p.id);
  const shown = all.filter(
    (p) =>
      inTab(p, tab) &&
      (!filters.includes("score") || scoreOf(p).score >= 5) &&
      (!filters.includes("calling") || calling(p)) &&
      (!filters.includes("results") || unseenLabs(p).length > 0) &&
      (!filters.includes("jobs") || s.jobs.some((j) => j.patient === p.id && !j.done)),
  );
  const emergencies = all.filter((p) => scoreOf(p).score >= 7);
  const myCalls = openCalls(s, me.id).sort(
    (a, b) =>
      URGENCY_ORDER.indexOf(a.urgency) - URGENCY_ORDER.indexOf(b.urgency) || a.atMin - b.atMin,
  );
  const unseen = s.patients.flatMap((p) => unseenLabs(p).map((l) => ({ p, l })));
  const seenCount = Object.keys(s.round.seen).length;
  const oc = onCall(s);
  const above = seniorsAbove(s, me);
  const toRound = (pid: PatientId) => {
    setRoundPick(pid);
    go("round");
  };

  const tags = (p: Patient) => {
    const call = openCalls(s).find((c) => c.patient === p.id);
    const dis = dischargeOf(s, p.id);
    return (
      <>
        <Tag state={ROUND_TAG[roundState(s, p.id)]}>
          {roundState(s, p.id) === "seen"
            ? `Seen ${s.round.seen[p.id]}`
            : roundState(s, p.id) === "now"
              ? "Now"
              : "To see"}
        </Tag>
        {call ? (
          <Tag state="doing" icon={<IC.time {...ICON} className="size-3" />}>
            {call.fromDoctor ? "Called up" : "Nurse calling"} · {waited(call)} min
          </Tag>
        ) : null}
        {dis ? (
          <Tag state={dis.state === "signed" ? "done" : "doing"}>
            {DISCHARGE_STATE_LABEL[dis.state]}
          </Tag>
        ) : null}
      </>
    );
  };
  const detail = (p: Patient) => {
    const pend = pendingLabs(p);
    return (
      <div className="grid gap-4 p-3 @3xl:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col gap-3">
          <Block title="The nurse says">
            <p className="text-ui text-tk-ink m-0">{NURSE_SAYS[p.id]}</p>
            <span className="text-cap text-tk-ink-3">
              {NURSES[p.nurse].name} · next vitals {vitalsNext(p).words}
            </span>
          </Block>
          <Block title="Waiting on">
            {pend.length ? (
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {pend.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-ui text-tk-ink">{l.test}</span>
                    <Tag state="todo">{PENDING_LABEL[l.state as "take" | "taken" | "sent"]}</Tag>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-cap text-tk-ink-3">No tests pending</span>
            )}
          </Block>
          <span className="flex flex-wrap gap-1.5">
            <Button size="s" tone="primary" onClick={() => openChart(p.id)}>
              Open chart
            </Button>
            <Button size="s" onClick={() => toRound(p.id)}>
              Round card
            </Button>
            <Button
              size="s"
              disabledReason={hod ? "The ward team places orders" : undefined}
              onClick={() => ask({ kind: "order", pid: p.id })}
            >
              Order
            </Button>
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {s.plan[p.id].map((pr) => {
            const live = pr.orders.filter((o) => !o.stopped);
            const done = live.filter((o) => orderTag(p, o).counts).length;
            return (
              <div key={pr.name} className="rounded-card border-tk-line bg-tk-surface border">
                <div className="flex items-center gap-2 px-3 py-2">
                  <span className="text-ui text-tk-ink min-w-0 flex-1 font-semibold">
                    {pr.name}
                  </span>
                  <ProgressRing
                    done={done}
                    total={live.length}
                    label={`${done} of ${live.length} orders done or running`}
                  />
                </div>
                <ul className="border-tk-line divide-tk-line m-0 list-none divide-y border-t p-0">
                  {live.map((o) => {
                    const t = orderTag(p, o);
                    return (
                      <li key={o.id} className="flex flex-wrap items-center gap-2 px-3 py-1.5">
                        <span className="text-cap text-tk-ink-2 min-w-40 flex-1">{o.text}</span>
                        <Tag state={t.state}>{t.words}</Tag>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  /* One inbox: calls, then results, then signatures, then the rest. */
  const needs: { key: string; group: string; title: ReactNode; sub: string; act: ReactNode }[] = [];
  for (const c of myCalls) {
    const p = patientOf(s, c.patient);
    needs.push({
      key: c.id,
      group: c.fromDoctor ? "Called up to you" : "Nurse calling",
      title: `${p.bed} ${p.name}`,
      sub:
        c.state === "going"
          ? `${c.why} · told ${callFrom(c)}: ${c.eta}`
          : `${URGENCY_LABEL[c.urgency]} · ${callFrom(c)}, ${waited(c)} min ago · ${c.why}`,
      act:
        c.state === "open" ? (
          <Button size="s" tone="primary" onClick={() => d.answerCall(c.id, "coming now")}>
            Coming
          </Button>
        ) : (
          <Button size="s" onClick={() => d.finishCall(c.id)}>
            Seen
          </Button>
        ),
    });
  }
  for (const { p, l } of unseen)
    needs.push({
      key: l.id + p.id,
      group: "Result to see",
      title: `${l.test} · ${p.bed} ${firstName(p)}`,
      sub: `${l.result ?? "Result out"} · back ${l.back ?? ""}`,
      act: (
        <Button size="s" onClick={() => ask({ kind: "seen", pid: p.id, lab: l.id })}>
          See
        </Button>
      ),
    });
  for (const r of s.rxWaiting.filter((x) => !x.countersigned)) {
    const p = patientOf(s, r.patient);
    needs.push({
      key: `rx-${r.patient}-${r.name}`,
      group: "Countersign",
      title: `${r.name} · ${p.bed} ${firstName(p)}`,
      sub: `Prescribed by ${shortDr(r.by)} at ${r.at}`,
      act: (
        <Button
          size="s"
          disabledReason={senior ? undefined : "A senior countersigns"}
          onClick={() => d.countersign(r.patient, r.name)}
        >
          Sign
        </Button>
      ),
    });
  }
  for (const x of s.discharges.filter((y) => y.state === "waiting")) {
    const p = patientOf(s, x.patient);
    needs.push({
      key: `dis-${x.patient}`,
      group: "Discharge to sign",
      title: `${p.bed} ${p.name}`,
      sub: `Started by ${shortDr(x.by)} at ${x.at}`,
      act: (
        <Button size="s" onClick={() => ask({ kind: "discharge", pid: x.patient })}>
          Open
        </Button>
      ),
    });
  }
  for (const r of s.consults)
    if (r.dir === "in" && r.state === "New")
      needs.push({
        key: r.id,
        group: "Consult asked of your team",
        title: `${r.name} · ${r.where}`,
        sub: `${r.urgency} · ${r.question}`,
        act: (
          <Button size="s" onClick={() => go("consults")}>
            Answer
          </Button>
        ),
      });
  for (const j of s.jobs.filter((x) => x.who === me.id && !x.done)) {
    const p = patientOf(s, j.patient);
    needs.push({
      key: j.id,
      group: "Your job",
      title: j.text,
      sub: `${p.bed} ${p.name} · from the ${j.from}`,
      act: (
        <Button size="s" onClick={() => d.toggleJob(j.id)}>
          Done
        </Button>
      ),
    });
  }
  if (s.handover.sent && !s.handover.accepted && oc.id === me.id)
    needs.push({
      key: "handover",
      group: "Handover",
      title: "The ward team sent the handover",
      sub: `Sent ${s.handover.sent} · you hold the ward from 17:00`,
      act: (
        <Button
          size="s"
          tone="primary"
          onClick={() => {
            mut((x) => {
              x.handover.accepted = NOW.time;
            });
            say("Handover accepted");
          }}
        >
          Accept
        </Button>
      ),
    });
  const rota = rotaNeedsMe(s, me);
  if (rota)
    needs.push({
      key: "rota",
      group: "Rota",
      title: `${rota} rota ${rota === 1 ? "request waits" : "requests wait"} for you`,
      sub: "Swaps to accept or approve, leave to approve",
      act: (
        <Button size="s" onClick={() => go("rota")}>
          Open
        </Button>
      ),
    });

  const onDuty = Object.values(s.doctors).filter((x) => x.week[0] === "R" || x.week[0] === "OC");
  const picked = bed ? patientOf(s, bed) : null;

  return (
    <>
      <PageHeader
        icon={pageIcon("home", "m")}
        title={WARD.name}
        context={`${NOW.label} · ${GRADE_LABEL[me.grade]} · patients sickest first`}
      >
        <StaffStack />
      </PageHeader>

      {emergencies.length ? (
        <Card flush>
          <CardHead
            icon={<IC.resus {...ICON} className={ic} />}
            title="Needs emergency review"
            count={emergencies.length}
            aside="Every patient scoring 7 or more"
          />
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {emergencies.map((p) => (
              <li
                key={p.id}
                className={cx(
                  "flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2",
                  HEALTH_FILL.critical,
                )}
              >
                <StatusTag tone="critical">Emergency review</StatusTag>
                <span className="flex min-w-48 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-semibold">
                    {p.bed} · {p.name}
                  </span>
                  <span className="text-cap">
                    {p.dx} · vitals {toHm(p.lastVitalsMin)}, next {vitalsNext(p).words}
                  </span>
                </span>
                <Score pid={p.id} word={false} />
                <span className="flex flex-wrap gap-1.5">
                  <Button size="s" tone="primary" onClick={() => openChart(p.id)}>
                    Open chart
                  </Button>
                  <Button
                    size="s"
                    disabledReason={above.length ? undefined : "Nobody above you is on duty"}
                    onClick={() => ask({ kind: "callup", pid: p.id })}
                  >
                    Call up
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <StatRow>
        <Stat label="Patients" value={s.patients.length} note={`${WARD.name} · ${WARD.kind}`} />
        <Stat
          label="Calls to you"
          value={myCalls.length}
          note={myCalls[0] ? URGENCY_LABEL[myCalls[0].urgency] : "None open"}
        />
        <Stat label="Results to see" value={unseen.length} note="Back and outside the range" />
        <Stat
          label="Seen on the round"
          value={`${seenCount}/${s.patients.length}`}
          note={`Led by ${shortDr(s.round.by)} from ${s.round.started}`}
        />
      </StatRow>

      <div className="grid items-start gap-3 @5xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusTabs
              label="Patients by round state"
              value={tab}
              onChange={setTab}
              tabs={(
                [
                  ["all", "All"],
                  ["todo", "To see"],
                  ["seen", "Seen"],
                  ["leaving", "Leaving"],
                ] as [Tab, string][]
              ).map(([value, label]) => ({
                value,
                label,
                count: all.filter((p) => inTab(p, value)).length,
              }))}
            />
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <ViewToggle
                label="View"
                value={view}
                onChange={setView}
                options={[
                  { value: "rows", label: "Rows", icon: <Rows3Icon {...ICON} className={ic} /> },
                  {
                    value: "sheet",
                    label: "Sheet",
                    icon: <Columns3Icon {...ICON} className={ic} />,
                  },
                  {
                    value: "cards",
                    label: "Cards",
                    icon: <LayoutGridIcon {...ICON} className={ic} />,
                  },
                ]}
              />
              <Popover
                label="Filters"
                align="end"
                trigger={(t) => (
                  <Button {...t} icon={<FilterIcon {...ICON} className={ic} />}>
                    Filters{filters.length ? ` · ${filters.length}` : ""}
                  </Button>
                )}
              >
                {() => (
                  <div className="flex w-64 flex-col gap-2">
                    <ChipGroup
                      label="Filters"
                      value={filters}
                      onChange={setFilters}
                      options={[
                        { value: "score", label: "Score 5 or more" },
                        { value: "calling", label: "Open call" },
                        { value: "results", label: "Results to see" },
                        { value: "jobs", label: "Jobs open" },
                      ]}
                    />
                    <div>
                      <Button
                        size="s"
                        tone="ghost"
                        disabledReason={filters.length ? undefined : "No filter is on"}
                        onClick={() => setFilters([])}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                )}
              </Popover>
            </span>
          </div>

          <Card flush>
            <CardHead
              icon={<ListIcon {...ICON} className={ic} />}
              title="Patients"
              count={shown.length}
              aside={
                view === "rows"
                  ? "Open a row with the arrow to see its orders and progress"
                  : view === "sheet"
                    ? "Press a cell to select it; press it again to open the chart"
                    : "Rest on a card, or press it, to unfold today’s steps"
              }
            />
            {!shown.length ? (
              <div className="p-3">
                <EmptyState
                  title="No patient matches"
                  body="Change the tab or clear the filters."
                  action={
                    filters.length ? (
                      <Button onClick={() => setFilters([])}>Clear filters</Button>
                    ) : undefined
                  }
                />
              </div>
            ) : view === "rows" ? (
              <WorkList label="Patients" columns={8}>
                {shown.map((p) => {
                  const isOpen = expanded === p.id;
                  const pr = planProgress(s, p);
                  const un = unseenLabs(p).length;
                  const jobs = s.jobs.filter((j) => j.patient === p.id && !j.done).length;
                  const v = vitalsNext(p);
                  return (
                    <WorkRow
                      key={p.id}
                      open={isOpen}
                      detail={detail(p)}
                      current={s.round.now === p.id}
                    >
                      <span className="flex min-w-60 flex-1 items-center gap-1">
                        <IconButton
                          label={`${isOpen ? "Hide" : "Show"} orders for ${p.name}`}
                          size="s"
                          aria-expanded={isOpen}
                          onClick={() => setExpanded(isOpen ? null : p.id)}
                        >
                          <ChevronRightIcon
                            {...ICON}
                            className={cx(
                              "ease-tk size-3.5 transition-transform duration-150 motion-reduce:transition-none",
                              isOpen && "rotate-90",
                            )}
                          />
                        </IconButton>
                        <PatientRow
                          name={p.name}
                          who={`${p.who} · Day ${p.day}`}
                          code={p.bed}
                          onOpen={() => openChart(p.id)}
                        />
                      </span>
                      <Score pid={p.id} />
                      <span className="text-cap text-tk-ink-2 max-w-56">{p.dx}</span>
                      <span className="flex items-center gap-3">
                        <Meta
                          icon={<IC.result {...ICON} className={ic} />}
                          label={un ? `${un} results to see` : "No results to see"}
                          strong={un > 0}
                        >
                          {un}
                        </Meta>
                        <Meta
                          icon={<IC.order {...ICON} className={ic} />}
                          label={`${jobs} jobs open`}
                        >
                          {jobs}
                        </Meta>
                        <Meta
                          icon={<IC.vitals {...ICON} className={ic} />}
                          label={`Next vitals ${v.words}`}
                          strong={v.overdue}
                        >
                          {v.overdue ? "late" : v.words}
                        </Meta>
                      </span>
                      <ProgressRing
                        done={pr.done}
                        total={pr.total}
                        label={`Plan: ${pr.done} of ${pr.total} done or running`}
                      />
                      <AvatarStack names={[NURSES[p.nurse].name]} hue="sky" />
                      <span className="flex flex-wrap items-center gap-1">{tags(p)}</span>
                      <span className="ml-auto flex items-center justify-end gap-1 @5xl:justify-self-end">
                        <Button size="s" onClick={() => toRound(p.id)}>
                          Round card
                        </Button>
                      </span>
                    </WorkRow>
                  );
                })}
              </WorkList>
            ) : view === "sheet" ? (
              <SheetTable
                label="Patients as a sheet"
                rows={shown}
                rowKey={(p) => p.id}
                active={cell}
                others={
                  shown[0]
                    ? [{ row: shown[0].id, col: "vitals", who: nurseFirst(shown[0].nurse) }]
                    : []
                }
                onCell={(row, col) => {
                  if (cell?.row === row && cell.col === col) openChart(row as PatientId);
                  else setCell({ row, col });
                }}
                columns={[
                  {
                    key: "name",
                    head: "Patient",
                    icon: <IC.patient {...ICON} className={ic} />,
                    cell: (p) => <EntityChip name={p.name} hue="violet" />,
                  },
                  {
                    key: "bed",
                    head: "Bed",
                    icon: <IC.bed {...ICON} className={ic} />,
                    cell: (p) => <span className={NUM}>{p.bed}</span>,
                  },
                  {
                    key: "score",
                    head: "NEWS2",
                    icon: <IC.vitals {...ICON} className={ic} />,
                    cell: (p) => <Score pid={p.id} />,
                  },
                  {
                    key: "dx",
                    head: "Diagnosis",
                    icon: <IC.visit {...ICON} className={ic} />,
                    cell: (p) => <span className="text-tk-ink-2">{p.dx}</span>,
                  },
                  {
                    key: "round",
                    head: "Round",
                    icon: <IC.staff {...ICON} className={ic} />,
                    cell: (p) => (
                      <Stage hue={roundState(s, p.id) === "seen" ? "slate" : "violet"}>
                        {roundState(s, p.id) === "seen"
                          ? `Seen ${s.round.seen[p.id]}`
                          : roundState(s, p.id) === "now"
                            ? "Now"
                            : "To see"}
                      </Stage>
                    ),
                  },
                  {
                    key: "vitals",
                    head: "Next vitals",
                    icon: <IC.time {...ICON} className={ic} />,
                    cell: (p) => <span className={NUM}>{vitalsNext(p).words}</span>,
                  },
                  {
                    key: "dose",
                    head: "Next dose",
                    icon: <IC.medicine {...ICON} className={ic} />,
                    cell: (p) => <span className="text-tk-ink-2">{nextDose(p)}</span>,
                  },
                  {
                    key: "results",
                    head: "Results",
                    icon: <IC.result {...ICON} className={ic} />,
                    cell: (p) =>
                      unseenLabs(p).length ? (
                        <span className="text-tk-ink font-medium">
                          {unseenLabs(p).length} to see
                        </span>
                      ) : pendingLabs(p).length ? (
                        `${pendingLabs(p).length} pending`
                      ) : (
                        <span className="text-tk-ink-4">None waiting</span>
                      ),
                  },
                  {
                    key: "plan",
                    head: "Plan",
                    align: "right",
                    cell: (p) => {
                      const pr = planProgress(s, p);
                      return (
                        <ProgressRing
                          done={pr.done}
                          total={pr.total}
                          label="Plan done or running"
                        />
                      );
                    },
                  },
                ]}
              />
            ) : (
              <div className="grid gap-2 p-3 @3xl:grid-cols-2 @6xl:grid-cols-3">
                {shown.map((p) => (
                  <MorphCard
                    key={p.id}
                    float
                    hover
                    icon={<IC.bed {...ICON} className="size-4" />}
                    title={p.name}
                    sub={`${p.bed} · ${p.who} · Day ${p.day} · ${p.dx}`}
                    steps={daySteps(s, p)}
                    people={[{ name: NURSES[p.nurse].name }]}
                    tags={tags(p)}
                    words={{
                      open: "show today’s steps",
                      close: "hide today’s steps",
                      progress: (a, b) => `${a} of ${b}`,
                    }}
                    facts={[
                      {
                        key: "score",
                        icon: <IC.vitals {...ICON} className={ic} />,
                        label: "NEWS2",
                        value: scoreOf(p).score,
                        control: <Score pid={p.id} />,
                      },
                      {
                        key: "dose",
                        icon: <IC.medicine {...ICON} className={ic} />,
                        label: "Next dose",
                        value: nextDose(p),
                      },
                      {
                        key: "tests",
                        icon: <IC.result {...ICON} className={ic} />,
                        label: "Tests pending",
                        value: pendingLabs(p).length,
                      },
                    ]}
                    actions={
                      <>
                        <Button size="s" onClick={() => toRound(p.id)}>
                          Round card
                        </Button>
                        <Button size="s" tone="primary" onClick={() => openChart(p.id)}>
                          Open chart
                        </Button>
                      </>
                    }
                  />
                ))}
              </div>
            )}
          </Card>

          <Card flush>
            <CardHead
              icon={<IC.bed {...ICON} className={ic} />}
              title="Ward plan"
              aside="Press a bed in use to see who is in it"
            />
            <div className="p-3">
              <div className="@3xl:hidden">
                <ul className="m-0 grid list-none grid-cols-3 gap-1.5 p-0">
                  {WARD_PLAN.beds.map((b) => {
                    const p = s.patients.find((x) => x.bed === b.l);
                    return (
                      <li key={b.l}>
                        {p ? (
                          <button
                            type="button"
                            aria-pressed={bed === p.id}
                            onClick={() => setBed(bed === p.id ? null : p.id)}
                            className={cx(
                              "rounded-ctl bg-tk-accent-tint text-tk-ink focus-visible:outline-tk-accent flex min-h-11 w-full flex-col items-start border px-2 py-1 text-left outline-none focus-visible:outline-2",
                              bed === p.id ? "border-tk-accent" : "border-tk-line-strong",
                            )}
                          >
                            <span className={cx("text-micro font-semibold", NUM)}>{b.l}</span>
                            <span className="text-micro">{firstName(p)}</span>
                          </button>
                        ) : (
                          <span className="rounded-ctl border-tk-line text-tk-ink-3 flex min-h-11 flex-col border border-dashed px-2 py-1">
                            <span className={cx("text-micro font-medium", NUM)}>{b.l}</span>
                            <span className="text-micro">
                              {BED_STATE_LABEL[BED_STATES[b.l] ?? "free"]}
                            </span>
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div
                className="rounded-card bg-tk-sunk relative hidden w-full @3xl:block"
                style={{ aspectRatio: `${WARD_PLAN.width} / ${WARD_PLAN.height}` }}
              >
                {WARD_PLAN.rooms.map((r) => (
                  <div
                    key={r.n}
                    className="rounded-card border-tk-line-strong bg-tk-surface absolute border"
                    style={pos(r)}
                  >
                    <span className="text-micro text-tk-ink-3 absolute bottom-1 left-2">{r.n}</span>
                  </div>
                ))}
                {WARD_PLAN.fixtures.map((f) => (
                  <div
                    key={f.n}
                    className="rounded-ctl border-tk-line text-micro text-tk-ink-3 absolute flex items-center justify-center border border-dashed"
                    style={pos(f)}
                  >
                    {f.n}
                  </div>
                ))}
                {WARD_PLAN.beds.map((b) => {
                  const p = s.patients.find((x) => x.bed === b.l);
                  if (!p)
                    return (
                      <div
                        key={b.l}
                        className="rounded-ctl border-tk-line text-tk-ink-3 absolute flex flex-col items-center justify-center border border-dashed"
                        style={pos(b)}
                      >
                        <span className={cx("text-micro font-medium", NUM)}>{b.l}</span>
                        <span className="text-micro">
                          {BED_STATE_LABEL[BED_STATES[b.l] ?? "free"]}
                        </span>
                      </div>
                    );
                  const n = scoreOf(p);
                  const call = calling(p);
                  return (
                    <button
                      key={b.l}
                      type="button"
                      aria-pressed={bed === p.id}
                      aria-label={`${b.l}, ${p.name}, NEWS2 ${n.score}, ${n.word}${call ? ", open call" : ""}`}
                      onClick={() => setBed(bed === p.id ? null : p.id)}
                      className={cx(
                        "rounded-ctl bg-tk-accent-tint text-tk-ink hover:border-tk-accent focus-visible:outline-tk-accent ease-tk absolute flex flex-col items-center justify-center gap-0.5 border transition-colors duration-150 outline-none focus-visible:outline-2 motion-reduce:transition-none",
                        bed === p.id ? "border-tk-accent" : "border-tk-line-strong",
                      )}
                      style={pos(b)}
                    >
                      <span className={cx("text-micro font-semibold", NUM)}>
                        {b.l} · {initials(p.name)}
                      </span>
                      {n.score >= 5 ? (
                        <ScoreMark pid={p.id} />
                      ) : (
                        <span className={cx("text-micro text-tk-ink-2", NUM)}>NEWS2 {n.score}</span>
                      )}
                      {call ? <span className="text-micro font-semibold">Calling</span> : null}
                    </button>
                  );
                })}
              </div>
              {picked ? (
                <div className="border-tk-line animate-tk-in mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-3 motion-reduce:animate-none">
                  <span className="flex min-w-48 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-semibold">
                      {picked.bed} · {picked.name}
                    </span>
                    <span className="text-cap text-tk-ink-2">
                      {picked.who} · Day {picked.day} · {picked.dx}
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      Nurse {NURSES[picked.nurse].name} · {roundWords(s, picked.id)} · vitals{" "}
                      {toHm(picked.lastVitalsMin)}, next {vitalsNext(picked).words}
                    </span>
                  </span>
                  <Score pid={picked.id} />
                  <span className="flex flex-wrap gap-1.5">
                    <Button size="s" onClick={() => toRound(picked.id)}>
                      Round card
                    </Button>
                    <Button size="s" tone="primary" onClick={() => openChart(picked.id)}>
                      Chart
                    </Button>
                  </span>
                </div>
              ) : null}
              <p className="text-cap text-tk-ink-3 m-0 pt-2">
                {s.patients.length} in use ·{" "}
                {Object.values(BED_STATES).filter((x) => x === "free").length} free ·{" "}
                {Object.values(BED_STATES).filter((x) => x === "cleaning").length} cleaning ·{" "}
                {Object.values(BED_STATES).filter((x) => x === "reserved").length} held. Only the
                nurse in charge changes beds.
              </p>
            </div>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <Card flush>
            <CardHead
              icon={<IC.flag {...ICON} className={ic} />}
              title="Needs you"
              count={needs.length}
              aside="Calls, then results, then signatures"
            />
            {needs.length ? (
              <ul className="divide-tk-line m-0 list-none divide-y p-0">
                {needs.map((n) => (
                  <li key={n.key} className="flex items-start gap-2 px-3 py-2">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-micro text-tk-ink-3 font-medium">{n.group}</span>
                      <span className="text-ui text-tk-ink font-medium">{n.title}</span>
                      <span className="text-cap text-tk-ink-2">{n.sub}</span>
                    </span>
                    <span className="shrink-0 pt-0.5">{n.act}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-3">
                <EmptyState
                  title="Nothing needs you right now"
                  body="New calls, results and signatures appear here first."
                />
              </div>
            )}
          </Card>
          <Card flush>
            <CardHead
              icon={<IC.staff {...ICON} className={ic} />}
              title="On duty"
              count={onDuty.length}
              aside={`On call tonight ${shortDr(oc.id)}`}
            />
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {onDuty.map((x) => (
                <li key={x.id} className="flex items-center gap-2 px-3 py-2">
                  <Avatar name={x.name} size="s" hue="violet" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">
                      {x.name}
                      {x.id === me.id ? " (you)" : ""}
                    </span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      {GRADE_LABEL[x.grade]} · Ext {x.ext}
                    </span>
                  </span>
                  <Tag state={x.week[0] === "OC" ? "doing" : "live"}>
                    {x.week[0] === "OC" ? "On call tonight" : "Ward round"}
                  </Tag>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

const pos = (r: { x: number; y: number; w: number; h: number }) => ({
  left: `${(r.x / WARD_PLAN.width) * 100}%`,
  top: `${(r.y / WARD_PLAN.height) * 100}%`,
  width: `${(r.w / WARD_PLAN.width) * 100}%`,
  height: `${(r.h / WARD_PLAN.height) * 100}%`,
});
/** The score on a bed: icon, number and word, small enough for the plan. */
function ScoreMark({ pid }: { pid: PatientId }) {
  const { s } = useDesk();
  const n = scoreOf(patientOf(s, pid));
  return <StatusTag tone={n.tone}>{n.score}</StatusTag>;
}

/**
 * Everyone on duty, as a stack that opens in place: press it and each profile arrives in turn; press again,
 * press outside or Escape and the list folds away.
 */
function StaffStack() {
  const { s, me } = useDesk();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const staff = [
    ...WARD.nursesOnShift.map((n) => ({
      id: `n-${n}`,
      name: NURSES[n].name,
      role: NURSES[n].role,
      hue: "sky" as const,
      words: "On shift",
      live: true,
    })),
    ...Object.values(s.doctors)
      .filter((x) => x.week[0] === "R" || x.week[0] === "OC")
      .map((x) => ({
        id: x.id,
        name: x.id === me.id ? `${x.name} (you)` : x.name,
        role: `${x.role} · Ext ${x.ext}`,
        hue: "violet" as const,
        words: x.week[0] === "OC" ? "On call tonight" : "Ward round",
        live: x.week[0] === "R",
      })),
  ];
  const label = `${staff.length} staff on duty`;
  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${label}. ${open ? "Hide" : "Show"} every profile`}
        onClick={() => setOpen((o) => !o)}
        className="rounded-ctl border-tk-line bg-tk-surface hover:border-tk-line-strong focus-visible:outline-tk-accent ease-tk inline-flex h-8 items-center gap-2 border pr-2 pl-1.5 transition-colors duration-150 outline-none focus-visible:outline-2 motion-reduce:transition-none"
      >
        <span className="flex gap-0.5">
          {staff.slice(0, 5).map((p) => (
            <span key={p.id} className="ring-tk-surface inline-flex rounded-full ring-2">
              <Avatar name={p.name} size="s" hue={p.hue} />
            </span>
          ))}
        </span>
        <span className={cx("text-cap text-tk-ink-2 font-medium", NUM)}>
          {staff.length} on duty
        </span>
        <ChevronRightIcon
          {...ICON}
          className={cx(
            "ease-tk text-tk-ink-3 size-3.5 transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
      <div
        className={cx(
          "ease-tk absolute top-full right-0 z-20 mt-1 grid w-80 max-w-[calc(100vw-2rem)] transition-[grid-template-rows,opacity] duration-250 motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!open}>
          <ul
            aria-label={label}
            className="rounded-card border-tk-line bg-tk-surface shadow-tk-float divide-tk-line m-0 max-h-[70dvh] list-none divide-y overflow-y-auto border p-0"
          >
            {staff.map((p, i) => (
              <li
                key={`${p.id}-${open}`}
                style={open ? { animationDelay: `${i * 40}ms` } : undefined}
                className={cx(
                  "flex items-center gap-2 px-3 py-2",
                  open && "animate-tk-in motion-reduce:animate-none",
                )}
              >
                <Avatar name={p.name} size="s" hue={p.hue} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-medium">{p.name}</span>
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>{p.role}</span>
                </span>
                <Tag state={p.live ? "live" : "doing"}>{p.words}</Tag>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </span>
  );
}

/* ─── Ward round ────────────────────────────────────────────────────────────────────────────────────── */

export function RoundPage() {
  const d = useDesk();
  const { s, me, hod, mut, say, openChart, ask, now } = d;
  const list = sickest(s);
  const [sel, setSel] = useState<PatientId>(() => {
    return roundPick ?? s.round.now ?? list.find((p) => !s.round.seen[p.id])?.id ?? list[0]!.id;
  });
  const [chips, setChips] = useState<Partial<Record<PatientId, string[]>>>({});
  const p = patientOf(s, sel);
  const k = list.findIndex((x) => x.id === sel);
  const seenCount = Object.keys(s.round.seen).length;
  const jobs = s.jobs.filter((j) => j.patient === sel);
  const mine = chips[sel] ?? [];
  const pick = (pid: PatientId) => {
    setRoundPick(null);
    setSel(pid);
    if (!hod && !s.round.seen[pid])
      mut((x) => {
        x.round.now = pid;
      });
  };
  const nextUnseen = (after: PatientId) => list.find((x) => x.id !== after && !s.round.seen[x.id]);
  const seen = () => {
    const orders = s.plan[sel].flatMap((x) => x.orders);
    const added = orders.filter((o) => o.added && !o.stopped).map((o) => o.text);
    const changed = orders.filter((o) => o.decision === "change" && !o.stopped).map((o) => o.text);
    const stopped = orders.filter((o) => o.stopped?.at === now).map((o) => o.text);
    const made = s.jobs
      .filter((j) => j.patient === sel && j.from === `round ${now}`)
      .map((j) => j.text);
    const parts = [`Seen on the ward round led by ${DOCTORS[s.round.by].name}.`];
    if (mine.length) parts.push(`${mine.join(". ")}.`);
    if (added.length) parts.push(`Added: ${added.join("; ")}.`);
    if (changed.length) parts.push(`Changed: ${changed.join("; ")}.`);
    if (stopped.length) parts.push(`Stopped: ${stopped.join("; ")}.`);
    if (!added.length && !changed.length && !stopped.length) parts.push("Plan unchanged.");
    if (made.length) parts.push(`Jobs: ${made.join("; ")}.`);
    const next = nextUnseen(sel);
    mut((x) => {
      x.round.seen[sel] = now;
      x.round.now = next?.id ?? null;
      draftNote(x, sel, me.id, "Ward round", parts.join(" "));
    });
    say(
      next
        ? `${firstName(p)} seen · next: ${next.bed} ${firstName(next)}`
        : "Ward round finished: everyone seen",
    );
    if (next) setSel(next.id);
  };

  return (
    <>
      <PageHeader
        icon={pageIcon("round", "m")}
        title="Ward round"
        context={`Led by ${DOCTORS[s.round.by].name} · from ${s.round.started}`}
      >
        <span className="flex items-center gap-2">
          <ProgressRing
            done={seenCount}
            total={list.length}
            label={`${seenCount} of ${list.length} patients seen`}
          />
          <span className={cx("text-cap text-tk-ink-2", NUM)}>
            {seenCount} of {list.length} seen
          </span>
        </span>
      </PageHeader>
      <div className="grid items-start gap-3 @4xl:grid-cols-[19rem_minmax(0,1fr)]">
        <Card flush>
          <CardHead
            icon={<ListIcon {...ICON} className={ic} />}
            title="Patients"
            aside="Sickest first"
          />
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {list.map((x) => {
              const st = roundState(s, x.id);
              return (
                <li key={x.id}>
                  <button
                    type="button"
                    aria-current={sel === x.id}
                    onClick={() => pick(x.id)}
                    className={cx(
                      "hover:bg-tk-hover focus-visible:outline-tk-accent ease-tk flex w-full items-center gap-2 px-3 py-2 text-left transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 motion-reduce:transition-none",
                      sel === x.id && "bg-tk-accent-tint",
                    )}
                  >
                    <Avatar name={x.name} size="s" hue="slate" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-ui text-tk-ink font-medium">{x.name}</span>
                      <span className="text-cap text-tk-ink-3">
                        {x.bed} · {x.who}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <Score pid={x.id} word={false} />
                      <Tag state={ROUND_TAG[st]}>
                        {st === "seen"
                          ? `Seen ${s.round.seen[x.id]}`
                          : st === "now"
                            ? "Now"
                            : "To see"}
                      </Tag>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card flush>
          <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2.5">
            <Avatar name={p.name} hue="slate" />
            <span className="flex min-w-48 flex-1 flex-col">
              <span className="text-title text-tk-ink font-semibold">{p.name}</span>
              <span className="text-cap text-tk-ink-2">
                {p.who} · {p.bed} · Patient {k + 1} of {list.length} on the round · Day {p.day}
              </span>
            </span>
            <Score pid={sel} />
            <span className="flex flex-wrap items-center gap-1">
              <IconButton
                label="Previous patient"
                size="s"
                disabled={k === 0}
                onClick={() => pick(list[k - 1]!.id)}
              >
                <ChevronLeftIcon {...ICON} className={ic} />
              </IconButton>
              <IconButton
                label="Next patient"
                size="s"
                disabled={k === list.length - 1}
                onClick={() => pick(list[k + 1]!.id)}
              >
                <ChevronRightIcon {...ICON} className={ic} />
              </IconButton>
              <Button size="s" onClick={() => openChart(sel)}>
                Full chart
              </Button>
              <Button
                size="s"
                disabledReason={hod ? "The ward team writes the daily review" : undefined}
                onClick={() => ask({ kind: "review", pid: sel })}
              >
                {s.reviewed[sel] ? "Review again" : "Daily review"}
              </Button>
            </span>
          </div>
          <div className="@container flex flex-col gap-4 p-3">
            <PatientSummary pid={sel} />
            <Block title="Plan by problem · keep, change or stop each order">
              <PlanByProblem pid={sel} />
            </Block>
            <Block title="Jobs from this round">
              <CheckList
                label={`Jobs for ${p.name}`}
                empty="No jobs for this patient"
                onToggle={hod ? () => undefined : d.toggleJob}
                items={jobs.map((j) => ({
                  id: j.id,
                  title: j.text,
                  done: !!j.done,
                  note: `${shortDr(j.who)} · ${j.from}`,
                  aside: j.done ? (
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>{j.done}</span>
                  ) : undefined,
                }))}
              />
              {hod ? null : (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {JOB_CHIPS.map((c) => (
                    <Chip key={c} selected={false} onClick={() => d.addJob(sel, c)}>
                      + {c}
                    </Chip>
                  ))}
                </div>
              )}
            </Block>
            {hod ? null : (
              <Block title="Round note · tap any">
                <ChipGroup
                  label="Round note"
                  value={mine}
                  onChange={(v) => setChips((c) => ({ ...c, [sel]: v }))}
                  options={NOTE_CHIPS.map((c) => ({ value: c, label: c }))}
                />
              </Block>
            )}
          </div>
          <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-3 py-2.5">
            <span className="text-cap text-tk-ink-3 min-w-40 flex-1">
              {s.round.seen[sel]
                ? `Seen ${s.round.seen[sel]} · the round note is in Notes`
                : "Seen writes the round note from what you decided above."}
            </span>
            <Button
              disabledReason={nextUnseen(sel) ? undefined : "Nobody else is waiting"}
              onClick={() => {
                const n = nextUnseen(sel);
                if (n) pick(n.id);
              }}
            >
              Later
            </Button>
            <Button
              tone="primary"
              disabledReason={
                hod
                  ? "The round lead marks patients seen"
                  : s.round.seen[sel]
                    ? "Already seen today"
                    : undefined
              }
              onClick={seen}
            >
              Seen · next patient
            </Button>
          </div>
        </Card>
      </div>
    </>
  );
}
