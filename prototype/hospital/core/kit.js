/* Tether Hospital kit: the frame and the shared parts. Global: Kit. See kit.html for each part and README.md for a small desk.
   Parts return HTML text. Kit.desk() draws the frame, listens to the record and redraws. */
(function (g) {
"use strict";
const TH = g.TH, doc = document, ROOT = new URL("..", doc.currentScript.src).href;
const mem = (s, k, v) => { try { if (v === undefined) return g[s].getItem(k); if (v === null) g[s].removeItem(k); else g[s].setItem(k, v); } catch (x) { } return null; };
const setTheme = t => { if (t) doc.documentElement.dataset.theme = t; else delete doc.documentElement.dataset.theme; };
setTheme(mem("localStorage", "th.theme"));

/* ── text and small parts ── */
const ICONS = {"alert":"<path d=\"M12 3 2.5 20h19z\"/><path d=\"M12 10v4.5M12 17.5h.01\"/>","back":"<path d=\"M19 12H5M11 6l-6 6 6 6\"/>","bed":"<path d=\"M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6\"/><circle cx=\"7\" cy=\"11.5\" r=\"1.8\"/>","cal":"<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"2\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/>","check":"<path d=\"m5 12.5 4.5 4.5L19 7.5\"/>","chip":"<rect x=\"3\" y=\"9.5\" width=\"10.5\" height=\"10\" rx=\"3\"/><path d=\"M13.5 13c3.5 0 3-7.5 7.5-7.5\"/><circle cx=\"8.25\" cy=\"14.5\" r=\"1.5\"/>","clinic":"<rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15\" rx=\"2\"/><path d=\"M12 9v7M8.5 12.5h7M8 3v4M16 3v4\"/>","clip":"<path d=\"M8 4h8v3H8z\"/><path d=\"M8 5.5H5.5V21h13V5.5H16M9 12h6M9 16h4\"/>","clock":"<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/>","db":"<ellipse cx=\"12\" cy=\"6\" rx=\"7\" ry=\"3\"/><path d=\"M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6\"/>","dn":"<path d=\"M12 5v14M6 13l6 6 6-6\"/>","door":"<path d=\"M14 3H6v18h8M10 12h11M18 9l3 3-3 3\"/>","down":"<path d=\"m6 9 6 6 6-6\"/>","drop":"<path d=\"M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z\"/>","ext":"<path d=\"M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5\"/>","flask":"<path d=\"M9 3h6M10 3v6L4.5 19a1.4 1.4 0 0 0 1.2 2h12.6a1.4 1.4 0 0 0 1.2-2L14 9V3\"/><path d=\"M7.5 14h9\"/>","hand":"<path d=\"M4 12h12M12 7l5 5-5 5M20 5v14\"/>","heart":"<path d=\"M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z\"/><path d=\"M5 12h3.5l1.5-2.5 2.5 5 1.5-2.5H19\"/>","home":"<path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/>","info":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 11v5.5M12 7.5h.01\"/>","kidney":"<path d=\"M15 3c3.6 0 6 4 6 9s-2.4 9-6 9c-2.4 0-4-1.9-4-4 0-1.7 1.3-2.6 1.3-5S11 8.7 11 7c0-2.2 1.7-4 4-4z\"/><path d=\"M11.6 12H8a3 3 0 0 0-3 3v6\"/>","lock":"<rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/>","menu":"<path d=\"M4 7h16M4 12h16M4 17h16\"/>","octa":"<path d=\"M8 2.5h8l5.5 5.5v8L16 21.5H8L2.5 16V8z\"/><path d=\"M12 8v5M12 16.5h.01\"/>","pen":"<path d=\"M4 20h4L19 9l-4-4L4 16z\"/><path d=\"M13.5 6.5l4 4\"/>","phone":"<path d=\"M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z\"/>","pill":"<rect x=\"2.5\" y=\"8.5\" width=\"19\" height=\"7\" rx=\"3.5\" transform=\"rotate(-45 12 12)\"/><path d=\"m8.5 8.5 7 7\"/>","plus":"<path d=\"M12 5v14M5 12h14\"/>","pulse":"<path d=\"M2.5 12h3l1.5-4 2 8 1.5-6 1.5 3 1-1.5 1.5 4 1.5-6.5 1.5 3h4\"/>","ring":"<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 17s-4.2-2.6-4.2-5.6A2.4 2.4 0 0 1 12 9.9a2.4 2.4 0 0 1 4.2 1.5c0 3-4.2 5.6-4.2 5.6z\"/>","screen":"<rect x=\"3\" y=\"4\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M8 20h8M12 16v4\"/>","search":"<circle cx=\"11\" cy=\"11\" r=\"6.5\"/><path d=\"m16 16 4.5 4.5\"/>","steth":"<path d=\"M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2\"/><circle cx=\"20\" cy=\"11\" r=\"2\"/>","swap":"<path d=\"M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7\"/>","task":"<rect x=\"4\" y=\"4\" width=\"16\" height=\"17\" rx=\"2\"/><path d=\"M9 3h6v3H9zM8.5 13l2.5 2.5 4.5-5\"/>","trend":"<path d=\"M3 17l6-6 4 4 8-8\"/><path d=\"M15 7h6v6\"/>","up":"<path d=\"M12 19V5M6 11l6-6 6 6\"/>","users":"<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5\"/><path d=\"M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2\"/>","x":"<path d=\"M6 6l12 12M18 6 6 18\"/>","gear":"<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1\"/>","cash":"<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/><path d=\"M6.5 9.5v0M17.5 14.5v0\"/>","scissors":"<circle cx=\"6\" cy=\"6.5\" r=\"2.5\"/><circle cx=\"6\" cy=\"17.5\" r=\"2.5\"/><path d=\"M8.2 7.9 20 17M8.2 16.1 20 7\"/>","baby":"<circle cx=\"12\" cy=\"7\" r=\"4\"/><path d=\"M12 3c0 1.2.8 1.8 1.8 1.6M5 20c0-4 3-7 7-7s7 3 7 7c-2 1-4.500 1-7 1s-5 0-7-1z\"/>","scan":"<path d=\"M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M12 7v10M8.500 9.500h7M9 13h6\"/>","moon":"<path d=\"M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z\"/>","sun":"<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400\"/>","list":"<path d=\"M9 6h11M9 12h11M9 18h11M4.500 6v0M4.500 12v0M4.500 18v0\"/>","file":"<path d=\"M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9.500 13h5M9.500 17h5\"/>","user":"<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6\"/>","print":"<path d=\"M7 9V3h10v6M7 17H4v-7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v7h-3M7 14h10v7H7z\"/>"};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ic = (n, c) => `<svg class="ic${c ? " " + c : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.info}</svg>`;
const cap = s => { s = String(s ?? ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const $ = (q, r) => (r || doc).querySelector(q), $$ = (q, r) => [...(r || doc).querySelectorAll(q)];
const initials = n => String(n || "").replace(/^(Dr|Nurse|Midwife)\s+/, "").split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
const money = n => "UGX " + (+n || 0).toLocaleString("en");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

/* what a click does. Each draw makes its own list, so nothing old is left behind. */
let seq = 0, scope = null; const acts = { page: new Map() };
const on = fn => { const k = "k" + (++seq); (scope || acts.page).set(k, fn); return `data-k="${k}"`; };
const within = (map, fn) => { const was = scope; scope = map; try { return fn(); } finally { scope = was; } };

const tag = (t, icon) => t ? `<span class="tag">${icon ? ic(icon, "s") : ""}${esc(cap(t))}</span>` : "";
const band = (level, text) => `<span class="band ${level || ""}">${ic({ ok: "check", warn: "alert", crit: "octa" }[level] || "info")}${esc(text)}</span>`;
const from = text => `<span class="from">${ic("db")}${esc(text)}</span>`;
const draft = src => `<span class="tag cso">Draft, not CSO-signed</span>${src ? `<span class="help">${esc(src)}</span>` : ""}`;
const news = o => !o || !o.news ? "" : o.news.score === null ? band("", "NEWS2 not scored") : band({ High: "crit", Medium: "warn", "Low–medium": "warn", Low: "ok" }[o.news.band], `NEWS2 ${o.news.score} · ${o.news.band}`);
const level = n => n ? band({ 1: "crit", 2: "warn", 3: "warn", 4: "ok", 5: "ok" }[n], `${n} · ${TH.levelWord(n)}`) : tag("Not triaged");
const flag = f => !f || f === "normal" ? "" : band(f === "critical" ? "crit" : "warn", cap(f));
const paid = ref => { const s = TH.paid(ref); return s === "no charge" ? "" : tag(s); };
const allergy = pid => { const P = TH.patient(pid); if (!P) return ""; return P.allergy.list.length ? band("crit", "Allergy: " + TH.allergyText(pid)) : tag(TH.allergyText(pid), P.allergy.status === "none known" ? "" : "info"); };
const sexWord = s => ({ F: "female", M: "male" })[s] || "sex not known";
const who = P => [P.ageText, sexWord(P.sex), P.hno].join(" · ");
const btn = (label, fn, o) => { o = o || {}; return `<button type="button" class="btn${o.pri ? " pri" : ""}${o.ghost ? " ghost" : ""}${o.sm ? " sm" : ""}" ${on(fn)}${o.attrs ? " " + o.attrs : ""}>${o.icon ? ic(o.icon, "s") : ""}${esc(label)}</button>`; };
const btns = (...L) => { const h = L.flat().filter(Boolean).join(""); return h ? `<div class="btns">${h}</div>` : ""; };
const name = (pid, sub) => { const P = TH.patient(pid); return P ? `<button type="button" class="linkbtn name" data-patient="${esc(pid)}" ${on(() => record(pid))}>${esc(P.name)}</button><small>${esc(sub === undefined ? who(P) : sub)}</small>` : ""; };
const patientBand = (pid, extra) => { const P = TH.patient(pid); if (!P) return ""; const o = TH.latestObs(pid); return `<div class="ptband" data-ptband="${esc(P.id)}"><div class="who"><b>${esc(P.name)}</b><span>${esc(who(P))} · ${esc(TH.where(pid))}</span></div><div class="r">${allergy(pid)}${news(o)}${extra || ""}</div></div>`; };
const empty = (title, text) => `<div class="empty"><b>${esc(title)}</b>${text ? esc(text) : ""}</div>`;
const card = o => `<section class="card"${o.id ? ` id="${o.id}"` : ""}>${o.title ? `<div class="card-h"><h2>${esc(o.title)}</h2>${o.sub ? `<span class="sub">${esc(o.sub)}</span>` : ""}${o.right ? `<div class="r">${o.right}</div>` : ""}</div>` : ""}${o.pad ? `<div class="card-b">${o.body}</div>` : o.body}</section>`;
const stats = L => `<div class="stats">${L.map(([l, v, s]) => `<div class="stat"><span>${esc(l)}</span><b>${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ""}</div>`).join("")}</div>`;
const facts = L => `<dl class="facts">${L.filter(x => x && x[1] !== undefined && x[1] !== null && x[1] !== "").map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
const lines = (L, none) => L.length ? `<ul class="lines">${L.map(x => `<li><div class="t"><b>${esc(x.t)}</b>${x.s ? `<span>${esc(x.s)}</span>` : ""}</div>${x.r ? `<div class="r">${x.r}</div>` : ""}</li>`).join("")}</ul>` : empty(none || "Nothing here yet");
const ui = {};                                           // what is open or typed on this page; not part of the record
/* cols: [{ h: "Patient", v: row => html, r: true for the right-hand column }] */
const table = o => { const rows = o.rows || []; if (!rows.length) return empty(o.none || "Nothing here now", o.noneText); const lim = o.limit || 25, key = "all|" + (o.id || o.cols.map(c => c.h).join()), all = ui[key], show = all ? rows : rows.slice(0, lim);
  return `<div class="tw"><table class="htable"><thead><tr>${o.cols.map(c => `<th${c.r ? ' class="r"' : ""}>${c.h ? esc(c.h) : '<span class="sr">Actions</span>'}</th>`).join("")}</tr></thead><tbody>${show.map(r => `<tr${o.pid ? ` data-row="${esc(o.pid(r))}"` : ""}>${o.cols.map((c, i) => `<td${c.r ? ' class="r"' : ""}${c.h && i ? ` data-l="${esc(c.h)}"` : ""}><div class="cv">${(x => c.h && i && !x ? '<span class="muted">–</span>' : x || "")(String(c.v(r) ?? ""))}</div></td>`).join("")}</tr>`).join("")}</tbody></table></div>${rows.length > lim ? `<div class="more"><button type="button" class="btn ghost sm" ${on(() => { ui[key] = !all; draw(); })}>${all ? "Show fewer" : `Show all ${rows.length}`}</button></div>` : ""}`; };
const seg = (key, L, def) => { const cur = ui[key] ?? def ?? L[0][0]; return `<div class="seg" role="group">${L.map(([v, l]) => `<button type="button" aria-pressed="${v === cur}" ${on(() => { ui[key] = v; draw(); })}>${esc(l)}</button>`).join("")}</div>`; };
const picked = (key, def) => ui[key] ?? def;
const select = (key, L, def, label) => `<select class="in" style="width:auto;max-width:100%" aria-label="${esc(label || "Choose")}" data-ui="${esc(key)}">${L.map(([v, l]) => `<option value="${esc(v)}"${v === (ui[key] ?? def) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
const filter = (key, ph) => `<input class="in" style="max-width:320px" type="search" autocomplete="off" aria-label="${esc(ph)}" placeholder="${esc(ph)}" data-ui="${esc(key)}" value="${esc(ui[key] || "")}">`;

/* ── toast ── */
let toastT;
function toast(msg, icon) { let t = $("#toast"); if (!t) { t = doc.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("popover", "manual"); doc.body.append(t); } t.innerHTML = ic(icon || "check", "s") + `<span>${esc(msg)}</span>`; try { if (t.matches(":popover-open")) t.hidePopover(); t.showPopover(); } catch (x) { } requestAnimationFrame(() => t.classList.add("on")); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove("on"); setTimeout(() => { try { t.hidePopover(); } catch (x) { } }, 160); }, icon ? 5000 : 2600); }

/* ── dialogs ── */
const open_ = [];
/* o: { title, sub, body: html or function (redrawn when the record changes), foot, size: "sm" | "wide" } → { el, close, draw } */
function open(o) {
  const el = doc.createElement("dialog"), map = new Map(), id = "dt" + (++seq); el.className = "dlg " + (o.size || ""); el.setAttribute("aria-labelledby", id); el._acts = map; doc.body.append(el);
  const d = { el, close() { if (el._gone) return; el._gone = true; open_.splice(open_.indexOf(d), 1); el.classList.add("out"); el.classList.remove("in"); setTimeout(() => { el.close(); el.remove(); if (o.closed) o.closed(); }, 150); }, draw() { map.clear(); within(map, () => { const b = $(".dlg-b", el), y = b ? b.scrollTop : 0, f = typeof o.foot === "function" ? o.foot(d) : o.foot, t = typeof o.title === "function" ? o.title() : o.title, s = typeof o.sub === "function" ? o.sub() : o.sub; el.innerHTML = `<div class="dlg-h"><div><h2 id="${id}">${esc(t)}</h2>${s ? `<p>${esc(s)}</p>` : ""}</div><button type="button" class="iconbtn" aria-label="Close" ${on(() => d.close())}>${ic("x")}</button></div><div class="dlg-b">${typeof o.body === "function" ? o.body(d) : o.body}</div>${f ? `<div class="dlg-f">${f}</div>` : ""}`; const b2 = $(".dlg-b", el); if (y) b2.scrollTop = y; }); }, live: typeof o.body === "function" && !o.still };
  d.draw(); open_.push(d);
  el.addEventListener("cancel", e => { e.preventDefault(); d.close(); });
  let downOn = null; el.addEventListener("pointerdown", e => { downOn = e.target; }); el.addEventListener("click", e => { if (e.target === el && downOn === el && !o.still) d.close(); });
  el.showModal(); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in"))); return d;
}
/* a published page sits in a frame that may not print, so no dead button there */
const printBtn = o => g.top === g.self ? btn("Print", () => g.print(), o) : "";
const ask = o => open({ title: o.title, size: "sm", body: `<p>${esc(o.text)}</p>`, foot: d => btn("Cancel", () => d.close(), { ghost: true }) + btn(o.yes || "Yes", () => { d.close(); o.then(); }, { pri: true }) });

/* ── forms ──
   fields: { name, label, type: text | number | select | textarea | check | date | time | picks, options: [value or [value, label]],
             need, value, locked: shown not typed (with source), source, help, wide, show: values => true/false, hint, min, max, step } */
function fieldHtml(f) {
  const opt = x => Array.isArray(x) ? x : [x, cap(x)], v = f.value ?? "", id = `f${++seq}`;
  if (f.locked) return `<div class="field${f.wide ? " wide" : ""}" data-f="${esc(f.name || "")}"><span class="flab">${esc(f.label)}${f.source ? from(f.source) : ""}</span><div class="lockv">${ic("lock", "s")}<span>${esc(f.text ?? f.value ?? "Not recorded")}</span></div></div>`;
  if (f.type === "check") return `<div class="field${f.wide ? " wide" : ""}" data-f="${esc(f.name)}"><label class="checkrow"><input class="chk" type="checkbox" name="${esc(f.name)}"${f.value ? " checked" : ""}><span>${esc(f.label)}${f.help ? `<span class="help" style="display:block">${esc(f.help)}</span>` : ""}</span></label></div>`;
  if (f.type === "picks") return `<div class="field wide" data-f="${esc(f.name)}" role="group" aria-label="${esc(f.label)}"><span class="flab">${esc(f.label)}</span><div class="picks">${f.options.map(opt).map(([a, l]) => `<label class="checkrow"><input class="chk" type="checkbox" name="${esc(f.name)}" value="${esc(a)}"${list(f.value).includes(a) ? " checked" : ""}><span>${esc(l)}</span></label>`).join("")}</div>${f.help ? `<span class="help">${esc(f.help)}</span>` : ""}</div>`;
  const at = `id="${id}" name="${esc(f.name)}" class="in"${f.need ? ' data-need="1"' : ""}${f.hint ? ` placeholder="${esc(f.hint)}"` : ""}`;
  const input = f.type === "select" ? `<select ${at}>${f.value === undefined || f.value === "" ? `<option value="">${f.need ? "Choose" : "Not said"}</option>` : ""}${f.options.map(opt).map(([a, l]) => `<option value="${esc(a)}"${String(a) === String(v) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>` : f.type === "textarea" ? `<textarea ${at}>${esc(v)}</textarea>` : `<input ${at} type="${f.type === "number" ? "number" : f.type === "date" ? "date" : f.type === "time" ? "time" : "text"}"${f.type === "number" ? ` inputmode="decimal" step="${f.step || "any"}"` : ""}${f.min !== undefined ? ` min="${f.min}"` : ""}${f.max !== undefined ? ` max="${f.max}"` : ""} value="${esc(v)}" autocomplete="off">`;
  return `<div class="field${f.wide || f.type === "textarea" ? " wide" : ""}" data-f="${esc(f.name)}"><label class="flab" for="${id}">${esc(f.label)}${f.unit ? `<i>${esc(f.unit)}</i>` : ""}${f.source && v !== "" ? from(f.source) : ""}</label>${input}${f.help ? `<span class="help">${esc(f.help)}</span>` : ""}</div>`;
}
const list = x => Array.isArray(x) ? x : x === undefined || x === null || x === "" ? [] : [x];
/* o: { title, pid, fields, submit, send: values => anything, saved: toast text, note: html above the buttons, type: the event, for the checks } */
function form(o) {
  const F = o.fields.filter(Boolean);
  const read = el => { const v = {}; for (const f of F) { if (!f.name || f.locked) { if (f.name && f.value !== undefined) v[f.name] = f.value; continue; } if (f.type === "picks") { const L = $$(`input[name="${f.name}"]:checked`, el).map(x => x.value); if (L.length) v[f.name] = L; continue; } const i = $(`[name="${f.name}"]`, el); if (!i) continue; if (f.type === "check") { v[f.name] = i.checked; continue; } const t = i.value.trim(); if (t !== "") v[f.name] = f.type === "number" || f.number ? +t : t; } return v; };
  const show = el => { const v = read(el); for (const f of F) if (f.show) { const b = $(`[data-f="${f.name}"]`, el); if (b) b.hidden = !f.show(v), b.style.display = b.hidden ? "none" : ""; } };
  const say = (el, m) => { const e = $(".err", el); e.hidden = !m; e.innerHTML = m ? ic("info", "s") + `<span>${esc(m)}</span>` : ""; };
  const d = open({ title: o.title, sub: o.sub, size: o.size, still: true, closed: o.closed,
    body: `${o.pid ? patientBand(o.pid) : ""}${o.top || ""}<div class="form">${F.map(fieldHtml).join("")}</div>${o.note ? `<div class="btns">${o.note}</div>` : ""}`,
    foot: d => `<span class="err" role="alert" hidden></span>` + btn("Cancel", () => d.close(), { ghost: true }) + btn(o.submit || "Save", () => {
      const v = read(d.el), miss = []; $$(".bad", d.el).forEach(x => x.classList.remove("bad"));
      for (const f of F) { if (f.show && !f.show(v)) { delete v[f.name]; continue; } if (f.need && !f.locked && (v[f.name] === undefined || v[f.name] === false)) { miss.push(f.label); const i = $(`[name="${f.name}"]`, d.el); if (i) i.classList.add("bad"); } }
      if (miss.length) { say(d.el, "Still needed: " + miss.join(", ").toLowerCase()); const b = $(".bad", d.el); if (b) b.focus(); return; }
      try { const r = o.send(v); if (r === false) return; d.close(); if (o.saved !== "") toast(o.saved || "Saved"); if (o.then) o.then(r, v); } catch (x) { if (!(x instanceof TH.Error)) console.error(x); say(d.el, x instanceof TH.Error ? x.message : "That could not be saved. Try again"); }
    }, { pri: true, attrs: `data-submit="${esc(o.type || "")}"` }) });
  show(d.el); d.el.addEventListener("input", () => show(d.el)); d.el.addEventListener("change", () => show(d.el));
  d.el.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input:not([type=checkbox])")) { e.preventDefault(); $("[data-submit]", d.el).click(); } });
  const first = $(".form .in:not([type=date])", d.el); if (first && matchMedia("(min-width:901px)").matches) first.focus(); return d;
}
/* Record something and say so. A refusal is shown as it is, and gives back null. */
function emit(type, p, said, o) { try { const e = TH.emit(type, p, o); if (said !== "") toast(said || "Saved"); return e; } catch (x) { if (!(x instanceof TH.Error)) throw x; toast(x.message, "info"); return null; } }
/* A button that records an event. Without fields it records at once; with fields it opens a form first.
   { type, label, pid, p: fixed payload, fields, title, send: v => own way of saving, map: v => payload, said, pri, icon } */
function act(o) {
  const why = o.fields || o.send ? "" : TH.can(o.type, o.p || {}), mark = `data-do="${esc(o.type)}" data-patient="${esc(o.pid || "")}"${o.key ? ` data-key="${esc(o.key)}"` : ""}${why ? ` aria-disabled="true" title="${esc(why)}"` : ""}`;
  return btn(o.label, () => {
    if (why) return toast(why, "info");
    if (!o.fields) { if (o.send) { try { o.send({}); if (o.said !== "") toast(o.said || "Saved"); } catch (x) { if (!(x instanceof TH.Error)) throw x; toast(x.message, "info"); } } else emit(o.type, o.p, o.said); return; }
    const F = typeof o.fields === "function" ? o.fields() : o.fields;
    form({ title: o.title || o.label, sub: o.sub, pid: o.pid, fields: F, submit: o.submit || o.label, size: o.size, top: typeof o.top === "function" ? o.top() : o.top, note: o.note, type: o.type, saved: o.said, then: o.then, send: o.send || (v => TH.emit(o.type, Object.assign({}, o.p, o.map ? o.map(v) : v))) });
  }, { pri: o.pri, icon: o.icon, sm: o.sm, attrs: mark });
}

/* ── the trail: who did what, when, on which desk ── */
const deskName = id => (g.DESKS.find(d => d.id === id) || {}).name || (id === "front" ? "Front door" : cap(id));
function trail(f, o) {
  o = o || {}; const L = TH.audit(f), dates = o.dates !== false;
  return table({ id: "trail" + (f.patientId || "") + (o.id || ""), rows: L, limit: o.limit || 25, none: "Nothing recorded yet", cols: [
    { h: "When", v: e => `<span class="num">${esc(TH.time(e.at))}</span>${dates ? `<small>${esc(TH.day(e.at))}</small>` : ""}` },
    { h: "Who", v: e => `${esc(e.who)}<small>${esc(e.role)}</small>` }, { h: "Desk", v: e => esc(deskName(e.desk)) },
    ...(f.patientId ? [] : [{ h: "Patient", v: e => e.patientId ? name(e.patientId, "") : "" }]),
    { h: "What", v: e => `${e.voided ? `<s>${esc(e.text)}</s>` : esc(e.text)}${e.voided ? `<small>Entered in error: ${esc(e.voided)}</small>` : e.corrected ? `<small>Corrected: ${esc(e.corrected.join(", "))}</small>` : e.refused ? `<small>Not taken: ${esc(e.refused)}</small>` : ""}` },
    { h: "", r: true, v: e => o.fix !== false && e.amend ? act({ type: "record.voided", pid: e.patientId, label: "Entered in error", title: "Mark as entered in error", p: { eventId: e.id }, fields: [{ label: "Entry", locked: true, value: e.text, wide: true }, { name: "reason", label: "What was wrong", type: "textarea", need: true }], submit: "Mark it" }) : "" }] });
}

/* ── the shared record of one patient, read only ── */
function record(pid, tab) {
  const key = "rec|" + pid; if (tab) ui[key] = tab; else if (!ui[key]) ui[key] = "now";
  const T = [["now", "Now"], ["tests", "Tests"], ["medicines", "Medicines"], ["notes", "Notes"], ["visits", "Visits"], ["trail", "Trail"]];
  return open({ title: "Patient record", size: "wide", foot: d => printBtn() + btn("Close", () => d.close()), body: d => {
    const P = TH.patient(pid); if (!P) return empty("No such patient"); const t = ui[key], o = TH.latestObs(pid), s = TH.stay(pid), v = TH.visit(pid);
    const tabs = `<div class="seg noprint" role="group" aria-label="Parts of the record">${T.map(([k, l]) => `<button type="button" aria-pressed="${k === t}" ${on(() => { ui[key] = k; d.draw(); })}>${l}</button>`).join("")}</div>`;
    const more = (o2, L) => L.length ? card({ title: o2, body: lines(L) }) : "";
    let b = "";
    if (t === "now") { const S2 = TH.stillOpen(pid), pr = TH.problems({ patientId: pid }).filter(x => x.status !== "resolved"), kids = TH.patients({ motherId: pid }), m = P.motherId && TH.patient(P.motherId);
      b = card({ title: "Now", pad: true, body: facts([["Where", TH.where(pid)], ["Team", s && s.unitId ? (TH.one("units", s.unitId) || {}).name : ""], ["Consultant", s ? TH.name(s.consultantId) : ""], ["Came for", (s && s.reason) || (v && (v.complaint || v.reason))], ["Phone", P.phone], ["Village", P.village], ["Next of kin", P.nextOfKin], ["Mother", m ? m.name : ""], ["Babies", kids.map(k => k.name).join(", ")], ["Owing", TH.owing(pid) ? money(TH.owing(pid)) : ""], ["Weight", P.weight ? P.weight + (P.baby ? " g" : " kg") : ""]]) })
        + (o ? card({ title: "Last observations", sub: `${TH.when(o.at)} · ${TH.name(o.by)}`, right: news(o), pad: true, body: obsFacts(o) + (o.news ? `<div class="btns" style="margin-top:12px">${o.news.why ? `<span class="help">${esc(o.news.why)}</span>` : ""}${draft(o.news.src)}</div>` : "") }) : "")
        + more("Problems", pr.map(x => ({ t: x.name, s: [x.since ? "Since " + x.since : "", x.note].filter(Boolean).join(" · "), r: tag(x.status) }))) + more("Still open", S2.map(x => ({ t: x.text }))); }
    if (t === "tests") b = card({ title: "Results", body: lines(TH.results({ patientId: pid }).reverse().map(r => ({ t: r.title, s: [r.items.map(i => `${i.name} ${i.value}${i.unit ? " " + i.unit : ""}`).join(", "), r.report, `${TH.when(r.at)} · ${TH.name(r.by)}`].filter(Boolean).join(" · "), r: (r.critical ? band("crit", "Critical") : "") + " " + tag(r.state) })), "No results yet") }) + card({ title: "Requests", body: lines(TH.requests(r => r.patientId === P.id && r.state !== "resulted").reverse().map(r => ({ t: r.items.map(i => i.name).join(", "), s: `${TH.when(r.at)} · ${TH.name(r.by)}`, r: tag(r.state) + " " + paid(r.id) })), "No requests open") });
    if (t === "medicines") b = card({ title: "Prescriptions", body: lines(TH.rx({ patientId: pid }).reverse().map(r => ({ t: TH.rxLine(r), s: [`${TH.when(r.at)} · ${TH.name(r.by)}`, r.lastGiven ? `last given ${TH.when(r.lastGiven)}` : "", r.stoppedWhy || r.heldWhy || r.question || ""].filter(Boolean).join(" · "), r: tag(r.status) + " " + tag(r.state) })), "No prescriptions yet") }) + more("Vaccines", TH.vaccines({ patientId: pid }).map(x => ({ t: `${x.vaccine}, dose ${x.doseNo}`, s: `${TH.when(x.at)} · ${TH.name(x.by)}` })));
    if (t === "notes") b = card({ title: "Notes", body: lines(TH.notes({ patientId: pid }).reverse().map(x => ({ t: x.title || cap(x.kind), s: `${x.text} · ${TH.when(x.at)} · ${TH.name(x.by)}` })), "No notes yet") }) + more("Consults", TH.consults({ patientId: pid }).map(c => ({ t: `${(TH.one("units", c.toUnitId) || {}).name}: ${c.question}`, s: c.answer, r: tag(c.state) }))) + more("Operations", TH.cases({ patientId: pid }).map(c => ({ t: c.procedure + (c.side ? ", " + c.side : ""), s: c.note ? c.note.done : "", r: tag(c.state) }))) + more("Charts", TH.charts({ patientId: pid }).map(c => ({ t: c.title || cap(c.kind), s: `Version ${c.version} · ${TH.when(c.changedAt)} · ${TH.name(c.changedBy)}` })));
    if (t === "visits") b = card({ title: "Visits and stays", body: lines([...TH.visits({ patientId: pid }).map(x => ({ at: x.at, t: x.reason, s: `${TH.when(x.at)} · ${cap(x.kind)}`, r: (x.level ? level(x.level) + " " : "") + tag(x.outcome || x.state) })), ...TH.stays({ patientId: pid }).map(x => ({ at: x.at, t: `${(TH.one("wards", x.wardId) || {}).name}: ${x.reason}`, s: TH.when(x.at), r: tag(x.state) }))].sort((a, c) => a.at < c.at ? 1 : -1), "No visits yet") }) + more("Discharge summaries", TH.summaries(pid).map(y => ({ t: y.diagnosis, s: `${y.advice} · ${TH.when(y.at)} · ${TH.name(y.by)}` }))) + more("Bookings", TH.bookings({ patientId: pid }).map(x => ({ t: (TH.one("clinics", x.clinicId) || {}).name, s: `${TH.day(x.date)} ${x.time || ""} · ${x.reason || ""}`, r: tag(x.state) }))) + more("Charges", TH.charges({ patientId: pid }).map(c => ({ t: c.name, s: `${money(c.amount)} · ${TH.when(c.at)}`, r: tag(c.state) })));
    if (t === "trail") b = card({ title: "Who did what", body: trail({ patientId: pid }) });
    return patientBand(pid) + tabs + b; } });
}
const obsFacts = o => facts([["Breathing rate", o.rr !== undefined ? `${o.rr} /min` : ""], ["SpO₂", o.spo2 !== undefined ? `${o.spo2}%${o.o2 === true ? " on oxygen" : o.o2 === false ? " on air" : ""}` : ""], ["Blood pressure", o.sbp !== undefined ? `${o.sbp}/${o.dbp ?? "–"} mmHg` : ""], ["Pulse", o.hr !== undefined ? `${o.hr} /min` : ""], ["Temperature", o.temp !== undefined ? `${o.temp} °C` : ""], ["Alertness", o.avpu], ["Glucose", o.glucose ? `${o.glucose} mmol/L` : ""], ["Pain", o.pain !== undefined ? `${o.pain} of 10` : ""]]);

/* find anyone */
function find(then) {
  let q = ""; const d = open({ title: "Find a patient", body: () => `<input class="in" type="search" data-find autocomplete="off" aria-label="Name, hospital number or phone" placeholder="Name, hospital number or phone"><div class="card" data-hits></div>`, still: true });
  const hits = () => { const L = TH.find(q); within(d.el._acts, () => { $("[data-hits]", d.el).innerHTML = q.trim() ? table({ id: "find", rows: L, none: "Nobody found", noneText: "Check the spelling or the number", limit: 30, cols: [{ h: "Patient", v: p => `<button type="button" class="linkbtn name" data-hit="${esc(p.id)}" ${on(() => { d.close(); then ? then(p.id) : toPatient(p.id); })}>${esc(p.name)}</button><small>${esc(who(TH.patient(p.id)))}</small>` }, { h: "Where", v: p => esc(TH.where(p.id)) }] }) : empty("Type to search"); }); };
  $("[data-find]", d.el).addEventListener("input", e => { q = e.target.value; hits(); }); hits(); $("[data-find]", d.el).focus(); return d;
}

/* ── the frame ── */
let D = null, lastHtml = "";
const url = (desk, page) => `${ROOT}${desk === "front" ? "" : desk + "/"}index.html${page ? "#" + page : ""}`;
function go(desk, page, as) { if (as) { try { TH.signIn(as, desk); } catch (x) { } } if (D && D.id === desk) { if (page && location.hash.slice(1) !== page) location.hash = page; else draw(); } else { mem("sessionStorage", "th.goto", page ? `${desk}#${page}` : null); location.href = url(desk, page); } }
const page = () => { const id = decodeURIComponent(location.hash.slice(1)).split("/")[0], L = D.pages.filter(p => p.render); return L.find(p => p.id === id) || L[0]; };
const arg = () => decodeURIComponent(location.hash.slice(1)).split("/").slice(1).join("/");
/* opens one patient on this desk: its page with id "patient", if it has one, else the shared record */
const toPatient = pid => D.pages && D.pages.some(p => p.id === "patient") ? (location.hash = "patient/" + pid) : record(pid);
const openBtn = (pid, label) => btn(label || "Open", () => toPatient(pid), { attrs: `data-open="${esc(pid)}"` });
const navHtml = () => { let grp = null, cur = page(); return D.pages.filter(p => !p.hidden).map(p => { const c = p.count ? p.count() : ""; let h = ""; if (p.group && p.group !== grp) { h = `<p class="grp">${esc(p.group)}</p>`; } if (p.group) grp = p.group; return h + `<a href="#${esc(p.id)}"${p === cur || p.id === cur.under ? ' aria-current="page"' : ""}>${ic(p.icon || "list")}<span>${esc(p.label)}</span>${c ? `<span class="cnt">${esc(c)}</span>` : ""}</a>`; }).join(""); };
const deskTiles = () => `<div class="desks">${g.DESKS.map(d => `<a class="desk" href="${url(d.id)}"${D && d.id === D.id ? ' aria-current="page"' : ""}><span class="glyph">${ic(d.icon)}</span><span class="t"><b>${esc(d.name)}</b><small>${esc(d.about)}</small><span class="n"><strong>${esc(d.count())}</strong> ${esc(d.what)}</span></span></a>`).join("")}</div>`;
const desks = () => open({ title: "Go to another desk", size: "wide", body: () => deskTiles(), foot: () => `<a class="btn" href="${url("front")}">${ic("home", "s")}Front door</a>` });
/* choose who is working at this desk, or which patient holds the phone */
function people() {
  const phone = TH.desk === "phone"; let q = ""; const d = open({ title: phone ? "Whose phone is this?" : "Who is working here?", sub: phone ? "" : `At ${deskName(TH.desk)}`, still: true, body: () => `<input class="in" type="search" data-find autocomplete="off" aria-label="Search" placeholder="${phone ? "Patient's name or number" : "Name or role"}"><div class="card" data-hits></div>` });
  const hits = () => { const me = TH.me(), t = q.trim().toLowerCase(), L = phone ? (t ? TH.find(t) : [...TH.patients(p => String(p.id).startsWith("pt-")).reverse(), ...["wk2", "wk3", "wk4"].map(TH.patient)].filter(Boolean)).filter(p => !p.unknown && !p.baby).map(p => ({ id: "pt:" + p.id, name: p.name, role: who(TH.patient(p.id)) })) : TH.staff(s => s.active !== false && (t ? (s.name + " " + (s.role || s.cadre)).toLowerCase().includes(t) : (s.desks || []).includes(TH.desk) || TH.desk === "front"));
    within(d.el._acts, () => { $("[data-hits]", d.el).innerHTML = table({ id: "people", rows: L, limit: 40, none: "Nobody found", cols: [{ h: "Name", v: s => `<button type="button" class="linkbtn name" data-staff="${esc(s.id)}" ${on(() => { d.close(); if (D.id === "front") return go((s.desks || ["phone"])[0], "", s.id); TH.signIn(s.id); draw(true); toast(`${s.name} is signed in`); })}>${esc(s.name)}</button><small>${esc(s.role || cap(s.cadre))}</small>` }, { h: "", r: true, v: s => me && me.id === s.id ? tag("Signed in") : "" }] }); }); };
  $("[data-find]", d.el).addEventListener("input", e => { q = e.target.value; hits(); }); hits(); if (matchMedia("(min-width:901px)").matches) $("[data-find]", d.el).focus();
}
const menu = () => { const d = open({ title: deskName(D.id), sub: (TH.me() || {}).name, size: "sm", body: () => `<nav class="nav" aria-label="Pages">${navHtml()}</nav>`, foot: d => btn("Sign in as someone else", () => { d.close(); people(); }, { ghost: true }) + btn("Other desks", () => { d.close(); desks(); }) }); d.el.addEventListener("click", e => { if (e.target.closest("a")) d.close(); }); };
const dark = () => doc.documentElement.dataset.theme ? doc.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
function theme() { const t = dark() ? "light" : "dark"; setTheme(t); mem("localStorage", "th.theme", t); draw(true); }

/* the guided walk this tab is following */
const walkId = () => +mem("sessionStorage", "th.walk") || 0;
const startWalk = id => { mem("sessionStorage", "th.walk", String(id)); const w = g.Walk.get(id); if (w.next !== null) goStep(w, w.next); else draw(true); };
const stopWalk = () => { mem("sessionStorage", "th.walk", null); draw(true); };
const stepPerson = (w, s) => s.as === "patient" ? (w.pid ? "pt:" + w.pid : null) : s.as;
function goStep(w, i) { const s = w.steps[i]; go(s.desk, s.at, stepPerson(w, s)); }
function walkBar() {
  const id = walkId(); if (!id) return ""; const w = g.Walk.get(id); if (!w) return ""; const P = w.pid && TH.patient(w.pid);
  if (w.finished) return `<div class="walkbar noprint">${ic("check")}<div class="t"><b>${esc(w.name)}</b> <span>All ${w.steps.length} steps are done</span></div><div class="acts">${P ? btn("See the trail", () => record(w.pid, "trail"), { sm: true }) : ""}${btn("Close", stopWalk, { sm: true, ghost: true })}</div></div>`;
  const s = w.steps[w.next], me = TH.me(), as = stepPerson(w, s), here = D && D.id === s.desk && page().id === s.at && me && me.id === as, p = as && TH.person(as);
  return `<div class="walkbar noprint" data-walk="${id}" data-step="${w.next}">${ic("order" in ICONS ? "order" : "list")}<div class="t"><b>Step ${w.next + 1} of ${w.steps.length}: ${esc(s.text)}</b> <span>${esc([w.name, P ? P.name : "", here ? "" : `${deskName(s.desk)}${p ? ", as " + p.name : ""}`].filter(Boolean).join(" · "))}</span></div><div class="acts">${here ? "" : btn("Go there", () => goStep(w, w.next), { sm: true, pri: true })}${btn("Leave", stopWalk, { sm: true, ghost: true })}</div></div>`;
}
function notice() { const s = TH.storage(); return s === "none" ? "This browser isn't letting pages save, so other desks won't see what you do here." : s === "full" ? "This browser is out of space. New entries are kept only until this page closes. Start the day again from the front door." : s === "old page" ? "A newer version is open in another tab. Reload this page." : ""; }
const foot = () => `<p class="foot">${ic("info", "s")}<span>Every patient, name and number here is invented. Not for patient care.${notice() ? " " + esc(notice()) : ""}</span></p>`;

let queued = false;
function draw(now) { if (now === true) return paint(); if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; paint(); }); }
function paint() {
  if (!D) return; const me = TH.me() || {}, a = doc.activeElement, inPage = a && a.closest && a.closest("#page,.side"), keep = inPage ? { ui: a.dataset.ui, s: a.selectionStart, i: $$("a,button,input,select,textarea").indexOf(a), n: a.tagName } : null;
  acts.page.clear(); let html;
  if (D.id === "front") html = `<div class="main">${topBar(me, `<b>${esc((TH.hospital() || {}).name)}</b>`)}<main class="page" id="page" tabindex="-1" style="margin:0 auto">${D.render()}${foot()}</main></div>`;
  else { const p = page(), title = typeof p.title === "function" ? p.title() : p.title || p.label, sub = typeof p.sub === "function" ? p.sub() : p.sub; let body; try { body = p.render(); } catch (x) { console.error(x); body = card({ body: empty("This page could not be drawn", "Go back to the desk and try again") }); }
    doc.title = `${title} · ${D.name} · Tether Hospital`;
    html = `<aside class="side" aria-label="${esc(D.name)}"><button type="button" class="org" aria-label="Go to another desk" ${on(desks)}><span class="badge">${ic(D.icon)}</span><span><b>${esc(D.name)}</b><small>${esc(TH.hospital().short || TH.hospital().name)}</small></span>${ic("swap", "s")}</button>${D.id === "phone" ? "" : `<button type="button" class="search" ${on(() => find())}>${ic("search", "s")}Find a patient<kbd>Ctrl K</kbd></button>`}<nav class="nav" aria-label="Pages">${navHtml()}</nav><button type="button" class="me" data-signin="1" ${on(people)}><span class="av" aria-hidden="true">${esc(initials(me.name))}</span><span><b>${esc(me.name)}</b><small>${esc(me.role || cap(me.cadre))}</small></span>${ic("swap", "s")}</button></aside>
    <div class="main">${topBar(me, `<a href="${url("front")}">Tether Hospital</a><span class="sep"> › </span><a href="#">${esc(D.name)}</a><span class="sep"> › </span><b>${esc(title)}</b>`)}${walkBar()}<main class="page" id="page" tabindex="-1"><header class="ph"><span class="glyph">${ic(p.icon || D.icon)}</span><div class="t"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${p.acts ? `<div class="acts">${p.acts()}</div>` : ""}</header>${body}${foot()}</main></div>
    <div class="dock" role="toolbar" aria-label="Quick actions"><button type="button" ${on(menu)}>${ic("menu")}Menu</button>${D.id === "phone" ? "" : `<button type="button" ${on(() => find())}>${ic("search")}Find</button>`}<button type="button" ${on(desks)}>${ic("home")}Desks</button></div>`; }
  const y = $(".nav") ? $(".nav").scrollTop : 0; $("#app").innerHTML = html; if (y && $(".nav")) $(".nav").scrollTop = y;
  if (keep && !open_.length) { const el = keep.ui ? $(`[data-ui="${CSS.escape(keep.ui)}"]`) : $$("a,button,input,select,textarea")[keep.i]; if (el && el.tagName === keep.n) { el.focus({ preventScroll: true }); if (keep.ui && el.setSelectionRange && keep.s !== null && el.type !== "select-one") try { el.setSelectionRange(keep.s, keep.s); } catch (x) { } } }
  for (const d of open_) if (d.live) d.draw();
  if (D.after) D.after($("#page"));
}
const topBar = (me, crumb) => `<div class="top"><span class="crumb">${crumb}</span><div class="r"><span class="num" data-clock title="The demo clock">${esc(TH.day(TH.now()))} ${esc(TH.time(TH.now()))}</span><button type="button" class="iconbtn" aria-label="${dark() ? "Use light colours" : "Use dark colours"}" ${on(theme)}>${ic(dark() ? "sun" : "moon")}</button></div></div>`;

/* Start a desk. o: { id, pages: [{ id, label, icon, group, count, title, sub, acts, render }], after: el => own listeners } */
function desk(o) {
  const def = g.DESKS.find(d => d.id === o.id) || {}; D = Object.assign({}, def, o); TH.open(o.id);
  if (!$("#app")) { const a = doc.createElement("div"); a.id = "app"; doc.body.prepend(a); } $("#app").className = "app"; if (o.id === "front") $("#app").style.gridTemplateColumns = "minmax(0,1fr)";
  TH.on("change", () => draw()); TH.on("refused", e => toast(`Not saved: ${e.why}`, "info")); g.addEventListener("hashchange", () => { draw(true); g.scrollTo(0, 0); });
  doc.addEventListener("click", e => { const b = e.target.closest("[data-k]"); if (!b) return; const dl = b.closest("dialog"), fn = (dl ? dl._acts : acts.page).get(b.dataset.k); if (fn) { e.preventDefault(); fn(b, e); } });
  doc.addEventListener("input", e => { const k = e.target.dataset && e.target.dataset.ui; if (k) { ui[k] = e.target.value; draw(true); } });
  doc.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && D.id !== "phone") { e.preventDefault(); if (!open_.length) find(); } });
  setInterval(() => { const c = $("[data-clock]"), t = `${TH.day(TH.now())} ${TH.time(TH.now())}`; if (c && c.textContent !== t) { c.textContent = t; if (!open_.length && !(doc.activeElement && doc.activeElement.closest("#page"))) draw(); } }, 5000);
  const to = String(mem("sessionStorage", "th.goto") || "").split("#"); mem("sessionStorage", "th.goto", null); if (to[0] === o.id && to[1] && !location.hash) location.hash = to[1];   // some viewers drop the page from a link
  queueMicrotask(paint);                                 // after the page's own script has finished, so its helpers exist
  if (TH.startedAgain) toast("The hospital was updated, so the day has started again", "info");
}
g.Kit = { root: ROOT, desk, draw, go, url, page, ui, icons: Object.keys(ICONS), esc, ic, cap, plural, money, initials, tag, band, from, draft, news, level, flag, paid, allergy, who, name, patientBand, obsFacts, btn, btns, on, act, emit, card, stats, facts, lines, table, seg, picked, select, filter, empty, trail, deskName, deskTiles, open, ask, form, record, find, people, desks, arg, openBtn, printBtn, pages: () => (D.pages || []).filter(p => !p.hidden).map(p => p.id), toast, theme, foot, walk: { start: startWalk, stop: stopWalk, id: walkId, go: goStep } };
})(window);
