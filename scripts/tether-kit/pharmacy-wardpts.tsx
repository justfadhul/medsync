/**
 * Patients › Inpatients and Outpatients (real workspace: /pharmacy/patients/inpatients and /outpatients), after the
 * reference prototype's two pages. Inpatients: the medicine charts the wards keep, seen from the pharmacy, as
 * counts (given, not given and why, not recorded, still to come), what the pharmacy has to do, each patient's
 * chart and each prescription's track from prescribing to the ledger, and the round pick lists. Outpatients:
 * chronic refills, short courses with their check-ins, pill counts read in words, and the follow-up register.
 *
 * Inpatient regimens and ward times are standard ones the owner asked the prototype to assume are signed (not
 * CSO-signed), and the chart says so; no adherence band is shown. Counts are units; names, batches and phones
 * are invented.
 */
import type { PharmState } from "./pharmacy-data";
import type { LongOrder, NotWhy, Reading, WardId, WardptsState } from "./pharmacy-wardpts-seed";
import type { Health } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  BedIcon,
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Clock3Icon,
  EyeIcon,
  EyeOffIcon,
  HospitalIcon,
  LockIcon,
  PauseIcon,
  PhoneIcon,
  PlayIcon,
  PrinterIcon,
  StethoscopeIcon,
  TriangleAlertIcon,
  UserIcon,
  XIcon,
} from "lucide-react";

import {
  Avatar,
  Button,
  Checkbox,
  ChipGroup,
  Code,
  CountStepper,
  cx,
  Field,
  FOCUS,
  HEALTH_FILL,
  ICON,
  IconButton,
  Label,
  NUM,
  NumberInput,
  RadioGroup,
  SearchBox,
  Segments,
  StatusTag,
  SwapIcon,
  SwapText,
  Tag,
} from "@/components/tether-kit";
import { Chip, FormDialog, Inset, Panel, Quiet, Sub, TextField, Views } from "./desk-frame";
import { Csv } from "./pharmacy-cd";
import { HOSPITAL, med, medName, NOW, placeName } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { Flag, FLAG_BAR, FLAG_TEXT } from "./pharmacy-flags";
import { Blurred, MedName, WitnessStep } from "./pharmacy-parts";
import {
  FX_HOW,
  GOING,
  IX,
  LINE_REGIMEN,
  LONG_STAY,
  MISS_WHY,
  NOT_WHY,
  OP_MEDS,
  READINGS,
  STOCK_WHY,
  WARD_IDS,
  WP_SEED,
} from "./pharmacy-wardpts-seed";

/* ─── The page's records, kept on the desk's one store ──────────────────────────────────────────────── */

type WithWp = PharmState & { wardpts?: WardptsState };
type ChartLine = WardptsState["lines"][number];
type InPt = WardptsState["inpts"][number];
type Chronic = WardptsState["chronic"][number];
type CourseLine = WardptsState["courses"][number];
type OutPt = WardptsState["outpts"][number];
type SideFx = WardptsState["sideFx"][number];
type MissWhy = (typeof MISS_WHY)[number];
type OpSms = WardptsState["opSms"][number];
type SmsKind = OpSms["kind"];

const TODAY = `Today ${NOW.time}`;
const TODAY_DATE = "11 Dec";
const WARD_NURSE: Record<WardId, string> = { wardA: "Nurse Akello", wardB: "Nurse Ssempa" };

/** Reads the page's records and changes them; every change also refreshes what Today and the nav count. */
function useWp() {
  const desk = usePharm();
  const w = (desk.s as WithWp).wardpts ?? WP_SEED;
  const change = (fn: (w: WardptsState, d: PharmState) => void) =>
    desk.mut((d) => {
      const x = d as WithWp;
      x.wardpts ??= structuredClone(WP_SEED);
      fn(x.wardpts, d);
      sync(x.wardpts, d);
    });
  return { ...desk, w, change };
}

/** Today's work list and the nav badges read the desk's shared lists: keep them in step with these records. */
function sync(w: WardptsState, d: PharmState) {
  d.wardNeeds = w.lines.flatMap((l) => {
    const st = stats(l, d, w);
    return st.need ? [{ id: l.id, ward: st.p.ward, pt: l.pt, med: l.med, kind: st.need }] : [];
  });
  d.refills = w.chronic.map((c) => {
    const k = rstate(c);
    return {
      id: c.id,
      pt: c.pt,
      med: c.med,
      last: c.visits.at(-1)!.date,
      runsOut: c.handed ? "Worked out at hand-over" : c.runsOut,
      status: k === "out" ? "overdue" : k === "today" ? "today" : k === "week" ? "due" : "ok",
      days: Math.abs(c.daysLeft),
    };
  });
  d.courses = w.courses
    .filter((c) => !c.ended)
    .map((c) => ({
      id: c.id,
      pt: c.pt,
      med: c.med,
      day: c.day,
      total: c.total,
      due: c.due,
      last: c.checks.at(-1) ? `${c.checks.at(-1)!.date}: ${c.checks.at(-1)!.going}` : undefined,
    }));
}

/* ─── Stock the pharmacy and the wards hold ─────────────────────────────────────────────────────────── */

const pharmBatches = (s: PharmState, m: string) =>
  s.batches
    .filter((b) => b.med === m && b.place === "store")
    .filter((b) => b.units > 0 && !b.recalled)
    .sort((a, b) => a.months - b.months);
const pharmHas = (s: PharmState, m: string) => pharmBatches(s, m).reduce((n, b) => n + b.units, 0);
const wardHas = (s: PharmState, m: string, ward: WardId) =>
  s.batches
    .filter((b) => b.med === m && b.place === ward && !b.recalled)
    .reduce((n, b) => n + b.units, 0);

/** Takes units from the main store's batches, first to expire first; says which batches they came from. */
function takeFromPharmacy(d: PharmState, m: string, units: number) {
  let left = units;
  const used: string[] = [];
  for (const b of pharmBatches(d, m)) {
    if (!left) break;
    const n = Math.min(left, b.units);
    b.units -= n;
    left -= n;
    if (!used.includes(b.batch)) used.push(b.batch);
  }
  return used.join(", ");
}
function takeFromWard(d: PharmState, m: string, ward: WardId, units: number) {
  let left = units;
  for (const b of d.batches.filter((x) => x.med === m && x.place === ward && x.units > 0)) {
    const n = Math.min(left, b.units);
    b.units -= n;
    left -= n;
  }
}

/* ─── What a chart line says ────────────────────────────────────────────────────────────────────────── */

const isStock = (why?: NotWhy) => !!why && (STOCK_WHY as readonly string[]).includes(why);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const units = (n: number) => plural(n, "unit");

function stats(l: ChartLine, s: PharmState, w: WardptsState) {
  const p = w.inpts.find((x) => x.id === l.pt)!;
  const given = l.prn ? (l.prnLog ?? []).length : l.doses.filter((x) => x.state === "given").length;
  const not = l.doses.filter((x) => x.state === "not");
  const noStock = not.filter((x) => isStock(x.why)).length;
  const dueNow = l.doses.filter((x) => x.state === "due").length;
  const toCome = l.doses.filter((x) => x.state === "todo").length;
  const picked = l.supplies.reduce((n, x) => n + x.units, 0);
  const received = l.supplies.filter((x) => x.recv).reduce((n, x) => n + x.units, 0);
  const onWay = picked - received;
  const left = Math.max(0, received - (l.prn ? 0 : l.givenUnits) - l.returned);
  const have = l.prn ? wardHas(s, l.med, p.ward) : left + onWay;
  const covered = have >= l.need[1];
  const pharm = pharmHas(s, l.med);
  const need: "pick" | "out" | "confirm" | null = l.prn
    ? null
    : onWay > 0
      ? "confirm"
      : covered
        ? null
        : pharm > 0
          ? "pick"
          : "out";
  return {
    p,
    given,
    not,
    noStock,
    dueNow,
    toCome,
    charted: given + not.length + dueNow,
    picked,
    received,
    onWay,
    left,
    have,
    covered,
    pharm,
    need,
    allergy: !!p.allergy?.med && p.allergy.med === l.med,
    controlled: !!med(l.med).controlled,
  };
}
type LS = ReturnType<typeof stats>;

function ptStats(id: string, s: PharmState, w: WardptsState) {
  const rows = w.lines.filter((l) => l.pt === id).map((l) => ({ l, st: stats(l, s, w) }));
  const sum = (k: "given" | "noStock" | "dueNow" | "charted") =>
    rows.reduce((n, x) => n + (x.l.prn ? 0 : x.st[k]), 0);
  return {
    rows,
    given: sum("given"),
    charted: sum("charted"),
    notGiven: rows.reduce((n, x) => n + x.st.not.length, 0),
    noStock: sum("noStock"),
    dueNow: sum("dueNow"),
    short: rows.filter((x) => !x.st.covered).length,
    needs: rows.filter((x) => x.st.need || x.st.allergy || (x.l.prn && !x.st.covered)).length,
  };
}

/** One day's doses on a line, in counts and words. */
function dayCounts(l: ChartLine, day: "y" | "t") {
  const ds = l.doses.filter((x) => x.day === day);
  const why = new Map<NotWhy, number>();
  ds.filter((x) => x.state === "not").forEach((x) => why.set(x.why!, (why.get(x.why!) ?? 0) + 1));
  return {
    n: ds.length,
    given: ds.filter((x) => x.state === "given").length,
    why: [...why.entries()],
    due: ds.filter((x) => x.state === "due").length,
    todo: ds.filter((x) => x.state === "todo").length,
    prn: (l.prnLog ?? []).filter((x) => x.day === day),
  };
}

/* ─── Small shared pieces ───────────────────────────────────────────────────────────────────────────── */

const TH = "text-cap text-tk-ink-3 px-4 py-2 font-medium whitespace-nowrap";

interface Col<R> {
  key: string;
  head: string;
  right?: boolean;
  sort?: (a: R, b: R) => number;
  cell: (r: R) => ReactNode;
}

/**
 * A working table: sortable headers, optional groups with their counts, a tick column for bulk actions, and rows
 * that open to show more under them.
 */
function Grid<R>({
  label,
  cols,
  rows,
  rowKey,
  group,
  expand,
  select,
  empty = "Nothing matches.",
}: {
  label: string;
  cols: Col<R>[];
  rows: R[];
  rowKey: (r: R) => string;
  group?: { of: (r: R) => string; order: string[] };
  expand?: (r: R) => ReactNode;
  select?: { value: string[]; onChange: (v: string[]) => void; name: (r: R) => string };
  empty?: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const [open, setOpen] = useState<string[]>([]);
  const col = sort ? cols.find((c) => c.key === sort.key) : undefined;
  const sorted = col?.sort ? [...rows].sort((a, b) => col.sort!(a, b) * sort!.dir) : rows;
  const groups = group
    ? group.order
        .map((g) => ({ g, list: sorted.filter((r) => group.of(r) === g) }))
        .filter((x) => x.list.length)
    : [{ g: "", list: sorted }];
  const span = cols.length + (expand ? 1 : 0) + (select ? 1 : 0);
  const allKeys = rows.map(rowKey);
  const allOn = select && allKeys.length > 0 && allKeys.every((k) => select.value.includes(k));
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse">
        <caption className="sr-only">{label}</caption>
        <thead className="border-tk-line border-b">
          <tr>
            {select ? (
              <th scope="col" className="w-8 px-4 py-2">
                <Checkbox
                  label={<span className="sr-only">Tick all rows</span>}
                  checked={!!allOn}
                  onChange={(e) => select.onChange(e.target.checked ? allKeys : [])}
                />
              </th>
            ) : null}
            {expand ? (
              <th scope="col" className="w-6 px-1">
                <span className="sr-only">Open</span>
              </th>
            ) : null}
            {cols.map((c) => {
              const on = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : undefined}
                  className={cx(TH, c.right ? "text-right" : "text-left")}
                >
                  {c.sort ? (
                    <button
                      type="button"
                      onClick={() =>
                        setSort(
                          on
                            ? { key: c.key, dir: sort!.dir === 1 ? -1 : 1 }
                            : { key: c.key, dir: 1 },
                        )
                      }
                      className={cx("hover:text-tk-ink rounded-mark", on && "text-tk-ink", FOCUS)}
                    >
                      {c.head}
                      <span aria-hidden>{on ? (sort!.dir === 1 ? " ↑" : " ↓") : ""}</span>
                    </button>
                  ) : (
                    c.head || <span className="sr-only">Actions</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {groups.map(({ g, list }) => (
            <Fragment key={g || "all"}>
              {g ? (
                <tr className="border-tk-line bg-tk-sunk border-b">
                  <th
                    scope="rowgroup"
                    colSpan={span}
                    className="text-cap text-tk-ink-2 px-4 py-1.5 text-left font-medium"
                  >
                    {g} <span className={cx("text-tk-ink-3 pl-1", NUM)}>{list.length}</span>
                  </th>
                </tr>
              ) : null}
              {list.map((r) => {
                const k = rowKey(r);
                const isOpen = open.includes(k);
                const on = select?.value.includes(k);
                return (
                  <Fragment key={k}>
                    <tr
                      className={cx(
                        "border-tk-line hover:bg-tk-hover ease-tk border-b transition-colors duration-100 motion-reduce:transition-none",
                        (isOpen || on) && "bg-tk-sunk",
                      )}
                    >
                      {select ? (
                        <td className="px-4 py-2 align-top">
                          <Checkbox
                            label={<span className="sr-only">Tick {select.name(r)}</span>}
                            checked={!!on}
                            onChange={(e) =>
                              select.onChange(
                                e.target.checked
                                  ? [...select.value, k]
                                  : select.value.filter((x) => x !== k),
                              )
                            }
                          />
                        </td>
                      ) : null}
                      {expand ? (
                        <td className="px-1 py-2 align-top">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-label={isOpen ? "Close the row" : "Open the row"}
                            onClick={() =>
                              setOpen(isOpen ? open.filter((x) => x !== k) : [...open, k])
                            }
                            className={cx(
                              "text-tk-ink-3 hover:text-tk-ink rounded-mark text-cap flex size-6 items-center justify-center",
                              FOCUS,
                            )}
                          >
                            <span aria-hidden>{isOpen ? "▾" : "▸"}</span>
                          </button>
                        </td>
                      ) : null}
                      {cols.map((c) => (
                        <td
                          key={c.key}
                          className={cx(
                            "text-ui text-tk-ink-2 px-4 py-2 align-top",
                            c.right && cx("text-right whitespace-nowrap", NUM),
                          )}
                        >
                          {c.cell(r)}
                        </td>
                      ))}
                    </tr>
                    {isOpen && expand ? (
                      <tr className="border-tk-line bg-tk-sunk border-b">
                        <td colSpan={span} className="px-3 pt-1 pb-3 pl-12">
                          {expand(r)}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </Fragment>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={span} className="text-ui text-tk-ink-3 px-4 py-6 text-center">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/** Quiet filter buttons, each with how many it holds. */
function Filters<V extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string; n: number }[];
}) {
  return (
    <span role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          disabled={!o.n && value !== o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5 whitespace-nowrap disabled:opacity-40",
            value === o.value
              ? "bg-tk-sunk text-tk-ink font-medium"
              : "text-tk-ink-2 hover:bg-tk-hover",
            FOCUS,
          )}
        >
          {o.label}
          <span className={cx("text-cap text-tk-ink-3", NUM)}>{o.n}</span>
        </button>
      ))}
    </span>
  );
}

function Search({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <SearchBox
      label={label}
      placeholder={label}
      value={value}
      onChange={onChange}
      className="w-full max-w-64"
    />
  );
}

function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <span>
      <Button
        size="s"
        tone="ghost"
        icon={<ArrowLeftIcon {...ICON} className="size-3.5" />}
        onClick={onClick}
      >
        {label}
      </Button>
    </span>
  );
}

/** A person as a link that opens their record. */
/**
 * The diagnosis, kept hidden until asked for: the eye shows it, and each showing is written to the audit as a
 * record viewed, as on the prescription.
 */
/** Why a sensitive diagnosis is being opened; the reason goes in the audit log with the name. */
const SENSITIVE_WHY = [
  "Dispensing this patient's medicine",
  "Counselling the patient",
  "Checking an interaction",
  "The clinician asked",
] as const;
/** How long a sensitive diagnosis stays shown before it hides again. */
const SENSITIVE_MS = 60_000;

/**
 * A diagnosis blurred until asked for; showing it is logged. A sensitive one (HIV care, mental health and the
 * like) asks for a reason first, says that it is sensitive, and hides again after a minute.
 */
function HiddenDx({
  dx,
  who,
  sensitive,
  where = "Inpatients",
  what = "diagnosis",
}: {
  dx: string;
  who: string;
  sensitive?: boolean;
  where?: string;
  what?: string;
}) {
  const { mut, me } = usePharm();
  const [on, setOn] = useState(false);
  const [ask, setAsk] = useState(false);
  const [why, setWhy] = useState<(typeof SENSITIVE_WHY)[number] | null>(null);
  const [end, setEnd] = useState(0);
  const [now, setNow] = useState(0);
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  const reveal = () => {
    const t = Date.now();
    setEnd(t + SENSITIVE_MS);
    setNow(t);
    setOn(true);
  };
  useEffect(() => {
    if (!on || !sensitive) return;
    const t = window.setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= end) setOn(false);
    }, 250);
    return () => window.clearInterval(t);
  }, [on, sensitive, end]);
  const log = (reason?: string) =>
    mut((d) => {
      d.seq += 1;
      d.audit.unshift({
        id: `a${d.seq}`,
        at: NOW.time,
        today: true,
        who: me,
        cat: "Record viewed",
        action: sensitive
          ? `Sensitive ${what} viewed`
          : `${what[0]!.toUpperCase()}${what.slice(1)} viewed`,
        details: `${where} · ${who}${reason ? ` · ${reason}` : ""}`,
        witness: null,
        tags: sensitive ? ["Sensitive"] : [],
      });
    });
  const show = () => {
    if (sensitive) {
      setWhy(null);
      setAsk(true);
      return;
    }
    reveal();
    log();
  };
  return (
    <span className="flex items-start justify-between gap-2">
      <span className="flex min-w-0 flex-col items-start gap-0.5">
        {sensitive && !on ? (
          <span className="text-ui text-tk-ink-2 inline-flex items-center gap-1.5">
            <LockIcon {...ICON} className="size-3.5" />
            {`Sensitive ${what}`}
          </span>
        ) : (
          <Blurred text={dx} shown={on} />
        )}
        {sensitive && on ? (
          <span className="flex w-full max-w-60 flex-col gap-1">
            <span className="text-cap text-tk-ink-3 flex items-center justify-between gap-2">
              <span className="whitespace-nowrap">Shown to you · logged</span>
              <span className={cx("text-tk-ink font-medium whitespace-nowrap", NUM)} aria-hidden>
                {`Hides in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
              </span>
            </span>
            <span aria-hidden className="bg-tk-line rounded-mark block h-1 w-full overflow-hidden">
              <span
                className="bg-tk-ink-2 rounded-mark block h-full"
                style={{ width: `${(left / (SENSITIVE_MS / 1000)) * 100}%` }}
              />
            </span>
            <span className="sr-only" aria-live="polite">
              {left === 30 || left === 10 ? `Hides in ${left} seconds` : ""}
            </span>
          </span>
        ) : null}
      </span>
      <button
        type="button"
        aria-pressed={on}
        aria-label={on ? `Hide the ${what}` : `Show the ${what}`}
        title={
          on ? `Hide the ${what}` : sensitive ? `Show the ${what}: asks why` : `Show the ${what}`
        }
        onClick={() => (on ? setOn(false) : show())}
        className={cx(
          "text-tk-ink-3 hover:text-tk-ink hover:bg-tk-hover rounded-ctl -my-1 inline-flex size-7 shrink-0 items-center justify-center",
          FOCUS,
        )}
      >
        {on ? (
          <EyeOffIcon {...ICON} className="size-3.5" />
        ) : (
          <EyeIcon {...ICON} className="size-3.5" />
        )}
      </button>
      {ask ? (
        <FormDialog
          open
          onClose={() => setAsk(false)}
          title={`Show a sensitive ${what}`}
          description={`${who}. Only you will see it, for a minute. The reason and your name go in the audit log.`}
          submit={`Show the ${what}`}
          missing={why ? undefined : "Choose why you need it"}
          onSubmit={() => {
            setAsk(false);
            reveal();
            log(why!);
          }}
        >
          <RadioGroup
            label="Why do you need it?"
            value={why}
            onChange={setWhy}
            options={SENSITIVE_WHY.map((x) => ({ value: x, label: x }))}
          />
        </FormDialog>
      ) : null}
    </span>
  );
}

function PtLink({
  name,
  no,
  more,
  onOpen,
}: {
  name: string;
  no: string;
  more?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <span className="flex min-w-40 items-center gap-2">
      <Avatar name={name} size="s" />
      <span className="flex min-w-0 flex-col">
        <button
          type="button"
          onClick={onOpen}
          className={cx(
            "text-ui text-tk-ink rounded-mark self-start text-left font-medium hover:underline",
            FOCUS,
          )}
        >
          {name}
        </button>
        <span className="text-cap text-tk-ink-3">
          <Code>{no}</Code>
          {more ? <> · {more}</> : null}
        </span>
      </span>
    </span>
  );
}

/** A pill-count word as recorded: a quiet chip, never a colour. */
const Reading = ({ children }: { children: ReactNode }) => (
  <span className="whitespace-nowrap">
    <Chip>{children}</Chip>
  </span>
);

function OpMed({ id }: { id: string }) {
  const m = OP_MEDS[id]!;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      <span className="text-tk-ink font-medium">{m.name}</span>
      <span className="text-cap text-tk-ink-3">{m.form}</span>
    </span>
  );
}

/** A record's follow-up notes: quick notes, a typed note, then the notes newest first. */
function NotesPanel({
  title,
  quick,
  notes,
  onAdd,
  empty,
}: {
  title: string;
  quick: string[];
  notes: { t: string; at: string; by: string }[];
  onAdd: (t: string) => void;
  empty: string;
}) {
  const [txt, setTxt] = useState("");
  return (
    <Panel title={title} count={notes.length} pad>
      <ChipGroup
        label="Quick notes"
        value={[]}
        onChange={(v) => v[0] && onAdd(v[0])}
        options={quick.map((q) => ({ value: q, label: q }))}
      />
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-64">
          <TextField label="Add a note" value={txt} onChange={setTxt} />
        </div>
        <Button
          disabledReason={txt.trim() ? undefined : "Write the note first"}
          onClick={() => {
            onAdd(txt.trim());
            setTxt("");
          }}
        >
          Add the note
        </Button>
      </div>
      {notes.length ? (
        <ul aria-label={title} className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
          {[...notes].reverse().map((n, i) => (
            <li key={i} className="flex flex-wrap items-baseline gap-x-3 py-2">
              <span className="text-ui text-tk-ink min-w-0 flex-1 basis-56">{n.t}</span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>
                {n.at} · {n.by}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-cap text-tk-ink-3 m-0">{empty}</p>
      )}
    </Panel>
  );
}

/* ═══ Inpatients ═══════════════════════════════════════════════════════════════════════════════════════ */

type IpFilter = "all" | "needs" | "stock" | "due" | "allergy";

export function InpatientsPage() {
  const { s, w, view, setView } = useWp();
  const v = view("inpatients", "mar") as "mar" | "round";
  const [ward, setWard] = useState<WardId | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [track, setTrack] = useState<string | null>(null);
  const [record, setRecord] = useState<string | null>(null);
  const dialogs = (
    <>
      {track ? <TrackDialog key={track} id={track} onClose={() => setTrack(null)} /> : null}
      {record ? (
        <RecordDoseDialog key={record} id={record} onClose={() => setRecord(null)} />
      ) : null}
    </>
  );
  if (open)
    return (
      <>
        <Back label="All inpatients" onClick={() => setOpen(null)} />
        <InpatientRecord id={open} onTrack={setTrack} onRecord={setRecord} />
        {dialogs}
      </>
    );
  const picks = w.lines.filter((l) => stats(l, s, w).need === "pick").length;
  const roundN = WARD_IDS.reduce(
    (n, x) => n + roundLines(w, s, x, 1).filter((l) => l.pick > 0).length,
    0,
  );
  return (
    <>
      <Views
        label="Inpatients views"
        value={v}
        onChange={(x) => setView("inpatients", x)}
        tabs={[
          { value: "mar", label: "Patients and charts", count: picks },
          { value: "round", label: "Round pick lists", count: roundN },
        ]}
        end={
          v === "mar" ? (
            <Segments
              label="Ward"
              value={ward}
              onChange={setWard}
              options={[
                { value: "all", label: `All wards · ${w.inpts.length}` },
                ...WARD_IDS.map((x) => ({
                  value: x,
                  label: `${placeName(x).split(" ").slice(0, 2).join(" ")} · ${w.inpts.filter((p) => p.ward === x).length}`,
                })),
              ]}
            />
          ) : undefined
        }
      />
      {v === "mar" ? (
        <WardsOverview ward={ward} onOpen={setOpen} onTrack={setTrack} />
      ) : (
        <RoundLists />
      )}
      {dialogs}
    </>
  );
}

/**
 * The inpatients at a glance: one bar of every charted dose by what happened to it, with each part a filter on
 * the patients below, and the two things the pharmacy acts on beside it.
 */
function Glance({
  given,
  charted,
  noStock,
  wardWhy,
  due,
  short,
  allergy,
  scope,
  filter,
  onFilter,
}: {
  given: number;
  charted: number;
  noStock: number;
  wardWhy: number;
  due: number;
  short: number;
  allergy: number;
  scope: string;
  filter: IpFilter;
  onFilter: (f: IpFilter) => void;
}) {
  const parts: { key: string; n: number; word: string; bar: string; tone: Health; f?: IpFilter }[] =
    [
      { key: "g", n: given, word: "given", bar: FLAG_BAR.ok, tone: "ok" },
      {
        key: "s",
        n: noStock,
        word: "not given, no stock",
        bar: FLAG_BAR.critical,
        tone: "critical",
        f: "stock",
      },
      {
        key: "w",
        n: wardWhy,
        word: "not given, ward's reason",
        bar: FLAG_BAR.caution,
        tone: "caution",
      },
      {
        key: "d",
        n: due,
        word: "due, not recorded",
        bar: cx(FLAG_BAR.caution, "opacity-40"),
        tone: "caution",
        f: "due",
      },
    ];
  const total = Math.max(1, given + noStock + wardWhy + due);
  const pct = Math.round((given / Math.max(1, charted)) * 100);
  const chip = (on: boolean) =>
    cx(
      "rounded-ctl text-ui ease-tk inline-flex items-center gap-1.5 border px-2 py-1 transition-colors duration-150 motion-reduce:transition-none",
      "focus-visible:outline-tk-accent focus-visible:outline-2 focus-visible:outline-offset-2",
      on ? "border-tk-ink bg-tk-sunk" : "border-tk-line hover:bg-tk-hover",
    );
  const act = (n: number, f: IpFilter, title: string, note: string, flag: ReactNode) => (
    <button
      type="button"
      aria-pressed={filter === f}
      disabled={!n}
      onClick={() => onFilter(f)}
      className={cx(
        chip(filter === f),
        "w-full justify-between gap-3 px-3 py-2 text-left disabled:cursor-default disabled:hover:bg-transparent",
      )}
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-ui text-tk-ink font-medium">{title}</span>
        <span className="text-cap text-tk-ink-3">{note}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {flag}
        <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{n}</span>
      </span>
    </button>
  );
  return (
    <section
      aria-label="Inpatients at a glance"
      className="border-tk-line rounded-ctl grid gap-x-6 gap-y-4 border p-4 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
    >
      <div className="flex min-w-0 flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-cap text-tk-ink-3 m-0 font-medium">{`Charted doses · yesterday and today · ${scope}`}</h2>
        </div>
        <p className={cx("m-0 flex items-baseline gap-2", NUM)}>
          <span className="text-title text-tk-ink font-semibold">{given}</span>
          <span className="text-ui text-tk-ink-3">{`of ${charted} given · ${pct}%`}</span>
        </p>
        <span aria-hidden className="flex h-2 w-full gap-0.5">
          {parts
            .filter((x) => x.n > 0)
            .map((x) => (
              <span
                key={x.key}
                className={cx(
                  "rounded-mark ease-tk block h-full transition-opacity duration-150 motion-reduce:transition-none",
                  x.bar,
                  filter !== "all" && x.f !== filter && "opacity-30",
                )}
                style={{ width: `${(x.n / total) * 100}%` }}
              />
            ))}
        </span>
        <ul
          aria-label="What happened to the doses"
          className="m-0 flex list-none flex-wrap gap-1.5 p-0"
        >
          {parts.map((x) => {
            const body = (
              <>
                <span aria-hidden className={cx("rounded-mark size-2.5 shrink-0", x.bar)} />
                <b className={cx("text-tk-ink font-semibold", NUM)}>{x.n}</b>
                <span className="text-tk-ink-2">{x.word}</span>
              </>
            );
            return (
              <li key={x.key}>
                {x.f && x.n ? (
                  <button
                    type="button"
                    aria-pressed={filter === x.f}
                    title="Show these patients"
                    onClick={() => onFilter(x.f!)}
                    className={chip(filter === x.f)}
                  >
                    {body}
                  </button>
                ) : (
                  <span className="text-ui inline-flex items-center gap-1.5 px-2 py-1">{body}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-2">
        {act(
          short,
          "needs",
          "Supply short for the next 24 h",
          "Medicines on the charts",
          short ? <Flag tone="caution">Act soon</Flag> : null,
        )}
        {act(allergy, "allergy", "Allergy recorded", "Patients with one on the record", null)}
      </div>
    </section>
  );
}

/** Where a to-do card points: the bed, the ward and the patient. */
interface Who {
  bed?: string;
  ward?: WardId;
  name?: string;
  /** A short tag in place of the bed, such as a clinic or a phone. */
  chip?: string;
}

/** How long each card stays in view before the row moves on by one. */
const CARD_MS = 4000;

/**
 * A row of cards that moves on by one card every few seconds when they do not all fit, as the owner asked, after
 * the main store's "About to run out". It holds while the pointer or focus is on it, has a pause button, and does
 * not move at all when the reader asks for reduced motion.
 */
function AutoRow({ label, n, children }: { label: string; n: number; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const [fits, setFits] = useState(true);
  const [held, setHeld] = useState(false);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setFits(el.scrollWidth <= el.clientWidth + 2);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setStill(mq.matches);
    motion();
    mq.addEventListener("change", motion);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", motion);
    };
  }, [n]);
  const step = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector("li");
    const by = card ? card.getBoundingClientRect().width + 8 : el.clientWidth;
    const behavior = still ? "auto" : "smooth";
    if (dir === 1 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4)
      el.scrollTo({ left: 0, behavior });
    else if (dir === -1 && el.scrollLeft <= 4) el.scrollTo({ left: el.scrollWidth, behavior });
    else el.scrollBy({ left: dir * by, behavior });
  };
  const moving = !fits && !held && !paused && !still;
  useEffect(() => {
    if (!moving) return;
    const id = window.setInterval(() => step(1), CARD_MS);
    return () => window.clearInterval(id);
  });
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ul
        ref={track}
        aria-label={label}
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
        }}
        className="m-0 flex snap-x snap-mandatory [scrollbar-width:thin] list-none gap-2 overflow-x-auto p-0 pb-1"
      >
        {children}
      </ul>
      {fits ? null : (
        <div className="flex items-center justify-end gap-1">
          <span className={cx("text-cap text-tk-ink-3 mr-auto", NUM)}>
            {`${n} cards · `}
            {!still && !paused && held ? (
              "held while you look"
            ) : (
              <SwapText>
                {still ? "scroll for more" : paused ? "paused" : "moves on every few seconds"}
              </SwapText>
            )}
          </span>
          <IconButton size="s" label="Earlier cards" onClick={() => step(-1)}>
            <ChevronLeftIcon className="size-3.5" aria-hidden />
          </IconButton>
          {still ? null : (
            <IconButton
              size="s"
              label={paused ? "Start moving" : "Stop moving"}
              aria-pressed={paused}
              onClick={() => setPaused((x) => !x)}
            >
              <SwapIcon k={paused ? "play" : "pause"}>
                {paused ? (
                  <PlayIcon className="size-3.5" aria-hidden />
                ) : (
                  <PauseIcon className="size-3.5" aria-hidden />
                )}
              </SwapIcon>
            </IconButton>
          )}
          <IconButton size="s" label="Later cards" onClick={() => step(1)}>
            <ChevronRightIcon className="size-3.5" aria-hidden />
          </IconButton>
        </div>
      )}
    </div>
  );
}

/** The pharmacy's to-do as a row of small cards, most urgent first, moving on by itself when they do not fit. */
function TodoCards({
  items,
}: {
  items: {
    key: string;
    title: string;
    who: Who;
    facts: [string, string][];
    tag: ReactNode;
    act: ReactNode;
  }[];
}) {
  return (
    <div className="px-3 pt-3 pb-2">
      <AutoRow label="For the pharmacy" n={items.length}>
        {items.map((t) => (
          <li
            key={t.key}
            className="border-tk-line rounded-ctl flex w-52 shrink-0 snap-start flex-col gap-1.5 border px-2.5 py-2"
          >
            <span className="flex">{t.tag}</span>
            <b
              className="text-ui text-tk-ink line-clamp-2 leading-snug font-semibold"
              title={t.title}
            >
              {t.title}
            </b>
            <span className="flex min-w-0 items-center gap-1.5">
              {t.who.bed || t.who.chip ? (
                <span className="rounded-mark border-tk-line text-cap text-tk-ink shrink-0 border px-1.5 font-semibold whitespace-nowrap">
                  {t.who.chip ??
                    `${t.who.bed} · ${t.who.ward ? (placeName(t.who.ward).split(" ")[1] ?? "") : ""}`}
                </span>
              ) : null}
              <span
                className="text-cap text-tk-ink-2 truncate"
                title={t.who.name ?? (t.who.ward ? placeName(t.who.ward) : "")}
              >
                {t.who.name ?? (t.who.ward ? placeName(t.who.ward) : "")}
              </span>
            </span>
            <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5">
              {t.facts.map(([k, v]) => (
                <Fragment key={k}>
                  <dt className="text-cap text-tk-ink-3 whitespace-nowrap">{k}</dt>
                  <dd
                    className={cx("text-cap text-tk-ink m-0 truncate text-right font-medium", NUM)}
                    title={v}
                  >
                    {v}
                  </dd>
                </Fragment>
              ))}
            </dl>
            <span className="mt-auto flex flex-wrap items-center justify-end gap-1">{t.act}</span>
          </li>
        ))}
      </AutoRow>
    </div>
  );
}

/* ─── Overview: figures, the pharmacy's to-do, the patients by ward ─────────────────────────────────── */

function WardsOverview({
  ward,
  onOpen,
  onTrack,
}: {
  ward: WardId | "all";
  onOpen: (id: string) => void;
  onTrack: (id: string) => void;
}) {
  const { s, w, change, say, go } = useWp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<IpFilter>("all");
  const scope = w.inpts.filter((p) => ward === "all" || p.ward === ward);
  const all = scope.map((p) => ({ p, ps: ptStats(p.id, s, w) }));
  const tot = (k: "given" | "charted" | "noStock" | "notGiven" | "dueNow" | "short") =>
    all.reduce((n, x) => n + x.ps[k], 0);
  const lines = w.lines
    .filter((l) => scope.some((p) => p.id === l.pt))
    .map((l) => ({ l, st: stats(l, s, w) }));

  const todo: {
    key: string;
    rank: number;
    title: string;
    who: Who;
    facts: [string, string][];
    tag: ReactNode;
    act: ReactNode;
  }[] = [];
  for (const { l, st } of lines) {
    const who: Who = { bed: st.p.bed, ward: st.p.ward, name: st.p.name };
    const open = (
      <Button size="s" tone="ghost" onClick={() => onOpen(st.p.id)}>
        Open chart
      </Button>
    );
    if (st.allergy)
      todo.push({
        key: `${l.id}a`,
        rank: 4,
        title: `${medName(l.med)} is on the chart, with an allergy to it recorded`,
        who,
        facts: [
          ["Recorded", st.p.allergy!.what],
          ["Next", "Ask the prescriber"],
        ],
        tag: <StatusTag tone="critical">Allergy recorded</StatusTag>,
        act: open,
      });
    if (st.need === "out")
      todo.push({
        key: `${l.id}o`,
        rank: 3,
        title: `${medName(l.med)} is out in the main store`,
        who,
        facts: [
          ["No stock", plural(st.noStock, "dose")],
          ["Next", "Another medicine"],
        ],
        tag: <Flag tone="critical">Out</Flag>,
        act: open,
      });
    if (st.need === "pick")
      todo.push({
        key: `${l.id}p`,
        rank: 3,
        title: `Pick ${medName(l.med)}`,
        who,
        facts: [
          ["On the ward", String(st.left)],
          ["Need, 24 h", String(l.need[1])],
          ...(st.noStock ? [["No stock", plural(st.noStock, "dose")] as [string, string]] : []),
        ],
        tag: <Tag state="doing">To pick</Tag>,
        act: (
          <Button size="s" tone="primary" onClick={() => onTrack(l.id)}>
            Pick
          </Button>
        ),
      });
    if (st.need === "confirm")
      todo.push({
        key: `${l.id}c`,
        rank: 1,
        title: `Waiting for the ward to confirm ${medName(l.med)}`,
        who,
        facts: [["On the way", units(st.onWay)]],
        tag: <Tag>On the way</Tag>,
        act: (
          <Button size="s" tone="ghost" onClick={() => onTrack(l.id)}>
            Track
          </Button>
        ),
      });
    if (l.prn && !st.covered)
      todo.push({
        key: `${l.id}w`,
        rank: 2,
        title: `Top up ${medName(l.med)} on the ward`,
        who: { ward: st.p.ward },
        facts: [
          ["Ward stock", String(st.have)],
          ["May need, 24 h", String(l.need[1])],
        ],
        tag: <Flag tone="caution">Ward stock short</Flag>,
        act: (
          <Button size="s" tone="ghost" onClick={() => go("store")}>
            Issue in Main store
          </Button>
        ),
      });
    if (st.dueNow)
      todo.push({
        key: `${l.id}d`,
        rank: 1,
        title: `${medName(l.med)}: ${plural(st.dueNow, "dose")} due, not recorded`,
        who,
        facts: [["Due", plural(st.dueNow, "dose")]],
        tag: <Tag state="doing">Not recorded</Tag>,
        act: open,
      });
  }
  todo.sort((a, b) => b.rank - a.rank);
  const pickFirst = todo.findIndex((t) => t.key.endsWith("p"));

  const FILTERS: { value: IpFilter; label: string; test: (x: (typeof all)[number]) => boolean }[] =
    [
      { value: "all", label: "All", test: () => true },
      { value: "needs", label: "Needs the pharmacy", test: (x) => x.ps.needs > 0 },
      { value: "stock", label: "No stock", test: (x) => x.ps.noStock > 0 },
      { value: "due", label: "Not recorded", test: (x) => x.ps.dueNow > 0 },
      { value: "allergy", label: "Allergy recorded", test: (x) => !!x.p.allergy },
    ];
  const test = FILTERS.find((f) => f.value === filter)!.test;
  const rows = all
    .filter(test)
    .filter((x) =>
      `${x.p.name} ${x.p.no} ${x.p.bed}`.toLowerCase().includes(q.trim().toLowerCase()),
    );

  return (
    <>
      <Glance
        given={tot("given")}
        charted={tot("charted")}
        noStock={tot("noStock")}
        wardWhy={tot("notGiven") - tot("noStock")}
        due={tot("dueNow")}
        short={tot("short")}
        allergy={all.filter((x) => x.p.allergy).length}
        scope={ward === "all" ? "all wards" : placeName(ward)}
        filter={filter}
        onFilter={(f) => setFilter(filter === f ? "all" : f)}
      />

      <Panel title="For the pharmacy" count={todo.length}>
        {todo.length ? (
          <TodoCards
            items={todo.map((t, i) => ({
              ...t,
              act:
                i !== pickFirst && t.key.endsWith("p") ? (
                  <Button size="s" onClick={() => onTrack(t.key.slice(0, -1))}>
                    Pick
                  </Button>
                ) : t.key.endsWith("c") ? (
                  <>
                    {t.act}
                    <Button
                      size="s"
                      onClick={() => {
                        const id = t.key.slice(0, -1);
                        change((x) => {
                          const l = x.lines.find((y) => y.id === id)!;
                          const p = x.inpts.find((y) => y.id === l.pt)!;
                          l.supplies
                            .filter((y) => !y.recv)
                            .forEach((y) => (y.recv = { at: TODAY, by: WARD_NURSE[p.ward] }));
                        });
                        say(
                          `The ward confirmed ${medName(lines.find((y) => y.l.id === id)!.l.med)}.`,
                        );
                      }}
                    >
                      Demo: the ward confirms
                    </Button>
                  </>
                ) : (
                  t.act
                ),
            }))}
          />
        ) : (
          <Quiet>Nothing waiting for the pharmacy on this ward.</Quiet>
        )}
      </Panel>

      <Panel title="Patients" count={rows.length}>
        <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
          <Search label="Find a patient, bed or number" value={q} onChange={setQ} />
          <Filters
            label="Show"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({ ...f, n: all.filter(f.test).length }))}
          />
          <span className="ml-auto">
            <Csv
              name="inpatients"
              head={[
                "Bed",
                "Patient",
                "Number",
                "Ward",
                "Medicines",
                "Given",
                "Charted",
                "Not given",
                "No stock",
                "Not recorded",
                "Short next 24 h",
                "Allergy",
              ]}
              rows={rows.map((x) => [
                x.p.bed,
                x.p.name,
                x.p.no,
                placeName(x.p.ward),
                x.ps.rows.length,
                x.ps.given,
                x.ps.charted,
                x.ps.notGiven,
                x.ps.noStock,
                x.ps.dueNow,
                x.ps.short,
                x.p.allergy?.what ?? "None recorded",
              ])}
            />
          </span>
        </div>
        <div className="mt-2">
          <Grid
            label="Patients on the wards"
            rows={rows}
            rowKey={(x) => x.p.id}
            group={{ of: (x) => placeName(x.p.ward), order: WARD_IDS.map(placeName) }}
            empty="No patient matches."
            expand={(x) => <PtMeds rows={x.ps.rows} onOpen={() => onOpen(x.p.id)} />}
            cols={[
              {
                key: "bed",
                head: "Bed",
                sort: (a, b) => a.p.bed.localeCompare(b.p.bed, undefined, { numeric: true }),
                cell: (x) => (
                  <span className="text-tk-ink font-medium whitespace-nowrap">{x.p.bed}</span>
                ),
              },
              {
                key: "pt",
                head: "Patient",
                sort: (a, b) => a.p.name.localeCompare(b.p.name),
                cell: (x) => (
                  <PtLink
                    name={x.p.name}
                    no={x.p.no}
                    more={`${x.p.sex} · ${x.p.age} y`}
                    onOpen={() => onOpen(x.p.id)}
                  />
                ),
              },
              {
                key: "doses",
                head: "Doses charted",
                sort: (a, b) => a.ps.given / (a.ps.charted || 1) - b.ps.given / (b.ps.charted || 1),
                cell: (x) => <DoseBar ps={x.ps} />,
              },
              {
                key: "needs",
                head: "For the pharmacy",
                sort: (a, b) => a.ps.noStock * 10 + a.ps.short - (b.ps.noStock * 10 + b.ps.short),
                cell: (x) =>
                  x.ps.noStock || x.ps.short || x.ps.dueNow ? (
                    <span className="flex flex-col items-start gap-1">
                      {x.ps.noStock ? (
                        <Flag tone="critical">{`${plural(x.ps.noStock, "dose")}: no stock`}</Flag>
                      ) : null}
                      {x.ps.short ? (
                        <Flag tone="caution">{`${plural(x.ps.short, "medicine")} short, 24 h`}</Flag>
                      ) : null}
                      {x.ps.dueNow ? (
                        <span className="text-cap text-tk-ink">
                          {`${plural(x.ps.dueNow, "dose")} not recorded`}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <Flag tone="ok">Covered</Flag>
                  ),
              },
              {
                key: "meds",
                head: "Medicines",
                right: true,
                sort: (a, b) => a.ps.rows.length - b.ps.rows.length,
                cell: (x) => x.ps.rows.length,
              },
              {
                key: "allergy",
                head: "Allergy",
                cell: (x) =>
                  x.p.allergy ? (
                    <StatusTag tone="caution">{x.p.allergy.what}</StatusTag>
                  ) : (
                    <span className="text-cap text-tk-ink-3 whitespace-nowrap">None recorded</span>
                  ),
              },
              {
                key: "open",
                head: "",
                cell: (x) => (
                  <Button
                    size="s"
                    tone="ghost"
                    className="whitespace-nowrap"
                    onClick={() => onOpen(x.p.id)}
                  >
                    Open chart
                  </Button>
                ),
              },
            ]}
          />
        </div>
      </Panel>
    </>
  );
}

/** A patient's charted doses as one bar: given, not given, not given for lack of stock, and due not recorded. */
function DoseBar({ ps }: { ps: ReturnType<typeof ptStats> }) {
  const other = ps.notGiven - ps.noStock;
  const parts = [
    { n: ps.given, c: FLAG_BAR.ok },
    { n: other, c: FLAG_BAR.caution },
    { n: ps.noStock, c: FLAG_BAR.critical },
    { n: ps.dueNow, c: cx(FLAG_BAR.caution, "opacity-40") },
  ].filter((x) => x.n > 0);
  const total = ps.charted || 1;
  return (
    <span className="flex min-w-36 flex-col gap-1">
      <span className={cx("text-ui text-tk-ink", NUM)}>
        {ps.given} <span className="text-tk-ink-3">of {ps.charted} given</span>
      </span>
      <span aria-hidden className="flex h-1.5 w-32 gap-0.5">
        {parts.map((x, i) => (
          <span
            key={i}
            className={cx("rounded-mark block h-full", x.c)}
            style={{ width: `${(x.n / total) * 100}%` }}
          />
        ))}
      </span>
      {other ? (
        <span className="text-cap text-tk-ink-3">{`${other} not given, with the ward's reason`}</span>
      ) : null}
    </span>
  );
}

/** The medicines under a patient's row, one dense line each: name, the regimen in short, today's doses, supply. */
function PtMeds({ rows, onOpen }: { rows: { l: ChartLine; st: LS }[]; onOpen: () => void }) {
  return (
    <div className="text-ui flex flex-wrap items-end gap-x-6 gap-y-2">
      <ul className="m-0 flex min-w-0 flex-1 basis-96 list-none flex-col gap-1 p-0">
        {rows.map(({ l, st }) => {
          const today = slotsOf(l, "t");
          const prnToday = (l.prnLog ?? []).filter((x) => x.day === "t").length;
          return (
            <li
              key={l.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 @3xl:grid-cols-[minmax(0,12rem)_auto_minmax(0,1fr)_auto]"
            >
              <span className="text-tk-ink truncate font-medium">{medName(l.med)}</span>
              <RxPill l={l} />
              <span className="flex items-center gap-1">
                <span className="text-cap text-tk-ink-3 pr-1">Today</span>
                {l.prn ? (
                  <span className="text-cap text-tk-ink-2">
                    {prnToday ? `Given ${plural(prnToday, "time")}` : "Not needed"}
                  </span>
                ) : (
                  today.map((x) => {
                    const tone = doseTone(x);
                    return (
                      <span
                        key={x.time}
                        title={`${x.time} · ${slotWord(x)}`}
                        className={cx(
                          "rounded-mark flex size-4 items-center justify-center",
                          tone ? HEALTH_FILL[tone] : "border-tk-line border border-dashed",
                        )}
                      >
                        {x.d?.state === "given" ? (
                          <CheckIcon aria-hidden className="size-3" />
                        ) : x.d?.state === "due" ? (
                          <Clock3Icon aria-hidden className="size-3" />
                        ) : x.d?.state === "not" ? (
                          <span aria-hidden className="text-cap leading-none font-semibold">
                            {NOT_CODE[x.d.why!][0]}
                          </span>
                        ) : null}
                        <span className="sr-only">{`${x.time}: ${slotWord(x)}.`}</span>
                      </span>
                    );
                  })
                )}
              </span>
              <span className="justify-self-end">
                {st.covered ? (
                  <Flag tone="ok">Covered</Flag>
                ) : st.need === "out" ? (
                  <Flag tone="critical">None in the store</Flag>
                ) : (
                  <Flag tone="caution">Short</Flag>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <Button size="s" tone="ghost" onClick={onOpen}>
        Open the chart
      </Button>
    </div>
  );
}

/* ─── One patient's chart ───────────────────────────────────────────────────────────────────────────── */

type Dose = ChartLine["doses"][number];

/** A not-given reason as the chart codes it: a letter for the cell and a short word for the legend. */
const NOT_CODE: Record<NotWhy, [string, string]> = {
  "No stock on the ward": ["W", "No ward stock"],
  "No stock at the pharmacy": ["P", "No pharmacy stock"],
  "Patient refused": ["R", "Refused"],
  "Patient vomited": ["V", "Vomited"],
  "Patient away from the ward": ["A", "Away from the ward"],
  "Nil by mouth": ["N", "Nil by mouth"],
  "Withheld by the prescriber": ["H", "Withheld"],
  "Cannula not working": ["C", "Cannula not working"],
};
const surname = (by?: string) => (by ?? "").split(" ").at(-1) ?? "";

/** One administration time on one day, with the dose charted there, if any. */
interface Slot {
  time: string;
  d?: Dose;
  /** Before the line started: nothing was due. */
  before?: boolean;
}
/** Lays a day's charted doses on the ward's times, in order; a start part-way through a day leaves the first empty. */
function slotsOf(l: ChartLine, day: "y" | "t"): Slot[] {
  const times = LINE_REGIMEN[l.id]?.times ?? [];
  const ds = l.doses.filter((x) => x.day === day);
  const pad = day === "y" ? Math.max(0, times.length - ds.length) : 0;
  return times.map((time, i) =>
    i < pad ? { time, before: true } : { time, d: ds[i - pad] ?? { day, state: "todo" } },
  );
}
const slotWord = (x: Slot) =>
  x.before
    ? "Not yet started"
    : x.d!.state === "given"
      ? `Given by ${x.d!.by}`
      : x.d!.state === "not"
        ? `Not given: ${x.d!.why!.toLowerCase()}${x.d!.by ? `, ${x.d!.by}` : ""}`
        : x.d!.state === "due"
          ? "Due, not recorded"
          : "Still to come";

/**
 * The dose's status colour on the chart, which the owner asked for: green given, amber not given for a ward
 * reason or due and not recorded, red not given for lack of stock. Always with a tick, letter or clock and words.
 */
const doseTone = (x: Slot): Health | null =>
  x.before || !x.d
    ? null
    : x.d.state === "given"
      ? "ok"
      : x.d.state === "not"
        ? isStock(x.d.why)
          ? "critical"
          : "caution"
        : x.d.state === "due"
          ? "caution"
          : null;

/** The prescription as one line, the way the dispense desk writes it; the medicine's name sits just above. */
function RxPill({ l }: { l: ChartLine }) {
  const r = LINE_REGIMEN[l.id];
  if (!r) return null;
  return (
    <p className="text-ui text-tk-ink-2 border-tk-line bg-tk-surface m-0 flex w-fit shrink-0 flex-nowrap items-baseline gap-x-1.5 rounded-full border px-3 py-1 whitespace-nowrap">
      <span className="sr-only">Directions: </span>
      <b className="text-tk-ink font-semibold">{r.route}</b>
      <span className="text-cap text-tk-ink-3">{r.strength}</span>
      <b className={cx("text-tk-ink font-semibold", NUM)}>{r.dose}</b>
      <b className="text-tk-ink font-semibold">{r.often}</b>
      <span aria-label="for">×</span>
      <b className={cx("text-tk-ink font-semibold", NUM)}>{r.long}</b>
    </p>
  );
}

/** One dose as a small mark: a tick when given, the reason's letter when not, a clock when due, a ring to come. */
function DoseMark({ x }: { x: Slot }) {
  const d = x.d;
  const box = "rounded-ctl flex size-7 shrink-0 items-center justify-center";
  const ic = { ...ICON, className: "size-3.5" };
  const mark = x.before ? (
    <span className={cx(box, "text-tk-ink-4")}>–</span>
  ) : d!.state === "given" ? (
    <span className={cx(box, HEALTH_FILL.ok)}>
      <CheckIcon {...ic} />
    </span>
  ) : d!.state === "not" ? (
    <span className={cx(box, "text-cap font-semibold", HEALTH_FILL[doseTone(x)!])}>
      {NOT_CODE[d!.why!][0]}
    </span>
  ) : d!.state === "due" ? (
    <span className={cx(box, HEALTH_FILL.caution)}>
      <Clock3Icon {...ic} />
    </span>
  ) : (
    <span className={cx(box, "border-tk-line border border-dashed")} />
  );
  return (
    <span className="flex flex-col items-center gap-0.5" title={`${x.time} · ${slotWord(x)}`}>
      <span aria-hidden>{mark}</span>
      <span aria-hidden className={cx("text-cap text-tk-ink-3", NUM)}>
        {x.time}
      </span>
      <span className="sr-only">{`${x.time}: ${slotWord(x)}.`}</span>
    </span>
  );
}

function DayCell({ l, day }: { l: ChartLine; day: "y" | "t" }) {
  const c = dayCounts(l, day);
  if (l.prn)
    return c.prn.length ? (
      <span className="flex flex-col gap-1">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={cx(HEALTH_FILL.ok, "rounded-ctl flex size-6 items-center justify-center")}
          >
            <CheckIcon {...ICON} className="size-3.5" />
          </span>
          <span className="text-tk-ink">Given {plural(c.prn.length, "time")}</span>
        </span>
        <span className="text-cap text-tk-ink-3">
          {[...new Set(c.prn.map((x) => x.why))].join(" · ")}
        </span>
      </span>
    ) : (
      <span className="text-tk-ink-3">Not needed</span>
    );
  const slots = slotsOf(l, day);
  if (!slots.length) return <span className="text-tk-ink-3">None charted</span>;
  return (
    <span className="flex flex-col items-start gap-1.5">
      <span className="flex flex-wrap gap-1.5">
        {slots.map((x) => (
          <DoseMark key={x.time} x={x} />
        ))}
      </span>
      {c.why.map(([why, n]) =>
        isStock(why) ? (
          <Flag key={why} tone="critical">{`${n > 1 ? `${n} × ` : ""}${NOT_CODE[why][1]}`}</Flag>
        ) : (
          <span key={why} className="text-cap text-tk-ink-2">
            {`Not given: ${NOT_CODE[why][1].toLowerCase()}${n > 1 ? ` (${n})` : ""}`}
          </span>
        ),
      )}
      {c.due ? (
        <span className="text-cap text-tk-ink">{`${plural(c.due, "dose")} due, not recorded`}</span>
      ) : null}
    </span>
  );
}

/** The prescription's path in five steps, from prescribing to the patient, as a small stepper. */
function Journey({ l, st, onTrack }: { l: ChartLine; st: LS; onTrack: () => void }) {
  const pickWord = l.prn
    ? "ward stock"
    : st.picked
      ? units(st.picked)
      : st.need === "out"
        ? "none in the store"
        : "not yet";
  const steps: [string, boolean][] = [
    ["Prescribed", true],
    ["Checked", true],
    [`Picked: ${pickWord}`, l.prn || st.picked > 0],
    [st.onWay ? "On the way" : "On the ward", st.onWay === 0 && (l.prn || st.received > 0)],
    [`Given ${st.given}`, st.given > 0],
  ];
  const next = steps.find((x) => !x[1]);
  return (
    <button
      type="button"
      onClick={onTrack}
      aria-label={`Track ${medName(l.med)}: ${steps.map((x) => `${x[0]}${x[1] ? "" : " (not yet)"}`).join(", ")}`}
      className={cx(
        "group rounded-ctl hover:bg-tk-hover text-cap -mx-1.5 flex w-fit items-center gap-2 px-1.5 py-1 text-left",
        FOCUS,
      )}
    >
      <span aria-hidden className="flex items-center">
        {steps.map(([t, done], i) => (
          <Fragment key={t}>
            {i ? <span className={cx("h-px w-2.5", done ? "bg-tk-ink-2" : "bg-tk-line")} /> : null}
            <span
              className={cx(
                "size-2 rounded-full",
                done ? "bg-tk-ink-2" : "border-tk-ink-4 border bg-transparent",
              )}
            />
          </Fragment>
        ))}
      </span>
      <span aria-hidden className={next ? "text-tk-ink-2" : "text-tk-ink-3"}>
        {next ? `Next: ${next[0]}` : steps.at(-1)![0]}
      </span>
      <span
        aria-hidden
        className="text-tk-ink font-medium underline-offset-2 group-hover:underline"
      >
        Track
      </span>
    </button>
  );
}

const MAR_DAYS = [
  { key: "y" as const, day: "Thu 10 Dec", sub: "Yesterday" },
  { key: "t" as const, day: "Fri 11 Dec", sub: `Today · now ${NOW.time}` },
  { key: "n" as const, day: "Sat 12 Dec", sub: "Planned" },
];
const MAR_TH = "text-cap text-tk-ink-3 border-tk-line border-b px-3 py-2 text-left font-medium";
const MAR_TD = "border-tk-line border-b px-3 py-2 align-middle";
const Faint = ({ word }: { word: string }) => (
  <span className="text-cap text-tk-ink-4">
    <span aria-hidden>·</span>
    <span className="sr-only">{word}</span>
  </span>
);

/** One cell of the administration chart. */
function MarCell({
  x,
  name,
  open,
  onRecord,
}: {
  x: Slot;
  name: string;
  open: boolean;
  onRecord: () => void;
}) {
  const d = x.d;
  if (x.before)
    return (
      <span className="text-tk-ink-4">
        <span aria-hidden>–</span>
        <span className="sr-only">Not yet started</span>
      </span>
    );
  if (d!.state === "given")
    return (
      <span
        className={cx(
          HEALTH_FILL.ok,
          "rounded-mark text-cap inline-flex items-center gap-1 px-1.5 py-0.5 font-medium whitespace-nowrap",
        )}
      >
        <CheckIcon {...ICON} className="size-3.5 shrink-0" />
        <span className="sr-only">Given by </span>
        {surname(d!.by)}
      </span>
    );
  if (d!.state === "not") {
    const [code, word] = NOT_CODE[d!.why!];
    const tone = doseTone(x)!;
    return (
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden
          className={cx(
            "rounded-mark text-cap flex size-5 shrink-0 items-center justify-center font-semibold",
            HEALTH_FILL[tone],
          )}
        >
          {code}
        </span>
        <span className={cx("text-cap leading-tight", FLAG_TEXT[tone])}>
          <span className="sr-only">Not given: </span>
          {word}
        </span>
      </span>
    );
  }
  const due = d!.state === "due";
  const dueChip = (
    <span
      className={cx(
        HEALTH_FILL.caution,
        "rounded-mark text-cap inline-flex items-center gap-1 px-1.5 py-0.5 font-medium whitespace-nowrap",
      )}
    >
      <Clock3Icon {...ICON} className="size-3.5" />
      Due, not recorded
    </span>
  );
  if (open && due)
    return (
      <span className="flex flex-col items-start gap-1">
        {dueChip}
        <button
          type="button"
          onClick={onRecord}
          aria-label={`Record the ${x.time} dose of ${name}`}
          className={cx(
            "rounded-ctl text-cap border-tk-line text-tk-ink hover:bg-tk-hover inline-flex min-h-7 items-center border px-2 font-medium",
            FOCUS,
          )}
        >
          Record
        </button>
      </span>
    );
  if (open)
    return (
      <button
        type="button"
        onClick={onRecord}
        aria-label={`Record the ${x.time} dose of ${name}`}
        className={cx(
          "rounded-ctl text-cap border-tk-line text-tk-ink-2 hover:bg-tk-hover inline-flex min-h-7 items-center border border-dashed px-2 font-medium whitespace-nowrap",
          FOCUS,
        )}
      >
        Record
      </button>
    );
  return due ? dueChip : <span className="text-cap text-tk-ink-3">To come</span>;
}

/** The ward's administration chart, as the paper chart lays it out: a block per medicine, a row per time. */
function RxChart({
  p,
  rows,
  onRecord,
}: {
  p: InPt;
  rows: { l: ChartLine; st: LS }[];
  onRecord: (id: string) => void;
}) {
  const { say } = usePharm();
  const regular = rows.filter((x) => !x.l.prn);
  const prn = rows.filter((x) => x.l.prn);
  const givers = [
    ...new Set(
      rows.flatMap(({ l }) => [
        ...l.doses.flatMap((d) => (d.by ? [d.by] : [])),
        ...(l.prnLog ?? []).map((x) => x.by),
      ]),
    ),
  ].sort();
  const codes = [
    ...new Set(rows.flatMap(({ l }) => l.doses.flatMap((d) => (d.why ? [d.why] : [])))),
  ];
  const daySlots = (day: "y" | "t") =>
    regular.flatMap(({ l }) => slotsOf(l, day)).filter((x) => !x.before);
  const total = (day: "y" | "t" | "n") => {
    if (day === "n")
      return `${plural(
        regular.reduce((n, { l }) => n + (LINE_REGIMEN[l.id]?.times.length ?? 0), 0),
        "dose",
      )} planned`;
    const xs = daySlots(day);
    const done = xs.filter((x) => x.d!.state !== "todo");
    return `${xs.filter((x) => x.d!.state === "given").length} of ${done.length} given`;
  };
  const today = daySlots("t");
  const count = (st: string) => today.filter((x) => x.d!.state === st).length;
  const medCell = (l: ChartLine, st: LS, span: number) => (
    <th
      scope="rowgroup"
      rowSpan={span}
      className={cx(
        MAR_TD,
        "bg-tk-surface border-tk-line min-w-44 border-r text-left align-top font-normal @3xl:sticky @3xl:left-0 @3xl:z-[1]",
      )}
    >
      <span className="flex flex-col items-start gap-1.5 py-0.5">
        <MedName id={l.med}>{st.controlled ? <Label>Controlled</Label> : null}</MedName>
        <RxPill l={l} />
        <span className="text-cap text-tk-ink-3">
          Started {l.started} · {l.by}
        </span>
        {st.allergy ? <Flag tone="critical">Allergy recorded: ask the prescriber</Flag> : null}
      </span>
    </th>
  );
  const section = (t: string, n: number) => (
    <tr>
      <th
        scope="colgroup"
        colSpan={5}
        className="text-cap text-tk-ink-2 bg-tk-sunk border-tk-line border-b px-3 py-1.5 text-left font-medium"
      >
        {t} <span className={cx("text-tk-ink-3 pl-1", NUM)}>{n}</span>
      </th>
    </tr>
  );
  return (
    <div className="flex flex-col">
      <div className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3">
        <span className="flex min-w-0 flex-1 basis-60 flex-col">
          <span className="text-ui text-tk-ink font-semibold">Inpatient medicine chart</span>
          <span className="text-cap text-tk-ink-3">
            {p.name} · <Code>{p.no}</Code> · {p.bed}, {placeName(p.ward)} · admitted {p.admitted}
          </span>
        </span>
        {p.allergy ? (
          <StatusTag tone="caution">Allergy recorded: {p.allergy.what}</StatusTag>
        ) : (
          <Label>No allergy recorded</Label>
        )}
        <Button
          size="s"
          tone="ghost"
          icon={<PrinterIcon {...ICON} className="size-3.5" />}
          onClick={() => say(`Medicine chart for ${p.name} sent to the printer (preview).`)}
        >
          Print
        </Button>
      </div>
      <div
        role="group"
        aria-label="Today so far"
        className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b px-4 py-2"
      >
        <span className="text-cap text-tk-ink-3">Today so far</span>
        {count("given") ? <Flag tone="ok">{`${count("given")} given`}</Flag> : null}
        {count("due") ? <Flag tone="caution">{`${count("due")} due, not recorded`}</Flag> : null}
        {today.filter((x) => doseTone(x) === "caution" && x.d!.state === "not").length ? (
          <Flag tone="caution">{`${today.filter((x) => doseTone(x) === "caution" && x.d!.state === "not").length} not given`}</Flag>
        ) : null}
        {today.filter((x) => doseTone(x) === "critical").length ? (
          <Flag tone="critical">{`${today.filter((x) => doseTone(x) === "critical").length} not given: no stock`}</Flag>
        ) : null}
        <span
          className={cx("text-cap text-tk-ink-2", NUM)}
        >{`${count("todo")} still to come`}</span>
      </div>
      <div className="overflow-x-auto overscroll-x-contain">
        <table className="text-ui w-full min-w-[44rem] border-collapse @3xl:min-w-[52rem]">
          <caption className="sr-only">{`Medicine chart for ${p.name}, ${MAR_DAYS[0]!.day} to ${MAR_DAYS[2]!.day}`}</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className={cx(
                  MAR_TH,
                  "bg-tk-surface border-tk-line border-r @3xl:sticky @3xl:left-0 @3xl:z-[1]",
                )}
              >
                Medicine
              </th>
              <th scope="col" className={cx(MAR_TH, "w-16")}>
                Time
              </th>
              {MAR_DAYS.map((d) => (
                <th
                  key={d.key}
                  scope="col"
                  className={cx(MAR_TH, "w-[9.5rem]", d.key === "t" && "bg-tk-sunk")}
                >
                  <span
                    className={cx(
                      "block",
                      d.key === "t" ? "text-tk-ink font-semibold" : "text-tk-ink-2",
                    )}
                  >
                    {d.day}
                  </span>
                  <span className={cx("block font-normal", NUM)}>{d.sub}</span>
                  <span className={cx("text-tk-ink-2 block font-normal", NUM)}>{total(d.key)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {regular.length ? section("Regular medicines", regular.length) : null}
            {regular.map(({ l, st }) => {
              const times = LINE_REGIMEN[l.id]?.times ?? [];
              const days = { y: slotsOf(l, "y"), t: slotsOf(l, "t") };
              const dueAt = days.t.findIndex((x) => x.d?.state === "due");
              const openAt = dueAt >= 0 ? dueAt : days.t.findIndex((x) => x.d?.state === "todo");
              return times.map((time, i) => (
                <tr key={`${l.id}-${time}`}>
                  {i === 0 ? medCell(l, st, times.length) : null}
                  <td className={cx(MAR_TD, "text-tk-ink font-medium", NUM)}>
                    <span className="flex flex-col items-start gap-0.5">
                      {time}
                      {i === openAt ? <Label>Next</Label> : null}
                    </span>
                  </td>
                  {MAR_DAYS.map((d) => (
                    <td key={d.key} className={cx(MAR_TD, d.key === "t" && "bg-tk-sunk")}>
                      {d.key === "n" ? (
                        <Faint word="Planned" />
                      ) : (
                        <MarCell
                          x={days[d.key][i]!}
                          name={medName(l.med)}
                          open={d.key === "t" && i === openAt}
                          onRecord={() => onRecord(l.id)}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ));
            })}
            {prn.length ? section("When needed", prn.length) : null}
            {prn.map(({ l, st }) => (
              <tr key={l.id}>
                {medCell(l, st, 1)}
                <td className={cx(MAR_TD, "text-cap text-tk-ink-3 align-top")}>When needed</td>
                {MAR_DAYS.map((d) => {
                  const log = d.key === "n" ? [] : (l.prnLog ?? []).filter((x) => x.day === d.key);
                  return (
                    <td
                      key={d.key}
                      className={cx(MAR_TD, "align-top", d.key === "t" && "bg-tk-sunk")}
                    >
                      <span className="flex flex-col items-start gap-1.5">
                        {log.map((x, j) => (
                          <span key={j} className="flex flex-col">
                            <span
                              className={cx(
                                HEALTH_FILL.ok,
                                "rounded-mark text-cap inline-flex w-fit items-center gap-1 px-1.5 py-0.5 font-medium",
                              )}
                            >
                              <CheckIcon {...ICON} className="size-3.5 shrink-0" />
                              <span className="sr-only">Given by </span>
                              {surname(x.by)}
                            </span>
                            <span className="text-cap text-tk-ink-3 pt-0.5">{x.why}</span>
                          </span>
                        ))}
                        {d.key === "t" ? (
                          <button
                            type="button"
                            onClick={() => onRecord(l.id)}
                            aria-label={`Record a when-needed dose of ${medName(l.med)}`}
                            className={cx(
                              "rounded-ctl text-cap border-tk-line text-tk-ink-2 hover:bg-tk-hover inline-flex min-h-7 items-center border border-dashed px-2 font-medium",
                              FOCUS,
                            )}
                          >
                            Record
                          </button>
                        ) : !log.length ? (
                          <Faint word={d.key === "n" ? "Planned" : "Not needed"} />
                        ) : null}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="text-cap text-tk-ink-3 m-0 flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
        {[
          {
            k: "given",
            mark: <CheckIcon {...ICON} className="size-3" />,
            c: HEALTH_FILL.ok,
            t: "Given, with who gave it",
          },
          {
            k: "due",
            mark: <Clock3Icon {...ICON} className="size-3" />,
            c: HEALTH_FILL.caution,
            t: "Due, not recorded",
          },
          ...codes.map((c) => ({
            k: c,
            mark: NOT_CODE[c][0],
            c: HEALTH_FILL[isStock(c) ? "critical" : "caution"],
            t: `Not given: ${c.toLowerCase()}`,
          })),
          { k: "todo", mark: null, c: "border-tk-line border border-dashed", t: "To come" },
        ].map((x) => (
          <div key={x.k} className="flex items-center gap-1.5">
            <dt
              className={cx(
                "rounded-mark flex size-5 items-center justify-center font-semibold",
                x.c,
              )}
            >
              {x.mark}
              <span className="sr-only">
                {x.k === "given"
                  ? "Tick"
                  : x.k === "due"
                    ? "Clock"
                    : x.k === "todo"
                      ? "Dashed box"
                      : ""}
              </span>
            </dt>
            <dd className="m-0">{x.t}</dd>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <dt className="text-tk-ink-2">Given by</dt>
          <dd className="m-0">{givers.join(", ")}</dd>
        </div>
      </dl>
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-4 py-2">
        Regimens and ward times assumed signed for the prototype, not CSO-signed. The ward records
        each dose.
      </p>
    </div>
  );
}

/* ─── A week or a month: the whole admission, with every change ────────────────────────────────────── */

type Range = "3d" | "week" | "month";
/** Day 1 is Fri 6 Nov; day 36 is today, Fri 11 Dec. */
const TODAY_N = 36;
const WEEKDAYS = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
const dayNo = (date: string) => {
  const m = /(\d+) (Nov|Dec)/.exec(date);
  return m ? (m[2] === "Nov" ? Number(m[1]) - 5 : Number(m[1]) + 25) : TODAY_N;
};
const dayDate = (n: number) => (n <= 25 ? `${n + 5} Nov` : `${n - 25} Dec`);
const dayName = (n: number) => `${WEEKDAYS[(n - 1) % 7]} ${dayDate(n)}`;
/** The days a range shows, ending on `end` (today unless paged back). */
const rangeDays = (r: Range, end = TODAY_N) => {
  const len = Math.min(r === "week" ? 7 : 30, end);
  return Array.from({ length: len }, (_, i) => end - len + 1 + i);
};
/** The last day to show so that `day` sits well inside the range. */
const endFor = (r: Range, day: number) =>
  Math.min(TODAY_N, Math.max(r === "week" ? 7 : 30, day + (r === "week" ? 3 : 15)));

/** A patient's orders as treatment chains: the long-stay record where there is one, else one order per line. */
function chainsFor(pt: string, w: WardptsState): LongOrder[][] {
  const long = LONG_STAY[pt];
  if (long) return long.chains;
  return w.lines
    .filter((l) => l.pt === pt)
    .map((l) => [
      {
        key: l.id,
        med: l.med,
        r: LINE_REGIMEN[l.id]!,
        from: dayNo(l.started),
        by: l.by,
        line: l.id,
        prn: l.prn,
      },
    ]);
}
const runs = (o: LongOrder, d: number) => d >= o.from && d <= (o.to ?? TODAY_N);

/** The doses an order had on one day, laid on its times; the last two days come from the chart itself. */
function orderSlots(o: LongOrder, d: number, w: WardptsState): Slot[] {
  if (!runs(o, d) || o.prn) return [];
  const l = o.line ? w.lines.find((x) => x.id === o.line) : undefined;
  if (l && d >= TODAY_N - 1) return slotsOf(l, d === TODAY_N ? "t" : "y");
  const miss = o.misses?.[d];
  return o.r.times.map((time, i) => ({
    time,
    d:
      miss && i === o.r.times.length - 1
        ? { day: "y" as const, state: "not" as const, why: miss, by: "the ward" }
        : { day: "y" as const, state: "given" as const, by: "the ward" },
  }));
}
const prnCount = (o: LongOrder, d: number, w: WardptsState) => {
  if (!runs(o, d)) return 0;
  const l = o.line ? w.lines.find((x) => x.id === o.line) : undefined;
  if (l && d >= TODAY_N - 1)
    return (l.prnLog ?? []).filter((x) => x.day === (d === TODAY_N ? "t" : "y")).length;
  return o.prnDays?.[d] ?? 0;
};
/** The day's worst state: red over amber over green; a day still to come has none. */
const dayTone = (xs: Slot[]): Health | null => {
  const ts = xs.map(doseTone);
  return ts.includes("critical")
    ? "critical"
    : ts.includes("caution")
      ? "caution"
      : ts.includes("ok")
        ? "ok"
        : null;
};
const ORDER_END: Record<NonNullable<LongOrder["end"]>, string> = {
  Switched: "Switched",
  "Dose changed": "Dose changed",
  Stopped: "Stopped",
  "Course complete": "Course complete",
};

/** Every change in the admission, in date order: started, switched, dose changed, stopped, course complete. */
interface Change {
  day: number;
  key: string;
  word: string;
  what: string;
  before?: LongOrder;
  after?: LongOrder;
}
/** The orders one change touched. */
const changeKeys = (c: Change) => [c.before?.key, c.after?.key].filter(Boolean) as string[];

function changesOf(chains: LongOrder[][], admitted: number) {
  const out: Change[] = [];
  for (const ch of chains)
    ch.forEach((o, i) => {
      const next = ch[i + 1];
      if (i === 0 && o.from > admitted)
        out.push({
          day: o.from,
          key: `${o.key}s`,
          word: "Started",
          what: `${medName(o.med)} ${o.r.dose} ${o.r.often}`,
          after: o,
        });
      if (o.end && next)
        out.push({
          day: next.from,
          key: `${o.key}e`,
          word: o.end,
          what:
            o.med === next.med
              ? `${medName(o.med)} ${o.r.dose} ${o.r.often} → ${next.r.dose} ${next.r.often}`
              : `${medName(o.med)} ${o.r.route} → ${medName(next.med)} ${next.r.route}`,
          before: o,
          after: next,
        });
      else if (o.end && o.to)
        out.push({ day: o.to, key: `${o.key}e`, word: o.end, what: medName(o.med), before: o });
    });
  return out.sort((a, b) => a.day - b.day);
}

/** The changes as a strip of chips; a chip opens what changed and narrows the chart to those orders. */
function ChangesStrip({
  chains,
  admitted,
  range,
  end,
  value,
  onChange,
  onJump,
}: {
  chains: LongOrder[][];
  admitted: number;
  range: Range;
  end: number;
  value: string | null;
  onChange: (key: string | null) => void;
  onJump: (day: number) => void;
}) {
  const ch = changesOf(chains, admitted);
  if (!ch.length) return null;
  const on = ch.find((c) => c.key === value);
  const days = rangeDays(range, end);
  const side = (o: LongOrder | undefined, word: string) =>
    o ? (
      <span className="flex min-w-0 flex-col items-start gap-1">
        <span className="text-cap text-tk-ink-3">{word}</span>
        <span className="text-ui text-tk-ink font-medium">{medName(o.med)}</span>
        <OrderPill o={o} tint />
        <span className={cx("text-cap text-tk-ink-3", NUM)}>{`${spanWord(o)} · ${o.by}`}</span>
      </span>
    ) : null;
  return (
    <div className="border-tk-line flex flex-col gap-2 border-b px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span className="text-cap text-tk-ink-3 pr-1">
          Changes · day {TODAY_N - admitted + 1} of the stay
        </span>
        <ol aria-label="Treatment changes" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {ch.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                aria-pressed={c.key === value}
                onClick={() => {
                  const next = c.key === value ? null : c.key;
                  onChange(next);
                  if (next && !days.includes(c.day)) onJump(c.day);
                }}
                className={cx(
                  "rounded-ctl text-cap ease-tk inline-flex items-center gap-1.5 border px-2 py-1 transition-colors duration-150 motion-reduce:transition-none",
                  "focus-visible:outline-tk-accent focus-visible:outline-2 focus-visible:outline-offset-2",
                  c.key === value ? "border-tk-ink bg-tk-sunk" : "border-tk-line hover:bg-tk-hover",
                )}
              >
                <span className={cx("text-tk-ink-3 whitespace-nowrap", NUM)}>{dayDate(c.day)}</span>
                <Tag>{c.word}</Tag>
                <span className="text-tk-ink text-left">{c.what}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {on ? (
        <section
          key={on.key}
          aria-label={`${on.word} on ${dayDate(on.day)}`}
          className="border-tk-line rounded-ctl bg-tk-surface animate-tk-swap flex flex-col gap-3 border p-3 motion-reduce:animate-none"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{on.word}</Tag>
            <span className={cx("text-ui text-tk-ink font-semibold", NUM)}>
              {`${dayName(on.day)} · day ${on.day - admitted + 1} of the stay`}
            </span>
            <span className="ml-auto flex gap-1.5">
              {!days.includes(on.day) ? (
                <Button size="s" tone="ghost" onClick={() => onJump(on.day)}>
                  Go to {dayDate(on.day)}
                </Button>
              ) : null}
              <Button size="s" tone="ghost" onClick={() => onChange(null)}>
                Show all orders
              </Button>
            </span>
          </div>
          <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
            {side(on.before, on.after ? "Before" : "Order")}
            {on.before && on.after ? (
              <ChevronRightIcon aria-hidden className="text-tk-ink-3 mt-8 size-4 shrink-0" />
            ) : null}
            {side(on.after, on.before ? "After" : "Order")}
          </div>
          {on.before?.why ? (
            <p className="text-ui text-tk-ink-2 m-0">
              <span className="text-tk-ink-3">Reason: </span>
              {on.before.why}
            </p>
          ) : null}
          <p className="text-cap text-tk-ink-3 m-0">
            The chart below shows only these orders, with the day of the change marked.
          </p>
        </section>
      ) : null}
    </div>
  );
}

/** One day of one order, small: a square for a month, a mark per dose time for a week. */
function RangeCell({ o, d, range, w }: { o: LongOrder; d: number; range: Range; w: WardptsState }) {
  if (!runs(o, d)) return <span className="sr-only">Not on the chart</span>;
  if (o.prn) {
    const n = prnCount(o, d, w);
    return n ? (
      <span
        title={`${dayName(d)} · given ${plural(n, "time")}`}
        className={cx(
          HEALTH_FILL.ok,
          "rounded-mark text-cap flex h-4 min-w-4 items-center justify-center px-0.5 font-semibold",
          NUM,
        )}
      >
        {n}
        <span className="sr-only">{` given on ${dayName(d)}`}</span>
      </span>
    ) : (
      <span className="text-tk-ink-4 text-cap">
        <span aria-hidden>·</span>
        <span className="sr-only">Not needed</span>
      </span>
    );
  }
  const xs = orderSlots(o, d, w);
  const mark = (tone: Health | null, x?: Slot, key?: string) => (
    <span
      key={key}
      title={x ? `${dayName(d)} ${x.time} · ${slotWord(x)}` : undefined}
      className={cx(
        "rounded-mark flex size-4 shrink-0 items-center justify-center",
        tone ? HEALTH_FILL[tone] : "border-tk-line border border-dashed",
      )}
    >
      {x?.d?.state === "given" || (!x && tone === "ok") ? (
        <CheckIcon aria-hidden className="size-3" />
      ) : x?.d?.state === "due" ? (
        <Clock3Icon aria-hidden className="size-3" />
      ) : x?.d?.state === "not" ? (
        <span aria-hidden className="text-cap leading-none font-semibold">
          {NOT_CODE[x.d.why!][0]}
        </span>
      ) : !x && tone ? (
        <span aria-hidden className="text-cap leading-none font-semibold">
          !
        </span>
      ) : null}
    </span>
  );
  if (range === "week")
    return (
      <span className="flex gap-0.5">
        {xs.map((x) => mark(doseTone(x), x, x.time))}
        <span className="sr-only">{`${dayName(d)}: ${xs.map((x) => `${x.time} ${slotWord(x)}`).join("; ")}.`}</span>
      </span>
    );
  const tone = dayTone(xs);
  const given = xs.filter((x) => x.d?.state === "given").length;
  return (
    <span title={`${dayName(d)} · ${given} of ${xs.length} given`}>
      {mark(tone)}
      <span className="sr-only">{`${dayName(d)}: ${given} of ${xs.length} given.`}</span>
    </span>
  );
}

/** An order's dates and how it ended, in a few words. */
const spanWord = (o: LongOrder) =>
  o.to
    ? `${dayDate(o.from)} – ${dayDate(o.to)} · ${o.end ? ORDER_END[o.end] : "Ended"}${o.why ? `: ${o.why}` : ""}`
    : `Since ${dayDate(o.from)} · day ${TODAY_N - o.from + 1}`;

/** An order's regimen as the one-line pill. */
function OrderPill({ o, tint }: { o: LongOrder; tint?: boolean }) {
  return (
    <p
      className={cx(
        "text-ui text-tk-ink-2 border-tk-line m-0 flex w-fit shrink-0 flex-nowrap items-baseline gap-x-1.5 rounded-full border px-3 py-1 whitespace-nowrap",
        tint ? "bg-tk-sunk" : "bg-tk-surface",
      )}
    >
      <span className="sr-only">Directions: </span>
      <b className="text-tk-ink font-semibold">{o.r.route}</b>
      <span className="text-cap text-tk-ink-3">{o.r.strength}</span>
      <b className={cx("text-tk-ink font-semibold", NUM)}>{o.r.dose}</b>
      <b className="text-tk-ink font-semibold">{o.r.often}</b>
      <span aria-label="for">×</span>
      <b className={cx("text-tk-ink font-semibold", NUM)}>{o.r.long}</b>
    </p>
  );
}

/** The chart over a week or a month: a row per order, chained under the order it replaced, a column per day. */
function RangeChart({
  p,
  chains,
  range,
  end,
  stopped,
  focus,
}: {
  p: InPt;
  chains: LongOrder[][];
  range: Range;
  end: number;
  stopped: boolean;
  focus?: Change;
}) {
  const { w } = useWp();
  const days = rangeDays(range, end);
  const keys = focus ? changeKeys(focus) : null;
  const rows = chains
    .map((ch) =>
      ch.filter((o) =>
        keys ? keys.includes(o.key) : days.some((d) => runs(o, d)) && (stopped || !o.to),
      ),
    )
    .filter((ch) => ch.length);
  /** The months the range crosses, as header bands. */
  const bands = [
    { name: "November", n: days.filter((d) => d <= 25).length },
    { name: "December", n: days.filter((d) => d > 25).length },
  ].filter((b) => b.n);
  /** Weeks start on a Monday; a thin rule marks each one in a month. */
  const weekRule = (d: number) => range === "month" && d !== days[0] && (d - 1) % 7 === 3;
  return (
    <div className="overflow-x-auto overscroll-x-contain">
      <table className="text-ui w-full border-collapse">
        <caption className="sr-only">{`${p.name}: medicine chart, ${dayName(days[0]!)} to ${dayName(days.at(-1)!)}`}</caption>
        <thead>
          <tr>
            <th
              scope="col"
              rowSpan={2}
              className={cx(
                MAR_TH,
                "bg-tk-surface border-tk-line min-w-72 border-r align-bottom @3xl:sticky @3xl:left-0 @3xl:z-[1]",
              )}
            >
              Medicine
            </th>
            {bands.map((b, i) => (
              <th
                key={b.name}
                scope="colgroup"
                colSpan={b.n}
                className={cx(
                  "text-cap text-tk-ink-2 border-tk-line px-2 pt-2 pb-1 text-left font-medium",
                  i > 0 && "border-l",
                )}
              >
                {b.name}
              </th>
            ))}
          </tr>
          <tr>
            {days.map((d) => (
              <th
                key={d}
                scope="col"
                aria-label={d === TODAY_N ? `${dayName(d)}, today` : dayName(d)}
                className={cx(
                  "text-cap border-tk-line border-b px-0.5 pt-0.5 pb-1.5 text-center font-normal",
                  range === "week" ? "min-w-16" : "min-w-7",
                  d === TODAY_N ? "bg-tk-sunk" : "",
                  d === 26 && "border-l",
                  weekRule(d) && "border-l",
                  d === focus?.day && "shadow-[inset_0_-2px_0_var(--color-tk-ink)]",
                  NUM,
                )}
              >
                <span aria-hidden className="flex flex-col items-center gap-0.5">
                  <span className="text-tk-ink-3">
                    {range === "week" ? WEEKDAYS[(d - 1) % 7] : WEEKDAYS[(d - 1) % 7]!.slice(0, 2)}
                  </span>
                  <span
                    className={cx(
                      "flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold",
                      d === TODAY_N ? "bg-tk-ink text-tk-surface" : "text-tk-ink",
                    )}
                  >
                    {d <= 25 ? d + 5 : d - 25}
                  </span>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((ch) =>
            ch.map((o, i) => {
              const prev =
                i > 0
                  ? ch[i - 1]
                  : chains.find((c) => c.includes(o))![
                      chains.find((c) => c.includes(o))!.indexOf(o) - 1
                    ];
              return (
                <tr key={o.key}>
                  <th
                    scope="row"
                    className={cx(
                      MAR_TD,
                      "bg-tk-surface border-tk-line min-w-72 border-r text-left align-top font-normal @3xl:sticky @3xl:left-0 @3xl:z-[1]",
                    )}
                  >
                    <span className={cx("flex flex-col items-start gap-1", i > 0 && "pl-4")}>
                      {prev && prev.end ? (
                        <span className="text-cap text-tk-ink-3">
                          <span aria-hidden>↳ </span>
                          {`${ORDER_END[prev.end]} ${dayDate(o.from)}${prev.why ? `: ${prev.why}` : ""}`}
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1.5">
                        <span className={cx("font-medium", o.to ? "text-tk-ink-3" : "text-tk-ink")}>
                          {medName(o.med)}
                        </span>
                        {o.to ? <Tag>{o.end ? ORDER_END[o.end] : "Ended"}</Tag> : null}
                      </span>
                      <OrderPill o={o} tint />
                      <span className="text-cap text-tk-ink-3">{`${spanWord(o)} · ${o.by}`}</span>
                    </span>
                  </th>
                  {days.map((d) => (
                    <td
                      key={d}
                      className={cx(
                        "border-tk-line border-b px-0.5 py-2 align-middle",
                        (d === TODAY_N || d === focus?.day) && "bg-tk-sunk",
                        (d === 26 || weekRule(d)) && "border-l",
                        d === o.from && prev ? "shadow-[inset_2px_0_0_var(--color-tk-ink-2)]" : "",
                      )}
                    >
                      <span className="flex justify-center">
                        <RangeCell o={o} d={d} range={range} w={w} />
                      </span>
                    </td>
                  ))}
                </tr>
              );
            }),
          )}
          {!rows.length ? (
            <tr>
              <td colSpan={days.length + 1} className="text-ui text-tk-ink-3 px-4 py-6 text-center">
                Nothing on the chart in this range.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

/** Given and charted doses of one order across a range. */
function rangeGiven(o: LongOrder, days: number[], w: WardptsState) {
  if (o.prn) return { given: days.reduce((n, d) => n + prnCount(o, d, w), 0), of: 0 };
  const xs = days.flatMap((d) => orderSlots(o, d, w)).filter((x) => x.d?.state !== "todo");
  return { given: xs.filter((x) => x.d?.state === "given").length, of: xs.length };
}

/** The table over a week or a month: each order with its dates, a strip of its days, and its count. */
function RangeTable({
  chains,
  range,
  end,
  stopped,
  focus,
  onTrack,
  onRecord,
}: {
  chains: LongOrder[][];
  range: Range;
  end: number;
  stopped: boolean;
  focus?: Change;
  onTrack: (id: string) => void;
  onRecord: (id: string) => void;
}) {
  const { s, w } = useWp();
  const days = rangeDays(range, end);
  const span = `${dayDate(days[0]!)} – ${dayDate(days.at(-1)!)}`;
  const keys = focus ? changeKeys(focus) : null;
  const rows = chains
    .flatMap((ch) => ch.map((o, i) => ({ o, prev: ch[i - 1] })))
    .filter(({ o }) =>
      keys ? keys.includes(o.key) : days.some((d) => runs(o, d)) && (stopped || !o.to),
    );
  return (
    <Grid
      label={`Medicine chart, ${span}`}
      rows={rows}
      rowKey={(x) => x.o.key}
      empty="Nothing on the chart in this range."
      cols={[
        {
          key: "med",
          head: "Medicine",
          sort: (a, b) => medName(a.o.med).localeCompare(medName(b.o.med)),
          cell: ({ o, prev }) => (
            <span className="flex min-w-64 flex-col items-start gap-1.5">
              <span className="flex items-center gap-1.5">
                <span className={cx("font-medium", o.to ? "text-tk-ink-3" : "text-tk-ink")}>
                  {medName(o.med)}
                </span>
                {o.prn ? <Label hue="sky">When needed</Label> : null}
                {o.to ? <Tag>{o.end ? ORDER_END[o.end] : "Ended"}</Tag> : null}
              </span>
              <OrderPill o={o} />
              <span className="text-cap text-tk-ink-3">{spanWord(o)}</span>
              {prev?.end ? (
                <span className="text-cap text-tk-ink-2">
                  <span aria-hidden>↳ </span>
                  {`${ORDER_END[prev.end]} from ${medName(prev.med)} ${prev.r.dose} ${prev.r.often}`}
                </span>
              ) : null}
            </span>
          ),
        },
        {
          key: "days",
          head: span,
          cell: ({ o }) => (
            <span className={cx("flex", range === "week" ? "gap-2" : "gap-0.5")}>
              {days.map((d) => (
                <span
                  key={d}
                  className={cx(
                    "flex min-w-4 justify-center",
                    d === TODAY_N && "bg-tk-sunk rounded-mark",
                  )}
                >
                  <RangeCell o={o} d={d} range={range} w={w} />
                </span>
              ))}
            </span>
          ),
        },
        {
          key: "given",
          head: "Given",
          right: true,
          cell: ({ o }) => {
            const g = rangeGiven(o, days, w);
            return o.prn ? (
              plural(g.given, "time")
            ) : (
              <span className="text-tk-ink">
                {g.given} <span className="text-tk-ink-3">of {g.of}</span>
              </span>
            );
          },
        },
        {
          key: "act",
          head: "",
          cell: ({ o }) => {
            const l = o.line ? w.lines.find((x) => x.id === o.line) : undefined;
            if (!l || o.to) return <span className="text-cap text-tk-ink-3">Off the chart</span>;
            const st = stats(l, s, w);
            return (
              <span className="flex items-center gap-1.5">
                <Button
                  size="s"
                  tone="ghost"
                  className="whitespace-nowrap"
                  onClick={() => onTrack(l.id)}
                >
                  Track
                </Button>
                <Button size="s" className="whitespace-nowrap" onClick={() => onRecord(l.id)}>
                  Record a dose
                </Button>
                {!st.covered ? (
                  <Flag tone={st.need === "out" ? "critical" : "caution"}>Short</Flag>
                ) : null}
              </span>
            );
          },
        },
      ]}
    />
  );
}

type ChartView = "table" | "chart";
type ChartFilter = "all" | "regular" | "prn" | "attention";
const needsAttention = ({ l, st }: { l: ChartLine; st: LS }) =>
  !!st.need || st.allergy || st.noStock > 0 || st.dueNow > 0 || (!!l.prn && !st.covered);
const dayWord = (l: ChartLine, day: "y" | "t") =>
  l.prn
    ? `${(l.prnLog ?? []).filter((x) => x.day === day).length} given`
    : slotsOf(l, day)
        .map((x) => `${x.time} ${slotWord(x)}`)
        .join("; ");

function InpatientRecord({
  id,
  onTrack,
  onRecord,
}: {
  id: string;
  onTrack: (id: string) => void;
  onRecord: (id: string) => void;
}) {
  const { s, w, change, me, go } = useWp();
  const p = w.inpts.find((x) => x.id === id)!;
  const ps = ptStats(id, s, w);
  const [view, setView] = useState<ChartView>("table");
  const [filter, setFilter] = useState<ChartFilter>("all");
  const [range, setRange] = useState<Range>("3d");
  const [stopped, setStopped] = useState<"current" | "all">("all");
  const [pick, setPick] = useState<string | null>(null);
  const [end, setEnd] = useState(TODAY_N);
  const shownDays = rangeDays(range, end);
  const stepBy = range === "week" ? 7 : 30;
  const pickRange = (r: Range) => {
    setRange(r);
    setEnd((e) => (r === "3d" ? TODAY_N : Math.max(r === "week" ? 7 : 30, e)));
  };
  const chains = chainsFor(id, w);
  const admitted = LONG_STAY[id]?.admitted ?? dayNo(p.admitted);
  const ended = chains.flat().filter((o) => o.to).length;
  const first = Math.min(admitted, TODAY_N - 29);
  const focused = pick ? changesOf(chains, admitted).find((c) => c.key === pick) : undefined;
  const shown = ps.rows.filter((x) =>
    filter === "regular"
      ? !x.l.prn
      : filter === "prn"
        ? !!x.l.prn
        : filter === "attention"
          ? needsAttention(x)
          : true,
  );
  const flags: {
    key: string;
    tone: "critical" | "caution" | null;
    med: string;
    t: string;
    act?: ReactNode;
  }[] = [];
  for (const { l, st } of ps.rows) {
    const nm = medName(l.med);
    const pick = (
      <Button size="s" tone="primary" onClick={() => onTrack(l.id)}>
        Pick for this patient
      </Button>
    );
    if (st.allergy)
      flags.push({
        key: `${l.id}a`,
        tone: "critical",
        med: nm,
        t: `On the chart with an allergy recorded: ${p.allergy!.what}. Ask the prescriber.`,
      });
    if (st.noStock)
      flags.push({
        key: `${l.id}s`,
        tone: "critical",
        med: nm,
        t: `${plural(st.noStock, "dose")} not given for lack of stock`,
        act: st.need === "pick" ? pick : undefined,
      });
    if (st.need === "out")
      flags.push({
        key: `${l.id}o`,
        tone: "critical",
        med: nm,
        t: "Out in the main store too: talk to the prescriber about another medicine",
      });
    if (st.need === "pick" && !st.noStock)
      flags.push({
        key: `${l.id}p`,
        tone: "caution",
        med: nm,
        t: `${st.left} on the ward for this patient; the next 24 h need ${units(l.need[1])}`,
        act: pick,
      });
    if (l.prn && !st.covered)
      flags.push({
        key: `${l.id}w`,
        tone: "caution",
        med: nm,
        t: `${st.have} in ${placeName(p.ward)}'s stock; the next 24 h may need ${units(l.need[1])}`,
        act: (
          <Button size="s" onClick={() => go("store")}>
            Issue in Main store
          </Button>
        ),
      });
    if (st.dueNow)
      flags.push({
        key: `${l.id}d`,
        tone: null,
        med: nm,
        t: `${plural(st.dueNow, "dose")} due with nothing recorded yet`,
      });
    if (st.onWay)
      flags.push({
        key: `${l.id}c`,
        tone: null,
        med: nm,
        t: `${units(st.onWay)} picked and on the way; the ward has not confirmed`,
        act: (
          <Button size="s" onClick={() => onTrack(l.id)}>
            Track
          </Button>
        ),
      });
  }
  return (
    <>
      <PatientSummary
        p={p}
        ps={ps}
        stay={TODAY_N - admitted + 1}
        meds={ps.rows.length}
        attention={ps.rows.filter(needsAttention).length}
        onAttention={() => {
          setRange("3d");
          setFilter("attention");
          document.getElementById("medicine-chart")?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "auto"
              : "smooth",
            block: "start",
          });
        }}
      />
      {flags.length ? <ActBoard flags={flags} /> : null}
      <div id="medicine-chart" className="scroll-mt-4" />
      <Panel
        title="Medicine chart"
        count={ps.rows.length}
        actions={
          <Segments
            label="Chart view"
            value={view}
            onChange={setView}
            options={[
              { value: "table", label: "Table" },
              { value: "chart", label: "Rx chart" },
            ]}
          />
        }
      >
        <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5">
          <Segments
            label="Days shown"
            value={range}
            onChange={pickRange}
            options={[
              { value: "3d", label: "3 days" },
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
          />
          {range !== "3d" ? (
            <span
              role="group"
              aria-label={range === "week" ? "Which week" : "Which 30 days"}
              className="flex items-center gap-1"
            >
              <IconButton
                size="s"
                tone="secondary"
                label={range === "week" ? "Week before" : "30 days before"}
                disabledReason={
                  shownDays[0]! <= first ? "This is the start of the stay" : undefined
                }
                onClick={() => setEnd((e) => Math.max(range === "week" ? 7 : 30, e - stepBy))}
              >
                <ChevronLeftIcon className="size-3.5" aria-hidden />
              </IconButton>
              <span
                aria-live="polite"
                className={cx(
                  "text-ui text-tk-ink min-w-32 text-center font-medium whitespace-nowrap",
                  NUM,
                )}
              >
                {`${dayDate(shownDays[0]!)} – ${dayDate(shownDays.at(-1)!)}`}
              </span>
              <IconButton
                size="s"
                tone="secondary"
                label={range === "week" ? "Week after" : "30 days after"}
                disabledReason={end >= TODAY_N ? "This is today" : undefined}
                onClick={() => setEnd((e) => Math.min(TODAY_N, e + stepBy))}
              >
                <ChevronRightIcon className="size-3.5" aria-hidden />
              </IconButton>
              {end < TODAY_N ? (
                <Button size="s" tone="ghost" onClick={() => setEnd(TODAY_N)}>
                  Today
                </Button>
              ) : null}
            </span>
          ) : null}
          {range !== "3d" ? (
            <Filters
              label="Show"
              value={stopped}
              onChange={setStopped}
              options={[
                { value: "all", label: "All orders", n: chains.flat().length },
                {
                  value: "current",
                  label: "Current",
                  n: chains.flat().filter((o) => !o.to).length,
                },
              ]}
            />
          ) : (
            <Filters
              label="Show"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All", n: ps.rows.length },
                { value: "regular", label: "Regular", n: ps.rows.filter((x) => !x.l.prn).length },
                { value: "prn", label: "When needed", n: ps.rows.filter((x) => x.l.prn).length },
                {
                  value: "attention",
                  label: "Needs attention",
                  n: ps.rows.filter(needsAttention).length,
                },
              ]}
            />
          )}
          <span className="ml-auto">
            <Csv
              name={`medicine-chart-${p.no}`}
              head={[
                "Medicine",
                "Kind",
                "Route",
                "Strength",
                "Dose",
                "How often",
                "Times",
                "How long",
                "Started",
                "Prescriber",
                "Yesterday",
                "Today",
                "Given",
                "On the ward",
                "Needs, next 24 h",
              ]}
              rows={shown.map(({ l, st }) => {
                const r = LINE_REGIMEN[l.id];
                return [
                  medName(l.med),
                  l.prn ? "When needed" : "Regular",
                  r?.route ?? "",
                  r?.strength ?? "",
                  r?.dose ?? "",
                  r?.often ?? "",
                  r?.times.join(" ") ?? "",
                  r?.long ?? "",
                  l.started,
                  l.by,
                  dayWord(l, "y"),
                  dayWord(l, "t"),
                  st.given,
                  st.have,
                  l.need[1],
                ];
              })}
            />
          </span>
        </div>
        {range !== "3d" ? (
          <div key={`${range}-${view}`} className="animate-tk-swap motion-reduce:animate-none">
            <ChangesStrip
              chains={chains}
              admitted={admitted}
              range={range}
              end={end}
              value={pick}
              onChange={setPick}
              onJump={(d) => setEnd(endFor(range, d))}
            />
            {view === "chart" ? (
              <RangeChart
                p={p}
                chains={chains}
                range={range}
                end={end}
                stopped={stopped === "all"}
                focus={focused}
              />
            ) : (
              <RangeTable
                chains={chains}
                range={range}
                end={end}
                stopped={stopped === "all"}
                focus={focused}
                onTrack={onTrack}
                onRecord={onRecord}
              />
            )}
          </div>
        ) : view === "chart" ? (
          shown.length ? (
            <div key="chart" className="animate-tk-swap motion-reduce:animate-none">
              <RxChart p={p} rows={shown} onRecord={onRecord} />
            </div>
          ) : (
            <p className="text-ui text-tk-ink-3 m-0 px-4 py-6 text-center">Nothing matches.</p>
          )
        ) : (
          <div key="table" className="animate-tk-swap motion-reduce:animate-none">
            {ended ? (
              <p className="text-ui text-tk-ink-2 border-tk-line m-0 flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-4 py-2">
                <span>
                  {`Day ${TODAY_N - admitted + 1} of the stay · ${plural(ended, "earlier order")} stopped, switched or changed.`}
                </span>
                <Button size="s" tone="ghost" onClick={() => pickRange("month")}>
                  See the month
                </Button>
              </p>
            ) : null}
            <Grid
              label={`Medicine chart for ${p.name}`}
              rows={shown}
              rowKey={(x) => x.l.id}
              cols={[
                {
                  key: "med",
                  head: "Medicine",
                  sort: (a, b) => medName(a.l.med).localeCompare(medName(b.l.med)),
                  cell: ({ l, st }) => (
                    <span className="flex min-w-64 flex-col items-start gap-1.5">
                      <MedName id={l.med}>
                        {l.prn ? <Label hue="sky">When needed</Label> : <Label>Regular</Label>}
                        {st.allergy ? <Flag tone="critical">Allergy recorded</Flag> : null}
                      </MedName>
                      <RxPill l={l} />
                      <span className="text-cap text-tk-ink-3">
                        Started {l.started} · {l.by}
                      </span>
                      <Journey l={l} st={st} onTrack={() => onTrack(l.id)} />
                    </span>
                  ),
                },
                {
                  key: "y",
                  head: "Yesterday",
                  cell: ({ l }) => <DayCell l={l} day="y" />,
                },
                {
                  key: "t",
                  head: "Today",
                  cell: ({ l }) => <DayCell l={l} day="t" />,
                },
                {
                  key: "given",
                  head: "Given",
                  right: true,
                  sort: (a, b) => a.st.given - b.st.given,
                  cell: ({ l, st }) =>
                    l.prn ? (
                      plural(st.given, "time")
                    ) : (
                      <span className="text-tk-ink">
                        {st.given} <span className="text-tk-ink-3">of {st.charted}</span>
                      </span>
                    ),
                },
                {
                  key: "cover",
                  head: "Supply, next 24 h",
                  sort: (a, b) => Number(a.st.covered) - Number(b.st.covered),
                  cell: ({ l, st }) => (
                    <span className="flex flex-col items-start gap-1">
                      {st.covered ? (
                        <Flag tone="ok">Covered</Flag>
                      ) : st.need === "out" ? (
                        <Flag tone="critical">None in the store</Flag>
                      ) : (
                        <Flag tone="caution">Short</Flag>
                      )}
                      <span className={cx("text-cap text-tk-ink-3 whitespace-nowrap", NUM)}>
                        {l.prn ? "Ward stock" : "On the ward"} {st.have} · needs {l.need[1]}
                      </span>
                    </span>
                  ),
                },
                {
                  key: "act",
                  head: "",
                  cell: ({ l }) => {
                    const c = dayCounts(l, "t");
                    return (
                      <Button
                        size="s"
                        className="whitespace-nowrap"
                        disabledReason={
                          !l.prn && !c.due && !c.todo ? "Nothing more charted for today" : undefined
                        }
                        onClick={() => onRecord(l.id)}
                      >
                        Record a dose
                      </Button>
                    );
                  },
                },
              ]}
            />
          </div>
        )}
      </Panel>
      <NotesPanel
        title="Pharmacy review"
        quick={[
          "Checked against the chart",
          "Spoke to the prescriber",
          "Another medicine suggested",
          "Issued stock to the ward",
          "Lab result asked for",
          "Counselled the patient",
        ]}
        notes={w.ipNotes[id] ?? []}
        empty="No notes yet. Notes show on the ward's chart too."
        onAdd={(t) =>
          change((x) => {
            (x.ipNotes[id] ??= []).push({ t, at: TODAY, by: me });
          })
        }
      />
    </>
  );
}

/* ─── The top of a patient's chart: who, the stay, the doses and what to act on ──────────────────────── */

/** Who the patient is, the stay in facts, and one bar of their charted doses. */
function PatientSummary({
  p,
  ps,
  stay,
  meds,
  attention,
  onAttention,
}: {
  p: InPt;
  ps: ReturnType<typeof ptStats>;
  stay: number;
  meds: number;
  attention: number;
  onAttention: () => void;
}) {
  const wardWhy = ps.notGiven - ps.noStock;
  const parts: { key: string; n: number; word: string; bar: string }[] = [
    { key: "g", n: ps.given, word: "given", bar: FLAG_BAR.ok },
    { key: "s", n: ps.noStock, word: "not given, no stock", bar: FLAG_BAR.critical },
    { key: "w", n: wardWhy, word: "not given, ward's reason", bar: FLAG_BAR.caution },
    { key: "d", n: ps.dueNow, word: "due, not recorded", bar: cx(FLAG_BAR.caution, "opacity-40") },
  ];
  const total = Math.max(1, ps.given + ps.noStock + wardWhy + ps.dueNow);
  const pct = Math.round((ps.given / Math.max(1, ps.charted)) * 100);
  const facts: { icon: ReactNode; k: string; v: ReactNode }[] = [
    {
      icon: <BedIcon {...ICON} className="size-3.5" />,
      k: "Bed",
      v: `${p.bed}, ${placeName(p.ward)}`,
    },
    {
      icon: <CalendarIcon {...ICON} className="size-3.5" />,
      k: "Admitted",
      v: `${p.admitted} · day ${stay}`,
    },
    { icon: <UserIcon {...ICON} className="size-3.5" />, k: "Under", v: p.by },
    {
      icon: <StethoscopeIcon {...ICON} className="size-3.5" />,
      k: "Admitted for",
      v: <HiddenDx dx={p.dx} who={p.name} />,
    },
  ];
  return (
    <section
      aria-label={`${p.name}: summary`}
      className="border-tk-line rounded-ctl flex flex-col border"
    >
      <header className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-3">
        <Avatar name={p.name} />
        <span className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-title text-tk-ink m-0 font-semibold">{p.name}</h2>
          <span className="text-ui text-tk-ink-2">
            <Code>{p.no}</Code> · {p.sex} · {p.age} y
          </span>
        </span>
        {p.allergy ? (
          <StatusTag tone="caution">Allergy recorded: {p.allergy.what}</StatusTag>
        ) : (
          <Label>No allergy recorded</Label>
        )}
      </header>
      <div className="grid gap-x-6 gap-y-4 p-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2.5 @2xl:grid-cols-2">
          {facts.map((f) => (
            <div key={f.k} className="flex min-w-0 items-start gap-2">
              <span className="text-tk-ink-3 mt-0.5 flex shrink-0">{f.icon}</span>
              <span className="flex min-w-0 flex-col">
                <dt className="text-cap text-tk-ink-3">{f.k}</dt>
                <dd className="text-ui text-tk-ink m-0">{f.v}</dd>
              </span>
            </div>
          ))}
        </dl>
        <div className="border-tk-line flex min-w-0 flex-col gap-2.5 @4xl:border-l @4xl:pl-6">
          <h3 className="text-cap text-tk-ink-3 m-0 font-medium">
            Doses charted · yesterday and today
          </h3>
          <p className={cx("m-0 flex flex-wrap items-baseline gap-x-2", NUM)}>
            <span className="text-title text-tk-ink font-semibold">{ps.given}</span>
            <span className="text-ui text-tk-ink-3">{`of ${ps.charted} given · ${pct}% · ${plural(meds, "medicine")}`}</span>
          </p>
          <span aria-hidden className="flex h-2 w-full gap-0.5">
            {parts
              .filter((x) => x.n > 0)
              .map((x) => (
                <span
                  key={x.key}
                  className={cx("rounded-mark block h-full", x.bar)}
                  style={{ width: `${(x.n / total) * 100}%` }}
                />
              ))}
          </span>
          <ul
            aria-label="What happened to the doses"
            className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0"
          >
            {parts.map((x) => (
              <li key={x.key} className="text-ui inline-flex items-center gap-1.5">
                <span aria-hidden className={cx("rounded-mark size-2.5 shrink-0", x.bar)} />
                <b className={cx("text-tk-ink font-semibold", NUM)}>{x.n}</b>
                <span className="text-tk-ink-2">{x.word}</span>
              </li>
            ))}
          </ul>
          {attention ? (
            <span>
              <Button size="s" tone="ghost" onClick={onAttention}>
                {`Show what needs attention · ${attention}`}
              </Button>
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** What to act on for this patient, in three lanes by how soon: now, soon, and waiting on the ward. */
function ActBoard({
  flags,
}: {
  flags: {
    key: string;
    tone: "critical" | "caution" | null;
    med: string;
    t: string;
    act?: ReactNode;
  }[];
}) {
  const lanes = [
    {
      key: "now",
      title: "Act now",
      tone: "critical" as const,
      list: flags.filter((f) => f.tone === "critical"),
    },
    {
      key: "soon",
      title: "Act soon",
      tone: "caution" as const,
      list: flags.filter((f) => f.tone === "caution"),
    },
    { key: "wait", title: "Waiting on the ward", tone: null, list: flags.filter((f) => !f.tone) },
  ];
  const shown = lanes.filter((l) => l.list.length);
  return (
    <Panel title="To act on" count={flags.length}>
      <div
        className={cx(
          "grid gap-3 p-3",
          shown.length === 3 ? "@4xl:grid-cols-3" : shown.length === 2 ? "@3xl:grid-cols-2" : "",
        )}
      >
        {shown.map((ln) => {
          const meds = [...new Set(ln.list.map((f) => f.med))];
          return (
            <section
              key={ln.key}
              aria-label={ln.title}
              className="border-tk-line rounded-ctl flex min-w-0 flex-col border"
            >
              <h3 className="border-tk-line text-ui text-tk-ink m-0 flex items-center gap-2 border-b px-3 py-2 font-semibold">
                {ln.tone ? (
                  <Flag tone={ln.tone}>{ln.title}</Flag>
                ) : (
                  <Tag state="doing">{ln.title}</Tag>
                )}
                <span className={cx("text-cap text-tk-ink-3 font-normal", NUM)}>
                  {plural(meds.length, "medicine")}
                </span>
              </h3>
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {meds.map((m) => {
                  const fs = ln.list.filter((f) => f.med === m);
                  return (
                    <li key={m} className="flex flex-col gap-1.5 px-3 py-2.5">
                      <span className="text-ui text-tk-ink font-medium">{m}</span>
                      <ul className="m-0 flex list-disc flex-col gap-1 pl-4">
                        {fs.map((f) => (
                          <li key={f.key} className="text-ui text-tk-ink-2">
                            {f.t}
                          </li>
                        ))}
                      </ul>
                      {fs.some((f) => f.act) ? (
                        <span className="flex flex-wrap gap-1.5 pt-0.5">
                          {fs.map((f) => (f.act ? <span key={f.key}>{f.act}</span> : null))}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {shown.length < 3 ? (
        <p className="text-cap text-tk-ink-3 m-0 px-4 pb-3">
          {`Nothing ${lanes
            .filter((l) => !l.list.length)
            .map((l) =>
              l.key === "now"
                ? "to act on now"
                : l.key === "soon"
                  ? "to act on soon"
                  : "waiting on the ward",
            )
            .join(" or ")}.`}
        </p>
      ) : null}
    </Panel>
  );
}

/* ─── Track: one prescription from prescribing to the ledger ────────────────────────────────────────── */

type StepState = "done" | "doing" | "todo";

/** One stop on the track's rail: a node, its name and a short word under it. */
function RailStep({
  n,
  title,
  word,
  state,
}: {
  n: number;
  title: string;
  word: string;
  state: StepState;
}) {
  return (
    <li className="relative flex min-w-0 flex-col items-center gap-1.5 text-center">
      <span
        aria-hidden
        className={cx(
          "text-cap relative z-[1] flex size-7 items-center justify-center rounded-full font-semibold",
          state === "done"
            ? "bg-tk-ink text-tk-surface"
            : state === "doing"
              ? "border-tk-ink text-tk-ink bg-tk-surface border-2"
              : "border-tk-line text-tk-ink-3 bg-tk-surface border border-dashed",
          NUM,
        )}
      >
        {state === "done" ? <CheckIcon {...ICON} className="size-3.5" /> : n}
      </span>
      <span className="text-cap text-tk-ink leading-tight font-semibold">{title}</span>
      <span className="text-cap text-tk-ink-3 leading-tight">
        <span className="sr-only">
          {state === "done" ? "Done: " : state === "doing" ? "Under way: " : "Not yet: "}
        </span>
        {word}
      </span>
    </li>
  );
}

/** One line in the track's history: when, who, what. */
function Event({ when, who, children }: { when: string; who?: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 py-2">
      <span className={cx("text-cap text-tk-ink-3 pt-0.5", NUM)}>{when}</span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-ui text-tk-ink">{children}</span>
        {who ? <span className="text-cap text-tk-ink-3">{who}</span> : null}
      </span>
    </li>
  );
}

function TrackDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, w, change, say, me } = useWp();
  const l = w.lines.find((x) => x.id === id)!;
  const st = stats(l, s, w);
  const p = st.p;
  const want24 = Math.max(1, l.need[1] - st.have);
  const [qty, setQty] = useState(Math.max(1, Math.min(st.pharm, want24)));
  const twice = w.lines.filter((x) => x.pt === l.pt && x.med === l.med).length > 1;
  const picked: StepState = l.prn || st.picked ? "done" : "todo";
  const received: StepState = st.onWay ? "doing" : l.prn || st.received ? "done" : "todo";
  const rail: { title: string; word: string; state: StepState }[] = [
    { title: "Prescribed", word: l.started, state: "done" },
    { title: "Checked", word: l.checked.at, state: "done" },
    {
      title: "Picked",
      word: l.prn
        ? "Ward stock"
        : st.picked
          ? units(st.picked)
          : st.pharm
            ? "Not yet"
            : "None in store",
      state: picked,
    },
    {
      title: "On the ward",
      word: st.onWay
        ? `${units(st.onWay)} on the way`
        : l.prn
          ? "Ward stock"
          : st.received
            ? "Confirmed"
            : "Not yet",
      state: received,
    },
    {
      title: "Given",
      word: l.prn ? plural(st.given, "time") : `${st.given} of ${st.charted}`,
      state: st.given ? "done" : "todo",
    },
    { title: "Ledger", word: "Adds up", state: "done" },
  ];
  const doneN = rail.filter((x) => x.state === "done").length;
  /** A date as a number to sort the history by: "Thu 10 Dec" is 10, "Today 09:55" is 11 and a bit. */
  const at = (t: string) => {
    const today = /^Today (\d+):(\d+)/.exec(t);
    if (today) return 11 + (Number(today[1]) * 60 + Number(today[2])) / 1440;
    const day = /(\d+) Dec/.exec(t);
    return day ? Number(day[1]) + 0.25 : 11;
  };
  const nowAt = 11 + (Number(NOW.time.slice(0, 2)) * 60 + Number(NOW.time.slice(3))) / 1440;
  const history: { key: string; at: number; when: string; who?: string; body: ReactNode }[] = [
    { key: "rx", at: at(l.started) - 0.1, when: l.started, who: l.by, body: "Prescribed" },
    {
      key: "ck",
      at: at(l.checked.at) - 0.05,
      when: l.checked.at,
      who: l.checked.by,
      body: "Checked by the pharmacy",
    },
    ...l.supplies.flatMap((x) => [
      {
        key: x.id,
        at: at(x.at),
        when: x.at,
        who: x.by,
        body: (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            Picked <b className={cx("font-semibold", NUM)}>{units(x.units)}</b>
            <span className="text-cap text-tk-ink-3">
              batch <Code>{x.batch}</Code>
              {x.round ? " · round pick list" : ""}
            </span>
          </span>
        ),
      },
      x.recv
        ? {
            key: `${x.id}r`,
            at: at(x.recv.at) + 0.001,
            when: x.recv.at,
            who: x.recv.by,
            body: `Confirmed on ${placeName(p.ward)}: ${units(x.units)}`,
          }
        : {
            key: `${x.id}w`,
            at: Math.max(at(x.at), nowAt) + 0.002,
            when: "Now",
            body: (
              <span className="flex flex-wrap items-center gap-2">
                <Tag state="doing">On the way</Tag>
                <span>{`${units(x.units)}, not yet confirmed`}</span>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    change((y) => {
                      y.lines
                        .find((z) => z.id === l.id)!
                        .supplies.find((z) => z.id === x.id)!.recv = {
                        at: TODAY,
                        by: WARD_NURSE[p.ward],
                      };
                    });
                    say(`${placeName(p.ward)} confirmed ${units(x.units)} of ${medName(l.med)}.`);
                  }}
                >
                  Demo: the ward confirms
                </Button>
              </span>
            ),
          },
    ]),
    ...(l.prn && !l.supplies.length
      ? [
          {
            key: "ws",
            at: at(l.started),
            when: "Ward stock",
            body: `Given from ${placeName(p.ward)}'s own stock: ${units(st.have)} there now`,
          },
        ]
      : []),
    { key: "dy", at: 10.9, when: "Yesterday", body: <DayCell l={l} day="y" /> },
    { key: "dt", at: 11 + 8 / 24, when: "Today", body: <DayCell l={l} day="t" /> },
    ...(l.returned
      ? [
          {
            key: "rt",
            at: nowAt + 0.01,
            when: "Returned",
            body: `${units(l.returned)} back to the main store`,
          },
        ]
      : []),
  ];
  const ledger: [string, string][] = [
    ["Picked", l.prn ? "Ward stock" : units(st.picked)],
    ["Received", l.prn ? "Ward stock" : units(st.received)],
    ["Given", units(l.givenUnits)],
    ["Returned", units(l.returned)],
    ["Should be on the ward", l.prn ? "Ward stock" : units(st.left)],
  ];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Track: ${medName(l.med)} for ${p.name}`}
      description={`${p.bed}, ${placeName(p.ward)} · ${p.no}`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <RxPill l={l} />
          {l.prn ? <Label hue="sky">When needed</Label> : <Label>Regular</Label>}
          {st.allergy ? (
            <StatusTag tone="critical">
              Allergy recorded to this medicine: {p.allergy!.what}
            </StatusTag>
          ) : p.allergy ? (
            <Chip>{`Allergy recorded: ${p.allergy.what}, not this medicine`}</Chip>
          ) : (
            <Chip>No allergy recorded</Chip>
          )}
          {st.controlled ? <Chip>Controlled: witness at each step</Chip> : null}
          {twice ? <Chip>Already taking it</Chip> : null}
        </div>

        <div className="relative">
          <span
            aria-hidden
            className="bg-tk-line absolute top-3.5 right-[8.33%] left-[8.33%] h-px"
          />
          <span
            aria-hidden
            className="bg-tk-ink ease-tk absolute top-3.5 left-[8.33%] h-px transition-[width] duration-400 motion-reduce:transition-none"
            style={{
              width: `${(Math.max(0, rail.findIndex((x) => x.state !== "done") === -1 ? 5 : rail.findIndex((x) => x.state !== "done") - 1) / 5) * 83.34}%`,
            }}
          />
          <ol
            aria-label={`The prescription's track: ${doneN} of ${rail.length} steps done`}
            className="m-0 grid list-none grid-cols-6 gap-1 p-0"
          >
            {rail.map((x, i) => (
              <RailStep key={x.title} n={i + 1} {...x} />
            ))}
          </ol>
        </div>

        <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
          <section aria-label="History" className="border-tk-line rounded-ctl border">
            <h3 className="text-cap text-tk-ink-3 border-tk-line m-0 border-b px-3 py-2 font-medium">
              History
            </h3>
            <ol className="divide-tk-line m-0 flex list-none flex-col divide-y px-3 py-0">
              {history
                .sort((a, b) => a.at - b.at)
                .map((e) => (
                  <Event key={e.key} when={e.when} who={e.who}>
                    {e.body}
                  </Event>
                ))}
            </ol>
          </section>

          <div className="flex flex-col gap-3">
            {!l.prn ? (
              <section
                aria-label="Pick for this patient"
                className="border-tk-line rounded-ctl flex flex-col gap-2.5 border p-3"
              >
                <h3 className="text-ui text-tk-ink m-0 font-semibold">Pick for this patient</h3>
                {st.pharm ? (
                  <>
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span aria-hidden className="text-ui text-tk-ink-2">
                        Units to pick
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CountStepper
                          value={qty}
                          onChange={setQty}
                          label="Units to pick"
                          min={1}
                          max={st.pharm}
                        />
                        <span className="text-ui text-tk-ink-3">
                          {qty === 1 ? "unit" : "units"}
                        </span>
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-1" aria-label="Quick amounts" role="group">
                      <Button
                        size="s"
                        tone={qty === Math.min(st.pharm, want24) ? "secondary" : "ghost"}
                        aria-pressed={qty === Math.min(st.pharm, want24)}
                        onClick={() => setQty(Math.min(st.pharm, want24))}
                      >
                        Next 24 h: {want24}
                      </Button>
                      {l.rest ? (
                        <Button
                          size="s"
                          tone={qty === Math.min(st.pharm, l.rest) ? "secondary" : "ghost"}
                          aria-pressed={qty === Math.min(st.pharm, l.rest)}
                          onClick={() => setQty(Math.min(st.pharm, l.rest))}
                        >
                          Rest of course: {l.rest}
                        </Button>
                      ) : null}
                    </span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      Main store {units(st.pharm)} · first to expire goes first
                    </span>
                    <Button
                      size="s"
                      tone="primary"
                      onClick={() => {
                        change((x, d) => {
                          const ll = x.lines.find((y) => y.id === l.id)!;
                          const batch = takeFromPharmacy(d, l.med, qty);
                          ll.supplies.push({
                            id: `S${x.seq++}`,
                            units: qty,
                            batch,
                            at: TODAY,
                            by: me,
                          });
                        });
                        say(
                          `Picked ${units(qty)} of ${medName(l.med)} for ${p.name}. On the way to ${placeName(p.ward)}.`,
                        );
                      }}
                    >
                      Pick and send
                    </Button>
                  </>
                ) : (
                  <Flag tone="critical">
                    None in the main store: ask the prescriber about another medicine
                  </Flag>
                )}
              </section>
            ) : null}
            <section
              aria-label="Ledger"
              className="border-tk-line rounded-ctl flex flex-col gap-2 border p-3"
            >
              <h3 className="text-ui text-tk-ink m-0 font-semibold">Ledger</h3>
              <dl className="m-0 flex flex-col gap-1">
                {ledger.map(([k, v], i) => (
                  <div
                    key={k}
                    className={cx(
                      "flex items-baseline justify-between gap-3",
                      i === ledger.length - 1 && "border-tk-line mt-1 border-t pt-2",
                    )}
                  >
                    <dt className="text-cap text-tk-ink-3">{k}</dt>
                    <dd className={cx("text-ui text-tk-ink m-0 font-medium", NUM)}>{v}</dd>
                  </div>
                ))}
              </dl>
              {!l.prn && st.left ? (
                <Button
                  size="s"
                  onClick={() => {
                    const n = st.left;
                    change((x, d) => {
                      x.lines.find((y) => y.id === l.id)!.returned += n;
                      const b =
                        d.batches.find((y) => y.med === l.med && y.place === "store") ??
                        d.batches.find((y) => y.med === l.med && y.place === "disp");
                      if (b) b.units += n;
                    });
                    say(`${units(n)} of ${medName(l.med)} returned to the main store.`);
                  }}
                >
                  Ward returns {units(st.left)} unused
                </Button>
              ) : null}
            </section>
          </div>
        </div>
      </div>
    </FormDialog>
  );
}

/* ─── The nurse records a dose (stands in for the ward tablet) ──────────────────────────────────────── */

function RecordDoseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, w, change, say } = useWp();
  const l = w.lines.find((x) => x.id === id)!;
  const st = stats(l, s, w);
  const p = st.p;
  const [mode, setMode] = useState<"given" | "not" | null>(null);
  const [why, setWhy] = useState<NotWhy | null>(null);
  const [n, setN] = useState(1);
  const [prnWhy, setPrnWhy] = useState("");
  const [witness, setWitness] = useState<string | null>(null);
  const avail = l.prn ? st.have : st.left;
  const nurse = WARD_NURSE[p.ward];
  const missing = !mode
    ? "Say whether it was given"
    : mode === "not"
      ? !why
        ? "Say why it was not given"
        : undefined
      : !avail
        ? `Nothing on the ward ${l.prn ? "in stock" : "for this patient"}: record it as not given, or pick first`
        : l.prn && prnWhy.trim().length < 3
          ? "Say why it was needed"
          : st.controlled && !witness
            ? "A witness approves the controlled medicine"
            : undefined;
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`${l.prn ? "Record a dose when needed" : "Record the next dose"}: ${medName(l.med)}`}
      description={`${p.name} · ${p.bed}, ${placeName(p.ward)}. In the real product the nurse records this on the ward tablet.`}
      submit={mode === "not" ? "Record as not given" : "Record as given"}
      missing={missing}
      onSubmit={() => {
        change((x, d) => {
          const ll = x.lines.find((y) => y.id === l.id)!;
          if (l.prn) {
            (ll.prnLog ??= []).push({ day: "t", by: nurse, why: prnWhy.trim() });
            takeFromWard(d, l.med, p.ward, n);
            ll.givenUnits += n;
            return;
          }
          const dose =
            ll.doses.find((y) => y.day === "t" && y.state === "due") ??
            ll.doses.find((y) => y.day === "t" && y.state === "todo")!;
          if (mode === "given") {
            dose.state = "given";
            dose.by = nurse;
            ll.givenUnits += n;
          } else {
            dose.state = "not";
            dose.why = why!;
            dose.by = nurse;
          }
        });
        say(
          mode === "given"
            ? `${medName(l.med)} recorded as given to ${p.name}. ${units(n)} off ${l.prn ? "ward stock" : "this patient's supply"}.`
            : `Recorded as not given: ${why!.toLowerCase()}.`,
        );
        onClose();
      }}
    >
      <Inset>
        <MedName id={l.med} />
        <span className="text-cap text-tk-ink-2">
          {l.prn
            ? `Ward stock: ${units(st.have)}`
            : `On the ward for this patient: ${units(st.left)}`}
        </span>
      </Inset>
      <Segments
        label="Given or not"
        value={mode ?? ("" as "given")}
        onChange={setMode}
        options={[
          { value: "given", label: "Given" },
          { value: "not", label: "Not given" },
        ]}
      />
      {mode === "given" ? (
        <>
          {l.prn ? (
            <TextField
              label="Why it was needed"
              value={prnWhy}
              onChange={setPrnWhy}
              placeholder="For example: pain recorded"
            />
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-cap text-tk-ink-2 font-medium">
              Units off the ward&apos;s shelf
            </span>
            <CountStepper
              value={n}
              onChange={setN}
              label="Units off the ward's shelf"
              min={1}
              max={Math.max(1, avail)}
            />
          </div>
          {st.controlled ? (
            <WitnessStep
              what={`${medName(l.med)} for ${p.name}`}
              value={witness}
              onChange={setWitness}
            />
          ) : null}
          <p className="text-cap text-tk-ink-3 m-0">
            Before giving, the ward follows the signed checks for this medicine. None is shown in
            the preview.
          </p>
        </>
      ) : null}
      {mode === "not" ? (
        <>
          <Sub>Why</Sub>
          <RadioGroup
            label="Why it was not given"
            value={why}
            onChange={setWhy}
            options={NOT_WHY.map((x) => ({
              value: x,
              label: x,
              note: isStock(x) ? "The pharmacy sees this on Today straight away" : undefined,
            }))}
          />
        </>
      ) : null}
    </FormDialog>
  );
}

/* ─── Round pick lists ──────────────────────────────────────────────────────────────────────────────── */

const WINDOWS = [
  { value: "0", label: "Next 12 h" },
  { value: "1", label: "Next 24 h" },
  { value: "2", label: "Next 48 h" },
] as const;

function roundLines(w: WardptsState, s: PharmState, ward: WardId, wi: 0 | 1 | 2) {
  const out = new Map<
    string,
    { med: string; pts: { p: InPt; l: ChartLine; need: number; have: number; pick: number }[] }
  >();
  for (const l of w.lines) {
    const p = w.inpts.find((x) => x.id === l.pt)!;
    if (l.prn || p.ward !== ward || !l.need[wi]) continue;
    const st = stats(l, s, w);
    const have = st.left + st.onWay;
    const row = out.get(l.med) ?? { med: l.med, pts: [] };
    row.pts.push({ p, l, need: l.need[wi], have, pick: Math.max(0, l.need[wi] - have) });
    out.set(l.med, row);
  }
  return [...out.values()]
    .map((r) => ({
      ...r,
      need: r.pts.reduce((n, x) => n + x.need, 0),
      have: r.pts.reduce((n, x) => n + x.have, 0),
      pick: r.pts.reduce((n, x) => n + x.pick, 0),
      pharm: pharmHas(s, r.med),
      batch: pharmBatches(s, r.med)[0],
    }))
    .sort((a, b) => b.pick - a.pick);
}

function RoundLists() {
  const { s, w } = useWp();
  const [win, setWin] = useState<"0" | "1" | "2">("1");
  const wi = Number(win) as 0 | 1 | 2;
  const all = WARD_IDS.map((x) => roundLines(w, s, x, wi));
  const lines = all.reduce((n, l) => n + l.filter((x) => x.pick > 0).length, 0);
  const total = all.reduce((n, l) => n + l.reduce((m, x) => m + x.pick, 0), 0);
  const bags = all.reduce(
    (n, l) => n + l.reduce((m, x) => m + x.pts.filter((y) => y.pick > 0).length, 0),
    0,
  );
  const shortOf = [
    ...new Set(
      all
        .flat()
        .filter((l) => l.pick > l.pharm)
        .map((l) => medName(l.med)),
    ),
  ];
  return (
    <>
      <section
        aria-label="Round at a glance"
        className="border-tk-line rounded-ctl grid gap-x-6 gap-y-4 border p-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
      >
        <div className="flex min-w-0 flex-col gap-3">
          <h2 className="text-cap text-tk-ink-3 m-0 font-medium">Pick for the doses due in the</h2>
          <Segments label="Window" value={win} onChange={setWin} options={WINDOWS} />
          <dl className={cx("m-0 grid grid-cols-3 gap-3", NUM)}>
            {(
              [
                ["Lines", lines],
                ["Units", total],
                ["Bags", bags],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex flex-col">
                <dt className="text-cap text-tk-ink-3">{k}</dt>
                <dd className="text-title text-tk-ink m-0 font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <ul
            aria-label="Wards on this round"
            className="divide-tk-line border-tk-line rounded-ctl m-0 flex list-none flex-col divide-y border p-0"
          >
            {WARD_IDS.map((x, i) => {
              const l = all[i]!.filter((y) => y.pick > 0);
              const last = w.rounds.filter((r) => r.ward === x).at(-1);
              return (
                <li key={x} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">{placeName(x)}</span>
                    <span className={cx("text-cap text-tk-ink-3", NUM)}>
                      {l.length
                        ? `${plural(l.length, "line")} · ${units(l.reduce((n, y) => n + y.pick, 0))} · ${plural(
                            l.reduce((n, y) => n + y.pts.filter((z) => z.pick > 0).length, 0),
                            "bag",
                          )}`
                        : "Nothing to pick"}
                    </span>
                  </span>
                  {last ? (
                    <Tag state={last.confirmed ? "done" : "doing"}>
                      {last.confirmed
                        ? `Last round confirmed ${last.confirmed}`
                        : `Sent ${last.at}, not confirmed`}
                    </Tag>
                  ) : (
                    <Tag>No round yet</Tag>
                  )}
                  <Button
                    size="s"
                    tone="ghost"
                    icon={<ChevronRightIcon aria-hidden className="size-3.5" />}
                    onClick={() =>
                      document.getElementById(`round-${x}`)?.scrollIntoView({
                        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
                          ? "auto"
                          : "smooth",
                        block: "start",
                      })
                    }
                  >
                    Go to list
                  </Button>
                </li>
              );
            })}
          </ul>
          {shortOf.length ? (
            <p className="text-ui m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
              <Flag tone="caution">Not enough in the main store</Flag>
              <span className="text-tk-ink-2">
                {shortOf.join(", ")}: send what there is and tell the prescriber.
              </span>
            </p>
          ) : null}
        </div>
      </section>
      {WARD_IDS.map((x, i) => (
        <div key={x + win} id={`round-${x}`} className="scroll-mt-4">
          <WardRound ward={x} lines={all[i]!} />
        </div>
      ))}
    </>
  );
}

function WardRound({ ward, lines }: { ward: WardId; lines: ReturnType<typeof roundLines> }) {
  const { w, change, say, me } = useWp();
  const [tick, setTick] = useState<string[]>([]);
  const [only, setOnly] = useState<"pick" | "all">("pick");
  const todo = lines.filter((l) => l.pick > 0);
  const left = todo.filter((l) => !tick.includes(l.med)).length;
  const last = w.rounds.filter((r) => r.ward === ward).at(-1);
  const name = placeName(ward);
  return (
    <Panel
      title={name}
      count={`${todo.length} of ${lines.length} to pick`}
      actions={
        <>
          {last && !last.confirmed ? (
            <Button
              size="s"
              tone="ghost"
              onClick={() => {
                change((x) => {
                  const r = x.rounds.find((y) => y.id === last.id)!;
                  r.confirmed = TODAY;
                  x.lines.forEach((l) =>
                    l.supplies
                      .filter((y) => y.round === last.id && !y.recv)
                      .forEach((y) => (y.recv = { at: TODAY, by: WARD_NURSE[ward] })),
                  );
                });
                say(`${name} confirmed the round.`);
              }}
            >
              Demo: the ward confirms
            </Button>
          ) : null}
          {todo.length ? (
            <>
              <Button size="s" tone="ghost" onClick={() => setTick(todo.map((l) => l.med))}>
                Tick all
              </Button>
              <Button
                size="s"
                tone="ghost"
                onClick={() =>
                  say(`Pick list and bag labels for ${name} sent to the printer (preview).`)
                }
              >
                Print
              </Button>
              <Button
                size="s"
                tone="primary"
                disabledReason={left ? `${left} left to tick` : undefined}
                onClick={() => {
                  let bags = 0;
                  change((x, d) => {
                    const id = `R${x.seq++}`;
                    for (const l of todo)
                      for (const pt of l.pts.filter((y) => y.pick > 0)) {
                        const q = Math.min(pt.pick, pharmHas(d, l.med));
                        if (!q) continue;
                        const batch = takeFromPharmacy(d, l.med, q);
                        x.lines
                          .find((y) => y.id === pt.l.id)!
                          .supplies.push({
                            id: `S${x.seq++}`,
                            units: q,
                            batch,
                            at: TODAY,
                            by: me,
                            round: id,
                          });
                        bags += 1;
                      }
                    if (bags) x.rounds.push({ id, ward, at: TODAY, by: me, bags });
                  });
                  setTick([]);
                  say(
                    bags
                      ? `Round sent to ${name}. Waiting for the ward to confirm.`
                      : "Nothing in the main store to send.",
                  );
                }}
              >
                Send to the ward
              </Button>
            </>
          ) : null}
        </>
      }
    >
      {lines.length ? (
        <>
          <div className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5">
            <Filters
              label="Show"
              value={only}
              onChange={setOnly}
              options={[
                { value: "pick", label: "To pick", n: todo.length },
                { value: "all", label: "All", n: lines.length },
              ]}
            />
            {todo.length ? (
              <span className="flex items-center gap-2">
                <span
                  role="img"
                  aria-label={`${todo.length - left} of ${todo.length} picked`}
                  className="bg-tk-sunk rounded-mark block h-1.5 w-28 overflow-hidden"
                >
                  <span
                    className="bg-tk-ink-2 rounded-mark ease-tk block h-full transition-[width] duration-250 motion-reduce:transition-none"
                    style={{ width: `${((todo.length - left) / todo.length) * 100}%` }}
                  />
                </span>
                <span aria-hidden className={cx("text-cap text-tk-ink-2", NUM)}>
                  {todo.length - left} of {todo.length} picked
                </span>
              </span>
            ) : (
              <span className="text-cap text-tk-ink-3">The ward has enough for this window</span>
            )}
            <span className="text-cap text-tk-ink-3">
              {last
                ? `Last round ${last.at} · ${plural(last.bags, "bag")} · ${last.confirmed ? `confirmed ${last.confirmed}` : "not yet confirmed"}`
                : "No round sent yet"}
            </span>
            <span className="ml-auto">
              <Csv
                name={`round-${ward}`}
                head={[
                  "Medicine",
                  "Bed",
                  "Patient",
                  "Number",
                  "Needed",
                  "On the ward",
                  "To pick",
                  "Batch",
                  "Expires",
                ]}
                rows={lines.flatMap((l) =>
                  l.pts.map((x) => [
                    medName(l.med),
                    x.p.bed,
                    x.p.name,
                    x.p.no,
                    x.need,
                    x.have,
                    x.pick,
                    l.batch?.batch ?? "",
                    l.batch?.expires ?? "",
                  ]),
                )}
              />
            </span>
          </div>
          <Grid
            label={`Round pick list for ${name}`}
            rows={only === "pick" ? todo : lines}
            rowKey={(l) => l.med}
            empty="Nothing to pick in this window."
            expand={(l) => <BagLabels l={l} ward={ward} />}
            cols={[
              {
                key: "tick",
                head: "Picked",
                cell: (l) =>
                  l.pick ? (
                    <Checkbox
                      label={<span className="sr-only">Picked {medName(l.med)}</span>}
                      checked={tick.includes(l.med)}
                      onChange={(e) =>
                        setTick(
                          e.target.checked ? [...tick, l.med] : tick.filter((x) => x !== l.med),
                        )
                      }
                    />
                  ) : (
                    <span className="text-cap text-tk-ink-3">Not needed</span>
                  ),
              },
              {
                key: "med",
                head: "Medicine",
                sort: (a, b) => medName(a.med).localeCompare(medName(b.med)),
                cell: (l) => (
                  <span
                    className={cx("flex flex-col gap-0.5", tick.includes(l.med) && "opacity-60")}
                  >
                    <MedName id={l.med} />
                    <span className="text-cap text-tk-ink-3">
                      {plural(l.pts.length, "patient")} ·{" "}
                      {plural(l.pts.filter((x) => x.pick).length, "bag")}
                    </span>
                  </span>
                ),
              },
              {
                key: "pts",
                head: "Bags, one per patient",
                cell: (l) => (
                  <span className="flex min-w-56 flex-wrap gap-1.5">
                    {l.pts.map((x) => (
                      <span
                        key={x.l.id}
                        className={cx(
                          "rounded-ctl text-cap inline-flex items-center gap-1.5 border px-2 py-1",
                          x.pick
                            ? "border-tk-line text-tk-ink-2"
                            : "border-tk-line text-tk-ink-3 border-dashed",
                        )}
                      >
                        <span className="text-tk-ink font-semibold">{x.p.bed}</span>
                        {surname(x.p.name)}
                        <span className={cx(x.pick ? "text-tk-ink font-medium" : "", NUM)}>
                          {x.pick ? `${x.pick}` : "enough"}
                        </span>
                      </span>
                    ))}
                  </span>
                ),
              },
              {
                key: "cover",
                head: "On the ward",
                sort: (a, b) => a.have / (a.need || 1) - b.have / (b.need || 1),
                cell: (l) => (
                  <span className="flex min-w-28 flex-col gap-1">
                    <span className={cx("text-tk-ink", NUM)}>
                      {l.have} <span className="text-tk-ink-3">of {l.need} needed</span>
                    </span>
                    <span
                      aria-hidden
                      className="bg-tk-sunk rounded-mark block h-1 w-24 overflow-hidden"
                    >
                      <span
                        className="bg-tk-ink-3 rounded-mark block h-full"
                        style={{ width: `${Math.min(1, l.have / (l.need || 1)) * 100}%` }}
                      />
                    </span>
                  </span>
                ),
              },
              {
                key: "pick",
                head: "To pick",
                right: true,
                sort: (a, b) => a.pick - b.pick,
                cell: (l) =>
                  l.pick ? (
                    <span className="flex flex-col items-end gap-0.5">
                      <span className="text-tk-ink font-semibold">{units(l.pick)}</span>
                      {l.pick > l.pharm ? (
                        <Flag
                          tone={l.pharm ? "caution" : "critical"}
                        >{`Store has ${l.pharm}`}</Flag>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-tk-ink-3">None</span>
                  ),
              },
              {
                key: "batch",
                head: "First batch",
                cell: (l) =>
                  l.pick && l.batch ? (
                    <span className="flex flex-col">
                      <Code>{l.batch.batch}</Code>
                      <span className="text-cap text-tk-ink-3 whitespace-nowrap">
                        Expires {l.batch.expires}
                      </span>
                    </span>
                  ) : (
                    <span className="text-cap text-tk-ink-3">
                      {l.pick ? "None in the store" : "None"}
                    </span>
                  ),
              },
            ]}
          />
        </>
      ) : (
        <Quiet>No regular medicines charted in this window.</Quiet>
      )}
    </Panel>
  );
}

/** The bag labels a line's pick makes: bed, name, number, the medicine, how many, and the batch. */
function BagLabels({ l, ward }: { l: ReturnType<typeof roundLines>[number]; ward: WardId }) {
  const bags = l.pts.filter((x) => x.pick > 0);
  if (!bags.length)
    return (
      <span className="text-cap text-tk-ink-3">No bag: each patient has enough on the ward.</span>
    );
  return (
    <div className="w-[calc(100cqw-4.5rem)] max-w-full min-w-0">
      <AutoRow label={`Bag labels for ${medName(l.med)}`} n={bags.length}>
        {bags.map((x) => (
          <li
            key={x.l.id}
            className="border-tk-line bg-tk-surface rounded-ctl flex w-56 shrink-0 snap-start flex-col gap-0.5 border border-dashed px-3 py-2"
          >
            <span className="text-cap text-tk-ink-3">{`${x.p.bed} · ${placeName(ward)}`}</span>
            <b className="text-ui text-tk-ink font-semibold">{x.p.name}</b>
            <Code>{x.p.no}</Code>
            <span className="text-ui text-tk-ink pt-1">
              {medName(l.med)} · <span className={NUM}>{units(x.pick)}</span>
            </span>
            {l.batch ? (
              <span className="text-cap text-tk-ink-3">
                Batch <Code>{l.batch.batch}</Code> · expires {l.batch.expires}
              </span>
            ) : null}
          </li>
        ))}
      </AutoRow>
    </div>
  );
}

/* ═══ Outpatients ══════════════════════════════════════════════════════════════════════════════════════ */

type RState = "out" | "today" | "week" | "later" | "done";
const rstate = (c: Chronic): RState =>
  c.handed
    ? "done"
    : c.daysLeft < 0
      ? "out"
      : c.daysLeft === 0
        ? "today"
        : c.daysLeft <= 7
          ? "week"
          : "later";
const R_WORD: Record<RState, string> = {
  out: "Ran out",
  today: "Runs out today",
  week: "Due this week",
  later: "Later",
  done: "Refilled today",
};
const supplyWord = (c: Chronic) =>
  c.handed
    ? "Refilled today"
    : c.daysLeft < 0
      ? `Ran out ${plural(-c.daysLeft, "day")} ago`
      : c.daysLeft === 0
        ? "Runs out today"
        : `${plural(c.daysLeft, "day")} left`;
const lastCount = (c: Chronic) => [...c.visits].reverse().find((v) => v.reading);
const timing = (c: Chronic) => {
  const counted = c.visits.slice(1);
  const late = counted.filter((v) => (v.late ?? 0) > 0).length;
  return counted.length
    ? late
      ? `Late at ${late} of ${plural(counted.length, "refill")}`
      : "Every refill on time"
    : "First supply";
};
const courseWord = (k: CourseLine) =>
  k.ended ? `Ended ${k.ended}` : k.due ? "Check-in due" : `Day ${k.day} of ${k.total}`;

type OpView =
  | "refills"
  | "orders"
  | "courses"
  | "adherence"
  | "fx"
  | "sms"
  | "forecast"
  | "patients";

export function OutpatientsPage() {
  const { w, view, setView } = useWp();
  const v = view("outpatients", "refills") as OpView;
  const [open, setOpen] = useState<string | null>(null);
  const [refill, setRefill] = useState<string | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const [rf, setRf] = useState<RFilter>("all");
  const dialogs = (
    <>
      {refill ? <RefillDialog key={refill} id={refill} onClose={() => setRefill(null)} /> : null}
      {check ? <CheckInDialog key={check} id={check} onClose={() => setCheck(null)} /> : null}
    </>
  );
  if (open)
    return (
      <>
        <Back label="All outpatients" onClick={() => setOpen(null)} />
        <OutpatientRecord id={open} onRefill={setRefill} onCheck={setCheck} />
        {dialogs}
      </>
    );
  const st = w.chronic.map(rstate);
  const running = w.courses.filter((k) => !k.ended);
  const missing = w.chronic.filter((c) => {
    const r = lastCount(c)?.reading;
    return r === "Missing some" || r === "Missing many";
  }).length;
  return (
    <>
      <Views
        label="Outpatients views"
        value={v}
        onChange={(x) => setView("outpatients", x)}
        tabs={[
          {
            value: "refills",
            label: "Refills",
            count: st.filter((x) => x === "out" || x === "today" || x === "week").length,
          },
          {
            value: "orders",
            label: "Refill orders",
            count: w.chronic.filter((c) => ["doctor", "approved", "none"].includes(rxState(c)))
              .length,
          },
          { value: "courses", label: "Courses", count: running.filter((k) => k.due).length },
          { value: "adherence", label: "Adherence" },
          {
            value: "fx",
            label: "Side effects",
            count: w.sideFx.filter((x) => x.state === "open").length,
          },
          {
            value: "sms",
            label: "SMS",
            count: w.opSms.filter((m) => m.state === "failed" || (m.reply === "2" && !m.done))
              .length,
          },
          { value: "forecast", label: "Forecast" },
          { value: "patients", label: "Patients", count: w.outpts.length },
        ]}
      />
      {v !== "adherence" && v !== "sms" && v !== "forecast" ? (
        <OpGlance
          rf={v === "refills" ? rf : null}
          onRefills={(f) => {
            setView("outpatients", "refills");
            setRf(rf === f && v === "refills" ? "all" : f);
          }}
          checkIns={running.filter((k) => k.due).length}
          running={running.length}
          orders={w.chronic.filter((c) => rxState(c) === "doctor").length}
          fx={w.sideFx.filter((x) => x.state === "open").length}
          missing={missing}
          onCourses={() => setView("outpatients", "courses")}
          onOrders={() => setView("outpatients", "orders")}
          onFx={() => setView("outpatients", "fx")}
          onCounts={() => setView("outpatients", "adherence")}
        />
      ) : null}
      {v === "refills" || v === "courses" ? (
        <OpToday onOpen={setOpen} onRefill={setRefill} onCheck={setCheck} />
      ) : null}
      {v === "refills" ? (
        <RefillsTab onOpen={setOpen} onRefill={setRefill} f={rf} setF={setRf} />
      ) : v === "courses" ? (
        <CoursesTab onOpen={setOpen} onCheck={setCheck} />
      ) : v === "adherence" ? (
        <CountsTab onOpen={setOpen} />
      ) : v === "orders" ? (
        <OrdersTab onOpen={setOpen} onRefill={setRefill} />
      ) : v === "fx" ? (
        <SideFxTab onOpen={setOpen} />
      ) : v === "sms" ? (
        <SmsTab onOpen={setOpen} />
      ) : v === "forecast" ? (
        <ForecastTab onOpen={setOpen} />
      ) : (
        <PatientsTab onOpen={setOpen} />
      )}
      {dialogs}
    </>
  );
}

/* ─── SMS reminders ─────────────────────────────────────────────────────────────────────────────────── */

/** Sample wording: first name only, and never a medicine, a clinic or a diagnosis. The signed wording is in Reminders. */
const smsText = (kind: SmsKind, name: string) => {
  const first = name.split(" ")[0];
  return kind === "Refill due"
    ? `Hello ${first}, this is the pharmacy at ${HOSPITAL}. Your medicines are due for collection. Reply 1 if you are coming, 2 if you need help.`
    : kind === "Missed refill"
      ? `Hello ${first}, the pharmacy at ${HOSPITAL} has your medicines ready for you. Reply 1 if you are coming, 2 if you need help.`
      : kind === "Course check-in"
        ? `Hello ${first}, the pharmacy at ${HOSPITAL} is checking in. Reply 1 if you are taking every dose, 2 if you need help.`
        : `Hello ${first}, your medicines are ready at the pharmacy, ${HOSPITAL}. Reply 2 if you need help.`;
};
const SMS_STATE: Record<OpSms["state"], string> = {
  scheduled: "Scheduled",
  sent: "Sent",
  delivered: "Delivered",
  replied: "Replied",
  failed: "Not delivered",
};
/** What a refill or course on an SMS is, for the pharmacy's eyes only. */
const aboutWord = (w: WardptsState, ids: string[]) =>
  ids
    .map((id) => {
      const m = w.chronic.find((c) => c.id === id)?.med ?? w.courses.find((k) => k.id === id)?.med;
      return m ? OP_MEDS[m]!.name : "";
    })
    .filter(Boolean)
    .join(", ");

/** Queues or sends one reminder, unless the patient asked for none. */
function useSms() {
  const { w, change, say } = useWp();
  return (pt: string, kind: SmsKind, about: string[], now = false) => {
    const p = w.outpts.find((x) => x.id === pt)!;
    if (p.noSms) return say(`${p.name} gets no SMS: ${p.noSms}.`);
    change((x) => {
      x.opSms.unshift({
        id: `s${x.seq++}`,
        pt,
        kind,
        about,
        at: now ? `Today ${NOW.time}` : "Today 14:00",
        state: now ? "sent" : "scheduled",
      });
    });
    say(now ? `SMS sent to ${p.name} (sample).` : `SMS scheduled for ${p.name} at 14:00 (sample).`);
  };
}

/** Reminders as a table, for the list or one patient. */
function SmsGrid({ rows, onOpen }: { rows: OpSms[]; onOpen?: (id: string) => void }) {
  const { w, change, say } = useWp();
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const set = (id: string, f: (m: OpSms) => void, word: string) => {
    change((x) => f(x.opSms.find((m) => m.id === id)!));
    say(word);
  };
  return (
    <Grid
      label="SMS reminders"
      rows={rows}
      rowKey={(m) => m.id}
      empty="No messages."
      expand={(m) => (
        <div className="flex flex-col gap-1 px-4 py-3">
          <span className="text-cap text-tk-ink-3">The message, as the patient reads it</span>
          <p className="text-ui text-tk-ink bg-tk-sunk rounded-ctl m-0 max-w-xl px-3 py-2">
            {smsText(m.kind, pt(m.pt).name)}
          </p>
          <span className="text-cap text-tk-ink-3">
            Sample wording. It never names a medicine, a clinic or a diagnosis; the signed wording
            and send times are set in Reminders.
          </span>
        </div>
      )}
      cols={[
        ...(onOpen
          ? [
              {
                key: "pt",
                head: "Patient",
                cell: (m: OpSms) => (
                  <PtLink
                    name={pt(m.pt).name}
                    no={pt(m.pt).no}
                    more={pt(m.pt).phone}
                    onOpen={() => onOpen(m.pt)}
                  />
                ),
              },
            ]
          : []),
        {
          key: "kind",
          head: "Reminder",
          cell: (m: OpSms) => (
            <span className="flex flex-col">
              <span className="text-tk-ink font-medium">{m.kind}</span>
              <span className="text-cap text-tk-ink-3">{aboutWord(w, m.about)}</span>
            </span>
          ),
        },
        {
          key: "at",
          head: "When",
          cell: (m: OpSms) => <span className="whitespace-nowrap">{m.at}</span>,
        },
        {
          key: "state",
          head: "State",
          cell: (m: OpSms) => (
            <span className="flex flex-col items-start gap-0.5">
              <Tag
                state={
                  m.state === "scheduled"
                    ? "todo"
                    : m.state === "failed"
                      ? "doing"
                      : m.state === "replied" && m.reply === "2" && !m.done
                        ? "doing"
                        : "done"
                }
              >
                {SMS_STATE[m.state]}
              </Tag>
              {m.failed ? <span className="text-cap text-tk-ink-3">{m.failed}</span> : null}
            </span>
          ),
        },
        {
          key: "reply",
          head: "Reply",
          cell: (m: OpSms) =>
            m.reply ? (
              <span className="flex flex-col">
                <span className="text-tk-ink">
                  {m.reply === "1"
                    ? m.kind === "Course check-in"
                      ? "1 · Taking every dose"
                      : "1 · Coming"
                    : "2 · Needs help"}
                </span>
                {m.done ? <span className="text-cap text-tk-ink-3">{m.done}</span> : null}
              </span>
            ) : (
              <span className="text-tk-ink-3">None</span>
            ),
        },
        {
          key: "act",
          head: "",
          cell: (m: OpSms) => (
            <span className="flex justify-end gap-1">
              {m.state === "scheduled" ? (
                <>
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => {
                      change((x) => {
                        x.opSms = x.opSms.filter((y) => y.id !== m.id);
                      });
                      say("Message cancelled.");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="s"
                    onClick={() =>
                      set(
                        m.id,
                        (y) => {
                          y.state = "sent";
                          y.at = `Today ${NOW.time}`;
                        },
                        "SMS sent (sample).",
                      )
                    }
                  >
                    Send now
                  </Button>
                </>
              ) : m.state === "failed" ? (
                <>
                  {onOpen ? (
                    <Button size="s" tone="ghost" onClick={() => onOpen(m.pt)}>
                      Call instead
                    </Button>
                  ) : null}
                  <Button
                    size="s"
                    onClick={() =>
                      set(
                        m.id,
                        (y) => {
                          y.state = "sent";
                          y.at = `Today ${NOW.time}`;
                          delete y.failed;
                        },
                        "SMS sent again (sample).",
                      )
                    }
                  >
                    Try again
                  </Button>
                </>
              ) : m.reply === "2" && !m.done ? (
                <Button
                  size="s"
                  tone="primary"
                  icon={<PhoneIcon {...ICON} className="size-3.5" />}
                  onClick={() =>
                    set(m.id, (y) => (y.done = `Called back ${NOW.time}`), "Marked as called back.")
                  }
                >
                  Called back
                </Button>
              ) : null}
            </span>
          ),
        },
      ]}
    />
  );
}

/** SMS reminders for outpatients: what is scheduled, what was delivered, and who replied asking for help. */
function SmsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { w, change, say } = useWp();
  const [f, setF] = useState<"act" | "scheduled" | "sent" | "all">("act");
  const act = (m: OpSms) => m.state === "failed" || (m.reply === "2" && !m.done);
  const sent = (m: OpSms) => m.state !== "scheduled";
  const test = { act, scheduled: (m: OpSms) => m.state === "scheduled", sent, all: () => true }[f];
  const rows = w.opSms.filter(test);
  /** Refills due this week with no reminder today, grouped by patient, skipping those who asked for none. */
  const want = w.outpts
    .filter((p) => !p.noSms)
    .map((p) => ({
      p,
      cs: w.chronic.filter(
        (c) =>
          c.pt === p.id &&
          !c.handed &&
          ["out", "today", "week"].includes(rstate(c)) &&
          !w.opSms.some((m) => m.about.includes(c.id) && /^Today/.test(m.at)),
      ),
    }))
    .filter((x) => x.cs.length);
  const off = w.outpts.filter((p) => p.noSms);
  return (
    <>
      <section
        aria-label="SMS today"
        className="border-tk-line rounded-ctl bg-tk-line grid grid-cols-2 gap-px overflow-hidden border @2xl:grid-cols-4"
      >
        {[
          ["Scheduled", w.opSms.filter((m) => m.state === "scheduled").length, "To go out"],
          [
            "Delivered or replied",
            w.opSms.filter((m) => m.state === "delivered" || m.state === "replied").length,
            "Reached the phone",
          ],
          ["Not delivered", w.opSms.filter((m) => m.state === "failed").length, "Call instead"],
          [
            "Asked for help",
            w.opSms.filter((m) => m.reply === "2" && !m.done).length,
            "Replied 2: call back",
          ],
        ].map(([k, n, note]) => (
          <div key={k as string} className="bg-tk-surface flex flex-col gap-0.5 px-4 py-3">
            <span className="text-cap text-tk-ink-3">{k}</span>
            <span className={cx("text-title text-tk-ink font-semibold", NUM)}>{n}</span>
            <span className="text-cap text-tk-ink-3">{note}</span>
          </div>
        ))}
      </section>
      <Panel
        title="SMS reminders"
        count={rows.length}
        actions={
          <Button
            size="s"
            tone="primary"
            disabledReason={want.length ? undefined : "Every refill due this week has a reminder"}
            onClick={() => {
              change((x) => {
                for (const { p, cs } of want)
                  x.opSms.unshift({
                    id: `s${x.seq++}`,
                    pt: p.id,
                    kind: cs.some((c) => rstate(c) === "out") ? "Missed refill" : "Refill due",
                    about: cs.map((c) => c.id),
                    at: "Today 14:00",
                    state: "scheduled",
                  });
              });
              say(`${plural(want.length, "reminder")} scheduled for 14:00 (sample).`);
              setF("scheduled");
            }}
          >
            {`Schedule reminders for refills due (${want.length})`}
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
          <Filters
            label="Show"
            value={f}
            onChange={setF}
            options={[
              { value: "act", label: "To act on", n: w.opSms.filter(act).length },
              {
                value: "scheduled",
                label: "Scheduled",
                n: w.opSms.filter((m) => m.state === "scheduled").length,
              },
              { value: "sent", label: "Sent", n: w.opSms.filter(sent).length },
              { value: "all", label: "All", n: w.opSms.length },
            ]}
          />
        </div>
        <div className="mt-2">
          <SmsGrid rows={rows} onOpen={onOpen} />
        </div>
        {off.length ? (
          <p className="text-cap text-tk-ink-2 border-tk-line m-0 border-t px-4 py-2.5">
            {`No SMS: ${off.map((p) => `${p.name} (${p.noSms})`).join("; ")}. Call them instead.`}
          </p>
        ) : null}
        <Quiet>
          Messages use the first name only and never name a medicine, a clinic or a diagnosis, so a
          shared phone gives nothing away. Nothing is sent from this preview.
        </Quiet>
      </Panel>
    </>
  );
}

/* ─── Interaction checks ────────────────────────────────────────────────────────────────────────────── */

const IX_HOW = [
  "Checked with the patient: carry on",
  "Asked the prescriber",
  "The prescriber already knows",
] as const;
type IxHit = (typeof IX)[number] & { key: string; an: string; bn: string };
/** The pairs found on one patient's medicines: refills, running courses and what they take from elsewhere. */
const ixFor = (w: WardptsState, pt: string): { hits: IxHit[]; checked: string[] } => {
  const other = w.otherMeds[pt] ?? [];
  const meds = [
    ...w.chronic.filter((c) => c.pt === pt).map((c) => c.med),
    ...w.courses.filter((k) => k.pt === pt && !k.ended).map((k) => k.med),
  ];
  const keys = new Set([...meds, ...other.map((o) => o.key)]);
  const name = (k: string) => OP_MEDS[k]?.name ?? other.find((o) => o.key === k)?.name ?? k;
  return {
    hits: IX.filter((x) => keys.has(x.a) && keys.has(x.b)).map((x) => ({
      ...x,
      key: `${pt}:${x.a}:${x.b}`,
      an: name(x.a),
      bn: name(x.b),
    })),
    checked: [...new Set([...meds.map((m) => OP_MEDS[m]!.name), ...other.map((o) => o.name)])],
  };
};

/** One flag: the pair, the kind, the sentence, and whether someone has reviewed it. */
function IxRow({ x, ack }: { x: IxHit; ack?: WardptsState["ixAck"][string] }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-1.5">
        <StatusTag tone={ack ? "info" : "caution"}>{ack ? "Reviewed" : "To review"}</StatusTag>
        <Tag>{x.kind}</Tag>
        <span className="text-ui text-tk-ink font-medium">{`${x.an} + ${x.bn}`}</span>
      </span>
      <span className="text-cap text-tk-ink-2">{x.word}</span>
      {ack ? (
        <span className="text-cap text-tk-ink-3">{`${ack.how} · ${ack.by} · ${ack.at}`}</span>
      ) : null}
    </span>
  );
}

const OTHER_KINDS = [
  { value: "antacid", label: "Antacid" },
  { value: "m4", label: "Iron tablets" },
  { value: "painkiller", label: "Painkiller" },
  { value: "herbal", label: "Herbal medicine" },
  { value: "other", label: "Something else" },
] as const;

/** The interaction check on a record, with the medicines the patient takes from elsewhere. */
function IxPanel({ pt }: { pt: string }) {
  const { w, change, say, me } = useWp();
  const { hits, checked } = ixFor(w, pt);
  const other = w.otherMeds[pt] ?? [];
  const [review, setReview] = useState<IxHit | null>(null);
  const [how, setHow] = useState<(typeof IX_HOW)[number] | null>(null);
  const [add, setAdd] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("other");
  const [from, setFrom] = useState("Bought at a drug shop");
  const open = hits.filter((x) => !w.ixAck[x.key]);
  return (
    <Panel
      title="Interaction check"
      count={open.length}
      aside={`${checked.length} medicines checked`}
      actions={
        <Button size="s" onClick={() => setAdd(true)}>
          Add a medicine they take
        </Button>
      }
    >
      <div className="grid gap-x-6 gap-y-3 px-4 py-3 @3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-2.5">
          {hits.length ? (
            hits.map((x) => (
              <div key={x.key} className="flex flex-wrap items-start justify-between gap-2">
                <IxRow x={x} ack={w.ixAck[x.key]} />
                {!w.ixAck[x.key] ? (
                  <Button
                    size="s"
                    onClick={() => {
                      setHow(null);
                      setReview(x);
                    }}
                  >
                    Review
                  </Button>
                ) : null}
              </div>
            ))
          ) : (
            <span className="text-ui text-tk-ink-2 inline-flex items-center gap-1.5">
              <CheckIcon {...ICON} className="size-3.5" />
              No pair found among the medicines checked.
            </span>
          )}
          <span className="text-cap text-tk-ink-3">{`Checked: ${checked.join(", ")}`}</span>
        </div>
        <div className="border-tk-line flex min-w-0 flex-col gap-1.5 @3xl:border-l @3xl:pl-6">
          <span className="text-cap text-tk-ink-3">From elsewhere, as they told us</span>
          {other.length ? (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {other.map((o) => (
                <li key={o.name} className="flex flex-col">
                  <span className="text-ui text-tk-ink">{o.name}</span>
                  <span className="text-cap text-tk-ink-3">{`${o.from} · ${o.at} · ${o.by}`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-ui text-tk-ink-3">None recorded. Ask at the next refill.</span>
          )}
        </div>
      </div>
      <Quiet>
        Sample pairs for the preview. The real check reads a signed interaction source, and what to
        advise for each pair is signed wording, not shown here.
      </Quiet>
      {review ? (
        <FormDialog
          open
          onClose={() => setReview(null)}
          title={`Review: ${review.an} + ${review.bn}`}
          description={review.word}
          submit="Record the review"
          missing={how ? undefined : "Say what you did"}
          onSubmit={() => {
            change((x) => {
              x.ixAck[review.key] = { by: me, at: TODAY, how: how! };
            });
            say("Interaction review recorded.");
            setReview(null);
          }}
        >
          <Sub>What did you do?</Sub>
          <RadioGroup
            label="What did you do?"
            value={how}
            onChange={setHow}
            options={IX_HOW.map((x) => ({ value: x, label: x }))}
          />
        </FormDialog>
      ) : null}
      {add ? (
        <FormDialog
          open
          onClose={() => setAdd(false)}
          title="Add a medicine they take"
          description="Medicines from a drug shop, another clinic or at home, as the patient says."
          submit="Add and check"
          missing={name.trim() ? undefined : "Type the medicine"}
          onSubmit={() => {
            change((x) => {
              (x.otherMeds[pt] ??= []).push({
                key: kind,
                name: name.trim(),
                from,
                at: TODAY_DATE,
                by: me,
              });
            });
            say(`${name.trim()} added; the check ran again.`);
            setAdd(false);
            setName("");
          }}
        >
          <TextField label="Medicine" value={name} onChange={setName} />
          <Segments
            label="Kind"
            value={kind}
            onChange={setKind}
            options={OTHER_KINDS.map((x) => ({ value: x.value, label: x.label }))}
          />
          <Segments
            label="From"
            value={from}
            onChange={setFrom}
            options={["Bought at a drug shop", "Another clinic", "At home"].map((x) => ({
              value: x,
              label: x,
            }))}
          />
        </FormDialog>
      ) : null}
    </Panel>
  );
}

/** The interaction check inside a refill: every flag not yet reviewed needs an answer before handing over. */
function IxCheck({
  pt,
  value,
  onChange,
}: {
  pt: string;
  value: Record<string, (typeof IX_HOW)[number]>;
  onChange: (v: Record<string, (typeof IX_HOW)[number]>) => void;
}) {
  const { w } = useWp();
  const { hits, checked } = ixFor(w, pt);
  return (
    <div className="flex flex-col gap-2">
      <Sub aside={`${checked.length} medicines`}>Interaction check</Sub>
      {hits.length ? (
        hits.map((x) => (
          <div key={x.key} className="border-tk-line rounded-ctl flex flex-col gap-2 border p-3">
            <IxRow x={x} ack={w.ixAck[x.key]} />
            {!w.ixAck[x.key] ? (
              <RadioGroup
                label={`What did you do about ${x.an} and ${x.bn}?`}
                value={value[x.key] ?? null}
                onChange={(v) => onChange({ ...value, [x.key]: v })}
                options={IX_HOW.map((h) => ({ value: h, label: h }))}
              />
            ) : null}
          </div>
        ))
      ) : (
        <span className="text-cap text-tk-ink-2 inline-flex items-center gap-1.5">
          <CheckIcon {...ICON} className="size-3.5" />
          {`No pair found: ${checked.join(", ")}`}
        </span>
      )}
    </div>
  );
}

/* ─── Refill forecast ───────────────────────────────────────────────────────────────────────────────── */

const WEEKS = ["11–17 Dec", "18–24 Dec", "25–31 Dec", "1–7 Jan"];
type Due = { c: Chronic; wk: number; units: number; off: number };
/** Refills due in the next four weeks: each prescription's next run-out, then every supply after it. */
const forecast = (w: WardptsState): Due[] =>
  w.chronic.flatMap((c) => {
    const out: Due[] = [];
    const size = c.visits.at(-1)!.units;
    for (let off = c.handed ? c.sig.days : Math.max(0, c.daysLeft); off < 28; off += c.sig.days)
      out.push({ c, wk: Math.floor(off / 7), units: size, off });
    return out;
  });

/** Units the Dispensary will hand over in the next four weeks, by medicine and week, against what it holds. */
function ForecastTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { w, change, say, me } = useWp();
  const due = forecast(w);
  const meds = Object.keys(OP_MEDS).filter((m) => w.chronic.some((c) => c.med === m));
  const rows = meds.map((m) => {
    const ds = due.filter((d) => d.c.med === m);
    const weeks = WEEKS.map((_, i) => ds.filter((d) => d.wk === i));
    const need = ds.reduce((a, d) => a + d.units, 0);
    const have = w.opStock[m] ?? 0;
    let run = 0;
    const shortWk = weeks.findIndex((wk) => (run += wk.reduce((a, d) => a + d.units, 0)) > have);
    return { m, ds, weeks, need, have, shortWk, short: Math.max(0, need - have) };
  });
  const peak = Math.max(
    1,
    ...rows.flatMap((r) => r.weeks.map((wk) => wk.reduce((a, d) => a + d.units, 0))),
  );
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const asked = (m: string) => w.opRequests.find((r) => r.med === m);
  return (
    <Panel
      title="Refill forecast · next 4 weeks"
      count={rows.length}
      aside={`${plural(due.length, "refill")} · ${rows.filter((r) => r.short).length} short`}
    >
      <Grid
        label="Refill forecast"
        rows={rows}
        rowKey={(r) => r.m}
        expand={(r) => (
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y px-4 py-1">
            {r.ds
              .sort((a, b) => a.off - b.off)
              .map((d, i) => (
                <li
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5"
                >
                  <PtLink name={pt(d.c.pt).name} no={pt(d.c.pt).no} onOpen={() => onOpen(d.c.pt)} />
                  <span className={cx("text-cap text-tk-ink-2", NUM)}>
                    {`${d.off === 0 ? (rstate(d.c) === "out" ? "Ran out" : "Today") : `In ${plural(d.off, "day")}`} · week of ${WEEKS[d.wk]} · ${units(d.units)}`}
                  </span>
                </li>
              ))}
          </ul>
        )}
        cols={[
          {
            key: "med",
            head: "Medicine",
            cell: (r) => (
              <span className="flex flex-col">
                <OpMed id={r.m} />
                <span className="text-cap text-tk-ink-3">{plural(r.ds.length, "refill")}</span>
              </span>
            ),
          },
          ...WEEKS.map((wl, i) => ({
            key: `w${i}`,
            head: wl,
            cell: (r: (typeof rows)[number]) => {
              const u = r.weeks[i]!.reduce((a, d) => a + d.units, 0);
              return (
                <span className="flex min-w-16 flex-col gap-1">
                  <span className={cx(u ? "text-tk-ink font-medium" : "text-tk-ink-3", NUM)}>
                    {u || "–"}
                  </span>
                  <span aria-hidden className="bg-tk-sunk rounded-mark block h-1.5 w-full">
                    {u ? (
                      <span
                        className={cx(
                          "rounded-mark block h-full",
                          r.shortWk !== -1 && i >= r.shortWk ? FLAG_BAR.caution : "bg-tk-ink-2",
                        )}
                        style={{ width: `${(u / peak) * 100}%` }}
                      />
                    ) : null}
                  </span>
                </span>
              );
            },
          })),
          {
            key: "need",
            head: "Need",
            right: true,
            cell: (r) => <span className={cx("text-tk-ink font-semibold", NUM)}>{r.need}</span>,
          },
          {
            key: "have",
            head: "At the Dispensary",
            right: true,
            cell: (r) => <span className={NUM}>{r.have}</span>,
          },
          {
            key: "state",
            head: "Cover",
            cell: (r) => (
              <span className="flex flex-col items-start gap-0.5">
                <Flag tone={r.have === 0 && r.need ? "critical" : r.short ? "caution" : "ok"}>
                  {r.have === 0 && r.need
                    ? "None in stock"
                    : r.short
                      ? `Short ${units(r.short)}`
                      : "Enough for 4 weeks"}
                </Flag>
                {r.shortWk !== -1 ? (
                  <span className="text-cap text-tk-ink-3">{`Runs short in the week of ${WEEKS[r.shortWk]}`}</span>
                ) : null}
              </span>
            ),
          },
          {
            key: "act",
            head: "",
            cell: (r) =>
              asked(r.m) ? (
                <span className="flex flex-col items-end">
                  <Tag state="doing">Asked the main store</Tag>
                  <span className="text-cap text-tk-ink-3">{`${units(asked(r.m)!.units)} · ${asked(r.m)!.at}`}</span>
                </span>
              ) : (
                <span className="flex justify-end">
                  <Button
                    size="s"
                    tone={r.short ? "primary" : "secondary"}
                    disabledReason={r.short ? undefined : "Enough for the next 4 weeks"}
                    onClick={() => {
                      change((x) => {
                        x.opRequests.push({ med: r.m, units: r.short, at: TODAY, by: me });
                      });
                      say(`Asked the main store for ${units(r.short)} of ${OP_MEDS[r.m]!.name}.`);
                    }}
                  >
                    {r.short ? `Ask for ${r.short}` : "Ask the main store"}
                  </Button>
                </span>
              ),
          },
        ]}
      />
      <Quiet>
        Worked out from each prescription&apos;s run-out date and supply size; short courses are
        one-off and not forecast. How much to keep in reserve is a signed stock rule, not shown
        here.
      </Quiet>
    </Panel>
  );
}

/** Outpatients at a glance: every chronic refill by how soon it runs out, each part a filter, and the two follow-ups. */
function OpGlance({
  rf,
  onRefills,
  checkIns,
  running,
  orders,
  fx,
  missing,
  onCourses,
  onOrders,
  onFx,
  onCounts,
}: {
  rf: RFilter | null;
  onRefills: (f: RFilter) => void;
  checkIns: number;
  running: number;
  orders: number;
  fx: number;
  missing: number;
  onCourses: () => void;
  onOrders: () => void;
  onFx: () => void;
  onCounts: () => void;
}) {
  const { w } = useWp();
  const n = (k: RState) => w.chronic.filter((c) => rstate(c) === k).length;
  const parts: { k: RState; n: number; word: string; bar: string; flag?: boolean }[] = [
    { k: "out", n: n("out"), word: "ran out", bar: FLAG_BAR.caution, flag: true },
    { k: "today", n: n("today"), word: "run out today", bar: cx(FLAG_BAR.caution, "opacity-50") },
    { k: "week", n: n("week"), word: "due this week", bar: "bg-tk-ink-2" },
    { k: "later", n: n("later"), word: "later", bar: "bg-tk-line-strong" },
    { k: "done", n: n("done"), word: "refilled today", bar: FLAG_BAR.ok },
  ];
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const who = (k: RState) =>
    w.chronic
      .filter((c) => rstate(c) === k)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .map((c) => `${pt(c.pt).name.split(" ")[0]} · ${OP_MEDS[c.med]!.name}`);
  const follow = [
    { n: orders, t: "with the doctor", note: "Refill orders waiting", on: onOrders },
    {
      n: checkIns,
      t: "check-ins due",
      note: `${plural(running, "course")} running`,
      on: onCourses,
    },
    { n: fx, t: "side effects open", note: "Not yet settled", on: onFx },
    { n: missing, t: "missing doses", note: "At the last count", on: onCounts },
  ];
  const due = n("out") + n("today") + n("week");
  return (
    <section
      aria-label="Outpatients at a glance"
      className="border-tk-line rounded-ctl flex flex-col overflow-hidden border"
    >
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 pt-3.5 pb-3">
        <h2 className="text-ui text-tk-ink m-0 font-semibold">Chronic refills by run-out</h2>
        <p className={cx("text-ui text-tk-ink-3 m-0", NUM)}>
          <b className="text-tk-ink font-semibold">{due}</b>
          {` of ${plural(w.chronic.length, "refill")} due within 7 days · pick a column to filter`}
        </p>
      </header>
      <ul
        aria-label="Refills by when they run out"
        className="border-tk-line bg-tk-line m-0 grid list-none grid-cols-2 gap-px border-t p-0 @2xl:grid-cols-5"
      >
        {parts.map((x) => {
          const names = who(x.k);
          const on = rf === x.k;
          const dim = rf && rf !== "all" && !on;
          return (
            <li key={x.k} className="bg-tk-surface flex last:col-span-2 @2xl:last:col-span-1">
              <button
                type="button"
                aria-pressed={on}
                disabled={!x.n}
                title="Show these refills"
                onClick={() => onRefills(x.k)}
                className={cx(
                  "ease-tk relative flex w-full min-w-0 flex-col gap-1 px-3 pt-3 pb-2.5 text-left transition-[background-color,opacity] duration-150 motion-reduce:transition-none",
                  "focus-visible:outline-tk-accent focus-visible:outline-2 focus-visible:-outline-offset-2",
                  "disabled:cursor-default",
                  on ? "bg-tk-sunk" : "hover:bg-tk-hover",
                  dim && "opacity-50",
                )}
              >
                <span
                  aria-hidden
                  className={cx("absolute inset-x-0 top-0 h-1", x.n ? x.bar : "bg-tk-line")}
                />
                <span className="text-cap text-tk-ink-2 flex items-center gap-1">
                  {x.flag && x.n ? <TriangleAlertIcon {...ICON} className="size-3" /> : null}
                  {x.word[0]!.toUpperCase() + x.word.slice(1)}
                </span>
                <span
                  className={cx(
                    "text-title font-semibold",
                    x.n ? "text-tk-ink" : "text-tk-ink-3",
                    NUM,
                  )}
                >
                  {x.n}
                </span>
                <span className="text-cap text-tk-ink-3 flex min-h-8 min-w-0 flex-col">
                  {names.length ? (
                    <>
                      {names.slice(0, 2).map((t) => (
                        <span key={t} className="truncate">
                          {t}
                        </span>
                      ))}
                      {names.length > 2 ? <span>{`and ${names.length - 2} more`}</span> : null}
                    </>
                  ) : (
                    <span>None</span>
                  )}
                </span>
                {on ? <span className="sr-only">Showing these</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <ul
        aria-label="Follow-ups"
        className="border-tk-line bg-tk-line m-0 grid list-none grid-cols-2 gap-px border-t p-0 @2xl:grid-cols-4"
      >
        {follow.map((x) => (
          <li key={x.t} className="bg-tk-sunk flex">
            <button
              type="button"
              onClick={x.on}
              className={cx(
                "ease-tk flex w-full min-w-0 items-baseline gap-1.5 px-3 py-2 text-left transition-colors duration-150 motion-reduce:transition-none",
                "hover:bg-tk-hover focus-visible:outline-tk-accent focus-visible:outline-2 focus-visible:-outline-offset-2",
              )}
            >
              <b className={cx("text-ui text-tk-ink font-semibold", NUM)}>{x.n}</b>
              <span className="flex min-w-0 flex-col">
                <span className="text-ui text-tk-ink truncate">{x.t}</span>
                <span className="text-cap text-tk-ink-3 truncate">{x.note}</span>
              </span>
              <ChevronRightIcon
                {...ICON}
                aria-hidden
                className="text-tk-ink-3 ml-auto size-3.5 shrink-0 self-center"
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Today's outpatient work as cards: who to call, what to pre-pack, which course to check in on. */
function OpToday({
  onOpen,
  onRefill,
  onCheck,
}: {
  onOpen: (id: string) => void;
  onRefill: (id: string) => void;
  onCheck: (id: string) => void;
}) {
  const { w, change, say } = useWp();
  const sendOrder = useSendOrder();
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const items: {
    key: string;
    rank: number;
    title: string;
    who: Who;
    facts: [string, string][];
    tag: ReactNode;
    act: ReactNode;
  }[] = [];
  for (const c of w.chronic) {
    const st = rstate(c);
    const p = pt(c.pt);
    const med = OP_MEDS[c.med]!.name;
    const last = lastCount(c);
    if (st === "out")
      items.push({
        key: `${c.id}o`,
        rank: 3,
        title: `Call ${p.name.split(" ")[0]}: ${med} ran out`,
        who: { name: p.name, chip: p.phone },
        facts: [
          ["Ran out", `${plural(-c.daysLeft, "day")} ago`],
          ["Last count", last?.reading ?? "None"],
        ],
        tag: <Flag tone="caution">Ran out</Flag>,
        act: (
          <>
            <Button size="s" tone="ghost" onClick={() => onOpen(c.pt)}>
              Open
            </Button>
            <Button size="s" tone="primary" onClick={() => onRefill(c.id)}>
              Refill
            </Button>
          </>
        ),
      });
    else if (st === "today")
      items.push({
        key: `${c.id}t`,
        rank: 2,
        title: c.prepacked ? `${med} pre-packed for ${p.name.split(" ")[0]}` : `Pre-pack ${med}`,
        who: { name: p.name, chip: clinicOf(p).split(" ")[0] },
        facts: [
          ["Runs out", "Today"],
          ["Last count", last?.reading ?? "None"],
        ],
        tag: c.prepacked ? (
          <Tag state="done">Pre-packed</Tag>
        ) : (
          <Tag state="doing">To pre-pack</Tag>
        ),
        act: c.prepacked ? (
          <Button size="s" onClick={() => onRefill(c.id)}>
            Refill
          </Button>
        ) : (
          <Button
            size="s"
            tone="primary"
            onClick={() => {
              change((x) => {
                x.chronic.find((y) => y.id === c.id)!.prepacked = true;
              });
              say(`${med} for ${p.name} marked as pre-packed.`);
            }}
          >
            Pre-pack
          </Button>
        ),
      });
  }
  for (const c of w.chronic) {
    const r = rxState(c);
    const p = pt(c.pt);
    const med = OP_MEDS[c.med]!.name;
    if (r === "approved" && !c.handed)
      items.push({
        key: `${c.id}a`,
        rank: 2,
        title: `Approved: refill ${med}`,
        who: { name: p.name, chip: p.phone },
        facts: [
          ["Approved by", c.order!.dr],
          ["When", c.order!.decided ?? ""],
        ],
        tag: <Tag state="done">Approved</Tag>,
        act: (
          <Button size="s" tone="primary" onClick={() => onRefill(c.id)}>
            Refill
          </Button>
        ),
      });
    else if (r === "none" && rstate(c) !== "later")
      items.push({
        key: `${c.id}n`,
        rank: 2,
        title: `Order a new prescription: ${med}`,
        who: { name: p.name, chip: p.phone },
        facts: [
          ["Refills left", "None"],
          ["Runs out", c.runsOut],
        ],
        tag: <Tag state="todo">No refills left</Tag>,
        act: (
          <Button size="s" tone="primary" onClick={() => sendOrder(c.id)}>
            Send to the doctor
          </Button>
        ),
      });
  }
  for (const k of w.courses.filter((x) => x.due && !x.ended)) {
    const p = pt(k.pt);
    items.push({
      key: `${k.id}c`,
      rank: 1,
      title: `Check in: ${OP_MEDS[k.med]!.name} course`,
      who: { name: p.name, chip: p.phone },
      facts: [
        ["Course", `Day ${k.day} of ${k.total}`],
        ["Last", k.checks.at(-1)?.going ?? "No check-in yet"],
      ],
      tag: <Tag state="doing">Check-in due</Tag>,
      act: (
        <Button
          size="s"
          tone="primary"
          icon={<PhoneIcon {...ICON} className="size-3.5" />}
          onClick={() => onCheck(k.id)}
        >
          Check in
        </Button>
      ),
    });
  }
  items.sort((a, b) => b.rank - a.rank);
  if (!items.length) return null;
  return (
    <Panel title="Today" count={items.length}>
      <TodoCards items={items} />
    </Panel>
  );
}

/** Sends a refill order to the prescriber who signed the last prescription. */
function useSendOrder() {
  const { w, change, say } = useWp();
  return (id: string) => {
    const c = w.chronic.find((x) => x.id === id)!;
    change((x) => {
      x.chronic.find((y) => y.id === id)!.order = {
        via: "Pharmacy",
        at: "Today",
        dr: c.rx.by,
        stage: "doctor",
      };
    });
    say(`Refill order for ${OP_MEDS[c.med]!.name} sent to ${c.rx.by} (sample).`);
  };
}

const ORDER_STEPS = ["Ordered", "With the doctor", "Approved", "Handed over"] as const;
/** Where an order is, as four small steps. */
function OrderRail({ c }: { c: Chronic }) {
  const r = rxState(c);
  // Steps done: ordered (1), the doctor answered (2), approved (3), handed over (4).
  const at =
    c.handed && !c.order ? 4 : r === "approved" ? 3 : r === "changed" ? 2 : r === "doctor" ? 1 : 0;
  const word =
    c.handed && !c.order
      ? "Handed over"
      : r === "approved"
        ? "Approved · ready to hand over"
        : r === "changed"
          ? "Changed by the doctor"
          : r === "doctor"
            ? "With the doctor"
            : "Not ordered";
  return (
    <span className="flex flex-col gap-1">
      <ol aria-label="Order progress" className="m-0 flex list-none items-center gap-1 p-0">
        {ORDER_STEPS.map((x, i) => (
          <li key={x} className="flex items-center gap-1">
            <span
              title={x}
              className={cx(
                "flex size-4 items-center justify-center rounded-full",
                i < at
                  ? "bg-tk-ink text-tk-surface"
                  : i === at
                    ? "border-tk-ink border-2"
                    : "border-tk-line border border-dashed",
              )}
            >
              {i < at ? <CheckIcon aria-hidden className="size-2.5" /> : null}
              <span className="sr-only">{`${x}: ${i < at ? "done" : i === at ? "now" : "to come"}`}</span>
            </span>
            {i < ORDER_STEPS.length - 1 ? (
              <span
                aria-hidden
                className={cx("h-px w-3", i < at - 1 ? "bg-tk-ink" : "bg-tk-line")}
              />
            ) : null}
          </li>
        ))}
      </ol>
      <span className="text-cap text-tk-ink-2 whitespace-nowrap">{word}</span>
    </span>
  );
}

/** Refill orders: refills that need the doctor, from ordering to the doctor's answer. */
function OrdersTab({
  onOpen,
  onRefill,
}: {
  onOpen: (id: string) => void;
  onRefill: (id: string) => void;
}) {
  const { w, change, say } = useWp();
  const sendOrder = useSendOrder();
  const [f, setF] = useState<"all" | "none" | "doctor" | "approved" | "changed">("all");
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const inOrders = (c: Chronic) => rxState(c) !== "ok";
  const rows = w.chronic.filter((c) => inOrders(c) && (f === "all" || rxState(c) === f));
  const decide = (id: string, stage: "approved" | "changed") => {
    const c = w.chronic.find((x) => x.id === id)!;
    change((x) => {
      const o = x.chronic.find((y) => y.id === id)!.order!;
      o.stage = stage;
      o.decided = `Today ${NOW.time}`;
      if (stage === "changed") o.note = "See the doctor before the next refill";
    });
    say(
      stage === "approved"
        ? `${c.order!.dr} approved the refill (demo).`
        : `${c.order!.dr} asked to see the patient first (demo).`,
    );
  };
  return (
    <Panel title="Refill orders" count={rows.length}>
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
        <Filters
          label="Show"
          value={f}
          onChange={setF}
          options={[
            { value: "all", label: "All", n: w.chronic.filter(inOrders).length },
            {
              value: "none",
              label: "To order",
              n: w.chronic.filter((c) => rxState(c) === "none").length,
            },
            {
              value: "doctor",
              label: "With the doctor",
              n: w.chronic.filter((c) => rxState(c) === "doctor").length,
            },
            {
              value: "approved",
              label: "Approved",
              n: w.chronic.filter((c) => rxState(c) === "approved").length,
            },
            {
              value: "changed",
              label: "Changed",
              n: w.chronic.filter((c) => rxState(c) === "changed").length,
            },
          ]}
        />
      </div>
      <div className="mt-2">
        <Grid
          label="Refill orders"
          rows={rows}
          rowKey={(c) => c.id}
          empty="No refill needs the doctor."
          cols={[
            {
              key: "pt",
              head: "Patient",
              cell: (c) => (
                <PtLink
                  name={pt(c.pt).name}
                  no={pt(c.pt).no}
                  more={pt(c.pt).phone}
                  onOpen={() => onOpen(c.pt)}
                />
              ),
            },
            {
              key: "med",
              head: "Medicine",
              cell: (c) => (
                <span className="flex flex-col">
                  <OpMed id={c.med} />
                  <span className="text-cap text-tk-ink-3 whitespace-nowrap">{supplyWord(c)}</span>
                </span>
              ),
            },
            {
              key: "order",
              head: "Order",
              cell: (c) =>
                c.order ? (
                  <span className="flex flex-col">
                    <span className="text-tk-ink">{`${c.order.via} · ${c.order.at}`}</span>
                    <span className="text-cap text-tk-ink-3">{`To ${c.order.dr}`}</span>
                  </span>
                ) : (
                  <span className="flex flex-col">
                    <span className="text-tk-ink-3">Not sent</span>
                    <span className="text-cap text-tk-ink-3">{`Last signed ${c.rx.at} · ${c.rx.by}`}</span>
                  </span>
                ),
            },
            { key: "rail", head: "Progress", cell: (c) => <OrderRail c={c} /> },
            {
              key: "note",
              head: "Doctor's note",
              cell: (c) =>
                c.order?.note ? (
                  <span className="text-tk-ink">{c.order.note}</span>
                ) : (
                  <span className="text-tk-ink-3">None</span>
                ),
            },
            {
              key: "act",
              head: "",
              cell: (c) => {
                const r = rxState(c);
                return (
                  <span className="flex justify-end gap-1">
                    {r === "none" ? (
                      <Button size="s" tone="primary" onClick={() => sendOrder(c.id)}>
                        Send to the doctor
                      </Button>
                    ) : r === "doctor" ? (
                      <>
                        <Button size="s" tone="ghost" onClick={() => decide(c.id, "changed")}>
                          Demo: asks to see them
                        </Button>
                        <Button size="s" tone="ghost" onClick={() => decide(c.id, "approved")}>
                          Demo: approves
                        </Button>
                      </>
                    ) : r === "approved" ? (
                      <Button
                        size="s"
                        tone="primary"
                        disabledReason={c.handed ? "Refilled today" : undefined}
                        onClick={() => onRefill(c.id)}
                      >
                        Refill
                      </Button>
                    ) : (
                      <Button size="s" onClick={() => onOpen(c.pt)}>
                        Open the record
                      </Button>
                    )}
                  </span>
                );
              },
            },
          ]}
        />
      </div>
      <Quiet>
        The doctor approves on the prescribing side; the real page shows the order there and the
        answer here. The demo buttons stand in for the doctor.
      </Quiet>
    </Panel>
  );
}

const FX_STATE: Record<SideFx["state"], string> = {
  open: "Open",
  doctor: "With the doctor",
  settled: "Settled",
};

/** A dialog to record a side effect a patient reports. */
function SideFxDialog({ pt, onClose }: { pt: string; onClose: () => void }) {
  const { w, change, say, me } = useWp();
  const p = w.outpts.find((x) => x.id === pt)!;
  const meds = [
    ...new Set([
      ...w.chronic.filter((c) => c.pt === pt).map((c) => c.med),
      ...w.courses.filter((k) => k.pt === pt).map((k) => k.med),
    ]),
  ];
  const [m, setM] = useState<string>(meds[0] ?? "");
  const [what, setWhat] = useState("");
  const [how, setHow] = useState<(typeof FX_HOW)[number] | null>(null);
  const [via, setVia] = useState<"At the window" | "Call" | "SMS reply">("At the window");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Record a side effect: ${p.name}`}
      description="As the patient describes it. What to advise is signed wording on the real page."
      submit="Record"
      missing={
        !what.trim() ? "Say what the side effect is" : !how ? "Say how it affects them" : undefined
      }
      onSubmit={() => {
        change((x) => {
          x.sideFx.unshift({
            id: `fx${x.seq++}`,
            pt,
            med: m,
            what: what.trim(),
            how: how!,
            at: TODAY_DATE,
            by: me,
            via,
            state: "open",
          });
        });
        say(`Side effect recorded for ${p.name}.`);
        onClose();
      }}
    >
      <Segments
        label="Medicine"
        value={m}
        onChange={setM}
        options={meds.map((x) => ({ value: x, label: OP_MEDS[x]!.name }))}
      />
      <TextField label="What they describe" value={what} onChange={setWhat} />
      <RadioGroup
        label="How it affects them"
        value={how}
        onChange={setHow}
        options={FX_HOW.map((x) => ({ value: x, label: x }))}
      />
      <Segments
        label="How they told you"
        value={via}
        onChange={setVia}
        options={[
          { value: "At the window", label: "At the window" },
          { value: "Call", label: "Call" },
          { value: "SMS reply", label: "SMS reply" },
        ]}
      />
    </FormDialog>
  );
}

/** Side effects as a table, for the list or one patient. */
function SideFxGrid({ rows, onOpen }: { rows: SideFx[]; onOpen?: (id: string) => void }) {
  const { w, change, say } = useWp();
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const move = (id: string, state: SideFx["state"]) => {
    change((x) => {
      const y = x.sideFx.find((z) => z.id === id)!;
      y.state = state;
      y.note = state === "doctor" ? "Told the doctor" : "Settled";
    });
    say(state === "doctor" ? "Marked as told to the doctor." : "Marked as settled.");
  };
  return (
    <Grid
      label="Side effects"
      rows={rows}
      rowKey={(x) => x.id}
      empty="No side effects recorded."
      cols={[
        ...(onOpen
          ? [
              {
                key: "pt",
                head: "Patient",
                cell: (x: SideFx) => (
                  <PtLink
                    name={pt(x.pt).name}
                    no={pt(x.pt).no}
                    more={pt(x.pt).phone}
                    onOpen={() => onOpen(x.pt)}
                  />
                ),
              },
            ]
          : []),
        { key: "med", head: "Medicine", cell: (x: SideFx) => <OpMed id={x.med} /> },
        {
          key: "what",
          head: "Side effect",
          cell: (x: SideFx) => (
            <span className="flex flex-col items-start gap-1">
              <span className="text-tk-ink font-medium">{x.what}</span>
              <Tag>{x.how}</Tag>
            </span>
          ),
        },
        {
          key: "when",
          head: "Reported",
          cell: (x: SideFx) => (
            <span className="flex flex-col">
              <span className="text-tk-ink whitespace-nowrap">{x.at}</span>
              <span className="text-cap text-tk-ink-3 whitespace-nowrap">{`${x.via} · ${x.by}`}</span>
            </span>
          ),
        },
        {
          key: "state",
          head: "State",
          cell: (x: SideFx) => (
            <span className="flex flex-col items-start gap-0.5">
              <Tag state={x.state === "settled" ? "done" : x.state === "doctor" ? "doing" : "todo"}>
                {FX_STATE[x.state]}
              </Tag>
              {x.note ? <span className="text-cap text-tk-ink-3">{x.note}</span> : null}
            </span>
          ),
        },
        {
          key: "act",
          head: "",
          cell: (x: SideFx) => (
            <span className="flex justify-end gap-1">
              {x.state === "open" ? (
                <Button size="s" onClick={() => move(x.id, "doctor")}>
                  Tell the doctor
                </Button>
              ) : null}
              {x.state !== "settled" ? (
                <Button size="s" tone="ghost" onClick={() => move(x.id, "settled")}>
                  Settled
                </Button>
              ) : null}
            </span>
          ),
        },
      ]}
    />
  );
}

/** Side effects across outpatients: what was reported, how it affects them, and who knows. */
function SideFxTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { w } = useWp();
  const [f, setF] = useState<"all" | SideFx["state"]>("open");
  const rows = w.sideFx.filter((x) => f === "all" || x.state === f);
  return (
    <Panel title="Side effects" count={rows.length}>
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
        <Filters
          label="Show"
          value={f}
          onChange={setF}
          options={[
            { value: "open", label: "Open", n: w.sideFx.filter((x) => x.state === "open").length },
            {
              value: "doctor",
              label: "With the doctor",
              n: w.sideFx.filter((x) => x.state === "doctor").length,
            },
            {
              value: "settled",
              label: "Settled",
              n: w.sideFx.filter((x) => x.state === "settled").length,
            },
            { value: "all", label: "All", n: w.sideFx.length },
          ]}
        />
      </div>
      <div className="mt-2">
        <SideFxGrid rows={rows} onOpen={onOpen} />
      </div>
      <Quiet>
        Recorded in the patient&apos;s words, from refills, course check-ins and calls. No grading
        or advice is shown in the preview: both are signed content on the real page.
      </Quiet>
    </Panel>
  );
}

/** The clinic as it may be shown in a list: a clinic that would name a sensitive diagnosis is not shown. */
const clinicOf = (p: OutPt) => (p.sensitive ? "Clinic not shown" : p.clinic);

type RxState = "ok" | "doctor" | "approved" | "changed" | "none";
/** Where a refill stands with its prescription: allowed, with the doctor, approved, changed, or out of refills. */
const rxState = (c: Chronic): RxState =>
  c.order?.stage === "doctor"
    ? "doctor"
    : c.order?.stage === "approved"
      ? "approved"
      : c.order?.stage === "changed"
        ? "changed"
        : c.rx.left > 0
          ? "ok"
          : "none";
/** Why the refill cannot be handed over yet; none when it can. */
const refillBlock = (c: Chronic) => {
  const r = rxState(c);
  return r === "doctor"
    ? `Waiting for ${c.order!.dr} to approve`
    : r === "none"
      ? "No refills left on the prescription: send an order to the doctor"
      : r === "changed"
        ? `${c.order!.dr} changed the plan: ${c.order!.note ?? "see the note"}`
        : undefined;
};
/** The prescription as one small pill: the Rx mark, then refills left or where the order is. */
function RxCell({ c }: { c: Chronic }) {
  const r = rxState(c);
  const word =
    r === "ok"
      ? `${c.rx.left} left`
      : r === "approved"
        ? "Approved"
        : r === "doctor"
          ? "With doctor"
          : r === "changed"
            ? "Changed"
            : "0 left";
  const who = r === "ok" || r === "none" ? c.rx.by : c.order!.dr;
  const when = r === "ok" || r === "none" ? c.rx.at : (c.order!.decided ?? c.order!.at);
  return (
    <span
      className="flex flex-col items-start gap-0.5"
      title={`${refillBlock(c) ?? (r === "approved" ? "Refill approved" : `${plural(c.rx.left, "refill")} left`)} · ${who} · ${when}`}
    >
      <span
        className={cx(
          "rounded-mark text-cap inline-flex items-stretch overflow-hidden border whitespace-nowrap",
          r === "ok" || r === "approved" ? "border-tk-line" : "border-tk-ink",
        )}
      >
        <span
          className={cx(
            "px-1 font-semibold",
            r === "ok" || r === "approved"
              ? "bg-tk-sunk text-tk-ink-2"
              : "bg-tk-ink text-tk-surface",
          )}
        >
          Rx
        </span>
        <span className={cx("text-tk-ink px-1.5 font-medium", NUM)}>{word}</span>
      </span>
      <span className="text-cap text-tk-ink-3 max-w-32 truncate">{`${who.replace(/^Dr /, "")} · ${when.replace(/^since /, "")}`}</span>
    </span>
  );
}

/** How a pill count reads, as a patient state: well is green, missing amber, not brought has none. */
const READ_TONE: Record<Reading, Health | null> = {
  "Taking it well": "ok",
  "Missing some": "caution",
  "Missing many": "caution",
  "Didn't bring them": null,
};

/** One pill count as a small mark: a tick, one or two bangs, or a question mark. Words sit beside it. */
function CountMark({ r }: { r: Reading }) {
  return (
    <span
      aria-hidden
      className={cx(
        "rounded-mark flex size-5 shrink-0 items-center justify-center",
        READ_TONE[r] ? HEALTH_FILL[READ_TONE[r]!] : "border-tk-line border border-dashed",
      )}
    >
      {r === "Taking it well" ? (
        <CheckIcon className="size-3" />
      ) : r === "Didn't bring them" ? (
        <span className="text-cap text-tk-ink-3 leading-none font-semibold">?</span>
      ) : (
        <span className="text-cap leading-none font-semibold">
          {r === "Missing many" ? "!!" : "!"}
        </span>
      )}
    </span>
  );
}

/** Every refill of one medicine on a timeline, oldest first, ending at the next run-out. */
function RefillStrip({ c }: { c: Chronic }) {
  const vs = c.visits;
  return (
    <div className="overflow-x-auto px-3 py-3">
      <ol
        aria-label={`Refills of ${OP_MEDS[c.med]!.name}, oldest first`}
        className="m-0 flex min-w-max list-none p-0"
      >
        {[...vs.map((v, i) => ({ v, i })), null].map((x, j) => {
          const lastNode = x === null;
          const v = x?.v;
          return (
            <li key={v?.date ?? "next"} className="relative flex w-36 shrink-0 flex-col gap-1 pr-3">
              <span
                className={cx(
                  "text-cap whitespace-nowrap",
                  lastNode ? "text-tk-ink-3" : "text-tk-ink font-semibold",
                  NUM,
                )}
              >
                {lastNode
                  ? c.handed
                    ? "Next: from the prescription"
                    : `Runs out ${c.runsOut}`
                  : v!.date}
              </span>
              <span className="relative flex h-5 items-center">
                {j < vs.length ? (
                  <span
                    aria-hidden
                    className={cx(
                      "absolute top-1/2 right-0 left-5 h-px",
                      j === vs.length - 1
                        ? "border-tk-line-strong border-t border-dashed"
                        : "bg-tk-line-strong",
                    )}
                  />
                ) : null}
                {lastNode ? (
                  <span
                    aria-hidden
                    className="border-tk-line-strong relative size-3 rounded-full border-2 border-dashed"
                  />
                ) : v!.reading ? (
                  <span className="relative">
                    <CountMark r={v!.reading} />
                  </span>
                ) : (
                  <span aria-hidden className="bg-tk-ink-3 relative ml-1 size-3 rounded-full" />
                )}
              </span>
              {lastNode ? (
                <span className="text-cap text-tk-ink-3">{supplyWord(c)}</span>
              ) : (
                <span className="text-cap flex min-w-0 flex-col">
                  <span className="text-tk-ink truncate">{v!.reading ?? "First supply"}</span>
                  <span className={cx("text-tk-ink-3 whitespace-nowrap", NUM)}>
                    {v!.back == null
                      ? `${units(v!.units)} given`
                      : `${v!.back} back of ${v!.units}`}
                  </span>
                  {v!.reading ? (
                    <span className="text-tk-ink-3 truncate">
                      {v!.late ? `${plural(v!.late, "day")} late` : "On time"}
                    </span>
                  ) : null}
                  {v!.why?.length ? (
                    <span className="text-tk-ink-2 truncate" title={v!.why.join(", ")}>
                      {v!.why.join(", ").toLowerCase()}
                    </span>
                  ) : null}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The pill counts as a row of marks, oldest first, with the last one in words. */
function CountTrend({ c, dates }: { c: Chronic; dates?: boolean }) {
  const vs = c.visits.filter((v) => v.reading);
  if (!vs.length) return <span className="text-tk-ink-3">Not counted yet</span>;
  const last = vs.at(-1)!;
  const mark = (r: Reading) => <CountMark r={r} />;
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="flex items-end gap-1">
        {vs.map((v) => (
          <span
            key={v.date}
            title={`${v.date} · ${v.reading}`}
            className="flex flex-col items-center gap-0.5"
          >
            {mark(v.reading!)}
            {dates ? (
              <span className="text-cap text-tk-ink-3 whitespace-nowrap">{v.date}</span>
            ) : null}
          </span>
        ))}
      </span>
      <span className="text-cap whitespace-nowrap">
        <span className="text-tk-ink font-medium">{last.reading}</span>
        {dates ? null : <span className="text-tk-ink-3">{` · ${last.date}`}</span>}
      </span>
      <span className="sr-only">{`Counts, oldest first: ${vs.map((v) => `${v.date} ${v.reading}`).join("; ")}.`}</span>
    </span>
  );
}

/** Days of medicine left as a short bar against a month's supply, with the run-out date. */
function SupplyBar({ c }: { c: Chronic }) {
  const st = rstate(c);
  const left = Math.max(0, Math.min(30, c.daysLeft));
  return (
    <span className="flex min-w-32 flex-col gap-1 whitespace-nowrap">
      <span className="flex items-center gap-1.5">
        {st === "out" ? (
          <Flag tone="caution">{supplyWord(c)}</Flag>
        ) : (
          <span className="text-tk-ink">{supplyWord(c)}</span>
        )}
      </span>
      {c.handed ? null : (
        <span aria-hidden className="bg-tk-sunk rounded-mark flex h-1.5 w-28 overflow-hidden">
          <span
            className={cx(
              "rounded-mark block h-full",
              st === "today" ? FLAG_BAR.caution : "bg-tk-ink-3",
            )}
            style={{ width: `${Math.max(st === "today" ? 4 : 0, (left / 30) * 100)}%` }}
          />
        </span>
      )}
      <span className="text-cap text-tk-ink-3">
        {c.handed ? "Next date from the prescription" : `Runs out ${c.runsOut}`}
      </span>
    </span>
  );
}

type RFilter = "all" | RState | "packed";

function RefillsTab({
  onOpen,
  onRefill,
  f,
  setF,
}: {
  onOpen: (id: string) => void;
  onRefill: (id: string) => void;
  f: RFilter;
  setF: (f: RFilter) => void;
}) {
  const { w, change, say } = useWp();
  const sendOrder = useSendOrder();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const FILTERS: { value: RFilter; label: string; test: (c: Chronic) => boolean }[] = [
    { value: "all", label: "All", test: () => true },
    ...(["out", "today", "week", "later", "done"] as const).map((k) => ({
      value: k,
      label: R_WORD[k],
      test: (c: Chronic) => rstate(c) === k,
    })),
    { value: "packed", label: "Pre-packed", test: (c: Chronic) => !!c.prepacked },
  ];
  const rows = w.chronic
    .filter(FILTERS.find((x) => x.value === f)!.test)
    .filter((c) =>
      `${pt(c.pt).name} ${pt(c.pt).no} ${pt(c.pt).phone} ${OP_MEDS[c.med]!.name}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const dueIds = w.chronic
    .filter((c) => ["out", "today", "week"].includes(rstate(c)))
    .map((c) => c.id);
  const remind = (ids: string[]) => {
    change((x) => x.chronic.filter((c) => ids.includes(c.id)).forEach((c) => (c.reminded = true)));
    say(
      `Reminder SMS queued for ${plural(new Set(ids.map((i) => w.chronic.find((c) => c.id === i)!.pt)).size, "patient")} (sample). Wording and timing are signed in Reminders.`,
    );
  };
  return (
    <Panel
      title="Chronic refills"
      count={rows.length}
      actions={
        <Button
          size="s"
          disabledReason={dueIds.length ? undefined : "No refill is due"}
          onClick={() => remind(dueIds)}
        >
          Remind all due ({dueIds.length})
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
        <Search label="Find a patient, phone or medicine" value={q} onChange={setQ} />
        <Filters
          label="Show"
          value={f}
          onChange={setF}
          options={FILTERS.map((x) => ({ ...x, n: w.chronic.filter(x.test).length }))}
        />
      </div>
      {sel.length ? (
        <div className="bg-tk-sunk rounded-ctl mx-3 mt-2 flex flex-wrap items-center gap-2 px-3 py-1.5">
          <span className={cx("text-ui text-tk-ink font-medium", NUM)}>{sel.length} ticked</span>
          <Button
            size="s"
            onClick={() => {
              change((x) =>
                x.chronic.filter((c) => sel.includes(c.id)).forEach((c) => (c.prepacked = true)),
              );
              say(`${plural(sel.length, "refill")} marked as pre-packed.`);
              setSel([]);
            }}
          >
            Pre-pack
          </Button>
          <Button
            size="s"
            onClick={() => {
              remind(sel);
              setSel([]);
            }}
          >
            Send a reminder
          </Button>
          <Button size="s" tone="ghost" onClick={() => setSel([])}>
            Clear
          </Button>
        </div>
      ) : null}
      <div className="mt-2">
        <Grid
          label="Chronic refills"
          rows={rows}
          rowKey={(c) => c.id}
          group={{
            of: (c) => R_WORD[rstate(c)],
            order: (["out", "today", "week", "later", "done"] as const).map((k) => R_WORD[k]),
          }}
          select={{
            value: sel,
            onChange: setSel,
            name: (c) => `${pt(c.pt).name}, ${OP_MEDS[c.med]!.name}`,
          }}
          expand={(c) => <RefillStrip c={c} />}
          cols={[
            {
              key: "pt",
              head: "Patient",
              sort: (a, b) => pt(a.pt).name.localeCompare(pt(b.pt).name),
              cell: (c) => (
                <PtLink
                  name={pt(c.pt).name}
                  no={pt(c.pt).no}
                  more={
                    <>
                      {clinicOf(pt(c.pt))} ·{" "}
                      <span className="whitespace-nowrap">{pt(c.pt).phone}</span>
                    </>
                  }
                  onOpen={() => onOpen(c.pt)}
                />
              ),
            },
            {
              key: "med",
              head: "Medicine",
              sort: (a, b) => OP_MEDS[a.med]!.name.localeCompare(OP_MEDS[b.med]!.name),
              cell: (c) => <OpMed id={c.med} />,
            },
            {
              key: "left",
              head: "Supply",
              sort: (a, b) => a.daysLeft - b.daysLeft,
              cell: (c) => <SupplyBar c={c} />,
            },
            {
              key: "count",
              head: "Pill counts",
              cell: (c) => <CountTrend c={c} />,
            },
            {
              key: "rx",
              head: "Prescription",
              cell: (c) => <RxCell c={c} />,
            },
            {
              key: "state",
              head: "State",
              cell: (c) => (
                <span className="flex flex-wrap gap-1">
                  <Tag state={c.handed ? "done" : rstate(c) === "later" ? "todo" : "doing"}>
                    {R_WORD[rstate(c)]}
                  </Tag>
                  {c.prepacked ? <Tag state="done">Pre-packed</Tag> : null}
                  {c.reminded ? <Tag>Reminded</Tag> : null}
                </span>
              ),
            },
            {
              key: "act",
              head: "",
              cell: (c) => (
                <span className="flex justify-end gap-1">
                  {!c.handed && rstate(c) !== "later" ? (
                    <Button
                      size="s"
                      tone="ghost"
                      onClick={() =>
                        change((x) => {
                          const y = x.chronic.find((z) => z.id === c.id)!;
                          y.prepacked = !y.prepacked;
                        })
                      }
                    >
                      {c.prepacked ? "Unpack" : "Pre-pack"}
                    </Button>
                  ) : null}
                  {rxState(c) === "none" && !c.handed ? (
                    <Button size="s" onClick={() => sendOrder(c.id)}>
                      Send to the doctor
                    </Button>
                  ) : (
                    <Button
                      size="s"
                      tone={rstate(c) === "out" || rstate(c) === "today" ? "primary" : "secondary"}
                      disabledReason={c.handed ? "Refilled today" : refillBlock(c)}
                      aria-label={`Refill ${OP_MEDS[c.med]!.name} for ${pt(c.pt).name}`}
                      onClick={() => onRefill(c.id)}
                    >
                      Refill
                    </Button>
                  )}
                </span>
              ),
            },
          ]}
        />
      </div>
      <Quiet>
        The run-out date comes from what was handed over and the prescription; the real page works
        it out under a signed rule. Open a row to see every refill and pill count.
      </Quiet>
    </Panel>
  );
}

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** The date of day i (0-based) of a course, from its start such as "Wed 9 Dec". */
const courseDate = (k: CourseLine, i: number) => {
  const m = /^(\w+) (\d+) (\w+)$/.exec(k.started);
  if (!m) return `Day ${i + 1}`;
  const d = Number(m[2]) + i;
  return `${WD[(WD.indexOf(m[1]!) + i) % 7]} ${d} ${m[3]}`;
};
type DayMark = "all" | "some" | "none" | "unknown" | "today" | "ahead";
const dayMark = (k: CourseLine, i: number): DayMark => {
  const last = k.ended ? k.total : k.day - 1;
  if (i >= last) return !k.ended && i === k.day - 1 ? "today" : "ahead";
  const t = k.taken[i];
  return t == null ? "unknown" : t >= k.perDay ? "all" : t > 0 ? "some" : "none";
};
const DAY_WORD: Record<DayMark, string> = {
  all: "All doses taken",
  some: "Some doses missed",
  none: "No doses taken",
  unknown: "Not asked",
  today: "Today",
  ahead: "To come",
};
/** Doses taken against doses known, and days nobody asked about. */
const doseSum = (k: CourseLine) => {
  const last = k.ended ? k.total : k.day - 1;
  const known = k.taken.slice(0, last).filter((t): t is number => t != null);
  return {
    taken: known.reduce((a, b) => a + b, 0),
    of: known.length * k.perDay,
    unknown: Array.from({ length: last }, (_, i) => k.taken[i]).filter((t) => t == null).length,
  };
};

/** One course day as a small mark: a tick, a bang, a cross, a question mark, or empty. */
function DayDot({ k, i }: { k: CourseLine; i: number }) {
  const m = dayMark(k, i);
  const t = k.taken[i];
  return (
    <span
      aria-hidden
      className={cx(
        "rounded-mark flex size-5 items-center justify-center",
        m === "all"
          ? HEALTH_FILL.ok
          : m === "some" || m === "none"
            ? HEALTH_FILL.caution
            : m === "unknown"
              ? "border-tk-line-strong text-tk-ink-3 border border-dashed"
              : m === "today"
                ? "border-tk-ink border-2"
                : "border-tk-line border",
      )}
    >
      {m === "all" ? (
        <CheckIcon className="size-3" />
      ) : m === "some" ? (
        <span className={cx("text-cap leading-none font-semibold", NUM)}>{t}</span>
      ) : m === "none" ? (
        <XIcon className="size-3" />
      ) : m === "unknown" ? (
        <span className="text-cap leading-none font-semibold">?</span>
      ) : null}
    </span>
  );
}

/** A course day by day: whether each day's doses were taken, as the patient said, then the total. */
function CourseStrip({ k }: { k: CourseLine }) {
  const sum = doseSum(k);
  return (
    <span className="flex flex-col items-start gap-1">
      <ol aria-label="Course days" className="m-0 flex list-none flex-wrap gap-1 p-0">
        {Array.from({ length: k.total }, (_, i) => {
          const m = dayMark(k, i);
          const t = k.taken[i];
          const tip = `Day ${i + 1} · ${courseDate(k, i)} · ${
            m === "all" || m === "some" || m === "none"
              ? `${t} of ${k.perDay} doses, as the patient said`
              : DAY_WORD[m]
          }`;
          return (
            <li key={i} title={tip} className="flex flex-col items-center gap-0.5">
              <DayDot k={k} i={i} />
              <span
                className={cx(
                  "text-cap leading-none",
                  m === "today" ? "text-tk-ink font-semibold" : "text-tk-ink-3",
                  NUM,
                )}
              >
                {`D${i + 1}`}
              </span>
              <span className="sr-only">{tip}</span>
            </li>
          );
        })}
      </ol>
      <span className={cx("text-cap whitespace-nowrap", NUM)}>
        {sum.of ? (
          <span className="text-tk-ink font-medium">{`${sum.taken} of ${sum.of} doses taken`}</span>
        ) : (
          <span className="text-tk-ink-3">No doses recorded yet</span>
        )}
        {sum.unknown ? (
          <span className="text-tk-ink-3">{` · ${plural(sum.unknown, "day")} not asked`}</span>
        ) : null}
      </span>
    </span>
  );
}

/** What the marks on a course strip mean. */
function DayKey() {
  const items: [string, ReactNode][] = [
    ["All taken", <CheckIcon key="a" className="size-3" />],
    [
      "Some missed: number taken",
      <span key="s" className="text-cap font-semibold">
        1
      </span>,
    ],
    ["None taken", <XIcon key="n" className="size-3" />],
  ];
  return (
    <ul
      aria-label="Key"
      className="text-cap text-tk-ink-3 m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0"
    >
      {items.map(([t, icon], i) => (
        <li key={t} className="flex items-center gap-1">
          <span
            aria-hidden
            className={cx(
              "rounded-mark flex size-4 items-center justify-center",
              i === 0 ? HEALTH_FILL.ok : HEALTH_FILL.caution,
            )}
          >
            {icon}
          </span>
          {t}
        </li>
      ))}
      <li className="flex items-center gap-1">
        <span
          aria-hidden
          className="border-tk-line-strong rounded-mark text-cap flex size-4 items-center justify-center border border-dashed font-semibold"
        >
          ?
        </span>
        Not asked
      </li>
      <li className="flex items-center gap-1">
        <span aria-hidden className="border-tk-ink rounded-mark size-4 border-2" />
        Today
      </li>
      <li>As the patient said, at check-ins</li>
    </ul>
  );
}

function ChecksList({ k }: { k: CourseLine }) {
  return k.checks.length ? (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {[...k.checks].reverse().map((c, i) => (
        <li key={i} className="text-cap text-tk-ink-2">
          <span className="text-tk-ink font-medium">
            {c.reached && c.reached !== "Reached" ? `${c.reached}: not reached` : c.going}
          </span>
          {c.missed ? ` · ${plural(c.missed, "dose")} missed` : ""}
          {c.se.length ? ` · ${c.se.join(", ")}` : ""}
          <span className="text-tk-ink-3">
            {" "}
            · {c.how} · {c.date} · {c.by}
          </span>
        </li>
      ))}
    </ul>
  ) : (
    <span className="text-cap text-tk-ink-3">No check-in yet.</span>
  );
}

function CoursesTab({
  onOpen,
  onCheck,
}: {
  onOpen: (id: string) => void;
  onCheck: (id: string) => void;
}) {
  const { w } = useWp();
  const [f, setF] = useState<"all" | "due" | "running" | "ended">("all");
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const FILTERS = [
    { value: "all" as const, label: "All", test: () => true },
    { value: "due" as const, label: "Check-in due", test: (k: CourseLine) => k.due && !k.ended },
    { value: "running" as const, label: "Running", test: (k: CourseLine) => !k.ended },
    { value: "ended" as const, label: "Ended", test: (k: CourseLine) => !!k.ended },
  ];
  const rows = w.courses.filter(FILTERS.find((x) => x.value === f)!.test);
  return (
    <Panel title="Short courses" count={rows.length}>
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
        <Filters
          label="Show"
          value={f}
          onChange={setF}
          options={FILTERS.map((x) => ({ ...x, n: w.courses.filter(x.test).length }))}
        />
        <span className="ml-auto">
          <DayKey />
        </span>
      </div>
      <div className="mt-2">
        <Grid
          label="Short courses"
          rows={rows}
          rowKey={(k) => k.id}
          expand={(k) => <ChecksList k={k} />}
          cols={[
            {
              key: "pt",
              head: "Patient",
              sort: (a, b) => pt(a.pt).name.localeCompare(pt(b.pt).name),
              cell: (k) => (
                <PtLink
                  name={pt(k.pt).name}
                  no={pt(k.pt).no}
                  more={clinicOf(pt(k.pt))}
                  onOpen={() => onOpen(k.pt)}
                />
              ),
            },
            {
              key: "med",
              head: "Medicine",
              cell: (k) => (
                <span className="flex flex-col">
                  <OpMed id={k.med} />
                  <span className="text-cap text-tk-ink-3">
                    {units(k.units)} from {k.started}
                  </span>
                </span>
              ),
            },
            { key: "strip", head: "Doses, day by day", cell: (k) => <CourseStrip k={k} /> },
            {
              key: "last",
              head: "Last check-in",
              cell: (k) => {
                const c = k.checks.at(-1);
                return c ? (
                  <span className="flex flex-col">
                    <span className="text-tk-ink">
                      {c.going}
                      {c.missed ? ` · ${c.missed} missed` : ""}
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      {c.how} · {c.date}
                      {c.se.length ? ` · ${c.se.join(", ")}` : ""}
                    </span>
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None yet</span>
                );
              },
            },
            {
              key: "state",
              head: "State",
              cell: (k) => (
                <Tag state={k.ended ? "done" : k.due ? "doing" : "todo"}>{courseWord(k)}</Tag>
              ),
            },
            {
              key: "act",
              head: "",
              cell: (k) => (
                <Button
                  size="s"
                  tone={k.due && !k.ended ? "primary" : "secondary"}
                  icon={<PhoneIcon {...ICON} className="size-3.5" />}
                  disabledReason={k.ended ? "The course has ended" : undefined}
                  className="whitespace-nowrap"
                  onClick={() => onCheck(k.id)}
                >
                  Check in
                </Button>
              ),
            },
          ]}
        />
      </div>
      <Quiet>
        Courses show here when a medicine on the signed list is handed over. When each check-in is
        due is a signed rule; these rows are samples.
      </Quiet>
    </Panel>
  );
}

function CountsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { w } = useWp();
  const [f, setF] = useState<"all" | Reading | "none">("all");
  const [why, setWhy] = useState<MissWhy | null>(null);
  const pt = (id: string) => w.outpts.find((p) => p.id === id)!;
  const words: (Reading | "none")[] = [...READINGS, "Didn't bring them", "none"];
  const test = (c: Chronic, x: Reading | "none" | "all") =>
    x === "all" || (x === "none" ? !lastCount(c) : lastCount(c)?.reading === x);
  /** Every reason given at any count, so a pattern shows across refills. */
  const whys = (c: Chronic) => [...new Set(c.visits.flatMap((v) => v.why ?? []))];
  const rows = w.chronic.filter((c) => test(c, f) && (!why || whys(c).includes(why)));
  const reasons = MISS_WHY.map((r) => ({
    r,
    n: w.chronic.filter((c) => whys(c).includes(r)).length,
  })).filter((x) => x.n);
  return (
    <>
      <section
        aria-label="Pill counts at the last refill"
        className="border-tk-line rounded-ctl flex flex-col gap-2.5 border p-4"
      >
        <h2 className="text-cap text-tk-ink-3 m-0 font-medium">
          Pill counts · at the last refill · as read by the pharmacist
        </h2>
        <p className={cx("m-0 flex items-baseline gap-2", NUM)}>
          <span className="text-title text-tk-ink font-semibold">
            {w.chronic.filter((c) => test(c, "Taking it well")).length}
          </span>
          <span className="text-ui text-tk-ink-3">{`of ${plural(w.chronic.length, "refill")} read as taking it well`}</span>
        </p>
        <span aria-hidden className="flex h-2 w-full gap-0.5">
          {words.map((x) => {
            const n = w.chronic.filter((c) => test(c, x)).length;
            const tone = x === "none" ? null : READ_TONE[x];
            return n ? (
              <span
                key={x}
                className={cx(
                  "rounded-mark ease-tk block h-full transition-opacity duration-150 motion-reduce:transition-none",
                  tone ? FLAG_BAR[tone] : "bg-tk-line-strong",
                  x === "Missing many" && "opacity-100",
                  x === "Missing some" && "opacity-60",
                  f !== "all" && f !== x && "opacity-30",
                )}
                style={{ width: `${(n / Math.max(1, w.chronic.length)) * 100}%` }}
              />
            ) : null;
          })}
        </span>
        <ul aria-label="Readings" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {words.map((x) => {
            const n = w.chronic.filter((c) => test(c, x)).length;
            const tone = x === "none" ? null : READ_TONE[x];
            return (
              <li key={x}>
                <button
                  type="button"
                  aria-pressed={f === x}
                  disabled={!n}
                  onClick={() => setF(f === x ? "all" : x)}
                  className={cx(
                    "rounded-ctl text-ui ease-tk inline-flex items-center gap-1.5 border px-2 py-1 transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline-tk-accent focus-visible:outline-2 focus-visible:outline-offset-2",
                    "disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent",
                    f === x ? "border-tk-ink bg-tk-sunk" : "border-tk-line hover:bg-tk-hover",
                  )}
                >
                  <span
                    aria-hidden
                    className={cx(
                      "rounded-mark size-2.5 shrink-0",
                      tone ? FLAG_BAR[tone] : "bg-tk-line-strong",
                      x === "Missing some" && "opacity-60",
                    )}
                  />
                  <b className={cx("text-tk-ink font-semibold", NUM)}>{n}</b>
                  <span className="text-tk-ink-2">
                    {x === "none" ? "not counted yet" : x.toLowerCase()}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {reasons.length ? (
          <div className="border-tk-line flex flex-col gap-1.5 border-t pt-2.5">
            <h3 className="text-cap text-tk-ink-3 m-0 font-medium">
              Why doses were missed · as the patient said
            </h3>
            <ul aria-label="Reasons" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {reasons.map(({ r, n }) => (
                <li key={r}>
                  <button
                    type="button"
                    aria-pressed={why === r}
                    onClick={() => setWhy(why === r ? null : r)}
                    className={cx(
                      "rounded-ctl text-ui ease-tk inline-flex items-center gap-1.5 border px-2 py-1 transition-colors duration-150 motion-reduce:transition-none",
                      "focus-visible:outline-tk-accent focus-visible:outline-2 focus-visible:outline-offset-2",
                      why === r ? "border-tk-ink bg-tk-sunk" : "border-tk-line hover:bg-tk-hover",
                    )}
                  >
                    <b className={cx("text-tk-ink font-semibold", NUM)}>{n}</b>
                    <span className="text-tk-ink-2">{r.toLowerCase()}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
      <Panel
        title="Adherence"
        count={rows.length}
        actions={
          f !== "all" || why ? (
            <Button
              size="s"
              tone="ghost"
              onClick={() => {
                setF("all");
                setWhy(null);
              }}
            >
              Show all
            </Button>
          ) : undefined
        }
      >
        <Grid
          label="Pill counts"
          rows={rows}
          rowKey={(c) => c.id}
          expand={(c) => <RefillStrip c={c} />}
          cols={[
            {
              key: "pt",
              head: "Patient",
              sort: (a, b) => pt(a.pt).name.localeCompare(pt(b.pt).name),
              cell: (c) => (
                <PtLink
                  name={pt(c.pt).name}
                  no={pt(c.pt).no}
                  more={clinicOf(pt(c.pt))}
                  onOpen={() => onOpen(c.pt)}
                />
              ),
            },
            { key: "med", head: "Medicine", cell: (c) => <OpMed id={c.med} /> },
            {
              key: "counts",
              head: "Counts, oldest first",
              cell: (c) => <CountTrend c={c} dates />,
            },
            {
              key: "timing",
              head: "Refills",
              cell: (c) => <span className="whitespace-nowrap">{timing(c)}</span>,
            },
            {
              key: "why",
              head: "Why missed",
              cell: (c) =>
                whys(c).length ? (
                  <span className="flex flex-wrap gap-1">
                    {whys(c).map((r) => (
                      <Tag key={r}>{r}</Tag>
                    ))}
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None given</span>
                ),
            },
            {
              key: "note",
              head: "Last follow-up note",
              cell: (c) => {
                const n = (w.opNotes[c.pt] ?? []).at(-1);
                return n ? (
                  <span className="flex flex-col">
                    <span className="text-tk-ink">{n.t}</span>
                    <span className="text-cap text-tk-ink-3">
                      {n.at} · {n.by}
                    </span>
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None</span>
                );
              },
            },
          ]}
        />
        <Quiet>
          The pharmacist records a word at each count. The real page also reads the count against
          signed adherence bands, with what to do for each; neither the bands nor the advice is
          shown in the preview.
        </Quiet>
      </Panel>
    </>
  );
}

type PFilter = "all" | "out" | "due" | "course" | "ok";

function PatientsTab({ onOpen }: { onOpen: (id: string) => void }) {
  const { w } = useWp();
  const [q, setQ] = useState("");
  const [f, setF] = useState<PFilter>("all");
  const stateOf = (id: string): Exclude<PFilter, "all"> => {
    const ch = w.chronic.filter((c) => c.pt === id).map(rstate);
    if (ch.includes("out")) return "out";
    if (ch.includes("today") || ch.includes("week")) return "due";
    if (w.courses.some((k) => k.pt === id && !k.ended)) return "course";
    return "ok";
  };
  const P_WORD = {
    out: "Missed refill",
    due: "Refill due",
    course: "On a course",
    ok: "Up to date",
  };
  const rows = w.outpts
    .filter((p) => f === "all" || stateOf(p.id) === f)
    .filter((p) =>
      `${p.name} ${p.no} ${p.phone} ${p.sensitive ? "" : `${p.conds.join(" ")} ${p.clinic}`}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  const medsOf = (id: string) => [
    ...w.chronic.filter((c) => c.pt === id).map((c) => OP_MEDS[c.med]!.name),
    ...w.courses.filter((k) => k.pt === id).map((k) => OP_MEDS[k.med]!.name),
  ];
  return (
    <Panel title="Follow-up register" count={rows.length}>
      <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
        <Search label="Name, condition, clinic or phone" value={q} onChange={setQ} />
        <Filters
          label="Show"
          value={f}
          onChange={setF}
          options={(["all", "out", "due", "course", "ok"] as const).map((x) => ({
            value: x,
            label: x === "all" ? "All" : P_WORD[x],
            n: x === "all" ? w.outpts.length : w.outpts.filter((p) => stateOf(p.id) === x).length,
          }))}
        />
      </div>
      <div className="mt-2">
        <Grid
          label="Follow-up register"
          rows={rows}
          rowKey={(p) => p.id}
          empty="No patient matches."
          cols={[
            {
              key: "pt",
              head: "Patient",
              sort: (a, b) => a.name.localeCompare(b.name),
              cell: (p) => (
                <PtLink
                  name={p.name}
                  no={p.no}
                  more={`${p.sex} · ${p.age} y`}
                  onOpen={() => onOpen(p.id)}
                />
              ),
            },
            {
              key: "clinic",
              head: "Clinic",
              sort: (a, b) => a.clinic.localeCompare(b.clinic),
              cell: (p) => clinicOf(p),
            },
            {
              key: "conds",
              head: "Diagnosis",
              cell: (p) => (
                <HiddenDx
                  dx={p.conds.join(", ")}
                  who={p.name}
                  sensitive={p.sensitive}
                  where="Outpatients"
                />
              ),
            },
            { key: "meds", head: "Medicines", cell: (p) => medsOf(p.id).join(", ") },
            {
              key: "phone",
              head: "Phone",
              cell: (p) => <span className={cx("whitespace-nowrap", NUM)}>{p.phone}</span>,
            },
            {
              key: "state",
              head: "State",
              sort: (a, b) => stateOf(a.id).localeCompare(stateOf(b.id)),
              cell: (p) => {
                const k = stateOf(p.id);
                return (
                  <span className="flex flex-wrap gap-1">
                    <Tag state={k === "ok" ? "done" : k === "course" ? "todo" : "doing"}>
                      {P_WORD[k]}
                    </Tag>
                    {p.stable ? <Label>Multi-month</Label> : null}
                  </span>
                );
              },
            },
          ]}
        />
      </div>
    </Panel>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A sortable day number from a demo date such as "10 Nov", "Thu 10 Dec" or "Today". */
const dayKey = (d: string) => {
  if (/^Today/.test(d)) return 11 * 31 + 11;
  const m = /(\d+) (\w{3})/.exec(d);
  return m ? MONTHS.indexOf(m[2]!) * 31 + Number(m[1]) : 0;
};
const rxNo = (id: string) => `OP-RX-${id.toUpperCase()}`;

/** The prescription as a document: who it is for, the line as written, refills, the signature, and every supply. */
function OpRxDialog({
  pt,
  c,
  k,
  onClose,
}: {
  pt: OutPt;
  c?: Chronic;
  k?: CourseLine;
  onClose: () => void;
}) {
  const sig = (c ?? k)!.sig;
  const m = OP_MEDS[(c ?? k)!.med]!;
  const by = c ? (c.order?.stage === "approved" ? c.order.dr : c.rx.by) : "Dr Mukasa";
  const at = c ? c.rx.at : k!.started;
  const qty = c ? c.visits.at(-1)!.units : k!.units;
  return (
    <FormDialog open wide onClose={onClose} title={`Prescription ${rxNo((c ?? k)!.id)}`}>
      <article className="border-tk-line rounded-ctl flex flex-col border">
        <header className="border-tk-line flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
          <span className="flex flex-col">
            <span className="text-ui text-tk-ink font-semibold">{HOSPITAL}</span>
            <span className="text-cap text-tk-ink-3">
              {c
                ? "Outpatient prescription · chronic, with refills"
                : "Outpatient prescription · short course"}
            </span>
          </span>
          <span className="text-cap text-tk-ink-2 flex flex-col items-end">
            <Code>{rxNo((c ?? k)!.id)}</Code>
            <span>{`Signed ${at}`}</span>
          </span>
        </header>
        <dl className="border-tk-line m-0 grid grid-cols-2 gap-x-4 gap-y-2 border-b px-4 py-3 @2xl:grid-cols-4">
          {(
            [
              ["Patient", pt.name],
              ["Number", <Code key="n">{pt.no}</Code>],
              ["Sex · age", `${pt.sex} · ${pt.age} y`],
              [
                "Diagnosis",
                <HiddenDx
                  key="d"
                  dx={pt.conds.join(", ")}
                  who={pt.name}
                  sensitive={pt.sensitive}
                  where="Outpatients · prescription"
                />,
              ],
            ] as const
          ).map(([t, v]) => (
            <div key={t} className="flex min-w-0 flex-col">
              <dt className="text-cap text-tk-ink-3">{t}</dt>
              <dd className="text-ui text-tk-ink m-0">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-1 px-4 py-3">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-tk-ink-3 text-ui font-semibold">Rx</span>
            <span className="text-head text-tk-ink font-semibold">{m.name}</span>
            <span className="text-ui text-tk-ink-2">{`${sig.strength} ${m.form}`}</span>
          </span>
          <span className="text-ui text-tk-ink">{`${sig.dose} ${sig.freq}, by mouth`}</span>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {`${sig.days} days a supply · ${units(qty)} a supply`}
            {c
              ? ` · ${plural(sig.of ?? 0, "refill")} allowed · ${c.rx.left} left`
              : " · no refills"}
          </span>
          {c?.order ? (
            <span className="mt-1 flex flex-wrap items-center gap-2">
              <RxCell c={c} />
              {c.order.note ? <span className="text-cap text-tk-ink-2">{c.order.note}</span> : null}
            </span>
          ) : null}
        </div>
        <div className="border-tk-line flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5">
          <span className="text-cap text-tk-ink-2">{`Signed by ${by} · electronic signature`}</span>
          <span className="text-cap text-tk-ink-3">
            Standard regimen, assumed signed for the preview; not CSO-signed
          </span>
        </div>
      </article>
      <Sub>{c ? "Supplies handed over" : "Course check-ins"}</Sub>
      {c ? <RefillStrip c={c} /> : <ChecksList k={k!} />}
    </FormDialog>
  );
}

/** One prescription as a card: the line as written, who signed it, what is left, and the next action. */
function RxCard({
  pt,
  c,
  k,
  onView,
  onRefill,
  onCheck,
}: {
  pt: OutPt;
  c?: Chronic;
  k?: CourseLine;
  onView: () => void;
  onRefill: (id: string) => void;
  onCheck: (id: string) => void;
}) {
  const sendOrder = useSendOrder();
  const x = (c ?? k)!;
  const m = OP_MEDS[x.med]!;
  return (
    <li className="border-tk-line rounded-ctl bg-tk-surface flex min-w-0 flex-col border">
      <div className="flex items-start gap-3 px-4 pt-3.5 pb-3">
        <span
          aria-hidden
          className="bg-tk-sunk text-tk-ink-2 rounded-mark text-cap flex size-8 shrink-0 items-center justify-center font-semibold"
        >
          Rx
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-ui text-tk-ink font-semibold">{m.name}</span>
            <span className="text-cap text-tk-ink-3">{`${x.sig.strength} ${m.form}`}</span>
          </span>
          <span className="text-head text-tk-ink font-semibold">{`${x.sig.dose} ${x.sig.freq}`}</span>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {c
              ? `Chronic · ${x.sig.days} days a supply · ${units(c.visits.at(-1)!.units)}`
              : `Short course · ${x.sig.days} days · ${units(k!.units)}`}
          </span>
        </span>
        {c ? (
          <RxCell c={c} />
        ) : (
          <Tag state={k!.ended ? "done" : k!.due ? "doing" : "todo"}>{courseWord(k!)}</Tag>
        )}
      </div>
      <div className="border-tk-line grid grid-cols-2 gap-x-4 gap-y-2 border-t px-4 py-3">
        {c ? (
          <>
            <SupplyBar c={c} />
            <CountTrend c={c} />
          </>
        ) : (
          <span className="col-span-2">
            <CourseStrip k={k!} />
          </span>
        )}
      </div>
      <div className="border-tk-line mt-auto flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2">
        <span className="text-cap text-tk-ink-3 truncate">
          {c ? `Signed ${c.rx.at} · ${c.rx.by}` : `Started ${k!.started}`}
        </span>
        <span className="flex gap-1">
          <Button size="s" tone="ghost" onClick={onView}>
            View prescription
          </Button>
          {c ? (
            rxState(c) === "none" && !c.handed ? (
              <Button size="s" onClick={() => sendOrder(c.id)}>
                Send to the doctor
              </Button>
            ) : (
              <Button
                size="s"
                tone={rstate(c) === "out" || rstate(c) === "today" ? "primary" : "secondary"}
                disabledReason={c.handed ? "Refilled today" : refillBlock(c)}
                aria-label={`Refill ${m.name} for ${pt.name}`}
                onClick={() => onRefill(c.id)}
              >
                Refill
              </Button>
            )
          ) : (
            <Button
              size="s"
              tone={k!.due && !k!.ended ? "primary" : "secondary"}
              icon={<PhoneIcon {...ICON} className="size-3.5" />}
              disabledReason={k!.ended ? "The course has ended" : undefined}
              className="whitespace-nowrap"
              onClick={() => onCheck(k!.id)}
            >
              Check in
            </Button>
          )}
        </span>
      </div>
    </li>
  );
}

type RecView = "history" | "fx" | "sms" | "notes" | "activity";

function OutpatientRecord({
  id,
  onRefill,
  onCheck,
}: {
  id: string;
  onRefill: (id: string) => void;
  onCheck: (id: string) => void;
}) {
  const { w, change, me } = useWp();
  const p = w.outpts.find((x) => x.id === id)!;
  const chronic = [...w.chronic.filter((c) => c.pt === id)].sort((a, b) => a.daysLeft - b.daysLeft);
  const courses = w.courses.filter((k) => k.pt === id);
  const fxRows = w.sideFx.filter((x) => x.pt === id);
  const notes = w.opNotes[id] ?? [];
  const [fxOpen, setFxOpen] = useState(false);
  const [rx, setRx] = useState<string | null>(null);
  const [tab, setTab] = useState<RecView>("history");
  const sms = useSms();
  const smsRows = w.opSms.filter((m) => m.pt === id);
  const next =
    chronic.find(
      (c) => !c.handed && (rstate(c) === "out" || rstate(c) === "today") && !refillBlock(c),
    ) ?? null;
  const due = courses.find((k) => k.due && !k.ended) ?? null;
  type Ev = { at: string; t: string; d: string; kind: string };
  const events: Ev[] = [
    ...chronic.flatMap((c) =>
      c.visits.map((v) => ({
        at: v.date,
        kind: "Refill",
        t: `${units(v.units)} of ${OP_MEDS[c.med]!.name} handed over`,
        d: [v.reading, v.why?.length ? `why: ${v.why.join(", ").toLowerCase()}` : "", v.by]
          .filter(Boolean)
          .join(" · "),
      })),
    ),
    ...chronic
      .filter((c) => c.order)
      .map((c) => ({
        at: c.order!.decided ?? c.order!.at,
        kind: "Order",
        t: `Refill order for ${OP_MEDS[c.med]!.name}: ${c.order!.stage === "doctor" ? "sent to" : c.order!.stage === "approved" ? "approved by" : "changed by"} ${c.order!.dr}`,
        d: c.order!.note ?? `Via ${c.order!.via}`,
      })),
    ...courses.flatMap((k) =>
      k.checks.map((ch) => ({
        at: ch.date,
        kind: "Check-in",
        t: `${OP_MEDS[k.med]!.name}: ${ch.reached && ch.reached !== "Reached" ? ch.reached.toLowerCase() : ch.going.toLowerCase()}`,
        d: [ch.how, ch.missed ? `${plural(ch.missed, "dose")} missed` : "", ch.se.join(", "), ch.by]
          .filter(Boolean)
          .join(" · "),
      })),
    ),
    ...fxRows.map((x) => ({
      at: x.at,
      kind: "Side effect",
      t: `${x.what} on ${OP_MEDS[x.med]!.name}`,
      d: `${x.how} · ${FX_STATE[x.state]} · ${x.by}`,
    })),
    ...notes.map((n) => ({ at: n.at, kind: "Note", t: n.t, d: n.by })),
  ].sort((a, b) => dayKey(b.at) - dayKey(a.at));
  const facts: [ReactNode, string, ReactNode][] = [
    [
      <StethoscopeIcon key="i" {...ICON} className="size-3.5" />,
      "Diagnosis",
      <HiddenDx
        key="d"
        dx={p.conds.join(", ")}
        who={p.name}
        sensitive={p.sensitive}
        where="Outpatients"
      />,
    ],
    [
      <HospitalIcon key="i" {...ICON} className="size-3.5" />,
      "Clinic",
      p.sensitive ? (
        <HiddenDx key="c" dx={p.clinic} who={p.name} sensitive where="Outpatients" what="clinic" />
      ) : (
        p.clinic
      ),
    ],
    [<PhoneIcon key="i" {...ICON} className="size-3.5" />, "Phone", p.phone],
    [
      <UserIcon key="i" {...ICON} className="size-3.5" />,
      "Multi-month · SMS",
      `${p.stable ? "Stable" : "Not recorded"} · ${p.noSms ? "No SMS" : "SMS reminders on"}`,
    ],
  ];
  const openRx = rx ? (chronic.find((c) => c.id === rx) ?? courses.find((k) => k.id === rx)) : null;
  return (
    <>
      <section
        aria-label={`${p.name}: summary`}
        className="border-tk-line rounded-ctl flex flex-col border"
      >
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3.5 pb-3">
          <Avatar name={p.name} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex flex-wrap items-center gap-2">
              <h2 className="text-title text-tk-ink m-0 font-semibold">{p.name}</h2>
              {p.sensitive ? <Label>Sensitive record</Label> : null}
              {p.stable ? <Label>Stable: multi-month refills</Label> : null}
            </span>
            <span className="text-ui text-tk-ink-2">
              <Code>{p.no}</Code> · {p.sex} · {p.age} y ·{" "}
              {`${plural(chronic.length + courses.length, "prescription")}`}
            </span>
          </span>
          <span className="flex w-full flex-wrap gap-1.5 @2xl:w-auto">
            <Button
              size="s"
              tone="ghost"
              disabledReason={
                p.noSms
                  ? `No SMS: ${p.noSms}`
                  : chronic.length || courses.length
                    ? undefined
                    : "Nothing to remind about"
              }
              onClick={() =>
                sms(
                  id,
                  chronic[0]
                    ? rstate(chronic[0]) === "out"
                      ? "Missed refill"
                      : "Refill due"
                    : "Course check-in",
                  chronic[0] ? chronic.map((c) => c.id) : courses.map((k) => k.id),
                  true,
                )
              }
            >
              Send a reminder
            </Button>
            <Button size="s" onClick={() => setFxOpen(true)}>
              Record a side effect
            </Button>
            {next ? (
              <Button size="s" tone="primary" onClick={() => onRefill(next.id)}>
                {`Refill ${OP_MEDS[next.med]!.name}`}
              </Button>
            ) : due ? (
              <Button
                size="s"
                tone="primary"
                icon={<PhoneIcon {...ICON} className="size-3.5" />}
                onClick={() => onCheck(due.id)}
              >
                Check in
              </Button>
            ) : null}
          </span>
        </header>
        <dl className="border-tk-line m-0 grid grid-cols-1 gap-x-6 gap-y-2.5 border-t px-4 py-3 @xl:grid-cols-2 @4xl:grid-cols-4">
          {facts.map(([icon, k, v]) => (
            <div key={k} className="flex min-w-0 items-start gap-2">
              <span className="text-tk-ink-3 mt-0.5 flex shrink-0">{icon}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <dt className="text-cap text-tk-ink-3">{k}</dt>
                <dd className="text-ui text-tk-ink m-0">{v}</dd>
              </span>
            </div>
          ))}
        </dl>
      </section>
      <section aria-label="Prescriptions" className="flex flex-col gap-2">
        <h2 className="text-ui text-tk-ink m-0 flex items-baseline gap-2 font-semibold">
          Prescriptions
          <span className={cx("text-cap text-tk-ink-3 font-normal", NUM)}>
            {`${chronic.length} chronic · ${courses.length} short ${courses.length === 1 ? "course" : "courses"} · soonest to run out first`}
          </span>
        </h2>
        <ul className="m-0 grid list-none gap-3 p-0 @3xl:grid-cols-2">
          {chronic.map((c) => (
            <RxCard
              key={c.id}
              pt={p}
              c={c}
              onView={() => setRx(c.id)}
              onRefill={onRefill}
              onCheck={onCheck}
            />
          ))}
          {courses.map((k) => (
            <RxCard
              key={k.id}
              pt={p}
              k={k}
              onView={() => setRx(k.id)}
              onRefill={onRefill}
              onCheck={onCheck}
            />
          ))}
        </ul>
      </section>
      <IxPanel pt={id} />
      <Views
        label="Record views"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "history", label: "Refills and counts" },
          { value: "fx", label: "Side effects", count: fxRows.length },
          { value: "sms", label: "SMS", count: smsRows.length },
          { value: "notes", label: "Counselling", count: notes.length },
          { value: "activity", label: "Activity", count: events.length },
        ]}
      />
      {tab === "history" ? (
        <div className="flex flex-col gap-3">
          {chronic.map((c) => (
            <Panel key={c.id} title={OP_MEDS[c.med]!.name} aside={timing(c)}>
              <RefillStrip c={c} />
            </Panel>
          ))}
          {courses.map((k) => (
            <Panel
              key={k.id}
              title={OP_MEDS[k.med]!.name}
              aside={`Short course from ${k.started}`}
              pad
            >
              <ChecksList k={k} />
            </Panel>
          ))}
        </div>
      ) : tab === "fx" ? (
        <Panel
          title="Side effects"
          count={fxRows.length}
          actions={
            <Button size="s" onClick={() => setFxOpen(true)}>
              Record a side effect
            </Button>
          }
        >
          <SideFxGrid rows={fxRows} />
        </Panel>
      ) : tab === "sms" ? (
        <Panel
          title="SMS reminders"
          count={smsRows.length}
          aside={p.noSms ? `No SMS: ${p.noSms}` : undefined}
        >
          <SmsGrid rows={smsRows} />
        </Panel>
      ) : tab === "notes" ? (
        <NotesPanel
          title="Counselling and follow-up"
          quick={[
            "Counselled on adherence",
            "Discussed side effects",
            "Treatment supporter named",
            "Referred to the clinician",
            "Moved to multi-month refills",
          ]}
          notes={notes}
          empty="No notes yet."
          onAdd={(t) =>
            change((x) => {
              (x.opNotes[id] ??= []).push({ t, at: TODAY, by: me });
            })
          }
        />
      ) : (
        <Panel title="Activity" count={events.length}>
          <ol
            aria-label="Activity, newest first"
            className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
          >
            {events.map((ev, i) => (
              <li
                key={i}
                className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 px-4 py-2.5 @2xl:grid-cols-[6rem_7rem_minmax(0,1fr)]"
              >
                <span className={cx("text-cap text-tk-ink-2 whitespace-nowrap", NUM)}>{ev.at}</span>
                <span className="hidden @2xl:block">
                  <Tag>{ev.kind}</Tag>
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-ui text-tk-ink">{ev.t}</span>
                  <span className="text-cap text-tk-ink-3">{ev.d}</span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      )}
      {fxOpen ? <SideFxDialog pt={id} onClose={() => setFxOpen(false)} /> : null}
      {openRx ? (
        <OpRxDialog
          pt={p}
          c={"rx" in openRx ? openRx : undefined}
          k={"rx" in openRx ? undefined : openRx}
          onClose={() => setRx(null)}
        />
      ) : null}
    </>
  );
}

function RefillDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { w, change, say, me } = useWp();
  const c = w.chronic.find((x) => x.id === id)!;
  const p = w.outpts.find((x) => x.id === c.pt)!;
  const last = c.visits.at(-1)!;
  const have = w.opStock[c.med] ?? 0;
  const [back, setBack] = useState("");
  const [none, setNone] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const [n, setN] = useState(last.units);
  const [why, setWhy] = useState<MissWhy[]>([]);
  const [fx, setFx] = useState("");
  const [fxHow, setFxHow] = useState<(typeof FX_HOW)[number] | null>(null);
  const [ix, setIx] = useState<Record<string, (typeof IX_HOW)[number]>>({});
  const ixOpen = ixFor(w, c.pt).hits.filter((x) => !w.ixAck[x.key] && !ix[x.key]);
  const missed = reading === "Missing some" || reading === "Missing many";
  const missing = ixOpen.length
    ? "Review the interaction flag first"
    : !none && back.trim() === ""
      ? "Type the count, or tick that they didn't bring them"
      : !none && !reading
        ? "Record how the count reads"
        : missed && !why.length
          ? "Record why doses were missed"
          : why.includes("Side effects") && (!fx.trim() || !fxHow)
            ? "Say which side effect, and how it affects them"
            : n > have
              ? `Only ${units(have)} at the Dispensary: issue from the main store first`
              : undefined;
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Refill: ${OP_MEDS[c.med]!.name}`}
      description={`${p.name} · ${p.no} · last refill ${last.date}, ${units(last.units)}`}
      submit={`Hand over ${units(n)}`}
      missing={missing}
      onSubmit={() => {
        change((x) => {
          const y = x.chronic.find((z) => z.id === id)!;
          y.visits.push({
            date: TODAY_DATE,
            units: n,
            back: none ? null : Number(back),
            reading: none ? "Didn't bring them" : reading!,
            late: Math.max(0, -y.daysLeft),
            by: me,
            ...(missed ? { why } : {}),
          });
          y.handed = true;
          y.prepacked = false;
          for (const [key, how] of Object.entries(ix)) x.ixAck[key] = { by: me, at: TODAY, how };
          if (y.order?.stage === "approved") {
            y.rx = { by: y.order.dr, at: TODAY_DATE, left: 0 };
            delete y.order;
          } else y.rx.left = Math.max(0, y.rx.left - 1);
          if (missed && why.includes("Side effects"))
            x.sideFx.unshift({
              id: `fx${x.seq++}`,
              pt: y.pt,
              med: y.med,
              what: fx.trim(),
              how: fxHow!,
              at: TODAY_DATE,
              by: me,
              via: "At the window",
              state: "open",
            });
          x.opStock[y.med] = (x.opStock[y.med] ?? 0) - n;
        });
        say(
          `Handed over ${units(n)} of ${OP_MEDS[c.med]!.name} to ${p.name}. Pill count recorded.`,
        );
        onClose();
      }}
    >
      <Inset>
        <OpMed id={c.med} />
        <span className="text-cap text-tk-ink-2">
          {supplyWord(c)} · runs out {c.runsOut} · {timing(c)}
        </span>
      </Inset>
      <IxCheck pt={c.pt} value={ix} onChange={setIx} />
      <Sub>Pill count: how many did they bring back?</Sub>
      <Field label="Brought back">
        {(ids) => (
          <NumberInput
            {...ids}
            label="Brought back"
            value={back}
            onChange={setBack}
            unit="units"
            min={0}
            disabledReason={none ? "They didn't bring them" : undefined}
          />
        )}
      </Field>
      <Checkbox
        label="Didn't bring them"
        checked={none}
        onChange={(e) => {
          setNone(e.target.checked);
          if (e.target.checked) setReading(null);
        }}
      />
      {!none ? (
        <>
          <Sub aside="Your reading, in words">How does the count read?</Sub>
          <RadioGroup
            label="How does the count read?"
            value={reading}
            onChange={setReading}
            options={READINGS.map((r) => ({ value: r, label: r }))}
          />
          {missed ? (
            <>
              <Sub aside="What they told you">Why were doses missed?</Sub>
              <ChipGroup
                label="Why were doses missed?"
                value={why}
                onChange={setWhy}
                options={MISS_WHY.map((x) => ({ value: x, label: x }))}
              />
              {why.includes("Side effects") ? (
                <div className="flex flex-col gap-2">
                  <TextField label="Which side effect" value={fx} onChange={setFx} />
                  <RadioGroup
                    label="How it affects them"
                    value={fxHow}
                    onChange={setFxHow}
                    options={FX_HOW.map((x) => ({ value: x, label: x }))}
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-cap text-tk-ink-2 font-medium">Units to hand over</span>
        <CountStepper value={n} onChange={setN} label="Units to hand over" min={1} max={9999} />
        <span className="text-cap text-tk-ink-3">Dispensary has {units(have)}</span>
      </div>
      {n > have ? (
        <span>
          <Flag tone="critical">{`Only ${units(have)} at the Dispensary: issue from the main store first`}</Flag>
        </span>
      ) : null}
      {p.stable ? (
        <span>
          <Label>Recorded as stable: multi-month refills</Label>
        </span>
      ) : null}
      <p className="text-cap text-tk-ink-3 m-0">
        The real page works out how many should be left, how much to hand over and the next run-out
        date from the prescription, and reads the count against signed adherence bands. None of it
        is shown here: record what you see.
      </p>
    </FormDialog>
  );
}

const SIDE_EFFECTS = ["None", "Nausea", "Diarrhoea", "Rash", "Dizziness", "Other, in the note"];

function CheckInDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { w, change, say, me } = useWp();
  const k = w.courses.find((x) => x.id === id)!;
  const p = w.outpts.find((x) => x.id === k.pt)!;
  const [how, setHow] = useState<"Call" | "SMS reply" | "At a visit">("Call");
  const [reached, setReached] = useState<"Reached" | "No answer" | "Wrong number">("Reached");
  const [going, setGoing] = useState<string | null>(null);
  /** Days to ask about: every day before today; the ones nobody asked about first need an answer. */
  const past = Array.from({ length: k.ended ? k.total : k.day - 1 }, (_, i) => i);
  const [days, setDays] = useState<(number | "unsure" | null)[]>(() =>
    past.map((i) => k.taken[i] ?? null),
  );
  const [se, setSe] = useState<string[]>([]);
  const [fxHow, setFxHow] = useState<(typeof FX_HOW)[number] | null>(null);
  const [note, setNote] = useState("");
  const ok = how !== "Call" || reached === "Reached";
  const open = past.filter((i) => days[i] == null);
  const missedNow = past.reduce(
    (a, i) => a + (typeof days[i] === "number" ? k.perDay - (days[i] as number) : 0),
    0,
  );
  const effects = se.filter((s) => s !== "None");
  const last = k.checks.at(-1);
  const missing = !ok
    ? undefined
    : open.length
      ? `Record day ${open.map((i) => i + 1).join(", ")}, or Not sure`
      : !going
        ? "Say how it is going"
        : !se.length
          ? "Record side effects, or None"
          : effects.length && !fxHow
            ? "Say how the side effects affect them"
            : undefined;
  const setDay = (i: number, v: number | "unsure") =>
    setDays((d) => d.map((x, j) => (j === i ? v : x)));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Check in: ${p.name}`}
      description={`${OP_MEDS[k.med]!.name} · ${k.perDay} doses a day · day ${k.day} of ${k.total} · ${p.phone}`}
      submit={ok ? "Record the check-in" : "Record the attempt"}
      missing={missing}
      onSubmit={() => {
        change((x) => {
          const y = x.courses.find((z) => z.id === id)!;
          if (!ok) {
            y.checks.push({
              date: "Today",
              how,
              reached,
              going: "Not reached",
              missed: 0,
              se: [],
              by: me,
            });
            if (note.trim()) (x.opNotes[k.pt] ??= []).push({ t: note.trim(), at: TODAY, by: me });
            return;
          }
          past.forEach((i) => {
            const v = days[i];
            y.taken[i] = typeof v === "number" ? v : null;
          });
          y.checks.push({
            date: "Today",
            how,
            reached: "Reached",
            going: going!,
            missed: missedNow,
            se: effects,
            by: me,
          });
          y.due = false;
          for (const e of effects)
            x.sideFx.unshift({
              id: `fx${x.seq++}`,
              pt: y.pt,
              med: y.med,
              what: e,
              how: fxHow!,
              at: TODAY_DATE,
              by: me,
              via: how,
              state: "open",
            });
          if (note.trim()) (x.opNotes[k.pt] ??= []).push({ t: note.trim(), at: TODAY, by: me });
        });
        say(
          ok
            ? `Check-in recorded for ${p.name}.`
            : `${reached} recorded for ${p.name}: the check-in is still due.`,
        );
        onClose();
      }}
    >
      <Inset>
        <span className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <CourseStrip k={k} />
          <span className="text-cap text-tk-ink-2 flex flex-col">
            <span className="text-tk-ink-3">Last check-in</span>
            {last ? (
              <span>
                <span className="text-tk-ink font-medium">
                  {last.reached && last.reached !== "Reached" ? last.reached : last.going}
                </span>
                {` · ${last.how} · ${last.date}`}
              </span>
            ) : (
              <span>None yet</span>
            )}
          </span>
        </span>
      </Inset>
      <div className="grid gap-x-6 gap-y-3 @2xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <Segments
            label="How"
            value={how}
            onChange={setHow}
            options={(["Call", "SMS reply", "At a visit"] as const).map((x) => ({
              value: x,
              label: x,
            }))}
          />
          {how === "Call" ? (
            <Segments
              label="Reached them?"
              value={reached}
              onChange={setReached}
              options={(["Reached", "No answer", "Wrong number"] as const).map((x) => ({
                value: x,
                label: x,
              }))}
            />
          ) : null}
          {ok ? (
            <>
              <Sub aside={`${k.perDay} doses a day, from the prescription`}>Doses, day by day</Sub>
              {past.length ? (
                <ol aria-label="Doses each day" className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {past.map((i) => (
                    <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-ui flex w-28 shrink-0 flex-col">
                        <span className="text-tk-ink font-medium">{`Day ${i + 1}`}</span>
                        <span className="text-cap text-tk-ink-3">{courseDate(k, i)}</span>
                      </span>
                      <Segments
                        label={`Doses taken on day ${i + 1}`}
                        value={days[i] == null ? "" : String(days[i])}
                        onChange={(v) => setDay(i, v === "unsure" ? "unsure" : Number(v))}
                        options={[
                          ...Array.from({ length: k.perDay + 1 }, (_, n) => k.perDay - n).map(
                            (n) => ({
                              value: String(n),
                              label: n === k.perDay ? `All ${n}` : n === 0 ? "None" : String(n),
                            }),
                          ),
                          { value: "unsure", label: "Not sure" },
                        ]}
                      />
                    </li>
                  ))}
                </ol>
              ) : (
                <span className="text-cap text-tk-ink-3">Day 1 is today: nothing to ask yet.</span>
              )}
              {missedNow ? (
                <span className={cx("text-cap text-tk-ink-2", NUM)}>
                  {`${plural(missedNow, "dose")} missed so far, as they say`}
                </span>
              ) : null}
            </>
          ) : (
            <span className="text-cap text-tk-ink-3">
              The attempt is recorded and the check-in stays due. Try again, or send an SMS.
            </span>
          )}
        </div>
        {ok ? (
          <div className="flex min-w-0 flex-col gap-3">
            <Sub>How is it going?</Sub>
            <RadioGroup
              label="How is it going?"
              value={going}
              onChange={setGoing}
              options={GOING.map((x) => ({ value: x, label: x }))}
            />
            <Sub>Side effects</Sub>
            <ChipGroup
              label="Side effects"
              value={se}
              onChange={(v) =>
                setSe(
                  v.includes("None") && !se.includes("None")
                    ? ["None"]
                    : v.filter((x) => x !== "None"),
                )
              }
              options={SIDE_EFFECTS.map((x) => ({ value: x, label: x }))}
            />
            {effects.length ? (
              <>
                <Sub>How they affect them</Sub>
                <RadioGroup
                  label="How they affect them"
                  value={fxHow}
                  onChange={setFxHow}
                  options={FX_HOW.map((x) => ({ value: x, label: x }))}
                />
              </>
            ) : null}
            {se.includes("Rash") ? (
              <span>
                <StatusTag tone="caution">
                  Rash recorded: the prescriber sees it with the check-in
                </StatusTag>
              </span>
            ) : null}
            <span className="text-cap text-tk-ink-3">
              What to advise for each answer is signed wording, not shown here.
            </span>
            <TextField label="Note" optional value={note} onChange={setNote} rows={2} />
          </div>
        ) : (
          <TextField label="Note" optional value={note} onChange={setNote} rows={2} />
        )}
      </div>
    </FormDialog>
  );
}
