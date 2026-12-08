/**
 * The doctor's Today page, the schedule and the order flow: the busy half of the dashboard. Built from the dense
 * kit parts (work rows, sheet, unfolding cards, schedule grid). Data comes in from doctor.tsx; times, staff names,
 * bed states and other clinicians' slots are samples and say so.
 */
import type { Order, Pt, Step, Task } from "./doctor";
import type {
  Activity,
  Member,
  MorphStep,
  Slot,
  SlotLook,
  WorkState,
} from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronRightIcon,
  Columns3Icon,
  FilterIcon,
  LayoutGridIcon,
  ListIcon,
  MessageSquareIcon,
  PlusIcon,
  Rows3Icon,
} from "lucide-react";

import {
  AccessList,
  ActivityFeed,
  AvatarStack,
  BedStrip,
  Button,
  Card,
  CardHead,
  CheckList,
  ChipGroup,
  Combobox,
  CopyLine,
  CriticalResult,
  cx,
  Dialog,
  EmptyState,
  EntityChip,
  Field,
  Heatmap,
  IC,
  ICON,
  IconButton,
  Input,
  KeyValueGrid,
  Loading,
  Menu,
  Meta,
  Meter,
  MorphCard,
  Notice,
  NUM,
  Outcome,
  PatientRow,
  PillSelect,
  Pips,
  Popover,
  Presence,
  ProgressRing,
  RoleTag,
  ScheduleGrid,
  ScoreChip,
  Segments,
  SheetTable,
  Skeleton,
  Sparkline,
  StaffRow,
  Stage,
  Stat,
  StatRow,
  StatusTabs,
  StatusTag,
  SwitchRow,
  Tag,
  TokenInput,
  TriageTag,
  Unfold,
  ViewToggle,
  VitalTile,
  WorkList,
  WorkRow,
} from "@/components/tether-kit";
import { floorData, obsData, wardData } from "./show-data";

const ic = "size-3.5";
const hhmm = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const HUE: Record<Step, "slate" | "sky" | "violet" | "plum"> = {
  line: "slate",
  called: "sky",
  with: "violet",
  tests: "plum",
  done: "slate",
  ward: "violet",
};
const STAGE_WORDS = ["Requested", "Sample taken", "In the lab", "Resulted"];
const STAFF = [
  { value: "na", label: "Nurse A", hint: "Sample · nurse" },
  { value: "nb", label: "Nurse B", hint: "Sample · nurse" },
  { value: "db", label: "Dr B", hint: "Sample · registrar" },
  { value: "dc", label: "Dr C", hint: "Sample · consultant" },
  { value: "pe", label: "Pharmacist E", hint: "Sample · pharmacy" },
  { value: "sf", label: "Student F", hint: "Sample · student" },
];
const ROLES = [
  { value: "lead", label: "Responsible" },
  { value: "nurse", label: "Nursing" },
  { value: "consult", label: "Consulting" },
  { value: "read", label: "Read only" },
];

export const visitSteps = (p: Pt): MorphStep[] => [
  {
    key: "triage",
    label: "Triaged",
    done: p.level != null || p.step === "ward",
    note: p.levelText || undefined,
  },
  {
    key: "obs",
    label: "Observations",
    done: !!p.vitals,
    note: p.score
      ? `NEWS2 ${p.score.total}${p.score.provisional ? ", incomplete" : ""}`
      : undefined,
  },
  { key: "note", label: "Note written", done: !!p.blocks || !!p.note.trim() },
  ...(p.results || p.orders.length
    ? [
        {
          key: "results",
          label: "Results reviewed",
          done: !!p.results?.reviewed,
          note: p.results ? undefined : "Waiting on the lab",
        },
      ]
    : []),
  { key: "sign", label: "Note signed", done: !!p.signed },
];
const flagsOf = (p: Pt) => (
  <>
    {p.critical && !p.critical.ack ? <StatusTag tone="critical">Critical result</StatusTag> : null}
    {p.allergies.state === "not_recorded" ? (
      <StatusTag tone="caution">Allergies not recorded</StatusTag>
    ) : null}
  </>
);

export interface TodayProps {
  list: Pt[];
  jobs: Task[];
  feed: Activity[];
  STEP: Record<Step, { state: WorkState; words: string }>;
  next: Partial<Record<Step, { to: Step; verb: string; said: string }>>;
  open: (id: string) => void;
  step: (p: Pt) => void;
  patch: (id: string, change: Partial<Pt>) => void;
  say: (text: string) => void;
  callNext: () => void;
  setTask: (id: string, done: boolean) => void;
  addTask: (title: string) => void;
  go: (page: "results" | "tasks" | "schedule") => void;
}

/* ─── Schedule ──────────────────────────────────────────────────────────────────────────────────────── */

const HOURS = 4;
const LOOKS: Record<SlotLook, string> = {
  booked: "Booked",
  now: "In the room",
  done: "Seen",
  missed: "Did not attend",
  risk: "Running late",
};
export function ScheduleSection({
  list,
  open,
  say,
  STEP,
}: Pick<TodayProps, "list" | "open" | "say" | "STEP">) {
  const now = useMemo(() => {
    const [h, m] = floorData().clock.split(":").map(Number);
    return (h ?? 9) * 60 + (m ?? 0);
  }, []);
  const [active, setActive] = useState<string | null>(null);
  const [who, setWho] = useState<"clinicians" | "rooms">("clinicians");
  const mine = list.filter((p) => p.step !== "ward");
  const order = [
    ...mine.filter((p) => p.step === "done"),
    ...mine.filter((p) => p.step === "tests"),
    ...mine.filter((p) => p.step === "with"),
    ...mine.filter((p) => p.step === "called"),
    ...mine.filter((p) => p.step === "line"),
  ];
  const before = order.filter((p) => p.step === "done" || p.step === "tests").length;
  const slots: Slot[] = [
    ...order.map((p, i) => {
      const start = now - 12 - (before - i) * 40;
      return {
        id: p.id,
        row: "me",
        start,
        end: start + 30,
        title: p.name,
        look: (p.step === "done"
          ? "done"
          : p.step === "with"
            ? "now"
            : p.step === "tests"
              ? "risk"
              : "booked") as SlotLook,
      };
    }),
    ...[
      ["db", 480, 510, "done"],
      ["db", 515, 545, "done"],
      ["db", 560, 590, "missed"],
      ["db", 600, 640, "now"],
      ["db", 660, 690, "booked"],
      ["db", 700, 730, "booked"],
      ["dc", 490, 530, "done"],
      ["dc", 540, 570, "done"],
      ["dc", 585, 625, "now"],
      ["dc", 650, 680, "risk"],
      ["dc", 720, 750, "booked"],
      ["dc", 780, 810, "booked"],
      ["na", 480, 500, "done"],
      ["na", 510, 530, "done"],
      ["na", 545, 565, "done"],
      ["na", 580, 600, "now"],
      ["na", 615, 635, "booked"],
      ["na", 650, 670, "booked"],
    ].map(([row, start, end, look], i) => ({
      id: `s${i}`,
      row: row as string,
      start: start as number,
      end: end as number,
      title: `Sample visit ${i + 1}`,
      look: look as SlotLook,
    })),
  ];
  const rows = [
    {
      id: "me",
      name: "Dr Sample (you)",
      sub: who === "rooms" ? "Room 2" : `MO · ${order.length} today`,
    },
    {
      id: "db",
      name: who === "rooms" ? "Room 1" : "Dr B",
      sub: who === "rooms" ? "Dr B · sample" : "Registrar · sample",
    },
    {
      id: "dc",
      name: who === "rooms" ? "Room 3" : "Dr C",
      sub: who === "rooms" ? "Dr C · sample" : "Consultant · sample",
    },
    {
      id: "na",
      name: who === "rooms" ? "Triage bay" : "Nurse A",
      sub: who === "rooms" ? "Nurse A · sample" : "Triage · sample",
    },
    {
      id: "dd",
      name: who === "rooms" ? "Room 4" : "Dr D",
      sub: "Sample",
      notice:
        who === "rooms"
          ? "Closed today. Sample notice: its clinic moved to room 3."
          : "Off today. Sample notice: their booked patients moved to Dr C.",
    },
  ];
  const first = Math.max(6, Math.floor(Math.min(...slots.map((s) => s.start)) / 60));
  const last = Math.min(24, Math.ceil(Math.max(...slots.map((s) => s.end)) / 60));
  const nowH = Math.min(Math.max(first, Math.floor(now / 60) - 1), Math.max(first, last - HOURS));
  const [shift, setShift] = useState(0);
  const fromH = nowH + shift;
  const toH = fromH + HOURS;
  return (
    <Card flush>
      <CardHead
        icon={<IC.date {...ICON} className={ic} />}
        title="Today"
        aside={`${slots.length} visits · ${rows.length - 1} on shift · all covered`}
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <Button
            size="s"
            tone="ghost"
            disabledReason={fromH > first ? undefined : "Nothing is booked earlier"}
            onClick={() => {
              setShift((x) => x - 1);
              setActive(null);
            }}
          >
            Earlier
          </Button>
          <Button
            size="s"
            tone="ghost"
            disabledReason={shift ? undefined : "Already showing now"}
            onClick={() => {
              setShift(0);
              setActive(null);
            }}
          >
            Now
          </Button>
          <Button
            size="s"
            tone="ghost"
            disabledReason={toH < last ? undefined : "Nothing is booked later"}
            onClick={() => {
              setShift((x) => x + 1);
              setActive(null);
            }}
          >
            Later
          </Button>
          <Segments
            label="Rows"
            value={who}
            onChange={setWho}
            options={[
              { value: "clinicians", label: "Clinicians" },
              { value: "rooms", label: "Rooms" },
            ]}
          />
        </span>
      </CardHead>
      <ScheduleGrid
        label="Today by clinician"
        from={fromH}
        to={toH}
        now={now}
        rows={rows}
        slots={slots}
        looks={LOOKS}
        active={active}
        onSlot={setActive}
        words={{
          who: who === "rooms" ? "Room" : "Clinician",
          gap: (m) => `${m}m`,
          foot: "Your row is the clinic-floor fixture laid out in order; times and other rows are samples. A dotted link is the gap between two visits.",
        }}
        detail={(s) => {
          const p = list.find((x) => x.id === s.id);
          const row = rows.find((r) => r.id === s.row)!;
          const fmt = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
          return (
            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-semibold">{s.title}</span>
                  <span className="text-cap text-tk-ink-3">
                    {p ? `${p.who} · ${p.place}` : "Sample visit"}
                  </span>
                </span>
                <Tag
                  state={
                    s.look === "done"
                      ? "done"
                      : s.look === "now"
                        ? "live"
                        : s.look === "booked"
                          ? "todo"
                          : "doing"
                  }
                >
                  {p ? STEP[p.step].words : LOOKS[s.look]}
                </Tag>
              </div>
              <KeyValueGrid
                items={[
                  { label: "Time", value: `${fmt(s.start)} to ${fmt(s.end)}` },
                  { label: who === "rooms" ? "Room" : "Clinician", value: row.name },
                  ...(p
                    ? [
                        { label: "Triage", value: p.levelText || "Not triaged" },
                        { label: "Came for", value: p.reason },
                      ]
                    : []),
                ]}
              />
              <div className="flex gap-1.5">
                <Button
                  tone="primary"
                  disabledReason={p ? undefined : "A sample slot has no record behind it"}
                  onClick={() => p && open(p.id)}
                >
                  Open visit
                </Button>
                <Button
                  icon={<MessageSquareIcon {...ICON} className={ic} />}
                  onClick={() => {
                    say(`Messaged ${row.name} about ${s.title}`);
                    setActive(null);
                  }}
                >
                  Message
                </Button>
              </div>
            </div>
          );
        }}
      />
    </Card>
  );
}

/* ─── Order flow: form, a companion panel, a wait, an outcome ───────────────────────────────────────── */

const TESTS = [
  { value: "Sample test panel", label: "Sample test panel", hint: "Blood" },
  { value: "Sample urine test", label: "Sample urine test", hint: "Urine" },
  { value: "Chest X-ray", label: "Chest X-ray", hint: "Imaging" },
  { value: "ECG", label: "ECG", hint: "Bedside" },
];
export function OrderFlow({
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
  const [phase, setPhase] = useState<"form" | "wait" | "done">("form");
  const [placed, setPlaced] = useState<{
    what: string;
    why: string;
    urgent: boolean;
    at: string;
  } | null>(null);
  useEffect(() => {
    if (phase !== "wait") return;
    const t = setTimeout(() => setPhase("done"), 1100);
    return () => clearTimeout(t);
  }, [phase]);
  const test = TESTS.find((t) => t.value === what);
  const reset = () => {
    setWhat(null);
    setWhy("");
    setUrgent("routine");
    setTried(false);
    setPhase("form");
    setPlaced(null);
  };
  const close = () => {
    reset();
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      size={phase === "form" && test ? "wide" : "medium"}
      title={phase === "done" ? "Order placed" : "New order"}
      description={`For ${name}`}
      actions={
        phase === "form" ? (
          <>
            <Button onClick={close}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                setTried(true);
                if (!what || !why.trim()) return;
                const o = { what, why: why.trim(), urgent: urgent === "urgent" };
                setPlaced({ ...o, at: hhmm() });
                onOrder(o);
                setPhase("wait");
              }}
            >
              Place order
            </Button>
          </>
        ) : undefined
      }
    >
      {phase === "form" ? (
        <div className={cx("grid gap-4", test && "@2xl:grid-cols-2")}>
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
          {test ? (
            <div
              key={test.value}
              className="animate-tk-in rounded-card border-tk-line bg-tk-sunk border p-3 motion-reduce:animate-none"
            >
              <span className="text-ui text-tk-ink font-semibold">{test.label}</span>
              <div className="pt-2">
                <KeyValueGrid
                  items={[
                    { label: "Kind", value: test.hint },
                    {
                      label: "Goes to",
                      value:
                        test.hint === "Imaging"
                          ? "Radiology"
                          : test.hint === "Bedside"
                            ? "The ward"
                            : "The lab",
                    },
                    { label: "Urgency", value: urgent === "urgent" ? "Urgent" : "Routine" },
                    { label: "Asked by", value: "Dr Sample" },
                  ]}
                />
              </div>
              <div className="pt-2">
                <Notice>
                  Sample details. Preparation and turnaround come from the lab’s own list.
                </Notice>
              </div>
            </div>
          ) : null}
        </div>
      ) : phase === "wait" ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <Loading>Sending the order</Loading>
          <div className="w-full">
            <Skeleton lines={5} label="Sending the order" />
          </div>
        </div>
      ) : placed ? (
        <Outcome
          title="Order placed"
          note={`${name} · ${placed.at}`}
          figure={placed.what}
          actions={
            <>
              <Button onClick={reset}>Order another</Button>
              <Button tone="primary" onClick={close}>
                Back to the patient
              </Button>
            </>
          }
        >
          <KeyValueGrid
            items={[
              { label: "Clinical question", value: placed.why },
              { label: "Urgency", value: placed.urgent ? "Urgent" : "Routine" },
              { label: "Stage", value: "Requested" },
            ]}
          />
        </Outcome>
      ) : null}
    </Dialog>
  );
}

/* ─── Today ─────────────────────────────────────────────────────────────────────────────────────────── */

type Tab = "all" | "waiting" | "with" | "tests" | "ward" | "done";
type View = "rows" | "sheet" | "cards";
export function Today({
  list,
  jobs,
  feed,
  STEP,
  next,
  open,
  step,
  patch,
  say,
  callNext,
  setTask,
  addTask,
  go,
}: TodayProps) {
  const f = useMemo(() => floorData(), []);
  const w = useMemo(() => wardData(), []);
  const chart = useMemo(() => obsData(), []);
  const [tab, setTab] = useState<Tab>("all");
  const [view, setView] = useState<View>("rows");
  const [filters, setFilters] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [cell, setCell] = useState<{ row: string; col: string } | null>(null);
  const [task, setTask2] = useState("");
  const [pending, setPending] = useState<{ id: string; name: string }[]>([]);
  const [stamp, setStamp] = useState(hhmm);

  const clinic = list.filter((p) => p.step !== "ward" && p.step !== "done");
  const ward = list.filter((p) => p.step === "ward");
  const waiting = clinic.filter((p) => p.step === "line" || p.step === "called");
  const withMe = clinic.filter((p) => p.step === "with");
  const toReview = list.filter((p) => p.results && !p.results.reviewed);
  const crit = list.filter((p) => p.critical && !p.critical.ack);
  const due = jobs.filter((t) => !t.done);
  const orders = list.flatMap((p) => p.orders.map((o) => ({ p, o })));
  const inTab: Record<Tab, (p: Pt) => boolean> = {
    all: (p) => p.step !== "done",
    waiting: (p) => p.step === "line" || p.step === "called",
    with: (p) => p.step === "with",
    tests: (p) => p.step === "tests",
    ward: (p) => p.step === "ward",
    done: (p) => p.step === "done",
  };
  const pass = (p: Pt) =>
    (!filters.includes("flag") || !!p.flags?.length || !!(p.critical && !p.critical.ack)) &&
    (!filters.includes("results") || !!(p.results && !p.results.reviewed)) &&
    (!filters.includes("allergy") || p.allergies.state === "not_recorded") &&
    (!filters.includes("urgent") || (p.level != null && p.level <= 2));
  const rank = (p: Pt) => (p.step === "with" ? -1 : p.step === "ward" ? 6 : (p.level ?? 4));
  const shown = list
    .filter((p) => inTab[tab](p) && pass(p))
    .sort((a, b) => rank(a) - rank(b) || b.waited - a.waited);
  const focus = withMe[0] ?? ward[0] ?? list[0];
  const count = (t: Tab) => list.filter(inTab[t]).length;
  const act = (p: Pt) =>
    next[p.step] ? (
      <Button size="s" tone={p.step === "called" ? "primary" : "secondary"} onClick={() => step(p)}>
        {next[p.step]!.verb}
      </Button>
    ) : null;
  const menu = (p: Pt) => (
    <Menu
      label={`More for ${p.name}`}
      onSelect={(id) => {
        if (id === "open") open(p.id);
        else if (id === "tests") {
          patch(p.id, { step: "tests" });
          say(`Sent ${p.name} for tests`);
        } else if (id === "ack" && p.critical) {
          patch(p.id, { critical: { ...p.critical, ack: `Acknowledged by you at ${hhmm()}` } });
          say(`Critical result acknowledged for ${p.name}`);
        }
      }}
      items={[
        { id: "open", label: "Open record" },
        {
          id: "tests",
          label: "Send for tests",
          disabledReason: p.step === "with" ? undefined : "Only for the patient who is with you",
        },
        {
          id: "ack",
          label: "Acknowledge critical result",
          disabledReason:
            p.critical && !p.critical.ack ? undefined : "No critical result is waiting",
        },
      ]}
    />
  );
  const sub = (p: Pt) => (
    <div className="grid gap-3 @3xl:grid-cols-3">
      <div className="flex flex-col gap-1">
        <span className="text-cap text-tk-ink-3 font-medium">Came for</span>
        <span className="text-ui text-tk-ink">{p.reason}</span>
        <span className="flex flex-wrap gap-1 pt-1">{flagsOf(p)}</span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-cap text-tk-ink-3 font-medium">Orders</span>
        {p.orders.length ? (
          p.orders.map((o) => (
            <span key={o.key} className="flex flex-wrap items-center gap-2">
              <Stage hue={o.stage === 3 ? "slate" : "violet"}>{o.what}</Stage>
              <ProgressRing done={o.stage + 1} total={4} label={STAGE_WORDS[o.stage]!} />
              <span className="text-cap text-tk-ink-3">{STAGE_WORDS[o.stage]}</span>
            </span>
          ))
        ) : (
          <span className="text-cap text-tk-ink-3">None requested</span>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-cap text-tk-ink-3 font-medium">Visit so far</span>
        {visitSteps(p).map((s) => (
          <span
            key={s.key}
            className={cx("text-cap", s.done ? "text-tk-ink-2" : "text-tk-ink font-medium")}
          >
            {s.done ? "Done" : "To do"} · {s.label}
            {s.note ? ` · ${s.note}` : ""}
          </span>
        ))}
      </div>
    </div>
  );
  const panel = (
    title: string,
    icon: ReactNode,
    children: ReactNode,
    head?: ReactNode,
    countN?: number | string,
    aside?: string,
  ) => (
    <div key={title}>
      <Card flush>
        <CardHead icon={icon} title={title} count={countN} aside={aside}>
          {head}
        </CardHead>
        {children}
      </Card>
    </div>
  );
  const pRoom = panel(
    "In the room",
    <IC.visit {...ICON} className={ic} />,
    <div className="p-2">
      {withMe[0] ? (
        <MorphCard
          key={withMe[0].id}
          defaultOpen
          icon={<IC.patient {...ICON} className="size-4" />}
          title={withMe[0].name}
          sub={`${withMe[0].who} · ${withMe[0].reason}`}
          steps={visitSteps(withMe[0])}
          people={withMe[0].team.map((m) => ({ name: m.name }))}
          tags={flagsOf(withMe[0])}
          words={{
            open: "show the visit",
            close: "hide the visit",
            progress: (d, t) => `${d} of ${t}`,
          }}
          facts={[
            {
              key: "triage",
              icon: <IC.flag {...ICON} className={ic} />,
              label: "Triage",
              value: withMe[0].levelText || "Not triaged",
              control: withMe[0].level ? (
                <TriageTag level={withMe[0].level}>{withMe[0].levelText}</TriageTag>
              ) : undefined,
            },
            {
              key: "wait",
              icon: <IC.time {...ICON} className={ic} />,
              label: "Arrived",
              value: withMe[0].arrived,
            },
          ]}
          actions={
            <Button size="s" tone="primary" onClick={() => open(withMe[0]!.id)}>
              Open record
            </Button>
          }
        />
      ) : (
        <EmptyState
          title="Your room is free"
          body="Call the next patient to start a visit."
          action={
            <Button
              tone="primary"
              disabledReason={
                waiting.some((p) => p.step === "line") ? undefined : "Nobody is waiting in the line"
              }
              onClick={callNext}
            >
              Call next
            </Button>
          }
        />
      )}
    </div>,
    undefined,
    undefined,
    "Press the title to fold it",
  );
  const pTasks = panel(
    "Tasks",
    <IC.order {...ICON} className={ic} />,
    <div className="px-3 py-2">
      <CheckList
        label="Tasks"
        empty="No tasks"
        onToggle={setTask}
        items={jobs.map((t) => ({
          id: t.id,
          title: t.title,
          done: t.done,
          note: list.find((p) => p.id === t.pt)?.name,
          aside: (
            <>
              {t.late && !t.done ? (
                <span className="text-cap text-tk-ink font-semibold">{t.late}</span>
              ) : null}
              <span className={cx("text-cap text-tk-ink-3", NUM)}>{t.due}</span>
              <Pips
                value={t.done ? 0 : t.late ? 3 : 2}
                label={t.done ? "Done" : t.late ? "High priority" : "Normal priority"}
              />
            </>
          ),
        }))}
      />
      <form
        className="flex gap-1.5 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (task.trim()) {
            addTask(task.trim());
            setTask2("");
          }
        }}
      >
        <Input
          aria-label="New task"
          placeholder="Add a task"
          value={task}
          onChange={(e) => setTask2(e.target.value)}
        />
        <Button type="submit" disabledReason={task.trim() ? undefined : "Type the task first"}>
          Add
        </Button>
      </form>
    </div>,
    <Button size="s" tone="ghost" onClick={() => go("tasks")}>
      All tasks
    </Button>,
    due.length,
  );
  const pOrders = panel(
    "Orders in progress",
    <IC.order {...ICON} className={ic} />,
    <div className="flex flex-col px-3 py-1">
      {orders.length ? (
        orders.map(({ p, o }) => (
          <div
            key={`${p.id}-${o.key}`}
            className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1 border-b py-1.5 last:border-b-0"
          >
            <span className="flex min-w-32 flex-1 flex-col">
              <Stage hue={o.stage === 3 ? "slate" : o.urgent ? "plum" : "violet"}>
                {o.what}
                {o.urgent ? <span className="font-semibold"> · Urgent</span> : null}
              </Stage>
              <button
                type="button"
                onClick={() => open(p.id)}
                className="rounded-mark text-cap text-tk-ink-3 hover:text-tk-ink focus-visible:outline-tk-accent text-left outline-none focus-visible:outline-2"
              >
                {p.name}
              </button>
            </span>
            <ProgressRing done={o.stage + 1} total={4} label={STAGE_WORDS[o.stage]!} />
            <span className="text-cap text-tk-ink-2 w-20">{STAGE_WORDS[o.stage]}</span>
            <Button
              size="s"
              tone="ghost"
              disabledReason={o.stage === 3 ? "Already resulted" : undefined}
              onClick={() =>
                patch(p.id, {
                  orders: p.orders.map((x) => (x.key === o.key ? { ...x, stage: x.stage + 1 } : x)),
                })
              }
            >
              Next
            </Button>
          </div>
        ))
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 py-2">Nothing requested</p>
      )}
    </div>,
    undefined,
    orders.filter((x) => x.o.stage < 3).length,
    "Sample stages",
  );
  const pResults = panel(
    "Results to review",
    <IC.result {...ICON} className={ic} />,
    <div className="flex flex-col gap-1 px-3 py-2">
      {toReview.length ? (
        toReview.map((p) => {
          const n = p.results!.rows.filter((r) => r.flag).length;
          const pend = p.results!.rows.filter((r) => r.value == null).length;
          return (
            <PatientRow
              key={p.id}
              name={p.name}
              who={`${p.results!.title} · ${p.results!.collected}`}
              onOpen={() => open(p.id)}
              tags={
                <>
                  {p.critical && !p.critical.ack ? (
                    <StatusTag tone="critical">Critical</StatusTag>
                  ) : null}
                  {n ? <Tag state="doing">{n} flagged</Tag> : <Tag state="todo">None flagged</Tag>}
                  {pend ? <Tag state="todo">{pend} pending</Tag> : null}
                </>
              }
            />
          );
        })
      ) : (
        <p className="text-cap text-tk-ink-3 m-0">Nothing to review</p>
      )}
    </div>,
    <Button size="s" tone="ghost" onClick={() => go("results")}>
      All results
    </Button>,
    toReview.length,
  );
  const pObs = panel(
    "Ward observations",
    <IC.vitals {...ICON} className={ic} />,
    <div className="flex flex-col">
      <div className="divide-tk-line border-tk-line grid grid-cols-2 divide-x border-b">
        {chart.tiles.slice(0, 2).map((t) => (
          <VitalTile key={t.key} vital={t} />
        ))}
      </div>
      <div className="divide-tk-line border-tk-line grid grid-cols-2 divide-x border-b">
        {chart.tiles.slice(2, 4).map((t) => (
          <VitalTile key={t.key} vital={t} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <ScoreChip value={chart.news2?.total ?? null} tone={chart.news2?.tone} label="NEWS2" />
        <span className="text-cap text-tk-ink-2">NEWS2 at {chart.news2?.at}</span>
        {chart.news2 ? (
          <Sparkline points={chart.news2.trend} label="NEWS2 over the night" width={88} />
        ) : null}
        <Button size="s" tone="ghost" onClick={() => open("obs")}>
          Open chart
        </Button>
      </div>
    </div>,
    undefined,
    undefined,
    "Monitoring fixture patient",
  );
  const pBeds = panel(
    "Beds",
    <IC.bed {...ICON} className={ic} />,
    <div className="flex flex-col gap-2 p-3">
      <BedStrip beds={w.cells} label="Beds on the sample ward" />
      <KeyValueGrid
        items={w.segments.filter((s) => s.value).map((s) => ({ label: s.label, value: s.value }))}
      />
    </div>,
    undefined,
    `${w.occupied}/${w.total}`,
    "Sample states on the product’s ward template",
  );
  const pFloor = panel(
    "Clinic floor now",
    <IC.staff {...ICON} className={ic} />,
    <div className="flex flex-col gap-3 p-3">
      <div className="flex flex-col gap-1">
        {f.steps.map((st) => (
          <div key={st.key} className="flex items-center gap-3">
            <span className="text-cap text-tk-ink-2 w-28">{st.label}</span>
            <span className="min-w-0 flex-1">
              <Meter
                value={st.value}
                max={Math.max(1, ...f.steps.map((x) => x.value))}
                label={`${st.label}: ${st.value} people`}
              />
            </span>
            <span className={cx("text-ui text-tk-ink w-6 text-right font-medium", NUM)}>
              {st.value}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-col">
        {f.clinics.map((c) => (
          <div
            key={c.id}
            className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5"
          >
            <span className="min-w-40 flex-1">
              <EntityChip name={c.name} hue="sky" />
            </span>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{c.room}</span>
            <span className="w-16">
              <Meter
                value={c.open}
                max={Math.max(1, ...f.clinics.map((x) => x.open))}
                label={`${c.open} waiting`}
              />
            </span>
            <span className={cx("text-cap text-tk-ink-2 w-24 text-right", NUM)}>
              {c.open} · {c.longest ?? "no wait"}
            </span>
          </div>
        ))}
      </div>
    </div>,
    undefined,
    undefined,
    "Clinic-floor fixture",
  );
  const pAccess = focus
    ? panel(
        "Record access",
        <IC.restricted {...ICON} className={ic} />,
        <div className="flex flex-col gap-2 p-3">
          <SwitchRow
            icon={<IC.staff {...ICON} className="size-4" />}
            title="Whole care team"
            note={
              focus.shared
                ? "Everyone on the team can open this record"
                : "Only the people named below can open it"
            }
            checked={focus.shared}
            onChange={(on) => {
              patch(focus.id, { shared: on });
              say(
                on
                  ? `${focus.name}: record open to the whole team`
                  : `${focus.name}: record limited to named people`,
              );
            }}
          />
          <CopyLine
            text={`record/${focus.code ?? focus.id}`}
            label="Copy the record reference"
            onCopy={() => say("Copied the record reference")}
          />
          <Unfold open={!focus.shared}>
            <div className="flex flex-col gap-2 pt-1">
              <span className="text-cap text-tk-ink-2 font-medium">Add people</span>
              <TokenInput
                label="Add people by name"
                placeholder="Type a name: Nurse B, Dr C"
                tokens={pending}
                candidates={STAFF.filter((s) => !focus.team.some((m) => m.id === s.value))}
                onAdd={(id) =>
                  setPending((x) => [...x, { id, name: STAFF.find((s) => s.value === id)!.label }])
                }
                onRemove={(id) => setPending((x) => x.filter((t) => t.id !== id))}
                words={{
                  remove: (n) => `Remove ${n}`,
                  unknown: (t) => `Nobody on shift is called “${t}”.`,
                }}
                action={
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={pending.length ? undefined : "Type a name first"}
                    onClick={() => {
                      patch(focus.id, {
                        team: [
                          ...focus.team,
                          ...pending.map((t) => ({
                            id: t.id,
                            name: t.name,
                            role: "consult",
                          })),
                        ],
                      });
                      say(`Added ${pending.map((t) => t.name).join(", ")} to ${focus.name}`);
                      setPending([]);
                    }}
                  >
                    Add
                  </Button>
                }
              />
              <AccessList
                title="Named people"
                members={focus.team as Member[]}
                roles={ROLES}
                onRole={(id, role) =>
                  patch(focus.id, {
                    team: focus.team.map((m) => (m.id === id ? { ...m, role } : m)),
                  })
                }
                onRemove={(id) => {
                  patch(focus.id, { team: focus.team.filter((m) => m.id !== id) });
                  say("Removed from the record");
                }}
                words={{
                  add: "Add",
                  none: "Nobody matches",
                  remove: (n) => `Remove ${n}`,
                  role: (n) => `Role for ${n}`,
                }}
              />
            </div>
          </Unfold>
        </div>,
        undefined,
        undefined,
        focus.name,
      )
    : null;
  const pShift = panel(
    "On shift",
    <IC.staff {...ICON} className={ic} />,
    <div className="px-3">
      {[
        ["Nurse A", "Nurse", "sky", "Triage bay", "On shift"],
        ["Dr B", "Registrar", "violet", "Room 1", "On shift"],
        ["Dr C", "Consultant", "violet", "Room 3", "On shift"],
        ["Nurse B", "Nurse", "sky", "Sample ward", "On break"],
        ["Pharmacist E", "Pharmacy", "plum", "Dispensary", "On shift"],
      ].map(([n, r, h, place, s]) => (
        <StaffRow
          key={n}
          name={n!}
          role={<RoleTag hue={h as "sky"}>{r}</RoleTag>}
          place={place}
          shift={{ state: s === "On shift" ? "live" : "doing", words: s! }}
          action={
            <Button size="s" tone="ghost" onClick={() => say(`Paged ${n}`)}>
              Page
            </Button>
          }
        />
      ))}
    </div>,
    undefined,
    5,
    "Sample staff",
  );
  const pArrivals = panel(
    "Arrivals by hour",
    <IC.time {...ICON} className={ic} />,
    <div className="p-3">
      <Heatmap
        label="Arrivals by hour (sample)"
        columns={["08", "09", "10", "11", "12", "13", "14"]}
        rows={[
          { label: "Mon", values: [4, 9, 12, 8, 5, 3, 6] },
          { label: "Tue", values: [3, 7, 10, 9, 4, 2, 5] },
          { label: "Wed", values: [5, 11, 14, 10, 6, 4, 7] },
          { label: "Thu", values: [2, 6, 9, 7, 3, 0, 4] },
        ]}
      />
    </div>,
    undefined,
    undefined,
    "Sample counts",
  );
  const pActivity = panel(
    "Your activity",
    <IC.note {...ICON} className={ic} />,
    <div className="px-3 py-1">
      <ActivityFeed label="Activity" items={feed.slice(0, 8)} empty="Nothing yet this session." />
    </div>,
    undefined,
    feed.length || undefined,
  );
  const presence = (
    <Presence
      label="5 colleagues on shift in outpatients (sample)"
      count={5}
      people={[
        { name: "Nurse A", here: true },
        { name: "Dr B", here: true },
        { name: "Dr C", here: true },
        { name: "Nurse B" },
      ]}
    >
      <Button
        size="s"
        tone="ghost"
        icon={<PlusIcon {...ICON} className={ic} />}
        onClick={() => say("Paged the outpatient team")}
      >
        Page
      </Button>
    </Presence>
  );
  const section = (
    id: string,
    title: string,
    note: string,
    children: ReactNode,
    aside?: ReactNode,
  ) => (
    <section
      id={`sec-${id}`}
      aria-labelledby={`h-${id}`}
      className="flex scroll-mt-12 flex-col gap-2"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={`h-${id}`} className="text-title text-tk-ink m-0 font-semibold">
          {title}
        </h2>
        <span className="text-cap text-tk-ink-3">{note}</span>
        {aside ? <span className="ml-auto flex flex-wrap items-center gap-2">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
  const jumps: [string, string, number?][] = [
    ["patients", "Patients", count("all")],
    ["needs", "Needs you", due.length + toReview.length],
    ["schedule", "Schedule"],
    ["ward", "Ward", ward.length],
    ["dept", "Department"],
  ];
  return (
    <div className="@container flex flex-col gap-6">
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
          <Stat label="At tests" value={count("tests")} note="Back when resulted" />
          <Stat
            label="Seen today"
            value={count("done")}
            note={`of ${list.filter((p) => p.step !== "ward").length} in clinic`}
          />
          <Stat
            label="Admitted"
            value={ward.length}
            note={crit.length ? `${crit.length} critical result` : "None critical"}
          />
          <Stat
            label="Results to review"
            value={toReview.length}
            note={`${orders.filter((x) => x.o.stage < 3).length} orders in progress`}
          />
          <Stat
            label="Tasks due"
            value={due.length}
            note={due.some((t) => t.late) ? "1 overdue" : "None overdue"}
          />
          <Stat label="Beds free" value={w.free} unit={`of ${w.total}`} note="Sample ward" />
        </StatRow>
        <nav
          aria-label="On this page"
          className="bg-tk-bg border-tk-line sticky top-0 z-20 flex flex-wrap items-center gap-1 border-b py-1.5"
        >
          <span className="text-cap text-tk-ink-3 pr-1">On this page</span>
          {jumps.map(([id, words, n]) => (
            <button
              key={id}
              type="button"
              onClick={() =>
                document.getElementById(`sec-${id}`)?.scrollIntoView({ block: "start" })
              }
              className="rounded-ctl text-ui text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink focus-visible:outline-tk-accent inline-flex h-7 items-center gap-1.5 px-2 outline-none focus-visible:outline-2"
            >
              {words}
              {n ? <span className={cx("text-cap text-tk-ink-3", NUM)}>{n}</span> : null}
            </button>
          ))}
        </nav>
      </div>
      {section(
        "patients",
        "Patients",
        "Everyone on your list today, most urgent first",
        <>
          <div className="flex flex-wrap items-center gap-2">
            <StatusTabs
              label="Patients by step"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "all", label: "All", count: count("all") },
                { value: "waiting", label: "Waiting", count: count("waiting") },
                { value: "with", label: "With you", count: count("with") },
                { value: "tests", label: "At tests", count: count("tests") },
                { value: "ward", label: "Admitted", count: count("ward") },
                { value: "done", label: "Seen", count: count("done") },
              ]}
            />
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setStamp(hhmm());
                  say("Refreshed the list");
                }}
                className="rounded-ctl text-cap text-tk-ink-3 hover:text-tk-ink focus-visible:outline-tk-accent outline-none focus-visible:outline-2"
              >
                Updated {stamp}
              </button>
              <ViewToggle
                label="View"
                value={view}
                onChange={setView}
                options={[
                  { value: "rows", label: "Rows", icon: <Rows3Icon {...ICON} className={ic} /> },
                  {
                    value: "sheet",
                    label: "Sheet",
                    icon: <Columns3Icon {...ICON} className={ic} />,
                  },
                  {
                    value: "cards",
                    label: "Cards",
                    icon: <LayoutGridIcon {...ICON} className={ic} />,
                  },
                ]}
              />
              <Popover
                label="Filters"
                align="end"
                trigger={(t) => (
                  <Button {...t} icon={<FilterIcon {...ICON} className={ic} />}>
                    Filters{filters.length ? ` · ${filters.length}` : ""}
                  </Button>
                )}
              >
                {() => (
                  <div className="flex w-64 flex-col gap-2">
                    <ChipGroup
                      label="Filters"
                      value={filters}
                      onChange={setFilters}
                      options={[
                        { value: "flag", label: "Flagged" },
                        { value: "results", label: "Results waiting" },
                        { value: "allergy", label: "Allergies not recorded" },
                        { value: "urgent", label: "Triage L1 or L2" },
                      ]}
                    />
                    <div>
                      <Button
                        size="s"
                        tone="ghost"
                        disabledReason={filters.length ? undefined : "No filter is on"}
                        onClick={() => setFilters([])}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                )}
              </Popover>
            </span>
          </div>
          <Card flush>
            <CardHead
              icon={<ListIcon {...ICON} className={ic} />}
              title="Your patients"
              count={shown.length}
              aside={
                view === "rows"
                  ? "Open a row with the arrow to see its orders and progress"
                  : view === "sheet"
                    ? "Press a cell to select it; press a step again to move it on"
                    : "Rest on a card, or press it, to unfold it"
              }
            />
            {!shown.length ? (
              <div className="p-3">
                <EmptyState
                  title={list.length ? "No patient matches" : "Nobody on your list"}
                  body={
                    list.length
                      ? "Change the step or clear the filters."
                      : "Patients appear here once reception or triage sends them to you."
                  }
                  action={
                    filters.length ? (
                      <Button onClick={() => setFilters([])}>Clear filters</Button>
                    ) : undefined
                  }
                />
              </div>
            ) : view === "rows" ? (
              <WorkList label="Your patients" columns={10}>
                {shown.map((p) => {
                  const steps = visitSteps(p);
                  const isOpen = expanded === p.id;
                  return (
                    <WorkRow key={p.id} open={isOpen} detail={sub(p)}>
                      <span className="flex min-w-60 flex-1 items-center gap-1">
                        <IconButton
                          label={`${isOpen ? "Hide" : "Show"} details for ${p.name}`}
                          size="s"
                          aria-expanded={isOpen}
                          onClick={() => setExpanded(isOpen ? null : p.id)}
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
                          who={p.who}
                          code={p.code}
                          onOpen={() => open(p.id)}
                        />
                      </span>
                      <EntityChip
                        name={p.step === "ward" ? "Ward" : p.place}
                        hue={p.step === "ward" ? "plum" : "sky"}
                      />
                      <span>
                        {p.level ? (
                          <TriageTag level={p.level}>{p.levelText}</TriageTag>
                        ) : (
                          <span className="text-cap text-tk-ink-4">Not triaged</span>
                        )}
                      </span>
                      <ScoreChip
                        value={p.score?.total ?? null}
                        tone={p.score?.tone}
                        label="NEWS2"
                      />
                      <span className="flex items-center gap-3">
                        <Meta
                          icon={<IC.result {...ICON} className={ic} />}
                          label={
                            p.results
                              ? p.results.reviewed
                                ? "Results reviewed"
                                : "Results to review"
                              : "No results"
                          }
                          strong={!!p.results && !p.results.reviewed}
                        >
                          {p.results ? p.results.rows.length : 0}
                        </Meta>
                        <Meta
                          icon={<IC.order {...ICON} className={ic} />}
                          label={`${p.orders.length} orders`}
                        >
                          {p.orders.length}
                        </Meta>
                        <Meta
                          icon={<IC.note {...ICON} className={ic} />}
                          label={
                            p.signed
                              ? "Note signed"
                              : p.blocks || p.note.trim()
                                ? "Note in draft"
                                : "No note yet"
                          }
                        >
                          {p.signed ? "Signed" : p.blocks || p.note.trim() ? "Draft" : "None"}
                        </Meta>
                      </span>
                      <ProgressRing
                        done={steps.filter((s) => s.done).length}
                        total={steps.length}
                        label={`Visit: ${steps.filter((s) => s.done).length} of ${steps.length} steps done`}
                      />
                      <Meta
                        icon={<IC.time {...ICON} className={ic} />}
                        label={
                          p.step === "ward"
                            ? p.place
                            : `Arrived ${p.arrived}, waited ${p.waited} minutes`
                        }
                      >
                        {p.step === "ward"
                          ? p.place.replace("Ward · sample ", "")
                          : `${p.arrived} · ${p.waited} min`}
                      </Meta>
                      <AvatarStack names={p.team.map((m) => m.name)} />
                      <span className="flex flex-wrap items-center gap-1">
                        <Tag state={STEP[p.step].state}>{STEP[p.step].words}</Tag>
                        {flagsOf(p)}
                      </span>
                      <span className="ml-auto flex items-center justify-end gap-1 @5xl:justify-self-end">
                        {act(p)}
                        {menu(p)}
                      </span>
                    </WorkRow>
                  );
                })}
              </WorkList>
            ) : view === "sheet" ? (
              <SheetTable
                label="Your patients as a sheet"
                rows={shown}
                rowKey={(p) => p.id}
                active={cell}
                others={shown[1] ? [{ row: shown[1].id, col: "allergy", who: "Nurse A" }] : []}
                onCell={(row, col) => {
                  const p = list.find((x) => x.id === row)!;
                  if (cell?.row === row && cell.col === col) {
                    if (col === "stage" && next[p.step]) step(p);
                    else open(row);
                  } else setCell({ row, col });
                }}
                columns={[
                  {
                    key: "name",
                    head: "Patient",
                    icon: <IC.patient {...ICON} className={ic} />,
                    cell: (p) => <EntityChip name={p.name} hue="violet" />,
                  },
                  {
                    key: "stage",
                    head: "Step",
                    icon: <IC.visit {...ICON} className={ic} />,
                    cell: (p) => <Stage hue={HUE[p.step]}>{STEP[p.step].words}</Stage>,
                  },
                  {
                    key: "place",
                    head: "Place",
                    icon: <IC.bed {...ICON} className={ic} />,
                    cell: (p) => <span className="text-tk-ink-2">{p.place}</span>,
                  },
                  {
                    key: "triage",
                    head: "Triage",
                    icon: <IC.flag {...ICON} className={ic} />,
                    cell: (p) =>
                      p.level ? (
                        <TriageTag level={p.level}>{p.levelText}</TriageTag>
                      ) : (
                        <span className="text-tk-ink-4">Not triaged</span>
                      ),
                  },
                  {
                    key: "news",
                    head: "NEWS2",
                    icon: <IC.vitals {...ICON} className={ic} />,
                    cell: (p) => (
                      <ScoreChip
                        value={p.score?.total ?? null}
                        tone={p.score?.tone}
                        label="NEWS2"
                      />
                    ),
                  },
                  {
                    key: "wait",
                    head: "Waited",
                    icon: <IC.time {...ICON} className={ic} />,
                    align: "right",
                    cell: (p) =>
                      p.step === "ward" ? (
                        <span className="text-tk-ink-4">Admitted</span>
                      ) : (
                        `${p.waited} min`
                      ),
                  },
                  {
                    key: "allergy",
                    head: "Allergies",
                    icon: <IC.allergy {...ICON} className={ic} />,
                    cell: (p) =>
                      p.allergies.state === "listed" ? (
                        `${p.allergies.items.length} listed`
                      ) : p.allergies.state === "none_known" ? (
                        "None known"
                      ) : (
                        <StatusTag tone="caution">Not recorded</StatusTag>
                      ),
                  },
                  {
                    key: "results",
                    head: "Results",
                    icon: <IC.result {...ICON} className={ic} />,
                    cell: (p) =>
                      p.results ? (
                        p.results.reviewed ? (
                          "Reviewed"
                        ) : (
                          <span className="text-tk-ink font-medium">To review</span>
                        )
                      ) : (
                        <span className="text-tk-ink-4">None</span>
                      ),
                  },
                  {
                    key: "visit",
                    head: "Visit",
                    align: "right",
                    cell: (p) => {
                      const s = visitSteps(p);
                      return (
                        <ProgressRing
                          done={s.filter((x) => x.done).length}
                          total={s.length}
                          label="Visit steps done"
                        />
                      );
                    },
                  },
                ]}
              />
            ) : (
              <div className="grid gap-2 p-3 @3xl:grid-cols-2 @6xl:grid-cols-3">
                {shown.map((p) => (
                  <MorphCard
                    key={p.id}
                    float
                    hover
                    icon={<IC.patient {...ICON} className="size-4" />}
                    title={p.name}
                    sub={`${p.who}${p.code ? ` · ${p.code}` : ""} · ${p.place}`}
                    steps={visitSteps(p)}
                    people={p.team.map((m) => ({ name: m.name }))}
                    tags={flagsOf(p)}
                    words={{
                      open: "show the visit",
                      close: "hide the visit",
                      progress: (d, t) => `${d} of ${t}`,
                    }}
                    facts={[
                      {
                        key: "triage",
                        icon: <IC.flag {...ICON} className={ic} />,
                        label: "Triage",
                        value: p.levelText || "Not triaged",
                        control: p.level ? (
                          <TriageTag level={p.level}>{p.levelText}</TriageTag>
                        ) : (
                          <span className="text-tk-ink-3">Not triaged</span>
                        ),
                      },
                      {
                        key: "step",
                        icon: <IC.time {...ICON} className={ic} />,
                        label: "Step",
                        value: STEP[p.step].words,
                        control:
                          p.step === "ward" || p.step === "done" ? (
                            <Tag state={STEP[p.step].state}>{STEP[p.step].words}</Tag>
                          ) : (
                            <PillSelect
                              label={`Step for ${p.name}`}
                              hue={HUE[p.step]}
                              value={p.step}
                              onChange={(v) => {
                                patch(p.id, { step: v as Step });
                                say(`${p.name}: ${STEP[v as Step].words.toLowerCase()}`);
                              }}
                              options={(["line", "called", "with", "tests"] as Step[]).map((s) => ({
                                value: s,
                                label: STEP[s].words,
                              }))}
                            />
                          ),
                      },
                      {
                        key: "news",
                        icon: <IC.vitals {...ICON} className={ic} />,
                        label: "NEWS2",
                        value: p.score ? `NEWS2 ${p.score.total}` : "Not scored",
                        control: (
                          <ScoreChip
                            value={p.score?.total ?? null}
                            tone={p.score?.tone}
                            label="NEWS2"
                          />
                        ),
                      },
                    ]}
                    actions={
                      <>
                        <Button size="s" tone="primary" onClick={() => open(p.id)}>
                          Open record
                        </Button>
                        {act(p)}
                      </>
                    }
                  />
                ))}
              </div>
            )}
          </Card>
        </>,
      )}
      {section(
        "needs",
        "Needs you",
        "The visit in your room and the work waiting on you",
        <div className="grid items-start gap-3 @3xl:grid-cols-2 @6xl:grid-cols-3">
          {pRoom}
          {pTasks}
          <div className="flex flex-col gap-3 @3xl:col-span-2 @6xl:col-span-1">
            {pResults}
            {pOrders}
          </div>
        </div>,
      )}
      {section(
        "schedule",
        "Schedule",
        "Today by clinician or room",
        <ScheduleSection list={list} open={open} say={say} STEP={STEP} />,
      )}
      {section(
        "ward",
        "Ward",
        "Your admitted patients and the sample ward",
        <div className="grid items-start gap-3 @3xl:grid-cols-2 @6xl:grid-cols-3">
          {pObs}
          {pBeds}
          {pAccess}
        </div>,
      )}
      {section(
        "dept",
        "Department",
        "Outpatients right now",
        <div className="grid items-start gap-3 @3xl:grid-cols-2 @6xl:grid-cols-3">
          {pFloor}
          {pShift}
          <div className="flex flex-col gap-3 @3xl:col-span-2 @6xl:col-span-1">
            {pArrivals}
            {pActivity}
          </div>
        </div>,
        presence,
      )}
    </div>
  );
}
