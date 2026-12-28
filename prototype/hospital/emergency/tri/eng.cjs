var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// in.ts
var in_exports = {};
__export(in_exports, {
  DISCRIMINATOR_BY_CODE: () => DISCRIMINATOR_BY_CODE,
  LIFE_THREAT_DISCRIMINATORS: () => LIFE_THREAT_DISCRIMINATORS,
  TRIAGE_DISCRIMINATORS: () => TRIAGE_DISCRIMINATORS,
  runTriage: () => runTriage,
  scoreNews2: () => scoreNews2
});
module.exports = __toCommonJS(in_exports);

// ../../../../../../home/user/medsync/lib/triage/constants.ts
var NEWS2_RESP_RATE = [
  { min: null, max: 8, points: 3 },
  { min: 9, max: 11, points: 1 },
  { min: 12, max: 20, points: 0 },
  { min: 21, max: 24, points: 2 },
  { min: 25, max: null, points: 3 }
];
var NEWS2_SPO2_SCALE1 = [
  { min: null, max: 91, points: 3 },
  { min: 92, max: 93, points: 2 },
  { min: 94, max: 95, points: 1 },
  { min: 96, max: null, points: 0 }
];
var NEWS2_SPO2_SCALE2_AIR = [
  { min: null, max: 83, points: 3 },
  { min: 84, max: 85, points: 2 },
  { min: 86, max: 87, points: 1 },
  { min: 88, max: null, points: 0 }
  // 88–92 target, or ≥93 on air
];
var NEWS2_SPO2_SCALE2_OXYGEN = [
  { min: null, max: 83, points: 3 },
  { min: 84, max: 85, points: 2 },
  { min: 86, max: 87, points: 1 },
  { min: 88, max: 92, points: 0 },
  // on target on O₂
  { min: 93, max: 94, points: 1 },
  { min: 95, max: 96, points: 2 },
  { min: 97, max: null, points: 3 }
];
var NEWS2_SYSTOLIC_BP = [
  { min: null, max: 90, points: 3 },
  { min: 91, max: 100, points: 2 },
  { min: 101, max: 110, points: 1 },
  { min: 111, max: 219, points: 0 },
  { min: 220, max: null, points: 3 }
];
var NEWS2_PULSE = [
  { min: null, max: 40, points: 3 },
  { min: 41, max: 50, points: 1 },
  { min: 51, max: 90, points: 0 },
  { min: 91, max: 110, points: 1 },
  { min: 111, max: 130, points: 2 },
  { min: 131, max: null, points: 3 }
];
var NEWS2_TEMPERATURE = [
  { min: null, max: 35, points: 3 },
  { min: 35.1, max: 36, points: 1 },
  { min: 36.1, max: 38, points: 0 },
  { min: 38.1, max: 39, points: 1 },
  { min: 39.1, max: null, points: 2 }
];
var NEWS2_OXYGEN_POINTS = 2;
var NEWS2_ACVPU_POINTS = {
  A: 0,
  C: 3,
  V: 3,
  P: 3,
  U: 3
};
var NEWS2_RISK = {
  LOW_MAX: 4,
  // 0–4 low
  MEDIUM_MIN: 5,
  // 5–6 medium
  MEDIUM_MAX: 6,
  HIGH_MIN: 7
  // ≥7 high
};
var SHOCK_INDEX = {
  OCCULT_SHOCK_GT: 0.9,
  SHOCK_GTE: 1
};
var PULSE_PRESSURE_NARROW_FRACTION = 0.25;
var QSOFA = {
  RESP_RATE_GTE: 22,
  SYSTOLIC_BP_LTE: 100,
  /** Altered mentation = anything other than Alert on ACVPU (GCS<15). */
  POSITIVE_THRESHOLD: 2
};
var GLUCOSE = {
  HYPO_LT: 3,
  // <3.0 immediate
  HYPER_DKA_SCREEN_GT: 15
  // >15 + ketones/acidosis → DKA pathway
};
var ESI_V5_ADULT_DANGER = {
  PULSE_GT: 100,
  RESP_RATE_GT: 20,
  SPO2_LT: 92
};
var ESI_V5_INCOMPLETE_FLOOR_LEVEL = 3;
var ESI_V5_DANGER_FLOOR_LEVEL = 2;
var ACUITY_TIERS = [
  { level: 1, colour: "red", meaning: "Immediate life-saving intervention", targetMinutes: 0 },
  { level: 2, colour: "orange", meaning: "High risk / time-critical", targetMinutes: 10 },
  { level: 3, colour: "yellow", meaning: "Urgent, stable", targetMinutes: 60 },
  { level: 4, colour: "green", meaning: "Less urgent", targetMinutes: 120 },
  { level: 5, colour: "blue", meaning: "Non-urgent", targetMinutes: 240 }
];
function news2ToAcuity(total, hasSingleThree) {
  if (total >= NEWS2_RISK.HIGH_MIN) return 2;
  if (total >= NEWS2_RISK.MEDIUM_MIN) return 3;
  if (hasSingleThree) return 3;
  return 4;
}
var MEOWS = {
  HTN_SYS_GTE: 140,
  // ≥140 systolic → hypertension (Yellow)
  HTN_DIA_GTE: 90,
  // ≥90 diastolic → hypertension (Yellow)
  SEVERE_HTN_SYS_GTE: 160,
  // ≥160 → SEVERE emergency (Red)
  SEVERE_HTN_DIA_GTE: 110,
  // ≥110 → SEVERE emergency (Red)
  TEMP_SEPSIS_GTE: 38,
  // ≥38 → chorioamnionitis/sepsis (Red)
  SPO2_CONCERN_LT: 95,
  // <95 → reduced reserve / PE risk (Yellow)
  MSI_HAEMORRHAGE_GT: 1.7
  // MSI = HR/MAP > 1.7 → obstetric haemorrhage (Red)
};
function meowsToAcuity(reds, yellows) {
  if (reds >= 1) return 2;
  if (yellows >= 2) return 3;
  return 4;
}
var CUSHING_REFLEX = {
  // INFERRED: Part F gives no Cushing HR; reuses NEWS2_PULSE (≤50 abnormal). Triad-gated.
  BRADYCARDIA_HR_LTE: 50,
  // INFERRED: Part F says only "hypertension"; reuses the Part D obstetric def 140/90.
  HYPERTENSION_SBP_GTE: 140,
  HYPERTENSION_DBP_GTE: 90
};
var TEMP_HR_SEPSIS = {
  HYPOTHERMIA_TEMP_LTE: 36,
  // verbatim Part F "(≤36)"
  FEVER_TEMP_GTE: 38,
  // verbatim Part C/D
  TACHYCARDIA_HR_GTE: 91
  // INFERRED from NEWS2_PULSE 91–110 = +1
};
var SPO2_RR_PATTERN = {
  SPO2_NORMAL_GTE: 96,
  // verbatim Part C
  RR_HIGH_GTE: 21,
  // INFERRED from NEWS2_RESP_RATE 21–24 = +2
  WILL_FAIL_FLOOR_LEVEL: 3
  // raise-only floor: a normal SpO₂ masking high RR can't read reassuring
};

// ../../../../../../home/user/medsync/lib/triage/reference/catalog.ts
var CATALOG_META = {
  catalogVersion: "2026-05.1",
  ratifiedOn: "2026-06-01",
  ratifiedBy: "Clinical Safety Officer"
};
var PAED_SOURCE = {
  source: "CSO Vitals-Interpretation Catalog Part C (Fleming/PALS/APLS age-banded norms)",
  version: CATALOG_META.catalogVersion
};
var OBSTETRIC_SOURCE = {
  source: "CSO Vitals-Interpretation Catalog Part D (MEOWS)",
  version: CATALOG_META.catalogVersion
};
var CSO_PAED_BANDS = [
  {
    label: "Newborn (0\u20131mo)",
    minAgeYears: 0,
    maxAgeYearsExclusive: 1 / 12,
    heartRate: { min: 100, max: 180 },
    respRate: { min: 30, max: 60 },
    systolicNormal: { min: 60, max: 90 },
    hypotension: { kind: "flat", sbpLt: 60 }
  },
  {
    label: "Infant (1\u201312mo)",
    minAgeYears: 1 / 12,
    maxAgeYearsExclusive: 1,
    heartRate: { min: 100, max: 160 },
    respRate: { min: 24, max: 40 },
    systolicNormal: { min: 70, max: 100 },
    hypotension: { kind: "flat", sbpLt: 70 }
  },
  {
    label: "Toddler (1\u20132y)",
    minAgeYears: 1,
    maxAgeYearsExclusive: 3,
    heartRate: { min: 90, max: 150 },
    respRate: { min: 24, max: 40 },
    systolicNormal: { min: 80, max: 105 },
    hypotension: { kind: "formula", appliesAgeYears: [1, 10] }
  },
  {
    label: "Preschool (3\u20135y)",
    minAgeYears: 3,
    maxAgeYearsExclusive: 6,
    heartRate: { min: 80, max: 140 },
    respRate: { min: 22, max: 34 },
    systolicNormal: { min: 80, max: 110 },
    hypotension: { kind: "formula", appliesAgeYears: [1, 10] }
  },
  {
    label: "School age (6\u201312y)",
    minAgeYears: 6,
    maxAgeYearsExclusive: 13,
    heartRate: { min: 70, max: 120 },
    respRate: { min: 18, max: 30 },
    systolicNormal: { min: 85, max: 115 },
    hypotension: { kind: "formula", appliesAgeYears: [1, 10] }
  },
  {
    label: "Adolescent (13\u2013<16y)",
    minAgeYears: 13,
    maxAgeYearsExclusive: 16,
    heartRate: { min: 60, max: 100 },
    respRate: { min: 12, max: 20 },
    systolicNormal: { min: 90, max: 120 },
    hypotension: { kind: "flat", sbpLt: 90 }
  }
];
var PAED_THRESHOLDS = {
  spo2NormalGte: 96,
  spo2SignificantLt: 92,
  spo2MildLt: 96,
  // 92–95 mild/monitor
  feverGte: 38,
  /** An infant under this age + fever = red flag (sepsis until excluded). */
  infantFeverAgeMonthsLt: 3,
  hypothermiaLte: 36,
  glucoseImmediateLt: 2.6
};
var ADULT_BP_CLINICAL = {
  hypotensionSysLte: 90,
  normalSys: { min: 110, max: 120 },
  normalDia: { min: 70, max: 80 },
  elevatedSysGte: 121,
  // 121–139 elevated / high-normal
  elevatedDiaGte: 81,
  // 81–89
  htnSysGte: 140,
  // 140–179 stage 1–2 hypertension
  htnDiaGte: 90,
  // 90–109
  severeSysGte: 180,
  // ≥180 severe hypertension
  severeDiaGte: 110,
  // ≥110
  // Diastolic-specific (DBP Reference §1): NEWS2 scores systolic ONLY,
  // so diastolic is classified + red-flagged independently.
  veryLowDiaLt: 40,
  // <40 threatens coronary perfusion (coronaries fill in diastole)
  lowDiaLt: 60
  // 40–59 low (interpret with shock index / pulse pressure)
};
var MAP_PERFUSION_MIN = 65;

// ../../../../../../home/user/medsync/lib/triage/reference/index.ts
function resolvePaedBand(ageYears) {
  if (ageYears === 0) {
    return CSO_PAED_BANDS.find((b) => b.label.startsWith("Infant")) ?? null;
  }
  for (const b of CSO_PAED_BANDS) {
    if (ageYears >= b.minAgeYears && ageYears < b.maxAgeYearsExclusive) return b;
  }
  return null;
}
function paedHypotensionLimit(ageYears) {
  const band = resolvePaedBand(ageYears);
  if (!band) return null;
  if (band.hypotension.kind === "flat") return band.hypotension.sbpLt;
  const [lo, hi] = band.hypotension.appliesAgeYears;
  const clamped = Math.min(Math.max(ageYears, lo), hi);
  return 70 + 2 * clamped;
}

// ../../../../../../home/user/medsync/lib/triage/scoring/cross-vital-rules.ts
function computeCrossVitalRules(vitals, derived, flags, ruleset, ageYears) {
  const out = [];
  const hr = vitals.pulse;
  const sbp = vitals.systolicBp;
  const dbp = vitals.diastolicBp;
  const bradyBound = cushingBradyBound(ruleset, ageYears);
  const cushingsFired = bradyBound !== null && hr !== null && hr <= bradyBound && (sbp !== null && sbp >= CUSHING_REFLEX.HYPERTENSION_SBP_GTE || dbp !== null && dbp >= CUSHING_REFLEX.HYPERTENSION_DBP_GTE) && flags.irregularBreathing === true;
  out.push({
    code: "cushings_reflex",
    fired: cushingsFired,
    acuityImplication: cushingsFired ? 1 : null,
    interpretation: cushingsFired ? "Cushing's reflex (bradycardia + hypertension + irregular breathing) \u2014 raised intracranial pressure, immediate." : ""
  });
  const tachyBound = sepsisTachyBound(ruleset, ageYears);
  const tempHrFired = hr !== null && tachyBound !== null && hr >= tachyBound && vitals.temperature !== null && (vitals.temperature <= TEMP_HR_SEPSIS.HYPOTHERMIA_TEMP_LTE || vitals.temperature >= TEMP_HR_SEPSIS.FEVER_TEMP_GTE);
  out.push({
    code: "temp_hr_sepsis",
    fired: tempHrFired,
    acuityImplication: null,
    // overlay — widens an already-ticked sepsis gate only
    interpretation: tempHrFired ? vitals.temperature !== null && vitals.temperature <= TEMP_HR_SEPSIS.HYPOTHERMIA_TEMP_LTE ? "Hypothermia with tachycardia \u2014 suspect sepsis (cold sepsis carries a worse prognosis)." : "Tachycardia with fever \u2014 consider sepsis." : ""
  });
  if (derived.pulsePressureFlag === "narrow") {
    out.push({
      code: "pulse_pressure_narrow",
      fired: true,
      acuityImplication: null,
      interpretation: "Narrow pulse pressure \u2014 hypovolaemia / poor stroke volume."
    });
  } else if (derived.pulsePressureFlag === "wide") {
    out.push({
      code: "pulse_pressure_wide",
      fired: true,
      acuityImplication: null,
      interpretation: "Wide pulse pressure \u2014 consider sepsis / aortic pathology."
    });
  }
  const rrHighBound = willFailRrBound(ruleset, ageYears);
  const willFail = vitals.spo2 !== null && vitals.spo2 >= SPO2_RR_PATTERN.SPO2_NORMAL_GTE && vitals.respiratoryRate !== null && rrHighBound !== null && vitals.respiratoryRate >= rrHighBound;
  out.push({
    code: "spo2_rr_will_fail",
    fired: willFail,
    // Raise-only: a floor toward L3, applied by the engine only when the
    // current level is more reassuring than L3 (never overwrites L1/L2).
    acuityImplication: willFail ? SPO2_RR_PATTERN.WILL_FAIL_FLOOR_LEVEL : null,
    interpretation: willFail ? "Normal SpO\u2082 with a high respiratory rate \u2014 compensating to stay saturated; do not be reassured, reassess." : ""
  });
  return out.filter((r) => r.fired);
}
function cushingBradyBound(ruleset, ageYears) {
  if (ruleset !== "paediatric_pews") return CUSHING_REFLEX.BRADYCARDIA_HR_LTE;
  if (ageYears === null) return null;
  const band = resolvePaedBand(ageYears);
  return band ? band.heartRate.min : null;
}
function sepsisTachyBound(ruleset, ageYears) {
  if (ruleset !== "paediatric_pews") return TEMP_HR_SEPSIS.TACHYCARDIA_HR_GTE;
  if (ageYears === null) return null;
  const band = resolvePaedBand(ageYears);
  return band ? band.heartRate.max : null;
}
function willFailRrBound(ruleset, ageYears) {
  if (ruleset !== "paediatric_pews") return SPO2_RR_PATTERN.RR_HIGH_GTE;
  if (ageYears === null) return null;
  const band = resolvePaedBand(ageYears);
  return band ? band.respRate.max : null;
}

// ../../../../../../home/user/medsync/lib/triage/scoring/derived.ts
function computeDerivedMetrics(input) {
  const pulse = input.pulse ?? null;
  const sbp = input.systolicBp ?? null;
  const dbp = input.diastolicBp ?? null;
  const rr = input.respiratoryRate ?? null;
  const acvpu = input.consciousness ?? null;
  const glucose = input.bloodGlucose ?? null;
  let shockIndex = null;
  let shockIndexFlag = null;
  if (pulse !== null && sbp !== null && sbp > 0) {
    shockIndex = pulse / sbp;
    shockIndexFlag = shockIndex >= SHOCK_INDEX.SHOCK_GTE ? "shock" : shockIndex > SHOCK_INDEX.OCCULT_SHOCK_GT ? "occult_shock" : "normal";
  }
  let pulsePressure = null;
  let pulsePressureFlag = null;
  if (sbp !== null && dbp !== null) {
    pulsePressure = sbp - dbp;
    pulsePressureFlag = pulsePressure < sbp * PULSE_PRESSURE_NARROW_FRACTION ? "narrow" : "normal";
  }
  let meanArterialPressure = null;
  if (sbp !== null && dbp !== null) {
    meanArterialPressure = dbp + (sbp - dbp) / 3;
  }
  let modifiedShockIndex = null;
  let modifiedShockIndexFlag = null;
  if (pulse !== null && meanArterialPressure !== null && meanArterialPressure > 0) {
    modifiedShockIndex = pulse / meanArterialPressure;
    modifiedShockIndexFlag = modifiedShockIndex > MEOWS.MSI_HAEMORRHAGE_GT ? "haemorrhage" : "normal";
  }
  let qsofa = null;
  if (rr !== null || sbp !== null || acvpu !== null) {
    const respiratoryRatePoint = rr !== null && rr >= QSOFA.RESP_RATE_GTE;
    const hypotensionPoint = sbp !== null && sbp <= QSOFA.SYSTOLIC_BP_LTE;
    const alteredMentationPoint = acvpu !== null && acvpu !== "A";
    qsofa = {
      respiratoryRatePoint,
      hypotensionPoint,
      alteredMentationPoint,
      score: (respiratoryRatePoint ? 1 : 0) + (hypotensionPoint ? 1 : 0) + (alteredMentationPoint ? 1 : 0)
    };
  }
  let glucoseFlag = null;
  if (glucose !== null) {
    glucoseFlag = glucose < GLUCOSE.HYPO_LT ? "hypoglycaemia" : glucose > GLUCOSE.HYPER_DKA_SCREEN_GT ? "hyperglycaemia_dka_screen" : "normal";
  }
  return {
    shockIndex,
    shockIndexFlag,
    pulsePressure,
    pulsePressureFlag,
    meanArterialPressure,
    modifiedShockIndex,
    modifiedShockIndexFlag,
    qsofa,
    glucoseFlag
  };
}

// ../../../../../../home/user/medsync/lib/triage/scoring/esi-v5.ts
function assessEsiV5(v) {
  const missingRequired = [];
  if (v.respiratoryRate === null) missingRequired.push("respiratory_rate");
  if (v.pulse === null) missingRequired.push("pulse");
  if (v.spo2 === null) missingRequired.push("spo2");
  const incompleteVitals = missingRequired.length > 0;
  const adultDangerZone = v.adultDangerZone ?? true;
  const dangerVitals = [];
  if (adultDangerZone) {
    if (v.pulse !== null && v.pulse > ESI_V5_ADULT_DANGER.PULSE_GT) {
      dangerVitals.push(`Pulse ${v.pulse} > ${ESI_V5_ADULT_DANGER.PULSE_GT}`);
    }
    if (v.respiratoryRate !== null && v.respiratoryRate > ESI_V5_ADULT_DANGER.RESP_RATE_GT) {
      dangerVitals.push(`Resp rate ${v.respiratoryRate} > ${ESI_V5_ADULT_DANGER.RESP_RATE_GT}`);
    }
  }
  if (v.spo2 !== null && v.spo2 < ESI_V5_ADULT_DANGER.SPO2_LT) {
    dangerVitals.push(`SpO\u2082 ${v.spo2} < ${ESI_V5_ADULT_DANGER.SPO2_LT}`);
  }
  let acuityFloor = null;
  if (dangerVitals.length > 0) acuityFloor = ESI_V5_DANGER_FLOOR_LEVEL;
  else if (incompleteVitals) acuityFloor = ESI_V5_INCOMPLETE_FLOOR_LEVEL;
  return { incompleteVitals, missingRequired, dangerVitals, acuityFloor };
}

// ../../../../../../home/user/medsync/lib/triage/discriminators.ts
var TRIAGE_DISCRIMINATORS = [
  // ── Step-0 immediate life threats (→ Level 1, bypass scoring) ──────
  {
    code: "airway_compromise",
    label: "Airway compromise / stridor",
    minAcuity: 1,
    appliesTo: "all",
    source: "manual",
    lifeThreat: true
  },
  {
    code: "absent_agonal_breathing",
    label: "Absent or agonal breathing",
    minAcuity: 1,
    appliesTo: "all",
    source: "manual",
    lifeThreat: true
  },
  {
    code: "cardiac_arrest_no_pulse",
    label: "No palpable pulse / cardiac arrest",
    minAcuity: 1,
    appliesTo: "all",
    source: "manual",
    lifeThreat: true
  },
  {
    code: "unresponsive",
    label: "Unresponsive (U on ACVPU)",
    minAcuity: 1,
    appliesTo: "all",
    source: "manual",
    lifeThreat: true
  },
  {
    code: "active_seizure",
    label: "Active seizure (incl. eclampsia)",
    minAcuity: 1,
    appliesTo: "all",
    source: "manual",
    lifeThreat: true
  },
  {
    code: "exsanguinating_haemorrhage",
    label: "Exsanguinating / uncontrolled haemorrhage",
    minAcuity: 1,
    appliesTo: "all",
    source: "manual",
    lifeThreat: true
  },
  {
    code: "spo2_critical_under_90_on_o2",
    label: "SpO\u2082 < 90% despite oxygen",
    minAcuity: 1,
    appliesTo: "all",
    source: "derived",
    lifeThreat: true
  },
  {
    code: "glucose_critical_under_3",
    label: "Glucose < 3.0 mmol/L",
    minAcuity: 1,
    appliesTo: "all",
    source: "derived",
    lifeThreat: true
  },
  // ── Adult discriminators (min acuity, full flow) ──────────────────
  {
    code: "cardiac_chest_pain",
    label: "Cardiac-sounding chest pain",
    minAcuity: 2,
    appliesTo: "adult",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "focal_neuro_deficit",
    label: "Focal neuro deficit / suspected stroke",
    minAcuity: 2,
    appliesTo: "all",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "sepsis_suspicion",
    label: "Sepsis suspicion (infection source)",
    minAcuity: 2,
    appliesTo: "adult",
    source: "manual",
    lifeThreat: false,
    conditional: true
  },
  {
    code: "severe_resp_distress",
    label: "Severe respiratory distress (working hard)",
    minAcuity: 2,
    appliesTo: "all",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "shock_index_high",
    label: "Shock Index \u2265 1.0 (occult shock)",
    minAcuity: 2,
    appliesTo: "adult",
    source: "derived",
    lifeThreat: false
  },
  {
    // The "scores 0 ≠ normal" red-flag: NEWS2 adds no BP points until
    // ≥220, so severe hypertension is invisible to the score. This
    // derived flag escalates it to high-acuity (L2); a hypertensive
    // EMERGENCY (with chest pain / focal deficit / breathlessness)
    // reaches L1 via those end-organ discriminators in the worse-of.
    code: "severe_hypertension",
    label: "SBP \u2265 180 or DBP \u2265 110 (severe hypertension \u2014 NEWS2 scores 0)",
    minAcuity: 2,
    appliesTo: "adult",
    source: "derived",
    lifeThreat: false
  },
  {
    // DBP Reference §1: NEWS2 ignores diastolic entirely. A very low
    // diastolic threatens coronary perfusion (coronaries fill in
    // diastole) — invisible to the score, caught here.
    code: "low_diastolic_perfusion",
    label: "DBP < 40 (threatens coronary perfusion \u2014 NEWS2 ignores diastolic)",
    minAcuity: 2,
    appliesTo: "adult",
    source: "derived",
    lifeThreat: false
  },
  {
    // DBP Reference §2: MAP < 65 = inadequate organ perfusion. A low
    // diastolic pulls MAP down fast; the physiological score doesn't
    // compute MAP, so escalate via the red-flag layer.
    code: "map_below_65",
    label: "MAP < 65 (inadequate organ perfusion)",
    minAcuity: 2,
    appliesTo: "adult",
    source: "derived",
    lifeThreat: false
  },
  // ── Obstetric discriminators ──────────────────────────────────────
  {
    code: "obstetric_severe_htn",
    label: "SBP \u2265 160 or DBP \u2265 110 (severe pre-eclampsia)",
    minAcuity: 1,
    appliesTo: "obstetric",
    source: "derived",
    lifeThreat: false
  },
  {
    code: "obstetric_heavy_pv_bleeding",
    label: "Heavy PV bleeding",
    minAcuity: 1,
    appliesTo: "obstetric",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "obstetric_preeclampsia_triad",
    label: "Pre-eclampsia triad (headache + visual + epigastric)",
    minAcuity: 2,
    appliesTo: "obstetric",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "reduced_fetal_movements",
    label: "Reduced fetal movements",
    minAcuity: 2,
    appliesTo: "obstetric",
    source: "manual",
    lifeThreat: false
  },
  // ── Paediatric discriminators ─────────────────────────────────────
  {
    code: "paed_grunting_cyanosis_caprefill",
    label: "Grunting / cyanosis / cap refill > 3s",
    minAcuity: 2,
    appliesTo: "paediatric",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "paed_non_blanching_rash",
    label: "Non-blanching rash",
    minAcuity: 1,
    appliesTo: "paediatric",
    source: "manual",
    lifeThreat: false
  },
  {
    code: "paed_infant_fever",
    label: "Infant < 3 months, fever \u2265 38\xB0C",
    minAcuity: 2,
    appliesTo: "paediatric",
    source: "manual",
    lifeThreat: false
  },
  // ── Universal ─────────────────────────────────────────────────────
  {
    code: "severe_pain",
    label: "Severe pain (\u2265 7/10)",
    minAcuity: 3,
    appliesTo: "all",
    source: "manual",
    lifeThreat: false
  }
];
var DISCRIMINATOR_BY_CODE = new Map(
  TRIAGE_DISCRIMINATORS.map((d) => [d.code, d])
);
var LIFE_THREAT_DISCRIMINATORS = TRIAGE_DISCRIMINATORS.filter((d) => d.lifeThreat);

// ../../../../../../home/user/medsync/lib/triage/scoring/evaluate-discriminators.ts
function evaluateDiscriminators(input) {
  const population = rulesetPopulation(input.ruleset);
  const present = new Set(input.presentCodes);
  const fired = [];
  for (const d of TRIAGE_DISCRIMINATORS) {
    if (d.appliesTo !== "all" && d.appliesTo !== population) continue;
    const isFiring = d.source === "manual" ? evalManual(d.code, present, input) : evalDerived(d.code, input);
    if (isFiring) {
      fired.push({ code: d.code, label: d.label, minAcuity: d.minAcuity, source: d.source });
    }
  }
  const minAcuity = fired.length === 0 ? null : Math.min(...fired.map((f) => f.minAcuity));
  return { fired, minAcuity };
}
function rulesetPopulation(ruleset) {
  if (ruleset === "paediatric_pews") return "paediatric";
  if (ruleset === "obstetric_meows") return "obstetric";
  return "adult";
}
function evalManual(code, present, input) {
  if (!present.has(code)) return false;
  if (code === "sepsis_suspicion") {
    const qsofaHigh = (input.derived.qsofa?.score ?? 0) >= QSOFA.POSITIVE_THRESHOLD;
    const news2High = input.news2Total >= NEWS2_RISK.MEDIUM_MIN;
    return qsofaHigh || news2High || input.tempHrSepsisOverlay === true;
  }
  return true;
}
function evalDerived(code, input) {
  const { vitals, derived } = input;
  switch (code) {
    case "spo2_critical_under_90_on_o2":
      return vitals.spo2 !== null && vitals.oxygen === "oxygen" && vitals.spo2 < 90;
    case "glucose_critical_under_3":
      return derived.glucoseFlag === "hypoglycaemia";
    case "shock_index_high":
      return derived.shockIndexFlag === "shock";
    // SI ≥ 1.0
    case "obstetric_severe_htn":
      return vitals.systolicBp !== null && vitals.systolicBp >= 160 || vitals.diastolicBp !== null && vitals.diastolicBp >= 110;
    case "severe_hypertension":
      return vitals.systolicBp !== null && vitals.systolicBp >= ADULT_BP_CLINICAL.severeSysGte || vitals.diastolicBp !== null && vitals.diastolicBp >= ADULT_BP_CLINICAL.severeDiaGte;
    case "low_diastolic_perfusion":
      return vitals.diastolicBp !== null && vitals.diastolicBp < ADULT_BP_CLINICAL.veryLowDiaLt;
    case "map_below_65":
      return derived.meanArterialPressure !== null && derived.meanArterialPressure < MAP_PERFUSION_MIN;
    default:
      return false;
  }
}

// ../../../../../../home/user/medsync/lib/triage/scoring/life-threat.ts
function screenLifeThreat(vitals, flags) {
  const reasons = [];
  if (flags.airwayCompromise) reasons.push("Airway compromise / stridor");
  if (flags.absentAgonalBreathing) reasons.push("Absent or agonal breathing");
  if (flags.cardiacArrestNoPulse) reasons.push("No palpable pulse / cardiac arrest");
  if (flags.unresponsive) reasons.push("Unresponsive (U on ACVPU)");
  if (flags.activeSeizure) reasons.push("Active seizure");
  if (flags.exsanguinatingHaemorrhage) reasons.push("Exsanguinating / uncontrolled haemorrhage");
  if (vitals.consciousness === "U") reasons.push("Unresponsive (U on ACVPU)");
  if (vitals.spo2 !== null && vitals.oxygen === "oxygen" && vitals.spo2 < 90) {
    reasons.push("SpO\u2082 < 90% despite oxygen");
  }
  if (vitals.bloodGlucose !== null && vitals.bloodGlucose < GLUCOSE.HYPO_LT) {
    reasons.push("Glucose < 3.0 mmol/L");
  }
  const unique = [...new Set(reasons)];
  return { isLifeThreat: unique.length > 0, reasons: unique };
}

// ../../../../../../home/user/medsync/lib/triage/scoring/meows.ts
function scoreMeows(v) {
  const parameters = [];
  const missing = [];
  const reasons = [];
  let redCount = 0;
  let yellowCount = 0;
  if (v.systolicBp === null && v.diastolicBp === null) {
    missing.push("blood_pressure");
    parameters.push({
      parameter: "blood_pressure",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    });
  } else {
    const sys = v.systolicBp;
    const dia = v.diastolicBp;
    const severe = sys !== null && sys >= MEOWS.SEVERE_HTN_SYS_GTE || dia !== null && dia >= MEOWS.SEVERE_HTN_DIA_GTE;
    const htn = sys !== null && sys >= MEOWS.HTN_SYS_GTE || dia !== null && dia >= MEOWS.HTN_DIA_GTE;
    if (severe) {
      redCount++;
      parameters.push({
        parameter: "blood_pressure",
        present: true,
        value: sys ?? dia,
        points: 3,
        band: `BP ${sys ?? "\u2014"}/${dia ?? "\u2014"} \u2265160/110 = severe (Red)`
      });
      reasons.push(
        `Severe-range BP ${sys ?? "\u2014"}/${dia ?? "\u2014"} \u2014 pre-eclampsia/eclampsia/stroke risk.`
      );
    } else if (htn) {
      yellowCount++;
      parameters.push({
        parameter: "blood_pressure",
        present: true,
        value: sys ?? dia,
        points: 2,
        band: `BP ${sys ?? "\u2014"}/${dia ?? "\u2014"} \u2265140/90 = hypertension (Yellow)`
      });
      reasons.push(`Hypertension ${sys ?? "\u2014"}/${dia ?? "\u2014"} in pregnancy.`);
    } else {
      parameters.push({
        parameter: "blood_pressure",
        present: true,
        value: sys ?? dia,
        points: 0,
        band: "normal"
      });
    }
  }
  if (v.temperature === null) {
    missing.push("temperature");
    parameters.push({
      parameter: "temperature",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    });
  } else if (v.temperature >= MEOWS.TEMP_SEPSIS_GTE) {
    redCount++;
    parameters.push({
      parameter: "temperature",
      present: true,
      value: v.temperature,
      points: 3,
      band: `Temp ${v.temperature}\xB0C \u226538 = sepsis concern (Red)`
    });
    reasons.push(
      `Temp ${v.temperature}\xB0C \u2014 chorioamnionitis/sepsis; obstetric sepsis deteriorates fast.`
    );
  } else {
    parameters.push({
      parameter: "temperature",
      present: true,
      value: v.temperature,
      points: 0,
      band: "normal"
    });
  }
  if (v.spo2 === null) {
    missing.push("spo2");
    parameters.push({
      parameter: "spo2",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    });
  } else if (v.spo2 < ESI_V5_ADULT_DANGER.SPO2_LT) {
    redCount++;
    parameters.push({
      parameter: "spo2",
      present: true,
      value: v.spo2,
      points: 3,
      band: `SpO\u2082 ${v.spo2} <92 = significant hypoxaemia (Red)`
    });
    reasons.push(
      `SpO\u2082 ${v.spo2}% \u2014 significant hypoxaemia; consider PE (pregnancy is prothrombotic).`
    );
  } else if (v.spo2 < MEOWS.SPO2_CONCERN_LT) {
    yellowCount++;
    parameters.push({
      parameter: "spo2",
      present: true,
      value: v.spo2,
      points: 2,
      band: `SpO\u2082 ${v.spo2} <95 = reduced reserve (Yellow)`
    });
  } else {
    parameters.push({ parameter: "spo2", present: true, value: v.spo2, points: 0, band: "normal" });
  }
  if (v.modifiedShockIndexFlag === "haemorrhage") {
    redCount++;
    parameters.push({
      parameter: "modified_shock_index",
      present: true,
      value: null,
      points: 3,
      band: "MSI >1.7 = obstetric haemorrhage (Red)"
    });
    reasons.push("Modified Shock Index >1.7 \u2014 early obstetric haemorrhage; may be concealed.");
  } else if (v.modifiedShockIndexFlag === null) {
    reasons.push(
      "MSI not computable (need HR + BP) \u2014 do not be reassured by a normal BP with rising HR."
    );
  }
  const provisional = missing.length > 0;
  return {
    ruleset: "obstetric_meows",
    redCount,
    yellowCount,
    parameters,
    missing,
    provisional,
    reasons
  };
}

// ../../../../../../home/user/medsync/lib/triage/scoring/bands.ts
function scoreBand(value, bands) {
  for (const b of bands) {
    const aboveMin = b.min === null || value >= b.min;
    const belowMax = b.max === null || value <= b.max;
    if (aboveMin && belowMax) return b.points;
  }
  return null;
}

// ../../../../../../home/user/medsync/lib/triage/scoring/news2.ts
function scoreNews2(v) {
  const parameters = [];
  const missing = [];
  parameters.push(
    scoreOne("respiratory_rate", v.respiratoryRate, NEWS2_RESP_RATE, "/min", missing)
  );
  const spo2Bands = v.spo2Scale === "scale2" ? v.oxygen === "oxygen" ? NEWS2_SPO2_SCALE2_OXYGEN : NEWS2_SPO2_SCALE2_AIR : NEWS2_SPO2_SCALE1;
  parameters.push(scoreOne("spo2", v.spo2, spo2Bands, "%", missing));
  parameters.push(scoreOne("systolic_bp", v.systolicBp, NEWS2_SYSTOLIC_BP, "mmHg", missing));
  parameters.push(scoreOne("pulse", v.pulse, NEWS2_PULSE, "/min", missing));
  parameters.push(scoreOne("temperature", v.temperature, NEWS2_TEMPERATURE, "\xB0C", missing));
  parameters.push(scoreAcvpu(v.consciousness, missing));
  const onOxygen = v.oxygen === "oxygen";
  if (v.oxygen === null) missing.push("oxygen");
  parameters.push({
    parameter: "supplemental_oxygen",
    present: v.oxygen !== null,
    value: v.oxygen,
    points: onOxygen ? NEWS2_OXYGEN_POINTS : 0,
    band: onOxygen ? "on oxygen = +2" : "on air = 0"
  });
  const total = parameters.reduce((sum, p) => sum + p.points, 0);
  const hasSingleParameterThree = parameters.some(
    (p) => p.parameter !== "supplemental_oxygen" && p.points === 3
  );
  return {
    ruleset: "adult_news2",
    total,
    hasSingleParameterThree,
    parameters,
    missing,
    provisional: missing.length > 0
  };
}
function scoreOne(parameter, value, bands, unit, missing) {
  if (value === null) {
    missing.push(parameter);
    return { parameter, present: false, value: null, points: 0, band: "not recorded" };
  }
  const points = scoreBand(value, bands);
  if (points === null) {
    missing.push(parameter);
    return { parameter, present: false, value, points: 0, band: "value out of range" };
  }
  return { parameter, present: true, value, points, band: `${value}${unit} = +${points}` };
}
function scoreAcvpu(consciousness, missing) {
  if (consciousness === null) {
    missing.push("consciousness");
    return {
      parameter: "consciousness",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    };
  }
  const points = NEWS2_ACVPU_POINTS[consciousness] ?? 0;
  return {
    parameter: "consciousness",
    present: true,
    value: consciousness,
    points,
    band: consciousness === "A" ? "Alert = 0" : `${consciousness} = +${points}`
  };
}

// ../../../../../../home/user/medsync/lib/triage/scoring/paeds-scorer.ts
function scorePaediatric(v) {
  const band = resolvePaedBand(v.ageYears);
  const parameters = [];
  const missing = [];
  const reasons = [];
  if (!band) {
    return {
      ruleset: "paediatric_pews",
      acuity: 3,
      parameters: [],
      missing: [],
      provisional: true,
      reasons: ["No paediatric age band for this age \u2014 assess manually."]
    };
  }
  const sev = {};
  sev.heart_rate = rangeSeverity(
    "heart_rate",
    v.heartRate,
    band.heartRate.min,
    band.heartRate.max,
    parameters,
    missing,
    band.label
  );
  sev.respiratory_rate = rangeSeverity(
    "respiratory_rate",
    v.respiratoryRate,
    band.respRate.min,
    band.respRate.max,
    parameters,
    missing,
    band.label
  );
  const hypoLimit = paedHypotensionLimit(v.ageYears);
  if (v.systolicBp === null) {
    sev.systolic_bp = "not_recorded";
    missing.push("systolic_bp");
    parameters.push({
      parameter: "systolic_bp",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    });
  } else if (hypoLimit !== null && v.systolicBp < hypoLimit) {
    sev.systolic_bp = "severe_redline";
    parameters.push({
      parameter: "systolic_bp",
      present: true,
      value: v.systolicBp,
      points: 3,
      band: `SBP ${v.systolicBp} < ${hypoLimit} = decompensated shock`
    });
    reasons.push(
      `SBP ${v.systolicBp} below the age hypotension line (${hypoLimit}) \u2014 decompensated shock.`
    );
  } else if (v.systolicBp < band.systolicNormal.min) {
    sev.systolic_bp = "significant";
    parameters.push({
      parameter: "systolic_bp",
      present: true,
      value: v.systolicBp,
      points: 1,
      band: `SBP ${v.systolicBp} below awake-normal (${band.systolicNormal.min}\u2013${band.systolicNormal.max})`
    });
  } else {
    sev.systolic_bp = "normal";
    parameters.push({
      parameter: "systolic_bp",
      present: true,
      value: v.systolicBp,
      points: 0,
      band: "normal"
    });
  }
  if (v.spo2 === null) {
    sev.spo2 = "not_recorded";
    missing.push("spo2");
    parameters.push({
      parameter: "spo2",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    });
  } else if (v.spo2 < PAED_THRESHOLDS.spo2SignificantLt) {
    sev.spo2 = "severe_redline";
    parameters.push({
      parameter: "spo2",
      present: true,
      value: v.spo2,
      points: 3,
      band: `SpO\u2082 ${v.spo2} < 92 = significant hypoxaemia`
    });
    reasons.push(`SpO\u2082 ${v.spo2}% \u2014 significant hypoxaemia.`);
  } else if (v.spo2 < PAED_THRESHOLDS.spo2NormalGte) {
    sev.spo2 = "mild";
    parameters.push({
      parameter: "spo2",
      present: true,
      value: v.spo2,
      points: 1,
      band: `SpO\u2082 ${v.spo2}% (92\u201395, monitor)`
    });
  } else {
    sev.spo2 = "normal";
    parameters.push({ parameter: "spo2", present: true, value: v.spo2, points: 0, band: "normal" });
  }
  const ageMonths = v.ageMonths ?? (v.ageYears === 0 ? null : v.ageYears * 12);
  const isYoungInfant = ageMonths !== null && ageMonths < PAED_THRESHOLDS.infantFeverAgeMonthsLt;
  if (v.temperature === null) {
    sev.temperature = "not_recorded";
    missing.push("temperature");
    parameters.push({
      parameter: "temperature",
      present: false,
      value: null,
      points: 0,
      band: "not recorded"
    });
  } else if (v.temperature >= PAED_THRESHOLDS.feverGte && isYoungInfant) {
    sev.temperature = "severe_redline";
    parameters.push({
      parameter: "temperature",
      present: true,
      value: v.temperature,
      points: 3,
      band: `Fever ${v.temperature}\xB0C in infant <3mo = red flag`
    });
    reasons.push(`Fever ${v.temperature}\xB0C in an infant <3 months \u2014 sepsis until excluded.`);
  } else if (v.temperature >= PAED_THRESHOLDS.feverGte) {
    sev.temperature = "mild";
    parameters.push({
      parameter: "temperature",
      present: true,
      value: v.temperature,
      points: 1,
      band: `Fever ${v.temperature}\xB0C`
    });
  } else if (v.temperature <= PAED_THRESHOLDS.hypothermiaLte) {
    sev.temperature = "mild";
    parameters.push({
      parameter: "temperature",
      present: true,
      value: v.temperature,
      points: 1,
      band: `Hypothermia ${v.temperature}\xB0C`
    });
  } else {
    sev.temperature = "normal";
    parameters.push({
      parameter: "temperature",
      present: true,
      value: v.temperature,
      points: 0,
      band: "normal"
    });
  }
  if (v.bloodGlucose === null) {
    sev.glucose = "not_recorded";
  } else if (v.bloodGlucose < PAED_THRESHOLDS.glucoseImmediateLt) {
    sev.glucose = "severe_redline";
    parameters.push({
      parameter: "glucose",
      present: true,
      value: v.bloodGlucose,
      points: 3,
      band: `Glucose ${v.bloodGlucose} < 2.6 = immediate`
    });
    reasons.push(`Glucose ${v.bloodGlucose} mmol/L \u2014 paediatric hypoglycaemia, immediate.`);
  } else {
    sev.glucose = "normal";
  }
  const provisional = missing.length > 0;
  const values = Object.values(sev);
  const acuity = reduceToAcuity(sev, values, reasons, band.label);
  return { ruleset: "paediatric_pews", acuity, parameters, missing, provisional, reasons };
}
function rangeSeverity(parameter, value, min, max, parameters, missing, bandLabel) {
  if (value === null) {
    missing.push(parameter);
    parameters.push({ parameter, present: false, value: null, points: 0, band: "not recorded" });
    return "not_recorded";
  }
  if (value < min || value > max) {
    parameters.push({
      parameter,
      present: true,
      value,
      points: 2,
      band: `${value} out of ${bandLabel} range (${min}\u2013${max})`
    });
    return "significant";
  }
  parameters.push({ parameter, present: true, value, points: 0, band: `normal (${min}\u2013${max})` });
  return "normal";
}
function reduceToAcuity(sev, values, reasons, bandLabel) {
  if (sev.systolic_bp === "severe_redline" || sev.glucose === "severe_redline") return 1;
  if (values.includes("severe_redline")) return 2;
  const significantCount = values.filter((s) => s === "significant").length;
  if (significantCount >= 2) {
    reasons.push(`Multiple deranged vitals for ${bandLabel} \u2014 escalating.`);
    return 2;
  }
  if (significantCount === 1) return 3;
  const mildCount = values.filter((s) => s === "mild").length;
  if (mildCount >= 2) return 4;
  return 5;
}

// ../../../../../../home/user/medsync/lib/triage/scoring/routing.ts
var PAEDIATRIC_MAX_AGE_EXCLUSIVE = 16;
function routePopulation(context) {
  const flags = [];
  if (context.pregnancy === "pregnant" || context.pregnancy === "postpartum_6wk") {
    return { ruleset: "obstetric_meows", flags };
  }
  if (context.pregnancy === "unknown" && context.reproductiveAgeFemale) {
    flags.push("Confirm pregnancy status \u2014 routed by age pending confirmation.");
  }
  if (context.ageYears === null) {
    flags.push("Patient age not recorded \u2014 obtain to confirm the correct ruleset.");
    return { ruleset: "adult_news2", flags };
  }
  if (context.ageYears < PAEDIATRIC_MAX_AGE_EXCLUSIVE) {
    return { ruleset: "paediatric_pews", flags };
  }
  return { ruleset: "adult_news2", flags };
}

// ../../../../../../home/user/medsync/lib/triage/scoring/special-populations.ts
function specialPopulationCautions(modifiers, vitals) {
  if (!modifiers) return [];
  const out = [];
  const pulse = vitals.pulse;
  const temp = vitals.temperature;
  const pulsePoints = pulse !== null ? scoreBand(pulse, NEWS2_PULSE) : null;
  const tempPoints = temp !== null ? scoreBand(temp, NEWS2_TEMPERATURE) : null;
  if (modifiers.elderlyFrail) {
    out.push(
      "Elderly/frail: a normal temperature or heart rate does not exclude serious illness \u2014 lower reserve, escalate earlier; new confusion may be the only sign."
    );
  }
  if (modifiers.betaBlocker && pulsePoints === 0) {
    out.push(
      "On a beta-blocker: a normal heart rate may be masking compensation \u2014 do not be falsely reassured by the pulse; weigh RR, BP, and shock index."
    );
  }
  if (modifiers.athlete && pulsePoints !== null && pulsePoints > 0 && pulse !== null && pulse < 60) {
    out.push(
      "Fit athlete: resting bradycardia can be normal in a well, asymptomatic person \u2014 interpret the low heart rate with symptoms and the rest of the picture."
    );
  }
  if (modifiers.chronicAbnormalBaseline && (pulsePoints || tempPoints)) {
    out.push(
      "Chronic abnormal baseline: this reading may be normal for THIS patient \u2014 use the clinician baseline adjustment (audited; never below a fired red-flag) rather than treating a chronic value as acute."
    );
  }
  return out;
}

// ../../../../../../home/user/medsync/lib/triage/engine.ts
var DISPOSITION = {
  1: "Resus",
  2: "High-acuity",
  3: "Standard",
  4: "Standard / fast-track",
  5: "Fast-track"
};
function runTriage(input) {
  const reasoning = [];
  const flags = [];
  const derived = computeDerivedMetrics({
    pulse: input.vitals.pulse,
    systolicBp: input.vitals.systolicBp,
    diastolicBp: input.vitals.diastolicBp,
    respiratoryRate: input.vitals.respiratoryRate,
    consciousness: input.vitals.consciousness,
    bloodGlucose: input.vitals.bloodGlucose
  });
  const routing = routePopulation(input.context);
  flags.push(...routing.flags);
  const lifeThreat = screenLifeThreat(input.vitals, input.lifeThreatFlags ?? {});
  if (lifeThreat.isLifeThreat) {
    reasoning.push(`Step 0 life threat: ${lifeThreat.reasons.join("; ")} \u2192 Level 1, resus now.`);
    return finalize({
      ruleset: routing.ruleset,
      lifeThreat: true,
      lifeThreatReasons: lifeThreat.reasons,
      level: 1,
      scoreAcuity: null,
      news2: null,
      derived,
      firedDiscriminators: [],
      discriminatorAcuity: null,
      trendEscalated: false,
      baselineApplied: false,
      incompleteVitals: false,
      missingRequiredVitals: [],
      dangerVitals: [],
      esiV5Acuity: null,
      provisional: false,
      reasoning,
      flags
    });
  }
  const esi = assessEsiV5({
    respiratoryRate: input.vitals.respiratoryRate,
    pulse: input.vitals.pulse,
    spo2: input.vitals.spo2,
    // ESI adult HR/RR danger-zone (HR>100, RR>20) over-flags children —
    // gate it to adults. SpO₂<92 + the mandatory-vitals floor stay on.
    adultDangerZone: routing.ruleset === "adult_news2"
  });
  if (esi.dangerVitals.length > 0) {
    reasoning.push(`ESI v5 danger-zone vital(s): ${esi.dangerVitals.join(", ")} \u2192 minimum L2.`);
  }
  if (esi.incompleteVitals) {
    flags.push(
      `Assessment incomplete \u2014 obtain ${esi.missingRequired.join(", ")} (ESI v5 requires HR/RR/SpO\u2082).`
    );
  }
  let news2 = null;
  let scoreAcuity = null;
  let provisional = false;
  if (routing.ruleset === "adult_news2") {
    news2 = scoreNews2({
      respiratoryRate: input.vitals.respiratoryRate,
      spo2: input.vitals.spo2,
      spo2Scale: input.context.spo2Scale2Enabled ? "scale2" : "scale1",
      oxygen: input.vitals.oxygen,
      systolicBp: input.vitals.systolicBp,
      pulse: input.vitals.pulse,
      consciousness: input.vitals.consciousness,
      temperature: input.vitals.temperature
    });
    scoreAcuity = news2ToAcuity(news2.total, news2.hasSingleParameterThree);
    provisional = news2.provisional;
    reasoning.push(
      `NEWS2 ${news2.total}${news2.hasSingleParameterThree ? " (single-parameter 3)" : ""} \u2192 acuity ${scoreAcuity}.`
    );
    for (const p of news2.parameters) {
      if (p.points > 0) reasoning.push(`  ${p.parameter}: ${p.band}`);
    }
  } else if (routing.ruleset === "paediatric_pews") {
    const paeds = scorePaediatric({
      ageYears: input.context.ageYears ?? 0,
      respiratoryRate: input.vitals.respiratoryRate,
      heartRate: input.vitals.pulse,
      systolicBp: input.vitals.systolicBp,
      spo2: input.vitals.spo2,
      temperature: input.vitals.temperature,
      bloodGlucose: input.vitals.bloodGlucose
    });
    scoreAcuity = paeds.acuity;
    provisional = paeds.provisional;
    reasoning.push(`Paediatric (age-banded) \u2192 acuity ${scoreAcuity}.`);
    for (const r of paeds.reasons) reasoning.push(`  ${r}`);
    if (paeds.missing.length > 0) {
      flags.push(`Paediatric assessment incomplete \u2014 obtain ${paeds.missing.join(", ")}.`);
    }
  } else {
    const meows = scoreMeows({
      systolicBp: input.vitals.systolicBp,
      diastolicBp: input.vitals.diastolicBp,
      temperature: input.vitals.temperature,
      spo2: input.vitals.spo2,
      modifiedShockIndexFlag: derived.modifiedShockIndexFlag
    });
    scoreAcuity = meowsToAcuity(meows.redCount, meows.yellowCount);
    provisional = meows.provisional;
    reasoning.push(`MEOWS ${meows.redCount}R/${meows.yellowCount}Y \u2192 acuity ${scoreAcuity}.`);
    for (const r of meows.reasons) reasoning.push(`  ${r}`);
    if (meows.missing.length > 0) {
      flags.push(`Obstetric MEOWS provisional \u2014 obtain ${meows.missing.join(", ")}.`);
    }
  }
  if (derived.shockIndexFlag && derived.shockIndexFlag !== "normal") {
    reasoning.push(`Shock Index ${derived.shockIndex?.toFixed(2)} (${derived.shockIndexFlag}).`);
  }
  if (derived.modifiedShockIndexFlag === "haemorrhage") {
    reasoning.push(
      `Modified Shock Index ${derived.modifiedShockIndex?.toFixed(2)} (haemorrhage \u2014 concealed-bleed catch).`
    );
  }
  if (derived.qsofa && derived.qsofa.score >= 2) {
    reasoning.push(`qSOFA ${derived.qsofa.score} \u2014 sepsis overlay positive.`);
  }
  if (derived.glucoseFlag && derived.glucoseFlag !== "normal") {
    reasoning.push(`Glucose flag: ${derived.glucoseFlag}.`);
  }
  const crossVital = computeCrossVitalRules(
    input.vitals,
    derived,
    input.lifeThreatFlags ?? {},
    routing.ruleset,
    input.context.ageYears
  );
  for (const c of crossVital) {
    if (c.interpretation) reasoning.push(c.interpretation);
  }
  const cushings = crossVital.find((c) => c.code === "cushings_reflex");
  const willFail = crossVital.find((c) => c.code === "spo2_rr_will_fail");
  const tempHrSepsis = crossVital.some((c) => c.code === "temp_hr_sepsis");
  const disc = evaluateDiscriminators({
    ruleset: routing.ruleset,
    vitals: input.vitals,
    derived,
    news2Total: news2?.total ?? 0,
    presentCodes: input.presentDiscriminators ?? [],
    tempHrSepsisOverlay: tempHrSepsis
  });
  for (const f of disc.fired) {
    reasoning.push(`Discriminator: ${f.label} \u2192 minimum acuity ${f.minAcuity} (${f.source}).`);
  }
  const candidates = [];
  if (scoreAcuity !== null) candidates.push(scoreAcuity);
  if (disc.minAcuity !== null) candidates.push(disc.minAcuity);
  if (esi.acuityFloor !== null) candidates.push(esi.acuityFloor);
  if (cushings?.acuityImplication != null) candidates.push(cushings.acuityImplication);
  let level = candidates.length > 0 ? Math.min(...candidates) : 3;
  if (candidates.length === 0) {
    reasoning.push("No numeric score or red-flag \u2014 provisional Yellow pending manual assessment.");
  } else {
    reasoning.push(
      `Worse-of(score ${scoreAcuity ?? "\u2014"}, discriminator ${disc.minAcuity ?? "\u2014"}, ESI-v5 ${esi.acuityFloor ?? "\u2014"}) \u2192 ${level}.`
    );
  }
  if (willFail?.acuityImplication != null && level > willFail.acuityImplication) {
    level = willFail.acuityImplication;
    reasoning.push(`Raised to L${level}: normal SpO\u2082 with high RR cannot read reassuring.`);
  }
  const floorCandidates = [];
  if (disc.minAcuity !== null) floorCandidates.push(disc.minAcuity);
  if (esi.dangerVitals.length > 0 && esi.acuityFloor !== null)
    floorCandidates.push(esi.acuityFloor);
  if (cushings?.acuityImplication != null) floorCandidates.push(cushings.acuityImplication);
  const floor = floorCandidates.length > 0 ? Math.min(...floorCandidates) : null;
  let trendEscalated = false;
  const prior = input.adjustments?.priorLevel ?? null;
  if (prior !== null && prior < level) {
    reasoning.push(
      `Trend: prior acuity ${prior} more acute than snapshot ${level} \u2192 escalate to ${prior}.`
    );
    level = prior;
    trendEscalated = true;
  }
  for (const caution of specialPopulationCautions(input.context.modifiers, input.vitals)) {
    flags.push(caution);
  }
  let baselineApplied = false;
  const baseline = input.adjustments?.baselineAdjustment ?? null;
  if (baseline) {
    const wantsGentler = baseline.temperToLevel > level;
    const violatesFloor = floor !== null && baseline.temperToLevel > floor;
    if (wantsGentler && !violatesFloor) {
      reasoning.push(`Baseline temper to ${baseline.temperToLevel}: ${baseline.reason}.`);
      level = baseline.temperToLevel;
      baselineApplied = true;
    } else {
      reasoning.push(
        `Baseline temper to ${baseline.temperToLevel} REFUSED \u2014 ${violatesFloor ? "cannot go below a fired red-flag" : "would escalate, not temper"}.`
      );
    }
  }
  return finalize({
    ruleset: routing.ruleset,
    lifeThreat: false,
    lifeThreatReasons: [],
    level,
    scoreAcuity,
    news2,
    derived,
    firedDiscriminators: disc.fired,
    discriminatorAcuity: disc.minAcuity,
    trendEscalated,
    baselineApplied,
    incompleteVitals: esi.incompleteVitals,
    missingRequiredVitals: esi.missingRequired,
    dangerVitals: esi.dangerVitals,
    esiV5Acuity: esi.acuityFloor,
    provisional: provisional || esi.incompleteVitals,
    reasoning,
    flags
  });
}
function finalize(partial) {
  const tier = ACUITY_TIERS.find((t) => t.level === partial.level);
  return {
    ...partial,
    colour: tier.colour,
    targetMinutes: tier.targetMinutes,
    disposition: DISPOSITION[partial.level]
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  DISCRIMINATOR_BY_CODE,
  LIFE_THREAT_DISCRIMINATORS,
  TRIAGE_DISCRIMINATORS,
  runTriage,
  scoreNews2
});
