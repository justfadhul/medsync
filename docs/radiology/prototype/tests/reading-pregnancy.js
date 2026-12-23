/* An answer about pregnancy that arrives after the scan was sent shows on the reading page. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8717);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8717/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const page = async () => { const q = await x.newPage(); q.setDefaultTimeout(6000); q.on('pageerror', e => er.push(e.message)); return q };
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await page() };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0, a = n => C(`[data-a=${n}]`), sel = (q, v) => p.selectOption(q, v);
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(500) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  const who = async (n, d, m, y) => { await F('#nm', n); await F('#dd', d); await F('#mm', m); await F('#yy', y); await a('chk') };
  const pics = async () => { while (await has('[data-io]')) await p.locator('[data-io]').first().click(); await a('imok'); await C('[data-o=Done]') };
  try {
    /* an ordinary lumbar X-ray, asked for, done and sent */
    await fresh(); await go('request.html'); await sel('#me', '0'); await C('[data-c="1"]'); await F('#q', 'Is there a fracture?'); await sel('#ex', 'X-ray lumbar spine'); await F('#find', 'Tender lower back'); await C('[data-k="pri|Emergency"]'); await F('#pw', 'Fell from a height'); await C('[data-k="pregq|Not pregnant"]'); await F('#prh', 'As stated by the patient'); await F('#who', 'Dr Lule 0700 000 101'); await a('send');
    const id = await rec(() => JSON.parse(localStorage.getItem('rr-scan')).req.at(-1).id); await role('all'); await go('scan.html#p/' + id); if (await has('#main [data-a=arr]')) await a('arr'); await a('start'); await who('Ruth Nanteza', '11', '11', '1997'); await a('exok'); await C('[data-pg="Not pregnant"]'); await a('sfok'); await a('scd'); await pics(); await a('send');
    await go('read.html#read/x' + id); ok('ordinary: no pregnancy box on the reading page', !/came after the scan/.test(await tx('#rep')) && !/Pregnancy: read this first/.test(await p.innerText('body')));
    await F('#imp', 'No fracture seen.'); const q = await page(); await q.goto(U + 'forms.html'); await q.evaluate(id => pgadd({ pid: id, pg: 'pos', how: 'phone', to: 'Sister Rose Akol', by: 'Dr Moses Lule' }), id); await w(900);
    const words = async () => p.innerText('body');
    ok('a positive after the scan was sent: red box while the report is being written', /Pregnancy test reported positive\. This came after the scan/.test(await tx('.old.pgl[role=alert]')) && /Sister Rose Akol/.test(await tx('.old.pgl[role=alert]'))); ok('  the words already typed are kept', await p.inputValue('#imp') === 'No fracture seen.'); ok('  the list says so', /Pregnancy: read this first/.test(await words()));
    await go('read.html#read/x' + id); ok('  and after a reload', await has('.old.pgl[role=alert]')); await go('scan.html#p/' + id); ok('  the room sees it too', /This came after the scan/.test(await tx('#main .stop')));
    /* signed, then a second answer */
    await go('read.html#read/x' + id); for (let i = 0; i < 4; i++) if (await has('#l' + i)) await F('#l' + i, 'Text here.'); if (await has('[data-src=film]')) await C('[data-src=film]'); if (await has('[data-an=No]')) await C('[data-an=No]'); await F('#imp', 'No fracture seen.'); await K('Escape'); await K('Control+Enter'); await w(200); for (const m of await p.locator('[data-must]').all()) await m.click(); await K('y'); await w(400); const st = await rec(id => JSON.parse(localStorage.getItem('rr-draft')).r['x' + id].st, id); if (st !== 'signed') console.log('not signed:', (await tx('#rep')).replace(/\s+/g, ' ').slice(0, 900)); await go('read.html#done/x' + id); ok('  still there on the signed report', st === 'signed' && await has('.old.pgl[role=alert]'));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/[\w-]+\.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
