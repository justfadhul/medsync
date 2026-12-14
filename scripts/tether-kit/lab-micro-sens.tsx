/**
 * Sensitivities at a glance: each isolate's susceptibility as one compact table (the culture card), the
 * Sensitivities view (every isolate with a read AST, filterable by organism and searchable), and the micro criticals
 * listed on the Criticals page so the lab chases every call in one place. Categories are interpretive results, not
 * the patient's state: neutral tags with the letter and the word, never red, amber or green.
 */
import type { AbId, Bp, Culture, Isolate, Method, OrgId, RowView } from "./lab-micro-data";
import { useState } from "react";
import { CheckIcon, EyeOffIcon, PhoneIcon } from "lucide-react";

import {
  Button,
  Code,
  cx,
  DataTable,
  ICON,
  NUM,
  SearchField,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { CARD, FilterChip, PeekHead, Related } from "./desk-parts";
import { ptMore, PTS, useLab } from "./lab-data";
import {
  ABS,
  bpFor,
  bpWords,
  ctxOf,
  org,
  ORGS,
  readPanel,
  SIR_WORD,
  SPEC_WORD,
  UNIT,
  whenWord,
} from "./lab-micro-data";

const releaseWord = (v: RowView) =>
  v.release ? "Reported" : v.row.release === false ? "Withheld" : "Suppressed";

/** Quiet group labels for the panel, in the order a report reads. */
const CLASSES: { name: string; abs: AbId[] }[] = [
  { name: "Penicillins", abs: ["amp", "amc", "tzp", "pen", "oxa"] },
  { name: "Cephalosporins", abs: ["cxm", "cro", "ctx", "caz", "fep", "fox"] },
  { name: "Carbapenems", abs: ["mem", "ipm", "etp"] },
  { name: "Aminoglycosides", abs: ["gen", "amk", "tob"] },
  { name: "Fluoroquinolones", abs: ["cip", "lvx", "pef"] },
  { name: "Others", abs: ["sxt", "nit", "chl", "ery", "cli", "van", "tcy", "rif"] },
];

/** The category's letter: fill weight only, R strongest; never a traffic-light hue. */
function CatChip({ k }: { k: string }) {
  const strong = k === "R" || k === "Pos";
  const mid = k === "I" || k === "SDD";
  return (
    <span
      className={cx(
        "cat-chip rounded-mark text-cap inline-flex h-5 shrink-0 items-center px-1.5 font-semibold",
        strong
          ? "bg-tk-ink text-tk-surface"
          : mid
            ? "border-tk-ink-2 text-tk-ink border"
            : "border-tk-line-strong text-tk-ink-2 border",
      )}
    >
      {k}
    </span>
  );
}

const RW = 96;
const RH = 18;
/**
 * The breakpoint ruler: R on the left, S on the right, the cut-offs marked and the value as a dot. A disk zone grows
 * to the right (bigger is more susceptible); an MIC is drawn on a doubling scale that falls to the right (lower is
 * more susceptible). Only drawn from a copied breakpoint.
 */
function Ruler({ b, m, raw, screen }: { b: Bp; m: Method; raw: number; screen: boolean }) {
  const [s, r] = m === "mic" ? b.mic! : b.disk!;
  const mid = (m === "mic" ? b.micMid : b.diskMid) ?? "I";
  const u = (q: number) => (m === "mic" ? -Math.log2(q) : q);
  const sEdge = u(s) - 0.5;
  const rEdge = r === null ? sEdge : u(r) + 0.5;
  const span = m === "mic" ? 2.5 : 7;
  const lo = Math.min(rEdge - span, u(raw) - 1);
  const hi = Math.max(sEdge + span, u(raw) + 1);
  const x = (q: number) => ((Math.min(hi, Math.max(lo, q)) - lo) / (hi - lo)) * RW;
  const unit = UNIT[m];
  const zones = [
    { from: 0, to: x(rEdge), label: r === null ? "" : screen ? "Pos" : "R", op: 0.3 },
    {
      from: x(rEdge),
      to: x(sEdge),
      label: mid === "none" || screen ? "" : mid,
      op: mid === "none" ? 0.06 : 0.16,
    },
    { from: x(sEdge), to: RW, label: screen ? "Neg" : "S", op: 0.05 },
  ];
  const cut =
    m === "mic"
      ? `S at ${s} ${unit} or less${r === null ? ", susceptible only" : `, R at ${r} ${unit} or more`}`
      : `S at ${s} ${unit} or more${r === null ? ", susceptible only" : `, R at ${r} ${unit} or less`}`;
  return (
    <svg
      width={RW}
      height={RH}
      viewBox={`0 0 ${RW} ${RH}`}
      role="img"
      aria-label={`${m === "mic" ? "MIC" : "Zone"} ${raw} ${unit} on the breakpoint scale: ${cut}`}
      className="text-tk-ink shrink-0"
    >
      {zones.map((z, k) =>
        z.to > z.from ? (
          <g key={k}>
            <rect
              x={z.from}
              y={3}
              width={z.to - z.from}
              height={RH - 6}
              fill="currentColor"
              fillOpacity={z.op}
            />
            {z.label && z.to - z.from >= 12 ? (
              <text
                x={(z.from + z.to) / 2}
                y={RH / 2 + 3}
                textAnchor="middle"
                className="fill-tk-ink-2"
                fontSize={8}
                fontWeight={600}
              >
                {z.label}
              </text>
            ) : null}
          </g>
        ) : null,
      )}
      {[rEdge, sEdge]
        .filter((e, k) => k === 1 || r !== null)
        .map((e, k) => (
          <line
            key={k}
            x1={x(e)}
            x2={x(e)}
            y1={1}
            y2={RH - 1}
            stroke="currentColor"
            strokeOpacity={0.7}
          />
        ))}
      <circle
        cx={x(u(raw))}
        cy={RH / 2}
        r={4}
        fill="currentColor"
        className="stroke-tk-surface"
        strokeWidth={1.5}
      />
    </svg>
  );
}

function AstRow({ c, iso, v, report }: { c: Culture; iso: Isolate; v: RowView; report?: boolean }) {
  const b = bpFor(iso.org, v.row.ab, ctxOf(c.type));
  const m = v.row.method;
  const n = Number(v.row.raw);
  const drawn = !!b && !!bpWords(b, m);
  const k = v.read.screen ? (v.read.screen === "positive" ? "Pos" : "Neg") : v.cat;
  const word = v.read.screen
    ? (v.read.screenWord ?? (v.read.screen === "positive" ? "Detected" : "Not detected"))
    : v.cat
      ? SIR_WORD[v.cat]
      : (v.read.why ?? "No breakpoint set");
  return (
    <li
      className={cx(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 py-1 @md:py-0",
        report
          ? "@md:grid-cols-[minmax(0,1fr)_4rem_6rem_auto_minmax(0,8rem)]"
          : "@md:grid-cols-[minmax(0,1fr)_4rem_6rem_auto_minmax(0,6.5rem)_1rem]",
      )}
    >
      <span className="text-ui text-tk-ink [overflow-wrap:anywhere]">{ABS[v.row.ab].name}</span>
      <span className={cx("text-ui text-tk-ink text-right", NUM)}>
        {v.row.raw || "–"} <span className="text-cap text-tk-ink-3">{UNIT[m]}</span>
      </span>
      <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 @md:contents">
        {drawn && v.row.raw && Number.isFinite(n) ? (
          <Ruler b={b!} m={m} raw={n} screen={!!v.read.screen} />
        ) : (
          <span className="text-cap text-tk-ink-3">No breakpoint set</span>
        )}
        {k ? <CatChip k={k} /> : <span />}
        <span className="text-cap text-tk-ink-2 min-w-0">
          {word}
          {v.row.hand?.cat ? `, by hand: ${v.row.hand.why}` : ""}
        </span>
        {report ? null : (
          <span
            title={releaseWord(v)}
            className={cx(
              "text-cap ml-auto inline-flex items-center gap-1 @md:ml-0",
              v.release ? "text-tk-ink" : "text-tk-ink-3",
            )}
          >
            {v.release ? (
              <CheckIcon {...ICON} className="size-3.5" />
            ) : (
              <EyeOffIcon {...ICON} className="size-3.5" />
            )}
            <span className="@md:sr-only">{releaseWord(v)}</span>
          </span>
        )}
      </span>
    </li>
  );
}

/** The key to the release marker on the AST rows. */
export function AstLegend() {
  return (
    <span className="text-cap text-tk-ink-3 inline-flex flex-wrap items-center gap-x-1.5">
      <CheckIcon {...ICON} className="size-3.5" /> reported
      <EyeOffIcon {...ICON} className="ml-1.5 size-3.5" /> suppressed or withheld
    </span>
  );
}

/**
 * One isolate's panel: a row per antibiotic grouped by class, each with its value, the breakpoint ruler, the
 * category as letter and word, and whether it reaches the clinician.
 */
export function AstPanel({
  c,
  i,
  report,
}: {
  c: Culture;
  i: Isolate;
  /** The report's table: only what the cascade reports, with no release marker. */
  report?: boolean;
}) {
  const views = readPanel(c, i).filter(
    (v) => (v.row.raw || v.row.hand?.cat) && (!report || v.release),
  );
  if (!views.length)
    return (
      <span className="text-cap text-tk-ink-3">
        {report ? "Nothing reported." : "Nothing read."}
      </span>
    );
  const groups = CLASSES.map((g) => ({
    name: g.name,
    rows: views.filter((v) => g.abs.includes(v.row.ab)),
  })).filter((g) => g.rows.length);
  return (
    <div
      className="@container flex min-w-0 flex-col gap-0.5"
      role="group"
      aria-label={`Susceptibility, isolate ${i.no}, ${org(i.org).name}`}
    >
      {groups.map((g) => (
        <section key={g.name} className="flex min-w-0 flex-col">
          <span className="text-micro text-tk-ink-3 pt-1 leading-3">{g.name}</span>
          <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-t p-0">
            {g.rows.map((v) => (
              <AstRow key={v.row.ab} c={c} iso={i} v={v} report={report} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/* ─── The Sensitivities view ──────────────────────────────────────────────────────────────────────── */

interface SensRow {
  key: string;
  c: Culture;
  i: Isolate;
  views: RowView[];
}

function Reported({ r }: { r: SensRow }) {
  const out = r.views.filter((v) => v.release);
  const held = r.views.filter((v) => !v.release && (v.row.raw || v.row.hand?.cat)).length;
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="flex flex-wrap gap-x-3 gap-y-1">
        {out.map((v) => (
          <span key={v.row.ab} className="inline-flex items-center gap-1">
            <CatChip
              k={v.read.screen ? (v.read.screen === "positive" ? "Pos" : "Neg") : (v.cat ?? "–")}
            />
            <span className="text-cap text-tk-ink">{ABS[v.row.ab].name}</span>
          </span>
        ))}
        {!out.length ? <span className="text-cap text-tk-ink-3">Nothing reported</span> : null}
      </span>
      {held ? <span className="text-cap text-tk-ink-3">{held} suppressed or withheld</span> : null}
    </span>
  );
}

export function Sensitivities() {
  const { s, setView } = useLab();
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<OrgId | "">("");
  const all: SensRow[] = s.micro.cultures.flatMap((c) =>
    c.isolates
      .filter((i) => i.astAt)
      .map((i) => ({ key: `${c.id}-${i.no}`, c, i, views: readPanel(c, i) })),
  );
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (r) =>
      (!only || r.i.org === only) &&
      (!needle ||
        [
          r.c.id,
          PTS[r.c.pt]!.name,
          PTS[r.c.pt]!.no,
          org(r.i.org).name,
          SPEC_WORD[r.c.type],
          ...r.views.filter((v) => v.release).map((v) => ABS[v.row.ab].name),
        ].some((x) => x.toLowerCase().includes(needle))),
  );
  const orgs = ORGS.filter((o) => all.some((r) => r.i.org === o.id));
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-col gap-2 border-b p-3">
        <SearchField
          label="Find by patient, number, organism or antibiotic"
          placeholder="Find by patient, number, organism or antibiotic"
          value={q}
          onChange={setQ}
          className="min-w-0"
        />
        <span className="flex flex-wrap gap-1" role="group" aria-label="Organism">
          {orgs.map((o) => (
            <FilterChip
              key={o.id}
              label={o.name}
              n={all.filter((r) => r.i.org === o.id).length}
              on={only === o.id}
              onClick={() => setOnly(only === o.id ? "" : o.id)}
            />
          ))}
        </span>
      </div>
      <DataTable<SensRow>
        label="Isolates with susceptibility read"
        rows={rows}
        rowKey={(r) => r.key}
        onRow={(r) => setView("micro", r.c.id)}
        empty={
          <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
            Nothing matches. Clear the search or the organism.
          </p>
        }
        columns={[
          {
            key: "pt",
            head: "Patient",
            primary: true,
            width: "20%",
            sort: (a, b) => PTS[a.c.pt]!.name.localeCompare(PTS[b.c.pt]!.name),
            cell: (r) => (
              <span className="flex min-w-0 flex-col">
                <span className="text-ui text-tk-ink font-semibold">{PTS[r.c.pt]!.name}</span>
                <span className="text-cap text-tk-ink-3">{PTS[r.c.pt]!.no}</span>
              </span>
            ),
          },
          {
            key: "cul",
            head: "Culture",
            sort: (a, b) => a.c.id.localeCompare(b.c.id),
            cell: (r) => (
              <span className="flex min-w-0 flex-col">
                <span className="text-ui text-tk-ink">{SPEC_WORD[r.c.type]}</span>
                <span className="text-cap text-tk-ink-3">
                  <Code>{r.c.id}</Code> · isolate {r.i.no}
                </span>
              </span>
            ),
          },
          {
            key: "org",
            head: "Organism",
            sort: (a, b) => org(a.i.org).name.localeCompare(org(b.i.org).name),
            cell: (r) => <span className="text-ui text-tk-ink italic">{org(r.i.org).name}</span>,
          },
          {
            key: "rep",
            head: "Reported to the clinician",
            width: "36%",
            cell: (r) => <Reported r={r} />,
          },
          {
            key: "st",
            head: "Report",
            sort: (a, b) => Number(!!a.c.final) - Number(!!b.c.final),
            cell: (r) => (
              <Tag state={r.c.final ? "done" : "todo"}>{r.c.final ? "Final" : "Preliminary"}</Tag>
            ),
          },
        ]}
      />
    </div>
  );
}

/* ─── Micro criticals on the Criticals page ───────────────────────────────────────────────────────── */

/** Microbiology criticals beside the result alerts: open or acknowledged, with the culture number and the calls. */
export function MicroCriticals({ state }: { state: "open" | "acknowledged" }) {
  const { s, setAsk, go } = useLab();
  const rows = s.micro.cultures.filter((c) => c.crit?.state === state);
  return (
    <section className={cx(CARD, "flex min-w-0 flex-col gap-2 p-3")}>
      <PeekHead>Microbiology · {rows.length}</PeekHead>
      <Related
        empty={
          state === "open" ? "No micro critical is open." : "No micro critical acknowledged yet."
        }
        rows={rows.map((c) => {
          const last = c.crit!.calls.at(-1);
          return {
            key: c.id,
            title: (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{PTS[c.pt]!.name}</span>
                  <Code>{c.id}</Code>
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusTag tone="critical">Critical</StatusTag>
                  <span>{c.crit!.what}</span>
                </span>
              </span>
            ),
            note: `${ptMore(c.pt)} · raised ${whenWord(c.crit!.raised)} · ${
              c.crit!.ack
                ? `acknowledged by ${c.crit!.ack.by}, ${c.crit!.ack.at}`
                : last
                  ? `last call ${last.at}, ${last.to} (${last.role.toLowerCase()})`
                  : "no call logged yet"
            }`,
            action: (
              <span className="flex flex-wrap justify-end gap-1.5">
                {state === "open" ? (
                  <Button
                    size="s"
                    tone="primary"
                    icon={<PhoneIcon {...ICON} className="size-4" />}
                    onClick={() => setAsk({ kind: "micro", act: "call", id: c.id })}
                  >
                    Log a call
                  </Button>
                ) : null}
                <Button size="s" onClick={() => go("micro", c.id)}>
                  Open
                </Button>
              </span>
            ),
          };
        })}
      />
    </section>
  );
}
