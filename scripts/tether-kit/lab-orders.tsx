/**
 * Ward orders (Bench): the lab's front end, from the ward's electronic request to the specimen accepted on the
 * bench. Requests (complete or queried back to the ward), the collection list by round and ward with the tube per
 * test from the catalogue proposal, the specimen labels with their reprints, and reception, where each specimen in
 * To receive is checked against written criteria (lab-orders-data.ts) and the rejection rate is kept.
 */
import type { Spec } from "./lab-data";
import type { LabelPrint, PreAct, RoundId, WardOrder } from "./lab-orders-data";
import { useState } from "react";
import { ClipboardListIcon, FileQuestionIcon, SyringeIcon, TimerIcon } from "lucide-react";

import {
  Button,
  Code,
  cx,
  DataTable,
  NUM,
  SearchField,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { Line, Lines, Quiet, Stat, StatRow, Sub, Views } from "./desk-frame";
import { CARD, Figures, FilterChip } from "./desk-parts";
import { PTS, REJECT_WORD, specPeople, test, useLab, WARDS } from "./lab-data";
import {
  AGE_LIMIT,
  ageCheck,
  containerOf,
  gapsOf,
  ORDER_WORD,
  ROUNDS,
  roundWord,
  URGENCY_WORD,
} from "./lab-orders-data";
import { OpenText, OrderPt, TubeList } from "./lab-orders-parts";
import { pctOr } from "./lab-parts";

type OrdersView = "requests" | "collect" | "labels" | "reception";
const VIEWS: OrdersView[] = ["requests", "collect", "labels", "reception"];

export function OrdersPage() {
  const { s, view, setView } = useLab();
  const raw = view("orders", "requests");
  const v: OrdersView = (VIEWS as string[]).includes(raw) ? (raw as OrdersView) : "requests";
  const o = s.pre.orders;
  const waiting = s.specs.filter((x) => x.stage === "to_receive").length;
  return (
    <>
      <Views<OrdersView>
        label="Ward orders views"
        value={v}
        onChange={(x) => setView("orders", x)}
        tabs={[
          {
            value: "requests",
            label: "Requests",
            count: o.filter((x) => x.state === "new" || x.state === "queried").length,
          },
          {
            value: "collect",
            label: "To collect",
            count: o.filter((x) => x.state === "to_collect").length,
          },
          { value: "labels", label: "Labels" },
          { value: "reception", label: "Reception", count: waiting },
        ]}
      />
      {v === "collect" ? (
        <Collect />
      ) : v === "labels" ? (
        <Labels />
      ) : v === "reception" ? (
        <Reception />
      ) : (
        <Requests />
      )}
    </>
  );
}

const useOpen = () => {
  const { setAsk } = useLab();
  return (act: PreAct, id: string) => setAsk({ kind: "pre", act, id });
};

/** Patient name and number for search. */
const ptText = (o: WardOrder) => [PTS[o.pt]!.name, o.noId ? "" : PTS[o.pt]!.no, o.id, o.ward];

/* ─── Requests ────────────────────────────────────────────────────────────────────────────────────── */

type ReqOnly = "" | "incomplete" | "queried" | "urgent";

function Requests() {
  const { s } = useLab();
  const open = useOpen();
  const [only, setOnly] = useState<ReqOnly>("");
  const [ward, setWard] = useState("");
  const [q, setQ] = useState("");
  const all = s.pre.orders.filter((x) => x.state === "new" || x.state === "queried");
  const is = (k: ReqOnly, o: WardOrder) =>
    k === ""
      ? true
      : k === "incomplete"
        ? o.state === "new" && gapsOf(o).length > 0
        : k === "queried"
          ? o.state === "queried"
          : o.urgency === "urgent";
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (o) =>
      is(only, o) &&
      (!ward || o.ward === ward) &&
      (!needle ||
        [...ptText(o), ...o.tests.map((t) => test(t).name)].some((x) =>
          x.toLowerCase().includes(needle),
        )),
  );
  const n = (k: ReqOnly) => all.filter((o) => is(k, o)).length;
  const flip = (k: ReqOnly) => setOnly(only === k ? "" : k);
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Requests waiting",
            value: all.length,
            note: "New or queried",
            icon: ClipboardListIcon,
            open: () => setOnly(""),
            on: !only,
          },
          {
            label: "Form incomplete",
            value: n("incomplete"),
            note: "Query them to the ward",
            icon: FileQuestionIcon,
            open: () => flip("incomplete"),
            on: only === "incomplete",
          },
          {
            label: "Queried to the ward",
            value: n("queried"),
            note: "Waiting for the ward's answer",
            icon: TimerIcon,
            open: () => flip("queried"),
            on: only === "queried",
          },
          {
            label: "Urgent",
            value: n("urgent"),
            note: "Collect now once complete",
            icon: SyringeIcon,
            open: () => flip("urgent"),
            on: only === "urgent",
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <SearchField
            label="Find by patient, number, ward or test"
            placeholder="Find by patient, number, ward or test"
            value={q}
            onChange={setQ}
            className="min-w-0"
          />
          <span className="flex flex-wrap gap-1" role="group" aria-label="Ward">
            {WARDS.filter((w) => all.some((o) => o.ward === w)).map((w) => (
              <FilterChip
                key={w}
                label={w}
                n={all.filter((o) => o.ward === w).length}
                on={ward === w}
                onClick={() => setWard(ward === w ? "" : w)}
              />
            ))}
          </span>
        </div>
        <DataTable<WardOrder>
          label="Ward requests"
          rows={rows}
          rowKey={(o) => o.id}
          onRow={(o) => open("open", o.id)}
          sortBy="at"
          empty={<Quiet>Nothing waiting. New requests from the wards appear here.</Quiet>}
          columns={[
            {
              key: "pt",
              head: "Patient",
              primary: true,
              width: "20%",
              sort: (a, b) => PTS[a.pt]!.name.localeCompare(PTS[b.pt]!.name),
              cell: (o) => <OrderPt o={o} onOpen={() => open("open", o.id)} />,
            },
            {
              key: "ward",
              head: "Ward and requester",
              sort: (a, b) => a.ward.localeCompare(b.ward),
              cell: (o) => (
                <span className="flex min-w-0 flex-col">
                  <span className="text-ui text-tk-ink">
                    {o.ward}
                    {o.bed ? ` · ${o.bed}` : ""}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {o.by} · {o.contact ?? "No contact given"}
                  </span>
                </span>
              ),
            },
            {
              key: "tests",
              head: "Tests",
              width: "22%",
              cell: (o) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-ui text-tk-ink">
                    {o.tests.map((t) => test(t).name).join(", ")}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {o.urgency === "urgent" ? <Tag state="doing">Urgent</Tag> : <Tag>Routine</Tag>}
                  </span>
                </span>
              ),
            },
            {
              key: "clin",
              head: "Clinical details",
              width: "20%",
              cell: (o) =>
                o.clinical ? (
                  <span className="text-ui text-tk-ink-2">{o.clinical}</span>
                ) : (
                  <span className="text-cap text-tk-ink-3">Not given</span>
                ),
            },
            {
              key: "at",
              head: "Asked",
              align: "right",
              sort: (a, b) =>
                (a.urgency === "urgent" ? 0 : 1) - (b.urgency === "urgent" ? 0 : 1) ||
                a.at.localeCompare(b.at),
              cell: (o) => <span className={cx("text-ui text-tk-ink-2", NUM)}>{o.at}</span>,
            },
            {
              key: "form",
              head: "Request form",
              cell: (o) => <FormTag o={o} />,
            },
          ]}
        />
      </div>
    </>
  );
}

export function FormTag({ o }: { o: WardOrder }) {
  const g = gapsOf(o);
  if (o.state === "queried") return <Tag state="doing">Queried at {o.query!.at}</Tag>;
  if (!g.length) return <Tag state="done">Complete</Tag>;
  return <Tag state="todo">Incomplete · {g.length} missing</Tag>;
}

/* ─── To collect: by round, then ward ─────────────────────────────────────────────────────────────── */

function Collect() {
  const { s } = useLab();
  const open = useOpen();
  const [round, setRound] = useState<RoundId | "">("");
  const [ward, setWard] = useState("");
  const [done, setDone] = useState(false);
  const live = s.pre.orders.filter(
    (o) => (o.state === "to_collect" || (done && o.state === "collected")) && o.round,
  );
  const rows = live.filter((o) => (!round || o.round === round) && (!ward || o.ward === ward));
  return (
    <>
      <div className="flex flex-col gap-2">
        <span className="flex flex-wrap gap-1" role="group" aria-label="Round">
          {ROUNDS.map((r) => (
            <FilterChip
              key={r.id}
              label={r.at ? `${r.label} ${r.at}` : r.label}
              n={live.filter((o) => o.round === r.id).length}
              on={round === r.id}
              onClick={() => setRound(round === r.id ? "" : r.id)}
            />
          ))}
        </span>
        <span className="flex flex-wrap gap-1" role="group" aria-label="Ward">
          {WARDS.filter((w) => live.some((o) => o.ward === w)).map((w) => (
            <FilterChip
              key={w}
              label={w}
              n={live.filter((o) => o.ward === w).length}
              on={ward === w}
              onClick={() => setWard(ward === w ? "" : w)}
            />
          ))}
          <FilterChip label="Show collected" on={done} onClick={() => setDone(!done)} />
        </span>
      </div>
      {ROUNDS.filter((r) => rows.some((o) => o.round === r.id)).map((r) => {
        const inRound = rows.filter((o) => o.round === r.id);
        return (
          <section key={r.id} className="flex min-w-0 flex-col gap-2">
            <Sub aside={`${inRound.length} ${inRound.length === 1 ? "patient" : "patients"}`}>
              {roundWord(r.id)}
            </Sub>
            <div className={CARD}>
              <DataTable<WardOrder>
                label={`To collect: ${roundWord(r.id)}`}
                rows={inRound}
                rowKey={(o) => o.id}
                sortBy="ward"
                columns={[
                  {
                    key: "pt",
                    head: "Patient",
                    primary: true,
                    width: "20%",
                    sort: (a, b) => PTS[a.pt]!.name.localeCompare(PTS[b.pt]!.name),
                    cell: (o) => <OrderPt o={o} />,
                  },
                  {
                    key: "ward",
                    head: "Ward",
                    width: "20%",
                    sort: (a, b) =>
                      a.ward.localeCompare(b.ward) || (a.bed ?? "").localeCompare(b.bed ?? ""),
                    cell: (o) => (
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="text-ui text-tk-ink">
                          {o.ward}
                          {o.bed ? ` · ${o.bed}` : ""}
                        </span>
                        <span className="flex flex-wrap gap-1">
                          {o.urgency === "urgent" ? <Tag state="doing">Urgent</Tag> : null}
                          {o.recollectOf ? <Tag>Recollection of {o.recollectOf.lb}</Tag> : null}
                        </span>
                      </span>
                    ),
                  },
                  {
                    key: "tubes",
                    head: "Tests, tube and container",
                    width: "32%",
                    cell: (o) => <TubeList o={o} lbs />,
                  },
                  {
                    key: "by",
                    head: "Collected",
                    width: "13%",
                    cell: (o) =>
                      o.collected ? (
                        <span className="flex min-w-0 flex-col">
                          <span className={cx("text-ui text-tk-ink", NUM)}>{o.collected.at}</span>
                          <span className="text-cap text-tk-ink-3">{o.collected.by}</span>
                        </span>
                      ) : (
                        <span className="text-cap text-tk-ink-3">
                          {o.lbs ? "Labels printed" : "Labels not printed"}
                        </span>
                      ),
                  },
                  {
                    key: "act",
                    head: "Next",
                    cell: (o) =>
                      o.state === "collected" ? (
                        <Tag state="done">{ORDER_WORD.collected}</Tag>
                      ) : o.lbs ? (
                        <span className="flex flex-wrap gap-1.5">
                          <Button size="s" tone="primary" onClick={() => open("collect", o.id)}>
                            Record collection
                          </Button>
                          <Button size="s" onClick={() => open("print", o.id)}>
                            Labels
                          </Button>
                        </span>
                      ) : (
                        <Button size="s" onClick={() => open("print", o.id)}>
                          Print labels
                        </Button>
                      ),
                  },
                ]}
              />
            </div>
          </section>
        );
      })}
      {!rows.length ? (
        <div className={CARD}>
          <Quiet>Nothing to collect here. Requests sent for collection appear by round.</Quiet>
        </div>
      ) : null}
    </>
  );
}

/* ─── Labels ──────────────────────────────────────────────────────────────────────────────────────── */

interface LabelRow {
  lb: string;
  o: WardOrder;
  testId: string;
  first: LabelPrint;
  reprints: LabelPrint[];
}

function Labels() {
  const { s } = useLab();
  const open = useOpen();
  const [q, setQ] = useState("");
  const [re, setRe] = useState(false);
  const rows: LabelRow[] = s.pre.orders.flatMap((o) =>
    Object.entries(o.lbs ?? {}).flatMap(([testId, lb]) => {
      const ps = s.pre.prints.filter((p) => p.lb === lb);
      const first = ps.find((p) => !p.reason);
      return first ? [{ lb, o, testId, first, reprints: ps.filter((p) => p.reason) }] : [];
    }),
  );
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!re || r.reprints.length) &&
      (!needle ||
        [r.lb, ...ptText(r.o), test(r.testId).name].some((x) => x.toLowerCase().includes(needle))),
  );
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-col gap-2 border-b p-3">
        <SearchField
          label="Find by specimen number, patient or test"
          placeholder="Find by specimen number, patient or test"
          value={q}
          onChange={setQ}
          className="min-w-0"
        />
        <span className="flex flex-wrap gap-1">
          <FilterChip
            label="Reprinted"
            n={rows.filter((r) => r.reprints.length).length}
            on={re}
            onClick={() => setRe(!re)}
          />
        </span>
      </div>
      <DataTable<LabelRow>
        label="Specimen labels"
        rows={shown}
        rowKey={(r) => r.lb}
        onRow={(r) => open("label", r.lb)}
        sortBy="printed"
        empty={<Quiet>No labels match. Labels print from To collect.</Quiet>}
        columns={[
          {
            key: "lb",
            head: "Specimen",
            primary: true,
            sort: (a, b) => a.lb.localeCompare(b.lb),
            cell: (r) => (
              <span className="flex min-w-0 flex-col">
                <OpenText onOpen={() => open("label", r.lb)}>
                  <Code>{r.lb}</Code>
                </OpenText>
                <span className="text-cap text-tk-ink-3">{test(r.testId).name}</span>
              </span>
            ),
          },
          {
            key: "pt",
            head: "Patient",
            sort: (a, b) => PTS[a.o.pt]!.name.localeCompare(PTS[b.o.pt]!.name),
            cell: (r) => <OrderPt o={r.o} />,
          },
          {
            key: "printed",
            head: "Printed",
            sort: (a, b) => b.first.at.localeCompare(a.first.at),
            cell: (r) => (
              <span className="flex min-w-0 flex-col">
                <span className={cx("text-ui text-tk-ink", NUM)}>{r.first.at}</span>
                <span className="text-cap text-tk-ink-3">{r.first.by}</span>
              </span>
            ),
          },
          {
            key: "re",
            head: "Reprints",
            sort: (a, b) => b.reprints.length - a.reprints.length,
            cell: (r) =>
              r.reprints.length ? (
                <span className="flex min-w-0 flex-col">
                  <span className={cx("text-ui text-tk-ink", NUM)}>
                    {r.reprints.length} · last {r.reprints[r.reprints.length - 1]!.at}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    {r.reprints[r.reprints.length - 1]!.reason}
                  </span>
                </span>
              ) : (
                <span className="text-cap text-tk-ink-3">None</span>
              ),
          },
          {
            key: "state",
            head: "Specimen",
            cell: (r) => <SpecWhere lb={r.lb} />,
          },
        ]}
      />
    </div>
  );
}

/** Where the labelled specimen is now. */
function SpecWhere({ lb }: { lb: string }) {
  const { s } = useLab();
  const sp = s.specs.find((x) => x.id === lb);
  if (!sp) return <Tag>Not collected yet</Tag>;
  if (sp.stage === "rejected") return <Tag>Rejected</Tag>;
  if (sp.stage === "to_receive") return <Tag state="doing">At reception</Tag>;
  return <Tag state="done">Accepted</Tag>;
}

/* ─── Reception: the acceptance check and the rejection rate ──────────────────────────────────────── */

function AgeCell({ sp }: { sp: Spec }) {
  const a = ageCheck(sp);
  const lim = AGE_LIMIT[sp.test];
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className={cx("text-ui text-tk-ink", NUM)}>
        {sp.collected} · {sp.waited} min ago
      </span>
      {a === "fail" ? (
        <StatusTag tone="caution">Past its age limit</StatusTag>
      ) : (
        <span className="text-cap text-tk-ink-3">
          {lim
            ? `Limit ${lim.mins >= 60 ? `${lim.mins / 60} h` : `${lim.mins} min`}`
            : "No age limit set"}
        </span>
      )}
    </span>
  );
}

function Reception() {
  const { s } = useLab();
  const open = useOpen();
  const waiting = s.specs.filter((x) => x.stage === "to_receive");
  const seen = s.specs.filter((x) => x.stage !== "to_receive");
  const rejected = seen.filter((x) => x.stage === "rejected" && x.rejected);
  const reasons = (Object.keys(REJECT_WORD) as (keyof typeof REJECT_WORD)[])
    .map((k) => ({ k, n: rejected.filter((x) => x.rejected!.reason === k).length }))
    .filter((r) => r.n);
  const wards = WARDS.map((w) => ({
    w,
    seen: seen.filter((x) => x.from === w).length,
    n: rejected.filter((x) => x.from === w).length,
  })).filter((r) => r.seen);
  const recollect = s.pre.notices.length;
  return (
    <>
      <div className={cx(CARD, "py-2")}>
        <StatRow>
          <Stat
            label="Waiting at reception"
            value={waiting.length}
            note={`${waiting.filter((x) => ageCheck(x) === "fail").length} past an age limit`}
          />
          <Stat label="Checked today" value={seen.length} note="Accepted or rejected" />
          <Stat
            label="Rejected today"
            value={rejected.length}
            note={`${recollect} told to the ward`}
          />
          <Stat
            label="Rejection rate today"
            value={pctOr(rejected.length, seen.length)}
            note={`${rejected.length} of ${seen.length} checked`}
          />
        </StatRow>
      </div>
      <div className={CARD}>
        <DataTable<Spec>
          label="Specimens waiting at reception"
          rows={waiting}
          rowKey={(x) => x.id}
          onRow={(x) => open("check", x.id)}
          sortBy="age"
          empty={<Quiet>Nothing waiting. Collected specimens arrive here.</Quiet>}
          columns={[
            {
              key: "pt",
              head: "Patient",
              primary: true,
              width: "20%",
              sort: (a, b) => PTS[a.pt]!.name.localeCompare(PTS[b.pt]!.name),
              cell: (x) => (
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-ui text-tk-ink font-semibold">{PTS[x.pt]!.name}</span>
                  <span className="text-cap text-tk-ink-3">
                    {PTS[x.pt]!.no} · {PTS[x.pt]!.age} · {PTS[x.pt]!.sex}
                  </span>
                </span>
              ),
            },
            {
              key: "spec",
              head: "Specimen",
              sort: (a, b) => a.id.localeCompare(b.id),
              cell: (x) => (
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-ui text-tk-ink">
                    <Code>{x.id}</Code> · {test(x.test).name}
                  </span>
                  <span className="text-cap text-tk-ink-3">Expect {containerOf(x.test).tube}</span>
                </span>
              ),
            },
            {
              key: "from",
              head: "From",
              sort: (a, b) => a.from.localeCompare(b.from),
              cell: (x) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-ui text-tk-ink">{x.from}</span>
                  <span className="text-cap text-tk-ink-3">
                    Taken by {specPeople(x).collectedBy}
                  </span>
                </span>
              ),
            },
            {
              key: "age",
              head: "Collected",
              sort: (a, b) => (a.urgent ? 0 : 1) - (b.urgent ? 0 : 1) || b.waited - a.waited,
              cell: (x) => <AgeCell sp={x} />,
            },
            {
              key: "act",
              head: "Check",
              cell: (x) => (
                <span className="flex flex-wrap items-center gap-1.5">
                  {x.urgent ? <Tag state="doing">Urgent</Tag> : null}
                  <Button size="s" onClick={() => open("check", x.id)}>
                    Check
                  </Button>
                </span>
              ),
            },
          ]}
        />
      </div>
      <div className="grid min-w-0 items-start gap-3 @3xl:grid-cols-2">
        <section className={cx(CARD, "flex min-w-0 flex-col")}>
          <div className="border-tk-line border-b px-3 py-2.5">
            <Sub aside={`${rejected.length} today`}>Rejections by reason</Sub>
          </div>
          {reasons.length ? (
            <Lines label="Rejections by reason">
              {reasons.map((r) => (
                <Line
                  key={r.k}
                  title={REJECT_WORD[r.k]}
                  meta={`${r.n} · ${pctOr(r.n, seen.length)} of checked`}
                />
              ))}
            </Lines>
          ) : (
            <Quiet>No rejections today.</Quiet>
          )}
        </section>
        <section className={cx(CARD, "flex min-w-0 flex-col")}>
          <div className="border-tk-line border-b px-3 py-2.5">
            <Sub aside="Rejected of checked">By ward</Sub>
          </div>
          <Lines label="Rejection rate by ward">
            {wards.map((r) => (
              <Line key={r.w} title={r.w} meta={`${r.n} of ${r.seen} · ${pctOr(r.n, r.seen)}`} />
            ))}
          </Lines>
        </section>
        <section className={cx(CARD, "flex min-w-0 flex-col")}>
          <div className="border-tk-line border-b px-3 py-2.5">
            <Sub aside={`${s.pre.notices.length} today`}>Told the ward</Sub>
          </div>
          {s.pre.notices.length ? (
            <Lines label="Rejections told to the wards">
              {[...s.pre.notices].reverse().map((n) => {
                const ord = s.pre.orders.find((o) => o.id === n.order);
                return (
                  <Line
                    key={n.id}
                    title={`${n.lb} · ${REJECT_WORD[n.reason]}`}
                    note={`${PTS[n.pt]!.name} · ${PTS[n.pt]!.no} · ${test(n.test).name} · ${n.ward}, told ${n.to}`}
                    tags={
                      <>
                        <Tag state={n.recollect === "urgent" ? "doing" : "todo"}>
                          Recollect: {URGENCY_WORD[n.recollect].toLowerCase()}
                        </Tag>
                        {ord ? (
                          <Tag state={ord.state === "collected" ? "done" : "todo"}>
                            {ord.id} · {ORDER_WORD[ord.state]}
                          </Tag>
                        ) : null}
                      </>
                    }
                    meta={n.at}
                  />
                );
              })}
            </Lines>
          ) : (
            <Quiet>No ward has been told of a rejection today.</Quiet>
          )}
        </section>
        <section className={cx(CARD, "flex min-w-0 flex-col")}>
          <div className="border-tk-line border-b px-3 py-2.5">
            <Sub aside="Rejected of received">Last 7 days</Sub>
          </div>
          <Lines label="Rejection rate, last 7 days">
            <Line
              title="Today, so far"
              meta={`${rejected.length} of ${seen.length} · ${pctOr(rejected.length, seen.length)}`}
            />
            {s.pre.past.map((d) => (
              <Line
                key={d.day}
                title={PAST_DAY[d.day] ?? `${d.day} days ago`}
                meta={`${d.rejected} of ${d.received} · ${pctOr(d.rejected, d.received)}`}
              />
            ))}
          </Lines>
        </section>
      </div>
    </>
  );
}

const PAST_DAY = [
  "Today",
  "Yesterday",
  "Wed 9 Dec",
  "Tue 8 Dec",
  "Mon 7 Dec",
  "Sun 6 Dec",
  "Sat 5 Dec",
];
