// Builds the Tether Kit page (staff kit; rules in docs/tether-kit/RULEBOOK.md). Writes, under <out>:
//   tether-kit.html         the page shell: fonts, React from the CDN, the bundle
//   components/bundle.js    one classic script: the kit, the page (scripts/tether-kit/site.tsx) and its sample data
//   components/bundle.css   Tailwind compiled over components/tether-kit/kit.css for the kit and the page
// Run from the repo root:  node scripts/tether-kit/build-previews.mjs <out>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build } from "esbuild";

if (!process.argv[2]) throw new Error("usage: node scripts/tether-kit/build-previews.mjs <out>");
const OUT = resolve(process.argv[2]);
const ROOT = process.cwd();
// A second argument builds another page: "parts" (every part, live) or "doctor" (a doctor's dashboard).
// "library" is the library edition: the general parts and the upgrades (docs/tether-kit/CATALOGUE.md).
const PAGES = {
  parts: { file: "parts", root: "PartsSite", html: "tether-parts.html", title: "Tether Parts" },
  doctor: {
    file: "doctor",
    root: "DoctorSite",
    html: "tether-doctor.html",
    title: "Doctor Dashboard",
  },
  doctor2: {
    file: "doctor2",
    root: "Doctor2Site",
    html: "tether-doctor2.html",
    title: "Doctor Desk",
  },
  // The ward desk embeds the clerking desk (and with it the prescribing tool).
  ward: {
    file: "ward",
    root: "WardSite",
    html: "tether-ward.html",
    title: "Ward Doctor Desk",
    scan: ["clerk", "rx", "desk", "lab-request", "lab-print"],
  },
  // The clerking plan opens the prescribing tool, so its classes are scanned too.
  clerk: {
    file: "clerk",
    root: "ClerkSite",
    html: "tether-clerk.html",
    title: "Clerking Desk",
    scan: ["rx"],
  },
  rx: { file: "rx", root: "RxSite", html: "tether-rx.html", title: "Prescribing" },
  ticket: { file: "ticket", root: "TicketSite", html: "tether-ticket.html", title: "Visit Ticket" },
  // The pharmacy and lab desks share one frame (desk-frame.tsx), drawn the way the ward desk is.
  pharmacy: {
    file: "pharmacy",
    root: "PharmacySite",
    html: "tether-pharmacy.html",
    title: "Pharmacy Desk",
    scan: ["desk"],
  },
  lab: {
    file: "lab",
    root: "LabSite",
    html: "tether-lab.html",
    title: "Lab Desk",
    scan: ["desk"],
  },
  // The lab manual renders the lab desk's own pages and parts as its figures, so it scans the lab files too.
  manual: {
    file: "lab-manual",
    root: "LabManualSite",
    html: "tether-lab-manual.html",
    title: "Tether Labs Manual",
    scan: ["desk", "lab"],
  },
  // The cards workbench and the card library draw the cards (cards/) in the desk frame, with the lab's print preview.
  cards: {
    file: "cards-site",
    root: "CardsSite",
    html: "tether-cards.html",
    title: "Cards",
    scan: ["desk", "cards/", "lab-print", "lab-request-print"],
  },
  cardlib: {
    file: "cardlib-site",
    root: "CardLibrarySite",
    html: "tether-cardlib.html",
    title: "Medical card components",
    scan: ["desk", "cards/", "lab-print", "lab-request-print"],
  },
  library: {
    file: "library",
    root: "LibrarySite",
    html: "tether-library.html",
    title: "Tether Library",
  },
};
const PAGE = PAGES[process.argv[3]] ?? {
  file: "site",
  root: "Site",
  html: "tether-kit.html",
  title: "Tether Kit",
};

const SHIMS = {
  react: "module.exports = window.React;",
  "react-dom": "module.exports = window.ReactDOM;",
  "react/jsx-runtime": `const R = window.React;
const jsx = (type, props, key) => R.createElement(type, key === undefined ? props : { ...props, key });
module.exports = { jsx, jsxs: jsx, jsxDEV: jsx, Fragment: R.Fragment };`,
};
const globals = {
  name: "globals",
  setup(b) {
    b.onResolve(
      { filter: /^(react|react-dom|react\/jsx-runtime|react\/jsx-dev-runtime)$/ },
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
const entry = `import { ${PAGE.root} as Root } from "./scripts/tether-kit/${PAGE.file}";
window.ReactDOM.createRoot(document.getElementById("root")).render(window.React.createElement(Root));`;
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
  loader: { ".md": "text" },
  logLevel: "warning",
  plugins: [globals],
});
let bundle = js.outputFiles[0].text;
if (/<\/script|<!--/i.test(bundle))
  bundle = bundle.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "\\x3C!--");
mkdirSync(join(OUT, "components"), { recursive: true });
writeFileSync(join(OUT, "components/bundle.js"), bundle);

const kitCss = readFileSync(join(ROOT, "components/tether-kit/kit.css"), "utf8");
const monoCss = readFileSync(join(ROOT, "scripts/tether-kit/mono.css"), "utf8");
const input = `@import "tailwindcss" source(none);\n${kitCss}\n${monoCss}\nbody { margin: 0; background: var(--tk-bg); }\n`;
const compiler = await compile(input, { base: ROOT, onDependency() {} });
const scanner = new Scanner({
  sources: [
    { base: join(ROOT, "components/tether-kit"), pattern: "**/*.{ts,tsx}", negated: false },
    { base: join(ROOT, "scripts/tether-kit"), pattern: `${PAGE.file}*.tsx`, negated: false },
    ...(PAGE.scan ?? []).map((f) => ({
      base: join(ROOT, "scripts/tether-kit"),
      pattern: `${f}*.tsx`,
      negated: false,
    })),
  ],
});
const css = compiler.build(scanner.scan());
writeFileSync(join(OUT, "components/bundle.css"), css.replace(/<\/style/gi, "<\\/style"));

writeFileSync(
  join(OUT, PAGE.html),
  `<title>${PAGE.title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="components/bundle.css">
<div id="root"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>
<script src="components/bundle.js"></script>
`,
);
process.stdout.write(
  `bundle.js ${(bundle.length / 1024).toFixed(0)} KB · bundle.css ${(css.length / 1024).toFixed(0)} KB → ${OUT}\n`,
);
