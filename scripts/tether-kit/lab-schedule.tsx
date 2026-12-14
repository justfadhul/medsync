/**
 * Schedule: the lab's staff rota and its calendar of jobs. The rota is a week grid of shifts per person with the
 * benches each shift covers, the coverage problems it leaves (a word, never colour alone), who is on now (the same
 * list Today shows), who may work where (from Equipment authorisations and Quality competency), and the swaps,
 * leave, training and changes. The calendar lists every scheduled job the desk already holds, each with its time,
 * who does it from the rota, its state from the source data and a way to the page that does it.
 */
import type { LabState } from "./lab-data";
import type {
  BenchId,
  Gap,
  GapKind,
  Job,
  JobState,
  RotaAway,
  RotaShift,
  ShiftKind,
  WorkShift,
} from "./lab-schedule-data";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Fragment, useState } from "react";
import {
  CalendarClockIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  PhoneOffIcon,
  PlusIcon,
  RepeatIcon,
  UserIcon,
  UsersIcon,
  UserXIcon,
} from "lucide-react";

import {
  Avatar,
  Button,
  cx,
  FOCUS,
  ICON,
  IconButton,
  NUM,
  Segments,
  Select,
  Tag,
} from "@/components/tether-kit";
import { Panel, PickField, Views } from "./desk-frame";
import { CARD, Figures, FilterChip } from "./desk-parts";
import { LEAD_ONLY, NOW, useLab } from "./lab-data";
import {
  ahead,
  AWAY_WORD,
  awayOf,
  BENCH_IDS,
  BENCHES,
  benchRows,
  canWork,
  covers,
  cutAt,
  dayShort,
  dayWord,
  endOf,
  GAP_SHORT,
  GAP_WORD,
  gapsAhead,
  gapsOn,
  JOB_SETTINGS,
  JOB_WORD,
  jobWho,
  KIND_WORD,
  labJobs,
  LEAD_NAME,
  loadOf,
  mins,
  mustCover,
  offAllDay,
  onBench,
  onNow,
  onSlot,
  PEOPLE,
  REST_OF_WEEK,
  roleOf,
  rotaLog,
  schedOf,
  SHIFT_NOTE,
  shiftAt,
  SHIFTS,
  shiftTime,
  slotFlag,
  startOf,
  SWAP_WORD,
  TODAY_I,
  WEEK_WORD,
  weekChecks,
  weekDays,
  weekend,
} from "./lab-schedule-data";

type SView = "rota" | "calendar" | "cover" | "swaps";

const TH = "text-cap text-tk-ink-3 px-2.5 py-1.5 text-left font-medium";
const TD = "px-2.5 py-1.5 align-top";
const JOB_TAG: Record<JobState, "done" | "todo" | "doing"> = {
  done: "done",
  due: "todo",
  overdue: "doing",
};

export function SchedulePage() {
  const { s, view, setView, lead } = useLab();
  const raw = view("schedule", "rota");
  const v: SView = raw === "calendar" || raw === "cover" || raw === "swaps" ? raw : "rota";
  const waiting = schedOf(s).swaps.filter((x) => x.state === "asked").length;
  const todayJobs = labJobs(s, 1).filter((j) => j.day === TODAY_I && j.state !== "done");
  return (
    <>
      <Views<SView>
        label="Schedule views"
        value={v}
        onChange={(x) => setView("schedule", x)}
        tabs={[
          { value: "rota", label: "Rota", count: gapsAhead(s, REST_OF_WEEK).length },
          { value: "calendar", label: "Lab calendar", count: todayJobs.length },
          { value: "cover", label: "Who can work where" },
          { value: "swaps", label: "Swaps, leave and changes", count: lead ? waiting : undefined },
        ]}
      />
      {v === "rota" ? <RotaView /> : null}
      {v === "calendar" ? <CalendarView /> : null}
      {v === "cover" ? <CoverView /> : null}
      {v === "swaps" ? <SwapsView /> : null}
    </>
  );
}

/* ─── Rota ───────────────────────────────────────────────────────────────────────────────────────── */

function RotaView() {
  const { s, setView } = useLab();
  const sc = schedOf(s);
  const now = onNow(s);
  const ahead = gapsAhead(s, REST_OF_WEEK);
  const waiting = sc.swaps.filter((x) => x.state === "asked");
  const away = sc.away.filter((a) => a.day >= TODAY_I && a.day < 7);
  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "On now",
            value: now.length,
            note: `${NOW.time} · ${now.map((p) => p.name.split(" ")[0]).join(", ")}`,
            icon: UsersIcon,
            open: () => scrollTo("sched-now"),
          },
          {
            label: "Coverage problems",
            value: ahead.length,
            note: ahead.length
              ? `Today to Sunday · ${[...new Set(ahead.map((g) => GAP_WORD[g.kind].toLowerCase()))].join(", ")}`
              : "Today to Sunday: covered",
            icon: CalendarClockIcon,
            open: () => scrollTo("sched-gaps"),
          },
          {
            label: "Swaps waiting",
            value: waiting.length,
            note: waiting.length
              ? `For the lead · ${waiting.map((w) => w.by).join(", ")}`
              : "None waiting",
            icon: RepeatIcon,
            open: () => setView("schedule", "swaps"),
          },
          {
            label: "Leave and training",
            value: away.length,
            note: away.length
              ? `Today to Sunday · ${away.map((a) => `${a.who.split(" ")[0]} ${dayShort(a.day)}`).join(", ")}`
              : "None today to Sunday",
            icon: ClockIcon,
            open: () => setView("schedule", "swaps"),
          },
        ]}
      />
      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <NowPanel />
        <GapsPanel gaps={ahead} />
      </div>
      <RosterPanel />
    </>
  );
}

const GAP_ICON: Record<GapKind, LucideIcon> = {
  bench: UserXIcon,
  part: ClockIcon,
  empty: UsersIcon,
  single: UserIcon,
  oncall: PhoneOffIcon,
};

/**
 * A problem or a state as a square tag with its icon and word: the kit's `Tag` look, but the word wraps, so it
 * fits a narrow day column without being cut.
 */
function Mark({
  icon: Icon,
  state = "todo",
  children,
}: {
  icon?: LucideIcon;
  state?: "todo" | "doing";
  children: ReactNode;
}) {
  return (
    <span
      className={cx(
        "rounded-mark text-cap inline-flex max-w-full items-start gap-1 px-1.5 py-0.5 font-medium",
        state === "doing"
          ? "bg-tk-accent-tint text-tk-accent"
          : "border-tk-line-strong text-tk-ink-2 border",
      )}
    >
      {Icon ? <Icon {...ICON} className="mt-0.5 size-3 shrink-0" /> : null}
      <span className="min-w-0">{children}</span>
    </span>
  );
}

const GapMark = ({ g, short }: { g: Gap; short?: boolean }) => (
  <Mark icon={GAP_ICON[g.kind]} state="doing">
    {short ? GAP_SHORT[g.kind] : GAP_WORD[g.kind]}
    {g.from ? ` from ${g.from}` : ""}
  </Mark>
);

/** When a problem bites, in words: the shift and its hours, or the uncovered part. */
const gapHours = (g: Gap) =>
  g.shift === "oncall"
    ? `24 h from ${SHIFTS.oncall.from}`
    : `${g.from ?? SHIFTS[g.shift].from} – ${SHIFTS[g.shift].to}`;
const gapTime = (g: Gap) => `${SHIFTS[g.shift].word}, ${gapHours(g)}`;
const gapWhere = (g: Gap) =>
  g.bench ? BENCHES[g.bench].word : g.kind === "oncall" ? "On-call phone" : "Whole shift";

function NowPanel() {
  const { s, me } = useLab();
  const sc = schedOf(s);
  const now = onNow(s);
  const t = mins(NOW.time);
  const k = shiftAt(t);
  const oncall = sc.shifts.filter(
    (x) => x.kind === "oncall" && x.day === TODAY_I && !offAllDay(sc, x.who, TODAY_I),
  );
  /* What changes later today: people who leave early, and the shifts still to start. */
  const later = [
    ...sc.shifts
      .filter((x) => x.day === TODAY_I && x.kind !== "oncall" && covers(sc, x, TODAY_I, t))
      .flatMap((x) => {
        const cut = cutAt(sc, x);
        const a = awayOf(sc, x.who, x.day);
        return cut && a ? [{ at: cut, what: `${x.who} leaves, ${a.what.toLowerCase()}` }] : [];
      }),
    ...sc.shifts
      .filter(
        (x) =>
          x.day === TODAY_I &&
          x.kind !== "oncall" &&
          mins(startOf(x)) > t &&
          !offAllDay(sc, x.who, x.day),
      )
      .map((x) => ({
        at: startOf(x),
        what: `${x.who} starts the ${SHIFTS[x.kind].word.toLowerCase()} shift`,
      })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const name = (who: string) => (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={who} size="s" />
      <span className="text-ui text-tk-ink min-w-0">
        {who}
        {who === me ? <span className="text-tk-ink-3"> (you)</span> : null}
      </span>
    </span>
  );
  return (
    <section
      id="sched-now"
      aria-labelledby="sched-now-h"
      className="flex min-w-0 scroll-mt-4 flex-col gap-2"
    >
      <h2 id="sched-now-h" className="text-ui text-tk-ink m-0 font-semibold">
        Who&apos;s on now <span className={cx("text-tk-ink-3 font-normal", NUM)}>{now.length}</span>
        <span className="text-cap text-tk-ink-3 font-normal">
          {" "}
          · {NOW.time}, {SHIFTS[k].word.toLowerCase()} shift
        </span>
      </h2>
      <div className={cx(CARD, "@container")}>
        <table className="w-full border-collapse">
          <caption className="sr-only">Who is on each bench at {NOW.time}, and until when</caption>
          <thead className="border-tk-line border-b">
            <tr>
              <th scope="col" className={cx(TH, "w-32 @md:w-40")}>
                Bench
              </th>
              <th scope="col" className={TH}>
                On it now
              </th>
              <th scope="col" className={cx(TH, "hidden text-right @md:table-cell")}>
                Until
              </th>
            </tr>
          </thead>
          <tbody className="divide-tk-line divide-y">
            {BENCH_IDS.map((b) => {
              const on = onBench(s, TODAY_I, t, b);
              const head = (
                <th
                  scope="row"
                  rowSpan={Math.max(1, on.length)}
                  className={cx(TD, "text-ui text-tk-ink text-left font-normal")}
                >
                  {BENCHES[b].word}
                </th>
              );
              if (!on.length)
                return (
                  <tr key={b}>
                    {head}
                    <td colSpan={2} className={TD}>
                      {mustCover(TODAY_I, k).includes(b) ? (
                        <Mark icon={UserXIcon} state="doing">
                          No one on it
                        </Mark>
                      ) : (
                        <span className="text-cap text-tk-ink-3">
                          Not staffed on the {SHIFTS[k].word.toLowerCase()} shift
                        </span>
                      )}
                    </td>
                  </tr>
                );
              return on.map((x, i) => {
                const cut = cutAt(sc, x);
                const until = cut ?? endOf(x);
                return (
                  <tr key={`${b}${x.id}`} className={cx(i > 0 && "border-tk-line border-t")}>
                    {i === 0 ? head : null}
                    <td className={TD}>
                      {name(x.who)}
                      <span className={cx("text-cap text-tk-ink-3 block pl-7 @md:hidden", NUM)}>
                        Until {until}
                        {cut ? ", then away" : ""}
                      </span>
                    </td>
                    <td className={cx(TD, "hidden text-right @md:table-cell", NUM)}>
                      <span className="text-ui text-tk-ink">{until}</span>
                      {cut ? <span className="text-cap text-tk-ink-3 block">then away</span> : null}
                    </td>
                  </tr>
                );
              });
            })}
            <tr className="bg-tk-sunk">
              <th scope="row" className={cx(TD, "text-ui text-tk-ink text-left font-normal")}>
                On call
              </th>
              <td colSpan={oncall.length ? 1 : 2} className={TD}>
                {oncall.length ? (
                  <span className="flex flex-col gap-1">
                    {oncall.map((x) => (
                      <span key={x.id}>{name(x.who)}</span>
                    ))}
                    <span className="text-cap text-tk-ink-3 pl-7 @md:hidden">
                      By phone, to {SHIFTS.oncall.to} tomorrow
                    </span>
                  </span>
                ) : (
                  <Mark icon={PhoneOffIcon} state="doing">
                    No one holds the phone
                  </Mark>
                )}
              </td>
              {oncall.length ? (
                <td className={cx(TD, "hidden text-right @md:table-cell", NUM)}>
                  <span className="text-ui text-tk-ink">{SHIFTS.oncall.to}</span>
                  <span className="text-cap text-tk-ink-3 block">tomorrow, by phone</span>
                </td>
              ) : null}
            </tr>
          </tbody>
        </table>
        {later.length ? (
          <p className="border-tk-line text-cap text-tk-ink-2 m-0 border-t px-2.5 py-2">
            <span className="text-tk-ink-3">Later today · </span>
            {later.map((l, i) => (
              <span key={`${l.at}${l.what}`}>
                {i ? "; " : ""}
                <span className={NUM}>{l.at}</span> {l.what}
              </span>
            ))}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function GapsPanel({ gaps }: { gaps: Gap[] }) {
  const { setAsk } = useLab();
  const days = [...new Set(gaps.map((g) => g.day))];
  return (
    <section
      id="sched-gaps"
      aria-labelledby="sched-gaps-h"
      className="flex min-w-0 scroll-mt-4 flex-col gap-2"
    >
      <h2 id="sched-gaps-h" className="text-ui text-tk-ink m-0 font-semibold">
        Coverage problems{" "}
        <span className={cx("text-tk-ink-3 font-normal", NUM)}>{gaps.length}</span>
        <span className="text-cap text-tk-ink-3 font-normal"> · today to Sunday</span>
      </h2>
      {gaps.length ? (
        <div className={cx(CARD, "@container")}>
          <table className="w-full border-collapse">
            <caption className="sr-only">Coverage problems, today to Sunday, by day</caption>
            <thead className="border-tk-line border-b">
              <tr>
                <th scope="col" className={TH}>
                  Problem
                </th>
                <th scope="col" className={cx(TH, "hidden @lg:table-cell")}>
                  When
                </th>
                <th scope="col" className={cx(TH, "hidden @lg:table-cell")}>
                  Bench
                </th>
                <th scope="col" className={cx(TH, "text-right")}>
                  <span className="sr-only">Fill</span>
                </th>
              </tr>
            </thead>
            {days.map((d) => (
              <tbody
                key={d}
                className="divide-tk-line border-tk-line divide-y border-t first-of-type:border-t-0"
              >
                <tr className="bg-tk-sunk">
                  <th
                    scope="colgroup"
                    colSpan={4}
                    className="text-cap text-tk-ink px-2.5 py-1 text-left font-semibold"
                  >
                    {d === TODAY_I ? `Today, ${dayShort(d)}` : dayWord(d)}
                    <span className={cx("text-tk-ink-3 font-normal", NUM)}>
                      {" "}
                      · {gaps.filter((g) => g.day === d).length}
                    </span>
                  </th>
                </tr>
                {gaps
                  .filter((g) => g.day === d)
                  .map((g) => (
                    <tr key={g.key}>
                      <th scope="row" className={cx(TD, "text-left font-normal")}>
                        <span className="flex flex-col items-start gap-0.5">
                          <GapMark g={g} />
                          <span className={cx("text-cap text-tk-ink-2 @lg:hidden", NUM)}>
                            {gapTime(g)} · {gapWhere(g)}
                          </span>
                          {g.kind === "part" || g.kind === "single" ? (
                            <span className="text-cap text-tk-ink-3">{g.text}</span>
                          ) : null}
                        </span>
                      </th>
                      <td className={cx(TD, "hidden @lg:table-cell")}>
                        <span className="text-ui text-tk-ink block">{SHIFTS[g.shift].word}</span>
                        <span className={cx("text-cap text-tk-ink-3 block", NUM)}>
                          {gapHours(g)}
                        </span>
                      </td>
                      <td className={cx(TD, "text-ui text-tk-ink hidden @lg:table-cell")}>
                        {gapWhere(g)}
                      </td>
                      <td className={cx(TD, "text-right")}>
                        <Button
                          size="s"
                          aria-label={`Fill: ${GAP_WORD[g.kind]}, ${gapWhere(g)}, ${dayWord(g.day)}`}
                          onClick={() =>
                            setAsk({
                              kind: "sc_shift",
                              who: "",
                              day: g.day,
                              bench: g.bench,
                              shift: g.shift,
                            })
                          }
                        >
                          Fill
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
      ) : (
        <p className={cx(CARD, "text-cap text-tk-ink-3 m-0 px-3 py-2")}>
          Every bench has an authorised person on every shift, today to Sunday.
        </p>
      )}
    </section>
  );
}

/* ─── The roster: bench by shift by day, after the pharmacy roster ──────────────────────────────── */

const ROW_TH = "px-3 py-1.5 text-left align-top";
const DOW3 = (d: number) => dayShort(d).split(" ")[0]!;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One person on a slot: picture, name and role, or what is wrong with their place there, in a word. */
function PersonChip({ x, bench }: { x: RotaShift; bench?: BenchId }) {
  const { s, setAsk } = useLab();
  const flag = slotFlag(s, x, bench);
  const fit = bench ? canWork(s, x.who, bench) : undefined;
  return (
    <button
      type="button"
      onClick={() => setAsk({ kind: "sc_shift", who: x.who, day: x.day })}
      aria-label={`${x.who}, ${dayWord(x.day)}, ${SHIFTS[x.kind].word.toLowerCase()}${bench ? `, ${BENCHES[bench].word}` : ""}${flag ? `: ${flag}${fit && !fit.ok ? ` (${fit.why.join("; ")})` : ""}` : ""}. Open the day`}
      className={cx(
        "bg-tk-surface rounded-ctl hover:bg-tk-hover ease-tk flex w-full min-w-0 items-start gap-1.5 border px-1.5 py-1 text-left transition-colors duration-100 motion-reduce:transition-none",
        flag ? "border-tk-ink-2" : "border-tk-line",
        FOCUS,
      )}
    >
      <Avatar name={x.who} size="s" />
      <span className="flex min-w-0 flex-col">
        <span className="text-cap text-tk-ink font-medium break-words">{x.who}</span>
        {flag ? (
          <span className="text-micro text-tk-ink flex items-start gap-1 font-medium">
            <CircleAlertIcon {...ICON} className="mt-px size-3 shrink-0" />
            {flag}
          </span>
        ) : (
          <span className="text-micro text-tk-ink-3">{roleOf(x.who)}</span>
        )}
      </span>
    </button>
  );
}

/** The lead's way into an empty or uncovered slot. */
function FillButton({
  day,
  bench,
  shift,
  what,
}: {
  day: number;
  bench?: BenchId;
  shift: ShiftKind;
  what: string;
}) {
  const { lead, setAsk } = useLab();
  if (!lead || day < TODAY_I) return null;
  return (
    <button
      type="button"
      aria-label={`Fill ${what}, ${dayWord(day)}`}
      onClick={() => setAsk({ kind: "sc_shift", who: "", day, bench, shift })}
      className={cx(
        "text-cap text-tk-ink-2 hover:text-tk-ink hover:bg-tk-hover rounded-ctl border-tk-line ease-tk flex min-h-7 w-full items-center justify-center gap-1 border transition-colors duration-100 motion-reduce:transition-none",
        FOCUS,
      )}
    >
      <PlusIcon {...ICON} className="size-3.5" />
      Fill
    </button>
  );
}

/** One bench's shift on one day: who is on it, the problem it has, and the way to fill it. */
function SlotCell({ day, bench, k }: { day: number; bench: BenchId; k: WorkShift }) {
  const { s } = useLab();
  const sc = schedOf(s);
  const on = onSlot(sc, day, k, bench);
  const gaps = gapsOn(s, day).filter((g) => g.shift === k && g.bench === bench && ahead(g));
  const shiftEmpty = gapsOn(s, day).some((g) => g.shift === k && g.kind === "empty");
  const needed = mustCover(day, k).includes(bench);
  const what = `${BENCHES[bench].word}, ${SHIFTS[k].word.toLowerCase()} shift`;
  return (
    <span className="flex flex-col gap-1">
      {on.map((x) => (
        <PersonChip key={x.id} x={x} bench={bench} />
      ))}
      {gaps.map((g) => (
        <GapMark key={g.key} g={g} short />
      ))}
      {!on.length && !gaps.length && day >= TODAY_I ? (
        <span className="text-micro text-tk-ink-3">
          {!needed ? "Not needed" : shiftEmpty ? "Shift empty" : "Nobody yet"}
        </span>
      ) : null}
      {gaps.length ? <FillButton day={day} bench={bench} shift={k} what={what} /> : null}
    </span>
  );
}

/** The day's leave and training, as the pharmacy roster's "Leave and off" row. */
function AwayCell({ day }: { day: number }) {
  const { s } = useLab();
  const list = schedOf(s).away.filter((a) => a.day === day);
  return (
    <span className="flex flex-col items-start gap-1">
      {list.map((a) => (
        <Mark key={a.id}>
          {a.who.split(" ")[0]} · {AWAY_WORD[a.kind].toLowerCase()}
          {a.from ? ` from ${a.from}` : ""}
        </Mark>
      ))}
    </span>
  );
}

function OnCallCell({ day }: { day: number }) {
  const { s } = useLab();
  const sc = schedOf(s);
  const on = sc.shifts.filter((x) => x.day === day && x.kind === "oncall");
  const gap = gapsOn(s, day).find((g) => g.kind === "oncall" && ahead(g));
  return (
    <span className="flex flex-col gap-1">
      {on.map((x) => (
        <PersonChip key={x.id} x={x} />
      ))}
      {gap ? <GapMark g={gap} short /> : null}
      {gap ? <FillButton day={day} shift="oncall" what="the on-call phone" /> : null}
    </span>
  );
}

/** Problems that belong to a whole shift, not a bench: a shift with nobody, one person alone at night. */
function ShiftGapsCell({ day }: { day: number }) {
  const { s } = useLab();
  const gaps = gapsOn(s, day).filter(
    (g) => (g.kind === "empty" || g.kind === "single") && ahead(g),
  );
  return (
    <span className="flex flex-col items-start gap-1">
      {gaps.map((g) => (
        <span key={g.key} className="flex w-full flex-col items-start gap-1">
          <GapMark g={g} short />
          <FillButton
            day={day}
            shift={g.shift}
            what={`the ${SHIFTS[g.shift].word.toLowerCase()} shift`}
          />
        </span>
      ))}
      {!gaps.length && day >= TODAY_I ? (
        <span className="text-micro text-tk-ink-3">None</span>
      ) : null}
    </span>
  );
}

function RosterPanel() {
  const { s, lead, setAsk, setView, go } = useLab();
  const sc = schedOf(s);
  const [wk, setWk] = useState(0);
  const [day, setDay] = useState(TODAY_I);
  const [benchF, setBenchF] = useState<BenchId | "all">("all");
  const first = wk * 7;
  const days = weekDays(first);
  const benches = BENCH_IDS.filter((b) => benchF === "all" || b === benchF);
  const { gaps, unauth, away } = weekChecks(s, first);
  const shownDay = days.includes(day) ? day : first;
  const load = loadOf(sc, first).filter((r) => r.total);
  const today = (d: number) => d === TODAY_I;
  const status =
    gaps.length || unauth.length || away.length
      ? [
          gaps.length ? `${plural(gaps.length, "coverage problem")}` : "",
          unauth.length
            ? `${plural(unauth.length, "bench", "benches")} with someone not authorised on it: ${unauth.map((u) => `${u.x.who} on ${BENCHES[u.b].word}, ${DOW3(u.x.day)}`).join("; ")}`
            : "",
          away.length
            ? `${plural(away.length, "shift")} cut by leave or training: ${away.map((x) => `${x.who.split(" ")[0]} ${DOW3(x.day)}`).join(", ")}`
            : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "Every bench has an authorised person on every shift it must cover, and no one is rostered while away.";
  return (
    <>
      <Panel title="Rota" aside="Bench by shift, day by day">
        <div className="flex flex-col gap-2 py-2">
          <div className="flex flex-wrap items-center gap-2 px-3">
            <IconButton
              label="Previous week"
              size="s"
              disabledReason={wk <= 0 ? "No earlier week in the rota" : undefined}
              onClick={() => setWk(wk - 1)}
            >
              <ChevronLeftIcon {...ICON} className="size-4" />
            </IconButton>
            <h2 id="sched-week" className="text-ui text-tk-ink m-0 font-medium">
              {WEEK_WORD[wk]}
            </h2>
            <IconButton
              label="Next week"
              size="s"
              disabledReason={wk >= 1 ? "No later week in the rota" : undefined}
              onClick={() => setWk(wk + 1)}
            >
              <ChevronRightIcon {...ICON} className="size-4" />
            </IconButton>
            <Button
              size="s"
              tone="ghost"
              onClick={() => {
                setWk(0);
                setDay(TODAY_I);
              }}
            >
              Today
            </Button>
            <Select
              aria-label="Show bench"
              value={benchF}
              onChange={(e) => setBenchF(e.target.value as BenchId | "all")}
              className="w-48"
            >
              <option value="all">All benches</option>
              {BENCH_IDS.map((b) => (
                <option key={b} value={b}>
                  {BENCHES[b].word}
                </option>
              ))}
            </Select>
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
              <Tag state={wk ? "todo" : "done"}>{wk ? "Draft" : "In use"}</Tag>
              <Button size="s" onClick={() => setAsk({ kind: "sc_print", week: wk as 0 | 1 })}>
                Print this week
              </Button>
              <Button
                size="s"
                disabledReason={lead ? undefined : LEAD_ONLY}
                onClick={() => setAsk({ kind: "sc_shift", who: "", day: shownDay })}
              >
                Change a day
              </Button>
            </span>
          </div>
          <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t px-3 pt-2">
            <span className="text-cap text-tk-ink-3">Made by</span>
            <span className="flex items-center gap-1.5">
              <Avatar name={LEAD_NAME} size="s" />
              <span className="text-ui text-tk-ink">{LEAD_NAME}</span>
              <span className="text-cap text-tk-ink-3">{roleOf(LEAD_NAME)}</span>
            </span>
            <span className="text-cap text-tk-ink-3 min-w-0 basis-60">
              Every change goes to the rota&apos;s history and the audit trail.
            </span>
            <span className="ml-auto">
              <Button size="s" tone="ghost" onClick={() => setView("schedule", "swaps")}>
                Swaps, leave and changes
              </Button>
            </span>
          </div>
          <div
            role="group"
            aria-label="Rules that apply here"
            className="border-tk-line flex flex-wrap items-center gap-1.5 border-t px-3 pt-2"
          >
            <span className="text-cap text-tk-ink-3 pr-1">Rules</span>
            {[
              { label: "Who can work where", open: () => setView("schedule", "cover") },
              { label: "Equipment authorisations", open: () => go("equipment", "register") },
              { label: "Staff competency", open: () => go("quality", "staff") },
            ].map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={r.open}
                className={cx(
                  "border-tk-line text-ui text-tk-ink rounded-ctl hover:bg-tk-hover ease-tk inline-flex min-h-7 items-center gap-1.5 border px-2 transition-colors duration-100 motion-reduce:transition-none",
                  FOCUS,
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <p role="status" className="text-cap text-tk-ink-2 m-0 px-3">
            {wk === 0 ? "Today to Sunday: " : "Next week: "}
            {status}
          </p>
        </div>

        {/* Week grid: wide containers. */}
        <div className="@container">
          <div className="hidden overflow-x-auto @3xl:block">
            <table className="w-full min-w-[56rem] table-fixed border-collapse">
              <caption className="sr-only">
                Rota, {WEEK_WORD[wk]}: who is on each bench, shift by shift
              </caption>
              <colgroup>
                <col className="w-36" />
                {days.map((d) => (
                  <col key={d} />
                ))}
              </colgroup>
              <thead className="border-tk-line border-y">
                <tr>
                  <th scope="col" className={cx(TH, "px-3")}>
                    <span className="sr-only">Bench and shift</span>
                  </th>
                  {days.map((d) => {
                    const n = d >= TODAY_I ? gapsOn(s, d).filter(ahead).length : 0;
                    return (
                      <th
                        key={d}
                        scope="col"
                        className={cx(TH, "px-1.5", today(d) && "bg-tk-sunk")}
                      >
                        <span className="flex flex-col">
                          <span
                            className={cx(
                              "text-ui",
                              today(d) ? "text-tk-ink font-semibold" : "text-tk-ink-2",
                              NUM,
                            )}
                          >
                            {dayShort(d)}
                          </span>
                          <span className="text-micro text-tk-ink-3 font-normal">
                            {[today(d) ? "Today" : "", n ? plural(n, "problem") : ""]
                              .filter(Boolean)
                              .join(" · ") || (d < TODAY_I ? "Past" : "Covered")}
                          </span>
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                <tr className="border-tk-line border-b">
                  <th scope="row" className={cx(ROW_TH, "text-cap text-tk-ink-3 font-medium")}>
                    Leave and training
                  </th>
                  {days.map((d) => (
                    <td key={d} className={cx("px-1.5 py-1 align-top", today(d) && "bg-tk-sunk")}>
                      <AwayCell day={d} />
                    </td>
                  ))}
                </tr>
                {benches.map((b) => (
                  <Fragment key={b}>
                    <tr className="border-tk-line border-b">
                      <th
                        scope="colgroup"
                        colSpan={8}
                        className="text-ui text-tk-ink bg-tk-sunk px-3 py-1 text-left font-semibold"
                      >
                        {BENCHES[b].word}
                      </th>
                    </tr>
                    {benchRows(sc, b, first).map((k) => (
                      <tr key={k} className="border-tk-line border-b">
                        <th scope="row" className={ROW_TH}>
                          <span className="flex flex-col">
                            <span className="text-ui text-tk-ink font-medium">
                              {SHIFTS[k].word}
                            </span>
                            <span className={cx("text-micro text-tk-ink-3", NUM)}>
                              {shiftTime(k)}
                            </span>
                          </span>
                        </th>
                        {days.map((d) => (
                          <td
                            key={d}
                            className={cx("px-1.5 py-1 align-top", today(d) && "bg-tk-sunk")}
                          >
                            <SlotCell day={d} bench={b} k={k} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
                <tr className="border-tk-line border-b">
                  <th
                    scope="colgroup"
                    colSpan={8}
                    className="text-ui text-tk-ink bg-tk-sunk px-3 py-1 text-left font-semibold"
                  >
                    The whole lab
                  </th>
                </tr>
                <tr className="border-tk-line border-b">
                  <th scope="row" className={ROW_TH}>
                    <span className="flex flex-col">
                      <span className="text-ui text-tk-ink font-medium">On call</span>
                      <span className={cx("text-micro text-tk-ink-3", NUM)}>
                        {shiftTime("oncall")}
                      </span>
                    </span>
                  </th>
                  {days.map((d) => (
                    <td key={d} className={cx("px-1.5 py-1 align-top", today(d) && "bg-tk-sunk")}>
                      <OnCallCell day={d} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className={ROW_TH}>
                    <span className="flex flex-col">
                      <span className="text-ui text-tk-ink font-medium">Whole shift</span>
                      <span className="text-micro text-tk-ink-3">Nobody on, or alone at night</span>
                    </span>
                  </th>
                  {days.map((d) => (
                    <td key={d} className={cx("px-1.5 py-1 align-top", today(d) && "bg-tk-sunk")}>
                      <ShiftGapsCell day={d} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Day list: narrow containers, one day at a time. */}
          <div className="flex flex-col gap-2 pb-2 @3xl:hidden">
            <div role="group" aria-label="Day" className="grid grid-cols-7 gap-1 px-3">
              {days.map((d) => {
                const n = d >= TODAY_I ? gapsOn(s, d).filter(ahead).length : 0;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={shownDay === d}
                    aria-label={`${dayWord(d)}${today(d) ? ", today" : ""}${n ? `, ${plural(n, "coverage problem")}` : ""}`}
                    onClick={() => setDay(d)}
                    className={cx(
                      "rounded-ctl ease-tk flex min-h-11 flex-col items-center py-1 transition-colors duration-100 motion-reduce:transition-none",
                      shownDay === d
                        ? "bg-tk-sunk text-tk-ink font-medium"
                        : "text-tk-ink-2 hover:bg-tk-hover",
                      FOCUS,
                    )}
                  >
                    <span className="text-micro">{DOW3(d)}</span>
                    <span className={cx("text-ui", NUM)}>{7 + d}</span>
                    <span aria-hidden className={cx("text-micro text-tk-ink-3", NUM)}>
                      {n ? `${n}` : today(d) ? "Today" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
            <span className="text-cap text-tk-ink-3 px-3">
              {dayWord(shownDay)}
              {today(shownDay) ? ", today" : ""}. A number under a day is its coverage problems.
            </span>
            {schedOf(s).away.some((a) => a.day === shownDay) ? (
              <section aria-label="Leave and training" className="border-tk-line border-t">
                <h3 className="text-ui text-tk-ink bg-tk-sunk m-0 px-3 py-1 font-semibold">
                  Leave and training
                </h3>
                <div className="px-3 py-1.5">
                  <AwayCell day={shownDay} />
                </div>
              </section>
            ) : null}
            {benches.map((b) => (
              <section key={b} aria-label={BENCHES[b].word} className="border-tk-line border-t">
                <h3 className="text-ui text-tk-ink bg-tk-sunk m-0 px-3 py-1 font-semibold">
                  {BENCHES[b].word}
                </h3>
                {benchRows(sc, b, first).map((k) => (
                  <div
                    key={k}
                    className="border-tk-line flex flex-col gap-1 border-b px-3 py-1.5 last:border-b-0"
                  >
                    <span className="text-cap text-tk-ink-2 font-medium">
                      {SHIFTS[k].word}{" "}
                      <span className={cx("text-tk-ink-3 font-normal", NUM)}>{shiftTime(k)}</span>
                    </span>
                    <SlotCell day={shownDay} bench={b} k={k} />
                  </div>
                ))}
              </section>
            ))}
            <section aria-label="The whole lab" className="border-tk-line border-t">
              <h3 className="text-ui text-tk-ink bg-tk-sunk m-0 px-3 py-1 font-semibold">
                The whole lab
              </h3>
              <div className="border-tk-line flex flex-col gap-1 border-b px-3 py-1.5">
                <span className="text-cap text-tk-ink-2 font-medium">
                  On call{" "}
                  <span className={cx("text-tk-ink-3 font-normal", NUM)}>
                    {shiftTime("oncall")}
                  </span>
                </span>
                <OnCallCell day={shownDay} />
              </div>
              <div className="flex flex-col gap-1 px-3 py-1.5">
                <span className="text-cap text-tk-ink-2 font-medium">Whole shift</span>
                <ShiftGapsCell day={shownDay} />
              </div>
            </section>
          </div>
        </div>
        <p className="border-tk-line text-cap text-tk-ink-3 m-0 border-t px-3 py-2">
          {SHIFT_NOTE}.
        </p>
      </Panel>
      <section aria-labelledby="sched-load" className="flex flex-col gap-1.5">
        <h2 id="sched-load" className="text-ui text-tk-ink m-0 font-semibold">
          Who carries the load
          <span className="text-cap text-tk-ink-3 font-normal"> · {WEEK_WORD[wk]}</span>
        </h2>
        <div className={cx(CARD, "@container overflow-x-auto")}>
          <table className="w-full border-collapse">
            <caption className="sr-only">Shifts per person, {WEEK_WORD[wk]}</caption>
            <thead className="border-tk-line border-b">
              <tr>
                <th scope="col" className={TH}>
                  Person
                </th>
                {["Day", "Evening", "Night", "On call", "Weekend", "Total"].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={cx(TH, "text-right", i < 4 && "hidden @lg:table-cell")}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-tk-line divide-y">
              {load
                .sort((a, b) => b.total - a.total)
                .map((r) => (
                  <tr key={r.name}>
                    <th scope="row" className={cx(TD, "text-left font-normal")}>
                      <span className="flex items-center gap-2">
                        <Avatar name={r.name} size="s" />
                        <span className="flex min-w-0 flex-col">
                          <span className="text-ui text-tk-ink">{r.name}</span>
                          <span className="text-cap text-tk-ink-3">{r.role}</span>
                        </span>
                      </span>
                    </th>
                    {[r.day, r.evening, r.night, r.oncall, r.weekend, r.total].map((v, i) => (
                      <td
                        key={i}
                        className={cx(
                          TD,
                          "text-ui text-right",
                          NUM,
                          i === 5 ? "text-tk-ink font-medium" : "text-tk-ink-2",
                          i < 4 && "hidden @lg:table-cell",
                        )}
                      >
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <span className="text-cap text-tk-ink-3">
          On call counts as a shift. Weekend is Saturday and Sunday.
        </span>
      </section>
    </>
  );
}

/* ─── The lab calendar ───────────────────────────────────────────────────────────────────────────── */

type Span = "day" | "week";
const SORT = (a: Job, b: Job) =>
  a.day - b.day || (a.at ?? "99").localeCompare(b.at ?? "99") || a.what.localeCompare(b.what);

function CalendarView() {
  const { s, me } = useLab();
  const [span, setSpan] = useState<Span>("day");
  const [bench, setBench] = useState<BenchId | "">("");
  const [who, setWho] = useState("");
  const [st, setSt] = useState<JobState | "">("");
  const all = labJobs(s, 7);
  const inWindow = all.filter((j) => j.day <= TODAY_I + 6);
  const later = all.filter((j) => j.day > TODAY_I + 6).sort(SORT);
  const base = inWindow.filter((j) => span === "week" || j.day === TODAY_I);
  const whoOf = (j: Job) => jobWho(s, j);
  const pick = (j: Job) =>
    (!bench || j.bench === bench) &&
    (!who || (j.person ?? "").includes(who) || whoOf(j).name === who) &&
    (!st || j.state === st);
  const rows = base.filter(pick).sort(SORT);
  const n = (x: JobState) => base.filter((j) => j.state === x).length;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Segments<Span>
          label="Calendar span"
          value={span}
          onChange={setSpan}
          options={[
            { value: "day", label: "Today" },
            { value: "week", label: "Next 7 days" },
          ]}
        />
        <FilterChip
          label="Overdue"
          n={n("overdue")}
          on={st === "overdue"}
          onClick={() => setSt(st === "overdue" ? "" : "overdue")}
        />
        <FilterChip
          label="Due"
          n={n("due")}
          on={st === "due"}
          onClick={() => setSt(st === "due" ? "" : "due")}
        />
        <FilterChip
          label="Done"
          n={n("done")}
          on={st === "done"}
          onClick={() => setSt(st === "done" ? "" : "done")}
        />
        <FilterChip label="My jobs" on={who === me} onClick={() => setWho(who === me ? "" : me)} />
      </div>
      <div className="grid gap-3 @xl:grid-cols-2">
        <PickField<BenchId>
          label="Section"
          value={bench}
          onChange={setBench}
          placeholder="Every section"
          options={BENCH_IDS.map((b) => ({ value: b, label: BENCHES[b].word }))}
        />
        <PickField<string>
          label="Person"
          value={who}
          onChange={setWho}
          placeholder="Everyone"
          options={PEOPLE.map((p) => ({
            value: p.name,
            label: p.name === me ? `${p.name} (you)` : p.name,
          }))}
        />
      </div>
      {span === "day" ? (
        <JobTable title={`Today, ${dayWord(TODAY_I)}`} jobs={rows} />
      ) : (
        Array.from({ length: 7 }, (_, i) => TODAY_I + i).map((d) => (
          <JobTable
            key={d}
            title={
              d === TODAY_I
                ? `Today, ${dayWord(d)}`
                : `${dayWord(d)}${weekend(d) ? " (weekend)" : ""}`
            }
            jobs={rows.filter((j) => j.day === d)}
          />
        ))
      )}
      {span === "week" ? (
        <JobTable title="Later, to the middle of January" jobs={later.filter(pick)} later />
      ) : null}
      <span className="text-cap text-tk-ink-3">
        {JOB_SETTINGS.rider}. {JOB_SETTINGS.count}. QC and kit controls: every day before patients,
        from the QC plans. Who does a job comes from the rota&apos;s person on its bench at its
        time.
      </span>
    </>
  );
}

function JobTable({ title, jobs, later }: { title: string; jobs: Job[]; later?: boolean }) {
  const { s, go } = useLab();
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h2 className="text-ui text-tk-ink m-0 font-semibold">
        {title} <span className={cx("text-tk-ink-3 font-normal", NUM)}>{jobs.length}</span>
      </h2>
      {jobs.length ? (
        <div className={cx(CARD, "@container")}>
          <table className="w-full border-collapse">
            <thead className="border-tk-line border-b">
              <tr>
                <th scope="col" className={cx(TH, "w-16 @md:w-20")}>
                  {later ? "Date" : "When"}
                </th>
                <th scope="col" className={TH}>
                  Job
                </th>
                <th scope="col" className={cx(TH, "hidden @2xl:table-cell")}>
                  Who
                </th>
                <th scope="col" className={cx(TH, "hidden @md:table-cell")}>
                  Status
                </th>
                <th scope="col" className={cx(TH, "text-right")}>
                  <span className="sr-only">Go there</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-tk-line divide-y">
              {jobs.map((j) => {
                const w = jobWho(s, j);
                const status = <Tag state={JOB_TAG[j.state]}>{JOB_WORD[j.state]}</Tag>;
                return (
                  <tr key={j.key}>
                    <td className={cx(TD, "text-cap text-tk-ink-2", NUM)}>
                      {later ? (j.date ?? dayWord(j.day)) : (j.at ?? "Any time")}
                    </td>
                    <th scope="row" className={cx(TD, "text-left font-normal")}>
                      <span className="text-ui text-tk-ink block">{j.what}</span>
                      <span className="text-cap text-tk-ink-3 block">
                        {KIND_WORD[j.kind]} · {j.where}
                      </span>
                      {j.note ? (
                        <span className="text-cap text-tk-ink-2 block">{j.note}</span>
                      ) : null}
                      <span className="text-cap text-tk-ink-2 mt-0.5 flex flex-wrap items-center gap-1.5 @2xl:hidden">
                        {w.gap ? <Tag state="doing">{w.word}</Tag> : w.word}
                        <span className="@md:hidden">{status}</span>
                      </span>
                    </th>
                    <td className={cx(TD, "text-cap text-tk-ink-2 hidden @2xl:table-cell")}>
                      {w.gap ? <Tag state="doing">{w.word}</Tag> : w.word}
                    </td>
                    <td className={cx(TD, "hidden @md:table-cell")}>{status}</td>
                    <td className={cx(TD, "text-right")}>
                      <Button
                        size="s"
                        tone="ghost"
                        aria-label={`Go there: ${j.what}`}
                        onClick={() => go(...j.go)}
                      >
                        <span className="@md:hidden">Go</span>
                        <span className="hidden @md:inline">Go there</span>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={cx(CARD, "text-cap text-tk-ink-3 m-0 px-3 py-2")}>Nothing scheduled here.</p>
      )}
    </section>
  );
}

/* ─── Who can work where ─────────────────────────────────────────────────────────────────────────── */

function CoverView() {
  const { s, go } = useLab();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-cap text-tk-ink-3 min-w-0 flex-1">
          A person goes on a bench only when they are authorised on its instruments and their
          competency is in date.
        </span>
        <Button size="s" onClick={() => go("equipment", "register")}>
          Equipment authorisations
        </Button>
        <Button size="s" onClick={() => go("quality", "staff")}>
          Competency
        </Button>
      </div>
      <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
        {BENCH_IDS.map((b) => {
          const fits = PEOPLE.map((p) => ({ p, f: canWork(s, p.name, b) }));
          const yes = fits.filter((x) => x.f.ok);
          const no = fits.filter((x) => !x.f.ok);
          const eq = BENCHES[b].eq
            .map((id) => s.equipment.find((e) => e.id === id)?.name)
            .filter(Boolean);
          return (
            <li
              key={b}
              className="grid gap-x-4 gap-y-1.5 px-3 py-2.5 @3xl:grid-cols-[12rem_1fr_1fr]"
            >
              <span className="flex flex-col">
                <span className="text-ui text-tk-ink font-medium">{BENCHES[b].word}</span>
                <span className="text-cap text-tk-ink-3">
                  {eq.length ? `Needs: ${eq.join(", ")}` : "No instrument authorisation needed"}
                </span>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-cap text-tk-ink-3">Can work here · {yes.length}</span>
                <span className="text-cap text-tk-ink">
                  {yes.length ? yes.map((x) => x.p.name).join(", ") : "No one"}
                </span>
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-cap text-tk-ink-3">Cannot, yet · {no.length}</span>
                {no.length ? (
                  no.map((x) => (
                    <span key={x.p.name} className="text-cap text-tk-ink-2">
                      <span className="text-tk-ink">{x.p.name}</span>: {x.f.why.join("; ")}
                    </span>
                  ))
                ) : (
                  <span className="text-cap text-tk-ink-2">Everyone can</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ─── Swaps, leave and changes ───────────────────────────────────────────────────────────────────── */

function SwapsView() {
  const { s, lead, setAsk, mut, me, say } = useLab();
  const sc = schedOf(s);
  const swaps = [...sc.swaps].sort(
    (a, b) => (a.state === "asked" ? 0 : 1) - (b.state === "asked" ? 0 : 1),
  );
  const away = [...sc.away].sort((a, b) => a.day - b.day);
  return (
    <>
      <section aria-labelledby="sw-h" className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="sw-h" className="text-ui text-tk-ink m-0 font-semibold">
            Swap requests{" "}
            <span className={cx("text-tk-ink-3 font-normal", NUM)}>{swaps.length}</span>
          </h2>
          <span className="ml-auto">
            <Button size="s" onClick={() => setAsk({ kind: "sc_swap" })}>
              Ask for a swap
            </Button>
          </span>
        </div>
        <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
          {swaps.map((w) => (
            <li key={w.id} className="flex flex-wrap items-start gap-x-3 gap-y-1.5 px-3 py-2.5">
              <span className="flex min-w-0 flex-1 basis-72 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Tag state={w.state === "asked" ? "doing" : "done"}>{SWAP_WORD[w.state]}</Tag>
                  <span className="text-ui text-tk-ink">
                    {w.by} {w.words[1] ? "swaps with" : "asks cover from"} {w.to}
                  </span>
                </span>
                <span className="text-cap text-tk-ink-2">
                  {w.by.split(" ")[0]}&apos;s: {w.words[0]}
                </span>
                {w.words[1] ? (
                  <span className="text-cap text-tk-ink-2">
                    {w.to.split(" ")[0]}&apos;s: {w.words[1]}
                  </span>
                ) : null}
                <span className="text-cap text-tk-ink-3">
                  “{w.why}” · asked {w.at}
                  {w.decided
                    ? ` · ${w.state === "approved" ? "approved" : "declined"} by ${w.decided.by}, ${w.decided.at}${w.decided.note ? `: ${w.decided.note}` : ""}`
                    : ""}
                </span>
              </span>
              {w.state === "asked" ? (
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  onClick={() => setAsk({ kind: "sc_decide", id: w.id })}
                >
                  Decide
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="aw-h" className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="aw-h" className="text-ui text-tk-ink m-0 font-semibold">
            Leave and training{" "}
            <span className={cx("text-tk-ink-3 font-normal", NUM)}>{away.length}</span>
          </h2>
          <span className="ml-auto">
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "sc_away" })}
            >
              Add leave or training
            </Button>
          </span>
        </div>
        <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
          {away.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2">
              <span className="flex min-w-0 flex-1 basis-60 flex-col">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Tag>{AWAY_WORD[a.kind]}</Tag>
                  <span className="text-ui text-tk-ink">{a.who}</span>
                </span>
                <span className="text-cap text-tk-ink-2">
                  {dayWord(a.day)}
                  {a.from ? ` from ${a.from}` : ", all day"} · {a.what} · approved by {a.by}
                </span>
              </span>
              {a.day >= TODAY_I ? (
                <Button
                  size="s"
                  tone="ghost"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  onClick={() => {
                    mut((d) => {
                      d.sched!.away = d.sched!.away.filter((x) => x.id !== a.id);
                      rotaLogRemove(d, me, a);
                    });
                    say(`${AWAY_WORD[a.kind]} removed: ${a.who}, ${dayWord(a.day)}.`);
                  }}
                >
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="ch-h" className="flex flex-col gap-1.5">
        <h2 id="ch-h" className="text-ui text-tk-ink m-0 font-semibold">
          Change history{" "}
          <span className={cx("text-tk-ink-3 font-normal", NUM)}>{sc.changes.length}</span>
        </h2>
        <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
          {sc.changes.map((c) => (
            <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2">
              <span className={cx("text-cap text-tk-ink-3 w-28 shrink-0", NUM)}>
                {c.ago === 0 ? "Today" : dayWord(TODAY_I - c.ago)} {c.at}
              </span>
              <span className="text-ui text-tk-ink min-w-0 flex-1 basis-60">{c.what}</span>
              <span className="text-cap text-tk-ink-3">{c.who}</span>
            </li>
          ))}
        </ul>
        <span className="text-cap text-tk-ink-3">
          Changes made here also go to the audit trail, under Set-up.
        </span>
      </section>
    </>
  );
}

function rotaLogRemove(d: LabState, me: string, a: RotaAway) {
  rotaLog(
    d,
    me,
    `Removed ${AWAY_WORD[a.kind].toLowerCase()}`,
    `${a.who}, ${dayWord(a.day)}${a.from ? ` from ${a.from}` : ""}`,
  );
}
