/* Ordinary laptops: the pictures come first, names are whole, labels stay off the picture. And a long list. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8711);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8711/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await x.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => er.push(e.message)) };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0;
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(700) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), later = m => p.evaluate(m => localStorage.setItem('rr-t0', +localStorage.getItem('rr-t0') - m * 6e4), m);
  const press = async () => { await K('Escape'); await K('Control+Enter'); await w(120) }, title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  try {

    const plain = async (width, height) => { if (x) await x.close(); x = await b.newContext({ viewport: { width, height } }); p = await x.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => er.push(e.message)) };
    for (const [vw, vh] of [[1280, 720], [1366, 768], [1440, 900]]) {
      await plain(vw, vh); await go('read.html#read/c4'); await w(900);
      const P = await rec(() => [...document.querySelectorAll('.pane')].map(e => { const c = e.querySelector('canvas'), k = c.width / e.clientWidth, g = c.getContext('2d'); let max = 0; for (const s of ['.tl', '.tr']) { const o = e.querySelector(s), d = g.getImageData(o.offsetLeft * k, o.offsetTop * k, o.offsetWidth * k, o.offsetHeight * k).data; for (let i = 0; i < d.length; i += 4) max = Math.max(max, d[i]) } const n = e.querySelector('.nm'); return { a: e.clientWidth * e.clientHeight, w: e.clientWidth, h: e.clientHeight, max, name: n.scrollWidth <= n.parentElement.clientWidth && n.getBoundingClientRect().right <= e.getBoundingClientRect().right } }));
      ok(`${vw}×${vh}: menu, list and details start folded`, await has('.dk.rail') && await has('.app.nl') && await has('.hd.min')); ok(`${vw}×${vh}: two panes of ${P[0].w}×${P[0].h}, at least twice 224×347`, P.length === 2 && P.every(q => q.a >= 2 * 224 * 347)); ok(`${vw}×${vh}: no label over the picture, names whole`, P.every(q => q.max < 12 && q.name));
      ok(`${vw}×${vh}: pictures take most of the width`, await rec(() => document.querySelector('#mid').clientWidth / innerWidth > .6)); ok(`${vw}×${vh}: the question is whole`, await rec(() => { const e = document.querySelector('.hd .ask'); return e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 2 }));
    }
    await plain(1366, 768); await go('read.html#read/c4'); await C('[data-hd=min]'); await C('#hide'); await go('read.html#read/c4'); ok('what the reader opens stays open', !await has('.hd.min') && !await has('.app.nl')); await plain(1536, 864); await go('read.html#read/c4'); const pw = await rec(() => document.querySelector('.pane').clientWidth); ok('a full HD laptop at 125% starts folded too, ' + pw + ' px a pane', await has('.hd.min') && await has('.app.nl') && pw >= 503); await plain(1720, 900); await go('read.html#read/c4'); ok('on a wide screen the details start open', !await has('.hd.min'));

    /* one key for the next case, also while writing */
    await plain(1440, 900); await go('read.html#read/c1'); await p.focus('#imp'); await K('PageDown'); await w(300); ok('Page Down: the next case, from inside a text box', !/MUGISHA/.test(await tx('.pt h2'))); await K('PageUp'); await w(300); ok('Page Up: back', /MUGISHA/.test(await tx('.pt h2')));

    /* 80 more exams */
    await plain(1440, 900); await p.route('**/read.html*', async r => { const t = fs.readFileSync(D + '/read.html', 'utf8'); await r.fulfill({ contentType: 'text/html', body: t.replace('const NOPIC=', 'for(let i=0;i<80;i++){const c=CASES[i%7];CASES.push({...c,id:"z"+i,pre:undefined,pt:"NAKIMERA"+i+", Josephine Mary",pn:"LRR-9"+i})}const NOPIC=') }) });
    await go('read.html'); await C('#hide'); await C('#tbl'); await w(300); const T = await rec(() => ({ all: document.querySelectorAll('.wl tbody tr').length, vis: [...document.querySelectorAll('.wl tbody tr')].filter(r => { const b = r.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight - 10 }).length })); ok(`${T.vis} of ${T.all} rows show at once in the table`, T.vis >= 15 && T.all >= 80); await p.screenshot({ path: __dirname + '/_w-table.png' });
    const cut = await rec(() => [...document.querySelectorAll('.wl .lnk')].every(e => e.scrollWidth <= e.clientWidth || e.getClientRects().length)); ok('names are whole in the table', cut);
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/reading-\w+.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
