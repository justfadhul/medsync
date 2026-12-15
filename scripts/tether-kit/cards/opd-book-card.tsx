/**
 * The patient exercise book, or OPD book: the general book a Ugandan outpatient carries, in which any clinician
 * writes a dated note. Four views. The fill desk (the book's cover once, a visit entry each time) with the entry
 * drawn as the next page while it is written; the book on screen, with a visit timeline beside the page it opens;
 * the page the patient holds, landscape, front and back; and both printed on A4 in Tether's own layout, filled or
 * as a blank continuation page.
 *
 * The book has no printed fields in real life: the fields are the HMIS outpatient register's words (HMIS 031,
 * HMIS 105) and the order of a clinical note (UCG 2023, structure only). A private entry (HIV, mental health) is
 * hidden on screen until opened with a reason, and every opening and closing is logged. Entries are append-only:
 * a change is a new entry, the old page stays. No diagnosis or medicine is suggested, no dose is shown, no vital
 * sign is judged and no visit is scheduled. Data and rules: `opd-book-data.ts`. Not yet CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { Reveal } from "./card-ui";
import type { OpdForm, OpdPatient } from "./opd-book-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  BanIcon,
  BookOpenIcon,
  CalendarClockIcon,
  HeartPulseIcon,
  IdCardIcon,
  MapPinIcon,
  NotebookPenIcon,
  PrinterIcon,
  StethoscopeIcon,
} from "lucide-react";

import { Banner, Button, cx, EmptyState, FOCUS, ICON, Notice, NUM } from "@/components/tether-kit";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import { ageOn } from "./art-care-data";
import { CardForm, FillAside, SectionProgress } from "./card-form";
import { clean, fmtDate, str, validate } from "./card-model";
import {
  Attr,
  CardFaceFrame,
  clock,
  Corner,
  CutSlip,
  EntryDialog,
  Hidden,
  HideAgain,
  IdentityHeader,
  LandscapeCard,
  MOTION,
  NotRecorded,
  OVERLINE,
  CardPanel as Panel,
  PAPER_STYLE,
  Revealed,
  RevealLog,
  SavedTimeline,
  SegControl as Segments,
  SheetHead,
  SignOff,
  SURFACE,
  TAG,
  useReveal,
  CardTabs as Views,
  WriteLine,
} from "./card-ui";
import {
  cover,
  DEMO_TODAY,
  entryDate,
  fieldOf,
  formFields,
  FORMS,
  formSections,
  inOrder,
  lines,
  nextReview,
  opdChecks,
  pageOf,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SAMPLE_PATIENT,
  signedBy,
  SOURCES,
  visits,
  weekday,
} from "./opd-book-data";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const OPD_SRC_WORD: Record<string, string> = {
  hmis031: "HMIS 031 outpatient register",
  hmis105: "HMIS 105 outpatient monthly report",
  ucg2023: "Uganda Clinical Guidelines 2023 (structure)",
  mohBook: "Tether's book page (no national guidance found)",
};
const srcWord = (id: string) => OPD_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);

/* ─── The private entries' reveal ───────────────────────────────────────────────────────────────────── */

/** Why someone opens a private entry. The real list is the CSO's to sign. */
export const PRIVATE_REASONS = [
  { value: "seeing", label: "Seeing her at this visit" },
  { value: "writing", label: "Writing today's entry" },
  { value: "checking", label: "Checking an entry against the register" },
  { value: "printing", label: "Printing pages she asked for" },
] as const;

/** Who is signed in on the demo's desk. */
const STAFF = "Dr Kizza Allan";
const PRINT_ID = "print-private";
const PRINT_WHAT = "every private entry, for printing";
const LOG_EMPTY = "No private entry has been opened. Each opening and closing is written here.";

export function usePrivateReveal(by: string) {
  return useReveal({
    by,
    title: "Open a private entry",
    verb: "Open the entry",
    subject: SAMPLE_PATIENT.name,
    reasons: PRIVATE_REASONS,
  });
}

const privateId = (e: Entry) => `private-${e.id}`;
const privateWhat = (entries: readonly Entry[], e: Entry) =>
  e.form === "cover"
    ? `${fmtDate(entryDate(e))} · cover · private conditions`
    : `${fmtDate(entryDate(e))} · page ${pageOf(entries, e.id)} · private entry`;
const privateKey = (e: Entry) => (e.form === "cover" ? "chronicPrivate" : "privateEntry");
const hasPrivate = (e: Entry) => !!str(e.values, privateKey(e)).trim();

/** One entry in words: "Visit entry · Hypertension · 12 Oct 2026". */
function entryWord(e: Entry) {
  const form = formOf(e.form)?.title ?? "Entry";
  const dx = e.form === "visit" ? str(e.values, "diagnosis").split("\n")[0] : "";
  return `${form} · ${dx ? `${dx} · ` : ""}${fmtDate(entryDate(e))}`;
}

/** The first clause of what was written: "Sulphur medicines" of "Sulphur medicines: a rash …". */
const firstClause = (s: string) => s.split(/[:.\n]/)[0]?.trim() ?? "";

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what any clinician opening the book asks first: allergies, conditions, last seen, review. */
export function OpdPatientBar({
  patient,
  entries,
}: {
  patient: OpdPatient;
  entries: readonly Entry[];
}) {
  const c = cover(entries);
  const cv: Values = c?.values ?? {};
  const last = visits(entries).at(-1);
  const next = nextReview(entries);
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
          text: c ? (
            <span>
              OPD no. <span className="font-tk-mono">{str(cv, "opdNo") || "not given"}</span>
            </span>
          ) : (
            "No cover written yet"
          ),
        },
        {
          icon: <MapPinIcon {...ICON} className="size-3.5" />,
          text: `${patient.address}, ${patient.district}`,
        },
      ]}
      place={{
        title: SAMPLE_FACILITY.healthUnit,
        note: `${SAMPLE_FACILITY.clinic} · patient's book`,
      }}
      badge={{ icon: <BookOpenIcon {...ICON} className="size-3" />, label: "OPD book" }}
      trail={{
        label: "Cover and visit entries, oldest first",
        points: inOrder(entries).map((e) => ({
          date: entryDate(e),
          kind: e.form === "visit" ? ("visit" as const) : ("other" as const),
          label: formOf(e.form)?.title ?? "Entry",
        })),
      }}
      tiles={[
        {
          icon: <BanIcon {...ICON} className="size-3.5" />,
          label: "Allergies as recorded",
          value: c ? firstClause(str(cv, "allergies")) || "Not recorded" : "Not recorded",
          note: c ? `Cover, ${fmtDate(entryDate(c))}` : undefined,
        },
        {
          icon: <HeartPulseIcon {...ICON} className="size-3.5" />,
          label: "Chronic conditions as recorded",
          value: c ? firstClause(str(cv, "chronic")) || "None recorded" : "Not recorded",
          note: c && hasPrivate(c) ? "Private conditions on the cover, hidden" : undefined,
        },
        {
          icon: <StethoscopeIcon {...ICON} className="size-3.5" />,
          label: "Last seen",
          value: last ? fmtDate(entryDate(last)) : "No visit yet",
          note: last ? signedBy(last.values) : undefined,
        },
        {
          icon: <CalendarClockIcon {...ICON} className="size-3.5" />,
          label: "Review date",
          value: next ? fmtDate(next.date) : "None given",
          note: next ? `${weekday(next.date)} · given ${fmtDate(next.setOn)}` : undefined,
        },
      ]}
    />
  );
}

/* ─── A private value: hidden until opened with a reason ────────────────────────────────────────────── */

function PrivateText({
  entries,
  e,
  reveal,
  where,
}: {
  entries: readonly Entry[];
  e: Entry;
  reveal: Reveal;
  where: string;
}) {
  const id = privateId(e);
  const what = privateWhat(entries, e);
  if (!reveal.isShown(id))
    return (
      <Hidden
        words="Private entry, hidden"
        show="Open with a reason"
        onShow={() => reveal.ask(id, what, where)}
      />
    );
  return (
    <span className="flex flex-col items-start gap-1">
      <Revealed>
        <WrittenLines text={str(e.values, privateKey(e))} />
      </Revealed>
      <HideAgain onHide={() => reveal.hide(id, what, where)} />
    </span>
  );
}

/** Text as written, one line each. */
function WrittenLines({ text, empty }: { text: string; empty?: string }) {
  const ls = lines(text);
  if (!ls.length) return <NotRecorded words={empty} />;
  return (
    <span className="flex flex-col gap-[0.15em]">
      {ls.map((l, i) => (
        <span key={`${l}-${i}`}>{l}</span>
      ))}
    </span>
  );
}

/* ─── A page of the book ────────────────────────────────────────────────────────────────────────────── */

/** "T 38.4 °C · P 102/min · RR 20/min · BP 118/76 mmHg · Wt 63.5 kg": only what was taken, in ink. */
function vitalsWord(v: Values) {
  return [
    str(v, "temp") && `T ${str(v, "temp")} °C`,
    str(v, "pulse") && `P ${str(v, "pulse")}/min`,
    str(v, "resp") && `RR ${str(v, "resp")}/min`,
    str(v, "sys") && str(v, "dia") && `BP ${str(v, "sys")}/${str(v, "dia")} mmHg`,
    str(v, "weight") && `Wt ${str(v, "weight")} kg`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** One ruled row of a page: the label in the margin column, what was written beside it. */
function PageRow({
  label,
  short,
  paper,
  children,
}: {
  label: string;
  /** The book's own shorthand, after the words: "C/O". */
  short?: string;
  paper?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "grid grid-cols-1 gap-x-4 gap-y-0.5 border-b py-[0.55em] @md:grid-cols-[9.5rem_minmax(0,1fr)]",
        paper ? "border-tk-line-strong" : "border-tk-line",
      )}
    >
      <dt className="text-tk-ink-3 text-[0.82em]">
        {label}
        {short ? <span className="font-tk-mono text-tk-ink-3"> · {short}</span> : null}
      </dt>
      <dd className="text-tk-ink m-0 min-w-0 font-medium">{children}</dd>
    </div>
  );
}

const VISIT_ROWS: readonly { key: string; label: string; short?: string }[] = [
  { key: "complaint", label: "Complaint", short: "C/O" },
  { key: "findings", label: "On examination", short: "O/E" },
  { key: "testsOrdered", label: "Tests ordered", short: "Inv" },
  { key: "results", label: "Results back" },
  { key: "diagnosis", label: "Diagnosis as written", short: "Dx" },
  { key: "treatment", label: "Treatment as written", short: "Rx" },
  { key: "plan", label: "Plan" },
  { key: "referredOut", label: "Referred to" },
];

/**
 * A visit entry as the next page of the book, in Tether's layout: the date at the top with the page number, the
 * vital signs on one line, then ruled rows (complaint, findings, tests, diagnosis, the private entry, treatment,
 * plan, review), and who wrote it at the foot. On `paper` it is black on white with hairlines; a private entry
 * prints only when `showPrivate` is set.
 */
export function BookPage({
  entries,
  e,
  reveal,
  paper,
  showPrivate,
  draft,
}: {
  entries: readonly Entry[];
  e: Entry;
  reveal?: Reveal;
  paper?: boolean;
  showPrivate?: boolean;
  draft?: boolean;
}) {
  const v = e.values;
  const on = entryDate(e);
  const page = draft ? visits(entries).length + 2 : pageOf(entries, e.id);
  const vit = vitalsWord(v);
  return (
    <article
      aria-label={`Page ${page}${on ? `, ${fmtDate(on)}` : ""}`}
      className={cx(
        "@container flex min-w-0 flex-col",
        paper ? "break-inside-avoid pt-[1.2em]" : cx(SURFACE, "px-4 py-3 sm:px-5"),
      )}
    >
      <header
        className={cx(
          "flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b pb-[0.5em]",
          paper ? "border-tk-ink" : "border-tk-line-strong",
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span className="text-tk-ink-3 text-[0.82em]">
            {on ? weekday(on) : "Date not written"}
            {str(v, "attendance") ? ` · ${str(v, "attendance")}` : ""}
          </span>
          <span className={cx("text-[1.35em] leading-tight font-semibold", NUM)}>
            {on ? fmtDate(on) : "No date"}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {draft ? <span className={TAG}>Being written</span> : null}
          {str(v, "referredIn") ? (
            <span className={TAG}>Referred in from {str(v, "referredIn")}</span>
          ) : null}
          <span className={cx(TAG, NUM)}>Page {page}</span>
        </span>
      </header>
      <dl className="m-0 flex flex-col text-[0.95em]">
        <PageRow label="Vital signs" paper={paper}>
          {vit ? <span className={NUM}>{vit}</span> : <NotRecorded words="Not taken" />}
        </PageRow>
        {VISIT_ROWS.map((r) =>
          str(v, r.key).trim() || r.key === "complaint" || r.key === "diagnosis" ? (
            <PageRow key={r.key} label={r.label} short={r.short} paper={paper}>
              <WrittenLines text={str(v, r.key)} />
            </PageRow>
          ) : null,
        )}
        {hasPrivate(e) ? (
          <PageRow label="Private entry" paper={paper}>
            {paper ? (
              showPrivate ? (
                <WrittenLines text={str(v, "privateEntry")} />
              ) : (
                <span className="text-tk-ink-2 font-normal">
                  A private entry is on this page in the clinic record; not printed.
                </span>
              )
            ) : reveal ? (
              <PrivateText entries={entries} e={e} reveal={reveal} where="Book page" />
            ) : (
              <Hidden words="Private entry, hidden" />
            )}
          </PageRow>
        ) : null}
        <PageRow label="Review date" short="TCA" paper={paper}>
          {str(v, "reviewDate") ? (
            <span className={NUM}>
              {weekday(str(v, "reviewDate"))} {fmtDate(str(v, "reviewDate"))}
            </span>
          ) : (
            <NotRecorded words="None given" />
          )}
        </PageRow>
      </dl>
      <footer className="text-tk-ink-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 pt-[0.6em] text-[0.85em]">
        <span>
          <span className="text-tk-ink font-semibold">{signedBy(v) || "Clinician not named"}</span>
          {str(v, "facility") ? ` · ${str(v, "facility")}` : ""}
        </span>
        {draft || paper ? null : (
          <span className={cx("text-tk-ink-3", NUM)}>
            Saved {e.savedAt} by {e.savedBy}
          </span>
        )}
      </footer>
    </article>
  );
}

/** A blank continuation page entry: the same rows, to write by hand in downtime. */
function BlankEntry() {
  return (
    <section className="flex break-inside-avoid flex-col pt-[1.2em]">
      <dl className="border-tk-ink m-0 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 border-b pb-[0.4em]">
        <Attr label="Date">
          <WriteLine />
        </Attr>
        <span className="text-tk-ink-2 text-[0.82em]">New attendance ☐ · Re-attendance ☐</span>
      </dl>
      <dl className="m-0 flex flex-col text-[0.95em]">
        <PageRow label="Vital signs" paper>
          <span className="text-tk-ink-3 font-normal">
            T ____ °C · P ____ /min · RR ____ /min · BP ____ / ____ mmHg · Wt ____ kg
          </span>
        </PageRow>
        {VISIT_ROWS.filter((r) => r.key !== "results").map((r) => (
          <PageRow key={r.key} label={r.label} short={r.short} paper>
            <span className="flex flex-col gap-[0.9em] pt-[0.4em]">
              <WriteLine />
              {r.key === "complaint" || r.key === "findings" ? <WriteLine /> : null}
            </span>
          </PageRow>
        ))}
        <PageRow label="Review date" short="TCA" paper>
          <WriteLine />
        </PageRow>
        <PageRow label="Clinician, cadre, facility" paper>
          <WriteLine />
        </PageRow>
      </dl>
    </section>
  );
}

/* ─── The cover page ────────────────────────────────────────────────────────────────────────────────── */

/** The book's first page on screen: who she is, next of kin, allergies and chronic conditions as recorded. */
export function CoverPage({ entries, reveal }: { entries: readonly Entry[]; reveal?: Reveal }) {
  const c = cover(entries);
  if (!c) return <p className="text-cap text-tk-ink-3 m-0 px-4 py-3">No cover written yet.</p>;
  const v = c.values;
  const earlier = inOrder(entries, "cover").length - 1;
  return (
    <div className="@container px-4 py-3">
      <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
        <Attr label="OPD number">
          <span className="font-tk-mono">{str(v, "opdNo") || <NotRecorded />}</span>
        </Attr>
        <Attr label="Phone · village">
          {[str(v, "phone"), str(v, "village")].filter(Boolean).join(" · ") || <NotRecorded />}
        </Attr>
        <Attr label="Next of kin">
          {[str(v, "kinName"), str(v, "kinRel"), str(v, "kinPhone")]
            .filter(Boolean)
            .join(" · ") || <NotRecorded />}
        </Attr>
        <Attr label="Allergies as recorded">
          <WrittenLines text={str(v, "allergies")} />
        </Attr>
        <Attr label="Chronic conditions as recorded">
          <WrittenLines text={str(v, "chronic")} empty="None recorded" />
        </Attr>
        {hasPrivate(c) ? (
          <Attr label="Private conditions">
            {reveal ? (
              <PrivateText entries={entries} e={c} reveal={reveal} where="Cover" />
            ) : (
              <Hidden words="Private, hidden" />
            )}
          </Attr>
        ) : null}
      </dl>
      <p className={cx("text-cap text-tk-ink-3 m-0 pt-3", NUM)}>
        Written {fmtDate(entryDate(c))} by {c.savedBy}
        {earlier > 0
          ? ` · ${earlier} earlier ${earlier === 1 ? "cover stays" : "covers stay"} in the book`
          : ""}
      </p>
    </div>
  );
}

/* ─── The visit timeline ────────────────────────────────────────────────────────────────────────────── */

/** Every visit, newest first, as buttons: the date, the diagnosis as written, who wrote it. One is open. */
export function VisitTimeline({
  entries,
  selected,
  onSelect,
}: {
  entries: readonly Entry[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const rows = visits(entries).reverse();
  if (!rows.length) return <p className="text-cap text-tk-ink-3 m-0 px-4 py-3">No visit yet.</p>;
  return (
    <ol aria-label="Visits, newest first" className="m-0 flex list-none flex-col gap-1 p-2">
      {rows.map((e) => {
        const on = e.id === selected;
        return (
          <li key={e.id}>
            <button
              type="button"
              aria-current={on ? "true" : undefined}
              onClick={() => onSelect(e.id)}
              className={cx(
                "rounded-card flex w-full flex-col gap-0.5 px-3 py-2 text-left",
                MOTION,
                FOCUS,
                on
                  ? "bg-tk-accent-tint shadow-[inset_0_0_0_1px_var(--tk-accent-line)]"
                  : "hover:bg-tk-hover",
              )}
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
                  {fmtDate(entryDate(e))}
                </span>
                <span className={cx("text-micro text-tk-ink-3", NUM)}>
                  Page {pageOf(entries, e.id)}
                </span>
              </span>
              <span className="text-ui text-tk-ink-2">
                {str(e.values, "diagnosis").split("\n")[0] || "No diagnosis written"}
              </span>
              <span className="text-cap text-tk-ink-3">
                {signedBy(e.values) || e.savedBy}
                {hasPrivate(e) ? " · has a private entry" : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/* ─── The book on screen ────────────────────────────────────────────────────────────────────────────── */

export function OpdBook({
  entries,
  reveal,
  selected,
  onSelect,
}: {
  entries: readonly Entry[];
  reveal: Reveal;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  if (!entries.length)
    return (
      <EmptyState
        icon={<BookOpenIcon {...ICON} className="size-4" />}
        title="Nothing written in this book yet"
        body="Start with the cover on the New entry view, then the first visit entry."
      />
    );
  const all = visits(entries);
  const open = all.find((e) => e.id === selected) ?? all.at(-1);
  return (
    <div className="@container flex flex-col gap-6">
      <Panel title="Cover" icon={<IdCardIcon {...ICON} className="size-4" />} aside="Page 1">
        <CoverPage entries={entries} reveal={reveal} />
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[18rem_minmax(0,1fr)]">
        <Panel
          title="Visits"
          count={all.length}
          icon={<StethoscopeIcon {...ICON} className="size-4" />}
          aside="Choose one to open its page"
        >
          <VisitTimeline entries={entries} selected={open?.id ?? null} onSelect={onSelect} />
        </Panel>
        <div className="flex min-w-0 flex-col gap-3">
          {open ? (
            <BookPage entries={entries} e={open} reveal={reveal} />
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">No visit entry yet.</p>
          )}
          <span className="text-cap text-tk-ink-3">
            A page is never changed once saved: a correction is written on a new entry.
          </span>
        </div>
      </div>
      <RevealLog items={reveal.log} empty={LOG_EMPTY} />
    </div>
  );
}

/* ─── The page the patient holds: landscape, two faces in em ────────────────────────────────────────── */

/** The front: who, next of kin, allergies and chronic conditions as recorded. Private conditions never go here. */
export function PatientFront({
  patient,
  entries,
  blank,
  paper,
}: {
  patient: OpdPatient;
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const c = blank ? undefined : cover(entries);
  const v: Values = c?.values ?? {};
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  return (
    <LandscapeCard
      paper={paper}
      label="OPD book, front page"
      kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic}`}
      title="Patient's book"
      emblem={<BookOpenIcon {...ICON} className="size-[1.15em]" />}
      corner={
        <Corner label="OPD no." stamp>
          <span>{blank ? "__________" : str(v, "opdNo") || "Not given"}</span>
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
          <Attr label="Next of kin">
            {w(
              [str(v, "kinName"), str(v, "kinRel"), str(v, "kinPhone")]
                .filter(Boolean)
                .join(" · ") || <NotRecorded />,
            )}
          </Attr>
        </dl>,
        <div key="allergy" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">Allergies as recorded</span>
          {blank ? (
            <span className="flex flex-col gap-[0.6em] pt-[0.2em]">
              <WriteLine />
              <WriteLine />
            </span>
          ) : (
            <span className="text-[0.95em] font-medium">
              <WrittenLines text={str(v, "allergies")} />
            </span>
          )}
        </div>,
        <div key="chronic" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">Chronic conditions as recorded</span>
          {blank ? (
            <span className="flex flex-col gap-[0.6em] pt-[0.2em]">
              <WriteLine />
              <WriteLine />
            </span>
          ) : (
            <span className="text-[0.95em] font-medium">
              <WrittenLines text={str(v, "chronic")} empty="None recorded" />
            </span>
          )}
        </div>,
      ]}
      foot={[
        { label: "Phone", value: blank ? undefined : str(v, "phone") || undefined },
        {
          label: "Book opened",
          value: blank
            ? undefined
            : inOrder(entries, "cover")[0]
              ? fmtDate(entryDate(inOrder(entries, "cover")[0]!))
              : undefined,
        },
      ]}
    />
  );
}

/** The back: the latest visit in brief (date, diagnosis and treatment as written, review date, who). */
export function PatientBack({
  entries,
  blank,
  paper,
}: {
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const e = blank ? undefined : visits(entries).at(-1);
  const v: Values = e?.values ?? {};
  const review = str(v, "reviewDate");
  return (
    <LandscapeCard
      paper={paper}
      label="OPD book, latest visit"
      kicker="Bring this book to every visit, at any clinic"
      title={e ? `Last seen ${fmtDate(entryDate(e))}` : "Last seen"}
      columns={[
        <div key="dx" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">Diagnosis as written</span>
          {blank || !e ? (
            <WriteLine />
          ) : (
            <span className="text-[1.05em] font-semibold">
              <WrittenLines text={str(v, "diagnosis")} />
            </span>
          )}
          <span className="text-tk-ink-3 pt-[0.3em] text-[0.78em]">Treatment as written</span>
          {blank || !e ? (
            <span className="flex flex-col gap-[0.6em] pt-[0.2em]">
              <WriteLine />
              <WriteLine />
            </span>
          ) : (
            <span className="text-[0.95em] font-medium">
              <WrittenLines text={str(v, "treatment")} empty="None written" />
            </span>
          )}
        </div>,
        <div
          key="review"
          className="bg-tk-sunk rounded-card flex flex-1 flex-col gap-[0.25em] px-[0.9em] py-[0.75em]"
        >
          <span className="text-tk-ink-3 text-[0.78em]">Review date</span>
          {blank || !e ? (
            <span className="flex flex-col gap-[0.5em] pt-[0.3em]">
              <WriteLine />
              <span className="text-tk-ink-3 text-[0.72em]">Day and date</span>
            </span>
          ) : review ? (
            <>
              <span className="text-tk-ink-2 text-[0.95em] font-medium">{weekday(review)}</span>
              <span className={cx("text-[1.35em] leading-tight font-semibold", NUM)}>
                {fmtDate(review)}
              </span>
            </>
          ) : (
            <NotRecorded words="None given" />
          )}
        </div>,
      ]}
      foot={[
        { label: "Seen by", value: blank ? undefined : signedBy(v) || undefined },
        { label: "Signature" },
      ]}
    />
  );
}

/** The page as the patient holds it: front and back. */
export function PatientPage({
  patient,
  entries,
}: {
  patient: OpdPatient;
  entries: readonly Entry[];
}) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @6xl:grid-cols-2">
        <CardFaceFrame label="Front page">
          <PatientFront patient={patient} entries={entries} blank={false} />
        </CardFaceFrame>
        <CardFaceFrame label="Latest visit">
          <PatientBack entries={entries} blank={false} />
        </CardFaceFrame>
      </div>
    </div>
  );
}

/* ─── Printed: the book's pages on A4 ───────────────────────────────────────────────────────────────── */

/**
 * The book on A4. Filled: the cover and every visit page; a private entry prints only when `showPrivate` is set.
 * Blank: the cover to fill by hand and a continuation page of two entries, for downtime or a new book.
 */
export function OpdPaper({
  patient,
  entries,
  blank,
  showPrivate = false,
}: {
  patient: OpdPatient;
  entries: readonly Entry[];
  blank: boolean;
  showPrivate?: boolean;
}) {
  const c = blank ? undefined : cover(entries);
  const v: Values = c?.values ?? {};
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic} · district ${SAMPLE_FACILITY.district}`}
        title={blank ? "Patient's book · continuation page" : "Patient's book"}
        number={blank ? "OPD no. ________" : `OPD no. ${str(v, "opdNo") || "not recorded"}`}
        ids={[
          { label: "Name", value: w(patient.name), strong: true },
          {
            label: "Sex · age",
            value: w(`${patient.sex} · ${ageOn(patient.born, DEMO_TODAY)} years`),
          },
          { label: "Hospital no.", value: w(<span className="font-tk-mono">{patient.id}</span>) },
          { label: "Address", value: w(`${patient.address}, ${patient.district}`) },
          {
            label: "Next of kin",
            value: w(
              [str(v, "kinName"), str(v, "kinRel"), str(v, "kinPhone")]
                .filter(Boolean)
                .join(" · ") || <NotRecorded />,
            ),
          },
          {
            label: "Allergies as recorded",
            value: w(<WrittenLines text={str(v, "allergies")} />),
          },
          {
            label: "Chronic conditions as recorded",
            value: w(<WrittenLines text={str(v, "chronic")} empty="None recorded" />),
          },
        ]}
      />
      {blank ? (
        <>
          <BlankEntry />
          <BlankEntry />
        </>
      ) : visits(entries).length ? (
        visits(entries).map((e) => (
          <BookPage key={e.id} entries={entries} e={e} paper showPrivate={showPrivate} />
        ))
      ) : (
        <p className="text-tk-ink-3 m-0 pt-[1.2em] text-[0.9em]">No visit entry yet.</p>
      )}
      <div className="break-inside-avoid">
        <SignOff
          items={[
            { label: "Printed by", value: blank ? "" : STAFF },
            { label: "Signature" },
            { label: "Date", value: blank ? "" : fmtDate(DEMO_TODAY) },
          ]}
          note={
            <>
              Layout is Tether’s own: the book has no printed fields and no national guidance on it
              was found. Fields from:{" "}
              {SOURCES.filter((x) => x.id !== "mohBook")
                .map((x) => srcWord(x.id))
                .join(" · ")}
              . Treatment as written; no dose is shown or checked; not CSO-signed.
            </>
          }
        />
      </div>
    </article>
  );
}

/** The patient's front and latest-visit faces on A4, to cut and paste inside the book's cover. */
export function PatientPaper({
  patient,
  entries,
  blank,
}: {
  patient: OpdPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article style={PAPER_STYLE} className="text-tk-ink flex flex-col gap-[0.8em]">
      <CutSlip
        title="Patient's book, front page"
        note="Cut along the dashed line and paste inside the book's front cover, the front page on top. Each face is 90 × 56 mm. Private conditions are never printed on it."
        faces={[
          <PatientFront key="front" paper patient={patient} entries={entries} blank={blank} />,
          <PatientBack key="back" paper entries={entries} blank={blank} />,
        ]}
      />
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as OpdForm | undefined;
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
            extra: hasPrivate(x) ? (
              reveal.isShown(privateId(x)) ? (
                <span className="text-cap text-tk-ink-3">Private entry open</span>
              ) : (
                <Hidden small words="Private entry" />
              )
            ) : undefined,
            onOpen: () => setOpenId(x.id),
          }))}
        empty="Nothing saved in this book yet."
        foot="A saved entry is never changed: a correction is a new entry."
      />
      <EntryDialog
        open={!!e}
        title={e ? entryWord(e) : "Entry"}
        description={e ? `${SAMPLE_PATIENT.name} · saved ${e.savedAt} by ${e.savedBy}` : ""}
        sections={form ? formSections(form) : []}
        fields={form ? formFields(form) : []}
        values={e?.values ?? {}}
        hide={e ? !reveal.isShown(privateId(e)) : true}
        onShow={
          e
            ? () => {
                reveal.ask(privateId(e), privateWhat(entries, e), "Saved entry");
                setOpenId(null);
              }
            : undefined
        }
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

/* ─── The workbench page ────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "book" | "patient" | "print";

const DRAFTS = (): Record<OpdForm, Values> => ({
  cover: { coverDate: DEMO_TODAY },
  visit: { visitDate: DEMO_TODAY, facility: "Mulago NRH, general OPD" },
});

const INTRO: Record<OpdForm, string> = {
  cover:
    "The book has no printed cover page and no national guidance on one was found: these fields are Tether’s, with the OPD number from the outpatient register (HMIS 031). Allergies and conditions are as recorded, in the words given.",
  visit:
    "The outpatient register’s words (HMIS 031, HMIS 105: new attendance or re-attendance, referral in and out, the diagnosis as written) in the order of a clinical note (UCG 2023, structure only). Tether suggests no diagnosis or medicine, shows no dose and judges no vital sign.",
};

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: OpdForm;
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

/** The draft visit drawn as the next page of the book: what it will look like once saved. */
function DraftPage({ entries, draft }: { entries: readonly Entry[]; draft: Values }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className={OVERLINE}>The next page</span>
      <BookPage
        entries={entries}
        e={{ id: "draft", savedAt: "", savedBy: "", form: "visit", values: draft }}
        draft
      />
    </div>
  );
}

const SAVED_WORD: Record<OpdForm, string> = {
  cover: "Cover saved to the book. The earlier cover stays.",
  visit: "Visit entry saved as the next page. Write the review date in her book.",
};

const checks = (v: Values) => opdChecks(v);

export function OpdWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<OpdForm>("visit");
  const [drafts, setDrafts] = useState<Record<OpdForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [which, setWhich] = useState<"book" | "patient">("book");
  const [paper, setPaper] = useState<"blank" | "filled">("filled");
  const reveal = usePrivateReveal(STAFF);

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, checks);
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
    const id = `${form}-${Date.now()}`;
    setEntries((x) => [...x, { id, savedAt: clock(), savedBy: STAFF, form, values: tidy }]);
    if (form === "visit") setSelected(id);
    fresh();
    say(SAVED_WORD[form]);
  };

  const printPrivate = reveal.isShown(PRINT_ID);
  const name = which === "book" ? "Patient's book" : "Patient's book, front page";
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${name}`
      : `${name} · blank`;
  const sheet =
    which === "book" ? (
      <OpdPaper
        patient={SAMPLE_PATIENT}
        entries={entries}
        blank={paper === "blank"}
        showPrivate={printPrivate}
      />
    ) : (
      <PatientPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    );

  return (
    <div className="flex flex-col gap-5">
      <OpdPatientBar patient={SAMPLE_PATIENT} entries={entries} />
      <Views<View>
        label="Book views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New entry" },
          {
            value: "book",
            label: "Book",
            count: entries.length,
            icon: <BookOpenIcon {...ICON} className="size-3.5 shrink-0" />,
          },
          {
            value: "patient",
            label: "Patient's page",
            icon: <NotebookPenIcon {...ICON} className="size-3.5 shrink-0" />,
          },
          { value: "print", label: "Print" },
        ]}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Segments<OpdForm>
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
                save={{ label: `Save ${def.title.toLowerCase()}`, onSave: save }}
              />
            }
          >
            {form === "visit" ? <DraftPage entries={entries} draft={tidy} /> : null}
            <History entries={entries} reveal={reveal} />
          </FillAside>
        </div>
      ) : view === "book" ? (
        <OpdBook entries={entries} reveal={reveal} selected={selected} onSelect={setSelected} />
      ) : view === "patient" ? (
        <div className="flex flex-col gap-3">
          <PatientPage patient={SAMPLE_PATIENT} entries={entries} />
          <Notice>
            Her own page, Tether’s layout, to paste inside the book’s cover: who she is, next of
            kin, allergies and chronic conditions as recorded, and the latest visit in brief.
            Private conditions and private entries never go on it.
          </Notice>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"book" | "patient">
              label="Which pages"
              value={which}
              onChange={setWhich}
              options={[
                { value: "book", label: "Book pages" },
                { value: "patient", label: "Front page" },
              ]}
            />
            <Segments<"blank" | "filled">
              label="Filled or blank"
              value={paper}
              onChange={setPaper}
              options={[
                { value: "filled", label: "Her book" },
                { value: "blank", label: "Blank" },
              ]}
            />
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {which === "book" && paper === "filled" ? (
                printPrivate ? (
                  <HideAgain
                    words="Leave private entries out"
                    onHide={() => reveal.hide(PRINT_ID, PRINT_WHAT, "Print")}
                  />
                ) : (
                  <Button onClick={() => reveal.ask(PRINT_ID, PRINT_WHAT, "Print")}>
                    Include private entries
                  </Button>
                )
              ) : null}
              <Button
                tone="primary"
                icon={<PrinterIcon {...ICON} className="size-4" />}
                onClick={() => window.print()}
              >
                Print
              </Button>
            </span>
          </div>
          <Notice>
            {which === "book"
              ? paper === "blank"
                ? "A4, black and white: a cover to fill by hand and a continuation page of two entries."
                : `A4, black and white: the cover and every visit page. Private entries ${printPrivate ? "are included, opened with a reason" : "are left out unless opened with a reason"}.`
              : "A4: the front page and the latest visit at card size, to cut and paste inside the book."}
          </Notice>
          <PrintPreview paper="A4" head={head}>
            {sheet}
          </PrintPreview>
          <PrintCopy paper="A4" head={head}>
            {sheet}
          </PrintCopy>
          <RevealLog items={reveal.log} empty={LOG_EMPTY} />
        </div>
      )}
      {reveal.dialog}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** The book over a fixed set of entries, with its own reveal and selection. */
export function OpdBookDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = usePrivateReveal("Library viewer");
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <OpdBook entries={entries} reveal={reveal} selected={selected} onSelect={setSelected} />
      {reveal.dialog}
    </>
  );
}

/** One page of the book, with a private entry to open. */
export function OpdPageDemo({ id }: { id: string }) {
  const reveal = usePrivateReveal("Library viewer");
  const e = SAMPLE_ENTRIES.find((x) => x.id === id);
  if (!e) return null;
  return (
    <>
      <BookPage entries={SAMPLE_ENTRIES} e={e} reveal={reveal} />
      {reveal.dialog}
    </>
  );
}

/** The visit timeline alone. */
export function OpdTimelineDemo() {
  const [selected, setSelected] = useState<string | null>("v5");
  return (
    <Panel title="Visits" icon={<StethoscopeIcon {...ICON} className="size-4" />}>
      <VisitTimeline entries={SAMPLE_ENTRIES} selected={selected} onSelect={setSelected} />
    </Panel>
  );
}

/** The patient's page, front and latest visit. */
export function OpdPatientPageDemo() {
  return <PatientPage patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} />;
}

/** The printed pages in their preview: the book or the front page, filled or blank. */
export function OpdPaperDemo({ which, blank }: { which: "book" | "patient"; blank: boolean }) {
  const name = which === "book" ? "Patient's book" : "Patient's book, front page";
  return (
    <PrintPreview paper="A4" head={blank ? `${name} · blank` : `${SAMPLE_PATIENT.name} · ${name}`}>
      {which === "book" ? (
        <OpdPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      ) : (
        <PatientPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      )}
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown; the visit form with its next page. */
export function OpdFormDemo({ form, values }: { form: OpdForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const tidy = clean(fields, v);
  const problems = validate(fields, tidy, DEMO_TODAY, checks);
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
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
        {form === "visit" ? <DraftPage entries={SAMPLE_ENTRIES} draft={tidy} /> : null}
      </div>
    </div>
  );
}
