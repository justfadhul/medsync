/* Critical calls: the age of an owed call, who made each attempt, a flag that no longer fits, and withdrawing one addendum. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8708);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8708/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await x.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => er.push(e.message)) };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0;
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(700) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), later = m => p.evaluate(m => localStorage.setItem('rr-t0', +localStorage.getItem('rr-t0') - m * 6e4), m);
  const press = async () => { await K('Escape'); await K('Control+Enter'); await w(120) }, title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  try {

    /* registrar sends a critical preliminary, nobody answers; 25 minutes later a radiologist verifies it */
    await fresh(); await go('read.html'); await role('registrar'); await go('read.html#read/c4');
    for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'Right tension pneumothorax.'); await C('[data-an=No]'); await C('[data-al=CRITICAL]'); await F('#cf', 'Tension pneumothorax'); await C('#cna'); await C('#clt'); await press(); await C('#agy'); await w(200);
    await role('radiologist'); await later(25); await go('read.html#read/c4'); const o0 = await tx('#owe'); ok('owed for 25 minutes', /1 call owed, 25 min/.test(o0)); if (await has('#dlg[open]')) await C('#dlg .ix');
    await press(); await C('#agy'); await w(250); ok('verifying does not restart the clock', /1 call owed, 25 min/.test(await tx('#owe')) && await rec(() => JSON.parse(localStorage.getItem('rr-draft')).r.c4.ver.length === 1));
    ok('the desk counts from the same moment', await rec(() => OWES(record(1).E.find(e => e.pid === 'c4'))[0].at === '10:40'));
    let a = await audit(), t = a.split('\n').filter(l => /no answer/.test(l)); ok('the attempt is in the audit once, under the registrar', t.length === 1 && /Dr Ivan Ssemanda: Called Dr Sarah Kizza, no answer/.test(t[0]));
    await C('[data-tab=loop]'); await C('[data-na="c4|0"]'); await w(300); a = await audit(); t = a.split('\n').filter(l => /no answer/.test(l)); ok('a second attempt is the radiologist’s own', t.length === 2 && t.some(l => /11:05 Dr Ruth Nankya: Called Nurse in charge/.test(l)) && t.filter(l => /Ssemanda/.test(l)).length === 1);
    await C('[data-tab=done]'); await C('#wd'); await F('#wy', 'Wrong patient position'); await C('#wgo'); await w(200); ok('nor does withdrawing', /1 call owed, 25 min/.test(await tx('#owe'))); a = await audit(); ok('still no call the radiologist did not make', a.split('\n').filter(l => /no answer/.test(l)).length === 2);

    /* N16: the impression no longer fits the flag */
    await fresh(); await go('read.html'); await role('registrar'); await go('read.html#read/c4'); for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'Right tension pneumothorax.'); await C('[data-an=No]'); await C('[data-al=CRITICAL]'); await F('#cf', 'Tension pneumothorax'); await C('#clt'); await press(); await C('#agy'); await w(200);
    await role('radiologist'); await go('read.html#read/c4'); if (await has('#dlg[open]')) await C('#dlg .ix'); await F('#imp', 'Skin fold. No pneumothorax.'); await press(); ok('a critical flag against the impression stops', /disagree/.test(await title()) && /Critical: Tension pneumothorax/.test(await tx('#dlg'))); for (const c of await p.locator('[data-std]').all()) await c.check(); await C('#stk'); await w(100);
    ok('then: is it still critical?', /Is it still critical/.test(await title())); await C('#crn'); await w(80); ok('taking it off needs a reason', /ward was told this is critical/.test(await title())); await F('#ncw', 'It was a skin fold, not lung edge'); await C('#ncy'); await w(100); ok('the sign sheet still comes', await has('#cy') || await has('#agy')); if (await has('#cy')) { await C('#cy'); await w(100) } await C('#agy'); await w(200);
    ok('the ward does not see it as critical any more', await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).r.c4.ver[0]; return !v.al.CRITICAL && /skin fold/.test(v.unc.why) }));

    /* N11: addendum */
    await fresh(); await go('read.html#read/c4'); for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'Right pneumonia.'); await C('[data-an=Yes]'); await press(); await C('#agy'); await w(200); await C('[data-tab=done]');
    await F('#addt', 'Small left effusion as well.'); await C('#nopen'); await F('#nw', 'Chest drain review'); await C('#nadd'); await press(); ok('the addendum meets the patient sheet', /NAMUTEBI, Josephine/.test(await tx('#dlg .pid')) && /Small left effusion/.test(await tx('#dlg')) && /Right pneumonia/.test(await tx('#dlg'))); ok('and the side is checked', /Check the side/.test(await tx('#dlg'))); ok('nothing is released yet', await rec(() => JSON.parse(localStorage.getItem('rr-draft')).r.c4.ver.length === 1)); await C('#agy'); await w(200);
    await C('[data-wad]'); await C('[data-wag]'); ok('withdrawing it needs a reason', await has('#wy-e')); await F('#wy', 'Effusion was on another patient'); await C('[data-wag]'); await w(200);
    ok('the report still stands', await rec(() => { const r = JSON.parse(localStorage.getItem('rr-draft')).r.c4; return r.st === 'signed' && !r.ver[0].wd && !!r.ver[1].wd })); ok('a call is owed', /1 call owed/.test(await tx('#owe')));
    await C('[data-tab=loop]'); ok('and listed as an addendum', /Addendum withdrawn: Effusion was on another patient/.test(await tx('#mid')) && /Cancelled/.test(await tx('#mid'))); await go('read.html#ward/c4'); const wt = await tx('.ph'); ok('the ward sees which part to ignore', /Addendum withdrawn[^]*Do not act on it[^]*report below still stands[^]*Right pneumonia/.test(wt)); ok('audit says addendum', /Addendum withdrawn: NAMUTEBI/.test(await audit()) && !/Report withdrawn/.test(await audit()));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/reading-\w+.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
