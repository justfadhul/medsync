# Emergency desk: brief for every helper

A clickable prototype of the emergency place inside a hospital doctor's desk (Uganda, adults, sample data). One HTML page, plain JavaScript, hash routing. Not a product, not for patient care. The owner is away; do not ask questions, choose the safest sensible option and report it.

## Build
`bash em/build.sh` patches the modules in `em/` onto `base/desk.html` and writes `out.html` ("BAD" = syntax error). `bash em/pub.sh` writes the preview. Load order: module.js, resus-*.js, care.js, family.js, then the part files outcomes, consults, shift, figures, identity (`em/<part>.js` and `em/<part>.css`, picked up when present). Never edit base/, keep/, resus-page.js or resus-team.js (generated). Write only the part file your card names. Do not commit, push, publish or message anyone.

## How code extends the desk
All in one script scope. Function declarations and `var`s can be wrapped: `{ const f0 = euDecSave; euDecSave = function(p){ ... return f0.apply(this, arguments); }; }`. Base `const`s cannot be reassigned (their objects can be changed). Use your own prefix for names and data attributes, and grep first for clashes.
Helpers: `openDlg(html, "sm"?)`, `closeDlg()` (reopen after 190 ms: `euSwap(fn)`), `dh(title, sub)`, `dlg`, `ic(name, "s"|"xs")`, `esc`, `toast`, `from("source")` (source chip), `pt(id)`, `wx(p).vit` (rows [day,time,RR,SpO2,onO2,sbp,dbp,pulse,consciousness,temp,news,word,by]), `NOW_T` "10:30", `NOW_MIN`, `WD.me`, `meS()`, `gradeOf`, `slotNow(id)`, `route()`, `WD_PAGES[name] = () => html`, `crumb([...])`, `ph(icon,title,{ctx,acts})`, `foot`, `uiPass(el)`; from care.js `euBt(attr,label,cls)`, `euOpt(list,val,first)`, `euFld(label,html)`, `euNote(p,title,text)` (adds a note, returns undo), `euDone(msg, undo)` (toast with Undo, redraws), `EUX` (state), `EU_STAFF`, `euStaff`, `euSn`, `euSA`, `euPlace`, `euLvl`, `euNews`, `euRank`, `euNow()`, `EUPTS`, `euRow(p)`, `euWf(p)`, `euBoard(p)`, `euLastV`, `euDur`, `euAt`, `euCso` (tag "Awaiting CSO signature"), `EU_DOS` (to-dos: {id,t,p,by,at,src,done}), `EU_SO` (sign-off list), Decide: `EU_DE, EU_DF, euDecF, euDecW, euDecBody, euDecSave`; to-do list `euDos(unit)`; patient page `euPatient`; nav `euV5Nav`. Read care.js sections 12 to 14 and family.js first; copy their style.

## Rules (the owner's, all binding)
1. Anything Tether already knows is fetched and shown locked with a source chip. Judgement fields start empty.
2. No invented clinical numbers, doses or thresholds. Any clinical rule or list names its source and shows `euCso`. Never say anything is signed.
3. Red, amber, green only for the patient's clinical state, always with an icon and a word. Workflow states use neutral square `.tag`s. In SATS, Blue means dead.
4. No gradients between hues, no left-edge bars, no emoji, no side sheets (dialogs are centred), no sparklines, no four-hour target. Desk tokens only (`var(--fg)`, `--line`, `--surface`, `--sunk` ...), light and dark.
5. Compact, never oversized. Actions on one line. Dropdowns, not long chip lists. Fast entry: few taps, few words. Plain words, short sentences, no jargon.
6. Works at 390 px with no sideways page scroll; tap targets at least 40 px high on phones. Blood pressure is one field "118/76".
7. Motion: cubic-bezier(.16,1,.3,1) at 100, 150, 250 or 400 ms only, only if it means something.
8. "Refer out", never "Transfer". Self-harm and sexual violence patients (`p.rst`) show "Restricted": never print their reason, problem or notes outside their own record. Poisoning is shown; only intent is restricted. Restricted detail opens only for the treating team.
9. An admitted patient still in emergency belongs to the admitting team for decisions; the emergency doctor stays responsible for emergencies until the ward confirms arrival. Show "Draft rule" beside it.
10. NEWS2 is not shown for pregnant patients. Interns' decisions keep the existing countersign rules.
11. Every control works, every action has Undo where the desk offers it, state is kept in EUX, nothing is a dead mock. Every empty state has a line of text. Invented people only; they/them where pronouns are unknown.
12. Do not change ward, clinic or department pages: only act when `euIn()` or for `p.where === "emergency"`.

## Check your work
Playwright and Chromium are installed (`NODE_PATH=$(npm root -g)`); never install others. Write `check/<part>.js` like `check/fm.js`: real clicks through every path at 1440 light, 1440 dark and 390, 0 console and page errors, no sideways scroll, no control under 40 px high on the phone, no "undefined" on screen; finish within a minute. Look at your own screenshots and fix what looks poor. Existing checks that must still pass: `node check/fm.js 0`, `cd check && node fx.js 0`, `node check/cq.js 0`.
