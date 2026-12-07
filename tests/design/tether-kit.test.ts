import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { ComponentProps } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { monitoringFixture } from "@/app/styleguide/monitoring/_lib/fixture";
import {
  addMonths,
  AnswerChip,
  AreaGrid,
  Band,
  BedGrid,
  BedLegend,
  BookedHeader,
  BpClass,
  Button,
  buttonClass,
  Calendar,
  CalmPanel,
  Card,
  CardButton,
  CareCard,
  CarePlan,
  ChangedFrom,
  ChartEmpty,
  chartSpan,
  Checkbox,
  CheckboxGroup,
  checkDate,
  checkHours,
  CheckRest,
  ChipGroup,
  ClerkFlags,
  ClerkSteps,
  CodeField,
  Combobox,
  compactNumber,
  convertUnit,
  DangerReading,
  DateField,
  DayStrip,
  DrugList,
  EmptyState,
  Field,
  FlowHeader,
  FluidChart,
  FluidTable,
  FollowUp,
  GcsInput,
  groupPhone,
  HelpActions,
  IconButton,
  IconMark,
  IdCard,
  IndicatorTiles,
  Input,
  isExactConversion,
  KitRoot,
  LevelPick,
  LevelTag,
  LevelWhy,
  Loading,
  MarGrid,
  MemorableDate,
  MonitorCard,
  monthGrid,
  MoodPicker,
  NeedFinder,
  news2Bands,
  NextUp,
  Note,
  NoteBlocks,
  NumberInput,
  OccupancyBar,
  Pager,
  PathCard,
  PatientBand,
  phoneDigits,
  PhoneField,
  PlanCard,
  ProgressRing,
  RadioCards,
  RailVitals,
  RateReadout,
  ReadingChart,
  ReadingCheck,
  ReadingTile,
  Receipt,
  RecheckTimer,
  RegimenPick,
  ReviewList,
  RICH_COLOURS,
  RichTextarea,
  RxCheck,
  RxFacts,
  RxLine,
  ScaleStrip,
  SectionHead,
  Segments,
  Select,
  SelfCareStep,
  SendSplit,
  SignsCheck,
  SignTiles,
  Skeleton,
  slotLabel,
  spokenCode,
  StatCard,
  StatLine,
  StatStrip,
  StatusTag,
  Steps,
  SugarDiary,
  Switch,
  SymptomRow,
  Table,
  Tabs,
  Tag,
  Textarea,
  TextLink,
  ThreatCheck,
  Ticket,
  TicketLine,
  TileGrid,
  TimeChart,
  timesBetween,
  TimeSlots,
  TodayCard,
  trendTone,
  TriageOutcome,
  TriagePerson,
  TriageQueue,
  UNITS,
  UrineChart,
  VitalInput,
  VitalSparks,
  VitalVerdict,
  WardPlan,
  WeeklyHours,
  WeekTrack,
  WhoPicker,
  WillRead,
  YesNoRow,
} from "@/components/tether-kit";
import { emptyHistory as emptyClerkingHistory } from "@/lib/clerking/answers";
import { evaluateFlags, toBadges } from "@/lib/clerking/flags";
import { linkedAnswers } from "@/lib/clerking/linkage";
import { CLERKING_CATALOGUE, CLERKING_SIGNOFF } from "@/lib/clerking/load";
import { doneCount, SECTIONS, sectionStatuses } from "@/lib/clerking/status";
import { drugById, resolveRegimens } from "@/lib/prescribing/formulary";
import { runTriage } from "@/lib/triage/engine";
import { interpretVitals } from "@/lib/triage/interpret";
import { baysAndRooms } from "@/lib/wards/presets";
import { BED_STATES } from "@/supabase/functions/_shared/ward-layout";
import { chestPainVariant, patient as three3 } from "../clerking/three3";

/**
 * The Tether kit's guards (docs/tether-kit/gate-a-proposal.md, D-TK-05 and D-TK-07).
 * 1. Ratchets: raw `<button>` and `<select>` per Tether folder, from the 28 Nov 2026 baseline. Counts may only
 *    fall; each surface's migration sets its own to 0.
 * 2. The kit is tokens only: no hex, no Tailwind palette colours, so every colour is a `pw-*` Tide token.
 * 3. The laws the parts carry: a disabled button says why, a status is icon and word, an icon button is named.
 */

const count = (pattern: string, dir: string) =>
  Number(
    execSync(`grep -rhoE --include='*.tsx' '${pattern}' ${dir} | wc -l`, {
      encoding: "utf8",
    }).trim(),
  );

const BASELINE: Record<string, { button: number; select: number }> = {
  "components/reception": { button: 117, select: 0 },
  "components/clinics-schedule": { button: 138, select: 0 },
  "components/clinic-floor": { button: 57, select: 0 },
  "components/tide": { button: 49, select: 1 },
  "components/hospital-admin": { button: 27, select: 0 },
  "components/landing/tether": { button: 23, select: 0 },
  "app/tether": { button: 1, select: 0 },
};

describe("Tether kit ratchets: hand-made controls only fall", () => {
  for (const [dir, max] of Object.entries(BASELINE)) {
    it(`${dir}: raw <button> at most ${max.button}`, () =>
      expect(count("<button\\b", dir)).toBeLessThanOrEqual(max.button));
    it(`${dir}: raw <select> at most ${max.select}`, () =>
      expect(count("<select\\b", dir)).toBeLessThanOrEqual(max.select));
  }
});

describe("Tether kit is tokens only", () => {
  const KIT = "components/tether-kit";
  const files = readdirSync(KIT).filter((f) => /\.tsx?$/.test(f));
  const PALETTE =
    /\b(?:bg|text|border|ring|outline|fill|stroke|shadow|from|to|via)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)\b/;
  for (const f of files) {
    const src = readFileSync(join(KIT, f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    // flags.tsx draws national flags in their own colours: the one exemption from the hex rule.
    if (f !== "flags.tsx")
      it(`${f}: no hex colours`, () => expect(src).not.toMatch(/#[0-9a-fA-F]{3,8}\b/));
    it(`${f}: no Tailwind palette colours`, () => expect(src).not.toMatch(PALETTE));
  }
});

describe("Tether kit carries the laws", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("a disabled button shows its reason and is described by it", () => {
    const out = html(
      createElement(Button, { disabledReason: "Sign the summary first." }, "Discharge"),
    );
    expect(out).toContain("Sign the summary first.");
    const id = /<span id="([^"]+)"[^>]*>Sign the summary first\./.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`aria-describedby="${id}"`);
  });

  it("a busy button says so", () =>
    expect(html(createElement(Button, { busy: true }, "Sending"))).toContain('aria-busy="true"'));

  it("a status tag is an icon and a word, never colour alone", () => {
    const out = html(
      createElement(
        StatusTag,
        { tone: "caution" } as ComponentProps<typeof StatusTag>,
        "Above your target",
      ),
    );
    expect(out).toContain("<svg");
    expect(out).toContain("Above your target");
  });

  it("red, amber and green live only in StatusTag, the danger button and dialog, and a field's error", () => {
    const clinical = /pw-(?:critical|caution|stable|emergency)/;
    for (const f of readdirSync("components/tether-kit").filter((n) => /\.tsx?$/.test(n))) {
      if (f === "tag.tsx" || f === "button.tsx") continue;
      const src = readFileSync(join("components/tether-kit", f), "utf8");
      // Field errors take the error red (owner ruling, 28 Nov 2026); the danger dialog's mark is red by the plan's
      // laws. Nothing else here is red, amber or green.
      const rest =
        f === "field.tsx" || f === "core.ts"
          ? src.replaceAll("pw-critical-text", "")
          : f === "interrupt.tsx"
            ? src.replace("bg-pw-critical-tint text-pw-critical-text", "")
            : // A stat's trend is a health meaning (owner ruling, 28 Nov 2026): better green, worse amber or red;
              // a tile carries a patient's clinical state as a dot and a word, and a critical tile a red edge.
              f === "data.tsx"
              ? src.replace(/(?:bg|text|border)-pw-(?:stable|caution|critical)-(?:tint|text)/g, "")
              : // A caution Note is amber, for the patient's health only, with its icon and words (Set 8).
                f === "own.tsx"
                ? src.replace("bg-pw-caution-tint text-pw-caution-text", "")
                : // The danger hero is the one red in care mode: a genuine emergency (MR5), announced.
                  f === "care.tsx"
                  ? src.replace("bg-pw-emergency text-pw-on-emergency shadow-pw-emergency", "")
                  : // The danger parts are where a genuine emergency is shown (Set 8); the calm panel is
                    // tested separately to stay free of red.
                    f === "danger.tsx"
                    ? ""
                    : // A reading's judgement is clinical state (engine-judged), always with words and an icon.
                      f === "readings.tsx"
                      ? src.replace(
                          /(?:bg|text|fill|stroke|border)-pw-(?:stable|caution|critical)-(?:tint|text)/g,
                          "",
                        )
                      : // Danger signs are amber with a warning mark and the tier's words; a get-help-now symptom
                        // carries the one red, with a siren and its word (Set 8).
                        f === "symptom.tsx"
                        ? src
                            .replace("bg-pw-caution-tint text-pw-caution-text", "")
                            .replace('"text-pw-caution-text"', "")
                            .replace("bg-pw-emergency text-pw-on-emergency", "")
                        : // Prescribing: an allergy fact and a fired check are amber, for the patient's safety, with
                          // their mark and words (Set 9). No red.
                          f === "rx.tsx"
                          ? src
                              .replaceAll("bg-pw-caution-tint text-pw-caution-text", "")
                              .replace("bg-pw-caution-text text-pw-surface", "")
                              .replace("border-pw-caution-text/40", "")
                          : // The triage desk: a flagged vital is amber with its mark and the engine's word; a life
                            // threat (L1) raises the one red alarm, a genuine emergency (Set 9). The five triage levels
                            // wear their own pw-triage-* tokens, always with the level's word. A blood pressure's
                            // class fills green (in range, a tick) or amber (flagged, a mark), with its word.
                            f === "triage.tsx"
                            ? src
                                // A GCS score and its sum fill likewise, and a parameter that added points is amber.
                                .replace(
                                  /(?:bg|text|border)-pw-(?:stable|caution)-(?:tint|text)/g,
                                  "",
                                )
                                .replace("bg-pw-emergency text-pw-on-emergency", "")
                            : // The monitoring charts (MONITORING-CHARTS.md §4): reference lines are amber with their
                              // label, never a flag; the one red is the NEWS2 emergency-response band with its label.
                              f === "chart.tsx"
                              ? src
                                  .replace('reference: "stroke-pw-caution-text"', "")
                                  .replace('referencePill: "fill-pw-caution-tint"', "")
                                  .replace('referenceText: "fill-pw-caution-text', "")
                                  .replace('emergencyBand: "fill-pw-critical-tint"', "")
                                  .replace('emergencyText: "fill-pw-critical-text', "")
                                  // A flag the caller asks for (owner request, a draft for the CSO), with a mark.
                                  .replace('flagBar: "fill-pw-caution-text"', "")
                                  .replace(
                                    'FLAG_CELL = "bg-pw-caution-tint text-pw-caution-text"',
                                    "",
                                  )
                              : // The clerking desk: a flag the engine raised is red (urgent, an octagon) or amber
                                // (caution, a triangle) with its words; a NEWS2 point and a score at the signed
                                // reference likewise. Defined once each, at the top of the file.
                                f === "clerk.tsx"
                                ? src
                                    .replace(
                                      'URGENT = "bg-pw-critical-tint text-pw-critical-text"',
                                      "",
                                    )
                                    .replace(
                                      'CAUTION = "bg-pw-caution-tint text-pw-caution-text"',
                                      "",
                                    )
                                    .replace('URGENT_MARK = "text-pw-critical-text"', "")
                                    .replace('CAUTION_MARK = "text-pw-caution-text"', "")
                                    .replace('CAUTION_EDGE = "border-pw-caution-text"', "")
                                : src;
      expect(rest, f).not.toMatch(clinical);
    }
    expect(html(createElement(Tag, {}, "Visits"))).not.toMatch(clinical);
  });

  it("an icon-only button is named", () => {
    const out = html(createElement(IconButton, { label: "Close", icon: createElement("svg") }));
    expect(out).toContain('aria-label="Close"');
  });

  it("KitRoot switches the Tide tokens on and sets the density", () => {
    const out = html(createElement(KitRoot, { density: "desk" }, "x"));
    expect(out).toContain('data-pw=""');
    expect(out).toContain('data-density="desk"');
  });
});

describe("Set 1.1: the state system and its fixes", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const tones = ["primary", "accent", "soft", "outline", "quiet", "danger"] as const;
  const kitSrc = readdirSync("components/tether-kit")
    .filter((n) => /\.tsx?$/.test(n))
    .map((f) => readFileSync(join("components/tether-kit", f), "utf8"))
    .join("\n");

  it("a disabled button does not press: no scale, no state layer", () => {
    const c = buttonClass("primary", "l", true);
    expect(c).toContain("pointer-fine:active:scale-100");
    expect(c).toContain("after:hidden");
    expect(c).toContain("cursor-not-allowed");
  });

  it("every tone shares the state layer, so hover is visible in both themes (danger keeps a darker red)", () => {
    for (const t of tones.filter((x) => x !== "danger")) {
      const c = buttonClass(t);
      expect(c, t).toContain("hover:after:opacity-[0.08]");
      expect(c, t).toContain("active:after:opacity-[0.14]");
      expect(c, t).not.toMatch(/hover:brightness/);
    }
    expect(buttonClass("danger")).toContain("hover:bg-pw-emergency-band");
  });

  it("on a navy band, the tokens point at their band forms, so buttons and the focus ring adapt", () => {
    const out = html(createElement(Band, null, "x"));
    expect(out).toContain('data-surface="band"');
    for (const remap of [
      "[--pw-act:var(--pw-on-band)]",
      "[--pw-focus:var(--pw-on-band-accent)]",
      "[--pw-surface-3:var(--pw-band-glass)]",
    ])
      expect(out, remap).toContain(remap);
  });

  it("an unknown size or tone falls back to the default, so a typo never strips a button's shape", () => {
    const bad = buttonClass("outline", "sm" as unknown as Parameters<typeof buttonClass>[1]);
    expect(bad).toContain("min-h-[52px]");
    expect(buttonClass("nope" as unknown as Parameters<typeof buttonClass>[0])).toContain(
      "bg-pw-act",
    );
  });

  it("long labels wrap instead of overflowing; nothing in the kit forbids wrapping", () => {
    for (const t of tones) {
      expect(buttonClass(t), t).toMatch(/min-h-/);
      expect(buttonClass(t), t).not.toMatch(/(^|\s)h-\[?\d/);
    }
    expect(kitSrc).not.toMatch(/whitespace-nowrap/);
  });

  it("a badge's words stay on one line (owner rule): Tag and StatusTag, and nowhere else by accident", () => {
    expect(html(createElement(Tag, {}, "Not measured"))).toContain("text-nowrap");
    expect(
      html(
        createElement(
          StatusTag,
          { tone: "pending" } as ComponentProps<typeof StatusTag>,
          "Waiting",
        ),
      ),
    ).toContain("text-nowrap");
    // The rule lives in one constant: no part spells text-nowrap on its own.
    expect(kitSrc.match(/"text-nowrap"/g)).toHaveLength(1);
  });

  it("every control and surface keeps an edge in forced-colours mode", () => {
    for (const t of tones) expect(buttonClass(t), t).toMatch(/(^|\s)border(\s|$)/);
    expect(html(createElement(Card, null, "x"))).toMatch(/class="[^"]*\bborder\b/);
    expect(html(createElement(Tag, null, "x"))).toMatch(/class="[^"]*\bborder\b/);
  });

  it("busy is spoken through a polite live region", () => {
    const out = html(createElement(Button, { busy: true, busyLabel: "Saving" }, "Save"));
    expect(out).toContain('aria-live="polite"');
    expect(out).toContain("Saving");
  });

  it("type is in rem, so it follows the reader's text size", () =>
    expect(kitSrc).not.toMatch(/text-\[\d+(\.\d+)?px\]/));

  it("an icon button can be disabled with a reason, and busy", () => {
    const off = html(
      createElement(IconButton, {
        label: "Add",
        icon: createElement("svg"),
        disabledReason: "Full.",
      }),
    );
    const id = /<span id="([^"]+)" class="sr-only">Full\./.exec(off)?.[1];
    expect(id).toBeTruthy();
    expect(off).toContain(`aria-describedby="${id}"`);
    expect(
      html(createElement(IconButton, { label: "Add", icon: createElement("svg"), busy: true })),
    ).toContain('aria-busy="true"');
  });

  it("a wide button fills its container", () =>
    expect(html(createElement(Button, { wide: true }, "Book a visit"))).toMatch(
      /class="[^"]*\bw-full\b/,
    ));

  it("a pressable card is one button with one focus ring", () => {
    const out = html(createElement(CardButton, null, "Outpatients"));
    expect(out).toMatch(/^<button[^>]*type="button"/);
    expect(out).toContain("focus-visible:outline-2");
    expect(out).toContain("hover:shadow-pw-float");
  });
});

describe("Set 2 · Typing: fields carry the laws", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const field = (props: object, control: Parameters<typeof renderToStaticMarkup>[0]) =>
    html(
      createElement(Field, { label: "Weight", ...props } as ComponentProps<typeof Field>, control),
    );

  it("the label is wired to the control", () => {
    const out = field({}, createElement(Input));
    const forId = /<label[^>]*for="([^"]+)"/.exec(out)?.[1];
    expect(forId).toBeTruthy();
    expect(out).toContain(`id="${forId}"`);
  });

  it("the hint and the error are descriptions, and the error comes before the control", () => {
    // Base UI joins their ids into the control's aria-describedby in the browser; the kit's browser probe checks it.
    const out = field(
      { hint: "Between 2 and 250 kg.", error: "Enter a weight between 2 and 250 kg." },
      createElement(Input),
    );
    expect(out).toMatch(/<p[^>]*id="[^"]+"[^>]*>Between 2 and 250 kg\./);
    expect(out).toContain('aria-invalid="true"');
    expect(out.indexOf("Enter a weight")).toBeLessThan(out.indexOf("<input"));
  });

  it("an error is red, and never colour alone: an icon, a word, and Error for a screen reader", () => {
    const out = field({ error: "Enter a weight." }, createElement(Input));
    expect(out).toContain("<svg");
    expect(out).toContain('<span class="sr-only">Error: </span>');
    expect(out).toContain('data-invalid="true"');
    expect(out).toContain("text-pw-critical-text");
    expect(readFileSync("components/tether-kit/field.tsx", "utf8")).not.toMatch(
      /pw-(?:caution|stable|emergency)/,
    );
  });

  it("optional is marked in words; required is the default", () =>
    expect(field({ optional: true }, createElement(Input))).toContain("(optional)"));

  it("patient fields use 16 px or more, so a phone never zooms on focus", () =>
    expect(readFileSync("components/tether-kit/core.ts", "utf8")).toContain(
      "min-h-12 rounded-pw-field text-[1.0625rem]",
    ));

  it("a password field offers Show as a word, and says what it does", () => {
    const out = field({}, createElement(Input, { type: "password" }));
    expect(out).toContain('aria-label="Show password"');
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain(">Show</button>");
  });

  it("a textarea with a limit counts as a description, and stays quiet until typing nears the limit", () => {
    const out = field({}, createElement(Textarea, { maxLength: 9 }));
    expect(out).toMatch(/<p[^>]*id="[^"]+"[^>]*>0 of 9 characters/);
    expect(out).toContain('aria-live="polite"></span>');
  });

  it("a number field names its steppers and shows its unit", () => {
    const out = field({}, createElement(NumberInput, { unit: "kg", defaultValue: 64 }));
    expect(out).toContain('aria-label="Less"');
    expect(out).toContain('aria-label="More"');
    expect(out).toContain(">kg</span>");
  });
});

describe("Set 2 · units: switching never changes what a number means", () => {
  const [kg, g] = UNITS.weight;
  const [c, f] = UNITS.temperature;
  const [cm, m] = UNITS.length;
  const [years, months, weeks, days] = UNITS.age;
  const [mmol, mgdl] = UNITS.glucose;
  const [gdl, gl] = UNITS.haemoglobin;
  const [umol, crMgdl] = UNITS.creatinine;
  const lb = UNITS.weight[2];

  it("exact conversions convert, at the new unit's precision", () => {
    expect(convertUnit(64, kg, g)).toBe(64000);
    expect(convertUnit(64350, g, kg)).toBe(64.4);
    expect(convertUnit(37, c, f)).toBe(98.6);
    expect(convertUnit(98.6, f, c)).toBe(37);
    expect(convertUnit(170, cm, m)).toBe(1.7);
  });

  it("pounds convert to kilograms and back", () => {
    expect(convertUnit(64, kg, lb)).toBe(141.1);
    expect(convertUnit(141.1, lb, kg)).toBe(64);
  });

  it("lab values switch between mmol/L, mg/dL, g/L and µmol/L", () => {
    expect(convertUnit(5.5, mmol, mgdl)).toBe(99);
    expect(convertUnit(180, mgdl, mmol)).toBe(10);
    expect(convertUnit(12.5, gdl, gl)).toBe(125);
    expect(convertUnit(88, umol, crMgdl)).toBe(1);
    expect(convertUnit(1.2, crMgdl, umol)).toBe(106);
  });

  it("ages count completed units: exact within a family, an estimate across", () => {
    expect(convertUnit(3, years, months)).toBe(36);
    expect(convertUnit(36, months, years)).toBe(3);
    expect(convertUnit(11, months, years)).toBe(0);
    expect(convertUnit(2, weeks, days)).toBe(14);
    expect(convertUnit(20, days, weeks)).toBe(2);
    expect(convertUnit(1, years, days)).toBe(365);
    expect(isExactConversion(years, months)).toBe(true);
    expect(isExactConversion(months, weeks)).toBe(false);
    expect(isExactConversion(kg, g)).toBe(true);
  });

  it("a unit with no conversion gives null, so the field clears", () =>
    expect(convertUnit(2, { id: "a", label: "a", spoken: "a", step: 1 }, days)).toBeNull());

  it("a switchable unit is a named button, not a silent label", () => {
    const out = renderToStaticMarkup(
      createElement(
        Field,
        { label: "Weight" } as ComponentProps<typeof Field>,
        createElement(NumberInput, { units: UNITS.weight, defaultValue: 64 }),
      ),
    );
    expect(out).toContain('aria-label="Unit: kilograms. Change the unit"');
    expect(out).toContain('aria-live="polite"');
  });
});

describe("Set 2 · rich text: a short, fixed list of formats", () => {
  const rich = (props: object = {}) =>
    renderToStaticMarkup(
      createElement(
        Field,
        { label: "Notice" } as ComponentProps<typeof Field>,
        createElement(RichTextarea, props),
      ),
    );

  it("a toolbar named Formatting, every button named and saying whether it is on", () => {
    const out = rich();
    expect(out).toContain('role="toolbar"');
    expect(out).toContain('aria-label="Formatting"');
    for (const name of [
      "Bold",
      "Italic",
      "Underline",
      "Strikethrough",
      "Bulleted list",
      "Numbered list",
      "Quote",
    ])
      expect(out).toMatch(
        new RegExp(
          `aria-label="${name}"[^>]*aria-pressed="false"|aria-pressed="false"[^>]*aria-label="${name}"`,
        ),
      );
    expect(out).toContain('aria-label="Undo"');
    expect(out).toContain('aria-label="Clear formatting"');
    expect(out).toContain('aria-label="Text style: Normal text"');
    expect(out).toContain('aria-label="Colour: Default"');
  });

  it("shows only the tools asked for", () => {
    const out = rich({ tools: ["bold", "bulletList"] });
    expect(out).toContain('aria-label="Bold"');
    expect(out).not.toContain("Text style");
    expect(out).not.toContain('aria-label="Undo"');
  });

  it("read-only has no toolbar; a limit counts like Textarea", () => {
    expect(rich({ readOnly: true })).not.toContain('role="toolbar"');
    expect(rich({ maxLength: 500 })).toContain("0 of 500 characters");
  });

  it("a fixed list of formats: no code, rules or links", () => {
    const src = readFileSync("components/tether-kit/rich-text.tsx", "utf8");
    for (const off of ["code", "codeBlock", "horizontalRule", "link"])
      expect(src).toMatch(new RegExp(`\\b${off}: false`));
  });

  it("colours are kit tokens named in words, and never the health colours", () => {
    for (const c of [...RICH_COLOURS.text, ...RICH_COLOURS.highlight]) {
      expect(c.label).toMatch(/^[A-Z][a-z]+( [a-z]+)?$/);
      if (c.value) {
        // Kit tokens only: CSS variables, blended or thinned with color-mix, never a hex or a named colour.
        expect(c.value).toMatch(/^(var\(--pw-[a-z0-9-]+\)|color-mix\(in srgb, [^#]+\))$/);
        for (const name of c.value.match(/--[a-z0-9-]+/g) ?? []) expect(name).toMatch(/^--pw-/);
      }
      expect(String(c.value)).not.toMatch(/critical|caution|stable|emergency/);
    }
  });

  it("the toolbar is one line that scrolls sideways, and chips show the current choice", () => {
    const src = readFileSync("components/tether-kit/rich-text.tsx", "utf8");
    expect(src).toContain("overflow-x-auto");
    expect(src).not.toMatch(/Toolbar\.Root[\s\S]{0,400}flex-wrap/);
    const out = rich();
    expect(out).toContain(">Aa<");
    expect(out).toContain('role="separator"');
  });

  it("sixteen text colours and sixteen highlights, each with its own name", () => {
    expect(RICH_COLOURS.text).toHaveLength(16);
    expect(RICH_COLOURS.highlight).toHaveLength(16);
    expect(new Set(RICH_COLOURS.text.map((c) => c.label)).size).toBe(16);
  });

  it("a grip resizes the box, by pointer or keyboard, named for a screen reader", () => {
    const out = rich();
    expect(out).toContain(
      'role="separator" aria-orientation="horizontal" aria-label="Resize the text box"',
    );
    expect(out).toContain('tabindex="0"');
    expect(rich({ resizable: false })).not.toContain("Resize the text box");
    expect(rich({ readOnly: true })).not.toContain("Resize the text box");
  });

  it("its size never follows its text: a set width and one gap for every block", () => {
    const src = readFileSync("components/tether-kit/rich-text.tsx", "utf8");
    expect(src).toContain("grid-cols-[minmax(0,40rem)]");
    expect(src).toContain("[&>*+*]:mt-2");
    expect(src).not.toMatch(/\[&_h[23]\]:m[tb]-/);
  });
});

describe("Set 3 · choosing: every choice has its role, its name and a sign besides colour", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const opts = [
    { value: "a", label: "Morning" },
    { value: "b", label: "Afternoon" },
    { value: "c", label: "Evening" },
  ] as const;

  it("Select is a named combobox with a placeholder, inside a Field", () => {
    const out = renderToStaticMarkup(
      createElement(
        Field,
        { label: "Clinic" } as ComponentProps<typeof Field>,
        createElement(Select, { options: opts }),
      ),
    );
    expect(out).toContain('role="combobox"');
    expect(out).toContain("Choose one");
  });

  it("Segments are radios in a labelled group, with a thumb placed by sum, not measurement", () => {
    const out = html(createElement(Segments, { label: "Show", options: opts, defaultValue: "b" }));
    expect(out).toContain('role="radiogroup"');
    expect(out).toMatch(/aria-labelledby="[^"]+-label"/);
    expect(out.match(/role="radio"/g)).toHaveLength(3);
    expect(out).toContain("translateX(100%)");
  });

  it("RadioCards: each card is a radio named by its title and described by its sentence", () => {
    const out = html(
      createElement(RadioCards, {
        label: "Who is this visit for?",
        options: [
          { value: "me", label: "Me", description: "Book with your own details." },
          { value: "else", label: "Someone else", description: "A child or a relative." },
        ],
      }),
    );
    expect(out.match(/role="radio"/g)).toHaveLength(2);
    expect(out).toMatch(/aria-labelledby="[^"]+-0-t"/);
    expect(out).toMatch(/aria-describedby="[^"]+-0-d"/);
  });

  it("Checkbox: a row that is its own label; mixed is said as mixed", () => {
    const out = html(createElement(Checkbox, { label: "Send me reminders", indeterminate: true }));
    expect(out).toMatch(/^<label/);
    expect(out).toContain('role="checkbox"');
    expect(out).toContain('aria-checked="mixed"');
  });

  it("CheckboxGroup: a labelled group, with an all box when asked", () => {
    const out = html(
      createElement(CheckboxGroup, { label: "Days", options: opts, allLabel: "All" }),
    );
    expect(out).toContain('role="group"');
    expect(out.match(/role="checkbox"/g)).toHaveLength(4);
  });

  it("Switch: a named switch whose on state shows a tick, not only a colour", () => {
    const out = html(createElement(Switch, { label: "Reminders by SMS", defaultChecked: true }));
    expect(out).toContain('role="switch"');
    expect(out).toContain('aria-checked="true"');
    expect(out).toContain("lucide-check");
  });

  it("ChipGroup: toggle buttons that keep their width (a plus becomes a tick)", () => {
    const out = html(
      createElement(ChipGroup, { label: "Time of day", options: opts, defaultValue: ["a"] }),
    );
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out.match(/lucide-plus/g)).toHaveLength(3);
    expect(out.match(/lucide-check/g)).toHaveLength(3);
  });

  it("Tabs: a named tab list, counts as plain numbers", () => {
    const out = html(
      createElement(Tabs, {
        label: "Your visits",
        tabs: [
          { value: "up", label: "Upcoming", count: 2, panel: "a" },
          { value: "past", label: "Past", panel: "b" },
        ],
      }),
    );
    expect(out).toContain('role="tablist"');
    expect(out).toContain('aria-label="Your visits"');
    expect(out.match(/role="tab"/g)).toHaveLength(2);
    expect(out).toContain(">2<");
  });
});

describe("Set 4 · interrupting: centred, titled, safe by default, grey toasts", () => {
  const src = readFileSync("components/tether-kit/interrupt.tsx", "utf8");

  it("dialogs are centred; only the phone sheet rises from an edge, and only at phone width", () => {
    expect(src).toContain("top-1/2 left-1/2");
    expect(src).toContain('useMediaQuery("(max-width: 639px)"');
    expect(src).toMatch(/if \(!phone\) return <Dialog/);
    expect(src).not.toMatch(/swipeDirection="(left|right|up)"/);
  });

  it("a danger dialog focuses the safe choice, names its action, and ignores scrim clicks", () => {
    expect(src).toContain("initialFocus={safe}");
    expect(src).toMatch(/confirmLabel: string;/);
    expect(src).toContain("AlertDialog.Root");
    expect(src).not.toMatch(/>\s*(OK|Yes)\s*</);
  });

  it("toasts: Base UI (D-TK-06), four seconds, six with Undo, at most three, and grey only", () => {
    expect(src).toContain("<Toast.Provider timeout={4000} limit={3}>");
    expect(src).toContain("timeout: undo ? 6000 : 4000");
    const toaster = src.slice(src.indexOf("function Toaster"));
    expect(toaster).not.toMatch(/pw-(?:critical|caution|stable|emergency)/);
    expect(toaster).toContain('aria-label="Dismiss"');
  });

  it("every pop-up keeps opacity-only motion when motion is reduced", () => {
    expect(src.match(/motion-reduce:/g)?.length).toBeGreaterThanOrEqual(4);
  });
});

describe("Set 5 · menus and lookups", () => {
  it("flags: only national colours, only in flags.tsx, and always hidden from screen readers", () => {
    const flags = readFileSync("components/tether-kit/flags.tsx", "utf8");
    expect(flags).toContain("aria-hidden");
    for (const f of readdirSync("components/tether-kit").filter(
      (n) => n !== "flags.tsx" && /\.tsx?$/.test(n),
    ))
      expect(readFileSync(join("components/tether-kit", f), "utf8"), f).not.toMatch(/fill="#/);
  });

  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const src = readFileSync("components/tether-kit/lookup.tsx", "utf8");

  it("a phone number loses its spaces, its leading 0 and a pasted country code, and groups 3 3 3", () => {
    expect(phoneDigits("0772 123 456", "256")).toBe("772123456");
    expect(phoneDigits("+256 772-123-456", "256")).toBe("772123456");
    expect(phoneDigits("772123456789", "256")).toBe("772123456");
    expect(groupPhone("772123456")).toBe("772 123 456");
    expect(groupPhone("7721")).toBe("772 1");
  });

  it("PhoneField: the country code is a named switch, the input asks for a phone number", () => {
    const out = html(createElement(PhoneField, {}));
    expect(out).toContain('aria-label="Country code: Uganda, +256. Change the country"');
    expect(out).toContain('type="tel"');
    expect(out).toContain('autoComplete="tel-national"');
  });

  it("CodeField: one box per digit, numeric; the first takes the SMS autofill and its Field's label", () => {
    const out = html(createElement(CodeField, {}));
    expect(out.match(/<input data-length="6"/g)).toHaveLength(6);
    expect(out.match(/aria-label="Digit [2-6] of 6"/g)).toHaveLength(5);
    expect(out).toMatch(/<input[^>]*autoComplete="one-time-code"/);
    expect(out).toContain('inputMode="numeric"');
  });

  it("Combobox: a combobox input with Clear and Show all buttons named", () => {
    const out = html(
      createElement(
        Field,
        { label: "Clinic" } as ComponentProps<typeof Field>,
        createElement(Combobox, { options: [{ value: "a", label: "Eye clinic" }] }),
      ),
    );
    expect(out).toContain('role="combobox"');
    expect(out).toContain('aria-label="Show all"');
  });

  it("combobox chips scroll in one row, and Escape never clears the choices", () => {
    expect(src).toMatch(/BaseCombobox\.Chips[\s\S]{0,400}overflow-x-auto/);
    expect(src).toContain('if (e.key === "Escape" && !open) e.preventBaseUIHandler();');
  });

  it("menus never colour an item red; tooltips wait 400 ms; popovers have a title and a close", () => {
    expect(src).not.toMatch(/pw-(?:critical|caution|stable|emergency)/);
    expect(src).toContain("<BaseTooltip.Provider delay={400}");
    expect(src).toContain("<BasePopover.Title");
    expect(src).toContain('aria-label="Close"');
  });
});

describe("Set 6 · date and time", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("dates are plain ISO days: month ends clamp, leap years count, six weeks from a Monday", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    const g = monthGrid("2026-12-03");
    expect(g).toHaveLength(42);
    expect(g[0]).toBe("2026-11-30");
  });

  it("a memorable date is only a real date", () => {
    expect(checkDate("27", "3", "1990")).toBe("1990-03-27");
    expect(checkDate("29", "2", "2024")).toBe("2024-02-29");
    expect(checkDate("29", "2", "2023")).toBeNull();
    expect(checkDate("31", "4", "1990")).toBeNull();
    expect(checkDate("3", "13", "1990")).toBeNull();
    expect(checkDate("3", "3", "90")).toBeNull();
  });

  it("times read as said: 9:30 am, 2:00 pm, 12:15 pm", () => {
    expect(slotLabel("09:30")).toBe("9:30 am");
    expect(slotLabel("14:00")).toBe("2:00 pm");
    expect(slotLabel("12:15")).toBe("12:15 pm");
  });

  it("the calendar is a labelled grid of six weeks; a blocked day says so in words", () => {
    const out = html(
      createElement(Calendar, {
        defaultValue: "2026-12-03",
        isDateDisabled: (d: string) => d === "2026-12-06",
      }),
    );
    expect(out).toContain('role="grid"');
    expect(out.match(/<tr>/g)).toHaveLength(7);
    expect(out).toContain('aria-label="Sunday 6 December 2026, not available"');
    expect(out).toMatch(
      /aria-selected="true"[^>]*><button[^>]*aria-label="Thursday 3 December 2026/,
    );
    expect(out).toContain('aria-label="Previous month"');
    expect(out).toContain('aria-label="December 2026. Choose a month or year"');
  });

  it("DateField is named by its Field and shows the day in words; MemorableDate is a group of three labelled boxes", () => {
    const df = html(
      createElement(
        Field,
        { label: "Day of visit" } as ComponentProps<typeof Field>,
        createElement(DateField, { defaultValue: "2026-12-03" }),
      ),
    );
    expect(df).toContain("Thu 3 Dec 2026");
    expect(df).toMatch(/aria-labelledby="[^"]+-label [^"]+"/);
    const md = html(
      createElement(
        Field,
        { label: "Date of birth" } as ComponentProps<typeof Field>,
        createElement(MemorableDate, {}),
      ),
    );
    expect(md).toContain('role="group"');
    for (const w of ["Day", "Month", "Year"]) expect(md).toContain(`>${w}</label>`);
    expect(md).toContain('autoComplete="bday-year"');
  });

  it("weekly hours: times step evenly; hours must end after they start and never overlap", () => {
    expect(timesBetween("08:00", "09:30", 30)).toEqual(["08:00", "08:30", "09:00", "09:30"]);
    expect(checkHours([{ from: "08:00", to: "17:00" }])).toBeNull();
    expect(checkHours([{ from: "17:00", to: "08:00" }])).toMatch(/after opening/);
    expect(
      checkHours([
        { from: "08:00", to: "12:30" },
        { from: "12:00", to: "17:00" },
      ]),
    ).toMatch(/overlap/);
  });

  it("weekly hours: a switch per day; a closed day says Closed, an open one shows its hours", () => {
    const out = html(
      createElement(WeeklyHours, {
        label: "Opening hours",
        defaultValue: { mon: [{ from: "08:00", to: "17:00" }] },
      }),
    );
    expect(out.match(/role="switch"/g)).toHaveLength(7);
    expect(out).toContain("8:00 am");
    expect(out).toContain("5:00 pm");
    expect(out.match(/>Closed</g)).toHaveLength(6);
  });

  it("a taken slot stays in place, named taken", () => {
    const out = html(
      createElement(TimeSlots, {
        label: "Time",
        slots: [{ time: "09:00" }, { time: "09:30", taken: true }, { time: "14:00" }],
      }),
    );
    expect(out).toContain('aria-label="9:30 am, taken"');
    expect(out).toContain("Morning");
    expect(out).toContain("Afternoon");
  });
});

describe("Set 7 · data", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const rows = [
    { id: "1", name: "Patient A", time: "09:00", waited: 12 },
    { id: "2", name: "Patient B", time: "09:30", waited: 4 },
  ];
  const cols = [
    { key: "name", header: "Name", sortable: true },
    { key: "time", header: "Time", sortable: true },
    { key: "waited", header: "Waited (min)", numeric: true, sortable: true },
  ];

  it("a table has a caption, sortable headers that say so, and a named box per row", () => {
    const out = html(
      createElement(Table<(typeof rows)[number]>, {
        caption: "Today's queue",
        columns: cols,
        rows,
        selectable: true,
        rowLabel: (r) => r.name,
        defaultSort: { key: "waited", dir: "descending" },
      }),
    );
    expect(out).toContain("<caption");
    expect(out).toContain('aria-sort="descending"');
    expect(out.match(/aria-sort="none"/g)).toHaveLength(2);
    expect(out).toContain('aria-label="Select all rows"');
    expect(out).toContain('aria-label="Select Patient A"');
    expect(out.indexOf("Patient A")).toBeLessThan(out.indexOf("Patient B"));
  });

  it("an empty table says so in words", () =>
    expect(
      html(
        createElement(Table, {
          caption: "x",
          columns: cols,
          rows: [],
          empty: "No one is waiting.",
        }),
      ),
    ).toContain("No one is waiting."));

  it("big numbers stay short; changes are words, never red or green", () => {
    expect(compactNumber(1284)).toBe("1,284");
    expect(compactNumber(12900)).toBe("12.9K");
    expect(compactNumber(4200000)).toBe("4.2M");
    const out = html(
      createElement(StatCard, {
        label: "Visits today",
        value: 42,
        change: { by: -3, period: "last Tuesday" },
      }),
    );
    expect(out).toContain("3 fewer than last Tuesday");
    expect(out).not.toMatch(/pw-(?:critical|caution|stable|emergency)/);
  });

  it("a trend is coloured by which way is better for that number, with a word, never colour alone", () => {
    expect(trendTone(-1.7, "down")).toEqual({ tone: "better", word: "better" }); // weight falling, when it should
    expect(trendTone(7, "down")).toEqual({ tone: "caution", word: "worse" }); // blood pressure rising
    expect(trendTone(-3, "up", "critical")).toEqual({ tone: "critical", word: "worse" }); // oxygen falling
    expect(trendTone(5, "up")).toEqual({ tone: "better", word: "better" }); // haemoglobin rising in anaemia
    expect(trendTone(120, undefined)).toEqual({ tone: "neutral", word: null }); // no better way
    expect(trendTone(0, "down")).toEqual({ tone: "neutral", word: null });
    const out = html(
      createElement(StatCard, {
        label: "Weight",
        value: 92.4,
        unit: "kg",
        previous: 94.1,
        better: "down",
        format: (n: number) => n.toFixed(1),
      }),
    );
    expect(out).toContain("from 94.1 kg");
    expect(out).toContain("bg-pw-stable-tint");
    expect(out).toContain("better");
    expect(out).toContain("1.81%");
  });

  it("under 40rem of room a table becomes cards, with the same names, avatars and actions", () => {
    const out = html(
      createElement(Table<(typeof rows)[number]>, {
        caption: "Patients",
        columns: [{ key: "name", header: "Name", sortable: true, primary: true }, ...cols.slice(1)],
        rows,
        selectable: true,
        rowLabel: (r) => r.name,
        avatar: (r) => ({ name: r.name }),
        rowActions: () => createElement("button", { type: "button" }, "More"),
      }),
    );
    expect(out).toContain("@container/table");
    expect(out).toContain("@max-[40rem]/table:hidden");
    expect(out).toContain('<ul aria-label="Patients"');
    expect(out).toContain("<dt");
    expect(out).toContain(">PA<");
    expect(out).toContain('<span class="sr-only">Actions</span>');
    expect(out).toContain("Sort by");
  });

  it("compact stats: a strip of figures in one card, and a one-line figure, each with its trend in words", () => {
    const strip = html(
      createElement(StatStrip, {
        items: [
          { label: "Seen", value: 902, previous: 860, better: "up" },
          { label: "Waiting", value: 14 },
        ],
      }),
    );
    expect(strip).toContain(", better");
    const line = html(
      createElement(StatLine, {
        label: "Weight",
        value: 92,
        unit: "kg",
        previous: 94,
        better: "down",
      }),
    );
    expect(line).toContain("92 kg");
    expect(line).toContain(", better");
  });

  it("a tile grid is one card per thing, every state in words, health tones only for health", () => {
    const out = html(
      createElement(TileGrid, {
        title: "Ward 4B beds",
        items: [
          {
            id: "a",
            code: "Bed 01",
            label: "General medicine",
            value: "Day 3",
            detail: "of stay",
            state: { tone: "info", word: "Occupied" },
          },
          {
            id: "b",
            code: "Bed 02",
            label: "Room 2",
            value: "9",
            state: { tone: "pending", word: "Free" },
            meter: { value: 9, max: 20, label: "9 of 20 seen" },
          },
        ],
        summary: [{ label: "Beds filled", value: "10", of: "of 12" }],
      }),
    );
    expect(out).toContain('aria-label="Ward 4B beds"');
    expect(out.match(/<li /g)).toHaveLength(2);
    expect(out).toContain("Occupied");
    expect(out).toContain('role="meter"');
    expect(out).toContain('aria-label="9 of 20 seen"');
    expect(out).not.toMatch(/pw-(?:critical|caution|stable)/);
    const watch = html(
      createElement(TileGrid, {
        title: "On watch",
        items: [
          {
            id: "c",
            code: "Bed 08",
            label: "Observed 09:20",
            value: "7",
            detail: "NEWS2",
            state: { tone: "critical", word: "High" },
          },
        ],
      }),
    );
    expect(watch).toContain("High");
    expect(watch).toContain("border-pw-critical-text");
  });

  it("as cards, each row is a card of its own", () => {
    const src = readFileSync("components/tether-kit/data.tsx", "utf8");
    expect(src).toContain("grid-cols-[repeat(auto-fill,minmax(15rem,1fr))]");
    expect(src).not.toMatch(/border-b px-4 py-3\.5 last:border-b-0/);
  });

  it("tables group, open rows in place, place columns on the card, and keep number grids as tables", () => {
    const rows = [
      { id: "a", name: "Amina Nakato", time: "08:20", ticket: "A-101", part: "Morning" },
      { id: "b", name: "Ruth Namubiru", time: "15:30", ticket: "B-202", part: "Afternoon" },
    ];
    const columns = [
      { key: "name", header: "Patient", primary: true },
      { key: "time", header: "Time", card: "trailing" as const },
      { key: "ticket", header: "Ticket", card: "meta" as const },
    ];
    const out = html(
      createElement(Table<(typeof rows)[number]>, {
        caption: "Visits today",
        columns,
        rows,
        rowLabel: (r) => r.name,
        group: (r) => r.part,
        expand: (r) => `Note for ${r.ticket}`,
      }),
    );
    expect(out).toContain('scope="colgroup"');
    expect(out).toContain("Morning");
    expect(out).toContain('aria-label="Visits today: Afternoon"');
    expect(out).toContain('aria-label="More about Amina Nakato"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toMatch(/Show more.*about.*Amina Nakato/);
    expect(out).toContain('<dt class="sr-only">Ticket</dt>');
    const grid = html(
      createElement(Table<(typeof rows)[number]>, {
        caption: "Results",
        columns,
        rows,
        cards: false,
      }),
    );
    expect(grid).not.toContain("<ul");
    expect(grid).toContain("min-w-max");
    expect(grid).toContain("sticky left-0");
  });

  it("the pager says where the rows are", () => {
    const out = html(
      createElement(Pager, { page: 2, pageSize: 20, total: 134, onPageChange: () => {} }),
    );
    expect(out).toContain('aria-label="Pages"');
    expect(out).toMatch(
      /Showing <!-- -->21<!-- --> to <!-- -->40<!-- --> of <!-- -->134|Showing 21 to 40 of 134/,
    );
    expect(out).toMatch(/Page <!-- -->2<!-- --> of <!-- -->7|Page 2 of 7/);
  });
});

describe("Set 8 · Tether's own: the patient kit's missing pieces", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("a note has its icon and words; caution is the only amber", () => {
    const out = html(
      createElement(
        Note,
        { tone: "caution", title: "Above your target" } as ComponentProps<typeof Note>,
        "Rest and measure again.",
      ),
    );
    expect(out).toContain("<svg");
    expect(out).toContain("Above your target");
    expect(
      html(createElement(Note, {} as ComponentProps<typeof Note>, "We will text you.")),
    ).not.toMatch(/pw-(?:caution|critical|stable)/);
  });

  it("an empty state says which empty it is, and a failed load is announced", () => {
    const failed = html(
      createElement(EmptyState, { kind: "failed", title: "Could not load your visits" }),
    );
    expect(failed).toContain('role="status"');
    const none = html(createElement(EmptyState, { title: "No visits yet" }));
    expect(none).not.toContain('role="status"');
    expect(none).toContain("<svg");
  });

  it("loading speaks once, shows its skeletons late, and keeps still under reduced motion", () => {
    const out = html(
      createElement(
        Loading,
        { label: "Loading your visits" } as ComponentProps<typeof Loading>,
        createElement(Skeleton),
      ),
    );
    expect(out).toContain('role="status"');
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain("Loading your visits");
    expect(out).toContain("delay-400");
    expect(out).toContain("motion-reduce:animate-none");
  });

  it("a section head is a real heading at the page's level, with its eyebrow dot", () => {
    const out = html(
      createElement(SectionHead, {
        title: "Your visits",
        eyebrow: "Visits",
        area: "visits",
        as: "h3",
      }),
    );
    expect(out).toMatch(/<h3[^>]*>Your visits<\/h3>/);
    expect(out).toContain("bg-pw-area-visits");
  });

  it("a text link is underlined, focusable, and says when it opens a new tab", () => {
    const out = html(
      createElement(
        TextLink,
        { href: "/why", external: true, externalLabel: "opens in a new tab" },
        "Read why",
      ),
    );
    expect(out).toContain("underline");
    expect(out).toContain('target="_blank"');
    expect(out).toContain("(opens in a new tab)");
    expect(out).toContain("focus-visible:outline-2");
  });

  it("an icon mark is decorative and is the one icon tint in the kit", () => {
    expect(html(createElement(IconMark, {} as ComponentProps<typeof IconMark>, "x"))).toContain(
      'aria-hidden="true"',
    );
    const data = readFileSync("components/tether-kit/data.tsx", "utf8");
    expect(data).toContain("<IconMark");
  });
});

describe("Set 8 · Ticket and Steps", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const base = {
    label: "Tether visit ticket, Tuesday 2 December",
    hospitalName: "Mulago Hospital",
    day: "2",
    dayLine: "Tuesday · December",
    window: "08:00 to 10:00",
    details: [{ label: "Clinic", value: "Antenatal" }],
    code: "K7M 42Q",
  };

  it("the code is spoken a character at a time, in its groups", () => {
    expect(spokenCode("K7M 42Q")).toBe("K, 7, M. 4, 2, Q");
    const out = html(createElement(Ticket, base));
    expect(out).toContain('aria-label="K, 7, M. 4, 2, Q"');
    expect(out).toContain('aria-label="Tether visit ticket, Tuesday 2 December"');
  });

  it("the ticket follows its room, its tear is decoration, and payment is never red", () => {
    const out = html(
      createElement(Ticket, base, createElement(TicketLine, null, "UGX 20,000 to pay")),
    );
    expect(out).toContain("@[38rem]/ticket:flex-row");
    expect(out).toMatch(/aria-hidden="true"[^>]*mask-image|mask-image[^>]*/);
    expect(out).not.toMatch(/pw-(?:critical|caution|emergency)/);
  });

  it("a visit with no code shows a dash and says nothing it cannot", () => {
    const out = html(createElement(Ticket, { ...base, code: null, compact: true }));
    expect(out).toContain("—");
    expect(out).not.toContain('aria-label="K');
  });

  it("steps are an ordered list with the current step marked, and done steps say so", () => {
    const steps = [{ label: "Booked" }, { label: "Here" }, { label: "With the doctor" }];
    for (const variant of ["list", "row", "strip"] as const) {
      const out = html(
        createElement(Steps, {
          steps,
          current: 1,
          currentLabel: "Waiting for the nurse",
          variant,
          label: "Where you are",
        }),
      );
      expect(out, variant).toContain('aria-label="Where you are"');
      expect(out, variant).toMatch(/aria-current="step"(?:(?!<\/li>)[\s\S])*Waiting for the nurse/);
      expect(out, variant).toContain(", done");
      expect(out, variant).not.toMatch(/pw-(?:critical|caution|stable)/);
    }
  });
});

describe("Set 8 · health and money cards", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const back = {
    title: "In an emergency",
    rows: [
      { label: "Allergies", value: "Penicillin" },
      { label: "Conditions", value: "Asthma", hidden: true },
    ],
  };

  it("an id card turns with a real button, hides its back from readers, and keeps hidden rows hidden", () => {
    const out = html(
      createElement(IdCard, {
        label: "Health card",
        brand: "Tether",
        number: "TT-4821 0093",
        holder: "Amina Nakato",
        back,
        revealLabel: "Show conditions",
        turnLabels: ["Turn over", "Turn back"],
      }),
    );
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain("Turn over");
    expect(out).toMatch(/aria-hidden="true"[^>]*class="[^"]*rotate-y-180/);
    expect(out).toContain("Show conditions");
    expect(out).not.toContain("Asthma");
    expect(out).toContain("motion-reduce:");
  });

  it("a receipt is never red and reads label then amount", () => {
    const out = html(
      createElement(Receipt, {
        title: "Payment received",
        amount: "UGX 20,000",
        facts: [{ label: "Receipt", value: "R 0042", mono: true }],
        lines: [{ label: "Clinic visit", amount: "UGX 20,000" }],
        total: { label: "Total", amount: "UGX 20,000" },
        method: { label: "Paid by", value: "MTN MoMo" },
      }),
    );
    expect(out).toContain('aria-label="Payment received"');
    expect(out).toMatch(/Clinic visit<\/dt>.*UGX 20,000<\/dd>/);
    expect(out).toContain("R 0042");
    expect(out).not.toMatch(/pw-(?:critical|caution|emergency)/);
  });

  it("the current plan says so in words, not only an edge", () => {
    const out = html(
      createElement(PlanCard, {
        name: "Plus Care",
        material: "plus-care",
        price: "UGX 25,000",
        period: "a month",
        features: ["Reminders for your medicines"],
        current: true,
        currentLabel: "Your plan",
      }),
    );
    expect(out).toContain("Your plan");
    expect(out).toContain("Plus Care");
  });
});

describe("Set 8 · PatientBand", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const base = {
    name: "Joseph Ssemanda",
    identifiers: [
      { label: "MRN", value: "MUL-0193-007" },
      { label: "Tether", value: "TT-1190 4471" },
    ],
    ageSex: "66 y · Male",
    allergy: { label: "Allergies", words: "Not recorded", tone: "caution" as const },
    weight: { label: "Weight", value: "Not weighed", tone: "caution" as const },
    summary: "Joseph Ssemanda, 66 years, male. Allergies not recorded. Not weighed.",
  };

  it("reads its summary first, names itself, and shows two identifiers", () => {
    const out = html(createElement(PatientBand, base));
    expect(out.indexOf(base.summary)).toBeLessThan(out.indexOf("MUL-0193-007"));
    expect(out).toMatch(/aria-labelledby="[^"]+"/);
    expect(out).toContain("TT-1190 4471");
  });

  it("shows the date of birth with age, the family name in capitals, and +N more in the strip", () => {
    const out = html(
      createElement(PatientBand, {
        ...base,
        name: { family: "Ssemanda", given: "Joseph" },
        born: { label: "Born", date: "14-Mar-1960", age: "66y" },
        allergy: {
          label: "Allergies",
          items: [{ text: "Penicillin" }, { text: "Sulfonamides" }, { text: "Ibuprofen" }],
        },
        moreLabel: (n: number) => `+${n} more`,
        variant: "strip",
      }),
    );
    expect(out).toContain("Born 14-Mar-1960 (66y)");
    expect(out).toMatch(/<span class="uppercase">Ssemanda<\/span>, Joseph/);
    expect(out).toContain("+1 more");
    expect(out).not.toContain("Ibuprofen");
  });

  it("allergies and weight are always shown, in words with their icon, in every variant", () => {
    for (const variant of ["bar", "band", "strip"] as const) {
      const out = html(createElement(PatientBand, { ...base, variant }));
      expect(out, variant).toContain("Not recorded");
      expect(out, variant).toContain("Not weighed");
      expect(out, variant).toContain("<svg");
    }
  });
});

describe("Set 8 · care mode", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const items = [
    {
      key: "a",
      kind: "dose" as const,
      label: "Metformin",
      at: "08:00",
      note: "As on your pharmacy label",
      done: true,
      word: "Taken 08:05",
    },
    {
      key: "b",
      kind: "check" as const,
      label: "Blood sugar check",
      at: "13:00",
      done: false,
      word: "Missed",
    },
  ];

  it("each tick is a named toggle, and a missed dose is grey words, never red or amber", () => {
    const out = html(
      createElement(CarePlan, {
        label: "Today's plan",
        items,
        onToggle: () => {},
        progressText: "1 of 2 done",
        tickLabel: (i, d) => (d ? `Untick ${i.label}` : `Tick ${i.label}, ${i.at}`),
      }),
    );
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain('aria-label="Tick Blood sugar check, 13:00"');
    expect(out).toContain("Missed");
    expect(out).not.toMatch(/pw-(?:critical|caution|emergency|stable)/);
    expect(out).not.toMatch(/\d+\s?mg\b/);
  });

  it("the day strip and mood picker are radio groups with one tab stop", () => {
    const days = html(
      createElement(DayStrip, {
        label: "Day",
        value: "2026-12-02",
        onValueChange: () => {},
        days: [
          { iso: "2026-12-01", weekday: "MON", day: "1", label: "Monday 1 December" },
          { iso: "2026-12-02", weekday: "TUE", day: "2", label: "Tuesday 2 December", today: true },
        ],
      }),
    );
    expect(days).toContain('role="radiogroup"');
    expect(days.match(/tabindex="0"/g)).toHaveLength(1);
    const mood = html(
      createElement(MoodPicker, {
        label: "How are you today?",
        value: null,
        onValueChange: () => {},
        options: [
          { value: "good", label: "Good" },
          { value: "okay", label: "Okay" },
          { value: "low", label: "Low" },
        ],
      }),
    );
    expect(mood).toContain('role="radiogroup"');
    expect(mood).not.toMatch(/pw-(?:critical|caution|stable)/);
  });

  it("the week says each day in words; rings and the danger hero carry their meaning", () => {
    const week = html(
      createElement(WeekTrack, {
        label: "This week",
        dayLabels: ["M", "T", "W", "T", "F", "S", "S"],
        dayNames: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        today: 1,
        rows: [
          {
            key: "m",
            kind: "dose",
            label: "Metformin",
            days: ["done", "missed", "ahead", "ahead", "ahead", "ahead", "off"],
          },
        ],
        words: { done: "done", missed: "missed", off: "nothing planned", ahead: "to come" },
      }),
    );
    expect(week).toMatch(/Tuesday(?:<!-- -->)?, (?:<!-- -->)?missed/);
    expect(html(createElement(ProgressRing, { value: 0.5, label: "3 of 6 done" }))).toContain(
      'role="img"',
    );
    const danger = html(
      createElement(TodayCard, { kicker: "Danger", title: "Sugar 2.6 at 07:40", tone: "danger" }),
    );
    expect(danger).toContain('role="alert"');
  });
});

describe("Set 8 · danger interrupts", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("the reading and the now card are announced; red always carries words", () => {
    const reading = html(
      createElement(DangerReading, {
        value: "2.6",
        unit: "mmol/L",
        status: "Very low",
        headline: "Your sugar is very low",
      }),
    );
    expect(reading).toContain('role="alert"');
    expect(reading).toContain("Very low");
    const now = html(
      createElement(
        CareCard,
        { level: "now", heading: "Get help now" } as ComponentProps<typeof CareCard>,
        "Call 112.",
      ),
    );
    expect(now).toContain('role="alert"');
    expect(now).toContain("Get help now");
    const today = html(
      createElement(
        CareCard,
        { level: "today", heading: "Call your nurse today" } as ComponentProps<typeof CareCard>,
        "x",
      ),
    );
    expect(today).not.toContain('role="alert"');
    expect(today).not.toMatch(/pw-(?:emergency|critical)/);
  });

  it("signs are real checkboxes with words; help actions are links or buttons", () => {
    const signs = html(
      createElement(SignsCheck, {
        title: "Any of these, right now?",
        signs: [{ key: "c", label: "Confused or very sleepy" }],
        selected: ["c"],
        onToggle: () => {},
      }),
    );
    expect(signs).toContain('role="checkbox"');
    expect(signs).toContain('aria-checked="true"');
    const help = html(
      createElement(HelpActions, {
        label: "Get help",
        actions: [{ key: "call", label: "Call 112", href: "tel:112", icon: "!", tone: "danger" }],
      }),
    );
    expect(help).toContain('href="tel:112"');
  });

  it("self-care steps always offer help, the timer is a timer, and the calm panel is never red", () => {
    const step = html(
      createElement(SelfCareStep, {
        step: "Step 1 of 3",
        title: "Eat or drink something sweet",
        action: "Done",
        worse: "I feel worse",
      }),
    );
    expect(step).toContain("I feel worse");
    expect(step).not.toMatch(/pw-(?:emergency|critical)/);
    expect(
      html(createElement(RecheckTimer, { text: "14:59", value: 1, label: "15 minutes left" })),
    ).toContain('role="timer"');
    const calm = html(
      createElement(
        CalmPanel,
        { heading: "You are not alone" } as ComponentProps<typeof CalmPanel>,
        "Talk to someone.",
      ),
    );
    expect(calm).not.toMatch(/pw-(?:emergency|critical|caution)/);
    expect(calm).not.toContain('role="alert"');
  });
});

describe("Set 8 · readings", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const JW = {
    in: "in target",
    high: "above target",
    low: "too low",
    danger: "very high",
  } as const;

  it("a tile carries the engine's words with its icon; a missing reading says so", () => {
    const out = html(
      createElement(ReadingTile, {
        name: "Sugar",
        value: "6.2",
        unit: "mmol/L",
        judgement: "in",
        words: "In target",
        week: [7.4, null, 6.5, 6.2],
        band: { lo: 4, hi: 7 },
      }),
    );
    expect(out).toContain("In target");
    expect(out).toContain("<svg");
    const none = html(
      createElement(ReadingTile, { name: "Pulse", value: "—", line: "No reading yet" }),
    );
    expect(none).not.toMatch(/pw-(?:stable|caution|critical)/);
  });

  it("the chart is a table for screen readers, and outside points carry a ring", () => {
    const out = html(
      createElement(ReadingChart, {
        label: "Sugar, this week",
        unit: "mmol/L",
        days: ["Mon", "Tue"],
        series: [{ name: "Sugar", values: [7.4, 6.2], judged: ["high", "in"] }],
        band: { lo: 4, hi: 7 },
        grid: [4, 7],
        legend: { target: "Target", outside: "Outside target" },
        judgementWords: JW,
      }),
    );
    expect(out).toMatch(/<table class="sr-only">/);
    expect(out).toMatch(/7\.4(?:<!-- -->)?, (?:<!-- -->)?above target/);
    expect(out).toMatch(/r="7"[^>]*stroke-pw-caution-text|stroke-pw-caution-text[^>]*r="7"/);
  });

  it("the chart is one tab stop with a polite live region for the day it shows", () => {
    const out = html(
      createElement(ReadingChart, {
        label: "Sugar, this week",
        unit: "mmol/L",
        days: ["Mon", "Tue"],
        series: [{ name: "Sugar", values: [7.4, 6.2], judged: ["high", "in"] }],
        grid: [4, 7],
        legend: { target: "Target", outside: "Outside target" },
        judgementWords: JW,
      }),
    );
    expect(out).toMatch(/tabindex="0" role="group" aria-label="Sugar, this week"/);
    expect(out).toContain('aria-live="polite"');
  });

  it("the live check is a polite status; the diary is a real table with words in every cell", () => {
    expect(
      html(createElement(ReadingCheck, { judgement: "high", words: "Above target" })),
    ).toContain('role="status"');
    const diary = html(
      createElement(SugarDiary, {
        label: "Sugar diary",
        unit: "mmol/L",
        slots: ["Before bfast"],
        days: ["Mon 1", "Tue 2"],
        cells: [[{ value: "7.4", judged: "high" }], [null]],
        judgementWords: JW,
        empty: "Not measured",
      }),
    );
    expect(diary).toContain('scope="row"');
    expect(diary).toContain("above target");
    expect(diary).toContain("Not measured");
  });
});

describe("Set 8 · VitalInput", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  it("is a labelled group; each number is named with its unit and uses a number keypad", () => {
    const out = html(
      createElement(VitalInput, {
        label: "Blood pressure",
        unit: "mmHg",
        hint: "Sit still first",
        parts: [
          { key: "t", label: "Top", digits: 3, value: "148", onChange: () => {} },
          { key: "b", label: "Bottom", digits: 3, value: "92", onChange: () => {} },
        ],
      }),
    );
    expect(out).toMatch(/role="group" aria-labelledby="[^"]+" aria-describedby="[^"]+"/);
    expect(out).toContain('aria-label="Top, mmHg"');
    expect(out).toContain('inputMode="numeric"');
    expect(out).not.toMatch(/pw-(?:stable|caution|critical)/);
  });
});

describe("Set 8 · booking", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("the flow says its step in words, and who it is for is a radio group with one tab stop", () => {
    const head = html(
      createElement(FlowHeader, {
        step: 2,
        of: 4,
        stepText: "Step 2 of 4",
        title: "How do you want to come?",
      }),
    );
    expect(head).toContain("Step 2 of 4");
    expect(head).toMatch(/<h1[^>]*>How do you want to come\?<\/h1>/);
    const who = html(
      createElement(WhoPicker, {
        label: "Who is this visit for?",
        value: "me",
        onValueChange: () => {},
        people: [
          { id: "me", name: "Amina Nakato" },
          { id: "g", name: "Grace Atim" },
        ],
      }),
    );
    expect(who).toContain('role="radiogroup"');
    expect(who.match(/tabindex="0"/g)).toHaveLength(1);
  });

  it("a path not for this person is shown, not pressable, and says why; Change links are named", () => {
    const off = html(
      createElement(PathCard, {
        title: "Come today",
        line: "Seen in turn",
        off: "For your own visit only.",
      }),
    );
    expect(off).toContain('aria-disabled="true"');
    expect(off).toContain("For your own visit only.");
    expect(off).not.toContain("<a ");
    const review = html(
      createElement(ReviewList, {
        title: "Check your visit",
        rows: [
          {
            label: "Day",
            value: "Thursday 4 December",
            change: { href: "/day", label: "Change the day", text: "Change" },
          },
        ],
      }),
    );
    expect(review).toContain('aria-label="Change the day"');
    const withWho = html(
      createElement(ReviewList, {
        title: "Check your visit",
        person: {
          initials: "AN",
          name: "Amina Nakato",
          change: { href: "/who", label: "Change who the visit is for", text: "Change" },
        },
        rows: [],
      }),
    );
    expect(withWho).toContain("Amina Nakato");
    expect(withWho).toContain('aria-label="Change who the visit is for"');
    expect(
      html(createElement(BookedHeader, { words: "You're booked", day: "Thursday 4 December" })),
    ).toContain('role="status"');
  });
});

describe("Set 8 · symptom pickers", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("a danger sign is a toggle that reads its urgency in words", () => {
    const out = html(
      createElement(SignTiles, {
        label: "Danger signs",
        signs: [{ key: "s", label: "Snake bite" }],
        selected: [],
        onToggle: () => {},
        srNote: ", Get help now",
      }),
    );
    expect(out).toContain('aria-pressed="false"');
    expect(out).toMatch(/Snake bite<\/span><span class="sr-only">, Get help now/);
  });

  it("an area tile says how many are chosen in words; a symptom marks get help now with its word", () => {
    const grid = html(
      createElement(AreaGrid, {
        label: "Where is the problem?",
        areas: [
          { key: "a", label: "Breathing & chest", icon: createElement("svg"), chosen: "2 chosen" },
        ],
        onOpen: () => {},
      }),
    );
    expect(grid).toContain("2 chosen");
    const row = html(
      createElement(SymptomRow, {
        label: "Snake bite",
        selected: true,
        onToggle: () => {},
        urgent: "Emergency",
        children: createElement("p", null, "follow-up"),
      } as ComponentProps<typeof SymptomRow>),
    );
    expect(row).toContain('aria-pressed="true"');
    expect(row).toContain("Emergency");
    expect(row).toContain("follow-up");
    const closed = html(
      createElement(SymptomRow, {
        label: "Snake bite",
        selected: false,
        onToggle: () => {},
        children: createElement("p", null, "follow-up"),
      } as ComponentProps<typeof SymptomRow>),
    );
    expect(closed).not.toContain("follow-up");
  });

  it("a follow-up is a fieldset of real radios with the question as its legend", () => {
    const out = html(
      createElement(FollowUp, {
        question: "Can you speak normally?",
        options: [
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ],
        value: "no",
        onValueChange: () => {},
      }),
    );
    expect(out).toMatch(/<fieldset[^>]*><legend[^>]*>Can you speak normally\?<\/legend>/);
    expect(out.match(/type="radio"/g)).toHaveLength(2);
    expect(out).toMatch(/<input(?=[^>]*value="no")(?=[^>]*checked="")[^>]*>/);
    expect(out).not.toMatch(/<input(?=[^>]*value="yes")(?=[^>]*checked="")[^>]*>/);
  });
});

describe("Set 9 · ward plan and bed board", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const layout = baysAndRooms({ w: 42, h: 32 });
  const words = Object.fromEntries(
    BED_STATES.map((s) => [s.code, { label: s.label, short: s.short }]),
  ) as ComponentProps<typeof WardPlan>["words"];
  const beds = { [layout.beds[0]!.key]: "occupied", [layout.beds[1]!.key]: "out" } as const;

  it("the plan names every bed with its state word, and is one tab stop", () => {
    const out = html(
      createElement(WardPlan, { label: "Plan", layout, beds, words, onSelect: () => {} }),
    );
    expect(out).toContain(`aria-label="${layout.beds[0]!.label}, Occupied"`);
    expect(out).toContain(`aria-label="${layout.beds[1]!.label}, Out of service"`);
    expect(out).toContain(`aria-label="${layout.beds[2]!.label}, Free"`);
    expect(out.match(/role="button"/g)).toHaveLength(layout.beds.length);
    expect(out.match(/tabindex="0"/g)).toHaveLength(1);
    for (const r of layout.rooms) expect(out).toContain(r.name);
  });

  it("a plan with no chooser is a picture of beds, not buttons", () => {
    const out = html(createElement(WardPlan, { label: "Plan", layout, beds, words }));
    expect(out).not.toContain('role="button"');
    expect(out).not.toContain("tabindex");
  });

  it("a bed tile is a toggle that says its state in words", () => {
    const out = html(
      createElement(BedGrid, {
        groups: [
          { key: "a", label: "Bay A", beds: [{ key: "b1", label: "B1", state: "cleaning" }] },
        ],
        words,
        selected: "b1",
      }),
    );
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain("Cleaning");
  });

  it("the legend filters with toggles and counts in figures", () => {
    const out = html(
      createElement(BedLegend, {
        label: "Bed state",
        items: [{ state: "free", label: "Free", count: 3 }],
        value: ["free"],
        onValueChange: () => {},
      }),
    );
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain(">3<");
  });

  it("a need with no free bed says so in words", () => {
    const out = html(
      createElement(NeedFinder, {
        label: "Free beds",
        needs: [{ key: "o2", label: "With wall oxygen", beds: [] }],
        noneText: "None free",
      }),
    );
    expect(out).toContain("None free");
  });

  it("occupancy is a figure and words; the bar is decoration", () => {
    const out = html(
      createElement(OccupancyBar, {
        figure: "9 of 17",
        words: "beds occupied",
        items: [{ state: "occupied", label: "Occupied", count: 9 }],
      }),
    );
    expect(out).toContain("9 of 17");
    expect(out).toMatch(/<div aria-hidden="true"/);
  });

  it("a bed state is a workflow state: never red, amber or green", () => {
    const src = readFileSync("components/tether-kit/ward.tsx", "utf8");
    expect(src).not.toMatch(/pw-(?:critical|caution|stable|emergency)/);
  });
});

describe("Set 9 · prescribing", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

  it("a fact not recorded says so, dashed; an allergy is amber with its mark", () => {
    const out = html(
      createElement(RxFacts, {
        label: "What the dose depends on",
        facts: [
          { key: "k", label: "No creatinine result", tone: "gap" },
          { key: "a", label: "Allergies: Cephalosporins (rash)", tone: "caution" },
        ],
      }),
    );
    expect(out).toContain("No creatinine result");
    expect(out).toContain("border-dashed");
    expect(out).toMatch(/bg-pw-caution-tint[^>]*><svg/);
  });

  it("no regimen: the dashed box says so, and there is nothing to choose", () => {
    const res = resolveRegimens(drugById("ceftriaxone")!, { ageYears: 40, weight: null });
    const out = html(
      createElement(RegimenPick, {
        label: "Regimens",
        options: [],
        value: null,
        onValueChange: () => {},
        empty: res.note!,
      }),
    );
    expect(res.regimens).toHaveLength(0);
    expect(out).toContain("No verified regimen yet: type the dose.");
    expect(out).not.toContain('type="radio"');
  });

  it("a signed regimen is a real radio with its dose", () => {
    const out = html(
      createElement(RegimenPick, {
        label: "Regimens",
        options: [
          { id: "r", title: "Severe hypoglycaemia, with IV access", dose: "150 mL of 10%" },
        ],
        value: "r",
        onValueChange: () => {},
        empty: "",
      }),
    );
    expect(out).toContain("<legend");
    expect(out).toMatch(/<input(?=[^>]*type="radio")(?=[^>]*checked="")[^>]*>/);
    expect(out).toContain("150 mL of 10%");
  });

  it("a change from the regimen is struck through, and read as was and now", () => {
    const out = html(
      createElement(ChangedFrom, {
        label: "Changed from the regimen",
        edits: [{ field: "Dose", from: "150 mL", to: "200 mL" }],
        wasWord: "was",
        nowWord: "now",
      }),
    );
    expect(out).toMatch(/<del[^>]*><span class="sr-only">was <\/span>150 mL<\/del>/);
    expect(out).toMatch(/<ins[^>]*><span class="sr-only">now <\/span>200 mL<\/ins>/);
    expect(out).toContain('role="status"');
  });

  it("a check says its outcome in words beside its mark", () => {
    const out = html(
      createElement(RxCheck, {
        outcome: "stop",
        outcomeWord: "Stop and check",
        title: "Allergy",
        proposed: "proposed",
        message: "Allergy record matches.",
      }),
    );
    expect(out).toMatch(/<svg[^>]*>.*<\/svg>Stop and check/);
    expect(out).toContain("proposed");
  });

  it("the other checks are one row of counts by word; not checked is dashed", () => {
    const out = html(
      createElement(CheckRest, {
        label: "The other checks",
        items: [
          { key: "a", word: "Passed", title: "Allergy", message: "No match." },
          { key: "d", word: "Passed", title: "Duplicate", message: "None." },
          {
            key: "i",
            word: "Not checked",
            title: "Interactions",
            message: "Not signed yet.",
            gap: true,
          },
        ],
      }),
    );
    expect(out).toContain('aria-label="The other checks"');
    expect(out).toMatch(/>2<\/span><span>Passed</);
    expect(out).toMatch(/border-dashed[^>]*><span[^>]*>1<\/span><span>Not checked</);
    expect(out).toContain('aria-haspopup="dialog"');
  });

  it("the sentence and the rate are live; a line is a list item", () => {
    expect(html(createElement(WillRead, { label: "Will read", text: "X" }))).toContain(
      'aria-live="polite"',
    );
    expect(
      html(createElement(RateReadout, { items: [{ label: "Rate", value: "125", unit: "mL/h" }] })),
    ).toContain('aria-live="polite"');
    expect(html(createElement(RxLine, { text: "X" }))).toMatch(/^<li/);
  });

  it("the formulary is a small table per class: three rows, the chosen one filled, the rest behind a menu", () => {
    const drugs = ["a", "b", "c", "d", "e"].map((id) => ({
      id,
      name: `Drug ${id}`,
      stock: { text: "In stock" },
    }));
    const out = html(
      createElement(DrugList, {
        label: "Medicines",
        columns: { medicine: "Medicine", reference: "Formulary", stock: "Stock" },
        groups: [{ key: "c", label: "Class", drugs, more: "2 more" }],
        selected: "e",
      }),
    );
    expect(out).toContain("<table");
    expect(out.match(/<tr /g)?.length).toBe(4);
    expect(out).toMatch(/data-on="true"[^>]*>.*Drug e/);
    expect(out).not.toContain("Drug c<");
    expect(out).toContain('aria-pressed="true"');
    expect(out).toMatch(/aria-haspopup="menu"[^>]*>2 more/);
  });

  it("prescribing uses no red", () =>
    expect(readFileSync("components/tether-kit/rx.tsx", "utf8")).not.toMatch(
      /pw-(?:critical|emergency)/,
    ));
});

describe("Set 9 · triage desk", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const clinical = /pw-(?:critical|caution|stable|emergency)/;

  it("a level is its swatch and its word on its own CSO-owned tint", () => {
    const out = html(
      createElement(LevelTag, { level: 2 } as ComponentProps<typeof LevelTag>, "L2 · Orange"),
    );
    expect(out).toContain('data-level="2"');
    expect(out).toContain("bg-pw-triage-2-tint text-pw-triage-2-text");
    expect(out).toContain("bg-pw-triage-2-edge");
    expect(out).toContain("L2 · Orange");
  });

  it("the level tokens are kit-only, in the prototype palette light and dark, and used only by triage.tsx", () => {
    const palette = JSON.parse(readFileSync("docs/tether-kit/palettes/jacaranda.json", "utf8"));
    for (const theme of ["light", "dark"])
      for (const n of [1, 2, 3, 4, 5])
        for (const part of ["tint", "text", "edge"])
          expect(palette[theme][`triage-${n}-${part}`], `${theme} ${n} ${part}`).toBeTruthy();
    for (const f of readdirSync("components/tether-kit").filter(
      (n) => /\.tsx?$/.test(n) && n !== "triage.tsx",
    ))
      expect(readFileSync(join("components/tether-kit", f), "utf8"), f).not.toContain("pw-triage-");
  });

  it("a flagged vital is amber with its mark and the engine's word, a critical one too; not recorded is dashed", () => {
    for (const tone of ["borderline", "abnormal", "critical"] as const) {
      const out = html(createElement(VitalVerdict, { tone, word: "Abnormal · NEWS +2" }));
      expect(out).toContain("bg-pw-caution-tint text-pw-caution-text");
      expect(out).toContain("<svg");
      expect(out).not.toMatch(/pw-(?:critical|emergency)/);
    }
    const missing = html(createElement(VitalVerdict, { tone: "missing", word: "Not recorded" }));
    expect(missing).toContain("border-dashed");
    expect(missing).not.toMatch(clinical);
    expect(html(createElement(VitalVerdict, { tone: "normal", word: "Normal" }))).not.toMatch(
      clinical,
    );
  });

  it("the engine's words flow through: a life threat is L1, and each vital gets the engine's label", () => {
    const input = {
      context: {
        ageYears: 40,
        pregnancy: "not_pregnant" as const,
        reproductiveAgeFemale: false,
        spo2Scale2Enabled: false,
      },
      vitals: {
        systolicBp: 120,
        diastolicBp: 80,
        pulse: 80,
        respiratoryRate: 16,
        spo2: 98,
        temperature: 37,
        bloodGlucose: null,
        oxygen: "air" as const,
        consciousness: "A" as const,
      },
      lifeThreatFlags: { unresponsive: true },
    };
    const result = runTriage(input);
    expect(result.level).toBe(1);
    const iv = interpretVitals(input.vitals, result);
    const out = html(createElement(VitalVerdict, { tone: iv.pulse.tone, word: iv.pulse.label }));
    expect(out).toContain(iv.pulse.label);
  });

  it("a life threat raises the one red alarm, announced; none ticked shows no red", () => {
    const props = {
      ask: "Right now?",
      threats: [{ code: "unresponsive", label: "Unresponsive" }],
      none: false,
      noneLabel: "None of these",
      onChange: () => {},
      alarm: { title: "L1 · Red. Do not finish triage.", line: "Open resus now." },
    };
    const calm = html(createElement(ThreatCheck, { ...props, value: [] }));
    expect(calm).not.toContain('role="alert"');
    expect(calm).not.toMatch(clinical);
    const alarm = html(createElement(ThreatCheck, { ...props, value: ["unresponsive"] }));
    expect(alarm).toContain('role="alert"');
    expect(alarm).toContain("bg-pw-emergency text-pw-on-emergency");
    expect(alarm).toContain("L1 · Red. Do not finish triage.");
  });

  it("the outcome waits in words, then shows two recommendations and the rest in a Popover", () => {
    const wait = html(
      createElement(TriageOutcome, { level: null, waiting: "The level appears once …" }),
    );
    expect(wait).toContain("border-dashed");
    expect(wait).toContain("The level appears once …");
    const recs = ["a", "b", "c", "d"].map((k) => ({ key: k, text: `Do ${k}` }));
    const out = html(
      createElement(TriageOutcome, {
        level: 3,
        levelWord: "L3 · Yellow",
        recommendations: recs,
        waiting: "",
        moreLabel: "+2 more",
      }),
    );
    expect(out).toContain("Do a");
    expect(out).toContain("Do b");
    expect(out).not.toContain("Do c");
    expect(out).toContain('aria-haspopup="dialog"');
    expect(out).toContain("+2 more");
  });

  it("your level: toggles, the chosen one pressed with a tick, the engine's marked Suggested", () => {
    const out = html(
      createElement(LevelPick, {
        label: "Your level",
        levels: [2, 3, 4, 5].map((l) => ({ level: l as 2 | 3 | 4 | 5, word: `L${l}` })),
        value: 4,
        suggested: 3,
        suggestedWord: "Suggested",
        onChange: () => {},
      }),
    );
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(out).toContain("data-[on]:bg-pw-triage-4-tint");
    expect(out).toContain("Suggested");
    expect(out).not.toContain("L1");
  });

  it("the line: waiting is workflow (ink, never red, amber or green), rows are named, done has no bar", () => {
    const out = html(
      createElement(TriageQueue, {
        label: "Triage",
        groups: [
          {
            key: "first",
            label: "Look at first",
            people: [
              {
                id: "1",
                name: "Sample One",
                meta: "F · 30",
                why: { text: "Desk: Chest symptoms", flag: true },
                wait: { minutes: 40, text: "40 min", since: "since 08:00" },
                action: { label: "Triage" },
              },
              {
                id: "2",
                name: "Sample Two",
                meta: "M · 50",
                wait: { minutes: 0, text: "08:30", bar: false },
                level: { level: 3, word: "L3 · Yellow" },
              },
            ],
          },
        ],
      }),
    );
    expect(out).toContain('aria-label="Triage: Sample One"');
    expect(out).toContain("text-pw-ink font-semibold");
    expect(out).not.toMatch(clinical);
    expect(out.match(/width:/g)).toHaveLength(1);
    expect(html(createElement(NextUp, { label: "Next up", name: "Sample One" }))).toContain(
      'data-surface="band"',
    );
  });

  it("the blood pressure class follows the reading: its class filled with its flag, a word and a mark", () => {
    const classes = ["low", "normal", "elevated", "htn", "severe"].map((k) => ({
      key: k,
      word: k,
      tone: (k === "normal" ? "in" : "flag") as "in" | "flag",
    }));
    const out = html(createElement(BpClass, { label: "Class", classes, value: "htn" }));
    expect(out.match(/aria-current="true"/g)).toHaveLength(1);
    expect(out).toContain('data-tone="flag"');
    expect(out).toContain("bg-pw-caution-tint text-pw-caution-text");
    expect(out).toContain("<svg");
    expect(out).not.toContain("pw-critical");
    expect(out).not.toContain("pw-emergency");
    const ok = html(createElement(BpClass, { label: "Class", classes, value: "normal" }));
    expect(ok).toContain("bg-pw-stable-tint text-pw-stable-text");
    expect(ok).not.toContain("pw-caution");
    expect(html(createElement(BpClass, { label: "Class", classes, value: null }))).not.toContain(
      "aria-current",
    );
    const bodies = html(
      createElement(BpClass, {
        label: "Class",
        classes,
        value: null,
        schemes: [
          { value: "a", label: "Body A" },
          { value: "b", label: "Body B" },
        ],
        scheme: "b",
        schemeLabel: "Classification",
        note: "Draft",
      }),
    );
    expect(bodies).toContain("Classification");
    expect(bodies).toContain("Draft");
  });

  it("the GCS: three parts side by side, each its score and words; the chosen fills with its flag; the sum", () => {
    const parts = [
      {
        key: "e",
        label: "Eye",
        short: "E",
        options: [4, 3, 2, 1].map((n) => ({ score: n, word: `e${n}` })),
      },
      {
        key: "v",
        label: "Verbal",
        short: "V",
        options: [5, 4, 3, 2, 1].map((n) => ({ score: n, word: `v${n}` })),
      },
      {
        key: "m",
        label: "Motor",
        short: "M",
        options: [6, 5, 4, 3, 2, 1].map((n) => ({ score: n, word: `m${n}` })),
      },
    ];
    const best: Record<string, number> = { e: 4, v: 5, m: 6 };
    const judge = (k: string, n: number) => (n === best[k] ? "in" : "flag") as "in" | "flag";
    const props = {
      label: "GCS",
      parts,
      totalLabel: "Total",
      placeholder: "Choose",
      onChange: () => {},
      judge,
    };
    const out = html(
      createElement(GcsInput, { ...props, value: { e: 4, v: 4, m: 6 }, totalTone: "flag" }),
    );
    expect(out.match(/role="combobox"/g)).toHaveLength(3);
    expect(out).toContain("@[28rem]/gcs:grid-cols-3");
    expect(out).toContain("v4");
    expect(out).toContain(">14<");
    expect(out).toContain("/15");
    expect(out).toContain("E4 V4 M6");
    expect(out.match(/data-tone="flag"/g)).toHaveLength(2);
    expect(out.match(/data-tone="in"/g)).toHaveLength(2);
    expect(out).not.toContain("pw-critical");
    expect(out).not.toContain("pw-emergency");
    const part = html(createElement(GcsInput, { ...props, value: { e: 4 } }));
    expect(part).not.toContain("E4 V");
    expect(part).toContain(">–<");
    expect(part.match(/>Choose</g)).toHaveLength(2);
  });

  it("other indicators: the engine's numbers as tiles, a flagged one amber with a mark, an unjudged one plain", () => {
    const out = html(
      createElement(IndicatorTiles, {
        label: "Other indicators",
        items: [
          {
            key: "si",
            label: "Shock index",
            value: "0.95",
            tone: "flag",
            word: "Occult shock",
            caption: "Pulse ÷ systolic",
          },
          { key: "q", label: "qSOFA", value: "1/3", tone: "in", word: "Negative" },
          { key: "map", label: "MAP", value: "113", unit: "mmHg" },
          {
            key: "pp",
            label: "Pulse pressure",
            value: null,
            unit: "mmHg",
            tone: "flag",
            word: "Narrow",
          },
        ],
      }),
    );
    expect(out).toContain('aria-label="Other indicators"');
    expect(out.match(/data-tone="flag"/g)).toHaveLength(1);
    expect(out.match(/data-tone="in"/g)).toHaveLength(1);
    expect(out).toContain("Occult shock");
    expect(out).not.toContain("Narrow");
    expect(out).toContain("bg-pw-caution-tint");
    expect(out).not.toContain("pw-critical");
  });

  it("what set a level: the engine's reasons and each parameter's band, a row that added points amber", () => {
    const out = html(
      createElement(LevelWhy, {
        title: "What set L2",
        reasons: ["Reason one"],
        rows: [
          { key: "pulse", label: "Pulse", band: "HR 118 = +2", points: 2 },
          { key: "temp", label: "Temperature", band: "T 37 = 0", points: 0 },
        ],
        totalLabel: "NEWS2",
        total: 2,
      }),
    );
    expect(out).toContain("Reason one");
    expect(out.match(/data-added/g)).toHaveLength(1);
    expect(out).toContain("+2");
    expect(out).toContain("HR 118 = +2");
    expect(out).toContain("<svg");
    expect(out).not.toContain("pw-critical");
  });

  it("the send button carries where to: the main action and a named menu, the reason under the pair", () => {
    const out = html(
      createElement(
        SendSplit,
        {
          onSend: () => {},
          menuLabel: "Change where to send",
          items: [{ label: "Clinic A" }],
          disabledReason: "Still needed: pulse",
        } as unknown as ComponentProps<typeof SendSplit>,
        "Send to Clinic A",
      ),
    );
    expect(out).toContain("Send to Clinic A");
    expect(out).toContain('aria-label="Change where to send"');
    expect(out).toContain('aria-disabled="true"');
    expect(out).toContain("Still needed: pulse");
  });

  it("a flagged vital fills its frame amber; the words stay in its check", () => {
    const parts = [{ key: "p", label: "Pulse", value: "128", onChange: () => {} }];
    const out = html(
      createElement(VitalInput, {
        label: "Pulse",
        unit: "/min",
        compact: true,
        flagged: true,
        parts,
      }),
    );
    expect(out).toContain("data-flagged");
    expect(out).toContain("bg-pw-caution-tint");
    const calm = html(
      createElement(VitalInput, { label: "Pulse", unit: "/min", compact: true, parts }),
    );
    expect(calm).not.toContain("pw-caution");
  });

  it("a compact vital is one short row: smaller numbers, part labels hidden but still spoken", () => {
    const out = html(
      createElement(VitalInput, {
        label: "Blood pressure",
        unit: "mmHg",
        compact: true,
        parts: [
          { key: "s", label: "Systolic", value: "", onChange: () => {} },
          { key: "d", label: "Diastolic", value: "", onChange: () => {} },
        ],
      }),
    );
    expect(out).toContain("min-h-12");
    expect(out).toContain("text-[1.375rem]");
    expect(out).not.toContain("text-[2.75rem]");
    expect(out).toContain('aria-label="Systolic, mmHg"');
  });

  it("the person card: a profile header, the code in mono, each fact led by its label, the wait a figure", () => {
    const out = html(
      createElement(TriagePerson, {
        name: "Sample One",
        meta: "Female · 30",
        code: "TK-1",
        facts: [
          { label: "Why", value: "Desk: Chest symptoms" },
          { label: "Waiting", value: "8", unit: "min", figure: true, caption: "since 08:33" },
        ],
      }),
    );
    expect(out).toContain("bg-pw-surface-2");
    expect(out).toContain("Sample One");
    expect(out).toContain("text-[1.375rem]");
    expect(out).toContain("font-mono");
    expect(out).toContain("since 08:33");
    expect(out).not.toMatch(clinical);
  });
});

describe("Set 9 · Tier 4 · monitoring charts: drawn from the payload, named in words, nothing flagged", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const src = readFileSync("components/tether-kit/chart.tsx", "utf8");
  const full = monitoringFixture("full");
  const card = <K extends string>(p: typeof full, kind: K) =>
    p.charts.find((c) => c.kind === kind)!;
  const ORIGINS = { clerking: "At clerking", nursing: "Nursing entry" };

  it("the graphs never move: no animation, and no transition but the card's chevron", () => {
    expect(src).not.toMatch(/animate-/);
    expect(src.match(/transition-(?!none)/g)?.length).toBe(1);
  });

  it("NEWS2 over its bands: the emergency band is the one red, with its label; the graph is named by a sentence", () => {
    const b = card(full, "observations").body as Extract<
      (typeof full.charts)[number],
      { kind: "observations" }
    >["body"];
    const out = html(
      createElement(TimeChart, {
        name: "NEWS2",
        label: "NEWS2 over time: latest 1 at 06:00, down from 5 at 23:00.",
        unit: "",
        now: full.now,
        origins: ORIGINS,
        bands: news2Bands(b.bands),
        points: b.news2.map((p) => ({ at: p.at, value: p.total, origin: p.origin })),
      }),
    );
    const sparks = html(
      createElement(VitalSparks, {
        label: "Each vital sign",
        span: chartSpan(
          b.news2.map((p) => p.at),
          full.now,
        ),
        origins: ORIGINS,
        items: b.strips,
        letters: {
          label: "Consciousness (ACVPU)",
          items: b.consciousness.map((c) => ({ at: c.at, text: c.value, origin: c.origin })),
        },
      }),
    );
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="NEWS2 over time: latest 1 at 06:00, down from 5 at 23:00."');
    expect(out.match(/fill-pw-critical-tint/g)).toHaveLength(1);
    expect(out).toContain("emergency response");
    expect(sparks).toContain('data-strip="rr"');
    expect(sparks).toContain("data-letters");
    expect(sparks).not.toMatch(/pw-critical/);
    expect(out).toContain("fill-pw-ink"); // the clerking set is an ink dot
    expect(out).toContain('aria-live="polite"');
    expect(news2Bands(b.bands).find((x) => x.label.includes("1–4"))).toMatchObject({
      lo: 0.5,
      hi: 4.5,
    });
  });

  it("a reference line is amber, dashed and labelled, and no value is coloured for crossing it", () => {
    const t = card(full, "temperature").body as Extract<
      (typeof full.charts)[number],
      { kind: "temperature" }
    >["body"];
    const out = html(
      createElement(TimeChart, {
        name: "Temperature",
        label: "Temperature",
        unit: "°C",
        now: full.now,
        origins: ORIGINS,
        references: [t.reference],
        points: t.points.map((p) => ({
          ...p,
          shape: p.site === "core" ? ("square" as const) : ("circle" as const),
        })),
      }),
    );
    expect(out).toContain('stroke-dasharray="4 4"');
    expect(out).toContain("stroke-pw-caution-text");
    expect(out).toContain("to verify");
    expect(out).not.toMatch(/pw-critical|pw-stable/);
    expect(out).toContain("<rect"); // the rectal reading is a square
  });

  it("blank is not zero: a gap breaks the balance and shows a ring; not measured is said in words", () => {
    const f = card(full, "fluid_balance").body as Extract<
      (typeof full.charts)[number],
      { kind: "fluid_balance" }
    >["body"];
    const chart = html(
      createElement(FluidChart, {
        body: f,
        label: "Fluid in and out by hour",
        words: {
          name: "In and out by hour",
          in: "In",
          out: "Out",
          running: "Running balance",
          noEntry: "No entry this hour",
          underway: "Hour under way",
          unit: "mL",
        },
      }),
    );
    expect(chart).toContain("data-gap");
    expect(chart.match(/<path/g)!.length).toBeGreaterThanOrEqual(2); // the line breaks at 03:00
    const urine = html(
      createElement(UrineChart, {
        body: f,
        label: "Urine",
        words: {
          name: "Urine",
          unit: "mL/h",
          notMeasuredShort: "NM",
          notMeasured: "Not measured",
          notRecorded: "Not recorded",
        },
      }),
    );
    expect(urine).toContain("data-not-measured");
    // Nothing is flagged unless the caller asks (the plan's rule); asked, a flag is amber with its mark.
    expect(urine).not.toContain("data-flagged");
    const flagged = html(
      createElement(UrineChart, {
        body: f,
        label: "Urine",
        flag: (h) => h.urineOut !== null && h.urineOut < (f.urineReference?.mlPerHour ?? 0),
        words: {
          name: "Urine",
          unit: "mL/h",
          notMeasuredShort: "NM",
          notMeasured: "Not measured",
          notRecorded: "Not recorded",
          flagged: "Below the reference",
        },
      }),
    );
    expect(flagged).toContain("data-flagged");
    expect(flagged).toContain("data-flag");
    expect(flagged).toContain("fill-pw-caution-text");
    expect(flagged).not.toMatch(/pw-critical/);
    expect(urine).toContain("data-reference");
    expect(urine).toContain("threshold, to verify");
    const none = card(monitoringFixture("noweight"), "fluid_balance").body as typeof f;
    expect(
      html(
        createElement(UrineChart, {
          body: none,
          label: "Urine",
          words: {
            name: "Urine",
            unit: "mL/h",
            notMeasuredShort: "NM",
            notMeasured: "Not measured",
            notRecorded: "Not recorded",
          },
        }),
      ),
    ).not.toContain("data-reference");
    const table = html(
      createElement(FluidTable, {
        body: f,
        words: {
          caption: "Fluid balance",
          hour: "Hour",
          intake: "Intake",
          output: "Output",
          ivHead: (l) => ({ label: `IV: ${l.label}`, plan: "Plan" }),
          oral: "Oral",
          urine: "Urine",
          other: "Other",
          totalIn: "Total in",
          totalOut: "Total out",
          running: "Running balance",
          net: "Net balance",
          unit: "mL",
          notMeasured: "Not measured",
          notRecorded: "not recorded",
          noEntry: "No entry this hour",
          underway: "Hour under way",
          now: "now",
          total: "24-hour total",
          sign: "Sign",
        },
        initials: (h) => (h.gap ? null : "S1"),
        urineFlag: (h) => (h.urineOut !== null && h.urineOut < 29 ? "Below 29 mL/h" : null),
      }),
    );
    expect(table).toContain("Not measured");
    expect(table).toContain('<span class="sr-only">No entry this hour</span>');
    expect(table).toContain("<tfoot");
    // Like the paper intake-and-output chart: the groups head their columns, a blank hour is one hatched band
    // with its words, the day's balance sits on the band, and nothing is flagged.
    expect(table.match(/scope="colgroup"/g)).toHaveLength(2);
    expect(table).toMatch(/data-gap=""[^]*?repeating-linear-gradient[^]*?No entry this hour/);
    expect(table).toContain("bg-pw-band");
    expect(table).toContain("data-initials");
    expect(table).toMatch(
      /bg-pw-caution-tint text-pw-caution-text[^>]*>(?:(?!<\/td>).)*data-flagged/s,
    );
    expect(table).toContain("Below 29 mL/h");
    expect(table).not.toMatch(/pw-(?:critical|stable|emergency)/); // a flag is amber, never red or green
  });

  it("the empty state is words, never a flat line", () => {
    const out = html(createElement(ChartEmpty, { title: "NEWS2", text: "No entries yet." }));
    expect(out).toContain("No entries yet.");
    expect(out).not.toContain("<svg");
  });

  it("the MAR is workflow: cool tags with the payload's words, never red, amber or green", () => {
    const m = card(full, "mar").body as Extract<
      (typeof full.charts)[number],
      { kind: "mar" }
    >["body"];
    const out = html(
      createElement(MarGrid, {
        body: m,
        words: {
          caption: "MAR",
          prescription: "Prescription",
          times: "Due times",
          nothingDue: "Nothing due",
        },
      }),
    );
    expect(out).toContain("Awaiting co-sign");
    expect(out).toContain("Omitted (declined when woken)");
    expect(out).toContain("@max-[40rem]/mar:hidden");
    expect(out).not.toMatch(/pw-(?:critical|caution|stable|emergency)/);
    // Like the paper chart: the hours under their day, a filled box per dose, a running fluid one bar.
    expect(out).toContain('scope="colgroup"');
    expect(out).toContain('data-state="given"');
    const signed = html(
      createElement(MarGrid, {
        body: m,
        words: {
          caption: "MAR",
          prescription: "Medicine",
          times: "Due times",
          nothingDue: "Nothing due",
          by: "Recorded by",
        },
        initials: (_r, c) => (c.state === "given" ? { by: "S1" } : null),
      }),
    );
    expect(signed).toContain("data-initials");
    expect(signed).toContain("Recorded by S1");
    expect(out).not.toContain("data-initials"); // no initials unless the caller gives them
    expect(out).toMatch(/colSpan="\d+"[^>]*>(?:(?!<\/td>).)*data-state="running"/s);
  });

  it("a monitor card says what opened it and folds its chart behind a named button", () => {
    const out = html(
      createElement(
        MonitorCard,
        {
          name: "Fluid balance",
          state: "Hourly",
          openedBy: "Opened by: Ringer's lactate",
          showLabel: "Show chart",
          hideLabel: "Hide chart",
        } as unknown as ComponentProps<typeof MonitorCard>,
        "body",
      ),
    );
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain("Show chart");
    expect(out).toMatch(/<div id="[^"]+" hidden=""/);
  });
});

describe("Set 9 · Tier 4 · clerking desk: the engines decide, workflow stays cool, a flag says its level", () => {
  const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
  const clinical = /pw-(?:critical|caution|stable|emergency)/;
  const cat = CLERKING_CATALOGUE;
  const yn = { yes: "Yes", no: "No" };

  it("the steps carry the status engine's words, aria-current and no clinical colour", () => {
    const h = emptyClerkingHistory();
    const st = sectionStatuses({
      cat,
      history: h,
      linked: linkedAnswers(cat, h.complaints),
      sex: "male",
      allergyConfirmedThisVisit: false,
      exam: "open",
      missing: ["req.impression", "req.plan"],
    });
    const steps = SECTIONS.map((x) => ({
      id: x.id,
      num: x.num,
      short: x.short,
      ...st[x.id],
      status: st[x.id].text,
    }));
    const out = html(
      createElement(ClerkSteps, {
        label: "Sections",
        groups: [{ key: "h", label: "History", steps }],
        current: "systems",
        onPick: () => {},
        count: `${doneCount(st)} of 10 done`,
        stepOf: (n, t, short) => `Step ${n} of ${t} · ${short}`,
      }),
    );
    expect(out).toContain('aria-current="step"');
    expect(out).toContain("Required"); // the complaint, empty
    expect(out).toContain("Not started");
    expect(out).toContain("Step 3 of 10 · Systems");
    expect(out).not.toMatch(clinical);
  });

  it("a chosen chip has aria-pressed and a tick; the yes and no is two pressed buttons or the linked words", () => {
    const chip = html(
      createElement(
        AnswerChip,
        { selected: true, onPress: () => {} } as ComponentProps<typeof AnswerChip>,
        "Lower back",
      ),
    );
    expect(chip).toContain('aria-pressed="true"');
    expect(chip).toContain("<svg");
    const row = html(
      createElement(YesNoRow, { label: "Fever", value: "no", words: yn, onAnswer: () => {} }),
    );
    expect(row.match(/aria-pressed=/g)).toHaveLength(2);
    const linked = html(
      createElement(YesNoRow, {
        label: "Chest pain",
        value: undefined,
        words: yn,
        linked: "Yes, in complaint",
        onAnswer: () => {},
      }),
    );
    expect(linked).toContain("Yes, in complaint");
    expect(linked).not.toContain("aria-pressed");
  });

  it("the scale is amber only at or above the signed reference, with its mark", () => {
    const words = { none: "Not scored", of: (n: number) => `${n} out of 10` };
    const at = (value: number, cautionFrom: number | null) =>
      html(
        createElement(ScaleStrip, {
          label: "Severity",
          value,
          cautionFrom,
          words,
          onPick: () => {},
        }),
      );
    expect(at(7, 7)).toMatch(/pw-caution/);
    expect(at(7, 7)).toContain("7 out of 10");
    expect(at(6, 7)).not.toMatch(clinical);
    expect(at(10, null)).not.toMatch(clinical);
    expect(at(6, 7)).toContain('role="radiogroup"');
  });

  it("flags come from the engine over the signed catalogue; urgent is red with its word, none says so", () => {
    const h = chestPainVariant();
    const badges = toBadges(
      evaluateFlags(cat, {
        history: h,
        linked: linkedAnswers(cat, h.complaints),
        patient: { ageYears: three3.ageYears, sex: three3.sex },
        settings: { outbreakMode: false },
        medicines: [],
        allergies: { status: "not_recorded", items: [] },
        news2: null,
        signoff: CLERKING_SIGNOFF,
      }),
      true,
    );
    expect(badges.some((b) => b.level === "urgent")).toBe(true);
    const words = {
      empty: "Nothing flagged so far.",
      urgent: "Urgent",
      caution: "Needs attention",
      restricted: "Restricted",
    };
    const out = html(createElement(ClerkFlags, { title: "Flags", badges, words }));
    expect(out).toContain('data-level="urgent"');
    expect(out).toContain("bg-pw-critical-tint");
    expect(out).toContain(", Urgent");
    for (const b of badges) expect(out).toContain(b.label);
    expect(html(createElement(ClerkFlags, { title: "Flags", badges: [], words }))).toContain(
      "Nothing flagged so far.",
    );
  });

  it("the note marks the current block, and a NEWS2 point is its number", () => {
    const note = html(
      createElement(NoteBlocks, {
        title: "Note",
        blocks: [
          { key: "patient", head: "Patient", text: "A" },
          { key: "history", head: "History", text: "B" },
        ],
        current: "history",
        words: {
          edit: "Edit text",
          edited: "Edited, will not update",
          undo: "Undo edits",
          empty: "None",
        },
      }),
    );
    expect(note).toMatch(/data-block="history" aria-current="true"/);
    expect(note).not.toMatch(clinical);
    const v = html(
      createElement(RailVitals, {
        vitals: [{ key: "t", label: "Temperature", value: "32.5", unit: "°C", points: 3 }],
        words: { missing: "Not recorded", points: (n) => `${n} NEWS2 points` },
      }),
    );
    expect(v).toContain("3 NEWS2 points");
    expect(v).toContain("bg-pw-critical-tint");
  });
});
