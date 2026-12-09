"use client";

/**
 * The clerking card's companions: who can open the record, the day around this clerking, the clerker's own
 * to-do list, and placing a test order. Every person, slot and time here is a labelled sample; tests come from
 * the signed diagnosis catalogue and go nowhere: the lab is not linked in this preview.
 */
import type { Member, Slot, SlotLook } from "@/components/tether-kit";
import { useEffect, useState } from "react";
import { UsersIcon } from "lucide-react";

import {
  AccessList,
  Button,
  CheckList,
  Combobox,
  cx,
  Dialog,
  Field,
  ICON,
  Input,
  KeyValueGrid,
  Loading,
  Notice,
  Outcome,
  ScheduleGrid,
  Segments,
  Skeleton,
  StatusTabs,
  SwitchRow,
  Tag,
  TokenInput,
  Unfold,
} from "@/components/tether-kit";
import { PATIENT, TEST_NAME } from "./clerk-data";

const hhmm = () => {
  const t = new Date();
  return `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};

/* ─── Who can open this record ──────────────────────────────────────────────────────────────────────── */

export const STAFF = [
  { value: "na", label: "Nurse A", hint: "Sample · nurse" },
  { value: "nb", label: "Nurse B", hint: "Sample · nurse" },
  { value: "db", label: "Dr B", hint: "Sample · registrar" },
  { value: "dc", label: "Dr C", hint: "Sample · consultant" },
  { value: "sf", label: "Student F", hint: "Sample · student" },
];
const ROLES = [
  { value: "lead", label: "Responsible" },
  { value: "nurse", label: "Nursing" },
  { value: "consult", label: "Consulting" },
  { value: "read", label: "Read only" },
];
export const TEAM: Member[] = [
  {
    id: "me",
    name: "Dr Sample",
    role: "lead",
    note: "(you)",
    fixed: "The clerking doctor stays responsible",
  },
  { id: "na", name: "Nurse A", role: "nurse" },
  { id: "dc", name: "Dr C", role: "consult", note: "On call" },
];

export function RecordAccessDialog({
  open,
  onClose,
  say,
}: {
  open: boolean;
  onClose: () => void;
  say: (s: string) => void;
}) {
  const [shared, setShared] = useState(true);
  const [team, setTeam] = useState<Member[]>(TEAM);
  const [pending, setPending] = useState<{ id: string; name: string }[]>([]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Record access"
      description={`${PATIENT.name} · sample people`}
      actions={
        <Button tone="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="flex flex-col gap-2">
        <SwitchRow
          icon={<UsersIcon {...ICON} className="size-4" />}
          title="Whole care team"
          note={
            shared
              ? "Everyone on the team can open this clerking"
              : "Only the people named below can open it"
          }
          checked={shared}
          onChange={(on) => {
            setShared(on);
            say(on ? "Clerking open to the whole team" : "Clerking limited to named people");
          }}
        />
        <Unfold open={!shared}>
          <div className="flex flex-col gap-2 pt-1">
            <span className="text-cap text-tk-ink-2 font-medium">Add people</span>
            <TokenInput
              label="Add people by name"
              placeholder="Type a name: Nurse B, Dr B"
              tokens={pending}
              candidates={STAFF.filter(
                (s) =>
                  !team.some((m) => m.id === s.value) && !pending.some((p) => p.id === s.value),
              )}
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
                    setTeam((t) => [
                      ...t,
                      ...pending.map((p) => ({ id: p.id, name: p.name, role: "read" })),
                    ]);
                    say(`Added ${pending.map((p) => p.name).join(", ")}`);
                    setPending([]);
                  }}
                >
                  Add
                </Button>
              }
            />
          </div>
        </Unfold>
        <AccessList
          title={shared ? "Care team" : "Named people"}
          members={team}
          roles={ROLES}
          onRole={(id, role) => setTeam((t) => t.map((m) => (m.id === id ? { ...m, role } : m)))}
          onRemove={(id) => {
            setTeam((t) => t.filter((m) => m.id !== id));
            say("Removed from the clerking");
          }}
          words={{
            add: "Add",
            none: "Nobody matches",
            remove: (n) => `Remove ${n}`,
            role: (n) => `Role for ${n}`,
          }}
        />
      </div>
    </Dialog>
  );
}

/* ─── The day around this clerking ──────────────────────────────────────────────────────────────────── */

const LOOKS: Record<SlotLook, string> = {
  booked: "Booked",
  now: "Now",
  done: "Done",
  missed: "Did not happen",
  risk: "Running late",
};
const HOURS = 5;

export function ClerkSchedule({ say, onOpen }: { say: (s: string) => void; onOpen: () => void }) {
  const now = (() => {
    const t = new Date();
    return Math.min(Math.max(t.getHours() * 60 + t.getMinutes(), 9 * 60), 15 * 60);
  })();
  const [who, setWho] = useState<"clinicians" | "rooms">("clinicians");
  const [active, setActive] = useState<string | null>(null);
  const [shift, setShift] = useState(0);
  const rooms = who === "rooms";
  const rows = [
    { id: "me", name: rooms ? "Bay 2" : "Dr Sample (you)", sub: rooms ? "Dr Sample" : "Clerking" },
    {
      id: "na",
      name: rooms ? "Bay 1" : "Nurse A",
      sub: rooms ? "Nurse A · sample" : "Nurse · sample",
    },
    {
      id: "dc",
      name: rooms ? "Review room" : "Dr C",
      sub: rooms ? "Dr C · sample" : "On call · sample",
    },
    {
      id: "xr",
      name: rooms ? "X-ray" : "Radiographer D",
      sub: "Sample",
      notice: rooms
        ? "Closed until 14:00. Sample notice: imaging goes to the main department."
        : "Off today. Sample notice: imaging requests go to the main department.",
    },
  ];
  const slots: Slot[] = [
    {
      id: "this",
      row: "me",
      start: now - 25,
      end: now + 20,
      title: PATIENT.name,
      look: "now",
      hue: "violet",
    },
    {
      id: "m1",
      row: "me",
      start: now - 100,
      end: now - 60,
      title: "Sample clerking 1",
      look: "done",
    },
    {
      id: "m2",
      row: "me",
      start: now + 35,
      end: now + 75,
      title: "Sample clerking 2",
      look: "booked",
    },
    {
      id: "m3",
      row: "me",
      start: now + 90,
      end: now + 120,
      title: `${PATIENT.name}: review`,
      look: "booked",
      hue: "cyan",
    },
    {
      id: "n1",
      row: "na",
      start: now - 70,
      end: now - 50,
      title: "Sample observations",
      look: "done",
    },
    {
      id: "n2",
      row: "na",
      start: now + 5,
      end: now + 25,
      title: `${PATIENT.name}: observations`,
      look: "booked",
      hue: "cyan",
    },
    {
      id: "n3",
      row: "na",
      start: now + 65,
      end: now + 85,
      title: "Sample observations",
      look: "booked",
    },
    { id: "c1", row: "dc", start: now - 40, end: now - 5, title: "Sample review", look: "risk" },
    { id: "c2", row: "dc", start: now + 50, end: now + 80, title: "Sample review", look: "booked" },
  ];
  const fromH = Math.floor(now / 60) - 2 + shift;
  const fmt = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-cap text-tk-ink-3">
          {slots.length} slots · {rows.length - 1} on shift · sample
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <Button size="s" tone="ghost" onClick={() => setShift((x) => x - 1)}>
            Earlier
          </Button>
          <Button
            size="s"
            tone="ghost"
            disabledReason={shift ? undefined : "Already showing now"}
            onClick={() => setShift(0)}
          >
            Now
          </Button>
          <Button size="s" tone="ghost" onClick={() => setShift((x) => x + 1)}>
            Later
          </Button>
          <Segments
            label="Rows"
            value={who}
            onChange={(v) => {
              setWho(v);
              setActive(null);
            }}
            options={[
              { value: "clinicians", label: "Clinicians" },
              { value: "rooms", label: "Rooms" },
            ]}
          />
        </span>
      </div>
      <ScheduleGrid
        label={rooms ? "Today by room" : "Today by clinician"}
        from={fromH}
        to={fromH + HOURS}
        now={now}
        rows={rows}
        slots={slots}
        looks={LOOKS}
        kinds={[
          { hue: "violet", label: "This clerking" },
          { hue: "cyan", label: "This patient's follow-up" },
        ]}
        active={active}
        onSlot={setActive}
        words={{
          who: rooms ? "Room" : "Clinician",
          gap: (m) => `${m}m`,
          foot: "Every slot but this clerking is a sample. A dotted link is the gap between two slots.",
        }}
        detail={(s) => {
          const row = rows.find((r) => r.id === s.row)!;
          const mine = s.id === "this";
          return (
            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-semibold">{s.title}</span>
                  <span className="text-cap text-tk-ink-3">
                    {mine ? "This clerking" : "Sample slot"}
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
                  {LOOKS[s.look]}
                </Tag>
              </div>
              <KeyValueGrid
                items={[
                  { label: "Time", value: `${fmt(s.start)} to ${fmt(s.end)}` },
                  { label: rooms ? "Room" : "Clinician", value: row.name },
                ]}
              />
              <div className="flex gap-1.5">
                <Button
                  tone="primary"
                  disabledReason={mine ? undefined : "A sample slot has no record behind it"}
                  onClick={() => {
                    setActive(null);
                    onOpen();
                  }}
                >
                  Back to the clerking
                </Button>
                <Button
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
    </div>
  );
}

/* ─── The clerker's own to-do list ──────────────────────────────────────────────────────────────────── */

export interface Todo {
  id: string;
  title: string;
  note?: string;
  done: boolean;
}

export function ClerkTodo({
  items,
  onToggle,
}: {
  items: readonly Todo[];
  onToggle: (id: string, done: boolean) => void;
}) {
  const [tab, setTab] = useState<"open" | "done" | "all">("all");
  const open = items.filter((t) => !t.done).length;
  const shown = tab === "all" ? items : items.filter((t) => (tab === "done" ? t.done : !t.done));
  return (
    <div className="flex flex-col gap-2">
      <StatusTabs
        label="To do by state"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "open", label: "Open", count: open },
          { value: "done", label: "Done", count: items.length - open },
          { value: "all", label: "All", count: items.length },
        ]}
      />
      <CheckList
        label="To do"
        items={shown}
        onToggle={onToggle}
        empty={tab === "done" ? "Nothing ticked yet." : "Nothing left to do."}
      />
      <p className="text-cap text-tk-ink-3 m-0">
        Your reminders, from what the clerking is still missing. Ticking one does not record
        anything.
      </p>
    </div>
  );
}

/* ─── Placing a test order: a form with its side panel, a short wait, then what was placed ─────────── */

export interface PlacedOrder {
  why: string;
  urgent: boolean;
  at: string;
}

export function TestOrderDialog({
  open,
  initial,
  decides,
  onClose,
  onOrder,
}: {
  open: boolean;
  initial: string | null;
  /** Which working diagnoses each test decides, by test id. Mount it afresh for each order. */
  decides: (test: string) => string[];
  onClose: () => void;
  onOrder: (test: string, o: PlacedOrder) => void;
}) {
  const [what, setWhat] = useState<string | null>(initial);
  const [why, setWhy] = useState(() =>
    initial && decides(initial).length ? `Is it ${decides(initial).join(" or ")}?` : "",
  );
  const [urgent, setUrgent] = useState<"routine" | "urgent">("routine");
  const [tried, setTried] = useState(false);
  const [phase, setPhase] = useState<"form" | "wait" | "done">("form");
  const [placed, setPlaced] = useState<(PlacedOrder & { test: string }) | null>(null);
  useEffect(() => {
    if (phase !== "wait") return;
    const t = setTimeout(() => setPhase("done"), 1100);
    return () => clearTimeout(t);
  }, [phase]);
  const options = Object.entries(TEST_NAME).map(([value, label]) => ({ value, label }));
  const d = what ? decides(what) : [];
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size={phase === "form" && what ? "wide" : "medium"}
      title={phase === "done" ? "Order placed" : "Order a test"}
      description={`For ${PATIENT.name}`}
      actions={
        phase === "form" ? (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              tone="primary"
              onClick={() => {
                setTried(true);
                if (!what || !why.trim()) return;
                const o = { why: why.trim(), urgent: urgent === "urgent", at: hhmm() };
                setPlaced({ ...o, test: what });
                onOrder(what, o);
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
        <div className={cx("grid gap-4", what && "@2xl:grid-cols-2")}>
          <div className="flex flex-col gap-3">
            <Field label="Test" error={tried && !what ? "Choose a test." : undefined}>
              {(ids) => (
                <Combobox
                  {...ids}
                  options={options}
                  value={what}
                  onChange={setWhat}
                  placeholder="Search the signed test list"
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
          {what ? (
            <div
              key={what}
              className="animate-tk-in rounded-card border-tk-line bg-tk-sunk border p-3 motion-reduce:animate-none"
            >
              <span className="text-ui text-tk-ink font-semibold">{TEST_NAME[what]}</span>
              <div className="pt-2">
                <KeyValueGrid
                  items={[
                    {
                      label: "Decides",
                      value: d.length ? d.join(", ") : "No working diagnosis yet",
                    },
                    { label: "Urgency", value: urgent === "urgent" ? "Urgent" : "Routine" },
                    { label: "Asked by", value: "Dr Sample" },
                  ]}
                />
              </div>
              <div className="pt-2">
                <Notice>
                  The lab is not linked in this preview: nothing is sent. Preparation and turnaround
                  come from the lab’s own list.
                </Notice>
              </div>
            </div>
          ) : null}
        </div>
      ) : phase === "wait" ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <Loading>Placing the order</Loading>
          <div className="w-full">
            <Skeleton lines={4} label="Placing the order" />
          </div>
        </div>
      ) : placed ? (
        <Outcome
          title="Order placed"
          note={`${PATIENT.name} · ${placed.at} · sample, not sent`}
          figure={TEST_NAME[placed.test]}
          actions={
            <Button tone="primary" onClick={onClose}>
              Back to the plan
            </Button>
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
