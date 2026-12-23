/* Preliminary reports on the ward: acknowledged and asked about. Short stored reports, and question with answer while vetting. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8727);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8727/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const page = async () => { const q = await x.newPage(); q.setDefaultTimeout(6000); q.on('pageerror', e => er.push(e.message)); return q };
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await page() };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0, a = n => C(`[data-a=${n}]`), sel = (q, v) => p.selectOption(q, v);
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(500) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  const who = async (n, d, m, y) => { await F('#nm', n); await F('#dd', d); await F('#mm', m); await F('#yy', y); await a('chk') };
  const pics = async () => { while (await has('[data-io]')) await p.locator('[data-io]').first().click(); await a('imok'); await C('[data-o=Done]') };
  try {
    await fresh(); await go('read.html#ward/c3'); ok('a preliminary can be acknowledged and asked about', await has('#wackp') && await has('#wqs')); await C('#wackp'); await w(150); ok('done, with who and when', !await has('#wackp') && /Dr Robert Tumwine acknowledged this at \d\d:\d\d/.test(await tx('.ph'))); ok('kept as the desk keeps it', await rec(() => { const k = wkget('c3'); return !!k.ack && record(1).E.find(e => e.pid === 'c3').reps[0].ack === k.ack })); ok('in the audit', /Acknowledged the preliminary report: NALWOGA/.test(await rec(() => localStorage.getItem('rr-log'))));
    await F('#wqt', 'Can he eat before theatre?'); await C('#wqs'); await w(150); ok('the question is sent', /Can he eat before theatre\?[^]*Waiting for an answer/.test(await tx('.ph'))); await rec(() => wkask('c3', 'Asked from the desk?', 'Dr Robert Tumwine')); await go('read.html#read/c3'); ok('both questions show on the open report', /Can he eat[^]*Asked from the desk\?/.test(await tx('#rep'))); ok('and in the list', /Questions from wards/.test(await tx('#list')));
    await F('#wak0', 'Yes, light food.'); await C('[data-wans=k0]'); await w(150); ok('answered', await rec(() => wkget('c3').wq[0].a === 'Yes, light food.')); await go('read.html#ward/c3'); ok('the ward reads the answer', /Yes, light food/.test(await tx('.ph')));
    /* a changed preliminary has to be acknowledged again */
    await rec(() => { const D = JSON.parse(localStorage.getItem('rr-draft')); D.wk.c3.k = 'older version'; localStorage.setItem('rr-draft', JSON.stringify(D)) }); await go('read.html#ward/c3'); ok('a new version is not yet acknowledged', await has('#wackp'));

    /* a stored report with too few lines */
    await fresh(); await go('read.html'); await rec(() => { const D = JSON.parse(localStorage.getItem('rr-draft')); D.r.c4 = { l: ['Clear.'], tp: {}, i: 'Normal.', an: 'No', nx: [], al: {}, cf: '', calls: [], st: 'open', ver: [], rv: 1, pre: { by: 'Dr Ivan Ssemanda', at: '10:41', i: 'Normal.', an: 'No', l: ['Clear.'], nx: [] } }; localStorage.setItem('rr-draft', JSON.stringify(D)) }); await go('read.html#read/c4'); ok('a short list opens with every line', await p.locator('.lines textarea').count() === 4 && await p.inputValue('#l0') === 'Clear.'); await go('read.html#ward/c4'); ok('and on the ward', /Preliminary report[^]*Normal\./.test(await tx('.ph')));
    ok('heading counts come from one place', await rec(() => rformn('c3') === 7 && rformn('c4') === 4 && rformn('xx1') === 3 && rformn('xu3') === 7 && rformn('xu1') === 4 && Object.values(RFORM).every(f => f.length)));

    /* a withdrawn report has to be read as withdrawn */
    await fresh(); await go('read.html#read/c4'); for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'Right pneumonia.'); await C('[data-an=Yes]'); await K('Escape'); await K('Control+Enter'); await w(150); if (await has('#uw')) { await F('#uw', 'Trauma'); await C('#uy'); await w(100) } await C('#agy'); await w(200); await go('read.html#done/c4'); await C('#wd'); await F('#wy', 'Wrong patient position'); await C('#wgo'); await w(300);
    await go('read.html#ward/c4'); ok('withdrawn: the doctor is asked to say they read it', await has('[data-wdr="0"]')); await C('[data-wdr="0"]'); await w(150); ok('marked, and gone from what is owed to the doctor', /Marked as read/.test(await tx('.wdn')) && await rec(() => record(1).E.find(e => e.pid === 'c4').wkwd.length === 1)); ok('in the audit', /Read that the report was withdrawn: NAMUTEBI/.test(await rec(() => localStorage.getItem('rr-log'))));

    /* who wrote a paper preliminary, as written */
    for (const [r, re] of [['Not on the paper', /role: Not on the paper/], ['Sonographer', /\(Sonographer\)/]]) { await fresh(); await go('read.html'); await rec(r => { const D = JSON.parse(localStorage.getItem('rr-draft')); D.r.c4 = { l: ['', '', '', ''], tp: {}, i: 'Clear.', an: 'No', nx: [], al: {}, cf: '', calls: [], st: 'open', ver: [], rv: 1, pre: { by: 'Peter Mugabe', brl: r, at: '10:41', i: 'Clear.', an: 'No', l: ['', '', '', ''], nx: [] } }; localStorage.setItem('rr-draft', JSON.stringify(D)) }, r); await go('read.html#ward/c4'); ok(`the ward reads “${r}”`, re.test(await tx('.ph')) && !/registrar/.test(await tx('.ph .wad'))); await go('read.html#read/c4'); ok('so does the radiologist', re.test(await tx('#rep'))) }

    /* the next free time comes from Booking */
    await fresh(); await go('read.html#vet/v2'); const line = await rec(() => roomline('CT')); ok('vetting says what Booking says: ' + line, (await tx('#mid')).includes('CT suite' + line)); await rec(() => { const D = JSON.parse(localStorage.getItem('rr-scan')) || { st: {} }; D.down = { CT: { why: 'Tube fault', at: '10:45' } }; localStorage.setItem('rr-scan', JSON.stringify(D)) }); await go('read.html#vet/v2'); ok('and when CT is down', /CT suiteDown since 10:45/.test(await tx('#mid')));

    /* P7: question and answer side by side */
    await go('read.html#vet/v3'); await F('#ask', 'Any fever or weight loss?'); await C('#vret'); await w(200); await rec(() => { const D = JSON.parse(localStorage.getItem('rr-scan')) || { st: {}, down: {} }; (D.rep ??= {}).v3 = { a: 'No', at: '10:50', n: 5, q: 'Any fever or weight loss?', qby: 'Dr Ruth Nankya', qat: '10:41' }; localStorage.setItem('rr-scan', JSON.stringify(D)) }); await go('read.html#vet/v3'); ok('the radiologist sees both', /Question to the doctorAny fever or weight loss\? \(Dr Ruth Nankya, 10:41\)[^]*Reply from the wardNo \(10:50\)/.test(await tx('#mid')));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/[\w-]+\.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
