/* Private learning: before and after, for the registrar and that radiologist alone. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8725);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8725/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const page = async () => { const q = await x.newPage(); q.setDefaultTimeout(6000); q.on('pageerror', e => er.push(e.message)); return q };
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await page() };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0, a = n => C(`[data-a=${n}]`), sel = (q, v) => p.selectOption(q, v);
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(500) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  const who = async (n, d, m, y) => { await F('#nm', n); await F('#dd', d); await F('#mm', m); await F('#yy', y); await a('chk') };
  const pics = async () => { while (await has('[data-io]')) await p.locator('[data-io]').first().click(); await a('imok'); await C('[data-o=Done]') };
  try {
    const sign = async () => { await K('Escape'); await K('Control+Enter'); await w(120); if (await has('#uy')) { await F('#uw', 'Arterial phase only needed'); await C('#uy'); await w(120) } };
    await fresh(); await go('read.html'); await role('radiologist'); await go('read.html#read/c3'); await C('[data-lk="0|Agree"]'); await F('#l2', 'Small cyst in the pancreas of NALWOGA.'); await sign(); ok('the note is offered in the step that was there already', /changed the report/.test(await title()) && await has('#lnn')); await F('#lnn', 'Look again at the pancreas tail, Margaret is a good example'); await C('#cn'); await w(100); ok('and adds no step', await has('#agy')); await C('#agy'); await w(300);
    const all = await rec(() => JSON.parse(localStorage.getItem('rr-learn')).l); ok('kept once, before and after', all.length === 1 && all[0].before.length === 1 && /No abnormality/.test(all[0].before[0][1]) && /Small cyst/.test(all[0].after[0][1]) && all[0].by === 'Dr Ivan Ssemanda' && all[0].vby === 'Dr Ruth Nankya'); ok('no patient name is stored in the words', !/nalwoga|margaret|288/i.test(JSON.stringify(all, (k, v) => ['id', 'rv', 'rl'].includes(k) ? undefined : v)));
    await C('[data-tab=learn]'); ok('the verifier sees it', /Small cyst/.test(await tx('#mid')) && !/NALWOGA|LRR-/.test(await tx('#mid'))); ok('no number on the tab', !/\d/.test(await tx('#tabs [data-tab=learn]'))); await p.screenshot({ path: __dirname + '/_w-learn.png' });
    await role('registrar'); await go('read.html#learn'); ok('so does the registrar', /Dr Ruth Nankya changed it/.test(await tx('#mid')) && /Look again at the pancreas/.test(await tx('#mid')) && !/NALWOGA|Margaret/.test(await tx('#mid'))); await C('[data-lsn]'); await w(100); ok('marked as seen, it joins the teaching list', /Teaching list/.test(await tx('#mid')) && !await has('[data-lsn]'));
    for (const r of ['lead', 'radiographer', 'reception', 'doctor', 'sonographer', 'all']) { await role(r); await go('read.html#learn'); ok(`${r}: nothing`, !/Small cyst|pancreas tail/.test(await tx('body')) && await rec(() => learns().length === 0)) }
    await go('index.html#quality'); let t = await tx('body'); await go('index.html#audit'); t += await tx('body'); await go('index.html#register'); t += await tx('body'); ok('not on Quality, the audit or the register', !/pancreas tail|Learning/.test(t) && !/rr-learn|teaching/i.test(t)); ok('not in the audit log', !/pancreas tail|learning/i.test(await rec(() => localStorage.getItem('rr-log'))) && !/pancreas tail/.test(await rec(() => localStorage.getItem('rr-draft'))));
    /* unchanged: nothing is written */
    await fresh(); await go('read.html'); await role('radiologist'); await go('read.html#read/c3'); await C('[data-lk="0|Agree"]'); await sign(); ok('an unchanged report goes straight to the sign sheet', await has('#agy')); await C('#agy'); await w(200); ok('and writes nothing', await rec(() => !localStorage.getItem('rr-learn')));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/[\w-]+\.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
