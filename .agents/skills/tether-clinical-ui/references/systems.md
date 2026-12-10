# What mature systems measure: a reference for rebuilding Tether

Read 2026-12-10. Every number is from the source in brackets; anything not checked is marked **(recall, unverified)**.
Our hard rules still govern (`DESIGN-medsync.md`, `docs/tether-kit/RULEBOOK.md`): red/amber/green only for the
patient's state with icon and word, no gradients between hues, no left-edge accent bars, no decorative motion,
centred dialogs only, kit tokens inside `components/tether-kit`. Borrow measurements and structure, not colour or motion.

Source keys:
- **[RX]** Radix Themes source, `radix-ui/themes` `packages/radix-ui-themes/src/styles/tokens/*.css` and `components/{button,_internal/base-button,text-field,card,_internal/base-card,table,badge}.css` (raw GitHub). All values × `--scaling` (default 100%).
- **[RXC]** radix-ui.com/colors/docs/palette-composition/understanding-the-scale
- **[SH]** shadcn/ui source, `apps/v4/registry/new-york-v4/ui/{button,input,card,table,badge,dialog,tabs}.tsx` and `apps/v4/app/globals.css` (raw GitHub). Tailwind units: `h-9` = 36 px, `px-3` = 12 px.
- **[GE]** vercel.com/geist/{materials,colors,typography,button}
- **[LN1]** linear.app/now/how-we-redesigned-the-linear-ui · **[LN2]** linear.app/now/behind-the-latest-design-refresh
- **[CB]** carbondesignsystem.com: data-table/style, button/style, notification/usage, structured-list/usage, spacing, 2x-grid
- **[AT]** atlassian.design: foundations/spacing, foundations/elevation, foundations/typography, components/lozenge, components/badge
- **[PR]** primer.style/foundations/primitives/size
- **[TK]** ours: `components/tether-kit/{kit.css,core.ts,button.tsx,inputs.tsx,table.tsx,surface.tsx,tag.tsx,feedback.tsx}`

## 1. Measurements

### 1.1 Control heights (px), smallest to largest

| System | XS | S | M (default) | L | XL | Source |
|---|---|---|---|---|---|---|
| Radix Themes | — | 24 (size 1) | **32 (size 2)** | 40 (size 3) | 48 (size 4) | [RX] base-button, text-field |
| shadcn Button | 24 (`xs`) | 32 (`sm`) | **36 (default)** | 40 (`lg`) | — | [SH] button |
| shadcn Input / TabsList | — | — | **36** | — | — | [SH] input, tabs |
| Primer controls | 24 | 28 | **32** | 40 | 48 | [PR] |
| Carbon Button | 24 | 32 | 40 | **48 (productive/expressive)** | 64, 80 (2xl) | [CB] button/style |
| Geist Button | tiny | small 32 | **medium 40** | large 48 | — | [GE] names only; px **(recall, unverified)** |
| **Tether** | — | 24 (`s`) | **28 (`m`)** | 32 (`l`) | — (touch: 40 hit area) | [TK] button.tsx, inputs.tsx |

The field's default is 32 to 36. Our default (28) is Primer's "small".

### 1.2 Horizontal padding, gap, radius per control size

| System | Size | Pad x | Gap | Radius | Font / line height | Source |
|---|---|---|---|---|---|---|
| Radix button | 1 / 2 / 3 / 4 | 8 / 12 / 16 / 24 | 4 / 8 / 12 / 12 | 3 / 4 / 6 / 8 (radius "medium") | 12/16 · 14/20 · 16/24 · 18/26 | [RX] button, base-button, radius |
| Radix text field | 1 / 2 / 3 | 5 / 7 / 11 (+1 border) | — | 4 / 4 / 6 | 12 · 14 · 16 | [RX] text-field |
| shadcn button | xs / sm / default / lg | 8 / 12 / 16 / 24 (`has-svg`: 6 / 10 / 12 / 16) | 4 / 6 / 8 / 8 | 8 (`rounded-md` = radius×0.8, radius 10) | 12 (xs) else 14, weight 500 | [SH] button, globals.css |
| shadcn input | default | 12 | — | 8 | 16 mobile / 14 from `md` | [SH] input |
| Primer | xs / s / m / l / xl | normal 8 / 12 / 12 / 12 / 12 (condensed 4–8, spacious 12–16) | 4 / 4 / 8 / 8 / 8 | 6 default (3 small, 12 large) | — | [PR] |
| Carbon button | all | 16 left, 64 right (no icon); 16/16 with icon; ghost 16 | 32 label→icon (ghost 8) | 0 (square) **(recall, unverified)** | 14 | [CB] button/style |
| **Tether button** | s / m / l | 8 / 10 / 12 | 4 / 6 / 6 | 6 (`ctl`) | 12 / 13 / 13, weight 500 | [TK] button.tsx |
| **Tether input** | one size | 8 | — | 6 | 13 | [TK] inputs.tsx |

### 1.3 Type scale (size / line height px)

| Role | Radix | Atlassian | Geist | Carbon | shadcn | **Tether** |
|---|---|---|---|---|---|---|
| Small / meta | 12/16 (size 1) | body.small 12/16 | label-12, label-13 (secondary, tabular) | — | text-xs 12 (badge) | `micro` 11/16, `cap` 12/16 |
| Body default | 14/20 (size 2); 16/24 is the page default | **body 14/20** | **copy-14** most used; label-14 most common in menus | body-compact-01 **14** | text-sm 14 | `ui` 13/20, `body` 14/22 |
| Control text | 14 at the default size | — | button-14 default | 14 | 14 | 13 |
| Card / section title | heading 16/22 (size 3), 18/24 (size 4) | heading.small 16/20, heading.medium 20/24 | heading-16, heading-20 | heading-compact-01 14/600 (column head); heading-03 20 (table title) | CardTitle `leading-none font-semibold` (14); DialogTitle 18 `leading-none` | CardHead `ui` 13/600 |
| Page title | 24/30, 28/36 | heading.large 24/28, xlarge 28/32 | heading-24, heading-32 | — | — | `head` 20/28, `fig` 28/32 |
| Letter spacing | 0.0025em at 12 → −0.025em at 60 | — | — | — | — | none |
Sources: [RX] typography.css, [AT] typography, [GE] typography, [CB] data-table/style, [SH] card/dialog, [TK] kit.css.

Headings in Radix use **tighter** line heights than body at the same size (16 → 22 vs 24) [RX]. Atlassian headings are bold; body 400 [AT].

### 1.4 Spacing scales

| System | Steps (px) | Source |
|---|---|---|
| Radix | 4, 8, 12, 16, 24, 32, 40, 48, 64 | [RX] space.css |
| Carbon | 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160; 8 px mini unit, 32 px gutter, 16 px box padding | [CB] spacing, 2x-grid |
| Atlassian | 2, 4, 6, 8 (small comps: badges, cells, inputs) · 12–24 (buttons, card items) · 32–80 (layout) | [AT] spacing |
| **Tether** | 4, 8, 12, 16, 24 (rule D1) | [TK] RULEBOOK D1 |

### 1.5 Radius

| System | Steps (px) | Card | Dialog / overlay | Source |
|---|---|---|---|---|
| Radix | 3, 4, 6, 8, 12, 16 | 8 (sizes 1–2), 12 (3–4), 16 (5) | — | [RX] radius, card |
| shadcn | sm 6, md 8, lg 10, xl 14 | `rounded-xl` 14 | `rounded-lg` 10 | [SH] globals, card, dialog |
| Geist | base/small 6, medium/large 12 | 6–12 | tooltip 6, menu 12, modal 12, fullscreen 16 | [GE] materials |
| Primer | 3, 6, 12, full | — | — | [PR] |
| **Tether** | `mark` 4, `ctl` 6, `card` 8, `panel` 12 | 8 | 12 | [TK] kit.css |
Ours is in range. Radius is not the problem.

### 1.6 Borders and colour roles

| System | Rule | Source |
|---|---|---|
| Radix 12 steps | 1 app bg · 2 subtle bg (cards, sidebars, striped rows) · 3 component bg · 4 hover · 5 pressed/selected · **6 border on non-interactive** (separators, card edges) · **7 border on interactive** · **8 strong border and focus ring** · 9 solid · 10 solid hover · 11 low-contrast text (APCA Lc 60 on step 2) · 12 high-contrast text (Lc 90) | [RXC] |
| Geist 10 steps | 100 bg · 200 hover bg · 300 active bg · **400 border · 500 hover border · 600 active border** · 700 high-contrast bg · 800 its hover · 900 secondary text · 1000 primary text; background-100 default, background-200 "sparingly" | [GE] colors |
| shadcn | one `--border` = `--input` = oklch(0.922 0 0); `--ring` oklch(0.708 0 0); muted-fg oklch(0.556 0 0) — neutral grey, no tint | [SH] globals.css |
| Radix table / card | row rule `inset 0 -1px gray-a5`; card edge `0 0 0 1px gray-a5`, hover gray-a7 | [RX] table, base-card |
| **Tether** | `line` #e4e7ee (non-interactive), `line-strong` #cdd2de (controls), `ink-4` #9aa3b8, all blue-tinted | [TK] kit.css |

### 1.7 Elevation

| System | Levels | Source |
|---|---|---|
| Atlassian | **sunken** (well/backdrop, only on default) · **default** (flat; a flat card gets a border) · **raised** (movable cards only, one focal point per screen) · **overlay** (menus, dialogs, floating toolbars) · overflow shadow (scrolled content where a border may be missed) | [AT] elevation |
| Radix | 6 shadows; each starts with a 1 px ring (`0 0 0 1px gray-a3`), then soft blur. shadow-2 (raised) ≈ 1–3 px blur; shadow-4/5 (popover/dialog) 40–60 px blur, −16 px spread | [RX] shadow.css |
| Geist | surface: base, small, medium, large; floating: tooltip, menu, modal, fullscreen (shadow grows with lift) | [GE] materials |
| shadcn | Button outline/Input `shadow-xs`, Card `shadow-sm`, Dialog `shadow-lg`, active tab `shadow-sm` | [SH] |
| Linear | elevation computed in LCH with the theme so bg → panel → dialog → modal step evenly | [LN1] |
| **Tether** | one `--tk-shadow` (overlay only); everything else a 1 px `line` (rule E1, E3) | [TK] kit.css |

### 1.8 Focus ring

| System | Ring | Source |
|---|---|---|
| Radix | buttons `outline 2px solid focus-8, offset 2px`; fields `outline 2px, offset −1px` | [RX] base-button, text-field |
| shadcn | `focus-visible:ring-[3px] ring-ring/50` + border turns `border-ring`; invalid uses destructive ring at 20% | [SH] button, input |
| Carbon | 2 px `$focus` border plus 1 px inset `$focus-inset` **(button page says "inset box-shadow 1 px"; exact composition recall, unverified)** | [CB] button/style |
| **Tether** | 2 px accent outline, offset 1 px; fields: border accent + outline `accent-line` | [TK] core.ts, inputs.tsx |

### 1.9 Table row heights by density

| System | Compact | Default | Comfortable | Cell padding x | Header | Source |
|---|---|---|---|---|---|---|
| Carbon | xs 24, sm 32 | **md 40** | lg 48, xl 64 | 16 | same height as rows; 14/600 on `$layer-accent` | [CB] data-table/style |
| Radix Table | size 1: 36 | **size 2: 44** | size 3: 48 | 8 / 12 / 16 | same cell rules | [RX] table.css |
| shadcn Table | — | header 40, body ≈ 36 (`p-2` + 20 lh) | — | 8 | 40, `font-medium` | [SH] table |
| **Tether** DataTable | — | **32** body and header | — | 12 | 32, `cap` 12 in `ink-3` on `sunk` | [TK] table.tsx |

### 1.10 Badges and tags

| System | Size | Rule | Source |
|---|---|---|---|
| Radix Badge | s1 ≈ 20 (2/6 pad, 12/16), s2 ≈ 24 (4/8), s3 ≈ 28 (4/10, 14/20); radius 3–4 | — | [RX] badge.css |
| shadcn Badge | ≈ 22 (`px-2 py-0.5 text-xs`), `rounded-full`, icon 12 | — | [SH] badge |
| Atlassian | **Badge** = a number only (counts, +/−, K/M) · **Lozenge** = status/attribute, sentence case, max 200 px, truncates · **Tag** = descriptive metadata, quieter than lozenge | [AT] badge, lozenge |
| **Tether** | `Tag` 20 h, pad 6, `mark` 4, 12/500; `Count` 20 min-w; Tag/Label/StatusTag/Count split (T2, T4) | [TK] tag.tsx |
Our split already matches Atlassian's. Keep it.

### 1.11 Icon sizes

| System | In controls | Small | Source |
|---|---|---|---|
| shadcn | 16 (`size-4`) default; 12 in xs/badge | 12 | [SH] button, badge |
| Carbon | 16 standard, 20 expressive | — | [CB] button/style |
| Radix | native field icons 16 (`space-4`) | — | [RX] text-field |
| **Tether** | 12–14 (`size-3`, `size-3.5`), stroke 1.75 | 12 | [TK] button.tsx, core.ts |

### 1.12 Cards and dialogs

| System | Card padding | Dialog | Source |
|---|---|---|---|
| Radix | 12 / 16 / 24 / 32 / 48 by size | — | [RX] card |
| shadcn | 24 all round, 24 gap between header/content/footer | p 24, gap 16, max-w 512, title 18/600 | [SH] card, dialog |
| **Tether** | head 12×4, min 36; body 12×8 | head 16×12, body 16×12, footer on `sunk` 16×8 | [TK] surface.tsx |

## 2. Patterns worth adopting

- Separate areas by whitespace or one border; never box what a gap already groups. [AT] elevation (sunken, raised: "don't use for grouping when a border or whitespace would work")
- A flat card on the default surface gets a border; shadow is only for things that move or float. [AT] elevation
- One raised focal point per screen at most. [AT] elevation
- Two border strengths by job: non-interactive edges (separators, cards) lighter; interactive edges (inputs, outline buttons) one step darker; focus a step darker again. [RXC] steps 6/7/8, [GE] 400/500/600
- Hover bg, pressed bg and border are adjacent steps of one scale, not ad-hoc hexes. [RXC] 3/4/5, [GE] 100/200/300
- Low-contrast text has a guaranteed floor (Lc 60); placeholders and disabled are the only things below it. [RXC]
- Overlay shadows begin with a 1 px hairline ring, then a wide soft blur with negative spread; this reads crisp on any ground. [RX] shadow.css
- Elevation steps are derived, not hand-picked: bg → panel → dialog lighten/darken evenly. [LN1]
- Quiet the chrome so the work wins: dim the sidebar, fewer and softer dividers, smaller nav icons, no coloured icon tiles for teams. [LN2]
- Neutral greys, not blue-greys: Linear removed blue chrome and moved to warmer, less saturated grey. [LN1], [LN2]
- Align labels, icons and buttons to shared edges; users feel it after minutes. [LN1]
- Dense tables stay readable by: header same height as rows, ≥ 16 px between columns, bottom border only, text centred vertically. [CB] data-table/style
- Density is a table-level size (xs 24 … xl 64), chosen per screen, not a global toggle. [CB], [RX] table size 1–3
- Column headers are body size at semibold, not smaller grey caps. [CB] heading-compact-01 14/600
- Use a structured list (not a table) to browse or pick one item; a table to compare or multi-select. [CB] structured-list
- Badge = a number; lozenge = a status; tag = metadata; never one for another. [AT] badge, lozenge
- Lozenge text sentence case, max width with truncation (and know truncated text is lost to AT). [AT] lozenge
- Inline notification: inside the flow, persists until resolved, ≤ 2 lines, at top of the area or above the form's buttons. [CB] notification
- Toast: short, non-modal, ≤ 2 lines, close control, may auto-dismiss ~5 s; stacks newest on top. [CB] notification
- Callout: guidance before acting, info or warning only, cannot be dismissed, no action button. [CB] notification
- An action inside a notification makes it "actionable" and it persists until dismissed. [CB] notification
- Icon-only buttons are a square of the control height. [SH] `icon-*`, [GE] shape square
- Inputs show 16 px text on phones (avoids iOS zoom), 14 px from `md`. [SH] input
- Invalid fields recolour border and ring, not just the message. [SH] `aria-invalid:*`
- Tabs: segmented (pill on sunk track, 3 px inset) for view switches; underline (2 px) for page sections. [SH] tabs `variant=line`
- One heading face for display, the text face for everything else. [LN1] Inter Display / Inter
- Empty and loading states (skeleton shaped like the content) — no fetched source; **(recall, unverified)** for all five systems.

## 3. Tether vs the field

Observed in `lib-out/library-light.png`: every demo is a bordered box, and inside it more bordered and dashed boxes
(banner, empty state, composer, choice cards, stat); 13 px text and 13 px titles give almost no hierarchy; ink-3/ink-4
greys are pale; controls at 28 px with 12–14 px icons look cramped and small; table rows 32 px with tiny grey
headers. The tokens are close to the field on radius and spacing; the gaps are size, hierarchy and boxing.

| # | Where we differ | Field | Change (token / file) |
|---|---|---|---|
| 1 | Default control 28 px, 13 px text | 32 (Radix 2, Primer m), 36 (shadcn); 14 px text everywhere | Button/inputs `m` → `h-8 px-3 text-body` (32, 14 px); `s` → 28 `text-ui`; `l` → 36. `button.tsx` SIZE, `inputs.tsx` field base (`h-7` → `h-8`). Update RULEBOOK D2. Keep 24 only for in-table/inline actions |
| 2 | Icons 12–14 px in controls | 16 in every system read | `size-4` in buttons and fields at `m`/`l`, `size-3.5` at `s`; one map in `core.ts` (`ICON_SIZE`) |
| 3 | Boxes inside boxes; dashed EmptyState; bordered Banner inside a card | Border only the outer surface; group inside with gap and a hairline divider [AT] | `surface.tsx` EmptyState: drop `border border-dashed`, centre icon + title + one line + action on the card's own surface. Banner inside a Card: tint row, no border. New RULEBOOK line under E3: "Never a bordered box inside a card; a divider or a gap." |
| 4 | Card title 13 px/600 — same size as body | 14–16 /600 (Radix 16/22, Atlassian 16/20, Carbon 14/600) | `CardHead` `h3` → `text-body` (14/600) at least; `text-title` 16 for a page's main cards. `CardHead` min-h 36 → 44, `px-3` → `px-4` |
| 5 | Card body padding 12×8 | 16 (Radix 2), 24 (shadcn) | Card body and head `px-4`, rows `py-3` (16/12). Dialog stays 16 but give its body `py-4` |
| 6 | Table rows 32 px, header 32 px in 12 px grey `cap` | Carbon md 40 / sm 32; Radix 36 / 44; header = row height, 14/600 | DataTable: add `density` prop `"compact" (32) | "default" (40)`; default 40 for patient lists, compact 32 for observations. Header `text-ui font-semibold text-tk-ink-2` (not `cap ink-3`); column gap ≥ 16 (`px-4` on cells or `px-3` + 8 gap). `table.tsx`. Amends D2/D4 (density by table, not a global switch) |
| 7 | Greys are blue-tinted (#1b2540 ink, #e4e7ee line) | shadcn pure neutral; Linear removed blue chrome for warmer grey | In Chroma `tokens.json` (not by hand) lower chroma of `--tk-line`, `--tk-line-strong`, `--tk-sunk`, `--tk-hover`, `--tk-ink-2..4` toward neutral; keep `ink` deep for 7:1 (C9) |
| 8 | `ink-4` #9aa3b8 on white ≈ 2.4:1 used for meta text | Low-contrast text has a floor (Radix step 11, Lc 60) | Restrict `--tk-ink-4` to placeholder, disabled and decorative rules; any readable meta uses `ink-3`. Add a test in `tests/design/tether-kit.test.ts` |
| 9 | Hover/pressed/selected are separate one-off hexes | Adjacent steps of one scale [RXC 3/4/5] | Add `--tk-press` (one step past `--tk-hover`) and define `hover`, `press`, `accent-tint` as a ramp in `kit.css`; segmented/rows use `press` for selected-in-neutral |
| 10 | One shadow token, heavy (−12 px spread, .28 alpha), no ring | Radix overlays start with a 1 px ring then soft wide blur; shadcn has xs/sm/lg | Split `--tk-shadow` into `--tk-shadow-ctl` (`0 1px 2px` ≈ 5%: outline button, input, active segment), `--tk-shadow-float` (menus, toasts: ring + `0 8px 24px -8px`), `--tk-shadow-modal` (dialog). Map to `shadow-tk-ctl/float/modal`. E1 still holds: cards get none |
| 11 | Focus offset 1 px on buttons | Radix 2 px off buttons, −1 px inside fields; shadcn 3 px ring + border | Buttons: `outline-offset-2`; fields keep inner ring (`-outline-offset-1`) + border `accent`. Edit `FOCUS` in `core.ts`, field base in `inputs.tsx`. Still accent only (C4) |
| 12 | Segmented active state = surface + ring + `shadow-xs` | shadcn same idea: `bg-background shadow-sm` on `bg-muted` track, track `p-[3px]`, h 36 | Keep; just align heights to the new 32/28 and use `--tk-shadow-ctl` |
| 13 | Tag 20 px / 12 px | Radix badge 20–24; shadcn 22; Atlassian lozenge max 200 px | Keep size. Add `max-w-[12.5rem]` + `title`; T3 already keeps words short. Never use Tag for numbers (T4 = Atlassian badge rule) |
| 14 | Toast dark ink pill, inline Banner boxed | Carbon: toast ≤ 2 lines + close, may auto-dismiss; inline persists, ≤ 2 lines, above form buttons; callout not dismissible | `feedback.tsx`: a toast with an action never auto-dismisses; add `Callout` (info only in kit tints, not dismissible, no button) distinct from `Banner`. Clinical warnings stay StatusTag/Banner with icon + word (C1, C2) |
| 15 | Section titles inside a desk use `title` 16; page uses `head` 20 | Radix/Atlassian give headings tighter line height than body | `--text-title--line-height` 1.5rem → 1.375rem (22), `--text-head` 1.75 → 1.625rem (26); slight negative tracking on `head`/`fig` (−0.005em / −0.01em) in `kit.css` |
| 16 | Touch: compact look + 40 px hit area | Primer/Radix ship 40 px as a size, shadcn inputs 16 px on mobile | Keep D3; also `pointer-coarse:text-[16px]` on text inputs to stop iOS zoom (`inputs.tsx`) |

Not to adopt: shadcn/Radix scale or fade on dialog open (M1, M2); Carbon's 64 px right padding on buttons (wasteful
at our density); shadcn `rounded-full` badges (our `mark` 4 is the kit's corner); Geist `warning` and `error`
button variants (C7: red buttons are emergencies only); coloured semantic badges for work state (C1).
