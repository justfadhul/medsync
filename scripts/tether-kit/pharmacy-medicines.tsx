/**
 * Medicines and supplies (real workspace: /pharmacy/stock/medicines, the Set-up grid in operate mode). One row per
 * line with its stock at every place, after components/pharmacy/medicines/grid.tsx: tiles that filter, the type
 * switch, search, built-in views, sortable and hideable columns, group by class, a selection that requests top-ups,
 * and a record per line (about, stock per place, batches first to expire, prices and brands, history).
 * Status is a word, never a colour alone; red, amber and green stay for the patient. No strength or dose is shown.
 */
import type { PharmState, PlaceId, Ven } from "./pharmacy-data";
import type { CatalogueEntry, Flag, MedInfo, PlaceStatus } from "./pharmacy-med-info";
import type { LineEdit, RuleSet } from "./pharmacy-medicines-edit";
import type { ReactNode } from "react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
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
  Input,
  Label,
  NUM,
  Popover,
  RollNumber,
  SearchField,
  Segments,
  Switch,
  Tag,
} from "@/components/tether-kit";
import { Chip, Details, FormDialog, Views } from "./desk-frame";
import { MEDS, NOW, placeName, PLACES } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import {
  blankInfo,
  derive,
  FLAG_WORD,
  INFO,
  SALE_WORD,
  STATUS_WORD,
  TYPE_WORD,
  ugx,
} from "./pharmacy-med-info";
import { CatalogueDialog, EditDialog, RulesDialog, RULESETS } from "./pharmacy-medicines-edit";
import { RecallPage } from "./pharmacy-recall";
import { RecallDialog } from "./pharmacy-stock";

export type Row = ReturnType<typeof useRows>[number];
type Mode = "operate" | "edit";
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
  ven: (a, b) => (a.m.ven ? VEN_ORDER[a.m.ven] : 9) - (b.m.ven ? VEN_ORDER[b.m.ven] : 9),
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
  return useMemo(() => {
    const L = s.lines;
    const base = [
      ...MEDS.map((m) => ({
        id: m.id,
        name: m.name,
        form: m.form,
        ven: m.ven as Ven | null,
        info: INFO[m.id]!,
        local: null as string | null,
        added: false,
      })),
      ...L.added.map((x) => ({
        id: x.id,
        name: x.name,
        form: x.form,
        ven: null as Ven | null,
        info: x.info,
        local: x.local,
        added: true,
      })),
    ];
    return base
      .filter((x) => !L.stopped.includes(x.id))
      .map((x) => {
        const ven = x.id in L.ven ? L.ven[x.id]! : x.ven;
        const i: MedInfo = { ...x.info, ...L.edits[x.id] };
        const m = { id: x.id, name: x.name, form: x.form, ven };
        return {
          m,
          i,
          d: derive(x.id, ven, s.batches, i, x.local),
          local: x.local,
          added: x.added,
          recalled: s.batches.some((b) => b.med === x.id && b.recalled),
        };
      });
  }, [s.batches, s.lines]);
}

/** One audit line for a set-up change. */
function log(d: PharmState, who: string, action: string, details: string) {
  d.seq += 1;
  d.audit.unshift({
    id: `a${d.seq}`,
    at: NOW.time,
    today: true,
    who,
    cat: "Set-up",
    action,
    details,
    witness: null,
    tags: [],
  });
}

const BULK = "border-tk-line rounded-ctl text-cap bg-tk-surface text-tk-ink h-6 border px-1.5";
const plural = (unit: string) => (/(s|x|ch|sh)$/.test(unit) ? `${unit}es` : `${unit}s`);
const units = (n: number, unit: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? unit : plural(unit)}`;
const expDate = (days: number) => {
  const d = new Date(Date.UTC(2026, 11, 11) + days * 86_400_000);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
};

/** Medicines and supplies; a recall opens here as a view of this page ("recall:<id>"). */
export function MedicinesPage() {
  const { view, setView } = usePharm();
  const v = view("medicines", "list");
  if (v.startsWith("recall:"))
    return <RecallPage id={v.slice(7)} onBack={() => setView("medicines", "list")} />;
  return <MedicinesGrid mode="operate" />;
}
/** Set-up › Medicines and supplies: the same grid, with the list itself editable by the in-charge. */
export const SetupMedicines = () => <MedicinesGrid mode="edit" />;

function MedicinesGrid({ mode }: { mode: Mode }) {
  const rows = useRows();
  const { say, mut, me, inCharge } = usePharm();
  const edit = mode === "edit";
  const locked = inCharge ? undefined : IN_CHARGE_ONLY;
  const [picker, setPicker] = useState(false);
  const [rules, setRules] = useState<RuleSet | null>(null);
  const [flagOnly, setFlagOnly] = useState<Flag | null>(null);
  const [bulkVen, setBulkVen] = useState("");
  const [bulkPlace, setBulkPlace] = useState("");
  const [bulkLevel, setBulkLevel] = useState("");
  const addLines = (es: CatalogueEntry[], why: string | null) => {
    mut((d) => {
      for (const e of es) {
        d.seq += 1;
        d.lines.added.push({
          id: `n${d.seq}`,
          name: e.name,
          form: e.form,
          local: why,
          by: me,
          info: blankInfo(e),
        });
      }
      log(
        d,
        me,
        why ? "Local line added" : "Lines added from the catalogue",
        `${es.map((e) => e.name).join(", ")}${why ? ` · ${why}` : ""}`,
      );
    });
    say(
      `${es.length} ${es.length === 1 ? "line" : "lines"} added. Set VEN, packs, levels and price: the checks say what is missing.`,
    );
    setView("all");
    setQ(es.length === 1 ? es[0]!.name : "");
  };
  const [type, setType] = useState<"all" | "medicine" | "health_supply">("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<ViewKey>("all");
  const [cols, setCols] = useState<Record<ColKey, boolean>>(
    () => Object.fromEntries(COLS.map((c) => [c.key, c.on])) as Record<ColKey, boolean>,
  );
  const [sort, setSort] = useState<{ key: ColKey | "name"; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [byClass, setByClass] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [asked, setAsked] = useState<Record<string, number>>({});

  const typed = rows.filter((r) => type === "all" || r.i.type === type);
  const test = VIEWS.find((v) => v.key === view)!.test;
  const term = q.trim().toLowerCase();
  const shown = typed
    .filter(test)
    .filter((r) => !flagOnly || r.i.flags.includes(flagOnly))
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

  const names = (ids: string[]) =>
    ids.map((id) => rows.find((r) => r.m.id === id)?.m.name ?? id).join(", ");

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
          details: `${n} ${n === 1 ? "place" : "places"} · ${names(ids)}`,
          witness: null,
          tags: [],
        });
      });
      say(`${n} top-up ${n === 1 ? "request" : "requests"} sent. Store asks go on the next order.`);
    } else say("Nothing selected is low or out.");
    setPicked(new Set());
  };

  const openRow = open ? rows.find((r) => r.m.id === open) : undefined;
  if (openRow)
    return (
      <MedRecord
        row={openRow}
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
        mode={mode}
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
            <span className={cx("text-head text-tk-ink font-semibold", NUM)}>
              <RollNumber value={t.value} />
            </span>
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
        end={
          edit ? (
            <Button tone="primary" size="s" disabledReason={locked} onClick={() => setPicker(true)}>
              Add from the catalogue
            </Button>
          ) : undefined
        }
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

      {edit ? (
        <div
          role="group"
          aria-label="Rules for medicines"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="text-cap text-tk-ink-3 mr-1 font-medium">Rules</span>
          {RULESETS.map((g) => {
            const n = g.flag ? rows.filter((r) => r.i.flags.includes(g.flag!)).length : rows.length;
            return (
              <button
                key={g.id}
                type="button"
                aria-haspopup="dialog"
                aria-label={`${g.scope}: ${g.rules.length} rules, ${n} lines`}
                onClick={() => setRules(g)}
                className={cx(
                  "text-cap border-tk-line text-tk-ink-2 hover:bg-tk-hover rounded-ctl inline-flex items-center gap-1 border px-2 py-1",
                  FOCUS,
                )}
              >
                {g.scope} <span className={cx("text-tk-ink-4", NUM)}>· {n}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {flagOnly ? (
        <div className="text-ui text-tk-ink-2 flex flex-wrap items-center gap-2">
          Showing lines where handling has <Label>{FLAG_WORD[flagOnly]}</Label>
          <Button size="s" tone="ghost" onClick={() => setFlagOnly(null)}>
            Clear
          </Button>
        </div>
      ) : null}

      {picked.size ? (
        <div className="border-tk-accent-line bg-tk-accent-tint rounded-panel flex flex-wrap items-center gap-2 border px-3 py-2">
          <span className="text-ui text-tk-ink font-medium">{picked.size} selected</span>
          {edit ? (
            <>
              <span className="inline-flex items-center gap-1">
                <select
                  aria-label="VEN class for the selected lines"
                  value={bulkVen}
                  onChange={(e) => setBulkVen(e.target.value)}
                  className={cx(BULK, FOCUS)}
                >
                  <option value="">Set VEN…</option>
                  <option>Vital</option>
                  <option>Essential</option>
                  <option>Necessary</option>
                </select>
                <Button
                  size="s"
                  disabledReason={locked ?? (bulkVen ? undefined : "Choose a class first")}
                  onClick={() => {
                    mut((d) => {
                      for (const id of picked) d.lines.ven[id] = bulkVen as Ven;
                      log(d, me, `VEN set to ${bulkVen}`, names([...picked]));
                    });
                    say(
                      `VEN set to ${bulkVen} on ${picked.size} ${picked.size === 1 ? "line" : "lines"}.`,
                    );
                    setBulkVen("");
                  }}
                >
                  Apply
                </Button>
              </span>
              <span className="inline-flex items-center gap-1">
                <select
                  aria-label="Place for the top-up level"
                  value={bulkPlace}
                  onChange={(e) => setBulkPlace(e.target.value)}
                  className={cx(BULK, FOCUS)}
                >
                  <option value="">Top-up at…</option>
                  {PLACES.filter((p) => p.live).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  inputMode="numeric"
                  aria-label="Top-up level, in each line's own unit"
                  placeholder="Level"
                  value={bulkLevel}
                  onChange={(e) => setBulkLevel(e.target.value.replace(/\D/g, ""))}
                  className={cx(BULK, "w-20", NUM, FOCUS)}
                />
                <Button
                  size="s"
                  disabledReason={
                    locked ??
                    (bulkPlace && Number(bulkLevel) > 0 ? undefined : "Choose a place and a level")
                  }
                  onClick={() => {
                    mut((d) => {
                      for (const id of picked) {
                        const r = rows.find((x) => x.m.id === id)!;
                        d.lines.edits[id] = {
                          ...d.lines.edits[id],
                          levels: { ...r.i.levels, [bulkPlace]: Number(bulkLevel) },
                        };
                      }
                      log(
                        d,
                        me,
                        `Top-up level set to ${bulkLevel} at ${placeName(bulkPlace)}`,
                        names([...picked]),
                      );
                    });
                    say(`Top-up level set at ${placeName(bulkPlace)}.`);
                    setBulkPlace("");
                    setBulkLevel("");
                  }}
                >
                  Apply
                </Button>
              </span>
              <Button
                size="s"
                disabledReason={locked}
                onClick={() => {
                  mut((d) => {
                    for (const id of picked)
                      d.lines.edits[id] = { ...d.lines.edits[id], free: true };
                    log(d, me, "Marked free for every payer", names([...picked]));
                  });
                  say(`${picked.size} ${picked.size === 1 ? "line" : "lines"} marked free.`);
                }}
              >
                Mark free
              </Button>
            </>
          ) : null}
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
                  <Fragment key={r.m.id}>
                    <tr
                      onClick={() => setPeek((p) => (p === r.m.id ? null : r.m.id))}
                      aria-expanded={peek === r.m.id}
                      className={cx(
                        "border-tk-line hover:bg-tk-hover group cursor-pointer border-b last:border-b-0",
                        picked.has(r.m.id) && "bg-tk-accent-tint",
                        peek === r.m.id && "bg-tk-sunk",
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
                          className={cx(
                            "text-tk-ink-4 group-hover:text-tk-ink-2 ease-tk size-4 transition-transform duration-150 motion-reduce:transition-none",
                            peek === r.m.id && "rotate-90",
                          )}
                        />
                      </td>
                    </tr>
                    {peek === r.m.id ? (
                      <tr className="border-tk-line border-b">
                        <td colSpan={on.length + 3} className="bg-tk-sunk p-0">
                          <Peek row={r} edit={edit} onOpen={() => setOpen(r.m.id)} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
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
      {edit ? (
        <>
          <CatalogueDialog
            open={picker}
            stocked={rows.map((r) => r.m.name)}
            onAdd={(es) => addLines(es, null)}
            onLocal={(e, why) => addLines([e], why)}
            onClose={() => setPicker(false)}
          />
          <RulesDialog
            set={rules}
            count={
              rules?.flag ? rows.filter((r) => r.i.flags.includes(rules.flag!)).length : rows.length
            }
            onShow={() => {
              setFlagOnly(rules?.flag ?? null);
              setView("all");
              setRules(null);
            }}
            onClose={() => setRules(null)}
          />
        </>
      ) : null}
    </>
  );
}

/* ─── Set-up: a line's properties, opened under its row (as in the set-up prototype) ───────────────── */

const FLAG_ORDER: Flag[] = ["cd", "high", "cold", "freeze", "sterile"];
const FLAG_HINT: Record<Flag, string> = {
  cd: "A register at every place that holds it; every movement out needs a witness on duty.",
  high: "Counted blind at every shift handover with the controlled medicines.",
  cold: "Listed in the fridge it is kept in; an excursion asks what was done with it.",
  freeze: "A freeze excursion asks for a shake test before use.",
  sterile: "Kept sealed; a broken pack is written off, not issued.",
};

function H({ children }: { children: ReactNode }) {
  return <h4 className="text-cap text-tk-ink-3 m-0 font-medium">{children}</h4>;
}

function Peek({ row: r, edit, onOpen }: { row: Row; edit: boolean; onOpen: () => void }) {
  const { s, say, mut, me, inCharge } = usePharm();
  const locked = !edit
    ? "Changed in Set-up, Medicines and supplies"
    : inCharge
      ? undefined
      : IN_CHARGE_ONLY;
  /* The row's table scrolls sideways; the panel keeps to the visible width and stays put. */
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState<number>();
  useEffect(() => {
    const scroller = box.current?.closest<HTMLElement>(".overflow-x-auto");
    if (!scroller) return;
    const ro = new ResizeObserver(() => setW(scroller.clientWidth));
    ro.observe(scroller);
    return () => ro.disconnect();
  }, []);

  const patch = (p: Partial<MedInfo>, action: string, what = r.m.name) =>
    mut((d) => {
      d.lines.edits[r.m.id] = { ...d.lines.edits[r.m.id], ...p };
      log(d, me, action, what);
    });

  const [draft, setDraft] = useState<Partial<Record<PlaceId, string>>>({});
  const [price, setPrice] = useState<string | null>(null);
  const [brand, setBrand] = useState("");
  const [maker, setMaker] = useState("");
  const [openSet, setOpenSet] = useState<string | null>(null);

  const commitLevel = (place: PlaceId) => {
    const raw = draft[place];
    if (raw == null) return;
    const now = r.i.levels[place];
    const next = raw.trim() === "" ? undefined : Number(raw);
    setDraft((x) => {
      const n = { ...x };
      delete n[place];
      return n;
    });
    if (next === now || (next != null && !(next > 0))) return;
    const levels = { ...r.i.levels };
    if (next == null) delete levels[place];
    else levels[place] = next;
    patch(
      { levels },
      next == null
        ? `No longer kept at ${placeName(place)}`
        : `Top-up level set to ${next} at ${placeName(place)}`,
    );
    say(
      next == null
        ? `${r.m.name} is no longer kept at ${placeName(place)}.`
        : `${r.m.name}: top up to ${next} at ${placeName(place)}.`,
    );
  };
  const commitPrice = () => {
    if (price == null) return;
    const n = price.trim() === "" ? null : Number(price);
    setPrice(null);
    if (n === r.i.price || (n != null && !(n >= 0))) return;
    patch({ price: n }, n == null ? "Cash price cleared" : `Cash price set to ${ugx(n)}`);
    say(n == null ? "Cash price cleared." : `${r.m.name}: ${ugx(n)} per ${r.i.unit}.`);
  };

  const sets = RULESETS.filter((x) => !x.flag || r.i.flags.includes(x.flag));
  const history = s.audit.filter((a) => a.details.includes(r.m.name)).slice(0, 5);
  const batches = s.batches.filter((b) => b.med === r.m.id).sort((a, b) => a.months - b.months);
  const firstLive = batches.find((b) => !b.recalled && b.units > 0);
  const places = PLACES.map((p) => {
    const b = r.d.byPlace.find((x) => x.place === p.id);
    return { p, level: r.i.levels[p.id], have: b?.have ?? 0, st: b?.status ?? null };
  });
  const kept = places.filter((x) => x.level != null).length;
  const figures = [
    {
      k: "On hand",
      v: units(r.d.have, r.i.unit),
      n: r.d.pct != null ? `${r.d.pct}% of the top-up total` : "No top-up set",
    },
    {
      k: "Cover",
      v: r.d.cover == null ? "No use" : `${r.d.cover} days`,
      n: `${r.i.usePerDay} a day, last 90 days`,
    },
    {
      k: "Nearest expiry",
      v: r.d.exp == null ? "No stock" : expDate(r.d.exp),
      n: r.d.exp == null ? "Nothing received" : `in ${r.d.exp} days`,
    },
    {
      k: "Checks",
      v: r.d.checks.length ? `${r.d.checks.length} to fix` : "Ready",
      n: r.i.reviewedDays ? `Reviewed ${r.i.reviewedDays} days ago` : "Reviewed today",
    },
  ];

  /* Outside Set-up the row only needs the essentials; the full record has the rest. */
  if (!edit) {
    const facts: [string, React.ReactNode][] = [
      ["On hand", units(r.d.have, r.i.unit)],
      ["Cover", r.d.cover == null ? "No use" : `${r.d.cover} days`],
      [
        "Use first",
        firstLive ? (
          <>
            <Code>{firstLive.batch}</Code>
            {r.d.exp != null ? ` · ${expDate(r.d.exp)}` : ""}
          </>
        ) : (
          "No stock"
        ),
      ],
      [
        "Price",
        r.i.free ? "Free" : r.i.price == null ? "Not set" : `${ugx(r.i.price)} per ${r.i.unit}`,
      ],
    ];
    return (
      <div
        ref={box}
        style={w ? { width: w } : undefined}
        role="region"
        aria-label={`${r.m.name}: properties`}
        className="sticky left-0 flex flex-col gap-3 px-4 py-3 whitespace-normal @3xl:pl-12"
      >
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-2 @3xl:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-cap text-tk-ink-3">{k}</dt>
              <dd className={cx("text-ui text-tk-ink m-0 font-medium", NUM)}>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className={cx("text-cap text-tk-ink-2 flex flex-wrap gap-x-3 gap-y-1", NUM)}>
            {places
              .filter((x) => x.level != null || x.have > 0)
              .map((x) => (
                <span key={x.p.id}>
                  {placeName(x.p.id)} <span className="text-tk-ink font-medium">{x.have}</span>
                </span>
              ))}
          </span>
          <Button size="s" tone="ghost" onClick={onOpen}>
            Open the full record
          </Button>
        </div>
      </div>
    );
  }
  const CARD = "bg-tk-surface border-tk-line rounded-panel flex min-w-0 flex-col gap-3 border p-4";

  return (
    <div
      ref={box}
      style={w ? { width: w } : undefined}
      role="region"
      aria-label={`${r.m.name}: properties`}
      className="sticky left-0 flex flex-col gap-4 px-4 py-4 whitespace-normal"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-semibold">{r.m.name}</span>
          <span className="text-cap text-tk-ink-3">
            {[r.m.form, r.i.route, `issued per ${r.i.unit}`, r.i.cls].filter(Boolean).join(" · ")}
            {!edit
              ? " · read only here: set-up changes are made in Set-up"
              : locked
                ? " · changes are the in-charge's"
                : " · changes save as you make them"}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {edit ? (
            <Button
              size="s"
              disabledReason={locked}
              onClick={() => {
                patch({ reviewedDays: 0 }, "Line reviewed");
                say(`${r.m.name} marked reviewed.`);
              }}
            >
              Mark reviewed
            </Button>
          ) : null}
          <Button size="s" tone="ghost" onClick={onOpen}>
            Open the full record
          </Button>
        </span>
      </div>

      <dl className="bg-tk-surface border-tk-line rounded-panel divide-tk-line m-0 grid grid-cols-2 divide-y border @3xl:grid-cols-4 @3xl:divide-x @3xl:divide-y-0">
        {figures.map((f) => (
          <div key={f.k} className="flex min-w-0 flex-col gap-0.5 px-4 py-3">
            <dt className="text-cap text-tk-ink-3">{f.k}</dt>
            <dd className={cx("text-head text-tk-ink m-0 font-semibold", NUM)}>{f.v}</dd>
            <dd className="text-cap text-tk-ink-3 m-0">{f.n}</dd>
          </div>
        ))}
      </dl>

      {r.d.checks.length ? (
        <div role="note" className={cx(CARD, "gap-1.5 py-3")}>
          <span className="text-ui text-tk-ink font-semibold">Checks to fix</span>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {r.d.checks.map((c) => (
              <li key={c.text} className="text-ui text-tk-ink-2 flex flex-wrap items-center gap-2">
                {c.text}
                {c.severe ? <Tag state="doing">Fix first</Tag> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className={CARD}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <H>Stock and top-up levels</H>
              <span className="text-cap text-tk-ink-3">
                Kept at {kept} of {places.length} · low below half · blank = not kept
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] border-collapse">
                <caption className="sr-only">Stock and top-up levels for {r.m.name}</caption>
                <thead>
                  <tr>
                    {["Place", "On hand", "", "Top up to", "Low below"].map((h, i) => (
                      <th
                        key={h || i}
                        scope="col"
                        className={cx(
                          "text-cap text-tk-ink-3 pb-1.5 font-medium",
                          i === 0 || i === 2 ? "text-left" : "text-right",
                        )}
                      >
                        {h ? h : <span className="sr-only">State</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {places.map(({ p, level, have, st }) => {
                    const pct = level ? Math.round((have / level) * 100) : null;
                    return (
                      <tr key={p.id} className="border-tk-line border-t">
                        <th
                          scope="row"
                          className="text-ui text-tk-ink py-1.5 pr-3 text-left font-normal"
                        >
                          {p.name}
                        </th>
                        <td className={cx("text-ui text-tk-ink py-1.5 text-right", NUM)}>
                          {level == null && !have ? <span className="text-tk-ink-4">—</span> : have}
                        </td>
                        <td className="py-1.5 pl-3">
                          {level == null ? (
                            <span className="text-cap text-tk-ink-4">Not kept</span>
                          ) : (
                            <span className="flex items-center gap-2">
                              <span
                                aria-hidden
                                className="bg-tk-sunk rounded-mark block h-1 w-16 overflow-hidden"
                              >
                                <span
                                  className="bg-tk-accent-fill block h-full"
                                  style={{ width: `${Math.min(100, pct ?? 0)}%` }}
                                />
                              </span>
                              {st === "out" ? (
                                <Tag state="doing">Out</Tag>
                              ) : st === "low" ? (
                                <Tag>Low</Tag>
                              ) : (
                                <span className="text-cap text-tk-ink-3">
                                  {st ? STATUS_WORD[st] : ""}
                                </span>
                              )}
                            </span>
                          )}
                        </td>
                        <td className="py-1 text-right">
                          <Input
                            aria-label={`Top up to at ${p.name}`}
                            inputMode="numeric"
                            placeholder="Not kept"
                            disabledReason={locked}
                            value={draft[p.id] ?? (level == null ? "" : String(level))}
                            onChange={(e) =>
                              setDraft((x) => ({ ...x, [p.id]: e.target.value.replace(/\D/g, "") }))
                            }
                            onBlur={() => commitLevel(p.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitLevel(p.id);
                            }}
                            className={cx("ml-auto w-24", NUM)}
                          />
                        </td>
                        <td className={cx("text-ui text-tk-ink-3 py-1.5 text-right", NUM)}>
                          {level == null ? "—" : Math.ceil(level / 2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className={CARD}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <H>Batches · first to expire, first out</H>
              {firstLive ? (
                <span className="text-cap text-tk-ink-3">
                  Use first: <Code>{firstLive.batch}</Code> at {placeName(firstLive.place)}
                </span>
              ) : null}
            </div>
            {batches.length ? (
              <ul className="m-0 flex list-none flex-col p-0">
                {batches.map((b) => (
                  <li
                    key={b.id}
                    className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5 first:border-t-0"
                  >
                    <Code>{b.batch}</Code>
                    <span className="text-ui text-tk-ink-2">{placeName(b.place)}</span>
                    <span className={cx("text-ui text-tk-ink-2", NUM)}>expires {b.expires}</span>
                    <span className="ml-auto flex items-center gap-2">
                      <span className={cx("text-ui text-tk-ink", NUM)}>
                        {units(b.units, r.i.unit)}
                      </span>
                      {b.recalled ? (
                        <Tag state="doing">Recalled</Tag>
                      ) : b === firstLive ? (
                        <Tag>Use first</Tag>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">No stock received yet.</p>
            )}
          </section>
          <div className="grid items-start gap-4 @3xl:grid-cols-2">
            <section className={CARD}>
              <H>Price, per {r.i.unit} issued</H>
              <Switch
                label="Free for every payer"
                checked={r.i.free}
                disabledReason={locked}
                onChange={(on) => {
                  patch({ free: on }, on ? "Marked free for every payer" : "No longer free");
                  say(
                    on ? `${r.m.name} is free for every payer.` : `${r.m.name} is charged again.`,
                  );
                }}
              />
              {r.i.free ? null : (
                <Input
                  aria-label={`Cash price per ${r.i.unit}`}
                  inputMode="numeric"
                  lead="UGX"
                  unit={`per ${r.i.unit}`}
                  placeholder="Not set"
                  disabledReason={locked}
                  value={price ?? (r.i.price == null ? "" : String(r.i.price))}
                  onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))}
                  onBlur={commitPrice}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitPrice();
                  }}
                  className={cx("w-full", NUM)}
                />
              )}
              <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2">
                {(
                  [
                    ["Last cost", r.i.cost == null ? "Not received yet" : ugx(r.i.cost)],
                    [
                      "Margin",
                      r.i.cost && r.i.price && !r.i.free
                        ? `${Math.round(((r.i.price - r.i.cost) / r.i.cost) * 100)}%`
                        : "—",
                    ],
                    ...(r.i.price && !r.i.free
                      ? r.i.packs.map((n) => [`A pack of ${n}`, ugx(r.i.price! * n)])
                      : []),
                    ["Insurers", "Same as cash unless set"],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="flex min-w-0 flex-col gap-0.5">
                    <dt className="text-cap text-tk-ink-3">{k}</dt>
                    <dd className={cx("text-ui text-tk-ink m-0", NUM)}>{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className={CARD}>
              <H>Brands · {r.i.brands.length}</H>
              {r.i.brands.length ? (
                <ul className="m-0 flex list-none flex-col p-0">
                  {r.i.brands.map((b) => (
                    <li
                      key={b.name}
                      className="border-tk-line flex items-center gap-2 border-t py-1.5 first:border-t-0"
                    >
                      <span className="text-ui text-tk-ink">{b.name}</span>
                      <span className="text-cap text-tk-ink-3">{b.maker}</span>
                      <Button
                        size="s"
                        tone="ghost"
                        className="ml-auto"
                        disabledReason={locked}
                        onClick={() => {
                          patch(
                            { brands: r.i.brands.filter((x) => x.name !== b.name) },
                            "Brand removed",
                            `${r.m.name} · ${b.name}`,
                          );
                          say(`${b.name} removed.`);
                        }}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ui text-tk-ink-3 m-0">
                  No brands mapped. Dispensing records the generic name only.
                </p>
              )}
              {locked ? null : (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    aria-label="Brand name"
                    placeholder="Brand name"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="min-w-0 flex-1 basis-32"
                  />
                  <Input
                    aria-label="Maker"
                    placeholder="Maker"
                    value={maker}
                    onChange={(e) => setMaker(e.target.value)}
                    className="min-w-0 flex-1 basis-28"
                  />
                  <Button
                    size="s"
                    disabledReason={
                      !brand.trim()
                        ? "Type the brand name"
                        : r.i.brands.some(
                              (x) => x.name.toLowerCase() === brand.trim().toLowerCase(),
                            )
                          ? "Already mapped"
                          : undefined
                    }
                    onClick={() => {
                      const b = { name: brand.trim(), maker: maker.trim() || "Maker not given" };
                      patch(
                        { brands: [...r.i.brands, b] },
                        "Brand added",
                        `${r.m.name} · ${b.name}`,
                      );
                      say(`${b.name} added. Check it is on the NDA register before stocking it.`);
                      setBrand("");
                      setMaker("");
                    }}
                  >
                    Add brand
                  </Button>
                </div>
              )}
            </section>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className={CARD}>
            <H>Classification</H>
            <div className="flex flex-col gap-1.5">
              <span className="text-cap text-tk-ink-2 font-medium">VEN class</span>
              {locked ? (
                <span className="text-ui text-tk-ink">{r.m.ven ?? "Not set"}</span>
              ) : (
                <Segments
                  label="VEN class"
                  value={(r.m.ven ?? "") as Ven}
                  options={(["Vital", "Essential", "Necessary"] as Ven[]).map((v) => ({
                    value: v,
                    label: v,
                  }))}
                  onChange={(v) => {
                    mut((d) => {
                      d.lines.ven[r.m.id] = v;
                      log(d, me, `VEN set to ${v}`, r.m.name);
                    });
                    say(`${r.m.name} is ${v}.`);
                  }}
                />
              )}
              <span className="text-cap text-tk-ink-3">Budget cuts never touch a Vital line.</span>
            </div>
            <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2.5">
              {(
                [
                  ["Class", r.i.cls],
                  ["Group", r.i.group],
                  ["Type", TYPE_WORD[r.i.type]],
                  ["Sale category", SALE_WORD[r.i.sale]],
                  ["Form and route", [r.m.form, r.i.route].filter(Boolean).join(" · ")],
                  ["Packs", `${r.i.packs.join(" · ")}${r.i.loose ? " · loose" : ""}`],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex min-w-0 flex-col gap-0.5">
                  <dt className="text-cap text-tk-ink-3">{k}</dt>
                  <dd className="text-ui text-tk-ink m-0">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-cap text-tk-ink-3 m-0">
              Strength, form and route make the line: a different one is added from the catalogue.
            </p>
          </section>

          <section className={CARD}>
            <H>Handling</H>
            <div className="flex flex-col gap-2">
              {FLAG_ORDER.map((f) => (
                <Checkbox
                  key={f}
                  label={FLAG_WORD[f] === "CD" ? "Controlled drug" : FLAG_WORD[f]}
                  note={FLAG_HINT[f]}
                  checked={r.i.flags.includes(f)}
                  disabledReason={
                    locked ??
                    (f === "cd" && r.i.nationalControlled
                      ? "On the national controlled list: it cannot be taken off here"
                      : undefined)
                  }
                  onChange={() => {
                    const on = r.i.flags.includes(f);
                    patch(
                      { flags: on ? r.i.flags.filter((x) => x !== f) : [...r.i.flags, f] },
                      `${FLAG_WORD[f]} ${on ? "removed" : "added"}`,
                    );
                    say(`${r.m.name}: ${FLAG_WORD[f]} ${on ? "removed" : "added"}.`);
                  }}
                />
              ))}
            </div>
          </section>

          <section className={CARD}>
            <H>Rules that apply · {sets.length}</H>
            <ul className="m-0 flex list-none flex-col p-0">
              {sets.map((x) => (
                <li key={x.id} className="border-tk-line border-t first:border-t-0">
                  <button
                    type="button"
                    aria-expanded={openSet === x.id}
                    onClick={() => setOpenSet((o) => (o === x.id ? null : x.id))}
                    className={cx(
                      "text-ui hover:bg-tk-hover rounded-ctl -mx-1.5 flex w-[calc(100%+0.75rem)] items-center gap-2 px-1.5 py-2 text-left",
                      FOCUS,
                    )}
                  >
                    <ChevronRightIcon
                      {...ICON}
                      className={cx(
                        "text-tk-ink-3 ease-tk size-3.5 transition-transform duration-150 motion-reduce:transition-none",
                        openSet === x.id && "rotate-90",
                      )}
                    />
                    <span className="text-tk-ink font-medium">{x.scope}</span>
                    <span className={cx("text-cap text-tk-ink-3 ml-auto", NUM)}>
                      {x.rules.length} rules
                    </span>
                  </button>
                  {openSet === x.id ? (
                    <ul className="m-0 flex list-disc flex-col gap-1 pb-2 pl-9">
                      {x.rules.map((t) => (
                        <li key={t} className="text-ui text-tk-ink-2">
                          {t}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="text-cap text-tk-ink-3 m-0">
              A rule changes in Set-up, Rules, once two people sign.
            </p>
          </section>
          <section className={CARD}>
            <H>History</H>
            {history.length ? (
              <ol className="m-0 flex list-none flex-col p-0">
                {history.map((h) => (
                  <li
                    key={h.id}
                    className="border-tk-line flex flex-col gap-0.5 border-t py-1.5 first:border-t-0"
                  >
                    <span className="text-ui text-tk-ink">{h.action}</span>
                    <span className="text-cap text-tk-ink-3">
                      {h.who} · {h.at}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">No changes recorded today.</p>
            )}
          </section>
        </div>
      </div>
    </div>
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
      return r.m.ven ? <Chip>{r.m.ven}</Chip> : <span className="text-tk-ink-4">Not set</span>;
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
  mode,
}: {
  row: Row;
  asked: Record<string, number>;
  onAsk: (key: string, qty: number) => void;
  onUndo: (key: string) => void;
  onBack: () => void;
  mode: Mode;
}) {
  const { s, say, mut, me, inCharge } = usePharm();
  const edit = mode === "edit";
  const locked = inCharge ? undefined : IN_CHARGE_ONLY;
  const [editing, setEditing] = useState(false);
  const [stop, setStop] = useState(false);
  const [brand, setBrand] = useState("");
  const [maker, setMaker] = useState("");
  const patch = (p: Partial<MedInfo>, action: string) =>
    mut((d) => {
      d.lines.edits[r.m.id] = { ...d.lines.edits[r.m.id], ...p };
      log(d, me, action, r.m.name);
    });
  const save = (e: LineEdit) => {
    mut((d) => {
      d.lines.ven[r.m.id] = e.ven;
      d.lines.edits[r.m.id] = { ...d.lines.edits[r.m.id], ...e.info, reviewedDays: 0 };
      log(d, me, "Line changed", `${r.m.name} · class, VEN, handling, packs, levels or price`);
    });
    say(`${r.m.name} saved.`);
    setEditing(false);
  };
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
          {r.m.ven ? <Chip>{r.m.ven}</Chip> : <span className="text-tk-ink-4">Not set</span>}
          {r.i.flags.length ? <Flags flags={r.i.flags} /> : null}
          <StatusWord r={r} />
          {r.local ? <Label>Local</Label> : null}
        </span>
        {edit ? (
          <span className="flex flex-wrap items-center gap-2">
            <Button
              size="s"
              tone="primary"
              disabledReason={locked}
              onClick={() => setEditing(true)}
            >
              Edit this line
            </Button>
            <Button
              size="s"
              disabledReason={locked}
              onClick={() => {
                patch({ reviewedDays: 0 }, "Line reviewed");
                say(`${r.m.name} marked reviewed.`);
              }}
            >
              Mark reviewed
            </Button>
            <Button
              size="s"
              tone="ghost"
              disabledReason={
                locked ??
                (r.d.have > 0
                  ? "It still has stock: issue, return or write it off first"
                  : undefined)
              }
              onClick={() => setStop(true)}
            >
              Stop stocking
            </Button>
          </span>
        ) : null}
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
                {
                  icon: I(PillIcon),
                  label: "VEN",
                  value: r.m.ven ? <Chip>{r.m.ven}</Chip> : "Not set",
                },
                { icon: I(PillIcon), label: "Handling", value: <Flags flags={r.i.flags} /> },
                {
                  icon: I(PillIcon),
                  label: "Last reviewed",
                  value: r.i.reviewedDays ? `${r.i.reviewedDays} days ago` : "Today",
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
              {edit
                ? "A different strength, form or route is its own line, with its own stock and price. Add it from the catalogue."
                : "Read only here. Set-up changes (VEN, levels, prices, handling) are made in Set-up, Medicines."}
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
                    <span className="text-cap text-tk-ink-3 flex items-center gap-2">
                      {b.maker} · price as the generic
                      {edit ? (
                        <Button
                          size="s"
                          tone="ghost"
                          disabledReason={locked}
                          aria-label={`Remove ${b.name}`}
                          onClick={() =>
                            patch(
                              { brands: r.i.brands.filter((x) => x.name !== b.name) },
                              `Brand removed: ${b.name}`,
                            )
                          }
                        >
                          Remove
                        </Button>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">
                No brand is mapped: it is stocked by its generic name.
              </p>
            )}
            {edit ? (
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                  Brand name
                  <input
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className={cx(BULK, "text-ui h-7 w-40 font-normal", FOCUS)}
                  />
                </label>
                <label className="text-cap text-tk-ink-2 flex flex-col gap-1 font-medium">
                  Maker
                  <input
                    value={maker}
                    onChange={(e) => setMaker(e.target.value)}
                    className={cx(BULK, "text-ui h-7 w-40 font-normal", FOCUS)}
                  />
                </label>
                <Button
                  disabledReason={
                    locked ??
                    (brand.trim().length < 2 || maker.trim().length < 2
                      ? "Name the brand and its maker"
                      : r.i.brands.some((b) => b.name.toLowerCase() === brand.trim().toLowerCase())
                        ? "That brand is already mapped"
                        : undefined)
                  }
                  onClick={() => {
                    patch(
                      { brands: [...r.i.brands, { name: brand.trim(), maker: maker.trim() }] },
                      `Brand added: ${brand.trim()}`,
                    );
                    setBrand("");
                    setMaker("");
                  }}
                >
                  Add brand
                </Button>
                <span className="text-cap text-tk-ink-3 basis-full">
                  Check each brand is on the national register before you stock it.
                </span>
              </div>
            ) : null}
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
      {editing ? <EditDialog row={r} onSave={save} onClose={() => setEditing(false)} /> : null}
      <FormDialog
        open={stop}
        onClose={() => setStop(false)}
        title={`Stop stocking ${r.m.name}?`}
        description="It leaves the list and can no longer be ordered, received or dispensed. Its history stays in the audit trail, and it can be added again from the catalogue."
        submit="Stop stocking"
        onSubmit={() => {
          mut((d) => {
            d.lines.stopped.push(r.m.id);
            log(d, me, "Stopped stocking", r.m.name);
          });
          say(`${r.m.name} is no longer stocked.`);
          setStop(false);
          onBack();
        }}
      >
        <p className="text-ui text-tk-ink-2 m-0">
          Nothing is on hand at any place, so nothing is stranded.
        </p>
      </FormDialog>
    </div>
  );
}
