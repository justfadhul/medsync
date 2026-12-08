/**
 * A doctor's dashboard made only from Tether Kit parts, to see them working together. Every control acts on
 * in-page state. Patients in clinic are the clinic-floor fixture; the two ward patients are the clerking and
 * monitoring fixtures; NEWS2 is the product's engine. Lab results, tasks and orders are samples and say so.
 */
import type {
  Activity,
  AllergyState,
  FlagItem,
  Health,
  Medicine,
  Problem,
  Result,
  SyncState,
  TriageLevel,
  Vital,
  VitalEntry,
  WorkState,
} from "@/components/tether-kit";
import type { Acvpu, OxygenStatus } from "@/lib/triage/types";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIcon,
  CalendarClockIcon,
  ClipboardCheckIcon,
  FlagIcon,
  LayoutDashboardIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react";

import {
  ActivityFeed,
  AllergyList,
  AppShell,
  Banner,
  Button,
  Card,
  CardHead,
  CodeStatus,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  ConsciousnessInput,
  CriticalResult,
  cx,
  DataTable,
  Dialog,
  EmptyState,
  ErrorState,
  Fact,
  Field,
  FilterBar,
  FlagList,
  HandoverCard,
  IC,
  ICON,
  Input,
  Label,
  LineChart,
  Loading,
  MedicineList,
  Menu,
  NoteBlocks,
  Notice,
  ObsGrid,
  ObsSetForm,
  OrderLine,
  PageHeader,
  PatientBar,
  PatientRow,
  ProblemList,
  QueueRow,
  ResultPanel,
  RiskTag,
  SavedViews,
  ScoreBreakdown,
  ScoreChip,
  Segments,
  SideNav,
  SignatureLine,
  Skeleton,
  SplitPane,
  Stat,
  StatRow,
  StatusTag,
  SyncStatus,
  Tabs,
  Tag,
  TaskItem,
  Textarea,
  ToastRegion,
  TriageTag,
  useToasts,
  VitalInput,
  VitalRows,
  VitalTile,
  WaitMeter,
} from "@/components/tether-kit";
import { deskData, floorData, NEWS2_WORDS, news2Tone, obsData, scoreNews2 } from "./show-data";

const ic = "size-3.5";
const hhmm = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const ME = "Dr Sample (you)";

type Step = "line" | "called" | "with" | "tests" | "done" | "ward";
const STEP: Record<Step, { state: WorkState; words: string }> = {
  line: { state: "todo", words: "In the line" },
  called: { state: "doing", words: "Called" },
  with: { state: "live", words: "With you" },
  tests: { state: "doing", words: "At tests" },
  done: { state: "done", words: "Done" },
  ward: { state: "live", words: "Admitted" },
};
interface Order {
  key: string;
  what: string;
  why?: string;
  urgent: boolean;
  stage: number;
}
const STAGES: { state: WorkState; words: string }[] = [
  { state: "todo", words: "Requested" },
  { state: "doing", words: "Sample taken" },
  { state: "live", words: "In the lab" },
  { state: "done", words: "Resulted" },
];
interface Score {
  total: number;
  tone?: Health;
  provisional: boolean;
  at: string;
}
interface Pt {
  id: string;
  name: string;
  who: string;
  code?: string;
  place: string;
  reason: string;
  level: TriageLevel | null;
  levelText: string;
  step: Step;
  waited: number;
  allergies: AllergyState;
  vitals: Vital[] | null;
  score: Score | null;
  flags: FlagItem[] | null;
  blocks: { key: string; head: string; text: string }[] | null;
  meds: Medicine[];
  problems: Problem[];
  results: { title: string; collected: string; rows: Result[]; reviewed: boolean } | null;
  critical: { result: Result; told: string; ack: string | null } | null;
  orders: Order[];
  note: string;
  signed: string | null;
  resus: boolean;
  risks: ("isolation" | "falls")[];
  chart: boolean;
  plan: string;
  handed: boolean;
}

const A_LISTED: AllergyState = {
  state: "listed",
  items: [
    {
      substance: "Sample substance A",
      reaction: "Rash",
      severity: "Mild",
      confirmed: "Confirmed by the patient",
    },
  ],
};
const A_NONE: AllergyState = {
  state: "none_known",
  words: "No known allergies. Asked this visit.",
};
const A_MISSING: AllergyState = { state: "not_recorded", words: "Allergies not recorded" };
const PANEL_OK: Result[] = [
  {
    key: "a",
    name: "Sample test A",
    value: 14,
    unit: "units",
    range: { low: 10, high: 20 },
    previous: { value: 15, at: "Earlier" },
  },
  { key: "b", name: "Sample test B", value: 18, unit: "units", range: { low: 10, high: 20 } },
];
const PANEL_HIGH: Result[] = [
  {
    key: "a",
    name: "Sample test A",
    value: 27,
    unit: "units",
    range: { low: 10, high: 20 },
    flag: { tone: "caution", word: "High" },
    previous: { value: 22, at: "Earlier" },
  },
  { key: "b", name: "Sample test B", value: 12, unit: "units", range: { low: 10, high: 20 } },
  { key: "d", name: "Sample test D", value: null, pending: "In the lab" },
];
const CRIT: Result = {
  key: "c",
  name: "Sample test C",
  value: 4,
  unit: "units",
  range: { low: 10, high: 20 },
  flag: { tone: "critical", word: "Critical low" },
};

function seed(): Pt[] {
  const f = floorData();
  const d = deskData();
  const o = obsData();
  const base = {
    vitals: null,
    score: null,
    flags: null,
    blocks: null,
    meds: [],
    problems: [],
    results: null,
    critical: null,
    orders: [],
    note: "",
    signed: null,
    resus: false,
    risks: [],
    chart: false,
    plan: "",
    handed: false,
  } satisfies Partial<Pt>;
  const clinic: Pt[] = f.queue
    .filter((q) => q.step !== "done")
    .slice(0, 7)
    .map((q, i) => ({
      ...base,
      id: q.id,
      name: q.name,
      who: q.who,
      code: q.code,
      place: q.clinic,
      reason: q.reason,
      level: q.level,
      levelText: q.levelText,
      step: i === 0 ? "with" : i === 1 ? "called" : i === 5 ? "tests" : "line",
      waited: Math.round(q.waitedMs / 60000),
      allergies: [A_NONE, A_MISSING, A_LISTED][i % 3]!,
      results:
        i === 5
          ? { title: "Sample panel", collected: "Collected 08:10", rows: PANEL_OK, reviewed: false }
          : null,
      orders:
        i === 5
          ? [
              {
                key: "o1",
                what: "Sample test panel",
                why: "Sample request",
                urgent: false,
                stage: 3,
              },
            ]
          : i === 0
            ? [{ key: "o1", what: "Chest X-ray", why: "Sample request", urgent: true, stage: 1 }]
            : [],
    }));
  const three: Pt = {
    ...base,
    id: "three3",
    name: d.patient.name,
    who: d.who,
    place: "Ward · sample bed 4",
    reason: "Clerking fixture: passing a lot of urine, back pain",
    level: null,
    levelText: "",
    step: "ward",
    waited: 0,
    allergies: {
      state: "listed",
      items: d.allergies.map((a) => ({ substance: a, reaction: null })),
    },
    vitals: d.vitals,
    score: {
      total: d.news2.total,
      tone: d.news2.single3 ? "critical" : news2Tone(d.news2.total),
      provisional: d.news2.provisional,
      at: "At triage",
    },
    flags: d.flags,
    blocks: d.blocks,
    meds: d.medicines.map((m, i) => ({ key: String(i), name: m, dose: null })),
    problems: [],
    results: {
      title: "Sample panel",
      collected: "Collected 07:40",
      rows: PANEL_HIGH,
      reviewed: false,
    },
    orders: [
      { key: "o1", what: "Sample test panel", why: "Sample request", urgent: false, stage: 2 },
    ],
    risks: ["falls"],
  };
  const ward: Pt = {
    ...base,
    id: "obs",
    name: "Monitoring fixture patient",
    who: "Sample · adult",
    place: "Ward · sample bed 9",
    reason: `${o.name} open, ${o.frequency}`,
    level: null,
    levelText: "",
    step: "ward",
    waited: 0,
    allergies: A_MISSING,
    vitals: o.tiles,
    score: o.news2
      ? { total: o.news2.total, tone: o.news2.tone, provisional: false, at: o.news2.at }
      : null,
    chart: true,
    meds: [
      { key: "1", name: "Ringer’s lactate", dose: "1000 mL", route: "IV", duration: "over 8 h" },
      { key: "2", name: "Ceftriaxone", dose: null, route: "IV", frequency: "daily" },
      { key: "3", name: "Paracetamol", dose: null, route: "Oral", frequency: "every 6 h" },
    ],
    problems: [
      { key: "1", name: "Sample problem A", since: "Sample", state: "active" },
      { key: "2", name: "Sample problem B", since: "Sample", state: "resolved" },
    ],
    critical: { result: CRIT, told: "Phoned to the ward at 07:52", ack: null },
    results: {
      title: "Sample panel",
      collected: "Collected 07:40",
      rows: [CRIT, ...PANEL_OK],
      reviewed: false,
    },
    risks: ["isolation"],
    resus: true,
  };
  return [...clinic, three, ward];
}
interface Task {
  id: string;
  title: string;
  due: string;
  late?: string;
  pt: string;
  done: boolean;
}

/* ─── Record observations ───────────────────────────────────────────────────────────────────────────── */

const EMPTY: VitalEntry = { value: "" };
const REASONS = [
  { value: "refused", label: "Patient declined" },
  { value: "equipment", label: "No working equipment" },
];
function ObsDialog({
  open,
  name,
  onClose,
  onRecord,
}: {
  open: boolean;
  name: string;
  onClose: () => void;
  onRecord: (vitals: Vital[], score: Score) => void;
}) {
  const [v, setV] = useState<Record<"rr" | "spo2" | "sbp" | "pulse" | "temp", VitalEntry>>({
    rr: EMPTY,
    spo2: EMPTY,
    sbp: EMPTY,
    pulse: EMPTY,
    temp: EMPTY,
  });
  const [acvpu, setAcvpu] = useState<Acvpu | null>(null);
  const [oxygen, setOxygen] = useState<OxygenStatus | "unset">("unset");
  const num = (e: VitalEntry) =>
    e.unable != null || e.value.trim() === "" || Number.isNaN(Number(e.value))
      ? null
      : Number(e.value);
  const r = scoreNews2({
    respiratoryRate: num(v.rr),
    spo2: num(v.spo2),
    spo2Scale: "scale1",
    oxygen: oxygen === "unset" ? null : oxygen,
    systolicBp: num(v.sbp),
    pulse: num(v.pulse),
    consciousness: acvpu,
    temperature: num(v.temp),
  });
  const any = r.parameters.some((p) => p.present);
  const tone = any ? (r.hasSingleParameterThree ? "critical" : news2Tone(r.total)) : undefined;
  const words = { unable: "Unable to measure", site: "Site", reason: "Reason" };
  const set = (k: keyof typeof v) => (e: VitalEntry) => setV((x) => ({ ...x, [k]: e }));
  const inputs = r.parameters.map((p) => ({
    key: p.parameter,
    label: NEWS2_WORDS[p.parameter]?.[0] ?? p.parameter,
    unit: NEWS2_WORDS[p.parameter]?.[1],
    value: p.present && p.value != null ? String(p.value) : null,
    points: p.present ? p.points : undefined,
  }));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title="Record observations"
      description={`${name}. The score is the NEWS2 engine working on what you type; a missing value is never treated as normal.`}
    >
      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_18rem]">
        <ObsSetForm
          title="New set"
          record="Record the set"
          disabledReason={any ? undefined : "Nothing has been entered"}
          onRecord={() => {
            onRecord(inputs, { total: r.total, tone, provisional: r.provisional, at: hhmm() });
            setV({ rr: EMPTY, spo2: EMPTY, sbp: EMPTY, pulse: EMPTY, temp: EMPTY });
            setAcvpu(null);
            setOxygen("unset");
          }}
          score={
            <span className="flex flex-wrap items-center gap-2">
              <ScoreChip value={any ? r.total : null} tone={tone} label="NEWS2" />
              <span className="text-cap text-tk-ink-2">
                NEWS2
                {any && r.provisional ? ` · provisional, ${r.missing.length} not recorded` : ""}
              </span>
            </span>
          }
        >
          <VitalInput
            label="Respiratory rate"
            unit="/min"
            entry={v.rr}
            onChange={set("rr")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="SpO₂"
            unit="%"
            entry={v.spo2}
            onChange={set("spo2")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="Systolic BP"
            unit="mmHg"
            entry={v.sbp}
            onChange={set("sbp")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="Pulse"
            unit="/min"
            entry={v.pulse}
            onChange={set("pulse")}
            reasons={REASONS}
            words={words}
          />
          <VitalInput
            label="Temperature"
            unit="°C"
            step={0.1}
            entry={v.temp}
            onChange={set("temp")}
            reasons={REASONS}
            words={words}
          />
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Air or oxygen</span>
            <Segments
              label="Air or oxygen"
              value={oxygen}
              onChange={setOxygen}
              options={[
                { value: "unset", label: "Not recorded" },
                { value: "air", label: "Air" },
                { value: "oxygen", label: "Oxygen" },
              ]}
            />
          </div>
          <div className="@md:col-span-2 @2xl:col-span-3">
            <ConsciousnessInput
              label="Consciousness (ACVPU)"
              value={acvpu}
              onChange={setAcvpu}
              levels={[
                { value: "A", label: "Alert" },
                { value: "C", label: "Confusion", note: "New" },
                { value: "V", label: "Voice" },
                { value: "P", label: "Pain" },
                { value: "U", label: "Unresponsive" },
              ]}
            />
          </div>
        </ObsSetForm>
        <ScoreBreakdown
          name="NEWS2"
          total={any ? r.total : null}
          tone={tone}
          incomplete={
            !any
              ? "Nothing entered yet"
              : r.provisional
                ? `Provisional: ${r.missing.length} not recorded`
                : undefined
          }
          inputs={inputs.map((i) => ({
            key: i.key,
            label: i.label,
            value: i.value ? `${i.value}${i.unit ? ` ${i.unit}` : ""}` : null,
            points: i.points ?? null,
          }))}
        />
      </div>
    </Dialog>
  );
}

const TESTS = [
  { value: "Sample test panel", label: "Sample test panel", hint: "Blood" },
  { value: "Sample urine test", label: "Sample urine test", hint: "Urine" },
  { value: "Chest X-ray", label: "Chest X-ray", hint: "Imaging" },
  { value: "ECG", label: "ECG", hint: "Bedside" },
];
function OrderDialog({
  open,
  name,
  onClose,
  onOrder,
}: {
  open: boolean;
  name: string;
  onClose: () => void;
  onOrder: (o: Omit<Order, "key" | "stage">) => void;
}) {
  const [what, setWhat] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const [urgent, setUrgent] = useState<"routine" | "urgent">("routine");
  const [tried, setTried] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New order"
      description={`For ${name}`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            onClick={() => {
              setTried(true);
              if (!what || !why.trim()) return;
              onOrder({ what, why: why.trim(), urgent: urgent === "urgent" });
              setWhat(null);
              setWhy("");
              setUrgent("routine");
              setTried(false);
            }}
          >
            Place order
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Test" error={tried && !what ? "Choose a test." : undefined}>
          {(ids) => (
            <Combobox
              {...ids}
              options={TESTS}
              value={what}
              onChange={setWhat}
              placeholder="Search tests"
              empty="No test matches"
            />
          )}
        </Field>
        <Field
          label="Clinical question"
          hint="The lab reads this."
          error={tried && !why.trim() ? "Say what you are asking." : undefined}
        >
          {(ids) => <Input {...ids} value={why} onChange={(e) => setWhy(e.target.value)} />}
        </Field>
        <Segments
          label="Urgency"
          value={urgent}
          onChange={setUrgent}
          options={[
            { value: "routine", label: "Routine" },
            { value: "urgent", label: "Urgent" },
          ]}
        />
      </div>
    </Dialog>
  );
}

/* ─── The open record ───────────────────────────────────────────────────────────────────────────────── */

type Tab = "summary" | "obs" | "results" | "orders" | "note";
function Record({
  p,
  patch,
  say,
  chart,
}: {
  p: Pt;
  patch: (id: string, change: Partial<Pt>) => void;
  say: (t: string) => void;
  chart: ReturnType<typeof obsData>;
}) {
  const [tab, setTab] = useState<Tab>("summary");
  const [obs, setObs] = useState(false);
  const [order, setOrder] = useState(false);
  const [confirm, setConfirm] = useState<"sign" | "finish" | null>(null);
  const [series, setSeries] = useState(chart.rows[0]!.key);
  const up = (change: Partial<Pt>) => patch(p.id, change);
  const noteText = p.blocks ? "written" : p.note.trim();
  const unreviewed = p.results && !p.results.reviewed ? 1 : 0;
  const strip = chart.rows.find((r) => r.key === series)!;
  const barAllergies =
    p.allergies.state === "listed"
      ? { state: "listed" as const, items: p.allergies.items.map((a) => a.substance) }
      : p.allergies;
  const empty = (title: string, body: string, action?: ReactNode) => (
    <EmptyState title={title} body={body} action={action} />
  );
  return (
    <div className="@container flex flex-col gap-3 p-3">
      <PatientBar
        name={p.name}
        who={p.who}
        ids={p.code ? [{ label: "No.", value: p.code }] : []}
        place={p.place}
        allergies={barAllergies}
        weight={null}
        tag={<Tag state={STEP[p.step].state}>{STEP[p.step].words}</Tag>}
        actions={
          <>
            <Button icon={<IC.vitals {...ICON} className={ic} />} onClick={() => setObs(true)}>
              Observations
            </Button>
            <Button icon={<IC.order {...ICON} className={ic} />} onClick={() => setOrder(true)}>
              Order
            </Button>
            <Menu
              label="More actions"
              onSelect={(id) => {
                if (id === "tests") {
                  up({ step: "tests" });
                  say(`Sent ${p.name} for tests`);
                } else if (id === "finish") setConfirm("finish");
                else if (id === "back") {
                  up({ step: "with" });
                  say(`${p.name} is back with you`);
                }
              }}
              items={[
                {
                  id: "tests",
                  label: "Send for tests",
                  disabledReason:
                    p.step === "ward"
                      ? "Admitted patients are not in the clinic line"
                      : p.step === "tests"
                        ? "Already at tests"
                        : p.step === "done"
                          ? "The visit is finished"
                          : undefined,
                },
                {
                  id: "back",
                  label: "Back from tests",
                  disabledReason: p.step === "tests" ? undefined : "Not at tests",
                },
                {
                  id: "finish",
                  label: p.step === "ward" ? "Discharge" : "Finish visit",
                  disabledReason:
                    p.step === "done"
                      ? "The visit is finished"
                      : p.signed
                        ? undefined
                        : "Sign the note first",
                },
              ]}
            />
          </>
        }
      >
        {p.level ? (
          <Fact label="Triage">
            <TriageTag level={p.level}>{p.levelText}</TriageTag>
          </Fact>
        ) : null}
        <Fact label="NEWS2">
          <span className="flex items-center gap-1.5">
            <ScoreChip value={p.score?.total ?? null} tone={p.score?.tone} label="NEWS2" />
            <span className="text-cap text-tk-ink-3">
              {p.score
                ? `${p.score.provisional ? "Incomplete · " : ""}${p.score.at}`
                : "Not scored"}
            </span>
          </span>
        </Fact>
        {p.risks.length ? (
          <Fact label="Risks">
            <span className="flex flex-wrap gap-1">
              {p.risks.map((r) => (
                <RiskTag key={r} kind={r} tone="caution">
                  {r === "isolation" ? "Isolation" : "Falls risk"}
                </RiskTag>
              ))}
            </span>
          </Fact>
        ) : null}
      </PatientBar>
      {p.critical && !p.critical.ack ? (
        <CriticalResult
          result={p.critical.result}
          word="Critical result"
          told={p.critical.told}
          action={
            <Button
              tone="primary"
              onClick={() => {
                up({ critical: { ...p.critical!, ack: `Acknowledged by you at ${hhmm()}` } });
                say("Critical result acknowledged");
              }}
            >
              Acknowledge
            </Button>
          }
        />
      ) : null}
      <Card flush>
        <Tabs
          label="Record"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "summary", label: "Summary" },
            { value: "obs", label: "Observations" },
            { value: "results", label: "Results", count: unreviewed || undefined },
            { value: "orders", label: "Orders", count: p.orders.length || undefined },
            { value: "note", label: "Note" },
          ]}
        />
        <div className="p-3">
          {tab === "summary" ? (
            <div className="grid gap-3 @3xl:grid-cols-2">
              <Card flush>
                <CardHead
                  icon={<FlagIcon {...ICON} className={ic} />}
                  title="Flags"
                  count={p.flags?.length}
                  aside={p.flags ? "Raised by the signed rules" : undefined}
                />
                <div className="px-3 py-2">
                  {p.flags?.length ? (
                    <FlagList flags={p.flags} words={{ urgent: "Urgent", caution: "Caution" }} />
                  ) : (
                    empty(
                      "No flags yet",
                      "Flags are raised from the clerking answers. This patient has not been clerked.",
                    )
                  )}
                </div>
              </Card>
              <Card flush>
                <CardHead
                  icon={<ActivityIcon {...ICON} className={ic} />}
                  title="Vital signs"
                  aside={p.score?.at}
                >
                  <Button size="s" tone="ghost" onClick={() => setObs(true)}>
                    Record
                  </Button>
                </CardHead>
                <div className="px-3 py-2">
                  {p.vitals ? (
                    <VitalRows
                      vitals={p.vitals}
                      pointsLabel={(n) => `${n} NEWS2 ${n === 1 ? "point" : "points"}`}
                    />
                  ) : (
                    empty(
                      "No observations recorded",
                      "Nothing has been measured on this visit.",
                      <Button onClick={() => setObs(true)}>Record observations</Button>,
                    )
                  )}
                </div>
              </Card>
              <Card flush>
                <CardHead icon={<IC.allergy {...ICON} className={ic} />} title="Allergies">
                  {p.allergies.state === "not_recorded" ? (
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        up({ allergies: A_NONE });
                        say("Recorded: no known allergies");
                      }}
                    >
                      Record none known
                    </Button>
                  ) : null}
                </CardHead>
                <div className="px-3 py-2">
                  <AllergyList allergies={p.allergies} />
                </div>
              </Card>
              <Card flush>
                <CardHead
                  icon={<IC.medicine {...ICON} className={ic} />}
                  title="Medicines"
                  count={p.meds.length}
                  aside="Names only: no dose is signed"
                />
                <div className="px-3 py-2">
                  <MedicineList
                    empty="None recorded"
                    groups={[{ key: "now", title: "Current", items: p.meds }]}
                  />
                </div>
              </Card>
              <Card flush>
                <CardHead title="Problems" count={p.problems.length} />
                <div className="px-3 py-2">
                  <ProblemList
                    problems={p.problems}
                    empty="No problems recorded"
                    words={{ active: "Active", resolved: "Resolved" }}
                  />
                </div>
              </Card>
              <Card>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <CodeStatus
                    label="Resuscitation status"
                    status={
                      p.resus
                        ? {
                            state: "recorded",
                            words: "Sample decision recorded",
                            by: "Sample consultant",
                          }
                        : { state: "not_recorded", words: "Not recorded" }
                    }
                  />
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => {
                      up({ resus: !p.resus });
                      say(
                        p.resus
                          ? "Cleared the resuscitation status"
                          : "Recorded the resuscitation status",
                      );
                    }}
                  >
                    {p.resus ? "Clear" : "Record"}
                  </Button>
                </div>
              </Card>
            </div>
          ) : null}
          {tab === "obs" ? (
            p.chart ? (
              <div className="flex flex-col gap-3">
                <StatRow>
                  {chart.tiles.slice(0, 4).map((t) => (
                    <VitalTile key={t.key} vital={t} />
                  ))}
                </StatRow>
                <Segments
                  label="Series"
                  value={series}
                  onChange={setSeries}
                  options={chart.rows.slice(0, 4).map((r) => ({ value: r.key, label: r.label }))}
                />
                <LineChart
                  label={strip.label}
                  unit={strip.unit}
                  points={chart.times.map((t, i) => ({
                    at: t,
                    value: typeof strip.values[i] === "number" ? (strip.values[i] as number) : null,
                  }))}
                />
                <ObsGrid label="Observations chart" times={chart.times} rows={chart.rows} />
              </div>
            ) : p.vitals ? (
              <div className="flex flex-col gap-3">
                <ScoreBreakdown
                  name="NEWS2"
                  total={p.score?.total ?? null}
                  tone={p.score?.tone}
                  incomplete={
                    p.score?.provisional ? "Provisional: some values not recorded" : undefined
                  }
                  inputs={p.vitals.map((v) => ({
                    key: v.key,
                    label: v.label,
                    value: v.value ? `${v.value}${v.unit ? ` ${v.unit}` : ""}` : null,
                    points: v.points ?? null,
                  }))}
                />
                <div>
                  <Button onClick={() => setObs(true)}>Record another set</Button>
                </div>
              </div>
            ) : (
              empty(
                "No observations recorded",
                "Record a set and the score appears here.",
                <Button tone="primary" onClick={() => setObs(true)}>
                  Record observations
                </Button>,
              )
            )
          ) : null}
          {tab === "results" ? (
            p.results ? (
              <div className="flex flex-col gap-3">
                {p.critical?.ack ? (
                  <CriticalResult
                    result={p.critical.result}
                    word="Critical result"
                    told={p.critical.told}
                    acknowledged={p.critical.ack}
                  />
                ) : null}
                <ResultPanel
                  title={p.results.title}
                  collected={p.results.collected}
                  results={p.results.rows}
                  flagged={(n) => `${n} flagged`}
                />
                <Notice>Sample tests and sample ranges, not clinical reference values.</Notice>
                <div className="flex items-center gap-2">
                  {p.results.reviewed ? (
                    <Tag state="done">Reviewed by you</Tag>
                  ) : (
                    <Button
                      tone="primary"
                      disabledReason={
                        p.critical && !p.critical.ack
                          ? "Acknowledge the critical result first"
                          : undefined
                      }
                      onClick={() => {
                        up({ results: { ...p.results!, reviewed: true } });
                        say(`Results reviewed for ${p.name}`);
                      }}
                    >
                      Mark reviewed
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              empty(
                "No results",
                "Nothing has come back for this visit.",
                <Button onClick={() => setOrder(true)}>Order a test</Button>,
              )
            )
          ) : null}
          {tab === "orders" ? (
            <div className="flex flex-col gap-2">
              {p.orders.length
                ? p.orders.map((o) => (
                    <div key={o.key} className="flex flex-wrap items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <OrderLine
                          what={o.what}
                          why={o.why}
                          urgency={o.urgent ? "Urgent" : undefined}
                          by={ME}
                          stage={STAGES[o.stage]!}
                        />
                      </div>
                      <Button
                        size="s"
                        tone="ghost"
                        disabledReason={o.stage === 3 ? "Already resulted" : undefined}
                        onClick={() =>
                          up({
                            orders: p.orders.map((x) =>
                              x.key === o.key ? { ...x, stage: x.stage + 1 } : x,
                            ),
                          })
                        }
                      >
                        Next stage
                      </Button>
                    </div>
                  ))
                : empty("No orders", "Nothing has been requested on this visit.")}
              <div>
                <Button icon={<PlusIcon {...ICON} className={ic} />} onClick={() => setOrder(true)}>
                  New order
                </Button>
              </div>
            </div>
          ) : null}
          {tab === "note" ? (
            <div className="flex flex-col gap-3">
              {p.blocks ? (
                <NoteBlocks blocks={p.blocks} />
              ) : p.signed ? (
                <p className="text-ui text-tk-ink m-0 whitespace-pre-wrap">{p.note}</p>
              ) : (
                <Field label="Note" hint="A signed note cannot be edited; it can only be amended.">
                  {(ids) => (
                    <Textarea
                      {...ids}
                      rows={5}
                      value={p.note}
                      onChange={(e) => up({ note: e.target.value })}
                      placeholder="Write the note"
                    />
                  )}
                </Field>
              )}
              <SignatureLine
                kind="Written by"
                name={p.signed ? ME : undefined}
                role={p.signed ? "Medical officer" : undefined}
                at={p.signed ?? undefined}
                awaiting="Draft, not signed"
              />
              <div className="flex items-center gap-2">
                {p.signed ? (
                  <Tag state="done">Signed</Tag>
                ) : (
                  <Button
                    tone="primary"
                    disabledReason={noteText ? undefined : "The note is empty"}
                    onClick={() => setConfirm("sign")}
                  >
                    Sign note
                  </Button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </Card>
      <ObsDialog
        open={obs}
        name={p.name}
        onClose={() => setObs(false)}
        onRecord={(vitals, score) => {
          up({ vitals, score });
          setObs(false);
          setTab("obs");
          say(
            `Observations recorded for ${p.name}: NEWS2 ${score.total}${score.provisional ? ", incomplete" : ""}`,
          );
        }}
      />
      <OrderDialog
        open={order}
        name={p.name}
        onClose={() => setOrder(false)}
        onOrder={(o) => {
          up({
            orders: [...p.orders, { ...o, key: `o${p.orders.length + 1}-${o.what}`, stage: 0 }],
          });
          setOrder(false);
          setTab("orders");
          say(`Ordered ${o.what} for ${p.name}`);
        }}
      />
      <ConfirmDialog
        open={confirm === "sign"}
        title="Sign this note?"
        body="A signed note becomes part of the record. It can be amended later but not edited."
        confirm="Sign"
        cancel="Keep as draft"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          up({ signed: hhmm() });
          setConfirm(null);
          say(`Note signed for ${p.name}`);
        }}
      />
      <ConfirmDialog
        open={confirm === "finish"}
        title={p.step === "ward" ? "Discharge this patient?" : "Finish this visit?"}
        body="The visit is closed and the patient leaves your list. The record stays."
        confirm={p.step === "ward" ? "Discharge" : "Finish visit"}
        cancel="Not yet"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          up({ step: "done" });
          setConfirm(null);
          say(`Visit finished for ${p.name}`);
        }}
      />
    </div>
  );
}

/* ─── The dashboard ─────────────────────────────────────────────────────────────────────────────────── */

type Page = "today" | "patients" | "results" | "tasks" | "handover";
type Scene = "live" | "loading" | "empty" | "error" | "offline";
type Theme = "auto" | "light" | "dark";
const next: Partial<Record<Step, { to: Step; verb: string; said: string }>> = {
  line: { to: "called", verb: "Call", said: "Called" },
  called: { to: "with", verb: "Start", said: "Started seeing" },
  tests: { to: "with", verb: "Back in", said: "Back from tests:" },
};

export function DoctorSite() {
  const all = useMemo(() => seed(), []);
  const chart = useMemo(() => obsData(), []);
  const [pts, setPts] = useState(all);
  const [page, setPage] = useState<Page>("today");
  const [scene, setScene] = useState<Scene>("live");
  const [theme, setTheme] = useState<Theme>("auto");
  const [openId, setOpenId] = useState(all[0]!.id);
  const [view, setView] = useState<"clinic" | "ward" | "done">("clinic");
  const [filters, setFilters] = useState<string[]>([]);
  const [palette, setPalette] = useState(false);
  const [feed, setFeed] = useState<Activity[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [tasks, setTasks] = useState<Task[]>([
    {
      id: "1",
      title: "Review the critical result",
      due: "Now",
      late: "Overdue",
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
    { id: "4", title: "Countersign the student note", due: "14:00", pt: all[0]!.id, done: true },
  ]);
  const toasts = useToasts();
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  useEffect(() => {
    if (scene !== "loading") return;
    const t = setTimeout(() => setScene("live"), 2500);
    return () => clearTimeout(t);
  }, [scene]);

  const offline = scene === "offline";
  const say = (text: string) => {
    toasts.push(offline ? `${text}. Kept on this device` : text);
    setFeed((x) =>
      [
        {
          key: `${x.length}-${text}`,
          who: "You",
          what: text.charAt(0).toLowerCase() + text.slice(1),
          at: hhmm(),
        },
        ...x,
      ].slice(0, 20),
    );
  };
  const patch = (id: string, change: Partial<Pt>) =>
    setPts((x) => x.map((p) => (p.id === id ? { ...p, ...change } : p)));
  const list = scene === "empty" ? [] : pts;
  const jobs = scene === "empty" ? [] : tasks;
  const open = (id: string) => {
    const p = pts.find((x) => x.id === id);
    if (!p) return;
    setView(p.step === "ward" ? "ward" : p.step === "done" ? "done" : "clinic");
    setOpenId(id);
    setPage("patients");
  };
  const clinic = list.filter((p) => p.step !== "ward" && p.step !== "done");
  const ward = list.filter((p) => p.step === "ward");
  const done = list.filter((p) => p.step === "done");
  const waiting = clinic.filter((p) => p.step === "line" || p.step === "called");
  const withMe = clinic.filter((p) => p.step === "with");
  const toReview = list.filter((p) => p.results && !p.results.reviewed);
  const crit = list.filter((p) => p.critical && !p.critical.ack);
  const due = jobs.filter((t) => !t.done);
  const sync: SyncState = offline ? "offline" : "saved";
  const step = (p: Pt) => {
    const n = next[p.step];
    if (!n) return;
    patch(p.id, { step: n.to });
    say(`${n.said} ${p.name}`);
    if (n.to === "with") open(p.id);
  };
  const callNext = () => {
    const p = [...waiting]
      .filter((x) => x.step === "line")
      .sort((a, b) => (a.level ?? 4) - (b.level ?? 4) || b.waited - a.waited)[0];
    if (p) step(p);
  };
  const shown = (view === "clinic" ? clinic : view === "ward" ? ward : done).filter(
    (p) =>
      (!filters.includes("flag") || !!p.flags?.length || !!p.critical) &&
      (!filters.includes("results") || (p.results && !p.results.reviewed)),
  );
  const sel = shown.find((p) => p.id === openId) ?? shown[0];
  const row = (p: Pt, i: number) => (
    <QueueRow
      key={p.id}
      position={i + 1}
      name={p.name}
      who={p.who}
      code={p.code}
      triage={<TriageTag level={p.level}>{p.levelText}</TriageTag>}
      wait={
        p.step === "line" || p.step === "called" ? (
          <WaitMeter
            minutes={p.waited}
            target={30}
            words={{ waited: (m) => `${m} min`, over: (m) => `${m} min over target` }}
          />
        ) : undefined
      }
      step={STEP[p.step]}
      action={
        <span className="flex gap-1">
          {next[p.step] ? (
            <Button
              size="s"
              tone={p.step === "called" ? "primary" : "secondary"}
              onClick={() => step(p)}
            >
              {next[p.step]!.verb}
            </Button>
          ) : null}
          <Button size="s" tone="ghost" onClick={() => open(p.id)}>
            Open
          </Button>
        </span>
      }
    />
  );
  const titles: Record<Page, string> = {
    today: "Today",
    patients: "Patients",
    results: "Results to review",
    tasks: "Tasks",
    handover: "Handover",
  };
  const body = () => {
    if (scene === "loading")
      return (
        <div className="flex flex-col gap-3">
          <Loading>Loading your day</Loading>
          <div className="grid gap-3 @3xl:grid-cols-2">
            {[5, 4, 3, 4].map((n, i) => (
              <Card key={i}>
                <Skeleton lines={n} />
              </Card>
            ))}
          </div>
        </div>
      );
    if (scene === "error")
      return (
        <ErrorState
          title="Your list could not be loaded"
          body="The connection dropped before the list arrived. Nothing you wrote was lost."
          action={
            <Button tone="primary" onClick={() => setScene("loading")}>
              Try again
            </Button>
          }
        />
      );
    if (page === "today")
      return (
        <div className="flex flex-col gap-3">
          {crit.map((p) => (
            <CriticalResult
              key={p.id}
              result={p.critical!.result}
              word="Critical result"
              told={`${p.name} · ${p.critical!.told}`}
              action={
                <span className="flex gap-1">
                  <Button onClick={() => open(p.id)}>Open patient</Button>
                  <Button
                    tone="primary"
                    onClick={() => {
                      patch(p.id, {
                        critical: { ...p.critical!, ack: `Acknowledged by you at ${hhmm()}` },
                      });
                      say(`Critical result acknowledged for ${p.name}`);
                    }}
                  >
                    Acknowledge
                  </Button>
                </span>
              }
            />
          ))}
          <StatRow>
            <Stat
              label="Waiting for you"
              value={waiting.length}
              note={
                waiting.length
                  ? `Longest ${Math.max(...waiting.map((p) => p.waited))} min`
                  : "Nobody waiting"
              }
            />
            <Stat label="With you" value={withMe.length} note={withMe[0]?.name ?? "Room free"} />
            <Stat
              label="Results to review"
              value={toReview.length}
              note={crit.length ? `${crit.length} critical` : "None critical"}
            />
            <Stat
              label="Tasks due"
              value={due.length}
              note={due.some((t) => t.late) ? "1 overdue" : "None overdue"}
            />
          </StatRow>
          <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="flex min-w-0 flex-col gap-3">
              <Card flush>
                <CardHead
                  icon={<IC.patient {...ICON} className={ic} />}
                  title="Your clinic line"
                  count={clinic.length}
                  aside="Most urgent first"
                >
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={
                      waiting.some((p) => p.step === "line")
                        ? undefined
                        : "Nobody is waiting in the line"
                    }
                    onClick={callNext}
                  >
                    Call next
                  </Button>
                </CardHead>
                <div className="px-3">
                  {clinic.length ? (
                    [...clinic]
                      .sort((a, b) => (a.level ?? 4) - (b.level ?? 4) || b.waited - a.waited)
                      .map(row)
                  ) : (
                    <div className="py-3">
                      <EmptyState
                        title="Nobody in your line"
                        body="Patients appear here once reception or triage sends them to you."
                      />
                    </div>
                  )}
                </div>
              </Card>
              <Card flush>
                <CardHead
                  icon={<IC.bed {...ICON} className={ic} />}
                  title="Your ward patients"
                  count={ward.length}
                />
                <div className="flex flex-col gap-2 px-3 py-2">
                  {ward.length ? (
                    ward.map((p) => (
                      <PatientRow
                        key={p.id}
                        name={p.name}
                        who={p.who}
                        place={p.place}
                        onOpen={() => open(p.id)}
                        score={
                          <ScoreChip
                            value={p.score?.total ?? null}
                            tone={p.score?.tone}
                            label="NEWS2"
                          />
                        }
                        tags={
                          <>
                            {p.critical && !p.critical.ack ? (
                              <StatusTag tone="critical">Critical result</StatusTag>
                            ) : null}
                            {p.allergies.state === "not_recorded" ? (
                              <StatusTag tone="caution">Allergies not recorded</StatusTag>
                            ) : null}
                          </>
                        }
                      />
                    ))
                  ) : (
                    <EmptyState
                      title="No admitted patients"
                      body="Patients you admit appear here."
                    />
                  )}
                </div>
              </Card>
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <Card flush>
                <CardHead
                  icon={<ClipboardCheckIcon {...ICON} className={ic} />}
                  title="Tasks"
                  count={due.length}
                >
                  <Button size="s" tone="ghost" onClick={() => setPage("tasks")}>
                    All tasks
                  </Button>
                </CardHead>
                <div className="px-3">
                  {jobs.length ? (
                    jobs.slice(0, 4).map((t) => (
                      <TaskItem
                        key={t.id}
                        title={t.title}
                        due={t.due}
                        late={t.late}
                        done={t.done}
                        onDone={(d) => {
                          setTasks((x) => x.map((y) => (y.id === t.id ? { ...y, done: d } : y)));
                          say(d ? `Done: ${t.title}` : `Reopened: ${t.title}`);
                        }}
                      />
                    ))
                  ) : (
                    <p className="text-cap text-tk-ink-3 m-0 py-2">No tasks</p>
                  )}
                </div>
              </Card>
              <Card flush>
                <CardHead
                  icon={<IC.result {...ICON} className={ic} />}
                  title="Results to review"
                  count={toReview.length}
                >
                  <Button size="s" tone="ghost" onClick={() => setPage("results")}>
                    All results
                  </Button>
                </CardHead>
                <div className="flex flex-col gap-1 px-3 py-2">
                  {toReview.length ? (
                    toReview.map((p) => {
                      const n = p.results!.rows.filter((r) => r.flag).length;
                      return (
                        <PatientRow
                          key={p.id}
                          name={p.name}
                          who={p.results!.title}
                          onOpen={() => open(p.id)}
                          tags={
                            n ? (
                              <Tag state="doing">{n} flagged</Tag>
                            ) : (
                              <Tag state="todo">None flagged</Tag>
                            )
                          }
                        />
                      );
                    })
                  ) : (
                    <p className="text-cap text-tk-ink-3 m-0">Nothing to review</p>
                  )}
                </div>
              </Card>
              <Card flush>
                <CardHead title="Your activity" count={feed.length || undefined} />
                <div className="px-3 py-1">
                  <ActivityFeed
                    label="Activity"
                    items={feed.slice(0, 6)}
                    empty="Nothing yet this session."
                  />
                </div>
              </Card>
            </div>
          </div>
        </div>
      );
    if (page === "patients")
      return (
        <div className="flex flex-col gap-3">
          <SavedViews
            label="Lists"
            current={view}
            onChange={(id) => setView(id as typeof view)}
            views={[
              { id: "clinic", label: "In clinic", count: clinic.length },
              { id: "ward", label: "Admitted", count: ward.length },
              { id: "done", label: "Seen today", count: done.length },
            ]}
          >
            <FilterBar
              label="Filters"
              clear="Clear"
              active={filters}
              onChange={setFilters}
              filters={[
                { id: "flag", label: "Flagged" },
                { id: "results", label: "Results waiting" },
              ]}
            />
          </SavedViews>
          {shown.length && sel ? (
            <SplitPane
              listLabel="Patients"
              detailLabel="Open record"
              list={
                <div className="flex flex-col p-1">
                  {shown.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-current={p.id === sel.id ? "true" : undefined}
                      onClick={() => setOpenId(p.id)}
                      className={cx(
                        "rounded-ctl focus-visible:outline-tk-accent flex flex-col gap-0.5 px-2 py-1.5 text-left outline-none focus-visible:outline-2",
                        p.id === sel.id ? "bg-tk-accent-tint" : "hover:bg-tk-hover",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={cx(
                            "text-ui font-medium",
                            p.id === sel.id ? "text-tk-accent" : "text-tk-ink",
                          )}
                        >
                          {p.name}
                        </span>
                        {p.score ? (
                          <ScoreChip value={p.score.total} tone={p.score.tone} label="NEWS2" />
                        ) : null}
                      </span>
                      <span className="text-cap text-tk-ink-3">
                        {p.who} · {STEP[p.step].words}
                      </span>
                    </button>
                  ))}
                </div>
              }
            >
              <Record key={sel.id} p={sel} patch={patch} say={say} chart={chart} />
            </SplitPane>
          ) : (
            <EmptyState
              title={
                filters.length
                  ? "No patient matches these filters"
                  : view === "done"
                    ? "Nobody seen yet today"
                    : "No patients on this list"
              }
              body={
                filters.length
                  ? "Clear the filters to see the whole list."
                  : view === "done"
                    ? "Sign a note and finish a visit, and the patient moves here."
                    : "Patients appear here when they are sent to you."
              }
              action={
                filters.length ? (
                  <Button onClick={() => setFilters([])}>Clear filters</Button>
                ) : undefined
              }
            />
          )}
        </div>
      );
    if (page === "results")
      return (
        <Card flush>
          <DataTable
            label="Results to review"
            rows={list.filter((p) => p.results)}
            rowKey={(p) => p.id}
            onRow={(p) => open(p.id)}
            empty={
              <div className="p-3">
                <EmptyState
                  title="No results"
                  body="Results appear here when the lab sends them."
                />
              </div>
            }
            selection={{
              selected: chosen,
              onChange: setChosen,
              words: {
                all: "Select every result",
                row: (k) => `Select ${pts.find((p) => p.id === k)?.name ?? k}`,
                chosen: (n) => `${n} chosen`,
                clear: "Clear",
              },
              bulk: (ids) => {
                const blocked = ids.some(
                  (id) => pts.find((p) => p.id === id)?.critical?.ack === null,
                );
                return (
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={
                      blocked ? "One has a critical result that is not acknowledged" : undefined
                    }
                    onClick={() => {
                      setPts((x) =>
                        x.map((p) =>
                          ids.includes(p.id) && p.results
                            ? { ...p, results: { ...p.results, reviewed: true } }
                            : p,
                        ),
                      );
                      setChosen(new Set());
                      say(`Marked ${ids.length} result set${ids.length === 1 ? "" : "s"} reviewed`);
                    }}
                  >
                    Mark reviewed
                  </Button>
                );
              },
            }}
            columns={[
              {
                key: "name",
                head: "Patient",
                primary: true,
                cell: (p) => <span className="text-tk-ink font-medium">{p.name}</span>,
                sort: (a, b) => a.name.localeCompare(b.name),
              },
              {
                key: "panel",
                head: "Result",
                cell: (p) => `${p.results!.title} · ${p.results!.collected}`,
              },
              {
                key: "flag",
                head: "Flags",
                cell: (p) =>
                  p.critical ? (
                    <StatusTag tone="critical">
                      {p.critical.ack ? "Critical, acknowledged" : "Critical"}
                    </StatusTag>
                  ) : p.results!.rows.some((r) => r.flag) ? (
                    <StatusTag tone="caution">High</StatusTag>
                  ) : (
                    <span className="text-tk-ink-3">None flagged</span>
                  ),
              },
              {
                key: "pending",
                head: "Pending",
                align: "right",
                cell: (p) => p.results!.rows.filter((r) => r.value == null).length,
                sort: (a, b) =>
                  a.results!.rows.filter((r) => r.value == null).length -
                  b.results!.rows.filter((r) => r.value == null).length,
              },
              {
                key: "state",
                head: "State",
                cell: (p) => (
                  <Tag state={p.results!.reviewed ? "done" : "todo"}>
                    {p.results!.reviewed ? "Reviewed" : "To review"}
                  </Tag>
                ),
              },
            ]}
          />
        </Card>
      );
    if (page === "tasks")
      return (
        <Card flush>
          <CardHead
            title="All tasks"
            count={due.length}
            aside="Late is said in words, not red: it is the work that is late"
          />
          <div className="px-3">
            {jobs.length ? (
              jobs.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <TaskItem
                      title={t.title}
                      due={t.due}
                      late={t.late}
                      owner={ME}
                      done={t.done}
                      onDone={(d) => {
                        setTasks((x) => x.map((y) => (y.id === t.id ? { ...y, done: d } : y)));
                        say(d ? `Done: ${t.title}` : `Reopened: ${t.title}`);
                      }}
                    />
                  </div>
                  <Button size="s" tone="ghost" onClick={() => open(t.pt)}>
                    {pts.find((p) => p.id === t.pt)?.name}
                  </Button>
                </div>
              ))
            ) : (
              <div className="py-3">
                <EmptyState
                  title="No tasks"
                  body="Tasks from ward rounds and results appear here."
                />
              </div>
            )}
          </div>
        </Card>
      );
    return ward.length ? (
      <div className="grid gap-3 @4xl:grid-cols-2">
        {ward.map((p) => (
          <div key={p.id} className="@container flex flex-col gap-2">
            <HandoverCard
              head={
                <PatientRow
                  name={p.name}
                  who={p.who}
                  place={p.place}
                  onOpen={() => open(p.id)}
                  score={
                    <ScoreChip value={p.score?.total ?? null} tone={p.score?.tone} label="NEWS2" />
                  }
                  tags={
                    p.handed ? (
                      <Tag state="done">Handed over</Tag>
                    ) : (
                      <Tag state="todo">Not handed over</Tag>
                    )
                  }
                />
              }
              empty="Nothing recorded"
              parts={[
                { key: "s", label: "Situation", text: p.reason },
                {
                  key: "b",
                  label: "Background",
                  text: p.problems.length
                    ? p.problems
                        .filter((x) => x.state === "active")
                        .map((x) => x.name)
                        .join(", ")
                    : null,
                },
                {
                  key: "a",
                  label: "Outstanding",
                  text:
                    [
                      p.critical && !p.critical.ack ? "Critical result not acknowledged" : null,
                      p.results && !p.results.reviewed ? "Results to review" : null,
                      p.allergies.state === "not_recorded" ? "Allergies not recorded" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || null,
                },
                { key: "r", label: "Plan for the night", text: p.plan.trim() || null },
              ]}
            />
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Plan for the night" className="min-w-0 flex-1">
                {(ids) => (
                  <Input
                    {...ids}
                    value={p.plan}
                    onChange={(e) => patch(p.id, { plan: e.target.value, handed: false })}
                    placeholder="Type the plan"
                  />
                )}
              </Field>
              <Button
                tone={p.handed ? "ghost" : "primary"}
                disabledReason={
                  p.handed ? undefined : p.plan.trim() ? undefined : "Write the plan first"
                }
                onClick={() => {
                  patch(p.id, { handed: !p.handed });
                  say(p.handed ? `Reopened handover for ${p.name}` : `Handed over ${p.name}`);
                }}
              >
                {p.handed ? "Reopen" : "Hand over"}
              </Button>
            </div>
          </div>
        ))}
      </div>
    ) : (
      <EmptyState
        title="Nobody to hand over"
        body="Your admitted patients appear here at the end of the shift."
      />
    );
  };
  return (
    <div className="bg-tk-bg font-tk text-ui text-tk-ink flex min-h-dvh flex-col antialiased [&>div:first-child]:flex-1">
      <AppShell
        nav={
          <SideNav
            label="Doctor workspace"
            title={
              <span className="flex flex-col">
                <span className="text-ui text-tk-ink font-semibold">Sample hospital</span>
                <span className="text-cap text-tk-ink-3">Medical outpatients</span>
              </span>
            }
            current={page}
            onGo={(id) => setPage(id as Page)}
            groups={[
              {
                items: [
                  {
                    id: "today",
                    label: "Today",
                    icon: <LayoutDashboardIcon {...ICON} className={ic} />,
                  },
                  {
                    id: "patients",
                    label: "Patients",
                    icon: <IC.patient {...ICON} className={ic} />,
                    count: clinic.length + ward.length || undefined,
                  },
                ],
              },
              {
                title: "Work",
                items: [
                  {
                    id: "results",
                    label: "Results",
                    icon: <IC.result {...ICON} className={ic} />,
                    count: toReview.length || undefined,
                  },
                  {
                    id: "tasks",
                    label: "Tasks",
                    icon: <ClipboardCheckIcon {...ICON} className={ic} />,
                    count: due.length || undefined,
                  },
                  {
                    id: "handover",
                    label: "Handover",
                    icon: <CalendarClockIcon {...ICON} className={ic} />,
                  },
                ],
              },
            ]}
          />
        }
        top={
          <>
            <Button
              icon={<SearchIcon {...ICON} className={ic} />}
              kbd="Ctrl K"
              onClick={() => setPalette(true)}
            >
              Find a patient
            </Button>
            <SyncStatus
              state={sync}
              words={{
                saved: "All changes saved",
                saving: "Saving",
                offline: "Offline. Kept on this device",
              }}
            />
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <Label>Show state</Label>
              <Segments
                label="Show state"
                value={scene}
                onChange={setScene}
                options={[
                  { value: "live", label: "Busy" },
                  { value: "loading", label: "Loading" },
                  { value: "empty", label: "Empty" },
                  { value: "error", label: "Error" },
                  { value: "offline", label: "Offline" },
                ]}
              />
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
            </span>
          </>
        }
      >
        <div className="@container flex flex-col gap-3">
          {offline ? (
            <Banner
              tone="accent"
              title="You are offline"
              action={
                <Button
                  size="s"
                  onClick={() => {
                    setScene("live");
                    toasts.push("Back online. Changes sent");
                  }}
                >
                  Reconnect
                </Button>
              }
            >
              You can keep working. What you record is kept on this device and sent when the
              connection is back.
            </Banner>
          ) : null}
          <PageHeader
            title={titles[page]}
            context={
              page === "today" ? (
                <span className="flex flex-wrap items-center gap-2">
                  {ME} · Room 2 <Tag state="live">Clinic open</Tag>
                </span>
              ) : undefined
            }
          >
            {page === "today" ? (
              <Button
                onClick={() => {
                  setPts(all);
                  setFeed([]);
                  setScene("live");
                  toasts.push("Dashboard reset");
                }}
              >
                Reset the demo
              </Button>
            ) : null}
          </PageHeader>
          {body()}
          <Notice>
            Prototype on sample data. Clinic patients are the clinic-floor fixture; ward patients
            are the clerking and monitoring fixtures; NEWS2 is the product engine. Lab results,
            tasks and orders are samples.
          </Notice>
        </div>
      </AppShell>
      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        placeholder="Search patients and screens"
        empty="Nothing matches"
        onRun={(id) => {
          setPalette(false);
          if (id.startsWith("go:")) setPage(id.slice(3) as Page);
          else open(id);
        }}
        commands={[
          ...pts.map((p) => ({
            id: p.id,
            label: p.name,
            group: "Patients",
            hint: `${p.who} · ${STEP[p.step].words}`,
          })),
          ...(Object.keys(titles) as Page[]).map((k) => ({
            id: `go:${k}`,
            label: titles[k],
            group: "Screens",
          })),
        ]}
      />
      <ToastRegion items={toasts.items} onDismiss={toasts.dismiss} />
    </div>
  );
}
