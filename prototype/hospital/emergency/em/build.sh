#!/bin/bash
# build.sh: sample data, resus files, patch onto the doctor desk, syntax check. Writes ../out.html
cd "$(dirname "$0")"; node gen.cjs >/dev/null && python3 mk44.py && python3 patch.py ${1:-../base/desk.html} ../out.html && python3 - <<'P'
import re
s=open('../out.html').read()
for i,x in enumerate(re.findall(r'<script[^>]*>(.*?)</script>',s,re.S)): open(f'../check/s{i}.js','w').write(x)
P
for f in ../check/s?.js; do node --check $f || echo BAD $f; done; echo syntax done
