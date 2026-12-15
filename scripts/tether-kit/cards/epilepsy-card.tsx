/**
 * The epilepsy clinic card: one record kept over many visits, four views. The fill desk (registration once, a
 * visit each time); the card on screen, with seizures since the last visit drawn as ink bars by visit date, the
 * registration and every visit as a row; the card the patient carries, landscape, with the seizure first aid
 * quoted from the sources on its back; and both printed in Tether's own layout, filled or blank.
 *
 * The structure is WHO mhGAP 2.0's epilepsy module (assessment, management, follow-up); the types, causes, side
 * effects, follow-up and first aid are the Uganda Clinical Guidelines' (2023). No Ugandan epilepsy or MNS clinic
 * card was found. The graph is ink: a count is never coloured, banded or flagged, and nothing says controlled. Other
 * conditions (depression, substance use, HIV) and mood are hidden on screen until opened with a reason, and every
 * opening is logged. No medicine is suggested and no dose is shown. Data and rules: `epilepsy-data.ts`. Not yet
 * CSO-signed.
 */
import type { Entry, Problem, Values } from "./card-model";
import type { Reveal } from "./card-ui";
import type { EpiForm, EpiPatient, Quote, SeizurePoint } from "./epilepsy-data";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIcon,
  BrainIcon,
  CalendarClockIcon,
  ChartColumnIcon,
  ClipboardListIcon,
  IdCardIcon,
  MapPinIcon,
  PillIcon,
  PrinterIcon,
  ShieldIcon,
} from "lucide-react";

import { Banner, Button, cx, EmptyState, ICON, Notice, NUM, Tag } from "@/components/tether-kit";
import { PrintPreview } from "../lab-print";
import { PrintCopy } from "../lab-request-print";
import { ageOn } from "./art-care-data";
import { CardForm, FillAside, SectionProgress } from "./card-form";
import { answered, clean, fmtDate, str, validate } from "./card-model";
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
  DEMO_TODAY,
  entryDate,
  epiChecks,
  fieldOf,
  FIELDS,
  FIRST_AID,
  formFields,
  FORMS,
  formSections,
  GET_HELP,
  inOrder,
  lastSeizure,
  latestMeds,
  medLines,
  nextAppointment,
  registration,
  SAMPLE_ENTRIES,
  SAMPLE_FACILITY,
  SAMPLE_PATIENT,
  seizureSeries,
  SOURCES,
  visits,
  weekday,
} from "./epilepsy-data";

/** A source's short name, for the form's footer, the library and the sheet's footnote. */
export const EPI_SRC_WORD: Record<string, string> = {
  ucg2023: "Uganda Clinical Guidelines 2023, 9.1.1",
  mhgap: "WHO mhGAP 2.0 (2016), Epilepsy module",
  mohMns: "MoH Uganda MNS clinic card (not found)",
};
const srcWord = (id: string) => EPI_SRC_WORD[id] ?? id;
const formOf = (id: string | undefined) => FORMS.find((f) => f.id === id);

/* ─── Reveal: other conditions and mood ─────────────────────────────────────────────────────────────── */

/** Why someone opens the hidden fields. The real list is the CSO's to sign. */
export const EPI_REASONS = [
  { value: "seeing", label: "Seeing the patient at this visit" },
  { value: "meds", label: "Reviewing her medicines" },
  { value: "referral", label: "Referring her to a specialist" },
] as const;

const MNS = "mns";
const MNS_WORD = "Other conditions and mood";
const LOG_EMPTY =
  "The hidden fields have not been shown. Each time they are shown or hidden again, it is written here.";
const STAFF = "Akello Grace";

export function useEpiReveal(by: string) {
  return useReveal({
    by,
    title: "Show other conditions and mood",
    verb: "Show them",
    subject: SAMPLE_PATIENT.name,
    reasons: EPI_REASONS,
  });
}

/** "3 seizures" or "Not known". */
const countWord = (n: number | null) =>
  n === null ? "Not known" : `${n} ${n === 1 ? "seizure" : "seizures"}`;

/** One entry in words: "Visit · 0 seizures · 14 Dec 2026". */
function entryWord(e: Entry) {
  const form = formOf(e.form)?.title ?? "Entry";
  const c = str(e.values, "seizureCount");
  const g = e.form === "visit" && c ? `${countWord(Number(c))} · ` : "";
  return `${form} · ${g}${fmtDate(entryDate(e))}`;
}

/* ─── The patient at the head ───────────────────────────────────────────────────────────────────────── */

/** The patient with what the clinic asks first: seizures since the last visit, the last seizure, next visit. */
export function EpiPatientBar({
  patient,
  entries,
}: {
  patient: EpiPatient;
  entries: readonly Entry[];
}) {
  const r = registration(entries);
  const rv: Values = r?.values ?? {};
  const s = seizureSeries(entries).at(-1);
  const last = lastSeizure(entries);
  const meds = latestMeds(entries);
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
              {str(rv, "seizureType") || "Type not recorded"}
              {str(rv, "ageOnset") ? `, first at ${str(rv, "ageOnset")} years` : ""} · Clinic no.{" "}
              <span className="font-tk-mono">{str(rv, "clinicNo") || "not given"}</span>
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
      place={{ title: SAMPLE_FACILITY.healthUnit, note: `${SAMPLE_FACILITY.clinic} · clinic card` }}
      badge={{ icon: <BrainIcon {...ICON} className="size-3" />, label: "Epilepsy clinic card" }}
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
          icon: <ActivityIcon {...ICON} className="size-3.5" />,
          label: "Seizures since the last visit",
          value: s ? countWord(s.count) : "No visit yet",
          note: s ? `${s.from || "Source not given"} · ${fmtDate(s.on)}` : undefined,
        },
        {
          icon: <CalendarClockIcon {...ICON} className="size-3.5" />,
          label: "Last seizure recorded",
          value: last ? fmtDate(last.date) : "Not recorded",
          note: last ? `Written ${fmtDate(last.setOn)}` : undefined,
        },
        {
          icon: <PillIcon {...ICON} className="size-3.5" />,
          label: "Medicines written",
          value: meds?.lines.length ? meds.lines.join(", ") : "None written",
          note: meds ? fmtDate(meds.on) : undefined,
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

/* ─── Seizures by visit: the graph ──────────────────────────────────────────────────────────────────── */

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
 * Seizures since the visit before, one ink bar per visit, placed by date, the count above each bar; a visit whose
 * count was not known is a dashed stub marked "n/k", never a zero. The latest bar is outlined. Ink only: no band,
 * no colour, no target, and no rate is worked out: the days between visits are given in the label and the rows.
 */
export function SeizureGraph({
  points,
  height = 220,
}: {
  points: readonly SeizurePoint[];
  height?: number;
}) {
  const { ref, w } = useWidth(640);
  if (!points.length)
    return <NotRecorded words="No visit on the card yet: the graph starts at the first one." />;
  const max = Math.max(1, ...points.map((p) => p.count ?? 0));
  const step = max > 12 ? 5 : max > 6 ? 2 : 1;
  const hi = Math.ceil((max + 0.5) / step) * step;
  const L = 34;
  const R = 12;
  const T = 22;
  const B = 30;
  const IN = 22;
  const a = dayNo(points[0]!.on);
  const b = dayNo(points.at(-1)!.on);
  const x = (iso: string) =>
    b > a ? L + IN + ((dayNo(iso) - a) / (b - a)) * (w - L - R - 2 * IN) : (L + w - R) / 2;
  const y = (v: number) => T + ((hi - v) / hi) * (height - T - B);
  const base = y(0);
  const ticks: number[] = [];
  for (let t = 0; t <= hi; t += step) ticks.push(t);
  const gap = (w - L - R - 2 * IN) / Math.max(points.length - 1, 1);
  const bw = Math.max(6, Math.min(22, gap * 0.45));
  const every = Math.max(1, Math.ceil((points.length * 52) / Math.max(w - L - R, 1)));
  const summary = `Seizures since the visit before, at ${points.length} ${points.length === 1 ? "visit" : "visits"}: ${points
    .map(
      (p) =>
        `${shortDate(p.on)} ${p.count === null ? "not known" : p.count}${p.days !== null ? ` over ${p.days} days` : ""}`,
    )
    .join(", ")}.`;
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
              <line
                x1={L}
                x2={w - R}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? "var(--tk-ink-2)" : "var(--tk-line)"}
                strokeWidth="1"
              />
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
          {points.map((p, i) => {
            const cx = x(p.on);
            const isLast = i === points.length - 1;
            const top = p.count === null ? base : y(p.count);
            return (
              <g key={p.id}>
                {p.count === null ? (
                  <line
                    x1={cx}
                    x2={cx}
                    y1={base}
                    y2={base - 12}
                    stroke="var(--tk-ink-3)"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                ) : p.count > 0 ? (
                  <rect
                    x={cx - bw / 2}
                    y={top}
                    width={bw}
                    height={base - top}
                    fill={isLast ? "var(--tk-surface)" : "currentColor"}
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                ) : (
                  <line
                    x1={cx - bw / 2}
                    x2={cx + bw / 2}
                    y1={base}
                    y2={base}
                    stroke="currentColor"
                    strokeWidth="3"
                  />
                )}
                <text
                  x={cx}
                  y={(p.count === null ? base - 12 : top) - 6}
                  textAnchor="middle"
                  fill={p.count === null ? "var(--tk-ink-3)" : "currentColor"}
                  fontWeight={600}
                  className="tabular-nums"
                >
                  {p.count === null ? "n/k" : p.count}
                </text>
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
      <SeizureKey />
    </div>
  );
}

/** The graph's key, in words. */
export function SeizureKey() {
  return (
    <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <rect x="2" y="1" width="6" height="8" fill="var(--tk-ink)" />
        </svg>
        Seizures since the visit before, at each visit
      </li>
      <li className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 10 10" aria-hidden className="size-2.5 shrink-0">
          <rect x="2" y="1" width="6" height="8" fill="none" stroke="var(--tk-ink)" />
        </svg>
        Latest visit
      </li>
      <li className="text-tk-ink-3">n/k not known · placed by date · gaps between visits differ</li>
    </ul>
  );
}

/* ─── Visits as rows ────────────────────────────────────────────────────────────────────────────────── */

/** A written medicine list as lines. */
function MedList({ written, empty = "None written" }: { written: string; empty?: string }) {
  const lines = medLines(written);
  if (!lines.length) return <NotRecorded words={empty} />;
  return (
    <ul className="m-0 flex list-none flex-col gap-[0.15em] p-0">
      {lines.map((l, i) => (
        <li key={`${l}-${i}`}>{l}</li>
      ))}
    </ul>
  );
}

const sideWord = (v: Values) => {
  const l = (v.sideEffects as readonly string[] | undefined) ?? [];
  const x = l.filter((s) => s !== "Others");
  if (str(v, "sideOther")) x.push(str(v, "sideOther"));
  return x.join(", ");
};

/** Mood at a visit: hidden on screen unless opened; printed only when opened. */
function MoodValue({ v, hide }: { v: Values; hide: boolean }) {
  if (!str(v, "mood")) return null;
  return (
    <span className="text-tk-ink-3 block pt-[0.2em]">
      Mood:{" "}
      {hide ? (
        <span className="text-tk-ink-3">hidden on screen</span>
      ) : (
        <span className="text-tk-ink-2">{str(v, "mood")}</span>
      )}
    </span>
  );
}

interface Col {
  head: string;
  cell: (e: Entry, days: number | null, hide: boolean) => ReactNode;
  wide?: boolean;
}

/** The visit columns, shared by the screen and the sheet. */
const VISIT_COLS: readonly Col[] = [
  { head: "Date attended", cell: (e) => fmtDate(entryDate(e)) },
  {
    head: "Seizures since last visit",
    cell: (e, days) => (
      <span className="flex flex-col">
        <span className="font-semibold">
          {str(e.values, "seizureCount") || <NotRecorded words="Not known" />}
        </span>
        {days !== null ? <span className="text-tk-ink-3">over {days} days</span> : null}
        {str(e.values, "countFrom") ? (
          <span className="text-tk-ink-3">{str(e.values, "countFrom")}</span>
        ) : null}
        {str(e.values, "lastSeizure") ? (
          <span>Last {fmtDate(str(e.values, "lastSeizure"))}</span>
        ) : null}
      </span>
    ),
  },
  {
    head: "Seizure diary, as written",
    cell: (e) => (
      <span className="flex flex-col">
        <span>{str(e.values, "diary") || <NotRecorded words="Not written" />}</span>
        {str(e.values, "injury") ? (
          <span className="text-tk-ink-3">Injury: {str(e.values, "injury")}</span>
        ) : null}
      </span>
    ),
    wide: true,
  },
  {
    head: "Side effects · mood",
    cell: (e, _d, hide) => (
      <>
        {sideWord(e.values) || <NotRecorded words="Not asked" />}
        <MoodValue v={e.values} hide={hide} />
      </>
    ),
  },
  { head: "Medicines given", cell: (e) => <MedList written={str(e.values, "medsGiven")} /> },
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

/** Every visit as a row, oldest first. With `hide`, mood is not shown. */
export function VisitTable({
  entries,
  blank,
  rows = 10,
  hide = true,
}: {
  entries: readonly Entry[];
  blank?: boolean;
  rows?: number;
  hide?: boolean;
}) {
  const list = blank ? [] : visits(entries);
  const days = new Map(seizureSeries(entries).map((p) => [p.id, p.days]));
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
                    {c.cell(e, days.get(e.id) ?? null, hide)}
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
function VisitLines({ entries, hide }: { entries: readonly Entry[]; hide: boolean }) {
  const rows = visits(entries).reverse();
  const days = new Map(seizureSeries(entries).map((p) => [p.id, p.days]));
  if (!rows.length) return <p className="text-cap text-tk-ink-3 m-0 px-3 py-3">No visit yet.</p>;
  return (
    <Lines label="Visits">
      {rows.map((e) => {
        const v = e.values;
        const c = str(v, "seizureCount");
        const d = days.get(e.id);
        const meds = medLines(str(v, "medsGiven"));
        return (
          <Line
            key={e.id}
            title={`${fmtDate(entryDate(e))} · ${c ? countWord(Number(c)) : "seizures not known"}${
              d ? ` over ${d} days` : ""
            }`}
            note={[
              str(v, "countFrom") && `From ${str(v, "countFrom").toLowerCase()}`,
              str(v, "lastSeizure") && `Last ${fmtDate(str(v, "lastSeizure"))}`,
              str(v, "diary"),
              sideWord(v) && `Side effects: ${sideWord(v)}`,
              str(v, "mood") && (hide ? "Mood: hidden on screen" : `Mood: ${str(v, "mood")}`),
              meds.length ? meds.join(", ") : "No medicine written",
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
  "seizureType",
  "convulsive",
  "ageOnset",
  "seizuresPastYear",
  "aura",
  "dxWhere",
  "eeg",
  "eegNote",
  "causes",
  "causesOther",
  "familyHx",
  "triggers",
  "triggersOther",
  "childbearing",
  "pregnancy",
  "breastfeeding",
  "healer",
  "carer",
  "regNotes",
];
const HIDDEN_KEYS = ["comorbid", "comorbidOther"];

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
  const keys = REG_KEYS.filter((k) => {
    const f = fieldOf(k);
    return (!f.show || f.show(v)) && answered(v, f);
  });
  const hidden = HIDDEN_KEYS.filter((k) => answered(v, fieldOf(k)));
  const open = reveal.isShown(MNS);
  return (
    <div className="@container flex flex-col gap-3 px-3 py-3">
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
          <dt className="text-cap text-tk-ink-3">Medicines at registration</dt>
          <dd className="text-tk-ink m-0 font-medium">
            <MedList written={str(v, "medsAtReg")} empty="None written at registration" />
          </dd>
        </div>
      </dl>
      <div className="border-tk-line flex flex-col gap-2 border-t pt-3">
        <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-2">
          <ShieldIcon {...ICON} className="size-3.5" />
          {MNS_WORD}
        </span>
        {!hidden.length ? (
          <NotRecorded words="None recorded" />
        ) : !open ? (
          <Hidden
            words="Other conditions and mood hidden"
            show="Show"
            onShow={() => reveal.ask(MNS, MNS_WORD, where)}
          />
        ) : (
          <Revealed>
            <span className="flex flex-col gap-2">
              <dl className="text-ui m-0 grid grid-cols-1 gap-x-6 gap-y-3 @md:grid-cols-2">
                {hidden.map((k) => (
                  <div key={k} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="text-cap text-tk-ink-3">{fieldOf(k).label}</dt>
                    <dd className="text-tk-ink m-0 font-medium">
                      <SheetValue f={fieldOf(k)} v={v} blank={false} />
                    </dd>
                  </div>
                ))}
              </dl>
              <span>
                <HideAgain onHide={() => reveal.hide(MNS, MNS_WORD, where)} />
              </span>
            </span>
          </Revealed>
        )}
      </div>
    </div>
  );
}

/** The card as the clinic reads it: seizures by visit, the registration, the visits, the access log. */
export function EpiCard({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  if (!entries.length)
    return (
      <EmptyState
        icon={<BrainIcon {...ICON} className="size-4" />}
        title="No entries on this card yet"
        body="Start with the registration on the New entry view, then the first visit: the graph starts at the first visit."
      />
    );
  const hide = !reveal.isShown(MNS);
  return (
    <div className="@container flex flex-col gap-6">
      <Panel
        title="Seizures by visit"
        icon={<ChartColumnIcon {...ICON} className="size-4" />}
        aside="Since the visit before, as counted"
        pad
      >
        <div className="text-ui text-tk-ink flex flex-col gap-3">
          <SeizureGraph points={seizureSeries(entries)} />
          <Notice>
            Each bar is the number written at that visit, from her diary or her account. Visits are
            not evenly spaced, so the days between them are given in the rows. Tether works out no
            rate and does not say whether seizures are controlled.
          </Notice>
        </div>
      </Panel>
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Registration" icon={<IdCardIcon {...ICON} className="size-4" />}>
          <Registration entries={entries} reveal={reveal} where="Card, registration" />
        </Panel>
        <RevealLog items={reveal.log} empty={LOG_EMPTY} />
      </div>
      <Panel
        title="Visits"
        count={visits(entries).length}
        icon={<ClipboardListIcon {...ICON} className="size-4" />}
        actions={
          hide ? null : <HideAgain onHide={() => reveal.hide(MNS, MNS_WORD, "Card, visits")} />
        }
      >
        <div className="hidden @4xl:block">
          <div className="text-ui text-tk-ink px-3 py-2">
            <VisitTable entries={entries} hide={hide} />
          </div>
        </div>
        <div className="@4xl:hidden">
          <VisitLines entries={entries} hide={hide} />
        </div>
      </Panel>
    </div>
  );
}

/* ─── The patient's own card: landscape, two faces in em ────────────────────────────────────────────── */

/** The front: who, the carer, the medicines written last time, and the next appointment. */
export function PatientFront({
  patient,
  entries,
  blank,
  paper,
}: {
  patient: EpiPatient;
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
      label="Clinic card, front"
      kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic}`}
      title="Clinic card"
      emblem={<IdCardIcon {...ICON} className="size-[1.15em]" />}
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
          <div className="grid grid-cols-2 gap-x-[1em]">
            <Attr label="Hospital no.">
              {w(<span className="font-tk-mono">{patient.id}</span>)}
            </Attr>
            <Attr label="Phone">{w(str(v, "phone") || <NotRecorded />)}</Attr>
          </div>
          <Attr label="Carer">{w(str(v, "carer") || <NotRecorded />)}</Attr>
        </dl>,
        <div key="meds" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">
            {meds?.on ? `Medicines written ${fmtDate(meds.on)}` : "Medicines written"}
          </span>
          {blank ? (
            <span className="flex flex-col gap-[0.6em] pt-[0.2em]">
              <WriteLine />
              <WriteLine />
            </span>
          ) : meds?.lines.length ? (
            <ul className="m-0 flex list-none flex-col gap-[0.15em] p-0 text-[0.95em] font-medium">
              {meds.lines.map((l, i) => (
                <li key={`${l}-${i}`}>{l}</li>
              ))}
            </ul>
          ) : (
            <NotRecorded words="None written" />
          )}
          <span className="text-tk-ink-3 text-[0.7em]">
            Take them as the clinic wrote them. Bring them, your diary and this card to every visit.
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
        { label: "Signature" },
        {
          label: "Registered",
          value: str(v, "regDate") ? fmtDate(str(v, "regDate")) : undefined,
        },
      ]}
    />
  );
}

/** A list of quoted lines with their sources. */
function QuoteList({ items }: { items: readonly Quote[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-[0.35em] p-0 text-[0.8em] leading-[1.3]">
      {items.map((q) => (
        <li key={q.text}>
          “{q.text}”<span className="text-tk-ink-3 text-[0.85em]"> {q.cite}</span>
        </li>
      ))}
    </ul>
  );
}

/** The back: seizure first aid and when to get help, quoted word for word from the cited sources. */
export function PatientBack({ paper }: { paper?: boolean }) {
  return (
    <LandscapeCard
      paper={paper}
      label="Clinic card, back"
      kicker="For anyone with her during a seizure · quoted, not CSO-signed"
      title="Seizure first aid"
      columns={[
        <div key="aid" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">First aid</span>
          <QuoteList items={FIRST_AID} />
        </div>,
        <div key="help" className="flex min-w-0 flex-col gap-[0.3em]">
          <span className="text-tk-ink-3 text-[0.78em]">Get help</span>
          <QuoteList items={GET_HELP} />
        </div>,
      ]}
    />
  );
}

/** The card as the patient carries it: front and back. */
export function PatientCard({
  patient,
  entries,
}: {
  patient: EpiPatient;
  entries: readonly Entry[];
}) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-4 @6xl:grid-cols-2">
        <CardFaceFrame label="Front">
          <PatientFront patient={patient} entries={entries} blank={false} />
        </CardFaceFrame>
        <CardFaceFrame label="Back">
          <PatientBack />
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
 * The card on A4: who; the registration; seizures by visit; every visit; who signs. Blank, it is the card filled by
 * hand in downtime. With `hide`, other conditions and mood print as "hidden" (open them first to print them).
 */
export function EpiPaper({
  patient,
  entries,
  blank,
  hide,
}: {
  patient: EpiPatient;
  entries: readonly Entry[];
  blank: boolean;
  hide: boolean;
}) {
  const r = blank ? undefined : registration(entries);
  const v: Values = r?.values ?? {};
  const w = (x: ReactNode) => (blank ? <WriteLine /> : x);
  const regSections = formSections("reg").filter((s) => s.id !== "client");
  return (
    <article style={PAPER_STYLE} className="text-tk-ink @container flex flex-col">
      <SheetHead
        kicker={`${SAMPLE_FACILITY.healthUnit} · ${SAMPLE_FACILITY.clinic} · district ${SAMPLE_FACILITY.district}`}
        title="Epilepsy clinic card"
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
          { label: "Carer", value: w(str(v, "carer") || <NotRecorded />) },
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
                  <SheetValue f={f} v={v} blank={blank} hide={hide} />
                )}
              </Attr>
            ),
          )}
        </SheetSection>
      ))}

      {!blank ? (
        <SheetGroup title="Seizures by visit" source={srcWord("mhgap")}>
          <SeizureGraph points={seizureSeries(entries)} height={180} />
        </SheetGroup>
      ) : null}

      <SheetGroup title="Visits" source={srcWord("mhgap")}>
        <VisitTable entries={entries} blank={blank} rows={12} hide={hide} />
        <span className="text-tk-ink-3 text-[0.75em]">
          Seizures as counted from her diary or account; medicines as written, one a line. No dose
          is read or checked; no rate or control is worked out.
        </span>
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
              Layout is Tether’s own: no Ugandan epilepsy or MNS clinic card was found. Fields from:{" "}
              {SOURCES.filter((x) => x.status === "read")
                .map((x) => srcWord(x.id))
                .join(" · ")}
              . No seizure count is judged and no dose is shown; not CSO-signed.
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
  patient: EpiPatient;
  entries: readonly Entry[];
  blank: boolean;
}) {
  return (
    <article style={PAPER_STYLE} className="text-tk-ink flex flex-col gap-[0.8em]">
      <CutSlip
        title="Clinic card"
        note="Cut along the dashed line and fold on the middle line: the front outside. Each face is 90 mm wide, the width of a bank card; the back grows to fit the quoted first aid."
        faces={[
          <PatientFront key="front" paper patient={patient} entries={entries} blank={blank} />,
          <PatientBack key="back" paper />,
        ]}
      />
      <footer className="text-tk-ink-3 mt-[0.6em] w-full text-[0.7em]">
        Layout is Tether’s own: no Ugandan or WHO patient-held epilepsy card was found. The first
        aid is quoted from UCG 2023 (pp. 489–490) and mhGAP 2.0 (p. 64), awaiting the CSO’s
        sign-off.
      </footer>
    </article>
  );
}

/* ─── Saved entries on the fill desk ────────────────────────────────────────────────────────────── */

function History({ entries, reveal }: { entries: readonly Entry[]; reveal: Reveal }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const e = entries.find((x) => x.id === openId) ?? null;
  const form = e?.form as EpiForm | undefined;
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
        foot="A saved entry is never changed: a correction is a new entry. Other conditions and mood stay hidden until shown with a reason."
      />
      <EntryDialog
        open={!!e}
        title={e ? entryWord(e) : "Entry"}
        description={e ? `${SAMPLE_PATIENT.name} · saved ${e.savedAt} by ${e.savedBy}` : ""}
        sections={form ? formSections(form) : []}
        fields={form ? formFields(form) : []}
        values={e?.values ?? {}}
        hide={!reveal.isShown(MNS)}
        onShow={() => reveal.ask(MNS, MNS_WORD, "Saved entry")}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

/* ─── The workbench page ────────────────────────────────────────────────────────────────────────────── */

type View = "fill" | "card" | "patient" | "print";

const DRAFTS = (): Record<EpiForm, Values> => ({
  reg: { regDate: DEMO_TODAY },
  visit: { visitDate: DEMO_TODAY },
});

const INTRO: Record<EpiForm, string> = {
  reg: "No Ugandan epilepsy or MNS clinic card was found: the fields follow WHO mhGAP 2.0’s epilepsy assessment (2016) with the Uganda Clinical Guidelines’ types and causes (2023). The lines below list each section’s source.",
  visit:
    "mhGAP’s follow-up at every contact: seizures since the last visit, side effects, new symptoms of depression or anxiety, pregnancy, medicines as written and adherence. Tether does not judge control, suggest a medicine or a dose, or say when to stop one.",
};

function FillForm({
  form,
  values,
  onChange,
  tried,
  problems,
}: {
  form: EpiForm;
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

/** The draft visit's count on the graph, outlined as the latest: what the card will show once saved. */
function DraftGraph({ entries, draft }: { entries: readonly Entry[]; draft: Values }) {
  if (!str(draft, "visitDate")) return null;
  const withDraft: Entry[] = [
    ...entries,
    { id: "draft", savedAt: "", savedBy: "", form: "visit", values: draft },
  ];
  const pts = seizureSeries(withDraft);
  return (
    <Panel
      title="On the card"
      icon={<ChartColumnIcon {...ICON} className="size-4" />}
      aside="This visit is the latest, outlined"
      pad
    >
      <div className="text-ui text-tk-ink">
        <SeizureGraph points={pts.slice(-6)} height={180} />
      </div>
    </Panel>
  );
}

const SAVED_WORD: Record<EpiForm, string> = {
  reg: "Registration saved to the card.",
  visit: "Visit saved. Write the next date on her own card.",
};

export function EpiWorkbench({ say }: { say: (text: string) => void }) {
  const [view, setView] = useState<View>("fill");
  const [entries, setEntries] = useState<Entry[]>(() => [...SAMPLE_ENTRIES]);
  const [form, setForm] = useState<EpiForm>("visit");
  const [drafts, setDrafts] = useState<Record<EpiForm, Values>>(DRAFTS);
  const [tried, setTried] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [which, setWhich] = useState<"card" | "patient">("card");
  const [paper, setPaper] = useState<"blank" | "filled">("filled");
  const reveal = useEpiReveal(STAFF);

  const fields = formFields(form);
  const tidy = clean(fields, drafts[form]);
  const problems = validate(fields, tidy, DEMO_TODAY, epiChecks);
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

  const hide = paper === "filled" && !reveal.isShown(MNS);
  const name = which === "card" ? "Epilepsy clinic card" : "Clinic card, patient's";
  const head =
    paper === "filled"
      ? `${SAMPLE_PATIENT.name} · ${SAMPLE_PATIENT.id} · ${name}`
      : `${name} · blank`;
  const sheet =
    which === "card" ? (
      <EpiPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} hide={hide} />
    ) : (
      <PatientPaper patient={SAMPLE_PATIENT} entries={entries} blank={paper === "blank"} />
    );

  return (
    <div className="flex flex-col gap-5">
      <EpiPatientBar patient={SAMPLE_PATIENT} entries={entries} />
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
              <Segments<EpiForm>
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
            <History entries={entries} reveal={reveal} />
          </FillAside>
        </div>
      ) : view === "card" ? (
        <EpiCard entries={entries} reveal={reveal} />
      ) : view === "patient" ? (
        <div className="flex flex-col gap-3">
          <PatientCard patient={SAMPLE_PATIENT} entries={entries} />
          <Notice>
            Her own card, Tether’s layout (no Ugandan or WHO patient-held epilepsy card was found).
            The front does not name the condition; the back quotes the seizure first aid from UCG
            2023 and mhGAP 2.0 word for word, awaiting the CSO’s sign-off. Nothing hidden on the
            clinic card is on it.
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
              ? hide
                ? "A4, black and white. Other conditions and mood print as hidden: show them on the Card view first to print them."
                : "A4, black and white, with other conditions and mood shown (opened with a reason)."
              : "A4, one folded card per sheet. The patient’s card holds no hidden field."}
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

/** The card over a fixed set of entries, with its own reveal and log. */
export function EpiCardDemo({ entries }: { entries: readonly Entry[] }) {
  const reveal = useEpiReveal(STAFF);
  return (
    <>
      <EpiCard entries={entries} reveal={reveal} />
      {reveal.dialog}
    </>
  );
}

/** Only the graph, with its key. */
export function EpiGraphDemo({ entries }: { entries: readonly Entry[] }) {
  return (
    <div className="text-ui text-tk-ink">
      <SeizureGraph points={seizureSeries(entries)} />
    </div>
  );
}

/** The patient's card, front and back. */
export function EpiPatientCardDemo({ entries }: { entries: readonly Entry[] }) {
  return <PatientCard patient={SAMPLE_PATIENT} entries={entries} />;
}

/** A printed card in its preview: the clinic card (hidden fields as hidden) or the patient's, filled or blank. */
export function EpiPaperDemo({ which, blank }: { which: "card" | "patient"; blank: boolean }) {
  const name = which === "card" ? "Epilepsy clinic card" : "Clinic card, patient's";
  return (
    <PrintPreview paper="A4" head={blank ? `${name} · blank` : `${SAMPLE_PATIENT.name} · ${name}`}>
      {which === "card" ? (
        <EpiPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} hide />
      ) : (
        <PatientPaper patient={SAMPLE_PATIENT} entries={SAMPLE_ENTRIES} blank={blank} />
      )}
    </PrintPreview>
  );
}

/** One form with its answers and every problem shown; the visit form with its graph. */
export function EpiFormDemo({ form, values }: { form: EpiForm; values: Values }) {
  const [v, setV] = useState<Values>(values);
  const fields = formFields(form);
  const tidy = clean(fields, v);
  const problems = validate(fields, tidy, DEMO_TODAY, epiChecks);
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
