/**
 * Equipment (live: /lab/quality?tab=equipment), from docs/lab/tether-desk/EQUIPMENT-RESEARCH.md: the register as a
 * sortable, filtered table (status, uptime this month, next PM and calibration, contract, last fault); one
 * instrument's card (identity, verification before use, maintenance, calibration, faults with downtime, temperature
 * log, the tests that stop and the reagents it uses); what is due this week; uptime per instrument. Dialogs: mark
 * down, back in service (verification before use), log maintenance, record calibration, temperature reading, add
 * equipment, retire. Red, amber and green mark only the instrument's or the fridge's state (StatusTag).
 */
import type {
  CalRecord,
  EqFault,
  EqState,
  EqType,
  Equipment,
  EqWho,
  Every,
  LabState,
  PmTask,
  SectionId,
  Stage,
} from "./lab-data";
import { useState } from "react";
import { CalendarClockIcon, PowerOffIcon, ThermometerIcon, WrenchIcon } from "lucide-react";

import {
  BarChart,
  Button,
  Checkbox,
  Code,
  cx,
  DataTable,
  FOCUS,
  Input,
  NUM,
  ONE_LINE,
  SearchField,
  Segments,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, PickField, TextField, Views } from "./desk-frame";
import {
  CARD,
  clockMins,
  DialogCols,
  Figures,
  FilterChip,
  Group,
  minsWord,
  PeekFacts,
  PeekHead,
  Related,
  Side,
} from "./desk-parts";
import {
  LEAD_ONLY,
  log,
  NOW,
  planFor,
  qcStatus,
  SECTION_WORD,
  STAGE_WORD,
  stockOf,
  test,
  TESTS,
  useLab,
} from "./lab-data";
import { LIS_WORD, moreOf } from "./lab-equipment-data";
import {
  HeldPanel,
  holding,
  LisTag,
  ModulesPanel,
  MoreDialogs,
  PowerView,
  ReliabilityView,
  ServicePanel,
  UsersPanel,
} from "./lab-equipment-more";
import { byLine, opts, QcTag, reasonOf, Recorded } from "./lab-parts";
import { StockFlags } from "./lab-stock";

/* ─── Words and sums ─────────────────────────────────────────────────────────────────────────────── */

const TYPE_WORD: Record<EqType, string> = {
  analyser: "Analysers",
  cold: "Fridges and freezers",
  centrifuge: "Centrifuges",
  microscope: "Microscopes",
  safety: "Safety cabinets",
  measure: "Pipettes and balances",
  incubator: "Incubators and baths",
  power: "Power",
};
const TYPE_ONE: Record<EqType, string> = {
  analyser: "Analyser",
  cold: "Fridge or freezer",
  centrifuge: "Centrifuge",
  microscope: "Microscope",
  safety: "Biosafety cabinet",
  measure: "Pipette or balance",
  incubator: "Incubator or water bath",
  power: "UPS or stabiliser",
};
const EVERY_WORD: Record<Every, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  six_monthly: "6-monthly",
  annual: "Annual",
};
const WHO_WORD: Record<EqWho, string> = {
  user: "The user",
  engineer: "The engineer",
  maker: "The supplier",
};
const HELD_WORD = {
  purchase: "Bought",
  placement: "Placed by the supplier",
  donation: "Donated",
  lease: "Leased",
} as const;
const COND_WORD = { new: "New", used: "Used", reconditioned: "Reconditioned" } as const;
const CAL_KIND_WORD: Record<CalRecord["kind"], string> = {
  maker: "Maker's calibrators",
  external: "External calibration",
  in_house: "In-house check",
};
/** The next due date after a task is done today (sample dates from Friday 11 December). */
const NEXT: Record<Every, { due: string; days: number }> = {
  daily: { due: "Saturday 12 December", days: 1 },
  weekly: { due: "Friday 18 December", days: 7 },
  monthly: { due: "Monday 11 January", days: 31 },
  six_monthly: { due: "June 2027", days: 182 },
  annual: { due: "December 2027", days: 365 },
};
/** Minutes from 1 December to now: the month uptime is counted over. */
const MONTH_MINS = 10 * 24 * 60 + (clockMins(NOW.time) ?? 0);
/** The lab's own uptime target, not a national figure (EQUIPMENT-RESEARCH.md: none was found). */
const UPTIME_TARGET = 95;

const live = (e: Equipment) => e.state !== "retired";
const isReading = (x: PmTask) => x.what.startsWith("Temperature reading");
const tasks = (e: Equipment) => e.schedule.filter((x) => !isReading(x));
const dueIn = (x: PmTask) => x.dueIn ?? (x.overdue ? -1 : 99);
const nextPm = (e: Equipment) => [...tasks(e)].sort((a, b) => dueIn(a) - dueIn(b))[0];
const pmOverdue = (e: Equipment) => live(e) && tasks(e).some((x) => x.overdue || dueIn(x) < 0);
const calOverdue = (e: Equipment) => live(e) && (e.calDueIn ?? 99) < 0;
const dueWeek = (e: Equipment) =>
  live(e) && (tasks(e).some((x) => dueIn(x) <= 7) || (e.calDueIn ?? 99) <= 7);
const tempsDue = (e: Equipment) => live(e) && !!e.temps && !e.temps.some((t) => t.slot === "pm");
const tempOut = (e: Equipment) => !!e.temps?.some((t) => !t.inBand);
export const downMins = (e: Equipment) =>
  (e.faults ?? []).filter((f) => f.month).reduce((n, f) => n + f.mins, 0);
/** Uptime this month as a whole percent; none for an item not in use. */
export const uptimeOf = (e: Equipment) =>
  e.state === "retired" || e.state === "pending"
    ? null
    : Math.max(0, Math.floor((1 - downMins(e) / MONTH_MINS) * 1000) / 10);
const modsOut = (s: LabState, e: Equipment) =>
  (moreOf(s, e.id).modules ?? []).filter((m) => m.state !== "in_use").length;
const openFault = (e: Equipment) => e.faults?.find((f) => f.open);
const testsOn = (e: Equipment) => (e.analyser ? TESTS.filter((t) => t.on === e.analyser) : []);
const OPEN_WORK: Stage[] = ["received", "analyser"];
/** "Friday 4 December" in a table cell: "4 Dec"; "today 17:00" stays. */
const shortDay = (day: string) =>
  day.replace(/^[A-Z][a-z]+day /, "").replace(/ ([A-Z][a-z]{2})[a-z]+/, " $1");
const dueWord = (n: number) =>
  n < 0
    ? `${-n} day${n === -1 ? "" : "s"} overdue`
    : n === 0
      ? "Due today"
      : n === 1
        ? "Tomorrow"
        : `In ${n} days`;
const SEC_SHORT: Record<SectionId, string> = {
  chem: "Chemistry",
  haem: "Haematology",
  ref: "Referral",
};

/** The instrument's state: in service and down with an icon and a word; the rest are workflow. */
export function EqStatus({ e, more }: { e: Equipment; more?: boolean }) {
  const { s } = useLab();
  return (
    <span className="flex flex-wrap gap-1">
      {e.state === "down" ? (
        <StatusTag tone="caution">Down</StatusTag>
      ) : e.state === "in_service" ? (
        <StatusTag tone="ok">In service</StatusTag>
      ) : e.state === "pending" ? (
        <Tag>Awaiting verification</Tag>
      ) : (
        <Tag state="done">Retired</Tag>
      )}
      {tempOut(e) ? <StatusTag tone="caution">Outside its band</StatusTag> : null}
      {modsOut(s, e) ? (
        <StatusTag tone="caution">
          {modsOut(s, e)} module{modsOut(s, e) === 1 ? "" : "s"} out
        </StatusTag>
      ) : null}
      {more && pmOverdue(e) ? <Tag state="doing">PM overdue</Tag> : null}
      {more && calOverdue(e) ? <Tag state="doing">Calibration overdue</Tag> : null}
      {more && holding(s, e) ? <Tag state="doing">Holding results</Tag> : null}
    </span>
  );
}

/* ─── The page ───────────────────────────────────────────────────────────────────────────────────── */

type EqView = "register" | "due" | "uptime" | "reliability" | "power";

export function EquipmentPage() {
  const { s, view, setView, ask } = useLab();
  const raw = view("equipment", "register");
  const card = s.equipment.find((e) => e.id === raw);
  const v: EqView =
    raw === "due" || raw === "uptime" || raw === "reliability" || raw === "power"
      ? raw
      : "register";
  const due = dueRows(s);
  return (
    <>
      <Views<EqView>
        label="Equipment views"
        value={v}
        onChange={(x) => setView("equipment", x)}
        tabs={[
          { value: "register", label: "Register", count: s.equipment.filter(live).length },
          { value: "due", label: "Due this week", count: due.length },
          { value: "uptime", label: "Uptime" },
          { value: "reliability", label: "MTBF and MTTR" },
          { value: "power", label: "Power and rooms" },
        ]}
      />
      {v === "due" ? (
        <DueView />
      ) : v === "uptime" ? (
        <UptimeView />
      ) : v === "reliability" ? (
        <ReliabilityView />
      ) : v === "power" ? (
        <PowerView />
      ) : (
        <Register />
      )}
      {card && !ask ? (
        <EquipmentCard e={card} onClose={() => setView("equipment", "register")} />
      ) : null}
    </>
  );
}

type Only =
  | ""
  | "down"
  | "overdue"
  | "week"
  | "temps"
  | "warranty"
  | "contract"
  | "pending"
  | "retired"
  | "holding"
  | "manual";
const ONLY_WORD: Record<Exclude<Only, "">, string> = {
  down: "Down",
  overdue: "PM or calibration overdue",
  week: "Due this week",
  temps: "Temperature due or out",
  warranty: "Out of warranty",
  contract: "Under a service contract",
  pending: "Awaiting verification",
  retired: "Retired",
  holding: "Holding results",
  manual: "LIS manual entry",
};
const matches = (k: Only, e: Equipment, s: LabState) =>
  k === "holding"
    ? holding(s, e)
    : k === "manual"
      ? e.state !== "retired" && moreOf(s, e.id).lis.state === "manual"
      : k === "retired"
        ? e.state === "retired"
        : !live(e)
          ? false
          : k === ""
            ? true
            : k === "down"
              ? e.state === "down"
              : k === "overdue"
                ? pmOverdue(e) || calOverdue(e)
                : k === "week"
                  ? dueWeek(e)
                  : k === "temps"
                    ? tempsDue(e) || tempOut(e)
                    : k === "warranty"
                      ? e.warrantyOk === false
                      : k === "contract"
                        ? !!e.contract
                        : e.state === "pending";
const STATE_RANK: Record<EqState, number> = { down: 0, pending: 1, in_service: 2, retired: 3 };

function Register() {
  const { s, setAsk, setView } = useLab();
  const [only, setOnly] = useState<Only>("");
  const [sec, setSec] = useState<SectionId | "">("");
  const [type, setType] = useState<EqType | "">("");
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const needle = q.trim().toLowerCase();
  const rows = s.equipment.filter(
    (e) =>
      matches(only, e, s) &&
      (!sec || e.section === sec) &&
      (!type || e.type === type) &&
      (!needle ||
        [e.name, e.make, e.serial, e.asset, e.location, e.kind, moreOf(s, e.id).supplier].some(
          (x) => x?.toLowerCase().includes(needle),
        )),
  );
  const n = (k: Only) => s.equipment.filter((e) => matches(k, e, s)).length;
  const flip = (k: Only) => setOnly(only === k ? "" : k);
  const types = (Object.keys(TYPE_WORD) as EqType[]).filter((t) =>
    s.equipment.some((e) => e.type === t && live(e)),
  );
  const open = (id: string) => setView("equipment", id);
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "In service",
            value: s.equipment.filter((e) => e.state === "in_service").length,
            note: `of ${s.equipment.filter(live).length} on the register`,
            icon: WrenchIcon,
            open: () => setOnly(""),
            on: !only,
          },
          {
            label: "Down",
            value: n("down"),
            note: "Repair orders open",
            icon: PowerOffIcon,
            open: () => flip("down"),
            on: only === "down",
          },
          {
            label: "PM or calibration overdue",
            value: n("overdue"),
            note: `${n("week")} instruments due this week`,
            icon: CalendarClockIcon,
            open: () => flip("overdue"),
            on: only === "overdue",
          },
          {
            label: "Temperatures",
            value: n("temps"),
            note: "Due this afternoon or out of band",
            icon: ThermometerIcon,
            open: () => flip("temps"),
            on: only === "temps",
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchField
              label="Find by name, serial, asset number or place"
              placeholder="Find by name, serial, asset number or place"
              value={q}
              onChange={setQ}
              className="min-w-0 flex-1 basis-56"
            />
            <span className="flex flex-wrap gap-1" role="group" aria-label="Section">
              {(["chem", "haem", "ref"] as SectionId[]).map((x) => (
                <FilterChip
                  key={x}
                  label={SEC_SHORT[x]}
                  n={s.equipment.filter((e) => e.section === x && live(e)).length}
                  on={sec === x}
                  onClick={() => setSec(sec === x ? "" : x)}
                />
              ))}
            </span>
            <Button size="s" onClick={() => setAsk({ kind: "eqadd" })}>
              Add equipment
            </Button>
          </div>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Type">
            {types.map((t) => (
              <FilterChip
                key={t}
                label={TYPE_WORD[t]}
                n={s.equipment.filter((e) => e.type === t && live(e)).length}
                on={type === t}
                onClick={() => setType(type === t ? "" : t)}
              />
            ))}
          </span>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Status">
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
        <DataTable<Equipment>
          label="Equipment register"
          rows={rows}
          rowKey={(e) => e.id}
          onRow={(e) => open(e.id)}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
              Nothing matches. Clear the search or a filter.
            </p>
          }
          selection={{
            selected: chosen,
            onChange: setChosen,
            bulk: (ids) => (
              <Button
                size="s"
                onClick={() =>
                  setAsk({
                    kind: "eqpm",
                    ids: ids.filter((id) => live(s.equipment.find((e) => e.id === id)!)),
                  })
                }
              >
                Log maintenance
              </Button>
            ),
            words: {
              all: "Choose every instrument shown",
              row: (k) => `Choose ${s.equipment.find((e) => e.id === k)?.name ?? k}`,
              chosen: (c) => `${c} chosen`,
              clear: "Clear",
            },
          }}
          columns={[
            {
              key: "name",
              head: "Instrument",
              primary: true,
              width: "16%",
              sort: (a, b) => a.name.localeCompare(b.name),
              cell: (e) => (
                <span className="flex min-w-0 flex-col py-1">
                  <button
                    type="button"
                    onClick={(x) => {
                      x.stopPropagation();
                      open(e.id);
                    }}
                    className={cx(
                      "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    {e.name}
                  </button>
                  <span className="text-cap text-tk-ink-3">
                    {e.location ?? "Location not recorded"}
                  </span>
                </span>
              ),
            },
            {
              key: "id",
              head: "Serial · asset",
              sort: (a, b) => (a.asset ?? "").localeCompare(b.asset ?? ""),
              cell: (e) => (
                <span className="flex flex-col items-start gap-0.5">
                  {e.serial ? (
                    <span className={ONE_LINE}>
                      <Code>{e.serial}</Code>
                    </span>
                  ) : (
                    <span>No serial</span>
                  )}
                  <span className={cx("text-cap text-tk-ink-3", ONE_LINE)}>
                    {e.asset ?? "No asset number"}
                  </span>
                </span>
              ),
            },
            {
              key: "state",
              head: "Status",
              sort: (a, b) => STATE_RANK[a.state] - STATE_RANK[b.state],
              cell: (e) => <EqStatus e={e} more />,
            },
            {
              key: "up",
              head: "Uptime",
              align: "right",
              sort: (a, b) => (uptimeOf(a) ?? 101) - (uptimeOf(b) ?? 101),
              cell: (e) => {
                const u = uptimeOf(e);
                return u === null ? (
                  <span className="text-tk-ink-3">Not counted</span>
                ) : (
                  <span className="inline-flex flex-col items-start @xl:items-end">
                    <span className="text-tk-ink font-semibold">{u} %</span>
                    <span className={cx("text-cap text-tk-ink-3", ONE_LINE)}>
                      {downMins(e) ? `${minsWord(downMins(e))} down` : "No downtime"}
                    </span>
                  </span>
                );
              },
            },
            {
              key: "pm",
              head: "Next PM",
              sort: (a, b) =>
                dueIn(nextPm(a) ?? ({} as PmTask)) - dueIn(nextPm(b) ?? ({} as PmTask)),
              cell: (e) => {
                const x = live(e) ? nextPm(e) : undefined;
                return x ? (
                  <span className="flex flex-col">
                    <span className={cx(dueIn(x) < 0 && "font-semibold", ONE_LINE)}>
                      {dueIn(x) < 0 ? dueWord(dueIn(x)) : shortDay(x.due)}
                    </span>
                    <span className="text-cap text-tk-ink-3">{x.what}</span>
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None</span>
                );
              },
            },
            {
              key: "cal",
              head: "Next calibration",
              sort: (a, b) => (a.calDueIn ?? 999) - (b.calDueIn ?? 999),
              cell: (e) =>
                e.calDue && live(e) ? (
                  <span className="flex flex-col">
                    <span className={cx((e.calDueIn ?? 0) < 0 && "font-semibold", ONE_LINE)}>
                      {shortDay(e.calDue)}
                    </span>
                    <span className="text-cap text-tk-ink-3">{dueWord(e.calDueIn ?? 0)}</span>
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None set</span>
                ),
            },
            {
              key: "contract",
              head: "Service",
              sort: (a, b) => Number(!!b.contract) - Number(!!a.contract),
              cell: (e) => (
                <span className="flex flex-col">
                  <span>{e.contract ? e.contract.who : "No contract"}</span>
                  <span className="text-cap text-tk-ink-3">
                    {e.contract
                      ? `to ${e.contract.until}`
                      : e.warrantyOk
                        ? "In warranty"
                        : "Out of warranty"}
                  </span>
                </span>
              ),
            },
            {
              key: "lis",
              head: "LIS",
              sort: (a, b) => moreOf(s, a.id).lis.state.localeCompare(moreOf(s, b.id).lis.state),
              cell: (e) => <LisTag s={s} e={e} short />,
            },
            {
              key: "fault",
              head: "Last fault",
              sort: (a, b) => Number(!!openFault(b)) - Number(!!openFault(a)),
              cell: (e) => {
                const f = e.faults?.[0];
                return f ? (
                  <span className="flex flex-col">
                    <span>{f.what}</span>
                    <span className="text-cap text-tk-ink-3">
                      {f.open ? `Open since ${shortDay(f.at)}` : shortDay(f.at)}
                    </span>
                  </span>
                ) : (
                  <span className="text-tk-ink-3">None logged</span>
                );
              },
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Sample register: makes, serials, suppliers and contracts are invented. Uptime counts from
          1 December.
        </p>
      </div>
    </>
  );
}

/* ─── Due this week ──────────────────────────────────────────────────────────────────────────────── */

interface DueRow {
  key: string;
  e: Equipment;
  what: string;
  kind: "pm" | "cal" | "temp";
  who: string;
  due: string;
  n: number;
}
function dueRows(s: LabState): DueRow[] {
  const out: DueRow[] = [];
  for (const e of s.equipment.filter(live)) {
    for (const x of tasks(e))
      if (dueIn(x) <= 7)
        out.push({
          key: `${e.id}-${x.what}`,
          e,
          what: x.what,
          kind: "pm",
          who: x.who ? WHO_WORD[x.who] : "The user",
          due: x.due,
          n: dueIn(x),
        });
    if (e.calDue && (e.calDueIn ?? 99) <= 7)
      out.push({
        key: `${e.id}-cal`,
        e,
        what: e.calEvery ?? "Calibration",
        kind: "cal",
        who: e.contract ? WHO_WORD.maker : "The lab",
        due: e.calDue,
        n: e.calDueIn ?? 0,
      });
    if (tempsDue(e))
      out.push({
        key: `${e.id}-temp`,
        e,
        what: "Temperature reading, pm",
        kind: "temp",
        who: WHO_WORD.user,
        due: "today 14:00",
        n: 0,
      });
  }
  return out.sort((a, b) => a.n - b.n);
}
const DUE_KIND = { pm: "Maintenance", cal: "Calibration", temp: "Temperature" } as const;

function DueView() {
  const { s, setAsk } = useLab();
  const rows = dueRows(s);
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col")}>
      <DataTable<DueRow>
        label="Due this week"
        rows={rows}
        rowKey={(r) => r.key}
        empty={
          <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
            Nothing due in the next 7 days.
          </p>
        }
        columns={[
          {
            key: "what",
            head: "Task",
            primary: true,
            width: "34%",
            sort: (a, b) => a.what.localeCompare(b.what),
            cell: (r) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink font-semibold">{r.what}</span>
                <span className="text-cap text-tk-ink-3">
                  {r.e.name}
                  {r.e.state === "down" ? " · down now" : ""}
                </span>
              </span>
            ),
          },
          {
            key: "kind",
            head: "Kind",
            sort: (a, b) => a.kind.localeCompare(b.kind),
            cell: (r) => <Tag>{DUE_KIND[r.kind]}</Tag>,
          },
          { key: "who", head: "Who", cell: (r) => r.who },
          {
            key: "due",
            head: "Due",
            sort: (a, b) => a.n - b.n,
            cell: (r) => (
              <span className="flex flex-col items-start gap-0.5">
                <span className={ONE_LINE}>{shortDay(r.due)}</span>
                {r.n < 0 ? (
                  <Tag state="doing">{dueWord(r.n)}</Tag>
                ) : (
                  <span className="text-cap text-tk-ink-3">{dueWord(r.n)}</span>
                )}
              </span>
            ),
          },
          {
            key: "act",
            head: "",
            align: "right",
            cell: (r) => (
              <Button
                size="s"
                aria-label={`Log ${r.what}, ${r.e.name}`}
                onClick={() =>
                  setAsk(
                    r.kind === "cal"
                      ? { kind: "eqcal", id: r.e.id }
                      : r.kind === "temp"
                        ? { kind: "eqtemp", id: r.e.id }
                        : { kind: "eqpm", ids: [r.e.id] },
                  )
                }
              >
                {r.kind === "cal" ? "Record" : "Log"}
              </Button>
            ),
          },
        ]}
      />
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
        Intervals follow each maker&apos;s manual (ISO 15189 6.4.5). Sample schedule.
      </p>
    </div>
  );
}

/* ─── Uptime ─────────────────────────────────────────────────────────────────────────────────────── */

function UptimeView() {
  const { s, setView } = useLab();
  const rows = s.equipment.filter((e) => uptimeOf(e) !== null);
  const down = rows.filter((e) => downMins(e) > 0);
  return (
    <div className="grid min-w-0 items-start gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Uptime per instrument">
        <DataTable<Equipment>
          label="Uptime this month"
          rows={rows}
          rowKey={(e) => e.id}
          sortBy="up"
          onRow={(e) => setView("equipment", e.id)}
          columns={[
            {
              key: "name",
              head: "Instrument",
              primary: true,
              width: "34%",
              sort: (a, b) => a.name.localeCompare(b.name),
              cell: (e) => (
                <span className="flex flex-col py-1">
                  <span className="text-tk-ink font-semibold">{e.name}</span>
                  <span className="text-cap text-tk-ink-3">{e.kind}</span>
                </span>
              ),
            },
            {
              key: "up",
              head: "Uptime",
              align: "right",
              sort: (a, b) => (uptimeOf(a) ?? 0) - (uptimeOf(b) ?? 0),
              cell: (e) => {
                const u = uptimeOf(e) ?? 0;
                return (
                  <span className="inline-flex flex-col items-start gap-0.5 @xl:items-end">
                    <span className="text-tk-ink font-semibold">{u} %</span>
                    {u < UPTIME_TARGET ? <Tag state="doing">Under target</Tag> : null}
                  </span>
                );
              },
            },
            {
              key: "down",
              head: "Down",
              align: "right",
              sort: (a, b) => downMins(a) - downMins(b),
              cell: (e) => (downMins(e) ? minsWord(downMins(e)) : "None"),
            },
            {
              key: "n",
              head: "Faults",
              align: "right",
              sort: (a, b) =>
                (a.faults ?? []).filter((f) => f.month).length -
                (b.faults ?? []).filter((f) => f.month).length,
              cell: (e) => (e.faults ?? []).filter((f) => f.month).length,
            },
            {
              key: "now",
              head: "Now",
              cell: (e) => <EqStatus e={e} />,
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Uptime = time in service ÷ time since 1 December. Target {UPTIME_TARGET} %: the lab&apos;s
          own setting. Sample figures.
        </p>
      </section>
      <section className={cx(CARD, "flex min-w-0 flex-col gap-3 p-3")} aria-label="Downtime">
        <PeekHead>Downtime this month, minutes</PeekHead>
        {down.length ? (
          <BarChart
            label="Downtime this month"
            unit="min"
            bars={down
              .sort((a, b) => downMins(b) - downMins(a))
              .map((e) => ({ key: e.id, label: e.name, value: downMins(e) }))}
          />
        ) : (
          <span className="text-cap text-tk-ink-3">No downtime this month.</span>
        )}
        <span className="text-cap text-tk-ink-3">
          MoH indicator KP2: equipment in good working condition, baseline 65 %, target 100 %
          (National Medical Equipment Guidelines 2024).
        </span>
      </section>
    </div>
  );
}

/* ─── One instrument ─────────────────────────────────────────────────────────────────────────────── */

type CardTab = "about" | "pm" | "cal" | "faults" | "temps" | "users" | "modules" | "service";

function EquipmentCard({ e, onClose }: { e: Equipment; onClose: () => void }) {
  const { s, setAsk, lead } = useLab();
  const [tab, setTab] = useState<CardTab>("about");
  const u = uptimeOf(e);
  const f = openFault(e);
  const tests = testsOn(e);
  const items = tests.length
    ? s.items.filter((it) => it.for.some((t) => tests.some((x) => x.id === t)))
    : [];
  const cold = !!e.band;
  const more = moreOf(s, e.id);
  const tabs: { value: CardTab; label: string }[] = [
    { value: "about", label: "Overview" },
    { value: "pm", label: `Maintenance · ${tasks(e).length}` },
    { value: "cal", label: `Calibration · ${e.cals?.length ?? 0}` },
    { value: "faults", label: `Faults · ${e.faults?.length ?? 0}` },
    ...(cold ? [{ value: "temps" as const, label: "Temperatures" }] : []),
    { value: "users", label: `Users · ${more.users.length}` },
    ...(more.modules
      ? [{ value: "modules" as const, label: `Modules · ${more.modules.length}` }]
      : []),
    { value: "service", label: "Service, spares, LIS" },
  ];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={e.name}
      description={`${e.kind} · ${e.section === "ref" ? "Referral" : SECTION_WORD[e.section]} · ${e.location ?? "location not recorded"}`}
    >
      <EqStatus e={e} more />
      {e.state === "down" ? (
        <span className="text-ui text-tk-ink">
          Down: {e.downWhy}
          {f ? ` For ${minsWord(f.mins)} so far${f.ticket ? `, ticket ${f.ticket}` : ""}.` : ""}
        </span>
      ) : null}
      {e.retired ? (
        <span className="text-ui text-tk-ink-2">
          Retired {e.retired.at}: {e.retired.why}. By {e.retired.by}.
        </span>
      ) : null}
      <PeekFacts
        items={[
          ["Make and model", e.make ?? "Not recorded"],
          ["Serial", e.serial ? <Code key="s">{e.serial}</Code> : "Not recorded"],
          ["Asset number", e.asset ?? "Not recorded"],
          ["Held as", e.held ? HELD_WORD[e.held] : "Not recorded"],
          [
            "Received",
            e.received
              ? `${e.received}${e.condition ? ` · ${COND_WORD[e.condition].toLowerCase()}` : ""}`
              : "Not recorded",
          ],
          [
            "Warranty",
            e.warrantyTo
              ? `${e.warrantyOk ? "In warranty to" : "Ended"} ${e.warrantyTo}`
              : e.warrantyOk
                ? "In warranty"
                : "None",
          ],
          [
            "Service contract",
            e.contract ? `${e.contract.who}, ${e.contract.ref}, to ${e.contract.until}` : "None",
          ],
          ["Supplier", more.supplier ?? "Not recorded"],
          ["Installed", more.installed ?? "Not recorded"],
          ["LIS", LIS_WORD[more.lis.state]],
          ["Software", e.firmware ?? "Not recorded"],
          ["Uptime this month", u === null ? "Not counted" : `${u} %`],
        ]}
      />
      <div className="-mx-1 min-w-0 overflow-x-auto px-1 pb-1">
        <Segments label="Equipment views" value={tab} onChange={setTab} options={tabs} />
      </div>
      {tab === "about" ? (
        <div className="grid gap-4 @3xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <HeldPanel e={e} />
            <PeekHead>Verification before use</PeekHead>
            <Related
              empty="Not verified yet: keep it out of service."
              rows={
                e.verified
                  ? [
                      {
                        key: "v",
                        title: e.verified.how,
                        note: `${e.verified.at} · ${e.verified.by}`,
                      },
                    ]
                  : []
              }
            />
            <PeekHead>Tests that stop when it is down · {tests.length}</PeekHead>
            <Related
              empty="No test runs on it directly."
              rows={tests.map((t) => ({ key: t.id, title: t.name, note: t.specimen }))}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <PeekHead>Reagents it uses · {items.length}</PeekHead>
            <Related
              empty="No reagent linked."
              rows={items.map((it) => ({
                key: it.id,
                title: it.name,
                note: <StockFlags flags={stockOf(s, it).flags} />,
              }))}
            />
          </div>
        </div>
      ) : tab === "pm" ? (
        <PmTable e={e} />
      ) : tab === "cal" ? (
        <CalTable e={e} />
      ) : tab === "faults" ? (
        <FaultTable e={e} />
      ) : tab === "users" ? (
        <UsersPanel e={e} />
      ) : tab === "modules" ? (
        <ModulesPanel e={e} />
      ) : tab === "service" ? (
        <ServicePanel e={e} />
      ) : (
        <TempTable e={e} />
      )}
      {live(e) ? (
        <span className="border-tk-line flex flex-wrap gap-1.5 border-t pt-3">
          {e.state === "down" || e.state === "pending" ? (
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "eqdown", id: e.id })}>
              {e.state === "down" ? "Back in service" : "Verify and put in service"}
            </Button>
          ) : cold ? (
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "eqtemp", id: e.id })}>
              Type a temperature
            </Button>
          ) : (
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "eqpm", ids: [e.id] })}>
              Log maintenance
            </Button>
          )}
          {cold || e.state !== "in_service" ? (
            <Button size="s" onClick={() => setAsk({ kind: "eqpm", ids: [e.id] })}>
              Log maintenance
            </Button>
          ) : null}
          <Button size="s" onClick={() => setAsk({ kind: "eqcal", id: e.id })}>
            Record calibration
          </Button>
          {e.state === "in_service" ? (
            <Button size="s" onClick={() => setAsk({ kind: "eqdown", id: e.id })}>
              Mark down
            </Button>
          ) : null}
          <Button
            size="s"
            tone="ghost"
            disabledReason={lead ? undefined : LEAD_ONLY}
            onClick={() => setAsk({ kind: "eqretire", id: e.id })}
          >
            Retire
          </Button>
        </span>
      ) : null}
    </FormDialog>
  );
}

function PmTable({ e }: { e: Equipment }) {
  const hist = e.logs.filter((l) => l.kind === "maintenance").map((l, i) => ({ ...l, i }));
  return (
    <div className="flex flex-col gap-3">
      <DataTable<PmTask>
        label={`${e.name} maintenance schedule`}
        rows={tasks(e)}
        rowKey={(x) => x.what}
        empty={<span className="text-cap text-tk-ink-3">Nothing scheduled.</span>}
        columns={[
          {
            key: "what",
            head: "Task",
            primary: true,
            cell: (x) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink">{x.what}</span>
                <span className="text-cap text-tk-ink-3">{x.every}</span>
              </span>
            ),
          },
          {
            key: "freq",
            head: "Kind",
            cell: (x) => <Tag>{x.freq ? EVERY_WORD[x.freq] : "Other"}</Tag>,
          },
          { key: "who", head: "Who", cell: (x) => (x.who ? WHO_WORD[x.who] : "The user") },
          { key: "last", head: "Last done", cell: (x) => x.last ?? "Not logged" },
          {
            key: "due",
            head: "Next",
            cell: (x) =>
              dueIn(x) < 0 ? <Tag state="doing">{dueWord(dueIn(x))}</Tag> : shortDay(x.due),
          },
        ]}
      />
      <PeekHead>History</PeekHead>
      <DataTable<(typeof hist)[number]>
        label={`${e.name} maintenance history`}
        rows={hist}
        rowKey={(l) => `${l.i}`}
        empty={<span className="text-cap text-tk-ink-3">No maintenance logged yet.</span>}
        columns={[
          { key: "at", head: "When", primary: true, cell: (l) => l.at },
          { key: "what", head: "What was done", cell: (l) => l.what },
          { key: "by", head: "By", cell: (l) => l.by },
        ]}
      />
    </div>
  );
}

function CalTable({ e }: { e: Equipment }) {
  const rows = (e.cals ?? []).map((c, i) => ({ ...c, i }));
  return (
    <div className="flex flex-col gap-3">
      <span className="text-ui text-tk-ink-2">
        {e.calEvery ?? "No calibration interval set"}
        {e.calDue ? ` · next ${e.calDue} (${dueWord(e.calDueIn ?? 0).toLowerCase()})` : ""}
      </span>
      <DataTable<(typeof rows)[number]>
        label={`${e.name} calibration records`}
        rows={rows}
        rowKey={(c) => `${c.i}`}
        empty={<span className="text-cap text-tk-ink-3">No calibration recorded.</span>}
        columns={[
          {
            key: "at",
            head: "When",
            primary: true,
            cell: (c) => (
              <span className="flex flex-col py-1">
                <span className="text-tk-ink">{c.at}</span>
                <span className="text-cap text-tk-ink-3">{CAL_KIND_WORD[c.kind]}</span>
              </span>
            ),
          },
          { key: "by", head: "By", cell: (c) => c.by },
          {
            key: "cert",
            head: "Certificate",
            cell: (c) => (c.cert ? <Code>{c.cert}</Code> : "None"),
          },
          { key: "trace", head: "Traceability", cell: (c) => c.trace },
          {
            key: "res",
            head: "Result",
            cell: (c) => (
              <span className="flex flex-col items-start gap-0.5">
                {c.passed ? (
                  <StatusTag tone="ok">Passed</StatusTag>
                ) : (
                  <StatusTag tone="caution">Failed</StatusTag>
                )}
                <span className="text-cap text-tk-ink-3">
                  {c.reviewedBy ? `Reviewed by ${c.reviewedBy}` : "Not reviewed"}
                </span>
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

function FaultTable({ e }: { e: Equipment }) {
  return (
    <DataTable<EqFault>
      label={`${e.name} faults and repairs`}
      rows={e.faults ?? []}
      rowKey={(f) => f.id}
      empty={<span className="text-cap text-tk-ink-3">No fault logged.</span>}
      columns={[
        {
          key: "what",
          head: "Fault",
          primary: true,
          cell: (f) => (
            <span className="flex flex-col py-1">
              <span className="text-tk-ink">{f.what}</span>
              <span className="text-cap text-tk-ink-3">{f.at}</span>
            </span>
          ),
        },
        {
          key: "ticket",
          head: "Repair order",
          cell: (f) => (
            <span className="flex flex-col">
              {f.ticket ? <Code>{f.ticket}</Code> : <span>No ticket</span>}
              <span className="text-cap text-tk-ink-3">{f.engineer ?? "Fixed in the lab"}</span>
            </span>
          ),
        },
        {
          key: "mins",
          head: "Downtime",
          align: "right",
          cell: (f) => (
            <span className={NUM}>
              {minsWord(f.mins)}
              {f.open ? " so far" : ""}
            </span>
          ),
        },
        {
          key: "fix",
          head: "Repair",
          cell: (f) =>
            f.open ? (
              <Tag state="doing">Open</Tag>
            ) : (
              <span className="flex flex-col">
                <span>{f.fixed ?? "Fixed"}</span>
                <span className="text-cap text-tk-ink-3">Back {f.back}</span>
              </span>
            ),
        },
      ]}
    />
  );
}

function TempTable({ e }: { e: Equipment }) {
  const b = e.band!;
  const today = (["am", "pm"] as const).map((slot) => {
    const r = e.temps?.find((t) => t.slot === slot);
    return { day: `Today ${slot}`, r };
  });
  return (
    <div className="flex flex-col gap-3">
      <span className="text-ui text-tk-ink-2">
        Band {b.lo} to {b.hi} °C · {b.source}
      </span>
      <Related
        empty=""
        rows={today.map(({ day, r }) => ({
          key: day,
          title: `${day} · ${r ? r.value : "not typed yet"}`,
          note: r ? r.by : day.endsWith("pm") ? "Due after 14:00" : "Due at 08:00",
          action: r ? (
            r.inBand ? (
              <StatusTag tone="ok">Inside the band</StatusTag>
            ) : (
              <StatusTag tone="caution">Outside the band</StatusTag>
            )
          ) : undefined,
        }))}
      />
      <DataTable<NonNullable<Equipment["tempDays"]>[number]>
        label={`${e.name} temperature log`}
        rows={e.tempDays ?? []}
        rowKey={(d) => d.day}
        empty={<span className="text-cap text-tk-ink-3">No earlier readings.</span>}
        columns={[
          { key: "day", head: "Day", primary: true, cell: (d) => d.day },
          { key: "am", head: "Morning", align: "right", cell: (d) => d.am },
          { key: "pm", head: "Afternoon", align: "right", cell: (d) => d.pm },
          {
            key: "st",
            head: "State",
            cell: (d) =>
              d.out ? (
                <StatusTag tone="caution">Outside the band</StatusTag>
              ) : (
                <StatusTag tone="ok">Inside</StatusTag>
              ),
          },
        ]}
      />
    </div>
  );
}

/* ─── Log maintenance ────────────────────────────────────────────────────────────────────────────── */

function MaintDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [pick, setPick] = useState(ids);
  const list = s.equipment.filter((e) => pick.includes(e.id));
  const key = (e: Equipment, x: PmTask) => `${e.id}|${x.what}`;
  const [done, setDone] = useState<Set<string>>(
    () =>
      new Set(
        s.equipment
          .filter((e) => ids.includes(e.id))
          .flatMap((e) =>
            tasks(e)
              .filter((x) => dueIn(x) <= 0)
              .map((x) => key(e, x)),
          ),
      ),
  );
  const [who, setWho] = useState<EqWho>("user");
  const [card, setCard] = useState("");
  const [other, setOther] = useState("");
  const [dev, setDev] = useState("");
  const ticked = list.flatMap((e) =>
    tasks(e)
      .filter((x) => done.has(key(e, x)))
      .map((x) => ({ e, x })),
  );
  const toggle = (k: string) =>
    setDone((d) => {
      const n = new Set(d);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const single = list.length === 1 ? list[0]! : null;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={single ? `Log maintenance · ${single.name}` : `Log maintenance · ${list.length} items`}
      description="Tick what was done. It goes on each machine's log."
      submit="Log it"
      missing={
        !list.length
          ? "Choose the equipment"
          : !ticked.length && other.trim().length < 3
            ? "Tick a task, or say what was done"
            : who !== "user" && card.trim().length < 2
              ? "Type the job card number"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const { e, x } of ticked) {
            const y = d.equipment.find((q) => q.id === e.id)!;
            const t = y.schedule.find((q) => q.what === x.what)!;
            t.overdue = false;
            t.last = `today ${NOW.time}`;
            if (t.freq) {
              t.dueIn = NEXT[t.freq].days;
              t.due = NEXT[t.freq].due;
            }
            y.logs.unshift({
              at: `today ${NOW.time}`,
              kind: "maintenance",
              what: `${x.what}${who !== "user" ? ` (${WHO_WORD[who].toLowerCase()}, job card ${card.trim()})` : ""}${dev.trim() ? `; deviation: ${dev.trim()}` : ""}`,
              by: me,
            });
            log(d, me, "Equipment", "Logged maintenance", `${y.name} · ${x.what}`);
          }
          if (other.trim())
            for (const e of list) {
              const y = d.equipment.find((q) => q.id === e.id)!;
              y.logs.unshift({
                at: `today ${NOW.time}`,
                kind: "maintenance",
                what: other.trim(),
                by: me,
              });
              log(d, me, "Equipment", "Logged maintenance", `${y.name} · ${other.trim()}`);
            }
        });
        say(
          `Logged ${ticked.length + (other.trim() ? list.length : 0)} on ${list.length === 1 ? list[0]!.name : `${list.length} items`}.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Maintenance · ${ticked.length} task${ticked.length === 1 ? "" : "s"}`}
              lines={[
                ...ticked.slice(0, 6).map(({ e, x }) => `${e.name}: ${x.what}`),
                ticked.length > 6 && `and ${ticked.length - 6} more`,
                other.trim() && `Also: ${other.trim()}`,
                who !== "user" && `${WHO_WORD[who]} · job card ${card.trim() || "…"}`,
                dev.trim() && `Deviation from the maker's schedule: ${dev.trim()}`,
                "Next due dates move on",
                byLine(me),
              ]}
            />
            {single ? (
              <Side label="Last maintenance logged">
                <Related
                  empty="Nothing logged yet."
                  rows={single.logs
                    .filter((l) => l.kind === "maintenance")
                    .slice(0, 3)
                    .map((l, i) => ({ key: `${i}`, title: l.what, note: `${l.at} · ${l.by}` }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        {ids.length <= 1 ? (
          <PickField
            label="Equipment"
            value={pick[0] ?? ""}
            onChange={(id) => {
              setPick([id]);
              const e = s.equipment.find((x) => x.id === id)!;
              setDone(
                new Set(
                  tasks(e)
                    .filter((x) => dueIn(x) <= 0)
                    .map((x) => key(e, x)),
                ),
              );
            }}
            options={s.equipment.filter(live).map((x) => ({ value: x.id, label: x.name }))}
          />
        ) : null}
        <Group label="Tasks on the schedule">
          {list.map((e) => (
            <div key={e.id} className="flex min-w-0 flex-col gap-1.5">
              {list.length > 1 ? (
                <span className="text-ui text-tk-ink font-semibold">{e.name}</span>
              ) : null}
              {tasks(e).length ? (
                tasks(e).map((x) => (
                  <Checkbox
                    key={x.what}
                    label={
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        {x.what}
                        <Tag>{x.freq ? EVERY_WORD[x.freq] : "Other"}</Tag>
                        {dueIn(x) < 0 ? <Tag state="doing">{dueWord(dueIn(x))}</Tag> : null}
                      </span>
                    }
                    note={`${x.every} · last ${x.last ?? "not logged"}`}
                    checked={done.has(key(e, x))}
                    onChange={() => toggle(key(e, x))}
                  />
                ))
              ) : (
                <span className="text-cap text-tk-ink-3">Nothing scheduled.</span>
              )}
            </div>
          ))}
        </Group>
        <TextField label="Anything else done" optional value={other} onChange={setOther} />
        <ChipPick<EqWho> label="Done by" value={who} onChange={setWho} options={opts(WHO_WORD)} />
        {who !== "user" ? (
          <TextField
            label="Job card number"
            hint="Endorsed by the engineer and the lab (MoH equipment guidelines 2024, 4.3.1)"
            value={card}
            onChange={setCard}
          />
        ) : null}
        <TextField
          label="Deviation from the maker's schedule"
          optional
          hint="ISO 15189 6.4.5 asks for it to be recorded"
          value={dev}
          onChange={setDev}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Mark down, back in service, verify before use ──────────────────────────────────────────────── */

const FAULT_WORD = {
  error: "Error on the screen",
  start: "Will not start",
  cal: "Calibration fails",
  qc: "QC keeps failing",
  power: "Power or UPS",
  safety: "Safety incident",
  other: "Something else",
} as const;
const EFFECT_WORD = {
  all: "All its tests stop",
  some: "Some tests stop",
  none: "No test affected",
} as const;
const COVER_WORD = {
  backup: "Use the backup",
  refer: "Refer to a partner",
  hold: "Hold samples",
  manual: "Manual method",
} as const;
const ENG_WORD = {
  hospital: "Hospital biomedical engineer",
  regional: "Regional equipment workshop",
  maker: "Supplier under contract",
} as const;
const FIXED_WORD = {
  engineer: "Repaired by the engineer",
  part: "Part replaced",
  maker: "Supplier's service visit",
  restart: "Restarted; self-check passed",
  other: "Something else",
} as const;
const VERIFY_WORD = {
  qc: "QC and a patient comparison",
  spec: "Checked against the maker's specification",
  cert: "Commissioning or calibration certificate",
  self: "Function check passed",
} as const;
type Fault = keyof typeof FAULT_WORD;
type Effect = keyof typeof EFFECT_WORD;
type Cover = keyof typeof COVER_WORD;
type Eng = keyof typeof ENG_WORD;
type Fixed = keyof typeof FIXED_WORD;
type Verify = keyof typeof VERIFY_WORD;

function DownDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s } = useLab();
  const e = s.equipment.find((x) => x.id === id)!;
  return e.state === "in_service" ? (
    <MarkDown e={e} onClose={onClose} />
  ) : (
    <BackIn e={e} onClose={onClose} />
  );
}

function MarkDown({ e, onClose }: { e: Equipment; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const tests = testsOn(e);
  const [fault, setFault] = useState<Fault | "">("");
  const [note, setNote] = useState("");
  const [effect, setEffect] = useState<Effect>(tests.length ? "all" : "none");
  const [cover, setCover] = useState<Cover | "">("");
  const [partner, setPartner] = useState("");
  const [eng, setEng] = useState<Eng>(e.contract ? "maker" : "hospital");
  const [ticket, setTicket] = useState("");
  const [tell, setTell] = useState(tests.length > 0);
  const [nc, setNc] = useState<boolean | null>(null);
  const [incident, setIncident] = useState(true);
  const ncOn = nc ?? (fault === "qc" || fault === "cal" || fault === "safety");
  const why = reasonOf(FAULT_WORD, fault, note);
  const work = e.analyser
    ? s.specs.filter((x) => test(x.test).on === e.analyser && OPEN_WORK.includes(x.stage))
    : [];
  const recent = (e.faults ?? []).slice(0, 3);
  const pName = s.partners.find((p) => p.id === partner)?.name;
  const coverLine =
    cover === "refer"
      ? `Samples referred to ${pName ?? "…"}`
      : cover
        ? COVER_WORD[cover]
        : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Mark down · ${e.name}`}
      description="Labelled not in use until it is verified again."
      submit="Mark down"
      missing={
        !fault
          ? "Choose what is wrong"
          : fault === "other" && note.trim().length < 4
            ? "Describe the fault"
            : effect !== "none" && !cover
              ? "Say how the tests are covered"
              : cover === "refer" && !partner
                ? "Choose the partner lab"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === e.id)!;
          x.state = "down";
          x.downWhy = `${why}. ${ENG_WORD[eng]}${ticket.trim() ? `, ticket ${ticket.trim()}` : ""}.${coverLine ? ` ${coverLine}.` : ""}`;
          d.seq += 1;
          x.faults = [
            {
              id: `f${d.seq}`,
              at: `today ${NOW.time}`,
              what: why,
              mins: 0,
              open: true,
              ticket: ticket.trim() || undefined,
              engineer: ENG_WORD[eng],
              month: true,
            },
            ...(x.faults ?? []),
          ];
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind: "error",
            what: `Marked down: ${why}`,
            by: me,
          });
          log(d, me, "Equipment", "Marked down", `${x.name} · ${why} · ${EFFECT_WORD[effect]}`);
          if (tell)
            log(
              d,
              me,
              "Equipment",
              "Told users of a delay",
              `${x.name} · ${tests.map((t) => t.name).join(", ")}`,
            );
          if (fault === "safety" && incident)
            log(
              d,
              me,
              "Equipment",
              "Adverse incident reported",
              `${x.name} · to the supplier and NDA`,
            );
          if (ncOn) {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `${x.name} down: ${why}`,
              source: "equipment",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              actions: [],
            });
          }
        });
        say(`${e.name} is down.${ncOn ? " A nonconformity is open." : ""}`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Down · ${e.name}`}
              lines={[
                why || "…",
                EFFECT_WORD[effect],
                coverLine,
                `Repair order: ${ENG_WORD[eng]}${ticket.trim() ? `, ticket ${ticket.trim()}` : ""}`,
                tell && "Wards told their tests are delayed",
                fault === "safety" &&
                  incident &&
                  "Adverse incident reported to the supplier and NDA",
                ncOn && "Opens a nonconformity",
                byLine(me),
              ]}
            />
            <Side label={`Tests that stop · ${tests.length}`}>
              <Related
                empty="No test runs on it directly."
                rows={tests
                  .slice(0, 5)
                  .map((t) => ({ key: t.id, title: t.name, note: t.specimen }))}
              />
              {tests.length > 5 ? (
                <span className="text-cap text-tk-ink-3">
                  and {tests.length - 5} more; all show as down in the order menu
                </span>
              ) : (
                <span className="text-cap text-tk-ink-3">Shown as down in the order menu</span>
              )}
            </Side>
            {e.analyser ? (
              <Side label={`Waiting to run on it · ${work.length}`}>
                <Related
                  empty="Nothing waiting on it."
                  rows={work.slice(0, 5).map((x) => ({
                    key: x.id,
                    title: `${x.id} · ${test(x.test).name}`,
                    note: `${STAGE_WORD[x.stage]}${x.urgent ? " · urgent" : ""}`,
                  }))}
                />
              </Side>
            ) : null}
            <Side label="Recent faults">
              <Related
                empty="None logged."
                rows={recent.map((f) => ({
                  key: f.id,
                  title: f.what,
                  note: `${f.at} · ${minsWord(f.mins)}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick<Fault>
          label="What is wrong"
          value={fault}
          onChange={setFault}
          options={opts(FAULT_WORD)}
        />
        <TextField
          label={fault === "other" ? "The fault" : "Details"}
          optional={fault !== "other"}
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="Error code or message, as shown"
        />
        <ChipPick<Effect>
          label="Effect on tests"
          value={effect}
          onChange={setEffect}
          options={opts(EFFECT_WORD)}
        />
        {effect !== "none" ? (
          <ChipPick<Cover>
            label="How the tests are covered"
            value={cover}
            onChange={setCover}
            options={opts(COVER_WORD)}
          />
        ) : null}
        {cover === "refer" ? (
          <PickField
            label="Partner lab"
            value={partner}
            onChange={setPartner}
            placeholder="Choose"
            options={s.partners.map((p) => ({ value: p.id, label: p.name }))}
          />
        ) : null}
        <ChipPick<Eng>
          label="Repair order to"
          value={eng}
          onChange={setEng}
          options={opts(ENG_WORD)}
        />
        <TextField
          label="Ticket or job card number"
          optional
          value={ticket}
          onChange={setTicket}
          placeholder="As the engineer gives it"
        />
        <div className="flex flex-col gap-2">
          <Checkbox
            label="Tell the wards their tests are delayed"
            note="SLIPTA 4.9: and again when testing resumes"
            checked={tell}
            onChange={(x) => setTell(x.target.checked)}
          />
          <Checkbox
            label="Raise a nonconformity"
            note="Check results since the last good QC (ISO 15189 6.4.5 c)"
            checked={ncOn}
            onChange={(x) => setNc(x.target.checked)}
          />
          {fault === "safety" ? (
            <Checkbox
              label="Report an adverse incident to the supplier and NDA"
              note="ISO 15189 6.4.6"
              checked={incident}
              onChange={(x) => setIncident(x.target.checked)}
            />
          ) : null}
        </div>
      </DialogCols>
    </FormDialog>
  );
}

function BackIn({ e, onClose }: { e: Equipment; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const pending = e.state === "pending";
  const f = openFault(e);
  const tests = testsOn(e);
  const plans = tests.map((t) => ({ t, p: planFor(s, t.id) })).filter((x) => x.p);
  const [fixed, setFixed] = useState<Fixed | "">(pending ? "other" : "");
  const [note, setNote] = useState("");
  const [card, setCard] = useState(f?.ticket ?? "");
  const [decon, setDecon] = useState(false);
  const [qcOk, setQcOk] = useState(false);
  const [verify, setVerify] = useState<Verify | "">(e.analyser ? "qc" : "");
  const why = pending ? "Verified before first use" : reasonOf(FIXED_WORD, fixed, note);
  const qcNeeded = !!e.analyser;
  const held = plans.filter(({ p }) => qcStatus(s, p!.id) === "failed").map(({ t }) => t);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={pending ? `Verify before use · ${e.name}` : `Back in service · ${e.name}`}
      description="Verified before its next patient result (ISO 15189 6.4.3)."
      submit={pending ? "Put in service" : "Back in service"}
      extra={
        qcNeeded && plans.length ? (
          <Button onClick={() => setAsk({ kind: "qcrun", plan: plans[0]!.p!.id })}>
            Record a QC run
          </Button>
        ) : undefined
      }
      missing={
        !pending && !fixed
          ? "Choose what was fixed"
          : !pending && fixed === "other" && note.trim().length < 4
            ? "Describe the fix"
            : !verify
              ? "Choose how it was verified"
              : qcNeeded && !qcOk
                ? "Confirm QC passed after the repair"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === e.id)!;
          x.state = "in_service";
          x.downWhy = undefined;
          const of = x.faults?.find((q) => q.open);
          if (of) {
            of.open = false;
            of.fixed = why;
            of.back = `today ${NOW.time}`;
            if (card.trim()) of.ticket = card.trim();
          }
          if (pending)
            x.verified = { at: `today ${NOW.time}`, how: VERIFY_WORD[verify as Verify], by: me };
          if (decon && d.eqx) {
            d.eqx.more[x.id] ??= {
              users: [],
              decon: [],
              spares: [],
              lis: { state: "not_needed" },
              past: [],
            };
            d.eqx.more[x.id]!.decon.unshift({
              at: `today ${NOW.time}`,
              why: "Before repair",
              how: "Recorded with the repair",
              by: me,
              handedTo: of?.engineer,
              form: card.trim() || undefined,
            });
          }
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind: "repair",
            what: `${pending ? "Put in service" : "Back in service"}: ${why}; verified by ${VERIFY_WORD[verify as Verify]}`,
            by: me,
          });
          log(
            d,
            me,
            "Equipment",
            pending ? "Verified before use" : "Back in service",
            `${x.name} · ${why}`,
          );
        });
        say(`${e.name} is in service.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={pending ? "Verified and in service" : "Back in service"}
              lines={[
                e.name,
                why || "…",
                f &&
                  `${f.mins ? `Down for ${minsWord(f.mins)}` : `Down since ${f.at}`}${card.trim() ? ` · job card ${card.trim()}` : ""}`,
                ...held.map((t) => `${t.name} stays held until its QC passes`),
                decon && "Decontaminated before the repair",
                verify && `Verified by ${VERIFY_WORD[verify]}`,
                qcNeeded && qcOk && "QC passed after the repair",
                byLine(me),
              ]}
            />
            {plans.length ? (
              <Side label="QC on its tests now">
                <Related
                  empty=""
                  rows={plans.map(({ t, p }) => ({
                    key: t.id,
                    title: t.name,
                    action: <QcTag st={qcStatus(s, p!.id)} />,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        {!pending ? (
          <>
            {e.downWhy ? <span className="text-ui text-tk-ink-2">Down: {e.downWhy}</span> : null}
            <ChipPick<Fixed>
              label="What was fixed"
              value={fixed}
              onChange={setFixed}
              options={opts(FIXED_WORD)}
            />
            <TextField
              label={fixed === "other" ? "The fix" : "Details"}
              optional={fixed !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
              placeholder="Part number, what the engineer found"
            />
            <TextField label="Job card number" optional value={card} onChange={setCard} />
            <Checkbox
              label="Decontaminated before the engineer worked on it"
              note="ISO 15189 6.4.5 d"
              checked={decon}
              onChange={(x) => setDecon(x.target.checked)}
            />
          </>
        ) : null}
        <ChipPick<Verify>
          label="How it was verified"
          value={verify}
          onChange={setVerify}
          options={opts(VERIFY_WORD)}
        />
        {qcNeeded ? (
          <Checkbox
            label="QC passed on every level after the repair"
            note={
              plans.length
                ? "Record the run first if it is not on the desk"
                : "No QC plan on its tests"
            }
            checked={qcOk}
            onChange={(x) => setQcOk(x.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Calibration ────────────────────────────────────────────────────────────────────────────────── */

const TRACE_WORD = {
  insert: "Maker's calibrators; traceability on the insert",
  lab17025: "ISO/IEC 17025 calibration lab",
  crm: "Certified reference material",
  other: "Other means (ISO 15189 6.5.3 c)",
} as const;
const CAL_NEXT = {
  d30: { label: "In 30 days", due: "Sunday 10 January", days: 30 },
  m6: { label: "In 6 months", due: "June 2027", days: 182 },
  y1: { label: "In 12 months", due: "December 2027", days: 365 },
} as const;
type Trace = keyof typeof TRACE_WORD;
type CalNext = keyof typeof CAL_NEXT;

function CalDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [eid, setEid] = useState(id);
  const e = s.equipment.find((x) => x.id === eid)!;
  const [kind, setKind] = useState<CalRecord["kind"]>(e.analyser ? "maker" : "external");
  const [by, setBy] = useState("");
  const [cert, setCert] = useState("");
  const [trace, setTrace] = useState<Trace | "">(e.analyser ? "insert" : "");
  const [res, setRes] = useState<"pass" | "fail">("pass");
  const [reviewed, setReviewed] = useState(false);
  const [next, setNext] = useState<CalNext | "">(e.analyser ? "d30" : "y1");
  const [pull, setPull] = useState(true);
  const passed = res === "pass";
  const who = by.trim() || (kind === "external" ? "External provider" : me);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Record calibration · ${e.name}`}
      description="With its traceability and the next due date (ISO 15189 6.5)."
      submit="Record"
      missing={
        kind === "external" && by.trim().length < 3
          ? "Name the calibration provider"
          : kind === "external" && cert.trim().length < 2
            ? "Type the certificate number"
            : !trace
              ? "Choose the traceability"
              : passed && !reviewed
                ? "Confirm the record was reviewed before use"
                : passed && !next
                  ? "Choose when it is next due"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === eid)!;
          x.cals = [
            {
              at: `today ${NOW.time}`,
              kind,
              by: who,
              cert: cert.trim() || undefined,
              trace: TRACE_WORD[trace as Trace],
              passed,
              reviewedBy: reviewed ? me : undefined,
            },
            ...(x.cals ?? []),
          ];
          if (passed && next) {
            x.calDue = CAL_NEXT[next].due;
            x.calDueIn = CAL_NEXT[next].days;
          }
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind: "calibration",
            what: `Calibration ${passed ? "passed" : "failed"} · ${CAL_KIND_WORD[kind].toLowerCase()}${cert.trim() ? ` · ${cert.trim()}` : ""}`,
            by: me,
          });
          if (!passed && pull && x.state === "in_service") {
            x.state = "down";
            x.downWhy = "Calibration failed. Out of service until it passes.";
            d.seq += 1;
            x.faults = [
              {
                id: `f${d.seq}`,
                at: `today ${NOW.time}`,
                what: "Calibration failed",
                mins: 0,
                open: true,
                month: true,
              },
              ...(x.faults ?? []),
            ];
          }
          log(
            d,
            me,
            "Equipment",
            `Calibration ${passed ? "passed" : "failed"}`,
            `${x.name} · ${who}`,
          );
        });
        say(
          passed
            ? "Calibration recorded."
            : `Calibration failed.${pull ? ` ${e.name} is down.` : ""}`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`${e.name} · calibration ${passed ? "passed" : "failed"}`}
              lines={[
                `${CAL_KIND_WORD[kind]} · ${who}`,
                cert.trim() && `Certificate ${cert.trim()}`,
                trace ? TRACE_WORD[trace] : "Traceability …",
                passed && reviewed && `Reviewed before use by ${me}`,
                passed && next && `Next due ${CAL_NEXT[next].due}`,
                !passed && pull && "Taken out of service until it passes",
                byLine(me),
              ]}
              after="The interval is the lab's own, at least the maker's."
            />
            <Side label="Calibration history">
              <Related
                empty="None recorded."
                rows={(e.cals ?? []).slice(0, 3).map((c, i) => ({
                  key: `${i}`,
                  title: `${c.at} · ${c.passed ? "passed" : "failed"}`,
                  note: `${c.by}${c.cert ? ` · ${c.cert}` : ""}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Equipment"
          value={eid}
          onChange={setEid}
          options={s.equipment.filter(live).map((x) => ({ value: x.id, label: x.name }))}
        />
        <ChipPick<CalRecord["kind"]>
          label="Kind"
          value={kind}
          onChange={setKind}
          options={opts(CAL_KIND_WORD)}
        />
        <TextField
          label="Done by"
          optional={kind !== "external"}
          value={by}
          onChange={setBy}
          placeholder={kind === "external" ? "National calibration centre" : me}
        />
        <TextField
          label="Certificate number"
          optional={kind !== "external"}
          value={cert}
          onChange={setCert}
        />
        <ChipPick<Trace>
          label="Traceability"
          value={trace}
          onChange={setTrace}
          options={opts(TRACE_WORD)}
        />
        <Group label="Result">
          <Segments
            label="Result"
            value={res}
            onChange={setRes}
            options={[
              { value: "pass", label: "Passed" },
              { value: "fail", label: "Failed" },
            ]}
          />
        </Group>
        {passed ? (
          <>
            <Checkbox
              label="Certificate or record reviewed before use"
              note="SLIPTA 5.11 d"
              checked={reviewed}
              onChange={(x) => setReviewed(x.target.checked)}
            />
            <ChipPick<CalNext>
              label="Next due"
              value={next}
              onChange={setNext}
              options={(Object.keys(CAL_NEXT) as CalNext[]).map((k) => ({
                value: k,
                label: CAL_NEXT[k].label,
              }))}
            />
          </>
        ) : (
          <Checkbox
            label="Take it out of service until it passes"
            note="ISO 15189 6.5.2 f"
            checked={pull}
            onChange={(x) => setPull(x.target.checked)}
          />
        )}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Temperature ────────────────────────────────────────────────────────────────────────────────── */

const TEMP_ACT_WORD = {
  moved: "Moved contents to another fridge",
  quarantine: "Quarantined what is inside",
  recheck: "Adjusted it; recheck in 30 min",
  engineer: "Called the engineer",
} as const;
type TempAct = keyof typeof TEMP_ACT_WORD;

function TempDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const cold = s.equipment.filter((x) => x.band && live(x));
  const [eid, setEid] = useState(cold.some((x) => x.id === id) ? id : (cold[0]?.id ?? id));
  const e = s.equipment.find((x) => x.id === eid)!;
  const b = e.band ?? { lo: 2, hi: 8, source: "cold storage, EMHS Manual 2023" };
  const [temp, setTemp] = useState("");
  const [act, setAct] = useState<TempAct | "">("");
  const [note, setNote] = useState("");
  const slot = e.temps?.some((t) => t.slot === "am") ? "pm" : "am";
  const ok = /^-?\d+(\.\d)?$/.test(temp.trim());
  const v = ok ? Number(temp) : null;
  const inBand = v === null || (v >= b.lo && v <= b.hi);
  const band = `${b.lo} to ${b.hi} °C`;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Type a temperature · ${e.name}`}
      description={`Band ${band} · ${b.source}`}
      submit="Log it"
      missing={
        !ok
          ? "Type the reading, one decimal"
          : !inBand && !act
            ? "Say what was done about it"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === eid)!;
          const value = `${Number(temp).toFixed(1)} °C`;
          x.temps = [...(x.temps ?? []), { slot, value, inBand, by: me }];
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind: "temperature",
            what: `Reading ${slot}, ${value}${inBand ? "" : `: outside ${band}; ${TEMP_ACT_WORD[act as TempAct].toLowerCase()}`}`,
            by: me,
          });
          if (!inBand) {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `${x.name} outside ${band} (${value})`,
              source: "temperature",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              actions: [{ what: reasonOf(TEMP_ACT_WORD, act, note), who: me, done: true }],
            });
          }
          log(d, me, "Equipment", `Temperature reading, ${slot}`, `${x.name} · ${value}`);
        });
        say(inBand ? "Logged." : "Logged. Outside the band, so a nonconformity is open.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`${e.name} · reading ${slot}`}
              lines={[
                `${ok ? Number(temp).toFixed(1) : "…"} °C · ${inBand ? "inside" : "outside"} ${band}`,
                !inBand && act && reasonOf(TEMP_ACT_WORD, act, note),
                !inBand && "Opens a nonconformity; check the stock kept in it",
                byLine(me),
              ]}
            />
            <Side label="Readings today">
              <Related
                empty="None yet today."
                rows={(e.temps ?? []).map((t) => ({
                  key: t.slot,
                  title: `${t.slot === "am" ? "Morning" : "Afternoon"} · ${t.value}`,
                  note: t.by,
                }))}
              />
            </Side>
            <Side label="Earlier days">
              <Related
                empty="No earlier readings."
                rows={(e.tempDays ?? []).slice(0, 4).map((x) => ({
                  key: x.day,
                  title: `${x.day} · ${x.am} · ${x.pm}`,
                  action: x.out ? <StatusTag tone="caution">Outside</StatusTag> : undefined,
                }))}
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Equipment"
          value={eid}
          onChange={setEid}
          options={cold.map((x) => ({ value: x.id, label: x.name }))}
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">
            Reading, {slot === "am" ? "morning" : "afternoon"}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <Input
              aria-label={`Reading ${slot}, in degrees Celsius`}
              inputMode="decimal"
              unit="°C"
              value={temp}
              onChange={(x) => setTemp(x.target.value.replace(/[^\d.-]/g, ""))}
              className={cx("w-32", NUM)}
            />
            {ok ? (
              inBand ? (
                <StatusTag tone="ok">Inside {band}</StatusTag>
              ) : (
                <StatusTag tone="caution">Outside {band}</StatusTag>
              )
            ) : null}
          </span>
        </div>
        {ok && !inBand ? (
          <>
            <ChipPick<TempAct>
              label="What was done"
              value={act}
              onChange={setAct}
              options={opts(TEMP_ACT_WORD)}
            />
            <TextField label="Details" optional value={note} onChange={setNote} rows={2} />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Add equipment ──────────────────────────────────────────────────────────────────────────────── */

const ADD_VERIFY = { ...VERIFY_WORD, later: "Not yet: keep it out of service" } as const;
type AddVerify = keyof typeof ADD_VERIFY;
/** A first schedule by type: the maker's manual replaces it (WHO maintenance manual 2008, sample routines). */
const FIRST_TASKS: Partial<Record<EqType, [string, Every][]>> = {
  analyser: [
    ["Daily maintenance", "daily"],
    ["Weekly maintenance", "weekly"],
  ],
  centrifuge: [["Clean bowl and rotor, check the lid lock", "monthly"]],
  cold: [
    ["Temperature reading", "daily"],
    ["Clean inside, check the door gasket", "monthly"],
  ],
  microscope: [["Clean and check optics", "weekly"]],
  safety: [["Decontaminate surfaces, read the manometer", "weekly"]],
  measure: [["Clean, check seals and tips", "six_monthly"]],
  incubator: [["Temperature reading", "daily"]],
  power: [["Battery and load test", "monthly"]],
};

function AddDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [name, setName] = useState("");
  const [type, setType] = useState<EqType | "">("");
  const [sec, setSec] = useState<SectionId | "">("");
  const [make, setMake] = useState("");
  const [serial, setSerial] = useState("");
  const [asset, setAsset] = useState("");
  const [where, setWhere] = useState("");
  const [held, setHeld] = useState<keyof typeof HELD_WORD | "">("");
  const [cond, setCond] = useState<keyof typeof COND_WORD | "">("");
  const [warranty, setWarranty] = useState("");
  const [contract, setContract] = useState("");
  const [supplier, setSupplier] = useState("");
  const [installed, setInstalled] = useState("");
  const [lis, setLis] = useState<keyof typeof LIS_WORD | "">("");
  const [verify, setVerify] = useState<AddVerify | "">("");
  const dupes = s.equipment.filter(
    (e) =>
      (serial.trim().length > 2 && e.serial?.toLowerCase() === serial.trim().toLowerCase()) ||
      (name.trim().length > 3 && e.name.toLowerCase() === name.trim().toLowerCase()),
  );
  const serialTaken = dupes.some((e) => e.serial?.toLowerCase() === serial.trim().toLowerCase());
  const goLive = verify && verify !== "later";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Add equipment"
      description="On the register with its verification before use (ISO 15189 6.4.3, 6.4.7)."
      submit="Add to the register"
      missing={
        name.trim().length < 3
          ? "Type the name"
          : !type
            ? "Choose the type"
            : !sec
              ? "Choose the section"
              : serial.trim().length < 3
                ? "Type the serial number"
                : serialTaken
                  ? "This serial is already on the register"
                  : !held
                    ? "Say how the lab holds it"
                    : !cond
                      ? "Choose its condition when received"
                      : !lis
                        ? "Say how its results reach the LIS"
                        : !verify
                          ? "Say how it was verified"
                          : goLive && !lead
                            ? "Verification is approved by the lead; choose Not yet"
                            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          const t = type as EqType;
          d.equipment.push({
            id: `eq${d.seq}`,
            name: name.trim(),
            kind: TYPE_ONE[t],
            type: t,
            section: sec as SectionId,
            state: goLive ? "in_service" : "pending",
            make: make.trim() || undefined,
            serial: serial.trim(),
            asset: asset.trim() || undefined,
            location: where.trim() || undefined,
            held: held as keyof typeof HELD_WORD,
            received: NOW.day,
            condition: cond as keyof typeof COND_WORD,
            warrantyTo: warranty.trim() || undefined,
            warrantyOk: !!warranty.trim(),
            contract: contract.trim()
              ? { who: contract.trim(), ref: "Not recorded", until: "Not recorded" }
              : undefined,
            verified: goLive
              ? { at: `today ${NOW.time}`, how: ADD_VERIFY[verify as AddVerify], by: me }
              : undefined,
            band:
              t === "cold" ? { lo: 2, hi: 8, source: "cold storage, EMHS Manual 2023" } : undefined,
            temps: t === "cold" || t === "incubator" ? [] : undefined,
            cals: [],
            faults: [],
            schedule: (FIRST_TASKS[t] ?? []).map(([what, f]) => ({
              what,
              every: `${EVERY_WORD[f]} (until the maker's schedule is set)`,
              due: NEXT[f].due,
              dueIn: NEXT[f].days,
              freq: f,
              who: "user" as const,
            })),
            logs: [
              {
                at: `today ${NOW.time}`,
                kind: "maintenance",
                what: goLive
                  ? `Added and verified: ${ADD_VERIFY[verify as AddVerify]}`
                  : "Added; awaiting verification",
                by: me,
              },
            ],
          });
          d.eqx ??= { more: {}, power: [], rooms: [] };
          d.eqx.more[`eq${d.seq}`] = {
            supplier: supplier.trim() || undefined,
            installed: installed.trim() || undefined,
            users: [],
            decon: [],
            spares: [],
            lis: { state: lis as keyof typeof LIS_WORD },
            past: [],
            months: 1,
          };
          log(d, me, "Equipment", "Added equipment", `${name.trim()} · ${serial.trim()}`);
        });
        say(
          goLive
            ? `${name.trim()} is on the register and in service.`
            : `${name.trim()} is on the register, awaiting verification.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={name.trim() || "New equipment"}
              lines={[
                type &&
                  `${TYPE_ONE[type]} · ${sec ? (sec === "ref" ? "Referral" : SECTION_WORD[sec]) : "…"}`,
                `Serial ${serial.trim() || "…"}${asset.trim() ? ` · asset ${asset.trim()}` : ""}`,
                held &&
                  `${HELD_WORD[held]}${cond ? `, ${COND_WORD[cond].toLowerCase()}` : ""}, received ${NOW.day}`,
                supplier.trim() && `Supplier: ${supplier.trim()}`,
                installed.trim() && `Installed ${installed.trim()}`,
                lis && `LIS: ${LIS_WORD[lis].toLowerCase()}`,
                warranty.trim() && `Warranty until ${warranty.trim()}`,
                contract.trim() && `Service contract: ${contract.trim()}`,
                verify
                  ? goLive
                    ? `In service · verified: ${ADD_VERIFY[verify].toLowerCase()}`
                    : "Awaiting verification: not used for patients"
                  : "…",
                type && FIRST_TASKS[type] && "A first schedule until the maker's is typed in",
                byLine(me),
              ]}
            />
            <Side label="Already on the register">
              <Related
                empty="No match by name or serial."
                rows={dupes.map((e) => ({
                  key: e.id,
                  title: e.name,
                  note: `${e.serial ?? "No serial"} · ${e.location ?? ""}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <TextField
          label="Name on the register"
          value={name}
          onChange={setName}
          placeholder="Centrifuge 3"
        />
        <ChipPick<EqType>
          label="Type"
          value={type}
          onChange={setType}
          options={(Object.keys(TYPE_ONE) as EqType[]).map((t) => ({
            value: t,
            label: TYPE_ONE[t],
          }))}
        />
        <ChipPick<SectionId>
          label="Section"
          value={sec}
          onChange={setSec}
          options={[
            { value: "chem", label: SECTION_WORD.chem },
            { value: "haem", label: SECTION_WORD.haem },
            { value: "ref", label: "Referral" },
          ]}
        />
        <div className="grid gap-3 @lg:grid-cols-2">
          <TextField label="Make and model" optional value={make} onChange={setMake} />
          <TextField label="Serial number" value={serial} onChange={setSerial} />
          <TextField
            label="Asset number"
            optional
            hint="Year and number, for example 26-001 (WHO LQMS 3-4)"
            value={asset}
            onChange={setAsset}
          />
          <TextField label="Location" optional value={where} onChange={setWhere} />
        </div>
        <ChipPick<keyof typeof HELD_WORD>
          label="Held as"
          value={held}
          onChange={setHeld}
          options={opts(HELD_WORD)}
        />
        <ChipPick<keyof typeof COND_WORD>
          label="Condition when received"
          value={cond}
          onChange={setCond}
          options={opts(COND_WORD)}
        />
        <div className="grid gap-3 @lg:grid-cols-2">
          <TextField label="Warranty until" optional value={warranty} onChange={setWarranty} />
          <TextField
            label="Service contract with"
            optional
            value={contract}
            onChange={setContract}
          />
          <TextField label="Supplier" optional value={supplier} onChange={setSupplier} />
          <TextField
            label="Installed on"
            optional
            value={installed}
            onChange={setInstalled}
            placeholder={NOW.day}
          />
        </div>
        <ChipPick<keyof typeof LIS_WORD>
          label="Results to the LIS"
          value={lis}
          onChange={setLis}
          options={opts(LIS_WORD)}
        />
        <ChipPick<AddVerify>
          label="Verification before use"
          value={verify}
          onChange={setVerify}
          options={opts(ADD_VERIFY).map((o) =>
            o.value !== "later" && !lead ? { ...o, disabledReason: LEAD_ONLY } : o,
          )}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Retire ─────────────────────────────────────────────────────────────────────────────────────── */

const RETIRE_WORD = {
  beyond: "Beyond repair",
  obsolete: "Obsolete; parts no longer made",
  cost: "Uneconomical to repair",
  replaced: "Replaced",
  unsafe: "Unsafe",
} as const;
const ROUTE_WORD = {
  survey: "Board of survey (PPDA)",
  supplier: "Back to the placing supplier",
  salvage: "Salvage parts, then board of survey",
} as const;
type Retire = keyof typeof RETIRE_WORD;
type Route = keyof typeof ROUTE_WORD;

function RetireDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const e = s.equipment.find((x) => x.id === id)!;
  const [why, setWhy] = useState<Retire | "">("");
  const [route, setRoute] = useState<Route | "">(e.held === "placement" ? "supplier" : "");
  const [decon, setDecon] = useState(false);
  const [label, setLabel] = useState(false);
  const tests = testsOn(e);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Retire · ${e.name}`}
      description="Labelled, decontaminated and out of the workflow (SLIPTA 5.9)."
      submit="Retire"
      missing={
        !lead
          ? LEAD_ONLY
          : !why
            ? "Choose why"
            : !route
              ? "Choose where it goes"
              : !decon
                ? "Confirm it was decontaminated"
                : !label
                  ? "Confirm it is labelled and moved"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === id)!;
          x.state = "retired";
          x.retired = {
            at: `today ${NOW.time}`,
            why: `${RETIRE_WORD[why as Retire]}; ${ROUTE_WORD[route as Route].toLowerCase()}`,
            by: me,
          };
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind: "repair",
            what: `Retired: ${RETIRE_WORD[why as Retire]}`,
            by: me,
          });
          log(d, me, "Equipment", "Retired equipment", `${x.name} · ${RETIRE_WORD[why as Retire]}`);
        });
        say(`${e.name} is retired.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Retired · ${e.name}`}
              lines={[
                `${e.serial ?? "No serial"} · ${e.asset ?? "no asset number"}`,
                why && RETIRE_WORD[why],
                route && ROUTE_WORD[route],
                decon && "Decontaminated before handover",
                byLine(me),
              ]}
              after="Its records stay for the life of the equipment and after (ISO 15189 6.4.7)."
            />
            {tests.length ? (
              <Side label={`Tests that run on it · ${tests.length}`}>
                <Related
                  empty=""
                  rows={tests.map((t) => ({
                    key: t.id,
                    title: t.name,
                    note: "Move to another analyser in Set-up first",
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <ChipPick<Retire> label="Why" value={why} onChange={setWhy} options={opts(RETIRE_WORD)} />
        <ChipPick<Route>
          label="Where it goes"
          value={route}
          onChange={setRoute}
          options={opts(ROUTE_WORD)}
        />
        <div className="flex flex-col gap-2">
          <Checkbox
            label="Decontaminated"
            note="MoH equipment guidelines 2024, 4.6"
            checked={decon}
            onChange={(x) => setDecon(x.target.checked)}
          />
          <Checkbox
            label="Labelled not in use and moved out of the workflow"
            checked={label}
            onChange={(x) => setLabel(x.target.checked)}
          />
        </div>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Which dialog is open ───────────────────────────────────────────────────────────────────────── */

export function EquipmentDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "eqlog")
    return ask.log === "temperature" ? (
      <TempDialog key={ask.id} id={ask.id} onClose={close} />
    ) : ask.log === "calibration" ? (
      <CalDialog key={ask.id} id={ask.id} onClose={close} />
    ) : (
      <MaintDialog key={ask.id} ids={[ask.id]} onClose={close} />
    );
  if (ask.kind === "eqpm")
    return <MaintDialog key={ask.ids.join()} ids={ask.ids} onClose={close} />;
  if (ask.kind === "eqdown") return <DownDialog id={ask.id} onClose={close} />;
  if (ask.kind === "eqcal") return <CalDialog key={ask.id} id={ask.id} onClose={close} />;
  if (ask.kind === "eqtemp") return <TempDialog key={ask.id} id={ask.id} onClose={close} />;
  if (ask.kind === "eqadd") return <AddDialog onClose={close} />;
  if (ask.kind === "eqretire") return <RetireDialog id={ask.id} onClose={close} />;
  return <MoreDialogs ask={ask} onClose={close} />;
}
