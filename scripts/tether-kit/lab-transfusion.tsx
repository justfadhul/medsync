/**
 * Blood transfusion: the hospital blood bank on the Lab Desk, from docs/lab/tether-desk/TRANSFUSION-RESEARCH.md.
 * Requests (group and save, crossmatch) on a sortable, filtered board; the inventory of units by component and
 * group, from the regional blood bank to the ward; and the haemovigilance register. The request card, issue,
 * emergency group O and the reaction report are in lab-transfusion-card.tsx and lab-transfusion-dialogs.tsx.
 * Rules are a published sample (lab-transfusion-rules.ts), not CSO-signed. The page records lab work only.
 */
import type { TxReaction, TxRequest, TxStage, TxUnit, UnitState } from "./lab-transfusion-data";
import type { Component } from "./lab-transfusion-rules";
import { useState } from "react";
import {
  ActivityIcon,
  DropletIcon,
  FlaskConicalIcon,
  PackageCheckIcon,
  SirenIcon,
  TimerIcon,
  TruckIcon,
  UsersIcon,
} from "lucide-react";

import {
  Code,
  cx,
  DataTable,
  FOCUS,
  NUM,
  ONE_LINE,
  SearchField,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { Views } from "./desk-frame";
import { CARD, Figures, FilterChip, PeekHead } from "./desk-parts";
import { useLab } from "./lab-data";
import { TxRequestDialog } from "./lab-transfusion-card";
import {
  dayWord,
  groupOf,
  stageOf,
  TX_KIND_WORD,
  TX_STAGE_WORD,
  TX_STAGES,
  txPt,
  UNIT_WORD,
  URGENCY_WORD,
} from "./lab-transfusion-data";
import {
  BackDialog,
  DiscardDialog,
  EmergencyDialog,
  IssueDialog,
  NewRequestDialog,
  ReactionDialog,
  ReactionView,
  ReceiveDialog,
  UnitDialog,
} from "./lab-transfusion-dialogs";
import { ExpiryFlag, GroupText, ReqFlags, StageTag, UrgencyTag } from "./lab-transfusion-parts";
import {
  COMPONENT_WORD,
  groupKey,
  GROUPS,
  groupShort,
  IMPUT_WORD,
  REACTION_WORD,
  RED,
  SAMPLE_NOTE,
  SEVERITY_WORD,
  SRC,
  STORE,
} from "./lab-transfusion-rules";

type TxView = "requests" | "inventory" | "reactions";
const OPEN: TxStage[] = ["received", "grouped", "screened", "crossmatched", "ready"];

export function TransfusionPage() {
  const { s, view, setView } = useLab();
  const tx = s.tx;
  const raw = view("transfusion", "requests");
  const v: TxView = raw === "inventory" || raw === "reactions" ? raw : "requests";
  const open = tx.requests.filter((r) => OPEN.includes(stageOf(tx, r))).length;
  return (
    <>
      <Views<TxView>
        label="Transfusion views"
        value={v}
        onChange={(x) => setView("transfusion", x)}
        tabs={[
          { value: "requests", label: "Requests", count: open },
          {
            value: "inventory",
            label: "Inventory",
            count: tx.units.filter((u) => u.state === "stock").length,
          },
          {
            value: "reactions",
            label: "Haemovigilance",
            count: tx.reactions.filter((r) => r.state !== "closed").length,
          },
        ]}
      />
      {v === "inventory" ? <Inventory /> : v === "reactions" ? <Haemovigilance /> : <Board />}
    </>
  );
}

/* ─── Requests board ─────────────────────────────────────────────────────────────────────────────── */

const URG_RANK = { emergency: 0, urgent: 1, routine: 2 } as const;

function Board() {
  const { s, setAsk } = useLab();
  const tx = s.tx;
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"" | "gs" | "xm">("");
  const [urg, setUrg] = useState<"" | TxRequest["urgency"]>("");
  const [stage, setStage] = useState<"" | TxStage | "open">("open");
  const needle = q.trim().toLowerCase();
  const rows = tx.requests.filter((r) => {
    const st = stageOf(tx, r);
    const p = txPt(r.pt);
    return (
      (!kind || r.kind === kind) &&
      (!urg || r.urgency === urg) &&
      (!stage || (stage === "open" ? OPEN.includes(st) : st === stage)) &&
      (!needle ||
        r.id.toLowerCase().includes(needle) ||
        p.name.toLowerCase().includes(needle) ||
        p.no.toLowerCase().includes(needle) ||
        r.ward.toLowerCase().includes(needle))
    );
  });
  const out = tx.units.filter((u) => u.state === "issued").length;
  const count = (st: TxStage) => tx.requests.filter((r) => stageOf(tx, r) === st).length;
  const flip = (st: TxStage) => setStage(stage === st ? "open" : st);
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Emergency, open",
            value: tx.requests.filter(
              (r) => r.urgency === "emergency" && stageOf(tx, r) !== "transfused" && !r.closed,
            ).length,
            note: "Uncrossmatched group O owes its tests",
            icon: SirenIcon,
            open: () => {
              setUrg(urg === "emergency" ? "" : "emergency");
              setStage("");
            },
            on: urg === "emergency",
          },
          {
            label: "To group",
            value: count("received"),
            note: "Check the sample, then group it",
            icon: FlaskConicalIcon,
            open: () => flip("received"),
            on: stage === "received",
          },
          {
            label: "Ready to issue",
            value: count("ready"),
            note: "Crossmatched and reserved",
            icon: PackageCheckIcon,
            open: () => flip("ready"),
            on: stage === "ready",
          },
          {
            label: "Out on the wards",
            value: out,
            note: "Issued, not yet transfused or back",
            icon: TimerIcon,
            open: () => flip("issued"),
            on: stage === "issued",
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchField
              label="Find a request, patient, number or ward"
              placeholder="Find a request, patient, number or ward"
              value={q}
              onChange={setQ}
              className="min-w-0 flex-1 basis-56"
            />
            <span className="flex flex-wrap gap-1" role="group" aria-label="Request type">
              {(["gs", "xm"] as const).map((k) => (
                <FilterChip
                  key={k}
                  label={TX_KIND_WORD[k]}
                  n={tx.requests.filter((r) => r.kind === k).length}
                  on={kind === k}
                  onClick={() => setKind(kind === k ? "" : k)}
                />
              ))}
            </span>
            <span className="flex flex-wrap gap-1" role="group" aria-label="Urgency">
              {(["emergency", "urgent", "routine"] as const).map((k) => (
                <FilterChip
                  key={k}
                  label={URGENCY_WORD[k]}
                  n={tx.requests.filter((r) => r.urgency === k).length}
                  on={urg === k}
                  onClick={() => setUrg(urg === k ? "" : k)}
                />
              ))}
            </span>
          </div>
          <span className="flex flex-wrap gap-1" role="group" aria-label="Stage">
            <FilterChip
              label="Open"
              n={tx.requests.filter((r) => OPEN.includes(stageOf(tx, r))).length}
              on={stage === "open"}
              onClick={() => setStage(stage === "open" ? "" : "open")}
            />
            {TX_STAGES.filter((st) => count(st)).map((st) => (
              <FilterChip
                key={st}
                label={TX_STAGE_WORD[st]}
                n={count(st)}
                on={stage === st}
                onClick={() => flip(st)}
              />
            ))}
            <FilterChip label="All" on={stage === ""} onClick={() => setStage("")} />
          </span>
        </div>
        <DataTable<TxRequest>
          label="Transfusion requests"
          rows={rows}
          rowKey={(r) => r.id}
          onRow={(r) => setAsk({ kind: "tx_req", id: r.id })}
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
              width: "24%",
              sort: (a, b) => txPt(a.pt).name.localeCompare(txPt(b.pt).name),
              cell: (r) => (
                <span className="flex min-w-0 flex-col py-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAsk({ kind: "tx_req", id: r.id });
                    }}
                    className={cx(
                      "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    {txPt(r.pt).name}
                  </button>
                  <span className="text-cap text-tk-ink-3">
                    {txPt(r.pt).no} · {txPt(r.pt).years} y · {txPt(r.pt).sex}
                  </span>
                </span>
              ),
            },
            {
              key: "req",
              head: "Request",
              sort: (a, b) => a.id.localeCompare(b.id),
              cell: (r) => (
                <span className="flex flex-col">
                  <span className="text-tk-ink">{TX_KIND_WORD[r.kind]}</span>
                  <span className="text-cap text-tk-ink-3">
                    <Code>{r.id}</Code> · {r.ward}
                  </span>
                </span>
              ),
            },
            {
              key: "what",
              head: "Asked for",
              sort: (a, b) => a.component.localeCompare(b.component) || a.units - b.units,
              cell: (r) =>
                r.kind === "gs" ? (
                  <span className="text-tk-ink-3">Group, screen and hold</span>
                ) : (
                  <span className={NUM}>
                    {r.units} × {COMPONENT_WORD[r.component].toLowerCase()}
                  </span>
                ),
            },
            {
              key: "urg",
              head: "Urgency",
              sort: (a, b) => URG_RANK[a.urgency] - URG_RANK[b.urgency],
              cell: (r) => (
                <span className="flex flex-col items-start gap-0.5">
                  <UrgencyTag r={r} />
                  <span className={cx("text-cap text-tk-ink-3", ONE_LINE)}>
                    {r.neededBy === "Now"
                      ? "Needed now"
                      : r.neededBy === "Not set"
                        ? "No time set"
                        : `Needed by ${r.neededBy}`}
                  </span>
                </span>
              ),
            },
            {
              key: "group",
              head: "Group",
              cell: (r) => {
                const first = r.samples.find((x) => !x.rejected);
                return first?.reactions ? (
                  <GroupResult r={r} />
                ) : (
                  <span className="text-tk-ink-3">Not grouped</span>
                );
              },
            },
            {
              key: "stage",
              head: "Stage",
              sort: (a, b) => TX_STAGES.indexOf(stageOf(tx, a)) - TX_STAGES.indexOf(stageOf(tx, b)),
              cell: (r) => (
                <span className="flex flex-col items-start gap-1">
                  <StageTag tx={tx} r={r} />
                  <ReqFlags s={s} r={r} />
                </span>
              ),
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Rules: {SRC.who}; {SRC.bsh}. {SAMPLE_NOTE}. Patients, people and unit numbers are
          invented.
        </p>
      </div>
    </>
  );
}

function GroupResult({ r }: { r: TxRequest }) {
  const { s } = useLab();
  const g = groupOf(s.tx, r);
  return g.problem ? <span className="text-tk-ink-3">Unresolved</span> : <GroupText g={g.group} />;
}

/* ─── Inventory ──────────────────────────────────────────────────────────────────────────────────── */

type UnitOnly = "" | "near" | UnitState;
const UNIT_FILTERS: Exclude<UnitOnly, "">[] = [
  "stock",
  "reserved",
  "issued",
  "near",
  "quarantined",
  "discarded",
  "sent_back",
];
const ONLY_WORD: Record<Exclude<UnitOnly, "">, string> = {
  ...UNIT_WORD,
  near: "Near expiry",
};
const usable = (u: TxUnit) => (u.state === "stock" || u.state === "reserved") && u.exp >= 0;

function Inventory() {
  const { s, setAsk } = useLab();
  const tx = s.tx;
  const [comp, setComp] = useState<Component | "">("");
  const [grp, setGrp] = useState("");
  const [only, setOnly] = useState<UnitOnly>("stock");
  const [q, setQ] = useState("");
  const near = (u: TxUnit) => usable(u) && u.exp <= tx.nearDays;
  const redStock = (key: string) =>
    tx.units.filter(
      (u) =>
        RED.includes(u.component) && u.state === "stock" && u.exp >= 0 && groupKey(u.group) === key,
    ).length;
  const lowGroups = GROUPS.filter((g) => redStock(groupKey(g)) < (tx.low[groupKey(g)] ?? 0));
  const needle = q.trim().toLowerCase();
  const rows = tx.units.filter(
    (u) =>
      (!comp || u.component === comp) &&
      (!grp || groupKey(u.group) === grp) &&
      (!only || (only === "near" ? near(u) : u.state === only)) &&
      (!needle ||
        u.id.toLowerCase().includes(needle) ||
        (u.reservedFor ?? "").toLowerCase().includes(needle)),
  );
  const wasted = tx.units.filter((u) => u.state === "discarded" || u.state === "sent_back");
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Red cell units in stock",
            value: tx.units.filter(
              (u) => RED.includes(u.component) && u.state === "stock" && u.exp >= 0,
            ).length,
            note: "Whole blood and red cells, unreserved",
            icon: DropletIcon,
            open: () => {
              setOnly("stock");
              setComp("");
            },
            on: only === "stock" && !comp,
          },
          {
            label: "Groups below level",
            value: lowGroups.length,
            note: lowGroups.length ? lowGroups.map(groupShort).join(", ") : "Every group at level",
            icon: UsersIcon,
            open: () => setOnly("stock"),
          },
          {
            label: "Near expiry",
            value: tx.units.filter(near).length,
            note: `Within ${tx.nearDays} days: issue first`,
            icon: TimerIcon,
            open: () => setOnly(only === "near" ? "stock" : "near"),
            on: only === "near",
          },
          {
            label: "Wasted or returned",
            value: wasted.length,
            note: "Discarded or sent back to the blood bank",
            icon: TruckIcon,
            open: () => setOnly(only === "discarded" ? "stock" : "discarded"),
            on: only === "discarded",
          },
        ]}
      />
      <section className={cx(CARD, "flex min-w-0 flex-col")} aria-label="Red cell units by group">
        <span className="border-tk-line flex flex-wrap items-baseline justify-between gap-2 border-b px-3 py-2">
          <PeekHead>Red cell units by group · unreserved, in date</PeekHead>
          <span className="text-cap text-tk-ink-3">Levels are the lab&apos;s own setting</span>
        </span>
        <div className="bg-tk-line grid grid-cols-2 gap-px @xl:grid-cols-4">
          {GROUPS.map((g) => {
            const k = groupKey(g);
            const n = redStock(k);
            const lvl = tx.low[k] ?? 0;
            const plasma = tx.units.filter(
              (u) => u.component === "ffp" && u.state === "stock" && u.group.abo === g.abo,
            ).length;
            const plt = tx.units.filter(
              (u) =>
                u.component === "plt" &&
                u.state === "stock" &&
                u.exp >= 0 &&
                groupKey(u.group) === k,
            ).length;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={grp === k}
                onClick={() => setGrp(grp === k ? "" : k)}
                className={cx(
                  "bg-tk-surface hover:bg-tk-hover ease-tk flex min-w-0 flex-col gap-1 p-3 text-left transition-colors duration-100 motion-reduce:transition-none",
                  grp === k && "bg-tk-sunk",
                  FOCUS,
                )}
              >
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <GroupText g={g} />
                  <span className={cx("text-head text-tk-ink font-semibold", NUM)}>{n}</span>
                </span>
                <span className="text-cap text-tk-ink-3">
                  {lvl ? `Level ${lvl}` : "Not kept routinely"}
                  {g.rh === "pos" ? ` · plasma ${plasma}` : ""}
                  {plt ? ` · platelets ${plt}` : ""}
                </span>
                {n < lvl ? (
                  <StatusTag tone="caution">{n ? "Below level" : "None in stock"}</StatusTag>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchField
              label="Find a donation number or request"
              placeholder="Find a donation number or request"
              value={q}
              onChange={setQ}
              className="min-w-0 flex-1 basis-56"
            />
            <span className="flex flex-wrap gap-1" role="group" aria-label="Component">
              {(Object.keys(COMPONENT_WORD) as Component[]).map((c) => (
                <FilterChip
                  key={c}
                  label={COMPONENT_WORD[c]}
                  n={tx.units.filter((u) => u.component === c && usable(u)).length}
                  on={comp === c}
                  onClick={() => setComp(comp === c ? "" : c)}
                />
              ))}
            </span>
          </div>
          <span className="flex flex-wrap gap-1" role="group" aria-label="State">
            {UNIT_FILTERS.map((k) => (
              <FilterChip
                key={k}
                label={ONLY_WORD[k]}
                n={tx.units.filter((u) => (k === "near" ? near(u) : u.state === k)).length}
                on={only === k}
                onClick={() => setOnly(only === k ? "" : k)}
              />
            ))}
            {grp ? (
              <FilterChip
                label={`Group ${groupShort(GROUPS.find((g) => groupKey(g) === grp)!)}`}
                on
                onClick={() => setGrp("")}
              />
            ) : null}
          </span>
        </div>
        <DataTable<TxUnit>
          label="Blood units"
          rows={rows}
          rowKey={(u) => u.id}
          sortBy="exp"
          onRow={(u) => setAsk({ kind: "tx_unit", id: u.id })}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">
              No unit matches. Clear the search or a filter.
            </p>
          }
          columns={[
            {
              key: "id",
              head: "Donation number",
              primary: true,
              width: "24%",
              sort: (a, b) => a.id.localeCompare(b.id),
              cell: (u) => (
                <span className="flex min-w-0 flex-col py-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAsk({ kind: "tx_unit", id: u.id });
                    }}
                    className={cx(
                      "text-ui text-tk-ink rounded-mark text-left font-semibold underline-offset-2 hover:underline",
                      FOCUS,
                    )}
                  >
                    <span className="font-tk-mono">{u.id}</span>
                  </button>
                  <span className="text-cap text-tk-ink-3">Received {u.received.at}</span>
                </span>
              ),
            },
            {
              key: "comp",
              head: "Component",
              sort: (a, b) => a.component.localeCompare(b.component),
              cell: (u) => COMPONENT_WORD[u.component],
            },
            {
              key: "group",
              head: "Group",
              sort: (a, b) => groupKey(a.group).localeCompare(groupKey(b.group)),
              cell: (u) => <GroupText g={u.group} />,
            },
            {
              key: "exp",
              head: "Expires",
              sort: (a, b) => a.exp - b.exp,
              cell: (u) => (
                <span className="flex flex-col items-start gap-0.5">
                  <span className={ONE_LINE}>{dayWord(u.exp)}</span>
                  <ExpiryFlag tx={tx} u={u} />
                </span>
              ),
            },
            {
              key: "place",
              head: "Location",
              sort: (a, b) => a.place.localeCompare(b.place),
              cell: (u) =>
                u.state === "issued" ? (
                  <span className="text-tk-ink-2">On the ward</span>
                ) : u.state === "discarded" ||
                  u.state === "sent_back" ||
                  u.state === "transfused" ? (
                  <span className="text-tk-ink-3">Gone</span>
                ) : (
                  u.place
                ),
            },
            {
              key: "state",
              head: "State",
              sort: (a, b) => a.state.localeCompare(b.state),
              cell: (u) => (
                <span className="flex flex-col items-start gap-0.5">
                  <Tag
                    state={
                      u.state === "stock"
                        ? "live"
                        : u.state === "reserved" || u.state === "issued"
                          ? "doing"
                          : u.state === "quarantined"
                            ? "todo"
                            : "done"
                    }
                  >
                    {UNIT_WORD[u.state]}
                  </Tag>
                  {u.reservedFor && (u.state === "reserved" || u.state === "issued") ? (
                    <span className="text-cap text-tk-ink-3">
                      For <Code>{u.reservedFor}</Code>
                    </span>
                  ) : null}
                  {u.discard ? (
                    <span className="text-cap text-tk-ink-3">{u.discard.why}</span>
                  ) : null}
                </span>
              ),
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Red cells and whole blood {STORE.rcc.band}; plasma {STORE.ffp.band}; platelets{" "}
          {STORE.plt.band} ({SRC.who}). {SAMPLE_NOTE}.
        </p>
      </div>
    </>
  );
}

/* ─── Haemovigilance ─────────────────────────────────────────────────────────────────────────────── */

const RX_STATE_WORD: Record<TxReaction["state"], string> = {
  open: "Reported",
  investigating: "Under investigation",
  closed: "Investigation closed",
};

function Haemovigilance() {
  const { s, setAsk } = useLab();
  const tx = s.tx;
  const [only, setOnly] = useState<"" | TxReaction["state"] | "committee">("");
  const rows = tx.reactions.filter((r) =>
    !only ? true : only === "committee" ? r.state === "closed" && !r.committee : r.state === only,
  );
  const n = (st: TxReaction["state"]) => tx.reactions.filter((r) => r.state === st).length;
  return (
    <>
      <Figures
        cols={4}
        items={[
          {
            label: "Reported",
            value: n("open"),
            note: "Waiting for the lab to start",
            icon: ActivityIcon,
            open: () => setOnly(only === "open" ? "" : "open"),
            on: only === "open",
          },
          {
            label: "Under investigation",
            value: n("investigating"),
            note: "Regroup, DAT, bag and culture",
            icon: FlaskConicalIcon,
            open: () => setOnly(only === "investigating" ? "" : "investigating"),
            on: only === "investigating",
          },
          {
            label: "Severe or worse",
            value: tx.reactions.filter((r) => r.severity >= 2).length,
            note: "Grade 2 to 4 (ISBT)",
            icon: SirenIcon,
            open: () => setOnly(""),
          },
          {
            label: "For the committee",
            value: tx.reactions.filter((r) => r.state === "closed" && !r.committee).length,
            note: "Hospital transfusion committee review",
            icon: UsersIcon,
            open: () => setOnly(only === "committee" ? "" : "committee"),
            on: only === "committee",
          },
        ]}
      />
      <div className={cx(CARD, "flex min-w-0 flex-col")}>
        <DataTable<TxReaction>
          label="Transfusion reactions"
          rows={rows}
          rowKey={(r) => r.id}
          onRow={(r) => setAsk({ kind: "tx_rx", id: r.id })}
          empty={
            <p className="text-ui text-tk-ink-3 m-0 px-3 py-8 text-center">No reaction here.</p>
          }
          columns={[
            {
              key: "pt",
              head: "Patient",
              primary: true,
              width: "22%",
              sort: (a, b) => txPt(a.pt).name.localeCompare(txPt(b.pt).name),
              cell: (r) => (
                <span className="flex min-w-0 flex-col py-1">
                  <span className="text-ui text-tk-ink font-semibold">{txPt(r.pt).name}</span>
                  <span className="text-cap text-tk-ink-3">
                    {txPt(r.pt).no} · <Code>{r.id}</Code>
                  </span>
                </span>
              ),
            },
            {
              key: "when",
              head: "Reported",
              sort: (a, b) => a.day - b.day,
              cell: (r) => (
                <span className="flex flex-col">
                  <span>{r.at}</span>
                  <span className="text-cap text-tk-ink-3">{r.after} after the start</span>
                </span>
              ),
            },
            {
              key: "unit",
              head: "Unit",
              cell: (r) => {
                const u = tx.units.find((x) => x.id === r.unit);
                return (
                  <span className="flex flex-col">
                    <Code>{r.unit}</Code>
                    <span className="text-cap text-tk-ink-3">
                      {u ? COMPONENT_WORD[u.component] : "Unit from before this desk"} ·{" "}
                      {r.bagBack ? "bag returned" : "bag not returned"}
                    </span>
                  </span>
                );
              },
            },
            {
              key: "kind",
              head: "Reaction",
              sort: (a, b) => b.severity - a.severity,
              cell: (r) => (
                <span className="flex flex-col items-start gap-0.5">
                  <StatusTag tone={r.severity >= 2 ? "critical" : "caution"}>
                    {REACTION_WORD[r.kind]}
                  </StatusTag>
                  <span className="text-cap text-tk-ink-3">
                    {SEVERITY_WORD[r.severity]} · {IMPUT_WORD[r.imputability].toLowerCase()}
                  </span>
                </span>
              ),
            },
            {
              key: "state",
              head: "State",
              cell: (r) => (
                <span className="flex flex-col items-start gap-0.5">
                  <Tag
                    state={r.state === "closed" ? "done" : r.state === "open" ? "todo" : "doing"}
                  >
                    {RX_STATE_WORD[r.state]}
                  </Tag>
                  <span className="text-cap text-tk-ink-3">
                    {r.committee ? `Committee: ${r.committee.at}` : "Committee: not yet"}
                  </span>
                </span>
              ),
            },
          ]}
        />
        <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
          Categories, severity and imputability: {SRC.isbt}. Investigation: {SRC.who}, figure 7.3.
          Reviewed by the hospital transfusion committee (WHO 2001, 15.3). No national route found:
          kept here for the committee.
        </p>
      </div>
    </>
  );
}

/* ─── Dialogs ────────────────────────────────────────────────────────────────────────────────────── */

export function TransfusionDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "tx_req") return <TxRequestDialog id={ask.id} onClose={close} />;
  if (ask.kind === "tx_new") return <NewRequestDialog onClose={close} />;
  if (ask.kind === "tx_issue") return <IssueDialog id={ask.id} onClose={close} />;
  if (ask.kind === "tx_receive") return <ReceiveDialog onClose={close} />;
  if (ask.kind === "tx_unit") return <UnitDialog id={ask.id} onClose={close} />;
  if (ask.kind === "tx_discard") return <DiscardDialog id={ask.id} onClose={close} />;
  if (ask.kind === "tx_back") return <BackDialog id={ask.id} onClose={close} />;
  if (ask.kind === "tx_emergency") return <EmergencyDialog req={ask.req} onClose={close} />;
  if (ask.kind === "tx_reaction") return <ReactionDialog unit={ask.unit} onClose={close} />;
  if (ask.kind === "tx_rx") return <ReactionView id={ask.id} onClose={close} />;
  return null;
}
