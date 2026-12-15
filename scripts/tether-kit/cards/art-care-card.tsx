/**
 * The HIV care/ART card, three ways: the fill form (the summary page once, a visit each time, a regimen change and a
 * treatment interruption when they happen), the clinic file, and the printed card on A4, blank or filled.
 *
 * Why "Clinic file" and not a patient-held view: the 2010 HMIS manual fills the pre-ART and ART registers "from the
 * health facility held HIV care/ART card", so this card stays in the clinic's file and the patient does not carry
 * it (the patient's own card is the ART appointment card, a separate card in wave 0). The view therefore reads the
 * card the way a clinician opens the file: the summary, the regimen over time, the viral loads, the appointments,
 * every visit and every interruption.
 *
 * The whole card shows HIV status (being on it says so), so the file is closed on screen until someone opens it with
 * a reason, and every opening and closing is logged. The Fill view is the ART clinic's own desk; there the saved
 * entries are listed by date and form only. Values are in ink: no viral load is judged and none is coloured.
 * Layout is Tether's own, not the Ministry's paper layout. Data and rules: `art-care-data.ts`. Not yet CSO-signed.
 */
import type { ArtForm, ArtPatient } from "./art-care-data";
import type { Entry, Problem, Values } from "./card-model";
import type { Reveal } from "./card-ui";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  CalendarCheckIcon,
  CalendarClockIcon,
  FileTextIcon,
  FolderClosedIcon,
  FolderLockIcon,
  FolderOpenIcon,
  PrinterIcon,
  RouteIcon,
  ScaleIcon,
  ShieldIcon,
} from "lucide-react";

import {
  Banner,
  Button,
  cx,
  DataTable,
  EmptyState,
  ICON,
  Notice,
  NUM,
  Tag,
} from "@/components/tether-kit";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import {
  ageOn,
  artChecks,
  baseValues,
  DEMO_TODAY,
  entryDate,
  FIELDS,
  formFields,
  FORMS,
  formSections,
  latestSummary,
  latestWeight,
  nextAppointment,
  ofForm,
  regimenSteps,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SAMPLE_PATIENT,
  SENSITIVE_KEYS,
  SOURCES,
  vlResults,
} from "./art-care-data";
import { CardForm, FillAside, SectionProgress } from "./card-form";
import { clean, fmtDate, str, validate, word } from "./card-model";
import {
  Attr,
  clock,
  EntryDialog,
  IdentityHeader,
  CardLine as Line,
  CardLines as Lines,
  NotRecorded,
  CardPanel as Panel,
  PAPER_STYLE,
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

/** A source's short name, for asides and the sheet's footnote. */
export const ART_SRC_WORD: Record<string, string> = {
  acpSum: "ACP 003 summary (UgandaEMR, 2019)",
  acpVisit: "ACP 003 clinical assessment (UgandaEMR, 2019)",
  acpRc: "ACP 003 regimen change (UgandaEMR)",
  acpTi: "ACP 003 interruptions (UgandaEMR)",
  h122a: "HMIS 122a encounter page (UgandaEMR)",
  moh2010: "2010 HMIS manual (HMIS 081)",
  acpPss: "ACP 003 psychosocial page",
};
const srcWord = (id: string) => ART_SRC_WORD[id] ?? id;
const fieldOf = (key: string) => FIELDS.find((f) => f.key === key)!;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);

/* ─── The file's reveal ─────────────────────────────────────────────────────────────────────────────── */

/** Why someone opens the file. The real list is the CSO's to sign. */
export const FILE_REASONS = [
  { value: "seeing", label: "Seeing the patient at this visit" },
  { value: "registers", label: "Filling the pre-ART or ART register" },
  { value: "checking", label: "Checking an entry against the register" },
  { value: "printing", label: "Printing the filled card" },
] as const;

const FILE = "file";
const FILE_WORD = "HIV care/ART card";
const LOG_EMPTY = "The file has not been opened. Each opening and closing is written here.";

export function useFileReveal(by: string) {
  return useReveal({
    by,
    title: "Open the clinic file",
    verb: "Open the file",
    subject: SAMPLE_PATIENT.name,
    reasons: FILE_REASONS,
  });
}

const entryWord = (e: Entry) => `${formOf(e.form)?.title ?? "Entry"} · ${fmtDate(entryDate(e))}`;

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/**
 * The patient, with the answers a clinician asks first that do not show HIV status: allergies and weight (rule K1),
 * the last visit and the next appointment. The regimen and viral load stay in the closed file.
 */
export function ArtPatientBar({
  patient,
  entries,
}: {
  patient: ArtPatient;
  entries: readonly Entry[];
}) {
  const s = latestSummary(entries);
  const wt = latestWeight(entries);
  const next = nextAppointment(entries);
  const allergies = s ? str(s.values, "allergies").trim() : "";
  return (
    <IdentityHeader
      name={patient.name}
      facts={[
        patient.sex,
        `${ageOn(patient.born, DEMO_TODAY)} years · born ${fmtDate(patient.born)}`,
        <span key="id" className="font-tk-mono">
          {patient.id}
        </span>,
        `${patient.address.village}, ${patient.address.parish}, ${patient.address.subCounty}, ${patient.address.district}`,
      ]}
      place={{ title: SAMPLE_FACILITY.healthUnit, note: `${SAMPLE_FACILITY.clinic} · clinic file` }}
      badge={{ icon: <FolderClosedIcon {...ICON} className="size-3" />, label: "Clinic file" }}
      trail={{
        label: "Entries on the card, oldest first: visits filled, other forms as rings",
        points: [...entries]
          .map((e) => ({
            date: entryDate(e),
            kind: e.form === "visit" ? ("visit" as const) : ("other" as const),
            label: formOf(e.form)?.title ?? "Entry",
          }))
          .sort((a, b) => a.date.localeCompare(b.date)),
      }}
      tiles={[
        {
          icon: <ShieldIcon {...ICON} className="size-3.5" />,
          label: "Drug allergies",
          value: !s ? "No summary yet" : allergies || "None recorded",
          note: s ? "From the summary page" : undefined,
        },
        {
          icon: <ScaleIcon {...ICON} className="size-3.5" />,
          label: "Latest weight",
          value: wt ? `${wt.kg} kg` : "Not weighed",
          note: wt ? fmtDate(wt.on) : undefined,
        },
        {
          icon: <CalendarCheckIcon {...ICON} className="size-3.5" />,
          label: "Last visit",
          value: next ? fmtDate(next.setOn) : "No visit yet",
          note: `${ofForm(entries, "visit").length} visits on the card`,
        },
        {
          icon: <CalendarClockIcon {...ICON} className="size-3.5" />,
          label: "Next appointment",
          value: next?.date ? fmtDate(next.date) : "Not set",
          note: next?.date ? `Set on ${fmtDate(next.setOn)}` : undefined,
        },
      ]}
    />
  );
}

/* ─── Sheet tables (the visits, the regimen changes, the interruptions) ─────────────────────────────── */

interface Col<T> {
  head: string;
  cell: (row: T) => ReactNode;
}

/** A ruled table on a sheet; blank, it draws `rows` empty lines to write on. Words wrap; nothing is cut. */
function SheetTable<T>({
  label,
  cols,
  rows,
  blank,
  blankRows,
}: {
  label: string;
  cols: readonly Col<T>[];
  rows: readonly T[];
  blank: boolean;
  blankRows: number;
}) {
  return (
    <table aria-label={label} className="w-full table-fixed border-collapse text-[0.82em]">
      <thead>
        <tr className="border-tk-ink-2 border-b">
          {cols.map((c) => (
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
          ? Array.from({ length: blankRows }, (_, i) => (
              <tr key={i} className="border-tk-line h-[2.6em] border-b">
                {cols.map((c) => (
                  <td key={c.head} />
                ))}
              </tr>
            ))
          : rows.map((r, i) => (
              <tr
                key={i}
                className="border-tk-line hover:bg-tk-hover ease-tk break-inside-avoid border-b transition-colors duration-150 motion-reduce:transition-none"
              >
                {cols.map((c) => (
                  <td key={c.head} className={cx("px-[0.3em] py-[0.35em] align-top", NUM)}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
      </tbody>
    </table>
  );
}

const V = (e: Entry, k: string) => word(fieldOf(k), e.values);
const stack = (...xs: (string | undefined)[]) => (
  <span className="flex flex-col">
    {xs.filter(Boolean).map((x, i) => (
      <span key={i} className={i ? "text-tk-ink-2" : undefined}>
        {x}
      </span>
    ))}
  </span>
);

const VISIT_COLS: readonly Col<Entry>[] = [
  {
    head: "Date / next appointment",
    cell: (e) =>
      stack(
        fmtDate(str(e.values, "visitDate")),
        str(e.values, "returnDate") ? `→ ${fmtDate(str(e.values, "returnDate"))}` : undefined,
      ),
  },
  {
    head: "Wt · Ht / func. · stage",
    cell: (e) =>
      stack(
        [
          str(e.values, "weight") && `${str(e.values, "weight")} kg`,
          str(e.values, "height") && `${str(e.values, "height")} cm`,
        ]
          .filter(Boolean)
          .join(" · ") || "Not weighed",
        [V(e, "functional"), V(e, "stage")].filter(Boolean).join(" · "),
      ),
  },
  { head: "TB / TPT", cell: (e) => stack(V(e, "tbStatus"), V(e, "tpt")) },
  {
    head: "ARV regimen / adherence",
    cell: (e) =>
      stack(
        V(e, "regimen") === "Other" ? str(e.values, "regimenOther") : V(e, "regimen"),
        V(e, "adherence") && `Adherence ${V(e, "adherence").toLowerCase()}`,
        [
          str(e.values, "arvPills") && `${str(e.values, "arvPills")} pills`,
          str(e.values, "arvDays") && `${str(e.values, "arvDays")} days`,
        ]
          .filter(Boolean)
          .join(" · "),
      ),
  },
  {
    head: "CPT · INH",
    cell: (e) =>
      stack(
        str(e.values, "cptPills")
          ? `CPT ${str(e.values, "cptPills")} pills · ${str(e.values, "cptDays") || "?"} days`
          : undefined,
        str(e.values, "inhPills")
          ? `INH ${str(e.values, "inhPills")} pills · ${str(e.values, "inhDays") || "?"} days`
          : undefined,
      ),
  },
  {
    head: "Viral load",
    cell: (e) =>
      str(e.values, "vlDate")
        ? stack(
            `Taken ${fmtDate(str(e.values, "vlDate"))}`,
            V(e, "vlResult") || "Result not recorded",
            str(e.values, "vlCopies") ? `${str(e.values, "vlCopies")} copies/ml` : undefined,
          )
        : null,
  },
  { head: "DSDM / clinician", cell: (e) => stack(V(e, "dsdm"), str(e.values, "clinician")) },
];

const CHANGE_COLS: readonly Col<Entry>[] = [
  { head: "Date", cell: (e) => fmtDate(str(e.values, "rcDate")) },
  { head: "Switch or substitution", cell: (e) => V(e, "rcType") },
  { head: "From", cell: (e) => stack(V(e, "rcCurrent"), V(e, "rcCurrentLine")) },
  {
    head: "To",
    cell: (e) =>
      stack(
        V(e, "rcNew") === "Other specify" ? str(e.values, "rcNewOther") : V(e, "rcNew"),
        V(e, "rcNewLine"),
      ),
  },
  { head: "Why", cell: (e) => V(e, "rcWhySub") || V(e, "rcWhySwitch") },
];

const STOP_COLS: readonly Col<Entry>[] = [
  { head: "Treatment", cell: (e) => V(e, "tiType") },
  { head: "Stop / lost", cell: (e) => V(e, "tiKind") },
  { head: "Date", cell: (e) => fmtDate(str(e.values, "tiDate")) },
  { head: "Why", cell: (e) => str(e.values, "tiWhy") },
  {
    head: "Restart / re-activated",
    cell: (e) => (str(e.values, "tiRestart") ? fmtDate(str(e.values, "tiRestart")) : null),
  },
];

/* ─── The printed card ──────────────────────────────────────────────────────────────────────────────── */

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
    <section className="flex flex-col gap-[0.5em] pt-[1.2em]">
      <h3 className="border-tk-line m-0 flex flex-wrap items-baseline justify-between gap-x-2 border-b pb-[0.3em]">
        <span className="text-tk-ink text-[1em] font-semibold">{title}</span>
        <span className="text-tk-ink-3 text-[0.75em] font-normal">{source}</span>
      </h3>
      {children}
    </section>
  );
}

/**
 * The card on A4: who, then the summary page's sections as attributes, then the regimen changes, every visit as a
 * ruled row, and the interruptions. Blank, it is the card filled by hand in downtime, with lines to write on. With
 * `hide`, the record's sensitive values are masked on screen and the tables are left out.
 */
export function ArtPaper({
  patient,
  entries,
  blank,
  hide,
}: {
  patient: ArtPatient;
  entries: readonly Entry[];
  blank: boolean;
  hide: boolean;
}) {
  const s = blank ? null : latestSummary(entries);
  const v: Values = s?.values ?? {};
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  const masked = (x: ReactNode) =>
    hide ? <span className="text-tk-ink-3 font-normal">Hidden on screen</span> : x;
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker="Ministry of Health Uganda · HMIS ACP 003 · HIV care and treatment"
        title="HIV care/ART card"
        number={
          blank
            ? "Client clinic # ________"
            : `Client clinic # ${str(v, "clinicNo") || "not recorded"}`
        }
        ids={[
          { label: "Name", value: w(patient.name), strong: true },
          { label: "ART patient no.", value: w(masked(str(v, "artNo") || <NotRecorded />)) },
          {
            label: "Sex · date of birth",
            value: w(`${patient.sex} · ${fmtDate(patient.born)}`),
          },
          { label: "Health unit", value: SAMPLE_FACILITY.healthUnit },
          {
            label: "Address",
            value: w(
              `${patient.address.village}, ${patient.address.parish}, ${patient.address.subCounty}, ${patient.address.district}`,
            ),
          },
          {
            label: "Enrollment into HIV care",
            value: w(masked(str(v, "enrolDate") ? fmtDate(str(v, "enrolDate")) : <NotRecorded />)),
          },
        ]}
      />
      {formSections("summary").map((sec) => (
        <SheetSection key={sec.id} title={sec.title} source={srcWord(sec.src)}>
          {FIELDS.filter(
            (f) =>
              f.section === sec.id &&
              f.key !== "clinicNo" &&
              f.key !== "artNo" &&
              f.key !== "enrolDate" &&
              (blank || !s || !f.show || f.show(v)),
          ).map((f) => (
            <Attr
              key={f.key}
              label={f.label}
              note={blank ? f.showWords : undefined}
              wide={(f.options?.length ?? 0) > 5 || f.kind === "long" || f.kind === "multi"}
            >
              {!blank && !s ? (
                <NotRecorded words="No summary saved" />
              ) : (
                <SheetValue f={f} v={v} blank={blank} hide={hide} />
              )}
            </Attr>
          ))}
        </SheetSection>
      ))}

      {hide ? (
        <p className="text-tk-ink-3 border-tk-line mt-[1.2em] border-t pt-[0.6em] text-[0.85em]">
          Regimen changes, visits and interruptions are hidden on screen until the file is opened.
        </p>
      ) : (
        <>
          <SheetGroup title="Regimen changes" source={srcWord("acpRc")}>
            <SheetTable
              label="Regimen changes"
              cols={CHANGE_COLS}
              rows={ofForm(entries, "regimen")}
              blank={blank}
              blankRows={4}
            />
          </SheetGroup>
          <SheetGroup title="Visits" source={`${srcWord("h122a")} · ${srcWord("acpVisit")}`}>
            <SheetTable
              label="Visits"
              cols={VISIT_COLS}
              rows={ofForm(entries, "visit")}
              blank={blank}
              blankRows={14}
            />
          </SheetGroup>
          <SheetGroup title="ART/TPT/fluconazole/TB interruptions" source={srcWord("acpTi")}>
            <SheetTable
              label="Interruptions"
              cols={STOP_COLS}
              rows={ofForm(entries, "interruption")}
              blank={blank}
              blankRows={3}
            />
          </SheetGroup>
        </>
      )}

      <SignOff
        items={[
          { label: "Attending clinician", value: blank ? "" : (s?.savedBy ?? "") },
          { label: "Signature" },
          { label: "Date", value: blank ? "" : fmtDate(DEMO_TODAY) },
        ]}
        note={
          <>
            Layout is Tether’s own, not the Ministry’s paper layout (the 2019 paper card was not
            found). Fields and answers from:{" "}
            {SOURCES.filter((x) => x.status === "read" && x.id !== "acpPss")
              .map((x) => srcWord(x.id))
              .join(" · ")}
            .
          </>
        }
      />
    </article>
  );
}

/* ─── The clinic file ───────────────────────────────────────────────────────────────────────────────── */

function RegimenTimeline({ entries }: { entries: readonly Entry[] }) {
  const steps = regimenSteps(entries);
  if (!steps.length)
    return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No regimen on the card yet.</p>;
  return (
    <ol aria-label="Regimen over time" className="m-0 flex list-none flex-col p-3">
      {steps.map((x, i) => {
        const now = i === steps.length - 1;
        return (
          <li key={x.entryId} className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-3">
            <span aria-hidden className="flex flex-col items-center">
              <span
                className={cx(
                  "bg-tk-surface mt-1.5 size-2.5 shrink-0 rounded-full border-2",
                  now ? "border-tk-ink" : "border-tk-line-strong",
                )}
              />
              {!now ? <span className="bg-tk-line w-px flex-1" /> : null}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5 pb-4">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-body text-tk-ink font-semibold">{x.regimen}</span>
                {now ? <Tag state="live">Current</Tag> : null}
              </span>
              <span className={cx("text-cap text-tk-ink-2", NUM)}>
                {fmtDate(x.date)} · {x.how}
                {x.line ? ` · ${x.line}` : ""}
              </span>
              {x.reason ? <span className="text-cap text-tk-ink-3">{x.reason}</span> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The file, open: what a clinician reads, in the order they ask it. */
function FileOpen({ entries }: { entries: readonly Entry[] }) {
  const s = latestSummary(entries);
  const vls = vlResults(entries);
  const visits = ofForm(entries, "visit");
  const stops = ofForm(entries, "interruption");
  const next = nextAppointment(entries);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section
          aria-label="Summary page"
          className="bg-tk-surface border-tk-line rounded-card text-ui min-w-0 border p-5"
        >
          {s ? (
            <ArtPaperSummary entries={entries} />
          ) : (
            <EmptyState
              icon={<FileTextIcon {...ICON} className="size-4" />}
              title="No summary page yet"
              body="Fill the summary page at enrolment, on the New entry view."
            />
          )}
        </section>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Regimen over time" icon={<RouteIcon {...ICON} className="size-4" />}>
            <RegimenTimeline entries={entries} />
          </Panel>
          <Panel title="Appointments">
            <div className="flex flex-col gap-1 p-3">
              <span className="text-cap text-tk-ink-3">Next appointment</span>
              <span className={cx("text-title text-tk-ink font-semibold", NUM)}>
                {next?.date ? fmtDate(next.date) : "Not set"}
              </span>
              {next ? (
                <span className="flex flex-wrap gap-1 pt-1">
                  {next.reasons.map((r) => (
                    <span
                      key={r}
                      className="bg-tk-sunk text-tk-ink text-cap rounded-mark px-1.5 py-0.5 font-medium"
                    >
                      {r}
                    </span>
                  ))}
                </span>
              ) : null}
              <span className="text-cap text-tk-ink-3 pt-1">
                {next ? `Set at the visit of ${fmtDate(next.setOn)}. ` : "No visit yet. "}Whether a
                visit was kept is not judged here.
              </span>
            </div>
          </Panel>
        </div>
      </div>

      <Panel title="Viral load results" count={vls.length}>
        <DataTable
          label="Viral load results"
          rowKey={(r) => r.entryId}
          rows={vls}
          empty={<p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No viral load on the card.</p>}
          columns={[
            { key: "taken", head: "Date taken", primary: true, cell: (r) => fmtDate(r.taken) },
            { key: "result", head: "Result", cell: (r) => r.result || "Not recorded" },
            {
              key: "copies",
              head: "Copies/ml",
              align: "right",
              cell: (r) => r.copies || <span className="text-tk-ink-3">Not given</span>,
            },
            { key: "visit", head: "Recorded at the visit of", cell: (r) => fmtDate(r.visit) },
          ]}
        />
        <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
          As the laboratory gave them. No threshold is applied and no result is coloured: reading
          them is the clinician’s.
        </p>
      </Panel>

      <Panel title="Visits" count={visits.length}>
        <DataTable
          label="Visits"
          rowKey={(e) => e.id}
          rows={[...visits].reverse()}
          empty={<p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No visit on the card yet.</p>}
          columns={[
            {
              key: "date",
              head: "Date",
              primary: true,
              cell: (e) => fmtDate(str(e.values, "visitDate")),
            },
            {
              key: "wt",
              head: "Weight",
              align: "right",
              cell: (e) =>
                str(e.values, "weight") ? (
                  `${str(e.values, "weight")} kg`
                ) : (
                  <span className="text-tk-ink-3">Not weighed</span>
                ),
            },
            { key: "stage", head: "Stage", cell: (e) => V(e, "stage") || "Not recorded" },
            { key: "tb", head: "TB status", cell: (e) => V(e, "tbStatus") || "Not recorded" },
            {
              key: "arv",
              head: "Regimen · adherence",
              cell: (e) =>
                [
                  V(e, "regimen"),
                  V(e, "adherence") && `adherence ${V(e, "adherence").toLowerCase()}`,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Not recorded",
            },
            {
              key: "pills",
              head: "Pills · days",
              cell: (e) =>
                str(e.values, "arvPills")
                  ? `${str(e.values, "arvPills")} · ${str(e.values, "arvDays") || "?"} days`
                  : "Not recorded",
            },
            { key: "dsdm", head: "DSDM", cell: (e) => V(e, "dsdm") || "Not recorded" },
            {
              key: "next",
              head: "Next appointment",
              cell: (e) =>
                str(e.values, "returnDate") ? fmtDate(str(e.values, "returnDate")) : "Not set",
            },
            {
              key: "by",
              head: "Clinician",
              cell: (e) => str(e.values, "clinician") || "Not recorded",
            },
          ]}
        />
      </Panel>

      <Panel title="Treatment interruptions" count={stops.length}>
        {stops.length ? (
          <Lines label="Treatment interruptions">
            {[...stops].reverse().map((e) => (
              <Line
                key={e.id}
                title={`${V(e, "tiType") || "Treatment"} · ${V(e, "tiKind") || "interrupted"} · ${fmtDate(str(e.values, "tiDate"))}`}
                note={[
                  str(e.values, "tiWhy"),
                  str(e.values, "tiRestart")
                    ? `Restarted ${fmtDate(str(e.values, "tiRestart"))}`
                    : "No restart recorded",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
          </Lines>
        ) : (
          <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No interruption on the card.</p>
        )}
      </Panel>
    </div>
  );
}

/** The summary page as a sheet, on screen. */
function ArtPaperSummary({ entries }: { entries: readonly Entry[] }) {
  const s = latestSummary(entries)!;
  const v = s.values;
  return (
    <div className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker={`Summary page · saved ${s.savedAt} by ${s.savedBy}`}
        title={FILE_WORD}
        number={`Clinic # ${str(v, "clinicNo") || "not recorded"}`}
        ids={[
          { label: "ART patient no.", value: str(v, "artNo") || <NotRecorded /> },
          {
            label: "Enrollment into HIV care",
            value: str(v, "enrolDate") ? fmtDate(str(v, "enrolDate")) : <NotRecorded />,
          },
          {
            label: "At ART start",
            value: str(v, "artStart") ? fmtDate(str(v, "artStart")) : <NotRecorded />,
          },
        ]}
      />
      {formSections("summary").map((sec) => (
        <SheetSection key={sec.id} title={sec.title} source={srcWord(sec.src)}>
          {FIELDS.filter(
            (f) =>
              f.section === sec.id &&
              !["clinicNo", "artNo", "enrolDate", "artStart"].includes(f.key) &&
              (!f.show || f.show(v)),
          ).map((f) => (
            <Attr key={f.key} label={f.label} wide={f.kind === "long" || f.kind === "multi"}>
              <SheetValue f={f} v={v} blank={false} />
            </Attr>
          ))}
        </SheetSection>
      ))}
    </div>
  );
}

/** The clinic file: closed until opened with a reason, then read in full. */
export function ArtFile({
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
        icon={<FileTextIcon {...ICON} className="size-4" />}
        title="No entries on this card yet"
        body="Start with the summary page on the New entry view."
      />
    );
  if (!reveal.isShown(FILE))
    return (
      <section className="bg-tk-surface border-tk-line rounded-card flex flex-col items-center gap-3 border px-6 py-10 text-center">
        <span className="bg-tk-sunk text-tk-ink-2 rounded-card flex size-10 items-center justify-center">
          <FolderLockIcon {...ICON} className="size-5" />
        </span>
        <span className="text-title text-tk-ink font-semibold">The clinic file is closed</span>
        <span className="text-ui text-tk-ink-2 max-w-md">
          {entries.length} entries since {fmtDate(entryDate(entries[0]!))}. The card shows HIV
          status, so it opens only with a reason, and each opening is logged.
        </span>
        <Button
          tone="primary"
          icon={<FolderOpenIcon {...ICON} className="size-4" />}
          onClick={() => reveal.ask(FILE, FILE_WORD, where)}
        >
          Open the file
        </Button>
      </section>
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
          <FolderOpenIcon {...ICON} className="size-3.5" />
          File open. Close it when you step away.
        </span>
        <Button size="s" onClick={() => reveal.hide(FILE, FILE_WORD, where)}>
          Close the file
        </Button>
      </div>
      <div className="animate-tk-swap motion-reduce:animate-none">
        <FileOpen entries={entries} />
      </div>
    </div>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as ArtForm | undefined;
  return (
    <>
      <SavedTimeline
        title="Saved entries"
        items={[...entries].reverse().map((x) => ({
          id: x.id,
          title: entryWord(x),
          meta: `Saved ${x.savedAt} by ${x.savedBy}`,
          onOpen: () => setOpenId(x.id),
        }))}
        empty="No entries saved on this card yet."
        foot={`A saved entry is never changed: a correction is a new entry. ${SENSITIVE_KEYS.length} fields name HIV care or treatment outright and stay hidden until the file is opened.`}
      />
      <EntryDialog
        open={!!e}
        title={e ? entryWord(e) : "Entry"}
        description={e ? `${SAMPLE_PATIENT.name} · saved ${e.savedAt} by ${e.savedBy}` : ""}
        sections={form ? formSections(form) : []}
        fields={form ? formFields(form) : []}
        values={e?.values ?? {}}
        hide={!reveal.isShown(FILE)}
        onShow={() => reveal.ask(FILE, FILE_WORD, "Saved entry")}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

/* ─── The workbench page ────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "file" | "print";
const STAFF = "Mugisha Ronald";
const AGE_NOW = ageOn(SAMPLE_PATIENT.born, DEMO_TODAY);

const startDraft = (form: ArtForm): Values => ({
  ...baseValues(AGE_NOW),
  ...(form === "visit"
    ? { visitDate: DEMO_TODAY, clinician: STAFF }
    : form === "regimen"
      ? { rcDate: DEMO_TODAY }
      : form === "summary"
        ? { enrolDate: DEMO_TODAY, siteDate: DEMO_TODAY }
        : {}),
});
const DRAFTS = (): Record<ArtForm, Values> => ({
  summary: startDraft("summary"),
  visit: startDraft("visit"),
  regimen: startDraft("regimen"),
  interruption: startDraft("interruption"),
});

/** One form of the card, filled: the form, its problems, and the save. */
function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: ArtForm;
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
        intro="Fields from the 2019 ACP 003 forms as UgandaEMR records them and, where those are silent, the 122a encounter page that follows the paper card’s visit row; the lines below list which source each section is from. Regimen names are the sources’ lists, not a recommendation."
      />
    </>
  );
}

export function ArtWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<ArtForm>("visit");
  const [drafts, setDrafts] = useState<Record<ArtForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [paper, setPaper] = useState<"blank" | "filled">("blank");
  const reveal = useFileReveal(STAFF);

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, artChecks);
  const def = formOf(form)!;
  const fresh = () => {
    setDrafts((d) => ({ ...d, [form]: startDraft(form) }));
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
    say(`${def.title} saved to the card.`);
  };

  const open = reveal.isShown(FILE);
  const hide = paper === "filled" && !open;
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${FILE_WORD}`
      : `${FILE_WORD} · blank`;

  return (
    <div className="flex flex-col gap-5">
      <ArtPatientBar patient={SAMPLE_PATIENT} entries={entries} />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New entry" },
          { value: "file", label: "Clinic file", count: entries.length },
          { value: "print", label: "Print" },
        ]}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Segments<ArtForm>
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
            <History entries={entries} reveal={reveal} />
            <RevealLog items={reveal.log} empty={LOG_EMPTY} />
          </FillAside>
        </div>
      ) : view === "file" ? (
        <div className="@container flex flex-col gap-6">
          <Notice>
            The HIV care/ART card is held at the clinic in the patient’s file, and the registers are
            filled from it (HMIS 080, 081); the patient does not carry it. This is the file as a
            clinician opens it.
          </Notice>
          <ArtFile entries={entries} reveal={reveal} where="Clinic file" />
          <RevealLog items={reveal.log} empty={LOG_EMPTY} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"blank" | "filled">
              label="Which card"
              value={paper}
              onChange={setPaper}
              options={[
                { value: "blank", label: "Blank card" },
                { value: "filled", label: "Filled from the file" },
              ]}
            />
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {hide ? (
                <Button onClick={() => reveal.ask(FILE, FILE_WORD, "Print")}>Open the file</Button>
              ) : null}
              <Button
                tone="primary"
                icon={<PrinterIcon {...ICON} className="size-4" />}
                disabledReason={
                  hide ? "Open the file first: the printed card carries it" : undefined
                }
                onClick={() => window.print()}
              >
                Print the card
              </Button>
            </span>
          </div>
          <Notice>
            A4. Tether’s layout of the card’s fields: the summary page, then the regimen changes,
            every visit and the interruptions as ruled rows. Paper cannot hide a field, so each
            conditional one prints its rule beside its label.
          </Notice>
          <PrintPreview paper="A4" head={head}>
            <ArtPaper
              patient={SAMPLE_PATIENT}
              entries={entries}
              blank={paper === "blank"}
              hide={hide}
            />
          </PrintPreview>
          {hide ? null : (
            <PrintCopy paper="A4" head={head}>
              <ArtPaper
                patient={SAMPLE_PATIENT}
                entries={entries}
                blank={paper === "blank"}
                hide={false}
              />
            </PrintCopy>
          )}
          <RevealLog items={reveal.log} empty={LOG_EMPTY} />
        </div>
      )}
      {reveal.dialog}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** The clinic file over a fixed set of entries, with its own reveal and log. */
export function ArtFileDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = useFileReveal("Library viewer");
  return (
    <div className="@container flex flex-col gap-3">
      <ArtFile entries={entries} reveal={reveal} where="Library" />
      {reveal.log.length ? <RevealLog items={reveal.log} empty={LOG_EMPTY} /> : null}
      {reveal.dialog}
    </div>
  );
}

/** The printed card in its preview: blank, or filled with the file closed. */
export function ArtPaperDemo({ blank }: { blank: boolean }) {
  return (
    <PrintPreview
      paper="A4"
      head={blank ? `${FILE_WORD} · blank` : `${SAMPLE_PATIENT.name} · ${FILE_WORD}`}
    >
      <ArtPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} hide={!blank} />
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown. */
export function ArtFormDemo({ form, values }: { form: ArtForm; values: Values }) {
  const [v, setV] = useState<Values>({ ...baseValues(AGE_NOW), ...values });
  const fields = formFields(form);
  const problems = validate(fields, clean(fields, v), DEMO_TODAY, artChecks);
  return (
    <CardForm
      sections={formSections(form)}
      fields={fields}
      values={v}
      onChange={setV}
      problems={problems}
      showAll
      srcWord={srcWord}
    />
  );
}
