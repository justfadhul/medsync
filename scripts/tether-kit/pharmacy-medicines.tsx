/**
 * Medicines and supplies (real workspace: /pharmacy/stock/medicines, the Set-up grid in operate mode). One row per
 * line with its stock at every place, after components/pharmacy/medicines/grid.tsx: tiles that filter, the type
 * switch, search, built-in views, sortable and hideable columns, group by class, a selection that requests top-ups,
 * and a record per line (about, stock per place, batches first to expire, prices and brands, history).
 * Status is a word, never a colour alone; red, amber and green stay for the patient. No strength or dose is shown.
 */
import type { PlaceId } from "./pharmacy-data";
import type { Flag, PlaceStatus } from "./pharmacy-med-info";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  Columns3Icon,
  PillIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  FOCUS,
  ICON,
  Label,
  NUM,
  Popover,
  SearchField,
  Tag,
} from "@/components/tether-kit";
import { Chip, Details, Views } from "./desk-frame";
import { MEDS, NOW, placeName } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import {
  derive,
  FLAG_WORD,
  INFO,
  SALE_WORD,
  STATUS_WORD,
  TYPE_WORD,
  ugx,
} from "./pharmacy-med-info";
import { RecallDialog } from "./pharmacy-stock";

type Row = ReturnType<typeof useRows>[number];
type ColKey =
  | "form"
  | "route"
  | "cls"
  | "group"
  | "sale"
  | "ven"
  | "handling"
  | "stock"
  | "status"
  | "expiry"
  | "cover"
  | "checks"
  | "price";
const COLS: { key: ColKey; head: string; on: boolean; right?: boolean }[] = [
  { key: "form", head: "Form", on: true },
  { key: "route", head: "Route", on: true },
  { key: "cls", head: "Class", on: false },
  { key: "group", head: "Group", on: false },
  { key: "sale", head: "Sale category", on: false },
  { key: "ven", head: "VEN", on: true },
  { key: "handling", head: "Handling", on: true },
  { key: "stock", head: "Stock", on: true, right: true },
  { key: "status", head: "Status", on: true },
  { key: "expiry", head: "Expiry", on: true },
  { key: "cover", head: "Cover", on: false, right: true },
  { key: "checks", head: "Checks", on: true },
  { key: "price", head: "Cash price", on: true, right: true },
];

type ViewKey =
  | "all"
  | "lowout"
  | "cover14"
  | "vitallow"
  | "controlled"
  | "noprice"
  | "notopup"
  | "attention"
  | "exp90";
const VIEWS: { key: ViewKey; label: string; test: (r: Row) => boolean }[] = [
  { key: "all", label: "Everything", test: () => true },
  { key: "lowout", label: "Low or out", test: (r) => r.d.out + r.d.low > 0 },
  {
    key: "cover14",
    label: "Under 14 days of cover",
    test: (r) => r.d.cover != null && r.d.cover < 14,
  },
  {
    key: "vitallow",
    label: "Vital and low",
    test: (r) => r.m.ven === "Vital" && r.d.out + r.d.low > 0,
  },
  { key: "controlled", label: "Controlled", test: (r) => r.i.flags.includes("cd") },
  { key: "noprice", label: "No price", test: (r) => !r.i.free && r.i.price == null },
  { key: "notopup", label: "No top-up", test: (r) => !Object.keys(r.i.levels).length },
  { key: "attention", label: "Need attention", test: (r) => r.d.checks.length > 0 },
  { key: "exp90", label: "Expiring within 90 days", test: (r) => r.d.exp != null && r.d.exp < 90 },
];

const VEN_ORDER = { Vital: 0, Essential: 1, Necessary: 2 } as const;
/** Worst first: out, low, not set, ok, over (the real grid's severity). */
const sev = (r: Row) =>
  r.d.out
    ? 0
    : r.d.low
      ? 1
      : !Object.keys(r.i.levels).length
        ? 2
        : r.d.byPlace.some((p) => p.status === "ok")
          ? 3
          : 4;
const SORTS: Partial<Record<ColKey | "name", (a: Row, b: Row) => number>> = {
  name: (a, b) => a.m.name.localeCompare(b.m.name),
  form: (a, b) => a.m.form.localeCompare(b.m.form),
  cls: (a, b) => a.i.cls.localeCompare(b.i.cls),
  ven: (a, b) => VEN_ORDER[a.m.ven] - VEN_ORDER[b.m.ven],
  handling: (a, b) => b.i.flags.length - a.i.flags.length,
  stock: (a, b) => a.d.have - b.d.have,
  status: (a, b) => sev(a) - sev(b),
  expiry: (a, b) => (a.d.exp ?? 1e9) - (b.d.exp ?? 1e9),
  cover: (a, b) => (a.d.cover ?? 1e9) - (b.d.cover ?? 1e9),
  checks: (a, b) => b.d.checks.length - a.d.checks.length,
  price: (a, b) => (a.i.free ? 0 : (a.i.price ?? 1e9)) - (b.i.free ? 0 : (b.i.price ?? 1e9)),
};

function useRows() {
  const { s } = usePharm();
  return useMemo(
    () =>
      MEDS.map((m) => {
        const i = INFO[m.id]!;
        const d = derive(m.id, m.ven, s.batches);
        return { m, i, d, recalled: s.batches.some((b) => b.med === m.id && b.recalled) };
      }),
    [s.batches],
  );
}

const units = (n: number, unit: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? unit : `${unit}s`}`;
const expDate = (days: number) => {
  const d = new Date(Date.UTC(2026, 11, 11) + days * 86_400_000);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
};

export function MedicinesPage() {
  const rows = useRows();
  const { say, mut, me } = usePharm();
  const [type, setType] = useState<"all" | "medicine" | "health_supply">("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<ViewKey>("all");
  const [cols, setCols] = useState<Record<ColKey, boolean>>(
    () => Object.fromEntries(COLS.map((c) => [c.key, c.on])) as Record<ColKey, boolean>,
  );
  const [sort, setSort] = useState<{ key: ColKey | "name"; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [byClass, setByClass] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [asked, setAsked] = useState<Record<string, number>>({});

  const typed = rows.filter((r) => type === "all" || r.i.type === type);
  const test = VIEWS.find((v) => v.key === view)!.test;
  const term = q.trim().toLowerCase();
  const shown = typed
    .filter(test)
    .filter(
      (r) => !term || r.m.name.toLowerCase().includes(term) || r.i.cls.toLowerCase().includes(term),
    )
    .sort((a, b) => (SORTS[sort.key]?.(a, b) ?? 0) * sort.dir || a.m.name.localeCompare(b.m.name));

  const kept = rows.flatMap((r) => r.d.byPlace.filter((p) => p.status));
  const tiles: { label: string; value: number; note: string; view: ViewKey }[] = [
    {
      label: "Items",
      value: rows.length,
      note: `${rows.filter((r) => r.i.type === "medicine").length} medicines · ${rows.filter((r) => r.i.type === "health_supply").length} health ${rows.filter((r) => r.i.type === "health_supply").length === 1 ? "supply" : "supplies"}`,
      view: "all",
    },
    {
      label: "Places OK",
      value: kept.filter((p) => p.status === "ok" || p.status === "over").length,
      note: `of ${kept.length} places kept`,
      view: "all",
    },
    {
      label: "Low",
      value: kept.filter((p) => p.status === "low").length,
      note: "Places below half",
      view: "lowout",
    },
    {
      label: "Out",
      value: kept.filter((p) => p.status === "out").length,
      note: "Places with none",
      view: "lowout",
    },
    {
      label: "Under 14 days",
      value: rows.filter((r) => r.d.cover != null && r.d.cover < 14).length,
      note: "Of cover left",
      view: "cover14",
    },
    {
      label: "Need attention",
      value: rows.filter((r) => r.d.checks.length).length,
      note: "Lines with a check",
      view: "attention",
    },
  ];

  /* Request top-ups: each low or out place asks for level minus what it has; the store's ask goes on the order. */
  const request = (ids: string[]) => {
    let n = 0;
    const next = { ...asked };
    for (const id of ids) {
      const r = rows.find((x) => x.m.id === id)!;
      for (const p of r.d.byPlace)
        if ((p.status === "out" || p.status === "low") && p.level) {
          next[`${id}:${p.place}`] = p.level - p.have;
          n += 1;
        }
    }
    setAsked(next);
    if (n) {
      mut((d) => {
        d.seq += 1;
        d.audit.unshift({
          id: `a${d.seq}`,
          at: NOW.time,
          today: true,
          who: me,
          cat: "Stock movement",
          action: "Top-ups requested",
          details: `${n} ${n === 1 ? "place" : "places"} · ${ids.map((id) => MEDS.find((m) => m.id === id)!.name).join(", ")}`,
          witness: null,
          tags: [],
        });
      });
      say(`${n} top-up ${n === 1 ? "request" : "requests"} sent. Store asks go on the next order.`);
    } else say("Nothing selected is low or out.");
    setPicked(new Set());
  };

  if (open)
    return (
      <MedRecord
        row={rows.find((r) => r.m.id === open)!}
        asked={asked}
        onAsk={(key, qty) => setAsked((a) => ({ ...a, [key]: qty }))}
        onUndo={(key) =>
          setAsked((a) => {
            const n = { ...a };
            delete n[key];
            return n;
          })
        }
        onBack={() => setOpen(null)}
      />
    );

  const on = COLS.filter((c) => cols[c.key]);
  const groups = byClass
    ? [...new Set(shown.map((r) => r.i.cls))]
        .sort()
        .map((c) => ({ c, rs: shown.filter((r) => r.i.cls === c) }))
    : [{ c: "", rs: shown }];
  const allPicked = shown.length > 0 && shown.every((r) => picked.has(r.m.id));
  const head = (key: ColKey | "name", text: string, right?: boolean) => {
    const active = sort.key === key;
    const can = !!SORTS[key];
    return (
      <th
        key={key}
        scope="col"
        aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
        className={cx(
          "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap",
          right ? "text-right" : "text-left",
        )}
      >
        {can ? (
          <button
            type="button"
            onClick={() => setSort({ key, dir: active ? (sort.dir === 1 ? -1 : 1) : 1 })}
            className={cx(
              "hover:text-tk-ink rounded-mark inline-flex items-center gap-1",
              active && "text-tk-ink",
              FOCUS,
            )}
          >
            {text}
            {active ? (
              sort.dir === 1 ? (
                <ArrowUpIcon {...ICON} className="size-3" />
              ) : (
                <ArrowDownIcon {...ICON} className="size-3" />
              )
            ) : null}
          </button>
        ) : (
          text
        )}
      </th>
    );
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-3 @6xl:grid-cols-6">
        {tiles.map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={view === t.view && t.view !== "all"}
            onClick={() => setView(t.view)}
            className={cx(
              "rounded-panel border-tk-line hover:bg-tk-hover ease-tk flex flex-col gap-0.5 border p-3.5 text-left transition-colors duration-100 motion-reduce:transition-none",
              view === t.view && t.view !== "all" && "border-tk-accent-line bg-tk-accent-tint",
              FOCUS,
            )}
          >
            <span className="text-cap text-tk-ink-3">{t.label}</span>
            <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{t.value}</span>
            <span className="text-cap text-tk-ink-3">{t.note}</span>
          </button>
        ))}
      </div>

      <Views
        label="Item type"
        value={type}
        onChange={(v) => setType(v as typeof type)}
        tabs={[
          { value: "all", label: "All", count: rows.length },
          {
            value: "medicine",
            label: "Medicines",
            count: rows.filter((r) => r.i.type === "medicine").length,
          },
          {
            value: "health_supply",
            label: "Health supplies",
            count: rows.filter((r) => r.i.type === "health_supply").length,
          },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          label="Search medicines"
          value={q}
          onChange={setQ}
          placeholder="Search by name or class"
          className="w-full max-w-72"
        />
        <Popover
          label="Views"
          trigger={(t) => (
            <Button {...t} size="s">
              View: {VIEWS.find((v) => v.key === view)!.label}
            </Button>
          )}
        >
          {(shut) => (
            <ul className="m-0 flex w-64 list-none flex-col p-1">
              {VIEWS.map((v) => (
                <li key={v.key}>
                  <button
                    type="button"
                    aria-pressed={view === v.key}
                    onClick={() => {
                      setView(v.key);
                      shut();
                    }}
                    className={cx(
                      "text-ui hover:bg-tk-hover rounded-ctl flex w-full items-center justify-between px-2 py-1.5 text-left",
                      view === v.key && "bg-tk-accent-tint text-tk-ink font-medium",
                      FOCUS,
                    )}
                  >
                    {v.label}
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      {typed.filter(v.test).length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover>
        <Popover
          label="Columns"
          trigger={(t) => (
            <Button
              {...t}
              size="s"
              tone="ghost"
              icon={<Columns3Icon {...ICON} className="size-3.5" />}
            >
              Columns
            </Button>
          )}
        >
          {() => (
            <div className="flex w-56 flex-col gap-1 p-2">
              {COLS.map((c) => (
                <Checkbox
                  key={c.key}
                  label={c.head}
                  checked={cols[c.key]}
                  onChange={(e) => setCols((x) => ({ ...x, [c.key]: e.target.checked }))}
                />
              ))}
            </div>
          )}
        </Popover>
        <Button size="s" tone="ghost" aria-pressed={byClass} onClick={() => setByClass((x) => !x)}>
          {byClass ? "Ungroup" : "Group by class"}
        </Button>
        <span className={cx("text-cap text-tk-ink-3 ml-auto", NUM)}>
          {shown.length} of {typed.length} · worked out from the ledger, as of {NOW.time}
        </span>
      </div>

      {picked.size ? (
        <div className="border-tk-accent-line bg-tk-accent-tint rounded-panel flex flex-wrap items-center gap-2 border px-3 py-2">
          <span className="text-ui text-tk-ink font-medium">{picked.size} selected</span>
          <Button size="s" tone="primary" onClick={() => request([...picked])}>
            Request top-ups
          </Button>
          <Button size="s" tone="ghost" onClick={() => setPicked(new Set())}>
            Clear
          </Button>
        </div>
      ) : null}

      <div className="border-tk-line rounded-panel overflow-x-auto border">
        <table className="w-full border-collapse [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
          <caption className="sr-only">Medicines and supplies, with stock at each place</caption>
          <thead className="bg-tk-sunk border-tk-line border-b">
            <tr>
              <th scope="col" className="w-9 px-3 py-2">
                <input
                  type="checkbox"
                  aria-label="Select every row shown"
                  checked={allPicked}
                  onChange={() =>
                    setPicked(allPicked ? new Set() : new Set(shown.map((r) => r.m.id)))
                  }
                  className="accent-tk-brand size-3.5"
                />
              </th>
              {head("name", "Medicine")}
              {on.map((c) => head(c.key, c.head, c.right))}
              <th scope="col" className="w-8">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Group key={g.c || "all"} title={g.c} n={g.rs.length} span={on.length + 3}>
                {g.rs.map((r) => (
                  <tr
                    key={r.m.id}
                    onClick={() => setOpen(r.m.id)}
                    className={cx(
                      "border-tk-line hover:bg-tk-hover group cursor-pointer border-b last:border-b-0",
                      picked.has(r.m.id) && "bg-tk-accent-tint",
                    )}
                  >
                    <td className="px-3 py-2.5 align-top" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.m.name}`}
                        checked={picked.has(r.m.id)}
                        onChange={() =>
                          setPicked((p) => {
                            const n = new Set(p);
                            if (n.has(r.m.id)) n.delete(r.m.id);
                            else n.add(r.m.id);
                            return n;
                          })
                        }
                        className="accent-tk-brand mt-0.5 size-3.5"
                      />
                    </td>
                    <td className="min-w-52 px-3 py-2.5 align-top">
                      <span className="flex flex-col gap-0.5">
                        <span className="text-ui text-tk-ink flex flex-wrap items-center gap-1.5 font-semibold">
                          {r.m.name}
                          {r.recalled ? <Tag state="doing">Recalled batch</Tag> : null}
                        </span>
                        <span className="text-cap text-tk-ink-3">
                          Issued per {r.i.unit} · packs {r.i.packs.join(" · ")}
                          {r.i.loose ? " · loose" : ""}
                          {r.i.brands.length
                            ? ` · ${r.i.brands.length} ${r.i.brands.length === 1 ? "brand" : "brands"}`
                            : ""}
                        </span>
                      </span>
                    </td>
                    {on.map((c) => (
                      <td
                        key={c.key}
                        className={cx(
                          "text-ui text-tk-ink-2 px-3 py-2.5 align-top whitespace-nowrap",
                          c.right && "text-right",
                        )}
                      >
                        <Cell k={c.key} r={r} />
                      </td>
                    ))}
                    <td className="pr-3 align-middle">
                      <ChevronRightIcon
                        {...ICON}
                        className="text-tk-ink-4 group-hover:text-tk-ink-2 size-4"
                      />
                    </td>
                  </tr>
                ))}
              </Group>
            ))}
            {shown.length === 0 ? (
              <tr>
                <td colSpan={on.length + 3} className="text-ui text-tk-ink-3 px-3 py-8 text-center">
                  Nothing matches this view and search.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Group({
  title,
  n,
  span,
  children,
}: {
  title: string;
  n: number;
  span: number;
  children: ReactNode;
}) {
  return (
    <>
      {title ? (
        <tr className="bg-tk-sunk border-tk-line border-b">
          <th
            scope="rowgroup"
            colSpan={span}
            className="text-cap text-tk-ink-2 px-3 py-1.5 text-left font-medium"
          >
            {title} <span className={cx("text-tk-ink-4", NUM)}>{n}</span>
          </th>
        </tr>
      ) : null}
      {children}
    </>
  );
}

function Flags({ flags }: { flags: Flag[] }) {
  if (!flags.length) return <span className="text-tk-ink-4">None</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {flags.map((f) => (
        <Label key={f} hue={f === "cd" ? "plum" : f === "high" ? "violet" : "slate"}>
          {FLAG_WORD[f]}
        </Label>
      ))}
    </span>
  );
}

/** A stock bar: share of the top-up held. Neutral fill; the word beside it says the state. */
function StockBar({ pct }: { pct: number | null }) {
  if (pct == null) return null;
  return (
    <span aria-hidden className="bg-tk-sunk rounded-mark ml-auto block h-1 w-20 overflow-hidden">
      <span
        className="bg-tk-accent-fill block h-full"
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </span>
  );
}

function StatusWord({ r }: { r: Row }) {
  if (!Object.keys(r.i.levels).length) return <span className="text-tk-ink-4">Not set</span>;
  if (r.d.out || r.d.low)
    return (
      <span className="flex flex-wrap gap-1">
        {r.d.out ? <Tag state="doing">{r.d.out} out</Tag> : null}
        {r.d.low ? <Tag>{r.d.low} low</Tag> : null}
      </span>
    );
  return r.d.byPlace.some((p) => p.status === "ok") ? <span>All OK</span> : <span>Over</span>;
}

function Cell({ k, r }: { k: ColKey; r: Row }) {
  switch (k) {
    case "form":
      return <>{r.m.form}</>;
    case "route":
      return r.i.route ? <>{r.i.route}</> : <span className="text-tk-ink-4">None</span>;
    case "cls":
      return <>{r.i.cls}</>;
    case "group":
      return <>{r.i.group}</>;
    case "sale":
      return <>{SALE_WORD[r.i.sale]}</>;
    case "ven":
      return <Chip>{r.m.ven}</Chip>;
    case "handling":
      return <Flags flags={r.i.flags} />;
    case "stock":
      return (
        <span
          className="flex flex-col items-end gap-1"
          title={
            r.d.byPlace.length
              ? r.d.byPlace
                  .map(
                    (p) =>
                      `${placeName(p.place)}: ${p.have}${p.level ? ` of ${p.level}` : ""}${p.status ? ` (${STATUS_WORD[p.status]})` : ""}`,
                  )
                  .join("\n")
              : "Not kept anywhere yet"
          }
        >
          <span className={cx("text-tk-ink", NUM)}>
            {units(r.d.have, r.i.unit)}
            {r.d.pct != null ? <span className="text-tk-ink-3"> · {r.d.pct}%</span> : null}
          </span>
          <StockBar pct={r.d.pct} />
        </span>
      );
    case "status":
      return <StatusWord r={r} />;
    case "expiry":
      return r.d.exp == null ? (
        <span className="text-tk-ink-4">No stock</span>
      ) : (
        <span className="flex flex-col">
          <span className={cx("text-tk-ink", NUM)}>{expDate(r.d.exp)}</span>
          <span className="text-cap text-tk-ink-3 flex items-center gap-1">
            in {r.d.exp} d{r.d.exp < 90 ? <Tag>Expiring</Tag> : null}
          </span>
        </span>
      );
    case "cover":
      return r.d.cover == null ? (
        <span className="text-tk-ink-4">No use</span>
      ) : (
        <span className={NUM}>{r.d.cover > 365 ? "365+ d" : `${r.d.cover} d`}</span>
      );
    case "checks":
      return r.d.checks.length ? (
        <span title={r.d.checks.map((c) => c.text).join("\n")}>
          <Tag state={r.d.checks.some((c) => c.severe) ? "doing" : "todo"}>
            {r.d.checks.length} {r.d.checks.length === 1 ? "issue" : "issues"}
          </Tag>
        </span>
      ) : (
        <span>Ready</span>
      );
    case "price":
      return r.i.free ? (
        <span>Free</span>
      ) : r.i.price == null ? (
        <span className="text-tk-ink-4">Not set</span>
      ) : (
        <span className="flex flex-col items-end">
          <span className={cx("text-tk-ink", NUM)}>{ugx(r.i.price)}</span>
          <span className="text-cap text-tk-ink-3">per {r.i.unit}</span>
        </span>
      );
  }
}

/* ─── One line's record ─────────────────────────────────────────────────────────────────────────────── */

type Tab = "overview" | "stock" | "batches" | "prices" | "history";

function MedRecord({
  row: r,
  asked,
  onAsk,
  onUndo,
  onBack,
}: {
  row: Row;
  asked: Record<string, number>;
  onAsk: (key: string, qty: number) => void;
  onUndo: (key: string) => void;
  onBack: () => void;
}) {
  const { s, say } = usePharm();
  const [tab, setTab] = useState<Tab>("overview");
  const [recall, setRecall] = useState(false);
  const batches = s.batches.filter((b) => b.med === r.m.id).sort((a, b) => a.months - b.months);
  const firstLive = batches.find((b) => !b.recalled && b.units > 0);
  const history = s.audit.filter((a) => a.details.includes(r.m.name));
  const I = (Icon: typeof PillIcon) => <Icon {...ICON} className="size-3.5" />;
  const status = (st: PlaceStatus | null) =>
    st == null ? (
      <span className="text-tk-ink-4">Not kept</span>
    ) : st === "out" ? (
      <Tag state="doing">Out</Tag>
    ) : st === "low" ? (
      <Tag>Low</Tag>
    ) : (
      <span>{STATUS_WORD[st]}</span>
    );

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="-mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="s"
          tone="ghost"
          onClick={onBack}
          icon={<ArrowLeftIcon {...ICON} className="size-3.5" />}
        >
          Medicines and supplies
        </Button>
        <span className="text-cap text-tk-ink-3">/</span>
        <span className="text-cap text-tk-ink-2">{r.m.name}</span>
      </div>

      <header className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-3 border-b pb-5">
        <span className="border-tk-line text-tk-ink-2 rounded-panel inline-flex size-11 items-center justify-center border">
          <PillIcon {...ICON} className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
          <h2 className="text-head text-tk-ink m-0 font-semibold">{r.m.name}</h2>
          <span className="text-ui text-tk-ink-2">
            {[r.m.form, r.i.route, `issued per ${r.i.unit}`].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Chip>{r.m.ven}</Chip>
          {r.i.flags.length ? <Flags flags={r.i.flags} /> : null}
          <StatusWord r={r} />
        </span>
      </header>

      {r.i.flags.includes("cd") ? (
        <p className="text-ui text-tk-ink-2 bg-tk-info-tint rounded-panel m-0 px-4 py-3">
          A controlled drug is received, counted and moved with a witness, on the Controlled drugs
          page. Its expiry cannot be corrected here.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {[
          {
            k: "On hand",
            v: units(r.d.have, r.i.unit),
            n: r.d.pct != null ? `${r.d.pct}% of top-up` : "No top-up set",
          },
          {
            k: "Cover",
            v: r.d.cover == null ? "No use" : `${r.d.cover} days`,
            n: `${r.i.usePerDay} a day, last 90 days`,
          },
          {
            k: "Nearest expiry",
            v: r.d.exp == null ? "No stock" : expDate(r.d.exp),
            n: r.d.exp == null ? "" : `in ${r.d.exp} days`,
          },
          {
            k: "Checks",
            v: r.d.checks.length ? `${r.d.checks.length} to fix` : "Ready",
            n: r.d.waste
              ? `${units(r.d.waste, r.i.unit)} expire before use`
              : "Nothing expires before use",
          },
        ].map((f) => (
          <div
            key={f.k}
            className="rounded-panel border-tk-line flex flex-col gap-0.5 border p-3.5"
          >
            <span className="text-cap text-tk-ink-3">{f.k}</span>
            <span className={cx("text-title text-tk-ink font-semibold", NUM)}>{f.v}</span>
            <span className="text-cap text-tk-ink-3">{f.n}</span>
          </div>
        ))}
      </div>

      <Views
        label="Record views"
        value={tab}
        onChange={(v) => setTab(v as Tab)}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "stock", label: "Stock per place", count: r.d.byPlace.length },
          { value: "batches", label: "Batches", count: batches.length },
          { value: "prices", label: "Prices and brands", count: r.i.brands.length || undefined },
          { value: "history", label: "History", count: history.length },
        ]}
      />

      {tab === "overview" ? (
        <div className="grid items-start gap-6 @4xl:grid-cols-2">
          <section className="flex flex-col gap-3">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">About</h3>
            <Details
              label="About this line"
              items={[
                { icon: I(PillIcon), label: "Medicine", value: r.m.name },
                {
                  icon: I(PillIcon),
                  label: "Strength",
                  value: "Not shown in this demo",
                  none: true,
                },
                { icon: I(PillIcon), label: "Form", value: r.m.form },
                { icon: I(PillIcon), label: "Route", value: r.i.route ?? "None", none: !r.i.route },
                { icon: I(PillIcon), label: "Type", value: TYPE_WORD[r.i.type] },
                { icon: I(PillIcon), label: "Class", value: r.i.cls },
                { icon: I(PillIcon), label: "Group", value: r.i.group },
                { icon: I(PillIcon), label: "Sale category", value: SALE_WORD[r.i.sale] },
                { icon: I(PillIcon), label: "Issued per", value: r.i.unit },
                {
                  icon: I(PillIcon),
                  label: "Packs",
                  value: `${r.i.packs.join(" · ")}${r.i.loose ? " · loose" : ""}`,
                },
                { icon: I(PillIcon), label: "VEN", value: <Chip>{r.m.ven}</Chip> },
                { icon: I(PillIcon), label: "Handling", value: <Flags flags={r.i.flags} /> },
                {
                  icon: I(PillIcon),
                  label: "Last reviewed",
                  value: `${r.i.reviewedDays} days ago`,
                },
                {
                  icon: I(PillIcon),
                  label: "Last moved",
                  value: r.i.lastMovedDays ? `${r.i.lastMovedDays} days ago` : "Today",
                },
              ]}
            />
          </section>
          <section className="flex flex-col gap-3">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">
              Checks to fix{" "}
              <span className={cx("text-tk-ink-3 font-normal", NUM)}>{r.d.checks.length}</span>
            </h3>
            {r.d.checks.length ? (
              <ul className="border-tk-line rounded-panel divide-tk-line m-0 list-none divide-y border p-0">
                {r.d.checks.map((c) => (
                  <li
                    key={c.text}
                    className="text-ui text-tk-ink flex items-center justify-between gap-2 px-4 py-2.5"
                  >
                    {c.text}
                    {c.severe ? <Tag state="doing">Fix first</Tag> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">Nothing to fix. This line is ready.</p>
            )}
            <p className="text-cap text-tk-ink-3 m-0">
              Read only here. Set-up changes (VEN, levels, prices, handling) are made in Set-up,
              Medicines.
            </p>
          </section>
        </div>
      ) : null}

      {tab === "stock" ? (
        <div className="border-tk-line rounded-panel overflow-x-auto border">
          <table className="w-full border-collapse [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
            <caption className="sr-only">Stock of {r.m.name} at each place</caption>
            <thead className="bg-tk-sunk border-tk-line border-b">
              <tr>
                {["Place", "On hand now", "Status", "Top up to", "Low below", ""].map((h, i) => (
                  <th
                    key={h || i}
                    scope="col"
                    className={cx(
                      "text-cap text-tk-ink-3 px-4 py-2 font-medium",
                      i === 1 || i === 3 || i === 4 ? "text-right" : "text-left",
                    )}
                  >
                    {h || <span className="sr-only">Request</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.d.byPlace.map((p) => {
                const key = `${r.m.id}:${p.place}`;
                const need = p.level ? Math.max(p.level - p.have, 0) : 0;
                const isStore = p.place === ("store" as PlaceId);
                return (
                  <tr key={p.place} className="border-tk-line border-b last:border-b-0">
                    <th
                      scope="row"
                      className="text-ui text-tk-ink px-4 py-2.5 text-left font-medium"
                    >
                      {placeName(p.place)}
                    </th>
                    <td className={cx("text-ui text-tk-ink px-4 py-2.5 text-right", NUM)}>
                      {units(p.have, r.i.unit)}
                    </td>
                    <td className="text-ui px-4 py-2.5">{status(p.status)}</td>
                    <td className={cx("text-ui text-tk-ink-2 px-4 py-2.5 text-right", NUM)}>
                      {p.level ?? <span className="text-tk-ink-4">Not set</span>}
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-4 py-2.5 text-right", NUM)}>
                      {p.level ? Math.ceil(p.level / 2) : <span className="text-tk-ink-4">—</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {asked[key] ? (
                        <span className="text-cap text-tk-ink-2 inline-flex items-center gap-2">
                          {isStore ? "On the order" : "Requested from store"}: {asked[key]}
                          <Button size="s" tone="ghost" onClick={() => onUndo(key)}>
                            Undo
                          </Button>
                        </span>
                      ) : need > 0 &&
                        (p.status === "out" || p.status === "low") &&
                        !r.i.flags.includes("cd") ? (
                        <Button
                          size="s"
                          onClick={() => {
                            onAsk(key, need);
                            say(
                              isStore
                                ? `${need} added to the next order`
                                : `${need} requested from the store`,
                            );
                          }}
                        >
                          {isStore ? `Add ${need} to the order` : `Request ${need} from store`}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === "batches" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-ui text-tk-ink-2">
              First to expire, first out.{" "}
              {firstLive ? (
                <>
                  Use first: <Code>{firstLive.batch}</Code> at {placeName(firstLive.place)}
                </>
              ) : (
                "No batch can be used."
              )}
            </span>
            {!r.i.flags.includes("cd") && batches.some((b) => !b.recalled) ? (
              <Button size="s" onClick={() => setRecall(true)}>
                Recall a batch
              </Button>
            ) : null}
          </div>
          <div className="border-tk-line rounded-panel overflow-x-auto border">
            <table className="w-full border-collapse [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
              <caption className="sr-only">Batches of {r.m.name}</caption>
              <thead className="bg-tk-sunk border-tk-line border-b">
                <tr>
                  {["Batch", "Place", "Expires", "On hand", "State"].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className={cx(
                        "text-cap text-tk-ink-3 px-4 py-2 font-medium",
                        h === "On hand" ? "text-right" : "text-left",
                      )}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className="border-tk-line border-b last:border-b-0">
                    <th scope="row" className="px-4 py-2.5 text-left font-normal">
                      <Code>{b.batch}</Code>
                    </th>
                    <td className="text-ui text-tk-ink px-4 py-2.5">{placeName(b.place)}</td>
                    <td className={cx("text-ui text-tk-ink-2 px-4 py-2.5", NUM)}>
                      {b.expires} <span className="text-tk-ink-3">· in {b.months * 30} d</span>
                    </td>
                    <td className={cx("text-ui text-tk-ink px-4 py-2.5 text-right", NUM)}>
                      {units(b.units, r.i.unit)}
                    </td>
                    <td className="text-ui px-4 py-2.5">
                      {b.recalled ? (
                        <Tag state="doing">Recalled: blocked</Tag>
                      ) : b.units === 0 ? (
                        <span className="text-tk-ink-4">Empty</span>
                      ) : b === firstLive ? (
                        <Tag state="live">Use first</Tag>
                      ) : b.months < 3 ? (
                        <Tag>Expiring</Tag>
                      ) : (
                        <span className="text-tk-ink-2">Can be used</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "prices" ? (
        <div className="grid items-start gap-6 @4xl:grid-cols-2">
          <section className="flex flex-col gap-3">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">
              Price, charged per {r.i.unit} issued
            </h3>
            <Details
              label="Prices"
              items={[
                {
                  icon: I(PillIcon),
                  label: "Cash",
                  value: r.i.free
                    ? "Free for every payer"
                    : r.i.price == null
                      ? "Not set"
                      : ugx(r.i.price),
                  none: r.i.price == null && !r.i.free,
                },
                {
                  icon: I(PillIcon),
                  label: "Last cost",
                  value: r.i.cost == null ? "Not received yet" : ugx(r.i.cost),
                  none: r.i.cost == null,
                },
                {
                  icon: I(PillIcon),
                  label: "Insurers",
                  value: "Same as cash unless set",
                },
                ...(r.i.price && !r.i.free
                  ? r.i.packs.map((n) => ({
                      icon: I(PillIcon),
                      label: `A pack of ${n}`,
                      value: ugx(r.i.price! * n),
                    }))
                  : []),
              ]}
            />
          </section>
          <section className="flex flex-col gap-3">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">
              Brands{" "}
              <span className={cx("text-tk-ink-3 font-normal", NUM)}>{r.i.brands.length}</span>
            </h3>
            {r.i.brands.length ? (
              <ul className="border-tk-line rounded-panel divide-tk-line m-0 list-none divide-y border p-0">
                {r.i.brands.map((b) => (
                  <li key={b.name} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <span className="text-ui text-tk-ink">{b.name}</span>
                    <span className="text-cap text-tk-ink-3">{b.maker} · price as the generic</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">
                No brand is mapped: it is stocked by its generic name.
              </p>
            )}
          </section>
        </div>
      ) : null}

      {tab === "history" ? (
        history.length ? (
          <ol className="border-tk-line rounded-panel divide-tk-line m-0 list-none divide-y border p-0">
            {history.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-2.5">
                <span className={cx("text-cap text-tk-ink-3 w-12 shrink-0 pt-0.5", NUM)}>
                  {a.at}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-ui text-tk-ink">{a.action}</span>
                  <span className="text-cap text-tk-ink-3">
                    {a.details} · {a.who}
                    {a.witness ? ` · witnessed by ${a.witness}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">
            Nothing recorded for this line in the audit trail yet.
          </p>
        )
      ) : null}

      {recall ? <RecallDialog medId={r.m.id} onClose={() => setRecall(false)} /> : null}
    </div>
  );
}
