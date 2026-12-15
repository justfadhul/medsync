/**
 * The TB treatment card and the patient's TB identity card: one record, two cards, four views. The fill desk
 * (registration once, dose marks as they come in, follow-ups, the outcome); the treatment card on screen, with the
 * regimen's phases as a timeline and every dose by day as a calendar per month; the identity card the patient
 * carries, landscape, front and back; and both printed in Tether's own layout, filled or blank.
 *
 * Why one card with two faces, not two cards: every field on the WHO identity card (Formulaire 4) is a field of the
 * treatment card (Formulaire 3), written at the same visits by the same person. One record fills both, and the two
 * can never disagree.
 *
 * The dose marks are the WHO card's (√ observed, X collected for several days with a line to the last day
 * supplied, Ø did not come). They are workflow marks, not the patient's state, so they are ink glyphs that differ
 * by shape and print in black and white: no red, amber or green. Nothing judges adherence, schedules a sputum test
 * or suggests a dose. The HIV fields are hidden until shown with a reason, logged. TB status itself is not gated
 * yet (an owner decision). Data and rules: `tb-treatment-data.ts`. Not yet CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { Reveal } from "./card-ui";
import type { DayMark, DayState, PhasePlan, TbForm, TbPatient } from "./tb-treatment-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  CalendarClockIcon,
  CalendarRangeIcon,
  CheckIcon,
  CircleSlash2Icon,
  FileTextIcon,
  HourglassIcon,
  IdCardIcon,
  MapPinIcon,
  MicroscopeIcon,
  PrinterIcon,
  ShieldIcon,
  UserRoundCheckIcon,
  XIcon,
} from "lucide-react";

import { Banner, Button, cx, EmptyState, ICON, Notice, NUM, Tag } from "@/components/tether-kit";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import { ageOn } from "./art-care-data";
import { CardForm, FillAside, SectionProgress } from "./card-form";
import { clean, fmtDate, str, validate, word } from "./card-model";
import {
  Attr,
  CardFaceFrame,
  clock,
  CodeChip,
  Corner,
  CutSlip,
  EntryDialog,
  Hidden,
  HideAgain,
  IdentityHeader,
  LandscapeCard,
  CardLine as Line,
  CardLines as Lines,
  NotRecorded,
  CardPanel as Panel,
  PAPER_STYLE,
  Revealed,
  RevealLog,
  SavedTimeline,
  SegControl as Segments,
  SheetHead,
  SheetSection,
  SheetValue,
  SignOff,
  useReveal,
  CardTabs as Views,
  WriteLine,
} from "./card-ui";
import {
  addDays,
  appointments,
  calendarMonths,
  dayState,
  DEMO_TODAY,
  doseCounts,
  doseDays,
  entryDate,
  fieldOf,
  FIELDS,
  formFields,
  FORMS,
  formSections,
  inOrder,
  MARKS,
  nextAppointment,
  outcomeOf,
  phaseOn,
  phasePlan,
  registration,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SAMPLE_PATIENT,
  smearWords,
  SOURCES,
  sputumRows,
  tbChecks,
  treatmentMonth,
  weekday,
  weights,
} from "./tb-treatment-data";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const TB_SRC_WORD: Record<string, string> = {
  emrEnrol: "HMIS TB 003 enrollment page (UgandaEMR)",
  emrFollow: "HMIS TB 003 follow-up section (UgandaEMR)",
  who2006: "WHO TB treatment and identity cards (2006)",
  ntlp2017: "NTLP manual (2017)",
  hmis096: "HMIS 096 unit TB register (2010)",
  who2013: "WHO definitions and reporting framework (2013)",
  msf: "MSF TB guideline, appendix 23",
};
const srcWord = (id: string) => TB_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);
const V = (e: Entry, k: string) => word(fieldOf(k), e.values);
const address = (p: TbPatient) =>
  `${p.address.village}, ${p.address.parish}, ${p.address.subCounty}, ${p.address.district}`;

/* ─── Reveal: the TB/HIV fields ─────────────────────────────────────────────────────────────────────── */

/** Why someone opens the TB/HIV fields. The real list is the CSO's to sign. */
export const TBHIV_REASONS = [
  { value: "seeing", label: "Seeing the patient at this visit" },
  { value: "register", label: "Filling the unit TB register" },
  { value: "referral", label: "Linking the patient to HIV care" },
] as const;

const TBHIV = "tbhiv";
const TBHIV_WORD = "TB/HIV activities";
const LOG_EMPTY =
  "The TB/HIV fields have not been shown. Each time they are shown or hidden again, it is written here.";

export function useTbHivReveal(by: string) {
  return useReveal({
    by,
    title: "Show the TB/HIV activities",
    verb: "Show them",
    subject: SAMPLE_PATIENT.name,
    reasons: TBHIV_REASONS,
  });
}

/** One entry in words: "Doses · X, 14 days · 28 Sep 2026". */
function entryWord(e: Entry) {
  const v = e.values;
  const form = formOf(e.form)?.title ?? "Entry";
  if (e.form === "doses") {
    const m = str(v, "mark");
    const on = fmtDate(entryDate(e));
    const what =
      m === "supply"
        ? `X ${on}, ${str(v, "days")} days`
        : m === "absent"
          ? `Ø ${on}, did not come`
          : str(v, "doseTo")
            ? `√ observed ${on} to ${fmtDate(str(v, "doseTo"))}`
            : `√ observed ${on}`;
    return `${form} · ${what}`;
  }
  return `${form} · ${fmtDate(entryDate(e))}`;
}

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what the TB clinic asks first: which phase, the doses observed, the latest sputum, next visit. */
export function TbPatientBar({
  patient,
  entries,
}: {
  patient: TbPatient;
  entries: readonly Entry[];
}) {
  const r = registration(entries);
  const p = phasePlan(entries);
  const counts = doseCounts(entries, DEMO_TODAY).all;
  const sputum = sputumRows(entries).at(-1);
  const next = nextAppointment(entries);
  const out = outcomeOf(entries);
  const phase = p ? phaseOn(p, DEMO_TODAY) : "";
  return (
    <IdentityHeader
      name={patient.name}
      facts={[
        patient.sex,
        `${ageOn(patient.born, DEMO_TODAY)} years · born ${fmtDate(patient.born)}`,
        <span key="id" className="font-tk-mono">
          {patient.id}
        </span>,
        {
          icon: <IdCardIcon {...ICON} className="size-3.5" />,
          text:
            r && str(r.values, "tbNo") ? (
              <span>
                Unit TB No. <span className="font-tk-mono">{str(r.values, "tbNo")}</span>
              </span>
            ) : (
              "No unit TB number yet"
            ),
        },
        { icon: <MapPinIcon {...ICON} className="size-3.5" />, text: address(patient) },
      ]}
      place={{ title: SAMPLE_FACILITY.healthUnit, note: `${SAMPLE_FACILITY.clinic} · TB card` }}
      badge={{ icon: <IdCardIcon {...ICON} className="size-3" />, label: "TB treatment card" }}
      trail={{
        label:
          "Registration, follow-ups and drug collections, oldest first: visits filled, collections as rings",
        points: inOrder(entries)
          .filter((e) => e.form !== "doses" || str(e.values, "mark") === "supply")
          .map((e) => ({
            date: entryDate(e),
            kind: e.form === "doses" ? ("other" as const) : ("visit" as const),
            label: e.form === "doses" ? "Drugs collected" : (formOf(e.form)?.title ?? "Entry"),
          })),
      }}
      tiles={[
        {
          icon: <HourglassIcon {...ICON} className="size-3.5" />,
          label: "Treatment phase",
          value: out
            ? "Treatment ended"
            : !p
              ? "Not started"
              : phase === "continuation"
                ? "Continuation"
                : phase === "intensive"
                  ? "Intensive"
                  : "Past the planned end",
          note: out
            ? `${V(out, "outcome")} · ${fmtDate(str(out.values, "outcomeDate"))}`
            : p
              ? `Month ${treatmentMonth(p.start, DEMO_TODAY)} · ${p.regimen || "no regimen written"}`
              : undefined,
        },
        {
          icon: <UserRoundCheckIcon {...ICON} className="size-3.5" />,
          label: "Days observed",
          value: p ? `${counts.observed} of ${counts.days}` : "No doses yet",
          note: p
            ? `${counts.home} at home · ${counts.absent} did not come · ${counts.none} no mark`
            : undefined,
        },
        {
          icon: <MicroscopeIcon {...ICON} className="size-3.5" />,
          label: "Latest sputum",
          value: sputum ? smearWords(sputum.smear, sputum.count) : "Not recorded",
          note: sputum ? `${sputum.month} · ${fmtDate(sputum.date)}` : undefined,
        },
        {
          icon: <CalendarClockIcon {...ICON} className="size-3.5" />,
          label: "Next appointment",
          value: next ? fmtDate(next.date) : "Not set",
          note: next ? `${weekday(next.date)} · given ${fmtDate(next.setOn)}` : undefined,
        },
      ]}
    />
  );
}

/* ─── The phases as a timeline ──────────────────────────────────────────────────────────────────────── */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthName = (ym: string, long = false) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const short = MONTHS[m - 1]!;
  return long
    ? `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}`
    : short;
};

/**
 * The course from start to planned end: the intensive phase, then the continuation phase, what has passed drawn
 * solid and what is ahead as an outline, today as a mark, and each sputum as a tick under its day. The planned
 * end comes from the regimen's name only. Sized in em so it prints.
 */
export function PhaseTimeline({ plan, entries }: { plan: PhasePlan; entries: readonly Entry[] }) {
  const end = plan.end || plan.plannedEnd || addDays(plan.start, 182);
  const total = Math.max(1, dayIndex(plan.start, end) + 1);
  const at = (iso: string) =>
    `${(Math.min(Math.max(dayIndex(plan.start, iso), 0), total) / total) * 100}%`;
  const switchDay = plan.contFrom || plan.plannedSwitch || end;
  const today = DEMO_TODAY > end ? end : DEMO_TODAY;
  const months = calendarMonths(plan, plan.start).filter((m) => `${m}-01` <= end);
  const sputum = sputumRows(entries);
  const segs = [
    {
      id: "intensive",
      title: "Intensive phase",
      from: plan.start,
      to: addDays(switchDay, -1),
      drugs: plan.rx?.intensive.drugs,
      months: plan.rx?.intensive.months,
    },
    {
      id: "continuation",
      title: "Continuation phase",
      from: switchDay,
      to: end,
      drugs: plan.rx?.continuation.drugs,
      months: plan.rx?.continuation.months,
    },
  ];
  return (
    <figure
      className="m-0 flex break-inside-avoid flex-col gap-[0.6em] [-webkit-print-color-adjust:exact] [print-color-adjust:exact]"
      aria-label="Treatment phases"
    >
      <div className="grid grid-cols-1 gap-x-[1.4em] gap-y-[0.4em] @md:grid-cols-2">
        {segs.map((s) => (
          <span key={s.id} className="flex min-w-0 flex-col">
            <span className="flex flex-wrap items-baseline gap-x-[0.5em]">
              <span className="font-semibold">{s.title}</span>
              {s.drugs ? <CodeChip>{s.drugs}</CodeChip> : null}
              {s.months ? (
                <span className="text-tk-ink-3 text-[0.85em]">
                  {s.months} {s.months === 1 ? "month" : "months"}
                </span>
              ) : null}
            </span>
            <span className={cx("text-tk-ink-2 text-[0.85em]", NUM)}>
              {fmtDate(s.from)} to {fmtDate(s.to)}
              {s.id === "continuation" && !plan.end ? ", planned" : ""}
              {s.id === "intensive" && !plan.contFrom ? ", planned" : ""}
            </span>
          </span>
        ))}
      </div>
      <div aria-hidden className="relative pt-[1.5em] pb-[2.2em]">
        <div className="relative flex h-[0.9em]">
          {segs.map((s) => {
            const w = ((dayIndex(s.from, s.to) + 1) / total) * 100;
            const passed = Math.min(
              Math.max((dayIndex(s.from, today) + 1) / (dayIndex(s.from, s.to) + 1), 0),
              1,
            );
            return (
              <span
                key={s.id}
                className={cx(
                  "border-tk-ink-2 relative overflow-hidden border",
                  s.id === "intensive" ? "rounded-l-full" : "-ml-px rounded-r-full",
                )}
                style={{ width: `${w}%` }}
              >
                <span
                  className={cx(
                    "absolute top-0 left-0 h-0 border-t-[0.9em]",
                    s.id === "intensive" ? "border-tk-ink-2" : "border-tk-ink-3",
                  )}
                  style={{ width: `${passed * 100}%` }}
                />
              </span>
            );
          })}
        </div>
        <span
          className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
          style={{ left: at(today) }}
        >
          <span className="text-tk-ink text-[0.75em] font-semibold">Today</span>
          <span className="border-tk-ink h-[1.9em] w-0 border-l-[0.15em]" />
        </span>
        {sputum.map((s) => (
          <span
            key={`${s.month}-${s.date}`}
            className={cx(
              "absolute top-[2.55em] flex flex-col",
              dayIndex(plan.start, s.date) / total < 0.03
                ? "items-start"
                : "-translate-x-1/2 items-center",
            )}
            style={{ left: at(s.date) }}
          >
            <span className="border-tk-ink h-[0.45em] w-0 border-l" />
            <span className={cx("text-[0.72em] font-semibold", NUM)}>
              {smearWords(s.smear, s.count).replace(" AFB/100 fields", "")}
            </span>
          </span>
        ))}
      </div>
      <div aria-hidden className="relative -mt-[1em] h-[1.2em]">
        {months.map((m) => (
          <span
            key={m}
            className="text-tk-ink-3 absolute text-[0.72em]"
            style={
              dayIndex(plan.start, `${m}-01`) / total > 0.94
                ? { right: 0 }
                : { left: at(`${m}-01`) }
            }
          >
            {monthName(m)}
          </span>
        ))}
      </div>
      <figcaption className="text-tk-ink-3 text-[0.75em]">
        Solid: days passed. Outline: planned, from the regimen’s name ({plan.regimen || "none"});
        the end date is not CSO-signed. Ticks under the bar: sputum results on their day.
      </figcaption>
      <span className="sr-only">
        {segs.map((s) => `${s.title} ${fmtDate(s.from)} to ${fmtDate(s.to)}.`).join(" ")} Today{" "}
        {fmtDate(DEMO_TODAY)}.{" "}
        {sputum
          .map((s) => `Sputum ${s.month} ${fmtDate(s.date)}: ${smearWords(s.smear, s.count)}.`)
          .join(" ")}
      </span>
    </figure>
  );
}

function dayIndex(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/* ─── The doses by day: one calendar per month ──────────────────────────────────────────────────────── */

const STATE_WORD: Record<DayState, string> = {
  observed: "Dose observed",
  collected: "Drugs collected",
  home: "Drugs at home, not observed",
  absent: "Did not come for drugs",
  none: "No mark",
};

/** The glyph of a mark. Shape alone tells them apart, so the calendar prints in black and white. */
function Glyph({ state, size = "1.35em" }: { state: DayState; size?: string }) {
  const icon = { ...ICON, strokeWidth: 2.25 };
  if (state === "observed")
    return (
      <span
        className="bg-tk-surface border-tk-ink inline-flex shrink-0 items-center justify-center rounded-full border"
        style={{ width: size, height: size }}
      >
        <CheckIcon {...icon} className="size-[72%]" strokeWidth={3} />
      </span>
    );
  if (state === "collected")
    return (
      <span
        className="bg-tk-surface inline-flex shrink-0 items-center justify-center"
        style={{ width: size, height: size }}
      >
        <XIcon {...icon} className="size-[90%]" strokeWidth={2.75} />
      </span>
    );
  if (state === "absent")
    return (
      <span
        className="bg-tk-surface inline-flex shrink-0 items-center justify-center rounded-full"
        style={{ width: size, height: size }}
      >
        <CircleSlash2Icon {...icon} className="size-full" strokeWidth={2.25} />
      </span>
    );
  if (state === "home")
    return (
      <span className="inline-flex shrink-0 items-center" style={{ width: size, height: size }}>
        <span className="border-tk-ink-2 h-0 w-full border-t-[0.14em]" />
      </span>
    );
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <span className="border-tk-ink-3 size-[0.24em] rounded-full border-[0.12em]" />
    </span>
  );
}

/** What each mark means, with its glyph: the calendar's key. */
export function DoseKey() {
  const items: [DayState, string][] = [
    ["observed", "√ dose taken, observed"],
    ["collected", "X drugs collected for several days"],
    ["home", "line: drugs at home, no observation recorded"],
    ["absent", "Ø did not come for drugs"],
    ["none", "no mark on a day of treatment"],
  ];
  return (
    <ul
      aria-label="Key to the marks"
      className="m-0 flex list-none flex-wrap gap-x-[1.1em] gap-y-[0.35em] p-0 text-[0.85em] [-webkit-print-color-adjust:exact] [print-color-adjust:exact]"
    >
      {items.map(([s, w]) => (
        <li key={s} className="text-tk-ink-2 inline-flex items-center gap-[0.4em]">
          <Glyph state={s} size="1.2em" />
          {w}
        </li>
      ))}
      <li className="text-tk-ink-2 inline-flex items-center gap-[0.4em] print:hidden">
        <span
          aria-hidden
          className="bg-tk-sunk border-tk-line inline-block h-[1.1em] w-[1.3em] border"
        />
        intensive phase
      </li>
    </ul>
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** One month as a calendar: Monday first, each day's mark drawn over the supply's line. */
function MonthGrid({
  ym,
  plan,
  days,
  focus,
}: {
  ym: string;
  plan: PhasePlan;
  days: Map<string, DayMark>;
  /** Days to ring as "this entry" (the draft on the fill desk). */
  focus?: ReadonlySet<string>;
}) {
  const first = `${ym}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: count }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const tally = { observed: 0, home: 0, absent: 0 };
  for (const d of cells) {
    if (!d || d > DEMO_TODAY || !phaseOn(plan, d)) continue;
    const s = dayState(days.get(d));
    if (s === "observed") tally.observed++;
    else if (s === "home" || s === "collected") tally.home++;
    else if (s === "absent") tally.absent++;
  }
  return (
    <figure className="m-0 flex min-w-0 break-inside-avoid flex-col gap-[0.35em]">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-[0.6em]">
        <span className="font-semibold">{monthName(ym, true)}</span>
        <span className={cx("text-tk-ink-3 text-[0.78em]", NUM)}>
          {first > DEMO_TODAY
            ? "Ahead"
            : `${tally.observed} √ · ${tally.home} at home${tally.absent ? ` · ${tally.absent} Ø` : ""}`}
        </span>
      </figcaption>
      <table className="w-full table-fixed border-collapse" aria-label={monthName(ym, true)}>
        <thead>
          <tr>
            {WEEK.map((w) => (
              <th
                key={w}
                scope="col"
                className="text-tk-ink-3 pb-[0.2em] text-center text-[0.68em] font-normal"
              >
                {w.slice(0, 1)}
                <span className="sr-only">{w.slice(1)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((wk, i) => (
            <tr key={i}>
              {wk.map((d, j) =>
                d ? (
                  <DayCell key={d} iso={d} plan={plan} mark={days.get(d)} focus={focus?.has(d)} />
                ) : (
                  <td key={`e${j}`} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function DayCell({
  iso,
  plan,
  mark,
  focus,
}: {
  iso: string;
  plan: PhasePlan;
  mark?: DayMark;
  focus?: boolean;
}) {
  const phase = phaseOn(plan, iso);
  const ahead = iso > DEMO_TODAY;
  const isToday = iso === DEMO_TODAY;
  const state = dayState(mark);
  /* Ahead, only the supply's line shows (drugs given that run on); no glyph is drawn for a day not yet come. */
  const shownState: DayState | null = ahead ? null : phase || state !== "none" ? state : null;
  const words = [
    fmtDate(iso),
    phase ? (phase === "intensive" ? "intensive phase" : "continuation phase") : "not on treatment",
    ahead ? (mark?.supplied ? "drugs supplied" : "ahead") : STATE_WORD[state],
    mark?.observed ? `by ${mark.observed.toLowerCase()}` : "",
    mark?.collected ? `${mark.collected} days` : "",
    mark?.note ?? "",
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <td className="p-0">
      <span
        title={words}
        className={cx(
          "flex h-[2.75em] flex-col items-stretch",
          phase === "intensive" && "bg-tk-sunk",
          isToday && "outline-tk-ink relative z-10 outline-2 -outline-offset-2",
          focus && !isToday && "outline-tk-accent-line relative z-10 outline-2 -outline-offset-2",
        )}
      >
        <span
          aria-hidden
          className={cx(
            "pt-[0.25em] text-center text-[0.6em] leading-none",
            NUM,
            isToday ? "text-tk-ink font-semibold" : "text-tk-ink-3",
            !phase && "opacity-60",
          )}
        >
          {Number(iso.slice(8))}
        </span>
        <span aria-hidden className="relative flex flex-1 items-center justify-center">
          {mark?.supplied ? (
            <span
              className={cx(
                "absolute top-1/2 -translate-y-1/2",
                ahead
                  ? "border-tk-ink-3 h-0 border-t border-dashed"
                  : "border-tk-ink-2 h-0 border-t-[0.14em]",
              )}
              style={{ left: mark.lineStart ? "50%" : 0, right: mark.lineEnd ? "50%" : 0 }}
            />
          ) : null}
          {shownState && shownState !== "home" ? (
            <span className="relative flex">
              <Glyph state={shownState} size="1.2em" />
            </span>
          ) : null}
        </span>
        <span className="sr-only">{words}</span>
      </span>
    </td>
  );
}

/**
 * Every month from the start to the planned end, one calendar each; or the empty card in words. `months` limits it
 * (the fill desk shows the draft's month), `focus` rings the draft's days.
 */
export function DoseCalendar({
  entries,
  months,
  focus,
  cols = "screen",
}: {
  entries: readonly Entry[];
  months?: readonly string[];
  focus?: ReadonlySet<string>;
  /** "screen" lets the container decide; "print" sets three across. */
  cols?: "screen" | "print";
}) {
  const plan = phasePlan(entries);
  if (!plan)
    return (
      <EmptyState
        icon={<CalendarRangeIcon {...ICON} className="size-4" />}
        title="No treatment start on this card yet"
        body="The day rows appear once the registration is saved with the date treatment started."
      />
    );
  const days = doseDays(entries);
  const list = months ?? calendarMonths(plan, DEMO_TODAY);
  return (
    <div
      className={cx(
        "grid gap-x-[1.4em] gap-y-[1.2em] [-webkit-print-color-adjust:exact] [print-color-adjust:exact]",
        cols === "print"
          ? "grid-cols-3"
          : "grid-cols-[repeat(auto-fill,minmax(min(100%,14.5em),1fr))]",
      )}
    >
      {list.map((m) => (
        <MonthGrid key={m} ym={m} plan={plan} days={days} focus={focus} />
      ))}
    </div>
  );
}

/** The days so far in each phase, counted: observed, at home, did not come, no mark. A count, never a judgement. */
export function PhaseCounts({ entries }: { entries: readonly Entry[] }) {
  const c = doseCounts(entries, DEMO_TODAY);
  const rows = [
    { id: "intensive", title: "Intensive phase", x: c.intensive },
    { id: "continuation", title: "Continuation phase", x: c.continuation },
  ].filter((r) => r.x.days);
  if (!rows.length)
    return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No days on treatment yet.</p>;
  const words = { observed: "Observed", home: "At home", absent: "Did not come", none: "No mark" };
  return (
    <ul
      aria-label="Days on treatment by phase, to today"
      className="divide-tk-line @container m-0 flex list-none flex-col divide-y p-0"
    >
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 px-3 py-2.5 @md:flex-row @md:items-center">
          <span className="flex min-w-0 flex-col @md:w-40 @md:shrink-0">
            <span className="text-ui text-tk-ink font-medium">{r.title}</span>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{r.x.days} days to today</span>
          </span>
          <dl className="m-0 grid flex-1 grid-cols-2 gap-x-4 gap-y-2 @sm:grid-cols-4">
            {(["observed", "home", "absent", "none"] as const).map((k) => (
              <div key={k} className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-cap text-tk-ink-3 inline-flex items-center gap-1">
                  <Glyph state={k} size="1em" />
                  {words[k]}
                </dt>
                <dd className={cx("text-body text-tk-ink m-0 font-semibold", NUM)}>{r.x[k]}</dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}

/* ─── Sputum and weight ─────────────────────────────────────────────────────────────────────────────── */

/** The WHO card's sputum rows with the weight on each, as a ruled table; blank, the four rows to write on. */
export function SputumTable({ entries, blank }: { entries: readonly Entry[]; blank: boolean }) {
  const rows = blank ? [] : sputumRows(entries);
  const ws = blank ? [] : weights(entries);
  const weightOn = (date: string) =>
    ws.filter((w) => w.on <= addDays(date, 7) && w.on >= addDays(date, -7)).at(-1)?.kg;
  const th = "text-tk-ink-3 px-[0.3em] py-[0.3em] text-left align-bottom font-normal";
  const blankRows = ["Before treatment", "2 or 3 months", "5 months", "End of treatment"];
  return (
    <table
      aria-label="Sputum and weight"
      className="w-full table-fixed border-collapse text-[0.86em]"
    >
      <thead>
        <tr className="border-tk-ink-2 border-b">
          <th scope="col" className={cx(th, "w-[30%]")}>
            Month
          </th>
          <th scope="col" className={th}>
            Date
          </th>
          <th scope="col" className={th}>
            Lab. No.
          </th>
          <th scope="col" className={th}>
            Result
          </th>
          <th scope="col" className={cx(th, "w-[16%]")}>
            Weight
          </th>
        </tr>
      </thead>
      <tbody>
        {blank
          ? blankRows.map((m) => (
              <tr key={m} className="border-tk-line h-[2.2em] border-b">
                <td className="text-tk-ink-2 px-[0.3em] align-middle">{m}</td>
                <td />
                <td />
                <td />
                <td />
              </tr>
            ))
          : rows.map((r) => (
              <tr key={`${r.month}-${r.date}`} className="border-tk-line border-b">
                <td className="px-[0.3em] py-[0.35em] align-top">{r.month}</td>
                <td className={cx("px-[0.3em] py-[0.35em] align-top", NUM)}>{fmtDate(r.date)}</td>
                <td className="font-tk-mono px-[0.3em] py-[0.35em] align-top text-[0.92em]">
                  {r.labNo || <NotRecorded />}
                </td>
                <td className={cx("px-[0.3em] py-[0.35em] align-top font-semibold", NUM)}>
                  {smearWords(r.smear, r.count)}
                </td>
                <td className={cx("px-[0.3em] py-[0.35em] align-top", NUM)}>
                  {weightOn(r.date) ? (
                    <>
                      {weightOn(r.date)}
                      <span className="text-tk-ink-3"> kg</span>
                    </>
                  ) : (
                    <NotRecorded words="Not weighed" />
                  )}
                </td>
              </tr>
            ))}
        {!blank && !rows.length ? (
          <tr>
            <td colSpan={5} className="text-tk-ink-3 px-[0.3em] py-[0.5em]">
              No sputum result on the card yet.
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}

/** Weight over time as plain figures with their dates: no line, no judgement. */
function WeightRow({ entries }: { entries: readonly Entry[] }) {
  const ws = weights(entries);
  if (!ws.length) return <NotRecorded words="Not weighed" />;
  return (
    <span className={cx("flex flex-wrap items-baseline gap-x-[0.9em] gap-y-[0.2em]", NUM)}>
      {ws.map((w, i) => (
        <span key={`${w.on}-${i}`} className="inline-flex items-baseline gap-[0.3em]">
          <span className="font-semibold">{w.kg}</span>
          <span className="text-tk-ink-3 text-[0.85em]">kg · {fmtDate(w.on)}</span>
        </span>
      ))}
    </span>
  );
}

/* ─── The treatment card on screen ──────────────────────────────────────────────────────────────────── */

const REG_KEYS = [
  "diseaseClass",
  "epSite",
  "severity",
  "patientType",
  "regimen",
  "tablets",
  "dotModel",
  "dotModelOther",
  "dotStart",
  "supporterName",
  "supporterType",
  "supporterAddress",
  "entryPoint",
  "districtTbNo",
  "riskGroup",
];
const HIV_KEYS = ["hivStatus", "hivTestDate", "cpt", "cptStart", "artStatus", "artStart", "artNo"];

/** One registration value in words, or its missing state. Tablets carry the dosing note. */
function RegValue({ k, v }: { k: string; v: Values }) {
  const f = fieldOf(k);
  if (k === "tablets")
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        {str(v, k) ? <span>{str(v, k)}</span> : <NotRecorded words="Not written" />}
        <Tag state="todo">Dosing not CSO-signed</Tag>
      </span>
    );
  return <SheetValue f={f} v={v} blank={false} />;
}

function Registration({
  entries,
  reveal,
  where,
}: {
  entries: readonly Entry[];
  reveal: Reveal;
  where: string;
}) {
  const r = registration(entries);
  if (!r) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No registration saved yet.</p>;
  const v = r.values;
  const shownKeys = REG_KEYS.filter((k) => {
    const f = fieldOf(k);
    return !f.show || f.show(v);
  });
  const hiv = HIV_KEYS.filter((k) => {
    const f = fieldOf(k);
    return (!f.show || f.show(v)) && str(v, k);
  });
  const open = reveal.isShown(TBHIV);
  return (
    <div className="@container flex flex-col gap-3 px-3 py-3">
      <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
        {shownKeys.map((k) => (
          <div key={k} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-cap text-tk-ink-3">{fieldOf(k).label}</dt>
            <dd className="text-tk-ink m-0 font-medium">
              <RegValue k={k} v={v} />
            </dd>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-0.5 @md:col-span-2">
          <dt className="text-cap text-tk-ink-3">Weight</dt>
          <dd className="text-tk-ink m-0">
            <WeightRow entries={entries} />
          </dd>
        </div>
      </dl>
      <div className="border-tk-line flex flex-col gap-2 border-t pt-3">
        <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-2">
          <ShieldIcon {...ICON} className="size-3.5" />
          {TBHIV_WORD}
        </span>
        {!open ? (
          <Hidden
            words="HIV status hidden"
            show="Show"
            onShow={() => reveal.ask(TBHIV, TBHIV_WORD, where)}
          />
        ) : (
          <Revealed>
            <span className="flex flex-col gap-2">
              <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
                {hiv.map((k) => (
                  <div key={k} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="text-cap text-tk-ink-3">{fieldOf(k).label}</dt>
                    <dd className="text-tk-ink m-0 font-medium">
                      <SheetValue f={fieldOf(k)} v={v} blank={false} />
                    </dd>
                  </div>
                ))}
              </dl>
              <span>
                <HideAgain onHide={() => reveal.hide(TBHIV, TBHIV_WORD, where)} />
              </span>
            </span>
          </Revealed>
        )}
      </div>
    </div>
  );
}

/** The follow-ups, newest first: the month, the phase, weight, sputum, next appointment, remarks. */
function FollowUps({ entries }: { entries: readonly Entry[] }) {
  const rows = inOrder(entries, "followup").reverse();
  if (!rows.length)
    return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No follow-up yet.</p>;
  return (
    <Lines label="Follow-ups">
      {rows.map((e) => {
        const v = e.values;
        return (
          <Line
            key={e.id}
            title={`${fmtDate(str(v, "fuDate"))} · ${V(e, "fuMonth")}`}
            note={[
              str(v, "weight") && `${str(v, "weight")} kg`,
              str(v, "sputumMonth") &&
                `Sputum ${str(v, "sputumMonth")}: ${smearWords(str(v, "smear"), str(v, "smearCount"))}`,
              str(v, "nextDate") && `Next ${fmtDate(str(v, "nextDate"))}`,
              str(v, "remarks"),
              `By ${e.savedBy}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            tags={str(v, "phase") ? <Tag state="done">{str(v, "phase")}</Tag> : null}
          />
        );
      })}
    </Lines>
  );
}

function OutcomePanel({ entries }: { entries: readonly Entry[] }) {
  const out = outcomeOf(entries);
  return (
    <Panel title="Treatment outcome" icon={<FileTextIcon {...ICON} className="size-4" />}>
      {out ? (
        <Lines label="Treatment outcome">
          <Line
            title={`${V(out, "outcome")} · ${fmtDate(str(out.values, "outcomeDate"))}`}
            note={[
              str(out.values, "transferHf") && `Transferred to ${str(out.values, "transferHf")}`,
              `Recorded by ${out.savedBy}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        </Lines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">
          On treatment: no outcome recorded. The clinician assigns one when treatment ends, by the
          WHO and NTLP definitions.
        </p>
      )}
    </Panel>
  );
}

/** The treatment card as the clinic reads it: the course, the days, then the record. */
export function TreatmentCard({
  entries,
  reveal,
  where,
}: {
  entries: readonly Entry[];
  reveal: Reveal;
  where: string;
}) {
  const plan = phasePlan(entries);
  if (!entries.length)
    return (
      <EmptyState
        icon={<IdCardIcon {...ICON} className="size-4" />}
        title="No entries on this card yet"
        body="Start with the registration on the New entry view: the phases and the day rows appear once treatment has a start date."
      />
    );
  return (
    <div className="@container flex flex-col gap-6">
      {plan ? (
        <Panel title="Course" icon={<HourglassIcon {...ICON} className="size-4" />} pad>
          <div className="text-ui text-tk-ink @container">
            <PhaseTimeline plan={plan} entries={entries} />
          </div>
        </Panel>
      ) : null}
      <Panel
        title="Doses by day"
        icon={<CalendarRangeIcon {...ICON} className="size-4" />}
        aside="Each supporter's tallies are brought in at the next collection"
        pad
      >
        <div className="text-ui text-tk-ink flex flex-col gap-4">
          <DoseKey />
          <DoseCalendar entries={entries} />
        </div>
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Days by phase" icon={<UserRoundCheckIcon {...ICON} className="size-4" />}>
            <PhaseCounts entries={entries} />
          </Panel>
          <Panel
            title="Sputum and weight"
            icon={<MicroscopeIcon {...ICON} className="size-4" />}
            pad
          >
            <div className="text-ui text-tk-ink">
              <SputumTable entries={entries} blank={false} />
            </div>
          </Panel>
          <Panel
            title="Follow-ups"
            count={inOrder(entries, "followup").length}
            icon={<CalendarClockIcon {...ICON} className="size-4" />}
          >
            <FollowUps entries={entries} />
          </Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Registration" icon={<IdCardIcon {...ICON} className="size-4" />}>
            <Registration entries={entries} reveal={reveal} where={where} />
          </Panel>
          <OutcomePanel entries={entries} />
          <RevealLog items={reveal.log} empty={LOG_EMPTY} />
        </div>
      </div>
    </div>
  );
}

/* ─── The identity card: the patient's own, landscape, two faces in em ──────────────────────────────── */

const phaseLine = (plan: PhasePlan | null, which: "intensive" | "continuation") => {
  const x = plan?.rx?.[which];
  return x ? `${x.drugs} · ${x.months} ${x.months === 1 ? "month" : "months"}` : "";
};

/** The front: who and the treatment on the left and middle, the next appointment on the right. */
export function IdentityFront({
  patient,
  entries,
  blank,
  paper,
}: {
  patient: TbPatient;
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const plan = blank ? null : phasePlan(entries);
  const next = blank ? null : nextAppointment(entries);
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  const chip = (k: string) =>
    str(v, k) ? <CodeChip>{V(r!, k).split(" · ")[0]}</CodeChip> : <NotRecorded />;
  return (
    <LandscapeCard
      paper={paper}
      kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic}`}
      title="TB identity card"
      emblem={<IdCardIcon {...ICON} className="size-[1.15em]" />}
      corner={
        <Corner label="Unit TB No." stamp>
          <span>{blank ? "__________" : str(v, "tbNo") || "Not given"}</span>
        </Corner>
      }
      columns={[
        <dl key="who" className="m-0 flex flex-col gap-[0.55em]">
          <div className="flex min-w-0 flex-col">
            <dt className="text-tk-ink-3 text-[0.78em]">Name</dt>
            <dd className="m-0 text-[1.15em] leading-snug font-semibold">{w(patient.name)}</dd>
          </div>
          <div className="grid grid-cols-2 gap-x-[1em]">
            <Attr label="Sex">{w(patient.sex)}</Attr>
            <Attr label="Age">
              {w(<span className={NUM}>{ageOn(patient.born, DEMO_TODAY)} years</span>)}
            </Attr>
          </div>
          <Attr label="Address">{w(`${patient.address.village}, ${patient.address.parish}`)}</Attr>
          <Attr label="Treatment supporter">
            {w(
              str(v, "supporterName") ? (
                <span>
                  {str(v, "supporterName")}
                  {str(v, "supporterType") ? (
                    <span className="text-tk-ink-3 font-normal">
                      {" "}
                      · {V(r!, "supporterType").toLowerCase()}
                    </span>
                  ) : null}
                </span>
              ) : (
                <NotRecorded words="None named" />
              ),
            )}
          </Attr>
        </dl>,
        <dl key="rx" className="m-0 flex flex-col gap-[0.55em]">
          <div className="grid grid-cols-2 gap-x-[1em]">
            <Attr label="Disease">{blank ? <WriteLine /> : chip("diseaseClass")}</Attr>
            <Attr label="Type of patient">{blank ? <WriteLine /> : chip("patientType")}</Attr>
          </div>
          <div className="grid grid-cols-2 gap-x-[1em]">
            <Attr label="Registered">
              {w(
                <span className={NUM}>
                  {str(v, "regDate") ? fmtDate(str(v, "regDate")) : "Not recorded"}
                </span>,
              )}
            </Attr>
            <Attr label="Treatment started">
              {w(
                <span className={NUM}>
                  {str(v, "startDate") ? fmtDate(str(v, "startDate")) : "Not recorded"}
                </span>,
              )}
            </Attr>
          </div>
          <Attr label="I. Intensive phase">
            {w(phaseLine(plan, "intensive") || <NotRecorded />)}
          </Attr>
          <Attr label="II. Continuation phase">
            {w(phaseLine(plan, "continuation") || <NotRecorded />)}
          </Attr>
          <Attr label="Drugs and dosage">
            {blank ? (
              <WriteLine />
            ) : str(v, "tablets") ? (
              str(v, "tablets")
            ) : (
              <NotRecorded words="Not written · dosing not CSO-signed" />
            )}
          </Attr>
        </dl>,
        <div
          key="next"
          className="bg-tk-sunk rounded-card flex flex-1 flex-col gap-[0.25em] px-[0.9em] py-[0.75em]"
        >
          <span className="text-tk-ink-3 text-[0.78em]">Next appointment</span>
          {blank ? (
            <span className="flex flex-col gap-[0.5em] pt-[0.3em]">
              <WriteLine />
              <span className="text-tk-ink-3 text-[0.72em]">Day and date</span>
            </span>
          ) : next ? (
            <>
              <span className="text-tk-ink-2 text-[0.95em] font-medium">{weekday(next.date)}</span>
              <span className={cx("text-[1.45em] leading-tight font-semibold", NUM)}>
                {fmtDate(next.date)}
              </span>
              <span className={cx("text-tk-ink-3 pt-[0.2em] text-[0.75em]", NUM)}>
                Given {fmtDate(next.setOn)}
              </span>
            </>
          ) : (
            <NotRecorded words="No appointment given yet" />
          )}
        </div>,
      ]}
      foot={[
        { label: "Health facility", value: blank ? undefined : SAMPLE_FACILITY.healthUnit },
        { label: "Signature" },
        {
          label: "Date of registration",
          value: str(v, "regDate") ? fmtDate(str(v, "regDate")) : undefined,
        },
      ]}
    />
  );
}

const BLANK_APPTS = 8;

/** The back: the sputum and weight table, and every appointment date given. */
export function IdentityBack({
  entries,
  blank,
  paper,
}: {
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const appts = blank ? [] : appointments(entries);
  const spare = Math.max(blank ? BLANK_APPTS : 2, BLANK_APPTS - appts.length);
  /* An even count keeps the two columns of dates level. */
  const lines = spare + ((appts.length + spare) % 2);
  return (
    <LandscapeCard
      paper={paper}
      kicker="Bring this card to every visit"
      title="Sputum, weight and appointments"
      columns={[
        <div key="back" className="flex min-w-0 flex-col gap-[0.9em]">
          <SputumTable entries={entries} blank={blank} />
          <div className="flex min-w-0 flex-col gap-[0.3em]">
            <span className="text-tk-ink-3 text-[0.78em]">Appointment dates</span>
            <ol className="m-0 grid list-none grid-cols-1 gap-x-[1.2em] p-0 text-[0.88em] @md:grid-cols-2">
              {appts.map((a) => (
                <li
                  key={`${a.setOn}-${a.date}`}
                  className={cx(
                    "border-tk-line flex flex-wrap justify-between gap-x-[0.6em] border-b py-[0.25em]",
                    NUM,
                  )}
                >
                  <span className="font-semibold">
                    <span className="text-tk-ink-2 font-normal">
                      {weekday(a.date).slice(0, 3)}{" "}
                    </span>
                    {fmtDate(a.date)}
                  </span>
                  <span className="text-tk-ink-3 text-[0.85em]">given {fmtDate(a.setOn)}</span>
                </li>
              ))}
              {Array.from({ length: lines }, (_, i) => (
                <li key={`b${i}`} aria-hidden className="border-tk-line h-[1.75em] border-b" />
              ))}
            </ol>
          </div>
        </div>,
      ]}
    />
  );
}

/** The identity card as the patient carries it: front and back. It holds no HIV field. */
export function IdentityCard({
  patient,
  entries,
}: {
  patient: TbPatient;
  entries: readonly Entry[];
}) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @6xl:grid-cols-2">
        <CardFaceFrame label="Front">
          <IdentityFront patient={patient} entries={entries} blank={false} />
        </CardFaceFrame>
        <CardFaceFrame label="Back">
          <IdentityBack entries={entries} blank={false} />
        </CardFaceFrame>
      </div>
    </div>
  );
}

/* ─── Printed: the treatment card on A4, and the identity card to cut and fold ──────────────────────── */

function SheetGroup({
  title,
  source,
  children,
}: {
  title: string;
  source: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-[0.6em] pt-[1.2em]">
      <h3 className="border-tk-line m-0 flex flex-wrap items-baseline justify-between gap-x-2 border-b pb-[0.3em]">
        <span className="text-tk-ink text-[1em] font-semibold">{title}</span>
        <span className="text-tk-ink-3 text-[0.75em] font-normal">{source}</span>
      </h3>
      {children}
    </section>
  );
}

/** Blank day rows to mark by hand, as the paper card has them: a month per row, days 1 to 31. */
function BlankDayRows({ phase, rows }: { phase: string; rows: number }) {
  return (
    <table
      aria-label={`${phase}: day rows`}
      className="w-full table-fixed border-collapse text-[0.68em]"
    >
      <thead>
        <tr>
          <th scope="col" className="text-tk-ink-3 w-[11%] py-[0.2em] text-left font-normal">
            Month
          </th>
          {Array.from({ length: 31 }, (_, i) => (
            <th
              key={i}
              scope="col"
              className={cx("text-tk-ink-3 py-[0.2em] text-center font-normal", NUM)}
            >
              {i + 1}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }, (_, r) => (
          <tr key={r} className="h-[2.1em]">
            <td className="border-tk-ink-3 border" />
            {Array.from({ length: 31 }, (_, i) => (
              <td key={i} className="border-tk-ink-3 border" />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const FOLLOW_COLS: readonly { head: string; cell: (e: Entry) => ReactNode }[] = [
  { head: "Date", cell: (e) => fmtDate(str(e.values, "fuDate")) },
  { head: "Month", cell: (e) => V(e, "fuMonth") },
  { head: "Phase", cell: (e) => V(e, "phase") || "Not recorded" },
  {
    head: "Weight",
    cell: (e) => (str(e.values, "weight") ? `${str(e.values, "weight")} kg` : "Not weighed"),
  },
  {
    head: "Next appointment",
    cell: (e) => (str(e.values, "nextDate") ? fmtDate(str(e.values, "nextDate")) : "Not given"),
  },
  { head: "Remarks", cell: (e) => str(e.values, "remarks") || "None" },
];

/**
 * The treatment card on A4: who; the registration; the course and every dose by day; sputum and weight; the
 * follow-ups; the outcome; who signs. Blank, it is the card marked by hand in downtime, with day rows. With `hide`,
 * the TB/HIV values are masked.
 */
export function TbPaper({
  patient,
  entries,
  blank,
  hide,
}: {
  patient: TbPatient;
  entries: readonly Entry[];
  blank: boolean;
  hide: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const plan = blank ? null : phasePlan(entries);
  const out = blank ? undefined : outcomeOf(entries);
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  const regSections = formSections("start").filter((s) => !["client", "baseline"].includes(s.id));
  const follow = blank ? [] : inOrder(entries, "followup");
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker="Ministry of Health Uganda · National TB and Leprosy Programme · facility recording tool"
        title="TB treatment card"
        number={blank ? "Unit TB No. ________" : `Unit TB No. ${str(v, "tbNo") || "not recorded"}`}
        ids={[
          { label: "Name", value: w(patient.name), strong: true },
          {
            label: "Sex · age",
            value: w(`${patient.sex} · ${ageOn(patient.born, DEMO_TODAY)} years`),
          },
          { label: "Hospital no.", value: w(<span className="font-tk-mono">{patient.id}</span>) },
          {
            label: "Health unit",
            value: `${SAMPLE_FACILITY.healthUnit}, ${SAMPLE_FACILITY.clinic}`,
          },
          { label: "Address", value: w(address(patient)) },
          { label: "Nearest health unit", value: w(patient.address.nearestUnit) },
          {
            label: "Date of registration",
            value: w(str(v, "regDate") ? fmtDate(str(v, "regDate")) : <NotRecorded />),
          },
          {
            label: "District TB No.",
            value: w(str(v, "districtTbNo") || <NotRecorded words="Not given yet" />),
          },
        ]}
      />
      {regSections.map((sec) => (
        <SheetSection key={sec.id} title={sec.title} source={srcWord(sec.src)}>
          {FIELDS.filter(
            (f) =>
              f.section === sec.id &&
              (blank || !r || !f.show || f.show(v)) &&
              f.key !== "districtTbNo",
          ).map((f) => (
            <Attr
              key={f.key}
              label={f.label}
              note={blank ? f.showWords : undefined}
              wide={(f.options?.length ?? 0) > 5 || f.kind === "multi"}
            >
              {!blank && !r ? (
                <NotRecorded words="No registration saved" />
              ) : f.key === "tablets" && !blank ? (
                str(v, "tablets") || <NotRecorded words="Not written · dosing not CSO-signed" />
              ) : (
                <SheetValue f={f} v={v} blank={blank} hide={hide} />
              )}
            </Attr>
          ))}
        </SheetSection>
      ))}

      <SheetGroup title="Doses by day" source={srcWord("who2006")}>
        <DoseKey />
        {blank ? (
          <div className="flex flex-col gap-[0.8em]">
            <span className="text-[0.85em] font-semibold">I. Intensive phase</span>
            <BlankDayRows phase="Intensive phase" rows={3} />
            <span className="text-[0.85em] font-semibold">II. Continuation phase</span>
            <BlankDayRows phase="Continuation phase" rows={10} />
          </div>
        ) : plan ? (
          <div className="flex flex-col gap-[1em]">
            <PhaseTimeline plan={plan} entries={entries} />
            <DoseCalendar entries={entries} cols="print" />
          </div>
        ) : (
          <NotRecorded words="No treatment start recorded" />
        )}
      </SheetGroup>

      <SheetGroup
        title="Sputum and weight"
        source={`${srcWord("who2006")} · ${srcWord("hmis096")}`}
      >
        <SputumTable entries={entries} blank={blank} />
      </SheetGroup>

      <SheetGroup title="Follow-ups" source={srcWord("emrFollow")}>
        <table aria-label="Follow-ups" className="w-full table-fixed border-collapse text-[0.82em]">
          <thead>
            <tr className="border-tk-ink-2 border-b">
              {FOLLOW_COLS.map((c) => (
                <th
                  key={c.head}
                  scope="col"
                  className="text-tk-ink-3 px-[0.3em] py-[0.3em] text-left align-bottom font-normal"
                >
                  {c.head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blank
              ? Array.from({ length: 8 }, (_, i) => (
                  <tr key={i} className="border-tk-line h-[2.4em] border-b">
                    {FOLLOW_COLS.map((c) => (
                      <td key={c.head} />
                    ))}
                  </tr>
                ))
              : follow.map((e) => (
                  <tr key={e.id} className="border-tk-line break-inside-avoid border-b">
                    {FOLLOW_COLS.map((c) => (
                      <td key={c.head} className={cx("px-[0.3em] py-[0.35em] align-top", NUM)}>
                        {c.cell(e)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </SheetGroup>

      <div className="break-inside-avoid">
        <SheetSection title="Treatment outcome" source={srcWord("emrFollow")}>
          <Attr label="Treatment outcome">
            {blank ? (
              <SheetValue f={fieldOf("outcome")} v={{}} blank />
            ) : out ? (
              <CodeChip>{V(out, "outcome")}</CodeChip>
            ) : (
              <NotRecorded words="On treatment: no outcome yet" />
            )}
          </Attr>
          <Attr label="Treatment outcome date">
            {blank ? (
              <WriteLine />
            ) : out ? (
              fmtDate(str(out.values, "outcomeDate"))
            ) : (
              <NotRecorded />
            )}
          </Attr>
        </SheetSection>

        <SignOff
          items={[
            { label: "Health worker", value: blank ? "" : (r?.savedBy ?? "") },
            { label: "Signature" },
            { label: "Date", value: blank ? "" : fmtDate(DEMO_TODAY) },
          ]}
          note={
            <>
              Layout is Tether’s own, not the Ministry’s paper layout (the current Ugandan card was
              not found). Marks as on the WHO card: √ observed, X collected with a line to the last
              day supplied, Ø did not come. Fields from:{" "}
              {SOURCES.filter((x) => x.status === "read" && x.id !== "msf")
                .map((x) => srcWord(x.id))
                .join(" · ")}
              .
            </>
          }
        />
      </div>
    </article>
  );
}

/** The identity card on A4: front and back at card size with cut and fold lines. Holds no HIV field. */
export function IdPaper({
  patient,
  entries,
  blank,
}: {
  patient: TbPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article style={PAPER_STYLE} className="text-tk-ink flex flex-col gap-[0.8em]">
      <CutSlip
        title="TB identity card"
        note="Cut along the dashed line and fold on the middle line: the front outside. Each face is 90 × 56 mm, the size of a bank card."
        faces={[
          <IdentityFront key="front" paper patient={patient} entries={entries} blank={blank} />,
          <IdentityBack key="back" paper entries={entries} blank={blank} />,
        ]}
      />
      <footer className="text-tk-ink-3 mt-[0.6em] w-full text-[0.7em]">
        Layout is Tether’s own: no copy of a Ugandan TB identity card was found; its fields follow
        the WHO identity card (2006, Formulaire 4).
      </footer>
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as TbForm | undefined;
  return (
    <>
      <SavedTimeline
        title="Saved entries"
        items={inOrder(entries)
          .reverse()
          .map((x) => ({
            id: x.id,
            title: entryWord(x),
            meta: `Saved ${x.savedAt} by ${x.savedBy}`,
            onOpen: () => setOpenId(x.id),
          }))}
        empty="No entries saved on this card yet."
        foot="A saved entry is never changed: a correction is a new entry. The TB/HIV answers stay hidden until shown with a reason."
      />
      <EntryDialog
        open={!!e}
        title={e ? entryWord(e) : "Entry"}
        description={e ? `${SAMPLE_PATIENT.name} · saved ${e.savedAt} by ${e.savedBy}` : ""}
        sections={form ? formSections(form) : []}
        fields={form ? formFields(form) : []}
        values={e?.values ?? {}}
        hide={!reveal.isShown(TBHIV)}
        onShow={() => reveal.ask(TBHIV, TBHIV_WORD, "Saved entry")}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

/* ─── The workbench page ────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "card" | "identity" | "print";
const STAFF = "Nalubega Prossy";

const startDraft = (form: TbForm): Values =>
  form === "start"
    ? { regDate: DEMO_TODAY, startDate: DEMO_TODAY }
    : form === "doses"
      ? { doseDate: DEMO_TODAY }
      : form === "followup"
        ? { fuDate: DEMO_TODAY }
        : { outcomeDate: DEMO_TODAY };
const DRAFTS = (): Record<TbForm, Values> => ({
  start: startDraft("start"),
  doses: { doseDate: DEMO_TODAY, mark: "observed", observedBy: "Health Worker" },
  followup: startDraft("followup"),
  outcome: startDraft("outcome"),
});

const INTRO: Record<TbForm, string> = {
  start:
    "The current Ugandan paper card was not found: the fields are UgandaEMR’s HMIS TB 003 enrollment page, with the WHO treatment card where it is silent (the extrapulmonary site, tablets per dose, the supporter’s address, month 0). The lines below list each section’s source.",
  doses:
    "The marks are the WHO treatment card’s (2006). The NTLP manual asks the treatment supporter to record each dose swallowed on the card; the SCHW brings the tallies in every two weeks in the intensive phase and monthly in the continuation phase.",
  followup:
    "UgandaEMR’s HMIS TB 003 follow-up section, with the WHO card’s sputum rows and weight. Tether does not say when a sputum or a visit is due.",
  outcome:
    "UgandaEMR’s outcome and transfer out fields. The definitions are WHO’s (2013) and the NTLP manual’s; the clinician assigns the outcome.",
};

/** The days a draft dose entry marks: its day, its range or its supply. */
function draftDays(v: Values): Set<string> {
  const from = str(v, "doseDate");
  const out = new Set<string>();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return out;
  const mark = str(v, "mark");
  const to =
    mark === "observed" && /^\d{4}-\d{2}-\d{2}$/.test(str(v, "doseTo")) ? str(v, "doseTo") : from;
  const n = mark === "supply" ? Math.min(Number(str(v, "days")) || 1, 62) : 0;
  const last = n ? addDays(from, n - 1) : to;
  for (let d = from; d <= last && out.size < 62; d = addDays(d, 1)) out.add(d);
  return out;
}

/** The draft's month on the card, with the draft's days ringed: what the entry will look like once saved. */
function DosePreview({ entries, draft }: { entries: readonly Entry[]; draft: Values }) {
  const days = draftDays(draft);
  const first = [...days][0];
  if (!first || !str(draft, "mark")) return null;
  const months = [...new Set([...days].map((d) => d.slice(0, 7)))].slice(0, 2);
  const withDraft: Entry[] = [
    ...entries,
    { id: "draft", savedAt: "", savedBy: "", form: "doses", values: draft },
  ];
  return (
    <Panel
      title="On the card"
      icon={<CalendarRangeIcon {...ICON} className="size-4" />}
      aside={`This entry ringed · ${MARKS.find((m) => m.value === str(draft, "mark"))?.label ?? ""}`}
      pad
    >
      <div className="text-ui text-tk-ink @container max-w-[34rem]">
        <DoseCalendar entries={withDraft} months={months} focus={days} />
      </div>
    </Panel>
  );
}

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: TbForm;
  values: Values;
  onChange: (v: Values) => void;
  tried: boolean;
  problems: readonly Problem[];
}) {
  return (
    <>
      {tried && problems.length ? (
        <Banner
          title={`${problems.length} ${problems.length === 1 ? "thing" : "things"} to fix before saving`}
        >
          <ul className="text-cap text-tk-ink-2 m-0 flex flex-col gap-0.5 pl-4">
            {problems.map((p) => (
              <li key={`${p.key}-${p.text}`}>
                {(fieldOf(p.key)?.label ?? p.key) + ": " + p.text}
                <span className="text-tk-ink-3">
                  {p.by === "source" ? " (required on the source)" : " (record check)"}
                </span>
              </li>
            ))}
          </ul>
        </Banner>
      ) : null}
      <CardForm
        today={DEMO_TODAY}
        sections={formSections(form)}
        fields={formFields(form)}
        values={values}
        onChange={onChange}
        problems={problems}
        showAll={tried}
        srcWord={srcWord}
        intro={INTRO[form]}
      />
    </>
  );
}

const SAVED_WORD: Record<TbForm, string> = {
  start: "Registration saved. The card's phases and day rows start from it.",
  doses: "Marks saved to the card.",
  followup: "Follow-up saved. Write the next date on his identity card.",
  outcome: "Outcome saved to the card.",
};

export function TbWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<TbForm>("doses");
  const [drafts, setDrafts] = useState<Record<TbForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [which, setWhich] = useState<"treatment" | "identity">("treatment");
  const [paper, setPaper] = useState<"blank" | "filled">("filled");
  const reveal = useTbHivReveal(STAFF);

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, tbChecks);
  const def = formOf(form)!;
  const fresh = () => {
    setDrafts((d) => ({ ...d, [form]: DRAFTS()[form] }));
    setTried(false);
    setFormKey((k) => k + 1);
  };
  const save = () => {
    if (problems.length) {
      setTried(true);
      return;
    }
    setEntries((x) => [
      ...x,
      { id: `${form}-${Date.now()}`, savedAt: clock(), savedBy: STAFF, form, values: tidy },
    ]);
    fresh();
    say(SAVED_WORD[form]);
  };

  const hide = paper === "filled" && !reveal.isShown(TBHIV);
  const name = which === "treatment" ? "TB treatment card" : "TB identity card";
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${name}`
      : `${name} · blank`;
  const sheet =
    which === "treatment" ? (
      <TbPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} hide={hide} />
    ) : (
      <IdPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    );

  return (
    <div className="flex flex-col gap-5">
      <TbPatientBar patient={SAMPLE_PATIENT} entries={entries} />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New entry" },
          { value: "card", label: "Treatment card", count: entries.length },
          { value: "identity", label: "Identity card" },
          { value: "print", label: "Print" },
        ]}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Segments<TbForm>
                label="Which form"
                value={form}
                onChange={(f) => {
                  setForm(f);
                  setTried(false);
                }}
                options={FORMS.map((f) => ({ value: f.id, label: f.title }))}
              />
              <span className="text-cap text-tk-ink-3 min-w-0 flex-1 basis-60">{def.note}</span>
            </div>
            <FillForm
              key={`${form}-${formKey}`}
              form={form}
              values={drafts[form]}
              onChange={(v) => setDrafts((d) => ({ ...d, [form]: v }))}
              tried={tried}
              problems={problems}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button tone="ghost" onClick={fresh}>
                Clear the form
              </Button>
            </div>
          </div>
          <FillAside
            progress={
              <SectionProgress
                sections={formSections(form)}
                fields={fields}
                values={tidy}
                problems={problems}
                save={{
                  label: form === "doses" ? "Save the marks" : `Save ${def.title.toLowerCase()}`,
                  onSave: save,
                }}
              />
            }
          >
            {form === "doses" ? <DosePreview entries={entries} draft={tidy} /> : null}
            <History entries={entries} reveal={reveal} />
            <RevealLog items={reveal.log} empty={LOG_EMPTY} />
          </FillAside>
        </div>
      ) : view === "card" ? (
        <TreatmentCard entries={entries} reveal={reveal} where="Treatment card" />
      ) : view === "identity" ? (
        <div className="flex flex-col gap-3">
          <IdentityCard patient={SAMPLE_PATIENT} entries={entries} />
          <Notice>
            His own card, after the WHO identity card (2006): no HIV field, no dose marks. The next
            date is written on it at every follow-up.
          </Notice>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"treatment" | "identity">
              label="Which card"
              value={which}
              onChange={setWhich}
              options={[
                { value: "treatment", label: "Treatment card" },
                { value: "identity", label: "Identity card" },
              ]}
            />
            <Segments<"blank" | "filled">
              label="Filled or blank"
              value={paper}
              onChange={setPaper}
              options={[
                { value: "filled", label: "His card" },
                { value: "blank", label: "Blank" },
              ]}
            />
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <Button
                tone="primary"
                icon={<PrinterIcon {...ICON} className="size-4" />}
                onClick={() => window.print()}
              >
                Print the card
              </Button>
            </span>
          </div>
          <Notice>
            {which === "treatment"
              ? hide
                ? "A4. The TB/HIV values are masked until shown with a reason on the Treatment card view; the print follows the screen."
                : "A4, the day rows as one calendar per month, in black and white."
              : "A4, one folded card per sheet. The identity card holds no HIV field, so it prints without a reveal."}
          </Notice>
          <PrintPreview paper="A4" head={head}>
            {sheet}
          </PrintPreview>
          <PrintCopy paper="A4" head={head}>
            {sheet}
          </PrintCopy>
        </div>
      )}
      {reveal.dialog}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** The treatment card over a fixed set of entries, with its own reveal and log. */
export function TbCardDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = useTbHivReveal("Library viewer");
  return (
    <>
      <TreatmentCard entries={entries} reveal={reveal} where="Library" />
      {reveal.dialog}
    </>
  );
}

/** Only the doses by day, with the key. */
export function TbCalendarDemo({ entries }: { entries: readonly Entry[] }) {
  const plan = phasePlan(entries);
  return (
    <div className="text-ui text-tk-ink @container flex flex-col gap-4">
      {plan ? <PhaseTimeline plan={plan} entries={entries} /> : null}
      <DoseKey />
      <DoseCalendar entries={entries} />
    </div>
  );
}

/** The identity card's two faces. */
export function TbIdentityDemo({ entries }: { entries: readonly Entry[] }) {
  return <IdentityCard patient={SAMPLE_PATIENT} entries={entries} />;
}

/** A printed card in its preview: the treatment card (TB/HIV masked) or the identity card, filled or blank. */
export function TbPaperDemo({ which, blank }: { which: "treatment" | "identity"; blank: boolean }) {
  const name = which === "treatment" ? "TB treatment card" : "TB identity card";
  return (
    <PrintPreview paper="A4" head={blank ? `${name} · blank` : `${SAMPLE_PATIENT.name} · ${name}`}>
      {which === "treatment" ? (
        <TbPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} hide />
      ) : (
        <IdPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      )}
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown; the doses form with its preview. */
export function TbFormDemo({ form, values }: { form: TbForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const tidy = clean(fields, v);
  const problems = validate(fields, tidy, DEMO_TODAY, tbChecks);
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
        <CardForm
          sections={formSections(form)}
          fields={fields}
          values={v}
          onChange={setV}
          problems={problems}
          showAll
          srcWord={srcWord}
          intro={INTRO[form]}
        />
        {form === "doses" ? <DosePreview entries={SAMPLE_ENTRIES} draft={tidy} /> : null}
      </div>
    </div>
  );
}
