/**
 * Leaving the ward: discharge (five readiness checks, a stepped summary, a senior's signature) and the evening
 * handover to the on-call doctor. Medicines are named only; no dose is shown or suggested.
 */
import type { Patient, PatientId } from "./ward-data";
import type { Check } from "./ward-store";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { CheckIcon, ChevronRightIcon, XIcon } from "lucide-react";

import {
  Banner,
  Button,
  Card,
  CardHead,
  Checkbox,
  Chip,
  ChipGroup,
  ConfirmDialog,
  cx,
  Dialog,
  EmptyState,
  Field,
  IC,
  ICON,
  IconButton,
  Input,
  Loading,
  Notice,
  NUM,
  Outcome,
  PageHeader,
  PatientRow,
  ProgressRing,
  Segments,
  Select,
  Skeleton,
  Stat,
  StatRow,
  Stepper,
  Tag,
  WorkList,
  WorkRow,
} from "@/components/tether-kit";
import {
  DISCHARGE_OPTIONS,
  DISCHARGE_STATE_LABEL,
  HANDOVER,
  HANDOVER_IFS,
  HANDOVER_WATCH,
  HISTORIES,
  NOW,
  WARD,
} from "./ward-data";
import { Block, PatientSummary, PlanByProblem, Score } from "./ward-parts";
import { pageIcon } from "./ward-place";
import {
  dischargeOf,
  draftNote,
  firstName,
  onCall,
  patientOf,
  pendingLabs,
  readiness,
  scoreOf,
  shortDr,
  sickest,
  unseenLabs,
  useDesk,
} from "./ward-store";

const ic = "size-3.5";
const opts = (list: readonly string[]) => list.map((x) => ({ value: x, label: x }));

/** The five checks, each with a tick or a cross and its words: never colour alone. */
function CheckLines({ checks }: { checks: readonly Check[] }) {
  return (
    <ul className="m-0 grid list-none gap-1 p-0 @2xl:grid-cols-2">
      {checks.map((c) => (
        <li key={c.words} className="text-ui flex items-center gap-1.5">
          {c.ok ? (
            <CheckIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
          ) : (
            <XIcon {...ICON} className="text-tk-ink size-3.5 shrink-0" />
          )}
          <span className={c.ok ? "text-tk-ink-2" : "text-tk-ink font-medium"}>
            {c.ok ? c.words : `Not yet: ${c.words}`}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ─── Discharge ─────────────────────────────────────────────────────────────────────────────────────── */

export function DischargePage() {
  const { s, ask, senior, hod, openChart } = useDesk();
  const [open, setOpen] = useState<PatientId | null>(null);
  const started = s.patients.filter((p) => dischargeOf(s, p.id));
  const rest = [...s.patients]
    .filter((p) => !dischargeOf(s, p.id))
    .sort((a, b) => scoreOf(a).score - scoreOf(b).score);
  const n = (st: string) => s.discharges.filter((d) => d.state === st).length;
  const canSign = senior || hod;

  const row = (p: Patient) => {
    const d = dischargeOf(s, p.id);
    const checks = readiness(s, p);
    const ok = checks.filter((c) => c.ok).length;
    const not = checks.filter((c) => !c.ok).map((c) => c.words);
    const isOpen = open === p.id;
    return (
      <WorkRow
        key={p.id}
        open={isOpen}
        detail={
          <div className="flex flex-col gap-2 px-3 py-2">
            <CheckLines checks={checks} />
            {d ? (
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {DISCHARGE_STATE_LABEL[d.state]} · {shortDr(d.by)} · {d.at}
                {d.reason ? ` · signed with a check unmet: ${d.reason}` : ""}
              </span>
            ) : null}
          </div>
        }
      >
        <span className="flex min-w-60 flex-1 items-center gap-1">
          <IconButton
            label={`${isOpen ? "Hide" : "Show"} the checks for ${p.name}`}
            size="s"
            aria-expanded={isOpen}
            onClick={() => setOpen(isOpen ? null : p.id)}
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
            who={`${p.who} · ${p.bed}`}
            place={p.dx}
            onOpen={() => openChart(p.id)}
          />
        </span>
        <Score pid={p.id} />
        <span className="flex items-center gap-2">
          <ProgressRing done={ok} total={5} label={`${ok} of 5 checks ready`} />
          <span className="flex flex-col">
            <span className={cx("text-ui text-tk-ink", NUM)}>{ok} of 5 ready</span>
            {not.length ? (
              <span className="text-cap text-tk-ink-3">not yet: {not.join(", ")}</span>
            ) : null}
          </span>
        </span>
        <span>
          {d ? (
            <Tag state={d.state === "signed" ? "done" : d.state === "waiting" ? "doing" : "todo"}>
              {DISCHARGE_STATE_LABEL[d.state]}
            </Tag>
          ) : (
            <span className="text-cap text-tk-ink-4">Not started</span>
          )}
        </span>
        <span className="ml-auto flex justify-end @5xl:justify-self-end">
          <Button
            size="s"
            tone={d?.state === "waiting" && canSign ? "primary" : "secondary"}
            disabledReason={!d && hod ? "The ward team starts a discharge" : undefined}
            onClick={() => ask({ kind: "discharge", pid: p.id })}
          >
            {!d ? "Start discharge" : d.state === "waiting" && canSign ? "Check and sign" : "Open"}
          </Button>
        </span>
      </WorkRow>
    );
  };

  return (
    <>
      <PageHeader
        icon={pageIcon("discharge", "m")}
        title="Discharge"
        context={`${WARD.name} · ${NOW.label}`}
      />
      <StatRow>
        <Stat label="Going home" value={started.length} />
        <Stat label="Waiting for a senior" value={n("waiting")} />
        <Stat label="Signed" value={n("signed")} />
      </StatRow>
      <Card flush>
        <CardHead
          icon={<IC.signature {...ICON} className={ic} />}
          title="Going home · started today"
          count={started.length}
          aside="Open a row with the arrow to see the five checks"
        />
        {started.length ? (
          <WorkList label="Discharges started today" columns={5}>
            {started.map(row)}
          </WorkList>
        ) : (
          <div className="p-3">
            <EmptyState
              title="No discharge started"
              body="Start one from the list below when a patient is ready to go."
            />
          </div>
        )}
      </Card>
      <Card flush>
        <CardHead
          icon={<IC.patient {...ICON} className={ic} />}
          title="Everyone else · least sick first"
          count={rest.length}
        />
        {rest.length ? (
          <WorkList label="Patients not being discharged" columns={5}>
            {rest.map(row)}
          </WorkList>
        ) : (
          <div className="p-3">
            <EmptyState title="Everyone has a discharge started" />
          </div>
        )}
      </Card>
    </>
  );
}

type Choice = "continue" | "stop";
type Pre = "restart" | "review" | "stop";
type Kind = (typeof DISCHARGE_OPTIONS.types)[number]["value"];

export function DischargeDialog({ pid, onClose }: { pid: PatientId; onClose: () => void }) {
  const { s, mut, me, senior, hod, say, now } = useDesk();
  const p = patientOf(s, pid);
  const e = s.encounters[pid];
  const d = dischargeOf(s, pid);
  const checks = readiness(s, p);
  const unmet = checks.filter((c) => !c.ok);
  const canSign = senior || hod;
  const chart = s.charts[pid];
  const meds = [...chart.regular, ...chart.asNeeded].filter((m) => !m.stopped);
  const abnormal = p.labs.filter((l) => l.state === "back" && l.abnormal);
  const steps = DISCHARGE_OPTIONS.steps;

  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState<number[]>([]);
  const [fit, setFit] = useState<string[]>([]);
  const [kind, setKind] = useState<Kind>("home");
  const [transferTo, setTransferTo] = useState("");
  const [condition, setCondition] = useState("Improved");
  const [confirm, setConfirm] = useState(e.status === "Final");
  const [secondary, setSecondary] = useState<string[]>(e.associated);
  const [extra, setExtra] = useState<string[]>([]);
  const [more, setMore] = useState("");
  const [course, setCourse] = useState<string[]>(["Improved on treatment"]);
  const [key, setKey] = useState<string[]>(abnormal.map((l) => l.id));
  const [medChoice, setMedChoice] = useState<Record<string, Choice>>(() =>
    Object.fromEntries(meds.map((m) => [m.name, m.route === "by mouth" ? "continue" : "stop"])),
  );
  const [pre, setPre] = useState<Pre>("restart");
  const [fresh, setFresh] = useState<string[]>([]);
  const [where, setWhere] = useState("");
  const [when, setWhen] = useState("2 weeks");
  const [tests, setTests] = useState<string[]>([]);
  const [back, setBack] = useState<string[]>(["Fever comes back"]);
  const [taught, setTaught] = useState<string[]>(DISCHARGE_OPTIONS.taught.slice(0, 2));
  const [lang, setLang] = useState<string>(DISCHARGE_OPTIONS.languages[0]);
  const [app, setApp] = useState(true);
  const [reason, setReason] = useState(d?.reason ?? "");
  const [tried, setTried] = useState(false);
  const [phase, setPhase] = useState<"form" | "wait" | "done">("form");
  const [did, setDid] = useState<"signed" | "sent" | "saved">("sent");

  useEffect(() => {
    if (phase !== "wait") return;
    const t = setTimeout(() => setPhase("done"), 650);
    return () => clearTimeout(t);
  }, [phase]);

  const goTo = (i: number) => {
    setVisited((v) => (v.includes(step) ? v : [...v, step]));
    setStep(i);
  };
  const allSecondary = [...e.associated, ...extra];
  const goingHome = meds.filter((m) => medChoice[m.name] === "continue").map((m) => m.name);
  const stopping = meds.filter((m) => medChoice[m.name] === "stop").map((m) => m.name);
  const typeLabel = DISCHARGE_OPTIONS.types.find((t) => t.value === kind)!.label;
  const excluded = e.differentials.filter((x) => x.state === "excluded").map((x) => x.name);
  const keyLines = abnormal
    .filter((l) => key.includes(l.id))
    .map((l) => `${l.test}${l.result ? `: ${l.result}` : ""}`);
  const preLabel = DISCHARGE_OPTIONS.preAdmission.find((x) => x.value === pre)!.label;

  const summary: { title: string; lines: string[] }[] = [
    {
      title: "Patient",
      lines: [
        `${p.name} · ${p.who} · ${p.bed}, ${WARD.name}`,
        `Discharge: ${typeLabel}${kind === "transfer" && transferTo.trim() ? ` · to ${transferTo.trim()}` : ""} · condition ${condition.toLowerCase()}`,
        ...(unmet.length
          ? [
              `Checks not met: ${unmet.map((c) => c.words).join("; ")}${reason.trim() ? `. Reason: ${reason.trim()}` : ""}`,
            ]
          : []),
      ],
    },
    {
      title: "Diagnoses",
      lines: [
        `${e.diagnosis} (${confirm ? "final" : e.status.toLowerCase()})`,
        ...(secondary.length ? [`Also: ${secondary.join(", ")}`] : []),
        ...(excluded.length ? [`Excluded: ${excluded.join(", ")}`] : []),
      ],
    },
    {
      title: "Hospital course",
      lines: [
        course.length ? course.join(". ") + "." : "Not written yet",
        ...(keyLines.length ? [`Key results: ${keyLines.join("; ")}`] : []),
      ],
    },
    {
      title: "Medicines on discharge",
      lines: [
        goingHome.length || fresh.length
          ? `Continue at home: ${[...goingHome, ...fresh].join(", ")} · dose as prescribed`
          : "None to continue at home",
        ...(stopping.length ? [`Stopped: ${stopping.join(", ")}`] : []),
        `Taken before admission (${HISTORIES[pid].dh}): ${preLabel.toLowerCase()}`,
      ],
    },
    {
      title: "Follow-up",
      lines: [
        where ? `${where} in ${when}` : "No clinic chosen yet",
        ...(tests.length ? [`Repeat: ${tests.join(", ")}`] : []),
      ],
    },
    {
      title: "Advice",
      lines: [
        back.length ? `Come back if: ${back.join("; ")}` : "No warning signs chosen yet",
        ...(taught.length ? [`Taught: ${taught.join("; ")}`] : []),
        `Explained in ${lang}${app ? " · sent to the patient’s Tether app" : ""}`,
      ],
    },
  ];

  const submit = (sign: boolean) => {
    if (sign && unmet.length && !reason.trim()) {
      setTried(true);
      setStep(0);
      return;
    }
    const text = summary.map((b) => `${b.title}: ${b.lines.join(" ")}`).join("\n");
    const was = d?.state;
    mut((dr) => {
      let x = dr.discharges.find((y) => y.patient === pid);
      if (!x) {
        x = { patient: pid, state: "draft", by: me.id, at: now };
        dr.discharges.push(x);
      }
      x.reason = unmet.length && reason.trim() ? reason.trim() : undefined;
      if (sign) {
        x.state = "signed";
        x.by = me.id;
        x.at = now;
        draftNote(dr, pid, me.id, "Discharge summary", text);
        if (confirm) dr.encounters[pid].status = "Final";
      } else if (x.state !== "waiting") {
        x.state = "waiting";
        x.by = me.id;
        x.at = now;
      }
    });
    setDid(sign ? "signed" : was === "waiting" ? "saved" : "sent");
    say(
      sign
        ? `${firstName(p)}: discharge signed`
        : was === "waiting"
          ? `${firstName(p)}: discharge saved`
          : `${firstName(p)}: sent to a senior to sign`,
    );
    setPhase("wait");
  };

  const signed = d?.state === "signed";
  const last = step === steps.length - 1;
  const pick = (title: string, node: ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <span className="text-cap text-tk-ink-2 font-medium">{title}</span>
      {node}
    </div>
  );

  const body = () => {
    switch (step) {
      case 0:
        return (
          <>
            <Block title={`Readiness · ${checks.filter((c) => c.ok).length} of 5`}>
              <CheckLines checks={checks} />
            </Block>
            {unmet.length ? (
              <Banner
                tone="accent"
                title={`${unmet.length} ${unmet.length === 1 ? "check is" : "checks are"} not met`}
              >
                <div className="flex flex-col gap-2">
                  <span>
                    You can still sign, but only with a reason. It is printed in the summary and the
                    note.
                  </span>
                  <Field
                    label="Reason for discharging with a check unmet"
                    error={
                      tried && !reason.trim() ? "Write the reason before you sign." : undefined
                    }
                  >
                    {(ids) => (
                      <Input
                        {...ids}
                        value={reason}
                        onChange={(ev) => setReason(ev.target.value)}
                      />
                    )}
                  </Field>
                </div>
              </Banner>
            ) : null}
            {pick(
              "Fit to go",
              <ChipGroup
                label="Fit to go"
                value={fit}
                onChange={setFit}
                options={opts(DISCHARGE_OPTIONS.fitToGo)}
              />,
            )}
            <Field label="Type of discharge">
              {(ids) => (
                <Select {...ids} value={kind} onChange={(ev) => setKind(ev.target.value as Kind)}>
                  {DISCHARGE_OPTIONS.types.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {kind === "transfer" ? (
              <Field label="Transfer to">
                {(ids) => (
                  <Input
                    {...ids}
                    value={transferTo}
                    onChange={(ev) => setTransferTo(ev.target.value)}
                  />
                )}
              </Field>
            ) : null}
            {pick(
              "Condition on leaving",
              <Segments
                label="Condition on leaving"
                value={condition}
                onChange={setCondition}
                options={DISCHARGE_OPTIONS.conditions}
              />,
            )}
          </>
        );
      case 1:
        return (
          <>
            <Block title="Primary diagnosis">
              <span className="text-ui text-tk-ink font-medium">{e.diagnosis}</span>
              <Checkbox
                label="Confirm as the final diagnosis"
                checked={confirm}
                onChange={(ev) => setConfirm(ev.target.checked)}
              />
            </Block>
            <Block title="Secondary">
              {allSecondary.length ? (
                <ChipGroup
                  label="Secondary diagnoses"
                  value={secondary}
                  onChange={setSecondary}
                  options={opts(allSecondary)}
                />
              ) : (
                <span className="text-cap text-tk-ink-3">None recorded</span>
              )}
              <form
                className="flex gap-1.5"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const t = more.trim();
                  if (!t || allSecondary.includes(t)) return;
                  setExtra((x) => [...x, t]);
                  setSecondary((x) => [...x, t]);
                  setMore("");
                }}
              >
                <Input
                  aria-label="Add a secondary diagnosis"
                  placeholder="Add another"
                  value={more}
                  onChange={(ev) => setMore(ev.target.value)}
                />
                <Button type="submit" size="s">
                  Add
                </Button>
              </form>
            </Block>
            {excluded.length ? (
              <Block title="Excluded">
                <span className="text-ui text-tk-ink-2">{excluded.join(" · ")}</span>
              </Block>
            ) : null}
            {pick(
              "Hospital course",
              <ChipGroup
                label="Hospital course"
                value={course}
                onChange={setCourse}
                options={opts(DISCHARGE_OPTIONS.course)}
              />,
            )}
            <Block title="Key results">
              {abnormal.length ? (
                <div className="flex flex-col gap-1">
                  {abnormal.map((l) => (
                    <Checkbox
                      key={l.id}
                      label={`${l.test}${l.result ? ` · ${l.result}` : ""}`}
                      checked={key.includes(l.id)}
                      onChange={(ev) =>
                        setKey((k) =>
                          ev.target.checked ? [...k, l.id] : k.filter((x) => x !== l.id),
                        )
                      }
                    />
                  ))}
                </div>
              ) : (
                <span className="text-cap text-tk-ink-3">No result outside the range</span>
              )}
            </Block>
          </>
        );
      case 2:
        return (
          <>
            <Block title="On the treatment chart">
              {meds.length ? (
                <ul className="divide-tk-line m-0 list-none divide-y p-0">
                  {meds.map((m) => (
                    <li key={m.name} className="flex flex-wrap items-center gap-2 py-1.5">
                      <span className="flex min-w-40 flex-1 flex-col">
                        <span className="text-ui text-tk-ink">{m.name}</span>
                        <span className="text-cap text-tk-ink-3">
                          {m.route} · dose as prescribed
                        </span>
                      </span>
                      <Segments
                        label={`${m.name} on discharge`}
                        value={medChoice[m.name] ?? "stop"}
                        onChange={(v) => setMedChoice((x) => ({ ...x, [m.name]: v }))}
                        options={DISCHARGE_OPTIONS.medChoices}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-cap text-tk-ink-3">No medicine on the chart</span>
              )}
            </Block>
            <Block title="Taken before admission">
              <span className="text-ui text-tk-ink-2">{HISTORIES[pid].dh}</span>
              <Segments
                label="Medicines taken before admission"
                value={pre}
                onChange={setPre}
                options={DISCHARGE_OPTIONS.preAdmission}
              />
            </Block>
            {pick(
              "Start new",
              <ChipGroup
                label="Start new medicines"
                value={fresh}
                onChange={setFresh}
                options={opts(DISCHARGE_OPTIONS.newMedicines)}
              />,
            )}
            <Notice>Names only. The dose is written on the prescription, not here.</Notice>
          </>
        );
      case 3:
        return (
          <>
            <Field label="Where">
              {(ids) => (
                <Select {...ids} value={where} onChange={(ev) => setWhere(ev.target.value)}>
                  <option value="">Choose a clinic</option>
                  {DISCHARGE_OPTIONS.followUpWhere.map((w) => (
                    <option key={w}>{w}</option>
                  ))}
                </Select>
              )}
            </Field>
            {pick(
              "When",
              <Segments
                label="Follow-up when"
                value={when}
                onChange={setWhen}
                options={opts(DISCHARGE_OPTIONS.followUpWhen)}
              />,
            )}
            {pick(
              "Tests to repeat",
              <ChipGroup
                label="Tests to repeat"
                value={tests}
                onChange={setTests}
                options={opts(DISCHARGE_OPTIONS.repeatTests)}
              />,
            )}
          </>
        );
      default:
        return (
          <>
            {pick(
              "Come back if",
              <ChipGroup
                label="Come back if"
                value={back}
                onChange={setBack}
                options={opts(DISCHARGE_OPTIONS.comeBackIf)}
              />,
            )}
            {pick(
              "Taught",
              <ChipGroup
                label="Taught"
                value={taught}
                onChange={setTaught}
                options={opts(DISCHARGE_OPTIONS.taught)}
              />,
            )}
            {pick(
              "Language",
              <Segments
                label="Language"
                value={lang}
                onChange={setLang}
                options={opts(DISCHARGE_OPTIONS.languages)}
              />,
            )}
            <Checkbox
              label="Send to the patient’s Tether app"
              checked={app}
              onChange={(ev) => setApp(ev.target.checked)}
            />
          </>
        );
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Discharge · ${p.name}`}
      description={`${p.who} · ${p.bed} · ${e.diagnosis}`}
      size="wide"
      actions={
        phase !== "form" ? undefined : signed ? (
          <Button tone="primary" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            {step > 0 ? <Button onClick={() => goTo(step - 1)}>Back</Button> : null}
            {!last ? (
              <Button tone="primary" onClick={() => goTo(step + 1)}>
                Next · {steps[step + 1]}
              </Button>
            ) : (
              <>
                {canSign ? null : (
                  <Button onClick={() => submit(false)}>
                    {d?.state === "waiting" ? "Save" : "Send to a senior to sign"}
                  </Button>
                )}
                <Button
                  tone="primary"
                  disabledReason={canSign ? undefined : "A senior signs the discharge"}
                  onClick={() => submit(true)}
                >
                  Sign the discharge
                </Button>
              </>
            )}
          </>
        )
      }
    >
      {phase === "wait" ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <Loading>{did === "signed" ? "Signing the discharge" : "Sending the summary"}</Loading>
          <div className="w-full">
            <Skeleton lines={5} label="Saving the discharge" />
          </div>
        </div>
      ) : phase === "done" ? (
        <Outcome
          title={
            did === "signed"
              ? "Discharge signed"
              : did === "saved"
                ? "Discharge saved"
                : "Sent to a senior"
          }
          note={`${p.name} · ${now}`}
          figure={typeLabel}
          actions={
            <Button tone="primary" onClick={onClose}>
              Back to the ward
            </Button>
          }
        >
          <ul className="text-ui text-tk-ink-2 m-0 flex list-none flex-col gap-1 p-0">
            {did === "signed" ? (
              <>
                <li>The summary is in Notes{app ? " and on the patient’s app" : ""}.</li>
                <li>The nurse’s going-home checklist is open.</li>
                {confirm ? <li>The diagnosis is now final.</li> : null}
                {unmet.length ? (
                  <li>
                    Signed with {unmet.length} {unmet.length === 1 ? "check" : "checks"} unmet:{" "}
                    {reason.trim()}
                  </li>
                ) : null}
              </>
            ) : (
              <>
                <li>A senior sees it under Discharge and on their “Needs you” list.</li>
                <li>Nothing reaches the patient or the nurse until it is signed.</li>
              </>
            )}
          </ul>
        </Outcome>
      ) : signed ? (
        <div className="flex flex-col gap-3">
          <span className="flex flex-wrap items-center gap-2">
            <Tag state="done">{DISCHARGE_STATE_LABEL.signed}</Tag>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              {shortDr(d.by)} · {d.at}
            </span>
          </span>
          {d.reason ? (
            <p className="text-ui text-tk-ink-2 m-0">Signed with a check unmet: {d.reason}</p>
          ) : null}
          <p className="text-ui text-tk-ink-2 m-0">The signed summary is in the patient’s Notes.</p>
        </div>
      ) : (
        <div className="@container flex flex-col gap-3">
          <Stepper
            label="Discharge steps"
            onGo={(id) => goTo(Number(id))}
            steps={steps.map((label, i) => ({
              id: String(i),
              label,
              state: i === step ? "current" : visited.includes(i) ? "done" : "todo",
              note: i === step ? undefined : visited.includes(i) ? "Done" : "To do",
            }))}
          />
          <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
            <div className="flex min-w-0 flex-col gap-3">{body()}</div>
            <aside
              aria-label="Discharge summary"
              className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-2 self-start border p-3"
            >
              <span className="text-ui text-tk-ink font-semibold">Discharge summary</span>
              {summary.map((b) => (
                <div key={b.title} className="flex flex-col gap-0.5">
                  <span className="text-cap text-tk-ink-3 font-medium">{b.title}</span>
                  {b.lines.map((l) => (
                    <span key={l} className="text-cap text-tk-ink-2">
                      {l}
                    </span>
                  ))}
                </div>
              ))}
            </aside>
          </div>
        </div>
      )}
    </Dialog>
  );
}

/* ─── Handover ──────────────────────────────────────────────────────────────────────────────────────── */

export function HandoverPage() {
  const { s, mut, me, hod, say, now } = useDesk();
  const list = sickest(s);
  const oc = onCall(s);
  const receiving = me.id === oc.id;
  const locked = hod || receiving;
  const h = s.handover;
  const [sel, setSel] = useState<PatientId>(list[0]!.id);
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const p = patientOf(s, sel);
  const ready = h.ready.includes(sel);
  const watch = h.watch[sel];
  const watchLabel = (id: PatientId) => HANDOVER_WATCH.find((w) => w.value === h.watch[id])?.label;
  const ifs = h.ifs[sel] ?? [];
  const jobs = s.jobs.filter((j) => j.patient === sel && !j.done);
  const chase = [...unseenLabs(p), ...pendingLabs(p)];
  const unready = list.filter((x) => !h.ready.includes(x.id));
  const reads = [
    `${p.bed} ${p.name}, ${p.who}. ${s.encounters[sel].diagnosis}. ${scoreOf(p).none ? "NEWS2 not scored" : `NEWS2 ${scoreOf(p).score}`}.`,
    `Tonight: ${watchLabel(sel) ?? "not said yet"}.`,
    ...ifs.map((x) => `${x}.`),
    jobs.length ? `Jobs left: ${jobs.map((j) => j.text).join("; ")}.` : "No jobs left.",
    chase.length ? `Results to chase: ${chase.map((l) => l.test).join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const pickPatient = (id: PatientId) => {
    setSel(id);
    setTried(false);
  };
  const send = () => {
    mut((d) => {
      d.handover.sent = now;
      d.handover.accepted = undefined;
    });
    say(`Handover sent to ${shortDr(oc.id)}`);
    setConfirm(false);
  };

  return (
    <>
      <PageHeader
        icon={pageIcon("handover", "m")}
        title="Handover to on call"
        context={`${WARD.name} · ${NOW.label} · handover at ${HANDOVER.time}`}
      />
      <StatRow>
        <Stat label="On call tonight" value={shortDr(oc.id)} note={HANDOVER.onCallHours} />
        <Stat label="Ready" value={`${h.ready.length}/${list.length}`} />
        <Stat label="Handover" value={HANDOVER.time} />
      </StatRow>

      <Card>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="flex min-w-48 flex-1 flex-col">
            <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
              {h.ready.length} of {list.length} ready · to {shortDr(oc.id)}, on call{" "}
              {HANDOVER.onCallHours}
            </span>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              {h.accepted
                ? `Accepted ${h.accepted} · ${shortDr(oc.id)} holds the ward from 17:00`
                : h.sent
                  ? `Sent ${h.sent} · waiting for ${shortDr(oc.id)} to accept`
                  : "Not sent yet"}
            </span>
          </span>
          {h.accepted ? (
            <Tag state="done">Accepted</Tag>
          ) : h.sent ? (
            <Tag state="doing">Sent</Tag>
          ) : (
            <Tag state="todo">Draft</Tag>
          )}
          {receiving ? (
            <Button
              tone="primary"
              disabledReason={
                h.accepted
                  ? "You have accepted this handover"
                  : h.sent
                    ? undefined
                    : "Nothing has been sent to you yet"
              }
              onClick={() => {
                mut((d) => {
                  d.handover.accepted = now;
                });
                say("Handover accepted · you hold the ward from 17:00");
              }}
            >
              Accept the handover
            </Button>
          ) : (
            <Button
              tone="primary"
              disabledReason={hod ? "The ward team sends the handover" : undefined}
              onClick={() => (unready.length ? setConfirm(true) : send())}
            >
              {h.sent ? "Send again" : `Send to ${shortDr(oc.id)}`}
            </Button>
          )}
        </div>
      </Card>

      <div className="grid items-start gap-3 @5xl:grid-cols-[18rem_minmax(0,1fr)]">
        <Card flush>
          <CardHead
            icon={<IC.patient {...ICON} className={ic} />}
            title="Sickest first"
            count={list.length}
          />
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {list.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  aria-current={x.id === sel ? "true" : undefined}
                  onClick={() => pickPatient(x.id)}
                  className={cx(
                    "hover:bg-tk-hover focus-visible:outline-tk-accent flex w-full flex-wrap items-center gap-2 px-3 py-2 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2",
                    x.id === sel && "bg-tk-sunk",
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">
                      {x.bed} · {x.name}
                    </span>
                    <span className="text-cap text-tk-ink-3">{x.dx}</span>
                  </span>
                  <Score pid={x.id} word={false} />
                  {h.ready.includes(x.id) ? (
                    <Tag state="done">{watchLabel(x.id) ?? "Ready"}</Tag>
                  ) : (
                    <Tag state="todo">To do</Tag>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card flush>
          <CardHead
            icon={<IC.note {...ICON} className={ic} />}
            title={`${p.bed} · ${p.name}`}
            aside={`${p.who} · day ${p.day}`}
          >
            <Score pid={sel} />
          </CardHead>
          <div className="@container flex flex-col gap-4 p-3">
            <PatientSummary pid={sel} />
            <Block title="Plan by problem">
              <PlanByProblem pid={sel} readOnly />
            </Block>
            <Block title="How they are tonight">
              <div className="flex flex-wrap gap-1.5">
                {HANDOVER_WATCH.map((w) => (
                  <Chip
                    key={w.value}
                    selected={watch === w.value}
                    onClick={
                      locked || ready
                        ? undefined
                        : () => {
                            setTried(false);
                            mut((d) => {
                              d.handover.watch[sel] = w.value;
                            });
                          }
                    }
                  >
                    {w.label}
                  </Chip>
                ))}
              </div>
              {tried && !watch ? (
                <span role="alert" className="text-cap text-tk-ink font-medium">
                  Pick how they are tonight first.
                </span>
              ) : null}
            </Block>
            <Block title="For the night · if this, then that">
              <div className="flex flex-wrap gap-1.5">
                {HANDOVER_IFS.map((x) => (
                  <Chip
                    key={x}
                    selected={ifs.includes(x)}
                    onClick={
                      locked || ready
                        ? undefined
                        : () =>
                            mut((d) => {
                              const cur = d.handover.ifs[sel] ?? [];
                              d.handover.ifs[sel] = cur.includes(x)
                                ? cur.filter((y) => y !== x)
                                : [...cur, x];
                            })
                    }
                  >
                    {x}
                  </Chip>
                ))}
              </div>
            </Block>
            <div className="grid gap-4 @2xl:grid-cols-2">
              <Block title="Jobs left">
                {jobs.length ? (
                  <ul className="text-ui text-tk-ink m-0 flex list-none flex-col gap-0.5 p-0">
                    {jobs.map((j) => (
                      <li key={j.id}>
                        {j.text} <span className="text-cap text-tk-ink-3">· {shortDr(j.who)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-cap text-tk-ink-3">None</span>
                )}
              </Block>
              <Block title="Results to chase">
                {chase.length ? (
                  <ul className="text-ui text-tk-ink m-0 flex list-none flex-col gap-0.5 p-0">
                    {chase.map((l) => (
                      <li key={l.id}>
                        {l.test}{" "}
                        <span className="text-cap text-tk-ink-3">
                          · {l.state === "back" ? "back, not seen" : "pending"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-cap text-tk-ink-3">None</span>
                )}
              </Block>
            </div>
            <Block title="What the on-call doctor will read">
              <p className="rounded-card border-tk-line bg-tk-sunk text-ui text-tk-ink m-0 border p-3">
                {reads}
              </p>
            </Block>
            <div className="border-tk-line flex flex-wrap items-center justify-end gap-2 border-t pt-3">
              {ready ? (
                <>
                  <Tag state="done">Ready</Tag>
                  <Button
                    disabledReason={
                      receiving
                        ? "You receive this handover"
                        : hod
                          ? "The ward team writes the handover"
                          : undefined
                    }
                    onClick={() =>
                      mut((d) => {
                        d.handover.ready = d.handover.ready.filter((x) => x !== sel);
                      })
                    }
                  >
                    Change
                  </Button>
                </>
              ) : (
                <Button
                  tone="primary"
                  disabledReason={
                    receiving
                      ? "You receive this handover"
                      : hod
                        ? "The ward team writes the handover"
                        : undefined
                  }
                  onClick={() => {
                    if (!watch) {
                      setTried(true);
                      return;
                    }
                    mut((d) => {
                      d.handover.ready.push(sel);
                    });
                    const next = list.find((x) => x.id !== sel && !h.ready.includes(x.id));
                    if (next) pickPatient(next.id);
                  }}
                >
                  Ready · next patient
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirm}
        title={`Send with ${unready.length} not marked ready?`}
        body={
          <div className="flex flex-col gap-2">
            <span>{shortDr(oc.id)} will get no night plan for:</span>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {unready.map((x) => (
                <li key={x.id} className="text-tk-ink font-medium">
                  {x.bed} · {x.name}
                </li>
              ))}
            </ul>
          </div>
        }
        confirm="Send anyway"
        cancel="Go back"
        onConfirm={send}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
