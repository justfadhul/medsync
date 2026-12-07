// Builds the Tether kit's live previews for the Tether Tide design system (docs/tether-kit/gate-a-proposal.md,
// D-TK-08). Writes, under <out>/components/:
//   bundle.js   one classic script: window.TetherKit = { ...the kit, demos } over window.React / ReactDOM 18
//   bundle.css  Tailwind compiled for the kit and the demos; every --pw-* token reads the design system's own
//               token of the same name, so a token edited on the page reaches the previews
//   <Name>/preview.html and <Name>/README.md  one card per demo, guidance from docs/tether-kit/components/
// With --page it also writes <out>/tether-kit.html, the Tether Kit prototype page in the prototype palette.
// Run from the repo root:  node scripts/tether-kit/build-previews.mjs <out> [--page]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";

const OUT = resolve(process.argv[2] ?? "");
if (!process.argv[2]) throw new Error("usage: node scripts/tether-kit/build-previews.mjs <out>");
const ROOT = process.cwd();
const SET = { 1: "Set 1 · Actions and labels" };
const CARDS = {
  Button: { set: 1, height: 420 },
  IconButton: { set: 1, height: 160 },
  Tag: { set: 1, height: 260 },
  Card: { set: 1, height: 300 },
};

// ─── bundle.js ───────────────────────────────────────────────────────────────────────────────────────
const SHIMS = {
  react: "module.exports = window.React;",
  "react-dom": "module.exports = window.ReactDOM;",
  "react/jsx-runtime": `const R = window.React;
const jsx = (type, props, key) => R.createElement(type, key === undefined ? props : { ...props, key });
module.exports = { jsx, jsxs: jsx, jsxDEV: jsx, Fragment: R.Fragment };`,
  "next/link": `const R = window.React;
module.exports = R.forwardRef(function Link({ href, prefetch, replace, scroll, ...rest }, ref) {
  return R.createElement("a", { ...rest, ref, href: typeof href === "string" ? href : String(href?.pathname ?? "#") });
});`,
};
const globals = {
  name: "globals",
  setup(b) {
    b.onResolve(
      { filter: /^(react|react-dom|react\/jsx-runtime|react\/jsx-dev-runtime|next\/link)$/ },
      (a) => ({
        path: a.path === "react/jsx-dev-runtime" ? "react/jsx-runtime" : a.path,
        namespace: "shim",
      }),
    );
    b.onLoad({ filter: /.*/, namespace: "shim" }, (a) => ({
      contents: SHIMS[a.path],
      loader: "js",
    }));
  },
};
const entry = `import * as kit from "@/components/tether-kit";
import { CATALOG } from "@/supabase/functions/_shared/symptom-catalog/catalog.v0.1";
import { classify, dangerSigns, searchItems, t, visibleCategories, visibleItems } from "@/supabase/functions/_shared/symptom-catalog/classify";
import { TIER_LABEL_KEY } from "@/supabase/functions/_shared/symptom-catalog/types";
import { baysAndRooms, highDependency, openWard } from "@/lib/wards/presets";
import { BED_STATES, NEEDS, SERVICES, SETTABLE_STATES, freeByNeed, roomOfBed, stateCounts } from "@/supabase/functions/_shared/ward-layout";
import { PRESCRIBE_COPY } from "@/content/prescribing";
import { BAND_WORD, classById, DRUGS, drugById, formularyBrowse, isFluid, REFERENCE_TAG_WORD, referenceTag, resolveRegimens } from "@/lib/prescribing/formulary";
import { stockLineWords } from "@/lib/prescribing/pharmacy";
import { needingAnswer, OUTCOME_WORD, planChecks, verifyAnswers } from "@/lib/prescribing/plan-checks";
import { CHECK_REASONS, COURSE_WORD, DILUENTS, durationWords, INFUSION_OVER, PURPOSE_WORD, EDIT_FIELD_WORD, fluidRate, FREQUENCY_WORD, OVERRIDE_REASONS, regimenEdits, ROUTE_WORD, willRead } from "@/lib/prescribing/plan-rx";
import { runTriage } from "@/lib/triage/engine";
import { interpretVitals } from "@/lib/triage/interpret";
import { recommend } from "@/lib/triage/recommend";
import { ACUITY_TIERS, MEOWS, PULSE_PRESSURE_NARROW_FRACTION, QSOFA, SHOCK_INDEX } from "@/lib/triage/constants";
import { ADULT_BP_CLINICAL } from "@/lib/triage/reference/catalog";
import { LIFE_THREAT_DISCRIMINATORS } from "@/lib/triage/discriminators";
import { engineContext, projectFloor, recheckDueAt, triageOrder } from "@/lib/clinic-floor/model";
import { busyMorning } from "@/lib/clinic-floor/fixture";
import { deskFlag, draftInput, hm, levelTxt, mins, NEEDED, num, THREATS, toVisit, whoOf } from "@/components/clinic-floor/shared";
import { FLOOR } from "@/content/clinic-floor/floor";
import { fill } from "@/content/lab-workspace-v2";
import { COLOUR_WORD } from "@/lib/workspace/words";
import { monitoringFixture } from "@/app/styleguide/monitoring/_lib/fixture";
import { EMPTY_GRAPH_TEXT, NO_WEIGHT_TEXT, URINE_REFERENCE_LABEL } from "@/lib/emr/charts/payload";
import { formatClock, formatHourSpan } from "@/lib/emr/charts/scale";
import { plural as chartPlural, trendWords } from "@/components/emr/chart/graphs/words";
import { CLERKING_CATALOGUE, CLERKING_SIGNOFF } from "@/lib/clerking/load";
import { appliesTo, ASSOCIATED, isRestricted, rosSystemsFor } from "@/lib/clerking/catalogue";
import { addComplaint, applyProp, durationText, emptyEntry, emptyHistory, nothingElse, removeComplaint, setDuration, setFlag, setRos, stepCount, toggleAnswer, updateComplaint, updateRosDetail } from "@/lib/clerking/answers";
import { evaluateFlags, toBadges } from "@/lib/clerking/flags";
import { compose, lc as clerkLc, SECTION_BLOCK, symptomSentence } from "@/lib/clerking/compose";
import { doneCount, SECTIONS, sectionStatuses, systemStatuses } from "@/lib/clerking/status";
import { linkedAnswers, rosAnswer } from "@/lib/clerking/linkage";
import { scoreNews2 } from "@/lib/triage/scoring/news2";
import { allergies as clerkAllergies, chestPainVariant, header as clerkHeader, medicines as clerkMedicines, patient as clerkPatient, patientThree3, THREE3_VITALS } from "@/tests/clerking/three3";
import { demos } from "./scripts/tether-kit/previews";
import { ActivityIcon, ArrowRightIcon, BabyIcon, BandageIcon, BoneIcon, BrainIcon, CircleDotIcon, DropletIcon, EarIcon, EyeIcon, GaugeIcon, HandIcon, HeartIcon, MoonIcon, ScanFaceIcon, SpeechIcon, ThermometerIcon, WindIcon, BedDoubleIcon, CalendarIcon, CalendarPlusIcon, ClockIcon, DoorOpenIcon, EllipsisIcon, MapPinIcon, PlusIcon, SearchIcon, SendIcon, SirenIcon, PencilIcon, Trash2Icon, XIcon, PlayIcon, ListOrderedIcon, FlagIcon, MessageSquareQuoteIcon, AccessibilityIcon, HistoryIcon, CheckIcon, DropletsIcon, FlaskConicalIcon } from "lucide-react";
const icons = { ActivityIcon, ArrowRightIcon, BabyIcon, BandageIcon, BoneIcon, BrainIcon, CircleDotIcon, DropletIcon, EarIcon, EyeIcon, GaugeIcon, HandIcon, HeartIcon, MoonIcon, ScanFaceIcon, SpeechIcon, ThermometerIcon, WindIcon, BedDoubleIcon, CalendarIcon, CalendarPlusIcon, ClockIcon, DoorOpenIcon, EllipsisIcon, MapPinIcon, PlusIcon, SearchIcon, SendIcon, SirenIcon, PencilIcon, Trash2Icon, XIcon, PlayIcon, ListOrderedIcon, FlagIcon, MessageSquareQuoteIcon, AccessibilityIcon, HistoryIcon, CheckIcon, DropletsIcon, FlaskConicalIcon };
window.TetherKit = { ...kit, demos, icons, clerk: { cat: CLERKING_CATALOGUE, signoff: CLERKING_SIGNOFF, ASSOCIATED, isRestricted, rosSystemsFor, addComplaint, applyProp, durationText, emptyEntry, emptyHistory, nothingElse, removeComplaint, setDuration, setFlag, setRos, stepCount, toggleAnswer, updateComplaint, updateRosDetail, appliesTo, evaluateFlags, toBadges, compose, lc: clerkLc, SECTION_BLOCK, symptomSentence, doneCount, SECTIONS, sectionStatuses, systemStatuses, linkedAnswers, rosAnswer, scoreNews2, fixture: { allergies: clerkAllergies, chestPainVariant, header: clerkHeader, medicines: clerkMedicines, patient: clerkPatient, patientThree3, vitals: THREE3_VITALS } }, charts: { monitoringFixture, EMPTY_GRAPH_TEXT, NO_WEIGHT_TEXT, URINE_REFERENCE_LABEL, formatClock, formatHourSpan, plural: chartPlural, trendWords }, symptoms: { CATALOG, classify, dangerSigns, searchItems, t, visibleCategories, visibleItems, TIER_LABEL_KEY }, wards: { baysAndRooms, highDependency, openWard, BED_STATES, NEEDS, SERVICES, SETTABLE_STATES, freeByNeed, roomOfBed, stateCounts }, rx: { stockLineWords,  DILUENTS, INFUSION_OVER, PURPOSE_WORD, PRESCRIBE_COPY, BAND_WORD, classById, DRUGS, drugById, formularyBrowse, isFluid, REFERENCE_TAG_WORD, referenceTag, resolveRegimens, needingAnswer, OUTCOME_WORD, planChecks, verifyAnswers, CHECK_REASONS, COURSE_WORD, durationWords, EDIT_FIELD_WORD, fluidRate, FREQUENCY_WORD, OVERRIDE_REASONS, regimenEdits, ROUTE_WORD, willRead }, triage: { ADULT_BP_CLINICAL, MEOWS, PULSE_PRESSURE_NARROW_FRACTION, QSOFA, SHOCK_INDEX, runTriage, interpretVitals, recommend, ACUITY_TIERS, LIFE_THREAT_DISCRIMINATORS, engineContext, FLOOR, fill, COLOUR_WORD, busyMorning, projectFloor, recheckDueAt, triageOrder, deskFlag, draftInput, hm, levelTxt, mins, NEEDED, num, THREATS, toVisit, whoOf } };`;
const js = await build({
  stdin: { contents: entry, resolveDir: ROOT, loader: "tsx" },
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
  target: "es2020",
  jsx: "automatic",
  tsconfig: join(ROOT, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
  plugins: [globals],
});
let bundle = js.outputFiles[0].text;
if (/<\/script|<!--/i.test(bundle))
  bundle = bundle.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "\\x3C!--");
const header = {
  format: 4,
  namespace: "TetherKit",
  components: Object.keys(CARDS).map((name) => ({ name })),
};
mkdirSync(join(OUT, "components"), { recursive: true });
writeFileSync(
  join(OUT, "components/bundle.js"),
  `/* @ds-bundle: ${JSON.stringify(header)} */\n${bundle}`,
);

// ─── bundle.css ──────────────────────────────────────────────────────────────────────────────────────
const tokens = readFileSync("apps/tether-site/app/pw-tokens.css", "utf8");
const themeInline = /@theme inline \{[\s\S]*?\n\}/.exec(tokens)[0];
const names = [...new Set([...tokens.matchAll(/^\s+--pw-([a-z0-9-]+):/gm)].map((m) => m[1]))];
const map = names.map((n) => `  --pw-${n}: var(--${n});`).join("\n");
// Kit-only tokens the product's Tide does not carry yet: the five triage levels (CSO-owned values, copied from the
// product's acuity chips into the prototype palette). Light values stand in where a page sets no palette.
const palette0 = JSON.parse(readFileSync("docs/tether-kit/palettes/jacaranda.json", "utf8"));
const kitOnly = Object.keys(palette0.light).filter((k) => k.startsWith("triage-"));
const kitTheme = `@theme inline {\n${kitOnly.map((k) => `  --color-pw-${k}: var(--pw-${k});`).join("\n")}\n}`;
const kitMap = kitOnly.map((k) => `  --pw-${k}: var(--${k}, ${palette0.light[k]});`).join("\n");
const input = `@import "tailwindcss" source(none);
${themeInline}
${kitTheme}
@theme { --ease-expo-out: cubic-bezier(0.16, 1, 0.3, 1); }
:root {
${map}
${kitMap}
  --font-patient-web: var(--font-sans);
  --font-medsync-mono: var(--font-mono);
}
body { margin: 0; background: var(--bg); }
`;
const compiler = await compile(input, { base: ROOT, onDependency() {} });
const scanner = new Scanner({
  sources: [
    { base: join(ROOT, "components/tether-kit"), pattern: "**/*", negated: false },
    { base: join(ROOT, "scripts/tether-kit"), pattern: "previews.tsx", negated: false },
    // The kit page's live examples lay out their demos with a few utilities of their own.
    { base: join(ROOT, "scripts/tether-kit"), pattern: "kit-page.html", negated: false },
  ],
});
const css = compiler.build(scanner.scan());
writeFileSync(join(OUT, "components/bundle.css"), css.replace(/<\/style/gi, "<\\/style"));

// ─── one card per demo ───────────────────────────────────────────────────────────────────────────────
for (const [name, { set, height }] of Object.entries(CARDS)) {
  const dir = join(OUT, "components", name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "preview.html"),
    `<!-- @dsCard group="${SET[set]}" height=${height} -->
<div id="root"></div>
<script>
  ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(TetherKit.demos.${name}));
</script>
`,
  );
  const doc = join(ROOT, "docs/tether-kit/components", `${name}.md`);
  if (existsSync(doc)) writeFileSync(join(dir, "README.md"), readFileSync(doc, "utf8"));
}
// ─── the Tether Kit page (with --page) ───────────────────────────────────────────────────────────────
// The prototype's own page, dressed in the prototype palette (docs/tether-kit/palettes/jacaranda.json),
// light and dark, following the viewer's theme or the page's own toggle. The product's tokens are untouched.
if (process.argv.includes("--page")) {
  const palette = JSON.parse(readFileSync("docs/tether-kit/palettes/jacaranda.json", "utf8"));
  const vars = (theme) =>
    Object.entries(palette[theme])
      .map(([k, v]) => `--${k}: ${v};`)
      .join(" ");
  const tokens = [
    `:root { ${vars("light")} }`,
    `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${vars("dark")} color-scheme: dark; } }`,
    `:root[data-theme="dark"] { ${vars("dark")} color-scheme: dark; }`,
  ].join("\n");
  const page = readFileSync(join(ROOT, "scripts/tether-kit/kit-page.html"), "utf8")
    .replace("/*TOKENS*/", tokens)
    .replace("/*PALETTE*/", JSON.stringify(palette).replace(/</g, "\\u003c"));
  writeFileSync(join(OUT, "tether-kit.html"), page);
}
process.stdout.write(
  `bundle.js ${(bundle.length / 1024).toFixed(0)} KB · bundle.css ${(css.length / 1024).toFixed(0)} KB · ${Object.keys(CARDS).length} cards${process.argv.includes("--page") ? " · page" : ""} → ${OUT}\n`,
);
