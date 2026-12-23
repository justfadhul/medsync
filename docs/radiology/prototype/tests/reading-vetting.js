/* Vetting: a question never stops an emergency, vetting after the scan never renames it, and phone results are asked for and shown. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8709);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8709/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await x.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => er.push(e.message)) };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0;
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(700) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), later = m => p.evaluate(m => localStorage.setItem('rr-t0', +localStorage.getItem('rr-t0') - m * 6e4), m);
  const press = async () => { await K('Escape'); await K('Control+Enter'); await w(120) }, title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  try {

    /* N2 */
    await fresh(); await go('read.html#vet/v1'); ok('the page says a question does not hold up the scan', /A question does not hold up this scan/.test(await tx('#msg'))); await F('#ask', 'What is his INR?'); await C('#vret'); await w(300);
    ok('the scan is still allowed, and the question travels with it', await rec(() => { const R = record(1), q = vet(PT.find(q => q.id === 's1')); return q.ok === 1 && q.after === 1 && /INR/.test(q.ask.q) && q.ask.by === 'Dr Ruth Nankya' }));
    await C('#list [data-id=v1]'); ok('it stays on the list, and can be vetted now', /No answer yet/.test(await tx('#rep')) && await has('#vok')); await C('[data-o="0"]'); await C('#vok'); await w(200); ok('accepted without waiting', await rec(() => JSON.parse(localStorage.getItem('rr-draft')).v.v1.st === 'ok'));
    await fresh(); await go('read.html#vet/v1'); await F('#ask', 'Not needed at all'); await C('#vdec'); await w(300); ok('only a decline stops it', await rec(() => { record(1); return !vet(PT.find(q => q.id === 's1')).ok }));

    /* N6 */
    const started = s => rec(s => { const d = JSON.parse(localStorage.getItem('rr-scan') || '{}'); d.st = { ...d.st, s1: { s, t0: '10:40', at: s === 'done' ? '10:41' : '', log: [], rx: [], out: s === 'done' ? 'Done' : '', rv: 1 } }; localStorage.setItem('rr-scan', JSON.stringify(d)) }, s);
    await fresh(); await go('read.html'); await started('done'); await go('read.html#vet/v1'); ok('after the scan there is nothing to choose, only to agree or not', !await has('[data-o]') && /What was doneCT head and cervical spine/.test(await tx('#rep')));
    await C('#van'); ok('disagreeing needs words', /Write what should/.test(await tx('#vaw-e'))); await F('#vaw', 'Head alone was enough for this question'); await C('#van'); await w(300);
    ok('the exam keeps its name', await rec(() => { const e = record(1).E.find(e => e.pid === 's1'); return !e.vex && e.exam === 'CT head and cervical spine' })); ok('the disagreement is kept, with an order of events', await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).v.v1; return v.agree.y === 0 && /Head alone/.test(v.agree.w) && v.n > 1e12 && v.by === 'Dr Ruth Nankya' }));
    await C('#list [data-id=v1]'); ok('shown under the radiologist’s name', /Does not agree with what was done[^]*Head alone/.test(await tx('#rep')) && /^CT head and cervical spine/.test(await tx('#mid h2')));
    await fresh(); await go('read.html#vet/v1'); await C('[data-o="1"]'); const q = await x.newPage(); await q.goto(U + 'dept.js'); await q.evaluate(() => localStorage.setItem('rr-scan', JSON.stringify({ st: { s1: { s: 'scan', t0: '10:40', log: [], rv: 1 } } }))); await w(300); ok('a scan that starts meanwhile changes the page', await has('#vay')); await K('Control+Enter'); await w(200); ok('agreeing is one press', await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).v.v1; return v.agree.y === 1 && v.o == null }));

    /* N8 */
    await fresh(); await go('read.html#vet/v2'); await C('[data-hd=call]'); await w(100); const f = await tx('#dlg'); ok('one call asks for pregnancy, kidney function and metformin', /Pregnancy/.test(f) && /Creatinine/.test(f) && /Metformin/.test(f) && !/Kidney function/.test(f));
    await F('#hto', 'Sister Akol'); await F('[data-hk="Pregnancy"]', 'Test negative'); await F('[data-hk="Creatinine"]', '70 µmol/L'); await F('[data-hk="Metformin"]', 'Not taking it'); await C('[data-hd=save]'); await w(500);
    ok('the results reach every page, with who and when', await rec(() => ['kid', 'met', 'preg'].every(k => { const t = phoned('s2', k); return t && t.a && t.to === 'Sister Akol' && /^\d\d:\d\d$/.test(t.at) })));
    await C('[data-o="0"]'); await C('#vok'); await w(100); const d = await tx('#dlg'); ok('one stop, showing what was said by phone', /70 µmol\/L[^]*By phone, not confirmed/.test(d) && /Test negative/.test(d) && /Not taking it/.test(d)); ok('it does not clear itself', await has('#pov')); await F('#ovr', 'Phone results are fine and she is septic'); await C('#pov'); await w(250);
    ok('one reason covers all of it, no second stop', !await has('#dlg[open]') && await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).v.v2; return v.st === 'ok' && v.ov && v.kov }));
    await fresh(); await go('read.html#vet/v2'); await C('[data-o="0"]'); await C('#vok'); await w(80); await C('#pt'); await w(250); ok('or one message asks for everything', await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).v.v2; return v.st === 'ret' && /pregnancy test/.test(v.ask) && /creatinine/.test(v.ask) && /metformin/.test(v.ask) }));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/reading-\w+.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
