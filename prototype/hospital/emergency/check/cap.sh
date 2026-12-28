#!/bin/bash
# parallel capture: cap.sh file outprefix
for g in im card,neph inf,gi resp,neu endo,haem; do node cap.js $1 $2.$g.json $g & done; wait
node -e 'const fs=require("fs");const o={};for(const g of ["im","card,neph","inf,gi","resp,neu","endo,haem"])Object.assign(o,JSON.parse(fs.readFileSync(process.argv[1]+"."+g+".json")));fs.writeFileSync(process.argv[1]+".json",JSON.stringify(o))' $2; rm $2.*,*.json $2.im.json
