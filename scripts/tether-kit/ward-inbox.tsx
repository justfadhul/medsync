/**
 * The inbox pages of the ward desk: calls, results, jobs and consults, with the dialogs they open. Each list is
 * the full version of what "Needs you" shows on the ward page. An action changes the row in place, with who
 * and when; a toast only confirms it.
 */
import type {
  DoctorId,
  LabTest,
  Patient,
  PatientId,
  ReviewIn,
  ReviewOut,
  Urgency,
} from "./ward-data";
import type { CallX } from "./ward-store";
import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronRightIcon, PlusIcon } from "lucide-react";

import {
  Button,
  Card,
  CardHead,
  Checkbox,
  CheckList,
  Chip,
  ChipGroup,
  cx,
  Dialog,
  EmptyState,
  Field,
  IC,
  ICON,
  IconButton,
  Input,
  Notice,
  NUM,
  Outcome,
  RadioGroup,
  Segments,
  Select,
  Stat,
  StatRow,
  StatusTabs,
  StatusTag,
  Tag,
  Textarea,
  Unfold,
} from "@/components/tether-kit";
import {
  ADVICE_GROUPS,
  ADVICE_SEE,
  ADVICE_TESTS,
  CALL_UP_REASONS,
  DEFAULT_TUBE,
  JOB_CHIPS,
  LAB_PANELS,
  LAB_REFERENCE,
  labFlag,
  NOW,
  PENDING_LABEL,
  RESULT_ACTIONS,
  RESULT_ALSO,
  REVIEW_ANSWERS,
  REVIEW_SIM_REPLY,
  REVIEW_TEAMS,
  REVIEW_URGENCY,
  SAMPLE_TUBES,
  toHm,
  toMin,
  URGENCY_LABEL,
  URGENCY_ORDER,
} from "./ward-data";
import { PatientSummary, Score, VitalChips } from "./ward-parts";
import {
  callFrom,
  draftLab,
  draftNote,
  firstName,
  nurseFirst,
  patientOf,
  scoreOf,
  seniorsAbove,
  shortDr,
  useDesk,
  waited,
} from "./ward-store";

const ic = "size-3.5";
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function Chevron({ open, label, onClick }: { open: boolean; label: string; onClick: () => void }) {
  return (
    <IconButton label={label} size="s" aria-expanded={open} onClick={onClick}>
      <ChevronRightIcon
        {...ICON}
        className={cx(
          "ease-tk size-3.5 transition-transform duration-150 motion-reduce:transition-none",
          open && "rotate-90",
        )}
      />
    </IconButton>
  );
}

function PatientLink({ p }: { p: Patient }) {
  const { openChart } = useDesk();
  return (
    <button
      type="button"
      onClick={() => openChart(p.id)}
      className="rounded-ctl text-ui text-tk-ink hover:text-tk-accent focus-visible:outline-tk-accent text-left font-semibold outline-none focus-visible:outline-2"
    >
      <span className={NUM}>{p.bed}</span> · {p.name}
    </button>
  );
}

/* ─── Calls ─────────────────────────────────────────────────────────────────────────────────────────── */

function CallCard({ c, mine }: { c: CallX; mine: boolean }) {
  const { s, mut, me, senior, hod, now, say, ask, openChart, answerCall, finishCall } = useDesk();
  const [open, setOpen] = useState(false);
  const p = patientOf(s, c.patient);
  const above = seniorsAbove(s, me);
  const lock = hod
    ? "The head of department reads calls here; the ward doctors answer them"
    : undefined;
  return (
    <li className="flex flex-col gap-2 px-3 py-2.5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
        <Chevron
          open={open}
          label={`${open ? "Hide" : "Show"} the summary for ${p.name}`}
          onClick={() => setOpen(!open)}
        />
        <span className="flex min-w-56 flex-1 flex-col gap-0.5">
          <PatientLink p={p} />
          <span className="text-ui text-tk-ink">{c.why}</span>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {c.fromDoctor && mine ? "Called up to you by " : "From "}
            {callFrom(c)}
            {mine ? "" : ` to ${shortDr(c.to)}`} · {toHm(c.atMin)} · {waited(c)} min ago
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Score pid={p.id} />
          <Tag state={c.urgency === "now" ? "doing" : "todo"}>{URGENCY_LABEL[c.urgency]}</Tag>
          {c.state === "going" ? (
            <Tag state="live">
              {cap(c.eta ?? "coming")} · told {callFrom(c)} {now}
            </Tag>
          ) : null}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-8">
        {mine ? (
          c.state === "open" ? (
            <>
              <Button
                size="s"
                tone="primary"
                disabledReason={lock}
                onClick={() => answerCall(c.id, "coming now")}
              >
                Coming now
              </Button>
              <Button
                size="s"
                disabledReason={lock}
                onClick={() => answerCall(c.id, "in 15 minutes")}
              >
                In 15 min
              </Button>
              <Button
                size="s"
                disabledReason={lock}
                onClick={() => ask({ kind: "advice", call: c.id })}
              >
                Advice
              </Button>
              <Button
                size="s"
                disabledReason={
                  lock ?? (above.length ? undefined : "Nobody above you is on duty today")
                }
                onClick={() => ask({ kind: "callup", pid: p.id, call: c.id })}
              >
                Call up
              </Button>
            </>
          ) : (
            <Button size="s" tone="primary" disabledReason={lock} onClick={() => finishCall(c.id)}>
              Seen the patient
            </Button>
          )
        ) : (
          <Button
            size="s"
            disabledReason={senior ? undefined : "A senior takes over calls"}
            onClick={() => {
              const from = shortDr(c.to);
              mut((d) => {
                d.calls.find((x) => x.id === c.id)!.to = me.id;
              });
              say(`You took the call from ${from}`);
            }}
          >
            I’ll take it
          </Button>
        )}
        <Button size="s" tone="ghost" onClick={() => openChart(p.id)}>
          Open the chart
        </Button>
      </div>
      <Unfold open={open}>
        <div className="rounded-card border-tk-line bg-tk-sunk @container ml-8 border p-3">
          <PatientSummary pid={p.id} />
        </div>
      </Unfold>
    </li>
  );
}

export function CallsPage() {
  const { s, me } = useDesk();
  const order = (a: CallX, b: CallX) =>
    URGENCY_ORDER.indexOf(a.urgency) - URGENCY_ORDER.indexOf(b.urgency) || a.atMin - b.atMin;
  const live = s.calls.filter((c) => c.state !== "done");
  const mine = live.filter((c) => c.to === me.id).sort(order);
  const others = live.filter((c) => c.to !== me.id).sort(order);
  const done = s.calls
    .filter((c) => c.state === "done")
    .sort((a, b) => toMin(b.doneAt ?? "00:00") - toMin(a.doneAt ?? "00:00"));
  return (
    <>
      <StatRow>
        <Stat label="To you" value={mine.length} />
        <Stat label="To others" value={others.length} />
        <Stat label="Answered today" value={done.length} />
      </StatRow>
      <Card flush>
        <CardHead
          icon={<IC.staff {...ICON} className={ic} />}
          title="To you"
          count={mine.length}
          aside="Most urgent first, then longest waiting"
        />
        {mine.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {mine.map((c) => (
              <CallCard key={c.id} c={c} mine />
            ))}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState
              title="Nobody is calling you"
              body="A nurse’s call appears here the moment it is made."
            />
          </div>
        )}
      </Card>
      <Card flush>
        <CardHead
          icon={<IC.staff {...ICON} className={ic} />}
          title="To others on the ward"
          count={others.length}
        />
        {others.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {others.map((c) => (
              <CallCard key={c.id} c={c} mine={false} />
            ))}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState title="No other open calls" />
          </div>
        )}
      </Card>
      <Card flush>
        <CardHead
          icon={<IC.time {...ICON} className={ic} />}
          title="Answered"
          count={done.length}
        />
        {done.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {done.map((c) => {
              const p = patientOf(s, c.patient);
              return (
                <li key={c.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2.5">
                  <span className="flex min-w-56 flex-1 flex-col gap-0.5">
                    <PatientLink p={p} />
                    <span className="text-ui text-tk-ink-2">{c.why}</span>
                    {c.note ? <span className="text-cap text-tk-ink-2">“{c.note}”</span> : null}
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      From {callFrom(c)} to {shortDr(c.to)} · {toHm(c.atMin)}
                    </span>
                  </span>
                  <Tag state="done">
                    {c.answer ?? "Answered"} · {shortDr(c.to)} {c.doneAt}
                  </Tag>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState title="None answered yet today" />
          </div>
        )}
      </Card>
    </>
  );
}

export function AdviceDialog({ call, onClose }: { call: string; onClose: () => void }) {
  const { s, mut, me, now } = useDesk();
  const c = s.calls.find((x) => x.id === call);
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [see, setSee] = useState(c?.urgency === "now" ? "now" : "round");
  const [extra, setExtra] = useState("");
  const [readBack, setReadBack] = useState(false);
  const [sent, setSent] = useState<{ text: string; tests: string[]; eta: string } | null>(null);
  if (!c) return null;
  const p = patientOf(s, c.patient);
  const who = callFrom(c);
  const all = Object.values(picks).flat();
  const says = ADVICE_SEE.find((x) => x.value === see)!;
  const text = [...all.map((x) => `${x}.`), says.says, extra.trim()].filter(Boolean).join(" ");
  const tests = all.filter((x) => ADVICE_TESTS[x]).map((x) => ADVICE_TESTS[x]!);
  const meds = [...s.charts[p.id].regular, ...s.charts[p.id].asNeeded].filter((m) => !m.stopped);
  const back = p.labs.filter((l) => l.state === "back");
  const send = () => {
    const coming = see === "now" || see === "30";
    mut((d) => {
      for (const t of tests)
        draftLab(d, p.id, t, SAMPLE_TUBES[t] ?? DEFAULT_TUBE, 0, 10, "Advice by phone");
      draftNote(
        d,
        p.id,
        me.id,
        "Advice by phone",
        `To ${who}: ${text}${readBack ? " Read back by the nurse." : ""}`,
      );
      const x = d.calls.find((y) => y.id === c.id)!;
      if (coming) {
        x.state = "going";
        x.eta = see === "now" ? "coming now" : "within 30 minutes";
      } else {
        x.state = "done";
        x.answer = "Advice";
        x.doneAt = now;
      }
      x.note = text;
    });
    setSent({ text, tests, eta: says.label });
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Advice · ${p.name}`}
      description={`${p.bed} · asked by ${who} at ${toHm(c.atMin)}`}
      size="wide"
      actions={
        sent ? undefined : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              tone="primary"
              disabledReason={
                all.length || extra.trim() ? undefined : "Pick or write the advice first"
              }
              onClick={send}
            >
              Send the advice
            </Button>
          </>
        )
      }
    >
      {sent ? (
        <Outcome
          title="Advice sent"
          note={`To ${who} · ${now} · also saved in the notes`}
          figure={sent.eta}
          actions={
            <Button tone="primary" onClick={onClose}>
              Back to the calls
            </Button>
          }
        >
          <p className="text-ui text-tk-ink m-0">{sent.text}</p>
          {sent.tests.length ? (
            <p className="text-cap text-tk-ink-2 m-0 pt-2">
              Ordered for the nurse to take: {sent.tests.join(", ")}.
            </p>
          ) : null}
        </Outcome>
      ) : (
        <div className="@container">
          <div className="grid gap-4 @3xl:grid-cols-2">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-cap text-tk-ink-3">{who} called about</span>
                <span className="text-ui text-tk-ink font-medium">{c.why}</span>
              </div>
              <div className="@container flex flex-col gap-1">
                <span className="text-cap text-tk-ink-3">Latest vitals</span>
                <VitalChips pid={p.id} />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-3">Results</span>
                {back.length ? (
                  <ul className="m-0 flex list-none flex-col gap-1 p-0">
                    {back.map((l) => (
                      <li key={l.id} className="flex flex-wrap items-center gap-1.5">
                        <span className="text-ui text-tk-ink">{l.test}</span>
                        <span className="text-cap text-tk-ink-2">{l.value ?? l.result}</span>
                        {l.critical ? (
                          <StatusTag tone="critical">Critical</StatusTag>
                        ) : l.abnormal ? (
                          <StatusTag tone="caution">Outside the range</StatusTag>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-cap text-tk-ink-3">None back yet</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-3">Medicines on the chart</span>
                <span className="text-ui text-tk-ink-2">
                  {meds.length ? meds.map((m) => `${m.name} (${m.route})`).join(" · ") : "None"}
                </span>
              </div>
              <div className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-1.5 border p-3">
                <span className="text-cap text-tk-ink-3">
                  What {who} receives · also saved in the notes
                </span>
                <p className="text-ui text-tk-ink m-0">{text}</p>
                <Checkbox
                  label="Nurse read it back"
                  checked={readBack}
                  onChange={(e) => setReadBack(e.target.checked)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {Object.entries(ADVICE_GROUPS).map(([g, opts]) => (
                <div key={g} className="flex flex-col gap-1">
                  <span className="text-cap text-tk-ink-2 font-medium">{g}</span>
                  <ChipGroup
                    label={g}
                    value={picks[g] ?? []}
                    onChange={(v) => setPicks((x) => ({ ...x, [g]: v }))}
                    options={opts.map((o) => ({ value: o, label: o }))}
                  />
                </div>
              ))}
              <RadioGroup
                label="Will you see the patient?"
                value={see}
                onChange={setSee}
                options={ADVICE_SEE.map((o) => ({ value: o.value, label: o.label }))}
              />
              <Field label="Anything else" optional>
                {(ids) => (
                  <Textarea
                    {...ids}
                    rows={2}
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                  />
                )}
              </Field>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}

export function CallUpDialog({
  pid,
  call,
  onClose,
}: {
  pid: PatientId;
  call?: string;
  onClose: () => void;
}) {
  const { s, mut, me, now, say } = useDesk();
  const p = patientOf(s, pid);
  const n = scoreOf(p).score;
  const above = seniorsAbove(s, me);
  const [to, setTo] = useState<DoctorId | "">(above[0]?.id ?? "");
  const [soon, setSoon] = useState<Urgency>(n >= 7 ? "now" : "30");
  const [why, setWhy] = useState(CALL_UP_REASONS[0]!);
  const [typed, setTyped] = useState<string | null>(null);
  const extra = typed ?? `${why}. NEWS2 ${n}.`;
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Call up · ${p.name}`}
      description={`${p.bed} · ${p.dx}`}
      size="medium"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={
              !to
                ? "Nobody above you is on duty today"
                : extra.trim()
                  ? undefined
                  : "Say why you are calling"
            }
            onClick={() => {
              const senior = to as DoctorId;
              mut((d) => {
                d.seq += 1;
                d.calls.push({
                  id: `up-${d.seq}`,
                  patient: pid,
                  from: me.id,
                  fromDoctor: true,
                  to: senior,
                  atMin: NOW.clockMin,
                  urgency: soon,
                  why: extra.trim(),
                  state: "open",
                });
                const mine = call ? d.calls.find((x) => x.id === call) : undefined;
                if (mine) {
                  mine.state = "done";
                  mine.answer = `Called up to ${shortDr(senior)}`;
                  mine.doneAt = now;
                }
              });
              say(`${shortDr(senior)} called · ${URGENCY_LABEL[soon].toLowerCase()}`);
              onClose();
            }}
          >
            Call
          </Button>
        </>
      }
    >
      {above.length ? (
        <div className="flex flex-col gap-3">
          <Field label="Who">
            {(ids) => (
              <Select {...ids} value={to} onChange={(e) => setTo(e.target.value as DoctorId)}>
                {above.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.role}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">How soon</span>
            <Segments
              label="How soon"
              value={soon}
              onChange={setSoon}
              options={URGENCY_ORDER.map((u) => ({ value: u, label: URGENCY_LABEL[u] }))}
            />
          </div>
          <Field label="Why">
            {(ids) => (
              <Select {...ids} value={why} onChange={(e) => setWhy(e.target.value)}>
                {CALL_UP_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Anything else" hint="The senior reads this with the patient’s score.">
            {(ids) => (
              <Textarea
                {...ids}
                rows={2}
                value={extra}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}
          </Field>
        </div>
      ) : (
        <EmptyState
          title="Nobody above you is on duty today"
          body="The rota shows who is on call tonight."
        />
      )}
    </Dialog>
  );
}

/* ─── Results ───────────────────────────────────────────────────────────────────────────────────────── */

type ResTab = "all" | "out" | "pending" | "unseen" | "abnormal";
interface Row {
  p: Patient;
  l: LabTest;
}
const isUnseen = (l: LabTest) => l.state === "back" && !!l.abnormal && !l.seen;
const rank = (l: LabTest) =>
  (l.state === "back" ? 0 : 8) + (l.critical ? 0 : 4) + (isUnseen(l) ? 0 : 2);

function refWords(lo: number | null, hi: number | null): string {
  if (lo != null && hi != null) return `${lo}–${hi}`;
  if (hi != null) return `up to ${hi}`;
  if (lo != null) return `${lo} or more`;
  return "Not set";
}

function Panel({ p, l }: Row) {
  const panel = LAB_PANELS.find((x) => x.patient === p.id && x.test === l.test);
  if (!panel)
    return (
      <p className="text-ui text-tk-ink-2 m-0">
        {l.value ?? l.result ?? "No figures were sent with this result."}
      </p>
    );
  return (
    <div className="overflow-x-auto">
      <table className="text-ui w-full border-collapse">
        <thead>
          <tr className="text-cap text-tk-ink-3 text-left">
            <th className="py-1 pr-3 font-medium">Test</th>
            <th className="py-1 pr-3 text-right font-medium">Result</th>
            <th className="py-1 pr-3 font-medium">Unit</th>
            <th className="py-1 pr-3 font-medium">Reference</th>
            <th className="py-1 font-medium">Flag</th>
          </tr>
        </thead>
        <tbody>
          {panel.rows.map((r) => {
            const ref = LAB_REFERENCE.find((x) => x.name === r.name);
            const f = ref ? labFlag(r.value, ref, p.sex) : null;
            return (
              <tr key={r.name} className="border-tk-line border-t">
                <td className="text-tk-ink py-1.5 pr-3">{r.name}</td>
                <td className={cx("text-tk-ink py-1.5 pr-3 text-right font-medium", NUM)}>
                  {r.value}
                </td>
                <td className="text-tk-ink-2 py-1.5 pr-3">{ref?.unit ?? ""}</td>
                <td className={cx("text-tk-ink-2 py-1.5 pr-3", NUM)}>
                  {ref ? refWords(ref.low[p.sex], ref.high[p.sex]) : "Not set"}
                </td>
                <td className="py-1.5">
                  {f?.key === "crit" ? (
                    <StatusTag tone="critical">{f.label}</StatusTag>
                  ) : f?.key ? (
                    <StatusTag tone="caution">{f.label}</StatusTag>
                  ) : (
                    <span className="text-cap text-tk-ink-3">In range</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ResultRowItem({ row, showPatient }: { row: Row; showPatient: boolean }) {
  const { ask, hod } = useDesk();
  const { p, l } = row;
  const [open, setOpen] = useState(isUnseen(l));
  const back = l.state === "back";
  const times = [
    l.due ? `due ${l.due}` : "",
    l.taken ? `taken ${l.taken}${l.takenBy ? ` by ${nurseFirst(l.takenBy)}` : ""}` : "",
    l.sent ? `sent ${l.sent}${l.via ? ` ${l.via}` : ""}` : "",
  ].filter(Boolean);
  return (
    <li className="flex flex-col gap-2 px-3 py-2.5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
        {back ? (
          <Chevron
            open={open}
            label={`${open ? "Hide" : "Show"} the figures for ${l.test}, ${p.name}`}
            onClick={() => setOpen(!open)}
          />
        ) : (
          <span className="size-7 shrink-0" aria-hidden />
        )}
        <span className="flex min-w-56 flex-1 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-semibold">{l.test}</span>
          {showPatient ? (
            <span className="text-cap">
              <PatientLink p={p} />
            </span>
          ) : null}
          <span className={cx("text-cap text-tk-ink-2", NUM)}>
            {back
              ? [l.result, l.value].filter(Boolean).join(" · ")
              : [...times, l.why].filter(Boolean).join(" · ")}
          </span>
          {l.nurseFlag ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              Flagged by the nurse: {l.nurseFlag}
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {back ? (
            <>
              <Tag state="done">Result out {l.back}</Tag>
              {l.critical ? (
                <StatusTag tone="critical">Critical</StatusTag>
              ) : l.abnormal ? (
                <StatusTag tone="caution">Outside the range</StatusTag>
              ) : null}
              {l.seen ? (
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  Seen by {shortDr(l.seen.by)} {l.seen.t} · {l.seen.act}
                </span>
              ) : l.abnormal ? (
                <>
                  <Tag state="todo">Not seen</Tag>
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={hod ? "The ward doctors mark results seen" : undefined}
                    onClick={() => ask({ kind: "seen", pid: p.id, lab: l.id })}
                  >
                    Seen
                  </Button>
                </>
              ) : null}
            </>
          ) : (
            <Tag state={l.state === "take" ? "todo" : "doing"}>
              {PENDING_LABEL[l.state as "take" | "taken" | "sent"]}
            </Tag>
          )}
        </span>
      </div>
      {back ? (
        <Unfold open={open}>
          <div className="rounded-card border-tk-line bg-tk-sunk ml-8 border px-3 py-2">
            <Panel p={p} l={l} />
          </div>
        </Unfold>
      ) : null}
    </li>
  );
}

/** Result rows for one patient, or for the whole ward when no patient is given. */
export function ResultList({ pid }: { pid?: PatientId }) {
  const { s } = useDesk();
  const [tab, setTab] = useState<ResTab>("all");
  const rows: Row[] = s.patients
    .filter((p) => !pid || p.id === pid)
    .flatMap((p) => p.labs.map((l) => ({ p, l })))
    .sort(
      (a, b) =>
        rank(a.l) - rank(b.l) ||
        toMin(b.l.back ?? b.l.due ?? "00:00") - toMin(a.l.back ?? a.l.due ?? "00:00"),
    );
  const is: Record<ResTab, (l: LabTest) => boolean> = {
    all: () => true,
    out: (l) => l.state === "back",
    pending: (l) => l.state !== "back",
    unseen: isUnseen,
    abnormal: (l) => l.state === "back" && !!l.abnormal,
  };
  const n = (t: ResTab) => rows.filter((r) => is[t](r.l)).length;
  const shown = rows.filter((r) => is[tab](r.l));
  return (
    <div className="flex flex-col gap-3">
      <StatusTabs
        label="Results by state"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "all", label: "All", count: n("all") },
          { value: "out", label: "Results out", count: n("out") },
          { value: "pending", label: "Pending", count: n("pending") },
          { value: "unseen", label: "Not seen", count: n("unseen") },
          { value: "abnormal", label: "Outside the range", count: n("abnormal") },
        ]}
      />
      <Card flush>
        <CardHead
          icon={<IC.result {...ICON} className={ic} />}
          title={pid ? "Results and tests" : "Results on the ward"}
          count={shown.length}
          aside="Open a result with the arrow to see every figure"
        />
        {shown.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {shown.map((r) => (
              <ResultRowItem key={`${r.p.id}-${r.l.id}`} row={r} showPatient={!pid} />
            ))}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState
              title={rows.length ? "Nothing in this group" : "No tests ordered"}
              body={
                rows.length
                  ? "Choose another group above."
                  : "A test appears here as soon as it is ordered, and again when its result is out."
              }
              action={
                rows.length ? <Button onClick={() => setTab("all")}>Show all</Button> : undefined
              }
            />
          </div>
        )}
      </Card>
      <Notice>
        Reference ranges are the prototype’s sample table, not a verified laboratory list.
      </Notice>
    </div>
  );
}

export function ResultsPage() {
  const { s } = useDesk();
  const labs = s.patients.flatMap((p) => p.labs);
  return (
    <>
      <StatRow>
        <Stat label="Not seen" value={labs.filter(isUnseen).length} />
        <Stat label="Results out" value={labs.filter((l) => l.state === "back").length} />
        <Stat label="Pending" value={labs.filter((l) => l.state !== "back").length} />
      </StatRow>
      <ResultList />
    </>
  );
}

export function SeenDialog({
  pid,
  lab,
  onClose,
}: {
  pid: PatientId;
  lab: string;
  onClose: () => void;
}) {
  const { s, mut, me, now, say } = useDesk();
  const p = patientOf(s, pid);
  const l = p.labs.find((x) => x.id === lab);
  const [act, setAct] = useState(l?.abnormal ? "Changed the plan" : "No change needed");
  const [also, setAlso] = useState<string[]>(["Told the nurse"]);
  if (!l) return null;
  return (
    <Dialog
      open
      onClose={onClose}
      title={`${l.test} · ${p.name}`}
      description={[l.result, l.value].filter(Boolean).join(" · ") || undefined}
      size="wide"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            onClick={() => {
              const repeat = also.includes("Repeat the test");
              mut((d) => {
                const x = patientOf(d, pid).labs.find((y) => y.id === lab)!;
                x.seen = { by: me.id, t: now, act };
                if (repeat) draftLab(d, pid, l.test, l.tube, l.problem, 60, "Repeat");
                draftNote(
                  d,
                  pid,
                  me.id,
                  "Result seen",
                  `${l.test}: ${[l.result, l.value].filter(Boolean).join(", ")}. ${act}.${also.length ? ` ${also.join(". ")}.` : ""}`,
                );
              });
              say(`${l.test} for ${firstName(p)} marked seen`);
              onClose();
            }}
          >
            Mark seen
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag state="done">Result out {l.back}</Tag>
          {l.critical ? (
            <StatusTag tone="critical">Critical</StatusTag>
          ) : l.abnormal ? (
            <StatusTag tone="caution">Outside the range</StatusTag>
          ) : null}
        </div>
        <section className="flex flex-col gap-1" aria-label="Full result">
          <h3 className="text-cap text-tk-ink-2 m-0 font-medium">Full result</h3>
          <Panel p={p} l={l} />
        </section>
        <RadioGroup
          label="What you did"
          value={act}
          onChange={setAct}
          options={RESULT_ACTIONS.map((a) => ({ value: a, label: a }))}
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Also</span>
          <ChipGroup
            label="Also"
            value={also}
            onChange={setAlso}
            options={RESULT_ALSO.map((a) => ({ value: a, label: a }))}
          />
          {also.includes("Repeat the test") ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              The nurse gets a new sample to take, due {toHm(NOW.clockMin + 60)}.
            </span>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

/* ─── Jobs ──────────────────────────────────────────────────────────────────────────────────────────── */

export function JobsPage() {
  const { s, me, hod, toggleJob, addJob } = useDesk();
  const [scope, setScope] = useState<"mine" | "team">(hod ? "team" : "mine");
  const [adding, setAdding] = useState(false);
  const [pid, setPid] = useState<PatientId>(s.patients[0]!.id);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const staff = Object.values(s.doctors).filter(
    (d) => d.grade !== "hod" && d.week[0] !== "Off" && d.week[0] !== "Leave",
  );
  const [who, setWho] = useState<DoctorId>(
    staff.find((d) => d.grade === "intern")?.id ?? staff[0]?.id ?? me.id,
  );
  const jobs = s.jobs.filter((j) => scope === "team" || j.who === me.id);
  const open = jobs.filter((j) => !j.done).length;
  const shut = () => {
    setAdding(false);
    setText("");
    setTried(false);
  };
  const aside = (j: (typeof jobs)[number]): ReactNode => (
    <>
      <span className="text-cap text-tk-ink-2">{j.who === me.id ? "You" : shortDr(j.who)}</span>
      <span className={cx("text-cap text-tk-ink-3", NUM)}>
        {j.done ? `done ${j.done}` : `from the ${j.from}`}
      </span>
    </>
  );
  return (
    <>
      <StatRow>
        <Stat label={scope === "mine" ? "Yours to do" : "Team to do"} value={open} />
        <Stat label="Done today" value={jobs.length - open} />
      </StatRow>
      <div className="flex flex-wrap items-center gap-2">
        <Segments
          label="Whose jobs"
          value={scope}
          onChange={setScope}
          options={[
            { value: "mine", label: "Mine" },
            { value: "team", label: "Whole team" },
          ]}
        />
        <span className="ml-auto">
          <Button
            tone="primary"
            icon={<PlusIcon {...ICON} className={ic} />}
            disabledReason={hod ? "Jobs are set on the ward round by the ward doctors" : undefined}
            onClick={() => setAdding(true)}
          >
            Add a job
          </Button>
        </span>
      </div>
      <Card flush>
        <CardHead
          icon={<IC.order {...ICON} className={ic} />}
          title={scope === "mine" ? "Your jobs" : "The team’s jobs"}
          count={open}
          aside="Jobs come from the round card; tick when done"
        />
        <div className="px-3 py-2">
          {hod ? (
            jobs.length ? (
              <ul className="divide-tk-line m-0 list-none divide-y p-0">
                {jobs.map((j) => {
                  const p = patientOf(s, j.patient);
                  return (
                    <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                      <span className="flex min-w-48 flex-1 flex-col">
                        <span
                          className={cx(
                            "text-ui",
                            j.done ? "text-tk-ink-3 line-through" : "text-tk-ink",
                          )}
                        >
                          {j.text}
                        </span>
                        <span className="text-cap text-tk-ink-3">
                          {p.bed} · {p.name}
                        </span>
                      </span>
                      {aside(j)}
                      <Tag state={j.done ? "done" : "todo"}>{j.done ? "Done" : "To do"}</Tag>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState title="None yet." />
            )
          ) : (
            <CheckList
              label={scope === "mine" ? "Your jobs" : "The team’s jobs"}
              empty={scope === "mine" ? "Nothing to do." : "None yet."}
              onToggle={toggleJob}
              items={jobs.map((j) => {
                const p = patientOf(s, j.patient);
                return {
                  id: j.id,
                  title: j.text,
                  done: !!j.done,
                  note: `${p.bed} · ${p.name}`,
                  aside: aside(j),
                };
              })}
            />
          )}
        </div>
      </Card>
      {hod ? (
        <Notice>You are reading the team’s list. The doctor who holds a job ticks it.</Notice>
      ) : null}

      <Dialog
        open={adding}
        onClose={shut}
        title="Add a job"
        size="medium"
        actions={
          <>
            <Button onClick={shut}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                if (!text.trim()) {
                  setTried(true);
                  return;
                }
                addJob(pid, text.trim(), who);
                shut();
              }}
            >
              Add the job
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Patient">
            {(ids) => (
              <Select {...ids} value={pid} onChange={(e) => setPid(e.target.value as PatientId)}>
                {s.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.bed} · {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {JOB_CHIPS.map((c) => (
              <Chip key={c} selected={text === c} onClick={() => setText(text === c ? "" : c)}>
                {c}
              </Chip>
            ))}
          </div>
          <Field label="Job" error={tried && !text.trim() ? "Pick or write the job." : undefined}>
            {(ids) => <Input {...ids} value={text} onChange={(e) => setText(e.target.value)} />}
          </Field>
          <Field label="Who">
            {(ids) => (
              <Select {...ids} value={who} onChange={(e) => setWho(e.target.value as DoctorId)}>
                {staff.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.role}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      </Dialog>
    </>
  );
}

/* ─── Consults ──────────────────────────────────────────────────────────────────────────────────────── */

/** An incoming consult once this team has answered it. */
type Answered = ReviewIn & { reply?: string; answeredBy?: DoctorId; answeredAt?: string };
const consultState = (st: string) =>
  st === "New" || st === "Sent" ? "todo" : st === "Accepted" ? "doing" : "done";

export function ConsultsPage() {
  const { s, mut, me, hod, now, say, openChart } = useDesk();
  const inc = s.consults.filter((r): r is Answered => r.dir === "in");
  const out = s.consults.filter((r): r is ReviewOut => r.dir === "out");
  const [answer, setAnswer] = useState<string | null>(null);
  const [pick, setPick] = useState(REVIEW_ANSWERS[0]!.value);
  const [advice, setAdvice] = useState("");
  const [asking, setAsking] = useState(false);
  const [pid, setPid] = useState<PatientId>(s.patients[0]!.id);
  const [team, setTeam] = useState(REVIEW_TEAMS[0]!);
  const [soon, setSoon] = useState("Today");
  const [question, setQuestion] = useState("");
  const [tried, setTried] = useState(false);
  const target = inc.find((r) => r.id === answer);
  const lock = hod ? "The ward doctors answer and ask for consults" : undefined;
  const shutAsk = () => {
    setAsking(false);
    setQuestion("");
    setTried(false);
  };
  return (
    <>
      <StatRow>
        <Stat label="Asked of your team" value={inc.filter((r) => r.state === "New").length} />
        <Stat label="Waiting for a reply" value={out.filter((r) => r.state === "Sent").length} />
      </StatRow>
      <Card flush>
        <CardHead
          icon={<IC.visit {...ICON} className={ic} />}
          title="Asked of your team"
          count={inc.length}
          aside="Patients on other wards"
        />
        {inc.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {inc.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-3 py-2.5">
                <span className="flex min-w-56 flex-1 flex-col gap-0.5">
                  <span className="text-ui text-tk-ink font-semibold">
                    {r.name} <span className="text-tk-ink-3 font-normal">· {r.who}</span>
                  </span>
                  <span className="text-ui text-tk-ink">{r.question}</span>
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>
                    {r.from} · {r.where} · bed {r.bed} · asked {r.at}
                  </span>
                  {r.reply ? (
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      {r.answeredBy ? shortDr(r.answeredBy) : "Your team"} {r.answeredAt}: {r.reply}
                    </span>
                  ) : null}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Tag state="todo">{r.urgency}</Tag>
                  <Tag state={consultState(r.state)}>{r.state}</Tag>
                  {r.state === "New" ? (
                    <Button
                      size="s"
                      tone="primary"
                      disabledReason={lock}
                      onClick={() => {
                        setPick(REVIEW_ANSWERS[0]!.value);
                        setAdvice("");
                        setAnswer(r.id);
                      }}
                    >
                      Answer
                    </Button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState
              title="No team has asked for you"
              body="A consult from another ward appears here."
            />
          </div>
        )}
      </Card>
      <Card flush>
        <CardHead
          icon={<IC.visit {...ICON} className={ic} />}
          title="Your team asked"
          count={out.length}
        >
          <Button
            size="s"
            icon={<PlusIcon {...ICON} className={ic} />}
            disabledReason={lock}
            onClick={() => setAsking(true)}
          >
            Ask for a consult
          </Button>
        </CardHead>
        {out.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {out.map((r) => {
              const p = patientOf(s, r.patient);
              return (
                <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-3 py-2.5">
                  <span className="flex min-w-56 flex-1 flex-col gap-0.5">
                    <span className="text-ui text-tk-ink font-semibold">{r.to}</span>
                    <span className="text-ui text-tk-ink">{r.question}</span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      For {p.bed} · {p.name} · asked by {shortDr(r.by)} {r.at}
                    </span>
                    {r.reply ? (
                      <span className="text-cap text-tk-ink-2">
                        {r.to}: {r.reply}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Tag state="todo">{r.urgency}</Tag>
                    <Tag state={consultState(r.state)}>{r.state}</Tag>
                    <Button size="s" tone="ghost" onClick={() => openChart(p.id)}>
                      Open the chart
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="p-3">
            <EmptyState
              title="Your team has asked nobody"
              body="Ask another team to see one of your patients."
            />
          </div>
        )}
        {out.some((r) => r.state === "Sent") ? (
          <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-3 py-2">
            <span className="min-w-48 flex-1">
              <Notice>
                Other teams are not connected to this prototype, so no reply arrives by itself.
              </Notice>
            </span>
            <Button
              size="s"
              tone="ghost"
              onClick={() => {
                const r = out.find((x) => x.state === "Sent")!;
                mut((d) => {
                  const x = d.consults.find((y) => y.id === r.id) as ReviewOut;
                  x.state = "Replied";
                  x.reply = /renal/i.test(x.to) ? REVIEW_SIM_REPLY.renal : REVIEW_SIM_REPLY.other;
                });
                say(`${r.to} replied`);
              }}
            >
              Demo: simulate their reply
            </Button>
          </div>
        ) : null}
      </Card>

      <Dialog
        open={!!target}
        onClose={() => setAnswer(null)}
        title={target ? `Consult · ${target.name}` : "Consult"}
        description={target ? `${target.from} · ${target.where}` : undefined}
        size="medium"
        actions={
          <>
            <Button onClick={() => setAnswer(null)}>Cancel</Button>
            <Button
              tone="primary"
              disabledReason={
                pick.startsWith("Advice only") && !advice.trim()
                  ? "Write the advice first"
                  : undefined
              }
              onClick={() => {
                const r = target!;
                const adviceOnly = pick.startsWith("Advice only");
                mut((d) => {
                  const x = d.consults.find((y) => y.id === r.id) as Answered;
                  x.state = adviceOnly ? "Replied" : "Accepted";
                  x.reply = [adviceOnly ? "" : pick, advice.trim()].filter(Boolean).join(". ");
                  x.answeredBy = me.id;
                  x.answeredAt = now;
                });
                say(`Answered ${r.from}`);
                setAnswer(null);
              }}
            >
              Send the answer
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-ui text-tk-ink m-0">{target?.question}</p>
          <RadioGroup
            label="Your answer"
            value={pick}
            onChange={setPick}
            options={REVIEW_ANSWERS}
          />
          <Field label="Advice or note" optional={!pick.startsWith("Advice only")}>
            {(ids) => (
              <Textarea
                {...ids}
                rows={3}
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
              />
            )}
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={asking}
        onClose={shutAsk}
        title="Ask for a consult"
        size="medium"
        actions={
          <>
            <Button onClick={shutAsk}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                if (!question.trim()) {
                  setTried(true);
                  return;
                }
                mut((d) => {
                  d.seq += 1;
                  d.consults.unshift({
                    id: `v-${d.seq}`,
                    dir: "out",
                    patient: pid,
                    to: team,
                    question: question.trim(),
                    urgency: soon,
                    at: now,
                    by: me.id,
                    state: "Sent",
                  });
                });
                say(`Consult asked of ${team}`);
                shutAsk();
              }}
            >
              Send
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Patient">
            {(ids) => (
              <Select {...ids} value={pid} onChange={(e) => setPid(e.target.value as PatientId)}>
                {s.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.bed} · {p.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Which team">
            {(ids) => (
              <Select {...ids} value={team} onChange={(e) => setTeam(e.target.value)}>
                {REVIEW_TEAMS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">How soon</span>
            <Segments
              label="How soon"
              value={soon}
              onChange={setSoon}
              options={REVIEW_URGENCY.map((u) => ({ value: u, label: u }))}
            />
          </div>
          <Field
            label="Question"
            error={tried && !question.trim() ? "Write the question." : undefined}
          >
            {(ids) => (
              <Textarea
                {...ids}
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            )}
          </Field>
        </div>
      </Dialog>
    </>
  );
}
