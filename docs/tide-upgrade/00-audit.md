# Tide UI libraries — Phase 0 audit

**Branch:** `tide-ui-libraries` (worktree `.claude/worktrees/tide-ui-libraries`, from `main` b6802832).
**Date:** 19 Nov 2026. Read-only audit; no source file changed.

## 1. Stack

| | |
| --- | --- |
| Framework | Next.js 16.4.6 App Router, React 19.2.4, Server Components + Server Actions |
| Styling | Tailwind v4, CSS-first: tokens in the `@theme` block of `app/globals.css` (1,851 lines); no `tailwind.config.ts`, no CSS modules |
| Package manager | npm (`package-lock.json`) |
| shadcn | **Already set up.** `components.json`: style `base-nova`, primitives **Base UI** (`@base-ui/react` ^1.5.0), lucide icons, `cssVariables: true` |
| Motion | `framer-motion` ^12.40, `tw-animate-css`, a house motion vocabulary in `globals.css` |
| Variants | `class-variance-authority` |
| Libraries asked for | Sonner, Vaul, cmdk, NumberFlow: **none installed** |

The primitive layer is **Base UI**. Every Phase 2 component stays on Base UI; adding Radix would ship two primitive trees.

## 2. Where Tide lives

| What | Where |
| --- | --- |
| Rules (authoritative) | `DESIGN-medsync.md` (Tide, ADR 0360) |
| Token source | `docs/design/tide/tokens.json` + `README.md` |
| Desk/staff tokens | `app/globals.css` lines ~1354–1545: re-pin of the old Chroma names on `:root:has([data-ds="tide"])` (ADR 0344, 0361), switched by `TIDE_SURFACES` + `<TideScope>` |
| Phone/patient tokens | `pw-*` utilities used by `components/tide/*` (patient web, Tether) |
| Tide components | `components/tide/kit.tsx` (Button, Pill, StatusPill, Card, Band, Note), `components/tide/controls.tsx` (Chip, Segments, TextField, NumberField, Toast, Dialog) |

### Tide, confirmed against the code (the code wins over the brief)

| Brief said | Code says |
| --- | --- |
| Figtree | ✅ Figtree for all text; **Geist Mono for identifiers and codes only** (MRN, order no.). Doses, vitals and lab values use Figtree with tabular figures, not mono. |
| Navy ink, slate greys | ✅ ink `#1b2540`, ink-2 `#4a5574`, ink-3 `#5f6987`, line `#dde1e9`, line-strong `#c5cbd8`, ground `#f6f7f9`, surface `#fff`, sunken `#e4e7ee` |
| Single accent | ✅ **Lagoon** `#2dd4bf` fill with navy text (`accent-on`); `#0f766e` when lagoon is text; focus `#0d9488`, 2px ring, 2px gap |
| Pill search fields and chips (999px) | ✅ buttons, segments, chips, status pills, nav pill are pills |
| ~14px card radius | ❌ **14px is `radius-md`: fields, non-pill buttons, toasts.** Cards are 18 on the desk (`r-xl`), 22 on the phone (`radius-lg`); tiles 16, rows 12, sheets/bands 28 |
| Red for clinical danger | ✅ and stricter: red = Emergency/Help, a genuine emergency, a critical alert. Amber = caution with an icon and a word. Green = "in range" on a patient reading only. Plum is place, never a button. |
| — | Motion: 150ms ease-out presses, cards rise 250ms, reduced motion fades only, no decorative animation |
| — | Dark: Tide Navy (`#0b1120` ground, `#151d30` surface) |

## 3. Rulings this brief needs from the owner (it conflicts with signed ADRs)

1. **Vaul vs ADR 0161.** ADR 0161 + DESIGN rule 6: pop-ups are centred landscape `EditorDialog`s, nothing slides from an edge, except the phone nav menu. ADR 0341 allows bottom sheets on the patient phone. The brief's "keep side panels or use a shadcn sheet on desktop" contradicts ADR 0161, which is moving the 21 remaining side sheets *to* the card. **Proposal:** Vaul only at phone width (patient web ≤ 760px, and staff desks below 1024px for filters/quick actions); desk stays EditorDialog. Also: Vaul's README marks it unmaintained and it pulls in Radix Dialog; confirm at install, or use Base UI's own drawer if the pinned version has one.
2. **cmdk vs the existing ⌘K bar.** `components/medsync/command-bar.tsx` is already a Base UI Combobox + Dialog with keyboard support, used by admin and hospital-admin. pick-ui-library says "if the project already uses a competitor, flag, don't churn". **Proposal:** keep Base UI, reskin to Tide, extend to patients/medicines/places; add cmdk only if you want it anyway (≈ +5 kB plus a Radix dialog tree).
3. **Resus desk toast.** `app/nurse/resus/.../v2/toast.tsx` is "no library" by UI-BUILD-SPEC §3/§8 (10s, Undo/Edit, pause on focus). **Proposal:** leave it alone this upgrade; it's a signed resus surface.
4. **Mono for doses/vitals.** Tide says mono is identifiers only. **Proposal:** keep that; tabular Figtree for numbers.
5. **317 native `<select>`s across 142 files.** Migrating all is a large job. **Proposal:** Tide `Select` (Base UI) in Phase 2, then migrate by workspace behind the existing `tide-guards` ratchet pattern rather than in one pass.

## 4. Component inventory

Risk: **L** = presentation only · **M** = shared or widely used · **H** = clinical surface or signed spec.

| File | What it does | Replace with | Risk |
| --- | --- | --- | --- |
| `components/ui/button.tsx` (82) | shadcn base-nova button, Tide via `.medsync-btn` re-pin | Reskin in place: Tide pill, lagoon/navy/soft/outline/danger tones | M |
| `components/tide/kit.tsx` `Button`/`buttonClass` | Patient-web Tide button (second button system) | Merge into one Tide `Button` (same props) | M |
| `components/ui/input.tsx` | shadcn input | Reskin: 44px desk / 52px phone, `radius-md`, pill when search | L |
| `components/tide/controls.tsx` `TextField`/`NumberField` | Hand-built Tide fields | Keep API; render on the shared input | L |
| 317 `<select>` in 142 files (pharmacy, admin, clerking…) | Native selects | New Tide `Select` (Base UI Select) | M→H by surface |
| `components/forms/combobox.tsx` | Base UI Combobox, generic | Reskin only | L |
| `components/emr/desk/pickers.tsx` (341) | Diagnosis/medicine search on the clerking desk | Reskin only (already Base UI, lazy index) | H |
| `app/pharmacy/_components/catalogue-picker.tsx` (397) | Catalogue pick dialog | Reskin; later expose through ⌘K | M |
| `app/pw/patient/book/_components/hospital-picker.tsx`, `app/patient/book/_components/symptom-picker.tsx` | Hand-built pickers | Tide Combobox | M |
| `components/medsync/command-bar.tsx` (254) + `app/admin/_components/command-palette.tsx`, `app/hospital-admin/_components/hospital-command-palette.tsx` | ⌘K bar (Base UI) with Chroma domain tiles | Tide reskin + patients/medicines/places/actions; lazy-load; offline state (ruling 2) | M |
| `components/ui/dialog.tsx`, `components/medsync/editor-dialog.tsx` (84 users), `components/tide/dialog-impl.tsx` | Centred landscape dialog (Base UI) | Reskin only: `radius-xl` 28, `shadow-float`, Tide header | M |
| `components/ui/sheet.tsx` + 21 files using `SheetContent` (doctor panel/triage sheets, admin detail sheets, schedule sheets, resus close-out) | Side sheets | → EditorDialog on desk (ADR 0161); Vaul at phone width (ruling 1) | M/H (resus) |
| `components/responsive/responsive-sheet.tsx` | Side sheet ≥ md, hand-rolled bottom sheet < md | Vaul bottom sheet < md; EditorDialog ≥ md | M |
| `app/emergency/_components/emergency-sheet.tsx`, `app/patient/appointments/_components/reschedule-sheet.tsx` | Phone sheets | Vaul (ADR 0341 allows); **emergency sheet stays forced-light and not dismissable by flick** | H |
| `components/ui/dropdown-menu.tsx` (13 users, incl. resus) | Base UI menu | Reskin only | L |
| `components/ui/popover.tsx`, `components/ui/tooltip.tsx` | Base UI | Reskin only (tooltip navy band, 13px) | L |
| `components/medsync/tab-list.tsx`, `components/medsync/view-switcher.tsx`, `components/forms/segmented-control.tsx`, `components/tide/controls.tsx` `Segments`, 20 hand-rolled `role="tablist"` | Tabs and segments | One Tide `Tabs` (Base UI Tabs): pill segments on a sunken track, lagoon selected | M |
| `components/ui/data-table.tsx` (376) | Table | Reskin: 13px cells, `19 OCT 2026` dates, scroll inside card | M |
| `components/tide/controls.tsx` `Toast` (24 importers) + `components/landing/tether/chrome.tsx` `LandingToast` + ~16 `setToast/setNotice` callers (pw, reception desk, clinic floor, clinics schedule, pharmacy, hospital-admin guide, clerking exam) | Hand-built single toasts | **Sonner**: one `<Toaster/>` per shell, Tide-styled, 4s, Undo action | M |
| `app/nurse/resus/[episodeId]/_components/v2/toast.tsx` | Resus toast queue (spec'd "no library") | **Keep** (ruling 3) | H |
| `components/medsync/critical-live.tsx`, `components/medsync/caution-notice.tsx` | Critical-result and caution banners | **Not toasts. Keep** as inline banners/blocking dialogs | H |
| `components/medsync/stat-card.tsx`, `app/doctor/schedule/_components/stat-rail.tsx`, `app/pharmacy/stock/body.tsx`, `app/ncd/recall/page.tsx`, `app/clinician/schedule/page.tsx` | KPI counts, queue counts, stock totals | **NumberFlow** for aggregate counts only | L |
| `components/medsync/vital-stat.tsx`, doses, lab values, prescription prices | Clinical numbers | **Never NumberFlow** | H |
| `components/clerking/rail.tsx`, `components/clerking/flags-panel.tsx`, `components/emr/desk/context-rail.tsx` | Decision-support rail (deterministic, sourced; Agree/Exclude) | No streaming AI exists in the app. Beautiful UI only if an LLM surface is added; the rail's Agree/Exclude rows could take an approval-card pattern later | H |
| `components/ui/badge.tsx`, `components/ui/pill.tsx`, `components/medsync/status-pill.tsx`, `components/medsync/tag.tsx`, `components/tide/kit.tsx` `Pill`/`StatusPill` | Badges/pills (five systems) | One Tide `Pill` + `StatusPill`, CSO status tokens unchanged | M |
| `components/ui/skeleton.tsx`, `components/medsync/ecg-loader.tsx` | Loading | Keep; skeleton on `surface-sunken` | L |

## 5. Bundle budget (estimates, min+gzip; measured with `next build` at install)

| Library | Est. | Notes |
| --- | --- | --- |
| Sonner | ~9 kB | Root of each shell; can stay eager |
| Vaul | ~6 kB + Radix Dialog ~12 kB | Lazy, phone only |
| cmdk | ~5 kB + Radix Dialog | Not needed if ruling 2 keeps Base UI |
| NumberFlow | ~6 kB | Web component; lazy on dashboards |
| Base UI Select/Tabs | already in the tree | 0 new deps |

## 6. Phase 1 note

`pick-ui-library` (Emil Kowalski) is **already installed** in `.claude/skills/pick-ui-library` and `.agents/skills/pick-ui-library`. Its list: Base UI for primitives, cmdk for ⌘K, Sonner for toasts, NumberFlow for numbers, motion for animation. Vaul is not on its list.
