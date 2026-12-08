import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ComponentProps } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  ageFromDob,
  AllergyList,
  Button,
  CheckList,
  DataTable,
  diffWords,
  FluidBalance,
  groupPhone,
  MedicineLine,
  ObsGrid,
  PatientBar,
  ProgressRing,
  ScheduleGrid,
  ScoreChip,
  StatusTag,
  Tag,
  VitalRows,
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
