#!/usr/bin/env python3
"""Puts the Emergency module on the latest doctor desk. usage: patch.py desk.html out.html
Each edit is anchored on a function or constant name and asserts how many times it matches, so a changed desk stops the build."""
import sys,re,pathlib
H=pathlib.Path(__file__).parent; s=open(sys.argv[1],encoding='utf-8').read(); n0=len(s)
PARTS=['outcomes','consults','shift','figures','identity']   # later parts, one file each, loaded in this order
def rep(a,b,n=1):
    global s
    c=s.count(a); assert c==n,f"expected {n}, found {c}: {a[:90]}"; s=s.replace(a,b)
def arrow(name,pre):   # const f = args => body  ->  const f = args => PRE body
    global s
    m=re.findall(r'const '+re.escape(name)+r' = (\([^)]*\)|\w+) => ',s); assert len(m)==1,(name,m)
    a=f"const {name} = {m[0]} => "; rep(a,a+pre)
# lists: Emergency's patients are read only through these
rep('const pt = id => D.pts.find(p => p.id === id) || ','const pt = id => (typeof EUPTS !== "undefined" && EUPTS && EUPTS.find(p => p.id === id)) || D.pts.find(p => p.id === id) || ')
rep('const mine = () => { ','const mine = () => { if(D.place === "emergency") return euLive(); ')
rep('const allRes = () => (UP()','const allRes = () => (D.place === "emergency" ? euLive() : UP()')
arrow('wardPts','D.place === "emergency" ? euLive() : ')
arrow('where','p.where === "emergency" ? `Emergency unit · ${p.bed}` : ')
rep('bedLine = p => ','bedLine = p => p.where === "emergency" ? p.bed : ')
rep('ALL = D.pts.concat(TPTS, KPTS)','ALL = D.pts.concat(TPTS, KPTS, D.place === "emergency" ? euLive() : [])')
m=re.search(r'function obsSection\(list\)\{\s*const rows = list\.filter\(p => ',s); assert m; s=s[:m.end()]+'p.where === "emergency" || '+s[m.end():]
rep('if(p.where !== "ward" && p.where !== "team"){','if(p.where !== "ward" && p.where !== "team" && p.where !== "emergency"){')
# place switch: side bar, Demo and Menu
m=re.findall(r'\["ward","clinic"\]\.map\(k ?=> ?`<button type="button"[^`]*?\$\{k==="ward"\?"Ward":"Clinic"\}</button>`\)\.join\(""\)',s)
assert len(m)==3,len(m)
for x in m: s=s.replace(x,'euBtns(%s)'%('true' if 'ic(' in x else ''),1)
rep('(D.place === "ward" ? "Ward" : "Clinic")','placeName()')
rep('D.place === "ward" ? D.ward : D.clinic)}<br>','D.place === "emergency" ? "Emergency unit" : D.place === "ward" ? D.ward : D.clinic)}<br>')
rep('toast(`Working in the ${d.place} · switch logged`)','toast(`Working in ${d.place === "emergency" ? "Emergency" : "the " + d.place} · switch logged`)')
# rota
rep('!x ? "" : x.p.clinic ? "clinic" : "ward"','!x ? "" : x.p.unit === "eu" ? "emergency" : x.p.clinic ? "clinic" : "ward"')
rep('(x.p.clinic ? "clinic" : "ward") !== D.place','placeNow(me.id) !== D.place')
rep('const scById = id => scSlots().find(x => x.id === id);','const scById = id => scSlots().find(x => x.id === id) || euSlots().find(x => x.id === id);')
rep('const slotsToday = id => scSlots().filter(','const slotsToday = id => scSlots().concat(euSlots()).filter(')
rep('const scStaff = id => WD_STAFF.find(s => s.id === id);','const scStaff = id => WD_STAFF.find(s => s.id === id) || euStaff(id);')
rep('const meS = () => WD_STAFF.find(s => s.id === WD.me);','const meS = () => WD_STAFF.find(s => s.id === WD.me) || euStaff(WD.me);')
rep('const deskStaff = d => WD_STAFF.filter(s => deskUnitOf(s) === (d === "im" ? UNIT.id : d));','const deskStaff = d => WD_STAFF.filter(s => deskUnitOf(s) === (d === "im" ? UNIT.id : d)).concat(d === "im" ? EU_STAFF : []);')
m=re.search(r'<select data-pill="rotaunit"[^\n]*?\.map\(u => \[u\.id, u\.name\]\)\)',s); assert m; s=s[:m.end()-1]+', [["eu","Emergency unit"]])'+s[m.end():]
n=s.count('placeNow(WD.me) || D.place'); assert n in (2,3),n; s=s.replace('placeNow(WD.me) || D.place','placeNow(WD.me) || euPlaceFor(WD.me)')
rep('toast("Signed',"toast(\"Signed",s.count('toast("Signed'))
# the module, before the desk starts; its style, last
# owner, 22 Dec: an intern's emergency lines marked Now go ahead and are countersigned after; own path, ctx.hypo is untouched
rep('if(meS().grade === "intern" && !R.ctx.hypo){ const lines','if(meS().grade === "intern" && !R.ctx.hypo && p.where === "emergency"){ const m = euRxIn(R, write); delete RX_DRAFTS[p.id]; RX = null; closeDlg(); route(); toast(m); return; }\n    if(meS().grade === "intern" && !R.ctx.hypo){ const lines')
# emergency is not general medicine: every team can be asked, and a request says it comes from the emergency unit
rep('const deskTeams = () => ','const deskTeams = () => D.place === "emergency" ? CONSULT_TEAMS.concat(["Orthopaedics","Urology","Ear, nose and throat","Eyes","Paediatrics"]) : ')
rep('const placeWord = p => ','const placeWord = p => p.where === "emergency" ? euPlace(p) : ')
rep('const askFrom = () => ','const askFrom = () => D.place === "emergency" ? "Emergency unit" : ')
# the lab form says where an emergency patient really is
rep('const place = ward ? D.ward.split(" (")[0] : D.clinic.split(" (")[0];','const eu = p.where === "emergency", place = eu ? "Emergency unit" : ward ? D.ward.split(" (")[0] : D.clinic.split(" (")[0];')
rep('<span class="flab">${ward?"Ward":"Clinic"} ${from(ward?"bed board":"clinic line")}</span>','<span class="flab">${eu?"Unit":ward?"Ward":"Clinic"} ${from(eu?"emergency board":ward?"bed board":"clinic line")}</span>')
rep('<span class="flab">${ward?"Bed":"Room"} ${from(ward?"bed board":"clinic line")}</span>','<span class="flab">${eu?"Space":ward?"Bed":"Room"} ${from(eu?"emergency board":ward?"bed board":"clinic line")}</span>')
rep('${esc(ward ? p.bed : CLINIC.rooms[0])}','${esc(eu ? euPlace(p) : ward ? p.bed : CLINIC.rooms[0])}')
rep('${esc(ward?p.bed:CLINIC.rooms[0])}','${esc(eu?euPlace(p):ward?p.bed:CLINIC.rooms[0])}')
rep('${["Ward nurse","Lab phlebotomy"].map(','${(eu ? ["Emergency nurse",meS().name,"Lab phlebotomy"] : ["Ward nurse","Lab phlebotomy"]).map(')
rep('p.res.filter(r=>/07|08|05/.test(r[5]))','p.res.filter(r=>p.where === "emergency" ? euLrT(r) && r[6] !== "Awaited" : /07|08|05/.test(r[5]))',3)
# the prescribing tool, opened from an emergency assessment
rep('<span class="overline">1 · Medicine</span>${rrBox}','<span class="overline">1 · Medicine</span>${euRxBox(r)}${rrBox}')
rep('${!r.ctx.hypo && !rxUnitOff(p) ? `<div class="field"><span class="flab">Order sets','${!r.ctx.hypo && p.where !== "emergency" && !rxUnitOff(p) ? `<div class="field"><span class="flab">Order sets')
rep('const found = q ? RX_FORM.filter(','const found = q ? euRxFind(p).filter(')
rep("""      if(mt.usual) out += `<div class="field"><span class="flab">Usual orders""","""      const eu = euRxUsual(r); if(eu !== null) return eu;\n      if(mt.usual) out += `<div class="field"><span class="flab">Usual orders""")
rep('${draftBox}<div class="dlg-cols rx-grid">${left}${mid}<div class="rx-col">${right}${basket}</div></div>','${draftBox}<div class="dlg-cols rx-grid${p.where === "emergency" ? " eu-rxg" : ""}">${left}${mid}<div class="rx-col">${right}${basket}</div></div>')
rep('(rxRow0(m, typeof p === "object" ? p : null))}</span>${stTag(m[1])}<span class="rx-ona">','(p.where === "emergency" && /as charted/.test(m[0]) ? m[0] : rxRow0(m, typeof p === "object" ? p : null))}</span>${stTag(m[1])}<span class="rx-ona">')
rep('<div class="seg" role="group" aria-label="Where">${[["all","All"],["ward","Ward"],["clinic","Clinic"]]','<div class="seg" role="group" aria-label="Where"${euIn() ? " hidden" : ""}>${[["all","All"],["ward","Ward"],["clinic","Clinic"]]')
rep('["Oral","IV","IM","SC","Inhaled","Rectal"].filter(v => !mt.rt','["Oral","IV","IM","SC","Inhaled","Rectal"].concat(p.where === "emergency" ? ["Under the tongue"] : []).filter(v => !mt.rt')
js=(H/'module.js').read_text().replace('/*DATA*/',(H/'data.js').read_text()); js+='\n'+(H/'resus-core.js').read_text()+'\n'+(H/'resus-page.js').read_text()+'\n'+(H/'resus-team.js').read_text()+'\n'+(H/'care.js').read_text()+'\n'+(H/'family.js').read_text()+''.join('\n'+(H/(f+'.js')).read_text() for f in PARTS if (H/(f+'.js')).exists()); assert '</script' not in js
boot=[x for x in s.split('\n') if x.startswith('if(!deskStaff(DESK).some(x => x.id === WD.me))')]; assert len(boot)==1
rep(boot[0],js+'\n'+boot[0])
i=s.index('</head>'); assert s.count('</style>')>=1
m=[x.start() for x in re.finditer('</style>',s)]; last=max(x for x in m if x<s.index('<aside class="side"')); s=s[:last]+'\n'+(H/'module.css').read_text()+(H/'resus.css').read_text()+(H/'care.css').read_text()+''.join('\n'+(H/(f+'.css')).read_text() for f in PARTS if (H/(f+'.css')).exists())+s[last:]
open(sys.argv[2],'w',encoding='utf-8').write(s); print('patched',n0,'->',len(s))
