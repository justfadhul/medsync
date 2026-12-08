/**
 * The team pages of the ward desk: today's schedule by clinician or place, the doctors' rota with swaps and
 * leave, and the department calendar. Every slot, shift and event comes from `ward-data.ts`; nothing is made up
 * to fill a gap, and nothing here is patient state, so no health colour is used.
 */
import type {
  CalendarEvent,
  Doctor,
  DoctorId,
  LeaveRequest,
  RotaShift,
  SwapRequest,
} from "./ward-data";
import type { WardState } from "./ward-store";
import type { Hue, ScheduleRow, Slot, SlotLook, WorkState } from "@/components/tether-kit";
import { useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react";

import {
  Avatar,
  Button,
  Card,
  CardHead,
  cx,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  FOCUS,
  IC,
  ICON,
  IconButton,
  Input,
  KeyValueGrid,
  Notice,
  NUM,
  PageHeader,
  RosterGrid,
  ScheduleGrid,
  Segments,
  Select,
  ShiftRibbon,
  Stat,
  StatRow,
  StatusTabs,
  Tag,
} from "@/components/tether-kit";
import {
  CALENDAR_EVENTS,
  CLINICS,
  GRADE_LABEL,
  HANDOVER,
  LEAVE_KINDS,
  NOW,
  PAST_LOAD,
  PAST_LOAD_DEFAULT,
  ROTA_DAYS,
  ROTA_TEAMS,
  SHIFT_HOURS,
  SHIFT_LABEL,
  SWAP_KINDS,
  toHm,
  toMin,
  WARD,
} from "./ward-data";
import { pageIcon } from "./ward-place";
import { onCall, shortDr, teamLead, useDesk } from "./ward-store";

const ic = "size-3.5";
const STAMP = `30 Nov, ${NOW.time}`;
const teamOf = (d: Doctor) =>
  ROTA_TEAMS.find((t) => t.id === (d.grade === "hod" ? "cons" : d.grade))!;
/** Who approves a request: the team lead, or the head of department when the lead is the one asking. */
const approver = (d: Doctor): DoctorId => (teamLead(d) === d.id ? "X0" : teamLead(d));
const shiftDay = (x: { day: number; shift: "R" | "OC" }) =>
  `${SHIFT_LABEL[x.shift]} ${ROTA_DAYS[x.day]}`;

/* ─── Schedule ──────────────────────────────────────────────────────────────────────────────────────── */

const HOURS = 6;
/** The kind of work as a place hue, said in words in the legend (rule C6): never a health state. */
const KIND_HUE: Record<Item["kind"], Hue> = {
  round: "violet",
  oncall: "plum",
  event: "sky",
  handover: "cyan",
  clinic: "slate",
};
const WORK_KINDS: { hue: Hue; label: string }[] = [
  { hue: "violet", label: "Ward round" },
  { hue: "plum", label: "On call" },
  { hue: "sky", label: "Teaching and meetings" },
  { hue: "cyan", label: "Handover" },
  { hue: "slate", label: "Clinic" },
];
const LOOKS: Record<SlotLook, string> = {
  booked: "Later today",
  now: "Happening now",
  done: "Finished",
  missed: "Missed",
  risk: "At risk",
};
interface Item {
  key: string;
  title: string;
  start: number;
  end: number;
  where: string;
  lead?: DoctorId;
  /** Doctors whose rows carry it. */
  who: DoctorId[];
  kind: "round" | "event" | "handover" | "oncall" | "clinic";
  facts?: { label: string; value: string }[];
}
const lookOf = (start: number, end: number): SlotLook =>
  end <= NOW.clockMin ? "done" : start <= NOW.clockMin ? "now" : "booked";

function todayItems(s: WardState): Item[] {
  const docs = Object.values(s.doctors);
  const onRound = docs.filter((d) => d.week[0] === "R").map((d) => d.id);
  const onCallIds = docs.filter((d) => d.week[0] === "OC").map((d) => d.id);
  const hand = toMin(HANDOVER.time);
  const [, rEnd] = SHIFT_HOURS.R.split("–") as [string, string];
  const [ocStart] = SHIFT_HOURS.OC.split("–") as [string, string];
  return [
    {
      key: "round",
      title: "Ward round",
      start: toMin(s.round.started),
      end: hand,
      where: WARD.name,
      lead: s.round.by,
      who: [...new Set([s.round.by, ...onRound])],
      kind: "round",
    },
    {
      key: "handover",
      title: "Handover to on call",
      start: hand,
      end: toMin(rEnd),
      where: WARD.name,
      who: [...new Set([...onRound, onCall(s).id])],
      kind: "handover",
    },
    {
      key: "oncall",
      title: "On call",
      start: toMin(ocStart),
      end: 24 * 60,
      where: WARD.name,
      who: onCallIds,
      kind: "oncall",
    },
    ...CALENDAR_EVENTS.filter((e) => e.day === 0).map(
      (e): Item => ({
        key: e.id,
        title: e.title,
        start: toMin(e.at),
        end: toMin(e.end),
        where: e.where,
        lead: e.lead,
        who: [...new Set([...(e.lead ? [e.lead] : []), ...(e.going ?? [])])],
        kind: "event",
        facts: [{ label: "Kind", value: e.kind }],
      }),
    ),
    ...CLINICS.map((c): Item => {
      const [a, b] = c.hours.split("–") as [string, string];
      return {
        key: `clinic-${c.name}`,
        title: c.name,
        start: toMin(a),
        end: toMin(b),
        where: c.where,
        who: [],
        kind: "clinic",
        facts: [
          { label: "Booked", value: String(c.booked) },
          { label: "Seen", value: String(c.seen) },
          { label: "Waiting", value: String(c.waiting) },
          { label: "Doctors", value: String(c.doctors) },
        ],
      };
    }),
  ];
}
/** One person cannot be in two places: a shorter item cuts a hole in the longer one on the same row. */
function layRow(row: string, items: Item[]): Slot[] {
  const out: Slot[] = [];
  const sorted = [...items].sort((a, b) => a.end - a.start - (b.end - b.start));
  const taken: [number, number][] = [];
  for (const it of sorted) {
    let parts: [number, number][] = [[it.start, it.end]];
    for (const [a, b] of taken)
      parts = parts.flatMap(([x, y]): [number, number][] =>
        b <= x || a >= y
          ? [[x, y]]
          : [
              ...(a > x ? [[x, a] as [number, number]] : []),
              ...(b < y ? [[b, y] as [number, number]] : []),
            ],
      );
    parts.forEach(([x, y], i) => {
      if (y - x < 15) return;
      out.push({
        id: `${it.key}@${row}@${i}`,
        row,
        start: x,
        end: y,
        title: it.title,
        look: lookOf(x, y),
        hue: KIND_HUE[it.kind],
      });
      taken.push([x, y]);
    });
  }
  return out;
}

export function SchedulePage() {
  const { s, me, go } = useDesk();
  const [by, setBy] = useState<"clinicians" | "places">("clinicians");
  const [active, setActive] = useState<string | null>(null);
  const [shift, setShift] = useState(0);
  const items = todayItems(s);
  const docs = Object.values(s.doctors);
  const places = [...new Set(items.map((i) => i.where))];
  const rows: ScheduleRow[] =
    by === "clinicians"
      ? docs.map((d) => ({
          id: d.id,
          name: d.id === me.id ? `${shortDr(d.id)} (you)` : shortDr(d.id),
          sub: GRADE_LABEL[d.grade],
          hue: "violet" as const,
          notice:
            d.week[0] === "Off"
              ? "Off today."
              : d.week[0] === "Leave"
                ? "On leave today."
                : undefined,
        }))
      : places.map((p) => ({
          id: p,
          name: p,
          sub: p === WARD.name ? WARD.department : undefined,
          hue: "slate" as const,
        }));
  const slots: Slot[] =
    by === "clinicians"
      ? docs.flatMap((d) =>
          layRow(
            d.id,
            items.filter((i) => i.who.includes(d.id)),
          ),
        )
      : places.flatMap((p) =>
          layRow(
            p,
            items.filter((i) => i.where === p),
          ),
        );
  const first = 8;
  const last = 24;
  const base = Math.min(Math.max(first, Math.floor(NOW.clockMin / 60) - 2), last - HOURS);
  const fromH = base + shift;
  const toH = fromH + HOURS;
  const seen = Object.keys(s.round.seen).length;
  const move = (n: number) => {
    setShift(n);
    setActive(null);
  };
  return (
    <>
      <PageHeader
        icon={pageIcon("schedule", "m")}
        title="Schedule"
        context={`${NOW.label} · today by ${by === "clinicians" ? "clinician" : "place"}`}
      >
        <Segments
          label="Rows"
          value={by}
          onChange={(v) => {
            setBy(v);
            setActive(null);
          }}
          options={[
            { value: "clinicians", label: "Clinicians" },
            { value: "places", label: "Places" },
          ]}
        />
      </PageHeader>
      <Card>
        <ShiftRibbon
          label="Your day"
          from={8}
          to={24}
          now={NOW.clockMin}
          clock={toHm}
          items={items
            .filter((x) => x.who.includes(me.id))
            .map((x) => ({
              id: x.key,
              start: x.start,
              end: x.end,
              title: x.title,
              hue: KIND_HUE[x.kind],
            }))}
        />
      </Card>
      <Card flush>
        <CardHead
          icon={<IC.date {...ICON} className={ic} />}
          title="Today"
          aside={`${toHm(fromH * 60)} to ${toH === 24 ? "24:00" : toHm(toH * 60)}`}
        >
          <span className="flex flex-wrap items-center gap-1.5">
            <Button
              size="s"
              tone="ghost"
              disabledReason={fromH > first ? undefined : "The day shift starts at 08:00"}
              onClick={() => move(Math.max(first - base, shift - 3))}
            >
              Earlier
            </Button>
            <Button
              size="s"
              tone="ghost"
              disabledReason={shift ? undefined : "Already showing now"}
              onClick={() => move(0)}
            >
              Now
            </Button>
            <Button
              size="s"
              tone="ghost"
              disabledReason={toH < last ? undefined : "Nothing later today"}
              onClick={() => move(Math.min(last - HOURS - base, shift + 3))}
            >
              Later
            </Button>
          </span>
        </CardHead>
        <ScheduleGrid
          label={by === "clinicians" ? "Today by clinician" : "Today by place"}
          from={fromH}
          to={toH}
          now={NOW.clockMin}
          rows={rows}
          slots={slots}
          looks={LOOKS}
          kinds={WORK_KINDS}
          active={active}
          onSlot={setActive}
          summary={{
            title: `Ward round led by ${shortDr(s.round.by)}`,
            note: `${seen} of ${s.patients.length} seen · handover ${HANDOVER.time} · on call ${HANDOVER.onCallHours}`,
          }}
          words={{
            who: by === "clinicians" ? "Clinician" : "Place",
            gap: (m) => `${m}m`,
            foot:
              by === "clinicians"
                ? "Laid out from the rota, the ward round, the handover time and today's department calendar. Clinics name no doctors, so they show under Places."
                : "Laid out from the ward round, the handover time, today's department calendar and the clinics' opening hours.",
          }}
          detail={(slot) => {
            const it = items.find((i) => slot.id.startsWith(`${i.key}@`));
            if (!it) return null;
            const state: WorkState =
              slot.look === "done" ? "done" : slot.look === "now" ? "live" : "todo";
            return (
              <div className="flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <span className="text-ui text-tk-ink min-w-0 flex-1 font-semibold">
                    {it.title}
                  </span>
                  <Tag state={state}>{LOOKS[slot.look]}</Tag>
                </div>
                <KeyValueGrid
                  items={[
                    {
                      label: "Time",
                      value: `${toHm(it.start)} to ${it.end === 1440 ? "08:00" : toHm(it.end)}`,
                    },
                    { label: "Where", value: it.where },
                    ...(it.lead ? [{ label: "Lead", value: shortDr(it.lead) }] : []),
                    ...(it.kind === "round"
                      ? [{ label: "Seen", value: `${seen} of ${s.patients.length}` }]
                      : []),
                    ...(it.facts ?? []),
                  ]}
                />
                {it.who.length ? (
                  <p className="text-cap text-tk-ink-2 m-0">
                    <span className="text-tk-ink-3">
                      {it.kind === "oncall" ? "On call: " : "Going: "}
                    </span>
                    {it.who.map(shortDr).join(", ")}
                  </p>
                ) : it.kind === "event" ? (
                  <p className="text-cap text-tk-ink-3 m-0">No list of who is going.</p>
                ) : null}
                <div className="flex flex-wrap gap-1.5">
                  {it.kind === "round" ? (
                    <Button tone="primary" onClick={() => go("round")}>
                      Open ward round
                    </Button>
                  ) : it.kind === "handover" ? (
                    <Button tone="primary" onClick={() => go("handover")}>
                      Open handover
                    </Button>
                  ) : it.kind === "oncall" ? (
                    <Button tone="primary" onClick={() => go("rota")}>
                      Open rota
                    </Button>
                  ) : it.kind === "event" ? (
                    <Button tone="primary" onClick={() => go("calendar")}>
                      Open calendar
                    </Button>
                  ) : null}
                  <Button onClick={() => setActive(null)}>Close</Button>
                </div>
              </div>
            );
          }}
        />
      </Card>
    </>
  );
}

/* ─── Rota ──────────────────────────────────────────────────────────────────────────────────────────── */

const KINDS = [
  { id: "R", code: "R", label: `${SHIFT_LABEL.R} ${SHIFT_HOURS.R}` },
  { id: "OC", code: "OC", label: `${SHIFT_LABEL.OC} ${SHIFT_HOURS.OC}` },
  { id: "Off", code: "Off", label: SHIFT_LABEL.Off, off: true },
  { id: "Leave", code: "L", label: SHIFT_LABEL.Leave },
];
const SWAP_STATE: Record<SwapRequest["state"], { words: string; state: WorkState }> = {
  colleague: { words: "Waiting for the colleague", state: "todo" },
  hod: { words: "Waiting for the lead", state: "doing" },
  approved: { words: "Approved", state: "done" },
  declined: { words: "Declined", state: "done" },
  rejected: { words: "Rejected", state: "done" },
  withdrawn: { words: "Withdrawn", state: "done" },
};
const LEAVE_STATE: Record<LeaveRequest["state"], { words: string; state: WorkState }> = {
  pending: { words: "Waiting for the lead", state: "doing" },
  approved: { words: "Approved", state: "done" },
  declined: { words: "Declined", state: "done" },
  withdrawn: { words: "Withdrawn", state: "done" },
};
/** After the change, does this doctor have a ward round the morning after an on call on a touched day? */
function restBroken(week: readonly RotaShift[], days: readonly number[]): boolean {
  return days.some(
    (d) =>
      (week[d] === "OC" && week[d + 1] === "R") ||
      (d > 0 && week[d - 1] === "OC" && week[d] === "R"),
  );
}
function applySwap(d: WardState, q: Pick<SwapRequest, "from" | "to" | "give" | "take">) {
  const a = d.doctors[q.from].week;
  const b = d.doctors[q.to].week;
  for (const day of [q.give.day, ...(q.take ? [q.take.day] : [])]) {
    const x = a[day]!;
    a[day] = b[day]!;
    b[day] = x;
  }
}

function SwapCard({ q }: { q: SwapRequest }) {
  const { s, mut, me, say } = useDesk();
  const from = s.doctors[q.from];
  const lead = approver(from);
  const live = q.state === "colleague" || q.state === "hod";
  const step = q.state === "colleague" ? 1 : q.state === "hod" ? 2 : 3;
  const steps = ["Asked", `${shortDr(q.to)} accepts`, `${shortDr(lead)} approves`];
  const set = (state: SwapRequest["state"], line: string, words: string, swap?: boolean) => {
    mut((d) => {
      const x = d.swaps.find((y) => y.id === q.id)!;
      x.state = state;
      x.trail.push(`${line} ${STAMP}`);
      if (swap) applySwap(d, x);
    });
    say(words);
  };
  return (
    <li className="flex flex-col gap-2 px-3 py-3">
      <div className="flex flex-wrap items-start gap-2">
        <span className="flex min-w-48 flex-1 flex-col">
          <span className="text-ui text-tk-ink font-medium">
            {from.name}
            {q.from === me.id ? " (you)" : ""}
          </span>
          <span className="text-ui text-tk-ink-2">
            {q.kind === "swap" && q.take
              ? `Gives ${shiftDay(q.give)} for ${shortDr(q.to)}’s ${shiftDay(q.take)}`
              : `Asks ${shortDr(q.to)} to cover ${shiftDay(q.give)}`}
          </span>
          {q.why ? <span className="text-cap text-tk-ink-3">Reason: {q.why}</span> : null}
        </span>
        <Tag state={SWAP_STATE[q.state].state}>{SWAP_STATE[q.state].words}</Tag>
      </div>
      {live ? (
        <ol className="m-0 flex list-none flex-wrap items-center gap-x-3 gap-y-1 p-0">
          {steps.map((w, i) => (
            <li key={w} className="flex items-center gap-1.5">
              <span
                className={cx(
                  "text-micro inline-flex size-4 items-center justify-center rounded-full border",
                  NUM,
                  i < step
                    ? "border-tk-act bg-tk-act text-tk-on-act"
                    : "border-tk-line-strong text-tk-ink-3",
                )}
              >
                {i + 1}
              </span>
              <span className={cx("text-cap", i < step ? "text-tk-ink" : "text-tk-ink-3")}>
                {w}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      <span className={cx("text-cap text-tk-ink-3", NUM)}>{q.trail.join(" · ")}</span>
      {live ? (
        <div className="flex flex-wrap gap-1.5">
          {q.to === me.id && q.state === "colleague" ? (
            <>
              <Button
                size="s"
                tone="primary"
                onClick={() =>
                  set("hod", `${me.name} accepted`, `Accepted · now with ${shortDr(lead)}`)
                }
              >
                Accept
              </Button>
              <Button size="s" onClick={() => set("declined", `${me.name} declined`, "Declined")}>
                Decline
              </Button>
            </>
          ) : null}
          {lead === me.id ? (
            <>
              <Button
                size="s"
                tone="primary"
                disabledReason={
                  q.state === "hod" ? undefined : "Waits for the colleague to accept first"
                }
                onClick={() =>
                  set(
                    "approved",
                    `${me.name} approved`,
                    "Approved · the rota has changed and both doctors are told",
                    true,
                  )
                }
              >
                Approve
              </Button>
              <Button size="s" onClick={() => set("rejected", `${me.name} rejected`, "Rejected")}>
                Reject
              </Button>
            </>
          ) : null}
          {q.from === me.id ? (
            <Button size="s" onClick={() => set("withdrawn", "Withdrawn", "Withdrawn")}>
              Withdraw
            </Button>
          ) : null}
          {q.to !== me.id && lead !== me.id && q.from !== me.id ? (
            <span className="text-cap text-tk-ink-3">
              {q.state === "colleague"
                ? `${shortDr(q.to)} answers first`
                : `${shortDr(lead)} approves`}
            </span>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function SwapDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, mut, me, say } = useDesk();
  const mine = me.week.flatMap((w, i) => (w === "R" || w === "OC" ? [i] : []));
  const mates = Object.values(s.doctors).filter(
    (d) => teamOf(d).id === teamOf(me).id && d.id !== me.id,
  );
  const [day, setDay] = useState(String(mine[0] ?? ""));
  const [kind, setKind] = useState<"cover" | "swap">("cover");
  const [to, setTo] = useState<string>(mates[0]?.id ?? "");
  const [take, setTake] = useState("");
  const [why, setWhy] = useState("");
  const [tried, setTried] = useState(false);
  const mate = s.doctors[to as DoctorId] as Doctor | undefined;
  const theirs = mate ? mate.week.flatMap((w, i) => (w === "R" || w === "OC" ? [i] : [])) : [];
  const g = Number(day);
  const t = take === "" ? null : Number(take);
  const ready = !!mate && day !== "" && (kind === "cover" || t !== null);
  let warn = false;
  if (ready && mate) {
    const a = [...me.week];
    const b = [...mate.week];
    const days = [g, ...(kind === "swap" && t !== null ? [t] : [])];
    for (const d of days) [a[d], b[d]] = [b[d]!, a[d]!];
    warn = restBroken(a, days) || restBroken(b, days);
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ask for a swap"
      description="Your colleague answers first, then the team lead approves."
      size="medium"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={
              !mine.length
                ? "You have no shifts this week to swap"
                : !mates.length
                  ? "Nobody else is on your team"
                  : undefined
            }
            onClick={() => {
              if (!ready || !mate) {
                setTried(true);
                return;
              }
              mut((d) => {
                d.seq += 1;
                d.swaps.push({
                  id: `q-${d.seq}`,
                  from: me.id,
                  to: mate.id,
                  kind,
                  give: { day: g, shift: me.week[g] as "R" | "OC" },
                  take:
                    kind === "swap" && t !== null
                      ? { day: t, shift: mate.week[t] as "R" | "OC" }
                      : undefined,
                  why: why.trim(),
                  state: "colleague",
                  trail: [`Asked ${STAMP}`],
                });
              });
              say(`Request sent to ${shortDr(mate.id)}`);
              onClose();
            }}
          >
            Send the request
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Your shift">
          {(ids) => (
            <Select {...ids} value={day} onChange={(e) => setDay(e.target.value)}>
              {mine.map((i) => (
                <option key={i} value={i}>
                  {SHIFT_LABEL[me.week[i]!]} · {ROTA_DAYS[i]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Segments label="Kind" value={kind} onChange={setKind} options={SWAP_KINDS} />
        <Field label="Colleague">
          {(ids) => (
            <Select
              {...ids}
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setTake("");
              }}
            >
              {mates.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {kind === "swap" ? (
          <Field
            label="Their shift"
            error={tried && t === null ? "Pick their shift to take." : undefined}
          >
            {(ids) => (
              <Select {...ids} value={take} onChange={(e) => setTake(e.target.value)}>
                <option value="">Choose a shift</option>
                {theirs.map((i) => (
                  <option key={i} value={i}>
                    {SHIFT_LABEL[mate!.week[i]!]} · {ROTA_DAYS[i]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        <Field label="Reason" optional>
          {(ids) => <Input {...ids} value={why} onChange={(e) => setWhy(e.target.value)} />}
        </Field>
        {ready && mate ? (
          <div className="rounded-card border-tk-line bg-tk-sunk flex flex-col gap-1 border p-3">
            <span className="text-ui text-tk-ink">
              {kind === "swap" && t !== null
                ? `You give ${SHIFT_LABEL[me.week[g]!]} ${ROTA_DAYS[g]} and take ${shortDr(mate.id)}’s ${SHIFT_LABEL[mate.week[t]!]} ${ROTA_DAYS[t]}.`
                : `${shortDr(mate.id)} covers your ${SHIFT_LABEL[me.week[g]!]} ${ROTA_DAYS[g]}.`}
            </span>
            {warn ? (
              <span className="text-cap text-tk-ink font-medium">
                Rest rule: this puts a ward round on the morning after an on call. The lead will see
                this note.
              </span>
            ) : (
              <span className="text-cap text-tk-ink-3">
                No rest-rule clash on the changed days.
              </span>
            )}
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}

function LeaveDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mut, me, say } = useDesk();
  const [kind, setKind] = useState(LEAVE_KINDS[0]!);
  const [first, setFirst] = useState("1");
  const [last, setLast] = useState("1");
  const [why, setWhy] = useState("");
  const bad = Number(last) < Number(first);
  const lead = approver(me);
  const days = (v: string, on: (v: string) => void, ids: object) => (
    <Select {...ids} value={v} onChange={(e) => on(e.target.value)}>
      {ROTA_DAYS.map((d, i) => (
        <option key={d} value={i}>
          {d}
        </option>
      ))}
    </Select>
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ask for leave or a day off"
      description={`${shortDr(lead)} approves it.`}
      size="medium"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={bad ? "The last day is before the first day" : undefined}
            onClick={() => {
              mut((d) => {
                d.seq += 1;
                d.leaves.push({
                  id: `lv-${d.seq}`,
                  from: me.id,
                  kind,
                  firstDay: Number(first),
                  lastDay: Number(last),
                  why: why.trim(),
                  state: "pending",
                  asked: "30 Nov",
                });
              });
              say(`Leave request sent to ${shortDr(lead)}`);
              onClose();
            }}
          >
            Send the request
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Kind">
          {(ids) => (
            <Select {...ids} value={kind} onChange={(e) => setKind(e.target.value)}>
              {LEAVE_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="From">{(ids) => days(first, setFirst, ids)}</Field>
          <Field label="To" error={bad ? "The last day is before the first day." : undefined}>
            {(ids) => days(last, setLast, ids)}
          </Field>
        </div>
        <Field label="Reason" optional>
          {(ids) => <Input {...ids} value={why} onChange={(e) => setWhy(e.target.value)} />}
        </Field>
      </div>
    </Dialog>
  );
}

export function RotaPage() {
  const { s, mut, me, say } = useDesk();
  const docs = Object.values(s.doctors);
  const [teamId, setTeamId] = useState(teamOf(me).id);
  const [published, setPublished] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(ROTA_TEAMS.map((t) => [t.id, t.published])),
  );
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [tab, setTab] = useState<"me" | "pending" | "all">("me");
  const [swap, setSwap] = useState(false);
  const [leave, setLeave] = useState(false);
  const [ext, setExt] = useState<string | null>(null);

  const team = ROTA_TEAMS.find((t) => t.id === teamId)!;
  const members = docs.filter((d) => teamOf(d).id === team.id);
  const lead = team.lead === me.id;
  const editing = lead && unlocked === team.id;
  const onRound = docs.filter((d) => d.week[0] === "R");
  const onCallNow = docs.filter((d) => d.week[0] === "OC");
  const open = s.swaps.filter((q) => q.state === "colleague" || q.state === "hod");
  const needsMe = (q: SwapRequest) =>
    (q.state === "colleague" && q.to === me.id) ||
    (q.state === "hod" && approver(s.doctors[q.from]) === me.id);
  const shown = tab === "me" ? s.swaps.filter(needsMe) : tab === "pending" ? open : s.swaps;
  let covered = 0;
  let short = 0;
  ROTA_DAYS.forEach((_, i) =>
    (["R", "OC"] as const).forEach((k) => {
      const n = members.filter((d) => d.week[i] === k).length;
      if (n) covered += 1;
      if (n < team.need[k]) short += 1;
    }),
  );
  const notLead = `Only ${shortDr(team.lead)}, the ${team.leadTitle.toLowerCase()}, changes this rota`;

  const load = docs.map((d) => {
    const past = PAST_LOAD.find((x) => x.doctor === d.id) ?? PAST_LOAD_DEFAULT;
    const r = past.wardRounds + d.week.filter((w) => w === "R").length;
    const oc = past.onCalls + d.week.filter((w) => w === "OC").length;
    const we = past.weekends + [5, 6].filter((i) => d.week[i] === "R" || d.week[i] === "OC").length;
    return { d, r, oc, we, load: r + 1.5 * oc };
  });
  const avg = (d: Doctor) => {
    const mates = load.filter((x) => teamOf(x.d).id === teamOf(d).id);
    return mates.reduce((a, x) => a + x.load, 0) / mates.length;
  };
  const dutyRow = (d: Doctor, oc: boolean) => (
    <div
      key={d.id}
      className="border-tk-line flex flex-wrap items-center gap-2 border-b py-2 last:border-b-0"
    >
      <Avatar name={d.name} size="s" hue="violet" />
      <span className="flex min-w-40 flex-1 flex-col">
        <span className="text-ui text-tk-ink font-medium">
          {d.name}
          {d.id === me.id ? " (you)" : ""}
        </span>
        <span className="text-cap text-tk-ink-3">
          {d.role}
          {ext === d.id ? ` · Ext ${d.ext}` : ""}
        </span>
      </span>
      {oc ? (
        <Tag state="todo">On call {SHIFT_HOURS.OC}</Tag>
      ) : d.attendance ? (
        <Tag state={d.attendance.startsWith("Late") ? "doing" : "live"}>{d.attendance}</Tag>
      ) : null}
      <Button size="s" tone="ghost" onClick={() => setExt(ext === d.id ? null : d.id)}>
        {ext === d.id ? "Hide" : "Call"}
      </Button>
    </div>
  );

  return (
    <>
      <PageHeader
        icon={pageIcon("rota", "m")}
        title="Rota"
        context={`Doctors · ${NOW.rotaWeekLabel}`}
      >
        <Button onClick={() => setLeave(true)}>Ask for leave</Button>
        <Button
          tone="primary"
          icon={<PlusIcon {...ICON} className={ic} />}
          onClick={() => setSwap(true)}
        >
          Ask for a swap
        </Button>
      </PageHeader>
      <StatRow>
        <Stat label="On the round today" value={onRound.length} />
        <Stat label="On call tonight" value={onCallNow.length} note={shortDr(onCall(s).id)} />
        <Stat label="Swaps open" value={open.length} />
        <Stat label="Leave asked" value={s.leaves.filter((l) => l.state === "pending").length} />
      </StatRow>

      <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card flush>
          <CardHead
            icon={<IC.staff {...ICON} className={ic} />}
            title="On the ward"
            count={onRound.length}
            aside={`Ward round ${SHIFT_HOURS.R}`}
          />
          <div className="px-3">{onRound.map((d) => dutyRow(d, false))}</div>
        </Card>
        <Card flush>
          <CardHead
            icon={<IC.time {...ICON} className={ic} />}
            title="On call tonight"
            count={onCallNow.length}
            aside={SHIFT_HOURS.OC}
          />
          <div className="px-3">{onCallNow.map((d) => dutyRow(d, true))}</div>
        </Card>
      </div>

      <Card flush>
        <CardHead
          icon={<IC.date {...ICON} className={ic} />}
          title="Team rota"
          aside={`${covered} of ${ROTA_DAYS.length * 2} shifts have someone · ${short} short`}
        >
          <span className="flex flex-wrap items-center gap-1.5">
            <Select
              aria-label="Team"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value as typeof teamId)}
            >
              {ROTA_TEAMS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
            <Tag state={editing ? "doing" : published[team.id] ? "done" : "todo"}>
              {editing ? "Unlocked" : published[team.id] ? "Published · locked" : "Draft"}
            </Tag>
            <Button
              size="s"
              disabledReason={lead ? undefined : notLead}
              onClick={() => {
                if (editing) setUnlocked(null);
                else {
                  setUnlocked(team.id);
                  setPublished((p) => ({ ...p, [team.id]: false }));
                  say("Unlocked. Changes show as a draft until you publish.");
                }
              }}
            >
              {editing ? "Lock" : "Unlock to edit"}
            </Button>
            <Button
              size="s"
              tone="primary"
              disabledReason={
                !lead ? notLead : published[team.id] ? "This week is already published" : undefined
              }
              onClick={() => {
                setPublished((p) => ({ ...p, [team.id]: true }));
                setUnlocked(null);
                say(`${team.name} week published`);
              }}
            >
              Publish week
            </Button>
          </span>
        </CardHead>
        <div className="p-3">
          <RosterGrid
            label={`${team.name} rota, ${NOW.rotaWeekLabel}`}
            days={ROTA_DAYS}
            staff={members.map((d) => ({
              id: d.id,
              name: d.id === me.id ? `${shortDr(d.id)} (you)` : shortDr(d.id),
              role: d.id === team.lead ? team.leadTitle : GRADE_LABEL[d.grade],
            }))}
            kinds={KINDS}
            value={Object.fromEntries(members.map((d) => [d.id, d.week]))}
            onChange={
              editing
                ? (id, day, kind) =>
                    mut((d) => {
                      d.doctors[id as DoctorId].week[day] = kind as RotaShift;
                    })
                : undefined
            }
            words={{
              staff: "Doctor",
              onDuty: "On duty",
              cell: (n, day, shift) => `${n}, ${day}: ${shift}`,
            }}
          />
          <div className="pt-2">
            <Notice>
              {editing
                ? "Press a cell to move it to the next shift. Rest rule: no ward round the morning after an on call."
                : `Wanted each day: ${team.need.R} on the ward round, ${team.need.OC} on call. Rest rule: no ward round the morning after an on call.`}
            </Notice>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 @5xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card flush>
          <CardHead icon={<IC.order {...ICON} className={ic} />} title="Swap requests">
            <StatusTabs
              label="Swap requests"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "me", label: "Needs me", count: s.swaps.filter(needsMe).length },
                { value: "pending", label: "Pending", count: open.length },
                { value: "all", label: "All", count: s.swaps.length },
              ]}
            />
          </CardHead>
          {shown.length ? (
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {shown.map((q) => (
                <SwapCard key={q.id} q={q} />
              ))}
            </ul>
          ) : (
            <div className="p-3">
              <EmptyState
                title={tab === "me" ? "No swap is waiting for you" : "No swap requests"}
                body={
                  tab === "me"
                    ? "Requests appear here when a colleague asks you, or when your team needs your approval."
                    : "Ask for a swap from the button at the top of the page."
                }
              />
            </div>
          )}
        </Card>

        <Card flush>
          <CardHead
            icon={<IC.date {...ICON} className={ic} />}
            title="Leave and days off"
            count={s.leaves.length}
          />
          {s.leaves.length ? (
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {s.leaves.map((l) => {
                const from = s.doctors[l.from];
                const who = approver(from);
                const n = from.week
                  .slice(l.firstDay, l.lastDay + 1)
                  .filter((w) => w === "R" || w === "OC").length;
                const set = (state: LeaveRequest["state"], words: string) => {
                  mut((d) => {
                    d.leaves.find((x) => x.id === l.id)!.state = state;
                    if (state === "approved")
                      for (let i = l.firstDay; i <= l.lastDay; i++)
                        d.doctors[l.from].week[i] = l.kind === "Day off" ? "Off" : "Leave";
                  });
                  say(words);
                };
                return (
                  <li key={l.id} className="flex flex-col gap-2 px-3 py-3">
                    <div className="flex flex-wrap items-start gap-2">
                      <span className="flex min-w-40 flex-1 flex-col">
                        <span className="text-ui text-tk-ink font-medium">
                          {from.name}
                          {l.from === me.id ? " (you)" : ""}
                        </span>
                        <span className="text-ui text-tk-ink-2">
                          {l.kind} ·{" "}
                          {l.firstDay === l.lastDay
                            ? ROTA_DAYS[l.firstDay]
                            : `${ROTA_DAYS[l.firstDay]} to ${ROTA_DAYS[l.lastDay]}`}
                        </span>
                        <span className="text-cap text-tk-ink-3">
                          Asked {l.asked}
                          {l.why ? ` · ${l.why}` : ""}
                        </span>
                      </span>
                      <Tag state={LEAVE_STATE[l.state].state}>
                        {l.state === "pending"
                          ? `Waiting for ${shortDr(who)}`
                          : LEAVE_STATE[l.state].words}
                      </Tag>
                    </div>
                    {l.state === "pending" ? (
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="s"
                          tone="primary"
                          disabledReason={
                            who === me.id ? undefined : `${shortDr(who)} approves this`
                          }
                          onClick={() =>
                            set(
                              "approved",
                              `Approved. ${n} ${n === 1 ? "shift is" : "shifts are"} now open.`,
                            )
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          size="s"
                          disabledReason={
                            who === me.id ? undefined : `${shortDr(who)} approves this`
                          }
                          onClick={() => set("declined", "Declined")}
                        >
                          Decline
                        </Button>
                        {l.from === me.id ? (
                          <Button size="s" onClick={() => set("withdrawn", "Withdrawn")}>
                            Withdraw
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="p-3">
              <EmptyState
                title="No leave asked"
                body="Requests for leave or a day off appear here."
              />
            </div>
          )}
        </Card>
      </div>

      <Card flush>
        <CardHead
          icon={<IC.vitals {...ICON} className={ic} />}
          title="Who carries the load"
          aside="Last five weeks and this one · load = ward rounds + 1.5 × on calls"
        />
        <DataTable
          label="Who carries the load"
          rows={load}
          rowKey={(x) => x.d.id}
          columns={[
            {
              key: "name",
              head: "Doctor",
              primary: true,
              cell: (x) => (
                <span className="flex flex-col">
                  <span className="text-tk-ink font-medium">{x.d.name}</span>
                  <span className="text-cap text-tk-ink-3">{teamOf(x.d).name}</span>
                </span>
              ),
            },
            {
              key: "r",
              head: "Ward rounds",
              align: "right",
              cell: (x) => x.r,
              sort: (a, b) => a.r - b.r,
            },
            {
              key: "oc",
              head: "On calls",
              align: "right",
              cell: (x) => x.oc,
              sort: (a, b) => a.oc - b.oc,
            },
            {
              key: "we",
              head: "Weekends",
              align: "right",
              cell: (x) => x.we,
              sort: (a, b) => a.we - b.we,
            },
            {
              key: "load",
              head: "Load",
              align: "right",
              cell: (x) => x.load.toFixed(1),
              sort: (a, b) => a.load - b.load,
            },
            {
              key: "tag",
              head: "Against the team",
              cell: (x) => {
                const a = avg(x.d);
                return x.load >= 1.25 * a ? (
                  <Tag state="doing">Heavy</Tag>
                ) : x.load <= 0.75 * a ? (
                  <Tag state="todo">Light</Tag>
                ) : (
                  <span className="text-cap text-tk-ink-3">Near the team average</span>
                );
              },
            },
          ]}
        />
      </Card>
      <SwapDialog key={`s${swap}`} open={swap} onClose={() => setSwap(false)} />
      <LeaveDialog key={`l${leave}`} open={leave} onClose={() => setLeave(false)} />
    </>
  );
}

/* ─── Calendar ──────────────────────────────────────────────────────────────────────────────────────── */

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_MS = 86_400_000;
const ZERO = Date.UTC(2026, 10, 30);
/** Day index 0 is Mon 30 Nov 2026. */
const dateOf = (day: number) => new Date(ZERO + day * DAY_MS);
const dayLabel = (day: number) => {
  const d = dateOf(day);
  return `${DOW[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
const MY_GROUP: Record<string, string> = {
  intern: "Interns",
  cons: "Consultants",
  hod: "Consultants",
};
/** The months the grid can show: one back from November 2026 to two forward. */
const GRID_MONTHS: [number, number][] = [
  [2026, 9],
  [2026, 10],
  [2026, 11],
  [2027, 0],
];

export function CalendarPage() {
  const { s, mut, me, hod, say } = useDesk();
  const [picked, setPicked] = useState<number | null>(null);
  const [month, setMonth] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const sees = (e: CalendarEvent) =>
    hod ||
    e.wardItem ||
    !e.tell ||
    e.tell.includes("All doctors") ||
    e.tell.includes(MY_GROUP[me.grade] ?? "");
  const going = (e: CalendarEvent) => e.lead === me.id || !e.going || e.going.includes(me.id);
  const events = CALENDAR_EVENTS.filter(sees).sort(
    (a, b) => a.day - b.day || toMin(a.at) - toMin(b.at),
  );
  const week = events.filter((e) => e.day >= 0 && e.day < 7);
  const days = picked === null ? [0, 1, 2, 3, 4, 5, 6] : [picked];
  const list = days
    .map((d) => ({ d, rows: events.filter((e) => e.day === d) }))
    .filter((g) => g.rows.length || picked !== null);
  const ev = events.find((e) => e.id === openId) ?? null;

  const [y, m] = GRID_MONTHS[month]!;
  const firstIdx = Math.round((Date.UTC(y, m, 1) - ZERO) / DAY_MS);
  const lead0 = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: lead0 }, () => null),
    ...Array.from({ length: count }, (_, i) => firstIdx + i),
  ];
  const status = (e: CalendarEvent) =>
    going(e) && !e.wardItem ? (
      <Tag state="live">{e.lead === me.id ? "You lead it" : "You’re going"}</Tag>
    ) : s.asked.includes(e.id) ? (
      <Tag state="doing">Asked to go</Tag>
    ) : null;

  return (
    <>
      <PageHeader
        icon={pageIcon("calendar", "m")}
        title="Calendar"
        context={`${WARD.department} · department calendar`}
      />
      <StatRow>
        <Stat label="This week" value={week.length} />
        <Stat label="You’re going" value={week.filter((e) => going(e) && !e.wardItem).length} />
        <Stat label="Asked to go" value={s.asked.length} />
      </StatRow>
      <div className="grid items-start gap-3 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card flush>
          <CardHead
            icon={<IC.date {...ICON} className={ic} />}
            title={picked === null ? "The next 7 days" : dayLabel(picked)}
            count={list.reduce((a, g) => a + g.rows.length, 0)}
          >
            {picked !== null ? (
              <Button size="s" onClick={() => setPicked(null)}>
                Show the next 7 days
              </Button>
            ) : null}
          </CardHead>
          {list.some((g) => g.rows.length) ? (
            <div className="flex flex-col">
              {list.map((g) => (
                <section key={g.d} className="border-tk-line border-b last:border-b-0">
                  <h3 className="text-cap text-tk-ink-3 bg-tk-sunk m-0 px-3 py-1.5 font-medium">
                    {dayLabel(g.d)}
                    {g.d === 0 ? " · today" : ""}
                  </h3>
                  <ul className="divide-tk-line m-0 list-none divide-y p-0">
                    {g.rows.map((e) => (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={() => setOpenId(e.id)}
                          className={cx(
                            "hover:bg-tk-hover flex w-full flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2.5 text-left",
                            FOCUS,
                          )}
                        >
                          <span className={cx("text-ui text-tk-ink-2 w-24 shrink-0", NUM)}>
                            {e.at}–{e.end}
                          </span>
                          <span className="flex min-w-48 flex-1 flex-col">
                            <span className="text-ui text-tk-ink font-medium">{e.title}</span>
                            <span className="text-cap text-tk-ink-3">
                              {e.where}
                              {e.lead
                                ? ` · ${shortDr(e.lead)}`
                                : e.sharedBy
                                  ? ` · ${e.sharedBy}`
                                  : ""}
                            </span>
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5">
                            {status(e)}
                            <Tag state="todo">{e.kind}</Tag>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <div className="p-3">
              <EmptyState
                title="Nothing on this day"
                body="Pick another day, or go back to the next 7 days."
                action={<Button onClick={() => setPicked(null)}>Show the next 7 days</Button>}
              />
            </div>
          )}
        </Card>

        <Card flush>
          <CardHead title={`${MONTH_FULL[m]} ${y}`}>
            <span className="flex items-center gap-1">
              <IconButton
                label="Earlier month"
                size="s"
                disabled={month === 0}
                onClick={() => setMonth((x) => Math.max(0, x - 1))}
              >
                <ChevronLeftIcon {...ICON} className={ic} />
              </IconButton>
              <IconButton
                label="Later month"
                size="s"
                disabled={month === GRID_MONTHS.length - 1}
                onClick={() => setMonth((x) => Math.min(GRID_MONTHS.length - 1, x + 1))}
              >
                <ChevronRightIcon {...ICON} className={ic} />
              </IconButton>
            </span>
          </CardHead>
          <div className="p-3">
            <div className="grid grid-cols-7 gap-1">
              {DOW.map((d) => (
                <span key={d} className="text-micro text-tk-ink-3 pb-1 text-center">
                  {d}
                </span>
              ))}
              {cells.map((d, i) => {
                if (d === null) return <span key={`b${i}`} />;
                const n = events.filter((e) => e.day === d).length;
                const on = picked === d;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${dayLabel(d)}${d === 0 ? ", today" : ""}, ${n} ${n === 1 ? "event" : "events"}`}
                    onClick={() => setPicked(on ? null : d)}
                    className={cx(
                      "rounded-ctl flex h-11 flex-col items-center justify-center gap-0.5 border",
                      FOCUS,
                      on
                        ? "border-tk-act bg-tk-act text-tk-on-act"
                        : d === 0
                          ? "border-tk-line-strong text-tk-ink hover:bg-tk-hover"
                          : "text-tk-ink-2 hover:bg-tk-hover border-transparent",
                    )}
                  >
                    <span className={cx("text-cap", NUM, d === 0 && "font-semibold")}>
                      {dateOf(d).getUTCDate()}
                    </span>
                    {n ? (
                      <span className={cx("text-micro flex items-center gap-0.5", NUM)}>
                        <span
                          className={cx(
                            "size-1 rounded-full",
                            on ? "bg-tk-on-act" : "bg-tk-accent",
                          )}
                        />
                        {n}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="pt-2">
              <Notice>
                A dot and a number mark days with something on. Today has an outline. Press a day to
                see only that day.
              </Notice>
            </div>
          </div>
        </Card>
      </div>

      <Dialog
        open={!!ev}
        onClose={() => setOpenId(null)}
        title={ev?.title ?? "Event"}
        description={ev ? `${dayLabel(ev.day)} · ${ev.at}–${ev.end}` : undefined}
        size="medium"
        actions={
          ev ? (
            <>
              <Button onClick={() => setOpenId(null)}>Close</Button>
              {ev.wardItem ? null : (
                <Button
                  tone="primary"
                  disabledReason={
                    hod
                      ? "You run this calendar"
                      : going(ev)
                        ? "You are already going"
                        : s.asked.includes(ev.id)
                          ? "Already asked"
                          : undefined
                  }
                  onClick={() => {
                    mut((d) => {
                      d.asked.push(ev.id);
                    });
                    say(`Asked ${s.doctors.X0.name} to add you`);
                  }}
                >
                  Ask to go
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {ev ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Tag state="todo">{ev.kind}</Tag>
              {status(ev)}
            </div>
            <KeyValueGrid
              items={[
                { label: "Where", value: ev.where },
                { label: "Lead", value: ev.lead ? s.doctors[ev.lead].name : "Not named" },
                {
                  label: "Told",
                  value: ev.tell
                    ? ev.tell.join(", ")
                    : ev.sharedBy
                      ? `Shared by ${ev.sharedBy}`
                      : "The department",
                },
              ]}
            />
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-3">Going</span>
              <span className="text-ui text-tk-ink">
                {ev.going
                  ? ev.going.map((id) => s.doctors[id].name).join(", ")
                  : "No list: open to those told"}
              </span>
            </div>
            {ev.cases ? (
              <div className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-3">Cases</span>
                <ul className="text-ui text-tk-ink m-0 list-disc pl-4">
                  {ev.cases.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {s.asked.includes(ev.id) ? (
              <Notice>
                {s.doctors.X0.name} has your request. You will show under Going once it is agreed.
              </Notice>
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
