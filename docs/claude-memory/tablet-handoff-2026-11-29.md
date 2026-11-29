---
name: tablet-handoff-2026-11-29
description: "29 Nov 2026: the Mac main chat and its nested sessions (17–28 Nov) packed for cloud sessions on the tablet; what merged, the 3 unmerged branches, owner items, settled decisions, relaunch briefs"
metadata:
  type: project
---

# Tablet handoff, 29 Nov 2026

The owner is moving from the Mac to **cloud sessions on the tablet**. This note packs the Mac main chat and the
nested sessions it started between 17 and 28 Nov 2026. Their conversations stay on the Mac and can't be opened from a
cloud session; everything they built is on GitHub. Read `AGENTS.md`, then `docs/CLAUDE-HANDOFF.md` (owner rules), then
this. Newer notes in this folder beat older ones; check the branch or file before trusting any note.

## 1. Where the code is

Every branch from these sessions is on GitHub. Merged into `main` (by 28 Nov, `main` @ `2ddf0390`):

| PR                           | What                                                                                                                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #318, #321, #322, #323, #326 | Patient app v2: payments (sandbox), membership/Plus, care mode (locked), phone v2 by default (ADR 0524), phone screens redraw (Home, plus menu, Book, Visits, Me card, onboarding, Home adaptive top card behind care mode) |
| #331, #334                   | Patient web parity with the phone (booking as four numbered tile steps, three pages on Me)                                                                                                                                  |
| #324                         | Admin: Clinics follows Departments' "Live on Tether" (ADR 0525); booking rules set once on the clinic (ADR 0526)                                                                                                            |
| #327                         | One account per tab (ADR 0529)                                                                                                                                                                                              |
| #328                         | Vercel Hobby function trace fix                                                                                                                                                                                             |
| #330                         | Doctors sign up with several hospitals (ADR 0530)                                                                                                                                                                           |
| #336                         | Care requests (reviews/consults) + duty rota (ADRs 0533–0538, migrations 0306–0309) and the Emergency Unit (ADRs 0539–0544, migrations 0310–0313)                                                                           |
| #338, #339, #340             | Pharmacy and lab open on Tether (ADR 0545); pharmacy rework wording signed by the CSO + CI fixes; head of pharmacy signs alone (ADR 0550, migration 0320)                                                                   |
| #341, #342                   | Nurse ward desk (ADRs 0546–0547, migrations 0314–0315), Tether ward doctor desk prototype                                                                                                                                   |

**Not merged, pick these up:**

| Branch                           | State                                                                                                                                                                                                                                                                                  | Next step                                                                                                                                                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `claude/format-care-requests-eu` | PR #337 open: prettier on the code from #336                                                                                                                                                                                                                                           | Check CI, ask the owner to merge                                                                                                                                                                                    |
| `claude/clinic-line-doctor`      | 2 commits, no PR: the doctor's Clinic line opens MedSync's own encounter desk laid out as Tether (ADR 0532), plus a styleguide fixture (`-tether`)                                                                                                                                     | Rebase on `main`, run checks, open a PR. Rule: it must be the real clerking desk, faithful, minus the diabetes pack — never a simplified copy                                                                       |
| `tide-ui-libraries`              | 4 prototype/audit commits + 1 **WIP commit** (`wip(tide-upgrade)`, 29 Nov) of unfinished library adoption: new `components/ui/{count,drawer,select,sonner,tabs}.tsx`, `/styleguide/tide-libraries`, `app/tide-libraries.css`, `package.json`/lock changes, `docs/tide-upgrade/TIDE.md` | Nothing in the WIP commit was typechecked or tested. **Its `docs/adr/0525-tide-on-libraries.md` clashes with the merged ADR 0525 — renumber.** Ask the owner whether this upgrade is still wanted before continuing |

Ignore `backup/local-main-before-sync` (a 23 May backup, Mac only).

## 2. Migrations — the owner's, never Claude's

GATED files on `main` since 17 Nov: `0305_lab_test_prices`, `0306`–`0309` (care requests, duty rota, escalation, rota
upkeep), `0310`–`0313` (EU space types, stays, boarding, links), `0314_nursing_care_plans`,
`0315_ward_desk_running_the_ward`, `0320_pharmacy_head_signs_rules_alone` (needed before the pharmacy deploy).
0299–0304 were applied 17 Nov. **Whether 0305–0320 are applied is not recorded here:** ask the owner for a
`npm run db:migrate -- --dry-run` (or to check `_medsync_migrations` in the Supabase SQL Editor) before saying any is pending.
Numbers 0316–0319 and ADRs 0548–0549 were left free for the ward work.

## 3. Owner items still open

- **Patient app:** secrets `MEDICAL_ID_TOKEN_SECRET`, `PAY_WEBHOOK_SECRET`; keep `PAY_SANDBOX_*` **off** production
  (owner, 18 Nov); payment provider (Flutterwave or Pesapal) and merchant agreements; CSO danger-flow wording and Gate CG
  (`GATE_CG_SIGNED` is a code constant, false); all `content/patient-app/` strings are drafts; `appV2Web` is global, so
  a one-hospital pilot needs a code change or a separate deployment. Full list: `patient-app-v2-handoff.md`.
- **Booking pilot:** `docs/booking-pilot/GO-LIVE.md` (Vercel Pro for 15-minute reminders; the "18:00 the evening
  before" reminder wording vs the daily cron needs CSO sign-off).
- **Admin booking rules (ADR 0526):** the five switches on a clinic's Booking tab were found to be saved but read by no
  booking code; check what #324 did with them before promising they work. Follow-up not done: the patient website's
  price list and walk-in list (`lib/patient-web/book-data.ts`, `lib/patient-web/doctors.ts`) don't check "Live on
  Tether", so an off-Tether department may still show to patients.
- **Pharmacy:** the PRD's outside second signer isn't recorded; many smaller pharmacy page wordings are drafts.
- **Nurse ward:** not built — self-doses from the patient app (waits for CSO rules), re-offer/infusion timing, the
  doctors' side of the shared calendar, PGlite RLS probes, `npm run build`. Some ward pages still use the old bodies
  inside the new frame (incoming, controlled drugs, bed board, assignments); the Ward overview lacks the prototype's
  ward plan and calendar panels; QoL (undo, larger text) not done. Flag `NURSE_WARD_V2`, one ward first.
- **CI:** `main` has been red at times for reasons outside this work (npm audit via `@sentry/nextjs`, the Expo
  typed-routes step); the Vercel check failed while the Vercel account was blocked. Check before blaming a PR.

## 4. Decisions the owner already made (don't re-ask)

- **Consults/rota D1–D12 and EU D1–D10:** all recommended answers approved 24 Nov. Specs and plans:
  `docs/superpowers/specs/2026-11-24-consults-rota-foundation.md`, `…-eu-layout.md`,
  `docs/superpowers/plans/2026-11-24-care-requests-rota.md`, `…-eu-observation.md`. Visual pages:
  https://claude.ai/artifact/DWo9nN55ttj5S7M8MfquwS (consults and duty rota),
  https://claude.ai/artifact/6K8GuC9X3dLFgWoEyGc7JC (EU layout).
- **Nurse ward build:** "Approve as picked" 28 Nov — ward pages open on Tether (ADR 0547), build on the rota/requests
  foundation, one department calendar shared by doctors and nurses, self-doses only after CSO rules. Plan:
  https://claude.ai/artifact/5XHBac4WEUM7FovhPuoZJp (copy: `docs/tether-ward/nurse-ward-build-plan.html`). The look
  must match the nurse ward prototype (option B, 28 Nov).
- **Pharmacy and lab on Tether:** D1–D4 as recommended (desk frame around the real pages; pharmacy roster stays the
  source, lab uses the duty rota; no care requests to the pharmacy; no department calendar yet). Plan:
  https://claude.ai/artifact/NEyRd3QvqKHHr46uHx7xBL. `TetherWorkspaceFrame` (`components/tether/workspace-frame.tsx`)
  is the reusable frame for any workspace moving into Tether.
- **Head of pharmacy signs alone** (ADR 0550). The owner is the CSO; a sign-off in chat is final.
- **Maternity is parked** (28 Nov): removed from the nurse desk prototype from v80, to come back later, probably as its
  own workspace. The full maternity version is **version 79** of the nurse ward prototype
  https://claude.ai/artifact/97w1DBRGp3Phzq7uQK153d (current version is the agreed nurse UI reference).
- **Before building the encounter Plan's review/consult UI**, the foundation came first (done in #336). Don't build UI
  on example data.

## 5. How the owner wants to work

- Reports, research, plans and proposals as a **visual artifact** (diagrams, mock screens, decision cards with the
  recommended answer first), with a short chat summary and the link. Show UI options before building.
- Plans are authorised before building; GATED migrations and deploys are the owner's; no push to `main`, no merge or
  deploy without a yes. Keep subagent use small. Short, plain messages.
- Prototypes the owner iterates by comments: Tether Home phone prototype
  https://claude.ai/artifact/KuDTQMQmhQ3zHUEvq7K8SV (v18+); patient app v2 checklist doc
  https://claude.ai/artifact/LfWCmJaUV4rpxQLkRrDnp6 (still says "nothing merged" — out of date).

## 6. Relaunch briefs (paste one into a new cloud session)

1. **Finish the clinic-line encounter:** "Rebase `claude/clinic-line-doctor` on main, run typecheck/lint/tests, open a
   PR for ADR 0532. Read `docs/claude-memory/tablet-handoff-2026-11-29.md` §1 and §4 first."
2. **Nurse ward, what's left:** "Continue the nurse ward desk on a new branch from main: move the remaining old pages
   into the prototype's look and add the Ward overview's plan and calendar panels. Read §3 and §4 of the tablet
   handoff note and `docs/tether-ward/nurse-ward-desk-gate-a.md`. Show me options before building."
3. **Off-Tether departments on the patient website:** "Make the patient website's price list and walk-in list respect
   a department's Live on Tether switch, the way booking does (ADR 0525). Tests first."
4. **Tide libraries:** "Look at branch `tide-ui-libraries` and tell me in plain words what it does and what's left,
   before changing anything."
5. **Migration check:** "Tell me which GATED migrations on main are not yet applied, and the exact order to apply them."
