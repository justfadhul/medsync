/* Tether Hospital: the shared record. One append-only log of events, and views worked out from it.
   Load order on every page: core/record.js, core/cast.js, core/desks.js, core/kit.js.
   Desks only use the global TH. They never read or write storage themselves. See contract.md.
   Everything here is invented prototype data. Not for patient care. */
(function (g) {
"use strict";
const VERSION = "1.0.0";                 // the contract version this file implements
const KEY = "th.log.v1", ME = "th.me.v1";
const START = "2026-12-15T10:30:00";     // the demo clock at the start of the day
const IDLE = 30 * 60000;                 // the clock pauses half an hour after the last thing recorded

/* ── small helpers ───────────────────────────────────────────────── */
const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const ms = at => Date.parse(String(at).length === 10 ? at + "T00:00:00Z" : String(at).length === 16 ? at + ":00Z" : at + "Z");
const iso = n => new Date(n).toISOString().slice(0, 19);
const plus = (at, min) => iso(ms(at) + min * 60000);
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const time = at => at && String(at).length > 10 ? String(at).slice(11, 16) : "";
const day = at => { if (!at) return ""; const d = new Date(ms(at)); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const when = at => !at ? "" : String(at).slice(0, 10) === now().slice(0, 10) ? time(at) : `${day(at)}${time(at) ? " " + time(at) : ""}`;
const ago = at => { const m = Math.round((ms(now()) - ms(at)) / 60000), a = Math.abs(m), t = a < 1 ? "just now" : a < 60 ? `${a} min` : a < 1440 ? `${Math.floor(a / 60)} h${a % 60 && a < 600 ? ` ${a % 60} min` : ""}` : `${Math.round(a / 1440)} day${Math.round(a / 1440) === 1 ? "" : "s"}`; return a < 1 ? t : m > 0 ? `${t} ago` : `in ${t}`; };
const low = s => String(s ?? "").toLowerCase();
const list = x => Array.isArray(x) ? x : x === undefined || x === null || x === "" ? [] : [x];
const TAB = Math.random().toString(36).slice(2, 6).padEnd(4, "0");
let ctr = 0;
const uid = pre => `${pre}-${TAB}${(++ctr).toString(36)}${Date.now().toString(36).slice(-4)}`;
class THError extends Error { constructor(m) { super(m); this.name = "THError"; } }

/* ── NEWS2, Royal College of Physicians 2017. Draft, not CSO-signed. ──
   Not for anyone under 16 or pregnant: then there is no score, and the reason is given. */
const NEWS_SRC = "NEWS2, Royal College of Physicians 2017";
const newsPart = {
  rr: v => v <= 8 ? 3 : v <= 11 ? 1 : v <= 20 ? 0 : v <= 24 ? 2 : 3,
  spo2: (v, o) => !o.scale2 ? (v <= 91 ? 3 : v <= 93 ? 2 : v <= 95 ? 1 : 0) : v <= 83 ? 3 : v <= 85 ? 2 : v <= 87 ? 1 : v <= 92 || !o.o2 ? 0 : v <= 94 ? 1 : v <= 96 ? 2 : 3,
  o2: v => v ? 2 : 0,
  sbp: v => v <= 90 ? 3 : v <= 100 ? 2 : v <= 110 ? 1 : v <= 219 ? 0 : 3,
  hr: v => v <= 40 ? 3 : v <= 50 ? 1 : v <= 90 ? 0 : v <= 110 ? 1 : v <= 130 ? 2 : 3,
  avpu: v => v === "Alert" ? 0 : 3,
  temp: v => v <= 35 ? 3 : v <= 36 ? 1 : v <= 38 ? 0 : v <= 39 ? 1 : 2
};
const NEWS_WORD = { rr: "Breathing rate", spo2: "SpO₂", o2: "Oxygen", sbp: "Systolic BP", hr: "Pulse", avpu: "Alertness", temp: "Temperature" };
function news2(o, who) {
  who = who || {};
  if (who.age !== null && who.age !== undefined && who.age < 16) return { score: null, why: "NEWS2 is not used under 16 years", src: NEWS_SRC };
  if (who.pregnant) return { score: null, why: "NEWS2 is not used in pregnancy", src: NEWS_SRC };
  const parts = {}, miss = [];
  for (const k in newsPart) { const v = o[k]; if (k === "o2") { if (typeof v === "boolean") parts.o2 = newsPart.o2(v); else miss.push(k); } else if (v === undefined || v === null || v === "" || (k !== "avpu" && !isFinite(+v))) miss.push(k); else parts[k] = newsPart[k](k === "avpu" ? v : +v, o); }
  if (miss.length) return { score: null, parts, missing: miss, why: "Not scored: " + miss.map(k => NEWS_WORD[k].toLowerCase()).join(", ") + " missing", src: NEWS_SRC };
  const score = Object.values(parts).reduce((a, b) => a + b, 0), three = Object.keys(parts).filter(k => parts[k] === 3);
  const band = score >= 7 ? "High" : score >= 5 ? "Medium" : three.length ? "Low–medium" : "Low";
  return { score, band, parts, three: three.map(k => NEWS_WORD[k]), src: NEWS_SRC };
}

/* ── allergy families: which medicines belong to which class (a drug-name fact, not a dose). Draft, not CSO-signed. */
const FAMILY = {
  penicillin: ["penicillin", "amoxicillin", "ampicillin", "cloxacillin", "flucloxacillin", "benzylpenicillin", "benzathine", "phenoxymethylpenicillin", "piperacillin", "co-amoxiclav", "ampiclox"],
  sulfonamide: ["sulfa", "sulpha", "sulfonamide", "co-trimoxazole", "cotrimoxazole", "sulfamethoxazole", "sulfadoxine", "sulfadiazine", "septrin"],
  nsaid: ["nsaid", "ibuprofen", "diclofenac", "aspirin", "naproxen", "indometacin", "meloxicam", "ketorolac"]
};
function clash(P, medicine) {
  const m = low(medicine); if (!P || !m) return null;
  for (const a of P.allergy.list) {
    const s = low(a.substance); if (!s) continue;
    if (m.includes(s) || s.split(/[^a-z-]+/).some(w => w.length > 4 && m.includes(w))) return { substance: a.substance, reaction: a.reaction || "", why: "same medicine" };
    for (const f in FAMILY) if (FAMILY[f].some(w => s.includes(w)) && FAMILY[f].some(w => m.includes(w))) return { substance: a.substance, reaction: a.reaction || "", why: `both are in the ${f === "nsaid" ? "NSAID" : f} family` };
  }
  return null;
}

/* ── the state the views read, always rebuilt from the log ────────── */
const COLS = ["patients", "visits", "stays", "beds", "wards", "units", "clinics", "staff", "rota", "items", "bookings", "requests", "results", "rx", "doses", "obs", "fluids", "notes", "problems", "calls", "consults", "cases", "pregnancies", "births", "vaccines", "charges", "payments", "referrals", "messages", "readings", "refills", "tasks", "charts", "handovers", "incidents", "stock", "blood", "tills"];
const blank = () => { const S = { hospital: {}, features: {}, alias: {}, saved: {}, refused: {}, pt: {}, hno: {}, nextNo: 9001, nextTemp: 160 }; COLS.forEach(c => S[c] = {}); return S; };
let S = blank();

/* payload field → the collection it must exist in */
const ENT = { visitId: "visits", stayId: "stays", requestId: "requests", resultId: "results", rxId: "rx", doseId: "doses", obsId: "obs", callId: "calls", consultId: "consults", caseId: "cases", bookingId: "bookings", pregnancyId: "pregnancies", birthId: "births", chargeId: "charges", paymentId: "payments", wardId: "wards", toWardId: "wards", bedId: "beds", clinicId: "clinics", unitId: "units", toUnitId: "units", fromUnitId: "units", itemId: "items", noteId: "notes", taskId: "tasks", chartId: "charts", refillId: "refills", referralId: "referrals", handoverId: "handovers", incidentId: "incidents", stockId: "stock", bloodId: "blood", patientId: "patients", motherId: "patients", fromId: "patients", intoId: "patients", staffId: "staff", respondTo: "staff", consultantId: "staff", surgeonId: "staff", toStaffId: "staff", allergyId: null, problemId: "problems" };
const PTKEYS = ["patientId", "motherId", "fromId", "intoId"];
const WORD = { visits: "visit", stays: "ward stay", requests: "request", results: "result", rx: "prescription", doses: "dose", obs: "observations", calls: "call", consults: "consult", cases: "operation", bookings: "booking", pregnancies: "pregnancy", births: "birth", charges: "charge", payments: "payment", wards: "ward", beds: "bed", clinics: "clinic", units: "team", items: "priced item", notes: "note", tasks: "task", charts: "chart", refills: "refill", referrals: "referral", handovers: "handover", incidents: "incident", stock: "stock request", blood: "blood unit", patients: "patient", staff: "staff member", problems: "problem" };
const real = id => { let i = 0; while (S.alias[id] && i++ < 20) id = S.alias[id]; return id; };

/* ── who may do what (only where it matters for safety) ───────────── */
const PRESCRIBE = ["doctor", "clinical officer", "midwife", "anaesthetist"], DOCTOR = ["doctor", "clinical officer", "anaesthetist"], GIVE = ["nurse", "midwife", "doctor", "clinical officer", "anaesthetist"], PATIENT = ["patient"];
const person = by => { if (String(by).startsWith("pt:")) { const P = S.patients[real(String(by).slice(3))]; return P ? { id: by, name: P.name, cadre: "patient", role: "Patient" } : null; } return S.staff[by] || null; };
const isIntern = by => (person(by) || {}).grade === "intern";
const isSenior = by => { const s = person(by) || {}; return s.cadre === "doctor" && s.grade !== "intern"; };

/* ── small writers used by the event handlers ─────────────────────── */
const put = (col, id, o) => (S[col][id] = Object.assign({ id }, o));
const mark = (o, state, e, more) => { o.state = state; o.stateAt = e.at; o.stateBy = e.by; (o.trail = o.trail || []).push({ state, at: e.at, by: e.by, desk: e.desk }); if (more) Object.assign(o, more); return o; };
const openVisit = pid => Object.values(S.visits).filter(v => v.patientId === pid && !v.closedAt).pop() || null;
const openStay = pid => Object.values(S.stays).filter(s => s.patientId === pid && !s.leftAt && !["declined", "cancelled"].includes(s.state)).pop() || null;
const payerOf = (pid, vid) => (S.visits[vid] || {}).payer || (S.patients[pid] || {}).payer || "self";
function charge(e, k, itemId, c) {
  const it = S.items[itemId]; if (!it || !it.price) return;
  const payer = payerOf(c.patientId, c.visitId), qty = c.qty || 1;
  put("charges", `ch-${e.id}-${k}`, { patientId: c.patientId, visitId: c.visitId || null, itemId, name: it.name, qty, price: it.price, amount: it.price * qty, payer, state: payer === "free" ? "free" : "owing", ref: c.ref || null, dept: it.dept || it.kind, at: e.at, by: e.by, desk: e.desk });
}
function uncharge(ref, e) { for (const c of Object.values(S.charges)) if (c.ref && c.ref === ref) { if (c.state === "owing") c.state = "cancelled"; else if (c.state === "paid") c.state = "refund due"; c.stateAt = e.at; } }
const no = m => m;                                          // a refusal, in plain words
const need = (o, states, what) => states.includes(o.state) ? "" : no(`This ${what} is already "${o.state}"`);
const text = (s, n) => { s = String(s ?? ""); return s.length > (n || 70) ? s.slice(0, (n || 70) - 1) + "…" : s; };
const nm = id => (S.patients[id] || {}).name || "";
const VISIT_KINDS = ["walk-in", "emergency", "clinic", "antenatal", "planned"], PAYERS = ["self", "scheme", "free"];
const inList = (v, L, w) => L.includes(v) ? "" : no(`${w} must be one of: ${L.join(", ")}`);

/* ── the events ───────────────────────────────────────────────────────
   need  : payload fields that must be there
   makes : [field, prefix] the new id, filled in if left out
   from  : desks that emit it (contract). Anything else is flagged, not blocked.
   who   : cadres allowed. Blocked if not.
   check : returns a plain sentence if it can't happen now, else ""
   run   : changes the state
   says  : one plain sentence for the trail
   amend : true when it can be corrected or marked as entered in error */
const ALL = "*", CARE = ["doctor", "emergency", "clinics", "maternity", "theatre", "nursing"], T = {};

/* Admin: hand-off 13 */
Object.assign(T, {
  "hospital.saved": { from: ["admin"], need: ["name"], run: p => Object.assign(S.hospital, p), says: () => "Changed the hospital's details" },
  "staff.saved": { from: ["admin"], need: ["staffId", "name", "cadre"], loose: ["staffId"], run: p => { S.staff[p.staffId] = Object.assign({ active: true }, S.staff[p.staffId], p, { id: p.staffId }); }, says: p => `Saved ${p.name} on the staff list` },
  "unit.saved": { from: ["admin"], need: ["unitId", "name"], loose: ["unitId"], run: p => { S.units[p.unitId] = Object.assign({}, S.units[p.unitId], p, { id: p.unitId }); }, says: p => `Saved the ${p.name} team` },
  "ward.saved": { from: ["admin"], need: ["wardId", "name"], loose: ["wardId"], run: p => { S.wards[p.wardId] = Object.assign({ open: true }, S.wards[p.wardId], p, { id: p.wardId }); }, says: p => `Saved ${p.name}` },
  "bed.saved": { from: ["admin"], need: ["bedId", "wardId", "name"], loose: ["bedId"], run: p => { S.beds[p.bedId] = Object.assign({ state: "free", stayId: null }, S.beds[p.bedId], p, { id: p.bedId }); }, says: p => `Saved ${p.name} on ${S.wards[p.wardId].name}` },
  "bed.changed": { from: ["nursing", "admin"], need: ["bedId", "state"], check: p => inList(p.state, ["free", "cleaning", "closed"], "Bed state") || (["occupied", "reserved"].includes(S.beds[p.bedId].state) ? no("Someone is in this bed, or it is kept for them") : ""), run: (p, e) => Object.assign(S.beds[p.bedId], { state: p.state, stateAt: e.at, note: p.note || "" }), says: p => `Marked ${S.beds[p.bedId].name}, ${S.wards[S.beds[p.bedId].wardId].name} as ${p.state}` },
  "clinic.saved": { from: ["admin"], need: ["clinicId", "name"], loose: ["clinicId"], run: p => { S.clinics[p.clinicId] = Object.assign({ open: true }, S.clinics[p.clinicId], p, { id: p.clinicId }); }, says: p => `Saved the ${p.name}` },
  "item.saved": { from: ["admin"], need: ["itemId", "name", "kind"], loose: ["itemId"], check: p => p.price !== undefined && !(+p.price >= 0) ? no("The price must be a number, 0 or more") : "", run: p => { S.items[p.itemId] = Object.assign({ active: true, price: 0 }, S.items[p.itemId], p, { id: p.itemId }); }, says: p => `Saved ${p.name}${p.price !== undefined ? `, UGX ${(+p.price).toLocaleString("en")}` : ""}` },
  "rota.saved": { from: ["admin"], need: ["date", "staffId", "shift"], run: (p, e) => { const id = `${p.date}|${p.staffId}`; if (p.shift === "off") delete S.rota[id]; else S.rota[id] = Object.assign({ id }, p, { at: e.at }); }, says: p => `Put ${S.staff[p.staffId].name} on ${p.shift} for ${day(p.date)}` },
  "feature.saved": { from: ["admin"], need: ["key"], run: p => { S.features[p.key] = p.on !== false; }, says: p => `Switched ${p.name || p.key} ${p.on === false ? "off" : "on"}` },
  "staff.signedIn": { from: ALL, need: [], run: () => { }, says: () => "Signed in" },
  "clock.moved": { from: ALL, need: ["to"], check: (p, e) => /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(p.to) ? (p.to <= e.at ? no("The clock only moves forward") : "") : no("The time isn't written properly"), run: () => { }, says: p => `Moved the demo clock on to ${day(p.to)} ${time(p.to)}` }
});

/* Patients and visits: hand-offs 1 and 2 */
Object.assign(T, {
  "patient.registered": { from: ["reception", "emergency", "maternity", "phone"], need: ["sex"], makes: ["patientId", "pt"],
    check: p => !p.unknown && !p.name ? no("A name is needed, or mark the patient as unknown") : inList(p.sex, ["F", "M", "?"], "Sex") || (p.hno && S.hno[p.hno] ? no(`Hospital number ${p.hno} is already used`) : ""),
    run: (p, e) => { const hno = p.hno || (p.unknown ? `TEMP-0${S.nextTemp++}` : `SMP-0${S.nextNo++}`); S.hno[hno] = p.patientId;
      const n = Object.values(S.patients).filter(x => x.wasUnknown).length + 1;
      put("patients", p.patientId, Object.assign({}, p, { id: p.patientId, hno, name: p.unknown ? p.name || `Unknown ${p.sex === "F" ? "woman" : p.sex === "M" ? "man" : "person"} ${n}` : p.name, unknown: !!p.unknown, wasUnknown: !!p.unknown, allergy: { status: "not recorded", list: [] }, oldNumbers: [], at: e.at, by: e.by })); },
    says: p => p.unknown ? "Registered an unknown patient" : `Registered ${p.name}` },
  "patient.updated": { from: ALL, need: ["patientId", "fields"], check: p => { const bad = Object.keys(p.fields).filter(k => ["id", "patientId", "hno", "allergy", "unknown", "mergedInto", "died"].includes(k)); return bad.length ? no(`Can't change ${bad.join(", ")} this way`) : ""; }, run: p => Object.assign(S.patients[p.patientId], p.fields), says: p => `Changed details: ${Object.keys(p.fields).join(", ")}` },
  "patient.identified": { from: ["reception", "emergency", "nursing"], need: ["patientId", "name"], check: p => S.patients[p.patientId].unknown ? "" : no("This patient already has a name"),
    run: p => { const P = S.patients[p.patientId], f = clone(p); delete f.patientId; P.oldNumbers.push(P.hno); P.knownAs = P.name; if (!f.hno || S.hno[f.hno]) f.hno = `SMP-0${S.nextNo++}`; S.hno[f.hno] = p.patientId; Object.assign(P, f, { unknown: false }); }, says: p => `Found out who the unknown patient is: ${p.name}` },
  "patient.merged": { from: ["reception", "admin", "emergency"], amend: true, need: ["fromId", "intoId", "reason"], check: p => p.fromId === p.intoId ? no("These are already the same record") : S.patients[p.fromId].mergedInto ? no("This record was joined already") : S.stays[(openStay(p.fromId) || {}).id] && openStay(p.intoId) ? no("Both records are on a ward now. Sort out the stays first") : "",
    run: (p, e) => { const A = S.patients[p.fromId], B = S.patients[p.intoId]; for (const c of COLS) if (c !== "patients") for (const o of Object.values(S[c])) { if (o.patientId === p.fromId) o.patientId = p.intoId; if (o.motherId === p.fromId) o.motherId = p.intoId; }
      for (const x of Object.values(S.patients)) if (x.motherId === p.fromId) x.motherId = p.intoId;
      B.oldNumbers.push(A.hno, ...A.oldNumbers); for (const a of A.allergy.list) if (!B.allergy.list.some(b => low(b.substance) === low(a.substance))) B.allergy.list.push(a); if (B.allergy.list.length) B.allergy.status = "known"; else if (B.allergy.status === "not recorded") B.allergy.status = A.allergy.status;
      A.mergedInto = p.intoId; A.mergedAt = e.at; S.alias[p.fromId] = p.intoId; for (const k in S.pt) if (S.pt[k] === p.fromId) S.pt[k] = p.intoId; }, says: p => `Joined two records into ${nm(p.intoId)}: ${p.reason}` },
  "patient.died": { from: CARE, who: DOCTOR, need: ["patientId"], check: p => S.patients[p.patientId].died ? no("The death is already recorded") : "", run: (p, e) => { S.patients[p.patientId].died = { at: p.diedAt || e.at, by: e.by, cause: p.cause || "" }; }, says: () => "Recorded the death" },
  "allergy.recorded": { from: ALL, amend: true, need: ["patientId", "status"], check: p => inList(p.status, ["known", "none known"], "Status") || (p.status === "known" && !p.substance ? no("Say what they are allergic to") : p.status === "none known" && S.patients[p.patientId].allergy.list.length ? no("Allergies are on record. Mark the wrong one as entered in error first") : ""),
    run: (p, e) => { const A = S.patients[p.patientId].allergy; A.status = p.status; if (p.status === "known") A.list.push({ id: e.id, substance: p.substance, reaction: p.reaction || "", severity: p.severity || "", at: e.at, by: e.by }); A.at = e.at; A.by = e.by; }, says: p => p.status === "known" ? `Recorded an allergy: ${p.substance}${p.reaction ? ` (${p.reaction})` : ""}` : "Recorded no known allergies" },
  "problem.recorded": { from: ALL, amend: true, need: ["patientId", "name"], makes: ["problemId", "pb"], run: (p, e) => put("problems", p.problemId, Object.assign({ status: "active" }, p, { id: p.problemId, at: e.at, by: e.by })), says: p => `Added a problem: ${p.name}` },
  "problem.changed": { from: ALL, need: ["problemId", "status"], check: p => inList(p.status, ["active", "long-term", "resolved"], "Status"), run: (p, e) => Object.assign(S.problems[p.problemId], { status: p.status, name: p.name || S.problems[p.problemId].name, changedAt: e.at, changedBy: e.by }), says: p => `Marked ${S.problems[p.problemId].name} as ${p.status}` },

  "visit.opened": { from: ["reception", "emergency", "maternity", "clinics"], need: ["patientId", "kind", "reason"], makes: ["visitId", "vs"],
    check: p => { const v = openVisit(p.patientId), P = S.patients[p.patientId]; return inList(p.kind, VISIT_KINDS, "Kind of visit") || (p.payer ? inList(p.payer, PAYERS, "Payer") : "") || (P.mergedInto ? no("This record was joined into another") : P.died ? no("This patient has died") : v ? no(`${P.name} already has an open visit from ${when(v.at)}`) : p.kind === "clinic" && !p.clinicId ? no("Choose the clinic") : ""); },
    run: (p, e) => { const queue = p.queue || (p.kind === "clinic" ? `clinic:${p.clinicId}` : p.kind === "antenatal" ? "maternity" : p.kind === "planned" ? "admission" : "triage");
      const v = put("visits", p.visitId, Object.assign({ level: null, room: null, place: null, clinicId: null, payer: S.patients[p.patientId].payer || "self" }, p, { id: p.visitId, queue, at: e.at, by: e.by, desk: e.desk, ticket: Object.values(S.visits).filter(x => x.at.slice(0, 10) === e.at.slice(0, 10)).length + 1 }));
      mark(v, queue === "triage" ? "waiting for triage" : "waiting", e); if (p.bookingId) { const b = S.bookings[p.bookingId]; mark(b, "arrived", e, { visitId: p.visitId }); }
      charge(e, "fee", p.kind === "clinic" ? "fee-clinic" : p.kind === "antenatal" ? "fee-antenatal" : p.kind === "emergency" ? "fee-emergency" : "fee-visit", { patientId: p.patientId, visitId: p.visitId, ref: p.visitId }); },
    says: p => `Checked in: ${text(p.reason)}` },
  "visit.triaged": { from: ["nursing", "emergency"], who: GIVE, need: ["visitId", "level", "to"], check: p => { const v = S.visits[p.visitId]; return ![1, 2, 3, 4, 5].includes(p.level) ? no("The level must be 1 to 5") : v.closedAt ? no("This visit is closed") : v.state === "admitted" ? no("Already admitted") : /^(emergency|maternity|clinic:.+)$/.test(p.to) ? (p.to.startsWith("clinic:") && !S.clinics[p.to.slice(7)] ? no("That clinic doesn't exist") : "") : no("Send to emergency, maternity or a clinic"); },
    run: (p, e) => { const v = S.visits[p.visitId]; v.levels = (v.levels || []).concat({ level: p.level, at: e.at, by: e.by }); Object.assign(v, { level: p.level, complaint: p.complaint || v.reason, triage: Object.assign({}, p, { at: e.at, by: e.by }), queue: p.to, clinicId: p.to.startsWith("clinic:") ? p.to.slice(7) : v.clinicId }); if (v.state !== "with doctor") mark(v, "waiting", e); }, says: p => `Triaged: level ${p.level}, ${TH.levelWord(p.level)}. Sent to ${TH.queueName(p.to)}` },
  "visit.placed": { from: ["emergency", "clinics", "maternity", "nursing", "reception", "doctor"], need: ["visitId", "place"], check: p => S.visits[p.visitId].closedAt ? no("This visit is closed") : "", run: p => { S.visits[p.visitId].place = p.place; }, says: p => `Moved to ${p.place}` },
  "visit.queued": { from: ALL, need: ["visitId", "queue"], check: p => S.visits[p.visitId].closedAt ? no("This visit is closed") : S.visits[p.visitId].state === "admitted" ? no("Already admitted") : "", run: (p, e) => { const v = S.visits[p.visitId]; v.queue = p.queue; if (p.queue.startsWith("clinic:")) v.clinicId = p.queue.slice(7); mark(v, p.queue === "triage" ? "waiting for triage" : "waiting", e); }, says: p => `Sent to ${TH.queueName(p.queue)}` },
  "visit.called": { from: ["clinics", "doctor", "emergency", "nursing", "maternity"], need: ["visitId"], check: p => need(S.visits[p.visitId], ["waiting", "waiting for triage", "at tests", "called"], "visit"), run: (p, e) => mark(S.visits[p.visitId], "called", e, { room: p.room || S.visits[p.visitId].room }), says: p => `Called in${p.room ? ` to ${p.room}` : ""}` },
  "visit.seen": { from: ["clinics", "doctor", "emergency", "maternity"], who: DOCTOR.concat("midwife", "nurse"), need: ["visitId"], check: p => need(S.visits[p.visitId], ["waiting", "called", "at tests", "waiting for triage", "with doctor"], "visit"), run: (p, e) => { const v = S.visits[p.visitId]; mark(v, "with doctor", e, { seenBy: e.by, seenAt: v.seenAt || e.at }); }, says: () => "Started seeing the patient" },
  "visit.paused": { from: ["clinics", "doctor", "emergency", "maternity"], need: ["visitId"], check: p => need(S.visits[p.visitId], ["with doctor", "waiting", "called"], "visit"), run: (p, e) => mark(S.visits[p.visitId], "at tests", e), says: () => "Sent for tests" },
  "visit.closed": { from: ["clinics", "doctor", "emergency", "maternity", "reception", "nursing"], need: ["visitId", "outcome"], check: p => { const v = S.visits[p.visitId], s = v.stayId && S.stays[v.stayId]; return v.closedAt ? no("This visit is closed") : inList(p.outcome, ["home", "referred out", "theatre", "died", "left before completion", "left against advice"], "Outcome") || (s && !s.leftAt && !["declined", "cancelled"].includes(s.state) ? no("There is a bed request or a ward stay. Finish that first") : p.outcome === "died" && !S.patients[v.patientId].died ? no("A doctor must record the death first") : ""); }, run: (p, e) => { const v = S.visits[p.visitId]; mark(v, "closed", e, { closedAt: e.at, outcome: p.outcome, note: p.note || "", queue: null, room: null, place: null }); }, says: p => `Finished the visit: ${p.outcome}` },

  "booking.made": { from: ["reception", "phone", "clinics", "doctor", "maternity", "theatre"], patient: true, need: ["patientId", "clinicId", "date"], makes: ["bookingId", "bk"], check: p => /^\d{4}-\d\d-\d\d$/.test(p.date) ? (S.patients[p.patientId].died ? no("This patient has died") : Object.values(S.bookings).some(b => b.patientId === p.patientId && b.clinicId === p.clinicId && b.date === p.date && ["booked", "confirmed"].includes(b.state)) ? no("Already booked at this clinic that day") : "") : no("Choose a date"), run: (p, e) => mark(put("bookings", p.bookingId, Object.assign({ time: "", reason: "", via: e.desk }, p, { id: p.bookingId, at: e.at, by: e.by })), "booked", e), says: p => `Booked the ${S.clinics[p.clinicId].name} for ${day(p.date)}${p.time ? " " + p.time : ""}` },
  "booking.changed": { from: ["reception", "phone", "clinics", "maternity"], patient: true, need: ["bookingId", "date"], check: p => need(S.bookings[p.bookingId], ["booked", "confirmed", "missed"], "booking"), run: (p, e) => mark(S.bookings[p.bookingId], "booked", e, { date: p.date, time: p.time || S.bookings[p.bookingId].time }), says: p => `Moved the booking to ${day(p.date)}${p.time ? " " + p.time : ""}` },
  "booking.confirmed": { from: ["phone", "reception", "clinics"], patient: true, need: ["bookingId"], check: p => need(S.bookings[p.bookingId], ["booked"], "booking"), run: (p, e) => mark(S.bookings[p.bookingId], "confirmed", e), says: () => "Confirmed the booking" },
  "booking.missed": { from: ["clinics", "reception", "maternity"], need: ["bookingId"], check: p => need(S.bookings[p.bookingId], ["booked", "confirmed"], "booking"), run: (p, e) => mark(S.bookings[p.bookingId], "missed", e), says: () => "Marked the booking as missed" },
  "booking.cancelled": { from: ["phone", "reception", "clinics", "maternity"], patient: true, need: ["bookingId"], check: p => need(S.bookings[p.bookingId], ["booked", "confirmed"], "booking"), run: (p, e) => mark(S.bookings[p.bookingId], "cancelled", e, { why: p.reason || "" }), says: () => "Cancelled the booking" }
});

/* Tests and results: hand-offs 3 and 4 */
const REQ_OPEN = ["sent", "accepted", "sample collected", "sample received", "new sample needed", "scheduled", "in progress", "part resulted"];
Object.assign(T, {
  "request.made": { from: ["doctor", "emergency", "clinics", "maternity", "theatre", "nursing"], who: ["doctor", "clinical officer", "midwife", "nurse", "anaesthetist"], need: ["patientId", "dept", "items"], makes: ["requestId", "rq"],
    fill: (p, by) => { p.items = list(p.items).map(i => typeof i === "string" ? { itemId: i } : i).map(i => ({ ...i, name: i.name || (S.items[i.itemId] || {}).name || "" })); p.respondTo = p.respondTo || by; p.priority = p.priority || "routine"; const v = openVisit(real(p.patientId)), s = openStay(real(p.patientId)); if (!p.visitId && v) p.visitId = v.id; if (!p.stayId && s) p.stayId = s.id; },
    check: p => !p.items.length ? no("Choose at least one test") : p.items.some(i => !i.name) ? no("One of the tests isn't on the list and has no name") : S.patients[p.patientId].died && p.dept !== "lab" ? no("This patient has died") : inList(p.dept, ["lab", "imaging", "tests", "blood"], "Department") || inList(p.priority, ["routine", "urgent", "emergency"], "Priority"),
    run: (p, e) => { mark(put("requests", p.requestId, Object.assign({ question: "" }, p, { id: p.requestId, at: e.at, by: e.by, desk: e.desk })), "sent", e); p.items.forEach((it, i) => it.itemId && charge(e, i, it.itemId, { patientId: p.patientId, visitId: p.visitId, ref: p.requestId })); }, says: p => `Asked for ${p.items.map(i => i.name).join(", ")}${p.priority !== "routine" ? ` (${p.priority})` : ""}` },
  "request.accepted": { from: ["lab", "imaging", "doctor"], need: ["requestId"], check: p => need(S.requests[p.requestId], ["sent"], "request"), run: (p, e) => mark(S.requests[p.requestId], "accepted", e, { note: p.note || "" }), says: () => "Accepted the request" },
  "sample.collected": { from: ["nursing", "lab", "emergency", "clinics", "maternity", "doctor"], need: ["requestId"], makes: ["sampleId", "sm"], check: p => need(S.requests[p.requestId], ["sent", "accepted", "new sample needed"], "request"), run: (p, e) => { const r = S.requests[p.requestId]; mark(r, "sample collected", e, { sampleId: p.sampleId, collectedAt: e.at, collectedBy: e.by }); (r.samples = r.samples || []).push({ id: p.sampleId, at: e.at, by: e.by, tube: p.tube || "" }); }, says: () => "Took the sample" },
  "sample.received": { from: ["lab"], need: ["requestId"], check: p => need(S.requests[p.requestId], ["sent", "accepted", "sample collected"], "request"), run: (p, e) => mark(S.requests[p.requestId], "sample received", e, { receivedAt: e.at }), says: () => "Received the sample in the lab" },
  "sample.rejected": { from: ["lab"], need: ["requestId", "reason"], check: p => need(S.requests[p.requestId], ["sample collected", "sample received", "in progress"], "request"), run: (p, e) => mark(S.requests[p.requestId], "new sample needed", e, { rejected: p.reason }), says: p => `Asked for a new sample: ${p.reason}` },
  "request.scheduled": { from: ["imaging", "lab", "doctor"], need: ["requestId", "for"], check: p => need(S.requests[p.requestId], ["sent", "accepted", "scheduled"], "request"), run: (p, e) => mark(S.requests[p.requestId], "scheduled", e, { scheduledFor: p.for, room: p.room || "" }), says: p => `Gave a time: ${when(p.for)}${p.room ? `, ${p.room}` : ""}` },
  "request.started": { from: ["imaging", "lab", "doctor"], need: ["requestId"], check: p => need(S.requests[p.requestId], ["sent", "accepted", "sample collected", "sample received", "scheduled"], "request"), run: (p, e) => mark(S.requests[p.requestId], "in progress", e, { room: p.room || S.requests[p.requestId].room || "" }), says: () => "Started the test" },
  "request.cancelled": { from: ALL, need: ["requestId", "reason"], check: p => need(S.requests[p.requestId], REQ_OPEN.filter(x => x !== "part resulted"), "request"), run: (p, e) => { mark(S.requests[p.requestId], "cancelled", e, { why: p.reason }); uncharge(p.requestId, e); }, says: p => `Cancelled the request: ${p.reason}` },
  "result.released": { from: ["lab", "imaging", "doctor"], who: ["lab", "doctor", "radiographer", "sonographer"], need: ["requestId"], makes: ["resultId", "rs"],
    check: p => need(S.requests[p.requestId], REQ_OPEN.filter(x => x !== "new sample needed"), "request") || (!list(p.items).length && !p.report ? no("There is no result to send") : p.critical && !p.criticalWhy ? no("Say what is critical") : ""),
    run: (p, e) => { const r = S.requests[p.requestId]; mark(r, p.partial ? "part resulted" : "resulted", e); r.resultIds = (r.resultIds || []).concat(p.resultId);
      const x = put("results", p.resultId, Object.assign({ items: [], report: "", critical: false }, p, { id: p.resultId, patientId: r.patientId, visitId: r.visitId || null, stayId: r.stayId || null, dept: r.dept, title: p.title || r.items.map(i => i.name).join(", "), respondTo: r.respondTo, askedBy: r.by, at: e.at, by: e.by, seenAt: null, seenBy: null, version: 1 })); mark(x, "to review", e);
      if (p.critical) { const st = r.stayId && S.stays[r.stayId]; const c = put("calls", `cl-${e.id}`, { patientId: r.patientId, visitId: r.visitId || null, stayId: r.stayId || null, kind: "critical result", resultId: p.resultId, toStaffId: r.respondTo, wardId: st ? st.wardId : null, urgency: "now", text: p.criticalWhy, at: e.at, by: e.by, desk: e.desk }); mark(c, "raised", e); x.callId = c.id; } },
    says: p => `Sent the result${p.critical ? `. CRITICAL: ${p.criticalWhy}` : ""}` },
  "result.amended": { from: ["lab", "imaging", "doctor"], who: ["lab", "doctor", "radiographer", "sonographer"], need: ["resultId", "reason"], run: (p, e) => { const x = S.results[p.resultId]; x.history = (x.history || []).concat({ items: x.items, report: x.report, at: x.amendedAt || x.at, by: x.amendedBy || x.by }); Object.assign(x, { items: p.items || x.items, report: p.report !== undefined ? p.report : x.report, version: x.version + 1, amendedAt: e.at, amendedBy: e.by, amendedWhy: p.reason, seenAt: null, seenBy: null }); mark(x, "to review", e); }, says: p => `Changed the result: ${p.reason}` },
  "result.seen": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], who: DOCTOR.concat("midwife"), need: ["resultId"], check: p => need(S.results[p.resultId], ["to review"], "result"), run: (p, e) => mark(S.results[p.resultId], "reviewed", e, { seenAt: e.at, seenBy: e.by, action: p.action || "" }), says: p => `Reviewed the result${p.action ? `: ${text(p.action)}` : ""}` },
  "result.shared": { from: ["doctor", "clinics", "emergency", "maternity"], need: ["resultId"], run: (p, e) => Object.assign(S.results[p.resultId], { sharedAt: e.at, sharedNote: p.note || "" }), says: () => "Sent the result to the patient's phone" }
});

/* Medicines: hand-off 5 */
const RX_KINDS = ["regular", "once", "as needed", "infusion", "take home", "outpatient"];
const canGive = r => (S.patients[r.patientId] || {}).died ? "This patient has died" : r.status === "stopped" ? "This medicine was stopped" : r.status === "finished" ? "This medicine is finished" : r.status === "held" ? `This medicine is on hold${r.heldWhy ? `: ${r.heldWhy}` : ""}` : r.state === "waiting for countersign" ? "A senior must countersign it first" : r.state === "query" ? "Pharmacy has a question about it. Wait for the prescriber" : ["take home", "outpatient"].includes(r.kind) ? "This is for the patient to take at home" : "";
Object.assign(T, {
  "rx.prescribed": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], who: PRESCRIBE, need: ["patientId", "medicine", "dose", "route", "kind"], makes: ["rxId", "rx"],
    fill: p => { const v = openVisit(real(p.patientId)), s = openStay(real(p.patientId)); if (!p.visitId && v) p.visitId = v.id; if (!p.stayId && s) p.stayId = s.id; p.times = list(p.times); p.start = p.start || now(); },
    check: p => { const P = S.patients[p.patientId], c = clash(P, p.medicine); return P.died ? no("This patient has died") : inList(p.kind, RX_KINDS, "Kind") || (p.kind !== "once" && !p.freq ? no("Say how often") : list(p.times).some(t => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) ? no("Times must look like 08:00") : p.stop && p.stop < (p.start || now()).slice(0, p.stop.length) ? no("It stops before it starts") : c && !p.allergyReason ? no(`Allergy on record: ${c.substance}${c.reaction ? ` (${c.reaction})` : ""}; ${c.why}. Choose another medicine, or give a reason`) : ""); },
    run: (p, e) => { const r = put("rx", p.rxId, Object.assign({ freq: "", days: null, qty: null, times: [], start: e.at }, p, { id: p.rxId, status: "active", at: e.at, by: e.by, desk: e.desk, allergy: clash(S.patients[p.patientId], p.medicine) })); mark(r, isIntern(e.by) ? "waiting for countersign" : "sent to pharmacy", e); }, says: p => `Prescribed ${TH.rxLine(p)}` },
  "rx.countersigned": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], need: ["rxId"], check: (p, e) => need(S.rx[p.rxId], ["waiting for countersign"], "prescription") || (S.rx[p.rxId].status !== "active" ? no("It isn't active") : !isSenior(e.by) ? no("A doctor above intern must countersign") : ""), run: (p, e) => mark(S.rx[p.rxId], "sent to pharmacy", e, { countersignedBy: e.by }), says: p => `Countersigned ${S.rx[p.rxId].medicine}` },
  "rx.checked": { from: ["pharmacy"], who: ["pharmacist"], need: ["rxId"], check: p => need(S.rx[p.rxId], ["sent to pharmacy"], "prescription") || (S.rx[p.rxId].status === "stopped" ? no("It was stopped") : ""), run: (p, e) => mark(S.rx[p.rxId], "checked", e, { checkedBy: e.by, checkNote: p.note || "" }), says: p => `Checked ${S.rx[p.rxId].medicine}` },
  "rx.queried": { from: ["pharmacy"], who: ["pharmacist"], need: ["rxId", "question"], check: p => need(S.rx[p.rxId], ["sent to pharmacy", "checked"], "prescription") || (S.rx[p.rxId].status === "stopped" ? no("It was stopped") : ""), run: (p, e) => mark(S.rx[p.rxId], "query", e, { question: p.question, queriedBy: e.by }), says: p => `Asked the prescriber about ${S.rx[p.rxId].medicine}: ${text(p.question)}` },
  "rx.answered": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], who: PRESCRIBE, need: ["rxId", "answer"], check: p => need(S.rx[p.rxId], ["query"], "prescription"), run: (p, e) => mark(S.rx[p.rxId], "sent to pharmacy", e, { answer: p.answer, answeredBy: e.by }), says: p => `Answered pharmacy: ${text(p.answer)}` },
  "rx.dispensed": { from: ["pharmacy"], who: ["pharmacist", "pharmacy technician"], need: ["rxId", "qty"], check: p => { const r = S.rx[p.rxId]; return r.status !== "active" ? no(`This medicine is ${r.status}`) : need(r, ["checked", "dispensed"], "prescription") ? no(r.state === "sent to pharmacy" ? "A pharmacist must check it first" : `This prescription is "${r.state}"`) : +p.qty > 0 ? "" : no("How many?"); },
    run: (p, e) => { const r = S.rx[p.rxId]; mark(r, "dispensed", e, { dispensedBy: e.by, dispensedAt: e.at, qtyOut: (r.qtyOut || 0) + +p.qty, batch: p.batch || r.batch || "" }); charge(e, "m", p.itemId || r.itemId || "med-supply", { patientId: r.patientId, visitId: r.visitId, ref: r.id, qty: p.itemId || r.itemId ? +p.qty : 1 }); }, says: p => `Dispensed ${S.rx[p.rxId].medicine}, ${p.qty}${p.unit ? " " + p.unit : ""}` },
  "rx.outOfStock": { from: ["pharmacy"], need: ["rxId"], check: p => S.rx[p.rxId].status === "active" ? "" : no("It isn't active"), run: (p, e) => Object.assign(S.rx[p.rxId], { outOfStock: { at: e.at, by: e.by, instead: p.instead || "" } }), says: p => `${S.rx[p.rxId].medicine} is out of stock${p.instead ? `. Suggested ${p.instead}` : ""}` },
  "rx.collected": { from: ["pharmacy", "nursing"], need: ["rxId"], check: p => ["take home", "outpatient"].includes(S.rx[p.rxId].kind) ? need(S.rx[p.rxId], ["dispensed"], "prescription") : no("Only medicines to take home are collected"), run: (p, e) => mark(S.rx[p.rxId], "collected", e, { collectedBy: p.collectedBy || "Patient" }), says: p => `${S.rx[p.rxId].medicine} was collected` },
  "rx.held": { from: ["doctor", "emergency", "maternity", "theatre", "nursing"], who: GIVE, need: ["rxId", "reason"], check: p => S.rx[p.rxId].status === "active" ? "" : no(`This medicine is ${S.rx[p.rxId].status}`), run: (p, e) => Object.assign(S.rx[p.rxId], { status: "held", heldWhy: p.reason, heldAt: e.at, heldBy: e.by }), says: p => `Put ${S.rx[p.rxId].medicine} on hold: ${p.reason}` },
  "rx.resumed": { from: ["doctor", "emergency", "maternity", "theatre"], who: PRESCRIBE, need: ["rxId"], check: p => S.rx[p.rxId].status === "held" ? "" : no("It isn't on hold"), run: p => Object.assign(S.rx[p.rxId], { status: "active", heldWhy: "" }), says: p => `Restarted ${S.rx[p.rxId].medicine}` },
  "rx.stopped": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], who: PRESCRIBE, need: ["rxId", "reason"], check: p => ["stopped", "finished"].includes(S.rx[p.rxId].status) ? no(`This medicine is already ${S.rx[p.rxId].status}`) : "", run: (p, e) => Object.assign(S.rx[p.rxId], { status: "stopped", stoppedAt: e.at, stoppedBy: e.by, stoppedWhy: p.reason }), says: p => `Stopped ${S.rx[p.rxId].medicine}: ${p.reason}` },
  "dose.given": { from: ["nursing", "emergency", "maternity", "theatre", "clinics"], amend: true, who: GIVE, need: ["rxId"], makes: ["doseId", "ds"], check: p => { const r = S.rx[p.rxId], w = canGive(r); return w ? no(w) : p.due && Object.values(S.doses).some(d => d.rxId === p.rxId && d.due === p.due) ? no("This dose is already recorded") : ""; },
    run: (p, e) => { const r = S.rx[p.rxId]; put("doses", p.doseId, Object.assign({ due: null, dose: r.dose, route: r.route }, p, { id: p.doseId, patientId: r.patientId, medicine: r.medicine, state: "given", at: p.givenAt || e.at, by: e.by, desk: e.desk })); r.lastGiven = p.givenAt || e.at; r.lastGivenBy = e.by; r.givenCount = (r.givenCount || 0) + 1; if (r.kind === "once") { r.status = "finished"; } }, says: p => `Gave ${S.rx[p.rxId].medicine} ${p.dose || S.rx[p.rxId].dose}` },
  "dose.missed": { from: ["nursing", "emergency", "maternity", "theatre"], amend: true, who: GIVE, need: ["rxId", "reason"], makes: ["doseId", "ds"], check: p => ["stopped", "finished"].includes(S.rx[p.rxId].status) ? no(`This medicine is ${S.rx[p.rxId].status}`) : p.due && Object.values(S.doses).some(d => d.rxId === p.rxId && d.due === p.due) ? no("This dose is already recorded") : "", run: (p, e) => { const r = S.rx[p.rxId]; put("doses", p.doseId, Object.assign({ due: null }, p, { id: p.doseId, patientId: r.patientId, medicine: r.medicine, state: "not given", at: e.at, by: e.by, desk: e.desk })); }, says: p => `Did not give ${S.rx[p.rxId].medicine}: ${p.reason}` },
  "stock.asked": { from: ["nursing", "emergency", "maternity", "theatre"], need: ["place", "what", "qty"], makes: ["stockId", "sk"], run: (p, e) => mark(put("stock", p.stockId, Object.assign({}, p, { id: p.stockId, at: e.at, by: e.by })), "asked", e), says: p => `Asked pharmacy for ${p.qty} ${p.what} for ${p.place}` },
  "stock.supplied": { from: ["pharmacy"], need: ["stockId"], check: p => need(S.stock[p.stockId], ["asked"], "stock request"), run: (p, e) => mark(S.stock[p.stockId], "supplied", e, { qtyOut: p.qty || S.stock[p.stockId].qty }), says: p => `Supplied ${S.stock[p.stockId].what} to ${S.stock[p.stockId].place}` },
  "stock.received": { from: ["nursing", "emergency", "maternity", "theatre"], need: ["stockId"], check: p => need(S.stock[p.stockId], ["supplied"], "stock request"), run: (p, e) => mark(S.stock[p.stockId], "received", e), says: p => `Received ${S.stock[p.stockId].what}` }
});

/* Admission, stay, discharge: hand-offs 6 and 11 */
const bedSet = (id, state, stayId, e) => { const b = S.beds[id]; if (b) Object.assign(b, { state, stayId, stateAt: e.at }); };
const bedFree = (p) => { const b = S.beds[p.bedId]; return b.state !== "free" ? no(`${b.name} is ${b.state}`) : ""; };
Object.assign(T, {
  "admit.decided": { from: ["emergency", "doctor", "clinics", "maternity", "theatre"], who: PRESCRIBE, need: ["patientId", "wardId", "reason"], makes: ["stayId", "st"], fill: (p, by) => { const v = openVisit(real(p.patientId)); if (!p.visitId && v) p.visitId = v.id; p.priority = p.priority || "routine"; const w = S.wards[p.wardId]; if (!p.unitId && w && w.unitId) p.unitId = w.unitId; },
    check: p => { const s = openStay(p.patientId); return S.patients[p.patientId].died ? no("This patient has died") : s ? no(`Already ${s.state === "on the ward" ? "on" : "waiting for"} ${S.wards[s.wardId].name}`) : ""; },
    run: (p, e) => { mark(put("stays", p.stayId, Object.assign({ consultantId: null, unitId: null, visitId: null, needs: "" }, p, { id: p.stayId, bedId: null, at: e.at, by: e.by, desk: e.desk, leftAt: null })), "bed requested", e); const v = S.visits[p.visitId]; if (v) { v.stayId = p.stayId; mark(v, "waiting for a bed", e); } }, says: p => `Decided to admit to ${S.wards[p.wardId].name}: ${text(p.reason)}` },
  "stay.accepted": { from: ["nursing", "maternity"], who: ["nurse", "midwife", "doctor"], need: ["stayId", "bedId"], check: p => { const s = S.stays[p.stayId]; return need(s, ["bed requested", "moving", "accepted"], "request") || bedFree(p) || (S.beds[p.bedId].wardId !== (s.toWardId || s.wardId) ? no(`That bed isn't on ${S.wards[s.toWardId || s.wardId].name}`) : ""); }, run: (p, e) => { const s = S.stays[p.stayId]; if (s.nextBedId) bedSet(s.nextBedId, "free", null, e); s.nextBedId = p.bedId; bedSet(p.bedId, "reserved", s.id, e); if (s.state !== "moving") mark(s, "accepted", e); else s.moveAcceptedAt = e.at; s.acceptedBy = e.by; }, says: p => `Accepted the patient and kept ${S.beds[p.bedId].name}` },
  "stay.declined": { from: ["nursing", "maternity"], need: ["stayId", "reason"], check: p => need(S.stays[p.stayId], ["bed requested", "accepted", "moving"], "request"), run: (p, e) => { const s = S.stays[p.stayId]; if (s.nextBedId) { bedSet(s.nextBedId, "free", null, e); s.nextBedId = null; } if (s.state === "moving") { mark(s, "on the ward", e, { toWardId: null, declinedWhy: p.reason }); return; } mark(s, "declined", e, { declinedWhy: p.reason }); const v = S.visits[s.visitId]; if (v && !v.closedAt) mark(v, "with doctor", e, { stayId: null }); }, says: p => `Could not take the patient: ${p.reason}` },
  "stay.cancelled": { from: ["emergency", "doctor", "clinics", "maternity", "theatre"], need: ["stayId", "reason"], check: p => need(S.stays[p.stayId], ["bed requested", "accepted"], "request"), run: (p, e) => { const s = S.stays[p.stayId]; if (s.nextBedId) { bedSet(s.nextBedId, "free", null, e); s.nextBedId = null; } mark(s, "cancelled", e, { why: p.reason }); const v = S.visits[s.visitId]; if (v && !v.closedAt) mark(v, "with doctor", e, { stayId: null }); }, says: p => `Took back the bed request: ${p.reason}` },
  "stay.arrived": { from: ["nursing", "maternity"], who: ["nurse", "midwife", "doctor"], need: ["stayId"], check: p => { const s = S.stays[p.stayId]; return need(s, ["accepted", "moving"], "request") || (!s.nextBedId ? no("Choose a bed first") : ""); }, run: (p, e) => { const s = S.stays[p.stayId]; if (s.bedId) bedSet(s.bedId, "cleaning", null, e); const b = S.beds[s.nextBedId]; Object.assign(s, { bedId: s.nextBedId, wardId: b.wardId, nextBedId: null, toWardId: null, arrivedAt: s.arrivedAt || e.at }); bedSet(s.bedId, "occupied", s.id, e); mark(s, "on the ward", e); const v = S.visits[s.visitId]; if (v && !v.closedAt) mark(v, "admitted", e, { closedAt: e.at, outcome: "admitted", queue: null, room: null, place: null }); }, says: p => { const s = S.stays[p.stayId], b = S.beds[s.nextBedId || s.bedId]; return `Arrived on ${S.wards[b.wardId].name}, ${b.name}`; } },
  "stay.moveAsked": { from: ["doctor", "nursing", "maternity", "theatre"], need: ["stayId", "toWardId", "reason"], check: p => need(S.stays[p.stayId], ["on the ward"], "stay") || (S.stays[p.stayId].wardId === p.toWardId ? no("Already on that ward") : ""), run: (p, e) => mark(S.stays[p.stayId], "moving", e, { toWardId: p.toWardId, moveWhy: p.reason }), says: p => `Asked to move to ${S.wards[p.toWardId].name}: ${p.reason}` },
  "stay.bedChanged": { from: ["nursing", "maternity"], need: ["stayId", "bedId"], check: p => need(S.stays[p.stayId], ["on the ward", "discharge signed"], "stay") || bedFree(p) || (S.beds[p.bedId].wardId !== S.stays[p.stayId].wardId ? no("That bed is on another ward. Ask for a move") : ""), run: (p, e) => { const s = S.stays[p.stayId]; bedSet(s.bedId, "cleaning", null, e); s.bedId = p.bedId; bedSet(p.bedId, "occupied", s.id, e); }, says: p => `Changed to ${S.beds[p.bedId].name}` },
  "care.takenOver": { from: ["doctor", "emergency", "maternity", "theatre"], who: DOCTOR, need: ["patientId", "unitId"], check: p => openStay(p.patientId) || openVisit(p.patientId) ? "" : no("There is no open visit or stay"), run: (p, e) => { const o = openStay(p.patientId) || openVisit(p.patientId); (o.teams = o.teams || []).push({ from: o.unitId || null, to: p.unitId, at: e.at, by: e.by }); o.unitId = p.unitId; o.consultantId = p.consultantId || null; const c = S.consults[p.consultId]; if (c) mark(c, "taken over", e, { closedAt: e.at }); }, says: p => `${S.units[p.unitId].name} took over the care` },
  "discharge.signed": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], need: ["patientId", "diagnosis", "advice"], makes: ["summaryId", "sy"], fill: p => { const s = openStay(real(p.patientId)), v = openVisit(real(p.patientId)); if (s && !p.stayId) p.stayId = s.id; else if (v && !p.visitId && !p.stayId) p.visitId = v.id; p.takeHome = list(p.takeHome); },
    check: (p, e) => !(isSenior(e.by) || ["midwife", "clinical officer"].includes((person(e.by) || {}).cadre)) ? no("An intern can prepare it. A senior doctor signs") : p.stayId ? need(S.stays[p.stayId], ["on the ward"], "stay") : p.visitId ? (S.visits[p.visitId].closedAt ? no("This visit is closed") : "") : no("There is no open visit or stay to finish"),
    run: (p, e) => { const o = p.stayId ? S.stays[p.stayId] : S.visits[p.visitId]; const y = Object.assign({ id: p.summaryId }, p, { at: e.at, by: e.by }); S.saved["summary|" + p.summaryId] = y; o.summaryId = p.summaryId; if (p.stayId) mark(o, "discharge signed", e); else mark(o, "closed", e, { closedAt: e.at, outcome: "home", queue: null, room: null, place: null });
      const f = p.followUp; if (f && f.clinicId && f.date && S.clinics[f.clinicId]) { const b = put("bookings", `bk-${e.id}`, { patientId: p.patientId, clinicId: f.clinicId, date: f.date, time: f.time || "", reason: f.reason || "After leaving hospital", via: "discharge", at: e.at, by: e.by }); mark(b, "booked", e); y.bookingId = b.id; }
      put("messages", `mg-${e.id}`, { patientId: p.patientId, kind: "summary", text: "Your visit summary is ready", ref: p.summaryId, dir: "to patient", at: e.at, by: e.by }); }, says: p => `Signed the discharge: ${text(p.diagnosis)}` },
  "discharge.undone": { from: ["doctor", "maternity", "theatre"], who: DOCTOR, need: ["stayId", "reason"], check: p => need(S.stays[p.stayId], ["discharge signed"], "stay"), run: (p, e) => { const s = S.stays[p.stayId], y = S.saved["summary|" + s.summaryId]; if (y) { y.undone = p.reason; const b = y.bookingId && S.bookings[y.bookingId]; if (b && b.state === "booked") mark(b, "cancelled", e, { why: "Discharge undone" }); const m = Object.values(S.messages).find(m => m.ref === y.id); if (m) m.withdrawn = true; } s.summaryId = null; mark(s, "on the ward", e); }, says: p => `Took back the discharge: ${p.reason}` },
  "stay.left": { from: ["nursing", "maternity"], who: ["nurse", "midwife", "doctor"], need: ["stayId", "outcome"], check: p => { const s = S.stays[p.stayId]; return s.leftAt ? no("Already left") : inList(p.outcome, ["home", "transferred out", "died", "left against advice", "absconded"], "Outcome") || (p.outcome === "home" ? need(s, ["discharge signed"], "stay") && no("A doctor must sign the discharge first") : need(s, ["on the ward", "discharge signed", "moving"], "stay")) || (p.outcome === "died" && !S.patients[s.patientId].died ? no("A doctor must record the death first") : ""); }, run: (p, e) => { const s = S.stays[p.stayId]; charge(e, "bed", "bed-day", { patientId: s.patientId, visitId: s.visitId, ref: s.id, qty: Math.max(1, Math.ceil((ms(e.at) - ms(s.arrivedAt)) / 864e5)) }); if (s.nextBedId) bedSet(s.nextBedId, "free", null, e); if (s.bedId) bedSet(s.bedId, "cleaning", null, e); mark(s, "left", e, { leftAt: e.at, outcome: p.outcome, lastBedId: s.bedId, bedId: null, nextBedId: null, note: p.note || "" }); for (const r of Object.values(S.rx)) if (r.patientId === s.patientId && ["active", "held"].includes(r.status) && !["take home", "outpatient"].includes(r.kind)) Object.assign(r, { status: "finished", finishedWhy: "Left the ward" }); }, says: p => `Left the ward: ${p.outcome}` },
  "referral.sent": { from: ["doctor", "emergency", "clinics", "maternity"], who: PRESCRIBE, need: ["patientId", "to", "reason"], makes: ["referralId", "rf"], run: (p, e) => mark(put("referrals", p.referralId, Object.assign({ urgency: "routine" }, p, { id: p.referralId, at: e.at, by: e.by })), "sent", e), says: p => `Referred to ${p.to}: ${text(p.reason)}` },
  "referral.changed": { from: ["doctor", "emergency", "clinics", "maternity"], need: ["referralId", "state"], check: p => inList(p.state, ["accepted", "declined", "on the way", "arrived", "cancelled"], "State"), run: (p, e) => mark(S.referrals[p.referralId], p.state, e, { note: p.note || "" }), says: p => `Referral ${p.state}` }
});

/* Observations, calls, consults: hand-offs 7 and 8 */
Object.assign(T, {
  "obs.recorded": { from: ["nursing", "emergency", "clinics", "maternity", "theatre"], amend: true, need: ["patientId"], makes: ["obsId", "ob"], fill: p => { const v = openVisit(real(p.patientId)), s = openStay(real(p.patientId)); if (!p.visitId && v) p.visitId = v.id; if (!p.stayId && s) p.stayId = s.id; },
    check: p => { const L = { rr: [0, 90], spo2: [30, 100], sbp: [20, 320], dbp: [10, 220], hr: [0, 320], temp: [25, 45] }; let n = 0; for (const k in L) if (p[k] !== undefined && p[k] !== null && p[k] !== "") { n++; if (!isFinite(+p[k]) || +p[k] < L[k][0] || +p[k] > L[k][1]) return no(`${NEWS_WORD[k] || "Diastolic BP"} ${p[k]} can't be right. Check it`); } return p.avpu && !["Alert", "Confused", "Voice", "Pain", "Unresponsive"].includes(p.avpu) ? no("Alertness must be Alert, Confused, Voice, Pain or Unresponsive") : n || p.glucose || p.pain !== undefined || p.avpu ? "" : no("Nothing was measured"); },
    run: (p, e) => { const P = S.patients[p.patientId], o = put("obs", p.obsId, Object.assign({}, p, { id: p.obsId, at: p.takenAt || e.at, by: e.by, desk: e.desk })); for (const k of ["rr", "spo2", "sbp", "dbp", "hr", "temp"]) if (o[k] === "" || o[k] === null) delete o[k]; else if (o[k] !== undefined) o[k] = +o[k]; if (o.scale2 === undefined) o.scale2 = !!P.scale2; o.news = news2(o, { age: TH_age(P), pregnant: isPregnant(p.patientId) }); }, says: p => { const o = S.obs[p.obsId]; return `Recorded observations${o && o.news.score !== null ? `. NEWS2 ${o.news.score}, ${o.news.band}` : ""}`; } },
  "fluid.recorded": { from: ["nursing", "emergency", "maternity", "theatre"], amend: true, need: ["patientId", "way", "what", "ml"], makes: ["fluidId", "fl"], check: p => inList(p.way, ["in", "out"], "Way") || (+p.ml > 0 && +p.ml < 10000 ? "" : no("Check the amount")), run: (p, e) => put("fluids", p.fluidId, Object.assign({}, p, { ml: +p.ml, id: p.fluidId, at: p.takenAt || e.at, by: e.by })), says: p => `Fluid ${p.way}: ${p.what} ${p.ml} mL` },
  "call.made": { from: ALL, need: ["patientId", "text"], makes: ["callId", "cl"], fill: (p) => { const s = openStay(real(p.patientId)), v = openVisit(real(p.patientId)); if (s) { p.stayId = p.stayId || s.id; p.wardId = p.wardId || s.wardId; if (!p.toStaffId && !p.toUnitId) p.toUnitId = s.unitId || undefined; } else if (v) p.visitId = p.visitId || v.id; p.kind = p.kind || "worry"; p.urgency = p.urgency || "soon"; if (p.toUnitId === undefined) delete p.toUnitId; },
    check: p => inList(p.urgency, ["now", "soon", "routine"], "Urgency") || (p.toStaffId || p.toUnitId ? "" : no("Choose who to call")), run: (p, e) => mark(put("calls", p.callId, Object.assign({}, p, { id: p.callId, at: e.at, by: e.by, desk: e.desk })), "raised", e), says: p => `Called ${p.toStaffId ? S.staff[p.toStaffId].name : S.units[p.toUnitId].name}: ${text(p.text)}` },
  "call.phoned": { from: ["lab", "imaging", "nursing", "pharmacy"], need: ["callId", "spokeTo"], check: p => S.calls[p.callId].state === "closed" ? no("This call is closed") : "", run: (p, e) => { const c = S.calls[p.callId]; (c.phoned = c.phoned || []).push({ at: e.at, by: e.by, spokeTo: p.spokeTo, readBack: !!p.readBack }); }, says: p => `Phoned ${p.spokeTo}${p.readBack ? ", who read it back" : ""}` },
  "call.acknowledged": { from: CARE, who: DOCTOR.concat("midwife"), need: ["callId"], check: p => need(S.calls[p.callId], ["raised"], "call"), run: (p, e) => mark(S.calls[p.callId], "acknowledged", e, { reply: p.reply || "", ackBy: e.by, ackAt: e.at }), says: p => `Answered the call${p.reply ? `: ${text(p.reply)}` : ""}` },
  "call.escalated": { from: CARE, need: ["callId", "reason"], check: p => S.calls[p.callId].state === "closed" ? no("This call is closed") : p.toStaffId || p.toUnitId ? "" : no("Choose who to call next"), run: (p, e) => { const c = S.calls[p.callId]; (c.escalated = c.escalated || []).push({ at: e.at, by: e.by, to: p.toStaffId || p.toUnitId, why: p.reason }); c.toStaffId = p.toStaffId || null; c.toUnitId = p.toUnitId || null; mark(c, "raised", e); }, says: p => `Called someone more senior: ${text(p.reason)}` },
  "call.closed": { from: CARE.concat("lab", "imaging"), need: ["callId", "outcome"], check: p => S.calls[p.callId].state === "closed" ? no("This call is closed") : S.calls[p.callId].kind === "critical result" && !S.calls[p.callId].ackAt ? no("The doctor hasn't answered this critical result yet") : "", run: (p, e) => mark(S.calls[p.callId], "closed", e, { outcome: p.outcome, closedAt: e.at }), says: p => `Closed the call: ${text(p.outcome)}` },
  "consult.asked": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], who: PRESCRIBE, need: ["patientId", "toUnitId", "question"], makes: ["consultId", "cs"], fill: (p, by) => { p.urgency = p.urgency || "routine"; const s = openStay(real(p.patientId)); if (!p.fromUnitId) { const u = (s && s.unitId) || (S.staff[by] || {}).unitId; if (u) p.fromUnitId = u; } }, check: p => p.fromUnitId === p.toUnitId ? no("That is the patient's own team") : inList(p.urgency, ["routine", "urgent", "emergency"], "Urgency"), run: (p, e) => mark(put("consults", p.consultId, Object.assign({}, p, { id: p.consultId, at: e.at, by: e.by, desk: e.desk })), "asked", e), says: p => `Asked ${S.units[p.toUnitId].name}: ${text(p.question)}` },
  "consult.accepted": { from: ["doctor", "emergency", "maternity", "theatre"], who: PRESCRIBE, need: ["consultId"], check: p => need(S.consults[p.consultId], ["asked"], "consult"), run: (p, e) => mark(S.consults[p.consultId], "accepted", e, { takenBy: e.by, when: p.when || "" }), says: p => `Will see the patient${p.when ? `: ${p.when}` : ""}` },
  "consult.answered": { from: ["doctor", "emergency", "maternity", "theatre"], who: PRESCRIBE, need: ["consultId", "answer"], check: p => need(S.consults[p.consultId], ["asked", "accepted", "answered"], "consult"), run: (p, e) => { const c = S.consults[p.consultId]; (c.answers = c.answers || []).push({ at: e.at, by: e.by, answer: p.answer, plan: p.plan || "" }); mark(c, "answered", e, { answer: p.answer, plan: p.plan || "", offerTakeOver: !!p.offerTakeOver, answeredBy: e.by }); }, says: p => `Answered the consult: ${text(p.answer)}` },
  "consult.closed": { from: ["doctor", "emergency", "clinics", "maternity", "theatre"], need: ["consultId"], check: p => need(S.consults[p.consultId], ["asked", "accepted", "answered"], "consult"), run: (p, e) => mark(S.consults[p.consultId], p.withdrawn ? "withdrawn" : "closed", e, { closedAt: e.at }), says: p => p.withdrawn ? "Took back the consult" : "Read and closed the consult" }
});

/* Theatre: hand-off 9 */
const CHECKS = ["consent", "before surgery", "sign in", "time out", "sign out"];
Object.assign(T, {
  "surgery.booked": { from: ["clinics", "doctor", "emergency", "maternity", "theatre"], who: DOCTOR, need: ["patientId", "procedure", "urgency"], makes: ["caseId", "op"], fill: (p, by) => { const s = openStay(real(p.patientId)), v = openVisit(real(p.patientId)); if (s) p.stayId = p.stayId || s.id; if (v) p.visitId = p.visitId || v.id; if (!p.surgeonId && person(by) && S.staff[by]) p.surgeonId = by; }, check: p => inList(p.urgency, ["planned", "urgent", "emergency"], "Urgency") || (S.patients[p.patientId].died ? no("This patient has died") : Object.values(S.cases).some(c => c.patientId === p.patientId && low(c.procedure) === low(p.procedure) && !["cancelled", "back on the ward", "finished"].includes(c.state)) ? no("This operation is already booked") : ""), run: (p, e) => mark(put("cases", p.caseId, Object.assign({ side: "", anaesthesia: "", date: "", time: "", room: "", bloodUnits: 0 }, p, { id: p.caseId, checks: {}, at: e.at, by: e.by, desk: e.desk })), "booked", e), says: p => `Booked theatre: ${p.procedure}${p.side ? `, ${p.side}` : ""} (${p.urgency})` },
  "surgery.listed": { from: ["theatre"], need: ["caseId", "date", "room"], check: p => need(S.cases[p.caseId], ["booked", "listed", "postponed"], "operation"), run: (p, e) => mark(S.cases[p.caseId], "listed", e, { date: p.date, time: p.time || "", room: p.room, order: p.order || null }), says: p => `Put on the list: ${day(p.date)}${p.time ? " " + p.time : ""}, ${p.room}` },
  "surgery.checked": { from: ["theatre", "nursing", "maternity", "doctor", "emergency"], need: ["caseId", "part"], check: p => inList(p.part, CHECKS, "Check") || (["cancelled", "back on the ward", "finished"].includes(S.cases[p.caseId].state) ? no("This operation is over") : ""), run: (p, e) => { S.cases[p.caseId].checks[p.part] = { at: e.at, by: e.by, answers: p.answers || {}, note: p.note || "" }; }, says: p => `Did the ${p.part} check` },
  "surgery.started": { from: ["theatre"], need: ["caseId"], check: p => { const c = S.cases[p.caseId]; return need(c, ["listed", "booked"], "operation") || (!c.checks.consent && !p.consentReason ? no("There is no consent on record. Record it, or say why not") : !c.checks["sign in"] ? no("Do the sign in check first") : ""); }, run: (p, e) => mark(S.cases[p.caseId], "in theatre", e, { startedAt: e.at, consentReason: p.consentReason || "" }), says: () => "Started the operation" },
  "surgery.noted": { from: ["theatre", "maternity"], who: DOCTOR, need: ["caseId", "done"], check: p => need(S.cases[p.caseId], ["in theatre", "recovery"], "operation"), run: (p, e) => { const c = S.cases[p.caseId]; (c.notes = c.notes || []).push(Object.assign({}, p, { at: e.at, by: e.by })); c.note = Object.assign({}, p, { at: e.at, by: e.by }); }, says: p => `Wrote the operation note: ${text(p.done)}` },
  "surgery.ended": { from: ["theatre"], need: ["caseId"], check: p => { const c = S.cases[p.caseId]; return need(c, ["in theatre"], "operation") || (!c.checks["sign out"] ? no("Do the sign out check first") : ""); }, run: (p, e) => { const c = S.cases[p.caseId]; mark(c, "recovery", e, { endedAt: e.at }); charge(e, "op", c.itemId || (c.urgency === "emergency" ? "theatre-emergency" : "theatre-planned"), { patientId: c.patientId, visitId: c.visitId, ref: c.id }); }, says: () => "Finished the operation. In recovery" },
  "surgery.returned": { from: ["theatre", "nursing", "maternity"], need: ["caseId"], check: p => need(S.cases[p.caseId], ["recovery"], "operation") || (!S.cases[p.caseId].note ? no("The operation note isn't written yet") : ""), run: (p, e) => mark(S.cases[p.caseId], "back on the ward", e, { returnedAt: e.at, handoverTo: p.handoverTo || "" }), says: () => "Handed back to the ward after surgery" },
  "surgery.postponed": { from: ["theatre", "doctor"], need: ["caseId", "reason"], check: p => need(S.cases[p.caseId], ["booked", "listed"], "operation"), run: (p, e) => mark(S.cases[p.caseId], "postponed", e, { why: p.reason }), says: p => `Postponed the operation: ${p.reason}` },
  "surgery.cancelled": { from: ["theatre", "doctor", "clinics", "maternity", "emergency"], need: ["caseId", "reason"], check: p => need(S.cases[p.caseId], ["booked", "listed", "postponed"], "operation"), run: (p, e) => mark(S.cases[p.caseId], "cancelled", e, { why: p.reason }), says: p => `Cancelled the operation: ${p.reason}` },
  "blood.issued": { from: ["lab"], who: ["lab"], need: ["requestId", "unitNo", "product"], makes: ["bloodId", "bl"], check: p => S.requests[p.requestId].dept !== "blood" ? no("That isn't a blood request") : Object.values(S.blood).some(b => b.unitNo === p.unitNo && b.state !== "returned") ? no(`Unit ${p.unitNo} is already issued`) : "", run: (p, e) => mark(put("blood", p.bloodId, Object.assign({ group: "" }, p, { id: p.bloodId, patientId: S.requests[p.requestId].patientId, at: e.at, by: e.by })), "issued", e), says: p => `Issued blood unit ${p.unitNo}` },
  "blood.started": { from: ["nursing", "theatre", "emergency", "maternity"], who: GIVE, need: ["bloodId", "witnessId"], check: (p, e) => need(S.blood[p.bloodId], ["issued"], "unit") || (p.witnessId === e.by ? no("The second checker must be another person") : ""), run: (p, e) => mark(S.blood[p.bloodId], "running", e, { witnessId: p.witnessId, startedAt: e.at }), says: p => `Started blood unit ${S.blood[p.bloodId].unitNo}` },
  "blood.ended": { from: ["nursing", "theatre", "emergency", "maternity"], who: GIVE, need: ["bloodId"], check: p => need(S.blood[p.bloodId], ["running", "issued"], "unit"), run: (p, e) => mark(S.blood[p.bloodId], p.returned ? "returned" : p.reaction ? "stopped: reaction" : "finished", e, { reaction: p.reaction || "", ml: p.ml || null }), says: p => `Blood unit ${S.blood[p.bloodId].unitNo}: ${p.returned ? "returned" : p.reaction ? `stopped, ${p.reaction}` : "finished"}` }
});
ENT.witnessId = "staff";

/* Maternity: hand-off 10 */
Object.assign(T, {
  "pregnancy.booked": { from: ["maternity", "clinics", "reception"], need: ["patientId"], makes: ["pregnancyId", "pg"], check: p => S.patients[p.patientId].sex === "M" ? no("Check the patient: recorded as male") : isPregnant(p.patientId) ? no("There is an open pregnancy already") : "", run: (p, e) => mark(put("pregnancies", p.pregnancyId, Object.assign({ gravida: null, para: null, lmp: "", edd: "" }, p, { id: p.pregnancyId, at: e.at, by: e.by, visits: [] })), "antenatal", e), says: () => "Opened the pregnancy record" },
  "pregnancy.seen": { from: ["maternity"], need: ["pregnancyId"], check: p => S.pregnancies[p.pregnancyId].endedAt ? no("This pregnancy is over") : "", run: (p, e) => S.pregnancies[p.pregnancyId].visits.push(Object.assign({}, p, { at: e.at, by: e.by })), says: () => "Antenatal check" },
  "labour.started": { from: ["maternity"], need: ["pregnancyId"], check: p => need(S.pregnancies[p.pregnancyId], ["antenatal"], "pregnancy"), run: (p, e) => mark(S.pregnancies[p.pregnancyId], "in labour", e, { labourAt: e.at }), says: () => "Labour started" },
  "birth.recorded": { from: ["maternity", "theatre"], who: ["midwife", "doctor", "nurse", "clinical officer"], need: ["motherId", "sex", "mode", "outcome"], makes: ["birthId", "br"], fill: p => { p.babyId = p.babyId || uid("pt"); const g = Object.values(S.pregnancies).find(x => x.patientId === real(p.motherId) && !x.endedAt); if (g && !p.pregnancyId) p.pregnancyId = g.id; },
    check: p => inList(p.mode, ["normal", "vacuum", "forceps", "breech", "caesarean"], "How the baby was born") || inList(p.outcome, ["live birth", "stillbirth"], "Outcome") || inList(p.sex, ["F", "M", "?"], "Sex") || (S.patients[p.babyId] ? no("That baby already has a record") : p.weight && !(+p.weight >= 300 && +p.weight <= 7000) ? no("The weight is in grams. Check it") : ""),
    run: (p, e) => { const M = S.patients[p.motherId], at = p.bornAt || e.at, sibs = Object.values(S.patients).filter(x => x.motherId === p.motherId && x.dob === at.slice(0, 10)).length, hno = `SMP-0${S.nextNo++}`; S.hno[hno] = p.babyId;
      put("patients", p.babyId, { name: `Baby ${sibs ? sibs + 1 + " " : ""}of ${M.name}`, sex: p.sex, dob: at.slice(0, 10), bornAt: at, motherId: p.motherId, hno, baby: true, weight: p.weight || null, payer: M.payer || "self", allergy: { status: "not recorded", list: [] }, oldNumbers: [], at: e.at, by: e.by, died: p.outcome === "stillbirth" ? { at, by: e.by, cause: "Stillbirth" } : undefined });
      put("births", p.birthId, Object.assign({ apgar1: null, apgar5: null }, p, { id: p.birthId, patientId: p.motherId, bornAt: at, at: e.at, by: e.by, state: "recorded" })); const g = S.pregnancies[p.pregnancyId]; if (g) { g.babies = (g.babies || []).concat(p.babyId); if (!p.moreToCome) mark(g, "after birth", e, { endedAt: e.at }); } }, says: p => `Recorded a ${p.outcome}, ${p.mode}${p.weight ? `, ${p.weight} g` : ""}` },
  "vaccine.given": { from: ["maternity", "clinics", "nursing", "pharmacy"], amend: true, who: GIVE.concat("pharmacist"), need: ["patientId", "vaccine"], makes: ["vaccineId", "vx"], check: p => S.patients[p.patientId].died ? no("This patient has died") : Object.values(S.vaccines).some(v => v.patientId === p.patientId && low(v.vaccine) === low(p.vaccine) && (v.doseNo || 1) === (p.doseNo || 1)) ? no("This dose is already on the card") : "", run: (p, e) => put("vaccines", p.vaccineId, Object.assign({ doseNo: 1, batch: "" }, p, { id: p.vaccineId, at: e.at, by: e.by })), says: p => `Gave the ${p.vaccine} vaccine` }
});

/* Money: hand-off 12 */
Object.assign(T, {
  "charge.added": { from: ALL, need: ["patientId", "itemId"], makes: ["chargeId", "ch"], run: (p, e) => { const it = S.items[p.itemId], qty = +p.qty || 1, v = p.visitId || (openVisit(p.patientId) || {}).id || null, payer = payerOf(p.patientId, v); put("charges", p.chargeId, { patientId: p.patientId, visitId: v, itemId: p.itemId, name: it.name, qty, price: it.price, amount: it.price * qty, payer, state: payer === "free" || !it.price ? "free" : "owing", ref: p.ref || null, dept: it.dept || it.kind, at: e.at, by: e.by, desk: e.desk }); }, says: p => `Added a charge: ${S.items[p.itemId].name}` },
  "payment.taken": { from: ["cashier"], who: ["cashier", "receptionist"], need: ["patientId", "chargeIds", "method"], makes: ["paymentId", "py"], check: p => { const L = list(p.chargeIds).map(i => S.charges[i]); return !L.length || L.some(c => !c) ? no("Choose what is being paid") : new Set(p.chargeIds).size !== p.chargeIds.length ? no("The same charge is there twice") : L.some(c => c.patientId !== p.patientId) ? no("One of these belongs to another patient") : L.some(c => c.state !== "owing") ? no("One of these isn't owing any more") : inList(p.method, ["cash", "mobile money", "card", "scheme"], "Method"); }, run: (p, e) => { const L = p.chargeIds.map(i => S.charges[i]), n = Object.keys(S.payments).length + 1; put("payments", p.paymentId, Object.assign({}, p, { id: p.paymentId, amount: L.reduce((a, c) => a + c.amount, 0), receiptNo: `R-${String(1200 + n)}`, at: e.at, by: e.by, state: "taken" })); L.forEach(c => Object.assign(c, { state: "paid", paymentId: p.paymentId, stateAt: e.at })); }, says: p => { const y = S.payments[p.paymentId]; return `Took a payment${y ? `: UGX ${y.amount.toLocaleString("en")}, ${y.receiptNo}` : ""}`; } },
  "charge.waived": { from: ["cashier", "admin"], who: ["cashier", "admin"], need: ["chargeIds", "reason"], check: p => list(p.chargeIds).length && list(p.chargeIds).every(i => S.charges[i] && S.charges[i].state === "owing") ? "" : no("Only what is still owing can be waived"), run: (p, e) => p.chargeIds.forEach(i => Object.assign(S.charges[i], { state: "waived", why: p.reason, stateAt: e.at })), says: p => `Waived a charge: ${p.reason}` },
  "charge.refunded": { from: ["cashier"], who: ["cashier"], need: ["chargeIds", "reason"], check: p => list(p.chargeIds).length && list(p.chargeIds).every(i => S.charges[i] && ["paid", "refund due"].includes(S.charges[i].state)) ? "" : no("Only what was paid can be given back"), run: (p, e) => p.chargeIds.forEach(i => Object.assign(S.charges[i], { state: "refunded", why: p.reason, stateAt: e.at })), says: p => `Gave money back: ${p.reason}` },
  "till.closed": { from: ["cashier"], who: ["cashier"], need: ["counted"], makes: ["tillId", "tl"], run: (p, e) => { const last = Object.values(S.tills).pop(), L = Object.values(S.payments).filter(y => y.method === "cash" && (!last || y.at > last.at)), back = Object.values(S.charges).filter(c => c.state === "refunded" && (S.payments[c.paymentId] || {}).method === "cash" && (!last || c.stateAt > last.at)); put("tills", p.tillId, { counted: +p.counted, expected: L.reduce((a, y) => a + y.amount, 0) - back.reduce((a, c) => a + c.amount, 0), payments: L.length, note: p.note || "", at: e.at, by: e.by }); }, says: () => "Closed the till" }
});

/* The patient's phone, notes, tasks, and any other chart */
Object.assign(T, {
  "message.sent": { from: ALL, patient: true, need: ["patientId", "text"], makes: ["messageId", "mg"], run: (p, e) => put("messages", p.messageId, Object.assign({ kind: "message" }, p, { id: p.messageId, dir: String(e.by).startsWith("pt:") ? "from patient" : "to patient", at: e.at, by: e.by, desk: e.desk })), says: p => `Message: ${text(p.text)}` },
  "message.read": { from: ALL, patient: true, need: ["messageId"], check: p => S.messages[p.messageId] ? "" : no("No such message"), run: (p, e) => { S.messages[p.messageId].readAt = e.at; }, says: () => "Read a message" },
  "reading.sent": { from: ["phone"], amend: true, patient: true, need: ["patientId", "kind", "value"], makes: ["readingId", "rd"], run: (p, e) => put("readings", p.readingId, Object.assign({}, p, { id: p.readingId, at: p.takenAt || e.at, by: e.by })), says: p => `Home reading: ${p.kind} ${typeof p.value === "object" ? Object.values(p.value).join("/") : p.value}` },
  "refill.asked": { from: ["phone", "clinics", "reception"], patient: true, need: ["patientId", "rxId"], makes: ["refillId", "rl"], check: p => S.rx[p.rxId].patientId !== p.patientId ? no("That medicine belongs to someone else") : Object.values(S.refills).some(r => r.rxId === p.rxId && r.state === "asked") ? no("Already asked. Wait for the answer") : "", run: (p, e) => mark(put("refills", p.refillId, Object.assign({}, p, { id: p.refillId, medicine: S.rx[p.rxId].medicine, at: e.at, by: e.by })), "asked", e), says: p => `Asked for more ${S.rx[p.rxId].medicine}` },
  "refill.answered": { from: ["clinics", "doctor", "pharmacy"], need: ["refillId", "agreed"], check: p => need(S.refills[p.refillId], ["asked"], "refill"), run: (p, e) => mark(S.refills[p.refillId], p.agreed ? "agreed" : "come in first", e, { note: p.note || "" }), says: p => p.agreed ? "Agreed to the refill" : "Asked the patient to come in first" },
  "note.written": { from: ALL, amend: true, need: ["patientId", "kind", "text"], makes: ["noteId", "nt"], fill: p => { const s = openStay(real(p.patientId)), v = openVisit(real(p.patientId)); if (s) p.stayId = p.stayId || s.id; if (v) p.visitId = p.visitId || v.id; }, run: (p, e) => put("notes", p.noteId, Object.assign({}, p, { id: p.noteId, at: e.at, by: e.by, desk: e.desk })), says: p => `Wrote a note: ${p.kind}` },
  "chart.saved": { from: ALL, need: ["patientId", "kind", "data"], makes: ["chartId", "ct"], check: p => S.charts[p.chartId] && S.charts[p.chartId].patientId !== p.patientId ? no("That chart belongs to another patient") : "", again: true, run: (p, e) => { const o = S.charts[p.chartId]; if (!o) put("charts", p.chartId, Object.assign({ title: "" }, p, { id: p.chartId, at: e.at, by: e.by, desk: e.desk, version: 1, changedAt: e.at, changedBy: e.by })); else Object.assign(o, { data: p.data, title: p.title || o.title, version: o.version + 1, changedAt: e.at, changedBy: e.by }); }, says: p => `Saved ${p.title || p.kind}` },
  "desk.saved": { from: ALL, need: ["key"], run: (p, e) => { S.saved[e.desk + "|" + p.key] = p.value; }, quiet: true, says: p => `Saved ${p.key}` },
  "task.added": { from: ALL, amend: true, need: ["text", "for"], makes: ["taskId", "tk"], run: (p, e) => mark(put("tasks", p.taskId, Object.assign({ patientId: null, due: "" }, p, { id: p.taskId, at: e.at, by: e.by })), "to do", e), says: p => `Added a task for ${p.for}: ${text(p.text)}` },
  "task.done": { from: ALL, need: ["taskId"], check: p => need(S.tasks[p.taskId], ["to do"], "task"), run: (p, e) => mark(S.tasks[p.taskId], "done", e, { doneBy: e.by, note: p.note || "" }), says: p => `Did: ${text(S.tasks[p.taskId].text)}` },
  "handover.given": { from: CARE, need: ["place", "shift", "items"], makes: ["handoverId", "hv"], run: (p, e) => mark(put("handovers", p.handoverId, Object.assign({}, p, { id: p.handoverId, at: e.at, by: e.by, desk: e.desk })), "given", e), says: p => `Gave the ${p.shift} handover for ${p.place}` },
  "handover.taken": { from: CARE, need: ["handoverId"], check: (p, e) => need(S.handovers[p.handoverId], ["given"], "handover") || (S.handovers[p.handoverId].by === e.by ? no("Someone else must take it") : ""), run: (p, e) => mark(S.handovers[p.handoverId], "taken", e, { takenBy: e.by, questions: p.questions || "" }), says: () => "Took the handover" },
  "incident.reported": { from: ALL, need: ["what", "place"], makes: ["incidentId", "ic"], run: (p, e) => mark(put("incidents", p.incidentId, Object.assign({ patientId: null, harm: "" }, p, { id: p.incidentId, at: e.at, by: e.by })), "reported", e), says: p => `Reported an incident at ${p.place}` },
  "incident.closed": { from: ["nursing", "admin"], need: ["incidentId", "learned"], check: p => need(S.incidents[p.incidentId], ["reported"], "incident"), run: (p, e) => mark(S.incidents[p.incidentId], "closed", e, { learned: p.learned }), says: () => "Closed the incident" }
});
/* Putting things right. Nothing is ever deleted: the first entry stays in the log and in the trail. */
Object.assign(T, {
  "record.corrected": { from: ALL, need: ["eventId", "fields", "reason"], fixer: true, says: p => `Corrected an entry: ${p.reason}` },
  "record.voided": { from: ALL, need: ["eventId", "reason"], fixer: true, says: p => `Marked an entry as entered in error: ${p.reason}` }
});
const LOCKED = f => Object.keys(f).filter(k => k in ENT || /Id$/.test(k));
function checkFix(type, p) { const e = byId[p.eventId]; if (!e) return "That entry isn't in the record"; if (!T[e.type] || !T[e.type].amend) return "This kind of entry can't be changed here. Use its own cancel or stop"; if (S.refused[e.id]) return "That entry never took effect"; if (voids[e.id]) return "Already marked as entered in error"; if (type === "record.corrected") { const L = LOCKED(p.fields); if (L.length) return "To move an entry to another patient, mark it as entered in error and write it again"; const probe = clone(e.p); Object.assign(probe, p.fields); const miss = T[e.type].need.filter(k => empty(probe[k])); if (miss.length) return `Still needed: ${miss.join(", ")}`; } return ""; }

/* ── running the log ──────────────────────────────────────────────── */
let seed = [], extra = [], byId = {}, voids = {}, fixes = {}, meta = { epoch: 0, t0: Date.now(), seedV: "" }, lastRaw = null, maxN = 0, anchor = null, cache = {}, subs = [], store = null, storageState = "none", booted = false;
const empty = v => v === undefined || v === null || v === "";
const order = (a, b) => a.n - b.n || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/* the shared checks: used when something is recorded, and again every time the log is read */
function problem(type, p, by, e) {
  const t = T[type]; if (!t) return `There is no event called "${type}"`;
  const miss = t.need.filter(k => empty(p[k])); if (miss.length) return `${type}: ${miss.join(", ")} missing`;
  const mk = t.makes && t.makes[0], loose = t.loose || [];
  for (const k in p) if (k in ENT && ENT[k] && k !== mk && !loose.includes(k) && !empty(p[k]) && !S[ENT[k]][p[k]]) return `No ${WORD[ENT[k]] || k} "${p[k]}" in the record`;
  if (mk && ENT[mk] && p[mk] && S[ENT[mk]][p[mk]] && !t.again) return `${WORD[ENT[mk]]} "${p[mk]}" already exists`;
  if (by !== "system") { const w = person(by); if (!w) return `Nobody called "${by}" on the staff list`; if (w.cadre === "patient" && !t.patient) return "Patients can't do this"; if (w.cadre === "patient" && p.patientId && "pt:" + p.patientId !== "pt:" + real(by.slice(3))) return "Patients can only act for themselves"; if (w.cadre !== "patient" && w.active === false) return `${w.name} is no longer active`; if (t.who && !t.who.includes(w.cadre)) return `${w.name} (${w.role || w.cadre}) can't do this`; }
  if (t.fixer) return checkFix(type, p);
  return t.check ? t.check(p, e) || "" : "";
}
const resolve = p => { for (const k of PTKEYS) if (p[k] && k !== "fromId") p[k] = real(p[k]); return p; };
/* which patient an entry is about, from any id it carries */
function about(p) { if (p.patientId) return p.patientId; if (p.motherId) return p.motherId; if (p.intoId) return p.intoId; for (const k in p) if (ENT[k] && !["wards", "beds", "clinics", "units", "items", "staff"].includes(ENT[k]) && S[ENT[k]][p[k]] && S[ENT[k]][p[k]].patientId) return S[ENT[k]][p[k]].patientId; const c = S.charges[list(p.chargeIds)[0]]; if (c) return c.patientId; const m = S.messages[p.messageId]; return m ? m.patientId : null; }
function apply(e) {
  const t = T[e.type]; if (!t) { S.refused[e.id] = "Unknown event"; return false; }
  if (voids[e.id]) { S.pt[e.id] = about(resolve(clone(e.p))); return false; }
  const p = resolve(fixes[e.id] ? Object.assign(clone(e.p), fixes[e.id]) : clone(e.p));
  let why; try { why = problem(e.type, p, e.by, e); } catch (x) { why = "Couldn't be checked"; }
  if (why) { S.refused[e.id] = why; S.pt[e.id] = about(p); return false; }
  S.pt[e.id] = about(p);
  if (!t.fixer) try { t.run(p, e); } catch (x) { S.refused[e.id] = "Couldn't be applied"; if (g.console) console.error("TH", e.type, x); return false; }
  if (!S.pt[e.id]) S.pt[e.id] = about(p);
  try { S.says = S.says || {}; S.says[e.id] = t.says ? t.says(p) : e.type; } catch (x) { S.says[e.id] = e.type; }
  return true;
}
let baseSnap = null;
function rebuild() {
  byId = {}; voids = {}; fixes = {}; maxN = 0; cache = {};
  const all = seed.concat(extra); for (const e of all) { byId[e.id] = e; if (e.n > maxN) maxN = e.n; }
  let touchesSeed = false;
  for (const e of extra) if (e.type === "record.voided" || e.type === "record.corrected") { const o = byId[e.p.eventId]; if (!o || !T[o.type] || !T[o.type].amend) continue; if (seed.includes(o)) touchesSeed = true; if (e.type === "record.voided") voids[o.id] = { at: e.at, by: e.by, reason: e.p.reason, n: e.n }; else if (!LOCKED(e.p.fields).length) fixes[o.id] = Object.assign({}, fixes[o.id], e.p.fields); }
  /* the start of the day never changes, so keep a copy of it instead of working it out again */
  if (!touchesSeed && baseSnap) S = JSON.parse(baseSnap);
  else { S = blank(); for (const e of seed) apply(e); if (!touchesSeed) baseSnap = JSON.stringify(S); }
  /* a fixer is valid by the time it is read back, because its target is known: apply directly */
  for (const e of extra) if (T[e.type] && T[e.type].fixer) { S.pt[e.id] = S.pt[e.p.eventId] || null; (S.says = S.says || {})[e.id] = T[e.type].says(e.p); } else apply(e);
  for (const e of extra) if (T[e.type] && T[e.type].fixer) S.pt[e.id] = S.pt[e.p.eventId] || null;
  reanchor();
}
function reanchor() { anchor = { at: ms(START), real: meta.t0 }; for (const e of extra) if (e.real >= anchor.real) anchor = { at: ms(e.type === "clock.moved" && !S.refused[e.id] ? e.p.to : e.at), real: e.real }; }
function now() { if (!anchor) return START; return iso(anchor.at + Math.max(0, Math.min(Date.now() - anchor.real, IDLE))); }

/* ── saving, and keeping open tabs in step ────────────────────────────
   Each tab holds a set of events that only grows, so two tabs that write at the same moment
   both end with every event: whoever hears the other's write adds what is missing and saves again. */
function openStore() { try { const s = g.localStorage; s.setItem("th.t", "1"); s.removeItem("th.t"); return s; } catch (x) { return null; } }
function readStore() { try { return store && store.getItem(KEY); } catch (x) { return null; } }
function save() { if (!store) return; const raw = JSON.stringify({ v: 1, epoch: meta.epoch, t0: meta.t0, seedV: meta.seedV, ev: extra }); try { store.setItem(KEY, raw); lastRaw = raw; storageState = "saved"; } catch (x) { storageState = "full"; } }
/* returns the events that are new to this tab, or null if nothing changed */
function pull(raw) {
  if (raw === undefined) raw = readStore(); if (!raw || raw === lastRaw) return null;
  let d; try { d = JSON.parse(raw); } catch (x) { return null; } if (!d || !Array.isArray(d.ev)) return null;
  if (d.seedV !== meta.seedV) { if (d.epoch > meta.epoch && booted) { storageState = "old page"; return null; } return null; }
  if (d.epoch > meta.epoch) { meta.epoch = d.epoch; meta.t0 = d.t0; extra = d.ev.sort(order); lastRaw = raw; rebuild(); return "all"; }
  if (d.epoch < meta.epoch) { save(); return null; }
  lastRaw = raw; const have = new Set(extra.map(e => e.id)), fresh = d.ev.filter(e => !have.has(e.id)).sort(order), theirs = new Set(d.ev.map(e => e.id)), missing = extra.some(e => !theirs.has(e.id));
  if (fresh.length) { const last = extra.length ? extra[extra.length - 1] : null, inOrder = !fresh.some(e => T[e.type] && T[e.type].fixer) && (!last || order(last, fresh[0]) < 0); extra = extra.concat(fresh); if (inOrder) { for (const e of fresh) { byId[e.id] = e; if (e.n > maxN) maxN = e.n; apply(e); } cache = {}; reanchor(); } else { extra.sort(order); rebuild(); } }
  if (missing) save();
  return fresh.length ? fresh : null;
}
function tell(evs, remote) { cache = {}; for (const s of subs.slice()) { if (s.t === "change") { call(s, evs === "all" ? null : evs[evs.length - 1], remote); continue; } if (evs === "all") { if (s.t === "*" || s.t === "reset") call(s, { type: "reset" }, remote); continue; } for (const e of evs) if (s.t === "*" || s.t === e.type || (s.t.endsWith(".*") && e.type.startsWith(s.t.slice(0, -1)))) call(s, e, remote); } }
function call(s, e, remote) { try { s.fn(e ? clone(e) : null, { remote: !!remote }); } catch (x) { if (g.console) console.error(x); } }
function sync() { const r = pull(); if (r) tell(r, true); return !!r; }

/* ── recording something ──────────────────────────────────────────── */
function prepare(type, payload, by) { const t = T[type]; if (!t) throw new THError(`There is no event called "${type}". See contract.md`); const p = resolve(clone(payload || {})); if (t.makes && empty(p[t.makes[0]])) p[t.makes[0]] = uid(t.makes[1]); if (t.fill) t.fill(p, by); return JSON.parse(JSON.stringify(p)); }
function whoNow(o) { const m = o && o.by ? { id: o.by } : TH.me(); return m ? m.id : null; }
function can(type, payload, o) { try { const by = whoNow(o); if (!by) return "Sign in first"; const p = prepare(type, payload, by); return problem(type, p, by, { at: now(), by, desk: (o && o.desk) || TH.desk }); } catch (x) { if (x instanceof THError) return x.message; throw x; } }
function emit(type, payload, o) {
  if (!booted) throw new THError("Load core/cast.js before recording anything");
  o = o || {}; const r = pull(); if (r) tell(r, true);
  const by = whoNow(o); if (!by) throw new THError("Sign in first");
  const p = prepare(type, payload, by), at = now(), desk = o.desk || TH.desk || "front";
  const e = { id: uid("e"), n: maxN + 1, type, at, by, desk, real: Date.now(), p };
  const why = problem(type, p, by, e); if (why) throw new THError(why);
  extra.push(e); byId[e.id] = e; maxN = e.n;
  if (T[type].fixer) rebuild(); else { apply(e); reanchor(); }
  save(); cache = {}; tell([e], false); return clone(e);
}

/* ── views ────────────────────────────────────────────────────────── */
function TH_age(P, at) { if (!P) return null; if (P.dob && /^\d{4}-\d\d-\d\d/.test(P.dob)) { const n = anchor ? now() : START, d = (at || n).slice(0, 10); let a = +d.slice(0, 4) - +P.dob.slice(0, 4); if (d.slice(5) < P.dob.slice(5, 10)) a--; return a; } return empty(P.age) ? null : +P.age; }
const isPregnant = pid => Object.values(S.pregnancies).some(x => x.patientId === pid && !x.endedAt);
const match = (o, f) => { if (typeof f === "function") return f(o); for (const k in f) { const v = f[k]; if (v === undefined) continue; if (Array.isArray(v) ? !v.includes(o[k]) : o[k] !== v) return false; } return true; };
function view(col) { return f => { if (f && f.patientId) f = Object.assign({}, f, { patientId: real(f.patientId) }); const L = cache[col] || (cache[col] = Object.values(S[col])); return clone(f ? L.filter(o => match(o, f)) : L); }; }
const one = col => id => clone(S[col][id]) || null;

const LEVEL = { 1: "Red", 2: "Orange", 3: "Yellow", 4: "Green", 5: "Green" };
const TH = g.TH = {
  version: VERSION, Error: THError, desk: "front", types: () => Object.keys(T).map(k => ({ type: k, need: T[k].need.slice(), makes: T[k].makes ? T[k].makes[0] : null, from: T[k].from === ALL ? ["any"] : T[k].from.slice(), who: T[k].who ? T[k].who.slice() : null, amend: !!T[k].amend })),
  emit, can, sync, uid,
  on(type, fn) { const s = { t: type, fn }; subs.push(s); return () => { subs = subs.filter(x => x !== s); }; },
  now, time, day, when, ago, plus, ms, iso, start: START, today: () => now().slice(0, 10),
  storage: () => store ? storageState : "none",

  /* called once by cast.js with the start of the day: [type, at, by, desk, payload] */
  boot(rows, seedV) {
    if (booted) return; meta.seedV = VERSION.split(".")[0] + "|" + seedV;
    seed = rows.map((r, i) => { const mk = (T[r[0]] || {}).makes, p = r[4]; if (mk && empty(p[mk[0]])) p[mk[0]] = `${mk[1]}-s${i + 1}`; return { id: "s" + (i + 1), n: i + 1, type: r[0], at: r[1], by: r[2], desk: r[3], p }; });
    store = openStore(); const raw = readStore(); let d = null; try { d = raw && JSON.parse(raw); } catch (x) { d = null; }
    if (d && d.seedV === meta.seedV && Array.isArray(d.ev)) { meta.epoch = d.epoch; meta.t0 = d.t0; extra = d.ev.sort(order); lastRaw = raw; storageState = "saved"; rebuild(); }
    else { if (d) TH.startedAgain = true; meta.epoch = Date.now(); meta.t0 = Date.now(); extra = []; rebuild(); save(); }
    booted = true;
    if (g.addEventListener) { g.addEventListener("storage", ev => { if (ev.key === KEY && ev.newValue) { const r = pull(ev.newValue); if (r) tell(r, true); } if (ev.key === KEY && !ev.newValue || ev.key === null) save(); }); g.addEventListener("pageshow", sync); if (g.document) g.document.addEventListener("visibilitychange", () => { if (!g.document.hidden) sync(); }); }
  },
  /* "Start the day again": every open tab goes back to 10:30 */
  reset() { meta.epoch = Math.max(Date.now(), meta.epoch + 1); meta.t0 = Date.now(); extra = []; rebuild(); save(); tell("all", false); },
  skip(minutes) { return emit("clock.moved", { to: plus(now(), minutes) }); },

  /* who is working. Each desk remembers its own person; the front door can set one for every desk they work at. */
  open(desk) { TH.desk = desk; return TH.me(); },
  me() { const id = who()[TH.desk]; if (id && String(id).startsWith("pt:")) return clone(person(id)); if (id && S.staff[id] && S.staff[id].active !== false) return clone(S.staff[id]); const f = (S.hospital.first || {})[TH.desk]; return f ? clone(person(f)) : clone(Object.values(S.staff).find(s => list(s.desks).includes(TH.desk) && s.active !== false)) || null; },
  signIn(id, desk) { const w = person(id); if (!w) throw new THError(`Nobody called "${id}" on the staff list`); const m = who(), d = desk || TH.desk; if (d === "front") list(w.desks).forEach(x => m[x] = id); m[d] = id; keep(m); emit("staff.signedIn", {}, { by: String(id).startsWith("pt:") ? "system" : id, desk: d }); return clone(w); },

  hospital: () => clone(S.hospital), feature: k => S.features[k] !== false, features: () => clone(S.features),
  patients: f => view("patients")(f).filter(p => !p.mergedInto), patient(id) { const P = S.patients[real(id)]; if (!P) return null; const o = clone(P); o.age = TH_age(P); o.ageText = TH.ageText(P); o.pregnant = isPregnant(P.id); return o; },
  find(q) { q = low(q).trim(); if (!q) return []; const w = q.split(/\s+/); return TH.patients().filter(p => { const h = low([p.name, p.hno, p.phone, p.knownAs, ...(p.oldNumbers || [])].join(" ")); return w.every(x => h.includes(x)); }).slice(0, 30); },
  age: id => TH_age(typeof id === "string" ? S.patients[real(id)] : id),
  ageText(P) { if (typeof P === "string") P = S.patients[real(P)]; if (!P) return ""; if (P.dob) { const d = Math.floor((ms(now()) - ms(P.bornAt || P.dob)) / 864e5); if (d < 1) return "born today"; if (d < 60) return `${d} days`; if (d < 730) return `${Math.floor(d / 30.44)} months`; } const a = TH_age(P); return a === null ? "age not known" : (P.unknown || P.ageAbout ? "about " : "") + a; },
  allergyText(id) { const P = S.patients[real(id)]; if (!P) return ""; const A = P.allergy; return A.list.length ? A.list.map(a => a.substance + (a.reaction ? ` (${a.reaction})` : "")).join(", ") : A.status === "none known" ? "No known allergies" : "Allergies not recorded"; },
  allergyClash: (id, medicine) => clash(S.patients[real(id)], medicine),
  visit(pid) { return clone(openVisit(real(pid))); }, stay(pid) { return clone(openStay(real(pid))); },
  where(pid) { pid = real(pid); const P = S.patients[pid]; if (!P) return ""; if (P.died) return "Died"; const c = Object.values(S.cases).find(c => c.patientId === pid && ["in theatre", "recovery"].includes(c.state)); if (c) return c.state === "recovery" ? "Recovery" : c.room || "Theatre"; const s = openStay(pid); if (s && s.bedId) return `${S.wards[s.wardId].name}, ${S.beds[s.bedId].name}`; const v = openVisit(pid); if (v) return v.place ? (v.queue === "emergency" ? `Emergency, ${v.place}` : v.place) : v.room || (v.queue ? TH.queueName(v.queue) : "In the hospital"); if (P.motherId && (Date.parse(now() + "Z") - ms(P.dob)) < 28 * 864e5) return TH.where(P.motherId) && TH.where(P.motherId) !== "Not in the hospital" ? `With mother: ${TH.where(P.motherId)}` : "Not in the hospital"; return "Not in the hospital"; },
  queueName(q) { return !q ? "" : q === "triage" ? "triage" : q === "emergency" ? "Emergency" : q === "maternity" ? "Maternity" : q === "admission" ? "planned admission" : q.startsWith("clinic:") ? (S.clinics[q.slice(7)] || {}).name || "clinic" : q; },
  levelWord: n => LEVEL[n] || "Not triaged",
  queue(q) { return TH.visits(v => !v.closedAt && v.queue === q && v.state !== "waiting for a bed").sort((a, b) => (a.level || 9) - (b.level || 9) || (a.at < b.at ? -1 : 1)); },
  wardList(wardId) { return TH.stays(s => s.wardId === wardId && s.bedId && !s.leftAt).sort((a, b) => (S.beds[a.bedId].order || 0) - (S.beds[b.bedId].order || 0)); },
  latestObs(pid) { return TH.obs({ patientId: pid }).sort((a, b) => a.at < b.at ? 1 : -1)[0] || null; },
  news2, rxLine(r) { return [r.medicine, r.form, r.dose, r.route, r.kind === "once" ? "once only" : r.freq, r.days ? `for ${r.days} days` : ""].filter(Boolean).join(" "); },
  canGive: rxId => S.rx[rxId] ? canGive(S.rx[rxId]) : "No such prescription",
  /* medicines due on a day, worked out from each prescription's times and what was recorded */
  due(f) { f = f || {}; const d = f.date || now().slice(0, 10), out = []; for (const r of Object.values(S.rx)) { if (["take home", "outpatient"].includes(r.kind) || !["active", "held"].includes(r.status) && !Object.values(S.doses).some(x => x.rxId === r.id && (x.due || x.at).slice(0, 10) === d)) continue; if (f.patientId && r.patientId !== real(f.patientId)) continue; if (f.rxId && r.id !== f.rxId) continue; const s = openStay(r.patientId); if (f.wardId && (!s || s.wardId !== f.wardId)) continue; const times = r.kind === "once" ? [r.start.slice(11, 16)] : r.kind === "as needed" ? [] : r.times; for (const t of times) { const due = `${d}T${t}:00`; if (due < r.start.slice(0, 16) || (r.stop && due > (r.stop.length === 10 ? r.stop + "T23:59" : r.stop)) || (r.days && due >= plus(r.start, r.days * 1440)) || (r.kind === "once" && r.start.slice(0, 10) !== d)) continue; const x = Object.values(S.doses).find(x => x.rxId === r.id && (x.due === due || (r.kind === "once" && !x.due))); if (!x && !["active", "held"].includes(r.status)) continue; out.push({ rxId: r.id, patientId: r.patientId, medicine: r.medicine, dose: r.dose, route: r.route, kind: r.kind, due, state: x ? x.state : r.status === "held" ? "on hold" : "due", doseId: x ? x.id : null, at: x ? x.at : null, by: x ? x.by : null, minutes: Math.round((ms(now()) - ms(due)) / 60000), blocked: x ? "" : canGive(r) }); } } return out.sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0); },
  summaries: pid => clone(Object.keys(S.saved).filter(k => k.startsWith("summary|")).map(k => S.saved[k]).filter(y => real(y.patientId) === real(pid) && !y.undone)), summary: id => clone(S.saved["summary|" + id]) || null,
  /* what is still open before someone goes home. Information only: nothing here blocks. */
  stillOpen(pid) { pid = real(pid); const o = [], R = Object.values(S.requests).filter(r => r.patientId === pid && REQ_OPEN.includes(r.state)), X = Object.values(S.results).filter(r => r.patientId === pid && r.state === "to review"), C = Object.values(S.calls).filter(c => c.patientId === pid && c.state !== "closed"), H = Object.values(S.rx).filter(r => r.patientId === pid && r.kind === "take home" && r.status === "active" && r.state !== "collected"), K = Object.values(S.consults).filter(c => c.patientId === pid && ["asked", "accepted"].includes(c.state)), b = TH.owing(pid); if (R.length) o.push({ key: "requests", n: R.length, text: `${R.length} test${R.length > 1 ? "s" : ""} not back` }); if (X.length) o.push({ key: "results", n: X.length, text: `${X.length} result${X.length > 1 ? "s" : ""} not reviewed` }); if (C.length) o.push({ key: "calls", n: C.length, text: `${C.length} open call${C.length > 1 ? "s" : ""}` }); if (K.length) o.push({ key: "consults", n: K.length, text: `${K.length} consult${K.length > 1 ? "s" : ""} not answered` }); if (H.length) o.push({ key: "takeHome", n: H.length, text: `${H.length} medicine${H.length > 1 ? "s" : ""} to take home not collected` }); if (b) o.push({ key: "owing", n: 1, text: `UGX ${b.toLocaleString("en")} still owing` }); return o; },
  owing: pid => Object.values(S.charges).filter(c => c.patientId === real(pid) && c.state === "owing").reduce((a, c) => a + c.amount, 0),
  /* is this request, prescription or visit paid? It never blocks care. */
  paid(ref) { const L = Object.values(S.charges).filter(c => c.ref === ref && c.state !== "cancelled"); return !L.length ? "no charge" : L.some(c => c.state === "owing") ? "owing" : L.some(c => c.state === "refund due") ? "refund due" : L.some(c => c.state === "paid") ? "paid" : L.some(c => c.state === "refunded") ? "refunded" : L.every(c => c.state === "free") ? "free" : "waived"; },
  price: itemId => S.items[itemId] ? S.items[itemId].price : null, item: one("items"),
  chart(pid, kind) { return TH.charts({ patientId: pid, kind }).pop() || null; },
  saved: (key, desk) => clone(S.saved[(desk || TH.desk) + "|" + key]),
  save: (key, value) => emit("desk.saved", { key, value }),
  person: id => clone(person(id)) || { id, name: id === "system" ? "Tether" : "Not known", role: "", cadre: "" }, name: id => (person(id) || {}).name || (id === "system" ? "Tether" : ""),
  onDuty(f) { f = f || {}; const d = (f.date || now().slice(0, 10)); return Object.values(S.rota).filter(r => r.date === d && match(Object.assign({}, S.staff[r.staffId], r), Object.assign({}, f, { date: undefined }))).map(r => Object.assign(clone(S.staff[r.staffId]), { shift: r.shift, wardId: r.wardId || (S.staff[r.staffId] || {}).wardId })); },

  /* who did what, when, on which desk. Newest first. */
  audit(f) { f = f || {}; const pid = f.patientId ? real(f.patientId) : null, out = []; const L = f.fromStart === false ? extra : seed.concat(extra);
    for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; if (T[e.type] && T[e.type].quiet && !f.all) continue; if (pid && S.pt[e.id] !== pid && e.p.babyId !== pid) continue; if (f.staffId && e.by !== f.staffId) continue; if (f.desk && e.desk !== f.desk) continue; if (f.type && e.type !== f.type) continue; if (f.since && e.at < f.since) continue; const w = person(e.by) || {}, t = T[e.type];
      out.push({ id: e.id, at: e.at, by: e.by, who: w.name || (e.by === "system" ? "Tether" : e.by), role: w.role || "", desk: e.desk, type: e.type, text: (S.says || {})[e.id] || (t ? voidText(t, e) : e.type), patientId: S.pt[e.id] || null, seed: i < seed.length && f.fromStart !== false, refused: S.refused[e.id] || "", voided: voids[e.id] ? voids[e.id].reason : "", corrected: fixes[e.id] ? Object.keys(fixes[e.id]) : null, wrongDesk: t && t.from !== ALL && !t.from.includes(e.desk) && e.desk !== "import", amend: !!(t && t.amend) && !voids[e.id] && !S.refused[e.id] }); if (f.limit && out.length >= f.limit) break; } return out; },
  log: () => clone(seed.concat(extra)), event: id => clone(byId[id]) || null, refused: () => clone(S.refused), size: () => ({ seed: seed.length, added: extra.length }), check: () => { const before = JSON.stringify(S); rebuild(); return before === JSON.stringify(S); }
};
function voidText(t, e) { try { return t.says(resolve(clone(e.p))); } catch (x) { return e.type; } }
/* TH.visits(), TH.beds({wardId}), TH.requests({dept:"lab", state:["sent","accepted"]}), TH.rx(r => ...) and so on. Always copies: changing them changes nothing. */
for (const c of COLS) if (!TH[c]) TH[c] = view(c);
TH.prescriptions = TH.rx; TH.surgery = TH.cases;
TH.one = (col, id) => S[col] ? clone(S[col][id]) || null : null;
/* who is signed in belongs to this tab; the last person at each desk is also remembered for the next tab */
let memMe = null;
function who() { if (memMe) return memMe; for (const s of ["sessionStorage", "localStorage"]) try { const m = JSON.parse(g[s].getItem(ME)); if (m) return memMe = m; } catch (x) { } return memMe = {}; }
function keep(m) { memMe = m; for (const s of ["sessionStorage", "localStorage"]) try { g[s].setItem(ME, JSON.stringify(m)); } catch (x) { } }
if (typeof module !== "undefined" && module.exports) module.exports = TH;
})(typeof window !== "undefined" ? window : globalThis);
