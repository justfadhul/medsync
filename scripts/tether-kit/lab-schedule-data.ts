/**
 * The lab's schedule: the staff rota (shifts, bench assignments, leave, training and swaps) and the lab calendar
 * (every scheduled job the desk already holds, read from its own data, never retyped).
 *
 * Rules come from the desk itself: a person can be put on a bench only when they are authorised on the instruments
 * the bench needs (Equipment, authorised users; ISO 15189:2022 6.2.3) and hold an in-date competency record
 * (Quality, staff competency; 6.2.4). Shift times, the benches each shift must cover, the hub rider's days and the
 * weekly stock count day are the lab's own sample setting, not a rule. The rota and its people are invented.
 */
import type { LabState, Page } from "./lab-data";

import { lastRun, NOW, qcStatus, STAFF, test } from "./lab-data";
import { moreOf, USER_WORD } from "./lab-equipment-data";
import {
  dateWord,
  daysBetween,
  dueOf,
  TODAY as HMIS_TODAY,
  monthWord,
  PERIODS,
  WEEKS,
} from "./lab-hmis-data";
import { daysTo, kitState } from "./lab-quality-qm";

/* ─── Days ───────────────────────────────────────────────────────────────────────────────────────── */

/** The rota holds two weeks, Monday 7 to Sunday 20 December; day 4 is today, Friday 11 December. */
export const TODAY_I = 4;
const WEEKDAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const dayWord = (d: number) => `${WEEKDAY[((d % 7) + 7) % 7]} ${7 + d} December`;
export const dayShort = (d: number) => `${WEEKDAY[d % 7]!.slice(0, 3)} ${7 + d}`;
export const weekend = (d: number) => d % 7 >= 5;
export const WEEK_WORD = ["This week, 7 to 13 December", "Next week, 14 to 20 December"] as const;
/** "today", "tomorrow", or the day's name. */
export const relDay = (d: number) =>
  d === TODAY_I ? "Today" : d === TODAY_I + 1 ? "Tomorrow" : dayWord(d);

export const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const NOW_M = mins(NOW.time);

/* ─── Shifts and benches (the lab's own sample setting) ──────────────────────────────────────────── */

export type ShiftKind = "day" | "evening" | "night" | "oncall";
export const SHIFTS: Record<ShiftKind, { word: string; from: string; to: string; short: string }> =
  {
    day: { word: "Day", from: "07:30", to: "17:00", short: "Day" },
    evening: { word: "Evening", from: "17:00", to: "22:00", short: "Eve" },
    night: { word: "Night", from: "22:00", to: "07:30", short: "Night" },
    oncall: { word: "On call", from: "07:30", to: "07:30", short: "On call" },
  };
export const WORK_SHIFTS = ["day", "evening", "night"] as const;
export type WorkShift = (typeof WORK_SHIFTS)[number];
export const SHIFT_NOTE =
  "Shift times and the benches each shift must cover are the lab's own sample setting, not a rule";
export const shiftTime = (k: ShiftKind) =>
  k === "oncall" ? "24 h from 07:30" : `${SHIFTS[k].from} – ${SHIFTS[k].to}`;

export const BENCH_IDS = ["reception", "haem", "chem", "para", "sero", "micro", "tx"] as const;
export type BenchId = (typeof BENCH_IDS)[number];
/** A bench and the instruments its work needs (each checked only if it keeps an authorised-user list). */
export const BENCHES: Record<BenchId, { word: string; short: string; eq: string[] }> = {
  reception: { word: "Reception", short: "Recep", eq: [] },
  haem: { word: "Haematology", short: "Haem", eq: ["eq2"] },
  chem: { word: "Clinical chemistry", short: "Chem", eq: ["eq1"] },
  para: { word: "Parasitology", short: "Para", eq: ["eq5"] },
  sero: { word: "Serology", short: "Sero", eq: [] },
  micro: { word: "Microbiology", short: "Micro", eq: ["eq6", "eqx1"] },
  tx: { word: "Blood transfusion", short: "Transf", eq: [] },
};
/** The benches a shift must cover: every bench on a weekday's day shift, the emergency benches otherwise. */
const OUT_OF_HOURS: BenchId[] = ["reception", "haem", "chem", "para", "tx"];
export const mustCover = (day: number, k: WorkShift): BenchId[] =>
  k === "day" && !weekend(day) ? [...BENCH_IDS] : OUT_OF_HOURS;

/* ─── People ─────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The desk's staff list, then two people who work evenings and nights (invented; they appear only in the rota,
 * the equipment authorisations and the competency list).
 */
export const PEOPLE: { name: string; role: string }[] = [
  ...STAFF.map((p) => ({ name: p.name, role: p.role })),
  { name: "Charles Wandera", role: "Lab technologist" },
  { name: "Fiona Namubiru", role: "Lab technician" },
];
export const roleOf = (who: string) => PEOPLE.find((p) => p.name === who)?.role ?? "";
export const LEAD_NAME = "Moses Tumusiime";

/* ─── State ──────────────────────────────────────────────────────────────────────────────────────── */

export interface RotaShift {
  id: string;
  who: string;
  /** 0 is Monday 7 December. */
  day: number;
  kind: ShiftKind;
  benches: BenchId[];
  /** A start other than the shift's own, when the person opens the lab. */
  from?: string;
}
export type AwayKind = "leave" | "training";
export const AWAY_WORD: Record<AwayKind, string> = { leave: "Leave", training: "Training" };
export interface RotaAway {
  id: string;
  who: string;
  day: number;
  kind: AwayKind;
  /** Part of the day: away from this time. */
  from?: string;
  what: string;
  /** Who approved it. */
  by: string;
}
export type SwapState = "asked" | "approved" | "declined";
export const SWAP_WORD: Record<SwapState, string> = {
  asked: "Waiting for the lead",
  approved: "Approved",
  declined: "Declined",
};
export interface SwapReq {
  id: string;
  by: string;
  /** The asker's shift that the other person takes. */
  mine: string;
  /** The other person's shift that the asker takes; none when the other person only covers. */
  theirs?: string;
  to: string;
  why: string;
  at: string;
  state: SwapState;
  decided?: { by: string; at: string; note?: string };
  /** What each shift was when asked, in words, so the request still reads after it is applied. */
  words: [string, string?];
}
export interface RotaChange {
  id: string;
  /** Days back: 0 is today. */
  ago: number;
  at: string;
  who: string;
  what: string;
}
export interface SchedState {
  seq: number;
  shifts: RotaShift[];
  away: RotaAway[];
  swaps: SwapReq[];
  changes: RotaChange[];
}

export type SchedAsk =
  /** A person's day; from an empty slot, `bench` and `shift` say which slot the new person goes to. */
  | { kind: "sc_shift"; who: string; day: number; bench?: BenchId; shift?: ShiftKind }
  | { kind: "sc_away"; who?: string; day?: number }
  | { kind: "sc_swap"; shift?: string }
  | { kind: "sc_decide"; id: string }
  | { kind: "sc_print"; week: 0 | 1 };

const EMPTY: SchedState = { seq: 0, shifts: [], away: [], swaps: [], changes: [] };
export const schedOf = (s: LabState): SchedState => s.sched ?? EMPTY;

/** Write a change to the rota's own history and to the audit trail. */
export function rotaLog(d: LabState, who: string, action: string, what: string) {
  const sc = d.sched!;
  sc.seq += 1;
  sc.changes.unshift({ id: `rc${sc.seq}`, ago: 0, at: NOW.time, who, what: `${action}: ${what}` });
  d.seq += 1;
  d.audit.unshift({
    id: `au${d.seq}`,
    day: 0,
    at: NOW.time,
    who,
    cat: "Set-up",
    action: `Rota: ${action.toLowerCase()}`,
    details: what,
  });
}

/* ─── Who can work where ─────────────────────────────────────────────────────────────────────────── */

export interface Fit {
  ok: boolean;
  /** Why not, in words; empty when ok. */
  why: string[];
  /** What it rests on, in words. */
  basis: string[];
}
/** Whether a person may be put on a bench: authorised on its instruments, and competency in date. */
export function canWork(s: LabState, who: string, bench: BenchId): Fit {
  const why: string[] = [];
  const basis: string[] = [];
  const c = s.competency.find((x) => x.name === who);
  if (!c) why.push("No competency record (Quality, staff)");
  else if (c.overdue) why.push(`Competency review overdue since ${c.due}`);
  else basis.push(`Competency in date to ${c.due}`);
  for (const id of BENCHES[bench].eq) {
    const e = s.equipment.find((x) => x.id === id);
    if (!e || e.state === "retired") continue;
    const users = moreOf(s, id).users;
    if (!users.length) continue;
    const u = users.find((x) => x.name === who);
    if (u?.state === "authorised") basis.push(`Authorised on ${e.name}`);
    else
      why.push(
        u
          ? `${USER_WORD[u.state]} on ${e.name}${u.state === "training" ? ` (${u.review})` : ""}`
          : `Not authorised on ${e.name}`,
      );
  }
  return { ok: !why.length, why, basis };
}

/* ─── Times and coverage ─────────────────────────────────────────────────────────────────────────── */

export const startOf = (x: RotaShift) => x.from ?? SHIFTS[x.kind].from;
export const endOf = (x: RotaShift) => SHIFTS[x.kind].to;
export const awayOf = (sc: SchedState, who: string, day: number) =>
  sc.away.find((a) => a.who === who && a.day === day);
/** A whole day away (leave or training without a start time). */
export const offAllDay = (sc: SchedState, who: string, day: number) => {
  const a = awayOf(sc, who, day);
  return !!a && !a.from;
};
/** The person's last minute on the bench that day, when part-day leave or training cuts it. */
export const cutAt = (sc: SchedState, x: RotaShift) => {
  const a = awayOf(sc, x.who, x.day);
  return a?.from && x.kind !== "night" ? a.from : undefined;
};
/** Is this shift on the bench at minute `m` of day `day` (a night runs past midnight into the next day)? */
export function covers(sc: SchedState, x: RotaShift, day: number, m: number) {
  if (x.kind === "oncall" || offAllDay(sc, x.who, x.day)) return false;
  const from = mins(startOf(x));
  const cut = cutAt(sc, x);
  const to = cut ? mins(cut) : mins(endOf(x));
  if (x.kind === "night")
    return (x.day === day && m >= from) || (x.day === day - 1 && m < mins(endOf(x)));
  return x.day === day && m >= from && m < to;
}
export const shiftsOn = (sc: SchedState, day: number) => sc.shifts.filter((x) => x.day === day);
export const shiftOf = (sc: SchedState, who: string, day: number) =>
  sc.shifts.filter((x) => x.who === who && x.day === day);

export type GapKind = "bench" | "single" | "oncall" | "empty" | "part";
export interface Gap {
  key: string;
  day: number;
  shift: ShiftKind;
  kind: GapKind;
  text: string;
  bench?: BenchId;
  /** From this time to the shift's end (part-day leave or training). */
  from?: string;
}
/** The grid's short word for a problem. */
export const GAP_SHORT: Record<GapKind, string> = {
  bench: "No one authorised",
  single: "Lone night",
  oncall: "No on-call",
  empty: "Shift empty",
  part: "Part uncovered",
};
export const GAP_WORD: Record<GapKind, string> = {
  bench: "No authorised person",
  single: "Single person on nights",
  oncall: "No on-call",
  empty: "Shift empty",
  part: "Uncovered part of the shift",
};

/** The coverage problems of one day: benches with no authorised person, an empty or lone night, no on-call. */
export function gapsOn(s: LabState, day: number): Gap[] {
  const sc = schedOf(s);
  const out: Gap[] = [];
  for (const k of WORK_SHIFTS) {
    const on = shiftsOn(sc, day).filter((x) => x.kind === k && !offAllDay(sc, x.who, day));
    if (!on.length) {
      out.push({
        key: `${day}:${k}:empty`,
        day,
        shift: k,
        kind: "empty",
        text: `No one on the ${SHIFTS[k].word.toLowerCase()} shift`,
      });
      continue;
    }
    for (const b of mustCover(day, k)) {
      const fit = on.filter((x) => x.benches.includes(b) && canWork(s, x.who, b).ok);
      if (!fit.length)
        out.push({
          key: `${day}:${k}:${b}`,
          day,
          shift: k,
          kind: "bench",
          bench: b,
          text: `No authorised person on ${BENCHES[b].word}`,
        });
      else if (fit.every((x) => cutAt(sc, x))) {
        const last = fit
          .map((x) => cutAt(sc, x)!)
          .sort()
          .at(-1)!;
        const why = fit
          .map((x) => `${x.who}, ${AWAY_WORD[awayOf(sc, x.who, day)!.kind].toLowerCase()}`)
          .join("; ");
        out.push({
          key: `${day}:${k}:${b}:part`,
          day,
          shift: k,
          kind: "part",
          bench: b,
          from: last,
          text: `${BENCHES[b].word} not covered from ${last} (${why})`,
        });
      }
    }
    if (k === "night" && on.length === 1)
      out.push({
        key: `${day}:night:single`,
        day,
        shift: k,
        kind: "single",
        text: `${on[0]!.who} alone, ${SHIFTS.night.from} – ${SHIFTS.night.to}`,
      });
  }
  if (!shiftsOn(sc, day).some((x) => x.kind === "oncall" && !offAllDay(sc, x.who, day)))
    out.push({
      key: `${day}:oncall`,
      day,
      shift: "oncall",
      kind: "oncall",
      text: "No one holds the on-call phone",
    });
  return out;
}
/** A gap that is still ahead: a later day, or today with the shift (or its uncovered part) not yet over. */
export function ahead(g: Gap) {
  if (g.day > TODAY_I) return true;
  if (g.day < TODAY_I) return false;
  if (g.shift === "oncall" || g.shift === "night" || g.shift === "evening") return true;
  return NOW_M < mins(SHIFTS.day.to);
}
export const gapsAhead = (s: LabState, days = 3) =>
  Array.from({ length: days }, (_, i) => gapsOn(s, TODAY_I + i))
    .flat()
    .filter(ahead);
/** The rota week's remaining days (today to Sunday). */
export const REST_OF_WEEK = 7 - TODAY_I;

/** Who is on the bench at `m` on `day`, first on the given bench. */
export function onBench(s: LabState, day: number, m: number, bench?: BenchId) {
  const sc = schedOf(s);
  const on = sc.shifts.filter((x) => covers(sc, x, day, m));
  return bench ? on.filter((x) => x.benches.includes(bench)) : on;
}

/** Who is on now (the footer's "On shift" and Today's list read this). */
export function onNow(s: LabState): { name: string; role: string; shift: string }[] {
  const sc = schedOf(s);
  const at = sc.shifts.filter((x) => covers(sc, x, TODAY_I, NOW_M));
  const oc = sc.shifts.filter(
    (x) => x.kind === "oncall" && x.day === TODAY_I && !offAllDay(sc, x.who, TODAY_I),
  );
  const rows = [
    ...at.map((x) => ({
      name: x.who,
      role: roleOf(x.who),
      shift: `until ${cutAt(sc, x) ?? endOf(x)}`,
    })),
    ...oc
      .filter((x) => !at.some((y) => y.who === x.who))
      .map((x) => ({ name: x.who, role: roleOf(x.who), shift: "on call, 24 h" })),
  ];
  const rank = (n: string) => PEOPLE.findIndex((p) => p.name === n);
  return rows.sort((a, b) => rank(a.name) - rank(b.name));
}

/* ─── The week grid (bench by shift by day, as the pharmacy roster lays out place by shift by day) ─── */

/** The days of a rota week: 0 for this week, 7 for next. */
export const weekDays = (first: number) => Array.from({ length: 7 }, (_, i) => first + i);
/** The working shift at minute `m` of a day. */
export const shiftAt = (m: number): WorkShift =>
  m >= mins(SHIFTS.day.from) && m < mins(SHIFTS.day.to)
    ? "day"
    : m >= mins(SHIFTS.evening.from) && m < mins(SHIFTS.evening.to)
      ? "evening"
      : "night";
/** Who is rostered on a bench for one working shift of one day. */
export const onSlot = (sc: SchedState, day: number, k: WorkShift, bench: BenchId) =>
  sc.shifts.filter((x) => x.day === day && x.kind === k && x.benches.includes(bench));
/** The shift rows a bench shows for a week: the shifts it must cover on some day, and any it is worked on. */
export const benchRows = (sc: SchedState, bench: BenchId, first: number) =>
  WORK_SHIFTS.filter((k) =>
    weekDays(first).some(
      (d) => mustCover(d, k).includes(bench) || onSlot(sc, d, k, bench).length > 0,
    ),
  );
/** What is wrong with one person's place on a bench, in a word; undefined when nothing is. */
export function slotFlag(s: LabState, x: RotaShift, bench?: BenchId): string | undefined {
  const sc = schedOf(s);
  const a = awayOf(sc, x.who, x.day);
  if (a && !a.from) return `${AWAY_WORD[a.kind]} all day`;
  if (bench && !canWork(s, x.who, bench).ok) return "Not authorised here";
  const cut = cutAt(sc, x);
  if (cut && a) return `${AWAY_WORD[a.kind]} from ${cut}`;
  return undefined;
}
/** The week's checks from today on: coverage problems, people on benches they may not work, shifts while away. */
export function weekChecks(s: LabState, first: number) {
  const sc = schedOf(s);
  const days = weekDays(first).filter((d) => d >= TODAY_I);
  const gaps = days.flatMap((d) => gapsOn(s, d)).filter(ahead);
  const live = sc.shifts.filter((x) => days.includes(x.day) && x.kind !== "oncall");
  const unauth = live.flatMap((x) =>
    x.benches.filter((b) => !canWork(s, x.who, b).ok).map((b) => ({ x, b })),
  );
  const away = live.filter((x) => awayOf(sc, x.who, x.day));
  return { gaps, unauth, away };
}
/** Shifts per person in a week, by kind, for "Who carries the load". */
export function loadOf(sc: SchedState, first: number) {
  const days = weekDays(first);
  return PEOPLE.map((p) => {
    const mine = sc.shifts.filter((x) => x.who === p.name && days.includes(x.day));
    const n = (k: ShiftKind) => mine.filter((x) => x.kind === k).length;
    return {
      ...p,
      day: n("day"),
      evening: n("evening"),
      night: n("night"),
      oncall: n("oncall"),
      weekend: mine.filter((x) => weekend(x.day)).length,
      total: mine.length,
    };
  });
}

/** A shift in words: "Day 07:30 – 17:00 · Chemistry, Haematology". */
export function shiftLine(x: RotaShift) {
  const t = x.kind === "oncall" ? "24 h" : `${startOf(x)} – ${endOf(x)}`;
  const b = x.benches.map((id) => BENCHES[id].word).join(", ");
  return `${SHIFTS[x.kind].word} ${t}${b ? ` · ${b}` : ""}`;
}
export const swapShiftWord = (x: RotaShift) => `${dayWord(x.day)}, ${shiftLine(x)}`;

/* ─── The lab calendar: every scheduled job, from the desk's own data ────────────────────────────── */

export type JobState = "done" | "due" | "overdue";
export const JOB_WORD: Record<JobState, string> = { done: "Done", due: "Due", overdue: "Overdue" };
export type JobKind =
  | "equipment"
  | "calibration"
  | "temperature"
  | "qc"
  | "kit"
  | "eqa"
  | "sop"
  | "review"
  | "hmis"
  | "sendout"
  | "stock"
  | "competency";
export const KIND_WORD: Record<JobKind, string> = {
  equipment: "Maintenance",
  calibration: "Calibration",
  temperature: "Temperature",
  qc: "QC run",
  kit: "Kit controls",
  eqa: "EQA",
  sop: "SOP review",
  review: "Management review",
  hmis: "Report",
  sendout: "Send-outs",
  stock: "Stock",
  competency: "Competency",
};
export interface Job {
  key: string;
  day: number;
  /** "07:30", or none when the job has no time of day. */
  at?: string;
  kind: JobKind;
  what: string;
  where: string;
  /** The bench whose person does it (from the rota), when the job needs a role. */
  bench?: BenchId;
  /** A named person who does it, or did it: the owner, the lead, the person recorded. */
  person?: string;
  /** Not from the rota: an engineer or the maker. */
  outside?: string;
  state: JobState;
  note?: string;
  go: [Page, string?];
  /** Past the rota (after Sunday 20 December) or months ahead: a date in words. */
  date?: string;
}

/** Instruments a bench looks after (its own, then by section); cold stores and rooms go to Reception. */
function benchOfEq(s: LabState, id: string): BenchId {
  const own = BENCH_IDS.find((b) => BENCHES[b].eq.includes(id));
  if (own) return own;
  const e = s.equipment.find((x) => x.id === id)!;
  if (e.type === "cold") return "reception";
  if (e.type === "incubator" || e.section === "ref") return "micro";
  return e.section === "chem" ? "chem" : "haem";
}
const AN_BENCH: Record<string, BenchId> = { an1: "chem", an2: "haem", man: "para", bga: "chem" };
const testBench = (id: string): BenchId => {
  const sec = test(id)?.section;
  return sec === "chem" ? "chem" : sec === "para" ? "para" : sec === "sero" ? "sero" : "haem";
};
const isReading = (what: string) => what.startsWith("Temperature reading");
const timeIn = (txt?: string) => /(\d\d:\d\d)/.exec(txt ?? "")?.[1];

/** Days from today to an ISO date (the HMIS file's dates). */
const isoIn = (iso: string) => daysBetween(HMIS_TODAY, iso);

/** The lab's own sample settings for jobs the desk has no date for. */
export const JOB_SETTINGS = {
  rider: "The hub rider calls on Monday, Wednesday and Friday (sample, from the past manifests)",
  count: "Stock is counted every Friday (sample, from the stock cards' last counts)",
} as const;

/** Every scheduled job from today for `days` days, and the later ones within `later` days. */
export function labJobs(s: LabState, days = 7, later = 40): Job[] {
  const out: Job[] = [];
  const last = TODAY_I + days - 1;
  const put = (j: Omit<Job, "day"> & { in: number }) => {
    const { in: n, ...rest } = j;
    const day = TODAY_I + Math.max(0, n);
    if (n < 0 && j.state !== "overdue") return;
    if (day > last) {
      if (n <= later) out.push({ ...rest, day });
      return;
    }
    out.push({ ...rest, day });
  };

  /* Instrument maintenance and calibration (Equipment schedule). */
  for (const e of s.equipment.filter((x) => x.state === "in_service" || x.state === "down")) {
    const bench = benchOfEq(s, e.id);
    for (const t of e.schedule.filter((x) => !isReading(x.what))) {
      const n = t.dueIn ?? (t.overdue ? -1 : 99);
      const outside =
        t.who === "engineer" ? "Engineer" : t.who === "maker" ? "Maker, under contract" : undefined;
      const doneToday = t.last?.startsWith("today");
      if (doneToday) {
        const who = e.logs.find(
          (l) => l.at.startsWith("today") && l.what.startsWith(t.what.split(" ")[0]!),
        )?.by;
        out.push({
          key: `pm:${e.id}:${t.what}:done`,
          day: TODAY_I,
          at: timeIn(t.last),
          kind: "equipment",
          what: t.what,
          where: e.name,
          person: who,
          bench,
          state: "done",
          go: ["equipment", e.id],
        });
      }
      const daily = t.freq === "daily";
      const reps = daily ? Array.from({ length: days }, (_, i) => i).filter((i) => i >= n) : [n];
      for (const i of reps)
        put({
          key: `pm:${e.id}:${t.what}:${i}`,
          in: i,
          at: i === n ? timeIn(t.due) : timeIn(t.due),
          kind: "equipment",
          what: t.what,
          where: e.name,
          bench: outside ? undefined : bench,
          outside,
          state: i < 0 ? "overdue" : "due",
          note: i < 0 ? `Due ${t.due}` : undefined,
          go: ["equipment", e.id],
          date: t.due,
        });
    }
    if (e.calDueIn !== undefined && e.calDue)
      put({
        key: `cal:${e.id}`,
        in: e.calDueIn,
        kind: "calibration",
        what: "Calibration",
        where: e.name,
        bench,
        state: e.calDueIn < 0 ? "overdue" : "due",
        note: e.calDueIn < 0 ? `Due ${e.calDue}` : e.calEvery,
        go: ["equipment", e.id],
        date: e.calDue,
      });
  }

  /* Temperature readings, morning and afternoon (Equipment: cold stores, incubators, rooms). */
  const stores = s.equipment.filter(
    (e) => (e.state === "in_service" || e.state === "down") && e.temps !== undefined,
  );
  const rooms = s.eqx?.rooms ?? [];
  for (let i = 0; i < days; i++)
    for (const slot of ["am", "pm"] as const) {
      const done =
        i === 0
          ? [
              ...stores.flatMap((e) =>
                (e.temps ?? [])
                  .filter((t) => t.slot === slot)
                  .map((t) => ({ name: e.name, by: t.by, out: !t.inBand, value: t.value })),
              ),
              ...rooms.flatMap((r) =>
                r.readings
                  .filter((t) => t.day === 0 && t.slot === slot)
                  .map((t) => ({ name: r.name, by: t.by, out: false, value: `${t.temp} °C` })),
              ),
            ]
          : [];
      const all = [...stores.map((e) => e.name), ...rooms.map((r) => r.name)];
      const left = all.filter((n) => !done.some((d) => d.name === n));
      const out1 = done.filter((d) => d.out);
      const by = [...new Set(done.map((d) => d.by))];
      put({
        key: `temp:${i}:${slot}`,
        in: i,
        at: slot === "am" ? "08:00" : "14:00",
        kind: "temperature",
        what: `Temperature readings, ${slot === "am" ? "morning" : "afternoon"}`,
        where: `${all.length} fridges, freezers, incubators and rooms`,
        bench: "reception",
        person: !left.length ? by.join(", ") : undefined,
        state: left.length ? "due" : "done",
        note:
          i === 0 && done.length
            ? [
                `${done.length} of ${all.length} read${by.length ? ` by ${by.join(", ")}` : ""}`,
                left.length ? `not read: ${left.join(", ")}` : "",
                out1.length
                  ? `outside the band: ${out1.map((d) => `${d.name} ${d.value}`).join(", ")}`
                  : "",
              ]
                .filter(Boolean)
                .join("; ")
            : undefined,
        go: ["equipment", "due"],
      });
    }

  /* QC runs (QC plans) and kit controls, every day before patients. */
  for (const p of s.plans) {
    const st = qcStatus(s, p.id);
    const r = lastRun(s, p.id);
    const bench = AN_BENCH[p.analyser] ?? "chem";
    const today = r && r.day === 0;
    out.push({
      key: `qc:${p.id}:0`,
      day: TODAY_I,
      at: today ? r.at : "07:30",
      kind: "qc",
      what: `QC, ${test(p.test).name}`,
      where: `${p.when}`,
      bench,
      person: today ? r.by : undefined,
      state: today ? "done" : "due",
      note: today
        ? st === "failed"
          ? `Failed (${r.rule ?? "rule broken"}): results held`
          : st === "warning"
            ? `Warning (${r.rule ?? ""})`
            : "Passed"
        : p.signed
          ? "Not run today"
          : "Not run today; plan not signed yet",
      go: ["quality", `iqc|${p.id}`],
    });
    for (let i = 1; i < days; i++)
      out.push({
        key: `qc:${p.id}:${i}`,
        day: TODAY_I + i,
        at: "07:30",
        kind: "qc",
        what: `QC, ${test(p.test).name}`,
        where: p.when,
        bench,
        state: "due",
        go: ["quality", `iqc|${p.id}`],
      });
  }
  const lots = s.qm.kitLots.filter((l) => !l.retired);
  for (const l of lots) {
    const st = kitState(s, l.id);
    const r = s.qm.kitRuns.filter((x) => x.lot === l.id && x.day === 0).at(-1);
    const bench = testBench(l.test);
    out.push({
      key: `kit:${l.id}:0`,
      day: TODAY_I,
      at: r?.at ?? "07:30",
      kind: "kit",
      what: `Kit controls, ${l.kit}`,
      where: `Lot ${l.lot}`,
      bench,
      person: r?.by,
      state: r ? "done" : "due",
      note: r
        ? st === "failed"
          ? "Controls failed: the kit is held"
          : "Both controls as expected"
        : undefined,
      go: ["quality", `kits|${l.id}`],
    });
    for (let i = 1; i < days; i++)
      out.push({
        key: `kit:${l.id}:${i}`,
        day: TODAY_I + i,
        at: "07:30",
        kind: "kit",
        what: `Kit controls, ${l.kit}`,
        where: `Lot ${l.lot}`,
        bench,
        state: "due",
        go: ["quality", `kits|${l.id}`],
      });
  }

  /* EQA rounds to run and their deadlines (External quality). */
  for (const q of s.eqa.filter((x) => x.state === "to_run" && x.dueIn !== undefined))
    put({
      key: `eqa:${q.id}`,
      in: q.dueIn!,
      kind: "eqa",
      what: `EQA results due: ${q.round}`,
      where: q.scheme,
      bench: q.tests[0] ? testBench(q.tests[0]) : undefined,
      person: q.ranBy,
      state: q.dueIn! < 0 ? "overdue" : "due",
      note: `${q.tests.map((t) => test(t)?.name ?? t).join(", ")} · deadline ${q.due}`,
      go: ["quality", `eqa|${q.id}`],
      date: q.due,
    });

  /* SOP reviews (Documents). */
  for (const d of s.qm.sops) {
    const n = daysTo(d.review);
    if (n === null) continue;
    put({
      key: `sop:${d.id}`,
      in: n,
      kind: "sop",
      what: `Review ${d.id}`,
      where: d.title,
      person: d.owner,
      state: n < 0 ? "overdue" : "due",
      note: `Version ${d.version} · review ${d.review}`,
      go: ["quality", `docs|${d.id}`],
      date: d.review,
    });
  }

  /* The management review. */
  const mr = daysTo(s.qm.review.meets);
  if (mr !== null)
    put({
      key: "mr",
      in: mr,
      kind: "review",
      what: `Management review, ${s.qm.review.period}`,
      where: "ISO 15189:2022 8.9",
      person: s.qm.review.chair,
      state: mr < 0 ? "overdue" : "due",
      note: `Meets ${s.qm.review.meets}`,
      go: ["quality", "mgmt"],
      date: s.qm.review.meets,
    });

  /* HMIS 105 (7th of the following month) and HMIS 033b (each Monday for the week before). */
  for (const p of PERIODS) {
    const due = dueOf(p);
    if (s.hmis.sent?.[p]) continue;
    const n = isoIn(due);
    put({
      key: `hmis:${p}`,
      in: n,
      kind: "hmis",
      what: `HMIS 105, ${monthWord(p)}`,
      where: "Section 10, Laboratory",
      person: LEAD_NAME,
      state: n < 0 ? "overdue" : "due",
      note: `Due ${Number(due.slice(8, 10))} ${monthWord(due.slice(0, 7))}`,
      go: ["hmis", "month"],
      date: `${Number(due.slice(8, 10))} ${monthWord(due.slice(0, 7))}`,
    });
  }
  for (const w of WEEKS) {
    if (s.hmis.weekly?.[w.id]) continue;
    const n = isoIn(w.due);
    put({
      key: `033b:${w.id}`,
      in: n,
      kind: "hmis",
      what: `HMIS 033b, week ${w.id.slice(6)}`,
      where: `${dateWord(w.start)} to ${dateWord(w.end)}`,
      person: LEAD_NAME,
      state: n < 0 ? "overdue" : "due",
      note: `Due Monday ${dateWord(w.due)}`,
      go: ["hmis", "week"],
    });
  }

  /* Send-outs: open manifests to seal and hand over, and the hub rider's days. */
  for (const m of s.manifests.filter((x) => x.state === "open"))
    out.push({
      key: `mf:${m.id}`,
      day: TODAY_I,
      kind: "sendout",
      what: `Seal and hand over ${m.id}`,
      where: s.partners.find((p) => p.id === m.partner)?.name ?? m.partner,
      bench: "reception",
      state: "due",
      note: `${m.items.length} referral${m.items.length === 1 ? "" : "s"} on it`,
      go: ["sendouts", "manifests"],
    });
  const toRefer = s.sendouts.filter((x) => x.stage === "to_refer" && !x.filed).length;
  for (let i = 0; i < days; i++)
    if ([0, 2, 4].includes((TODAY_I + i) % 7))
      out.push({
        key: `rider:${i}`,
        day: TODAY_I + i,
        kind: "sendout",
        what: "Hub rider pick-up",
        where: "Regional hub",
        bench: "reception",
        state: "due",
        note:
          i === 0 && toRefer
            ? `${toRefer} referral${toRefer === 1 ? "" : "s"} still to pack`
            : undefined,
        go: ["sendouts", "manifests"],
      });

  /* Stock: the weekly count, and the next routine order. */
  for (let i = 0; i < days; i++)
    if ((TODAY_I + i) % 7 === 4) {
      const stale =
        i === 0 ? s.items.filter((it) => !it.lastCount?.at.startsWith("Friday 11")) : [];
      out.push({
        key: `count:${i}`,
        day: TODAY_I + i,
        kind: "stock",
        what: "Stock count, weekly",
        where: `${s.items.length} items on the stock cards`,
        bench: "reception",
        state: "due",
        note: i === 0 ? `${stale.length} items not counted today` : undefined,
        go: ["stock", "items"],
      });
    }
  const order = daysTo(s.stockPolicy.nextOrder);
  if (order !== null)
    put({
      key: "order",
      in: order,
      kind: "stock",
      what: `Routine order, ${s.stockPolicy.cycle} cycle closes`,
      where: "Next order to the supplier",
      person: LEAD_NAME,
      state: order < 0 ? "overdue" : "due",
      note: `Next routine order ${s.stockPolicy.nextOrder}`,
      go: ["stock", "orders"],
      date: s.stockPolicy.nextOrder,
    });

  /* Competency reviews (Quality, staff). */
  for (const c of s.competency) {
    const n = daysTo(c.due);
    if (n === null) continue;
    put({
      key: `comp:${c.name}`,
      in: n,
      kind: "competency",
      what: `Competency review, ${c.name}`,
      where: c.area,
      person: LEAD_NAME,
      state: n < 0 || c.overdue ? "overdue" : "due",
      note: `Due ${c.due}`,
      go: ["quality", "staff"],
      date: c.due,
    });
  }
  return out;
}

/** Who does a job: the person recorded, else the rota's person on its bench at its time. */
export function jobWho(s: LabState, j: Job): { name?: string; word: string; gap?: boolean } {
  if (j.person) return { name: j.person.split(", ")[0], word: j.person };
  if (j.outside) return { word: j.outside };
  if (!j.bench) return { word: "Not assigned" };
  if (j.day > 13) return { word: `${BENCHES[j.bench].word} bench (no rota yet)` };
  /* A maintenance time is a deadline: whoever is on just before it does it. */
  const m = j.at ? mins(j.at) - (j.kind === "equipment" ? 1 : 0) : mins("10:00");
  const on = onBench(s, j.day, m, j.bench).filter((x) => canWork(s, x.who, j.bench!).ok);
  return on[0]
    ? { name: on[0].who, word: on[0].who }
    : { word: `No one on ${BENCHES[j.bench].word}`, gap: true };
}

/* ─── Changes (pure, on a draft) ─────────────────────────────────────────────────────────────────── */

/** The state with the rota changed by `fn`, for previewing what a change opens or closes. */
export function tryRota(s: LabState, fn: (sc: SchedState) => void): LabState {
  const sc = structuredClone(schedOf(s));
  fn(sc);
  return { ...s, sched: sc };
}
/** Gaps a change opens and closes, from today to the end of the rota. */
export function gapDiff(before: LabState, after: LabState, days: number[]) {
  const a = days.flatMap((d) => gapsOn(before, d)).filter(ahead);
  const b = days.flatMap((d) => gapsOn(after, d)).filter(ahead);
  return {
    opens: b.filter((g) => !a.some((x) => x.key === g.key && x.text === g.text)),
    closes: a.filter((g) => !b.some((x) => x.key === g.key && x.text === g.text)),
  };
}

export type DayPlan = { kind: WorkShift | "off"; oncall: boolean; benches: BenchId[] };
/** A person's day as the shift dialog edits it: one working shift or off, on call or not, and benches. */
export function dayPlanOf(sc: SchedState, who: string, day: number): DayPlan {
  const work = shiftOf(sc, who, day).find((x) => x.kind !== "oncall");
  return {
    kind: (work?.kind as WorkShift | undefined) ?? "off",
    oncall: shiftOf(sc, who, day).some((x) => x.kind === "oncall"),
    benches: work ? [...work.benches] : [],
  };
}
export function setDayPlan(sc: SchedState, who: string, day: number, p: DayPlan) {
  const old = shiftOf(sc, who, day);
  const work = old.find((x) => x.kind !== "oncall");
  const oc = old.find((x) => x.kind === "oncall");
  sc.shifts = sc.shifts.filter((x) => x !== work && x !== oc);
  if (p.kind !== "off") {
    sc.seq += 1;
    sc.shifts.push({
      id: work?.id ?? `sh-n${sc.seq}`,
      who,
      day,
      kind: p.kind,
      benches: [...p.benches],
      from: work?.kind === p.kind ? work.from : undefined,
    });
  }
  if (p.oncall) {
    sc.seq += 1;
    sc.shifts.push({ id: oc?.id ?? `sh-o${sc.seq}`, who, day, kind: "oncall", benches: [] });
  }
}
export const planWord = (p: DayPlan) =>
  [
    p.kind === "off" ? "Off" : `${SHIFTS[p.kind].word} ${shiftTime(p.kind)}`,
    p.benches.length ? p.benches.map((b) => BENCHES[b].word).join(", ") : "",
    p.oncall ? "on call" : "",
  ]
    .filter(Boolean)
    .join(" · ");

/** Benches the receiving person cannot work, which come off the shift when it moves to them. */
export const dropsFor = (s: LabState, x: RotaShift, to: string) =>
  x.benches.filter((b) => !canWork(s, to, b).ok);
/** A swap can go ahead: both shifts still there, and neither person already works that day. */
export function swapBlock(s: LabState, r: Pick<SwapReq, "mine" | "theirs" | "to" | "by">) {
  const sc = schedOf(s);
  const mine = sc.shifts.find((x) => x.id === r.mine);
  const theirs = r.theirs ? sc.shifts.find((x) => x.id === r.theirs) : undefined;
  if (!mine || (r.theirs && !theirs)) return "The shift has changed since the request: ask again";
  if (mine.day < TODAY_I || (theirs && theirs.day < TODAY_I)) return "The day has passed";
  const busy = (who: string, day: number, skip?: RotaShift) =>
    sc.shifts.some((x) => x.who === who && x.day === day && x !== skip && x.kind !== "oncall");
  if (mine.kind !== "oncall" && busy(r.to, mine.day, theirs))
    return `${r.to} already works on ${dayWord(mine.day)}`;
  if (theirs && theirs.kind !== "oncall" && busy(r.by, theirs.day, mine))
    return `${r.by} already works on ${dayWord(theirs.day)}`;
  return undefined;
}
/** Apply an approved swap: each shift goes to the other person, without benches they cannot work. */
export function applySwap(s: LabState, sc: SchedState, r: SwapReq) {
  const mine = sc.shifts.find((x) => x.id === r.mine)!;
  const theirs = r.theirs ? sc.shifts.find((x) => x.id === r.theirs) : undefined;
  const dropped: string[] = [];
  const move = (x: RotaShift, to: string) => {
    const off = dropsFor(s, x, to);
    if (off.length)
      dropped.push(`${off.map((b) => BENCHES[b].word).join(", ")} off ${to}'s ${dayWord(x.day)}`);
    x.benches = x.benches.filter((b) => !off.includes(b));
    x.who = to;
  };
  move(mine, r.to);
  if (theirs) move(theirs, r.by);
  return dropped;
}
