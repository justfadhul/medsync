/**
 * Send-outs and Downtime (live: /lab/send-outs and /lab/downtime). Send-outs keeps the live tabs: the board
 * (To refer, On a manifest, Out, Back), manifests (sealed and printed without names; a reprint says "Copy"),
 * results waiting for a match (reconciled by a person against a referral; never created, never picked), partners
 * and connections. Downtime keeps paper entry in three steps, downtime periods, numbered forms and drills.
 */
import type { Manifest, PaperForm, Partner, SendOut, SoStage, Unmatched } from "./lab-data";
import { useState } from "react";
import {
  ClipboardListIcon,
  PackageIcon,
  SendIcon,
  TimerIcon,
  TruckIcon,
  UndoIcon,
  WifiOffIcon,
} from "lucide-react";

import {
  Banner,
  Button,
  Checkbox,
  Code,
  cx,
  Input,
  NUM,
  RadioGroup,
  Stepper,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { FormDialog, Inset, PickField, TextField, Views } from "./desk-frame";
import { DialogCols, Figures, Group, PeekFacts, PeekHead, PeekTable, Related } from "./desk-parts";
import { log, NOW, PTS, SO_WORD, STAFF, test, useLab } from "./lab-data";
import { byLine, Recorded } from "./lab-parts";

type SoView = "board" | "manifests" | "match" | "partners" | "connections";
const STAGES: SoStage[] = ["to_refer", "on_manifest", "out", "back"];
const MF_WORD: Record<Manifest["state"], string> = {
  open: "Open",
  sealed: "Sealed",
  handed_over: "With the courier",
  received: "Received by the partner",
};
const MF_TAG: Record<Manifest["state"], "todo" | "doing" | "live" | "done"> = {
  open: "todo",
  sealed: "doing",
  handed_over: "live",
  received: "done",
};
const partnerName = (ps: Partner[], id: string) => ps.find((p) => p.id === id)?.name ?? id;

/* ─── Send-outs ───────────────────────────────────────────────────────────────────────────────────── */

export function SendoutsPage() {
  const { s, mut, say, me, setAsk, view, setView } = useLab();
  const [v, open] = view("sendouts", "board").split("|") as [SoView, string?];
  const set = (x: SoView, id?: string) => setView("sendouts", id ? `${x}|${id}` : x);
  const [stage, setStage] = useState<SoStage | "overdue" | "">("");
  const rows = s.sendouts.filter(
    (x) => !stage || (stage === "overdue" ? x.overdue : x.stage === stage),
  );
  const flip = (k: typeof stage) => setStage(stage === k ? "" : k);
  const waiting = s.unmatched.filter((u) => !u.resolved);
  const print = (m: Manifest) => {
    mut((d) => {
      const x = d.manifests.find((y) => y.id === m.id)!;
      x.prints += 1;
      d.prints.unshift({ at: `today ${NOW.time}`, what: `Manifest ${m.id} · Copy`, by: me });
      log(d, me, "Send-outs", "Printed a manifest copy", `${m.id} · printed "Copy"`);
    });
    say(`${m.id} printed. It says "Copy".`);
  };
  const advance = (m: Manifest) => {
    mut((d) => {
      const x = d.manifests.find((y) => y.id === m.id)!;
      if (x.state === "sealed") {
        x.state = "handed_over";
        for (const id of x.items) {
          const so = d.sendouts.find((y) => y.id === id);
          if (so) {
            so.stage = "out";
            so.sent = NOW.day;
            so.events.push({
              at: `today ${NOW.time}`,
              what: `Handed to the courier on ${m.id}`,
              by: me,
            });
          }
        }
      } else x.state = "received";
      log(
        d,
        me,
        "Send-outs",
        x.state === "handed_over"
          ? "Handed a manifest to the courier"
          : "Marked a manifest received",
        m.id,
      );
    });
    say(m.state === "sealed" ? `${m.id} is with the courier.` : `${m.id} received by the partner.`);
  };
  return (
    <>
      <Views
        label="Send-out views"
        value={v}
        onChange={(x) => set(x)}
        tabs={[
          {
            value: "board",
            label: "Board",
            count: s.sendouts.filter((x) => x.stage !== "back" || !x.result).length,
          },
          {
            value: "manifests",
            label: "Manifests",
            count: s.manifests.filter((m) => m.state === "open").length,
          },
          { value: "match", label: "Waiting for a match", count: waiting.length },
          { value: "partners", label: "Partners" },
          { value: "connections", label: "Connections" },
        ]}
      />
      {v === "board" ? (
        <>
          <Figures
            cols={4}
            items={[
              {
                label: "To refer",
                value: s.sendouts.filter((x) => x.stage === "to_refer").length,
                note: "Packed onto a manifest",
                icon: SendIcon,
                open: () => flip("to_refer"),
                on: stage === "to_refer",
              },
              {
                label: "On a manifest",
                value: s.sendouts.filter((x) => x.stage === "on_manifest").length,
                note: "Waiting for the courier",
                icon: PackageIcon,
                open: () => flip("on_manifest"),
                on: stage === "on_manifest",
              },
              {
                label: "Overdue",
                value: s.sendouts.filter((x) => x.overdue).length,
                note: "Past the partner's stated time",
                icon: TimerIcon,
                open: () => flip("overdue"),
                on: stage === "overdue",
              },
              {
                label: "Back to enter",
                value: s.sendouts.filter((x) => x.stage === "back" && !x.result).length,
                note: "Paper results in",
                icon: UndoIcon,
                open: () => flip("back"),
                on: stage === "back",
              },
            ]}
          />
          <PeekTable<SendOut>
            label="Send-out board"
            cols={[
              {
                key: "p",
                head: "Patient",
                cell: (x) => (
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-ui text-tk-ink font-semibold">{PTS[x.pt]!.name}</span>
                    <span className="text-cap text-tk-ink-3">
                      <Code>{x.id}</Code> · {test(x.test).name}
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {x.overdue ? <Tag state="doing">Overdue</Tag> : null}
                      {x.stage === "back" && !x.result ? <Tag state="doing">To enter</Tag> : null}
                    </span>
                  </span>
                ),
              },
              {
                key: "to",
                head: "Partner",
                wide: true,
                cell: (x) => partnerName(s.partners, x.partner),
              },
              { key: "due", head: "Due back", cell: (x) => x.due },
            ]}
            groups={STAGES.map((g) => ({
              title: SO_WORD[g],
              rows: rows.filter((x) => x.stage === g),
            }))}
            rowKey={(x) => x.id}
            open={v === "board" ? (open ?? null) : null}
            onOpen={(k) => set("board", k ?? undefined)}
            empty="Nothing in this view."
            peek={(x) => (
              <>
                <PeekFacts
                  items={[
                    ["Specimen", <Code key="c">{x.spec}</Code>],
                    ["Partner", partnerName(s.partners, x.partner)],
                    ["Form number", x.formNo ?? "Not written yet"],
                    ["Manifest", x.manifest ?? "None yet"],
                    ["Sent", x.sent ?? "Not yet"],
                    ["Due back", `${x.due} (the partner's stated time, sample)`],
                  ]}
                />
                {x.result ? (
                  <Inset>
                    <span className="font-medium">
                      Result entered: <span className={NUM}>{x.result.value}</span> {x.result.unit}
                    </span>
                    <span className="text-cap text-tk-ink-2">
                      As printed by the partner: range {x.result.range}. Entered by {x.result.by},
                      checked by {x.result.checkedBy}.
                    </span>
                  </Inset>
                ) : null}
                <div className="flex flex-col gap-1.5">
                  <PeekHead>What happened</PeekHead>
                  <Timeline
                    label={`${x.id} events`}
                    events={x.events.map((e, i) => ({
                      key: `${i}`,
                      at: e.at.replace("today ", ""),
                      title: e.what,
                      by: e.by,
                    }))}
                  />
                </div>
                <span className="flex flex-wrap gap-1.5">
                  {x.stage === "to_refer" ? (
                    <Button
                      size="s"
                      tone="primary"
                      onClick={() => setAsk({ kind: "send", id: x.id })}
                    >
                      Pack for sending
                    </Button>
                  ) : null}
                  {x.stage === "on_manifest" ? (
                    <Button size="s" onClick={() => set("manifests", x.manifest)}>
                      Open manifest {x.manifest}
                    </Button>
                  ) : null}
                  {(x.stage === "out" || x.stage === "back") && !x.result ? (
                    <Button
                      size="s"
                      tone="primary"
                      onClick={() => setAsk({ kind: "back", id: x.id })}
                    >
                      Enter the paper result
                    </Button>
                  ) : null}
                  {x.overdue ? (
                    <Button
                      size="s"
                      onClick={() => {
                        mut((d) => {
                          const y = d.sendouts.find((z) => z.id === x.id)!;
                          y.events.push({
                            at: `today ${NOW.time}`,
                            what: "Chased the partner by phone",
                            by: me,
                          });
                          log(
                            d,
                            me,
                            "Send-outs",
                            "Chased an overdue send-out",
                            `${x.id} · ${partnerName(s.partners, x.partner)}`,
                          );
                        });
                        say("Chase recorded.");
                      }}
                    >
                      Record a chase
                    </Button>
                  ) : null}
                </span>
              </>
            )}
          />
        </>
      ) : v === "manifests" ? (
        <PeekTable<Manifest>
          label="Manifests"
          cols={[
            {
              key: "m",
              head: "Manifest",
              cell: (m) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-ui text-tk-ink font-semibold">
                    <Code>{m.id}</Code> · {partnerName(s.partners, m.partner)}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    <Tag state={MF_TAG[m.state]}>{MF_WORD[m.state]}</Tag>
                  </span>
                </span>
              ),
            },
            {
              key: "n",
              head: "Specimens",
              right: true,
              cell: (m) => <span className={NUM}>{m.items.length}</span>,
            },
            {
              key: "pr",
              head: "Printed",
              wide: true,
              right: true,
              cell: (m) => <span className={NUM}>{m.prints}</span>,
            },
          ]}
          groups={[{ title: "", rows: s.manifests }]}
          rowKey={(m) => m.id}
          open={open ?? null}
          onOpen={(k) => set("manifests", k ?? undefined)}
          empty="No manifest yet."
          peek={(m) => (
            <>
              <span className="text-cap text-tk-ink-3">
                A manifest carries specimen numbers, tests and form numbers. It never carries a
                name.
              </span>
              <Related
                rows={m.items.map((id) => {
                  const so = s.sendouts.find((y) => y.id === id);
                  return {
                    key: id,
                    title: (
                      <span>
                        <Code>{so?.spec ?? id}</Code> · {so ? test(so.test).name : "Send-out"}
                      </span>
                    ),
                    note: so?.formNo ? `Form ${so.formNo}` : undefined,
                  };
                })}
                empty="Nothing on it yet."
              />
              {m.courier ? (
                <span className="text-cap text-tk-ink-2">Courier: {m.courier}</span>
              ) : null}
              <span className="flex flex-wrap gap-1.5">
                {m.state === "open" ? (
                  <Button
                    size="s"
                    tone="primary"
                    disabledReason={m.items.length ? undefined : "Nothing on the manifest"}
                    onClick={() => setAsk({ kind: "seal", id: m.id })}
                  >
                    Seal and print
                  </Button>
                ) : null}
                {m.state === "sealed" || m.state === "handed_over" ? (
                  <Button size="s" tone="primary" onClick={() => advance(m)}>
                    {m.state === "sealed" ? "Handed to the courier" : "Received by the partner"}
                  </Button>
                ) : null}
                {m.prints ? (
                  <Button size="s" onClick={() => print(m)}>
                    Print a copy
                  </Button>
                ) : null}
              </span>
            </>
          )}
        />
      ) : v === "match" ? (
        <PeekTable<Unmatched>
          label="Results waiting for a match"
          cols={[
            {
              key: "r",
              head: "Report",
              cell: (u) => (
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-ui text-tk-ink font-semibold">
                    {test(u.test).name} · ref <Code>{u.ref}</Code>
                  </span>
                  <span className="text-cap text-tk-ink-3">
                    Name on the report: {u.nameOnReport}
                  </span>
                </span>
              ),
            },
            { key: "p", head: "From", wide: true, cell: (u) => partnerName(s.partners, u.partner) },
            { key: "a", head: "Arrived", cell: (u) => u.resolved ?? u.arrived },
          ]}
          groups={[
            { title: "Waiting", rows: waiting },
            { title: "Resolved", rows: s.unmatched.filter((u) => u.resolved) },
          ]}
          rowKey={(u) => u.id}
          open={open ?? null}
          onOpen={(k) => set("match", k ?? undefined)}
          empty="Nothing waiting for a match."
          peek={(u) => (
            <>
              <span className="text-cap text-tk-ink-2">
                A result is matched by a person to a referral already on the board. The desk never
                creates a patient or a referral for it, and never picks one.
              </span>
              {u.resolved ? (
                <span className="text-ui text-tk-ink">{u.resolved}</span>
              ) : (
                <span>
                  <Button
                    size="s"
                    tone="primary"
                    onClick={() => setAsk({ kind: "match", id: u.id })}
                  >
                    Reconcile
                  </Button>
                </span>
              )}
            </>
          )}
        />
      ) : v === "partners" ? (
        <PeekTable<Partner>
          label="Partners"
          cols={[
            {
              key: "n",
              head: "Partner",
              cell: (p) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-ui text-tk-ink font-semibold">{p.name}</span>
                  <span className="flex flex-wrap gap-1">
                    {p.signed ? (
                      <Tag state="done">Signed</Tag>
                    ) : (
                      <Tag>Waiting for a second signature</Tag>
                    )}
                  </span>
                </span>
              ),
            },
            {
              key: "t",
              head: "Tests",
              wide: true,
              cell: (p) => p.tests.map((t) => test(t).name).join(", "),
            },
          ]}
          groups={[{ title: "", rows: s.partners }]}
          rowKey={(p) => p.id}
          open={open ?? null}
          onOpen={(k) => set("partners", k ?? undefined)}
          empty="No partner yet."
          peek={(p) => (
            <PeekFacts
              items={[
                ["Contact", p.contact],
                ["Tests", p.tests.map((t) => test(t).name).join(", ")],
                [
                  "Send-outs now",
                  `${s.sendouts.filter((x) => x.partner === p.id && x.stage !== "back").length}`,
                ],
                ["Can be used", p.signed ? "Yes" : "Not until signed in Set-up"],
              ]}
            />
          )}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <span className="text-cap text-tk-ink-3">
            Connections are read here; pairing is done in Set-up by the lead and the maker.
          </span>
          <Related
            rows={s.connections.map((c) => ({
              key: c.id,
              title: (
                <span className="flex flex-wrap items-center gap-2">
                  {c.name}
                  <Tag
                    state={
                      c.state === "connected" ? "live" : c.state === "waiting" ? "doing" : "todo"
                    }
                  >
                    {c.state === "connected"
                      ? "Connected"
                      : c.state === "waiting"
                        ? "Waiting"
                        : "Not paired"}
                  </Tag>
                </span>
              ),
              note: `${c.kind} · ${c.last}`,
            }))}
            empty="No connection."
          />
        </div>
      )}
    </>
  );
}

function SendDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const t = test(so.test);
  const [partner, setPartner] = useState(so.partner);
  const [form, setForm] = useState(so.formNo ?? "");
  const [triple, setTriple] = useState(false);
  const [attached, setAttached] = useState(false);
  const [cold, setCold] = useState(false);
  const p = s.partners.find((x) => x.id === partner)!;
  const openMf = s.manifests.find((m) => m.partner === partner && m.state === "open");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Pack for sending · ${t.name}`}
      description="Checked, packed and put on the partner's open manifest."
      submit={openMf ? `Add to ${openMf.id}` : "Start a manifest"}
      missing={
        !p.signed
          ? "This partner is not signed yet"
          : form.trim().length < 4
            ? "Write the partner's form number"
            : !triple || !attached || !cold
              ? "Tick every packing check"
              : undefined
      }
      onSubmit={() => {
        let mf = openMf?.id;
        mut((d) => {
          if (!mf) {
            d.seq += 1;
            mf = `MF-${33 + (d.seq % 10)}`;
            d.manifests.unshift({ id: mf, partner, items: [], state: "open", prints: 0 });
          }
          d.manifests.find((m) => m.id === mf)!.items.push(id);
          const x = d.sendouts.find((y) => y.id === id)!;
          Object.assign(x, {
            partner,
            formNo: form.trim(),
            manifest: mf,
            stage: "on_manifest" as const,
          });
          x.events.push({
            at: `today ${NOW.time}`,
            what: `Packed and added to manifest ${mf}`,
            by: me,
          });
          log(d, me, "Send-outs", "Packed a send-out", `${id} · ${t.name} · ${mf}`);
        });
        say(`Packed and on ${mf}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${so.spec} · ${t.name}`}
            lines={[
              `To ${p.name}`,
              `Form ${form.trim() || "…"}`,
              openMf ? `On manifest ${openMf.id}` : "On a new manifest",
              "The manifest shows the specimen number, never the name",
              byLine(me),
            ]}
          />
        }
      >
        <RadioGroup
          label="Partner"
          value={partner}
          onChange={setPartner}
          options={s.partners.map((x) => ({
            value: x.id,
            label: x.name,
            note: x.contact,
            disabledReason: !x.tests.includes(so.test)
              ? "Does not do this test"
              : !x.signed
                ? "Not signed yet"
                : undefined,
          }))}
        />
        <TextField
          label="Partner's form number"
          value={form}
          onChange={setForm}
          placeholder="As written on their request form"
        />
        <Group label="Packing">
          <Checkbox
            label="Packed in three layers, as the courier needs"
            checked={triple}
            onChange={(e) => setTriple(e.target.checked)}
          />
          <Checkbox
            label="The partner's request form goes with it"
            checked={attached}
            onChange={(e) => setAttached(e.target.checked)}
          />
          <Checkbox
            label="Kept as the partner's sheet says for this test"
            note="Temperature and time are on their sheet, not here"
            checked={cold}
            onChange={(e) => setCold(e.target.checked)}
          />
        </Group>
      </DialogCols>
    </FormDialog>
  );
}

function SealDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const m = s.manifests.find((x) => x.id === id)!;
  const [count, setCount] = useState(false);
  const [courier, setCourier] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Seal and print · ${m.id}`}
      description="Sealed manifests cannot take more specimens. The first print is the original."
      submit="Seal and print"
      missing={
        !count
          ? "Count the box against the list"
          : courier.trim().length < 3
            ? "Name the courier"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.manifests.find((y) => y.id === id)!;
          Object.assign(x, {
            state: "sealed" as const,
            prints: 1,
            courier: `${courier.trim()}, ${NOW.day}`,
          });
          d.prints.unshift({ at: `today ${NOW.time}`, what: `Manifest ${id}`, by: me });
          log(
            d,
            me,
            "Send-outs",
            "Sealed and printed a manifest",
            `${id} · ${x.items.length} specimens`,
          );
        });
        say(`${m.id} sealed and printed.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The printed manifest"
        aside={
          <Recorded
            title="The printed manifest"
            head={`${m.id} · ${partnerName(s.partners, m.partner)}`}
            lines={[
              ...m.items.map((i) => {
                const so = s.sendouts.find((y) => y.id === i);
                return so ? `${so.spec} · ${test(so.test).name} · form ${so.formNo ?? "…"}` : i;
              }),
              "No names on it",
              byLine(me),
            ]}
          />
        }
      >
        <Checkbox
          label={`The box holds ${m.items.length} specimen${m.items.length === 1 ? "" : "s"}, as listed`}
          checked={count}
          onChange={(e) => setCount(e.target.checked)}
        />
        <TextField
          label="Courier"
          value={courier}
          onChange={setCourier}
          placeholder="For example: Hub rider"
        />
      </DialogCols>
    </FormDialog>
  );
}

function BackDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const so = s.sendouts.find((x) => x.id === id)!;
  const pt = PTS[so.pt]!;
  const [ident, setIdent] = useState(false);
  const [value, setValue] = useState("");
  const [unit, setUnit] = useState("");
  const [range, setRange] = useState("");
  const [scan, setScan] = useState(false);
  const [second, setSecond] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Paper result back · ${test(so.test).name}`}
      description="Typed from the partner's printed report and checked by a second person."
      submit="Enter the result"
      missing={
        !ident
          ? "Check the name and number on the report"
          : !value.trim()
            ? "Type the value"
            : !unit.trim()
              ? "Type the unit as printed"
              : !scan
                ? "Attach the scan of the report"
                : !second
                  ? "Choose the second checker"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          x.stage = "back";
          x.overdue = false;
          x.result = {
            value: value.trim(),
            unit: unit.trim(),
            range: range.trim() || "not printed",
            checkedBy: second,
            by: me,
          };
          x.events.push({
            at: `today ${NOW.time}`,
            what: `Paper result entered, checked by ${second}`,
            by: me,
          });
          log(
            d,
            me,
            "Send-outs",
            "Entered a paper result",
            `${id} · ${test(x.test).name} · checked by ${second}`,
          );
        });
        say("Entered and checked. It goes to the requester like any result.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${test(so.test).name} · ${value.trim() || "…"} ${unit.trim()}`}
            lines={[
              `${pt.name} · ${pt.no}`,
              `As printed by ${partnerName(s.partners, so.partner)}${range.trim() ? `, range ${range.trim()}` : ""}`,
              "The partner's unit and range are kept as printed; nothing is converted",
              `Checked by ${second || "…"}`,
              byLine(me),
            ]}
          />
        }
      >
        <Checkbox
          label={`The report names ${pt.name}, ${pt.no}`}
          note="Different name or number: set it aside for a match instead"
          checked={ident}
          onChange={(e) => setIdent(e.target.checked)}
        />
        <div className="grid gap-3 @md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">Value, as printed</span>
            <Input
              aria-label="Value, as printed"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={cx("w-40", NUM)}
            />
          </div>
          <TextField label="Unit, as printed" value={unit} onChange={setUnit} />
        </div>
        <TextField
          label="Range, as printed"
          optional
          value={range}
          onChange={setRange}
          hint="Typed from the report; the desk does not check it"
        />
        <Checkbox
          label="Scan of the report attached"
          checked={scan}
          onChange={(e) => setScan(e.target.checked)}
        />
        <PickField
          label="Second checker"
          value={second}
          onChange={setSecond}
          placeholder="Someone other than you"
          options={STAFF.filter((p) => p.name !== me).map((p) => ({
            value: p.name,
            label: p.name,
          }))}
        />
      </DialogCols>
    </FormDialog>
  );
}

function MatchDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const u = s.unmatched.find((x) => x.id === id)!;
  const candidates = s.sendouts.filter(
    (x) => x.partner === u.partner && x.test === u.test && !x.result,
  );
  const [pick, setPick] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState("");
  const aside = pick === "aside";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Reconcile · ${test(u.test).name}`}
      description="You match it to a referral on the board, or set it aside. Nothing is created and nothing is picked for you."
      submit={aside ? "Set aside" : "Match"}
      missing={
        !pick
          ? "Choose a referral, or set it aside"
          : aside
            ? note.trim().length < 4
              ? "Say why it is set aside"
              : undefined
            : !sure
              ? "Confirm the identity on the report"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.unmatched.find((y) => y.id === id)!;
          if (aside) x.resolved = `Set aside by ${me}: ${note.trim()}`;
          else {
            const so = d.sendouts.find((y) => y.id === pick)!;
            x.resolved = `Matched to ${so.id} by ${me}`;
            so.stage = "back";
            so.events.push({
              at: `today ${NOW.time}`,
              what: `Report ${u.ref} matched, waiting for entry`,
              by: me,
            });
          }
          log(
            d,
            me,
            "Send-outs",
            aside ? "Set aside an unmatched result" : "Matched a result",
            `${u.ref} · ${aside ? note.trim() : pick}`,
          );
        });
        say(
          aside
            ? "Set aside. The partner is asked to correct it."
            : "Matched. Enter it from the board.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Report ${u.ref} · ${u.nameOnReport}`}
            lines={[
              aside
                ? `Set aside: ${note.trim() || "…"}`
                : pick
                  ? `Matched to ${pick}`
                  : "Not matched yet",
              byLine(me),
            ]}
          />
        }
      >
        <RadioGroup
          label="Referral"
          value={pick}
          onChange={setPick}
          options={[
            ...candidates.map((x) => ({
              value: x.id,
              label: `${PTS[x.pt]!.name} · ${PTS[x.pt]!.no}`,
              note: `${x.id} · form ${x.formNo ?? "none"} · sent ${x.sent ?? "not yet"}`,
            })),
            {
              value: "aside",
              label: "None of these: set it aside",
              note: "The partner is asked to correct the report",
            },
          ]}
        />
        {pick && !aside ? (
          <Checkbox
            label={`The report's name and form number fit ${PTS[s.sendouts.find((x) => x.id === pick)!.pt]!.name}`}
            checked={sure}
            onChange={(e) => setSure(e.target.checked)}
          />
        ) : null}
        {aside ? <TextField label="Why" value={note} onChange={setNote} rows={2} /> : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Downtime ────────────────────────────────────────────────────────────────────────────────────── */

type DtView = "enter" | "record" | "forms" | "drills";
const FORM_TAG: Record<PaperForm["state"], "todo" | "done" | "live"> = {
  reserved: "todo",
  entered: "done",
  voided: "live",
};
const FORM_WORD: Record<PaperForm["state"], string> = {
  reserved: "Reserved, not used",
  entered: "Entered",
  voided: "Voided",
};

export function DowntimePage() {
  const { s, mut, say, me, setAsk, view, setView } = useLab();
  const v = view("downtime", "enter") as DtView;
  const current = s.downtime.find((p) => p.to === null);
  return (
    <>
      {current ? (
        <Banner
          title="Downtime now"
          icon={<WifiOffIcon aria-hidden className="size-4" />}
          action={
            <Button
              size="s"
              onClick={() => {
                mut((d) => {
                  d.downtime.find((p) => p.id === current.id)!.to = `${NOW.day}, ${NOW.time}`;
                  log(d, me, "Downtime", "Ended a downtime period", current.id);
                });
                say("Back online. Enter every paper form before the shift ends.");
              }}
            >
              Back online
            </Button>
          }
        >
          Since {current.from}: {current.why}. Work on the numbered paper forms.
        </Banner>
      ) : null}
      <Views
        label="Downtime views"
        value={v}
        onChange={(x) => setView("downtime", x)}
        tabs={[
          {
            value: "enter",
            label: "Enter from paper",
            count: s.forms.filter((f) => f.state === "reserved").length,
          },
          { value: "record", label: "Periods" },
          { value: "forms", label: "Forms" },
          { value: "drills", label: "Drills" },
        ]}
      />
      {v === "enter" ? (
        <>
          <Figures
            items={[
              {
                label: "Forms to enter",
                value: s.forms.filter((f) => f.state === "reserved").length,
                note: "Reserved, not entered",
                icon: ClipboardListIcon,
                open: () => setAsk({ kind: "paper" }),
              },
              {
                label: "Entered",
                value: s.forms.filter((f) => f.state === "entered").length,
                note: "Each verified like any result",
                icon: TruckIcon,
                open: () => setView("downtime", "forms"),
              },
            ]}
          />
          <Related
            rows={s.forms
              .filter((f) => f.state !== "voided")
              .map((f) => ({
                key: f.no,
                title: (
                  <span className="flex flex-wrap items-center gap-2">
                    <Code>{f.no}</Code>
                    <Tag state={FORM_TAG[f.state]}>{FORM_WORD[f.state]}</Tag>
                  </span>
                ),
                note: f.spec ? `Specimen ${f.spec}` : "Blank, reserved for the next downtime",
              }))}
            empty="No form."
          />
        </>
      ) : v === "record" ? (
        <Related
          rows={s.downtime.map((p) => ({
            key: p.id,
            title: (
              <span className="flex flex-wrap items-center gap-2">
                <Code>{p.id}</Code> {p.why}
                {p.to === null ? <Tag state="doing">Now</Tag> : null}
              </span>
            ),
            note: `${p.from} to ${p.to ?? "now"} · recorded by ${p.by}`,
          }))}
          empty="No downtime recorded."
        />
      ) : v === "forms" ? (
        <>
          <span>
            <Button size="s" onClick={() => setAsk({ kind: "forms" })}>
              Reserve and print forms
            </Button>
          </span>
          <Related
            rows={s.forms.map((f) => ({
              key: f.no,
              title: (
                <span className="flex flex-wrap items-center gap-2">
                  <Code>{f.no}</Code>
                  <Tag state={FORM_TAG[f.state]}>{FORM_WORD[f.state]}</Tag>
                </span>
              ),
              note: f.spec ? `Specimen ${f.spec}` : undefined,
            }))}
            empty="No forms reserved."
          />
        </>
      ) : (
        <>
          <span>
            <Button size="s" onClick={() => setAsk({ kind: "drill" })}>
              Record a drill
            </Button>
          </span>
          <Related
            rows={s.drills.map((d) => ({ key: d.id, title: `${d.at} · ${d.by}`, note: d.note }))}
            empty="No drill yet."
          />
        </>
      )}
    </>
  );
}

function PaperDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [form, setForm] = useState("");
  const [spec, setSpec] = useState("");
  const [value, setValue] = useState("");
  const [same, setSame] = useState(false);
  const sp = s.specs.find((x) => x.id === spec);
  const t = sp ? test(sp.test) : undefined;
  const okValue =
    !!t && new RegExp(t.dp ? `^\\d+(\\.\\d{1,${t.dp}})?$` : "^\\d+$").test(value.trim());
  const step = !form ? 0 : !sp || !okValue ? 1 : 2;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Enter a result from paper"
      description="In three steps: the form, the result, then a check that it matches the paper."
      submit="Enter it"
      missing={
        !form
          ? "Choose the form number"
          : !sp
            ? "Choose the specimen"
            : !okValue
              ? `Type the value with up to ${t!.dp} decimals`
              : !same
                ? "Check it against the paper"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === spec)!;
          Object.assign(x, {
            value: value.trim(),
            stage: "verify" as const,
            enteredBy: me,
            entered: NOW.time,
            downtimeForm: form,
          });
          d.forms.find((f) => f.no === form)!.state = "entered";
          d.forms.find((f) => f.no === form)!.spec = spec;
          log(d, me, "Downtime", "Entered a result from paper", `${form} · ${spec} · ${t!.name}`);
        });
        say("Entered. It waits for verification, marked as from paper.");
        onClose();
      }}
    >
      <Stepper
        label="Paper entry"
        steps={[
          { id: "f", label: "Form", state: step === 0 ? "current" : "done" },
          { id: "r", label: "Result", state: step === 1 ? "current" : step > 1 ? "done" : "todo" },
          { id: "c", label: "Check", state: step === 2 ? "current" : "todo" },
        ]}
      />
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={sp ? `${t!.name} · ${value.trim() || "…"} ${t!.unit}` : "Paper result"}
            lines={[
              sp && `${PTS[sp.pt]!.name} · ${sp.id}`,
              `From form ${form || "…"}`,
              "Goes to To verify, marked “from paper”",
              byLine(me),
            ]}
          />
        }
      >
        <PickField
          label="Form number"
          value={form}
          onChange={setForm}
          placeholder="Printed on the form"
          options={s.forms
            .filter((f) => f.state === "reserved")
            .map((f) => ({ value: f.no, label: f.no }))}
        />
        {form ? (
          <>
            <PickField
              label="Specimen"
              value={spec}
              onChange={setSpec}
              placeholder="As written on the form"
              options={s.specs
                .filter((x) => x.stage === "analyser" || x.stage === "received")
                .map((x) => ({
                  value: x.id,
                  label: `${x.id} · ${PTS[x.pt]!.name} · ${test(x.test).name}`,
                }))}
            />
            {t ? (
              <div className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">Value</span>
                <Input
                  aria-label="Value"
                  inputMode="decimal"
                  unit={t.unit}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className={cx("w-44", NUM)}
                />
                <span className="text-cap text-tk-ink-3">
                  Unit and decimals from the catalogue proposal (sample).
                </span>
              </div>
            ) : null}
          </>
        ) : null}
        {step === 2 ? (
          <Checkbox
            label="Read back against the paper: patient, specimen, test and value match"
            checked={same}
            onChange={(e) => setSame(e.target.checked)}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

function PeriodDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [why, setWhy] = useState("");
  const [from, setFrom] = useState(NOW.time);
  const [still, setStill] = useState(true);
  const [to, setTo] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a downtime"
      description="When the system or the network was down, and why."
      submit="Record it"
      missing={
        why.trim().length < 4
          ? "Say why"
          : !/^\d\d:\d\d$/.test(from)
            ? "Type the start as hh:mm"
            : !still && !/^\d\d:\d\d$/.test(to)
              ? "Type the end as hh:mm"
              : s.downtime.some((p) => p.to === null)
                ? "A downtime is already open"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.downtime.unshift({
            id: `DT-${String(d.seq).padStart(2, "0")}`,
            from: `${NOW.day}, ${from}`,
            to: still ? null : `${NOW.day}, ${to}`,
            why: why.trim(),
            by: me,
          });
          log(
            d,
            me,
            "Downtime",
            "Recorded a downtime",
            `${from}${still ? " to now" : ` to ${to}`} · ${why.trim()}`,
          );
        });
        say(still ? "Downtime open. Use the numbered paper forms." : "Downtime recorded.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head="Downtime"
            lines={[`${from} to ${still ? "now" : to || "…"}`, why.trim() || "…", byLine(me)]}
          />
        }
      >
        <TextField label="Why" value={why} onChange={setWhy} rows={2} />
        <div className="grid gap-3 @md:grid-cols-2">
          <TextField label="From" value={from} onChange={setFrom} hint="hh:mm" />
          {!still ? <TextField label="To" value={to} onChange={setTo} hint="hh:mm" /> : null}
        </div>
        <Checkbox
          label="Still down now"
          checked={still}
          onChange={(e) => setStill(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

function FormsDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [n, setN] = useState("5");
  const last = Math.max(...s.forms.map((f) => Number(f.no.slice(3))));
  const nums = Array.from(
    { length: Math.min(50, Number(n) || 0) },
    (_, i) => `DF-${String(last + 1 + i).padStart(4, "0")}`,
  );
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Reserve and print forms"
      description="Numbered paper forms for the next downtime. Each number is used once."
      submit="Reserve and print"
      missing={!nums.length ? "Between 1 and 50" : undefined}
      onSubmit={() => {
        mut((d) => {
          for (const no of nums) d.forms.push({ no, state: "reserved" });
          d.prints.unshift({
            at: `today ${NOW.time}`,
            what: `Downtime forms ${nums[0]} to ${nums.at(-1)}`,
            by: me,
          });
          log(d, me, "Downtime", "Reserved paper forms", `${nums[0]} to ${nums.at(-1)}`);
        });
        say(`${nums.length} forms reserved and printed.`);
        onClose();
      }}
    >
      <div className="flex flex-col gap-1">
        <span className="text-cap text-tk-ink-2 font-medium">How many</span>
        <Input
          aria-label="How many forms"
          inputMode="numeric"
          value={n}
          onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
          className={cx("w-28", NUM)}
        />
      </div>
      <span className="text-cap text-tk-ink-3">
        {nums.length ? `Numbers ${nums[0]} to ${nums.at(-1)}` : "No numbers"}
      </span>
    </FormDialog>
  );
}

function DrillDialog({ onClose }: { onClose: () => void }) {
  const { mut, say, me } = useLab();
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      onClose={onClose}
      title="Record a drill"
      description="A practice downtime: how long, and what went wrong."
      submit="Record it"
      missing={note.trim().length < 6 ? "Say how it went" : undefined}
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.drills.unshift({ id: `DR-${d.seq}`, at: NOW.day, by: me, note: note.trim() });
          log(d, me, "Downtime", "Recorded a drill", note.trim());
        });
        say("Drill recorded.");
        onClose();
      }}
    >
      <TextField label="How it went" value={note} onChange={setNote} rows={3} />
    </FormDialog>
  );
}

export function SendoutDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  switch (ask.kind) {
    case "send":
      return <SendDialog id={ask.id} onClose={close} />;
    case "seal":
      return <SealDialog id={ask.id} onClose={close} />;
    case "back":
      return <BackDialog id={ask.id} onClose={close} />;
    case "match":
      return <MatchDialog id={ask.id} onClose={close} />;
    case "paper":
      return <PaperDialog onClose={close} />;
    case "period":
      return <PeriodDialog onClose={close} />;
    case "forms":
      return <FormsDialog onClose={close} />;
    case "drill":
      return <DrillDialog onClose={close} />;
    default:
      return null;
  }
}
