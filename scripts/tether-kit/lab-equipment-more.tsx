/**
 * Equipment, beyond the register (lab-equipment-data.ts): the reliability view (MTBF, MTTR and uptime over 12
 * months, with their formulas), the power and room log, and the card's panels for authorised users, GeneXpert
 * modules, decontamination, spares and the LIS link, and what the instrument holds. Dialogs: override an
 * equipment hold (the lead's, with a reason), authorise a user, record decontamination, update a module, log a
 * power event, type a room reading. Red, amber and green mark only an instrument's, a spare's or a room's state.
 */
import type { Ask, Equipment, LabState } from "./lab-data";
import type {
  EqMore,
  EqUser,
  PowerSource,
  Room,
  RoomReading,
  UserState,
} from "./lab-equipment-data";
import { useState } from "react";
import { PlugZapIcon, ThermometerIcon } from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  DataTable,
  Input,
  NUM,
  ONE_LINE,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { CARD, DialogCols, Figures, Group, minsWord, PeekHead, Related, Side } from "./desk-parts";
import {
  LEAD_ONLY,
  log,
  NOW,
  ptMore,
  PTS,
  STAFF,
  STAGE_WORD,
  test,
  TESTS,
  useLab,
} from "./lab-data";
import {
  authorisedOn,
  extraOf,
  heldTests,
  holdsOf,
  instrumentsFor,
  LIS_WORD,
  MODULE_WORD,
  moreOf,
  POWER_WORD,
  reliabilityOf,
  USER_WORD,
  XPERT_CAL,
} from "./lab-equipment-data";
import { byLine, ChipsMulti, opts, reasonOf, Recorded } from "./lab-parts";

/* ─── Shared bits ────────────────────────────────────────────────────────────────────────────────── */

const live = (e: Equipment) => e.state === "in_service" || e.state === "down";
/** Days back from Friday 11 December 2026 as "Thu 10 Dec". */
const dayWord = (back: number) =>
  back === 0
    ? "Today"
    : new Date(2026, 11, 11 - back).toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
const hoursWord = (h: number | null) =>
  h === null
    ? "No failure"
    : h >= 72
      ? `${Math.round(h / 24).toLocaleString("en-GB")} days`
      : `${Math.round(h * 10) / 10} h`;
const dueWord = (n: number) =>
  n < 0 ? `${-n} day${n === -1 ? "" : "s"} overdue` : n === 0 ? "Due today" : `In ${n} days`;

/** Make sure the extras and this instrument's record exist before writing. */
function ensure(d: LabState, id?: string): EqMore | undefined {
  d.eqx ??= { more: {}, power: [], rooms: [] };
  if (!id) return undefined;
  d.eqx.more[id] ??= {
    users: [],
    decon: [],
    spares: [],
    lis: { state: "not_needed" },
    past: [],
  };
  return d.eqx.more[id];
}

/** The instrument holds results now: overdue PM or calibration, or a failed reading, on a test it serves. */
export const holding = (s: LabState, e: Equipment) =>
  holdsOf(s, e).length > 0 && heldTests(s, e, TESTS).length > 0;
export const lisOf = (s: LabState, e: Equipment) => moreOf(s, e.id).lis;

export function LisTag({ s, e, short }: { s: LabState; e: Equipment; short?: boolean }) {
  const l = lisOf(s, e);
  if (short)
    return l.state === "not_needed" ? (
      <span className="text-tk-ink-3">None</span>
    ) : (
      <Tag state={l.state === "connected" ? "done" : "todo"}>{LIS_WORD[l.state]}</Tag>
    );
  return l.state === "not_needed" ? (
    <span className="text-tk-ink-3">{LIS_WORD.not_needed}</span>
  ) : (
    <span className="flex flex-col items-start gap-0.5">
      <Tag state={l.state === "connected" ? "done" : "todo"}>{LIS_WORD[l.state]}</Tag>
      <span className="text-cap text-tk-ink-3">
        {l.state === "connected" ? `Last message ${l.last ?? "not recorded"}` : (l.note ?? "")}
      </span>
    </span>
  );
}

/* ─── Reliability ────────────────────────────────────────────────────────────────────────────────── */

export function ReliabilityView() {
  const { s, setView } = useLab();
  const rows = s.equipment.filter(live).map((e) => ({ e, r: reliabilityOf(s, e) }));
  type Row = (typeof rows)[number];
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <DataTable<Row>
        label="Reliability over 12 months"
        rows={rows}
        rowKey={(x) => x.e.id}
        sortBy="up"
        onRow={(x) => setView("equipment", x.e.id)}
        columns={[
          {
            key: "name",
            head: "Instrument",
            primary: true,
            width: "28%",
            sort: (a, b) => a.e.name.localeCompare(b.e.name),
            cell: (x) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink font-semibold">{x.e.name}</span>
                <span className="text-cap text-tk-ink-3">
                  {moreOf(s, x.e.id).months
                    ? `Since installed, ${moreOf(s, x.e.id).months} months`
                    : "Last 12 months"}
                </span>
              </span>
            ),
          },
          {
            key: "n",
            head: "Failures",
            align: "right",
            sort: (a, b) => a.r.failures - b.r.failures,
            cell: (x) => <span className={NUM}>{x.r.failures}</span>,
          },
          {
            key: "down",
            head: "Downtime",
            align: "right",
            sort: (a, b) => a.r.down - b.r.down,
            cell: (x) => (x.r.down ? minsWord(x.r.down) : "None"),
          },
          {
            key: "up",
            head: "Uptime",
            align: "right",
            sort: (a, b) => a.r.uptime - b.r.uptime,
            cell: (x) => <span className={cx("font-semibold", NUM)}>{x.r.uptime} %</span>,
          },
          {
            key: "mtbf",
            head: "MTBF",
            align: "right",
            sort: (a, b) => (a.r.mtbf ?? 1e9) - (b.r.mtbf ?? 1e9),
            cell: (x) => <span className={NUM}>{hoursWord(x.r.mtbf)}</span>,
          },
          {
            key: "mttr",
            head: "MTTR",
            align: "right",
            sort: (a, b) => (a.r.mttr ?? 0) - (b.r.mttr ?? 0),
            cell: (x) => (
              <span className={NUM}>{x.r.mttr === null ? "None" : hoursWord(x.r.mttr)}</span>
            ),
          },
        ]}
      />
      <div className="text-cap text-tk-ink-3 border-tk-line flex flex-col gap-0.5 border-t px-3 py-2">
        <span>
          Window = the last 12 months, or since installed. Failures = faults logged in it.
        </span>
        <span>Uptime = (window − downtime) ÷ window × 100</span>
        <span>MTBF, mean time between failures = (window − downtime) ÷ failures</span>
        <span>
          MTTR, mean time to repair = downtime ÷ failures (marked down to back in service)
        </span>
        <span>Sample fault history. An open fault counts to now.</span>
      </div>
    </div>
  );
}

/* ─── Power and rooms ────────────────────────────────────────────────────────────────────────────── */

const roomOk = (r: Room, x: RoomReading) => !r.band || (x.temp >= r.band.lo && x.temp <= r.band.hi);

export function PowerView() {
  const { s, setAsk } = useLab();
  const x = extraOf(s);
  const week = x.power.filter((p) => p.day <= 6);
  const outages = week.filter((p) => p.source === "mains_off").length;
  const backup = week
    .filter((p) => p.source === "generator" || p.source === "ups" || p.source === "mains_off")
    .reduce((n, p) => n + p.mins, 0);
  const outRooms = x.rooms.filter((r) => r.readings[0] && !roomOk(r, r.readings[0])).length;
  const name = (id: string) => s.equipment.find((e) => e.id === id)?.name ?? id;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Figures
        items={[
          {
            label: "Mains failures, last 7 days",
            value: outages,
            note: `${minsWord(backup)} on the generator or UPS`,
            icon: PlugZapIcon,
            open: () => setAsk({ kind: "eqpower" }),
          },
          {
            label: "Rooms outside their band",
            value: outRooms,
            note: `${x.rooms.length} rooms logged, last reading each`,
            icon: ThermometerIcon,
            open: () => setAsk({ kind: "eqroom" }),
          },
        ]}
      />
      <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Power log">
        <div className="border-tk-line flex flex-wrap items-center justify-between gap-2 border-b p-3">
          <PeekHead>Power log</PeekHead>
          <Button size="s" onClick={() => setAsk({ kind: "eqpower" })}>
            Log a power event
          </Button>
        </div>
        <DataTable<(typeof x.power)[number]>
          label="Power log"
          rows={x.power}
          rowKey={(p) => p.id}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">No power events.</p>
          }
          columns={[
            {
              key: "at",
              head: "When",
              primary: true,
              width: "16%",
              sort: (a, b) => b.day - a.day || a.at.localeCompare(b.at),
              cell: (p) => (
                <span className="flex flex-col py-1">
                  <span className="text-tk-ink font-semibold">{POWER_WORD[p.source]}</span>
                  <span className="text-cap text-tk-ink-3">
                    {dayWord(p.day)}, {p.at}
                  </span>
                </span>
              ),
            },
            {
              key: "mins",
              head: "Lasted",
              align: "right",
              sort: (a, b) => a.mins - b.mins,
              cell: (p) => (p.mins ? minsWord(p.mins) : "None"),
            },
            {
              key: "aff",
              head: "Equipment affected",
              cell: (p) => (p.affected.length ? p.affected.map(name).join(", ") : "None"),
            },
            { key: "eff", head: "What happened", cell: (p) => p.effect },
            { key: "by", head: "By", cell: (p) => p.by },
          ]}
        />
      </section>
      <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Room log">
        <div className="border-tk-line flex flex-wrap items-center justify-between gap-2 border-b p-3">
          <PeekHead>Room temperature and humidity</PeekHead>
          <Button size="s" onClick={() => setAsk({ kind: "eqroom" })}>
            Type a room reading
          </Button>
        </div>
        <div className="grid min-w-0 gap-4 p-3 @4xl:grid-cols-3">
          {x.rooms.map((r) => (
            <div key={r.id} className="flex min-w-0 flex-col gap-1.5">
              <span className="text-ui text-tk-ink font-semibold">{r.name}</span>
              <span className="text-cap text-tk-ink-3">
                {r.band ? `${r.band.lo} to ${r.band.hi} °C · ${r.band.source}` : "No band set"}.
                Humidity: no band set.
              </span>
              <Related
                empty="No readings yet."
                rows={r.readings.slice(0, 5).map((x, i) => ({
                  key: `${i}`,
                  title: (
                    <span className={NUM}>
                      {x.temp.toFixed(1)} °C · {x.rh} % RH
                    </span>
                  ),
                  note: `${dayWord(x.day)} ${x.slot} · ${x.by}${x.action ? ` · ${x.action}` : ""}`,
                  action: r.band ? (
                    roomOk(r, x) ? (
                      <StatusTag tone="ok">Inside</StatusTag>
                    ) : (
                      <StatusTag tone="caution">Outside</StatusTag>
                    )
                  ) : undefined,
                }))}
              />
            </div>
          ))}
        </div>
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Sample log: events, readings and people are invented.
        </p>
      </section>
    </div>
  );
}

/* ─── The card's panels ──────────────────────────────────────────────────────────────────────────── */

/** What the instrument holds now: why, which tests, and the results waiting at release. */
export function HeldPanel({ e }: { e: Equipment }) {
  const { s } = useLab();
  const why = holdsOf(s, e);
  const tests = heldTests(s, e, TESTS);
  const waiting = s.specs.filter(
    (x) => x.stage === "release" && tests.some((t) => t.id === x.test) && !x.eqOverride,
  );
  const m = moreOf(s, e.id);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <PeekHead>Results it holds · {why.length && tests.length ? waiting.length : 0}</PeekHead>
      {why.length && tests.length ? (
        <>
          <span className="text-ui text-tk-ink">
            {why.join("; ")}. Release of {tests.map((t) => t.name).join(", ")} waits until it is
            done, or the lead overrides one result with a reason.
          </span>
          <Related
            empty="No result waiting at release."
            rows={waiting.map((x) => ({
              key: x.id,
              title: `${x.id} · ${test(x.test).name}`,
              note: `${PTS[x.pt]!.name} · ${STAGE_WORD[x.stage]}`,
            }))}
          />
        </>
      ) : (
        <span className="text-cap text-tk-ink-3">
          {tests.length
            ? `Nothing held. It would hold ${tests.map((t) => t.name).join(", ")}.`
            : m.menu?.length
              ? `Runs ${m.menu.join(", ")}: not on the desk's bench yet, so nothing is gated.`
              : "No desk test depends on it."}
        </span>
      )}
    </div>
  );
}

const USER_TAG: Record<UserState, "done" | "doing" | "todo"> = {
  authorised: "done",
  training: "todo",
  lapsed: "doing",
  withdrawn: "todo",
};

export function UsersPanel({ e }: { e: Equipment }) {
  const { s, setAsk, me } = useLab();
  const m = moreOf(s, e.id);
  return (
    <div className="flex flex-col gap-3">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ui text-tk-ink-2">
          {m.users.length
            ? authorisedOn(s, e, me)
              ? `${me} is authorised on it.`
              : `${me} is not authorised on it: cannot run or release its tests.`
            : "No authorisation list: anyone trained on the bench may use it."}
        </span>
        <Button size="s" onClick={() => setAsk({ kind: "equser", id: e.id })}>
          Authorise a user
        </Button>
      </span>
      <DataTable<EqUser>
        label={`${e.name} authorised users`}
        rows={m.users}
        rowKey={(u) => u.name}
        empty={<span className="text-cap text-tk-ink-3">No one listed.</span>}
        columns={[
          {
            key: "name",
            head: "Person",
            primary: true,
            sort: (a, b) => a.name.localeCompare(b.name),
            cell: (u) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink font-semibold">{u.name}</span>
                <span className="text-cap text-tk-ink-3">{u.role}</span>
              </span>
            ),
          },
          {
            key: "trained",
            head: "Trained",
            cell: (u) => (
              <span className="flex flex-col">
                <span>{u.trained}</span>
                <span className="text-cap text-tk-ink-3">by {u.trainedBy}</span>
              </span>
            ),
          },
          {
            key: "auth",
            head: "Authorised",
            cell: (u) =>
              u.authorised ? (
                <span className="flex flex-col">
                  <span>{u.authorised}</span>
                  <span className="text-cap text-tk-ink-3">by {u.by}</span>
                </span>
              ) : (
                <span className="text-tk-ink-3">Not yet</span>
              ),
          },
          { key: "review", head: "Competency review", cell: (u) => u.review },
          {
            key: "state",
            head: "State",
            sort: (a, b) => a.state.localeCompare(b.state),
            cell: (u) => (
              <span className="flex flex-col items-start gap-0.5">
                <Tag state={USER_TAG[u.state]}>{USER_WORD[u.state]}</Tag>
                {u.note ? <span className="text-cap text-tk-ink-3">{u.note}</span> : null}
              </span>
            ),
          },
          {
            key: "act",
            head: "",
            align: "right",
            cell: (u) => (
              <Button
                size="s"
                aria-label={`Update ${u.name}`}
                onClick={() => setAsk({ kind: "equser", id: e.id, name: u.name })}
              >
                Update
              </Button>
            ),
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3">
        Only authorised users run or release on it (ISO 15189 6.2.3). Sample list.
      </span>
    </div>
  );
}

export function ModulesPanel({ e }: { e: Equipment }) {
  const { s, setAsk } = useLab();
  const mods = moreOf(s, e.id).modules ?? [];
  return (
    <div className="flex flex-col gap-3">
      <DataTable<(typeof mods)[number]>
        label={`${e.name} modules`}
        rows={mods}
        rowKey={(m) => m.id}
        columns={[
          {
            key: "id",
            head: "Module",
            primary: true,
            cell: (m) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink font-semibold">Module {m.id}</span>
                <span className={cx("text-cap text-tk-ink-3", ONE_LINE)}>
                  <Code>{m.serial}</Code>
                </span>
              </span>
            ),
          },
          {
            key: "state",
            head: "State",
            cell: (m) =>
              m.state === "in_use" ? (
                <StatusTag tone="ok">In use</StatusTag>
              ) : m.state === "failed" ? (
                <StatusTag tone="caution">Failed</StatusTag>
              ) : (
                <Tag>{MODULE_WORD.disabled}</Tag>
              ),
          },
          {
            key: "tests",
            head: "Tests since calibration",
            align: "right",
            sort: (a, b) => a.tests - b.tests,
            cell: (m) => (
              <span className="inline-flex flex-col items-start gap-0.5 @xl:items-end">
                <span className={NUM}>
                  {m.tests.toLocaleString("en-GB")} of {XPERT_CAL.tests.toLocaleString("en-GB")}
                </span>
                {XPERT_CAL.tests - m.tests <= 100 ? <Tag state="doing">Near the limit</Tag> : null}
              </span>
            ),
          },
          {
            key: "cal",
            head: "Calibration due",
            sort: (a, b) => a.calDueIn - b.calDueIn,
            cell: (m) => (
              <span className="flex flex-col">
                <span>{m.calDue}</span>
                <span className="text-cap text-tk-ink-3">
                  {dueWord(m.calDueIn)} · last {m.calAt}
                </span>
              </span>
            ),
          },
          { key: "note", head: "Note", cell: (m) => m.note ?? "None" },
          {
            key: "act",
            head: "",
            align: "right",
            cell: (m) => (
              <Button
                size="s"
                aria-label={`Update module ${m.id}`}
                onClick={() => setAsk({ kind: "eqmodule", id: e.id, module: m.id })}
              >
                Update
              </Button>
            ),
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3">
        Each module is calibrated every {XPERT_CAL.tests.toLocaleString("en-GB")} tests or{" "}
        {XPERT_CAL.months} months, whichever comes first ({XPERT_CAL.source}). Sample counts.
      </span>
    </div>
  );
}

export function ServicePanel({ e }: { e: Equipment }) {
  const { s, setAsk } = useLab();
  const m = moreOf(s, e.id);
  return (
    <div className="grid min-w-0 items-start gap-4 @3xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-1.5">
        <PeekHead>LIS link</PeekHead>
        <LisTag s={s} e={e} />
        {m.lis.via ? <span className="text-cap text-tk-ink-3">{m.lis.via}</span> : null}
        <span className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <PeekHead>Decontamination before service · {m.decon.length}</PeekHead>
          <Button size="s" onClick={() => setAsk({ kind: "eqdecon", id: e.id })}>
            Record decontamination
          </Button>
        </span>
        <Related
          empty="None recorded."
          rows={m.decon.map((d, i) => ({
            key: `${i}`,
            title: `${d.at} · ${d.why}`,
            note: `${d.how} · ${d.by}${d.handedTo ? `, handed to ${d.handedTo}` : ""}${d.form ? ` · form ${d.form}` : ""}`,
          }))}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <PeekHead>Spares on hand · {m.spares.length}</PeekHead>
        <Related
          empty="No spares kept for it."
          rows={m.spares.map((p) => ({
            key: p.no,
            title: (
              <span>
                {p.part} · <span className={NUM}>{p.qty}</span> on hand
              </span>
            ),
            note: `${p.no} · keep ${p.min} · ${p.where}`,
            action:
              p.qty === 0 ? (
                <StatusTag tone="caution">None on hand</StatusTag>
              ) : p.qty < p.min ? (
                <StatusTag tone="caution">Below minimum</StatusTag>
              ) : (
                <StatusTag tone="ok">Enough</StatusTag>
              ),
          }))}
        />
        <span className="text-cap text-tk-ink-3">Minimums are the sample lab&apos;s own.</span>
      </div>
    </div>
  );
}

/* ─── Override an equipment hold ─────────────────────────────────────────────────────────────────── */

const EQ_OVR_WORD = {
  urgent: "Urgent: the clinician needs it now",
  checked: "Checked on another instrument",
  done: "Task done, not yet logged",
  other: "Another reason",
} as const;
const EQ_OVR_REF: Record<keyof typeof EQ_OVR_WORD, string> = {
  urgent: "Who agreed, and why",
  checked: "Which instrument, and the result",
  done: "Who did it, and when",
  other: "The reason",
};
type EqOvr = keyof typeof EQ_OVR_WORD;

function OverrideDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const sp = s.specs.find((x) => x.id === id)!;
  const t = test(sp.test);
  const [kind, setKind] = useState<EqOvr | "">("");
  const [ref, setRef] = useState("");
  const why = reasonOf(EQ_OVR_WORD, kind, ref);
  const holds = instrumentsFor(s, t.id, t.on).flatMap((e) =>
    holdsOf(s, e).map((r) => ({ key: `${e.id}${r}`, title: e.name, note: r })),
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Override the equipment hold · ${t.name}`}
      description="Release this one result while its instrument is overdue. The lead's, with a reason."
      submit="Override for this result"
      missing={
        !lead
          ? LEAD_ONLY
          : !kind
            ? "Choose the reason"
            : ref.trim().length < 3
              ? `Type: ${EQ_OVR_REF[kind].toLowerCase()}`
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.specs.find((y) => y.id === id)!.eqOverride = { why, by: me };
          log(d, me, "Equipment", "Overrode an equipment hold", `${id} · ${t.name} · ${why}`);
        });
        say("Override recorded. The equipment gate is clear for this result only.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the override will record"
        aside={
          <>
            <Side label="Specimen">
              <Inset>
                <span className="font-medium">{PTS[sp.pt]!.name}</span>
                <span className="text-cap text-tk-ink-2">{ptMore(sp.pt)}</span>
                <span className="text-cap text-tk-ink-2">
                  <Code>{sp.id}</Code> · {t.name} · from {sp.from}
                </span>
              </Inset>
            </Side>
            <Recorded
              head="Equipment hold overridden"
              lines={[
                `Why: ${why || "…"}`,
                "This result only; the instrument stays overdue",
                "Shown on the report and in the audit trail",
                byLine(me),
              ]}
            />
            <Side label="The hold">
              <Related empty="Nothing holds it." rows={holds} />
            </Side>
          </>
        }
      >
        <ChipPick<EqOvr>
          label="Reason"
          value={kind}
          onChange={setKind}
          options={opts(EQ_OVR_WORD)}
        />
        {kind ? (
          <TextField
            label={EQ_OVR_REF[kind]}
            value={ref}
            onChange={setRef}
            rows={kind === "other" ? 3 : undefined}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Authorise a user ───────────────────────────────────────────────────────────────────────────── */

const USER_ACT = {
  authorise: "Authorise",
  training: "Start training",
  review: "Competency reviewed",
  withdraw: "Withdraw",
} as const;
type UserAct = keyof typeof USER_ACT;

function UserDialog({ id, name, onClose }: { id: string; name?: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const e = s.equipment.find((x) => x.id === id)!;
  const m = moreOf(s, id);
  const [who, setWho] = useState(name ?? "");
  const cur = m.users.find((u) => u.name === who);
  const [act, setAct] = useState<UserAct | "">("");
  const [trainer, setTrainer] = useState(cur?.trainedBy ?? "");
  const [checked, setChecked] = useState(false);
  const [why, setWhy] = useState("");
  const role = STAFF.find((x) => x.name === who)?.role ?? "";
  const leadOnly = act === "authorise" || act === "withdraw" || act === "review";
  const word =
    act === "authorise"
      ? `Authorised on ${e.name}; competency review December 2027`
      : act === "training"
        ? `In training on ${e.name}${trainer.trim() ? `, with ${trainer.trim()}` : ""}`
        : act === "review"
          ? "Competency reviewed; authorisation stands to December 2027"
          : act === "withdraw"
            ? `Authorisation withdrawn: ${why.trim() || "…"}`
            : "…";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Authorised users · ${e.name}`}
      description="Only authorised users run or release on it (ISO 15189 6.2.3)."
      submit="Record"
      missing={
        !who
          ? "Choose the person"
          : !act
            ? "Choose what to record"
            : leadOnly && !lead
              ? LEAD_ONLY
              : act === "training" && trainer.trim().length < 3
                ? "Name the trainer"
                : (act === "authorise" || act === "review") && !checked
                  ? "Confirm the competency check was passed"
                  : act === "withdraw" && why.trim().length < 4
                    ? "Give the reason"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = ensure(d, id)!;
          const today = `${NOW.day}`;
          const prev = x.users.find((u) => u.name === who);
          const next: EqUser = {
            name: who,
            role: prev?.role ?? role,
            trained: act === "training" ? today : (prev?.trained ?? today),
            trainedBy:
              act === "training" ? trainer.trim() : (prev?.trainedBy ?? (trainer.trim() || me)),
            authorised:
              act === "authorise"
                ? today
                : act === "withdraw"
                  ? prev?.authorised
                  : prev?.authorised,
            by: act === "authorise" ? me : prev?.by,
            review:
              act === "authorise" || act === "review"
                ? "December 2027"
                : act === "training"
                  ? "After training"
                  : (prev?.review ?? "Not set"),
            state:
              act === "authorise" || act === "review"
                ? "authorised"
                : act === "training"
                  ? "training"
                  : "withdrawn",
            note: act === "withdraw" ? why.trim() : undefined,
          };
          x.users = prev ? x.users.map((u) => (u.name === who ? next : u)) : [...x.users, next];
          log(d, me, "Equipment", `${USER_ACT[act as UserAct]}: user`, `${e.name} · ${who}`);
        });
        say(`${who}: ${USER_ACT[act as UserAct].toLowerCase()} on ${e.name}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded head={who || "Person"} lines={[word, byLine(me)]} />
            <Side label={`On the list now · ${m.users.length}`}>
              <Related
                empty="No one listed."
                rows={m.users.map((u) => ({
                  key: u.name,
                  title: u.name,
                  note: `${USER_WORD[u.state]} · review ${u.review}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Person"
          value={who}
          onChange={(v) => {
            setWho(v);
            setTrainer(m.users.find((u) => u.name === v)?.trainedBy ?? "");
          }}
          placeholder="Choose"
          options={STAFF.map((x) => ({ value: x.name, label: `${x.name}, ${x.role}` }))}
        />
        {cur ? (
          <span className="text-cap text-tk-ink-3">
            Now: {USER_WORD[cur.state]}, trained {cur.trained}
          </span>
        ) : null}
        <ChipPick<UserAct>
          label="Record"
          value={act}
          onChange={setAct}
          options={opts(USER_ACT).map((o) =>
            o.value !== "training" && !lead ? { ...o, disabledReason: LEAD_ONLY } : o,
          )}
        />
        {act === "training" ? (
          <TextField label="Trainer" value={trainer} onChange={setTrainer} placeholder="Name" />
        ) : null}
        {act === "authorise" || act === "review" ? (
          <Checkbox
            label="Competency check passed on this instrument"
            note="Observed run, QC and a blind sample (ISO 15189 6.2.4)"
            checked={checked}
            onChange={(x) => setChecked(x.target.checked)}
          />
        ) : null}
        {act === "withdraw" ? (
          <TextField label="Reason" value={why} onChange={setWhy} rows={2} />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Decontamination ────────────────────────────────────────────────────────────────────────────── */

const DECON_WHY = {
  service: "Before service",
  repair: "Before repair",
  move: "Before moving it",
  retire: "Before retiring it",
} as const;
type DeconWhy = keyof typeof DECON_WHY;

function DeconDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const e = s.equipment.find((x) => x.id === id)!;
  const [why, setWhy] = useState<DeconWhy | "">("");
  const [how, setHow] = useState("Hypochlorite, then alcohol, as the SOP sets");
  const [to, setTo] = useState("");
  const [form, setForm] = useState("");
  const [label, setLabel] = useState(false);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Record decontamination · ${e.name}`}
      description="Before anyone services it (ISO 15189 6.4.5 d)."
      submit="Record"
      missing={
        !why
          ? "Choose before what"
          : how.trim().length < 4
            ? "Say how it was decontaminated"
            : !label
              ? "Confirm the decontamination label is on it"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = ensure(d, id)!;
          x.decon.unshift({
            at: `today ${NOW.time}`,
            why: DECON_WHY[why as DeconWhy],
            how: how.trim(),
            by: me,
            handedTo: to.trim() || undefined,
            form: form.trim() || undefined,
          });
          const y = d.equipment.find((q) => q.id === id)!;
          y.logs.unshift({
            at: `today ${NOW.time}`,
            kind: "maintenance",
            what: `Decontaminated ${DECON_WHY[why as DeconWhy].toLowerCase()}`,
            by: me,
          });
          log(
            d,
            me,
            "Equipment",
            "Recorded decontamination",
            `${e.name} · ${DECON_WHY[why as DeconWhy]}`,
          );
        });
        say("Decontamination recorded.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${e.name} · decontaminated`}
            lines={[
              why && DECON_WHY[why],
              how.trim(),
              to.trim() && `Handed to ${to.trim()}`,
              form.trim() && `Form ${form.trim()}`,
              label && "Label on the instrument",
              byLine(me),
            ]}
          />
        }
      >
        <ChipPick<DeconWhy>
          label="Before"
          value={why}
          onChange={setWhy}
          options={opts(DECON_WHY)}
        />
        <TextField label="How" value={how} onChange={setHow} rows={2} />
        <div className="grid gap-3 @lg:grid-cols-2">
          <TextField
            label="Handed to"
            optional
            value={to}
            onChange={setTo}
            placeholder="Engineer or supplier"
          />
          <TextField label="Form number" optional value={form} onChange={setForm} />
        </div>
        <Checkbox
          label="Decontamination label on the instrument"
          checked={label}
          onChange={(x) => setLabel(x.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── A GeneXpert module ─────────────────────────────────────────────────────────────────────────── */

const MOD_ACT = {
  fail: "Failed: disable it",
  enable: "Back in use after a check",
  cal: "Calibration passed",
} as const;
type ModAct = keyof typeof MOD_ACT;

function ModuleDialog({
  id,
  module,
  onClose,
}: {
  id: string;
  module: string;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const e = s.equipment.find((x) => x.id === id)!;
  const mod = moreOf(s, id).modules?.find((m) => m.id === module);
  const [act, setAct] = useState<ModAct | "">("");
  const [note, setNote] = useState("");
  const [code, setCode] = useState(false);
  if (!mod) return null;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Module ${mod.id} · ${e.name}`}
      description={`${MODULE_WORD[mod.state]} · ${mod.tests.toLocaleString("en-GB")} tests since calibration`}
      submit="Record"
      missing={
        !act
          ? "Choose what to record"
          : act === "fail" && note.trim().length < 3
            ? "Type the error, as shown"
            : act === "cal" && !code
              ? "Confirm the activation code was applied"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const m = ensure(d, id)!.modules!.find((x) => x.id === module)!;
          if (act === "fail") {
            m.state = "disabled";
            m.note = `Failed today: ${note.trim()}`;
          } else if (act === "enable") {
            m.state = "in_use";
            m.note = note.trim() || "Back in use after a check";
          } else {
            m.tests = 0;
            m.calAt = "today";
            m.calDue = "December 2027";
            m.calDueIn = 365;
            m.note = "Calibrated today";
          }
          const y = d.equipment.find((q) => q.id === id)!;
          y.logs.unshift({
            at: `today ${NOW.time}`,
            kind: act === "cal" ? "calibration" : act === "fail" ? "error" : "repair",
            what: `Module ${module}: ${MOD_ACT[act as ModAct].toLowerCase()}${note.trim() ? `; ${note.trim()}` : ""}`,
            by: me,
          });
          log(
            d,
            me,
            "Equipment",
            `Module ${MOD_ACT[act as ModAct].toLowerCase()}`,
            `${e.name} · ${module}`,
          );
        });
        say(`Module ${module}: recorded.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Module ${mod.id} · ${mod.serial}`}
            lines={[
              act && MOD_ACT[act],
              act === "cal" &&
                `Next due in ${XPERT_CAL.months} months or ${XPERT_CAL.tests.toLocaleString("en-GB")} tests`,
              note.trim(),
              byLine(me),
            ]}
            after={XPERT_CAL.source}
          />
        }
      >
        <ChipPick<ModAct> label="Record" value={act} onChange={setAct} options={opts(MOD_ACT)} />
        <TextField
          label={act === "fail" ? "Error shown" : "Details"}
          optional={act !== "fail"}
          value={note}
          onChange={setNote}
          rows={2}
        />
        {act === "cal" ? (
          <Checkbox
            label="Xpert Check passed and the activation code was applied"
            checked={code}
            onChange={(x) => setCode(x.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Power event ────────────────────────────────────────────────────────────────────────────────── */

function PowerDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [src, setSrc] = useState<PowerSource | "">("");
  const [at, setAt] = useState(NOW.time);
  const [mins, setMins] = useState("");
  const [hit, setHit] = useState<string[]>([]);
  const [effect, setEffect] = useState("");
  const minsOk = /^\d{1,4}$/.test(mins.trim());
  const atOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(at.trim());
  const power = s.equipment.filter(
    (e) => live(e) && (e.type === "analyser" || e.type === "cold" || e.type === "power"),
  );
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Log a power event"
      description="Mains, generator or UPS, and what it did to the equipment."
      submit="Log it"
      missing={
        !src
          ? "Choose what happened"
          : !atOk
            ? "Type the start time, 24-hour"
            : src !== "mains_back" && !minsOk
              ? "Type how many minutes it lasted"
              : effect.trim().length < 3
                ? "Say what it did"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          ensure(d);
          d.seq += 1;
          d.eqx!.power.unshift({
            id: `pw${d.seq}`,
            day: 0,
            at: at.trim(),
            source: src as PowerSource,
            mins: minsOk ? Number(mins) : 0,
            affected: hit,
            effect: effect.trim(),
            by: me,
          });
          log(
            d,
            me,
            "Equipment",
            "Logged a power event",
            `${POWER_WORD[src as PowerSource]} · ${at.trim()}`,
          );
        });
        say("Power event logged.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={src ? POWER_WORD[src] : "Power event"}
            lines={[
              `Today at ${at.trim() || "…"}${minsOk ? ` · ${minsWord(Number(mins))}` : ""}`,
              hit.length &&
                `Affected: ${hit.map((id) => s.equipment.find((e) => e.id === id)?.name).join(", ")}`,
              effect.trim(),
              byLine(me),
            ]}
          />
        }
      >
        <ChipPick<PowerSource>
          label="What happened"
          value={src}
          onChange={setSrc}
          options={opts(POWER_WORD)}
        />
        <div className="grid gap-3 @lg:grid-cols-2">
          <TextField label="Started" value={at} onChange={setAt} placeholder="14:40" />
          <TextField
            label="Lasted, minutes"
            optional={src === "mains_back"}
            value={mins}
            onChange={(v) => setMins(v.replace(/\D/g, ""))}
          />
        </div>
        <ChipsMulti<string>
          label="Equipment affected"
          value={hit}
          onChange={setHit}
          options={power.map((e) => ({ value: e.id, label: e.name }))}
        />
        <TextField
          label="What it did"
          value={effect}
          onChange={setEffect}
          rows={2}
          placeholder="Runs lost, samples held, alarms"
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Room reading ───────────────────────────────────────────────────────────────────────────────── */

function RoomDialog({ room, onClose }: { room?: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const rooms = extraOf(s).rooms;
  const [rid, setRid] = useState(room ?? rooms[0]?.id ?? "");
  const r = rooms.find((x) => x.id === rid);
  const [temp, setTemp] = useState("");
  const [rh, setRh] = useState("");
  const [act, setAct] = useState("");
  const tOk = /^\d{1,2}(\.\d)?$/.test(temp.trim());
  const hOk = /^\d{1,3}$/.test(rh.trim()) && Number(rh) <= 100;
  const out = !!r?.band && tOk && (Number(temp) < r.band.lo || Number(temp) > r.band.hi);
  const slot = (Number(NOW.time.slice(0, 2)) >= 12 ? "pm" : "am") as "am" | "pm";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Type a room reading"
      description={
        r?.band ? `Band ${r.band.lo} to ${r.band.hi} °C · ${r.band.source}` : "No band set"
      }
      submit="Log it"
      missing={
        !r
          ? "Choose the room"
          : !tOk
            ? "Type the temperature, one decimal"
            : !hOk
              ? "Type the humidity, a whole percent"
              : out && act.trim().length < 3
                ? "Say what was done about it"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          ensure(d);
          const x = d.eqx!.rooms.find((y) => y.id === rid)!;
          x.readings.unshift({
            day: 0,
            slot,
            temp: Number(temp),
            rh: Number(rh),
            by: me,
            action: out ? act.trim() : undefined,
          });
          log(
            d,
            me,
            "Equipment",
            `Room reading, ${slot}`,
            `${x.name} · ${Number(temp).toFixed(1)} °C · ${rh} % RH`,
          );
        });
        say(out ? "Logged. Outside the band; the action is recorded." : "Logged.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`${r?.name ?? "Room"} · ${slot}`}
              lines={[
                `${tOk ? Number(temp).toFixed(1) : "…"} °C · ${hOk ? rh : "…"} % RH`,
                out && `Outside the band: ${act.trim() || "…"}`,
                byLine(me),
              ]}
            />
            {r ? (
              <Side label="Last readings">
                <Related
                  empty="None yet."
                  rows={r.readings.slice(0, 4).map((x, i) => ({
                    key: `${i}`,
                    title: `${x.temp.toFixed(1)} °C · ${x.rh} % RH`,
                    note: `${dayWord(x.day)} ${x.slot} · ${x.by}`,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <PickField
          label="Room"
          value={rid}
          onChange={setRid}
          options={rooms.map((x) => ({ value: x.id, label: x.name }))}
        />
        <Group label="Reading">
          <span className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Room temperature, in degrees Celsius"
              inputMode="decimal"
              unit="°C"
              value={temp}
              onChange={(x) => setTemp(x.target.value.replace(/[^\d.]/g, ""))}
              className={cx("w-28", NUM)}
            />
            <Input
              aria-label="Relative humidity, in percent"
              inputMode="numeric"
              unit="% RH"
              value={rh}
              onChange={(x) => setRh(x.target.value.replace(/\D/g, ""))}
              className={cx("w-28", NUM)}
            />
            {tOk && r?.band ? (
              out ? (
                <StatusTag tone="caution">Outside the band</StatusTag>
              ) : (
                <StatusTag tone="ok">Inside the band</StatusTag>
              )
            ) : null}
          </span>
        </Group>
        {out ? <TextField label="What was done" value={act} onChange={setAct} rows={2} /> : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Which of these dialogs is open ─────────────────────────────────────────────────────────────── */

export function MoreDialogs({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  if (!ask) return null;
  if (ask.kind === "eqoverride")
    return <OverrideDialog key={ask.id} id={ask.id} onClose={onClose} />;
  if (ask.kind === "equser")
    return (
      <UserDialog key={`${ask.id}${ask.name}`} id={ask.id} name={ask.name} onClose={onClose} />
    );
  if (ask.kind === "eqdecon") return <DeconDialog key={ask.id} id={ask.id} onClose={onClose} />;
  if (ask.kind === "eqmodule")
    return <ModuleDialog key={ask.module} id={ask.id} module={ask.module} onClose={onClose} />;
  if (ask.kind === "eqpower") return <PowerDialog onClose={onClose} />;
  if (ask.kind === "eqroom") return <RoomDialog room={ask.room} onClose={onClose} />;
  return null;
}
