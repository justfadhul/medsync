# Tables: Pinterest research

Research for the kit's `Table` (owner requests, 28–29 Nov 2026): tables that become simple cards when narrow, with each row its own card; variations with and without a profile picture; fitted to MedSync's uses. Collected 28 Nov 2026. The references are third-party designs, kept here for study only.

## Sources

- **Pinterest "ideas" pages** (`www.pinterest.com/ideas/<topic>/<id>/`). These are public and rendered on the server, so they open without signing in. The search page (`/search/pins/?q=table ui design`) needs sign-in and its scripts (`s.pinimg.com` is not reachable from this environment), so it showed nothing. A public pin page shows only that pin, and `widgets.pinterest.com` is not reachable. The ideas pages for the same searches were reached through each page's "related ideas" links.
- **Images** from `i.pinimg.com` at 474 and 736 px.
- **25 topic pages**: table ui design, data table ui, mobile table ui design, tables on mobile ui, data table mobile ui, table mobile ui, mobile data table design, card table ui, mobile card list ui, stacked list ui, user list ui design, user management table ui, employee management table ui, admin dashboard table design, orders list ui design, expandable table ui design, nested table ui design, table grouping ui, table with progress markers ui, table filter ui design, table pagination ui, healthcare data dashboard interface, healthcare ui, patient app design, medical data tables aesthetic.
- **Count**: 337 distinct pins taken from the topic grids. About 240 were looked at on 16 contact sheets (20 each). 36 were looked at full size; those 36 are on the three sheets below and listed under Provenance.

| Sheet                                             | What it shows                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [01-desk-anatomy.jpg](tables/01-desk-anatomy.jpg) | Desk tables: toolbar, header, cells, avatars, status, numbers, actions, bulk bar   |
| [02-variations.jpg](tables/02-variations.jpg)     | Expandable, grouped, stage track, sticky column, card grid, floor plan, lab result |
| [03-phone-cards.jpg](tables/03-phone-cards.jpg)   | Rows as individual cards on a phone                                                |

IDs (`T03-09`) are topic page and position, used below.

## Table anatomy (desk)

**Toolbar.** Seen in almost every reference, in this order: tabs or segments with counts (`All 35 · Unpaid 5 · Paid 23`, T01-02, T23-04), then search on the left, then filter and sort buttons, then the one main action on the right (`New order`). Filters open a popover of grouped checkboxes (T13-06); active filters appear as chips that can be removed (T03-11). Export and print sit as quiet buttons next to the main action.

**Header.** Small, muted, sentence case or small caps, with a sort arrow only on sortable columns (T01-02 "good": arrows on each sortable column, none on Action). A header-row checkbox selects all on the page.

**Row height.** Two bands: about 44–48 px for one-line rows (orders, transactions) and 56–64 px when the first cell has two lines (name over email or role, T03-05, T08-06). Hairline dividers between rows, or none with row hover tint. No zebra stripes in the stronger references.

**Avatars.** The first column holds a 32–40 px round picture beside a name over a second line (email, role, "Male, 72 y", T10-15). Where there is no picture the references use initials on a tint (T10-02 "EM", "JM", T08-05 "MH", "OG"), so photo and no-photo rows line up. Small badges on the avatar (online dot, verified tick) appear often; they are decoration in most cases.

**Status.** A word in a soft pill (T01-02 good table, T04-12) or a dot and a word (T03-05). The "bad table" in T01-02 shows status as plain text, and the "good" one as a pill. Many references colour workflow states red, amber and green (Paid green, Unpaid red), which we do not do (see Not for us).

**Numbers.** Right-aligned with tabular figures, currency or unit next to the number, header aligned with its column (T04-12, T01-02). A second line under a number gives context ("since last month", "Renew date", T08-18).

**Dates.** One date per cell, with a relative time or weekday beneath it in a smaller muted line (T04-10 "March 18, 2020 / Sunday", T08-18).

**Row actions.** Either an icon trio (view, edit, delete; T01-02) or a single "more" menu at the row end (T10-15, T13-01). Labelled text links in every row ("View Edit Delete") are the "bad" version in T01-02. Actions shown only on hover appear too; they fail on touch.

**Selection.** Checkbox first column; selected rows get a tint and a tick. With rows selected, a bar shows the count and bulk actions: floating at the bottom (T01-01: "3 items selected · More · Send · Print · Edit · Delete") or replacing the toolbar. Our `Table` already puts the bar in the toolbar's place, so selecting never moves the table; keep it.

**Pagination.** "Showing 21 to 30 of 88", page numbers with first/previous/next/last, and rows-per-page (T08-06, T23-04). Some repeat the pager above the table (T23-04). Few use infinite scroll on the desk.

**Empty and loading.** Almost none of the references show these; designers rarely post them. Use the kit's three empty kinds (`empty`, `no_data`, `not_set`) and grey skeleton rows at the real row height so the table does not jump.

## Variations seen

- **With and without avatar.** People tables lead with a photo (T08-06, T08-18, T10-02); things tables (orders, invoices, transactions) lead with a code in mono or a small icon in a tinted square (T03-09, T25-13). Mixed lists fall back to initials.
- **Two-line cells.** Name over email or role; date over weekday; amount over a label. The most common way to fit more without more columns.
- **Dense.** Spreadsheet-like rows of 32–36 px for long lists (T13-06, T13-16). Readable on a desk only.
- **Grouped rows.** A group heading row with a count (`Status: In progress · Count 3`, T13-16), nested two levels deep (Person, then Space, T13-15), with a "Group by" control in the toolbar. Groups fold.
- **Expandable rows.** A chevron in the first cell opens the row in place: key/value pairs and recent activity (T12-03), or a small sub-table of the person's orders beside notes (T03-18). The expanded area sits inside the row's width with a faint ground.
- **Inline progress.** A thin bar with its number beside it (T13-12 "90%"), or actual against estimate as a bar under the figure (T14-16). A stage track (dots joined by a line, filled up to the current step) inside a row (T13-01).
- **Inline readings.** Two short readings stacked in one cell ("HR 112 / SpO2 89%", T10-15).
- **Sticky first column.** The name column stays while the rest scrolls sideways (T04-04 on a phone, T03-10 shown in motion). Used for numeric grids that do not make sense as cards.
- **Card grid instead of a table.** People as a grid of cards with a photo, a few figures and a "More" link (T08-11, T08-05), sometimes grouped under headings ("Attention needed", "Consultations", T08-05).
- **Floor plan beside a list.** Restaurant tables drawn as a plan with state words and a list next to it (T13-10); the nearest thing to our bed board.
- **Row opens a detail.** Clicking a row opens a side sheet with the full record (T05-06), or goes to a page (T07-02 "card closed, card expanded, lead page").

## The phone version: rows as individual cards

What the references converge on (T03-02, T03-03, T03-09, T03-11, T10-07, T25-13, T17-07):

**Each row is its own card,** with a gap between cards on the page ground, not a joined list with dividers. Rounded corners, white surface, soft shadow or hairline.

**Card anatomy, top to bottom:**

1. **Leading slot** (optional): a photo or initials (people), an icon in a tinted square (things), or a date block ("Mar / 22", T17-07) for anything that is mainly a time.
2. **Title line:** the primary column in the heaviest weight, with the one figure that matters most at the right on the same line (amount, waited time; T03-09 "Beta Solutions … $1,800", T03-03 offer amount with its status pill).
3. **Subtitle:** one muted line (role, "Female, 34 y", category).
4. **Label and value pairs:** the remaining columns as two columns, label left and muted, value right (T03-02, T03-11). The T03-11 write-up names the failure: with every column as a pair, one card fills the screen. The better references keep three or four pairs and put the rest behind the card's link.
5. **Meta row** (optional), under a hairline: ID in mono, status tag, date (T03-09 "INV-110450 · Paid · Oct 20, 2026").
6. **Actions:** a "more" menu at the top right (T03-02, T03-11), or one full-width quiet button at the foot ("View offer details", T03-03). Never more than one visible button.

**Collapsed cards.** One line per row with a chevron that opens the rest in place (T03-04, T07-02). Good for long lists where people look for one row.

**Selection.** A checkbox inside the card at the top left; selected cards tinted. A long-press to select does not appear in the references.

**Sort and filter.** The table headers go; the toolbar becomes its own card at the top (T03-11: filter button and main action on one line, filter chips under, then search). Sort becomes a "Sort by" control (T03-03 "Sort by: Offer date"). Tabs with counts become a row of chips that scrolls sideways (T03-09 "All · Draft · Sent · Partial · Paid").

**Pagination.** Compact pager ("Showing 10 of 100", previous and next; T03-04) or a "Show more" button. No page-number strips.

**Two across.** On a tablet or a wide phone the same cards sit two or three across (T10-07, T08-05).

**When not to use cards.** Numeric grids read across a row and down a column (results over time, a fluid chart). Cards break that comparison; the references use a sticky first column and sideways scroll instead (T04-04).

## Not for us

Ideas in the references that break `DESIGN-medsync.md` (Tide):

- **Workflow states in red, amber and green** (Paid green, Unpaid red, Rejected red, Completed green; T01-02, T03-03, T23-04). For us these are neutral pills, with a check when done; green is a reading in range only, amber is caution with an icon and a word, red is a clinical emergency.
- **Rows tinted red with a red left edge** for a "rejected" record (T03-05). No left-edge bars; a tint is allowed only for selection.
- **Red Delete in the bulk bar** (T01-01). Delete is a neutral button that opens a `DangerDialog`.
- **Coloured header bands on cards** by priority (T17-02) and **cards in many hues** (T25-01, T17-16).
- **Gradient progress bars** and bars coloured by value (T14-19, T14-09).
- **Row detail in a side sheet** (T05-06). We use a centred `EditorDialog` or a page.
- **Status as a dot alone**, and online or verified badges on avatars that carry meaning without a word.
- **Actions only on hover.** They do not exist on touch.
- **Star ratings, dark neon dashboards, 3D organs, mascots, "AI summary" banners** (T10-02, T10-08, T10-15 footer).
- **Bounce or spring on expand.** Press 150 ms ease-out, cards rise and rows open at 250 ms, no decoration; reduced motion fades only.

## Recommendations for the kit

The kit's `Table` (`docs/tether-kit/components/Table.md`) already turns each row into its own card under 40rem, two across at 15rem, with a primary column, avatar or initials, row actions at the top right, a "Sort by" list and an "All" box. These add to it:

1. **Card slots from columns.** Let columns name their place on the card: `card: "title" | "subtitle" | "trailing" | "pair" | "meta" | "hidden"`. Title and trailing share the first line (the one figure at the right, tabular). Pairs default to at most four; the rest show in the row's dialog or page. This is the T03-09 card, and it avoids the T03-11 tall card.
2. **Leading slot with four kinds:** `avatar` (photo, else initials on the plum tint, as `DESIGN-medsync.md` gives avatars to plum), `icon` (in a tinted square), `code` (mono, e.g. queue ticket "A-112"), `date` (day and month block, 24-hour time under it). The same slot leads the desk row, so photo and no-photo rows line up.
3. **Two-line cells.** A column may give `secondary(row)`: a muted second line (email under name, "Female, 34 y" under patient, weekday under date). On the card, the primary column's secondary becomes the subtitle.
4. **Expandable rows** (`expand(row)`): a chevron opens a panel in place on the desk (key/value pairs, a small sub-table, recent activity; T12-03, T03-18), and the same panel opens inside the card on a phone. Opens at 250 ms, no bounce. Anything longer than that goes to a centred dialog or a page, never a side sheet.
5. **Grouping** (`groupBy`, one level, two at most): a heading row with the group's word and count on the desk (T13-16); on the phone the heading sits between the card groups as a small overline with the count. Groups fold.
6. **Inline meters and stage tracks.** A cell kind for a thin meter with its number and a spoken label ("14 of 20 seen"), and one for a stage track (steps as dots with the current step's word; T13-01). Both in ink and lagoon for the current step, never red, amber or green.
7. **Readings cell.** Two or three short readings stacked ("HR 112", "SpO2 89%"; T10-15), each with its unit locked. A reading out of range shows its word and the CSO-owned tone from the engine, not a colour set by the screen.
8. **Numeric grids stay tables.** A `cards={false}` mode with a sticky first column and the rest scrolling inside the card (T04-04), for results over time and charts read across. The rest of the kit's narrow behaviour (toolbar card, Sort by) still applies.
9. **Phone toolbar.** One card: search full width, then Filter (a centred dialog of chips, with the active filters as removable chips under the search), Sort by, and the main action; tabs with counts become a row of chips that scrolls sideways (T03-09). With cards selected, the bulk bar takes the toolbar card's place and stays at the top of the list while scrolling.
10. **Pager on a phone:** "21 to 40 of 134" with Previous and Next only; page numbers on the desk.
11. **Dates and IDs:** `19 OCT 2026` and 24-hour times in tables, IDs and codes in Geist Mono, as `DESIGN-medsync.md` sets out.

### Mapped to MedSync

| Use                           | Desk                                                                                                                                                           | Phone card                                                                                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Patient list (with photo)** | Avatar + name over "Female, 34 y"; MRN in mono; ward and bed; doctor; NEWS2 as a `StatusTag` from `lib/triage` (word + tone); menu.                            | Photo or initials, name, subtitle sex and age; trailing NEWS2 tag; pairs: ward/bed, doctor, admitted; meta: MRN. Grouped "Needs a look" / "Others" when sorted by state (T08-05). |
| **Queue (reception, triage)** | Ticket code in mono, name, waited (right-aligned, minutes), triage category (CSO scale), stage as a neutral tag, assigned room.                                | Leading `code` (ticket), title name, trailing waited time; pairs: stage, room; grouped by stage with counts.                                                                      |
| **Staff roster**              | Avatar + name over cadre; ward (plum is place, as a word); shift; on duty as a neutral tag; phone; menu.                                                       | Photo, name, cadre; trailing shift; pairs: ward, phone. No clinical colours.                                                                                                      |
| **Beds and ward tiles**       | `TileGrid` for the board; a `Table` of beds when people sort or select (bed code in mono, patient, state word, days in).                                       | Tiles two across (existing `TileGrid`); the floor plan stays the ward builder's board (T13-10 is the nearest reference).                                                          |
| **Lab results**               | One result per row: test, value + unit right-aligned, reference range, flag word with icon, time. Over-time grids use sticky first column.                     | Card per result (T11-06): test as title, value + unit trailing, flag word, range and time as pairs. Grids over time keep the table with sideways scroll, no cards.                |
| **Orders (medicines, tests)** | Order code in mono, item, stage track or stage tag (neutral, check when done), ordered by, time; amber with icon only for overdue or held; expand for history. | Leading `date` block or `code`, title item, subtitle route or test group; trailing stage tag; meta: order code; expand shows history (T03-18).                                    |

## Provenance

| ID     | Topic page                                               | Image                                                                   |
| ------ | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| T01-01 | /ideas/table-ui-design/938414534585/                     | https://i.pinimg.com/736x/1d/21/9c/1d219c202e3f06c0e09a7bd69790e456.jpg |
| T01-02 | /ideas/table-ui-design/938414534585/                     | https://i.pinimg.com/736x/d9/27/fe/d927fe8b5e2f6db84d182ac4a7df5ced.jpg |
| T03-02 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/08/d6/a4/08d6a4fa9268fff4195fc89b86181bcf.jpg |
| T03-03 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/96/cc/82/96cc82219242f8f9a512910a77628dfc.jpg |
| T03-04 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/bb/c8/f1/bbc8f1c4624ae90fa79124f027b78096.jpg |
| T03-05 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/6f/9a/f4/6f9af4011cb485c0c7367f9448ac80b9.jpg |
| T03-09 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/69/35/0e/69350e58251e315b4978ea9ac0087339.jpg |
| T03-10 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/da/78/fa/da78fa62b9787010d8a91dfab3400ad4.jpg |
| T03-11 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/d1/c5/bb/d1c5bb594981012b731b185ede1e34e1.jpg |
| T03-18 | /ideas/mobile-table-ui-design/957699707168/              | https://i.pinimg.com/736x/21/10/7c/21107c163fa29562e5d695a76c10d9bc.jpg |
| T04-04 | /ideas/tables-on-mobile-ui/950802748648/                 | https://i.pinimg.com/736x/1b/34/68/1b3468f84295884963f07099bcd924f1.jpg |
| T04-10 | /ideas/tables-on-mobile-ui/950802748648/                 | https://i.pinimg.com/736x/a4/58/d0/a458d08a06a7464a7bc8803c7d49a8eb.jpg |
| T04-12 | /ideas/tables-on-mobile-ui/950802748648/                 | https://i.pinimg.com/736x/8e/2c/05/8e2c055022d5508afc4a692bf64b8db8.jpg |
| T05-06 | /ideas/data-table-mobile-ui/912274428258/                | https://i.pinimg.com/736x/bc/11/da/bc11daaa89192d8d14c075d9d5bd8fd6.jpg |
| T07-02 | /ideas/card-table-ui/950227849560/                       | https://i.pinimg.com/736x/c8/dc/92/c8dc924681b7a35ae6b908cbbc1b8bfd.jpg |
| T07-05 | /ideas/card-table-ui/950227849560/                       | https://i.pinimg.com/736x/d2/2f/fb/d22ffbcd61f320bd45202426c10bc774.jpg |
| T08-05 | /ideas/user-list-ui-design/916146607961/                 | https://i.pinimg.com/736x/0b/7a/64/0b7a64fb47fc4388ed3bd68f3bcac106.jpg |
| T08-06 | /ideas/user-list-ui-design/916146607961/                 | https://i.pinimg.com/736x/e9/9b/bc/e99bbcc10c403b43723fd0c092bb011b.jpg |
| T08-11 | /ideas/user-list-ui-design/916146607961/                 | https://i.pinimg.com/736x/c8/22/b6/c822b6a0d8ac4956cf9c7ba90212e94f.jpg |
| T08-18 | /ideas/user-list-ui-design/916146607961/                 | https://i.pinimg.com/736x/f8/53/06/f853068999d21564dbbd137f8ee1180b.jpg |
| T10-02 | /ideas/healthcare-data-dashboard-interface/961408071686/ | https://i.pinimg.com/736x/5a/81/4e/5a814e3e05815b97ebaa393e618fedf2.jpg |
| T10-07 | /ideas/healthcare-data-dashboard-interface/961408071686/ | https://i.pinimg.com/736x/b8/46/53/b84653aa8be56c0fb22ce5fae70b5274.jpg |
| T10-15 | /ideas/healthcare-data-dashboard-interface/961408071686/ | https://i.pinimg.com/736x/95/16/dd/9516dd2d3724bff877b990393c7107ad.jpg |
| T11-06 | /ideas/medical-data-tables-aesthetic/916349540066/       | https://i.pinimg.com/736x/c4/24/47/c42447047f8e7072ac724ba89c46b391.jpg |
| T12-03 | /ideas/expandable-table-ui-design/915883575262/          | https://i.pinimg.com/736x/b3/0f/8c/b30f8cbac62edf7960b4fb08b19f579f.jpg |
| T13-01 | /ideas/table-grouping-ui/939739237313/                   | https://i.pinimg.com/736x/a8/a1/99/a8a19981f91cb9d185ccda3e3ee86e5e.jpg |
| T13-06 | /ideas/table-grouping-ui/939739237313/                   | https://i.pinimg.com/736x/15/e5/ae/15e5ae7054893b9fa671c21be7e5efa2.jpg |
| T13-10 | /ideas/table-grouping-ui/939739237313/                   | https://i.pinimg.com/736x/b6/ce/a5/b6cea578edc7db38ac2d1fc27975575a.jpg |
| T13-12 | /ideas/table-grouping-ui/939739237313/                   | https://i.pinimg.com/736x/7e/3e/70/7e3e70b3cf3ce955b354c178a7108af4.jpg |
| T13-15 | /ideas/table-grouping-ui/939739237313/                   | https://i.pinimg.com/736x/54/96/85/54968539a8bbbd0bed0e6e840ae53129.jpg |
| T13-16 | /ideas/table-grouping-ui/939739237313/                   | https://i.pinimg.com/736x/c5/26/85/c526851378c226d82b3a8f40305f57b3.jpg |
| T14-16 | /ideas/table-with-progress-markers-ui/904144447816/      | https://i.pinimg.com/736x/b3/94/30/b394302aba16ac9b47284e884250aa8a.jpg |
| T17-07 | /ideas/mobile-card-list-ui/942265854265/                 | https://i.pinimg.com/736x/d6/c2/e4/d6c2e416f4f5b6f59fad89f6c7f138fe.jpg |
| T19-05 | /ideas/patient-app-design/912689195765/                  | https://i.pinimg.com/736x/71/bb/ad/71bbad33e6a71401ef017a89df42a46a.jpg |
| T23-04 | /ideas/mobile-data-table-design/904713572375/            | https://i.pinimg.com/736x/5d/46/8b/5d468b286106ef9d4d15466e792fd113.jpg |
| T25-13 | /ideas/stacked-list-ui/907550546607/                     | https://i.pinimg.com/736x/98/66/e4/9866e44f7d7e221fc87f4fffb5f20bc4.jpg |

Topic pages are under `https://www.pinterest.com`. Pins on these pages carry no public link to their pin page when signed out, so the image address is the reference. Other IDs named above (T10-08, T14-09, T14-19, T17-02, T17-16, T25-01) are from the same topic pages and appear only as examples of what not to do.
