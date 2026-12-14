/**
 * Schedule: the lab's staff rota and its calendar of jobs. The rota is a week grid of shifts per person with the
 * benches each shift covers, the coverage problems it leaves (a word, never colour alone), who is on now (the same
 * list Today shows), who may work where (from Equipment authorisations and Quality competency), and the swaps,
 * leave, training and changes. The calendar lists every scheduled job the desk already holds, each with its time,
 * who does it from the rota, its state from the source data and a way to the page that does it.
 */
import type { LabState } from "./lab-data";
import type { BenchId, Gap, Job, JobState, RotaAway, RotaShift } from "./lab-schedule-data";
import { useState } from "react";
import {
  CalendarClockIcon,
  ChevronRightIcon,
  ClockIcon,
  RepeatIcon,
  UsersIcon,
} from "lucide-react";

import { Button, cx, ICON, NUM, Segments, Tag } from "@/components/tether-kit";
import { PickField, Views } from "./desk-frame";
import { CARD, Figures, FilterChip, OnShift } from "./desk-parts";
import { LEAD_ONLY, NOW, useLab } from "./lab-data";
import {
  AWAY_WORD,
  awayOf,
  BENCH_IDS,
  BENCHES,
  canWork,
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
  mins,
  onBench,
  onNow,
  PEOPLE,
  REST_OF_WEEK,
  roleOf,
  rotaLog,
  schedOf,
  SHIFT_NOTE,
  SHIFTS,
  startOf,
  SWAP_WORD,
  TODAY_I,
  WEEK_WORD,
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
  const [week, setWeek] = useState<"0" | "1">("0");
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
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <NowPanel />
        <GapsPanel gaps={ahead} />
      </div>
      <section aria-labelledby="sched-week" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="sched-week" className="text-ui text-tk-ink m-0 font-semibold">
            {WEEK_WORD[Number(week)]}
          </h2>
          {week === "1" ? <Tag>Draft</Tag> : null}
          <span className="ml-auto">
            <Segments<"0" | "1">
              label="Week"
              value={week}
              onChange={setWeek}
              options={[
                { value: "0", label: "This week" },
                { value: "1", label: "Next week" },
              ]}
            />
          </span>
        </div>
        <div className="@container">
          <div className="hidden @3xl:block">
            <WeekGrid first={Number(week) * 7} />
          </div>
          <div className="@3xl:hidden">
            <DayList key={week} first={Number(week) * 7} />
          </div>
        </div>
        <span className="text-cap text-tk-ink-3">
          {SHIFTS.day.word} {SHIFTS.day.from} – {SHIFTS.day.to} · {SHIFTS.evening.word}{" "}
          {SHIFTS.evening.from} – {SHIFTS.evening.to} · {SHIFTS.night.word} {SHIFTS.night.from} –{" "}
          {SHIFTS.night.to} · on call 24 h from {SHIFTS.oncall.from}. {SHIFT_NOTE}.
        </span>
      </section>
    </>
  );
}

function NowPanel() {
  const { s, me } = useLab();
  const now = onNow(s);
  const t = mins(NOW.time);
  return (
    <section
      id="sched-now"
      aria-labelledby="sched-now-h"
      className="flex min-w-0 scroll-mt-4 flex-col gap-2"
    >
      <h2 id="sched-now-h" className="text-ui text-tk-ink m-0 font-semibold">
        Who&apos;s on now <span className={cx("text-tk-ink-3 font-normal", NUM)}>{now.length}</span>
      </h2>
      <OnShift people={now} me={me} />
      <div className={CARD}>
        <table className="w-full border-collapse">
          <caption className="sr-only">Benches now, {NOW.time}</caption>
          <thead className="border-tk-line border-b">
            <tr>
              <th scope="col" className={TH}>
                Bench
              </th>
              <th scope="col" className={TH}>
                On it at {NOW.time}
              </th>
            </tr>
          </thead>
          <tbody className="divide-tk-line divide-y">
            {BENCH_IDS.map((b) => {
              const on = onBench(s, TODAY_I, t, b);
              return (
                <tr key={b}>
                  <th scope="row" className={cx(TD, "text-ui text-tk-ink text-left font-normal")}>
                    {BENCHES[b].word}
                  </th>
                  <td className={cx(TD, "text-cap text-tk-ink-2")}>
                    {on.length ? (
                      on
                        .map((x) => {
                          const cut = cutAt(schedOf(s), x);
                          return cut ? `${x.who} (to ${cut})` : x.who;
                        })
                        .join(", ")
                    ) : (
                      <Tag state="doing">No one</Tag>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GapsPanel({ gaps }: { gaps: Gap[] }) {
  const { setAsk } = useLab();
  return (
    <section
      id="sched-gaps"
      aria-labelledby="sched-gaps-h"
      className="flex min-w-0 scroll-mt-4 flex-col gap-2"
    >
      <h2 id="sched-gaps-h" className="text-ui text-tk-ink m-0 font-semibold">
        Coverage problems, today to Sunday{" "}
        <span className={cx("text-tk-ink-3 font-normal", NUM)}>{gaps.length}</span>
      </h2>
      {gaps.length ? (
        <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
          {gaps.map((g) => (
            <li key={g.key} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Tag state="doing">{GAP_WORD[g.kind]}</Tag>
                  <span className="text-cap text-tk-ink-3">
                    {dayShort(g.day)} · {SHIFTS[g.shift].word}
                  </span>
                </span>
                <span className="text-ui text-tk-ink">{g.text}</span>
              </span>
              <Button size="s" onClick={() => setAsk({ kind: "sc_shift", who: "", day: g.day })}>
                Fill
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={cx(CARD, "text-cap text-tk-ink-3 m-0 px-3 py-2")}>
          Every bench has an authorised person on every shift, today to Sunday.
        </p>
      )}
    </section>
  );
}

/** One shift as a cell line: kind and time, then its benches. */
function ShiftBits({ x, cut }: { x: RotaShift; cut?: string }) {
  return (
    <span className="flex flex-col">
      <span className={cx("text-cap text-tk-ink font-medium", NUM)}>
        {SHIFTS[x.kind].word}
        <span className="text-tk-ink-3 font-normal">
          {" "}
          {x.kind === "oncall" ? "24 h" : `${startOf(x)}–${cut ?? endOf(x)}`}
        </span>
      </span>
      {x.benches.length ? (
        <span className="text-cap text-tk-ink-2">
          {x.benches.map((b) => BENCHES[b].short).join(" · ")}
        </span>
      ) : null}
    </span>
  );
}

function WeekGrid({ first }: { first: number }) {
  const { s, setAsk } = useLab();
  const sc = schedOf(s);
  const days = Array.from({ length: 7 }, (_, i) => first + i);
  return (
    <div className={CARD}>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">{WEEK_WORD[first / 7]}: shifts and benches by person</caption>
        <colgroup>
          <col className="w-36" />
          {days.map((d) => (
            <col key={d} />
          ))}
        </colgroup>
        <thead className="border-tk-line border-b">
          <tr>
            <th scope="col" className={TH}>
              Person
            </th>
            {days.map((d) => (
              <th key={d} scope="col" className={cx(TH, d === TODAY_I && "bg-tk-sunk text-tk-ink")}>
                {dayShort(d)}
                {d === TODAY_I ? <span className="block font-normal">Today</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {PEOPLE.map((p) => (
            <tr key={p.name}>
              <th scope="row" className={cx(TD, "text-left font-normal")}>
                <span className="text-ui text-tk-ink block">{p.name}</span>
                <span className="text-cap text-tk-ink-3 block">{p.role}</span>
              </th>
              {days.map((d) => {
                const list = sc.shifts
                  .filter((x) => x.who === p.name && x.day === d)
                  .sort((a, b) => (a.kind === "oncall" ? 1 : 0) - (b.kind === "oncall" ? 1 : 0));
                const a = awayOf(sc, p.name, d);
                return (
                  <td key={d} className={cx("p-0 align-top", d === TODAY_I && "bg-tk-sunk")}>
                    <button
                      type="button"
                      aria-label={`${p.name}, ${dayWord(d)}: ${list.length ? list.map((x) => SHIFTS[x.kind].word).join(" and ") : "off"}${a ? `, ${AWAY_WORD[a.kind].toLowerCase()}` : ""}. Open`}
                      onClick={() => setAsk({ kind: "sc_shift", who: p.name, day: d })}
                      className="hover:bg-tk-hover ease-tk focus-visible:ring-tk-accent flex min-h-14 w-full flex-col items-start gap-1 px-2 py-1.5 text-left transition-colors duration-100 outline-none focus-visible:ring-2 focus-visible:ring-inset motion-reduce:transition-none"
                    >
                      {list.map((x) => (
                        <ShiftBits key={x.id} x={x} cut={cutAt(sc, x)} />
                      ))}
                      {a ? (
                        <Tag>
                          {AWAY_WORD[a.kind]}
                          {a.from ? ` from ${a.from}` : ""}
                        </Tag>
                      ) : null}
                      {!list.length && !a ? (
                        <span className="text-cap text-tk-ink-4">Off</span>
                      ) : null}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th scope="row" className={cx(TD, "text-cap text-tk-ink-2 text-left font-medium")}>
              Coverage
            </th>
            {days.map((d) => {
              const g = gapsOn(s, d);
              return (
                <td key={d} className={cx(TD, d === TODAY_I && "bg-tk-sunk")}>
                  {g.length ? (
                    <span className="flex flex-col gap-1">
                      {g.map((x) => (
                        <span key={x.key} className="text-cap text-tk-ink-2 flex flex-col gap-0.5">
                          <Tag state="doing">{GAP_SHORT[x.kind]}</Tag>
                          {x.kind === "bench" || x.kind === "part"
                            ? `${SHIFTS[x.shift].word}: ${BENCHES[x.bench!].short}${x.from ? ` from ${x.from}` : ""}`
                            : x.kind === "single"
                              ? x.text.split(",")[0]
                              : x.kind === "empty"
                                ? SHIFTS[x.shift].word
                                : null}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="text-cap text-tk-ink-3">Covered</span>
                  )}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** The phone's rota: one day at a time, shifts in order, then that day's coverage problems. */
function DayList({ first }: { first: number }) {
  const { s, setAsk } = useLab();
  const sc = schedOf(s);
  const [day, setDay] = useState(first === 0 ? TODAY_I : first);
  const order = ["day", "evening", "night", "oncall"] as const;
  const list = sc.shifts
    .filter((x) => x.day === day)
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  const away = sc.away.filter((a) => a.day === day);
  const gaps = gapsOn(s, day);
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Day" className="flex flex-wrap gap-1.5">
        {Array.from({ length: 7 }, (_, i) => first + i).map((d) => (
          <FilterChip
            key={d}
            label={d === TODAY_I ? "Today" : dayShort(d)}
            on={d === day}
            n={gapsOn(s, d).length || undefined}
            onClick={() => setDay(d)}
          />
        ))}
      </div>
      <span className="text-cap text-tk-ink-3">Numbers on a day are its coverage problems.</span>
      <ul className={cx(CARD, "divide-tk-line m-0 list-none divide-y p-0")}>
        {list.map((x) => (
          <li key={x.id}>
            <button
              type="button"
              onClick={() => setAsk({ kind: "sc_shift", who: x.who, day })}
              className="hover:bg-tk-hover ease-tk focus-visible:ring-tk-accent flex w-full items-start gap-3 px-3 py-2 text-left transition-colors duration-100 outline-none focus-visible:ring-2 focus-visible:ring-inset motion-reduce:transition-none"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-ui text-tk-ink">{x.who}</span>
                <span className="text-cap text-tk-ink-3">{roleOf(x.who)}</span>
              </span>
              <span className="max-w-[55%] shrink-0">
                <ShiftBits x={x} cut={cutAt(sc, x)} />
              </span>
              <ChevronRightIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-4 shrink-0" />
            </button>
          </li>
        ))}
        {away.map((a) => (
          <li key={a.id} className="flex items-start gap-3 px-3 py-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui text-tk-ink">{a.who}</span>
              <span className="text-cap text-tk-ink-3">{a.what}</span>
            </span>
            <Tag>
              {AWAY_WORD[a.kind]}
              {a.from ? ` from ${a.from}` : ""}
            </Tag>
          </li>
        ))}
        {gaps.map((g) => (
          <li key={g.key} className="flex flex-col gap-1 px-3 py-2">
            <span className="flex flex-wrap items-center gap-1.5">
              <Tag state="doing">{GAP_WORD[g.kind]}</Tag>
              <span className="text-cap text-tk-ink-3">{SHIFTS[g.shift].word}</span>
            </span>
            <span className="text-ui text-tk-ink">{g.text}</span>
          </li>
        ))}
        {!list.length && !gaps.length ? (
          <li className="text-cap text-tk-ink-3 px-3 py-2">No one is on the rota this day.</li>
        ) : null}
      </ul>
      <Button size="s" onClick={() => setAsk({ kind: "sc_shift", who: "", day })}>
        Change {day === TODAY_I ? "today" : dayWord(day)}
      </Button>
    </div>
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
