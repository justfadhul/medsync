// capture text of every page for every cadre and place; usage: node cap.js file out.json
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const [,,file,out,only]=process.argv;const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1440,height:900}});
const errs=[];pg.on('pageerror',e=>errs.push('PAGE '+e.message));pg.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|ERR_/.test(m.text()))errs.push('CON '+m.text())});
await pg.route(/^https?:/,r=>r.abort());
const R={};
for(const desk of only.split(',')){
 await pg.addInitScript(d=>{try{localStorage.clear();localStorage.setItem('tether-desk',d)}catch(_){}},desk);
 await pg.goto('file://'+file);await pg.waitForTimeout(300);
 const who=await pg.evaluate(()=>deskStaff(DESK).filter(s=>s.unit!=='eu').map(s=>[s.id,s.grade]));
 for(const [id,g] of who)for(const place of desk==='im'?['ward','clinic']:['ward']){
  const res=await pg.evaluate(async({id,place,desk})=>{const o={};WD.me=id;D.place=place;WD.round.sel=null;
   const L=['today','patients','round','calls','results','jobs','consults','discharge','handover','clinic','clinic/tests','clinic/notes','clinic/screen','schedule','rota','cfig','dept','htests','labs','clerking','review'];
   const P=[...D.pts.filter(p=>p.where==='ward').slice(0,3),...D.pts.filter(p=>p.where==='clinic').slice(0,2),...TPTS.slice(0,3)].map(p=>p.id);
   const tabs=['overview','plan','obs','treatment','results','notes','access'];
   const all=L.concat(P.flatMap(p=>tabs.map(t=>'patient/'+p+'/'+t)),['review/p1','clerking/p3','review/c1']);
   for(const h of all){history.replaceState(null,'','#'+h);D.place=place;try{route()}catch(e){o[h]='THROW '+e.message;continue}
     o[h]=document.querySelector('#page').innerText;o['side|'+h]=document.querySelector('.side').innerText;}
   for(const [n,f] of [['demo',()=>dlgDemo()],['menu',()=>dlgMenu()],['role',()=>dlgRole()],['callup',()=>dlgCallUp(pt('p1'))],['find',()=>dlgFind()],['order',()=>dlgOrder(pt('p1'))],['rx',()=>dlgRx(pt('p1'))],['note',()=>dlgNote(pt('p1'))]]){try{if(dlg.open)dlg.close();f();o['dlg|'+n]=dlg.innerText;}catch(e){o['dlg|'+n]='THROW '+e.message}if(dlg.open)dlg.close();}
   return o;},{id,place,desk});
  for(const k in res)R[[desk,id,place,k].join('|')]=res[k];
 }}
fs.writeFileSync(out,JSON.stringify(R));console.log(Object.keys(R).length,'pages; throws',Object.entries(R).filter(x=>/^THROW/.test(x[1])).slice(0,6),'errors',errs.length,[...new Set(errs)].slice(0,8));await b.close();})();
