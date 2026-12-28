const a=require('./base1.json'),b=require('./'+process.argv[2]);const D={};let same=0;
for(const k in a){if(a[k]===b[k]){same++;continue}const kk=k.split('|').slice(3).join('|');
 const A=(a[k]||'').split('\n'),B=(b[k]||'MISSING').split('\n');const add=B.filter(x=>!A.includes(x)),del=A.filter(x=>!B.includes(x));const sig=JSON.stringify([add.slice(0,12),del.slice(0,8)]);(D[sig]=D[sig]||[]).push(k)}
console.log('same',same,'of',Object.keys(a).length);for(const s in D)console.log(D[s].length,D[s].slice(0,3).join('  '),s.slice(0,500));
