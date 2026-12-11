/**
 * Prescribing: what is waiting for a countersign, each patient's medicines, and the one Prescribe dialog
 * (What / How / Check, then a short wait, then what was written). No dose is ever suggested: the doctor
 * types it, and a line without a typed dose reads "dose as prescribed".
 */
import type { DrugInfo, PatientId } from "./ward-data";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { PlusIcon } from "lucide-react";

import {
  Banner,
  Button,
  Card,
  CardHead,
  Chip,
  cx,
  Dialog,
  EmptyState,
  Field,
  IC,
  ICON,
  Input,
  Loading,
  Notice,
  NUM,
  Outcome,
  Select,
  Skeleton,
  Stat,
  StatRow,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import {
  CHECK_ANSWERS,
  COURSES,
  DEFAULT_CLASSES,
  DOSE_UNITS,
  DRUG_CLASSES,
  DRUGS,
  FREQUENCIES,
  HOW_GIVEN,
  NOW,
  PROBLEM_CLASS_MAP,
  RX_STOP_REASONS,
  STARTS,
  toMin,
  WARD,
  WEIGHTS,
} from "./ward-data";
import { Score } from "./ward-parts";
import { draftStopMed, firstName, patientOf, shortDr, sickest, useDesk } from "./ward-store";

const ic = "size-3.5";

/* ─── Medicines on one chart ────────────────────────────────────────────────────────────────────────── */

/** The regular and as-needed medicines on a patient's chart, each with Stop. Stopped lines stay, greyed. */
export function MedicineLines({ pid }: { pid: PatientId }) {
  const { s, hod } = useDesk();
  const c = s.charts[pid];
  const stopper = useStopMed(pid);
  const waiting = (name: string) =>
    s.rxWaiting.some((r) => r.patient === pid && r.name === name && !r.countersigned);
  const lines = [
    ...c.regular.map((m) => ({
      key: `r-${m.name}-${m.start}-${m.times.join()}`,
      name: m.name,
      detail: [m.route, m.dose ?? "dose as prescribed", m.frequency, m.times.join(", "), m.course]
        .filter(Boolean)
        .join(" · "),
      from: `from ${m.start} · ${shortDr(m.by)}`,
      highAlert: m.highAlert,
      controlled: m.controlled,
      stopped: m.stopped,
    })),
    ...c.asNeeded.map((m) => ({
      key: `a-${m.name}`,
      name: m.name,
      detail: [m.route, m.dose ?? "dose as prescribed", m.why].filter(Boolean).join(" · "),
      from: `as needed · ${shortDr(m.by)}`,
      highAlert: false as boolean | undefined,
      controlled: false as boolean | undefined,
      stopped: m.stopped,
    })),
  ];
  if (!lines.length)
    return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No medicines on this chart.</p>;
  return (
    <>
      <ul className="divide-tk-line m-0 list-none divide-y p-0">
        {lines.map((m) => (
          <li key={m.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
            <span className="flex min-w-48 flex-1 flex-col">
              <span className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cx(
                    "text-ui font-semibold",
                    m.stopped ? "text-tk-ink-3 line-through" : "text-tk-ink",
                  )}
                >
                  {m.name}
                </span>
                {m.highAlert ? <Tag state="doing">high-alert</Tag> : null}
                {m.controlled ? <Tag state="doing">controlled drug</Tag> : null}
                {!m.stopped && waiting(m.name) ? <Tag state="todo">With a senior</Tag> : null}
              </span>
              <span className={cx("text-cap", m.stopped ? "text-tk-ink-3" : "text-tk-ink-2", NUM)}>
                {m.detail}
              </span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {m.stopped
                  ? `stopped ${m.stopped.at} by ${shortDr(m.stopped.by)}${m.stopped.why ? ` · ${m.stopped.why}` : ""}`
                  : m.from}
              </span>
            </span>
            {m.stopped ? (
              <Tag state="done">Stopped</Tag>
            ) : (
              <Button
                size="s"
                disabledReason={hod ? "The ward team stops medicines" : undefined}
                onClick={() => stopper.ask(m.name)}
              >
                Stop
              </Button>
            )}
          </li>
        ))}
      </ul>
      {stopper.dialog}
    </>
  );
}

/** Stop a medicine: the reason dialog and the write. Returns the opener and the dialog to render. */
export function useStopMed(pid: PatientId): { ask: (name: string) => void; dialog: ReactNode } {
  const { s, mut, me, say } = useDesk();
  const p = patientOf(s, pid);
  const [stop, setStop] = useState<string | null>(null);
  const [why, setWhy] = useState(RX_STOP_REASONS[0]!);
  const ask = (name: string) => {
    setWhy(RX_STOP_REASONS[0]!);
    setStop(name);
  };
  const dialog = (
    <>
      <Dialog
        open={!!stop}
        onClose={() => setStop(null)}
        title={`Stop ${stop ?? ""} · ${p.name}`}
        size="medium"
        actions={
          <>
            <Button onClick={() => setStop(null)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                const name = stop!;
                mut((d) => draftStopMed(d, pid, name, me.id, why));
                say(`${name} stopped for ${firstName(p)}`);
                setStop(null);
              }}
            >
              Stop the medicine
            </Button>
          </>
        }
      >
        <Field
          label="Why"
          hint="The nurse sees it stopped on the treatment chart, with your name and the time."
        >
          {(ids) => (
            <Select {...ids} value={why} onChange={(e) => setWhy(e.target.value)}>
              {RX_STOP_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          )}
        </Field>
      </Dialog>
    </>
  );
  return { ask, dialog };
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

export function RxPage() {
  const { s, senior, hod, ask, openChart, countersign } = useDesk();
  const waiting = s.rxWaiting.filter((r) => !r.countersigned);
  const signed = s.rxWaiting.filter((r) => r.countersigned);
  const onCharts = s.patients.reduce(
    (n, p) =>
      n +
      s.charts[p.id].regular.filter((m) => !m.stopped).length +
      s.charts[p.id].asNeeded.filter((m) => !m.stopped).length,
    0,
  );
  return (
    <div className="flex flex-col gap-3">
      <StatRow>
        <Stat label="Medicines on charts" value={onCharts} />
        <Stat label="Waiting for countersign" value={waiting.length} />
        <Stat label="Countersigned today" value={signed.length} />
      </StatRow>
      <Notice>
        No dose is suggested anywhere on this desk. A line reads “dose as prescribed” unless the
        prescriber typed one.
      </Notice>

      <Card flush>
        <CardHead
          icon={<IC.signature {...ICON} className={ic} />}
          title="Waiting for countersign"
          count={waiting.length}
          aside="An intern’s prescription is not given until a senior signs it"
        />
        {waiting.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {waiting.map((r) => {
              const p = patientOf(s, r.patient);
              return (
                <li
                  key={`${r.patient}-${r.name}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2"
                >
                  <span className="flex min-w-48 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-semibold">{r.name}</span>
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      {p.bed} · {p.name} · prescribed {r.at} by {shortDr(r.by)}
                    </span>
                  </span>
                  <Tag state="todo">With a senior</Tag>
                  <Button size="s" onClick={() => openChart(r.patient, "treatment")}>
                    Chart
                  </Button>
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={senior ? undefined : "A senior countersigns"}
                    onClick={() => countersign(r.patient, r.name)}
                  >
                    Countersign
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState
              title="Nothing is waiting for a countersign"
              body="Prescriptions written by interns appear here until a senior signs them."
            />
          </div>
        )}
        {signed.length ? (
          <ul className="border-tk-line m-0 list-none border-t p-0">
            {signed.map((r) => (
              <li
                key={`${r.patient}-${r.name}`}
                className="flex flex-wrap items-center gap-2 px-3 py-2"
              >
                <span className="text-cap text-tk-ink-2 flex-1">
                  {r.name} · {patientOf(s, r.patient).bed} {patientOf(s, r.patient).name}
                </span>
                <Tag state="done">Countersigned</Tag>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <div className="grid gap-3 @5xl:grid-cols-2">
        {sickest(s).map((p) => (
          <Card flush key={p.id}>
            <div className="border-tk-line flex flex-wrap items-start gap-x-3 gap-y-2 border-b px-3 py-2.5">
              <span className="flex min-w-48 flex-1 flex-col">
                <span className="text-ui text-tk-ink font-semibold">
                  {p.bed} · {p.name}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {p.who} · {p.dx}
                </span>
                <span className="text-cap text-tk-ink-3">no known drug allergies</span>
              </span>
              <Score pid={p.id} />
              <span className="flex flex-wrap items-center gap-1.5">
                <Button size="s" onClick={() => openChart(p.id, "treatment")}>
                  Chart
                </Button>
                <Button
                  size="s"
                  tone="primary"
                  icon={<PlusIcon {...ICON} className={ic} />}
                  disabledReason={hod ? "The ward team prescribes" : undefined}
                  onClick={() => ask({ kind: "rx", pid: p.id })}
                >
                  Prescribe
                </Button>
              </span>
            </div>
            <MedicineLines pid={p.id} />
          </Card>
        ))}
      </div>
    </div>
  );
}

/* ─── Prescribe ─────────────────────────────────────────────────────────────────────────────────────── */

interface CheckItem {
  key: string;
  kind: "stop" | "check" | "info";
  title: string;
  body: string;
  /** False when the check does not apply to this medicine: it passed. */
  applies: boolean;
}
const KIND_WORD: Record<CheckItem["kind"], string> = {
  stop: "Stop and think",
  check: "Check first",
  info: "For your information",
};

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h3 className="text-cap text-tk-ink-3 border-tk-line m-0 border-b pb-1.5 font-medium">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function PrescribeDialog({
  pid,
  replace,
  problem,
  onClose,
}: {
  pid: PatientId;
  replace?: string;
  problem?: number;
  onClose: () => void;
}) {
  const { s, mut, me, intern, now } = useDesk();
  const p = patientOf(s, pid);
  const plan = s.plan[pid];
  const chart = s.charts[pid];
  const old = replace
    ? [...chart.regular, ...chart.asNeeded].find((m) => m.name === replace && !m.stopped)
    : undefined;
  const known = (name: string): DrugInfo | undefined => DRUGS.find((d) => d.name === name);

  const [phase, setPhase] = useState<"form" | "wait" | "done">("form");
  const [pr, setPr] = useState(Math.min(problem ?? 0, Math.max(0, plan.length - 1)));
  const [q, setQ] = useState("");
  const [cls, setCls] = useState<string | null>(
    replace ? (DRUG_CLASSES.find((c) => c.drugs.includes(replace))?.name ?? null) : null,
  );
  const [drug, setDrug] = useState<DrugInfo | null>(
    replace
      ? (known(replace) ?? {
          name: replace,
          routes: old ? [old.route] : [],
          form: "As on the treatment chart",
        })
      : null,
  );
  const [dose, setDose] = useState("");
  const [unit, setUnit] = useState("");
  const [route, setRoute] = useState(drug?.routes.length === 1 ? drug.routes[0]! : "");
  const [how, setHow] = useState("");
  const [freq, setFreq] = useState("");
  const [course, setCourse] = useState("Until review");
  const [start, setStart] = useState("next");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [more, setMore] = useState(false);
  const [written, setWritten] = useState<{ line: string; drug: string; waits: boolean } | null>(
    null,
  );

  useEffect(() => {
    if (phase !== "wait") return;
    const t = window.setTimeout(() => setPhase("done"), 700);
    return () => window.clearTimeout(t);
  }, [phase]);

  const pick = (d: DrugInfo) => {
    setDrug(d);
    setRoute(d.routes.length === 1 ? d.routes[0]! : "");
    setHow("");
    setAnswers({});
  };
  const problemName = plan[pr]?.name ?? "";
  const mapped =
    PROBLEM_CLASS_MAP.find((m) => m.match.test(problemName))?.classes ?? DEFAULT_CLASSES;
  const others = DRUG_CLASSES.map((c) => c.name).filter((n) => !mapped.includes(n));
  const needle = q.trim().toLowerCase();
  const found = needle
    ? DRUGS.filter(
        (d) =>
          d.name.toLowerCase().includes(needle) ||
          DRUG_CLASSES.some(
            (c) => c.drugs.includes(d.name) && c.name.toLowerCase().includes(needle),
          ),
      )
    : cls
      ? (DRUG_CLASSES.find((c) => c.name === cls)?.drugs ?? [])
          .map((n) => known(n))
          .filter((d): d is DrugInfo => !!d)
      : [];

  const f = FREQUENCIES.find((x) => x.value === freq);
  const kidney = p.labs.some((l) => l.state === "back" && l.abnormal && /kidney/i.test(l.test));
  const onChart =
    !!drug &&
    drug.name !== replace &&
    [...chart.regular, ...chart.asNeeded].some((m) => m.name === drug.name && !m.stopped);
  const checks: CheckItem[] = [
    {
      key: "dup",
      kind: "stop",
      title: "Already on the chart",
      body: drug
        ? `${drug.name} is already on ${firstName(p)}’s treatment chart.`
        : "The medicine is already on the treatment chart.",
      applies: onChart,
    },
    {
      key: "kidney",
      kind: "check",
      title: "Kidney function abnormal",
      body: "A kidney result is outside the range today. Check that the medicine and how often it is given still fit.",
      applies: !!drug && kidney,
    },
    {
      key: "cultures",
      kind: "check",
      title: "Cultures before antibiotics",
      body: "Take cultures before the first dose where it does not delay treatment.",
      applies: !!drug?.antibiotic,
    },
    {
      key: "alert",
      kind: "info",
      title: "High-alert",
      body: "A high-alert medicine: the nurse double-checks it before giving.",
      applies: !!drug?.highAlert,
    },
    {
      key: "controlled",
      kind: "info",
      title: "Controlled drug",
      body: "Recorded in the controlled drug register when given.",
      applies: !!drug?.controlled,
    },
    {
      key: "cosign",
      kind: "info",
      title: "Countersign",
      body: "A senior countersigns before the nurse can give it.",
      applies: intern,
    },
  ];
  const live = checks.filter((c) => c.applies);
  const passed = checks.filter((c) => !c.applies);
  const unanswered = live.find((c) => c.kind !== "info" && !answers[c.key]);
  const gate = !drug
    ? "Choose a medicine"
    : !dose.trim()
      ? "Type the dose"
      : !unit
        ? "Choose the unit"
        : !route
          ? "Choose the route"
          : !freq
            ? "Choose how often"
            : unanswered
              ? `Answer “${unanswered.title}” to continue`
              : null;
  const startWord = STARTS.find((x) => x.value === start)?.label ?? "";
  const reads = [
    drug?.name ?? "…",
    dose.trim() ? `${dose.trim()} ${unit || "…"}` : "…",
    route || "…",
    how || null,
    f?.label ?? "…",
    course,
    startWord.toLowerCase(),
  ]
    .filter(Boolean)
    .join(" · ");
  const override = live.some((c) => c.kind === "stop" && answers[c.key]);
  const verb = `${override ? "Override and prescribe" : "Prescribe"}${intern ? " · countersign" : ""}`;

  const save = () => {
    if (!drug || !f) return;
    const typed = `${dose.trim()} ${unit}`;
    const d0 = drug;
    mut((d) => {
      d.seq += 1;
      // The old line closes and the new one takes its place.
      if (replace) draftStopMed(d, pid, replace, me.id, "Changed");
      const c = d.charts[pid];
      if (f.times && f.times.length === 0) {
        c.asNeeded.push({
          name: d0.name,
          route,
          why: [how, course].filter(Boolean).join(" · "),
          by: me.id,
          given: [],
          dose: typed,
        });
      } else {
        c.regular.push({
          name: d0.name,
          route,
          frequency: f.label,
          times: f.times ?? [],
          start: NOW.dayKey,
          startedAt: now,
          by: me.id,
          highAlert: d0.highAlert,
          controlled: d0.controlled,
          dose: typed,
          course,
        });
      }
      const target = d.plan[pid][pr];
      target?.orders.push({
        id: `rx-${d.seq}`,
        kind: "med",
        med: d0.name,
        text: `${d0.name} ${route}, as prescribed`,
        added: now,
      });
      if (intern) {
        d.rxWaiting.push({ patient: pid, name: d0.name, by: me.id, at: now, countersigned: false });
      } else if (start !== "tom" && !(f.times && f.times.length === 0)) {
        const next = (f.times ?? []).find((t) => toMin(t) > NOW.clockMin);
        patientOf(d, pid).dueMeds.push({
          id: `due-${d.seq}`,
          name: d0.name,
          route,
          time: start === "now" || !next ? now : next,
          status: "due",
          highAlert: d0.highAlert,
          controlled: d0.controlled,
        });
      }
    });
    setWritten({ line: reads, drug: d0.name, waits: intern });
    setPhase("wait");
  };
  const again = () => {
    setPhase("form");
    setDrug(null);
    setCls(null);
    setQ("");
    setDose("");
    setUnit("");
    setRoute("");
    setHow("");
    setFreq("");
    setCourse("Until review");
    setStart("next");
    setAnswers({});
    setWritten(null);
  };

  const w = WEIGHTS[pid];
  return (
    <Dialog
      open
      onClose={onClose}
      title={replace ? `Change · ${replace}` : `Prescribe · ${p.name}`}
      description={
        replace ? `${p.name} · the old line stops when you save the new one` : `${p.bed} · ${p.dx}`
      }
      size="wide"
      actions={
        phase === "form" ? (
          <>
            <span className="text-cap text-tk-ink-2 mr-auto min-w-0 flex-1">
              {gate ?? "Ready. The nurse sees it on the treatment chart once you prescribe."}
            </span>
            <Button onClick={onClose}>Cancel</Button>
            <Button tone="primary" disabledReason={gate ?? undefined} onClick={save}>
              {verb}
            </Button>
          </>
        ) : undefined
      }
    >
      {phase === "wait" ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <Loading>Writing it on the treatment chart</Loading>
          <div className="w-full">
            <Skeleton lines={5} label="Writing it on the treatment chart" />
          </div>
        </div>
      ) : phase === "done" && written ? (
        <Outcome
          title={written.waits ? "Sent for countersign" : "Prescribed"}
          note={`${p.name} · ${now}`}
          figure={written.drug}
          actions={
            <>
              <Button onClick={again}>Prescribe another</Button>
              <Button tone="primary" onClick={onClose}>
                Back to the patient
              </Button>
            </>
          }
        >
          <dl className="m-0 flex flex-col gap-2 text-left">
            {[
              { label: "Reads", value: written.line },
              { label: "For", value: problemName || "No problem chosen" },
              {
                label: "Next",
                value: written.waits
                  ? "Waiting for a senior to countersign; the nurse cannot give it yet"
                  : `On ${firstName(p)}’s treatment chart; the nurse sees it now`,
              },
              ...(replace ? [{ label: "Replaces", value: `${replace}, stopped ${now}` }] : []),
            ].map((r) => (
              <div key={r.label} className="grid grid-cols-[5rem_1fr] gap-2">
                <dt className="text-cap text-tk-ink-3">{r.label}</dt>
                <dd className={cx("text-ui text-tk-ink m-0", NUM)}>{r.value}</dd>
              </div>
            ))}
          </dl>
        </Outcome>
      ) : (
        <div className="@container flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag state="todo">
              {p.age} · {p.sex === "F" ? "Female" : "Male"}
            </Tag>
            <Tag state="todo">
              {p.bed} · {WARD.name}
            </Tag>
            <Tag state="todo">{w ? `${w.kg} kg · ${w.note}` : "Weight not recorded"}</Tag>
            {kidney ? <StatusTag tone="caution">Kidney function: abnormal today</StatusTag> : null}
            <Tag state="todo">No known drug allergies</Tag>
            {intern ? <Tag state="doing">A senior countersigns</Tag> : null}
          </div>
          <Banner title="Nothing here is verified yet">
            There is no verified regimen, so you type the dose. The class suggestions are a draft
            map, not signed by the Clinical Safety Officer. Stock and pharmacy are not linked.
          </Banner>
          <div className="grid gap-x-5 gap-y-4 @3xl:grid-cols-3">
            <Column title="What">
              <Field label="For">
                {(ids) => (
                  <Select
                    {...ids}
                    value={String(pr)}
                    onChange={(e) => {
                      setPr(Number(e.target.value));
                      if (!replace) setCls(null);
                    }}
                  >
                    {plan.map((x, i) => (
                      <option key={x.name} value={i}>
                        {x.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Find a medicine or class">
                {(ids) => (
                  <Input
                    {...ids}
                    value={q}
                    placeholder="Type a name"
                    onChange={(e) => setQ(e.target.value)}
                  />
                )}
              </Field>
              {needle ? null : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-cap text-tk-ink-3">Classes for this problem</span>
                    <div className="flex flex-wrap gap-1.5">
                      {mapped.map((c) => (
                        <Chip key={c} selected={cls === c} onClick={() => setCls(c)}>
                          {c}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <Field label="Another class" optional>
                    {(ids) => (
                      <Select
                        {...ids}
                        value={cls && others.includes(cls) ? cls : ""}
                        onChange={(e) => setCls(e.target.value || null)}
                      >
                        <option value="">Choose a class</option>
                        {others.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </>
              )}
              {needle || cls ? (
                <div className="flex flex-col gap-1.5">
                  <span className="text-cap text-tk-ink-3">
                    {needle ? `Matches for “${q.trim()}”` : cls}
                  </span>
                  {found.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {found.map((d) => (
                        <Chip key={d.name} selected={drug?.name === d.name} onClick={() => pick(d)}>
                          {d.name}
                        </Chip>
                      ))}
                    </div>
                  ) : (
                    <span className="text-cap text-tk-ink-3">No medicine matches.</span>
                  )}
                </div>
              ) : null}
            </Column>

            <Column title="How">
              {drug ? (
                <>
                  <div className="flex flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-ui text-tk-ink font-semibold">{drug.name}</span>
                      {drug.highAlert ? <Tag state="doing">high-alert</Tag> : null}
                      {drug.controlled ? <Tag state="doing">controlled drug</Tag> : null}
                    </span>
                    <span className="text-cap text-tk-ink-2">{drug.form}</span>
                  </div>
                  <div className="grid grid-cols-[1fr_6rem] gap-2">
                    <Field label="Dose" hint="Type it; none is suggested.">
                      {(ids) => (
                        <Input
                          {...ids}
                          value={dose}
                          inputMode="decimal"
                          onChange={(e) => setDose(e.target.value)}
                        />
                      )}
                    </Field>
                    <Field label="Unit">
                      {(ids) => (
                        <Select {...ids} value={unit} onChange={(e) => setUnit(e.target.value)}>
                          <option value="">Unit</option>
                          {DOSE_UNITS.map((u) => (
                            <option key={u}>{u}</option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </div>
                  <Field label="Route">
                    {(ids) => (
                      <Select
                        {...ids}
                        value={route}
                        onChange={(e) => {
                          setRoute(e.target.value);
                          setHow("");
                        }}
                      >
                        <option value="">Choose the route</option>
                        {drug.routes.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  {route && HOW_GIVEN[route] ? (
                    <Field label="How given" optional>
                      {(ids) => (
                        <Select {...ids} value={how} onChange={(e) => setHow(e.target.value)}>
                          <option value="">Not stated</option>
                          {HOW_GIVEN[route]!.map((h) => (
                            <option key={h}>{h}</option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  ) : null}
                  <Field label="How often">
                    {(ids) => (
                      <Select {...ids} value={freq} onChange={(e) => setFreq(e.target.value)}>
                        <option value="">Choose how often</option>
                        {FREQUENCIES.map((x) => (
                          <option key={x.value} value={x.value}>
                            {x.label}
                            {x.times?.length ? ` · ${x.times.join(", ")}` : ""}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Course">
                      {(ids) => (
                        <Select {...ids} value={course} onChange={(e) => setCourse(e.target.value)}>
                          {COURSES.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    <Field label="Start">
                      {(ids) => (
                        <Select {...ids} value={start} onChange={(e) => setStart(e.target.value)}>
                          {STARTS.map((x) => (
                            <option key={x.value} value={x.value}>
                              {x.label}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  </div>
                </>
              ) : (
                <p className="text-cap text-tk-ink-3 m-0">
                  Choose a medicine on the left. Its form and routes appear here.
                </p>
              )}
            </Column>

            <Column title="Check">
              <div className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-0.5 border p-2.5">
                <span className="text-cap text-tk-ink-3">Will read</span>
                <span className={cx("text-ui text-tk-ink font-medium", NUM)}>{reads}</span>
              </div>
              {drug ? (
                <>
                  {live.length ? (
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {live.map((c) => (
                        <li
                          key={c.key}
                          className="rounded-card border-tk-line flex flex-col gap-1.5 border p-2.5"
                        >
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="text-ui text-tk-ink font-semibold">{c.title}</span>
                            <Tag
                              state={c.kind === "info" ? "todo" : answers[c.key] ? "done" : "doing"}
                            >
                              {c.kind !== "info" && answers[c.key] ? "Answered" : KIND_WORD[c.kind]}
                            </Tag>
                          </span>
                          <span className="text-cap text-tk-ink-2">{c.body}</span>
                          {c.kind === "info" ? null : (
                            <Select
                              aria-label={`Answer for ${c.title}`}
                              value={answers[c.key] ?? ""}
                              onChange={(e) =>
                                setAnswers((a) => ({ ...a, [c.key]: e.target.value }))
                              }
                            >
                              <option value="">Choose an answer</option>
                              {CHECK_ANSWERS.map((a) => (
                                <option key={a}>{a}</option>
                              ))}
                            </Select>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-cap text-tk-ink-2 m-0">No check needs an answer.</p>
                  )}
                  {passed.length ? (
                    <div className="flex flex-col gap-1.5">
                      <div>
                        <Button
                          size="s"
                          tone="ghost"
                          aria-expanded={more}
                          onClick={() => setMore(!more)}
                        >
                          {more ? "Hide" : "Show"} {passed.length} more{" "}
                          {passed.length === 1 ? "check" : "checks"}
                        </Button>
                      </div>
                      {more ? (
                        <ul className="m-0 flex list-none flex-col gap-1 p-0">
                          {passed.map((c) => (
                            <li key={c.key} className="flex flex-wrap items-center gap-1.5">
                              <span className="text-cap text-tk-ink-2 flex-1">{c.title}</span>
                              <Tag state="done">Does not apply</Tag>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="text-cap text-tk-ink-3 m-0">Checks run once a medicine is chosen.</p>
              )}
            </Column>
          </div>
        </div>
      )}
    </Dialog>
  );
}
