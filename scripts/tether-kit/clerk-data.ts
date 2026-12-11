/**
 * The clerking desk's engines, for the Tether preview. Everything clinical comes from the signed
 * files the product reads: the history catalogue (MS-EMR-CLERK-CAT-001), the examination catalogue,
 * the diagnosis catalogue (MS-EMR-DX-CAT-001) and its sign-off, the test menu, NEWS2 (lib/triage)
 * and the observation bands (CO-NEWS-01..05). Nothing here adds a word, a threshold or a dose.
 * The starting patient is the synthetic Patient Three-3 from tests/clerking/three3.ts.
 */
import type { Line as RxLine } from "./rx";
import type { History } from "@/lib/clerking/answers";
import type {
  Consciousness,
  ExamDraft,
  VitalsDraft as ExamVitalsDraft,
} from "@/lib/clerking/exam/payload";
import type { Association } from "@/lib/clerking/impression/associations";
import type { Board, ImpressionDraft, RecordedDx } from "@/lib/clerking/impression/board";
import type { Finding, FindingRef } from "@/lib/clerking/impression/facts";
import type { Edge, Known } from "@/lib/clerking/impression/relations";
import type { DueLabel } from "@/lib/clerking/impression/relations-catalogue";
import type { Linked } from "@/lib/clerking/linkage";
import type { PlanBasketRx, PlanDraft } from "@/lib/clerking/plan/draft";
import type { ObsRequirement } from "@/lib/clerking/plan/observations";
import type { AdmissionAnswer, PlanRecord } from "@/lib/clerking/plan/record";
import type { SummaryDraft } from "@/lib/clerking/summary/review";
import type { OrderFrequency, OrderPriority } from "@/lib/emr/orders";
import type { AdultVitals } from "@/lib/triage/types";

import CAGE from "@/data/clerking/cage.v1.json";
import DX_RAW from "@/data/clerking/clerking-diagnosis-catalogue.v1.json";
import DX_RAW_RISKS from "@/data/clerking/dx-risk-factors.v1.json";
import DX_SIGN from "@/data/clerking/dx-signoff.v1.json";
import PACK_TERMS from "@/data/emr/clinical-fact-concepts.v1.5.json";
import V12_TERMS from "@/data/emr/diagnosis-terms.v1.2.json";
import BASE_TERMS from "@/data/emr/diagnosis-terms.v1.json";
import TEST_MENU from "@/data/emr/test-catalogue.v1.json";
import ADD_TERMS from "@/docs/emr/clerking-v2/summary-impression/diagnosis-terms.v1.1-addendum.json";
import { emptyHistory } from "@/lib/clerking/answers";
import { isRestricted } from "@/lib/clerking/catalogue";
import { compose } from "@/lib/clerking/compose";
import { composeExam } from "@/lib/clerking/exam/compose";
import { pregnancyState } from "@/lib/clerking/exam/context";
import { evaluateExamFlags } from "@/lib/clerking/exam/flags";
import { EXAM_CATALOGUE, EXAM_SIGNOFF } from "@/lib/clerking/exam/load";
import { emptyExam } from "@/lib/clerking/exam/payload";
import { acvpuOf } from "@/lib/clerking/exam/scores";
import { suggestions as examSuggestions } from "@/lib/clerking/exam/suggest";
import { parseVitalsDraft } from "@/lib/clerking/exam/vitals";
import { evaluateFlags, toBadges } from "@/lib/clerking/flags";
import { asks } from "@/lib/clerking/impression/ask";
import { associationsLive, associationsOf } from "@/lib/clerking/impression/associations";
import { basisLine } from "@/lib/clerking/impression/basis";
import { buildBoard, EMPTY_IMPRESSION, onBoard, signBlocks } from "@/lib/clerking/impression/board";
import { dxLive, parseDxCatalogue } from "@/lib/clerking/impression/catalogue";
import { composeImpression } from "@/lib/clerking/impression/compose";
import { columns, matrix, unexplained } from "@/lib/clerking/impression/evidence";
import { atomRef, CLINICAL_VIEWER, recordedFindings } from "@/lib/clerking/impression/facts";
import { riskLinesOf } from "@/lib/clerking/impression/refine";
import { places, refusal } from "@/lib/clerking/impression/relations";
import { cataloguedRelation } from "@/lib/clerking/impression/relations-catalogue";
import { exposuresFrom } from "@/lib/clerking/impression/risk-line";
import { stageInputsFrom } from "@/lib/clerking/impression/stage-inputs";
import { stagesOf } from "@/lib/clerking/impression/stages";
import { suggestions } from "@/lib/clerking/impression/suggest";
import { linkedAnswers } from "@/lib/clerking/linkage";
import { CLERKING_CATALOGUE, CLERKING_SIGNOFF } from "@/lib/clerking/load";
import { checklist, planFingerprint, planStatus } from "@/lib/clerking/plan/checklist";
import { composePlanLines } from "@/lib/clerking/plan/compose";
import { basketOf } from "@/lib/clerking/plan/draft";
import { requiredObservation } from "@/lib/clerking/plan/observations";
import { problemCards, testWords } from "@/lib/clerking/plan/problems";
import { sectionStatuses } from "@/lib/clerking/status";
import { composeSummary } from "@/lib/clerking/summary/compose";
import {
  diff,
  hashString,
  reviewStatus,
  snapshotOf,
  summaryText,
} from "@/lib/clerking/summary/review";
import { chartsToOpen } from "@/lib/emr/charts/rules";
import { drugById } from "@/lib/prescribing/formulary";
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

/** Where a test is done: the laboratory, or radiology and the ECG room (the catalogue's `kind`). */
export type TestDesk = "lab" | "imaging";
export const testDesk = (id: string): TestDesk =>
  TEST_MENU.tests.find((t) => t.id === id)?.kind === "lab" ? "lab" : "imaging";
export const DESK_WORD: Record<TestDesk, string> = {
  lab: "Lab tests",
  imaging: "Radiology and ECG",
};

/* ─── The draft ───────────────────────────────────────────────────── */

/**
 * The vitals being taken now: the real desk's draft (one BP field, rhythm, scale 2, glucose with its
 * context, body size, confirmed out-of-range values), plus air or oxygen and consciousness, which
 * the desk reads from General.
 */
export interface VitalsDraft extends ExamVitalsDraft {
  oxygen: "air" | "oxygen" | null;
  consc: Consciousness;
}
export type ExamState = "not" | "normal" | "found";
/** A diagnosis on this visit: its catalogue id and where it sits (the record's rank and
 *  verification, as the real desk writes them). */
export interface DxEntry {
  id: string;
  slot: "leading" | "differential" | "also";
  /** Final rather than working (confirmed rather than provisional); never for a differential. */
  final?: boolean;
}
/** One relation as the real desk records it: `child` due_to `parent` with its label, or the two
 *  associated. `ref` names the signed catalogue entry it came from, when it came from one. */
export interface DxLink {
  id: string;
  child: string;
  parent: string;
  type: "due_to" | "associated_with";
  label: DueLabel | null;
  ref: string | null;
}
export interface Draft {
  header: { historian?: string };
  history: History;
  allergiesConfirmed: boolean;
  vitals: VitalsDraft;
  exam: Record<string, { state: ExamState; text: string }>;
  /** The structured examination (catalogue items), General first; the rest still use `exam`. */
  ex: ExamDraft;
  /** Step 08 as the real desk keeps it: mode, your words, syndrome, ticks and the review. */
  sum: SummaryDraft;
  /** The visit's diagnoses, as the real desk records them (conditions): catalogue ids by slot. */
  dx: DxEntry[];
  /** Step 09's draft as the real desk keeps it: order, likelihood, reasons, evidence, meta. */
  imp: ImpressionDraft;
  /** Links between diagnoses (the record's condition relations): the child is due to, or goes
   *  with, the parent. A parent may be a known condition (`known:<id>`). */
  rel: DxLink[];
  /** Tests in the plan, by `test.*` id: chosen on the board or on a problem's card. */
  tests: string[];
  /** The problems a test is for, once chosen on a problem; absent, every problem that lists it. */
  testFor: Record<string, string[]>;
  /** The priority chosen in the basket; routine until changed. */
  priority: Record<string, OrderPriority>;
  /** How often a routine test is done; once until changed. */
  freq: Record<string, OrderFrequency>;
  /** Tests placed from the basket: a sample, sent nowhere. */
  orders: Record<string, { priority: OrderPriority; frequency: OrderFrequency | null; at: string }>;
  /** What the patient already takes, decided at admission (by medicine name). */
  meds: Record<
    string,
    { answer: Exclude<AdmissionAnswer, "pending" | "changed">; reason?: string }
  >;
  /** Prescriptions waiting in the basket: every value typed by the clinician. */
  rx: (PlanBasketRx & { tool?: RxLine })[];
  /** Prescriptions placed from the basket: a sample, sent nowhere. */
  rxPlaced: (PlanBasketRx & { at: string; cancelled?: boolean; tool?: RxLine })[];
  /** Step 10's draft as the real desk keeps it (`content.plan`), without the basket. */
  plan: PlanDraft;
  signed: string | null;
}

const blankVitals: VitalsDraft = { oxygen: null, consc: { method: "acvpu" } };

/** Systems built on the catalogue's items: all ten now. */
export const STRUCTURED = new Set(EXAM_CATALOGUE.data.systems.map((s) => s.id));

/**
 * Air or oxygen is one fact, owned by General's Oxygen item (shared_facts): the SpO₂ switch and
 * the item write it together. Choosing the same answer keeps the modality already recorded.
 */
export function withOxygen(d: Draft, o: "air" | "oxygen" | null): Draft {
  const id = "ex.general.oxygen";
  const choice = o === "oxygen" ? "supplemental_oxygen" : o === "air" ? "room_air" : null;
  const cur = d.ex.entries[id];
  const entries = { ...d.ex.entries };
  if (!choice) delete entries[id];
  else if (cur?.choice !== choice)
    entries[id] = { state: o === "oxygen" ? "positive" : "negative", choice };
  return { ...d, vitals: { ...d.vitals, oxygen: o }, ex: { ...d.ex, entries } };
}

/** The set taken at triage (sample): read-only here, never copied into this set. */
/**
 * Who the desk is clerking. The sample fixture by default; a desk that hosts the clerking (the doctor desk's
 * clinic line) names the person with the doctor through `clerkFor` before it mounts the desk for them.
 */
export interface ClerkSubject {
  patient: { name: string; ageYears: number; sex: "male" | "female" };
  medicines: { name: string; frequency: string; adherence: string; source: string }[];
  allergies: {
    status: "listed" | "no_known_drug_allergies" | "unable_to_assess" | "not_recorded";
    confirmedThisVisit: boolean;
    items: { name: string; coded: boolean; reactions: string[] }[];
  };
  /** The set taken at triage; every part null when they came straight from the desk. */
  triage: AdultVitals;
}
export const SAMPLE_SUBJECT: ClerkSubject = {
  patient: SAMPLE_PATIENT,
  medicines: SAMPLE_MEDICINES,
  allergies: SAMPLE_ALLERGIES,
  triage: THREE3_VITALS,
};
export const NO_TRIAGE: AdultVitals = {
  respiratoryRate: null,
  spo2: null,
  spo2Scale: "scale1",
  oxygen: null,
  systolicBp: null,
  pulse: null,
  consciousness: null,
  temperature: null,
};

/* Read through live bindings by every part of the desk, so one desk serves whoever is being clerked. */
export let TRIAGE_VITALS = SAMPLE_SUBJECT.triage;
export let PATIENT = SAMPLE_SUBJECT.patient;
export let MEDICINES = SAMPLE_SUBJECT.medicines;
export let ALLERGIES = SAMPLE_SUBJECT.allergies;
export let SEX = PATIENT.sex;

/** Name who the desk clerks next. Call it before the desk mounts for them (the host remounts it by key). */
export function clerkFor(s: ClerkSubject) {
  TRIAGE_VITALS = s.triage;
  PATIENT = s.patient;
  MEDICINES = s.medicines;
  ALLERGIES = s.allergies;
  SEX = s.patient.sex;
}

export function sampleDraft(): Draft {
  return {
    header: { ...SAMPLE_HEADER },
    history: patientThree3(),
    allergiesConfirmed: false,
    vitals: { ...blankVitals },
    exam: {},
    ex: emptyExam(EXAM_CATALOGUE.version),
    sum: { mode: "composed" },
    dx: [],
    imp: { ...EMPTY_IMPRESSION, catalogueVersion: DX.version },
    rel: [],
    tests: [],
    testFor: {},
    priority: {},
    freq: {},
    orders: {},
    meds: {},
    rx: [],
    rxPlaced: [],
    plan: {},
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

/** This set through the desk's own parser: decimal comma, "118/76", range checks, HI and LO. */
export const parseNow = (v: VitalsDraft) => parseVitalsDraft(EXAM_CATALOGUE, v);

export function adultVitals(v: VitalsDraft): AdultVitals {
  const p = parseNow(v).values;
  return {
    respiratoryRate: p.rr,
    spo2: p.spo2,
    spo2Scale: v.scale2 ? "scale2" : "scale1",
    oxygen: v.oxygen,
    systolicBp: p.sbp,
    pulse: p.pulse,
    consciousness: acvpuOf(v.consc),
    temperature: p.temp,
  };
}

export const EXAM_SYSTEMS = EXAM_CATALOGUE.data.systems.map((s) => ({ id: s.id, name: s.name }));

function examText(
  d: Draft,
  news: ReturnType<typeof scoreNews2> | null,
  blocks: readonly { id: string; text: string }[],
): string {
  const v = d.vitals;
  const p = parseNow(v).values;
  const kept = (k: string) => (v.confirmed?.includes(k) ? " (confirmed)" : "");
  const bits = [
    p.rr != null && `respiratory rate ${p.rr}/min${kept("rr")}`,
    p.spo2 != null &&
      `SpO₂ ${p.spo2}% on ${v.oxygen === "oxygen" ? "oxygen" : "air"}${v.scale2 ? " (scale 2)" : ""}`,
    p.sbp != null && `BP ${p.sbp}/${p.dbp} mmHg`,
    p.pulse != null &&
      `pulse ${p.pulse}/min${v.rhythm && v.rhythm !== "regular" ? ", irregular" : ""}`,
    p.temp != null && `temperature ${p.temp} °C`,
    p.glucoseReads
      ? `glucose meter reads ${p.glucoseReads}`
      : p.glucose != null &&
        `glucose ${p.glucose} mmol/L${p.glucoseContext ? ` (${p.glucoseContext.replaceAll("_", " ")})` : ""}`,
  ].filter(Boolean);
  const lines: string[] = [];
  if (bits.length)
    lines.push(
      `Vital signs: ${bits.join(", ")}.${news ? ` NEWS2 ${news.total}${news.provisional ? " (incomplete)" : ""}.` : ""}`,
    );
  for (const s of EXAM_SYSTEMS) {
    if (STRUCTURED.has(s.id)) {
      const b = blocks.find((x) => x.id === s.id);
      if (b) lines.push(b.text);
      continue;
    }
    const e = d.exam[s.id];
    if (!e || e.state === "not") continue;
    lines.push(
      `${s.name}: ${e.state === "normal" ? "nothing abnormal found" : e.text.trim() || "findings not yet written"}.`,
    );
  }
  const ne = blocks.find((x) => x.id === "not_examined");
  if (ne) lines.push(ne.text);
  return lines.join("\n");
}

/**
 * Step 10 as the real desk derives it (components/clerking/plan/model.ts): the problem cards from
 * the board, the basket and the record read back, the checklist, the status and the note lines.
 * The prototype keeps tests by id; here they become basket lines and placed orders.
 */
export function planOf(
  d: Draft,
  board: Board,
  required: ObsRequirement | null,
  news2: number | null,
) {
  const cards = problemCards(board, {
    names: TEST_NAME,
    uuids: Object.fromEntries(Object.keys(TEST_NAME).map((k) => [k, k])),
  });
  const reasons = (t: string) => {
    const own = d.testFor[t];
    return cards
      .filter((c) => (own?.length ? own.includes(c.logicalId) : c.tests.some((x) => x.key === t)))
      .map((c) => c.versionId);
  };
  const name = (t: string) => TEST_NAME[t] ?? testWords(t);
  const draft: PlanDraft = {
    ...d.plan,
    basket: {
      orders: d.tests
        .filter((t) => !d.orders[t])
        .map((t) => {
          const priority = d.priority[t] ?? "routine";
          return {
            clientKey: `basket:${t}`,
            testId: t,
            testKey: t,
            display: name(t),
            priority,
            frequency: priority === "routine" ? (d.freq[t] ?? "once") : null,
            reasonConditionIds: reasons(t),
          };
        }),
      prescriptions: d.rx,
    },
  };
  const record: PlanRecord = {
    orders: Object.entries(d.orders).map(([t, o]) => ({
      id: t,
      display: name(t),
      testKey: t,
      testId: t,
      priority: o.priority,
      frequency: o.frequency,
      reasonConditionIds: reasons(t),
      at: o.at,
      statusText: "Sample: sent nowhere",
      open: true,
    })),
    prescriptions: d.rxPlaced.map((r) => ({
      id: r.clientKey,
      drugId: r.drugId,
      drugName: r.drugName,
      display: r.display,
      conditionId: r.conditionId,
      kind: r.kind,
      state: r.cancelled ? "cancelled" : "active",
      awaitingCosign: false,
      cosignWithheld: false,
      answered: r.tool?.reasons ? [r.tool.reasons] : [],
      edits: [],
      at: r.at,
    })),
    medicines: MEDICINES.map((m) => ({
      id: m.name,
      display: m.name,
      answer: d.meds[m.name]?.answer ?? "pending",
      reason: d.meds[m.name]?.reason?.trim() || undefined,
    })),
    charts: [],
  };
  const items = checklist({ plan: draft, cards, record, obsRequired: required });
  const willOpen = chartsToOpen({
    observationFrequency: draft.observations?.frequency ?? null,
    problems: cards.map((c) => ({ profileId: c.profileId, label: c.display })),
    items: [
      ...[...basketOf(draft).orders, ...record.orders].map((o) => ({
        type: "order" as const,
        id: "clientKey" in o ? o.clientKey : o.id,
        testKey: o.testKey ?? "",
        frequency: o.frequency,
        label: o.display,
      })),
      ...[...d.rx, ...d.rxPlaced.filter((r) => !r.cancelled)].map((r) => ({
        type: "prescription" as const,
        id: r.clientKey,
        drugId: r.drugId,
        classId: drugById(r.drugId)?.class ?? "",
        kind: r.kind,
        label: r.display,
      })),
    ],
    news2AtClerking: null,
  });
  return {
    draft,
    cards,
    record,
    reasons,
    checklist: items,
    status: planStatus(draft, items, record),
    fingerprint: planFingerprint(draft, record),
    lines: composePlanLines({
      plan: draft,
      cards,
      record,
      obsRequired: required,
      news2Total: news2,
    }),
    willOpen,
  };
}

/** The visit's diagnoses as condition rows (the real desk reads them from the record). */
function recordedOf(d: Draft): RecordedDx[] {
  return d.dx.map((e) => ({
    logicalId: e.id,
    versionId: e.id,
    termId: e.id,
    dxId: e.id,
    display: DX_NAME[e.id] ?? e.id,
    code: null,
    typed: false,
    rank: e.slot === "leading" ? "primary" : "secondary",
    verification:
      e.slot === "differential" ? "differential" : e.final ? "confirmed" : "provisional",
    restrictedClass: null,
    restricted: false,
    onProblemList: false,
    cosignPending: false,
    addedHere: true,
  }));
}

const EXPOSURES = (
  DX_RAW_RISKS as unknown as { exposures_from_social_history: { id: string; display: string }[] }
).exposures_from_social_history;

/**
 * The conditions answered yes in the past history, as the board's background (the real desk reads
 * the problem list). One carries a catalogue id only when the catalogue has a diagnosis of exactly
 * that id (hypertension is dx.hypertension); restricted ones stay off the board.
 */
function knownOf(d: Draft): Known[] {
  const conds = CAT.data.past_history.conditions as {
    id: string;
    label: string;
    sensitivity?: string;
  }[];
  return conds
    .filter(
      (c) => d.history.past.conditions[c.id]?.answer === "yes" && !isRestricted(c.sensitivity),
    )
    .map((c) => ({
      id: `known:${c.id}`,
      logicalId: `known:${c.id}`,
      termId: DX_NAME[`dx.${c.id}`] ? `dx.${c.id}` : null,
      display: c.label,
      code: null,
      restricted: false,
      since: "",
    }));
}

/**
 * Step 09 as the real desk derives it (components/clerking/impression/model.ts): the board, the
 * evidence columns, what is not yet explained, the suggestions, the questions, the basis lines,
 * what blocks signing and the composed impression for the note.
 */
function impressionOf(d: Draft, x: Parameters<typeof columns>[0]["x"]) {
  const board = buildBoard({
    diagnoses: recordedOf(d),
    draft: d.imp,
    dx: DX,
    live: LIVE,
    viewer: CLINICAL_VIEWER,
    deferred: null,
  });
  const ev = { x, board, draft: d.imp, live: LIVE, viewer: CLINICAL_VIEWER };
  const cols = columns(ev);
  const findings = new Map<string, Finding>(recordedFindings(x).map((f) => [f.ref, f]));
  const notExplained = unexplained(ev);
  const allAsks = asks({ x, dx: DX, board, viewer: CLINICAL_VIEWER });
  /* A test the hospital's menu does not name: its catalogue id in words, short ids as initials. */
  const testName = (id: string) => {
    if (TEST_NAME[id]) return TEST_NAME[id];
    const words = id.replace(/^test\./, "").replace(/_/g, " ");
    return words.length <= 4 ? words.toUpperCase() : words.charAt(0).toUpperCase() + words.slice(1);
  };
  const onIds = new Set(d.dx.map((e) => e.id));

  /* The board's relations (dx-relations, ADR 0220), read by the real engines. */
  const known = knownOf(d);
  const linkable = new Set([
    ...onBoard({ ...board, differential: [] }).map((r) => r.dx.logicalId),
    ...known.map((k) => k.logicalId),
  ]);
  const edges: Edge[] = d.rel
    .filter((l) => linkable.has(l.child) && linkable.has(l.parent))
    .map((l, n) => ({
      id: l.id,
      logicalId: l.id,
      conditionId: l.child,
      relatedConditionId: l.parent,
      relationType: l.type,
      label: l.label,
      position: n + 1,
      qualifiers: [],
      restricted: false,
      origin: l.ref ?? undefined,
    }));
  const pl = places(board, edges, known);
  const knownDx = (k: Known) => k.termId;
  const cards = [...pl.cardOf.values()];
  const stages = stagesOf(
    cards.map((c) => c.row),
    stageInputsFrom(x),
  );
  const exposures = exposuresFrom(x.history.answers.social);
  const risk = riskLinesOf({
    pl,
    edges,
    known,
    knownDx,
    exposures,
    classOf: (id) => DX.profile(id)?.restricted_class ?? null,
    canSee: () => true,
  });
  const names = Object.fromEntries(
    Object.entries(DX_NAME).map(([id, display]) => [id, { display }]),
  );
  const nameOf = (id: string) =>
    pl.cardOf.get(id)?.row.dx.display ?? known.find((k) => k.logicalId === id)?.display ?? id;
  const drop = { places: pl, board, edges, known, knownDx };
  // In the note, only the known conditions a relation names: the rest are in the past history.
  const namedKnown = known.filter((k) =>
    edges.some((e) => e.conditionId === k.logicalId || e.relatedConditionId === k.logicalId),
  );
  return {
    board,
    cols,
    col: (id: string) => cols.find((c) => c.row.dx.logicalId === id),
    findings,
    unexplained: notExplained,
    matrix: (all: boolean) => matrix(ev, all, cols),
    suggestions: suggestions({ x, dx: DX, live: LIVE, viewer: CLINICAL_VIEWER, board }).filter(
      (sg) => DX_NAME[sg.dxId] && !onIds.has(sg.dxId),
    ),
    asks: allAsks,
    asksFor: (id: string) => asks({ x, dx: DX, board, viewer: CLINICAL_VIEWER, only: id }),
    basis: (row: (typeof board.differential)[number]) =>
      basisLine({
        row,
        column: cols.find((c) => c.row.dx.logicalId === row.dx.logicalId),
        draft: d.imp,
        findings,
        asks: allAsks,
        tests: { name: testName, inPlan: new Set(d.tests) },
      }),
    testName,
    blocks: signBlocks(board),
    /* The diagnosis board */
    patient: { ...x.patient, pregnancy: pregnancyState(x) },
    known,
    edges,
    places: pl,
    stages,
    risk,
    exposures: EXPOSURES.filter((e) => exposures.has(e.id)),
    nameOf,
    /** What the signed catalogues link under a diagnosis: complications, effects, what goes with it. */
    assoc: (id: string): Association[] => {
      const row = pl.cardOf.get(id)?.row;
      if (!row || !associationsLive()) return [];
      return associationsOf(
        { dxId: row.dx.dxId, logicalId: id },
        { x, dx: { cat: DX, names }, live: LIVE, viewer: CLINICAL_VIEWER, board, relations: edges },
      ).filter((a) => DX_NAME[a.dxId]);
    },
    /** Why `child` cannot be linked under `parent`, in the engine's words; null when it can. */
    refusal: (child: string, parent: string) => refusal(drop, child, parent, nameOf),
    /** The relation a signed catalogue lists for the pair, if any (the default in "Relate to"). */
    catalogued: (child: string, parent: string) => {
      const c = pl.cardOf.get(child)?.row.dx.dxId;
      const p =
        pl.cardOf.get(parent)?.row.dx.dxId ?? known.find((k) => k.logicalId === parent)?.termId;
      return c && p ? cataloguedRelation(c, p) : null;
    },
    text: composeImpression({
      board,
      draft: d.imp,
      findings,
      unexplained: notExplained,
      audience: "clinical",
      relations: edges,
      background: namedKnown,
      stages,
      risk,
    }),
  };
}
export type ImpDerived = ReturnType<typeof impressionOf>;

export function derive(d: Draft) {
  const h = d.history;
  const linked: Map<string, Linked> = linkedAnswers(CAT, h.complaints);
  const nowAv = adultVitals(d.vitals);
  const pv = parseNow(d.vitals).values;
  const anyNow = Object.values(nowAv).some((x) => x != null && x !== "scale1" && x !== "scale2");
  /** NEWS2 from this set once any of it is taken; until then the triage set's, said as such. */
  const newsFrom: "now" | "triage" = anyNow ? "now" : "triage";
  const av = anyNow ? nowAv : TRIAGE_VITALS;
  const news = scoreNews2(av);
  const triageNews = scoreNews2(TRIAGE_VITALS);
  const sex = PATIENT.sex;
  const x0 = {
    cat: EXAM_CATALOGUE,
    history: { cat: CAT, answers: h, linked },
    // Consciousness is one fact: the vital signs' ACVPU or GCS is General's block (shared_facts).
    exam: { ...d.ex, blocks: { ...d.ex.blocks, consciousness: d.vitals.consc } },
    patient: { ageYears: PATIENT.ageYears, sex, pregnant: null },
    settings: { outbreakMode: false, encounterType: "inpatient" },
    medicines: MEDICINES.map((m) => ({ name: m.name, adherence: m.adherence })),
    vitals: {
      sbp: av.systolicBp,
      dbp: anyNow ? pv.dbp : null,
      pulse: av.pulse,
      rr: av.respiratoryRate,
      spo2: av.spo2,
      temp: av.temperature,
      glucose: pv.glucose,
      glucoseReads: pv.glucoseReads,
      glucoseContext: pv.glucoseContext,
      weight: pv.weight,
      height: pv.height,
      waist: pv.waist,
    },
    news2Latest: news,
    dxRefs: { refValue: (id: string) => DX.refValue(id) },
  };
  const examF = evaluateExamFlags(x0, EXAM_SIGNOFF);
  const x = { ...x0, results: examF.results };
  const examBlocks = composeExam({ x, results: examF.results, saved: null, audience: "clinician" });
  const allergyInput = {
    status: ALLERGIES.status,
    items: ALLERGIES.items.map((a) => ({ name: a.name, reactions: a.reactions })),
  };
  const flags = toBadges(
    [
      ...evaluateFlags(CAT, {
        history: h,
        linked,
        patient: { ageYears: PATIENT.ageYears, sex },
        settings: { outbreakMode: false },
        medicines: MEDICINES.map((m) => ({ name: m.name, adherence: m.adherence })),
        allergies: allergyInput,
        news2: news,
        signoff: CLERKING_SIGNOFF,
      }),
      ...examF.flags,
    ],
    true,
  );

  const recordedIn = (sys: string) =>
    !!d.ex.systems?.[sys]?.notExamined ||
    EXAM_CATALOGUE.itemsOf(sys).some((it) => it.id in d.ex.entries) ||
    (sys === "cardiovascular" && !!d.ex.blocks.pulses) ||
    (sys === "nervous" && !!(d.ex.blocks.power || d.ex.blocks.reflexes || d.ex.blocks.amts));
  const examined = EXAM_SYSTEMS.filter((s) =>
    STRUCTURED.has(s.id) ? recordedIn(s.id) : d.exam[s.id] && d.exam[s.id]!.state !== "not",
  ).length;
  const vitalsDone = anyNow && !news.provisional;
  const examTone = vitalsDone && examined ? "done" : anyNow || examined ? "partial" : "open";
  const imp = impressionOf(d, x);
  const si = summaryOf(d, x, imp);
  const required = news
    ? requiredObservation({
        total: news.total,
        singleThree: news.hasSingleParameterThree,
        provisional: news.provisional,
      })
    : null;
  const plan = planOf(d, imp.board, required, news?.total ?? null);
  const missing = [
    ...(imp.board.leading ? [] : ["req.impression"]),
    ...(plan.status.kind === "done" ? [] : ["req.plan"]),
    ...(imp.blocks.length ? ["si.mnm_reason"] : []),
  ];
  const status = sectionStatuses({
    cat: CAT,
    history: h,
    linked,
    sex,
    allergyConfirmedThisVisit: d.allergiesConfirmed,
    exam: examTone,
    summary: si.review,
    missing,
  });

  const sectionText = {
    exam: examText(d, news, examBlocks),
    summary: summaryText(si.view, d.sum),
    impression: imp.text,
    plan: plan.lines.join("\n"),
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

  const suggested = imp.suggestions;

  return {
    plan,
    /** What the prescribing checks read from this visit's vital signs, when recorded. */
    body: { weight: pv.weight, glucose: pv.glucose },
    linked,
    news,
    newsFrom,
    triageNews,
    flags,
    status,
    blocks,
    suggested,
    required,
    examined,
    si,
    imp,
    exam: {
      x,
      results: examF.results,
      flags: examF.flags,
      blocks: examBlocks,
      suggestions: examSuggestions(x),
    },
  };
}
export type Derived = ReturnType<typeof derive>;

/**
 * Step 08 as the real desk derives it (components/clerking/si-model.ts): what the board names and
 * marks from signed profiles, the composed summary, its review state and what changed, and the
 * questions the differential still needs.
 */
const ASK_PREFIX: Record<string, string> = {
  symptom: "sym",
  past_condition: "pmh",
  family_condition: "fh",
  medicine: "med",
  social: "soc",
  exam_item: "ex",
  vital: "vs",
  classifier: "cl",
  panel: "pn",
  past_detail: "pmh",
};
function summaryOf(d: Draft, x: Parameters<typeof composeSummary>[0]["x"], imp: ImpDerived) {
  const named = new Set<FindingRef>();
  const marked = new Set<FindingRef>();
  for (const col of imp.cols) {
    for (const r of col.suggested.keys()) marked.add(r);
    for (const e of [
      ...(col.row.profile?.suggest_for ?? []),
      ...(col.row.profile?.suggest_against ?? []),
    ]) {
      const r = atomRef(e.atom);
      if (r) named.add(r);
    }
    for (const t of col.row.profile?.ask ?? [])
      named.add(
        t.kind === "red_flag"
          ? `sym:${t.symptom}#${t.red_flag}`
          : `${ASK_PREFIX[t.kind]}:${t.kind === "past_detail" ? t.id.replace(".", "#") : t.id}`,
      );
  }
  const view = composeSummary({
    x,
    allergies: { ...ALLERGIES, confirmedThisVisit: d.allergiesConfirmed },
    syndrome: d.sum.syndrome ?? "",
    include: d.sum.include ?? {},
    named,
    marked,
    audience: "clinical",
    viewer: CLINICAL_VIEWER,
  });
  const snapshot = snapshotOf(view, d.sum);
  const review = reviewStatus(d.sum, snapshot);
  return {
    view,
    snapshot,
    review,
    changes: review === "changed" && d.sum.review ? diff(d.sum.review.snapshot, snapshot) : [],
    composedMoved:
      d.sum.mode === "words" && !!d.sum.wordsBase && d.sum.wordsBase !== hashString(view.text),
    asks: imp.asks,
  };
}
export type SiDerived = ReturnType<typeof summaryOf>;

/** "Show all": the same diagnoses by the signed catalogue's groups, in its order. */
export const DX_GROUPS = Object.entries(DX.data.categories)
  .map(([id, label]) => ({
    id,
    label: label.split(" (")[0]!,
    list: DX.profiles
      .filter((p) => p.category === id && DX_NAME[p.id] && !p.restricted_class)
      .map((p) => ({ id: p.id, label: DX_NAME[p.id]!, hint: label, mnm: p.must_not_miss }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  }))
  .filter((g) => g.list.length);

/** Every diagnosis the picker offers: the catalogue's profiles with a name, must-not-miss marked. */
export const DX_OPTIONS = DX.profiles
  .filter((p) => DX_NAME[p.id] && !p.restricted_class)
  .map((p) => ({
    value: p.id,
    label: DX_NAME[p.id]!,
    hint: p.must_not_miss ? "Must not miss" : p.category.replace(/_/g, " "),
  }));
