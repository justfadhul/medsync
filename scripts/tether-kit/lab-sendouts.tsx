/**
 * Send-outs and Reports (real workspace: /lab/send-outs, /lab/reports). Send-outs has the real tabs: Board,
 * Manifests, Waiting for a match, Partners and Connections. Reports has Indicators, Daily register, HMIS 105 and
 * Downloads; every figure is counted from the sample specimens on the page, none is typed in.
 */
import type { SendOut, SoStage } from "./lab-data";
import { useState } from "react";

import {
  BarChart,
  Board,
  Button,
  Checkbox,
  Code,
  DataTable,
  EmptyState,
  Label,
  RadioGroup,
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
  TextField,
  Views,
  Who,
} from "./desk-frame";
import {
  LEAD_ONLY,
  NOW,
  ptLine,
  PTS,
  SO_WORD,
  STAGE_WORD,
  test,
  TESTS,
  UNIT,
  useLab,
} from "./lab-data";

type SoView = "board" | "manifests" | "match" | "partners" | "connections";

export function SendoutsPage() {
  const { s, mut, say, setAsk, lead, view, setView } = useLab();
  const v = view("sendouts", "board") as SoView;
  const partner = (id: string) => s.partners.find((p) => p.id === id)?.name ?? id;
  const waiting = s.unmatched.filter((u) => !u.matched);
  const cols: SoStage[] = ["to_pack", "in_transit", "at_partner", "result_back"];
  const step = (so: SendOut) => {
    mut((d) => {
      const x = d.sendouts.find((y) => y.id === so.id)!;
      x.stage =
        so.stage === "in_transit"
          ? "at_partner"
          : so.stage === "at_partner"
            ? "result_back"
            : "matched";
      if (x.stage !== "at_partner") x.overdue = false;
    });
    say(
      so.stage === "in_transit"
        ? "The partner confirmed receipt."
        : so.stage === "at_partner"
          ? "The result is back, matched to the patient."
          : "Filed. The result is on the patient's record.",
    );
  };
  return (
    <>
      <StatRow>
        <Stat label="To pack" value={s.sendouts.filter((x) => x.stage === "to_pack").length} />
        <Stat
          label="Away"
          value={
            s.sendouts.filter((x) => x.stage === "in_transit" || x.stage === "at_partner").length
          }
        />
        <Stat label="Overdue" value={s.sendouts.filter((x) => x.overdue).length} />
        <Stat label="Waiting for a match" value={waiting.length} />
      </StatRow>
      <Views
        label="Send-outs views"
        value={v}
        onChange={(x) => setView("sendouts", x)}
        tabs={[
          {
            value: "board",
            label: "Board",
            count: s.sendouts.filter((x) => x.stage !== "matched").length,
          },
          { value: "manifests", label: "Manifests" },
          { value: "match", label: "Waiting for a match", count: waiting.length },
          { value: "partners", label: "Partners" },
          {
            value: "connections",
            label: "Connections",
            count: s.connections.filter((c) => c.state === "down").length,
          },
        ]}
        end={
          v === "board" || v === "manifests" ? (
            <Button size="s" tone="primary" onClick={() => setAsk({ kind: "manifest" })}>
              Pack a manifest
            </Button>
          ) : undefined
        }
      />
      {v === "board" ? (
        <Panel
          title="Board"
          aside="Each specimen sent to another laboratory, from packing to the result coming back."
        >
          <Board
            label="Send-outs board"
            empty="None"
            columns={cols.map((c) => ({
              key: c,
              title: SO_WORD[c],
              cards: s.sendouts.filter((x) => x.stage === c),
            }))}
            cardKey={(x) => x.id}
            card={(x) => (
              <div className="flex flex-col gap-1">
                <span className="text-ui text-tk-ink font-medium">{test(x.test).name}</span>
                <span className="text-cap text-tk-ink-2">{ptLine(x.pt)}</span>
                <span className="text-cap text-tk-ink-3">
                  <Code>{x.id}</Code> · {partner(x.partner)} · due {x.due}
                </span>
                <span className="flex flex-wrap gap-1">
                  {x.overdue ? <Tag state="doing">Overdue</Tag> : null}
                  {x.followed ? <Tag>Followed up</Tag> : null}
                </span>
                <span>
                  {x.stage === "to_pack" ? (
                    <Button
                      size="s"
                      aria-label={`Pack ${x.id}`}
                      onClick={() => setAsk({ kind: "manifest" })}
                    >
                      Pack
                    </Button>
                  ) : x.overdue && !x.followed ? (
                    <Button
                      size="s"
                      aria-label={`Follow up ${x.id}`}
                      onClick={() => setAsk({ kind: "follow", id: x.id })}
                    >
                      Follow up
                    </Button>
                  ) : (
                    <Button
                      size="s"
                      tone="ghost"
                      aria-label={`Move ${x.id} on`}
                      onClick={() => step(x)}
                    >
                      {x.stage === "in_transit"
                        ? "Demo: partner receives it"
                        : x.stage === "at_partner"
                          ? "Demo: result comes back"
                          : "File the result"}
                    </Button>
                  )}
                </span>
              </div>
            )}
          />
        </Panel>
      ) : null}
      {v === "manifests" ? (
        <Panel
          title="Manifests"
          count={s.manifests.length}
          aside="One list per courier run: what left, with whom, and when."
        >
          <DataTable
            label="Manifests"
            rows={s.manifests}
            rowKey={(m) => m.id}
            columns={[
              { key: "id", head: "Manifest", cell: (m) => <Code>{m.id}</Code> },
              { key: "p", head: "Partner", primary: true, cell: (m) => partner(m.partner) },
              { key: "c", head: "Courier", cell: (m) => m.courier },
              { key: "at", head: "Packed", cell: (m) => m.packed },
              { key: "n", head: "Specimens", cell: (m) => m.items.join(", ") },
              {
                key: "st",
                head: "State",
                cell: (m) => (
                  <Tag state={m.state === "received" ? "done" : "live"}>
                    {m.state === "received" ? "Received there" : "On the way"}
                  </Tag>
                ),
              },
              {
                key: "act",
                head: "",
                align: "right",
                cell: (m) => (
                  <Button
                    size="s"
                    tone="ghost"
                    aria-label={`Print ${m.id}`}
                    onClick={() => say("Manifest: nothing prints in this preview")}
                  >
                    Print
                  </Button>
                ),
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "match" ? (
        <Panel
          title="Waiting for a match"
          count={waiting.length}
          aside="A result that came back and could not be tied to one patient. It reaches nobody until a person matches it."
        >
          {s.unmatched.length ? (
            <Lines label="Waiting for a match">
              {s.unmatched.map((u) => (
                <Line
                  key={u.id}
                  title={`${test(u.test).name} from ${partner(u.partner)}`}
                  note={`Their reference ${u.ref} · name on the report: ${u.nameOnReport} · arrived ${u.arrived}`}
                  tags={
                    <Tag state={u.matched ? "done" : "doing"}>
                      {u.matched ? `Matched to ${u.matched}` : "No match"}
                    </Tag>
                  }
                  action={
                    u.matched ? undefined : (
                      <Button
                        size="s"
                        tone="primary"
                        onClick={() => setAsk({ kind: "match", id: u.id })}
                      >
                        Resolve
                      </Button>
                    )
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>Every result that came back is matched.</Quiet>
          )}
        </Panel>
      ) : null}
      {v === "partners" ? (
        <Panel
          title="Partners"
          count={s.partners.length}
          aside="The laboratories this one sends to, and what each has agreed."
          actions={
            <Button
              size="s"
              disabledReason={lead ? undefined : LEAD_ONLY}
              onClick={() => setAsk({ kind: "partner" })}
            >
              Add a partner
            </Button>
          }
        >
          <DataTable
            label="Partners"
            rows={s.partners}
            rowKey={(p) => p.id}
            columns={[
              { key: "n", head: "Laboratory", primary: true, cell: (p) => p.name },
              {
                key: "t",
                head: "Tests sent",
                cell: (p) => p.tests.map((t) => test(t).name).join(", ") || "None yet",
              },
              { key: "c", head: "Contact", cell: (p) => p.contact },
              { key: "a", head: "Agreed turnaround", cell: (p) => p.agreed },
              {
                key: "o",
                head: "Away now",
                align: "right",
                cell: (p) =>
                  s.sendouts.filter(
                    (x) => x.partner === p.id && x.stage !== "matched" && x.stage !== "to_pack",
                  ).length,
              },
            ]}
          />
        </Panel>
      ) : null}
      {v === "connections" ? (
        <Panel
          title="Connections"
          count={s.connections.length}
          aside="The links results arrive over. A link that is down is said, never hidden."
        >
          <Lines label="Connections">
            {s.connections.map((c) => (
              <Line
                key={c.id}
                title={c.name}
                note={`${c.kind} · last message ${c.last}`}
                tags={
                  <Tag state={c.state === "connected" ? "live" : "doing"}>
                    {c.state === "connected" ? "Connected" : "Not connected"}
                  </Tag>
                }
                action={
                  <Button
                    size="s"
                    aria-label={`Test the link to ${c.name}`}
                    onClick={() => {
                      mut((d) => {
                        const x = d.connections.find((y) => y.id === c.id)!;
                        x.state = "connected";
                        x.last = NOW.time;
                      });
                      say(
                        c.state === "down"
                          ? "The link answered. Connected again."
                          : "The link answered.",
                      );
                    }}
                  >
                    Test the link
                  </Button>
                }
              />
            ))}
          </Lines>
          <Quiet>
            While a results feed is down, results from that partner are typed in from their paper
            report.
          </Quiet>
        </Panel>
      ) : null}
    </>
  );
}

export function SendoutDialogs() {
  const { s, mut, say, ask, setAsk, me } = useLab();
  const [partner, setPartner] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [text2, setText2] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const close = () => {
    setAsk(null);
    setPartner("");
    setPicked([]);
    setText("");
    setText2("");
    setPick(null);
    setOk(false);
  };
  const pname = (id: string) => s.partners.find((p) => p.id === id)?.name ?? id;
  if (!ask) return null;
  if (ask.kind === "manifest") {
    const toPack = s.sendouts.filter((x) => x.stage === "to_pack" && x.partner === partner);
    return (
      <FormDialog
        open
        onClose={close}
        title="Pack a manifest"
        description="One manifest per partner and courier run. The specimens leave the board's first column together."
        submit="Sign and hand to the courier"
        missing={
          !partner
            ? "Choose the partner"
            : !picked.length
              ? "Tick the specimens in the box"
              : text.trim().length < 3
                ? "Name the courier"
                : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.seq += 1;
            const id = `MF-${d.seq - 268}`;
            d.manifests.unshift({
              id,
              partner,
              courier: text.trim(),
              packed: `today ${NOW.time}`,
              items: picked,
              state: "sent",
            });
            for (const x of d.sendouts)
              if (picked.includes(x.id)) {
                x.stage = "in_transit";
                x.manifest = id;
              }
          });
          say(`Manifest signed. ${picked.length} on the way to ${pname(partner)}.`);
          close();
        }}
      >
        <PickField
          label="Partner"
          value={partner}
          onChange={(p) => {
            setPartner(p);
            setPicked([]);
          }}
          placeholder="Choose the partner"
          options={s.partners.map((p) => ({ value: p.id, label: p.name }))}
        />
        {partner ? (
          toPack.length ? (
            toPack.map((x) => (
              <Checkbox
                key={x.id}
                label={`${x.id} · ${test(x.test).name} · ${ptLine(x.pt)}`}
                note="Label checked against the request as it goes in the box."
                checked={picked.includes(x.id)}
                onChange={(e) =>
                  setPicked((o) => (e.target.checked ? [...o, x.id] : o.filter((y) => y !== x.id)))
                }
              />
            ))
          ) : (
            <p className="text-cap text-tk-ink-3 m-0">
              Nothing is waiting to be packed for this partner.
            </p>
          )
        ) : null}
        <TextField label="Courier" value={text} onChange={setText} placeholder="Courier A" />
      </FormDialog>
    );
  }
  if (ask.kind === "match") {
    const u = s.unmatched.find((x) => x.id === ask.id);
    if (!u) return null;
    const cands = s.sendouts.filter(
      (x) =>
        x.test === u.test &&
        x.partner === u.partner &&
        x.stage !== "matched" &&
        x.stage !== "to_pack",
    );
    return (
      <FormDialog
        open
        onClose={close}
        title="Resolve an unmatched result"
        description="Tie the report to one send-out, or send it back. Nothing is guessed for you."
        submit={pick === "none" ? "Send it back to the partner" : "Match and file"}
        missing={
          !pick
            ? "Choose the send-out it belongs to"
            : pick !== "none" && !ok
              ? "Check two identifiers first"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            const x = d.unmatched.find((y) => y.id === u.id)!;
            if (pick === "none") x.matched = "nobody: sent back to the partner";
            else {
              const so = d.sendouts.find((y) => y.id === pick)!;
              so.stage = "result_back";
              so.overdue = false;
              x.matched = ptLine(so.pt);
            }
          });
          say(
            pick === "none"
              ? "Sent back. It reaches no patient."
              : "Matched. The result is back on the board, to file.",
          );
          close();
        }}
      >
        <Inset>
          <span className="font-medium">
            {test(u.test).name} from {pname(u.partner)}
          </span>
          <span className="text-cap text-tk-ink-2">
            Their reference {u.ref} · name on the report: {u.nameOnReport}
          </span>
        </Inset>
        <RadioGroup
          label="Which send-out is it?"
          value={pick}
          onChange={setPick}
          options={[
            ...cands.map((x) => ({
              value: x.id,
              label: `${x.id} · ${ptLine(x.pt)}`,
              note: `${SO_WORD[x.stage]} · manifest ${x.manifest ?? "none"}`,
            })),
            {
              value: "none",
              label: "None of these",
              note: "Send the report back to the partner to correct.",
            },
          ]}
        />
        {pick && pick !== "none" ? (
          <Checkbox
            label="Two identifiers on the report match this patient"
            note="A name spelt differently is not a match on its own."
            checked={ok}
            onChange={(e) => setOk(e.target.checked)}
          />
        ) : null}
      </FormDialog>
    );
  }
  if (ask.kind === "follow") {
    const so = s.sendouts.find((x) => x.id === ask.id);
    if (!so) return null;
    return (
      <FormDialog
        open
        onClose={close}
        title="Follow up an overdue send-out"
        description={`${so.id} · ${test(so.test).name} · ${ptLine(so.pt)} · was due ${so.due}`}
        submit="Log the follow-up"
        missing={
          text.trim().length < 3
            ? "Say who you spoke to"
            : text2.trim().length < 3
              ? "Say what they said"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.sendouts.find((x) => x.id === so.id)!.followed =
              `${text.trim()}, today ${NOW.time} (${me}): ${text2.trim()}`;
          });
          say("Logged. The requester can see the result is late and why.");
          close();
        }}
      >
        <TextField
          label={`Who you spoke to at ${pname(so.partner)}`}
          value={text}
          onChange={setText}
        />
        <TextField label="What they said" value={text2} onChange={setText2} rows={2} />
      </FormDialog>
    );
  }
  if (ask.kind === "partner")
    return (
      <FormDialog
        open
        onClose={close}
        title="Add a partner"
        description="A new partner waits for the lab lead's signature in Set-up before anything is sent."
        submit="Add the partner"
        missing={
          text.trim().length < 3
            ? "Name the laboratory"
            : text2.trim().length < 3
              ? "Give a contact"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.seq += 1;
            d.partners.push({
              id: `p${d.seq}`,
              name: text.trim(),
              tests: [],
              contact: text2.trim(),
              agreed: "Not agreed yet",
            });
            d.signs.unshift({
              id: `sg${d.seq}`,
              group: "Partners and machines",
              title: `New partner: ${text.trim()}`,
              by: me,
              effect: "Until signed, nothing can be sent to this partner.",
            });
          });
          say("Added. It waits for a signature in Set-up.");
          close();
        }}
      >
        <TextField
          label="Laboratory"
          value={text}
          onChange={setText}
          placeholder="Sample reference lab C"
        />
        <TextField label="Contact" value={text2} onChange={setText2} placeholder="Sample desk C" />
      </FormDialog>
    );
  return null;
}

/* ─── Reports ───────────────────────────────────────────────────────────────────────────────────────── */

type RepView = "indicators" | "register" | "hmis" | "downloads";
const HMIS_WORD = { draft: "Draft", checked: "Checked", submitted: "Submitted" };

export function ReportsPage() {
  const { s, mut, say, lead, view, setView } = useLab();
  const v = view("reports", "indicators") as RepView;
  const total = s.specs.length;
  const rejected = s.specs.filter((x) => x.stage === "rejected").length;
  const released = s.specs.filter((x) => x.stage === "released");
  const crit = s.specs.filter((x) => x.critical);
  return (
    <>
      <Views
        label="Reports views"
        value={v}
        onChange={(x) => setView("reports", x)}
        tabs={[
          { value: "indicators", label: "Indicators" },
          { value: "register", label: "Daily register", count: total },
          { value: "hmis", label: "HMIS 105" },
          { value: "downloads", label: "Downloads" },
        ]}
      />
      {v === "indicators" ? (
        <>
          <StatRow>
            <Stat label="Specimens today" value={total} />
            <Stat label="Released" value={released.length} />
            <Stat label="Rejected" value={rejected} note={`${rejected} of ${total} received`} />
            <Stat
              label="Criticals acknowledged"
              value={`${crit.filter((x) => x.critical!.ack).length} of ${crit.length}`}
            />
          </StatRow>
          <div className="grid items-start gap-3 @3xl:grid-cols-2">
            <Panel title="Specimens by test" aside="Today, counted from the register" pad>
              <BarChart
                label="Specimens by test"
                bars={TESTS.map((t) => ({
                  key: t.id,
                  label: t.name,
                  value: s.specs.filter((x) => x.test === t.id).length,
                }))}
              />
            </Panel>
            <Panel title="Where today's specimens are" aside="By queue" pad>
              <BarChart
                label="Specimens by queue"
                bars={(Object.keys(STAGE_WORD) as (keyof typeof STAGE_WORD)[]).map((st) => ({
                  key: st,
                  label: STAGE_WORD[st],
                  value: s.specs.filter((x) => x.stage === st).length,
                }))}
              />
            </Panel>
          </div>
          <Panel title="Not counted here" pad>
            <p className="text-cap text-tk-ink-2 m-0 max-w-[75ch]">
              The real page also shows turnaround time against the lab&rsquo;s own targets, and QC
              and external quality performance. The sample holds no targets, so no figure is drawn
              that could be read as one.
            </p>
          </Panel>
        </>
      ) : null}
      {v === "register" ? (
        <Panel title="Daily register" count={total} aside={NOW.day}>
          <DataTable
            label="Daily register"
            rows={s.specs}
            rowKey={(x) => x.id}
            columns={[
              { key: "id", head: "Specimen", cell: (x) => <Code>{x.id}</Code> },
              {
                key: "pt",
                head: "Patient",
                primary: true,
                cell: (x) => <Who name={PTS[x.pt]!.name} id={PTS[x.pt]!.no} more={x.from} />,
              },
              { key: "t", head: "Test", cell: (x) => test(x.test).name },
              { key: "c", head: "Collected", cell: (x) => x.collected },
              {
                key: "v",
                head: "Result",
                cell: (x) =>
                  x.value ? `${x.value}${x.test === "d" ? "" : ` ${UNIT}`}` : "None yet",
              },
              {
                key: "s",
                head: "Queue",
                cell: (x) => (
                  <Tag
                    state={
                      x.stage === "released" ? "done" : x.stage === "rejected" ? "todo" : "doing"
                    }
                  >
                    {STAGE_WORD[x.stage]}
                  </Tag>
                ),
              },
              { key: "b", head: "Signed", cell: (x) => x.by ?? "Nobody yet" },
            ]}
          />
        </Panel>
      ) : null}
      {v === "hmis" ? (
        <Panel
          title="HMIS 105, laboratory"
          aside="December, so far. Counted from released results; nothing is typed."
          actions={
            <>
              <Tag
                state={s.hmis === "submitted" ? "done" : s.hmis === "checked" ? "doing" : "todo"}
              >
                {HMIS_WORD[s.hmis]}
              </Tag>
              {s.hmis === "draft" ? (
                <Button
                  size="s"
                  onClick={() => {
                    mut((d) => {
                      d.hmis = "checked";
                    });
                    say("Checked. The lab lead submits it.");
                  }}
                >
                  Mark as checked
                </Button>
              ) : s.hmis === "checked" ? (
                <Button
                  size="s"
                  tone="primary"
                  disabledReason={lead ? undefined : LEAD_ONLY}
                  onClick={() => {
                    mut((d) => {
                      d.hmis = "submitted";
                    });
                    say("HMIS 105 submitted.");
                  }}
                >
                  Submit
                </Button>
              ) : null}
            </>
          }
        >
          <DataTable
            label="HMIS 105"
            rows={TESTS.filter((t) => !t.sendOut)}
            rowKey={(t) => t.id}
            columns={[
              { key: "t", head: "Test", primary: true, cell: (t) => t.name },
              { key: "sec", head: "Section", cell: (t) => t.section },
              {
                key: "n",
                head: "Done",
                align: "right",
                cell: (t) => released.filter((x) => x.test === t.id).length,
              },
              {
                key: "r",
                head: "Rejected",
                align: "right",
                cell: (t) =>
                  s.specs.filter((x) => x.test === t.id && x.stage === "rejected").length,
              },
            ]}
          />
          <Quiet>
            The real form also counts results by outcome. The sample has no outcomes to count.
          </Quiet>
        </Panel>
      ) : null}
      {v === "downloads" ? (
        <Panel
          title="Downloads"
          aside="Each file is built when asked for and logged against your name."
        >
          <Lines label="Downloads">
            {[
              "Daily register",
              "QC runs, this month",
              "Nonconformities, this quarter",
              "Send-outs and turnaround",
              "HMIS 105 draft",
            ].map((x) => (
              <Line
                key={x}
                title={x}
                note="A spreadsheet file"
                tags={<Label>Sample</Label>}
                action={
                  <Button
                    size="s"
                    aria-label={`Download ${x}`}
                    onClick={() => say("Download: nothing is written in this preview")}
                  >
                    Download
                  </Button>
                }
              />
            ))}
          </Lines>
        </Panel>
      ) : null}
      {v === "register" && !total ? <EmptyState title="No specimens today." /> : null}
    </>
  );
}
