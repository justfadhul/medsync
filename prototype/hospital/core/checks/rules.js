#!/usr/bin/env node
/* Measures the look against the house rules, on every page, light and dark.
     node core/checks/rules.js [--desk lab]
   menu: a group's title starts at the same left edge as the icons under it (0 px out)
   corners: a filled or outlined box close inside another has the outer corner less the gap (1 px allowed)
   contrast: text is 4.5 to 1 or more (3 to 1 from 24 px, or 18.7 px bold); no pure black behind anything in dark
   colour: red, amber and green only on a band with an icon and a word
   motion: only 100, 150, 250 or 400 ms on one curve; no gradients; no coloured left edges */
const { serve, browser, DESKS, args } = require("./lib.js"); const ONLY = args("desk");
const PAGES = [["front", "index.html"], ["kit", "core/kit.html"], ...DESKS.map(d => [d, d + "/index.html"])].filter(([d]) => !ONLY || d === ONLY), wait = ms => new Promise(r => setTimeout(r, ms));
const measure = dark => {
  const out = [], cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }, memo = new Map(), col = c => memo.get(c) || (memo.set(c, rgba(c)), memo.get(c));
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }, name = e => (e.tagName + "." + String(e.className.baseVal ?? e.className)).toLowerCase().replace(/ /g, ".") + ` "${(e.textContent || "").trim().slice(0, 24)}"`;
  const bg = e => { const L = []; for (let x = e; x; x = x.parentElement) { const c = col(getComputedStyle(x).backgroundColor); if (c[3]) { L.push(c); if (c[3] === 1) break; } } let r = [255, 255, 255, 1]; for (const c of L.reverse()) r = over(c, r); return r; }, root = document.querySelector("dialog[open]") || document.body, vis = r => r.width > 0 && r.height > 0;
  const lefts = root.querySelectorAll(".nav .grp"); for (const p of lefts) { const a = p.nextElementSibling && p.nextElementSibling.querySelector("svg"); if (!a || !vis(p.getBoundingClientRect())) continue; const rg = document.createRange(); rg.selectNodeContents(p); const d = rg.getBoundingClientRect().left - a.getBoundingClientRect().left; if (Math.abs(d) > .5) out.push(`menu: "${p.textContent}" is ${d.toFixed(1)} px off its icons`); }
  for (const e of root.querySelectorAll("*")) {
    if (e.closest("svg") && e.tagName !== "svg") continue; const r = e.getBoundingClientRect(); if (!vis(r)) continue; const s = getComputedStyle(e);
    const txt = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || (["INPUT", "SELECT", "TEXTAREA"].includes(e.tagName) && e.type !== "checkbox");
    if (txt && !e.closest(".sr,[aria-disabled=true]")) { const b = bg(e), c = over(col(s.color), b), x = lum(c), y = lum(b), k = (Math.max(x, y) + .05) / (Math.min(x, y) + .05), px = parseFloat(s.fontSize), need = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5; if (k < need) out.push(`contrast: ${k.toFixed(2)} on ${name(e)}`); }
    const own = col(s.backgroundColor); if (dark && own[3] === 1 && own[0] + own[1] + own[2] < 12) out.push(`dark: pure black on ${name(e)}`);
    if (/gradient/.test(s.backgroundImage) && !["SELECT"].includes(e.tagName)) out.push(`gradient on ${name(e)}`);
    if (parseFloat(s.borderLeftWidth) >= 2 && parseFloat(s.borderRightWidth) < 2 && s.borderLeftStyle !== "none") out.push(`coloured left edge on ${name(e)}`);
    if (s.transitionDuration !== "0s") { const T = s.transitionDuration.split(", ").map(parseFloat); if (T.some(t => ![0, .1, .15, .25, .4].includes(t))) out.push(`motion: ${s.transitionDuration} on ${name(e)}`); if (!s.transitionTimingFunction.split(/, (?=c|e|l)/).every(f => f === "cubic-bezier(0.16, 1, 0.3, 1)")) out.push(`motion: ${s.transitionTimingFunction} on ${name(e)}`); }
    /* clinical colours: strong red, amber or green words belong to a band, an error or a chart */
    if (txt && !e.closest(".band,.err,svg,[data-clinical]")) { const [R, G2, B] = col(s.color), mx = Math.max(R, G2, B), mn = Math.min(R, G2, B); if (mx - mn > 60) { const h = mx === R ? ((G2 - B) / (mx - mn) * 60 + 360) % 360 : mx === G2 ? 120 + (B - R) / (mx - mn) * 60 : 240 + (R - G2) / (mx - mn) * 60; if (h < 55 || h > 345 || (h > 90 && h < 165)) out.push(`colour: clinical colour outside a band on ${name(e)}`); } }
    if (e.matches(".band") && (!e.querySelector("svg") || !e.textContent.trim())) out.push(`colour: a band without an icon and a word`);
    /* nested corners */
    const rad = parseFloat(s.borderTopLeftRadius), solid = x => { const c = getComputedStyle(x); return col(c.backgroundColor)[3] > 0 || parseFloat(c.borderTopWidth) > 0 || c.boxShadow !== "none"; };
    if (rad > 0 && solid(e) && r.width > 24) for (let p = e.parentElement, n = 0; p && n < 4; p = p.parentElement, n++) { const pr = p.getBoundingClientRect(), ps = getComputedStyle(p), R = parseFloat(ps.borderTopLeftRadius); if (!(R > 0 && solid(p))) continue; const bw = parseFloat(ps.borderTopWidth) || 0, g1 = r.left - pr.left, g2 = r.top - pr.top; if (g1 >= 0 && g2 >= 0 && Math.abs(g1 - g2) <= 1 && g1 < R - .5 && rad < pr.height / 2) { if (Math.abs(rad - (R - g1)) > 1.01) out.push(`corners: ${rad} px inside ${R} px with a ${g1.toFixed(0)} px gap, should be ${(R - g1).toFixed(0)}: ${name(e)}`); } break; }
  }
  return [...new Set(out)];
};
(async () => {
  const srv = await serve(), b = await browser(), G = {}; let n = 0;
  const add = (at, L) => L.forEach(x => { const k = x.replace(/ "[^"]*"$/, ""); (G[k] = G[k] || { n: 0, at }).n++; });
  const jobs = PAGES.flatMap(p => ["light", "dark"].map(c => [p, c]));
  await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { let j; while ((j = jobs.shift())) { const [[, file], c] = j, x = await b.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: c }), g = await x.newPage(); await g.goto(srv.url + file); await wait(200);
    for (const p of (await g.evaluate(() => Kit.pages()).catch(() => [])).concat([]).length ? await g.evaluate(() => Kit.pages()) : [""]) { if (p) { await g.evaluate(p => { location.hash = p; }, p); await wait(60); } n++; add(`${file}#${p} ${c}`, await g.evaluate(measure, c === "dark")); }
    /* one form, the record, and the desk switcher */
    for (const open of ['Kit.record("p2")', "Kit.desks()", "Kit.people()", '(() => { const b = document.querySelector("#page [data-do]"); if (b) b.click(); })()']) { await g.evaluate(open); await wait(420); add(`${file} ${open.slice(0, 14)} ${c}`, await g.evaluate(measure, c === "dark")); await g.keyboard.press("Escape"); await wait(170); }
    await x.close(); } }));
  for (const [k, v] of Object.entries(G)) console.log(`WRONG  ${k}  (${v.n} times, first at ${v.at})`);
  console.log(`\n${n} pages measured. ${Object.keys(G).length ? Object.keys(G).length + " kinds of thing wrong" : "Nothing wrong"}`); await b.close(); srv.close(); process.exit(Object.keys(G).length ? 1 : 0);
})();
