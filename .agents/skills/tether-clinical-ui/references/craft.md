# Craft rules for Tether Kit

Distilled from public writing on interface craft, filtered through `docs/tether-kit/RULEBOOK.md` (governs inside
`components/tether-kit`) and `DESIGN-medsync.md`. **Where a source disagrees with a hard rule, ours wins** and the
conflict is listed in section 0. Every rule is meant to be checkable on a screenshot or in the DOM.

Source keys (all fetched and read, Dec 2026, unless marked):

- `RUI-labels` https://www.refactoringui.com/previews/labels-are-a-last-resort
- `RUI-palette` https://www.refactoringui.com/previews/building-your-color-palette
- `RUI-home` https://www.refactoringui.com/ (chapter titles and the "use fewer borders" tip)
- `RUI-sum` https://rjseymour66.github.io/webdev/refactoring-ui/ (third-party summary of the book; secondary)
- `BPT` https://practicaltypography.com/typography-in-ten-minutes.html · `BPT-sum` …/summary-of-key-rules.html ·
  `BPT-len` …/line-length.html · `BPT-lh` …/line-spacing.html · `BPT-size` …/point-size.html · `BPT-head` …/headings.html
- `RAUNO` https://rauno.me/craft/interaction-design ("Invisible Details of Interaction Design")
- `EMIL-taste` https://emilkowal.ski/ui/agents-with-taste · `EMIL-anim` https://emilkowal.ski/ui/you-dont-need-animations
  (the rest is already in `.agents/skills/emil-design-eng/SKILL.md`; only what that file lacks is added here)
- `VWIG` https://vercel.com/design/guidelines
- `JC-shadow` https://www.joshwcomeau.com/css/designing-shadows/ · `JC-color` https://www.joshwcomeau.com/css/color-formats/
- `EL-scale` https://every-layout.dev/rudiments/modular-scale/ · `EL-ax` https://every-layout.dev/rudiments/axioms/ ·
  `EL-stack` https://every-layout.dev/layouts/stack/ · `EL-side` https://every-layout.dev/layouts/sidebar/
- `LUX` https://lawsofux.com/
- `IC-toggle` https://inclusive-components.design/toggle-button/ · `IC-menu` …/menus-menu-buttons/ ·
  `IC-table` …/data-tables/ · `IC-notif` …/notifications/

## 0. Where a source loses to our rules

| Source says | We keep | Why |
| --- | --- | --- |
| Replace borders with shadows; two-layer shadows on surfaces [RUI-home, VWIG, JC-shadow] | Hairline edge on resting surfaces; the one `--tk-shadow` only on things that float (E1) | Hard rule E1. Take the *intent* (fewer borders) by removing nested frames, not by adding shadow. |
| Body text 15–25 px [BPT] | 13 px controls/rows, 14 px body (Y1) | Dense desk tool read at arm's length in short glances; Butterick writes for prose. Keep his measure and leading. |
| Letter-spaced uppercase labels [RUI-sum, EMIL-taste] | Sentence case, no capitals (Y5) | Hard rule. |
| Hand-made type scale 12–72 px / 1.5 modular scale [RUI-sum, EL-scale] | Seven steps 11/12/13/14/16/20/28 (Y1); 4 px space grid (D1) | Tested rule. The scale idea (few, fixed steps) is the same. |
| `scale(0.97)` on press, springs, stagger on load [EMIL skill] | Colour change only, 150 ms `ease-tk`; durations 100/150/250/400 (M1–M5) | No decorative motion; nothing scales. |
| Auto-dismiss toasts with no close button [IC-notif] | A toast may carry one Undo; anything that must be answered is a `ConfirmDialog` | Undo needs to be reachable; keep IC's "a missed toast loses nothing" rule. |
| Don't pre-disable submit [VWIG] | Off controls are `aria-disabled` and say why (S4) | Compatible if the reason is shown; never a dead grey button. |
| Colour-coded deltas, side sheets, accent bars (common in references) | Arrow + number + word in ink; centred dialogs; tints | R2, L4, E4. |

## 1. Rules

### Hierarchy

- H1 · Every region has one thing that is darkest and heaviest: the value. Labels step back by size, contrast or weight (one or two of them; don't bury the value's label). [RUI-labels]
- H2 · Prefer weight and colour over size for emphasis; size changes disrupt rows. [RUI-sum]
- H3 · Drop the label when the format already says what it is (time, phone, price) or fold it in: "12 left", "3 roles", not "Roles: 3". [RUI-labels]
- H4 · Where readers scan for the label (spec sheets, settings), the label is the darker one and the value one step lighter. [RUI-labels]
- H5 · At most 3 heading levels on a screen, 2 is better; headings grow by the smallest visible step (13→16→20), never ×2. [BPT-head, BPT-size]
- H6 · Emphasise a heading mostly with space: space above ≥ 2× space below (e.g. 24 above, 8–12 below). [BPT-head, RUI-sum]
- H7 · One filled button per region; it is the only solid shape besides patient scores (C5, T1). Its isolation is what makes it seen. [LUX Von Restorff]
- H8 · De-emphasise competitors before emphasising the winner: lighten the secondary text, don't darken the primary. [RUI-labels]
- H9 · Meta text about the library (status notes, "New./Upgraded.") is never set in the same style and frame as product help text. [ours]

### Spacing and grouping

- S1 · Proximity beats boxes: the gap inside a group must be visibly smaller than the gap between groups, ratio ≥ 1:2 (8 inside, 16–24 between). [LUX Proximity, RUI-sum]
- S2 · Use a frame (common region) only when proximity cannot do it; **never more than 2 frames deep** (page → card → sunk inset). [LUX Common Region, E3]
- S3 · Spacing belongs to the parent (`Stack` gap), never to a child's margin; first/last child carry no outer margin. [EL-stack]
- S4 · All gaps from the scale 4/8/12/16/24; no 5, 10, 14, 18. [D1, EL-scale]
- S5 · Content inside an inset aligns to the card title's left edge or sits exactly one step (12) further in; nothing lands 1–3 px off a shared edge. [VWIG deliberate alignment]
- S6 · Optical alignment: nudge ±1 px where an icon or round shape looks off-grid. [VWIG]
- S7 · Start with too much space and remove; cramped is fixed by removing items, not shrinking gaps (D4). [RUI-sum]
- S8 · Items in a list are separated by more than their own line height, or by a hairline, never neither. [RUI-sum]
- S9 · A card's height is its content's height; never stretch a card to match a neighbour and leave a void > 48 px. [ours, from the screenshots]

### Borders vs shadows vs background

- B1 · Separate with, in order of preference: space → background tint (`tk-sunk`) → one hairline → shadow (floating only). [RUI-home, E1]
- B2 · Never a white bordered box directly inside a white bordered card; use a sunk tint with no border, or just rows with hairlines. [E3, RUI-home]
- B3 · The page ground and the card must differ visibly (≥ 2–3 % lightness), so the card edge is not carried by the hairline alone. [RUI-home]
- B4 · One hairline per edge: a row divider never doubles up with a container border at the same edge.
- B5 · Floating things (menu, dialog, toast) take the one two-layer shadow, light from above (positive y, ~0 x), tinted with the ink hue, not black. [JC-shadow, VWIG]
- B6 · Child radius ≤ parent radius, concentric: inner = outer − padding (8 card with 4 px inset → 4 inside). [VWIG]
- B7 · No dashed borders on resting UI; dashed means "drop target" while dragging. [DESIGN-medsync lab field kit]
- B8 · On a tinted surface, tint its border and secondary text toward the same hue rather than neutral grey. [VWIG, RUI-home "no grey text on coloured backgrounds"]

### Typography

- T1 · Measure: prose and help text ≤ 60–65 ch (`max-inline-size: 60ch`); never > 90 ch. [EL-ax, BPT-len, EMIL-taste]
- T2 · Leading 1.3–1.45 for 13–14 px text; tighter (1.1–1.25) for 20/28 headings and figures. [BPT-lh, RUI-sum]
- T3 · Three weights (400 text, 500 labels/controls, 600 values/titles); never bold + italic together. [Y6, BPT-sum]
- T4 · Tabular figures for every number; numbers right-aligned in columns. [VWIG, EMIL-taste, Y4]
- T5 · Real characters: `…` not `...`, curly quotes, `–` for ranges, `×` for times, non-breaking space between number and unit (`12 kg`). [VWIG, BPT-sum]
- T6 · Underline only links. [BPT-sum, EMIL-taste]
- T7 · Mono only for things people copy or compare (IDs, codes, clock times in a column), not axis labels or headings. [Y3]
- T8 · Avoid widows in headings and short help text (`text-wrap: balance`/`pretty`). [VWIG]
- T9 · Placeholder is an example ending in `…`, never the label. [VWIG, A1]

### Colour in a near-monochrome system

- C1 · Ink ramp of 8–10 greys from near-black ink to an off-white ground, no pure black, slightly tinted (ours: navy). [RUI-palette]
- C2 · Five shades per hue are enough; define them up front, never `lighten()` on the fly. [RUI-palette, JC-color]
- C3 · Accent is rare: if more than ~5 % of a screen's pixels are accent, it stops meaning "chosen/focus". Count accent instances: one per region for fills. [RUI-sum 60-30-10, C4]
- C4 · Hover, active and focus have *more* contrast than rest, never less. [VWIG]
- C5 · Body ink ≥ 7:1, secondary ≥ 4.5:1 (C9); a reduced-opacity "off" control must still leave its *reason* text at ≥ 4.5:1. [VWIG contrast]
- C6 · Never colour alone: every state has a word or shape; red/amber/green only for the patient, with icon + word. [IC-toggle, VWIG, C1–C2]
- C7 · Grey text on a coloured tint is replaced by a darker shade of the tint's own hue. [RUI-home]

### Density

- D1 · Dense is fine when it is aligned: labels share a left edge, values a left edge, numbers a right edge (D5). [RUI-sum]
- D2 · Rows 32, controls 28, hit area ≥ 24 mouse / ≥ 40–44 touch via pseudo-element, not by growing the look. [VWIG, EMIL-taste, D3]
- D3 · Chunk long lists into named groups of ≤ 7 ± 2 visible items per group. [LUX Miller, Chunking]
- D4 · Fewer choices per decision; show the 2–4 common ones, hide the long tail behind a `Select`/search. [LUX Hick, A4]
- D5 · Put the frequent 20 % within one click; the rest behind menus. [LUX Pareto]
- D6 · Expect familiar patterns (Jakob): tables sort from the header, Esc closes, `/` focuses search. [LUX Jakob]

### States and feedback

- F1 · Every part draws rest, hover, focus, pressed, off-with-reason, busy, loading, empty, missing, error (RULEBOOK §18). [VWIG states]
- F2 · Response within 400 ms or show progress. [LUX Doherty]
- F3 · Spinners appear after 150–300 ms and stay ≥ 300–500 ms to avoid flashes. [VWIG]
- F4 · Busy button keeps its label and width; swap the icon only. [VWIG, S5]
- F5 · Skeleton matches the final layout exactly (same row heights, same column widths); no layout shift on arrival. [VWIG]
- F6 · Optimistic update, then reconcile; on failure roll back with an error, or offer Undo. [VWIG]
- F7 · Destructive actions confirm or offer Undo; the confirm lives in a centred dialog. [VWIG, L4]
- F8 · Announce async results through one persistent `role="status"` live region that exists before content is injected. [IC-notif, VWIG]
- F9 · A toast's message must also be discoverable in the UI afterwards; nothing exists only in a toast. [IC-notif]
- F10 · Empty states name what is missing and give one next step; no illustration needed. [VWIG, RUI-home]
- F11 · Errors sit beside their field; on submit focus the first error. [VWIG, A2]

### Interaction details

- I1 · Visible focus ring on `:focus-visible` only; `:focus-within` for grouped controls; sticky UI never covers it. [VWIG, S2]
- I2 · A group of like controls is one tab stop; arrows move inside; menu items `tabindex=-1`; Esc closes and returns focus to the trigger. [IC-menu, X1]
- I3 · Navigation is `<a>` (modifier-click works); actions are `<button>`; never `div`. [VWIG, IC-menu]
- I4 · Nav lists are not `role="menu"`; menus are for actions. Current page uses `aria-current`. [IC-menu]
- I5 · Toggle buttons: label never changes together with state; `aria-pressed="true|false"` explicitly; pressed state visible by shape, not only colour. [IC-toggle]
- I6 · Anything that looks interactive is interactive; no dead zones in a row, the whole row is the target. [VWIG]
- I7 · Label + checkbox/radio share one hit target. [VWIG]
- I8 · Ctrl/Cmd+Enter submits a textarea; Enter submits a single-field form. [VWIG]
- I9 · Tooltips: delay the first, peers open instantly; help inline first, tooltip last. [VWIG, EMIL-anim]
- I10 · Do not animate high-frequency or keyboard-initiated actions at all (menus, palette, row selection). [RAUNO, EMIL-anim]
- I11 · Destructive gestures commit on release, not mid-drag, so the user can back out. [RAUNO]
- I12 · Drags continue when the pointer leaves a small target (slider); capture the pointer. [RAUNO]
- I13 · Put filters, tabs and expanded panels in the URL so refresh and Back keep them. [VWIG]
- I14 · Tables: `<caption>`, `th scope`, `aria-sort` with a visible direction icon; wide tables scroll inside their own labelled container. [IC-table, L3]
- I15 · List `transition` properties explicitly; never `transition: all`. [VWIG]

### Layout primitives

- L1 · Build screens from `Stack` (vertical gap), `Row`/Cluster (wrapping inline gap), `Grid`, `Sidebar`; no one-off margins. [EL-stack, EL-side]
- L2 · Sidebar/rail wraps by content, not breakpoints: main column `min-inline-size: 50%`, rail fixed (18–22 rem, L1). [EL-side]
- L3 · Grids of unequal cards use `align-items: start` (or masonry), not stretch. [ours]
- L4 · Text-bearing elements carry `max-inline-size: var(--measure)`; containers do not. [EL-ax]
- L5 · Use flex/grid/intrinsic sizing, not JS measurement; check at 320 px, 1280 px and 1920 px (zoom to 50 %). [VWIG]
- L6 · Align every element to a grid line, a baseline or a shared edge; if two edges are within 4 px of each other, make them one. [VWIG]

## 2. Diagnosis of the current library

From `library-light.png` (1280 × 4466) and `states-light.png`; tokens from `kit.css` and `core.ts`.

1. **Boxes in boxes.** RowList, Accordion, ChoiceCards, the skeleton card, NodeCanvas, the stat tiles, the receipt and the approval item are white bordered boxes inside white bordered cards that sit inside a titled card head with its own hairline: three frames deep. → Rules S2, B2. Fix: inside a card, lists become rows with hairlines that run to the card edge (`flush`); insets use `tk-sunk` with no border.
2. **Page and card are the same colour.** `--tk-bg #fbfbfc` vs `--tk-surface #ffffff` differ by under 1 % lightness, so every card edge rests on the 1 px `#e4e7ee` hairline alone and the page reads as a grid of outlines. → B3, B1. Fix: ground ≈ `tk-sunk` (`#f5f6f9`) or a new `tk-ground` a step darker than surface; keep the hairline.
3. **Stretched cards with dead space.** Grid rows stretch cards to the taller neighbour: Count (~300 px tall for 2 lines), Button and IconButton (~130 px empty), LineChart, Banner/EmptyState, SearchField, the three stat tiles in "Loading, no figure…" (~70 px empty each). → S9, L3. Fix: `align-items: start` on the showcase grid, or pair cards by content height.
4. **No dominant element per card.** Card title (13/600), sample labels (13/400–500), help text (12–13 in `ink-2/3`) and the "New./Upgraded." note are within one size step and two greys of each other, so nothing leads. → H1, H8, H5. Fix: card title 14/600 `ink`, demo content at rest, notes at 12 `ink-3` *outside* the card frame, and the section heading at 20/600 with 24 above / 12 below.
5. **Library notes styled as product help.** "New. Every screen: gaps come from…" uses the same type, colour and position as a field's hint ("Press the eye to check…"), so the reader cannot tell demo from documentation. → H9. Fix: one doc-note style (12 px `ink-3`, below the card, max 60 ch), never inside the component frame.
6. **"(sample)" on every string.** Nearly every label doubles in length ("Add (sample)", "Ward 1 (sample)"), widening chips and buttons and adding a second parenthetical rhythm to every line. K4 needs labelling, not on every word. → H3, H8. Fix: label the page and each card once ("Sample content" tag in `CardHead` aside); keep sample names neutral ("Ward 1", "Person A").
7. **Off controls are unreadable, and their reason with them.** `OFF` applies `opacity-50` to the whole control, so the reason line ("Sample reason: set the opening hours first", "…no clinic today") renders around 2:1, below C9's 4.5:1. Off items (Assign, Locked, Friday, Review, Forms, Report) also make the page look washed out. → C5, F1. Fix: dim only the control's chrome and label; render the reason at full `ink-3`.
8. **The accent means four things side by side.** Lilac fills the primary button, the switch, ticked checkboxes, the selected tree row, the selected list row, chosen ChoiceCards, the "In progress" `Tag`, the "W 9" column, the slider and the link text. The `doing` tag (accent tint) and a selected row (accent tint) are indistinguishable. → C3, H7. Fix (within T1/S1): reduce accent area; selected rows keep tint, the `doing` tag gets a dot or outline shape so it differs from "selected" by shape, and raise this with the owner.
9. **Misaligned inner edges.** Card titles start 13 px in (x = 93 at 1280 w); content inside the nested boxes starts 26 px in (x = 106) — two different left edges in every card that has an inset, plus the accordion title icon at a third. → S5, L6. Fix: flush lists so row content shares the title's 12 px inset.
10. **Dashed empty state.** "Nothing waiting" sits in a dashed box inside a card, inside the card's frame. → B7, S2. Fix: no frame; icon, one line, one button, left-aligned to the card inset.
11. **Ambiguous icon-button row.** Refresh, busy refresh and off refresh sit as three near-identical 28 px squares beside a lone "…"; state is carried by a faint spinner or 50 % grey only. → C6, I5. Fix: show each state with its word in the demo (caption under each), and give the off one a visible reason.
12. **Gap in the line chart without words.** The LineChart breaks between 10:00 and 12:00 with nothing said; the y-axis "4" sits on the x-axis line; axis labels are mono. → N1 (missing is a state), T7. Fix: label the gap ("No reading 10:00–12:00"), pad the plot so tick labels never touch, set axis labels in the text face at `micro`.
13. **Native, faint tick boxes.** Checkboxes and radios are the browser's own at `size-3.5` (14 px) with `accent-tk-accent` (`form.tsx:197`, `inputs.tsx:476/726`, `table.tsx:86`): a thin grey edge that differs by browser and is off-system next to the kit's 6 px controls; the off switch is a pale lozenge. A control's edge needs ≥ 3:1 against its background (WCAG 1.4.11, recall, unverified). → C5, D2, F1. Fix: a drawn 16 px box, `rounded-mark`, `tk-line-strong`-or-darker edge, accent fill + white tick when on; label and box share the ≥ 24 px target (I7).
14. **Top bar's grey pill looks like a button.** "Staff · first edition · sample content" in a sunk pill beside nav links reads as a control; the nav has no current-section mark. → I6, I4. Fix: plain `ink-3` text; mark the current section with the accent underline (S1).

## 3. Checklist before showing a screen

1. Squint: can you name the one darkest thing in each region in under a second?
2. One filled button per region; no other solid shape but patient scores.
3. Count frames from page to content: ≤ 2. No white bordered box in a white card.
4. Page ground and card differ visibly without the hairline.
5. No card has more than 48 px of empty space at its foot.
6. Inside gaps are at most half the between-group gaps; every gap is 4/8/12/16/24.
7. Every left edge in a card is either the title's edge or one 12 px step in.
8. ≤ 3 heading levels; each step is 13 → 16 → 20 (28 for figures only).
9. Help and prose lines ≤ 60–65 ch.
10. All numbers tabular and right-aligned in columns; units after the value with a non-breaking space.
11. Red/amber/green appear only on patient state, each with an icon and a word.
12. Accent covers ~5 % of the screen or less, and only on chosen, focused, links, the primary button.
13. Every off control says why, and the reason is readable (≥ 4.5:1).
14. Loading, empty, missing and error states are drawn; skeletons match the final layout.
15. No text truncated except tags; nothing scrolls sideways at 320 px.
16. Tab through: one ring, one tab stop per group, Esc returns focus.
17. No dashed borders, no accent bars, no gradients, no shadow on resting surfaces.
18. Motion: colour only, 150 ms `ease-tk`; nothing moves on keyboard actions.
19. Unchecked checkboxes, radios and input edges are visible (≥ 3:1).
20. Demo or doc notes are visually distinct from the product's own help text.
