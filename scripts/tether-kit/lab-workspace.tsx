/**
 * The bench as one workspace in three columns (the lab canvas's "Bench: queue, result, checks"): the queue of the
 * stage on the left, urgent and late first; the chosen specimen in the middle (the patient band, the clinical
 * question with the working diagnosis behind a logged reveal, and the result grid: each result in its locked unit,
 * the range for the patient's age and sex, the flag, and the last value); and on the right what must be clear
 * before release, the delta decision with "Ask the ward", and each result's last 30 days. Under 1,024 px the
 * columns stack. Ranges and the High or Low flag come from lab-ranges.ts (the test menu's values in effect);
 * critical limits are not computed here.
 */
import type { LabState, Spec, Stage, Test } from "./lab-data";
import type { CritHit, Flag, Range } from "./lab-ranges";
import type { ReactNode } from "react";
import { useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, EyeIcon, LockIcon, MessageSquareIcon } from "lucide-react";

import {
  Button,
  Code,
  cx,
  FOCUS,
  ICON,
  LineChart,
  NUM,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { Empty, LockedUnit } from "./desk-fields";
import { Inset, PickField } from "./desk-frame";
import { CARD, PeekHead } from "./desk-parts";
import {
  analyser,
  DELTA_WORD,
  gates,
  lateBy,
  LEAD_ONLY,
  log,
  NOW,
  PTS,
  qcHeld,
  REJECT_WORD,
  SECTION_WORD,
  specPeople,
  STAGE_WORD,
  test,
  useLab,
} from "./lab-data";
import { SpecTags } from "./lab-parts";
import { critHit, flagOf, rangeFor } from "./lab-ranges";

/* ─── A test's results, their values and their checks ─────────────────────────────────────────────── */

/** The results a test gives: its parts, or the test itself as one result. */
export const partsOf = (t: Test) =>
  t.parts ?? [{ id: "main", name: t.name, unit: t.unit, dp: t.dp }];
/** The values entered so far, by part. */
export const valuesOf = (sp: Spec): Record<string, string> =>
  sp.parts ?? (sp.value ? { main: sp.value } : {});
/** Strict reading against the catalogue's decimals: typed exactly as the analyser prints it. */
export const partError = (dp: number, v: string) => {
  const t = v.trim();
  if (!t) return undefined;
  const ok = (dp ? new RegExp(`^\\d+\\.\\d{${dp}}$`) : /^\d+$/).test(t);
  return ok
    ? undefined
    : `Type it with ${dp ? `${dp} decimal${dp > 1 ? "s" : ""}` : "no decimals"}`;
};
/** Every result typed and read cleanly. */
export const allClean = (t: Test, vals: Record<string, string>) =>
  partsOf(t).every((p) => (vals[p.id] ?? "").trim() && !partError(p.dp, vals[p.id]!));

/** Write the entered results: the specimen goes to To verify as a preliminary result. */
export function writeResult(d: LabState, id: string, vals: Record<string, string>, me: string) {
  const x = d.specs.find((y) => y.id === id)!;
  const t = test(x.test);
  const ps = partsOf(t);
  x.stage = "verify";
  x.value = vals[ps[0]!.id]!.trim();
  x.parts = t.parts ? Object.fromEntries(ps.map((p) => [p.id, vals[p.id]!.trim()])) : undefined;
  x.enteredBy = me;
  x.entered = NOW.time;
  return x;
}

/* ─── Before release, and the next acts ───────────────────────────────────────────────────────────── */

export function Gates({ sp }: { sp: Spec }) {
  const { s } = useLab();
  return (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {gates(s, sp).map((g) => (
        <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
          <span className="text-ui text-tk-ink w-16 shrink-0 font-medium">{g.label}</span>
          <span className="text-cap text-tk-ink-2 min-w-0 flex-1">{g.word}</span>
          <Tag state={g.ok ? "done" : "doing"}>{g.ok ? "Clear" : "Waiting"}</Tag>
        </li>
      ))}
    </ul>
  );
}

/** What one specimen does next, by stage. */
export function Acts({ sp, vals }: { sp: Spec; vals?: Record<string, string> }) {
  const { s, mut, say, me, setAsk, go, lead } = useLab();
  const g = gates(s, sp);
  const blocked = g.find((x) => !x.ok);
  const t = test(sp.test);
  const reject = (
    <Button size="s" onClick={() => setAsk({ kind: "reject", id: sp.id })}>
      Reject specimen
    </Button>
  );
  const entry = vals !== undefined;
  const clean = entry && allClean(t, vals);
  const firstGap = entry
    ? partsOf(t).find((p) => !(vals[p.id] ?? "").trim() || partError(p.dp, vals[p.id]!))
    : undefined;
  const critPart = entry
    ? partsOf(t).find((p) => critHit(t.parts ? p.id : t.id, vals[p.id] ?? "", s.menu.ranges))
    : undefined;
  if (sp.stage === "to_receive")
    return (
      <>
        {reject}
        <Button size="s" tone="primary" onClick={() => setAsk({ kind: "receive", id: sp.id })}>
          Receive
        </Button>
      </>
    );
  if (sp.stage === "received" && !entry)
    return (
      <>
        {reject}
        <Button size="s" tone="primary" onClick={() => setAsk({ kind: "load", ids: [sp.id] })}>
          Put on the analyser
        </Button>
      </>
    );
  if (entry)
    return (
      <>
        {reject}
        <Button
          size="s"
          disabledReason={clean ? undefined : `Type ${firstGap?.name ?? "every result"} first`}
          onClick={() => setAsk({ kind: "result", id: sp.id, vals, crit: true })}
        >
          Mark critical and save
        </Button>
        <Button
          size="s"
          tone="primary"
          disabledReason={
            clean
              ? critPart
                ? `${critPart.name} is beyond the critical limit: mark it critical`
                : undefined
              : firstGap && (vals[firstGap.id] ?? "").trim()
                ? `${firstGap.name}: ${partError(firstGap.dp, vals[firstGap.id]!)}`
                : `Type ${firstGap?.name ?? "every result"} first`
          }
          onClick={() => {
            mut((d) => {
              const x = writeResult(d, sp.id, vals, me);
              log(d, me, "Bench", "Saved a preliminary result", `${x.id} · ${t.name}`);
            });
            say(`${t.name} saved as preliminary. It waits in To verify for a second look.`);
          }}
        >
          Save preliminary
        </Button>
      </>
    );
  if (sp.stage === "verify")
    return (
      <Button size="s" tone="primary" onClick={() => setAsk({ kind: "verify", id: sp.id })}>
        Verify
      </Button>
    );
  if (sp.stage === "release")
    return (
      <>
        {qcHeld(s, sp.test) && !sp.qcOverride ? (
          <Button
            size="s"
            disabledReason={lead ? undefined : LEAD_ONLY}
            onClick={() => setAsk({ kind: "override", id: sp.id })}
          >
            Override the QC hold
          </Button>
        ) : null}
        <Button
          size="s"
          tone="primary"
          disabledReason={blocked ? `${blocked.label}: ${blocked.word}` : undefined}
          onClick={() => setAsk({ kind: "release", id: sp.id })}
        >
          {sp.critical ? "Release and alert" : "Release"}
        </Button>
      </>
    );
  if (sp.stage === "released")
    return (
      <>
        <Button size="s" onClick={() => go("results", `open:${sp.id}`)}>
          Open in Results
        </Button>
        <Button size="s" onClick={() => setAsk({ kind: "report", id: sp.id })}>
          Report
        </Button>
      </>
    );
  return null;
}

/* ─── The queue ───────────────────────────────────────────────────────────────────────────────────── */

function Queue({
  rows,
  stage,
  openId,
  onOpen,
}: {
  rows: Spec[];
  stage: Stage;
  openId: string | null;
  onOpen: (id: string) => void;
}) {
  return (
    <section aria-label="Queue" className={cx(CARD, "flex min-w-0 flex-col")}>
      <h2 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-3 py-1.5 font-medium">
        <span className={cx("text-tk-ink", NUM)}>{rows.length}</span>{" "}
        {STAGE_WORD[stage].toLowerCase()}
        {stage === "released" || stage === "rejected" ? "" : " · urgent and late first"}
      </h2>
      {rows.length ? (
        <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
          {rows.map((sp) => {
            const p = PTS[sp.pt]!;
            const late = lateBy(sp);
            const on = sp.id === openId;
            return (
              <li key={sp.id}>
                <button
                  type="button"
                  aria-current={on || undefined}
                  onClick={() => onOpen(sp.id)}
                  className={cx(
                    "ease-tk flex w-full flex-col gap-1 px-3 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                    on ? "bg-tk-accent-tint" : "hover:bg-tk-hover",
                    FOCUS,
                  )}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-ui text-tk-ink min-w-0 font-semibold">{p.name}</span>
                    <span className={cx("text-cap text-tk-ink-2 shrink-0", NUM)}>
                      {stage === "released"
                        ? sp.released
                        : stage === "rejected"
                          ? sp.rejected?.at
                          : late
                            ? `Late ${late} min`
                            : `${sp.waited} min`}
                    </span>
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {p.no} · {test(sp.test).name} · {sp.from}
                  </span>
                  <SpecTags sp={sp} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty
          title={`Nothing is ${STAGE_WORD[stage].toLowerCase()}`}
          why={
            stage === "to_receive"
              ? "Specimens appear here when a ward sends them. Scan a label to receive one that is not listed."
              : stage === "rejected"
                ? "No specimen was rejected today. A rejection tells the ward why, in words."
                : "Specimens move here from the stage before. Change the section filter to see others."
          }
        />
      )}
    </section>
  );
}

/* ─── The middle: patient band, question, result grid ─────────────────────────────────────────────── */

function Band({ sp }: { sp: Spec }) {
  const { mut, me } = useLab();
  const [shown, setShown] = useState(false);
  const p = PTS[sp.pt]!;
  const who = specPeople(sp);
  const rows: (readonly [string, ReactNode, ReactNode?])[] = [
    ["Hospital no.", p.no],
    ["Age, sex", `${p.age} · ${p.sex}`],
    ["Lab no.", <Code key="c">{sp.id}</Code>],
    ["From", sp.from],
    ["Requested by", who.orderedBy],
    ["Collected", sp.collected, `by ${who.collectedBy}${who.role ? ` · ${who.role}` : ""}`],
    ["Received", sp.received ?? "Not yet", sp.receivedBy ? `by ${sp.receivedBy}` : undefined],
    [
      "Diagnosis",
      !sp.diagnosis ? (
        <span className="text-tk-ink-3">Not on the request</span>
      ) : shown ? (
        sp.diagnosis
      ) : (
        <button
          type="button"
          onClick={() => {
            setShown(true);
            mut((d) => log(d, me, "Bench", "Viewed the working diagnosis", sp.id));
          }}
          className={cx(
            "rounded-ctl text-tk-accent inline-flex items-center gap-1 underline-offset-2 hover:underline",
            FOCUS,
          )}
        >
          <EyeIcon {...ICON} className="size-3.5" /> Show
        </button>
      ),
      sp.diagnosis ? (shown ? "Your view is logged" : "Viewing is logged") : undefined,
    ],
  ];
  return (
    <div className="border-tk-line flex flex-col gap-2.5 border-b px-4 py-3">
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-head text-tk-ink font-semibold">{p.name}</span>
        <SpecTags sp={sp} />
      </span>
      <dl className="text-cap m-0 grid grid-cols-2 gap-x-4 gap-y-2 @lg:grid-cols-4">
        {rows.map(([k, v, sub]) => (
          <div key={k} className="flex min-w-0 flex-col">
            <dt className="text-tk-ink-3">{k}</dt>
            <dd className={cx("text-tk-ink m-0", NUM)}>{v}</dd>
            {sub ? <dd className="text-tk-ink-3 m-0">{sub}</dd> : null}
          </div>
        ))}
      </dl>
    </div>
  );
}

function Question({ sp }: { sp: Spec }) {
  return (
    <div className="border-tk-line text-ui border-b px-4 py-2">
      <span className="text-tk-ink-2">
        Clinical question:{" "}
        <span className="text-tk-ink">{sp.question ?? "None written on the request"}</span>
      </span>
    </div>
  );
}

function RangeCell({ r }: { r: Range }) {
  const has = r.lo !== undefined || r.hi !== undefined;
  return (
    <span className="flex flex-col" title={r.source || undefined}>
      <span className={cx(has ? "text-tk-ink-2" : "text-tk-ink-3", NUM)}>{r.text}</span>
      {r.band ? <span className="text-tk-ink-3">{r.band}</span> : null}
    </span>
  );
}

function FlagCell({ f, crit }: { f: Flag | null; crit?: CritHit | null }) {
  if (crit === "high")
    return (
      <StatusTag tone="critical" icon={ArrowUpIcon}>
        Critical high
      </StatusTag>
    );
  if (crit === "low")
    return (
      <StatusTag tone="critical" icon={ArrowDownIcon}>
        Critical low
      </StatusTag>
    );
  if (f === "high")
    return (
      <StatusTag tone="caution" icon={ArrowUpIcon}>
        High
      </StatusTag>
    );
  if (f === "low")
    return (
      <StatusTag tone="caution" icon={ArrowDownIcon}>
        Low
      </StatusTag>
    );
  if (f === "in") return <span className="text-tk-ink-3">In range</span>;
  return <span className="text-tk-ink-3">—</span>;
}

function Grid({
  sp,
  vals,
  setVals,
  pick,
  setPick,
}: {
  sp: Spec;
  vals: Record<string, string>;
  setVals: ((v: Record<string, string>) => void) | null;
  pick: string;
  setPick: (id: string) => void;
}) {
  const { s } = useLab();
  const t = test(sp.test);
  const pt = PTS[sp.pt]!;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse">
        <caption className="sr-only">Results for {t.name}</caption>
        <thead>
          <tr className="text-cap text-tk-ink-3 border-tk-line border-b text-left">
            {["Result", "Value", "Unit", "Range", "Flag", "Last time"].map((h, i) => (
              <th
                key={h}
                scope="col"
                className={cx("px-3 py-1.5 font-medium", i === 5 && "text-right")}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">
          {partsOf(t).map((p) => {
            const v = vals[p.id] ?? "";
            const err = partError(p.dp, v);
            const last = sp.last?.values[p.id];
            return (
              <tr
                key={p.id}
                onClick={() => setPick(p.id)}
                className={cx("align-top", pick === p.id && "bg-tk-sunk")}
              >
                <th scope="row" className="text-ui text-tk-ink px-3 py-2 text-left font-medium">
                  <button
                    type="button"
                    onClick={() => setPick(p.id)}
                    aria-pressed={pick === p.id}
                    aria-label={`${p.name}: show the last 30 days`}
                    className={cx("rounded-ctl text-left", FOCUS)}
                  >
                    {p.name}
                  </button>
                </th>
                <td className="px-3 py-1.5">
                  {setVals ? (
                    <span className="flex flex-col gap-0.5">
                      <LockedUnit
                        label={p.name}
                        unit={p.unit}
                        value={v}
                        error={err}
                        onChange={(x) => setVals({ ...vals, [p.id]: x.replace(/[^\d.]/g, "") })}
                        className="w-32"
                      />
                      {err ? <span className="text-cap text-tk-ink font-medium">{err}</span> : null}
                    </span>
                  ) : (
                    <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
                      {v || <span className="text-cap text-tk-ink-3 font-normal">Not entered</span>}
                    </span>
                  )}
                </td>
                <td className="text-cap text-tk-ink-2 px-3 py-2 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1">
                    {p.unit || "No unit"}
                    <LockIcon {...ICON} aria-label="fixed by the test" className="size-3" />
                  </span>
                </td>
                <td className="text-cap px-3 py-2">
                  <RangeCell r={rangeFor(t.parts ? p.id : t.id, pt, p.dp, s.menu.ranges)} />
                </td>
                <td className="text-cap px-3 py-2">
                  <FlagCell
                    f={flagOf(v, rangeFor(t.parts ? p.id : t.id, pt, p.dp, s.menu.ranges))}
                    crit={critHit(t.parts ? p.id : t.id, v, s.menu.ranges)}
                  />
                </td>
                <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right", NUM)}>
                  {last ?? (sp.delta && p.id === "main" ? sp.delta.prev : null) ?? (
                    <span className="text-cap text-tk-ink-3">No earlier result</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── The right: before release, delta, trend ─────────────────────────────────────────────────────── */

function Checks({ sp }: { sp: Spec }) {
  const { s, mut, say, me, setAsk } = useLab();
  const g = gates(s, sp);
  const clear = g.filter((x) => x.ok).length;
  const t = test(sp.test);
  return (
    <section aria-label="Before release" className="flex flex-col gap-2 px-4 py-3">
      <PeekHead>
        Before release{" "}
        <span className={cx("text-tk-ink-3", NUM)}>
          {clear} of {g.length}
        </span>
      </PeekHead>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {g.map((x) => (
          <li key={x.id} className="flex items-start gap-2">
            <Tag state={x.ok ? "done" : "doing"}>{x.ok ? "Clear" : "Waiting"}</Tag>
            <span className="flex min-w-0 flex-col">
              <span className="text-ui text-tk-ink font-medium">
                {x.id === "units" ? "Units and entry checks" : x.label}
              </span>
              <span className="text-cap text-tk-ink-3">{x.word}</span>
            </span>
          </li>
        ))}
      </ul>
      {sp.delta && !sp.delta.outcome ? (
        <div className="border-tk-line flex flex-col gap-2 border-t pt-2">
          <Inset>
            <span className="text-ui">
              Delta check: {t.name} {sp.delta.prev} → {sp.value} {t.unit} since {sp.delta.prevAt}.
            </span>
            <span className="text-cap text-tk-ink-2">
              The signed rule fired. It may be another patient&rsquo;s sample: check this tube and
              the last one.
            </span>
          </Inset>
          <PickField
            label="Decision on the delta"
            value=""
            placeholder="Choose a decision"
            onChange={(o) => setAsk({ kind: "delta", id: sp.id, out: o })}
            options={(Object.keys(DELTA_WORD) as (keyof typeof DELTA_WORD)[]).map((k) => ({
              value: k,
              label: DELTA_WORD[k],
            }))}
          />
          {sp.asked ? (
            <span className="text-cap text-tk-ink-3">
              Asked {sp.asked.to} at {sp.asked.at} ({sp.asked.by}). Their answer goes in the note.
            </span>
          ) : (
            <span>
              <Button
                size="s"
                icon={<MessageSquareIcon {...ICON} className="size-4" />}
                onClick={() => {
                  mut((d) => {
                    const x = d.specs.find((y) => y.id === sp.id)!;
                    x.asked = { at: NOW.time, by: me, to: x.from };
                    log(
                      d,
                      me,
                      "Bench",
                      "Asked the ward about a delta check",
                      `${x.id} · ${x.from}`,
                    );
                  });
                  say(`${sp.from} is asked to confirm whose sample ${sp.id} is.`);
                }}
              >
                Ask the ward
              </Button>
            </span>
          )}
        </div>
      ) : sp.delta?.outcome ? (
        <span className="text-cap text-tk-ink-3">
          Delta decided by {sp.delta.by}: {DELTA_WORD[sp.delta.outcome]}.
        </span>
      ) : null}
    </section>
  );
}

const DAYS = ["30 days ago", "3 weeks ago", "2 weeks ago", "Last week"];
function Trend({ sp, partId, vals }: { sp: Spec; partId: string; vals: Record<string, string> }) {
  const t = test(sp.test);
  const p = partsOf(t).find((x) => x.id === partId) ?? partsOf(t)[0]!;
  const now = Number(vals[p.id]);
  const last = Number(sp.last?.values[p.id] ?? (p.id === "main" ? sp.delta?.prev : undefined));
  const base = Number.isFinite(last) ? last : Number.isFinite(now) ? now : null;
  const points = [
    ...DAYS.map((at, i) => ({
      at,
      value:
        base === null
          ? null
          : Number((base * (0.92 + ((i * 29 + sp.id.length) % 7) / 50)).toFixed(p.dp)),
    })),
    { at: "Today", value: vals[p.id] && Number.isFinite(now) ? now : null },
  ];
  return (
    <section
      aria-label="Last 30 days"
      className="border-tk-line flex flex-col gap-2 border-t px-4 py-3"
    >
      <PeekHead>{p.name}, last 30 days</PeekHead>
      {base === null ? (
        <span className="text-cap text-tk-ink-3">
          No earlier result for this patient. Today&rsquo;s value shows once it is typed.
        </span>
      ) : (
        <>
          <LineChart label={`${p.name}, last 30 days`} unit={p.unit} points={points} height={110} />
          <span className="text-cap text-tk-ink-3">
            Earlier points are invented for the demo. Pick a result in the grid to see its own.
          </span>
        </>
      )}
    </section>
  );
}

/* ─── The workspace ───────────────────────────────────────────────────────────────────────────────── */

function Middle({ sp }: { sp: Spec }) {
  const t = test(sp.test);
  const entry = sp.stage === "analyser" || (sp.stage === "received" && t.on === "man");
  const [vals, setVals] = useState<Record<string, string>>(() => valuesOf(sp));
  const [pick, setPick] = useState(partsOf(t)[0]!.id);
  const { s } = useLab();
  const waits = sp.stage === "release" && gates(s, sp).some((g) => !g.ok);
  return (
    <div className="grid min-w-0 items-start gap-3 @5xl:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-label="Result" className={cx(CARD, "@container flex min-w-0 flex-col")}>
        <Band sp={sp} />
        <Question sp={sp} />
        <div className="flex flex-col gap-1 px-4 pt-3">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">{t.name}</h3>
            <span className="text-cap text-tk-ink-3">
              {t.specimen} · {SECTION_WORD[t.section]} · {analyser(t.on).name}
            </span>
          </span>
          <span className="text-cap text-tk-ink-3">
            Units and decimals from the catalogue proposal (sample). Never converted.
          </span>
        </div>
        {sp.stage === "to_receive" ? (
          <p className="text-ui text-tk-ink-2 m-0 px-4 py-3">
            Not received yet. Check the label against the request, then receive it; the clock starts
            at receipt.
          </p>
        ) : sp.rejected ? (
          <div className="px-4 py-3">
            <Inset>
              <span className="font-medium">Rejected: {REJECT_WORD[sp.rejected.reason]}</span>
              <span className="text-cap text-tk-ink-2">
                {sp.rejected.note ?? "The ward sees the reason."} · {sp.rejected.by} at{" "}
                {sp.rejected.at}
              </span>
            </Inset>
          </div>
        ) : sp.stage === "received" && !entry ? (
          <p className="text-ui text-tk-ink-2 m-0 px-4 py-3">
            Received. Put it on {analyser(t.on).name}; the results come back here to check.
          </p>
        ) : (
          <div className="py-2">
            <Grid
              sp={sp}
              vals={vals}
              setVals={entry ? setVals : null}
              pick={pick}
              setPick={setPick}
            />
          </div>
        )}
        {sp.entered ? (
          <span className="text-cap text-tk-ink-3 px-4">
            Entered by {sp.enteredBy} at {sp.entered}
            {sp.verifiedBy ? ` · verified by ${sp.verifiedBy}` : ""}
            {sp.released ? ` · released at ${sp.released}` : ""}
          </span>
        ) : null}
        {waits ? (
          <span className="text-cap text-tk-ink-2 px-4 pt-1">
            Release waits for what is not clear under Before release.
          </span>
        ) : null}
        <div className="flex flex-wrap justify-end gap-1.5 px-4 py-3">
          <Acts sp={sp} vals={entry ? vals : undefined} />
        </div>
      </section>
      <aside aria-label="Checks" className={cx(CARD, "flex min-w-0 flex-col")}>
        {sp.stage === "verify" || sp.stage === "release" || sp.stage === "analyser" ? (
          <Checks sp={sp} />
        ) : (
          <dl className="text-cap m-0 flex flex-col gap-1.5 px-4 py-3">
            {(
              [
                ["Stage", STAGE_WORD[sp.stage]],
                ["Stated time", `${t.stated} min (sample)`],
                ["Waited", `${sp.waited} min`],
                [
                  "Next",
                  sp.stage === "to_receive"
                    ? "Receive, or reject with a reason"
                    : sp.stage === "received"
                      ? "Put it on the analyser"
                      : sp.stage === "released"
                        ? "Open in Results to amend"
                        : "Nothing: the ward has the reason",
                ],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-tk-ink-3">{k}</dt>
                <dd className={cx("text-tk-ink m-0 text-right", NUM)}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {sp.stage !== "to_receive" && !sp.rejected ? (
          <Trend sp={sp} partId={pick} vals={vals} />
        ) : null}
      </aside>
    </div>
  );
}

/** Queue on the left, the chosen specimen and its checks beside it. */
export function Workspace({
  rows,
  stage,
  openId,
  onOpen,
}: {
  rows: Spec[];
  stage: Stage;
  openId: string | null;
  onOpen: (id: string | null) => void;
}) {
  const sp = rows.find((x) => x.id === openId) ?? rows[0];
  return (
    <div className="grid items-start gap-3 @4xl:grid-cols-[17rem_minmax(0,1fr)]">
      <Queue
        rows={rows}
        stage={stage}
        openId={sp?.id ?? null}
        onOpen={(id) => {
          onOpen(id);
          if (window.matchMedia("(max-width: 1023px)").matches)
            requestAnimationFrame(() =>
              document.getElementById("bench-chosen")?.scrollIntoView({ block: "start" }),
            );
        }}
      />
      <div id="bench-chosen" className="min-w-0 scroll-mt-4">
        {sp ? (
          <Middle key={`${sp.id}:${sp.stage}`} sp={sp} />
        ) : (
          <div className={CARD}>
            <Empty
              title="Nothing to show"
              why="Pick a specimen in the queue, or change the stage or section above."
            />
          </div>
        )}
      </div>
    </div>
  );
}
