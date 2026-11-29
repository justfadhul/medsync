# ADR 0525 — Tide on libraries: Base UI, Sonner, NumberFlow; no Vaul, no cmdk

**Status:** Accepted — 19 Nov 2026, by the owner ("go through all phases" on the five recommended rulings in
`docs/tide-upgrade/00-audit.md`). Builds on ADR 0360 (Tide everywhere) and ADR 0361 (re-pin), keeps ADR 0161
(centred dialogs) and ADR 0341 (sheets on the patient phone).

## Context

The brief asked to stop hand-building components: shadcn reskinned to Tide for foundations, Sonner for toasts,
Vaul for drawers, cmdk for ⌘K, NumberFlow for changing numbers, designed-component libraries sparingly. The
audit found shadcn already set up on Base UI 1.5, Tide already mapped onto shadcn's variables by ADR 0361, and
three places where the brief conflicted with signed decisions.

## Decision

1. **Base UI stays the one primitive layer.** New parts `components/ui/select.tsx`, `tabs.tsx` and `drawer.tsx`
   are Base UI, skinned by tokens. `app/tide-libraries.css` is the one place that maps Tide onto library
   variables beyond the ADR 0361 re-pin.
2. **Sonner for toasts.** One `<Toaster/>` in `app/layout.tsx`. The Tide `Toast` (and so `LandingToast`) keeps
   its props and hands its message to Sonner. Clinical alerts are never toasts. The resus desk keeps its own
   toast queue, spec'd "no library" by its signed build spec.
3. **Base UI Drawer, not Vaul**, at phone width only. Vaul is unmaintained and would add Radix. Desks keep the
   centred `EditorDialog` (ADR 0161). The emergency sheet never uses it.
4. **No cmdk.** The ⌘K bar is already Base UI Combobox + Dialog. It gains the Tide sheet radius and a grey
   offline row.
5. **NumberFlow through `Count` only**, on aggregate counts (`StatCard`). Never doses, vitals, lab values or
   prescription prices. New users need a clinical-safety review (an allow-list test).
6. **Mono stays for identifiers only** (ADR 0360); doses and vitals use tabular Figtree.
7. **Native selects and hand-rolled tablists migrate by workspace**, held by ratchets (114 and 19 files).
8. **Designed-component libraries** (Magic UI, Aceternity, RareUI, 21st.dev, Beautiful UI): none installed.
   Marketing pages only, one standout per page; the app has no streaming AI surface for Beautiful UI to serve.

## Consequences

- New dependencies: `sonner` 2.0.8 and `@number-flow/react` 0.5.14 (with `number-flow`, `esm-env`).
- Guards: `tests/design/tide-libraries.test.ts`. Rulebook: `docs/tide-upgrade/TIDE.md`.
- `StatCard` counts now roll on change; ratios and dashes stay text.
