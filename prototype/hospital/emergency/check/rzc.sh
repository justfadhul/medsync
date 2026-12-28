cd "$(dirname "$0")"; (cat ../em/resus-core.js; echo 'module.exports={next:rzNext,active:rzActive,RULE:RZ_RULE}') > ../resus-review/als-core.mine.js
sed 's#./als-core.js#./als-core.mine.js#; s#"./als-core"#"./als-core.mine.js"#' ../resus-review/als-core.test.js > ../resus-review/mine.test.js; node ../resus-review/mine.test.js | grep -v "^ok"
