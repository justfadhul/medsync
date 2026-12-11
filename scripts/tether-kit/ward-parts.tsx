/**
 * Parts every ward page shares, so the same thing looks and behaves the same wherever it appears: the score,
 * the patient summary, and the one plan-by-problem list (keep, change or stop each order).
 */
import type { PatientId } from "./ward-data";
import type { OrderX } from "./ward-store";
import type { ReactNode } from "react";
import { useState } from "react";
import { PlusIcon } from "lucide-react";

import {
  Button,
  Chip,
  cx,
  Dialog,
  Field,
  FlagTiles,
  IC,
  ICON,
  Input,
  NUM,
  ScoreChip,
  Segments,
  Select,
  StatusTag,
  Tag,
  TrendChip,
} from "@/components/tether-kit";
import {
  ACVPU_LABEL,
  news2Points,
  NURSE_SAYS,
  ORDER_DECISIONS,
  ORDER_STOP_REASONS,
  PENDING_LABEL,
  PROBLEM_CHIPS,
  vitalDirection,
} from "./ward-data";
import {
  draftStopMed,
  openCalls,
  orderTag,
  patientOf,
  pendingLabs,
  scoreOf,
  useDesk,
} from "./ward-store";

const ic = "size-3.5";

/** NEWS2 with its level word: never the colour alone. */
export function Score({ pid, word = true }: { pid: PatientId; word?: boolean }) {
  const { s } = useDesk();
  const n = scoreOf(patientOf(s, pid));
  if (n.none)
    return (
      <span className="text-cap text-tk-ink-2">{word ? "NEWS2 not scored" : "Not scored"}</span>
    );
  return (
    <span className="inline-flex items-center gap-1.5">
      <ScoreChip value={n.score} tone={n.tone} label={`NEWS2 ${n.score}, ${n.word}`} />
      {word ? <span className="text-cap text-tk-ink-2">{n.word}</span> : null}
    </span>
  );
}

/** A small titled block inside a card. */
export function Block({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-cap text-tk-ink-3 m-0 font-medium">{title}</h4>
        {aside ? (
          <span className="ml-auto flex flex-wrap items-center gap-1.5">{aside}</span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** The latest vitals as chips, each with its direction word and the value before it. */
export function VitalChips({ pid }: { pid: PatientId }) {
  const { s } = useDesk();
  const p = patientOf(s, pid);
  const v = p.vitals[p.vitals.length - 1];
  const was = p.vitals[p.vitals.length - 2];
  if (!v) return <span className="text-cap text-tk-ink-3">No vitals recorded</span>;
  const pts = news2Points(v);
  const rows: { label: string; value: string; pts: number; dir?: string; was?: string }[] = [
    {
      label: "Breathing",
      value: `${v.rr}`,
      pts: pts[0]!,
      dir: vitalDirection("rr", v.rr),
      was: was && `${was.rr}`,
    },
    {
      label: "SpO₂",
      value: `${v.spo2}%`,
      pts: pts[1]!,
      dir: vitalDirection("spo2", v.spo2),
      was: was && `${was.spo2}%`,
    },
    { label: "Oxygen", value: v.o2 ? "on" : "room air", pts: pts[2]! },
    {
      label: "BP",
      value: `${v.sbp}/${v.dbp}`,
      pts: pts[3]!,
      dir: vitalDirection("sbp", v.sbp),
      was: was && `${was.sbp}/${was.dbp}`,
    },
    {
      label: "Pulse",
      value: `${v.hr}`,
      pts: pts[4]!,
      dir: vitalDirection("hr", v.hr),
      was: was && `${was.hr}`,
    },
    { label: "Alertness", value: ACVPU_LABEL[v.avpu], pts: pts[5]! },
    {
      label: "Temp",
      value: `${v.temp.toFixed(1)}°`,
      pts: pts[6]!,
      dir: vitalDirection("temp", v.temp),
      was: was && `${was.temp.toFixed(1)}°`,
    },
  ];
  return (
    <div className="flex flex-col gap-1">
      <FlagTiles
        label={`Vitals taken ${v.t}`}
        items={rows.map((r) => ({
          label: r.label,
          value: r.value,
          flag: r.pts >= 3 ? "critical" : r.pts > 0 ? "caution" : null,
          word: r.dir || (r.pts > 0 ? `scores ${r.pts}` : undefined),
          was: r.was && was ? `was ${r.was} at ${was.t}` : undefined,
        }))}
      />
      <span className={cx("text-micro text-tk-ink-3", NUM)}>
        Set taken {v.t} · {v.d}
      </span>
    </div>
  );
}

/** Each vital's latest value with its direction and a line through every set recorded (the kit's TrendChip). */
export function VitalTrends({ pid }: { pid: PatientId }) {
  const { s } = useDesk();
  const p = patientOf(s, pid);
  const v = p.vitals[p.vitals.length - 1];
  const was = p.vitals[p.vitals.length - 2];
  if (!v) return <span className="text-cap text-tk-ink-3">No vitals recorded</span>;
  const pts = news2Points(v);
  const tone = (n: number) => (n >= 3 ? "critical" : n > 0 ? "caution" : null);
  const one = (
    label: string,
    key: "rr" | "spo2" | "hr" | "sbp" | "temp",
    i: number,
    unit?: string,
  ) => (
    <TrendChip
      key={key}
      label={label}
      value={v[key]}
      unit={unit}
      prev={was?.[key]}
      prevAt={was?.t}
      series={p.vitals.map((x) => x[key])}
      flag={tone(pts[i]!)}
      word={pts[i]! > 0 ? vitalDirection(key, v[key]) || `scores ${pts[i]}` : undefined}
    />
  );
  return (
    <div className="flex flex-wrap gap-1.5">
      {one("Breathing", "rr", 0, "/min")}
      {one("SpO₂", "spo2", 1, "%")}
      {one("Systolic BP", "sbp", 3)}
      {one("Pulse", "hr", 4)}
      {one("Temp", "temp", 6, "°")}
    </div>
  );
}

/** What a doctor needs before deciding: complaint, diagnosis, the nurse's words, vitals, results. */
export function PatientSummary({ pid, vitals = true }: { pid: PatientId; vitals?: boolean }) {
  const { s, ask, openChart } = useDesk();
  const p = patientOf(s, pid);
  const e = s.encounters[pid];
  const open = e.differentials.filter((d) => d.state === "open");
  const out = e.differentials.filter((d) => d.state === "excluded");
  const back = p.labs.filter((l) => l.state === "back");
  const pend = pendingLabs(p);
  const calling = openCalls(s).some((c) => c.patient === pid && !c.fromDoctor);
  return (
    <div className="flex flex-col gap-3">
      <dl className="m-0 grid gap-x-4 gap-y-2 @2xl:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-cap text-tk-ink-3">Presenting complaint</dt>
          <dd className="text-ui text-tk-ink m-0">{e.complaint}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-cap text-tk-ink-3">Diagnosis</dt>
          <dd className="text-ui text-tk-ink m-0 flex flex-wrap items-center gap-1.5">
            <span className="font-medium">{e.diagnosis}</span>
            <Tag state={e.status === "Final" ? "done" : "doing"}>{e.status}</Tag>
          </dd>
        </div>
        {e.associated.length ? (
          <div className="flex flex-col gap-0.5">
            <dt className="text-cap text-tk-ink-3">Associated</dt>
            <dd className="text-ui text-tk-ink-2 m-0">{e.associated.join(" · ")}</dd>
          </div>
        ) : null}
        {e.differentials.length ? (
          <div className="flex flex-col gap-0.5">
            <dt className="text-cap text-tk-ink-3">Differentials</dt>
            <dd className="text-ui text-tk-ink-2 m-0">
              {open.length ? `Still open: ${open.map((d) => d.name).join(", ")}` : "None open"}
              {out.length ? ` · excluded: ${out.map((d) => d.name).join(", ")}` : ""}
            </dd>
          </div>
        ) : null}
      </dl>
      <Block
        title="The nurse says"
        aside={calling ? <Tag state="doing">Calling now</Tag> : undefined}
      >
        <p className="text-ui text-tk-ink m-0">{NURSE_SAYS[pid]}</p>
      </Block>
      {vitals ? (
        <Block title="Latest vitals">
          <VitalChips pid={pid} />
        </Block>
      ) : null}
      <Block
        title="Results"
        aside={
          <Button size="s" tone="link" onClick={() => openChart(pid, "results")}>
            Full panels
          </Button>
        }
      >
        {back.length || pend.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {back.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-1.5">
                <span className="text-ui text-tk-ink">{l.test}</span>
                {l.result ? <span className="text-cap text-tk-ink-2">{l.result}</span> : null}
                {l.critical ? (
                  <StatusTag tone="critical">Critical</StatusTag>
                ) : l.abnormal ? (
                  <StatusTag tone="caution">Outside the range</StatusTag>
                ) : null}
                {l.abnormal && !l.seen ? (
                  <Button size="s" onClick={() => ask({ kind: "seen", pid, lab: l.id })}>
                    Mark {l.test} seen
                  </Button>
                ) : l.seen ? (
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>seen {l.seen.t}</span>
                ) : null}
              </li>
            ))}
            {pend.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-1.5">
                <span className="text-ui text-tk-ink-2">{l.test}</span>
                <Tag state="todo">{PENDING_LABEL[l.state as "take" | "taken" | "sent"]}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-cap text-tk-ink-3">No tests ordered</span>
        )}
      </Block>
    </div>
  );
}

/**
 * The plan, one problem at a time. Used on the round, the chart, the daily review and handover, always with
 * the same three decisions. `readOnly` shows the plan without them.
 */
export function PlanByProblem({ pid, readOnly }: { pid: PatientId; readOnly?: boolean }) {
  const { s, mut, me, say, ask, now, hod } = useDesk();
  const p = patientOf(s, pid);
  const plan = s.plan[pid];
  const locked = readOnly || hod;
  const [stop, setStop] = useState<{ pr: number; o: OrderX } | null>(null);
  const [why, setWhy] = useState("No longer needed");
  const [change, setChange] = useState<{ pr: number; o: OrderX } | null>(null);
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [chip, setChip] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [tried, setTried] = useState(false);

  const decide = (pr: number, o: OrderX, v: "keep" | "change" | "stop") => {
    if (v === "keep") {
      mut((d) => {
        d.plan[pid][pr]!.orders.find((x) => x.id === o.id)!.decision = "keep";
      });
    } else if (v === "stop") {
      setWhy("No longer needed");
      setStop({ pr, o });
    } else if (o.kind === "med" && o.med) {
      ask({ kind: "rx", pid, replace: o.med, problem: pr });
    } else {
      setText(o.text);
      setChange({ pr, o });
    }
  };
  const closeNew = () => {
    setAdding(false);
    setChip(null);
    setName("");
    setLine("");
    setTried(false);
  };

  return (
    <div className="flex flex-col gap-3">
      {plan.map((pr, i) => (
        <section key={pr.name} className="rounded-card border-tk-line border">
          <header className="border-tk-line flex flex-wrap items-start gap-2 border-b px-3 py-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui text-tk-ink font-semibold">{pr.name}</span>
              {pr.summary ? <span className="text-cap text-tk-ink-2">{pr.summary}</span> : null}
            </span>
            {locked ? null : (
              <Button
                size="s"
                icon={<PlusIcon {...ICON} className={ic} />}
                onClick={() => ask({ kind: "order", pid, problem: i })}
              >
                Order
              </Button>
            )}
          </header>
          {pr.orders.length ? (
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {pr.orders.map((o) => {
                const t = orderTag(p, o);
                return (
                  <li
                    key={o.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2"
                  >
                    <span className="flex min-w-48 flex-1 flex-col">
                      <span
                        className={cx(
                          "text-ui",
                          o.stopped ? "text-tk-ink-3 line-through" : "text-tk-ink",
                        )}
                      >
                        {o.text}
                      </span>
                      {o.stopped ? (
                        <span className="text-cap text-tk-ink-3">
                          Stopped {o.stopped.at}
                          {o.stopped.why ? ` · ${o.stopped.why}` : ""}
                        </span>
                      ) : o.note ? (
                        <span className="text-cap text-tk-ink-3">{o.note}</span>
                      ) : o.added ? (
                        <span className="text-cap text-tk-ink-3">Added {o.added}</span>
                      ) : null}
                    </span>
                    {o.stopped ? null : <Tag state={t.state}>{t.words}</Tag>}
                    {locked || o.stopped ? null : (
                      <Segments
                        label={`Decision for ${o.text}`}
                        value={(o.decision ?? "") as "keep" | "change" | "stop"}
                        onChange={(v) => decide(i, o, v)}
                        options={ORDER_DECISIONS}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
              No orders under this problem yet.
            </p>
          )}
        </section>
      ))}
      {locked ? null : (
        <div>
          <Button
            size="s"
            icon={<IC.flag {...ICON} className={ic} />}
            onClick={() => setAdding(true)}
          >
            Add a problem
          </Button>
        </div>
      )}

      <Dialog
        open={!!stop}
        onClose={() => setStop(null)}
        title={stop ? `Stop · ${stop.o.text}` : "Stop"}
        description={p.name}
        size="medium"
        actions={
          <>
            <Button onClick={() => setStop(null)}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                const x = stop!;
                mut((d) => {
                  if (x.o.kind === "med" && x.o.med) draftStopMed(d, pid, x.o.med, me.id, why);
                  const o = d.plan[pid][x.pr]!.orders.find((y) => y.id === x.o.id)!;
                  o.decision = "stop";
                  o.stopped = { at: now, by: me.id, why: x.o.kind === "med" ? why : undefined };
                });
                say(`Stopped: ${x.o.text}`);
                setStop(null);
              }}
            >
              Stop the order
            </Button>
          </>
        }
      >
        {stop?.o.kind === "med" ? (
          <Field label="Why" hint="It also stops on the treatment chart, and the nurse sees it.">
            {(ids) => (
              <Select {...ids} value={why} onChange={(e) => setWhy(e.target.value)}>
                {ORDER_STOP_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <p className="text-ui text-tk-ink-2 m-0">
            The order leaves the nurse’s plan. It stays on this list, struck through, with the time.
          </p>
        )}
      </Dialog>

      <Dialog
        open={!!change}
        onClose={() => setChange(null)}
        title={change ? `Change · ${plan[change.pr]?.name}` : "Change"}
        description={p.name}
        size="medium"
        actions={
          <>
            <Button onClick={() => setChange(null)}>Cancel</Button>
            <Button
              tone="primary"
              disabledReason={text.trim() ? undefined : "Write the order first"}
              onClick={() => {
                const x = change!;
                mut((d) => {
                  const o = d.plan[pid][x.pr]!.orders.find((y) => y.id === x.o.id)!;
                  o.text = text.trim();
                  o.decision = "change";
                });
                say(`Changed: ${text.trim()}`);
                setChange(null);
              }}
            >
              Save the change
            </Button>
          </>
        }
      >
        <Field label="Order">
          {(ids) => <Input {...ids} value={text} onChange={(e) => setText(e.target.value)} />}
        </Field>
      </Dialog>

      <Dialog
        open={adding}
        onClose={closeNew}
        title={`New problem · ${p.name}`}
        size="medium"
        actions={
          <>
            <Button onClick={closeNew}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                const n = name.trim() || chip;
                if (!n) {
                  setTried(true);
                  return;
                }
                mut((d) => {
                  d.plan[pid].push({ name: n, summary: line.trim() || undefined, orders: [] });
                });
                say(`Problem added: ${n}`);
                closeNew();
              }}
            >
              Add the problem
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PROBLEM_CHIPS.map((c) => (
              <Chip key={c} selected={chip === c} onClick={() => setChip(chip === c ? null : c)}>
                {c}
              </Chip>
            ))}
          </div>
          <Field
            label="Or write it"
            error={tried && !name.trim() && !chip ? "Pick or write a problem." : undefined}
          >
            {(ids) => <Input {...ids} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Plan in a line" optional>
            {(ids) => <Input {...ids} value={line} onChange={(e) => setLine(e.target.value)} />}
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
