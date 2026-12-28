import re
from pathlib import Path
K=Path('../keep/v43'); T=(K/'resus-team.js').read_text().split('\n')
def ln(start):
    m=[i for i,l in enumerate(T) if l.startswith(start)]; assert len(m)==1,(start,len(m)); return m[0]
def grab(a,n=1): i=ln(a); return '\n'.join(T[i:i+n])
def fn(a):  # function up to the next line that ends with } and next starts a new statement
    i=ln(a); j=i
    while not (T[j].rstrip().endswith('}') or T[j].rstrip().endswith('; }')) or (j+1<len(T) and T[j+1].startswith((' ','\t'))): j+=1
    return '\n'.join(T[i:j+1])
o=['/* ── Arrest, the simple version: the team is called, CPR is timed, and afterwards the team writes a report that follows the ALS steps. Replies and arrivals are SAMPLE. The fuller version is kept in keep/v43. ── */']
for a in ['var RZT_WAIT','var RZT_OC','var RZT_SIM','var RZT_ST','var RZT_DNR','var rzzB','var rzPlc']: o.append(grab(a))
o.append('Object.assign(RZ, {lock:null});')
o.append(fn('function rzAlGo')); o+= [grab('var rzWayR')]; o.append(fn('function rzTm(')); o.append(grab('var rzHere').split(', rzCrew')[0]+';'); o.append(grab('function rzWiden')); o.append(grab('function rzAlSync')); o.append(grab('var rzTag'))
o.append(grab('function rzSee')); o.append(fn('function rzStartNow')); o.append(grab('function rzPre')); i=ln('var rzDnr'); o.append('\n'.join(T[i:i+2]).replace('${rzCnt(R)}',''))
o.append(grab('function rzWake')); o.append(grab('function rzUnwake')); o.append(grab('var rzTmKey')); o.append(grab('var rzCert')); o.append(grab('function rzRepPage')); o.append(grab('WD_PAGES.resus')); o.append(grab('function rzFalse')); o.append(grab('var me0')); o.append(grab('var rzJoinB'))
s='\n'.join(o)
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(a,s.count(a)); s=s.replace(a,b)
sub(' R.bed = 1; RZ.due = {};','')
sub('st:EUX.stable[p.id]};','st:EUX.stable[p.id], rp:R.rp, from:R.from};')
sub('R.pre = null; }','if(u.rp && u.rp.ok && R.old) R.old = R.old.filter(x => x !== u.rp); if(u.rp && u.rp.ok || !u.rp) R.rp = u.rp || null; R.from = u.from; R.pre = null; }')
sub('if(rzWayR(p, R)) return;','if(rzWayR(p, R)) return; rzRoll(p, R, t);')
(Path('resus-team.js')).write_text(s+'\n'+Path('simple.js').read_text())
# page
P=(K/'resus-page.js').read_text()
def ps(a,b,n=1):
    global P
    assert P.count(a)==n,(a[:60],P.count(a)); P=P.replace(a,b)
def cut(a,b):
    global P
    i=P.index(a); j=P.index(b,i); P=P[:i]+P[j:]
cut('/* the console: one tap for each thing','function rzCause(')
i=P.index('    const add = (id, t, s, b) => out.push([id, t, s, b]), off'); j=P.index('  } else if(S.phase === "rosc"){ if(N.next.id'); P=P[:i]+'    out.push(["cpr", "CPR is going on", "", ""]);\n'+P[j:]
ps('S.phase === "arrest" ? [["Since arrest", "arr"], ["This cycle", "cyc"]]','S.phase === "arrest" ? [["CPR for", "cpr"]]')
ps('return k === "arr" ? rzClk(n - S.arrestAt) : k === "cyc" ? (S.sinceCheck || S.noMonitor ? `${rzClk(Math.min(el, 5999))}<small>of 2:00</small>` : "–")','return k === "cpr" ? rzClk((r => r.length ? n - r[r.length - 1][0] : 0)(rzRuns(p, rzGet(p), n))) : k === "tot" ? rzMin(rzTot(p, rzGet(p), n))')
ps('const el = n - S.anchor; return','return')
ps(' : k === "adr" ? S.adrAt == null ? S.adr ? "?" : "None" : rzClk(n - S.adrAt)','')
ps('if(ph === "arrest" && !rzWay(p) && R.bed !== 0)','if(ph === "arrest" && !rzWay(p))')
ps('ph === "arrest" ? (rzWay(p) ? "" : rzCon(p, R, S)) : ph === "rosc"','ph === "rosc"')
ps('acts = ph === "arrest" ? rzWay(p) ? "" : rzCon0(p, R, S) : ','acts = ph === "arrest" ? "" : ')
ps('${ph === "arrest" && !rzWay(p) ? `<div>${rzTeam(p, R, S)}</div>` : ""}','')
ps('repb = S.arrestAt != null ? rzzB("Resus report", "rep") : ""','repb = ""')
ps('`<div class="rz-bar">${repb}</div>`','""'); ps('${repb}',''); ps('repb = "", ','')
ps('<div data-rznx>${rzNextH(p, R)}</div>${acts}','${S.arrestAt != null && ph !== "arrest" ? rzRepCard(p, R, S) : ""}<div data-rznx>${rzNextH(p, R)}</div>${acts}')
if 0: ps('${acts}${R.stay','${S.arrestAt != null && ph !== "arrest" ? rzRepCard(p, R, S) : ""}${acts}${R.stay')
ps('S.phase + L.map(x => x[0] + x[1]).join("|") + S.causes + rzTmKey(R)','S.phase + (S.phase === "arrest" ? "" : L.map(x => x[0] + x[1]).join("|")) + rzTmKey(R)')
i=P.index('\n  <section class="card"><div class="card-h"><h2>The arrest in numbers'); j=P.index('`; }',i); P=P[:i]+'${rzNumH(p, R)}'+P[j:]
cut('var rzNum = S','\n/* a living patient')
ps('${rzB(`${ic("plus","s")}Add earlier`, "back", null, "sec sm")}','')
ps('Object.keys(RZ_ROL).filter(k => k !== "comp" || S.phase === "arrest").map','Object.keys(RZ_ROL).filter(k => S.phase === "living" ? k !== "comp" : k === "lead").map')
ps(' · ${fil} of 5 roles filled','${S.phase === "living" ? ` · ${fil} of 5 roles filled` : ""}')
cut('function rzBack(p)','function rzRosc(p)'); cut('function rzRosc(p)','function rzDeath(p)')
i=P.index('  if(a === "back") return rzBack(p);'); j=P.index('  if(a === "ab")',i); P=P[:i]+P[j:]
i=P.index('  if(a === "beat")'); j=P.index('});\nfunction rzSel(',i); P=P[:i]+'  '+P[j:]
ps('if(a === "rosc") return rzRosc(p); if(a === "roscsave"){ const sg = rzPk("sg"); closeDlg(); if(S.hands != null) rzEv(R, rzNow(), "on"); rzPut(p, "rosc", {sg}); return window.scrollTo(0, 0); }','if(a === "rosc"){ rzPut(p, "rosc"); return window.scrollTo(0, 0); }')
i=P.index('if(a === "stopsave"){'); j=P.index('}',P.index('scrollTo(0, 0);',i))+1; P=P[:i]+'if(a === "stopsave") return rzStopSave(p, R);'+P[j:]
cut('var rzStUp = ','var rzDUp = '); ps('if(g === "ob1") rzStUp(); ','if(g === "ob1") rzStUp(); '); ps('if("rzwhy" in d) rzStUp(); ','if("rzwhy" in d) rzStUp(); ')
ps('if(RZ.beat){ clearInterval(RZ.beat); RZ.beat = 0; } return; }','return; }')
i=P.index('A:`${S.roscAt ? `First rhythm'); j=P.index('${v ? `BP',i); P=P[:i]+'A:`${S.roscAt ? rzCare(p, R) + " " : ""}'+P[j:]
ps(', first = rzLines(R).find(e => e.k === "rhythm" && !e.vd)','')
ps('b.querySelector("[data-rznx]").innerHTML = rzNextH(p, R); else','{ const z = b.querySelector("[data-rznx]"); if(z) z.innerHTML = rzNextH(p, R); else RZ.key = ""; } else')
ps('this.sn[WD.me] = v; }}; delete p.back; }','this.sn[WD.me] = v; }}; else lt.at = rzAt(S.lostAt); delete p.back; }')
ps('S.phase === "arrest" ? "" : L.map','S.phase === "arrest" && !rzWay(p) ? "" : L.map')
Path('resus-page.js').write_text(P)
