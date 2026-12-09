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
import type { Acvpu } from "@/lib/clerking/exam/scores";
import type { BpScheme, VitalClass, VitalKind } from "@/lib/clerking/vital-classification";
import type { ReactNode } from "react";
import { useState } from "react";
import { CircleAlertIcon } from "lucide-react";

import {
  Button,
  Chip,
  cx,
  HEALTH_FILL,
  ICON,
  NUM,
  pointsTone,
  Segments,
  StatusTag,
  Switch,
} from "@/components/tether-kit";
import { EXAM_CATALOGUE } from "@/lib/clerking/exam/load";
import { acvpuOf, acvpuSuggestion, gcsTotal } from "@/lib/clerking/exam/scores";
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

/** One vital: the value typed now, what it scores, its label, and what triage had. */
function VitalCard({
  label,
  unit,
  value,
  placeholder,
  onChange,
  points,
  klass,
  triage,
  error,
  outOfRange,
  kept,
  onKeep,
  children,
}: {
  label: string;
  unit: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
  points?: number;
  klass?: VitalClass | null;
  /** What triage had; null when it took none; leave out where triage never takes it. */
  triage?: string | null;
  error?: string;
  outOfRange?: string | null;
  kept?: boolean;
  onKeep?: () => void;
  children?: ReactNode;
}) {
  const tone = points == null ? undefined : pointsTone(points);
  const ct = klass ? CLASS_TONE[klass.tone] : undefined;
  return (
    <div className="rounded-card border-tk-line bg-tk-surface flex min-w-0 flex-col gap-1.5 border p-2.5">
      <label className="flex min-w-0 flex-col gap-0.5">
        <span className="text-cap text-tk-ink-2 flex items-center justify-between gap-2 font-medium">
          {label}
          {points != null ? (
            <span
              className={cx(
                "rounded-mark text-cap inline-flex items-center gap-1 px-1.5",
                tone ? HEALTH_FILL[tone] : "bg-tk-sunk text-tk-ink-2",
                NUM,
              )}
            >
              {tone ? <CircleAlertIcon {...ICON} className="size-3" /> : null}
              scores {points}
            </span>
          ) : null}
        </span>
        <span className="border-tk-line focus-within:border-tk-accent flex items-baseline gap-1 border-b">
          <input
            inputMode={unit === "mmHg" ? "text" : "decimal"}
            value={value}
            placeholder={placeholder ?? "—"}
            aria-invalid={!!error || undefined}
            onChange={(e) => onChange(e.target.value)}
            className={cx(
              "text-title text-tk-ink w-full min-w-0 bg-transparent py-0.5 font-semibold outline-none",
              NUM,
            )}
          />
          <span className="text-cap text-tk-ink-3 shrink-0">{unit}</span>
        </span>
      </label>
      <span className="flex min-h-5 flex-wrap items-center gap-1.5">
        {error ? (
          <span className="text-cap text-tk-ink-2">{error}</span>
        ) : outOfRange ? (
          <>
            <span className="text-cap text-tk-ink-2">
              Outside the usual range ({outOfRange}): keep?
            </span>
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
        {klass ? <span className="text-cap text-tk-ink-3">· {klass.scheme}</span> : null}
      </span>
      {triage === undefined ? null : (
        <span className="text-cap text-tk-ink-3">
          {triage ? `Triage ${triage}` : "Not taken at triage"}
        </span>
      )}
      {children}
    </div>
  );
}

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
  const gcs = gcsTotal(v.consc);
  const suggestion = acvpuSuggestion(v.consc);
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
  const bpBits = (v.bp ?? "").trim();

  return (
    <div className="flex flex-col gap-3">
      <section
        aria-label="NEWS2"
        className="rounded-card border-tk-line bg-tk-sunk flex flex-wrap items-center gap-x-5 gap-y-2 border p-3"
      >
        <span className="flex items-baseline gap-2">
          <span className="text-cap text-tk-ink-2 font-medium">NEWS2</span>
          <span className={cx("text-heading-m text-tk-ink font-semibold", NUM)}>{news.total}</span>
          {news.provisional ? <span className="text-cap text-tk-ink-2">incomplete</span> : null}
        </span>
        <span className="flex flex-col">
          {bandTone ? (
            <StatusTag tone={bandTone}>{news2Band(news)}</StatusTag>
          ) : (
            <span className="text-ui text-tk-ink">{news2Band(news)}</span>
          )}
          <span className="text-cap text-tk-ink-3 pt-0.5">
            {now
              ? "From the set being taken now"
              : "From the triage set (sample) until this set is taken"}
          </span>
        </span>
        {x.required ? (
          <span className="flex flex-col">
            <span className="text-cap text-tk-ink-3">Observe at least</span>
            <span className="text-ui text-tk-ink font-medium">
              {OBS_WORD[x.required.frequency]}
            </span>
          </span>
        ) : null}
        <span className="ml-auto flex max-w-full flex-col items-end text-right">
          <span className="text-cap text-tk-ink-3">
            {missing.length ? `Missing: ${missing.join(", ")}` : "Every NEWS2 parameter is in"}
          </span>
          <span className="text-cap text-tk-ink-3">
            Triage set: NEWS2 {x.triageNews.total}
            {x.triageNews.provisional ? ", incomplete" : ""}
          </span>
        </span>
      </section>

      <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2 @4xl:grid-cols-3">
        <VitalCard
          label="Respiratory rate"
          unit="/min"
          value={v.rr ?? ""}
          onChange={(rr) => put({ rr })}
          points={pts("respiratory_rate")}
          klass={cls("rr", p.rr)}
          triage={tv(t.respiratoryRate, "/min")}
          error={parsed.errors.rr}
          outOfRange={off("rr")}
          kept={kept("rr")}
          onKeep={() => keep("rr")}
        />
        <VitalCard
          label="SpO₂"
          unit="%"
          value={v.spo2 ?? ""}
          onChange={(spo2) => put({ spo2 })}
          points={pts("spo2")}
          klass={cls("spo2", p.spo2)}
          triage={tv(t.spo2, "%")}
          error={parsed.errors.spo2}
          outOfRange={off("spo2")}
          kept={kept("spo2")}
          onKeep={() => keep("spo2")}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-cap text-tk-ink-2">
              {v.scale2 ? "Scale 2: target 88–92% recorded" : "Scale 1"}
            </span>
            <Switch
              label="An 88–92% target is recorded (scale 2)"
              hideLabel
              checked={!!v.scale2}
              onChange={(on) => put({ scale2: on || undefined })}
            />
          </span>
        </VitalCard>
        <VitalCard
          label="Blood pressure"
          unit="mmHg"
          placeholder="118/76"
          value={v.bp ?? ""}
          onChange={(bp) => put({ bp })}
          points={pts("systolic_bp")}
          klass={p.sbp != null && p.dbp != null ? cls("bp", { sbp: p.sbp, dbp: p.dbp }) : null}
          triage={t.systolicBp == null ? null : `${t.systolicBp} systolic (no diastolic)`}
          error={parsed.errors.bp}
          outOfRange={off("bp_systolic") ?? off("bp_diastolic")}
          kept={kept("bp_systolic") || kept("bp_diastolic")}
          onKeep={() => keep("bp_systolic", "bp_diastolic")}
        >
          <span className="flex flex-wrap items-center gap-1">
            <span className="text-cap text-tk-ink-3">Label by</span>
            {BP_SCHEMES.map((s) => (
              <Chip key={s.id} selected={scheme === s.id} onClick={() => setScheme(s.id)}>
                {s.label}
              </Chip>
            ))}
          </span>
          {bpBits && !parsed.errors.bp ? null : (
            <span className="text-cap text-tk-ink-3">NEWS2 scores the systolic only.</span>
          )}
        </VitalCard>
        <VitalCard
          label="Pulse"
          unit="/min"
          value={v.pulse ?? ""}
          onChange={(pulse) => put({ pulse })}
          points={pts("pulse")}
          klass={cls("pulse", p.pulse)}
          triage={tv(t.pulse, "/min")}
          error={parsed.errors.pulse}
          outOfRange={off("pulse")}
          kept={kept("pulse")}
          onKeep={() => keep("pulse")}
        >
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
        </VitalCard>
        <VitalCard
          label="Temperature"
          unit="°C"
          value={v.temp ?? ""}
          onChange={(temp) => put({ temp })}
          points={pts("temperature")}
          klass={cls("temp", p.temp)}
          triage={tv(t.temperature, "°C")}
          error={parsed.errors.temp}
          outOfRange={off("temp")}
          kept={kept("temp")}
          onKeep={() => keep("temp")}
        />
        <VitalCard
          label="Capillary glucose"
          unit={v.glucoseUnit ?? "mmol/L"}
          placeholder="— or HI / LO"
          value={v.glucose ?? ""}
          onChange={(glucose) => put({ glucose })}
          klass={cls("glucose", p.glucoseReads ?? p.glucose)}
          triage={null}
          error={parsed.errors.glucose}
          outOfRange={off("glucose")}
          kept={kept("glucose")}
          onKeep={() => keep("glucose")}
        >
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
          <ChipRow
            options={GLU_CONTEXT}
            value={v.glucoseContext}
            onPick={(glucoseContext) => put({ glucoseContext })}
          />
          {gluNeedsContext ? (
            <span className="text-cap text-tk-ink-2">
              Choose random, fasting or 2 hours after food or glucose.
            </span>
          ) : (
            <span className="text-cap text-tk-ink-3">Not part of NEWS2.</span>
          )}
        </VitalCard>
      </div>

      <div className="grid gap-2 @3xl:grid-cols-2">
        <div className="rounded-card border-tk-line flex flex-col gap-1.5 border p-2.5">
          <span className="text-cap text-tk-ink-2 flex items-center justify-between font-medium">
            Air or oxygen
            {pts("supplemental_oxygen") != null ? (
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {v.oxygen === "oxygen" ? "on oxygen = +2" : "scores 0"}
              </span>
            ) : null}
          </span>
          <ChipRow
            options={[
              { id: "air", label: "Air" },
              { id: "oxygen", label: "Oxygen" },
            ]}
            value={v.oxygen}
            onPick={(o) => put({ oxygen: o ?? null })}
          />
          <span className="text-cap text-tk-ink-3">
            {v.oxygen ? "" : "NEWS2 is incomplete without it. "}
            Triage: {t.oxygen ?? "not recorded"}
          </span>
        </div>
        <div className="rounded-card border-tk-line flex flex-col gap-1.5 border p-2.5">
          <span className="text-cap text-tk-ink-2 flex items-center justify-between gap-2 font-medium">
            Consciousness
            <Segments
              label="How consciousness is recorded"
              value={v.consc.method}
              onChange={(method) => put({ consc: { method } })}
              options={[
                { value: "acvpu", label: "ACVPU" },
                { value: "gcs", label: "GCS" },
              ]}
            />
          </span>
          {v.consc.method === "gcs" ? (
            <div className="flex flex-col gap-1">
              {(
                [
                  ["E", "Eyes", 4],
                  ["V", "Verbal", 5],
                  ["M", "Motor", 6],
                ] as const
              ).map(([k, name, max]) => (
                <span key={k} className="flex flex-wrap items-center gap-1">
                  <span className="text-cap text-tk-ink-2 w-12">{name}</span>
                  {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
                    <Chip
                      key={n}
                      selected={v.consc[k] === n}
                      onClick={() =>
                        put({
                          consc: {
                            ...v.consc,
                            [k]: v.consc[k] === n ? undefined : n,
                            acvpu: undefined,
                          },
                        })
                      }
                    >
                      {n}
                    </Chip>
                  ))}
                </span>
              ))}
              <span className="text-cap text-tk-ink-2">
                {gcs == null
                  ? "GCS: answer eyes, verbal and motor"
                  : gcs === 15
                    ? "GCS 15: ACVPU A"
                    : `GCS ${gcs}. Suggested from the GCS: ${suggestion ?? "none"}. You decide.`}
              </span>
              {gcs != null && gcs < 15 ? (
                <ChipRow
                  options={ACVPU}
                  value={v.consc.acvpu}
                  onPick={(a) => put({ consc: { ...v.consc, acvpu: a } })}
                />
              ) : null}
            </div>
          ) : (
            <ChipRow
              options={ACVPU}
              value={v.consc.acvpu}
              onPick={(a) => put({ consc: { method: "acvpu", acvpu: a } })}
            />
          )}
          <span className="text-cap text-tk-ink-3">
            {acvpu ? `NEWS2 reads ${acvpu}` : "NEWS2 is incomplete without it"}. Triage:{" "}
            {t.consciousness ?? "not recorded"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 @xl:grid-cols-3">
        <VitalCard
          label="Weight"
          unit="kg"
          value={v.weight ?? ""}
          onChange={(weight) => put({ weight })}
          error={parsed.errors.weight}
          outOfRange={off("weight")}
          kept={kept("weight")}
          onKeep={() => keep("weight")}
        />
        <VitalCard
          label="Height"
          unit="cm"
          value={v.height ?? ""}
          onChange={(height) => put({ height })}
          error={parsed.errors.height}
          outOfRange={off("height")}
          kept={kept("height")}
          onKeep={() => keep("height")}
        />
        <div className="rounded-card border-tk-line bg-tk-sunk flex flex-col justify-center gap-0.5 border p-2.5">
          <span className="text-cap text-tk-ink-2 font-medium">BMI</span>
          <span className={cx("text-title text-tk-ink font-semibold", NUM)}>
            {bmi ?? "—"}
            <span className="text-cap text-tk-ink-3 font-normal"> kg/m²</span>
          </span>
          <span className="text-cap text-tk-ink-3">Worked out from weight and height.</span>
        </div>
      </div>

      <p className="text-cap text-tk-ink-3 m-0">
        NEWS2 is scored by the triage engine. The labels are adults only (18 and over), there is no
        BP label in pregnancy, and the labels never change NEWS2. Scale 2 only on a recorded 88–92%
        target. Below GCS 15, ACVPU is yours to choose. The triage set stays as it was. Sample data;
        nothing is saved.
      </p>
    </div>
  );
}
