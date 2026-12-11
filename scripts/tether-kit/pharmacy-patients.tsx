/**
 * Patients (real workspace: /pharmacy/patients/*): Inpatients, Outpatients, Immunisation and Reminders. The real
 * pages carry signed clinical rules (dose times, adherence bands, cold-chain limits, the vaccine schedule); none of
 * them is shown or applied here. Counts are in units and vaccines are "Sample vaccine A".
 */
import type { Client, Course, PlaceId, Refill, SmsRule, Vaccine, WardNeed } from "./pharmacy-data";
import { useState } from "react";
import { MessageSquareIcon } from "lucide-react";

import {
  Button,
  Checkbox,
  ChipGroup,
  Code,
  CountStepper,
  DataTable,
  EmptyState,
  Field,
  ICON,
  Label,
  NumberInput,
  RadioGroup,
  Segments,
  Stat,
  StatRow,
  SwitchRow,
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
  Who,
} from "./desk-frame";
import { medName, NOW, placeName, PTS } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { MedName, Patient, ptLine } from "./pharmacy-parts";

/* ─── Inpatients ────────────────────────────────────────────────────────────────────────────────────── */

const WARDS: { value: PlaceId | "all"; label: string }[] = [
  { value: "all", label: "All wards" },
  { value: "wardA", label: "Sample Ward A" },
  { value: "wardB", label: "Sample Ward B" },
];

export function InpatientsPage() {
  const { s, mut, say, view, setView } = usePharm();
  const v = view("inpatients", "mar") as "mar" | "round";
  const [ward, setWard] = useState<PlaceId | "all">("all");
  const [hours, setHours] = useState<"12" | "24" | "48">("24");
  const [pick, setPick] = useState<WardNeed | null>(null);
  const inWard = <T extends { ward: PlaceId }>(x: T) => ward === "all" || x.ward === ward;
  const needs = s.wardNeeds.filter(inWard);
  const round = s.round.filter(inWard);
  const toPick = (r: (typeof round)[number]) => Math.max(0, r.needed - r.onWard);
  const short = round.filter((r) => toPick(r) > r.has);
  const pickable = round.filter((r) => toPick(r) > 0 && toPick(r) <= r.has);
  const picked = pickable.filter((r) => r.picked).length;
  return (
    <>
      <Views
        label="Inpatients views"
        value={v}
        onChange={(x) => setView("inpatients", x)}
        tabs={[
          {
            value: "mar",
            label: "Wards",
            count: s.wardNeeds.filter((n) => n.kind === "pick").length,
          },
          { value: "round", label: "Round pick list" },
        ]}
        end={<Segments label="Wards" value={ward} onChange={setWard} options={WARDS} />}
      />
      {v === "mar" ? (
        <>
          <Panel title="For the pharmacy" count={needs.length}>
            {needs.length ? (
              <Lines label="For the pharmacy">
                {needs.map((n, i) => (
                  <Line
                    key={n.id}
                    title={
                      n.kind === "pick"
                        ? `Pick ${medName(n.med)} for ${PTS[n.pt]!.name}`
                        : n.kind === "out"
                          ? `${medName(n.med)} is out at the pharmacy`
                          : `Waiting for the ward to confirm ${medName(n.med)}`
                    }
                    note={`${placeName(n.ward)} · ${ptLine(n.pt)}`}
                    tags={
                      <Tag state={n.kind === "pick" ? "doing" : "todo"}>
                        {n.kind === "pick"
                          ? "To pick"
                          : n.kind === "out"
                            ? "No stock"
                            : "On the way, not yet confirmed"}
                      </Tag>
                    }
                    action={
                      n.kind === "pick" ? (
                        <Button
                          size="s"
                          tone={i ? "secondary" : "primary"}
                          onClick={() => setPick(n)}
                        >
                          Pick
                        </Button>
                      ) : n.kind === "confirm" ? (
                        <Button
                          size="s"
                          onClick={() => {
                            mut((d) => {
                              d.wardNeeds = d.wardNeeds.filter((x) => x.id !== n.id);
                            });
                            say(`${placeName(n.ward)} confirmed ${medName(n.med)}`);
                          }}
                        >
                          Demo: the ward confirms
                        </Button>
                      ) : undefined
                    }
                  />
                ))}
              </Lines>
            ) : (
              <Quiet>Nothing waiting for the pharmacy on this ward.</Quiet>
            )}
          </Panel>
          <Panel
            title="Patients"
            count={s.wardPts.filter(inWard).length}
            aside="What the wards have given, missed or can't give"
          >
            <DataTable
              label="Patients on the wards"
              rows={s.wardPts.filter(inWard)}
              rowKey={(r) => r.pt}
              empty={<EmptyState title="No patients are on this ward now." />}
              columns={[
                {
                  key: "pt",
                  head: "Patient",
                  primary: true,
                  cell: (r) => <Patient id={r.pt} more={`${placeName(r.ward)} · ${r.bed}`} />,
                },
                {
                  key: "given",
                  head: "Doses given",
                  align: "right",
                  cell: (r) => `${r.given} of ${r.due} due`,
                },
                {
                  key: "missed",
                  head: "Not given",
                  align: "right",
                  cell: (r) => r.missed,
                },
                { key: "stock", head: "No stock", align: "right", cell: (r) => r.noStock },
                { key: "next", head: "Next dose", align: "right", cell: (r) => r.next },
              ]}
            />
            <Quiet>
              Counts of doses charted by the ward. The medicine chart itself, with its doses, is not
              drawn in this preview.
            </Quiet>
          </Panel>
        </>
      ) : (
        <Panel
          title="Round pick list"
          aside={`${round.length} medicine lines · ${picked} of ${pickable.length} picked`}
          actions={
            <>
              <Segments
                label="Window"
                value={hours}
                onChange={setHours}
                options={[
                  { value: "12", label: "Next 12 h" },
                  { value: "24", label: "Next 24 h" },
                  { value: "48", label: "Next 48 h" },
                ]}
              />
              <Button
                size="s"
                tone="primary"
                disabledReason={
                  s.roundSent
                    ? "Sent. Waiting for the ward to confirm."
                    : picked < pickable.length
                      ? `${pickable.length - picked} left to pick`
                      : undefined
                }
                onClick={() => {
                  mut((d) => {
                    d.roundSent = true;
                  });
                  say("Round sent. Waiting for the wards to confirm.");
                }}
              >
                Send to the wards
              </Button>
            </>
          }
        >
          {short.length ? (
            <Quiet>
              Not enough at Dispensary for: {short.map((r) => medName(r.med)).join(", ")}. Send what
              there is and tell the prescriber.
            </Quiet>
          ) : null}
          <DataTable
            label="Round pick list"
            rows={round}
            rowKey={(r) => r.med + r.ward}
            empty={<EmptyState title="No scheduled doses in this window." />}
            columns={[
              {
                key: "med",
                head: "Medicine",
                primary: true,
                cell: (r) => <MedName id={r.med} />,
              },
              { key: "ward", head: "Ward", cell: (r) => placeName(r.ward) },
              { key: "pts", head: "Patients", align: "right", cell: (r) => r.patients },
              { key: "need", head: "Needed", align: "right", cell: (r) => `${r.needed} units` },
              { key: "on", head: "On the ward", align: "right", cell: (r) => `${r.onWard} units` },
              {
                key: "pick",
                head: "To pick",
                align: "right",
                cell: (r) => `${toPick(r)} units`,
              },
              { key: "has", head: "Dispensary has", align: "right", cell: (r) => `${r.has} units` },
              {
                key: "tick",
                head: "Picked",
                cell: (r) =>
                  toPick(r) === 0 ? (
                    <span className="text-cap text-tk-ink-3">Already there</span>
                  ) : toPick(r) > r.has ? (
                    <Tag>No stock</Tag>
                  ) : (
                    <Checkbox
                      label={<span className="sr-only">Picked {medName(r.med)}</span>}
                      checked={!!r.picked}
                      onChange={(e) => {
                        const on = e.target.checked;
                        mut((d) => {
                          d.round.find((x) => x.med === r.med && x.ward === r.ward)!.picked = on;
                        });
                      }}
                    />
                  ),
              },
            ]}
          />
          <Quiet>
            Worked out from the medicine charts: doses due in the window, minus what was picked for
            each patient and is still on the ward. One bag per patient, labelled with name and
            number.
          </Quiet>
        </Panel>
      )}
      {pick ? <PickDialog key={pick.id} n={pick} onClose={() => setPick(null)} /> : null}
    </>
  );
}

function PickDialog({ n, onClose }: { n: WardNeed; onClose: () => void }) {
  const { s, mut, say } = usePharm();
  const sources = s.batches.filter((b) => b.med === n.med && b.units > 0 && !b.recalled);
  const [from, setFrom] = useState(sources[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Pick for this patient"
      description="Quantities are in units you pick, not doses."
      submit="Pick and send"
      missing={sources.length ? undefined : "No pharmacy place has this medicine in stock."}
      onSubmit={() => {
        mut((d) => {
          const b = d.batches.find((x) => x.id === from)!;
          b.units = Math.max(0, b.units - qty);
          d.wardNeeds.find((x) => x.id === n.id)!.kind = "confirm";
        });
        say("Picked and sent. Waiting for the ward to confirm.");
        onClose();
      }}
    >
      <Inset>
        <MedName id={n.med} />
        <span className="text-cap text-tk-ink-2">
          {ptLine(n.pt)} · {placeName(n.ward)}
        </span>
      </Inset>
      {sources.length ? (
        <>
          <PickField
            label="From"
            value={from}
            onChange={setFrom}
            options={sources.map((b) => ({
              value: b.id,
              label: `${placeName(b.place)} · batch ${b.batch} · ${b.units} units · expires ${b.expires}`,
            }))}
          />
          <div className="flex items-center gap-3">
            <span className="text-cap text-tk-ink-2 font-medium">Quantity, units</span>
            <CountStepper value={qty} onChange={setQty} label="Quantity, units" min={1} max={99} />
          </div>
        </>
      ) : (
        <EmptyState title="No pharmacy place has this medicine in stock." />
      )}
    </FormDialog>
  );
}

/* ─── Outpatients ───────────────────────────────────────────────────────────────────────────────────── */

const REFILL_WORD = (r: Refill) =>
  r.status === "ok"
    ? "OK"
    : r.status === "today"
      ? "Due today"
      : r.status === "due"
        ? `Due in ${r.days} days`
        : `${r.days} days overdue`;

export function OutpatientsPage() {
  const { s, view, setView } = usePharm();
  const v = view("outpatients", "refills") as "refills" | "courses";
  const [refill, setRefill] = useState<Refill | null>(null);
  const [check, setCheck] = useState<Course | null>(null);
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
            count: s.refills.filter((r) => r.status !== "ok" && !r.count).length,
          },
          {
            value: "courses",
            label: "Antibiotic courses",
            count: s.courses.filter((c) => c.due).length,
          },
        ]}
      />
      {v === "refills" ? (
        <Panel title="Refills" count={s.refills.length} aside="Most overdue first">
          <DataTable
            label="Refills"
            rows={[...s.refills].sort((a, b) => a.days - b.days)}
            rowKey={(r) => r.id}
            empty={<EmptyState title="No chronic refills to follow up." />}
            columns={[
              { key: "pt", head: "Patient", primary: true, cell: (r) => <Patient id={r.pt} /> },
              { key: "med", head: "Medicine", cell: (r) => <MedName id={r.med} /> },
              { key: "last", head: "Last refill", cell: (r) => r.last },
              { key: "out", head: "Runs out", cell: (r) => r.runsOut },
              { key: "count", head: "Pill count", cell: (r) => r.count ?? "Not counted yet" },
              {
                key: "status",
                head: "Status",
                cell: (r) => (
                  <Tag state={r.count ? "done" : r.status === "ok" ? "todo" : "doing"}>
                    {r.count ? "Counted today" : REFILL_WORD(r)}
                  </Tag>
                ),
              },
              {
                key: "act",
                head: "Action",
                cell: (r) => (
                  <Button
                    size="s"
                    disabledReason={r.count ? "Hand the refill over in Dispense." : undefined}
                    aria-label={`Refill ${medName(r.med)} for ${PTS[r.pt]!.name}`}
                    onClick={() => setRefill(r)}
                  >
                    Refill
                  </Button>
                ),
              },
            ]}
          />
        </Panel>
      ) : (
        <Panel title="Antibiotic courses" count={s.courses.length}>
          <Lines label="Antibiotic courses">
            {s.courses.map((c) => (
              <Line
                key={c.id}
                title={<MedName id={c.med} />}
                note={`${ptLine(c.pt)} · Day ${c.day} of ${c.total} · ${c.last ? `Last check-in ${c.last}` : "No check-in yet"}`}
                tags={c.due ? <Tag state="doing">Check-in due</Tag> : undefined}
                action={
                  <Button
                    size="s"
                    tone={c.due ? "primary" : "secondary"}
                    onClick={() => setCheck(c)}
                  >
                    Check in
                  </Button>
                }
              />
            ))}
          </Lines>
          <Quiet>
            Courses show here when an antibiotic in the signed list is handed over. The list is not
            signed in sample data; these two rows are placeholders.
          </Quiet>
        </Panel>
      )}
      {refill ? <RefillDialog key={refill.id} r={refill} onClose={() => setRefill(null)} /> : null}
      {check ? <CheckInDialog key={check.id} c={check} onClose={() => setCheck(null)} /> : null}
    </>
  );
}

function RefillDialog({ r, onClose }: { r: Refill; onClose: () => void }) {
  const { mut, say, go } = usePharm();
  const [n, setN] = useState("");
  const [none, setNone] = useState(false);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Refill: ${medName(r.med)}`}
      description="Pill count: how many did they bring back?"
      submit="Record the count and hand over"
      missing={none || n.trim() ? undefined : "Type the count, or tick that they didn't bring them"}
      onSubmit={() => {
        mut((d) => {
          d.refills.find((x) => x.id === r.id)!.count = none
            ? "Didn't bring them"
            : `${n} units brought back`;
        });
        say("Pill count recorded. Hand the refill over in Dispense.");
        onClose();
        go("dispense", "waiting");
      }}
    >
      <Inset>
        <MedName id={r.med} />
        <span className="text-cap text-tk-ink-2">
          {ptLine(r.pt)} · last refill {r.last} · runs out {r.runsOut}
        </span>
      </Inset>
      <Field label="Brought back">
        {(ids) => (
          <NumberInput
            {...ids}
            label="Brought back"
            value={n}
            onChange={setN}
            unit="units"
            min={0}
            disabledReason={none ? "They didn't bring them" : undefined}
          />
        )}
      </Field>
      <Checkbox
        label="Didn't bring them"
        checked={none}
        onChange={(e) => setNone(e.target.checked)}
      />
      <p className="text-cap text-tk-ink-3 m-0">
        The real page works out how many should be left and reads the count against signed adherence
        bands. No band is shown or applied in this preview.
      </p>
    </FormDialog>
  );
}

function CheckInDialog({ c, onClose }: { c: Course; onClose: () => void }) {
  const { mut, say } = usePharm();
  const [how, setHow] = useState<string | null>(null);
  const [going, setGoing] = useState<string | null>(null);
  const [se, setSe] = useState<string[]>([]);
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Check in: ${medName(c.med)}`}
      description={`${ptLine(c.pt)} · Day ${c.day} of ${c.total}`}
      submit="Record the check-in"
      missing={!how ? "Say how you reached them" : !going ? "Say how it is going" : undefined}
      onSubmit={() => {
        mut((d) => {
          const x = d.courses.find((y) => y.id === c.id)!;
          x.due = false;
          x.last = `today ${NOW.time}: ${going}`;
        });
        say("Check-in recorded.");
        onClose();
      }}
    >
      <Sub>How</Sub>
      <RadioGroup
        label="How"
        value={how}
        onChange={setHow}
        options={["Call", "SMS reply", "At a visit"].map((x) => ({ value: x, label: x }))}
      />
      <Sub>How is it going?</Sub>
      <RadioGroup
        label="How is it going?"
        value={going}
        onChange={setGoing}
        options={["Taking as prescribed", "Missed some doses", "Stopped early", "Not started"].map(
          (x) => ({ value: x, label: x }),
        )}
      />
      <Sub aside="Advice on what to do about each is signed wording, not shown here.">
        Side effects
      </Sub>
      <ChipGroup
        label="Side effects"
        value={se}
        onChange={setSe}
        options={["None", "Some, written in the note"].map((x) => ({ value: x, label: x }))}
      />
      <TextField label="Note" optional value={note} onChange={setNote} rows={2} />
    </FormDialog>
  );
}

/* ─── Immunisation ──────────────────────────────────────────────────────────────────────────────────── */

type EpiView = "stock" | "cold" | "clinic" | "clients" | "defaulters";
const vaxState = (x: Vaccine) =>
  x.atEpi < x.min ? `Refill ${x.max - x.atEpi}` : x.atEpi < x.min + 5 ? "Watch" : "OK";

export function ImmunisationPage() {
  const { s, mut, say, view, setView } = usePharm();
  const v = view("immunisation", "stock") as EpiView;
  const [refill, setRefill] = useState(false);
  const [vax, setVax] = useState<Client | null>(null);
  const [reg, setReg] = useState(false);
  const [acted, setActed] = useState<string | null>(null);
  const today = s.clients.filter((c) => c.due === "today");
  const defaulters = s.clients.filter((c) => c.due === "defaulter");
  const openVials = s.vials.filter((x) => !x.discarded);
  const toRefill = s.vaccines.filter((x) => x.atEpi < x.min);
  const vName = (id: string) => s.vaccines.find((x) => x.id === id)?.name ?? id;
  const clientRow = (c: Client, action: React.ReactNode) => (
    <Line
      key={c.id}
      title={<Who name={c.name} id={c.no} more={c.kind} />}
      note={`${vName(c.vaccine)} · ${c.note}`}
      action={action}
    />
  );
  return (
    <>
      <StatRow>
        <Stat label="Vaccines to refill from the cold room" value={toRefill.length} />
        <Stat label="Doses given today" value={s.vaccines.reduce((n, x) => n + x.usedToday, 0)} />
        <Stat label="Vials open now" value={openVials.length} />
        <Stat
          label="EPI fridge now"
          value="Reading"
          note={`${s.fridges[0]!.last} · limits are signed rules, not shown`}
        />
      </StatRow>
      <Views
        label="Immunisation views"
        value={v}
        onChange={(x) => setView("immunisation", x)}
        tabs={[
          { value: "stock", label: "Vaccine stock", count: toRefill.length },
          {
            value: "cold",
            label: "Fridge",
            count: s.fridges.filter((f) => f.excursion && !f.excursion.acted).length,
          },
          { value: "clinic", label: "Clinic", count: today.length },
          { value: "clients", label: "Register" },
          { value: "defaulters", label: "Defaulters", count: defaulters.length },
        ]}
      />
      {v === "stock" ? (
        <Panel
          title="Vaccines at the EPI clinic"
          aside="The stock level is set in Set-up"
          actions={
            <Button
              size="s"
              tone="primary"
              disabledReason={toRefill.length ? undefined : "Every vaccine is above its minimum"}
              onClick={() => setRefill(true)}
            >
              Refill from the cold room
            </Button>
          }
        >
          <DataTable
            label="Vaccine stock"
            rows={s.vaccines}
            rowKey={(r) => r.id}
            columns={[
              { key: "v", head: "Vaccine", primary: true, cell: (r) => r.name },
              { key: "b", head: "Batch in use", cell: (r) => <Code>{r.batch}</Code> },
              { key: "at", head: "At EPI", align: "right", cell: (r) => `${r.atEpi} doses` },
              { key: "lvl", head: "Level", cell: (r) => `min ${r.min} · max ${r.max}` },
              { key: "used", head: "Used today", align: "right", cell: (r) => r.usedToday },
              {
                key: "cold",
                head: "Cold room",
                align: "right",
                cell: (r) => (r.coldRoom ? `${r.coldRoom} doses` : "None usable"),
              },
              {
                key: "st",
                head: "Status",
                cell: (r) => <Tag state={r.atEpi < r.min ? "doing" : "todo"}>{vaxState(r)}</Tag>,
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "cold" ? (
        <Panel title="Fridges" count={s.fridges.length}>
          <Lines label="Fridges">
            {s.fridges.map((f, i) => (
              <Line
                key={f.id}
                title={f.name}
                note={`${f.place} · last reading ${f.last} · the reading and its limits are not shown in sample data`}
                tags={
                  f.excursion ? (
                    <Tag state={f.excursion.acted ? "done" : "doing"}>
                      {f.excursion.acted
                        ? `Excursion of ${f.excursion.at}: ${f.excursion.acted}`
                        : `Excursion recorded ${f.excursion.at}: no action recorded`}
                    </Tag>
                  ) : (
                    <Tag>No excursion recorded</Tag>
                  )
                }
                action={
                  f.excursion && !f.excursion.acted ? (
                    <Button
                      size="s"
                      tone={i ? "secondary" : "primary"}
                      onClick={() => setActed(f.id)}
                    >
                      Record what was done
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "clinic" ? (
        <>
          <Panel title="Due today" count={today.length}>
            {today.length ? (
              <Lines label="Due today">
                {today.map((c, i) =>
                  clientRow(
                    c,
                    <Button size="s" tone={i ? "secondary" : "primary"} onClick={() => setVax(c)}>
                      Vaccinate
                    </Button>,
                  ),
                )}
              </Lines>
            ) : (
              <Quiet>Nobody is due today.</Quiet>
            )}
          </Panel>
          <Panel title="Open vials now" count={openVials.length}>
            {openVials.length ? (
              <Lines label="Open vials">
                {openVials.map((x) => (
                  <Line
                    key={x.id}
                    title={vName(x.vaccine)}
                    note={`opened ${x.opened} · ${x.used} of ${x.total} doses used · how long an open vial is kept is a signed rule, not shown`}
                    action={
                      <Button
                        size="s"
                        onClick={() => {
                          mut((d) => {
                            d.vials.find((y) => y.id === x.id)!.discarded = true;
                          });
                          say("Leftover doses recorded as wasted.");
                        }}
                      >
                        Discard {x.total - x.used} left
                      </Button>
                    }
                  />
                ))}
              </Lines>
            ) : (
              <Quiet>None open. A multi-dose vial opens when its first dose is recorded.</Quiet>
            )}
          </Panel>
        </>
      ) : null}
      {v === "clients" ? (
        <Panel
          title="Register"
          count={s.clients.length}
          actions={
            <Button size="s" tone="primary" onClick={() => setReg(true)}>
              Register a client
            </Button>
          }
        >
          <Lines label="Register">
            {s.clients.map((c) =>
              clientRow(
                c,
                <Tag state={c.due === "done" ? "done" : c.due === "today" ? "doing" : "todo"}>
                  {c.due === "done"
                    ? "Vaccinated today"
                    : c.due === "today"
                      ? "Due today"
                      : c.due === "week"
                        ? "Coming back this week"
                        : "Defaulter"}
                </Tag>,
              ),
            )}
          </Lines>
        </Panel>
      ) : null}
      {v === "defaulters" ? (
        <Panel title="Defaulters to trace" count={defaulters.length}>
          {defaulters.length ? (
            <Lines label="Defaulters">
              {defaulters.map((c) =>
                clientRow(
                  c,
                  <Button
                    size="s"
                    onClick={() => {
                      mut((d) => {
                        d.seq += 1;
                        d.sms.unshift({
                          id: `s${d.seq}`,
                          pt: "p3",
                          rule: `Immunisation visit · ${c.name}`,
                          status: "scheduled",
                        });
                      });
                      say(`A reminder for ${c.name} is in today's messages`);
                    }}
                  >
                    Add a reminder
                  </Button>,
                ),
              )}
            </Lines>
          ) : (
            <Quiet>No defaulters.</Quiet>
          )}
        </Panel>
      ) : null}

      <FormDialog
        open={refill}
        onClose={() => setRefill(false)}
        title="Refill from the cold room"
        description="Brings each vaccine under its minimum up to its stock level, from the cold room's ledger."
        submit="Move to the EPI clinic"
        onSubmit={() => {
          mut((d) => {
            for (const x of d.vaccines)
              if (x.atEpi < x.min) {
                const n = Math.min(x.max - x.atEpi, x.coldRoom);
                x.atEpi += n;
                x.coldRoom -= n;
              }
          });
          say("Vaccines moved from the cold room to the EPI clinic.");
          setRefill(false);
        }}
      >
        <Lines label="Vaccines to refill">
          {toRefill.map((x) => (
            <Line
              key={x.id}
              title={x.name}
              note={`At EPI ${x.atEpi} doses · min ${x.min} · max ${x.max} · cold room ${x.coldRoom} doses`}
              meta={`Refill ${Math.min(x.max - x.atEpi, x.coldRoom)}`}
            />
          ))}
        </Lines>
      </FormDialog>
      {vax ? <VaccinateDialog key={vax.id} c={vax} onClose={() => setVax(null)} /> : null}
      {reg ? <RegisterDialog onClose={() => setReg(false)} /> : null}
      {acted ? <ExcursionDialog id={acted} onClose={() => setActed(null)} /> : null}
    </>
  );
}

function VaccinateDialog({ c, onClose }: { c: Client; onClose: () => void }) {
  const { s, mut, say } = usePharm();
  const x = s.vaccines.find((y) => y.id === c.vaccine)!;
  const [ok, setOk] = useState(false);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Vaccinate ${c.name}`}
      description="A dose takes one dose off the clinic's stock. Which vaccine is due comes from the signed schedule; here it is a sample."
      submit="Record the dose"
      missing={
        x.atEpi < 1
          ? "None usable at the clinic. Refill from the cold room first."
          : ok
            ? undefined
            : "Check the client's identity first"
      }
      onSubmit={() => {
        mut((d) => {
          const y = d.vaccines.find((z) => z.id === c.vaccine)!;
          y.atEpi -= 1;
          y.usedToday += 1;
          const vial = d.vials.find((z) => z.vaccine === c.vaccine && !z.discarded);
          if (vial && vial.used < vial.total) vial.used += 1;
          d.clients.find((z) => z.id === c.id)!.due = "done";
        });
        say(`Dose recorded for ${c.name}`);
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">
          {c.name} <Code>{c.no}</Code>
        </span>
        <span className="text-cap text-tk-ink-2">
          {c.kind} · {c.note}
        </span>
      </Inset>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui font-medium">{x.name}</span>
        <Label>Batch {x.batch}</Label>
        <span className="text-cap text-tk-ink-3">{x.atEpi} doses at the clinic</span>
      </div>
      <Checkbox
        label="Identity checked: the name and the register number match the card"
        checked={ok}
        onChange={(e) => setOk(e.target.checked)}
      />
    </FormDialog>
  );
}

function RegisterDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say } = usePharm();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Client["kind"] | null>(null);
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Register a client"
      submit="Register"
      missing={name.trim().length < 3 ? "Type the client's name" : !kind ? "Choose who" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.clients.push({
            id: `k${d.seq}`,
            name: name.trim(),
            no: `EPI-0${d.seq}`,
            kind: kind!,
            due: "today",
            vaccine: s.vaccines[0]!.id,
            note: "First visit",
          });
        });
        say(`${name.trim()} registered`);
        onClose();
      }}
    >
      <TextField
        label="Name"
        hint="Use a sample name here, never a real person's."
        value={name}
        onChange={setName}
        placeholder="Client Five-5"
      />
      <Sub>Who</Sub>
      <RadioGroup
        label="Who"
        value={kind}
        onChange={setKind}
        options={[
          { value: "Child", label: "Child (routine schedule)" },
          { value: "Woman", label: "Woman" },
          { value: "Girl", label: "Girl" },
        ]}
      />
    </FormDialog>
  );
}

function ExcursionDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say } = usePharm();
  const f = s.fridges.find((x) => x.id === id)!;
  const [what, setWhat] = useState<string | null>(null);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Excursion: ${f.name}`}
      description={`Recorded ${f.excursion?.at ?? "Not recorded"}. What counts as an excursion is a signed rule.`}
      submit="Record the action"
      missing={what ? undefined : "Choose what was done"}
      onSubmit={() => {
        mut((d) => {
          d.fridges.find((x) => x.id === id)!.excursion!.acted = what!;
        });
        say("Cold-chain action recorded.");
        onClose();
      }}
    >
      <RadioGroup
        label="What was done"
        value={what}
        onChange={setWhat}
        options={[
          { value: "Stock checked and kept", label: "Stock checked and kept" },
          {
            value: "Stock moved to another fridge",
            label: "Stock moved to another fridge",
          },
          {
            value: "Stock discarded, booked as wastage",
            label: "Stock discarded, booked as wastage",
            note: "The loss shows in Records, Losses.",
          },
        ]}
      />
    </FormDialog>
  );
}

/* ─── Reminders ─────────────────────────────────────────────────────────────────────────────────────── */

const SMS_WORD = { scheduled: "Scheduled", sent: "Sent", held: "Held", opted_out: "Opted out" };

export function RemindersPage() {
  const { s, mut, say, view, setView } = usePharm();
  const v = view("reminders", "today") as "today" | "rules";
  const [edit, setEdit] = useState<SmsRule | null>(null);
  const [words, setWords] = useState("");
  const scheduled = s.sms.filter((m) => m.status === "scheduled");
  const send = (ids: string[]) =>
    mut((d) => {
      for (const m of d.sms) if (ids.includes(m.id)) m.status = "sent";
    });
  return (
    <>
      <Views
        label="Reminders views"
        value={v}
        onChange={(x) => setView("reminders", x)}
        tabs={[
          { value: "today", label: "Today's messages", count: scheduled.length },
          { value: "rules", label: "Rules" },
        ]}
      />
      {v === "today" ? (
        <Panel
          title="Today's messages"
          count={s.sms.length}
          aside="Nothing is sent from this preview"
          actions={
            <Button
              size="s"
              tone="primary"
              disabledReason={scheduled.length ? undefined : "No messages are scheduled"}
              onClick={() => {
                send(scheduled.map((m) => m.id));
                say(`${scheduled.length} messages marked as sent`);
              }}
            >
              Send all scheduled
            </Button>
          }
        >
          <Lines label="Today's messages">
            {s.sms.map((m) => (
              <Line
                key={m.id}
                title={m.rule}
                note={`${ptLine(m.pt)}${m.note ? ` · ${m.note}` : ""}`}
                tags={
                  <Tag
                    state={
                      m.status === "sent" ? "done" : m.status === "scheduled" ? "doing" : "todo"
                    }
                  >
                    {SMS_WORD[m.status]}
                  </Tag>
                }
                action={
                  m.status === "scheduled" ? (
                    <Button
                      size="s"
                      onClick={() => {
                        send([m.id]);
                        say(`Message to ${PTS[m.pt]!.name} marked as sent`);
                      }}
                    >
                      Send now
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : (
        <Panel title="Rules" count={s.smsRules.length} pad>
          {s.smsRules.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1 basis-64">
                <SwitchRow
                  icon={<MessageSquareIcon {...ICON} className="size-4" />}
                  title={r.title}
                  note={r.when}
                  checked={r.on}
                  onChange={(on) =>
                    mut((d) => {
                      d.smsRules.find((x) => x.id === r.id)!.on = on;
                    })
                  }
                />
              </div>
              <Button
                size="s"
                onClick={() => {
                  setWords(r.words);
                  setEdit(r);
                }}
              >
                Wording
              </Button>
            </div>
          ))}
          <p className="text-cap text-tk-ink-3 m-0">
            When each message goes is a signed rule. An opted-out number is never sent to.
          </p>
        </Panel>
      )}
      <FormDialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={`Wording: ${edit?.title ?? ""}`}
        description="Saved as a draft. Patient wording is signed before it is sent."
        submit="Save the draft"
        missing={words.trim().length < 10 ? "Write the message first" : undefined}
        onSubmit={() => {
          mut((d) => {
            d.smsRules.find((x) => x.id === edit!.id)!.words = words.trim();
          });
          say("Wording saved as a draft.");
          setEdit(null);
        }}
      >
        <TextField label="Message" value={words} onChange={setWords} rows={4} />
      </FormDialog>
    </>
  );
}
