/* Tether Hospital: the desks, and the six patient walks.
   DESKS: one entry per desk. count() is the number on the front door: what is waiting for that desk now.
   WALKS: each step says which desk, who does it, what to do, and which events prove it is done. The front door,
   the walk bar and core/checks/walks.js all read this one list. */
(function (g) {
"use strict";
const TH = g.TH, today = () => TH.today(), n = (c, f) => TH[c](f).length;
const LAB_OPEN = ["sent", "accepted", "sample collected", "sample received", "in progress", "part resulted"];
const DESKS = [
  { id: "reception", name: "Reception", icon: "users", about: "Register, find and check in patients", count: () => n("bookings", b => b.date === today() && ["booked", "confirmed"].includes(b.state)), what: "expected today" },
  { id: "nursing", name: "Nursing", icon: "heart", about: "Triage, ward lists, observations, medicines", count: () => TH.queue("triage").length + n("stays", s => s.state === "bed requested" || s.state === "moving"), what: "to triage or bring in" },
  { id: "doctor", name: "Doctor", icon: "steth", about: "Ward patients, results, orders, discharge", count: () => n("results", { state: "to review" }) + n("calls", { state: "raised" }), what: "results and calls" },
  { id: "emergency", name: "Emergency", icon: "alert", about: "The emergency board, resus and admissions", count: () => TH.queue("emergency").length, what: "in the unit" },
  { id: "clinics", name: "Clinics", icon: "clinic", about: "Clinic lines, reviews and bookings", count: () => n("visits", v => !v.closedAt && (v.queue || "").startsWith("clinic:")), what: "in clinic now" },
  { id: "theatre", name: "Theatre", icon: "scissors", about: "Bookings, the list, checks and notes", count: () => n("cases", { state: ["booked", "listed", "in theatre", "recovery"] }), what: "operations open" },
  { id: "maternity", name: "Maternity", icon: "baby", about: "Antenatal, labour, birth and postnatal", count: () => n("pregnancies", { state: "in labour" }) + TH.queue("maternity").length, what: "in labour or waiting" },
  { id: "lab", name: "Laboratory", icon: "flask", about: "Samples, results and critical calls", count: () => n("requests", { dept: ["lab", "blood"], state: LAB_OPEN }), what: "requests open" },
  { id: "imaging", name: "Imaging", icon: "scan", about: "X-ray, ultrasound, CT and reports", count: () => n("requests", r => r.dept === "imaging" && !["resulted", "cancelled"].includes(r.state)), what: "requests open" },
  { id: "pharmacy", name: "Pharmacy", icon: "pill", about: "Check, dispense and restock wards", count: () => n("rx", r => r.status === "active" && ["sent to pharmacy", "checked"].includes(r.state)) + n("stock", { state: "asked" }), what: "to check or dispense" },
  { id: "cashier", name: "Cashier", icon: "cash", about: "Charges, payments and receipts", count: () => new Set(TH.charges({ state: "owing" }).map(c => c.patientId)).size, what: "patients owing" },
  { id: "phone", name: "Patient's phone", icon: "phone", about: "Bookings, messages, results and medicines", count: () => n("messages", m => m.dir === "to patient" && !m.readAt && !m.withdrawn), what: "unread messages" },
  { id: "admin", name: "Hospital admin", icon: "gear", about: "Staff, rota, beds, prices and the trail", count: () => TH.onDuty().length, what: "staff on today" }
];

/* need: events that must have happened for this patient, counted across the walk. see: true once the record shows it, with nothing to press.
   as: who does it. at: the page of that desk. The words never carry a dose: the prescriber writes it. */
const WALKS = [
  { id: 1, name: "Walk-in with chest pain", about: "Reception to emergency, a ward, home and follow-up", newPatient: "known", steps: [
    { desk: "reception", at: "new", as: "re1", text: "Register someone new and check them in to triage", need: ["patient.registered", "visit.opened"] },
    { desk: "nursing", at: "triage", as: "nu4", text: "Take observations, then triage to Emergency", need: ["obs.recorded", "visit.triaged"] },
    { desk: "emergency", at: "board", as: "EB", text: "Start seeing them. Ask for bloods and a chest X-ray, and prescribe a first dose", need: ["visit.seen", "request.made", "request.made", "rx.prescribed"] },
    { desk: "emergency", at: "nurse", as: "nu5", text: "Take the sample and give the medicine", need: ["sample.collected", "dose.given"] },
    { desk: "lab", at: "work", as: "la1", text: "Receive the sample and send the result", need: ["sample.received", "result.released"] },
    { desk: "imaging", at: "work", as: "ra3", text: "Do the X-ray and send the report", need: ["request.started", "result.released"] },
    { desk: "emergency", at: "board", as: "EB", text: "Read both results and admit to a medical ward", need: ["result.seen", "result.seen", "admit.decided"] },
    { desk: "nursing", at: "beds", as: "nu2", text: "Accept them, choose a bed and bring them in", need: ["stay.accepted", "stay.arrived"] },
    { desk: "doctor", at: "ward", as: "K", text: "Prescribe medicines to take home and sign the discharge with a follow-up clinic", need: ["rx.prescribed", "discharge.signed"] },
    { desk: "pharmacy", at: "work", as: "ph1", text: "Check, dispense and hand over the take-home medicines", need: ["rx.checked", "rx.dispensed", "rx.collected"] },
    { desk: "nursing", at: "beds", as: "nu2", text: "See them off the ward", need: ["stay.left"] },
    { desk: "clinics", at: "bookings", as: "re3", text: "See the follow-up on the clinic's list", see: pid => TH.bookings({ patientId: pid }).length > 0 },
    { desk: "phone", at: "home", as: "patient", text: "Read the visit summary and confirm the follow-up", need: ["message.read", "booking.confirmed"] }] },
  { id: 2, name: "Diabetes clinic regular", about: "Books on the phone, seen, tested, paid and booked again", pid: "wk2", steps: [
    { desk: "phone", at: "bookings", as: "patient", text: "Book the diabetes clinic for today", need: ["booking.made"] },
    { desk: "reception", at: "today", as: "re1", text: "Check them in from the booking", need: ["visit.opened"] },
    { desk: "clinics", at: "line", as: "nu12", text: "Take the clinic nurse's observations", need: ["obs.recorded"] },
    { desk: "clinics", at: "line", as: "X", text: "Call them in and ask for a blood test", need: ["visit.called", "visit.seen", "request.made"] },
    { desk: "lab", at: "work", as: "la1", text: "Take the sample, receive it and send the result", need: ["sample.collected", "sample.received", "result.released"] },
    { desk: "clinics", at: "line", as: "X", text: "Review the result and prescribe", need: ["result.seen", "rx.prescribed"] },
    { desk: "pharmacy", at: "work", as: "ph1", text: "Check and dispense", need: ["rx.checked", "rx.dispensed"] },
    { desk: "cashier", at: "owing", as: "ca1", text: "Take the payment", need: ["payment.taken"] },
    { desk: "pharmacy", at: "work", as: "ph1", text: "Hand the medicines over", need: ["rx.collected"] },
    { desk: "clinics", at: "line", as: "X", text: "Book the next visit and finish this one", need: ["booking.made", "visit.closed"] }] },
  { id: 3, name: "Woman in labour", about: "Labour ward, emergency caesarean, baby's record, postnatal", pid: "wk3", steps: [
    { desk: "reception", at: "find", as: "re1", text: "Check them in to maternity", need: ["visit.opened"] },
    { desk: "maternity", at: "waiting", as: "mi1", text: "Examine them, record that labour has started and admit to the labour ward", need: ["pregnancy.seen", "labour.started", "admit.decided"] },
    { desk: "maternity", at: "beds", as: "mi1", text: "Give them a bed on the labour ward", need: ["stay.accepted", "stay.arrived"] },
    { desk: "maternity", at: "labour", as: "ob2", text: "Book an emergency caesarean", need: ["surgery.booked"] },
    { desk: "theatre", at: "list", as: "ob2", text: "Put it on the list, record consent and the sign in, and start", need: ["surgery.listed", "surgery.checked", "surgery.checked", "surgery.started"] },
    { desk: "theatre", at: "list", as: "ob2", text: "Record the birth. The baby gets a record", need: ["birth.recorded"] },
    { desk: "theatre", at: "list", as: "ob2", text: "Sign out, write the note, finish, and send back to the ward", need: ["surgery.checked", "surgery.noted", "surgery.ended", "surgery.returned"] },
    { desk: "maternity", at: "labour", as: "mi1", text: "Ask to move them to the maternity ward", need: ["stay.moveAsked"] },
    { desk: "maternity", at: "beds", as: "mi2", text: "Accept them on the maternity ward and bring them in", need: ["stay.accepted", "stay.arrived"] },
    { desk: "maternity", at: "babies", as: "mi2", text: "Give the baby's first vaccine and book the postnatal clinic", need: ["vaccine.given", "booking.made"], baby: true }] },
  { id: 4, name: "Planned operation", about: "Surgical clinic, checks, theatre, recovery, ward and home", pid: "wk4", steps: [
    { desk: "reception", at: "today", as: "re1", text: "Check them in from the booking", need: ["visit.opened"] },
    { desk: "clinics", at: "line", as: "su1", text: "See them, book the operation and admit to the surgical ward", need: ["visit.seen", "surgery.booked", "admit.decided"] },
    { desk: "nursing", at: "beds", as: "nu13", text: "Accept them and bring them in", need: ["stay.accepted", "stay.arrived"] },
    { desk: "theatre", at: "list", as: "su1", text: "Put it on the list and record consent", need: ["surgery.listed", "surgery.checked"] },
    { desk: "nursing", at: "ward", as: "nu13", text: "Do the check before surgery", need: ["surgery.checked"] },
    { desk: "theatre", at: "list", as: "su1", text: "Sign in, start, sign out, write the note and finish", need: ["surgery.checked", "surgery.started", "surgery.checked", "surgery.noted", "surgery.ended"] },
    { desk: "theatre", at: "list", as: "th1", text: "Hand back to the ward from recovery", need: ["surgery.returned"] },
    { desk: "nursing", at: "ward", as: "nu13", text: "Take observations after surgery", need: ["obs.recorded"] },
    { desk: "doctor", at: "ward", as: "su2", text: "Sign the discharge", need: ["discharge.signed"] },
    { desk: "nursing", at: "beds", as: "nu13", text: "See them off the ward", need: ["stay.left"] }] },
  { id: 5, name: "Unknown and unconscious", about: "Resus, scan, intensive care, then a name", newPatient: "unknown", steps: [
    { desk: "emergency", at: "new", as: "nu5", text: "Register an unknown patient", need: ["patient.registered", "visit.opened"] },
    { desk: "emergency", at: "triage", as: "nu5", text: "Take observations and triage", need: ["obs.recorded", "visit.triaged"] },
    { desk: "emergency", at: "board", as: "EB", text: "Move to resus, start, and ask for a head scan", need: ["visit.placed", "visit.seen", "request.made"] },
    { desk: "imaging", at: "work", as: "ra2", text: "Do the scan and send a critical report", need: ["request.started", "result.released"] },
    { desk: "emergency", at: "board", as: "EB", text: "Answer the critical call, review the result and admit", need: ["call.acknowledged", "result.seen", "admit.decided"] },
    { desk: "nursing", at: "beds", as: "nu16", text: "Accept them and bring them in", need: ["stay.accepted", "stay.arrived"] },
    { desk: "reception", at: "unknown", as: "re1", text: "The family arrives. Record who the patient is", need: ["patient.identified"] },
    { desk: "nursing", at: "ward", as: "nu16", text: "See the name on the ward list", see: pid => TH.patient(pid) && !TH.patient(pid).unknown }] },
  { id: 6, name: "Critical result at night", about: "The lab phones, the doctor acts, the nurse gives, pharmacy restocks", pid: "p9", steps: [
    { desk: "lab", at: "work", as: "la2", text: "Receive the potassium sample and send a critical result", need: ["sample.received", "result.released"] },
    { desk: "lab", at: "calls", as: "la2", text: "Phone the ward and record who read it back", need: ["call.phoned"] },
    { desk: "doctor", at: "inbox", as: "P", text: "Answer the call, review the result and prescribe", need: ["call.acknowledged", "result.seen", "rx.prescribed"] },
    { desk: "nursing", at: "medicines", as: "nu3", text: "Give the medicine", need: ["dose.given"] },
    { desk: "nursing", at: "stock", as: "nu3", text: "Ask pharmacy to replace what was used", need: ["stock.asked"], ward: true },
    { desk: "pharmacy", at: "stock", as: "ph2", text: "Send the stock to the ward", need: ["stock.supplied"], ward: true },
    { desk: "nursing", at: "handover", as: "nu3", text: "Hand over to the morning team", need: ["handover.given"], ward: true },
    { desk: "nursing", at: "handover", as: "nu1", text: "The morning nurse takes the handover", need: ["handover.taken"], ward: true },
    { desk: "doctor", at: "ward", as: "L", text: "The morning team sees what happened in the night", see: pid => TH.results({ patientId: pid, state: "reviewed" }).some(r => r.critical) }] }
];
/* which patient a walk is about. New patients: the latest one registered since the day started. */
function walkPatient(w) {
  if (w.pid) return w.pid;
  const L = TH.audit({ type: "patient.registered", fromStart: false }).filter(e => !e.refused).map(e => TH.patient(e.patientId)).filter(p => p && !p.baby && !!p.wasUnknown === (w.newPatient === "unknown"));
  return L.length ? L[0].id : null;
}
/* a walk's steps with done: true or false, worked out from the log. Ward steps are not about one patient, so they count for anyone. */
function walk(id) {
  const w = WALKS.find(x => x.id === +id); if (!w) return null; const pid = walkPatient(w), had = {}, want = {};
  const babies = pid ? TH.patients({ motherId: pid }).map(p => p.id) : [];
  const count = (type, st) => { const k = type + (st.ward ? "|w" : ""); if (had[k] === undefined) had[k] = !pid ? 0 : TH.audit({ type, fromStart: false }).filter(e => !e.refused && !e.voided && (st.ward || e.patientId === pid || babies.includes(e.patientId))).length; return had[k]; };
  let open = true;
  const steps = w.steps.map(st => { let done = !!pid, left = []; for (const t of st.need || []) { const k = t + (st.ward ? "|w" : ""); want[k] = (want[k] || 0) + 1; if (count(t, st) < want[k]) { done = false; left.push(t); } } if (st.see) done = open && !!pid && !!st.see(pid); if (!done) open = false; return Object.assign({}, st, { done, left }); });
  const next = steps.findIndex(s => !s.done);
  return Object.assign({}, w, { steps, pid, next: next < 0 ? null : next, finished: next < 0 });
}
g.DESKS = DESKS; g.WALKS = WALKS; g.Walk = { get: walk, patient: walkPatient };
if (typeof module !== "undefined" && module.exports) module.exports = { DESKS, WALKS, walk };
})(typeof window !== "undefined" ? window : globalThis);
