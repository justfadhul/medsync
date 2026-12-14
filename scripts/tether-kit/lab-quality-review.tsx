/**
 * Management: the management review's inputs (ISO 15189:2022 8.9.2 a to j) as a checklist, each evaluated with a
 * note and the actions it raised, with owners and due dates; and the SLIPTA star tracker over the 12 sections of
 * the WHO AFRO checklist v2:2015, with their points and the published star bands.
 */
import type { LabState, NcPhase, Page } from "./lab-data";
import type { MrAction, MrKey, MrOutput } from "./lab-quality-qm";
import type { ReactNode } from "react";

import { Button, Checkbox, cx, NUM, Tag } from "@/components/tether-kit";
import { CARD } from "./desk-parts";
import { COMP_WORD, LEAD_ONLY, log, NC_PHASE_WORD, qcStatus, useLab } from "./lab-data";
import { sampleBand } from "./lab-quality-parts";
import {
  daysTo,
  kitState,
  MR_INPUTS,
  MR_KEYS,
  MR_OUTCOME_WORD,
  MR_OUTPUT_WORD,
  mrOverdue,
  SLIPTA_SECTIONS,
  SLIPTA_SOURCE,
  SLIPTA_STARS,
  SLIPTA_TOTAL,
  sliptaStars,
  sopUnread,
} from "./lab-quality-qm";

/** One thing the desk already knows for an input, with where to see it. */
export interface MrEvidence {
  key: string;
  label: string;
  figure: string;
  /** The page and view it opens; none when it is on this page. */
  go?: { page: Page; view?: string };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)} %` : "no data");

/** What the desk already knows for each input, as figures from today's state, to bring to the meeting. */
export function mrEvidence(s: LabState): Record<MrKey, MrEvidence[]> {
  const r = s.qm.review;
  const open = s.ncs.filter((n) => n.status !== "closed");
  const scored = s.eqa.flatMap((e) => (e.samples ?? []).filter((x) => sampleBand(x)));
  const ok = scored.filter((x) => sampleBand(x) === "acceptable").length;
  const kits = s.qm.kitLots.filter((k) => !k.retired);
  const failedKits = kits.filter((k) => kitState(s, k.id) === "failed").length;
  const expiredKits = kits.filter((k) => (daysTo(k.expires) ?? 0) < 0).length;
  const pastDocs = s.qm.sops.filter((d) => (daysTo(d.review) ?? 0) < 0).length;
  const soonDocs = s.qm.sops.filter((d) => {
    const n = daysTo(d.review);
    return n !== null && n >= 0 && n <= 30;
  }).length;
  const unread = s.qm.sops.reduce((n, d) => n + sopUnread(d).length, 0);
  const unreadDocs = s.qm.sops.filter((d) => sopUnread(d).length).length;
  const all = Object.keys(COMP_WORD).length;
  const rej = s.runs.filter((x) => x.status === "failed").length;
  const plansDown = s.plans.filter((p) => qcStatus(s, p.id) === "failed").length;
  const plansNotRun = s.plans.filter((p) => qcStatus(s, p.id) === "not_run_in_window").length;
  const received = s.specs.filter((x) => x.stage !== "to_receive");
  const rejected = s.specs.filter((x) => x.stage === "rejected").length;
  const complaints = s.ncs.filter((n) => n.source === "complaint");
  const unreached = s.alerts.filter(
    (a) => !a.calls.some((c) => c.outcome === "reached") && !a.ack,
  ).length;
  const closed = s.ncs.filter((n) => n.status === "closed");
  const effective = closed.filter((n) => n.verify?.effective).length;
  const noCause = open.filter((n) => !n.cause).length;
  const phases = (Object.keys(NC_PHASE_WORD) as NcPhase[])
    .map((k) => ({ k, n: open.filter((n) => n.phase === k).length }))
    .filter((x) => x.n);
  const findings = s.audits.reduce((n, a) => n + a.findings, 0);
  const mine = r.actions.filter((a) => !a.done).length;
  const late = r.actions.filter(mrOverdue).length;
  const toRun = s.eqa.filter((e) => e.state === "to_run");
  const pastDue = toRun.filter((e) => (e.dueIn ?? 0) < 0).length;
  const notScoredRounds = s.eqa.filter((e) => e.state === "submitted").length;
  const down = s.equipment.filter((e) => e.state === "down").length;
  const lapsed = s.operators.filter((o) => o.status === "lapsed").length;
  const grace = s.operators.filter((o) => o.status === "grace").length;
  const q = (view: string) => ({ page: "quality" as const, view });
  return {
    a: [
      {
        key: "prev",
        label: `Actions from the ${r.previous.period} review`,
        figure: `${r.previous.open} of ${r.previous.total} still open`,
      },
      {
        key: "this",
        label: "Actions raised in this review",
        figure: `${mine} of ${r.actions.length} open${late ? ` · ${late} overdue` : ""}`,
      },
      {
        key: "load",
        label: "Specimens received today",
        figure: String(received.length),
        go: { page: "bench" },
      },
      {
        key: "down",
        label: "Equipment out of service",
        figure: plural(down, "item"),
        go: { page: "equipment" },
      },
    ],
    b: [
      {
        key: "past",
        label: "Controlled documents past their review",
        figure: `${pastDocs} of ${s.qm.sops.length}`,
        go: q("docs"),
      },
      {
        key: "soon",
        label: "Documents due for review within 30 days",
        figure: String(soonDocs),
        go: q("docs"),
      },
      {
        key: "unread",
        label: "Read-and-sign signatures missing",
        figure: `${unread} on ${plural(unreadDocs, "document")}`,
        go: q("docs"),
      },
    ],
    c: [
      {
        key: "nc",
        label: "Nonconformities open",
        figure: phases.length
          ? `${open.length}: ${phases.map((x) => `${NC_PHASE_WORD[x.k].toLowerCase()} ${x.n}`).join(", ")}`
          : String(open.length),
        go: q("nc"),
      },
      {
        key: "cause",
        label: "Open without a root cause",
        figure: String(noCause),
        go: q("nc"),
      },
      {
        key: "audit",
        label: "Internal audit plan",
        figure: `${plural(s.audits.length, "section")} · ${plural(findings, "finding")}`,
        go: q("staff"),
      },
      {
        key: "qi",
        label: "Specimens rejected today",
        figure: `${share(rejected, received.length)} (${rejected} of ${received.length})`,
        go: q("qi"),
      },
    ],
    d: [
      {
        key: "compl",
        label: "Complaints recorded as nonconformities",
        figure: complaints.length
          ? `${complaints.length} · ${complaints.filter((n) => n.status !== "closed").length} open`
          : "None",
        go: q("nc"),
      },
      {
        key: "calls",
        label: "Critical results not yet reached",
        figure: String(unreached),
        go: { page: "criticals" },
      },
    ],
    e: [
      {
        key: "runs",
        label: "QC runs rejected, 20 days",
        figure: `${share(rej, s.runs.length)} (${rej} of ${s.runs.length})`,
        go: q("iqc"),
      },
      {
        key: "plans",
        label: "QC plans failed or not run today",
        figure: `${plansDown} failed · ${plansNotRun} not run`,
        go: q("iqc"),
      },
      {
        key: "kits",
        label: "Kit lots failing controls today",
        figure: `${failedKits} of ${kits.length}${expiredKits ? ` · ${expiredKits} expired` : ""}`,
        go: q("kits"),
      },
    ],
    f: [
      {
        key: "closed",
        label: "Nonconformities closed as effective",
        figure: `${effective} of ${closed.length} closed`,
        go: q("nc"),
      },
      {
        key: "prev",
        label: `Actions done from the ${r.previous.period} review`,
        figure: `${r.previous.total - r.previous.open} of ${r.previous.total}`,
      },
    ],
    g: [
      {
        key: "partners",
        label: "Referral partners without a signed agreement",
        figure: `${s.partners.filter((p) => !p.signed).length} of ${s.partners.length}`,
        go: { page: "sendouts" },
      },
      {
        key: "lost",
        label: "Lost referrals recorded",
        figure: String(s.ncs.filter((n) => n.source === "lost_referral").length),
        go: q("nc"),
      },
    ],
    h: [
      {
        key: "eqa",
        label: "Scored EQA samples acceptable",
        figure: scored.length
          ? `${share(ok, scored.length)} (${ok} of ${scored.length})`
          : "None scored yet",
        go: q("eqa"),
      },
      {
        key: "torun",
        label: "EQA rounds to run",
        figure: `${toRun.length}${pastDue ? ` · ${pastDue} past due` : ""}`,
        go: q("eqa"),
      },
      {
        key: "wait",
        label: "Rounds sent, waiting for a score",
        figure: String(notScoredRounds),
        go: q("eqa"),
      },
    ],
    i: [
      {
        key: "dev",
        label: "Bedside devices due a check",
        figure: `${s.devices.filter((d) => d.due).length} of ${s.devices.length} · ${s.devices.filter((d) => d.blocked).length} blocked`,
        go: q("bedside"),
      },
      {
        key: "ops",
        label: "Bedside operators lapsed or in grace",
        figure: `${lapsed} lapsed · ${grace} in grace`,
        go: q("bedside"),
      },
    ],
    j: [
      {
        key: "comp",
        label: "Staff not fully assessed this cycle",
        figure: `${s.competency.filter((c) => c.done.length < all).length} of ${s.competency.length}`,
        go: q("staff"),
      },
      {
        key: "late",
        label: "Competency assessments overdue",
        figure: String(s.competency.filter((c) => c.overdue).length),
        go: q("staff"),
      },
    ],
  };
}

/** "1 of 2 done · 1 overdue". */
export function actionsWord(acts: MrAction[]) {
  if (!acts.length) return null;
  const late = acts.filter(mrOverdue).length;
  return `${acts.filter((a) => a.done).length} of ${acts.length} done${late ? ` · ${late} overdue` : ""}`;
}

function ReviewCard() {
  const { s, mut, me, say, setAsk } = useLab();
  const r = s.qm.review;
  const desk = mrEvidence(s);
  const done = MR_KEYS.filter((k) => r.evaluated[k]).length;
  const outputs = (Object.keys(MR_OUTPUT_WORD) as MrOutput[]).map((o) => ({
    o,
    n: r.actions.filter((a) => a.output === o).length,
  }));
  return (
    <section aria-label="Management review" className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-2.5">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">Management review, {r.period}</h3>
        <span className="text-cap text-tk-ink-3">
          Meets {r.meets} · chair {r.chair} ·{" "}
          <span className={NUM}>
            {done} of {MR_KEYS.length}
          </span>{" "}
          inputs evaluated
        </span>
      </div>
      <ol className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {MR_KEYS.map((k) => {
          const ev = r.evaluated[k];
          const acts = r.actions.filter((a) => a.input === k);
          const top = desk[k][0];
          return (
            <li key={k} className="flex flex-col gap-1.5 px-4 py-3">
              <span className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
                <span className={cx("text-ui text-tk-ink w-5 shrink-0 font-semibold", NUM)}>
                  {k})
                </span>
                <span className="flex min-w-0 flex-[1_1_16rem] flex-col gap-0.5">
                  <span className="text-ui text-tk-ink">{MR_INPUTS[k]}</span>
                  {top ? (
                    <span className="text-cap text-tk-ink-3">
                      From the desk: {top.label}, <span className={NUM}>{top.figure}</span>
                    </span>
                  ) : null}
                  {ev ? (
                    <span className="text-cap text-tk-ink-2">
                      {ev.note}
                      {ev.gaps ? ` To change: ${ev.gaps}` : ""} · {ev.by}, {ev.at}
                      {ev.past?.length ? ` · revised ${plural(ev.past.length, "time")}` : ""}
                    </span>
                  ) : null}
                  {acts.length ? (
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      Actions {actionsWord(acts)}
                    </span>
                  ) : null}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {ev ? (
                    <Tag state="done">{ev.outcome ? MR_OUTCOME_WORD[ev.outcome] : "Evaluated"}</Tag>
                  ) : (
                    <Tag state="todo">To evaluate</Tag>
                  )}
                  <Button size="s" onClick={() => setAsk({ kind: "mrinput", key: k })}>
                    {ev ? "Open" : "Evaluate"}
                  </Button>
                </span>
              </span>
              {acts.length ? (
                <span className="flex flex-col gap-1 pl-8">
                  {acts.map((a) => (
                    <Checkbox
                      key={a.id}
                      label={a.what}
                      note={`${a.output ? `${MR_OUTPUT_WORD[a.output]} · ` : ""}${a.owner} · by ${a.due}${mrOverdue(a) ? " · overdue" : ""}`}
                      checked={a.done}
                      onChange={() => {
                        mut((d) => {
                          const x = d.qm.review.actions.find((y) => y.id === a.id)!;
                          x.done = !x.done;
                          log(
                            d,
                            me,
                            "Quality",
                            x.done ? "Finished a review action" : "Reopened a review action",
                            a.what,
                          );
                        });
                        say(a.done ? "Action reopened." : "Action done.");
                      }}
                    />
                  ))}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      <div className="border-tk-line flex flex-col gap-1 border-t px-4 py-2.5">
        <span className="text-cap text-tk-ink-2 font-medium">Review outputs</span>
        <span className={cx("text-cap text-tk-ink-2 flex flex-wrap gap-x-3 gap-y-0.5", NUM)}>
          {outputs.map((x) => (
            <span key={x.o}>
              {MR_OUTPUT_WORD[x.o]}: {x.n}
            </span>
          ))}
          <span>
            Open: {r.actions.filter((a) => !a.done).length} of {r.actions.length}
          </span>
        </span>
      </div>
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
        Inputs from ISO 15189:2022 8.9.2, outputs 8.9.3. Notes, owners and dates invented for the
        demo.
      </p>
    </section>
  );
}

function Stars({ n }: { n: number }) {
  return (
    <span className="text-tk-ink inline-flex items-center gap-1">
      <span aria-hidden className="tracking-wider">
        {"★".repeat(n)}
        <span className="text-tk-ink-4">{"☆".repeat(5 - n)}</span>
      </span>
      <span>
        {n} star{n === 1 ? "" : "s"}
      </span>
    </span>
  );
}

function SliptaCard() {
  const { s, lead, setAsk } = useLab();
  const a = s.qm.slipta;
  const st = sliptaStars(a);
  const pct = Math.round((st.total / SLIPTA_TOTAL) * 100);
  let head: ReactNode;
  if (st.stars !== null)
    head = (
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-title text-tk-ink font-semibold">
          <Stars n={st.stars} />
        </span>
        <span className={cx("text-ui text-tk-ink-2", NUM)}>
          {st.total} of {SLIPTA_TOTAL} points · {pct} %
        </span>
        {st.next ? (
          <span className="text-cap text-tk-ink-3">
            {st.next.from - st.total} points to {st.next.stars} stars
          </span>
        ) : null}
      </span>
    );
  else
    head = (
      <span className="text-ui text-tk-ink-2">
        {st.scored} of {SLIPTA_SECTIONS.length} sections scored · stars once all are
      </span>
    );
  return (
    <section aria-label="SLIPTA star level" className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-col gap-1.5 border-b px-4 py-2.5">
        <span className="flex flex-wrap items-center gap-2">
          <h3 className="text-ui text-tk-ink m-0 font-semibold">SLIPTA star level</h3>
          <span className="text-cap text-tk-ink-3">
            {a.kind === "internal" ? "Self-audit" : "Official audit"} · {a.at} · {a.by}
          </span>
          <span className="ml-auto">
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "slipta" })}
            >
              Record a section score
            </Button>
          </span>
        </span>
        {head}
        <span
          aria-hidden
          className="bg-tk-sunk rounded-ctl relative mt-1 block h-2 overflow-hidden"
        >
          <span
            className="bg-tk-ink-2 block h-full"
            style={{ width: `${(st.total / SLIPTA_TOTAL) * 100}%` }}
          />
          {SLIPTA_STARS.slice(1).map((b) => (
            <span
              key={b.stars}
              className="bg-tk-surface absolute top-0 h-full w-0.5"
              style={{ left: `${(b.from / SLIPTA_TOTAL) * 100}%` }}
            />
          ))}
        </span>
        <span className="text-cap text-tk-ink-3 flex flex-wrap gap-x-3">
          {SLIPTA_STARS.map((b) => (
            <span key={b.stars} className={NUM}>
              {b.stars}★ from {b.from} ({b.pct})
            </span>
          ))}
        </span>
      </div>
      <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {SLIPTA_SECTIONS.map((x) => {
          const v = a.scores[x.n];
          return (
            <li key={x.n}>
              <button
                type="button"
                onClick={() => setAsk({ kind: "slipta", section: x.n })}
                disabled={!lead}
                title={lead ? undefined : LEAD_ONLY}
                className="enabled:hover:bg-tk-hover ease-tk grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2 text-left transition-colors duration-100 motion-reduce:transition-none @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_6rem]"
              >
                <span className="text-ui text-tk-ink min-w-0">
                  <span className={cx("text-tk-ink-3 mr-1.5", NUM)}>{x.n}</span>
                  {x.name}
                </span>
                <span className={cx("text-ui text-tk-ink-2 text-right @3xl:order-3", NUM)}>
                  {v === undefined ? "Not scored" : `${v} of ${x.points}`}
                </span>
                <span
                  aria-hidden
                  className="bg-tk-sunk rounded-ctl col-span-2 block h-1.5 overflow-hidden @3xl:order-2 @3xl:col-span-1"
                >
                  <span
                    className="bg-tk-ink-3 block h-full"
                    style={{ width: `${((v ?? 0) / x.points) * 100}%` }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
        {SLIPTA_SOURCE}. Scores are invented for the demo.
      </p>
    </section>
  );
}

export function MgmtView() {
  return (
    <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <ReviewCard />
      <SliptaCard />
    </div>
  );
}
