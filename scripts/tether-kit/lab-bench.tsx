/**
 * Bench, Results and Criticals (live: /lab/bench, /lab/bench/[orderId], /lab/needs-you/criticals). The bench runs a
 * specimen from receipt to release: To receive, Received, On the analyser, To verify, To release. A row opens its
 * panel underneath; every act opens a record dialog with the form on the left and what it will write on the right.
 * No signed range or limit is in the sample, so nothing is flagged by machine: a critical is marked by hand, and
 * the release raises an alert that is phoned with read-back until someone acknowledges it.
 */
import type { Alert, CheckKind, DeltaOutcome, RejectReason, Spec, Stage } from "./lab-data";
import { useState } from "react";
import { BellRingIcon, CheckCheckIcon, ClockIcon, PhoneIcon, ScanLineIcon } from "lucide-react";

import {
  Banner,
  Button,
  Checkbox,
  Code,
  cx,
  ICON,
  Input,
  LineChart,
  NUM,
  RadioGroup,
  Segments,
  StatusTag,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { FormDialog, Inset, PickField, TextField, Views } from "./desk-frame";
import {
  DialogCols,
  Figures,
  FilterChip,
  Group,
  PeekFacts,
  PeekHead,
  PeekTable,
  Related,
  Side,
} from "./desk-parts";
import {
  analyser,
  analyserDown,
  CANNOT_WORD,
  CHECK_WORD,
  DELTA_WORD,
  gates,
  lateBy,
  LEAD_ONLY,
  LEVEL_WORD,
  log,
  NOW,
  ptLine,
  ptMore,
  PTS,
  qcHeld,
  REJECT_WORD,
  SECTION_WORD,
  STAGE_WORD,
  test,
  useLab,
} from "./lab-data";
import { byLine, Recorded, SpecCell, SpecTags, Value } from "./lab-parts";

/* ─── Bench ───────────────────────────────────────────────────────────────────────────────────────── */

const TABS: Stage[] = [
  "to_receive",
  "received",
  "analyser",
  "verify",
  "release",
  "released",
  "rejected",
];
type Section = "" | "chem" | "haem" | "ref";

function Gates({ sp }: { sp: Spec }) {
  const { s } = useLab();
  return (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {gates(s, sp).map((g) => (
        <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
          <span className="text-ui text-tk-ink w-16 shrink-0 font-medium">{g.label}</span>
          <span className="text-cap text-tk-ink-2 min-w-0 flex-1">{g.word}</span>
          <Tag state={g.ok ? "done" : "doing"}>{g.ok ? "Clear" : "Waiting"}</Tag>
        </li>
      ))}
    </ul>
  );
}

/** What one specimen does next, by stage: the buttons in its panel. */
function Acts({ sp }: { sp: Spec }) {
  const { s, setAsk, go, lead } = useLab();
  const g = gates(s, sp);
  const blocked = g.find((x) => !x.ok);
  if (sp.stage === "to_receive")
    return (
      <>
        <Button size="s" tone="primary" onClick={() => setAsk({ kind: "receive", id: sp.id })}>
          Receive
        </Button>
        <Button size="s" onClick={() => setAsk({ kind: "reject", id: sp.id })}>
          Reject
        </Button>
      </>
    );
  if (sp.stage === "received")
    return (
      <>
        <Button size="s" tone="primary" onClick={() => setAsk({ kind: "load", ids: [sp.id] })}>
          Put on the analyser
        </Button>
        {test(sp.test).on === "man" ? (
          <Button size="s" onClick={() => setAsk({ kind: "result", id: sp.id })}>
            Enter the result
          </Button>
        ) : null}
        <Button size="s" onClick={() => setAsk({ kind: "reject", id: sp.id })}>
          Reject
        </Button>
      </>
    );
  if (sp.stage === "analyser")
    return (
      <Button size="s" tone="primary" onClick={() => setAsk({ kind: "result", id: sp.id })}>
        Enter the result
      </Button>
    );
  if (sp.stage === "verify")
    return (
      <Button size="s" tone="primary" onClick={() => setAsk({ kind: "verify", id: sp.id })}>
        Verify
      </Button>
    );
  if (sp.stage === "release")
    return (
      <>
        {sp.delta && !sp.delta.outcome ? (
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "delta", id: sp.id })}>
            Decide the delta check
          </Button>
        ) : (
          <Button
            size="s"
            tone="primary"
            disabledReason={blocked ? `${blocked.label}: ${blocked.word}` : undefined}
            onClick={() => setAsk({ kind: "release", id: sp.id })}
          >
            {sp.critical ? "Release and alert" : "Release"}
          </Button>
        )}
        {qcHeld(s, sp.test) && !sp.qcOverride ? (
          <Button
            size="s"
            disabledReason={lead ? undefined : LEAD_ONLY}
            onClick={() => setAsk({ kind: "override", id: sp.id })}
          >
            Override the QC hold
          </Button>
        ) : null}
      </>
    );
  if (sp.stage === "released")
    return (
      <Button size="s" onClick={() => go("results", `open:${sp.id}`)}>
        Open in Results
      </Button>
    );
  return null;
}

function SpecPeek({ sp }: { sp: Spec }) {
  const t = test(sp.test);
  const late = lateBy(sp);
  return (
    <>
      <PeekFacts
        items={[
          ["Patient", `${PTS[sp.pt]!.name} · ${ptMore(sp.pt)}`],
          [
            "Specimen",
            <span key="s">
              <Code>{sp.id}</Code> · {t.specimen}
            </span>,
          ],
          ["From", sp.from],
          ["Collected", sp.collected],
          [
            "Received",
            sp.received ? `${sp.received} by ${sp.receivedBy ?? "the bench"}` : "Not yet",
          ],
          ["Section", `${SECTION_WORD[t.section]} · ${analyser(t.on).name}`],
          ["Stated time", `${t.stated} min (sample)`],
          ["Waited", late ? `${sp.waited} min · late by ${late} min` : `${sp.waited} min`],
        ]}
      />
      {sp.value ? (
        <div className="flex flex-col gap-1.5">
          <PeekHead>Result</PeekHead>
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Value sp={sp} />
            <span className="text-cap text-tk-ink-3">
              Entered by {sp.enteredBy} at {sp.entered}
              {sp.verifiedBy ? ` · verified by ${sp.verifiedBy}` : ""}
            </span>
          </span>
          <span className="text-cap text-tk-ink-3">
            Flag: against the signed reference range. None is signed in the sample, so no flag.
          </span>
          {sp.delta ? (
            <span className="text-cap text-tk-ink-2">
              Last result {sp.delta.prev} {t.unit} on {sp.delta.prevAt}.{" "}
              {sp.delta.outcome
                ? `Decided: ${DELTA_WORD[sp.delta.outcome]}.`
                : "The signed delta rule fired: release waits for a decision."}
            </span>
          ) : null}
        </div>
      ) : null}
      {sp.rejected ? (
        <Inset>
          <span className="font-medium">Rejected: {REJECT_WORD[sp.rejected.reason]}</span>
          <span className="text-cap text-tk-ink-2">
            {sp.rejected.note ?? "The ward sees the reason."} · {sp.rejected.by} at {sp.rejected.at}
          </span>
        </Inset>
      ) : null}
      {sp.stage === "verify" || sp.stage === "release" ? (
        <div className="flex flex-col gap-1.5">
          <PeekHead>Before release</PeekHead>
          <Gates sp={sp} />
        </div>
      ) : null}
      <span className="flex flex-wrap gap-1.5">
        <Acts sp={sp} />
      </span>
    </>
  );
}

export function BenchPage() {
  const { s, mut, say, me, setAsk, view, setView } = useLab();
  const [stage, openId] = view("bench", "to_receive").split("|") as [Stage, string?];
  const [section, setSection] = useState<Section>("");
  const [scan, setScan] = useState("");
  const n = (st: Stage) => s.specs.filter((x) => x.stage === st).length;
  const rows = s.specs
    .filter((x) => x.stage === stage && (!section || test(x.test).section === section))
    .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || b.waited - a.waited);
  const urgent = rows.filter((x) => x.urgent);
  const routine = rows.filter((x) => !x.urgent);
  const doScan = () => {
    const id = scan.trim().toUpperCase();
    const sp = s.specs.find((x) => x.id === id);
    if (!sp) say(`No specimen ${id || "with that number"} is expected at the bench.`);
    else if (sp.stage === "to_receive") setAsk({ kind: "receive", id: sp.id });
    else {
      setView("bench", `${sp.stage}|${sp.id}`);
      say(`${sp.id} is already ${STAGE_WORD[sp.stage].toLowerCase()}.`);
    }
    setScan("");
  };
  const undo = s.undo ? s.specs.find((x) => x.id === s.undo!.id) : undefined;
  const received = s.specs.filter(
    (x) => x.stage === "received" && (!section || test(x.test).section === section),
  );
  return (
    <>
      <Views
        label="Bench stages"
        value={stage}
        onChange={(x) => setView("bench", x)}
        tabs={TABS.map((t) => ({
          value: t,
          label: t === "released" ? "Released today" : STAGE_WORD[t],
          count: t === "released" || t === "rejected" ? undefined : n(t),
        }))}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Section" className="flex flex-wrap gap-1.5">
          <FilterChip label="All sections" on={!section} onClick={() => setSection("")} />
          {(["chem", "haem", "ref"] as const).map((k) => (
            <FilterChip
              key={k}
              label={SECTION_WORD[k]}
              n={s.specs.filter((x) => x.stage === stage && test(x.test).section === k).length}
              on={section === k}
              onClick={() => setSection(section === k ? "" : k)}
            />
          ))}
        </div>
        <form
          className="flex min-w-0 items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            doScan();
          }}
        >
          <Input
            aria-label="Scan or type a specimen number"
            placeholder="Scan or type LB-…"
            value={scan}
            onChange={(e) => setScan(e.target.value)}
            className="w-44"
          />
          <Button size="s" type="submit" icon={<ScanLineIcon {...ICON} className="size-4" />}>
            Find
          </Button>
        </form>
      </div>
      {undo ? (
        <Banner
          title={`${undo.id} received at ${s.undo!.at}`}
          icon={<ClockIcon {...ICON} className="size-4" />}
        >
          <span className="flex flex-wrap items-center gap-2">
            {ptLine(undo.pt)} · {test(undo.test).name}. You can undo a receipt for 5 minutes.
            <Button
              size="s"
              onClick={() => {
                mut((d) => {
                  const x = d.specs.find((y) => y.id === undo.id)!;
                  x.stage = "to_receive";
                  x.received = undefined;
                  x.receivedBy = undefined;
                  d.undo = undefined;
                  log(d, me, "Bench", "Undid a receipt", `${x.id} · back to To receive`);
                });
                say(`${undo.id} is back in To receive.`);
              }}
            >
              Undo
            </Button>
          </span>
        </Banner>
      ) : null}
      {stage === "received" && received.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-cap text-tk-ink-3 flex-1">
            {received.length} received and waiting. Load them in one go; the analyser keeps its own
            run list.
          </span>
          <Button size="s" onClick={() => setAsk({ kind: "load", ids: received.map((x) => x.id) })}>
            Put {received.length} on the analyser
          </Button>
        </div>
      ) : null}
      <PeekTable
        label={`Bench, ${STAGE_WORD[stage]}`}
        cols={[
          {
            key: "who",
            head: "Patient and test",
            cell: (sp) => (
              <span className="flex min-w-0 flex-col gap-1">
                <SpecCell sp={sp} />
                <span className="text-cap text-tk-ink-2">
                  {test(sp.test).name} · <Code>{sp.id}</Code>
                </span>
                <SpecTags sp={sp} />
              </span>
            ),
          },
          { key: "from", head: "From", wide: true, cell: (sp) => sp.from },
          {
            key: "time",
            head: stage === "released" ? "Released" : "Waited",
            wide: true,
            right: true,
            cell: (sp) => (
              <span className={NUM}>
                {stage === "released"
                  ? sp.released
                  : stage === "rejected"
                    ? sp.rejected?.at
                    : `${sp.waited} min`}
              </span>
            ),
          },
          {
            key: "value",
            head: stage === "rejected" ? "Reason" : "Result",
            wide: true,
            right: true,
            cell: (sp) =>
              sp.rejected ? (
                REJECT_WORD[sp.rejected.reason]
              ) : sp.value ? (
                <Value sp={sp} />
              ) : (
                <span className="text-cap text-tk-ink-3">Not entered</span>
              ),
          },
        ]}
        groups={
          stage === "released" || stage === "rejected"
            ? [{ title: "", rows }]
            : [
                { title: "Urgent", rows: urgent },
                { title: "Routine", rows: routine },
              ]
        }
        rowKey={(sp) => sp.id}
        open={openId ?? null}
        onOpen={(k) => setView("bench", k ? `${stage}|${k}` : stage)}
        peek={(sp) => <SpecPeek sp={sp} />}
        empty={`Nothing is ${STAGE_WORD[stage].toLowerCase()}${section ? ` in ${SECTION_WORD[section]}` : ""}.`}
      />
    </>
  );
}

/* ─── Results ─────────────────────────────────────────────────────────────────────────────────────── */

/** Earlier results for the trend, invented around the released value so the chart has a shape. */
const earlier = (sp: Spec) => {
  const v = Number(sp.amended ? sp.value : sp.value);
  const days = ["Mon 30 Nov", "Thu 3 Dec", "Mon 7 Dec", "Wed 9 Dec"];
  return [
    ...days.map((at, i) => ({
      at,
      value: Number.isFinite(v)
        ? Number((v * (0.88 + ((i * 37 + sp.id.length) % 9) / 40)).toFixed(test(sp.test).dp))
        : null,
    })),
    { at: "Today", value: Number.isFinite(v) ? v : null },
  ];
};

export function ResultsPage() {
  const { s, setAsk, view, setView } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"" | "critical" | "amended" | "paper">("");
  const v = view("results", "");
  const openId = v.startsWith("open:") ? v.slice(5) : null;
  const all = s.specs.filter((x) => x.stage === "released");
  const rows = all
    .filter((x) => {
      const hay = `${x.id} ${PTS[x.pt]!.name} ${PTS[x.pt]!.no} ${test(x.test).name}`.toLowerCase();
      return (
        (!q || hay.includes(q.toLowerCase())) &&
        (!only ||
          (only === "critical"
            ? !!x.critical
            : only === "amended"
              ? !!x.amended
              : !!x.downtimeForm))
      );
    })
    .sort((a, b) => (b.released ?? "").localeCompare(a.released ?? ""));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Show only" className="flex flex-wrap gap-1.5">
          <FilterChip label="All released" n={all.length} on={!only} onClick={() => setOnly("")} />
          <FilterChip
            label="Critical"
            n={all.filter((x) => x.critical).length}
            on={only === "critical"}
            onClick={() => setOnly(only === "critical" ? "" : "critical")}
          />
          <FilterChip
            label="Amended"
            n={all.filter((x) => x.amended).length}
            on={only === "amended"}
            onClick={() => setOnly(only === "amended" ? "" : "amended")}
          />
          <FilterChip
            label="From paper"
            n={all.filter((x) => x.downtimeForm).length}
            on={only === "paper"}
            onClick={() => setOnly(only === "paper" ? "" : "paper")}
          />
        </div>
        <Input
          aria-label="Search results"
          placeholder="Patient, number or test"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-56 max-w-full"
        />
      </div>
      <PeekTable
        label="Released results"
        cols={[
          {
            key: "who",
            head: "Patient and test",
            cell: (sp) => (
              <span className="flex min-w-0 flex-col gap-1">
                <SpecCell sp={sp} />
                <span className="text-cap text-tk-ink-2">
                  {test(sp.test).name} · <Code>{sp.id}</Code>
                </span>
                <SpecTags sp={sp} />
              </span>
            ),
          },
          { key: "value", head: "Result", right: true, cell: (sp) => <Value sp={sp} /> },
          {
            key: "rel",
            head: "Released",
            wide: true,
            right: true,
            cell: (sp) => (
              <span className="flex flex-col items-end">
                <span className={NUM}>{sp.released}</span>
                <span className="text-cap text-tk-ink-3">{sp.releasedBy}</span>
              </span>
            ),
          },
        ]}
        groups={[{ title: "Today", rows }]}
        rowKey={(sp) => sp.id}
        open={openId}
        onOpen={(k) => setView("results", k ? `open:${k}` : "")}
        empty="No released result matches."
        peek={(sp) => {
          const t = test(sp.test);
          const lots = s.lots.filter(
            (l) => l.state === "in_use" && s.items.find((i) => i.id === l.item)?.for.includes(t.id),
          );
          return (
            <>
              <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-2">
                  <PeekHead>Snapshot at release</PeekHead>
                  <PeekFacts
                    items={[
                      ["Unit", `${t.unit} (fixed by the test)`],
                      ["Reference range", "From the signed catalogue; none in the sample"],
                      ["Flag", "None: no signed range"],
                      [
                        "QC at release",
                        sp.qcOverride ? `Overridden: ${sp.qcOverride.why}` : "Passed for this test",
                      ],
                      ["Lots in use", lots.map((l) => l.lot).join(", ") || "Not recorded"],
                      ["Entered", `${sp.enteredBy} at ${sp.entered}`],
                      ["Verified", sp.verifiedBy ?? "Not recorded"],
                      ["Released", `${sp.releasedBy} at ${sp.released}`],
                    ]}
                  />
                  {sp.amended ? (
                    <Inset>
                      <span className="font-medium">
                        Amended: <s className="text-tk-ink-3">{sp.amended.from}</s> → {sp.value}{" "}
                        {t.unit}
                      </span>
                      <span className="text-cap text-tk-ink-2">
                        {sp.amended.why} · {sp.amended.by} at {sp.amended.at}
                      </span>
                    </Inset>
                  ) : null}
                  <span className="text-cap text-tk-ink-3">
                    The patient sees it only after the doctor reviews it
                    {sp.critical ? " and says they have spoken to them" : ""}, under the signed
                    release table.
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <PeekHead>Earlier results (sample)</PeekHead>
                  <LineChart
                    label={`${t.name} for ${PTS[sp.pt]!.name}, earlier results`}
                    unit={t.unit}
                    points={earlier(sp)}
                    height={120}
                  />
                </div>
              </div>
              <span className="flex flex-wrap gap-1.5">
                <Button size="s" onClick={() => setAsk({ kind: "amend", id: sp.id })}>
                  Amend
                </Button>
              </span>
            </>
          );
        }}
      />
    </>
  );
}

/* ─── Criticals ───────────────────────────────────────────────────────────────────────────────────── */

export function CriticalsPage() {
  const { s, setAsk, view, setView } = useLab();
  const v = view("criticals", "open") as "open" | "acknowledged";
  const open = s.alerts.filter((a) => a.state === "open");
  const done = s.alerts.filter((a) => a.state === "acknowledged");
  const rows = v === "open" ? open : done;
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Open",
            value: open.length,
            note: "Not acknowledged yet",
            icon: BellRingIcon,
            open: () => setView("criticals", "open"),
            on: v === "open",
          },
          {
            label: "Escalated",
            value: open.filter((a) => a.level > 0).length,
            note: "Past the signed response time",
            icon: ClockIcon,
            open: () => setView("criticals", "open"),
          },
          {
            label: "Phoned today",
            value: s.alerts.reduce(
              (n, a) => n + a.calls.filter((c) => !c.at.includes("day")).length,
              0,
            ),
            note: "Every call is logged",
            icon: PhoneIcon,
            open: () => setView("criticals", "open"),
          },
          {
            label: "Acknowledged",
            value: done.length,
            note: "In the last 24 hours",
            icon: CheckCheckIcon,
            open: () => setView("criticals", "acknowledged"),
            on: v === "acknowledged",
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3">
        Escalation runs every minute on the server (last at {NOW.time}): the orderer first, then the
        department contacts, then the hospital contacts. A call with read-back to a doctor or
        clinical officer acknowledges by phone; a nurse or a ward phone is logged and the alert
        stays open.
      </span>
      <PeekTable<Alert>
        label={v === "open" ? "Open critical alerts" : "Acknowledged critical alerts"}
        cols={[
          {
            key: "who",
            head: "Patient and result",
            cell: (a) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{PTS[a.pt]!.name}</span>
                <span className="text-cap text-tk-ink-3">{ptMore(a.pt)}</span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusTag tone="critical">Critical</StatusTag>
                  <span className="text-ui text-tk-ink">
                    {test(a.test).name} <span className={cx("font-semibold", NUM)}>{a.value}</span>{" "}
                    <span className="text-cap text-tk-ink-3">{test(a.test).unit}</span>
                  </span>
                </span>
              </span>
            ),
          },
          {
            key: "lvl",
            head: "Told",
            wide: true,
            cell: (a) =>
              a.state === "open" ? LEVEL_WORD[a.level] : `${a.ack!.by}, by ${a.ack!.how}`,
          },
          {
            key: "at",
            head: "Raised",
            wide: true,
            right: true,
            cell: (a) => <span className={NUM}>{a.raised}</span>,
          },
        ]}
        groups={[{ title: "", rows }]}
        rowKey={(a) => a.id}
        empty={v === "open" ? "No critical alert is open." : "Nothing acknowledged yet today."}
        peek={(a) => (
          <>
            <div className="grid gap-4 @3xl:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <PeekHead>
                  Alert <Code>{a.id}</Code> · specimen <Code>{a.spec}</Code>
                </PeekHead>
                <Timeline
                  label={`What happened to ${a.id}`}
                  events={a.events.map((e, i) => ({
                    key: `${i}`,
                    at: e.at.replace("Thursday ", "Thu "),
                    title: e.what,
                    by: e.by,
                  }))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <PeekHead>Calls</PeekHead>
                <Related
                  rows={a.calls.map((c, i) => ({
                    key: `${i}`,
                    title: `${c.to} · ${c.role}`,
                    note: `${c.at} · ${c.outcome === "reached" ? (c.readBack ? "reached, read back" : "reached, not read back") : "no answer"} · ${c.by}`,
                  }))}
                  empty="No call logged yet."
                />
              </div>
            </div>
            {a.state === "open" ? (
              <span className="flex flex-wrap gap-1.5">
                <Button
                  size="s"
                  tone="primary"
                  icon={<PhoneIcon {...ICON} className="size-4" />}
                  onClick={() => setAsk({ kind: "call", id: a.id })}
                >
                  Log a call
                </Button>
                <Button size="s" onClick={() => setAsk({ kind: "unreached", id: a.id })}>
                  Could not reach anyone
                </Button>
              </span>
            ) : null}
          </>
        )}
      />
    </>
  );
}

/* ─── Dialogs ─────────────────────────────────────────────────────────────────────────────────────── */

function Who({ sp }: { sp: Spec }) {
  return (
    <Side label="Specimen">
      <Inset>
        <span className="font-medium">{PTS[sp.pt]!.name}</span>
        <span className="text-cap text-tk-ink-2">{ptMore(sp.pt)}</span>
        <span className="text-cap text-tk-ink-2">
          <Code>{sp.id}</Code> · {test(sp.test).name} · {test(sp.test).specimen} · from {sp.from}
        </span>
      </Inset>
    </Side>
  );
}

function ReceiveDialog({ id, onClose }: { id?: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const waiting = s.specs.filter((x) => x.stage === "to_receive");
  const [pick, setPick] = useState(id ?? "");
  const [match, setMatch] = useState(false);
  const [proc, setProc] = useState(false);
  const [why, setWhy] = useState("");
  const sp = s.specs.find((x) => x.id === pick);
  const old = !!sp && sp.waited > 60;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Receive a specimen"
      description="Scan the label, check it against the request, and the turnaround clock starts."
      submit={old ? "Receive anyway" : "Receive"}
      missing={
        !sp
          ? "Scan or choose the specimen"
          : !match
            ? "Check the label against the request"
            : sp.highRisk && !proc
              ? "Confirm the high-risk procedure"
              : old && why.trim().length < 4
                ? "Say why it is received late"
                : undefined
      }
      extra={
        sp ? (
          <Button onClick={() => setAsk({ kind: "reject", id: sp.id })}>Reject instead</Button>
        ) : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === sp!.id)!;
          x.stage = "received";
          x.received = NOW.time;
          x.receivedBy = me;
          x.waited = 0;
          d.undo = { id: x.id, at: NOW.time };
          log(
            d,
            me,
            "Bench",
            old ? "Received anyway" : "Received a specimen",
            `${x.id} · ${test(x.test).name}${old ? ` · ${why.trim()}` : ""}`,
          );
        });
        say(`${sp!.id} received. Undo is open for 5 minutes.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the receipt will record"
        aside={
          sp ? (
            <>
              <Who sp={sp} />
              <Recorded
                head={`Received · ${sp.id}`}
                lines={[
                  `Turnaround clock starts at ${NOW.time} (server time)`,
                  `Goes to Received in ${SECTION_WORD[test(sp.test).section]}`,
                  sp.highRisk && "High-risk procedure followed",
                  old && `Late: collected ${sp.waited} min ago · ${why.trim() || "reason to come"}`,
                  byLine(me),
                ]}
                after="You can undo a receipt for 5 minutes."
              />
            </>
          ) : (
            <span className="text-cap text-tk-ink-3">
              Scan a label, or choose a specimen that is expected.
            </span>
          )
        }
      >
        <PickField
          label="Specimen"
          hint="A scan fills this in"
          value={pick}
          onChange={(v) => {
            setPick(v);
            setMatch(false);
            setProc(false);
          }}
          placeholder="Choose the specimen"
          options={waiting.map((x) => ({
            value: x.id,
            label: `${x.id} · ${test(x.test).name} · ${ptLine(x.pt)}`,
          }))}
        />
        {sp ? (
          <>
            <Checkbox
              label="The label matches the request: name, number and test"
              note="A label that does not match the wristband was refused at collection and cannot be overridden"
              checked={match}
              onChange={(e) => setMatch(e.target.checked)}
            />
            {sp.highRisk ? (
              <>
                <Banner title="High-risk specimen">
                  <StatusTag tone="caution">High risk</StatusTag> Marked at collection. Open it in
                  the safety cabinet and follow the signed high-risk procedure.
                </Banner>
                <Checkbox
                  label="Procedure followed"
                  checked={proc}
                  onChange={(e) => setProc(e.target.checked)}
                />
              </>
            ) : null}
            {old ? (
              <TextField
                label="Why it is received late"
                hint={`Collected ${sp.waited} min ago`}
                value={why}
                onChange={setWhy}
                rows={2}
                placeholder="For example: held at the ward, came with the next round"
              />
            ) : null}
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function RejectDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const [why, setWhy] = useState<RejectReason | null>(null);
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Reject a specimen"
      description="The ward sees the reason and is asked for a new sample."
      submit="Reject the specimen"
      missing={!why ? "Choose the reason" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.stage = "rejected";
          x.rejected = { reason: why!, note: note.trim() || undefined, by: me, at: NOW.time };
          log(
            d,
            me,
            "Bench",
            "Rejected a specimen",
            `${x.id} · ${REJECT_WORD[why!].toLowerCase()}`,
          );
        });
        say(`${id} rejected. ${sp.from} sees the reason.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the ward will see"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              title="The ward will see"
              head={`Specimen rejected${why ? `: ${REJECT_WORD[why].toLowerCase()}` : ""}`}
              lines={[
                note.trim() && `“${note.trim()}”`,
                "A new sample is asked for on the same order",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <Group label="Why">
          <RadioGroup
            label="Why"
            value={why}
            onChange={setWhy}
            options={(Object.keys(REJECT_WORD) as RejectReason[])
              .filter((k) => k !== "possible_wrong_sample")
              .map((k) => ({ value: k, label: REJECT_WORD[k] }))}
          />
        </Group>
        <TextField
          label="Note to the ward"
          optional
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="What they should do differently"
        />
      </DialogCols>
    </FormDialog>
  );
}

function LoadDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [on, setOn] = useState<Set<string>>(() => new Set(ids));
  const specs = s.specs.filter((x) => ids.includes(x.id));
  const chosen = specs.filter((x) => on.has(x.id));
  const down = chosen.find((x) => analyserDown(s, test(x.test).on));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Put on the analyser"
      description="The specimens move to On the analyser; results are entered when the run ends."
      submit={`Put ${chosen.length} on`}
      missing={
        !chosen.length
          ? "Choose at least one"
          : down
            ? `${analyser(test(down.test).on).name} is down`
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const x of d.specs.filter((y) => on.has(y.id))) {
            x.stage = test(x.test).on === "man" ? "analyser" : "analyser";
            x.loaded = NOW.time;
          }
          log(d, me, "Bench", "Put specimens on the analyser", chosen.map((x) => x.id).join(", "));
        });
        say(`${chosen.length} on the analyser.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What loading will record"
        aside={
          <Recorded
            head={`${chosen.length} loaded at ${NOW.time}`}
            lines={[
              ...[...new Set(chosen.map((x) => test(x.test).on))].map(
                (a) => `${analyser(a).name}: ${chosen.filter((x) => test(x.test).on === a).length}`,
              ),
              chosen.some((x) => qcHeld(s, x.test)) &&
                "Some tests are held for QC: their results wait at the release gate",
              byLine(me),
            ]}
          />
        }
      >
        <Group label="Specimens">
          <div className="flex flex-col gap-1.5">
            {specs.map((x) => (
              <Checkbox
                key={x.id}
                label={`${x.id} · ${test(x.test).name}`}
                note={`${ptLine(x.pt)} · ${analyser(test(x.test).on).name}${qcHeld(s, x.test) ? " · QC held" : ""}`}
                checked={on.has(x.id)}
                onChange={() =>
                  setOn((p) => {
                    const n = new Set(p);
                    if (n.has(x.id)) n.delete(x.id);
                    else n.add(x.id);
                    return n;
                  })
                }
              />
            ))}
          </div>
        </Group>
      </DialogCols>
    </FormDialog>
  );
}

function ResultDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [value, setValue] = useState("");
  const [comment, setComment] = useState("");
  const [crit, setCrit] = useState(false);
  const [check, setCheck] = useState<CheckKind | null>(null);
  const [cannot, setCannot] = useState<keyof typeof CANNOT_WORD | "">("");
  const pattern = t.dp ? new RegExp(`^\\d+\\.\\d{${t.dp}}$`) : /^\d+$/;
  const bad = value.trim() !== "" && !pattern.test(value.trim());
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Enter the result · ${t.name}`}
      description="Typed in the test's fixed unit, exactly as the analyser prints it."
      submit="Save as preliminary"
      missing={
        !value.trim()
          ? "Type the value"
          : bad
            ? `Type it with ${t.dp ? `${t.dp} decimals` : "no decimals"}`
            : crit && !check
              ? "Say how the critical was checked"
              : crit && check === "could_not_check" && !cannot
                ? "Say why it could not be checked"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.stage = "verify";
          x.value = value.trim();
          x.comment = comment.trim() || undefined;
          x.enteredBy = me;
          x.entered = NOW.time;
          x.critical =
            crit && check
              ? { check, why: cannot ? CANNOT_WORD[cannot] : undefined, by: me }
              : undefined;
          log(
            d,
            me,
            "Bench",
            "Entered a result",
            `${x.id} · ${t.name} ${x.value} ${t.unit}${crit ? " · marked critical" : ""}`,
          );
        });
        say(`${t.name} saved as preliminary. It waits for a second look.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the entry will record"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head={`Preliminary · ${t.name} ${value.trim() || "…"} ${t.unit}`}
              lines={[
                "Flag: against the signed range at release (none in the sample)",
                sp.delta && `Last result ${sp.delta.prev} ${t.unit}, ${sp.delta.prevAt}`,
                crit &&
                  `Marked critical · ${check ? CHECK_WORD[check].toLowerCase() : "check to say"}`,
                crit && "Release raises an alert to the orderer",
                "Goes to To verify",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">{t.name}</span>
          <Input
            aria-label={`${t.name}, in ${t.unit}`}
            inputMode="decimal"
            unit={t.unit}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
            className={cx("w-48", NUM)}
          />
          <span className={cx("text-cap", bad ? "text-tk-ink" : "text-tk-ink-3")}>
            {bad
              ? `Not saved: type it with ${t.dp ? `${t.dp} decimals` : "no decimals"}, as the analyser prints it.`
              : `Unit and decimals from the catalogue (sample): ${t.unit}, ${t.dp} decimals. Never converted.`}
          </span>
        </div>
        <TextField
          label="Comment for the report"
          optional
          value={comment}
          onChange={setComment}
          rows={2}
        />
        <Checkbox
          label="Mark critical"
          note="No critical limit is signed in the sample, so the technologist marks it by hand"
          checked={crit}
          onChange={(e) => setCrit(e.target.checked)}
        />
        {crit ? (
          <>
            <Group label="How it was checked">
              <RadioGroup
                label="How it was checked"
                value={check}
                onChange={setCheck}
                options={(Object.keys(CHECK_WORD) as CheckKind[]).map((k) => ({
                  value: k,
                  label: CHECK_WORD[k],
                }))}
              />
            </Group>
            {check === "could_not_check" ? (
              <PickField
                label="Why not"
                value={cannot}
                onChange={setCannot}
                placeholder="Choose the reason"
                options={(Object.keys(CANNOT_WORD) as (keyof typeof CANNOT_WORD)[]).map((k) => ({
                  value: k,
                  label: CANNOT_WORD[k],
                }))}
              />
            ) : null}
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function VerifyDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [how, setHow] = useState<"ok" | "back">("ok");
  const [why, setWhy] = useState("");
  const own = sp.enteredBy === me;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Verify · ${t.name}`}
      description="A second person reads what was typed against the analyser print."
      submit={how === "ok" ? "Verified" : "Send back"}
      missing={
        own
          ? "You typed this result: a second person verifies it. Change who is signed in under Demo."
          : how === "back" && why.trim().length < 4
            ? "Say what is wrong"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          if (how === "ok") {
            x.stage = "release";
            x.verifiedBy = me;
          } else {
            x.stage = "analyser";
            x.value = undefined;
          }
          log(
            d,
            me,
            "Bench",
            how === "ok" ? "Verified a result" : "Sent a result back",
            `${x.id} · ${t.name}${how === "back" ? ` · ${why.trim()}` : ""}`,
          );
        });
        say(
          how === "ok"
            ? `${t.name} verified. It is at the release gates.`
            : `${t.name} sent back to be entered again.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What verifying will record"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head={
                how === "ok" ? `Verified · ${sp.value} ${t.unit}` : "Sent back to On the analyser"
              }
              lines={[
                `Entered by ${sp.enteredBy} at ${sp.entered}`,
                how === "back" && why.trim(),
                byLine(me),
              ]}
            />
          </>
        }
      >
        <Inset>
          <span className="text-cap text-tk-ink-3">Typed</span>
          <span className="text-head">
            <Value sp={sp} />
          </span>
          {sp.critical ? (
            <StatusTag tone="critical">
              Marked critical · {CHECK_WORD[sp.critical.check].toLowerCase()}
            </StatusTag>
          ) : null}
        </Inset>
        <Group label="Against the print">
          <Segments
            label="Against the print"
            value={how}
            onChange={setHow}
            options={[
              { value: "ok", label: "It matches" },
              { value: "back", label: "It does not match" },
            ]}
          />
        </Group>
        {how === "back" ? (
          <TextField label="What is wrong" value={why} onChange={setWhy} rows={2} />
        ) : null}
        <Gates sp={sp} />
      </DialogCols>
    </FormDialog>
  );
}

function ReleaseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const blocked = gates(s, sp).find((g) => !g.ok);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={sp.critical ? `Release and alert · ${t.name}` : `Release · ${t.name}`}
      description="Release snapshots the unit, the range, the flag, the lots and the QC."
      submit={sp.critical ? "Release and alert" : "Release"}
      missing={blocked ? `${blocked.label}: ${blocked.word}` : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.stage = "released";
          x.released = NOW.time;
          x.releasedBy = me;
          if (x.critical) {
            d.seq += 1;
            d.alerts.unshift({
              id: `CA-${d.seq}`,
              spec: x.id,
              pt: x.pt,
              test: x.test,
              value: x.value!,
              level: 0,
              state: "open",
              raised: NOW.time,
              events: [
                { at: NOW.time, what: "Raised on release; sent to the orderer", by: "MedSync" },
              ],
              calls: [],
            });
          }
          log(
            d,
            me,
            "Bench",
            sp.critical ? "Released with a critical alert" : "Released a result",
            `${x.id} · ${t.name} ${x.value} ${t.unit}`,
          );
        });
        say(
          sp.critical
            ? `${t.name} released. The alert is raised: phone the ward.`
            : `${t.name} released to ${sp.from}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What release will record"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head={`Released · ${t.name} ${sp.value} ${t.unit}`}
              lines={[
                `Snapshot: unit ${t.unit}, range from the signed catalogue, no flag`,
                sp.qcOverride && `QC hold overridden by ${sp.qcOverride.by}`,
                sp.critical &&
                  "Critical alert to the orderer; escalates on the signed response time",
                "The doctor sees it now; the patient after review",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <Inset>
          <span className="text-head">
            <Value sp={sp} />
          </span>
          <span className="text-cap text-tk-ink-2">
            Entered by {sp.enteredBy} · verified by {sp.verifiedBy}
          </span>
        </Inset>
        <Group label="Before release">
          <Gates sp={sp} />
        </Group>
      </DialogCols>
    </FormDialog>
  );
}

function DeltaDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [out, setOut] = useState<DeltaOutcome | null>(null);
  const [note, setNote] = useState("");
  const effect = (o: DeltaOutcome | null) =>
    o === "recollect"
      ? "The specimen is rejected as a possible wrong sample and a new one is asked for"
      : o === "mislabel_confirmed"
        ? "The specimen is rejected and a nonconformity is opened"
        : o
          ? "The release gate clears; the decision goes on the report's record"
          : "Choose a decision";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Delta check · ${t.name}`}
      description="The signed delta rule for this test fired. Release waits until someone decides, with a note."
      submit="Record the decision"
      missing={!out ? "Choose a decision" : note.trim().length < 4 ? "Add a note" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.delta = { ...x.delta!, outcome: out!, note: note.trim(), by: me };
          if (out === "recollect" || out === "mislabel_confirmed") {
            x.stage = "rejected";
            x.rejected = {
              reason: "possible_wrong_sample",
              note: note.trim(),
              by: me,
              at: NOW.time,
            };
          }
          if (out === "mislabel_confirmed") {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `Wrong sample confirmed by a delta check: ${x.id}`,
              source: "mislabel",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              actions: [],
            });
          }
          log(d, me, "Bench", "Decided a delta check", `${x.id} · ${DELTA_WORD[out!]}`);
        });
        say(
          out === "mislabel_confirmed"
            ? "Rejected, and a nonconformity is open."
            : out === "recollect"
              ? "Rejected; the ward is asked for a new sample."
              : "Decided. The release gate is clear.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the decision will do"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head={out ? DELTA_WORD[out] : "No decision yet"}
              lines={[effect(out), note.trim() && `“${note.trim()}”`, byLine(me)]}
            />
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Inset>
            <span className="text-cap text-tk-ink-3">Last result · {sp.delta!.prevAt}</span>
            <span className={cx("text-head font-semibold", NUM)}>
              {sp.delta!.prev} <span className="text-cap text-tk-ink-3 font-normal">{t.unit}</span>
            </span>
          </Inset>
          <Inset>
            <span className="text-cap text-tk-ink-3">This result · today {sp.entered}</span>
            <span className="text-head">
              <Value sp={sp} />
            </span>
          </Inset>
        </div>
        <span className="text-cap text-tk-ink-3">
          The rule, its basis and its source are signed by the lab lead and the CSO; the sample
          shows no limit.
        </span>
        <Group label="Decision">
          <RadioGroup
            label="Decision"
            value={out}
            onChange={setOut}
            options={(Object.keys(DELTA_WORD) as DeltaOutcome[]).map((k) => ({
              value: k,
              label: DELTA_WORD[k],
            }))}
          />
        </Group>
        <TextField
          label="Note"
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="What you checked, and with whom"
        />
      </DialogCols>
    </FormDialog>
  );
}

function OverrideDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const [why, setWhy] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Override the QC hold"
      description="Release this one result while QC for its test is failed. The lead's, with a recorded reason."
      submit="Override for this result"
      missing={!lead ? LEAD_ONLY : why.trim().length < 8 ? "Give the reason" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.specs.find((y) => y.id === id)!.qcOverride = { why: why.trim(), by: me };
          log(d, me, "Quality", "Overrode a QC hold", `${id} · ${why.trim()}`);
        });
        say("Override recorded. The QC gate is clear for this result only.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the override will record"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head="QC hold overridden"
              lines={[
                "This result only; the test stays held",
                "Listed on the nonconformity's look-back",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <TextField
          label="Reason"
          value={why}
          onChange={setWhy}
          rows={3}
          placeholder="For example: repeated on the second analyser, which passed QC"
        />
      </DialogCols>
    </FormDialog>
  );
}

function AmendDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [value, setValue] = useState("");
  const [why, setWhy] = useState("");
  const pattern = t.dp ? new RegExp(`^\\d+\\.\\d{${t.dp}}$`) : /^\d+$/;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Amend · ${t.name}`}
      description="The old value stays on the record, struck through. The ward is told."
      submit="Amend the result"
      missing={
        !pattern.test(value.trim())
          ? `Type the new value with ${t.dp} decimals`
          : value.trim() === sp.value
            ? "The value is the same"
            : why.trim().length < 6
              ? "Say why"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.amended = { from: x.value!, why: why.trim(), by: me, at: NOW.time };
          x.value = value.trim();
          const a = d.alerts.find((y) => y.spec === id);
          if (a) {
            a.state = "open";
            a.ack = undefined;
            a.events.push({ at: NOW.time, what: "Corrected: the alert reopens", by: me });
          }
          log(
            d,
            me,
            "Bench",
            "Amended a result",
            `${x.id} · ${x.amended.from} → ${x.value} ${t.unit} · ${why.trim()}`,
          );
        });
        say(`${t.name} amended. ${sp.from} is told.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the amendment will record"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head={`Amended · ${sp.value} → ${value.trim() || "…"} ${t.unit}`}
              lines={[
                "The first value stays, struck through",
                sp.critical && "The critical alert reopens",
                why.trim() && `“${why.trim()}”`,
                byLine(me),
              ]}
            />
          </>
        }
      >
        <Inset>
          <span className="text-cap text-tk-ink-3">Released</span>
          <Value sp={sp} />
        </Inset>
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">New value</span>
          <Input
            aria-label={`New value, in ${t.unit}`}
            inputMode="decimal"
            unit={t.unit}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
            className={cx("w-48", NUM)}
          />
        </div>
        <TextField
          label="Why"
          value={why}
          onChange={setWhy}
          rows={2}
          placeholder="For example: typing error found on review"
        />
      </DialogCols>
    </FormDialog>
  );
}

const ROLES = [
  "Medical officer",
  "Consultant",
  "Intern doctor",
  "Clinical officer",
  "Nurse",
  "Ward phone",
] as const;
const MAY_ACK = new Set<string>([
  "Medical officer",
  "Consultant",
  "Intern doctor",
  "Clinical officer",
]);

function CallDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const a = s.alerts.find((x) => x.id === id)!;
  const t = test(a.test);
  const [to, setTo] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number] | "">("");
  const [out, setOut] = useState<"reached" | "no_answer">("reached");
  const [rb, setRb] = useState(false);
  const acks = out === "reached" && rb && !!role && MAY_ACK.has(role);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Log a call"
      description="Say the patient, the test and the value; ask them to read it back."
      submit={acks ? "Log and acknowledge" : "Log the call"}
      missing={!to.trim() ? "Say who you called" : !role ? "Choose their role" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.alerts.find((y) => y.id === id)!;
          x.calls.push({
            at: NOW.time,
            to: to.trim(),
            role: role as string,
            outcome: out,
            readBack: out === "reached" && rb,
            by: me,
          });
          x.events.push({
            at: NOW.time,
            what: `Phoned ${to.trim()} (${role}): ${out === "reached" ? (rb ? "reached, read back" : "reached, not read back") : "no answer"}`,
            by: me,
          });
          if (acks) {
            x.state = "acknowledged";
            x.ack = { by: to.trim(), at: NOW.time, how: "phone" };
          }
          log(
            d,
            me,
            "Criticals",
            acks ? "Critical acknowledged by phone" : "Phoned a critical result",
            `${x.spec} · ${to.trim()}, ${role}`,
          );
        });
        say(acks ? "Acknowledged by phone, with read-back." : "Call logged. The alert stays open.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the call will record"
        aside={
          <>
            <Side label="Say this">
              <Inset>
                <StatusTag tone="critical">Critical</StatusTag>
                <span className="font-medium">
                  {t.name} {a.value} {t.unit}
                </span>
                <span className="text-cap text-tk-ink-2">
                  {ptLine(a.pt)} · specimen {a.spec}
                </span>
              </Inset>
            </Side>
            <Recorded
              head={acks ? "Acknowledged by phone" : "Call logged; the alert stays open"}
              lines={[
                `${to.trim() || "…"}${role ? `, ${role.toLowerCase()}` : ""} · ${out === "reached" ? (rb ? "read back" : "not read back") : "no answer"}`,
                !acks &&
                  out === "reached" &&
                  role &&
                  !MAY_ACK.has(role) &&
                  "Nurses and ward phones never acknowledge: keep trying a clinician",
                byLine(me),
              ]}
              after="A phone acknowledgement can be disputed by the doctor named."
            />
          </>
        }
      >
        <TextField
          label="Who you spoke to"
          value={to}
          onChange={setTo}
          placeholder="Name, or the ward desk"
        />
        <PickField
          label="Their role"
          value={role}
          onChange={setRole}
          placeholder="Choose the role"
          options={ROLES.map((r) => ({ value: r, label: r }))}
        />
        <Group label="Outcome">
          <Segments
            label="Outcome"
            value={out}
            onChange={setOut}
            options={[
              { value: "reached", label: "Reached" },
              { value: "no_answer", label: "No answer" },
            ]}
          />
        </Group>
        {out === "reached" ? (
          <Checkbox
            label="They read the value back correctly"
            checked={rb}
            onChange={(e) => setRb(e.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function UnreachedDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const a = s.alerts.find((x) => x.id === id)!;
  const [note, setNote] = useState("");
  const next = Math.min(2, a.level + 1) as 0 | 1 | 2;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Could not reach anyone"
      description="Records who was tried and sends the alert to the next contacts now."
      submit={
        a.level < 2 ? `Escalate to ${LEVEL_WORD[next].toLowerCase()}` : "Record and keep trying"
      }
      missing={note.trim().length < 4 ? "Say who you tried" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.alerts.find((y) => y.id === id)!;
          x.level = next;
          x.events.push({
            at: NOW.time,
            what: `Could not reach anyone (${note.trim()}); sent to ${LEVEL_WORD[next].toLowerCase()}`,
            by: me,
          });
          log(
            d,
            me,
            "Criticals",
            "Could not reach anyone",
            `${x.spec} · escalated to ${LEVEL_WORD[next].toLowerCase()}`,
          );
        });
        say(`Escalated to ${LEVEL_WORD[next].toLowerCase()}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Escalated · ${LEVEL_WORD[next]}`}
            lines={[
              `Alert ${a.id} · ${ptLine(a.pt)}`,
              `Calls so far: ${a.calls.length}`,
              byLine(me),
            ]}
          />
        }
      >
        <TextField
          label="Who you tried"
          value={note}
          onChange={setNote}
          rows={3}
          placeholder="For example: ward desk twice, the orderer's phone off"
        />
      </DialogCols>
    </FormDialog>
  );
}

export function BenchDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  switch (ask.kind) {
    case "receive":
      return <ReceiveDialog key={ask.id ?? "any"} id={ask.id} onClose={close} />;
    case "reject":
      return <RejectDialog id={ask.id} onClose={close} />;
    case "load":
      return <LoadDialog ids={ask.ids} onClose={close} />;
    case "result":
      return <ResultDialog id={ask.id} onClose={close} />;
    case "verify":
      return <VerifyDialog id={ask.id} onClose={close} />;
    case "release":
      return <ReleaseDialog id={ask.id} onClose={close} />;
    case "delta":
      return <DeltaDialog id={ask.id} onClose={close} />;
    case "override":
      return <OverrideDialog id={ask.id} onClose={close} />;
    case "amend":
      return <AmendDialog id={ask.id} onClose={close} />;
    case "call":
      return <CallDialog id={ask.id} onClose={close} />;
    case "unreached":
      return <UnreachedDialog id={ask.id} onClose={close} />;
    default:
      return null;
  }
}
