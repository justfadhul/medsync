/**
 * Sample storage: where every kept specimen and isolate sits (unit, rack, box, position), what is waiting to be
 * stored, finding one and asking for it back, what is due for disposal and the disposal log, a fridge excursion
 * and what it touched, the retention policy, and the inventory figures. Temperatures are the Equipment page's own
 * readings, said in the same words. Red, amber and green mark only a temperature or a specimen's state, with an
 * icon and a word; work states are the neutral Tag. Periods: a published sample, not CSO-signed.
 */
import type { LabState } from "./lab-data";
import type {
  Candidate,
  Excursion,
  RuleId,
  StBox,
  StRetrieval,
  StSample,
  StUnit,
} from "./lab-storage-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  ArchiveIcon,
  ClockIcon,
  LockIcon,
  LogOutIcon,
  ThermometerIcon,
  Trash2Icon,
  UndoIcon,
} from "lucide-react";

import {
  Button,
  Code,
  cx,
  DataTable,
  FOCUS,
  ICON,
  Meter,
  NUM,
  SearchField,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { Quiet, Views } from "./desk-frame";
import { CARD, Figures, FilterChip, PeekFacts, PeekHead } from "./desk-parts";
import { LEAD_ONLY, useLab } from "./lab-data";
import {
  boxOf,
  boxWord,
  capacity,
  DECISION_WORD,
  excursionsOf,
  fromNow,
  HOLD_WORD,
  inBox,
  isDue,
  KEEP_WORD,
  METHOD_WORD,
  NOW_T,
  posWord,
  readingOf,
  RETENTION_LABEL,
  RETENTION_SOURCE,
  rule,
  RULES,
  thisMonth,
  toStore,
  txSamplesOf,
  whenWord,
  WHY_WORD,
} from "./lab-storage-data";
import { txLine } from "./lab-transfusion-data";

/* ─── Small parts ────────────────────────────────────────────────────────────────────────────────── */

const TH = "text-cap text-tk-ink-3 px-2.5 py-1.5 text-left font-medium";
const TD = "text-ui text-tk-ink px-2.5 py-1 align-top";

/** The white-surface compact table: a header row and hairline rows, no sideways scroll on a phone. */
function Compact({
  label,
  head,
  children,
}: {
  label: string;
  head: readonly { label: string; wide?: boolean; right?: boolean }[];
  children: ReactNode;
}) {
  return (
    <div className="border-tk-line bg-tk-surface rounded-panel @container overflow-hidden border">
      <table aria-label={label} className="w-full border-collapse">
        <thead className="border-tk-line border-b">
          <tr>
            {head.map((h) => (
              <th
                key={h.label}
                scope="col"
                className={cx(TH, h.wide && "hidden @md:table-cell", h.right && "text-right")}
              >
                {h.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-tk-line divide-y">{children}</tbody>
      </table>
    </div>
  );
}

/** The unit's temperature now: the Equipment reading, with the Equipment page's words. */
export function ReadingLine({ u }: { u: StUnit }) {
  const { s } = useLab();
  const r = readingOf(s, u);
  if (!u.eq) return <span className="text-cap text-tk-ink-3">Room temperature, no reading</span>;
  if (!r.last) return <span className="text-cap text-tk-ink-3">No reading today</span>;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {r.last.slot === "am" ? "Morning" : "Afternoon"} · {r.last.value}
      </span>
      {r.last.inBand ? (
        <StatusTag tone="ok">Inside the band</StatusTag>
      ) : (
        <StatusTag tone="caution">Outside the band</StatusTag>
      )}
    </span>
  );
}

/** A retain-until date in words, or "Not set". */
function RetainCell({ x }: { x: Pick<StSample, "retain"> }) {
  if (x.retain === null) return <span className="text-tk-ink-3">Not set</span>;
  return (
    <span className="flex flex-col">
      <span className={NUM}>{whenWord(x.retain)}</span>
      <span className="text-cap text-tk-ink-3">{fromNow(x.retain)}</span>
    </span>
  );
}

/** Where the sample stands: work states neutral; a temperature excursion is the specimen's state. */
function SampleTags({ x }: { x: StSample }) {
  const { s } = useLab();
  const ex = excursionsOf(s).find((e) => e.unit.id === x.place.unit && !e.done);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {x.state === "stored" ? <Tag>In store</Tag> : null}
      {x.state === "out" ? <Tag state="doing">Out</Tag> : null}
      {x.state === "disposed" ? <Tag state="done">Disposed</Tag> : null}
      {isDue(x) && !x.hold ? <Tag state="doing">Due for disposal</Tag> : null}
      {x.hold ? (
        <Tag icon={<LockIcon {...ICON} className="size-3" />}>{HOLD_WORD[x.hold.kind]}</Tag>
      ) : null}
      {ex && x.state !== "disposed" ? (
        <StatusTag tone="caution">Temperature excursion</StatusTag>
      ) : null}
      {x.excursion?.decision === "discard" ? (
        <StatusTag tone="caution">Not fit for use</StatusTag>
      ) : null}
      {x.excursion?.decision === "note" ? <Tag>Note on results</Tag> : null}
    </span>
  );
}

function SampleCell({ x }: { x: Pick<StSample, "id" | "pt" | "test"> }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="text-ui text-tk-ink font-semibold">{x.pt.name}</span>
      <span className="text-cap text-tk-ink-3">
        <Code>{x.id}</Code> · {x.pt.no} · {x.test}
      </span>
    </span>
  );
}

/* ─── The page ───────────────────────────────────────────────────────────────────────────────────── */

type SView = "units" | "store" | "find" | "dispose" | "excursion" | "policy" | "figures";
const VIEWS: SView[] = ["units", "store", "find", "dispose", "excursion", "policy", "figures"];

export function StoragePage() {
  const { s, view, setView } = useLab();
  const raw = view("storage", "units");
  const [head, ...rest] = raw.split("|");
  const v: SView = VIEWS.includes(head as SView) ? (head as SView) : "units";
  const st = s.store;
  return (
    <>
      <Views<SView>
        label="Sample storage views"
        value={v}
        onChange={(x) => setView("storage", x)}
        tabs={[
          { value: "units", label: "Where things are" },
          { value: "store", label: "To store", count: toStore(s).length },
          {
            value: "find",
            label: "Find and retrieve",
            count: st.retrievals.filter((r) => r.state === "asked").length,
          },
          {
            value: "dispose",
            label: "Due for disposal",
            count: st.samples.filter((x) => isDue(x) && !x.hold).length,
          },
          {
            value: "excursion",
            label: "Excursions",
            count: excursionsOf(s).filter((e) => !e.done).length,
          },
          { value: "policy", label: "Retention policy" },
          { value: "figures", label: "Inventory figures" },
        ]}
      />
      {v === "store" ? (
        <StoreView />
      ) : v === "find" ? (
        <FindView />
      ) : v === "dispose" ? (
        <DisposeView />
      ) : v === "excursion" ? (
        <ExcursionView />
      ) : v === "policy" ? (
        <PolicyView />
      ) : v === "figures" ? (
        <FiguresView />
      ) : (
        <PlacesView sel={rest} />
      )}
    </>
  );
}

/* ─── Where things are ───────────────────────────────────────────────────────────────────────────── */

function fillOf(s: LabState, u: StUnit) {
  const boxes = u.racks.flatMap((r) => r.boxes);
  return {
    n: boxes.reduce((a, b) => a + inBox(s.store, b.id).length, 0),
    of: boxes.reduce((a, b) => a + capacity(b), 0),
  };
}

function UnitButton({ u, on, onPick }: { u: StUnit; on: boolean; onPick: () => void }) {
  const { s } = useLab();
  const f = fillOf(s, u);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={cx(
        "rounded-panel border-tk-line bg-tk-surface hover:bg-tk-hover ease-tk flex min-w-0 flex-col gap-1.5 border p-3 text-left transition-colors duration-100 motion-reduce:transition-none",
        on && "border-tk-ink",
        FOCUS,
      )}
    >
      <span className="text-ui text-tk-ink font-semibold">{u.name}</span>
      <span className="text-cap text-tk-ink-3">
        {KEEP_WORD[u.kind]} · {u.where}
      </span>
      <ReadingLine u={u} />
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {f.n} of {f.of} places taken
      </span>
      <Meter value={f.n} max={f.of} label={`${u.name}: ${f.n} of ${f.of} places taken`} />
    </button>
  );
}

function BoxButton({ b, on, onPick }: { b: StBox; on: boolean; onPick: () => void }) {
  const { s } = useLab();
  const n = inBox(s.store, b.id).length;
  const due = inBox(s.store, b.id).filter((x) => isDue(x) && !x.hold).length;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={cx(
        "rounded-ctl border-tk-line hover:bg-tk-hover ease-tk flex min-w-0 basis-40 flex-col gap-1 border px-2.5 py-2 text-left transition-colors duration-100 motion-reduce:transition-none",
        on && "border-tk-ink bg-tk-sunk",
        FOCUS,
      )}
    >
      <span className="text-ui text-tk-ink font-medium">{b.name}</span>
      <span className={cx("text-cap text-tk-ink-3", NUM)}>
        {n} of {capacity(b)} · {b.rows} × {b.cols}
        {due ? ` · ${due} due` : ""}
      </span>
      <Meter value={n} max={capacity(b)} label={`${b.name}: ${n} of ${capacity(b)} taken`} />
    </button>
  );
}

/** A short mark for a filled cell: the lab number's four digits. */
const short = (id: string) => /\d{4}/.exec(id)?.[0] ?? id;

/** The box as a grid of buttons, one per position: each says its position and what is in it. */
function BoxGrid({
  b,
  pick,
  onPick,
}: {
  b: StBox;
  pick: number | null;
  onPick: (pos: number) => void;
}) {
  const { s } = useLab();
  const byPos = new Map(inBox(s.store, b.id).map((x) => [x.place.pos, x]));
  return (
    <div
      role="group"
      aria-label={`${b.name}, ${b.rows} rows of ${b.cols}`}
      className="grid w-full max-w-xl gap-1"
      style={{ gridTemplateColumns: `repeat(${b.cols}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: capacity(b) }, (_, pos) => {
        const x = byPos.get(pos);
        const code = posWord(b, pos);
        const due = x && isDue(x) && !x.hold;
        return (
          <button
            key={pos}
            type="button"
            aria-pressed={pick === pos}
            aria-label={
              x
                ? `${code}: ${x.id}, ${x.pt.name}, ${x.test}${x.state === "out" ? ", out" : ""}${x.hold ? ", on hold" : ""}${due ? ", due for disposal" : ""}`
                : `${code}: empty`
            }
            onClick={() => onPick(pos)}
            className={cx(
              "rounded-mark ease-tk relative flex h-9 min-w-0 items-center justify-center border transition-colors duration-100 motion-reduce:transition-none",
              x
                ? "border-tk-ink-3 bg-tk-sunk text-tk-ink hover:bg-tk-hover"
                : "border-tk-line text-tk-ink-4 hover:bg-tk-hover border-dashed",
              pick === pos && "ring-tk-ink ring-2 ring-offset-1",
              FOCUS,
            )}
          >
            <span className={cx("text-cap leading-none", x && "font-medium", NUM)}>
              {x ? short(x.id) : code}
            </span>
            {x?.hold ? (
              <LockIcon {...ICON} className="absolute top-0.5 right-0.5 size-2.5" />
            ) : x?.state === "out" ? (
              <LogOutIcon {...ICON} className="absolute top-0.5 right-0.5 size-2.5" />
            ) : due ? (
              <ClockIcon {...ICON} className="absolute top-0.5 right-0.5 size-2.5" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function SamplePanel({ x }: { x: StSample }) {
  const { s, setAsk, lead } = useLab();
  const { box } = boxOf(s.store, x.place);
  const r = rule(x.rule);
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-ui text-tk-ink font-semibold">
          {x.pt.name} · {x.pt.no}
        </span>
        <SampleTags x={x} />
      </span>
      <PeekFacts
        items={[
          ["Lab number", <Code key="c">{x.id}</Code>],
          ["Test", x.test],
          ["Sample type", r.type],
          ["Position", `${boxWord(s.store, x.place)} · ${posWord(box, x.place.pos)}`],
          ["Stored", whenWord(x.stored)],
          ["Stored by", x.storedBy],
          ["Final report", whenWord(x.reported)],
          ["Retain until", <RetainCell key="r" x={x} />],
        ]}
      />
      {x.hold ? (
        <p className="text-cap text-tk-ink-2 m-0">
          {HOLD_WORD[x.hold.kind]}: {x.hold.why}. Placed by {x.hold.by}, {whenWord(x.hold.t)}. It
          cannot be disposed of while the hold stands.
        </p>
      ) : null}
      <div className="flex flex-col gap-1">
        <PeekHead>Events</PeekHead>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {[...x.events]
            .sort((a, b) => b.t - a.t)
            .map((e, i) => (
              <li key={i} className="text-cap text-tk-ink-2">
                <span className={NUM}>{whenWord(e.t)}</span> · {e.what} · {e.by}
              </li>
            ))}
        </ul>
      </div>
      {x.state !== "disposed" ? (
        <span className="flex flex-wrap gap-1.5">
          <Button
            size="s"
            tone="primary"
            disabledReason={x.state === "out" ? "It is out already" : undefined}
            onClick={() => setAsk({ kind: "st", act: "retrieve", id: x.id })}
          >
            Ask for it
          </Button>
          <Button
            size="s"
            disabledReason={x.hold && !lead ? LEAD_ONLY : undefined}
            onClick={() => setAsk({ kind: "st", act: "hold", id: x.id })}
          >
            {x.hold ? "Release the hold" : "Place a hold"}
          </Button>
          {isDue(x) && !x.hold ? (
            <Button size="s" onClick={() => setAsk({ kind: "st", act: "dispose", ids: [x.id] })}>
              Dispose
            </Button>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

function PlacesView({ sel }: { sel: string[] }) {
  const { s, setView, setAsk } = useLab();
  const st = s.store;
  const unit = st.units.find((u) => u.id === sel[0]) ?? st.units[0]!;
  const boxes = unit.racks.flatMap((r) => r.boxes);
  const b = boxes.find((x) => x.id === sel[1]) ?? boxes[0]!;
  const posRaw = sel[2] === undefined ? NaN : Number(sel[2]);
  const pos = Number.isInteger(posRaw) && posRaw >= 0 && posRaw < capacity(b) ? posRaw : null;
  const here = pos === null ? undefined : inBox(st, b.id).find((x) => x.place.pos === pos);
  const go = (u: string, bx?: string, p?: number) =>
    setView("storage", ["units", u, bx ?? "", p === undefined ? "" : String(p)].join("|"));
  const rack = unit.racks.find((r) => r.boxes.some((x) => x.id === b.id))!;
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {st.units.map((u) => (
          <UnitButton key={u.id} u={u} on={u.id === unit.id} onPick={() => go(u.id)} />
        ))}
      </div>
      <section className={cx(CARD, "@container flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-wrap items-start gap-x-4 gap-y-1 border-b p-3">
          <span className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
            <h3 className="text-head text-tk-ink m-0">{unit.name}</h3>
            <span className="text-cap text-tk-ink-3">
              {unit.where}
              {unit.note ? ` · ${unit.note}` : ""}
            </span>
          </span>
          <ReadingLine u={unit} />
        </div>
        <div className="flex flex-col gap-3 p-3">
          {unit.racks.map((r) => (
            <div key={r.id} className="flex flex-col gap-1.5">
              <PeekHead>{r.name}</PeekHead>
              <div className="flex flex-wrap gap-2">
                {r.boxes.map((x) => (
                  <BoxButton key={x.id} b={x} on={x.id === b.id} onPick={() => go(unit.id, x.id)} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="border-tk-line grid gap-4 border-t p-3 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="flex flex-wrap items-baseline gap-2">
              <h4 className="text-ui text-tk-ink m-0 font-semibold">
                {rack.name} · {b.name}
              </h4>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {inBox(st, b.id).length} of {capacity(b)} taken
              </span>
            </span>
            <BoxGrid b={b} pick={pos} onPick={(p) => go(unit.id, b.id, p)} />
            <span className="text-cap text-tk-ink-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Filled: the lab number&rsquo;s digits</span>
              <span>Empty: the position, dashed</span>
              <span className="inline-flex items-center gap-1">
                <ClockIcon {...ICON} className="size-3" /> Due for disposal
              </span>
              <span className="inline-flex items-center gap-1">
                <LockIcon {...ICON} className="size-3" /> On hold
              </span>
              <span className="inline-flex items-center gap-1">
                <LogOutIcon {...ICON} className="size-3" /> Out
              </span>
            </span>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            {pos === null ? (
              <p className="text-cap text-tk-ink-3 m-0">Pick a position to see what is in it.</p>
            ) : here ? (
              <SamplePanel x={here} />
            ) : (
              <div className="flex flex-col items-start gap-2">
                <span className="text-ui text-tk-ink font-semibold">{posWord(b, pos)} · empty</span>
                <Button
                  size="s"
                  tone="primary"
                  onClick={() =>
                    setAsk({
                      kind: "st",
                      act: "store",
                      at: { unit: unit.id, rack: rack.id, box: b.id, pos },
                    })
                  }
                >
                  Store here
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

/* ─── To store ───────────────────────────────────────────────────────────────────────────────────── */

const SEC_WORD: Record<string, string> = {
  chem: "Chemistry",
  haem: "Haematology",
  para: "Parasitology",
  sero: "Serology",
  ref: "Referred",
  micro: "Microbiology",
};

function StoreView() {
  const { s, setAsk } = useLab();
  const rows = toStore(s);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-center gap-2 border-b p-3">
        <span className="text-cap text-tk-ink-3 min-w-0 flex-1 basis-60">
          Released specimens and finished isolates that the retention policy keeps
        </span>
        <Button size="s" tone="primary" onClick={() => setAsk({ kind: "st", act: "store" })}>
          Scan to store
        </Button>
      </div>
      <DataTable<Candidate>
        label="To store"
        rows={rows}
        rowKey={(x) => x.id}
        sortBy="released"
        empty={<Quiet>Nothing is waiting to be stored.</Quiet>}
        selection={{
          selected: chosen,
          onChange: setChosen,
          bulk: (ids) => (
            <Button
              size="s"
              tone="primary"
              onClick={() => {
                setAsk({ kind: "st", act: "store", ids });
                setChosen(new Set());
              }}
            >
              Store {ids.length}
            </Button>
          ),
          words: {
            all: "Choose all",
            row: (k) => `Choose ${k}`,
            chosen: (n) => `${n} chosen`,
            clear: "Clear",
          },
        }}
        columns={[
          {
            key: "sample",
            head: "Sample",
            primary: true,
            cell: (x) => <SampleCell x={x} />,
            sort: (a, b) => a.id.localeCompare(b.id),
          },
          {
            key: "type",
            head: "Sample type",
            cell: (x) => (
              <span className="flex flex-col">
                {rule(x.rule).type}
                <span className="text-cap text-tk-ink-3">{SEC_WORD[x.section] ?? x.section}</span>
              </span>
            ),
            sort: (a, b) => a.rule.localeCompare(b.rule),
          },
          {
            key: "released",
            head: "Final report",
            cell: (x) => <span className={NUM}>{whenWord(x.reported)}</span>,
            sort: (a, b) => a.reported - b.reported,
          },
          {
            key: "retain",
            head: "Retain until",
            cell: (x) => <RetainCell x={{ retain: (rule(x.rule).hours ?? 0) * 60 + x.reported }} />,
          },
          { key: "keep", head: "Kept in", cell: (x) => KEEP_WORD[rule(x.rule).place] },
        ]}
      />
    </div>
  );
}

/* ─── Find and retrieve ──────────────────────────────────────────────────────────────────────────── */

type Where = "" | "stored" | "out" | "disposed" | "hold";
const WHERE_WORD: Record<Exclude<Where, "">, string> = {
  stored: "In store",
  out: "Out",
  hold: "On hold",
  disposed: "Disposed",
};
const RQ_WORD: Record<StRetrieval["state"], string> = {
  asked: "Asked for",
  out: "Out",
  back: "Back",
  cancelled: "Cancelled",
};

function FindView() {
  const { s, setView, setAsk } = useLab();
  const st = s.store;
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<Where>("");
  const needle = q.trim().toLowerCase();
  const fits = (x: StSample, k: Where) =>
    k === "" ? x.state !== "disposed" : k === "hold" ? !!x.hold : x.state === k;
  const rows = st.samples.filter(
    (x) =>
      fits(x, only) &&
      (!needle ||
        [x.id, x.pt.name, x.pt.no, x.test, rule(x.rule).type, whenWord(x.stored)].some((w) =>
          w.toLowerCase().includes(needle),
        )),
  );
  const open = (x: StSample) =>
    setView("storage", ["units", x.place.unit, x.place.box, String(x.place.pos)].join("|"));
  const sample = (id: string) => st.samples.find((x) => x.id === id)!;
  const rqs = [...st.retrievals].sort((a, b) => b.t - a.t);
  return (
    <>
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <SearchField
            label="Find by lab number, patient, test or date stored"
            placeholder="Lab number, patient, test or date stored (e.g. 10 December)"
            value={q}
            onChange={setQ}
          />
          <span className="flex flex-wrap gap-1" role="group" aria-label="Where it is">
            {(Object.keys(WHERE_WORD) as Exclude<Where, "">[]).map((k) => (
              <FilterChip
                key={k}
                label={WHERE_WORD[k]}
                n={st.samples.filter((x) => fits(x, k)).length}
                on={only === k}
                onClick={() => setOnly(only === k ? "" : k)}
              />
            ))}
          </span>
        </div>
        <DataTable<StSample>
          label="Stored samples"
          rows={rows}
          rowKey={(x) => x.id}
          sortBy="stored"
          onRow={open}
          empty={<Quiet>No stored sample matches.</Quiet>}
          columns={[
            {
              key: "sample",
              head: "Sample",
              primary: true,
              cell: (x) => <SampleCell x={x} />,
              sort: (a, b) => a.pt.name.localeCompare(b.pt.name),
            },
            {
              key: "where",
              head: "Where",
              cell: (x) => {
                const { unit, box } = boxOf(st, x.place);
                return (
                  <button
                    type="button"
                    aria-label={`Show ${x.id} in its box`}
                    onClick={(e) => {
                      e.stopPropagation();
                      open(x);
                    }}
                    className={cx(
                      "rounded-mark flex flex-col text-left underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    {unit.name}
                    <span className="text-cap text-tk-ink-3">
                      {boxWord(st, x.place)} · {posWord(box, x.place.pos)}
                    </span>
                  </button>
                );
              },
            },
            {
              key: "stored",
              head: "Stored",
              cell: (x) => <span className={NUM}>{whenWord(x.stored)}</span>,
              sort: (a, b) => b.stored - a.stored,
            },
            {
              key: "retain",
              head: "Retain until",
              cell: (x) => <RetainCell x={x} />,
              sort: (a, b) => (a.retain ?? 1e12) - (b.retain ?? 1e12),
            },
            { key: "state", head: "State", cell: (x) => <SampleTags x={x} /> },
          ]}
        />
      </div>
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">Retrievals</h3>
        <Compact
          label="Retrievals"
          head={[
            { label: "Sample" },
            { label: "For", wide: true },
            { label: "Asked", wide: true },
            { label: "State" },
          ]}
        >
          {rqs.map((r) => {
            const x = sample(r.sample);
            return (
              <tr key={r.id}>
                <th scope="row" className={cx(TD, "text-left font-normal")}>
                  <SampleCell x={x} />
                  <span className="text-cap text-tk-ink-2 block @md:hidden">
                    {WHY_WORD[r.why]}
                    {r.test ? `, ${r.test}` : ""} · {r.askedBy} · {whenWord(r.t)}
                  </span>
                </th>
                <td className={cx(TD, "hidden @md:table-cell")}>
                  {WHY_WORD[r.why]}
                  {r.test ? <span className="text-cap text-tk-ink-3 block">{r.test}</span> : null}
                  {r.note ? <span className="text-cap text-tk-ink-3 block">{r.note}</span> : null}
                </td>
                <td className={cx(TD, "text-cap text-tk-ink-2 hidden @md:table-cell")}>
                  {r.askedBy}
                  <span className={cx("block", NUM)}>{whenWord(r.t)}</span>
                </td>
                <td className={TD}>
                  <span className="flex flex-col items-start gap-1">
                    <Tag state={r.state === "back" ? "done" : r.state === "out" ? "doing" : "todo"}>
                      {RQ_WORD[r.state]}
                    </Tag>
                    {r.out ? (
                      <span className="text-cap text-tk-ink-3">
                        Out {whenWord(r.out.t)} · {r.out.by}
                      </span>
                    ) : null}
                    {r.back ? (
                      <span className="text-cap text-tk-ink-3">
                        Back {whenWord(r.back.t)} · {r.back.by}
                      </span>
                    ) : null}
                    {r.state === "asked" ? (
                      <Button
                        size="s"
                        tone="primary"
                        icon={<LogOutIcon {...ICON} />}
                        onClick={() => setAsk({ kind: "st", act: "checkout", id: r.id })}
                      >
                        Check out
                      </Button>
                    ) : r.state === "out" ? (
                      <Button
                        size="s"
                        icon={<UndoIcon {...ICON} />}
                        onClick={() => setAsk({ kind: "st", act: "checkin", id: r.id })}
                      >
                        Check in
                      </Button>
                    ) : null}
                  </span>
                </td>
              </tr>
            );
          })}
        </Compact>
      </section>
    </>
  );
}

/* ─── Due for disposal ───────────────────────────────────────────────────────────────────────────── */

function DisposeView() {
  const { s, setAsk, lead } = useLab();
  const st = s.store;
  const due = st.samples.filter((x) => isDue(x) && !x.hold);
  const held = st.samples.filter((x) => x.hold && x.state !== "disposed");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const placeOf = (x: StSample) => {
    const { unit, box } = boxOf(st, x.place);
    return `${unit.name} · ${boxWord(st, x.place)} · ${posWord(box, x.place.pos)}`;
  };
  return (
    <>
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <DataTable<StSample>
          label="Due for disposal"
          rows={due}
          rowKey={(x) => x.id}
          sortBy="retain"
          empty={<Quiet>Nothing is past its retain-until date.</Quiet>}
          selection={{
            selected: chosen,
            onChange: setChosen,
            bulk: (ids) => (
              <Button
                size="s"
                tone="primary"
                icon={<Trash2Icon {...ICON} />}
                onClick={() => {
                  setAsk({ kind: "st", act: "dispose", ids });
                  setChosen(new Set());
                }}
              >
                Dispose {ids.length}
              </Button>
            ),
            words: {
              all: "Choose all",
              row: (k) => `Choose ${k}`,
              chosen: (n) => `${n} chosen`,
              clear: "Clear",
            },
          }}
          columns={[
            {
              key: "sample",
              head: "Sample",
              primary: true,
              cell: (x) => <SampleCell x={x} />,
              sort: (a, b) => a.id.localeCompare(b.id),
            },
            { key: "type", head: "Sample type", cell: (x) => rule(x.rule).type },
            { key: "where", head: "Where", cell: (x) => placeOf(x) },
            {
              key: "retain",
              head: "Retain until",
              cell: (x) => <RetainCell x={x} />,
              sort: (a, b) => (a.retain ?? 0) - (b.retain ?? 0),
            },
            { key: "state", head: "State", cell: (x) => <SampleTags x={x} /> },
          ]}
        />
      </div>
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">On hold</h3>
        {held.length ? (
          <Compact
            label="On hold"
            head={[{ label: "Sample" }, { label: "Hold" }, { label: "Placed", wide: true }]}
          >
            {held.map((x) => (
              <tr key={x.id}>
                <th scope="row" className={cx(TD, "text-left font-normal")}>
                  <SampleCell x={x} />
                  <span className="text-cap text-tk-ink-3 block">
                    Retain until {x.retain === null ? "not set" : whenWord(x.retain)}
                  </span>
                </th>
                <td className={TD}>
                  <Tag icon={<LockIcon {...ICON} className="size-3" />}>
                    {HOLD_WORD[x.hold!.kind]}
                  </Tag>
                  <span className="text-cap text-tk-ink-2 mt-0.5 block">{x.hold!.why}</span>
                  <span className="text-cap text-tk-ink-3 block @md:hidden">
                    {x.hold!.by} · {whenWord(x.hold!.t)}
                  </span>
                  <span className="mt-1 block">
                    <Button
                      size="s"
                      disabledReason={lead ? undefined : LEAD_ONLY}
                      onClick={() => setAsk({ kind: "st", act: "hold", id: x.id })}
                    >
                      Release the hold
                    </Button>
                  </span>
                </td>
                <td className={cx(TD, "text-cap text-tk-ink-2 hidden @md:table-cell")}>
                  {x.hold!.by}
                  <span className={cx("block", NUM)}>{whenWord(x.hold!.t)}</span>
                </td>
              </tr>
            ))}
          </Compact>
        ) : (
          <p className="text-cap text-tk-ink-3 m-0">No sample is on hold.</p>
        )}
      </section>
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">Disposal log</h3>
        <Compact
          label="Disposal log"
          head={[{ label: "Batch" }, { label: "Method", wide: true }, { label: "By and witness" }]}
        >
          {st.disposals.map((d) => (
            <tr key={d.id}>
              <th scope="row" className={cx(TD, "text-left font-normal")}>
                <Code>{d.id}</Code> · <span className={NUM}>{whenWord(d.t)}</span>
                <span className="text-cap text-tk-ink-3 block">
                  {d.ids.length} sample{d.ids.length === 1 ? "" : "s"}: {d.ids.join(", ")}
                </span>
                <span className="text-cap text-tk-ink-3 block @md:hidden">
                  {METHOD_WORD[d.method]}
                </span>
              </th>
              <td className={cx(TD, "hidden @md:table-cell")}>{METHOD_WORD[d.method]}</td>
              <td className={TD}>
                {d.by}
                <span className="text-cap text-tk-ink-3 block">Witness {d.witness}</span>
              </td>
            </tr>
          ))}
        </Compact>
      </section>
    </>
  );
}

/* ─── Temperature excursions ─────────────────────────────────────────────────────────────────────── */

function ExcursionCard({ e }: { e: Excursion }) {
  const { s, setAsk, lead, go } = useLab();
  const affected = e.samples.filter((x) => x.excursion?.key === e.key || !e.done);
  return (
    <section className={cx(CARD, "flex min-w-0 flex-col")}>
      <div className="border-tk-line flex flex-wrap items-start gap-x-4 gap-y-2 border-b p-3">
        <span className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
          <h3 className="text-head text-tk-ink m-0">{e.unit.name}</h3>
          <span className="flex flex-wrap items-center gap-1.5">
            <span className={cx("text-cap text-tk-ink-2", NUM)}>
              Reading {e.reading.slot}, {e.reading.value} · band {e.band} · {e.reading.by}
            </span>
            <StatusTag tone="caution">Outside the band</StatusTag>
          </span>
          <span className="text-cap text-tk-ink-3">
            {e.samples.length} sample{e.samples.length === 1 ? "" : "s"} inside when it was read
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {e.done ? (
            <>
              <Tag state="done">Assessed by {e.done.by}</Tag>
              {e.done.nc ? (
                <Button size="s" onClick={() => go("quality", `nc|${e.done!.nc}`)}>
                  Open {e.done.nc}
                </Button>
              ) : null}
            </>
          ) : (
            <Button
              size="s"
              tone="primary"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "st", act: "assess", id: e.key })}
            >
              Record the assessment
            </Button>
          )}
          {e.unit.eq ? (
            <Button size="s" onClick={() => go("equipment", e.unit.eq)}>
              Open in Equipment
            </Button>
          ) : null}
        </span>
      </div>
      <div className="p-3">
        <Compact
          label={`Samples in ${e.unit.name}`}
          head={[
            { label: "Sample" },
            { label: "Sample type", wide: true },
            { label: "Assessment" },
          ]}
        >
          {affected.map((x) => (
            <tr key={x.id}>
              <th scope="row" className={cx(TD, "text-left font-normal")}>
                <SampleCell x={x} />
              </th>
              <td className={cx(TD, "hidden @md:table-cell")}>{rule(x.rule).type}</td>
              <td className={TD}>
                {x.excursion?.key === e.key ? (
                  x.excursion.decision === "discard" ? (
                    <StatusTag tone="caution">Not fit for use</StatusTag>
                  ) : (
                    <span>{DECISION_WORD[x.excursion.decision]}</span>
                  )
                ) : (
                  <StatusTag tone="caution">Temperature excursion</StatusTag>
                )}
                {x.excursion?.note ? (
                  <span className="text-cap text-tk-ink-3 block">{x.excursion.note}</span>
                ) : null}
              </td>
            </tr>
          ))}
        </Compact>
        {s.store.assessed[e.key]?.note ? (
          <p className="text-cap text-tk-ink-2 m-0 mt-2">{s.store.assessed[e.key]!.note}</p>
        ) : null}
      </div>
    </section>
  );
}

function ExcursionView() {
  const { s } = useLab();
  const ex = excursionsOf(s);
  return ex.length ? (
    <>
      {ex.map((e) => (
        <ExcursionCard key={e.key} e={e} />
      ))}
    </>
  ) : (
    <div className={CARD}>
      <Quiet>No storage unit has a reading outside its band today.</Quiet>
    </div>
  );
}

/* ─── Retention policy ───────────────────────────────────────────────────────────────────────────── */

function PolicyView() {
  const { s, go } = useLab();
  const tx = txSamplesOf(s);
  return (
    <>
      <section className="flex min-w-0 flex-col gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <h3 className="text-head text-tk-ink m-0">How long each sample is kept</h3>
          <Tag>{RETENTION_LABEL}</Tag>
        </span>
        <Compact
          label="Retention policy"
          head={[
            { label: "Sample type" },
            { label: "Keep" },
            { label: "Section", wide: true },
            { label: "Kept in", wide: true },
          ]}
        >
          {RULES.map((r) => (
            <tr key={r.id}>
              <th scope="row" className={cx(TD, "text-left font-normal")}>
                {r.type}
                <span className="text-cap text-tk-ink-3 block">{r.section}</span>
                <span className="text-cap text-tk-ink-3 block @md:hidden">
                  {KEEP_WORD[r.place]}
                </span>
              </th>
              <td className={TD}>
                {r.hours === null ? <span className="text-tk-ink-3">{r.keep}</span> : r.keep}
              </td>
              <td className={cx(TD, "text-cap text-tk-ink-2 hidden @md:table-cell")}>{r.clause}</td>
              <td className={cx(TD, "text-cap text-tk-ink-2 hidden @md:table-cell")}>
                {KEEP_WORD[r.place]}
              </td>
            </tr>
          ))}
        </Compact>
        <p className="text-cap text-tk-ink-3 m-0">
          {RETENTION_SOURCE}, sections named. {RETENTION_LABEL}. Where each kind is kept is the
          lab&rsquo;s own setting. Microbiology isolates follow the culture&rsquo;s data: blood
          culture, CSF and enteric isolates 7 days, other positive cultures 48 hours.
        </p>
      </section>
      <section className="flex min-w-0 flex-col gap-2">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-head text-tk-ink m-0">Blood bank samples</h3>
          <Button size="s" onClick={() => go("transfusion", "requests")}>
            Open Blood transfusion
          </Button>
        </span>
        <Compact
          label="Blood bank samples"
          head={[{ label: "Sample" }, { label: "Grouped", wide: true }, { label: "Keep until" }]}
        >
          {tx.map((x) => (
            <tr key={x.id}>
              <th scope="row" className={cx(TD, "text-left font-normal")}>
                {txLine(x.pt)}
                <span className="text-cap text-tk-ink-3 block">
                  <Code>{x.id}</Code> · {x.req}
                </span>
              </th>
              <td className={cx(TD, "hidden @md:table-cell", NUM)}>
                {x.grouped === null ? "Not grouped yet" : whenWord(x.grouped)}
                {x.transfused !== null ? (
                  <span className="text-cap text-tk-ink-3 block">
                    Transfused {whenWord(x.transfused)}
                  </span>
                ) : null}
              </td>
              <td className={TD}>
                {x.until === null ? (
                  <span className="text-tk-ink-3">Not set until grouped</span>
                ) : (
                  <span className="flex flex-col">
                    <span className={NUM}>{whenWord(x.until)}</span>
                    <span className="text-cap text-tk-ink-3">
                      {x.why === "transfused"
                        ? "14 days after the transfusion"
                        : "7 days from group and screen"}
                    </span>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </Compact>
        <p className="text-cap text-tk-ink-3 m-0">
          Kept at 4 °C in the blood bank fridge by the transfusion laboratory (G031 6.2.1, 6.2.2).
        </p>
      </section>
    </>
  );
}

/* ─── Inventory figures ──────────────────────────────────────────────────────────────────────────── */

function FiguresView() {
  const { s, setView } = useLab();
  const st = s.store;
  const live = st.samples.filter((x) => x.state !== "disposed");
  const due = st.samples.filter((x) => isDue(x) && !x.hold);
  const month = st.retrievals.filter((r) => thisMonth(r.t) && r.state !== "cancelled");
  const outBand = st.units.filter((u) => readingOf(s, u).out);
  const types = [...new Set(live.map((x) => x.rule))] as RuleId[];
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "In store",
            value: live.length,
            note: `${live.filter((x) => x.state === "out").length} out now`,
            icon: ArchiveIcon,
            open: () => setView("storage", "find"),
          },
          {
            label: "Due for disposal",
            value: due.length,
            note: `${st.samples.filter((x) => x.hold && x.state !== "disposed").length} on hold`,
            icon: Trash2Icon,
            open: () => setView("storage", "dispose"),
          },
          {
            label: "Retrievals this month",
            value: month.length,
            note: `${month.filter((r) => r.why === "addon").length} for an add-on test`,
            icon: LogOutIcon,
            open: () => setView("storage", "find"),
          },
          {
            label: "Units out of band",
            value: outBand.length,
            note: outBand.length ? outBand.map((u) => u.name).join(", ") : "All inside the band",
            icon: ThermometerIcon,
            open: () => setView("storage", "excursion"),
          },
        ]}
      />
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">By unit and box</h3>
        <Compact
          label="Fill by unit and box"
          head={[{ label: "Box" }, { label: "Taken", right: true }, { label: "Fill" }]}
        >
          {st.units.flatMap((u) =>
            u.racks.flatMap((r) =>
              r.boxes.map((b) => {
                const n = inBox(st, b.id).length;
                return (
                  <tr key={b.id}>
                    <th scope="row" className={cx(TD, "text-left font-normal")}>
                      {b.name}
                      <span className="text-cap text-tk-ink-3 block">
                        {u.name} · {r.name}
                      </span>
                    </th>
                    <td className={cx(TD, "text-right", NUM)}>
                      {n} of {capacity(b)}
                    </td>
                    <td className={cx(TD, "w-1/4 min-w-16")}>
                      <span className="flex flex-col gap-1 pt-1.5">
                        <Meter
                          value={n}
                          max={capacity(b)}
                          label={`${b.name}: ${n} of ${capacity(b)}`}
                        />
                        <span className={cx("text-cap text-tk-ink-3", NUM)}>
                          {Math.round((n / capacity(b)) * 100)} %
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              }),
            ),
          )}
        </Compact>
        <Compact
          label="Totals by unit"
          head={[{ label: "Unit" }, { label: "Taken", right: true }, { label: "Due", right: true }]}
        >
          {st.units.map((u) => {
            const f = fillOf(s, u);
            return (
              <tr key={u.id}>
                <th scope="row" className={cx(TD, "text-left font-normal")}>
                  {u.name}
                  <span className="text-cap text-tk-ink-3 block">
                    {u.racks.length} rack{u.racks.length === 1 ? "" : "s"},{" "}
                    {u.racks.flatMap((r) => r.boxes).length} box
                    {u.racks.flatMap((r) => r.boxes).length === 1 ? "" : "es"}
                  </span>
                </th>
                <td className={cx(TD, "text-right", NUM)}>
                  {f.n} of {f.of}
                </td>
                <td className={cx(TD, "text-right", NUM)}>
                  {due.filter((x) => x.place.unit === u.id).length}
                </td>
              </tr>
            );
          })}
        </Compact>
      </section>
      <section className="flex min-w-0 flex-col gap-2">
        <h3 className="text-head text-tk-ink m-0">Samples by type</h3>
        <Compact
          label="Samples by type"
          head={[
            { label: "Sample type" },
            { label: "In store", right: true },
            { label: "Due", right: true },
          ]}
        >
          {types.map((t) => (
            <tr key={t}>
              <th scope="row" className={cx(TD, "text-left font-normal")}>
                {rule(t).type}
              </th>
              <td className={cx(TD, "text-right", NUM)}>
                {live.filter((x) => x.rule === t).length}
              </td>
              <td className={cx(TD, "text-right", NUM)}>
                {due.filter((x) => x.rule === t).length}
              </td>
            </tr>
          ))}
        </Compact>
        <p className="text-cap text-tk-ink-3 m-0">
          Counted {whenWord(NOW_T)} from the sample storage state (demo).
        </p>
      </section>
    </>
  );
}
