/**
 * Microbiology (Bench): the culture worklist by day in progress, one culture's card (lab-micro-card.tsx), the
 * cumulative antibiogram and the WHONET-style export. Research: docs/lab/tether-desk/MICRO-RESEARCH.md. Categories
 * come only from the CLSI M100 Ed36 rows in lab-micro-data.ts; patients, values and past isolates are invented.
 */
import type { Culture, Flat, OrgId, SpecType } from "./lab-micro-data";
import { useState } from "react";
import {
  BellRingIcon,
  DownloadIcon,
  FileCheckIcon,
  FlaskConicalIcon,
  MicroscopeIcon,
} from "lucide-react";

import {
  Button,
  Code,
  cx,
  DataTable,
  FOCUS,
  ICON,
  NUM,
  SearchField,
  Segments,
  Tag,
} from "@/components/tether-kit";
import { Views } from "./desk-frame";
import { CARD, Figures, FilterChip } from "./desk-parts";
import { PTS, useLab } from "./lab-data";
import { MicroCard } from "./lab-micro-card";
import {
  ABS,
  antibiogram,
  astSummary,
  BP_STANDARD,
  DAY_BANDS,
  dayBand,
  dayOf,
  firstFlag,
  flatten,
  MIN_ISOLATES,
  NEXT_RANK,
  nextOf,
  org,
  ORGS,
  SPEC_WORD,
  whenWord,
  whonetCsv,
} from "./lab-micro-data";
import { CultureTags, NextTag } from "./lab-micro-parts";
import { Sensitivities } from "./lab-micro-sens";

type MicroView = "work" | "ast" | "abg" | "whonet";

export function MicroPage() {
  const { s, view, setView, ask } = useLab();
  const raw = view("micro", "work");
  const card = s.micro.cultures.find((c) => c.id === raw);
  const v: MicroView = raw === "abg" || raw === "whonet" || raw === "ast" ? raw : "work";
  const live = s.micro.cultures.filter((c) => !c.final);
  return (
    <>
      <Views<MicroView>
        label="Microbiology views"
        value={v}
        onChange={(x) => setView("micro", x)}
        tabs={[
          { value: "work", label: "Worklist", count: live.length },
          {
            value: "ast",
            label: "Sensitivities",
            count: s.micro.cultures.reduce(
              (n, c) => n + c.isolates.filter((i) => i.astAt).length,
              0,
            ),
          },
          { value: "abg", label: "Antibiogram" },
          { value: "whonet", label: "WHONET export" },
        ]}
      />
      {v === "abg" ? (
        <Antibiogram />
      ) : v === "whonet" ? (
        <Whonet />
      ) : v === "ast" ? (
        <Sensitivities />
      ) : (
        <Worklist />
      )}
      {card && !ask ? <MicroCard c={card} onClose={() => setView("micro", "work")} /> : null}
    </>
  );
}

/* ─── Worklist ────────────────────────────────────────────────────────────────────────────────────── */

const TYPES: SpecType[] = ["blood", "urine", "pus", "csf", "sputum", "stool"];
type Only = "" | "crit" | "positive" | "report" | "done";
const ONLY_WORD: Record<Exclude<Only, "">, string> = {
  crit: "Critical to phone",
  positive: "Positive blood cultures",
  report: "Ready for a final report",
  done: "Reported",
};
const matches = (k: Only, c: Culture) => {
  const n = nextOf(c);
  if (k === "") return n !== "done";
  if (k === "crit") return n === "phone";
  if (k === "positive") return c.type === "blood" && !!firstFlag(c) && !c.final;
  if (k === "report") return n === "final" || n === "ng5";
  return n === "done";
};

function Worklist() {
  const { s, setView } = useLab();
  const [only, setOnly] = useState<Only>("");
  const [band, setBand] = useState<string>("");
  const [type, setType] = useState<SpecType | "">("");
  const [q, setQ] = useState("");
  const all = s.micro.cultures;
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (c) =>
      matches(only, c) &&
      (!band || dayBand(c) === band) &&
      (!type || c.type === type) &&
      (!needle ||
        [
          c.id,
          PTS[c.pt]!.name,
          PTS[c.pt]!.no,
          c.from,
          SPEC_WORD[c.type],
          ...c.isolates.map((i) => org(i.org).name),
        ].some((x) => x.toLowerCase().includes(needle))),
  );
  const n = (k: Only) => all.filter((c) => matches(k, c)).length;
  const flip = (k: Only) => setOnly(only === k ? "" : k);
  const open = (id: string) => setView("micro", id);
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "In progress",
            value: n(""),
            note: `${all.filter((c) => c.type === "blood" && !c.final).length} blood cultures`,
            icon: FlaskConicalIcon,
            open: () => setOnly(""),
            on: !only,
          },
          {
            label: "Critical to phone",
            value: n("crit"),
            note: "Blood culture or CSF Gram",
            icon: BellRingIcon,
            open: () => flip("crit"),
            on: only === "crit",
          },
          {
            label: "Positive blood cultures",
            value: n("positive"),
            note: "Flagged, not finally reported",
            icon: MicroscopeIcon,
            open: () => flip("positive"),
            on: only === "positive",
          },
          {
            label: "Ready for a final report",
            value: n("report"),
            note: "Including no growth at 5 days",
            icon: FileCheckIcon,
            open: () => flip("report"),
            on: only === "report",
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <SearchField
            label="Find by patient, number, ward or organism"
            placeholder="Find by patient, number, ward or organism"
            value={q}
            onChange={setQ}
            className="min-w-0"
          />
          <span className="flex flex-wrap gap-1" role="group" aria-label="Day in progress">
            {DAY_BANDS.map((b) => (
              <FilterChip
                key={b}
                label={b}
                n={all.filter((c) => dayBand(c) === b && !c.final).length}
                on={band === b}
                onClick={() => setBand(band === b ? "" : b)}
              />
            ))}
          </span>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Specimen">
            {TYPES.map((t) => (
              <FilterChip
                key={t}
                label={SPEC_WORD[t]}
                n={all.filter((c) => c.type === t && !c.final).length}
                on={type === t}
                onClick={() => setType(type === t ? "" : t)}
              />
            ))}
          </span>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Show">
            {(Object.keys(ONLY_WORD) as Exclude<Only, "">[]).map((k) => (
              <FilterChip
                key={k}
                label={ONLY_WORD[k]}
                n={n(k)}
                on={only === k}
                onClick={() => flip(k)}
              />
            ))}
          </span>
        </div>
        <DataTable<Culture>
          label="Cultures in progress"
          rows={rows}
          rowKey={(c) => c.id}
          onRow={(c) => open(c.id)}
          sortBy="next"
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
              Nothing matches. Clear the search or a filter.
            </p>
          }
          columns={[
            {
              key: "pt",
              head: "Patient",
              primary: true,
              width: "22%",
              sort: (a, b) => PTS[a.pt]!.name.localeCompare(PTS[b.pt]!.name),
              cell: (c) => (
                <span className="flex min-w-0 flex-col py-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      open(c.id);
                    }}
                    className={cx(
                      "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    {PTS[c.pt]!.name}
                  </button>
                  <span className="text-cap text-tk-ink-3">
                    {PTS[c.pt]!.no} · {PTS[c.pt]!.age} · {PTS[c.pt]!.sex}
                  </span>
                </span>
              ),
            },
            {
              key: "spec",
              head: "Culture",
              sort: (a, b) => SPEC_WORD[a.type].localeCompare(SPEC_WORD[b.type]),
              cell: (c) => (
                <span className="flex min-w-0 flex-col">
                  <span className="text-ui text-tk-ink">
                    {SPEC_WORD[c.type]}
                    {c.site ? `, ${c.site.toLowerCase()}` : ""}
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    <Code>{c.id}</Code>
                  </span>
                </span>
              ),
            },
            {
              key: "day",
              head: "Day",
              sort: (a, b) => dayOf(a) - dayOf(b),
              cell: (c) => (
                <span className="flex flex-col">
                  <span className={cx("text-ui text-tk-ink font-medium", NUM)}>Day {dayOf(c)}</span>
                  <span className="text-cap text-tk-ink-3">In {whenWord(c.received)}</span>
                </span>
              ),
            },
            {
              key: "ward",
              head: "Ward",
              sort: (a, b) => a.from.localeCompare(b.from),
              cell: (c) => <span className="text-ui text-tk-ink-2">{c.from}</span>,
            },
            {
              key: "next",
              head: "Next",
              sort: (a, b) => NEXT_RANK[nextOf(a)] - NEXT_RANK[nextOf(b)] || dayOf(b) - dayOf(a),
              cell: (c) => <NextTag n={nextOf(c)} />,
            },
            {
              key: "state",
              head: "Specimen",
              width: "26%",
              cell: (c) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <CultureTags c={c} />
                  {astSummary(c) ? (
                    <span className="text-cap text-tk-ink-2">{astSummary(c)}</span>
                  ) : null}
                </span>
              ),
            },
          ]}
        />
      </div>
    </>
  );
}

/* ─── Antibiogram ─────────────────────────────────────────────────────────────────────────────────── */

type AbgOnly = "all" | "blood" | "urine";
const ptOf = (id: string) => ({
  no: PTS[id]!.no,
  sex: PTS[id]!.sex === "Female" ? "F" : "M",
  age: PTS[id]!.age.replace(" y", ""),
});

interface AbgRow {
  ab: string;
  name: string;
  tested: number;
  s: number;
  i: number;
  sdd: number;
}

function Antibiogram() {
  const { s } = useLab();
  const [only, setOnly] = useState<AbgOnly>("all");
  const flat = flatten(s.micro, ptOf);
  const a = antibiogram(flat, only === "all" ? undefined : only);
  const orgs = ORGS.filter((o) => a.orgs.has(o.id));
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Segments<AbgOnly>
          label="Specimens"
          value={only}
          onChange={setOnly}
          options={[
            { value: "all", label: "All specimens" },
            { value: "blood", label: "Blood" },
            { value: "urine", label: "Urine" },
          ]}
        />
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          2026 to date · {a.firsts} first isolates · {a.dupes} repeat isolates left out
        </span>
      </div>
      {orgs.length ? (
        orgs.map((o) => <OrgAbg key={o.id} id={o.id} data={a.orgs.get(o.id)!} />)
      ) : (
        <p className="text-ui text-tk-ink-3 m-0">No isolates for these specimens yet.</p>
      )}
      <span className="text-cap text-tk-ink-3">
        CLSI M39: first isolate of a species per patient in the period; percent susceptible counts S
        only, I and SDD are shown apart; under {MIN_ISOLATES} isolates is too few for a percentage.
        Categories from {BP_STANDARD}. Sample data: the isolates are invented.
      </span>
    </>
  );
}

function OrgAbg({
  id,
  data,
}: {
  id: OrgId;
  data: { n: number; cells: Map<string, { tested: number; s: number; i: number; sdd: number }> };
}) {
  const rows: AbgRow[] = [...data.cells.entries()].map(([ab, c]) => ({
    ab,
    name: ABS[ab as keyof typeof ABS].name,
    ...c,
  }));
  const few = data.n < MIN_ISOLATES;
  return (
    <section className={cx(CARD, "flex min-w-0 flex-col")}>
      <header className="border-tk-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-3 py-2">
        <h3 className="text-ui text-tk-ink m-0 font-semibold italic">{org(id).name}</h3>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>
          {data.n} first {data.n === 1 ? "isolate" : "isolates"}
        </span>
        {few ? <Tag>Too few isolates (under {MIN_ISOLATES})</Tag> : null}
      </header>
      <DataTable<AbgRow>
        label={`Antibiogram for ${org(id).name}`}
        rows={rows}
        rowKey={(r) => r.ab}
        columns={[
          {
            key: "ab",
            head: "Antibiotic",
            primary: true,
            sort: (x, y) => x.name.localeCompare(y.name),
            cell: (r) => <span className="text-ui text-tk-ink">{r.name}</span>,
          },
          {
            key: "n",
            head: "Tested",
            align: "right",
            sort: (x, y) => x.tested - y.tested,
            cell: (r) => <span className={NUM}>{r.tested}</span>,
          },
          {
            key: "s",
            head: "% susceptible (S)",
            align: "right",
            sort: (x, y) =>
              (x.tested >= MIN_ISOLATES ? x.s / x.tested : -1) -
              (y.tested >= MIN_ISOLATES ? y.s / y.tested : -1),
            cell: (r) =>
              r.tested >= MIN_ISOLATES ? (
                <span className={cx("text-tk-ink font-semibold", NUM)}>
                  {Math.round((r.s / r.tested) * 100)} %
                </span>
              ) : (
                <span className="text-tk-ink-3">Too few isolates</span>
              ),
          },
          {
            key: "i",
            head: "% intermediate (I)",
            align: "right",
            cell: (r) =>
              r.tested >= MIN_ISOLATES ? (
                <span className={NUM}>{Math.round((r.i / r.tested) * 100)} %</span>
              ) : (
                <span className="text-tk-ink-3">Too few isolates</span>
              ),
          },
          {
            key: "sdd",
            head: "% dose dependent (SDD)",
            align: "right",
            cell: (r) =>
              r.tested >= MIN_ISOLATES ? (
                <span className={NUM}>{Math.round((r.sdd / r.tested) * 100)} %</span>
              ) : (
                <span className="text-tk-ink-3">Too few isolates</span>
              ),
          },
        ]}
      />
    </section>
  );
}

/* ─── WHONET export ───────────────────────────────────────────────────────────────────────────────── */

function Whonet() {
  const { s, say } = useLab();
  const flat = flatten(s.micro, ptOf);
  const download = () => {
    const blob = new Blob([whonetCsv(flat)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lubiri-rrh-isolates-2026.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    say(`Downloaded ${flat.length} isolates for WHONET.`);
  };
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-center gap-3 border-b p-3">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
            {flat.length} isolates · 2026 to date
          </span>
          <span className="text-cap text-tk-ink-3">
            One row per isolate, WHONET field names, raw zones and MICs. Names are left out.
          </span>
        </span>
        <Button
          tone="primary"
          icon={<DownloadIcon {...ICON} className="size-4" />}
          onClick={download}
        >
          Download CSV
        </Button>
      </div>
      <DataTable<Flat>
        label="Isolates in the export"
        rows={flat}
        rowKey={(r) => r.id}
        sortBy="date"
        columns={[
          {
            key: "org",
            head: "Organism",
            primary: true,
            sort: (x, y) => org(x.org).name.localeCompare(org(y.org).name),
            cell: (r) => <span className="text-ui text-tk-ink italic">{org(r.org).name}</span>,
          },
          {
            key: "spec",
            head: "Specimen",
            sort: (x, y) => x.type.localeCompare(y.type),
            cell: (r) => (
              <span className="flex flex-col">
                <span className="text-ui text-tk-ink">{SPEC_WORD[r.type]}</span>
                <span className="text-cap text-tk-ink-3">
                  <Code>{r.spec}</Code> · {r.pt}
                </span>
              </span>
            ),
          },
          {
            key: "date",
            head: "Specimen date",
            sort: (x, y) => y.date.localeCompare(x.date),
            cell: (r) => <span className={NUM}>{r.date}</span>,
          },
          {
            key: "ward",
            head: "Location",
            sort: (x, y) => x.ward.localeCompare(y.ward),
            cell: (r) => r.ward,
          },
          {
            key: "ab",
            head: "Agents",
            align: "right",
            cell: (r) => <span className={NUM}>{r.rows.filter((x) => x.raw).length}</span>,
          },
          {
            key: "st",
            head: "Status",
            sort: (x, y) => x.status.localeCompare(y.status),
            cell: (r) => <Tag state={r.status === "Final" ? "done" : "todo"}>{r.status}</Tag>,
          },
        ]}
      />
      <span className="text-cap text-tk-ink-3 border-tk-line border-t px-3 py-2">
        Antibiotic columns follow WHONET&apos;s pattern (code, guideline N for CLSI, method, disk
        content), read from its example data: check them in BacLink before importing. Breakpoints:{" "}
        {BP_STANDARD}. Sample data.
      </span>
    </div>
  );
}
