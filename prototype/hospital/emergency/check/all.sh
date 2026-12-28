cd "$(dirname "$0")"; F=$PWD/../out.html; rm -f r.*.txt
printf '%s\n' light:emergency phone:emergency dark:emergency light:ward light:clinic phone:ward phone:clinic dark:ward dark:clinic rules | xargs -P4 -I{} bash -c 'x={}; if [ $x = rules ]; then node rules.js > r.zrules.txt 2>&1; else node emerg.js '$F' ${x%%:*} ${x##*:} > r.${x/:/-}.txt 2>&1; fi'
cat r.*.txt; bash cap.sh $F after >/dev/null; node diff.js after.json
