/**
 * Downtime's newer views: the desk-wide strip (offline, a declared downtime, sync conflicts), the live downtime
 * card, the downtime record with each period's closing, the numbered paper forms with missing numbers flagged,
 * the second person's check of paper results, the continuity plans, the kit, and the simulated offline mode with
 * its queue and sync. State lives in `s.dt` and on the periods and forms (lab-downtime-data.ts).
 */
import type { DowntimePeriod, LabState, PaperForm } from "./lab-data";
import type { Conflict, ContPlan, Queued } from "./lab-downtime-data";
import { useState } from "react";
import { CloudOffIcon, RefreshCwIcon, SirenIcon, WifiOffIcon } from "lucide-react";

import { Banner, Button, Code, cx, NUM, StatusTag, Tag } from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import { Panel, PickField, TextField } from "./desk-frame";
import { CARD, FilterChip, PeekFacts, PeekHead, PeekTable } from "./desk-parts";
import { LEAD_ONLY, log, NOW, ptLine, PTS, test, useLab } from "./lab-data";
import {
  checksOpen,
  closingFigures,
  durationOf,
  liveDowntime,
  minsSay,
  missingForms,
  PERIOD_WORD,
  periodState,
  SCENARIO_DOWN,
  SCENARIO_WORD,
  scenarioOf,
  SCENARIOS,
} from "./lab-downtime-data";

export const clockOf = (when: string) => when.split(", ")[1] ?? when;
export const periodName = (p: DowntimePeriod) => {
  const sc = scenarioOf(p);
  return sc ? SCENARIO_DOWN[sc] : p.why;
};

/* ─── Offline: go, queue, sync ────────────────────────────────────────────────────────────────────── */

/** Simulate this computer losing the network. Another computer changes one waiting specimen meanwhile. */
export function goOffline(d: LabState, me: string) {
  const first = d.specs.find((x) => x.stage === "to_receive");
  d.dt.sync = null;
  d.dt.offline = {
    since: NOW.time,
    by: me,
    queue: [],
    remote: first
      ? {
          [first.id]: {
            what: `Received at the reception computer at ${NOW.time}`,
            by: "Rose Namata",
          },
        }
      : {},
  };
  log(d, me, "Downtime", "Network lost on this computer", `Since ${NOW.time} · working locally`);
}

/** Network back: each queued act is applied, unless another computer changed the same thing meanwhile. */
export function syncQueue(d: LabState, me: string) {
  const off = d.dt.offline;
  if (!off) return { applied: 0, conflicts: 0 };
  const applied: string[] = [];
  const conflicts: Conflict[] = [];
  for (const q of off.queue) {
    if (q.kind === "receive" && q.ref) {
      const x = d.specs.find((y) => y.id === q.ref);
      const remote = off.remote[q.ref];
      if (remote || !x || x.stage !== "to_receive") {
        conflicts.push({
          id: q.id,
          queued: q,
          theirs:
            remote?.what ??
            (x ? `Already ${x.stage.replace("_", " ")} on another computer` : "Removed"),
          theirsBy: remote?.by ?? "Another computer",
        });
        continue;
      }
      x.stage = "received";
      x.received = q.at;
      x.receivedBy = q.by;
      applied.push(q.label);
      log(d, q.by, "Bench", "Received a specimen (synced)", `${q.ref} · queued at ${q.at}`);
    } else {
      applied.push(q.label);
      log(d, q.by, "Downtime", "Note made offline (synced)", `${q.at} · ${q.label}`);
    }
  }
  d.dt.sync = { at: NOW.time, applied, conflicts };
  d.dt.offline = null;
  log(
    d,
    me,
    "Downtime",
    "Network back; queue synced",
    `${applied.length} applied · ${conflicts.length} conflict${conflicts.length === 1 ? "" : "s"}`,
  );
  return { applied: applied.length, conflicts: conflicts.length };
}

/** Keep one side of a sync conflict. */
export function keepSide(d: LabState, id: string, which: "ours" | "theirs", me: string) {
  const c = d.dt.sync?.conflicts.find((x) => x.id === id);
  if (!c) return;
  c.kept = { which, by: me, at: NOW.time };
  const x = c.queued.ref ? d.specs.find((y) => y.id === c.queued.ref) : undefined;
  if (x && c.queued.kind === "receive") {
    x.stage = x.stage === "to_receive" ? "received" : x.stage;
    x.received = which === "ours" ? c.queued.at : NOW.time;
    x.receivedBy = which === "ours" ? c.queued.by : c.theirsBy;
  }
  log(
    d,
    me,
    "Downtime",
    "Resolved a sync conflict",
    `${c.queued.label} · kept ${which === "ours" ? "this computer's" : `${c.theirsBy}'s`} record`,
  );
}

/* ─── The strip every page shows ──────────────────────────────────────────────────────────────────── */

/** Offline, a declared downtime, or unresolved sync conflicts: shown on every page until they end. */
export function DowntimeStrip({ here }: { here?: boolean }) {
  const { s, go, mut, me, say } = useLab();
  /* On the downtime page the live card says it, with its acts. */
  const live = here ? undefined : liveDowntime(s);
  const off = s.dt.offline;
  const open = s.dt.sync?.conflicts.filter((c) => !c.kept).length ?? 0;
  if (!live && !off && !open) return null;
  return (
    <div className="flex flex-col gap-2">
      {off ? (
        <Banner
          title="Offline: working on this computer"
          icon={<CloudOffIcon aria-hidden className="size-4" />}
          action={
            <span className="flex flex-wrap gap-1.5">
              <Button size="s" onClick={() => go("downtime", "offline")}>
                What still works
              </Button>
              <Button
                size="s"
                icon={<RefreshCwIcon aria-hidden className="size-4" />}
                onClick={() => {
                  let r = { applied: 0, conflicts: 0 };
                  mut((d) => {
                    r = syncQueue(d, me);
                  });
                  say(
                    r.conflicts
                      ? `Network back. ${r.applied} synced; ${r.conflicts} conflict${r.conflicts === 1 ? "" : "s"} to resolve.`
                      : `Network back. ${r.applied} queued action${r.applied === 1 ? "" : "s"} synced.`,
                  );
                  go("downtime", "offline");
                }}
              >
                Network back
              </Button>
            </span>
          }
        >
          No network since {off.since}. <span className={NUM}>{off.queue.length}</span> action
          {off.queue.length === 1 ? "" : "s"} queued; they sync when the network is back.
        </Banner>
      ) : null}
      {open ? (
        <Banner
          title={`Sync: ${open} conflict${open === 1 ? "" : "s"} to resolve`}
          icon={<RefreshCwIcon aria-hidden className="size-4" />}
          action={
            <Button size="s" onClick={() => go("downtime", "offline")}>
              Resolve
            </Button>
          }
        >
          Another computer changed the same record while this one was offline.
        </Banner>
      ) : null}
      {live ? (
        <Banner
          tone="accent"
          title={`Downtime: ${periodName(live)}`}
          icon={<SirenIcon aria-hidden className="size-4" />}
          action={
            <Button size="s" onClick={() => go("downtime", "enter")}>
              Open downtime
            </Button>
          }
        >
          Since {clockOf(live.from)} · {live.why}. Use the numbered paper forms.
        </Banner>
      ) : null}
    </div>
  );
}

/* ─── The live downtime, and periods still to close ───────────────────────────────────────────────── */

export function LiveCard() {
  const { s, setAsk, lead, go } = useLab();
  const live = liveDowntime(s);
  const ended = s.downtime.filter((p) => periodState(p) === "ended");
  if (!live && !ended.length) return null;
  return (
    <div className="flex flex-col gap-3">
      {live ? <LivePanel p={live} /> : null}
      {ended.map((p) => {
        const f = closingFigures(s, p, NOW.time);
        const left = [
          f.toEnter && `${f.toEnter} form${f.toEnter === 1 ? "" : "s"} to type in`,
          f.checks && `${f.checks} to check`,
          f.missing.length &&
            `${f.missing.length} missing number${f.missing.length === 1 ? "" : "s"}`,
        ].filter(Boolean);
        return (
          <section
            key={p.id}
            aria-label={`${p.id} not closed`}
            className={cx(CARD, "flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2")}
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui text-tk-ink font-medium">
                <Code>{p.id}</Code> {periodName(p)} ended, not closed
              </span>
              <span className="text-cap text-tk-ink-3">
                {left.length ? left.join(" · ") : "Paper cleared: ready to close"}
              </span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {f.checks ? (
                <Button size="s" onClick={() => go("downtime", "checks")}>
                  Second check
                </Button>
              ) : null}
              <Button
                size="s"
                disabledReason={lead ? undefined : LEAD_ONLY}
                onClick={() => setAsk({ kind: "dt", act: "close", id: p.id })}
              >
                Close with a summary
              </Button>
            </span>
          </section>
        );
      })}
    </div>
  );
}

function LivePanel({ p }: { p: DowntimePeriod }) {
  const { s, setAsk, go } = useLab();
  const out = s.forms.filter((f) => f.period === p.id && f.state === "issued");
  const back = s.forms.filter((f) => f.period === p.id && f.state !== "issued");
  const sc = scenarioOf(p);
  return (
    <Panel
      title={`Live downtime · ${periodName(p)}`}
      icon={<WifiOffIcon aria-hidden className="size-4" />}
      actions={
        <>
          <Button
            size="s"
            disabledReason={out.length ? undefined : "No forms are out on the bench"}
            onClick={() => setAsk({ kind: "dt", act: "return" })}
          >
            Return a used form
          </Button>
          {sc ? (
            <Button size="s" onClick={() => go("downtime", `plans|${sc}`)}>
              The {SCENARIO_WORD[sc].toLowerCase()} plan
            </Button>
          ) : null}
          <Button
            size="s"
            tone="primary"
            onClick={() => setAsk({ kind: "dt", act: "end", id: p.id })}
          >
            End the downtime
          </Button>
        </>
      }
      pad
    >
      <PeekFacts
        items={[
          ["Since", `${clockOf(p.from)} · ${minsSay(durationOf(p, NOW.time))} so far`],
          ["Reason", p.why],
          ["Declared by", p.declaredBy ?? p.by],
          ["Told", p.told?.length ? p.told.join(", ") : "Not recorded"],
          [
            "Forms out",
            out.length ? `${out.length}: ${out[0]!.no} to ${out.at(-1)!.no}` : "None out",
          ],
          ["Forms back", String(back.length)],
        ]}
      />
    </Panel>
  );
}

/* ─── The record of downtimes ─────────────────────────────────────────────────────────────────────── */

export function PeriodsView() {
  const { s, setAsk, lead } = useLab();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <span className="flex flex-wrap gap-1.5">
        <Button
          size="s"
          disabledReason={lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "period" })}
        >
          Record a past downtime
        </Button>
      </span>
      <PeekTable<DowntimePeriod>
        label="Downtimes"
        open={open}
        onOpen={setOpen}
        rowKey={(p) => p.id}
        groups={[{ title: "", rows: s.downtime }]}
        empty="No downtime recorded."
        cols={[
          {
            key: "what",
            head: "Downtime",
            cell: (p) => (
              <span className="flex min-w-0 flex-col">
                <span className="text-tk-ink">
                  <Code>{p.id}</Code> {periodName(p)}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {p.from.split(",")[0]} · {clockOf(p.from)}–{p.to ? clockOf(p.to) : "now"}
                </span>
              </span>
            ),
          },
          {
            key: "mins",
            head: "Lasted",
            right: true,
            wide: true,
            cell: (p) => <span className={NUM}>{minsSay(durationOf(p, NOW.time))}</span>,
          },
          {
            key: "state",
            head: "State",
            cell: (p) => {
              const st = periodState(p);
              return (
                <Tag state={st === "live" ? "live" : st === "ended" ? "doing" : "done"}>
                  {PERIOD_WORD[st]}
                </Tag>
              );
            },
          },
        ]}
        peek={(p) => <PeriodPeek p={p} />}
      />
    </>
  );
}

function PeriodPeek({ p }: { p: DowntimePeriod }) {
  const { s, setAsk, lead } = useLab();
  const st = periodState(p);
  const f = closingFigures(s, p, NOW.time);
  const c = p.closing;
  return (
    <>
      <PeekFacts
        items={[
          ["Reason", p.why],
          ["Declared or recorded by", p.declaredBy ?? p.by],
          ["Told", p.told?.length ? p.told.join(", ") : "Not recorded"],
          ["Ended by", p.endedBy ?? (p.to ? "Not recorded" : "Still live")],
        ]}
      />
      {c ? (
        <>
          <PeekHead>
            Closing summary · {c.by}, {c.at}
          </PeekHead>
          <PeekFacts
            items={[
              ["Duration", minsSay(c.mins)],
              ["Results issued on paper", String(c.paper)],
              ["Results typed back in", String(c.backEntered)],
              ["Forms missing", c.missing.length ? c.missing.join(", ") : "None"],
            ]}
          />
          <span className="text-ui text-tk-ink">Lessons: {c.lessons}</span>
        </>
      ) : (
        <>
          <PeekHead>So far</PeekHead>
          <PeekFacts
            items={[
              ["Results on paper", String(f.paper)],
              ["Typed back in", String(f.backEntered)],
              ["To type in", String(f.toEnter)],
              ["Forms missing", f.missing.length ? f.missing.join(", ") : "None"],
            ]}
          />
          <span className="flex flex-wrap gap-1.5">
            {st === "live" ? (
              <Button size="s" onClick={() => setAsk({ kind: "dt", act: "end", id: p.id })}>
                End the downtime
              </Button>
            ) : (
              <Button
                size="s"
                disabledReason={lead ? undefined : LEAD_ONLY}
                onClick={() => setAsk({ kind: "dt", act: "close", id: p.id })}
              >
                Close with a summary
              </Button>
            )}
          </span>
        </>
      )}
    </>
  );
}

/* ─── Numbered paper forms ────────────────────────────────────────────────────────────────────────── */

type FormFilter = "all" | "missing" | "issued" | "to_enter" | "entered" | "reserved" | "voided";
const FORM_FILTER_WORD: Record<FormFilter, string> = {
  all: "All",
  missing: "Missing",
  issued: "Out on the bench",
  to_enter: "To type in",
  entered: "Typed in",
  reserved: "Blank, in stock",
  voided: "Void",
};
export const FORM_STATE_WORD: Record<PaperForm["state"], string> = {
  reserved: "Blank, in stock",
  issued: "Out on the bench",
  to_enter: "To type in",
  entered: "Typed in",
  voided: "Void",
};

export function PaperFormsView() {
  const { s, setAsk } = useLab();
  const [filter, setFilter] = useState<FormFilter>("all");
  const missing = new Set(s.downtime.flatMap((p) => missingForms(s, p)).sort());
  const skipped = [...missing].filter((no) => !s.forms.some((f) => f.no === no));
  const rows: (PaperForm & { gone?: boolean })[] = [
    ...s.forms.map((f) => ({ ...f, gone: missing.has(f.no) })),
    ...skipped.map((no) => ({
      no,
      state: "issued" as const,
      gone: true,
      period: s.downtime.find((p) => missingForms(s, p).includes(no))?.id,
    })),
  ].sort((a, b) => a.no.localeCompare(b.no));
  const passOf = (k: FormFilter, f: (typeof rows)[number]) =>
    k === "all"
      ? true
      : k === "missing"
        ? !!f.gone
        : k === "issued"
          ? f.state === "issued" && !f.gone
          : f.state === k;
  const pass = (f: (typeof rows)[number]) => passOf(filter, f);
  const n = (k: FormFilter) => rows.filter((f) => passOf(k, f)).length;
  return (
    <>
      {missing.size ? (
        <Banner title={`Missing form numbers: ${missing.size}`}>
          {[...missing].join(", ")}. Each number is used once; find the form or record why it is
          gone before the downtime closes.
        </Banner>
      ) : null}
      <span className="flex flex-wrap items-center gap-1.5">
        {(Object.keys(FORM_FILTER_WORD) as FormFilter[]).map((k) => (
          <FilterChip
            key={k}
            label={FORM_FILTER_WORD[k]}
            n={n(k)}
            on={filter === k}
            onClick={() => setFilter(k)}
          />
        ))}
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Button
            size="s"
            disabledReason={
              s.forms.some((f) => f.state === "issued")
                ? undefined
                : "No forms are out on the bench"
            }
            onClick={() => setAsk({ kind: "dt", act: "return" })}
          >
            Return a used form
          </Button>
          <Button size="s" onClick={() => setAsk({ kind: "forms" })}>
            Print more
          </Button>
        </span>
      </span>
      <section aria-label="Numbered paper forms" className={CARD}>
        <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
          {rows.filter(pass).map((f) => {
            const sp = s.specs.find((x) => x.downtimeForm === f.no);
            return (
              <li key={f.no} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink">
                    <Code>{f.no}</Code>
                    {f.test ? ` · ${test(f.test).name}` : ""}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {[
                      f.period && `Used in ${f.period}`,
                      f.written && `Written: ${f.written.no}`,
                      sp && `Specimen ${sp.id}`,
                      f.gone && !s.forms.some((x) => x.no === f.no) && "Number never seen",
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Not used"}
                  </span>
                </span>
                {f.gone ? (
                  <Tag state="doing">Missing</Tag>
                ) : (
                  <Tag
                    state={
                      f.state === "to_enter" ? "todo" : f.state === "entered" ? "done" : undefined
                    }
                  >
                    {FORM_STATE_WORD[f.state]}
                  </Tag>
                )}
              </li>
            );
          })}
          {!rows.filter(pass).length ? (
            <li className="text-ui text-tk-ink-3 px-3 py-6 text-center">No form here.</li>
          ) : null}
        </ul>
      </section>
    </>
  );
}

/* ─── Second check of paper results typed back in ─────────────────────────────────────────────────── */

export function ChecksView() {
  const { s, setAsk, me, lead } = useLab();
  const entered = s.forms.filter((f) => f.state === "entered" && f.check);
  const open = checksOpen(s);
  const done = entered.filter((f) => !open.includes(f));
  const row = (f: PaperForm) => {
    const sp = s.specs.find((x) => x.downtimeForm === f.no);
    const c = f.check;
    const mine = sp?.enteredBy === me;
    return (
      <li key={f.no} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-ui text-tk-ink">
            <Code>{f.no}</Code> · {sp ? test(sp.test).name : f.test ? test(f.test).name : "Form"}
          </span>
          <span className="text-cap text-tk-ink-3">
            {sp
              ? `${ptLine(sp.pt)} · ${sp.id} · typed in by ${sp.enteredBy}`
              : "Specimen not found"}
            {c?.state === "mismatch" ? ` · does not match: ${c.diff.join(", ")}` : ""}
            {c?.state === "match" ? ` · checked by ${c.by}` : ""}
            {c?.state === "resolved" ? ` · resolved by ${c.fix?.by}` : ""}
          </span>
        </span>
        {!c ? (
          <>
            <Tag state="todo">To check</Tag>
            <Button
              size="s"
              disabledReason={
                mine
                  ? "You typed this one in. A second person checks it; change who is signed in under Demo."
                  : undefined
              }
              onClick={() => setAsk({ kind: "dt", act: "check", id: f.no })}
            >
              Check against the form
            </Button>
          </>
        ) : c.state === "mismatch" ? (
          <>
            <Tag state="doing">Mismatch · release blocked</Tag>
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "dt", act: "resolve", id: f.no })}
            >
              Resolve
            </Button>
          </>
        ) : (
          <Tag state="done">{c.state === "match" ? "Matches the form" : "Resolved"}</Tag>
        )}
      </li>
    );
  };
  return (
    <>
      <Panel title="To check" count={open.length} aside="Release waits for a match">
        {open.length ? (
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {open.map(row)}
          </ul>
        ) : (
          <Empty
            title="Nothing to check"
            why="Every paper result typed back in has been checked against its form by a second person."
          />
        )}
      </Panel>
      {done.length ? (
        <Panel title="Checked" count={done.length}>
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {done.map(row)}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}

/* ─── Continuity plans ────────────────────────────────────────────────────────────────────────────── */

export function PlansView({ focus }: { focus?: string }) {
  const { s, setAsk, lead } = useLab();
  return (
    <div className="grid items-start gap-3 @4xl:grid-cols-2">
      {SCENARIOS.map((sc) => {
        const pl = s.dt.plans.find((p) => p.scenario === sc);
        return pl ? (
          <PlanCard
            key={sc}
            pl={pl}
            on={focus === sc}
            edit={() => setAsk({ kind: "dt", act: "plan", id: sc })}
            tested={() => setAsk({ kind: "dt", act: "plantest", id: sc })}
            lead={lead}
          />
        ) : null;
      })}
    </div>
  );
}

function PlanCard({
  pl,
  on,
  edit,
  tested,
  lead,
}: {
  pl: ContPlan;
  on: boolean;
  edit: () => void;
  tested: () => void;
  lead: boolean;
}) {
  return (
    <section
      aria-label={`${SCENARIO_WORD[pl.scenario]} plan`}
      className={cx(CARD, "flex min-w-0 flex-col", on && "border-tk-ink")}
    >
      <div className="flex flex-wrap items-center gap-2 px-3 pt-2.5 pb-2">
        <h3 className="text-ui text-tk-ink m-0 flex-1 font-semibold">
          {SCENARIO_DOWN[pl.scenario]}
        </h3>
        {pl.tested ? (
          <span className="text-cap text-tk-ink-3">
            Last tested {pl.tested.at} · {pl.tested.by}
          </span>
        ) : (
          <Tag state="doing">Never tested</Tag>
        )}
      </div>
      <ol className="border-tk-line divide-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
        {pl.steps.map((st, i) => (
          <li key={st.id} className="flex gap-2 px-3 py-1.5">
            <span className={cx("text-cap text-tk-ink-3 w-4 shrink-0 pt-px", NUM)}>{i + 1}</span>
            <span className="flex min-w-0 flex-col">
              <span className="text-ui text-tk-ink">{st.text}</span>
              <span className="text-cap text-tk-ink-3">{st.owner}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-1 px-3 py-2">
        <PeekHead>Contacts</PeekHead>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {pl.contacts.map((c) => (
            <li key={c.id} className="text-cap text-tk-ink-2">
              <span className="text-tk-ink font-medium">{c.name}</span> · {c.role} · {c.reach}
            </li>
          ))}
        </ul>
      </div>
      <span className="border-tk-line flex flex-wrap justify-end gap-1.5 border-t px-3 py-2">
        <Button size="s" disabledReason={lead ? undefined : LEAD_ONLY} onClick={edit}>
          Edit the plan
        </Button>
        <Button size="s" onClick={tested}>
          Record a test
        </Button>
      </span>
    </section>
  );
}

/* ─── Kit ─────────────────────────────────────────────────────────────────────────────────────────── */

export function KitView() {
  const { s, setAsk, setView } = useLab();
  const k = s.dt.kit;
  const missing = k.items.filter((i) => !i.ok);
  return (
    <>
      <Panel
        title="Downtime kit"
        count={`${k.items.length - missing.length} of ${k.items.length}`}
        aside={k.checked ? `Last checked ${k.checked.at} by ${k.checked.by}` : "Never checked"}
        actions={
          <Button size="s" tone="primary" onClick={() => setAsk({ kind: "dt", act: "kit" })}>
            Check the kit
          </Button>
        }
      >
        <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
          {k.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-ui text-tk-ink">{i.name}</span>
                <span className="text-cap text-tk-ink-3">
                  {i.where}
                  {i.note ? ` · ${i.note}` : ""}
                </span>
              </span>
              {i.id === "ranges" || i.id === "forms" ? (
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => setView("downtime", i.id === "ranges" ? "print|ranges" : "print")}
                >
                  Print
                </Button>
              ) : null}
              {i.ok ? (
                <StatusTag tone="ok">In the kit</StatusTag>
              ) : (
                <StatusTag tone="caution">Missing</StatusTag>
              )}
            </li>
          ))}
        </ul>
      </Panel>
      {k.history.length ? (
        <Panel title="Checks before" count={k.history.length}>
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {k.history.map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex flex-col px-3 py-2">
                <span className="text-ui text-tk-ink">
                  {h.at} · {h.by}
                </span>
                <span className="text-cap text-tk-ink-3">
                  {h.missing.length ? `Missing: ${h.missing.join(", ")}` : "Nothing missing"}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </>
  );
}

/* ─── Offline mode (simulated) ────────────────────────────────────────────────────────────────────── */

const WORKS = [
  "Receive specimens by label: the receipt queues on this computer",
  "Note calls and phoned results: the note queues",
  "Read what was open on this screen before the network went",
  "Paper forms for anything new",
];
const WAITS = [
  "Releasing results to the wards",
  "New orders from the wards",
  "Patient search in the hospital register",
  "Send-out manifests and partner results",
  "HMIS 105 export",
];

export function OfflineView() {
  const { s, mut, me, say, go } = useLab();
  const off = s.dt.offline;
  const sync = s.dt.sync;
  const [spec, setSpec] = useState("");
  const [note, setNote] = useState("");
  const waiting = s.specs.filter(
    (x) => x.stage === "to_receive" && !off?.queue.some((q) => q.ref === x.id),
  );
  const add = (q: Omit<Queued, "id" | "at" | "by">) =>
    mut((d) => {
      d.seq += 1;
      d.dt.offline!.queue.push({ ...q, id: `q${d.seq}`, at: NOW.time, by: me });
    });
  return (
    <>
      {!off ? (
        <section className={cx(CARD, "flex flex-wrap items-center gap-3 px-3 py-2.5")}>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-tk-ink font-medium">This computer is online</span>
            <span className="text-cap text-tk-ink-3">
              Simulate a lost network to see what still works and how the queue syncs.
            </span>
          </span>
          <Button
            size="s"
            icon={<CloudOffIcon aria-hidden className="size-4" />}
            onClick={() => {
              mut((d) => goOffline(d, me));
              say("Network lost. Working on this computer; actions queue.");
            }}
          >
            Simulate losing the network
          </Button>
        </section>
      ) : null}
      {off ? (
        <>
          <div className="grid items-start gap-3 @3xl:grid-cols-2">
            <Panel title="Still works on this computer" pad>
              <ul className="text-ui text-tk-ink m-0 flex list-disc flex-col gap-1 pl-4">
                {WORKS.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Panel>
            <Panel title="Waits for the network" pad>
              <ul className="text-ui text-tk-ink m-0 flex list-disc flex-col gap-1 pl-4">
                {WAITS.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Panel>
          </div>
          <Panel title="Do it on this computer" pad>
            <div className="grid items-end gap-3 @2xl:grid-cols-[minmax(0,1fr)_auto]">
              <PickField
                label="Receive a specimen"
                value={spec}
                onChange={setSpec}
                placeholder="Choose a specimen waiting at reception"
                options={waiting.map((x) => ({
                  value: x.id,
                  label: `${x.id} · ${PTS[x.pt]!.name} · ${test(x.test).name}`,
                }))}
              />
              <Button
                size="s"
                disabledReason={spec ? undefined : "Choose the specimen first"}
                onClick={() => {
                  const x = s.specs.find((y) => y.id === spec)!;
                  add({
                    kind: "receive",
                    ref: spec,
                    label: `Receive ${spec} · ${test(x.test).name}`,
                  });
                  setSpec("");
                  say(`${spec} received on this computer. Queued.`);
                }}
              >
                Receive, queued
              </Button>
            </div>
            <div className="grid items-end gap-3 @2xl:grid-cols-[minmax(0,1fr)_auto]">
              <TextField label="Note a call or a phoned result" value={note} onChange={setNote} />
              <Button
                size="s"
                disabledReason={note.trim().length >= 4 ? undefined : "Write the note first"}
                onClick={() => {
                  add({ kind: "note", label: note.trim() });
                  setNote("");
                  say("Note queued.");
                }}
              >
                Note, queued
              </Button>
            </div>
          </Panel>
          <Panel
            title="Queued on this computer"
            count={off.queue.length}
            aside={`Offline since ${off.since}`}
            actions={
              <Button
                size="s"
                tone="primary"
                icon={<RefreshCwIcon aria-hidden className="size-4" />}
                onClick={() => {
                  let r = { applied: 0, conflicts: 0 };
                  mut((d) => {
                    r = syncQueue(d, me);
                  });
                  say(
                    r.conflicts
                      ? `Network back. ${r.applied} synced; ${r.conflicts} conflict${r.conflicts === 1 ? "" : "s"} to resolve.`
                      : `Network back. ${r.applied} queued action${r.applied === 1 ? "" : "s"} synced.`,
                  );
                }}
              >
                Network back
              </Button>
            }
          >
            {off.queue.length ? (
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {off.queue.map((q) => (
                  <li key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-ui text-tk-ink">{q.label}</span>
                      <span className="text-cap text-tk-ink-3">
                        {q.at} · {q.by}
                      </span>
                    </span>
                    <Tag state="todo">Queued</Tag>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty
                title="Nothing queued"
                why="What you do on this computer while offline waits here."
              />
            )}
          </Panel>
        </>
      ) : null}
      {sync ? <SyncPanel /> : null}
      {!off && !sync ? null : (
        <span>
          <Button size="s" tone="ghost" onClick={() => go("audit")}>
            See it in the audit trail
          </Button>
        </span>
      )}
    </>
  );
}

function SyncPanel() {
  const { s, mut, me, say } = useLab();
  const sync = s.dt.sync!;
  const open = sync.conflicts.filter((c) => !c.kept);
  return (
    <Panel
      title={`Synced at ${sync.at}`}
      count={`${sync.applied.length} applied`}
      aside={
        open.length
          ? `${open.length} conflict${open.length === 1 ? "" : "s"}: choose which record stands`
          : "No conflict left"
      }
    >
      <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
        {sync.conflicts.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 px-3 py-2.5">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-ui text-tk-ink flex-1 font-medium">{c.queued.label}</span>
              {c.kept ? (
                <Tag state="done">
                  Kept {c.kept.which === "ours" ? "this computer's" : `${c.theirsBy}'s`}
                </Tag>
              ) : (
                <Tag state="doing">Conflict</Tag>
              )}
            </span>
            <span className="grid gap-2 @2xl:grid-cols-2">
              <span className="bg-tk-sunk rounded-ctl flex flex-col px-3 py-2">
                <span className="text-cap text-tk-ink-3">This computer, offline</span>
                <span className="text-ui text-tk-ink">
                  Received at {c.queued.at} by {c.queued.by}
                </span>
              </span>
              <span className="bg-tk-sunk rounded-ctl flex flex-col px-3 py-2">
                <span className="text-cap text-tk-ink-3">Meanwhile, another computer</span>
                <span className="text-ui text-tk-ink">
                  {c.theirs} by {c.theirsBy}
                </span>
              </span>
            </span>
            {!c.kept ? (
              <span className="flex flex-wrap justify-end gap-1.5">
                <Button
                  size="s"
                  onClick={() => {
                    mut((d) => keepSide(d, c.id, "theirs", me));
                    say(`Kept ${c.theirsBy}'s record.`);
                  }}
                >
                  Keep the other computer&rsquo;s
                </Button>
                <Button
                  size="s"
                  onClick={() => {
                    mut((d) => keepSide(d, c.id, "ours", me));
                    say("Kept this computer's record.");
                  }}
                >
                  Keep this computer&rsquo;s
                </Button>
              </span>
            ) : null}
          </li>
        ))}
        {sync.applied.map((a, i) => (
          <li key={`${a}-${i}`} className="flex flex-wrap items-center gap-x-3 px-3 py-2">
            <span className="text-ui text-tk-ink flex-1">{a}</span>
            <Tag state="done">Synced</Tag>
          </li>
        ))}
        {!sync.conflicts.length && !sync.applied.length ? (
          <li className="text-ui text-tk-ink-3 px-3 py-4">Nothing was queued.</li>
        ) : null}
      </ul>
    </Panel>
  );
}
