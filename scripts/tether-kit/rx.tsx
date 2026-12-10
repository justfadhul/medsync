/**
 * The prescribing tool, designed afresh with the tether-clinical-ui skill (.agents/skills/tether-clinical-ui):
 * choose the medicine, then fill the line part by part, with the patient and the checks beside it. It runs on the
 * product's own engines: the general formulary (MS-RX-CAT-001), the signed regimens, the plan checks and the
 * will-read sentence. No dose is suggested: the prescriber types it, or picks a signed regimen. Sample patient.
 */
import type { PlanCheck, PlanCheckContext } from "@/lib/prescribing/plan-checks";
import type { AnswerId, FluidPurpose, PlanRx } from "@/lib/prescribing/plan-rx";
import type {
  DoseUnit,
  Drug,
  FormularyRoute,
  RxCourse,
  RxFrequency,
} from "@/lib/prescribing/reference/formulary-types";
import type { ReactNode } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckIcon, SearchIcon, TriangleAlertIcon, XIcon } from "lucide-react";

import { cx, EASE, FOCUS, ICON, IconButton, NUM, StatusTag, Tag } from "@/components/tether-kit";
import {
  BAND_WORD,
  classById,
  diagnosisLink,
  drugById,
  DRUGS,
  drugsInClass,
  formularyBrowse,
  isFluid,
  offersRegimens,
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
  DOSE_BANDS,
  DOSE_UNITS,
  RX_COURSES,
  RX_FREQUENCIES,
} from "@/lib/prescribing/reference/formulary-types";

/* ─── Sample patient (synthetic; labelled once on the page) ─────────────────────────────────────────── */

const PATIENT = {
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
interface State {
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
  if (!d) return via === "fluids" ? "fluid" : "drug";
  if (via === "fluids") return "fluid";
  return isFluid(d) && !d.dose.regimens.some((r) => !r.fluidPurpose) ? "fluid" : "drug";
}
function initial(problemId: string, drugId: string | null, via: "fluids" | "list"): State {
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

interface Line {
  key: string;
  state: State;
  drugName: string;
  sentence: string;
  problem: string;
  reasons: string;
}

/* ─── Small parts at the skill's sizes: 32 px controls, 14 px text, 16 px icons ─────────────────────── */

function Btn({
  tone = "plain",
  size = "m",
  icon,
  off,
  expanded,
  onClick,
  children,
}: {
  expanded?: boolean;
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
      aria-expanded={expanded}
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

const FIELD = cx(
  "rounded-ctl border-tk-line-strong bg-tk-surface text-body text-tk-ink placeholder:text-tk-ink-4 border px-3",
  "focus-visible:border-tk-accent focus-visible:outline-tk-accent outline-none focus-visible:outline-2 focus-visible:-outline-offset-1",
);

/* ─── The patient ───────────────────────────────────────────────────────────────────────────────────── */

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
      <Tag>Sample</Tag>
    </div>
  );
}

/** What the checks read, as a list beside the prescription. A missing fact carries the caution mark and its word. */
function PatientFacts() {
  const band = patientBand(PATIENT.ageYears);
  const row = "flex items-baseline justify-between gap-4 py-2";
  const dt = "text-ui text-tk-ink-2 shrink-0";
  const dd = "text-ui text-tk-ink m-0 text-right font-medium";
  const warn = (words: ReactNode) => (
    <span className="text-tk-caution-text inline-flex items-start gap-1.5">
      <TriangleAlertIcon {...ICON} className="mt-0.5 size-3.5 shrink-0" />
      <span>{words}</span>
    </span>
  );
  return (
    <dl className="divide-tk-line m-0 flex flex-col divide-y">
      <div className={row}>
        <dt className={dt}>Age</dt>
        <dd className={dd}>
          <span className={NUM}>{PATIENT.ageYears}</span> y{band ? ` · ${BAND_WORD[band]}` : ""}
        </dd>
      </div>
      <div className={row}>
        <dt className={dt}>Weight</dt>
        <dd className={dd}>
          <span className={NUM}>{PATIENT.weight.kg}</span> kg
          <span className="text-tk-ink-3 font-normal"> · {PATIENT.weightWhen}</span>
        </dd>
      </div>
      <div className={row}>
        <dt className={dt}>Kidney function</dt>
        <dd className={dd}>{warn("No U&E in the plan")}</dd>
      </div>
      <div className={row}>
        <dt className={dt}>Allergies</dt>
        <dd className={dd}>
          {warn(PATIENT.allergies.map((a) => `${a.substance} (${a.reaction})`).join("; "))}
        </dd>
      </div>
    </dl>
  );
}

/* ─── The dialog ────────────────────────────────────────────────────────────────────────────────────── */

type SlotId =
  | "dose"
  | "route"
  | "given"
  | "often"
  | "course"
  | "start"
  | "purpose"
  | "volume"
  | "over";
type Scope = "mapped" | "fluids" | "all";

/** The line a medicine would start as, to ask the checks about it before anything is filled in. */
const provisional = (d: Drug) =>
  toRx({ ...initial("", d.id, "list"), route: d.routes[0] ?? null }, d, null);

function PrescribeDialog({
  from,
  basket,
  onClose,
  onAdd,
}: {
  from: State;
  basket: Line[];
  onClose: () => void;
  onAdd: (line: Omit<Line, "key">) => void;
}) {
  const [s, setS] = useState<State>(from);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>(from.mode === "fluid" ? "fluids" : "mapped");
  const [picking, setPicking] = useState(!from.drugId);
  const [active, setActive] = useState<SlotId | "auto" | null>("auto");
  const [more, setMore] = useState(false);
  const [byAge, setByAge] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const noteId = useId();
  const forId = useId();
  const panelId = useId();
  const set = (patch: Partial<State>) => setS((x) => ({ ...x, ...patch }));
  const setFluid = (patch: Partial<FluidState>) =>
    setS((x) => ({ ...x, fluid: { ...x.fluid, ...patch } }));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const opener = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    return () => {
      d.close();
      if (opener?.isConnected) opener.focus();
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
  }, [drug, weight, fluidMode]);
  const chosen = resolution?.regimens.find((r) => r.regimen.id === s.regimenId) ?? null;

  const pickDrug = (d: Drug, via: "fluids" | "list") => {
    setS((x) => ({ ...initial(x.problemId, d.id, via), start: x.start, note: x.note }));
    setQuery("");
    setMore(false);
    setByAge(false);
    setPicking(false);
    setActive("auto");
  };
  const applyRegimen = (id: string) => {
    const r = resolution?.regimens.find((x) => x.regimen.id === id);
    if (!r) return;
    const g = r.regimen;
    setActive("auto");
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

  const ctx: PlanCheckContext = useMemo(
    () => ({
      ageYears: PATIENT.ageYears,
      weight,
      allergies: PATIENT.allergies.map((a) => ({ substance: a.substance })),
      allergyStatus: "has_allergies",
      conditions: [],
      creatinine: null,
      kidneyTestPlanned: false,
      glucose: PATIENT.glucose,
      sepsisTypeProblem: problem.cultures,
      bloodCulture: "none",
      others: basket.map((l) => ({
        drugId: l.state.drugId ?? undefined,
        classId: l.state.drugId ? drugById(l.state.drugId)?.class : undefined,
        display: l.drugName,
        source: "basket" as const,
      })),
      cosign: "allowed",
      sex: PATIENT.sex,
      pregnancy: null,
    }),
    [weight, problem.cultures, basket],
  );
  /* The allergy check, asked of every medicine once, so a match shows in the list before it is chosen. */
  const allergic = useMemo(
    () =>
      new Set(
        DRUGS.filter((d) => {
          const rx = provisional(d);
          return (
            !!rx && planChecks(d, rx, ctx).some((c) => c.code === "allergy" && c.outcome === "stop")
          );
        }).map((d) => d.id),
      ),
    [ctx],
  );

  const weightAt = chosen?.regimen.perKg ? weight.at : null;
  const rx = toRx(s, drug, weightAt);
  // The checks run as soon as a medicine is chosen: until the route is picked they read its first route.
  const rxForChecks =
    rx ?? (drug ? toRx({ ...s, route: drug.routes[0] ?? null }, drug, null) : null);
  const checks: PlanCheck[] = drug && rxForChecks ? planChecks(drug, rxForChecks, ctx) : [];
  const verdict = rx ? verifyAnswers(checks, rx) : null;
  const firing = checks.filter(
    (c) => c.outcome === "stop" || c.outcome === "check" || c.outcome === "note",
  );
  const rest = checks.filter((c) => !firing.includes(c));
  const edits = rx ? regimenEdits(rx, chosen) : [];
  const stop = checks.some((c) => c.outcome === "stop" && c.overrideable);
  const reason = picking
    ? "Choose a medicine."
    : blocked(s, drug, rx, verdict && !verdict.ok ? verdict.reason : null);
  const rate = rx?.fluid ? fluidRate(rx.fluid) : null;
  const methods = drug && s.route ? (drug.methods[s.route] ?? []) : [];
  const overOptions = s.fluid.purpose === "bolus" ? OVER_BOLUS : OVER_INFUSION;
  const band = patientBand(PATIENT.ageYears);

  /* The line's parts, in the order they are read. A part with no value is still to be chosen. */
  const f = s.fluid;
  const slots: { id: SlotId; label: string; value: string | null }[] = !drug
    ? []
    : fluidMode
      ? [
          { id: "purpose", label: "Purpose", value: f.purpose ? PURPOSE_WORD[f.purpose] : null },
          { id: "volume", label: "Volume", value: f.volumeMl ? `${f.volumeMl} mL` : null },
          { id: "over", label: "Over", value: f.overMinutes ? durationWords(f.overMinutes) : null },
          {
            id: "given",
            label: "How given",
            value:
              f.delivery === "pump"
                ? "Infusion pump"
                : f.delivery === "gravity" && f.dropsPerMl
                  ? `Gravity drip · ${f.dropsPerMl} drops/mL`
                  : null,
          },
          {
            id: "start",
            label: "Start",
            value: s.start === "now" ? "Give now" : "Next drug round",
          },
        ]
      : [
          {
            id: "dose",
            label: "Dose",
            value: doseOf(s.dose) != null ? `${s.dose.trim()} ${s.unit}` : null,
          },
          { id: "route", label: "Route", value: s.route ? (ROUTE_WORD[s.route] ?? s.route) : null },
          ...(methods.length
            ? [
                {
                  id: "given" as const,
                  label: "How given",
                  value:
                    s.method && (!intermittent(s.method) || (s.infusionOver && s.diluent))
                      ? intermittent(s.method)
                        ? `${s.method} · ${s.infusionOver}`
                        : s.method
                      : null,
                },
              ]
            : []),
          {
            id: "often",
            label: "How often",
            value: s.frequency ? `${FREQUENCY_WORD[s.frequency]}${s.prn ? " · PRN" : ""}` : null,
          },
          { id: "course", label: "Course", value: s.course ? COURSE_WORD[s.course] : null },
          {
            id: "start",
            label: "Start",
            value: s.start === "now" ? "Give now" : "Next drug round",
          },
        ];
  const open: SlotId | null =
    active === "auto" ? (slots.find((x) => x.value == null)?.id ?? null) : active;
  const next = () => setActive("auto");

  const link = diagnosisLink(problem.profile);
  const mapped = (link?.classes ?? [])
    .map((id) => ({ id, name: classById(id)?.name ?? id, drugs: drugsInClass(id) }))
    .filter((g) => g.drugs.length);
  const fluids = FLUID_DRUGS.map((id) => drugById(id)).filter((d): d is Drug => !!d);
  const hits = query.trim() ? searchDrugs(query, 30) : null;
  const systems = useMemo(() => (scope === "all" ? formularyBrowse() : []), [scope]);

  const add = () => {
    if (!rx || !drug || reason || !verdict) return;
    onAdd({
      state: s,
      drugName: drug.generic,
      sentence: willRead(rx, drug),
      problem: problem.display,
      reasons: verdict.reasonText,
    });
  };

  const DrugRow = ({
    d,
    via,
    showClass,
  }: {
    d: Drug;
    via: "fluids" | "list";
    showClass?: boolean;
  }) => {
    const on = s.drugId === d.id && s.mode === modeFor(d, via);
    return (
      <li>
        <button
          type="button"
          aria-pressed={on}
          onClick={() => pickDrug(d, via)}
          className={cx(
            "rounded-ctl text-body flex min-h-9 w-full items-center gap-2 px-2 py-1.5 text-left",
            "pointer-coarse:min-h-11",
            on ? "bg-tk-accent-tint text-tk-ink font-medium" : "text-tk-ink hover:bg-tk-hover",
            EASE,
            FOCUS,
          )}
        >
          {on ? <CheckIcon {...ICON} className="text-tk-accent size-3.5 shrink-0" /> : null}
          <span className="min-w-0 flex-1 break-words">
            {via === "fluids" ? d.generic.split(" (")[0] : d.generic}
            {showClass ? (
              <span className="text-tk-ink-3 font-normal">{` · ${classById(d.class)?.name ?? d.class}`}</span>
            ) : null}
          </span>
          {allergic.has(d.id) ? <StatusTag tone="caution">Allergy</StatusTag> : null}
          {d.flags.controlled ? <Tag>Controlled</Tag> : null}
        </button>
      </li>
    );
  };
  const list = "m-0 flex list-none flex-col p-0";
  const groupName = "text-ui text-tk-ink-2 m-0 px-2 pb-1 font-medium";

  const picker = (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <label className={cx(FIELD, "focus-within:border-tk-accent flex h-10 items-center gap-2")}>
        <SearchIcon {...ICON} className="text-tk-ink-3 size-4 shrink-0" />
        <span className="sr-only">Search medicines</span>
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Generic name or class"
          autoComplete="off"
          className="text-body text-tk-ink placeholder:text-tk-ink-4 h-full min-w-0 flex-1 bg-transparent outline-none"
        />
      </label>
      {hits ? (
        hits.length ? (
          <ul className={list} aria-label="Search results">
            {hits.map((d) => (
              <DrugRow key={d.id} d={d} via="list" showClass />
            ))}
          </ul>
        ) : (
          <p className="text-body text-tk-ink-2 m-0 px-2">No medicine matches “{query.trim()}”.</p>
        )
      ) : (
        <>
          <div role="group" aria-label="List" className="flex flex-wrap gap-2">
            <Pick on={scope === "mapped"} onPress={() => setScope("mapped")}>
              {problem.display}
            </Pick>
            <Pick on={scope === "fluids"} onPress={() => setScope("fluids")}>
              IV fluids
            </Pick>
            <Pick on={scope === "all"} onPress={() => setScope("all")}>
              All medicines
            </Pick>
          </div>
          {scope === "mapped" ? (
            mapped.length ? (
              <div className="flex flex-col gap-4">
                <div className="gap-x-6 sm:columns-2">
                  {mapped.map((g) => (
                    <section key={g.id} className="mb-4 break-inside-avoid">
                      <h4 className={groupName}>{g.name}</h4>
                      <ul className={list}>
                        {g.drugs.map((d) => (
                          <DrugRow key={d.id} d={d} via="list" />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
                <p className="text-cap text-tk-ink-3 m-0 px-2">Draft map, not CSO-signed</p>
              </div>
            ) : (
              <p className="text-body text-tk-ink-2 m-0 px-2">No classes mapped: search above.</p>
            )
          ) : scope === "fluids" ? (
            <ul className={list}>
              {fluids.map((d) => (
                <DrugRow key={d.id} d={d} via="fluids" />
              ))}
            </ul>
          ) : (
            <div className="flex flex-col gap-6">
              {systems.map((sys) => (
                <section key={sys.id}>
                  <h4 className="text-cap text-tk-ink-3 m-0 px-2 pb-2 font-semibold tracking-wide uppercase">
                    {sys.name}
                  </h4>
                  <div className="gap-x-6 sm:columns-2">
                    {sys.classes.map((c) => (
                      <div key={c.id} className="mb-3 break-inside-avoid">
                        <h5 className={groupName}>{c.name}</h5>
                        <ul className={list}>
                          {c.drugs.map((d) => (
                            <DrugRow key={d.id} d={d} via="list" />
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );

  const panel =
    open === "dose" && drug ? (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            autoFocus
            type="text"
            inputMode="decimal"
            aria-label="Dose"
            autoComplete="off"
            value={s.dose}
            onFocus={() => setActive("dose")}
            onChange={(e) => set({ dose: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && doseOf(s.dose) != null && next()}
            className={cx(FIELD, NUM, "text-title h-10 w-32 font-medium")}
          />
          <Picks
            label="Unit"
            options={DOSE_UNITS}
            value={s.unit}
            onPick={(unit) => set({ unit })}
          />
          <Btn off={doseOf(s.dose) == null ? "Type the dose." : null} onClick={next}>
            Next
          </Btn>
        </div>
        {offersRegimens(drug.dose) ? (
          <div className="flex flex-col gap-2">
            <div>
              <Pick on={byAge} onPress={() => setByAge((x) => !x)}>
                Dose by age
              </Pick>
            </div>
            {byAge ? (
              <>
                <table className="text-ui w-full border-collapse">
                  <caption className="sr-only">Dose by age, from the signed reference</caption>
                  <tbody>
                    {DOSE_BANDS.map((b) => (
                      <tr
                        key={b}
                        className={cx(
                          "border-tk-line border-t align-top",
                          b === band && "bg-tk-accent-tint",
                        )}
                      >
                        <th
                          scope="row"
                          className="text-tk-ink w-40 px-2 py-2 text-left font-medium"
                        >
                          {BAND_WORD[b]}
                          {b === band ? (
                            <span className="text-cap text-tk-ink-2 block font-normal">
                              This patient
                            </span>
                          ) : null}
                        </th>
                        <td className="text-tk-ink px-2 py-2">
                          {drug.dose.bands[b] ?? "No verified regimen"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-cap text-tk-ink-3 m-0">
                  {[
                    ...new Set(
                      drug.dose.regimens.flatMap((r) =>
                        r.sources.map((x) => `${x.citation} Checked ${x.checkedAt}.`),
                      ),
                    ),
                  ].join(" ")}
                </p>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    ) : open === "route" && drug ? (
      <Picks
        label="Route"
        options={drug.routes}
        value={s.route}
        onPick={(route) => {
          set({ route, method: null, infusionOver: null, diluent: null });
          next();
        }}
        word={(r) => ROUTE_WORD[r] ?? r}
      />
    ) : open === "given" && !fluidMode ? (
      <div className="flex flex-col gap-3">
        <Picks
          label="How given"
          options={methods}
          value={s.method}
          onPick={(method) => {
            set({ method, ...(intermittent(method) ? {} : { infusionOver: null, diluent: null }) });
            next();
          }}
        />
        {intermittent(s.method) ? (
          <>
            <Sub label="Over">
              <Picks
                label="Infusion over"
                options={INFUSION_OVER}
                value={s.infusionOver}
                onPick={(infusionOver) => {
                  set({ infusionOver });
                  next();
                }}
              />
            </Sub>
            <Sub label="Diluted in">
              <Picks
                label="Diluted in"
                options={DILUENTS}
                value={s.diluent}
                onPick={(diluent) => {
                  set({ diluent });
                  next();
                }}
              />
            </Sub>
          </>
        ) : null}
      </div>
    ) : open === "often" ? (
      <div className="flex flex-wrap items-center gap-2">
        <Picks
          label="How often"
          options={RX_FREQUENCIES}
          value={s.frequency}
          onPick={(frequency) => {
            set({ frequency });
            next();
          }}
          word={(x) => FREQUENCY_WORD[x]}
        />
        <span className="bg-tk-line mx-1 h-5 w-px" aria-hidden />
        <Pick on={s.prn} onPress={() => set({ prn: !s.prn })}>
          PRN
        </Pick>
      </div>
    ) : open === "course" ? (
      <Picks
        label="Course"
        options={RX_COURSES}
        value={s.course}
        onPick={(course) => {
          set({ course });
          next();
        }}
        word={(x) => COURSE_WORD[x]}
      />
    ) : open === "start" ? (
      <Picks
        label="Start"
        options={["now", "next_round"] as const}
        value={s.start}
        onPick={(start) => {
          set({ start });
          next();
        }}
        word={(x) => (x === "now" ? "Give now" : "Next drug round")}
      />
    ) : open === "purpose" ? (
      <Picks
        label="Purpose"
        options={PURPOSES}
        value={f.purpose}
        onPick={(purpose) => {
          setFluid({ purpose, overMinutes: null });
          next();
        }}
        word={(p) => PURPOSE_WORD[p]}
      />
    ) : open === "volume" ? (
      <div className="flex flex-wrap items-center gap-2">
        <Picks
          label="Volume"
          options={VOLUMES}
          value={
            (VOLUMES as readonly number[]).includes(f.volumeMl ?? -1) ? (f.volumeMl as 250) : null
          }
          onPick={(volumeMl) => {
            setFluid({ volumeMl });
            next();
          }}
          word={(n) => `${n} mL`}
        />
        <input
          type="text"
          inputMode="decimal"
          aria-label="Other volume in mL"
          placeholder="Other mL"
          autoComplete="off"
          value={
            f.volumeMl != null && !(VOLUMES as readonly number[]).includes(f.volumeMl)
              ? String(f.volumeMl)
              : ""
          }
          onFocus={() => setActive("volume")}
          onChange={(e) => {
            const n = Number(e.target.value);
            setFluid({ volumeMl: e.target.value && n > 0 ? n : null });
          }}
          onKeyDown={(e) => e.key === "Enter" && next()}
          className={cx(FIELD, NUM, "h-8 w-28")}
        />
      </div>
    ) : open === "over" ? (
      <Picks
        label="Over"
        options={overOptions}
        value={
          (overOptions as readonly number[]).includes(f.overMinutes ?? -1) ? f.overMinutes : null
        }
        onPick={(overMinutes) => {
          setFluid({ overMinutes });
          next();
        }}
        word={durationWords}
      />
    ) : open === "given" ? (
      <div className="flex flex-col gap-3">
        <Picks
          label="How given"
          options={["pump", "gravity"] as const}
          value={f.delivery}
          onPick={(delivery) => {
            setFluid({ delivery, dropsPerMl: delivery === "pump" ? null : f.dropsPerMl });
            next();
          }}
          word={(x) => (x === "pump" ? "Infusion pump" : "Gravity drip")}
        />
        {f.delivery === "gravity" ? (
          <Sub label="Giving set">
            <Picks
              label="Giving set"
              options={[20, 60] as const}
              value={f.dropsPerMl}
              onPick={(dropsPerMl) => {
                setFluid({ dropsPerMl });
                next();
              }}
              word={(n) => `${n} drops/mL`}
            />
          </Sub>
        ) : null}
        <Sub label="Warmed">
          <Picks
            label="Warmed"
            options={["yes", "no"] as const}
            value={f.warmed ? "yes" : "no"}
            onPick={(w) => setFluid({ warmed: w === "yes" })}
            word={(w) => (w === "yes" ? "Yes" : "No")}
          />
        </Sub>
      </div>
    ) : null;

  const builder = drug ? (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-head text-tk-ink m-0 font-semibold break-words">
            {fluidMode ? drug.generic.split(" (")[0] : drug.generic}
          </h3>
          <p className="text-ui text-tk-ink-2 m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{cls?.name ?? drug.class}</span>
            <Tag>{REFERENCE_TAG_WORD[referenceTag(drug.dose)]}</Tag>
            <span className="text-tk-ink-3">{drug.presentationsDraft.join(", ")}</span>
            {allergic.has(drug.id) ? <StatusTag tone="caution">Allergy</StatusTag> : null}
          </p>
        </div>
        <Btn onClick={() => setPicking(true)}>Change</Btn>
      </div>

      {resolution?.regimens.length ? (
        <div role="radiogroup" aria-label="Regimen" className="flex flex-col gap-2">
          {resolution.regimens.map((r) => {
            const on = s.regimenId === r.regimen.id;
            const shown = source === r.regimen.id;
            return (
              <div
                key={r.regimen.id}
                className={cx(
                  "rounded-card border",
                  on ? "border-tk-accent bg-tk-accent-tint" : "border-tk-line-strong bg-tk-surface",
                )}
              >
                <div className="flex items-start gap-2 px-3 py-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => applyRegimen(r.regimen.id)}
                    className={cx(
                      "rounded-ctl flex min-w-0 flex-1 items-start gap-2 text-left",
                      FOCUS,
                    )}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "mt-1 flex size-4 shrink-0 items-center justify-center rounded-full border",
                        on
                          ? "border-tk-accent bg-tk-accent text-tk-surface"
                          : "border-tk-line-strong",
                      )}
                    >
                      {on ? <CheckIcon {...ICON} className="size-3" /> : null}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body text-tk-ink font-medium">
                        {r.regimen.label}
                        {r.applies ? (
                          <span className="text-tk-ink-2 font-normal">
                            {" "}
                            · applies to this patient
                          </span>
                        ) : null}
                      </span>
                      <span className="text-ui text-tk-ink-2">
                        {r.working ??
                          r.unresolved ??
                          (r.dose.num != null
                            ? `${r.dose.num} ${r.dose.unit}${r.regimen.strength ? ` of ${r.regimen.strength}` : ""}`
                            : `${r.dose.low}–${r.dose.high} ${r.dose.unit}`)}
                        {` · ${ROUTE_WORD[r.regimen.route]}${r.regimen.admin ? ` ${r.regimen.admin}` : ""} · ${FREQUENCY_WORD[r.regimen.freq]}`}
                      </span>
                      {r.regimen.then ? (
                        <span className="text-ui text-tk-ink-2">{r.regimen.then}</span>
                      ) : null}
                    </span>
                  </button>
                  <Btn tone="quiet" onClick={() => setSource(shown ? null : r.regimen.id)}>
                    Source
                  </Btn>
                </div>
                {shown ? (
                  <ul className="border-tk-line m-0 flex list-none flex-col gap-2 border-t px-3 py-2">
                    {r.regimen.sources.map((x) => (
                      <li key={x.citation} className="text-ui text-tk-ink-2">
                        <span className="text-tk-ink">{x.citation}</span>
                        {x.quote ? <span className="block">“{x.quote}”</span> : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
          {resolution.note ? <p className="text-ui text-tk-ink-2 m-0">{resolution.note}</p> : null}
        </div>
      ) : (
        <p className="text-ui text-tk-ink-2 m-0">
          {resolution?.note ?? "No verified regimen yet: type the dose."}
        </p>
      )}

      <div className="flex flex-col">
        <div
          className={cx(
            "bg-tk-line border-tk-line-strong rounded-card grid grid-cols-2 gap-px overflow-hidden border",
            slots.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-3 lg:grid-cols-6",
          )}
        >
          {slots.map((x) => {
            const on = open === x.id;
            return (
              <button
                key={x.id}
                type="button"
                aria-expanded={on}
                aria-controls={panelId}
                onClick={() => setActive(on ? null : x.id)}
                className={cx(
                  "flex min-h-14 min-w-0 flex-col justify-center gap-0.5 px-3 py-2 text-left",
                  "max-sm:last:odd:col-span-2",
                  on ? "bg-tk-accent-tint" : "bg-tk-surface hover:bg-tk-hover",
                  EASE,
                  "focus-visible:outline-tk-accent outline-none focus-visible:outline-2 focus-visible:-outline-offset-2",
                )}
              >
                <span
                  className={cx("text-cap", on ? "text-tk-accent font-medium" : "text-tk-ink-3")}
                >
                  {x.label}
                </span>
                <span
                  className={cx(
                    "text-body break-words",
                    x.value ? "text-tk-ink font-medium" : "text-tk-ink-4",
                  )}
                >
                  {x.value ?? "Not set"}
                </span>
              </button>
            );
          })}
        </div>
        <div id={panelId} className={cx(panel ? "pt-4" : "hidden")}>
          {panel}
        </div>
      </div>

      {edits.length ? (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {edits.map((e) => (
            <li key={e.field} className="text-ui text-tk-ink-2">
              {`${EDIT_FIELD_WORD[e.field]}: `}
              <s>{e.from}</s>
              {` → ${e.to}`}
              <span className="sr-only">{`, changed from ${e.from}`}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {rate && rate.mlPerHour != null ? (
        <p className="text-body text-tk-ink m-0">
          <span className={cx(NUM, "font-medium")}>
            {`${rate.mlPerHour} mL/h`}
            {rate.dropsPerMinute != null ? ` · ${rate.dropsPerMinute} drops/min` : ""}
          </span>
          <span className="text-ui text-tk-ink-3"> · arithmetic only</span>
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={noteId} className="text-ui text-tk-ink-2">
          Note (optional)
        </label>
        <input
          id={noteId}
          value={s.note}
          maxLength={500}
          autoComplete="off"
          onChange={(e) => set({ note: e.target.value })}
          className={cx(FIELD, "h-8 w-full")}
        />
      </div>
    </div>
  ) : null;

  const sideHead = "text-ui text-tk-ink m-0 font-semibold";
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="rounded-panel border-tk-line bg-tk-surface text-tk-ink shadow-tk-float backdrop:bg-tk-scrim m-auto w-[min(72rem,calc(100vw-1.5rem))] max-w-none border p-0"
    >
      <div className="flex h-[min(46rem,calc(100dvh-1.5rem))] flex-col">
        <header className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-5 py-3">
          <h2 id={titleId} className="text-title text-tk-ink m-0 font-semibold">
            Prescribe
          </h2>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <label htmlFor={forId} className="text-ui text-tk-ink-2">
              For
            </label>
            <select
              id={forId}
              value={s.problemId}
              onChange={(e) => set({ problemId: e.target.value })}
              className={cx(FIELD, "h-8 max-w-full min-w-0 pr-2")}
            >
              {PROBLEMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display}
                </option>
              ))}
            </select>
          </div>
          <IconButton label="Close" size="l" onClick={onClose}>
            <XIcon {...ICON} className="size-4" />
          </IconButton>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
          <section
            aria-label="Prescription"
            className="flex flex-col px-5 py-5 lg:min-h-0 lg:overflow-y-auto"
          >
            {picking || !drug ? (
              <>
                {picker}
                {drug ? (
                  <div className="pt-4">
                    <Btn onClick={() => setPicking(false)}>Keep {drug.generic}</Btn>
                  </div>
                ) : null}
              </>
            ) : (
              builder
            )}
          </section>

          <aside className="border-tk-line bg-tk-sunk flex flex-col gap-6 border-t px-5 py-5 lg:min-h-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
            <section className="flex flex-col gap-1">
              <h3 className={sideHead}>Patient</h3>
              <PatientFacts />
            </section>
            <section className="flex flex-col gap-1">
              <h3 className={sideHead}>Checks</h3>
              {!drug || picking ? (
                <p className="text-ui text-tk-ink-2 m-0 py-2">Run when a medicine is chosen.</p>
              ) : (
                <>
                  {firing.length ? (
                    <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                      {firing.map((c) => (
                        <CheckBlock
                          key={c.code}
                          c={c}
                          needs={needingAnswer([c]).length > 0}
                          answer={s.answers[c.code]}
                          onAnswer={(a) =>
                            setS((x) => {
                              const answers = { ...x.answers };
                              if (a) answers[c.code] = a;
                              else delete answers[c.code];
                              return { ...x, answers };
                            })
                          }
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className="text-ui text-tk-ink-2 m-0 py-2">No check needs an answer.</p>
                  )}
                  {drug.flags.controlled ? (
                    <label className="text-ui text-tk-ink-2 flex flex-col gap-1.5 py-2">
                      Controlled drug: witness name or staff ID
                      <input
                        type="text"
                        value={s.witness}
                        maxLength={120}
                        autoComplete="off"
                        onChange={(e) => set({ witness: e.target.value })}
                        className={cx(FIELD, "h-8 w-full")}
                      />
                    </label>
                  ) : null}
                  {checks.some((c) => c.egregious) ? (
                    <label className="text-ui text-tk-ink-2 flex flex-col gap-1.5 py-2">
                      Type the dose to confirm it
                      <input
                        type="text"
                        inputMode="decimal"
                        value={s.typedDose}
                        autoComplete="off"
                        onChange={(e) => set({ typedDose: e.target.value })}
                        className={cx(FIELD, NUM, "h-8 w-32")}
                      />
                    </label>
                  ) : null}
                  {rest.length ? (
                    <div className="flex flex-col gap-2 pt-1">
                      <div className="-ml-3">
                        <Btn tone="quiet" expanded={more} onClick={() => setMore((x) => !x)}>
                          {more ? "Hide the other checks" : `Show ${rest.length} more checks`}
                        </Btn>
                      </div>
                      {more ? (
                        <ul className="m-0 flex list-none flex-col gap-2 p-0">
                          {rest.map((c) => (
                            <li key={c.code} className="text-ui flex flex-col">
                              <span className="text-tk-ink">
                                {`${c.title} · ${OUTCOME_WORD[c.outcome]}`}
                                {c.proposed ? (
                                  <span className="text-tk-ink-3"> · proposed</span>
                                ) : null}
                              </span>
                              <span className="text-tk-ink-2">{c.message}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </>
              )}
            </section>
            <section className="flex flex-col gap-1">
              <h3 className={sideHead}>Pharmacy</h3>
              <p className="text-ui text-tk-ink-2 m-0 py-2">Pharmacy not linked yet</p>
            </section>
          </aside>
        </div>

        <footer className="border-tk-line flex flex-wrap items-center justify-end gap-3 border-t px-5 py-3">
          <p className="m-0 mr-auto min-w-0 flex-1 basis-64" aria-live="polite">
            {reason ? (
              <span className="text-ui text-tk-ink-2">{reason}</span>
            ) : rx && drug ? (
              <span className="text-body text-tk-ink font-medium break-words">
                {willRead(rx, drug)}
              </span>
            ) : null}
          </p>
          <Btn size="l" onClick={onClose}>
            Cancel
          </Btn>
          <Btn size="l" tone="primary" off={reason} onClick={add}>
            {stop ? "Override and add" : "Add to basket"}
          </Btn>
        </footer>
      </div>
    </dialog>
  );
}

const Sub = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <span className="text-ui text-tk-ink-2">{label}</span>
    {children}
  </div>
);

function CheckBlock({
  c,
  needs,
  answer,
  onAnswer,
}: {
  c: PlanCheck;
  needs: boolean;
  answer: { answer: AnswerId; text?: string } | undefined;
  onAnswer: (a: { answer: AnswerId; text?: string } | null) => void;
}) {
  const reasons: Record<string, string> =
    c.code === "stock" ? STOCK_REASONS : c.outcome === "stop" ? OVERRIDE_REASONS : CHECK_REASONS;
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        {c.outcome === "note" ? (
          <Tag>{OUTCOME_WORD[c.outcome]}</Tag>
        ) : (
          <StatusTag tone="caution">{OUTCOME_WORD[c.outcome]}</StatusTag>
        )}
        <span className="text-body text-tk-ink font-semibold">{c.title}</span>
        {c.proposed ? <span className="text-cap text-tk-ink-3">proposed</span> : null}
      </div>
      <p className="text-ui text-tk-ink m-0">{c.message}</p>
      {needs ? (
        <>
          <div
            role="group"
            aria-label={`${c.outcome === "stop" ? "Override reason" : "Answer"}: ${c.title}`}
            className="flex flex-wrap gap-2 pt-1"
          >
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
              aria-label={`Your reason: ${c.title}`}
              value={answer.text ?? ""}
              maxLength={500}
              onChange={(e) => onAnswer({ answer: "other", text: e.target.value })}
              className={cx(FIELD, "w-full py-2")}
            />
          ) : null}
        </>
      ) : null}
    </li>
  );
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

type Theme = "auto" | "light" | "dark";

export function RxSite() {
  const [theme, setTheme] = useState<Theme>("auto");
  const [basket, setBasket] = useState<Line[]>([]);
  const [open, setOpen] = useState<{ state: State; editing: string | null; n: number } | null>(
    () => ({
      state: initial("p-sepsis", null, "list"),
      editing: null,
      n: 0,
    }),
  );
  const start = (via: "fluids" | "list") =>
    setOpen((o) => ({ state: initial("p-sepsis", null, via), editing: null, n: (o?.n ?? 0) + 1 }));
  useEffect(() => {
    if (theme === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="bg-tk-sunk font-tk text-tk-ink min-h-screen">
      <div className="bg-tk-surface border-tk-line border-b">
        <div className="mx-auto flex max-w-[56rem] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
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
      </div>

      <main className="mx-auto max-w-[56rem] px-4 py-8 sm:px-6">
        <section
          className="bg-tk-surface border-tk-line rounded-card border"
          aria-labelledby="rx-basket"
        >
          <div className="flex flex-wrap items-center gap-2 px-4 py-3">
            <h1 id="rx-basket" className="text-title text-tk-ink m-0 min-w-0 flex-1 font-semibold">
              Basket
            </h1>
            <Btn onClick={() => start("fluids")}>IV fluids</Btn>
            <Btn tone="primary" onClick={() => start("list")}>
              Prescribe
            </Btn>
          </div>
          {basket.length ? (
            <ul className="divide-tk-line border-tk-line m-0 list-none divide-y border-t p-0">
              {basket.map((l) => (
                <li key={l.key} className="flex flex-wrap items-start gap-2 px-4 py-3">
                  <div className="flex min-w-0 flex-1 basis-64 flex-col gap-0.5">
                    <p className="text-body text-tk-ink m-0 break-words">
                      <strong className="font-semibold">{l.drugName}</strong>
                      {l.sentence.slice(l.drugName.length)}
                    </p>
                    <p className="text-ui text-tk-ink-2 m-0">
                      {l.problem}
                      {l.reasons ? ` · ${l.reasons}` : ""}
                    </p>
                  </div>
                  <Btn
                    tone="quiet"
                    onClick={() =>
                      setOpen((o) => ({ state: l.state, editing: l.key, n: (o?.n ?? 0) + 1 }))
                    }
                  >
                    Edit
                  </Btn>
                  <Btn
                    tone="quiet"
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
          <div className="border-tk-line flex justify-end border-t px-4 py-3">
            <Btn off="Nothing is placed from a sample page.">Place basket</Btn>
          </div>
        </section>
      </main>

      {open ? (
        <PrescribeDialog
          key={open.n}
          from={open.state}
          basket={basket.filter((l) => l.key !== open.editing)}
          onClose={() => setOpen(null)}
          onAdd={(line) => {
            setBasket((b) =>
              open.editing
                ? b.map((x) => (x.key === open.editing ? { ...line, key: x.key } : x))
                : [...b, { ...line, key: `line-${open.n}-${line.drugName}` }],
            );
            setOpen(null);
          }}
        />
      ) : null}
    </div>
  );
}
