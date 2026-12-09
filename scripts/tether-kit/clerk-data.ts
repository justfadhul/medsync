/**
 * The clerking desk's engines, for the Tether preview. Everything clinical comes from the signed
 * files the product reads: the history catalogue (MS-EMR-CLERK-CAT-001), the examination catalogue,
 * the diagnosis catalogue (MS-EMR-DX-CAT-001) and its sign-off, the test menu, NEWS2 (lib/triage)
 * and the observation bands (CO-NEWS-01..05). Nothing here adds a word, a threshold or a dose.
 * The starting patient is the synthetic Patient Three-3 from tests/clerking/three3.ts.
 */
import type { History } from "@/lib/clerking/answers";
import type { Board, BoardRow, Likelihood } from "@/lib/clerking/impression/board";
import type { Linked } from "@/lib/clerking/linkage";
import type { Acvpu, AdultVitals } from "@/lib/triage/types";

import CAGE from "@/data/clerking/cage.v1.json";
import DX_RAW from "@/data/clerking/clerking-diagnosis-catalogue.v1.json";
import DX_SIGN from "@/data/clerking/dx-signoff.v1.json";
import PACK_TERMS from "@/data/emr/clinical-fact-concepts.v1.5.json";
import V12_TERMS from "@/data/emr/diagnosis-terms.v1.2.json";
import BASE_TERMS from "@/data/emr/diagnosis-terms.v1.json";
import TEST_MENU from "@/data/emr/test-catalogue.v1.json";
import ADD_TERMS from "@/docs/emr/clerking-v2/summary-impression/diagnosis-terms.v1.1-addendum.json";
import { emptyHistory } from "@/lib/clerking/answers";
import { compose } from "@/lib/clerking/compose";
import { EXAM_CATALOGUE } from "@/lib/clerking/exam/load";
import { emptyExam } from "@/lib/clerking/exam/payload";
import { evaluateFlags, toBadges } from "@/lib/clerking/flags";
import { dxLive, parseDxCatalogue } from "@/lib/clerking/impression/catalogue";
import { CLINICAL_VIEWER } from "@/lib/clerking/impression/facts";
import { suggestions } from "@/lib/clerking/impression/suggest";
import { linkedAnswers } from "@/lib/clerking/linkage";
import { CLERKING_CATALOGUE, CLERKING_SIGNOFF } from "@/lib/clerking/load";
import { OBS_WORD, requiredObservation } from "@/lib/clerking/plan/observations";
import { sectionStatuses } from "@/lib/clerking/status";
import { scoreNews2 } from "@/lib/triage/scoring/news2";
import {
  patientThree3,
  allergies as SAMPLE_ALLERGIES,
  header as SAMPLE_HEADER,
  medicines as SAMPLE_MEDICINES,
  patient as SAMPLE_PATIENT,
  THREE3_VITALS,
} from "@/tests/clerking/three3";

export const CAT = CLERKING_CATALOGUE;
export const CAGE_ITEMS = CAGE.items;
export const CAGE_NOTE = CAGE.note;
export const DX = parseDxCatalogue(DX_RAW);
const LIVE = dxLive({
  profiles: DX_SIGN.profiles as "all",
  rules: DX_SIGN.rules as "all",
  referenceEntries: DX_SIGN.referenceEntries as "all",
  namedScales: DX_SIGN.namedScales as "all",
  withheld: DX_SIGN.withheld,
});

/** Display names by dx id, from REF-DX-TERMS and its addenda (the catalogue holds none). */
export const DX_NAME: Readonly<Record<string, string>> = Object.fromEntries(
  [...BASE_TERMS.terms, ...ADD_TERMS.terms, ...PACK_TERMS.termsAdd, ...V12_TERMS.terms].map((t) => [
    t.id,
    t.display,
  ]),
);
export const TEST_NAME: Readonly<Record<string, string>> = Object.fromEntries(
  TEST_MENU.tests.map((t) => [t.id, t.display]),
);

/* ─── The draft ───────────────────────────────────────────────────── */

export interface VitalsDraft {
  rr: string;
  spo2: string;
  sbp: string;
  dbp: string;
  pulse: string;
  temp: string;
  oxygen: "air" | "oxygen" | null;
  acvpu: Acvpu | null;
}
export type ExamState = "not" | "normal" | "found";
export interface DxPick {
  id: string;
  likelihood: Likelihood;
  reason: string;
}
export interface Draft {
  header: { historian?: string };
  history: History;
  allergiesConfirmed: boolean;
  vitals: VitalsDraft;
  exam: Record<string, { state: ExamState; text: string }>;
  summary: string;
  summaryReviewed: boolean;
  leading: string | null;
  differential: DxPick[];
  tests: string[];
  /** Tests ordered from the plan: a sample, sent nowhere. */
  orders: Record<string, { why: string; urgent: boolean; at: string }>;
  planText: string;
  obs: string | null;
  signed: string | null;
}

const blankVitals: VitalsDraft = {
  rr: "",
  spo2: "",
  sbp: "",
  dbp: "",
  pulse: "",
  temp: "",
  oxygen: null,
  acvpu: null,
};

export const PATIENT = SAMPLE_PATIENT;
export const MEDICINES = SAMPLE_MEDICINES;
export const ALLERGIES = SAMPLE_ALLERGIES;

export function sampleDraft(): Draft {
  const v = THREE3_VITALS;
  const s = (n: number | null) => (n == null ? "" : String(n));
  return {
    header: { ...SAMPLE_HEADER },
    history: patientThree3(),
    allergiesConfirmed: false,
    vitals: {
      rr: s(v.respiratoryRate),
      spo2: s(v.spo2),
      sbp: s(v.systolicBp),
      dbp: "",
      pulse: s(v.pulse),
      temp: s(v.temperature),
      oxygen: v.oxygen,
      acvpu: v.consciousness,
    },
    exam: {},
    summary: "",
    summaryReviewed: false,
    leading: null,
    differential: [],
    tests: [],
    orders: {},
    planText: "",
    obs: null,
    signed: null,
  };
}

export function blankDraft(): Draft {
  return {
    ...sampleDraft(),
    header: {},
    history: emptyHistory(),
    vitals: { ...blankVitals },
  };
}

/* ─── What the engines say about it ───────────────────────────────── */

const num = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? null : Number(s));

export function adultVitals(v: VitalsDraft): AdultVitals {
  return {
    respiratoryRate: num(v.rr),
    spo2: num(v.spo2),
    spo2Scale: "scale1",
    oxygen: v.oxygen,
    systolicBp: num(v.sbp),
    pulse: num(v.pulse),
    consciousness: v.acvpu,
    temperature: num(v.temp),
  };
}

export const EXAM_SYSTEMS = EXAM_CATALOGUE.data.systems.map((s) => ({ id: s.id, name: s.name }));

function examText(d: Draft, news: ReturnType<typeof scoreNews2> | null): string {
  const v = d.vitals;
  const bits = [
    v.rr && `respiratory rate ${v.rr}/min`,
    v.spo2 && `SpO₂ ${v.spo2}% on ${v.oxygen === "oxygen" ? "oxygen" : "air"}`,
    v.sbp && `BP ${v.sbp}${v.dbp ? `/${v.dbp}` : ""} mmHg`,
    v.pulse && `pulse ${v.pulse}/min`,
    v.temp && `temperature ${v.temp} °C`,
  ].filter(Boolean);
  const lines: string[] = [];
  if (bits.length)
    lines.push(
      `Vital signs: ${bits.join(", ")}.${news ? ` NEWS2 ${news.total}${news.provisional ? " (incomplete)" : ""}.` : ""}`,
    );
  for (const s of EXAM_SYSTEMS) {
    const e = d.exam[s.id];
    if (!e || e.state === "not") continue;
    lines.push(
      `${s.name}: ${e.state === "normal" ? "nothing abnormal found" : e.text.trim() || "findings not yet written"}.`,
    );
  }
  return lines.join("\n");
}

function impressionText(d: Draft): string {
  const lines: string[] = [];
  if (d.leading) lines.push(`Leading: ${DX_NAME[d.leading] ?? d.leading}.`);
  if (d.differential.length)
    lines.push(
      `Differential: ${d.differential
        .map(
          (x) =>
            `${DX_NAME[x.id] ?? x.id} (${x.likelihood}${x.reason.trim() ? `: ${x.reason.trim()}` : ""})`,
        )
        .join("; ")}.`,
    );
  return lines.join("\n");
}

function planText(d: Draft): string {
  const lines: string[] = [];
  if (d.tests.length) lines.push(`Tests: ${d.tests.map((t) => TEST_NAME[t] ?? t).join(", ")}.`);
  if (d.obs) lines.push(`Observations: ${OBS_WORD[d.obs as keyof typeof OBS_WORD] ?? d.obs}.`);
  if (d.planText.trim()) lines.push(d.planText.trim());
  return lines.join("\n");
}

/** A board shaped as the suggestion engine reads it: who is already on it. */
function boardOf(d: Draft): Board {
  const row = (id: string) => ({ dx: { dxId: id } }) as unknown as BoardRow;
  return {
    leading: d.leading ? row(d.leading) : null,
    differential: d.differential.map((x) => row(x.id)),
    also: [],
    deferred: null,
    hidden: 0,
  };
}

export function derive(d: Draft) {
  const h = d.history;
  const linked: Map<string, Linked> = linkedAnswers(CAT, h.complaints);
  const av = adultVitals(d.vitals);
  const anyVital = Object.values(av).some((x) => x != null && x !== "scale1");
  const news = anyVital ? scoreNews2(av) : null;
  const sex = PATIENT.sex;
  const allergyInput = {
    status: ALLERGIES.status,
    items: ALLERGIES.items.map((a) => ({ name: a.name, reactions: a.reactions })),
  };
  const flags = toBadges(
    evaluateFlags(CAT, {
      history: h,
      linked,
      patient: { ageYears: PATIENT.ageYears, sex },
      settings: { outbreakMode: false },
      medicines: MEDICINES.map((m) => ({ name: m.name, adherence: m.adherence })),
      allergies: allergyInput,
      news2: news,
      signoff: CLERKING_SIGNOFF,
    }),
    true,
  );

  const examined = Object.values(d.exam).filter((e) => e.state !== "not").length;
  const vitalsDone = !!news && !news.provisional;
  const examTone = vitalsDone && examined ? "done" : anyVital || examined ? "partial" : "open";
  const missing = [
    ...(d.leading ? [] : ["req.impression"]),
    ...(d.planText.trim() || d.tests.length || d.obs ? [] : ["req.plan"]),
    ...(d.differential.some(
      (x) =>
        x.likelihood === "unlikely" &&
        DX.profile(x.id)?.must_not_miss &&
        x.reason.trim().split(/\s+/).filter(Boolean).length < 3,
    )
      ? ["si.mnm_reason"]
      : []),
  ];
  const status = sectionStatuses({
    cat: CAT,
    history: h,
    linked,
    sex,
    allergyConfirmedThisVisit: d.allergiesConfirmed,
    exam: examTone,
    summary: d.summaryReviewed ? "reviewed" : "not_reviewed",
    missing,
  });

  const sectionText = {
    exam: examText(d, news),
    summary: d.summary,
    impression: impressionText(d),
    plan: planText(d),
  };
  const blocks = compose({
    cat: CAT,
    header: d.header,
    history: h,
    linked,
    patient: PATIENT,
    medicines: MEDICINES,
    allergies: { ...ALLERGIES, confirmedThisVisit: d.allergiesConfirmed },
    sectionText,
    edited: {},
    audience: "clinical",
  }).map((b) => ({ key: b.key, head: b.head, text: b.text }));

  const x = {
    cat: EXAM_CATALOGUE,
    history: { cat: CAT, answers: h, linked },
    exam: emptyExam(EXAM_CATALOGUE.version),
    patient: { ageYears: PATIENT.ageYears, sex, pregnant: null },
    settings: { outbreakMode: false, encounterType: "inpatient" },
    medicines: MEDICINES.map((m) => ({ name: m.name, adherence: m.adherence })),
    vitals: {
      sbp: av.systolicBp,
      dbp: num(d.vitals.dbp),
      pulse: av.pulse,
      rr: av.respiratoryRate,
      spo2: av.spo2,
      temp: av.temperature,
      glucose: null,
      weight: null,
      height: null,
      waist: null,
    },
    news2Latest: news,
    dxRefs: { refValue: (id: string) => DX.refValue(id) },
  };
  const suggested = suggestions({
    x,
    dx: DX,
    live: LIVE,
    viewer: CLINICAL_VIEWER,
    board: boardOf(d),
  }).filter((s) => DX_NAME[s.dxId]);

  const required = news
    ? requiredObservation({
        total: news.total,
        singleThree: news.hasSingleParameterThree,
        provisional: news.provisional,
      })
    : null;

  return { linked, news, flags, status, blocks, suggested, required, examined };
}
export type Derived = ReturnType<typeof derive>;

/** Every diagnosis the picker offers: the catalogue's profiles with a name, must-not-miss marked. */
export const DX_OPTIONS = DX.profiles
  .filter((p) => DX_NAME[p.id] && !p.restricted_class)
  .map((p) => ({
    value: p.id,
    label: DX_NAME[p.id]!,
    hint: p.must_not_miss ? "Must not miss" : p.category.replace(/_/g, " "),
  }));
