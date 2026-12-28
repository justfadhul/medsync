#!/usr/bin/env node
/* Follows the six patient walks (core/desks.js, WALKS) through the real pages: signs in, opens the desk, presses the
   buttons, fills the forms. It never calls the record itself, so a step only passes if a person could do it.
     node core/checks/walks.js                 all six on a desktop size
     node core/checks/walks.js --walk 3        one walk
     node core/checks/walks.js --phone         at 390 px
     node core/checks/walks.js --shots DIR     a picture after every step
   How it finds things, for any desk (contract.md section 7):
     a button that records:  data-do="<event>" data-patient="<patient id>", maybe data-key
     a button that opens a patient on the desk:  data-open="<patient id>"
     the button that sends a form:  data-submit (inside the form's dialog or panel)
     fields by name, with data-need="1" when they must be filled. */
const { serve, browser, listen, args } = require("./lib.js");
const PHONE = process.argv.includes("--phone"), ONLY = args("walk"), SHOTS = args("shots");
/* what to type, by event and field. Medicines are deliberately not real: a check must not invent a dose. */
const OBS = { rr: 18, spo2: 96, o2: "air", sbp: 128, dbp: 78, hr: 88, temp: 37, avpu: "Alert" };
const RX = { medicine: "Test medicine (not real)", dose: "as the prescriber writes", route: "PO", indication: "Walk check" };
const SAY = {
  "patient.registered": { name: "Walk Test Patient", sex: "F", age: 47, allergy: "none known", kind: "walk-in", payer: "self", reason: "Chest pain since this morning" }, "visit.opened": { kind: "walk-in", reason: "Walk check" },
  "obs.recorded": OBS, "visit.triaged": { complaint: "Walk check", level: "2", to: "emergency" }, "request.made": { priority: "urgent", question: "Walk check" }, "rx.prescribed": Object.assign({ kind: "once" }, RX),
  "result.released": { report: "Written by the walk check", f0: "normal", v0: "5.0", u0: "mmol/L" }, "admit.decided": { priority: "urgent", reason: "Walk check" }, "result.seen": { action: "Noted by the walk check" }, "patient.identified": { name: "Walk Named Patient", how: "Family came" },
  "discharge.signed": { diagnosis: "Walk check", advice: "Come back if worse" }, "stay.left": { outcome: "home" }, "rx.dispensed": { qty: 10, unit: "tablets" }, "rx.collected": { collectedBy: "The patient" }, "visit.closed": { outcome: "home" }, "payment.taken": { method: "cash" },
  "surgery.booked": { procedure: "Walk check operation", side: "no side", urgency: "planned", indication: "Walk check" }, "surgery.returned": { to: "ward" }, "birth.recorded": { outcome: "live birth", mode: "caesarean", sex: "F" }, "vaccine.given": { vaccine: "BCG", doseNo: "1" }, "pregnancy.seen": { weeks: 39, note: "Walk check" }, "handover.given": { shift: "night", text: "Walk check" }, "stock.asked": { what: "Test item", qty: 2 }
};
/* the same event more than once in a step, or a choice that matters on this walk. key: which of several buttons */
const STEP = {
  "1.2": { "request.made": [{ key: "lab" }, { key: "imaging" }] }, "1.6": { "admit.decided": { wardId: "w4" } }, "1.8": { "rx.prescribed": { kind: "take home", freq: "Once daily", days: 5 }, "discharge.signed": { clinicId: "FIRST", date: "NEXT" } },
  "2.0": { "booking.made": { clinicId: "endc", date: "FIRST", reason: "Regular review" } }, "2.3": { "request.made": [{ key: "lab" }] }, "2.5": { "rx.prescribed": { kind: "outpatient", freq: "Once daily", days: 28 } }, "2.9": { "booking.made": { clinicId: "endc", date: "NEXT", reason: "Next review" } },
  "3.0": { "visit.opened": { kind: "antenatal", reason: "Labour pains" } }, "3.1": { "admit.decided": { wardId: "lw" } }, "3.3": { "surgery.booked": { procedure: "Caesarean section", urgency: "emergency" } }, "3.4": { "surgery.checked": [{ key: "consent" }, { key: "sign in" }] }, "3.6": { "surgery.checked": [{ key: "sign out" }] }, "3.7": { "stay.moveAsked": { toWardId: "mw" } }, "3.9": { "booking.made": { date: "FIRST", reason: "Postnatal check" } },
  "4.1": { "admit.decided": { wardId: "WARD13" } }, "4.3": { "surgery.checked": [{ key: "consent" }] }, "4.4": { "surgery.checked": [{ key: "before surgery" }] }, "4.5": { "surgery.checked": [{ key: "sign in" }, { key: "sign out" }] },
  "5.2": { "visit.placed": { place: "Resus 1" }, "request.made": [{ key: "imaging" }] }, "5.3": { "result.released": { critical: true, criticalWhy: "Walk check: critical finding" } }, "5.4": { "admit.decided": { wardId: "WARD16" } },
  "6.0": { "result.released": { f0: "critical", v0: "6.9", why: "Walk check: critical" } }, "6.1": { "call.phoned": { spokeTo: "The night nurse", readBack: true } }
};
const wait = ms => new Promise(r => setTimeout(r, ms));
async function run() {
  const srv = await serve(), b = await browser(), out = []; let bad = 0;
  /* each walk has its own browser storage, so all six can run side by side */
  await Promise.all([1, 2, 3, 4, 5, 6].filter(n => !ONLY || +ONLY === n).map(async id => { const log = [];
    const ctx = await b.newContext({ viewport: PHONE ? { width: 390, height: 844 } : { width: 1280, height: 900 }, hasTouch: PHONE, isMobile: PHONE }), g = (ctx.setDefaultTimeout(6000), await ctx.newPage()), errs = []; let at = "";
    listen(g, () => at, errs); await g.goto(srv.url + "index.html"); await g.waitForFunction(() => window.Kit && window.Walk && document.querySelector("#app main"));
    let w = await g.evaluate(id => { const w = Walk.get(id); return { name: w.name, n: w.steps.length }; }, id), stuck = null;
    log.push(`\nWalk ${id}: ${w.name}`);
    for (let i = 0; i < w.n && !stuck; i++) {
      const st = await g.evaluate(([id, i]) => { const w = Walk.get(id), s = w.steps[i]; return { desk: s.desk, at: s.at, as: s.as === "patient" ? "pt:" + w.pid : s.as, text: s.text, baby: !!s.baby, ward: !!s.ward, need: s.need || [] }; }, [id, i]); at = `walk ${id} step ${i + 1} (${st.desk})`;
      /* sign in the way a person does: the desk's own list of people */
      await g.goto(`${srv.url}${st.desk}/index.html#${st.at}`); await g.waitForFunction(() => window.TH && document.querySelector("#app main"));
      stuck = await signIn(g, st); const tries = {}, used = {}; let first = "";
      for (let turn = 0; turn < 24 && !stuck; turn++) {
        const s = await g.evaluate(([id, i]) => { const w = Walk.get(id), s = w.steps[i]; return { done: s.done, left: s.left, pid: w.pid, baby: w.pid && (TH.patients({ motherId: w.pid })[0] || {}).id }; }, [id, i]);
        if (s.done) break; if (!s.left.length) { stuck = "The record doesn't show it"; break; }
        let ok = false, why = "";
        for (const type of [...new Set(s.left)]) {
          const o = [].concat((STEP[`${id}.${i}`] || {})[type] || {}), n = used[type] || 0, say = Object.assign({}, SAY[type], o[Math.min(n, o.length - 1)]), r = await press(g, { type, pid: st.ward ? null : st.baby ? s.baby : s.pid, say, st }).catch(e => String(e.message).replace(/\s+/g, " ").slice(0, 700));
          if (r === true) { used[type] = n + 1; ok = true; break; } why = `${type}: ${r}`;
        }
        if (!ok) { tries.n = (tries.n || 0) + 1; if (tries.n === 1) first = why; else why += " | first: " + first; if (tries.n > 1) stuck = why; await g.goto(`${srv.url}${st.desk}/index.html#${st.at}`); await wait(120); }
      }
      if (!stuck && !(await g.evaluate(([id, i]) => Walk.get(id).steps[i].done, [id, i]))) stuck = "Pressed everything, but the step isn't done";
      log.push(`  ${stuck ? "STUCK" : "ok   "} ${String(i + 1).padStart(2)}  ${st.desk.padEnd(10)} ${st.text}${stuck ? "\n         " + stuck : ""}`);
      if (SHOTS) await g.screenshot({ path: `${SHOTS}/walk${id}-${String(i + 1).padStart(2, "0")}-${st.desk}.png` });
      if (stuck) out.push(`Walk ${id} stops at step ${i + 1} of ${w.n}`);
    }
    if (stuck) bad++; else out.push(`Walk ${id} runs to the end, ${w.n} steps`);
    if (!(await g.evaluate(() => TH.check()))) { out.push(`Walk ${id}: the record doesn't rebuild to the same thing`); bad++; }
    for (const e of [...new Set(errs)]) { out.push("  " + e); bad++; } console.log(log.join("\n")); await ctx.close();
  }));
  console.log("\n" + out.sort().join("\n")); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
}
async function signIn(g, st) {
  const on = await g.evaluate(as => (TH.me() || {}).id === as, st.as); if (on) return null;
  const who = await g.evaluate(as => (TH.person(as) || {}).name, st.as); if (!who) return `Nobody has the id ${st.as}`;
  const b = g.locator("[data-signin]:visible").first();
  if (await b.count()) { await b.click(); } else { const m = g.locator(".dock button", { hasText: "Menu" }); if (!(await m.count())) return "No way to sign in as someone else (data-signin)"; await m.click(); await g.locator("dialog button", { hasText: "Sign in as someone else" }).click(); }
  const f = g.locator("dialog[open] [data-find]"); await f.fill(who); const h = g.locator(`dialog[open] [data-staff="${st.as}"]`); if (!(await h.count())) return `${who} is not on the sign-in list`; await h.first().click(); await g.waitForFunction(as => (TH.me() || {}).id === as, st.as); await wait(200); return null;
}
async function press(g, { type, pid, say, st }) {
  for (let i = 0; i < 4 && await g.locator("dialog[open]").count(); i++) { await g.keyboard.press("Escape"); await wait(180); }   // a form left open by the step before would swallow the click
  if (await g.locator("dialog[open]").count()) { await g.reload(); await wait(250); }
  const key = say.key, sel = `[data-do="${type}"]${pid ? `[data-patient="${pid}"]` : ""}${key ? `[data-key="${key}"]` : ""}:visible`, find = async () => { const L = g.locator(sel); for (let i = 0, n = await L.count(); i < n; i++) if ((await L.nth(i).getAttribute("aria-disabled")) !== "true" && !(await L.nth(i).isDisabled())) return L.nth(i); return null; };
  let b = await find(), more = g.locator(".more button:visible"); if (!b && await more.count()) { await more.first().click(); await wait(80); b = await find(); }
  if (!b && pid) { const o = g.locator(`[data-open="${pid}"]:visible`).first(); if (await o.count()) { await o.click(); await wait(200); b = await find(); } }
  if (!b && pid) { const f = g.locator(".search:visible,.dock button:visible", { hasText: "Find" }).first(); if (await f.count()) { await f.click(); await g.locator("dialog[open] [data-find]").fill(await g.evaluate(p => TH.patient(p).hno, pid)); const h = g.locator(`dialog[open] [data-hit="${pid}"]`); if (await h.count()) { await h.first().click(); await wait(350); b = await find(); } if (!b) { const c = g.locator("dialog[open] button[aria-label=Close]"); if (await c.count()) { await c.last().click(); await wait(200); } } } }
  if (!b) { const off = g.locator(sel).first(); return await off.count() ? `the button is off: ${await off.getAttribute("title")}` : "no button for it"; }
  const n0 = await g.evaluate(() => TH.audit({ fromStart: false }).length); await b.click(); await wait(120);
  for (let k = 0; k < 3; k++) {                                             // some forms come in two parts
    const send = g.locator("[data-submit]:visible").last(); if (!(await send.count())) break;
    const miss = await fill(g, send, say, type); if (miss) { await close(g); return miss; } await send.click(); await wait(330);
    const err = g.locator("[role=alert]:visible"); if (await err.count()) { const t = await err.last().innerText(); await close(g); return `refused: ${t}`; }
  }
  await close(g);
  return (await g.evaluate(() => TH.audit({ fromStart: false }).length)) > n0 ? true : "pressed it, nothing was recorded";
}
/* fills what was asked for by name, then anything still needed */
const close = async g => { for (let i = 0; i < 4 && await g.locator("dialog[open]").count(); i++) { await g.keyboard.press("Escape"); await wait(170); } };
async function fill(g, send, say, type) {
  const box = send.locator("xpath=ancestor::*[self::dialog or self::form or @data-form][1]");
  for (let pass = 0; pass < 2; pass++) for (const f of await box.locator("input,select,textarea").elementHandles()) {
    if (!(await f.isVisible())) continue;
    const a = await f.evaluate(e => ({ name: e.name, tag: e.tagName, type: e.type, need: e.dataset.need === "1", v: e.type === "checkbox" ? e.checked : e.value, box: e.value, opts: e.tagName === "SELECT" ? [...e.options].map(o => o.value).filter(Boolean) : [], label: (e.closest("[data-f]") || e).innerText || e.name, picks: !!e.closest(".picks") }));
    let v = say[a.name];
    if (v === "WARD13" || v === "WARD16") v = await g.evaluate(n => (TH.person(n).wardId || (TH.onDuty().find(s => s.id === n) || {}).wardId), v === "WARD13" ? "nu13" : "nu16");
    if (a.type === "checkbox") { if (a.picks ? !(await box.locator(`input[name="${a.name}"]:checked`).count()) : !a.v && (v === true || (v === undefined && /^(q\d+|checked|told)$/.test(a.name)))) await f.check(); continue; }
    if (a.tag === "SELECT") { if (v === "FIRST") v = a.opts[0]; if (v === "NEXT") v = a.opts[1] || a.opts[0]; if (v === undefined && a.need && !a.v) v = a.opts[0]; if (v !== undefined && a.v !== String(v)) { if (!a.opts.includes(String(v))) return `"${v}" is not a choice for ${a.name}`; await f.selectOption(String(v)); } continue; }
    if (v === "FIRST" || v === "NEXT") v = await g.evaluate(k => TH.plus(TH.now(), k === "FIRST" ? 1440 : 7 * 1440).slice(0, 10), v);
    if (v === undefined && !a.v && a.need) v = a.type === "number" ? 5 : a.type === "date" ? await g.evaluate(() => TH.today()) : a.type === "time" ? "11:00" : "Walk check";
    if (v !== undefined && a.v !== String(v)) await f.fill(String(v));
  }
  return "";
}
run().catch(e => { console.error(e); process.exit(2); });
