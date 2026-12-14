/**
 * Bench, Results and Criticals (live: /lab/bench, /lab/bench/[orderId], /lab/needs-you/criticals). The bench runs a
 * specimen from receipt to release: To receive, Received, On the analyser, To verify, To release. A row opens its
 * panel underneath; every act opens a record dialog with the form on the left and what it will write on the right.
 * Results are flagged High or Low against the ranges in effect on the test menu (lab-ranges.ts), and a value past
 * a signed critical limit must be marked critical before it is saved or released;
 * the release raises an alert that is phoned with read-back until someone acknowledges it.
 */
import type {
  Alert,
  CheckKind,
  DeltaOutcome,
  Part,
  RejectReason,
  Spec,
  Stage,
  TestSection,
} from "./lab-data";
import type { RangeEdits } from "./lab-menu-data";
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
  Timeline,
} from "@/components/tether-kit";
import { ChipPick, LockedUnit } from "./desk-fields";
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
  alertResult,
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
  ordererRole,
  ptLine,
  ptMore,
  PTS,
  qcHeld,
  REJECT_WORD,
  specPeople,
  STAGE_WORD,
  test,
  TEST_SECTION_WORD,
  TEST_SECTIONS,
  useLab,
} from "./lab-data";
import { cannotRun } from "./lab-equipment-data";
import { MicroCriticals } from "./lab-micro-sens";
import {
  byLine,
  ChipsMulti,
  opts,
  reasonOf,
  Recorded,
  SpecCell,
  SpecTags,
  Value,
} from "./lab-parts";
import { critHit } from "./lab-ranges";
import {
  cellError,
  firstGap,
  FlagCell,
  flagged,
  flagWord,
  keyOf,
  neededParts,
  readSpec,
  ResultList,
  valueWord,
} from "./lab-readout";
import { reviewOf, snapLots, traceOf } from "./lab-stock-x";
import { Gates, partsOf, valuesOf, Workspace, writeResult } from "./lab-workspace";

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
type Section = "" | TestSection;

/** What a release snapshots: one result's range and flag, or for several, how many are flagged (each listed). */
function releaseRange(sp: Spec, edits: RangeEdits): { text: string; flag: string } {
  const reads = readSpec(sp, edits).filter((r) => r.need);
  if (reads.length > 1) {
    const n = reads.filter(flagged).length;
    return {
      text: "Each result's own, listed with it",
      flag: n ? `${n} of ${reads.length} flagged` : "None flagged",
    };
  }
  const r = reads[0]!;
  const g = r.range;
  const has = !!g && (g.lo !== undefined || g.hi !== undefined);
  return {
    text: r.p.choices
      ? "None: a word result"
      : has
        ? `${g.text} ${r.p.unit}${g.band ? ` (${g.band})` : ""}`
        : (g?.text ?? "Not set"),
    flag: flagWord(r),
  };
}
/** A specimen's results as one line, for the audit trail and the record asides. */
const resultLine = (sp: Spec) => {
  const reads = readSpec(sp).filter((r) => r.need);
  return reads.length === 1 ? valueWord(reads[0]!) : `${reads.length} results`;
};

export function BenchPage() {
  const { s, mut, say, me, setAsk, view, setView } = useLab();
  const [stage, openId] = view("bench", "to_receive").split("|") as [Stage, string?];
  const [section, setSection] = useState<Section>("");
  const [scan, setScan] = useState("");
  const n = (st: Stage) => s.specs.filter((x) => x.stage === st).length;
  const rows = s.specs
    .filter((x) => x.stage === stage && (!section || test(x.test).section === section))
    .sort(
      (a, b) =>
        Number(!!b.urgent) - Number(!!a.urgent) ||
        Number(lateBy(b) > 0) - Number(lateBy(a) > 0) ||
        b.waited - a.waited,
    );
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
          {TEST_SECTIONS.map((k) => (
            <FilterChip
              key={k}
              label={TEST_SECTION_WORD[k]}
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
      <Workspace
        rows={rows}
        stage={stage}
        openId={openId ?? null}
        onOpen={(k) => setView("bench", k ? `${stage}|${k}` : stage)}
      />
    </>
  );
}

/* ─── Results ─────────────────────────────────────────────────────────────────────────────────────── */

/**
 * Earlier results for the trend, invented around the released value so the chart has a shape: the first flagged
 * numeric result of the specimen, else its first numeric one. A word result has no chart.
 */
const earlier = (sp: Spec) => {
  const nums = readSpec(sp).filter((r) => r.need && !r.p.choices && r.v);
  const r = nums.find(flagged) ?? nums[0];
  if (!r) return null;
  const v = Number(r.v);
  const days = ["Mon 30 Nov", "Thu 3 Dec", "Mon 7 Dec", "Wed 9 Dec"];
  return {
    p: r.p,
    points: [
      ...days.map((at, i) => ({
        at,
        value: Number((v * (0.88 + ((i * 37 + sp.id.length) % 9) / 40)).toFixed(r.p.dp)),
      })),
      { at: "Today", value: v },
    ],
  };
};

/** The test, its number and its tags: what was asked for, in one place. */
function TestLine({ sp }: { sp: Spec }) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="text-ui text-tk-ink">{test(sp.test).name}</span>
      <span className="text-cap text-tk-ink-3">
        <Code>{sp.id}</Code> · {test(sp.test).specimen}
      </span>
      <SpecTags sp={sp} />
    </span>
  );
}

/**
 * The result at a glance. One result: its value, unit and flag. Several: the flagged ones first, each with its
 * flag in front so the flags line up, then how many are left and that none of them is flagged.
 */
function ResultBrief({ sp }: { sp: Spec }) {
  const { s } = useLab();
  const reads = readSpec(sp, s.menu.ranges).filter((r) => r.need);
  const flags = reads.filter(flagged);
  const one = reads.length === 1 ? reads[0]! : null;
  const val = (r: (typeof reads)[number]) => (
    <span className={cx("text-tk-ink font-semibold", NUM)}>
      {r.v || <span className="text-tk-ink-3 font-normal">Not entered</span>}
      {r.v && r.p.unit && !r.p.choices ? (
        <span className="text-cap text-tk-ink-3 font-normal"> {r.p.unit}</span>
      ) : null}
    </span>
  );
  if (one)
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {val(one)}
        {flagged(one) ? <FlagCell f={one.flag} crit={one.crit} abn={one.abn} /> : null}
      </span>
    );
  const rest = reads.length - flags.length;
  return (
    <span className="flex min-w-0 flex-col gap-1">
      {flags.slice(0, 4).map((r) => (
        <span key={r.p.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <FlagCell f={r.flag} crit={r.crit} abn={r.abn} />
          <span className="text-ui text-tk-ink-2">{r.p.name}</span>
          {val(r)}
        </span>
      ))}
      <span className="text-cap text-tk-ink-3">
        {flags.length > 4 ? `${flags.length - 4} more flagged · ` : ""}
        {flags.length
          ? `${rest} of ${reads.length} not flagged`
          : `${reads.length} results, none flagged`}
      </span>
    </span>
  );
}

const SENT_WORD = /^Sent the report (to the ward|by (.+))$/;
/** When and by whom it was released, and how the report was sent, if it has been. */
function ReleasedCell({ sp }: { sp: Spec }) {
  const { s } = useLab();
  const sent = s.audit.find((a) => SENT_WORD.test(a.action) && a.details.startsWith(`${sp.id} `));
  const how = sent ? SENT_WORD.exec(sent.action)! : null;
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className={cx("text-ui text-tk-ink", NUM)}>{sp.released}</span>
      <span className="text-cap text-tk-ink-3">{sp.releasedBy}</span>
      {how ? (
        <span className="text-cap text-tk-ink-3">
          Report sent {how[2] ? `by ${how[2]}` : "to the ward"}
        </span>
      ) : null}
    </span>
  );
}

export function ResultsPage() {
  const { s, setAsk, view, setView } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"" | "flagged" | "critical" | "amended" | "paper">("");
  const v = view("results", "");
  const openId = v.startsWith("open:") ? v.slice(5) : null;
  const all = s.specs.filter((x) => x.stage === "released");
  const isFlagged = (x: Spec) =>
    !!x.critical || readSpec(x, s.menu.ranges).some((r) => r.need && flagged(r));
  const rows = all
    .filter((x) => {
      const hay = `${x.id} ${PTS[x.pt]!.name} ${PTS[x.pt]!.no} ${test(x.test).name}`.toLowerCase();
      return (
        (!q || hay.includes(q.toLowerCase())) &&
        (!only ||
          (only === "flagged"
            ? isFlagged(x)
            : only === "critical"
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
            label="Flagged"
            n={all.filter(isFlagged).length}
            on={only === "flagged"}
            onClick={() => setOnly(only === "flagged" ? "" : "flagged")}
          />
          <FilterChip
            label="Critical"
            n={all.filter((x) => x.critical).length}
            critical={{
              open: s.alerts.filter(
                (a) => a.state === "open" && all.some((x) => x.id === a.spec && x.critical),
              ).length,
            }}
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
            head: "Patient",
            cell: (sp) => (
              <span className="flex min-w-0 flex-col gap-1.5">
                <SpecCell sp={sp} />
                <span className="flex flex-col gap-1.5 @3xl:hidden">
                  <TestLine sp={sp} />
                  <ResultBrief sp={sp} />
                  <span className="text-cap text-tk-ink-3">
                    Released <span className={NUM}>{sp.released}</span> · {sp.releasedBy}
                  </span>
                </span>
              </span>
            ),
          },
          { key: "test", head: "Test", wide: true, cell: (sp) => <TestLine sp={sp} /> },
          { key: "value", head: "Result", wide: true, cell: (sp) => <ResultBrief sp={sp} /> },
          {
            key: "rel",
            head: "Released",
            wide: true,
            right: true,
            cell: (sp) => <ReleasedCell sp={sp} />,
          },
        ]}
        groups={[{ title: "Today", rows }]}
        rowKey={(sp) => sp.id}
        open={openId}
        onOpen={(k) => setView("results", k ? `open:${k}` : "")}
        empty="No released result matches."
        peek={(sp) => {
          const t = test(sp.test);
          const lots = traceOf(s, sp.id);
          const review = reviewOf(s, sp.id);
          const trend = earlier(sp);
          const snap = releaseRange(sp, s.menu.ranges);
          const amendedPart = sp.amended?.part
            ? partsOf(t).find((p) => p.id === sp.amended!.part)
            : undefined;
          return (
            <>
              <div className="flex min-w-0 flex-col gap-2">
                <PeekHead>
                  {t.name} · <Code>{sp.id}</Code>
                </PeekHead>
                <ResultList reads={readSpec(sp, s.menu.ranges)} />
              </div>
              <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-2">
                  <PeekHead>Snapshot at release</PeekHead>
                  <PeekFacts
                    items={[
                      [
                        "Unit",
                        t.parts
                          ? "Fixed by the test for each result"
                          : t.choices
                            ? "None: a word from the test's list"
                            : `${t.unit} (fixed by the test)`,
                      ],
                      ["Reference range", snap.text],
                      ["Flag", snap.flag],
                      [
                        "QC at release",
                        sp.qcOverride ? `Overridden: ${sp.qcOverride.why}` : "Passed for this test",
                      ],
                      ["Lots in use", lots.map((l) => l.lot).join(", ") || "Not recorded"],
                      ...(review?.open
                        ? ([["Lot review", `Held for review: ${review.recall.why}`]] as [
                            string,
                            string,
                          ][])
                        : []),
                      ["Entered", `${sp.enteredBy} at ${sp.entered}`],
                      ["Verified", sp.verifiedBy ?? "Not recorded"],
                      ["Released", `${sp.releasedBy} at ${sp.released}`],
                    ]}
                  />
                  {sp.amended ? (
                    <Inset>
                      <span className="font-medium">
                        Amended{amendedPart ? ` ${amendedPart.name}` : ""}:{" "}
                        <s className="text-tk-ink-3">{sp.amended.from}</s> →{" "}
                        {amendedPart ? (sp.parts?.[amendedPart.id] ?? "") : sp.value}{" "}
                        {amendedPart ? (amendedPart.choices ? "" : amendedPart.unit) : t.unit}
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
                  <PeekHead>
                    {trend ? `${trend.p.name}, earlier results (sample)` : "Earlier results"}
                  </PeekHead>
                  {trend ? (
                    <LineChart
                      label={`${trend.p.name} for ${PTS[sp.pt]!.name}, earlier results`}
                      unit={trend.p.unit}
                      points={trend.points}
                      height={120}
                    />
                  ) : (
                    <span className="text-cap text-tk-ink-3">A word result: no chart.</span>
                  )}
                </div>
              </div>
              <span className="flex flex-wrap gap-1.5">
                <Button size="s" onClick={() => setAsk({ kind: "report", id: sp.id })}>
                  Report
                </Button>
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
            value: open.length + s.micro.cultures.filter((c) => c.crit?.state === "open").length,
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
            value:
              s.alerts.reduce(
                (n, a) => n + a.calls.filter((c) => !c.at.includes("day")).length,
                0,
              ) +
              s.micro.cultures.reduce(
                (n, c) => n + (c.crit?.calls.filter((x) => /^\d\d:\d\d$/.test(x.at)).length ?? 0),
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
                    {alertResult(a).name}{" "}
                    <span className={cx("font-semibold", NUM)}>{a.value}</span>{" "}
                    <span className="text-cap text-tk-ink-3">{alertResult(a).unit}</span>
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
      <MicroCriticals state={v} />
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

const LATE_WORD = {
  ward: "Held at the ward",
  round: "Came with the next round",
  porter: "Waited for a porter",
  other: "Another reason",
} as const;
type LateWhy = keyof typeof LATE_WORD;

function ReceiveDialog({ id, onClose }: { id?: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const waiting = s.specs.filter((x) => x.stage === "to_receive");
  const [pick, setPick] = useState(id ?? "");
  const [match, setMatch] = useState(false);
  const [proc, setProc] = useState(false);
  const [late, setLate] = useState<LateWhy | "">("");
  const [why, setWhy] = useState("");
  const sp = s.specs.find((x) => x.id === pick);
  const old = !!sp && sp.waited > 60;
  const lateWord = reasonOf(LATE_WORD, late, why);
  const twins = sp
    ? s.specs.filter(
        (x) =>
          x.id !== sp.id &&
          x.pt === sp.pt &&
          x.test === sp.test &&
          x.stage !== "rejected" &&
          x.stage !== "to_receive",
      )
    : [];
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
              : old && !late
                ? "Say why it is received late"
                : old && late === "other" && why.trim().length < 4
                  ? "Describe the other reason"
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
            `${x.id} · ${test(x.test).name}${old ? ` · late: ${lateWord}` : ""}`,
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
                  `Goes to Received in ${TEST_SECTION_WORD[test(sp.test).section]}`,
                  sp.highRisk && "High-risk procedure followed",
                  old && `Late: collected ${sp.waited} min ago · ${lateWord || "reason to come"}`,
                  byLine(me),
                ]}
                after="You can undo a receipt for 5 minutes."
              />
              {twins.length ? (
                <Side label={`Same patient and test on the bench · ${twins.length}`}>
                  <Related
                    empty=""
                    rows={twins.map((x) => ({
                      key: x.id,
                      title: x.id,
                      note: `${STAGE_WORD[x.stage]} · collected ${x.collected}`,
                    }))}
                  />
                </Side>
              ) : null}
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
              <>
                <ChipPick<LateWhy>
                  label="Why it is received late"
                  value={late}
                  onChange={setLate}
                  options={opts(LATE_WORD)}
                  note={`Collected ${sp.waited} min ago`}
                />
                <TextField
                  label={late === "other" ? "The reason" : "Note"}
                  optional={late !== "other"}
                  value={why}
                  onChange={setWhy}
                  rows={2}
                />
              </>
            ) : null}
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const RECOLLECT_WORD = { urgent: "Urgent", routine: "With the next round" } as const;

function RejectDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const who = specPeople(sp);
  const [why, setWhy] = useState<RejectReason | "">("");
  const [again, setAgain] = useState<keyof typeof RECOLLECT_WORD>(sp.urgent ? "urgent" : "routine");
  const [note, setNote] = useState("");
  const fromWard = s.specs.filter(
    (x) => x.id !== id && x.from === sp.from && x.stage === "rejected" && x.rejected,
  );
  const samePt = s.specs.filter(
    (x) => x.id !== id && x.pt === sp.pt && x.stage !== "released" && x.stage !== "rejected",
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Reject a specimen"
      description="The ward sees the reason and is asked for a new sample."
      submit="Reject the specimen"
      missing={
        !why
          ? "Choose the reason"
          : why === "unlabelled_or_mislabelled" && note.trim().length < 4
            ? "Say what was wrong with the label"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.stage = "rejected";
          x.rejected = {
            reason: why as RejectReason,
            note: note.trim() || undefined,
            by: me,
            at: NOW.time,
            recollect: again,
          };
          log(
            d,
            me,
            "Bench",
            "Rejected a specimen",
            `${x.id} · ${REJECT_WORD[why as RejectReason].toLowerCase()} · new sample: ${RECOLLECT_WORD[again].toLowerCase()}`,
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
                `New sample on the same order: ${RECOLLECT_WORD[again].toLowerCase()}`,
                `Told: ${who.orderedBy}, and ${who.collectedBy} who took it`,
                byLine(me),
              ]}
            />
            {fromWard.length ? (
              <Side label={`Rejected from ${sp.from} today · ${fromWard.length}`}>
                <Related
                  empty=""
                  rows={fromWard.map((x) => ({
                    key: x.id,
                    title: `${x.id} · ${REJECT_WORD[x.rejected!.reason]}`,
                    note: `${test(x.test).name} · ${x.rejected!.at}`,
                  }))}
                />
              </Side>
            ) : null}
            {samePt.length ? (
              <Side label={`Same patient, still open · ${samePt.length}`}>
                <Related
                  empty=""
                  rows={samePt.map((x) => ({
                    key: x.id,
                    title: `${x.id} · ${test(x.test).name}`,
                    note: STAGE_WORD[x.stage],
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <ChipPick<RejectReason>
          label="Why"
          value={why}
          onChange={setWhy}
          options={opts(REJECT_WORD).filter((o) => o.value !== "possible_wrong_sample")}
          note={
            why === "delayed" ? `Collected ${sp.collected}; waited ${sp.waited} min` : undefined
          }
        />
        <ChipPick
          label="New sample"
          value={again}
          onChange={setAgain}
          options={opts(RECOLLECT_WORD)}
        />
        <TextField
          label={
            why === "unlabelled_or_mislabelled"
              ? "What was wrong with the label"
              : "Note to the ward"
          }
          optional={why !== "unlabelled_or_mislabelled"}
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
  const notAuth = chosen.map((x) => cannotRun(s, test(x.test), me)).find(Boolean);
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
            : notAuth
              ? `${notAuth}: an authorised user loads it`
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

function ResultDialog({
  id,
  vals: given,
  crit: critFirst,
  onClose,
}: {
  id: string;
  vals?: Record<string, string>;
  crit?: boolean;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [vals, setVals] = useState<Record<string, string>>(() => given ?? valuesOf(sp));
  const [comment, setComment] = useState("");
  const [crit, setCrit] = useState(!!critFirst);
  const [check, setCheck] = useState<CheckKind | null>(null);
  const [cannot, setCannot] = useState<keyof typeof CANNOT_WORD | "">("");
  const ps = neededParts(t, vals);
  const miss = firstGap(t, vals);
  const gap = miss && !(vals[miss.id] ?? "").trim() ? miss : undefined;
  const bad = miss && !gap ? miss : undefined;
  const hits = ps.filter((p) => critHit(keyOf(t, p), vals[p.id] ?? "", s.menu.ranges));
  const unitOf = (p: Part) => (p.choices ? "" : ` ${p.unit}`);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Enter the result · ${t.name}`}
      description="Typed in the test's fixed unit, exactly as the analyser prints it."
      submit="Save preliminary"
      missing={
        gap
          ? `${gap.choices ? "Choose" : "Type"} ${gap.name}`
          : bad
            ? `${bad.name}: ${cellError(bad, vals[bad.id]!)}`
            : hits.length && !crit
              ? `${hits.map((p) => p.name).join(", ")} is beyond the critical limit: mark it critical`
              : crit && !check
                ? "Say how the critical was checked"
                : crit && check === "could_not_check" && !cannot
                  ? "Say why it could not be checked"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = writeResult(d, id, vals, me);
          x.comment = comment.trim() || undefined;
          x.critical =
            crit && check
              ? { check, why: cannot ? CANNOT_WORD[cannot] : undefined, by: me }
              : undefined;
          log(
            d,
            me,
            "Bench",
            "Entered a result",
            `${x.id} · ${t.name} ${resultLine(x)}${crit ? " · marked critical" : ""}`,
          );
        });
        say(`${t.name} saved as preliminary. It waits in To verify for a second look.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the entry will record"
        aside={
          <>
            <Who sp={sp} />
            <Recorded
              head={`Preliminary · ${t.name}`}
              lines={[
                ...ps.map((p) => `${p.name} ${vals[p.id]?.trim() || "…"}${unitOf(p)}`),
                "Flag: High or Low against the signed range, at release",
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
        {ps.map((p) => {
          if (p.choices) {
            const options = p.choices.map((c) => ({ value: c, label: c }));
            const set = (v: string) => setVals({ ...vals, [p.id]: v });
            return p.choices.length <= 6 ? (
              <ChipPick
                key={p.id}
                label={p.name}
                value={vals[p.id] ?? ""}
                onChange={set}
                options={options}
              />
            ) : (
              <PickField
                key={p.id}
                label={p.name}
                value={vals[p.id] ?? ""}
                onChange={set}
                placeholder="Choose"
                options={options}
              />
            );
          }
          const err = cellError(p, vals[p.id] ?? "");
          return (
            <div key={p.id} className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">{p.name}</span>
              <LockedUnit
                label={p.name}
                unit={p.unit}
                value={vals[p.id] ?? ""}
                error={err}
                onChange={(v) => setVals({ ...vals, [p.id]: v.replace(/[^\d.]/g, "") })}
                className="w-48"
              />
              <span className={cx("text-cap", err ? "text-tk-ink font-medium" : "text-tk-ink-3")}>
                {err
                  ? `Not saved: ${err.toLowerCase()}, as the analyser prints it.`
                  : `Unit fixed by the test: ${p.unit}, ${p.dp} decimal${p.dp === 1 ? "" : "s"}. Never converted.`}
              </span>
            </div>
          );
        })}
        <TextField
          label="Comment for the report"
          optional
          value={comment}
          onChange={setComment}
          rows={2}
        />
        <Checkbox
          label="Mark critical"
          note={
            hits.length
              ? `Beyond the signed critical limit: ${hits.map((p) => p.name).join(", ")}`
              : "Within the signed critical limits; tick to mark it critical anyway"
          }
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

const BACK_WORD = {
  typing: "Typing error",
  decimals: "Decimals not as printed",
  wrong_line: "Wrong specimen or line",
  print: "Print unclear: rerun",
  other: "Another reason",
} as const;
type BackWhy = keyof typeof BACK_WORD;

function VerifyDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [how, setHow] = useState<"ok" | "back">("ok");
  const [back, setBack] = useState<BackWhy | "">("");
  const [why, setWhy] = useState("");
  const own = sp.enteredBy === me;
  const backWord = reasonOf(BACK_WORD, back, why);
  const before = s.audit.filter(
    (a) => a.cat === "Bench" && a.action === "Sent a result back" && a.details.startsWith(sp.id),
  );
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
          : how === "back" && !back
            ? "Choose what is wrong"
            : how === "back" && back === "other" && why.trim().length < 4
              ? "Describe what is wrong"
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
            `${x.id} · ${t.name}${how === "back" ? ` · ${backWord}` : ""}`,
          );
        });
        say(
          how === "ok"
            ? `${t.name} verified. It is at the release gates.`
            : `${t.name} sent back to ${sp.enteredBy} to be entered again.`,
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
              head={how === "ok" ? `Verified · ${resultLine(sp)}` : "Sent back to On the analyser"}
              lines={[
                `Entered by ${sp.enteredBy} at ${sp.entered}`,
                how === "back" && `Why: ${backWord || "…"}`,
                how === "back" ? `${sp.enteredBy} enters it again` : "Next: the release gates",
                byLine(me),
              ]}
            />
            {before.length ? (
              <Side label={`Sent back before · ${before.length}`}>
                <Related
                  empty=""
                  rows={before.map((a) => ({
                    key: a.id,
                    title: a.details.split(" · ").slice(2).join(" · ") || a.action,
                    note: `${a.who} · ${a.at}`,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <Inset>
          <span className="text-cap text-tk-ink-3">Typed</span>
          {t.parts ? (
            <ResultList reads={readSpec(sp, s.menu.ranges)} />
          ) : (
            <span className="text-head">
              <Value sp={sp} />
            </span>
          )}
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
          <>
            <ChipPick<BackWhy>
              label="What is wrong"
              value={back}
              onChange={setBack}
              options={opts(BACK_WORD)}
            />
            <TextField
              label={back === "other" ? "What is wrong" : "Note"}
              optional={back !== "other"}
              value={why}
              onChange={setWhy}
              rows={2}
            />
          </>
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
          snapLots(d, x);
          if (x.critical) {
            /* One alert per result past its limit; one for the headline when marked by judgement. */
            const reads = readSpec(x, d.menu.ranges).filter((r) => r.need);
            const past = reads.filter((r) => r.crit);
            for (const r of past.length ? past : reads.slice(0, 1)) {
              d.seq += 1;
              d.alerts.unshift({
                id: `CA-${d.seq}`,
                spec: x.id,
                pt: x.pt,
                test: x.test,
                value: r.v,
                ...(t.parts ? { part: r.p.name, unit: r.p.choices ? "" : r.p.unit } : {}),
                level: 0,
                state: "open",
                raised: NOW.time,
                events: [
                  { at: NOW.time, what: "Raised on release; sent to the orderer", by: "Tether" },
                ],
                calls: [],
              });
            }
          }
          log(
            d,
            me,
            "Bench",
            sp.critical ? "Released with a critical alert" : "Released a result",
            `${x.id} · ${t.name} ${resultLine(x)}`,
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
              head={`Released · ${t.name} ${resultLine(sp)}`}
              lines={[
                t.parts
                  ? `Snapshot: each result's unit, range and flag · ${releaseRange(sp, s.menu.ranges).flag.toLowerCase()}`
                  : `Snapshot: ${t.choices ? "the word" : `unit ${t.unit}`}, range ${releaseRange(sp, s.menu.ranges).text}, flag ${releaseRange(sp, s.menu.ranges).flag.toLowerCase()}`,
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
          {t.parts ? (
            <ResultList reads={readSpec(sp, s.menu.ranges)} />
          ) : (
            <span className="text-head">
              <Value sp={sp} />
            </span>
          )}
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

const WITH_WORD = {
  ward: "The ward",
  orderer: "The orderer",
  earlier: "Earlier results",
  repeat: "A repeat on this specimen",
} as const;
type With = keyof typeof WITH_WORD;

function DeltaDialog({
  id,
  out: first,
  onClose,
}: {
  id: string;
  out?: DeltaOutcome;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [out, setOut] = useState<DeltaOutcome | null>(first ?? null);
  const [withs, setWiths] = useState<With[]>([]);
  const [note, setNote] = useState("");
  const withWord = withs.map((w) => WITH_WORD[w].toLowerCase()).join(", ");
  const full = withWord ? `${note.trim()} (checked with ${withWord})` : note.trim();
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
      missing={
        !out
          ? "Choose a decision"
          : !withs.length
            ? "Say what you checked it against"
            : note.trim().length < 4
              ? "Add a note"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          x.delta = { ...x.delta!, outcome: out!, note: full, by: me };
          if (out === "recollect" || out === "mislabel_confirmed") {
            x.stage = "rejected";
            x.rejected = {
              reason: "possible_wrong_sample",
              note: full,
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
              lines={[
                effect(out),
                `Checked with: ${withWord || "…"}`,
                note.trim() && `“${note.trim()}”`,
                byLine(me),
              ]}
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
        <ChipsMulti<With>
          label="Checked with"
          value={withs}
          onChange={setWiths}
          options={opts(WITH_WORD)}
        />
        <TextField
          label="Note"
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="What you found, and with whom"
        />
      </DialogCols>
    </FormDialog>
  );
}

const OVERRIDE_WORD = {
  second: "Repeated on an analyser that passed QC",
  urgent: "Urgent, agreed with the orderer",
  other: "Another reason",
} as const;
type OverrideWhy = keyof typeof OVERRIDE_WORD;
const OVERRIDE_REF: Record<OverrideWhy, string> = {
  second: "Which analyser and run",
  urgent: "Agreed with",
  other: "The reason",
};

function OverrideDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [kind, setKind] = useState<OverrideWhy | "">("");
  const [ref, setRef] = useState("");
  const why = kind ? (kind === "other" ? ref.trim() : `${OVERRIDE_WORD[kind]}: ${ref.trim()}`) : "";
  const nc = s.ncs.find(
    (n) => n.status !== "closed" && n.source === "qc_reject" && n.title.startsWith(t.name),
  );
  const others = s.specs.filter((x) => x.id !== id && x.test === sp.test && x.qcOverride);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Override the QC hold · ${t.name}`}
      description="Release this one result while QC for its test is failed. The lead's, with a recorded reason."
      submit="Override for this result"
      missing={
        !lead
          ? LEAD_ONLY
          : !kind
            ? "Choose the reason"
            : ref.trim().length < 3
              ? kind === "urgent"
                ? "Name who agreed"
                : kind === "second"
                  ? "Name the analyser and run"
                  : "Give the reason"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.specs.find((y) => y.id === id)!.qcOverride = { why, by: me };
          log(d, me, "Quality", "Overrode a QC hold", `${id} · ${why}`);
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
                `Why: ${why || "…"}`,
                "This result only; the test stays held",
                nc ? `Listed on ${nc.id}'s look-back` : "Listed on the look-back",
                byLine(me),
              ]}
            />
            <Side label="The hold">
              <Related
                empty="No nonconformity open for this hold."
                rows={
                  nc
                    ? [
                        {
                          key: nc.id,
                          title: nc.title,
                          note: `${nc.id} · ${nc.owner ? `owner ${nc.owner}` : "not given out"}`,
                        },
                      ]
                    : []
                }
              />
            </Side>
            {others.length ? (
              <Side label={`Already overridden on this test · ${others.length}`}>
                <Related
                  empty=""
                  rows={others.map((x) => ({
                    key: x.id,
                    title: x.id,
                    note: `${x.qcOverride!.by} · ${x.qcOverride!.why}`,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <ChipPick<OverrideWhy>
          label="Reason"
          value={kind}
          onChange={setKind}
          options={opts(OVERRIDE_WORD)}
        />
        {kind ? (
          <TextField
            label={OVERRIDE_REF[kind]}
            value={ref}
            onChange={setRef}
            rows={kind === "other" ? 3 : undefined}
            placeholder={
              kind === "second"
                ? "For example: Chemistry analyser 2, run at 10:15"
                : kind === "urgent"
                  ? "Name and role"
                  : undefined
            }
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const AMEND_WORD = {
  typing: "Typing error found on review",
  wrong_spec: "Entered against the wrong specimen",
  rerun: "Repeated on the same specimen",
  other: "Another reason",
} as const;
type AmendWhy = keyof typeof AMEND_WORD;

function AmendDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const orderer = specPeople(sp).orderedBy;
  const reads = readSpec(sp, s.menu.ranges).filter((r) => r.need);
  const [partId, setPartId] = useState(t.parts ? "" : "main");
  const [value, setValue] = useState("");
  const [kind, setKind] = useState<AmendWhy | "">("");
  const [note, setNote] = useState("");
  const [told, setTold] = useState<"orderer" | "ward" | "app" | "">("");
  const why = reasonOf(AMEND_WORD, kind, note);
  const toldWord =
    told === "orderer"
      ? `${orderer}, by phone`
      : told === "ward"
        ? `${sp.from} desk, by phone`
        : told === "app"
          ? "Through Tether only"
          : "";
  const cur = reads.find((r) => r.p.id === partId);
  const p = cur?.p;
  const unit = p && !p.choices ? ` ${p.unit}` : "";
  const valueOk = !!p && (p.choices ? !!value : !!value.trim() && !cellError(p, value));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Amend · ${t.name}`}
      description="The old value stays on the record, struck through. The ward is told."
      submit="Amend the result"
      missing={
        !p
          ? "Choose the result to amend"
          : !valueOk
            ? p.choices
              ? "Choose the new word"
              : `Type the new value with ${p.dp} decimal${p.dp === 1 ? "" : "s"}`
            : value.trim() === cur!.v
              ? "The value is the same"
              : !kind
                ? "Choose why"
                : kind === "other" && note.trim().length < 6
                  ? "Describe why"
                  : !told
                    ? "Say who is told"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          const head = neededParts(t, valuesOf(x))[0]!.id;
          x.amended = {
            from: cur!.v,
            why,
            by: me,
            at: NOW.time,
            told: toldWord,
            ...(t.parts ? { part: p!.id } : {}),
          };
          if (t.parts) x.parts = { ...x.parts, [p!.id]: value.trim() };
          if (!t.parts || p!.id === head) x.value = value.trim();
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
            `${x.id} · ${t.parts ? `${p!.name} ` : ""}${cur!.v} → ${value.trim()}${unit} · ${why} · told ${toldWord}`,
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
              head={`Amended${p && t.parts ? ` ${p.name}` : ""} · ${cur?.v ?? "…"} → ${value.trim() || "…"}${unit}`}
              lines={[
                "The first value stays, struck through",
                `Why: ${why || "…"}`,
                `Told: ${toldWord || "…"}`,
                sp.critical && "The critical alert reopens",
                byLine(me),
              ]}
            />
            {sp.amended ? (
              <Side label="Amended before">
                <Related
                  empty=""
                  rows={[
                    {
                      key: "a",
                      title: `${sp.amended.part ? `${partsOf(t).find((x) => x.id === sp.amended!.part)?.name ?? ""} ` : ""}${sp.amended.from} → ${sp.amended.part ? (sp.parts?.[sp.amended.part] ?? "") : sp.value}`,
                      note: `${sp.amended.by} · ${sp.amended.at} · ${sp.amended.why}`,
                    },
                  ]}
                />
              </Side>
            ) : null}
          </>
        }
      >
        {t.parts ? (
          <PickField
            label="Result to amend"
            value={partId}
            onChange={(v) => {
              setPartId(v);
              setValue("");
            }}
            placeholder="Choose the result"
            options={reads.map((r) => ({ value: r.p.id, label: `${r.p.name} · ${valueWord(r)}` }))}
          />
        ) : (
          <Inset>
            <span className="text-cap text-tk-ink-3">Released</span>
            <Value sp={sp} />
          </Inset>
        )}
        {p?.choices ? (
          p.choices.length <= 6 ? (
            <ChipPick
              label="New word"
              value={value}
              onChange={setValue}
              options={p.choices.map((c) => ({ value: c, label: c }))}
            />
          ) : (
            <PickField
              label="New word"
              value={value}
              onChange={setValue}
              placeholder="Choose"
              options={p.choices.map((c) => ({ value: c, label: c }))}
            />
          )
        ) : p ? (
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">New value</span>
            <Input
              aria-label={`New value, in ${p.unit || "no unit"}`}
              inputMode="decimal"
              unit={p.unit || "no unit"}
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
              className={cx("w-48", NUM)}
            />
          </div>
        ) : null}
        <ChipPick<AmendWhy>
          label="Why"
          value={kind}
          onChange={setKind}
          options={opts(AMEND_WORD)}
        />
        <TextField
          label={kind === "other" ? "Why" : "Note"}
          optional={kind !== "other"}
          value={note}
          onChange={setNote}
          rows={2}
        />
        <ChipPick
          label="Who is told"
          value={told}
          onChange={setTold}
          options={[
            { value: "orderer", label: `The orderer, ${orderer}` },
            { value: "ward", label: `${sp.from} desk` },
            { value: "app", label: "Through Tether only" },
          ]}
          note={sp.critical ? "A critical result is phoned again with read-back." : undefined}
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
  const sp = s.specs.find((x) => x.id === a.spec);
  const orderer = sp ? specPeople(sp).orderedBy : "";
  const desk = sp ? `${sp.from} desk` : "";
  const [to, setTo] = useState("");
  const [role, setRole] = useState<(typeof ROLES)[number] | "">("");
  const [out, setOut] = useState<"reached" | "no_answer">("reached");
  const [rb, setRb] = useState(false);
  const acks = out === "reached" && rb && !!role && MAY_ACK.has(role);
  const quick = to === orderer && orderer ? "orderer" : to === desk && desk ? "desk" : "";
  const nextLevel = LEVEL_WORD[Math.min(2, a.level + 1)]!;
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
                  {alertResult(a).name} {a.value} {alertResult(a).unit}
                </span>
                {a.part ? <span className="text-cap text-tk-ink-2">{t.name}</span> : null}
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
                !acks && `Next: keep trying; then ${nextLevel.toLowerCase()}`,
                byLine(me),
              ]}
              after="A phone acknowledgement can be disputed by the doctor named."
            />
            <Side label={`Calls so far · ${a.calls.length}`}>
              <Related
                empty="No call logged yet."
                rows={a.calls.map((c, i) => ({
                  key: `${c.at}-${i}`,
                  title: `${c.to}, ${c.role.toLowerCase()}`,
                  note: `${c.at} · ${c.outcome === "reached" ? (c.readBack ? "read back" : "not read back") : "no answer"} · ${c.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        {sp ? (
          <ChipPick
            label="Quick pick"
            value={quick}
            onChange={(v) => {
              if (v === "orderer") {
                setTo(orderer);
                const r = ordererRole(orderer);
                if ((ROLES as readonly string[]).includes(r)) setRole(r as (typeof ROLES)[number]);
              } else {
                setTo(desk);
                setRole("Ward phone");
              }
            }}
            options={[
              { value: "orderer", label: `The orderer, ${orderer}` },
              { value: "desk", label: desk },
            ]}
          />
        ) : null}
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

const TRIED_WORD = {
  orderer: "The orderer",
  desk: "The ward desk",
  dept: "Department contact",
  other: "Someone else",
} as const;
type Tried = keyof typeof TRIED_WORD;

function UnreachedDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const a = s.alerts.find((x) => x.id === id)!;
  const [tried, setTried] = useState<Tried[]>([]);
  const [note, setNote] = useState("");
  const next = Math.min(2, a.level + 1) as 0 | 1 | 2;
  const triedWord = [...tried.map((x) => TRIED_WORD[x].toLowerCase()), note.trim()]
    .filter(Boolean)
    .join(", ");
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
      missing={
        !tried.length && note.trim().length < 4
          ? "Choose who you tried"
          : tried.includes("other") && note.trim().length < 4
            ? "Name the other person or number"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.alerts.find((y) => y.id === id)!;
          x.level = next;
          x.events.push({
            at: NOW.time,
            what: `Could not reach anyone (${triedWord}); sent to ${LEVEL_WORD[next].toLowerCase()}`,
            by: me,
          });
          log(
            d,
            me,
            "Criticals",
            "Could not reach anyone",
            `${x.spec} · tried ${triedWord} · escalated to ${LEVEL_WORD[next].toLowerCase()}`,
          );
        });
        say(`Escalated to ${LEVEL_WORD[next].toLowerCase()}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={a.level < 2 ? `Escalated · ${LEVEL_WORD[next]}` : "Recorded; still trying"}
              lines={[
                `Alert ${a.id} · ${ptLine(a.pt)}`,
                `Tried: ${triedWord || "…"}`,
                a.level < 2
                  ? `${LEVEL_WORD[next]} are sent the alert now`
                  : "Already at the hospital contacts: keep calling",
                byLine(me),
              ]}
            />
            <Side label={`Calls logged · ${a.calls.length}`}>
              <Related
                empty="No call logged yet. Log each call as you make it."
                rows={a.calls.map((c, i) => ({
                  key: `${c.at}-${i}`,
                  title: `${c.to}, ${c.role.toLowerCase()}`,
                  note: `${c.at} · ${c.outcome === "reached" ? "reached" : "no answer"}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipsMulti<Tried>
          label="Who you tried"
          value={tried}
          onChange={setTried}
          options={opts(TRIED_WORD)}
        />
        <TextField
          label={tried.includes("other") ? "Who else" : "Note"}
          optional={!tried.includes("other")}
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="For example: the orderer's phone off"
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
      return <ResultDialog id={ask.id} vals={ask.vals} crit={ask.crit} onClose={close} />;
    case "verify":
      return <VerifyDialog id={ask.id} onClose={close} />;
    case "release":
      return <ReleaseDialog id={ask.id} onClose={close} />;
    case "delta":
      return <DeltaDialog id={ask.id} out={ask.out} onClose={close} />;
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
