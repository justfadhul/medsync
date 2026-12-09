/**
 * The clerking desk's vital signs, as the real desk takes them: one BP field, decimal comma, range
 * checks with "Keep", SpO₂ scale 2 only on a recorded target, pulse rhythm with an apex count,
 * capillary glucose with its context and HI/LO, body size, air or oxygen, ACVPU or GCS. NEWS2 is the
 * triage scorer's; the labels beside it come from the vital classification and never change it. The
 * triage set sits beside each value, read-only and never copied. Sample data only.
 */
"use client";

import type { Derived, Draft, VitalsDraft } from "./clerk-data";
import type { Health } from "@/components/tether-kit";
import type { Consciousness } from "@/lib/clerking/exam/payload";
import type { Acvpu } from "@/lib/clerking/exam/scores";
import type { BpScheme, VitalClass, VitalKind } from "@/lib/clerking/vital-classification";
import type { ReactNode } from "react";
import { useState } from "react";
import { ChevronDownIcon, CircleAlertIcon } from "lucide-react";

import {
  Button,
  Chip,
  cx,
  FOCUS,
  HEALTH_FILL,
  ICON,
  NUM,
  pointsTone,
  Segments,
  StatusTag,
  Switch,
} from "@/components/tether-kit";
import { EXAM_CATALOGUE } from "@/lib/clerking/exam/load";
import { acvpuOf, acvpuSuggestion, gcsText, gcsTotal } from "@/lib/clerking/exam/scores";
import { bmiOf, news2Band, plausibleRange } from "@/lib/clerking/exam/vitals";
import { OBS_WORD } from "@/lib/clerking/plan/observations";
import { BP_SCHEMES, classifyVital, DEFAULT_BP_SCHEME } from "@/lib/clerking/vital-classification";
import { parseNow, PATIENT, TRIAGE_VITALS } from "./clerk-data";

type RangeKey = Parameters<typeof plausibleRange>[1];

const ACVPU: { id: Acvpu; label: string }[] = [
  { id: "A", label: "Alert" },
  { id: "C", label: "New confusion" },
  { id: "V", label: "Voice" },
  { id: "P", label: "Pain" },
  { id: "U", label: "Unresponsive" },
];
const GLU_CONTEXT = [
  { id: "random", label: "Random" },
  { id: "fasting", label: "Fasting" },
  { id: "two_hours_after_food", label: "2 h after food" },
  { id: "two_hours_after_glucose", label: "2 h after glucose" },
] as const;
const RHYTHM = [
  { id: "regular", label: "Regular" },
  { id: "regularly_irregular", label: "Regularly irregular" },
  { id: "irregularly_irregular", label: "Irregularly irregular" },
] as const;
const NEWS_LABEL: Record<string, string> = {
  respiratory_rate: "Respiratory rate",
  spo2: "SpO₂",
  supplemental_oxygen: "Air or oxygen",
  systolic_bp: "Systolic BP",
  pulse: "Pulse",
  consciousness: "Consciousness",
  temperature: "Temperature",
};
const CLASS_TONE: Record<VitalClass["tone"], Health | undefined> = {
  normal: undefined,
  caution: "caution",
  critical: "critical",
};

function ChipRow<T extends string>({
  options,
  value,
  onPick,
}: {
  options: readonly { id: T; label: string }[];
  value: T | null | undefined;
  onPick: (id: T | undefined) => void;
}) {
  return (
    <span className="flex flex-wrap gap-1">
      {options.map((o) => (
        <Chip
          key={o.id}
          selected={value === o.id}
          onClick={() => onPick(value === o.id ? undefined : o.id)}
        >
          {o.label}
        </Chip>
      ))}
    </span>
  );
}

type Fill = Health | undefined;
/** The worse of a vital's NEWS2 points and its label: the row fills with it, words and icon say why. */
const fillOf = (points?: number, klass?: VitalClass | null): Fill => {
  const a = points == null ? undefined : pointsTone(points);
  const b = klass ? CLASS_TONE[klass.tone] : undefined;
  return a === "critical" || b === "critical" ? "critical" : (a ?? b);
};

/** What a row says after its value: an error, the range check with Keep, or the label. */
function RowStatus({
  error,
  outOfRange,
  onKeep,
  klass,
  kept,
  extra,
  points,
}: {
  points?: number;
  error?: string;
  outOfRange?: string | null;
  onKeep?: () => void;
  klass?: VitalClass | null;
  kept?: boolean;
  extra?: ReactNode;
}) {
  const ct = klass ? CLASS_TONE[klass.tone] : undefined;
  // A "normal" label beside a scoring NEWS2 value reads as a contradiction (BP labels only look up).
  if (klass && !ct && points) klass = null;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5">
      {error ? (
        <span className="text-cap text-tk-ink-2">{error}</span>
      ) : outOfRange ? (
        <>
          <span className="text-cap text-tk-ink-2">Outside {outOfRange}: keep?</span>
          <Button size="s" onClick={onKeep}>
            Keep
          </Button>
        </>
      ) : klass ? (
        ct ? (
          <StatusTag tone={ct}>{klass.label}</StatusTag>
        ) : (
          <span className="text-cap text-tk-ink-2">{klass.label}</span>
        )
      ) : null}
      {kept ? <span className="text-cap text-tk-ink-3">kept, out of range</span> : null}
      {extra}
    </span>
  );
}

/**
 * One vital as one small card: name and points, the value typed now with its label, what triage
 * had. Cards never change size: a chosen card's settings (scale, scheme, rhythm, units) show in
 * one strip under the cards. The card fills with its state.
 */
function VitalRow({
  label,
  unit,
  value,
  placeholder,
  onChange,
  control,
  points,
  pointsText,
  fill,
  triage,
  status,
  selected,
  onSelect,
  more,
}: {
  label: string;
  unit?: string;
  value?: string;
  placeholder?: string;
  onChange?: (v: string) => void;
  /** In place of a typed value (chips, a summary). */
  control?: ReactNode;
  points?: number;
  pointsText?: string;
  fill: Fill;
  triage?: string | null;
  status: ReactNode;
  selected: boolean;
  onSelect: () => void;
  /** The card has settings: they show in the strip under the cards while it is chosen. */
  more?: ReactNode;
}) {
  const tone = points == null ? undefined : pointsTone(points);
  return (
    <li
      onClick={onSelect}
      onFocusCapture={onSelect}
      className={cx(
        "rounded-card flex min-w-0 cursor-default flex-col gap-1 border px-2.5 py-2",
        fill ? cx(HEALTH_FILL[fill], "border-transparent") : "border-tk-line bg-tk-surface",
        selected && "ring-tk-accent-line ring-2",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-pressed={selected}
          onClick={onSelect}
          className={cx(
            "rounded-ctl text-ui text-tk-ink flex min-w-0 items-center gap-1 text-left font-medium",
            FOCUS,
          )}
        >
          <span className="min-w-0">{label}</span>
          {more ? <ChevronDownIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" /> : null}
        </button>
        {points != null ? (
          <span
            className={cx(
              "rounded-mark text-cap inline-flex shrink-0 items-center gap-1 px-1.5",
              tone ? "font-semibold" : "text-tk-ink-2 bg-tk-sunk",
              NUM,
            )}
          >
            {tone ? <CircleAlertIcon {...ICON} className="size-3" /> : null}
            {pointsText ?? `scores ${points}`}
          </span>
        ) : (
          <span className="text-cap text-tk-ink-3 shrink-0">{pointsText ?? ""}</span>
        )}
      </span>
      {control ?? (
        <span className="border-tk-line focus-within:border-tk-accent flex items-baseline gap-1 border-b">
          <input
            inputMode={unit === "mmHg" ? "text" : "decimal"}
            aria-label={label}
            value={value ?? ""}
            placeholder={placeholder ?? "—"}
            onChange={(e) => onChange?.(e.target.value)}
            className={cx(
              "text-body text-tk-ink w-full min-w-0 bg-transparent py-0.5 font-semibold outline-none",
              NUM,
            )}
          />
          <span className="text-cap text-tk-ink-3 shrink-0">{unit}</span>
        </span>
      )}
      <span className="flex min-h-5 min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        {status}
        {triage === undefined ? null : (
          <span className="text-cap text-tk-ink-3 ml-auto">
            {triage ? `Triage ${triage}` : "Not at triage"}
          </span>
        )}
      </span>
    </li>
  );
}

type GcsKey = "E" | "V" | "M";
const GCS = EXAM_CATALOGUE.data.scales.gcs as unknown as {
  components: Record<GcsKey, [number, string][]>;
  not_testable: Record<GcsKey, string[]>;
};
const GCS_PARTS: { k: GcsKey; name: string }[] = [
  { k: "E", name: "Eyes" },
  { k: "V", name: "Verbal" },
  { k: "M", name: "Motor" },
];
const AIRWAY = EXAM_CATALOGUE.data.reference_entries["REF-EX-GCS-AIRWAY"] as
  | { value: number; meaning: string; status: string }
  | undefined;

/**
 * GCS by the catalogue's own words (GCS-AID): each part a column of its responses, best first, with
 * "Not testable" and its reasons (recorded as NT, never scored 1). The total shows only when all
 * three are scored; below 15 ACVPU is the clinician's choice, with the suggestion beside it.
 */
function GcsPanel({
  consc,
  onChange,
}: {
  consc: Consciousness;
  onChange: (c: Consciousness) => void;
}) {
  const total = gcsTotal(consc);
  const text = gcsText(consc);
  const suggestion = acvpuSuggestion(consc);
  const set = (k: GcsKey, n: number | undefined, nt?: string) =>
    onChange({
      ...consc,
      [k]: n,
      nt: { ...consc.nt, [k]: nt },
      acvpu: undefined,
    });
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-2 @xl:grid-cols-3">
        {GCS_PARTS.map(({ k, name }) => {
          const nt = consc.nt?.[k];
          return (
            <fieldset
              key={k}
              className="rounded-ctl border-tk-line m-0 flex min-w-0 flex-col border p-1.5"
            >
              <legend className="text-cap text-tk-ink-2 flex w-full items-center justify-between px-1 font-medium">
                {name}
                <span className={cx("text-tk-ink", NUM)}>
                  {nt ? `${k}NT` : consc[k] ? `${k}${consc[k]}` : `${k}?`}
                </span>
              </legend>
              {GCS.components[k].map(([n, label]) => {
                const on = !nt && consc[k] === n;
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set(k, on ? undefined : n)}
                    className={cx(
                      "rounded-ctl text-ui flex items-center gap-2 px-1.5 py-1 text-left",
                      on ? "bg-tk-accent-tint text-tk-ink" : "text-tk-ink-2 hover:bg-tk-hover",
                      FOCUS,
                    )}
                  >
                    <span
                      className={cx(
                        "rounded-mark text-cap inline-flex size-5 shrink-0 items-center justify-center border font-semibold",
                        on ? "border-tk-brand bg-tk-brand text-tk-on-brand" : "border-tk-line",
                        NUM,
                      )}
                    >
                      {n}
                    </span>
                    <span className="min-w-0">{label}</span>
                  </button>
                );
              })}
              <div className="border-tk-line mt-1 flex flex-col gap-1 border-t px-1 pt-1.5">
                <span className="text-cap text-tk-ink-3">Not testable</span>
                <span className="flex flex-wrap gap-1">
                  {GCS.not_testable[k].map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={nt === r}
                      onClick={() => set(k, undefined, nt === r ? undefined : r)}
                      className={cx(
                        "rounded-ctl text-cap border px-1.5 py-0.5 text-left",
                        nt === r
                          ? "border-tk-brand bg-tk-accent-tint text-tk-ink"
                          : "border-tk-line text-tk-ink-2 hover:bg-tk-hover",
                        FOCUS,
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </span>
              </div>
            </fieldset>
          );
        })}
      </div>
      <div className="rounded-ctl bg-tk-sunk flex flex-wrap items-center gap-x-4 gap-y-1 px-2 py-1.5">
        <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
          {text ?? "GCS: score eyes, verbal and motor"}
        </span>
        {total == null && text ? (
          <span className="text-cap text-tk-ink-3">
            The total shows only when all three are scored.
          </span>
        ) : null}
        {total != null && AIRWAY && total <= AIRWAY.value ? (
          <StatusTag tone="critical">
            {AIRWAY.meaning} (at or below {AIRWAY.value}; draft reference)
          </StatusTag>
        ) : null}
      </div>
      {total === 15 ? (
        <span className="text-cap text-tk-ink-2">GCS 15: NEWS2 reads A.</span>
      ) : total != null || text ? (
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2">
            For NEWS2, choose ACVPU.
            {suggestion ? ` Suggested from the GCS: ${suggestion}. You decide.` : ""}
          </span>
          <ChipRow
            options={ACVPU}
            value={consc.acvpu}
            onPick={(a) => onChange({ ...consc, acvpu: a })}
          />
        </div>
      ) : null}
    </div>
  );
}

type Sel = "rr" | "spo2" | "air" | "bp" | "pulse" | "consc" | "temp" | "glucose" | "body";

export function VitalsPanel({
  d,
  x,
  set,
}: {
  d: Draft;
  x: Derived;
  set: (fn: (d: Draft) => Draft) => void;
}) {
  const v = d.vitals;
  const [scheme, setScheme] = useState<BpScheme>(DEFAULT_BP_SCHEME);
  const put = (p: Partial<VitalsDraft>) => set((o) => ({ ...o, vitals: { ...o.vitals, ...p } }));
  const parsed = parseNow(v);
  const p = parsed.values;
  const news = x.news;
  const now = x.newsFrom === "now";
  const pts = (key: string) => {
    if (!now) return undefined;
    const q = news.parameters.find((r) => r.parameter === key);
    return q?.present ? q.points : undefined;
  };
  const ctx = {
    ageYears: PATIENT.ageYears,
    pregnant: null,
    bpScheme: scheme,
    spo2Scale: v.scale2 ? ("scale2" as const) : ("scale1" as const),
    oxygen: v.oxygen,
  };
  const cls = (kind: VitalKind, val: Parameters<typeof classifyVital>[1]) =>
    classifyVital(kind, val, ctx);
  const range = (k: RangeKey) => {
    const r = plausibleRange(EXAM_CATALOGUE, k);
    return r ? `${r[0]}–${r[1]}` : null;
  };
  const off = (k: RangeKey) => (parsed.implausible.includes(k) ? range(k) : null);
  const keep = (...k: RangeKey[]) =>
    put({ confirmed: [...new Set([...(v.confirmed ?? []), ...k])] });
  const kept = (k: RangeKey) => !!v.confirmed?.includes(k) && !parsed.implausible.includes(k);
  const t = TRIAGE_VITALS;
  const tv = (n: number | null, u: string) => (n == null ? null : `${n} ${u}`);
  const acvpu = acvpuOf(v.consc);
  const missing = news.parameters
    .filter((q) => !q.present)
    .map((q) => NEWS_LABEL[q.parameter] ?? q.parameter);
  const bandTone: Health | undefined =
    news.total >= 7
      ? "critical"
      : news.total >= 5 || news.hasSingleParameterThree
        ? "caution"
        : undefined;
  const deficit =
    v.rhythm && v.rhythm !== "regular" && p.pulse != null && Number(v.apex) > 0
      ? Number(v.apex) - p.pulse
      : null;
  const bmi = bmiOf(p.weight, p.height);
  const gluNeedsContext = (p.glucose != null || !!p.glucoseReads) && !v.glucoseContext;

  const [sel, setSel] = useState<Sel>("rr");
  const pick = (k: Sel) => () => setSel(k);
  const triageWord = (w: string | null | undefined) => w ?? null;

  const rr = { points: pts("respiratory_rate"), klass: cls("rr", p.rr) };
  const sp = { points: pts("spo2"), klass: cls("spo2", p.spo2) };
  const bpK = p.sbp != null && p.dbp != null ? cls("bp", { sbp: p.sbp, dbp: p.dbp }) : null;
  const bp = { points: pts("systolic_bp"), klass: bpK };
  const pu = { points: pts("pulse"), klass: cls("pulse", p.pulse) };
  const te = { points: pts("temperature"), klass: cls("temp", p.temp) };
  const gl = { klass: cls("glucose", p.glucoseReads ?? p.glucose) };
  const ox = pts("supplemental_oxygen");
  const co = pts("consciousness");
  const gcs = gcsText(v.consc);

  const detail: Record<Sel, { title: string; body: ReactNode; note?: string }> = {
    rr: { title: "Respiratory rate", body: null },
    spo2: {
      title: "SpO₂",
      body: (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex items-center justify-between gap-2">
            <span className="text-ui text-tk-ink">
              {v.scale2 ? "Scale 2: target 88–92% recorded" : "Scale 1"}
            </span>
            <Switch
              label="An 88–92% target is recorded (scale 2)"
              hideLabel
              checked={!!v.scale2}
              onChange={(on) => put({ scale2: on || undefined })}
            />
          </span>
          <span className="text-cap text-tk-ink-3">
            Scale 2 only when a clinician has recorded an 88–92% target.
          </span>
        </div>
      ),
    },
    bp: {
      title: "Blood pressure",
      body: (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-cap text-tk-ink-2">Label by</span>
          <span className="flex flex-wrap gap-1">
            {BP_SCHEMES.map((s) => (
              <Chip key={s.id} selected={scheme === s.id} onClick={() => setScheme(s.id)}>
                {s.label}
              </Chip>
            ))}
          </span>
          <span className="text-cap text-tk-ink-3">
            Type it as 118/76. NEWS2 scores the systolic only. The label scheme is a view, never
            saved.
          </span>
        </div>
      ),
    },
    pulse: {
      title: "Pulse",
      body: (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-cap text-tk-ink-2">Rhythm</span>
          <ChipRow options={RHYTHM} value={v.rhythm} onPick={(rhythm) => put({ rhythm })} />
          {v.rhythm && v.rhythm !== "regular" ? (
            <span className="flex items-center gap-2">
              <span className="text-cap text-tk-ink-2">Apical count</span>
              <input
                inputMode="numeric"
                aria-label="Apical count per minute"
                value={v.apex ?? ""}
                onChange={(e) => put({ apex: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                className={cx(
                  "border-tk-line text-ui w-14 border-b bg-transparent outline-none",
                  NUM,
                )}
              />
              <span className="text-cap text-tk-ink-3">
                {deficit == null
                  ? "/min"
                  : deficit < 0
                    ? "Lower than the radial pulse: count again"
                    : `Apex–radial deficit ${deficit}/min`}
              </span>
            </span>
          ) : null}
        </div>
      ),
    },
    temp: { title: "Temperature", body: null },
    glucose: {
      title: "Capillary glucose",
      body: (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="flex flex-wrap items-center gap-1">
            {(["mmol/L", "mg/dL"] as const).map((u) => (
              <Chip
                key={u}
                selected={(v.glucoseUnit ?? "mmol/L") === u}
                onClick={() => put({ glucoseUnit: u })}
              >
                {u}
              </Chip>
            ))}
            {v.glucoseUnit === "mg/dL" && p.glucose != null ? (
              <span className={cx("text-cap text-tk-ink-3", NUM)}>= {p.glucose} mmol/L</span>
            ) : null}
          </span>
          <span className="text-cap text-tk-ink-2">Taken</span>
          <ChipRow
            options={GLU_CONTEXT}
            value={v.glucoseContext}
            onPick={(glucoseContext) => put({ glucoseContext })}
          />
          <span className="text-cap text-tk-ink-3">
            A meter reading of HI or LO is kept as a word. Not part of NEWS2.
          </span>
        </div>
      ),
    },
    air: {
      title: "Air or oxygen",
      body: (
        <span className="text-cap text-tk-ink-3">
          Oxygen adds 2 to NEWS2. Triage: {t.oxygen ?? "not recorded"}.
        </span>
      ),
    },
    consc: {
      title: "Consciousness",
      body: (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Segments
            label="How consciousness is recorded"
            value={v.consc.method}
            onChange={(method) => put({ consc: { method } })}
            options={[
              { value: "acvpu", label: "ACVPU" },
              { value: "gcs", label: "GCS" },
            ]}
          />
          {v.consc.method === "gcs" ? null : (
            <ChipRow
              options={ACVPU}
              value={v.consc.acvpu}
              onPick={(a) => put({ consc: { method: "acvpu", acvpu: a } })}
            />
          )}
        </div>
      ),
    },
    body: {
      title: "Weight and height",
      body: (
        <span className="text-cap text-tk-ink-3">
          BMI is worked out from both, to one decimal place.
        </span>
      ),
    },
  };

  return (
    <div className="flex flex-col gap-2">
      <section
        aria-label="NEWS2"
        className={cx(
          "rounded-card flex flex-wrap items-center gap-x-5 gap-y-1 border px-3 py-2",
          bandTone ? cx(HEALTH_FILL[bandTone], "border-transparent") : "border-tk-line bg-tk-sunk",
        )}
      >
        <span className="flex items-baseline gap-2">
          <span className="text-cap font-medium">NEWS2</span>
          <span className={cx("text-heading-m font-semibold", NUM)}>{news.total}</span>
          {news.provisional ? <span className="text-cap">incomplete</span> : null}
        </span>
        <span className="flex flex-col">
          {bandTone ? (
            <StatusTag tone={bandTone}>{news2Band(news)}</StatusTag>
          ) : (
            <span className="text-ui">{news2Band(news)}</span>
          )}
          <span className="text-cap opacity-80">
            {now
              ? "From the set being taken now"
              : "From the triage set (sample) until this set is taken"}
          </span>
        </span>
        {x.required ? (
          <span className="flex flex-col">
            <span className="text-cap opacity-80">Observe at least</span>
            <span className="text-ui font-medium">{OBS_WORD[x.required.frequency]}</span>
          </span>
        ) : null}
        <span className="ml-auto flex max-w-full flex-col items-end text-right">
          <span className="text-cap opacity-80">
            {missing.length ? `Missing: ${missing.join(", ")}` : "Every NEWS2 parameter is in"}
          </span>
          <span className="text-cap opacity-80">
            Triage set: NEWS2 {x.triageNews.total}
            {x.triageNews.provisional ? ", incomplete" : ""}
          </span>
        </span>
      </section>

      <div>
        <ul className="m-0 grid list-none gap-2 p-0 @xl:grid-cols-2 @3xl:grid-cols-3 @xl:[&>li:last-child]:col-span-2 @3xl:[&>li:last-child]:col-span-1">
          <VitalRow
            label="Respiratory rate"
            unit="/min"
            value={v.rr}
            onChange={(rr) => put({ rr })}
            {...rr}
            fill={fillOf(rr.points, rr.klass)}
            triage={tv(t.respiratoryRate, "/min")}
            status={
              <RowStatus
                error={parsed.errors.rr}
                outOfRange={off("rr")}
                onKeep={() => keep("rr")}
                klass={rr.klass}
                points={rr.points}
                kept={kept("rr")}
              />
            }
            selected={sel === "rr"}
            more={detail.rr.body}
            onSelect={pick("rr")}
          />
          <VitalRow
            label="SpO₂"
            unit="%"
            value={v.spo2}
            onChange={(spo2) => put({ spo2 })}
            {...sp}
            fill={fillOf(sp.points, sp.klass)}
            triage={tv(t.spo2, "%")}
            status={
              <RowStatus
                error={parsed.errors.spo2}
                outOfRange={off("spo2")}
                onKeep={() => keep("spo2")}
                klass={sp.klass}
                points={sp.points}
                kept={kept("spo2")}
                extra={
                  <span className="text-cap opacity-80">{v.scale2 ? "scale 2" : "scale 1"}</span>
                }
              />
            }
            selected={sel === "spo2"}
            more={detail.spo2.body}
            onSelect={pick("spo2")}
          />
          <VitalRow
            label="Air or oxygen"
            control={
              <ChipRow
                options={[
                  { id: "air", label: "Air" },
                  { id: "oxygen", label: "Oxygen" },
                ]}
                value={v.oxygen}
                onPick={(o) => put({ oxygen: o ?? null })}
              />
            }
            points={ox}
            pointsText={ox == null ? undefined : v.oxygen === "oxygen" ? "+2" : "scores 0"}
            fill={undefined}
            triage={triageWord(t.oxygen)}
            status={v.oxygen ? null : <span className="text-cap opacity-80">NEWS2 needs it</span>}
            selected={sel === "air"}
            more={detail.air.body}
            onSelect={pick("air")}
          />
          <VitalRow
            label="BP"
            unit="mmHg"
            placeholder="118/76"
            value={v.bp}
            onChange={(b) => put({ bp: b })}
            {...bp}
            fill={fillOf(bp.points, bp.klass)}
            triage={t.systolicBp == null ? null : `${t.systolicBp} systolic`}
            status={
              <RowStatus
                error={parsed.errors.bp}
                outOfRange={off("bp_systolic") ?? off("bp_diastolic")}
                onKeep={() => keep("bp_systolic", "bp_diastolic")}
                klass={bp.klass}
                points={bp.points}
                kept={kept("bp_systolic") || kept("bp_diastolic")}
              />
            }
            selected={sel === "bp"}
            more={detail.bp.body}
            onSelect={pick("bp")}
          />
          <VitalRow
            label="Pulse"
            unit="/min"
            value={v.pulse}
            onChange={(pulse) => put({ pulse })}
            {...pu}
            fill={fillOf(pu.points, pu.klass)}
            triage={tv(t.pulse, "/min")}
            status={
              <RowStatus
                error={parsed.errors.pulse}
                outOfRange={off("pulse")}
                onKeep={() => keep("pulse")}
                klass={pu.klass}
                points={pu.points}
                kept={kept("pulse")}
                extra={
                  v.rhythm && v.rhythm !== "regular" ? (
                    <span className="text-cap opacity-80">irregular</span>
                  ) : null
                }
              />
            }
            selected={sel === "pulse"}
            more={detail.pulse.body}
            onSelect={pick("pulse")}
          />
          <VitalRow
            label="Consciousness"
            control={
              <span className="text-ui font-semibold">
                {acvpu ? (ACVPU.find((a) => a.id === acvpu)?.label ?? acvpu) : "—"}
              </span>
            }
            points={co}
            fill={co == null ? undefined : pointsTone(co)}
            triage={triageWord(t.consciousness)}
            status={
              <span className="text-cap opacity-80">
                {gcs ?? (acvpu ? "ACVPU" : "Choose ACVPU or score GCS")}
                {gcs && !acvpu ? " · choose ACVPU" : ""}
              </span>
            }
            selected={sel === "consc"}
            more={detail.consc.body}
            onSelect={pick("consc")}
          />
          <VitalRow
            label="Temperature"
            unit="°C"
            value={v.temp}
            onChange={(temp) => put({ temp })}
            {...te}
            fill={fillOf(te.points, te.klass)}
            triage={tv(t.temperature, "°C")}
            status={
              <RowStatus
                error={parsed.errors.temp}
                outOfRange={off("temp")}
                onKeep={() => keep("temp")}
                klass={te.klass}
                points={te.points}
                kept={kept("temp")}
              />
            }
            selected={sel === "temp"}
            more={detail.temp.body}
            onSelect={pick("temp")}
          />
          <VitalRow
            label="Glucose"
            unit={v.glucoseUnit ?? "mmol/L"}
            placeholder="— or HI/LO"
            value={v.glucose}
            onChange={(glucose) => put({ glucose })}
            pointsText="no NEWS2"
            fill={fillOf(undefined, gl.klass)}
            triage={null}
            status={
              <RowStatus
                error={parsed.errors.glucose}
                outOfRange={off("glucose")}
                onKeep={() => keep("glucose")}
                klass={gl.klass}
                kept={kept("glucose")}
                extra={
                  gluNeedsContext ? (
                    <span className="text-cap">Choose when it was taken</span>
                  ) : v.glucoseContext ? (
                    <span className="text-cap opacity-80">
                      {GLU_CONTEXT.find((g) => g.id === v.glucoseContext)?.label.toLowerCase()}
                    </span>
                  ) : null
                }
              />
            }
            selected={sel === "glucose"}
            more={detail.glucose.body}
            onSelect={pick("glucose")}
          />
          <VitalRow
            label="Weight · height"
            control={
              <span className="flex items-baseline gap-1">
                <input
                  inputMode="decimal"
                  aria-label="Weight"
                  placeholder="kg"
                  value={v.weight ?? ""}
                  onChange={(e) => put({ weight: e.target.value })}
                  className={cx(
                    "border-tk-line text-ui w-full min-w-0 border-b bg-transparent py-0.5 font-semibold outline-none",
                    NUM,
                  )}
                />
                <input
                  inputMode="decimal"
                  aria-label="Height"
                  placeholder="cm"
                  value={v.height ?? ""}
                  onChange={(e) => put({ height: e.target.value })}
                  className={cx(
                    "border-tk-line text-ui w-full min-w-0 border-b bg-transparent py-0.5 font-semibold outline-none",
                    NUM,
                  )}
                />
              </span>
            }
            pointsText="no NEWS2"
            fill={undefined}
            status={
              <RowStatus
                error={parsed.errors.weight ?? parsed.errors.height}
                outOfRange={off("weight") ?? off("height")}
                onKeep={() => keep("weight", "height")}
                extra={
                  <span className={cx("text-cap", NUM)}>
                    {bmi ? `BMI ${bmi} kg/m²` : "kg · cm · BMI worked out"}
                  </span>
                }
              />
            }
            selected={sel === "body"}
            more={detail.body.body}
            onSelect={pick("body")}
          />
        </ul>
        {detail[sel].body ? (
          <section
            aria-label={`${detail[sel].title} settings`}
            className="rounded-card border-tk-line bg-tk-surface mt-2 flex flex-col gap-2 border px-2.5 py-2"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h3 className="text-ui text-tk-ink m-0 font-semibold">{detail[sel].title}</h3>
              {detail[sel].body}
            </div>
            {sel === "consc" && v.consc.method === "gcs" ? (
              <GcsPanel consc={v.consc} onChange={(consc) => put({ consc })} />
            ) : null}
          </section>
        ) : null}
        <p className="text-cap text-tk-ink-3 m-0 mt-2">
          NEWS2 is scored by the triage engine. Labels are adults only, none for BP in pregnancy,
          and never change NEWS2. The triage set stays as it was. Sample data.
        </p>
      </div>
    </div>
  );
}
