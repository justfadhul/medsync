/**
 * Records › Audit trail: every signed action as one append-only list. Figures that filter, a search, filters by
 * kind, person, place and dates (shown as chips), saved views, day groups, and a row that opens its record
 * underneath: who, what, when, the witness, tags, linked items and the value before and after where it is known.
 * Flags (no witness on a controlled movement, a late entry, a paper witness, a count that does not match) are
 * workflow words in neutral tags. Nothing is edited or deleted: a correction or a review is a new signed line.
 * Every name, time and quantity is invented sample data.
 */
import type { Audit, AuditFilter, Page, PlaceId } from "./pharmacy-data";
import type { ReactNode } from "react";
import { Fragment, useState } from "react";
import {
  BookmarkIcon,
  CalendarIcon,
  ChevronRightIcon,
  ClockIcon,
  DownloadIcon,
  FileClockIcon,
  HashIcon,
  LinkIcon,
  MapPinIcon,
  PrinterIcon,
  ShapesIcon,
  TagIcon,
  UserCheckIcon,
  UserIcon,
  XIcon,
} from "lucide-react";

import {
  Button,
  cx,
  DiffText,
  FOCUS,
  ICON,
  NUM,
  RadioGroup,
  RollNumber,
  SavedViews,
  SearchBox,
  Select,
  Tag,
} from "@/components/tether-kit";
import {
  Chip,
  Details,
  FormDialog,
  Inset,
  Panel,
  Person,
  PickField,
  Quiet,
  TextField,
} from "./desk-frame";
import { NOW, placeName, PLACES } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";

/* ─── Days and times ────────────────────────────────────────────────────────────────────────────────── */

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** The preview's today is Friday 11 December; the trail keeps seven days. */
const TODAY_DATE = 11;
const TODAY_DOW = 5;
const DAYS = Array.from({ length: 7 }, (_, i) => ({
  i,
  short: `${DOW[(TODAY_DOW - i + 7) % 7]} ${TODAY_DATE - i} Dec`,
  long: i === 0 ? `Today · ${NOW.day}` : i === 1 ? "Yesterday · Thu 10 Dec" : "",
}));
const dayWord = (i: number) =>
  i === 0 ? "Today" : i === 1 ? "Yesterday" : (DAYS[i]?.short ?? "Earlier");
const dayHead = (i: number) => DAYS[i]?.long || (DAYS[i]?.short ?? "Earlier");

/** An entry's day (days back from today) and its 24-hour time, read from how the desk writes `at`. */
function when(a: Audit): { day: number; time: string } {
  if (a.today) return { day: 0, time: a.at };
  const m = /(\d{1,2}) Dec, (\d{2}:\d{2})/.exec(a.at);
  if (!m) return { day: 7, time: a.at };
  const day = TODAY_DATE - Number(m[1]);
  return { day: day >= 0 && day < 7 ? day : 7, time: m[2]! };
}

/* ─── What the trail derives from an entry ──────────────────────────────────────────────────────────── */

type FlagKey = "nowit" | "late" | "paper" | "mismatch";
const FLAG_WORD: Record<FlagKey, string> = {
  nowit: "No witness",
  late: "Late entry",
  paper: "Paper witness",
  mismatch: "Not matching",
};
/** Tags that a flag already says, so they are not drawn twice. */
const FLAG_TAGS = new Set(["late entry", "no witness", "paper witness", "not matching"]);
const MOVES = /hand|given|issued|written|wasted|return|destroy/i;

function flagsOf(a: Audit): FlagKey[] {
  const f: FlagKey[] = [];
  const t = new Set(a.tags);
  if (
    t.has("no witness") ||
    (a.cat === "Controlled drug" && !a.witness && a.action !== "Correction" && MOVES.test(a.action))
  )
    f.push("nowit");
  if (t.has("late entry") || a.happened) f.push("late");
  if (t.has("paper witness") || a.witness?.includes("(paper)")) f.push("paper");
  if (t.has("not matching")) f.push("mismatch");
  return f;
}
/** Where an entry happened: its own place, else the one place its words name. */
function placeOf(a: Audit): PlaceId | null {
  if (a.place) return a.place;
  const hit = PLACES.filter((p) => a.details.includes(p.name));
  return hit.length ? hit[0]!.id : null;
}

interface Row {
  a: Audit;
  day: number;
  time: string;
  place: PlaceId | null;
  flags: FlagKey[];
  /** Flagged and nobody has looked at it yet. */
  open: boolean;
}
const rowOf = (a: Audit): Row => {
  const w = when(a);
  const flags = flagsOf(a);
  return { a, ...w, place: placeOf(a), flags, open: flags.length > 0 && !a.reviewed };
};

/** The page where the thing an entry records lives. */
const WHERE: Record<string, { page: Page; view?: string; word: string }> = {
  "Prescription check": { page: "dispense", word: "Dispense" },
  "Stock movement": { page: "store", word: "Main store" },
  "Controlled drug": { page: "cd", word: "Controlled drugs" },
  "Shift handover": { page: "handover", word: "Shift handover" },
  "Count or check": { page: "cases", word: "Investigations" },
  Investigation: { page: "cases", word: "Investigations" },
  "Cold chain": { page: "medicines", word: "Medicines" },
  "Set-up": { page: "setup", word: "Set-up" },
  Report: { page: "records", view: "reports", word: "Reports" },
};

/* ─── Filters ───────────────────────────────────────────────────────────────────────────────────────── */

const TILES = [
  { id: "", label: "In this period", note: "Every signed line" },
  { id: "cd", label: "Controlled drugs", note: "Register movements" },
  { id: "flag", label: "Flagged to look at", note: "Not yet reviewed" },
  { id: "late", label: "Late entries", note: "Typed in after the fact" },
  { id: "corr", label: "Corrections", note: "And the lines they fix" },
] as const;
const tileHas = (id: string, r: Row) =>
  id === "cd"
    ? r.a.cat === "Controlled drug"
    : id === "flag"
      ? r.open
      : id === "late"
        ? r.flags.includes("late")
        : id === "corr"
          ? r.a.action === "Correction" || !!r.a.corrected
          : true;

const BLANK: AuditFilter = { q: "", tile: "", cat: "", who: "", place: "", from: 0, to: 0 };
const same = (x: AuditFilter, y: AuditFilter) =>
  (Object.keys(BLANK) as (keyof AuditFilter)[]).every((k) => x[k] === y[k]);

const PERIODS = [
  { id: "today", label: "Today", from: 0, to: 0 },
  { id: "yday", label: "Yesterday", from: 1, to: 1 },
  { id: "week", label: "Last 7 days", from: 6, to: 0 },
] as const;
const periodWord = (f: AuditFilter) =>
  PERIODS.find((p) => p.from === f.from && p.to === f.to)?.label ??
  (f.from === f.to ? dayWord(f.from) : `${dayWord(f.from)} to ${dayWord(f.to).toLowerCase()}`);

function matches(r: Row, f: AuditFilter, me: string, skipTile = false) {
  if (r.day > f.from || r.day < f.to) return false;
  if (!skipTile && !tileHas(f.tile, r)) return false;
  if (f.cat && r.a.cat !== f.cat) return false;
  const who = f.who === "@me" ? me : f.who;
  if (who && r.a.who !== who && r.a.witness !== who) return false;
  if (f.place && (r.place ?? "none") !== f.place) return false;
  const q = f.q.trim().toLowerCase();
  if (!q) return true;
  return [
    r.a.action,
    r.a.details,
    r.a.who,
    r.a.witness ?? "",
    r.a.cat,
    r.place ? placeName(r.place) : "",
    r.a.id,
    ...r.a.tags,
    ...(r.a.links ?? []),
    ...r.flags.map((k) => FLAG_WORD[k]),
  ]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

const BUILT_IN: { id: string; label: string; f: AuditFilter }[] = [
  { id: "today", label: "Today", f: BLANK },
  {
    id: "cd7",
    label: "Controlled drugs, 7 days",
    f: { ...BLANK, cat: "Controlled drug", from: 6 },
  },
  { id: "flag7", label: "Flagged, 7 days", f: { ...BLANK, tile: "flag", from: 6 } },
  { id: "mine", label: "My entries", f: { ...BLANK, who: "@me", from: 6 } },
];

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

export function AuditTrail() {
  const { s, mut, say, me } = usePharm();
  const [f, setF] = useState<AuditFilter>(BLANK);
  const [peek, setPeek] = useState<string | null>(null);
  const [fix, setFix] = useState<Audit | null>(null);
  const [review, setReview] = useState<Audit | null>(null);
  const [range, setRange] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (p: Partial<AuditFilter>) => setF((x) => ({ ...x, ...p }));

  const all = s.audit.map(rowOf).sort((x, y) => x.day - y.day || y.time.localeCompare(x.time));
  const base = all.filter((r) => matches(r, f, me, true));
  const rows = base.filter((r) => tileHas(f.tile, r));
  const days = [...new Set(rows.map((r) => r.day))];
  const views = [...BUILT_IN, ...(s.auditViews ?? [])];
  const current = views.find((v) => same(v.f, f))?.id ?? "";
  const mineView = (s.auditViews ?? []).find((v) => v.id === current);

  const cats = [...new Set(all.map((r) => r.a.cat))].sort();
  const people = [
    ...new Set(all.flatMap((r) => [r.a.who, r.a.witness]).filter((x): x is string => !!x)),
  ].sort();
  const chips: { key: keyof AuditFilter; label: string }[] = [
    f.q.trim() ? { key: "q", label: `Search: ${f.q.trim()}` } : null,
    f.tile ? { key: "tile", label: TILES.find((t) => t.id === f.tile)!.label } : null,
    f.cat ? { key: "cat", label: `Kind: ${f.cat}` } : null,
    f.who ? { key: "who", label: `Person: ${f.who === "@me" ? `${me} (you)` : f.who}` } : null,
    f.place
      ? {
          key: "place",
          label: `Place: ${f.place === "none" ? "Not recorded" : placeName(f.place)}`,
        }
      : null,
  ].filter((x): x is { key: keyof AuditFilter; label: string } => !!x);

  const exportDemo = (how: "file" | "print") =>
    say(
      how === "file"
        ? `Export: ${rows.length} ${rows.length === 1 ? "line" : "lines"} would go in the file. Nothing leaves this preview.`
        : `Print: ${rows.length} ${rows.length === 1 ? "line" : "lines"}, ${periodWord(f).toLowerCase()}. Nothing prints in this preview.`,
    );

  return (
    <>
      <Panel
        title="Audit trail"
        count={rows.length}
        aside="Every signed action, newest first. Nothing is edited or deleted. Sample data."
        actions={
          <>
            <Button
              size="s"
              tone="ghost"
              icon={<PrinterIcon {...ICON} className="size-3.5" />}
              onClick={() => exportDemo("print")}
            >
              Print
            </Button>
            <Button
              size="s"
              tone="ghost"
              icon={<DownloadIcon {...ICON} className="size-3.5" />}
              onClick={() => exportDemo("file")}
            >
              Export
            </Button>
          </>
        }
      >
        <SavedViews
          label="Saved views"
          current={current}
          onChange={(id) => {
            setF(views.find((v) => v.id === id)!.f);
            setPeek(null);
          }}
          views={views.map((v) => ({
            id: v.id,
            label: v.label,
            count: all.filter((r) => matches(r, v.f, me)).length,
          }))}
        >
          {mineView ? (
            <Button
              size="s"
              tone="ghost"
              onClick={() => {
                mut((d) => {
                  d.auditViews = (d.auditViews ?? []).filter((v) => v.id !== mineView.id);
                });
                say(`View "${mineView.label}" removed.`);
              }}
            >
              Remove view
            </Button>
          ) : (
            <Button
              size="s"
              tone="ghost"
              disabledReason={current ? "This view is already saved" : undefined}
              icon={<BookmarkIcon {...ICON} className="size-3.5" />}
              onClick={() => setSaving(true)}
            >
              Save view
            </Button>
          )}
        </SavedViews>

        <div className="@container flex flex-col">
          <div className="border-tk-line border-b px-1 py-2">
            <Tiles
              tiles={TILES.map((t) => ({
                ...t,
                n: base.filter((r) => tileHas(t.id, r)).length,
              }))}
              on={f.tile}
              onPick={(id) => set({ tile: id })}
            />
          </div>

          <div className="border-tk-line flex flex-col gap-2 border-b px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <SearchBox
                label="Search the trail"
                placeholder="Search: an item, a person, a batch, RX-…"
                value={f.q}
                onChange={(q) => set({ q })}
                className="w-full @2xl:max-w-72"
              />
              <span role="group" aria-label="Period" className="flex flex-wrap gap-1">
                {PERIODS.map((p) => (
                  <ChipButton
                    key={p.id}
                    on={f.from === p.from && f.to === p.to}
                    onClick={() => set({ from: p.from, to: p.to })}
                  >
                    {p.label}
                  </ChipButton>
                ))}
                <ChipButton
                  on={!PERIODS.some((p) => f.from === p.from && f.to === p.to)}
                  onClick={() => setRange(true)}
                >
                  <CalendarIcon {...ICON} className="size-3.5" />
                  {PERIODS.some((p) => f.from === p.from && f.to === p.to)
                    ? "Dates"
                    : periodWord(f)}
                </ChipButton>
              </span>
            </div>
            <div className="grid gap-2 @2xl:flex @2xl:flex-wrap @2xl:items-center">
              <Pick
                label="Kind"
                value={f.cat}
                onChange={(cat) => set({ cat })}
                options={cats.map((c) => ({ value: c, label: c }))}
              />
              <Pick
                label="Person"
                value={f.who}
                onChange={(who) => set({ who })}
                options={[
                  { value: "@me", label: `${me} (you)` },
                  ...people.filter((p) => p !== me).map((p) => ({ value: p, label: p })),
                ]}
              />
              <Pick
                label="Place"
                value={f.place}
                onChange={(place) => set({ place })}
                options={[
                  ...PLACES.map((p) => ({ value: p.id as string, label: p.name })),
                  { value: "none", label: "Not recorded" },
                ]}
              />
            </div>
            {chips.length ? (
              <div
                role="group"
                aria-label="Filters on"
                className="flex flex-wrap items-center gap-1.5"
              >
                {chips.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => set({ [c.key]: "" })}
                    aria-label={`Remove the filter ${c.label}`}
                    className={cx(
                      "bg-tk-sunk text-tk-ink text-cap rounded-ctl hover:bg-tk-hover ease-tk inline-flex min-h-6 items-center gap-1 px-2 font-medium transition-colors duration-100 motion-reduce:transition-none",
                      FOCUS,
                    )}
                  >
                    {c.label}
                    <XIcon {...ICON} className="text-tk-ink-3 size-3" />
                  </button>
                ))}
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => setF((x) => ({ ...BLANK, from: x.from, to: x.to }))}
                >
                  Clear filters
                </Button>
              </div>
            ) : null}
          </div>

          {rows.length === 0 ? (
            <Quiet>
              Nothing in {periodWord(f).toLowerCase()} matches.{" "}
              {f.from < 6
                ? "Try the last 7 days, or clear a filter."
                : "Clear a filter to see more."}
            </Quiet>
          ) : (
            <>
              <AuditTable
                rows={rows}
                days={days}
                peek={peek}
                onPeek={setPeek}
                onFix={setFix}
                onReview={setReview}
              />
              <AuditList
                rows={rows}
                days={days}
                peek={peek}
                onPeek={setPeek}
                onFix={setFix}
                onReview={setReview}
              />
            </>
          )}
        </div>
      </Panel>

      {fix ? <CorrectDialog entry={fix} onClose={() => setFix(null)} /> : null}
      {review ? <ReviewDialog entry={review} onClose={() => setReview(null)} /> : null}
      {range ? (
        <RangeDialog
          f={f}
          onClose={() => setRange(false)}
          onPick={(from, to) => {
            set({ from, to });
            setRange(false);
          }}
        />
      ) : null}
      {saving ? (
        <SaveViewDialog
          f={f}
          summary={[periodWord(f), ...chips.map((c) => c.label)].join(" · ")}
          onClose={() => setSaving(false)}
        />
      ) : null}
    </>
  );
}

/* ─── Small parts ───────────────────────────────────────────────────────────────────────────────────── */

function ChipButton({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "text-ui rounded-ctl ease-tk inline-flex min-h-8 items-center gap-1.5 px-2.5 whitespace-nowrap transition-colors duration-100 motion-reduce:transition-none",
        on ? "bg-tk-sunk text-tk-ink font-medium" : "text-tk-ink-2 hover:bg-tk-hover",
        FOCUS,
      )}
    >
      {children}
    </button>
  );
}

/** A filter as a labelled select; "All" is the empty value. */
function Pick({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="text-cap text-tk-ink-3 grid min-w-0 grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-1.5 @2xl:inline-flex">
      {label}
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 min-w-0 @2xl:max-w-52"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}

/** A flat strip of figures; each filters the list under it, and a second press lets it go. */
function Tiles({
  tiles,
  on,
  onPick,
}: {
  tiles: { id: string; label: string; note: string; n: number }[];
  on: string;
  onPick: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Figures for this period; each one filters the list"
      className="divide-tk-line grid grid-cols-2 gap-y-1 @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:grid-cols-none @3xl:divide-x"
    >
      {tiles.map((t) => (
        <button
          key={t.label}
          type="button"
          aria-pressed={on === t.id}
          onClick={() => onPick(on === t.id || !t.id ? "" : t.id)}
          className={cx(
            "rounded-ctl ease-tk mx-1 flex min-w-0 flex-col gap-0.5 px-3 py-1.5 text-left transition-colors duration-100 motion-reduce:transition-none",
            on === t.id ? "bg-tk-sunk" : "hover:bg-tk-hover",
            FOCUS,
          )}
        >
          <span className="text-cap text-tk-ink-3">{t.label}</span>
          <RollNumber value={t.n} className={cx("text-head text-tk-ink font-semibold", NUM)} />
          <span className="text-cap text-tk-ink-3">{t.note}</span>
        </button>
      ))}
    </div>
  );
}

function RowTags({ r }: { r: Row }) {
  const extra = r.a.tags.filter((t) => !FLAG_TAGS.has(t));
  if (!r.flags.length && !extra.length && !r.a.corrected && !r.a.reviewed) return null;
  return (
    <span className="flex flex-wrap gap-1 pt-0.5">
      {r.flags.map((k) => (
        <Tag key={k}>{FLAG_WORD[k]}</Tag>
      ))}
      {extra.map((t) => (
        <Tag key={t}>{t[0]!.toUpperCase() + t.slice(1)}</Tag>
      ))}
      {r.a.corrected ? <Tag state="done">Corrected</Tag> : null}
      {r.a.reviewed ? <Tag state="done">Reviewed</Tag> : null}
    </span>
  );
}

interface ListProps {
  rows: Row[];
  days: number[];
  peek: string | null;
  onPeek: (id: string | null) => void;
  onFix: (a: Audit) => void;
  onReview: (a: Audit) => void;
}

const TH = "text-cap text-tk-ink-3 px-3 py-2 text-left font-medium whitespace-nowrap";

/** Wide screens: a table with day groups; a row opens its record underneath. */
function AuditTable({ rows, days, peek, onPeek, onFix, onReview }: ListProps) {
  return (
    <div className="hidden overflow-x-auto @3xl:block">
      <table className="w-full border-collapse">
        <caption className="sr-only">Audit trail, grouped by day</caption>
        <thead className="border-tk-line border-b">
          <tr>
            <th scope="col" className={cx(TH, "w-16")}>
              Time
            </th>
            <th scope="col" className={TH}>
              Action
            </th>
            <th scope="col" className={TH}>
              Who
            </th>
            <th scope="col" className={TH}>
              Witness
            </th>
            <th scope="col" className={TH}>
              Place
            </th>
            <th scope="col" className="w-8">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        {days.map((d) => {
          const rs = rows.filter((r) => r.day === d);
          return (
            <tbody key={d}>
              <tr className="bg-tk-sunk border-tk-line border-b">
                <th
                  scope="rowgroup"
                  colSpan={6}
                  className="text-cap text-tk-ink-2 px-3 py-1.5 text-left font-medium"
                >
                  {dayHead(d)} <span className={cx("text-tk-ink-4", NUM)}>{rs.length}</span>
                </th>
              </tr>
              {rs.map((r) => {
                const open = peek === r.a.id;
                return (
                  <Fragment key={r.a.id}>
                    <tr
                      onClick={() => onPeek(open ? null : r.a.id)}
                      className={cx(
                        "border-tk-line hover:bg-tk-hover group ease-tk cursor-pointer border-b transition-colors duration-100 motion-reduce:transition-none",
                        open && "bg-tk-sunk",
                      )}
                    >
                      <td className={cx("text-ui text-tk-ink-2 px-3 py-2.5 align-top", NUM)}>
                        {r.time}
                      </td>
                      <td className="min-w-64 px-3 py-2.5 align-top">
                        <span className="flex flex-col gap-0.5">
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPeek(open ? null : r.a.id);
                            }}
                            className={cx(
                              "text-ui text-tk-ink rounded-mark self-start text-left font-semibold",
                              FOCUS,
                            )}
                          >
                            {r.a.action}
                          </button>
                          <span className="text-cap text-tk-ink-3">
                            {r.a.cat} · {r.a.details}
                          </span>
                          <RowTags r={r} />
                        </span>
                      </td>
                      <td className="text-ui px-3 py-2.5 align-top">
                        <Person name={r.a.who} />
                      </td>
                      <td className="text-ui px-3 py-2.5 align-top">
                        {r.a.witness ? (
                          <Person name={r.a.witness} />
                        ) : (
                          <span className="text-ui text-tk-ink-3">None</span>
                        )}
                      </td>
                      <td
                        className={cx(
                          "text-ui px-3 py-2.5 align-top",
                          r.place ? "text-tk-ink-2" : "text-tk-ink-3",
                        )}
                      >
                        {r.place ? placeName(r.place) : "Not recorded"}
                      </td>
                      <td className="pr-3 align-middle">
                        <ChevronRightIcon
                          {...ICON}
                          className={cx(
                            "text-tk-ink-4 group-hover:text-tk-ink-2 ease-tk size-4 transition-transform duration-150 motion-reduce:transition-none",
                            open && "rotate-90",
                          )}
                        />
                      </td>
                    </tr>
                    {open ? (
                      <tr className="border-tk-line border-b">
                        <td colSpan={6} className="bg-tk-sunk p-0">
                          <RecordPeek r={r} onFix={onFix} onReview={onReview} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

/** Phones and narrow panes: the same trail as a stacked list. */
function AuditList({ rows, days, peek, onPeek, onFix, onReview }: ListProps) {
  return (
    <div className="flex flex-col @3xl:hidden">
      {days.map((d) => {
        const rs = rows.filter((r) => r.day === d);
        return (
          <section key={d} aria-label={dayHead(d)}>
            <h3 className="bg-tk-sunk border-tk-line text-cap text-tk-ink-2 m-0 border-b px-3 py-1.5 font-medium">
              {dayHead(d)} <span className={cx("text-tk-ink-4", NUM)}>{rs.length}</span>
            </h3>
            <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-b p-0">
              {rs.map((r) => {
                const open = peek === r.a.id;
                return (
                  <li key={r.a.id} className={cx(open && "bg-tk-sunk")}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => onPeek(open ? null : r.a.id)}
                      className={cx(
                        "hover:bg-tk-hover ease-tk flex min-h-12 w-full items-start gap-3 px-3 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                        FOCUS,
                      )}
                    >
                      <span className={cx("text-ui text-tk-ink-2 w-11 shrink-0", NUM)}>
                        {r.time}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-ui text-tk-ink font-semibold">{r.a.action}</span>
                        <span className="text-cap text-tk-ink-3">{r.a.details}</span>
                        <span className="text-cap text-tk-ink-2">
                          {r.a.who}
                          {r.a.witness ? `, witness ${r.a.witness}` : ""}
                          {r.place ? ` · ${placeName(r.place)}` : ""}
                        </span>
                        <RowTags r={r} />
                      </span>
                      <ChevronRightIcon
                        {...ICON}
                        className={cx(
                          "text-tk-ink-4 ease-tk mt-0.5 size-4 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                          open && "rotate-90",
                        )}
                      />
                    </button>
                    {open ? <RecordPeek r={r} onFix={onFix} onReview={onReview} /> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/* ─── A record, opened under its row ────────────────────────────────────────────────────────────────── */

function H({ children }: { children: ReactNode }) {
  return <h4 className="text-cap text-tk-ink-3 m-0 font-medium">{children}</h4>;
}

function RecordPeek({
  r,
  onFix,
  onReview,
}: {
  r: Row;
  onFix: (a: Audit) => void;
  onReview: (a: Audit) => void;
}) {
  const { s, go, say } = usePharm();
  const a = r.a;
  const where = WHERE[a.cat];
  const item = a.details.split(" · ")[0]!;
  const points = s.audit.filter((x) => x.of === a.id);
  const pointsTo = a.of ? s.audit.find((x) => x.id === a.of) : undefined;
  const sameItem = s.audit
    .filter((x) => x.id !== a.id && x.details.split(" · ")[0] === item)
    .map(rowOf)
    .slice(0, 4);
  const CARD = "bg-tk-surface border-tk-line rounded-panel flex min-w-0 flex-col gap-2 border p-3";

  return (
    <div
      role="region"
      aria-label={`${a.action}, ${dayWord(r.day)} ${r.time}: the record`}
      className="flex flex-col gap-3 px-3 py-3 @3xl:px-4 @3xl:py-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-semibold">{a.action}</span>
          <span className="text-cap text-tk-ink-3">
            Signed {r.day < 2 ? dayWord(r.day).toLowerCase() : dayWord(r.day)} at {r.time} · entry{" "}
            {a.id.toUpperCase()} · kept for good
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {r.open ? (
            <Button size="s" tone="primary" onClick={() => onReview(a)}>
              Mark reviewed
            </Button>
          ) : null}
          {a.correctable && !a.corrected ? (
            <Button size="s" onClick={() => onFix(a)}>
              Correct
            </Button>
          ) : null}
          {where && where.page !== "records" ? (
            <Button size="s" tone="ghost" onClick={() => go(where.page, where.view)}>
              Open in {where.word}
            </Button>
          ) : null}
          <Button
            size="s"
            tone="ghost"
            icon={<PrinterIcon {...ICON} className="size-3.5" />}
            onClick={() => say("Print: this entry, with its signatures. Nothing prints here.")}
          >
            Print
          </Button>
        </span>
      </div>

      <div className="grid items-start gap-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={CARD}>
          <Details
            label="Who, what, when"
            items={[
              {
                icon: <ShapesIcon {...ICON} className="size-3.5" />,
                label: "What",
                value: a.details,
              },
              {
                icon: <ClockIcon {...ICON} className="size-3.5" />,
                label: "Signed",
                value: (
                  <span className={NUM}>
                    {r.day < 7 ? `${DAYS[r.day]!.short}, ${r.time}` : a.at}
                  </span>
                ),
              },
              {
                icon: <FileClockIcon {...ICON} className="size-3.5" />,
                label: "Happened",
                value: a.happened ? (
                  <span className={NUM}>{a.happened}, typed in later</span>
                ) : (
                  "When it was signed"
                ),
                none: !a.happened,
              },
              { icon: <UserIcon {...ICON} className="size-3.5" />, label: "Who", value: a.who },
              {
                icon: <UserCheckIcon {...ICON} className="size-3.5" />,
                label: "Witness",
                value:
                  a.witness ?? (r.flags.includes("nowit") ? "None, and one was needed" : "None"),
                none: !a.witness,
              },
              {
                icon: <MapPinIcon {...ICON} className="size-3.5" />,
                label: "Place",
                value: r.place ? placeName(r.place) : "Not recorded",
                none: !r.place,
              },
              { icon: <HashIcon {...ICON} className="size-3.5" />, label: "Kind", value: a.cat },
              {
                icon: <TagIcon {...ICON} className="size-3.5" />,
                label: "Tags",
                value:
                  r.flags.length || a.tags.length || a.corrected || a.reviewed ? (
                    <RowTags r={r} />
                  ) : (
                    "None"
                  ),
                none: !(r.flags.length || a.tags.length || a.corrected || a.reviewed),
              },
            ]}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div className={CARD}>
            <H>Before and after</H>
            {a.before && a.after ? (
              <>
                <DiffText before={a.before} after={a.after} />
                <span className="text-cap text-tk-ink-3">
                  Was: {a.before}. Now: {a.after}.
                </span>
              </>
            ) : a.corrected ? (
              <span className="text-ui text-tk-ink-2">{a.corrected}</span>
            ) : (
              <span className="text-ui text-tk-ink-3">
                Not recorded for this kind of entry: it adds a line and changes no value.
              </span>
            )}
          </div>

          {r.flags.length || a.reviewed ? (
            <div className={CARD}>
              <H>Why it is flagged</H>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {r.flags.map((k) => (
                  <li key={k} className="text-ui text-tk-ink-2">
                    <span className="text-tk-ink font-medium">{FLAG_WORD[k]}.</span>{" "}
                    {k === "nowit"
                      ? "A controlled movement out needs a witness on duty."
                      : k === "late"
                        ? "Typed in after it happened; it keeps the time it happened."
                        : k === "paper"
                          ? "The witness signed on paper; the sheet is kept with the register."
                          : "The count and the record differ; an investigation follows."}
                  </li>
                ))}
              </ul>
              {a.reviewed ? <span className="text-cap text-tk-ink-3">{a.reviewed}</span> : null}
            </div>
          ) : null}

          <div className={CARD}>
            <H>Linked</H>
            {a.links?.length || points.length || pointsTo ? (
              <span className="flex flex-wrap gap-1.5">
                {(a.links ?? []).map((l) => (
                  <Chip key={l} icon={<LinkIcon {...ICON} className="size-3" />}>
                    {l}
                  </Chip>
                ))}
                {pointsTo ? (
                  <Chip icon={<LinkIcon {...ICON} className="size-3" />}>
                    Points back to: {pointsTo.action}, {pointsTo.at}
                  </Chip>
                ) : null}
                {points.map((x) => (
                  <Chip key={x.id} icon={<LinkIcon {...ICON} className="size-3" />}>
                    {x.action}, {x.at}
                  </Chip>
                ))}
              </span>
            ) : (
              <span className="text-ui text-tk-ink-3">Nothing linked.</span>
            )}
            {sameItem.length ? (
              <>
                <H>Other entries for {item}</H>
                <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                  {sameItem.map((x) => (
                    <li key={x.a.id} className="text-cap text-tk-ink-2 flex flex-wrap gap-x-2 py-1">
                      <span className={cx("text-tk-ink-3", NUM)}>
                        {dayWord(x.day)}, {x.time}
                      </span>
                      <span className="text-tk-ink font-medium">{x.a.action}</span>
                      <span>{x.a.who}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Dialogs ───────────────────────────────────────────────────────────────────────────────────────── */

function RangeDialog({
  f,
  onClose,
  onPick,
}: {
  f: AuditFilter;
  onClose: () => void;
  onPick: (from: number, to: number) => void;
}) {
  const [from, setFrom] = useState(String(f.from));
  const [to, setTo] = useState(String(f.to));
  const opts = DAYS.map((d) => ({
    value: String(d.i),
    label: `${d.short}${d.i === 0 ? " (today)" : ""}`,
  }));
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Choose the dates"
      description="The trail in this preview keeps the last seven days."
      submit="Show these dates"
      missing={Number(from) < Number(to) ? "The first day must come before the last" : undefined}
      onSubmit={() => onPick(Number(from), Number(to))}
    >
      <div className="grid gap-3 @md:grid-cols-2">
        <PickField label="From" value={from} onChange={setFrom} options={opts} />
        <PickField label="To" value={to} onChange={setTo} options={opts} />
      </div>
    </FormDialog>
  );
}

function SaveViewDialog({
  f,
  summary,
  onClose,
}: {
  f: AuditFilter;
  summary: string;
  onClose: () => void;
}) {
  const { mut, say } = usePharm();
  const [name, setName] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Save this view"
      description="It keeps the search, the filters and the dates, and sits with the other views."
      submit="Save the view"
      missing={name.trim().length < 2 ? "Give the view a name" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.auditViews = [...(d.auditViews ?? []), { id: `v${d.seq}`, label: name.trim(), f }];
        });
        say(`View "${name.trim()}" saved.`);
        onClose();
      }}
    >
      <Inset>
        <span className="text-cap text-tk-ink-2">{summary}</span>
      </Inset>
      <TextField
        label="Name"
        value={name}
        onChange={setName}
        placeholder="Night controlled drugs"
      />
    </FormDialog>
  );
}

function ReviewDialog({ entry, onClose }: { entry: Audit; onClose: () => void }) {
  const { mut, say, me } = usePharm();
  const [what, setWhat] = useState<string | null>(null);
  const flags = flagsOf(entry);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Mark a flagged entry reviewed"
      description="The entry and its flag stay. The review is a new signed line that points back to it."
      submit="Sign the review"
      missing={what ? undefined : "Choose what was done"}
      onSubmit={() => {
        mut((d) => {
          d.audit.find((a) => a.id === entry.id)!.reviewed =
            `Reviewed today ${NOW.time} by ${me}: ${what!.toLowerCase()}.`;
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: entry.cat,
            action: "Flag reviewed",
            details: `${entry.details} · ${what}`,
            witness: null,
            tags: ["review"],
            place: entry.place,
            of: entry.id,
          });
        });
        say("Review signed.");
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">{entry.action}</span>
        <span className="text-cap text-tk-ink-2">
          {entry.details} · {entry.who}, {entry.at}
        </span>
        <span className="flex flex-wrap gap-1 pt-0.5">
          {flags.map((k) => (
            <Tag key={k}>{FLAG_WORD[k]}</Tag>
          ))}
        </span>
      </Inset>
      <RadioGroup
        label="What was done"
        value={what}
        onChange={setWhat}
        options={[
          "Explained, nothing more to do",
          "Spoken to the person who signed",
          "Investigation opened",
          "Passed to the in-charge",
        ].map((x) => ({ value: x, label: x }))}
      />
    </FormDialog>
  );
}

export function CorrectDialog({ entry, onClose }: { entry: Audit; onClose: () => void }) {
  const { mut, say, me } = usePharm();
  const [why, setWhy] = useState<string | null>(null);
  const [text, setText] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Correct an entry"
      description="The first entry stays. The correction is a new signed line that points back to it."
      submit="Sign the correction"
      missing={
        !why
          ? "Choose what was wrong"
          : text.trim().length < 3
            ? "Say what it should have been"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.audit.find((a) => a.id === entry.id)!.corrected =
            `Corrected today ${NOW.time} by ${me}: ${why!.toLowerCase()}. ${text.trim()}`;
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: entry.cat,
            action: "Correction",
            details: `Of the entry of ${entry.at}: ${text.trim()}`,
            witness: null,
            tags: ["correction"],
            place: entry.place,
            before: entry.details,
            after: text.trim(),
            of: entry.id,
          });
        });
        say("Correction signed.");
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">{entry.action}</span>
        <span className="text-cap text-tk-ink-2">
          {entry.details} · {entry.who}, {entry.at}
        </span>
      </Inset>
      <RadioGroup
        label="What was wrong"
        value={why}
        onChange={setWhy}
        options={["Wrong quantity", "Wrong batch", "Wrong patient", "Entered twice"].map((x) => ({
          value: x,
          label: x,
        }))}
      />
      <TextField label="What it should have been" value={text} onChange={setText} rows={2} />
    </FormDialog>
  );
}
