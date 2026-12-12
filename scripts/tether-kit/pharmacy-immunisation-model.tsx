/**
 * The immunisation clinic's sums: dates, a client's doses and where each stands, the session stage, batches first
 * to expire, open vials and the month's figures. No schedule lives here: which doses fall at which visit, and every
 * date, are read off the client's card (the seed's stand-in for the signed schedule). Nothing here is a rule.
 */
import type { Client, EpiBatch, EpiDose, EpiVisit, PharmState, Vaccine } from "./pharmacy-data";

import { NOW } from "./pharmacy-data";

/** The demo's today, in the desk's clock (Friday 11 December 2026). */
export const TODAY = "2026-12-11";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y!, (m ?? 1) - 1, d ?? 1);
};
/** Whole days from `a` to `b`. */
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);
export const addDays = (iso: string, n: number) =>
  new Date(utc(iso) + n * 86_400_000).toISOString().slice(0, 10);

/** "11 Dec", with the year when it is not 2026; `day` adds the weekday ("Fri 11 Dec"). */
export function fmtDate(iso: string, day = false) {
  const t = new Date(utc(iso));
  const y = t.getUTCFullYear();
  const s = `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}${y === 2026 ? "" : ` ${y}`}`;
  return day ? `${DAYS[t.getUTCDay()]} ${s}` : s;
}
/** A batch's expiry month ("2027-03") as words. */
export const fmtExpiry = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
};
/** Days until the end of a batch's expiry month; negative once it has passed. */
export const expiryDays = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y!, m!, 0)).toISOString().slice(0, 10);
  return daysBetween(TODAY, last);
};

/** An age as people say it: days, then weeks, then months, then years. */
export function ageOf(dob: string) {
  const d = daysBetween(dob, TODAY);
  if (d < 0) return "Not born yet";
  if (d < 14) return `${d} ${d === 1 ? "day" : "days"}`;
  if (d < 7 * 16) return `${Math.floor(d / 7)} weeks`;
  const months = Math.floor(d / 30.44);
  if (months < 24) return `${months} months`;
  return `${Math.floor(d / 365.25)} years`;
}

/* ─── Antigens ──────────────────────────────────────────────────────────────────────────────────────── */

/** The Uganda EPI antigens by their short key, in the order the card lists them. */
export const ANTIGENS: { key: string; short: string; name: string }[] = [
  { key: "BCG", short: "BCG", name: "BCG" },
  { key: "OPV", short: "OPV", name: "OPV" },
  { key: "Penta", short: "Penta", name: "Pentavalent (DTP-HepB-Hib)" },
  { key: "PCV", short: "PCV", name: "PCV" },
  { key: "Rota", short: "Rota", name: "Rota" },
  { key: "IPV", short: "IPV", name: "IPV" },
  { key: "MR", short: "MR", name: "Measles-Rubella" },
  { key: "YF", short: "YF", name: "Yellow fever" },
  { key: "HPV", short: "HPV", name: "HPV" },
  { key: "Td", short: "Td", name: "Td" },
];
export const antigenName = (k: string) => ANTIGENS.find((a) => a.key === k)?.name ?? k;
export const antigenShort = (k: string) => ANTIGENS.find((a) => a.key === k)?.short ?? k;
export const doseLabel = (d: Pick<EpiDose, "antigen" | "n">) => `${antigenShort(d.antigen)} ${d.n}`;
export const vaccineFor = (s: PharmState, antigen: string) =>
  s.vaccines.find((v) => v.antigen === antigen);

/* ─── A client's doses ──────────────────────────────────────────────────────────────────────────────── */

export type DoseState = "given" | "today" | "overdue" | "later";
export interface DoseRef {
  key: string;
  visit: EpiVisit;
  dose: EpiDose;
  state: DoseState;
}
export const doseKey = (v: Pick<EpiVisit, "n">, d: Pick<EpiDose, "antigen">) =>
  `${v.n}:${d.antigen}`;
export function doseState(v: EpiVisit, d: EpiDose): DoseState {
  if (d.given) return "given";
  const gap = daysBetween(TODAY, v.due);
  return gap < 0 ? "overdue" : gap === 0 ? "today" : "later";
}
export function dosesOf(c: Client): DoseRef[] {
  return (c.visits ?? []).flatMap((v) =>
    v.doses.map((d) => ({ key: doseKey(v, d), visit: v, dose: d, state: doseState(v, d) })),
  );
}
/** Doses that can be given today: due today, or overdue (earliest first). */
export const dueNow = (c: Client) =>
  dosesOf(c)
    .filter((x) => x.state === "today" || x.state === "overdue")
    .sort((a, b) => a.visit.due.localeCompare(b.visit.due));
export const overdueOf = (c: Client) => dosesOf(c).filter((x) => x.state === "overdue");
export const givenToday = (c: Client) => dosesOf(c).filter((x) => x.dose.given?.on === TODAY);
/** The oldest missed visit date, if any. */
export const missedSince = (c: Client) => overdueOf(c)[0]?.visit.due;
/** The next visit on the card after today that still has doses to give: the suggestion for "next visit". */
export const nextOnCard = (c: Client, skip: ReadonlySet<string> = new Set()) =>
  (c.visits ?? []).find(
    (v) =>
      daysBetween(TODAY, v.due) > 0 && v.doses.some((d) => !d.given && !skip.has(doseKey(v, d))),
  );

/** Where a client stands in today's session. */
export type Stage = "waiting" | "in" | "given" | "booked";
export function stageOf(c: Client): Stage {
  if (c.due === "done") return c.nextVisit ? "booked" : "given";
  return c.checkedIn ? "in" : "waiting";
}
export const onToday = (c: Client) => c.due === "today" || c.due === "done" || !!c.checkedIn;
export const STAGE_WORD: Record<Stage, string> = {
  waiting: "Not checked in",
  in: "Checked in",
  given: "Vaccinated",
  booked: "Next visit given",
};

/* ─── Stock ─────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The batches at the clinic, first to expire first, matched to the clinic's count: doses taken off elsewhere (the
 * fridge's discard) come off the first batch, and doses brought in come onto the last.
 */
export function batchesOf(v: Vaccine): EpiBatch[] {
  const list = [...(v.batches ?? [{ no: v.batch, expiry: "", doses: v.atEpi }])]
    .map((b) => ({ ...b }))
    .sort((a, b) => (a.expiry || "9999").localeCompare(b.expiry || "9999"));
  let diff = list.reduce((n, b) => n + b.doses, 0) - v.atEpi;
  for (const b of list) {
    if (diff <= 0) break;
    const take = Math.min(b.doses, diff);
    b.doses -= take;
    diff -= take;
  }
  if (diff < 0 && list.length) list[list.length - 1]!.doses -= diff;
  return list.filter((b) => b.doses > 0);
}
/** The batch to use: the first to expire that is still in date. */
export const fefo = (v: Vaccine) =>
  batchesOf(v).find((b) => !b.expiry || expiryDays(b.expiry) >= 0);
export const openVialOf = (s: PharmState, vaccineId: string) =>
  s.vials.find((x) => x.vaccine === vaccineId && !x.discarded && x.used < x.total);
export const OPEN_WORD = {
  keep: "Open vial kept between sessions",
  session: "Open vial discarded when the session ends",
  single: "Single dose",
} as const;
export const openWord = (v: Vaccine) =>
  (v.dosesPerVial ?? 1) <= 1 || !v.openVial ? OPEN_WORD.single : OPEN_WORD[v.openVial];

/** Doses wasted as a share of doses used (given and wasted), this month. */
export function wastage(v: Vaccine, s: PharmState) {
  const given = (v.givenMonth ?? 0) + v.usedToday;
  const wasted = (v.wastedMonth ?? 0) + wastedToday(s, v.id);
  const used = given + wasted;
  return { given, wasted, pct: used ? Math.round((wasted / used) * 100) : 0 };
}
export const wastedToday = (s: PharmState, vaccineId: string) =>
  s.vials
    .filter((x) => x.vaccine === vaccineId && x.discarded)
    .reduce((n, x) => n + (x.total - x.used), 0);

/* ─── The month ─────────────────────────────────────────────────────────────────────────────────────── */

/**
 * December so far, before today: doses by schedule dose and the month's targets, and doses by clinic day. Demo
 * figures; on the real desk they are counted from the register and the targets come from the district.
 */
export const MONTH_DOSES: {
  key: string;
  antigen: string;
  n: number;
  before: number;
  target: number;
}[] = [
  { key: "BCG 1", antigen: "BCG", n: 1, before: 52, target: 130 },
  { key: "OPV 0", antigen: "OPV", n: 0, before: 44, target: 130 },
  { key: "Penta 1", antigen: "Penta", n: 1, before: 46, target: 125 },
  { key: "Penta 3", antigen: "Penta", n: 3, before: 35, target: 125 },
  { key: "PCV 1", antigen: "PCV", n: 1, before: 45, target: 125 },
  { key: "Rota 1", antigen: "Rota", n: 1, before: 44, target: 125 },
  { key: "IPV 1", antigen: "IPV", n: 1, before: 36, target: 125 },
  { key: "MR 1", antigen: "MR", n: 1, before: 31, target: 120 },
  { key: "Td 2", antigen: "Td", n: 2, before: 14, target: 60 },
];
/** Doses given on each clinic day of December before today; 0 is a day with no clinic. */
export const MONTH_DAYS: number[] = [88, 84, 91, 86, 0, 0, 92, 85, 89, 84];
export const DAYS_IN_MONTH = 31;
export const DAY_OF_MONTH = Number(TODAY.slice(8));

export function monthCounts(s: PharmState) {
  const todays = s.clients.flatMap(givenToday);
  return MONTH_DOSES.map((m) => {
    const today = todays.filter((x) => x.dose.antigen === m.antigen && x.dose.n === m.n).length;
    return { ...m, given: m.before + today };
  });
}
export const dosesToday = (s: PharmState) => s.vaccines.reduce((n, v) => n + v.usedToday, 0);

/** The new EPI number for a client registered now. */
export const nextNo = (s: PharmState) => `EPI-0${s.seq + 1}`;
export const nowTime = () => NOW.time;
