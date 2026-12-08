"use client";

/**
 * The ward plan: the beds by room, each bed a card that says the most about its patient at a glance and unfolds in
 * place, over its neighbours, when a pointer rests on it or it is pressed (rule M4, the same motion as the grid
 * view's cards). A bed whose patient scores medium or high wears that score's fill, with no edge; the score chip
 * and its word say it too, so the colour is never alone (rule C1). Nothing here is made up: every fact comes from
 * the ward state.
 */
import type { Patient, PatientId, PlanBed, PlanRoom } from "./ward-data";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { ClipboardCheckIcon, PhoneCallIcon } from "lucide-react";

import {
  ARRIVE,
  arrive,
  Avatar,
  Button,
  cx,
  HEALTH_FILL,
  IC,
  ICON,
  NUM,
  ONE_LINE,
  ProgressRing,
  Tag,
  UNFOLD,
} from "@/components/tether-kit";
import { BED_STATE_LABEL, BED_STATES, NURSES, toHm, WARD_PLAN } from "./ward-data";
import { Score } from "./ward-parts";
import {
  dischargeOf,
  openCalls,
  pendingLabs,
  planProgress,
  roundState,
  scoreOf,
  useDesk,
  vitalsNext,
  waited,
} from "./ward-store";

const ic = "size-3.5";
const inside = (b: PlanBed, r: PlanRoom) =>
  b.x >= r.x && b.x < r.x + r.w && b.y >= r.y && b.y < r.y + r.h;
const unseen = (p: Patient) => p.labs.filter((l) => l.state === "back" && !!l.abnormal && !l.seen);
const nextDose = (p: Patient) =>
  p.dueMeds.filter((m) => m.status === "due").sort((a, b) => a.time.localeCompare(b.time))[0];

/** A fact on the closed card: an icon and a short word, one line. */
function Fact({
  icon,
  children,
  strong,
}: {
  icon: ReactNode;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <span
      className={cx(
        "text-cap inline-flex items-center gap-1",
        ONE_LINE,
        NUM,
        strong && "font-semibold",
      )}
    >
      <span className="shrink-0 opacity-80">{icon}</span>
      {children}
    </span>
  );
}

function BedCard({ p, onRound }: { p: Patient; onRound: (pid: PatientId) => void }) {
  const { s, openChart } = useDesk();
  const [pinned, setPinned] = useState(false);
  const [resting, setResting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const rest = (on: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setResting(on), on ? 140 : 220);
  };
  const open = pinned || resting;

  const n = scoreOf(p);
  const flag = n.tone === "critical" || n.tone === "caution" ? n.tone : null;
  const call = openCalls(s).find((c) => c.patient === p.id);
  const toSee = unseen(p);
  const jobs = s.jobs.filter((j) => j.patient === p.id && !j.done);
  const plan = planProgress(s, p);
  const vit = vitalsNext(p);
  const dose = nextDose(p);
  const pend = pendingLabs(p);
  const dis = dischargeOf(s, p.id);
  const rs = roundState(s, p.id);
  const nurse = NURSES[p.nurse].name;
  const quiet = flag ? undefined : "text-tk-ink-2";

  const glance = (
    <>
      <div className="flex items-center gap-2">
        <span className={cx("font-tk-mono text-cap font-semibold", NUM)}>{p.bed}</span>
        <span
          className={cx(
            "text-ui min-w-0 flex-1 font-semibold",
            ONE_LINE,
            "overflow-hidden text-ellipsis",
          )}
        >
          {p.name}
        </span>
        <Score pid={p.id} word={false} />
      </div>
      <span className={cx("text-cap block overflow-hidden text-ellipsis", ONE_LINE, quiet)}>
        {p.who} · Day {p.day} · {p.dx}
      </span>
      <div className={cx("flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-1", quiet)}>
        {call ? (
          <Fact icon={<PhoneCallIcon {...ICON} className={ic} />} strong>
            Calling · {waited(call)} min
          </Fact>
        ) : null}
        <Fact icon={<IC.vitals {...ICON} className={ic} />} strong={vit.overdue}>
          {vit.overdue ? "Vitals late" : `Vitals ${vit.words}`}
        </Fact>
        {toSee.length ? (
          <Fact icon={<IC.result {...ICON} className={ic} />} strong>
            {toSee.length} to see
          </Fact>
        ) : null}
        {jobs.length ? (
          <Fact icon={<ClipboardCheckIcon {...ICON} className={ic} />}>
            {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
          </Fact>
        ) : null}
      </div>
      <div className="flex items-center gap-2 pt-1.5">
        <Tag state={rs === "seen" ? "done" : rs === "now" ? "live" : "todo"}>
          {rs === "seen" ? `Seen ${s.round.seen[p.id]}` : rs === "now" ? "Now" : "To see"}
        </Tag>
        {dis ? <Tag state={dis.state === "signed" ? "done" : "doing"}>Leaving</Tag> : null}
        <span className="ml-auto inline-flex items-center gap-1.5">
          <ProgressRing done={plan.done} total={plan.total} label="Plan done or running" />
          <span
            title={`Nurse ${nurse}`}
            className="ring-tk-surface inline-flex rounded-full ring-2"
          >
            <Avatar name={nurse} size="s" hue="sky" />
          </span>
        </span>
      </div>
    </>
  );

  const rows: { label: string; value: ReactNode }[] = [
    { label: "Nurse", value: nurse },
    { label: "Vitals", value: `${toHm(p.lastVitalsMin)}, next ${vit.words}` },
    { label: "Next dose", value: dose ? `${dose.time} · ${dose.name}` : "None due" },
    {
      label: "Results to see",
      value: toSee.length ? toSee.map((l) => l.test).join(", ") : "None",
    },
    { label: "Tests pending", value: pend.length ? pend.map((l) => l.test).join(", ") : "None" },
    { label: "Plan", value: `${plan.done} of ${plan.total} done or running` },
    { label: "Jobs", value: jobs.length ? jobs.map((j) => j.text).join("; ") : "None open" },
  ];

  const card = (
    <article
      onMouseEnter={() => rest(true)}
      onMouseLeave={() => rest(false)}
      className={cx(
        "rounded-card absolute inset-x-0 top-0 p-2.5",
        UNFOLD,
        flag ? HEALTH_FILL[flag] : "bg-tk-surface text-tk-ink border-tk-line border",
        open && "shadow-tk-float z-20",
        open && !flag && "border-tk-line-strong",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${p.bed}, ${p.name}, NEWS2 ${n.score}, ${n.word}${call ? ", nurse calling" : ""}: ${open ? "hide" : "show"} the detail`}
        onClick={() => setPinned(!open)}
        className="rounded-ctl focus-visible:outline-tk-accent block w-full text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {glance}
      </button>
      <div className={cx("grid", UNFOLD, open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="min-h-0 overflow-hidden" inert={!open}>
          {open ? (
            <div className="border-tk-line mt-2 flex flex-col gap-1.5 border-t pt-2">
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                {rows.map((r, i) => (
                  <div key={r.label} className={cx("contents", ARRIVE)} style={arrive(i)}>
                    <dt className={cx("text-cap", ARRIVE, quiet ?? "opacity-80")} style={arrive(i)}>
                      {r.label}
                    </dt>
                    <dd className={cx("text-cap m-0 font-medium", ARRIVE)} style={arrive(i)}>
                      {r.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div
                className={cx("flex flex-wrap gap-1.5 pt-1", ARRIVE)}
                style={arrive(rows.length)}
              >
                <Button size="s" onClick={() => onRound(p.id)}>
                  Round card
                </Button>
                <Button size="s" tone="primary" onClick={() => openChart(p.id)}>
                  Open chart
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );

  return (
    <li className="relative col-span-2 list-none @md:col-span-1">
      {/* Holds the closed card's height so the open one floats over its neighbours. */}
      <div aria-hidden inert className="invisible p-2.5">
        {glance}
      </div>
      {card}
    </li>
  );
}

function EmptyBed({ l }: { l: string }) {
  const st = BED_STATES[l] ?? "free";
  return (
    <li className="rounded-card border-tk-line-strong text-tk-ink-3 flex min-h-14 list-none flex-col justify-center gap-0.5 border border-dashed p-2.5 @md:min-h-24">
      <span className={cx("font-tk-mono text-cap font-semibold", NUM)}>{l}</span>
      <span className="text-cap inline-flex items-center gap-1">
        <IC.bed {...ICON} className={ic} />
        {BED_STATE_LABEL[st]}
      </span>
    </li>
  );
}

export function WardPlan({ onRound }: { onRound: (pid: PatientId) => void }) {
  const { s } = useDesk();
  const rooms = WARD_PLAN.rooms
    .map((r) => ({ r, beds: WARD_PLAN.beds.filter((b) => inside(b, r)) }))
    .filter((x) => x.beds.length);
  const count = (k: string) => Object.values(BED_STATES).filter((x) => x === k).length;
  return (
    <div className="flex flex-col gap-4 p-3">
      {rooms.map(({ r, beds }) => {
        const here = beds
          .map((b) => s.patients.find((x) => x.bed === b.l))
          .filter((x): x is Patient => !!x);
        const sick = here.filter((p) => scoreOf(p).tone === "critical").length;
        return (
          <section key={r.n} className="flex flex-col gap-2">
            <h4 className="text-cap text-tk-ink-2 m-0 flex flex-wrap items-baseline gap-x-2 font-medium">
              <span className="text-ui text-tk-ink font-semibold">{r.n}</span>
              <span className={NUM}>
                {here.length} of {beds.length} in use
                {sick ? ` · ${sick} for emergency review` : ""}
              </span>
            </h4>
            <ul className="m-0 grid grid-cols-2 gap-2 p-0 @3xl:grid-cols-3">
              {beds.map((b) => {
                const p = s.patients.find((x) => x.bed === b.l);
                return p ? (
                  <BedCard key={b.l} p={p} onRound={onRound} />
                ) : (
                  <EmptyBed key={b.l} l={b.l} />
                );
              })}
            </ul>
          </section>
        );
      })}
      <p className={cx("text-cap text-tk-ink-3 m-0", NUM)}>
        {s.patients.length} in use · {count("free")} free · {count("cleaning")} cleaning ·{" "}
        {count("reserved")} held · also on the ward:{" "}
        {WARD_PLAN.fixtures.map((f) => (f.n === "HW" ? "hand wash" : f.n)).join(", ")}. Only the
        nurse in charge changes beds.
      </p>
    </div>
  );
}
