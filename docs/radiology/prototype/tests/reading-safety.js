/* Safety rules of the reading room: release, comparison, side changes, critical calls, vetting. */
const { chromium } = require('playwright'), fs = require('fs'), D = require('path').resolve(__dirname, '..');
const S = require('http').createServer((q, r) => { const f = D + q.url.split('?')[0]; fs.existsSync(f) && fs.statSync(f).isFile() ? (r.setHeader('content-type', /html$/.test(f) ? 'text/html' : 'text/javascript'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()) }).listen(8705);
(async () => {
  const b = await chromium.launch(), er = [], U = 'http://localhost:8705/';
  const ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
  let x, p;
  const page = async () => { const q = await x.newPage(); q.setDefaultTimeout(4000); q.on('pageerror', e => er.push(e.message)); return q };
  const fresh = async (size = { width: 1440, height: 900 }) => { if (x) await x.close(); x = await b.newContext({ viewport: size }); await x.addInitScript(() => { try { if (!localStorage.getItem('rr-list')) localStorage.setItem('rr-list', '1') } catch { } }); p = await page() };
  const w = t => p.waitForTimeout(t), tx = q => p.textContent(q), K = k => p.keyboard.press(k), C = q => p.click(q), F = (q, v) => p.fill(q, v), vis = q => p.locator(q).first().isVisible();
  const go = async h => { await p.goto('about:blank'); await p.goto(U + h); await w(700) }, role = r => p.evaluate(r => localStorage.setItem('rad-role', r), r);
  const rec = f => p.evaluate(f);
  const lines = async (n, t = 'Text here.') => { for (let i = 0; i < n; i++) await F('#l' + i, t) };
  /* sign through every question; returns the dialog titles met on the way */
  const sign = async () => { const seen = []; await K('Escape'); await K('Control+Enter'); for (let i = 0; i < 8; i++) { await w(90); if (!await vis('#dlg[open]')) break; seen.push(await tx('#dlt')); if (await vis('#uy')) { await F('#uw', 'Not needed for this question'); await C('#uy') } else if (await vis('#stk')) { for (const c of await p.locator('[data-std]').all()) await c.check(); await C('#stk') } else if (await vis('#cy')) await C('#cy'); else if (await vis('#agy')) await C('#agy'); else break } await w(200); return seen };
  try {
    /* ── R2, R10, R19, R3 ── */
    await fresh(); await go('read.html#read/c4');
    await lines(4); await F('#imp', 'Right basal pneumonia.'); await C('[data-an=Yes]'); await K('Escape'); await K('Control+Enter'); await w(100);
    const id = await tx('#dlg .pid'); ok('sign sheet names the patient, number, birth date, exam and date', /NAMUTEBI, Josephine/.test(id) && /LRR-340 277/.test(id) && /11-Feb-1964/.test(id) && /Chest X-ray, 22-Dec-2026 08:44/.test(id));
    ok('dialog has its name', await p.getAttribute('#dlg', 'aria-labelledby') === 'dlt' && await vis('#dlg .ix')); await K('y'); await w(250);
    ok('no undo after release', !/Undo/.test(await tx('#toast')) && /Withdraw/.test(await tx('#undo')));
    await C('#undo'); await w(200); await C('#wgo'); ok('withdrawing needs a reason, beside the field', /Write why/.test(await tx('#wy-e')) && await p.getAttribute('#wy', 'aria-invalid') === 'true');
    await K('Escape'); await w(100); ok('report still stands', await rec(() => JSON.parse(localStorage.getItem('rr-draft')).r.c4.st) === 'signed');
    const rp = await tx('#rep'); ok('final has date, accession, clinical information, grade', /22-Dec-2026, 08:44/.test(rp) && /IMG-0004C/.test(rp) && /Clinical informationFever, dry cough/.test(rp) && /Reported by Dr Ruth Nankya, radiologist/.test(rp));
    ok('opened prior is compared', /Compared withChest PA, 28-Nov-2026/.test(rp));
    await F('#addt', 'One more line.'); await K('Control+Enter'); await w(150); ok('an addendum meets the patient sheet', /NAMUTEBI, Josephine/.test(await tx('#dlg .pid')) && /One more line/.test(await tx('#dlg'))); await C('#agy'); await w(150); ok('no undo on an addendum', !await p.locator('#undo').count());
    await C('#wd'); await F('#wy', 'Typing error'); await C('#wgo'); await w(200); ok('withdrawal owes the ward a call', /1 call owed/.test(await tx('#owe'))); await C('[data-tab=loop]'); await C('[data-na]'); await w(500); ok('an unanswered call about it is in the audit', await rec(() => /Called Dr Sarah Kizza about the withdrawal, no answer/.test(trail(record(1)).map(x => x.what).join('\n'))));

    /* prior never opened: one picture at a time on a phone */
    await fresh({ width: 390, height: 844 }); await go('read.html#read/c4'); await C('#sw [data-v=rep]'); await lines(4); await F('#imp', 'Right basal pneumonia.'); await C('[data-an=Yes]'); await C('#sign'); await w(100);
    ok('sheet says not compared', /Prior of 28-Nov-2026 available, not compared/.test(await tx('#dlg'))); await C('#agy'); await w(200);
    ok('report says not compared', await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).r.c4.ver[0]; return !v.cmp.y.length && /not compared/.test(v.cmp.n[0]) }));
    await go('read.html#ward/c4'); ok('ward copy says not compared', /Prior of 28-Nov-2026 available, not compared/.test(await tx('.wcmp')));

    /* ── R8: standard lines after an impression, side change, names ── */
    await fresh(); await go('read.html#read/c4'); await K('n'); for (let i = 0; i < 4; i++) await K('Enter'); await F('#imp', 'Severe left pneumonia with effusion.'); await C('[data-an=Yes]'); await K('Escape'); await K('Control+Enter'); await w(100);
    ok('contradictions stop: “no effusion” against “effusion”', /disagree/.test(await tx('#dlt')) && /says there is “effusion”/.test(await tx('#dlg')) && /says there is “pneumonia”/.test(await tx('#dlg'))); await C('#stk'); ok('the line that disagrees needs its own tick', await vis('#stk-e')); await C('#ub');
    await F('#l1', 'Left effusion.'); await F('#l0', 'Left basal consolidation.'); await K('Escape'); await K('Control+Enter'); await w(100); ok('once fixed, only the sign sheet, with the standard lines on it', /Do these agree/.test(await tx('#dlt')) && /Standard lines you are signing[^]*Normal size and outline/.test(await tx('#dlg'))); await C('#ub');
    await F('#imp', 'Severe left pneumonia with effusion and collapse.'); await K('Escape'); await K('Control+Enter'); await w(100); ok('an edit that agrees adds no stop', /Do these agree/.test(await tx('#dlt'))); await C('#ub');
    await F('#imp', 'No abnormality.'); await F('#l0', 'Clear.'); await F('#l1', 'Clear.'); await C('[data-an=No]'); await F('#imp', 'Collapse of the left lung.'); await K('Escape'); await K('Control+Enter'); await w(100); ok('“clear” lungs against a collapse stop too', /says there is “collapse”/.test(await tx('#dlg'))); await C('#ub');

    await go('read.html#read/c3'); await F('#l0', 'Mass at the upper pole of the right kidney.'); await F('#imp', 'Right renal mass.'); await C('[data-lk="0|Agree"]'); await K('Escape'); await K('Control+Enter'); await w(100); await F('#uw', 'Arterial phase only'); await C('#uy'); await w(100);
    ok('side change can’t be called wording only', /changed the side/.test(await tx('#dlt')) && !await p.locator('#cn').count() && await p.locator('.chg.sd').count() === 2); await C('#cy'); await w(80); await C('#agy'); await w(200);
    await C('[data-tab=ward]'); await C('[data-wc=c3]'); const wp = await tx('.ph');
    ok('ward sees before and after', /BeforeLeft renal mass, suspicious/.test(wp) && /NowRight renal mass\./.test(wp)); ok('ward sees the side change', /Side changed: left to right/.test(wp) && await p.locator('.ph .chg.sd').count() === 2);
    ok('registrar and radiologist both named', /Reported by Dr Ivan Ssemanda \(registrar\), verified by Dr Ruth Nankya, radiologist/.test(wp)); ok('ward sees unopened images and why', /37 of 38 images not opened before signing\. Reason: Arterial phase only/.test(wp)); ok('ward sees the comparison line', /Compared with: No earlier imaging/.test(wp));
    await C('[data-tab=done]'); await F('#addt', 'New bleed'); await C('[data-al=CRITICAL]'); await F('#cf', 'New bleed'); await C('#clt'); await C('#als [data-al=ADDITION]'); await C('#sign'); await w(80); await C('#agy'); await w(200); ok('badges are separate words', /Critical Changes management|Changes management Critical/.test(await tx('#rep .old:nth-of-type(2) .tg, #rep .old .tg >> nth=1')));

    /* ── R15: holding the key, and the reason ── */
    await fresh(); await go('read.html#read/c1'); await w(600); await K('ArrowDown'); await w(80); const s0 = await rec(() => document.querySelector('[data-n=t1c]').textContent);
    for (let i = 0; i < 30; i++) { await p.keyboard.down('ArrowDown'); await w(15) } const s1 = await tx('[data-n=t1c]'); await p.keyboard.up('ArrowDown'); await w(120); const s2 = await tx('[data-n=t1c]');
    ok(`holding the arrow marks nothing on the way: ${s0}, then ${s2}`, s0 === '2 of 48 seen' && parseInt(s1) <= 3 && parseInt(s2) <= 4); ok('it did move', /Image (2\d|3\d)/.test(await tx('.pane .bl')));
    await lines(5); await F('#imp', 'Left mass.'); await C('[data-an=Yes]'); await K('Escape'); await K('Control+Enter'); await w(80); await C('#uy'); ok('signing with unopened images needs a reason', /Write why/.test(await tx('#uw-e'))); await F('#uw', 'Patient going to theatre now'); await C('#uy'); await w(80); ok('sheet repeats it', /not opened\. Patient going to theatre now/.test(await tx('#dlg'))); await C('#agy'); await w(200);
    ok('the record keeps it for the desk', await rec(() => { const r = record(1).E.find(e => e.pid === 'c1').reps[0]; return r.un > 0 && r.unw === 'Patient going to theatre now' }));

    /* ── R7: critical call ── */
    await fresh(); await go('read.html'); await role('registrar'); await go('read.html#read/c4'); await lines(4); await F('#imp', 'Right tension pneumothorax.'); await C('[data-an=No]'); await C('[data-al=CRITICAL]'); await F('#cf', 'Tension pneumothorax'); await C('#clt'); await sign();
    await role('radiologist'); await p.evaluate(() => localStorage.setItem('rr-t0', +localStorage.getItem('rr-t0') - 12 * 6e4)); await go('read.html'); const li = await p.locator('#list').textContent();
    ok('preliminary critical pinned first', /^Critical, first[^]*NAMUTEBI[^]*Emergency, to vet|Critical, first[^]*NAMUTEBI[^]*Immediate/.test(li)); ok('row says critical and call owed, with its age', /NAMUTEBI[^]*?Critical[^]*?Call owed, 12 min/.test(li)); ok('header button ages', /1 call owed, 12 min/.test(await tx('#owe')));
    await go('read.html#ward/c4'); ok('ward banner has the number', /Call Dr Ivan Ssemanda, Ext 2162 now/.test(await tx('.ph .wdn')));
    await C('[data-tab=loop]'); ok('owed call listed with who to call', /Owed 12 min/.test(await tx('#mid')) && /Call: Dr Sarah Kizza/.test(await tx('#mid'))); await C('[data-na="c4|p"]'); ok('after no answer, the next contact', /Call next: Nurse in charge of the patient’s ward/.test(await tx('#mid')));
    await C('[data-told="c4|p"]'); ok('someone else is offered', /Someone else/.test(await tx('.whom'))); ok('no waiting time is invented', /How long to wait before the next person: not set/.test(await tx('#dlg'))); await F('#tn', 'Nurse'); await p.check('#tb'); await C('[data-tok]'); ok('“Nurse” is not a name', /by name/.test(await tx('#tm')));
    await F('#tn', 'Sister Akol'); await F('#tnr', ''); await C('[data-tok]'); ok('role is needed', /role/.test(await tx('#tm'))); await F('#tnr', 'Ward sister'); await p.uncheck('#tb'); await C('[data-tok]'); ok('read back is needed', /read it back/.test(await tx('#tm'))); await p.check('#tb'); await C('[data-tok]'); await w(100); ok('then the call is closed', !await vis('#owe'));
    ok('audit names who was tried and told', await rec(() => { const t = trail(record(1)).map(x => x.what).join('\n'); return /Called Dr Sarah Kizza, no answer/.test(t) && /Told Sister Akol, Ward sister/.test(t) }));
    await go('read.html#read/c4'); await C('[data-an=No]'); await sign(); ok('a call already made is not owed again', !await vis('#owe'));

    /* ── R1, R4, R16: vetting ── */
    await fresh(); await go('read.html#vet/v1'); ok('one name for the exam', /CT head and cervical spine/.test(await tx('#mid h2'))); await C('[data-o="1"]'); await F('#vn', 'Tilt the gantry'); await C('#vok'); await w(200);
    ok('vetted exam reaches the record', await rec(() => { const e = record(1).E.find(e => e.pid === 's1'); return e.vex === 'CT head, no contrast' && e.vet.vn === 'Tilt the gantry' && e.vet.by === 'Dr Ruth Nankya' }));
    await C('#list [data-id=v1]'); ok('shows requested and changed by', /CT head, no contrast/.test(await tx('#mid h2')) && /Requested: CT head and cervical spine\. Changed by Dr Ruth Nankya/.test(await tx('#mid'))); await C('[data-tab=ward]'); ok('requester sees the change', /SSEBUNYA[^]*CT head, no contrast[^]*You asked for CT head and cervical spine/.test(await tx('.ph')));
    await go('read.html#vet/v2'); await C('[data-o="0"]'); await C('#vok'); await w(80); ok('one stop names everything that is missing', /Pregnancy is not known/.test(await tx('#dlt')) && /Kidney function/.test(await tx('#dlg')) && /Metformin/.test(await tx('#dlg')));
    await C('#pov'); ok('needs a reason', /Write the reason/.test(await tx('#ovm'))); await C('#pt'); await w(150); ok('or asks for the test', await rec(() => { const v = JSON.parse(localStorage.getItem('rr-draft')).v.v2; return v.st === 'ret' && /kidney function \(creatinine\)/.test(v.ask) }));
    await go('read.html#vet/v4'); await C('[data-o="1"]'); await C('#vok'); await w(80); ok('routine CT with contrast stops too', /Kidney function/.test(await tx('#dlt'))); await F('#kow', 'Seen in clinic, no kidney disease known'); await C('#kgo'); await w(150); ok('named reason kept and audited', await rec(() => /Kidney function or metformin not recorded: Seen in clinic/.test(trail(record(1)).map(x => x.what).join('\n'))));
    await fresh(); await go('read.html#vet/v4'); await C('[data-o="0"]'); await C('#vok'); await w(150); ok('no contrast, no stop', !await vis('#dlg[open]'));
    await go('read.html#vet/v2'); await C('[data-o="-1"]'); await C('#vok'); ok('own protocol can’t be empty', /Write the protocol/.test(await tx('#vot-e'))); await F('#vot', 'Pelvis only, late phase'); await C('#vok'); await w(80); ok('own protocol that does not say CT: the kind is asked', /What kind of scan/.test(await tx('#dlt'))); await p.selectOption('#xk', 'ct'); await C('#xok'); await w(80); ok('own protocol still meets the pregnancy stop', /Pregnancy/.test(await tx('#dlt'))); ok('and the kidney rows, in the same stop', /Kidney function/.test(await tx('#dlg'))); await C('#dlg .ix');
    await C('#vpr'); await C('#prg'); ok('priority change needs a reason', /Write why/.test(await tx('#prw-e'))); await p.selectOption('#prt', 'Emergency'); await F('#prw', 'Now in shock'); await C('#prg'); await w(150); ok('priority change reaches every page', await rec(() => { const R = record(1), e = R.E.find(e => e.pid === 's2'); return e.pri === 'emergency' && /Priority changed from Urgent to Emergency[^\n]*Now in shock/.test(trail(R).map(x => x.what).join('\n')) }));
    await go('read.html#vet/v3'); await C('[data-old="0"]'); ok('earlier report opens', /03-Oct-2026/.test(await tx('#dlg')) && /No fracture seen/.test(await tx('#dlg')));

    /* ── R17, R18 ── */
    await fresh(); await go('read.html#read/c4'); await lines(4); await F('#imp', 'Pneumonia.'); await C('[data-an=Yes]'); await C('#nopen'); await F('#nw', 'Repeat film'); await p.selectOption('#nb', 'In 6 weeks'); await C('#nadd'); await C('#nopen'); await F('#nw', 'Clinic visit'); await p.selectOption('#nb', 'On a date'); await F('#ndd', '31'); await F('#ndm', '2'); await F('#ndy', '2027'); await C('#nadd'); ok('impossible date refused', /does not exist/.test(await tx('#nd-e'))); await F('#ndd', '3'); await C('#nadd'); await sign();
    await C('[data-tab=loop]'); const lp = await tx('#mid'); ok('due dates and the ward as owner', /02-Feb-2027/.test(lp) && /03-Feb-2027/.test(lp) && /Medical ward 1/.test(lp) && !/Overdue/.test(lp));
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('rr-draft')); d.r.c4.nx[0].due = '2026-12-20'; Storage.prototype.setItem.call(localStorage, 'x', '1'); window.__d = JSON.stringify(d) }); const keepd = await p.evaluate(() => window.__d); await p.goto('about:blank'); await p.goto(U + 'dept.js'); await p.evaluate(d => localStorage.setItem('rr-draft', d), keepd); await go('read.html#loop'); ok('overdue is marked and first', /1 overdue/.test(await tx('#mid')) && /Repeat film[^]*Overdue/.test(await tx('.lt tbody tr:first-child')));
    await C('[data-tab=ward]'); await C('[data-wc=c4]'); await F('#wus', 'Nurse'); await C('#wack'); ok('acknowledging needs a name', await vis('#wus-e')); await F('#wus', 'Sister Akol'); await C('#wack'); ok('the person who pressed is recorded', /Sister Akol acknowledged/.test(await tx('.ph'))); await F('#wqt', 'Is it TB?'); await C('#wqs'); await w(100); ok('Signed tab counts questions', /1 question/.test(await tx('[data-tab=done]')));
    ok('question and who acknowledged are in the audit', await rec(() => { const t = trail(record(1)); return t.some(x => /^Acknowledged/.test(x.what) && x.by === 'Sister Akol') && t.some(x => /Is it TB/.test(x.what) && x.by === 'Sister Akol') }));
  } catch (e) { console.log('STOP', e.message.split('\n').slice(0, 4).join(' ')); await p.screenshot({ path: __dirname + '/_safety-stop.png' }) }
  console.log([...new Set(er)].join('\n') || 'no errors'); await b.close(); S.close();
})();
