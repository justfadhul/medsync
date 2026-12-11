/**
 * Dispense (real workspace: /pharmacy/dispense): Waiting, Ready to collect, Owed and Handed over. A prescription is
 * one dialog: give, owe or hold each line, with the checks the prescriber was warned about; then the hand-over,
 * with a witness when a line is controlled. No dose, strength or directions are shown: sample data has none.
 */
import type { Decision, Owed, Rx, RxLine } from "./pharmacy-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  ArrowLeftIcon,
  BuildingIcon,
  ClockIcon,
  FileTextIcon,
  FlagIcon,
  HashIcon,
  ListOrderedIcon,
  PackageIcon,
  ShieldAlertIcon,
  UserIcon,
  WalletIcon,
} from "lucide-react";

import {
  Avatar,
  Banner,
  Button,
  Checkbox,
  Code,
  cx,
  DataTable,
  EmptyState,
  FOCUS,
  ICON,
  Label,
  NUM,
  Props,
  RadioGroup,
  Segments,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import {
  Chip,
  Details,
  FormDialog,
  Inset,
  Line,
  Lines,
  Panel,
  Quiet,
  Sub,
  TextField,
  Views,
} from "./desk-frame";
import { med, medName, NOW, PTS, STAGE_WORD } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { MedName, Patient, ptLine, WitnessStep } from "./pharmacy-parts";

type View = "waiting" | "ready" | "owed" | "done";
type Lane = "first" | "standard" | "all";
type Ask =
  | { kind: "rx"; id: string }
  | { kind: "hand"; id: string }
  | { kind: "close"; id: string }
  | { kind: "bought"; id: string }
  | null;

const CHECK_REASONS = [
  "Dose checked against the reference",
  "Benefit outweighs the risk",
  "Counselled the patient",
  "Already discussed on the ward round",
];
const CLOSE_REASONS = [
  "Not collected",
  "The patient declined",
  "Filled elsewhere",
  "Other (with text)",
];
const STAGE_TAG = {
  to_review: "todo",
  queried: "doing",
  awaiting_cosign: "doing",
  ready: "live",
  done: "done",
} as const;

const shelfWords = (rx: Rx) => {
  const out = rx.lines.filter((l) => l.shelf === "out").length;
  return out ? `${out} not on the shelf` : "all on the shelf";
};

const VIEW_WORD: Record<View, string> = {
  waiting: "Waiting",
  ready: "Ready to collect",
  owed: "Owed",
  done: "Handed over",
};

export const waitingRx = (rx: Rx[]) => rx.filter((r) => r.stage !== "ready" && r.stage !== "done");

export function DispensePage() {
  const { s, view, setView, say } = usePharm();
  const v = view("dispense", "waiting") as View;
  const [lane, setLane] = useState<Lane>("all");
  const [ask, setAsk] = useState<Ask>(null);
  const waiting = waitingRx(s.rx);
  const ready = s.rx.filter((r) => r.stage === "ready");
  const done = s.rx.filter((r) => r.stage === "done");
  const owed = s.owed.filter((o) => !o.closed);
  const queue = waiting
    .filter((r) => lane === "all" || r.lane === lane)
    .sort((a, b) => Number(b.lane === "first") - Number(a.lane === "first") || b.waited - a.waited);
  const close = () => setAsk(null);
  const rxOf = (id: string) => s.rx.find((r) => r.id === id);
  const openRx = (id: string) => {
    setAsk({ kind: "rx", id });
    window.scrollTo(0, 0);
  };

  /* A prescription opens as its own record page, the list's place taken until you go back. */
  if (ask?.kind === "rx" && rxOf(ask.id))
    return (
      <RxRecord
        key={ask.id}
        rx={rxOf(ask.id)!}
        back={VIEW_WORD[v]}
        onClose={close}
        onHand={() => setAsk({ kind: "hand", id: ask.id })}
      />
    );

  return (
    <>
      <Views
        label="Dispense views"
        value={v}
        onChange={(x) => setView("dispense", x)}
        tabs={[
          { value: "waiting", label: "Waiting", count: waiting.length },
          { value: "ready", label: "Ready to collect", count: ready.length },
          { value: "owed", label: "Owed", count: owed.length },
          { value: "done", label: "Handed over", count: done.length },
        ]}
        end={
          <span className={`text-cap text-tk-ink-3 ${NUM}`}>
            As of {NOW.time} · Dispensary · Live
          </span>
        }
      />

      {v === "waiting" ? (
        <>
          <Banner title="What MedSync checks here">
            This demo has no signed interaction pairs and no signed dose references. No alert does
            not mean no interaction: check each prescription yourself.
          </Banner>
          <Panel
            title="Queue, oldest first"
            count={queue.length}
            actions={
              <Segments
                label="Review lane"
                value={lane}
                onChange={setLane}
                options={[
                  { value: "all", label: "All" },
                  { value: "first", label: "Review first" },
                  { value: "standard", label: "Standard" },
                ]}
              />
            }
          >
            <DataTable
              label="Prescriptions waiting"
              rows={queue}
              rowKey={(r) => r.id}
              onRow={(r) => openRx(r.id)}
              empty={
                <EmptyState
                  title="Nothing waits here"
                  body="Every prescription in scope at Dispensary has an outcome."
                />
              }
              columns={[
                {
                  key: "pt",
                  head: "Patient",
                  primary: true,
                  cell: (r) => <Patient id={r.pt} more={r.from} />,
                },
                {
                  key: "meds",
                  head: "Medicines",
                  cell: (r) => (
                    <span className="flex flex-col">
                      <span>
                        {r.lines.length} {r.lines.length === 1 ? "line" : "lines"} ·{" "}
                        <Code>{r.id}</Code>
                      </span>
                      <span className="text-cap text-tk-ink-3">{shelfWords(r)}</span>
                    </span>
                  ),
                },
                {
                  key: "why",
                  head: "Why a pharmacist first",
                  cell: (r) =>
                    r.why.length ? (
                      <span className="flex flex-wrap gap-1">
                        {r.why.map((w) => (
                          <Label key={w}>{w}</Label>
                        ))}
                      </span>
                    ) : (
                      <span className="text-cap text-tk-ink-3">Standard lane</span>
                    ),
                },
                {
                  key: "stage",
                  head: "Stage",
                  cell: (r) => <Tag state={STAGE_TAG[r.stage]}>{STAGE_WORD[r.stage]}</Tag>,
                },
                {
                  key: "wait",
                  head: "Waiting",
                  align: "right",
                  sort: (a, b) => b.waited - a.waited,
                  cell: (r) => `${r.waited} min`,
                },
                { key: "pay", head: "Payment", cell: (r) => r.payment },
                {
                  key: "act",
                  head: "Action",
                  cell: (r) => (
                    <Button
                      size="s"
                      tone={r === queue[0] ? "primary" : "secondary"}
                      aria-label={`Review ${r.id}, ${PTS[r.pt]!.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openRx(r.id);
                      }}
                    >
                      {r.stage === "to_review" ? "Review" : "Open"}
                    </Button>
                  ),
                },
              ]}
            />
            <Quiet>
              {queue.length} of {waiting.length} at Dispensary. Waiting starts when the prescription
              was written. A prescription leaves the queue only with a recorded outcome for every
              line.
            </Quiet>
          </Panel>
        </>
      ) : null}

      {v === "ready" ? (
        <Panel
          title="Ready to hand over"
          count={ready.length}
          aside="Every line has a decision. The patient collects at the window."
        >
          {ready.length ? (
            <Lines label="Ready to hand over">
              {ready.map((r) => (
                <Line
                  key={r.id}
                  lead={<Avatar name={PTS[r.pt]!.name} size="s" />}
                  title={<Patient id={r.pt} more={r.from} />}
                  note={r.lines
                    .filter((l) => l.decision === "give")
                    .map((l) => medName(l.med))
                    .join(" · ")}
                  tags={
                    r.lines.some((l) => med(l.med).controlled && l.decision === "give") ? (
                      <Label>Controlled: needs a witness</Label>
                    ) : undefined
                  }
                  meta={<Code>{r.id}</Code>}
                  action={
                    <>
                      <Button size="s" tone="ghost" onClick={() => openRx(r.id)}>
                        Open the prescription
                      </Button>
                      <Button
                        size="s"
                        tone={r === ready[0] ? "primary" : "secondary"}
                        onClick={() => setAsk({ kind: "hand", id: r.id })}
                      >
                        Hand over
                      </Button>
                    </>
                  }
                />
              ))}
            </Lines>
          ) : (
            <div className="p-3">
              <EmptyState
                title="Nothing is ready to hand over"
                body="A prescription shows here once every line has a decision."
              />
            </div>
          )}
        </Panel>
      ) : null}

      {v === "owed" ? (
        <>
          <p className="text-cap text-tk-ink-3 m-0 max-w-[75ch]">
            A line stays open until the patient has the medicine or someone closes it with a reason.
            Lines are grouped by what you can do now.
          </p>
          {(
            [
              [
                "shelf",
                "Back on the shelf: supply now",
                "Owed lines whose medicine is on the shelf at this point now.",
              ],
              [
                "patient",
                "Waiting for the patient",
                "The patient is buying these outside. Record what they bought, or close the line.",
              ],
              ["out", "Still out", "Owed lines with nothing on the shelf here yet."],
            ] as const
          ).map(([g, title, why]) => {
            const rows = owed.filter((o) => o.group === g);
            return (
              <Panel key={g} title={title} count={rows.length} aside={why}>
                {rows.length ? (
                  <Lines label={title}>
                    {rows.map((o) => (
                      <OwedLine key={o.id} o={o} ask={setAsk} />
                    ))}
                  </Lines>
                ) : (
                  <Quiet>No open lines here.</Quiet>
                )}
              </Panel>
            );
          })}
        </>
      ) : null}

      {v === "done" ? (
        <Panel title="Handed over today" count={done.length}>
          <DataTable
            label="Handed over today"
            rows={done}
            rowKey={(r) => r.id}
            empty={<EmptyState title="Nothing has been handed over today" />}
            columns={[
              { key: "at", head: "When", cell: (r) => r.doneAt ?? "Not recorded" },
              { key: "pt", head: "Patient", primary: true, cell: (r) => <Patient id={r.pt} /> },
              {
                key: "lines",
                head: "Lines given",
                cell: (r) =>
                  r.lines
                    .filter((l) => l.decision === "give")
                    .map((l) => medName(l.med))
                    .join(" · ") || "None given",
              },
              { key: "by", head: "By", cell: (r) => r.by ?? "Not recorded" },
              { key: "wit", head: "Witness", cell: (r) => r.witness ?? "Not needed" },
              {
                key: "act",
                head: "Action",
                cell: (r) => (
                  <Button
                    size="s"
                    tone="ghost"
                    onClick={() => say(`Labels for ${r.id}: nothing prints in this preview`)}
                  >
                    Print labels
                  </Button>
                ),
              },
            ]}
          />
        </Panel>
      ) : null}

      {ask?.kind === "hand" && rxOf(ask.id) ? (
        <HandOverDialog key={ask.id} rx={rxOf(ask.id)!} onClose={close} />
      ) : null}
      {ask?.kind === "close" || ask?.kind === "bought" ? (
        <CloseLineDialog
          key={ask.id}
          o={s.owed.find((x) => x.id === ask.id)!}
          bought={ask.kind === "bought"}
          onClose={close}
        />
      ) : null}
    </>
  );
}

function OwedLine({ o, ask }: { o: Owed; ask: (a: Ask) => void }) {
  const { mut, say, me } = usePharm();
  return (
    <Line
      title={<MedName id={o.med} />}
      note={`${ptLine(o.pt)} · ${o.group === "patient" ? "buying outside" : "owed"} since ${o.since}`}
      action={
        <>
          {o.group === "shelf" ? (
            <Button
              size="s"
              tone="primary"
              disabledReason={
                med(o.med).controlled ? "Controlled: supply from the prescription" : undefined
              }
              onClick={() => {
                mut((d) => {
                  d.owed.find((x) => x.id === o.id)!.closed = `Supplied ${NOW.time} by ${me}`;
                });
                say(`${medName(o.med)} supplied to ${PTS[o.pt]!.name}`);
              }}
            >
              Supply now
            </Button>
          ) : null}
          {o.group === "patient" ? (
            <Button size="s" onClick={() => ask({ kind: "bought", id: o.id })}>
              Record what they bought
            </Button>
          ) : null}
          <Button size="s" tone="ghost" onClick={() => ask({ kind: "close", id: o.id })}>
            Close the line
          </Button>
        </>
      }
    />
  );
}

function CloseLineDialog({
  o,
  bought,
  onClose,
}: {
  o: Owed;
  bought: boolean;
  onClose: () => void;
}) {
  const { mut, say, me } = usePharm();
  const [why, setWhy] = useState<string | null>(bought ? "Filled elsewhere" : null);
  const [said, setSaid] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const other = why === "Other (with text)";
  return (
    <FormDialog
      open
      onClose={onClose}
      title={bought ? "Record what they bought" : "Close the line"}
      description="The prescriber sees this at the patient's next visit."
      submit={bought ? "Record and close" : "Close"}
      missing={
        bought && !said
          ? "Say who told you"
          : !why
            ? "Choose the reason first."
            : other && note.trim().length < 3
              ? "Write the reason first (at least 3 letters)."
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.owed.find((x) => x.id === o.id)!.closed = `${why} · ${NOW.time} by ${me}`;
        });
        say(`Line closed: ${medName(o.med)} for ${PTS[o.pt]!.name}`);
        onClose();
      }}
    >
      <Inset>
        <MedName id={o.med} />
        <span className="text-cap text-tk-ink-2">
          {ptLine(o.pt)} · owed since {o.since}
        </span>
      </Inset>
      {bought ? (
        <>
          <Sub>Who said it was filled elsewhere?</Sub>
          <RadioGroup
            label="Who said it was filled elsewhere?"
            value={said}
            onChange={setSaid}
            options={[
              { value: "patient", label: "The patient" },
              { value: "other", label: "The other pharmacy" },
            ]}
          />
        </>
      ) : (
        <>
          <Sub>Reason</Sub>
          <RadioGroup
            label="Reason"
            value={why}
            onChange={setWhy}
            options={CLOSE_REASONS.map((r) => ({ value: r, label: r }))}
          />
        </>
      )}
      <TextField label="Note" optional={!other} value={note} onChange={setNote} rows={2} />
    </FormDialog>
  );
}

/**
 * The prescription as a record page: who it is for and the lines to decide on the left, its details and what has
 * happened to it on the right. Give, owe or hold each line, and answer the checks on lines being given.
 */
function RxRecord({
  rx,
  back,
  onClose,
  onHand,
}: {
  rx: Rx;
  /** The view it was opened from, named on the way back. */
  back: string;
  onClose: () => void;
  onHand: () => void;
}) {
  const { mut, say } = usePharm();
  const p = PTS[rx.pt]!;
  const [dec, setDec] = useState<Record<string, Decision | undefined>>(() =>
    Object.fromEntries(rx.lines.map((l) => [l.id, l.decision])),
  );
  const [ans, setAns] = useState<Record<string, string | undefined>>(() =>
    Object.fromEntries(rx.lines.map((l) => [l.id, l.check?.answer])),
  );
  const editable = rx.stage === "to_review";
  const giving = rx.lines.filter((l) => dec[l.id] === "give");
  const undecided = rx.lines.filter((l) => !dec[l.id]).length;
  const outGiven = giving.find((l) => l.shelf === "out");
  const open = giving.filter((l) => l.check && !ans[l.id]).length;
  const checks = rx.lines.filter((l) => l.check);
  const missing = undecided
    ? `Give, owe or hold each line: ${undecided} still to decide`
    : outGiven
      ? `${medName(outGiven.med)} is not on the shelf here: owe it or hold it`
      : open
        ? `${open} ${open === 1 ? "check" : "checks"} on lines you are giving ${open === 1 ? "is" : "are"} not answered yet`
        : undefined;
  const save = () => {
    const held = rx.lines.some(
      (l) => dec[l.id] === "hold" || ans[l.id] === "Talk to the prescriber",
    );
    mut((d) => {
      const r = d.rx.find((x) => x.id === rx.id)!;
      for (const l of r.lines) {
        l.decision = ans[l.id] === "Talk to the prescriber" ? "hold" : dec[l.id];
        if (l.check) l.check.answer = ans[l.id];
        if (l.decision === "owe") {
          d.seq += 1;
          d.owed.push({
            id: `o${d.seq}`,
            pt: r.pt,
            med: l.med,
            group: l.shelf === "out" ? "out" : "shelf",
            since: "today",
          });
        }
      }
      r.stage = held ? "queried" : r.lines.some((l) => l.decision === "give") ? "ready" : "done";
      if (r.stage === "done") {
        r.doneAt = NOW.time;
        r.by = "Nothing given: every line owed";
      }
    });
    say(
      held
        ? `${rx.id} is held for the prescriber`
        : giving.length
          ? `${rx.id} is ready to hand over`
          : `${rx.id}: every line is owed`,
    );
    onClose();
  };
  const advance = (words: string) => {
    mut((d) => {
      const r = d.rx.find((x) => x.id === rx.id)!;
      r.stage = "to_review";
      for (const l of r.lines) if (l.decision === "hold") l.decision = undefined;
    });
    say(words);
    onClose();
  };

  const I = (C: typeof ClockIcon) => <C {...ICON} className="size-3.5" />;
  const none = (words: string) => ({ value: words, none: true });
  const details: { icon: ReactNode; label: string; value: ReactNode; none?: boolean }[] = [
    { icon: I(FileTextIcon), label: "Prescription", value: <Code>{rx.id}</Code> },
    { icon: I(HashIcon), label: "Hospital no.", value: <Code>{p.no}</Code> },
    { icon: I(UserIcon), label: "Patient", value: p.who },
    { icon: I(BuildingIcon), label: "From", value: <Chip>{rx.from}</Chip> },
    {
      icon: I(ListOrderedIcon),
      label: "Lane",
      value: <Chip>{rx.lane === "first" ? "Review first" : "Standard"}</Chip>,
    },
    {
      icon: I(FlagIcon),
      label: "Why first",
      ...(rx.why.length
        ? { value: rx.why.map((w) => <Chip key={w}>{w}</Chip>) }
        : none("No reason: standard lane")),
    },
    { icon: I(ClockIcon), label: "Waiting", value: `${rx.waited} min` },
    { icon: I(WalletIcon), label: "Payment", value: rx.payment },
    { icon: I(ShieldAlertIcon), label: "Allergies", ...none("Not recorded") },
    { icon: I(PackageIcon), label: "Shelf", value: shelfWords(rx) },
  ];
  const activity: { at: string; what: string; who?: string }[] = [
    {
      at: rx.waited ? `${rx.waited} min ago` : "Just now",
      what: `Written in ${rx.from}`,
      who: "Prescriber",
    },
    ...(rx.stage === "queried"
      ? [{ at: "Today", what: "Queried: held for the prescriber" }]
      : rx.stage === "awaiting_cosign"
        ? [{ at: "Today", what: "Waiting for a senior to co-sign" }]
        : []),
    ...(rx.stage === "ready"
      ? [{ at: "Today", what: "Every line decided: ready to collect" }]
      : []),
    ...(rx.doneAt
      ? [
          {
            at: rx.doneAt,
            what: rx.witness ? `Handed over, witnessed by ${rx.witness}` : "Handed over",
            who: rx.by,
          },
        ]
      : []),
  ];
  const [tab, setTab] = useState<"lines" | "activity">("lines");
  const submit = editable
    ? "Save the decisions"
    : rx.stage === "ready"
      ? "Go to the hand-over"
      : null;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="-mt-2 flex flex-wrap items-center gap-2">
        <Button
          size="s"
          tone="ghost"
          icon={<ArrowLeftIcon {...ICON} className="size-3.5" />}
          onClick={onClose}
        >
          {back}
        </Button>
        <span className="text-cap text-tk-ink-3">/</span>
        <span className="text-cap text-tk-ink-2">
          <Code>{rx.id}</Code>
        </span>
      </div>

      <header className="border-tk-line flex flex-wrap items-center gap-x-4 gap-y-3 border-b pb-5">
        <Avatar name={p.name} size="l" />
        <span className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
          <h2 className="text-head text-tk-ink m-0 font-semibold">{p.name}</h2>
          <span className="text-ui text-tk-ink-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Prescription <Code>{rx.id}</Code>
            </span>
            <span className="text-tk-ink-3">·</span>
            <span>
              {rx.lines.length} {rx.lines.length === 1 ? "line" : "lines"}
            </span>
            <span className="text-tk-ink-3">·</span>
            <span>from {rx.from}</span>
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Tag state={STAGE_TAG[rx.stage]}>{STAGE_WORD[rx.stage]}</Tag>
          {rx.lane === "first" ? <Label>Review first</Label> : null}
        </span>
      </header>

      {rx.stage === "queried" ? (
        <Banner
          title="Queried: held for the prescriber"
          action={
            <Button
              size="s"
              onClick={() => advance(`${rx.id}: the prescriber answered; back in To review`)}
            >
              Demo: the prescriber answers
            </Button>
          }
        >
          The query was sent from the line. The lines open again when the prescriber answers.
        </Banner>
      ) : rx.stage === "awaiting_cosign" ? (
        <Banner
          title="Awaiting co-sign"
          action={
            <Button size="s" onClick={() => advance(`${rx.id}: co-signed; back in To review`)}>
              Demo: the senior co-signs
            </Button>
          }
        >
          The prescriber overrode a stop, so a senior co-signs before this can be supplied.
        </Banner>
      ) : null}

      <div className="grid items-start gap-6 @5xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
        <aside
          aria-label="About this prescription"
          className="border-tk-line flex min-w-0 flex-col gap-6 @5xl:border-r @5xl:pr-6"
        >
          <section className="flex flex-col gap-2">
            <h3 className="text-ui text-tk-ink m-0 font-semibold">Record details</h3>
            <Details label="Prescription details" items={details} />
          </section>
        </aside>
        <div className="flex min-w-0 flex-col gap-5">
          <div
            role="group"
            aria-label="Record views"
            className="border-tk-line -mt-1 flex flex-wrap items-end gap-x-1 border-b"
          >
            {(
              [
                ["lines", "Lines and checks", rx.lines.length],
                ["activity", "Activity", activity.length],
              ] as const
            ).map(([k, label, n]) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => setTab(k)}
                className={cx(
                  "text-ui ease-tk -mb-px inline-flex min-h-9 items-center gap-1.5 border-b-2 px-2 transition-colors duration-150 motion-reduce:transition-none",
                  tab === k
                    ? "border-tk-ink text-tk-ink font-medium"
                    : "text-tk-ink-2 hover:text-tk-ink border-transparent",
                  FOCUS,
                )}
              >
                {label}
                <span className={cx("text-cap text-tk-ink-3 px-1", NUM)}>{n}</span>
              </button>
            ))}
          </div>
          {tab === "lines" ? (
            <>
              <Panel
                title="Lines"
                count={rx.lines.length}
                aside="Give, owe or hold each one. Directions and dose are not shown in this demo."
              >
                <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                  {rx.lines.map((l) => (
                    <LineRow
                      key={l.id}
                      l={l}
                      value={dec[l.id]}
                      editable={editable}
                      onChange={(v) => setDec((x) => ({ ...x, [l.id]: v }))}
                    />
                  ))}
                </ul>
              </Panel>

              <Panel
                title="Checks before hand-over"
                count={checks.length}
                aside="What the prescriber was warned about. Answer each one on a line you are giving."
              >
                {checks.length ? (
                  <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                    {checks.map((l) => (
                      <li key={l.id} className="flex flex-col gap-2 px-3 py-3">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StatusTag tone="caution">
                            {l.check!.level === "stop" ? "Stop" : "Check"}
                          </StatusTag>
                          <span className="text-ui text-tk-ink font-medium">{medName(l.med)}</span>
                          <span className="text-cap text-tk-ink-2">{l.check!.title}</span>
                        </span>
                        <span className="text-cap text-tk-ink-3">
                          Prescriber saw it and answered: {l.check!.prescriber}
                        </span>
                        {editable ? (
                          <RadioGroup
                            label={`Answer the check on ${medName(l.med)}`}
                            value={ans[l.id] ?? null}
                            onChange={(v) => setAns((x) => ({ ...x, [l.id]: v }))}
                            options={[
                              ...CHECK_REASONS.map((r) => ({
                                value: `Checked: ${r}`,
                                label: `Checked, give it: ${r}`,
                                disabledReason:
                                  l.check!.level === "stop"
                                    ? "A stop is given only when the prescriber confirms."
                                    : undefined,
                              })),
                              { value: "Prescriber confirmed", label: "Prescriber confirmed" },
                              {
                                value: "Talk to the prescriber",
                                label: "Talk to the prescriber",
                                note: "The line is held until they answer.",
                              },
                            ]}
                          />
                        ) : (
                          <span className="text-ui text-tk-ink-2">
                            {ans[l.id] ?? "Not answered yet"}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Quiet>No checks were raised when this was prescribed.</Quiet>
                )}
              </Panel>
            </>
          ) : (
            <section className="flex flex-col gap-2 px-1">
              <h3 className="sr-only">Activity</h3>
              <ol className="m-0 flex list-none flex-col p-0">
                {activity.map((a, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex flex-col items-center">
                      <span className="bg-tk-ink-3 mt-1.5 size-1.5 shrink-0 rounded-full" />
                      {i < activity.length - 1 ? (
                        <span className="bg-tk-line my-1 w-px flex-1" />
                      ) : null}
                    </span>
                    <span className="flex min-w-0 flex-col pb-3">
                      <span className="text-ui text-tk-ink">{a.what}</span>
                      <span className="text-cap text-tk-ink-3">
                        {a.who ? `${a.who} · ` : ""}
                        {a.at}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {submit ? (
            <div className="border-tk-line bg-tk-surface sticky bottom-0 z-10 -mx-3 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t px-3 py-3">
              <span className="text-cap text-tk-ink-2 mr-auto min-w-0 basis-60">
                {editable
                  ? (missing ?? "Every line has an outcome. Saving sends it on.")
                  : "Every line is decided. The patient collects at the window."}
              </span>
              <Button onClick={onClose}>Back to {back}</Button>
              <Button
                tone="primary"
                disabledReason={editable ? missing : undefined}
                onClick={editable ? save : onHand}
              >
                {submit}
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function LineRow({
  l,
  value,
  editable,
  onChange,
}: {
  l: RxLine;
  value: Decision | undefined;
  editable: boolean;
  onChange: (v: Decision) => void;
}) {
  return (
    <li className="hover:bg-tk-hover ease-tk flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 transition-colors duration-100 motion-reduce:transition-none">
      <span className="flex min-w-0 flex-1 basis-48 flex-col">
        <MedName id={l.med} />
        <span className="text-cap text-tk-ink-3">
          {l.shelf === "on" ? "On the shelf here" : "Not on the shelf here"}
        </span>
      </span>
      {editable ? (
        <Segments
          label={`Decision for ${medName(l.med)}`}
          value={value ?? ("" as Decision)}
          onChange={onChange}
          options={[
            { value: "give", label: "Give" },
            { value: "owe", label: "Owe" },
            { value: "hold", label: "Hold" },
          ]}
        />
      ) : (
        <Tag state={value === "give" ? "live" : value ? "doing" : "todo"}>
          {value === "give"
            ? "Give"
            : value === "owe"
              ? "Owed"
              : value === "hold"
                ? "Held"
                : "No decision yet"}
        </Tag>
      )}
    </li>
  );
}

function HandOverDialog({ rx, onClose }: { rx: Rx; onClose: () => void }) {
  const { mut, say, me } = usePharm();
  const p = PTS[rx.pt]!;
  const giving = rx.lines.filter((l) => l.decision === "give");
  const controlled = giving.filter((l) => med(l.med).controlled);
  const [checked, setChecked] = useState(false);
  const [witness, setWitness] = useState<string | null>(null);
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Hand over to ${p.name}?`}
      description="The hand-over is recorded against your name. Stock comes off the shelf when you record it."
      submit="Record the hand-over"
      missing={
        !checked
          ? "Check the patient's identity first"
          : controlled.length && !witness
            ? "A controlled medicine needs a witness"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const r = d.rx.find((x) => x.id === rx.id)!;
          r.stage = "done";
          r.doneAt = NOW.time;
          r.by = me;
          r.witness = witness ?? undefined;
          d.seq += 1;
          d.audit.unshift({
            id: `a${d.seq}`,
            at: NOW.time,
            today: true,
            who: me,
            cat: controlled.length ? "Controlled drug" : "Stock movement",
            action: "Handed over",
            details: `${rx.id} · ${giving.map((l) => medName(l.med)).join(", ")} · ${p.name}`,
            witness,
            tags: witness?.endsWith("(paper)") ? ["paper witness"] : [],
            correctable: true,
          });
        });
        say(`Handed over to ${p.name} at ${NOW.time}`);
        onClose();
      }}
    >
      <Props
        items={[
          { label: "Patient", value: `${p.name} · ${p.who}` },
          { label: "Hospital no.", value: <Code>{p.no}</Code> },
          { label: "Prescription", value: <Code>{rx.id}</Code> },
          {
            label: "Giving",
            value: (
              <span className="flex flex-col gap-0.5">
                {giving.map((l) => (
                  <MedName key={l.id} id={l.med} />
                ))}
              </span>
            ),
          },
        ]}
      />
      <Checkbox
        label="Identity checked: the name and the hospital number match the person at the window"
        checked={checked}
        onChange={(e) => setChecked(e.target.checked)}
      />
      {controlled.length ? (
        <WitnessStep
          what={`${controlled.map((l) => medName(l.med)).join(", ")} · ${p.name}`}
          value={witness}
          onChange={setWitness}
        />
      ) : null}
    </FormDialog>
  );
}
