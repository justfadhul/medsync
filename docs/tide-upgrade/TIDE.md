# Tide on libraries: the rulebook

How to build UI in MedSync Tide without hand-building components. `DESIGN-medsync.md` still wins every visual
disagreement; this file says which library carries the behaviour. Decision: [ADR 0525](../adr/0525-tide-on-libraries.md).
Clickable reference: `docs/tide-upgrade/prototype.html`. Live parts: `/styleguide/tide-libraries` (with `MEDSYNC_FIXTURES=1`).

## Which library for which job

| Need                                                        | Use                                                                           | Where                                                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Button, input, dialog, dropdown, popover, tooltip, combobox | shadcn (`base-nova`) on **Base UI**                                           | `components/ui/*`                                                                          |
| Select (instead of a native `<select>`)                     | Base UI Select                                                                | `components/ui/select.tsx`                                                                 |
| Tabs and segments                                           | Base UI Tabs                                                                  | `components/ui/tabs.tsx`                                                                   |
| Toast                                                       | **Sonner**, one toaster in `app/layout.tsx`                                   | `toast()` from `sonner`, or the Tide `Toast`                                               |
| Bottom sheet, phone width only                              | Base UI Drawer                                                                | `components/ui/drawer.tsx`                                                                 |
| ⌘K search                                                   | Base UI Combobox + Dialog                                                     | `components/medsync/command-bar.tsx`                                                       |
| A changing aggregate count                                  | **NumberFlow**                                                                | `components/ui/count.tsx`                                                                  |
| One-time code                                               | Base UI OTP field                                                             | `@base-ui/react/otp-field`                                                                 |
| Date and time                                               | The field kit's one date-and-time field with quick picks; never `type="date"` | `app/lab/_components/v2/fields.tsx` (`DateTimeField`) until it moves to `components/forms` |
| Critical result, drug interaction                           | A blocking dialog or an inline banner. **Never a toast.**                     | `components/medsync/critical-live.tsx`, `caution-notice.tsx`                               |

Not used, by ruling: **Vaul** (Base UI's Drawer does the same without Radix; Vaul is unmaintained) and **cmdk**
(the ⌘K bar is already Base UI). `tests/design/tide-libraries.test.ts` keeps both out of `package.json`.

Before reaching for anything else, ask the `pick-ui-library` skill (`.claude/skills/pick-ui-library`).

## Adding a shadcn component in Tide

1. `npx shadcn add <name>` so the code lands in `components/ui/` and is ours to edit. Never wrap a package we
   can't edit.
2. Keep Base UI as the primitive (`components.json` style `base-nova`). Don't bring in a Radix twin.
3. Skin it with the semantic tokens (`bg-popover`, `text-foreground`, `rounded-lg`, `shadow-popover`,
   `ease-expo-out`), never raw hex or off-scale sizes. Those tokens are re-pinned to Tide under `data-ds="tide"`
   (ADR 0361), so the part renders Tide on Tide surfaces and Chroma elsewhere with no second copy.
4. Give each part a `data-slot`. When Tide needs something the tokens can't say (a 28px sheet radius, the
   lagoon segment), add one rule to `app/tide-libraries.css` under `:root:has([data-ds="tide"])`, the one
   place where Tide meets library variables.
5. Strip anything the system forbids: left-edge accent bars, gradients, red, amber or green on a workflow
   state, decorative motion.

## The rules

- **NumberFlow is for counts.** Queue, beds, stock on hand, dashboard totals. Never a dose, a vital, a lab
  value, or a price on a prescription: a number caught mid-roll can be misread. Every new user of `Count` is
  added to the allow-list in `tests/design/tide-libraries.test.ts`, and that addition is a clinical-safety
  review. Reduced motion swaps the value without rolling.
- **Toasts are grey and navy.** Never red, amber or green, never a clinical alert, never covering a primary
  action. 4 s by default, longer with Undo. The resus desk keeps its own spec'd queue.
- **Sheets only on the phone.** The drawer opens at phone width only; desks use the centred landscape
  `EditorDialog` (ADR 0161). The emergency sheet never closes on a flick.
- **One standout per page.** At most one animated or interactive showpiece, and only on marketing pages
  (Magic UI, Aceternity, RareUI, 21st.dev live there or nowhere). The clinical app has none: no beams,
  particles, 3D cards or glows.
- **No side borders.** No coloured left-edge bars on cards, rows, toasts or alerts. Strip them from anything
  imported. State is a pill with an icon and a word.
- **Motion with a reason.** 150 ms presses, 250 ms rises, 400 ms moves, `ease-expo-out`. Every animation has
  a `motion-reduce` fallback that fades or does nothing.
- **Accessible by default.** Every control has a name, works by keyboard with a visible focus ring, and
  dialogs and drawers trap focus and return it. Contrast meets WCAG AA in light and Tide Navy.

## Migration ratchets

Counted outside the lab and the styleguide, from 19 Nov 2026. They may only fall.

| What                                      | Baseline | Move to                    |
| ----------------------------------------- | -------- | -------------------------- |
| Files with a native `<select>`            | 114      | `components/ui/select.tsx` |
| Files with a hand-rolled `role="tablist"` | 19       | `components/ui/tabs.tsx`   |
| Native date inputs (existing guard)       | 37       | the date-and-time field    |
