# Ward Doctor Desk: guide for finishing the prototype

You are picking up a working prototype. Read this file to the end before you change anything. Then read
`SPEC.md` beside it (what the original desk did, the exact clinical rules, and the 20-point critique this
rebuild answers). Everything below was true at commit `12d4f46f` on branch `claude/epic-pascal-zg2var`.

## 1. What this is

A doctor's ward desk for one invented medical ward ("Ward 3B", six patients, pretend time Mon 30 Nov 11:50),
built only from Tether Kit parts (`components/tether-kit`). It is a prototype page, not part of the app:
nothing is saved, and it is published as an artifact the owner reviews and comments on.

- Live page: https://claude.ai/artifact/372qvin72fDiykYSdhCHp6 (keep this URL; never create a second one).
- The owner reviews on the page and sends comments from it. Each comment is a small, concrete fix: do it,
  republish, reply in that comment's thread, and write one line in the session.

## 2. Where everything is

| File (`scripts/tether-kit/`)      | What it holds                                                                                                                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ward-data.ts`                    | Every person, result, order and option list, copied word for word from the first prototype, plus the ported rules (`news2`, `newsBand`, `vitalsDue`, `labFlag`, `classifyBP`, `glucoseStatus`). **Do not edit the data.**                                                       |
| `ward-store.ts`                   | The one state object (`WardState`, `seed()`), the desk context (`useDesk()`), and the rules every page reads: `scoreOf`, `orderTag`, `planProgress`, `readiness`, `onCall`, `seniorsAbove`, `teamLead`, `rotaNeedsMe`, and draft edits `draftNote`, `draftLab`, `draftStopMed`. |
| `ward-parts.tsx`                  | Shared parts: `Score`, `Block`, `VitalChips`, `PatientSummary`, and the single `PlanByProblem` (Keep / Change / Stop).                                                                                                                                                          |
| `ward.tsx`                        | `WardSite`: shell, side menu, search palette, Demo controls, and the host for the desk-wide dialogs.                                                                                                                                                                            |
| `ward-home.tsx`                   | Ward home (rows / sheet / cards, "Needs you" inbox, bed plan, staff stack) and the Ward round.                                                                                                                                                                                  |
| `ward-inbox.tsx`                  | Calls (+ Advice, Call up), Results (+ Seen), Jobs, Consults, `ResultList`.                                                                                                                                                                                                      |
| `ward-rx.tsx`                     | Prescribing page, `MedicineLines`, `PrescribeDialog`.                                                                                                                                                                                                                           |
| `ward-leave.tsx`                  | Discharge (+ dialog) and Handover.                                                                                                                                                                                                                                              |
| `ward-team.tsx`                   | Schedule, Rota, Calendar.                                                                                                                                                                                                                                                       |
| `ward-chart.tsx`                  | Patient chart (seven tabs), `OrderDialog`, `ReviewDialog`.                                                                                                                                                                                                                      |
| `ward-check/look.cjs`, `flow.cjs` | Playwright helpers (section 5).                                                                                                                                                                                                                                                 |

How the pieces talk:

- A page reads `const { s, mut, me, senior, hod, intern, now, say, go, openChart, ask, ... } = useDesk()`.
- State changes only through `mut((draft) => { ... })`; the function edits a private copy in place.
- Dialogs used from more than one page open with `ask({ kind: "rx" | "order" | "seen" | "advice" | "callup" |
"discharge" | "review", ... })`; `ward.tsx` renders them.
- Every stamp uses `now` (the fixed pretend time). Actions never move the clock.
- Roles come from Demo → "Signed in as". Senior = consultant or senior house officer. The head of department
  reads but does not change clinical pages.

## 3. Rules you must not break

Clinical safety (owner rules, no exceptions):

1. **No dose is ever suggested, prefilled or defaulted.** Lines read "dose as prescribed" unless the doctor
   typed one. No invented reference ranges, no invented patients, appointments or results. If the data does
   not have it, the page does not show it.
2. Data and clinical wording stay word for word from `ward-data.ts` and `SPEC.md` §12.
3. Decision support only: the page never acts for the doctor.

Kit rules (`docs/tether-kit/RULEBOOK.md` is the authority; `tests/design/tether-kit.test.ts` enforces part of it):

1. Red, amber and green are for the patient's clinical state only, always with an icon and a word
   (`StatusTag`, `ScoreChip`, `ScoreBreakdown`, `DoseCell`, `CriticalResult`). Workflow state uses `Tag`.
2. Only `--tk-*` tokens, the seven type steps (`text-micro|cap|ui|body|title|head|fig`) and the corners
   `rounded-mark|ctl|card|panel|full`. No hex, no `truncate`, no `line-clamp`; one line only through `ONE_LINE`.
3. Pop-ups are centred `Dialog`s. No side sheets or drawers. No left-edge accent bars. No gradients.
4. Motion carries meaning and never runs by itself: 150 ms colour, 250 ms unfold, 40 ms stagger
   (`UNFOLD`, `ARRIVE`, `arrive(i)`), `cubic-bezier(0.16, 1, 0.3, 1)`, off under reduced motion.
5. A control a role cannot use is shown disabled with a reason (`Button disabledReason`), never hidden.
6. Simulators stay under Demo or are labelled "Demo:"; they never sit among clinical buttons unlabelled.
7. Prefer a kit part over hand-written markup. Before using a part, read its props in `components/tether-kit`
   (`COMPONENTS.md` lists them). If a part is wrong for everyone, fix the kit and run the kit tests.

React/lint traps already met: no `Math.random`, `Date.now` or ref reads during render; no reassigning module
variables from a component (use a module-level setter); Tailwind `hidden` plus `inline-flex` conflict (put the
display in the variant); `@container` only on elements with an explicit size.

## 4. How to work

1. Read the file you will change first; pre-commit reformats files, so match the text on disk, not memory.
2. Make one change at a time. After each: build, look at it (section 5), then move on.
3. Before saying something works, drive it in the browser and look at the screenshot yourself. Report what
   you checked and what you did not. Do not claim a flow you did not click through.
4. When a comment or request is ambiguous, pick the reading that respects the rules above, do it, and say in
   your reply what you chose and what the other reading would be.

## 5. Build, check, publish, commit

```bash
cd /home/user/medsync
OUT=<your scratchpad>/ward-out

# build the page (html + components/bundle.js + components/bundle.css)
node scripts/tether-kit/build-previews.mjs $OUT ward

# look: node look.cjs <dir> <width> <light|dark> <steps...>; writes s-<width>-<scheme>-<name>.png into <dir>
# steps: nav:Label  click:ExactButton  has:ButtonRegex  radio:Name  tab:Name  key:Escape  type:text  wait:ms  shot:name
node scripts/tether-kit/ward-check/look.cjs $OUT 1440 light shot:home nav:Schedule shot:schedule
node scripts/tether-kit/ward-check/look.cjs $OUT 390 dark shot:home      # prints SIDEWAYS on sideways scroll

# click-path through the main actions (run look.cjs once first: it writes the index.html flow.cjs serves)
node scripts/tether-kit/ward-check/flow.cjs $OUT

# checks
npx eslint components/tether-kit scripts/tether-kit tests/design/tether-kit.test.ts
npx vitest run tests/design/tether-kit.test.ts
npx tsc --noEmit -p .            # about two minutes; run it before every commit
```

Known in `flow.cjs`: four steps report FAIL because of the script, not the page ("cards hover", "calendar
event", "chart access", "chart review sign"). Fix the script's selectors when you extend it; the sign button
is correctly locked until every review step is done, and "Ask to go" is correctly off for an event you already
attend.

Publish with the Artifact tool: `file_path` = `$OUT/tether-ward.html`, `url` = the live URL above, `root` =
`$OUT`, `files` = `["components/bundle.js", "components/bundle.css"]`, a short `label`, no `force`. A new
session must first read the live page (`action: "read"`) and list its files (`action: "list"`, `scope:
"files"`); a refused publish tells you exactly what to read. Then reply in the comment thread
(`ArtifactComments`, `action: "reply"`) and leave the thread for the owner to resolve.

Commit rules:

- Push only to `claude/epic-pascal-zg2var`. Never push `main`, apply migrations, deploy, or open a pull
  request unless the owner asks.
- Stage by file name (never `git add -A`). Never stage `.env.example`.
- Conventional message (`feat(tether-kit): ...`, `fix(tether-kit): ...`), body lines 100 characters or fewer,
  written to a file and committed with `git commit -F` (the pre-commit hook runs lint, format and the type
  check; allow ten minutes).
- Commit and push before ending a turn; do not leave the tree dirty.

## 6. What is done

Shell (collapsible menu, search, Demo), Ward home (three views, inbox, bed plan, staff stack), Ward round,
Schedule, Calls with Advice and Call up, Results with Seen, Jobs, Consults, Prescribing with the three-column
dialog, Discharge with the five-step dialog and typed reason, Handover with confirm and accept, Rota with
swaps, leave and load, Calendar, and the patient chart with Overview, Plan, Observations, Treatment, Results,
Notes and Access, the order flow and the six-step daily review. Plan progress matches the original desk
exactly (33, 33, 17, 33, 40, 50 per cent for p1–p6); keep it that way.

### Colour (rules C5, C6)

The filled button, schedule "now" and finished ticks are brand lilac. Each part of the desk has a place hue in
`ward-place.tsx` (`PAGE_HUE`, `pageIcon`): Ward and round violet, Inbox sky, Leaving plum, Team cyan. `ward.tsx`
wraps the page body in `PLACE[hue]`, so card-head icons follow; a chart takes the hue of the page it came from.
Avatars: nurses sky, doctors violet, patients and places slate. Schedule slots take the hue of their kind
(`KIND_HUE` in `ward-team.tsx`) with a legend. A new page needs an entry in both maps.

## 7. What is left, in order

Do these top to bottom. Each has a "done when".

**A. Verify what was built but never fully driven** (four page files were written by helpers that were cut
off before they finished their own checks).

1. Prescribe end to end as a medical officer and as an intern: pick, dose, route, frequency, answer the
   checks, save, reach the summary, see the line on the Treatment tab, the plan line, the due dose or the
   countersign entry. Then "Change" on a medicine from the round card: the old line must stop on save.
   _Done when_ `flow.cjs` covers both and passes.
2. Discharge end to end: junior sends, senior signs with an unmet check (typed reason required and shown in
   the summary and the note), state shows on the row and the home inbox clears.
3. Advice and Call up through to their in-place result; Seen with "Repeat the test"; consult answer; a swap
   accepted then approved by the team lead (the two `week` entries must swap); leave approved.
4. Every dialog at 390 px wide, light and dark: nothing clipped, no sideways scroll, buttons reachable.
5. Sign in as each of the six users and open every page: no errors, disabled controls carry a reason.

**B. Consistency.**

1. Done for every page but the chart: `ward.tsx` gives Calls, Results, Jobs, Consults and Prescribing a
   `PageHeader` (the `bare` map). Each page header carries its coloured icon from `ward-place.tsx`.
2. One wording for the same thing everywhere: "Day n", "Seen HH:MM", "To see", "Coming now".
3. The schedule's top note row ("Ward round led by ...") wraps awkwardly; give it room or move it to the card head.
4. A schedule slot title longer than its slot is cut at the slot's edge; the full title is in the detail card.
   Consider showing the time under the title when the slot is at least 6 rem wide.

**C. Missing from the original (SPEC §11), wanted next.**

1. Head of department home ("Department"): the eight figures, the wards table with expandable "sickest"
   rows from `EXAMPLE_WARDS` (label them as examples), "Escalated to you", calendar with Add. New file
   `ward-dept.tsx`; add the page to `Page`, `PAGE_TITLE` and the side menu for everyone, read-only with a
   reason for non-heads, per critique 13.
2. Calendar: head of department "Add" dialog with the clash, lead-off and weekend warnings, and "Remove".
3. Rota: "Fill gaps", and the month view (the data has only this week; say so in place, do not invent).
4. Prescribing: the hyperkalaemia stop check. The data has no "raises potassium" flag, so it was left out.
   Do not guess which medicines qualify: ask the owner for the list, or leave it out and keep saying so.
5. Chart: the seven-day stay strip with a dot per review, and the diagnosis as it stood on a picked day
   (`DIAGNOSIS_EVENTS`); the glucose and insulin-correction panel for p2; the BP class picker (`BP_SCHEMES`).
6. Bed plan: zoom and pan are not built. Ask before adding; the owner has not asked for them.

**D. Out of scope unless the owner asks:** maternity and nurse-only screens, the nurse bed board, undo on
toasts (results show in place instead), wiring to the real app or database, clinical systems work.

## 8. When you finish a piece

Tell the owner, in plain words: what now works, what you clicked through, what you did not check, and what
you left out and why. Give the live link. Keep it short.
