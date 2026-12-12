/**
 * Equipment and Reagents and stock (live: /lab/quality?tab=equipment and tab=stock, with order and receive).
 * Equipment: the register, schedules, logs (maintenance, calibration, temperature, repair, error), down and back in
 * service, breakdowns through the hospital engineer. Stock: items by kind with their lots, first expiry first out,
 * acceptance before a new lot is used, quarantine, counts, deliveries and order requests.
 */
import type { Equipment, LogKind, Lot, LotState, Stage, StockItem, StockKind } from "./lab-data";
import { useState } from "react";
import {
  CalendarClockIcon,
  PackageCheckIcon,
  PackageXIcon,
  PowerOffIcon,
  ThermometerIcon,
  TimerIcon,
  WrenchIcon,
} from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  cx,
  Input,
  NUM,
  Segments,
  StatusTag,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, PickField, TextField } from "./desk-frame";
import {
  Change,
  DialogCols,
  Figures,
  Group,
  PeekFacts,
  PeekHead,
  PeekTable,
  Related,
  Side,
} from "./desk-parts";
import {
  analyser,
  KIND_WORD,
  LEAD_ONLY,
  log,
  LOT_WORD,
  NOW,
  SECTION_WORD,
  STAGE_WORD,
  test,
  useLab,
} from "./lab-data";
import { byLine, opts, reasonOf, Recorded, ServiceTag } from "./lab-parts";

/* ─── Equipment ───────────────────────────────────────────────────────────────────────────────────── */

const LOG_WORD: Record<LogKind, string> = {
  maintenance: "Maintenance",
  calibration: "Calibration",
  temperature: "Temperature",
  repair: "Repair",
  error: "Error or fault",
};

export function EquipmentPage() {
  const { s, setAsk, view, setView } = useLab();
  const openId = view("equipment", "") || null;
  const [only, setOnly] = useState<"" | "down" | "overdue" | "temps">("");
  const overdue = (e: Equipment) => e.schedule.some((x) => x.overdue);
  const tempsDue = (e: Equipment) => !!e.temps && !e.temps.some((t) => t.slot === "pm");
  const rows = s.equipment.filter(
    (e) =>
      !only ||
      (only === "down" ? e.state === "down" : only === "overdue" ? overdue(e) : tempsDue(e)),
  );
  const flip = (k: typeof only) => setOnly(only === k ? "" : k);
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "In service",
            value: s.equipment.filter((e) => e.state === "in_service").length,
            note: `of ${s.equipment.length} on the register`,
            icon: WrenchIcon,
            open: () => setOnly(""),
            on: !only,
          },
          {
            label: "Down",
            value: s.equipment.filter((e) => e.state === "down").length,
            note: "Breakdowns go to the engineer",
            icon: PowerOffIcon,
            open: () => flip("down"),
            on: only === "down",
          },
          {
            label: "Maintenance overdue",
            value: s.equipment.filter(overdue).length,
            note: "Past its schedule",
            icon: CalendarClockIcon,
            open: () => flip("overdue"),
            on: only === "overdue",
          },
          {
            label: "Temperatures due",
            value: s.equipment.filter(tempsDue).length,
            note: "Fridges, am and pm",
            icon: ThermometerIcon,
            open: () => flip("temps"),
            on: only === "temps",
          },
        ]}
      />
      <PeekTable<Equipment>
        label="Equipment register"
        cols={[
          {
            key: "n",
            head: "Equipment",
            cell: (e) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{e.name}</span>
                <span className="text-cap text-tk-ink-3">
                  {e.kind} · {SECTION_WORD[e.section]}
                </span>
                <span className="flex flex-wrap gap-1">
                  <ServiceTag down={e.state === "down"} />
                  {overdue(e) ? <Tag state="doing">Maintenance overdue</Tag> : null}
                </span>
              </span>
            ),
          },
          {
            key: "next",
            head: "Next due",
            wide: true,
            cell: (e) => {
              const n = e.schedule[0];
              return n ? (
                <span className="flex flex-col">
                  <span>{n.what}</span>
                  <span className="text-cap text-tk-ink-3">{n.due}</span>
                </span>
              ) : (
                "Nothing scheduled"
              );
            },
          },
          {
            key: "last",
            head: "Last log",
            wide: true,
            cell: (e) => (e.logs[0] ? `${e.logs[0].what} · ${e.logs[0].at}` : "No log yet"),
          },
        ]}
        groups={[{ title: "", rows }]}
        rowKey={(e) => e.id}
        open={openId}
        onOpen={(k) => setView("equipment", k ?? "")}
        empty="No equipment in this state."
        peek={(e) => (
          <>
            {e.state === "down" ? (
              <span className="text-ui text-tk-ink">
                Down: {e.downWhy}
                {e.analyser
                  ? ` Tests on ${analyser(e.analyser).name} show as down in the order menu.`
                  : ""}
              </span>
            ) : null}
            <div className="grid gap-4 @3xl:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1.5">
                <PeekHead>Schedule</PeekHead>
                <Related
                  rows={e.schedule.map((x, i) => ({
                    key: `${i}`,
                    title: (
                      <span className="flex flex-wrap items-center gap-2">
                        {x.what}
                        {x.overdue ? <Tag state="doing">Overdue</Tag> : null}
                      </span>
                    ),
                    note: `${x.every} · next ${x.due}`,
                  }))}
                  empty="Nothing scheduled."
                />
                {e.temps ? (
                  <>
                    <PeekHead>Temperatures today</PeekHead>
                    <Related
                      rows={(["am", "pm"] as const).map((slot) => {
                        const r = e.temps!.find((t) => t.slot === slot);
                        return {
                          key: slot,
                          title: `${slot} · ${r ? r.value : "not typed yet"}`,
                          note: r ? `${r.by}` : slot === "pm" ? "Due after 14:00" : "Due at 08:00",
                          action: r ? (
                            r.inBand ? (
                              <StatusTag tone="ok">Inside the label band</StatusTag>
                            ) : (
                              <StatusTag tone="caution">Outside the label band</StatusTag>
                            )
                          ) : undefined,
                        };
                      })}
                      empty=""
                    />
                  </>
                ) : null}
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <PeekHead>Log</PeekHead>
                {e.logs.length ? (
                  <Timeline
                    label={`${e.name} log`}
                    events={e.logs.map((l, i) => ({
                      key: `${i}`,
                      at: l.at.replace("today ", ""),
                      title: `${LOG_WORD[l.kind]}: ${l.what}`,
                      by: l.by,
                    }))}
                  />
                ) : (
                  <span className="text-cap text-tk-ink-3">No log yet.</span>
                )}
              </div>
            </div>
            <span className="flex flex-wrap gap-1.5">
              <Button
                size="s"
                tone="primary"
                onClick={() =>
                  setAsk({ kind: "eqlog", id: e.id, log: e.temps ? "temperature" : "maintenance" })
                }
              >
                {e.temps ? "Type a temperature" : "Log maintenance"}
              </Button>
              {!e.temps ? (
                <Button
                  size="s"
                  onClick={() => setAsk({ kind: "eqlog", id: e.id, log: "calibration" })}
                >
                  Log calibration
                </Button>
              ) : null}
              <Button size="s" onClick={() => setAsk({ kind: "eqdown", id: e.id })}>
                {e.state === "down" ? "Back in service" : "Mark down"}
              </Button>
            </span>
          </>
        )}
      />
    </>
  );
}

function EqLogDialog({
  id,
  preset,
  onClose,
}: {
  id: string;
  preset?: LogKind;
  onClose: () => void;
}) {
  const { s, mut, say, me } = useLab();
  const [eid, setEid] = useState(id);
  const e = s.equipment.find((x) => x.id === eid)!;
  const [kind, setKind] = useState<LogKind>(preset ?? "maintenance");
  const [what, setWhat] = useState(
    e.schedule.find((x) => x.what.toLowerCase().includes(kind))?.what ?? "",
  );
  const [temp, setTemp] = useState("");
  const [inBand, setInBand] = useState<"yes" | "no">("yes");
  const slot = e.temps?.some((t) => t.slot === "am") ? "pm" : "am";
  const isTemp = kind === "temperature";
  const recent = e.logs.filter((l) => l.kind === kind).slice(0, 3);
  const due = e.schedule.filter((x) => x.overdue);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={isTemp ? "Type a temperature" : `Log ${LOG_WORD[kind].toLowerCase()}`}
      description="Goes on the machine's log and the audit trail."
      submit="Log it"
      missing={
        isTemp
          ? !/^-?\d+(\.\d)?$/.test(temp.trim())
            ? "Type the reading, one decimal"
            : undefined
          : what.trim().length < 3
            ? "Say what was done"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === eid)!;
          if (isTemp) {
            x.temps = [
              ...(x.temps ?? []),
              { slot, value: `${temp.trim()} °C`, inBand: inBand === "yes", by: me },
            ];
            if (inBand === "no") {
              d.seq += 1;
              d.ncs.unshift({
                id: `NC-00${d.seq}`,
                title: `${x.name} outside its label band (${temp.trim()} °C)`,
                source: "temperature",
                found: `today ${NOW.time}`,
                by: me,
                owner: null,
                status: "open",
                actions: [],
              });
            }
          }
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind,
            what: isTemp ? `Reading ${slot}, ${temp.trim()} °C` : what.trim(),
            by: me,
          });
          const sch = x.schedule.find((y) => y.what === what);
          if (sch) sch.overdue = false;
          log(
            d,
            me,
            "Equipment",
            isTemp ? `Temperature reading, ${slot}` : `Logged ${LOG_WORD[kind].toLowerCase()}`,
            `${x.name} · ${isTemp ? `${temp.trim()} °C` : what.trim()}`,
          );
        });
        say(
          isTemp && inBand === "no"
            ? "Logged. Outside the band, so a nonconformity is open."
            : "Logged.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be logged"
        aside={
          <>
            <Recorded
              head={`${e.name} · ${LOG_WORD[kind]}`}
              lines={[
                isTemp
                  ? `Reading ${slot}: ${temp.trim() || "…"} °C · ${inBand === "yes" ? "inside" : "outside"} the band on its label`
                  : what.trim() || "…",
                isTemp &&
                  inBand === "no" &&
                  "Opens a nonconformity: move what is inside and check with the maker",
                byLine(me),
              ]}
              after={
                isTemp
                  ? "The band is the one printed on the fridge and the reagent labels; the desk holds no number for it."
                  : undefined
              }
            />
            {!isTemp && due.length ? (
              <Side label={`Overdue on its schedule · ${due.length}`}>
                <Related
                  empty=""
                  rows={due.map((x) => ({
                    key: x.what,
                    title: x.what,
                    note: `Every ${x.every} · due ${x.due}`,
                  }))}
                />
              </Side>
            ) : null}
            <Side label={isTemp ? "Readings today" : `Last ${LOG_WORD[kind].toLowerCase()} logged`}>
              <Related
                empty="Nothing logged yet."
                rows={
                  isTemp
                    ? (e.temps ?? []).map((t) => ({
                        key: t.slot,
                        title: `${t.slot === "am" ? "Morning" : "Afternoon"} · ${t.value}`,
                        note: `${t.inBand ? "Inside" : "Outside"} the band · ${t.by}`,
                      }))
                    : recent.map((l, i) => ({
                        key: `${l.at}-${i}`,
                        title: l.what,
                        note: `${l.at} · ${l.by}`,
                      }))
                }
              />
            </Side>
          </>
        }
      >
        <PickField
          label="Equipment"
          value={eid}
          onChange={setEid}
          options={s.equipment.map((x) => ({ value: x.id, label: x.name }))}
        />
        <ChipPick<LogKind>
          label="What kind"
          value={kind}
          onChange={(k) => {
            setKind(k);
            setWhat(e.schedule.find((x) => x.what.toLowerCase().includes(k))?.what ?? "");
          }}
          options={opts(LOG_WORD)}
        />
        {isTemp ? (
          <>
            <div className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">Reading, {slot}</span>
              <Input
                aria-label={`Reading ${slot}, in degrees Celsius`}
                inputMode="decimal"
                unit="°C"
                value={temp}
                onChange={(x) => setTemp(x.target.value.replace(/[^\d.-]/g, ""))}
                className={cx("w-32", NUM)}
              />
            </div>
            <Group label="Against the band on its label">
              <Segments
                label="Against the band on its label"
                value={inBand}
                onChange={setInBand}
                options={[
                  { value: "yes", label: "Inside" },
                  { value: "no", label: "Outside" },
                ]}
              />
            </Group>
          </>
        ) : (
          <>
            <PickField
              label="From the schedule"
              value={e.schedule.some((x) => x.what === what) ? what : ""}
              onChange={setWhat}
              placeholder="Or type it below"
              options={e.schedule.map((x) => ({ value: x.what, label: x.what }))}
            />
            <TextField label="What was done" value={what} onChange={setWhat} rows={2} />
          </>
        )}
      </DialogCols>
    </FormDialog>
  );
}

const FAULT_WORD = {
  error: "Error on the screen",
  start: "Will not start",
  cal: "Calibration fails",
  qc: "QC keeps failing",
  power: "Power or UPS",
  other: "Something else",
} as const;
const FIXED_WORD = {
  engineer: "Repaired by the engineer",
  part: "Part replaced",
  maker: "Maker's service visit",
  restart: "Restarted; self-check passed",
  other: "Something else",
} as const;
type Fault = keyof typeof FAULT_WORD;
type Fixed = keyof typeof FIXED_WORD;
const OPEN_WORK: Stage[] = ["received", "analyser"];

function EqDownDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const e = s.equipment.find((x) => x.id === id)!;
  const down = e.state === "down";
  const [fault, setFault] = useState<Fault | "">("");
  const [fixed, setFixed] = useState<Fixed | "">("");
  const [note, setNote] = useState("");
  const [eng, setEng] = useState(true);
  const kind = down ? fixed : fault;
  const why = down ? reasonOf(FIXED_WORD, fixed, note) : reasonOf(FAULT_WORD, fault, note);
  const work = e.analyser
    ? s.specs.filter((x) => test(x.test).on === e.analyser && OPEN_WORK.includes(x.stage))
    : [];
  const recent = e.logs.filter((l) => l.kind === "error" || l.kind === "repair").slice(0, 3);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={down ? `Back in service · ${e.name}` : `Mark down · ${e.name}`}
      description={
        down
          ? "Say what was fixed. QC must pass before its results are released."
          : "Its tests show as down in the order menu until it is back."
      }
      submit={down ? "Back in service" : "Mark down"}
      missing={
        !kind
          ? down
            ? "Choose what was fixed"
            : "Choose what is wrong"
          : kind === "other" && note.trim().length < 4
            ? down
              ? "Describe the fix"
              : "Describe the fault"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.equipment.find((y) => y.id === id)!;
          x.state = down ? "in_service" : "down";
          x.downWhy = down
            ? undefined
            : `${why}.${eng ? " Breakdown reported to the hospital engineer." : ""}`;
          x.logs.unshift({
            at: `today ${NOW.time}`,
            kind: down ? "repair" : "error",
            what: down ? `Back in service: ${why}` : `Marked down: ${why}`,
            by: me,
          });
          log(d, me, "Equipment", down ? "Back in service" : "Marked down", `${x.name} · ${why}`);
        });
        say(down ? `${e.name} is back in service. Run QC before releasing.` : `${e.name} is down.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={down ? "Back in service" : "Down"}
              lines={[
                e.name,
                why || "…",
                !down &&
                  e.analyser &&
                  `Tests on ${analyser(e.analyser).name} show as down in the order menu`,
                !down && eng && "A breakdown request goes to the hospital engineer",
                down && e.analyser && "QC runs before the next patient result",
                byLine(me),
              ]}
            />
            {e.analyser && !down ? (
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
            <Side label="Recent faults and repairs">
              <Related
                empty="None logged."
                rows={recent.map((l, i) => ({
                  key: `${l.at}-${i}`,
                  title: l.what,
                  note: `${l.at} · ${l.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        {down ? (
          <>
            {e.downWhy ? <span className="text-ui text-tk-ink-2">Down: {e.downWhy}</span> : null}
            <ChipPick<Fixed>
              label="What was fixed"
              value={fixed}
              onChange={setFixed}
              options={opts(FIXED_WORD)}
            />
          </>
        ) : (
          <ChipPick<Fault>
            label="What is wrong"
            value={fault}
            onChange={setFault}
            options={opts(FAULT_WORD)}
          />
        )}
        <TextField
          label={kind === "other" ? (down ? "The fix" : "The fault") : "Details"}
          optional={kind !== "other"}
          value={note}
          onChange={setNote}
          rows={2}
          placeholder={down ? "Job card or part number" : "Error code or message, as shown"}
        />
        {!down ? (
          <Checkbox
            label="Report a breakdown to the hospital engineer"
            checked={eng}
            onChange={(x) => setEng(x.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

export function EquipmentDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (ask?.kind === "eqlog")
    return <EqLogDialog key={`${ask.id}${ask.log}`} id={ask.id} preset={ask.log} onClose={close} />;
  if (ask?.kind === "eqdown") return <EqDownDialog id={ask.id} onClose={close} />;
  return null;
}

/* ─── Stock ───────────────────────────────────────────────────────────────────────────────────────── */

const USABLE: LotState[] = ["accepted", "in_use"];
const onHand = (lots: Lot[], item: string) =>
  lots.filter((l) => l.item === item && USABLE.includes(l.state)).reduce((n, l) => n + l.qty, 0);
const fefo = (lots: Lot[], item: string) =>
  lots
    .filter((l) => l.item === item && USABLE.includes(l.state) && l.qty > 0)
    .sort((a, b) => a.months - b.months)[0];
const LOT_TAG: Record<LotState, "todo" | "doing" | "live" | "done"> = {
  received: "todo",
  in_acceptance: "doing",
  accepted: "live",
  in_use: "live",
  finished: "done",
  quarantined: "todo",
};

export function StockPage() {
  const { s, mut, say, me, lead, setAsk, view, setView } = useLab();
  const v = view("stock", "");
  const [only, setOnly] = useState<"" | "low" | "accept" | "expiring" | "quarantined">(
    v === "accept" ? "accept" : "",
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const has = (i: StockItem, k: typeof only) =>
    k === "low"
      ? onHand(s.lots, i.id) < i.reorder
      : k === "accept"
        ? s.lots.some(
            (l) => l.item === i.id && (l.state === "received" || l.state === "in_acceptance"),
          )
        : k === "expiring"
          ? s.lots.some((l) => l.item === i.id && USABLE.includes(l.state) && l.months <= 2)
          : k === "quarantined"
            ? s.lots.some((l) => l.item === i.id && l.state === "quarantined")
            : true;
  const items = s.items.filter((i) => has(i, only));
  const flip = (k: typeof only) => {
    setOnly(only === k ? "" : k);
    if (v) setView("stock", "");
  };
  const quarantine = (l: Lot, on: boolean) => {
    mut((d) => {
      const x = d.lots.find((y) => y.id === l.id)!;
      x.state = on ? "quarantined" : "accepted";
      log(d, me, "Stock", on ? "Quarantined a lot" : "Released a lot from quarantine", `${l.lot}`);
    });
    say(on ? `${l.lot} quarantined. It cannot be issued.` : `${l.lot} released from quarantine.`);
  };
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Below reorder level",
            value: s.items.filter((i) => has(i, "low")).length,
            note: "Sample levels",
            icon: PackageXIcon,
            open: () => flip("low"),
            on: only === "low",
          },
          {
            label: "Lots to accept",
            value: s.lots.filter((l) => l.state === "received" || l.state === "in_acceptance")
              .length,
            note: "Not usable until accepted",
            icon: PackageCheckIcon,
            open: () => flip("accept"),
            on: only === "accept",
          },
          {
            label: "Expiring in 2 months",
            value: s.lots.filter((l) => USABLE.includes(l.state) && l.months <= 2).length,
            note: "Issued first",
            icon: TimerIcon,
            open: () => flip("expiring"),
            on: only === "expiring",
          },
          {
            label: "Quarantined",
            value: s.lots.filter((l) => l.state === "quarantined").length,
            note: "Held, not issued",
            icon: PackageXIcon,
            open: () => flip("quarantined"),
            on: only === "quarantined",
          },
        ]}
      />
      <PeekTable<StockItem>
        label="Reagents and stock"
        cols={[
          {
            key: "n",
            head: "Item",
            cell: (i) => (
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-ui text-tk-ink font-semibold">{i.name}</span>
                <span className="text-cap text-tk-ink-3">
                  Per {i.unit}
                  {i.for.length ? ` · for ${i.for.map((t) => test(t).name).join(", ")}` : ""}
                </span>
                <span className="flex flex-wrap gap-1">
                  {onHand(s.lots, i.id) < i.reorder ? (
                    <Tag state="doing">Below reorder level</Tag>
                  ) : null}
                  {has(i, "accept") ? <Tag>Lot to accept</Tag> : null}
                </span>
              </span>
            ),
          },
          {
            key: "q",
            head: "Usable",
            right: true,
            cell: (i) => (
              <span className={cx("text-tk-ink font-semibold", NUM)}>{onHand(s.lots, i.id)}</span>
            ),
          },
          {
            key: "w",
            head: "Weeks of cover",
            wide: true,
            right: true,
            cell: (i) => (
              <span className={NUM}>
                {i.useWeek ? Math.floor(onHand(s.lots, i.id) / i.useWeek) : "No use"}
              </span>
            ),
          },
          {
            key: "l",
            head: "Lots",
            wide: true,
            cell: (i) =>
              s.lots
                .filter((l) => l.item === i.id && l.state !== "finished")
                .map((l) => l.lot)
                .join(", "),
          },
        ]}
        groups={(Object.keys(KIND_WORD) as StockKind[]).map((k) => ({
          title: KIND_WORD[k],
          rows: items.filter((i) => i.kind === k),
        }))}
        rowKey={(i) => i.id}
        open={openId}
        onOpen={setOpenId}
        empty="Nothing in this view."
        peek={(i) => {
          const first = fefo(s.lots, i.id);
          const lots = s.lots.filter((l) => l.item === i.id).sort((a, b) => a.months - b.months);
          return (
            <>
              <PeekFacts
                items={[
                  ["Usable", `${onHand(s.lots, i.id)} ${i.unit}`],
                  ["Reorder at", `${i.reorder} ${i.unit} (sample)`],
                  ["Use", `${i.useWeek} a week`],
                  [
                    "Issue first",
                    first ? `${first.lot}, expires ${first.expires}` : "Nothing usable",
                  ],
                ]}
              />
              <div className="flex flex-col gap-1.5">
                <PeekHead>Lots, soonest expiry first</PeekHead>
                <Related
                  rows={lots.map((l) => ({
                    key: l.id,
                    title: (
                      <span className="flex flex-wrap items-center gap-2">
                        <Code>{l.lot}</Code> · {l.qty} {i.unit} · expires {l.expires}
                        <Tag state={LOT_TAG[l.state]}>{LOT_WORD[l.state]}</Tag>
                      </span>
                    ),
                    note:
                      [l.note, l.from && `From ${l.from}`].filter(Boolean).join(" · ") || undefined,
                    action:
                      l.state === "received" || l.state === "in_acceptance" ? (
                        <Button size="s" onClick={() => setAsk({ kind: "accept", lot: l.id })}>
                          Accept
                        </Button>
                      ) : l.state === "quarantined" ? (
                        <Button
                          size="s"
                          disabledReason={lead ? undefined : LEAD_ONLY}
                          onClick={() => quarantine(l, false)}
                        >
                          Release
                        </Button>
                      ) : USABLE.includes(l.state) ? (
                        <Button size="s" tone="ghost" onClick={() => quarantine(l, true)}>
                          Quarantine
                        </Button>
                      ) : undefined,
                  }))}
                  empty="No lot on hand."
                />
              </div>
              <span className="flex flex-wrap gap-1.5">
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={first ? undefined : "No accepted lot to issue"}
                  onClick={() => setAsk({ kind: "issue", item: i.id })}
                >
                  Issue
                </Button>
                <Button size="s" onClick={() => setAsk({ kind: "count", item: i.id })}>
                  Count
                </Button>
              </span>
            </>
          );
        }}
      />
    </>
  );
}

const SOURCE_WORD = {
  store: "Hospital store",
  supplier: "Supplier, direct",
  transfer: "Another laboratory",
  donation: "Donation",
} as const;
type StockSource = keyof typeof SOURCE_WORD;
const EXPIRY = ["March 2027", "June 2027", "September 2027", "December 2027", "June 2028"];

function StockInDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [item, setItem] = useState("");
  const [lot, setLot] = useState("");
  const [exp, setExp] = useState("");
  const [qty, setQty] = useState("");
  const [src, setSrc] = useState<StockSource | "">("");
  const [ref, setRef] = useState("");
  const [cond, setCond] = useState<"ok" | "damaged" | "">("");
  const it = s.items.find((x) => x.id === item);
  const lotNo = lot.trim().toUpperCase();
  const known = s.lots.some((l) => l.item === item && l.lot === lotNo && USABLE.includes(l.state));
  const damaged = cond === "damaged";
  const usable = !damaged && (known || it?.kind === "consumable");
  const shelf = s.lots.filter((l) => l.item === item && l.state !== "finished");
  const from = src ? `${SOURCE_WORD[src]} · ${ref.trim() || "…"}` : "";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Receive a delivery"
      description="A new lot is received, then accepted before it is used."
      submit={damaged ? "Receive into quarantine" : "Receive"}
      missing={
        !it
          ? "Choose the item"
          : lotNo.length < 3
            ? "Type the lot number"
            : !exp
              ? "Choose the expiry"
              : !(Number(qty) > 0)
                ? "Say how many"
                : !src
                  ? "Choose where it came from"
                  : ref.trim().length < 3
                    ? "Type the delivery note number"
                    : !cond
                      ? "Say how it arrived"
                      : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.lots.push({
            id: `lt${d.seq}`,
            item,
            lot: lotNo,
            expires: exp,
            months: 12,
            qty: Number(qty),
            state: damaged ? "quarantined" : usable ? "accepted" : "received",
            note: damaged ? "Arrived damaged or not kept as labelled" : undefined,
            from,
          });
          log(
            d,
            me,
            "Stock",
            damaged ? "Received a delivery into quarantine" : "Received a delivery",
            `${it!.name} · lot ${lotNo} · ${qty} ${it!.unit} · ${from}`,
          );
        });
        say(
          damaged
            ? "Received into quarantine. Tell the supplier."
            : usable
              ? "Received and usable."
              : "Received. Accept the lot before it is used.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the receipt will record"
        aside={
          it ? (
            <>
              <Recorded
                head={`${it.name} · lot ${lotNo || "…"}`}
                lines={[
                  `${qty || "…"} ${it.unit} · expires ${exp || "…"}`,
                  `From ${from || "…"}`,
                  damaged
                    ? "Quarantined: not issued until the supplier answers"
                    : known
                      ? "A lot already accepted: usable at once"
                      : it.kind === "consumable"
                        ? "A consumable: usable at once"
                        : "A new lot: received, then accepted before use",
                  byLine(me),
                ]}
              />
              <Change
                label="Usable now"
                from={onHand(s.lots, it.id)}
                to={onHand(s.lots, it.id) + (usable ? Number(qty) || 0 : 0)}
              />
              <Side label={`On the shelf · ${shelf.length}`}>
                <Related
                  empty="None of this item on the shelf."
                  rows={shelf.map((l) => ({
                    key: l.id,
                    title: `${l.lot}${l.lot === lotNo ? " · same lot" : ""}`,
                    note: `${l.qty} ${it.unit} · ${LOT_WORD[l.state].toLowerCase()} · expires ${l.expires}`,
                  }))}
                />
              </Side>
            </>
          ) : (
            <span className="text-cap text-tk-ink-3">Choose the item delivered.</span>
          )
        }
      >
        <PickField
          label="Item"
          value={item}
          onChange={setItem}
          placeholder="Choose the item"
          options={s.items.map((x) => ({ value: x.id, label: x.name }))}
        />
        <div className="grid gap-3 @md:grid-cols-2">
          <TextField
            label="Lot number"
            value={lot}
            onChange={setLot}
            placeholder="As printed on the box"
          />
          <PickField
            label="Expires"
            value={exp}
            onChange={setExp}
            placeholder="Choose the month"
            options={EXPIRY.map((m) => ({ value: m, label: m }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many</span>
          <Input
            aria-label="How many"
            inputMode="numeric"
            unit={it?.unit ?? "units"}
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
            className={cx("w-44", NUM)}
          />
        </div>
        <ChipPick<StockSource>
          label="From"
          value={src}
          onChange={setSrc}
          options={opts(SOURCE_WORD)}
        />
        <TextField
          label="Delivery note number"
          value={ref}
          onChange={setRef}
          placeholder="As printed on the note"
        />
        <ChipPick
          label="How it arrived"
          value={cond}
          onChange={setCond}
          options={[
            { value: "ok", label: "Intact, kept as labelled" },
            { value: "damaged", label: "Damaged, or not kept as labelled" },
          ]}
        />
      </DialogCols>
    </FormDialog>
  );
}

const NOT_FIRST_WORD = {
  open: "This lot is already open",
  away: "The soonest lot is not to hand",
  run: "Keeps one lot through a run",
  other: "Another reason",
} as const;
type NotFirst = keyof typeof NOT_FIRST_WORD;
const BENCH_WORD = { chem: "Chemistry bench", haem: "Haematology bench" } as const;
type Bench = keyof typeof BENCH_WORD;

function IssueDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const it = s.items.find((x) => x.id === item)!;
  const first = fefo(s.lots, item);
  const sections = [...new Set(it.for.map((t) => test(t).section))].filter(
    (x): x is Bench => x === "chem" || x === "haem",
  );
  const [lotId, setLotId] = useState(first?.id ?? "");
  const [qty, setQty] = useState("1");
  const [to, setTo] = useState<Bench | "">(sections.length === 1 ? sections[0]! : "");
  const [nf, setNf] = useState<NotFirst | "">("");
  const [why, setWhy] = useState("");
  const lot = s.lots.find((l) => l.id === lotId);
  const notFirst = !!lot && !!first && lot.id !== first.id;
  const nfWord = reasonOf(NOT_FIRST_WORD, nf, why);
  const usable = !!lot && USABLE.includes(lot.state);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Issue · ${it.name}`}
      description="To the bench, the soonest expiry first."
      submit="Issue"
      missing={
        !lot
          ? "Choose the lot"
          : !usable
            ? `This lot is ${LOT_WORD[lot.state].toLowerCase()}: it cannot be issued`
            : !(Number(qty) > 0) || Number(qty) > lot.qty
              ? `Between 1 and ${lot.qty}`
              : !to
                ? "Choose the bench"
                : notFirst && !nf
                  ? "Say why not the soonest expiry"
                  : notFirst && nf === "other" && why.trim().length < 4
                    ? "Describe the other reason"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.lots.find((y) => y.id === lotId)!;
          x.qty -= Number(qty);
          if (x.state === "accepted") x.state = "in_use";
          if (x.qty === 0) x.state = "finished";
          log(
            d,
            me,
            "Stock",
            "Issued a lot",
            `${it.name} · lot ${x.lot} · ${qty} ${it.unit} · to the ${BENCH_WORD[to as Bench].toLowerCase()}${notFirst ? ` · not first expiry: ${nfWord}` : ""}`,
          );
        });
        say(`${qty} ${it.unit} issued from ${lot!.lot}. Results now carry this lot.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the issue will record"
        aside={
          lot ? (
            <>
              <Recorded
                head={`Issued · lot ${lot.lot}`}
                lines={[
                  `${qty} ${it.unit} to the ${to ? BENCH_WORD[to].toLowerCase() : "…"}`,
                  "Every result from now carries this lot in its snapshot",
                  notFirst && `Not first expiry: ${nfWord || "…"}`,
                  byLine(me),
                ]}
              />
              <Change
                label={`Lot ${lot.lot}`}
                from={lot.qty}
                to={Math.max(0, lot.qty - (Number(qty) || 0))}
              />
              {onHand(s.lots, item) - (usable ? Number(qty) || 0 : 0) < it.reorder ? (
                <span className="text-cap text-tk-ink-2">
                  Below the reorder level after this issue: ask for an order.
                </span>
              ) : null}
            </>
          ) : null
        }
      >
        <PickField
          label="Lot"
          value={lotId}
          onChange={setLotId}
          options={s.lots
            .filter((l) => l.item === item && l.state !== "finished")
            .map((l) => ({
              value: l.id,
              label: `${l.lot} · ${l.qty} · expires ${l.expires}${USABLE.includes(l.state) ? (l.id === first?.id ? " · soonest" : "") : ` · ${LOT_WORD[l.state].toLowerCase()}, cannot issue`}`,
            }))}
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many</span>
          <Input
            aria-label="How many"
            inputMode="numeric"
            unit={it.unit}
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))}
            className={cx("w-36", NUM)}
          />
        </div>
        <ChipPick<Bench>
          label="To"
          value={to}
          onChange={setTo}
          options={opts(BENCH_WORD).map((o) => ({
            ...o,
            disabledReason: sections.includes(o.value) ? undefined : "Not used on this bench",
          }))}
        />
        {notFirst ? (
          <>
            <ChipPick<NotFirst>
              label="Why not the soonest expiry"
              value={nf}
              onChange={setNf}
              options={opts(NOT_FIRST_WORD)}
              note={first ? `Soonest: ${first.lot}, expires ${first.expires}` : undefined}
            />
            {nf === "other" ? (
              <TextField label="The reason" value={why} onChange={setWhy} rows={2} />
            ) : null}
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const COUNT_WORD = {
  used: "Used, not issued",
  damaged: "Damaged or spilt",
  expired: "Expired, thrown away",
  found: "Found more",
  other: "Another reason",
} as const;
type CountWhy = keyof typeof COUNT_WORD;

function CountDialog({ item, onClose }: { item: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const it = s.items.find((x) => x.id === item)!;
  const lots = s.lots.filter((l) => l.item === item && l.state !== "finished");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [kind, setKind] = useState<CountWhy | "">("");
  const [note, setNote] = useState("");
  const why = reasonOf(COUNT_WORD, kind, note);
  const diff = lots.filter(
    (l) => counts[l.id] !== undefined && counts[l.id] !== "" && Number(counts[l.id]) !== l.qty,
  );
  const last = s.audit.find(
    (a) => a.cat === "Stock" && a.action === "Counted stock" && a.details.startsWith(it.name),
  );
  const left = lots.filter((l) => !counts[l.id]).length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Count · ${it.name}`}
      description="Count what is on the shelf, lot by lot."
      submit="Record the count"
      missing={
        left
          ? `Count every lot: ${left} to go`
          : diff.length && !kind
            ? "Say why it differs"
            : diff.length && kind === "other" && note.trim().length < 4
              ? "Describe why it differs"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          for (const l of lots) d.lots.find((y) => y.id === l.id)!.qty = Number(counts[l.id]);
          log(
            d,
            me,
            "Stock",
            "Counted stock",
            `${it.name} · ${diff.length ? `${diff.length} lots adjusted: ${why}` : "matches"}`,
          );
        });
        say(diff.length ? "Counted and adjusted." : "Counted. It matches.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the count will record"
        aside={
          <>
            <Recorded
              head={
                diff.length
                  ? `${diff.length} lots differ`
                  : left
                    ? "Count to finish"
                    : "Count matches"
              }
              lines={[diff.length && `Why: ${why || "…"}`, byLine(me)]}
            />
            {diff.map((l) => (
              <Change key={l.id} label={`Lot ${l.lot}`} from={l.qty} to={Number(counts[l.id])} />
            ))}
            <Side label="Last count">
              <Related
                empty="No count in this demo yet."
                rows={
                  last
                    ? [{ key: last.id, title: last.details, note: `${last.who} · ${last.at}` }]
                    : []
                }
              />
            </Side>
          </>
        }
      >
        {lots.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center gap-3">
            <span className="text-ui text-tk-ink min-w-40 flex-1">
              <Code>{l.lot}</Code>{" "}
              <span className="text-cap text-tk-ink-3">· {LOT_WORD[l.state].toLowerCase()}</span>
            </span>
            <Input
              aria-label={`Counted, lot ${l.lot}`}
              inputMode="numeric"
              unit={it.unit}
              value={counts[l.id] ?? ""}
              onChange={(e) =>
                setCounts((x) => ({ ...x, [l.id]: e.target.value.replace(/\D/g, "") }))
              }
              className={cx("w-40", NUM)}
            />
          </div>
        ))}
        {diff.length ? (
          <>
            <ChipPick<CountWhy>
              label="Why it differs"
              value={kind}
              onChange={setKind}
              options={opts(COUNT_WORD)}
            />
            <TextField
              label={kind === "other" ? "Why" : "Note"}
              optional={kind !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const LOT_REJECT_WORD = {
  qc: "QC failed on the new lot",
  pairs: "Comparison fails the plan",
  damaged: "Damaged in delivery",
  short: "Expires too soon to use",
  other: "Another reason",
} as const;
type LotReject = keyof typeof LOT_REJECT_WORD;

function AcceptDialog({ lotId, onClose }: { lotId: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const lot = s.lots.find((l) => l.id === lotId)!;
  const it = s.items.find((x) => x.id === lot.item)!;
  const current = s.lots.find((l) => l.item === lot.item && l.state === "in_use");
  const others = s.lots.filter(
    (l) => l.item === lot.item && l.id !== lot.id && l.state !== "finished",
  );
  const [pairs, setPairs] = useState(false);
  const [qc, setQc] = useState<"passed" | "failed" | "">("");
  const [verdict, setVerdict] = useState<"accept" | "reject" | "">("");
  const [kind, setKind] = useState<LotReject | "">("");
  const [note, setNote] = useState("");
  const why = reasonOf(LOT_REJECT_WORD, kind, note);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Accept a new lot · ${lot.lot}`}
      description="Before a new lot is used: compare it with the lot in use on the same specimens, and run QC on it."
      submit={verdict === "reject" ? "Reject the lot" : "Accept the lot"}
      missing={
        !verdict
          ? "Choose accept or reject"
          : verdict === "accept" && !pairs
            ? "Run the comparison first"
            : verdict === "accept" && !qc
              ? "Record QC on the new lot"
              : verdict === "accept" && qc === "failed"
                ? "QC failed on the new lot: reject it"
                : verdict === "reject" && !kind
                  ? "Choose why"
                  : verdict === "reject" && kind === "other" && note.trim().length < 4
                    ? "Describe why"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.lots.find((y) => y.id === lotId)!;
          x.state = verdict === "accept" ? "accepted" : "quarantined";
          x.note = verdict === "reject" ? `Rejected: ${why}` : undefined;
          if (verdict === "reject") {
            d.seq += 1;
            d.ncs.unshift({
              id: `NC-00${d.seq}`,
              title: `Lot rejected: ${it.name} ${lot.lot} (${why})`,
              source: "lot_rejected",
              found: `today ${NOW.time}`,
              by: me,
              owner: null,
              status: "open",
              actions: [],
            });
          }
          log(
            d,
            me,
            "Stock",
            verdict === "accept" ? "Accepted a lot" : "Rejected a lot",
            `${it.name} · ${lot.lot}${verdict === "reject" ? ` · ${why}` : ""}`,
          );
        });
        say(
          verdict === "accept"
            ? `${lot.lot} accepted. It can be issued.`
            : `${lot.lot} rejected and quarantined. A nonconformity is open.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What acceptance will record"
        aside={
          <>
            <Recorded
              head={
                verdict === "reject"
                  ? `Rejected · ${lot.lot}`
                  : verdict
                    ? `Accepted · ${lot.lot}`
                    : `Lot ${lot.lot}`
              }
              lines={[
                `${it.name} · ${lot.qty} ${it.unit} · expires ${lot.expires}`,
                lot.from && `From ${lot.from}`,
                current
                  ? `Compared with ${current.lot}, the lot in use`
                  : "No lot in use to compare with",
                `QC on the new lot: ${qc || "…"}`,
                verdict === "reject" && `Why: ${why || "…"}`,
                verdict === "reject" && "Quarantined, and a nonconformity opens",
                byLine(me),
              ]}
              after="The acceptance plan (how many specimens, which criterion) is the lead's, signed; the sample shows no criterion."
            />
            <Side label={`Other lots of this item · ${others.length}`}>
              <Related
                empty="No other lot."
                rows={others.map((l) => ({
                  key: l.id,
                  title: l.lot,
                  note: `${LOT_WORD[l.state]} · ${l.qty} ${it.unit} · expires ${l.expires}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <Checkbox
          label={
            current
              ? `Compared with lot ${current.lot} on the plan's specimens`
              : "Compared on the plan's specimens"
          }
          note="The plan's criterion judges the pairs"
          checked={pairs}
          onChange={(e) => setPairs(e.target.checked)}
        />
        <ChipPick
          label="QC on the new lot"
          value={qc}
          onChange={setQc}
          options={[
            { value: "passed", label: "Passed" },
            { value: "failed", label: "Failed" },
          ]}
        />
        <ChipPick
          label="Verdict"
          value={verdict}
          onChange={(v) => {
            setVerdict(v);
            if (v === "reject" && qc === "failed" && !kind) setKind("qc");
          }}
          options={[
            { value: "accept", label: "Accept" },
            { value: "reject", label: "Reject" },
          ]}
        />
        {verdict === "reject" ? (
          <>
            <ChipPick<LotReject>
              label="Why"
              value={kind}
              onChange={setKind}
              options={opts(LOT_REJECT_WORD)}
            />
            <TextField
              label={kind === "other" ? "Why" : "Note"}
              optional={kind !== "other"}
              value={note}
              onChange={setNote}
              rows={2}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function OrderDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const low = s.items.filter((i) => onHand(s.lots, i.id) < i.reorder);
  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(low.map((i) => [i.id, String(i.reorder * 2 - onHand(s.lots, i.id))])),
  );
  const [urgent, setUrgent] = useState<"routine" | "urgent" | "">("");
  const lines = Object.entries(qty).filter(([, v]) => Number(v) > 0);
  const name = (id: string) => s.items.find((i) => i.id === id)!;
  const sent = s.audit.filter(
    (a) => a.cat === "Stock" && a.action.startsWith("Sent an order request") && a.day === 0,
  );
  const urgentWord = urgent === "urgent" ? "Urgent: will run out" : "Routine";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Ask for an order"
      description="An order request to the hospital store, for what is below its reorder level."
      submit="Send the request"
      missing={!lines.length ? "Add at least one line" : !urgent ? "Choose how urgent" : undefined}
      onSubmit={() => {
        mut((d) =>
          log(
            d,
            me,
            "Stock",
            `Sent an order request${urgent === "urgent" ? ", urgent" : ""}`,
            lines.map(([id, v]) => `${name(id).name} × ${v}`).join(" · "),
          ),
        );
        say("Order request sent to the hospital store.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The request"
        aside={
          <>
            <Recorded
              head={`Order request · ${lines.length} lines`}
              lines={[
                ...lines.map(([id, v]) => `${name(id).name}: ${v} ${name(id).unit}`),
                urgent ? urgentWord : "Urgency …",
                "To the hospital store, which confirms or answers",
                byLine(me),
              ]}
            />
            <Side label={`Already asked today · ${sent.length}`}>
              <Related
                empty="No request sent today."
                rows={sent.map((a) => ({
                  key: a.id,
                  title: a.details,
                  note: `${a.who} · ${a.at}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick
          label="How urgent"
          value={urgent}
          onChange={setUrgent}
          options={[
            { value: "routine", label: "Routine" },
            { value: "urgent", label: "Urgent: will run out" },
          ]}
        />
        {s.items.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center gap-3">
            <span className="flex min-w-40 flex-1 flex-col">
              <span className="text-ui text-tk-ink">{i.name}</span>
              <span className="text-cap text-tk-ink-3">
                {onHand(s.lots, i.id)} usable · reorder at {i.reorder} · about {i.useWeek} a week
              </span>
            </span>
            <Input
              aria-label={`Order ${i.name}`}
              inputMode="numeric"
              unit={i.unit}
              value={qty[i.id] ?? ""}
              onChange={(e) => setQty((x) => ({ ...x, [i.id]: e.target.value.replace(/\D/g, "") }))}
              className={cx("w-40", NUM)}
            />
          </div>
        ))}
      </DialogCols>
    </FormDialog>
  );
}

export function StockDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "stockin") return <StockInDialog onClose={close} />;
  if (ask.kind === "issue") return <IssueDialog item={ask.item} onClose={close} />;
  if (ask.kind === "count") return <CountDialog item={ask.item} onClose={close} />;
  if (ask.kind === "accept") return <AcceptDialog lotId={ask.lot} onClose={close} />;
  if (ask.kind === "order") return <OrderDialog onClose={close} />;
  return null;
}
