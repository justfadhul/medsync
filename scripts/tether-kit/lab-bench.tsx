/**
 * Today, Needs you and Bench (real workspace: /lab, /lab/needs-you, /lab/bench). Bench has the real queues: To
 * receive, To result, Preliminary, Released today, Rejected and Downtime entry. A result is released only past the
 * four gates the real bench shows ("Before release": units, QC, delta, critical). Automatic critical flagging is
 * off in the sample, as it is in the real lab until the rules are signed: a result is marked critical by hand.
 */
import type { Ask, LabState, Spec, Stage } from "./lab-data";
import { useState } from "react";

import {
  Button,
  Checkbox,
  Code,
  CriticalResult,
  DataTable,
  EmptyState,
  Label,
  NumberInput,
  RadioGroup,
  Segments,
  Stat,
  StatRow,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  PickField,
  Quiet,
  Sub,
  TextField,
  Views,
  Who,
} from "./desk-frame";
import {
  analyser,
  ANALYSERS,
  NOW,
  onHold,
  ptLine,
  PTS,
  qcToday,
  STAGE_WORD,
  test,
  UNIT,
  useLab,
} from "./lab-data";

/* ─── Needs you ─────────────────────────────────────────────────────────────────────────────────────── */

export type NeedKind = "Results" | "Quality" | "Send-outs" | "Set-up";
export interface Need {
  key: string;
  kind: NeedKind;
  group: "Now" | "Waiting on the lab" | "Today";
  title: string;
  sub: string;
  act: string;
  ask: Ask;
  leadOnly?: boolean;
}
const partnerName = (s: LabState, id: string) => s.partners.find((p) => p.id === id)?.name ?? id;

export function needs(s: LabState): Need[] {
  const out: Need[] = [];
  for (const sp of s.specs)
    if (sp.critical && !sp.critical.ack)
      out.push({
        key: `cr${sp.id}`,
        kind: "Results",
        group: "Now",
        title: `Critical result not acknowledged: ${test(sp.test).name}, ${PTS[sp.pt]!.name}`,
        sub: `${sp.id} · released ${sp.critical.at} · ${sp.critical.calls.length} ${sp.critical.calls.length === 1 ? "call" : "calls"} logged, nobody reached`,
        act: "Log a call",
        ask: { kind: "call", id: sp.id },
      });
  for (const sp of s.specs)
    if (sp.delta === "held")
      out.push({
        key: `dl${sp.id}`,
        kind: "Results",
        group: "Now",
        title: `Held by the delta rule: ${test(sp.test).name}, ${PTS[sp.pt]!.name}`,
        sub: `${sp.id} · differs from the last result · cannot be released until someone decides`,
        act: "Decide",
        ask: { kind: "delta", id: sp.id },
      });
  for (const r of s.runs.filter((x) => x.result === "outside" && !x.fixed))
    out.push({
      key: r.id,
      kind: "Quality",
      group: "Now",
      title: `${analyser(r.analyser).name} is on hold: control outside limits`,
      sub: `${r.id} · ${test(r.test).name} ${r.level} · ${r.at} · its results cannot be released`,
      act: "Open the run",
      ask: { kind: "qcfix", id: r.id },
    });
  for (const u of s.unmatched.filter((x) => !x.matched))
    out.push({
      key: u.id,
      kind: "Send-outs",
      group: "Waiting on the lab",
      title: `A result from ${partnerName(s, u.partner)} matches no patient`,
      sub: `${u.ref} · ${test(u.test).name} · arrived ${u.arrived}`,
      act: "Resolve",
      ask: { kind: "match", id: u.id },
    });
  for (const so of s.sendouts.filter((x) => x.overdue && !x.followed && x.stage !== "matched"))
    out.push({
      key: so.id,
      kind: "Send-outs",
      group: "Waiting on the lab",
      title: `Overdue at ${partnerName(s, so.partner)}: ${test(so.test).name}, ${PTS[so.pt]!.name}`,
      sub: `${so.id} · was due ${so.due}`,
      act: "Follow up",
      ask: { kind: "follow", id: so.id },
    });
  for (const l of s.lots.filter((x) => x.state === "new"))
    out.push({
      key: l.id,
      kind: "Quality",
      group: "Today",
      title: `New lot to start: ${l.name} ${l.lot}`,
      sub: `${l.onHand} on hand · expires ${l.expires} · checked against the lot in use before patients`,
      act: "Start",
      ask: { kind: "lot", id: l.id },
    });
  for (const g of s.signs.filter((x) => !x.signed))
    out.push({
      key: g.id,
      kind: "Set-up",
      group: "Today",
      title: `Waiting for a signature: ${g.title}`,
      sub: `${g.group} · written by ${g.by}`,
      act: "Review and sign",
      ask: { kind: "sign", id: g.id },
      leadOnly: true,
    });
  return out;
}

function NeedRows({ items, label }: { items: Need[]; label: string }) {
  const { setAsk, lead } = useLab();
  return (
    <Lines label={label}>
      {items.map((n, i) => (
        <Line
          key={n.key}
          title={n.title}
          note={n.sub}
          tags={
            <>
              <Label>{n.kind}</Label>
              {n.leadOnly && !lead ? <Tag>For the lab lead</Tag> : null}
            </>
          }
          action={
            <Button
              size="s"
              tone={i === 0 && n.group === "Now" ? "primary" : "secondary"}
              aria-label={`${n.act}: ${n.title}`}
              onClick={() => setAsk(n.ask)}
            >
              {n.act}
            </Button>
          }
        />
      ))}
    </Lines>
  );
}

export function NeedsPage() {
  const { s } = useLab();
  const [f, setF] = useState<"All" | NeedKind>("All");
  const all = needs(s);
  const rows = all.filter((n) => f === "All" || n.kind === f);
  const n = (k: NeedKind) => all.filter((x) => x.kind === k).length;
  return (
    <>
      <Views
        label="Show"
        value={f}
        onChange={setF}
        tabs={[
          { value: "All", label: "All", count: all.length },
          { value: "Results", label: "Results", count: n("Results") },
          { value: "Quality", label: "Quality", count: n("Quality") },
          { value: "Send-outs", label: "Send-outs", count: n("Send-outs") },
          { value: "Set-up", label: "Set-up", count: n("Set-up") },
        ]}
      />
      {rows.length ? (
        (["Now", "Waiting on the lab", "Today"] as const).map((g) => {
          const items = rows.filter((x) => x.group === g);
          return items.length ? (
            <Panel key={g} title={g} count={items.length}>
              <NeedRows items={items} label={g} />
            </Panel>
          ) : null;
        })
      ) : (
        <EmptyState
          title="Nothing needs you"
          body="Critical calls, held results, QC holds, unmatched send-outs, new lots and signatures appear here."
        />
      )}
    </>
  );
}

/* ─── Today ─────────────────────────────────────────────────────────────────────────────────────────── */

function Critical({ sp }: { sp: Spec }) {
  const { setAsk } = useLab();
  const c = sp.critical!;
  const last = c.calls[c.calls.length - 1];
  return (
    <CriticalResult
      word="Critical"
      result={{
        key: sp.id,
        name: `${test(sp.test).name} · ${ptLine(sp.pt)}`,
        value: sp.value ?? "",
        unit: UNIT,
      }}
      told={
        last
          ? `Last call ${last.at} to ${last.to}: ${last.outcome === "reached" ? "reached" : "no answer"}`
          : "No call logged yet"
      }
      acknowledged={c.ack}
      action={
        c.ack ? undefined : (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "call", id: sp.id })}>
            Log a call
          </Button>
        )
      }
    />
  );
}

export function TodayPage() {
  const { s, go } = useLab();
  const n = (st: Stage) => s.specs.filter((x) => x.stage === st).length;
  const all = needs(s);
  const now = all.filter((x) => x.group === "Now");
  const crit = s.specs.filter((x) => x.critical);
  const sections = ["Section A", "Section B"];
  return (
    <>
      <StatRow>
        <Stat label="To receive" value={n("to_receive")} />
        <Stat
          label="To result"
          value={n("to_result")}
          note={`${s.specs.filter((x) => x.stage === "to_result" && x.urgent).length} urgent`}
        />
        <Stat label="Preliminary" value={n("prelim")} />
        <Stat label="Released today" value={n("released")} />
      </StatRow>
      {crit.length ? (
        <Panel
          title="Critical results"
          count={crit.filter((x) => !x.critical!.ack).length}
          aside="Each one is phoned through and read back. It stays here until someone acknowledges it."
          pad
        >
          {crit.map((sp) => (
            <Critical key={sp.id} sp={sp} />
          ))}
        </Panel>
      ) : null}
      <Panel
        title="Needs you now"
        count={now.length}
        actions={
          <Button size="s" tone="ghost" onClick={() => go("needs")}>
            All {all.length} in Needs you
          </Button>
        }
      >
        {now.length ? (
          <NeedRows items={now} label="Needs you now" />
        ) : (
          <Quiet>Nothing is urgent. The rest is in Needs you.</Quiet>
        )}
      </Panel>
      <div className="grid items-start gap-3 @3xl:grid-cols-2">
        <Panel title="The bench by section" aside="Open specimens only">
          <DataTable
            label="The bench by section"
            rows={sections}
            rowKey={(x) => x}
            columns={[
              { key: "s", head: "Section", primary: true, cell: (x) => x },
              ...(["to_receive", "to_result", "prelim"] as const).map((st) => ({
                key: st,
                head: STAGE_WORD[st],
                align: "right" as const,
                cell: (x: string) =>
                  s.specs.filter((sp) => sp.stage === st && test(sp.test).section === x).length,
              })),
            ]}
          />
          <div className="p-3 pt-1">
            <Button size="s" onClick={() => go("bench")}>
              Open the bench
            </Button>
          </div>
        </Panel>
        <Panel title="Quality control today" aside="A machine on hold releases nothing.">
          <Lines label="Quality control today">
            {ANALYSERS.filter((a) => a.id !== "man").map((a) => {
              const hold = onHold(s, a.id);
              const run = qcToday(s, a.id);
              return (
                <Line
                  key={a.id}
                  title={a.name}
                  note={`${a.section} · ${run ? `last run ${run.at.replace("today ", "")}` : "no run today"}`}
                  tags={
                    <Tag state={hold ? "doing" : run ? "done" : "todo"}>
                      {hold ? "On hold" : run ? "QC within limits" : "QC not run"}
                    </Tag>
                  }
                  action={
                    <Button
                      size="s"
                      tone="ghost"
                      aria-label={`QC runs for ${a.name}`}
                      onClick={() => go("quality", "runs")}
                    >
                      QC runs
                    </Button>
                  }
                />
              );
            })}
          </Lines>
        </Panel>
      </div>
    </>
  );
}

/* ─── Bench ─────────────────────────────────────────────────────────────────────────────────────────── */

type BenchView = Stage | "downtime";

/** The four gates the real bench shows before a release. None is judged from a number in this preview. */
export function gates(s: LabState, sp: Spec) {
  const t = test(sp.test);
  const hold = onHold(s, t.on);
  const run = qcToday(s, t.on);
  return [
    { id: "units", label: "Units", ok: true, word: `Fixed by the test: ${UNIT}` },
    {
      id: "qc",
      label: "QC",
      ok: t.on === "man" || (!hold && !!run),
      word:
        t.on === "man"
          ? "Manual bench: no machine gate"
          : hold
            ? `${analyser(t.on).name} is on hold`
            : run
              ? `Within limits at ${run.at.replace("today ", "")}`
              : "No QC run today",
    },
    {
      id: "delta",
      label: "Delta",
      ok: sp.delta !== "held",
      word:
        sp.delta === "held"
          ? "Held: decide first"
          : sp.delta === "accepted"
            ? "Decided: the change is accepted"
            : sp.prev
              ? "Not held. The last result is shown: compare it yourself"
              : "No earlier result",
    },
    {
      id: "critical",
      label: "Critical",
      ok: true,
      word: "Automatic flagging is off: mark it by hand",
    },
  ];
}

export function BenchPage() {
  const { s, setAsk, view, setView } = useLab();
  const v = view("bench", "to_receive") as BenchView;
  const [section, setSection] = useState("all");
  const n = (st: Stage) => s.specs.filter((x) => x.stage === st).length;
  const rows = s.specs
    .filter((x) => x.stage === v && (section === "all" || test(x.test).section === section))
    .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent));
  const act = (sp: Spec) =>
    sp.stage === "to_receive"
      ? { label: "Receive", ask: { kind: "receive", id: sp.id } as Ask }
      : sp.stage === "to_result"
        ? { label: "Enter the result", ask: { kind: "result", id: sp.id } as Ask }
        : sp.stage === "prelim"
          ? { label: "Review", ask: { kind: "result", id: sp.id } as Ask }
          : { label: "Open", ask: { kind: "view", id: sp.id } as Ask };
  const down = s.specs.filter((x) => x.downtime);
  return (
    <>
      <Views
        label="Bench queues"
        value={v}
        onChange={(x) => setView("bench", x)}
        tabs={[
          { value: "to_receive", label: "To receive", count: n("to_receive") },
          { value: "to_result", label: "To result", count: n("to_result") },
          { value: "prelim", label: "Preliminary", count: n("prelim") },
          { value: "released", label: "Released today" },
          { value: "rejected", label: "Rejected" },
          { value: "downtime", label: "Downtime entry" },
        ]}
        end={
          v === "downtime" ? undefined : (
            <Segments
              label="Section"
              value={section}
              onChange={setSection}
              options={[
                { value: "all", label: "All" },
                { value: "Section A", label: "Section A" },
                { value: "Section B", label: "Section B" },
                { value: "Sent out", label: "Sent out" },
              ]}
            />
          )
        }
      />
      {v === "downtime" ? (
        <Panel
          title="Downtime entry"
          count={down.length}
          aside="Results written on paper while the system was down, typed in afterwards."
          actions={
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "downtime" })}>
              Enter a result from paper
            </Button>
          }
        >
          {down.length ? (
            <Lines label="Entered after downtime">
              {down.map((sp) => (
                <Line
                  key={sp.id}
                  title={`${test(sp.test).name} · ${ptLine(sp.pt)}`}
                  note={`${sp.id} · ${sp.value} ${UNIT} · typed in by ${sp.by} at ${sp.at}`}
                  tags={
                    <>
                      <Tag>Entered after downtime</Tag>
                      <Tag state={sp.stage === "released" ? "done" : "doing"}>
                        {STAGE_WORD[sp.stage]}
                      </Tag>
                    </>
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>
              Nothing entered from paper today. A result typed in here waits as preliminary and is
              marked for good as entered after downtime.
            </Quiet>
          )}
        </Panel>
      ) : (
        <Panel
          title={STAGE_WORD[v as Stage]}
          count={rows.length}
          aside={
            v === "to_receive" || v === "to_result" ? "Urgent first, then oldest first" : undefined
          }
        >
          <DataTable
            label={STAGE_WORD[v as Stage]}
            rows={rows}
            rowKey={(x) => x.id}
            empty={<EmptyState title="Nothing in this queue." />}
            columns={[
              {
                key: "id",
                head: "Specimen",
                cell: (x) => (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Code>{x.id}</Code>
                    {x.urgent ? <Tag state="doing">Urgent</Tag> : null}
                  </span>
                ),
              },
              {
                key: "pt",
                head: "Patient",
                primary: true,
                cell: (x) => <Who name={PTS[x.pt]!.name} id={PTS[x.pt]!.no} more={x.from} />,
              },
              {
                key: "test",
                head: "Test",
                cell: (x) => (
                  <span className="flex flex-col">
                    <span className="text-tk-ink font-medium">{test(x.test).name}</span>
                    <span className="text-cap text-tk-ink-3">
                      {test(x.test).section} · {analyser(test(x.test).on).name}
                    </span>
                  </span>
                ),
              },
              { key: "col", head: "Collected", cell: (x) => x.collected },
              ...(v === "prelim" || v === "released"
                ? [
                    {
                      key: "val",
                      head: "Result",
                      cell: (x: Spec) => (
                        <span className="flex flex-col gap-0.5">
                          <span>
                            {x.value} {test(x.test).id === "d" ? "" : UNIT}
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {x.delta === "held" ? (
                              <Tag state="doing">Held by the delta rule</Tag>
                            ) : null}
                            {x.critical ? (
                              <Tag state={x.critical.ack ? "done" : "doing"}>
                                {x.critical.ack
                                  ? "Critical, acknowledged"
                                  : "Critical, not acknowledged"}
                              </Tag>
                            ) : null}
                            {x.downtime ? <Tag>Entered after downtime</Tag> : null}
                          </span>
                        </span>
                      ),
                    },
                  ]
                : []),
              ...(v === "rejected"
                ? [
                    {
                      key: "why",
                      head: "Why",
                      cell: (x: Spec) => `${x.rejected} · ${x.by}, ${x.at}`,
                    },
                  ]
                : []),
              {
                key: "act",
                head: "Action",
                cell: (x) => (
                  <Button
                    size="s"
                    tone={
                      x === rows[0] && (v === "to_receive" || v === "to_result")
                        ? "primary"
                        : "secondary"
                    }
                    aria-label={`${act(x).label}: ${x.id}`}
                    onClick={() => setAsk(act(x).ask)}
                  >
                    {act(x).label}
                  </Button>
                ),
              },
            ]}
          />
        </Panel>
      )}
    </>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────────────────────────────────── */

const REJECT = [
  "Unlabelled",
  "Details do not match the request",
  "Wrong container",
  "Not enough to test",
  "Leaked on the way",
];

function SpecInset({ sp }: { sp: Spec }) {
  return (
    <Inset>
      <span className="font-medium">
        {PTS[sp.pt]!.name} · <Code>{PTS[sp.pt]!.no}</Code>
      </span>
      <span className="text-cap text-tk-ink-2">
        {test(sp.test).name} · <Code>{sp.id}</Code> · from {sp.from} · collected {sp.collected}
        {sp.urgent ? " · urgent" : ""}
      </span>
    </Inset>
  );
}

function ReceiveDialog({ sp, onClose }: { sp: Spec; onClose: () => void }) {
  const { mut, say, me } = useLab();
  const [same, setSame] = useState(false);
  const [state, setState] = useState<string | null>(null);
  const reject = !!state && state !== "ok";
  const t = test(sp.test);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Receive a specimen"
      description="Check the label against the request before anything else."
      submit={reject ? "Reject the specimen" : "Accept"}
      missing={
        !state
          ? "Say what state it arrived in"
          : !reject && !same
            ? "Check two identifiers first"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === sp.id)!;
          x.by = me;
          x.at = NOW.time;
          d.seq += 1;
          if (reject) {
            x.stage = "rejected";
            x.rejected = state!;
            d.ncs.unshift({
              id: `NC-${d.seq}`,
              title: `${state} specimen from ${x.from}`,
              kind: "Before the test",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
            });
          } else if (t.sendOut) {
            d.specs = d.specs.filter((y) => y.id !== sp.id);
            const p = d.partners.find((q) => q.tests.includes(sp.test)) ?? d.partners[0]!;
            d.sendouts.unshift({
              id: `SO-${d.seq}`,
              pt: sp.pt,
              test: sp.test,
              partner: p.id,
              stage: "to_pack",
              due: "Wed 16 Dec",
            });
          } else x.stage = "to_result";
        });
        say(
          reject
            ? "Rejected. The requester is told, and a nonconformity is open."
            : t.sendOut
              ? "Accepted. It is a send-out: on the Send-outs board, to pack."
              : "Accepted. It is in To result.",
        );
        onClose();
      }}
    >
      <SpecInset sp={sp} />
      <Checkbox
        label="Two identifiers on the label match the request"
        note="The patient's name and hospital number."
        checked={same}
        onChange={(e) => setSame(e.target.checked)}
      />
      <RadioGroup
        label="How it arrived"
        value={state}
        onChange={setState}
        options={[
          { value: "ok", label: "Fit to test" },
          ...REJECT.map((x) => ({ value: x, label: `Reject: ${x.toLowerCase()}` })),
        ]}
      />
    </FormDialog>
  );
}

function ResultDialog({ sp, onClose }: { sp: Spec; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const t = test(sp.test);
  const text = t.id === "d";
  const [value, setValue] = useState(sp.value ?? "");
  const [comment, setComment] = useState(sp.comment ?? "");
  const [crit, setCrit] = useState(false);
  const g = gates(s, sp);
  const blocked = g.find((x) => !x.ok);
  const save = (stage: Stage) => {
    mut((d) => {
      const x = d.specs.find((y) => y.id === sp.id)!;
      x.value = value.trim();
      x.comment = comment.trim() || undefined;
      x.stage = stage;
      x.by = me;
      x.at = NOW.time;
      if (stage === "released" && crit) x.critical = { by: me, at: NOW.time, calls: [] };
    });
    say(
      stage === "prelim"
        ? "Saved as preliminary. Not yet visible as final."
        : crit
          ? "Released and marked critical. Phone it through now: it is in Needs you."
          : "Released to the requester.",
    );
    onClose();
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={sp.stage === "prelim" ? "Review a preliminary result" : "Enter a result"}
      description={`${t.name} · ${t.section} · ${analyser(t.on).name}`}
      submit={crit ? "Release and alert" : "Release"}
      missing={
        !value.trim()
          ? "Enter the result"
          : blocked
            ? `${blocked.label}: ${blocked.word}`
            : undefined
      }
      onSubmit={() => save("released")}
      extra={
        <>
          {sp.delta === "held" ? (
            <Button onClick={() => setAsk({ kind: "delta", id: sp.id })}>
              Decide on the delta
            </Button>
          ) : null}
          <Button
            disabledReason={value.trim() ? undefined : "Enter the result"}
            onClick={() => save("prelim")}
          >
            Save as preliminary
          </Button>
        </>
      }
    >
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <SpecInset sp={sp} />
          {text ? (
            <TextField label="Result" value={value} onChange={setValue} rows={2} />
          ) : (
            <div className="flex flex-col gap-1">
              <Sub>Result</Sub>
              <NumberInput
                label={`Result, ${t.name}`}
                value={value}
                onChange={setValue}
                unit={UNIT}
                min={0}
              />
            </div>
          )}
          <p className="text-cap text-tk-ink-2 m-0">
            {sp.prev
              ? `Last result: ${sp.prev.value} ${UNIT}, ${sp.prev.at}.`
              : "No earlier result for this patient."}{" "}
            No reference range is shown: sample data has none.
          </p>
          <TextField label="Comment" optional value={comment} onChange={setComment} rows={2} />
        </div>
        <div className="flex flex-col gap-3">
          <Sub>Before release</Sub>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {g.map((x) => (
              <li key={x.id} className="flex flex-wrap items-baseline gap-2">
                <Tag state={x.ok ? "done" : "doing"}>{x.label}</Tag>
                <span className="text-cap text-tk-ink-2 min-w-0 flex-1 basis-40">{x.word}</span>
              </li>
            ))}
          </ul>
          <Checkbox
            label="Mark critical"
            note="Your judgement against the lab's own signed list. Releasing then asks for a phone call and a read-back."
            checked={crit}
            onChange={(e) => setCrit(e.target.checked)}
          />
        </div>
      </div>
    </FormDialog>
  );
}

function DeltaDialog({ sp, onClose }: { sp: Spec; onClose: () => void }) {
  const { mut, say, me } = useLab();
  const [what, setWhat] = useState<string | null>(null);
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Decide on a held result"
      description="The signed delta rule held this result because it differs from the last one. The rule itself is not shown here."
      submit="Sign the decision"
      missing={!what ? "Choose what to do" : note.trim().length < 3 ? "Say why" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === sp.id)!;
          if (what === "accept") x.delta = "accepted";
          else if (what === "repeat") {
            x.delta = "repeat";
            x.stage = "to_result";
            x.value = undefined;
          } else {
            x.delta = undefined;
            x.stage = "rejected";
            x.rejected = "New specimen asked for after a held result";
            x.by = me;
            x.at = NOW.time;
          }
          x.comment = note.trim();
        });
        say(
          what === "accept"
            ? "Decided. It can be released from Preliminary."
            : what === "repeat"
              ? "Back in To result, to repeat."
              : "Rejected. A new specimen is asked for.",
        );
        onClose();
      }}
    >
      <SpecInset sp={sp} />
      <Inset>
        <span>
          This result: <span className="font-semibold">{sp.value}</span> {UNIT}, by {sp.by} at{" "}
          {sp.at}
        </span>
        <span>
          Last result: <span className="font-semibold">{sp.prev?.value ?? "None"}</span> {UNIT},{" "}
          {sp.prev?.at}
        </span>
      </Inset>
      <RadioGroup
        label="What to do"
        value={what}
        onChange={setWhat}
        options={[
          {
            value: "accept",
            label: "Accept it",
            note: "The change fits what is known about the patient.",
          },
          { value: "repeat", label: "Repeat on the same specimen" },
          {
            value: "new",
            label: "Ask for a new specimen",
            note: "Possible mix-up or a spoiled specimen.",
          },
        ]}
      />
      <TextField label="Why" value={note} onChange={setNote} rows={2} />
    </FormDialog>
  );
}

function CallDialog({ sp, onClose }: { sp: Spec; onClose: () => void }) {
  const { mut, say, me } = useLab();
  const [to, setTo] = useState("");
  const [outcome, setOutcome] = useState<"reached" | "no_answer" | null>(null);
  const [read, setRead] = useState(false);
  const c = sp.critical!;
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Log a call for a critical result"
      description="Phone the requester, say the result, and have it read back to you."
      submit="Log the call"
      missing={
        to.trim().length < 3
          ? "Say who you called"
          : !outcome
            ? "Say how the call went"
            : outcome === "reached" && !read
              ? "Tick that it was read back"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === sp.id)!.critical!;
          x.calls.push({ at: NOW.time, to: to.trim(), outcome: outcome!, by: me });
          if (outcome === "reached") x.ack = `Read back by ${to.trim()} at ${NOW.time}`;
        });
        say(
          outcome === "reached"
            ? "Acknowledged. The call is on the result for good."
            : "Logged. It stays in Needs you until someone is reached.",
        );
        onClose();
      }}
    >
      <CriticalResult
        word="Critical"
        result={{
          key: sp.id,
          name: `${test(sp.test).name} · ${ptLine(sp.pt)}`,
          value: sp.value ?? "",
          unit: UNIT,
        }}
        told={`Marked critical by ${c.by} at ${c.at} · from ${sp.from}`}
      />
      {c.calls.length ? (
        <>
          <Sub>Calls so far</Sub>
          <Timeline
            label="Calls so far"
            events={c.calls.map((x, i) => ({
              key: String(i),
              at: x.at,
              title: `${x.to}: ${x.outcome === "reached" ? "reached" : "no answer"}`,
              by: x.by,
            }))}
          />
        </>
      ) : null}
      <TextField
        label="Who you called"
        hint="Name and role, as they gave it."
        value={to}
        onChange={setTo}
        placeholder="Doctor A, Sample Ward B"
      />
      <RadioGroup
        label="How the call went"
        value={outcome}
        onChange={setOutcome}
        options={[
          { value: "reached", label: "Reached them" },
          {
            value: "no_answer",
            label: "No answer",
            note: "Try the next person on the ward's list.",
          },
        ]}
      />
      {outcome === "reached" ? (
        <Checkbox
          label="They read the patient, the test and the result back to me"
          checked={read}
          onChange={(e) => setRead(e.target.checked)}
        />
      ) : null}
    </FormDialog>
  );
}

function DowntimeDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const open = s.specs.filter((x) => x.stage === "to_result");
  const [id, setId] = useState("");
  const [value, setValue] = useState("");
  const [when, setWhen] = useState("");
  const [by, setBy] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Enter a result from paper"
      description="For a result written on the downtime sheet. It waits as preliminary and is checked like any other."
      submit="Save as preliminary"
      missing={
        !id
          ? "Choose the specimen"
          : !value.trim()
            ? "Enter the result"
            : when.trim().length < 3
              ? "Type the time on the paper"
              : by.trim().length < 3
                ? "Type who signed the paper"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.value = value.trim();
          x.stage = "prelim";
          x.downtime = true;
          x.by = me;
          x.at = NOW.time;
          x.comment = `On paper at ${when.trim()}, signed ${by.trim()}`;
        });
        say("Saved as preliminary, marked as entered after downtime.");
        onClose();
      }}
    >
      <PickField
        label="Specimen"
        value={id}
        onChange={setId}
        placeholder="Choose the specimen"
        options={open.map((x) => ({
          value: x.id,
          label: `${x.id} · ${test(x.test).name} · ${PTS[x.pt]!.name}`,
        }))}
      />
      <TextField
        label="Result, as written"
        hint={`In ${UNIT}, or the words on the sheet.`}
        value={value}
        onChange={setValue}
      />
      <TextField label="Time on the paper" value={when} onChange={setWhen} placeholder="06:15" />
      <TextField
        label="Signed on paper by"
        value={by}
        onChange={setBy}
        placeholder="Lab technologist B"
      />
    </FormDialog>
  );
}

function ViewDialog({ sp, onClose }: { sp: Spec; onClose: () => void }) {
  const { setAsk } = useLab();
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`${STAGE_WORD[sp.stage]} · ${sp.id}`}
      description={`${test(sp.test).name} · ${sp.by ?? "Nobody"}, ${sp.at ?? "no time"}`}
      extra={
        sp.critical && !sp.critical.ack ? (
          <Button tone="primary" onClick={() => setAsk({ kind: "call", id: sp.id })}>
            Log a call
          </Button>
        ) : undefined
      }
    >
      <SpecInset sp={sp} />
      {sp.stage === "rejected" ? (
        <p className="text-ui text-tk-ink m-0">Rejected: {sp.rejected}</p>
      ) : (
        <p className="text-ui text-tk-ink m-0">
          Result: <span className="font-semibold">{sp.value}</span> {sp.test === "d" ? "" : UNIT}
        </p>
      )}
      {sp.comment ? <p className="text-cap text-tk-ink-2 m-0">Comment: {sp.comment}</p> : null}
      {sp.critical ? (
        <p className="text-cap text-tk-ink-2 m-0">
          Marked critical by {sp.critical.by} at {sp.critical.at}.{" "}
          {sp.critical.ack ?? "Not acknowledged yet."}
        </p>
      ) : null}
      <p className="text-cap text-tk-ink-3 m-0">
        A released result is never edited. A correction is a new signed result that replaces it and
        keeps the first on the record.
      </p>
    </FormDialog>
  );
}

export function BenchDialogs() {
  const { s, ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "downtime") return <DowntimeDialog onClose={close} />;
  const sp = "id" in ask ? s.specs.find((x) => x.id === ask.id) : undefined;
  if (!sp) return null;
  if (ask.kind === "receive") return <ReceiveDialog key={sp.id} sp={sp} onClose={close} />;
  if (ask.kind === "result") return <ResultDialog key={sp.id} sp={sp} onClose={close} />;
  if (ask.kind === "delta") return <DeltaDialog key={sp.id} sp={sp} onClose={close} />;
  if (ask.kind === "call") return <CallDialog key={sp.id} sp={sp} onClose={close} />;
  if (ask.kind === "view") return <ViewDialog key={sp.id} sp={sp} onClose={close} />;
  return null;
}
