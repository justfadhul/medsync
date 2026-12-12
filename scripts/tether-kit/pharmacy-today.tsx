/**
 * The pharmacy desk's Today page: the shift on one line, the one thing to do next, today's
 * prescriptions by stage, the work list (yours or everyone's, by area) and a rail with witness
 * asks, the cold chain and stock watch, recent activity and who is on shift. Sample data only.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Page, PharmState, Role, Stage } from "./pharmacy-data";
import type { Hue } from "@/components/tether-kit";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  ChevronRightIcon,
  ClockIcon,
  FileTextIcon,
  PackageIcon,
  PillIcon,
} from "lucide-react";

import {
  Avatar,
  Button,
  cx,
  FOCUS,
  HUE_DOT,
  ICON,
  NUM,
  PLACE,
  RollNumber,
  Segments,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { coldNow, openExcursions, TempTag, todayReading } from "./pharmacy-cold";
import { medName, NOW, placeName, ROLE_WORD, STAFF, STAGE_WORD } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { waitingRx } from "./pharmacy-dispense";
import { recallLeft } from "./pharmacy-recall";

export interface Work {
  key: string;
  group: string;
  title: string;
  sub: string;
  late?: boolean;
  roles: Role[];
  to: [Page, string?];
}

export function work(s: PharmState): Work[] {
  const out: Work[] = [];
  const add = (w: Work | false) => w && out.push(w);
  const waiting = waitingRx(s.rx);
  const first = waiting.filter((r) => r.lane === "first");
  const ready = s.rx.filter((r) => r.stage === "ready");
  const picks = s.wardNeeds.filter((n) => n.kind === "pick");
  const overdue = s.refills.filter((r) => r.status === "overdue" || r.status === "today");
  const courses = s.courses.filter((c) => c.due);
  const flags = s.flags.filter((f) => !f.closed);
  const reqs = s.reqs.filter((r) => r.state === "raised");
  const counting = s.deliveries.filter((d) => d.state === "counting");
  const low = s.vaccines.filter((v) => v.atEpi < v.min);
  const excursions = s.fridges.filter((f) => f.excursion && !f.excursion.acted);
  const P: Role[] = ["pharmacist"];
  const S: Role[] = ["storekeeper"];
  const I: Role[] = ["incharge"];
  add(
    first.length > 0 && {
      key: "first",
      group: "Dispense",
      title: `${first.length} to review first`,
      sub: `Longest wait ${Math.max(...first.map((r) => r.waited))} min`,
      late: first.some((r) => r.waited > 30),
      roles: P,
      to: ["dispense", "waiting"],
    },
  );
  add(
    waiting.length > first.length && {
      key: "wait",
      group: "Dispense",
      title: `${waiting.length - first.length} more prescriptions waiting`,
      sub: "Standard review",
      roles: P,
      to: ["dispense", "waiting"],
    },
  );
  add(
    ready.length > 0 && {
      key: "ready",
      group: "Dispense",
      title: `${ready.length} ready to collect`,
      sub: "Hand over at the window",
      roles: P,
      to: ["dispense", "ready"],
    },
  );
  add(
    picks.length > 0 && {
      key: "picks",
      group: "Inpatients",
      title: `${picks.length} ward medicines to pick`,
      sub: [...new Set(picks.map((n) => placeName(n.ward)))].join(" · "),
      roles: P,
      to: ["inpatients", "mar"],
    },
  );
  add(
    overdue.length > 0 && {
      key: "refills",
      group: "Outpatients",
      title: `${overdue.length} refills due or missed`,
      sub: "Call, or hand over when the patient comes",
      late: s.refills.some((r) => r.status === "overdue"),
      roles: P,
      to: ["outpatients", "refills"],
    },
  );
  add(
    courses.length > 0 && {
      key: "courses",
      group: "Outpatients",
      title: `${courses.length} antibiotic course ${courses.length === 1 ? "check-in" : "check-ins"} due`,
      sub: "Ask how the course is going",
      roles: P,
      to: ["outpatients", "courses"],
    },
  );
  for (const f of flags)
    add({
      key: f.id,
      group: "Controlled drugs",
      title: f.title,
      sub: f.meta,
      late: f.kind === "disc",
      roles: f.kind === "paper" ? I : f.kind === "due" ? S : f.kind === "disc" ? [...P, ...I] : P,
      to: ["cd", f.kind === "paper" ? "paper" : "flags"],
    });
  for (const r of reqs)
    add({
      key: r.id,
      group: "Store",
      title: `${r.urgent ? "Urgent requisition" : "Requisition"} from ${placeName(r.from)}`,
      sub: `${r.id} · raised ${r.raised} · ${r.lines.length} lines`,
      late: r.urgent,
      roles: S,
      to: ["store", "main"],
    });
  for (const d of counting)
    add({
      key: d.id,
      group: "Store",
      title: `Delivery to count: ${d.supplier}`,
      sub: `${d.note} · arrived ${d.arrived}`,
      roles: S,
      to: ["store", "receive"],
    });
  add(
    low.length > 0 && {
      key: "vax",
      group: "Immunisation",
      title: `${low.length} ${low.length === 1 ? "vaccine" : "vaccines"} below the minimum at the clinic`,
      sub: low.map((v) => v.name).join(" · "),
      roles: S,
      to: ["immunisation", "stock"],
    },
  );
  for (const f of excursions)
    add({
      key: f.id,
      group: "Immunisation",
      title: `${f.name}: out of range, not acted on`,
      sub: `Logged ${f.excursion!.at} · ${f.place}`,
      late: true,
      roles: [...S, ...I],
      to: ["immunisation", "cold"],
    });
  for (const c of s.cases.filter((x) => x.status === "new" || x.status === "signoff"))
    add({
      key: c.id,
      group: "Investigations",
      title: c.status === "new" ? `Not assigned: ${c.title}` : `To sign off: ${c.title}`,
      sub: `${c.id} · ${c.due}`,
      late: c.overdue,
      roles: I,
      to: ["cases"],
    });
  for (const h of s.handovers.filter((x) => x.result === "missed" && !x.explained))
    add({
      key: h.id,
      group: "Shift handover",
      title: `No handover recorded: ${placeName(h.place)}`,
      sub: h.at,
      late: true,
      roles: I,
      to: ["handover"],
    });
  for (const c of s.counts.filter((x) => x.state !== "done"))
    add({
      key: c.id,
      group: "Store",
      title:
        c.state === "approval" ? `Count to approve: ${c.label}` : `Count in progress: ${c.label}`,
      sub: `${c.id} · ${c.lines.length} lines`,
      roles: c.state === "approval" ? I : S,
      to: ["store", "main"],
    });
  for (const r of (s.recalls ?? []).filter((x) => x.status === "open"))
    add({
      key: r.id,
      group: "Store",
      title: `Recall open: ${medName(r.med)}, batch ${r.batch}`,
      sub: recallLeft(s, r),
      late: true,
      roles: [...S, ...I],
      to: ["medicines", `recall:${r.id}`],
    });
  for (const r of s.reports.filter((x) => x.state !== "submitted"))
    add({
      key: r.id,
      group: "Records",
      title: `${r.title}: ${r.state === "draft" ? "to check" : "to submit"}`,
      sub: `${r.month} · ${r.due}`,
      late: true,
      roles: I,
      to: ["records", "reports"],
    });
  add(
    !s.handoverSent && {
      key: "ho",
      group: "Shift handover",
      title: "Hand over at 17:00",
      sub: `${placeName(s.station)} · count, keys and open items`,
      roles: [...P, ...S],
      to: ["handover"],
    },
  );
  return out.sort((a, b) => Number(!!b.late) - Number(!!a.late));
}

/* Stages in order, each with a chart hue: identity only, never a judgement (red, amber and green stay out). */
const STAGES: readonly Stage[] = ["to_review", "queried", "awaiting_cosign", "ready", "done"];
const STAGE_HUE: Record<Stage, Hue> = {
  to_review: "violet",
  queried: "sky",
  awaiting_cosign: "plum",
  ready: "cyan",
  done: "slate",
};
const STAGE_VIEW: Record<Stage, string> = {
  to_review: "waiting",
  queried: "waiting",
  awaiting_cosign: "waiting",
  ready: "ready",
  done: "done",
};

/* ─── The shift line ─────────────────────────────────────────────────────────────────────────────────── */

const START = 8 * 60;
const END = 17 * 60;
const mins = (t: string) => {
  const m = /(\d{2}):(\d{2})$/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const pct = (m: number) =>
  `${((Math.min(END, Math.max(START, m)) - START) / (END - START)) * 100}%`;
const left = (m: number) => {
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
};

interface Mark {
  id: string;
  at: number;
  title: string;
  note: string;
  done: boolean;
  to: [Page, string?];
}

/**
 * The shift from 08:00 to the 17:00 handover. What has been signed today sits behind the now line as
 * filled marks; what is still due sits ahead as hollow ones. Pointing at or focusing a mark names it.
 */
function ShiftLine() {
  const { s, go } = usePharm();
  const now = mins(NOW.time) ?? START;
  const marks: Mark[] = [];
  for (const a of s.audit.filter((x) => x.today)) {
    const t = mins(a.at);
    if (t === null || t < START || t > END) continue;
    marks.push({
      id: a.id,
      at: t,
      title: a.action,
      note: `${a.who} · ${a.details}`,
      done: true,
      to: ["records", "audit"],
    });
  }
  const fr = s.fridges[0];
  if (fr) {
    const am = todayReading(s, fr.id, "am");
    const pm = todayReading(s, fr.id, "pm");
    marks.push({
      id: "am",
      at: START,
      title: am ? "Fridge reading, am" : "Fridge reading, am: not typed",
      note: am ? `${fr.name} · ${am.by}` : `${fr.name} · due at 08:00`,
      done: !!am,
      to: ["immunisation", "cold"],
    });
    marks.push({
      id: "pm",
      at: 14 * 60,
      title: pm ? "Fridge reading, pm" : "Fridge reading, pm",
      note: pm ? `${fr.name} · ${pm.by}` : `${fr.name} · due after 14:00`,
      done: !!pm,
      to: ["immunisation", "cold"],
    });
  }
  marks.push({
    id: "ho",
    at: END,
    title: s.handoverSent ? "Shift handed over" : "Hand over the shift",
    note: `${placeName(s.station)} · count, keys and open items`,
    done: !!s.handoverSent,
    to: ["handover"],
  });
  marks.sort((a, b) => a.at - b.at);
  const ahead = marks.filter((m) => !m.done && m.at >= now);
  const nextDue = ahead[0];
  const [focus, setFocus] = useState<string | null>(null);
  const shown = marks.find((m) => m.id === focus) ?? nextDue ?? marks[marks.length - 1];
  const hours = Array.from({ length: (END - START) / 60 + 1 }, (_, i) => START + i * 60);
  return (
    <section
      aria-labelledby="shift-line"
      className="border-tk-line bg-tk-surface rounded-panel flex flex-col gap-3 border p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="shift-line" className="text-ui text-tk-ink m-0 font-semibold">
          Your shift <span className={cx("text-tk-ink-3 font-normal", NUM)}>08:00 – 17:00</span>
        </h2>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {now < END ? `${left(END - now)} to handover` : "Past handover time"} ·{" "}
          {marks.filter((m) => m.done).length} signed today · {ahead.length} still due
        </span>
      </div>
      <div className="relative mx-2 h-12">
        <span aria-hidden className="bg-tk-line absolute inset-x-0 top-5 h-0.5 rounded-full" />
        <span
          aria-hidden
          className="bg-tk-ink-3 absolute top-5 left-0 h-0.5 rounded-full"
          style={{ width: pct(now) }}
        />
        <span
          aria-hidden
          className="bg-tk-accent absolute top-1 h-8 w-0.5 -translate-x-1/2 rounded-full"
          style={{ left: pct(now) }}
        />
        <ol className="m-0 list-none p-0">
          {marks.map((m) => (
            <li
              key={m.id}
              className="absolute top-5 -translate-x-1/2 -translate-y-1/2"
              style={{ left: pct(m.at) }}
            >
              <button
                type="button"
                aria-label={`${hhmm(m.at)} ${m.title}. ${m.note}`}
                onPointerEnter={() => setFocus(m.id)}
                onPointerLeave={() => setFocus(null)}
                onFocus={() => setFocus(m.id)}
                onBlur={() => setFocus(null)}
                onClick={() => go(...m.to)}
                className={cx("group flex size-5 items-center justify-center rounded-full", FOCUS)}
              >
                <span
                  className={cx(
                    "ease-tk block rounded-full transition-transform duration-100 group-hover:scale-125 motion-reduce:transition-none",
                    m.done
                      ? "bg-tk-ink-2 size-2"
                      : "border-tk-ink-2 bg-tk-surface size-2.5 border-2",
                    shown?.id === m.id && "ring-tk-accent ring-2 ring-offset-1",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
        {hours.map((h) => (
          <span
            key={h}
            aria-hidden
            className={cx(
              "text-cap text-tk-ink-4 absolute top-8 -translate-x-1/2",
              NUM,
              (h - START) % 120 ? "hidden @3xl:block" : undefined,
            )}
            style={{ left: pct(h) }}
          >
            {hhmm(h).slice(0, 2)}
          </span>
        ))}
      </div>
      {shown ? (
        <p
          aria-live="polite"
          className="text-cap text-tk-ink-2 m-0 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
        >
          <span className={cx("text-tk-ink font-semibold", NUM)}>{hhmm(shown.at)}</span>
          <span className="text-tk-ink">{shown.title}</span>
          <span className="text-tk-ink-3 min-w-0">{shown.note}</span>
          {!focus && shown === nextDue ? <Tag state="live">Next on the clock</Tag> : null}
        </p>
      ) : null}
    </section>
  );
}

/* ─── The page ───────────────────────────────────────────────────────────────────────────────────────── */

type Who = "mine" | "all";

export function TodayPage({ places }: { places: Record<Page, DeskPageDef> }) {
  const { s, mut, say, go, role, me } = usePharm();
  const [who, setWho] = useState<Who>("mine");
  const [area, setArea] = useState<string>("");
  const all = useMemo(() => work(s), [s]);
  const mine = all.filter((w) => w.roles.includes(role));
  const pool = who === "mine" ? mine : all;
  const areas = [...new Set(pool.map((w) => w.group))];
  const list = pool.filter((w) => !area || (area === "late" ? w.late : w.group === area));
  const late = list.filter((w) => w.late);
  const next = list.filter((w) => !w.late);
  const top = mine[0];
  const then = mine[1];
  const asks = s.witnessAsks.filter((w) => !w.answer);
  const waiting = waitingRx(s.rx);
  const longest = waiting.reduce((m, r) => Math.max(m, r.waited), 0);
  const ready = s.rx.filter((r) => r.stage === "ready");
  const done = s.rx.filter((r) => r.stage === "done");
  const byStage = Object.fromEntries(
    STAGES.map((st) => [st, s.rx.filter((r) => r.stage === st).length]),
  ) as Record<Stage, number>;
  const recent = s.audit.filter((a) => a.today).slice(0, 5);
  const lowVax = s.vaccines.filter((v) => v.atEpi < v.min);
  const recalls = (s.recalls ?? []).filter((x) => x.status === "open");
  const answer = (id: string, a: "approved" | "declined") => {
    mut((d) => {
      d.witnessAsks.find((w) => w.id === id)!.answer = a;
    });
    say(a === "approved" ? "Approved with your sign-in." : "Declined. They are told at once.");
  };
  const pick = (a: string) => {
    setArea((x) => (x === a ? "" : a));
  };
  const card = "border-tk-line bg-tk-surface rounded-panel overflow-hidden border";
  const placeIcon = (p: Page, size = "size-4", box = "size-8") => {
    const Icon = places[p].icon;
    return (
      <span
        className={cx(
          "rounded-ctl bg-tk-place-tint text-tk-place-text inline-flex shrink-0 items-center justify-center",
          box,
          PLACE[places[p].hue],
        )}
      >
        <Icon {...ICON} className={size} />
      </span>
    );
  };

  /* A figure is a door: it opens the list it counts. */
  const figures = [
    {
      label: "Waiting to review",
      value: waiting.length,
      note: waiting.length ? `Longest ${longest} min` : "None waiting",
      icon: PillIcon,
      open: () => go("dispense", "waiting"),
    },
    {
      label: "Ready to collect",
      value: ready.length,
      note: "At the window",
      icon: PackageIcon,
      open: () => go("dispense", "ready"),
    },
    {
      label: "Handed over",
      value: done.length,
      note: "Since 08:00",
      icon: FileTextIcon,
      open: () => go("dispense", "done"),
    },
    {
      label: "Late",
      value: all.filter((w) => w.late).length,
      note: `${mine.filter((w) => w.late).length} of them yours`,
      icon: ClockIcon,
      open: () => {
        setWho("all");
        setArea("late");
        document.getElementById("your-work")?.scrollIntoView({ block: "start" });
      },
    },
  ];

  /* One piece of work: the whole row opens where it leads. */
  const row = (w: Work) => (
    <li key={w.key}>
      <button
        type="button"
        onClick={() => go(...w.to)}
        aria-label={`Open: ${w.title}`}
        className={cx(
          "group hover:bg-tk-hover ease-tk flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
          FOCUS,
        )}
      >
        {placeIcon(w.to[0], "size-3.5", "size-7")}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ui text-tk-ink flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
            {w.title}
            {w.late ? <Tag state="doing">Late</Tag> : null}
            {w.roles.includes(role) ? null : (
              <Tag>{w.roles.map((r) => ROLE_WORD[r]).join(", ")}</Tag>
            )}
          </span>
          <span className="text-cap text-tk-ink-3 truncate">{w.sub}</span>
        </span>
        <span className="text-cap text-tk-ink-3 hidden shrink-0 @2xl:inline">{w.group}</span>
        <ChevronRightIcon
          {...ICON}
          className="text-tk-ink-4 group-hover:text-tk-ink-2 ease-tk size-4 shrink-0 transition-transform duration-100 group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </button>
    </li>
  );
  const group = (title: string, items: Work[]) =>
    items.length ? (
      <div>
        <h3 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-4 py-1.5 font-medium">
          {title} <span className={cx("text-tk-ink-4", NUM)}>{items.length}</span>
        </h3>
        <ul className="divide-tk-line m-0 list-none divide-y p-0">{items.map(row)}</ul>
      </div>
    ) : null;
  const chip = (id: string, label: string, n: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={area === id}
      onClick={() => pick(id)}
      className={cx(
        "text-cap rounded-ctl ease-tk inline-flex h-7 items-center gap-1.5 border px-2.5 transition-colors duration-100 motion-reduce:transition-none",
        area === id
          ? "border-tk-ink bg-tk-ink text-tk-surface"
          : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
        FOCUS,
      )}
    >
      {label}
      <span className={cx(NUM, area === id ? "opacity-80" : "text-tk-ink-4")}>{n}</span>
    </button>
  );

  return (
    <>
      <ShiftLine />

      <div className="grid items-stretch gap-3 @4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="next-up"
          className={cx(card, "flex min-w-0 flex-col justify-between gap-4 p-5")}
        >
          {top ? (
            <>
              <div className="flex flex-col gap-3">
                <span className="flex flex-wrap items-center gap-2">
                  <Tag state="live">Next up</Tag>
                  {top.late ? <Tag state="doing">Late</Tag> : null}
                  <span className="text-cap text-tk-ink-3">{top.group}</span>
                </span>
                <span className="flex items-start gap-3">
                  {placeIcon(top.to[0], "size-5", "size-10")}
                  <span className="flex min-w-0 flex-col gap-1">
                    <h2 id="next-up" className="text-title text-tk-ink m-0 font-semibold">
                      {top.title}
                    </h2>
                    <span className="text-ui text-tk-ink-2">{top.sub}</span>
                  </span>
                </span>
              </div>
              <div className="border-tk-line flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <span className="text-cap text-tk-ink-3 min-w-0 flex-1 truncate">
                  {then ? (
                    <>
                      Then: <span className="text-tk-ink-2">{then.title}</span>
                    </>
                  ) : (
                    "Nothing else is waiting for you."
                  )}
                </span>
                <Button
                  tone="primary"
                  onClick={() => go(...top.to)}
                  icon={<ArrowRightIcon {...ICON} className="size-4" />}
                >
                  Open {places[top.to[0]].title}
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-1">
              <h2 id="next-up" className="text-title text-tk-ink m-0 font-semibold">
                Nothing is waiting for you
              </h2>
              <span className="text-ui text-tk-ink-3">New work appears here as it arrives.</span>
            </div>
          )}
        </section>

        <div className="grid grid-cols-2 gap-3">
          {figures.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={f.open}
              className={cx(
                "rounded-panel border-tk-line bg-tk-surface hover:bg-tk-hover ease-tk flex flex-col gap-1 border p-3.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                FOCUS,
              )}
            >
              <span className="text-cap text-tk-ink-2 flex items-center justify-between gap-2">
                {f.label}
                <f.icon {...ICON} className="text-tk-ink-3 size-3.5" />
              </span>
              <span className={cx("text-fig text-tk-ink font-semibold", NUM)}>
                <RollNumber value={f.value} />
              </span>
              <span className="text-cap text-tk-ink-3">{f.note}</span>
            </button>
          ))}
        </div>
      </div>

      <section aria-labelledby="by-stage" className={cx(card, "flex flex-col gap-3 p-4")}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="by-stage" className="text-ui text-tk-ink m-0 font-semibold">
            Prescriptions today, by stage
          </h2>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {s.rx.length} in all · each stage opens its list
          </span>
        </div>
        <ol className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 @3xl:grid-cols-5 @3xl:gap-2">
          {STAGES.map((st, i) => (
            <li key={st} className="relative flex min-w-0">
              <button
                type="button"
                onClick={() => go("dispense", STAGE_VIEW[st])}
                aria-label={`${STAGE_WORD[st]}: ${byStage[st]}. Open the list`}
                className={cx(
                  "rounded-ctl border-tk-line hover:bg-tk-hover ease-tk flex w-full min-w-0 items-center justify-between gap-1 border px-3 py-2 text-left transition-colors duration-100 motion-reduce:transition-none @3xl:flex-col @3xl:items-start @3xl:py-2.5",
                  FOCUS,
                )}
              >
                <span className="text-cap text-tk-ink-2 flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className={cx("size-2 shrink-0 rounded-full", HUE_DOT[STAGE_HUE[st]])}
                  />
                  <span className="truncate">{STAGE_WORD[st]}</span>
                </span>
                <span className={cx("text-head text-tk-ink font-semibold", NUM)}>
                  {byStage[st]}
                </span>
              </button>
              {i < STAGES.length - 1 ? (
                <ChevronRightIcon
                  {...ICON}
                  aria-hidden
                  className="text-tk-ink-4 absolute top-1/2 -right-2 z-10 hidden size-3.5 -translate-y-1/2 @3xl:block"
                />
              ) : null}
            </li>
          ))}
        </ol>
        {/* A stage bar: one segment per stage, its width the share of today's prescriptions. */}
        <div aria-hidden className="flex h-1.5 gap-0.5">
          {STAGES.filter((st) => byStage[st] > 0).map((st) => (
            <span
              key={st}
              className={cx("rounded-mark h-full", HUE_DOT[STAGE_HUE[st]])}
              style={{ flexGrow: byStage[st] }}
            />
          ))}
        </div>
      </section>

      <div className="grid items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <section aria-labelledby="your-work" className="flex min-w-0 scroll-mt-4 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id="your-work" className="text-title text-tk-ink m-0 scroll-mt-4 font-semibold">
                {who === "mine" ? "Your work" : "Everyone's work"}
              </h2>
              <span className="text-cap text-tk-ink-3">
                late first, then in the order it arrived
              </span>
            </div>
            <Segments
              label="Whose work"
              value={who}
              onChange={(v) => {
                setWho(v);
                setArea("");
              }}
              options={[
                { value: "mine", label: `${ROLE_WORD[role]} · ${mine.length}` },
                { value: "all", label: `Everyone on shift · ${all.length}` },
              ]}
            />
          </div>
          <div role="group" aria-label="Show only" className="flex flex-wrap gap-1.5">
            {chip("late", "Late", pool.filter((w) => w.late).length)}
            {areas.map((a) => chip(a, a, pool.filter((w) => w.group === a).length))}
          </div>
          <div className={card}>
            {list.length ? (
              <>
                {group("Late", late)}
                {group("Next", next)}
              </>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0 px-4 py-6">
                {pool.length
                  ? "Nothing here with this filter."
                  : "Nothing is waiting for you. New work appears here as it arrives."}
              </p>
            )}
            {who === "mine" && all.length > mine.length ? (
              <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
                <span className="text-cap text-tk-ink-3 flex-1">
                  {all.length - mine.length} more for other roles on shift, shown so nothing is
                  invisible.
                </span>
                <Button size="s" tone="ghost" onClick={() => setWho("all")}>
                  Show everyone&apos;s
                </Button>
              </div>
            ) : null}
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-5" aria-label="Asks, watch and who is on shift">
          <section aria-labelledby="witness" className="flex flex-col gap-2.5">
            <h2 id="witness" className="text-title text-tk-ink m-0 font-semibold">
              Asked to witness{" "}
              <span className={cx("text-tk-ink-3 font-normal", NUM)}>{asks.length}</span>
            </h2>
            {asks.length ? (
              asks.map((w) => (
                <div key={w.id} className={cx(card, "flex flex-col gap-3 p-4")}>
                  <span className="flex items-start gap-3">
                    <Avatar name={w.from} size="s" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-ui text-tk-ink font-medium">{w.summary}</span>
                      <span className="text-cap text-tk-ink-3">
                        Asked by {w.from} · read it against what is in front of you
                      </span>
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <Button size="s" tone="primary" onClick={() => answer(w.id, "approved")}>
                      Approve as {me}
                    </Button>
                    <Button size="s" tone="ghost" onClick={() => answer(w.id, "declined")}>
                      Decline
                    </Button>
                  </span>
                </div>
              ))
            ) : (
              <p className="text-cap text-tk-ink-3 m-0">No one is waiting for you to witness.</p>
            )}
          </section>

          <section aria-labelledby="watch" className="flex flex-col gap-2.5">
            <h2 id="watch" className="text-title text-tk-ink m-0 font-semibold">
              Cold chain and stock
            </h2>
            <ul className={cx(card, "divide-tk-line m-0 list-none divide-y p-0")}>
              {s.fridges.map((f) => {
                const v = coldNow(f.id);
                const open = openExcursions(s, f).length;
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => go("immunisation", "cold")}
                      className={cx(
                        "hover:bg-tk-hover ease-tk flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                        FOCUS,
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-ui text-tk-ink truncate font-medium">{f.name}</span>
                        <span className="text-cap text-tk-ink-3">
                          {open
                            ? `${open} ${open === 1 ? "excursion" : "excursions"} not acted on`
                            : `Simulated · ${NOW.time}`}
                        </span>
                      </span>
                      <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
                        {`${v > 0 ? "+" : ""}${v.toFixed(1)} °C`}
                      </span>
                      <TempTag v={v} />
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={() => go("immunisation", "stock")}
                  className={cx(
                    "hover:bg-tk-hover ease-tk flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                    FOCUS,
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">Vaccines at the clinic</span>
                    <span className="text-cap text-tk-ink-3 truncate">
                      {lowVax.length
                        ? lowVax.map((v) => v.name).join(" · ")
                        : "All at or above the minimum"}
                    </span>
                  </span>
                  {lowVax.length ? (
                    <StatusTag tone="caution">{lowVax.length} below minimum</StatusTag>
                  ) : (
                    <StatusTag tone="ok">Stocked</StatusTag>
                  )}
                </button>
              </li>
              {recalls.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => go("medicines", `recall:${r.id}`)}
                    className={cx(
                      "hover:bg-tk-hover ease-tk flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                      FOCUS,
                    )}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-ui text-tk-ink truncate font-medium">
                        Recall: {medName(r.med)}
                      </span>
                      <span className="text-cap text-tk-ink-3 truncate">
                        Batch {r.batch} · {recallLeft(s, r)}
                      </span>
                    </span>
                    <Tag state="doing">Open</Tag>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="activity" className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="activity" className="text-title text-tk-ink m-0 font-semibold">
                Recent activity
              </h2>
              <Button size="s" tone="ghost" onClick={() => go("records", "audit")}>
                View all
              </Button>
            </div>
            <ol className={cx(card, "m-0 flex list-none flex-col p-0")}>
              {recent.map((a, i) => (
                <li key={a.id} className="relative flex items-start gap-3 px-4 py-2.5">
                  {i < recent.length - 1 ? (
                    <span
                      aria-hidden
                      className="bg-tk-line absolute top-9 bottom-0 left-[1.6rem] w-px"
                    />
                  ) : null}
                  <Avatar name={a.who} size="s" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink">{a.action}</span>
                    <span className="text-cap text-tk-ink-3 truncate">{a.details}</span>
                  </span>
                  <span className={cx("text-cap text-tk-ink-3 shrink-0", NUM)}>{a.at}</span>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="on-shift" className="flex flex-col gap-2.5">
            <h2 id="on-shift" className="text-title text-tk-ink m-0 font-semibold">
              On shift <span className={cx("text-tk-ink-3 font-normal", NUM)}>{STAFF.length}</span>
            </h2>
            <ul className={cx(card, "divide-tk-line m-0 list-none divide-y p-0")}>
              {STAFF.map((p) => (
                <li key={p.name} className="flex items-center gap-3 px-4 py-2">
                  <Avatar name={p.name} size="s" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink truncate font-medium">
                      {p.name}
                      {p.name === me ? (
                        <span className="text-tk-ink-3 font-normal"> (you)</span>
                      ) : null}
                    </span>
                    <span className="text-cap text-tk-ink-3">{p.role}</span>
                  </span>
                  <span
                    className={cx("text-cap text-tk-ink-3 flex shrink-0 items-center gap-1.5", NUM)}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "size-1.5 rounded-full",
                        p.shift.startsWith("on call") ? "border-tk-ink-3 border" : "bg-tk-accent",
                      )}
                    />
                    {p.shift}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
