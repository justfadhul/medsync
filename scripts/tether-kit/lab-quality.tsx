/**
 * Quality and Set-up (real workspace: /lab/quality, /lab/setup). Quality has the real tabs: Today, QC plans, QC
 * runs, Stock and lots, Equipment, External quality, Bedside and Nonconformities. Set-up is the lab lead's, with
 * the "Waiting for your signature" queue. QC limits are a signed plan the sample does not hold: a run records the
 * outcome the plan gave, and the preview never judges a control value itself.
 */
import type { AnalyserId } from "./lab-data";
import { useState } from "react";

import {
  Button,
  Checkbox,
  Code,
  DataTable,
  Label,
  NumberInput,
  RadioGroup,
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
} from "./desk-frame";
import { analyser, ANALYSERS, LEAD_ONLY, NOW, test, TESTS, UNIT, useLab } from "./lab-data";

type QView = "today" | "plans" | "runs" | "lots" | "equipment" | "eqa" | "poct" | "ncs";
const EQA_WORD = { to_run: "To run", submitted: "Submitted", report_back: "Report back" };
const EQA_TAG = { to_run: "todo", submitted: "doing", report_back: "done" } as const;
const LOT_WORD = { in_use: "In use", new: "New, not started", finished: "Finished" };

export function QualityPage() {
  const { s, mut, say, setAsk, lead, view, setView } = useLab();
  const v = view("quality", "today") as QView;
  const holds = s.runs.filter((r) => r.result === "outside" && !r.fixed);
  const newLots = s.lots.filter((l) => l.state === "new");
  const due = s.equipment.filter((e) => e.due);
  const openNc = s.ncs.filter((n) => n.status === "open");
  return (
    <>
      <Views
        label="Quality views"
        value={v}
        onChange={(x) => setView("quality", x)}
        tabs={[
          { value: "today", label: "Today" },
          { value: "plans", label: "QC plans" },
          { value: "runs", label: "QC runs", count: holds.length },
          { value: "lots", label: "Stock and lots", count: newLots.length },
          { value: "equipment", label: "Equipment", count: due.length },
          {
            value: "eqa",
            label: "External quality",
            count: s.eqa.filter((e) => e.state === "to_run").length,
          },
          { value: "poct", label: "Bedside", count: s.poct.filter((p) => p.due).length },
          { value: "ncs", label: "Nonconformities", count: openNc.length },
        ]}
      />
      {v === "today" ? (
        <>
          <StatRow>
            <Stat label="Machines on hold" value={holds.length} />
            <Stat
              label="QC runs today"
              value={s.runs.filter((r) => r.at.startsWith("today")).length}
            />
            <Stat label="New lots to start" value={newLots.length} />
            <Stat label="Open nonconformities" value={openNc.length} />
          </StatRow>
          <Panel
            title="Due today"
            aside="What quality asks of the lab before and between patients."
          >
            <Lines label="Due today">
              {holds.map((r) => (
                <Line
                  key={r.id}
                  title={`${analyser(r.analyser).name} is on hold`}
                  note={`${r.id} · ${test(r.test).name} ${r.level} outside limits at ${r.at.replace("today ", "")}`}
                  tags={<Tag state="doing">On hold</Tag>}
                  action={
                    <Button
                      size="s"
                      tone="primary"
                      onClick={() => setAsk({ kind: "qcfix", id: r.id })}
                    >
                      Open the run
                    </Button>
                  }
                />
              ))}
              {newLots.map((l) => (
                <Line
                  key={l.id}
                  title={`New lot to start: ${l.name} ${l.lot}`}
                  note={`${l.onHand} on hand · expires ${l.expires}`}
                  tags={<Tag state="todo">Not started</Tag>}
                  action={
                    <Button size="s" onClick={() => setAsk({ kind: "lot", id: l.id })}>
                      Start
                    </Button>
                  }
                />
              ))}
              {due.map((e) => (
                <Line
                  key={e.id}
                  title={`Maintenance due: ${e.name}`}
                  note={`Was due ${e.next} · last done ${e.last}`}
                  tags={<Tag state="doing">Late</Tag>}
                  action={
                    <Button size="s" onClick={() => setAsk({ kind: "maint", id: e.id })}>
                      Log maintenance
                    </Button>
                  }
                />
              ))}
              {s.poct
                .filter((p) => p.due)
                .map((p) => (
                  <Line
                    key={p.id}
                    title={`Bedside check due: ${p.device}`}
                    note={`${p.ward} · last checked ${p.lastCheck}`}
                    tags={<Tag state="doing">Late</Tag>}
                    action={
                      <Button size="s" onClick={() => setAsk({ kind: "poct", id: p.id })}>
                        Record a check
                      </Button>
                    }
                  />
                ))}
            </Lines>
            {holds.length +
            newLots.length +
            due.length +
            s.poct.filter((p) => p.due).length ? null : (
              <Quiet>Nothing is due. Every machine is released and every check is in date.</Quiet>
            )}
          </Panel>
        </>
      ) : null}
      {v === "plans" ? (
        <Panel
          title="QC plans"
          count={s.plans.length}
          aside="Which controls run, when, and on what. The limits and rules of each plan are signed and not shown here."
        >
          <DataTable
            label="QC plans"
            rows={s.plans}
            rowKey={(p) => p.id}
            columns={[
              { key: "t", head: "Test", primary: true, cell: (p) => test(p.test).name },
              { key: "a", head: "On", cell: (p) => analyser(p.analyser).name },
              { key: "l", head: "Controls", cell: (p) => p.levels },
              { key: "w", head: "When", cell: (p) => p.when },
              {
                key: "s",
                head: "State",
                cell: (p) => (
                  <Tag state={p.signed ? "done" : "todo"}>
                    {p.signed ? "Signed" : "Waiting for a signature"}
                  </Tag>
                ),
              },
            ]}
          />
          <Quiet>An unsigned plan gates nothing. It is in Set-up, waiting for the lab lead.</Quiet>
        </Panel>
      ) : null}
      {v === "runs" ? (
        <Panel
          title="QC runs"
          count={s.runs.length}
          aside="Newest first. A run outside limits puts its machine on hold until it is corrected and rerun."
          actions={
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "qcrun" })}>
              Record a run
            </Button>
          }
        >
          <DataTable
            label="QC runs"
            rows={s.runs}
            rowKey={(r) => r.id}
            columns={[
              { key: "id", head: "Run", cell: (r) => <Code>{r.id}</Code> },
              {
                key: "t",
                head: "Control",
                primary: true,
                cell: (r) => (
                  <span className="flex flex-col">
                    <span className="text-tk-ink font-medium">
                      {test(r.test).name} · {r.level}
                    </span>
                    <span className="text-cap text-tk-ink-3">{analyser(r.analyser).name}</span>
                  </span>
                ),
              },
              { key: "at", head: "When", cell: (r) => r.at },
              { key: "v", head: "Value", align: "right", cell: (r) => `${r.value} ${UNIT}` },
              {
                key: "res",
                head: "Against the plan",
                cell: (r) => (
                  <span className="flex flex-col gap-0.5">
                    <span>
                      <Tag state={r.result === "within" ? "done" : r.fixed ? "todo" : "doing"}>
                        {r.result === "within"
                          ? "Within limits"
                          : r.fixed
                            ? "Outside limits, corrected"
                            : "Outside limits: on hold"}
                      </Tag>
                    </span>
                    {r.fixed ? <span className="text-cap text-tk-ink-3">{r.fixed}</span> : null}
                  </span>
                ),
              },
              { key: "by", head: "By", cell: (r) => r.by },
              {
                key: "act",
                head: "",
                align: "right",
                cell: (r) =>
                  r.result === "outside" && !r.fixed ? (
                    <Button
                      size="s"
                      aria-label={`Open ${r.id}`}
                      onClick={() => setAsk({ kind: "qcfix", id: r.id })}
                    >
                      Open the run
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "lots" ? (
        <Panel
          title="Stock and lots"
          count={s.lots.length}
          aside="Reagents and controls by lot. A new lot is checked against the one in use before it touches a patient's specimen."
        >
          <DataTable
            label="Stock and lots"
            rows={s.lots}
            rowKey={(l) => l.id}
            columns={[
              { key: "n", head: "Item", primary: true, cell: (l) => l.name },
              { key: "l", head: "Lot", cell: (l) => <Code>{l.lot}</Code> },
              { key: "e", head: "Expires", cell: (l) => l.expires },
              { key: "o", head: "On hand", align: "right", cell: (l) => l.onHand },
              {
                key: "s",
                head: "State",
                cell: (l) => (
                  <Tag state={l.state === "in_use" ? "live" : l.state === "new" ? "todo" : "done"}>
                    {LOT_WORD[l.state]}
                    {l.started ? ` since ${l.started}` : ""}
                  </Tag>
                ),
              },
              {
                key: "act",
                head: "",
                align: "right",
                cell: (l) =>
                  l.state === "new" ? (
                    <Button
                      size="s"
                      aria-label={`Start lot ${l.lot}`}
                      onClick={() => setAsk({ kind: "lot", id: l.id })}
                    >
                      Start
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "equipment" ? (
        <Panel
          title="Equipment"
          count={s.equipment.length}
          aside="Each machine's maintenance, and whether it is in service."
        >
          <Lines label="Equipment">
            {s.equipment.map((e) => (
              <Line
                key={e.id}
                title={e.name}
                note={`${e.kind} · last maintenance ${e.last} · next ${e.next}`}
                tags={
                  <>
                    <Tag state={e.out ? "doing" : "live"}>
                      {e.out ? "Out of service" : "In service"}
                    </Tag>
                    {e.due ? <Tag state="doing">Maintenance late</Tag> : null}
                  </>
                }
                action={
                  <>
                    <Button
                      size="s"
                      tone="ghost"
                      disabledReason={lead ? undefined : LEAD_ONLY}
                      aria-label={`${e.out ? "Return" : "Take"} ${e.name} ${e.out ? "to" : "out of"} service`}
                      onClick={() => {
                        mut((d) => {
                          const x = d.equipment.find((y) => y.id === e.id)!;
                          x.out = !x.out;
                        });
                        say(
                          e.out ? `${e.name} is back in service.` : `${e.name} is out of service.`,
                        );
                      }}
                    >
                      {e.out ? "Return to service" : "Take out of service"}
                    </Button>
                    <Button
                      size="s"
                      aria-label={`Log maintenance on ${e.name}`}
                      onClick={() => setAsk({ kind: "maint", id: e.id })}
                    >
                      Log maintenance
                    </Button>
                  </>
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "eqa" ? (
        <Panel
          title="External quality"
          count={s.eqa.length}
          aside="Samples from an outside scheme, run like a patient's and sent back to be marked."
        >
          <Lines label="External quality">
            {s.eqa.map((e) => (
              <Line
                key={e.id}
                title={`${e.scheme} · ${e.round}`}
                note={`Due ${e.due}${e.state === "report_back" ? " · the scheme's report is filed; no score is shown in the sample" : ""}`}
                tags={<Tag state={EQA_TAG[e.state]}>{EQA_WORD[e.state]}</Tag>}
                action={
                  e.state === "to_run" ? (
                    <Button size="s" onClick={() => setAsk({ kind: "eqa", id: e.id })}>
                      Record the submission
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "poct" ? (
        <Panel
          title="Bedside"
          count={s.poct.length}
          aside="Testing done on the wards with the lab's devices: the lab still answers for it."
        >
          <Lines label="Bedside devices">
            {s.poct.map((p) => (
              <Line
                key={p.id}
                title={p.device}
                note={`${p.ward} · last checked ${p.lastCheck} · ${p.operators} trained operators`}
                tags={
                  <Tag state={p.due ? "doing" : "done"}>
                    {p.due ? "Check late" : "Check in date"}
                  </Tag>
                }
                action={
                  <Button
                    size="s"
                    aria-label={`Record a check on ${p.device}`}
                    onClick={() => setAsk({ kind: "poct", id: p.id })}
                  >
                    Record a check
                  </Button>
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "ncs" ? (
        <Panel
          title="Nonconformities"
          count={s.ncs.length}
          aside="Anything that did not go as the lab's own procedures say. Each has an owner and a corrective action."
          actions={
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "nc" })}>
              Raise a nonconformity
            </Button>
          }
        >
          <Lines label="Nonconformities">
            {s.ncs.map((n) => (
              <Line
                key={n.id}
                title={n.title}
                note={`${n.kind} · found ${n.found} by ${n.by} · ${n.owner ?? "Not assigned"}${n.action ? ` · ${n.action}` : ""}`}
                tags={
                  <Tag state={n.status === "open" ? "doing" : "done"}>
                    {n.status === "open" ? "Open" : "Closed"}
                  </Tag>
                }
                meta={<Code>{n.id}</Code>}
                action={
                  n.status === "open" ? (
                    <Button
                      size="s"
                      aria-label={`Open ${n.id}`}
                      onClick={() => setAsk({ kind: "ncopen", id: n.id })}
                    >
                      Open
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
    </>
  );
}

/* ─── Set-up ────────────────────────────────────────────────────────────────────────────────────────── */

const GROUPS = [
  { name: "Tests", note: "The catalogue: each test, its unit, its section and its machine." },
  {
    name: "Result safety",
    note: "Reference ranges, critical rules and delta rules. Signed twice; none is in the sample.",
  },
  {
    name: "Patients",
    note: "How a specimen is tied to a patient, and what is checked at receipt.",
  },
  { name: "Quality plans", note: "Which controls run, when, and their limits." },
  {
    name: "Partners and machines",
    note: "Reference laboratories, analysers and the links between them.",
  },
  { name: "This laboratory", note: "Sections, opening hours, people and who may release." },
];

export function SetupPage() {
  const { s, setAsk, lead } = useLab();
  const waiting = s.signs.filter((x) => !x.signed);
  return (
    <>
      {lead ? null : (
        <Panel title="Read only" pad>
          <p className="text-ui text-tk-ink-2 m-0 max-w-[65ch]">
            Set-up is the lab lead&rsquo;s. You can read it; signing is off. Change who is signed in
            under Demo to try it.
          </p>
        </Panel>
      )}
      <Panel
        title="Waiting for your signature"
        count={waiting.length}
        aside="Nothing here takes effect until it is signed."
      >
        {waiting.length ? (
          <Lines label="Waiting for your signature">
            {waiting.map((g, i) => (
              <Line
                key={g.id}
                title={g.title}
                note={`${g.group} · written by ${g.by} · ${g.effect}`}
                tags={<Tag state="todo">Not signed</Tag>}
                action={
                  <Button
                    size="s"
                    tone={i === 0 ? "primary" : "secondary"}
                    aria-label={`Review and sign: ${g.title}`}
                    onClick={() => setAsk({ kind: "sign", id: g.id })}
                  >
                    Review and sign
                  </Button>
                }
              />
            ))}
          </Lines>
        ) : (
          <Quiet>Nothing is waiting. Every rule in use is signed.</Quiet>
        )}
      </Panel>
      <Panel title="Set-up" aside="Six groups, as on the real page.">
        <Lines label="Set-up groups">
          {GROUPS.map((g) => {
            const items = s.signs.filter((x) => x.group === g.name);
            const open = items.filter((x) => !x.signed).length;
            return (
              <Line
                key={g.name}
                title={g.name}
                note={g.note}
                tags={
                  <>
                    <Tag state={open ? "todo" : "done"}>
                      {open ? `${open} waiting for a signature` : "All signed"}
                    </Tag>
                    {g.name === "Result safety" && open ? (
                      <Label>Automatic critical flagging is off</Label>
                    ) : null}
                  </>
                }
                meta={
                  g.name === "Tests"
                    ? `${TESTS.length} tests`
                    : g.name === "Partners and machines"
                      ? `${s.partners.length} partners · ${ANALYSERS.length - 1} analysers`
                      : g.name === "Quality plans"
                        ? `${s.plans.length} plans`
                        : undefined
                }
              />
            );
          })}
        </Lines>
        <Quiet>
          The content of each group is not drawn in this preview: the real pages hold ranges, limits
          and rules that only signed sources may supply.
        </Quiet>
      </Panel>
      <Panel title="Signed" count={s.signs.filter((x) => x.signed).length}>
        <Lines label="Signed">
          {s.signs
            .filter((x) => x.signed)
            .map((g) => (
              <Line
                key={g.id}
                title={g.title}
                note={`${g.group} · signed ${g.signed}`}
                tags={<Tag state="done">Signed</Tag>}
              />
            ))}
        </Lines>
      </Panel>
    </>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────────────────────────────────── */

export function QualityDialogs() {
  const { s, mut, say, ask, setAsk, me, lead } = useLab();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [value, setValue] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [ok, setOk] = useState(false);
  const [ok2, setOk2] = useState(false);
  const close = () => {
    setAsk(null);
    setA("");
    setB("");
    setValue("");
    setPick(null);
    setText("");
    setOk(false);
    setOk2(false);
  };
  if (!ask) return null;
  if (ask.kind === "qcrun") {
    const tests = TESTS.filter((t) => t.on === a);
    return (
      <FormDialog
        open
        onClose={close}
        title="Record a QC run"
        description="The plan's limits are signed and not held in the sample: record what the plan gave."
        submit="Sign the run"
        missing={
          !a
            ? "Choose the machine"
            : !b
              ? "Choose the test"
              : !pick
                ? "Choose the control level"
                : !value.trim()
                  ? "Enter the control value"
                  : !text
                    ? "Say how it sat against the plan"
                    : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.seq += 1;
            d.runs.unshift({
              id: `QC-${d.seq + 213}`,
              analyser: a as AnalyserId,
              test: b,
              level: pick!,
              at: `today ${NOW.time}`,
              by: me,
              value: value.trim(),
              result: text as "within" | "outside",
            });
          });
          say(
            text === "within"
              ? "Run signed. The machine is released for this test."
              : `Run signed. ${analyser(a).name} is on hold: nothing from it can be released.`,
          );
          close();
        }}
      >
        <PickField
          label="Machine"
          value={a}
          onChange={(x) => {
            setA(x);
            setB("");
          }}
          placeholder="Choose the machine"
          options={ANALYSERS.map((x) => ({ value: x.id as string, label: x.name }))}
        />
        <PickField
          label="Test"
          value={b}
          onChange={setB}
          placeholder="Choose the test"
          options={tests.map((t) => ({ value: t.id as string, label: t.name }))}
        />
        <RadioGroup
          label="Control level"
          value={pick}
          onChange={setPick}
          options={["Level 1", "Level 2"].map((x) => ({ value: x, label: x }))}
        />
        <div className="flex flex-col gap-1">
          <Sub>Control value</Sub>
          <NumberInput
            label="Control value"
            value={value}
            onChange={setValue}
            unit={UNIT}
            min={0}
          />
        </div>
        <RadioGroup
          label="Against the plan"
          value={text || null}
          onChange={setText}
          options={[
            { value: "within", label: "Within limits" },
            {
              value: "outside",
              label: "Outside limits",
              note: "Puts the machine on hold and opens a nonconformity.",
            },
          ]}
        />
      </FormDialog>
    );
  }
  if (ask.kind === "qcfix") {
    const r = s.runs.find((x) => x.id === ask.id);
    if (!r) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title={`${r.id} · control outside limits`}
        description={`${analyser(r.analyser).name} is on hold. Correct the cause, rerun the control, then release the machine.`}
        submit="Sign and release the machine"
        missing={
          !pick
            ? "Say what was done"
            : !ok
              ? "Rerun the control first"
              : !ok2
                ? "Decide about the patients' results"
                : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.runs.find((x) => x.id === r.id)!.fixed =
              `${pick} · rerun within limits · ${me}, today ${NOW.time}`;
            d.seq += 1;
            d.runs.unshift({
              id: `QC-${d.seq + 213}`,
              analyser: r.analyser,
              test: r.test,
              level: r.level,
              at: `today ${NOW.time}`,
              by: me,
              value: "Rerun",
              result: "within",
            });
            const nc = d.ncs.find((n) => n.status === "open" && n.kind === "Quality control");
            if (nc) nc.action = `${pick}; control rerun within limits`;
          });
          say(`${analyser(r.analyser).name} is released. Its waiting results can go out.`);
          close();
        }}
      >
        <Inset>
          <span className="font-medium">
            {test(r.test).name} · {r.level} · {r.value} {UNIT}
          </span>
          <span className="text-cap text-tk-ink-2">
            {r.at} · {r.by} ·{" "}
            {
              s.specs.filter(
                (x) =>
                  test(x.test).on === r.analyser &&
                  (x.stage === "to_result" || x.stage === "prelim"),
              ).length
            }{" "}
            patient results are waiting behind this hold
          </span>
        </Inset>
        <RadioGroup
          label="What was done"
          value={pick}
          onChange={setPick}
          options={[
            "Fresh control material",
            "Recalibrated",
            "Reagent changed",
            "Maintenance done",
            "Engineer called",
          ].map((x) => ({ value: x, label: x }))}
        />
        <Checkbox
          label="The control was rerun and is within limits"
          note="The rerun is recorded as its own run."
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
        />
        <Checkbox
          label="Patient results since the last good run have been looked at"
          note="None was released from this machine while it was on hold."
          checked={ok2}
          onChange={(e) => setOk2(e.target.checked)}
        />
      </FormDialog>
    );
  }
  if (ask.kind === "lot") {
    const l = s.lots.find((x) => x.id === ask.id);
    if (!l) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title="Start a new lot"
        description={`${l.name} · lot ${l.lot} · expires ${l.expires}`}
        submit="Sign and start the lot"
        missing={
          !ok
            ? "Run it beside the lot in use first"
            : !ok2
              ? "Run the controls on the new lot"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            for (const x of d.lots)
              if (x.name === l.name && x.state === "in_use") x.state = "finished";
            const x = d.lots.find((y) => y.id === l.id)!;
            x.state = "in_use";
            x.started = `today ${NOW.time}`;
          });
          say(`Lot ${l.lot} is in use. The old lot is marked finished.`);
          close();
        }}
      >
        <Checkbox
          label="Run beside the lot in use, on the same specimens"
          note="The acceptance rule is in the signed plan, not here."
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
        />
        <Checkbox
          label="Controls run on the new lot and within limits"
          checked={ok2}
          onChange={(e) => setOk2(e.target.checked)}
        />
        <TextField label="Note" optional value={text} onChange={setText} rows={2} />
      </FormDialog>
    );
  }
  if (ask.kind === "maint") {
    const e = s.equipment.find((x) => x.id === ask.id);
    if (!e) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title={`Log maintenance · ${e.name}`}
        description={`Last ${e.last} · next was ${e.next}`}
        submit="Sign the log"
        missing={!pick ? "Say what was done" : undefined}
        onSubmit={() => {
          mut((d) => {
            const x = d.equipment.find((y) => y.id === e.id)!;
            x.log.unshift({ at: `today ${NOW.time}`, what: pick!, by: me });
            x.last = `today ${NOW.time}`;
            x.next = "Fri 18 Dec";
            x.due = false;
          });
          say("Logged. The next maintenance is set.");
          close();
        }}
      >
        <RadioGroup
          label="What was done"
          value={pick}
          onChange={setPick}
          options={[
            "Daily maintenance",
            "Weekly maintenance",
            "Fault repaired",
            "Service by the engineer",
          ].map((x) => ({ value: x, label: x }))}
        />
        <TextField label="Note" optional value={text} onChange={setText} rows={2} />
        {e.log.length ? (
          <>
            <Sub>Earlier</Sub>
            <Timeline
              label="Maintenance log"
              events={e.log.map((x, i) => ({ key: String(i), at: x.at, title: x.what, by: x.by }))}
            />
          </>
        ) : null}
      </FormDialog>
    );
  }
  if (ask.kind === "eqa") {
    const e = s.eqa.find((x) => x.id === ask.id);
    if (!e) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title={`${e.scheme} · ${e.round}`}
        description={`Due ${e.due}. Run by the usual staff, the usual way, once.`}
        submit="Record the submission"
        missing={
          !ok
            ? "Tick that it was run like a patient's"
            : text.trim().length < 3
              ? "Type the scheme's submission reference"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.eqa.find((x) => x.id === e.id)!.state = "submitted";
          });
          say("Recorded. The scheme's report is filed here when it comes back.");
          close();
        }}
      >
        <Checkbox
          label="Run like a patient's specimen, with no extra repeats"
          checked={ok}
          onChange={(x) => setOk(x.target.checked)}
        />
        <TextField
          label="Submission reference"
          value={text}
          onChange={setText}
          placeholder="SUB-0001"
        />
      </FormDialog>
    );
  }
  if (ask.kind === "poct") {
    const p = s.poct.find((x) => x.id === ask.id);
    if (!p) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title={`Record a check · ${p.device}`}
        description={`${p.ward} · last checked ${p.lastCheck}`}
        submit="Sign the check"
        missing={!pick ? "Say how the check went" : undefined}
        onSubmit={() => {
          mut((d) => {
            const x = d.poct.find((y) => y.id === p.id)!;
            x.lastCheck = `today ${NOW.time}`;
            x.due = pick !== "ok";
            if (pick !== "ok") {
              d.seq += 1;
              d.ncs.unshift({
                id: `NC-${d.seq}`,
                title: `${p.device}: check not passed`,
                kind: "Bedside",
                found: `today ${NOW.time}`,
                by: me,
                owner: null,
                status: "open",
              });
            }
          });
          say(
            pick === "ok"
              ? "Check signed. The device is in date."
              : "Signed. The device is withdrawn and a nonconformity is open.",
          );
          close();
        }}
      >
        <RadioGroup
          label="How the check went"
          value={pick}
          onChange={setPick}
          options={[
            { value: "ok", label: "Control within the device's limits" },
            {
              value: "fail",
              label: "Control outside limits",
              note: "The device is withdrawn from the ward.",
            },
          ]}
        />
      </FormDialog>
    );
  }
  if (ask.kind === "nc")
    return (
      <FormDialog
        open
        onClose={close}
        title="Raise a nonconformity"
        description="Say what happened. Who and why come later, in the review."
        submit="Raise it"
        missing={
          !pick
            ? "Choose where it happened"
            : text.trim().length < 5
              ? "Say what happened"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-${d.seq}`,
              title: text.trim(),
              kind: pick!,
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
            });
          });
          say("Raised. It is not assigned to anyone yet.");
          close();
        }}
      >
        <RadioGroup
          label="Where it happened"
          value={pick}
          onChange={setPick}
          options={[
            "Before the test",
            "During the test",
            "After the test",
            "Quality control",
            "Bedside",
          ].map((x) => ({ value: x, label: x }))}
        />
        <TextField label="What happened" value={text} onChange={setText} rows={2} />
      </FormDialog>
    );
  if (ask.kind === "ncopen") {
    const n = s.ncs.find((x) => x.id === ask.id);
    if (!n) return null;
    const mine = n.owner === me;
    return (
      <FormDialog
        open
        onClose={close}
        title={`${n.id} · ${n.title}`}
        description={`${n.kind} · found ${n.found} by ${n.by} · ${n.owner ?? "Not assigned"}`}
        submit={n.owner ? "Close with this action" : "Take it"}
        missing={
          n.owner
            ? !lead && !mine
              ? `Only the owner, ${n.owner}, or the lab lead closes it`
              : text.trim().length < 5
                ? "Write the corrective action"
                : undefined
            : undefined
        }
        onSubmit={() => {
          mut((d) => {
            const x = d.ncs.find((y) => y.id === n.id)!;
            if (!x.owner) x.owner = me;
            else {
              x.status = "closed";
              x.action = text.trim();
            }
          });
          say(n.owner ? `${n.id} closed. It stays on the record.` : `${n.id} is yours.`);
          close();
        }}
      >
        {n.action ? (
          <Inset>
            <span className="text-cap text-tk-ink-2">So far: {n.action}</span>
          </Inset>
        ) : null}
        {n.owner ? (
          <TextField
            label="Corrective action"
            hint="What was done, and what stops it happening again."
            value={text}
            onChange={setText}
            rows={3}
          />
        ) : (
          <p className="text-cap text-tk-ink-2 m-0">
            Nobody owns this yet. Taking it puts your name on it.
          </p>
        )}
      </FormDialog>
    );
  }
  if (ask.kind === "sign") {
    const g = s.signs.find((x) => x.id === ask.id);
    if (!g) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title={`Review and sign · ${g.title}`}
        description={`${g.group} · written by ${g.by}`}
        submit="Sign"
        missing={
          !lead
            ? LEAD_ONLY
            : g.group === "Result safety"
              ? "The Clinical Safety Officer signs result-safety rules first. Not possible in this preview."
              : !ok
                ? "Tick that you have read it"
                : undefined
        }
        onSubmit={() => {
          mut((d) => {
            const x = d.signs.find((y) => y.id === g.id)!;
            x.signed = `${me}, today ${NOW.time}`;
            x.effect = "Signed and in use.";
            if (g.id === "sg2") for (const p of d.plans) if (p.test === "d") p.signed = true;
          });
          say(`${g.title}: signed.`);
          close();
        }}
      >
        <Inset>
          <span className="font-medium">{g.effect}</span>
        </Inset>
        <p className="text-cap text-tk-ink-3 m-0 max-w-[65ch]">
          The real screen shows the full content with what changed since the last signed version.
          This preview holds none, so nothing here can be mistaken for a range, a limit or a rule.
          Clinical rules also need the Clinical Safety Officer&rsquo;s signature.
        </p>
        <Checkbox
          label="I have read the full content and what it changes"
          checked={ok}
          onChange={(e) => setOk(e.target.checked)}
        />
      </FormDialog>
    );
  }
  return null;
}
