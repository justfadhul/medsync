/**
 * Immunisation (real workspace: /pharmacy/patients/immunisation): the EPI clinic at the hospital pharmacy. Today's
 * session (check in, vaccinate, give the next visit), each client's card opened under their row, defaulter tracing,
 * vaccine stock by antigen with open vials and wastage, the fridge (`pharmacy-cold.tsx`), and the month's figures.
 *
 * Which doses fall at which visit, and every date, come from the signed schedule on the real desk; here they are read
 * off the seed's demo cards and nothing is worked out from an age or an interval. Every person, batch and figure is
 * invented. Counts are in doses.
 */
import type { Client } from "./pharmacy-data";
import type { Stage } from "./pharmacy-immunisation-model";
import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDownIcon, MessageSquareIcon, PhoneIcon, ThermometerIcon } from "lucide-react";

import {
  Button,
  Code,
  cx,
  DataTable,
  FOCUS,
  ICON,
  Label,
  Meter,
  Notice,
  NUM,
  RollNumber,
  SearchBox,
  StatusTabs,
  Tag,
} from "@/components/tether-kit";
import { Panel, Quiet, Views, Who } from "./desk-frame";
import { ColdChain, coldFigure, openExcursions } from "./pharmacy-cold";
import { NOW } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { Flag } from "./pharmacy-flags";
import { ChildCard, OverdueTag, StageTrack } from "./pharmacy-immunisation-card";
import {
  RefillDialog,
  RegisterDialog,
  TraceDialog,
  VaccinateDialog,
} from "./pharmacy-immunisation-dialogs";
import {
  ageOf,
  batchesOf,
  DAY_OF_MONTH,
  DAYS_IN_MONTH,
  doseLabel,
  dosesToday,
  dueNow,
  expiryDays,
  fmtDate,
  fmtExpiry,
  givenToday,
  missedSince,
  MONTH_DAYS,
  monthCounts,
  onToday,
  openWord,
  stageOf,
  TODAY,
  wastage,
} from "./pharmacy-immunisation-model";

type EpiView = "clinic" | "clients" | "defaulters" | "stock" | "cold" | "coverage";
const STAGE_ORDER: Record<Stage, number> = { in: 0, waiting: 1, given: 2, booked: 3 };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const stamp = () => `${NOW.day.slice(0, 3)} ${NOW.day.split(" ")[1]} Dec, ${NOW.time}`;

export function ImmunisationPage() {
  const { s, view, setView } = usePharm();
  const v = view("immunisation", "clinic") as EpiView;
  const [open, setOpen] = useState<string | null>(null);
  const [vax, setVax] = useState<{ id: string; keys?: string[] } | null>(null);
  const [trace, setTrace] = useState<string | null>(null);
  const [reg, setReg] = useState(false);
  const [refill, setRefill] = useState(false);
  const go = (x: EpiView) => setView("immunisation", x);

  const today = s.clients.filter(onToday);
  const done = today.filter((c) => c.due === "done").length;
  const checked = today.filter((c) => stageOf(c) === "in").length;
  const defaulters = s.clients.filter((c) => c.due === "defaulter");
  const low = s.vaccines.filter((x) => x.atEpi < x.min);
  const fridge = s.fridges[0];
  const exc = s.fridges.reduce((n, f) => n + openExcursions(s, f).length, 0);
  const month = MONTH_DAYS.reduce((a, b) => a + b, 0) + dosesToday(s);
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id));
  const vc = vax ? s.clients.find((c) => c.id === vax.id) : undefined;
  const tc = trace ? s.clients.find((c) => c.id === trace) : undefined;
  const rows = { open, toggle, onVax: (id: string, keys?: string[]) => setVax({ id, keys }) };

  return (
    <>
      <Tiles
        label="The clinic at a glance"
        on={v}
        onPick={(id) => go(id as EpiView)}
        tiles={[
          {
            id: "clinic",
            label: "Today's session",
            value: `${done} of ${today.length}`,
            note: `vaccinated · ${checked} checked in`,
          },
          {
            id: "defaulters",
            label: "Defaulters to trace",
            value: String(defaulters.length),
            note: defaulters.length ? "Missed a visit on their card" : "Nobody to trace",
            flag: defaulters.length ? { tone: "caution", word: "Overdue" } : null,
          },
          {
            id: "stock",
            label: "Vaccines below minimum",
            value: String(low.length),
            note: low.length ? low.map((x) => x.antigen ?? x.name).join(", ") : "All at level",
            flag: low.length
              ? { tone: "caution", word: "Refill" }
              : { tone: "ok", word: "In range" },
          },
          {
            id: "cold",
            label: "EPI fridge now",
            value: fridge ? coldFigure(fridge).value : "No fridge",
            note: exc ? `${plural(exc, "excursion")} not acted on` : "Simulated sensor",
            flag: exc ? { tone: "caution", word: "Act" } : { tone: "ok", word: "In range" },
          },
          {
            id: "coverage",
            label: "Doses this month",
            value: month.toLocaleString("en-GB"),
            note: `Day ${DAY_OF_MONTH} of ${DAYS_IN_MONTH} · demo figures`,
          },
        ]}
      />
      <Views
        label="Immunisation views"
        value={v}
        onChange={go}
        tabs={[
          { value: "clinic", label: "Today's session", count: today.length - done },
          { value: "clients", label: "Register", count: s.clients.length },
          { value: "defaulters", label: "Defaulters", count: defaulters.length },
          { value: "stock", label: "Vaccine stock", count: low.length },
          { value: "cold", label: "Fridge", count: exc },
          { value: "coverage", label: "This month" },
        ]}
      />
      {v === "clinic" ? <Session {...rows} onReg={() => setReg(true)} /> : null}
      {v === "clients" ? <Register {...rows} onReg={() => setReg(true)} /> : null}
      {v === "defaulters" ? <Defaulters {...rows} onTrace={setTrace} /> : null}
      {v === "stock" ? (
        <Stock onRefill={() => setRefill(true)} onFridge={() => go("cold")} />
      ) : null}
      {v === "cold" ? <ColdChain /> : null}
      {v === "coverage" ? <Coverage /> : null}

      {vc ? (
        <VaccinateDialog key={vc.id} c={vc} initial={vax?.keys} onClose={() => setVax(null)} />
      ) : null}
      {reg ? (
        <RegisterDialog
          onClose={() => setReg(false)}
          onDone={(id) => {
            setReg(false);
            setOpen(id);
            if (v !== "clinic" && v !== "clients") go("clinic");
          }}
        />
      ) : null}
      {tc ? <TraceDialog key={tc.id} c={tc} onClose={() => setTrace(null)} /> : null}
      <RefillDialog open={refill} onClose={() => setRefill(false)} />
    </>
  );
}

/* ─── Figures across the top: each opens its view ───────────────────────────────────────────────────── */

interface TileDef {
  id: string;
  label: string;
  value: string;
  note: string;
  flag?: { tone: "caution" | "ok"; word: string } | null;
}
function Tiles({
  label,
  tiles,
  on,
  onPick,
}: {
  label: string;
  tiles: TileDef[];
  on?: string;
  onPick?: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="divide-tk-line grid grid-cols-2 gap-y-2 @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:grid-cols-none @3xl:divide-x"
    >
      {tiles.map((t) => {
        const inner = (
          <>
            <span className="text-cap text-tk-ink-3">{t.label}</span>
            <span className="flex flex-wrap items-center gap-2">
              <RollNumber value={t.value} className="text-head text-tk-ink font-semibold" />
              {t.flag ? <Flag tone={t.flag.tone}>{t.flag.word}</Flag> : null}
            </span>
            <span className="text-cap text-tk-ink-3">{t.note}</span>
          </>
        );
        return onPick ? (
          <button
            key={t.id}
            type="button"
            aria-pressed={on === t.id}
            onClick={() => onPick(t.id)}
            className={cx(
              "rounded-ctl ease-tk flex min-w-0 flex-col gap-1 px-3 py-1.5 text-left transition-colors duration-150 motion-reduce:transition-none",
              on === t.id ? "bg-tk-sunk" : "hover:bg-tk-hover",
              FOCUS,
            )}
          >
            {inner}
          </button>
        ) : (
          <div key={t.id} className="flex min-w-0 flex-col gap-1 px-3 py-1.5">
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/* ─── A client's row, with their card under it ──────────────────────────────────────────────────────── */

interface RowsProps {
  open: string | null;
  toggle: (id: string) => void;
  onVax: (id: string, keys?: string[]) => void;
}

function ClientRow({
  c,
  open,
  toggle,
  onVax,
  middle,
  track,
  action,
  extra,
}: RowsProps & {
  c: Client;
  middle: ReactNode;
  track?: ReactNode;
  action?: ReactNode;
  extra?: ReactNode;
}) {
  const { mut, say } = usePharm();
  const on = open === c.id;
  const cardId = `epi-card-${c.id}`;
  return (
    <li
      className={cx(
        "ease-tk transition-colors duration-150 motion-reduce:transition-none",
        on && "bg-tk-sunk/40",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 @4xl:grid @4xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto_minmax(7rem,auto)]">
        <button
          type="button"
          aria-expanded={on}
          aria-controls={cardId}
          onClick={() => toggle(c.id)}
          className={cx(
            "rounded-ctl -mx-1 flex min-w-0 flex-1 basis-56 items-center gap-2 px-1 py-0.5 text-left @4xl:basis-auto",
            "hover:bg-tk-hover",
            FOCUS,
          )}
        >
          <ChevronDownIcon
            {...ICON}
            className={cx(
              "text-tk-ink-3 ease-tk size-4 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
              on ? "rotate-0" : "-rotate-90",
            )}
          />
          <Who name={c.name} id={c.no} more={c.dob ? `${c.kind} · ${ageOf(c.dob)}` : c.kind} />
        </button>
        <div className="flex min-w-0 basis-full flex-col gap-1 pl-6 @4xl:basis-auto @4xl:pl-0">
          {middle}
        </div>
        {track ? (
          <div className="min-w-0 pl-6 @4xl:pl-0">{track}</div>
        ) : (
          <span className="hidden @4xl:block" />
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">{action}</div>
      </div>
      {on ? (
        <div
          id={cardId}
          className="border-tk-line animate-tk-in border-t px-3 pt-3 pb-4 motion-reduce:animate-none @3xl:pl-9"
        >
          <ChildCard
            c={c}
            onGive={(keys) => onVax(c.id, keys)}
            onCheckIn={
              c.due === "done"
                ? undefined
                : () => {
                    mut((d) => {
                      d.clients.find((z) => z.id === c.id)!.checkedIn = NOW.time;
                      const k = d.clients.find((z) => z.id === c.id)!;
                      if (k.due !== "today") k.due = "today";
                    });
                    say(`${c.name} checked in at ${NOW.time}.`);
                  }
            }
            extra={extra}
          />
        </div>
      ) : null}
    </li>
  );
}

function DueLine({ c }: { c: Client }) {
  const now = dueNow(c);
  const given = givenToday(c);
  if (c.due === "done")
    return (
      <span className="text-ui text-tk-ink">
        Given today: {given.length ? given.map((x) => doseLabel(x.dose)).join(" · ") : "recorded"}
      </span>
    );
  if (!now.length)
    return <span className="text-ui text-tk-ink-3">Nothing due on the card today</span>;
  const since = missedSince(c);
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-ui text-tk-ink">{now.map((x) => doseLabel(x.dose)).join(" · ")}</span>
      {since ? <OverdueTag since={since} /> : null}
    </span>
  );
}

/* ─── Today's session ───────────────────────────────────────────────────────────────────────────────── */

type SessionFilter = "all" | "waiting" | "in" | "done";

function Session({ open, toggle, onVax, onReg }: RowsProps & { onReg: () => void }) {
  const { s, mut, say } = usePharm();
  const [q, setQ] = useState("");
  const [f, setF] = useState<SessionFilter>("all");
  const all = s.clients
    .filter(onToday)
    .sort(
      (a, b) =>
        STAGE_ORDER[stageOf(a)] - STAGE_ORDER[stageOf(b)] ||
        (a.checkedIn ?? "99").localeCompare(b.checkedIn ?? "99"),
    );
  const by = (x: SessionFilter) =>
    all.filter((c) => (x === "all" ? true : x === "done" ? c.due === "done" : stageOf(c) === x));
  const term = q.trim().toLowerCase();
  const list = by(f).filter(
    (c) => !term || `${c.name} ${c.no} ${c.carer ?? ""}`.toLowerCase().includes(term),
  );
  const done = by("done").length;
  const firstIn = all.find((c) => stageOf(c) === "in");

  return (
    <Panel
      title="Today's session"
      count={all.length}
      aside={`${fmtDate(TODAY, true)} · Immunisation clinic`}
      actions={
        <>
          <SearchBox
            label="Find a client or EPI number"
            placeholder="Find a client or EPI number"
            value={q}
            onChange={setQ}
            className="w-56 max-w-full"
          />
          <Button size="s" tone="primary" onClick={onReg}>
            Register a client
          </Button>
        </>
      }
    >
      <div className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-3 py-2">
        <StatusTabs
          label="Show"
          value={f}
          onChange={setF}
          tabs={[
            { value: "all", label: "Everyone", count: all.length },
            { value: "waiting", label: "Not checked in", count: by("waiting").length },
            { value: "in", label: "Checked in", count: by("in").length },
            { value: "done", label: "Vaccinated", count: done },
          ]}
        />
        <span className="flex min-w-40 flex-1 items-center gap-2 @3xl:ml-auto @3xl:max-w-72">
          <span className="flex-1">
            <Meter value={done} max={all.length} label={`${done} of ${all.length} vaccinated`} />
          </span>
          <span className={cx("text-cap text-tk-ink-2 shrink-0", NUM)}>
            {done} of {all.length} vaccinated
          </span>
        </span>
      </div>
      {list.length ? (
        <ul
          aria-label="Today's session"
          className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
        >
          {list.map((c) => {
            const st = stageOf(c);
            return (
              <ClientRow
                key={c.id}
                c={c}
                open={open}
                toggle={toggle}
                onVax={onVax}
                middle={<DueLine c={c} />}
                track={<StageTrack c={c} />}
                action={
                  st === "waiting" ? (
                    <Button
                      size="s"
                      onClick={() => {
                        mut((d) => {
                          d.clients.find((z) => z.id === c.id)!.checkedIn = NOW.time;
                        });
                        say(`${c.name} checked in at ${NOW.time}.`);
                      }}
                    >
                      Check in
                    </Button>
                  ) : st === "in" ? (
                    <Button
                      size="s"
                      tone={c.id === firstIn?.id ? "primary" : "secondary"}
                      onClick={() => onVax(c.id)}
                    >
                      Vaccinate
                    </Button>
                  ) : st === "booked" ? (
                    <Tag state="done">Done</Tag>
                  ) : (
                    <Tag state="done">Card complete</Tag>
                  )
                }
              />
            );
          })}
        </ul>
      ) : (
        <Quiet>
          {term ? <>Nobody on today&rsquo;s session matches &ldquo;{q}&rdquo;.</> : "Nobody here."}
        </Quiet>
      )}
    </Panel>
  );
}

/* ─── The register ──────────────────────────────────────────────────────────────────────────────────── */

type KindFilter = "all" | Client["kind"];

function statusOf(c: Client) {
  if (c.due === "done") return <Tag state="done">Vaccinated today</Tag>;
  if (c.due === "today") return <Tag state="doing">On today&rsquo;s session</Tag>;
  if (c.due === "defaulter") {
    const since = missedSince(c);
    return since ? <OverdueTag since={since} /> : <Tag state="todo">To trace</Tag>;
  }
  return <Tag state="todo">{c.note}</Tag>;
}

function Register({ open, toggle, onVax, onReg }: RowsProps & { onReg: () => void }) {
  const { s } = usePharm();
  const [q, setQ] = useState("");
  const [k, setK] = useState<KindFilter>("all");
  const term = q.trim().toLowerCase();
  const of = (x: KindFilter) => s.clients.filter((c) => x === "all" || c.kind === x);
  const list = of(k)
    .filter(
      (c) =>
        !term ||
        `${c.name} ${c.no} ${c.carer ?? ""} ${c.village ?? ""}`.toLowerCase().includes(term),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  return (
    <Panel
      title="Register"
      count={s.clients.length}
      aside="Every client with a card at this clinic"
      actions={
        <>
          <SearchBox
            label="Find by name, number, carer or village"
            placeholder="Name, number, carer or village"
            value={q}
            onChange={setQ}
            className="w-56 max-w-full"
          />
          <Button size="s" tone="primary" onClick={onReg}>
            Register a client
          </Button>
        </>
      }
    >
      <div className="border-tk-line border-b px-3 py-2">
        <StatusTabs
          label="Who"
          value={k}
          onChange={setK}
          tabs={[
            { value: "all", label: "Everyone", count: of("all").length },
            { value: "Child", label: "Children", count: of("Child").length },
            { value: "Girl", label: "Girls", count: of("Girl").length },
            { value: "Woman", label: "Women", count: of("Woman").length },
          ]}
        />
      </div>
      {list.length ? (
        <ul
          aria-label="Register"
          className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
        >
          {list.map((c) => {
            const now = dueNow(c);
            const next = (c.visits ?? []).find(
              (v) => v.doses.some((d) => !d.given) && v.due > TODAY,
            );
            return (
              <ClientRow
                key={c.id}
                c={c}
                open={open}
                toggle={toggle}
                onVax={onVax}
                middle={
                  <span className="text-cap text-tk-ink-2 flex flex-wrap gap-x-2">
                    <span>
                      {now.length
                        ? `Due now: ${now.map((x) => doseLabel(x.dose)).join(" · ")}`
                        : c.nextVisit
                          ? `Next visit ${fmtDate(c.nextVisit, true)}`
                          : next
                            ? `Next on the card: ${fmtDate(next.due, true)}`
                            : "No visit left on the card"}
                    </span>
                    {c.village ? <span className="text-tk-ink-3">· {c.village}</span> : null}
                  </span>
                }
                action={statusOf(c)}
              />
            );
          })}
        </ul>
      ) : (
        <Quiet>{term ? <>Nobody matches &ldquo;{q}&rdquo;.</> : "Nobody registered."}</Quiet>
      )}
    </Panel>
  );
}

/* ─── Defaulter tracing ─────────────────────────────────────────────────────────────────────────────── */

function Defaulters({
  open,
  toggle,
  onVax,
  onTrace,
}: RowsProps & { onTrace: (id: string) => void }) {
  const { s, mut, say, go, me } = usePharm();
  const list = s.clients
    .filter((c) => c.due === "defaulter")
    .sort((a, b) => (missedSince(a) ?? "").localeCompare(missedSince(b) ?? ""));
  const remind = (c: Client) => {
    const who = c.kind === "Woman" ? c.name : (c.carer ?? c.name);
    mut((d) => {
      d.seq += 1;
      d.sms.unshift({
        id: `s${d.seq}`,
        pt: "p3",
        rule: "Immunisation visit missed",
        status: "scheduled",
        who: `${who} · ${c.phone}`,
        note: `For ${c.name}, ${c.no}`,
      });
      const k = d.clients.find((z) => z.id === c.id)!;
      k.traced = [
        ...(k.traced ?? []),
        { at: stamp(), how: "SMS", outcome: "Reminder scheduled", by: me },
      ];
    });
    say(`A reminder to ${who} is in today's messages, under Reminders.`);
  };
  return (
    <Panel
      title="Defaulters to trace"
      count={list.length}
      aside="Missed a visit on their card; oldest first"
      actions={
        <Button
          size="s"
          tone="ghost"
          icon={<MessageSquareIcon {...ICON} className="size-3.5" />}
          onClick={() => go("reminders")}
        >
          Today&rsquo;s messages
        </Button>
      }
    >
      {list.length ? (
        <ul
          aria-label="Defaulters"
          className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
        >
          {list.map((c) => {
            const since = missedSince(c);
            const visit = (c.visits ?? []).find((v) => v.due === since);
            const last = c.traced?.at(-1);
            const sentToday = !!c.traced?.some(
              (t) => t.how === "SMS" && t.at.startsWith(stamp().split(",")[0]!),
            );
            const call = (
              <Button
                size="s"
                tone="ghost"
                icon={<PhoneIcon {...ICON} className="size-3.5" />}
                disabledReason={c.phone ? undefined : "No phone number on the card"}
                onClick={() => onTrace(c.id)}
              >
                Record a call
              </Button>
            );
            return (
              <ClientRow
                key={c.id}
                c={c}
                open={open}
                toggle={toggle}
                onVax={onVax}
                middle={
                  <>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-ui text-tk-ink">
                        {visit && since
                          ? `Missed visit ${visit.n}, ${fmtDate(since, true)}`
                          : c.note}
                      </span>
                      {since ? <OverdueTag since={since} /> : null}
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      {[c.kind === "Woman" ? null : c.carer, c.phone ?? "No phone", c.village]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="text-cap text-tk-ink-2">
                      {last
                        ? `Last tried ${last.at}: ${last.how}, ${last.outcome.toLowerCase()}`
                        : "Not traced yet"}
                    </span>
                  </>
                }
                action={
                  <>
                    <Button
                      size="s"
                      icon={<MessageSquareIcon {...ICON} className="size-3.5" />}
                      disabledReason={
                        !c.phone
                          ? "No phone number on the card"
                          : sentToday
                            ? "A reminder is already in today's messages"
                            : undefined
                      }
                      onClick={() => remind(c)}
                    >
                      Send a reminder
                    </Button>
                    {call}
                    <Button
                      size="s"
                      onClick={() => {
                        mut((d) => {
                          d.clients.find((z) => z.id === c.id)!.due = "today";
                        });
                        say(`${c.name} added to today's session.`);
                      }}
                    >
                      Add to today
                    </Button>
                  </>
                }
                extra={call}
              />
            );
          })}
        </ul>
      ) : (
        <Quiet>Nobody to trace. Every client is up to date with their card.</Quiet>
      )}
      <div className="border-tk-line border-t px-3 py-2">
        <Notice>
          Reminders go to today&rsquo;s messages and nothing is sent from this preview. When a
          client counts as a defaulter is a signed rule; here it is the seed&rsquo;s.
        </Notice>
      </div>
    </Panel>
  );
}

/* ─── Vaccine stock by antigen ──────────────────────────────────────────────────────────────────────── */

function Stock({ onRefill, onFridge }: { onRefill: () => void; onFridge: () => void }) {
  const { s, mut, say } = usePharm();
  const low = s.vaccines.filter((x) => x.atEpi < x.min);
  const vials = s.vials.filter((x) => !x.discarded && x.used < x.total);
  const vName = (id: string) => s.vaccines.find((x) => x.id === id)?.name ?? id;
  const ends = vials.filter(
    (x) => s.vaccines.find((y) => y.id === x.vaccine)?.openVial === "session",
  );
  const discard = (ids: string[]) =>
    mut((d) => {
      for (const x of d.vials) if (ids.includes(x.id)) x.discarded = true;
    });
  return (
    <>
      <Panel
        title="Vaccines at the clinic"
        count={s.vaccines.length}
        aside="In doses · levels are set in Set-up · demo figures"
        actions={
          <>
            <Button
              size="s"
              tone="ghost"
              icon={<ThermometerIcon {...ICON} className="size-3.5" />}
              onClick={onFridge}
            >
              The fridge
            </Button>
            <Button
              size="s"
              tone="primary"
              disabledReason={low.length ? undefined : "Every vaccine is above its minimum"}
              onClick={onRefill}
            >
              Refill from the cold room
            </Button>
          </>
        }
      >
        <DataTable
          label="Vaccine stock"
          rows={s.vaccines}
          rowKey={(r) => r.id}
          columns={[
            {
              key: "v",
              head: "Vaccine",
              primary: true,
              cell: (r) => (
                <span className="flex min-w-0 flex-col">
                  <span className="text-tk-ink font-medium">{r.name}</span>
                  <span className="text-cap text-tk-ink-3">{openWord(r)}</span>
                </span>
              ),
            },
            {
              key: "at",
              head: "At the clinic",
              align: "right",
              cell: (r) => (
                <span className="inline-flex w-28 flex-col items-end gap-1">
                  <span className={NUM}>{r.atEpi} doses</span>
                  <Meter value={r.atEpi} max={r.max} label={`${r.atEpi} of ${r.max} doses`} />
                  <span className={cx("text-micro text-tk-ink-3", NUM)}>
                    min {r.min} · max {r.max}
                  </span>
                </span>
              ),
            },
            {
              key: "b",
              head: "Use first",
              cell: (r) => {
                const bs = batchesOf(r);
                const b = bs[0];
                if (!b) return <span className="text-tk-ink-3">None at the clinic</span>;
                const d = b.expiry ? expiryDays(b.expiry) : null;
                return (
                  <span className="flex flex-col items-start gap-0.5">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Code>{b.no}</Code>
                      <span className={cx("text-cap text-tk-ink-2", NUM)}>
                        {b.expiry ? `exp ${fmtExpiry(b.expiry)}` : "Expiry not recorded"}
                      </span>
                    </span>
                    {d != null && d <= 31 ? (
                      <Flag tone={d < 0 ? "critical" : "caution"}>
                        {d < 0 ? "Expired" : `Expires in ${d} days`}
                      </Flag>
                    ) : bs.length > 1 ? (
                      <span className="text-cap text-tk-ink-3">
                        then{" "}
                        {bs
                          .slice(1)
                          .map((x) => x.no)
                          .join(", ")}
                      </span>
                    ) : null}
                  </span>
                );
              },
            },
            {
              key: "vial",
              head: "Per vial",
              align: "right",
              cell: (r) => <span className={NUM}>{r.dosesPerVial ?? "Not recorded"}</span>,
            },
            {
              key: "open",
              head: "Open vials",
              align: "right",
              cell: (r) => {
                const o = vials.filter((x) => x.vaccine === r.id);
                return o.length ? (
                  <span className={NUM}>
                    {o.length} · {o.reduce((n, x) => n + x.total - x.used, 0)} left
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None</span>
                );
              },
            },
            { key: "used", head: "Given today", align: "right", cell: (r) => r.usedToday },
            {
              key: "w",
              head: "Wasted this month",
              align: "right",
              cell: (r) => {
                const w = wastage(r, s);
                return (
                  <span className={NUM}>
                    {w.wasted} <span className="text-tk-ink-3">· {w.pct}%</span>
                  </span>
                );
              },
            },
            {
              key: "cold",
              head: "Cold room",
              align: "right",
              cell: (r) => (r.coldRoom ? `${r.coldRoom} doses` : "None usable"),
            },
            {
              key: "st",
              head: "Stock",
              cell: (r) =>
                r.atEpi < 1 ? (
                  <Flag tone="critical">None at the clinic</Flag>
                ) : r.atEpi < r.min ? (
                  <Flag tone="caution">Below minimum</Flag>
                ) : (
                  <Flag tone="ok">In range</Flag>
                ),
            },
          ]}
        />
      </Panel>

      <Panel
        title="Open vials now"
        count={vials.length}
        aside="A multi-dose vial opens with its first dose"
        actions={
          <Button
            size="s"
            disabledReason={
              ends.length ? undefined : "No open vial is discarded at the session's end"
            }
            onClick={() => {
              const n = ends.reduce((a, x) => a + x.total - x.used, 0);
              discard(ends.map((x) => x.id));
              say(
                `Session ended: ${plural(ends.length, "vial")} discarded, ${plural(n, "dose")} recorded as wasted.`,
              );
            }}
          >
            End the session
          </Button>
        }
      >
        {vials.length ? (
          <ul
            aria-label="Open vials"
            className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
          >
            {vials.map((x) => {
              const vac = s.vaccines.find((y) => y.id === x.vaccine);
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5">
                  <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
                    <span className="text-ui text-tk-ink font-medium">{vName(x.vaccine)}</span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      {x.batch ? <Code>{x.batch}</Code> : "Batch not recorded"} · opened {x.opened}
                    </span>
                  </span>
                  {vac ? <Label>{openWord(vac)}</Label> : null}
                  <span className="flex w-40 flex-col gap-1">
                    <Meter
                      value={x.used}
                      max={x.total}
                      label={`${x.used} of ${x.total} doses used`}
                    />
                    <span className={cx("text-cap text-tk-ink-2", NUM)}>
                      {x.used} of {x.total} doses used
                    </span>
                  </span>
                  <Button
                    size="s"
                    onClick={() => {
                      discard([x.id]);
                      say(`${plural(x.total - x.used, "leftover dose")} recorded as wasted.`);
                    }}
                  >
                    Discard {x.total - x.used} left
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Quiet>None open. A multi-dose vial opens when its first dose is recorded.</Quiet>
        )}
        <div className="border-tk-line border-t px-3 py-2">
          <Notice>
            Whether an open vial is kept between sessions, and for how long, is a signed rule; the
            marker here is the demo&rsquo;s.
          </Notice>
        </div>
      </Panel>
    </>
  );
}

/* ─── The month ─────────────────────────────────────────────────────────────────────────────────────── */

function Coverage() {
  const { s } = usePharm();
  const rows = monthCounts(s);
  const pace = Math.round((DAY_OF_MONTH / DAYS_IN_MONTH) * 100);
  const p1 = rows.find((r) => r.key === "Penta 1")!.given;
  const p3 = rows.find((r) => r.key === "Penta 3")!.given;
  const dropout = p1 ? Math.round(((p1 - p3) / p1) * 100) : 0;
  const w = s.vaccines.map((v) => wastage(v, s));
  const wasted = w.reduce((n, x) => n + x.wasted, 0);
  const used = w.reduce((n, x) => n + x.given + x.wasted, 0);
  const days = [...MONTH_DAYS, dosesToday(s)];
  const top = Math.max(1, ...days);
  const traced = s.clients.reduce((n, c) => n + (c.traced?.length ?? 0), 0);

  return (
    <>
      <Panel
        title="December so far"
        aside={`Day ${DAY_OF_MONTH} of ${DAYS_IN_MONTH} · demo figures`}
      >
        <div className="py-3">
          <Tiles
            label="The month at a glance"
            tiles={[
              {
                id: "d",
                label: "Doses given",
                value: days.reduce((a, b) => a + b, 0).toLocaleString("en-GB"),
                note: `${dosesToday(s)} today`,
              },
              {
                id: "p",
                label: "Penta 1 to Penta 3 drop-out",
                value: `${dropout}%`,
                note: `${p1} first doses, ${p3} third`,
              },
              {
                id: "w",
                label: "Doses wasted",
                value: `${used ? Math.round((wasted / used) * 100) : 0}%`,
                note: `${wasted} of ${used} doses used`,
              },
              {
                id: "t",
                label: "Tracing attempts",
                value: String(traced),
                note: "Calls and reminders on the cards",
              },
            ]}
          />
        </div>
      </Panel>

      <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Doses against the month's target" aside="One dose of each antigen" pad>
          <figure className="m-0 flex flex-col gap-2">
            <figcaption className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="bg-tk-ink-2 inline-block h-2 w-4 rounded-full" />
                Given this month
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="bg-tk-ink inline-block h-3 w-px" />
                Pace for day {DAY_OF_MONTH}: {pace}% of the target
              </span>
            </figcaption>
            <ul
              aria-label="Doses against the month's target"
              className="m-0 flex list-none flex-col gap-1.5 p-0"
            >
              {rows.map((r) => {
                const pct = Math.round((r.given / r.target) * 100);
                return (
                  <li
                    key={r.key}
                    className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 @lg:grid-cols-[4.5rem_minmax(0,1fr)_12.5rem]"
                  >
                    <span className="text-ui text-tk-ink">{r.key}</span>
                    <span aria-hidden className="bg-tk-sunk relative block h-2 rounded-full">
                      <span
                        className="bg-tk-ink-2 ease-tk absolute inset-y-0 left-0 rounded-full transition-[width] duration-400 motion-reduce:transition-none"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                      <span
                        className="bg-tk-ink absolute -inset-y-1 w-px"
                        style={{ left: `${pace}%` }}
                      />
                    </span>
                    <span
                      className={cx(
                        "text-cap text-tk-ink-2 col-start-2 @lg:col-start-auto @lg:text-right",
                        NUM,
                      )}
                    >
                      <span className="text-tk-ink font-medium">{r.given}</span> of {r.target} ·{" "}
                      {pct}%
                      {pct < pace ? <span className="text-tk-ink-3"> · behind pace</span> : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </figure>
        </Panel>

        <Panel title="Doses by clinic day" aside="December, every antigen" pad>
          <figure className="m-0 flex flex-col gap-2" aria-label="Doses by clinic day">
            <div className="flex h-36 items-end gap-1">
              {days.map((n, i) => {
                const day = i + 1;
                const today = day === DAY_OF_MONTH;
                return (
                  <div
                    key={day}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                  >
                    <span
                      className={cx(
                        "text-micro",
                        today ? "text-tk-ink font-medium" : "text-tk-ink-3",
                        NUM,
                      )}
                    >
                      {n || <span className="sr-only">No clinic</span>}
                    </span>
                    <span
                      aria-hidden
                      className={cx(
                        "ease-tk block w-full max-w-4 rounded-t-sm transition-[height] duration-400 motion-reduce:transition-none",
                        today ? "bg-tk-ink" : "bg-tk-ink-3",
                      )}
                      style={{ height: `${(n / top) * 75}%` }}
                    />
                    <span
                      className={cx(
                        "text-micro border-tk-line w-full border-t pt-1 text-center",
                        today ? "text-tk-ink font-medium" : "text-tk-ink-3",
                        NUM,
                      )}
                    >
                      {day}
                    </span>
                  </div>
                );
              })}
            </div>
            <figcaption className="text-cap text-tk-ink-3">
              Day {DAY_OF_MONTH} is today, so far. Days 5 and 6 were a weekend with no clinic. On
              the real desk these figures are counted from the register against the district&rsquo;s
              targets.
            </figcaption>
          </figure>
        </Panel>
      </div>
    </>
  );
}
