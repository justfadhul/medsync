/**
 * The diabetes patient card or book: one record kept over many visits, four views. The fill desk (registration
 * once, a visit each time); the card on screen, with blood glucose by visit as a graph, the periodic checks, and
 * every visit as a row; the card the patient carries, landscape, front and back; and both printed in Tether's own
 * layout, filled or blank.
 *
 * The shape is the WHO HEARTS CVD patient treatment card (2018) with its diabetes block; the types, risk factors,
 * complications and investigations are the Uganda Clinical Guidelines' (2023); what is checked at every visit and
 * once a year is HEARTS-D's (2020, from WHO PEN). No Ugandan paper card was found. The graph is ink: a reading is
 * never coloured, banded or flagged, and fasting and random readings keep their own marks, with only fasting ones
 * joined. The guideline's fasting target can be drawn as a reference line, cited and marked not CSO-signed, and is
 * off until asked for. No medicine is suggested; no dose or insulin unit is shown, read or checked; no check is
 * called due. Data and rules: `diabetes-data.ts`. Not yet CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { DmForm, DmPatient, GlucosePoint } from "./diabetes-data";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  CalendarCheckIcon,
  CalendarClockIcon,
  ChartLineIcon,
  ClipboardListIcon,
  DropletIcon,
  HeartPulseIcon,
  IdCardIcon,
  MapPinIcon,
  PrinterIcon,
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
  checksDone,
  DEMO_TODAY,
  dmChecks,
  entryDate,
  fieldOf,
  FIELDS,
  formFields,
  FORMS,
  formSections,
  glucoseSeries,
  hba1cSeries,
  inOrder,
  kindCode,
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
} from "./diabetes-data";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const DM_SRC_WORD: Record<string, string> = {
  ucg2023: "Uganda Clinical Guidelines 2023, 8.1.3",
  hearts: "WHO HEARTS CVD patient treatment card (2018)",
  heartsD: "WHO HEARTS-D (2020, from WHO PEN)",
};
const srcWord = (id: string) => DM_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);
const checks = (v: Values) => dmChecks(v, DEMO_TODAY);

/** The guideline's fasting target, drawn only when asked for: cited, for fasting readings, not CSO-signed. */
const REF = {
  value: 7,
  words: "UCG 2023 fasting blood sugar target below 7 mmol/L (p. 473), for fasting readings only",
} as const;

/** "7.6 F" or "13.6 R": a reading with its kind's code. */
const glucoseWord = (e: Entry) => {
  const g = str(e.values, "glucose");
  return g ? `${g} ${kindCode(str(e.values, "glucoseKind"))}`.trim() : "";
};

/** One entry in words: "Visit · 7.6 F · 14 Dec 2026". */
function entryWord(e: Entry) {
  const form = formOf(e.form)?.title ?? "Entry";
  const g = e.form === "visit" ? glucoseWord(e) : "";
  return `${form} · ${g ? `${g} · ` : ""}${fmtDate(entryDate(e))}`;
}

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what the NCD clinic asks first: the latest glucose and HbA1c, blood pressure, next visit. */
export function DmPatientBar({
  patient,
  entries,
}: {
  patient: DmPatient;
  entries: readonly Entry[];
}) {
  const r = registration(entries);
  const rv: Values = r?.values ?? {};
  const g = glucoseSeries(entries).at(-1);
  const a = hba1cSeries(entries).at(-1);
  const bpVisit = visits(entries)
    .filter((e) => str(e.values, "sys") && str(e.values, "dia"))
    .at(-1);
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
          text: r ? (
            <span>
              {str(rv, "dmType") || "Type not recorded"}
              {str(rv, "yearDx") ? `, diagnosed ${str(rv, "yearDx")}` : ""} · Treatment no.{" "}
              <span className="font-tk-mono">{str(rv, "uniqueNo") || "not given"}</span>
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
        note: `${SAMPLE_FACILITY.clinic} · diabetes card`,
      }}
      badge={{ icon: <DropletIcon {...ICON} className="size-3" />, label: "Diabetes card" }}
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
          icon: <DropletIcon {...ICON} className="size-3.5" />,
          label: "Latest blood glucose",
          value: g ? `${g.value} mmol/L` : "Not recorded",
          note: g ? `${g.kind} · ${fmtDate(g.on)}` : undefined,
        },
        {
          icon: <ChartLineIcon {...ICON} className="size-3.5" />,
          label: "Latest HbA1c",
          value: a ? `${a.value} %` : "Not done",
          note: a ? `Sample ${fmtDate(a.on)}` : undefined,
        },
        {
          icon: <HeartPulseIcon {...ICON} className="size-3.5" />,
          label: "Blood pressure",
          value: bpVisit
            ? `${str(bpVisit.values, "sys")}/${str(bpVisit.values, "dia")} mmHg`
            : "Not recorded",
          note: bpVisit ? fmtDate(entryDate(bpVisit)) : undefined,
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

/* ─── Blood glucose by visit: the graph ─────────────────────────────────────────────────────────────── */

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

/** A reading's mark: fasting a filled dot, random an open circle, after a meal an open diamond. */
function Mark({ p, cx, cy }: { p: GlucosePoint; cx: number; cy: number }) {
  if (p.kind === "Fasting")
    return (
      <circle
        cx={cx}
        cy={cy}
        r="4"
        fill="currentColor"
        stroke="var(--tk-surface)"
        strokeWidth="1.5"
      />
    );
  if (p.kind === "Random")
    return (
      <circle
        cx={cx}
        cy={cy}
        r="4"
        fill="var(--tk-surface)"
        stroke="var(--tk-ink-2)"
        strokeWidth="1.5"
      />
    );
  return (
    <path
      d={`M${cx} ${cy - 5}L${cx + 5} ${cy}L${cx} ${cy + 5}L${cx - 5} ${cy}Z`}
      fill="var(--tk-surface)"
      stroke="var(--tk-ink-2)"
      strokeWidth="1.5"
    />
  );
}

/**
 * Blood glucose by visit, oldest on the left, placed by date: each reading marked by its kind (fasting a filled
 * dot, random an open circle, after a meal an open diamond), only fasting readings joined by a line, the figure
 * and its code above, the latest ringed. Ink only: no band, no colour, no flag. With `reference`, the guideline's
 * fasting target as a hairline, labelled with its source and "not CSO-signed".
 */
export function GlucoseGraph({
  points,
  reference,
  height = 240,
}: {
  points: readonly GlucosePoint[];
  reference?: boolean;
  height?: number;
}) {
  const { ref, w } = useWidth(640);
  if (!points.length)
    return (
      <NotRecorded words="No glucose reading on the card yet: the graph starts at the first one." />
    );
  const values = points.map((p) => p.value).concat(reference ? [REF.value] : []);
  const span = Math.max(...values) - Math.min(...values);
  const step = span > 14 ? 4 : 2;
  const lo = Math.max(0, Math.floor((Math.min(...values) - 1.5) / step) * step);
  const hi = Math.ceil((Math.max(...values) + 1.5) / step) * step;
  const L = 40;
  const R = reference ? 56 : 12;
  const T = 20;
  const B = 30;
  const IN = 20;
  const a = dayNo(points[0]!.on);
  const b = dayNo(points.at(-1)!.on);
  const x = (iso: string) =>
    b > a ? L + IN + ((dayNo(iso) - a) / (b - a)) * (w - L - R - 2 * IN) : (L + w - R) / 2;
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (height - T - B);
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += step) ticks.push(t);
  const every = Math.max(1, Math.ceil((points.length * 52) / Math.max(w - L - R, 1)));
  const roomy = (w - L - R - 2 * IN) / Math.max(points.length - 1, 1) >= 40;
  const fasting = points.filter((p) => p.kind === "Fasting");
  const path = fasting
    .map((p, i) => `${i ? "L" : "M"}${x(p.on).toFixed(1)} ${y(p.value).toFixed(1)}`)
    .join(" ");
  const last = points.at(-1)!;
  const summary = `Blood glucose at ${points.length} ${points.length === 1 ? "visit" : "visits"}, ${fmtDate(points[0]!.on)} to ${fmtDate(last.on)}: ${points
    .map((p) => `${shortDate(p.on)} ${p.value} ${p.kind.toLowerCase()}`)
    .join(", ")}, mmol/L.`;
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
              <line
                x1={L}
                x2={w - R}
                y1={y(REF.value)}
                y2={y(REF.value)}
                stroke="var(--tk-ink-3)"
                strokeWidth="1"
              />
              <text
                x={w - R + 6}
                y={y(REF.value)}
                dy="0.35em"
                fill="var(--tk-ink-3)"
                className="tabular-nums"
              >
                ref. {REF.value}
              </text>
            </g>
          ) : null}
          {fasting.length > 1 ? (
            <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
          ) : null}
          {points.map((p, i) => {
            const cx = x(p.on);
            const cy = y(p.value);
            const isLast = i === points.length - 1;
            return (
              <g key={p.id}>
                {isLast ? <circle cx={cx} cy={cy} r="9" fill="var(--tk-line)" /> : null}
                <Mark p={p} cx={cx} cy={cy} />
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
                    {p.kind === "Fasting" ? "" : ` ${kindCode(p.kind)}`}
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
      <GlucoseKey reference={reference} />
    </div>
  );
}

/** The graph's key: shapes, in words. */
export function GlucoseKey({ reference }: { reference?: boolean }) {
  return (
    <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <circle cx="5" cy="5" r="4" fill="var(--tk-ink)" />
        </svg>
        Fasting (mmol/L), joined
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <circle cx="5" cy="5" r="3.5" fill="none" stroke="var(--tk-ink-2)" strokeWidth="1.5" />
        </svg>
        Random, R
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <path d="M5 1L9 5L5 9L1 5Z" fill="none" stroke="var(--tk-ink-2)" strokeWidth="1.5" />
        </svg>
        2 hours after a meal, 2h
      </li>
      <li className="text-tk-ink-3">Latest ringed · placed by date</li>
      {reference ? (
        <li className="text-tk-ink-3 inline-flex flex-wrap items-center gap-1.5">
          Reference line: {REF.words}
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

/** Insulin as written: the words only, with a plain label. */
function InsulinWritten({ text }: { text: string }) {
  if (!text) return null;
  return (
    <span className="text-tk-ink-2 block pt-[0.2em]">
      <span className="text-tk-ink-3">Insulin: </span>
      {text}
    </span>
  );
}

const feetEyes = (v: Values) =>
  [
    str(v, "footCheck") && `Feet: ${str(v, "footCheck").toLowerCase()}`,
    str(v, "footRisk") === "Yes" && "amputation-risk check done",
    str(v, "eyeCheck") && `Retinal exam: ${str(v, "eyeCheck").toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(" · ");

/** The visit columns, shared by the screen and the sheet. */
const VISIT_COLS: readonly {
  head: string;
  cell: (e: Entry, height: string) => ReactNode;
  wide?: boolean;
}[] = [
  { head: "Date attended", cell: (e) => fmtDate(entryDate(e)) },
  {
    head: "Glucose, mmol/L",
    cell: (e) => (
      <span className="flex flex-col">
        <span className="font-semibold">
          {str(e.values, "glucose") || <NotRecorded words="Not done" />}
        </span>
        {str(e.values, "glucoseKind") ? (
          <span className="text-tk-ink-3">{str(e.values, "glucoseKind")}</span>
        ) : null}
        {str(e.values, "hba1c") ? <span>HbA1c {str(e.values, "hba1c")} %</span> : null}
      </span>
    ),
  },
  {
    head: "BP · weight",
    cell: (e, h) => (
      <span className="flex flex-col">
        <span>
          {str(e.values, "sys") && str(e.values, "dia")
            ? `${str(e.values, "sys")}/${str(e.values, "dia")}`
            : "BP not taken"}
        </span>
        <span>{str(e.values, "weight") ? `${str(e.values, "weight")} kg` : "Not weighed"}</span>
        {bmi(str(e.values, "weight"), h) ? (
          <span className="text-tk-ink-3">BMI {bmi(str(e.values, "weight"), h)}</span>
        ) : null}
      </span>
    ),
  },
  {
    head: "Feet · eyes",
    cell: (e) => feetEyes(e.values) || <NotRecorded words="Not recorded" />,
  },
  {
    head: "Treatment given",
    cell: (e) => (
      <>
        <MedList written={str(e.values, "medsGiven")} />
        <InsulinWritten text={str(e.values, "insulinGiven")} />
      </>
    ),
    wide: true,
  },
  {
    head: "Adherence · low sugar",
    cell: (e) => (
      <span className="flex flex-col">
        <span>{str(e.values, "adherence") || <NotRecorded words="Not asked" />}</span>
        {str(e.values, "lowSugar") ? (
          <span className="text-tk-ink-3">Low sugar: {str(e.values, "lowSugar")}</span>
        ) : null}
      </span>
    ),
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
            <th key={c.head} scope="col" className={cx(th, c.wide ? "w-[20%]" : "")}>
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
            title={`${fmtDate(entryDate(e))} · ${
              str(v, "glucose")
                ? `${str(v, "glucose")} mmol/L ${str(v, "glucoseKind").toLowerCase()}`
                : "no glucose"
            }${str(v, "hba1c") ? ` · HbA1c ${str(v, "hba1c")} %` : ""}`}
            note={[
              str(v, "sys") && str(v, "dia") && `BP ${str(v, "sys")}/${str(v, "dia")}`,
              str(v, "weight") &&
                `${str(v, "weight")} kg${bmi(str(v, "weight"), h) ? ` (BMI ${bmi(str(v, "weight"), h)})` : ""}`,
              feetEyes(v),
              meds.length
                ? meds.map((m) => `${m.text}${m.code ? ` (${m.code})` : ""}`).join(", ")
                : "No medicine written",
              str(v, "insulinGiven") && `Insulin: ${str(v, "insulinGiven")}`,
              str(v, "adherence") && `Adherence: ${str(v, "adherence")}`,
              str(v, "lowSugar") && `Low sugar: ${str(v, "lowSugar")}`,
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
  "dmType",
  "yearDx",
  "dxWhere",
  "htn",
  "ckd",
  "smoking",
  "riskFactors",
  "height",
  "complicHx",
  "complicHxOther",
  "acuteHx",
  "acuteHxWhen",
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
            <InsulinWritten text={str(v, "insulinAtReg")} />
          </dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * The checks the sources ask for now and then: each with the latest visit that recorded it, its result as
 * written, and how often in the source's words. Nothing is called due or overdue, and nothing is coloured.
 */
export function PeriodicChecks({ entries }: { entries: readonly Entry[] }) {
  const all = hba1cSeries(entries);
  return (
    <div className="flex flex-col">
      <Lines label="Periodic checks">
        {checksDone(entries).map(({ check, last }) => (
          <Line
            key={check.id}
            title={check.label}
            note={[
              last
                ? `Last recorded ${fmtDate(last.on)}: ${last.value}`
                : "Not recorded on this card",
              check.id === "hba1c" && all.length > 1
                ? `All: ${all.map((x) => `${x.value} % (${shortDate(x.on)})`).join(", ")}`
                : "",
              check.often,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        ))}
      </Lines>
      <p className="text-cap text-tk-ink-3 m-0 px-3 py-2">
        How often is the sources’ wording, not CSO-signed. Tether does not say a check is due.
      </p>
    </div>
  );
}

const INVEST_KEYS = ["creatinine", "urineProtein", "urineKetones", "cholesterol"];

/** The card as the clinic reads it: glucose over time, the periodic checks, the visits, the registration. */
export function DmCard({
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
        icon={<DropletIcon {...ICON} className="size-4" />}
        title="No entries on this card yet"
        body="Start with the registration on the New entry view, then the first visit: the graph starts at the first glucose reading."
      />
    );
  const newComplic = visits(entries)
    .filter((e) => word(fieldOf("complications"), e.values))
    .map(
      (e) =>
        `${fmtDate(entryDate(e))}: ${word(fieldOf("complications"), e.values)}${str(e.values, "complicOther") ? ` (${str(e.values, "complicOther")})` : ""}`,
    );
  return (
    <div className="@container flex flex-col gap-6">
      <Panel
        title="Blood glucose by visit"
        icon={<ChartLineIcon {...ICON} className="size-4" />}
        aside="Each reading with whether it was fasting"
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
          <GlucoseGraph points={glucoseSeries(entries)} reference={reference} />
          {reference ? (
            <Notice>
              The line is the Uganda Clinical Guidelines’ fasting blood sugar target (2023, p. 473).
              It applies to fasting readings only, it is not CSO-signed, and the card marks no
              reading against it. The guideline’s HbA1c and after-meal targets are not drawn.
            </Notice>
          ) : null}
        </div>
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-2">
        <Panel
          title="Periodic checks"
          icon={<CalendarCheckIcon {...ICON} className="size-4" />}
          aside="Latest recorded"
        >
          <PeriodicChecks entries={entries} />
        </Panel>
        <Panel title="Registration" icon={<IdCardIcon {...ICON} className="size-4" />}>
          <Registration entries={entries} />
          {newComplic.length ? (
            <p className="text-cap text-tk-ink-2 m-0 px-3 pb-3">
              New complications since: {newComplic.join(" · ")}
            </p>
          ) : null}
        </Panel>
      </div>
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
    </div>
  );
}

/* ─── The patient's own card: landscape, two faces in em ────────────────────────────────────────────── */

/** The front: who and the clinic, the medicines and insulin written last time, and the next appointment. */
export function PatientFront({
  patient,
  entries,
  blank,
  paper,
}: {
  patient: DmPatient;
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
      label="Diabetes card, front"
      kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic}`}
      title="Diabetes card"
      emblem={<DropletIcon {...ICON} className="size-[1.15em]" />}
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
          ) : meds && (meds.lines.length || meds.insulin) ? (
            <ul className="m-0 flex list-none flex-col gap-[0.15em] p-0 text-[0.95em] font-medium">
              {meds.lines.map((l, i) => (
                <li key={`${l.text}-${i}`}>{l.text}</li>
              ))}
              {meds.insulin ? <li>Insulin: {meds.insulin}</li> : null}
            </ul>
          ) : (
            <NotRecorded words="None written" />
          )}
          <span className="text-tk-ink-3 text-[0.7em]">
            Take them as the clinic wrote them. Bring them, and this card, to every visit.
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
        { label: "Type", value: str(v, "dmType") || undefined },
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

/** The back: each visit's date, glucose with F or R, blood pressure, weight and the next date given. */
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
  const td = "px-[0.3em] py-[0.25em]";
  return (
    <LandscapeCard
      paper={paper}
      label="Diabetes card, back"
      kicker="Bring this card to every visit · F fasting, R random"
      title="Sugar, blood pressure and appointments"
      columns={[
        <table
          key="back"
          aria-label="Sugar, blood pressure and appointments"
          className="w-full table-fixed border-collapse text-[0.86em]"
        >
          <thead>
            <tr className="border-tk-ink-2 border-b">
              <th scope="col" className={th}>
                Date
              </th>
              <th scope="col" className={th}>
                Sugar, mmol/L
              </th>
              <th scope="col" className={th}>
                BP · weight
              </th>
              <th scope="col" className={th}>
                Next visit
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className={cx("border-tk-line border-b", NUM)}>
                <td className={td}>{fmtDate(entryDate(e))}</td>
                <td className={cx(td, "font-semibold")}>{glucoseWord(e) || "Not done"}</td>
                <td className={td}>
                  {[
                    str(e.values, "sys") && str(e.values, "dia")
                      ? `${str(e.values, "sys")}/${str(e.values, "dia")}`
                      : "",
                    str(e.values, "weight") ? `${str(e.values, "weight")} kg` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Not taken"}
                </td>
                <td className={td}>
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
  patient: DmPatient;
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
 * The card on A4: who; the diagnosis, risk factors, complications and treatment at registration; glucose by
 * visit; the periodic checks; every visit; who signs. Blank, it is the card filled by hand in downtime.
 */
export function DmPaper({
  patient,
  entries,
  blank,
}: {
  patient: DmPatient;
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
        title="Diabetes patient card"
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
        <SheetGroup title="Blood glucose by visit" source={srcWord("ucg2023")}>
          <GlucoseGraph points={glucoseSeries(entries)} height={200} />
        </SheetGroup>
      ) : null}

      <SheetGroup title="Periodic checks" source={srcWord("heartsD")}>
        {blank ? (
          <div className="flex flex-col">
            {checksDone([]).map(({ check }) => (
              <Attr key={check.id} label={check.label} note={check.often}>
                <WriteLine />
              </Attr>
            ))}
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-[0.3em] p-0 text-[0.86em]">
            {checksDone(entries).map(({ check, last }) => (
              <li key={check.id} className={cx("border-tk-line border-b pb-[0.3em]", NUM)}>
                <span className="font-semibold">{check.label}: </span>
                {last ? `${fmtDate(last.on)}, ${last.value}` : "not recorded on this card"}
                <span className="text-tk-ink-3"> · {check.often}</span>
              </li>
            ))}
          </ul>
        )}
      </SheetGroup>

      <SheetGroup title="Initial and follow-up visits" source={srcWord("hearts")}>
        <VisitTable entries={entries} blank={blank} rows={12} />
        <span className="text-tk-ink-3 text-[0.75em]">
          Treatment and insulin as written, one a line: N new, D discontinued (HEARTS card). No dose
          or unit is read or checked.
        </span>
      </SheetGroup>

      {blank ? (
        <SheetGroup
          title="Additional investigations and new complications"
          source={srcWord("hearts")}
        >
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
        </SheetGroup>
      ) : null}

      <div className="break-inside-avoid">
        <SignOff
          items={[
            { label: "Health worker", value: blank ? "" : (visits(entries).at(-1)?.savedBy ?? "") },
            { label: "Signature" },
            { label: "Date", value: blank ? "" : fmtDate(DEMO_TODAY) },
          ]}
          note={
            <>
              Layout is Tether’s own: no current Ugandan diabetes or NCD patient card was found.
              Fields from:{" "}
              {SOURCES.filter((x) => x.status === "read")
                .map((x) => srcWord(x.id))
                .join(" · ")}
              . No reading is judged, no check is called due and no dose is shown; not CSO-signed.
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
  patient: DmPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article style={PAPER_STYLE} className="text-tk-ink flex flex-col gap-[0.8em]">
      <CutSlip
        title="Diabetes card"
        note="Cut along the dashed line and fold on the middle line: the front outside. Each face is 90 × 56 mm, the size of a bank card. The back's rows can continue on a book page."
        faces={[
          <PatientFront key="front" paper patient={patient} entries={entries} blank={blank} />,
          <PatientBack key="back" paper entries={entries} blank={blank} />,
        ]}
      />
      <footer className="text-tk-ink-3 mt-[0.6em] w-full text-[0.7em]">
        Layout is Tether’s own: no Ugandan or WHO patient-held diabetes card or book was found. Its
        fields are the clinic card’s (WHO HEARTS, 2018; UCG 2023).
      </footer>
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────────── */

function History({ entries }: { entries: readonly Entry[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as DmForm | undefined;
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
const STAFF = "Nabirye Esther";

const DRAFTS = (): Record<DmForm, Values> => ({
  reg: { regDate: DEMO_TODAY },
  visit: { visitDate: DEMO_TODAY },
});

const INTRO: Record<DmForm, string> = {
  reg: "No current Ugandan diabetes card was found: the fields are the WHO HEARTS CVD patient treatment card’s (2018) with its diabetes block, and the Uganda Clinical Guidelines’ types, risk factors and complications (2023). The lines below list each section’s source.",
  visit:
    "The HEARTS card’s visit column with what HEARTS-D checks: glucose and whether fasting, HbA1c when done, blood pressure, feet, eyes, treatment and insulin as written, the next visit. Tether does not judge a reading, suggest a medicine, read an insulin dose or say when a check is due.",
};

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: DmForm;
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
  const pts = glucoseSeries(withDraft);
  if (!pts.some((p) => p.id === "draft")) return null;
  return (
    <Panel
      title="On the card"
      icon={<ChartLineIcon {...ICON} className="size-4" />}
      aside="This visit is the latest, ringed"
      pad
    >
      <div className="text-ui text-tk-ink">
        <GlucoseGraph points={pts.slice(-6)} height={190} />
      </div>
    </Panel>
  );
}

const SAVED_WORD: Record<DmForm, string> = {
  reg: "Registration saved to the card.",
  visit: "Visit saved. Write the next date and the reading on his own card.",
};

export function DmWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<DmForm>("visit");
  const [drafts, setDrafts] = useState<Record<DmForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [reference, setReference] = useState(false);
  const [which, setWhich] = useState<"card" | "patient">("card");
  const [paper, setPaper] = useState<"blank" | "filled">("filled");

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
    setEntries((x) => [
      ...x,
      { id: `${form}-${Date.now()}`, savedAt: clock(), savedBy: STAFF, form, values: tidy },
    ]);
    fresh();
    say(SAVED_WORD[form]);
  };

  const name = which === "card" ? "Diabetes patient card" : "Diabetes card, patient's";
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${name}`
      : `${name} · blank`;
  const sheet =
    which === "card" ? (
      <DmPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    ) : (
      <PatientPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    );

  return (
    <div className="flex flex-col gap-5">
      <DmPatientBar patient={SAMPLE_PATIENT} entries={entries} />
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
              <Segments<DmForm>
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
        <DmCard entries={entries} reference={reference} onReference={setReference} />
      ) : view === "patient" ? (
        <div className="flex flex-col gap-3">
          <PatientCard patient={SAMPLE_PATIENT} entries={entries} />
          <Notice>
            His own card, Tether’s layout (no Ugandan or WHO patient-held diabetes card was found):
            the medicines and insulin written last, the next date, and each visit’s sugar with F or
            R. The reading is written as it was taken, with no colour or mark.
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
export function DmCardDemo({
  entries,
  reference = false,
}: {
  entries: readonly Entry[];
  reference?: boolean;
}) {
  const [on, setOn] = useState(reference);
  return <DmCard entries={entries} reference={on} onReference={setOn} />;
}

/** Only the graph, with its key. */
export function DmGraphDemo({ entries }: { entries: readonly Entry[] }) {
  return (
    <div className="text-ui text-tk-ink">
      <GlucoseGraph points={glucoseSeries(entries)} />
    </div>
  );
}

/** Only the periodic checks. */
export function DmChecksDemo({ entries }: { entries: readonly Entry[] }) {
  return (
    <Panel title="Periodic checks" icon={<CalendarCheckIcon {...ICON} className="size-4" />}>
      <PeriodicChecks entries={entries} />
    </Panel>
  );
}

/** The patient's card, front and back. */
export function DmPatientCardDemo({ entries }: { entries: readonly Entry[] }) {
  return <PatientCard patient={SAMPLE_PATIENT} entries={entries} />;
}

/** A printed card in its preview: the clinic card or the patient's, filled or blank. */
export function DmPaperDemo({ which, blank }: { which: "card" | "patient"; blank: boolean }) {
  const name = which === "card" ? "Diabetes patient card" : "Diabetes card, patient's";
  return (
    <PrintPreview paper="A4" head={blank ? `${name} · blank` : `${SAMPLE_PATIENT.name} · ${name}`}>
      {which === "card" ? (
        <DmPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      ) : (
        <PatientPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      )}
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown; the visit form with its graph. */
export function DmFormDemo({ form, values }: { form: DmForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const tidy = clean(fields, v);
  const problems = validate(fields, tidy, DEMO_TODAY, checks);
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
