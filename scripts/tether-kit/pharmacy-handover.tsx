/**
 * Shift handover (real workspace: /pharmacy/controls/handover). The outgoing shift prepares; the incoming shift counts
 * the controlled and high-risk lines blind, the book figure hidden until each count is locked; every difference gets
 * a reason, and a controlled line's difference gets a case in Investigations; the incoming shift goes through each open
 * item; both sign. The draft stays in the desk while the reader moves between pages.
 *
 * Counts are in units. No dose, strength or range appears. People, counts and items are invented sample data.
 */
import type { Handover, HandoverDraft, PharmState, PlaceId } from "./pharmacy-data";
import type { ReactNode } from "react";
import { Fragment, useState } from "react";
import { ChevronRightIcon, PlusIcon, XIcon } from "lucide-react";

import {
  Banner,
  Button,
  Checkbox,
  cx,
  FOCUS,
  ICON,
  Input,
  Label,
  NUM,
  NumberInput,
  RadioGroup,
  RollNumber,
  Stepper,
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
} from "./desk-frame";
import { medName, NOW, placeName, STAFF, STAGE_WORD } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { Flag } from "./pharmacy-flags";
import { INFO } from "./pharmacy-med-info";
import { Blurred, MedName, ptLine } from "./pharmacy-parts";

/* ─── What is counted and what is handed over ───────────────────────────────────────────────────────── */

type LineKind = "Controlled register" | "High-risk" | "Spot check";
interface CountLine {
  key: string;
  med: string;
  expected: number;
  kind: LineKind;
}
/** Lines the in-charge chose to count at every handover, besides the controlled and high-risk ones (sample). */
const SPOT: Partial<Record<PlaceId, string[]>> = {
  disp: ["d"],
  store: ["d"],
  wardA: ["d"],
  wardB: ["d"],
};

function countLines(s: PharmState): CountLine[] {
  const here = s.station;
  const out: CountLine[] = s.registers
    .filter((r) => r.place === here)
    .map((r) => ({ key: r.id, med: r.med, expected: r.balance, kind: "Controlled register" }));
  const flagsOf = (id: string) => s.lines.edits[id]?.flags ?? INFO[id]?.flags ?? [];
  const onHand = (id: string) =>
    s.batches
      .filter((b) => b.med === id && b.place === here && !b.recalled)
      .reduce((a, b) => a + b.units, 0);
  const stocked = [...new Set(s.batches.filter((b) => b.place === here).map((b) => b.med))];
  const add = (id: string, kind: LineKind, key: string) => {
    if (!out.some((l) => l.med === id)) out.push({ key, med: id, expected: onHand(id), kind });
  };
  for (const id of stocked) if (flagsOf(id).includes("high")) add(id, "High-risk", `hr-${id}`);
  for (const id of SPOT[here] ?? []) if (stocked.includes(id)) add(id, "Spot check", `sp-${id}`);
  return out;
}

interface OpenItem {
  key: string;
  group: string;
  title: string;
  note: string;
}
function openItems(s: PharmState, extra: readonly string[]): OpenItem[] {
  const here = s.station;
  const name = placeName(here);
  const out: OpenItem[] = [];
  const push = (group: string, id: string, title: string, note: string) =>
    out.push({ key: `${group}:${id}`, group, title, note });
  if (here === "disp") {
    for (const r of s.rx.filter((x) => x.stage !== "done"))
      push(
        "Prescriptions not finished",
        r.id,
        `${ptLine(r.pt)} · ${r.id}`,
        [STAGE_WORD[r.stage], `${r.lines.length} lines`, ...r.why].join(" · "),
      );
    for (const o of s.owed.filter((x) => !x.closed))
      push(
        "Owed to patients",
        o.id,
        `${ptLine(o.pt)} · ${medName(o.med)}`,
        `Owed since ${o.since}${o.told ? ` · ${o.told}` : ""}`,
      );
  }
  for (const f of s.fridges.filter((x) => x.place === name && x.excursion && !x.excursion.acted))
    push(
      "Fridge alerts",
      f.id,
      `${f.name}: out of range`,
      `Logged ${f.excursion!.at} · no action recorded`,
    );
  for (const r of s.reqs.filter(
    (x) => x.state !== "confirmed" && (here === "store" || x.from === here),
  ))
    push(
      "Requisitions",
      r.id,
      here === "store" ? `${r.id} from ${placeName(r.from)}` : `${r.id} to the main store`,
      [
        r.state === "raised" ? `Raised ${r.raised}, not sent yet` : `On the way since ${r.sent}`,
        r.urgent ? "urgent" : "",
        r.lines.map((l) => medName(l.med)).join(", "),
      ]
        .filter(Boolean)
        .join(" · "),
    );
  if (here === "store")
    for (const v of s.deliveries.filter((x) => x.state === "counting"))
      push(
        "Deliveries",
        v.id,
        `${v.note} · ${v.supplier}`,
        `Arrived ${v.arrived} · not counted yet`,
      );
  const regs = s.registers.filter((r) => r.place === here).map((r) => r.id);
  for (const f of s.flags.filter((x) => !x.closed && x.register && regs.includes(x.register)))
    push("Controlled drugs to fix", f.id, f.title, f.meta);
  for (const c of s.cases.filter((x) => x.status !== "closed" && x.title.includes(name)))
    push("Open cases", c.id, `${c.id} · ${c.title}`, `${c.owner ?? "Not assigned"} · ${c.due}`);
  extra.forEach((t, i) =>
    push("Added by the outgoing shift", String(i), t, "Written at this handover"),
  );
  return out;
}

/* ─── The draft and its steps ───────────────────────────────────────────────────────────────────────── */

const TRAY = {
  intact: "Seal intact: number matches the book",
  resealed: "Opened and resealed: new seal number below",
  none: "No emergency tray at this station",
} as const;
const NOT_KNOWN = "Not known";
const REASONS = [
  "Given but not entered in the book",
  "Received but not entered",
  "Broken or spilt, not recorded",
  "Moved to another place, not recorded",
  NOT_KNOWN,
];
const LATE_WHY = [
  "Busy with patients at the counter",
  "The next shift arrived late",
  "Other: said in the notes",
];
const MISS_REASONS = [
  "Done on paper: paper sheet attached",
  "Same person covered both shifts",
  "Not done: reported to the in-charge",
];
const STEPS = [
  { n: 1, label: "Prepare", who: "out" },
  { n: 2, label: "Blind count", who: "both" },
  { n: 3, label: "Differences", who: "both" },
  { n: 4, label: "Open items", who: "in" },
  { n: 5, label: "Sign", who: "both" },
] as const;
const DUE = "17:00";
const LATE_AT = "17:25";

const blank = (): HandoverDraft => ({
  step: 1,
  to: "",
  keys: false,
  tray: null,
  sealNo: "",
  notes: "",
  extra: [],
  counts: {},
  seen: [],
  readNotes: false,
});
type Count = HandoverDraft["counts"][string];
const final = (x: Count | undefined) => x?.recount ?? x?.first;
const diffWord = (n: number) => (n < 0 ? `${-n} short` : `${n} over`);

/** Everything the page needs to know about the draft, worked out once. */
function work(s: PharmState, dr: HandoverDraft) {
  const lines = countLines(s);
  const items = openItems(s, dr.extra);
  const locked = lines.filter((l) => dr.counts[l.key]?.first != null);
  const diffs = locked.filter((l) => final(dr.counts[l.key]) !== l.expected);
  const explained = (l: CountLine) => {
    const x = dr.counts[l.key]!;
    if (!x.reason) return false;
    if (x.reason === NOT_KNOWN && (x.note ?? "").trim().length < 3) return false;
    return l.kind !== "Controlled register" || !!x.caseId;
  };
  const seenN = items.filter((i) => dr.seen.includes(i.key)).length;
  const miss1 = !dr.to
    ? "Choose who is taking over"
    : !dr.keys
      ? "Hand over the keys"
      : !dr.tray
        ? "Say how the emergency tray is"
        : dr.tray === TRAY.resealed && !dr.sealNo.trim()
          ? "Type the new seal number"
          : undefined;
  const miss2 =
    locked.length < lines.length
      ? `Lock ${lines.length - locked.length} more ${lines.length - locked.length === 1 ? "count" : "counts"}`
      : undefined;
  const lack = (l: CountLine) => {
    const x = dr.counts[l.key]!;
    if (!x.reason) return "Give a reason for each difference";
    if (x.reason === NOT_KNOWN && (x.note ?? "").trim().length < 3)
      return "Write a note for each difference not known";
    return "Open a case for each controlled line that does not match";
  };
  const open3 = diffs.filter((l) => !explained(l));
  const miss3 = miss2 ?? (open3.length ? lack(open3[0]!) : undefined);
  const miss4 =
    seenN < items.length
      ? `Tick ${items.length - seenN} more ${items.length - seenN === 1 ? "item" : "items"}`
      : dr.notes.trim() && !dr.readNotes
        ? "Confirm the notes were read"
        : undefined;
  const miss5 = dr.late && !dr.lateWhy ? "Say why the handover is late" : undefined;
  const missing = [miss1, miss2, miss3, miss4, miss5];
  return { lines, items, locked, diffs, seenN, missing, explained };
}
type Work = ReturnType<typeof work>;

function useDraft() {
  const desk = usePharm();
  const dr = desk.s.handoverDraft ?? blank();
  const edit = (fn: (x: HandoverDraft) => void) =>
    desk.mut((d) => {
      d.handoverDraft ??= blank();
      fn(d.handoverDraft);
    });
  return { ...desk, dr, edit, w: work(desk.s, dr) };
}

/* ─── The page ──────────────────────────────────────────────────────────────────────────────────────── */

export function HandoverPage() {
  const { s, mut, say, inCharge, dr, edit, w } = useDraft();
  const [explain, setExplain] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [discard, setDiscard] = useState(false);
  const station = placeName(s.station);
  const started = !!s.handoverDraft;
  const missed = s.handovers.filter((h) => h.result === "missed" && !h.explained);
  const log = inCharge ? s.handovers : s.handovers.filter((h) => h.place === s.station);
  const notMatching = log.filter((h) => h.result === "open").length;
  const last = s.handovers.find((h) => h.place === s.station && h.result !== "missed");
  const firstOpen = w.missing.findIndex(Boolean);
  const stepNow = dr.signedOut ? 5 : dr.step;
  const askExplain = (id: string) => {
    setWhy(null);
    setNote("");
    setExplain(id);
  };
  const state: ReactNode = dr.signedOut ? (
    <Tag state="live">Waiting for {dr.to} to sign</Tag>
  ) : started ? (
    <Tag state="doing">Draft · step {stepNow} of 5</Tag>
  ) : (
    <Tag>Not started</Tag>
  );

  return (
    <>
      <Panel title="At a glance" aside={`${station} · day shift to night shift`}>
        <div className="py-3">
          <Figures
            label="Handover at a glance"
            items={[
              {
                label: "This handover",
                value: dr.signedOut
                  ? "Signed once"
                  : started
                    ? `Step ${stepNow} of 5`
                    : "Not started",
                note: dr.late ? `Late: due ${DUE}` : `Due ${DUE}`,
              },
              {
                label: "Lines to count blind",
                value: String(w.lines.length),
                note: w.lines.length
                  ? `${w.lines.filter((l) => l.kind === "Controlled register").length} controlled · ${
                      w.lines.filter((l) => l.kind !== "Controlled register").length
                    } other`
                  : "Keys only",
              },
              {
                label: "Open items to hand over",
                value: String(w.items.length),
                note: `${new Set(w.items.map((i) => i.group)).size} kinds`,
              },
              inCharge
                ? {
                    label: "Missed, not explained",
                    value: String(missed.length),
                    note: missed.length ? "All stations" : "None",
                  }
                : {
                    label: "Not matching in the log",
                    value: String(notMatching),
                    note: notMatching ? "Each has a reason or a case" : "Every count matched",
                  },
            ]}
          />
        </div>
      </Panel>

      <Panel
        title="This shift's handover"
        aside={`Due ${DUE} · count, keys and open items, signed by both shifts`}
        actions={
          <>
            {state}
            {dr.late ? <Tag>Late · due {DUE}</Tag> : null}
            {!dr.late && !dr.signedOut ? (
              <Button size="s" tone="ghost" onClick={() => edit((x) => (x.late = true))}>
                Demo: it is {LATE_AT}
              </Button>
            ) : null}
          </>
        }
      >
        {!started ? (
          <div className="flex flex-wrap items-center gap-3 px-3 py-3">
            <p className="text-ui text-tk-ink-2 m-0 max-w-[60ch] min-w-0 flex-1 basis-72">
              Five steps. You prepare, the person taking over counts {w.lines.length}{" "}
              {w.lines.length === 1 ? "line" : "lines"} blind, you explain any difference together,
              they go through {w.items.length} open items, and you both sign.
              {last ? (
                <span className="text-tk-ink-3 block pt-1">
                  Last handover here: {last.at}, {last.from} → {last.to}.
                </span>
              ) : null}
            </p>
            <Button size="s" tone="primary" onClick={() => edit(() => {})}>
              Start the handover
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-3 py-3">
            {dr.late ? (
              <Banner title={`Late: the handover was due at ${DUE}.`}>
                It is still done in full. The record keeps the time it was signed and the reason.
              </Banner>
            ) : null}
            <Stepper
              label="Handover steps"
              onGo={(id) => {
                const n = Number(id);
                if (dr.signedOut) return;
                if (firstOpen === -1 || n <= firstOpen + 1) edit((x) => (x.step = n));
              }}
              steps={STEPS.map((st, i) => ({
                id: String(st.n),
                label: st.label,
                state:
                  stepNow === st.n
                    ? "current"
                    : !w.missing[i] && (i < 4 || dr.signedOut)
                      ? "done"
                      : "todo",
                note: stepNote(st.n, w, dr),
              }))}
            />
          </div>
        )}
      </Panel>

      {started ? (
        <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,19rem)]">
          <StepPanel onDiscard={() => setDiscard(true)} />
          <Sheet />
        </div>
      ) : null}

      {inCharge ? (
        <Panel
          title="To act on, all stations"
          count={missed.length}
          aside="Closed by a signed explanation, never deleted."
        >
          {missed.length ? (
            <Lines label="To act on">
              {missed.map((h, i) => (
                <Line
                  key={h.id}
                  title={`No handover recorded: ${placeName(h.place)} at ${h.at}`}
                  note="Nobody signed one shift over to the next: the count, the keys and the seal are unaccounted for"
                  tags={<Tag>Missed</Tag>}
                  action={
                    <Button
                      size="s"
                      tone={i ? "secondary" : "primary"}
                      onClick={() => askExplain(h.id)}
                    >
                      Explain
                    </Button>
                  }
                />
              ))}
            </Lines>
          ) : (
            <Quiet>Every handover done and explained.</Quiet>
          )}
        </Panel>
      ) : null}

      <History
        log={log}
        title={inCharge ? "Handover log" : `Handover log · ${station}`}
        onExplain={inCharge ? askExplain : undefined}
      />

      <FormDialog
        open={!!explain}
        onClose={() => setExplain(null)}
        title="Missed handover"
        description="The missed slot stays in the history with this explanation and your name."
        submit="Save"
        missing={
          !why
            ? "Choose what happened"
            : why.startsWith("Not done") && note.trim().length < 3
              ? "Write a note (required)"
              : undefined
        }
        onSubmit={() => {
          mut((d) => {
            d.handovers.find((h) => h.id === explain)!.explained = note.trim()
              ? `${why!}: ${note.trim()}`
              : why!;
          });
          say("Recorded.");
          setExplain(null);
        }}
      >
        <Sub>What happened</Sub>
        <RadioGroup
          label="What happened"
          value={why}
          onChange={setWhy}
          options={MISS_REASONS.map((x) => ({ value: x, label: x }))}
        />
        <TextField
          label="Note"
          optional={!why?.startsWith("Not done")}
          value={note}
          onChange={setNote}
          rows={2}
        />
      </FormDialog>

      <FormDialog
        open={discard}
        onClose={() => setDiscard(false)}
        title="Discard this handover draft?"
        description="Nothing was signed, so nothing goes in the log. Counts typed so far are cleared."
        submit="Discard the draft"
        onSubmit={() => {
          mut((d) => {
            delete d.handoverDraft;
          });
          setDiscard(false);
          say("Draft discarded.");
        }}
      >
        <Inset>
          {station} · {w.locked.length} of {w.lines.length} counts locked · {w.seenN} of{" "}
          {w.items.length} items ticked
        </Inset>
      </FormDialog>
    </>
  );
}

function stepNote(n: number, w: Work, dr: HandoverDraft): string | undefined {
  if (n === 2) return `${w.locked.length} of ${w.lines.length} locked`;
  if (n === 3)
    return w.locked.length < w.lines.length
      ? "After the count"
      : w.diffs.length
        ? w.diffs.every(w.explained)
          ? `${w.diffs.length} explained`
          : `${w.diffs.filter((l) => !w.explained(l)).length} to explain`
        : "None";
  if (n === 4) return `${w.seenN} of ${w.items.length} ticked`;
  if (n === 5) return dr.signedOut ? "1 of 2 signed" : "0 of 2 signed";
  return dr.to ? `To ${dr.to}` : undefined;
}

/** A flat strip of figures, as on Set-up's rules. */
function Figures({
  label,
  items,
}: {
  label: string;
  items: { label: string; value: string; note: string }[];
}) {
  return (
    <dl
      aria-label={label}
      className="divide-tk-line m-0 grid grid-cols-2 gap-y-2 @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:grid-cols-none @3xl:divide-x"
    >
      {items.map((t) => (
        <div key={t.label} className="flex min-w-0 flex-col gap-1 px-3 py-1.5">
          <dt className="text-cap text-tk-ink-3">{t.label}</dt>
          <dd className="m-0">
            {/^\d+$/.test(t.value) ? (
              <RollNumber value={t.value} className="text-head text-tk-ink font-semibold" />
            ) : (
              <span className="text-head text-tk-ink font-semibold">{t.value}</span>
            )}
          </dd>
          <dd className="text-cap text-tk-ink-3 m-0">{t.note}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ─── The step being worked on ──────────────────────────────────────────────────────────────────────── */

function StepPanel({ onDiscard }: { onDiscard: () => void }) {
  const { me, dr, edit, w } = useDraft();
  const n = dr.signedOut ? 5 : dr.step;
  const def = STEPS[n - 1]!;
  const miss = w.missing[n - 1];
  const who =
    def.who === "out"
      ? `Done by ${me}, handing over`
      : def.who === "in"
        ? `Done by ${dr.to || "the person taking over"}, taking over`
        : `${me} and ${dr.to || "the person taking over"}, together`;
  return (
    <Panel
      title={`${n} · ${def.label}`}
      aside={who}
      actions={
        dr.signedOut ? null : (
          <Button size="s" tone="ghost" onClick={onDiscard}>
            Discard the draft
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4 px-3 py-3">
        {n === 1 ? <StepPrepare /> : null}
        {n === 2 ? <StepCount /> : null}
        {n === 3 ? <StepDiffs /> : null}
        {n === 4 ? <StepItems /> : null}
        {n === 5 ? <StepSign /> : null}
      </div>
      {n < 5 ? (
        <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-3 py-2">
          {n > 1 ? (
            <Button size="s" onClick={() => edit((x) => (x.step = n - 1))}>
              Back
            </Button>
          ) : null}
          <span className="text-cap text-tk-ink-3 ml-auto">{miss ?? "Done"}</span>
          <Button
            size="s"
            tone="primary"
            disabledReason={miss}
            onClick={() => edit((x) => (x.step = n + 1))}
          >
            Next: {STEPS[n]!.label}
          </Button>
        </div>
      ) : null}
    </Panel>
  );
}

function StepPrepare() {
  const { me, dr, edit } = useDraft();
  const [item, setItem] = useState("");
  const addItem = () => {
    const t = item.trim();
    if (t.length < 3) return;
    edit((x) => x.extra.push(t));
    setItem("");
  };
  return (
    <>
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Sub aside={`Handing over: ${me}`}>Who takes over</Sub>
          <PickField
            label={`Taking over: staff on duty from ${DUE}`}
            hint="From the duty roster. Someone not on duty at that time can't take over."
            value={dr.to}
            onChange={(v) => edit((x) => (x.to = v))}
            placeholder="Choose who is taking over"
            options={STAFF.filter((p) => p.name !== me && p.role !== "Nurse in-charge").map(
              (p) => ({
                value: p.name,
                label: `${p.name} · ${p.role}`,
              }),
            )}
          />
          <Sub>Keys</Sub>
          <Checkbox
            label="Controlled-drugs cupboard key handed over"
            note="The key goes from hand to hand, never left on the counter."
            checked={dr.keys}
            onChange={(e) => edit((x) => (x.keys = e.target.checked))}
          />
        </div>
        <div className="flex flex-col gap-3">
          <Sub>Emergency tray</Sub>
          <RadioGroup
            label="Emergency tray"
            value={dr.tray}
            onChange={(v) => edit((x) => (x.tray = v))}
            options={Object.values(TRAY).map((v) => ({ value: v, label: v }))}
          />
          {dr.tray === TRAY.resealed ? (
            <TextField
              label="New seal number"
              value={dr.sealNo}
              onChange={(v) => edit((x) => (x.sealNo = v))}
              placeholder="As printed on the seal"
            />
          ) : null}
        </div>
      </div>
      <div className="border-tk-line flex flex-col gap-3 border-t pt-4">
        <Sub aside="The next shift reads these and ticks that they did.">
          Notes for the next shift
        </Sub>
        <TextField
          label="Notes"
          optional
          value={dr.notes}
          onChange={(v) => edit((x) => (x.notes = v))}
          rows={3}
          placeholder="Anything they need to know: a delivery expected, a ward that called, a patient coming back"
        />
        <Sub aside="Open items are gathered from the desk; add anything else to hand over.">
          Add an open item
        </Sub>
        <div className="flex flex-wrap items-end gap-2">
          <span className="min-w-0 flex-1 basis-60">
            <Input
              aria-label="Open item to add"
              value={item}
              placeholder="e.g. Ward 6 Surgical will collect a top-up at 19:00"
              onChange={(e) => setItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addItem();
              }}
            />
          </span>
          <Button
            size="s"
            icon={<PlusIcon {...ICON} className="size-3.5" />}
            disabledReason={item.trim().length < 3 ? "Type the item first" : undefined}
            onClick={addItem}
          >
            Add
          </Button>
        </div>
        {dr.extra.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {dr.extra.map((t, i) => (
              <li key={`${t}-${i}`} className="text-ui text-tk-ink flex items-center gap-2">
                <span className="min-w-0 flex-1">{t}</span>
                <button
                  type="button"
                  aria-label={`Remove: ${t}`}
                  onClick={() =>
                    edit((x) => {
                      x.extra.splice(i, 1);
                      x.seen = x.seen.filter((k) => !k.startsWith("Added by the outgoing shift:"));
                    })
                  }
                  className={cx(
                    "rounded-ctl text-tk-ink-3 hover:bg-tk-hover hover:text-tk-ink inline-flex size-7 items-center justify-center",
                    FOCUS,
                  )}
                >
                  <XIcon {...ICON} className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}

function StepCount() {
  const { dr, w } = useDraft();
  if (!w.lines.length)
    return (
      <p className="text-ui text-tk-ink-2 m-0">Keys only: nothing is counted at this station.</p>
    );
  return (
    <>
      <p className="text-ui text-tk-ink-2 m-0 max-w-[65ch]">
        {dr.to || "The person taking over"} counts each line and locks the count. The book figure
        stays hidden until the count is locked, so nobody counts towards it.
      </p>
      <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
        {w.lines.map((l) => (
          <CountRow key={l.key} line={l} />
        ))}
      </ul>
    </>
  );
}

function CountRow({ line: l }: { line: CountLine }) {
  const { dr, edit } = useDraft();
  const x = dr.counts[l.key];
  const locked = x?.first != null;
  const recounting = locked && x!.first !== l.expected && x!.recount == null;
  const f = final(x);
  const typed = x?.typed ?? "";
  const set = (fn: (c: Count) => void) =>
    edit((d) => {
      d.counts[l.key] ??= { typed: "" };
      fn(d.counts[l.key]!);
    });
  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-ui flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
          <MedName id={l.med} />
          <span className="text-cap text-tk-ink-3">
            {l.kind === "Spot check" ? "Spot check, chosen by the in-charge (sample)" : l.kind}
          </span>
        </span>
        {!locked ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="w-40">
              <NumberInput
                label={`Counted, ${medName(l.med)}`}
                value={typed}
                onChange={(v) => set((c) => (c.typed = v))}
                unit="units"
                min={0}
              />
            </span>
            <Button
              size="s"
              disabledReason={typed.trim() === "" ? "Type the count first" : undefined}
              onClick={() => set((c) => (c.first = Number(c.typed)))}
            >
              Lock count
            </Button>
          </span>
        ) : (
          <span className={cx("text-ui text-tk-ink", NUM)}>
            Counted <b className="font-semibold">{x!.first}</b>
            {x!.recount != null ? (
              <>
                {" "}
                · recount <b className="font-semibold">{x!.recount}</b>
              </>
            ) : null}
          </span>
        )}
        <span className={cx("text-ui text-tk-ink-2 flex w-28 items-center gap-1", NUM)}>
          Book <Blurred text={String(l.expected)} shown={locked} />
        </span>
        <span className="flex w-28">
          {locked ? (
            f === l.expected ? (
              <Flag tone="ok">Matches</Flag>
            ) : (
              <Flag tone="caution">{diffWord(f! - l.expected)}</Flag>
            )
          ) : (
            <span className="text-cap text-tk-ink-3">Not counted</span>
          )}
        </span>
      </div>
      {recounting ? (
        <div className="bg-tk-sunk rounded-ctl flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="text-cap text-tk-ink-2 min-w-0 flex-1 basis-56">
            Not matching. Count once more together; both counts stay on the record.
          </span>
          <span className="w-40">
            <NumberInput
              label={`Recount, ${medName(l.med)}`}
              value={x!.retyped ?? ""}
              onChange={(v) => set((c) => (c.retyped = v))}
              unit="units"
              min={0}
            />
          </span>
          <Button
            size="s"
            disabledReason={(x!.retyped ?? "").trim() === "" ? "Type the recount" : undefined}
            onClick={() => set((c) => (c.recount = Number(c.retyped)))}
          >
            Lock recount
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/** A case in Investigations for a count that does not match. */
function openHoCase(d: PharmState, l: CountLine, counted: number, me: string) {
  d.seq += 1;
  const id = `CS-0${d.seq}`;
  d.cases.unshift({
    id,
    title: `${medName(l.med)} at ${placeName(d.station)}: counted ${counted}, book ${l.expected}`,
    sev: l.kind === "Controlled register" ? "high" : "medium",
    src: "Shift handover",
    found: `today ${NOW.time}`,
    by: me,
    owner: null,
    status: "new",
    due: "Due in 24 h",
    steps: [{ at: `today ${NOW.time}`, what: "Case opened", by: "MedSync" }],
  });
  return id;
}

function StepDiffs() {
  const { w, dr } = useDraft();
  if (w.locked.length < w.lines.length)
    return (
      <p className="text-ui text-tk-ink-2 m-0">Lock every count first; differences show here.</p>
    );
  if (!w.diffs.length)
    return (
      <p className="text-ui text-tk-ink-2 m-0 flex items-center gap-2">
        <Flag tone="ok">Matches</Flag> Every count matches the book. Nothing to explain.
      </p>
    );
  return (
    <>
      <p className="text-ui text-tk-ink-2 m-0 max-w-[65ch]">
        Say what you both think happened. A controlled line that does not match always gets a case,
        so the in-charge looks at it; the handover can still be signed.
      </p>
      <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
        {w.diffs.map((l) => (
          <DiffRow key={l.key} line={l} done={w.explained(l)} x={dr.counts[l.key]!} />
        ))}
      </ul>
    </>
  );
}

function DiffRow({ line: l, x, done }: { line: CountLine; x: Count; done: boolean }) {
  const { edit, mut, go, me, say } = useDraft();
  const f = final(x)!;
  const cd = l.kind === "Controlled register";
  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ui min-w-0 flex-1 basis-56">
          <MedName id={l.med} />
        </span>
        <span className={cx("text-ui text-tk-ink-2", NUM)}>
          Book {l.expected} · counted {x.first}
          {x.recount != null && x.recount !== x.first ? ` · recount ${x.recount}` : ""}
        </span>
        <Flag tone="caution">{diffWord(f - l.expected)}</Flag>
        {done ? <Tag state="done">Explained</Tag> : <Tag>To explain</Tag>}
      </div>
      <div className="grid items-start gap-4 @3xl:grid-cols-2">
        <RadioGroup
          label={`What happened, ${medName(l.med)}`}
          value={x.reason ?? null}
          onChange={(v) => edit((d) => (d.counts[l.key]!.reason = v))}
          options={REASONS.map((r) => ({ value: r, label: r }))}
        />
        <div className="flex flex-col gap-3">
          <TextField
            label="Note"
            optional={x.reason !== NOT_KNOWN}
            hint={x.reason === NOT_KNOWN ? "Required when the reason is not known." : undefined}
            value={x.note ?? ""}
            onChange={(v) => edit((d) => (d.counts[l.key]!.note = v))}
            rows={2}
          />
          <div className="flex flex-wrap items-center gap-2">
            {x.caseId ? (
              <>
                <Tag state="doing">Case {x.caseId} open</Tag>
                <Button size="s" tone="link" onClick={() => go("cases")}>
                  Open in Investigations
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="s"
                  onClick={() => {
                    mut((d) => {
                      const id = openHoCase(d, l, f, me);
                      d.handoverDraft!.counts[l.key]!.caseId = id;
                    });
                    say("Case opened. The in-charge sees it in Investigations.");
                  }}
                >
                  Open a case
                </Button>
                <span className="text-cap text-tk-ink-3">
                  {cd ? "Required for a controlled line." : "Optional for this line."}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function StepItems() {
  const { s, dr, edit, w, me } = useDraft();
  const groups = [...new Set(w.items.map((i) => i.group))];
  const all = w.items.length > 0 && w.seenN === w.items.length;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-ui text-tk-ink-2 m-0 max-w-[65ch] min-w-0 flex-1 basis-72">
          {me} explains each one; {dr.to || "the person taking over"} ticks it once it is
          understood. Ticking takes the item on: it is theirs until the next handover.
        </p>
        <span className={cx("text-cap text-tk-ink-2", NUM)}>
          {w.seenN} of {w.items.length} ticked
        </span>
      </div>
      {!w.items.length ? (
        <p className="text-ui text-tk-ink-3 m-0">Nothing open at {placeName(s.station)}.</p>
      ) : null}
      {groups.map((g) => {
        const list = w.items.filter((i) => i.group === g);
        return (
          <section key={g} aria-label={g} className="flex flex-col gap-2">
            <Sub aside={`${list.filter((i) => dr.seen.includes(i.key)).length} of ${list.length}`}>
              {g}
            </Sub>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {list.map((i) => (
                <li key={i.key}>
                  <Checkbox
                    label={i.title}
                    note={i.note}
                    checked={dr.seen.includes(i.key)}
                    onChange={(e) =>
                      edit((x) => {
                        x.seen = e.target.checked
                          ? [...x.seen, i.key]
                          : x.seen.filter((k) => k !== i.key);
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {w.items.length && !all ? (
        <span>
          <Button
            size="s"
            tone="ghost"
            onClick={() => edit((x) => (x.seen = w.items.map((i) => i.key)))}
          >
            Tick all, each explained
          </Button>
        </span>
      ) : null}
      <div className="border-tk-line flex flex-col gap-2 border-t pt-4">
        <Sub>Notes from the outgoing shift</Sub>
        {dr.notes.trim() ? (
          <>
            <Inset>
              <span className="whitespace-pre-wrap">{dr.notes}</span>
            </Inset>
            <Checkbox
              label="Notes read and understood"
              checked={dr.readNotes}
              onChange={(e) => edit((x) => (x.readNotes = e.target.checked))}
            />
          </>
        ) : (
          <p className="text-ui text-tk-ink-3 m-0">No notes written.</p>
        )}
      </div>
    </>
  );
}

const trayWord = (dr: HandoverDraft) =>
  dr.tray === TRAY.resealed
    ? `Resealed · ${dr.sealNo.trim()}`
    : dr.tray === TRAY.none
      ? "No emergency tray"
      : dr.tray
        ? "Seal intact"
        : "Not checked";

function StepSign() {
  const { s, mut, say, me, dr, edit, w } = useDraft();
  const [paper, setPaper] = useState("");
  const at = dr.late ? LATE_AT : NOW.time;
  const before = w.missing.slice(0, 4).findIndex(Boolean);
  const signOut = () => {
    mut((d) => {
      const x = d.handoverDraft!;
      d.seq += 1;
      x.signedOut = `today ${at}`;
      const rec: Handover = {
        id: `h${d.seq}`,
        at: `today ${at}`,
        place: d.station,
        from: me,
        to: x.to,
        counted:
          w.lines.map((l) => `${medName(l.med)} ${final(x.counts[l.key])}`).join(" · ") ||
          "Keys only",
        keys: `Keys handed over · ${trayWord(x)}`,
        items: w.items.length,
        result: "pending",
        detail: {
          lines: w.lines.map((l) => {
            const c = x.counts[l.key]!;
            return {
              med: l.med,
              expected: l.expected,
              counted: c.first!,
              recount: c.recount,
              reason: c.reason,
              note: c.note?.trim() || undefined,
              caseId: c.caseId,
            };
          }),
          items: w.items.map((i) => ({ group: i.group, title: i.title })),
          notes: x.notes.trim() || undefined,
          seal: trayWord(x),
          signedOut: `today ${at}`,
          late: x.late ? `Signed after ${DUE} · ${x.lateWhy}` : undefined,
        },
      };
      d.handovers.unshift(rec);
      d.handoverSent = x.to;
    });
    say(`Signed. ${dr.to} signs on their own screen.`);
  };
  const signIn = (by: string) => {
    mut((d) => {
      const h = d.handovers.find((x) => x.result === "pending" && x.place === d.station);
      if (h) {
        h.to = by;
        h.result = h.detail?.lines.some((l) => (l.recount ?? l.counted) !== l.expected)
          ? "open"
          : "ok";
        if (h.detail) h.detail.signedIn = `today ${at}`;
        d.seq += 1;
        d.audit.unshift({
          id: `a${d.seq}`,
          at,
          today: true,
          who: me,
          cat: "Shift handover",
          action: "Shift handover",
          details: `${placeName(d.station)} · ${me} → ${by} · ${h.result === "ok" ? "matches" : "not matching, explained"}`,
          witness: by,
          tags: [],
        });
      }
      d.handoverSent = null;
      delete d.handoverDraft;
    });
    say("Both signed. The handover is in the log.");
  };
  const decline = () => {
    mut((d) => {
      d.handovers = d.handovers.filter((x) => !(x.result === "pending" && x.place === d.station));
      d.handoverSent = null;
      const x = d.handoverDraft!;
      x.signedOut = undefined;
      x.counts = {};
      x.step = 2;
    });
    say(`${dr.to} asked for a fresh count. The counts are cleared.`);
  };
  const diffs = w.diffs.length;
  return (
    <>
      <Stepper
        label="Signatures"
        steps={[
          { id: "p", label: "Prepared and counted", state: before === -1 ? "done" : "current" },
          {
            id: "a",
            label: `${me}, handing over`,
            state: dr.signedOut ? "done" : before === -1 ? "current" : "todo",
            note: dr.signedOut ? `Signed ${dr.signedOut.replace("today ", "")}` : undefined,
          },
          {
            id: "b",
            label: `${dr.to || "Taking over"}, taking over`,
            state: dr.signedOut ? "current" : "todo",
          },
        ]}
      />
      <Inset>
        <span className="text-tk-ink font-semibold">
          {placeName(s.station)} · {me} → {dr.to}
        </span>
        <span className="text-cap text-tk-ink-2">
          {w.lines.length
            ? w.lines
                .map((l) => `${medName(l.med)} ${final(dr.counts[l.key])} (book ${l.expected})`)
                .join(" · ")
            : "Keys only"}
        </span>
        <span className="text-cap text-tk-ink-2">
          Keys handed over · {trayWord(dr)} · {w.items.length} open items taken on
          {dr.notes.trim() ? " · notes read" : ""}
        </span>
        <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {diffs ? (
            <Flag tone="caution">{diffs} not matching, explained</Flag>
          ) : w.lines.length ? (
            <Flag tone="ok">Every count matches</Flag>
          ) : null}
        </span>
      </Inset>
      {before !== -1 ? (
        <p className="text-ui text-tk-ink-2 m-0">
          Not ready to sign: {w.missing[before]} in step {before + 1}.
        </p>
      ) : null}
      {dr.late && !dr.signedOut ? (
        <Sub aside={`Due ${DUE}; signed ${LATE_AT}`}>Why is it late?</Sub>
      ) : null}
      {dr.late && !dr.signedOut ? (
        <RadioGroup
          label="Why is the handover late?"
          value={dr.lateWhy ?? null}
          onChange={(v) => edit((x) => (x.lateWhy = v))}
          options={LATE_WHY.map((v) => ({ value: v, label: v }))}
        />
      ) : null}
      {!dr.signedOut ? (
        <span className="flex flex-wrap items-center gap-2">
          <Button
            tone="primary"
            disabledReason={before !== -1 ? "Finish the steps before" : w.missing[4]}
            onClick={signOut}
          >
            Sign as {me}, handing over
          </Button>
          <span className="text-cap text-tk-ink-3">Your sign-in is your signature.</span>
        </span>
      ) : s.offline ? (
        <div className="flex flex-col gap-2">
          <p className="text-cap text-tk-ink-3 m-0 max-w-[65ch]">
            No network, so {dr.to} cannot sign on their screen. They sign the paper handover sheet;
            type their name as signed.
          </p>
          <TextField label="Name as signed on paper" value={paper} onChange={setPaper} />
          <span>
            <Button
              size="s"
              tone="primary"
              disabledReason={paper.trim().length < 3 ? "Type the name as signed" : undefined}
              onClick={() => signIn(`${paper.trim()} (paper)`)}
            >
              Record the paper signature
            </Button>
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-cap text-tk-ink-2 m-0 min-w-0 flex-1 basis-64">
            Waiting for {dr.to} to sign on their own screen. They see this same summary and sign
            with their own sign-in; until then the station is still yours.
          </p>
          <Button size="s" onClick={decline}>
            Demo: {dr.to} asks for a recount
          </Button>
          <Button size="s" tone="primary" onClick={() => signIn(dr.to)}>
            Demo: {dr.to} signs
          </Button>
        </div>
      )}
    </>
  );
}

/* ─── The live sheet beside the steps ───────────────────────────────────────────────────────────────── */

function Sheet() {
  const { s, me, dr, w } = useDraft();
  const rows: [string, ReactNode, boolean?][] = [
    ["Station", placeName(s.station)],
    ["Handing over", me],
    ["Taking over", dr.to || "Not chosen", !dr.to],
    ["Keys", dr.keys ? "Handed over" : "Not yet", !dr.keys],
    ["Emergency tray", trayWord(dr), !dr.tray],
    [
      "Counted",
      w.lines.length ? `${w.locked.length} of ${w.lines.length} locked` : "Keys only",
      w.locked.length < w.lines.length,
    ],
    [
      "Differences",
      w.locked.length < w.lines.length ? (
        "After the count"
      ) : w.diffs.length ? (
        <Flag tone="caution">{w.diffs.length} not matching</Flag>
      ) : w.lines.length ? (
        <Flag tone="ok">None</Flag>
      ) : (
        "None"
      ),
      w.locked.length < w.lines.length,
    ],
    ["Open items", `${w.seenN} of ${w.items.length} taken on`, w.seenN < w.items.length],
    [
      "Notes",
      dr.notes.trim() ? (dr.readNotes ? "Written · read" : "Written") : "None",
      !dr.notes.trim(),
    ],
    ["Due", dr.late ? `${DUE} · late` : DUE],
  ];
  return (
    <Panel
      title="Handover sheet"
      actions={dr.signedOut ? <Tag state="live">Signed once</Tag> : <Tag state="doing">Draft</Tag>}
    >
      <dl className="m-0 flex flex-col px-3 py-2">
        {rows.map(([k, v, quiet]) => (
          <div
            key={k}
            className="border-tk-line grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 border-b py-1.5 last:border-b-0"
          >
            <dt className="text-cap text-tk-ink-3 pt-0.5">{k}</dt>
            <dd className={cx("text-ui m-0 min-w-0", quiet ? "text-tk-ink-3" : "text-tk-ink", NUM)}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
        {dr.signedOut
          ? `Signed by ${me} ${dr.signedOut.replace("today ", "at ")}. Locked while ${dr.to} signs.`
          : "Draft: kept in the desk while you move between pages. Nothing is in the log until you sign."}
      </p>
    </Panel>
  );
}

/* ─── History, each with its record opened under the row ────────────────────────────────────────────── */

type LogFilter = "all" | "open" | "missed";
const resultTag = (h: Handover) =>
  h.result === "missed" ? (
    <Tag>Missed</Tag>
  ) : h.result === "pending" ? (
    <Tag state="live">Waiting to sign</Tag>
  ) : (
    <Tag state="done">Signed</Tag>
  );
const countFlag = (h: Handover) =>
  h.result === "open" ? (
    <Flag tone="caution">Not matching</Flag>
  ) : h.result === "ok" ? (
    <Flag tone="ok">Matches</Flag>
  ) : h.result === "pending" ? (
    <span className="text-cap text-tk-ink-3">Not yet signed</span>
  ) : (
    <span className="text-cap text-tk-ink-3">Not counted</span>
  );

function History({
  log,
  title,
  onExplain,
}: {
  log: Handover[];
  title: string;
  onExplain?: (id: string) => void;
}) {
  const [f, setF] = useState<LogFilter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const rows = log.filter((h) =>
    f === "open" ? h.result === "open" : f === "missed" ? h.result === "missed" : true,
  );
  const chips: { value: LogFilter; label: string; n: number }[] = [
    { value: "all", label: "All", n: log.length },
    { value: "open", label: "Not matching", n: log.filter((h) => h.result === "open").length },
    { value: "missed", label: "Missed", n: log.filter((h) => h.result === "missed").length },
  ];
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id));
  return (
    <Panel
      title={title}
      count={log.length}
      actions={
        <span role="group" aria-label="Log filter" className="flex flex-wrap gap-1">
          {chips.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={f === c.value}
              onClick={() => setF(c.value)}
              className={cx(
                "text-ui rounded-ctl inline-flex min-h-7 items-center gap-1.5 px-2.5 whitespace-nowrap",
                f === c.value
                  ? "bg-tk-sunk text-tk-ink font-medium"
                  : "text-tk-ink-2 hover:bg-tk-hover",
                FOCUS,
              )}
            >
              {c.label}
              <span className={cx("text-cap text-tk-ink-3", NUM)}>{c.n}</span>
            </button>
          ))}
        </span>
      }
    >
      {!rows.length ? <Quiet>No handover here yet.</Quiet> : null}
      {rows.length ? (
        <div className="hidden @3xl:block">
          <table className="w-full border-collapse">
            <caption className="sr-only">{title}</caption>
            <thead className="border-tk-line border-b">
              <tr>
                {[
                  "When",
                  "Place",
                  "Handed over → taken over",
                  "Open items",
                  "Signatures",
                  "Count",
                  "",
                ].map((h, i) => (
                  <th
                    key={h || i}
                    scope="col"
                    className={cx(
                      "text-cap text-tk-ink-3 px-3 py-2 font-medium whitespace-nowrap",
                      i === 3 ? "text-right" : "text-left",
                    )}
                  >
                    {h || <span className="sr-only">Open</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => (
                <Fragment key={h.id}>
                  <tr
                    onClick={() => toggle(h.id)}
                    className="border-tk-line hover:bg-tk-hover group cursor-pointer border-b last:border-b-0"
                  >
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 whitespace-nowrap", NUM)}>
                      {h.at}
                    </td>
                    <td className="text-ui text-tk-ink px-3 py-2 font-medium">
                      {placeName(h.place)}
                    </td>
                    <td className="text-ui text-tk-ink-2 px-3 py-2">
                      {h.from} → {h.to}
                    </td>
                    <td className={cx("text-ui text-tk-ink-2 px-3 py-2 text-right", NUM)}>
                      {h.items}
                    </td>
                    <td className="px-3 py-2">{resultTag(h)}</td>
                    <td className="px-3 py-2">{countFlag(h)}</td>
                    <td className="w-10 px-2 py-1 text-right">
                      <OpenToggle
                        on={open === h.id}
                        label={`${placeName(h.place)}, ${h.at}`}
                        onClick={() => toggle(h.id)}
                      />
                    </td>
                  </tr>
                  {open === h.id ? (
                    <tr className="border-tk-line border-b">
                      <td colSpan={7} className="bg-tk-sunk p-0">
                        <HandoverPeek h={h} onExplain={onExplain} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ul
        aria-label={title}
        className="divide-tk-line m-0 flex list-none flex-col divide-y p-0 @3xl:hidden"
      >
        {rows.map((h) => (
          <li key={h.id} className="flex flex-col">
            <div className="flex items-start gap-2 px-3 py-2.5">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-ui text-tk-ink font-medium">{placeName(h.place)}</span>
                <span className={cx("text-cap text-tk-ink-3", NUM)}>
                  {h.at} · {h.from} → {h.to}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  {resultTag(h)}
                  {countFlag(h)}
                </span>
              </span>
              <OpenToggle
                on={open === h.id}
                label={`${placeName(h.place)}, ${h.at}`}
                onClick={() => toggle(h.id)}
              />
            </div>
            {open === h.id ? (
              <div className="bg-tk-sunk border-tk-line border-t">
                <HandoverPeek h={h} onExplain={onExplain} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function OpenToggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={on}
      aria-label={`${on ? "Close" : "Open"} the handover: ${label}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cx(
        "rounded-ctl text-tk-ink-3 hover:text-tk-ink hover:bg-tk-hover inline-flex size-8 shrink-0 items-center justify-center",
        FOCUS,
      )}
    >
      <ChevronRightIcon
        {...ICON}
        className={cx(
          "ease-tk size-4 transition-transform duration-150 motion-reduce:transition-none",
          on && "rotate-90",
        )}
      />
    </button>
  );
}

/** One handover's record, opened under its row: the figures, the count line by line, what was handed over. */
function HandoverPeek({ h, onExplain }: { h: Handover; onExplain?: (id: string) => void }) {
  const d = h.detail;
  const CARD = "bg-tk-surface border-tk-line rounded-panel flex min-w-0 flex-col gap-2 border p-4";
  if (h.result === "missed")
    return (
      <div role="region" aria-label={`Handover ${h.at}`} className="flex flex-col gap-3 p-4">
        <div className={CARD}>
          <span className="text-ui text-tk-ink font-semibold">No handover recorded</span>
          <span className="text-ui text-tk-ink-2">
            {placeName(h.place)} at {h.at}. Nobody signed the shift over: the count, the keys and
            the seal are unaccounted for until someone explains.
          </span>
          {h.explained ? (
            <span className="text-ui text-tk-ink">Explained: {h.explained}</span>
          ) : onExplain ? (
            <span>
              <Button size="s" tone="primary" onClick={() => onExplain(h.id)}>
                Explain
              </Button>
            </span>
          ) : (
            <span className="text-cap text-tk-ink-3">
              Not explained yet. The in-charge explains it.
            </span>
          )}
        </div>
      </div>
    );
  const diffs = d?.lines.filter((l) => (l.recount ?? l.counted) !== l.expected).length ?? 0;
  const figures = [
    { k: "Lines counted", v: d ? String(d.lines.length) : "Not recorded", n: h.counted },
    {
      k: "Not matching",
      v: d ? String(diffs) : "Not recorded",
      n: diffs ? "Each with a reason" : "All matched",
    },
    { k: "Open items", v: String(h.items), n: "Taken on by the next shift" },
    {
      k: "Signed",
      v: d?.signedIn ? "Both" : h.result === "pending" ? "Once" : "Not recorded",
      n: d?.late ?? (d?.seal ? `Keys · ${d.seal}` : h.keys),
    },
  ];
  return (
    <div role="region" aria-label={`Handover ${h.at}`} className="flex flex-col gap-4 p-4">
      <dl className="bg-tk-surface border-tk-line rounded-panel divide-tk-line m-0 grid grid-cols-2 divide-y border @3xl:grid-cols-4 @3xl:divide-x @3xl:divide-y-0">
        {figures.map((x) => (
          <div key={x.k} className="flex min-w-0 flex-col gap-0.5 px-4 py-3">
            <dt className="text-cap text-tk-ink-3">{x.k}</dt>
            <dd className={cx("text-head text-tk-ink m-0 font-semibold", NUM)}>{x.v}</dd>
            <dd className="text-cap text-tk-ink-3 m-0">{x.n}</dd>
          </div>
        ))}
      </dl>
      {!d ? (
        <p className="text-ui text-tk-ink-2 m-0">
          Only the summary was kept for this handover: {h.counted} · {h.keys}.
        </p>
      ) : (
        <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section className={CARD}>
            <h3 className="text-ui text-tk-ink m-0 font-semibold">The count</h3>
            {d.lines.length ? (
              <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                {d.lines.map((l) => {
                  const f = l.recount ?? l.counted;
                  return (
                    <li key={l.med} className="flex flex-col gap-1 py-2">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-ui min-w-0 flex-1 basis-40">
                          <MedName id={l.med} />
                        </span>
                        <span className={cx("text-ui text-tk-ink-2", NUM)}>
                          Book {l.expected} · counted {l.counted}
                          {l.recount != null && l.recount !== l.counted
                            ? ` · recount ${l.recount}`
                            : ""}
                        </span>
                        {f === l.expected ? (
                          <Flag tone="ok">Matches</Flag>
                        ) : (
                          <Flag tone="caution">{diffWord(f - l.expected)}</Flag>
                        )}
                      </span>
                      {l.reason ? (
                        <span className="text-cap text-tk-ink-2">
                          {l.reason}
                          {l.note ? ` · ${l.note}` : ""}
                          {l.caseId ? ` · case ${l.caseId}` : ""}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <span className="text-ui text-tk-ink-3">Keys only: nothing counted.</span>
            )}
          </section>
          <div className="flex min-w-0 flex-col gap-4">
            <section className={CARD}>
              <h3 className="text-ui text-tk-ink m-0 font-semibold">
                Handed over · {d.items.length}
              </h3>
              {d.items.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {d.items.map((i) => (
                    <li key={`${i.group}-${i.title}`} className="flex flex-col">
                      <span className="text-ui text-tk-ink">{i.title}</span>
                      <span className="text-cap text-tk-ink-3">{i.group}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <span className="text-ui text-tk-ink-3">Nothing open.</span>
              )}
              {d.notes ? (
                <span className="text-ui text-tk-ink-2 border-tk-line border-t pt-2 whitespace-pre-wrap">
                  Notes: {d.notes}
                </span>
              ) : null}
            </section>
            <section className={CARD}>
              <h3 className="text-ui text-tk-ink m-0 font-semibold">Signatures</h3>
              <ol className="m-0 flex list-none flex-col gap-1 p-0">
                <li className="text-ui text-tk-ink-2">
                  <Label>Handed over</Label> {h.from} · {d.signedOut}
                </li>
                <li className="text-ui text-tk-ink-2">
                  <Label>Taken over</Label>{" "}
                  {d.signedIn ? `${h.to} · ${d.signedIn}` : `Waiting for ${h.to}`}
                </li>
              </ol>
              {d.late ? <span className="text-cap text-tk-ink-3">{d.late}</span> : null}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
