/**
 * The ward-orders dialogs: open a request, query it back to the ward, print and reprint labels, record who
 * collected a specimen and when (which puts it in the bench's To receive), and the acceptance check at reception
 * against the written criteria in lab-orders-data.ts. Every act writes the audit trail.
 */
import type { RejectReason, Spec } from "./lab-data";
import type { CheckId, FormGap, RoundId, Urgency, WardOrder } from "./lab-orders-data";
import { useState } from "react";

import { Banner, Button, Checkbox, Code, StatusTag } from "@/components/tether-kit";
import { ChipPick, parseTime, quickTimes, TimeTyped } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { clockMins, DialogCols, Related, Side } from "./desk-parts";
import { log, NOW, ptMore, PTS, REJECT_WORD, specPeople, test, useLab } from "./lab-data";
import {
  AGE_LIMIT,
  ageCheck,
  applies,
  collectorsFor,
  containerOf,
  CRITERIA,
  GAP_WORD,
  gapsOf,
  ROUNDS,
  roundWord,
  SOURCES,
  URGENCY_WORD,
  WARD_TEAM,
} from "./lab-orders-data";
import { LabelMock, TubeList } from "./lab-orders-parts";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";

const mins = (t: string) => clockMins(t) ?? 0;

/* ─── Shared bits ─────────────────────────────────────────────────────────────────────────────────── */

function PtInset({ o }: { o: WardOrder }) {
  const p = PTS[o.pt]!;
  return (
    <Inset>
      <span className="font-medium">{p.name}</span>
      <span className="text-cap text-tk-ink-2">
        {o.noId ? "Patient number not given" : p.no} · {p.age} · {p.sex}
      </span>
      <span className="text-cap text-tk-ink-2">
        <Code>{o.id}</Code> · {o.ward}
        {o.bed ? ` · ${o.bed}` : ""} · asked {o.at} by {o.by}
      </span>
    </Inset>
  );
}

/** The request form's fields, from WHO LQMS 5-3, each said present or missing. */
function FormFields({ o }: { o: WardOrder }) {
  const p = PTS[o.pt]!;
  const rows: [string, string | undefined][] = [
    ["Patient name", p.name],
    ["Patient number", o.noId ? undefined : p.no],
    ["Tests", o.tests.map((t) => test(t).name).join(", ")],
    ["Urgency", URGENCY_WORD[o.urgency]],
    ["Clinical details", o.clinical],
    ["Requester", o.by],
    ["Requester's phone or extension", o.contact],
  ];
  return (
    <Side label="Request form">
      <dl className="divide-tk-line border-tk-line m-0 flex flex-col divide-y border-y">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5">
            <dt className="text-cap text-tk-ink-3 w-40 shrink-0">{k}</dt>
            <dd className="text-ui text-tk-ink m-0 min-w-0 flex-1">
              {v ?? <span className="text-tk-ink-3">Missing</span>}
            </dd>
          </div>
        ))}
      </dl>
      <span className="text-cap text-tk-ink-3">Fields from {SOURCES.lqms53}.</span>
    </Side>
  );
}

const nextRound = (u: Urgency): RoundId => (u === "urgent" ? "now" : "r2");
const roundOpts = ROUNDS.map((r) => ({
  value: r.id,
  label: r.at ? `${r.label} ${r.at}` : r.label,
  disabledReason: r.at && mins(r.at) < mins(NOW.time) ? `Went at ${r.at}` : undefined,
}));

/* ─── Open a request ──────────────────────────────────────────────────────────────────────────────── */

function OpenDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const o = s.pre.orders.find((x) => x.id === id)!;
  const gaps = gapsOf(o);
  const [round, setRound] = useState<RoundId>(o.round ?? nextRound(o.urgency));
  const queried = o.state === "queried";
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Request ${o.id}`}
      submit="Send for collection"
      missing={
        queried
          ? "Waiting for the ward's answer"
          : gaps.length
            ? `Missing: ${gaps.map((g) => GAP_WORD[g].toLowerCase()).join(", ")}. Query the ward.`
            : undefined
      }
      extra={
        queried ? (
          <Button
            onClick={() => {
              mut((d) => {
                const x = d.pre.orders.find((y) => y.id === id)!;
                if (x.reply?.clinical) x.clinical = x.reply.clinical;
                if (x.reply?.contact) x.contact = x.reply.contact;
                x.noId = false;
                x.state = "new";
                x.answered = { at: NOW.time, by: x.by };
                log(d, x.by, "Bench", "Answered a lab query", `${x.id} · ${PTS[x.pt]!.name}`);
              });
              say(`${o.ward} answered the query on ${o.id}.`);
            }}
          >
            The ward answers (demo)
          </Button>
        ) : gaps.length ? (
          <Button onClick={() => setAsk({ kind: "pre", act: "query", id })}>Query the ward</Button>
        ) : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.pre.orders.find((y) => y.id === id)!;
          x.state = "to_collect";
          x.round = round;
          log(d, me, "Bench", "Sent a request for collection", `${x.id} · ${roundWord(round)}`);
        });
        say(`${o.id} is on the collection list: ${roundWord(round).toLowerCase()}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The request"
        aside={
          <>
            <FormFields o={o} />
            {o.answered ? (
              <span className="text-cap text-tk-ink-3">
                Answered by {o.answered.by} at {o.answered.at}
              </span>
            ) : null}
          </>
        }
      >
        <PtInset o={o} />
        {!queried && gaps.length ? (
          <Banner title="Request form incomplete">
            Missing: {gaps.map((g) => GAP_WORD[g].toLowerCase()).join(", ")}. Query the ward before
            it goes for collection.
          </Banner>
        ) : null}
        {queried ? (
          <Banner title={`Queried at ${o.query!.at} by ${o.query!.by}`}>
            Asked for: {o.query!.gaps.map((g) => GAP_WORD[g].toLowerCase()).join(", ")}.
            {o.query!.note ? ` “${o.query!.note}”` : ""}
          </Banner>
        ) : null}
        <Side label="Tests, tube and container">
          <TubeList o={o} />
          <span className="text-cap text-tk-ink-3">
            From the catalogue proposal (sample, not signed).
          </span>
        </Side>
        {!queried && !gaps.length ? (
          <ChipPick<RoundId>
            label="Collect in"
            value={round}
            onChange={setRound}
            options={roundOpts}
          />
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Query the ward ──────────────────────────────────────────────────────────────────────────────── */

function QueryDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const o = s.pre.orders.find((x) => x.id === id)!;
  const [gaps, setGaps] = useState<FormGap[]>(() => gapsOf(o));
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Query the ward"
      submit="Send the query"
      missing={gaps.length ? undefined : "Choose what is missing"}
      onSubmit={() => {
        mut((d) => {
          const x = d.pre.orders.find((y) => y.id === id)!;
          x.state = "queried";
          x.query = { at: NOW.time, by: me, gaps, note: note.trim() || undefined };
          log(
            d,
            me,
            "Bench",
            "Queried a request to the ward",
            `${x.id} · ${gaps.map((g) => GAP_WORD[g].toLowerCase()).join(", ")}`,
          );
        });
        say(`Query sent to ${o.ward}. ${o.id} waits for the answer.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the ward will see"
        aside={
          <Recorded
            title="The ward will see"
            head={`Lab query on ${o.id}`}
            lines={[
              `${PTS[o.pt]!.name} · ${o.tests.map((t) => test(t).name).join(", ")}`,
              gaps.length && `Please add: ${gaps.map((g) => GAP_WORD[g].toLowerCase()).join(", ")}`,
              note.trim() && `“${note.trim()}”`,
              `To ${o.by}${o.contact ? ` (${o.contact})` : ""} and ${o.ward}`,
              byLine(me),
            ]}
            after="Nothing is collected until the ward answers."
          />
        }
      >
        <PtInset o={o} />
        <ChipsMulti<FormGap>
          label="What is missing"
          value={gaps}
          onChange={setGaps}
          options={opts(GAP_WORD)}
        />
        <TextField
          label="Note to the ward"
          optional
          value={note}
          onChange={setNote}
          rows={2}
          placeholder="For example: the patient number is not on the request"
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Print labels ────────────────────────────────────────────────────────────────────────────────── */

function PrintDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, setAsk } = useLab();
  const o = s.pre.orders.find((x) => x.id === id)!;
  const printed = !!o.lbs;
  const lbs: Record<string, string> =
    o.lbs ?? Object.fromEntries(o.tests.map((t, i) => [t, `LB-${s.pre.next + i}`]));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={printed ? `Labels for ${o.id}` : "Print labels"}
      submit={
        printed ? undefined : `Print ${o.tests.length} ${o.tests.length === 1 ? "label" : "labels"}`
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.pre.orders.find((y) => y.id === id)!;
          x.lbs = {};
          for (const t of x.tests) {
            const lb = `LB-${d.pre.next++}`;
            x.lbs[t] = lb;
            d.pre.prints.push({ lb, at: NOW.time, by: me });
          }
          const all = Object.values(x.lbs).join(", ");
          d.prints.push({ at: NOW.time, what: `Specimen labels ${all}`, by: me });
          log(d, me, "Bench", "Printed specimen labels", `${x.id} · ${all}`);
        });
        say(`Labels printed for ${o.id}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What printing records"
        aside={
          <Recorded
            head={printed ? "Printed" : `Labels for ${o.id}`}
            lines={[
              `${PTS[o.pt]!.name} · ${o.noId ? "Patient number not given" : PTS[o.pt]!.no}`,
              `One label per test: ${Object.values(lbs).join(", ")}`,
              "Time and initials are written at the bedside",
              byLine(me),
            ]}
            after="A reprint keeps the specimen number and asks why."
          />
        }
      >
        <div className="grid gap-3 @lg:grid-cols-2">
          {o.tests.map((t) => (
            <div key={t} className="flex min-w-0 flex-col gap-1.5">
              <LabelMock lb={lbs[t]!} pt={o.pt} testId={t} ward={o.ward} collected={o.collected} />
              <span className="text-cap text-tk-ink-3">{containerOf(t).tube}</span>
              {printed ? (
                <span>
                  <Button
                    size="s"
                    onClick={() => setAsk({ kind: "pre", act: "reprint", id: lbs[t]! })}
                  >
                    Reprint {lbs[t]}
                  </Button>
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Record the collection ───────────────────────────────────────────────────────────────────────── */

function CollectDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const o = s.pre.orders.find((x) => x.id === id)!;
  const people = collectorsFor(o.ward);
  const [by, setBy] = useState(
    o.ward in WARD_TEAM && o.round === "now" ? WARD_TEAM[o.ward]!.nurse : people[0]!,
  );
  const [time, setTime] = useState(NOW.time);
  const [ids, setIds] = useState(false);
  const [lab, setLab] = useState(false);
  const read = parseTime(time);
  const late = read && mins(read) > mins(NOW.time);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record collection"
      submit="Record collection"
      missing={
        !read
          ? "Type the time it was taken"
          : late
            ? "The time is after now"
            : !ids
              ? "Confirm the patient's two identifiers"
              : !lab
                ? "Confirm the labels match the request"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.pre.orders.find((y) => y.id === id)!;
          x.state = "collected";
          x.collected = { at: read!, by };
          for (const t of x.tests) {
            const sp: Spec = {
              id: x.lbs![t]!,
              pt: x.pt,
              test: t,
              from: x.ward,
              urgent: x.urgency === "urgent" || undefined,
              collected: read!,
              orderedBy: x.by,
              collectedBy: by,
              question: x.clinical,
              stage: "to_receive",
              waited: mins(NOW.time) - mins(read!),
            };
            d.specs.unshift(sp);
          }
          log(
            d,
            me,
            "Bench",
            "Recorded a collection",
            `${x.id} · ${Object.values(x.lbs!).join(", ")} · by ${by} at ${read}`,
          );
        });
        say(
          `${o.tests.length === 1 ? "The specimen is" : `${o.tests.length} specimens are`} on the way to reception.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the collection records"
        aside={
          <>
            <Recorded
              head={`Collected · ${o.id}`}
              lines={[
                `${Object.values(o.lbs ?? {}).join(", ")} go to To receive`,
                read && `Taken at ${read} by ${by}`,
                byLine(me),
              ]}
            />
            <span className="text-cap text-tk-ink-3">
              Identity from {SOURCES.lqms53}; label check from {SOURCES.phleb}.
            </span>
          </>
        }
      >
        <PtInset o={o} />
        <Side label="Specimens">
          <TubeList o={o} lbs />
        </Side>
        <PickField
          label="Taken by"
          value={by}
          onChange={setBy}
          options={people.map((p) => ({ value: p, label: p }))}
        />
        <TimeTyped
          label="Taken at"
          day="Fri 11 Dec"
          value={time}
          onChange={setTime}
          picks={quickTimes(NOW.time)}
          error={late ? "After the desk's time now" : undefined}
        />
        <Checkbox
          label={`Two identifiers checked: ${PTS[o.pt]!.name} and ${PTS[o.pt]!.no}`}
          note="Against the wristband, or by asking the patient or a family member"
          checked={ids}
          onChange={(e) => setIds(e.target.checked)}
        />
        <Checkbox
          label="Labels checked against the request before sending"
          checked={lab}
          onChange={(e) => setLab(e.target.checked)}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── A label, and its reprint ────────────────────────────────────────────────────────────────────── */

const orderOfLb = (orders: WardOrder[], lb: string) => {
  for (const o of orders)
    for (const [t, l] of Object.entries(o.lbs ?? {})) if (l === lb) return { o, t };
  return null;
};

function LabelDialog({ lb, onClose }: { lb: string; onClose: () => void }) {
  const { s, setAsk } = useLab();
  const hit = orderOfLb(s.pre.orders, lb);
  if (!hit) return null;
  const ps = s.pre.prints.filter((p) => p.lb === lb);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Label ${lb}`}
      extra={
        <Button tone="primary" onClick={() => setAsk({ kind: "pre", act: "reprint", id: lb })}>
          Reprint
        </Button>
      }
    >
      <DialogCols
        asideLabel="Prints"
        aside={
          <Side label={`Prints · ${ps.length}`}>
            <Related
              empty="Not printed yet"
              rows={ps.map((p, i) => ({
                key: `${i}`,
                title: `${p.at} · ${p.reason ? "Reprint" : "First print"}`,
                note: p.reason ? `${p.reason} · ${p.by}` : p.by,
              }))}
            />
          </Side>
        }
      >
        <LabelMock
          lb={lb}
          pt={hit.o.pt}
          testId={hit.t}
          ward={hit.o.ward}
          collected={hit.o.collected}
        />
        <span className="text-cap text-tk-ink-3">
          {containerOf(hit.t).tube} · {containerOf(hit.t).specimen}
        </span>
      </DialogCols>
    </FormDialog>
  );
}

const REPRINT_WORD = {
  smudged: "Smudged, the barcode will not scan",
  torn: "Torn or damaged",
  off: "Came off the tube",
  jam: "Printer jammed",
  other: "Another reason",
} as const;
type ReprintWhy = keyof typeof REPRINT_WORD;

function ReprintDialog({ lb, onClose }: { lb: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const hit = orderOfLb(s.pre.orders, lb);
  const [why, setWhy] = useState<ReprintWhy | "">("");
  const [note, setNote] = useState("");
  if (!hit) return null;
  const reason =
    why === "other"
      ? note.trim()
      : why
        ? `${REPRINT_WORD[why]}${note.trim() ? `: ${note.trim()}` : ""}`
        : "";
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Reprint ${lb}`}
      submit="Reprint the label"
      missing={
        !why
          ? "Say why it is reprinted"
          : why === "other" && note.trim().length < 4
            ? "Describe the reason"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.pre.prints.push({ lb, at: NOW.time, by: me, reason });
          d.prints.push({ at: NOW.time, what: `Specimen label ${lb}, reprint`, by: me });
          log(d, me, "Bench", "Reprinted a specimen label", `${lb} · ${reason}`);
        });
        say(`${lb} reprinted. The reason is in the audit trail.`);
        onClose();
      }}
    >
      <Inset>
        <span className="font-medium">
          {PTS[hit.o.pt]!.name} · {PTS[hit.o.pt]!.no}
        </span>
        <span className="text-cap text-tk-ink-2">
          <Code>{lb}</Code> · {test(hit.t).name} · same specimen number
        </span>
      </Inset>
      <ChipPick<ReprintWhy>
        label="Why"
        value={why}
        onChange={setWhy}
        options={opts(REPRINT_WORD)}
      />
      <TextField
        label={why === "other" ? "The reason" : "Note"}
        optional={why !== "other"}
        value={note}
        onChange={setNote}
      />
    </FormDialog>
  );
}

/* ─── The acceptance check at reception ───────────────────────────────────────────────────────────── */

type Answer = "pass" | "fail";
const shortSrc = (src: string) =>
  src.startsWith("WHO, Lab")
    ? "WHO LQMS 5-4"
    : src.startsWith("National")
      ? "NHLS Handbook 13.5"
      : "WHO phlebotomy guidelines";
const ANSWER = [
  { value: "pass" as const, label: "Passes" },
  { value: "fail" as const, label: "Fails" },
];

function CheckDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sp = s.specs.find((x) => x.id === id);
  const [ans, setAns] = useState<Partial<Record<CheckId, Answer>>>({});
  const [again, setAgain] = useState<Urgency>(sp?.urgent ? "urgent" : "routine");
  const [note, setNote] = useState("");
  if (!sp) return null;
  const order = s.pre.orders.find((o) => Object.values(o.lbs ?? {}).includes(sp.id));
  const age = ageCheck(sp);
  const lim = AGE_LIMIT[sp.test];
  const box = containerOf(sp.test);
  const live = CRITERIA.filter((c) => applies(c.id, sp.test));
  const value = (c: CheckId): Answer | undefined =>
    c === "too_old" && age !== "unset" ? age : ans[c];
  const open = live.filter((c) => !value(c.id));
  const failed = live.filter((c) => value(c.id) === "fail");
  const reason: RejectReason | undefined = failed[0]?.fails;
  const people = specPeople(sp);
  const fullNote = [
    note.trim(),
    failed.length > 1
      ? `Also: ${failed
          .slice(1)
          .map((c) => REJECT_WORD[c.fails].toLowerCase())
          .join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Check a specimen at reception"
      submit={failed[0] ? `Reject: ${failed[0].word}` : "Accept"}
      missing={
        open.length
          ? `Answer ${open.length} more ${open.length === 1 ? "check" : "checks"}`
          : reason === "mislabelled" && note.trim().length < 4
            ? "Say what was wrong with the label"
            : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.specs.find((y) => y.id === id)!;
          if (!reason) {
            x.stage = "received";
            x.received = NOW.time;
            x.receivedBy = me;
            x.waited = 0;
            d.undo = { id: x.id, at: NOW.time };
            log(
              d,
              me,
              "Bench",
              "Accepted a specimen at reception",
              `${x.id} · ${test(x.test).name} · ${live.length} checks passed`,
            );
            return;
          }
          x.stage = "rejected";
          x.rejected = {
            reason,
            note: fullNote || undefined,
            by: me,
            at: NOW.time,
            recollect: again,
          };
          const o = d.pre.orders.find((y) => Object.values(y.lbs ?? {}).includes(x.id));
          const rq = `RQ-${d.pre.nextRq++}`;
          d.pre.orders.unshift({
            id: rq,
            pt: x.pt,
            ward: x.from,
            bed: o?.bed,
            by: o?.by ?? people.orderedBy,
            contact: o?.contact ?? WARD_TEAM[x.from]?.ext,
            tests: [x.test],
            urgency: again,
            clinical: o?.clinical ?? x.question,
            at: NOW.time,
            state: "to_collect",
            round: nextRound(again),
            recollectOf: { lb: x.id, reason },
          });
          d.pre.notices.push({
            id: `WN-${d.pre.notices.length + 1}`,
            at: NOW.time,
            ward: x.from,
            to: o?.by ?? people.orderedBy,
            lb: x.id,
            pt: x.pt,
            test: x.test,
            reason,
            note: fullNote || undefined,
            recollect: again,
            order: rq,
            by: me,
          });
          log(
            d,
            me,
            "Bench",
            "Rejected a specimen at reception",
            `${x.id} · ${REJECT_WORD[reason].toLowerCase()} · ${x.from} told · recollection ${rq} (${URGENCY_WORD[again].toLowerCase()})`,
          );
        });
        say(
          reason
            ? `${id} rejected. ${sp.from} is told and a recollection is on the list.`
            : `${id} accepted into Received.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the check records"
        aside={
          <>
            {reason ? (
              <Recorded
                title="The ward will see"
                head={`Specimen rejected: ${REJECT_WORD[reason].toLowerCase()}`}
                lines={[
                  fullNote && `“${fullNote}”`,
                  `New sample asked for: ${URGENCY_WORD[again].toLowerCase()}, on the collection list`,
                  `Told: ${order?.by ?? people.orderedBy} at ${sp.from}`,
                  byLine(me),
                ]}
              />
            ) : (
              <Recorded
                head={`Accepted · ${sp.id}`}
                lines={[`Goes to Received; the turnaround clock starts at ${NOW.time}`, byLine(me)]}
                after="You can undo a receipt for 5 minutes on the bench."
              />
            )}
            <Side label="Criteria from (sample, not CSO-signed)">
              <ul className="text-cap text-tk-ink-3 m-0 flex list-disc flex-col gap-1 pl-4">
                <li>{SOURCES.lqms54}</li>
                <li>{SOURCES.nhls}</li>
                <li>{SOURCES.phleb}</li>
                {lim ? <li>{lim.src}</li> : null}
              </ul>
            </Side>
          </>
        }
      >
        <Inset>
          <span className="font-medium">{PTS[sp.pt]!.name}</span>
          <span className="text-cap text-tk-ink-2">{ptMore(sp.pt)}</span>
          <span className="text-cap text-tk-ink-2">
            <Code>{sp.id}</Code> · {test(sp.test).name} · from {sp.from}
          </span>
          <span className="text-cap text-tk-ink-2">
            Taken {sp.collected} by {people.collectedBy}
          </span>
        </Inset>
        <Side label="Expected">
          <span className="text-ui text-tk-ink">{box.tube}</span>
          <span className="text-cap text-tk-ink-3">
            {box.specimen} · catalogue proposal, sample
          </span>
        </Side>
        <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
          {live.map((c) => (
            <li key={c.id} className="flex flex-col gap-1 py-2.5">
              {c.id === "too_old" && age !== "unset" ? (
                <>
                  <span className="text-cap text-tk-ink-2 font-medium">{c.ask}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    {age === "fail" ? (
                      <StatusTag tone="caution">Too old</StatusTag>
                    ) : (
                      <StatusTag tone="ok">Within its limit</StatusTag>
                    )}
                    <span className="text-cap text-tk-ink-2">
                      Taken {sp.waited} min ago. “{lim!.rule}.”
                    </span>
                  </span>
                </>
              ) : (
                <ChipPick<Answer>
                  label={c.ask}
                  value={ans[c.id] ?? ""}
                  onChange={(v) => setAns((a) => ({ ...a, [c.id]: v }))}
                  options={ANSWER}
                  note={
                    c.id === "too_old"
                      ? `Taken ${sp.waited} min ago. No age limit is set for this test: judge by the lab's SOP.`
                      : c.id === "wrong_container"
                        ? `Expect: ${box.tube}`
                        : undefined
                  }
                />
              )}
              <span className="text-cap text-tk-ink-3">
                Reject if “{c.from[0]!.quote}” ({shortSrc(c.from[0]!.src)})
              </span>
            </li>
          ))}
        </ul>
        {CRITERIA.length > live.length ? (
          <span className="text-cap text-tk-ink-3">
            Not asked for this specimen:{" "}
            {CRITERIA.filter((c) => !live.includes(c))
              .map((c) => c.ask.toLowerCase())
              .join(", ")}
            .
          </span>
        ) : null}
        {reason ? (
          <>
            <ChipPick<Urgency>
              label="New sample"
              value={again}
              onChange={setAgain}
              options={[
                { value: "urgent", label: "Urgent, collect now" },
                { value: "routine", label: "With the next round" },
              ]}
            />
            <TextField
              label={
                reason === "mislabelled" ? "What was wrong with the label" : "Note to the ward"
              }
              optional={reason !== "mislabelled"}
              value={note}
              onChange={setNote}
              rows={2}
            />
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Router ──────────────────────────────────────────────────────────────────────────────────────── */

export function OrdersDialogs() {
  const { ask, setAsk } = useLab();
  if (ask?.kind !== "pre") return null;
  const close = () => setAsk(null);
  switch (ask.act) {
    case "open":
      return <OpenDialog key={ask.id} id={ask.id} onClose={close} />;
    case "query":
      return <QueryDialog key={ask.id} id={ask.id} onClose={close} />;
    case "print":
      return <PrintDialog key={ask.id} id={ask.id} onClose={close} />;
    case "collect":
      return <CollectDialog key={ask.id} id={ask.id} onClose={close} />;
    case "label":
      return <LabelDialog key={ask.id} lb={ask.id} onClose={close} />;
    case "reprint":
      return <ReprintDialog key={ask.id} lb={ask.id} onClose={close} />;
    case "check":
      return <CheckDialog key={ask.id} id={ask.id} onClose={close} />;
    default:
      return null;
  }
}
