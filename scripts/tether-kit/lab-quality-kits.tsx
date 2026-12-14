/**
 * Kits and lots: the positive and negative kit controls of the qualitative tests (HIV, HBsAg, syphilis, the malaria
 * RDT and the malaria smear's stain), recorded per lot and per day. A control that reads wrong holds the test's
 * results at the bench's QC gate until a rerun passes or the lot is replaced (`kitHeld`, lab-data `qcHeld`). Under
 * it, every control and kit lot with its use-by date against the lead's warning window.
 */
import type { KitLot, LotRow } from "./lab-quality-qm";
import { useState } from "react";
import { CalendarClockIcon, CircleCheckIcon, PauseCircleIcon, TimerIcon } from "lucide-react";

import { Button, cx, NUM, SearchField, StatusTag, Tag } from "@/components/tether-kit";
import { Empty } from "./desk-fields";
import { CARD, Figures, FilterChip, PeekFacts, PeekHead, Related } from "./desk-parts";
import { LEAD_ONLY, test, useLab } from "./lab-data";
import { heldSpecs, QTable } from "./lab-quality-parts";
import {
  daysTo as daysOf,
  daysWord,
  KIT_TESTS,
  kitOk,
  kitRuns,
  kitState,
  lotFlag,
  qualityLots,
  readWord,
} from "./lab-quality-qm";

const shortName = (id: string) =>
  ({
    hiv: "HIV",
    hbsag: "HBsAg",
    syph: "Syphilis",
    mrdt: "Malaria RDT",
    bs: "Malaria smear",
  })[id] ?? test(id).name;

/** A kit lot's state today: passed and failed are the kit's state, so they carry a tone and a word. */
export function KitTag({ st }: { st: ReturnType<typeof kitState> }) {
  if (st === "passed") return <StatusTag tone="ok">Controls passed</StatusTag>;
  if (st === "failed") return <StatusTag tone="caution">Control failed, held</StatusTag>;
  return <Tag>Not run today</Tag>;
}

/** A lot's use-by against the window: expired, expiring soon, or just the date. */
export function ExpiryCell({ expires, days }: { expires: string; days: number | null }) {
  const { s } = useLab();
  const f = lotFlag(days, s.qm.expiryDays);
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-tk-ink">{expires}</span>
      {f === "expired" ? (
        <span>
          <StatusTag tone="critical">Expired, do not use</StatusTag>
        </span>
      ) : f === "soon" ? (
        <span>
          <StatusTag tone="caution">Expires {daysWord(days!)}</StatusTag>
        </span>
      ) : days !== null ? (
        <span className="text-cap text-tk-ink-3">{daysWord(days)}</span>
      ) : null}
    </span>
  );
}

function KitPeek({ k }: { k: KitLot }) {
  const { s, setAsk } = useLab();
  const st = kitState(s, k.id);
  const runs = kitRuns(s, k.id);
  const last = runs.at(-1);
  const held = heldSpecs(s, k.test);
  return (
    <>
      {st === "failed" && last ? (
        <div className="border-tk-line bg-tk-surface rounded-ctl flex flex-col gap-1.5 border p-3">
          <span className="flex flex-wrap items-center gap-2">
            <StatusTag tone="caution">Rejected</StatusTag>
            <span className="text-ui text-tk-ink">
              {last.pos !== "pos"
                ? `Positive control read ${readWord(k.test, last.pos).toLowerCase()}`
                : `Negative control read ${readWord(k.test, last.neg).toLowerCase()}`}
            </span>
          </span>
          <span className="text-cap text-tk-ink-2">
            {held.length
              ? `${held.length} ${shortName(k.test)} result${held.length === 1 ? "" : "s"} held: ${held.map((x) => x.id).join(", ")}`
              : `No ${shortName(k.test)} result is waiting at the gate`}
            {" · "}held until a rerun passes or the lot is replaced
          </span>
        </div>
      ) : null}
      <PeekFacts
        items={[
          ["Test", test(k.test).name],
          ["Kit", k.kit],
          ["Lot", k.lot],
          ["Opened", k.opened ?? "Not recorded"],
          ["Use by", <ExpiryCell key="e" expires={k.expires} days={daysOf(k.expires)} />],
          ["Controls", "Positive and negative, each day of testing, per lot"],
        ]}
      />
      <div className="flex flex-col gap-1.5">
        <PeekHead>Control runs, newest first</PeekHead>
        <Related
          rows={runs
            .slice(-7)
            .reverse()
            .map((r) => ({
              key: r.id,
              title: (
                <span className="flex flex-wrap items-center gap-2">
                  <span className={NUM}>
                    {r.day === 0
                      ? `Today ${r.at}`
                      : r.day === 1
                        ? "Yesterday"
                        : `${r.day} days ago`}
                  </span>
                  {kitOk(r) ? (
                    <StatusTag tone="ok">Passed</StatusTag>
                  ) : (
                    <StatusTag tone="caution">Rejected</StatusTag>
                  )}
                </span>
              ),
              note: `Positive: ${readWord(k.test, r.pos)} · Negative: ${readWord(k.test, r.neg)} · ${r.by}${r.note ? ` · ${r.note}` : ""}`,
            }))}
          empty="No control run recorded on this lot."
        />
      </div>
      <span className="flex flex-wrap gap-1.5">
        <Button size="s" tone="primary" onClick={() => setAsk({ kind: "kitrun", lot: k.id })}>
          {st === "failed" ? "Rerun the controls" : "Record the controls"}
        </Button>
        <Button size="s" onClick={() => setAsk({ kind: "kitlot", test: k.test, replace: k.id })}>
          Replace with a new lot
        </Button>
        <Button
          size="s"
          tone="ghost"
          onClick={() =>
            setAsk({
              kind: "nc",
              source: "qc_reject",
              title: `${shortName(k.test)} kit control, lot ${k.lot}`,
            })
          }
        >
          Raise a nonconformity
        </Button>
      </span>
    </>
  );
}

const LOT_TH = "text-cap text-tk-ink-3 px-4 py-1.5 text-left font-medium";

function LotStatus({ f, days }: { f: ReturnType<typeof lotFlag>; days: number | null }) {
  return f === "expired" ? (
    <StatusTag tone="critical">Expired, do not use</StatusTag>
  ) : f === "soon" ? (
    <StatusTag tone="caution">Expires {daysWord(days!)}</StatusTag>
  ) : days !== null ? (
    <span className="text-cap text-tk-ink-3">{daysWord(days)}</span>
  ) : null;
}

function LotsTable({ rows, onGo }: { rows: LotRow[]; onGo: (r: LotRow) => void }) {
  const { s, setAsk, lead } = useLab();
  const win = s.qm.expiryDays;
  const [only, setOnly] = useState(true);
  const shown = rows
    .filter((r) => !only || lotFlag(r.days, win))
    .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
  return (
    <section aria-label="Lots and use-by dates" className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">Lots and use-by dates</h3>
        <span className="text-cap text-tk-ink-3">
          {win === null ? "Warning window not set" : `Warns ${win} days before`}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <FilterChip
            label="Expired or soon"
            n={rows.filter((r) => lotFlag(r.days, win)).length}
            on={only}
            onClick={() => setOnly(!only)}
          />
          <Button
            size="s"
            disabledReason={lead ? undefined : LEAD_ONLY}
            onClick={() => setAsk({ kind: "expirywin" })}
          >
            Set the window
          </Button>
        </span>
      </div>
      {shown.length ? (
        <div className="@container">
          <table className="w-full border-collapse">
            <thead className="border-tk-line border-b">
              <tr>
                <th scope="col" className={LOT_TH}>
                  Item
                </th>
                <th scope="col" className={cx(LOT_TH, "hidden @lg:table-cell")}>
                  Type
                </th>
                <th scope="col" className={cx(LOT_TH, "hidden @lg:table-cell")}>
                  Lot
                </th>
                <th scope="col" className={LOT_TH}>
                  Use by
                </th>
                <th scope="col" className={cx(LOT_TH, "hidden @md:table-cell")}>
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-tk-line divide-y">
              {shown.map((r) => {
                const f = lotFlag(r.days, win);
                return (
                  <tr
                    key={r.key}
                    className="hover:bg-tk-hover ease-tk align-middle transition-colors duration-100 motion-reduce:transition-none"
                  >
                    <th scope="row" className="px-4 py-2 text-left font-normal">
                      <button
                        type="button"
                        onClick={() => onGo(r)}
                        className="text-ui text-tk-ink focus-visible:ring-tk-act rounded-sm text-left font-medium outline-none hover:underline focus-visible:ring-2"
                      >
                        {r.what}
                      </button>
                      <span className="text-cap text-tk-ink-3 block @lg:hidden">
                        {r.kind} · lot <span className={NUM}>{r.lot}</span>
                      </span>
                    </th>
                    <td className="text-cap text-tk-ink-2 hidden px-4 py-2 @lg:table-cell">
                      {r.kind}
                    </td>
                    <td
                      className={cx("text-cap text-tk-ink-2 hidden px-4 py-2 @lg:table-cell", NUM)}
                    >
                      {r.lot}
                    </td>
                    <td className="text-ui text-tk-ink px-4 py-2">
                      {r.expires}
                      <span className="block @md:hidden">
                        <LotStatus f={f} days={r.days} />
                      </span>
                    </td>
                    <td className="text-cap hidden px-4 py-2 @md:table-cell">
                      <LotStatus f={f} days={r.days} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="No lot is expired or inside the window"
          why="Turn the filter off to see every lot."
        />
      )}
    </section>
  );
}

export function KitView({ openId, set }: { openId?: string; set: (v: string) => void }) {
  const { s, setAsk } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("");
  const [tst, setTst] = useState("");
  const lots = s.qm.kitLots.filter((k) => !k.retired);
  const st = (k: KitLot) => kitState(s, k.id);
  const rows = lots.filter(
    (k) =>
      (!only || st(k) === only) &&
      (!tst || k.test === tst) &&
      (!q.trim() ||
        `${test(k.test).name} ${k.kit} ${k.lot}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const all = qualityLots(s, shortNameOrPlan);
  const fig = (k: string) => ({ on: only === k, open: () => setOnly(only === k ? "" : k) });
  const RANK = { failed: 0, not_run: 1, passed: 2 } as const;
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Control failed, held",
            value: lots.filter((k) => st(k) === "failed").length,
            note: "That test's results wait",
            icon: PauseCircleIcon,
            ...fig("failed"),
          },
          {
            label: "Not run today",
            value: lots.filter((k) => st(k) === "not_run").length,
            note: "Run before patients",
            icon: TimerIcon,
            ...fig("not_run"),
          },
          {
            label: "Passed today",
            value: lots.filter((k) => st(k) === "passed").length,
            note: `of ${lots.length} kit lots in use`,
            icon: CircleCheckIcon,
            ...fig("passed"),
          },
          {
            label: "Lots expired or soon",
            value:
              s.qm.expiryDays === null
                ? "Not set"
                : all.filter((r) => lotFlag(r.days, s.qm.expiryDays)).length,
            note:
              s.qm.expiryDays === null
                ? "The lead sets the window"
                : `Controls and kits, ${s.qm.expiryDays}-day window`,
            icon: CalendarClockIcon,
            open: () =>
              document
                .getElementById("quality-lots")
                ?.scrollIntoView({ behavior: "smooth", block: "start" }),
          },
        ]}
      />
      <QTable<KitLot>
        label="Kit lots and today's controls"
        rows={rows}
        rowKey={(k) => k.id}
        open={openId ?? null}
        onOpen={(k) => set(k ? `kits|${k}` : "kits")}
        peek={(k) => <KitPeek k={k} />}
        sortBy={{ key: "kit", dir: 1 }}
        count={`${rows.length} of ${lots.length} kit lots`}
        empty={<Empty title="No kit lot matches" why="Clear the search or a filter." />}
        toolbar={
          <>
            <span className="flex flex-wrap items-center gap-2">
              <SearchField
                label="Search kit lots"
                placeholder="Test, kit or lot"
                value={q}
                onChange={setQ}
                className="w-64 max-w-full"
                results={`${rows.length} kit lots`}
              />
              <span className="ml-auto flex flex-wrap gap-1.5">
                <Button size="s" tone="primary" onClick={() => setAsk({ kind: "kitrun" })}>
                  Record kit controls
                </Button>
                <Button size="s" onClick={() => setAsk({ kind: "kitlot" })}>
                  New kit lot
                </Button>
              </span>
            </span>
            <span role="group" aria-label="Test" className="flex flex-wrap gap-1.5">
              {KIT_TESTS.map((t) => (
                <FilterChip
                  key={t}
                  label={shortName(t)}
                  n={lots.filter((k) => k.test === t).length}
                  on={tst === t}
                  onClick={() => setTst(tst === t ? "" : t)}
                />
              ))}
            </span>
          </>
        }
        cols={[
          {
            key: "kit",
            head: "Kit lot",
            sort: (a, b) =>
              RANK[st(a)] - RANK[st(b)] || KIT_TESTS.indexOf(a.test) - KIT_TESTS.indexOf(b.test),
            cell: (k) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{shortName(k.test)}</span>
                <span className="text-cap text-tk-ink-3">
                  {k.kit} · lot <span className={NUM}>{k.lot}</span>
                </span>
                <span className="flex flex-wrap gap-1">
                  <KitTag st={st(k)} />
                </span>
              </span>
            ),
          },
          {
            key: "today",
            head: "Today",
            wide: true,
            cell: (k) => {
              const r = kitRuns(s, k.id)
                .filter((x) => x.day === 0)
                .at(-1);
              return r ? (
                <span className="flex flex-col">
                  <span className="text-cap text-tk-ink-2">
                    Positive: <span className="text-tk-ink">{readWord(k.test, r.pos)}</span>
                  </span>
                  <span className="text-cap text-tk-ink-2">
                    Negative: <span className="text-tk-ink">{readWord(k.test, r.neg)}</span>
                  </span>
                  <span className={cx("text-cap text-tk-ink-3", NUM)}>
                    {r.at} · {r.by}
                  </span>
                </span>
              ) : (
                <span className="text-tk-ink-3">Not run today</span>
              );
            },
          },
          {
            key: "week",
            head: "Last 7 days",
            wide: true,
            cell: (k) => {
              const days = [6, 5, 4, 3, 2, 1, 0].map((d) => {
                const r = kitRuns(s, k.id)
                  .filter((x) => x.day === d)
                  .at(-1);
                return r ? (kitOk(r) ? "pass" : "fail") : "none";
              });
              return (
                <span
                  className="flex gap-0.5"
                  role="img"
                  aria-label={`Last 7 days, oldest first: ${days.join(", ")}`}
                >
                  {days.map((d, i) => (
                    <span
                      key={i}
                      aria-hidden
                      className={cx(
                        "text-micro inline-flex size-4 items-center justify-center",
                        d === "pass"
                          ? "bg-tk-sunk text-tk-ink-2"
                          : d === "fail"
                            ? "bg-tk-ink text-tk-surface"
                            : "border-tk-line text-tk-ink-4 border",
                      )}
                    >
                      {d === "pass" ? "✓" : d === "fail" ? "✕" : "·"}
                    </span>
                  ))}
                </span>
              );
            },
          },
          {
            key: "exp",
            head: "Use by",
            wide: true,
            sort: (a, b) => (daysOf(a.expires) ?? 9999) - (daysOf(b.expires) ?? 9999),
            cell: (k) => <ExpiryCell expires={k.expires} days={daysOf(k.expires)} />,
          },
        ]}
      />
      <div id="quality-lots" className="scroll-mt-4">
        <LotsTable rows={all} onGo={(r) => set(`${r.go.view}|${r.go.id}`)} />
      </div>
      <span className="text-cap text-tk-ink-3">
        Each kit&rsquo;s positive and negative controls go into each run (SLIPTA checklist v2:2015,
        5-star criterion 3). Lots, dates and readings are invented for the demo.
      </span>
    </>
  );
}

const shortNameOrPlan = (id: string) =>
  (KIT_TESTS as readonly string[]).includes(id) ? shortName(id) : test(id).name;
