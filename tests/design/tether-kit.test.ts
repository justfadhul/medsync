import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ComponentProps } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  Accordion,
  ageFromDob,
  AllergyList,
  ApprovalItem,
  AuditTrail,
  Breadcrumb,
  Button,
  Calendar,
  Card,
  ChartReadout,
  CheckList,
  ChoiceCards,
  Combobox,
  Composer,
  CopyLine,
  Count,
  CountStepper,
  DataTable,
  diffWords,
  Disclosure,
  Divider,
  FlagTiles,
  FloatCard,
  FluidBalance,
  groupPhone,
  IconButton,
  LineChart,
  ListRow,
  MedicineLine,
  monthGrid,
  nextRange,
  NodeCanvas,
  nodeToward,
  NumberInput,
  ObsGrid,
  PatientActions,
  PatientBar,
  PeopleStack,
  ProgressRing,
  RadioGroup,
  Receipt,
  RecordPager,
  ReportTile,
  ResultPanel,
  RoundStrip,
  ScheduleGrid,
  ScoreChip,
  SearchField,
  Segments,
  Select,
  SheetTable,
  SignaturePad,
  Skeleton,
  Slider,
  snapToStep,
  SpanChart,
  spanLanes,
  spokenCode,
  Stat,
  StatusTabs,
  StatusTag,
  Switch,
  Tag,
  Textarea,
  Ticket,
  ToastRegion,
  TokenInput,
  TreeNav,
  ViewToggle,
  VitalRows,
  VoiceInput,
} from "@/components/tether-kit";

/** The Tether Kit (staff) rules that a machine can hold: docs/tether-kit/RULEBOOK.md, the ones marked "tested". */
const DIR = join(process.cwd(), "components/tether-kit");
const files = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f));
const src = Object.fromEntries(files.map((f) => [f, readFileSync(join(DIR, f), "utf8")]));
const css = readFileSync(join(DIR, "kit.css"), "utf8");
const offenders = (re: RegExp, skip: string[] = []) =>
  files
    .filter((f) => !skip.includes(f))
    .flatMap((f) => (src[f]!.match(re) ?? []).map((m) => `${f}: ${m}`));

describe("Tether Kit rules", () => {
  it("C1: only health.ts names a health or triage colour", () => {
    expect(
      offenders(/tk-(ok|caution|critical|emergency|on-emergency|info|triage)[a-z0-9-]*/g, [
        "health.ts",
      ]),
    ).toEqual([]);
  });
  it("C8: no hex colour in a part", () => {
    expect(offenders(/#[0-9a-fA-F]{3,8}\b/g)).toEqual([]);
  });
  it("Y1: only the seven type steps", () => {
    expect(offenders(/\btext-\[[^\]]*\]|\btext-(xs|sm|base|lg|xl|[2-9]xl)\b/g)).toEqual([]);
    for (const step of ["micro", "cap", "ui", "body", "title", "head", "fig"])
      expect(css).toContain(`--text-${step}:`);
  });
  it("E2: only the four corners and the pill", () => {
    expect(offenders(/\brounded-(?!mark\b|ctl\b|card\b|panel\b|full\b)[a-z0-9[\]-]+/g)).toEqual([]);
  });
  it("X5: text wraps; only a tag holds one line, through ONE_LINE", () => {
    expect(offenders(/whitespace-nowrap|truncate|line-clamp/g)).toEqual([]);
    expect(offenders(/text-nowrap/g, ["core.ts"])).toEqual([]);
  });
  it("C8: every token has a light and two dark definitions", () => {
    const screen = css.split("@media print")[0]!;
    const names = [...new Set([...screen.matchAll(/--tk-([a-z0-9-]+):/g)].map((m) => m[1]!))];
    for (const n of names)
      expect([...screen.matchAll(new RegExp(`--tk-${n}:`, "g"))].length, n).toBe(3);
  });
});

/* WCAG relative luminance over the light theme's solid colours. */
const light = Object.fromEntries(
  [...css.slice(0, css.indexOf("@media")).matchAll(/--tk-([a-z0-9-]+):\s*(#[0-9a-f]{6})/g)].map(
    (m) => [m[1]!, m[2]!],
  ),
);
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(light[a]!), lum(light[b]!)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe("C9: contrast in the light theme", () => {
  it("ink is at least 7:1; secondary and tertiary ink at least 4.5:1, on the surface and the sunk tint", () => {
    expect(ratio("ink", "surface")).toBeGreaterThanOrEqual(7);
    for (const ink of ["ink-2", "ink-3", "accent"])
      for (const bg of ["surface", "sunk", "bg"])
        expect(ratio(ink, bg), `${ink} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(ratio("on-act", "act")).toBeGreaterThanOrEqual(7);
    expect(ratio("on-brand", "brand"), "C5 filled button").toBeGreaterThanOrEqual(7);
  });
  it("every tinted tag reads at 4.5:1", () => {
    for (const t of [
      "ok",
      "caution",
      "critical",
      "info",
      "violet",
      "sky",
      "plum",
      "cyan",
      "slate",
      "triage-1",
      "triage-2",
      "triage-3",
      "triage-4",
      "triage-5",
    ])
      expect(ratio(`${t}-text`, `${t}-tint`), t).toBeGreaterThanOrEqual(4.5);
    expect(ratio("accent", "accent-tint")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("on-emergency", "emergency")).toBeGreaterThanOrEqual(4.5);
  });
});

const html = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);

describe("what the parts promise", () => {
  it("C2: a status tag always has an icon and its word", () => {
    const out = html(
      createElement(StatusTag, { tone: "critical" } as ComponentProps<typeof StatusTag>, "Urgent"),
    );
    expect(out).toContain("<svg");
    expect(out).toContain("Urgent");
  });
  it("C3: a score chip with no tone is plain, and a missing score is not a number", () => {
    expect(html(createElement(ScoreChip, { value: 5, label: "NEWS2" }))).not.toMatch(
      /caution|critical/,
    );
    expect(html(createElement(ScoreChip, { value: null, label: "NEWS2" }))).toContain(
      "NEWS2 not scored",
    );
  });
  it("T1: a tag takes a state and each state has its own look", () => {
    const looks = (["todo", "doing", "live", "done"] as const).map(
      (s) =>
        /class="([^"]+)"/.exec(
          html(createElement(Tag, { state: s } as ComponentProps<typeof Tag>, "x")),
        )![1],
    );
    expect(new Set(looks).size).toBe(4);
  });
  it("S4: a disabled button stays focusable and says why", () => {
    const out = html(createElement(Button, { disabledReason: "Sign the note first" }, "Discharge"));
    expect(out).toContain('aria-disabled="true"');
    expect(out).not.toContain(" disabled");
    expect(out).toContain("Sign the note first");
  });
  it("N1: a gap in the observations is named, never a zero", () => {
    const out = html(
      createElement(ObsGrid, {
        label: "Sign",
        times: ["06:00", "07:00"],
        rows: [{ key: "p", label: "Pulse", values: [92, null] }],
        gap: "No entry",
      }),
    );
    expect(out).toContain('aria-label="No entry"');
    expect(out).not.toMatch(/>0</);
  });
  it("N1, K1: the patient bar always shows allergies and weight, with their missing words", () => {
    const out = html(
      createElement(PatientBar, {
        name: "Sample Patient",
        who: "40 y",
        allergies: { state: "not_recorded", words: "Not recorded" },
        weight: null,
      }),
    );
    for (const w of ["Allergies", "Not recorded", "Weight", "Not weighed"])
      expect(out).toContain(w);
  });
  it("K2: vital rows show the engine's points and name a missing value", () => {
    const out = html(
      createElement(VitalRows, {
        pointsLabel: (n: number) => `${n} points`,
        vitals: [
          { key: "t", label: "Temperature", value: "32.5", unit: "°C", points: 3 },
          { key: "c", label: "Consciousness", value: null, points: 0 },
        ],
      }),
    );
    expect(out).toContain("3 points");
    expect(out).toContain("Not recorded");
    expect(out).not.toContain("0 points");
  });
  it("X2: the table is a table with scoped headers, and also a list for narrow screens", () => {
    const out = html(
      createElement(DataTable<{ id: string }>, {
        label: "Line",
        rows: [{ id: "a" }],
        rowKey: (r) => r.id,
        columns: [{ key: "id", head: "Id", cell: (r) => r.id }],
      }),
    );
    expect(out).toContain('<th scope="col"');
    expect(out).toContain("<ul");
  });
  it("K4: a medicine with no dose says so and never shows a number in its place", () => {
    const out = html(
      createElement(MedicineLine, { medicine: { key: "1", name: "Ceftriaxone", dose: null } }),
    );
    expect(out).toContain("Dose not recorded");
  });
  it("K1: allergies not recorded is a caution tag, and none known is plain words", () => {
    const tag = html(
      createElement(AllergyList, { allergies: { state: "not_recorded", words: "Not recorded" } }),
    );
    const none = html(
      createElement(AllergyList, { allergies: { state: "none_known", words: "None known" } }),
    );
    expect(tag).toContain("<svg");
    expect(none).not.toContain("<svg");
  });
  it("K1: an hour with no fluid entry is not counted as zero", () => {
    const words = {
      hour: "Hour",
      in: "In",
      out: "Out",
      balance: "Bal",
      total: "Total",
      none: "No entry",
    };
    const out = html(
      createElement(FluidBalance, {
        words,
        hours: [
          { hour: "06:00", inMl: 100, outMl: null },
          { hour: "07:00", inMl: null, outMl: null },
        ],
      }),
    );
    expect(out).toContain(">No entry<");
    expect(out).toContain("+100");
  });
  it("ageFromDob needs a real past date, diffWords marks each change, groupPhone groups in threes", () => {
    const today = new Date(2026, 11, 8);
    const dob = { day: "9", month: "12", year: "1990", estimated: false };
    expect(ageFromDob(dob, today)).toBe(35);
    expect(ageFromDob({ ...dob, day: "31", month: "2" }, today)).toBeNull();
    expect(ageFromDob({ ...dob, year: "2030" }, today)).toBeNull();
    expect(diffWords("a b c", "a x c").map((d) => d.kind)).toEqual([
      "same",
      "removed",
      "added",
      "same",
    ]);
    expect(groupPhone("0772123456789")).toBe("077 212 345");
  });
  it("M3, M4, M5: every moving part stands still for reduced motion", () => {
    expect(src["core.ts"]).toMatch(/UNFOLD =[^;]*motion-reduce:transition-none/);
    expect(src["core.ts"]).toMatch(/ARRIVE =[^;]*motion-reduce:animate-none/);
    expect(src["dense.tsx"]).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("@keyframes tk-in");
  });
  it("M5: a check list reads to do first and done last, and each tick is a named checkbox", () => {
    const out = html(
      createElement(CheckList, {
        label: "Tasks",
        onToggle: () => {},
        items: [
          { id: "a", title: "First", done: true },
          { id: "b", title: "Second", done: false },
        ],
      }),
    );
    expect(out.indexOf("Second")).toBeLessThan(out.indexOf("First"));
    expect(out).toContain('role="checkbox"');
    expect(out).toContain('aria-checked="true"');
  });
  it("a progress ring says its fraction in words, and a schedule slot is a button with its time and state", () => {
    expect(
      html(createElement(ProgressRing, { done: 1, total: 4, label: "Visit steps done" })),
    ).toContain("Visit steps done");
    const out = html(
      createElement(ScheduleGrid, {
        label: "Today",
        from: 8,
        to: 12,
        rows: [{ id: "r", name: "Dr Sample" }],
        slots: [{ id: "s", row: "r", start: 540, end: 570, title: "Sample visit", look: "booked" }],
        looks: {
          booked: "Booked",
          now: "In the room",
          done: "Seen",
          missed: "Did not attend",
          risk: "Running late",
        },
        onSlot: () => {},
        words: { who: "Clinician", gap: (m: number) => `${m}m` },
      }),
    );
    expect(out).toContain("Sample visit · 9:00 to 9:30 · Booked");
    expect(out).toContain("Did not attend");
  });
});

/** The library edition (docs/tether-kit/CATALOGUE.md): the general parts and the upgrades to the existing ones. */
describe("the library edition", () => {
  it("S4: an icon button, a switch and a list row that are off stay focusable and say why", () => {
    const btn = html(
      createElement(IconButton, { label: "Refresh", disabledReason: "You are offline" }, "x"),
    );
    expect(btn).toContain('aria-disabled="true"');
    expect(btn).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(btn).toContain('aria-label="Refresh. You are offline"');
    const sw = html(
      createElement(Switch, {
        label: "Locked",
        checked: false,
        onChange: () => {},
        disabledReason: "Set by your hospital",
      }),
    );
    expect(sw).toContain('aria-disabled="true"');
    expect(sw).toContain("Set by your hospital");
    const row = html(
      createElement(ListRow, { title: "Report", onGo: () => {}, disabledReason: "Being prepared" }),
    );
    expect(row).toContain('aria-disabled="true"');
    expect(row).toContain("Being prepared");
  });
  it("X1: a radio group and a tree have one tab stop; the arrow keys do the rest", () => {
    const seg = html(
      createElement(Segments, {
        label: "Range",
        value: "week",
        onChange: () => {},
        options: [
          { value: "day", label: "Day" },
          { value: "week", label: "Week" },
        ],
      }),
    );
    expect(seg.match(/tabindex="0"/g)).toHaveLength(1);
    const tree = html(
      createElement(TreeNav, {
        label: "Places",
        current: "w1",
        onGo: () => {},
        defaultExpanded: ["a"],
        nodes: [{ id: "a", label: "Block", children: [{ id: "w1", label: "Ward", count: 128 }] }],
      }),
    );
    expect(tree).toContain('role="tree"');
    expect(tree.match(/tabindex="0"/g)).toHaveLength(1);
    expect(tree).toContain('aria-level="2"');
    expect(tree).toContain('aria-current="page"');
    expect(tree).toContain('aria-expanded="true"');
    // T4: a capped count shows 99+ and still reads the real number.
    expect(tree).toContain("99+");
    expect(tree).toContain('<span class="sr-only">128</span>');
    expect(src["core.ts"]).toContain("export function roveKeys");
  });
  it("a month starts on Monday, names every day, and a day that cannot be chosen says why", () => {
    const dec = monthGrid(2026, 11);
    expect(dec[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(dec.every((w) => w.length === 7)).toBe(true);
    expect(dec.flat().filter(Boolean)).toHaveLength(31);
    expect(monthGrid(2027, 1).flat().filter(Boolean)).toHaveLength(28);
    const out = html(
      createElement(Calendar, {
        label: "Day",
        value: "2026-12-11",
        onChange: () => {},
        today: "2026-12-09",
        min: "2026-12-03",
        unavailable: (iso: string) => (iso === "2026-12-25" ? "Closed" : undefined),
      }),
    );
    expect(out).toContain('role="grid"');
    expect(out).toContain("December 2026");
    expect(out).toContain('aria-label="Friday 11 December 2026"');
    expect(out).toContain('aria-current="date"');
    expect(out).toContain("Wednesday 9 December 2026 (today)");
    expect(out).toContain("Friday 25 December 2026 . Closed");
    expect(out).toContain("Outside the dates allowed");
    expect(out.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(out.match(/tabindex="0"/g)).toHaveLength(1);
  });
  it("an accordion names what each title opens, and a breadcrumb's last crumb is the page, not a link", () => {
    const acc = html(
      createElement(Accordion, {
        label: "Settings",
        defaultOpen: ["a"],
        items: [
          { id: "a", title: "First", body: "Body A" },
          { id: "b", title: "Second", body: "Body B", disabledReason: "Do the first" },
        ],
      }),
    );
    expect(acc).toContain('aria-expanded="true"');
    expect(acc).toContain('aria-expanded="false"');
    expect(acc).toContain("Body A");
    expect(acc).not.toContain("Body B");
    expect(acc).toContain("Do the first");
    expect(acc).toContain('role="region"');
    const crumbs = html(
      createElement(Breadcrumb, {
        items: [{ label: "Hospital", href: "/h" }, { label: "Wards", onGo: () => {} }, "Ward 1"],
      }),
    );
    expect(crumbs).toContain('<a href="/h"');
    expect(crumbs).toMatch(/aria-current="page"[^>]*>(<svg.*?<\/svg>)?<span[^>]*>Ward 1/);
    expect(html(createElement(Breadcrumb, { items: ["A", "B"] }))).not.toMatch(/<a |<button/);
  });
  it("S5, N1: a composer never sends nothing, a pager says why it stops, and loading has a shape and a name", () => {
    const empty = html(
      createElement(Composer, {
        label: "Message",
        value: " ",
        onChange: () => {},
        onSend: () => {},
      }),
    );
    expect(empty).toContain('aria-disabled="true"');
    expect(empty).toContain("Write something to send");
    const busy = html(
      createElement(Composer, {
        label: "Message",
        value: "Hello",
        onChange: () => {},
        onSend: () => {},
        busy: true,
        status: "Sending",
      }),
    );
    expect(busy).toContain('aria-busy="true"');
    expect(busy).toContain('role="status"');
    const pager = html(
      createElement(RecordPager, {
        index: 1,
        total: 3,
        onGo: () => {},
        words: {
          prev: "Previous",
          next: "Next",
          of: (i: number, t: number) => `${i} of ${t}`,
          first: "This is the first",
          last: "This is the last",
        },
      }),
    );
    expect(pager).toContain("1 of 3");
    expect(pager).toContain('aria-label="Previous. This is the first"');
    expect(pager.match(/aria-disabled="true"/g)).toHaveLength(1);
    const table = html(
      createElement(DataTable<{ id: string }>, {
        label: "Queue",
        loading: "Loading the queue",
        rows: [],
        rowKey: (r) => r.id,
        columns: [{ key: "id", head: "Name", cell: (r) => r.id }],
      }),
    );
    expect(table).toContain('role="status"');
    expect(table).toContain('aria-label="Loading the queue"');
    expect(html(createElement(Skeleton, { shape: "card" }))).toContain(
      "motion-reduce:animate-none",
    );
  });
  it("E4, T4: a divider is a hairline with a name, and a count can say what it counts", () => {
    const d = html(createElement(Divider, { label: "Earlier today" }));
    expect(d).toContain('role="separator"');
    expect(d).toContain("Earlier today");
    expect(src["layout.tsx"]).not.toMatch(/border-l-|gradient/);
    expect(src["library.tsx"]).not.toMatch(/border-l-|gradient|translate|scale-/);
    expect(
      html(createElement(Count, { label: "waiting" } as ComponentProps<typeof Count>, 7)),
    ).toContain("waiting");
  });
});

/** The second set: the parts first listed as proposed, and the upgrades listed as "seen but not done". */
describe("the library edition, second set", () => {
  it("C6, N7: a span chart names every bar with its days and kind, lanes overlapping spans, and has a legend", () => {
    const spans = [
      { id: "1", row: "a", start: "2026-12-08", end: "2026-12-11", title: "Days", kind: "day" },
      { id: "2", row: "a", start: "2026-12-10", end: "2026-12-12", title: "Course" },
      { id: "3", row: "a", start: "2026-12-12", end: "2026-12-13", title: "Later" },
      { id: "4", row: "b", start: "2026-12-01", end: "2026-12-08", title: "Leave" },
    ];
    expect(spanLanes(spans)).toEqual({ "1": 0, "2": 1, "3": 0, "4": 0 });
    const out = html(
      createElement(SpanChart, {
        label: "Fortnight",
        from: "2026-12-07",
        days: 14,
        today: "2026-12-09",
        rows: [
          { id: "a", name: "Person A" },
          { id: "b", name: "Person B" },
          { id: "c", name: "Person C" },
        ],
        spans,
        kinds: { day: { label: "Day shifts", hue: "sky" } },
        onSpan: () => {},
      }),
    );
    expect(out).toContain('aria-label="Days · 8 Dec 2026 to 11 Dec 2026 · Day shifts"');
    expect(out).toContain("Leave · 1 Dec 2026 to 8 Dec 2026 · continues beyond the days shown");
    expect(out).toContain("Nothing in these days");
    expect(out).toContain("Wednesday 9 Dec 2026 (today)");
    expect(out).toMatch(/<li[^>]*><span[^>]*><\/span>Day shifts<\/li>/);
  });
  it("a date range takes its first day, then its last, earliest first; a typed slider value snaps to its step", () => {
    const none = { from: "", to: "" };
    expect(nextRange(none, "2026-12-10")).toEqual({ from: "2026-12-10", to: "" });
    expect(nextRange({ from: "2026-12-10", to: "" }, "2026-12-07")).toEqual({
      from: "2026-12-07",
      to: "2026-12-10",
    });
    expect(nextRange({ from: "2026-12-07", to: "2026-12-10" }, "2026-12-20")).toEqual({
      from: "2026-12-20",
      to: "",
    });
    expect(snapToStep("23", 0, 100, 5)).toBe(25);
    expect(snapToStep("900", 7, 31, 1)).toBe(31);
    expect(snapToStep("abc", 0, 10, 1)).toBeNull();
    expect(snapToStep(" ", 0, 10, 1)).toBeNull();
    const out = html(
      createElement(Slider, {
        label: "Days shown",
        value: 14,
        onChange: () => {},
        min: 7,
        max: 31,
        unit: "days",
        disabledReason: "Set by your hospital",
      }),
    );
    expect(out).toContain('type="range"');
    expect(out).toContain('aria-valuetext="14 days"');
    expect(out).toContain('aria-label="Days shown. Type the value"');
    expect(out).toContain("Set by your hospital");
    expect(out).not.toMatch(/\sdisabled(=|\s|>)/);
  });
  it("S1, S4: choice cards are one radio group with one tab stop, or tick boxes, and an option that is off says why", () => {
    const options = [
      { value: "a", title: "A" },
      { value: "b", title: "B", disabledReason: "No clinic today" },
    ];
    const one = html(
      createElement(ChoiceCards, { label: "Kind", value: ["a"], onChange: () => {}, options }),
    );
    expect(one).toContain('role="radiogroup"');
    expect(one.match(/tabindex="0"/g)).toHaveLength(1);
    expect(one).toContain('aria-checked="true"');
    expect(one).toContain("No clinic today");
    const many = html(
      createElement(ChoiceCards, {
        label: "Kind",
        value: [],
        onChange: () => {},
        options,
        multiple: true,
      }),
    );
    expect(many.match(/role="checkbox"/g)).toHaveLength(2);
  });
  it("X4: a node map is also a list in words, and the arrow keys find the nearest node that way", () => {
    const nodes = [
      { id: "a", label: "Desk", x: 0, y: 0 },
      { id: "b", label: "Triage", x: 200, y: 0 },
      { id: "c", label: "Lab", x: 200, y: 120 },
    ];
    expect(nodeToward(nodes, "a", "ArrowRight")).toBe("b");
    expect(nodeToward(nodes, "b", "ArrowDown")).toBe("c");
    expect(nodeToward(nodes, "a", "ArrowLeft")).toBeNull();
    expect(nodeToward(nodes, "a", "Enter")).toBeNull();
    const out = html(
      createElement(NodeCanvas, {
        label: "Map",
        nodes,
        edges: [
          { from: "a", to: "b" },
          { from: "b", to: "c" },
        ],
        selected: "a",
        onSelect: () => {},
      }),
    );
    expect(out).toContain('aria-label="Desk, leads to Triage"');
    expect(out).toContain("<li>Lab, no links out</li>");
    expect(out.match(/tabindex="0"/g)).toHaveLength(1);
    expect(out).toContain('aria-pressed="true"');
  });
  it("voice input says plainly when it cannot listen, and a signature pad says when it is unsigned", () => {
    const voice = (state: "idle" | "listening" | "unsupported" | "denied") =>
      html(createElement(VoiceInput, { onText: () => {}, state }));
    expect(voice("idle")).toContain("Speak");
    expect(voice("listening")).toContain('aria-pressed="true"');
    expect(voice("listening")).toContain("Stop listening");
    expect(voice("unsupported")).toContain('aria-disabled="true"');
    expect(voice("unsupported")).toContain("This browser cannot turn speech into words");
    expect(voice("denied")).toContain("The microphone is blocked");
    expect(src["advanced.tsx"]).not.toMatch(/onSend|submit\(/);
    const pad = html(
      createElement(SignaturePad, { label: "Signature", value: null, onChange: () => {} }),
    );
    expect(pad).toContain("Not signed");
    expect(pad).toContain('data-tk-signed="no"');
    expect(pad).toContain("Nothing to clear");
    expect(pad).toContain("<canvas");
    const typed = html(
      createElement(SignaturePad, {
        label: "Signature",
        value: { kind: "typed", name: "Sample Person" },
        onChange: () => {},
      }),
    );
    expect(typed).toContain("Signed by typing a name");
    expect(typed).toContain('value="Sample Person"');
    expect(src["advanced.tsx"]).not.toMatch(/legally|binding/i);
  });
  it("X4: a chart read-out is a slider for the keyboard, and a toast's action is a button", () => {
    const out = html(
      createElement(ChartReadout, {
        label: "Read the values",
        points: [
          { x: 0, y: 0.5, at: "08:00", text: "4 visits" },
          { x: 1, y: null, at: "09:00", text: "No entry" },
        ],
      }),
    );
    expect(out).toContain('role="slider"');
    expect(out).toContain('tabindex="0"');
    expect(out).toContain('aria-valuemax="2"');
    const chart = html(
      createElement(LineChart, {
        label: "Visits",
        unit: "visits",
        points: [{ at: "08:00", value: 4 }],
        readout: { label: "Read the visits", gap: "No entry" },
      }),
    );
    expect(chart).toContain('aria-label="Read the visits"');
    expect(html(createElement(LineChart, { label: "Visits", points: [] }))).not.toContain("slider");
    const toast = html(
      createElement(ToastRegion, {
        inline: true,
        onDismiss: () => {},
        items: [{ id: 1, text: "Moved", action: { label: "Undo", onAct: () => {} } }],
      }),
    );
    expect(toast).toMatch(/<button[^>]*>Undo<\/button>/);
  });
  it("S4: older fields that are off stay focusable and say why; a stepper says why it stops", () => {
    const sel = html(createElement(Select, { disabledReason: "Set at registration" }));
    const txt = html(createElement(Textarea, { disabledReason: "The record is closed" }));
    const num = html(
      createElement(NumberInput, {
        label: "Count",
        unit: "items",
        value: "5",
        onChange: () => {},
        disabledReason: "Stock is being counted",
      }),
    );
    for (const [out, why] of [
      [sel, "Set at registration"],
      [txt, "The record is closed"],
      [num, "Stock is being counted"],
    ] as const) {
      expect(out).toContain('aria-disabled="true"');
      expect(out).toContain(why);
      expect(out).not.toMatch(/\sdisabled(=|\s|>)/);
    }
    expect(num).toContain('aria-label="Less Count"');
    const step = html(
      createElement(CountStepper, { label: "People", value: 0, onChange: () => {} }),
    );
    expect(step).toContain('aria-label="Fewer. This is the least"');
    expect(step.match(/aria-disabled="true"/g)).toHaveLength(1);
    const radio = html(
      createElement(RadioGroup, {
        label: "Options",
        value: "a",
        onChange: () => {},
        options: [
          { value: "a", label: "A" },
          { value: "b", label: "B", disabledReason: "Not open today" },
        ],
      }),
    );
    expect(radio).toContain("Not open today");
    expect(radio.match(/aria-disabled="true"/g)).toHaveLength(1);
  });
  it("loading has a name on a card and a stat, and a fold is a button that says whether it is open", () => {
    const card = html(createElement(Card, { loading: "Loading the card" }));
    expect(card).toContain('aria-busy="true"');
    expect(card).toContain('aria-label="Loading the card"');
    const stat = html(
      createElement(Stat, { label: "Waiting", value: "", loading: "Loading the figure" }),
    );
    expect(stat).toContain("Waiting");
    expect(stat).toContain('aria-label="Loading the figure"');
    const fold = html(
      createElement(Disclosure, { title: "More" } as ComponentProps<typeof Disclosure>, "Body"),
    );
    expect(fold).toContain('aria-expanded="false"');
    expect(fold).toContain("Body");
    expect(fold).toContain("inert");
    expect(src["structure.tsx"]).not.toContain("<details");
  });
});

describe("the library edition, third pass", () => {
  it("the palette's search is the bare SearchField, and a combobox borrows its spinner and clear button", () => {
    expect(src["structure.tsx"]).toMatch(/<SearchField\s+bare/);
    expect(src["structure.tsx"]).not.toContain("<input");
    const bare = html(
      createElement(SearchField, {
        bare: true,
        clearable: false,
        label: "Jump to",
        value: "abc",
        onChange: () => {},
        shortcut: "Esc",
      }),
    );
    expect(bare).toContain('type="text"');
    expect(bare).toContain('role="searchbox"');
    expect(bare).toContain('aria-label="Jump to"');
    expect(bare).toContain("<kbd");
    expect(bare).not.toContain("<button");
    expect(bare).not.toContain("border-tk-line-strong");
    const framed = html(
      createElement(SearchField, { label: "Search", value: "abc", onChange: () => {} }),
    );
    expect(framed).toContain('aria-label="Clear search"');
    const opts = [{ value: "a", label: "A" }];
    const base = { options: opts, onChange: () => {}, empty: "None" };
    const busy = html(createElement(Combobox, { ...base, value: null, busy: true }));
    expect(busy).toContain('aria-busy="true"');
    expect(busy).toContain("animate-spin");
    const clear = html(createElement(Combobox, { ...base, value: "a", clearLabel: "Clear it" }));
    expect(clear).toContain('aria-label="Clear it"');
    expect(
      html(createElement(Combobox, { ...base, value: null, clearLabel: "Clear it" })),
    ).not.toContain("Clear it");
    expect(html(createElement(Combobox, { ...base, value: "a" }))).not.toContain("<button");
  });
  it("a view toggle and status tabs are one tab stop, moved with the arrow keys", () => {
    const view = html(
      createElement(ViewToggle, {
        label: "View",
        value: "b",
        onChange: () => {},
        options: [
          { value: "a", label: "Rows", icon: null },
          { value: "b", label: "Grid", icon: null },
          { value: "c", label: "Board", icon: null },
        ],
      }),
    );
    expect(view.match(/tabindex="0"/g)).toHaveLength(1);
    expect(view.match(/tabindex="-1"/g)).toHaveLength(2);
    const tabs = html(
      createElement(StatusTabs, {
        label: "Status",
        value: "a",
        onChange: () => {},
        tabs: [
          { value: "a", label: "All" },
          { value: "b", label: "Waiting" },
        ],
      }),
    );
    expect(tabs.match(/tabindex="0"/g)).toHaveLength(1);
    expect(src["dense.tsx"]!.match(/roveKeys\(e, /g)).toHaveLength(2);
  });
  it("the words a float card, a people stack and a round strip speak can be replaced", () => {
    const card = html(
      createElement(FloatCard, {
        glance: "G",
        label: "Bed 4",
        words: { show: "fungua", hide: "funga" },
      }),
    );
    expect(card).toContain('aria-label="Bed 4: fungua"');
    expect(html(createElement(FloatCard, { glance: "G", label: "Bed 4" }))).toContain(
      'aria-label="Bed 4: show the detail"',
    );
    const people = [{ id: "a", name: "Sample Person" }];
    expect(
      html(
        createElement(PeopleStack, {
          people,
          words: "1 here",
          verbs: { show: "Onyesha", hide: "Ficha" },
        }),
      ),
    ).toContain('aria-label="1 here. Onyesha"');
    expect(html(createElement(PeopleStack, { people, words: "1 here" }))).toContain(
      'aria-label="1 here. Show everyone"',
    );
    const stops = [{ id: "a", code: "1", name: "Stop", state: "todo" as const }];
    const round = html(
      createElement(RoundStrip, {
        stops,
        label: "Round",
        words: { done: "imekamilika", now: "sasa", todo: "bado", count: (d, n) => `${d}/${n}` },
      }),
    );
    expect(round).toContain('aria-label="1 Stop: bado"');
    expect(round).toContain("0/1");
    expect(html(createElement(RoundStrip, { stops, label: "Round" }))).toContain("0 of 1 done");
    for (const w of ['"hide" : "show"', '"Hide" : "Show"', '"to do"}`'])
      expect(src["glance.tsx"]).not.toContain(w);
  });
  it("parts with nothing to show say so in words, and never a blank or a false 'settled'", () => {
    expect(
      html(createElement(FlagTiles, { items: [], label: "Readings", empty: "None yet" })),
    ).toBe('<p class="text-cap text-tk-ink-3 m-0">None yet</p>');
    expect(
      html(createElement(RoundStrip, { stops: [], label: "Round", empty: "no stops" })),
    ).toContain("no stops");
    const nobody = html(createElement(PeopleStack, { people: [], words: "Nobody on duty" }));
    expect(nobody).toContain("Nobody on duty");
    expect(nobody).not.toContain("<button");
    expect(html(createElement(PatientActions, { actions: [], label: "Actions" }))).toBe("");
    expect(
      html(
        createElement(ViewToggle, { label: "View", value: "", onChange: () => {}, options: [] }),
      ),
    ).toBe("");
    const sheet = html(
      createElement(SheetTable, {
        label: "Sheet",
        columns: [{ key: "a", head: "A", cell: () => null }],
        rows: [],
        rowKey: () => "",
        active: null,
        onCell: () => {},
        empty: "No rows",
      }),
    );
    expect(sheet).toContain("No rows");
    expect(
      html(
        createElement(ResultPanel, {
          title: "Panel",
          collected: "Sent",
          results: [],
          flagged: (n) => `${n}`,
          empty: "No results yet",
        }),
      ),
    ).toContain("No results yet");
    expect(
      html(createElement(AuditTrail, { label: "Changes", entries: [], empty: "No changes" })),
    ).toContain("No changes");
    const words = {
      total: "Total",
      paid: "Paid",
      due: "Due",
      settled: "Settled",
      none: "Nothing charged",
    };
    const receipt = html(
      createElement(Receipt, { title: "Receipt", number: "0", lines: [], paid: 0, words }),
    );
    expect(receipt).toContain("Nothing charged");
    expect(receipt).not.toContain("Settled");
  });
  it("a tile that is loading or has no figure says which; parts that cannot act stay focusable and say why", () => {
    const loading = html(
      createElement(ReportTile, { title: "Count", value: 0, period: "Today", loading: "Counting" }),
    );
    expect(loading).toContain('aria-label="Counting"');
    expect(loading).toContain("Count");
    const none = html(
      createElement(ReportTile, {
        title: "Count",
        value: null,
        period: "Today",
        missing: "Not counted",
      }),
    );
    expect(none).toContain("Not counted");
    const copy = html(createElement(CopyLine, { text: "", label: "Copy", missing: "No link yet" }));
    expect(copy).toContain("No link yet");
    expect(copy).toContain('aria-disabled="true"');
    const tokens = html(
      createElement(TokenInput, {
        label: "People",
        placeholder: "Add",
        tokens: [{ id: "a", name: "Sample Person" }],
        candidates: [],
        onAdd: () => {},
        onRemove: () => {},
        words: { remove: (n) => `Remove ${n}`, unknown: (t) => t },
        disabledReason: "The list is locked",
      }),
    );
    expect(tokens.match(/aria-disabled="true"/g)).toHaveLength(2);
    expect(tokens).toContain("readOnly");
    const item = html(
      createElement(ApprovalItem, {
        title: "Request",
        by: "Sample Person",
        at: "now",
        onApprove: () => {},
        onReject: () => {},
        disabledReason: "Only the owner can decide",
        words: {
          approve: "Approve",
          reject: "Reject",
          reason: "Reason",
          needReason: "Need",
          confirmReject: "Reject it",
          back: "Back",
        },
      }),
    );
    expect(item.match(/aria-disabled="true"/g)).toHaveLength(2);
    for (const out of [copy, tokens, item]) expect(out).not.toMatch(/\sdisabled(=|\s|>)/);
  });
  it("a line chart is only a positioned box when it has a read-out, so older pages draw as before", () => {
    expect(src["data.tsx"]).toContain('cx("m-0 max-w-2xl", readout && "relative")');
  });
});

describe("the visit ticket", () => {
  const base = {
    label: "Visit ticket, Tuesday 2 December",
    hospitalName: "Sample Hospital",
    day: "2",
    dayLine: "Tuesday 2 December",
    window: "08:00 to 10:00",
    fromLabel: "Arrive from",
    toLabel: "Until",
    details: [{ label: "Clinic", value: "Sample clinic" }],
    codeLabel: "Desk code",
    noCode: "No code on this visit",
  };
  it("N1: the code is spoken a character at a time, and a visit with no code says so in words", () => {
    expect(spokenCode("K7M 42Q")).toBe("K, 7, M. 4, 2, Q");
    const withCode = html(createElement(Ticket, { ...base, code: "K7M 42Q" }));
    expect(withCode).toContain('aria-label="K, 7, M. 4, 2, Q"');
    expect(withCode).toContain("08:00 to 10:00");
    for (const compact of [false, true]) {
      const none = html(createElement(Ticket, { ...base, code: null, compact }));
      expect(none).toContain("No code on this visit");
      expect(none).not.toContain("—");
    }
  });
  it("MR5: the ticket takes no state colour and draws no barcode", () => {
    const src = readFileSync(join(DIR, "ticket.tsx"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(src).not.toMatch(/critical|caution|emergency|ok-t|<svg|<canvas/);
  });
});
