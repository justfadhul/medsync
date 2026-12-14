/**
 * Equipment, beyond the register row: who is authorised on each instrument, GeneXpert modules, decontamination
 * before service, spares, the LIS link, earlier faults (for MTBF and MTTR), power events and the room log; and the
 * two release gates an instrument adds (its holds, and whether the person releasing is authorised on it).
 *
 * Runtime imports stay out of `lab-data.ts` (it imports this file for `gates()`), so only types come from it.
 * Rules here are the lab's own, from ISO 15189:2022 6.2.3 (authorisation) and 6.4 (equipment); the GeneXpert module
 * calibration interval is Cepheid's (Xpert Calibration Kit package insert 301-1520 Rev C).
 */
import type { Equipment, LabState, PmTask, Spec, Test } from "./lab-data";

/* ─── Types ──────────────────────────────────────────────────────────────────────────────────────── */

/** Authorisation state: the person's standing on this instrument (workflow, shown with the neutral tag). */
export type UserState = "authorised" | "training" | "lapsed" | "withdrawn";
export interface EqUser {
  name: string;
  role: string;
  /** Date the training was completed (or started, while in training). */
  trained: string;
  trainedBy: string;
  /** Date authorised by the lead after the competency check; none while in training. */
  authorised?: string;
  by?: string;
  /** Competency review due (ISO 15189 6.2.4): the lab's own interval. */
  review: string;
  state: UserState;
  note?: string;
}
/** One GeneXpert module: calibrated and tracked on its own. */
export interface EqModule {
  id: string;
  serial: string;
  state: "in_use" | "failed" | "disabled";
  /** Tests run since its last calibration. */
  tests: number;
  calAt: string;
  calDue: string;
  calDueIn: number;
  note?: string;
}
export interface EqDecon {
  at: string;
  /** Before what: service, repair, moving, retiring. */
  why: string;
  how: string;
  by: string;
  /** The engineer or supplier who took it, and the form they signed. */
  handedTo?: string;
  form?: string;
}
export interface EqSpare {
  part: string;
  no: string;
  qty: number;
  /** The lab's own minimum to keep (sample). */
  min: number;
  where: string;
}
export type LisState = "connected" | "manual" | "not_needed";
export interface EqLis {
  state: LisState;
  via?: string;
  last?: string;
  note?: string;
}
/** An earlier fault, before this month: kept for MTBF and MTTR over the last 12 months. */
export interface EqPast {
  at: string;
  what: string;
  mins: number;
}
export interface EqMore {
  supplier?: string;
  installed?: string;
  users: EqUser[];
  modules?: EqModule[];
  decon: EqDecon[];
  spares: EqSpare[];
  lis: EqLis;
  past: EqPast[];
  /** Desk tests that run on it beyond its analyser link (a microscope, a microhaematocrit centrifuge). */
  tests?: string[];
  /** Stock items kept in it (a fridge): its holds reach the tests those items serve. */
  stores?: string[];
  /** Catalogue tests it runs that are not on the desk's bench (shown, not gated). */
  menu?: string[];
  /** Months since it was installed, when that is under 12: the reliability window shrinks to it. */
  months?: number;
}
export type PowerSource = "mains_off" | "generator" | "ups" | "surge" | "mains_back";
export interface PowerEvent {
  id: string;
  /** Days back from today: 0 is today. */
  day: number;
  at: string;
  source: PowerSource;
  /** Minutes it lasted. */
  mins: number;
  /** Equipment ids that were affected. */
  affected: string[];
  effect: string;
  by: string;
}
export interface RoomReading {
  day: number;
  slot: "am" | "pm";
  /** As typed, one decimal. */
  temp: number;
  rh: number;
  by: string;
  action?: string;
}
export interface Room {
  id: string;
  name: string;
  /** The room's temperature band and where it comes from; none set means none is checked. */
  band?: { lo: number; hi: number; source: string };
  /** Relative humidity band; none is set in the sample (no source read). */
  rhBand?: { lo: number; hi: number; source: string };
  readings: RoomReading[];
}
export interface EqExtra {
  more: Record<string, EqMore>;
  power: PowerEvent[];
  rooms: Room[];
}

export const USER_WORD: Record<UserState, string> = {
  authorised: "Authorised",
  training: "In training",
  lapsed: "Review overdue",
  withdrawn: "Withdrawn",
};
export const LIS_WORD: Record<LisState, string> = {
  connected: "Connected",
  manual: "Manual entry",
  not_needed: "No results to send",
};
export const POWER_WORD: Record<PowerSource, string> = {
  mains_off: "Mains failure",
  generator: "On the generator",
  ups: "On the UPS only",
  surge: "Surge or brown-out",
  mains_back: "Back on mains",
};
export const MODULE_WORD = { in_use: "In use", failed: "Failed", disabled: "Disabled" } as const;
/** Cepheid, Xpert Calibration Kit package insert 301-1520 Rev C: every 2,000 tests or 12 months, first reached. */
export const XPERT_CAL = {
  tests: 2000,
  months: 12,
  source: "Cepheid Xpert Calibration Kit insert 301-1520 Rev C",
};

/* ─── Small reads ────────────────────────────────────────────────────────────────────────────────── */

const EMPTY: EqExtra = { more: {}, power: [], rooms: [] };
export const extraOf = (s: LabState): EqExtra => s.eqx ?? EMPTY;
const NONE: EqMore = { users: [], decon: [], spares: [], lis: { state: "not_needed" }, past: [] };
export const moreOf = (s: LabState, id: string): EqMore => extraOf(s).more[id] ?? NONE;

const isLive = (e: Equipment) => e.state === "in_service" || e.state === "down";
const isReading = (x: PmTask) => x.what.startsWith("Temperature reading");
const late = (x: PmTask) => x.dueIn ?? (x.overdue ? -1 : 99);
const daysWord = (n: number) => `${n} day${n === 1 ? "" : "s"} overdue`;

/** The reasons an instrument holds the results of its tests now: overdue PM or calibration, a failed reading. */
export function holdsOf(s: LabState, e: Equipment): string[] {
  if (!isLive(e)) return [];
  const out: string[] = [];
  for (const x of e.schedule)
    if (!isReading(x) && (x.overdue || late(x) < 0))
      out.push(`${x.what}, ${daysWord(Math.max(1, -late(x)))}`);
  if ((e.calDueIn ?? 99) < 0) out.push(`Calibration, ${daysWord(-(e.calDueIn ?? 0))}`);
  const last = e.temps?.at(-1);
  if (last && !last.inBand && e.band)
    out.push(`Temperature ${last.value}, outside ${e.band.lo} to ${e.band.hi} °C`);
  for (const m of moreOf(s, e.id).modules ?? [])
    if (m.state === "in_use" && m.calDueIn < 0) out.push(`Module ${m.id} calibration overdue`);
  return out;
}

/** Live instruments that a test needs: its analyser, or one that lists it, or a fridge that keeps its stock. */
export function instrumentsFor(s: LabState, testId: string, on: string): Equipment[] {
  return s.equipment.filter((e) => {
    if (!isLive(e)) return false;
    if (e.analyser && e.analyser === on) return true;
    const m = moreOf(s, e.id);
    if (m.tests?.includes(testId)) return true;
    return !!m.stores?.some((id) => s.items.find((it) => it.id === id)?.for.includes(testId));
  });
}

/** The desk tests an instrument holds, by id (the reverse of `instrumentsFor`). */
export function heldTests(s: LabState, e: Equipment, tests: readonly Test[]): Test[] {
  return tests.filter((t) => instrumentsFor(s, t.id, t.on).some((x) => x.id === e.id));
}

/** Instruments that need an authorised user: those with a user list. */
export const needsAuth = (s: LabState, e: Equipment) => moreOf(s, e.id).users.length > 0;
export const authorisedOn = (s: LabState, e: Equipment, who: string) =>
  !needsAuth(s, e) || moreOf(s, e.id).users.some((u) => u.name === who && u.state === "authorised");

/** The two gates an instrument adds to "Before release". */
export function equipmentGates(s: LabState, sp: Spec, t: Test, me: string) {
  const list = instrumentsFor(s, t.id, t.on);
  const holds = list.flatMap((e) => holdsOf(s, e).map((r) => `${e.name}: ${r}`));
  const needs = list.filter((e) => needsAuth(s, e));
  const not = needs.filter((e) => !authorisedOn(s, e, me));
  const names = (l: Equipment[]) => l.map((e) => e.name).join(", ");
  return [
    {
      id: "equipment",
      label: "Equipment",
      ok: !holds.length || !!sp.eqOverride,
      word: sp.eqOverride
        ? `Overridden by ${sp.eqOverride.by}: ${sp.eqOverride.why}`
        : holds.length
          ? `Held: ${holds.join("; ")}`
          : list.length
            ? `${names(list)}: maintenance, calibration and temperature in date`
            : "No instrument on the register for this test",
    },
    {
      id: "authorised",
      label: "Authorised",
      ok: !not.length,
      word: not.length
        ? `${me} is not authorised on ${names(not)}: an authorised user releases`
        : needs.length
          ? `${me} is authorised on ${names(needs)}`
          : "No instrument authorisation needed",
    },
  ];
}

/** Why `me` may not run this test now (for loading), or nothing. */
export function cannotRun(s: LabState, t: Test, me: string): string | undefined {
  const not = instrumentsFor(s, t.id, t.on).find((e) => !authorisedOn(s, e, me));
  return not ? `${me} is not authorised on ${not.name}` : undefined;
}

/* ─── Reliability over the last 12 months ────────────────────────────────────────────────────────── */

const YEAR_MINS = 365 * 24 * 60;
/**
 * Over the window (12 months, or since installation): failures = faults; downtime = their minutes (an open fault to
 * now). Uptime = (window − downtime) ÷ window; MTBF = (window − downtime) ÷ failures; MTTR = downtime ÷ failures.
 */
export function reliabilityOf(s: LabState, e: Equipment) {
  const m = moreOf(s, e.id);
  const window = m.months ? Math.round((m.months / 12) * YEAR_MINS) : YEAR_MINS;
  const faults = [
    ...(e.faults ?? []).map((f) => ({ at: f.at, what: f.what, mins: f.mins })),
    ...m.past,
  ];
  const down = faults.reduce((n, f) => n + f.mins, 0);
  const n = faults.length;
  const up = Math.max(0, window - down);
  return {
    window,
    failures: n,
    down,
    uptime: Math.floor((up / window) * 1000) / 10,
    /** Hours, or null with no failure in the window (not infinite: "no failure"). */
    mtbf: n ? up / n / 60 : null,
    /** Hours. */
    mttr: n ? down / n / 60 : null,
    faults,
  };
}
