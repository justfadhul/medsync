/* the doctor named on a paper scan: never the patient, and what the paper says about an unlisted doctor is kept */
const {chromium}=require('playwright'),fs=require('fs'),D=require('path').resolve(__dirname,'..');
const S=require('http').createServer((q,r)=>{const f=D+q.url.split('?')[0];fs.existsSync(f)&&!f.endsWith('/')?(r.setHeader('content-type',/html$/.test(f)?'text/html':'text/javascript'),r.end(fs.readFileSync(f))):(r.statusCode=404,r.end())}).listen(8892);
(async()=>{const b=await chromium.launch(),p=await b.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));const ok=(n,v)=>console.log(v?'ok  ':'FAIL',n);await p.goto('http://localhost:8892/reception.html');await p.waitForTimeout(400);
const t=(n,o)=>p.evaluate(([n,o])=>isdoc(n,o),[n,o]);
ok('the patient is refused, both ways round',!(await t('Ruth Nanteza',{pt:'NANTEZA, Ruth'})).ok&&!(await t('Nanteza Ruth',{pt:'NANTEZA, Ruth'})).ok);
ok('an intern is refused until the CSO decides',!(await t('Dr Moses Lule',{})).ok);
ok('a listed doctor is accepted',(await t('Dr Ruth Nankya',{})).ok);
ok('an unlisted doctor with no details is marked',/no role or phone recorded/.test((await t('Dr Peter Okot',{})).n||''));
ok('and with details they are kept',/Physician, 0772 000 111/.test((await t('Dr Peter Okot',{role:'Physician',tel:'0772 000 111'})).n||''));
const src=fs.readFileSync(D+'/reception.html','utf8');ok('the paper form always passes the patient to the check',!/isdoc\(v[.\[][^,)]*\)/.test(src)&&/pgdecide\(p\.id,\{doctor:v\.pdoc,\.\.\.pdop/.test(src));
console.log([...new Set(er)].join('\n')||'no errors');await b.close();S.close()})()
