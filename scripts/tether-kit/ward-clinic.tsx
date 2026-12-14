/**
 * The clinic line inside the doctor desk: the same doctor, switched from the ward to their clinic room. It carries
 * what Tether's clinic line does today (components/clinic-floor/line.tsx, wording from content/clinic-floor/floor.ts):
 * your status and short breaks, call next / here / call again / didn't come, the person with you, send for tests,
 * finish with a follow-up ticket, running late, end session and the waiting-room screen. Parts marked "New" are
 * proposals from the research for this prototype and are not in the product. Patients are the clinic-floor
 * fixture; results, pace and tickets are samples. Nothing is saved.
 */
import type { ClerkSubject } from "./clerk-data";
import type { Pt } from "./doctor";
import type { Line, RxEnv } from "./rx";
import type { OrderPriority } from "@/lib/emr/orders";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIcon,
  CalendarClockIcon,
  ClipboardListIcon,
  FileTextIcon,
  FlaskConicalIcon,
  HistoryIcon,
  MessageSquareTextIcon,
  PillIcon,
  ShieldAlertIcon,
  StethoscopeIcon,
} from "lucide-react";

import {
  AllergyList,
  Avatar,
  Banner,
  Button,
  Card,
  Checkbox,
  ChipGroup,
  cx,
  Dialog,
  ICON,
  Input,
  NUM,
  ProblemList,
  ResultPanel,
  Segments,
  StatusTag,
  Tag,
  Textarea,
  Ticket,
  TriageTag,
  VitalRows,
} from "@/components/tether-kit";
import { ORDER_PRIORITIES, ORDER_PRIORITY_WORD } from "@/lib/emr/orders";
import { DESK_WORD, NO_TRIAGE, SAMPLE_SUBJECT, TEST_NAME, testDesk } from "./clerk-data";
import { seed as seedDoctor } from "./doctor";
import { WardLabRequest, wardPatient } from "./lab-request";
import { initial, PrescribeDialog as RxDialog, RxEnvContext } from "./rx";
import { NOW, WARD } from "./ward-data";

export const CLINIC = {
  name: "Medical outpatients",
  room: "Room 2",
  hours: "08:00 to 13:00",
  doctor: "you",
  cover: "Doctor B",
  /** Sample pace: minutes a visit has taken this morning. */
  perVisit: 11,
};

export type ClinicPageId = "line" | "tests" | "notes" | "screen";
type Status = { kind: "in" } | { kind: "break"; mins: 10 | 15 | 30 } | { kind: "away" };
type Outcome = "home" | "pharmacy_home" | "tests_back" | "admitted" | "referred";
type When = "none" | "2w" | "1m" | "3m";
type Ask =
  | { kind: "finish"; id: string; preset?: Outcome }
  | { kind: "order"; id: string }
  | { kind: "rx"; id: string }
  | { kind: "labreq"; id: string }
  | { kind: "record"; id: string }
  | { kind: "ticket"; id: string }
  | { kind: "late" }
  | { kind: "end" };

interface FollowUp {
  when: Exclude<When, "none">;
  dayLine: string;
  day: string;
  weekday: string;
  who: "me" | "any";
  why: string;
  tests: string[];
  code: string;
}

/** Someone going from the clinic to the ward: asked for, given a bed, then there. */
export interface Admit {
  id: string;
  name: string;
  who: string;
  reason: string;
  urgency: "now" | "today";
  note: string;
  at: string;
  state: "asked" | "accepted" | "arrived";
  bed?: string;
  /** Clerked in the clinic, so the ward chart is already filled. */
  clerked: boolean;
  tests: number;
  rx: number;
  allergy: string;
}

/** The clerking fixture's own patient: the one clerking that opens with a history already taken. */
export const CLERK_ID = "three3";

/** The person with the doctor, as the clerking desk reads them. Only what the clinic record holds is passed. */
export function clerkSubject(p: Pt): ClerkSubject {
  if (p.id === CLERK_ID) return SAMPLE_SUBJECT;
  return {
    patient: {
      name: p.name,
      ageYears: Number(/\d+/.exec(p.who)?.[0] ?? 0),
      sex: /female/i.test(p.who) ? "female" : "male",
    },
    medicines: p.meds.map((m) => ({ name: m.name, frequency: "", adherence: "", source: "" })),
    allergies: {
      status:
        p.allergies.state === "listed"
          ? "listed"
          : p.allergies.state === "not_recorded"
            ? "not_recorded"
            : "no_known_drug_allergies",
      confirmedThisVisit: false,
      items:
        p.allergies.state === "listed"
          ? p.allergies.items.map((a) => ({
              name: a.substance,
              coded: false,
              reactions: a.reaction ? [a.reaction] : [],
            }))
          : [],
    },
    // The clinic record keeps triage readings as words; the clerking takes its own set.
    triage: NO_TRIAGE,
  };
}

interface State {
  pts: Pt[];
  status: Status;
  late: number | null;
  ended: boolean;
  covered: boolean;
  calls: Record<string, number>;
  didnt: Record<string, number>;
  /** Back from tests with a result: sits in the line before the lowest levels. */
  back: string[];
  reviewed: Record<string, string>;
  outcome: Record<string, Outcome | "didnt_wait">;
  follow: Record<string, FollowUp>;
  seen: string[];
  moved: number;
  /** Prescriptions written this visit, as the prescribing tool keeps them. */
  rx: Record<string, Line[]>;
  admits: Admit[];
  /** When each clerking was signed, by patient. */
  clerkSigned: Record<string, string>;
}

const OUT: Record<Outcome, [string, string]> = {
  home: ["Going home", "Visit over"],
  pharmacy_home: ["Pharmacy, then home", "The prescription goes to pharmacy"],
  tests_back: ["Tests, then back to me", "Comes back to this line"],
  admitted: ["Admitted to a ward", "The ward is told"],
  referred: ["Referred elsewhere", "Referral letter from the record"],
};
const WHEN: Record<When, string> = {
  none: "No follow-up",
  "2w": "In 2 weeks",
  "1m": "In a month",
  "3m": "In 3 months",
};
const WHEN_DAYS: Record<Exclude<When, "none">, number> = { "2w": 14, "1m": 28, "3m": 84 };
const WHYS = ["Review", "Results", "Blood pressure check", "Medicine refill"];
const SAMPLE_TESTS = ["Sample test A", "Sample test B", "Sample test C"];
const STAGES = ["Requested", "Sample taken", "In the lab", "Resulted"];
const CODES = ["F4K 2TQ", "M8R 5WD", "T3P 9XC", "H6V 4NB", "Q2J 7LS"];
/** The prototype's "today", so follow-up days are steady from one visit to the next. */
const TODAY = new Date(2026, 10, 30);

const first = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length === 2 ? parts[0]! : name;
};
const clock = (plusMin = 0) => {
  const [h, m] = NOW.time.split(":").map(Number);
  const d = new Date(TODAY);
  d.setHours(h ?? 0, (m ?? 0) + plusMin);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
};
function followDay(when: Exclude<When, "none">) {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + WHEN_DAYS[when]);
  return {
    dayLine: d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }),
    day: String(d.getDate()),
    weekday: d.toLocaleDateString("en-GB", { weekday: "short" }),
  };
}

function allergyWords(p: Pt): string {
  if (p.allergies.state === "not_recorded") return "Allergies not recorded";
  if (p.allergies.state === "listed")
    return `Allergic to ${p.allergies.items.map((a) => a.substance).join(", ")}`;
  return "No known allergies";
}

function seedClinic(): State {
  let withOne = false;
  const pts = seedDoctor()
    .filter((p) => p.step !== "ward" || p.id === CLERK_ID)
    .map((p): Pt => {
      // The clerking engine's patient waits in this clinic's line like anyone else.
      if (p.id === CLERK_ID)
        return {
          ...p,
          step: "line",
          level: 2,
          levelText: "L2 · Orange",
          place: CLINIC.room,
          reason: "Passing a lot of urine, back pain",
          waited: 20,
          results: null,
          orders: [],
        };
      // One person is with the doctor at a time; nobody starts half-called.
      // The ward fixture has its own Joseph Kato; two people on one desk must not share a name.
      if (p.name === "Joseph Kato") p = { ...p, name: "Joseph Kaggwa" };
      if (p.step === "with" && !withOne) {
        withOne = true;
        return p;
      }
      return p.step === "with" || p.step === "called" ? { ...p, step: "line" as const } : p;
    });
  return {
    pts,
    status: { kind: "in" },
    late: null,
    ended: false,
    covered: false,
    calls: {},
    didnt: {},
    back: [],
    reviewed: {},
    outcome: {},
    follow: {},
    seen: [],
    moved: 0,
    rx: {},
    admits: [],
    clerkSigned: {},
  };
}

/** Most urgent level first, back from tests before the lowest levels, a no-show at the end of its group, then by wait. */
function lineOrder(s: State): Pt[] {
  const rank = (p: Pt) => (s.back.includes(p.id) ? 3.5 : (p.level ?? 4));
  return s.pts
    .filter((p) => p.step === "line")
    .slice()
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        Math.min(s.didnt[a.id] ?? 0, 1) - Math.min(s.didnt[b.id] ?? 0, 1) ||
        b.waited - a.waited,
    );
}

export interface Clinic {
  s: State;
  line: Pt[];
  current: Pt | undefined;
  calling: Pt | undefined;
  atTests: Pt[];
  toReview: Pt[];
  notesOwed: Pt[];
  canCall: boolean;
  callNext: () => void;
  reset: () => void;
  ask: (a: Ask | null) => void;
  dlg: Ask | null;
  set: (fn: (d: State) => void) => void;
  say: (text: string) => void;
  call: (id: string) => void;
  /** The clerking was signed: the disposition, and the bed when it was Admit. */
  clerked: (pid: string, kind: string | null, bed: string | null) => void;
  /** The ward gives a bed to someone asked for from the clinic. */
  bed: (id: string, bed: string) => void;
  arrived: (id: string) => void;
  /** The doctor signed in to the desk, for the follow-up ticket. */
  doctor: string;
}

/** The clinic's state lives with the desk, so a look at the ward and back keeps the line as it was. */
export function useClinic(say: (text: string) => void, doctor: string): Clinic {
  const [s, setS] = useState<State>(() => seedClinic());
  const [dlg, setDlg] = useState<Ask | null>(null);
  return useMemo(() => {
    const set: Clinic["set"] = (fn) =>
      setS((old) => {
        const d = structuredClone(old);
        fn(d);
        return d;
      });
    const line = lineOrder(s);
    const current = s.pts.find((p) => p.step === "with");
    const calling = s.pts.find((p) => p.step === "called");
    const call = (id: string) => {
      const p = s.pts.find((x) => x.id === id);
      if (!p) return;
      if (s.status.kind !== "in") return say("Set yourself In room first.");
      if (current || calling) return say("Finish with the current person first.");
      set((d) => {
        d.pts.find((x) => x.id === id)!.step = "called";
        d.calls[id] = (d.calls[id] ?? 0) + 1;
      });
      say(`Calling ${first(p.name)} to ${CLINIC.room} · text sent`);
    };
    return {
      s,
      line,
      current,
      calling,
      atTests: s.pts.filter((p) => p.step === "tests"),
      toReview: s.pts.filter((p) => p.results && !s.reviewed[p.id]),
      notesOwed: s.pts.filter((p) => p.step === "done" && s.seen.includes(p.id) && !p.signed),
      canCall: s.status.kind === "in" && !s.ended,
      call,
      callNext: () => {
        if (!line[0]) return say("No one is waiting.");
        call(line[0].id);
      },
      clerked: (pid, kind, bed) => {
        const p = s.pts.find((x) => x.id === pid);
        if (!p) return;
        const at = clock();
        set((d) => {
          const x = d.pts.find((y) => y.id === pid)!;
          d.clerkSigned[pid] = at;
          x.signed = `${at} by you`;
          x.note = "Clerking note signed: history, examination, impression and plan.";
          if (kind !== "admit") return;
          x.step = "done";
          d.outcome[x.id] = "admitted";
          if (!d.seen.includes(x.id)) d.seen.push(x.id);
          d.admits.push({
            id: x.id,
            name: x.name,
            who: x.who,
            reason: "In the signed clerking note",
            urgency: "today",
            note: "",
            at,
            state: bed ? "accepted" : "asked",
            bed: bed ?? undefined,
            clerked: !!bed,
            tests: 0,
            rx: 0,
            allergy: allergyWords(x),
          });
        });
        if (kind === "discharge" || kind === "refer")
          setDlg({
            kind: "finish",
            id: pid,
            preset: kind === "refer" ? "referred" : "home",
          });
      },
      bed: (id, bed) => {
        set((d) => {
          const a = d.admits.find((x) => x.id === id);
          if (!a) return;
          a.state = "accepted";
          a.bed = bed;
        });
        say(`Bed ${bed} on ${WARD.name} · the clinic has been told`);
      },
      arrived: (id) => {
        set((d) => {
          const a = d.admits.find((x) => x.id === id);
          if (a) a.state = "arrived";
        });
        say(`On ${WARD.name} · both desks updated`);
      },
      reset: () => {
        setS(seedClinic());
        setDlg(null);
      },
      ask: setDlg,
      dlg,
      set,
      say,
      doctor,
    };
  }, [s, dlg, say, doctor]);
}

/* ─── Small parts ───────────────────────────────────────────────────────────────────────────────────── */

function Block({
  title,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card flush className={className}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
        <h2 className="text-body text-tk-ink m-0 min-w-0 flex-1 font-semibold">{title}</h2>
        {aside}
      </div>
      <div className="border-tk-line border-t">{children}</div>
    </Card>
  );
}
const New = () => <Tag>New</Tag>;
const Quiet = ({ children }: { children: ReactNode }) => (
  <p className="text-ui text-tk-ink-3 m-0 px-4 py-3">{children}</p>
);
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-cap text-tk-ink-3 font-medium">{label}</span>
      {children}
    </div>
  );
}
function Level({ p }: { p: Pt }) {
  return p.level ? (
    <TriageTag level={p.level}>{p.levelText}</TriageTag>
  ) : (
    <TriageTag level={null}>Not triaged</TriageTag>
  );
}
function Who({ p }: { p: Pt }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={p.name} size="l" hue="violet" />
      <span className="flex min-w-0 flex-col">
        <span className="text-title text-tk-ink font-semibold">{p.name}</span>
        <span className="text-ui text-tk-ink-2">
          {p.who}
          {" · "}
          {p.code ? <span className="font-tk-mono">{p.code}</span> : "No code on this visit"}
        </span>
      </span>
    </span>
  );
}

/* ─── The person with you, the person being called, and nobody ──────────────────────────────────────── */

/** A quiet chip for a recorded value: the record's facts read as a property list, label left, value right. */
const CHIP = "bg-tk-sunk text-tk-ink text-ui rounded-ctl px-1.5 py-0.5 font-medium";
const Chip = ({ children }: { children: ReactNode }) => <span className={CHIP}>{children}</span>;
/** A fact with nothing recorded says so in words, in quiet ink. */
const None = ({ children }: { children: ReactNode }) => (
  <span className="text-ui text-tk-ink-3 py-0.5">{children}</span>
);
function Prop({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-7 grid-cols-1 items-start gap-x-3 gap-y-0.5 @md:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)]">
      <dt className="text-ui text-tk-ink-2 flex items-center gap-2 py-0.5">
        <span className="text-tk-ink-3 flex shrink-0">{icon}</span>
        {label}
      </dt>
      <dd className="m-0 flex min-w-0 flex-wrap items-center gap-1.5">{children}</dd>
    </div>
  );
}
const PI = { ...ICON, className: "size-3.5" };

function Brief({ p }: { p: Pt }) {
  return (
    <dl className="@container m-0 flex flex-col gap-1 px-4 py-3">
      <Prop icon={<MessageSquareTextIcon {...PI} />} label="Why they came">
        <Chip>{p.reason}</Chip>
      </Prop>
      <Prop icon={<ShieldAlertIcon {...PI} />} label="Allergies">
        {p.allergies.state === "not_recorded" ? (
          <StatusTag tone="caution">Not recorded. Ask them.</StatusTag>
        ) : p.allergies.state === "listed" ? (
          <AllergyList allergies={p.allergies} />
        ) : (
          <Chip>No known allergies</Chip>
        )}
      </Prop>
      <Prop icon={<ActivityIcon {...PI} />} label="At triage">
        {p.vitals ? (
          <div className="min-w-0 flex-1">
            <VitalRows
              vitals={p.vitals}
              pointsLabel={(n) => `${n} NEWS2 ${n === 1 ? "point" : "points"}`}
            />
          </div>
        ) : (
          <None>No vital signs: came straight from the desk. Take them in the room.</None>
        )}
      </Prop>
      <Prop icon={<HistoryIcon {...PI} />} label="History">
        {p.problems.length ? (
          <ProblemList
            problems={p.problems}
            words={{ active: "Active", resolved: "Resolved" }}
            empty="Nothing recorded"
          />
        ) : (
          <None>Nothing recorded</None>
        )}
      </Prop>
      <Prop icon={<PillIcon {...PI} />} label="Medicines">
        {p.meds.length ? (
          p.meds.map((m) => <Chip key={m.key}>{m.name}</Chip>)
        ) : (
          <None>None recorded</None>
        )}
      </Prop>
      <Prop icon={<CalendarClockIcon {...PI} />} label="Before today">
        <None>No earlier visits at this hospital on Tether</None>
      </Prop>
    </dl>
  );
}

function WithYou({ c, p, onClerk }: { c: Clinic; p: Pt; onClerk: () => void }) {
  const back = c.s.back.includes(p.id);
  return (
    <Card flush>
      <h2 className="sr-only">With you</h2>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <span className="min-w-0 flex-1">
          <Who p={p} />
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Level p={p} />
          <Tag state="live">With you</Tag>
        </span>
      </div>
      <div className="border-tk-line border-t" />
      {back && p.results ? (
        <div className="px-4 pt-3">
          <Banner
            tone="accent"
            title="Back with results"
            action={
              <Button size="s" onClick={() => c.ask({ kind: "record", id: p.id })}>
                See the results
              </Button>
            }
          >
            {p.results.title}, collected {p.results.collected}.
          </Banner>
        </div>
      ) : null}
      <Brief p={p} />
      <ThisVisit c={c} p={p} />
      <div className="border-tk-line bg-tk-sunk flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
        <Button
          icon={<FlaskConicalIcon {...PI} />}
          onClick={() => c.ask({ kind: "order", id: p.id })}
        >
          Order tests
        </Button>
        <Button icon={<PillIcon {...PI} />} onClick={() => c.ask({ kind: "rx", id: p.id })}>
          Prescribe
        </Button>
        <Button
          icon={<ClipboardListIcon {...PI} />}
          onClick={() => c.ask({ kind: "labreq", id: p.id })}
        >
          Request tests
        </Button>
        <Button
          disabledReason={p.orders.some((o) => o.stage < 3) ? undefined : "Order a test first."}
          onClick={() => {
            c.set((d) => {
              d.pts.find((y) => y.id === p.id)!.step = "tests";
              d.back = d.back.filter((y) => y !== p.id);
            });
            c.say(`${first(p.name)} sent for tests · they come back to your line`);
          }}
        >
          Send for tests
        </Button>
        <Button icon={<FileTextIcon {...PI} />} onClick={() => c.ask({ kind: "record", id: p.id })}>
          Record
        </Button>
        <Button
          icon={<StethoscopeIcon {...PI} />}
          tone={c.s.clerkSigned[p.id] ? "secondary" : "primary"}
          onClick={onClerk}
        >
          {c.s.clerkSigned[p.id] ? "Open the clerking" : "Clerk"}
        </Button>
        <Button
          tone={c.s.clerkSigned[p.id] ? "primary" : "secondary"}
          onClick={() => c.ask({ kind: "finish", id: p.id })}
        >
          Finish visit
        </Button>
      </div>
    </Card>
  );
}

function Calling({ c, p }: { c: Clinic; p: Pt }) {
  const n = c.s.calls[p.id] ?? 1;
  return (
    <Block
      title={`Calling to ${CLINIC.room}`}
      aside={
        <span className="flex flex-wrap items-center gap-2">
          <Level p={p} />
          <Tag state="doing">Called</Tag>
        </span>
      }
    >
      <div className="flex flex-col gap-1 px-4 pt-3">
        <Who p={p} />
        <span className="text-ui text-tk-ink-2">
          The desk has been told to bring them. Called just now
          {n > 1 ? ` · called ${n} times` : ""} · text sent · on the waiting-room screen.
        </span>
      </div>
      <div className="flex flex-wrap gap-2 px-4 pt-3">
        <Button
          tone="primary"
          onClick={() => {
            c.set((d) => {
              d.pts.find((x) => x.id === p.id)!.step = "with";
            });
            c.say(`Visit started · ${p.name}`);
          }}
        >
          They&rsquo;re here
        </Button>
        <Button
          onClick={() => {
            c.set((d) => {
              d.calls[p.id] = (d.calls[p.id] ?? 1) + 1;
            });
            c.say("Called again · text sent again");
          }}
        >
          Call again
        </Button>
        <Button
          tone="ghost"
          onClick={() => {
            const twice = (c.s.didnt[p.id] ?? 0) >= 1;
            c.set((d) => {
              const x = d.pts.find((y) => y.id === p.id)!;
              d.didnt[p.id] = (d.didnt[p.id] ?? 0) + 1;
              if (twice) {
                x.step = "done";
                d.outcome[p.id] = "didnt_wait";
              } else x.step = "line";
            });
            c.say(
              twice
                ? `${p.name} did not come twice · visit ended as didn't wait · desk told`
                : `${p.name} moves to the end of their group`,
            );
          }}
        >
          Didn&rsquo;t come
        </Button>
      </div>
      <p className="text-cap text-tk-ink-3 m-0 px-4 pt-3">While {first(p.name)} walks in</p>
      <Brief p={p} />
    </Block>
  );
}

function NoOne({ c }: { c: Clinic }) {
  const next = c.line[0];
  return (
    <Block title="No one with you">
      <div className="flex flex-col items-start gap-2 px-4 py-4">
        {next ? (
          <>
            <Button
              tone="primary"
              size="l"
              disabledReason={c.canCall ? undefined : "Calls are paused."}
              onClick={c.callNext}
            >
              Call next: {next.name}
            </Button>
            <span className="text-ui text-tk-ink-2">
              Or press N. You can also call anyone from the line. The next person is chosen by how
              soon they need to be seen, then by how long they have waited.
            </span>
          </>
        ) : (
          <span className="text-ui text-tk-ink-2">
            The line is empty. New people appear here as triage sends them.
          </span>
        )}
      </div>
    </Block>
  );
}

/* ─── The line ──────────────────────────────────────────────────────────────────────────────────────── */

const SUB: Record<number, string> = {
  1: "resus",
  2: "very urgent",
  3: "urgent",
  4: "by arrival",
  5: "by arrival",
};
function TheLine({ c }: { c: Clinic }) {
  const groups: { key: string; head: string; sub: string; rows: Pt[] }[] = [];
  for (const p of c.line) {
    const back = c.s.back.includes(p.id);
    const key = back ? "back" : p.level ? `l${p.level}` : "none";
    const head = back ? "Back from tests" : p.level ? `Level ${p.level}` : "Not triaged";
    const sub = back ? "results ready" : p.level ? SUB[p.level]! : "came straight to the clinic";
    const g = groups.find((x) => x.key === key);
    if (g) g.rows.push(p);
    else groups.push({ key, head, sub, rows: [p] });
  }
  const busy = !!(c.current || c.calling);
  return (
    <Block
      title="The line"
      aside={
        <span className="flex items-center gap-2">
          <span className={cx("text-cap text-tk-ink-3", NUM)}>{c.line.length} waiting</span>
          <Tag>Staff only</Tag>
        </span>
      }
    >
      {groups.length ? (
        groups.map((g) => (
          <div key={g.key} className="border-tk-line border-b last:border-b-0">
            <p className="text-cap text-tk-ink-2 bg-tk-sunk m-0 px-4 py-1 font-medium">
              {g.head} <span className="text-tk-ink-3 font-normal">· {g.sub}</span>
            </p>
            <ul className="divide-tk-line m-0 list-none divide-y p-0">
              {g.rows.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2">
                  <Avatar name={p.name} size="s" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">{p.name}</span>
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      {p.reason} · waited {p.waited} min
                      {p.level ? "" : " · came straight from the desk"}
                    </span>
                    <span className="flex flex-wrap gap-1.5 pt-0.5 empty:hidden">
                      {c.s.back.includes(p.id) ? <Tag state="live">Results ready</Tag> : null}
                      {(c.s.didnt[p.id] ?? 0) > 0 ? <Tag>Didn&rsquo;t come once</Tag> : null}
                      {p.allergies.state === "not_recorded" ? (
                        <StatusTag tone="caution">Allergies not recorded</StatusTag>
                      ) : null}
                    </span>
                  </span>
                  <Level p={p} />
                  <Button
                    size="s"
                    disabledReason={
                      !c.canCall
                        ? "Calls are paused."
                        : busy
                          ? "Finish with the current person first."
                          : undefined
                    }
                    onClick={() => c.call(p.id)}
                  >
                    Call
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ))
      ) : (
        <Quiet>No one waiting. Triage sends people here.</Quiet>
      )}
      {c.atTests.length ? (
        <div className="border-tk-line border-t">
          <p className="text-cap text-tk-ink-2 bg-tk-sunk m-0 px-4 py-1 font-medium">
            Away for tests
          </p>
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {c.atTests.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2">
                <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">{p.name}</span>
                <Tag state="doing">{STAGES[p.orders[0]?.stage ?? 0]}</Tag>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
        Order: triage level, most urgent first; back from tests before level 4; then by arrival.
        Never shown to patients; their phone only says &ldquo;Please wait to be called&rdquo;.
      </p>
    </Block>
  );
}

/* ─── Status, pace and the session ──────────────────────────────────────────────────────────────────── */

function StatusBar({ c }: { c: Clinic }) {
  const st = c.s.status;
  const seen = c.s.seen.length;
  const setStatus = (kind: Status["kind"]) => {
    c.set((d) => {
      d.status = kind === "break" ? { kind, mins: 10 } : { kind };
      if (kind === "in") d.covered = false;
    });
    c.say(
      kind === "in"
        ? "Back in the room · calls open"
        : kind === "break"
          ? `On a short break until about ${clock(10)} · desk and screen told`
          : "Marked as called away · calls paused · desk told",
    );
  };
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <Fact label="Your status">
          <Segments
            label="Your status"
            value={st.kind}
            onChange={setStatus}
            options={[
              { value: "in", label: "In room" },
              { value: "break", label: "Short break" },
              { value: "away", label: "Called away" },
            ]}
          />
        </Fact>
        {st.kind === "break" ? (
          <Fact label="For how long">
            <Segments
              label="Break length"
              value={String(st.mins) as "10" | "15" | "30"}
              onChange={(v) => {
                const mins = Number(v) as 10 | 15 | 30;
                c.set((d) => {
                  d.status = { kind: "break", mins };
                });
                c.say(`On a short break until about ${clock(mins)} · desk and screen told`);
              }}
              options={[
                { value: "10", label: "10 min" },
                { value: "15", label: "15 min" },
                { value: "30", label: "30 min" },
              ]}
            />
          </Fact>
        ) : null}
        <dl className={cx("m-0 flex flex-wrap gap-x-6 gap-y-2", NUM)}>
          <div className="flex flex-col">
            <dt className="text-cap text-tk-ink-2">Seen</dt>
            <dd className="text-title text-tk-ink m-0 font-semibold">{seen}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-cap text-tk-ink-2">In line</dt>
            <dd className="text-title text-tk-ink m-0 font-semibold">{c.line.length}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-cap text-tk-ink-2">A visit takes</dt>
            <dd className="text-title text-tk-ink m-0 font-semibold">
              about {CLINIC.perVisit} min
            </dd>
          </div>
          <div className="flex flex-col">
            <dt className="text-cap text-tk-ink-2 flex items-center gap-1.5">
              Line ends about <New />
            </dt>
            <dd className="text-title text-tk-ink m-0 font-semibold">
              {c.line.length ? clock(c.line.length * CLINIC.perVisit) : "Now"}
            </dd>
          </div>
        </dl>
        <span className="ml-auto flex flex-wrap gap-2">
          <Button size="s" onClick={() => c.ask({ kind: "late" })}>
            {c.s.late ? `Running ${c.s.late} min late` : "Running late"}
          </Button>
          <Button size="s" tone="ghost" onClick={() => c.ask({ kind: "end" })}>
            End session
          </Button>
        </span>
      </div>
      <span className="text-cap text-tk-ink-3">
        The pace and the end time are for staff only and are a sample; patients are never shown a
        wait.
      </span>
      {st.kind !== "in" ? (
        <Banner
          tone="accent"
          title={st.kind === "break" ? "On a short break" : "Called away"}
          action={
            <span className="flex flex-wrap gap-2">
              {st.kind === "away" && !c.s.covered && c.line.length ? (
                <Button
                  size="s"
                  onClick={() => {
                    c.set((d) => {
                      d.covered = true;
                    });
                    c.say(`${CLINIC.cover} asked to take your line · desk told`);
                  }}
                >
                  Ask {CLINIC.cover} to take the line
                </Button>
              ) : null}
              <Button size="s" tone="primary" onClick={() => setStatus("in")}>
                I&rsquo;m back in the room
              </Button>
            </span>
          }
        >
          {st.kind === "break"
            ? `Back about ${clock(st.mins)}. Calls are paused. The desk and the waiting-room screen say the doctor is on a short break, with no time promised.`
            : c.s.covered
              ? `Calls are paused until you come back. ${CLINIC.cover} has been asked to take your line (new).`
              : 'Calls are paused until you come back. The desk sees "Doctor called away" and can move people to another doctor.'}
        </Banner>
      ) : null}
      {c.s.ended ? (
        <Banner title="Session ended">
          {c.s.moved} {c.s.moved === 1 ? "person was" : "people were"} moved. Reset the desk from
          the Demo menu to run the clinic again.
        </Banner>
      ) : null}
    </Card>
  );
}

/* ─── Pages ─────────────────────────────────────────────────────────────────────────────────────────── */

function LinePage({ c, onClerk }: { c: Clinic; onClerk: () => void }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.closest("input, textarea, select, dialog") || t.isContentEditable)) return;
      if (document.querySelector("dialog[open]")) return;
      c.callNext();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [c]);
  return (
    <>
      <StatusBar c={c} />
      <div className="grid items-start gap-3 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {c.current ? (
          <WithYou c={c} p={c.current} onClerk={onClerk} />
        ) : c.calling ? (
          <Calling c={c} p={c.calling} />
        ) : (
          <NoOne c={c} />
        )}
        <div className="flex min-w-0 flex-col gap-3">
          <TheLine c={c} />
          <ToWard c={c} />
        </div>
      </div>
    </>
  );
}

function TestsPage({ c }: { c: Clinic }) {
  return (
    <div className="grid items-start gap-3 @4xl:grid-cols-2">
      <Block
        title="Away for tests"
        aside={<span className={cx("text-cap text-tk-ink-3", NUM)}>{c.atTests.length}</span>}
      >
        {c.atTests.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {c.atTests.map((p) => {
              const stage = p.orders[0]?.stage ?? 0;
              return (
                <li key={p.id} className="flex flex-col gap-2 px-4 py-2.5">
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-ui text-tk-ink font-medium">{p.name}</span>
                      <span className="text-cap text-tk-ink-2">
                        {p.orders.map((o) => o.what).join(", ") || "No test named"}
                      </span>
                    </span>
                    <Tag state={stage >= 3 ? "done" : "doing"}>{STAGES[stage]}</Tag>
                  </span>
                  <ol className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
                    {STAGES.map((w, i) => (
                      <li
                        key={w}
                        className={cx(
                          "text-cap",
                          i <= stage ? "text-tk-ink font-medium" : "text-tk-ink-3",
                        )}
                      >
                        {i + 1}. {w}
                      </li>
                    ))}
                  </ol>
                  <span>
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() => {
                        c.set((d) => {
                          const x = d.pts.find((y) => y.id === p.id)!;
                          x.step = "line";
                          x.orders = x.orders.map((o) => ({ ...o, stage: 3 }));
                          if (!d.back.includes(p.id)) d.back.push(p.id);
                        });
                        c.say(`${p.name} is back with results`);
                      }}
                    >
                      Sample: the lab releases the result
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Quiet>Nobody is away for tests.</Quiet>
        )}
      </Block>
      <Block
        title="Results to review"
        aside={<span className={cx("text-cap text-tk-ink-3", NUM)}>{c.toReview.length}</span>}
      >
        {c.toReview.length ? (
          <ul className="divide-tk-line m-0 list-none divide-y p-0">
            {c.toReview.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 px-4 py-3">
                <span className="flex flex-wrap items-center gap-3">
                  <span className="text-ui text-tk-ink min-w-0 flex-1 font-medium">{p.name}</span>
                  <Button
                    size="s"
                    onClick={() => {
                      c.set((d) => {
                        d.reviewed[p.id] = clock();
                      });
                      c.say(`Results reviewed · ${p.name}`);
                    }}
                  >
                    Mark reviewed
                  </Button>
                </span>
                <ResultPanel
                  title={p.results!.title}
                  collected={p.results!.collected}
                  results={p.results!.rows}
                  flagged={(n) => `${n} flagged`}
                />
              </li>
            ))}
          </ul>
        ) : (
          <Quiet>No results waiting for you.</Quiet>
        )}
      </Block>
    </div>
  );
}

function NotesPage({ c }: { c: Clinic }) {
  const done = c.s.pts.filter((p) => c.s.seen.includes(p.id));
  return (
    <Block
      title={
        <span className="flex flex-wrap items-center gap-2">
          Visits finished today <New />
        </span>
      }
      aside={
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {c.notesOwed.length} without a signed note
        </span>
      }
    >
      {done.length ? (
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {done.map((p) => {
            const out = c.s.outcome[p.id];
            return (
              <li key={p.id} className="flex flex-col gap-2 px-4 py-3">
                <span className="flex flex-wrap items-center gap-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">{p.name}</span>
                    <span className="text-cap text-tk-ink-2">
                      {out && out !== "didnt_wait" ? OUT[out][0] : "Did not wait"}
                      {c.s.follow[p.id] ? ` · follow-up ${c.s.follow[p.id]!.dayLine}` : ""}
                    </span>
                  </span>
                  {p.signed ? (
                    <Tag state="done">Signed {p.signed}</Tag>
                  ) : (
                    <Tag>Note not signed</Tag>
                  )}
                </span>
                {p.signed ? (
                  <p className="text-ui text-tk-ink m-0 max-w-[70ch] whitespace-pre-wrap">
                    {p.note}
                  </p>
                ) : (
                  <>
                    <Textarea
                      aria-label={`Note for ${p.name}`}
                      rows={3}
                      value={p.note}
                      onChange={(e) =>
                        c.set((d) => {
                          d.pts.find((x) => x.id === p.id)!.note = e.target.value;
                        })
                      }
                    />
                    <span className="flex justify-end">
                      <Button
                        size="s"
                        tone="primary"
                        disabledReason={p.note.trim() ? undefined : "Write the note first."}
                        onClick={() => {
                          c.set((d) => {
                            d.pts.find((x) => x.id === p.id)!.signed = `${clock()} by you`;
                          });
                          c.say(`Note signed · ${p.name}`);
                        }}
                      >
                        Sign note
                      </Button>
                    </span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Quiet>
          No visits finished yet. Each finished visit lands here until its note is signed, so none
          is left for the end of the day.
        </Quiet>
      )}
    </Block>
  );
}

function ScreenPage({ c }: { c: Clinic }) {
  const st = c.s.status;
  const word =
    st.kind === "break"
      ? "The doctor is on a short break"
      : st.kind === "away"
        ? "The doctor has been called away"
        : c.s.late
          ? "The clinic is running late"
          : null;
  return (
    <Block title="Waiting-room screen" aside={<Tag>What patients see</Tag>}>
      <div className="flex flex-col gap-3 px-4 py-4">
        <div className="bg-tk-sunk rounded-card flex flex-col gap-4 p-5">
          <span className="text-cap text-tk-ink-2">
            {CLINIC.name} · {CLINIC.room}
          </span>
          {c.calling ? (
            <div className="flex flex-col gap-1">
              <span className="text-ui text-tk-ink-2">Now calling</span>
              <span className="font-tk-mono text-fig text-tk-ink font-semibold tracking-widest">
                {c.calling.code ?? "Ask at the desk"}
              </span>
              <span className="text-body text-tk-ink">Please go to {CLINIC.room}</span>
            </div>
          ) : (
            <span className="text-title text-tk-ink font-semibold">Please wait to be called</span>
          )}
          {word ? (
            <span className="text-body text-tk-ink-2">{word}. No time is promised.</span>
          ) : null}
        </div>
        <span className="text-cap text-tk-ink-3">
          The screen gets codes, rooms and call times only: never a name, a phone number, a place in
          the line, a wait or a count.
        </span>
      </div>
    </Block>
  );
}

export function ClinicPage({
  c,
  page,
  onClerk,
}: {
  c: Clinic;
  page: ClinicPageId;
  /** Open the clerking desk for the person with you. */
  onClerk: () => void;
}) {
  return (
    <>
      {page === "line" ? (
        <LinePage c={c} onClerk={onClerk} />
      ) : page === "tests" ? (
        <TestsPage c={c} />
      ) : page === "notes" ? (
        <NotesPage c={c} />
      ) : (
        <ScreenPage c={c} />
      )}
      <ClinicDialogs c={c} />
    </>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────────────────────────────────── */

function FinishDialog({ c, p, preset }: { c: Clinic; p: Pt; preset?: Outcome }) {
  const lines = c.s.rx[p.id] ?? [];
  const [out, setOut] = useState<Outcome | null>(preset ?? (lines.length ? "pharmacy_home" : null));
  const [reason, setReason] = useState("");
  const [urgency, setUrgency] = useState<"now" | "today">("today");
  const [handover, setHandover] = useState("");
  const [when, setWhen] = useState<When>("none");
  const [who, setWho] = useState<"me" | "any">("me");
  const [why, setWhy] = useState(WHYS[0]!);
  const [tests, setTests] = useState<string[]>([]);
  const [sms, setSms] = useState(true);
  const day = when === "none" ? null : followDay(when);
  const save = () => {
    if (!out) return;
    const fu: FollowUp | null =
      when !== "none" && day && out !== "admitted"
        ? {
            when,
            ...day,
            who,
            why,
            tests,
            code: CODES[c.s.seen.length % CODES.length]!,
          }
        : null;
    c.set((d) => {
      const x = d.pts.find((y) => y.id === p.id)!;
      d.back = d.back.filter((y) => y !== p.id);
      if (out === "tests_back") {
        x.step = "tests";
        return;
      }
      x.step = "done";
      d.outcome[p.id] = out;
      if (out === "admitted")
        d.admits.push({
          id: p.id,
          name: p.name,
          who: p.who,
          reason: reason.trim(),
          urgency,
          note: handover.trim(),
          at: clock(),
          state: "asked",
          clerked: false,
          tests: p.orders.length,
          rx: lines.length,
          allergy: allergyWords(p),
        });
      if (!d.seen.includes(p.id)) d.seen.push(p.id);
      if (fu) d.follow[p.id] = fu;
    });
    c.say(
      out === "tests_back"
        ? `${first(p.name)} sent for tests · they come back to your line`
        : out === "admitted"
          ? `Bed asked on ${WARD.name} for ${p.name} · the ward team has been told`
          : `Visit finished · ${p.name}`,
    );
    c.ask(fu && out !== "tests_back" ? { kind: "ticket", id: p.id } : null);
  };
  return (
    <Dialog
      open
      size="wide"
      onClose={() => c.ask(null)}
      title={`Finish ${first(p.name)}'s visit`}
      description={`${p.name} · ${p.who}`}
      actions={
        <>
          <Button onClick={() => c.ask(null)}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={
              !out
                ? "Choose where they go next."
                : out === "tests_back" && !p.orders.some((o) => o.stage < 3)
                  ? "Order a test first."
                  : out === "admitted" && !reason.trim()
                    ? "Write the reason for admission."
                    : undefined
            }
            onClick={save}
          >
            Finish visit
          </Button>
        </>
      }
    >
      <div className="grid gap-5 @2xl:grid-cols-2">
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="text-ui text-tk-ink p-0 pb-1 font-semibold">
            Where do they go now?
          </legend>
          {(Object.keys(OUT) as Outcome[]).map((k) => (
            <label
              key={k}
              className={cx(
                "rounded-ctl flex cursor-pointer items-start gap-2.5 border px-3 py-2",
                out === k ? "border-tk-accent bg-tk-accent-tint" : "border-tk-line-strong",
              )}
            >
              <input
                type="radio"
                name="clinic-outcome"
                id={`clinic-out-${k}`}
                className="accent-tk-accent mt-1"
                checked={out === k}
                onChange={() => setOut(k)}
              />
              <span className="flex flex-col">
                <span className="text-ui text-tk-ink font-medium">{OUT[k][0]}</span>
                <span className="text-cap text-tk-ink-2">{OUT[k][1]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex min-w-0 flex-col gap-4">
          {lines.length ? (
            <span className="text-ui text-tk-ink-2">
              {lines.length} {lines.length === 1 ? "prescription goes" : "prescriptions go"} to
              pharmacy with this visit.
            </span>
          ) : null}
          {out === "admitted" ? (
            <>
              <Fact label={`Admit to ${WARD.name}`}>
                <span className="text-ui text-tk-ink-2">
                  The ward team sees the request at once and gives a bed. Tests and prescriptions
                  from this visit travel with the patient.
                </span>
              </Fact>
              <Fact label="Reason for admission">
                <Textarea
                  aria-label="Reason for admission"
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Fact>
              <Fact label="How soon">
                <Segments
                  label="How soon"
                  value={urgency}
                  onChange={setUrgency}
                  options={[
                    { value: "now", label: "Now" },
                    { value: "today", label: "Today" },
                  ]}
                />
              </Fact>
              <Fact label="For the ward team (optional)">
                <Textarea
                  aria-label="For the ward team"
                  rows={2}
                  value={handover}
                  onChange={(e) => setHandover(e.target.value)}
                />
              </Fact>
            </>
          ) : null}
          {out === "admitted" ? null : (
            <Fact label="Follow-up visit">
              <Segments
                label="Follow-up visit"
                value={when}
                onChange={setWhen}
                options={(Object.keys(WHEN) as When[]).map((k) => ({ value: k, label: WHEN[k] }))}
              />
              {day ? (
                <span className="text-ui text-tk-ink">
                  {day.dayLine} · {CLINIC.name}
                </span>
              ) : null}
            </Fact>
          )}
          {when !== "none" && out !== "admitted" ? (
            <>
              <Fact label="With">
                <Segments
                  label="With"
                  value={who}
                  onChange={setWho}
                  options={[
                    { value: "me", label: "Me" },
                    { value: "any", label: "Any doctor" },
                  ]}
                />
              </Fact>
              <Fact label="Reason for the follow-up">
                <Segments
                  label="Reason for the follow-up"
                  value={why}
                  onChange={setWhy}
                  options={WHYS.map((w) => ({ value: w, label: w }))}
                />
              </Fact>
              <Fact label="Tests to have ready for that visit">
                <ChipGroup
                  label="Tests to have ready for that visit"
                  value={tests}
                  onChange={setTests}
                  options={SAMPLE_TESTS.map((t) => ({ value: t, label: t }))}
                />
                <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-1.5">
                  <New /> Ordered now, taken when they arrive that day, so the result is there when
                  you see them.
                </span>
              </Fact>
              <Checkbox
                id="clinic-sms"
                checked={sms}
                onChange={(e) => setSms(e.target.checked)}
                label="Text the follow-up date and code"
              />
            </>
          ) : null}
        </div>
      </div>
    </Dialog>
  );
}

function RecordDialog({ c, p }: { c: Clinic; p: Pt }) {
  return (
    <Dialog
      open
      size="wide"
      onClose={() => c.ask(null)}
      title={p.name}
      description={`${p.who} · ${p.code ?? "No code on this visit"} · ${p.reason}`}
      actions={<Button onClick={() => c.ask(null)}>Close</Button>}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Level p={p} />
          {p.allergies.state === "not_recorded" ? (
            <StatusTag tone="caution">Allergies not recorded</StatusTag>
          ) : null}
        </div>
        <Brief p={p} />
        <Fact label="Results this visit">
          {p.results ? (
            <ResultPanel
              title={p.results.title}
              collected={p.results.collected}
              results={p.results.rows}
              flagged={(n) => `${n} flagged`}
            />
          ) : (
            <span className="text-ui text-tk-ink-2">No results this visit.</span>
          )}
        </Fact>
        <Fact label="Note">
          {p.signed ? (
            <p className="text-ui text-tk-ink m-0 whitespace-pre-wrap">{p.note}</p>
          ) : (
            <Textarea
              aria-label={`Note for ${p.name}`}
              rows={4}
              value={p.note}
              onChange={(e) =>
                c.set((d) => {
                  d.pts.find((x) => x.id === p.id)!.note = e.target.value;
                })
              }
            />
          )}
        </Fact>
      </div>
    </Dialog>
  );
}

function TicketDialog({ c, p }: { c: Clinic; p: Pt }) {
  const f = c.s.follow[p.id];
  if (!f) return null;
  return (
    <Dialog
      open
      onClose={() => c.ask(null)}
      title="Follow-up booked"
      description="The patient gets this ticket on their phone, or printed at the desk."
      actions={
        <>
          <Button onClick={() => c.say("Sample: nothing is printed")}>Print</Button>
          <Button tone="primary" onClick={() => c.ask(null)}>
            Done
          </Button>
        </>
      }
    >
      <div className="flex justify-center">
        <Ticket
          label={`Follow-up ticket, ${p.name}, ${f.dayLine}`}
          hospitalName="Sample Hospital"
          hospitalInitials="SH"
          kicker="Follow-up · sample"
          fromLabel="Arrive from"
          toLabel="Until"
          weekday={f.weekday}
          day={f.day}
          dayLine={f.dayLine}
          window={CLINIC.hours}
          note="Seen in turn"
          status={<Tag state="todo">Booked</Tag>}
          details={[
            { label: "Clinic", value: CLINIC.name },
            { label: "Seen by", value: f.who === "me" ? c.doctor : "Any doctor" },
            { label: "Visit", value: f.why },
            {
              label: "Tests first",
              value: f.tests.length ? f.tests.join(", ") : "None ordered",
            },
          ]}
          holder={{ label: "Patient", value: p.name, sub: p.who, photo: null }}
          code={f.code}
          codeLabel="Desk code"
          codeHint="The patient reads this code at the desk."
          noCode="No code on this visit"
        />
      </div>
    </Dialog>
  );
}

function LateDialog({ c }: { c: Clinic }) {
  const [mins, setMins] = useState<"15" | "30" | "45" | "60">("30");
  return (
    <Dialog
      open
      onClose={() => c.ask(null)}
      title="Running late"
      description="The desk and the waiting-room screen say the clinic is running late. Patients are not shown a number."
      actions={
        <>
          {c.s.late ? (
            <Button
              tone="ghost"
              onClick={() => {
                c.set((d) => {
                  d.late = null;
                });
                c.say("On time again · desk told");
                c.ask(null);
              }}
            >
              On time again
            </Button>
          ) : null}
          <Button onClick={() => c.ask(null)}>Cancel</Button>
          <Button
            tone="primary"
            onClick={() => {
              c.set((d) => {
                d.late = Number(mins);
              });
              c.say("Desk and screen told · running late");
              c.ask(null);
            }}
          >
            Tell the desk
          </Button>
        </>
      }
    >
      <Fact label="About how late (the desk sees this)">
        <Segments
          label="About how late"
          value={mins}
          onChange={setMins}
          options={[
            { value: "15", label: "15 min" },
            { value: "30", label: "30 min" },
            { value: "45", label: "45 min" },
            { value: "60", label: "1 hour" },
          ]}
        />
      </Fact>
    </Dialog>
  );
}

function EndDialog({ c }: { c: Clinic }) {
  const [to, setTo] = useState<"any" | "day">("any");
  const n = c.line.length;
  return (
    <Dialog
      open
      onClose={() => c.ask(null)}
      title="End this session?"
      description={
        n
          ? `${n} ${n === 1 ? "person is" : "people are"} still in your line. They are not sent home without a plan.`
          : "Nobody is in your line."
      }
      actions={
        <>
          <Button onClick={() => c.ask(null)}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={
              c.current || c.calling ? "Finish with the current person first." : undefined
            }
            onClick={() => {
              c.set((d) => {
                d.moved = d.pts.filter((p) => p.step === "line").length;
                d.pts = d.pts.filter((p) => p.step !== "line");
                d.ended = true;
              });
              c.say(`Session ended · ${n} moved`);
              c.ask(null);
            }}
          >
            End session
          </Button>
        </>
      }
    >
      {n ? (
        <Fact label="Move the people still waiting to">
          <Segments
            label="Move the people still waiting to"
            value={to}
            onChange={setTo}
            options={[
              { value: "any", label: "Another doctor in this clinic" },
              { value: "day", label: "The desk, to rebook" },
            ]}
          />
        </Fact>
      ) : null}
    </Dialog>
  );
}

function ClinicDialogs({ c }: { c: Clinic }) {
  const a = c.dlg;
  if (!a) return null;
  if (a.kind === "late") return <LateDialog c={c} />;
  if (a.kind === "end") return <EndDialog c={c} />;
  const p = c.s.pts.find((x) => x.id === a.id);
  if (!p) return null;
  if (a.kind === "finish") return <FinishDialog key={p.id} c={c} p={p} preset={a.preset} />;
  if (a.kind === "order") return <TestsDialog c={c} p={p} />;
  if (a.kind === "rx") return <RxFor c={c} p={p} />;
  if (a.kind === "labreq")
    return (
      <WardLabRequest
        patient={wardPatient(
          p.name,
          p.who,
          p.code ?? null,
          p.problems
            .filter((x) => x.state === "active")
            .map((x) => ({
              text: x.name,
              from: `problem list${x.since ? `, since ${x.since}` : ""}`,
            })),
        )}
        defaults={{ ward: "Medical outpatients", by: "", contact: "" }}
        onClose={() => c.ask(null)}
        onSent={(o) => c.say(`Lab request ${o.id} sent · ${o.tests.length} tests`)}
      />
    );
  if (a.kind === "ticket") return <TicketDialog c={c} p={p} />;
  return <RecordDialog c={c} p={p} />;
}

/* ─── This visit: tests ordered, prescriptions written ──────────────────────────────────────────────── */

function ThisVisit({ c, p }: { c: Clinic; p: Pt }) {
  const lines = c.s.rx[p.id] ?? [];
  if (!p.orders.length && !lines.length) return null;
  return (
    <div className="border-tk-line grid gap-4 border-t px-4 py-3 @2xl:grid-cols-2">
      <Fact label="Tests this visit">
        {p.orders.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {p.orders.map((o) => (
              <li key={o.key} className="flex flex-wrap items-center gap-2">
                <span className="text-ui text-tk-ink min-w-0 flex-1">
                  {o.what}
                  {o.urgent ? " · urgent" : ""}
                </span>
                <Tag state={o.stage >= 3 ? "done" : "doing"}>{STAGES[o.stage]}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-ui text-tk-ink-2">None ordered</span>
        )}
      </Fact>
      <Fact label="Prescriptions this visit">
        {lines.length ? (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {lines.map((l) => (
              <li key={l.key} className="flex flex-wrap items-start gap-2">
                <span className="text-ui text-tk-ink min-w-0 flex-1">{l.sentence}</span>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    c.set((d) => {
                      d.rx[p.id] = (d.rx[p.id] ?? []).filter((x) => x.key !== l.key);
                    });
                    c.say(`Removed · ${l.drugName}`);
                  }}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-ui text-tk-ink-2">None written</span>
        )}
        {lines.length ? (
          <span className="text-cap text-tk-ink-3">
            They go to pharmacy when the visit is finished.
          </span>
        ) : null}
      </Fact>
    </div>
  );
}

/* ─── Ordering tests: the signed test catalogue, one desk at a time ─────────────────────────────────── */

const TEST_MENU = Object.entries(TEST_NAME)
  .map(([key, name]) => ({ key, name }))
  .sort((a, b) => a.name.localeCompare(b.name));

function TestsDialog({ c, p }: { c: Clinic; p: Pt }) {
  const [desk, setDesk] = useState<"lab" | "imaging">("lab");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [priority, setPriority] = useState<OrderPriority>("routine");
  const [why, setWhy] = useState("");
  const needle = q.trim().toLowerCase();
  const menu = TEST_MENU.filter(
    (t) => testDesk(t.key) === desk && (!needle || t.name.toLowerCase().includes(needle)),
  );
  const shown = menu.slice(0, 18);
  const visible = [
    ...shown,
    ...TEST_MENU.filter((t) => picked.includes(t.key) && !shown.some((x) => x.key === t.key)),
  ];
  const place = () => {
    c.set((d) => {
      const x = d.pts.find((y) => y.id === p.id)!;
      for (const key of picked)
        x.orders.push({
          key: `${key}-${x.orders.length}`,
          what: TEST_NAME[key] ?? key,
          why: why.trim() || undefined,
          urgent: priority !== "routine",
          stage: 0,
        });
    });
    c.say(
      `${picked.length} ${picked.length === 1 ? "test" : "tests"} ordered for ${first(p.name)} · ${ORDER_PRIORITY_WORD[priority].toLowerCase()}`,
    );
    c.ask(null);
  };
  return (
    <Dialog
      open
      size="wide"
      onClose={() => c.ask(null)}
      title={`Order tests for ${first(p.name)}`}
      description={`${p.name} · ${p.who} · ${p.reason}`}
      actions={
        <>
          <Button onClick={() => c.ask(null)}>Cancel</Button>
          <Button
            tone="primary"
            disabledReason={picked.length ? undefined : "Choose a test first."}
            onClick={place}
          >
            Order {picked.length || ""} {picked.length === 1 ? "test" : "tests"}
          </Button>
        </>
      }
    >
      <div className="grid gap-5 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <Segments
            label="Which desk"
            value={desk}
            onChange={setDesk}
            options={[
              { value: "lab", label: DESK_WORD.lab },
              { value: "imaging", label: DESK_WORD.imaging },
            ]}
          />
          <Input
            aria-label="Search the test list"
            placeholder="Search the test list"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {visible.length ? (
            <ChipGroup
              label="Tests"
              value={picked}
              onChange={setPicked}
              options={visible.map((t) => ({ value: t.key, label: t.name }))}
            />
          ) : (
            <span className="text-ui text-tk-ink-2">No test on the list matches.</span>
          )}
          {menu.length > shown.length ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              Showing {shown.length} of {menu.length}. Type to narrow the list.
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Fact label="Priority">
            <Segments
              label="Priority"
              value={priority}
              onChange={setPriority}
              options={ORDER_PRIORITIES.map((k) => ({ value: k, label: ORDER_PRIORITY_WORD[k] }))}
            />
          </Fact>
          <Fact label="What you are looking for (optional)">
            <Textarea
              aria-label="What you are looking for"
              rows={2}
              value={why}
              onChange={(e) => setWhy(e.target.value)}
            />
          </Fact>
          <span className="text-cap text-tk-ink-3">
            The tests come from the hospital&rsquo;s test list. Ordering keeps the patient with you;
            &ldquo;Send for tests&rdquo; holds their place in your line while they are away.
          </span>
        </div>
      </div>
    </Dialog>
  );
}

/* ─── Prescribing: the prescribing tool, given this patient ─────────────────────────────────────────── */

function RxFor({ c, p }: { c: Clinic; p: Pt }) {
  const env = useMemo<RxEnv>(() => {
    const female = /female|^f\b/i.test(p.who);
    return {
      patient: {
        label: p.name,
        born: null,
        ageYears: Number(/\d+/.exec(p.who)?.[0] ?? 0),
        sex: female ? "female" : "male",
        sexWord: female ? "Female" : "Male",
        id: p.code ?? null,
        weight: null,
        weightWhen: null,
        allergies:
          p.allergies.state === "listed"
            ? p.allergies.items.map((a) => ({ substance: a.substance, reaction: a.reaction }))
            : [],
        allergyStatus:
          p.allergies.state === "listed"
            ? "has_allergies"
            : p.allergies.state === "not_recorded"
              ? "unknown"
              : "none_known",
        glucose: null,
        glucoseWhen: null,
      },
      problems: [{ id: "visit", display: p.reason, profile: "", cultures: false }],
      kidneyTestPlanned: false,
      bloodCulture: "none",
    };
  }, [p]);
  const basket = c.s.rx[p.id] ?? [];
  return (
    <RxEnvContext.Provider value={env}>
      <RxDialog
        from={initial("visit", null, "list")}
        basket={basket}
        onClose={() => c.ask(null)}
        onAdd={(line) => {
          c.set((d) => {
            (d.rx[p.id] ??= []).push({
              ...line,
              key: `rx-${(d.rx[p.id] ?? []).length}-${clock()}`,
            });
          });
          c.say(`Prescription written · ${line.drugName}`);
          c.ask(null);
        }}
      />
    </RxEnvContext.Provider>
  );
}

/* ─── Clinic to ward ────────────────────────────────────────────────────────────────────────────────── */

const ADMIT_WORD: Record<Admit["state"], string> = {
  asked: "Bed asked",
  accepted: "Bed ready",
  arrived: "On the ward",
};

/** The clinic's side: who is going up, and where the ward has got to. */
function ToWard({ c }: { c: Clinic }) {
  if (!c.s.admits.length) return null;
  return (
    <Block title={`Going to ${WARD.name}`}>
      <ul className="divide-tk-line m-0 list-none divide-y p-0">
        {c.s.admits.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui text-tk-ink font-medium">{a.name}</span>
              <span className={cx("text-cap text-tk-ink-2", NUM)}>
                {a.state === "asked"
                  ? `Asked ${a.at} · waiting for the ward to give a bed`
                  : a.state === "accepted"
                    ? `Bed ${a.bed} is ready · send them up`
                    : `In bed ${a.bed}`}
              </span>
            </span>
            <Tag state={a.state === "arrived" ? "done" : a.state === "accepted" ? "live" : "todo"}>
              {ADMIT_WORD[a.state]}
            </Tag>
            {a.state === "accepted" ? (
              <Button size="s" onClick={() => c.arrived(a.id)}>
                Left for the ward
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </Block>
  );
}

/** The ward's side: who the clinic is sending, with what the clinic already did. */
export function FromClinic({
  c,
  freeBed,
  onBed,
  onChart,
}: {
  c: Clinic;
  freeBed: string | null;
  onBed: (id: string, bed: string) => void;
  onChart: () => void;
}) {
  if (!c.s.admits.length) return null;
  return (
    <Block
      title={`Coming from ${CLINIC.name}`}
      aside={<span className={cx("text-cap text-tk-ink-3", NUM)}>{c.s.admits.length}</span>}
    >
      <ul className="divide-tk-line m-0 list-none divide-y p-0">
        {c.s.admits.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body text-tk-ink font-semibold">{a.name}</span>
              <span className={cx("text-cap text-tk-ink-2", NUM)}>
                {a.who} · asked {a.at} by {c.doctor} · {a.urgency === "now" ? "now" : "today"}
              </span>
              <span className="text-ui text-tk-ink">Reason: {a.reason}</span>
              <span className="text-ui text-tk-ink-2">{a.allergy}</span>
              <span className={cx("text-ui text-tk-ink-2", NUM)}>
                {a.clerked
                  ? "Clerked in the clinic: the note, plan, tests and prescriptions are on the chart."
                  : `From the clinic visit: ${a.tests} ${a.tests === 1 ? "test" : "tests"} ordered, ${a.rx} ${a.rx === 1 ? "prescription" : "prescriptions"} written. Not yet clerked.`}
              </span>
              {a.note ? <span className="text-ui text-tk-ink">For the ward: {a.note}</span> : null}
            </span>
            <span className="flex flex-wrap items-center gap-2">
              <Tag
                state={a.state === "arrived" ? "done" : a.state === "accepted" ? "live" : "todo"}
              >
                {a.state === "asked" ? ADMIT_WORD.asked : `${ADMIT_WORD[a.state]} · ${a.bed}`}
              </Tag>
              {a.state === "asked" ? (
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={freeBed ? undefined : "No bed is free on this ward."}
                  onClick={() => freeBed && onBed(a.id, freeBed)}
                >
                  Give bed {freeBed ?? ""}
                </Button>
              ) : a.state === "accepted" ? (
                <Button size="s" onClick={() => c.arrived(a.id)}>
                  Arrived on the ward
                </Button>
              ) : null}
              {a.clerked ? (
                <Button size="s" onClick={onChart}>
                  Open the chart
                </Button>
              ) : a.state === "arrived" ? (
                <Tag state="todo">Awaiting clerking</Tag>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </Block>
  );
}
