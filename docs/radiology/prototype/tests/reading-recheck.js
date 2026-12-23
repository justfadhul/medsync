/* The lead radiologist's recheck, reading side: addresses that lead nowhere, phoned answers, sides, contradictions and where the message sits. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8721);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8721/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const page = async () => { const q = await x.newPage(); q.setDefaultTimeout(6000); q.on('pageerror', e => er.push(e.message)); return q };
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await page() };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0, a = n => C(`[data-a=${n}]`), sel = (q, v) => p.selectOption(q, v);
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(500) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  const who = async (n, d, m, y) => { await F('#nm', n); await F('#dd', d); await F('#mm', m); await F('#yy', y); await a('chk') };
  const pics = async () => { while (await has('[data-io]')) await p.locator('[data-io]').first().click(); await a('imok'); await C('[data-o=Done]') };
  try {
    /* P8 */
    await fresh(); await go('scan.html#p/x1'); await a('start'); await who('Ronald Mukasa', '8', '2', '2018'); await C('[data-sd=Left]'); await a('exok'); await a('sfok'); await a('scd'); await C('[data-in="0"]'); await C('[data-rj="0|Wrong patient"]');
    for (const [h, re, n] of [['read/x1', /images are locked/, 'locked images'], ['read/o2', /not been matched/, 'an unmatched outside film'], ['read/zz9', /No exam has this address/, 'an unknown address'], ['read/s4', /NANSAMBA[^]*not been scanned yet/, 'a scan not done yet'], ['vet/zz9', /No exam has this address/, 'an unknown request']]) { await go('read.html#' + h); ok(`${n}: can’t be opened, and nobody else is shown`, /This exam can’t be opened/.test(await tx('#mid')) && re.test(await tx('#mid')) && !/MUGISHA/.test(await tx('#hd')) && !await has('#sign')) }
    await C('#mid [data-tab=read]'); ok('one press back to the list', /MUGISHA/.test(await tx('#hd')));

    /* P9 */
    await go('read.html#read/c5'); await p.waitForFunction(() => !document.querySelector('.pane .ld'), null, { timeout: 30000 }); await C('[data-do=tri]'); await w(300); ok('side letters have a dark backing', await rec(() => { const e = document.querySelector('.panes.tri .or'), c = getComputedStyle(e); return /0, 0, 0, 0\.78/.test(c.backgroundColor) && c.color === 'rgb(255, 255, 255)' }));

    /* N7, and what is not a side change */
    await fresh(); await go('read.html#read/c3'); const imp = async t => { await F('#imp', t); await K('Escape'); await K('Control+Enter'); await w(120); if (await has('#uw')) { await F('#uw', 'Trauma'); await C('#uy'); await w(120) } if (await has('[data-std]')) { for (const c of await p.locator('[data-std]').all()) await c.check(); await C('#stk'); await w(100) } const r = [await title(), await tx('#dlg')]; await C('#dlg .ix'); return r };
    await C('[data-lk="0|Agree"]'); for (const t of ['B/L renal masses.', 'b/l renal masses.', 'Rt renal mass.', 'Renal mass.']) ok(`side change: ${t}`, /changed the side/.test((await imp(t))[0]));
    ok('“Trauma” is a reason', !await has('#uw')); for (const t of ['Left renal mass. Normal right kidney.', 'Left renal mass. No right renal mass.']) { const r = await imp(t); ok(`not a side change: ${t}`, /changed the report/.test(r[0])) } ok('sides moved to the other kidney are caught', /changed the side/.test((await imp('Right renal mass. Normal left kidney.'))[0]));

    /* a contradiction is mended where it is shown */
    await fresh(); await go('read.html#read/c4'); await p.waitForFunction(() => !document.querySelector('.pane .ld'), null, { timeout: 30000 }); await w(200); await K('n'); while (await has('[data-ok]')) await p.locator('[data-ok]').first().click(); await F('#imp', 'No pneumonia. Old healed rib fractures.'); await C('[data-an=No]'); await K('Escape'); await K('Control+Enter'); await w(150); ok('ribs against “No abnormality seen”', /disagree/.test(await title()));
    await F('[data-fx1="3"]', 'Old healed rib fractures.'); await C('#stk'); await w(150); ok('the line is changed there, and the next step is the sign sheet', await has('#agy') && await p.inputValue('#l3') === 'Old healed rib fractures.'); await C('#ub'); await F('#imp', 'Hilar lymphadenopathy. No pneumonia.'); await K('Escape'); await K('Control+Enter'); await w(150); ok('hilar nodes against a normal mediastinum', /disagree/.test(await title()) && /lymphadenopathy/.test(await tx('#dlg'))); await C('#dlg .ix');

    /* P13 */
    await fresh({ width: 1366, height: 768 }); await go('read.html#read/c4'); for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'No pneumonia.\nSecond line.\nThird line.'); await C('[data-an=No]'); await K('Escape'); await K('Control+Enter'); await w(120); if (await has('#uw')) { await F('#uw', 'Trauma'); await C('#uy') } await w(100); await C('#agy'); await w(300); ok('the message covers neither the report nor the pictures', await rec(() => { const t = document.querySelector('#toast'), r = t.getBoundingClientRect(); return !t.hidden && ['#rep', '#mid', '#hd'].every(q => { const e = document.querySelector(q).getBoundingClientRect(); return r.bottom <= e.top || r.top >= e.bottom || r.right <= e.left || r.left >= e.right }) }));

    /* N8 leftovers */
    await fresh(); await go('read.html#vet/v2'); const call = async (to, o) => { await C('[data-hd=call]'); await F('#hto', to); for (const k in o) await F(`[data-hk="${k}"]`, o[k]); await C('#dlg [data-hd=save]'); await w(100) };
    await call('Sister Rose Akol', { 'Metformin': 'Takes metformin', 'Creatinine': '70 micromol per L' }); ok('phoned metformin is on the vetting page', /Metformin[^]*Takes metformin\. By phone/.test(await tx('#mid')) && !/MetforminNot recorded/.test(await tx('#mid')));
    await call('Dr Robert Tumwine', { 'Creatinine': '170 micromol per L' }); ok('a second call corrects the first, and both are kept', /170 micromol per L\. By phone[^]*Before that: 70 micromol per L/.test(await tx('#mid')) && await rec(() => phoned('s2', 'kid').a === '170 micromol per L')); const au = await audit(); ok('both in the audit', /70 micromol/.test(au) && /170 micromol/.test(au));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/[\w-]+\.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
