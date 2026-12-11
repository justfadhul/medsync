/**
 * The prescribing tool, redrawn with the tether-clinical-ui skill (.agents/skills/tether-clinical-ui).
 * It runs on the product's own engines: the general formulary (MS-RX-CAT-001), the signed regimens, the plan
 * checks and the will-read sentence. Nothing here invents a dose: the prescriber types it, or picks a signed
 * regimen. The patient and their facts are sample content.
 */
import type { CultureState, PlanCheck, PlanCheckContext } from "@/lib/prescribing/plan-checks";
import type { AnswerId, FluidPurpose, PlanRx } from "@/lib/prescribing/plan-rx";
import type {
  DoseUnit,
  Drug,
  FormularyRoute,
  RxCourse,
  RxFrequency,
} from "@/lib/prescribing/reference/formulary-types";
import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckIcon,
  ChevronDownIcon,
  CircleSlashIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import { cx, EASE, FOCUS, ICON, NUM, StatusTag, Tag } from "@/components/tether-kit";
import {
  BAND_WORD,
  classById,
  diagnosisLink,
  drugById,
  DRUGS,
  drugsInClass,
  isFluid,
  patientBand,
  REFERENCE_TAG_WORD,
  referenceTag,
  resolveRegimens,
  searchDrugs,
} from "@/lib/prescribing/formulary";
import {
  needingAnswer,
  OUTCOME_WORD,
  planChecks,
  verifyAnswers,
} from "@/lib/prescribing/plan-checks";
import {
  CHECK_REASONS,
  COURSE_WORD,
  DILUENTS,
  durationWords,
  EDIT_FIELD_WORD,
  fluidRate,
  FREQUENCY_WORD,
  INFUSION_OVER,
  OVERRIDE_REASONS,
  PURPOSE_WORD,
  regimenEdits,
  ROUTE_WORD,
  STOCK_REASONS,
  willRead,
} from "@/lib/prescribing/plan-rx";
import {
  DOSE_UNITS,
  RX_COURSES,
  RX_FREQUENCIES,
} from "@/lib/prescribing/reference/formulary-types";

/* ─── Sample patient (synthetic; labelled once on the page) ─────────────────────────────────────────── */

const PATIENT = {
  label: "SAMPLE, Patient Three",
  family: "SAMPLE",
  given: "Patient Three",
  born: "14-Mar-1950",
  ageYears: 76,
  sex: "female" as const,
  sexWord: "Female",
  id: "SAMPLE-0003",
  weight: { kg: 58, at: "2026-12-09T23:10:00+03:00", source: "triage" },
  weightWhen: "23:10, triage",
  allergies: [{ substance: "Cephalosporins", reaction: "rash" }],
  glucose: { value: 6.2, at: "2026-12-09T23:10:00+03:00" },
  glucoseWhen: "23:10",
};
const PROBLEMS = [
  { id: "p-sepsis", display: "Sepsis", profile: "dx.sepsis", cultures: true },
  {
    id: "p-meningitis",
    display: "Bacterial meningitis",
    profile: "dx.meningitis_bacterial",
    cultures: true,
  },
  {
    id: "p-hypothermia",
    display: "Hypothermia, cause not yet known",
    profile: "",
    cultures: false,
  },
];

/**
 * Who the tool prescribes for, and the facts its checks read. The page uses the sample above; a desk
 * that embeds the dialog (the clerking plan) gives its own patient and problems through the context.
 */
export interface RxPatient {
  label: string;
  born: string | null;
  ageYears: number;
  sex: "female" | "male";
  sexWord: string;
  id: string | null;
  weight: { kg: number; at: string; source: string } | null;
  weightWhen: string | null;
  allergies: readonly { substance: string; reaction: string | null }[];
  allergyStatus: PlanCheckContext["allergyStatus"];
  glucose: { value: number; at: string } | null;
  glucoseWhen: string | null;
}
export interface RxProblem {
  id: string;
  display: string;
  profile: string;
  cultures: boolean;
}
export interface RxEnv {
  patient: RxPatient;
  problems: readonly RxProblem[];
  kidneyTestPlanned: boolean;
  bloodCulture: CultureState;
}
const SAMPLE_ENV: RxEnv = {
  patient: { ...PATIENT, allergyStatus: "has_allergies" },
  problems: PROBLEMS,
  kidneyTestPlanned: false,
  bloodCulture: "none",
};
export const RxEnvContext = createContext<RxEnv>(SAMPLE_ENV);

const FLUID_DRUGS = ["sodium_chloride_0_9", "ringers_lactate", "glucose_5", "glucose_10"];
const VOLUMES = [250, 500, 1000] as const;
const OVER_BOLUS = [15, 30, 60] as const;
const OVER_INFUSION = [240, 360, 480, 720, 1440] as const;
const PURPOSES: FluidPurpose[] = ["bolus", "maintenance", "replacement"];

/* ─── State (the product dialog's own shape) ────────────────────────────────────────────────────────── */

interface FluidState {
  purpose: FluidPurpose | null;
  volumeMl: number | null;
  overMinutes: number | null;
  delivery: "pump" | "gravity" | null;
  dropsPerMl: 20 | 60 | null;
  warmed: boolean;
}
export interface State {
  problemId: string;
  drugId: string | null;
  mode: "drug" | "fluid";
  regimenId: string | null;
  dose: string;
  unit: DoseUnit;
  strength: string | null;
  route: FormularyRoute | null;
  method: string | null;
  infusionOver: (typeof INFUSION_OVER)[number] | null;
  diluent: (typeof DILUENTS)[number] | null;
  frequency: RxFrequency | null;
  prn: boolean;
  course: RxCourse | null;
  start: "now" | "next_round";
  note: string;
  fluid: FluidState;
  answers: Record<string, { answer: AnswerId; text?: string }>;
  witness: string;
  typedDose: string;
}
const EMPTY_FLUID: FluidState = {
  purpose: null,
  volumeMl: null,
  overMinutes: null,
  delivery: null,
  dropsPerMl: null,
  warmed: false,
};
/** A fluid picked from the fluids group is a fluid; a fluid with a signed drug regimen is a drug from the list. */
function modeFor(d: Drug | undefined, via: "fluids" | "list"): "drug" | "fluid" {
  if (!d) return "drug";
  if (via === "fluids") return "fluid";
  return isFluid(d) && !d.dose.regimens.some((r) => !r.fluidPurpose) ? "fluid" : "drug";
}
export function initial(problemId: string, drugId: string | null, via: "fluids" | "list"): State {
  const drug = drugId ? drugById(drugId) : undefined;
  const mode = modeFor(drug, via);
  return {
    problemId,
    drugId,
    mode,
    regimenId: null,
    dose: "",
    unit: mode === "fluid" ? "mL" : "mg",
    strength: null,
    route: mode === "fluid" ? "iv" : drug?.routes.length === 1 ? drug.routes[0]! : null,
    method: null,
    infusionOver: null,
    diluent: null,
    frequency: null,
    prn: false,
    course: null,
    start: "now",
    note: "",
    fluid: EMPTY_FLUID,
    answers: {},
    witness: "",
    typedDose: "",
  };
}
/** What was typed, as a number: digits with at most one decimal point; anything else is not a dose. */
const doseOf = (text: string): number | null => {
  const t = text.trim();
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
};
const intermittent = (m: string | null) => !!m && /intermittent infusion/i.test(m);

function toRx(s: State, drug: Drug | undefined, weightAt: string | null): PlanRx | null {
  if (!drug || !s.route) return null;
  const fluidMode = s.mode === "fluid";
  const f = s.fluid;
  return {
    clientKey: "draft-line",
    kind: fluidMode ? "fluid" : "drug",
    drugId: drug.id,
    conditionId: null,
    regimenId: s.regimenId,
    doseNum: fluidMode ? f.volumeMl : doseOf(s.dose),
    unit: fluidMode ? "mL" : s.unit,
    strength: s.strength,
    route: fluidMode ? "iv" : s.route,
    method: fluidMode
      ? f.delivery === "gravity"
        ? "Gravity drip"
        : f.delivery === "pump"
          ? "Infusion pump"
          : null
      : s.method,
    infusionOver: fluidMode ? null : s.infusionOver,
    diluent: fluidMode ? null : s.diluent,
    frequency: fluidMode ? "stat" : (s.frequency ?? "stat"),
    prn: fluidMode ? false : s.prn,
    course: fluidMode ? null : s.course,
    start: s.start,
    note: s.note.trim() || null,
    fluid:
      fluidMode && f.purpose && f.volumeMl && f.overMinutes && f.delivery
        ? {
            purpose: f.purpose,
            volumeMl: f.volumeMl,
            overMinutes: f.overMinutes,
            delivery: f.delivery,
            dropsPerMl: f.delivery === "gravity" ? f.dropsPerMl : null,
            warmed: f.warmed,
          }
        : null,
    answers: Object.entries(s.answers).map(([code, a]) => ({
      code,
      answer: a.answer,
      text: a.text,
    })),
    witness: s.witness.trim() || null,
    weightAt,
    typedDose: s.typedDose.trim() ? Number(s.typedDose) : null,
  };
}
/** Why the line cannot be added yet, in words; null when it can. */
function blocked(s: State, drug: Drug | undefined, rx: PlanRx | null, verdict: string | null) {
  if (!drug) return "Choose a medicine.";
  if (!s.route) return "Choose the route.";
  if (s.mode === "fluid") {
    const f = s.fluid;
    if (!f.purpose) return "Choose what the fluid is for.";
    if (!f.volumeMl) return "Choose the volume.";
    if (!f.overMinutes) return "Choose how long it runs.";
    if (!f.delivery) return "Choose pump or gravity drip.";
    if (f.delivery === "gravity" && !f.dropsPerMl)
      return "Choose the giving set: 20 or 60 drops per mL.";
  } else {
    if (s.dose.trim() && doseOf(s.dose) == null) return "The dose must be a number, such as 0.5.";
    if (doseOf(s.dose) == null) return "Type the dose.";
    if (!s.frequency) return "Choose how often.";
    if (intermittent(s.method) && (!s.infusionOver || !s.diluent))
      return "Choose how long the infusion runs and what it is diluted in.";
  }
  if (!rx) return "Complete the prescription.";
  return verdict;
}

/** The medicines the product's allergy check stops for this patient, so the list can say so before one is chosen. */
const allergicSet = (p: RxPatient) =>
  new Set(
    DRUGS.filter((d) => {
      const rx = toRx({ ...initial("", d.id, "list"), route: d.routes[0] ?? null }, d, null);
      return (
        !!rx &&
        planChecks(d, rx, {
          ageYears: p.ageYears,
          weight: p.weight,
          allergies: p.allergies.map((a) => ({ substance: a.substance })),
          allergyStatus: p.allergyStatus,
          conditions: [],
          creatinine: null,
          kidneyTestPlanned: false,
          glucose: p.glucose,
          sepsisTypeProblem: false,
          bloodCulture: "none",
          others: [],
          cosign: "allowed",
          sex: p.sex,
          pregnancy: null,
        }).some((c) => c.code === "allergy" && c.outcome === "stop")
      );
    }).map((d) => d.id),
  );

export interface Line {
  key: string;
  state: State;
  drugName: string;
  sentence: string;
  problem: string;
  reasons: string;
}

/* ─── Small parts at the skill's sizes: 32 px controls, 14 px text, 16 px icons ─────────────────────── */

const ic = "size-4 shrink-0";

function Btn({
  tone = "plain",
  size = "m",
  icon,
  off,
  onClick,
  children,
}: {
  tone?: "primary" | "plain" | "quiet";
  size?: "m" | "l";
  icon?: ReactNode;
  /** Why it cannot act; the button stays focusable and says so. */
  off?: string | null;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-disabled={off ? true : undefined}
      title={off ?? undefined}
      onClick={() => !off && onClick?.()}
      className={cx(
        "rounded-ctl text-body inline-flex shrink-0 items-center justify-center gap-2 font-medium text-nowrap",
        "pointer-coarse:min-h-11",
        size === "l" ? "h-9 px-4" : "h-8 px-3",
        tone === "primary"
          ? "bg-tk-brand text-tk-on-brand hover:opacity-90"
          : tone === "plain"
            ? "border-tk-line-strong bg-tk-surface text-tk-ink hover:bg-tk-hover border"
            : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
        off && "cursor-not-allowed opacity-45 hover:opacity-45",
        EASE,
        FOCUS,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/** One choice in a group: chosen by tint, edge and a tick, never by colour alone. */
function Pick({
  on,
  onPress,
  children,
}: {
  on: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPress}
      className={cx(
        "rounded-ctl text-body inline-flex h-8 items-center gap-1.5 border px-3 text-nowrap",
        "pointer-coarse:min-h-11",
        on
          ? "border-tk-accent bg-tk-accent-tint text-tk-ink font-medium"
          : "border-tk-line-strong bg-tk-surface text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
        EASE,
        FOCUS,
      )}
    >
      {on ? <CheckIcon {...ICON} className="text-tk-accent size-3.5 shrink-0" /> : null}
      {children}
    </button>
  );
}

function Picks<V extends string | number>({
  label,
  options,
  value,
  onPick,
  word = (v) => String(v),
}: {
  label: string;
  options: readonly V[];
  value: V | null;
  onPick: (v: V) => void;
  word?: (v: V) => string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Pick key={String(o)} on={value === o} onPress={() => onPick(o)}>
          {word(o)}
        </Pick>
      ))}
    </div>
  );
}

/** The label column and its control, on one grid down the form. */
const LABELLED = "sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:items-start";

function Row({
  label,
  hint,
  stack,
  children,
}: {
  label: string;
  hint?: string;
  /** Label above the control: for a narrow column. */
  stack?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx("grid gap-x-4 gap-y-2", !stack && LABELLED)}>
      <div className={cx("flex items-baseline gap-2", !stack && "sm:flex-col sm:gap-0 sm:pt-1.5")}>
        <span className="text-ui text-tk-ink-2 font-medium">{label}</span>
        {hint ? <span className="text-cap text-tk-ink-3">{hint}</span> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const Group = ({ children }: { title: string; children: ReactNode }) => (
  <div className="border-tk-line flex flex-col gap-4 border-t pt-5 first:border-t-0 first:pt-0">
    {children}
  </div>
);

const FIELD = cx(
  "rounded-ctl border-tk-line-strong bg-tk-surface text-body text-tk-ink placeholder:text-tk-ink-4 border px-3",
  "focus-visible:border-tk-accent focus-visible:outline-tk-accent outline-none focus-visible:outline-2 focus-visible:-outline-offset-1",
);

/* ─── The patient: the same line on the page and on the dialog ──────────────────────────────────────── */

function Identity() {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="text-title text-tk-ink font-semibold">
        {PATIENT.family}, {PATIENT.given}
      </span>
      <span className={cx("text-ui text-tk-ink-2", NUM)}>
        Born {PATIENT.born} ({PATIENT.ageYears}y)
      </span>
      <span className="text-ui text-tk-ink-2">{PATIENT.sexWord}</span>
      <span className="text-ui text-tk-ink-2">
        Hospital no. <span className="font-tk-mono text-tk-ink">{PATIENT.id}</span>
      </span>
    </div>
  );
}

function Facts() {
  const band = patientBand(PATIENT.ageYears);
  return (
    <dl className="m-0 flex flex-wrap items-center gap-x-6 gap-y-2">
      <Fact label="Dose band" value={band ? BAND_WORD[band] : "Age not recorded"} />
      <Fact
        label="Weight"
        value={
          <>
            <span className={NUM}>{PATIENT.weight.kg}</span> kg
          </>
        }
        when={PATIENT.weightWhen}
      />
      <Fact
        label="Glucose"
        value={
          <>
            <span className={NUM}>{PATIENT.glucose.value}</span> mmol/L
          </>
        }
        when={PATIENT.glucoseWhen}
      />
      <div className="flex items-center gap-2">
        <dt className="text-cap text-tk-ink-3">Kidney function</dt>
        <dd className="m-0">
          <StatusTag tone="caution">No U&amp;E in the plan</StatusTag>
        </dd>
      </div>
      <div className="flex items-center gap-2">
        <dt className="text-cap text-tk-ink-3">Allergies</dt>
        <dd className="m-0 flex flex-wrap gap-1.5">
          {PATIENT.allergies.map((a) => (
            <StatusTag key={a.substance} tone="caution">
              {a.substance} ({a.reaction})
            </StatusTag>
          ))}
        </dd>
      </div>
    </dl>
  );
}
function Fact({ label, value, when }: { label: string; value: ReactNode; when?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-cap text-tk-ink-3">{label}</dt>
      <dd className="text-ui text-tk-ink m-0 font-medium">
        {value}
        {when ? <span className="text-tk-ink-3 font-normal"> · {when}</span> : null}
      </dd>
    </div>
  );
}

/** The patient on the dialog itself: who, then each fact the checks read in its own cell, label over value. */
function PatientBand() {
  const env = useContext(RxEnvContext);
  const p = env.patient;
  const band = patientBand(p.ageYears);
  const cell = "border-tk-line flex flex-col gap-0.5 sm:border-l sm:pl-5";
  const dt = "text-cap text-tk-ink-3";
  const dd = "text-ui text-tk-ink m-0 font-medium";
  const when = "text-tk-ink-3 font-normal";
  return (
    <div className="bg-tk-sunk border-tk-line flex flex-wrap items-start gap-x-5 gap-y-3 border-t px-6 py-3">
      <div className="flex min-w-0 flex-col gap-0.5 pr-3">
        <span className="text-body text-tk-ink font-semibold">{p.label}</span>
        <span className={cx("text-cap text-tk-ink-2", NUM)}>
          {p.born ? `Born ${p.born} (${p.ageYears}y)` : `${p.ageYears}y`} · {p.sexWord}
          {p.id ? (
            <>
              {" · "}
              <span className="font-tk-mono">{p.id}</span>
            </>
          ) : null}
        </span>
      </div>
      <dl className="m-0 flex flex-wrap items-start gap-x-5 gap-y-3">
        <div className={cell}>
          <dt className={dt}>Dose band</dt>
          <dd className={dd}>{band ? BAND_WORD[band] : "Age not recorded"}</dd>
        </div>
        <div className={cell}>
          <dt className={dt}>Weight</dt>
          <dd className={dd}>
            {p.weight ? (
              <>
                <span className={NUM}>{p.weight.kg}</span> kg
                {p.weightWhen ? <span className={when}> · {p.weightWhen}</span> : null}
              </>
            ) : (
              "Not recorded"
            )}
          </dd>
        </div>
        <div className={cell}>
          <dt className={dt}>Glucose</dt>
          <dd className={dd}>
            {p.glucose ? (
              <>
                <span className={NUM}>{p.glucose.value}</span> mmol/L
                {p.glucoseWhen ? <span className={when}> · {p.glucoseWhen}</span> : null}
              </>
            ) : (
              "Not recorded"
            )}
          </dd>
        </div>
        <div className={cell}>
          <dt className={dt}>Kidney function</dt>
          <dd className="m-0">
            <StatusTag tone="caution">
              {env.kidneyTestPlanned ? "U&E in the plan, no result yet" : "No U&E in the plan"}
            </StatusTag>
          </dd>
        </div>
        <div className={cell}>
          <dt className={dt}>Allergies</dt>
          <dd className="m-0 flex flex-wrap gap-1.5">
            {p.allergies.length ? (
              p.allergies.map((a) => (
                <StatusTag key={a.substance} tone="caution">
                  {a.substance}
                  {a.reaction ? ` (${a.reaction})` : ""}
                </StatusTag>
              ))
            ) : (
              <span className={dd}>
                {p.allergyStatus === "none_known" ? "None known" : "Not asked"}
              </span>
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/* ─── The dialog ────────────────────────────────────────────────────────────────────────────────────── */

export function PrescribeDialog({
  from,
  basket,
  onClose,
  onAdd,
}: {
  from: State;
  basket: Line[];
  onClose: () => void;
  /** The line as the tool keeps it, and the prescription it makes (the product's own shape). */
  onAdd: (line: Omit<Line, "key">, rx: PlanRx) => void;
}) {
  const env = useContext(RxEnvContext);
  const { patient: PATIENT, problems: PROBLEMS } = env;
  const ALLERGIC = useMemo(() => allergicSet(PATIENT), [PATIENT]);
  const [s, setS] = useState<State>(from);
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const searchId = useId();
  const doseId = useId();
  const noteId = useId();
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<State>) => setS((x) => ({ ...x, ...patch }));
  const setFluid = (patch: Partial<FluidState>) =>
    setS((x) => ({ ...x, fluid: { ...x.fluid, ...patch } }));

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      opener?.focus?.();
    };
  }, []);

  const drug = s.drugId ? drugById(s.drugId) : undefined;
  const cls = drug ? classById(drug.class) : undefined;
  const fluidMode = s.mode === "fluid";
  const problem = PROBLEMS.find((p) => p.id === s.problemId) ?? PROBLEMS[0]!;
  const weight = PATIENT.weight;

  const resolution = useMemo(() => {
    if (!drug) return null;
    const r = resolveRegimens(drug, { ageYears: PATIENT.ageYears, weight });
    const regimens = r.regimens.filter((x) => !!x.regimen.fluidPurpose === fluidMode);
    return regimens.length || !r.regimens.length
      ? { ...r, regimens }
      : { ...r, regimens, note: "No verified regimen for this use yet: choose the values." };
  }, [drug, weight, fluidMode, PATIENT.ageYears]);
  const chosen = resolution?.regimens.find((r) => r.regimen.id === s.regimenId) ?? null;

  const pickDrug = (d: Drug, via: "fluids" | "list") => {
    setS((x) => ({ ...initial(x.problemId, d.id, via), start: x.start, note: x.note }));
    setQuery("");
    setMore(false);
  };
  const applyRegimen = (id: string) => {
    const r = resolution?.regimens.find((x) => x.regimen.id === id);
    if (!r) return;
    const g = r.regimen;
    if (fluidMode) {
      setS((x) => ({
        ...x,
        regimenId: g.id,
        route: "iv",
        fluid: {
          ...x.fluid,
          purpose: g.fluidPurpose ?? x.fluid.purpose,
          volumeMl: r.dose.num ?? x.fluid.volumeMl,
        },
      }));
      return;
    }
    set({
      regimenId: g.id,
      dose: r.dose.num != null ? String(r.dose.num) : "",
      unit: g.unit,
      strength: g.strength ?? null,
      route: g.route,
      method: g.method ?? null,
      frequency: g.freq,
      course: g.course ?? null,
    });
  };

  const weightAt = chosen?.regimen.perKg ? (weight?.at ?? null) : null;
  const rx = toRx(s, drug, weightAt);
  // The checks run as soon as a medicine is chosen (an allergy should not wait for the route): until the route
  // is picked they run against the medicine's first route, and the line still cannot be added.
  const rxForChecks =
    rx ?? (drug ? toRx({ ...s, route: drug.routes[0] ?? null }, drug, null) : null);
  const ctx: PlanCheckContext = {
    ageYears: PATIENT.ageYears,
    weight,
    allergies: PATIENT.allergies.map((a) => ({ substance: a.substance })),
    allergyStatus: PATIENT.allergyStatus,
    conditions: [],
    creatinine: null,
    kidneyTestPlanned: env.kidneyTestPlanned,
    glucose: PATIENT.glucose,
    sepsisTypeProblem: problem.cultures,
    bloodCulture: env.bloodCulture,
    others: basket.map((l) => ({
      drugId: l.state.drugId ?? undefined,
      classId: l.state.drugId ? drugById(l.state.drugId)?.class : undefined,
      display: l.drugName,
      source: "basket" as const,
    })),
    cosign: "allowed",
    sex: PATIENT.sex,
    pregnancy: null,
  };
  const checks: PlanCheck[] = drug && rxForChecks ? planChecks(drug, rxForChecks, ctx) : [];
  const verdict = rx ? verifyAnswers(checks, rx) : null;
  const asking = needingAnswer(checks);
  const firing = checks.filter(
    (c) => c.outcome === "stop" || c.outcome === "check" || c.outcome === "note",
  );
  const rest = checks.filter((c) => !firing.includes(c));
  const edits = rx ? regimenEdits(rx, chosen) : [];
  const stop = checks.some((c) => c.outcome === "stop" && c.overrideable);
  const reason = blocked(s, drug, rx, verdict && !verdict.ok ? verdict.reason : null);
  const rate = rx?.fluid ? fluidRate(rx.fluid) : null;
  const methods = drug && s.route ? (drug.methods[s.route] ?? []) : [];
  const overOptions = s.fluid.purpose === "bolus" ? OVER_BOLUS : OVER_INFUSION;
  // Until "how often" is chosen the line must not claim a frequency the prescriber never picked.
  const read = rx && drug ? willRead(rx, drug) : null;
  const sentence =
    read && !fluidMode && !s.frequency ? read.replace(FREQUENCY_WORD.stat, "[how often]") : read;

  const link = diagnosisLink(problem.profile);
  const mapped = (link?.classes ?? [])
    .map((id) => ({ cls: classById(id), drugs: drugsInClass(id) }))
    .filter((g) => g.cls && g.drugs.length);
  const hits = query.trim() ? searchDrugs(query, 24) : null;
  const fluids = FLUID_DRUGS.map((id) => drugById(id)).filter((d): d is Drug => !!d);

  const add = () => {
    if (!rx || !drug || reason || !verdict) return;
    onAdd(
      {
        state: s,
        drugName: drug.generic,
        sentence: willRead(rx, drug),
        problem: problem.display,
        reasons: verdict.reasonText,
      },
      rx,
    );
  };

  const DrugRow = ({ d, via }: { d: Drug; via: "fluids" | "list" }) => {
    const on = s.drugId === d.id && s.mode === modeFor(d, via);
    return (
      <li>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => pickDrug(d, via)}
          className={cx(
            "rounded-ctl text-body flex min-h-8 w-full items-center gap-2 px-2 py-1.5 text-left",
            "pointer-coarse:min-h-11",
            on ? "bg-tk-accent-tint text-tk-ink font-medium" : "text-tk-ink hover:bg-tk-hover",
            EASE,
            FOCUS,
          )}
        >
          <span className="min-w-0 flex-1 break-words">{d.generic}</span>
          {ALLERGIC.has(d.id) ? <StatusTag tone="caution">Allergy</StatusTag> : null}
          {d.flags.controlled ? <Tag>Controlled</Tag> : null}
          {d.flags.highAlert ? <Tag>High alert</Tag> : null}
          {on ? <CheckIcon {...ICON} className="text-tk-accent size-4 shrink-0" /> : null}
        </button>
      </li>
    );
  };

  /* On the body: a desk that sizes its columns by container would otherwise trap a fixed overlay. */
  return createPortal(
    <div className="bg-tk-scrim fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="bg-tk-surface rounded-panel shadow-tk-float flex max-h-full w-full max-w-[76rem] flex-col overflow-hidden outline-none"
      >
        {/* Who and what: the patient is on the action itself, not only on the page behind it. */}
        <header className="border-tk-line border-b">
          <div className="flex items-start gap-4 px-6 pt-4 pb-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id={titleId} className="text-head text-tk-ink m-0 font-semibold">
                {drug ? drug.generic : "Prescribe"}
              </h2>
              {drug ? (
                <span className="text-body text-tk-ink-2">{cls?.name ?? drug.class}</span>
              ) : null}
              {drug ? (
                <span className="flex flex-wrap items-center gap-2 self-center">
                  <Tag>{REFERENCE_TAG_WORD[referenceTag(drug.dose)]}</Tag>
                  {ALLERGIC.has(drug.id) ? <StatusTag tone="caution">Allergy</StatusTag> : null}
                </span>
              ) : null}
              <span className="text-ui text-tk-ink-3 basis-full">For {problem.display}</span>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className={cx(
                "rounded-ctl text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink inline-flex size-8 shrink-0 items-center justify-center",
                EASE,
                FOCUS,
              )}
            >
              <XIcon {...ICON} className={ic} />
            </button>
          </div>
          <PatientBand />
        </header>

        <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-1 overflow-y-auto lg:auto-rows-fr lg:grid-cols-[18rem_minmax(0,1fr)_22rem] lg:overflow-hidden">
          {/* 1 · Medicine */}
          <section
            aria-label="Medicine"
            className="border-tk-line bg-tk-sunk flex flex-col gap-4 border-b px-4 py-5 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-b-0"
          >
            <Row label="For" stack>
              <div role="group" aria-label="For" className="flex flex-col gap-1">
                {PROBLEMS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={s.problemId === p.id}
                    onClick={() => set({ problemId: p.id })}
                    className={cx(
                      "rounded-ctl text-body flex min-h-8 items-center gap-2 px-2 py-1.5 text-left",
                      "pointer-coarse:min-h-11",
                      s.problemId === p.id
                        ? "bg-tk-surface text-tk-ink ring-tk-line-strong font-medium ring-1"
                        : "text-tk-ink-2 hover:bg-tk-hover hover:text-tk-ink",
                      EASE,
                      FOCUS,
                    )}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "size-2 shrink-0 rounded-full border",
                        s.problemId === p.id
                          ? "border-tk-accent bg-tk-accent"
                          : "border-tk-line-strong",
                      )}
                    />
                    {p.display}
                  </button>
                ))}
              </div>
            </Row>

            <div className="flex flex-col gap-2">
              <label htmlFor={searchId} className="text-ui text-tk-ink-2 font-medium">
                Search
              </label>
              <div className="relative">
                <SearchIcon
                  {...ICON}
                  className="text-tk-ink-3 pointer-events-none absolute top-2.5 left-3 size-4"
                />
                <input
                  id={searchId}
                  type="text"
                  role="searchbox"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Generic name or class…"
                  autoComplete="off"
                  className={cx(FIELD, "h-9 w-full pl-9")}
                />
              </div>
            </div>

            {hits ? (
              <div className="flex flex-col gap-1">
                <p className="text-cap text-tk-ink-3 m-0" role="status">
                  {hits.length
                    ? `${hits.length} ${hits.length === 1 ? "medicine" : "medicines"}, generic names in full`
                    : "No medicine matches."}
                </p>
                <ul className="m-0 flex list-none flex-col p-0">
                  {hits.map((d) => (
                    <DrugRow key={d.id} d={d} via="list" />
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-ui text-tk-ink m-0 font-semibold">
                      Mapped to {problem.display}
                    </h4>
                    <Tag>Draft map, not CSO-signed</Tag>
                  </div>
                  {mapped.length ? (
                    mapped.map((g) => (
                      <div key={g.cls!.id} className="flex flex-col gap-0.5">
                        <p className="text-cap text-tk-ink-3 m-0 px-2">{g.cls!.name}</p>
                        <ul className="m-0 flex list-none flex-col p-0">
                          {g.drugs.map((d) => (
                            <DrugRow key={d.id} d={d} via="list" />
                          ))}
                        </ul>
                      </div>
                    ))
                  ) : (
                    <p className="text-ui text-tk-ink-2 m-0 px-2">
                      No classes mapped: search above.
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-0.5">
                  <h4 className="text-ui text-tk-ink m-0 px-2 pb-1 font-semibold">IV fluids</h4>
                  <ul className="m-0 flex list-none flex-col p-0">
                    {fluids.map((d) => (
                      <DrugRow key={d.id} d={d} via="fluids" />
                    ))}
                  </ul>
                </div>
              </>
            )}
            <p className="text-cap text-tk-ink-3 m-0 mt-auto px-2 pt-2">Pharmacy not linked yet</p>
          </section>

          {/* 2 · Prescription */}
          <section
            aria-label="Prescription"
            className="flex flex-col gap-8 px-6 py-5 lg:min-h-0 lg:overflow-y-auto"
          >
            {!drug ? (
              <div className="flex flex-col gap-1 pt-2">
                <p className="text-title text-tk-ink m-0 font-semibold">Choose a medicine</p>
              </div>
            ) : (
              <>
                <Group title={fluidMode ? "Fluid" : "Dose"}>
                  {resolution?.regimens.length ? (
                    <Row label="Regimens">
                      <div className="flex flex-col gap-2">
                        {resolution.note ? (
                          <p className="text-ui text-tk-ink-2 m-0">{resolution.note}</p>
                        ) : null}
                        {resolution.regimens.map((r) => {
                          const g = r.regimen;
                          const on = s.regimenId === g.id;
                          const d = r.dose;
                          const amount =
                            d.num != null
                              ? `${d.num} ${d.unit}`
                              : d.low != null && d.high != null
                                ? `${d.low}–${d.high} ${d.unit}`
                                : null;
                          return (
                            <div
                              key={g.id}
                              className={cx(
                                "rounded-card border",
                                on ? "border-tk-accent bg-tk-accent-tint" : "border-tk-line-strong",
                              )}
                            >
                              <button
                                type="button"
                                aria-pressed={on}
                                onClick={() => applyRegimen(g.id)}
                                className={cx(
                                  "rounded-card flex w-full items-start gap-3 px-4 py-3 text-left",
                                  !on && "hover:bg-tk-hover",
                                  EASE,
                                  FOCUS,
                                )}
                              >
                                <span
                                  aria-hidden
                                  className={cx(
                                    "mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border",
                                    on
                                      ? "border-tk-accent bg-tk-accent text-tk-on-brand"
                                      : "border-tk-line-strong",
                                  )}
                                >
                                  {on ? <CheckIcon {...ICON} className="size-3" /> : null}
                                </span>
                                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                  <span className="text-body text-tk-ink font-medium">
                                    {g.label}
                                    {r.applies ? null : (
                                      <span className="text-tk-ink-3 font-normal">
                                        {" "}
                                        · another age or weight row
                                      </span>
                                    )}
                                  </span>
                                  <span className={cx("text-body text-tk-ink", NUM)}>
                                    {amount ? (
                                      <strong className="font-semibold">{amount}</strong>
                                    ) : null}
                                    {g.strength ? ` of ${g.strength}` : ""} ·{" "}
                                    {ROUTE_WORD[g.route] ?? g.route}
                                    {g.admin ? ` ${g.admin}` : ""} · {FREQUENCY_WORD[g.freq]}
                                  </span>
                                  {r.working ? (
                                    <span className={cx("text-ui text-tk-ink-2", NUM)}>
                                      {r.working}
                                    </span>
                                  ) : null}
                                  {r.unresolved ? (
                                    <span className="text-ui text-tk-ink-2">{r.unresolved}</span>
                                  ) : null}
                                  {g.then ? (
                                    <span className="text-ui text-tk-ink-2">Then: {g.then}</span>
                                  ) : null}
                                </span>
                              </button>
                              <div className="px-4 pb-3 pl-11">
                                <button
                                  type="button"
                                  aria-expanded={source === g.id}
                                  onClick={() => setSource(source === g.id ? null : g.id)}
                                  className={cx(
                                    "text-ui text-tk-accent rounded-mark inline-flex items-center gap-1 underline underline-offset-2",
                                    FOCUS,
                                  )}
                                >
                                  Source
                                  <ChevronDownIcon
                                    {...ICON}
                                    className={cx("size-3.5", source === g.id && "rotate-180")}
                                  />
                                </button>
                                {source === g.id ? (
                                  <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
                                    {g.sources.map((src) => (
                                      <li key={src.citation} className="text-ui text-tk-ink-2">
                                        <span className="text-tk-ink font-medium">
                                          {src.citation}
                                        </span>
                                        <q className="mt-0.5 block max-w-[60ch]">{src.quote}</q>
                                      </li>
                                    ))}
                                  </ul>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </Row>
                  ) : (
                    <p className="text-ui text-tk-ink-2 m-0 flex items-start gap-2">
                      <InfoIcon {...ICON} className="mt-0.5 size-4 shrink-0" />
                      {resolution?.note ?? "No verified regimen yet: type the dose."}
                    </p>
                  )}

                  {fluidMode ? (
                    <>
                      <Row label="Purpose">
                        <Picks
                          label="Purpose"
                          options={PURPOSES}
                          value={s.fluid.purpose}
                          onPick={(v) => setFluid({ purpose: v, overMinutes: null })}
                          word={(v) => PURPOSE_WORD[v]}
                        />
                      </Row>
                      <Row label="Volume">
                        <Picks
                          label="Volume"
                          options={VOLUMES}
                          value={s.fluid.volumeMl}
                          onPick={(v) => setFluid({ volumeMl: v })}
                          word={(v) => `${v.toLocaleString("en-GB")} mL`}
                        />
                      </Row>
                      <Row label="Over">
                        <Picks
                          label="Over"
                          options={overOptions}
                          value={s.fluid.overMinutes}
                          onPick={(v) => setFluid({ overMinutes: v })}
                          word={durationWords}
                        />
                      </Row>
                      <Row label="How given">
                        <div className="flex flex-wrap items-center gap-2">
                          <Picks
                            label="How given"
                            options={["pump", "gravity"] as const}
                            value={s.fluid.delivery}
                            onPick={(v) => setFluid({ delivery: v, dropsPerMl: null })}
                            word={(v) => (v === "pump" ? "Infusion pump" : "Gravity drip")}
                          />
                          <Pick
                            on={s.fluid.warmed}
                            onPress={() => setFluid({ warmed: !s.fluid.warmed })}
                          >
                            Warmed
                          </Pick>
                        </div>
                      </Row>
                      {s.fluid.delivery === "gravity" ? (
                        <Row label="Giving set">
                          <Picks
                            label="Giving set"
                            options={[20, 60] as const}
                            value={s.fluid.dropsPerMl}
                            onPick={(v) => setFluid({ dropsPerMl: v })}
                            word={(v) => `${v} drops per mL`}
                          />
                        </Row>
                      ) : null}
                      {rate?.mlPerHour != null ? (
                        <div className="bg-tk-sunk rounded-card flex flex-wrap items-baseline gap-x-8 gap-y-2 px-4 py-3">
                          <p className="m-0">
                            <span className={cx("text-fig text-tk-ink font-semibold", NUM)}>
                              {rate.mlPerHour}
                            </span>{" "}
                            <span className="text-body text-tk-ink-2">mL/h</span>
                          </p>
                          {rate.dropsPerMinute != null ? (
                            <p className="m-0">
                              <span className={cx("text-fig text-tk-ink font-semibold", NUM)}>
                                {rate.dropsPerMinute}
                              </span>{" "}
                              <span className="text-body text-tk-ink-2">drops/min</span>
                            </p>
                          ) : null}
                          <p className="text-cap text-tk-ink-3 m-0 basis-full">Arithmetic only</p>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <div className={cx("grid gap-x-4 gap-y-2", LABELLED)}>
                        <label
                          htmlFor={doseId}
                          className="text-ui text-tk-ink-2 font-medium sm:pt-2.5"
                        >
                          Dose
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            id={doseId}
                            type="text"
                            inputMode="decimal"
                            value={s.dose}
                            onChange={(e) => set({ dose: e.target.value })}
                            autoComplete="off"
                            aria-describedby={`${doseId}-hint`}
                            className={cx(FIELD, NUM, "text-title h-10 w-32 font-semibold")}
                          />
                          <Picks
                            label="Dose unit"
                            options={DOSE_UNITS}
                            value={s.unit}
                            onPick={(v) => set({ unit: v })}
                          />
                        </div>
                        <p
                          id={`${doseId}-hint`}
                          className="text-cap text-tk-ink-3 m-0 sm:col-start-2"
                        >
                          Write 0.5, not .5. Write 5, not 5.0.
                        </p>
                      </div>
                      <Row label="Route">
                        <Picks
                          label="Route"
                          options={drug.routes}
                          value={s.route}
                          onPick={(v) => set({ route: v, method: null })}
                          word={(v) => ROUTE_WORD[v] ?? v}
                        />
                      </Row>
                      {methods.length ? (
                        <Row label="How given">
                          <Picks
                            label="How given"
                            options={methods}
                            value={s.method}
                            onPick={(v) =>
                              set({
                                method: s.method === v ? null : v,
                                infusionOver: null,
                                diluent: null,
                              })
                            }
                          />
                        </Row>
                      ) : null}
                      {intermittent(s.method) ? (
                        <>
                          <Row label="Over">
                            <Picks
                              label="Over"
                              options={INFUSION_OVER}
                              value={s.infusionOver}
                              onPick={(v) => set({ infusionOver: v })}
                            />
                          </Row>
                          <Row label="Diluted in">
                            <Picks
                              label="Diluted in"
                              options={DILUENTS}
                              value={s.diluent}
                              onPick={(v) => set({ diluent: v })}
                            />
                          </Row>
                        </>
                      ) : null}
                    </>
                  )}
                </Group>

                <Group title="Schedule">
                  {fluidMode ? null : (
                    <>
                      <Row label="How often">
                        <div className="flex flex-wrap items-center gap-2">
                          <Picks
                            label="How often"
                            options={RX_FREQUENCIES}
                            value={s.frequency}
                            onPick={(v) => set({ frequency: v })}
                            word={(v) => FREQUENCY_WORD[v]}
                          />
                          <Pick on={s.prn} onPress={() => set({ prn: !s.prn })}>
                            PRN
                          </Pick>
                        </div>
                      </Row>
                      <Row label="Course" hint="Optional">
                        <Picks
                          label="Course"
                          options={RX_COURSES}
                          value={s.course}
                          onPick={(v) => set({ course: s.course === v ? null : v })}
                          word={(v) => COURSE_WORD[v]}
                        />
                      </Row>
                    </>
                  )}
                  <Row label="Start">
                    <Picks
                      label="Start"
                      options={["now", "next_round"] as const}
                      value={s.start}
                      onPick={(v) => set({ start: v })}
                      word={(v) => (v === "now" ? "Give now" : "Next drug round")}
                    />
                  </Row>
                  <div className="flex flex-col gap-2">
                    <label htmlFor={noteId} className="text-ui text-tk-ink-2 font-medium">
                      Note to the nurse{" "}
                      <span className="text-tk-ink-3 font-normal">· Optional</span>
                    </label>
                    <textarea
                      id={noteId}
                      rows={2}
                      value={s.note}
                      onChange={(e) => set({ note: e.target.value })}
                      className={cx(FIELD, "w-full max-w-[60ch] py-2")}
                    />
                  </div>
                </Group>
              </>
            )}
          </section>

          {/* 3 · Check */}
          <section
            aria-label="Check"
            className="border-tk-line bg-tk-sunk flex flex-col gap-6 border-t px-6 py-5 lg:min-h-0 lg:overflow-y-auto lg:border-t-0 lg:border-l"
          >
            <div className="bg-tk-surface border-tk-line rounded-card flex flex-col gap-2 border px-4 py-3">
              <h4 className="text-ui text-tk-ink-2 m-0 font-medium">Will read</h4>
              {sentence ? (
                <p
                  className="text-title text-tk-ink m-0 font-medium break-words"
                  aria-live="polite"
                >
                  {sentence}
                </p>
              ) : (
                <p className="text-body text-tk-ink-3 m-0">
                  {drug ? "Choose the route." : "Nothing chosen yet."}
                </p>
              )}
              {sentence ? (
                <p className="text-ui text-tk-ink-2 m-0">
                  For {PATIENT.label}
                  {PATIENT.id ? ` · ${PATIENT.id}` : ""}
                </p>
              ) : null}
              {edits.length ? (
                <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0">
                  {edits.map((e) => (
                    <li key={e.field} className="text-ui text-tk-ink-2">
                      {EDIT_FIELD_WORD[e.field]} changed from the regimen:{" "}
                      <s className={NUM}>{e.from}</s>{" "}
                      <span className={cx("text-tk-ink font-medium", NUM)}>{e.to}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-body text-tk-ink m-0 font-semibold">Checks</h4>
                {drug ? (
                  <span className="text-cap text-tk-ink-3">
                    {asking.length
                      ? `${asking.length} to answer`
                      : firing.length
                        ? "None to answer"
                        : "None"}
                  </span>
                ) : null}
              </div>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {firing.map((c) => (
                  <CheckBlock
                    key={c.code}
                    c={c}
                    answer={s.answers[c.code]}
                    onAnswer={(a) =>
                      setS((x) => {
                        const answers = { ...x.answers };
                        if (a) answers[c.code] = a;
                        else delete answers[c.code];
                        return { ...x, answers };
                      })
                    }
                    witness={s.witness}
                    onWitness={(v) => set({ witness: v })}
                    typedDose={s.typedDose}
                    onTypedDose={(v) => set({ typedDose: v })}
                  />
                ))}
              </ul>
              {asking.length ? (
                <p className="text-cap text-tk-ink-3 m-0 pb-3">
                  Answer wording is a draft for the CSO.
                </p>
              ) : null}
              {rest.length ? (
                <div className="border-tk-line border-t pt-3">
                  <button
                    type="button"
                    aria-expanded={more}
                    onClick={() => setMore(!more)}
                    className={cx(
                      "text-ui text-tk-ink-2 hover:text-tk-ink rounded-mark inline-flex items-center gap-1.5",
                      FOCUS,
                    )}
                  >
                    <ChevronDownIcon {...ICON} className={cx("size-4", more && "rotate-180")} />
                    {more ? "Hide" : "Show"} {rest.length} more{" "}
                    {rest.length === 1 ? "check" : "checks"}
                  </button>
                  {more ? (
                    <ul className="m-0 mt-2 flex list-none flex-col gap-3 p-0">
                      {rest.map((c) => (
                        <li key={c.code} className="flex flex-col">
                          <span className="text-ui text-tk-ink flex flex-wrap items-center gap-2 font-medium">
                            {c.title}
                            <span className="text-tk-ink-3 inline-flex items-center gap-1 font-normal">
                              {c.outcome === "passed" ? (
                                <CheckIcon {...ICON} className="size-3.5" />
                              ) : (
                                <CircleSlashIcon {...ICON} className="size-3.5" />
                              )}
                              {OUTCOME_WORD[c.outcome]}
                            </span>
                          </span>
                          <span className="text-ui text-tk-ink-2">{c.message}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        </div>

        <footer className="border-tk-line flex flex-wrap items-center justify-end gap-3 border-t px-6 py-4">
          <p
            className="text-body text-tk-ink m-0 mr-auto flex min-w-0 items-start gap-2"
            aria-live="polite"
          >
            {reason ? (
              <>
                <InfoIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-4 shrink-0" />
                {reason}
              </>
            ) : (
              <>
                <CheckIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-4 shrink-0" />
                Ready to add
              </>
            )}
          </p>
          <Btn size="l" onClick={onClose}>
            Cancel
          </Btn>
          <Btn size="l" tone="primary" off={reason} onClick={add}>
            {stop ? "Override and add" : "Add to basket"}
          </Btn>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** One fired check: its grade as a word, what the record says, and the answer it needs. */
function CheckBlock({
  c,
  answer,
  onAnswer,
  witness,
  onWitness,
  typedDose,
  onTypedDose,
}: {
  c: PlanCheck;
  answer: { answer: AnswerId; text?: string } | undefined;
  onAnswer: (a: { answer: AnswerId; text?: string } | null) => void;
  witness: string;
  onWitness: (v: string) => void;
  typedDose: string;
  onTypedDose: (v: string) => void;
}) {
  const id = useId();
  const needs =
    (c.outcome === "stop" && c.overrideable) || (c.outcome === "check" && c.code !== "controlled");
  const reasons: Record<string, string> =
    c.code === "stock" ? STOCK_REASONS : c.outcome === "stop" ? OVERRIDE_REASONS : CHECK_REASONS;
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-2">
      <div className="flex flex-wrap items-center gap-2">
        {c.outcome === "note" ? (
          <StatusTag tone="info">{OUTCOME_WORD[c.outcome]}</StatusTag>
        ) : (
          <StatusTag tone="caution">{OUTCOME_WORD[c.outcome]}</StatusTag>
        )}
        <span className="text-body text-tk-ink font-semibold">{c.title}</span>
        {c.proposed ? <Tag>Proposed</Tag> : null}
      </div>
      <p className="text-body text-tk-ink m-0">{c.message}</p>
      {c.outcome === "stop" && !c.overrideable ? (
        <p className="text-ui text-tk-ink-2 m-0">
          This cannot be overridden. Choose another medicine.
        </p>
      ) : null}
      {needs ? (
        <div className="flex flex-col gap-2 pt-1">
          <span id={id} className="text-ui text-tk-ink-2 font-medium">
            {c.outcome === "stop" ? "Override reason" : "Answer"}
          </span>
          <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
            {Object.entries(reasons).map(([k, words]) => (
              <Pick
                key={k}
                on={answer?.answer === k}
                onPress={() => onAnswer(answer?.answer === k ? null : { answer: k as AnswerId })}
              >
                {words}
              </Pick>
            ))}
          </div>
          {answer?.answer === "other" ? (
            <textarea
              rows={2}
              aria-label={`Your reason for ${c.title}`}
              placeholder="Write the reason…"
              value={answer.text ?? ""}
              onChange={(e) => onAnswer({ answer: "other", text: e.target.value })}
              className={cx(FIELD, "w-full py-2")}
            />
          ) : null}
        </div>
      ) : null}
      {c.code === "controlled" && c.outcome === "check" ? (
        <label className="text-ui text-tk-ink-2 flex flex-col gap-2 font-medium">
          Controlled drug: witness name or staff ID
          <input
            type="text"
            value={witness}
            onChange={(e) => onWitness(e.target.value)}
            autoComplete="off"
            className={cx(FIELD, "h-9 w-full font-normal")}
          />
        </label>
      ) : null}
      {c.egregious ? (
        <label className="text-ui text-tk-ink-2 flex flex-col gap-2 font-medium">
          Type the dose to confirm it
          <input
            type="text"
            inputMode="decimal"
            value={typedDose}
            onChange={(e) => onTypedDose(e.target.value)}
            autoComplete="off"
            className={cx(FIELD, NUM, "h-9 w-40 font-normal")}
          />
        </label>
      ) : null}
    </li>
  );
}

/* ─── The page: the patient, this visit's basket, and the way in ────────────────────────────────────── */

type Theme = "auto" | "light" | "dark";
const CASES: { label: string; state: () => State }[] = [
  {
    label: "Ceftriaxone",
    state: () => ({ ...initial("p-sepsis", "ceftriaxone", "list"), route: "iv" }),
  },
  {
    label: "Glucose 10%",
    state: () => initial("p-sepsis", "glucose_10", "list"),
  },
  {
    label: "Sodium chloride 0.9%",
    state: () => initial("p-sepsis", "sodium_chloride_0_9", "fluids"),
  },
];

export function RxSite() {
  const [theme, setTheme] = useState<Theme>("auto");
  const [basket, setBasket] = useState<Line[]>([]);
  const [open, setOpen] = useState<{ state: State; editing: string | null } | null>(() => ({
    state: CASES[0]!.state(),
    editing: null,
  }));
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="bg-tk-sunk font-tk text-tk-ink min-h-screen">
      <div className="bg-tk-surface border-tk-line sticky top-0 z-10 border-b">
        <div className="mx-auto flex max-w-[64rem] flex-col gap-2 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <Identity />
            </div>
            <div
              role="group"
              aria-label="Theme"
              className="bg-tk-sunk rounded-ctl flex shrink-0 gap-0.5 p-0.5"
            >
              {(["auto", "light", "dark"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={theme === t}
                  onClick={() => setTheme(t)}
                  className={cx(
                    "rounded-mark text-ui h-7 px-2.5 capitalize",
                    theme === t
                      ? "bg-tk-surface text-tk-ink ring-tk-line font-medium ring-1"
                      : "text-tk-ink-2 hover:text-tk-ink",
                    EASE,
                    FOCUS,
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <Facts />
        </div>
      </div>

      <main className="mx-auto flex max-w-[64rem] flex-col gap-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-head text-tk-ink m-0 font-semibold">Plan</h1>
          </div>
          <Btn
            size="l"
            tone="primary"
            icon={<PlusIcon {...ICON} className={ic} />}
            onClick={() => setOpen({ state: initial("p-sepsis", null, "list"), editing: null })}
          >
            Prescribe
          </Btn>
        </div>

        <section className="bg-tk-surface border-tk-line rounded-card border" aria-label="Basket">
          <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3">
            <h2 className="text-title text-tk-ink m-0 font-semibold">Basket</h2>
            <span className="text-ui text-tk-ink-3">
              {basket.length
                ? `${basket.length} ${basket.length === 1 ? "line" : "lines"} · draft, not yet placed`
                : "Draft"}
            </span>
          </div>
          {basket.length ? (
            <ul className="divide-tk-line border-tk-line m-0 list-none divide-y border-t p-0">
              {basket.map((l) => (
                <li key={l.key} className="flex flex-wrap items-start gap-3 px-4 py-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-body text-tk-ink m-0 break-words">
                      <strong className="font-semibold">{l.drugName}</strong>
                      {l.sentence.slice(l.drugName.length)}
                    </p>
                    <p className="text-ui text-tk-ink-2 m-0">For {l.problem}</p>
                    {l.reasons ? (
                      <p className="text-ui text-tk-ink-2 m-0">Recorded: {l.reasons}</p>
                    ) : null}
                  </div>
                  <Btn
                    tone="quiet"
                    icon={<PencilIcon {...ICON} className={ic} />}
                    onClick={() => setOpen({ state: l.state, editing: l.key })}
                  >
                    Edit
                  </Btn>
                  <Btn
                    tone="quiet"
                    icon={<Trash2Icon {...ICON} className={ic} />}
                    onClick={() => setBasket((b) => b.filter((x) => x.key !== l.key))}
                  >
                    Remove
                  </Btn>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body text-tk-ink-2 border-tk-line m-0 border-t px-4 py-6">Empty</p>
          )}
          <div className="border-tk-line flex flex-wrap items-center justify-end gap-3 border-t px-4 py-3">
            <Btn off="Nothing is placed from a sample page.">Place basket</Btn>
          </div>
        </section>

        <section className="flex flex-col gap-3" aria-label="Sample cases">
          <h2 className="text-body text-tk-ink m-0 font-semibold">Samples</h2>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
            {CASES.map((c) => (
              <li key={c.label}>
                <button
                  type="button"
                  onClick={() => setOpen({ state: c.state(), editing: null })}
                  className={cx(
                    "bg-tk-surface border-tk-line hover:border-tk-line-strong rounded-card flex w-full flex-col gap-0.5 border px-4 py-3 text-left",
                    EASE,
                    FOCUS,
                  )}
                >
                  <span className="text-body text-tk-ink font-medium">{c.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>

      {open ? (
        <PrescribeDialog
          key={open.editing ?? JSON.stringify([open.state.drugId, open.state.mode])}
          from={open.state}
          basket={basket.filter((l) => l.key !== open.editing)}
          onClose={() => setOpen(null)}
          onAdd={(line) => {
            setBasket((b) =>
              open.editing
                ? b.map((x) => (x.key === open.editing ? { ...line, key: x.key } : x))
                : [...b, { ...line, key: `line-${b.length + 1}-${line.drugName}` }],
            );
            setOpen(null);
          }}
        />
      ) : null}
    </div>
  );
}
