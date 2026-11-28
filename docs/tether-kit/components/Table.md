# Table and Pager

Rows to scan, sort and act on together; desks first. `caption` names the table for screen readers. A column with `sortable` or `sortValue` gets a header button that cycles ascending, descending and unsorted, with an arrow and `aria-sort`. With `selectable`, each row has a box named for it (`rowLabel`: "Select ticket A-112") and the header a box for all, which shows a dash when some are chosen; a selected row is tinted and ticked. When rows are selected, a bulk bar (`bulk(ids, clear)`) takes the toolbar's place at the same height and on one row, so selecting never moves the table; the count is spoken. Numbers in columns are right-aligned and tabular; a stage is a `Tag` in words. On a phone the table scrolls sideways inside its card: the table is one grid track of `minmax(0, 120rem)`, sized by its column, never by its rows.

`Pager` sits under it: "Showing 21 to 40 of 134", Previous and Next, and "Page 2 of 7", in a nav named "Pages".
