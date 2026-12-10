/**
 * The doctor's desk, designed again with the tether-clinical-ui skill (.agents/skills/tether-clinical-ui): one list of
 * the doctor's patients with what each needs next, the work waiting beside it, and a single-patient view under a
 * fixed identity band. Same sample data as doctor.tsx: clinic patients are the clinic-floor fixture, the two ward
 * patients the clerking and monitoring fixtures, NEWS2 the product's engine; results, tasks and orders are samples.
 */
import type { Pt } from "./doctor";
import type { WorkState } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ClockIcon,
  FlaskConicalIcon,
  HouseIcon,
  ListChecksIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";

import {
  AllergyList,
  Button,
  Checkbox,
  cx,
  Dialog,
  EASE,
  FlagList,
  FOCUS,
  ICON,
  MedicineList,
  NUM,
  ProblemList,
  ResultPanel,
  ScoreChip,
  Segments,
  Sparkline,
  StatusTag,
  Tabs,
  Tag,
  Textarea,
  TriageTag,
  VitalRows,
} from "@/components/tether-kit";
import { seed } from "./doctor";

const hhmm = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const ME = "Dr Sample";

/* ─── Words and small rules ─────────────────────────────────────────────────────────────────────────── */

const STEP: Record<Pt["step"], { state: WorkState; words: string }> = {
  line: { state: "todo", words: "Waiting" },
  called: { state: "doing", words: "Called" },
  with: { state: "live", words: "With you" },
  tests: { state: "doing", words: "At tests" },
  done: { state: "done", words: "Seen" },
  ward: { state: "todo", words: "Admitted" },
};
const STAGES = ["Requested", "Sample taken", "In the lab", "Resulted"];

/** FAMILY, Given for a two-word name; fixture names that are not names stay as written. */
function shown(name: string) {
  const w = name.split(" ");
  return w.length === 2 && w.every((x) => /^[A-Z][a-z]+$/.test(x))
    ? `${w[1]!.toUpperCase()}, ${w[0]}`
    : name;
}

interface Task {
  id: string;
  title: string;
  due: string;
  overdue?: boolean;
  pt: string;
  done: boolean;
}
type View = { page: "today" } | { page: "patient"; id: string; tab: PtTab };
type PtTab = "summary" | "results" | "medicines" | "note";
type Filter = "all" | "waiting" | "with" | "tests";
type Theme = "auto" | "light" | "dark";

/* ─── Frames ────────────────────────────────────────────────────────────────────────────────────────── */

/** A card: surface on the sunk page ground, a 16 px title, rows inside run edge to edge. */
function Panel({
  title,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx("bg-tk-surface border-tk-line rounded-card flex flex-col border", className)}
    >
      <header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
        <h2 className="text-title text-tk-ink m-0 min-w-0 flex-1 basis-40 font-semibold">
          {title}
        </h2>
        {aside ? <div className="max-w-full overflow-x-auto">{aside}</div> : null}
      </header>
      {children}
    </section>
  );
}
const Sub = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="border-tk-line flex items-baseline gap-2 border-t px-4 pt-3 pb-1">
    <h3 className="text-ui text-tk-ink-2 m-0 flex-1 font-semibold">{children}</h3>
    {aside}
  </div>
);
const Quiet = ({ children }: { children: ReactNode }) => (
  <p className="text-ui text-tk-ink-3 m-0 px-4 py-3">{children}</p>
);

function Acuity({ p }: { p: Pt }) {
  if (p.score)
    return (
      <span className="inline-flex items-center gap-1.5">
        <ScoreChip value={p.score.total} tone={p.score.tone} label="NEWS2" />
        <span className="text-cap text-tk-ink-2">
          NEWS2{p.score.provisional ? ", provisional" : ""}
        </span>
      </span>
    );
  if (p.level) return <TriageTag level={p.level}>{p.levelText}</TriageTag>;
  return <span className="text-cap text-tk-ink-3">Not triaged</span>;
}

/** The warnings a row must carry: the patient's state, never the workflow. */
function Warnings({ p, ackd }: { p: Pt; ackd: boolean }) {
  const crit = p.critical && !ackd;
  const noAllergy = p.allergies.state === "not_recorded";
  if (!crit && !noAllergy) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {crit ? <StatusTag tone="critical">Critical result</StatusTag> : null}
      {noAllergy ? <StatusTag tone="caution">Allergies not recorded</StatusTag> : null}
    </span>
  );
}

/* ─── Today ─────────────────────────────────────────────────────────────────────────────────────────── */

function Figure({
  label,
  value,
  note,
  onClick,
}: {
  label: string;
  value: number;
  note?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "rounded-ctl hover:bg-tk-hover flex min-w-0 flex-col items-start px-3 py-2 text-left",
        EASE,
        FOCUS,
      )}
    >
      <span className="text-ui text-tk-ink-2">{label}</span>
      <span className={cx("text-fig text-tk-ink leading-tight font-semibold", NUM)}>{value}</span>
      <span className="text-cap text-tk-ink-3 min-h-4">{note}</span>
    </button>
  );
}

function PatientList({
  pts,
  filter,
  setFilter,
  ackd,
  open,
  advance,
}: {
  pts: Pt[];
  filter: Filter;
  setFilter: (f: Filter) => void;
  ackd: Set<string>;
  open: (id: string, tab?: PtTab) => void;
  advance: (id: string) => void;
}) {
  const count = (f: Filter) => pts.filter((p) => match(p, f)).length;
  const rows = pts.filter((p) => match(p, filter));
  const head = "text-cap text-tk-ink-3 font-medium";
  return (
    <Panel
      title="Your patients"
      aside={
        <Tabs
          label="Show"
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: "all", label: "All", count: count("all") },
            { value: "waiting", label: "Waiting", count: count("waiting") },
            { value: "with", label: "With you", count: count("with") },
            { value: "tests", label: "At tests", count: count("tests") },
          ]}
        />
      }
    >
      <div
        aria-hidden
        className={cx(
          "border-tk-line hidden gap-x-4 border-t px-4 py-2 lg:grid",
          GRID,
          "[&>span:nth-child(4)]:text-right",
        )}
      >
        <span className={head}>Patient and reason</span>
        <span className={head}>Acuity</span>
        <span className={head}>Status</span>
        <span className={head}>Waited</span>
        <span />
      </div>
      {rows.length ? (
        <ul className="divide-tk-line border-tk-line m-0 list-none divide-y border-t p-0">
          {rows.map((p) => {
            const next =
              p.step === "line"
                ? "Call"
                : p.step === "called"
                  ? "Start"
                  : p.step === "tests"
                    ? "Back in"
                    : null;
            return (
              <li
                key={p.id}
                className={cx(
                  "grid items-start gap-x-4 gap-y-2 px-4 py-3 lg:items-center",
                  GRID,
                  "max-lg:grid-cols-[minmax(0,1fr)_auto]",
                  p.step === "with" && "bg-tk-accent-tint/40",
                )}
              >
                <div className="flex min-w-0 flex-col">
                  <button
                    type="button"
                    onClick={() => open(p.id)}
                    className={cx(
                      "rounded-mark text-body text-tk-ink self-start text-left font-semibold hover:underline",
                      FOCUS,
                    )}
                  >
                    {shown(p.name)}
                  </button>
                  <span className="text-cap text-tk-ink-2">
                    {p.who}
                    {p.code ? (
                      <>
                        {" · "}
                        <span className="font-tk-mono">{p.code}</span>
                      </>
                    ) : null}
                  </span>
                  <span className="text-ui text-tk-ink mt-1.5 break-words">{p.reason}</span>
                  <span className="mt-1.5 flex empty:hidden">
                    <Warnings p={p} ackd={ackd.has(p.id)} />
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-lg:order-3 max-lg:col-span-2 lg:contents">
                  <div>
                    <Acuity p={p} />
                  </div>
                  <div>
                    <Tag state={STEP[p.step].state}>{STEP[p.step].words}</Tag>
                  </div>
                  <div className={cx("text-ui text-tk-ink-2 lg:text-right", NUM)}>
                    <span className="text-tk-ink font-medium">{p.waited} min</span>
                    <span className="text-cap text-tk-ink-3 lg:block"> since {p.arrived}</span>
                  </div>
                </div>
                <div className="flex justify-end self-start max-lg:order-2 lg:self-center">
                  {next ? (
                    <Button onClick={() => advance(p.id)} aria-label={`${next}: ${shown(p.name)}`}>
                      {next}
                    </Button>
                  ) : (
                    <Button tone="ghost" onClick={() => open(p.id)}>
                      Open
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Quiet>No patients here.</Quiet>
      )}
    </Panel>
  );
}
const GRID = "lg:grid-cols-[minmax(0,1fr)_7rem_6rem_4.5rem_4.5rem]";
function match(p: Pt, f: Filter) {
  if (p.step === "ward") return false;
  if (f === "all") return true;
  if (f === "waiting") return p.step === "line" || p.step === "called";
  if (f === "with") return p.step === "with";
  return p.step === "tests";
}

function NeedsYou({
  pts,
  tasks,
  setTasks,
  reviewed,
  open,
}: {
  pts: Pt[];
  tasks: Task[];
  setTasks: (f: (t: Task[]) => Task[]) => void;
  reviewed: Set<string>;
  open: (id: string, tab?: PtTab) => void;
}) {
  const results = pts.filter((p) => p.results && !reviewed.has(p.id));
  const orders = pts.flatMap((p) => p.orders.filter((o) => o.stage < 3).map((o) => ({ o, p })));
  const nameOf = (id: string) => shown(pts.find((p) => p.id === id)?.name ?? "");
  const row = "flex items-start gap-3 px-4 py-2.5";
  return (
    <Panel title="Needs you">
      <Sub aside={<span className={cx("text-cap text-tk-ink-3", NUM)}>{results.length}</span>}>
        Results to review
      </Sub>
      {results.length ? (
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {results.map((p) => {
            const flagged = p.results!.rows.filter((r) => r.flag);
            const crit = flagged.some((r) => r.flag?.tone === "critical");
            return (
              <li key={p.id} className={row}>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-medium">{shown(p.name)}</span>
                  <span className="text-cap text-tk-ink-2">
                    {p.results!.title} · {p.results!.collected}
                  </span>
                  <span className="mt-1">
                    {crit ? (
                      <StatusTag tone="critical">Critical</StatusTag>
                    ) : flagged.length ? (
                      <StatusTag tone="caution">{flagged.length} flagged</StatusTag>
                    ) : (
                      <span className="text-cap text-tk-ink-3">None flagged</span>
                    )}
                  </span>
                </div>
                <Button size="s" onClick={() => open(p.id, "results")}>
                  Review
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Quiet>All results reviewed.</Quiet>
      )}

      <Sub
        aside={
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {tasks.filter((t) => !t.done).length}
          </span>
        }
      >
        Tasks
      </Sub>
      <ul className="m-0 flex list-none flex-col p-0 pb-1">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 px-4 py-2">
            <div className="min-w-0 flex-1">
              <Checkbox
                label={
                  <span className={cx(t.done && "text-tk-ink-3 line-through")}>{t.title}</span>
                }
                note={nameOf(t.pt)}
                checked={t.done}
                onChange={(e) => {
                  const done = e.target.checked;
                  setTasks((x) => x.map((y) => (y.id === t.id ? { ...y, done } : y)));
                }}
              />
            </div>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className={cx("text-cap text-tk-ink-2", NUM)}>{t.due}</span>
              {t.overdue && !t.done ? (
                <Tag icon={<ClockIcon {...ICON} className="size-3" />}>Overdue</Tag>
              ) : null}
            </span>
          </li>
        ))}
      </ul>

      <Sub aside={<span className={cx("text-cap text-tk-ink-3", NUM)}>{orders.length}</span>}>
        Orders in progress
      </Sub>
      {orders.length ? (
        <ul className="divide-tk-line m-0 list-none divide-y p-0 pb-1">
          {orders.map(({ o, p }) => (
            <li key={p.id + o.key} className={row}>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-ui text-tk-ink font-medium">
                  {o.what}
                  {o.urgent ? <span className="text-tk-ink-2 font-normal"> · Urgent</span> : null}
                </span>
                <span className="text-cap text-tk-ink-2">{shown(p.name)}</span>
              </div>
              <span className={cx("text-cap text-tk-ink-2 shrink-0 text-right", NUM)}>
                {STAGES[o.stage]}
                <span className="text-tk-ink-3 block">
                  {o.stage + 1} of {STAGES.length}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Quiet>No orders waiting.</Quiet>
      )}
    </Panel>
  );
}

function WardPanel({
  pts,
  ackd,
  open,
}: {
  pts: Pt[];
  ackd: Set<string>;
  open: (id: string, tab?: PtTab) => void;
}) {
  const ward = pts.filter((p) => p.step === "ward");
  return (
    <Panel
      title="Ward"
      aside={<span className={cx("text-cap text-tk-ink-3", NUM)}>{ward.length} admitted</span>}
    >
      <ul className="divide-tk-line border-tk-line m-0 list-none divide-y border-t p-0">
        {ward.map((p) => {
          const rr = p.vitals?.find((v) => v.trend && v.trend.length > 1);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="flex min-w-0 flex-1 basis-48 flex-col">
                <span className="text-ui text-tk-ink font-semibold">{shown(p.name)}</span>
                <span className="text-cap text-tk-ink-2">
                  {p.who} · {p.place.replace("Ward · ", "")}
                </span>
                <span className="mt-1 empty:hidden">
                  <Warnings p={p} ackd={ackd.has(p.id)} />
                </span>
              </div>
              <span className="flex flex-col items-start gap-0.5">
                <Acuity p={p} />
                {p.score ? <span className="text-cap text-tk-ink-3">{p.score.at}</span> : null}
              </span>
              {rr ? (
                <span className="flex items-center gap-2">
                  <span className="text-cap text-tk-ink-2">{rr.label}</span>
                  <Sparkline points={rr.trend!} label={`${rr.label} trend`} />
                  <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
                    {rr.value}
                    {rr.unit ? <span className="text-tk-ink-3 font-normal"> {rr.unit}</span> : null}
                  </span>
                </span>
              ) : null}
              <Button tone="ghost" onClick={() => open(p.id)}>
                Open
              </Button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ─── One patient ───────────────────────────────────────────────────────────────────────────────────── */

function IdentityBand({ p, back }: { p: Pt; back: () => void }) {
  return (
    <div className="bg-tk-surface border-tk-line sticky top-0 z-10 border-b">
      <div className="mx-auto flex max-w-[80rem] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
        <Button tone="ghost" icon={<ArrowLeftIcon {...ICON} className="size-4" />} onClick={back}>
          Today
        </Button>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-head text-tk-ink leading-tight font-semibold">{shown(p.name)}</span>
          <span className="text-ui text-tk-ink-2">
            {p.who}
            {" · "}
            {p.code ? (
              <span className="font-tk-mono text-tk-ink">{p.code}</span>
            ) : (
              "Hospital no. not recorded"
            )}
            {" · "}
            {p.place}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Acuity p={p} />
          {p.allergies.state === "listed" ? (
            <StatusTag tone="caution">
              {`Allergy: ${p.allergies.items.map((a) => a.substance).join(", ")}`}
            </StatusTag>
          ) : p.allergies.state === "none_known" ? (
            <span className="text-cap text-tk-ink-2">No known allergies</span>
          ) : (
            <StatusTag tone="caution">{p.allergies.words}</StatusTag>
          )}
          {p.risks.map((r) => (
            <Tag key={r}>{r === "falls" ? "Falls risk" : "Isolation"}</Tag>
          ))}
        </div>
      </div>
    </div>
  );
}

function CriticalBar({ p, onOpen, onAck }: { p: Pt; onOpen?: () => void; onAck: () => void }) {
  const r = p.critical!.result;
  return (
    <div
      role="alert"
      className="bg-tk-critical-tint border-tk-critical-text/25 rounded-card flex flex-wrap items-center gap-x-4 gap-y-2 border px-4 py-3"
    >
      <StatusTag tone="critical">Critical result</StatusTag>
      <div className="flex min-w-0 flex-1 basis-64 flex-col">
        <span className="text-body text-tk-ink">
          <strong className="font-semibold">{r.name}</strong>{" "}
          <span className={cx("font-semibold", NUM)}>{r.value}</span> {r.unit}
          {r.flag ? <span className="text-tk-ink-2"> · {r.flag.word}</span> : null}
        </span>
        <span className="text-ui text-tk-ink-2">
          {shown(p.name)} · {p.place} · {p.critical!.told}
        </span>
      </div>
      {onOpen ? <Button onClick={onOpen}>Open patient</Button> : null}
      <Button tone="primary" onClick={onAck}>
        Acknowledge
      </Button>
    </div>
  );
}

function PatientView({
  p,
  tab,
  setTab,
  ackd,
  onAck,
  reviewed,
  setReviewed,
  update,
  back,
}: {
  p: Pt;
  tab: PtTab;
  setTab: (t: PtTab) => void;
  ackd: boolean;
  onAck: () => void;
  reviewed: string | null;
  setReviewed: () => void;
  update: (patch: Partial<Pt>) => void;
  back: () => void;
}) {
  const [signing, setSigning] = useState(false);
  const flagged = p.results?.rows.filter((r) => r.flag).length ?? 0;
  return (
    <>
      <IdentityBand p={p} back={back} />
      <div className="mx-auto flex max-w-[80rem] flex-col gap-5 px-4 py-5 sm:px-6">
        {p.critical && !ackd ? <CriticalBar p={p} onAck={onAck} /> : null}
        <div className="flex flex-wrap items-end gap-3">
          <p className="text-ui text-tk-ink-2 m-0 min-w-0 flex-1">{p.reason}</p>
        </div>
        <Tabs
          label="Record"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "summary", label: "Summary" },
            { value: "results", label: "Results", count: p.results?.rows.length },
            { value: "medicines", label: "Medicines", count: p.meds.length },
            { value: "note", label: "Note" },
          ]}
        />

        {tab === "summary" ? (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-5">
              <Panel
                title="Vital signs"
                aside={
                  p.score ? <span className="text-cap text-tk-ink-3">{p.score.at}</span> : undefined
                }
              >
                {p.vitals ? (
                  <div className="border-tk-line border-t px-4 py-2">
                    <VitalRows
                      vitals={p.vitals}
                      pointsLabel={(n) => `${n} NEWS2 ${n === 1 ? "point" : "points"}`}
                    />
                  </div>
                ) : (
                  <Quiet>Not recorded this visit.</Quiet>
                )}
              </Panel>
              {p.flags?.length ? (
                <Panel title="Flags">
                  <div className="border-tk-line border-t px-4 py-2">
                    <FlagList flags={p.flags} words={{ urgent: "Urgent", caution: "Caution" }} />
                  </div>
                </Panel>
              ) : null}
            </div>
            <div className="flex flex-col gap-5">
              <Panel title="Allergies">
                <div className="border-tk-line border-t px-4 py-3">
                  <AllergyList allergies={p.allergies} />
                </div>
              </Panel>
              <Panel title="Problems">
                <div className="border-tk-line border-t px-4 py-2">
                  <ProblemList
                    problems={p.problems}
                    words={{ active: "Active", resolved: "Resolved" }}
                    empty="No problems recorded."
                  />
                </div>
              </Panel>
              <Panel title="Orders">
                {p.orders.length ? (
                  <ul className="divide-tk-line border-tk-line m-0 list-none divide-y border-t p-0">
                    {p.orders.map((o) => (
                      <li key={o.key} className="flex items-baseline gap-3 px-4 py-2.5">
                        <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">
                          {o.what}
                          {o.urgent ? (
                            <span className="text-tk-ink-2 font-normal"> · Urgent</span>
                          ) : null}
                        </span>
                        <span className="text-cap text-tk-ink-2">{STAGES[o.stage]}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Quiet>No orders this visit.</Quiet>
                )}
              </Panel>
            </div>
          </div>
        ) : null}

        {tab === "results" ? (
          <Panel
            title="Results"
            aside={
              p.results ? (
                reviewed ? (
                  <span className="text-cap text-tk-ink-2">Reviewed {reviewed} by you</span>
                ) : (
                  <Button tone="primary" onClick={setReviewed}>
                    Mark reviewed
                  </Button>
                )
              ) : undefined
            }
          >
            {p.results ? (
              <div className="border-tk-line border-t px-4 py-3">
                <ResultPanel
                  title={p.results.title}
                  collected={p.results.collected}
                  results={p.results.rows}
                  flagged={(n) => `${n} flagged`}
                />
                {flagged ? null : (
                  <p className="text-cap text-tk-ink-3 m-0 pt-2">None flagged by the lab.</p>
                )}
              </div>
            ) : (
              <Quiet>No results this visit.</Quiet>
            )}
          </Panel>
        ) : null}

        {tab === "medicines" ? (
          <Panel title="Medicines">
            <div className="border-tk-line border-t px-4 py-2">
              <MedicineList
                groups={[{ key: "current", title: "Current", items: p.meds }]}
                empty="No medicines recorded."
              />
            </div>
          </Panel>
        ) : null}

        {tab === "note" ? (
          <Panel
            title="Note"
            aside={
              p.signed ? <Tag state="done">Signed {p.signed}</Tag> : <Tag>Draft, not signed</Tag>
            }
          >
            <div className="border-tk-line flex flex-col gap-3 border-t px-4 py-3">
              {p.signed ? (
                <p className="text-body text-tk-ink m-0 max-w-[70ch] whitespace-pre-wrap">
                  {p.note}
                </p>
              ) : (
                <>
                  <Textarea
                    aria-label={`Note for ${shown(p.name)}`}
                    rows={8}
                    value={p.note}
                    onChange={(e) => update({ note: e.target.value })}
                  />
                  <div className="flex justify-end">
                    <Button
                      tone="primary"
                      disabledReason={p.note.trim() ? undefined : "Write the note first."}
                      onClick={() => setSigning(true)}
                    >
                      Sign note
                    </Button>
                  </div>
                </>
              )}
            </div>
          </Panel>
        ) : null}
      </div>
      <Dialog
        open={signing}
        onClose={() => setSigning(false)}
        title="Sign this note?"
        description="A signed note cannot be changed; later changes are added as an addendum."
        actions={
          <>
            <Button onClick={() => setSigning(false)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                update({ signed: `${hhmm()} by ${ME}` });
                setSigning(false);
              }}
            >
              Sign
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <p className="text-body text-tk-ink m-0 font-semibold">
            {shown(p.name)}
            <span className="text-tk-ink-2 font-normal">
              {" · "}
              {p.who}
              {p.code ? ` · ${p.code}` : ""}
            </span>
          </p>
          <p className="text-ui text-tk-ink-2 bg-tk-sunk rounded-ctl m-0 max-h-40 overflow-y-auto px-3 py-2 whitespace-pre-wrap">
            {p.note}
          </p>
        </div>
      </Dialog>
    </>
  );
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

export function Doctor2Site() {
  const [pts, setPts] = useState<Pt[]>(() => seed());
  const [view, setView] = useState<View>({ page: "today" });
  const [filter, setFilter] = useState<Filter>("all");
  const [theme, setTheme] = useState<Theme>("auto");
  const [ackd, setAckd] = useState<Set<string>>(new Set());
  const [acking, setAcking] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState<Record<string, string>>({});
  const [said, setSaid] = useState("");
  const [tasks, setTasks] = useState<Task[]>(() => [
    {
      id: "1",
      title: "Review the critical result",
      due: "Now",
      overdue: true,
      pt: "obs",
      done: false,
    },
    {
      id: "2",
      title: "Write the plan after the ward round",
      due: "11:00",
      pt: "three3",
      done: false,
    },
    { id: "3", title: "Call the relative", due: "12:00", pt: "three3", done: false },
  ]);
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const open = (id: string, tab: PtTab = "summary") => {
    setView({ page: "patient", id, tab });
    window.scrollTo(0, 0);
  };
  const update = (id: string, patch: Partial<Pt>) =>
    setPts((x) => x.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const advance = (id: string) => {
    const p = pts.find((x) => x.id === id);
    if (!p) return;
    if (p.step === "line") {
      update(id, { step: "called" });
      setSaid(`${shown(p.name)} called.`);
    } else if (p.step === "called") {
      setPts((x) =>
        x.map((q) =>
          q.id === id ? { ...q, step: "with" } : q.step === "with" ? { ...q, step: "done" } : q,
        ),
      );
      setSaid(`${shown(p.name)} is with you.`);
    } else if (p.step === "tests") {
      update(id, { step: "with" });
      setSaid(`${shown(p.name)} is back with you.`);
    }
  };
  const callNext = pts
    .filter((p) => p.step === "line")
    .sort((a, b) => (a.level ?? 9) - (b.level ?? 9) || b.waited - a.waited)[0];

  const crit = pts.find((p) => p.critical && !ackd.has(p.id));
  const waiting = pts.filter((p) => p.step === "line" || p.step === "called");
  const longest = Math.max(0, ...waiting.map((p) => p.waited));
  const toReview = pts.filter((p) => p.results && !reviewed[p.id]).length;
  const openTasks = tasks.filter((t) => !t.done);
  const ackPt = pts.find((p) => p.id === acking);
  const current = view.page === "patient" ? pts.find((p) => p.id === view.id) : undefined;
  const today = useMemo(
    () =>
      new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }),
    [],
  );

  const nav: { key: string; label: string; icon: ReactNode; count?: number; go: () => void }[] = [
    {
      key: "today",
      label: "Today",
      icon: <HouseIcon {...ICON} className="size-4" />,
      go: () => setView({ page: "today" }),
    },
    {
      key: "patients",
      label: "Patients",
      icon: <UsersIcon {...ICON} className="size-4" />,
      count: pts.length,
      go: () => {
        setFilter("all");
        setView({ page: "today" });
      },
    },
    {
      key: "results",
      label: "Results",
      icon: <FlaskConicalIcon {...ICON} className="size-4" />,
      count: toReview,
      go: () => setView({ page: "today" }),
    },
    {
      key: "tasks",
      label: "Tasks",
      icon: <ListChecksIcon {...ICON} className="size-4" />,
      count: openTasks.length,
      go: () => setView({ page: "today" }),
    },
  ];

  return (
    <div className="bg-tk-sunk font-tk text-tk-ink min-h-screen lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)]">
      {/* The rail: where you are, and who you are. */}
      <aside className="bg-tk-surface border-tk-line flex flex-col gap-4 border-b px-3 py-3 lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0 lg:py-4">
        <div className="flex items-center gap-2 px-2">
          <span className="text-body text-tk-ink font-semibold">Sample hospital</span>
          <Tag>Sample</Tag>
        </div>
        <label className="rounded-ctl border-tk-line-strong bg-tk-surface text-ui text-tk-ink-3 hidden h-8 items-center gap-2 border px-2.5 lg:flex">
          <SearchIcon {...ICON} className="size-4 shrink-0" />
          <span className="sr-only">Find a patient</span>
          <input
            placeholder="Find a patient"
            className="text-ui text-tk-ink placeholder:text-tk-ink-3 min-w-0 flex-1 bg-transparent outline-none"
          />
        </label>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto lg:flex-col">
          {nav.map((n) => {
            const on = n.key === "today" && view.page === "today";
            return (
              <button
                key={n.key}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={n.go}
                className={cx(
                  "rounded-ctl text-ui flex h-9 shrink-0 items-center gap-2.5 px-2.5 text-left",
                  on
                    ? "bg-tk-accent-tint text-tk-ink font-semibold"
                    : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
                  EASE,
                  FOCUS,
                )}
              >
                {n.icon}
                <span className="flex-1">{n.label}</span>
                {n.count ? (
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>{n.count}</span>
                ) : null}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto hidden flex-col gap-3 px-2 lg:flex">
          <div className="flex flex-col">
            <span className="text-ui text-tk-ink font-semibold">{ME}</span>
            <span className="text-cap text-tk-ink-2">Medical officer · Room 2 · On shift</span>
          </div>
          <Segments
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "auto", label: "Auto" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </div>
      </aside>

      <main className="min-w-0">
        {current && view.page === "patient" ? (
          <PatientView
            key={current.id}
            p={current}
            tab={view.tab}
            setTab={(tab) => setView({ ...view, tab })}
            ackd={ackd.has(current.id)}
            onAck={() => setAcking(current.id)}
            reviewed={reviewed[current.id] ?? null}
            setReviewed={() => setReviewed((r) => ({ ...r, [current.id]: hhmm() }))}
            update={(patch) => update(current.id, patch)}
            back={() => setView({ page: "today" })}
          />
        ) : (
          <div className="mx-auto flex max-w-[80rem] flex-col gap-5 px-4 py-6 sm:px-6">
            <header className="flex flex-wrap items-end gap-x-4 gap-y-3">
              <div className="min-w-0 flex-1">
                <h1 className="text-head text-tk-ink m-0 font-semibold">Today</h1>
                <p className="text-ui text-tk-ink-2 m-0">{today} · Medical outpatients, Room 2</p>
              </div>
              <Button
                tone="primary"
                size="l"
                disabledReason={callNext ? undefined : "Nobody is waiting."}
                onClick={() => callNext && advance(callNext.id)}
              >
                {callNext ? `Call next: ${shown(callNext.name)}` : "Call next"}
              </Button>
            </header>

            {crit ? (
              <CriticalBar
                p={crit}
                onOpen={() => open(crit.id, "results")}
                onAck={() => setAcking(crit.id)}
              />
            ) : null}

            <div className="bg-tk-surface border-tk-line rounded-card grid grid-cols-2 gap-1 border p-1 sm:grid-cols-4">
              <Figure
                label="Waiting"
                value={waiting.length}
                note={waiting.length ? `Longest ${longest} min` : undefined}
                onClick={() => setFilter("waiting")}
              />
              <Figure
                label="With you"
                value={pts.filter((p) => p.step === "with").length}
                note={(() => {
                  const n = pts.filter((p) => p.step === "tests").length;
                  return n ? `${n} at tests` : undefined;
                })()}
                onClick={() => setFilter("with")}
              />
              <Figure label="Results to review" value={toReview} />
              <Figure
                label="Tasks"
                value={openTasks.length}
                note={
                  openTasks.some((t) => t.overdue)
                    ? `${openTasks.filter((t) => t.overdue).length} overdue`
                    : undefined
                }
              />
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="flex min-w-0 flex-col gap-5">
                <PatientList
                  pts={pts}
                  filter={filter}
                  setFilter={setFilter}
                  ackd={ackd}
                  open={open}
                  advance={advance}
                />
                <WardPanel pts={pts} ackd={ackd} open={open} />
              </div>
              <NeedsYou
                pts={pts}
                tasks={tasks}
                setTasks={setTasks}
                reviewed={new Set(Object.keys(reviewed))}
                open={open}
              />
            </div>
            <p className="text-cap text-tk-ink-3 m-0">
              Sample data. Clinic patients are the clinic-floor fixture; ward patients are the
              clerking and monitoring fixtures; NEWS2 is the product&rsquo;s engine. Results, tasks
              and orders are samples.
            </p>
          </div>
        )}
      </main>

      <p aria-live="polite" className="sr-only">
        {said}
      </p>

      <Dialog
        open={!!ackPt}
        onClose={() => setAcking(null)}
        title="Acknowledge this critical result?"
        description="Your name and the time are recorded. The result stays on the record."
        actions={
          <>
            <Button onClick={() => setAcking(null)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                if (!ackPt) return;
                setAckd((s) => new Set(s).add(ackPt.id));
                setTasks((t) =>
                  t.map((x) => (x.pt === ackPt.id && x.overdue ? { ...x, done: true } : x)),
                );
                setSaid(`Critical result acknowledged at ${hhmm()}.`);
                setAcking(null);
              }}
            >
              Acknowledge
            </Button>
          </>
        }
      >
        {ackPt?.critical ? (
          <div className="flex flex-col gap-1">
            <p className="text-body text-tk-ink m-0 font-semibold">
              {shown(ackPt.name)}
              <span className="text-tk-ink-2 font-normal">
                {" · "}
                {ackPt.who} · {ackPt.place}
              </span>
            </p>
            <p className="text-body text-tk-ink m-0">
              {ackPt.critical.result.name}{" "}
              <span className={cx("font-semibold", NUM)}>{ackPt.critical.result.value}</span>{" "}
              {ackPt.critical.result.unit}
              {ackPt.critical.result.flag ? ` · ${ackPt.critical.result.flag.word}` : ""}
            </p>
            <p className="text-ui text-tk-ink-2 m-0">{ackPt.critical.told}</p>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
