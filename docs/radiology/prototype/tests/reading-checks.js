/* Checks at signing: sides, contradictions, dictation left waiting, no picture, a mirrored film, and who does the next step. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8710);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8710/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await x.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => er.push(e.message)) };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0;
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(700) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), later = m => p.evaluate(m => localStorage.setItem('rr-t0', +localStorage.getItem('rr-t0') - m * 6e4), m);
  const press = async () => { await K('Escape'); await K('Control+Enter'); await w(120) }, title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  try {

    /* N13: a normal film */
    await fresh(); await go('read.html#read/c4'); let n = 0; const k = async (...a) => { n++; await K(...a) }; await k('n'); for (let i = 0; i < 4; i++) await k('Enter'); await F('#imp', 'No pneumonia.'); await C('[data-an=No]'); n++; await press(); n++;
    ok('a normal film meets the sign sheet first, with its standard lines', /Do these agree/.test(await title()) && /Standard lines you are signing[^]*No consolidation/.test(await tx('#dlg'))); await K('y'); n++; await w(200); ok(`one dialog, ${n} presses`, n <= 8 && await rec(() => JSON.parse(localStorage.getItem('rr-draft')).r.c4.st === 'signed'));
    for (const [imp, an] of [['Severe pneumonia', 'Yes'], ['Consolidated right lower lobe', 'Yes'], ['Severe pneumonia', 'No'], ['No pneumonia.', 'Yes']]) { await fresh(); await go('read.html#read/c4'); await K('n'); for (let i = 0; i < 4; i++) await K('Enter'); await F('#imp', imp); await C(`[data-an=${an}]`); await press(); ok(`stops: “${imp}”, ${an}, over standard lines`, /disagree/.test(await title())) }
    /* N7 */
    for (const imp of ['Rt renal mass', 'R renal mass', 'Bilateral renal masses', 'Renal mass']) { await fresh(); await go('read.html#read/c3'); await C('[data-lk="0|Agree"]'); await F('#imp', imp); await press(); await F('#uw', 'Arterial phase only'); await C('#uy'); await w(100); ok(`side change: “${imp}”`, /You changed the side/.test(await title()) && !await has('#cn')) }
    await fresh(); await go('read.html#read/c3'); await C('[data-lk="0|Agree"]'); await F('#imp', 'Lt renal mass, likely cancer. L4 normal.'); await press(); await F('#uw', 'Arterial phase only'); await C('#uy'); await w(100); ok('the same side written short is only wording', /You changed the report/.test(await title()) && await has('#cn'));

    /* N17 */
    await fresh(); await x.addInitScript(() => { window.SpeechRecognition = class { start() { window.__r = this } stop() { this.onend?.() } } }); await go('read.html#read/c4'); await K('F2'); await C('#dcy'); for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'No effusion.'); await C('[data-an=No]'); await p.focus('#l1');
    const say = t => rec(t => window.__r.onresult({ results: [[{ transcript: t }]] }), t); await p.keyboard.down('F2'); await say('large left effusion full stop new line second line'); await p.keyboard.up('F2'); await w(100); ok('spoken punctuation is punctuation', /Large left effusion\.\nSecond line/.test(await tx('#dic'))); await press(); ok('words still waiting stop the signature', /You dictated words/.test(await title()) && /Large left effusion/.test(await tx('#dlg')));
    await C('#dsa'); await w(100); ok('added, not signed', /Large left effusion\.\nSecond line\./.test(await p.inputValue('#l1')) && await rec(() => JSON.parse(localStorage.getItem('rr-draft')).r.c4.st === 'open')); await press(); ok('and now it contradicts “no effusion”', /disagree/.test(await title())); await C('#ub'); await p.focus('#l1'); await p.keyboard.down('F2'); await say('ignore this'); await p.keyboard.up('F2'); await F('#imp', 'Left effusion.'); await press(); await C('#dsd'); await w(100); ok('discarding goes on to the sheet', /Do these agree/.test(await title()));

    /* N19 */
    await fresh(); await p.route('**/series.js', r => r.abort()); await go('read.html#read/c4'); for (let i = 0; i < 4; i++) await F('#l' + i, 'Text here.'); await F('#imp', 'No pneumonia.'); await C('[data-an=No]'); await press(); ok('no picture, no signature', /No picture was shown/.test(await title()) && !await has('#uw') && !await has('#agy')); await C('#npf'); await w(80); ok('one press is not enough: the reader says what it was read from', await has('#npm-e') && !await has('#agy')); await p.selectOption('#npm', 'film'); await C('#npf'); await w(100); ok('unless it was read from the film', /Read from[^]*The film\. The pictures were not on the screen/.test(await tx('#dlg'))); await C('#agy'); await w(200);
    await C('[data-tab=done]'); ok('printed on the report', /Read fromThe film\. The pictures/.test(await tx('#rep'))); await go('read.html#ward/c4'); ok('and on the ward copy', /Read fromThe film\. The pictures/.test(await tx('.ph')) && !/not opened/.test(await tx('.ph')));

    /* N18 */
    await fresh(); await go('read.html#read/c4'); await C('[data-do=more]'); await C('#mo [data-do=flip], .tools [data-do=flip]'); await w(200); const mb = p.locator('.pane .mirb').first(); ok('a mirrored film carries a banner', await mb.isVisible() && /Left and right are swapped/.test(await mb.textContent())); await p.screenshot({ path: __dirname + '/_w-mir.png' });
    await C('#list [data-id=c6]'); await w(200); await C('#list [data-id=c4]'); await w(300); ok('coming back shows it the right way round', !await mb.isVisible()); await C('[data-do=more]'); await C('#mo [data-do=flip], .tools [data-do=flip]'); await w(200); await go('read.html#read/c4'); ok('so does a reload', !await mb.isVisible()); await C('[data-do=more]'); await C('#mo [data-do=flip], .tools [data-do=flip]'); await w(200); await p.locator('.mirb button').first().click(); await w(200); ok('one press turns it back', !await mb.isVisible());

    /* R17 */
    await fresh(); await go('read.html#read/c1'); await C('#nopen'); ok('today: the ward now', await p.inputValue('#no') === 'Emergency'); await F('#nw', 'Repeat MRI'); await p.selectOption('#nb', 'In 6 weeks'); ok('weeks away: not Emergency, ask', await p.inputValue('#no') === ''); await C('#nadd'); ok('and it must be chosen', /Choose who does this/.test(await tx('#no-e'))); await p.selectOption('#no', '*'); await C('#nadd'); ok('another place needs its name', await has('#not-e')); await F('#not', 'Neurology clinic'); await C('#nadd'); ok('the owner shows', /In 6 weeks[^]*Neurology clinic/.test(await tx('#nxt')));
    await go('read.html#read/c4'); await C('#nopen'); await p.selectOption('#nb', 'In 6 weeks'); ok('a ward patient keeps the ward as the suggestion', await p.inputValue('#no') === 'Medical ward 1');

    /* R15 */
    await fresh(); await go('read.html#read/c1'); await w(600); const bx = await p.locator('.pane').first().boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); for (let i = 0; i < 50; i++) { await p.mouse.wheel(0, 100); await w(25) } await w(300); const s = parseInt(await tx('[data-n=t1c]')); ok(`50 fast notches mark ${s} of 48 as seen`, s <= 6); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, -100); await w(230) } ok('slow notches count', parseInt(await tx('[data-n=t1c]')) >= s + 3);
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/reading-\w+.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
