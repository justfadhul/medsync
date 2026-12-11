/**
 * Records (real workspace: /pharmacy/records/*): Audit trail, Losses (UGX), Paper sheets and Reports; then Team and
 * Set-up. Money is sample money. The signed rules in Set-up are named, never shown: the real ones hold clinical
 * lists and limits that only the Clinical Safety Officer signs.
 */
import type { Audit, PlaceId, Report, Rule, Sheet, Ven } from "./pharmacy-data";
import { useState } from "react";

import {
  BarChart,
  Button,
  Checkbox,
  Code,
  cx,
  DataTable,
  EmptyState,
  Label,
  NUM,
  ProgressBar,
  RadioGroup,
  Segments,
  Stat,
  StatRow,
  Tag,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  PickField,
  Quiet,
  Sub,
  TextField,
  Views,
} from "./desk-frame";
import { medName, MEDS, NOW, placeName, PLACES } from "./pharmacy-data";
import { IN_CHARGE_ONLY, usePharm } from "./pharmacy-desk";
import { MedName } from "./pharmacy-parts";

const ugx = (n: number) => `UGX ${n.toLocaleString("en-GB")}`;

/* ─── Records ───────────────────────────────────────────────────────────────────────────────────────── */

type RecView = "audit" | "losses" | "sheets" | "reports";
const REPORT_WORD = { draft: "Draft", checked: "Checked", submitted: "Submitted" };
const REPORT_TAG = { draft: "todo", checked: "doing", submitted: "done" } as const;

export function RecordsPage() {
  const { s, mut, say, me, inCharge, view, setView } = usePharm();
  const v = view("records", "audit") as RecView;
  const [when, setWhen] = useState<"today" | "all">("today");
  const [cat, setCat] = useState("");
  const [fix, setFix] = useState<Audit | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [act, setAct] = useState<string | null>(null);
  const cats = [...new Set(s.audit.map((a) => a.cat))];
  const rows = s.audit.filter((a) => (when === "all" || a.today) && (!cat || a.cat === cat));
  const total = s.losses.reduce((n, l) => n + l.value, 0);
  const causes = [...new Set(s.losses.map((l) => l.cause))];
  const toEnter = s.sheets.filter((x) => !x.entered);
  const current = s.reports.find((r) => r.id === report);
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
      {v === "audit" ? (
        <Panel
          title="Audit trail"
          count={rows.length}
          aside="Every signed action, newest first. Nothing is edited or deleted."
          actions={
            <>
              <Segments
                label="Period"
                value={when}
                onChange={setWhen}
                options={[
                  { value: "today", label: "Today" },
                  { value: "all", label: "Last 7 days" },
                ]}
              />
              <PickCat value={cat} onChange={setCat} cats={cats} />
            </>
          }
        >
          <DataTable
            label="Audit trail"
            rows={rows}
            rowKey={(a) => a.id}
            empty={<EmptyState title="Nothing in this period." />}
            columns={[
              { key: "at", head: "When", cell: (a) => a.at },
              { key: "who", head: "Who", cell: (a) => a.who },
              {
                key: "what",
                head: "Action",
                primary: true,
                cell: (a) => (
                  <span className="flex flex-col gap-0.5">
                    <span className="text-tk-ink font-medium">{a.action}</span>
                    <span className="text-cap text-tk-ink-3">{a.details}</span>
                    {a.tags.length || a.corrected ? (
                      <span className="flex flex-wrap gap-1 pt-0.5">
                        {a.tags.map((t) => (
                          <Tag key={t}>{t}</Tag>
                        ))}
                        {a.corrected ? <Tag state="done">Corrected</Tag> : null}
                      </span>
                    ) : null}
                    {a.corrected ? (
                      <span className="text-cap text-tk-ink-2">{a.corrected}</span>
                    ) : null}
                  </span>
                ),
              },
              { key: "cat", head: "Kind", cell: (a) => a.cat },
              { key: "wit", head: "Witness", cell: (a) => a.witness ?? "None" },
              {
                key: "act",
                head: "",
                align: "right",
                cell: (a) =>
                  a.correctable && !a.corrected ? (
                    <Button
                      size="s"
                      tone="ghost"
                      aria-label={`Correct the entry of ${a.at}`}
                      onClick={() => setFix(a)}
                    >
                      Correct
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "losses" ? (
        <>
          <StatRow>
            <Stat label="Lost this month" value={ugx(total)} note="Sample money" />
            <Stat label="Lines" value={s.losses.length} />
            <Stat
              label="At risk of expiring unused"
              value={ugx(s.risks.filter((r) => !r.act).reduce((n, r) => n + r.value, 0))}
            />
            <Stat label="Batches to act on" value={s.risks.filter((r) => !r.act).length} />
          </StatRow>
          <Panel title="By cause" aside="December, sample money" pad>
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
          <Panel title="Losses" count={s.losses.length}>
            <DataTable
              label="Losses"
              rows={s.losses}
              rowKey={(l) => l.id}
              columns={[
                { key: "date", head: "Date", cell: (l) => l.date },
                { key: "med", head: "Item", primary: true, cell: (l) => medName(l.med) },
                { key: "place", head: "Place", cell: (l) => placeName(l.place) },
                { key: "cause", head: "Cause", cell: (l) => l.cause },
                { key: "qty", head: "Units", align: "right", cell: (l) => l.qty },
                { key: "val", head: "Value", align: "right", cell: (l) => ugx(l.value) },
                { key: "by", head: "Signed", cell: (l) => l.by },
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
      {v === "reports" ? (
        <Panel
          title="Reports"
          count={s.reports.length}
          aside="Built from the ledger. A report is checked, then submitted by the in-charge."
        >
          <Lines label="Reports">
            {s.reports.map((r) => (
              <Line
                key={r.id}
                title={r.title}
                note={`${r.month} · ${r.due}${r.stops.some((x) => !x.done) ? ` · ${r.stops.filter((x) => !x.done).length} to settle first` : ""}`}
                tags={<Tag state={REPORT_TAG[r.state]}>{REPORT_WORD[r.state]}</Tag>}
                action={
                  <Button size="s" aria-label={`Open ${r.title}`} onClick={() => setReport(r.id)}>
                    Open
                  </Button>
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}

      {fix ? <CorrectDialog entry={fix} onClose={() => setFix(null)} /> : null}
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
      {current ? <ReportDialog r={current} onClose={() => setReport(null)} /> : null}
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

function PickCat({
  value,
  onChange,
  cats,
}: {
  value: string;
  onChange: (v: string) => void;
  cats: string[];
}) {
  return (
    <Segments
      label="Kind"
      value={value}
      onChange={onChange}
      options={[
        { value: "", label: "All" },
        ...cats.slice(0, 3).map((c) => ({ value: c, label: c })),
      ]}
    />
  );
}

function CorrectDialog({ entry, onClose }: { entry: Audit; onClose: () => void }) {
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

function ReportDialog({ r, onClose }: { r: Report; onClose: () => void }) {
  const { mut, say, inCharge } = usePharm();
  const open = r.stops.filter((x) => !x.done).length;
  const set = (fn: (x: Report) => void, words: string) => {
    mut((d) => fn(d.reports.find((x) => x.id === r.id)!));
    say(words);
  };
  return (
    <FormDialog
      open
      onClose={onClose}
      title={r.title}
      description={`${r.month} · ${r.due}`}
      submit={
        r.state === "draft" ? "Mark as checked" : r.state === "checked" ? "Submit" : undefined
      }
      missing={
        r.state === "draft"
          ? open
            ? `${open} to settle first`
            : undefined
          : inCharge
            ? undefined
            : IN_CHARGE_ONLY
      }
      onSubmit={() => {
        if (r.state === "draft")
          set((x) => (x.state = "checked"), "Checked. The in-charge submits it.");
        else set((x) => (x.state = "submitted"), `${r.title} submitted.`);
        onClose();
      }}
    >
      <span>
        <Tag state={REPORT_TAG[r.state]}>{REPORT_WORD[r.state]}</Tag>
      </span>
      {r.stops.length ? (
        <>
          <Sub>To settle before it can be checked</Sub>
          {r.stops.map((x) => (
            <Checkbox
              key={x.id}
              label={x.text}
              note="Settled where it arose; ticked here for the preview."
              checked={x.done}
              onChange={(e) =>
                mut((d) => {
                  d.reports.find((y) => y.id === r.id)!.stops.find((y) => y.id === x.id)!.done =
                    e.target.checked;
                })
              }
            />
          ))}
        </>
      ) : (
        <p className="text-cap text-tk-ink-2 m-0">Nothing is holding this report back.</p>
      )}
      <p className="text-cap text-tk-ink-3 m-0">
        The figures come from the ledger and are not typed here. The sample has no figures to show.
      </p>
      <span>
        <Button
          size="s"
          tone="ghost"
          onClick={() => say("Download: nothing is written in this preview")}
        >
          Download the draft
        </Button>
      </span>
    </FormDialog>
  );
}

/* ─── Team ──────────────────────────────────────────────────────────────────────────────────────────── */

export function TeamPage() {
  const { s, mut, say, inCharge } = usePharm();
  const [who, setWho] = useState<string | null>(null);
  const [place, setPlace] = useState<PlaceId | "">("");
  const [shift, setShift] = useState<string | null>(null);
  const p = s.roster.find((x) => x.name === who);
  return (
    <>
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

/* ─── Set-up ────────────────────────────────────────────────────────────────────────────────────────── */

type SetView = "live" | "places" | "items" | "rules" | "people" | "messages";
const RULE_WORD = { signed: "Signed", draft: "One signature", none: "Not written" };
const RULE_TAG = { signed: "done", draft: "doing", none: "todo" } as const;

export function SetupPage() {
  const { s, mut, say, go, inCharge, me, view, setView } = usePharm();
  const v = view("setup", "live") as SetView;
  const [addPlace, setAddPlace] = useState(false);
  const [addItem, setAddItem] = useState(false);
  const [rule, setRule] = useState<Rule | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string | null>(null);
  const [ven, setVen] = useState<Ven | null>(null);
  const steps = [
    { id: "places", text: "Places named and switched on", done: true, to: "places" as SetView },
    { id: "items", text: "Medicines and supplies listed", done: true, to: "items" as SetView },
    {
      id: "counts",
      text: "Opening counts entered and signed",
      done: s.counts.every((c) => c.state === "done"),
      to: null,
    },
    {
      id: "rules",
      text: "Rules signed twice",
      done: s.rules.every((r) => r.state === "signed"),
      to: "rules" as SetView,
    },
    { id: "people", text: "People and roster", done: true, to: "people" as SetView },
    {
      id: "msg",
      text: "Messages worded and switched on",
      done: s.smsRules.every((r) => r.on),
      to: "messages" as SetView,
    },
  ];
  const close = () => {
    setAddPlace(false);
    setAddItem(false);
    setName("");
    setKind(null);
    setVen(null);
  };
  return (
    <>
      {inCharge ? null : (
        <Panel title="Read only" pad>
          <p className="text-ui text-tk-ink-2 m-0 max-w-[65ch]">
            Set-up is the in-charge&rsquo;s. You can read it; every change is off. Change who is
            signed in under Demo to try it.
          </p>
        </Panel>
      )}
      <Views
        label="Set-up views"
        value={v}
        onChange={(x) => setView("setup", x)}
        tabs={[
          { value: "live", label: "Going live", count: steps.filter((x) => !x.done).length },
          { value: "places", label: "Places" },
          { value: "items", label: "Medicines and supplies" },
          {
            value: "rules",
            label: "Rules",
            count: s.rules.filter((r) => r.state !== "signed").length,
          },
          { value: "people", label: "People and roster" },
          { value: "messages", label: "Messages" },
        ]}
      />
      {v === "live" ? (
        <Panel
          title="Going live"
          aside="Each step switches on the pages that need it."
          actions={
            <ProgressBar
              done={steps.filter((x) => x.done).length}
              total={steps.length}
              label={`${steps.filter((x) => x.done).length} of ${steps.length} steps done`}
            />
          }
        >
          <Lines label="Going live">
            {steps.map((x, i) => (
              <Line
                key={x.id}
                title={`${i + 1}. ${x.text}`}
                tags={<Tag state={x.done ? "done" : "todo"}>{x.done ? "Done" : "To do"}</Tag>}
                action={
                  x.to ? (
                    <Button size="s" tone="ghost" onClick={() => setView("setup", x.to!)}>
                      Open
                    </Button>
                  ) : (
                    <Button size="s" tone="ghost" onClick={() => go("store")}>
                      Open the store
                    </Button>
                  )
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "places" ? (
        <Panel
          title="Places"
          count={PLACES.length + s.extraPlaces.length}
          aside="Where stock is held. Every unit is always at exactly one place."
          actions={
            <Button
              size="s"
              disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
              onClick={() => setAddPlace(true)}
            >
              Add a place
            </Button>
          }
        >
          <DataTable
            label="Places"
            rows={[
              ...PLACES.map((p) => ({
                name: p.name as string,
                kind: p.kind as string,
                live: p.live as boolean,
              })),
              ...s.extraPlaces.map((p) => ({ ...p, live: false })),
            ]}
            rowKey={(p) => p.name}
            columns={[
              { key: "name", head: "Place", primary: true, cell: (p) => p.name },
              { key: "kind", head: "Kind", cell: (p) => p.kind },
              {
                key: "live",
                head: "State",
                cell: (p) => (
                  <Tag state={p.live ? "live" : "todo"}>
                    {p.live ? "In use" : "Not switched on"}
                  </Tag>
                ),
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "items" ? (
        <Panel
          title="Medicines and supplies"
          count={MEDS.length + s.extraMeds.length}
          aside="The hospital's own list. Strengths and directions come from the signed formulary, not from here."
          actions={
            <Button
              size="s"
              disabledReason={inCharge ? undefined : IN_CHARGE_ONLY}
              onClick={() => setAddItem(true)}
            >
              Add an item
            </Button>
          }
        >
          <DataTable
            label="Medicines and supplies"
            rows={[
              ...MEDS.map((m) => ({
                name: m.name,
                form: m.form,
                ven: m.ven,
                controlled: !!m.controlled,
                own: false,
              })),
              ...s.extraMeds.map((m) => ({ ...m, controlled: false, own: true })),
            ]}
            rowKey={(m) => m.name}
            columns={[
              {
                key: "name",
                head: "Item",
                primary: true,
                cell: (m) => (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-tk-ink font-medium">{m.name}</span>
                    {m.controlled ? <Label hue="slate">Controlled</Label> : null}
                    {m.own ? <Tag state="todo">Waiting for a second check</Tag> : null}
                  </span>
                ),
              },
              { key: "form", head: "Form", cell: (m) => m.form },
              { key: "ven", head: "Priority", cell: (m) => m.ven },
            ]}
          />
        </Panel>
      ) : null}
      {v === "rules" ? (
        <Panel
          title="Rules"
          count={s.rules.length}
          aside="Each rule is signed twice before it takes effect. Until then the page that needs it says so."
        >
          <Lines label="Rules">
            {s.rules.map((r) => (
              <Line
                key={r.id}
                title={r.title}
                note={`Needed by: ${r.blocks} · ${r.first ? `first signature ${r.first}` : "no signature yet"}${r.second ? ` · second ${r.second}` : ""}`}
                tags={<Tag state={RULE_TAG[r.state]}>{RULE_WORD[r.state]}</Tag>}
                action={
                  r.state === "signed" ? undefined : (
                    <Button size="s" onClick={() => setRule(r)}>
                      {r.state === "none" ? "Write and sign" : "Open"}
                    </Button>
                  )
                }
              />
            ))}
          </Lines>
          <Quiet>
            The content of each rule is not shown in this preview: the real ones hold medicine lists
            and limits that only the Clinical Safety Officer signs.
          </Quiet>
        </Panel>
      ) : null}
      {v === "people" ? (
        <Panel
          title="People and roster"
          count={s.roster.length}
          aside="Who works where, and who may witness."
        >
          <Lines label="People">
            {s.roster.map((x) => (
              <Line
                key={x.name}
                title={x.name}
                note={`${x.role} · ${placeName(x.place)} · ${x.shift}`}
                tags={<Label>May witness</Label>}
              />
            ))}
          </Lines>
          <div className="p-3 pt-0">
            <Button size="s" onClick={() => go("team")}>
              Open the duty roster
            </Button>
          </div>
        </Panel>
      ) : null}
      {v === "messages" ? (
        <Panel
          title="Messages"
          count={s.smsRules.length}
          aside="The reminders sent to patients, and whether each is on."
        >
          <Lines label="Messages">
            {s.smsRules.map((r) => (
              <Line
                key={r.id}
                title={r.title}
                note={r.when}
                tags={<Tag state={r.on ? "live" : "todo"}>{r.on ? "On" : "Off"}</Tag>}
              />
            ))}
          </Lines>
          <div className="p-3 pt-0">
            <Button size="s" onClick={() => go("reminders", "rules")}>
              Open the reminder rules
            </Button>
          </div>
        </Panel>
      ) : null}

      <FormDialog
        open={addPlace}
        onClose={close}
        title="Add a place"
        description="A new place starts switched off, with no stock."
        submit="Add the place"
        missing={name.trim().length < 3 ? "Name the place" : !kind ? "Choose its kind" : undefined}
        onSubmit={() => {
          mut((d) => {
            d.extraPlaces.push({ name: name.trim(), kind: kind! });
          });
          say("Place added, not switched on.");
          close();
        }}
      >
        <TextField label="Name" value={name} onChange={setName} placeholder="Sample Ward C" />
        <RadioGroup
          label="Kind"
          value={kind}
          onChange={setKind}
          options={["Ward", "Dispensing point", "Clinic", "Store"].map((x) => ({
            value: x,
            label: x,
          }))}
        />
      </FormDialog>
      <FormDialog
        open={addItem}
        onClose={close}
        title="Add an item"
        description="A second person checks a new item before it can be dispensed."
        submit="Add, for a second check"
        missing={
          name.trim().length < 3
            ? "Name the item"
            : !kind
              ? "Choose its form"
              : !ven
                ? "Choose its priority"
                : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.extraMeds.push({ name: name.trim(), form: kind!, ven: ven! });
          });
          say("Item added. It waits for a second check.");
          close();
        }}
      >
        <TextField label="Name" value={name} onChange={setName} placeholder="Sample medicine H" />
        <RadioGroup
          label="Form"
          value={kind}
          onChange={setKind}
          options={["tablet", "capsule", "syrup", "injection", "supply"].map((x) => ({
            value: x,
            label: x,
          }))}
        />
        <RadioGroup<Ven>
          label="Priority"
          value={ven}
          onChange={setVen}
          options={(["Vital", "Essential", "Necessary"] as const).map((x) => ({
            value: x,
            label: x,
          }))}
        />
      </FormDialog>
      <FormDialog
        open={!!rule}
        onClose={() => setRule(null)}
        title={rule?.title ?? ""}
        description={rule ? `Needed by: ${rule.blocks}` : undefined}
        submit={rule?.state === "none" ? "Sign as the in-charge" : "Demo: the second signature"}
        missing={inCharge ? undefined : IN_CHARGE_ONLY}
        onSubmit={() => {
          mut((d) => {
            const x = d.rules.find((y) => y.id === rule!.id)!;
            if (x.state === "none") {
              x.state = "draft";
              x.first = me;
            } else {
              x.state = "signed";
              x.second = "Clinical Safety Officer";
            }
          });
          say(
            rule!.state === "none"
              ? "Signed once. It waits for the second signature."
              : "Signed twice. The rule is in effect.",
          );
          setRule(null);
        }}
      >
        <Inset>
          <span className={cx("font-medium", NUM)}>
            {rule?.first ? `First signature: ${rule.first}` : "No signature yet"}
          </span>
          <span className="text-cap text-tk-ink-2">
            Second signature: {rule?.second ?? "waiting for the Clinical Safety Officer"}
          </span>
        </Inset>
        <p className="text-cap text-tk-ink-3 m-0 max-w-[65ch]">
          The rule&rsquo;s content is written and reviewed on the real screen. This preview holds
          none, so nothing here can be mistaken for a clinical list or a limit. Reference{" "}
          <Code>{rule?.id ?? ""}</Code>.
        </p>
      </FormDialog>
    </>
  );
}
