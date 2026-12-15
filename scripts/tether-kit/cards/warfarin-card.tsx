/**
 * The anticoagulation (warfarin) card: one record kept over many INR visits, four views. The fill desk
 * (registration once, a visit at every INR check); the card on screen, with the INR by visit as an ink graph and
 * every visit as a row; the dose diary the patient keeps, landscape, front and back; and both printed in Tether's
 * own layout, filled or blank.
 *
 * Warfarin is a high-alert medicine. Tether never computes, suggests, checks or adjusts a dose: a dose is only the
 * clinician's words, shown as typed. There is no dosing algorithm and no threshold. The INR is ink: never coloured
 * and never flagged in or out of range. The prescriber's written target can be drawn as a neutral band, labelled
 * with whose it is, and is off until asked for. The structure follows the NHS oral anticoagulant record book (the
 * "yellow book"); the clinical content is the Uganda Clinical Guidelines' (2023). No Ugandan card was found. Data
 * and rules: `warfarin-data.ts`. Not CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { InrPoint, WfForm, WfPatient } from "./warfarin-data";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIcon,
  CalendarClockIcon,
  ChartLineIcon,
  ClipboardListIcon,
  IdCardIcon,
  MapPinIcon,
  NotebookPenIcon,
  PillIcon,
  PrinterIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { Banner, Button, cx, EmptyState, ICON, Notice, NUM, Tag } from "@/components/tether-kit";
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
  IdentityHeader,
  LandscapeCard,
  CardLine as Line,
  CardLines as Lines,
  NotRecorded,
  CardPanel as Panel,
  PAPER_STYLE,
  SavedTimeline,
  SegControl as Segments,
  SheetHead,
  SheetSection,
  SheetValue,
  SignOff,
  CardTabs as Views,
  WriteLine,
} from "./card-ui";
import {
  DEMO_TODAY,
  diaryDays,
  entryDate,
  fieldOf,
  FIELDS,
  formFields,
  FORMS,
  formSections,
  inOrder,
  inrSeries,
  latestDose,
  nextInr,
  registration,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SAMPLE_PATIENT,
  SOURCES,
  strengthsNow,
  visits,
  weekday,
  wfChecks,
  writtenTarget,
} from "./warfarin-data";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const WF_SRC_WORD: Record<string, string> = {
  ucg2023: "Uganda Clinical Guidelines 2023, 4.1.1, 4.1.5, 11.1.2",
  yellowBook: "NHS oral anticoagulant record book (structure only)",
  ugServices: "Warfarin services in Uganda (PLoS ONE, 2020)",
  ugCard: "Ugandan anticoagulation card (not found)",
};
const srcWord = (id: string) => WF_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);

/** The words every dose is shown under. */
const DOSE_RULE =
  "As written by the clinician. Tether never computes, suggests, checks or adjusts a warfarin dose.";

/** One entry in words: "INR visit · INR 2.7 · 14 Dec 2026". */
function entryWord(e: Entry) {
  const form = formOf(e.form)?.title ?? "Entry";
  const inr = e.form === "visit" ? str(e.values, "inr") : "";
  return `${form} · ${inr ? `INR ${inr} · ` : ""}${fmtDate(entryDate(e))}`;
}

/* ─── Not CSO-signed: shown on every view ───────────────────────────────────────────────────────────── */

/** The high-alert label: prominent, plain, never dismissed. */
export function WfSafetyBanner() {
  return (
    <Banner
      title="Prototype, not CSO-signed · warfarin is a high-alert medicine"
      icon={<TriangleAlertIcon {...ICON} className="text-tk-ink size-4" />}
    >
      <span className="text-cap text-tk-ink-2">
        Tether never computes, suggests, checks or adjusts a dose. Every dose on this card is the
        clinician’s words, as typed. No INR is marked in or out of range.
      </span>
    </Banner>
  );
}

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what the clinic asks first: the latest INR, the target as written, the dose written, next INR. */
export function WfPatientBar({
  patient,
  entries,
}: {
  patient: WfPatient;
  entries: readonly Entry[];
}) {
  const r = registration(entries);
  const rv: Values = r?.values ?? {};
  const inr = inrSeries(entries).at(-1);
  const target = writtenTarget(entries);
  const dose = latestDose(entries);
  const next = nextInr(entries);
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
          text: r ? (
            <span>
              Clinic no. <span className="font-tk-mono">{str(rv, "clinicNo") || "not given"}</span>
              {str(rv, "startDate") ? ` · warfarin since ${fmtDate(str(rv, "startDate"))}` : ""}
            </span>
          ) : (
            "Not registered yet"
          ),
        },
        {
          icon: <MapPinIcon {...ICON} className="size-3.5" />,
          text: `${patient.address}, ${patient.district}`,
        },
      ]}
      place={{
        title: SAMPLE_FACILITY.healthUnit,
        note: `${SAMPLE_FACILITY.clinic} · warfarin card`,
      }}
      badge={{ icon: <ActivityIcon {...ICON} className="size-3" />, label: "Warfarin card" }}
      trail={{
        label: "Registration and INR visits, oldest first",
        points: inOrder(entries).map((e) => ({
          date: entryDate(e),
          kind: e.form === "visit" ? ("visit" as const) : ("other" as const),
          label: formOf(e.form)?.title ?? "Entry",
        })),
      }}
      tiles={[
        {
          icon: <ChartLineIcon {...ICON} className="size-3.5" />,
          label: "Latest INR",
          value: inr ? String(inr.value) : "Not recorded",
          note: inr ? fmtDate(inr.on) : undefined,
        },
        {
          icon: <ClipboardListIcon {...ICON} className="size-3.5" />,
          label: "Target INR, as written",
          value: target ? target.words : "Not written",
          note: target ? `By ${target.by || "the prescriber"}` : undefined,
        },
        {
          icon: <PillIcon {...ICON} className="size-3.5" />,
          label: "Dose",
          value: dose ? "As written, see the card" : "None written",
          note: dose ? `Written ${fmtDate(dose.on)} by ${dose.by}` : undefined,
        },
        {
          icon: <CalendarClockIcon {...ICON} className="size-3.5" />,
          label: "Next INR",
          value: next ? fmtDate(next.date) : "Not set",
          note: next ? `${weekday(next.date)} · given ${fmtDate(next.setOn)}` : undefined,
        },
      ]}
    />
  );
}

/* ─── INR by visit: the graph ───────────────────────────────────────────────────────────────────────── */

/** The width the graph is drawn at: its container's, so its text keeps one size on a phone and on a desk. */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([x]) => {
      const next = Math.round(x?.contentRect.width ?? 0);
      if (next > 0) setW(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, w };
}

const dayNo = (iso: string) => Math.round(new Date(`${iso}T00:00:00Z`).getTime() / 86_400_000);
const shortDate = (iso: string) => fmtDate(iso).split(" ").slice(0, 2).join(" ");

/**
 * The INR by visit, oldest on the left, placed by date: every result a filled dot, joined, its figure above, the
 * latest ringed. Ink only: no colour, no flag. With `band`, the prescriber's written target as a plain grey band
 * labelled with whose it is; no result is marked against it.
 */
export function InrGraph({
  points,
  band,
  height = 240,
}: {
  points: readonly InrPoint[];
  band?: { lo: number; hi: number; words: string; by: string } | null;
  height?: number;
}) {
  const { ref, w } = useWidth(640);
  if (!points.length)
    return (
      <NotRecorded words="No INR result on the card yet: the graph starts at the first one." />
    );
  const values = points.map((p) => p.value).concat(band ? [band.lo, band.hi] : []);
  const step = 0.5;
  const lo = Math.max(0, Math.floor((Math.min(...values) - 0.3) / step) * step);
  const hi = Math.ceil((Math.max(...values) + 0.3) / step) * step;
  const L = 36;
  const R = band ? 60 : 12;
  const T = 20;
  const B = 30;
  const IN = 20;
  const a = dayNo(points[0]!.on);
  const b = dayNo(points.at(-1)!.on);
  const x = (iso: string) =>
    b > a ? L + IN + ((dayNo(iso) - a) / (b - a)) * (w - L - R - 2 * IN) : (L + w - R) / 2;
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (height - T - B);
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Number(t.toFixed(1)));
  const every = Math.max(1, Math.ceil((points.length * 52) / Math.max(w - L - R, 1)));
  const roomy = (w - L - R - 2 * IN) / Math.max(points.length - 1, 1) >= 34;
  const path = points
    .map((p, i) => `${i ? "L" : "M"}${x(p.on).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");
  const last = points.at(-1)!;
  const summary = `INR at ${points.length} ${points.length === 1 ? "visit" : "visits"}, ${fmtDate(points[0]!.on)} to ${fmtDate(last.on)}: ${points
    .map((p) => `${shortDate(p.on)} ${p.value}`)
    .join(
      ", ",
    )}.${band ? ` Target as written by ${band.by || "the prescriber"}: ${band.words}.` : ""}`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div ref={ref} className="w-full min-w-0">
        <svg
          width={w}
          height={height}
          viewBox={`0 0 ${w} ${height}`}
          role="img"
          aria-label={summary}
          className="text-tk-ink block max-w-full"
          style={{ fontSize: 11 }}
        >
          {band ? (
            <g>
              <rect
                x={L}
                width={Math.max(w - L - R, 0)}
                y={y(band.hi)}
                height={Math.max(y(band.lo) - y(band.hi), 0)}
                fill="var(--tk-sunk)"
              />
              <text x={w - R + 6} y={y(band.hi)} dy="0.35em" fill="var(--tk-ink-3)">
                {band.words.split("–")[1] ?? band.hi}
              </text>
              <text x={w - R + 6} y={y(band.lo)} dy="0.35em" fill="var(--tk-ink-3)">
                {band.words.split("–")[0] ?? band.lo}
              </text>
              <text
                x={w - R + 6}
                y={(y(band.hi) + y(band.lo)) / 2}
                dy="0.35em"
                fill="var(--tk-ink-3)"
              >
                target
              </text>
            </g>
          ) : null}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={L} x2={w - R} y1={y(t)} y2={y(t)} stroke="var(--tk-line)" strokeWidth="1" />
              <text
                x={L - 6}
                y={y(t)}
                dy="0.35em"
                textAnchor="end"
                fill="var(--tk-ink-3)"
                className="tabular-nums"
              >
                {t.toFixed(1)}
              </text>
            </g>
          ))}
          {points.length > 1 ? (
            <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
          ) : null}
          {points.map((p, i) => {
            const cx = x(p.on);
            const cy = y(p.value);
            const isLast = i === points.length - 1;
            return (
              <g key={p.id}>
                {isLast ? <circle cx={cx} cy={cy} r="9" fill="var(--tk-line)" /> : null}
                <circle
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="currentColor"
                  stroke="var(--tk-surface)"
                  strokeWidth="1.5"
                />
                {roomy || isLast ? (
                  <text
                    x={cx}
                    y={cy - 10}
                    textAnchor="middle"
                    fill="currentColor"
                    fontWeight={600}
                    className="tabular-nums"
                  >
                    {p.value}
                  </text>
                ) : null}
                {i % every === 0 || isLast ? (
                  <text x={cx} y={height - 10} textAnchor="middle" fill="var(--tk-ink-3)">
                    {shortDate(p.on)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
      <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
        <li className="inline-flex items-center gap-1.5">
          <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
            <circle cx="5" cy="5" r="4" fill="var(--tk-ink)" />
          </svg>
          INR result, joined
        </li>
        <li className="text-tk-ink-3">Latest ringed · placed by date</li>
        {band ? (
          <li className="text-tk-ink-3 inline-flex flex-wrap items-center gap-1.5">
            <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
              <rect width="10" height="10" fill="var(--tk-sunk)" stroke="var(--tk-line)" />
            </svg>
            Band: target {band.words} as written by {band.by || "the prescriber"}. No result is
            marked against it.
          </li>
        ) : null}
      </ul>
    </div>
  );
}

/* ─── Visits as rows ────────────────────────────────────────────────────────────────────────────────── */

/** A dose as the clinician wrote it: the words, kept as typed, with the rule underneath on screen. */
function DoseWritten({ text, rule }: { text: string; rule?: boolean }) {
  if (!text) return <NotRecorded words="No dose written" />;
  return (
    <span className="flex flex-col gap-[0.15em]">
      <span className="break-words whitespace-pre-line">{text}</span>
      {rule ? <span className="text-tk-ink-3 text-[0.85em]">{DOSE_RULE}</span> : null}
    </span>
  );
}

const sinceWords = (v: Values) =>
  [
    str(v, "doseTaken") && `Took: ${str(v, "doseTaken")}`,
    str(v, "missed") && `Missed: ${str(v, "missed")}`,
    str(v, "bleeding") &&
      `${str(v, "bleeding")}${str(v, "bleedingNote") ? `: ${str(v, "bleedingNote")}` : ""}`,
    str(v, "changes") && `New: ${str(v, "changes")}`,
  ].filter(Boolean) as string[];

/** The visit columns, shared by the screen and the sheet. */
const VISIT_COLS: readonly {
  head: string;
  cell: (e: Entry) => ReactNode;
  width?: string;
}[] = [
  { head: "Date", cell: (e) => fmtDate(entryDate(e)) },
  {
    head: "INR",
    cell: (e) => (
      <span className="flex flex-col">
        <span className="font-semibold">
          {str(e.values, "inr") || <NotRecorded words="Not done" />}
        </span>
        {str(e.values, "inrWhere") ? (
          <span className="text-tk-ink-3">{str(e.values, "inrWhere")}</span>
        ) : null}
      </span>
    ),
  },
  {
    head: "Since the last visit, as she told it",
    width: "w-[26%]",
    cell: (e) => {
      const l = sinceWords(e.values);
      return l.length ? (
        <span className="flex flex-col gap-[0.1em]">
          {l.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </span>
      ) : (
        <NotRecorded words="Not asked" />
      );
    },
  },
  {
    head: "Dose until the next INR, as written",
    width: "w-[24%]",
    cell: (e) => (
      <span className="flex flex-col gap-[0.15em]">
        <DoseWritten text={str(e.values, "doseWritten")} />
        {str(e.values, "strengthNow") ? (
          <span className="text-tk-ink-3">Tablets: {str(e.values, "strengthNow")}</span>
        ) : null}
      </span>
    ),
  },
  {
    head: "Next INR",
    cell: (e) =>
      str(e.values, "nextInr") ? (
        fmtDate(str(e.values, "nextInr"))
      ) : (
        <NotRecorded words="Not given" />
      ),
  },
  { head: "Clinician", cell: (e) => str(e.values, "clinician") || e.savedBy },
];

/** Every INR visit as a row, oldest first, as on the record book's pages. */
export function VisitTable({
  entries,
  blank,
  rows = 10,
}: {
  entries: readonly Entry[];
  blank?: boolean;
  rows?: number;
}) {
  const list = blank ? [] : visits(entries);
  const th = "text-tk-ink-3 px-[0.35em] py-[0.35em] text-left align-bottom font-normal";
  return (
    <table aria-label="INR visits" className="w-full table-fixed border-collapse text-[0.86em]">
      <thead>
        <tr className="border-tk-ink-2 border-b">
          {VISIT_COLS.map((c) => (
            <th key={c.head} scope="col" className={cx(th, c.width)}>
              {c.head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {blank
          ? Array.from({ length: rows }, (_, i) => (
              <tr key={i} className="border-tk-line h-[2.8em] border-b">
                {VISIT_COLS.map((c) => (
                  <td key={c.head} />
                ))}
              </tr>
            ))
          : list.map((e) => (
              <tr key={e.id} className="border-tk-line break-inside-avoid border-b">
                {VISIT_COLS.map((c) => (
                  <td
                    key={c.head}
                    className={cx("px-[0.35em] py-[0.4em] align-top break-words", NUM)}
                  >
                    {c.cell(e)}
                  </td>
                ))}
              </tr>
            ))}
        {!blank && !list.length ? (
          <tr>
            <td colSpan={VISIT_COLS.length} className="text-tk-ink-3 px-[0.35em] py-[0.5em]">
              No INR visit on the card yet.
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}

/** The visits for a narrow screen: one line each, newest first, the same facts in words. */
function VisitLines({ entries }: { entries: readonly Entry[] }) {
  const rows = visits(entries).reverse();
  if (!rows.length) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No visit yet.</p>;
  return (
    <Lines label="INR visits">
      {rows.map((e) => {
        const v = e.values;
        return (
          <Line
            key={e.id}
            title={`${fmtDate(entryDate(e))} · ${str(v, "inr") ? `INR ${str(v, "inr")}` : "INR not done"}`}
            note={[
              str(v, "inrWhere"),
              ...sinceWords(v),
              str(v, "doseWritten") && `Dose, as written: ${str(v, "doseWritten")}`,
              str(v, "strengthNow") && `Tablets: ${str(v, "strengthNow")}`,
              str(v, "nextInr") && `Next INR ${fmtDate(str(v, "nextInr"))}`,
              `By ${str(v, "clinician") || e.savedBy}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        );
      })}
    </Lines>
  );
}

/* ─── The card on screen ────────────────────────────────────────────────────────────────────────────── */

const REG_KEYS = [
  "indication",
  "startedWhere",
  "targetBy",
  "startDate",
  "duration",
  "strengths",
  "interacting",
  "interactingOther",
  "conditions",
  "regNotes",
];

function Registration({ entries }: { entries: readonly Entry[] }) {
  const r = registration(entries);
  if (!r) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No registration saved yet.</p>;
  const v = r.values;
  const target = writtenTarget(entries);
  const keys = REG_KEYS.filter((k) => {
    const f = fieldOf(k);
    return !f.show || f.show(v);
  });
  return (
    <div className="@container px-3 py-3">
      <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-cap text-tk-ink-3">Target INR range, as written</dt>
          <dd className="text-tk-ink m-0 font-medium">
            {target ? (
              <span className={NUM}>{target.words}</span>
            ) : (
              <NotRecorded words="Not written" />
            )}
          </dd>
        </div>
        {keys.map((k) => (
          <div key={k} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-cap text-tk-ink-3">{fieldOf(k).label}</dt>
            <dd className="text-tk-ink m-0 font-medium">
              <SheetValue f={fieldOf(k)} v={v} blank={false} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The card as the clinic reads it: the INR over time, the dose written last, the registration, the visits. */
export function WfCard({
  entries,
  band,
  onBand,
}: {
  entries: readonly Entry[];
  band: boolean;
  onBand: (on: boolean) => void;
}) {
  if (!entries.length)
    return (
      <EmptyState
        icon={<ActivityIcon {...ICON} className="size-4" />}
        title="No entries on this card yet"
        body="Start with the registration on the New entry view, then the first INR visit: the graph starts at the first result."
      />
    );
  const target = writtenTarget(entries);
  const dose = latestDose(entries);
  return (
    <div className="@container flex flex-col gap-6">
      <Panel
        title="INR by visit"
        icon={<ChartLineIcon {...ICON} className="size-4" />}
        aside="Each result as reported"
        actions={
          target ? (
            <Segments<"off" | "on">
              label="Target band"
              value={band ? "on" : "off"}
              onChange={(x) => onBand(x === "on")}
              options={[
                { value: "off", label: "No band" },
                { value: "on", label: "Target as written" },
              ]}
            />
          ) : null
        }
        pad
      >
        <div className="text-ui text-tk-ink flex flex-col gap-3">
          <InrGraph points={inrSeries(entries)} band={band ? target : null} />
          {band && target ? (
            <Notice>
              The band is the target {target.words} as written by {target.by || "the prescriber"} on{" "}
              {fmtDate(target.on)}. It is drawn in grey and the card marks no result as in or out of
              it; reading the INR against the target is the clinician’s.
            </Notice>
          ) : null}
        </div>
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-2">
        <Panel
          title="Dose until the next INR"
          icon={<PillIcon {...ICON} className="size-4" />}
          aside="As written, latest"
          pad
        >
          {dose ? (
            <div className="text-ui text-tk-ink flex flex-col gap-2">
              <DoseWritten text={dose.text} />
              <span className="text-cap text-tk-ink-3">
                Written {fmtDate(dose.on)} by {dose.by}
                {dose.until ? ` · until the INR on ${fmtDate(dose.until)}` : ""}
                {strengthsNow(entries).length
                  ? ` · tablets: ${strengthsNow(entries).join(", ")}`
                  : ""}
              </span>
              <span className="text-cap text-tk-ink-2">{DOSE_RULE}</span>
            </div>
          ) : (
            <NotRecorded words="No dose written on this card yet." />
          )}
        </Panel>
        <Panel title="Registration" icon={<IdCardIcon {...ICON} className="size-4" />}>
          <Registration entries={entries} />
        </Panel>
      </div>
      <Panel
        title="INR visits"
        count={visits(entries).length}
        icon={<ClipboardListIcon {...ICON} className="size-4" />}
      >
        <div className="hidden @4xl:block">
          <div className="text-ui text-tk-ink px-3 py-2">
            <VisitTable entries={entries} />
          </div>
        </div>
        <div className="@4xl:hidden">
          <VisitLines entries={entries} />
        </div>
      </Panel>
    </div>
  );
}

/* ─── The patient's dose diary: landscape, two faces in em ──────────────────────────────────────────── */

/** The front: who, the dose as the clinician wrote it, the tablets, and the next INR. */
export function DiaryFront({
  patient,
  entries,
  blank,
  paper,
}: {
  patient: WfPatient;
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const dose = blank ? null : latestDose(entries);
  const next = blank ? null : nextInr(entries);
  const target = blank ? null : writtenTarget(entries);
  const tabs = blank ? [] : strengthsNow(entries);
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  return (
    <LandscapeCard
      paper={paper}
      label="Warfarin dose diary, front"
      kicker={`${SAMPLE_FACILITY.healthUnit} · cardiac clinic`}
      title="Warfarin dose diary"
      emblem={<NotebookPenIcon {...ICON} className="size-[1.15em]" />}
      corner={
        <Corner label="Clinic no." stamp>
          <span>{blank ? "__________" : str(v, "clinicNo") || "Not given"}</span>
        </Corner>
      }
      columns={[
        <dl key="who" className="m-0 flex flex-col gap-[0.55em]">
          <div className="flex min-w-0 flex-col">
            <dt className="text-tk-ink-3 text-[0.78em]">Name</dt>
            <dd className="m-0 text-[1.15em] leading-snug font-semibold">{w(patient.name)}</dd>
          </div>
          <Attr label="Hospital no.">{w(<span className="font-tk-mono">{patient.id}</span>)}</Attr>
          <Attr label="Tablets">
            {blank ? <WriteLine /> : tabs.length ? tabs.join(", ") : <NotRecorded />}
          </Attr>
        </dl>,
        <div key="dose" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">
            {dose ? `Dose written ${fmtDate(dose.on)}` : "Dose, as written by the clinician"}
          </span>
          {blank ? (
            <span className="flex flex-col gap-[0.6em] pt-[0.2em]">
              <WriteLine />
              <WriteLine />
              <WriteLine />
            </span>
          ) : dose ? (
            <span className="text-[0.95em] font-medium">
              <DoseWritten text={dose.text} />
            </span>
          ) : (
            <NotRecorded words="None written" />
          )}
          <span className="text-tk-ink-3 text-[0.7em]">
            Take only what the clinic wrote. Tick each day on the back. Bring this card and your
            tablets to every INR.
          </span>
        </div>,
        <div
          key="next"
          className="bg-tk-sunk rounded-card flex flex-1 flex-col gap-[0.25em] px-[0.9em] py-[0.75em]"
        >
          <span className="text-tk-ink-3 text-[0.78em]">Next INR</span>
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
            </>
          ) : (
            <NotRecorded words="Not given yet" />
          )}
        </div>,
      ]}
      foot={[
        { label: "Target INR, as written", value: target ? target.words : undefined },
        { label: "Clinician", value: dose?.by },
        { label: "Signature" },
      ]}
    />
  );
}

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const mondayFirst = (iso: string) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;

/** The back: one box a day from this visit to the day before the next INR, to tick when taken. No dose per day. */
export function DiaryBack({
  entries,
  blank,
  paper,
}: {
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const dose = blank ? null : latestDose(entries);
  const { days, more } = dose ? diaryDays(dose.on, dose.until) : { days: [], more: false };
  const lead = days.length ? mondayFirst(days[0]!) : 0;
  const cells: (string | null)[] = blank
    ? Array.from({ length: 35 }, () => null)
    : [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const th = "text-tk-ink-3 px-[0.2em] py-[0.2em] text-center font-normal";
  return (
    <LandscapeCard
      paper={paper}
      label="Warfarin dose diary, back"
      kicker="Tick the box on each day you took the dose written on the front"
      title="Days until the next INR"
      columns={[
        <div key="grid" className="flex min-w-0 flex-col gap-[0.3em]">
          <table
            aria-label="Days until the next INR"
            className="w-full table-fixed border-collapse text-[0.82em]"
          >
            <thead>
              <tr className="border-tk-ink-2 border-b">
                {WEEK.map((d) => (
                  <th key={d} scope="col" className={th}>
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((wk, i) => (
                <tr key={i} className="border-tk-line border-b">
                  {wk.map((d, j) => (
                    <td key={j} className={cx("px-[0.2em] py-[0.2em] align-top", NUM)}>
                      {d || blank ? (
                        <span className="flex items-center justify-between gap-[0.2em]">
                          <span className="text-tk-ink-3 text-[0.85em]">
                            {d ? shortDate(d) : ""}
                          </span>
                          <span
                            aria-hidden
                            className="border-tk-ink inline-block size-[0.95em] shrink-0 rounded-[0.15em] border"
                          />
                        </span>
                      ) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <span className="text-tk-ink-3 text-[0.7em]">
            {blank
              ? "Write the date in each box from the visit to the day before the next INR."
              : more
                ? "Five weeks shown: continue on a new card."
                : "Missed a day? Leave its box empty and tell the clinic at your next INR."}
          </span>
        </div>,
      ]}
    />
  );
}

/** The diary as the patient carries it: front and back. */
export function DoseDiary({ patient, entries }: { patient: WfPatient; entries: readonly Entry[] }) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @6xl:grid-cols-2">
        <CardFaceFrame label="Front">
          <DiaryFront patient={patient} entries={entries} blank={false} />
        </CardFaceFrame>
        <CardFaceFrame label="Back">
          <DiaryBack entries={entries} blank={false} />
        </CardFaceFrame>
      </div>
    </div>
  );
}

/* ─── Printed: the card on A4, and the diary to cut and fold ────────────────────────────────────────── */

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

/**
 * The card on A4: who; the indication, target as written, course and interactions; the INR by visit; every visit;
 * who signs. Blank, it is the card filled by hand in downtime.
 */
export function WfPaper({
  patient,
  entries,
  blank,
}: {
  patient: WfPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  const regSections = formSections("reg").filter((s) => s.id !== "client");
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic} · district ${SAMPLE_FACILITY.district}`}
        title="Anticoagulation (warfarin) card"
        number={
          blank ? "Clinic no. ________" : `Clinic no. ${str(v, "clinicNo") || "not recorded"}`
        }
        ids={[
          { label: "Name", value: w(patient.name), strong: true },
          {
            label: "Sex · age",
            value: w(`${patient.sex} · ${ageOn(patient.born, DEMO_TODAY)} years`),
          },
          { label: "Hospital no.", value: w(<span className="font-tk-mono">{patient.id}</span>) },
          { label: "Address", value: w(`${patient.address}, ${patient.district}`) },
          { label: "Phone", value: w(str(v, "phone") || <NotRecorded />) },
          { label: "Next of kin", value: w(str(v, "altPhone") || <NotRecorded />) },
          {
            label: "Card opened",
            value: w(str(v, "regDate") ? fmtDate(str(v, "regDate")) : <NotRecorded />),
          },
        ]}
      />
      <p className="text-tk-ink m-0 pt-[0.8em] text-[0.8em] font-semibold">
        High-alert medicine · not CSO-signed. Doses are the clinician’s words only; this card
        computes, suggests and checks no dose and marks no INR in or out of range.
      </p>
      {regSections.map((sec) => (
        <SheetSection key={sec.id} title={sec.title} source={srcWord(sec.src)}>
          {FIELDS.filter((f) => f.section === sec.id && (blank || !r || !f.show || f.show(v))).map(
            (f) => (
              <Attr
                key={f.key}
                label={f.label}
                note={blank ? f.showWords : undefined}
                wide={(f.options?.length ?? 0) > 5 || f.kind === "multi" || f.kind === "long"}
              >
                {!blank && !r ? (
                  <NotRecorded words="No registration saved" />
                ) : (
                  <SheetValue f={f} v={v} blank={blank} />
                )}
              </Attr>
            ),
          )}
        </SheetSection>
      ))}

      {!blank ? (
        <SheetGroup
          title="INR by visit"
          source="Target band, if drawn, as written by the prescriber"
        >
          <InrGraph points={inrSeries(entries)} band={writtenTarget(entries)} height={200} />
        </SheetGroup>
      ) : null}

      <SheetGroup title="INR visits" source={srcWord("yellowBook")}>
        <VisitTable entries={entries} blank={blank} rows={14} />
        <span className="text-tk-ink-3 text-[0.75em]">{DOSE_RULE}</span>
      </SheetGroup>

      <div className="break-inside-avoid">
        <SignOff
          items={[
            {
              label: "Clinician",
              value: blank ? "" : (latestDose(entries)?.by ?? ""),
            },
            { label: "Signature" },
            { label: "Date", value: blank ? "" : fmtDate(DEMO_TODAY) },
          ]}
          note={
            <>
              Layout is Tether’s own: no Ugandan anticoagulation card was found. Fields from:{" "}
              {SOURCES.filter((x) => x.id !== "ugCard")
                .map((x) => srcWord(x.id))
                .join(" · ")}
              . Not CSO-signed.
            </>
          }
        />
      </div>
    </article>
  );
}

/** The diary on A4: front and back at card size with cut and fold lines. */
export function DiaryPaper({
  patient,
  entries,
  blank,
}: {
  patient: WfPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article style={PAPER_STYLE} className="text-tk-ink flex flex-col gap-[0.8em]">
      <CutSlip
        title="Warfarin dose diary"
        note="Cut along the dashed line and fold on the middle line: the front outside. Each face is 90 mm wide; the back grows to fit five weeks. A new diary at every INR visit."
        faces={[
          <DiaryFront key="front" paper patient={patient} entries={entries} blank={blank} />,
          <DiaryBack key="back" paper entries={entries} blank={blank} />,
        ]}
      />
      <footer className="text-tk-ink-3 mt-[0.6em] w-full text-[0.7em]">
        Layout is Tether’s own, after the NHS record book’s structure; no Ugandan patient-held
        warfarin diary was found. The dose is the clinician’s words; not CSO-signed.
      </footer>
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries }: { entries: readonly Entry[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as WfForm | undefined;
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
        foot="A saved entry is never changed: a correction, or a new target, is a new entry."
      />
      <EntryDialog
        open={!!e}
        title={e ? entryWord(e) : "Entry"}
        description={e ? `${SAMPLE_PATIENT.name} · saved ${e.savedAt} by ${e.savedBy}` : ""}
        sections={form ? formSections(form) : []}
        fields={form ? formFields(form) : []}
        values={e?.values ?? {}}
        hide={false}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

/* ─── The workbench page ────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "card" | "diary" | "print";
const STAFF = "Akello Brenda";

const DRAFTS = (): Record<WfForm, Values> => ({
  reg: { regDate: DEMO_TODAY },
  visit: { visitDate: DEMO_TODAY },
});

const INTRO: Record<WfForm, string> = {
  reg: "No Ugandan anticoagulation card was found: the structure is the NHS oral anticoagulant record book’s (reason, target, start, duration), the interacting medicines are the Uganda Clinical Guidelines’ (2023). The target is copied exactly as the prescriber wrote it.",
  visit:
    "The INR as reported, what she tells you since the last visit, and the dose exactly as the clinician wrote it. Tether never computes, suggests, checks or adjusts a dose, and does not say whether the INR is in range.",
};

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: WfForm;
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

/** The draft visit's result on the graph, ringed as the latest: what the card will show once saved. */
function DraftGraph({ entries, draft }: { entries: readonly Entry[]; draft: Values }) {
  const withDraft: Entry[] = [
    ...entries,
    { id: "draft", savedAt: "", savedBy: "", form: "visit", values: draft },
  ];
  const pts = inrSeries(withDraft);
  if (!pts.some((p) => p.id === "draft")) return null;
  return (
    <Panel
      title="On the card"
      icon={<ChartLineIcon {...ICON} className="size-4" />}
      aside="This visit is the latest, ringed"
      pad
    >
      <div className="text-ui text-tk-ink">
        <InrGraph points={pts.slice(-6)} height={190} />
      </div>
    </Panel>
  );
}

const SAVED_WORD: Record<WfForm, string> = {
  reg: "Registration saved to the card.",
  visit:
    "INR visit saved. Give her a new dose diary with the dose as written and the next INR date.",
};

export function WfWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<WfForm>("visit");
  const [drafts, setDrafts] = useState<Record<WfForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [band, setBand] = useState(false);
  const [which, setWhich] = useState<"card" | "diary">("card");
  const [paper, setPaper] = useState<"blank" | "filled">("filled");

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, wfChecks);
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

  const name = which === "card" ? "Anticoagulation (warfarin) card" : "Warfarin dose diary";
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${name}`
      : `${name} · blank`;
  const sheet =
    which === "card" ? (
      <WfPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    ) : (
      <DiaryPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    );

  return (
    <div className="flex flex-col gap-5">
      <WfSafetyBanner />
      <WfPatientBar patient={SAMPLE_PATIENT} entries={entries} />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New entry" },
          { value: "card", label: "Card", count: entries.length },
          { value: "diary", label: "Dose diary" },
          { value: "print", label: "Print" },
        ]}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Segments<WfForm>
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
            {form === "visit" ? <DraftGraph entries={entries} draft={tidy} /> : null}
            <History entries={entries} />
          </FillAside>
        </div>
      ) : view === "card" ? (
        <WfCard entries={entries} band={band} onBand={setBand} />
      ) : view === "diary" ? (
        <div className="flex flex-col gap-3">
          <DoseDiary patient={SAMPLE_PATIENT} entries={entries} />
          <Notice>
            Her own diary, Tether’s layout after the NHS record book: the dose exactly as the
            clinician wrote it, the tablets in her hand, the next INR, and a box for each day until
            then. No dose is attached to a day; a new diary is given at every INR visit.
          </Notice>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"card" | "diary">
              label="Which card"
              value={which}
              onChange={setWhich}
              options={[
                { value: "card", label: "Clinic card" },
                { value: "diary", label: "Dose diary" },
              ]}
            />
            <Segments<"blank" | "filled">
              label="Filled or blank"
              value={paper}
              onChange={setPaper}
              options={[
                { value: "filled", label: "Her card" },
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
            {which === "card"
              ? "A4, black and white: the graph prints with the prescriber's written target as a grey band, labelled."
              : "A4, one folded diary per sheet, 90 mm wide."}
          </Notice>
          <PrintPreview paper="A4" head={head}>
            {sheet}
          </PrintPreview>
          <PrintCopy paper="A4" head={head}>
            {sheet}
          </PrintCopy>
        </div>
      )}
    </div>
  );
}

/* ─── Live states for the library ───────────────────────────────────────────────────────────────────── */

/** The card over a fixed set of entries, with its own band toggle. */
export function WfCardDemo({
  entries,
  band = false,
}: {
  entries: readonly Entry[];
  band?: boolean;
}) {
  const [on, setOn] = useState(band);
  return <WfCard entries={entries} band={on} onBand={setOn} />;
}

/** Only the graph, with its key; the band when asked for. */
export function WfGraphDemo({ entries, band }: { entries: readonly Entry[]; band?: boolean }) {
  return (
    <div className="text-ui text-tk-ink">
      <InrGraph points={inrSeries(entries)} band={band ? writtenTarget(entries) : null} />
    </div>
  );
}

/** The dose diary, front and back. */
export function WfDiaryDemo({ entries }: { entries: readonly Entry[] }) {
  return <DoseDiary patient={SAMPLE_PATIENT} entries={entries} />;
}

/** A printed card in its preview: the clinic card or the diary, filled or blank. */
export function WfPaperDemo({ which, blank }: { which: "card" | "diary"; blank: boolean }) {
  const name = which === "card" ? "Anticoagulation (warfarin) card" : "Warfarin dose diary";
  return (
    <PrintPreview paper="A4" head={blank ? `${name} · blank` : `${SAMPLE_PATIENT.name} · ${name}`}>
      {which === "card" ? (
        <WfPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      ) : (
        <DiaryPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      )}
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown; the visit form with its graph. */
export function WfFormDemo({ form, values }: { form: WfForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const tidy = clean(fields, v);
  const problems = validate(fields, tidy, DEMO_TODAY, wfChecks);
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
        {form === "visit" ? <DraftGraph entries={SAMPLE_ENTRIES} draft={tidy} /> : null}
      </div>
    </div>
  );
}

/** The safety banner alone. */
export function WfSafetyDemo() {
  return (
    <div className="flex flex-col gap-2">
      <WfSafetyBanner />
      <span className="inline-flex">
        <Tag state="todo">Not CSO-signed</Tag>
      </span>
    </div>
  );
}
