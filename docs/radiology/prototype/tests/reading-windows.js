/* Two windows on one record: nothing signed is lost, an idle window writes nothing, one report is signed once. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8707);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8707/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x;
  const fresh = async () => { if (x) await x.close(); x = await b.newContext({ viewport: { width: 1440, height: 900 } }) };
  const win = async h => { const p = await x.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => er.push(e.message)); await p.goto(U + h); await p.waitForTimeout(700); return p };
  const dr = p => p.evaluate(() => JSON.parse(localStorage.getItem('rr-draft'))), raw = p => p.evaluate(() => localStorage.getItem('rr-draft')), log = p => p.evaluate(() => (JSON.parse(localStorage.getItem('rr-log')) || []).map(x => x.what).join('\n'));
  const write = async (p, n, imp, an = 'Yes') => { for (let i = 0; i < n; i++) await p.fill('#l' + i, 'Text here.'); await p.fill('#imp', imp); await p.click(`[data-an="${an}"]`) };
  const sign = async p => { await p.keyboard.press('Escape'); await p.keyboard.press('Control+Enter'); for (let i = 0; i < 6; i++) { await p.waitForTimeout(120); if (!await p.locator('#dlg[open]').count()) break; if (await p.locator('#uy').count()) { await p.fill('#uw', 'Not needed for this question'); await p.click('#uy') } else if (await p.locator('#agy').count()) await p.click('#agy'); else break } await p.waitForTimeout(250) };
  try {
    /* the reviewer’s steps: idle on the ward view, the other window signs, then a click on the title */
    await fresh(); const a = await win('read.html#ward'), c = await win('read.html#read/c4');
    await write(c, 4, 'Right basal pneumonia.'); await sign(c); const s0 = await raw(c);
    ok('signed in window 2', (await dr(c)).r.c4.ver.length === 1); await a.click('#ttl'); await a.waitForTimeout(600);
    ok('a click in the idle window writes nothing', await raw(a) === s0); ok('no “No longer stands” in the audit', !/No longer stands/.test(await log(a)));
    ok('the idle window shows the new report by itself', /NAMUTEBI/.test(await a.textContent('.ph')));
    /* two windows sign different exams */
    await a.click('[data-tab=read]'); await a.waitForTimeout(200); await a.goto('about:blank'); await a.goto(U + 'read.html#read/c6'); await a.waitForTimeout(700); await c.goto('about:blank'); await c.goto(U + 'read.html#read/c5'); await c.waitForTimeout(700);
    await write(a, 4, 'No sign of TB.', 'No'); await write(c, 6, 'Right upper lobe nodule.'); await sign(a); await sign(c); const d = await dr(c);
    ok('both reports survive', d.r.c4.ver.length === 1 && d.r.c6.ver.length === 1 && d.r.c5.ver.length === 1); ok('every exam has its own revision', d.r.c6.rv > 0 && d.r.c5.rv > 0 && d.r.c4.rv > 0);

    /* both windows on MUGISHA, both sign */
    await fresh(); const m = await win('read.html#read/c1'), n = await win('read.html#read/c1');
    ok('banner says the first one stands', /The first report signed is the one that stands/.test(await n.textContent('#clm')));
    await write(m, 5, 'Left occipital mass.'); await m.waitForTimeout(500); await n.fill('#imp', 'Right occipital mass.'); await n.waitForTimeout(500);
    await m.click('.hd h2'); await m.waitForTimeout(200); await sign(m); await n.waitForTimeout(200); let e = await dr(n);
    ok('first signature stands', e.r.c1.ver.length === 1);
    const first = e.r.c1.ver[0].i; await sign(n); e = await dr(n); ok('second signature refused', e.r.c1.ver.length === 1 && e.r.c1.ver[0].i === first);
    ok('window 2 shows the first report', new RegExp(first.replace('.', '\\.')).test(await n.textContent('#rep')) && /Signed by Dr Ruth Nankya at .*in another window/.test(await n.textContent('#clm')));

    /* another window signs while this one has other words on the screen */
    await fresh(); const p = await win('read.html#read/c4'), q = await win('read.html#read/c4');
    await write(q, 4, 'Left pneumonia.');
    /* typed at the same moment: nothing has reached the other window yet */
    await Promise.all([p.fill('#imp', 'Right pneumonia.'), q.fill('#imp', 'Left basal pneumonia.')]); await p.waitForTimeout(700);
    const h1 = await p.locator('[data-held]').count(), h2 = await q.locator('[data-held]').count();
    ok('two drafts at once: one window is asked which to keep', h1 + h2 === 2); const h = h1 ? p : q, o = h1 ? q : p, mine = await h.inputValue('#imp');
    await h.keyboard.press('Escape'); await h.keyboard.press('Control+Enter'); await h.waitForTimeout(150); ok('it can’t be signed before that', /Choose which draft/.test(await h.textContent('#msg')) && !await h.locator('#dlg[open]').count());
    await h.click('[data-held=mine]'); await h.waitForTimeout(700); ok('the kept draft is saved and shown in both', (await dr(o)).r.c4.i === mine && await o.inputValue('#imp') === mine);
    await Promise.all([p.fill('#imp', 'Right pneumonia, one.'), q.fill('#imp', 'Left pneumonia, two.')]); await p.waitForTimeout(700); const z = await p.locator('[data-held]').count() ? p : q, y = z === p ? q : p, zt = await z.inputValue('#imp');
    for (let i = 0; i < 4; i++) if (!await y.inputValue('#l' + i)) await y.fill('#l' + i, 'Text here.'); await sign(y);
    ok('the late window is told, with what stands and what was not saved', /Already signed/.test(await z.textContent('#dlt')) && (await z.inputValue('#lw')).includes(zt)); await z.screenshot({ path: __dirname + '/_w-first.png' });

    /* the sign sheet is open when the other window signs */
    await fresh(); const s = await win('read.html#read/c4'), t = await win('read.html#read/c4'); await write(s, 4, 'Pneumonia.'); await s.waitForTimeout(600); await s.keyboard.press('Escape'); await s.keyboard.press('Control+Enter'); await s.waitForTimeout(150); ok('sheet is open', await s.locator('#agy').count() === 1);
    await t.waitForTimeout(200); await sign(t); await s.waitForTimeout(200); ok('it closes when the other window signs', !await s.locator('#dlg[open]').count()); await s.keyboard.press('y'); await s.waitForTimeout(150); ok('still one signature', (await dr(s)).r.c4.ver.length === 1);

    /* a write that never reached this window as an event */
    await fresh(); const g = await win('read.html#read/c4'); await write(g, 4, 'Mine.'); await g.waitForTimeout(600);
    await g.evaluate(() => { const d = JSON.parse(localStorage.getItem('rr-draft')), r = d.r.c4; Object.assign(r, { st: 'signed', rv: r.rv + 1, ver: [{ kind: 'Final', at: '10:41', by: 'Dr Paul Okello', l: r.l, i: 'First.', an: 'Yes', al: {}, cf: '', nx: [], tries: [] }] }); localStorage.setItem('rr-draft', JSON.stringify(d)) });
    await g.keyboard.press('Escape'); await g.keyboard.press('Control+Enter'); await g.waitForTimeout(200); const gd = (await dr(g)).r.c4; ok('a signature is refused even then', gd.ver.length === 1 && gd.ver[0].by === 'Dr Paul Okello' && /First\./.test(await g.textContent('#rep')));

    /* vetting and a new day */
    await fresh(); const v = await win('read.html#vet/v3'), k = await win('read.html#vet/v3'); await v.click('[data-o="0"]'); await v.click('#vok'); await k.waitForTimeout(400); ok('a request decided elsewhere shows its decision', /Accepted/.test(await k.textContent('#rep')));
    const r0 = await raw(k); await k.click('#ttl'); await k.waitForTimeout(500); ok('and the idle window writes nothing', await raw(k) === r0); await v.evaluate(() => { localStorage.removeItem('rr-draft') }); await k.waitForTimeout(400); ok('a new day clears the old decision', await k.locator('#vok').count() === 1); await k.click('#ttl'); await k.waitForTimeout(500); ok('an old window does not bring yesterday back', !(JSON.parse(await raw(k) || '{}').v || {}).v3);
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/reading-windows.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
