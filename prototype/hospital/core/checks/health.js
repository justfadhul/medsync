#!/usr/bin/env node
/* Opens every page of every desk, on a computer and a phone, light and dark, and presses every button that opens a dialog.
     node core/checks/health.js                all desks
     node core/checks/health.js --desk lab     one desk (or front, kit, examples)
     node core/checks/health.js --shots DIR    a picture of every page
   Wrong is: an error or warning in the console, a missing file, sideways scroll, "undefined" or an empty label on the page,
   a dialog that doesn't open, runs off the screen or won't close, a button with no name. */
const { serve, browser, DESKS, listen, args } = require("./lib.js");
const ONLY = args("desk"), SHOTS = args("shots"), LOOKS = [["computer light", 1280, 860, "light"], ["computer dark", 1280, 860, "dark"], ["phone light", 390, 844, "light"], ["phone dark", 390, 844, "dark"]];
const PAGES = [["front", "index.html"], ["kit", "core/kit.html"], ...["one-file", "own-record", "react"].map(x => ["examples", `core/examples/${x}.html`]), ...DESKS.map(d => [d, d + "/index.html"])].filter(([d]) => !ONLY || d === ONLY);
const wait = ms => new Promise(r => setTimeout(r, ms));
const look = () => {
  const out = [], de = document.documentElement, vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }, top = document.querySelector("dialog[open]") || document.body;
  if (de.scrollWidth > innerWidth + 1) { const w = [...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(-1)[0]; out.push(`scrolls sideways (${de.scrollWidth} of ${innerWidth})${w ? " at " + w.tagName + "." + w.className : ""}`); }
  const d = document.querySelector("dialog[open]"); if (d) { const r = d.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push("the dialog runs off the screen"); for (const b of d.querySelectorAll("*")) if (b.scrollWidth > b.clientWidth + 2 && ["auto", "scroll"].includes(getComputedStyle(b).overflowX)) out.push(`the dialog scrolls sideways in ${b.className}`); }
  const t = top.innerText, m = t.match(/.{0,40}\b(undefined|NaN|\[object \w+\]|Infinity|Invalid Date)\b.{0,20}/); if (m) out.push(`says "${m[0]}"`); if (/(^|[\s:])null($|[\s,.])/m.test(t)) out.push('says "null"');
  for (const b of top.querySelectorAll("button,a[href],input,select,textarea")) if (vis(b) && !(b.innerText || "").trim() && !b.getAttribute("aria-label") && !(b.labels && [...b.labels].some(l => l.innerText.trim())) && !b.title) out.push(`a ${b.tagName.toLowerCase()} has no name: ${b.outerHTML.slice(0, 90)}`);
  for (const l of top.querySelectorAll("label,.flab,h1,h2,h3,th")) if (vis(l) && !l.textContent.trim() && !l.querySelector("input")) out.push("an empty label or heading");
  if (innerWidth < 500) for (const b of top.querySelectorAll("button,a[href],select,input:not([type=checkbox]),textarea")) if (vis(b) && !b.closest("p,.crumb,.linkbtn")) { const r = b.getBoundingClientRect(); if (b.offsetHeight < 40 && r.width > 1) out.push(`only ${b.offsetHeight} px high to tap: ${(b.innerText || b.getAttribute("aria-label") || b.tagName).trim().slice(0, 30)}`); }
  return [...new Set(out)];
};
const DEADLINE = Date.now() + 9e4;
async function one(b, url, [desk, file], [name, width, height, colorScheme], out, tally) {
  const ctx = await b.newContext({ viewport: { width, height }, colorScheme, hasTouch: width < 500, isMobile: width < 500 }), g = await ctx.newPage(); ctx.setDefaultTimeout(4000); let at = `${file} (${name})`; listen(g, () => at, out);
  await g.goto(url + file); await wait(200); const pages = await g.evaluate(() => window.Kit && document.querySelector("#app") ? Kit.pages() : []);
  for (const p of pages.length ? pages : [""]) {
    at = `${file}${p ? "#" + p : ""} (${name})`; if (p) { await g.evaluate(p => { location.hash = p; }, p); await wait(70); } tally.pages++;
    for (const x of await g.evaluate(look)) out.push(`${at}: ${x}`); if (SHOTS) await g.screenshot({ path: `${SHOTS}/${desk}${p ? "-" + p : ""}-${name.replace(" ", "-")}.png` });
    if (!/computer light|phone dark/.test(name)) continue;                    // dialogs: once wide and light, once narrow and dark
    /* one of each kind of button that opens a form or panel. A button that records at once is the walks' business. */
    const kinds = await g.evaluate(first => { const seen = new Set(), L = []; document.querySelectorAll("#page button:not([disabled]):not([aria-disabled=true]), .side button, .dock button").forEach((b, i) => { if (!first && !b.closest("#page")) return; b.dataset.chk = i; const r = b.getBoundingClientRect(), k = (b.dataset.do || "") + "|" + (b.classList.contains("name") ? "a name" : b.innerText.trim()); if (r.width && !b.closest(".seg,.more") && !seen.has(k) && !/^Print/.test(b.innerText.trim())) { seen.add(k); L.push([i, k]); } }); return L; }, p === (pages[0] || ""));
    for (const [i, k] of kinds) {
      const size = await g.evaluate(() => TH.size().added); await g.evaluate(([i, k]) => { const b = [...document.querySelectorAll("#page button, .side button, .dock button")].find(b => (b.dataset.do || "") + "|" + (b.classList.contains("name") ? "a name" : b.innerText.trim()) === k); if (b) b.click(); }, [i, k]).catch(() => { }); await wait(90); await g.waitForLoadState("load");
      if (!g.url().startsWith(url + file)) { tally.moved++; await wait(150); if (!(await g.locator("#app main").count())) out.push(`${at}: "${k.split("|")[1]}" leads nowhere`); await g.goto(url + file); await wait(150); await g.evaluate(() => { sessionStorage.clear(); }); continue; }
      await g.waitForLoadState("load"); const open = await g.evaluate(() => !!document.querySelector("dialog[open]"));
      if (open) { tally.dialogs++; const was = at; at += ` "${k.split("|")[1]}"`; await wait(190); for (const x of await g.evaluate(look)) out.push(`${at}: ${x}`); await g.keyboard.press("Escape"); await wait(175); if (await g.evaluate(() => !!document.querySelector("dialog[open]"))) out.push(`${at}: Escape doesn't close it`); at = was; }
      const now = await g.evaluate(p => { const h = location.hash.slice(1); if (p && h !== p) location.hash = p; return TH.size().added; }, p); if (now !== size) { tally.recorded++; await g.evaluate(() => TH.reset()); } await wait(30);
    }
  }
  await ctx.close();
}
(async () => {
  const srv = await serve(), b = await browser(), out = [], tally = { pages: 0, dialogs: 0, recorded: 0, moved: 0 }, jobs = PAGES.flatMap(p => LOOKS.map(l => [p, l]));
  await Promise.all(Array.from({ length: 14 }, async () => { let j; while (Date.now() < DEADLINE && (j = jobs.shift())) await one(b, srv.url, j[0], j[1], out, tally).catch(e => out.push(`${j[0][1]} (${j[1][0]}): ${String(e.message).split("\n")[0]}`)); }));
  if (jobs.length) out.push(`ran out of time with ${jobs.length} looks left. Use --desk`);
  const G = {}; for (const x of out) { const k = x.replace(/ \((computer|phone) (light|dark)\)/, ""); (G[k] = G[k] || []).push((x.match(/\(((computer|phone) (light|dark))\)/) || [])[1]); }
  for (const [k, l] of Object.entries(G)) console.log(`WRONG  ${k}  [${[...new Set(l)].join(", ")}]`);
  console.log(`\n${tally.pages} page views, ${tally.dialogs} dialogs opened, ${tally.recorded} buttons that record at once, ${tally.moved} that go to another desk. ${Object.keys(G).length ? Object.keys(G).length + " things wrong" : "Nothing wrong"}`);
  await b.close(); srv.close(); process.exit(Object.keys(G).length ? 1 : 0);
})();
