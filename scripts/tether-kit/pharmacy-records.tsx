/**
 * Records (real workspace: /pharmacy/records/*): Audit trail, Losses (UGX), Paper sheets and Reports; then Team
 * (duty roster, and workload and quality). The audit trail lives in `pharmacy-records-audit.tsx`. Reports and the workload view live in `pharmacy-reports.tsx`. Money is
 * sample money. Set-up lives in `pharmacy-setup.tsx`.
 */
import type { PlaceId, Sheet } from "./pharmacy-data";
import { useState } from "react";
import { DownloadIcon } from "lucide-react";

import {
  BarChart,
  Button,
  cx,
  DataTable,
  EmptyState,
  FOCUS,
  ICON,
  NUM,
  RadioGroup,
  Tag,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  Person,
  PickField,
  Stat,
  StatRow,
  Views,
} from "./desk-frame";
import { medName, NOW, placeName, PLACES } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { MedName } from "./pharmacy-parts";
import { AuditTrail } from "./pharmacy-records-audit";
import { ReportsPanel, TeamWork } from "./pharmacy-reports";

const ugx = (n: number) => `UGX ${n.toLocaleString("en-GB")}`;

/* ─── Records ───────────────────────────────────────────────────────────────────────────────────────── */

type RecView = "audit" | "losses" | "sheets" | "reports";

export function RecordsPage() {
  const { s, mut, say, me, inCharge, view, setView } = usePharm();
  const v = view("records", "audit") as RecView;
  const [cause, setCause] = useState("");
  const [lossAt, setLossAt] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [act, setAct] = useState<string | null>(null);
  const total = s.losses.reduce((n, l) => n + l.value, 0);
  const causes = [...new Set(s.losses.map((l) => l.cause))];
  const lost = s.losses.filter(
    (l) => (!cause || l.cause === cause) && (!lossAt || l.place === lossAt),
  );
  const toEnter = s.sheets.filter((x) => !x.entered);
  const risk = s.risks.find((r) => r.id === act);
  return (
    <>
      <Views
        label="Records views"
        value={v}
        onChange={(x) => setView("records", x)}
        tabs={[
          { value: "audit", label: "Audit trail" },
          { value: "losses", label: "Losses (UGX)" },
          { value: "sheets", label: "Paper sheets", count: toEnter.length },
          {
            value: "reports",
            label: "Reports",
            count: s.reports.filter((r) => r.state !== "submitted").length,
          },
        ]}
      />
      {v === "audit" ? <AuditTrail /> : null}
      {v === "losses" ? (
        <>
          <StatRow>
            <Stat label="Lost this month" value={ugx(total)} note="This month" />
            <Stat label="Lines" value={s.losses.length} />
            <Stat
              label="At risk of expiring unused"
              value={ugx(s.risks.filter((r) => !r.act).reduce((n, r) => n + r.value, 0))}
            />
            <Stat label="Batches to act on" value={s.risks.filter((r) => !r.act).length} />
          </StatRow>
          <Panel title="By cause" aside="December" pad>
            <BarChart
              label="Losses by cause"
              unit="UGX"
              bars={causes.map((c) => ({
                key: c,
                label: c,
                value: s.losses.filter((l) => l.cause === c).reduce((n, l) => n + l.value, 0),
              }))}
            />
          </Panel>
          <Panel
            title="Will expire before it is used"
            count={s.risks.filter((r) => !r.act).length}
            aside="From how fast each batch is going out."
          >
            <Lines label="At risk">
              {s.risks.map((r) => (
                <Line
                  key={r.id}
                  title={<MedName id={r.med} />}
                  note={`Batch ${r.batch} · expires ${r.expires} · ${placeName(r.where)} · ${r.have} units, about ${r.waste} would be left`}
                  tags={r.act ? <Tag state="done">{r.act}</Tag> : <Tag state="todo">To act on</Tag>}
                  meta={ugx(r.value)}
                  action={
                    r.act ? undefined : (
                      <Button size="s" onClick={() => setAct(r.id)}>
                        Act
                      </Button>
                    )
                  }
                />
              ))}
            </Lines>
          </Panel>
          <Panel
            title="Losses"
            count={lost.length}
            aside={`${ugx(lost.reduce((n, l) => n + l.value, 0))} in this list. Each line is signed.`}
            actions={
              <Button
                size="s"
                tone="ghost"
                icon={<DownloadIcon {...ICON} className="size-3.5" />}
                onClick={() =>
                  say(
                    `Export: ${lost.length} ${lost.length === 1 ? "loss" : "losses"} would go in the file. Nothing leaves this preview.`,
                  )
                }
              >
                Export
              </Button>
            }
          >
            <div className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2.5">
              <FilterChips
                label="Cause"
                value={cause}
                onChange={setCause}
                items={causes.map((c) => ({
                  value: c,
                  label: c,
                  n: s.losses.filter((l) => l.cause === c).length,
                }))}
              />
              <FilterChips
                label="Place"
                value={lossAt}
                onChange={setLossAt}
                items={[...new Set(s.losses.map((l) => l.place))].map((p) => ({
                  value: p,
                  label: placeName(p),
                  n: s.losses.filter((l) => l.place === p).length,
                }))}
              />
            </div>
            <DataTable
              label="Losses"
              rows={lost}
              rowKey={(l) => l.id}
              empty={<EmptyState title="No losses match these filters." />}
              columns={[
                { key: "date", head: "Date", cell: (l) => l.date },
                { key: "med", head: "Item", primary: true, cell: (l) => medName(l.med) },
                { key: "place", head: "Place", cell: (l) => placeName(l.place) },
                { key: "cause", head: "Cause", cell: (l) => l.cause },
                { key: "qty", head: "Units", align: "right", cell: (l) => l.qty },
                { key: "val", head: "Value", align: "right", cell: (l) => ugx(l.value) },
                { key: "by", head: "Signed", cell: (l) => <Person name={l.by} /> },
              ]}
            />
          </Panel>
        </>
      ) : null}
      {v === "sheets" ? (
        <Panel
          title="Paper sheets"
          count={toEnter.length}
          aside="Written during a network cut, typed in afterwards and marked as late."
          actions={
            <Button
              size="s"
              tone="ghost"
              onClick={() => say("Blank sheets: nothing prints in this preview")}
            >
              Print blank sheets
            </Button>
          }
        >
          <Lines label="Paper sheets">
            {s.sheets.map((x) => (
              <Line
                key={x.id}
                title={`${placeName(x.place)} · ${x.day}`}
                note={`${x.rows} ${x.rows === 1 ? "row" : "rows"} written on paper`}
                tags={
                  <Tag state={x.entered ? "done" : "todo"}>
                    {x.entered ? "Entered" : "To enter"}
                  </Tag>
                }
                action={
                  x.entered ? undefined : (
                    <Button size="s" onClick={() => setSheet(x)}>
                      Enter the sheet
                    </Button>
                  )
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "reports" ? <ReportsPanel /> : null}

      <FormDialog
        open={!!sheet}
        onClose={() => setSheet(null)}
        title="Enter a paper sheet"
        description={sheet ? `${placeName(sheet.place)} · ${sheet.day}` : undefined}
        submit="Save as late entries"
        onSubmit={() => {
          mut((d) => {
            d.sheets.find((x) => x.id === sheet!.id)!.entered = true;
            d.seq += 1;
            d.audit.unshift({
              id: `a${d.seq}`,
              at: NOW.time,
              today: true,
              who: me,
              cat: "Stock movement",
              action: "Paper sheet entered",
              details: `${placeName(sheet!.place)} · ${sheet!.day} · ${sheet!.rows} rows`,
              witness: null,
              tags: ["late entry"],
            });
          });
          say("Entered. Each row is in the ledger, marked late.");
          setSheet(null);
        }}
      >
        <Inset>
          <span className="font-medium">{sheet?.rows} rows on the sheet</span>
          <span className="text-cap text-tk-ink-2">
            The real screen has one line per row: the item, the units, who signed and when. This
            preview saves the sheet whole.
          </span>
        </Inset>
        <p className="text-cap text-tk-ink-3 m-0">
          Each row keeps the time written on the paper and is marked late for good.
        </p>
      </FormDialog>
      <FormDialog
        open={!!risk}
        onClose={() => setAct(null)}
        title="Act on a batch that will expire"
        description={
          risk ? `${medName(risk.med)} · batch ${risk.batch} · expires ${risk.expires}` : undefined
        }
      >
        {[
          "Move it to a place that uses it faster",
          "Offer it to another facility",
          "Use it first",
        ].map((x) => (
          <span key={x}>
            <Button
              disabledReason={inCharge || x === "Use it first" ? undefined : IN_CHARGE_ONLY}
              onClick={() => {
                mut((d) => {
                  d.risks.find((r) => r.id === act)!.act = x;
                });
                say("Recorded on the batch.");
                setAct(null);
              }}
            >
              {x}
            </Button>
          </span>
        ))}
      </FormDialog>
    </>
  );
}

/** Quiet one-of filter chips with counts; "All" lets the filter go. */
function FilterChips({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  items: { value: string; label: string; n: number }[];
}) {
  return (
    <span role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span className="text-cap text-tk-ink-3 pr-1">{label}</span>
      {[{ value: "", label: "All", n: undefined as number | undefined }, ...items].map((it) => (
        <button
          key={it.value || "all"}
          type="button"
          aria-pressed={value === it.value}
          onClick={() => onChange(it.value)}
          className={cx(
            "text-ui rounded-ctl ease-tk inline-flex min-h-8 items-center gap-1.5 px-2.5 whitespace-nowrap transition-colors duration-100 motion-reduce:transition-none",
            value === it.value
              ? "bg-tk-sunk text-tk-ink font-medium"
              : "text-tk-ink-2 hover:bg-tk-hover",
            FOCUS,
          )}
        >
          {it.label}
          {it.n !== undefined ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>{it.n}</span>
          ) : null}
        </button>
      ))}
    </span>
  );
}

/* ─── Team ──────────────────────────────────────────────────────────────────────────────────────────── */

export function TeamPage() {
  const { s, mut, say, inCharge, view, setView } = usePharm();
  const tab = view("team", "roster") as "roster" | "work";
  const [who, setWho] = useState<string | null>(null);
  const [place, setPlace] = useState<PlaceId | "">("");
  const [shift, setShift] = useState<string | null>(null);
  const p = s.roster.find((x) => x.name === who);
  const tabs = (
    <Views
      label="Team views"
      value={tab}
      onChange={(x) => setView("team", x)}
      tabs={[
        { value: "roster", label: "Duty roster" },
        { value: "work", label: "Workload and quality" },
      ]}
    />
  );
  if (tab === "work")
    return (
      <>
        {tabs}
        <TeamWork />
      </>
    );
  return (
    <>
      {tabs}
      <StatRow>
        <Stat label="On the roster today" value={s.roster.length} />
        <Stat label="Signed in now" value={s.roster.filter((x) => x.signedIn).length} />
        <Stat label="Places covered" value={new Set(s.roster.map((x) => x.place)).size} />
        <Stat label="Able to witness now" value={s.roster.filter((x) => x.signedIn).length} />
      </StatRow>
      <Panel
        title="Duty roster"
        aside={`${NOW.day}. A witness is offered only from the people on duty.`}
      >
        <DataTable
          label="Duty roster"
          rows={s.roster}
          rowKey={(x) => x.name}
          columns={[
            { key: "name", head: "Name", primary: true, cell: (x) => x.name },
            { key: "role", head: "Role", cell: (x) => x.role },
            { key: "place", head: "Place", cell: (x) => placeName(x.place) },
            { key: "shift", head: "Shift", cell: (x) => x.shift },
            {
              key: "in",
              head: "Now",
              cell: (x) => (
                <Tag state={x.signedIn ? "live" : "todo"}>
                  {x.signedIn ? "Signed in" : "Not signed in"}
                </Tag>
              ),
            },
            {
              key: "act",
              head: "",
              align: "right",
              cell: (x) => (
                <Button
                  size="s"
                  tone="ghost"
                  aria-label={`Change the shift of ${x.name}`}
                  onClick={() => {
                    setPlace(x.place);
                    setShift(x.shift);
                    setWho(x.name);
                  }}
                >
                  Change
                </Button>
              ),
            },
          ]}
        />
      </Panel>
      <FormDialog
        open={!!p}
        onClose={() => setWho(null)}
        title={`Change a shift · ${who ?? ""}`}
        description="The roster decides who can be asked to witness and who can take a handover."
        submit="Save the roster"
        missing={
          inCharge ? (place && shift ? undefined : "Choose a place and a shift") : IN_CHARGE_ONLY
        }
        onSubmit={() => {
          mut((d) => {
            const x = d.roster.find((y) => y.name === who)!;
            x.place = place as PlaceId;
            x.shift = shift!;
          });
          say("Roster saved.");
          setWho(null);
        }}
      >
        <PickField
          label="Place"
          value={place}
          onChange={setPlace}
          options={PLACES.filter((x) => x.live).map((x) => ({ value: x.id, label: x.name }))}
        />
        <RadioGroup
          label="Shift"
          value={shift}
          onChange={setShift}
          options={["Day", "Night", "On call", "Off"].map((x) => ({ value: x, label: x }))}
        />
      </FormDialog>
    </>
  );
}
