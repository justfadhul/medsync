/**
 * The hypertension / CVD patient card: one record kept over many visits, four views. The fill desk (registration
 * once, a visit each time); the card on screen, with blood pressure by visit as a graph and every visit as a row;
 * the card the patient carries, landscape, front and back; and both printed in Tether's own layout, filled or blank.
 *
 * The shape is the WHO HEARTS CVD patient treatment card (2018), which Mulago's ISS clinic adapted (Resolve to Save
 * Lives, 2023); the definition, risk factors and investigations are the Uganda Clinical Guidelines' (2023). No
 * Ugandan paper card was found. The graph is ink: a reading is never coloured, banded or flagged, because whether a
 * reading is controlled is a clinical judgement Tether does not make. The guideline's target can be drawn as a
 * reference line, cited and marked not CSO-signed, and is off until asked for. No medicine is suggested and no dose
 * is shown or checked. Data and rules: `hypertension-cvd-data.ts`. Not yet CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { BpPoint, HtnForm, HtnPatient } from "./hypertension-cvd-data";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  CalendarClockIcon,
  ChartLineIcon,
  ClipboardListIcon,
  FlaskConicalIcon,
  HeartPulseIcon,
  IdCardIcon,
  MapPinIcon,
  PrinterIcon,
  ScaleIcon,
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
  bmi,
  bpSeries,
  bpWords,
  DEMO_TODAY,
  entryDate,
  fieldOf,
  FIELDS,
  formFields,
  FORMS,
  formSections,
  htnChecks,
  inOrder,
  latestMeds,
  medLines,
  nextAppointment,
  registration,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SAMPLE_PATIENT,
  SOURCES,
  visits,
  weekday,
  weights,
} from "./hypertension-cvd-data";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const HTN_SRC_WORD: Record<string, string> = {
  hearts: "WHO HEARTS CVD patient treatment card (2018)",
  ucg2023: "Uganda Clinical Guidelines 2023, 4.1.6",
  emrNcd: "UgandaEMR design notes, NCD section",
  rtsl2023: "Resolve to Save Lives, Mulago ISS (2023)",
  mjap: "MJAP hypertension protocol (2023)",
  rogers2018: "Rogers et al., BMC Health Serv Res (2018)",
};
const srcWord = (id: string) => HTN_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);

/** The guideline's general target, drawn only when asked for: cited, and not CSO-signed. */
const REF = { sys: 140, dia: 90, words: "UCG 2023 target below 140/90 mmHg (p. 312)" } as const;

/** One entry in words: "Visit · 134/84 · 14 Dec 2026". */
function entryWord(e: Entry) {
  const form = formOf(e.form)?.title ?? "Entry";
  if (e.form === "visit") {
    const s = str(e.values, "sys1");
    const d = str(e.values, "dia1");
    return `${form} · ${s && d ? `${s}/${d} · ` : ""}${fmtDate(entryDate(e))}`;
  }
  return `${form} · ${fmtDate(entryDate(e))}`;
}

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what the NCD clinic asks first: the latest reading, how long on the card, weight, next visit. */
export function HtnPatientBar({
  patient,
  entries,
}: {
  patient: HtnPatient;
  entries: readonly Entry[];
}) {
  const r = registration(entries);
  const bp = bpSeries(entries).at(-1);
  const vs = visits(entries);
  const w = weights(entries).at(-1);
  const next = nextAppointment(entries);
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
            r && str(r.values, "uniqueNo") ? (
              <span>
                Treatment no. <span className="font-tk-mono">{str(r.values, "uniqueNo")}</span>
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
        note: `${SAMPLE_FACILITY.clinic} · hypertension card`,
      }}
      badge={{ icon: <HeartPulseIcon {...ICON} className="size-3" />, label: "Hypertension card" }}
      trail={{
        label: "Registration and visits, oldest first",
        points: inOrder(entries).map((e) => ({
          date: entryDate(e),
          kind: e.form === "visit" ? ("visit" as const) : ("other" as const),
          label: formOf(e.form)?.title ?? "Entry",
        })),
      }}
      tiles={[
        {
          icon: <HeartPulseIcon {...ICON} className="size-3.5" />,
          label: "Latest blood pressure",
          value: bp ? `${bpWords(bp.sys, bp.dia)} mmHg` : "Not recorded",
          note: bp
            ? `${fmtDate(bp.on)} · first reading${bp.second ? `, then ${bpWords(bp.second.sys, bp.second.dia)}` : ""}`
            : undefined,
        },
        {
          icon: <ClipboardListIcon {...ICON} className="size-3.5" />,
          label: "Visits",
          value: vs.length
            ? `${vs.length} ${vs.length === 1 ? "visit" : "visits"}`
            : "No visit yet",
          note: r ? `Registered ${fmtDate(str(r.values, "regDate"))}` : undefined,
        },
        {
          icon: <ScaleIcon {...ICON} className="size-3.5" />,
          label: "Weight",
          value: w ? `${w.kg} kg` : "Not weighed",
          note: w ? `${w.bmi ? `BMI ${w.bmi} · ` : ""}${fmtDate(w.on)}` : undefined,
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

/* ─── Blood pressure by visit: the graph ────────────────────────────────────────────────────────────── */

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
 * Blood pressure by visit, oldest on the left, placed by date: for each visit the first reading's systolic (a
 * filled dot) and diastolic (an open square) joined by a stem, each series joined by a line, the figures beside
 * them, the latest visit ringed. Ink only: no band, no colour, no flag. With `reference`, the guideline's target
 * as two hairlines, labelled with its source and "not CSO-signed".
 */
export function BpGraph({
  points,
  reference,
  height = 240,
}: {
  points: readonly BpPoint[];
  reference?: boolean;
  height?: number;
}) {
  const { ref, w } = useWidth(640);
  if (!points.length)
    return (
      <NotRecorded words="No blood pressure on the card yet: the graph starts at the first visit." />
    );
  const values = points.flatMap((p) => [p.sys, p.dia]).concat(reference ? [REF.sys, REF.dia] : []);
  const lo = Math.floor((Math.min(...values) - 12) / 20) * 20;
  const hi = Math.ceil((Math.max(...values) + 12) / 20) * 20;
  const L = 40;
  /* With the reference line, its labels sit in a right margin, clear of the points. */
  const R = reference ? 56 : 12;
  const T = 16;
  const B = 30;
  /* Points sit inside the plot by this much, so their figures clear the axis. */
  const IN = 20;
  const a = dayNo(points[0]!.on);
  const b = dayNo(points.at(-1)!.on);
  const x = (iso: string) =>
    b > a ? L + IN + ((dayNo(iso) - a) / (b - a)) * (w - L - R - 2 * IN) : (L + w - R) / 2;
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (height - T - B);
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += 20) ticks.push(t);
  /* Too many dates to label each: label every nth, always the last. */
  const every = Math.max(1, Math.ceil((points.length * 52) / Math.max(w - L - R, 1)));
  /* Figures beside every point when there is room; otherwise only the latest's (the aria-label reads them all). */
  const roomy = (w - L - R - 2 * IN) / Math.max(points.length - 1, 1) >= 34;
  const path = (k: "sys" | "dia") =>
    points.map((p, i) => `${i ? "L" : "M"}${x(p.on).toFixed(1)} ${y(p[k]).toFixed(1)}`).join(" ");
  const last = points.at(-1)!;
  const summary = `Blood pressure at ${points.length} ${points.length === 1 ? "visit" : "visits"}, ${fmtDate(points[0]!.on)} to ${fmtDate(last.on)}: ${points
    .map((p) => `${shortDate(p.on)} ${bpWords(p.sys, p.dia)}`)
    .join(", ")} mmHg.`;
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
                {t}
              </text>
            </g>
          ))}
          {reference ? (
            <g>
              {[REF.sys, REF.dia].map((v) => (
                <line
                  key={v}
                  x1={L}
                  x2={w - R}
                  y1={y(v)}
                  y2={y(v)}
                  stroke="var(--tk-ink-3)"
                  strokeWidth="1"
                />
              ))}
              {[REF.sys, REF.dia].map((v) => (
                <text
                  key={v}
                  x={w - R + 6}
                  y={y(v)}
                  dy="0.35em"
                  fill="var(--tk-ink-3)"
                  className="tabular-nums"
                >
                  ref. {v}
                </text>
              ))}
            </g>
          ) : null}
          <path d={path("sys")} fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d={path("dia")} fill="none" stroke="var(--tk-ink-2)" strokeWidth="1.5" />
          {points.map((p, i) => {
            const cx = x(p.on);
            const isLast = i === points.length - 1;
            return (
              <g key={p.id}>
                <line
                  x1={cx}
                  x2={cx}
                  y1={y(p.sys)}
                  y2={y(p.dia)}
                  stroke="var(--tk-line-strong)"
                  strokeWidth="1"
                />
                {isLast ? <circle cx={cx} cy={y(p.sys)} r="8" fill="var(--tk-line)" /> : null}
                <circle
                  cx={cx}
                  cy={y(p.sys)}
                  r="4"
                  fill="currentColor"
                  stroke="var(--tk-surface)"
                  strokeWidth="1.5"
                />
                <rect
                  x={cx - 3.5}
                  y={y(p.dia) - 3.5}
                  width="7"
                  height="7"
                  fill="var(--tk-surface)"
                  stroke="var(--tk-ink-2)"
                  strokeWidth="1.5"
                />
                {roomy || isLast ? (
                  <text
                    x={cx}
                    y={y(p.sys) - 9}
                    textAnchor="middle"
                    fill="currentColor"
                    fontWeight={600}
                    className="tabular-nums"
                  >
                    {p.sys}
                  </text>
                ) : null}
                {roomy || isLast ? (
                  <text
                    x={cx}
                    y={y(p.dia) + 16}
                    textAnchor="middle"
                    fill="var(--tk-ink-2)"
                    className="tabular-nums"
                  >
                    {p.dia}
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
      <BpKey reference={reference} />
    </div>
  );
}

/** The graph's key: shapes, in words. */
export function BpKey({ reference }: { reference?: boolean }) {
  return (
    <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <circle cx="5" cy="5" r="4" fill="var(--tk-ink)" />
        </svg>
        Systolic, first reading (mmHg)
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <rect
            x="1.5"
            y="1.5"
            width="7"
            height="7"
            fill="none"
            stroke="var(--tk-ink-2)"
            strokeWidth="1.5"
          />
        </svg>
        Diastolic, first reading
      </li>
      <li className="text-tk-ink-3">Latest visit ringed · placed by date</li>
      {reference ? (
        <li className="text-tk-ink-3 inline-flex flex-wrap items-center gap-1.5">
          Reference lines: {REF.words}
          <Tag state="todo">Not CSO-signed</Tag>
        </li>
      ) : null}
    </ul>
  );
}

/* ─── Visits as rows ────────────────────────────────────────────────────────────────────────────────── */

/** A written medicine list as lines, each with its N or D code as a chip. */
function MedList({ written, empty = "None written" }: { written: string; empty?: string }) {
  const lines = medLines(written);
  if (!lines.length) return <NotRecorded words={empty} />;
  return (
    <ul className="m-0 flex list-none flex-col gap-[0.15em] p-0">
      {lines.map((l, i) => (
        <li key={`${l.text}-${i}`} className="flex flex-wrap items-center gap-[0.35em]">
          <span>{l.text}</span>
          {l.code ? (
            <CodeChip>
              <span className="sr-only">{l.code === "N" ? "new" : "discontinued"} </span>
              <span aria-hidden>{l.code}</span>
            </CodeChip>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

const reading = (e: Entry, n: 1 | 2) => {
  const s = str(e.values, `sys${n}`);
  const d = str(e.values, `dia${n}`);
  return s && d ? `${s}/${d}` : "";
};

/** The visit columns, shared by the screen and the sheet. */
const VISIT_COLS: readonly {
  head: string;
  cell: (e: Entry, height: string) => ReactNode;
  wide?: boolean;
}[] = [
  { head: "Date attended", cell: (e) => fmtDate(entryDate(e)) },
  {
    head: "BP, mmHg",
    cell: (e) => (
      <span className="flex flex-col">
        <span className="font-semibold">{reading(e, 1) || "Not taken"}</span>
        {reading(e, 2) ? <span className="text-tk-ink-3">then {reading(e, 2)}</span> : null}
      </span>
    ),
  },
  {
    head: "Weight",
    cell: (e, h) =>
      str(e.values, "weight") ? (
        <span className="flex flex-col">
          <span>{str(e.values, "weight")} kg</span>
          {bmi(str(e.values, "weight"), h) ? (
            <span className="text-tk-ink-3">BMI {bmi(str(e.values, "weight"), h)}</span>
          ) : null}
        </span>
      ) : (
        <NotRecorded words="Not weighed" />
      ),
  },
  {
    head: "Treatment given",
    cell: (e) => <MedList written={str(e.values, "medsGiven")} />,
    wide: true,
  },
  {
    head: "Adherence",
    cell: (e) => str(e.values, "adherence") || <NotRecorded words="Not asked" />,
    wide: true,
  },
  {
    head: "Next visit",
    cell: (e) =>
      str(e.values, "nextDate") ? (
        fmtDate(str(e.values, "nextDate"))
      ) : (
        <NotRecorded words="Not given" />
      ),
  },
];

/** Every visit as a row, oldest first, as on the HEARTS card's visit columns. */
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
  const h = str(registration(entries)?.values ?? {}, "height");
  const th = "text-tk-ink-3 px-[0.35em] py-[0.35em] text-left align-bottom font-normal";
  return (
    <table aria-label="Visits" className="w-full table-fixed border-collapse text-[0.86em]">
      <thead>
        <tr className="border-tk-ink-2 border-b">
          {VISIT_COLS.map((c) => (
            <th key={c.head} scope="col" className={cx(th, c.wide ? "w-[22%]" : "")}>
              {c.head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {blank
          ? Array.from({ length: rows }, (_, i) => (
              <tr key={i} className="border-tk-line h-[2.6em] border-b">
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
                    {c.cell(e, h)}
                  </td>
                ))}
              </tr>
            ))}
        {!blank && !list.length ? (
          <tr>
            <td colSpan={VISIT_COLS.length} className="text-tk-ink-3 px-[0.35em] py-[0.5em]">
              No visit on the card yet.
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
  const h = str(registration(entries)?.values ?? {}, "height");
  if (!rows.length) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No visit yet.</p>;
  return (
    <Lines label="Visits">
      {rows.map((e) => {
        const v = e.values;
        const meds = medLines(str(v, "medsGiven"));
        return (
          <Line
            key={e.id}
            title={`${fmtDate(entryDate(e))} · ${reading(e, 1) || "no reading"}${reading(e, 2) ? `, then ${reading(e, 2)}` : ""} mmHg`}
            note={[
              str(v, "weight") &&
                `${str(v, "weight")} kg${bmi(str(v, "weight"), h) ? ` (BMI ${bmi(str(v, "weight"), h)})` : ""}`,
              meds.length
                ? meds.map((m) => `${m.text}${m.code ? ` (${m.code})` : ""}`).join(", ")
                : "No medicine written",
              str(v, "adherence") && `Adherence: ${str(v, "adherence")}`,
              str(v, "nextDate") && `Next ${fmtDate(str(v, "nextDate"))}`,
              `By ${e.savedBy}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            tags={str(v, "referred") === "Yes" ? <Tag state="todo">Referred</Tag> : null}
          />
        );
      })}
    </Lines>
  );
}

/* ─── The card on screen ────────────────────────────────────────────────────────────────────────────── */

const REG_KEYS = [
  "htn",
  "priorMi",
  "miPast3",
  "priorStroke",
  "ckd",
  "diabetes",
  "smoking",
  "otherComorbid",
  "riskFactors",
  "height",
  "lsm",
  "advice",
  "regNotes",
];

function Registration({ entries }: { entries: readonly Entry[] }) {
  const r = registration(entries);
  if (!r) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No registration saved yet.</p>;
  const v = r.values;
  const keys = REG_KEYS.filter((k) => {
    const f = fieldOf(k);
    return !f.show || f.show(v);
  });
  return (
    <div className="@container px-3 py-3">
      <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
        {keys.map((k) => (
          <div key={k} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-cap text-tk-ink-3">{fieldOf(k).label}</dt>
            <dd className="text-tk-ink m-0 font-medium">
              <SheetValue f={fieldOf(k)} v={v} blank={false} />
            </dd>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-0.5 @md:col-span-2">
          <dt className="text-cap text-tk-ink-3">Treatment at registration</dt>
          <dd className="text-tk-ink m-0 font-medium">
            <MedList written={str(v, "medsAtReg")} empty="None written at registration" />
          </dd>
        </div>
      </dl>
    </div>
  );
}

const INVEST_KEYS = [
  "fbs",
  "potassium",
  "creatinine",
  "cholesterol",
  "urineProtein",
  "fundus",
  "foot",
];

/** Investigations and new complications, by visit, newest first. Values in ink: no range, no colour. */
function Investigations({ entries }: { entries: readonly Entry[] }) {
  const rows = visits(entries)
    .reverse()
    .map((e) => ({
      e,
      done: INVEST_KEYS.filter((k) => str(e.values, k)),
      complic: word(fieldOf("complications"), e.values),
    }))
    .filter((x) => x.done.length || x.complic);
  if (!rows.length)
    return (
      <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">
        No investigation or new complication recorded.
      </p>
    );
  return (
    <Lines label="Investigations and complications">
      {rows.map(({ e, done, complic }) => (
        <Line
          key={e.id}
          title={fmtDate(entryDate(e))}
          note={[
            ...done.map((k) => {
              const f = fieldOf(k);
              return `${f.label}: ${str(e.values, k)}${f.unit ? ` ${f.unit}` : ""}`;
            }),
            complic &&
              `New complications: ${complic}${str(e.values, "complicOther") ? ` (${str(e.values, "complicOther")})` : ""}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      ))}
    </Lines>
  );
}

/** The card as the clinic reads it: blood pressure over time, the visits, then the registration. */
export function HtnCard({
  entries,
  reference,
  onReference,
}: {
  entries: readonly Entry[];
  reference: boolean;
  onReference: (on: boolean) => void;
}) {
  if (!entries.length)
    return (
      <EmptyState
        icon={<HeartPulseIcon {...ICON} className="size-4" />}
        title="No entries on this card yet"
        body="Start with the registration on the New entry view, then the first visit: the graph starts at the first reading."
      />
    );
  return (
    <div className="@container flex flex-col gap-6">
      <Panel
        title="Blood pressure by visit"
        icon={<ChartLineIcon {...ICON} className="size-4" />}
        aside="The first reading at each visit"
        actions={
          <Segments<"off" | "on">
            label="Reference line"
            value={reference ? "on" : "off"}
            onChange={(x) => onReference(x === "on")}
            options={[
              { value: "off", label: "No line" },
              { value: "on", label: "UCG 2023 target" },
            ]}
          />
        }
        pad
      >
        <div className="text-ui text-tk-ink flex flex-col gap-3">
          <BpGraph points={bpSeries(entries)} reference={reference} />
          {reference ? (
            <Notice>
              The lines are the Uganda Clinical Guidelines’ general target (2023, p. 312). They are
              not CSO-signed, and the card marks no reading against them. The guideline gives a
              lower target with high CVD risk (p. 314), which is not drawn.
            </Notice>
          ) : null}
        </div>
      </Panel>
      <Panel
        title="Visits"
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
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-2">
        <Panel title="Registration" icon={<IdCardIcon {...ICON} className="size-4" />}>
          <Registration entries={entries} />
        </Panel>
        <Panel
          title="Investigations and complications"
          icon={<FlaskConicalIcon {...ICON} className="size-4" />}
        >
          <Investigations entries={entries} />
        </Panel>
      </div>
    </div>
  );
}

/* ─── The patient's own card: landscape, two faces in em ────────────────────────────────────────────── */

/** The front: who and the clinic, the medicines written last time, and the next appointment. */
export function PatientFront({
  patient,
  entries,
  blank,
  paper,
}: {
  patient: HtnPatient;
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const meds = blank ? null : latestMeds(entries);
  const next = blank ? null : nextAppointment(entries);
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  return (
    <LandscapeCard
      paper={paper}
      label="Hypertension card, front"
      kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic}`}
      title="Hypertension card"
      emblem={<HeartPulseIcon {...ICON} className="size-[1.15em]" />}
      corner={
        <Corner label="Treatment no." stamp>
          <span>{blank ? "__________" : str(v, "uniqueNo") || "Not given"}</span>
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
          <div className="grid grid-cols-2 gap-x-[1em]">
            <Attr label="Hospital no.">
              {w(<span className="font-tk-mono">{patient.id}</span>)}
            </Attr>
            <Attr label="Phone">{w(str(v, "phone") || <NotRecorded />)}</Attr>
          </div>
        </dl>,
        <div key="meds" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">
            {meds?.on ? `Medicines written ${fmtDate(meds.on)}` : "Medicines written"}
          </span>
          {blank ? (
            <span className="flex flex-col gap-[0.6em] pt-[0.2em]">
              <WriteLine />
              <WriteLine />
              <WriteLine />
            </span>
          ) : meds && meds.lines.length ? (
            <ul className="m-0 flex list-none flex-col gap-[0.15em] p-0 text-[0.95em] font-medium">
              {meds.lines.map((l, i) => (
                <li key={`${l.text}-${i}`}>{l.text}</li>
              ))}
            </ul>
          ) : (
            <NotRecorded words="None written" />
          )}
          <span className="text-tk-ink-3 text-[0.7em]">
            Take them as the clinic wrote them. Bring them to every visit.
          </span>
        </div>,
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
        { label: "Clinic", value: blank ? undefined : SAMPLE_FACILITY.clinic },
        { label: "Signature" },
        {
          label: "Registered",
          value: str(v, "regDate") ? fmtDate(str(v, "regDate")) : undefined,
        },
      ]}
    />
  );
}

const BLANK_ROWS = 8;

/** The back: each visit's date, blood pressure, weight and the next date given; ruled lines for the rest. */
export function PatientBack({
  entries,
  blank,
  paper,
}: {
  entries: readonly Entry[];
  blank: boolean;
  paper?: boolean;
}) {
  const rows = blank ? [] : visits(entries).slice(-BLANK_ROWS);
  const spare = Math.max(blank ? BLANK_ROWS : 2, BLANK_ROWS - rows.length);
  const th = "text-tk-ink-3 px-[0.3em] py-[0.25em] text-left align-bottom font-normal";
  return (
    <LandscapeCard
      paper={paper}
      label="Hypertension card, back"
      kicker="Bring this card to every visit"
      title="Blood pressure and appointments"
      columns={[
        <table
          key="back"
          aria-label="Blood pressure and appointments"
          className="w-full table-fixed border-collapse text-[0.86em]"
        >
          <thead>
            <tr className="border-tk-ink-2 border-b">
              <th scope="col" className={th}>
                Date
              </th>
              <th scope="col" className={th}>
                BP, mmHg
              </th>
              <th scope="col" className={th}>
                Weight
              </th>
              <th scope="col" className={th}>
                Next visit
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className={cx("border-tk-line border-b", NUM)}>
                <td className="px-[0.3em] py-[0.25em]">{fmtDate(entryDate(e))}</td>
                <td className="px-[0.3em] py-[0.25em] font-semibold">
                  {reading(e, 1) || "Not taken"}
                </td>
                <td className="px-[0.3em] py-[0.25em]">
                  {str(e.values, "weight") ? `${str(e.values, "weight")} kg` : "Not weighed"}
                </td>
                <td className="px-[0.3em] py-[0.25em]">
                  {str(e.values, "nextDate") ? fmtDate(str(e.values, "nextDate")) : "Not given"}
                </td>
              </tr>
            ))}
            {Array.from({ length: spare }, (_, i) => (
              <tr key={`b${i}`} aria-hidden className="border-tk-line h-[1.75em] border-b">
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

/** The card as the patient carries it: front and back. */
export function PatientCard({
  patient,
  entries,
}: {
  patient: HtnPatient;
  entries: readonly Entry[];
}) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @6xl:grid-cols-2">
        <CardFaceFrame label="Front">
          <PatientFront patient={patient} entries={entries} blank={false} />
        </CardFaceFrame>
        <CardFaceFrame label="Back">
          <PatientBack entries={entries} blank={false} />
        </CardFaceFrame>
      </div>
    </div>
  );
}

/* ─── Printed: the card on A4, and the patient's card to cut and fold ───────────────────────────────── */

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
 * The card on A4: who; the diagnosis, risk factors and treatment at registration; blood pressure by visit; every
 * visit; investigations; who signs. Blank, it is the card filled by hand in downtime, with ruled visit rows.
 */
export function HtnPaper({
  patient,
  entries,
  blank,
}: {
  patient: HtnPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  const regSections = formSections("reg").filter((s) => s.id !== "client");
  const withInvest = blank
    ? []
    : visits(entries).filter((e) => INVEST_KEYS.some((k) => str(e.values, k)));
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic} · district ${SAMPLE_FACILITY.district}`}
        title="Hypertension / CVD patient card"
        number={
          blank ? "Treatment no. ________" : `Treatment no. ${str(v, "uniqueNo") || "not recorded"}`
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
          { label: "Alternative phone", value: w(str(v, "altPhone") || <NotRecorded />) },
          {
            label: "Date of registration",
            value: w(str(v, "regDate") ? fmtDate(str(v, "regDate")) : <NotRecorded />),
          },
        ]}
      />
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
                ) : f.key === "medsAtReg" && !blank ? (
                  <MedList
                    written={str(v, "medsAtReg")}
                    empty="None written · dosing not CSO-signed"
                  />
                ) : (
                  <SheetValue f={f} v={v} blank={blank} />
                )}
              </Attr>
            ),
          )}
        </SheetSection>
      ))}

      {!blank ? (
        <SheetGroup title="Blood pressure by visit" source={srcWord("hearts")}>
          <BpGraph points={bpSeries(entries)} height={200} />
        </SheetGroup>
      ) : null}

      <SheetGroup title="Initial and follow-up visits" source={srcWord("hearts")}>
        <VisitTable entries={entries} blank={blank} rows={12} />
        <span className="text-tk-ink-3 text-[0.75em]">
          Treatment as written, one a line: N new, D discontinued (HEARTS card). Second reading per
          UCG 2023, p. 310.
        </span>
      </SheetGroup>

      <SheetGroup
        title="Additional investigations and new complications"
        source={srcWord("hearts")}
      >
        {blank ? (
          <div className="flex flex-col">
            {INVEST_KEYS.map((k) => (
              <Attr key={k} label={fieldOf(k).label}>
                <WriteLine />
              </Attr>
            ))}
            <Attr label="New complications" wide>
              <SheetValue f={fieldOf("complications")} v={{}} blank />
            </Attr>
          </div>
        ) : withInvest.length ? (
          <ul className="m-0 flex list-none flex-col gap-[0.3em] p-0 text-[0.86em]">
            {withInvest.map((e) => (
              <li key={e.id} className={cx("border-tk-line border-b pb-[0.3em]", NUM)}>
                <span className="font-semibold">{fmtDate(entryDate(e))}: </span>
                {INVEST_KEYS.filter((k) => str(e.values, k))
                  .map((k) => {
                    const f = fieldOf(k);
                    return `${f.label} ${str(e.values, k)}${f.unit ? ` ${f.unit}` : ""}`;
                  })
                  .join(" · ")}
              </li>
            ))}
          </ul>
        ) : (
          <NotRecorded words="None recorded" />
        )}
      </SheetGroup>

      <div className="break-inside-avoid">
        <SignOff
          items={[
            { label: "Health worker", value: blank ? "" : (visits(entries).at(-1)?.savedBy ?? "") },
            { label: "Signature" },
            { label: "Date", value: blank ? "" : fmtDate(DEMO_TODAY) },
          ]}
          note={
            <>
              Layout is Tether’s own: no current Ugandan hypertension or NCD patient card was found.
              Fields from:{" "}
              {SOURCES.filter(
                (x) => x.status === "read" && !["rtsl2023", "rogers2018"].includes(x.id),
              )
                .map((x) => srcWord(x.id))
                .join(" · ")}
              . No reading is judged and no dose is shown; not CSO-signed.
            </>
          }
        />
      </div>
    </article>
  );
}

/** The patient's card on A4: front and back at card size with cut and fold lines. */
export function PatientPaper({
  patient,
  entries,
  blank,
}: {
  patient: HtnPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article style={PAPER_STYLE} className="text-tk-ink flex flex-col gap-[0.8em]">
      <CutSlip
        title="Hypertension card"
        note="Cut along the dashed line and fold on the middle line: the front outside. Each face is 90 × 56 mm, the size of a bank card."
        faces={[
          <PatientFront key="front" paper patient={patient} entries={entries} blank={blank} />,
          <PatientBack key="back" paper entries={entries} blank={blank} />,
        ]}
      />
      <footer className="text-tk-ink-3 mt-[0.6em] w-full text-[0.7em]">
        Layout is Tether’s own: no Ugandan or WHO HEARTS patient-held hypertension card was found.
        Its fields are the treatment card’s (WHO HEARTS, 2018).
      </footer>
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries }: { entries: readonly Entry[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as HtnForm | undefined;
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
        foot="A saved entry is never changed: a correction is a new entry."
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

type View = "fill" | "card" | "patient" | "print";
const STAFF = "Achieng Grace";

const DRAFTS = (): Record<HtnForm, Values> => ({
  reg: { regDate: DEMO_TODAY },
  visit: { visitDate: DEMO_TODAY },
});

const INTRO: Record<HtnForm, string> = {
  reg: "No current Ugandan hypertension card was found: the fields are the WHO HEARTS CVD patient treatment card’s (2018), which Mulago’s ISS clinic adapted, with the Uganda Clinical Guidelines’ risk factors (2023). The lines below list each section’s source.",
  visit:
    "The HEARTS card’s visit column: date, blood pressure, treatment, referral, next visit, with the second reading the Uganda Clinical Guidelines ask for. Tether does not judge a reading, suggest a medicine or say when a visit is due.",
};

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: HtnForm;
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

/** The draft visit's reading on the graph, ringed as the latest: what the card will show once saved. */
function DraftGraph({ entries, draft }: { entries: readonly Entry[]; draft: Values }) {
  const withDraft: Entry[] = [
    ...entries,
    { id: "draft", savedAt: "", savedBy: "", form: "visit", values: draft },
  ];
  const pts = bpSeries(withDraft);
  if (!pts.some((p) => p.id === "draft")) return null;
  return (
    <Panel
      title="On the card"
      icon={<ChartLineIcon {...ICON} className="size-4" />}
      aside="This visit is the latest, ringed"
      pad
    >
      <div className="text-ui text-tk-ink">
        <BpGraph points={pts.slice(-6)} height={190} />
      </div>
    </Panel>
  );
}

const SAVED_WORD: Record<HtnForm, string> = {
  reg: "Registration saved to the card.",
  visit: "Visit saved. Write the next date and the reading on her own card.",
};

export function HtnWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<HtnForm>("visit");
  const [drafts, setDrafts] = useState<Record<HtnForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [reference, setReference] = useState(false);
  const [which, setWhich] = useState<"card" | "patient">("card");
  const [paper, setPaper] = useState<"blank" | "filled">("filled");

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, htnChecks);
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

  const name =
    which === "card" ? "Hypertension / CVD patient card" : "Hypertension card, patient's";
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${name}`
      : `${name} · blank`;
  const sheet =
    which === "card" ? (
      <HtnPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    ) : (
      <PatientPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    );

  return (
    <div className="flex flex-col gap-5">
      <HtnPatientBar patient={SAMPLE_PATIENT} entries={entries} />
      <Views<View>
        label="Card views"
        value={view}
        onChange={setView}
        tabs={[
          { value: "fill", label: "New entry" },
          { value: "card", label: "Card", count: entries.length },
          { value: "patient", label: "Patient's card" },
          { value: "print", label: "Print" },
        ]}
      />

      {view === "fill" ? (
        <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Segments<HtnForm>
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
        <HtnCard entries={entries} reference={reference} onReference={setReference} />
      ) : view === "patient" ? (
        <div className="flex flex-col gap-3">
          <PatientCard patient={SAMPLE_PATIENT} entries={entries} />
          <Notice>
            Her own card, Tether’s layout (no Ugandan or HEARTS patient-held card was found): the
            medicines written last, the next date, and each visit’s reading. The reading is written
            as it was taken, with no colour or mark.
          </Notice>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Segments<"card" | "patient">
              label="Which card"
              value={which}
              onChange={setWhich}
              options={[
                { value: "card", label: "Clinic card" },
                { value: "patient", label: "Patient's card" },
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
              ? "A4, black and white: the graph prints without the reference line."
              : "A4, one folded card per sheet, at bank-card size."}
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

/** The card over a fixed set of entries, with its own reference toggle. */
export function HtnCardDemo({
  entries,
  reference = false,
}: {
  entries: readonly Entry[];
  reference?: boolean;
}) {
  const [on, setOn] = useState(reference);
  return <HtnCard entries={entries} reference={on} onReference={setOn} />;
}

/** Only the graph, with its key. */
export function HtnGraphDemo({ entries }: { entries: readonly Entry[] }) {
  return (
    <div className="text-ui text-tk-ink">
      <BpGraph points={bpSeries(entries)} />
    </div>
  );
}

/** The patient's card, front and back. */
export function HtnPatientCardDemo({ entries }: { entries: readonly Entry[] }) {
  return <PatientCard patient={SAMPLE_PATIENT} entries={entries} />;
}

/** A printed card in its preview: the clinic card or the patient's, filled or blank. */
export function HtnPaperDemo({ which, blank }: { which: "card" | "patient"; blank: boolean }) {
  const name =
    which === "card" ? "Hypertension / CVD patient card" : "Hypertension card, patient's";
  return (
    <PrintPreview paper="A4" head={blank ? `${name} · blank` : `${SAMPLE_PATIENT.name} · ${name}`}>
      {which === "card" ? (
        <HtnPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      ) : (
        <PatientPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      )}
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown; the visit form with its graph. */
export function HtnFormDemo({ form, values }: { form: HtnForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const tidy = clean(fields, v);
  const problems = validate(fields, tidy, DEMO_TODAY, htnChecks);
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
