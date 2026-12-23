/* Round 5: every route by which an answer about pregnancy arrives, followed into the scan room. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8714);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8714/', ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const page = async () => { const q = await x.newPage(); q.setDefaultTimeout(6000); q.on('pageerror', e => er.push(e.message)); return q };
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await page() };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), has = async q => await p.locator(q).count() > 0, a = n => C(`[data-a=${n}]`), sel = (q, v) => p.selectOption(q, v);
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(500) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r), rec = (f, a) => p.evaluate(f, a);
  const audit = () => rec(() => trail(record(1)).map(x => `${x.at} ${x.by}: ${x.what}`).join('\n')), title = async () => await has('#dlg[open]') ? tx('#dlt') : '';
  const who = async (n, d, m, y) => { await F('#nm', n); await F('#dd', d); await F('#mm', m); await F('#yy', y); await a('chk') };
  const pics = async () => { while (await has('[data-io]')) await p.locator('[data-io]').first().click(); await a('imok'); await C('[data-o=Done]') };
  try {
    const Jd = k => rec(k => JSON.parse(localStorage.getItem(k)), k);
    /* a request as the form and the paper forms save it. B's forms write exactly these fields */
    const req = (o = {}, vo = {}) => rec(([o, vo]) => { const D = JSON.parse(localStorage.getItem('rr-scan')) || { room: 'CT', sel: null, st: {}, down: {} }, prh = vo.prh || ''; D.req = [{ id: 'q1', rev: 1, pt: 'NANTEZA, Ruth', pn: 'LRR-433 207', dob: '11-Nov-1997', age: 29, sex: 'Female', place: 'Emergency, bed 3', ward: 1, room: 'CT', ex: 'CT head', ion: 1, side: '', pri: 'Emergency', by: 'Dr Moses Lule, Ext 2101', role: 'Intern, Emergency', q: 'Fell this morning. Bleed?', qs: 'Bleed?', views: ['Head'], here: 1, at: '10:41', pregq: 'Not known', f: [['Pregnancy', `${o.pregq || 'Not known'}. ${prh}`]], says: ['Ruth Nanteza', 11, 11, '1997'], v: { prh, ...vo }, pga: null, ...o }]; localStorage.setItem('rr-scan', JSON.stringify(D)) }, [o, vo]);
    const room = async (want = 'Not pregnant') => { await go('scan.html#p/q1'); await a('start'); await who('Ruth Nanteza', '11', '11', '1997'); const m0 = await tx('#main'); await a('exok'); const m = m0 + await tx('#main'); await C(`[data-pg="${want}"]`); await a('sfok'); return m };
    const going = () => has('[data-a=scd]');

    /* the request form and paper. Each row ends in the scan room */
    for (const [n, o, vo, re, stop] of [
      ['Not known, with words', { pregq: 'Not known' }, { prh: 'Home test was positive last week' }, /not clear[^]*Home test was positive last week/, 1],
      ['the same from paper', { pregq: 'Not known', pap: { at: '10:30', by: 'Dr Lule', ent: '10:41', eby: 'B', chk: 'C', cat: '10:45' } }, { prh: 'Home test was positive last week' }, /not clear[^]*Home test was positive last week[^]*on paper/, 1],
      ['Not known, nothing written', { pregq: 'Not known' }, {}, /./, 0],
      ['Not pregnant, stated', { pregq: 'Not pregnant' }, { prh: 'As stated by the patient' }, /Not pregnant, as stated by the patient\. No test recorded/, 0],
      ['Not pregnant, but a test is mentioned', { pregq: 'Not pregnant' }, { prh: 'She says so, but urine test positive today' }, /not clear[^]*urine test positive today/, 1],
      ['Pregnant, stated', { pregq: 'Pregnant' }, { prh: 'As stated by the patient' }, /PREGNANT, as stated by the patient\. No test recorded/, 1],
      ['May be pregnant', { pregq: 'May be pregnant' }, { prh: 'Period is late' }, /not clear[^]*Period is late/, 1],
      ['test button: positive', { pregq: 'Not known', pga: { pg: 'pos', note: 'Urine, today' } }, {}, /Pregnancy test: POSITIVE/, 1],
      ['test button: negative', { pregq: 'Not pregnant', pga: { pg: 'neg', note: 'Urine, today' } }, { prh: 'Urine, today' }, /Pregnancy test: negative/, 0],
      ['written in the question', { pregq: 'Not known', q: 'Ana mimba, she fell. Bleed?' }, {}, /own words[^]*mimba/, 1],
    ]) { await fresh(); await go('scan.html'); await req(o, vo); const m = await room(); ok(`${n}: ${stop ? 'stops' : 'goes on'}`, (await going()) === !stop); ok('  shown word for word', re.test(m)); ok('  “test” is said only when there was one', !!o.pga || !/Pregnancy test: (?:negative|POSITIVE)/i.test(m + await tx('#rec'))) }

    /* reception */
    for (const [pg, note, re, stop] of [['unclear', 'Yes or maybe', /not clear[^]*Yes or maybe[^]*at reception/, 1], ['said', 'No, as stated', /Not pregnant, as stated by the patient[^]*at reception/, 0]]) { await fresh(); await go('scan.html'); await req({ pregq: 'Not known' }); await rec(([pg, note]) => { const D = JSON.parse(localStorage.getItem('rr-scan')); D.st.q1 = { s: 'wait', here: 1, log: [], rx: [], rpg: [{ pg, note, to: 'The patient', by: 'Brenda Namutebi', at: '10:45' }] }; localStorage.setItem('rr-scan', JSON.stringify(D)) }, [pg, note]); const m = await room(); ok(`reception “${note}”: ${stop ? 'stops' : 'goes on'}, and is shown`, (await going()) === !stop && re.test(m)); await go('read.html#vet/q1'); ok('  and at vetting or after it', re.test(await tx('#mid'))) }

    /* the doctor's reply */
    for (const [q, t, pg, stop] of [['Urine test first, please, and phone me', 'Positive', '', 1], ['Could she be expecting?', 'Yes', '', 1], ['Is she on warfarin?', 'INR 4.2, pain for 3 weeks', 'na', 0], ['Is she on warfarin?', 'INR 4.2', 'na', 0], ['Pregnancy test please', '', 'nd', 0], ['Pregnancy test please', '', 'neg', 0], ['Pregnancy test please', '', 'pos', 1]]) {
      await fresh(); await go('read.html#vet/v2'); await F('#ask', q); await C('#vret'); await w(500); await rec(([t, pg]) => replysave('s2', t, pg, 'Dr Robert Tumwine'), [t, pg]); await go('read.html#vet/v2'); const m = await tx('#mid'); ok(`“${q}” → “${t || pg}”${pg === 'na' ? ', not about pregnancy' : ''}: no reply above “No test done”`, pg === 'na' ? /not about pregnancy/i.test(m) : !/No test done/.test(m));
      await C('[data-o="0"]'); await C('#vok'); await w(120); ok('  still a decision at vetting', await has('#ovr')); await F('#ovr', 'Septic and the scan cannot wait'); await C('#pov'); await w(400); await go('scan.html#p/s2'); await a('arr'); await a('start'); await who('Sandra Nakimuli', '16', '1', '1998'); ok('  the radiographer sees it', !t || (await tx('#main')).includes(t)); await a('exok'); await C('[data-pg="Not pregnant"]'); await C('[data-ra=No]'); await a('sfok'); ok(`  ${stop ? 'stops' : 'goes on'}`, (await going()) === !stop);
    }
    /* phone notes in another box */
    await fresh(); await go('scan.html'); const T = await rec(() => { const t = s => PGT.test(s); return [['Malaria test positive', 'HIV test negative', '6 weeks post op', 'Pain for 3 weeks', 'INR 4.2', 'Two lines in place', 'Expecting the result at noon'].filter(t), ['Urine test positive', 'UPT neg', '2 months gone', 'In the family way', 'ana mimba', 'She is about 8 weeks', 'Test positive', 'LMP in May', '20/40'].filter(s => !t(s))] }); ok('words about something else do not stop: ' + T[0].join(), !T[0].length); ok('words about pregnancy do: ' + T[1].join(), !T[1].length);
    /* what later answers do */
    ok('the order of answers', await rec(() => { const D = { room: 'CT', sel: null, st: {}, down: {} }, X = L => { localStorage.setItem('rr-draft', '{}'); localStorage.setItem('rr-scan', JSON.stringify(D)); localStorage.setItem('rr-draft', JSON.stringify({ day: 1, r: {}, v: { v2: { st: 'open', o: null, ask: '', asks: L.map((pg, i) => ({ k: 'Pregnancy', a: pg, pg, note: '', to: 'A', at: '10:4' + i, by: 'B' })) } } })); return pgstop('s2')?.x.pg || '' }; return [X(['pos', 'neg']), X(['saidpos', 'neg']), X(['neg', 'pos']), X(['unclear', 'neg']), X(['unclear', 'said']), X(['unclear', 'nd']), X(['neg', 'said']), X(['said'])].join() === 'pos,saidpos,pos,,unclear,unclear,,' }));

    /* N6: who said what, in the audit */
    await fresh(); await go('read.html#vet/v2'); await C('[data-hd=call]'); await F('#hto', 'Sister Rose Akol'); await C('[data-pgb=pos]'); await C('#dlg [data-hd=save]'); await w(100); await C('[data-o="0"]'); await C('#vok'); await F('#ovr', 'Septic and the scan cannot wait'); await C('#pov'); await w(400); await go('scan.html#p/s2'); await a('arr'); await a('start'); await who('Sandra Nakimuli', '16', '1', '1998'); await a('exok'); await C('[data-pg="Not pregnant"]'); await C('[data-ra=No]'); await a('sfok'); await sel('#pb', 'Dr Ruth Nankya, radiologist'); await sel('#pd', 'Go ahead'); await F('#pw', 'Blood test in the ward was negative'); await a('sfok'); const au = (await audit()).split('\n').find(l => /Blood test in the ward/.test(l)) || ''; ok('audit: ' + au, /Dr Ruth Nankya: .*Go ahead although the test was reported positive\. The patient said: not pregnant\. Reason: Blood test/.test(au) && !/Not pregnant\. Go ahead/.test(au)); ok('and in the room’s record', /Go ahead although the test was reported positive, decided by Dr Ruth Nankya/.test(await tx('#rec')));

    /* N10: a positive that comes while the images are being checked, and at every later step */
    const late = async n => { const q = await page(); await q.goto(U + 'index.html'); await q.evaluate(n => { const D = JSON.parse(localStorage.getItem('rr-draft') || '{"day":1,"r":{},"v":{}}'); D.r.xs4 = { asks: [{ k: 'Pregnancy', a: 'Positive', pg: 'pos', note: n, to: 'Sister Akol', at: '10:59', by: 'Dr Ruth Nankya' }], ver: [], st: 'open' }; localStorage.setItem('rr-draft', JSON.stringify(D)) }, n); await q.close(); await w(300) };
    for (const at of ['images', 'finish', 'sent']) { await fresh(); await go('scan.html#p/s4'); await a('start'); await who('Grace Nansamba', '4', '3', '1990'); await a('exok'); await C('[data-pg="Not pregnant"]'); await C('[data-ra=No]'); await a('sfok'); await a('ncon'); await F('#nc', 'No cannula possible'); await a('ncon2'); await a('scd'); if (at !== 'images') await pics(); if (at === 'sent') await a('send'); await late('x'); ok(`late positive at “${at}”: a red box`, /reported positive[^]*This came after the scan/.test(await tx('#main .stop'))) }
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' '), e.stack.match(/[\w-]+\.js:\d+/)?.[0]) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
