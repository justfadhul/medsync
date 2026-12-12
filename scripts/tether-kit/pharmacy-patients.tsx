/**
 * Patients (real workspace: /pharmacy/patients/*): Immunisation and Reminders. Inpatients and Outpatients live in
 * `pharmacy-wardpts.tsx`. The real pages carry signed clinical rules (cold-chain limits, the vaccine schedule);
 * none of them is shown or applied here. Counts are in units and vaccines are "BCG vaccine".
 */
import type { Client, SmsRule, Vaccine } from "./pharmacy-data";
import { useState } from "react";
import { MessageSquareIcon } from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  DataTable,
  ICON,
  Label,
  RadioGroup,
  SwitchRow,
  Tag,
} from "@/components/tether-kit";
import {
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  Quiet,
  Stat,
  StatRow,
  Sub,
  TextField,
  Views,
  Who,
} from "./desk-frame";
import { PTS } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { ptLine } from "./pharmacy-parts";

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
                note={`${f.place} · last reading ${f.last} · the reading and its limits are not shown here`}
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
      description="A dose takes one dose off the clinic's stock. Which vaccine is due comes from the signed schedule; here it is an example."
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
        hint="Any name works in this demo."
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
