/**
 * Send-outs (live: /lab/send-outs). Send-outs keeps the live tabs: the board
 * (To refer, On a manifest, Out, Back), manifests (sealed and printed without names; a reprint says "Copy"),
 * results waiting for a match (reconciled by a person against a referral; never created, never picked), partners
 * and connections. Each hand-over is signed (packed, courier, hub, partner); a box can be reported missing and
 * traced, or refused by the partner, and either is closed as found, recollected or cancelled. Transit readings are
 * checked against published stability rules (lab-sendouts-data.ts); partners, fees and invoices have their views
 * (lab-sendouts-views.tsx) and the acts their dialogs (lab-sendouts-dialogs.tsx).
 */
import type { Manifest, Partner, SendOut, SoStage, Unmatched } from "./lab-data";
import { useState } from "react";
import {
  PackageIcon,
  SearchXIcon,
  SendIcon,
  ThermometerIcon,
  TimerIcon,
  UndoIcon,
} from "lucide-react";

import {
  Board,
  Button,
  Checkbox,
  Code,
  cx,
  FOCUS,
  Input,
  NUM,
  RadioGroup,
  Segments,
  Tag,
  Timeline,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField, Views } from "./desk-frame";
import {
  CARD,
  DialogCols,
  Figures,
  FilterChip,
  Group,
  PeekFacts,
  PeekHead,
  PeekTable,
  Related,
  Side,
} from "./desk-parts";
import { log, NOW, PTS, SO_WORD, STAFF, test, useLab } from "./lab-data";
import { byLine, opts, reasonOf, Recorded } from "./lab-parts";
import {
  BACK_VIA_WORD,
  breached,
  checkWord,
  CUSTODY_WORD,
  feeOf,
  OUTCOME_WORD,
  PAYER_WORD,
  ROUTE_WORD,
  STABILITY,
  transitCheck,
  ugx,
} from "./lab-sendouts-data";
import { SendoutActDialogs, TransitTag } from "./lab-sendouts-dialogs";
import { FeesView, PartnersView, TransitView } from "./lab-sendouts-views";

type SoView = "board" | "manifests" | "match" | "partners" | "transit" | "fees" | "connections";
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
/** An open problem: missing in transit or refused, not closed yet. */
const openProblem = (x: SendOut) => !!x.problem && !x.problem.outcome;
const PROBLEM_WORD = { lost: "Missing in transit", rejected: "Refused by the partner" } as const;

/* ─── Send-outs ───────────────────────────────────────────────────────────────────────────────────── */

export function SendoutsPage() {
  const { s, mut, say, me, setAsk, view, setView } = useLab();
  const [v, open] = view("sendouts", "board").split("|") as [SoView, string?];
  const set = (x: SoView, id?: string) => setView("sendouts", id ? `${x}|${id}` : x);
  const [stage, setStage] = useState<SoStage | "overdue" | "problem" | "breach" | "">("");
  const [layout, setLayout] = useState<"board" | "list">("board");
  const [partner, setPartner] = useState("");
  const live = s.sendouts.filter((x) => !x.filed && x.problem?.outcome !== "cancelled");
  const rows = live.filter(
    (x) =>
      (!partner || x.partner === partner) &&
      (!stage ||
        (stage === "overdue"
          ? x.overdue
          : stage === "problem"
            ? openProblem(x)
            : stage === "breach"
              ? breached(transitCheck(x))
              : x.stage === stage)),
  );
  const byPartner = live.filter((x) => !partner || x.partner === partner);
  const cols = [
    ...STAGES.filter((g) => g !== "back").map((g) => ({
      key: g,
      title: SO_WORD[g],
      cards: byPartner.filter(
        (x) => x.stage === g && !(g === "out" && (x.overdue || openProblem(x))),
      ),
    })),
    {
      key: "overdue",
      title: "Overdue",
      cards: byPartner.filter((x) => x.overdue && !openProblem(x)),
    },
    {
      key: "problem",
      title: "Missing or refused",
      cards: byPartner.filter(openProblem),
    },
    {
      key: "back",
      title: "Back, to enter or file",
      cards: byPartner.filter((x) => x.stage === "back"),
    },
  ];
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
  const viaHub = (m: Manifest) =>
    s.partners.find((p) => p.id === m.partner)?.mon?.route === "hub" && !m.hub;
  const advance = (m: Manifest) =>
    setAsk({
      kind: "so",
      act: m.state === "sealed" ? "handover" : viaHub(m) ? "hub" : "receive",
      id: m.id,
    });
  const file = (x: SendOut) => {
    mut((d) => {
      const y = d.sendouts.find((z) => z.id === x.id)!;
      y.filed = true;
      y.events.push({ at: `today ${NOW.time}`, what: "Filed", by: me });
      log(d, me, "Send-outs", "Filed a send-out", `${x.id} · ${test(x.test).name}`);
    });
    say("Filed. It stays under Fees.");
  };
  const nBreach = live.filter((x) => breached(transitCheck(x))).length;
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
            count: live.filter((x) => x.stage !== "back" || !x.result).length,
          },
          {
            value: "manifests",
            label: "Manifests",
            count: s.manifests.filter((m) => m.state === "open").length,
          },
          { value: "match", label: "Waiting for a match", count: waiting.length },
          { value: "partners", label: "Partners" },
          { value: "transit", label: "Transit", count: nBreach },
          {
            value: "fees",
            label: "Fees",
            count: (s.soInvoices ?? []).filter((i) => i.state !== "reconciled").length,
          },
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
                value: live.filter((x) => x.stage === "back" && !x.result).length,
                note: "Paper results in",
                icon: UndoIcon,
                open: () => flip("back"),
                on: stage === "back",
              },
              {
                label: "Missing or refused",
                value: live.filter(openProblem).length,
                note: "Trace, recollect or cancel",
                icon: SearchXIcon,
                open: () => {
                  setLayout("list");
                  flip("problem");
                },
                on: stage === "problem",
              },
              {
                label: "Transit limit passed",
                value: nBreach,
                note: "Time or temperature",
                icon: ThermometerIcon,
                open: () => {
                  setLayout("list");
                  flip("breach");
                },
                on: stage === "breach",
              },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Segments
              label="Show as"
              value={layout}
              onChange={setLayout}
              options={[
                { value: "board", label: "Board" },
                { value: "list", label: "List" },
              ]}
            />
            <div role="group" aria-label="Partner" className="flex flex-wrap gap-1.5">
              <FilterChip label="All partners" on={!partner} onClick={() => setPartner("")} />
              {s.partners.map((p) => (
                <FilterChip
                  key={p.id}
                  label={p.name}
                  on={partner === p.id}
                  onClick={() => setPartner(partner === p.id ? "" : p.id)}
                />
              ))}
            </div>
          </div>
          {layout === "board" ? (
            <div className={CARD}>
              <Board<SendOut>
                label="Send-outs by stage"
                columns={cols}
                cardKey={(x) => x.id}
                empty="Nothing here."
                card={(x) => (
                  <button
                    type="button"
                    onClick={() => {
                      setLayout("list");
                      setStage("");
                      set("board", x.id);
                    }}
                    className={cx("flex w-full flex-col gap-0.5 text-left", FOCUS)}
                  >
                    <span className="text-ui text-tk-ink font-medium">{test(x.test).name}</span>
                    <span className="text-cap text-tk-ink-3">
                      <Code>{x.id}</Code> · {PTS[x.pt]!.name}
                    </span>
                    <span className="text-cap text-tk-ink-2">
                      {partnerName(s.partners, x.partner)}
                    </span>
                    {breached(transitCheck(x)) ? (
                      <span className="flex">
                        <TransitTag c={transitCheck(x)} />
                      </span>
                    ) : null}
                    <span className="text-cap text-tk-ink-3">
                      {openProblem(x)
                        ? PROBLEM_WORD[x.problem!.kind]
                        : x.recollectOf && x.stage === "to_refer"
                          ? `Recollection for ${x.recollectOf}`
                          : x.stage === "back"
                            ? x.result
                              ? "Entered · file it"
                              : "Paper · enter the result"
                            : x.overdue
                              ? `Over its due date (${x.due})`
                              : x.stage === "to_refer"
                                ? "Pack onto a manifest"
                                : `Due ${x.due}`}
                    </span>
                  </button>
                )}
              />
            </div>
          ) : null}
          {layout === "list" ? (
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
                        {openProblem(x) ? (
                          <Tag state="doing">{PROBLEM_WORD[x.problem!.kind]}</Tag>
                        ) : null}
                        {breached(transitCheck(x)) ? <TransitTag c={transitCheck(x)} /> : null}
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
              groups={[
                { title: "Missing or refused", rows: rows.filter(openProblem) },
                ...STAGES.map((g) => ({
                  title: SO_WORD[g],
                  rows: rows.filter((x) => x.stage === g && !openProblem(x)),
                })),
              ]}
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
                      ["Route", x.route ? ROUTE_WORD[x.route] : "Not recorded"],
                      [
                        "Who pays",
                        `${x.payer ? PAYER_WORD[x.payer] : "Not recorded"}${
                          feeOf(x.partner, x.test)
                            ? ` · ${ugx(feeOf(x.partner, x.test)!.fee)} (demo)`
                            : ""
                        }`,
                      ],
                      [
                        "Transit",
                        <span key="t" className="flex flex-col items-start gap-0.5">
                          <TransitTag c={transitCheck(x)} />
                          <span className="text-cap text-tk-ink-3">
                            {x.transit
                              ? `${x.transit.hours} h, ${x.transit.min} to ${x.transit.max} °C · `
                              : ""}
                            {checkWord(transitCheck(x))}
                          </span>
                        </span>,
                      ],
                    ]}
                  />
                  {x.problem ? (
                    <Inset>
                      <span className="flex flex-wrap items-center gap-1.5 font-medium">
                        {PROBLEM_WORD[x.problem.kind]}
                        {x.problem.outcome ? (
                          <Tag state="done">{OUTCOME_WORD[x.problem.outcome]}</Tag>
                        ) : (
                          <Tag state="doing">Open</Tag>
                        )}
                      </span>
                      <span className="text-cap text-tk-ink-2">
                        {x.problem.reason} · {x.problem.at}, {x.problem.by}
                      </span>
                      {x.problem.steps.map((st, i) => (
                        <span key={i} className="text-cap text-tk-ink-2">
                          {st.what} · {st.at}, {st.by}
                        </span>
                      ))}
                      {x.problem.closed ? (
                        <span className="text-cap text-tk-ink-2">
                          Closed {x.problem.closed}
                          {x.problem.recollect ? ` · new referral ${x.problem.recollect}` : ""}
                        </span>
                      ) : null}
                    </Inset>
                  ) : null}
                  {x.custody?.length ? (
                    <div className="flex flex-col gap-1.5">
                      <PeekHead>Chain of custody</PeekHead>
                      <Timeline
                        label={`${x.id} hand-overs`}
                        events={x.custody.map((c, i) => {
                          const [day, time] = c.at.includes(", ")
                            ? c.at.split(", ")
                            : ["today", c.at.replace("today ", "")];
                          return {
                            key: `${i}`,
                            at: time!,
                            title: `${CUSTODY_WORD[c.step]}: ${c.signed}`,
                            by: `${day === "today" ? "Today" : day} · recorded by ${c.by}${c.note ? ` · ${c.note}` : ""}`,
                          };
                        })}
                      />
                    </div>
                  ) : null}
                  {x.result ? (
                    <Inset>
                      <span className="font-medium">
                        Result entered: <span className={NUM}>{x.result.value}</span>{" "}
                        {x.result.unit}
                      </span>
                      <span className="text-cap text-tk-ink-2">
                        As printed by the partner: range {x.result.range}. Entered by {x.result.by},
                        checked by {x.result.checkedBy}
                        {x.backVia ? `, from the ${BACK_VIA_WORD[x.backVia].toLowerCase()}` : ""}.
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
                    {openProblem(x) ? (
                      <Button
                        size="s"
                        tone="primary"
                        onClick={() => setAsk({ kind: "so", act: "close", id: x.id })}
                      >
                        {x.problem!.kind === "lost" ? "Trace or close" : "Recollect or cancel"}
                      </Button>
                    ) : null}
                    {x.stage === "out" && !x.problem && !x.result ? (
                      <>
                        <Button
                          size="s"
                          onClick={() => setAsk({ kind: "so", act: "lost", id: x.id })}
                        >
                          Report missing
                        </Button>
                        <Button
                          size="s"
                          onClick={() => setAsk({ kind: "so", act: "reject", id: x.id })}
                        >
                          Partner refused it
                        </Button>
                      </>
                    ) : null}
                    {x.stage === "back" && x.result && !x.filed ? (
                      <Button size="s" onClick={() => file(x)}>
                        File
                      </Button>
                    ) : null}
                    {(x.stage === "out" || x.stage === "back") && !x.result && !openProblem(x) ? (
                      <Button
                        size="s"
                        tone="primary"
                        onClick={() => setAsk({ kind: "back", id: x.id })}
                      >
                        Enter the paper result
                      </Button>
                    ) : null}
                    {x.overdue && !openProblem(x) ? (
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
          ) : null}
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
                    <Tag state={MF_TAG[m.state]}>
                      {m.state === "handed_over" && m.hub ? "At the hub" : MF_WORD[m.state]}
                    </Tag>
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
              {m.hub ? (
                <span className="text-cap text-tk-ink-2">
                  Hub: signed in by {m.hub.signed}, {m.hub.at}
                </span>
              ) : null}
              {m.received ? (
                <span className="text-cap text-tk-ink-2">
                  Partner: signed for by {m.received.signed}, {m.received.at}, ref {m.received.ref}
                </span>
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
                    {m.state === "sealed"
                      ? "Hand to the courier"
                      : viaHub(m)
                        ? "Signed in at the hub"
                        : "Received by the partner"}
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
        <PartnersView open={open} onOpen={(id) => set("partners", id)} />
      ) : v === "transit" ? (
        <TransitView />
      ) : v === "fees" ? (
        <FeesView />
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
  const [payer, setPayer] = useState<keyof typeof PAYER_WORD | "">(
    so.payer ?? feeOf(so.partner, so.test)?.payer ?? "",
  );
  const p = s.partners.find((x) => x.id === partner)!;
  const rule = STABILITY[so.test];
  const fee = feeOf(partner, so.test);
  const openMf = s.manifests.find((m) => m.partner === partner && m.state === "open");
  const onMf = openMf
    ? openMf.items.map((i) => s.sendouts.find((y) => y.id === i)).filter((y) => !!y)
    : [];
  const samePt = s.sendouts.filter(
    (x) => x.id !== id && x.pt === so.pt && x.test === so.test && x.stage !== "back",
  );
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
              : !payer
                ? "Choose who pays"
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
            payer: payer || undefined,
            route: p.mon?.route ?? x.route,
          });
          (x.custody ??= []).push({
            step: "packed",
            at: `today ${NOW.time}`,
            by: me,
            signed: me,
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
          <>
            <Recorded
              head={`${so.spec} · ${t.name}`}
              lines={[
                `To ${p.name}`,
                `Form ${form.trim() || "…"}`,
                openMf ? `On manifest ${openMf.id}` : "On a new manifest",
                `Back by ${so.due}, the partner's stated time`,
                p.mon ? ROUTE_WORD[p.mon.route] : null,
                payer
                  ? `Paid by: ${PAYER_WORD[payer]}${fee ? `, ${ugx(fee.fee)} (demo fee)` : ""}`
                  : "Paid by: …",
                "The manifest shows the specimen number, never the name",
                byLine(me),
              ]}
            />
            <Side label={openMf ? `Already on ${openMf.id} · ${onMf.length}` : "Manifest"}>
              <Related
                empty="No open manifest for this partner: a new one starts."
                rows={onMf.map((y) => ({
                  key: y.id,
                  title: `${y.spec} · ${test(y.test).name}`,
                  note: `Form ${y.formNo ?? "not written"}`,
                }))}
              />
            </Side>
            {samePt.length ? (
              <Side label={`Same patient and test, already referred · ${samePt.length}`}>
                <Related
                  empty=""
                  rows={samePt.map((y) => ({
                    key: y.id,
                    title: `${y.spec} · ${SO_WORD[y.stage]}`,
                    note: partnerName(s.partners, y.partner),
                  }))}
                />
              </Side>
            ) : null}
          </>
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
            label={
              rule
                ? `Kept as the transit rule says: ${rule.holds.map((h) => h.words).join("; ")}`
                : "Kept as the partner's sheet says for this test"
            }
            note={
              rule
                ? `${rule.sample} · ${rule.source}. Sample, not CSO-signed`
                : "No transit rule is set here: follow the partner's sheet"
            }
            checked={cold}
            onChange={(e) => setCold(e.target.checked)}
          />
        </Group>
        <ChipPick<keyof typeof PAYER_WORD>
          label="Who pays"
          value={payer}
          onChange={setPayer}
          options={opts(PAYER_WORD)}
          note={fee ? `Fee ${ugx(fee.fee)} (demo)` : "No fee agreed for this partner and test"}
        />
      </DialogCols>
    </FormDialog>
  );
}

const COURIER_WORD = {
  hub: "Hub rider",
  partner: "Partner's courier",
  driver: "Hospital driver",
  other: "Someone else",
} as const;

function SealDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const m = s.manifests.find((x) => x.id === id)!;
  const [count, setCount] = useState(false);
  const [via, setVia] = useState<keyof typeof COURIER_WORD | "">("");
  const [name, setName] = useState("");
  const courier = !via
    ? ""
    : via === "other"
      ? name.trim()
      : `${COURIER_WORD[via]}${name.trim() ? `, ${name.trim()}` : ""}`;
  const lastCourier = s.manifests.find((x) => x.id !== id && x.partner === m.partner && x.courier);
  const otherOpen = s.manifests.filter(
    (x) => x.id !== id && x.partner === m.partner && x.state === "open",
  );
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
          : !via
            ? "Choose who carries it"
            : name.trim().length < 3
              ? "Name the person carrying it"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.manifests.find((y) => y.id === id)!;
          Object.assign(x, {
            state: "sealed" as const,
            prints: 1,
            courier: `${courier}, ${NOW.day}`,
          });
          d.prints.unshift({ at: `today ${NOW.time}`, what: `Manifest ${id}`, by: me });
          log(
            d,
            me,
            "Send-outs",
            "Sealed and printed a manifest",
            `${id} · ${x.items.length} specimens · ${courier}`,
          );
        });
        say(`${m.id} sealed and printed.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The printed manifest"
        aside={
          <>
            <Recorded
              title="The printed manifest"
              head={`${m.id} · ${partnerName(s.partners, m.partner)}`}
              lines={[
                ...m.items.map((i) => {
                  const so = s.sendouts.find((y) => y.id === i);
                  return so ? `${so.spec} · ${test(so.test).name} · form ${so.formNo ?? "…"}` : i;
                }),
                `Carried by ${courier || "…"}`,
                "No names on it",
                byLine(me),
              ]}
            />
            {otherOpen.length ? (
              <Side label={`Also open for this partner · ${otherOpen.length}`}>
                <Related
                  empty=""
                  rows={otherOpen.map((x) => ({
                    key: x.id,
                    title: x.id,
                    note: `${x.items.length} specimens: send them together`,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <Checkbox
          label={`The box holds ${m.items.length} specimen${m.items.length === 1 ? "" : "s"}, as listed`}
          checked={count}
          onChange={(e) => setCount(e.target.checked)}
        />
        <ChipPick<keyof typeof COURIER_WORD>
          label="Carried by"
          value={via}
          onChange={setVia}
          options={opts(COURIER_WORD)}
          note={lastCourier ? `Last time: ${lastCourier.courier}` : undefined}
        />
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          placeholder="The person who signs for the box"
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
  const [via, setVia] = useState<"paper" | "sms_printer" | "">("");
  const [again, setAgain] = useState("");
  const same = again.trim() !== "" && again.trim() === value.trim();
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Paper result back · ${test(so.test).name}`}
      description="Typed from the partner's report and typed again by a second person."
      submit="Enter the result"
      missing={
        !via
          ? "Say how it came back"
          : !ident
            ? "Check the name and number on the report"
            : !value.trim()
              ? "Type the value"
              : !unit.trim()
                ? "Type the unit as printed"
                : !scan
                  ? "Attach the scan of the report"
                  : !second
                    ? "Choose the second checker"
                    : !again.trim()
                      ? "The second checker types the value from the report"
                      : !same
                        ? "The two entries differ: read the report together"
                        : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.sendouts.find((y) => y.id === id)!;
          x.stage = "back";
          x.overdue = false;
          x.backVia = via || undefined;
          x.result = {
            value: value.trim(),
            unit: unit.trim(),
            range: range.trim() || "not printed",
            checkedBy: second,
            by: me,
          };
          x.events.push({
            at: `today ${NOW.time}`,
            what: `${via ? BACK_VIA_WORD[via] : "Paper"} result entered, typed again by ${second}`,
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
              via ? `From the ${BACK_VIA_WORD[via].toLowerCase()}` : "From: …",
              `Typed again by ${second || "…"}${again.trim() ? (same ? ", the same" : ", different") : ""}`,
              byLine(me),
            ]}
          />
        }
      >
        <ChipPick<"paper" | "sms_printer">
          label="Came back as"
          value={via}
          onChange={setVia}
          options={[
            { value: "paper", label: BACK_VIA_WORD.paper },
            { value: "sms_printer", label: BACK_VIA_WORD.sms_printer },
          ]}
        />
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
          label={
            via === "sms_printer" ? "Photo of the slip attached" : "Scan of the report attached"
          }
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
        {second ? (
          <div className="flex flex-col gap-1">
            <span className="text-cap text-tk-ink-2 font-medium">
              {second} types the value from the report
            </span>
            <Input
              aria-label={`Value typed again by ${second}`}
              value={again}
              onChange={(e) => setAgain(e.target.value)}
              className={cx("w-40", NUM)}
            />
            <span className="text-cap text-tk-ink-3">
              {again.trim()
                ? same
                  ? "Both entries are the same"
                  : "Different from the first entry"
                : "Read from the report, not copied from the first entry"}
            </span>
          </div>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const ASIDE_WORD = {
  name: "Name or number does not fit",
  form: "Form number is not ours",
  test: "Test was not referred",
  other: "Another reason",
} as const;

function MatchDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const u = s.unmatched.find((x) => x.id === id)!;
  const candidates = s.sendouts.filter(
    (x) => x.partner === u.partner && x.test === u.test && !x.result,
  );
  const [pick, setPick] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [why, setWhy] = useState<keyof typeof ASIDE_WORD | "">("");
  const [extra, setExtra] = useState("");
  const note = reasonOf(ASIDE_WORD, why, extra);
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
            ? !why
              ? "Choose why it is set aside"
              : why === "other" && extra.trim().length < 4
                ? "Describe why"
                : undefined
            : !sure
              ? "Confirm the identity on the report"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.unmatched.find((y) => y.id === id)!;
          if (aside) x.resolved = `Set aside by ${me}: ${note}`;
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
            `${u.ref} · ${aside ? note : pick}`,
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
              aside ? `Set aside: ${note || "…"}` : pick ? `Matched to ${pick}` : "Not matched yet",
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
        {aside ? (
          <>
            <ChipPick<keyof typeof ASIDE_WORD>
              label="Why"
              value={why}
              onChange={setWhy}
              options={opts(ASIDE_WORD)}
            />
            <TextField
              label={why === "other" ? "Why" : "Note to the partner"}
              optional={why !== "other"}
              value={extra}
              onChange={setExtra}
              rows={2}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Downtime ────────────────────────────────────────────────────────────────────────────────────── */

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
    case "so":
      return <SendoutActDialogs />;
    default:
      return null;
  }
}
