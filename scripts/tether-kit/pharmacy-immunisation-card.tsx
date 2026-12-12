/**
 * A client's immunisation card, opened under their row: the visits as a grid of antigens by visit (a list by visit on
 * a phone), a catch-up view of what can be given today, and what was given. Which doses fall at which visit comes
 * from the signed schedule; here it is read off the seed's card, and nothing is worked out from an age or a gap.
 */
import type { Client } from "./pharmacy-data";
import type { DoseRef, Stage } from "./pharmacy-immunisation-model";
import type { ReactNode } from "react";
import { Fragment, useState } from "react";
import {
  CalendarIcon,
  CheckIcon,
  Clock3Icon,
  HomeIcon,
  PhoneIcon,
  SyringeIcon,
  TriangleAlertIcon,
  UserIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  cx,
  FOCUS,
  HEALTH_FILL,
  ICON,
  Notice,
  NUM,
  StatusTabs,
  StatusTag,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { Details } from "./desk-frame";
import {
  ageOf,
  ANTIGENS,
  daysBetween,
  doseKey,
  doseLabel,
  dosesOf,
  doseState,
  dueNow,
  fmtDate,
  nextOnCard,
  STAGE_WORD,
  stageOf,
  TODAY,
} from "./pharmacy-immunisation-model";

/* ─── Small marks shared by the page ────────────────────────────────────────────────────────────────── */

/** How long a dose or visit has been overdue, as a patient state: amber, an icon and the words. */
export function OverdueTag({ since }: { since: string }) {
  const d = daysBetween(since, TODAY);
  return (
    <StatusTag tone="caution">
      Overdue {d} {d === 1 ? "day" : "days"}
    </StatusTag>
  );
}

/** Check-in, vaccinated, next visit: three neutral steps, each named, the current one ringed in the accent. */
export function StageTrack({ c }: { c: Client }) {
  const st = stageOf(c);
  const order: Stage[] = ["in", "given", "booked"];
  const at = st === "waiting" ? -1 : order.indexOf(st);
  const steps = [
    { k: "in", word: c.checkedIn ? `Checked in ${c.checkedIn}` : "Check-in" },
    { k: "given", word: "Vaccinated" },
    {
      k: "booked",
      word: c.nextVisit ? `Back ${fmtDate(c.nextVisit)}` : "Next visit",
    },
  ];
  return (
    <ol
      aria-label={`${c.name}: ${STAGE_WORD[st]}`}
      className="m-0 flex list-none flex-wrap items-center gap-1 p-0"
    >
      {steps.map((x, i) => {
        const done = i <= at;
        const now = i === at + 1;
        return (
          <li key={x.k} className="flex min-w-0 items-center gap-1">
            {i ? (
              <span
                aria-hidden
                className={cx("h-px w-2.5 shrink-0", done ? "bg-tk-ink-3" : "bg-tk-line-strong")}
              />
            ) : null}
            <span
              className={cx(
                "text-cap inline-flex h-5 items-center gap-1 whitespace-nowrap",
                NUM,
                done ? "text-tk-ink-2" : now ? "text-tk-ink font-medium" : "text-tk-ink-3",
              )}
            >
              {done ? (
                <CheckIcon {...ICON} className="size-3 shrink-0" />
              ) : (
                <span
                  aria-hidden
                  className={cx(
                    "size-2 shrink-0 rounded-full border",
                    now ? "border-tk-accent bg-tk-accent-tint" : "border-tk-line-strong",
                  )}
                />
              )}
              {x.word}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/* ─── One dose on the card ──────────────────────────────────────────────────────────────────────────── */

function DoseCell({
  x,
  picked,
  onToggle,
  compact,
}: {
  x: DoseRef;
  picked: boolean;
  onToggle: (key: string) => void;
  compact?: boolean;
}) {
  const label = doseLabel(x.dose);
  const can = x.state === "today" || x.state === "overdue";
  const word =
    x.state === "given"
      ? `Given ${fmtDate(x.dose.given!.on)}`
      : x.state === "today"
        ? "Due today"
        : x.state === "overdue"
          ? `Overdue since ${fmtDate(x.visit.due)}`
          : "Not yet due";
  const body = (
    <>
      <span className="flex items-center gap-1">
        {x.state === "given" ? (
          <CheckIcon {...ICON} className="size-3 shrink-0" />
        ) : x.state === "overdue" ? (
          <TriangleAlertIcon {...ICON} className="size-3 shrink-0" />
        ) : x.state === "today" ? (
          <Clock3Icon {...ICON} className="size-3 shrink-0" />
        ) : null}
        <span className="font-medium whitespace-nowrap">{label}</span>
        {picked ? (
          <span className="bg-tk-accent text-tk-surface rounded-mark ml-auto inline-flex size-4 items-center justify-center">
            <CheckIcon {...ICON} className="size-3" />
          </span>
        ) : null}
      </span>
      <span
        className={cx(
          "text-micro",
          x.state === "overdue" ? "" : x.state === "later" ? "text-tk-ink-3" : "text-tk-ink-2",
        )}
      >
        {word}
      </span>
    </>
  );
  const look = cx(
    "rounded-ctl text-cap flex flex-col gap-0.5 px-2 py-1 text-left",
    compact ? "min-w-28" : "w-full max-w-40",
    x.state === "given"
      ? "bg-tk-sunk text-tk-ink"
      : x.state === "overdue"
        ? HEALTH_FILL.caution
        : x.state === "today"
          ? "border-tk-line-strong text-tk-ink border"
          : "text-tk-ink-3",
    picked && "ring-tk-accent ring-[1.5px]",
  );
  return can ? (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={`${label}, ${word}. ${picked ? "Chosen to give today" : "Choose to give today"}`}
      onClick={() => onToggle(x.key)}
      className={cx(
        look,
        "ease-tk transition-[box-shadow,background-color] duration-150 motion-reduce:transition-none",
        x.state === "today" && "hover:bg-tk-hover",
        FOCUS,
      )}
    >
      {body}
    </button>
  ) : (
    <span className={look}>{body}</span>
  );
}

/* ─── The card ──────────────────────────────────────────────────────────────────────────────────────── */

type CardView = "schedule" | "catchup" | "history";

export function ChildCard({
  c,
  onGive,
  onCheckIn,
  extra,
}: {
  c: Client;
  /** Opens the vaccinate dialog with these doses chosen. */
  onGive: (keys: string[]) => void;
  onCheckIn?: () => void;
  /** One more action for the side column (the defaulter list's "Record a call"). */
  extra?: ReactNode;
}) {
  const now = dueNow(c);
  const [view, setView] = useState<CardView>(
    now.some((x) => x.state === "overdue") ? "catchup" : "schedule",
  );
  const [picked, setPicked] = useState<Set<string>>(() => new Set(now.map((x) => x.key)));
  const toggle = (k: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const all = dosesOf(c);
  const given = all.filter((x) => x.state === "given");
  const chosen = now.filter((x) => picked.has(x.key));
  const next = nextOnCard(c);
  const stage = stageOf(c);

  return (
    <div className="@container">
      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusTabs
              label={`${c.name}'s card`}
              value={view}
              onChange={setView}
              tabs={[
                { value: "schedule", label: "Schedule" },
                { value: "catchup", label: "Catch-up", count: now.length },
                { value: "history", label: "Given", count: given.length },
              ]}
            />
            <span className="text-cap text-tk-ink-3">
              Visits and doses from the signed schedule; demo card.
            </span>
          </div>
          <div key={view} className="animate-tk-swap motion-reduce:animate-none">
            {view === "schedule" ? (
              <ScheduleGrid c={c} picked={picked} onToggle={toggle} />
            ) : view === "catchup" ? (
              <CatchUp c={c} picked={picked} onToggle={toggle} />
            ) : (
              <History c={c} />
            )}
          </div>
        </div>

        <aside aria-label={`${c.name}: details`} className="flex min-w-0 flex-col gap-3">
          <Details
            label={`${c.name}: details`}
            items={[
              {
                icon: <CalendarIcon {...ICON} className="size-3.5" />,
                label: "Born",
                value: c.dob ? `${fmtDate(c.dob)} · ${ageOf(c.dob)}` : "Not recorded",
                none: !c.dob,
              },
              {
                icon: <UserIcon {...ICON} className="size-3.5" />,
                label: c.kind === "Woman" ? "Client" : "Carer",
                value: c.kind === "Woman" ? "Herself" : (c.carer ?? "Not recorded"),
                none: c.kind !== "Woman" && !c.carer,
              },
              {
                icon: <PhoneIcon {...ICON} className="size-3.5" />,
                label: "Phone",
                value: c.phone ?? "Not recorded",
                none: !c.phone,
              },
              {
                icon: <HomeIcon {...ICON} className="size-3.5" />,
                label: "Village",
                value: c.village ?? "Not recorded",
                none: !c.village,
              },
              {
                icon: <SyringeIcon {...ICON} className="size-3.5" />,
                label: "Next visit",
                value: c.nextVisit
                  ? `${fmtDate(c.nextVisit, true)}, given today`
                  : next
                    ? `${fmtDate(next.due, true)} on the card`
                    : "None left on the card",
                none: !c.nextVisit && !next,
              },
            ]}
          />
          <div className="flex flex-col gap-1.5">
            <Button
              tone="primary"
              block
              icon={<SyringeIcon {...ICON} className="size-3.5" />}
              disabledReason={
                stage === "given" || stage === "booked"
                  ? "Vaccinated at today's session"
                  : chosen.length
                    ? undefined
                    : now.length
                      ? "Choose a dose on the card"
                      : "Nothing is due today"
              }
              onClick={() => onGive(chosen.map((x) => x.key))}
            >
              {chosen.length
                ? `Vaccinate: ${chosen.length} ${chosen.length === 1 ? "dose" : "doses"}`
                : "Vaccinate"}
            </Button>
            {onCheckIn && stage === "waiting" ? (
              <Button block onClick={onCheckIn}>
                Check in to today&rsquo;s session
              </Button>
            ) : null}
            {extra}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ─── Schedule: antigens by visit ───────────────────────────────────────────────────────────────────── */

function visitWord(c: Client, n: number): ReactNode {
  const v = c.visits!.find((x) => x.n === n)!;
  const st = v.doses.map((d) => doseState(v, d));
  if (st.every((x) => x === "given")) return <Tag state="done">Done</Tag>;
  if (st.includes("overdue")) return <OverdueTag since={v.due} />;
  if (st.includes("today")) return <Tag state="live">Today</Tag>;
  const d = daysBetween(TODAY, v.due);
  return <span className={cx("text-cap text-tk-ink-3", NUM)}>In {d} days</span>;
}

function ScheduleGrid({
  c,
  picked,
  onToggle,
}: {
  c: Client;
  picked: ReadonlySet<string>;
  onToggle: (k: string) => void;
}) {
  const visits = c.visits ?? [];
  if (!visits.length)
    return (
      <p className="text-ui text-tk-ink-3 m-0">
        No visits on the card. On the real desk they come from the signed schedule and the date of
        birth.
      </p>
    );
  const refs = dosesOf(c);
  const rows = ANTIGENS.filter((a) => refs.some((x) => x.dose.antigen === a.key));
  return (
    <>
      {/* Wide: one row per antigen, one column per visit. */}
      <div className="hidden @3xl:block">
        <table
          aria-label={`${c.name}: doses by visit`}
          className="w-full table-fixed border-collapse"
        >
          <thead>
            <tr>
              <th scope="col" className="text-cap text-tk-ink-3 w-36 pb-2 text-left font-medium">
                Antigen
              </th>
              {visits.map((v) => (
                <th
                  key={v.n}
                  scope="col"
                  className="pb-2 pl-1.5 text-left align-bottom font-normal"
                >
                  <span className="flex flex-col gap-1">
                    <span className="text-cap text-tk-ink font-medium">Visit {v.n}</span>
                    <span className={cx("text-micro text-tk-ink-3", NUM)}>
                      {fmtDate(v.due, true)}
                    </span>
                    <span>{visitWord(c, v.n)}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.key} className="border-tk-line border-t">
                <th scope="row" className="text-ui text-tk-ink py-1.5 pr-2 text-left font-normal">
                  {a.name}
                </th>
                {visits.map((v) => {
                  const d = v.doses.find((x) => x.antigen === a.key);
                  const ref = d ? refs.find((x) => x.key === doseKey(v, d)) : undefined;
                  return (
                    <td key={v.n} className="py-1.5 pl-1.5 align-top">
                      {ref ? (
                        <DoseCell x={ref} picked={picked.has(ref.key)} onToggle={onToggle} />
                      ) : (
                        <span className="sr-only">No {a.name} dose at this visit</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Narrow: one row per visit, its doses wrapping under it. */}
      <ol
        aria-label={`${c.name}: visits`}
        className="divide-tk-line m-0 flex list-none flex-col divide-y p-0 @3xl:hidden"
      >
        {visits.map((v) => (
          <li key={v.n} className="flex flex-col gap-1.5 py-2">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-ui text-tk-ink font-medium">Visit {v.n}</span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>{fmtDate(v.due, true)}</span>
              {visitWord(c, v.n)}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {v.doses.map((d) => {
                const ref = refs.find((x) => x.key === doseKey(v, d))!;
                return (
                  <DoseCell
                    key={ref.key}
                    x={ref}
                    picked={picked.has(ref.key)}
                    onToggle={onToggle}
                    compact
                  />
                );
              })}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ─── Catch-up: what can be given today, and what is still to come ──────────────────────────────────── */

function CatchUp({
  c,
  picked,
  onToggle,
}: {
  c: Client;
  picked: ReadonlySet<string>;
  onToggle: (k: string) => void;
}) {
  const now = dueNow(c);
  const later = (c.visits ?? []).filter(
    (v) => daysBetween(TODAY, v.due) > 0 && v.doses.some((d) => !d.given),
  );
  return (
    <div className="flex flex-col gap-3">
      {now.length ? (
        <ul
          aria-label="Can be given today"
          className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0"
        >
          {now.map((x) => (
            <li key={x.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <span className="min-w-0 flex-1 basis-52">
                <Checkbox
                  label={doseLabel(x.dose)}
                  note={`Visit ${x.visit.n} · on the card for ${fmtDate(x.visit.due, true)}`}
                  checked={picked.has(x.key)}
                  onChange={() => onToggle(x.key)}
                />
              </span>
              {x.state === "overdue" ? (
                <OverdueTag since={x.visit.due} />
              ) : (
                <Tag state="todo">Due today</Tag>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ui text-tk-ink-3 m-0">Nothing is due or overdue on the card.</p>
      )}
      <Notice>
        Which overdue doses can be given together, and the gap before the next, come from the signed
        schedule. They are not shown or applied in this preview.
      </Notice>
      {later.length ? (
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-3 font-medium">Still to come</span>
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
            {later.map((v) => (
              <Fragment key={v.n}>
                <dt className={cx("text-cap text-tk-ink-2", NUM)}>
                  Visit {v.n} · {fmtDate(v.due)}
                </dt>
                <dd className="text-cap text-tk-ink m-0">
                  {v.doses
                    .filter((d) => !d.given)
                    .map(doseLabel)
                    .join(" · ")}
                </dd>
              </Fragment>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
}

/* ─── Given: the card's history ─────────────────────────────────────────────────────────────────────── */

function History({ c }: { c: Client }) {
  const given = dosesOf(c).filter((x) => x.dose.given);
  const days = [...new Set(given.map((x) => x.dose.given!.on))].sort().reverse();
  const events = [
    ...days.map((d) => {
      const on = given.filter((x) => x.dose.given!.on === d);
      const first = on[0]!.dose.given!;
      return {
        key: d,
        at: fmtDate(d).replace(/ \d{4}$/, ""),
        title: on.map((x) => doseLabel(x.dose)).join(" · "),
        detail: on.map((x) => `${doseLabel(x.dose)} batch ${x.dose.given!.batch}`).join(" · "),
        by: `${first.by} · ${first.site}${d === TODAY ? " · today" : ""}`,
      };
    }),
    ...(c.traced ?? []).map((t, i) => ({
      key: `t${i}`,
      at: t.at.replace(/^\w+ /, "").replace(/,.*/, ""),
      title: `${t.how}: ${t.outcome}`,
      by: t.by,
    })),
  ];
  return events.length ? (
    <Timeline label={`${c.name}: given and traced`} events={events} />
  ) : (
    <p className="text-ui text-tk-ink-3 m-0">
      Nothing given yet. This is the client&rsquo;s first visit.
    </p>
  );
}
