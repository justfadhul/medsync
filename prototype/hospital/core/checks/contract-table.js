/* Writes the event table in contract.md from record.js, so the two can't disagree.
   node core/checks/contract-table.js          writes it
   node core/checks/contract-table.js --check  only says whether it is up to date */
const fs = require("fs"), path = require("path"), F = path.join(__dirname, "../contract.md");
const TH = require("../record.js"), A = "<!-- table:start -->", B = "<!-- table:end -->";
const f = t => x => `\`${x}\`${t.values[x] ? ` (${t.values[x].join(", ")})` : ""}`;
const rows = TH.types().map(t => `| \`${t.type}\` | ${t.from.join(", ")} | ${t.whoText || (t.who ? t.who.join(", ") : "any staff")}${t.patient ? ", the patient" : ""} | ${t.need.map(f(t)).join(" ") || "–"} | ${t.may.map(f(t)).join(" ") || "–"} | ${t.makes ? `\`${t.makes}\`` : "–"} | ${t.amend ? "yes" : ""} |`);
const table = [A, "| Event | Desks that send it | Who may | Must have | May have | New id | Can be put right |", "|---|---|---|---|---|---|---|", ...rows, B].join("\n");
const s = fs.readFileSync(F, "utf8"), i = s.indexOf(A), j = s.indexOf(B), out = s.slice(0, i) + table + s.slice(j + B.length);
if (process.argv.includes("--check")) { const ok = out === s && s.includes(`Version ${TH.version}`); console.log(ok ? "contract.md matches record.js" : "contract.md is out of date: run node core/checks/contract-table.js"); process.exit(ok ? 0 : 1); }
fs.writeFileSync(F, out); console.log(rows.length + " events written");
