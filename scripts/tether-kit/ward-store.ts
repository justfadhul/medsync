/**
 * The ward desk's in-page state: one object seeded from `ward-data.ts`, one way to change it, and the clinical
 * rules every page reads (score band, order state, plan progress, discharge readiness). Nothing is saved.
 * Stamps use the prototype's fixed pretend time, so an action never moves the clock.
 */
import type {
  AsNeededMed,
  Discharge,
  Doctor,
  DoctorCall,
  DoctorId,
  Encounter,
  Grade,
  Job,
  LabTest,
  LeaveRequest,
  NurseId,
  OnceOnlyMed,
  Patient,
  PatientId,
  PlanOrder,
  RegularMed,
  Review,
  SwapRequest,
  UserKey,
} from "./ward-data";
import type { Health, WorkState } from "@/components/tether-kit";
import { createContext, useContext } from "react";

import {
  DISCHARGES,
  DOCTOR_CALLS,
  DOCTORS,
  ENCOUNTERS,
  GRADE_RANK,
  JOBS,
  LEAVE_REQUESTS,
  LEVEL_LABEL,
  newsBand,
  NOW,
  NURSES,
  patientNews,
  PATIENTS,
  PLAN_BY_PROBLEM,
  REVIEWS,
  ROTA_TEAMS,
  ROUND_WORD,
  RX_WAITING,
  SIGNED_IN_USER,
  SWAP_REQUESTS,
  toHm,
  toMin,
  TREATMENT_CHARTS,
  USERS,
  vitalsDue,
  WARD_ROUND,
} from "./ward-data";

export type Page =
  | "home"
  | "clerk"
  | "round"
  | "schedule"
  | "calls"
  | "results"
  | "jobs"
  | "consults"
  | "rx"
  | "discharge"
  | "handover"
  | "rota"
  | "calendar"
  | "line"
  | "tests"
  | "notes"
  | "screen"
  | "chart";

export const PAGE_TITLE: Record<Page, string> = {
  home: "Ward",
  clerk: "Clerking",
  round: "Ward round",
  schedule: "Schedule",
  calls: "Calls",
  results: "Results",
  jobs: "Jobs",
  consults: "Consults",
  rx: "Prescribing",
  discharge: "Discharge",
  handover: "Handover",
  rota: "Rota",
  calendar: "Calendar",
  line: "Clinic line",
  tests: "Tests and results",
  notes: "Notes to finish",
  screen: "Waiting-room screen",
  chart: "Patient chart",
};

export type ChartTab = "overview" | "plan" | "obs" | "treatment" | "results" | "notes" | "access";

interface Stopped {
  at: string;
  by: DoctorId;
  why?: string;
}
export interface OrderX extends PlanOrder {
  id: string;
  decision?: "keep" | "change" | "stop";
  stopped?: Stopped;
  /** Time it was added today, when it was not on the admission plan. */
  added?: string;
}
export interface ProblemX {
  name: string;
  summary?: string;
  orders: OrderX[];
}
export interface RegularX extends RegularMed {
  /** The time it was prescribed, when that was today: earlier times were never on the chart. */
  startedAt?: string;
  dose?: string;
  course?: string;
  stopped?: Stopped;
}
export interface AsNeededX extends AsNeededMed {
  dose?: string;
  stopped?: Stopped;
}
export interface ChartX {
  regular: RegularX[];
  asNeeded: AsNeededX[];
  onceOnly: OnceOnlyMed[];
}
export interface CallX extends DoctorCall {
  /** What the nurse was told: "coming now", "in 15 minutes". */
  eta?: string;
}
export interface AccessMember {
  id: string;
  name: string;
  role: string;
}
export interface DischargeX extends Discharge {
  /** Typed by the signer when a readiness check was not met. */
  reason?: string;
}

export interface WardState {
  user: UserKey;
  patients: Patient[];
  round: {
    by: DoctorId;
    started: string;
    seen: Partial<Record<PatientId, string>>;
    now: PatientId | null;
  };
  plan: Record<PatientId, ProblemX[]>;
  charts: Record<PatientId, ChartX>;
  rxWaiting: {
    patient: PatientId;
    name: string;
    by: DoctorId;
    at: string;
    countersigned: boolean;
  }[];
  calls: CallX[];
  jobs: Job[];
  consults: Review[];
  discharges: DischargeX[];
  encounters: Record<PatientId, Encounter>;
  handover: {
    watch: Partial<Record<PatientId, string>>;
    ifs: Partial<Record<PatientId, string[]>>;
    ready: PatientId[];
    sent?: string;
    accepted?: string;
  };
  doctors: Record<DoctorId, Doctor>;
  swaps: SwapRequest[];
  leaves: LeaveRequest[];
  /** Calendar events this user asked to join. */
  asked: string[];
  /** Daily review signed today, by patient. */
  reviewed: Partial<Record<PatientId, { at: string; by: DoctorId }>>;
  access: Record<PatientId, { team: boolean; members: AccessMember[] }>;
  /** Allergies as the chart bar shows them, where they differ from "none known" (a clerked admission). */
  allergies: Partial<
    Record<
      PatientId,
      { state: "listed"; items: string[] } | { state: "not_recorded"; words: string }
    >
  >;
  /** The new admission's clerking: when it was signed, where the patient went and what was filed where. */
  /** Free beds promised to someone on their way up from the clinic. */
  bedsHeld: string[];
  clerking: {
    /** Whose clerking was filed here, when a host desk named them. */
    who?: string;
    signed?: string;
    bed?: string;
    /** Signed with another disposition: nothing joins this ward. */
    elsewhere?: string;
    filed?: { area: string; words: string; tab?: ChartTab; page?: Page }[];
  };
  seq: number;
}

export function seed(user: UserKey = SIGNED_IN_USER as UserKey): WardState {
  const plan = {} as Record<PatientId, ProblemX[]>;
  const access = {} as WardState["access"];
  for (const p of PATIENTS) {
    plan[p.id] = PLAN_BY_PROBLEM[p.id].map((pr, i) => ({
      ...pr,
      orders: pr.orders.map((o, j) => ({ ...o, id: `${p.id}-${i}-${j}` })),
    }));
    access[p.id] = {
      team: true,
      members: [
        { id: `n-${p.nurse}`, name: NURSES[p.nurse].name, role: "edit" },
        { id: "d-X1", name: DOCTORS.X1.name, role: "edit" },
      ],
    };
  }
  return {
    user,
    patients: structuredClone(PATIENTS),
    round: structuredClone(WARD_ROUND),
    plan,
    charts: structuredClone(TREATMENT_CHARTS),
    rxWaiting: structuredClone(RX_WAITING),
    calls: structuredClone(DOCTOR_CALLS),
    jobs: structuredClone(JOBS),
    consults: structuredClone(REVIEWS),
    discharges: structuredClone(DISCHARGES),
    encounters: structuredClone(ENCOUNTERS),
    handover: { watch: {}, ifs: {}, ready: [] },
    doctors: structuredClone(DOCTORS),
    swaps: structuredClone(SWAP_REQUESTS),
    leaves: structuredClone(LEAVE_REQUESTS),
    asked: [],
    reviewed: {},
    access,
    allergies: {},
    bedsHeld: [],
    clerking: {},
    seq: 1,
  };
}

/* ─── Names ─────────────────────────────────────────────────────────────────────────────────────────── */

export const shortDr = (id: DoctorId): string => `Dr ${DOCTORS[id].name.split(" ").pop()}`;
export const nurseFirst = (id: NurseId): string => NURSES[id].name.split(" ")[0]!;
export const firstName = (p: Pick<Patient, "name">): string => p.name.split(" ")[0]!;
/** Who a call came from, the way the ward says it: a nurse by first name, a doctor by surname. */
export const callFrom = (c: DoctorCall): string =>
  c.fromDoctor ? shortDr(c.from as DoctorId) : nurseFirst(c.from as NurseId);
export const waited = (c: DoctorCall): number => Math.max(0, NOW.clockMin - c.atMin);

/* ─── Rules ─────────────────────────────────────────────────────────────────────────────────────────── */

export const TONE: Record<"high" | "mid" | "low", Health> = {
  high: "critical",
  mid: "caution",
  low: "ok",
};
export function scoreOf(p: Pick<Patient, "vitals">) {
  const n = patientNews(p);
  const band = newsBand(n.score, n.single3);
  // No set on the ward yet (a new admission): not a score of 0.
  if (!p.vitals.length)
    return { score: n.score, band, tone: "info" as Health, word: "Not scored", none: true };
  return { score: n.score, band, tone: TONE[band], word: LEVEL_LABEL[band], none: false };
}
export const sickest = (s: WardState): Patient[] =>
  [...s.patients].sort((a, b) => scoreOf(b).score - scoreOf(a).score);
export const patientOf = (s: WardState, id: PatientId): Patient =>
  s.patients.find((p) => p.id === id)!;
export function vitalsNext(p: Patient): { words: string; overdue: boolean } {
  if (!p.vitals.length) return { words: "now: none taken on the ward yet", overdue: true };
  const d = vitalsDue(p, NOW.clockMin);
  return {
    words: d.overdue ? `overdue since ${toHm(d.dueMin)}` : toHm(d.dueMin),
    overdue: d.overdue,
  };
}
export function roundState(s: WardState, id: PatientId): "seen" | "now" | "todo" {
  return s.round.seen[id] ? "seen" : s.round.now === id ? "now" : "todo";
}
export function roundWords(s: WardState, id: PatientId): string {
  const k = roundState(s, id);
  return k === "seen" ? `${ROUND_WORD.seen} ${s.round.seen[id]}` : ROUND_WORD[k];
}

export interface OrderTag {
  words: string;
  state: WorkState;
  /** Counts towards "plan done": finished or running as ordered. */
  counts: boolean;
}
/** The state word beside an order (SPEC §12). */
export function orderTag(p: Patient, o: OrderX): OrderTag {
  if (o.stopped) return { words: `Stopped ${o.stopped.at}`, state: "done", counts: false };
  if (o.status)
    return { words: o.status, state: "done", counts: /^done|given|ongoing/i.test(o.status) };
  if (o.kind === "obs" && !p.vitals.length)
    return { words: "None taken yet", state: "todo", counts: false };
  if (o.kind === "obs") {
    const late = vitalsDue(p, NOW.clockMin).overdue;
    return late
      ? { words: "Late", state: "doing", counts: false }
      : { words: `Done ${toHm(p.lastVitalsMin)}`, state: "done", counts: true };
  }
  if (o.kind === "med") {
    const dose = p.dueMeds.find((d) => d.name === o.med);
    if (!dose) return { words: "Not this shift", state: "todo", counts: false };
    if (dose.status === "given" || dose.status === "cosigned")
      return { words: `Given ${dose.time}`, state: "done", counts: true };
    if (dose.status === "withheld" || dose.status === "refused")
      return { words: "Not given", state: "doing", counts: false };
    return toMin(dose.time) < NOW.clockMin
      ? { words: `Late · ${dose.time}`, state: "doing", counts: false }
      : { words: `Due ${dose.time}`, state: "todo", counts: false };
  }
  if (o.kind === "o2" || o.kind === "fluid" || o.kind === "test")
    return { words: "Ongoing", state: "live", counts: true };
  return { words: "To do", state: "todo", counts: false };
}
export function planProgress(
  s: WardState,
  p: Patient,
): { done: number; total: number; pct: number } {
  const orders = s.plan[p.id].flatMap((x) => x.orders).filter((o) => !o.stopped);
  const done = orders.filter((o) => orderTag(p, o).counts).length;
  const total =
    orders.length + p.labs.filter((l) => l.state === "take" || l.state === "taken").length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 100 };
}

export const unseenLabs = (p: Patient): LabTest[] =>
  p.labs.filter((l) => l.state === "back" && l.abnormal && !l.seen);
export const pendingLabs = (p: Patient): LabTest[] => p.labs.filter((l) => l.state !== "back");
export const openCalls = (s: WardState, to?: DoctorId): CallX[] =>
  s.calls.filter((c) => c.state !== "done" && (!to || c.to === to));
export const dischargeOf = (s: WardState, id: PatientId): DischargeX | undefined =>
  s.discharges.find((d) => d.patient === id);

export interface Check {
  ok: boolean;
  words: string;
}
/** The five discharge readiness checks, in the order the desk shows them. */
export function readiness(s: WardState, p: Patient): Check[] {
  const n = scoreOf(p).score;
  return [
    { ok: n < 5, words: n < 5 ? `score ${n}` : `score ${n}, 5 or more` },
    { ok: !unseenLabs(p).length, words: "abnormal results seen" },
    { ok: !s.jobs.some((j) => j.patient === p.id && !j.done), words: "no open jobs" },
    { ok: !s.calls.some((c) => c.patient === p.id && c.state !== "done"), words: "no open calls" },
    {
      ok: !s.rxWaiting.some((r) => r.patient === p.id && !r.countersigned),
      words: "prescriptions countersigned",
    },
  ];
}

/** First doctor on call tonight, searching grades sho, mo, intern, cons, hod. */
export function onCall(s: WardState): Doctor {
  const order: Grade[] = ["sho", "mo", "intern", "cons", "hod"];
  const all = Object.values(s.doctors);
  for (const g of order) {
    const d = all.find((x) => x.grade === g && x.week[0] === "OC");
    if (d) return d;
  }
  return all[0]!;
}
/** Seniors a doctor can call up: a higher grade, not off today; the head only for consultants. */
export function seniorsAbove(s: WardState, me: Doctor): Doctor[] {
  return Object.values(s.doctors).filter(
    (d) =>
      GRADE_RANK[d.grade] > GRADE_RANK[me.grade] &&
      d.week[0] !== "Off" &&
      d.week[0] !== "Leave" &&
      (d.grade !== "hod" || me.grade === "cons"),
  );
}
export const userDoctor = (s: WardState): Doctor =>
  s.doctors[USERS.find((u) => u.key === s.user)!.doctor];

/* ─── The desk ──────────────────────────────────────────────────────────────────────────────────────── */

export type Ask =
  | { kind: "rx"; pid: PatientId; replace?: string; problem?: number }
  | { kind: "order"; pid: PatientId; problem?: number }
  | { kind: "seen"; pid: PatientId; lab: string }
  | { kind: "advice"; call: string }
  | { kind: "callup"; pid: PatientId; call?: string }
  | { kind: "discharge"; pid: PatientId }
  | { kind: "review"; pid: PatientId };

export interface Desk {
  s: WardState;
  /** Change the state: the function gets a private copy to edit in place. */
  mut: (fn: (draft: WardState) => void) => void;
  me: Doctor;
  /** Consultant or senior house officer: can countersign, sign discharges and take others' calls. */
  senior: boolean;
  hod: boolean;
  intern: boolean;
  /** The pretend time every stamp uses. */
  now: string;
  say: (text: string) => void;
  page: Page;
  go: (page: Page) => void;
  chart: { pid: PatientId; tab: ChartTab } | null;
  openChart: (pid: PatientId, tab?: ChartTab) => void;
  /** Open one of the desk-wide dialogs. */
  ask: (a: Ask) => void;
  /* Actions more than one page uses. */
  answerCall: (id: string, eta: string) => void;
  finishCall: (id: string) => void;
  toggleJob: (id: string) => void;
  addJob: (pid: PatientId, text: string, who?: DoctorId) => DoctorId;
  addNote: (pid: PatientId, kind: string, text: string) => void;
  countersign: (pid: PatientId, name: string) => void;
}

export const DeskContext = createContext<Desk | null>(null);
export function useDesk(): Desk {
  const d = useContext(DeskContext);
  if (!d) throw new Error("useDesk outside the ward desk");
  return d;
}

/* Draft-level edits, for use inside `mut`. */
export function draftNote(d: WardState, pid: PatientId, by: DoctorId, kind: string, text: string) {
  patientOf(d, pid).notes.push({ at: `${NOW.dayKey} ${NOW.time}`, by, kind, text });
}
/** Add a sample for the nurse to take. `inMin` is minutes from now. */
export function draftLab(
  d: WardState,
  pid: PatientId,
  test: string,
  tube: string,
  problem: number,
  inMin: number,
  why?: string,
) {
  d.seq += 1;
  patientOf(d, pid).labs.push({
    id: `new-${d.seq}`,
    test,
    tube,
    problem,
    state: "take",
    due: toHm(NOW.clockMin + inMin),
    why,
  });
}
/** Stop a medicine everywhere it shows: the treatment chart, the due list and the plan line. */
export function draftStopMed(
  d: WardState,
  pid: PatientId,
  name: string,
  by: DoctorId,
  why: string,
) {
  const stop = { at: NOW.time, by, why };
  const c = d.charts[pid];
  for (const m of [...c.regular, ...c.asNeeded])
    if (m.name === name && !m.stopped) m.stopped = stop;
  const p = patientOf(d, pid);
  p.dueMeds = p.dueMeds.filter((m) => m.name !== name || m.status !== "due");
  for (const pr of d.plan[pid])
    for (const o of pr.orders)
      if (o.kind === "med" && o.med === name && !o.stopped) {
        o.stopped = stop;
        o.decision = "stop";
      }
}

/** The lead of a doctor's rota team: the person who approves that team's swaps and leave. */
export function teamLead(d: Doctor): DoctorId {
  const id = d.grade === "hod" ? "cons" : d.grade;
  return ROTA_TEAMS.find((t) => t.id === id)!.lead;
}
/** Rota items waiting for this doctor: swaps to accept, and swaps or leave to approve as a team lead. */
export function rotaNeedsMe(s: WardState, me: Doctor): number {
  const swaps = s.swaps.filter(
    (q) =>
      (q.state === "colleague" && q.to === me.id) ||
      (q.state === "hod" && teamLead(s.doctors[q.from]) === me.id),
  ).length;
  const leave = s.leaves.filter(
    (l) => l.state === "pending" && teamLead(s.doctors[l.from]) === me.id && l.from !== me.id,
  ).length;
  return swaps + leave;
}
