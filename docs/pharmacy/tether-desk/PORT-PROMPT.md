# Prompt: replace the live pharmacy workspace with the Tether Pharmacy Desk

Paste everything below the line into a new Claude Code session, run from the repository root.

---

## The job

Replace the live pharmacy workspace (`app/pharmacy/**`, `components/pharmacy/**`, `app/pharmacy/_components/**`) with
the **Tether Pharmacy Desk**. That is the prototype in `scripts/tether-kit/pharmacy*.tsx`, built on the kit in
`components/tether-kit/`.

- Wire it to the real data and actions that already exist (`lib/pharmacy/**`, the server actions in
  `app/pharmacy/*-actions.ts`, the Edge Functions).
- Add every feature the prototype has that the live workspace lacks.
- At the end the desk _is_ the workspace. Remove the old screens it replaces.

Do this to the highest standard you can. That means:

- It matches the prototype's look and behaviour at 1440 px and at 390 px in dark mode.
- It meets every clinical-safety rule in the repo.
- There is no fabricated data.
- Every page is reachable, keyboard-operable and passes the checks.

### Who owns what

- **The owner** applies migrations, signs copy and switches flags on. You do none of those.
- **You** do everything else.
- **When something is the owner's call, write it down and keep going on the rest.** Put it in the hand-off list
  (Phase 7), and use your judgement elsewhere.

## Be economical with usage

This is a large job, so spend tokens deliberately.

- **Ponytail skill:** if a skill named `ponytail`, or any skill for saving tokens or usage, is in your skills list,
  invoke it before any other work and follow it for the whole session. If none is installed, follow the rules below.
- **Read selectively.** Read with `grep` and line ranges (`sed -n`), not whole files. Several prototype files are over
  2,000 lines. Read the part you are porting.
- **Move code, don't retype it.** The prototype is real React on the same kit. Lift components and adapt their data
  source. Write new code only where live data or server actions require it.
- **Use subagents only for independent areas that can run in parallel** (for example Controls and Patients once the
  shell is in), and give each one a narrow brief.
  - Do not delegate a check you can run yourself.
  - Do not start a workflow or a fan-out of more than 4 agents unless the owner asks.
  - Give subagents an Explore-style read brief for the audit. Do not have them dump whole files back to you.
- **Run checks once per phase:** typecheck, lint, test and build. Do not run the full suite after every edit. Between
  edits, use a scoped `tsc` and run `eslint` on the changed files.
- **Take screenshots at `deviceScaleFactor: 1`** for your own checks, and keep walk scripts in the scratchpad.

## Read first, in this order (excerpts only)

1. `AGENTS.md` and `docs/CLAUDE-HANDOFF.md`: owner rules, migration immutability, checks, and the note that Next.js 16
   differs from your training data (read `node_modules/next/dist/docs/` before writing route code).
2. `DESIGN-medsync.md` (authoritative design system), then the `tether-clinical-ui` skill
   (`.agents/skills/tether-clinical-ui/`). Use the motion skills only where the design system is silent.
3. `docs/pharmacy/HANDOFF.md`: what is live, which migrations are gated, the four flag tiers
   (`PHARMACY_CORE`, `PHARMACY_WARDS`, `PHARMACY_EPI`, `PHARMACY_INSIGHTS`), signed-copy gating, and old URLs that
   must keep redirecting.
4. `lib/pharmacy/ia.ts` and `lib/pharmacy/nav.ts`. These are the one href map that drives navigation, Find and the
   redirects. The desk's pages must map onto it.
5. The prototype entry `scripts/tether-kit/pharmacy.tsx` (pages, nav groups, the "Start" jobs, the `work()` list), then
   `scripts/tether-kit/desk-frame.tsx` (the frame) and `scripts/tether-kit/pharmacy-data.ts` (the state shape: this is
   the contract you map live data onto).
6. The published prototype is the visual reference: https://claude.ai/artifact/3foauUzC4qkC5wmVE2t4vc
   - Build it locally with
     `node scripts/tether-kit/build-previews.mjs <outdir> pharmacy`, then open `<outdir>/tether-pharmacy.html`.

## Rules that do not bend

- **Migrations and schema**
  - Never edit a shipped file in `supabase/migrations/` or the matching `db/schema/` intent.
  - If a feature truly needs new storage, add a **new GATED migration** with the header the others carry. Do not apply
    it.
  - Put the feature behind its tier flag and render an honest empty state until the migration exists. List it for the
    owner.
- **Data and copy**
  - **No demo or seed data in the live workspace.** `pharmacy-seed.ts`, `pharmacy-cd-seed.ts`, `pharmacy-setup-seed.ts`
    and `pharmacy-wardpts-seed.ts` are invented. Never port their rows.
  - Where live data does not exist for something the prototype shows, show an empty state or leave the element out,
    and record the gap.
  - Clinical text in the prototype (regimens, leaflet wording, open-vial markers, schedule placements, sample rules) is
    **not CSO-signed**. Do not present it as signed. Live copy keeps going through the signed-copy content files
    (`content/pharmacy*.ts`) and their draft/signed gate. New strings go there as draft.
  - No doses, ranges or limits are invented anywhere.
- **Security and records**
  - RLS-first. Privileged writes go through the existing server actions, Edge Functions or SQL functions, never the
    client.
  - Clinical records stay append-only and audited. Corrections are a reversal plus a replacement, as in the live audit
    page.
  - Keep the ledger guards from HANDOFF (no negative, expired, recalled or quarantined stock out; one witness approval
    for a controlled movement; downtime entries need a count before the next live movement out). The desk's dialogs
    must call those paths and show their refusals in plain words.
- **Colour and layout**
  - Red, amber and green are for patient, stock or temperature state only, always with an icon and a word. Workflow
    states use a neutral `Tag`. A place hue never goes on a button, link, focus ring, count or status.
  - Pop-ups are centred dialogs (`FormDialog`, built on the kit's `Dialog`). No side sheets or drawers. The phone menu
    panel from the dock is the one sanctioned exception.
  - No gradients and no left-edge accent bars.
- **Motion:** `ease-tk` with 100, 150, 250 or 400 ms, `motion-reduce:transition-none`, and no decorative animation.
  The fridge card strip's drift is allowed only because it pauses on hover or focus and stops under reduced motion.
  Keep it that way.
- **URLs:** every old pharmacy URL still lands somewhere. Use the redirect map in `lib/pharmacy/ia.ts`.
- **Git**
  - Work on a new branch.
  - Commit by file name (never `git add -A`). Never stage `.env*` or `.claude/worktrees/`.
  - Never push to `main`. Open a PR only if the owner asks.
  - Conventional commit messages, lowercase after the colon, body lines of 100 characters or fewer.

## Phase 0: gap audit (write this before building anything)

Create `docs/pharmacy/tether-desk/AUDIT.md`. It has one table row per prototype page, tab, dialog and feature, with
these columns:

- prototype file and component;
- live route and component, or "none";
- status: same, partial, or missing;
- the live data source or server action to use;
- what is missing in data (with a migration needed: yes or no);
- the flag tier.

Cover at least these areas:

| Area                   | What to cover                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Today                  | Shift line, next-up card, figures that open their lists, clickable prescription stages, work list with yours/everyone and area filters, the witness asks, the cold chain and stock watch, recent activity, on shift |
| Dispense               | Prescription view, checks panel, owed, handed over                                                                                                                                                                  |
| Inpatients             | Ward overview tables, patient chart, long-stay week and month views, the Rx chart toggle                                                                                                                            |
| Outpatients            | Refills with doctor approval, courses, adherence and side effects, hidden and sensitive diagnosis, the outpatient record                                                                                            |
| Immunisation           | The EPI clinic desk: session track, child card, Vaccinate stepper, defaulters, vaccine stock and open vials, fridge, this month                                                                                     |
| Reminders              |                                                                                                                                                                                                                     |
| Medicines and supplies | Class sections, inline row summary, full record, recall                                                                                                                                                             |
| Main store             | Receive, issue, count, order, record dialogs                                                                                                                                                                        |
| Controlled drugs       | Register, balance checks, set aside, destruction, flags                                                                                                                                                             |
| Shift handover         | The five-step blind-count handover                                                                                                                                                                                  |
| Investigations         | Cases, and the Report a discrepancy dialog                                                                                                                                                                          |
| Records                | Audit trail with saved views, filters, row panel, corrections; losses; reports; team                                                                                                                                |
| Set-up                 | Medicines grid with the editable row panel, rules with the rule dialog and Propose a change, places, people, SMS                                                                                                    |
| Shell                  | Command palette (Find), Start jobs, the phone dock (pinned search bar plus the floating Today/Menu pill)                                                                                                            |

Commit the audit as its own commit, then build in the phase order below.

## Reusable components: build once, use everywhere

Many patterns repeat across prototype pages.

- **Promote** each one to `components/tether-kit/` if it is generic, or to `components/pharmacy/desk/` if it is
  pharmacy-specific. Do not copy it per page.
- **Check `components/tether-kit/index.ts` first.** Much of this already exists there. Extend a part instead of forking
  it.
- **Keep each promoted part a pure view over props**, renderable from a fixture, with data loading in the route's
  server component or `lib/pharmacy` reader.

| Part                 | Prototype source                                                                                                        | Notes                                                                                                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desk shell           | `desk-frame.tsx` (`DeskFrame`, `Views`, `Panel`, `Lines`/`Line`, `Inset`, `Quiet`, `PickField`, `FormDialog`, `Notice`) | Becomes the pharmacy layout. Reuse the kit's `AppShell`/`SideNav` with the `dock` prop. It replaces the live shell's own bottom pill, so keep a single phone navigation.                                                  |
| Figure tiles         | `pharmacy-today.tsx`, `pharmacy-immunisation.tsx`                                                                       | A figure is a door: a tile that opens the list it counts. One `FigureTiles` part.                                                                                                                                         |
| Record dialog layout | `pharmacy-stock.tsx` (`DialogCols`, `Group`, `Side`, `Related`, `Change`)                                               | Form on the left; an aside on the right with "will be recorded as", related items and a "Then" stepper. Used by loss, issue, count, recall, set aside, destruction, report a discrepancy, propose a change and vaccinate. |
| Row expand panel     | `pharmacy-medicines.tsx` (`Peek`)                                                                                       | Sticky, width-measured panel under a table row. A read-only short summary mode and a full editable mode.                                                                                                                  |
| Grouped data grid    | `MedicinesGrid`                                                                                                         | Class sections, column chooser, bulk bar, filter flags.                                                                                                                                                                   |
| Audit trail          | `pharmacy-records-audit.tsx`                                                                                            | Figures as filters, saved views, period chips, day groups, row panel. Reuse it for any per-item history list.                                                                                                             |
| Stepper flows        | `pharmacy-handover.tsx`, the immunisation Vaccinate dialog                                                              | One stepper pattern.                                                                                                                                                                                                      |
| Shift line           | `ShiftLine` in `pharmacy-today.tsx`                                                                                     | Signed marks behind "now", due marks ahead.                                                                                                                                                                               |
| Cold chain           | `pharmacy-cold.tsx` (`ColdChain`, `FridgeStrip`, `TempTag`)                                                             | Live sensor readings replace the simulated sensor.                                                                                                                                                                        |
| Status words         | `pharmacy-flags.tsx`, kit `StatusTag`/`Tag`/`Flag`                                                                      | Only `health.ts` names the tk-ok, tk-caution and tk-critical classes (kit test C1).                                                                                                                                       |

## Phases (commit and check at the end of each)

1. **Shell and Today.**
   - Desk frame as the pharmacy layout, nav groups from `lib/pharmacy/ia.ts`, Find, Start, the phone dock.
   - Today wired to `lib/pharmacy/queue.ts`, `read.ts` and `page-data.ts`.
2. **Dispense.** Prescriptions and review.
3. **Stock:** Medicines and supplies, Main store, recall.
4. **Controls:** Controlled drugs, Shift handover, Investigations.
5. **Patients:** Inpatients, Outpatients, Immunisation, Reminders.
6. **Records and Set-up.**
7. **Removal and hand-off.**
   - Delete the old screens and components the desk replaced, and anything only they used. Keep the routes the
     handoff marks as kept: prescription review and hand-over, labels, slip, recall, register copy, reaction report,
     reconciliation.
   - Confirm every old URL still redirects.
   - Update `docs/pharmacy/HANDOFF.md`.
   - Write `docs/pharmacy/tether-desk/HANDOFF.md`. List the migrations to apply and the exact command (in your branch's
     worktree: `npm run db:migrate`), the copy to sign, the flags, and the remaining gaps from the audit.
   - Record the swap as a new ADR in `docs/adr/` and mirror it in `CHANGELOG.md`.

### At the end of every phase

1. Run `npm run typecheck && npm run lint && npm run test`.
2. Walk the phase's pages with Playwright at 1440×900 light and 390×844 dark. Check for no page errors and no
   horizontal overflow, and compare against the prototype build side by side.
3. Fix every difference that isn't caused by real data.
4. Run `npm run build` before the final commit. If you deleted routes, run `rm -rf .next` before typecheck.

## Definition of done

- Every row in `AUDIT.md` is "same", or is a listed owner gap with its reason (migration, signed copy, or legal
  question).
- The live `/pharmacy` workspace looks and behaves like the prototype, on real data, with no seed rows.
- One phone navigation: the pinned search bar plus the Today/Menu pill.
- The old screens are removed, the old URLs redirect, and all checks pass.
- The two handoff documents and the ADR are written.
