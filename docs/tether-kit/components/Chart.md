# Monitoring charts

Set 9 · Tier 4. Source `components/tether-kit/chart.tsx`. The kit's own SVG, over the monitoring-chart payload (`lib/emr/charts/payload.ts`, built by `buildMonitoringPayload`, ADR 0189) and the plan's rule for these charts ([docs/emr/clerking-v2/plan/MONITORING-CHARTS.md](../../emr/clerking-v2/plan/MONITORING-CHARTS.md), draft for the CSO).

The kit draws and judges nothing. Every band, reference line, cell word and value comes from the payload; every other word (titles, legend, the accessible sentence) comes from the caller. The demos run on the product's own fixture (`app/styleguide/monitoring/_lib/fixture.ts`): a fictional night on the ward, no doses.

## Parts

| Part          | What it is                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MonitorCard` | One chart the plan opened: its name, its frequency (or Closed) as a plain tag, "Opened by" and the rule with the time, the latest reading in words so a folded card still tells, and a Show chart / Hide chart button over the body. A view only: the nurse records entries elsewhere.                                                                                                                                          |
| `ChartFigure` | A graph's frame: the title and its latest value, the graph, the legend in words, a note. With `table` and `views` it switches the graph to the table it draws, the source of truth.                                                                                                                                                                                                                                             |
| `ChartLegend` | The legend: each item a mark the graph draws (clerking dot, nursing dot, value line, reference line, in, out, gap ring, core square, peripheral circle, band, emergency band) and its words.                                                                                                                                                                                                                                    |
| `ChartEmpty`  | A graph with nothing to draw: its words ("No entries yet. The first nursing entry starts the graph."), never a flat line at zero.                                                                                                                                                                                                                                                                                               |
| `TimeChart`   | A value over clock time: the accent line through the points, the clerking value an ink dot, nursing entries accent dots, a core temperature a square. Behind it, labelled bands (NEWS2's response bands via `news2Bands`, the 7-and-above emergency band the one red); across it, amber reference lines with their labels. Below it, optionally, a strip per vital sign and a row of letters (consciousness) on the same clock. |
| `FluidChart`  | In and out by hour: in (IV and oral) as accent bars above zero, out (urine and other) as grey bars below, the running balance across both, broken at an hour with no entry and marked there with a hollow ring. The hour under way is blank, without a ring.                                                                                                                                                                    |
| `UrineChart`  | Urine per hour against the dashed amber line at 0.5 mL/kg/h × the vitals weight, labelled "KDIGO oliguria threshold, to verify". Hours below it are drawn like any other: nothing is flagged. No weight, no line. An hour not measured says NM, never an empty bar.                                                                                                                                                             |
| `FluidTable`  | The hourly table: IV in per fluid with its plan in the head, oral in, urine out or "Not measured", other out, the running balance; a dash read as not recorded; the gap ring in an hour with no entry; the 24-hour summary in the foot.                                                                                                                                                                                         |
| `MarGrid`     | The medicine administration record: a row per prescription, a column per six hours of the clock, each cell its time and a cool tag with the payload's words (Due, Given 23:55, Omitted (reason), Awaiting co-sign; a fluid reads Running). Under 40rem of room each row lists its times.                                                                                                                                        |

`news2Bands` turns NEWS2's whole-score bands into drawn edges (1–4 covers 0.5 to 4.5). `mlText` and `signedMlText` write volumes with a true minus sign.

## Composition

The visit's charts are a list of `MonitorCard`s, one per chart the plan opened, the first open. Observations and NEWS2 is one `ChartFigure` over a `TimeChart` with the bands, strips and consciousness letters, so one guide reads a whole set; temperature and glucose are a `TimeChart` each with their reference line. Fluid balance is the plan line (fluid, purpose, rate, drops a minute) and the weight, then `FluidTable`, then `FluidChart` and `UrineChart` in their figures. The MAR is `MarGrid`.

## Reading a graph

Point at a graph, or focus it and use the arrow keys (Home, End, Escape clears): a dashed guide marks that time and a card beside it gives every value there, with its unit and where it came from; a polite live region says the same. On the fluid graphs the hour is shaded and the card gives in, out and the balance, or "No entry this hour".

## Size

The graphs measure the width they are given and draw at it, so text keeps its size and nothing shrinks to fit. From 560px band and line labels sit in a gutter on the right; below it the gutter folds, the emergency band and the reference lines keep their labels inside the plot, and the legend names every band.

## Colour

From the plan's rule (§4): the value line and nursing dots in the accent, "out" in greys, reference lines amber with their label (a reference for the reader, never a flag), and the red tint only for the NEWS2 emergency-response band, always with its label. The MAR's states are workflow and wear cool tags. No colour is the only sign: every band, line and mark is named in the legend.

## Motion

None. Values appear; nothing animates in. Only `MonitorCard`'s chevron turns (150ms, off under reduced motion).
