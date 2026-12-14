/**
 * The ART appointment card, three ways: the fill desk (an appointment at each visit, a follow-up when one is
 * missed), her card as she carries it with every appointment as a timeline, and the card printed at card size,
 * blank or filled.
 *
 * Discreet by design. The DSD guide names the "client hand-held card or book" but no copy of the Ministry's card
 * was found, so how often the real card says HIV or ART could not be checked. This card says neither: its face
 * carries the hospital, her name and hospital number, the next day and date and what the visit is for, and each
 * past visit. What shows HIV care (type and mode of care, the service point and the medicine due, the clinic
 * file number) stays with the facility's appointment book and opens on screen only with a reason, logged.
 * Nothing judges a visit as kept or missed; the health worker records what happened. Layout is Tether's own.
 * Data and rules: `art-appointment-data.ts`. Not yet CSO-signed.
 */
import type { ApptForm } from "./art-appointment-data";
import type { ArtPatient } from "./art-care-data";
import type { Entry, Problem, Values } from "./card-model";
import type { Reveal } from "./card-ui";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  CalendarCheckIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  FileTextIcon,
  LinkIcon,
  PhoneIcon,
  PhoneOutgoingIcon,
  PrinterIcon,
} from "lucide-react";

import {
  Banner,
  Button,
  cx,
  EmptyState,
  ICON,
  Notice,
  NUM,
  Segments,
  Tag,
} from "@/components/tether-kit";
import { Line, Lines, Panel, Views } from "../desk-frame";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import {
  APPT_PATIENT_EXTRA,
  apptChecks,
  CARE_ENTRIES,
  careCardAgreement,
  currentAppointment,
  DEMO_TODAY,
  entryDate,
  fieldOf,
  formFields,
  FORMS,
  formSections,
  inOrder,
  SAMPLE_ENTRIES,
  SENSITIVE_KEYS,
  SOURCES,
  weekday,
} from "./art-appointment-data";
import { ageOn, SAMPLE_FACILITY, SAMPLE_PATIENT } from "./art-care-data";
import { CardForm, FillAside, SectionProgress } from "./card-form";
import { clean, fmtDate, list, str, validate, word } from "./card-model";
import {
  Attr,
  clock,
  CodeChip,
  Corner,
  Hidden,
  HideAgain,
  IdentityHeader,
  LandscapeCard,
  NotRecorded,
  RevealLog,
  useReveal,
  WriteLine,
} from "./card-ui";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const APPT_SRC_WORD: Record<string, string> = {
  dsd2020: "DSD implementation guide (MoH, 2020)",
  mb053: "HMIS 053 appointment book",
  acp007: "HMIS ACP 007 missed appointment form (UgandaEMR)",
  h122a: "HMIS 122a encounter page (UgandaEMR)",
  moh2010: "2010 HMIS manual (HMIS 081)",
  taso: "TASO DSD SOPs",
};
const srcWord = (id: string) => APPT_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);
const V = (e: Entry, k: string) => word(fieldOf(k), e.values);

/* ─── Reveal: the book's details that show HIV care ────────────────────────────────────────────────── */

/** Why someone opens the book's details. The real list is the CSO's to sign. */
export const BOOK_REASONS = [
  { value: "booking", label: "Giving or checking this appointment" },
  { value: "tracing", label: "Following up a missed appointment" },
  { value: "registers", label: "Checking the book against the register" },
] as const;

const LOG_EMPTY =
  "No care details have been shown. Each time they are shown or hidden again, it is written here.";

export function useBookReveal(by: string) {
  return useReveal({
    by,
    title: "Show the care details",
    verb: "Show the details",
    subject: SAMPLE_PATIENT.name,
    reasons: BOOK_REASONS,
  });
}

const entryWord = (e: Entry) => `${formOf(e.form)?.title ?? "Entry"} · ${fmtDate(entryDate(e))}`;
const dayDate = (iso: string) => (iso ? `${weekday(iso)} ${fmtDate(iso)}` : "");

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what the desk asks first: when she is next expected, when she was last seen. No HIV status. */
export function ApptPatientBar({
  patient,
  entries,
}: {
  patient: ArtPatient;
  entries: readonly Entry[];
}) {
  const now = currentAppointment(entries);
  const visits = inOrder(entries, "visit");
  const last = visits.at(-1);
  const missed = new Set(inOrder(entries, "missed").map((e) => str(e.values, "missedDate")));
  return (
    <IdentityHeader
      name={patient.name}
      facts={[
        patient.sex,
        `${ageOn(patient.born, DEMO_TODAY)} years · born ${fmtDate(patient.born)}`,
        <span key="id" className="font-tk-mono">
          {patient.id}
        </span>,
        `${patient.address.village}, ${patient.address.parish}, ${patient.address.district}`,
      ]}
      place={{ title: SAMPLE_FACILITY.healthUnit, note: "Appointment card" }}
      badge={{ icon: <CalendarDaysIcon {...ICON} className="size-3" />, label: "Appointment card" }}
      trail={{
        label:
          "Visits and follow-ups on this card, oldest first: visits filled, follow-ups as rings",
        points: inOrder(entries).map((e) => ({
          date: entryDate(e),
          kind: e.form === "missed" ? ("other" as const) : ("visit" as const),
          label: e.form === "missed" ? "Follow-up" : "Visit",
        })),
      }}
      tiles={[
        {
          icon: <CalendarClockIcon {...ICON} className="size-3.5" />,
          label: "Next appointment",
          value: now?.date ? fmtDate(now.date) : "Not set",
          note: now?.date ? [weekday(now.date), now.for].filter(Boolean).join(" · ") : undefined,
        },
        {
          icon: <CalendarCheckIcon {...ICON} className="size-3.5" />,
          label: "Last seen",
          value: last ? fmtDate(str(last.values, "visitDate")) : "No visit yet",
          note: `${visits.length} ${visits.length === 1 ? "visit" : "visits"} on this card`,
        },
        {
          icon: <PhoneOutgoingIcon {...ICON} className="size-3.5" />,
          label: "Missed, followed up",
          value: missed.size
            ? `${missed.size} ${missed.size === 1 ? "appointment" : "appointments"}`
            : "None",
          note: missed.size ? `${inOrder(entries, "missed").length} follow-ups` : undefined,
        },
        {
          icon: <PhoneIcon {...ICON} className="size-3.5" />,
          label: "Phone",
          value: <span className="font-tk-mono">{APPT_PATIENT_EXTRA.phone}</span>,
          note: "In the appointment book",
        },
      ]}
    />
  );
}

/* ─── The card she carries: two faces, sized in em so one face serves the screen and the paper ─────── */

const BLANK_ROWS = 6;

/** The front, landscape: who on the left, the next appointment as a day and a date on the right. */
export function CardFront({
  patient,
  entries,
  blank,
}: {
  patient: ArtPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  const now = blank ? null : currentAppointment(entries);
  const last = blank ? undefined : inOrder(entries, "visit").at(-1);
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  return (
    <LandscapeCard
      kicker={SAMPLE_FACILITY.healthUnit}
      title="Appointment card"
      emblem={<CalendarDaysIcon {...ICON} className="size-[1.15em]" />}
      corner={
        <Corner label="Hospital no." stamp>
          <span>{blank ? "______________" : patient.id}</span>
        </Corner>
      }
      columns={[
        <dl key="who" className="m-0 flex flex-col gap-[0.6em]">
          <div className="flex min-w-0 flex-col">
            <dt className="text-tk-ink-3 text-[0.78em]">Name</dt>
            <dd className="m-0 text-[1.15em] leading-snug font-semibold">{w(patient.name)}</dd>
          </div>
          <div className="grid grid-cols-2 gap-x-[1em]">
            <Attr label="Sex">{w(patient.sex)}</Attr>
            <Attr label="Date of birth">
              {w(<span className={NUM}>{fmtDate(patient.born)}</span>)}
            </Attr>
          </div>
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
              <WriteLine />
              <span className="text-tk-ink-3 text-[0.72em]">For</span>
            </span>
          ) : now?.date ? (
            <>
              <span className="text-tk-ink-2 text-[0.95em] font-medium">{weekday(now.date)}</span>
              <span className={cx("text-[1.55em] leading-tight font-semibold", NUM)}>
                {fmtDate(now.date)}
              </span>
              {now.for ? (
                <span className="pt-[0.2em]">
                  <CodeChip>{now.for}</CodeChip>
                </span>
              ) : null}
            </>
          ) : (
            <NotRecorded words="No appointment given yet" />
          )}
        </div>,
      ]}
      foot={[
        { label: "Given by", value: last ? str(last.values, "givenBy") || undefined : undefined },
        { label: "Signature" },
        { label: "Date given", value: now ? fmtDate(now.setOn) : undefined },
      ]}
    />
  );
}

/** The back, landscape: every visit on this card, oldest first as written by hand, then lines for the next. */
export function CardBack({ entries, blank }: { entries: readonly Entry[]; blank: boolean }) {
  const rows = blank ? [] : inOrder(entries, "visit");
  const spare = Math.max(blank ? BLANK_ROWS : 1, BLANK_ROWS - rows.length);
  const th = "text-tk-ink-3 py-[0.25em] pr-[0.5em] text-left font-normal";
  return (
    <LandscapeCard
      kicker={
        blank ? "Write the day and the date" : `Card issued ${fmtDate(APPT_PATIENT_EXTRA.issued)}`
      }
      title="Appointments"
      columns={[
        <table
          key="rows"
          aria-label="Appointments on the card"
          className="w-full table-fixed border-collapse"
        >
          <thead>
            <tr className="border-tk-ink-2 border-b text-[0.75em]">
              <th scope="col" className={cx(th, "w-[22%]")}>
                Date seen
              </th>
              <th scope="col" className={cx(th, "w-[30%]")}>
                Next appointment
              </th>
              <th scope="col" className={th}>
                For
              </th>
              <th scope="col" className={cx(th, "w-[12%]")}>
                Initials
              </th>
            </tr>
          </thead>
          <tbody className="text-[0.84em]">
            {rows.map((e) => (
              <tr
                key={e.id}
                className="border-tk-line hover:bg-tk-hover ease-tk break-inside-avoid border-b transition-colors duration-150 motion-reduce:transition-none"
              >
                <td className={cx("py-[0.3em] pr-[0.5em] align-top", NUM)}>
                  {fmtDate(str(e.values, "visitDate"))}
                </td>
                <td className={cx("py-[0.3em] pr-[0.5em] align-top font-semibold", NUM)}>
                  <span className="text-tk-ink-2 font-normal">
                    {weekday(str(e.values, "nextDate")).slice(0, 3)}{" "}
                  </span>
                  {fmtDate(str(e.values, "nextDate"))}
                </td>
                <td className="py-[0.3em] pr-[0.5em] align-top">
                  {V(e, "nextFor") || <NotRecorded words="Not given" />}
                </td>
                <td className="text-tk-ink-2 py-[0.3em] align-top">
                  {initials(str(e.values, "givenBy"))}
                </td>
              </tr>
            ))}
            {Array.from({ length: spare }, (_, i) => (
              <tr key={`b${i}`} aria-hidden className="border-tk-line h-[1.9em] border-b">
                <td />
                <td />
                <td />
                <td />
              </tr>
            ))}
          </tbody>
        </table>,
      ]}
    />
  );
}

/** "Mugisha Ronald" → "MR". The card is initialled by hand; this stands in for the initials. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** One face as a card-sized object on screen: white, a hairline, the card's corners. */
function CardFace({ label, children }: { label: string; children: ReactNode }) {
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-1.5">
      <figcaption className="text-cap text-tk-ink-3">{label}</figcaption>
      <div className="bg-tk-surface border-tk-line-strong rounded-card text-ui w-full max-w-[40rem] border px-4 py-3">
        {children}
      </div>
    </figure>
  );
}

/** Her card as she carries it: the front, and the back with each visit. */
export function ApptCard({ patient, entries }: { patient: ArtPatient; entries: readonly Entry[] }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @6xl:grid-cols-2">
        <CardFace label="Front">
          <CardFront patient={patient} entries={entries} blank={false} />
        </CardFace>
        <CardFace label="Back">
          <CardBack entries={entries} blank={false} />
        </CardFace>
      </div>
    </div>
  );
}

/* ─── Every appointment as a timeline, with the book's details behind a reveal ──────────────────────── */

const BOOK = "book";
const BOOK_WORD = "Type of care, mode of care, service point";

function Facts({ items }: { items: readonly (string | false | undefined)[] }) {
  const xs = items.filter(Boolean) as string[];
  if (!xs.length) return null;
  return (
    <span className={cx("text-cap text-tk-ink-2 flex flex-wrap gap-x-3 gap-y-0.5", NUM)}>
      {xs.map((x) => (
        <span key={x}>{x}</span>
      ))}
    </span>
  );
}

function Chips({ items }: { items: readonly string[] }) {
  return (
    <span className="text-cap flex flex-wrap gap-1">
      {items.map((x) => (
        <CodeChip key={x}>{x}</CodeChip>
      ))}
    </span>
  );
}

/** The book's details that show HIV care: hidden until shown with a reason. */
function BookDetails({ e, reveal, where }: { e: Entry; reveal: Reveal; where: string }) {
  const form = formOf(e.form)?.id ?? "visit";
  const here = SENSITIVE_KEYS.filter((k) => formFields(form).some((f) => f.key === k));
  const words = here
    .map((k) => V(e, k) && `${fieldOf(k).label}: ${V(e, k)}`)
    .filter(Boolean) as string[];
  if (!words.length) return null;
  if (!reveal.isShown(BOOK))
    return (
      <Hidden
        words="Care details hidden"
        show="Show"
        onShow={() => reveal.ask(BOOK, BOOK_WORD, where)}
      />
    );
  return (
    <span className="animate-tk-swap flex flex-wrap items-center gap-2 motion-reduce:animate-none">
      <Chips items={words} />
      <HideAgain onHide={() => reveal.hide(BOOK, BOOK_WORD, where)} />
    </span>
  );
}

function VisitItem({ e, reveal, where }: { e: Entry; reveal: Reveal; where: string }) {
  const v = e.values;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={cx("text-body text-tk-ink font-semibold", NUM)}>
        Next appointment {dayDate(str(v, "nextDate"))}
      </span>
      {str(v, "nextFor") ? <Chips items={[V(e, "nextFor")]} /> : null}
      <Facts
        items={[
          str(v, "apptDate")
            ? `Appointment date ${fmtDate(str(v, "apptDate"))}`
            : "First visit on this card",
          str(v, "days") && `Drugs for ${str(v, "days")} days`,
          str(v, "givenBy") && `Given by ${str(v, "givenBy")}`,
        ]}
      />
      <BookDetails e={e} reveal={reveal} where={where} />
    </div>
  );
}

function MissedItem({ e, reveal, where }: { e: Entry; reveal: Reveal; where: string }) {
  const v = e.values;
  const outcome = list(v, "outcome").map((x) =>
    x === "Other, specify" ? str(v, "outcomeOther") || "Other" : x,
  );
  const steps = list(v, "nextStep").map((x) =>
    x === "Try to followup patient again on"
      ? `Follow up again on ${fmtDate(str(v, "againDate"))}`
      : x === "Home visit on"
        ? `Home visit on ${fmtDate(str(v, "homeDate"))}`
        : x,
  );
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={cx("text-body text-tk-ink font-semibold", NUM)}>
        Missed appointment of {fmtDate(str(v, "missedDate"))}
      </span>
      <Chips items={[...list(v, "followType"), ...outcome]} />
      {str(v, "newDate") ? (
        <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
          Rescheduled to {dayDate(str(v, "newDate"))}
        </span>
      ) : null}
      <Facts
        items={[
          V(e, "missReason") &&
            `Reason: ${V(e, "missReason") === "Other reason" ? str(v, "missReasonOther") : V(e, "missReason")}`,
          ...steps,
          str(v, "followBy") && `By ${str(v, "followBy")}`,
        ]}
      />
      <BookDetails e={e} reveal={reveal} where={where} />
    </div>
  );
}

/** Every appointment and follow-up on the card, newest first; or the empty card in words. */
export function ApptTimeline({
  entries,
  reveal,
  where,
}: {
  entries: readonly Entry[];
  reveal: Reveal;
  where: string;
}) {
  if (!entries.length)
    return (
      <EmptyState
        icon={<CalendarClockIcon {...ICON} className="size-4" />}
        title="No appointments on this card yet"
        body="An appointment appears here when it is saved on the New entry view."
      />
    );
  const rows = inOrder(entries).reverse();
  return (
    <ol aria-label="Appointments, newest first" className="m-0 flex list-none flex-col p-0">
      {rows.map((e, i) => {
        const first = i === 0;
        const kind = e.form === "missed" ? "Follow-up" : "Visit";
        return (
          <li
            key={e.id}
            className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-3 @2xl:grid-cols-[7rem_0.75rem_minmax(0,1fr)]"
          >
            <span className="hidden flex-col items-end gap-0.5 pt-0.5 text-right @2xl:flex">
              <span className={cx("text-ui text-tk-ink font-medium", NUM)}>
                {fmtDate(entryDate(e))}
              </span>
              <span className="text-cap text-tk-ink-3">{kind}</span>
            </span>
            <span aria-hidden className="flex flex-col items-center">
              <span
                className={cx(
                  "bg-tk-surface mt-1.5 size-2.5 shrink-0 rounded-full border-2",
                  first ? "border-tk-accent" : "border-tk-line-strong",
                )}
              />
              {i < rows.length - 1 ? <span className="bg-tk-line w-px flex-1" /> : null}
            </span>
            <div className="flex min-w-0 flex-col gap-1 pb-5">
              <span className={cx("text-cap text-tk-ink-3 @2xl:hidden", NUM)}>
                {fmtDate(entryDate(e))} · {kind.toLowerCase()}
              </span>
              {e.form === "missed" ? (
                <MissedItem e={e} reveal={reveal} where={where} />
              ) : (
                <VisitItem e={e} reveal={reveal} where={where} />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ─── The link to the HIV care/ART card ─────────────────────────────────────────────────────────────── */

const AGREE_TAG = {
  same: <Tag state="done">Same date</Tag>,
  differs: <Tag state="doing">Dates differ</Tag>,
  none: <Tag state="todo">No care visit</Tag>,
} as const;

/** Each visit's next date beside the return date the clinic file holds for the same day. */
export function CareCardLink({ entries }: { entries: readonly Entry[] }) {
  const rows = careCardAgreement(entries, CARE_ENTRIES);
  return (
    <Panel
      title="Against the clinic file"
      count={rows.length}
      icon={<LinkIcon {...ICON} className="size-4" />}
    >
      {rows.length ? (
        <Lines label="Next dates against the clinic file">
          {[...rows].reverse().map((r) => (
            <Line
              key={r.entry.id}
              title={`Visit ${fmtDate(str(r.entry.values, "visitDate"))}`}
              note={`Card ${fmtDate(str(r.entry.values, "nextDate"))} · file ${r.careDate ? fmtDate(r.careDate) : "no visit that day"}`}
              tags={AGREE_TAG[r.state]}
            />
          ))}
        </Lines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No visit on this card yet.</p>
      )}
      <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
        The clinic file’s return date for the same visit, matched by date. A difference is shown,
        never corrected here.
      </p>
    </Panel>
  );
}

/* ─── The printed card ──────────────────────────────────────────────────────────────────────────────── */

/**
 * The card on A4: front and back at card size (150 mm wide, landscape) with a line to cut along and a line to fold on, so one
 * sheet makes one folded card. Blank, it is the card written by hand; filled, it carries her visits. It holds
 * nothing that shows HIV care, so it prints without a reveal.
 */
export function ApptPaper({
  patient,
  entries,
  blank,
}: {
  patient: ArtPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article className="text-tk-ink flex flex-col items-center gap-[0.8em]">
      <p className="text-tk-ink-3 m-0 w-full text-center text-[0.78em]">
        Cut along the outer line, fold on the dashed line: the front outside, the appointments
        inside.
      </p>
      <div className="border-tk-ink-2 rounded-card flex w-[150mm] max-w-full flex-col border">
        <section className="px-[1.1em] py-[0.9em]">
          <CardFront patient={patient} entries={entries} blank={blank} />
        </section>
        <p className="border-tk-ink-2 text-tk-ink-3 m-0 border-t border-dashed py-[0.2em] text-center text-[0.72em]">
          Fold here
        </p>
        <section className="px-[1.1em] py-[0.9em]">
          <CardBack entries={entries} blank={blank} />
        </section>
      </div>
      <footer className="text-tk-ink-3 mt-[0.6em] flex w-full flex-col gap-[0.2em] text-[0.7em]">
        <span>
          Layout is Tether’s own: no copy of the Ministry’s client hand-held card was found. Fields
          from:{" "}
          {SOURCES.filter(
            (s) => s.status === "read" && ["dsd2020", "mb053", "h122a"].includes(s.id),
          )
            .map((s) => srcWord(s.id))
            .join(" · ")}
          .
        </span>
      </footer>
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries }: { entries: readonly Entry[] }) {
  return (
    <Panel
      title="Saved entries"
      count={entries.length}
      icon={<FileTextIcon {...ICON} className="size-4" />}
    >
      {entries.length ? (
        <Lines label="Saved entries">
          {inOrder(entries)
            .reverse()
            .map((e) => (
              <Line key={e.id} title={entryWord(e)} note={`Saved ${e.savedAt} by ${e.savedBy}`} />
            ))}
        </Lines>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No entries saved on this card yet.</p>
      )}
      <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
        A saved entry is never changed: a correction is a new entry.
      </p>
    </Panel>
  );
}

/* ─── The workbench page ────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "card" | "print";
const STAFF = "Atim Florence";

const startDraft = (form: ApptForm, entries: readonly Entry[]): Values =>
  form === "visit"
    ? {
        visitDate: DEMO_TODAY,
        apptDate: currentAppointment(entries)?.date ?? "",
        givenBy: STAFF,
      }
    : { followDate: DEMO_TODAY, followBy: STAFF };

const INTRO: Record<ApptForm, string> = {
  visit:
    "No copy of the Ministry’s client hand-held card was found: the next appointment, its day and date and what it is for follow the DSD implementation guide; the book’s row is HMIS 053. The lines below list which source each section is from.",
  missed:
    "Missed appointment fields from HMIS ACP 007 and the HMIS 053 follow-up form, with their rules: a rescheduled date, a next follow-up or a home visit falls after this follow-up.",
};

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: ApptForm;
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

export function ApptWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<ApptForm>("visit");
  const [drafts, setDrafts] = useState<Record<ApptForm, Values>>(() => ({
    visit: startDraft("visit", SAMPLE_ENTRIES),
    missed: startDraft("missed", SAMPLE_ENTRIES),
  }));
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [paper, setPaper] = useState<"blank" | "filled">("filled");
  const reveal = useBookReveal(STAFF);

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, apptChecks);
  const def = formOf(form)!;
  const fresh = (after: readonly Entry[] = entries) => {
    setDrafts((d) => ({ ...d, [form]: startDraft(form, after) }));
    setTried(false);
    setFormKey((k) => k + 1);
  };
  const save = () => {
    if (problems.length) {
      setTried(true);
      window.scrollTo(0, 0);
      return;
    }
    const next = [
      ...entries,
      { id: `${form}-${Date.now()}`, savedAt: clock(), savedBy: STAFF, form, values: tidy },
    ];
    setEntries(next);
    fresh(next);
    say(
      form === "visit"
        ? `Appointment saved. Write ${dayDate(str(tidy, "nextDate"))} on her card.`
        : "Follow-up saved to the appointment book.",
    );
  };
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · appointment card`
      : "Appointment card · blank";

  return (
    <div className="flex flex-col gap-5">
      <ApptPatientBar patient={SAMPLE_PATIENT} entries={entries} />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New entry" },
          { value: "card", label: "Her card", count: entries.length },
          { value: "print", label: "Print" },
        ]}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Segments<ApptForm>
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
            <div className="border-tk-line flex flex-wrap items-center justify-end gap-2 border-t pt-4">
              <Button tone="ghost" onClick={() => fresh()}>
                Clear the form
              </Button>
              <Button tone="primary" onClick={save}>
                {form === "visit" ? "Save appointment" : "Save follow-up"}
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
              />
            }
          >
            <History entries={entries} />
            <RevealLog items={reveal.log} empty={LOG_EMPTY} />
          </FillAside>
        </div>
      ) : view === "card" ? (
        <div className="@container flex flex-col gap-6">
          <ApptCard patient={SAMPLE_PATIENT} entries={entries} />
          <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
            <Panel
              title="Every appointment"
              count={entries.length}
              icon={<CalendarClockIcon {...ICON} className="size-4" />}
              pad
            >
              <div className="@container">
                <ApptTimeline entries={entries} reveal={reveal} where="Her card" />
              </div>
            </Panel>
            <div className="flex min-w-0 flex-col gap-5">
              <CareCardLink entries={entries} />
              <RevealLog items={reveal.log} empty={LOG_EMPTY} />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"blank" | "filled">
              label="Which card"
              value={paper}
              onChange={setPaper}
              options={[
                { value: "filled", label: "Her card" },
                { value: "blank", label: "Blank card" },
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
            A4, one folded card per sheet. The card says neither HIV nor ART, so it prints without a
            reveal; the book’s details stay at the clinic.
          </Notice>
          <PrintPreview paper="A4" head={head}>
            <ApptPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
          </PrintPreview>
          <PrintCopy paper="A4" head={head}>
            <ApptPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
          </PrintCopy>
        </div>
      )}
      {reveal.dialog}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** Her card over a fixed set of entries. */
export function ApptCardDemo({ entries }: { entries: readonly Entry[] }) {
  return <ApptCard patient={SAMPLE_PATIENT} entries={entries} />;
}

/** The timeline over a fixed set of entries, with its own reveal and log. */
export function ApptTimelineDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = useBookReveal("Library viewer");
  return (
    <div className="@container flex flex-col gap-3">
      <ApptTimeline entries={entries} reveal={reveal} where="Library" />
      {reveal.log.length ? <RevealLog items={reveal.log} empty={LOG_EMPTY} /> : null}
      {reveal.dialog}
    </div>
  );
}

/** The printed card in its preview, blank or filled. */
export function ApptPaperDemo({ blank }: { blank: boolean }) {
  return (
    <PrintPreview
      paper="A4"
      head={blank ? "Appointment card · blank" : `${SAMPLE_PATIENT.name} · appointment card`}
    >
      <ApptPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown. */
export function ApptFormDemo({ form, values }: { form: ApptForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const problems = validate(fields, clean(fields, v), DEMO_TODAY, apptChecks);
  return (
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
  );
}
